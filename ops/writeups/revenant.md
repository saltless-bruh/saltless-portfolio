# revenant

`writeup` · `reverse` · `2026-10` · `securinets ctf 2026`

![A gravestone that says STAGE 2, STILL DEAD, and a green hand that comes up through the grass beside it](revenant.px.png)

A Vulkan program uses the graphics card to decrypt a second program hidden in its own file, and that second program refuses to live. The solve decrypts it offline, removes the line that kills it, then recovers a 76-byte flag with 171 questions and no algebra at all.

An AI agent did the reading. I did the solve.

## The problem in one picture

```text
 challenge (829536 bytes)                 data.bin
 ┌────────────────────────┐              ┌──────────┐
 │ loader                 │◀──key part───│          │
 │ SPIR-V shader (0xfec)  │              └──────────┘
 │ .stab, build-id        │
 ├────────────────────────┤   key = SHA-256(host, stub, data)
 │ encrypted payload      │            │
 │ 805264 bytes           │────────────┤ XTEA-CTR on the GPU
 ├────────────────────────┤            ▼
 │ length (8 bytes)       │     stage 2, an ELF in memory
 └────────────────────────┘            │
                                       ▼
                           dead flag set? ──yes──▶ "still dead."
                                       │ no (never happens)
                                       ▼
                           check(76 bytes) ──▶ correct / wrong
```

There are two locks. The first is the key for stage 2, which depends on the machine. The second is the check inside stage 2, which nobody can reach, because a byte that is never cleared stops the program first.

There is also bait: a readable `Securinets{5f3a…}` in `data.bin`, a `Securinets{c3b7…}` in a section named `.note.securinets`, and new random flags that stage 2 prints when the answer is wrong or a debugger is found.

## Step 1: Rebuild the key

The strings in the loader are hidden with `b ^ (0x1a + 0xb*i) ^ 0x37`. Decoded, they name everything the loader reads: `/proc/self/status`, `TracerPid:`, `/proc/self/exe`, `.stab`, `.note.gnu.build-id` and `data.bin`. The key is a hash of three pieces:

```text
 host name (8 bytes)          "blackkad"
 stub(data.bin[0:256])        XOR 8 bytes of the build-id
 data.bin[0xa0:0xb0]          16 bytes, as they are
              │
              ▼
          SHA-256  ──▶  32 bytes = 8 words  W0 .. W7
                        W0..W3 = XTEA key
                        W4, W5 = counter start
```

**The host name.** The loader expects one certain machine. Its `.stab` section XOR `0x5a` gives the name: `blackkad`.

**The stub.** This is a 42-byte routine, decrypted at run time. For each byte `b` of the data it rotates a 64-bit value and adds a constant: `h = ror(h, 1) ^ b`, then `h = h + 0xbf58476d1ce4e5b9`. The result for the real `data.bin` is `0xef5521f9b18c9958`.

**The trap.** With a debugger, a wrong host name or slow timing (`rdtsc`), the loader does not stop. It silently changes the key. You then get garbage, with no hint about why. That is a good reason to compute the key in Python and never run the loader.

## Step 2: Decrypt stage 2 without a graphics card

The shader is ordinary XTEA in counter mode. XTEA is a block cipher: 64 bits in, 64 bits out, 32 rounds of shift, XOR and add. Counter mode never uses it on the message. It encrypts a counter and XORs the result into the data:

```text
 block g:   (W4 + g, W5) ──▶ XTEA(key) ──▶ 8 key bytes
                                              │
              payload[8g : 8g+8] ────────────XOR──▶ stage 2
```

Each block depends only on its own number, which is why it suits a GPU: every thread takes one `g`. In Python the same work is a simple loop.

How do we know the key is right? The first four output bytes are `7f 45 4c 46`, the start of every Linux program (`\x7fELF`). A wrong key gives those four bytes with a chance of 1 in 2³².

## Step 3: Bring it back to life

Stage 2 tests one byte at `0x4c2330`. The byte starts at 1, and no code in the program writes to it. So the jump at `0x404060` is always taken:

