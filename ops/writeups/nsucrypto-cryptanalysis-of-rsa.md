# Cryptanalysis of RSA

`writeup` · `crypto` · `2026-10` · `nsucrypto 2026`

![A skull on a theater stage. The stone under it has split into two parts, P and Q](nsucrypto-cryptanalysis-of-rsa.px.png)

An RSA key of 1029 bits and two encrypted messages, with nothing weak to see. But the first message encrypts to itself. That strange fact is enough to split the modulus into its two primes, and then the second message opens in the normal way.

NSUCRYPTO 2026, round 1, section B, problem 2. Score: 6 of 6.

I did the solve. AI only wrote this page.

## The problem in one picture

RSA works with a public modulus `n = p * q`. Anyone can encrypt. To decrypt, you need `p` and `q`, and nobody knows how to find them for a large `n`.

```text
 message M ── M^e mod n ──▶ C            everybody can do this
 message M ◀── C^d mod n ── C            only with d
                    ▲
                    └── d comes from p and q
                                  ▲
                                  └── hidden inside n
```

Given: `e`, `n`, `C1`, `C2`. Wanted: both messages.

## Step 1: The usual attacks fail

I tried them first, because they are cheap:

| Attack | Needs | Result |
|---|---|---|
| trial division | a small prime | none |
| Fermat | `p` close to `q` | no |
| Pollard p-1 | `p-1` with only small factors | no |
| Wiener | a small `d` | no |

The problem text has a remark about "the correct choice of a method". So the weak point is perhaps not in the key, but in the messages.

## Step 2: Encrypt the encrypted message

One more classic idea is a **cycle attack**. Encrypt `C` again and again. Encryption only shuffles the numbers below `n`, so one day you come back to the start, and the step before it is the message:

```text
 M ──▶ C ──▶ C^e ──▶ C^(e^2) ──▶ ... ──▶ M ──▶ C
```

Normally the circle is far too long. For `C1` it has length 1:

```text
 pow(C1, e, n) == C1        True
```

`C1` is a **fixed point**. It encrypts to itself, so `M1 = C1`, and the first message is done. (Is there another message with the same result? Not if `gcd(e, phi) = 1`, which we can test at the end.)

## Step 3: What a fixed point tells us

Write it down and divide by `C1`:

```text
 C1^e = C1   ──▶   C1^(e-1) = 1        (mod n)
```

Now use a fact about `n = p * q`: a calculation modulo `n` is two separate calculations, one modulo `p` and one modulo `q`. This is the Chinese remainder theorem.

```text
                    C1^k mod n
                   ╱          ╲
          C1^k mod p          C1^k mod q
```

For each prime there is a smallest `k` that gives 1, the **order** of `C1`. All other `k` that give 1 are multiples of it. For `k = e-1`, both sides are 1, so both orders divide `e-1`.

If we find a `k` where one side is 1 and the other is not, we win:

```text
 C1^k - 1   is a multiple of p          (left side is 1)
            is NOT a multiple of q      (right side is not 1)

 so   gcd(C1^k - 1, n) = p
```

And a gcd is fast, even for numbers of a thousand bits.

## Step 4: Find such a k

Start from `k = e-1`, where both sides are 1, and make it a little smaller. `e-1` has many small factors:

```text
 e-1 = 2^5 * 3^3 * 7^2 * 11^2 * 13 * 17 * 19 * 101 * 103 * 127 * r
                                                    (r: 221 bits)
```

Divide by one of the primes `f`. If the order modulo `p` needs that `f`, the left side breaks. The same holds for `q`. After the solve, with `p` known, I looked at what happens for each one:

| Drop | mod p | mod q | gcd gives |
|---|---|---|---|
| 2, 3, 7, 11, 13 or 17 | not 1 | not 1 | 1, nothing |
| **19** | **1** | **not 1** | **p** |
| 101, 103 or 127 | 1 | 1 | n, nothing |

