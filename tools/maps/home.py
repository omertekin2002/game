"""Draw the home chart and HUD from geometry.mjs. Coordinates below are 1024-sheet pixels unless marked world."""

import base64
import json
import math
import random
import sys
from pathlib import Path

import cairo
import numpy as np
from PIL import Image

geo = json.loads(Path(sys.argv[1]).read_text())
out = Path(sys.argv[2])
size = geo["size"]
k = 1024 / size
ink, paper, water = "5a3e2b", "fbd598", "7fc4bd"


def grid(name):
    return np.frombuffer(base64.b64decode(geo[name]), np.uint8).reshape(size, size)


def xy(x, z):
    return 512 + x * k, 512 + z * k


def colour(c, a=1):
    pen.set_source_rgba(*(i / 255 for i in bytes.fromhex(c)), a)


def paint(fill, edge=None, w=2, a=1):
    if fill:
        colour(fill, a)
        pen.fill_preserve()
    if edge:
        pen.set_line_width(w)
        colour(edge, a)
        pen.stroke()
    else:
        pen.new_path()


def oval(x, y, rx, ry, fill, edge=None, w=2, a=1):
    pen.save()
    pen.translate(x, y)
    pen.scale(rx, ry)
    pen.arc(0, 0, 1, 0, math.tau)
    pen.restore()
    paint(fill, edge, w, a)


def path(points, closed=True):
    pen.move_to(*points[0])
    for p in points[1:]:
        if len(p) == 6:
            pen.curve_to(*p)
        else:
            pen.line_to(*p)
    if closed:
        pen.close_path()


def line(points, edge, w=2, a=1):
    path(points, False)
    paint(None, edge, w, a)


def shape(points, fill, edge=ink, w=2, a=1):
    path(points)
    paint(fill, edge, w, a)


def contours(mask, step, minimum):
    """Follow the outside half-edges of each patch, including ponds. Round the sampling steps twice."""
    edges = {}
    for dx, dy in ((1, 0), (0, 1), (-1, 0), (0, -1)):
        border = mask & ~np.roll(mask, (dx, -dy), axis=(0, 1))
        for j, i in zip(*np.nonzero(border)):
            x, y = i - (dx - dy) / 2, j - (dx + dy) / 2
            edges.setdefault((x, y), []).append((x + dx, y + dy))
    loops = []
    while edges:
        start = p = next(iter(edges))
        loop = []
        while True:
            loop.append(p)
            q = edges[p].pop()
            if not edges[p]:
                del edges[p]
            p = q
            if p == start:
                break
        if len(loop) < minimum:
            continue
        points = np.array(loop[::step]) * k
        for _ in range(2):
            b = np.roll(points, -1, axis=0)
            points = np.stack([0.75 * points + 0.25 * b, 0.25 * points + 0.75 * b], axis=1).reshape(-1, 2)
        loops.append(points)
    return loops


def loops_path(loops):
    for points in loops:
        path(points)


