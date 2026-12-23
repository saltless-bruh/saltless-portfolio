#!/usr/bin/env python3
# One scene per lab, by the same rules as covers.py. Run from this folder; writes ../../ops/labs/.
import math
from covers import *
from PIL import Image, ImageDraw

FONT.update({"%": "#.#..#.#.#..#.#", "$": ".####..#..####.", "?": "##...#.#.....#.", "<": "..#.#.#...#...#", "_": "............###", ">": "#...#...#.#.#..", ".": ".............#."})
def save(a, name): a.save(f"../labs/{name}")

def shell():   # a photo on a gallery wall, and what is under it
    a = scene((0, "#3d4a50"), (78, "#57442f"), (80, WOOD))
    _, d = a.layer()
    for x in range(0, 160, 16): d.line([x, 80, x - 8, 95], WOOD_D)
    d.polygon([(52, 0), (108, 0), (128, 78), (32, 78)], "#46545a")          # the lamp's light on the wall
    _, d = a.layer(); d.rectangle([66, 0, 94, 3], EDGE); d.rectangle([72, 4, 88, 5], YELLOW)
    _, d = a.layer(); d.rectangle([37, 13, 123, 69], INK); d.rectangle([35, 11, 121, 67], WOOD_L); d.rectangle([37, 13, 119, 65], WOOD_D); d.rectangle([39, 15, 117, 63], WHITE)
    _, d = a.layer()                                                         # the landscape
    d.rectangle([43, 19, 113, 59], "#8fb8c0"); disc(d, 97, 28, 5, YELLOW)
    d.polygon([(43, 48), (60, 27), (76, 46), (84, 38), (113, 56), (113, 59), (43, 59)], "#5a7c84"); d.polygon([(56, 32), (60, 27), (64, 32), (61, 34), (59, 32)], WHITE)
    d.polygon([(43, 52), (70, 48), (113, 56), (113, 59), (43, 59)], "#7f9a78")
    _, d = a.layer()                                                         # the corner, peeled
    d.polygon([(117, 28), (117, 63), (66, 63)], INK)
    text(d, 86, 56, "<?PHP", GREEN); text(d, 98, 49, "CMD", TEAL); d.rectangle([111, 49, 113, 53], GREEN)
    d.polygon([(117, 28), (66, 63), (80, 36), (86, 31)], S); d.polygon([(117, 28), (66, 63), (81, 40)], LT); d.line([(117, 28), (66, 63)], SH)
    _, d = a.layer(); d.rectangle([68, 71, 90, 77], YELLOW); mid(d, 79, 72, ".JPG", INK)
    save(a, "web-shell-named-jpg")

