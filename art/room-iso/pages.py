#!/usr/bin/env python3
# The room's art on the other pages, built from the room's own objects (items.py) and its cat.
#   ../room/box.png  404: the file's box has the cat in it, the papers thrown out around it
#   ../room/cv.png   /resume: the CV as a sheet, held down by the cat, with the CTF flag and the padlock
#   ../room/camera.png   /privacy: a security camera with its plug out, the cat asleep in front
#   ../room/mailbox.png  /contact: a full mailbox, letters on the ground, the cat asleep on top
# Every object is its own layer; nothing is painted inside another.
import math
from PIL import Image
import items as I

I.H = 190                       # these pictures stand on a base, which reaches lower than the room does
P, W, H = I.P, I.W, I.H
# One loop for all of them, on the room's clock: 12 steps of 250 ms, one breath of the cat (the room's own, anim.py)
# and one z drifting up. Nothing else moves. A layer that moves is a function of the step; the rest are images.
STEPS = 12
BREATH = [0, 0, 0, 0, 1, 1, 2, 2, 2, 1, 1, 0]
SHEET = Image.open("cat-sheet-iso.png").convert("RGBA")
def CAT(t): return SHEET.crop((BREATH[t] * 20, 0, BREATH[t] * 20 + 20, 20))

def lay(f, outline=True):
    L = I.Layer("page", outline); f(L)
    if outline: L.outline()
    return L.im
def at(im, p):
    if callable(im): return lambda t: at(im(t), p)
    o = Image.new("RGBA", (W, H)); o.alpha_composite(im, p); return o
