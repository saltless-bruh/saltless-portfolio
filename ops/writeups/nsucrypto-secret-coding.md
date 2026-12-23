# Secret coding

`writeup` · `crypto` · `2026-10` · `nsucrypto 2026`

![A safe with six number dials and a row of twelve lamps: green, red or dark](nsucrypto-secret-coding.px.png)

Twelve equations hide six numbers, and every equation is a little bit wrong. This is the idea behind modern encryption that is safe against quantum computers. At this small size it falls to one observation: guess only as many errors as you need.

NSUCRYPTO 2026, round 1, section B, problem 4. Score: 4 of 4.

I did the solve. AI only wrote this page.

## The problem in one picture

```text
      A (12 rows, 6 columns)        s          e          b
 ┌                          ┐    ┌    ┐     ┌    ┐     ┌    ┐
 │  -5  -8   0  -1  -1  -4  │    │ s1 │     │ e1 │     │ -18│
 │  -5  -6   5  -7  -8  -6  │    │ s2 │     │ e2 │     │  -1│
 │  -2  -1   8  -8  -2   5  │  * │ .. │  +  │ .. │  =  │  83│
 │           ...            │    │ s6 │     │    │     │ .. │
 │ -30  22 -56   0 -42  25  │    └    ┘     │e12 │     │-426│
 └                          ┘               └    ┘     └    ┘
        known                   secret,    -1, 0 or 1   known
                                -10..10
```

The name is **Learning With Errors**. Without `e`, this is school mathematics. With `e`, the usual method breaks.

## Step 1: Why a small error is a big problem

You solve linear equations by adding and subtracting multiples of rows. Each time, the errors are multiplied and added too. A small example:

```text
 true          3x + 2y = 12        x = 2, y = 3
               4x + 3y = 17

 b wrong by 1  3x + 2y = 13        x = 5, y = -1
               4x + 3y = 17
```

One error of 1 in `b`, and the answer is not near the truth. In real systems, with hundreds of unknowns and a modulus, nobody knows a fast way around it.

## Step 2: Count what you can guess

If we knew the errors, we could subtract them and solve normally. So guess the errors. How many guesses is that?

| Guess | Number |
|---|---|
| the whole secret, 21 values for each | 21^6 = 85,766,121 |
| all twelve errors | 3^12 = 531,441 |
| **six errors only** | **3^6 = 729** |

The third line is the idea. There are six unknowns, so six correct equations are enough to find them. The other six equations are not needed to **find** `s`. They can **test** it.

```text
 rows 1-6    ──▶  guess e1..e6  ──▶  solve  ──▶  a candidate s
                                                     │
 rows 7-12   ──▶  compute b - A*s  ◀─────────────────┘
                       │
                       ├─ all in {-1, 0, 1}  ──▶  keep
                       └─ anything else      ──▶  throw away
```

## Step 3: Each guess gives one candidate

For the first six rows to have exactly one solution, their determinant must not be 0. It is 225,040.

That number helps in a second way. The solution of such a system is a fraction, with a denominator that divides 225,040. The true `s` has whole numbers. So a wrong guess almost always gives fractions, and is thrown away before the test on rows 7 to 12.

To see this, the arithmetic must be exact. With normal floating-point numbers, `2.9999999` could be 3 or not. Python's `Fraction` keeps each value as a true fraction, and the question "is it a whole number?" has a clear answer.

## The full solver

```python
from fractions import Fraction
from itertools import product

A = [[-5, -8, 0, -1, -1, -4],       [-5, -6, 5, -7, -8, -6],
     [-2, -1, 8, -8, -2, 5],        [-1, 6, 0, -8, -3, 5],
     [2, 0, -4, -2, 2, -5],         [-6, 4, -5, 3, 3, 0],
     [34, -8, -9, 12, 12, -8],      [30, -8, -1, 16, 39, 2],
     [9, 5, 29, -11, -9, -7],       [-37, -3, -58, 12, -4, 32],
     [4, -30, -12, 6, 35, -10],     [-30, 22, -56, 0, -42, 25]]
b = [-18, -1, 83, 37, -8, -85, 156, 231, 142, -340, 96, -426]

def solve(M, y):
    """Exact Gauss-Jordan elimination over the rationals."""
    n = len(M)
    R = [[Fraction(v) for v in row] + [Fraction(t)] for row, t in zip(M, y)]
    for c in range(n):
        p = next(r for r in range(c, n) if R[r][c] != 0)
        R[c], R[p] = R[p], R[c]
        R[c] = [v / R[c][c] for v in R[c]]
        for r in range(n):
            if r != c and R[r][c] != 0:
                R[r] = [x - R[r][c] * y for x, y in zip(R[r], R[c])]
    return [row[n] for row in R]

integral, found = 0, []
for guess in product((-1, 0, 1), repeat=6):          # the errors on rows 1-6
    s = solve(A[:6], [b[i] - guess[i] for i in range(6)])
    if any(x.denominator != 1 for x in s):
        continue
    integral += 1
    s = [int(x) for x in s]
    e = [b[i] - sum(A[i][j] * s[j] for j in range(6)) for i in range(12)]
    if all(abs(x) <= 1 for x in e):                  # rows 7-12 must fit too
        found.append((s, e))

print("guesses: 729 | integer s:", integral, "| fit all 12 rows:", len(found))
print("s =", found[0][0])
print("e =", found[0][1])
```

Output:

```text
guesses: 729 | integer s: 1 | fit all 12 rows: 1
s = [7, -4, 3, -6, 2, 5]
e = [1, -1, 0, 1, -1, 0, 1, 0, -1, 1, 0, -1]
```

Of 729 guesses, 728 gave fractions. The one that was left also fits the six rows it had never seen.

## Step 4: Check it by hand and by force

Row 1, by hand:

```text
 (-5)(7) + (-8)(-4) + (0)(3) + (-1)(-6) + (-1)(2) + (-4)(5)
 =  -35  +    32    +   0    +     6    +   -2    +  -20
 =  -19

 b1 = -18,  so  e1 = -18 - (-19) = 1        in {-1, 0, 1}
```

All twelve rows:

| Row | A*s | e | b |
|---|---|---|---|
| 1 | -19 | 1 | -18 |
| 2 | 0 | -1 | -1 |
| 3 | 83 | 0 | 83 |
| 4 | 36 | 1 | 37 |
| 5 | -7 | -1 | -8 |
| 6 | -85 | 0 | -85 |
| 7 | 155 | 1 | 156 |
| 8 | 231 | 0 | 231 |
| 9 | 143 | -1 | 142 |
| 10 | -341 | 1 | -340 |
| 11 | 96 | 0 | 96 |
| 12 | -425 | -1 | -426 |

By force: I also tried all 85,766,121 secrets with numpy. Only this one keeps every error in {-1, 0, 1}.

The solver never uses the rule `|s_j| <= 10`. So the answer is the only one even without that rule.

## Why the real thing is safe

The number of guesses is `3^n` for `n` unknowns. Here `n = 6`. The secret keys of real systems have hundreds of unknowns, and `3^500` is a number with 239 digits. The equations are also taken modulo a number, so "is it a whole number?" no longer throws anything away.

## What I learned

- Separate the equations that find an answer from the ones that test it.
- Before you guess, count each possible thing to guess. The best one was not the secret.
- Exact arithmetic turns "almost a whole number" into yes or no.

## Answer

![The site's cat asleep under a captured flag](flag.px.png)

```text
s = (7, -4, 3, -6, 2, 5)
e = (1, -1, 0, 1, -1, 0, 1, 0, -1, 1, 0, -1)
```