def ground():
    colour("62bdb4" if mini else paper)
    pen.paint()
    coast = contours(grid("land") != 0, 4, 22)
    pen.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
    if not mini:
        # Unpainted sliver and a broken second wash along the high-water line.
        for width, c, a in [(33, water, 0.26), (25, water, 0.65), (17, water, 1), (11, "e5f0cb", 0.94)]:
            loops_path(coast)
            paint(None, c, width, a)
        # Short, uneven tide marks. Keep the navigable water and the islands clear.
        for x, z, w in [
            (-147, -23, 10),
            (-144, 22, 11),
            (-127, 77, 15),
            (-69, 129, 12),
            (-87, 115, 7),
            (-111, -83, 12),
            (-35, -139, 10),
            (65, -123, 9),
            (114, -74, 12),
            (139, 37, 9),
            (125, 75, 13),
            (80, 113, 12),
            (56, 139, 8),
        ]:
            u, v = xy(x, z)
            line([(u - w, v), (u - w * 0.4, v - 5, u + w * 0.4, v + 4, u + w, v - 1)], "b6895b", 2.2, 0.61)
            line([(u - w * 0.5, v + 5), (u, v + 2, u + w * 0.5, v + 7, u + w * 1.12, v + 3)], "fff1bc", 3, 0.9)
        river = [xy(*p) for p in geo["river"] if p[1] < 78]
        # The cut at the mouth blends back into the parchment.
        line(river, water, 19)
        for dx, dy in [(-23, 9), (4, 24), (25, 12)]:
            x, y = river[-1]
            line(
                [(x + dx - 8, y + dy), (x + dx - 2, y + dy - 4, x + dx + 1, y + dy + 3, x + dx + 9, y + dy)], "74bdb8", 2.3
            )
        line(river, "b9e7d3", 3)
        for loop in coast:
            if np.ptp(loop[:, 0]) < 70 and loop[:, 1].mean() < 830:
                shape(loop, water, "bfebd7", 11)
                x, y = loop.mean(axis=0)
                line([(x - 8, y), (x - 4, y - 3, x, y + 3, x + 7, y)], "cff0dd", 2.4)
    pen.save()
    loops_path(coast)
    pen.clip()
    colour("a9c65a" if mini else "b9cc74")
    pen.paint()
    reg = grid("regions")
    z, x = np.indices(reg.shape) - size // 2
    shore = 75 + 6 * np.sin(x / 14) - 3 * np.cos(x / 6)
    sand = ((reg == 3) & (z > shore)) | ((grid("slot") == 3) & (z > 65))
    # Keep snow east of the actual river, including where the river bends south.
    river_x = np.interp(z, *np.array(geo["river"]).T[::-1])
    # A region can continue out past the edge of the world. Clip masks inside the outermost sample.
    for mask, c in [
        ((reg == 1), "7ea653" if mini else "86a964"),
        ((reg == 2) & (x > river_x) & (z > -80 + 6 * np.sin(x / 7)), "f1ecf5"),
        (sand, "f3d79b" if mini else "f0d79c"),
        (reg == 0, "dce199" if mini else "e3e2a3"),
    ]:
        mask[[0, -1], :] = mask[:, [0, -1]] = False
        loops = contours(mask, 7, 125)
        if not mini:
            loops_path(loops)
            paint(None, c, 16, 0.28)
        loops_path(loops)
        paint(c, c, 4)
    loops_path(coast)
    paint(None, "f3d79b" if mini else "f0d79c", 22 if mini else 30)
    if not mini:
        loops_path(coast)
        paint(None, "fff0bf", 10)
    pen.restore()
    pen.set_fill_rule(cairo.FILL_RULE_WINDING)
    for points in coast:
        if mini:
            path(points)
            paint(None, "987349", 3)
        else:
            points = points + rng.uniform(-0.78, 0.78, points.shape)
            if len(points) > 300:
                # A second, intermittent brushstroke in the light sand inside the coast.
                for j in range(0, len(points), 15):
                    part = np.take(points, np.arange(j, j + rand.randint(3, 10)), axis=0, mode="wrap")
                    normals = np.diff(part, axis=0)[:, ::-1] * [-1, 1]
                    offset = normals / np.linalg.norm(normals, axis=1)[:, None]
                    line(part[:-1] + offset * 8, "cda468", rand.uniform(1.5, 2.8), 0.8)
            for i in range(0, len(points), 4):
                line(np.take(points, np.arange(i, i + 5), axis=0, mode="wrap"), ink, rand.uniform(4, 5))


