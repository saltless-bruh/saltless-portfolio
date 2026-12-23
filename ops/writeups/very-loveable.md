# Very_Loveable

`writeup` · `reverse` · `2026-12` · `tuctf 2026`

![A red heart with a keyhole, inside three boxes marked PACKER, LUAJIT and ARX](very-loveable.px.png)

A Windows program checks a 32-character flag behind a packer, a virtual machine and a modified LuaJIT. Under all of it is one small piece of arithmetic, used twelve times. It can be run backwards, so the answer stored in the program turns back into the flag.

An AI agent did the reading. I did the solve.

## The problem in one picture

```text
 what protects it                         what it does
 ┌─ packer (.orca0, .orca1) ─────────┐
 │ ┌─ C code, hidden in a VM ──────┐ │    mix words, r = 5
 │ │                               │ │    mix words, r = 11
 │ └───────────────────────────────┘ │
 │ ┌─ LuaJIT, opcodes shuffled ────┐ │
 │ │ ┌─ stack machine, 11 bytes ─┐ │ │    mix words, r = 17
 │ │ └───────────────────────────┘ │ │    compare with target
 │ └───────────────────────────────┘ │
 └───────────────────────────────────┘
        four layers                          one idea
```

The left side is most of the work. The right side is most of the solution.

## Step 1: Get past the packer

The file has a custom packer (`RORAPACK` in its header), so the real code exists only while the program runs. It also reads with `ReadConsoleInputW`, which needs a real console and not a pipe.

I ran it under Wine inside a pseudo-terminal. A program that waits for a key has already unpacked itself, so that is the moment to copy it from memory:

```text
 start ──▶ unpack ──▶ asks for input ──▶ waits for a key
                                              │
                           /proc/<pid>/mem ◀──┘  copy the image
                                                 at 0x140000000
```

Breakpoints in gdb never fired. So the rest is reading the copy, and running single functions from it in Unicorn, a CPU emulator.

## Step 2: Read the modified Lua

At `0x140001870` the program creates a Lua state and loads a chunk named `receiver` with `luaL_loadbufferx`. Normal tools cannot read the chunk, because LuaJIT was changed in two ways:

| Change | How to undo it |
|---|---|
| 0x68 opcodes in a shuffled order | the shuffle has a fixed seed: emulate `0x140027250` and take the table |
| text constants XORed with a key stream | emulate the stream function at `0x140003420` |

The seed for each text is `((idx+1)*0x9e3779b9) ^ 0x947eb8a3 ^ len`. In both cases I did not rewrite the hidden code. I let it run and wrote down what it returned.

The decrypted constants are the names of bit functions, a 32-byte target, and an 11-byte program: `04 01 02 04 03 11 05 06 02 07 08`. It runs on a small stack machine:

```text
 instruction    stack after it
 push a         a
 push b         a  b
 add            a+b
 push 17        a+b  17
 rol            x                 x = rol(a+b, 17)
 dup            x  x
 push b         x  x  b
 bxor           x  b^x
 ret            returns (x, b^x)
```

## Step 3: Recognize the same thing in C

Before Lua, the C code at `0x140001a40` changes the input, using a function that is hidden in a virtual machine at `0x1400033e0`. Reading that machine is slow work. Testing it is quick: call it in the emulator with simple numbers and look at the results. They fit one formula:

```text
 F(a, b, r) = (x, b ^ x)     where  x = rol(a + b, r)
```

It is the same as the Lua program, with another `r`. This kind of mix is called ARX: add, rotate, XOR.

Now the whole check is known. The 32 characters are 8 words of 32 bits, and each round mixes them in pairs:

```text
 word       0   1   2   3   4   5   6   7
 r = 5      └───┘   └───┘   └───┘   └───┘      neighbors
 r = 11     └───────┘       └───────┘          two apart
                └───────┘       └───────┘
 r = 17     └───────────────┘                  four apart
                └───────────────┘
                    └───────────────┘
                        └───────────────┘
```

After three rounds, every output word depends on all eight input words (1, then 2, then 4, then 8). So you cannot guess the flag in small parts, as you could with a simpler check.

## Step 4: Run it backwards

One mix gives `x = rol(a+b, r)` and `y = b ^ x`. We have `x` and `y`, and want `a` and `b`:

```text
 y ^ x          = (b ^ x) ^ x   = b
 ror(x, r)      = a + b
 ror(x, r) - b  = a
```

Nothing is lost at any step, so there is exactly one answer. A check has to lose information, as a hash does. This one only stirs.

Here is the first pair of the real flag, forwards. `TUCT` is `0x54435554`, because the lowest byte comes first:

```text
 a = 54435554   b = 68777b46
 a + b          = bcbad09a
 rol 5          = 975a1357   = x
 b ^ x          = ff2d6811   = y
```

And backwards: `ff2d6811 ^ 975a1357 = 68777b46`, which is `b`. Rotate `975a1357` right by 5 to get `bcbad09a`, subtract `b`, and `54435554` is back.

For the whole flag, undo the rounds in the opposite order:

```text
 forwards    flag ─ r=5 ─▶ ─ r=11 ─▶ ─ r=17 ─▶ target
 backwards   flag ◀─ r=5 ─ ◀─ r=11 ─ ◀─ r=17 ─ target
```

## The full solver

```python
import struct

M = 0xffffffff
rol = lambda x, r: ((x << r) | (x >> (32 - r))) & M
ror = lambda x, r: ((x >> r) | (x << (32 - r))) & M

def G(a, b, r):            # mix used in C (r=5, 11) and in the Lua VM (r=17)
    x = rol((a + b) & M, r)
    return x, b ^ x

def Ginv(x, y, r):
    b = x ^ y
    return (ror(x, r) - b) & M, b

# 32-byte target: Lua string constant kgc[3], decrypted with the VM keystream
T = bytes.fromhex("5d0851ad4fb08c11c07e0f6f97c295bd0367517ec01f799988bc82b13af5db45")

w = list(struct.unpack('<8I', T))
for i in range(4):          w[i], w[i+4] = Ginv(w[i], w[i+4], 17)  # Lua stage
for i in (0, 1, 4, 5):      w[i], w[i+2] = Ginv(w[i], w[i+2], 11)  # C round 2
for i in (0, 2, 4, 6):      w[i], w[i+1] = Ginv(w[i], w[i+1], 5)   # C round 1
flag = struct.pack('<8I', *w)

# forward check
v = list(struct.unpack('<8I', flag))
for i in (0, 2, 4, 6):      v[i], v[i+1] = G(v[i], v[i+1], 5)
for i in (0, 1, 4, 5):      v[i], v[i+2] = G(v[i], v[i+2], 11)
for i in range(4):          v[i], v[i+4] = G(v[i], v[i+4], 17)
assert struct.pack('<8I', *v) == T
print(flag.decode())
```

Output:

```
TUCTF{wh4t_4_l0v31y_d4y_4863456}
```

The script runs the rounds forwards again and compares with the target. I also typed the flag into the real program under Wine, and it printed `PASS`.

## What I learned

- Protection hides the code, not what the code does. Call it with small numbers and look at the results.
- Wait for the program to unpack itself. It has to.
- Check whether a "check" can be undone before you try to guess. Add, rotate and XOR all can.

Tools: Wine, radare2 and objdump, Python 3 with Unicorn.

## Flag

![The site's cat asleep under a captured flag](flag.px.png)

```
TUCTF{wh4t_4_l0v31y_d4y_4863456}
```