def coupon():   # the jacket, and one coupon used many times
    a = scene((0, "#45404d"), (74, WOOD_L), (76, WOOD), (91, WOOD_D))
    _, d = a.layer()
    for x in range(8, 160, 14): d.line([x, 0, x, 73], "#4c4755")
    _, d = a.layer(); d.rectangle([4, 9, 72, 10], S); d.rectangle([4, 11, 72, 11], SH); d.line([38, 11, 38, 15], LT); d.line([38, 15, 24, 21], LT); d.line([38, 15, 52, 21], LT)
    _, d = a.layer()                                                         # leather
    L, LL, LD = "#5a4438", "#7a5d4b", "#3e2f27"
    d.polygon([(24, 20), (32, 18), (38, 26), (44, 18), (52, 20), (54, 66), (22, 66)], L)
    d.polygon([(24, 20), (14, 28), (10, 58), (17, 60), (23, 38)], L); d.polygon([(52, 20), (62, 28), (66, 58), (59, 60), (53, 38)], LD)
    d.polygon([(32, 18), (38, 26), (34, 36), (27, 24)], LL); d.polygon([(44, 18), (38, 26), (42, 36), (49, 24)], LL)
    d.line([38, 27, 38, 65], YELLOW); d.line([14, 29, 11, 56], LL); d.rectangle([22, 63, 54, 66], LD); d.line([26, 50, 33, 47], LD); d.line([43, 47, 50, 50], LD)
    _, d = a.layer(); d.line([56, 40, 62, 46], LT); d.rectangle([58, 46, 80, 54], WHITE); text(d, 60, 48, "$1337", RED)
    for i in range(16):                                                      # sixteen, counted from the cart's total
        t = math.radians(-64 + i * 8.2); cx, cy = 118 + math.sin(t) * 28, 84 - math.cos(t) * 46
        im = Image.new("RGBA", (15, 27)); g = ImageDraw.Draw(im)
        g.rectangle([0, 0, 14, 26], "#4f7a4a"); g.rectangle([1, 1, 13, 25], GREEN if i % 2 else "#b9cf95"); g.rectangle([3, 16, 11, 16], "#6d8f5e"); g.rectangle([3, 19, 9, 19], "#6d8f5e")
        g.rectangle([4, 5, 10, 11], "#4f7a4a"); g.rectangle([6, 7, 8, 9], "#dce6bd")
        r = im.rotate(-math.degrees(t), resample=Image.NEAREST, expand=True); l, _ = a.layer(); l.alpha_composite(r, (int(cx - r.width / 2), int(cy - r.height / 2)))
    _, d = a.layer(); d.rectangle([96, 74, 140, 90], INK); d.rectangle([97, 74, 139, 89], PANEL); d.rectangle([99, 78, 137, 86], "#1b2a22"); mid(d, 118, 80, "$37.62", GREEN)
    _, d = a.layer(); d.rectangle([108, 62, 128, 73], INK); d.rectangle([108, 61, 127, 72], WHITE); mid(d, 118, 64, "20%", RED)
    save(a, "one-coupon-many-times")

def errors():   # one bit at a time
    a = scene((0, "#2b363c"), (82, "#34454d"))
    _, d = a.layer(); d.rectangle([14, 6, 147, 84], INK); d.rectangle([12, 4, 145, 82], EDGE); d.rectangle([14, 6, 143, 80], "#3b4d55")
    for x, y in ((17, 9), (140, 9), (17, 77), (140, 77)): d.point([(x, y), (x + 1, y)], SH)
    _, d = a.layer()                                                         # the lamp that says yes
    for r, col in ((21, "#4a4148"), (18, "#6b474c")): disc(d, 48, 31, r, col)
    disc(d, 48, 31, 15, INK); disc(d, 48, 31, 13, RED); d.arc([38, 21, 58, 41], 190, 260, WHITE); big(d, 37, 27, "500", INK)
    _, d = a.layer(); disc(d, 110, 31, 15, INK); disc(d, 110, 31, 13, "#4a5d4a"); big(d, 99, 27, "200", "#2f3d33")
    _, d = a.layer(); mid(d, 48, 52, "YES", RED); mid(d, 110, 52, "NO", DIM)
    _, d = a.layer()                                                         # twenty boxes, one letter known
    for i in range(20):
        x = 19 + i * 6; d.rectangle([x, 63, x + 4, 71], INK if i else YELLOW); text(d, x + 1, 65, "F" if i == 0 else "", INK)
        if i: d.point((x + 2, 69), DIM)
    _, d = a.layer(); d.line([(14, 90), (60, 90), (64, 86), (68, 94), (72, 90), (145, 90)], TEAL)
    save(a, "password-from-error-pages")