def roads():
    for points in geo["paths"].values():
        p = [xy(x, z) for x, z in points]
        if not mini:
            p = np.array(p) + rng.uniform(-0.45, 0.45, (len(p), 2))
            line(p, "91623c", 11)
        line(p, "f7e6bd", 4 * k if mini else 7.5)
    for ax, az, bx, bz, w in geo["bridges"]:
        pen.save()
        pen.translate(*xy(ax, az))
        pen.rotate(math.atan2(bz - az, bx - ax))
        length = math.hypot(bz - az, bx - ax) * k
        h = w * k / 2 + 2
        shape([(0, -h), (length, -h), (length, h), (0, h)], "d79958", "775033", 2)
        if not mini:
            for t in np.arange(5, length - 1, 5):
                line([(t, -h), (t, h)], "966445", 1.3)
            for t in (-h, h):
                line([(0, t - 1), (length, t - 1)], "ffe6a6", 1.2)
                for u in (1, length - 1):
                    oval(u, t, 2, 2, "ffda93", ink, 1.4)
        pen.restore()
    for name, (x, z, r) in geo["arenas"].items():
        x, y = xy(x, z)
        r *= k
        fill = {"peaks": "fffafb", "woods": "c8d673", "shores": "ffe7ae"}[name]
        oval(x, y, r, r, fill, "aa824e", 3)
        if not mini:
            oval(x, y, r - 5, r - 5, None, "d2ad6c", 2)
            oval(x, y, r - 8, r - 8, None, "fff7c8", 3)
            for i in range(9):
                a = math.tau * i / 9 + 0.2
                oval(x + (r - 2) * math.cos(a), y + (r - 2) * math.sin(a), 3, 3, "ffe398", "9a703d", 1.3)


def roof(x, z, red, shop=False):
    pen.save()
    pen.translate(*xy(x, z))
    c, lit, shade = ("e56a4c", "ffb671", "b64232") if red else ("678aca", "a5dcec", "496399")
    if shop:
        c, lit, shade = "e89d3a", "ffdf69", "ba6e37"
    if mini:
        shape(
            [
                (-7, -10),
                (7, -10),
                (11, -10, 11, -8, 11, -5),
                (11, 6),
                (11, 10, 10, 10, 7, 10),
                (-7, 10),
                (-11, 10, -11, 9, -11, 6),
                (-11, -6),
                (-11, -10, -10, -10, -7, -10),
            ],
            c,
            "775138",
            4,
        )
    else:
        oval(2, 10, 16, 6, "966639", a=0.32)
        shape([(-11, 3), (11, 3), (11, 13), (-11, 13)], "ffe6a8")
        shape([(-3, 13), (-3, 7), (3, 7), (3, 13)], "986045", ink, 1.4)
        shape([(-14, 5), (-9, -11), (9, -11), (14, 5), (12, 10, -12, 9, -14, 5)], c, ink, 2.5)
        shape([(-14, 5), (-7, -3), (7, -3), (14, 5), (12, 10, -12, 9, -14, 5)], shade, None)
        line([(-13, 5), (-6, -3), (7, -3), (13, 5)], "783d31", 1.6)
        line([(-10, -6), (-3, -8, 2, -7, 9, -7)], lit, 3)
        line([(-6, -2), (7, -2)], lit, 1.5)
    pen.restore()


def cushion(x, y, r, fill, shade, light, edge, stroke=1.8):
    pen.save()
    pen.translate(x, y)
    pen.scale(r / 20, r / 20)
    shape(
        [
            (-17, -1),
            (-18, -9, -12, -13, -8, -12),
            (-3, -21, 7, -20, 10, -12),
            (17, -13, 21, -8, 19, -1),
            (26, 8, 15, 12, 11, 11),
            (7, 18, -1, 17, -6, 13),
            (-13, 17, -27, 8, -17, -1),
        ],
        shade,
        edge,
        stroke * 20 / r,
    )
    shape(
        [
            (-15, 0),
            (-16, -6, -11, -12, -7, -10),
            (-1, -20, 7, -16, 9, -10),
            (15, -12, 19, -6, 17, -1),
            (14, 5, 10, 5, 7, 4),
            (4, 10, -3, 10, -5, 5),
            (-14, 9, -20, 4, -15, 0),
        ],
        fill,
        None,
    )
    line([(-10, -5), (-9, -9, -6, -6, -4, -10), (-2, -13, 1, -14, 3, -12)], light, 3)
    pen.restore()


