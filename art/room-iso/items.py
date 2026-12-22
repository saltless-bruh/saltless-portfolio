#!/usr/bin/env python3
# Draws every object of the isometric room as its OWN sprite, then the empty room shell.
#   items/<name>.png   one transparent sprite per object, cropped to its ink
#   items/items.json   back-to-front order and the (x, y) where each sprite goes on the 192x160 scene
#   geom.json          screens, LEDs and the cat position, for the site code
# compose.py stacks them (Python preview); the layered .aseprite is built from the same files.
# Rule: an object is drawn whole on its own layer. Nothing is ever repainted inside another object.
from PIL import Image, ImageDraw
import json, math, os

h = lambda s: tuple(int(s[i:i+2], 16) for i in (1, 3, 5))
r = lambda v: int(math.floor(v + 0.5))
W, H = 192, 160
OX, OY = 87, 67   # the room's projection, measured on src/gen2.png: x runs along the right wall, y along the left wall, z up
def P(x, y, z): return (r(OX + 2 * (x - y)), r(OY + (x + y) - z))

OUTLINE = "#1e2326"
LIGHTS = {h("#dbbc7f"), h("#e69875")}

class Layer:
    def __init__(s, name, outline=True):
        s.name, s.outline_on = name, outline
        s.im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); s.d = ImageDraw.Draw(s.im); s.px = s.im.load()
    @staticmethod
    def c(col): return (*h(col), 255)
    def poly(s, pts, col): s.d.polygon([P(*p) for p in pts], fill=s.c(col))
    def line(s, a, b, col): s.d.line([P(*a), P(*b)], fill=s.c(col))
    def dot(s, x, y, col): s.px[x, y] = s.c(col)
    def wdot(s, p, col): s.px[P(*p)] = s.c(col)
    def box(s, x0, y0, z0, dx, dy, dz, top, front, side, rim=None):
        x1, y1, z1 = x0 + dx, y0 + dy, z0 + dz
        s.poly([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], side)    # +x face (away from the window: darkest)
        s.poly([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], front)   # +y face
        s.poly([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], top)     # top
        if rim:   # the two near edges of the top catch the light
            s.line((x0, y1, z1), (x1, y1, z1), rim); s.line((x1, y0, z1), (x1, y1, z1), rim)
    def outline(s, col=OUTLINE):
        a = s.im.split()[3].load(); o = s.c(col); add = []
        for y in range(H):
            for x in range(W):
                if a[x, y] == 0 and any(0 <= x + dx < W and 0 <= y + dy < H and a[x + dx, y + dy]
                                        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): add.append((x, y))
        for p in add: s.px[p] = o

ITEMS, geom = [], {}
def item(name, outline=True):
    def reg(f): ITEMS.append((name, outline, f)); return f
    return reg

# ------------------------------------------------------------------ the floor light and shade (under every object)
FLOOR, RUG = h("#7a8478"), h("#493b40")
def floor_layer(L, quads, floor_col, rug_col):
    """Paints only bare floor or rug pixels of the shell that fall inside the given floor quads (z = 0)."""
    m = Image.new("1", (W, H), 0); md = ImageDraw.Draw(m)
    for q in quads: md.polygon([P(x, y, 0) for (x, y) in q], fill=1)
    mp = m.load()
    for y in range(H):
        for x in range(W):
            if mp[x, y] and SHELL[x, y] == FLOOR: L.dot(x, y, floor_col)
            elif mp[x, y] and SHELL[x, y] == RUG: L.dot(x, y, rug_col)

@item("moonlight", outline=False)
def moonlight(L):   # the two panes of the window, thrown onto the floor past the bookcase
    q = lambda y0, y1: [(7, y0), (17, y0 + 3), (17, y1 + 3), (7, y1)]
    floor_layer(L, [q(10, 18.5), q(20.5, 29)], "#869083", "#54464b")

