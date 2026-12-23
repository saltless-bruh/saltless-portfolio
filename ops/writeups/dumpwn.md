# DumPwn

`writeup` · `forensics` · `2026-10` · `securinets ctf 2026`

![A sheet of paper frozen in a block of ice, between a bomb marked SYS and an empty tray marked 0000](dumpwn.px.png)

A Windows 11 kernel crash dump froze an exploit in mid-air: it was about to copy a stolen kernel page, decode it and print the flag. The solve finds that page in the dump by hand, walks the page tables to reach it, and runs the decode the exploit never got to.

An AI agent did the reading. I did the solve.

## The problem in one picture

The challenge (by Sibouzitoun) gives one file, `ctf.dmp`, from Windows 11 build 26100. Three programs matter inside it.

```text
 settor.sys (driver)       bomb.sys (driver)         taskhostw.exe (fake)
 allocates one page        has a hole: runs any      the exploit
 fills it, never frees     function pointer
        │                          ▲                         │
        │ leaves behind            │ IOCTL 0x222014          │
        ▼                          └─────────────────────────┤
 ┌──────────────────┐                                        │
 │ page tagged Vult │ ───── memcpy, 0x1000 bytes ─────▶ user buffer
 │ (the secret)     │            ▲                      (all zeros)
 └──────────────────┘            │                           │
                          the dump was taken here            ▼
                                                    XOR key, print flag
```

The user buffer is still all zeros, so the copy had not run. The secret is not in the exploit's memory. It is only in the kernel page. That turns the challenge into three smaller questions:

1. Where is the page? (a virtual address)
2. Where is that address inside the file? (a file offset)
3. How was the exploit going to decode it? (a key)

## Step 1: Make the dump readable

`ctf.dmp` starts with `PAGEDU64`, but its `DumpType` is `0xA`, a format Volatility 3 (2.28) rejects. The layout is simple enough to read by hand:

```text
 file offset
 0x0000  ┌──────────────────────────────┐
         │ PAGEDU64 header              │  0x10: DirectoryTableBase
         │                              │  0xF98: DumpType = 0xA
 0x2000  ├──────────────────────────────┤
         │ RDMPDUMP run table           │  6 runs of (base page, count)
 0x2090  ├──────────────────────────────┤
         │ run 1: pages 0x1 ...         │  159 pages
         │ run 2: pages 0x100 ...       │  590 pages
         │ run 3: pages 0x457 ...       │  955 pages
         │ run 4: pages 0x813 ...       │  517226 pages
         │ run 5, run 6                 │  3870 and 14 pages
         └──────────────────────────────┘
```

Physical memory has holes, and the dump leaves them out. A "run" is a stretch with no hole. To find physical page `P`, find the run that contains it, then count pages from the start of the data. The check that this reading is right: the sizes of the six runs add up to the exact end of the file.

With the runs known, I also wrote out a flat raw image, and Volatility accepts that. It was used only to look around.

## Step 2: Rebuild the attack

What Volatility and the disassembly showed, in the order it happened:

- **The secret is planted.** Command history holds `sc create set type= kernel binpath= C:\settor.sys`, then start, stop and delete. The driver went away without freeing its memory.
- **The hole is opened.** Next come `sc create ctf type= kernel binpath= C:\bomb.sys` and `sc start ctf`. `bomb.sys` creates `\\.\Global\VaultKMControl`. Its IOCTL `0x222014` stores a structure from user mode and calls the function pointer at `+0x20` in kernel mode. Whoever controls the structure controls the kernel.
- **The exploit runs.** `C:\Users\sibouzitoun\Desktop\taskhostw.exe` (PID 6276) has the name of a system program, but its parent is `explorer.exe`.
- **A decoy waits.** `flaws.exe` (PID 3068) holds 10 fake `Securinets{...}` strings aimed at AI solvers. Searching the dump for the flag format finds those first, and all of them are wrong.

The exploit's plan is written on its fake stack at `0x60070`. This technique is called a ROP chain: a list of addresses of small code pieces that already exist in the kernel, each ending in `ret`, so that each one starts the next.

```text
 fake stack (0x60070)             effect
 ┌──────────────────────┐
 │ pop rcx ; ret        │
 │ 0x1e833070000        │ ──▶  rcx = destination (user buffer)
 │ pop rdx ; ret        │
 │ 0xffffe28eb2d1f000   │ ──▶  rdx = source      (the secret page)
 │ pop r8 ; ret         │
 │ 0x1000               │ ──▶  r8  = length      (one page)
 │ memcpy               │ ──▶  memcpy(rcx, rdx, r8)
 └──────────────────────┘
```