```text
 before   404060:  0f 85 13 03 00 00     jne  still_dead
 after    404060:  90 90 90 90 90 90     nop (six times)
```

Six bytes changed, and the program asks for a flag.

## Step 4: See what kind of check it is

The real checker is at `0x403040`. It takes 76 bytes and sends them through five stages:

```text
 in[0..75]
    │  S-box          each byte replaced from a fixed table
    │  permutation    bytes change places, always the same way
    │  rotate         byte i rotated left by (i mod 7) + 1
    │  Salsa20 XOR    each byte XORed with a fixed key byte
    ▼
 out[0..75]  ── memcmp ──  target[0..75]
```

The usual way is to extract the table, the permutation and the Salsa20 key, and write the inverse. There is a shorter way. Look at what each stage does to **one** byte:

- The S-box looks at one byte and gives one byte.
- The permutation moves it, but does not change it or mix it.
- The rotation amount depends on the position, not on the input.
- The Salsa20 stream depends on its key, not on the input.

No stage ever mixes two bytes. So each output byte depends on exactly one input byte:

```text
 out[j] = f_j( in[ perm[j] ] )
```

Every `f_j` can be undone, because each stage can be undone. A 76-byte lock has become 76 separate 1-byte locks. In numbers:

| Method | Tries |
|---|---|
| guess all 76 printable bytes together | 95⁷⁶ |
| learn every `f_j` and `perm` separately | 95 + 76 = 171 |

## Step 5: Ask 171 questions

First, the program must show its work. At `0x4039fe` it calls `memcmp`. I point that call at a small piece of code, written over an unused decoy checker at `0x404540`, that prints both buffers. Now any input returns `out` and `target`.

**95 questions for the tables.** Send 76 copies of one character. Because every input byte is the same, the permutation does not matter, and position `j` of the answer is `f_j` of that character:

```text
 send  AAAA...A   ──▶   f_0(A)  f_1(A)  f_2(A)  ...  f_75(A)
 send  BBBB...B   ──▶   f_0(B)  f_1(B)  f_2(B)  ...  f_75(B)
  ...
```

**76 questions for the permutation.** Send all `A`, with one `B` at position `i`. Exactly one output byte changes, and its position `j` says where input byte `i` goes:

```text
 send  AAABAAAA...      input position i = 3
 out   ......x.....     only one byte differs, at position j
                        so perm[j] = 3
```

**Then read the answer.** For each `i`, take its `j`, and look in the table for the character whose `f_j` equals `target[j]`. Each `f_j` is one-to-one, so there is only one.

The program still has a timing check that sometimes prints a decoy. The solver sees that the answer has the wrong shape and asks again.

## The full solver