@item("shadows", outline=False)
def shadows(L):     # contact shadows, cast away from the window (+x)
    def fp(x0, y0, x1, y1, dx=1.2, dy=0.5): return [(x0, y0), (x1 + dx, y0), (x1 + dx, y1 + dy), (x0, y1 + dy)]
    floor_layer(L, [fp(0, 0, 9, 9), fp(9.5, 0, 19.5, 9), fp(0.5, 12, 6, 29), fp(19.5, 1, 45, 15.5, 1.5, 0.6),
                    fp(28, 16.5, 35.5, 24.2, 1.5, 0.8), fp(35, 24, 43.5, 30.5)], "#697266", "#3e3236")

# ------------------------------------------------------------------ wall items
@item("window")
def window(L):
    # on the left wall (the x = 0 plane): a recessed two-pane window, wood frame, a sill that sticks out
    y0, y1, z0, z1 = 8.5, 30.5, 22.5, 53.5
    panes = ((9.5, 19), (20, 29.5))
    W_ = lambda y, z: (0, y, z)
    L.poly([W_(y0, z0), W_(y1, z0), W_(y1, z1), W_(y0, z1)], "#8a6f58")             # frame
    sky = [(47, "#33464f"), (40, "#3a515d"), (33, "#41606a"), (0, "#4b6a72")]       # darker at the top, a glow at the horizon
    for (a, b) in panes:
        for k, (zlo, col) in enumerate(sky):
            ztop = z1 - 1.5 if k == 0 else sky[k - 1][0]
            L.poly([W_(a, max(zlo, z0 + 1)), W_(b, max(zlo, z0 + 1)), W_(b, ztop), W_(a, ztop)], col)
        L.line(W_(a, z1 - 1.5), W_(b, z1 - 1.5), "#232a2e")                          # the recess: shadow under the head
        L.line(W_(b, z0 + 1), W_(b, z1 - 1.5), "#232a2e")                            #             and down the near jamb
        L.poly([W_(a, z0 + 1), W_(a, 29), W_((a + b) / 2, 31), W_(b, 28), W_(b, z0 + 1)], "#2d3b40")   # a far ridge
        for c, ht, w in ((a + 2, 13, 2), (a + 5.5, 9, 1.6), (b - 2.2, 15, 2.2)):                     # near pines
            L.poly([W_(c - w, z0 + 1), W_(c, z0 + 1 + ht), W_(c + w, z0 + 1)], "#1e2326")
    mx, my = P(0, 13.5, 47.5)                                                         # the moon, in the near pane
    for dy in range(-4, 5):
        for dx in range(-4, 5):
            d2 = dx * dx + dy * dy
            if d2 <= 6: L.dot(mx + dx, my + dy, "#d3c6aa")
            elif d2 <= 13 and L.px[mx + dx, my + dy][3]: L.dot(mx + dx, my + dy, "#5a7a80")
    for (y, z) in ((24, 50), (27, 46), (22, 43), (17, 51), (11, 42)):
        L.wdot(W_(y, z), "#d3c6aa")
    L.box(0, 9, 21.4, 1.8, 22.5, 1.1, top="#a08468", front="#8a6f58", side="#6a5444")   # the sill

@item("flag", outline=False)
def flag(L):   # a CTF pennant on a short pole, on the left wall near the front
    for y in range(62, 79): L.dot(12, y, "#5c4a3c")
    L.dot(12, 61, "#dbbc7f")
    for dx in range(1, 10):
        yc = 65 - dx / 2; half = 3.2 * (1 - dx / 10)
        for y in range(r(yc - half), r(yc + half) + 1): L.dot(12 + dx, y, "#e67e80")
        L.dot(12 + dx, r(yc + half), "#a65a5d")

G = {"n": ["", "", "##.", "#.#", "#.#", "#.#", ""], "a": ["", "", ".##", "#.#", "#.#", ".##", ""],
     "p": ["", "", "##.", "#.#", "##.", "#..", "#.."], "i": ["#", "", "#", "#", "#", "#", ""],
     "g": ["", "", ".##", "#.#", ".##", "..#", "##."]}
