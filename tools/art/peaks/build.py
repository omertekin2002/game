"""Frostcap Peaks, in the game's Y-up, metre frames.

Ring stitching, angle-weighted normals and packing follow tools/art/woods.
Rows of a surface of revolution are (radius, height, colour[, glow, segments]).
"""

import json
import subprocess
from math import atan2, cos, hypot, pi, sin, tau
from pathlib import Path
from tempfile import TemporaryDirectory

parts = {}


def diff(a, b):
    return tuple(x - y for x, y in zip(a, b))


def cross(a, b):
    x, y, z = a
    u, v, w = b
    return y * w - z * v, z * u - x * w, x * v - y * u


def unit(a):
    d = hypot(*a)
    return tuple(x / d for x in a)


def color(c):
    if not isinstance(c, str):
        return c
    return tuple(((v / 255 + 0.055) / 1.055) ** 2.4 for v in bytes.fromhex(c))


def mix(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(color(a), color(b)))


def begin(name):
    global m
    m = parts[name] = {k: [] for k in "pncgit"}


def vertex(p, c, g=0, ink=False, n=None):
    for k, v in zip("pncgi", (p, n, color(c), g, int(ink))):
        m[k].append(v)
    return len(m["p"]) - 1


def finish():
    # Angle weighting keeps the pole fans and uneven ring counts smooth.
    sums = [[0.0, 0.0, 0.0] for _ in m["p"]]
    for tri in m["t"]:
        assert len({m["i"][i] for i in tri}) == 1
        for j, k in enumerate(tri):
            a, b = (diff(m["p"][tri[(j + offset) % 3]], m["p"][k]) for offset in (1, 2))
            u = cross(a, b)
            angle = atan2(hypot(*u), sum(x * y for x, y in zip(a, b)))
            for axis, v in enumerate(unit(u)):
                sums[k][axis] += angle * v
    for k, n in enumerate(m["n"]):
        if n is None:
            m["n"][k] = unit(sums[k])


def join(lo, hi):
    # Stitch rings even when a small inner ring has fewer samples.
    a, b = len(lo), len(hi)
    i = j = 0
    while i < a or j < b:
        x, y = lo[i % a], hi[j % b]
        if (i + 1) * b <= (j + 1) * a:
            i += 1
            if a > 1:
                m["t"].append((x, lo[i % a], y))
        else:
            j += 1
            if b > 1:
                m["t"].append((x, hi[j % b], y))


def spin(rows, n, ink=False, place=lambda x, y, z: (x, y, z), bend=None):
    prev = None
    for j, (r, h, c, *rest) in enumerate(rows):
        g = rest[0] if rest else 0
        count = rest[1] if len(rest) > 1 else n
        count = count if r else 1
        ring = []
        for i in range(count):
            a = tau * i / count
            x, y, z = r * sin(a), h, r * cos(a)
            p, col = ((x, y, z), c) if bend is None else bend(a, j, r, h, c)
            ring.append(vertex(place(*p), col, g, ink))
        if prev:
            join(prev, ring)
        prev = ring


snow, frost, lilac, blue = "fbf6ee", "e6e8f8", "c3cdec", "9fb0dc"
sun, side, foot = "b3a4b4", "8d7f98", "6a5f7c"
cream, sky, coral = "fff5d9", "5f9fd0", "ff8f7a"


def blob(center, axes, c, n=10, ink=False, glow=0, yaw=0, tilt=0):
    x, y, z = center
    w, h, d = axes

    def place(u, v, t):
        a = u * w * cos(tilt) - v * h * sin(tilt)
        return (
            x + a * cos(yaw) + t * d * sin(yaw),
            y + u * w * sin(tilt) + v * h * cos(tilt),
            z - a * sin(yaw) + t * d * cos(yaw),
        )

    spin(
        [
            (0, -1, c[0], glow),
            (0.73, -0.7, c[0], glow),
            (1, 0, c[1], glow),
            (0.77, 0.65, c[2], glow),
            (0, 1, c[2], glow),
        ],
        n,
        ink,
        place,
    )