def pine(x, y, f):
    pen.save()
    pen.translate(x, y)
    pen.rotate(rand.uniform(-0.14, 0.14))
    pen.scale(f, f)
    oval(1, 0, 14, 5, "4c7144", a=0.48)
    line([(0, -10), (0, 0)], "6c4e34", 4)
    c, mid, lit = rand.choice(
        [("3c7458", "629552", "a5bf5c"), ("4f8052", "83a84c", "c8d966"), ("316956", "498968", "87b876")]
    )
    shape(
        [
            (-15, -9),
            (-18, -15, -10, -16, -10, -20),
            (-14, -20, -12, -26, -7, -30),
            (-5, -42, 3, -46, 7, -33),
            (13, -28, 16, -20, 10, -20),
            (13, -15, 20, -11, 13, -6),
            (11, -3, 5, -4, 4, -6),
            (2, -1, -6, -2, -7, -6),
            (-10, -4, -14, -5, -15, -9),
        ],
        c,
        "435132",
        1.9,
    )
    shape(
        [
            (-12, -9),
            (-10, -14, -7, -16, -6, -21),
            (-12, -17, -6, -25, -5, -28),
            (-1, -37, 1, -41, 3, -34),
            (4, -27, 8, -23, 8, -22),
            (2, -24, 9, -17, 11, -12),
            (8, -13, 4, -11, 2, -13),
            (0, -9, -4, -11, -6, -11),
        ],
        mid,
        None,
    )
    line([(-6, -23), (-3, -26, -2, -32, 0, -33)], lit, 3)
    line([(-8, -13), (-6, -16)], lit, 2.5)
    pen.restore()


