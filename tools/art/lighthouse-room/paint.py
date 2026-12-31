"""Seamless deck paint and a pair of soft-focus seascapes. No external artwork."""

import math
from random import Random

import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageFilter


def rgb(s):
    return np.array(ImageColor.getrgb("#" + s), dtype=float)


def boards(dest):
    # Everything, including the butt bevels, is measured modulo one board or tile.
    # The in-game floor multiplies this by #fff0dc before the room lights it.
    y, x = np.mgrid[:1024, :1024].astype(float) + 0.5
    bounds = [0, 124, 261, 379, 511, 643, 761, 901, 1024]

    def edge(i):
        a = x * (math.tau / 1024)
        return bounds[i] + 2.45 * np.sin(a + (i % 8) * 3.92) + 1.35 * np.sin(2 * a + (i % 8) * 2.12)

    # Assign pixels above the wandering first edge to the last board (and vice versa).
    first = edge(0)
    y = first + (y - first) % 1024
    tile = np.zeros((1024, 1024, 3))
    rng = Random(791)
    colors = ["c6ab8b", "cbb392", "c5a98b", "cfb695", "c8ae90", "cbae90", "c5a587", "ccb494"]

    def over(paint, mask):
        nonlocal tile
        k = np.clip(mask, 0, 1)[:, :, None]
        tile += k * (paint - tile)

    def fade(mask, amount):
        nonlocal tile
        tile += np.clip(mask, 0, 1)[:, :, None] * amount

    for i, start in enumerate([129, 607, 358, 904, 479, 745, 249, 983]):
        top, bot = edge(i), edge(i + 1)
        row = (y >= top) & (y < bot)
        u = (x - start) % 1024
        t = (y - top) / (bot - top)
        joint = np.minimum(u, 1024 - u)
        split = {1: 579, 4: 451, 6: 620}.get(i)
        if split:
            joint = np.minimum(joint, abs(u - split))
        edge_dist = np.minimum(y - top, bot - y)
        dist = 10 - np.hypot(np.maximum(10 - joint, 0), np.maximum(10 - edge_dist, 0))
        over(rgb(colors[i]) - [4, 7, 6], row)
        fade(np.exp(-np.abs(y - top) / 10) * row, 16)
        fade(np.exp(-np.abs(y - bot) / 10) * row, -18)
        fade(np.exp(-joint / 9) * row, -10)
        # Fine strokes curve around the two small knots. Each tapers at both ends.
        knot = i in (2, 5)
        kx = (u - (321 if i == 2 else 603) + 512) % 1024 - 512
        ky = (t - 0.51) * 124
        for j in range(3 + (i % 2)):
            s = ((u - rng.randrange(1024)) % 1024) / rng.randint(280, 646)
            thick = np.sin(np.pi * np.clip(s, 0, 1)) ** 0.72
            line = (
                (j + 1) * 0.215
                + rng.uniform(-0.055, 0.023)
                + 0.039 * np.sin(6 * s + i)
                + 0.017 * np.cos(10 * s)
            )
            if knot:
                line += (-0.078 if j < 2 else 0.078) * np.exp(-((kx / 82) ** 2))
            fade(
                (thick * rng.uniform(1.8, 3.5) + 0.5 - abs(t - line) * 124) * row * (s < 1),
                -21 if j % 3 != 1 else 19,
            )
        if knot:
            rad = np.hypot(kx / 2.55, ky)
            fade((2 - abs(rad - 9)) * row, -24)
            fade((5 - rad) * row, -27)
        peg = u - 19
        if split:
            peg = np.minimum(abs(peg), abs(peg - split))
        for v in (0.235, 0.765):
            rr = np.hypot(peg, (t - v) * 128)
            fade((6 - rr) * row, -36)
            fade((4.7 - np.hypot(peg, (t - v) * 128 - 0.8)) * row, 20)
        over(rgb("6f4a34"), (3.25 - dist) * row)
    im = Image.fromarray(np.uint8(np.clip(tile, 0, 255)))
    im.save(dest / "planks_hd.jpg", quality=93, optimize=True)
    # Downsample across the wrap as well.
    doubled = Image.fromarray(np.tile(np.asarray(im), (3, 3, 1)))
    doubled.resize((1536, 1536), Image.Resampling.LANCZOS).crop((512, 512, 1024, 1024)).save(
        dest / "planks_hd_lo.jpg", quality=91, optimize=True
    )