Only 19 separates them, because 19 divides `q-1` but not `p-1`. I tried the primes in order, and 19 was the first that worked.

### The same thing with small numbers

Take `p = 7`, `q = 31`, so `n = 217`, and `e = 7`. The number 6 is a fixed point, because `6^7 mod 217 = 6`. So `6^6 = 1`. Now drop the factor 3 from the exponent 6:

```text
 6^2 = 36        36 mod 7  = 1       left side is 1
                 36 mod 31 = 5       right side is not

 gcd(36 - 1, 217) = gcd(35, 217) = 7      ◀── p
```

The real case is the same, with 1029 bits.

## Step 5: Normal RSA

Now `p` has 512 bits and `q = n / p` has 518. Then:

```text
 phi = (p-1) * (q-1)
 d   = inverse of e modulo phi
 M2  = C2^d mod n   ──▶   bytes   ──▶   text
```

`gcd(e, phi)` is 1, so each encrypted message has exactly one original. That also answers the question from step 2: `M1 = C1` is the only solution.

## The full solver

Only the standard library, and less than 0.1 seconds:

```python
from math import gcd

e = int(
    "478853242985154664467762146288559833356382026543431035766138282368"
    "12219086062545569"
)
n = int(
    "379703284647896346753254503828009959379851606332716949320398301386"
    "171316966425526386539378800151258587337311995631457605570369065453"
    "529230023765319342285073463098745982365680739537576969325080998775"
    "569316149313167427902779642495446233283994650628144477669265679070"
    "7840999338770431714571746372170728725349558017"
)
C1 = int(
    "163704387214409346643528781190375904112976150163669721461061165362"
    "047040394496554290354079052733090437858753423699103600464494362347"
    "753534265372671255786871274286428662434604838644848585499738163720"
    "928489885303745862212116800137226936723578245872796880460212364775"
    "5777142681549705923591889045263588042807864761"
)
C2 = int(
    "355381281178772898823963559035091503412951744375682488618045656685"
    "426084501262069008603654752644625019016885092765687446916010785494"
    "437852619471924295879928734145229524928856184485139454562589416369"
    "897821947694348226331319814036551968701821651230910791192048120451"
    "2100231399193382918006367533798052415091072350"
)

# 1. C1 is a fixed point of encryption, so M1 = C1
assert pow(C1, e, n) == C1

# 2. C1^(e-1) = 1 mod n. Drop the factor 19: still 1 mod p, no longer 1 mod q
p = gcd(pow(C1, (e - 1) // 19, n) - 1, n)
q = n // p
assert 1 < p < n and p * q == n

# 3. ordinary RSA decryption
phi = (p - 1) * (q - 1)
assert gcd(e, phi) == 1
M2 = pow(C2, pow(e, -1, phi), n)
assert pow(M2, e, n) == C2
print(M2.to_bytes((M2.bit_length() + 7) // 8, "big").decode())
```

## The check

- Both messages encrypt back to the given `C1` and `C2`.
- `M2` is clean text, and turning the text back into a number gives exactly `M2`.
- `M1` is not readable text. That is fine, because the problem says only that `M2` was made from text.

## How rare is this?

Every RSA key has fixed points: 0, 1 and `n-1` always. Their number is `(gcd(e-1, p-1) + 1) * (gcd(e-1, q-1) + 1)`. For this key it is about 2.4 * 10^19, because `e-1` shares many factors with both `p-1` and `q-1`. It sounds like a lot, but among 2^1029 numbers you never meet one by accident. This `C1` was chosen.

## What I learned

- Test the messages, not only the key.
- One number with a special property modulo `n` can be enough to factor `n`. The trick is to break the property for one prime only.
- `e` should be a simple, standard value. A strange `e` can have strange factors.

## Answer

![The site's cat asleep under a captured flag](flag.px.png)

`M1 = C1`, the number in the code. `M2` is the text:

```text
To be, or not to be, that is the question: Whether 'tis nobler in the
mind to suffer The Slings and Arrows of outrageous Fortune
```
