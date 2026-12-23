# Never Ending Crypto: Forever

`writeup` · `crypto` · `2026-12` · `tuctf 2026`

![A small knight at the bottom of eight steps, numbered 0 to 7, with a bright door at the top and Morse code in the night sky](never-ending-crypto.px.png)

Eight levels of old ciphers, all sent as Morse code, with about one second for each answer. The server encrypts any text you send, so the solve never breaks a cipher by force. It sends texts that make each cipher describe itself.

An AI agent did the reading. I did the solve.

## The problem in one picture

```text
 you                                   server (one fixed key per level)
  │   "Give me text:"                      │
  │ ── a text of MY choice ──────────────▶ │
  │ ◀───────────────── its encryption ──── │   once
  │                                        │
  │ ◀───────────────── Decrypt .-. --- ─── │ ┐
  │ ── answer, within about 1 s ─────────▶ │ ┘ 30 times
  │                                        │
  └────────────── next level, 0 to 7 ──────┘
```

The server gives away one free encryption per level. In cryptography this is a **chosen-plaintext attack**, and it is fatal for every classical cipher. The only problem is to choose the text well.

The keys are the same for every connection, so I could explore slowly by hand and then run a script against the clock.

## Step 1: Three texts that tell everything

A classical cipher can do two things to a letter: change it, or move it.

| Send | What it shows |
|---|---|
| `ABCDEFGH...Z` | where each letter goes, and what it becomes |
| `AAAAAAAA...` | nothing can seem to move, so only changes are left |
| `BBBBBBBB...` | the same for another letter |

The second one is the best. If `AAAA...` becomes one repeated letter, position does not matter. If it becomes a pattern, the length of the pattern is the length of the key. (If the level also shuffles, undo the shuffle first.)

```text
 AAAAAAAA ──▶ AAAAAAAA      letters only move
 AAAAAAAA ──▶ WWWWWWWW      every A becomes W, everywhere
 AAAAAAAA ──▶ QMKTINUT      the change depends on the position
```

## Step 2: The eight levels

| Level | Name | Cipher under the Morse |
|---|---|---|
| 0 | Starting Zone | nothing, plain Morse |
| 1 | Early Game | ROT13 |
| 2 | Turned Around | column shuffle, width 3 |
| 3 | Picking a Profession | substitution with a keyword |
| 4 | First Dungeon | column shuffle + ROT13 |
| 5 | New Horizons | Vigenère, key `SKYBOAT` |
| 6 | Coming Together | column shuffle + unknown substitution |
| 7 | Build Online | 8 unknown substitutions + column shuffle |

There are only three ideas in the list, and the later levels combine them.

### Idea 1: move the letters (levels 2, 4, 6, 7)

Write the text in rows of 3, and read it by columns:

```text
 HELLOWORLD        H E L
                   L O W       columns:  HLOD  EOR  LWL
                   O R L
                   D           output:   HLODEORLWL
```

To undo it, you need the length of each column. With 10 letters and width 3, the first column has 4 and the others have 3. That is why the code calculates `len(range(i, n, 3))` and does not simply cut the text in three equal parts.

### Idea 2: change the letters (levels 1, 3, 6)

ROT13 moves each letter 13 places. There are 26 letters, so doing it twice gives the original.

Level 3 uses a keyword. Write the word, then the rest of the alphabet:

```text
 plain    A B C D E F G H I J K L M N O P Q R S T U V W X Y Z
 cipher   T A I L O R B C D E F G H J K M N P Q S U V W X Y Z
          └─ keyword ┘

 HELLO  ──▶  COGGK
```

The end of the alphabet does not change (`U` is `U`, `V` is `V`), which is typical for a keyword alphabet.

### Idea 3: change by position (levels 5, 7)

Vigenère adds a repeating key. `A` counts as 0, so `AAAAAAA` returns the key itself, and level 5 gives away `SKYBOAT` at once:

```text
 text   H  E  L  L  O
 key    S  K  Y  B  O   A T ...
 sum    7+18  4+10  11+24  11+1  14+14      (mod 26)
        Z  O  J  M  C
```

## Step 3: Undo two layers in the right order

Level 4 shuffles first and then applies ROT13. To undo it, go backwards: ROT13 first, then the shuffle. It is the rule of socks and shoes, last on and first off.

```text
 encrypt   HELLOWORLD ─ shuffle ─▶ HLODEORLWL ─ ROT13 ─▶ UYBQRBEYJY
 decrypt   HELLOWORLD ◀─ shuffle ─ HLODEORLWL ◀─ ROT13 ─ UYBQRBEYJY
```

## Step 4: Level 7, eight tables from one text

Level 7 has eight different substitution alphabets, used in turn, and then the shuffle. The answers also contain Morse codes that are not letters: `----`, `---.`, `.-.-` and `..--`. They stand for four extra symbols, so I gave them the names `#`, `%`, `&` and `@`.