def spring():
    begin("heal_spring")

    # Recessed shadow behind the staggered stones. Only the buried hem is
    # pulled down on a steeper slope. All visible rock is drawn in metres.
    spin([(1.62, -1.8, "534764"), (1.34, 0.156, foot), (1.09, 0.15, foot)], 21)
    # Pearl edge, tide bands and a half-strength clear blue centre.
    aqua = "46dcd2"
    spin(
        [
            (1.2, 0.2, "a8f0e4", 0.15),
            (1.066, 0.2, "a8f0e4", 0.15),
            (0.97, 0.2, aqua, 0.15),
            (0.71, 0.2, aqua, 0.15),
            (0.51, 0.2, mix(aqua, "1b86c8", 0.42), 0.15, 24),
            (0, 0.2, mix(aqua, "1b86c8", 0.55), 0.15),
        ],
        36,
    )
    for r, x, z, a, b in [(0.48, -0.2, 0.13, 0.3, 2.45), (0.76, 0, -0.04, 3.2, 5.65)]:
        for start, end in [(a, a + 0.29), (a + 0.41, b)]:
            prev = None
            for i in range(10):
                t = start + (end - start) * i / 9
                pair = [
                    vertex((x + u * sin(t), 0.204, z + u * cos(t)), cream, 0.15)
                    for u in (r + 0.016 * (0.16 + sin(pi * i / 9)), r - 0.016 * (0.16 + sin(pi * i / 9)))
                ]
                if prev:
                    m["t"].extend([(prev[0], pair[0], pair[1]), (prev[0], pair[1], prev[1])])
                prev = pair
    for x, z, r in [(-0.51, 0.36, 0.069), (-0.38, 0.43, 0.036), (0.46, -0.34, 0.05)]:
        blob((x, 0.198, z), (r, 0.86 * r, r), ("43c9df", "88e1f2", "ffffef"), 8, glow=0.15)
    # Crescent stones, with lower courses in shadow. The tangential widths vary with spacing.
    hidden = set()
    sizes = [1, 2, 1, 0, 2, 2, 0, 1, 2, 1, 0, 1, 2, 0]
    arcs = [(0.85, 1, 1.2)[i] for i in sizes]
    a = 0.1
    for i, k in enumerate(sizes):
        step = arcs[i] * tau / sum(arcs)
        a += step / 2
        h = (0.253, 0.285, 0.32)[k]
        w = step * 0.89
        d = 0.222 + 0.031 * k
        R = 1.345 + 0.012 * sin(i * 5)

        def locate(x, y, z, *, R=R, a=a, i=i):
            return ((R + z) * sin(a) + x * cos(a), y + 0.034 * x * sin(i * 2), (R + z) * cos(a) - x * sin(a))

        def shape(u, v, t, *, w=w, d=d, locate=locate):
            return locate(w * u, v, d * t)

        start = len(m["t"])
        spin(
            [
                (0, -0.26, foot),
                (0.78, -0.12, foot),
                (1, 0.091, side),
                (0.95, h - 0.09, sun),
                (0.68, h - 0.025, "c8b8bb"),
                (0, h, "cebfbf"),
            ],
            14,
            place=shape,
        )
        # Only the uphill undersides and the inner faces below the water
        # are buried. Trim after computing normals so the rim stays smooth.
        for tri in m["t"][start:]:
            pts = [m["p"][k] for k in tri]
            if max(y for x, y, z in pts) < 0.115 and (
                0.84 < a < 4.1 or sum(hypot(x, z) for x, y, z in pts) < 4.01
            ):
                hidden.add(tri)

        if i in [0, 3, 5, 6, 9, 12]:
            start = len(m["t"])
            spin(
                [
                    (0, h - 0.05, lilac),
                    (0.75, h - 0.08, lilac),
                    (0.9, h - 0.027, frost),
                    (0.78, h + 0.026, snow),
                    (0, h + 0.076, snow),
                ],
                12,
                place=lambda u, v, t: shape(u - 0.07, v, t + 0.095),
            )
            hidden.update(m["t"][start : start + 12])
        a += step / 2

    # Rounded fronts of embedded boulders. The outer loop returns into
    # the bank, with a high shoulder so snow can rest over the next row.
    def ledge(a, y, w, h, reach, tilt, n=13):
        prev = None
        colors = (foot, "9f90a7", "c7bac1")
        for radius, depth, count in [(1, 0, n), (0.91, 0.66, n - 3), (0.59, 0.91, n - 5), (0, 1, 1)]:
            ring = []
            for i in range(count):
                t = tau * i / count
                u, v = radius * sin(t), radius * cos(t)
                angle = a + w * u + 0.034 * v * sin(7 * a)
                Y = y + v * h + tilt * u
                R = 1.295 - Y * 0.14
                r = R + (reach - R) * depth - v * depth * 0.07
                c = mix(colors[1], colors[2 if v > 0 else 0], min(1, abs(v) * 1.2))
                ring.append(vertex((r * sin(angle), Y, r * cos(angle)), c))
            if prev:
                join(ring, prev)
            prev = ring

    # Three courses, offset joints, with more of the bottom course buried
    # at either end as the hillside rises to meet the spring.
    for block in [
        (4.30, -0.15, 0.29, 0.23, 1.76, -0.06),
        (4.74, -0.20, 0.32, 0.29, 1.81, 0.01),
        (5.15, -0.24, 0.26, 0.29, 1.78, -0.055),
        (5.53, -0.19, 0.28, 0.26, 1.88, 0.05),
        (5.93, -0.24, 0.30, 0.32, 1.83, -0.075),
        (6.36, -0.19, 0.32, 0.26, 1.81, 0.05),
        (6.74, -0.17, 0.24, 0.265, 1.76, 0.03),
        (4.94, -0.60, 0.35, 0.36, 2.04, -0.095),
        (5.37, -0.67, 0.28, 0.32, 1.99, 0.09),
        (5.83, -0.60, 0.34, 0.35, 2.09, -0.08),
        (6.34, -0.57, 0.32, 0.35, 1.97, 0.09),
        (5.17, -1.13, 0.35, 0.48, 2.13, -0.12),
        (5.63, -1.15, 0.33, 0.50, 2.14, 0.065),
        (6.12, -1.12, 0.39, 0.49, 2.09, 0.13),
    ]:
        ledge(*block, n=15 if block[0] in (6.74, 6.34, 5.63) else 13)

    ledge(5.04, -0.9, 0.14, 0.23, 2.26, -0.085, n=11)
    ledge(6.34, -0.91, 0.13, 0.21, 2.21, 0.065, n=11)
    ledge(5.69, -1.43, 0.16, 0.25, 2.34, 0.02, n=11)

    # Snow rolls over each shoulder, with its lower lip curled back into
    # the rock. Vary the slope and sag of each pillow independently.
    for a, y, w, h, reach, tilt in [
        (4.52, -0.08, 0.21, 0.165, 1.866, -0.09),
        (5.30, -0.107, 0.31, 0.176, 1.978, 0.037),
        (6.48, -0.125, 0.308, 0.159, 1.956, -0.02),
        (4.96, -0.45, 0.214, 0.147, 2.095, -0.125),
        (5.825, -0.38, 0.261, 0.156, 2.15, 0.07),
        (5.373, -1.245, 0.25, 0.273, 2.292, -0.141),
        (6.035, -1.167, 0.266, 0.27, 2.26, 0.13),
    ]:

        def snowcap(u, v, t, *, a=a, y=y, w=w, h=h, reach=reach, tilt=tilt):
            angle = a + u * w
            r = reach - 0.302 + 0.302 * t - 0.026 * v
            return r * sin(angle), y + h * v + tilt * u + 0.019 * sin(5 * u + 4 * a), r * cos(angle)

        start = len(m["t"])
        spin(
            [
                (0, -1, blue),
                (0.79, -0.62, lilac),
                (1, 0.035, "eef4ff"),
                (0.763, 0.72, "fffdfa"),
                (0, 1, "fffdfa"),
            ],
            14,
            place=snowcap,
        )
        if y > -1:
            # The back of each upper pillow is embedded under the next row.
            for tri in m["t"][start:]:
                if all(hypot(m["p"][k][0], m["p"][k][2]) <= reach - 0.257 for k in tri):
                    hidden.add(tri)

    for a in [0.9, 3.7, 5.35]:
        for k in [-1, 0, 1]:
            t = a + k * 0.076
            x, z = 1.716 * sin(t), 1.716 * cos(t)
            h = 0.269 - 0.031 * abs(k) + 0.014 * sin(7 * t)
            petal = "c9a6ff" if k == -1 or (a > 2 and k == 0) else "fff3a0"

            def at(u, v, w, *, x=x, z=z, a=a, k=k):
                return (
                    x + u + v * (0.13 * sin(a) + k * 0.19 * cos(a)),
                    v,
                    z + w + v * (0.13 * cos(a) - k * 0.19 * sin(a)),
                )

            spin([(0.013, -0.16, "438872"), (0.009, h - 0.04, "85b558")], 5, place=at)

            def bud(t, j, r, y, c):
                return (r * sin(t), y + 0.013 * (j in (2, 3)) * cos(t * 4), r * cos(t)), c

            spin(
                [
                    (0.01, h - 0.102, "778c54", 0.1),
                    (0.049, h - 0.061, petal, 0.1),
                    (0.054, h, "fffdef", 0.1),
                    (0.034, h - 0.007, petal, 0.1),
                    (0, h - 0.04, "ffad37", 0.1),
                ],
                8,
                place=at,
                bend=bud,
            )
            for d in [-1, 1]:

                def leaf(u, v, w, *, at=at, d=d):
                    return at(u + d * (0.4 * v + 0.9 * v * v), v, w - 0.3 * v)

                spin([(0.015, -0.03, "387464"), (0.02, 0.088, "739943"), (0, 0.173, "cddd77")], 4, place=leaf)
    finish()
    m["t"] = [tri for tri in m["t"] if tri not in hidden]