```python
#!/usr/bin/env python3
"""revenant solver: decrypt stage 2 offline, patch it, black-box invert the checker.

Usage: python3 solve.py [challenge] [data.bin]
Stage 2 is a static x86-64 Linux ELF. On Linux it runs directly; elsewhere set RUNNER.
"""
import hashlib, os, struct, subprocess, sys

CHAL = sys.argv[1] if len(sys.argv) > 1 else 'challenge'
DATA = sys.argv[2] if len(sys.argv) > 2 else 'data.bin'
RUNNER = os.environ.get('RUNNER', '').split()
M64, M32 = (1 << 64) - 1, 0xffffffff

# ---- Stage 1: rebuild the key the loader derives (correct-environment path) ----
exe = open(CHAL, 'rb').read()
data = open(DATA, 'rb').read()[:0x200]

nodename = bytes(b ^ 0x5a for b in exe[0x5678:0x5680])          # .stab ^ 0x5a = "blackkad"
h = 0                                                            # decrypted 42-byte stub
for b in data[:0x100]:
    h = ((h >> 1) | (h << 63)) & M64
    h = ((h ^ b) + 0xbf58476d1ce4e5b9) & M64
buildid = exe[0x5680:0x56a0]                                     # .note.gnu.build-id section
part2 = bytes(a ^ b for a, b in zip(struct.pack('<Q', h), buildid[0x14:0x1c]))
digest = hashlib.sha256(nodename + part2 + data[0xa0:0xb0]).digest()
W = struct.unpack('<8I', digest)
key, iv0, iv1 = W[:4], W[4], W[5]

# ---- Stage 1b: the SPIR-V compute shader = XTEA-CTR over the trailing payload ----
L = struct.unpack('<Q', exe[-8:])[0]
ct = exe[len(exe) - 8 - L:len(exe) - 8]
out = bytearray(L)
for g in range(L // 8):
    v0, v1, s = (iv0 + g) & M32, iv1, 0
    for _ in range(32):
        v0 = (v0 + ((((v1 << 4) ^ (v1 >> 5)) + v1) ^ (s + key[s & 3]))) & M32
        s = (s + 0x9e3779b9) & M32
        v1 = (v1 + ((((v0 << 4) ^ (v0 >> 5)) + v0) ^ (s + key[(s >> 11) & 3]))) & M32
    c0, c1 = struct.unpack_from('<II', ct, 8 * g)
    struct.pack_into('<II', out, 8 * g, c0 ^ v0, c1 ^ v1)
assert out[:4] == b'\x7fELF'

# ---- Stage 2: patch "still dead" gate + replace memcmp with a dump of both buffers ----
off = lambda va: va - 0x400000
out[off(0x404060):off(0x404060) + 6] = b'\x90' * 6               # jne still_dead -> nops
cave = 0x404540                                                  # unused decoy checker
stub = bytes.fromhex(
    '56' '4889fe' 'bf01000000' 'b801000000' 'ba4c000000' '0f05'  # write(1, transformed, 76)
    '5e' 'bf01000000' 'b801000000' 'ba4c000000' '0f05'           # write(1, target, 76)
    '31c0c3')                                                    # return 0
out[off(cave):off(cave) + len(stub)] = stub
out[off(0x4039fe):off(0x4039fe) + 5] = b'\xe8' + struct.pack('<i', cave - 0x403a03)
open('s2p', 'wb').write(out); os.chmod('s2p', 0o755)

def oracle(inp):
    """Return (transform(inp), target); retry if the rdtsc anti-timing path fired."""
    for _ in range(10):
        r = subprocess.run(RUNNER + ['./s2p'], input=inp, capture_output=True).stdout
        if r.startswith(b'flag: ') and len(r) >= 158:
            return r[6:82], r[82:158]
    raise RuntimeError('oracle failed')

# Every stage (S-box, permute, rol, Salsa20 XOR) is a per-byte bijection with an
# input-independent keystream, so out[j] depends only on in[perm[j]].
T, target = {}, None
for v in range(0x20, 0x7f):
    T[v], target = oracle(bytes([v]) * 76)
flag = bytearray(76)
for i in range(76):
    probe = bytearray(b'A' * 76); probe[i] = ord('B')
    j = next(j for j, (x, y) in enumerate(zip(oracle(bytes(probe))[0], T[65])) if x != y)
    flag[i] = next(v for v in T if T[v][j] == target[j])
print(flag.decode())
```

```text
$ python3 solve.py
Securinets{5db6ce3527dfeeafdf5da028ab9282f2bf2fe34400fa06da794cc50afaa43c0e}
```

## Check it against the real program

The solver uses a changed program, so I checked the result on one with only the dead jump removed and the real `memcmp` in place. The flag prints `[+] correct!`, three runs out of three. The readable flag from `data.bin` is rejected, and the program answers with a new random decoy.

## What I learned

- Before you invert an algorithm, ask which inputs reach which outputs. If one byte goes to one byte, a table is enough.
- A strong cipher does not help when the attacker controls the input and sees the output. Salsa20 here is only a fixed mask.
- A program that breaks its own key in silence is worse than one that exits. Compute such keys outside it.

## Flag

![The site's cat asleep under a captured flag](flag.px.png)

```
Securinets{5db6ce3527dfeeafdf5da028ab9282f2bf2fe34400fa06da794cc50afaa43c0e}
```