@item("sign", outline=False)
def sign(L):
    # board-local (u, v) -> screen (bx + u, by + v + u // 2): the right wall's slope. Sized from the text.
    # Each letter keeps upright; only its baseline steps down with the wall, glyph by glyph.
    glyphs, tu = [], 0
    for ch in "napping":
        g = G[ch]; glyphs.append((tu, g)); tu += max(len(x) for x in g) + 1
    TW, TH, PAD = tu - 1, 7, 2
    BW, BH = TW + 2 * PAD + 2, TH + 2 * PAD + 2
    bx, by = P(22.5, 1, 53)
    S = lambda u, v: (bx + u, by + v + u // 2)
    for u in range(BW):
        L.dot(*S(u, -1), "#414b50")
        for v in range(BH):
            L.dot(*S(u, v), "#4f5b58" if u in (0, BW - 1) or v in (0, BH - 1) else "#232a2e")
    for v in range(-1, BH): L.dot(*S(BW, v), "#1e2326")
    for u0, g in glyphs:
        for gy, row in enumerate(g):
            for i, c in enumerate(row):
                if c == "#": L.dot(bx + 1 + PAD + u0 + i, by + 1 + PAD + gy + (1 + PAD + u0) // 2, "#a7c080")
    L.dot(*S(2, -2), "#859289"); L.dot(*S(BW - 3, -2), "#859289")
    geom["sign"] = {"topLeft": [bx, by], "w": BW, "h": BH}

@item("string-lights", outline=False)
def string_lights(L):   # the bulbs from the source, on their own layer so nothing on the walls covers them
    src = Image.open("src/gen2.png").convert("RGB"); sp = src.load()
    for y in range(H):
        for x in range(W):
            if sp[x, y] in LIGHTS and y < 18 + abs(x - OX) / 2: L.px[x, y] = (*sp[x, y], 255)

# ------------------------------------------------------------------ the racks
leds = []
def rack_front(L, x0, x1, y1, ztop, first):
    """Server units on a rack's +y face: a 3-unit pitch, each with a drive slot and an LED at its left end."""
    k, z = 0, 2
    while z + 2.5 <= ztop - 1.5:
        L.poly([(x0 + .5, y1, z), (x1 - .5, y1, z), (x1 - .5, y1, z + 2.5), (x0 + .5, y1, z + 2.5)], "#2e383c")
        L.line((x0 + 2.5, y1, z + 1.25), (x1 - 1, y1, z + 1.25), "#384b55")
        p = P(x0 + 1.5, y1, z + 1.25); L.dot(*p, "#a7c080" if (k + first) % 3 else "#dbbc7f"); leds.append(p)
        k += 1; z += 3

@item("rack-tall")
def rack_tall(L):
    L.box(0, 0, 0, 9, 9, 38, top="#414b50", front="#272e33", side="#1e2326", rim="#4f5b58")
    rack_front(L, 0, 9, 9, 38, 0)
    for z in range(26, 37, 2): L.line((9, 1.5, z), (9, 7.5, z), "#272e33")   # vents on the side, above the short rack

@item("rack-short")
def rack_short(L):
    L.box(9.5, 0, 0, 10, 9, 24, top="#414b50", front="#272e33", side="#1e2326", rim="#4f5b58")
    rack_front(L, 9.5, 19.5, 9, 24, 1)

# ------------------------------------------------------------------ the bookcase under the window and what stands on it
BOOKS = ["#7fbbb3", "#a7c080", "#dbbc7f", "#e67e80", "#d699b6", "#83c092", "#e69875"]
def dim(col, k): return "#%02x%02x%02x" % tuple(int(v * k) for v in h(col))

@item("shelf")
def shelf(L):
    x0, y0, x1, y1, zt = 0.5, 12, 6, 29, 13
    L.box(x0, y0, 0, x1 - x0, y1 - y0, zt, top="#8a6f58", front="#7a6250", side="#6a5444", rim="#a08468")
    # the open front faces the room (+x): a dark inside, one middle board, upright books on both boards
    L.poly([(x1, y0 + 1, 1), (x1, y1 - 1, 1), (x1, y1 - 1, zt - 1), (x1, y0 + 1, zt - 1)], "#2a2826")
    L.poly([(x1, y0 + 1, 6.5), (x1, y1 - 1, 6.5), (x1, y1 - 1, 7.5), (x1, y0 + 1, 7.5)], "#6a5444")
    i = 0
    for zb, zh in ((1, 6.5), (7.5, zt - 1)):
        y = y0 + 1.5
        while y < y1 - 2:
            tall = zh - (0.5 if i % 3 == 1 else 1.5 if i % 4 == 3 else 0)
            L.poly([(x1, y, zb), (x1, y + 1, zb), (x1, y + 1, tall - .5), (x1, y, tall - .5)], dim(BOOKS[i % 7], .8))
            y += 1 + (0.5 if i % 5 == 4 else 0); i += 1

@item("padlock")
def padlock(L):
    L.box(2, 13, 13, 2, 2, 1.8, top="#dbbc7f", front="#c4a86e", side="#a48c5a")
    sx, sy = P(3, 14, 14.8)
    for dx, dy in ((-2, 0), (-2, -1), (-1, -2), (0, -2), (1, -1), (1, 0)): L.dot(sx + dx, sy + dy, "#9da9a0")

@item("router")
def router(L):
    L.box(1.5, 17, 13, 3, 5, 1.2, top="#414b50", front="#2e383c", side="#272e33", rim="#4f5b58")
    for i in range(4): L.wdot((4.5, 18 + i, 13.6), "#a7c080" if i != 2 else "#dbbc7f")
    for y in (17.6, 21.4):
        x, yy = P(2, y, 14.2)
        for k in range(1, 6): L.dot(x, yy - k, "#4f5b58")

@item("books")
def books(L):
    for (x, y, z, c) in ((1.2, 23.8, 13, "#b8676a"), (1.5, 24.3, 13.8, "#6a9a93"), (1.3, 24.0, 14.6, "#869a66")):
        L.box(x, y, z, 3.3, 4.2, 0.8, top=c, front=dim(c[:7], .8), side="#d3c6aa")

# ------------------------------------------------------------------ cables (drawn before the desk, so the desk hides their tops)
def wire(L, pts, col):
    for a, b in zip(pts, pts[1:]): L.line(a, b, col)

@item("cables", outline=False)
def cables(L):
    sag = [(2.2, 12.3 - 3.3 * t, 13.2 - 4.2 * t - 2.2 * math.sin(math.pi * t)) for t in (0, .2, .4, .6, .8, 1)]
    wire(L, [(2.2, 17, 13.5), (2.2, 12.3, 13.4)] + sag + [(2.2, 9, 9)], "#6a9a93")   # router -> tall rack
    wire(L, [(23, 10, .4), (20.6, 8, .4), (19.7, 6.5, .4), (19.7, 6.5, 3)], "#1e2326")  # strip -> short rack
    wire(L, [(26, 9.4, .4), (26.5, 3, .4), (26.5, 2.2, .4), (26.5, 2.2, 19)], "#1e2326")  # strip -> up behind the desk
    wire(L, [(28, 9.4, .4), (40, 2.6, .4), (40, 2.2, 19)], "#1e2326")
    L.box(23, 9.3, 0, 5, 1.2, 0.8, top="#9da9a0", front="#859289", side="#7a8478")
    L.wdot((23.8, 10.5, 0.8), "#e67e80")

# ------------------------------------------------------------------ the desk and everything on it
@item("desk")
def desk(L):
    leg = dict(top="#5c4a3c", front="#5c4a3c", side="#4a3a30")
    for (x, y) in ((20, 1.5), (43.6, 1.5), (20, 13.6), (43.6, 13.6)): L.box(x, y, 0, 1, 1, 19, **leg)
    L.box(19.5, 1, 19, 25.5, 14.5, 2, top="#8a6f58", front="#7a6250", side="#6a5444", rim="#a08468")
    L.poly([(22, 7.5, 21), (44.5, 7.5, 21), (44.5, 11.5, 21), (22, 11.5, 21)], "#937862")   # the screens' glow

# each screen as the world draws it: x0, x1, y (the screen plane), z0, z1
SCREEN_WORLD = {"main": (22.75, 37.25, 7.5, 24.75, 34.25), "side": (40.25, 44.25, 7.5, 23.75, 40.25)}

def screen(L, x0, x1, y, z0, z1, rows):
    L.poly([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], "#1e2326")
    for (z, segs) in rows:
        for (a, b, col) in segs: L.line((x0 + a, y, z), (x0 + b, y, z), col)
    # The largest true parallelogram (the room's 2:1 slope) that fits inside the drawn screen pixels.
    # Rounding makes the drawn columns differ by a pixel, so the corner pixels are not a parallelogram;
    # a zoom that fills the window with this one lands on screen pixels only.
    m = Image.new("1", (W, H), 0); ImageDraw.Draw(m).polygon([P(*p) for p in [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)]], fill=1)
    mp = m.load(); cols = {}
    for yy in range(H):
        for xx in range(W):
            if mp[xx, yy]: lo, hi = cols.get(xx, (yy, yy)); cols[xx] = (min(lo, yy), max(hi, yy) + 1)
    c0, c1 = min(cols), max(cols)
    top0 = max(t - (c - c0) / 2 for c, (t, _) in cols.items())             # the top line stays inside every column
    hh = min(b - top0 - (c + 1 - c0) / 2 for c, (_, b) in cols.items())    # so does the bottom line
    r_ = c1 + 1; dy = (r_ - c0) / 2
    return {"tl": [c0, top0], "tr": [r_, top0 + dy], "br": [r_, top0 + dy + hh], "bl": [c0, top0 + hh]}

@item("monitor-main")
def monitor_main(L):
    # stands ON the desk: foot plate on the desk top, the neck right under the panel so it shows below it
    L.box(26.5, 5.5, 21, 7, 4, 0.6, top="#414b50", front="#2e383c", side="#272e33")
    L.box(29.5, 6.4, 21.6, 1.5, 1, 2.6, top="#414b50", front="#374145", side="#272e33")
    L.box(22, 6, 24, 16, 1.5, 11, top="#4f5b58", front="#374145", side="#272e33")
    rows = [(33.5, [(1, 4, "#a7c080"), (5, 9, "#7fbbb3")]),
            (30.5, [(2.5, 7, "#859289"), (8, 12, "#dbbc7f")]),
            (27.5, [(2.5, 5, "#7fbbb3"), (6, 11, "#a7c080")])]
    geom["main"] = screen(L, *SCREEN_WORLD["main"], rows)

@item("monitor-side")
def monitor_side(L):
    L.box(40, 5.5, 21, 4.5, 4, 0.6, top="#414b50", front="#2e383c", side="#272e33")
    L.box(41.5, 6.4, 21.6, 1.5, 1, 1.6, top="#414b50", front="#374145", side="#272e33")
    L.box(39.5, 6, 23, 5.5, 1.5, 18, top="#4f5b58", front="#374145", side="#272e33")
    rows = [(39, [(0.5, 3.5, "#a7c080")]), (36, [(0.5, 2.5, "#859289")]), (33, [(0.5, 3.5, "#7fbbb3")]),
            (30, [(0.5, 3, "#859289")]), (27, [(0.5, 2, "#dbbc7f")])]
    geom["side"] = screen(L, *SCREEN_WORLD["side"], rows)

@item("duck")
def duck(L):
    sx, sy = P(21.5, 12, 21)   # front-left corner of the desk, beside the keyboard
    art = ["..YY..", "..YEO.", ".YYYY.", "YYYYYY", ".YYYY."]
    col = {"Y": "#dbbc7f", "O": "#e69875", "E": "#272e33"}
    for j, row in enumerate(art):
        for i, c in enumerate(row):
            if c in col: L.dot(sx - 3 + i, sy - 5 + j, col[c])

@item("keyboard")
def keyboard(L):
    L.box(25, 11, 21, 10, 2.5, 0.6, top="#414b50", front="#2e383c", side="#272e33")
    for j in (11.6, 12.9):
        L.line((25.6, j, 21.6), (34.4, j, 21.6), "#56635f")

@item("mouse")
def mouse(L):
    L.box(37, 11, 21, 1.3, 2, 0.7, top="#9da9a0", front="#859289", side="#7a8478")

@item("mug")
def mug(L):
    L.box(40.5, 10.5, 21, 2, 2, 2.8, top="#d3c6aa", front="#c0b498", side="#a89c84")
    L.poly([(40.9, 10.9, 23.8), (42.1, 10.9, 23.8), (42.1, 12.1, 23.8), (40.9, 12.1, 23.8)], "#5c4a3c")
    sx, sy = P(42.5, 11.5, 22.6)
    for dx, dy in ((1, -1), (2, 0), (2, 1), (1, 2)): L.dot(sx + dx, sy + dy, "#a89c84")
    # the steam is animated: anim.py draws it on its own layer

# ------------------------------------------------------------------ the floor
@item("chair")
def chair(L):
    cx, cy = 31.75, 20
    for k in range(5):   # the 5-star base on the floor, with wheels
        a = math.radians(90 + 72 * k); ex, ey = cx + 3.4 * math.cos(a), cy + 3.4 * math.sin(a)
        L.line((cx, cy, 0.8), (ex, ey, 0.8), "#272e33"); L.wdot((ex, ey, 0), "#1e2326")
    L.box(cx - .4, cy - .4, 0.8, .8, .8, 10.2, top="#4f5b58", front="#414b50", side="#374145")
    L.box(28, 16.5, 11, 7.5, 6.5, 1.8, top="#495156", front="#374145", side="#2e383c", rim="#56635f")
    L.box(31.2, 22.6, 12.8, 1.2, 0.8, 2, top="#414b50", front="#374145", side="#2e383c")
    L.box(28, 23, 14.5, 7.5, 1.2, 14, top="#495156", front="#374145", side="#2e383c", rim="#56635f")

@item("cat-bed")
def cat_bed(L):
    x0, y0, z0, x1, y1, z1 = 35, 24, 0, 43.5, 30.5, 5
    L.poly([(x0, y0, z1), (x1, y0, z1), (x1, y0 - 2.2, z1 + 2.6), (x0, y0 - 2.2, z1 + 2.6)], "#9a7c5a")   # back flap, folded out
    L.poly([(x0, y0, z1), (x0, y1, z1), (x0 - 2.2, y1, z1 + 2.6), (x0 - 2.2, y0, z1 + 2.6)], "#b0906a")   # left flap
    L.poly([(x0, y0, z1), (x1, y0, z1), (x1, y0, 1), (x0, y0, 1)], "#8a6f58")      # inside of the back wall
    L.poly([(x0, y0, z1), (x0, y1, z1), (x0, y1, 1), (x0, y0, 1)], "#6e5640")      # inside of the left wall
    L.poly([(x0 + .5, y0 + .5, 1.5), (x1 - .5, y0 + .5, 1.5), (x1 - .5, y1 - .5, 1.5), (x0 + .5, y1 - .5, 1.5)], "#d3c6aa")
    L.poly([(x0 + 2.5, y0 + 2, 1.5), (x1 - 2.5, y0 + 2, 1.5), (x1 - 2.5, y1 - 2, 1.5), (x0 + 2.5, y1 - 2, 1.5)], "#b8ad94")  # the dip
    L.poly([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], "#7d6448")    # outside, +x
    L.poly([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], "#9a7c5a")    # outside, +y
    for a, b in (((x0, y0, z1), (x1, y0, z1)), ((x0, y0, z1), (x0, y1, z1)),
                 ((x0, y1, z1), (x1, y1, z1)), ((x1, y0, z1), (x1, y1, z1))): L.line(a, b, "#c8a87e")
    L.line((x0 + 3, y1, 3.2), (x1 - 3, y1, 3.2), "#7d6448")   # a strip of tape

# ------------------------------------------------------------------ the empty room
def plate(sx, sy):   # what is behind a pixel once the furniture is gone
    if sx >= OX:
        if sy < 113 - (179 - sx) / 2: return h("#374145")
        edge = 122 - (sx - 160) / 2
    else:
        if sy < OY + (OX - sx) / 2: return h("#2e383c")
        edge = 108 + (sx - 20) / 2
    if sy > edge: return h("#2e383c" if sx >= OX else "#414b50") if sy <= edge + 6 else h("#1e2326")
    a, b = (sx - OX) / 2, sy - OY; x, y = (a + b) / 2, (b - a) / 2
    return h("#493b40") if 14.5 <= x <= 41 and 9.5 <= y <= 29.5 else h("#7a8478")

def hull(x0, y0, z0, x1, y1, z1):
    m = Image.new("1", (W, H), 0); md = ImageDraw.Draw(m)
    c = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    for a in c:
        for b in c:
            for e in c: md.polygon([P(*a), P(*b), P(*e)], fill=1)
    return m.load()

def shell():
    im = Image.open("src/gen2.png").convert("RGB"); px = im.load()
    zones = [hull(-1, 7.5, 21, 1, 31.5, 55), hull(0, 0, 0, 10, 10, 40), hull(8.5, -1, 0, 21, 11, 32), hull(19, 0, 0, 47, 17, 44),
             hull(20, 0, 40, 42, 1, 56), hull(24, 13, 0, 39, 27, 32), hull(0, 10.5, 0, 9, 32, 21)]
    for y in range(H):
        for x in range(W):
            if not any(z[x, y] for z in zones): continue
            if px[x, y] in LIGHTS and y < 18 + abs(x - OX) / 2: continue   # the string lights, under the ceiling edge
            px[x, y] = plate(x, y)
    for y in range(110, 138):                                         # the old cat bed
        for x in range(124, 161): px[x, y] = plate(x, y)
    for y in range(94, 112):                                          # a dark smudge at the foot of the left wall
        for x in range(10, 27): px[x, y] = plate(x, y)
    OLD = {h(c) for c in ("#d3c6aa", "#a7c080", "#e69875", "#9da9a0", "#859289", "#7a8478", "#83c092", "#dbbc7f", "#56635f",
                          "#7a6250", "#5c4a3c")}
    for (x0, y0, x1, y1, col) in ((46, 55, 74, 66, "#2e383c"), (13, 45, 25, 59, "#2e383c")):   # leftovers on the left wall
        for y in range(y0, y1):
            for x in range(x0, x1):
                if px[x, y] in OLD and y < OY + (OX - x) / 2: px[x, y] = h(col)
    return im

if __name__ == "__main__":
    os.makedirs("items", exist_ok=True)
    order = []
    global SHELL
    s = shell(); SHELL = s.load(); s.save("items/shell.png"); order.append({"name": "shell", "x": 0, "y": 0, "w": W, "h": H})
    for name, ol, f in ITEMS:
        L = Layer(name, ol); f(L)
        if ol: L.outline()
        box = L.im.getbbox(); spr = L.im.crop(box); spr.save(f"items/{name}.png")
        order.append({"name": name, "x": box[0], "y": box[1], "w": spr.width, "h": spr.height})
        if name == "rack-short":   # the cat sleeps on this rack, so its layer goes right above it
            order.append({"name": "cat", "x": 96, "y": 45, "w": 20, "h": 20})
    Image.open("cat-sheet-iso.png").convert("RGBA").crop((0, 0, 20, 20)).save("items/cat.png")
    geom["leds"] = leds; geom["cat"] = {"x": 96, "y": 45, "w": 20, "h": 20, "frames": 4}
    json.dump(order, open("items/items.json", "w"), indent=1)
    json.dump(geom, open("geom.json", "w"))
    print(len(order), "layers:", " ".join(o["name"] for o in order))
    print("main", geom["main"], "side", geom["side"], "leds", len(leds))