def cradle():
    begin("snow_cradle")
    # Uneven thumb-sized valleys in a single rolled rim. The inner seat disappears
    # under the existing radius .46 decal at y=.05.
    count = 72
    section = [
        (0.676, 0, blue),
        (0.702, 0.24, lilac),
        (0.659, 0.42, frost),
        (0.628, 0.72, frost),
        (0.597, 0.94, snow),
        (0.546, 1, snow),
        (0.495, 0.93, snow),
        (0.454, 0.69, frost),
        (0.423, 0.40, lilac),
        (0.397, 0.21, blue),
        (0.378, 0.03, blue),
    ]

    def bank(a, j):
        r, f, c = section[j]
        wave = 8 * a + 0.54 * sin(3 * a) + 0.23 * cos(5 * a)
        groove = (0.5 - 0.5 * cos(wave)) ** 2
        peak = 0.181 - 0.055 * cos(a) + 0.015 * sin(3 * a) + 0.009 * cos(5 * a) - 0.033 * groove
        r += (0.019 * cos(wave) + 0.007 * sin(5 * a)) * sin(pi * j / 10) ** 0.8
        h = -0.15 if not j else -0.007 + (peak + 0.007) * f
        if j >= 8:
            h = 0.014 + (peak - 0.014) * f
        return (r * sin(a), h, r * cos(a) * 0.9 / 1.4), mix(c, blue, 0.24 * groove)

    rings = []
    for j in range(len(section)):
        ring = [vertex(*bank(tau * i / count, j), ink=j <= 5) for i in range(count)]
        if rings:
            join(rings[-1], ring)
        rings.append(ring)
        if j == 5:
            rings[-1] = [vertex(*bank(tau * i / count, j)) for i in range(count)]

    # Project little pads and toes onto the actual triangular surface.
    def surface(x, z):
        high = -1
        for i, j, k in rim:
            (a, b, c), (d, e, f), (u, v, w) = (m["p"][l] for l in (i, j, k))
            det = (d - a) * (w - c) - (f - c) * (u - a)
            if abs(det) < 1e-10:
                continue
            s = ((x - a) * (w - c) - (z - c) * (u - a)) / det
            t = ((d - a) * (z - c) - (f - c) * (x - a)) / det
            if s >= -1e-7 and t >= -1e-7 and s + t <= 1.000001:
                high = max(high, b + s * (e - b) + t * (v - b))
        return high

    rim = m["t"][:]
    for a in [-1.54, 1.41]:
        x, _, z = bank(a, 5)[0]
        for dx, dz, r in [
            (0, 0.016, 0.038),
            (-0.033, -0.018, 0.014),
            (0, -0.032, 0.016),
            (0.033, -0.018, 0.014),
        ]:

            def pat(u, v, w, *, x=x, dx=dx, r=r, z=z, dz=dz):
                X = x + dx + u * r
                Z = z + dz + w * r * 0.74
                return X, surface(X, Z) + v, Z

            spin([(1, 0.002, "e9edfd"), (0.71, 0.004, "98aedb"), (0, 0.006, "bbceee")], 10, place=pat)

    finish()