def cookie():   # the key is baked in
    a = scene((0, "#4a4a42"), (62, WOOD_L), (64, WOOD), (90, WOOD_D))
    _, d = a.layer()
    for x in range(0, 160, 16):
        for y in range(0, 62, 16): d.rectangle([x, y, x + 14, y + 14], "#52534a")
    _, d = a.layer(); d.ellipse([28, 66, 132, 92], "#57442f"); d.ellipse([28, 62, 132, 88], S); d.ellipse([34, 64, 126, 84], LT)
    _, d = a.layer(); C, CL, CD = "#c79a62", "#dcb47c", "#966c41"
    disc(d, 78, 44, 36, CD); disc(d, 78, 42, 36, C); d.arc([44, 8, 112, 76], 180, 280, CL); d.arc([45, 9, 111, 75], 185, 275, CL)
    for x, y in ((56, 28), (70, 16), (92, 20), (52, 50), (66, 66), (90, 66), (102, 54), (78, 72)): d.rectangle([x, y, x + 5, y + 4], "#4a3428"); d.point([(x, y), (x + 1, y)], "#6e5040")
    for x, y in ((62, 40), (84, 14), (98, 42), (74, 60), (48, 40), (84, 74), (62, 22)): d.point([(x, y), (x + 1, y)], CD)
    im, d = a.layer()                                                        # the bite shows the inside
    m = Image.new("L", a.size); g = ImageDraw.Draw(m)
    for x, y, r in ((112, 14, 13), (116, 30, 11), (98, 6, 9)): g.ellipse([x - r, y - r, x + r, y + r], 255)
    for l in a.layers[3:4]: l.putalpha(Image.composite(Image.new("L", a.size), l.split()[3], m))
    _, d = a.layer(); d.rectangle([60, 36, 93, 46], CD); key(d, 61, 37, YELLOW, "#4a3428", 22); d.line([62, 37, 67, 37], WHITE); d.line([70, 40, 90, 40], WHITE)
    _, d = a.layer()
    for x, y in ((120, 72), (126, 76), (114, 78), (136, 70), (22, 84)): d.rectangle([x, y, x + 2, y + 1], C); d.point((x, y), CL)
    save(a, "cookie-that-holds-a-password")

def badge():   # the photo is mine, the label is not
    a = scene((0, "#34464e"))
    _, d = a.layer()
    for y in range(0, 96, 12): d.line([0, y, 159, y], "#3a4d56")
    _, d = a.layer(); d.polygon([(48, 0), (56, 0), (82, 17), (78, 20)], "#4f7f86"); d.polygon([(112, 0), (104, 0), (78, 17), (82, 20)], BLUE); d.rectangle([76, 16, 84, 23], S); d.rectangle([78, 18, 82, 21], SH)
    _, d = a.layer(); d.rectangle([37, 24, 127, 90], "#243038"); d.rectangle([34, 22, 124, 88], S); d.rectangle([35, 23, 123, 87], WHITE); d.rectangle([35, 23, 123, 33], TEAL); d.rectangle([73, 26, 87, 28], "#34464e"); text(d, 39, 26, "BLOG", INK)
    _, d = a.layer()                                                         # me
    d.rectangle([40, 39, 66, 71], "#8fb8c0"); d.polygon([(42, 71), (45, 61), (61, 61), (64, 71)], "#5d7f5a"); d.rectangle([47, 45, 59, 60], "#d9b28c"); d.rectangle([46, 42, 60, 47], "#4a3428"); d.rectangle([46, 46, 47, 52], "#4a3428")
    d.point([(50, 52), (56, 52)], INK); d.line([51, 57, 55, 57], "#a86f5c")
    _, d = a.layer(); text(d, 72, 40, "NAME", SH); text(d, 72, 48, "WIENER", INK); text(d, 72, 58, "EMAIL", SH)
    im = Image.new("RGBA", (50, 15)); g = ImageDraw.Draw(im); g.rectangle([0, 1, 49, 14], ORANGE); g.rectangle([1, 2, 48, 13], YELLOW); text(g, 14, 5, "CARLOS", INK)
    l, _ = a.layer()                                                         # crooked in two whole steps, so the letters stay sharp
    for x0, x1, dy in ((0, 13, 1), (13, 37, 0), (37, 50, -1)): l.alpha_composite(im.crop((x0, 0, x1, 15)), (70 + x0, 65 + dy))
    _, d = a.layer(); d.rectangle([68, 71, 73, 75], S); d.rectangle([117, 69, 122, 73], S)
    _, d = a.layer()
    for i, w in enumerate((1, 2, 1, 1, 3, 1, 2)): d.rectangle([40 + i * 4, 76, 39 + i * 4 + w, 83], INK)
    save(a, "login-by-changing-an-email")

