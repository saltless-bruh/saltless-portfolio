#!/usr/bin/env python3
# The picture a shared link shows: ../room/card.png, 1200x630, the size og:image previews expect.
#   the room with its lights off, cropped close at 8x; both monitors light it, and a small warm light finds the cat
# The words come from content.json, the wordmark from src/banner.ts and the screens from geom.json, so the
# card cannot disagree with the page. Run after anim.py, from this folder:  python3 card.py
from PIL import Image, ImageDraw, ImageFont
import json, math, subprocess

W, H, PX = 1200, 630, 8
X0, Y0, CW, CH = 42, 24, 150, 79            # the crop, in scene pixels: the cat, both screens, the sign
RAMP = ["#eef6dc", "#dbe8b8", "#c5d99a", "#a7c080", "#8aa868"]   # the wordmark: lit from above, hard cuts
INK, TEXT = "#0c1113", "#e6dcc0"
NIGHT = (.29, .34, .39)                     # what is left of each colour with the lights off
SCREEN, WARM = (.70, 1.0, .88), (1.0, .84, .60)
PANEL = (38, 78, 76)                        # a lit screen's own background
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]

h = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))
c = json.load(open("../../content.json"))
geom = json.load(open("../room/geom.json"))
quads = [[geom[k][p] for p in ("tl", "tr", "br", "bl")] for k in ("main", "side")]

def seg(p, a, b):
    vx, vy = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy)))
    return math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy)
def inside(p, q):
    s = [(b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) for a, b in zip(q, q[1:] + q[:1])]
    return all(v >= 0 for v in s)
def step(v, x, y, n=5):                     # light falls in hard steps, dithered where they meet
    return max(0, round((v + (BAYER[y % 4][x % 4] / 16 - .5) * .12) * n) / n)

room = Image.open("../room/scene.png").convert("RGB").crop((X0, Y0, X0 + CW, Y0 + CH))
px = room.load()
for y in range(CH):
    for x in range(CW):
        p, col = (x + X0 + .5, y + Y0 + .5), px[x, y]
        if any(inside(p, q) for q in quads):
            px[x, y] = PANEL if sum(col) < 150 else tuple(min(255, int(v * 1.25)) for v in col)
            continue
        light = [col[i] * NIGHT[i] for i in range(3)]
        # the same reach and the same strength from every screen, measured from its edge and not from one point
        glow, near = 0, 99
        for q in quads:
            d = min(seg(p, a, b) for a, b in zip(q, q[1:] + q[:1]))
            near = min(near, d)
            glow = 1 - (1 - glow) * (1 - .8 * max(0, 1 - d / 30))
        if near < 3.5: glow *= .45           # the frames face away from their own light, so they stand off the wall
        warm = max(0, 1 - math.hypot(p[0] - 106.5, (p[1] - 56) * 1.15) / 17)
        cat = warm > 0 and math.hypot(p[0] - 106.5, p[1] - 56) < 9
        soft = min(1, 125 / max(1, sum(col) / 3))   # pale things (the cat, the cup) must not burn out
        for v, tint, k in ((glow * (.3 if cat else 1), SCREEN, 1.2 * soft), (warm, WARM, .95 * (soft + 1) / 2)):
            v = step(v, x, y)
            for i in range(3): light[i] += col[i] * v * k * tint[i]
        if 128 <= p[0] <= 162 and 38 <= p[1] <= 64 and col[1] > 130 and col[1] > col[0]: light = [v * 1.25 for v in col]   # the neon sign
        px[x, y] = tuple(min(255, int(v)) for v in light)

card = room.resize((CW * PX, CH * PX), Image.NEAREST).crop((0, 1, W, H + 1))
d = ImageDraw.Draw(card)

rows = json.loads(subprocess.run(["node", "--input-type=module", "-e",
    f"import {{ bannerArt }} from '../../src/banner.ts'; console.log(JSON.stringify(bannerArt({json.dumps(c['handle'])})))"],
    capture_output=True, text=True, check=True).stdout)
S, x, y = 14, 56, 346
for dx, colour in ((8, lambda j: INK), (0, lambda j: RAMP[j // 2])):
    for r, row in enumerate(rows):
        for i, ch in enumerate(row):
            for j, on in ((2 * r, ch in "█▀"), (2 * r + 1, ch in "█▄")):
                if on: d.rectangle((x + dx + i * S, y + dx + j * S, x + dx + (i + 1) * S - 1, y + dx + (j + 1) * S - 1), fill=colour(j))
font = ImageFont.truetype("../../vendor/JetBrainsMono-Bold.ttf", 34)
for o, colour in ((4, INK), (0, TEXT)): d.text((x + o, y + 168 + o), c["intro"]["title"], font=font, fill=colour)

card.quantize(256, dither=Image.Dither.NONE).save("../room/card.png", optimize=True); print("card", card.size)