def crystal():
    begin("crystal")

    def drift(a, j, r, h, c):
        wave = cos(3 * a + 0.53 * sin(a) + 0.4) + 0.32 * sin(2 * a)
        r *= 1 + (0.198, 0.18, 0.17, 0.07, 0)[j] * wave
        h += (0, 0.005, 0.011, 0.004, 0)[j] * wave
        return (r * sin(a), h, r * cos(a)), c

    spin(
        [
            (0.263, -0.039, "e1e9fc"),
            (0.208, 0.006, "ecf2ff"),
            (0.16, 0.033, "f7f8fc"),
            (0.108, 0.073, "aae8ff", 0.4, 8),
            (0, 0.1, "81cffe", 0.4),
        ],
        16,
        bend=drift,
    )
    for a, dx, dz, h, r in [
        (0.2, -0.027, -0.034, 0.45, 0.094),
        (1.42, 0.168, 0.041, 0.315, 0.075),
        (3.7, -0.154, -0.068, 0.274, 0.064),
        (5.5, -0.021, 0.152, 0.244, 0.065),
    ]:

        def tip(i, t, k, *, a=a, dx=dx, dz=dz, h=h, r=r):
            b = a + tau * i / 6
            return (dx * t + r * k * sin(b), 0.036 + (h - 0.036) * t, dz * t + r * k * cos(b))

        for i in range(6):
            c = ["8fc8f2", "4f86d0", "8fc8f2", "dff4ff", "4f86d0", "8fc8f2"][i]
            for lo, hi, u, v, b, t in [
                (0, 0.73, 0.65, 1, "4f86d0", c),
                (0.73, 1, 1, 0.28, mix(c, "dff4ff", 0.27), "dff4ff"),
            ]:
                q = [
                    vertex(tip(j, w, k), col, 0.4 if w == 0 else 0)
                    for j, w, k, col in [(i, lo, u, b), (i + 1, lo, u, b), (i + 1, hi, v, t), (i, hi, v, t)]
                ]
                m["t"].extend([(q[0], q[1], q[2]), (q[0], q[2], q[3])])
        join([vertex(tip(i, 1, 0.28), "f5ffff") for i in range(6)], [vertex((dx, h, dz), "f5ffff")])
    finish()