This answers question 1. The source is `0xffffe28eb2d1f000`. Volatility's `windows.bigpools` agrees: at that address there is a `0x1000` allocation with the tag `Vult`.

## Step 3: Turn the virtual address into a file offset

A virtual address is not a place. It is a set of directions. The CPU cuts it into five parts, and uses the first four as indexes into four tables, one after another:

```text
 0xffffe28eb2d1f000

  bits 47-39   bits 38-30   bits 29-21   bits 20-12   bits 11-0
 ┌──────────┬────────────┬────────────┬────────────┬───────────┐
 │  0x1c5   │   0x03a    │   0x196    │   0x11f    │   0x000   │
 └────┬─────┴─────┬──────┴─────┬──────┴─────┬──────┴─────┬─────┘
      ▼           ▼            ▼            ▼            ▼
    PML4   ──▶   PDPT   ──▶    PD    ──▶    PT   ──▶   page
```

The first table is at `DirectoryTableBase`, which the dump header gives as `0x47425000`. Each entry is 8 bytes. Bits 12 to 47 of an entry are the address of the next table, and the low 12 bits are flags. Here is the real walk:

| Level | Table at | Index | Entry | Next |
|---|---|---|---|---|
| PML4 | `0x47425000` | `0x1c5` | `0x0a00000018802863` | `0x18802000` |
| PDPT | `0x18802000` | `0x03a` | `0x0a00000018803863` | `0x18803000` |
| PD | `0x18803000` | `0x196` | `0x0a00000003ad8863` | `0x03ad8000` |
| PT | `0x03ad8000` | `0x11f` | `0x0000000070c56880` | `0x70c56000` |

The last entry has a trap. The first three end in `863`, and `3` is odd, so bit 0 ("present") is set. The last ends in `880`. Bit 0 is clear, which normally means "not in memory", and a simple reader stops here.

```text
 0x880 = 1000 1000 0000
         │              └ bit 0  = 0   not present for the CPU
         │ (bit 10 = 0)                not a prototype entry
         └ bit 11 = 1                  transition: still in RAM
```

Bit 11 marks a **transition** page. Windows had taken it from its owner and put it on the standby list, but nobody had reused the memory yet. The content is intact, and the address bits are still valid.

Now the file offset. Physical address `0x70c56000` is page `0x70c56`, which is in run 4 (it starts at page `0x813`):

```text
 pages before run 4   159 + 590 + 955              = 0x6a8
 pages inside run 4   0x70c56 - 0x813              = 0x70443
 file offset          0x2090 + (0x6a8 + 0x70443) * 0x1000
                                                   = 0x70aed090
```

This answers question 2. The page there is one 32-byte block, repeated 128 times:

```text
09a6720b30f3ba6d128250bc3d8a6a25 33b04e0c27fbb857009d4aaf28e3197a
```

## Step 4: Finish what the exploit started

The code at `0x14000262b` in `taskhostw.exe` takes 32 bytes and computes `out[i] = page[i] ^ key[i & 0xF]`. The `& 0xF` keeps the index between 0 and 15, so a 16-byte key is used twice. The key is at RVA `0x18870`. That part of the program is still in the dump, `0x1a8` bytes after its usage text, so the text works as a landmark to find it.

XOR undoes itself, so the first bytes can be done by hand:

| i | page | key | page ^ key | letter |
|---|---|---|---|---|
| 0 | `09` | `5a` | `53` | `S` |
| 1 | `a6` | `c3` | `65` | `e` |
| 2 | `72` | `11` | `63` | `c` |
| 3 | `0b` | `7e` | `75` | `u` |

`Secu...` is the start of `Securinets{`, so the page, the key and the formula are all right. The last three bytes also fit. The page and the key both end in `e3 19 7a`, and equal bytes XOR to zero: these are the zero bytes that end the text.

## The full solver

It needs no Volatility. It reads the run table, walks the page tables, accepts transition pages, finds the key and XORs.