def plants():
    # Clumps deliberately parted at the path and the two positions of the woods label.
    for x, z, r in [
        (-49, -99, 17),
        (-31, -111, 14),
        (32, -98, 17),
        (59, -78, 15),
        (79, -69, 13),
        (-44, -56, 14),
        (-25, -49, 13),
        (23, -49, 14),
        (66, -54, 10),
    ]:
        cx, cy = xy(x, z)
        for i in range(8):
            a = i * math.tau / 8
            oval(cx + math.cos(a) * r * 1.55, cy + math.sin(a) * r, r * 1.25, r * 1.2, "598c50" if mini else "517d47")
        if not mini:
            trees = [
                (cx + dx * r + rand.uniform(-5, 5), cy + dz * r + rand.uniform(-5, 5))
                for dx, dz in [(-0.7, -0.45), (0.95, -0.42), (-1.8, 0.38), (0.25, 0.53), (1.85, 1), (-1, 1.4), (0.7, 1.8)]
            ]
            for px, py in sorted(trees, key=lambda p: p[1]):
                pine(px, py, rand.uniform(0.74, 1.24))
    if mini:
        return
    for x, z in [
        (-83, -55),
        (-67, -47),
        (-111, -39),
        (-66, -5),
        (-47, -15),
        (-112, 23),
        (-101, 29),
        (-47, 29),
        (-79, 53),
        (-62, 61),
        (-43, 60),
        (28, 27),
        (49, 58),
    ]:
        cx, cy = xy(x, z)
        oval(cx, cy, 12, 4, "79934c", a=0.59)
        line([(cx, cy), (cx, cy - 13)], "794d2f", 5)
        cushion(cx, cy - 17, rand.uniform(11, 15), "91b546", "568c48", "d7e965", "52532d")
    for x, z in [
        (-82, -66),
        (-66, -59),
        (-86, -21),
        (-64, -22),
        (-37, -10),
        (-105, 9),
        (-94, 38),
        (-54, 16),
        (-37, 38),
        (-26, 27),
        (-71, 60),
        (-45, 70),
        (23, 39),
        (42, 34),
        (36, 66),
    ]:
        cx, cy = xy(x, z)
        for dx, dy in [(-7, 1), (2, -6), (8, 3)]:
            oval(cx + dx, cy + dy + 2, 5, 3, "729553")
            oval(cx + dx, cy + dy, 4, 4, rand.choice(["ffe278", "fff9dd", "ff9072"]), "ae7149", 1)
    # Shallow sand ripples, paired with small tufts at the meadow boundary.
    for x, z in [(-61, 87), (-45, 103), (-16, 94), (26, 88), (52, 98), (38, 111), (-6, 110)]:
        u, v = xy(x, z)
        line([(u - 14, v), (u - 4, v - 4, u + 4, v + 4, u + 16, v - 1)], "c99855", 2.2, 0.7)
        line([(u - 6, v + 6), (u, v + 4, u + 5, v + 7, u + 10, v + 4)], "fff2ca", 3)
    for x, z in [
        (-106, -11),
        (-91, 7),
        (-56, 35),
        (-85, 44),
        (-39, 2),
        (27, 53),
        (15, 34),
        (-46, 52),
        (-70, -79),
        (9, -71),
        (11, -99),
        (34, -67),
        (-54, -73),
        (-20, -75),
    ]:
        u, v = xy(x, z)
        for dx, dy in [(-6, -5), (0, -8), (5, -4)]:
            line([(u + dx * 0.4, v), (u + dx, v + dy)], "647e3d", 2.6, 0.78)
    for x, z, r in [
        (78, -49, 28),
        (94, -48, 33),
        (68, -33, 25),
        (87, -31, 36),
        (64, -19, 23),
        (106, 4, 21),
        (77, 35, 29),
        (99, 34, 32),
        (88, 46, 34),
        (105, 51, 20),
    ]:
        pen.save()
        pen.translate(*xy(x, z))
        pen.scale(r / 30, r / 30 * rand.uniform(0.85, 1.13))
        pen.rotate(rand.uniform(-0.13, 0.13))
        oval(1, 8, 32, 9, "b7a4c2", a=0.45)
        shape(
            [
                (-30, 4),
                (-28, -7, -11, -34, -6, -38),
                (-1, -43, 6, -41, 10, -33),
                (14, -26, 24, -10, 30, 3),
                (33, 15, -34, 19, -30, 4),
            ],
            "fffaf5",
            "73576a",
            2.5,
        )
        shape(
            [
                (1, -38),
                (5, -38, 16, -17, 28, 3),
                (30, 8, 19, 10, 12, 10),
                (7, 5, 8, -9, 3, -11),
                (1, -9, -3, -5, -5, -7),
                (-2, -15, 6, -21, 1, -38),
            ],
            "c4b5d9",
            None,
        )
        line([(-20, 1), (-16, -6), (-14, -5)], "ddd2e4", 3)
        line([(8, -23), (11, -16), (14, -14)], "eae2f6", 2.2)
        pen.restore()


