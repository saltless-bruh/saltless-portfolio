#!/usr/bin/env python3
# Stacks items/*.png in the order of items/items.json. Writes:
#   scene-composed.png   the scene, 1x (with the cat, frame 0)
#   preview-items-4x.png the scene at 4x, for review
#   items-sheet.png      every sprite on its own, 4x, labelled, for review
from PIL import Image, ImageDraw
import json

order = json.load(open("items/items.json"))
scene = Image.new("RGBA", (192, 160))
for o in order:
    scene.alpha_composite(Image.open(f"items/{o['name']}.png").convert("RGBA"), (o["x"], o["y"]))
scene.save("scene-composed.png")
scene.resize((192 * 4, 160 * 4), Image.NEAREST).save("preview-items-4x.png")

Z, PAD, COLS = 4, 10, 6
cells = [o for o in order if o["name"] != "shell"]
cw = max(o["w"] for o in cells) * Z + PAD; ch = max(o["h"] for o in cells) * Z + PAD + 14
rows = (len(cells) + COLS - 1) // COLS
sheet = Image.new("RGB", (COLS * cw + PAD, rows * ch + PAD), (24, 28, 30)); d = ImageDraw.Draw(sheet)
for i, o in enumerate(cells):
    x, y = PAD + (i % COLS) * cw, PAD + (i // COLS) * ch
    spr = Image.open(f"items/{o['name']}.png").convert("RGBA")
    bg = Image.new("RGBA", spr.size, (98, 104, 108, 255)); bg.alpha_composite(spr)   # flat grey shows the silhouette
    sheet.paste(bg.resize((spr.width * Z, spr.height * Z), Image.NEAREST), (x, y + 14))
    d.text((x, y), f"{i + 1}. {o['name']}", fill=(211, 198, 170))
sheet.save("items-sheet.png")
print("composed", len(order), "layers")