def scarf():
    begin("scarf_rock")

    # Roll the snow over the shoulder of the rock on one uninterrupted hull.
    def pillow(a, j, r, h, c):
        f = min(1, max(0, (h - 0.32) * 12))
        r *= 1 + f * (0.03 * sin(5 * a) + 0.02 * cos(3 * a))
        return (r * sin(a) + 0.012 * sin(10 * h), h + f * 0.012 * sin(4 * a) * r / 0.22, r * cos(a) * 0.85), c

    spin(
        [
            (0, -0.17, foot),
            (0.246, -0.09, foot),
            (0.325, 0.021, side),
            (0.345, 0.135, sun),
            (0.335, 0.21, side),
            (0.307, 0.285, foot),
            (0.268, 0.35, sun),
            (0.249, 0.365, side),
            (0.254, 0.372, lilac),
            (0.253, 0.388, frost),
            (0.205, 0.427, snow),
            (0.134, 0.445, snow),
            (0, 0.45, snow),
        ],
        32,
        True,
        bend=pillow,
    )
    dark = "366ba4"

    # Rounded wool roll with raised ribs and a continuous ivory band.
    def wool(a, j, r, y, c):
        rib = cos(a * 16)
        r += 0.003 * rib
        return (r * sin(a), y - 0.021 * cos(a) + 0.009 * sin(2 * a), 0.86 * r * cos(a)), mix(
            c, dark, 0.215 * (1 - rib)
        )

    spin(
        [(0.29, 0.21, dark), (0.351, 0.206, dark), (0.372, 0.231, sky), (0.37, 0.265, sky)],
        48,
        True,
        bend=wool,
    )
    spin([(0.37, 0.265, cream), (0.353, 0.302, cream)], 48, True, bend=wool)
    spin(
        [
            (0.353, 0.302, sky),
            (0.333, 0.345, "8dcaf0"),
            (0.298, 0.351, sky),
            (0.231, 0.33, dark),
            (0.29, 0.21, dark),
        ],
        48,
        True,
        bend=wool,
    )

    # Two rolls cross diagonally at the pinched centre.
    def roll(x, y, z, w, h, d, tilt):
        def place(u, v, t):
            return (
                x + u * w * cos(tilt) - v * h * sin(tilt),
                y + u * w * sin(tilt) + v * h * cos(tilt),
                z + t * d,
            )

        spin(
            [
                (0, -1, dark),
                (0.64, -0.84, dark),
                (0.95, -0.55, sky),
                (0.965, -0.38, "5493ce"),
                (1, -0.17, "82c7f3"),
                (0.96, 0.04, "5494c6"),
                (1, 0.29, "8bcafa"),
                (0.91, 0.56, sky),
                (0.64, 0.85, "83c2f3"),
                (0, 1, sky),
            ],
            16,
            True,
            place,
        )

    roll(-0.009, 0.257, 0.333, 0.134, 0.071, 0.066, -0.45)
    roll(0.017, 0.264, 0.397, 0.057, 0.099, 0.054, -0.68)

    def fringe(long):
        # Cross-section across each folded end, from the hem up to the knot.
        d = 1 if long else -1
        low = 0.061 if long else 0.116

        def end(x, y, z):
            f = (y - low) / (0.262 - low)
            return (
                0.018 + d * (0.109 * (1 - f) + 0.016 * sin(pi * f)) + x,
                y,
                (0.35 if long else 0.327) + 0.028 * (1 - f) ** 2 + z + d * x * 0.17,
            )

        for i in [-1, 0, 1]:
            x, y, z = end(i * 0.042, low - 0.022, 0)
            blob((x, y, z), (0.019, 0.029, 0.015), ("d09161", "ffe7b3", cream), 7, True, tilt=0.11 * i)

        def row(y, c):
            return [
                vertex(
                    end(0.063 * x * (1 - 0.25 * max(0, (y - 0.184) / 0.078)), y, 0.026 * z),
                    mix(c, dark, 0.25 * (1 - z)),
                    ink=True,
                )
                for x, z in [
                    (0, 1),
                    (0.78, 0.91),
                    (1, 0.51),
                    (1, -0.49),
                    (0.78, -0.86),
                    (0, -1),
                    (-0.78, -0.86),
                    (-1, -0.49),
                    (-1, 0.51),
                    (-0.78, 0.91),
                ]
            ]

        y = low
        join([vertex(end(0, y, 0), dark, ink=True)], row(y, sky))
        for dy, c in [
            (0.023, sky),
            (0.028, cream),
            (0.021, coral if long else sky),
            (0.027, cream if long else sky),
            (0.262 - low - 0.099, sky),
        ]:
            join(row(y, c), row(y + dy, c))
            y += dy
        join(row(y, sky), [vertex(end(0, y, 0), sky, ink=True)])

    fringe(False)
    finish()
    begin("scarf_sway")
    fringe(True)
    finish()


