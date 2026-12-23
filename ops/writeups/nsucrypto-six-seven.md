# Six-seven!

`writeup` · `crypto` · `2026-10` · `nsucrypto 2026`

![A clock with seventeen hours. Its two hands point at 6 and at 7](nsucrypto-six-seven.px.png)

A small grid holds digits, two symbols and five empty cells, and its first row says that something times 6 is 2. That is false for normal numbers. The solve finds the kind of arithmetic where it is true, and shows that the title already contains the answer.

NSUCRYPTO 2026, round 1, section B, problem 1. Score: 2 of 2.

I did the solve. AI only wrote this page.

## The problem in one picture

```text
 ┌───┬───┬───┬───┬───┐
 │ ? │ * │ 6 │ = │ 2 │
 ├───┼───┼───┼───┼───┤
 │ 4 │ = │ 3 │ ? │ ? │
 ├───┼───┼───┼───┼───┤
 │ 0 │ ? │ 7 │ * │ ? │
 └───┴───┴───┴───┴───┘
```

The task is to fill the five cells and explain the result. Give them names, row by row: `a`, then `b c`, then `d e`.

## Step 1: Find the symbols before the numbers

Each row needs one `=` and one operator. That decides two cells with no arithmetic:

- Row 1 is complete: `a * 6 = 2`.
- Row 2 has its `=`, so `b` is the operator and `c` is a digit: `4 = 3 b c`.
- Row 3 has its `*`, so `d` must be the `=`: `0 = 7 * e`.

## Step 2: See that normal numbers fail

`a * 6 = 2` needs `a = 1/3`, and a cell holds one digit. So the numbers are not normal numbers. The usual choice in cryptography is **arithmetic modulo m**, where numbers go in a circle, like hours on a clock:

```text
 modulo 12:   10 + 5 = 15   ──▶   3
 modulo 17:    6 * 6 = 36   ──▶  36 - 34 = 2
```

Two numbers are equal modulo `m` when their difference is a multiple of `m`. So each row now says something about `m`, and `m` is a sixth unknown.

## Step 3: Let the title choose

"Six-seven!" gives a first guess: `a = 6` and `c = 7`. Put it in, with `b` as `*`, and see what `m` must be:

```text
 6 * 6 = 36  must equal 2    ──▶   m divides 36 - 2 = 34
 3 * 7 = 21  must equal 4    ──▶   m divides 21 - 4 = 17
```

Only a common divisor of 34 and 17 works. The divisors of 34 are 1, 2, 17 and 34. The divisors of 17 are 1 and 17. So `m = 17`, because everything is equal modulo 1.

The two rows did not have to agree. For two random guesses, the common divisor is usually 1, and then no arithmetic fits. A result of 17, a prime number, is a strong sign.

## Step 4: Fill the rest

**The last digit, e.** We need `7 * e = 0` modulo 17. Because 17 is prime, a product is 0 only if one factor is 0. So `e = 0`.

**The operator, b.** With `+`, row 2 is `4 = 3 + c`, so `c = 1`, which does not fit the title. With `-`, it needs `3 - c = 4`, so `c = 16`, which is not one digit. So `b` is `*`.

**Is each digit the only one?** Yes. Modulo a prime, every number except 0 has an inverse, so `a * 6 = 2` has exactly one solution. The code tests all ten digits.

## Step 5: Try to prove myself wrong

I found 17 because I used the title. Perhaps other systems work as well. So I dropped the title and tried everything: arithmetic modulo every `m` up to 119, and the finite fields GF(2^n) up to `n = 7`, with every way to build each field. For each one, I counted the fillings.

Six systems have exactly one filling. These are the four with a modulus:

| Modulus | a | c | e |
|---|---|---|---|
| 11 | 4 | 5 | 0 |
| **17** | **6** | **7** | **0** |
| 20 | 7 | 8 | 0 |
| 23 | 8 | 9 | 0 |

The other two are the two forms of GF(8). So the grid alone does not have one answer. The grid **and** the title do: only modulo 17 gives six and seven.

## The check in code

```python
from math import gcd

m = gcd(6*6 - 2, 3*7 - 4)            # the modulus that a=6, c=7 force
assert [a for a in range(10) if a*6 % m == 2] == [6]
assert [c for c in range(10) if 3*c % m == 4] == [7]
assert [e for e in range(10) if 7*e % m == 0] == [0]

for row in ("6*6=2", "4=3*7", "0=7*0"):
    l, r = row.split("=")
    assert eval(l) % m == eval(r) % m
    print(f"{row}   ({eval(l)} = {eval(r)} mod {m})")
print("modulus:", m)
```

Output:

```text
6*6=2   (36 = 2 mod 17)
4=3*7   (4 = 21 mod 17)
0=7*0   (0 = 0 mod 17)
modulus: 17
```

## What I learned

- When an equation is false, ask in which system it is true.
- A guess is fine if you then test the other possibilities. Here the test showed that the title is part of the puzzle, not decoration.

## Answer

![The site's cat asleep under a captured flag](flag.px.png)

```text
 6 * 6 = 2
 4 = 3 * 7        all modulo 17
 0 = 7 * 0
```
