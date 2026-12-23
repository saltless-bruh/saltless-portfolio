# Old Calculator

`writeup` · `crypto` · `2026-10` · `securinets ctf 2026` · `no flag`

![An old desk calculator that shows 9.043. Its division key has fallen off](old-calculator.px.png)

A server hides a line, `y = a*x + b`, and lets you look at one single number per round. Its calculator can add and multiply, but it cannot divide. The solve teaches it to divide with Newton's method, then packs both secrets into the one number it may show.

**No flag:** the server accepted all 16 rounds, then returned an empty flag. It did this on two full runs.

An AI agent did the reading. I did the solve.

## The problem in one picture

```text
 on the server                              you may
 ┌───────────────────────────────┐
 │ x: 100 random numbers, 8-bit  │   add, multiply cells
 │ y: y[i] = a*x[i] + b          │   add, multiply by a constant
 │ a, b: new in every round      │   (you never see the cells)
 └───────────────┬───────────────┘
                 │ reveal ONE cell, only if 0 <= value <= 255
                 ▼
            one number  ──▶  work out a and b  ──▶  answer F(q)
```

Two unknowns, one look. That is the whole difficulty. On paper it is easy: two points give a line, `a = (y1 - y0) / (x1 - x0)`. But the points are hidden, and there is no division.

## Step 1: Find the real rules

The README leaves out the behavior that decides the solve, so I tested it:

| Probe | Result |
|---|---|
| `submit` on a large or negative value | error, and the **session closes** |
| repeated squaring of `x[0]` | 144, 374, 2281, 8841 bits: normal big integers, no modulus |
| `(y1-y0)(x2-x0) - (y2-y0)(x1-x0)` | always `0`, so F is a line |
| `y0*x1 - y1*x0` | not zero, so `b` is not 0 |
| wrong final answer | shows the right value, but ends the session |
| `mult_const` with `0.5` | **accepted** (`110.0`) |
| `mult_const` with `"1/2"` or `1e300` | rejected |

The third probe is worth a closer look. It proves that F is a line without seeing any point. If `y = a*x + b`, then `y1 - y0 = a(x1 - x0)` and `y2 - y0 = a(x2 - x0)`. Put these in, and both products are `a(x1-x0)(x2-x0)`. The difference is 0 for every line, and almost never 0 for anything else.

The probe with `0.5` is the way in. Constants can be fractions, so the calculator works with real numbers.

Observed ranges: `1 <= a <= 16` and `0 <= b <= 16`.

## Step 2: Write the slope so that only one division is left

Move the line so that it goes through the origin. With `D_i = x_i - x_0` and `N_i = y_i - y_0`, the `b` disappears: `N_i = a * D_i`. Then multiply by `D_i` and add six pairs together:

```text
 S = sum(N_i * D_i)  =  a * sum(D_i * D_i)  =  a * Q

 so   a = S / Q
```

Why six pairs and not one? With one pair, `D` can be 0 when two random numbers are equal, and it can be negative. `Q` is a sum of squares: it is never negative, and it is 0 only if all seven numbers are equal.

`S` and `Q` need only adding and multiplying. What remains is one division, `1/Q`.

## Step 3: Divide without dividing

Newton's method finds `1/Q` with multiplication only. Start with a guess `r`, and repeat:

```text
 r  <-  r * (2 - Q*r)
```

**Why it works.** Let the error be `e = 1 - Q*r`. It is 0 exactly when `r = 1/Q`. After one step:

```text
 e' = 1 - Q*r*(2 - Q*r)
    = 1 - 2*Q*r + (Q*r)^2
    = (1 - Q*r)^2
    = e^2
```

The new error is the old error squared. If `e` is between -1 and 1, it falls to 0, and the number of correct digits doubles at each step.

**Where to start.** We need `|1 - Q*r| < 1`, so `0 < r < 2/Q`. Each `D` is at most 255, so `Q` is at most `6 * 255^2 = 390150`, which is less than `2^19`. The start `r = 2^-20` is always inside, for every round, without a look at `Q`. The calculator can make it: 1 times 1/256, times 1/256, times 1/16.

Here is a real run in a simulation of the calculator, with `x = 165, 77, 202, 24, 37, 48, 187`, `a = 11`, `b = 9`. Then `Q = 59551`.

| Step | Q*r | error |
|---|---|---|
| 0 | 0.0568 | 0.943 |
| 1 | 0.1104 | 0.890 |
| 2 | 0.2085 | 0.792 |
| 3 | 0.3736 | 0.626 |
| 4 | 0.6076 | 0.392 |
| 5 | 0.8460 | 0.154 |
| 6 | 0.9763 | 0.0237 |
| 7 | 0.99944 | 0.00056 |
| 8 | 0.9999997 | 0.0000003 |

