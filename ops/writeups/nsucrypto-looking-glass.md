# Tell me, pretty looking-glass

`writeup` · `crypto` · `2026-10` · `nsucrypto 2026`

![A round mirror over a fireplace shows the sea. A cat sleeps on the rug and does not look](nsucrypto-looking-glass.px.png)

A mirror, a photo of the sea, a key, a ciphertext and a row of 16 letters, but no name for the cipher. The pictures are the name. After that, the decrypted text is not a message but a pattern of holes, and the secret word is what you see through it.

NSUCRYPTO 2026, round 1, section B, problem 9. Score: 4 of 4.

I did the solve. AI only wrote this page.

## The problem in one picture

```text
 given                                     missing
 key          NEWNSUCRYPTO2026             which cipher?
 ciphertext   3B68466BE44EAFFC
              E45734EE512550CA             what is the text for?
 letters      AZOCALRTYNOPUTIO
 pictures     a mirror, and the sea
```

## Step 1: Look at the sizes

Before the pictures, the lengths say a lot:

| Thing | Length |
|---|---|
| key | 16 characters = 128 bits |
| ciphertext | 32 hex digits = 16 bytes = 128 bits |
| letters | 16 |

A key of 128 bits and a block of 128 bits fit a modern block cipher, and there are several of them. The one that everybody knows is AES-128. A guess is good, but the problem also gives a proof.

## Step 2: Read the pictures

Under the mirror is a photo of the sea. A looking-glass turns things around:

![A photo of the sea with the word SEA, an arrow, and a round mirror that shows the word AES](nsucrypto-looking-glass-sea.px.png)

`SEA` backwards is `AES`. The size and the picture agree.

There is only one block, so there is no question about the mode. With one block and nothing else given, it is one plain AES decryption (ECB).

## Step 3: Decrypt, and see that it is right

The result is 16 bytes, and all of them are the characters `0` or `1`:

```text
 0001001010010101
```

Is that a real result, or luck? With a wrong key or a wrong cipher, each byte is random, one of 256 values. The chance that one byte is `0` or `1` is `2/256 = 2^-7`. For all sixteen:

```text
 (2^-7)^16 = 2^-112
```

That is as good as impossible. So the cipher and the key are right, although the text does not look like an answer.

## Step 4: Use the bits as holes

Sixteen bits, and sixteen letters that we have not used yet. Put one row under the other. A `1` is a hole, and a `0` is covered:

```text
 A  Z  O  C  A  L  R  T  Y  N  O  P  U  T  I  O
 0  0  0  1  0  0  1  0  1  0  0  1  0  1  0  1
          │        │     │        │     │     │
          C        R     Y        P     T     O
```

The letters in the holes are `CRYPTO`.

## Step 5: Test the other readings

There is a mirror in the problem, so perhaps the bits or the letters should also be turned around. There are eight ways to read it: bits normal or reversed, letters normal or reversed, and the holes at `1` or at `0`. The seven others are:

```text
 AZOALTNOUI    UNTAOA    OITPOYRLCZ    AOATNU
 ZCLRYOPTIO    OTPYRC    IUONTLAOZA
```

None is a word. (`OTPYRC` is only the answer backwards.) So the mirror was for the name of the cipher and nothing else.

## The full solver

```python
# pip install pycryptodome
from Crypto.Cipher import AES

key = b"NEWNSUCRYPTO2026"
ct = bytes.fromhex("3B68466BE44EAFFCE45734EE512550CA")
s = "AZOCALRTYNOPUTIO"

cipher = AES.new(key, AES.MODE_ECB)
pt = cipher.decrypt(ct)
assert cipher.encrypt(pt) == ct
bits = pt.decode()
print("plaintext:", bits)
print("secret word:", "".join(c for c, b in zip(s, bits) if b == "1"))
```

Output:

```text
plaintext: 0001001010010101
secret word: CRYPTO
```

## What I learned

- Measure first. The lengths gave the cipher family before I understood the pictures.
- A result can be right and still not be the answer. The probability showed that the decryption was correct, so the next step had to be somewhere else.
- Look at what you have not used yet. Sixteen letters were waiting for sixteen bits.

## Answer

![The site's cat asleep under a captured flag](flag.px.png)

```text
CRYPTO
```
