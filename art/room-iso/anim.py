#!/usr/bin/env python3
# The room's one loop: 24 steps of 250 ms (6 s). Every moving part steps on that same beat, and each is
# slow and regular (breath, a travelling dim, a scroll), so the room breathes as one; nothing flashes at random.
#   anim/<layer>/fNN.png  full-size frames of each animated layer      anim/timeline.json  the layer stack
#   room-loop.gif         4x preview                                    anim/build.lua      -> room-anim.aseprite
# Run after items.py:  python3 anim.py && aseprite -b --script anim/build.lua
from PIL import Image, ImageDraw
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
# ---- the wake: as the camera flies into the main screen, its lines go out from the top, then the screen
# steps (two hard steps, no fade) to the shell's own background, so the cut to the shell shows no jump.
# Frame 0 is empty (the live loop shows through); the last frame is the terminal colour on every screen pixel.
TERM, MID = "#272e33", "#23292d"          # TERM is the site's dark --bg (src/tokens.ts); the site's test pins it
WAKE_MS = 80
WAKE_STEPS = 5
def hexrgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def wake_frames(base, g, which):
    bp = base.load(); BGc = hexrgb("#1e2326")
    # the screen's pixels exactly as items.py draws them (its polygon, same projection, same fill)
    x0w, x1w, yw, z0w, z1w = I.SCREEN_WORLD[which]
    drawn = Image.new("1", (W, H)); ImageDraw.Draw(drawn).polygon([I.P(x0w, yw, z0w), I.P(x1w, yw, z0w), I.P(x1w, yw, z1w), I.P(x0w, yw, z1w)], fill=1)
    dp = drawn.load()
    # a pixel is ON the screen when its centre is inside the parallelogram (the bezel's column is not)
    (x0, y0), (x1, y1), hh = g["tl"], g["tr"], g["bl"][1] - g["tl"][1]
    def on(x, y):
        cx, cy = x + .5, y + .5
        if not (x0 <= cx <= x1): return False
        top = y0 + (cx - x0) * (y1 - y0) / (x1 - x0)
        return top <= cy <= top + hh
    CURSOR = hexrgb("#d3c6aa")
    lit = {(x, y) for y in range(H) for x in range(W) if on(x, y) and bp[x, y][:3] != BGc and bp[x, y][3]}
    cols = {bp[xy][:3] for xy in lit} | {BGc}
    screen = [(x, y) for y in range(H) for x in range(W) if dp[x, y]]
    covered = [xy for xy in screen if bp[xy][:3] not in cols | {CURSOR}]
    if covered: raise SystemExit(f"wake check FAILED ({which}): {len(covered)} screen pixels are covered by something in front")
    xs, ys = [x for x, _ in screen], [y for _, y in screen]
    box = (min(xs), min(ys), max(xs) + 1, max(ys) + 1)
    line_row = lambda x, y: round(y - g["tl"][1] - (x - g["tl"][0]) / 2)
    rows = sorted({line_row(*xy) for xy in lit if bp[xy][:3] != CURSOR})
    row = lambda x, y: rows[-1] if bp[x, y][:3] == CURSOR else line_row(x, y)   # the cursor goes with the last line
    def paint(gone, col=None):
        im = Image.new("RGBA", (box[2] - box[0], box[3] - box[1])); q = im.load()
        for (x, y) in screen:
            c = hexrgb(col) if col else (BGc if (x, y) not in lit or row(x, y) in rows[:gone] else bp[x, y][:3])
            q[x - box[0], y - box[1]] = c + (255,)
        return im
    # the lines go out top first in WAKE_STEPS steps, whatever the screen's line count, so both screens keep one beat
    groups = [rows[round(i * len(rows) / WAKE_STEPS):round((i + 1) * len(rows) / WAKE_STEPS)] for i in range(WAKE_STEPS)]
    frames = [Image.new("RGBA", (box[2] - box[0], box[3] - box[1]))]      # 0: nothing, the loop shows
    frames += [paint(sum(len(gr) for gr in groups[:k + 1])) for k in range(WAKE_STEPS)]
    frames += [paint(0, MID), paint(0, TERM)]                              # two steps to the terminal
    return box, frames