```text
 error
 1.0 |#  #
     |#  #  #
     |#  #  #  #
 0.5 |#  #  #  #
     |#  #  #  #  #
     |#  #  #  #  #  #
 0.0 +--------------------------
      0  1  2  3  4  5  6  7  8    step
      slow while the error is near 1, then sudden
```

I use 30 steps. A very small `Q` starts further away and needs more of them, and extra steps do no harm. I checked this offline on 200,000 random cases.

## Step 4: Put two numbers into one

Now `a = S*r` and `b = y0 - a*x0` are both in hidden cells, and only one may be shown. The obvious packing is `16a + b`. It fails, because both values can be 16:

```text
 a = 1, b = 16   ──▶  16 + 16 = 32
 a = 2, b = 0    ──▶  32 +  0 = 32      same number, two answers
```

It also goes above 255. So use the part after the decimal point instead, and show `b + a/256`:

```text
     9 . 04296875
     │   └──────── 0.04296875 * 256 = 11   ──▶  a = 11
     └──────────── whole part              ──▶  b = 9
```

`a/256` is always less than 1, so the two never overlap. The total is at most `16 + 16/256`, far below 255. The simulated run above gives exactly `9.04296875`.

## Step 5: Make it fast

One round is 171 operations. My first version waited for each reply, and 16 rounds took about 70 minutes. But the program is the same in every round: no operation depends on a reply.

```text
 one at a time     op ─▶ reply, op ─▶ reply, ...    171 trips
 all at once       op op op op ... ─▶ all replies     1 trip
```

The server reads one JSON line at a time, so all 171 lines can go in one write. A full run then takes about 20 seconds.

## The full solver

```python
#!/usr/bin/env python3
"""Old Calculator, pipelined: send a whole round's operations in one write, then read the replies.

Usage: python fast_solve.py [host] [port]
"""
import json
import re
import socket
import sys
import time

HOST = sys.argv[1] if len(sys.argv) > 1 else "calculator-crypto.securinets.tn"
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 4873
K = 6          # data pairs for the least-squares slope
NEWTON = 30    # Q < 6*255^2 < 2^19; from r0 = 2^-20 the error halves ~20 times, then converges quadratically
PROMPT = b"Enter JSON: "


class Conn:
    def __init__(self):
        self.s = socket.create_connection((HOST, PORT), timeout=30)
        self.buf = b""

    def _fill(self, t):
        self.s.settimeout(t)
        chunk = self.s.recv(1 << 16)
        if not chunk:
            raise EOFError(self.buf.decode(errors="replace"))
        self.buf += chunk

    def read_prompts(self, n, t=30):
        """Read until n prompts have arrived; return the n reply bodies."""
        while self.buf.count(PROMPT) < n:
            self._fill(t)
        out = []
        for _ in range(n):
            i = self.buf.index(PROMPT) + len(PROMPT)
            out.append(self.buf[:i].decode(errors="replace"))
            self.buf = self.buf[i:]
        return out

    def read_until(self, mark, t=30):
        while mark not in self.buf:
            self._fill(t)
        i = self.buf.index(mark) + len(mark)
        out, self.buf = self.buf[:i], self.buf[i:]
        return out.decode(errors="replace")

    def drain(self, t=5):
        try:
            while True:
                self._fill(t)
        except (socket.timeout, EOFError):
            pass
        out, self.buf = self.buf, b""
        return out.decode(errors="replace")


def build_round():
    """Return (ops, out_cell) computing out = b + a/256 for F(x) = a*x + b."""
    ops = []
    X = lambda i: ("x", i)
    Y = lambda i: ("y", i)
    scratch = iter(range(99, 40, -1))
    T = lambda: X(next(scratch))

    def op2(kind, a, b, d):
        ops.append({"operation": kind, "source": [a[0], b[0]], "source_index1": a[1],
                    "source_index2": b[1], "destination": d[0], "dest_index": d[1]})

    def opc(kind, a, k, d):
        ops.append({"operation": kind, "source": a[0], "index": a[1], "const": k,
                    "destination": d[0], "dest_index": d[1]})

    nx0, ny0, sp, sq = T(), T(), T(), T()
    opc("mult_const", X(0), -1, nx0)
    opc("mult_const", Y(0), -1, ny0)
    opc("mult_const", X(0), 0, sp)
    opc("mult_const", X(0), 0, sq)
    for i in range(1, K + 1):
        d, n, p = T(), T(), T()
        op2("add", X(i), nx0, d)                  # D_i = x_i - x_0
        op2("add", Y(i), ny0, n)                  # N_i = y_i - y_0 = a*D_i
        op2("mult", n, d, p); op2("add", sp, p, sp)
        op2("mult", d, d, p); op2("add", sq, p, sq)
    r, u = T(), T()
    opc("mult_const", X(0), 0, r); opc("add_const", r, 1, r)
    opc("mult_const", r, 1 / 256, r); opc("mult_const", r, 1 / 256, r); opc("mult_const", r, 1 / 16, r)  # r0 = 2^-20
    for _ in range(NEWTON):                       # r <- r*(2 - sq*r)  ->  1/sq
        op2("mult", sq, r, u)
        opc("mult_const", u, -1, u); opc("add_const", u, 2, u)
        op2("mult", r, u, r)
    a, b, out = T(), T(), T()
    op2("mult", sp, r, a)                         # a = sum(N*D)/sum(D^2)
    op2("mult", a, X(0), b)
    opc("mult_const", b, -1, b); op2("add", b, Y(0), b)          # b = y0 - a*x0
    opc("mult_const", a, 1 / 256, out); op2("add", out, b, out)  # b + a/256  (< 256)
    return ops, out


def main():
    t0 = time.time()
    c = Conn()
    print(c.read_prompts(1)[0].strip().replace("\n", " "), flush=True)
    ops, out = build_round()
    payload = b"".join(json.dumps(o).encode() + b"\n" for o in ops)
    print(f"{len(ops)} ops/round", flush=True)
    for rnd in range(1, 17):
        tr = time.time()
        c.s.sendall(payload)
        replies = c.read_prompts(len(ops))
        bad = [r for r in replies if "successful" not in r]
        if bad:
            print("op failed:", bad[0], flush=True); return
        c.s.sendall(json.dumps({"operation": "submit", "source": out[0], "index": out[1]}).encode() + b"\n")
        resp = c.read_until(b"number }")
        m = re.search(r"submitted is: ([-\d.e+]+).*?random number (\d+)", resp, re.S)
        if not m:
            print("submit failed:", resp, flush=True); return
        v, q = float(m.group(1)), int(m.group(2))
        b_ = int(v + 1e-6); a_ = round((v - b_) * 256)
        ans = a_ * q + b_
        c.s.sendall(json.dumps({"y": ans}).encode() + b"\n")
        print(f"round {rnd:2d}: v={v!r} a={a_} b={b_} F({q})={ans}  [{time.time() - tr:.1f}s]", flush=True)
        if rnd < 16:
            nxt = c.read_prompts(1)[0]
            if "Round" not in nxt:
                print("unexpected:", nxt, flush=True); return
    print("FINAL:", repr(c.drain()), flush=True)
    print(f"total {time.time() - t0:.1f}s", flush=True)


if __name__ == "__main__":
    main()
```

