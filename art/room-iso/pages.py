#!/usr/bin/env python3
# The room's art on the other pages, built from the room's own objects (items.py) and its cat.
#   ../room/box.png  404: the file's box has the cat in it, the papers thrown out around it
#   ../room/cv.png   /resume: the CV as a sheet, held down by the cat, with the CTF flag and the padlock
# Every object is its own layer; nothing is painted inside another.
from PIL import Image
import items as I

P, W, H = I.P, I.W, I.H
CAT = Image.open("cat-sheet-iso.png").convert("RGBA").crop((20, 0, 40, 20))

def lay(f, outline=True):
    L = I.Layer("page", outline); f(L)
    if outline: L.outline()
    return L.im
def at(im, p):
    o = Image.new("RGBA", (W, H)); o.alpha_composite(im, p); return o
def stack(*layers):
    o = Image.new("RGBA", (W, H))
    for l in layers: o.alpha_composite(l)
    return o.crop(o.getbbox())
def shadow(*quads):   # flat see-through black, so it works on the dark page and the light one
    o = lay(lambda L: [L.poly([(a, b, 0), (c, b, 0), (c, d, 0), (a, d, 0)], "#000000") for a, b, c, d in quads], False)
    o.putalpha(o.split()[3].point(lambda a: 46 if a else 0)); return o
def dots(rows, x, y, col, slope=False):   # slope: each 3-wide digit stays upright and steps down with the wall, like the sign's letters
    o = Image.new("RGBA", (W, H)); p = o.load()
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch == "#": p[x + i, y + j + (i // 4 * 2 if slope else 0)] = (*I.h(col), 255)
    return o
Z = ["####", "..#.", ".#..", "####"]
def zz(x, y, near, far): return [dots(Z, x, y, near), dots(Z, x + 5, y - 6, far)]

# ---- 404
BX = (30, 22, 39.5, 30.5, 8)
def box_back(L):
    x0, y0, x1, y1, z = BX
    L.poly([(x0, y0, z), (x1, y0, z), (x1, y0 - 2.6, z + 3), (x0, y0 - 2.6, z + 3)], "#9a7c5a")   # flaps, folded out
    L.poly([(x0, y0, z), (x0, y1, z), (x0 - 2.6, y1, z + 3), (x0 - 2.6, y0, z + 3)], "#b0906a")
    L.poly([(x0, y0, z), (x1, y0, z), (x1, y0, 1), (x0, y0, 1)], "#8a6f58")                       # inside walls
    L.poly([(x0, y0, z), (x0, y1, z), (x0, y1, 1), (x0, y0, 1)], "#6e5640")
    L.poly([(x0, y0, 2), (x1, y0, 2), (x1, y1, 2), (x0, y1, 2)], "#b8ad94")
    L.line((x0, y0, z), (x1, y0, z), "#c8a87e"); L.line((x0, y0, z), (x0, y1, z), "#c8a87e")
def box_front(L):
    x0, y0, x1, y1, z = BX
    L.poly([(x1, y0, 0), (x1, y1, 0), (x1, y1, z), (x1, y0, z)], "#7d6448")
    L.poly([(x0, y1, 0), (x1, y1, 0), (x1, y1, z), (x0, y1, z)], "#9a7c5a")
    L.line((x0, y1, z), (x1, y1, z), "#c8a87e"); L.line((x1, y0, z), (x1, y1, z), "#c8a87e")
def paper(x, y, w):
    def f(L):
        L.poly([(x, y, 0), (x + w, y, 0), (x + w, y + w, 0), (x, y + w, 0)], "#d3c6aa")
        L.line((x + 1, y + 1, 0), (x + w * .6, y + 1, 0), "#859289")
        L.line((x + 1, y + 2.8, 0), (x + w - 1, y + 2.8, 0), "#859289")
    return lay(f)
N404 = ["#.#.###.#.#", "#.#.#.#.#.#", "###.#.#.###", "..#.#.#...#", "..#.###...#"]
cx, cy = P(34.75, 26.25, 2)
box = stack(shadow((30, 22, 42, 31.3), (43, 24, 48.8, 29.6), (33, 34, 38.8, 39.6), (22, 29, 27.8, 34.6)),
            lay(box_back), at(CAT, (cx - 10, cy - 16)), lay(box_front), dots(N404, *P(31.2, 30.5, 6.2), "#5c4a3c", True),
            paper(43, 24, 5), paper(33, 34, 5), paper(22, 29, 5), *zz(cx + 8, cy - 22, "#859289", "#56635f"))

# ---- /resume
SX, SY, SW, SD = 22, 12, 20, 25
def sheet(L):
    L.poly([(SX, SY, 0), (SX + SW, SY, 0), (SX + SW, SY + SD, 0), (SX, SY + SD, 0)], "#d3c6aa")
    ln = lambda y, a, b, c: L.line((SX + a, SY + y, 0), (SX + b, SY + y, 0), c)
    ln(2.5, 2, 10, "#495156"); ln(3.5, 2, 10, "#495156")                 # the name, always unreadable
    for y in (7.5, 15.5):                                                # two sections; short lines keep the zZz readable
        ln(y, 2, 6, "#5a8163")
        for j, e in enumerate((9, 8, 9)): ln(y + 2 + j * 1.5, 2, e, "#859289")
def padlock(L):
    L.box(36.5, 14, 0, 2.4, 2.4, 2.2, top="#dbbc7f", front="#c4a86e", side="#a48c5a")
    x, y = P(37.7, 15.2, 2.2)
    for b in range(-5, 0): L.dot(x - 2, y + b, "#495156"); L.dot(x + 2, y + b, "#495156")   # the shackle stands clear of the body
    for a in range(-1, 2): L.dot(x + a, y - 6, "#495156")
    L.dot(x, P(37.7, 16.4, 1)[1], "#495156")
flag = lay({n: f for n, _, f in I.ITEMS}["flag"], False); flag = flag.crop(flag.getbbox())
bx, by = P(35.5, 28, 0); fx, fy = P(24.5, 14.5, 0)
cv = stack(shadow((22, 12, 43.2, 37.8)), lay(sheet), at(flag, (fx, fy - 18)), lay(padlock),
           at(CAT, (bx - 10, by - 14)), *zz(bx + 11, by - 9, "#495156", "#6b7a75"))

for name, im in (("box", box), ("cv", cv)):
    im.save(f"../room/{name}.png", optimize=True); print(name, im.size)