def landmarks():
    for name in ["great_tree", "meadow", "woods", "shores"]:
        pen.save()
        pen.translate(*xy(*geo["landmarks"][name]))
        if name == "great_tree":
            if mini:
                oval(0, 0, 18, 18, "86ac48", "8a783d", 3)
            else:
                oval(0, 15, 48, 13, "93a34d", a=0.65)
                shape(
                    [
                        (-24, 22),
                        (-7, 10, -10, 5, -28, -4),
                        (29, -7),
                        (8, 2, 7, 15, 23, 22),
                        (13, 19, 5, 24, 0, 26),
                        (-6, 23, -9, 19, -24, 22),
                    ],
                    "b67632",
                    ink,
                    3,
                )
                for dx, dy, r in [(-28, -8, 23), (27, -11, 24), (0, -20, 29), (-11, -6, 21), (15, -8, 19)]:
                    cushion(dx, dy, r, "d6c748", "89a449", "fff282", "72522b", 2.7)
        elif not mini:
            oval(0, 1, 25, 7, "ae793c", a=0.43)
            if name == "woods":
                shape(
                    [(-13, 1), (-6, -11, -7, -24, -11, -32), (13, -32), (7, -18, 8, -6, 14, 0), (6, 6, -3, 6, -13, 1)],
                    "ffe2a5",
                )
                oval(0, -28, 32, 12, "f9bf7c", ink, 2.5)
                shape([(-32, -28), (-25, -66, 17, -73, 32, -30), (29, -22, -18, -20, -32, -28)], "bc6798", ink, 2.8)
                for u, v in [(-16, -39), (-5, -51), (9, -36), (20, -40)]:
                    oval(u, v, 4.8, 3.5, "fff0b6")
            else:
                light = name == "shores"
                shape([(-15, 0), (-9, -41), (9, -41), (15, 0), (5, 4, -7, 4, -15, 0)], "ffedbd", ink, 2.5)
                if light:
                    dx, dy = (np.array(geo["lighthouseDoor"]) - geo["landmarks"][name]) * k
                    shape([(dx - 4, dy), (dx - 4, dy - 14, dx + 4, dy - 14, dx + 4, dy)], ink, ink, 1)
                    shape([(-11, -32), (11, -32), (12, -23), (-12, -23)], "da5645", None)
                    shape([(-10, -42), (-10, -55), (10, -55), (10, -42)], "ffe371")
                    line([(-13, -41), (13, -41)], ink, 4)
                    line([(0, -53), (0, -43)], ink, 2)
                y = -55 if light else -39
                shape([(-15, y), (0, y - 15), (15, y)], "d95b3b", ink, 2.6)
                if not light:
                    pen.translate(0, -35)
                    pen.rotate(0.64)
                    for _ in range(4):
                        shape([(0, 0), (-6, -30), (5, -30), (3, -9)], "fff4c3", ink, 2.2)
                        pen.rotate(math.pi / 2)
                    oval(0, 0, 5, 5, "e1a443", ink)
        pen.restore()


def finish():
    surface.flush()
    im = Image.frombytes("RGB", (2048, 2048), surface.get_data(), "raw", "BGRX")
    if not mini:
        # Uneven pigment at several scales, always larger than a pixel.
        wash = np.zeros((2048, 2048), np.float32)
        for freq, strength in [(18, 3.5), (58, 3.5), (146, 3), (325, 2)]:
            values = rng.normal(0, strength, (freq, freq)).astype(np.float32)
            wash += np.asarray(Image.fromarray(values).resize(im.size, Image.Resampling.BICUBIC))
        im = Image.fromarray(np.clip(np.asarray(im) + wash[:, :, None], 0, 255).astype("uint8"))
    n = 3 * size if mini else 1024
    dest = out / ("minimap_home.webp" if mini else "map_home.webp")
    im = im.resize((n, n), Image.Resampling.LANCZOS)
    if mini and n > 1024:
        # Store just the middle 1024 px. The HUD restores the plain sea margin at three pixels per metre.
        margin = (n - 1024) // 2
        assert all(np.ptp(np.asarray(im.rotate(i * 90))[:margin].astype(int), axis=(0, 1)).max() <= 1 for i in range(4))
        im = im.crop((margin, margin, margin + 1024, margin + 1024))
    im.save(dest, quality=86, method=6)
    print(dest, dest.stat().st_size)


for mini in (False, True):
    rand = random.Random(85)
    rng = np.random.default_rng(85)
    surface = cairo.ImageSurface(cairo.FORMAT_RGB24, 2048, 2048)
    pen = cairo.Context(surface)
    pen.scale(2, 2)
    pen.set_line_join(cairo.LINE_JOIN_ROUND)
    pen.set_line_cap(cairo.LINE_CAP_ROUND)
    ground()
    plants()
    roads()
    landmarks()
    for kind, x, z in geo["houses"]:
        roof(x, z, kind == "house_a")
    roof(*geo["shop"], False, True)
    finish()