def cairn():
    # Metres at the summit's H=15. Seat the top stone inside the existing brass crown.
    stack = [
        (2.31, 1, 0, 0, 1.29, 22),
        (1.95, 2.9, 0.15, -0.1, 1.1, 24),
        (1.62, 4.55, -0.12, 0.1, 0.94, 20),
        (1.32, 5.95, 0.1, 0, 0.76, 18),
        (1, 7.15, -0.05, 0.08, 0.59, 16),
    ]
    begin("cairn_stones")
    for i, (R, y, x, z, h, n) in enumerate(stack):

        def stone(a, j, r, b, c, *, i=i, R=R, x=x, y=y, z=z, h=h):
            # Broad contact patches above and below, snow curls past the equator.
            drip = (0.5 + 0.5 * cos(5 * a + i + 0.43 * sin(3 * a))) ** 4
            skirt = 0.095 * sin(3 * a + 2 * i) - 0.32 * drip
            b += skirt * [0, 0, 0, 0, 0.04, 0.9, 1, 0.38, 0.08, 0][j]
            r *= 1 + 0.034 * sin(3 * a + i) + 0.028 * cos(2 * a - 1.2 * i)
            lean = 0.115 * r * sin(a + i * 2.1)
            return (x + R * r * sin(a), y + h * (b + lean), z + R * r * cos(a) * 0.94), c

        spin(
            [
                (0, -1, foot),
                (0.54, -0.917, foot, 0, n // 2),
                (0.825, -0.69, side),
                (0.963, -0.37, side),
                (1, -0.048, sun),
                (0.956, 0.318, "8d7f98"),
                (0.992, 0.425, lilac),
                (0.908, 0.725, snow),
                (0.65, 0.923, snow, 0, n // 2),
                (0, 1, snow),
            ],
            n,
            True,
            bend=stone,
        )
    finish()

    begin("cairn_rope")
    R, y, x, z, h, n = stack[1]

    def point(a, dy=0, d=0):
        r = 1 + 0.034 * sin(3 * a + 1) + 0.028 * cos(2 * a - 1.2)
        k = 0.115 * r * sin(a + 2.1)
        radius = R * r + 0.019 + d
        return (
            x + radius * sin(a),
            y + h * k + 0.026 - 0.079 * (1 - cos(6 * a)) + dy,
            z + 0.94 * radius * cos(a),
        )

    rings = []
    for i in range(36):
        a = tau * i / 36
        rings.append(
            [
                vertex(point(a, 0.04 * cos(t), 0.04 * sin(t)), c)
                for t, c in [(0, "ffe1a5"), (pi / 2, "e7ab54"), (pi, "99593f"), (1.5 * pi, "966446")]
            ]
        )
    for i, ring in enumerate(rings):
        join(rings[i - 1], ring)

    for i in range(12):
        a = tau * (i + 0.5) / 12
        c = ["489ee4", cream, coral, cream][i % 4]
        # Folded cloth follows the rope, then falls away from the receding belly.
        pos = [
            point(a + u, dy, d)
            for u, dy, d in [
                (-0.177, 0, 0.022),
                (0, 0, 0.028),
                (0.177, 0, 0.022),
                (-0.136, -0.29, 0.056),
                (0, -0.33, 0.146),
                (0.136, -0.29, 0.056),
                (0.03, -0.8 + 0.065 * sin(i * 4), 0.135),
            ]
        ]
        for inds in [(0, 3, 1), (1, 3, 4), (1, 4, 2), (2, 4, 5), (3, 6, 4), (4, 6, 5)]:
            for tri in [inds, inds[::-1]]:
                m["t"].append(tuple(vertex(pos[j], mix(c, foot, 0.16 if j in (0, 3) else 0)) for j in tri))
    finish()


if __name__ == "__main__":
    spring()
    cradle()
    crystal()
    scarf()
    cairn()
    # KIT.md grants 1.6x on close-up silhouettes. Scattered crystals retain the original cap.
    for limit, names in [
        (4160, ["heal_spring"]),
        (1920, ["snow_cradle"]),
        (220, ["crystal"]),
        (2560, ["scarf_rock", "scarf_sway"]),
        (3500, ["cairn_stones", "cairn_rope"]),
    ]:
        assert sum(len(parts[name]["t"]) for name in names) <= limit, names
    for name, part in parts.items():
        print(name, len(part["t"]), "triangles")
    script = Path(__file__).resolve().with_name("pack.mjs")
    with TemporaryDirectory(dir=Path.cwd()) as d:
        Path(d, "mesh.json").write_text(json.dumps(parts))
        subprocess.run(["node", script, d], check=True, cwd=script.parents[3])
