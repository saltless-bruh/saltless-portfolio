#!/usr/bin/env python3
# The room's one loop: 24 steps of 250 ms (6 s). Every moving part steps on that same beat, and each is
# slow and regular (breath, a travelling dim, a scroll), so the room breathes as one; nothing flashes at random.
#   anim/<layer>/fNN.png  full-size frames of each animated layer      anim/timeline.json  the layer stack
#   room-loop.gif         4x preview                                    anim/build.lua      -> room-anim.aseprite
# Run after items.py:  python3 anim.py && aseprite -b --script anim/build.lua
from PIL import Image
import json, math, os
import items as I

STEPS, MS = 24, 250
W, H = I.W, I.H
order = json.load(open("items/items.json"))
geom = json.load(open("geom.json"))
spr = {o["name"]: (Image.open(f"items/{o['name']}.png").convert("RGBA"), (o["x"], o["y"])) for o in order}
def full(name):
    im, (x, y) = spr[name]; f = Image.new("RGBA", (W, H)); f.alpha_composite(im, (x, y)); return f
static = Image.new("RGBA", (W, H))
for o in order: static.alpha_composite(*spr[o["name"]])
SP = static.load()
h = I.h

def visible_of(name):  # pixels where this layer is what the viewer sees
    lp = full(name).load()
    return lambda x, y: lp[x, y][3] and lp[x, y] == SP[x, y]

# ---- cat: one breath every 3 s. 0 rest, 1 rising, 2 full, 1 falling (frame 3 is a near copy of 0)
BREATH = [0, 0, 0, 0, 1, 1, 2, 2, 2, 1, 1, 0]
sheet = Image.open("cat-sheet-iso.png").convert("RGBA")
def cat(t): return sheet.crop((BREATH[t % 12] * 20, 0, BREATH[t % 12] * 20 + 20, 20))

# ---- rack LEDs: a soft dim travels down the tall rack, then the short one; then all rest lit for 1.5 s
leds = [tuple(p) for p in geom["leds"]]
tall, short = leds[:11][::-1], leds[11:][::-1]          # rack_front appends bottom-up; the wave runs top-down
wave = tall + short
LED_ON = {p: SP[p][:3] for p in leds}
def leds_layer(t):
    f = Image.new("RGBA", (W, H)); fp = f.load()
    for i, p in enumerate(wave):
        if LED_ON[p] not in (h("#a7c080"), h("#dbbc7f")): continue          # hidden behind something: leave it
        if t in (i, i + 1): fp[p] = (*h("#384b55"), 255)
    return f

# ---- string lights: bulbs in order along the string (left wall to the corner to the right wall), a soft dim travelling once per loop
lights = full("string-lights"); LP = lights.load()
seen, bulbs = set(), []
for y in range(H):
    for x in range(W):
        if LP[x, y][3] and (x, y) not in seen:
            stack, comp = [(x, y)], []
            seen.add((x, y))
            while stack:
                a, b = stack.pop(); comp.append((a, b))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        q = (a + dx, b + dy)
                        if 0 <= q[0] < W and 0 <= q[1] < H and q not in seen and LP[q][3]: seen.add(q); stack.append(q)
            bulbs.append(comp)
bulbs.sort(key=lambda c: (min(p[0] for p in c)))
DIM = {h("#dbbc7f"): h("#b09a6a"), h("#e69875"): h("#b67b63")}
def lights_layer(t):
    f = lights.copy(); fp = f.load(); n = len(bulbs); head = t * n / STEPS
    for i, comp in enumerate(bulbs):
        if 0 <= (head - i) % n < 2.5:
            for p in comp: fp[p] = (*DIM.get(LP[p][:3], LP[p][:3]), 255)
    return f

# ---- side screen: the log moves up one line every 6 steps (half a breath); period 4 lines, so the loop closes
SIDE = [(3.5, "#a7c080"), (2.5, "#859289"), (3.5, "#7fbbb3"), (2, "#dbbc7f")]
vis_side = visible_of("monitor-side")
x0, x1, ys, z0, z1 = 40.25, 44.25, 7.5, 23.75, 40.25
def side_layer(t):
    L = I.Layer("side"); s = t // 6
    L.poly([(x0, ys, z0), (x1, ys, z0), (x1, ys, z1), (x0, ys, z1)], "#1e2326")
    for k in range(5):
        ln, col = SIDE[(s + k) % 4]
        L.line((x0 + .5, ys, 39 - 3 * k), (x0 + .5 + ln, ys, 39 - 3 * k), col)
    fp = L.im.load()
    for y in range(H):
        for x in range(W):
            if fp[x, y][3] and not vis_side(x, y): fp[x, y] = (0, 0, 0, 0)
    return L.im

# ---- main screen: a cursor after the last line, on 2 steps, off 2 steps
def cursor_layer(t):
    L = I.Layer("cursor")
    if t % 4 < 2:
        L.line((22.75 + 12, 7.5, 27.5), (22.75 + 13, 7.5, 27.5), "#d3c6aa")
        L.line((22.75 + 12, 7.5, 28.5), (22.75 + 13, 7.5, 28.5), "#d3c6aa")
    return L.im