def stack(*layers):   # the steps side by side, cut to one box that holds all of them
    fs = [Image.new("RGBA", (W, H)) for _ in range(STEPS)]
    for t, o in enumerate(fs):
        for l in layers: o.alpha_composite(l(t) if callable(l) else l)
    bs = [o.getbbox() for o in fs]; b = (min(x[0] for x in bs), min(x[1] for x in bs), max(x[2] for x in bs), max(x[3] for x in bs))
    w = b[2] - b[0]; sheet = Image.new("RGBA", (w * STEPS, b[3] - b[1]))
    for t, o in enumerate(fs): sheet.paste(o.crop(b), (w * t, 0))
    return sheet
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
def zz(x, y, col):   # two z on one path, 6 px a loop: the lower one ends where the upper one began, so the loop closes
    def drift(dx, dy, alpha):
        def f(t):
            o = dots(Z, x + dx + t * 5 // STEPS, y + dy - t // 2, col)
            o.putalpha(o.split()[3].point(lambda a: alpha[t * len(alpha) // STEPS] if a else 0)); return o
        return f
    return [drift(0, 0, [255]), drift(5, -6, [190, 125, 60])]   # it thins out in hard steps, on any page colour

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
            paper(43, 24, 5), paper(33, 34, 5), paper(22, 29, 5), *zz(cx + 8, cy - 22, "#859289"))

def base(x0, y0, x1, y1, top, seam, front, side, step, marks=()):   # the piece of floor a picture stands on
    def f(L):
        L.box(x0, y0, -5, x1 - x0, y1 - y0, 5, top=top, front=front, side=side)
        k = x0 + step
        while k < x1: L.line((k, y0, 0), (k, y1, 0), seam); k += step
        k = y0 + step
        while k < y1: L.line((x0, k, 0), (x1, k, 0), seam); k += step
        L.line((x0, y1, 0), (x1, y1, 0), seam); L.line((x1, y0, 0), (x1, y1, 0), seam)
        for x, y, c in marks: px, py = P(x, y, 0); L.dot(px, py, c); L.dot(px, py - 1, c); L.dot(px + 2, py, c)
    return lay(f)

# ---- /resume
DESK = base(20, 10, 44.5, 39.5, "#8a6f58", "#a08468", "#6e5640", "#57442f", 99)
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
def planks(L):   # the desk the sheet lies on
    for k in range(1, 5): L.line((20, 10 + k * 5.9, 0), (44.5, 10 + k * 5.9, 0), "#7d6448")
    for x, k in ((30, 0), (24, 1), (39, 2), (28, 3), (36, 4)): L.line((x, 10 + k * 5.9, 0), (x, 15.9 + k * 5.9, 0), "#7d6448")
flag = lay({n: f for n, _, f in I.ITEMS}["flag"], False); flag = flag.crop(flag.getbbox())
bx, by = P(35.5, 28, 0); fx, fy = P(24.5, 14.5, 0)
cv = stack(DESK, lay(planks, False), shadow((22, 12, 43.2, 37.8)), lay(sheet), at(flag, (fx, fy - 18)), lay(padlock),
           at(CAT, (bx - 10, by - 14)), *zz(bx + 11, by - 9, "#495156"))

# ---- /privacy: a camera nobody plugged in, the cat asleep in front of it
def plug(L):
    L.box(44,25.2,0,2,1.6,1.4,top="#414b50",front="#374145",side="#2e383c")
    L.line((46,25.5,.8),(47,25.5,.8),"#dbbc7f"); L.line((46,26.5,.8),(47,26.5,.8),"#dbbc7f")
def strip(L):
    L.box(50,22,0,2.6,9,1,top="#9da9a0",front="#859289",side="#7a8478")
    for k in range(3): L.wdot((51.2,24+k*2.3,1),"#1e2326"); L.wdot((51.7,24+k*2.3,1),"#1e2326")
T=lambda k:2*math.pi*k/32
def tube(L,cx,cz,rx,rz,y0,y1,slope,shades,a0=0,a1=32):
    zc=lambda y:cz-(y-y0)*slope
    for k in range(a0,a1):
        a,b=T(k),T(k+1); m=(a+b)/2
        lit=max(0,min(len(shades)-1,int((math.sin(m)*.75-math.cos(m)*.35+1)/2*len(shades))))
        L.poly([(cx+rx*math.cos(t),y,zc(y)+rz*math.sin(t)) for t,y in ((a,y0),(b,y0),(b,y1),(a,y1))],shades[lit])
def disc(L,cx,cz,rx,rz,y,col): L.poly([(cx+rx*math.cos(T(k)),y,cz+rz*math.sin(T(k))) for k in range(32)],col)
WHITE=["#7a8478","#859289","#9da9a0","#bfb8a0","#d3c6aa","#e6dcc0"]
CX,CZ,Y0,Y1,SL=32,32,13.5,26.5,.12
RX,RZ=3.2,7
ZF=CZ-(Y1-Y0)*SL
def stand(L):
    L.box(29,18,0,6,6,1.2,top="#4f5b58",front="#414b50",side="#374145",rim="#6b7a75")
    L.box(31.4,20.4,1.2,1.2,1.2,20,top="#859289",front="#6b7a75",side="#56635f")
def joint(L):
    L.box(30.8,19.8,20,2.4,2.4,4.5,top="#6b7a75",front="#56635f",side="#495156")
def body(L): tube(L,CX,CZ,RX,RZ,Y0,Y1,SL,WHITE); disc(L,CX,ZF,RX,RZ,Y1,"#9da9a0")
def face(L):
    disc(L,CX,ZF,2.75,6,Y1,"#1e2326"); disc(L,CX,ZF,1.95,4.3,Y1,"#56635f"); disc(L,CX,ZF,1.5,3.3,Y1,"#2b3f49"); disc(L,CX,ZF,.7,1.5,Y1,"#1e2326")
    x,y=P(CX,Y1,ZF)
    for dx,dy,c in ((-2,-2,"#d3c6aa"),(-1,-2,"#7fbbb3"),(-2,-1,"#7fbbb3"),(2,2,"#4d7a80")): L.dot(x+dx,y+dy,c)
def hood(L):
    tube(L,CX,CZ+1,RX+.5,RZ+.9,Y0,Y1+.9,SL,["#9da9a0","#bfb294","#d3c6aa","#e6dcc0","#f0e6cc"],3,14)
def cord(L):
    pts=[(32.6,14.6,29),(33.6,13.6,24),(34.4,14,14),(35.6,17,4),(37.5,19.5,0),(40.5,20.5,0),(42,23.5,0),(44,26,0)]
    for a,b in zip(pts,pts[1:]): L.line(a,b,"#495156")

bx, by = P(33.5, 34, 0)
camera = stack(base(26, 13, 56, 40, "#6b7a75", "#7f8c86", "#495156", "#3a4347", 5.4), shadow((29, 18, 36.5, 25), (50, 22, 53.6, 31.6), (30, 31.5, 37.5, 37.5)), lay(cord, False), lay(stand), lay(joint), lay(body), lay(face, False), lay(hood),
               lay(plug), lay(strip), at(CAT, (bx - 10, by - 14)), *zz(bx - 15, by - 15, "#859289"))

# ---- /contact: the mailbox, full, the cat asleep on it ("replies may be slow")
def flat(L,x,y,w,d,c,z=0): L.poly([(x,y,z),(x+w,y,z),(x+w,y+d,z),(x,y+d,z)],c)
def envelope(x,y,z=0,w=7,d=5,seal="#e67e80"):
    def f(L):
        flat(L,x,y,w,d,"#d3c6aa",z)
        m=(x+w*.5,y+d*.58,z); L.poly([(x,y,z),(x+w,y,z),m],"#e6dcc0"); L.line((x,y,z),m,"#9d9279"); L.line((x+w,y,z),m,"#9d9279")
        px,py=P(*m); L.dot(px,py,seal); L.dot(px-1,py,seal)
    return lay(f)
# One x or y step is 2.2 px on screen and one z step is 1, so a thing as tall as it is wide needs twice the z.
MX, MY0, MY1, MZ, MR, MA, MS = 33, 17, 30, 17, 3.3, 7.4, 7      # centre, back, front, floor of the box, half width, arch, straight side
def profile(k=1.0, n=16):   # the mailbox seen from its end: straight sides under a round top
    return [(MX - MR * k, MZ + (1 - k) * 6)] + [(MX - MR * k * math.cos(math.pi * t / n), MZ + MS + MA * k * math.sin(math.pi * t / n)) for t in range(n + 1)] + [(MX + MR * k, MZ + (1 - k) * 6)]
def post(L): L.box(32, 22.5, 0, 2, 2, MZ, top="#8a6f58", front="#8a6f58", side="#5c4a3c", rim=None)
def mailbox(L):
    a = profile(); ramp = ["#a7d8b1", "#93cda0", "#83c092", "#74ad81", "#649a71", "#558562"]
    for i in range(len(a) - 1):
        (x0, z0), (x1, z1) = a[i], a[i + 1]
        t = (i - 5) / 11 * len(ramp); c = ramp[max(0, min(len(ramp) - 1, int(t)))]
        L.poly([(x0, MY0, z0), (x1, MY0, z1), (x1, MY1, z1), (x0, MY1, z0)], c)
    L.poly([(x, MY1, z) for x, z in a], "#a7d8b1")                 # the rim, then the dark inside
    L.poly([(x, MY1, z) for x, z in profile(.76)], "#1e2326")
def letters(L):
    for x, z, h, c, e in ((31.6, 19, 9, "#bfb294", "#9d9279"), (32.3, 18.4, 7, "#e6dcc0", "#a89c84")):
        L.poly([(x, MY1 + .4, z), (x + 2.6, MY1 + .4, z), (x + 2.6, MY1 + .4, z + h), (x, MY1 + .4, z + h)], c)
        L.line((x, MY1 + .4, z + h), (x + 1.3, MY1 + .4, z + h - 3), e); L.line((x + 2.6, MY1 + .4, z + h), (x + 1.3, MY1 + .4, z + h - 3), e)
def door(L):   # let down on its hinge: the same round-topped shape, lying flat
    a = [(x, MY1 + (z - MZ) / 2.5, MZ) for x, z in profile()]
    L.poly([(x, y, z - 1) for x, y, z in a], "#558562"); L.poly(a, "#83c092")
def mflag(L):
    x = MX + MR
    L.box(x, 22, MZ + 3, .5, .7, 13, top="#e67e80", front="#c96b6e", side="#c96b6e")
    L.box(x, 22, MZ + 11, .5, 3.6, 5, top="#f0999b", front="#c96b6e", side="#e67e80")
bx, by = P(MX, 21, MZ + MS + MA)
TUFTS = [(x, y, "#7f9a78") for x, y in ((25, 19), (28, 25), (47, 19), (45, 38), (33, 40), (24.5, 30), (49, 31), (38, 18))]
mailbox_art = stack(base(22, 15, 51, 42, "#4f6552", "#4f6552", "#6e5640", "#57442f", 99, TUFTS),
  shadow((31, 20, 40, 27), (42, 23, 49.7, 28.7), (39, 34, 46.7, 39.7), (25, 34, 32.7, 39.7)), lay(post), lay(mailbox), lay(mflag), lay(door), lay(letters),
  envelope(42, 23), envelope(39, 34, seal="#83c092"), envelope(25, 34, seal="#dbbc7f"), at(CAT, (bx - 10, by - 15)), *zz(bx + 9, by - 18, "#859289"))

for name, im in (("box", box), ("cv", cv), ("camera", camera), ("mailbox", mailbox_art)):
    im.save(f"../room/{name}.png", optimize=True); print(name, (im.width // STEPS, im.height))