```python
#!/usr/bin/env python3
"""DumPwn solver: ctf.dmp (Windows 'RDMP' kernel crash dump) -> flag. Pure Python, no Volatility.

Usage: python solve.py ctf.dmp
"""
import mmap
import struct
import sys

PAGE = 0x1000
# 'Vult' big-pool page leaked by C:\settor.sys (vol windows.bigpools); it is also the
# memcpy() source in taskhostw.exe's ROP chain: memcpy(0x1e833070000, VULT_VA, 0x1000).
VULT_VA = 0xFFFFE28EB2D1F000
# Fake taskhostw.exe .rdata: the 16-byte XOR key (RVA 0x18870) sits 0x1a8 after this string (RVA 0x186c8).
USAGE = b"usage: taskhostw.exe [--ntbase"
KEY_DELTA = 0x18870 - 0x186C8


class RdmpDump:
    """Reader for PAGEDU64 dumps with DumpType 0xA ('RDMPDUMP' run table), which Volatility 3 rejects."""

    def __init__(self, path):
        self.f = open(path, "rb")
        self.m = mmap.mmap(self.f.fileno(), 0, access=mmap.ACCESS_READ)
        assert self.m[:8] == b"PAGEDU64"
        assert struct.unpack_from("<I", self.m, 0xF98)[0] == 0xA          # DumpType
        self.dtb = struct.unpack_from("<Q", self.m, 0x10)[0]               # DirectoryTableBase
        assert self.m[0x2004:0x200C] == b"RDMPDUMP"
        data_off = struct.unpack_from("<Q", self.m, 0x2018)[0]             # 0x2090
        nruns = struct.unpack_from("<I", self.m, 0x2020)[0]                # 6
        self.runs, off = [], data_off                                      # (base_pfn, count, file_off)
        for i in range(nruns):
            base, cnt = struct.unpack_from("<QQ", self.m, 0x2030 + 16 * i)
            self.runs.append((base, cnt, off))
            off += cnt * PAGE
        assert off == len(self.m)

    def read_phys(self, pa, size):
        pfn, rem = divmod(pa, PAGE)
        for base, cnt, off in self.runs:
            if base <= pfn < base + cnt:
                start = off + (pfn - base) * PAGE + rem
                return self.m[start:start + size]
        return b"\x00" * size

    def v2p(self, va):
        table = self.dtb & ~0xFFF
        for level, shift in enumerate((39, 30, 21, 12)):
            e = struct.unpack("<Q", self.read_phys(table + ((va >> shift) & 0x1FF) * 8, 8))[0]
            # Valid, or a transition PTE (bit 11 set, prototype bit 10 clear): page still resident in RAM.
            # The Vult page's PTE is 0x70c56880, i.e. trimmed to the standby list but not yet reused.
            if not e & 1 and not (e & 0x800 and not e & 0x400):
                raise ValueError(f"{va:#x} not present")
            if level in (1, 2) and e & 0x80:                               # 1 GB / 2 MB page
                mask = (1 << shift) - 1
                return (e & 0xFFFFFFFFFF000 & ~mask) | (va & mask)
            table = e & 0xFFFFFFFFFF000
        return table | (va & 0xFFF)


def main(path):
    d = RdmpDump(path)

    vault = d.read_phys(d.v2p(VULT_VA), PAGE)
    block = vault[:32]
    assert vault == block * (PAGE // 32)
    print(f"[+] Vult page {VULT_VA:#x} = 32-byte block x128: {block.hex()}")

    i = d.m.find(USAGE)
    assert i != -1, "exploit image not resident"
    key = d.m[i + KEY_DELTA:i + KEY_DELTA + 16]
    print(f"[+] taskhostw.exe XOR key (RVA 0x18870):   {key.hex()}")

    # Same decode the exploit runs after its memcpy: out[i] = vault[i] ^ key[i & 0xF]
    flag = bytes(b ^ key[j & 0xF] for j, b in enumerate(block)).rstrip(b"\x00")
    print(f"[+] flag: {flag.decode()}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "ctf.dmp")
```

Output:

```text
$ python solve.py ctf.dmp
[+] Vult page 0xffffe28eb2d1f000 = 32-byte block x128: 09a6720b30f3ba6d128250bc3d8a6a2533b04e0c27fbb857009d4aaf28e3197a
[+] taskhostw.exe XOR key (RVA 0x18870):   5ac3117e429ad40866f12bc855e3197a
[+] flag: Securinets{this_is_real_flag}
```

## Why this is the real flag

The 10 readable strings in the flag format are bait. This one is different because of where it comes from: it is the page that the exploit was about to copy, decoded with the key and formula that the exploit was about to use.

## What I learned

- "Not present" does not mean "gone". A transition page is still in RAM, and a tool that checks only bit 0 misses it.
- In a dump of an attack, read the attacker's plan first. The ROP chain gave the address, the length and the direction of the copy.
- An unsupported format can be a small problem. Here it was one table with six rows.

Tools: Python 3.14, Volatility 3 2.28.2 (recon only), capstone and pefile for `bomb.sys` and `taskhostw.exe`.

## Flag

![The site's cat asleep under a captured flag](flag.px.png)

```text
Securinets{this_is_real_flag}
```
