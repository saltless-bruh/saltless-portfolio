# Alice in the Tweedleworld

`writeup` · `crypto` · `2026-10` · `nsucrypto 2026`

![Two round twins, mirror images of each other. Each holds a card with holes](nsucrypto-tweedleworld.px.png)

Two twins encrypt their letters. One message of the first twin is known in both forms, and the answer of the second twin is not. The cipher is a card with holes that turns four times, and the fact that they are mirror twins is the key to the second card.

NSUCRYPTO 2026, round 1, section B, problem 6. Score: 6 of 6.

I did the solve. AI only wrote this page.

## The problem in one picture

```text
 Tweedledee    plaintext P  ──── card 1 ────▶  ciphertext C
               known            unknown        known

 Tweedledum    plaintext ?  ──── card 2 ────▶  ciphertext R
               wanted           unknown        known
```

Two hidden cards, and the only complete example is for the first.

## Step 1: What does the cipher do to letters?

Compare `P` and `C`. Both have 108 characters, and both have exactly the same characters: the same number of `e`, of spaces, of commas. So no letter changes. They only move. This is a **transposition**.

How far do they move? Some characters are only once in the text, so you can follow them. A character from positions 0 to 35 always stays in 0 to 35. The same is true for 36 to 71 and for 72 to 107:

```text
 P   [ 0 ........ 35 ][ 36 ....... 71 ][ 72 ...... 107 ]
          ╲ ╱ ╲            ╲ ╱ ╲            ╲ ╱ ╲
 C   [ 0 ........ 35 ][ 36 ....... 71 ][ 72 ...... 107 ]
       never leaves its block
```

So the text is cut into three blocks of 36, and `36 = 6 * 6`. A square block and moved letters point to a classic tool: the **turning grille**.

## Step 2: How a turning grille works

Take a card of 6 by 6 cells with 9 holes. Put it on paper, and write 9 letters through the holes. Turn the card by 90 degrees and write 9 more. After four turns, all 36 cells are full.

This is the real first block, with the real card. The new letters of each turn are in color:

![The same 6 by 6 square after each of the four turns. Nine new colored letters appear each time, until the square is full](nsucrypto-tweedleworld-grille.px.png)

An empty colored cell is a space. The first turn writes `How can I`, the next writes ` prove to`, and so on. Then read the full square row by row, and you have the ciphertext.

## Step 3: Count the possible cards

How many cards have 9 holes in 36 cells? About 94 million. But most of them do not work, because a hole can land on a cell that is already full.

Follow one cell while the card turns. The rule is `(row, column) ──▶ (column, 5 - row)`:

```text
 . . . . . .        A . . . . B       (0,0) ──▶ (0,5)
 . . . . . .        . . . . . .         ▲          │
 . . . . . .        . . . . . .         │          ▼
 . . . . . .        . . . . . .       (5,0) ◀── (5,5)
 . . . . . .        . . . . . .
 . . . . . .        D . . . . C       a group of four
```

Every cell belongs to such a group of four, and there are `36 / 4 = 9` groups. If a group has no hole, its cells stay empty. If it has two, a cell gets two letters. So a correct card has **exactly one hole in each group**:

```text
 9 groups, 4 choices for each   ──▶   4^9 = 262,144 cards
```

That is few enough to try them all.

## Step 4: Find the first card

For every card, encrypt `P` and compare with `C`. All 108 characters must fit. Exactly one card does. If the card turns in the other direction, no card fits. So the direction is also known: clockwise.

## Step 5: Find the second card

Try the first card on the answer `R`, and the result is nonsense. So the second twin has another card. We have no example for it, so we cannot test against known text.

But the story helps. Tweedledum is the **mirror** image of Tweedledee, so perhaps his card is too. Reflect the first card in its main diagonal, which means: swap row and column of each hole.

![Two cards of 6 by 6 cells. The holes of the second are the holes of the first, reflected in the diagonal from top left to bottom right](nsucrypto-tweedleworld-twins.px.png)

With this card, `R` becomes English at once. A wrong card gives mixed letters, so readable text is the proof. For a second check, encrypt the text again with the mirrored card: the result is `R`, character for character.

## The full solver

The double spaces in `C` and `R` are part of the ciphertext. If one is lost, everything after it moves.

```python
import itertools

P = ("How can I prove to you that I know secret word,without ever whispering"
     " a single syllable of the word itself?")
C = ("H I o  ypokwrovu  tcanowhen   saItotesp cdee,vrrwitere t ingwhw ooahruti"
     " d fsyi lttilabhen glselwlef e?os or")
R = ("B odlmeenyl  y  asthaa tkrtiihengd  sr nsd wkeeecepcrer,fouitlod ngwoa"
     " rm astis yo w Ikuthaytlonsuodhowute!s")
assert len(P) == len(C) == len(R) == 108             # 3 blocks of 6x6

def rot(r, c):                                       # 90 degrees clockwise
    return c, 5 - r

def order(holes):                                    # cells in writing order
    out, cur = [], list(holes)
    for _ in range(4):
        out += sorted(cur)
        cur = [rot(r, c) for r, c in cur]
    return [r * 6 + c for r, c in out]

def enc(text, holes):
    o, out = order(holes), ""
    for b in range(0, len(text), 36):
        g = [""] * 36
        for k, cell in enumerate(o):
            g[cell] = text[b + k]
        out += "".join(g)
    return out

def dec(ct, holes):
    o = order(holes)
    return "".join(ct[b + cell] for b in range(0, len(ct), 36) for cell in o)

orbits = []                                          # 9 groups of 4 cells
for r in range(3):
    for c in range(3):
        o = [(r, c)]
        for _ in range(3):
            o.append(rot(*o[-1]))
        orbits.append(o)

dee = [h for h in (tuple(orbits[i][k] for i, k in enumerate(ch))
                   for ch in itertools.product(range(4), repeat=9))
       if enc(P, h) == C]
print("grilles matching Tweedledee's pair:", len(dee))
dum = [(c, r) for r, c in dee[0]]                    # mirror in the diagonal
M = dec(R, dum)
assert enc(M, dum) == R
print(M)
```

Output:

```text
grilles matching Tweedledee's pair: 1
By asking me a riddle that only the secret word couldanswer,for keeping mouthshut is loudest waytosay Iknow!
```

Some spaces are missing in the message itself, as in `couldanswer`. They are missing in the ciphertext too. The text had to fit in exactly 108 places, so its writer left some out, as the first twin did in `word,without`.

## What the message means

The first twin asks: how can I prove that I know a secret word, without ever saying it? The second answers: ask me a riddle that only the word can solve, and keep your mouth shut. This is the idea of a **zero-knowledge proof**: show that you know something, and give away nothing else.

## What I learned

- Compare the letters first. The same letters mean that they moved, and different ones mean that they changed.
- Count only the keys that can work. One rule about the groups cut 94 million cards to 262,144.
- In a puzzle, the story can be a part of the key. Here "mirror twin" was the whole second card.

## Answer

![The site's cat asleep under a captured flag](flag.px.png)

```text
By asking me a riddle that only the secret word could answer,
for keeping mouth shut is loudest way to say I know!
```
