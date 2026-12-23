# Black and white

`writeup` · `crypto` · `2026-10` · `nsucrypto 2026`

![A magnifying glass over a list of numbers shows two red zeros that the paper does not](nsucrypto-black-and-white.px.png)

A secret key is a black-and-white picture of 7 by 15 cells, and only the lengths of its black runs are known. It is a nonogram, with one trap: the PDF contains two digits that nobody can see. The solve finds the trap, then proves that only one picture fits.

NSUCRYPTO 2026, round 1, section B, problem 3. Score: 4 of 4.

I did the solve. AI only wrote this page.

## The problem in one picture

A clue such as `1, 12` means: in this row there is a run of 1 black cell, then at least one white cell, then a run of 12. Every row and every column has a clue.

```text
 clue 1,12 in a row of 15 cells

 #.############.        three ways to place it,
 #..############        because 1 + 1 + 12 = 14
 .#.############        and one cell is free
```

One row alone does not decide. Rows and columns together do.

## Step 1: The trap in the PDF

I copied the clue tables from the PDF. Row 3 came out like this:

```text
 copied text       01,1,10
 on the page       1, 1, 1
```

Which one is right? A PDF does not store a page as text. It stores drawing commands, so I read them. Around each `0` in row 3, the color changes:

```text
 1 g          fill color = white
 (0)          draw "0"              ◀── white on white
 0 g          fill color = black
 (1) (;) (1) (;) (1)
 1 g          white again
 (0)          draw "0"              ◀── white on white
 0 g
```

The two zeros are there, but painted in white. A person sees `1, 1, 1`. A program that reads the text sees `10`. I changed the two white commands to red, and the zeros appeared on the page.

**A check that needs no PDF.** Rows and columns count the same black cells, so the two sums must be equal:

| Row 3 is | Cells by rows | Cells by columns |
|---|---|---|
| `1, 1, 1` | **32** | **32** |
| `1, 1, 10` | 41 | 32 |

So the visible version is right, and the copied one is impossible.

## Step 2: How many pictures are there?

With 105 cells, there are 2^105 pictures. The row clues reduce that a lot. This is the number of ways to place each row:

| Row | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Ways | 14 | 91 | 286 | 3 | 210 | 495 | 14 |

All combinations together are still about 1.6 * 10^12. So we must not build whole pictures and then test them.

## Step 3: Stop as soon as a column is wrong

Fill the picture from the top, one row at a time. After each row, look at every column and ask: can this beginning still become its clue?

```text
 column clue: 1, 1, 1             column clue: 3

 #                                #
 #   ◀── a run of 2,              .   ◀── the run closed at 1,
         but 1 is allowed.                but 3 is needed.
         stop here                        stop here
```

When a column fails, nothing below can repair it. So the search goes back at once, and never looks at the millions of pictures under that branch.

```text
 row 1     14 ways ─┬─ ok ─┬─ row 2 ─┬─ ok ──▶ row 3 ...
                    │      │         └─ column wrong ✗
                    └─ ✗   └─ ✗
```

The whole search tried 350,253 rows, and not 1.6 * 10^12 pictures.

This method leaves nothing out. A branch is dropped only when it is impossible. So when the search ends with one solution, it is a proof that there is only one.

## The full solver

My submitted version read the clues from the PDF and skipped white digits. Here they are typed in, so that you can run it without the file:

```python
ROWS = [[2], [1,1], [1,1,1], [1,12], [1,1,1,3], [1,1,1,1], [2]]
COLS = [[2,2], [1,1,1], [1,1,1,1], [1,1,1], [3], [1], [1], [1], [1], [1],
        [1], [1,1], [2], [3], [2]]
H, W = len(ROWS), len(COLS)

def placements(clue, n):
    """Every way to lay the runs of one clue into n cells."""
    if not clue:
        return [[0] * n]
    out = []
    for s in range(n - (sum(clue) + len(clue) - 1) + 1):
        head = [0] * s + [1] * clue[0]
        if len(clue) == 1:
            out.append(head + [0] * (n - len(head)))
        else:
            out += [head + [0] + t for t in placements(clue[1:], n - len(head) - 1)]
    return out

def column_ok(col, clue, final):
    """Can this column prefix still grow into its clue?"""
    runs = [len(x) for x in "".join(map(str, col)).replace("0", " ").split()]
    if final:
        return runs == clue
    if len(runs) > len(clue):
        return False
    for k, x in enumerate(runs):
        still_open = k == len(runs) - 1 and col[-1] == 1
        if (x > clue[k]) if still_open else (x != clue[k]):
            return False
    return True

options, solutions, visited = [placements(r, W) for r in ROWS], [], 0

def search(grid):
    global visited
    if len(grid) == H:
        solutions.append([r[:] for r in grid])
        return
    for row in options[len(grid)]:
        visited += 1
        grid.append(row)
        if all(column_ok([r[j] for r in grid], COLS[j], len(grid) == H) for j in range(W)):
            search(grid)
        grid.pop()

search([])
print("placements per row:", [len(o) for o in options])
print("rows tried:", visited, "| solutions:", len(solutions))
for row in solutions[0]:
    print("".join("#" if x else "." for x in row))
```

Output:

```text
placements per row: [14, 91, 286, 3, 210, 495, 14]
rows tried: 350253 | solutions: 1
.##............
#..#...........
#.#.#..........
.#.############
#.#.#.......###
#..#.......#.#.
.##............
```

I also counted the runs of the finished picture again, apart from the solver: all 22 clues match.

## What I learned

- What you see and what you copy can be two different documents. The same trick can hide text from a person and show it to a program.
- Look for a sum that must be equal. It found the wrong clue without any tools.
- To prove that an answer is the only one, search everything, but stop early.

## Answer

The picture is a key: the ring on the left, the shaft along row 4, and the teeth on the right. The row with the hidden zeros is marked in yellow.

![The solved nonogram: a key lying on its side, with the clue numbers beside it](nsucrypto-black-and-white-solved.px.png)

![The site's cat asleep under a captured flag](flag.px.png)
