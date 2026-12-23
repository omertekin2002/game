#!/usr/bin/env python3
"""Lay the painted map of Duskwick out on the land as it is (S-085).

Usage:
  bun tools/maps/geometry.mjs duskwick work/duskwick.json
  python3 -I tools/maps/duskwick.py raw/map_duskwick.png work/duskwick.json OUT.png

The painting (1254 px square) is a free picture of the isle: its lagoon is half as wide again as the real one and its houses stand
elsewhere, so a marker on it would stand in the sea. This takes the painting apart, its paper, water, washes and every little
painted thing, and lays those out in the land's own shape: 1 px = 0.4375 m, north up, the middle of the land in the middle.
"""
import base64
import json
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

RAW, GEO, OUT = sys.argv[1:4]
N = 2048                                 # drawn at twice the size
geo = json.load(open(GEO))
SIZE = geo["size"]
K = N / SIZE                             # px a metre
rng = np.random.default_rng(85)
pic = Image.open(RAW).convert("RGB")
A = np.asarray(pic).astype(np.float32)


def img(m):
    return Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8))


def arr(im):
    return np.asarray(im).astype(np.float32) / 255


def grow(m, k):
    return arr(img(m).filter(ImageFilter.MaxFilter(2 * k + 1)))


def shrink(m, k):
    return arr(img(m).filter(ImageFilter.MinFilter(2 * k + 1)))


def blur(m, r):
    return arr(img(m).filter(ImageFilter.GaussianBlur(r)))


def close(m, k):
    return shrink(grow(m, k), k) > 0.5


def px(x, z):
    return ((x + SIZE / 2) * K, (z + SIZE / 2) * K)


# ---------------------------------------------------------------- the painting's pieces
soft = np.asarray(pic.filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32)
r, g, b, light = soft[..., 0], soft[..., 1], soft[..., 2], soft.sum(2)
LIME = close((b < 74) & (g > 118) & (r > 112) & (r < 215) & (abs(r - g) < 34), 3)       # the palms' leaves
BUSH = grow(shrink(close((g > r + 14) & (b > 78) & (g > b + 4) & (light < 470), 2), 3), 3) > 0.5
CORAL = close((r > g + 60) & (g > b + 10) & (light > 330), 2)                           # the flowers, the fan
CREAM = close((r > 222) & (g > 178) & (b > 112), 5)                                     # the chimneys and their steam


def joined(m, x, y):
    """the part of mask m joined to its pixel nearest (x, y)"""
    ys, xs = np.nonzero(m)
    i = np.argmin((xs - x) ** 2 + (ys - y) ** 2)
    f = img(m).copy()
    ImageDraw.floodfill(f, (int(xs[i]), int(ys[i])), 128)
    return np.asarray(f) == 128


def whole(m):
    """a mask with its holes filled"""
    f = img(np.pad(m, 2)).copy()
    ImageDraw.floodfill(f, (0, 0), 128)
    return (np.asarray(f) != 128)[2:-2, 2:-2]


def piece(m, box=None):
    """the painting under mask m as a picture with a soft edge, cut to its size"""
    al = blur(m * 1.0, 0.8)
    im = Image.fromarray(np.dstack([A, al * 255]).astype(np.uint8), "RGBA")
    return im.crop(box or img(m).getbbox())


def plant(m, x, y, ink=3, fill=False):
    c = joined(m, x, y)
    return piece(grow(whole(c) if fill else c, ink) > 0.5)


def inked(box, dark, *ground):
    """a thing closed in by its ink line: what cannot be reached from the box's edge without crossing it (`dark`: how dark ink is) or
    through one of the ground's colours"""
    x0, y0, x1, y1 = box
    q = soft[y0:y1, x0:x1]
    free = q.sum(2) > dark
    for c in ground:
        free |= abs(q - np.array(c)).max(2) < 26
    p = np.pad(free, 1, constant_values=True)
    f = img(p).copy()
    ImageDraw.floodfill(f, (0, 0), 128)
    m = np.zeros(A.shape[:2])
    m[y0:y1, x0:x1] = (np.asarray(f) != 128)[1:-1, 1:-1]
    return piece(joined(grow(shrink(m, 2), 2) > 0.5, (x0 + x1) / 2, (y0 + y1) / 2))


