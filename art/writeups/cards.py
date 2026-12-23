#!/usr/bin/env python3
# The picture a shared link to one writeup or lab shows: its own cover at 8x, cut to 1200x630, with
# its title and the wordmark on the ground at the foot. Run after covers.py and labs.py, from this
# folder:  python3 cards.py
# Each card carries its title and its cover's hash, and test/share.test.ts compares them: a card that
# was not redrawn after a change fails the tests.
import hashlib, json, re, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, PngImagePlugin

W, H, PX, FOOT = 1200, 630, 8, 86
INK, TEXT = "#1e2326", "#e6dcc0"
RAMP = ["#eef6dc", "#dbe8b8", "#c5d99a", "#a7c080", "#8aa868"]   # the wordmark, as on card.png
TOP = {"login-by-changing-an-email": 14, "letters-in-empty-space": 11, "malware-read-not-run": 12, "web-shell-named-jpg": 10,   # first art
       "never-ending-crypto": 14, "nsucrypto-looking-glass": 0, "nsucrypto-six-seven": 13, "the-star-outside-the-crop": 9,       # row shown,
       "very-loveable": 1, "nsucrypto-cryptanalysis-of-rsa": 12, "nsucrypto-secret-coding": 9, "old-calculator": 5}              # where not 6
OPS, OUT = Path("../../ops"), Path("../cards")
handle = json.load(open("../../content.json"))["handle"]
mark = json.loads(subprocess.run(["node", "--input-type=module", "-e",
    f"import {{ bannerArt }} from '../../src/banner.ts'; console.log(JSON.stringify(bannerArt({json.dumps(handle)})))"],
    capture_output=True, text=True, check=True).stdout)

def card(cover, title, top):
    art = Image.open(cover).convert("RGB")
    w, h = W // PX, -(-H // PX)
    x = (art.width - w) // 2
    im = art.crop((x, top, x + w, top + h)).resize((w * PX, h * PX), Image.NEAREST).crop((0, 0, W, H))
    d = ImageDraw.Draw(im)
    d.rectangle([0, H - FOOT, W, H], INK)
    S = 5; mw = max(map(len, mark)) * S; mx, my = W - 40 - mw, H - FOOT // 2 - 5 * S
    for r, row in enumerate(mark):
        for i, ch in enumerate(row):
            for j, on in ((2 * r, ch in "█▀"), (2 * r + 1, ch in "█▄")):
                if on: d.rectangle([mx + i * S, my + j * S, mx + (i + 1) * S - 1, my + (j + 1) * S - 1], RAMP[j // 2])
    size = 44
    while (font := ImageFont.truetype("../../vendor/JetBrainsMono-Bold.ttf", size)).getlength(title) > mx - 40 - 40: size -= 2
    d.text((40, H - FOOT // 2), title, font=font, fill=TEXT, anchor="lm")
    return im, size

for cover in sorted(OPS.glob("*/*.px.png")):
    doc = cover.with_name(cover.name.replace(".px.png", ".md"))
    if not doc.exists(): continue                               # a picture inside a writeup, not its cover
    title = re.search(r"^# (.+)$", doc.read_text(), re.M)[1]
    slug = f"{doc.parent.name}/{doc.stem}"
    im, size = card(cover, title, TOP.get(doc.stem, 6))
    info = PngImagePlugin.PngInfo()
    info.add_text("Title", title); info.add_text("Cover", hashlib.sha256(cover.read_bytes()).hexdigest())
    path = OUT / f"{slug}.png"; path.parent.mkdir(parents=True, exist_ok=True)
    im.quantize(256, dither=Image.Dither.NONE).save(path, optimize=True, pnginfo=info)
    print(f"{path.stat().st_size:6} {size} {slug}: {title}")