def cabinet():   # the shelf is clean; the drawer remembers
    a = scene((0, "#2f3b41"), (80, "#3b4d55"), (82, "#34454d"))
    _, d = a.layer(); d.rectangle([92, 46, 150, 49], WOOD_L); d.rectangle([92, 50, 150, 51], WOOD_D); d.rectangle([98, 52, 100, 57], WOOD_D); d.rectangle([142, 52, 144, 57], WOOD_D)
    d.rectangle([96, 30, 104, 45], "#4f7f86"); d.rectangle([105, 33, 111, 45], "#7a4a4d"); d.rectangle([140, 31, 147, 45], "#5d7f5a")
    for x in range(114, 138, 4): d.line([x, 45, x + 1, 45], YELLOW); d.line([x, 29, x + 1, 29], YELLOW)
    for y in range(30, 45, 4): d.line([114, y, 114, y + 1], YELLOW); d.line([137, y, 137, y + 1], YELLOW)
    _, d = a.layer(); d.rectangle([107, 58, 135, 66], WHITE); mid(d, 121, 60, "CONFIG", INK)
    _, d = a.layer(); d.rectangle([22, 6, 74, 84], INK); d.rectangle([20, 4, 72, 82], SH); d.rectangle([20, 4, 72, 5], S)
    for y in (8, 58): d.rectangle([23, y, 69, y + 20], INK); d.rectangle([23, y, 68, y + 19], EDGE); d.rectangle([38, y + 12, 53, y + 14], S); d.rectangle([37, y + 4, 54, y + 9], WHITE)
    text(d, 40, 9 + 3, ".GIT", INK); mid(d, 46, 63, "OLD", INK)
    _, d = a.layer()                                                         # the open drawer
    d.rectangle([23, 31, 69, 54], INK); d.polygon([(23, 33), (69, 33), (78, 44), (14, 44)], "#1b2226")
    for i, x in enumerate(range(26, 66, 7)): d.polygon([(x - 2, 32), (x + 8, 32), (x + 9, 42), (x - 4, 42)], (LT, WOOD_L)[i % 2]); d.rectangle([x, 30, x + 4, 31], (LT, WOOD_L)[i % 2])
    _, d = a.layer(); key(d, 28, 22, YELLOW, "#8a6f3f", 20); d.line([29, 22, 34, 22], WHITE)
    _, d = a.layer(); d.rectangle([14, 44, 80, 68], INK); d.rectangle([13, 43, 78, 66], S); d.rectangle([14, 44, 78, 66], EDGE); d.rectangle([36, 57, 56, 60], S); d.rectangle([29, 47, 63, 54], WHITE); mid(d, 46, 49, "COMMIT 1", INK)
    save(a, "deleted-but-not-gone")

