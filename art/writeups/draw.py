#!/usr/bin/env python3
# The pixel art inside the writeups: what an ASCII diagram cannot show. Run from this folder.
# Every item is its own layer, stacked at the end; hard edges, no blending, the site's own palette.
# Writes ../../ops/writeups/<name>.px.png at one image pixel per art pixel; the reader scales it.
import random
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path("../../ops/writeups")
BG, PANEL, EDGE, DIM, TEXT = "#272e33", "#2e383c", "#5c6a72", "#859289", "#d3c6aa"
GREEN, TEAL, BLUE, YELLOW, ORANGE, RED = "#a7c080", "#83c092", "#7fbbb3", "#dbbc7f", "#e69875", "#e67e80"
INK = "#1e2326"
FONT = dict(zip("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", """
.#.#.#####.##.# ##.#.###.#.###. .###..#..#...## ##.#.##.##.###. ####..##.#..### ####..##.#..#.. .###..#.##.#.## #.##.####.##.# ###.#..#..#.###
..#..#..##.#.#. #.##.###.#.##.# #..#..#..#..### #.########.##.# ##.#.##.##.##.# .#.#.##.##.#.#. ##.#.###.#..#.. .#.#.##.###..## ##.#.###.#.##.#
.###...#...###. ###.#..#..#..#. #.##.##.##.#### #.##.##.##.#.#. #.##.#########.# #.##.#.#.#.##.# #.##.#.#..#..#. ###..#.#.#..###
.#.#.##.##.#.#. .#.##..#..#.### ##...#.#.#..### ##...#.#...###. #.##.####..#..# ####..##...###. .###..##.#.#.#. ###..#.#..#..#. .#.#.#.#.#.#.#. .#.#.#.##..###.
""".split()))
FONT.update({"H": "#.##.#####.##.#", "W": "#.##.##.#####.#", "M": "#.#####.##.##.#", ",": ".........#.#...", "-": "......###......", "?": "##...#.#.....#.", ".": ".............#."})

class Art:
    def __init__(self, w, h, bg=None): self.size, self.layers = (w, h), []; self.bg = bg
    def layer(self):
        im = Image.new("RGBA", self.size); self.layers.append(im); return im, ImageDraw.Draw(im)
    def save(self, name):
        out = Image.new("RGBA", self.size, self.bg or (0, 0, 0, 0))
        for l in self.layers: out.alpha_composite(l)
        path = OUT / f"{name}.px.png"; path.parent.mkdir(parents=True, exist_ok=True); out.save(path, optimize=True)