# ---- steam: a thin wisp rising off the mug, 4 shapes of 3 steps each, twice per loop
def steam_layer(t):
    L = I.Layer("steam"); sx, sy = I.P(41.5, 11.5, 24); ph = (t // 3) % 4
    for k in range(5):
        y = sy - 2 - k - (ph % 2)
        x = sx + round(0.8 * math.sin((k + ph) * 1.4))
        if k == 4 and ph % 2: continue
        L.dot(x, y, "#859289" if k < 3 else "#56635f")
    return L.im

# ---- zZz: one small Z rises from the cat's head each breath, 1 px per 2 steps, fading in its last third
ZG = ["####", "..#.", ".#..", "####"]
def zzz_layer(t):
    L = I.Layer("zzz"); k = t % 12; x0, y0 = 98 - k // 4, 45 - k // 2
    col = "#56635f" if k < 8 else "#414b50"
    for j, row in enumerate(ZG):
        for i, c in enumerate(row):
            if c == "#": L.dot(x0 + i, y0 + j, col)
    return L.im

ANIM = {"cat": None, "string-lights": lights_layer}
OVER = [("leds", leds_layer), ("screen-side", side_layer), ("cursor", cursor_layer), ("steam", steam_layer), ("zzz", zzz_layer)]

os.makedirs("anim", exist_ok=True)
timeline, frames = [], [Image.new("RGBA", (W, H)) for _ in range(STEPS)]
def save_frames(name, make):
    os.makedirs(f"anim/{name}", exist_ok=True); paths = []
    for t in range(STEPS):
        im = make(t); p = f"anim/{name}/f{t:02d}.png"; im.save(p); paths.append(p)
        frames[t].alpha_composite(im)
    timeline.append({"name": name, "frames": paths})

for o in order:
    n = o["name"]
    if n == "cat":
        save_frames("cat", lambda t: (lambda f: (f.alpha_composite(cat(t), (o["x"], o["y"])), f)[1])(Image.new("RGBA", (W, H))))
    elif n in ANIM:
        save_frames(n, ANIM[n])
    else:
        for f in frames: f.alpha_composite(*spr[n])
        timeline.append({"name": n, "static": f"items/{n}.png", "x": o["x"], "y": o["y"]})
for n, make in OVER: save_frames(n, make)
json.dump(timeline, open("anim/timeline.json", "w"), indent=1)

# ---- the site's files: the still scene (step 0), one overlay sheet (only what differs from step 0), the geometry
OUT = "../room"
os.makedirs(OUT, exist_ok=True)
for old in ("cat-sheet.png", "scene-generated.png"):
    if os.path.exists(f"{OUT}/{old}"): os.remove(f"{OUT}/{old}")
scene = frames[0].copy(); scene.save(f"{OUT}/scene.png", optimize=True)
sheet = Image.new("RGBA", (W * STEPS, H)); B = scene.load()
for t, f in enumerate(frames):
    o = Image.new("RGBA", (W, H)); op, fp = o.load(), f.load()
    for y in range(H):
        for x in range(W):
            if fp[x, y] != B[x, y]: op[x, y] = fp[x, y]
    sheet.paste(o, (t * W, 0))
sheet.save(f"{OUT}/loop.png", optimize=True)
json.dump({"scene": {"w": W, "h": H}, "steps": STEPS, "stepMs": MS, "main": geom["main"], "side": geom["side"]},
          open(f"{OUT}/geom.json", "w"), indent=1)
# exactness: what the site draws (scene, then loop step t on top) must be the composed frame t, pixel for pixel
got_scene, got_sheet = Image.open(f"{OUT}/scene.png").convert("RGBA"), Image.open(f"{OUT}/loop.png").convert("RGBA")
for t, f in enumerate(frames):
    g = got_scene.copy(); g.alpha_composite(got_sheet.crop((t * W, 0, t * W + W, H)))
    if g.tobytes() != f.tobytes(): raise SystemExit(f"loop check FAILED at step {t}")
print(f"loop check: {STEPS}/{STEPS} exact")

big = [f.convert("RGB").resize((W * 4, H * 4), Image.NEAREST) for f in frames]
big[0].save("room-loop.gif", save_all=True, append_images=big[1:], duration=MS, loop=0)
for t in (0, 6): frames[t].save(f"anim/check-f{t:02d}.png")

# the Aseprite build: one layer per item, 24 frames of 250 ms, one "loop" tag
root = os.getcwd()
lua = ["local spr = Sprite(%d, %d, ColorMode.RGB)" % (W, H),
       "for i = 2, %d do spr:newEmptyFrame() end" % STEPS,
       "for _, fr in ipairs(spr.frames) do fr.duration = %g end" % (MS / 1000),
       "local first = spr.layers[1]"]
for L in timeline:
    lua.append('do local l = spr:newLayer(); l.name = "%s"' % L["name"])
    if "static" in L:
        lua.append('  local img = Image{ fromFile = "%s/%s" }' % (root, L["static"]))
        lua.append('  for f = 1, %d do spr:newCel(l, f, img, Point(%d, %d)) end' % (STEPS, L["x"], L["y"]))
    else:
        for t, p in enumerate(L["frames"]):
            lua.append('  spr:newCel(l, %d, Image{ fromFile = "%s/%s" }, Point(0, 0))' % (t + 1, root, p))
    lua.append("end")
lua += ["spr:deleteLayer(first)", 'local tag = spr:newTag(1, %d); tag.name = "loop"' % STEPS,
        'spr:saveAs("%s/room-anim.aseprite")' % root]
open("anim/build.lua", "w").write("\n".join(lua) + "\n")
print(len(timeline), "layers,", STEPS, "frames;", len(bulbs), "bulbs,", len([p for p in wave if LED_ON[p] in (h('#a7c080'), h('#dbbc7f'))]), "visible LEDs")