def sea(dest, night):
    rng = Random(81)
    stops = (
        [
            (0, "1c2a63"),
            (251, "475b9e"),
            (252, "4777a1"),
            (315, "385f90"),
            (393, "2d5083"),
            (511, "213969"),
        ]
        if night
        else [
            (0, "8fd0f5"),
            (251, "fdf0d8"),
            (252, "a0dfdc"),
            (315, "7fd0d4"),
            (393, "4fb0c4"),
            (511, "3a94b4"),
        ]
    )
    y, x = np.mgrid[:512, :512]
    pic = np.stack(
        [np.interp(y, [t for t, c in stops], [rgb(c)[i] for t, c in stops]) for i in range(3)], axis=-1
    )
    if night:
        pic += np.exp(-((x - 318) ** 2 + (y - 141) ** 2) / 7400)[:, :, None] * [42, 39, 18]
    im = Image.fromarray(np.uint8(pic))
    d = ImageDraw.Draw(im, "RGBA")

    def oval(x, y, w, h, c):
        d.ellipse((x - w, y - h, x + w, y + h), c)

    def wave(x, y, w, h, c):
        d.polygon([(x - w, y), (x - 0.17 * w, y - h), (x + w, y), (x + 0.3 * w, y + h)], c)

    if night:
        for _ in range(38):
            a, b = rng.randrange(42, 469), rng.randrange(31, 234)
            if math.hypot(a - 318, b - 141) < 81:
                continue
            r = rng.choice([1, 1.5, 2, 2.4])
            oval(a, b, r, r, (255, 244, 202, rng.randrange(130, 253)))
            if r > 2:
                wave(a, b, 4, 1, "#fffad8")
                wave(a, b, 1, 5, "#fffad8")
        mask = Image.new("L", im.size)
        m = ImageDraw.Draw(mask)
        m.ellipse((277, 100, 359, 182), 255)
        m.ellipse((297, 84, 373, 159), 0)
        im.paste("#fff0b8", mask=mask)
    else:
        for a, b, s in [(134, 148, 1), (388, 200, 0.68)]:
            for dx, dy, w, h in [
                (0, 2, 95, 9),
                (-38, -7, 34, 18),
                (-8, -18, 32, 30),
                (22, -11, 26, 20),
                (46, -6, 20, 12),
            ]:
                oval(a + s * dx, b + s * dy, w * s, h * s, "#fff8ec")
            oval(a, b + 4, s * 78, 5 * s, "#fcebdc")
    # Air perspective over a distant, double-shouldered island.
    for shift, c in [(0, "#364779" if night else "#9fbfb9"), (15, "#2c406d" if night else "#80aaa6")]:
        line = [
            (
                j,
                253
                - min(
                    44,
                    max(
                        0,
                        (1 - (abs(j - 130) / 114) ** 1.6) * 38
                        + 5 * math.sin(j / 13)
                        + 2 * math.cos(j / 6)
                        - shift,
                    ),
                ),
            )
            for j in range(12, 244, 3)
        ]
        d.polygon(line + [(241, 254), (12, 254)], c)
    for j, c in [(315, "#315990" if night else "#56b9c7"), (393, "#23497b" if night else "#3e9bb9")]:
        d.polygon(
            [(p, j + 6 * math.sin(0.022 * p) + 3 * math.cos(0.041 * p)) for p in range(0, 520, 4)]
            + [(516, j + 39), (0, j + 39)],
            c,
        )
    for _ in range(93):
        a, b = rng.randrange(512), rng.randrange(254, 490)
        wave(a, b, rng.randint(4, 28), rng.choice([1, 2]), (210, 249, 249, rng.randrange(20, 90)))
    if night:
        for j in range(27):
            w = 12 + j * 1.65
            wave(
                317 + rng.uniform(-w * 0.62, w * 0.62),
                256 + 5 * j + 0.084 * j * j,
                rng.uniform(0.28, 1.1) * w,
                1 + 0.08 * j,
                (255, 236, 170, 221 - j * 5),
            )
    a = 194 if night else 302
    d.polygon(
        [(a - 33, 318), (a + 31, 318), (a + 21, 328), (a - 22, 328)], "#242f59" if night else "#b76753"
    )
    d.polygon([(a - 3, 262), (a - 3, 314), (a - 31, 314)], "#abbdd3" if night else "#fff8df")
    d.polygon([(a + 1, 275), (a + 1, 314), (a + 24, 314)], "#849fc4" if night else "#ffdda1")
    wave(a - 6, 329, 46, 2, (231, 250, 242, 158))
    im.filter(ImageFilter.GaussianBlur(1.22)).save(
        dest / ("lh_window_night.webp" if night else "lh_window.webp"), quality=94
    )


def paint(root):
    boards(root / "textures")
    for night in [False, True]:
        sea(root / "sprites", night)