def lens(a, x, y, r, back, tilt=1):   # a magnifying glass; what it shows is drawn over it by the caller
    _, d = a.layer()
    for k in range(-2, 3): d.line([x + tilt * (r * 7 // 10) + k, y + r * 7 // 10, x + tilt * (r * 7 // 10 + 17) + k, y + r * 7 // 10 + 17], WOOD if k < 1 else WOOD_L)
    disc(d, x, y, r + 2, INK); disc(d, x, y, r + 1, S); disc(d, x, y, r - 1, back)
    d.arc([x - r + 3, y - r + 3, x + r - 3, y + r - 3], 225, 262, WHITE)

def floppy():   # a letter comes out of the space the disk calls empty
    a = scene((0, "#3b4a44"), (70, WOOD_L), (72, WOOD), (92, WOOD_D))
    _, d = a.layer()
    for y in range(6, 70, 8): d.line([0, y, 159, y], "#405049")
    for x, y in ((8, 78), (40, 84), (120, 80), (138, 88), (64, 90)): d.line([x, y, x + 14, y], WOOD_D)
    _, d = a.layer(); d.rectangle([34, 14, 102, 84], "#2c3830")                                    # shadow
    _, d = a.layer()                                                                               # the disk
    d.polygon([(30, 10), (92, 10), (98, 16), (98, 80), (30, 80)], INK); d.polygon([(31, 11), (91, 11), (97, 17), (97, 79), (31, 79)], "#38434a")
    d.line([(31, 79), (31, 11), (91, 11)], EDGE); d.rectangle([34, 74, 37, 77], INK)
    d.rectangle([46, 11, 82, 29], S); d.rectangle([46, 28, 82, 29], SH); d.rectangle([69, 14, 76, 26], "#38434a"); d.line([47, 11, 81, 11], WHITE)
    _, d = a.layer()                                                                               # its label: two files, then nothing
    d.rectangle([37, 36, 91, 79], LT); d.rectangle([37, 36, 91, 38], RED)
    text(d, 41, 42, "CLIENT.MDB", INK); text(d, 41, 50, "INCOME.XLS", INK)
    for x in range(41, 88, 4): d.rectangle([x, 58, x + 1, 58], SH); d.rectangle([x, 74, x + 1, 74], SH)
    for y in range(58, 75, 4): d.rectangle([41, y, 41, y + 1], SH); d.rectangle([87, y, 87, y + 1], SH)
    _, d = a.layer()                                                                               # the letter, rising
    d.polygon([(66, 66), (112, 54), (119, 80), (73, 92)], "#2c3830"); d.polygon([(64, 62), (110, 50), (117, 76), (71, 88)], WHITE)
    d.line([(64, 62), (71, 88), (117, 76)], SH); d.line([(64, 62), (92, 71), (110, 50)], S); d.line([(65, 62), (92, 70), (109, 50)], LT)
    d.line([(71, 88), (86, 69)], LT); d.line([(117, 76), (97, 67)], LT); disc(d, 92, 71, 3, RED); d.point([(91, 70), (92, 70)], ORANGE)
    lens(a, 126, 30, 17, "#54655c")
    _, d = a.layer(); mid(d, 127, 24, "LETTER", YELLOW); mid(d, 127, 32, "FOUND", GREEN)
    save(a, "letters-in-empty-space")

def scanner():   # files on a belt, and the one that matches the rule
    a = scene((0, "#33424a"), (58, "#3d4e56"), (84, "#2b363c"))
    _, d = a.layer()
    for x in range(0, 160, 20): d.line([x, 0, x, 57], "#394a52")
    d.rectangle([6, 8, 48, 26], INK); d.rectangle([7, 9, 47, 25], PANEL); text(d, 10, 11, "68 65 6C", TEAL); text(d, 10, 18, "6C 6F * ", TEAL)
    d.rectangle([112, 8, 154, 26], INK); d.rectangle([113, 9, 153, 25], PANEL); mid(d, 133, 11, "RULES", DIM); mid(d, 133, 18, "8707441", YELLOW)
    _, d = a.layer()                                                                               # the belt
    d.rectangle([0, 72, 159, 83], INK); d.rectangle([0, 72, 159, 74], EDGE)
    for x in range(4, 160, 14): disc(d, x, 79, 3, EDGE); d.point((x, 79), INK)
    for x in (20, 134): d.rectangle([x, 84, x + 6, 95], EDGE); d.rectangle([x, 84, x + 1, 95], S)
    _, d = a.layer()                                                                               # the light under the scanner
    d.polygon([(66, 34), (94, 34), (100, 71), (60, 71)], "#6e4a4c"); d.polygon([(72, 34), (88, 34), (92, 71), (68, 71)], "#85575a")
    def page(x, col, line, y=48):
        _, d = a.layer(); d.polygon([(x, y), (x + 13, y), (x + 19, y + 6), (x + 19, 71), (x, 71)], col); d.polygon([(x + 13, y), (x + 13, y + 6), (x + 19, y + 6)], line)
        for k, w in enumerate((8, 13, 11, 13)): d.line([x + 3, y + 7 + k * 4, x + 3 + w - (3 if k == 0 else 0), y + 7 + k * 4], line)
        d.line([x + 19, y + 6, x + 19, 71], line)
        return d
    page(8, WHITE, S); page(34, LT, SH); page(108, WHITE, S); page(134, LT, SH)
    d = page(70, RED, "#8c4a4c", 44); d.rectangle([72, 55, 88, 67], INK); text(d, 75, 56, "HEL", YELLOW); text(d, 75, 62, "LO*", YELLOW)
    _, d = a.layer()                                                                               # the scanner head
    d.rectangle([54, 6, 106, 33], INK); d.rectangle([55, 7, 105, 32], S); d.rectangle([55, 7, 105, 8], WHITE); d.rectangle([55, 29, 105, 32], SH)
    d.rectangle([60, 12, 100, 24], INK); mid(d, 80, 16, "FOUND 1", RED); d.rectangle([66, 32, 94, 34], RED); d.rectangle([70, 33, 90, 33], ORANGE)
    d.rectangle([76, 0, 84, 5], EDGE)
    for x in (17, 43, 117, 143): d.line([(x - 3, 38), (x - 1, 40), (x + 3, 36)], GREEN); d.line([(x - 3, 39), (x - 1, 41), (x + 3, 37)], GREEN)
    save(a, "my-own-virus-signature")

def jar():   # sealed, and read from outside
    a = scene((0, "#45403f"), (66, WOOD_L), (68, WOOD), (90, WOOD_D))
    _, d = a.layer()
    d.rectangle([0, 14, 159, 16], WOOD_D); d.rectangle([0, 12, 159, 13], WOOD)                      # a shelf of reports behind
    for x, w, h, c in ((92, 6, 11, "#5b6b6a"), (99, 5, 9, "#6d5a4a"), (105, 7, 12, "#54655c"), (113, 4, 8, "#7a6a55"), (140, 6, 10, "#5b6b6a"), (147, 5, 12, "#6d5a4a")): d.rectangle([x, 12 - h, x + w - 1, 11], c)
    _, d = a.layer(); d.ellipse([14, 76, 78, 88], WOOD_D)
    _, d = a.layer()                                                                               # the glass
    d.rectangle([16, 22, 72, 80], "#7f9b98"); d.rectangle([18, 24, 70, 78], "#56696a"); d.rectangle([18, 70, 70, 78], "#4b5c5e")
    for x, y in ((16, 22), (72, 22), (16, 80), (72, 80)): d.point((x, y), "#45403f" if y == 22 else WOOD)
    _, d = a.layer(); d.rectangle([14, 12, 74, 21], INK); d.rectangle([15, 13, 73, 20], ORANGE); d.rectangle([15, 13, 73, 14], YELLOW)
    for x in range(18, 73, 5): d.line([x, 15, x, 20], "#b06f58")
    _, d = a.layer()                                                                               # the bug
    for y, k in ((44, -5), (52, 0), (60, 5)):
        d.line([(34, y), (27, y + k), (24, y + k + 4)], INK); d.line([(54, y), (61, y + k), (64, y + k + 4)], INK)
    d.line([(41, 34), (37, 28)], INK); d.line([(47, 34), (51, 28)], INK); d.point([(36, 27), (52, 27)], RED)
    d.ellipse([32, 38, 56, 68], INK); d.ellipse([33, 39, 55, 67], "#a85a5c"); d.ellipse([35, 41, 48, 58], RED); d.line([44, 40, 44, 67], INK)
    d.ellipse([37, 32, 51, 42], INK); d.point([(41, 36), (47, 36)], YELLOW)
    for x, y in ((37, 48), (49, 48), (38, 57), (49, 58)): d.rectangle([x, y, x + 2, y + 2], INK)
    _, d = a.layer(); d.rectangle([20, 26, 21, 62], "#a9c4be"); d.rectangle([20, 65, 21, 67], "#a9c4be"); d.line([67, 28, 67, 50], "#6f8886")
    _, d = a.layer(); d.rectangle([29, 71, 59, 79], WHITE); mid(d, 44, 73, "DLL", RED)
    _, d = a.layer(); d.polygon([(84, 72), (150, 72), (154, 88), (80, 88)], WOOD_D); d.polygon([(84, 70), (150, 70), (154, 86), (80, 86)], LT)   # the notes
    text(d, 90, 74, "FIND  COPY", SH); text(d, 88, 80, "SEND  RECV", SH)
    lens(a, 116, 42, 24, "#2b363c")
    _, d = a.layer(); big(d, 98, 33, "KERNE"[:5], TEXT); big(d, 104, 43, "1", YELLOW); big(d, 112, 43, "32", TEXT); d.rectangle([103, 55, 110, 56], RED)
    save(a, "malware-read-not-run")

for f in (shell, coupon, errors, cookie, badge, cabinet, floppy, scanner, jar): f()