Run against the live service:

```text
Round 1: Enter JSON:
171 ops/round
round  1: v=9.0078125 a=2 b=9 F(28)=65  [1.0s]
round  2: v=12.0234375 a=6 b=12 F(68)=420  [0.8s]
round  3: v=9.042968750000227 a=11 b=9 F(98)=1087  [0.8s]
round  4: v=14.02734375 a=7 b=14 F(131)=931  [0.8s]
round  5: v=11.03125 a=8 b=11 F(232)=1867  [0.8s]
round  6: v=6.01171875 a=3 b=6 F(208)=630  [0.8s]
round  7: v=16.062500000000227 a=16 b=16 F(7)=128  [0.8s]
round  8: v=5.04296875 a=11 b=5 F(38)=423  [0.6s]
round  9: v=6.015625000000114 a=4 b=6 F(1)=10  [0.8s]
round 10: v=4.04296875 a=11 b=4 F(169)=1863  [0.8s]
round 11: v=9.0390625 a=10 b=9 F(121)=1219  [0.8s]
round 12: v=16.0546875 a=14 b=16 F(162)=2284  [0.8s]
round 13: v=13.039062500000455 a=10 b=13 F(142)=1433  [0.6s]
round 14: v=9.003906250000028 a=1 b=9 F(39)=48  [0.8s]
round 15: v=13.01953125 a=5 b=13 F(135)=688  [0.8s]
round 16: v=15.042968749999773 a=11 b=15 F(38)=433  [0.8s]
FINAL: '{"flag": ""}
'
total 19.4s
```

Round 7 has `a = b = 16`, the case that breaks `16a + b`. Several rounds show small rounding errors such as `...0227`. They are billions of times smaller than the 1/256 steps we read, so rounding removes them.

## Why there is no flag

After 16 correct rounds the server answered `{"flag": ""}`. It did this after a 70-minute run and after a 19-second run, so it is not a time limit. The most likely cause is that the flag was not set on the server. Less likely, the server holds it back from solutions that use fractions.

The README also has small mistakes: an example called "Add x[2]=x[0]\*x[1]" adds, and "Multiply constant x[5]=y[1]+5" multiplies.

## What I learned

- A missing operation is often only hidden. Add and multiply are enough to divide.
- Choose a start that is safe for every case. Then the method needs no information about the hidden numbers.
- Test packing at its limits. `16a + b` works for 15 and fails for 16.

## Flag

![The site's cat asleep beside an empty flagpole](no-flag.px.png)

```text
Not obtained: the server returned {"flag": ""}
after all 16 rounds were accepted
(two full runs, 2026-10-18).
```
