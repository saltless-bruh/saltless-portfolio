import sys
from PIL import Image, ImageDraw, ImageFont
src, x0, y0, x1, y1, out = sys.argv[1], *map(int, sys.argv[2:6]), sys.argv[6]
k = 12; im = Image.open(src).convert("RGB").crop((x0, y0, x1, y1)); w, h = im.size
c = Image.new("RGB", (w * k + 30, h * k + 20)); c.paste(im.resize((w * k, h * k), Image.NEAREST), (30, 20)); d = ImageDraw.Draw(c); f = ImageFont.load_default()
for i in range(w + 1):
    X = 30 + i * k; d.line([(X, 20), (X, 20 + h * k)], fill=(60, 60, 60) if (x0 + i) % 5 else (200, 60, 60))
    if (x0 + i) % 5 == 0 and i < w: d.text((X + 1, 4), str(x0 + i), fill=(255, 255, 255), font=f)
for j in range(h + 1):
    Y = 20 + j * k; d.line([(30, Y), (30 + w * k, Y)], fill=(60, 60, 60) if (y0 + j) % 5 else (200, 60, 60))
    if (y0 + j) % 5 == 0 and j < h: d.text((2, Y + 1), str(y0 + j), fill=(255, 255, 255), font=f)
c.save(out)