To decrypt, I need every letter in every one of the eight alphabets: 26 × 8 = 208 facts. The server answers only one question. So I ask one question of 208 letters, with each letter repeated 8 times:

```text
 text       A A A A A A A A B B B B B B B B C C C ...
 alphabet   0 1 2 3 4 5 6 7 0 1 2 3 4 5 6 7 0 1 2 ...
            └─ A in all 8 ─┘└─ B in all 8 ─┘
```

Undo the shuffle on the reply, and position `i` belongs to alphabet `i mod 8`. All eight tables are full after one message. Level 6 is the same with one alphabet, so `A...Z` is enough.

The script learns these two tables again in each session, from its one free question.

## The full solver

```python
#!/usr/bin/env python3
import re, socket, string, time

HOST, PORT = 'chal.tuctf.com', 30002
U = string.ascii_uppercase
MORSE = {'.-':'A','-...':'B','-.-.':'C','-..':'D','.':'E','..-.':'F','--.':'G','....':'H','..':'I',
         '.---':'J','-.-':'K','.-..':'L','--':'M','-.':'N','---':'O','.--.':'P','--.-':'Q','.-.':'R',
         '...':'S','-':'T','..-':'U','...-':'V','.--':'W','-..-':'X','-.--':'Y','--..':'Z',
         '----':'#','---.':'%','.-.-':'&','..--':'@'}          # extended symbols (level 7)

def demorse(m): return ''.join(MORSE[x] for x in m.split())
def tr3(t): return ''.join(t[i::3] for i in range(3))
def untr3(c):
    n = len(c); cols, p = [], 0
    for i in range(3):
        l = len(range(i, n, 3)); cols.append(c[p:p+l]); p += l
    return ''.join(cols[i % 3][i // 3] for i in range(n))
def unrot13(c): return ''.join(U[(ord(x) - 78) % 26] for x in c)
def unvig(c, k='SKYBOAT'): return ''.join(U[(ord(x) - ord(k[i % 7])) % 26] for i, x in enumerate(c))
SUBK = 'TAILORBCDEFGHJKMNPQSUVWXYZ'
def unsub(c): return ''.join(U[SUBK.index(x)] for x in c)

PROBE = {6: U, 7: ''.join(ch * 8 for ch in U)}
tables = {}
def learn(lvl, ct):
    if lvl == 6: tables[6] = {c: p for p, c in zip(tr3(U), ct)}
    if lvl == 7:
        t = [{} for _ in range(8)]
        for i, (p, c) in enumerate(zip(PROBE[7], untr3(ct))): t[i % 8][c] = p
        tables[7] = t

DEC = {0: lambda c: c, 1: unrot13, 2: untr3, 3: unsub,
       4: lambda c: untr3(unrot13(c)), 5: unvig,
       6: lambda c: ''.join(tables[6][x] for x in untr3(c)),
       7: lambda c: ''.join(tables[7][i % 8][x] for i, x in enumerate(untr3(c)))}

s = socket.create_connection((HOST, PORT), timeout=30); s.settimeout(15)
buf = b''
def recv_until(cond):
    global buf
    while not cond(buf):
        x = s.recv(4096)
        if not x: return False
        buf += x
    return True

recv_until(lambda b: b'What level?' in b); buf = b''
for lvl in range(8):
    s.sendall(f'{lvl}\n'.encode()); recv_until(lambda b: b'Give me text:' in b); buf = b''
    s.sendall(PROBE.get(lvl, 'HELLO').encode() + b'\n')
    recv_until(lambda b: re.search(rb'encrypted is ([.\- ]+)\n', b))
    learn(lvl, demorse(re.search(rb'encrypted is ([.\- ]+)\n', buf).group(1).decode()))
    while True:   # answer each challenge immediately
        ok = recv_until(lambda b: re.search(rb'Decrypt [.\- ]+\n', b) or b'Too slow' in b or b'What level?' in b)
        m = re.search(rb'Decrypt ([.\- ]+)\n', buf)
        if not ok or not m: break
        s.sendall(DEC[lvl](demorse(m.group(1).decode())).encode() + b'\n'); buf = b''
    print(f'level {lvl}:', 'solved' if b'You beat Level' in buf else repr(buf[:200]))
    if lvl < 7: recv_until(lambda b: b'What level?' in b); buf = b''

time.sleep(2)
try: buf += s.recv(65536)
except Exception: pass
print(re.search(rb'TUCTF\{[^}]*\}', buf).group().decode())
```

Output:

```
level 0: solved
...
level 7: solved
TUCTF{w0w_wh4t_4_g4m3_0f_n3c}
```

The server refuses connections that come too quickly, so wait about 20 seconds between attempts.

## What I learned

- If you may choose the input, choose the most boring one. `AAAA` says more than any sentence.
- Count what you need to know, then build one question that covers all of it.
- Two weak ciphers together are still weak when each one can be tested alone.

## Flag

![The site's cat asleep under a captured flag](flag.px.png)

```
TUCTF{w0w_wh4t_4_g4m3_0f_n3c}
```
