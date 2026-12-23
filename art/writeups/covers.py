#!/usr/bin/env python3
# One scene per writeup: the cover beside its text. Same rules as draw.py: 160 x 96, one layer per
# item, hard edges, the site's palette. Real values from the solve wherever a scene shows data.
import math
import random
from PIL import Image, ImageOps
from draw import Art, text, width, FONT, DEE, BG, PANEL, EDGE, DIM, TEXT, GREEN, TEAL, BLUE, YELLOW, ORANGE, RED, INK

S, SH, LT, WHITE = "#9da9a0", "#6f7b78", "#d3c6aa", "#e6dcc0"
WOOD, WOOD_L, WOOD_D = "#6e5640", "#8a6f58", "#57442f"
FONT.update({"=": "...###...###...", "+": "....#.###.#....", "/": "..#..#.#.#..#..", "*": "...#.#.#.#.#..."})

def scene(*bands):   # (y, color): flat bands from y down
    a = Art(160, 96); _, d = a.layer()
    for y, col in bands: d.rectangle([0, y, 159, 95], col)
    return a
def disc(d, x, y, r, col): d.ellipse([x - r, y - r, x + r, y + r], col)
def big(d, x, y, s, col, k=2):
    for ch in s:
        for i, v in enumerate(FONT.get(ch, "." * 15)):
            if v == "#": d.rectangle([x + i % 3 * k, y + i // 3 * k, x + i % 3 * k + k - 1, y + i // 3 * k + k - 1], col)
        x += 4 * k
def mid(d, x, y, s, col): text(d, x - width(s) // 2, y, s, col)
def stars(a, n, h, seed=3):
    r = random.Random(seed); _, d = a.layer()
    for _ in range(n): d.point((r.randrange(160), r.randrange(h)), r.choice([EDGE, DIM, DIM, TEXT]))
def key(d, x, y, col, dark, n=20):   # lying on its side, bow on the left
    d.rectangle([x + 1, y, x + 7, y + 8], col); d.rectangle([x, y + 1, x + 8, y + 7], col); d.rectangle([x + 3, y + 3, x + 5, y + 5], dark)
    d.rectangle([x + 9, y + 3, x + 9 + n, y + 5], col); d.rectangle([x + n + 2, y + 6, x + n + 4, y + 8], col); d.rectangle([x + n + 7, y + 6, x + n + 9, y + 9], col)

def dumpwn():   # the page, frozen halfway between the driver's bomb and the thief's empty tray
    a = scene((0, "#2b363c"), (30, "#30404a"), (72, "#3b4d55"), (74, "#34454d"))
    _, d = a.layer()
    for x in (8, 116):                                               # racks in the dark
        d.rectangle([x, 10, x + 34, 72], "#263036")
        for y in range(14, 70, 8): d.rectangle([x + 3, y, x + 31, y + 4], "#2e3a41"); d.point([(x + 6, y + 2), (x + 9, y + 2)], TEAL if y % 3 else ORANGE)
    _, d = a.layer()                                                 # bomb.sys
    disc(d, 24, 70, 13, INK); d.arc([13, 59, 35, 81], 180, 260, DIM); d.rectangle([20, 54, 28, 58], EDGE)
    d.line([24, 53, 26, 48], WOOD_L); d.line([26, 48, 32, 45], WOOD_L)
    d.rectangle([33, 43, 35, 45], YELLOW); d.point([(31, 41), (37, 42), (36, 47), (34, 40)], ORANGE); mid(d, 24, 69, "SYS", RED)
    _, d = a.layer()                                                 # the ice
    d.polygon([(54, 24), (62, 16), (112, 16), (104, 24)], "#b5d8d2"); d.polygon([(104, 24), (112, 16), (112, 74), (104, 82)], "#4f7f86")
    d.rectangle([54, 24, 104, 82], "#6fa8a5"); d.rectangle([57, 27, 101, 79], "#5f959a")
    d.line([60, 40, 70, 30], "#b5d8d2"); d.line([60, 46, 76, 30], "#8fc0ba"); d.line([92, 76, 98, 70], "#8fc0ba")
    _, d = a.layer()                                                 # the page in it, and where it was going
    d.polygon([(70, 40), (90, 35), (96, 63), (76, 68)], WHITE); d.line([(70, 40), (76, 68), (96, 63)], S)
    for k in range(5): d.line([74 + k, 44 + k * 4, 88 + k, 41 + k * 4], RED if k == 2 else SH)
    for y in (46, 53, 60): d.line([60, y, 67, y - 1], "#b5d8d2")
    _, d = a.layer()                                                 # the tray that never got it
    for x in range(114, 124, 4): d.line([x, 52, x + 1, 52], YELLOW)
    d.point([(124, 50), (125, 51), (126, 52), (125, 53), (124, 54)], YELLOW)
    d.polygon([(126, 66), (154, 66), (150, 80), (130, 80)], WOOD); d.polygon([(126, 66), (154, 66), (152, 69), (128, 69)], INK); d.line([126, 65, 154, 65], WOOD_L); mid(d, 140, 72, "0000", DIM)
    a.save("dumpwn")

def revenant():
    a = scene((0, "#262c3a"), (24, "#2d3543"), (46, "#36414c")); stars(a, 46, 50)
    _, d = a.layer(); disc(d, 128, 22, 12, WHITE); disc(d, 124, 19, 2, LT); disc(d, 132, 26, 3, LT); d.point([(130, 15), (121, 26)], LT)
    _, d = a.layer(); d.polygon([(0, 70), (40, 58), (90, 66), (130, 56), (159, 64), (159, 95), (0, 95)], "#2a3734")
    _, d = a.layer()                                                 # a bare tree
    for l in ([16, 78, 18, 40], [17, 78, 19, 40], [18, 50, 8, 38], [18, 46, 28, 32], [8, 38, 5, 30], [28, 32, 27, 24], [19, 40, 16, 28], [24, 38, 34, 36]): d.line(l, "#1b2123")
    _, d = a.layer()                                                 # the stone
    d.rectangle([50, 32, 92, 82], S); d.rectangle([54, 27, 88, 32], S); d.rectangle([60, 24, 82, 27], S)
    d.rectangle([88, 32, 92, 82], SH); d.line([60, 24, 82, 24], LT); d.line([50, 32, 50, 80], LT)
    mid(d, 70, 36, "STAGE 2", INK); d.line([58, 45, 82, 45], SH); mid(d, 70, 50, "STILL", INK); mid(d, 70, 58, "DEAD", INK); d.line([(56, 82), (59, 74), (57, 69)], SH)
    _, d = a.layer(); d.rectangle([0, 80, 159, 95], "#3f5743"); d.rectangle([0, 80, 159, 81], "#4f6b50")
    for x in range(4, 158, 13): d.point([(x, 79), (x + 1, 78), (x + 3, 79)], "#4f6b50")
    _, d = a.layer()                                                 # the hand, up through the grass
    G, GD = GREEN, "#7f9a5f"
    d.rectangle([112, 58, 119, 82], G); d.rectangle([118, 58, 119, 82], GD); d.rectangle([109, 48, 122, 59], G); d.rectangle([121, 48, 122, 59], GD)
    for x, y in ((109, 39), (113, 36), (117, 37), (121, 41)): d.rectangle([x, y, x + 2, 49], G); d.point([(x, y), (x + 1, y)], WHITE)
    d.polygon([(109, 54), (104, 49), (104, 46), (106, 46), (110, 50)], G); d.rectangle([111, 70, 120, 73], EDGE)
    d.polygon([(100, 84), (106, 79), (111, 82), (120, 82), (126, 79), (132, 84)], WOOD_D)
    a.save("revenant")

def calculator():
    a = scene((0, "#3a3f3c"), (62, WOOD_L), (64, WOOD), (90, WOOD_D))
    _, d = a.layer()                                                 # a sheet of working
    d.polygon([(8, 70), (44, 66), (50, 90), (12, 95)], WHITE); text(d, 15, 72, "Y=AX+B", SH); d.line([16, 81, 40, 78], S); d.line([17, 86, 34, 84], S)
    _, d = a.layer()
    d.rectangle([54, 8, 112, 90], "#4b5358"); d.rectangle([52, 6, 108, 87], LT); d.rectangle([52, 84, 108, 87], S); d.line([52, 6, 108, 6], WHITE)
    d.rectangle([56, 11, 104, 27], INK); d.rectangle([58, 13, 102, 25], "#7f9a5f"); big(d, 61, 14, "9.043", INK)
    _, d = a.layer()
    for r in range(4):
        for c in range(4):
            x, y = 57 + c * 12, 33 + r * 12
            if (r, c) == (0, 3):                                     # the key that is not there
                d.rectangle([x, y, x + 8, y + 8], INK); d.point([(x + 2, y + 2), (x + 6, y + 6), (x + 6, y + 2), (x + 2, y + 6)], EDGE); continue
            col, dk = (ORANGE, "#b5705a") if c == 3 else ("#5c6a72", "#414b50")
            d.rectangle([x, y, x + 8, y + 8], col); d.line([x, y + 8, x + 8, y + 8], dk)
            text(d, x + 3, y + 2, "789456123 0."[r * 3 + c] if c < 3 else " *-+"[r], INK if c == 3 else WHITE)
    _, d = a.layer()                                                 # it fell off
    d.polygon([(124, 78), (135, 75), (138, 84), (127, 87)], ORANGE); d.line([(124, 78), (127, 87), (138, 84)], "#b5705a"); d.line([128, 81, 134, 80], INK); d.point([(130, 78), (132, 83)], INK)
    a.save("old-calculator")

def ghost():   # its belly is the first 64 key bits: green for plus, red for minus
    a = scene((0, "#262d33"), (50, "#2a3339"), (78, "#303b41"))
    _, d = a.layer()
    for k in range(5):                                               # the slope the model walks down
        pts = [(x, int(20 + k * 11 + 34 * ((x - 80) / 80) ** 2 * (-1 if k < 0 else -.6) + 26)) for x in range(0, 160, 4)]
        d.line(pts, "#35434a")
    _, d = a.layer()                                                 # four clients; one is not like the others
    for i, x in enumerate((14, 48, 90, 126)):
        me = i == 3
        d.rectangle([x, 76, x + 20, 88], GREEN if me else EDGE); d.rectangle([x + 2, 78, x + 18, 86], INK); d.rectangle([x + 7, 89, x + 13, 91], EDGE); d.line([x + 4, 92, x + 16, 92], EDGE)
        for k, h in enumerate((2, 5, 3, 6, 4)): d.line([x + 5 + k * 3, 85, x + 5 + k * 3, 85 - h], GREEN if me else "#4a585f")
    _, d = a.layer()
    for k in range(9): d.point([(133 - k * 3, 72 - k), (132 - k * 3, 72 - k)], GREEN)
    _, d = a.layer()
    d.ellipse([58, 8, 102, 48], LT); d.rectangle([58, 28, 102, 62], LT); d.rectangle([98, 28, 102, 62], S); d.line([64, 14, 70, 10], WHITE)
    for k in range(5): x = 58 + k * 9; d.polygon([(x, 62), (x + 8, 62), (x + 4, 69)], LT if k < 4 else S)
    d.rectangle([68, 18, 73, 25], INK); d.rectangle([86, 18, 91, 25], INK); d.point([(69, 19), (87, 19)], WHITE); d.rectangle([77, 28, 82, 30], INK)
    bits = f"{0x8bef09c142312e8b:064b}"
    for i, b in enumerate(bits): x, y = 69 + i % 8 * 3, 36 + i // 8 * 3; d.rectangle([x, y, x + 1, y + 1], "#6f8f4f" if b == "1" else RED)
    a.save("gradient-ghost")

def leaky():
    a = scene((0, "#2d3a40"), (40, "#33434a"), (78, "#4a585f"), (80, "#3d4a50"))
    _, d = a.layer()
    for y in (12, 13): d.line([0, y, 159, y], "#46555c")
    for x in (20, 134): d.rectangle([x, 10, x + 5, 15], "#5c6a72")
    _, d = a.layer()                                                 # the archive: a crate with a zip
    d.polygon([(38, 26), (48, 18), (124, 18), (114, 26)], "#a08468"); d.polygon([(114, 26), (124, 18), (124, 62), (114, 72)], WOOD_D); d.rectangle([38, 26, 114, 72], WOOD_L)
    d.rectangle([38, 26, 114, 28], "#a08468"); d.rectangle([38, 70, 114, 72], WOOD)
    for y in range(28, 70, 4): d.rectangle([75, y, 77, y + 1], YELLOW); d.rectangle([78, y + 2, 80, y + 3], YELLOW)
    d.rectangle([75, 44, 80, 52], S); d.rectangle([77, 52, 78, 57], LT)
    d.rectangle([43, 34, 71, 44], WHITE); text(d, 48, 37, "MODEL", INK); d.rectangle([86, 34, 104, 44], WHITE); text(d, 90, 37, "ZIP", INK)
    _, d = a.layer()                                                 # the leak
    d.line([(98, 60), (102, 64), (100, 67), (106, 72)], INK); d.line([(102, 64), (109, 62)], INK)
    for x, y, n in ((101, 67, 6), (106, 72, 5), (106, 81, 2)): d.rectangle([x, y, x + 1, y + n], BLUE); d.point([(x, y)], "#b5d8d2")
    d.ellipse([70, 82, 140, 93], "#4f7f86"); d.ellipse([76, 83, 134, 91], "#6fa8a5"); d.line([84, 85, 100, 84], "#b5d8d2")
    _, d = a.layer(); key(d, 92, 83, YELLOW, "#6fa8a5", 16)
    a.save("leaky-metadata")

def forever():   # eight levels up, and Morse in the air ("NEC")
    a = scene((0, "#262b38"), (34, "#2c3442"), (64, "#333e4a")); stars(a, 30, 40, 5)
    _, d = a.layer(); cols = [SH, TEAL, BLUE, GREEN, YELLOW, ORANGE, RED, "#d699b6"]
    for i, col in enumerate(cols):
        x, y = 10 + i * 17, 84 - i * 8
        d.rectangle([x, y, x + 16, 95], "#414d57" if i % 2 else "#3b4650"); d.rectangle([x, y, x + 16, y + 1], col); text(d, x + 7, y + 4, str(i), col)
    d.rectangle([146, 28, 159, 95], "#4a5661"); d.rectangle([146, 28, 159, 29], "#d699b6")
    _, d = a.layer()                                                 # the door at the top, light through it
    d.rectangle([145, 8, 158, 27], WOOD_D); d.rectangle([147, 10, 156, 27], YELLOW); d.rectangle([149, 12, 156, 27], WHITE)
    _, d = a.layer(); x = 14
    for ch in "-. . -.-.":
        n = {".": 2, "-": 7, " ": 2}[ch]
        if ch != " ": d.rectangle([x, 18, x + n - 1, 19], TEXT); d.point([(x, 20), (x + n - 1, 20)], EDGE)
        x += n + 3
    _, d = a.layer()                                                 # the player on level 0
    d.rectangle([14, 68, 20, 73], LT); d.rectangle([13, 66, 21, 68], BLUE); d.point([(16, 70), (19, 70)], INK); d.rectangle([13, 74, 21, 79], BLUE); d.rectangle([14, 80, 16, 83], INK); d.rectangle([18, 80, 20, 83], INK)
    d.line([23, 66, 23, 78], S); d.line([21, 76, 25, 76], YELLOW)
    a.save("never-ending-crypto")

def loveable():   # a heart in a box in a box in a box
    a = scene((0, "#332c35"), (70, "#3d3440"), (72, "#2e2730"))
    for x0, y0, x1, y1, c, dk, name in ((22, 2, 138, 92, ORANGE, "#9a6350", "PACKER"), (36, 12, 124, 86, BLUE, "#53807b", "LUAJIT"), (50, 22, 110, 80, GREEN, "#73875a", "ARX")):
        _, d = a.layer(); d.rectangle([x0, y0, x1, y1], dk); d.rectangle([x0 + 2, y0 + 2, x1 - 2, y1 - 2], "#2a242c")
        d.line([x0, y0, x1, y0], c); d.line([x0, y0, x0, y1], c); text(d, x0 + 5, y0 + 4, name, c)
        for x, y in ((x0, y0), (x1 - 2, y0), (x0, y1 - 2), (x1 - 2, y1 - 2)): d.rectangle([x, y, x + 2, y + 2], c)
    _, d = a.layer(); H = [".###...###.", "#####.#####", "###########", "###########", "###########", ".#########.", "..#######..", "...#####...", "....###....", ".....#....."]
    for j, r in enumerate(H):
        for i, v in enumerate(r):
            if v == "#": x, y = 58 + i * 4, 35 + j * 4; d.rectangle([x, y, x + 3, y + 3], "#b85c5e" if i > 8 or (j > 5 and i > 6) else RED)
    d.rectangle([64, 40, 69, 42], WHITE); d.rectangle([62, 43, 64, 47], WHITE)
    disc(d, 80, 51, 4, INK); d.polygon([(79, 53), (81, 53), (83, 62), (77, 62)], INK)
    a.save("very-loveable")

def sixseven():   # a clock with seventeen hours
    a = scene((0, "#3a4750"), (70, "#334048"), (72, WOOD), (74, WOOD_D))
    _, d = a.layer(); disc(d, 80, 47, 43, WOOD_D); disc(d, 80, 47, 41, WOOD_L); disc(d, 80, 47, 37, WHITE)
    _, d = a.layer()
    at = lambda n, r: (80 + r * math.sin(2 * math.pi * n / 17), 47 - r * math.cos(2 * math.pi * n / 17))
    for n in range(17):
        x, y = map(round, at(n, 30)); hot = n in (6, 7)
        if hot: d.rectangle([x - 4, y - 4, x + 4, y + 4], RED if n == 6 else BLUE)
        mid(d, x, y - 2, str(n), INK if hot else SH)
    for n, col in ((6, RED), (7, BLUE)): x, y = at(n, 21); d.line([80, 47, round(x), round(y)], col, 2)
    disc(d, 80, 47, 3, INK); text(d, 69, 32, "MOD 17", DIM)
    _, d = a.layer()
    for X, l, r in ((3, "6*6", "=2"), (130, "3*7", "=4")): d.rectangle([X, 26, X + 27, 48], INK); d.rectangle([X + 1, 27, X + 26, 47], PANEL); mid(d, X + 13, 31, l, RED if X < 9 else BLUE); mid(d, X + 13, 39, r, TEXT)
    a.save("nsucrypto-six-seven")

def rsa():   # the message was Hamlet, and the modulus came apart
    a = scene((0, "#2a2326"), (76, WOOD_L), (78, WOOD), (92, WOOD_D))
    _, d = a.layer(); d.polygon([(66, 0), (94, 0), (122, 80), (38, 80)], "#3b3334"); d.ellipse([38, 74, 122, 88], "#8a6f58")
    _, d = a.layer()
    for x0, m in ((0, 1), (159, -1)):
        for k in range(5): x = x0 + m * k * 7; d.rectangle(sorted([x, x + m * 6])[:1] + [0] + sorted([x, x + m * 6])[1:] + [80 - k * 3], ["#a34f52", "#8a4145"][k % 2])
    d.rectangle([0, 0, 159, 8], "#a34f52")
    for x in range(0, 160, 16): d.pieslice([x, 2, x + 15, 15], 0, 180, "#a34f52"); d.line([x + 3, 12, x + 12, 12], YELLOW)
    _, d = a.layer()                                                 # the pedestal, N split in P and Q
    d.rectangle([58, 58, 78, 84], S); d.rectangle([55, 55, 79, 58], LT); d.rectangle([84, 58, 104, 84], SH); d.rectangle([83, 55, 107, 58], S)
    d.polygon([(79, 55), (82, 62), (78, 68), (81, 76), (78, 84), (78, 58)], S); big(d, 64, 65, "P", INK); big(d, 92, 65, "Q", INK)
    _, d = a.layer()
    d.ellipse([66, 22, 96, 48], WHITE); d.rectangle([71, 42, 91, 53], WHITE); d.rectangle([90, 30, 95, 40], LT); d.rectangle([88, 44, 91, 53], LT)
    disc(d, 75, 36, 4, INK); disc(d, 87, 36, 4, INK); d.polygon([(81, 40), (79, 44), (83, 44)], INK)
    for x in (75, 79, 83, 87): d.line([x, 48, x, 53], INK)
    a.save("nsucrypto-cryptanalysis-of-rsa")

def hidden():   # the lens shows the digits that were painted white
    a = scene((0, WOOD), (40, "#665039"), (80, WOOD_D))
    _, d = a.layer(); d.polygon([(28, 6), (108, 6), (108, 94), (28, 94)], S); d.rectangle([26, 4, 105, 91], WHITE)
    for i, r in enumerate(("2", "1 1", "1 1 1", "1 12", "1113", "1111", "2")): text(d, 32, 10 + i * 11, str(i + 1), S); text(d, 44, 10 + i * 11, r, INK)
    for i in range(7): d.line([31, 18 + i * 11, 100, 18 + i * 11], LT)
    _, d = a.layer(); disc(d, 78, 42, 25, INK); disc(d, 78, 42, 23, YELLOW); disc(d, 78, 42, 20, "#fffbef")
    d.polygon([(93, 60), (97, 56), (118, 78), (113, 83)], INK); d.polygon([(95, 60), (97, 58), (115, 78), (113, 80)], WOOD_L)
    _, d = a.layer(); big(d, 60, 37, "0", RED); big(d, 68, 37, "111", INK); big(d, 92, 37, "0", RED)
    d.line([66, 30, 72, 26], "#d3e3dc")
    _, d = a.layer(); key(d, 118, 28, YELLOW, WOOD, 22); d.line([119, 28, 125, 28], WHITE)
    a.save("nsucrypto-black-and-white")

def safe():   # six dials with the secret; twelve lamps with the errors
    s, e = [7, -4, 3, -6, 2, 5], [1, -1, 0, 1, -1, 0, 1, 0, -1, 1, 0, -1]
    a = scene((0, "#2f3b41"), (82, "#465359"), (84, "#3b474d"))
    _, d = a.layer(); d.rectangle([26, 5, 138, 84], INK); d.rectangle([24, 3, 134, 82], "#5c6a72"); d.line([24, 3, 134, 3], S); d.rectangle([28, 7, 130, 78], "#4a575e"); d.rectangle([30, 85, 42, 89], INK); d.rectangle([118, 85, 130, 89], INK)
    for y in (16, 62): d.rectangle([20, y, 27, y + 8], SH)
    _, d = a.layer()
    for i, v in enumerate(s):
        x = 34 + i * 16; d.rectangle([x, 26, x + 12, 40], INK); d.rectangle([x + 1, 28, x + 11, 38], WHITE); d.line([x + 1, 28, x + 11, 28], S); mid(d, x + 6, 31, str(v), INK)
    _, d = a.layer()
    for i, v in enumerate(e): x = 34 + i * 8; d.rectangle([x, 13, x + 4, 17], {0: "#38444a", 1: GREEN, -1: RED}[v]); d.point((x + 1, 14), WHITE if v else DIM)
    _, d = a.layer(); disc(d, 80, 60, 13, INK); disc(d, 80, 60, 11, S); disc(d, 80, 60, 7, "#4a575e")
    for k in range(3): c, q = math.cos(k * math.pi / 3), math.sin(k * math.pi / 3); d.line([round(80 - 14 * c), round(60 - 14 * q), round(80 + 14 * c), round(60 + 14 * q)], LT, 2)
    disc(d, 80, 60, 3, YELLOW)
    a.save("nsucrypto-secret-coding")

def tweedle():
    a = scene((0, "#4a6a78"), (30, "#5a7c84"), (58, "#6f9490"))
    _, d = a.layer(); d.ellipse([-30, 56, 80, 130], "#5f7f5a"); d.ellipse([70, 52, 200, 130], "#587653"); d.rectangle([0, 80, 159, 95], "#4f6b50")
    twin = Image.new("RGBA", (80, 96)); from PIL import ImageDraw; d = ImageDraw.Draw(twin)
    d.rectangle([34, 74, 40, 86], INK); d.rectangle([46, 74, 52, 86], INK); d.rectangle([31, 85, 40, 88], WOOD_D); d.rectangle([46, 85, 55, 88], WOOD_D)
    d.ellipse([24, 40, 62, 78], YELLOW); d.rectangle([24, 61, 62, 62], INK); d.pieslice([24, 40, 62, 78], 5, 175, RED)
    d.ellipse([30, 18, 56, 44], "#e0b799"); d.pieslice([28, 12, 58, 40], 180, 360, RED); d.rectangle([28, 25, 64, 27], "#b85c5e"); d.rectangle([42, 9, 45, 12], YELLOW)
    d.rectangle([46, 30, 47, 33], INK); d.rectangle([53, 30, 54, 33], INK); d.point([(50, 35)], "#b98a70"); d.line([47, 39, 52, 39], INK); d.point([(46, 38), (53, 38)], INK); d.point([(43, 36), (44, 36)], RED)
    d.polygon([(54, 48), (60, 46), (70, 54), (68, 58)], YELLOW); d.rectangle([67, 53, 71, 57], "#e0b799")
    for im, x in ((twin, -4), (ImageOps.mirror(twin), 84)): l, _ = a.layer(); l.paste(im, (x, 0))
    for X, hs in ((60, DEE), (83, [(c, r) for r, c in DEE])):        # their real cards, 3 px a cell
        _, d = a.layer(); d.rectangle([X - 2, 38, X + 18, 58], INK); d.rectangle([X - 1, 39, X + 17, 57], WHITE)
        for r, c in hs: d.rectangle([X + c * 3, 40 + r * 3, X + c * 3 + 1, 40 + r * 3 + 1], INK)
    _, d = a.layer()
    for y in range(4, 92, 4): d.line([80, y, 80, y + 1], WHITE)
    a.save("nsucrypto-tweedleworld")

def mirror():   # through the looking-glass, over the fireplace; the cat is not interested
    a = scene((0, "#45404d"), (76, WOOD_L), (78, WOOD), (92, WOOD_D))
    _, d = a.layer()
    for x in range(6, 160, 12): d.line([x, 0, x, 75], "#4c4755")
    _, d = a.layer()                                                 # the fireplace
    d.rectangle([44, 50, 116, 54], LT); d.rectangle([44, 54, 116, 55], SH); d.rectangle([48, 56, 112, 78], S); d.rectangle([60, 60, 100, 78], INK)
    d.rectangle([68, 75, 92, 77], WOOD_D); d.polygon([(71, 75), (74, 67), (77, 71), (81, 63), (85, 71), (88, 68), (90, 75)], ORANGE); d.polygon([(76, 75), (79, 71), (81, 68), (84, 75)], YELLOW)
    _, d = a.layer()                                                 # the glass, and a sea that is not in the room
    d.ellipse([54, 0, 106, 49], "#8a6f3f"); d.ellipse([56, 2, 104, 47], YELLOW); d.ellipse([59, 5, 101, 44], "#5a7c84")
    sea, sd = a.layer(); sd.rectangle([55, 26, 105, 45], "#4f7f86"); sd.rectangle([84, 13, 89, 18], WHITE)
    for y, c in ((29, BLUE), (34, TEAL), (39, BLUE)):
        for x in range(60 + y % 5, 100, 9): sd.line([x, y, x + 3, y], c)
    m = Image.new("L", a.size); from PIL import ImageDraw; ImageDraw.Draw(m).ellipse([59, 5, 101, 44], 255); sea.putalpha(Image.composite(sea.split()[3], Image.new("L", a.size), m))
    _, d = a.layer()                                                 # a candle and a clock on the shelf
    d.rectangle([49, 40, 51, 49], WHITE); d.point([(50, 38), (50, 37)], YELLOW); d.point((50, 39), INK); d.rectangle([108, 41, 114, 49], WOOD_L); d.rectangle([109, 42, 113, 46], WHITE); d.point([(111, 43), (111, 44), (112, 44)], INK)
    _, d = a.layer(); d.ellipse([12, 78, 74, 93], "#7a4a4d"); d.ellipse([16, 80, 70, 91], "#a34f52")
    cat = Image.open("../room-iso/cat-sheet-iso.png").convert("RGBA").crop((0, 0, 20, 20)); l, _ = a.layer(); l.alpha_composite(cat, (32, 70))
    a.save("nsucrypto-looking-glass")

if __name__ == "__main__":
    for f in (dumpwn, revenant, calculator, ghost, leaky, forever, loveable, sixseven, rsa, hidden, safe, tweedle, mirror): f()