palms = [plant(LIME, *p) for p in [(530, 215), (673, 240), (393, 350), (893, 355), (332, 530), (175, 635), (258, 805), (995, 535), (967, 770)]]
small = [plant(LIME, *p) for p in [(508, 435), (112, 680), (1045, 615), (1018, 880)]]
bushes = [plant(BUSH, *p, fill=True) for p in [(940, 280), (930, 185), (880, 995), (185, 860), (940, 280)]]
flowers = [plant(CORAL, *p, fill=True) for p in [(592, 287), (845, 250), (330, 425), (185, 552), (990, 658), (930, 934)]]
fan = plant(CORAL, 1078, 730)
tower = inked((972, 150, 1092, 282), 395)
houses = [inked(q, 380) for q in [(349, 835, 438, 933), (403, 931, 478, 1017), (764, 841, 852, 937), (719, 932, 796, 1017)]]
rocks = [inked(q, 380) for q in [(36, 532, 114, 620), (1156, 706, 1206, 776), (1112, 148, 1176, 212)]]
stacks = [plant(CREAM, *q, ink=4, fill=True) for q in [(222, 430), (258, 485)]]


# ---------------------------------------------------------------- the washes
def wash(*boxes):
    """swatches of the painting, each laid over the whole map (mirrored at its edges) and all of them mixed, as what they do to a plain colour"""
    q = np.mean([swatch(b) for b in boxes], 0)
    return 1 + (q - 1) * len(boxes) ** 0.5


def swatch(box, flat=30):
    x0, y0, x1, y1 = box
    q = A[y0:y1, x0:x1] / 255
    low = np.stack([blur(q[..., c], flat) for c in range(3)], 2)
    q = np.clip(q / np.maximum(low, 0.05), 0.75, 1.3)
    h, w = q.shape[:2]
    iy, ix = np.arange(N) % (2 * h), np.arange(N) % (2 * w)
    return q[np.where(iy < h, iy, 2 * h - 1 - iy)][:, np.where(ix < w, ix, 2 * w - 1 - ix)]


def field(name):
    return np.frombuffer(base64.b64decode(geo[name]), np.uint8).reshape(SIZE, SIZE)


def spread(m, r=1.0):
    """a field of the land's metres at the map's size, its steps rounded off"""
    im = img(m * 1.0).resize((N, N), Image.BICUBIC).filter(ImageFilter.GaussianBlur(r * K))
    return np.clip((arr(im) - 0.5) * 3 + 0.5, 0, 1)