wake = {}
if os.path.exists(f"{OUT}/wake.png"): os.remove(f"{OUT}/wake.png")
for which in ("main", "side"):
    wbox, wframes = wake_frames(frames[0], geom[which], which)
    ww, wh = wbox[2] - wbox[0], wbox[3] - wbox[1]
    wsheet = Image.new("RGBA", (ww * len(wframes), wh))
    for k, f in enumerate(wframes): wsheet.paste(f, (k * ww, 0))
    wsheet.save(f"{OUT}/wake-{which}.png", optimize=True)
    got = Image.open(f"{OUT}/wake-{which}.png").convert("RGBA")
    last, first = got.crop(((len(wframes) - 1) * ww, 0, len(wframes) * ww, wh)), got.crop((0, 0, ww, wh))
    if any(px[3] and px[:3] != hexrgb(TERM) for px in last.getdata()) or first.getbbox():
        raise SystemExit(f"wake check FAILED ({which}): the last frame must be all terminal colour, the first empty")
    print(f"wake check ({which}): {len(wframes)} frames of {ww}x{wh}, ends on {TERM}")
    wake[which] = {"x": wbox[0], "y": wbox[1], "w": ww, "h": wh, "frames": len(wframes), "frameMs": WAKE_MS, "blank": WAKE_STEPS, "to": TERM}

# ---- the glow: a steady 2 px light around each monitor, the cue for where to click (the site shows it
# only while the room covers the window). It falls only on what is behind the monitor (wall, desk, rack),
# never on the monitors or on anything in front of them. Hard pixels: a brighter inner ring, a dimmer outer.
GLOW = [(131, 192, 146, 120), (131, 192, 146, 48)]       # inner, outer: the accent green at two strengths
meta = json.load(open("items/items.json")); names = [m["name"] for m in meta]
owner = [[-1] * W for _ in range(H)]
for k, m in enumerate(meta):
    im = Image.open(f"items/{m['name']}.png").convert("RGBA"); ip = im.load()
    for y in range(im.height):
        for x in range(im.width):
            if ip[x, y][3]: owner[m["y"] + y][m["x"] + x] = k
glow = Image.new("RGBA", (W, H)); gp = glow.load()
monitors = {names.index("monitor-main"), names.index("monitor-side")}
for mon in sorted(monitors):
    ring = {(x, y) for y in range(H) for x in range(W) if owner[y][x] == mon}
    for col in GLOW:
        grown = {(x + dx, y + dy) for x, y in ring for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))} - ring
        for (x, y) in grown:
            if 0 <= x < W and 0 <= y < H and owner[y][x] < mon and owner[y][x] not in monitors and not gp[x, y][3]:
                gp[x, y] = col
        ring |= grown
glow.save(f"{OUT}/glow.png", optimize=True)
lit = [px for px in glow.getdata() if px[3]]
if not lit or any(owner[y][x] in monitors for y in range(H) for x in range(W) if gp[x, y][3]):
    raise SystemExit("glow check FAILED: the light must exist and never fall on a monitor")
print(f"glow check: {len(lit)} lit pixels, none on a monitor")

json.dump({"scene": {"w": W, "h": H}, "steps": STEPS, "stepMs": MS, "main": geom["main"], "side": geom["side"],
           "wake": wake},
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

# ---- the favicon: the room's own sleeping cat (its 16x16 sprite, no redraw) on the terminal's colour,
# so it reads on a light tab strip and a dark one. Corners cut one pixel, the way the art rounds things.
# Hard pixels at every size: 16 is the sprite itself, 32 and 180 are whole-number nearest scales.
import io, struct
cat = Image.open("items/cat.png").convert("RGBA")
cat = cat.crop(cat.getbbox())
if cat.size != (16, 16): raise SystemExit(f"favicon check FAILED: the cat sprite is {cat.size}, not 16x16")
def tile(n):
    t = Image.new("RGBA", (n, n), TERM); d = ImageDraw.Draw(t); u = n // 16 if n < 160 else n // 18
    for x, y in ((0, 0), (n - u, 0), (0, n - u), (n - u, n - u)): d.rectangle([x, y, x + u - 1, y + u - 1], fill=(0, 0, 0, 0))
    return t
icons = {}
for n in (16, 32):
    t = tile(n); t.alpha_composite(cat.resize((n, n), Image.NEAREST)); icons[n] = t
touch = tile(180); touch.alpha_composite(cat.resize((160, 160), Image.NEAREST), (10, 10))
touch.convert("RGB").save(f"{OUT}/apple-touch-icon.png", optimize=True)   # iOS draws its own corners; no alpha
blobs = []
for n in (16, 32):
    b = io.BytesIO(); icons[n].save(b, "PNG", optimize=True); blobs.append((n, b.getvalue()))
head = struct.pack("<HHH", 0, 1, len(blobs)); off = 6 + 16 * len(blobs); dirs = b""
for n, data in blobs:
    dirs += struct.pack("<BBBBHHII", n, n, 0, 0, 1, 32, len(data), off); off += len(data)
open(f"{OUT}/favicon.ico", "wb").write(head + dirs + b"".join(d for _, d in blobs))
back = Image.open(f"{OUT}/favicon.ico").ico.getimage((16, 16))
if list(back.convert("RGBA").getdata()) != list(icons[16].getdata()): raise SystemExit("favicon check FAILED: the 16 px icon is not the sprite")
print("favicon check: 16/32 px from the 16x16 cat sprite, apple-touch 180 px")