def text(d, x, y, s, col):
    for ch in s.upper():
        g = FONT.get(ch)
        if g: d.point([(x + i % 3, y + i // 3) for i, v in enumerate(g) if v == "#"], col)
        x += 4
def width(s): return len(s) * 4 - 1

# ---- NSUCRYPTO 3: the nonogram, clues and all
def nonogram():
    rows = [[2], [1, 1], [1, 1, 1], [1, 12], [1, 1, 1, 3], [1, 1, 1, 1], [2]]
    cols = [[2, 2], [1, 1, 1], [1, 1, 1, 1], [1, 1, 1], [3], [1], [1], [1], [1], [1], [1], [1, 1], [2], [3], [2]]
    pic = [".##............", "#..#...........", "#.#.#..........", ".#.############", "#.#.#.......###", "#..#.......#.#.", ".##............"]
    C, X, Y = 8, 26, 30
    a = Art(X + 15 * C + 5, Y + 7 * C + 5, BG)
    _, d = a.layer()
    for i, r in enumerate(rows):
        x = X - 3
        for n in reversed(r): x -= width(str(n)); text(d, x, Y + i * C + 2, str(n), YELLOW if i == 2 else DIM); x -= 3
    for j, c in enumerate(cols):
        for k, n in enumerate(reversed(c)): text(d, X + j * C + 3, Y - 7 - k * 6, str(n), DIM)
    _, d = a.layer()
    d.rectangle([X, Y, X + 15 * C, Y + 7 * C], PANEL)
    for i, r in enumerate(pic):
        for j, v in enumerate(r):
            x, y = X + j * C, Y + i * C
            if v == "#": d.rectangle([x + 1, y + 1, x + C - 1, y + C - 1], YELLOW); d.line([x + 1, y + C - 1, x + C - 1, y + C - 1], "#a88f5c")
    _, d = a.layer()
    for j in range(16): d.line([X + j * C, Y, X + j * C, Y + 7 * C], EDGE if j % 5 == 0 else "#3d484d")
    for i in range(8): d.line([X, Y + i * C, X + 15 * C, Y + i * C], EDGE if i in (0, 7) else "#3d484d")
    a.save("nsucrypto-black-and-white-solved")

# ---- NSUCRYPTO 6: the grille. Four turns of one card, each filling its own nine cells
DEE = [(r, c) for r, row in enumerate(["O...O.", ".....O", ".....O", ".OO...", "..O.O.", "..O..."]) for c, v in enumerate(row) if v == "O"]
TURN = [GREEN, BLUE, YELLOW, RED]
def card(d, X, Y, cells, C=6):   # cells: (r, c) -> (fill, letter)
    d.rectangle([X, Y, X + 6 * C, Y + 6 * C], "#3d484d")
    for r in range(6):
        for c in range(6):
            fill, ch = cells.get((r, c), (PANEL, ""))
            d.rectangle([X + c * C + 1, Y + r * C + 1, X + c * C + C - 1, Y + r * C + C - 1], fill)
            if ch: text(d, X + c * C + 3, Y + r * C + 2, ch, INK if fill in TURN else DIM)
def grille():
    msg = "How can I prove to you that I know secret word"[:36]
    a = Art(118, 124, BG); holes, seen, k = list(DEE), {}, 0
    for t in range(4):
        _, d = a.layer(); X, Y = 4 + t % 2 * 61, 10 + t // 2 * 61; now = {}
        for h in sorted(holes): now[h] = (TURN[t], msg[k]); k += 1
        card(d, X, Y, {**{h: (PANEL, v[1]) for h, v in seen.items()}, **now}, 8)
        text(d, X + 1, Y - 7, f"TURN {t + 1}", TURN[t]); seen.update(now)
        holes = [(c, 5 - r) for r, c in holes]
    a.save("nsucrypto-tweedleworld-grille")
def twins():
    a = Art(118, 50, BG)
    for X, hs, name, col in ((2, DEE, "DEE", GREEN), (79, [(c, r) for r, c in DEE], "DUM", BLUE)):
        _, d = a.layer(); card(d, X, 10, {h: (col, "") for h in hs}); text(d, X + 1, 3, name, col)
    _, d = a.layer()
    for i in range(0, 37, 2): d.point([(2 + i, 10 + i), (79 + i, 10 + i)], TEXT)       # the mirror line
    d.line([48, 28, 68, 28], DIM); d.point([(66, 26), (67, 27), (67, 29), (66, 30), (50, 26), (49, 27), (49, 29), (50, 30)], DIM)
    text(d, 47, 18, "MIRROR", DIM)
    a.save("nsucrypto-tweedleworld-twins")

# ---- NSUCRYPTO 9: SEA in the looking-glass
def glass():
    a = Art(132, 64, BG); r = random.Random(4)
    _, d = a.layer()                                                                  # the photo of the sea
    d.rectangle([4, 6, 52, 57], INK); d.rectangle([5, 7, 51, 28], "#3a515d"); d.rectangle([5, 29, 51, 56], "#4f7f86")
    d.rectangle([43, 9, 48, 14], YELLOW); d.point([(43, 9), (48, 9), (43, 14), (48, 14)], "#3a515d")
    for y, col in ((31, BLUE), (36, TEAL), (42, BLUE), (49, TEAL)):
        for x in range(6 + r.randrange(4), 48, 9): d.line([x, y, x + 3, y], col); d.point([(x - 1, y + 1), (x + 4, y + 1)], col)
    _, d = a.layer()                                                                  # the glass, an oval in a gold frame
    d.ellipse([70, 2, 126, 61], "#8a6f3f"); d.ellipse([72, 4, 124, 59], YELLOW); d.ellipse([75, 7, 121, 56], "#8a6f3f"); d.ellipse([76, 8, 120, 55], "#4a6068")
    for k in range(3): d.line([84 + k * 4, 24 - k * 4 + 2, 92 + k * 4, 16 - k * 4 + 2], "#7a9096")
    _, d = a.layer(); big(d, 13, 40 - 22, "SEA", TEXT); big(d, 83, 28, "AES", GREEN)
    _, d = a.layer(); d.line([56, 32, 65, 32], DIM); d.point([(63, 30), (64, 31), (64, 33), (63, 34)], DIM)
    a.save("nsucrypto-looking-glass-sea")
def big(d, x, y, s, col):
    for ch in s:
        for i, v in enumerate(FONT[ch]):
            if v == "#": d.rectangle([x + i % 3 * 3, y + i // 3 * 3, x + i % 3 * 3 + 2, y + i // 3 * 3 + 2], col)
        x += 11

# ---- RxR: the real tensor (gradient.txt: a level per weight, then the 64 seeded cells and their signs)
def gradient():
    lv, sg = [b.split("\n") for b in Path("gradient.txt").read_text().strip().split("\n\n")]
    ramp = ["#2e383c", "#3f5a55", "#5a8163", "#a7c080", "#e6dcc0"]
    a = Art(136, 154, BG)
    for Y, label, col, pick in ((10, "WHAT YOU SEE", DIM, lambda r, c: ramp[int(lv[r][c])]),
                                (87, "THE SEEDED 64", GREEN, lambda r, c: {".": PANEL, "+": GREEN, "-": RED}[sg[r][c]])):
        _, d = a.layer(); text(d, 4, Y - 7, label, col)
        for r in range(32):
            for c in range(64): d.rectangle([4 + c * 2, Y + r * 2, 5 + c * 2, Y + r * 2 + 1], pick(r, c))
    a.save("gradient-ghost-weights")

# ---- RxR: the catch. A C-119 with its boom of hooks out, the capsule's parachute coming down into it
def catch():
    a = Art(160, 96)
    _, d = a.layer()
    for y, col in ((0, "#2f434d"), (26, "#3a515d"), (52, "#48656f"), (74, "#5a7c84")): d.rectangle([0, y, 159, 95], col)
    d.rectangle([0, 86, 159, 95], "#355a62")
    for x, y in ((8, 88), (40, 91), (73, 88), (101, 92), (132, 89)): d.line([x, y, x + 6, y], "#4f7f86")
    _, d = a.layer()                                                                  # clouds
    for x, y, w in ((6, 66, 30), (112, 14, 26), (44, 78, 24)):
        d.rectangle([x, y, x + w, y + 3], "#9da9a0"); d.rectangle([x + 4, y - 3, x + w - 6, y], "#9da9a0"); d.rectangle([x + 8, y - 5, x + w - 11, y - 3], "#b9c0ab")
    _, d = a.layer()                                                                  # the plane: pod, twin boom, tail, wing, engine
    S, SH, LT = "#9da9a0", "#6f7b78", "#d3c6aa"
    d.rectangle([22, 30, 60, 41], S); d.rectangle([19, 32, 21, 40], S); d.rectangle([17, 34, 18, 39], S); d.rectangle([61, 32, 63, 39], S)
    d.line([22, 30, 60, 30], LT); d.rectangle([22, 39, 60, 41], SH); d.rectangle([20, 32, 24, 34], INK)
    for x in range(30, 56, 6): d.rectangle([x, 34, x + 1, 35], INK)
    d.rectangle([34, 25, 92, 28], S); d.line([34, 25, 92, 25], LT); d.line([34, 28, 92, 28], SH)
    d.rectangle([27, 23, 40, 29], S); d.line([27, 29, 40, 29], SH); d.rectangle([25, 25, 26, 27], INK); d.line([24, 18, 24, 34], DIM)
    d.polygon([(82, 24), (90, 10), (95, 10), (94, 28)], S); d.line([90, 10, 95, 10], LT); d.rectangle([88, 13, 94, 15], ORANGE)
    d.rectangle([38, 22, 56, 24], LT)
    _, d = a.layer()                                                                  # poles and the loop of hooks
    d.line([60, 41, 84, 62], TEXT); d.line([56, 41, 78, 66], TEXT); d.line([78, 66, 84, 62], TEXT)
    d.line([78, 66, 112, 62], DIM)
    for x, y in ((82, 66), (90, 65), (98, 64)): d.point([(x, y + 1), (x, y + 2), (x + 1, y + 3), (x + 2, y + 2)], YELLOW)
    _, d = a.layer()                                                                  # the parachute and the capsule
    d.pieslice([100, 42, 134, 70], 180, 360, ORANGE)
    for x0, x1 in ((106, 111), (119, 125)): d.polygon([(117, 42), (x0, 56), (x1, 56)], LT)
    for x in (101, 109, 117, 125, 133): d.line([x, 57, 117, 74], DIM)
    d.rectangle([114, 74, 120, 80], YELLOW); d.line([114, 74, 120, 74], LT); d.rectangle([115, 81, 119, 81], "#8a6f3f"); d.rectangle([113, 76, 113, 78], "#8a6f3f")
    a.save("the-catch-that-wasnt")

# ---- RxR: the star outside the crop
def star():
    a = Art(160, 100, "#1b2125"); r = random.Random(11)
    _, d = a.layer()
    for _ in range(90): d.point((r.randrange(2, 92), r.randrange(10, 97)), r.choice([EDGE, EDGE, DIM, TEXT, BLUE]))
    _, d = a.layer(); d.rectangle([2, 9, 92, 97], None, EDGE); text(d, 2, 2, "FULL EXPOSURE", DIM)
    def glow(d, x, y, n, col):
        d.line([x - n, y, x + n, y], col); d.line([x, y - n, x, y + n], col); d.rectangle([x - 2, y - 2, x + 2, y + 2], TEXT); d.rectangle([x - 1, y - 1, x + 1, y + 1], "#fffbef")
    _, d = a.layer(); glow(d, 47, 53, 9, YELLOW); text(d, 34, 66, "HD96755", YELLOW)
    _, d = a.layer(); d.rectangle([62, 18, 84, 36], "#1b2125", GREEN)
    d.rectangle([70, 25, 71, 26], "#fffbef"); d.rectangle([75, 28, 76, 29], "#fffbef"); text(d, 65, 39, "CROP", GREEN)
    d.line([85, 18, 108, 9], EDGE); d.line([85, 36, 108, 97], EDGE)                  # the crop, enlarged
    _, d = a.layer()
    for Y, name in ((9, "GROUND"), (57, "HUBBLE")): d.rectangle([110, Y, 156, Y + 40], INK, GREEN if name == "HUBBLE" else EDGE); text(d, 113, Y + 33, name, GREEN if name == "HUBBLE" else DIM)
    _, d = a.layer()
    d.ellipse([119, 13, 145, 37], "#3d484d"); d.ellipse([122, 16, 142, 35], EDGE); d.ellipse([126, 19, 138, 31], DIM)
    glow(d, 126, 70, 6, BLUE); glow(d, 140, 78, 6, BLUE)
    a.save("the-star-outside-the-crop")

# ---- the mascot, asleep under the flag it took; and under an empty pole when there was none
def mascot():
    cat = Image.open("../room-iso/cat-sheet-iso.png").convert("RGBA").crop((0, 0, 20, 20))
    for name, flag in (("flag", True), ("no-flag", False)):
        a = Art(48, 42)
        _, d = a.layer()                                                              # a slab of grass, the mailbox's own
        d.polygon([(23, 22), (24, 22), (47, 33), (47, 34), (24, 41), (23, 41), (0, 34), (0, 33)], "#5c4a3c")
        d.polygon([(23, 20), (24, 20), (47, 31), (24, 41), (23, 41), (0, 31)], "#4f6b50")
        for x, y in ((8, 31), (20, 36), (39, 31), (29, 25)): d.point([(x, y), (x + 1, y - 1)], "#7f9a78")
        _, d = a.layer()                                                              # the pole
        d.rectangle([33, 2, 34, 31], TEXT); d.line([34, 3, 34, 31], "#9da9a0"); d.rectangle([32, 0, 35, 1], YELLOW); d.line([31, 32, 36, 32], "#3f5743")
        if flag:
            _, d = a.layer()                                                          # the pennant, flying left over the cat
            d.polygon([(32, 3), (32, 15), (25, 14), (11, 9), (25, 4)], RED); d.line([(32, 15), (25, 14), (11, 9)], "#b85c5e")
            d.rectangle([24, 7, 28, 11], TEXT); d.point([(25, 9), (27, 9)], INK); d.point([(24, 11), (28, 11)], RED)
        im, _ = a.layer(); im.alpha_composite(cat, (9, 16))
        a.save(name)

if __name__ == "__main__":
    for f in (nonogram, grille, twins, glass, gradient, catch, star, mascot): f()