def noise(cell, seed):
    v = np.random.default_rng(seed).random((N // cell + 3, N // cell + 3))
    return arr(img(v).resize((N + 2 * cell, N + 2 * cell), Image.BICUBIC))[cell:cell + N, cell:cell + N]


hexa = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
paper, water = wash((985, 1015, 1250, 1250), (6, 1070, 196, 1250), (6, 6, 330, 100)), wash((420, 612, 780, 820), (440, 660, 737, 829), (500, 560, 700, 789))
gx, gz = np.meshgrid((np.arange(N) + 0.5) / K - SIZE / 2, (np.arange(N) + 0.5) / K - SIZE / 2)
land = spread(field("land"), 0.8)
slot, cliff = field("slot"), spread(field("cliff"), 0.7)
S = {k: spread(np.isin(slot, v), 1.2) for k, v in dict(sand=[3], coral=[4], rock=[6]).items()}
n1, n2 = noise(150, 1), noise(60, 2)

out = hexa("#fcd598") * paper                                                            # the parchment sea
teal = np.clip(1.25 - np.hypot((gx + 8) / 82, (gz - 92) / 66), 0, 0.12) / 0.12           # the lagoon, and out through the mouth it fades away
teal = np.maximum(teal, np.clip((22 - abs(gx + 8)) / 7, 0, 1) * np.clip((gz - 120) / 10, 0, 1) * np.clip((196 - gz) / 34, 0, 1))
mix = lambda base, top, k: base * (1 - k[..., None]) + top * k[..., None]
out = mix(out, mix(hexa("#74b795") * water, hexa("#5fa890") * water, np.clip((1 - np.hypot((gx + 8) / 40, (gz - 92) / 30)) * 2, 0, 1)), teal)
green = mix(mix(hexa("#b5b553") * water, hexa("#c8bd5a") * water, np.clip(n1 * 2 - 0.7, 0, 1)), hexa("#94a94f") * water, np.clip(n2 * 2.2 - 1.1, 0, 1))
fringe = np.clip((0.985 - blur(land, 3.2 * K)) / 0.1, 0, 1)                              # a line of pale sand all round
ground = green
ground = mix(ground, hexa("#f4c8a8") * paper, S["coral"])
gold = np.clip(np.sin((gx * 0.342 + gz * 0.94 + 5 * n2 + 7 * n1) * 0.9) * 2 - 1.1, 0, 1) * 0.4                                    # black sand with gold in its ripples
ground = mix(ground, mix(hexa("#7d6764") * water, hexa("#c9985c") * water, gold), S["sand"])
ground = mix(ground, hexa("#8d7873") * water, S["rock"] * 0.9)
ground = mix(ground, hexa("#fbd79c") * paper, np.clip(fringe, 0, 1) * (1 - cliff))
ground = mix(ground, hexa("#6f5a58") * water, cliff)
out = mix(out, ground, land)


def lay(col, draw, soften=0.7):
    """one colour through a drawn mask"""
    global out
    m = Image.new("L", (N, N), 0)
    draw(ImageDraw.Draw(m))
    out = mix(out, hexa(col) * paper, arr(m.filter(ImageFilter.GaussianBlur(soften))))


def line(d, pts, w, fill=255):
    q = [px(*p) for p in pts]
    d.line(q, fill=fill, width=round(w * K), joint="curve")
    for x, y in (q[0], q[-1]):
        d.ellipse((x - w * K / 2, y - w * K / 2, x + w * K / 2, y + w * K / 2), fill=fill)


INK = "#6d4f45"
edge = np.clip(grow(land > 0.5, 3) - (land > 0.5), 0, 1)                                 # the coast's ink
out = mix(out, hexa(INK) * paper, blur(edge, 0.8) * 0.9)
for kind, x, z, rad in geo["pools"]:
    if kind == "hot":
        lay(INK, lambda d: d.ellipse([v for q in (px(x - rad - 1, z - rad - 1), px(x + rad + 1, z + rad + 1)) for v in q], fill=230))
        lay("#8fd2bd", lambda d: d.ellipse([v for q in (px(x - rad, z - rad), px(x + rad, z + rad)) for v in q], fill=255))
for id, p in geo["paths"].items():
    if id != "P5":
        lay("#a8744c", lambda d: line(d, p, 5.0, 170))
for id, p in geo["paths"].items():
    if id == "P5":                                                                       # the Old Shore Walk, half grown over: a dotted line
        for i in range(3, len(p) - 3, 9):
            lay("#f6dfae", lambda d: line(d, p[i:i + 4], 2.6, 235))
    else:
        lay("#f6dfae", lambda d: line(d, p, 3.4))

# ---------------------------------------------------------------- the things that stand on it
sheet = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).convert("RGBA")


def put(p, x, z, k, foot=0.5):
    """piece p, k px of the map for each of the painting's, its middle (foot 1: its foot) at (x, z)"""
    p = p.resize((max(1, round(p.size[0] * k)), max(1, round(p.size[1] * k))), Image.LANCZOS)
    cx, cy = px(x, z)
    sheet.alpha_composite(p, (round(cx - p.size[0] / 2), round(cy - p.size[1] * foot)))


stand = []                               # (z, piece, x, z, scale, foot), drawn from the north down
sites = [(126, -124, 26), (136, 40, 20), (-152, -22, 16), (-160, -8, 14), (-145, -2, 14), (18, -28, 9), (-70, -48, 15), (52, -104, 7)]
near = np.zeros((SIZE, SIZE), bool)      # no plant here: the paths, the decks, the pools and the landmarks
yy, xx = np.mgrid[0:SIZE, 0:SIZE] - SIZE / 2 + 0.5


def clear(x, z, rad):
    near[(xx - x) ** 2 + (yy - z) ** 2 < rad * rad] = True


for p in geo["paths"].values():
    for q in p[::2]:
        clear(*q, 7.5)
for q in geo["decks"]:
    for t in np.linspace(0, 1, 12):
        clear(q["a"][0] + (q["b"][0] - q["a"][0]) * t, q["a"][1] + (q["b"][1] - q["a"][1]) * t, q["w"] / 2 + 8)
for q in geo["pools"]:
    clear(q[1], q[2], q[3] + 7)
for q in sites:
    clear(*q)
inner = arr(img(field("land") * 1.0).filter(ImageFilter.MinFilter(17))) > 0.5            # 8 m from any water
grass = inner & np.isin(slot, [0, 1, 2]) & (field("cliff") == 0) & ~near
taken = []
for kinds, tries, gap, k in ((palms, 170, 24, 0.62), (flowers, 260, 17, 0.55), (bushes, 700, 17, 0.62), (small, 300, 16, 0.6)):
    for _ in range(tries):
        i, j = rng.integers(0, SIZE, 2)
        x, z = i - SIZE / 2 + 0.5, j - SIZE / 2 + 0.5
        if grass[j, i] and all((x - a) ** 2 + (z - c) ** 2 > ((gap + e) / 2) ** 2 for a, c, e in taken):
            taken.append((x, z, gap))
            stand.append((z, kinds[rng.integers(len(kinds))], x, z, k * rng.uniform(0.88, 1.12), 0.6))
            if kinds is palms:           # a bush or two behind most palms, as in the painting
                for side in (-1, 1):
                    a, c = x + side * rng.uniform(5, 9), z - rng.uniform(3, 6)
                    if rng.random() < 0.6 and grass[int(c + SIZE / 2), int(a + SIZE / 2)]:
                        stand.append((c, bushes[rng.integers(len(bushes))], a, c, 0.62 * rng.uniform(0.8, 1.1), 0.6))
stand += [(-124, tower, 126, -124, 0.85, 0.62), (40, fan, 136, 40, 0.8, 0.8),
          (-22, stacks[0], -150, -20, 0.8, 0.9), (-2, stacks[1], -146, 0, 0.75, 0.9), (-8, stacks[1], -161, -8, 0.75, 0.9),
          (-98, rocks[0], 160, -98, 0.7, 0.5), (-176, rocks[0], 98, -176, 0.75, 0.5)]
for i in range(8):
    for x in (-24, 8):
        stand.append((150 + i * 3.6, rocks[1 + i % 2], x, 151 + i * 3.6, 0.26, 0.5))
for _, *q in sorted(stand, key=lambda q: q[0]):
    put(*q)

out = np.asarray(sheet.convert("RGB")).astype(np.float32) / 255
HOUSES = {"W1", "W2", "W3", "N1", "N2", "E1", "E2", "E3", "longHouse"}
walk = [q for q in geo["decks"] if q["group"] != "vault" and q["id"] not in HOUSES]


def deck(d, q, more):
    (ax, az), (bx, bz) = q["a"], q["b"]
    L = np.hypot(bx - ax, bz - az)
    ux, uz, h = (bx - ax) / L, (bz - az) / L, q["w"] / 2 + more
    a, e = (ax - ux * more, az - uz * more), (bx + ux * more, bz + uz * more)
    d.polygon([px(a[0] - uz * h, a[1] + ux * h), px(e[0] - uz * h, e[1] + ux * h), px(e[0] + uz * h, e[1] - ux * h), px(a[0] + uz * h, a[1] - ux * h)], fill=255)


lay(INK, lambda d: [deck(d, q, 1.5) for q in walk])                                      # (the Vault Stair is left out: its gate is shut)
lay("#c9935c", lambda d: [deck(d, q, 0.6) for q in walk])
sheet = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).convert("RGBA")
AT = {q["id"]: ((q["a"][0] + q["b"][0]) / 2, (q["a"][1] + q["b"][1]) / 2) for q in geo["decks"]}
for i, id in enumerate(sorted(HOUSES, key=lambda k: (AT[k][1], k))):
    put(houses[2 if id == "longHouse" else (0, 3, 1)[i % 3]], *AT[id], 1.0 if id == "longHouse" else 0.72, 0.5)
sheet.convert("RGB").resize((N // 2, N // 2), Image.LANCZOS).save(OUT)
print(OUT)
