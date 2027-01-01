"""Cloudbell Gardens. Indexed Y-up surfaces. Ring helpers from tools/art/woods."""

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
            a, b = (diff(m["p"][tri[(j + l) % 3]], m["p"][k]) for l in (1, 2))
            u = cross(a, b)
            angle = atan2(hypot(*u), sum(x * y for x, y in zip(a, b)))
            for l, v in enumerate(unit(u)):
                sums[k][l] += angle * v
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


def plus(a, b):
    return tuple(x + y for x, y in zip(a, b))


def scale(a, r):
    return tuple(x * r for x in a)


def radial(a, r, h):
    return r * sin(a), h, r * cos(a)


def sweep(points, radii, colors, n, ink=False, glow=0):
    prev = None
    axis = (1, 0, 0)
    for i, (p, r, c) in enumerate(zip(points, radii, colors)):
        along = unit(diff(points[min(i + 1, len(points) - 1)], points[max(0, i - 1)]))
        side = unit(cross(axis, along))
        axis = cross(along, side)
        ring = []
        for j in range(n if r else 1):
            a = tau * j / n
            q = plus(scale(axis, r * sin(a)), scale(side, r * cos(a)))
            ring.append(vertex(plus(p, q), c, glow, ink))
        if prev:
            join(prev, ring)
        prev = ring


def oval(p, size, c, n=7, levels=4, glow=0, ink=False):
    def pos(x, y, z):
        return plus(p, (x * size[0], y * size[1], z * size[2]))

    spin(
        [
            (sin(pi * j / levels) if j < levels else 0, -cos(pi * j / levels), c, glow)
            for j in range(levels + 1)
        ],
        n,
        ink,
        pos,
    )


def wisteria(name, high, body, shade):
    begin("wisteria_" + name)

    # Wind flutes up the bole, with two rolled collars just above the flare.
    def twist(a, j, r, y, c):
        f = sin(5 * a + y * 0.9)
        return radial(a, r * (1 + (0.12 if j < 2 else 0.032) * f), y), mix(c, "cd7062", 0.13 * (1 + f))

    spin(
        [
            (0, -0.1, "77354b"),
            (0.76, -0.08, "783843"),
            (0.47, 0.34, "833c48"),
            (0.328, 0.81, "a64b47"),
            (0.301, 1.15, "9c4145"),
            (0.262, 2.18, "8a4245"),
            (0.155, 3.84, "72344c"),
            (0, 4.14, "77384c"),
        ],
        12,
        True,
        bend=twist,
    )
    for h, r, c in [(0.86, 0.373, "f15448"), (0.99, 0.355, "ffbd37")]:
        spin(
            [
                (r - 0.083, h - 0.056, c),
                (r, h - 0.038, c, 0.09),
                (r, h + 0.023, c, 0.16),
                (r - 0.07, h + 0.064, "ffe6a1", 0.1),
            ],
            12,
        )

    def moss(a, j, r, h, c):
        v = sin(5 * a + 0.6) + 0.42 * cos(8 * a)
        return radial(a, r * (1 + 0.069 * v), h + 0.048 * v * r), mix(c, "bad963", 0.24 + 0.13 * v)

    spin(
        [
            (1.01, -0.085, "41845d"),
            (1.02, 0.062, "509c62"),
            (0.86, 0.23, "86c653"),
            (0.56, 0.31, "88bb64"),
            (0.28, 0.26, "488854"),
        ],
        20,
        bend=moss,
    )

    def head(center, width, depth, tall, phase, cap):
        # Keep the hems deep and scalloped. The diagonal rake of the
        # scallops continues from the lower edge into the lit shoulder.
        def bend(a, j, r, h, c):
            f = sin(5 * a + phase + 0.68 * h) + 0.53 * sin(3 * a - phase)
            b = (1 - h * h) * (0.016 if cap else 0.038)
            v = h + f * b * (0.3 if h > 0 else 2.25)
            u = r * (1 + b * f)
            return (width * u * sin(a), tall * v, depth * u * cos(a)), mix(c, high, (0.06 + 0.043 * f) * r)

        spin(
            [
                (0, -1, shade, 0.18),
                (0.49, -0.88, shade, 0.14, 10),
                (0.76, -0.71, mix(shade, body, 0.26), 0.145, 16),
                (0.932, -0.417, mix(shade, body, 0.57), 0.135),
                (1, -0.08, body, 0.066),
                (0.958, 0.296, body, 0.045),
                (0.83, 0.561, mix(body, high, 0.58), 0.07, 18),
                (0.65, 0.773, high, 0.029, 16),
                (0.36, 0.934, high, 0.026, 10),
                (0, 1, high, 0.027),
            ],
            24 if not cap else 28,
            True,
            lambda x, y, z: plus(center, (x, y, z)),
            bend,
        )

    start = len(m["t"])
    pads = []
    for i in range(6):
        a = i * tau / 6 + 0.11 * sin(i * 4)
        h = [4.02, 4.53, 3.91, 4.47, 4.05, 4.33][i]
        r = [1.67, 1.52, 1.49, 1.72, 1.64, 1.51][i]
        p = radial(a, r, h)
        sweep(
            [(0, 1.38, 0), radial(a - 0.16, 0.52, 2.39), radial(a, 1.31, 2.82), radial(a, r, 3.26), p],
            [0.166, 0.157, 0.129, 0.095, 0.067],
            ["753347", "9f4c49", "a3524a", "8d414a", "73354a"],
            6,
        )
        pads.append((a, h, r))
        head(p, 1.47 + 0.135 * cos(2 * i), 1.42 + 0.12 * sin(4 * i), 1.01 + 0.092 * sin(i * 5), i, False)
    head((-0.16, 5.05, 0.06), 2.08, 1.93, 1.16, 1, True)
    end = len(m["t"])

    # Intersect a vertical line with the actual folded hem. This seeds the
    # hanging stems below and the little groups of blossom strokes above.
    def surface(x, z, top):
        hits = []
        for ia, ib, ic in m["t"][start:end]:
            p, q, t = (m["p"][idx] for idx in (ia, ib, ic))
            if x < min(p[0], q[0], t[0]) or x > max(p[0], q[0], t[0]):
                continue
            a, b = diff(q, p), diff(t, p)
            det = cross(a, b)[1]
            if abs(det) < 1e-8:
                continue
            delta = diff((x, 0, z), p)
            u = cross(delta, b)[1] / det
            v = cross(a, delta)[1] / det
            if min(u, v, 1 - u - v) >= 0:
                hits.append(p[1] + a[1] * u + b[1] * v)
        return (max if top else min)(hits)

    for k, (a, h, r) in enumerate(pads + [(1, 5.05, 0.25), (4, 5.05, 0.23)]):
        d = r + (1.11 if k % 2 else 1.23) if k < 6 else 1.21
        for u, v, w in [(0, 0, 0.105), (-0.106, 0.03, 0.087), (0.091, 0.051, 0.069)]:
            x, _, z = radial(a + u / d, d + v, 0)
            oval((x, surface(x, z, True), z), (w, 0.54 * w, 0.8 * w), high, 5, 2, 0.052)

    def spray(x, z, length, i):
        y = surface(x, z, False)
        h = y - 0.085
        sweep([(x, h - 0.124, z), (x, y + 0.139, z)], [0.013, 0.017], ["549355", "50815b"], 3)
        n = 8 if length > 1.33 else 7 if length > 1.17 else 6
        step = length / n
        width = 0.128 + 0.012 * cos(i * 3.87)

        def center(t):
            return (
                x + 0.043 * t * t + 0.041 * t * sin(i * 3 + 2.1 * t),
                h - length * t,
                z + 0.077 * t * t * cos(i),
            )

        prev = [vertex(center(1.034), high, 0.176)]
        # Alternate the five petals of successive whorls. Each lip shares
        # its underside with the shoulder of the next flower down.
        for k in range(n - 1, -1, -1):
            t = k / (n - 1)
            phase = i * 1.87 + 0.49 * (k % 2) + 0.094 * sin(4 * k + i)
            c = mix(body, high, t**0.73)
            w = width * (1 - 0.673 * t**1.39)
            tip = center((k + 0.67) / n)
            ring = []
            for j in range(10):
                a = phase + tau * j / 10
                lobe = j % 2 == 0
                pt = plus(
                    tip,
                    radial(
                        a,
                        w * (1 if lobe else 0.779),
                        step * (-0.078 if lobe else 0.224) + 0.083 * step * cos(a + 2 * k),
                    ),
                )
                col = mix(c, high, 0.092) if lobe else mix(c, shade, 0.29)
                ring.append(vertex(pt, col, 0.103 + 0.081 * t, n=unit(radial(a, 1, 0.17 if lobe else -0.44))))
            join(prev, ring)
            neck = [
                vertex(
                    plus(center((k + 0.105) / n), radial(phase + tau * j / 5 - 0.104, w * 0.735, 0)),
                    mix(c, shade, 0.29),
                    0.064 + 0.07 * t,
                    n=unit(radial(phase + tau * j / 5 - 0.104, 0.936, -0.352)),
                )
                for j in range(5)
            ]
            join(ring, neck)
            prev = neck
        join(prev, [vertex(center(-0.009), body, 0.046)])

    lengths = [
        [1.34, 0.85, 0.62],
        [0.96, 1.14, 0.67],
        [0.74, 1.17, 0.88],
        [1.02, 1.29, 0.71],
        [1.24, 0.87, 0.66],
        [0.78, 1.19, 0.92],
    ]
    for i, (a, h, r) in enumerate(pads):
        for j, length in enumerate(lengths[i]):
            # Three shorter sprays sit just inside a longer neighbour.
            ang = a + [-0.28, 0.22, 0.09 if i % 2 else -0.048][j]
            d = r + [0.948, 1.075, 0.862 if i % 2 else 0.525][j]
            x, _, z = radial(ang, d, 0)
            spray(x, z, length, i * 3 + j)


def skirt():
    begin("isle_skirt")
    # Rolling strata on one continuous skin. The two shelves break at
    # different longitudes, then tuck into broad overhanging lobes.
    deep, body, light = "6f6088", "957f9c", "b79bb0"

    def fold(a, j, r, y, c):
        t = min(1, max(0, (-y - 0.115) * 5.3))
        l = 0.55 * sin(5 * a + 3 * y) + 0.31 * sin(8 * a - 2 * y) + 0.14 * sin(11 * a + 0.7)
        d = 0.58 * cos(3 * a + 1) + 0.29 * sin(7 * a + 3 * y) + 0.13 * cos(10 * a)
        v = y + t * (0.087 * d + 0.047 * l) * r
        u = r * (1 + t * (0.069 * l + 0.034 * d))
        return plus(radial(a, u, v), (-0.087 * t * (1 - r), 0, 0.09 * t * (1 - r))), mix(
            c, light, 0.14 * t * (1 + l)
        )

    spin(
        [
            (0, -0.68, deep),
            (0.24, -0.65, deep, 0, 18),
            (0.405, -0.584, body, 0, 27),
            (0.474, -0.533, "8e7999"),
            (0.48, -0.518, "716088"),
            (0.55, -0.502, "b299b1"),
            (0.673, -0.462, body),
            (0.732, -0.407, "877593"),
            (0.74, -0.39, "6f6088"),
            (0.786, -0.373, "b79bb0"),
            (0.903, -0.32, "977e9b"),
            (0.965, -0.232, light),
            (0.991, -0.154, body),
            (0.997, -0.087, body),
            (0, -0.08, body),
        ],
        36,
        True,
        bend=fold,
    )

    def stone(x, y, z, w, h, d, ph, n):
        def shape(a, j, r, v, c):
            q = r * (1 + 0.06 * sin(3 * a + ph + v))
            return (x + w * (q * sin(a) + v * 0.18), y + h * v, z + d * q * cos(a)), c

        spin(
            [
                (0, -1, deep),
                (0.55, -0.874, "78698e"),
                (0.949, -0.489, "8c7999"),
                (1, 0.21, "a38aa3"),
                (0.78, 0.79, light),
                (0, 1, body),
            ],
            n,
            True,
            bend=shape,
        )

    for k, args in enumerate(
        [
            (-0.12, -0.636, 0.1, 0.22, 0.223, 0.24),
            (0.193, -0.57, 0.048, 0.184, 0.21, 0.175),
            (-0.012, -0.565, -0.214, 0.21, 0.169, 0.165),
        ]
    ):
        stone(*args, k, 12)
    for a, r, y, w, h, d in [
        (0.45, 0.699, -0.288, 0.30, 0.24, 0.29),
        (2.63, 0.636, -0.334, 0.264, 0.253, 0.36),
        (4.23, 0.689, -0.311, 0.31, 0.267, 0.288),
        (5.31, 0.772, -0.282, 0.224, 0.192, 0.23),
    ]:
        x, _, z = radial(a, r, y)
        stone(x, y, z, w, h, d, a, 11)

    # Hide both lips in the existing vertical edging and the turf. A shallow
    # upper roll lets the player see the first plank right over the join.
    def hem(a, j, r, y, c):
        f = 0.51 * sin(13 * a) + 0.27 * sin(7 * a + 0.4) + 0.22 * sin(19 * a)
        return radial(
            a, r + (0.008 * f if j in (1, 2, 3) else 0), y + (0.003 * f if j in (1, 2) else 0.00043 * f)
        ), mix(c, "85c459", 0.32 + 0.32 * f)

    spin(
        [
            (0.998, -0.026, "4d9357"),
            (1.042, -0.024, "519e62"),
            (1.054, -0.011, "66b36c"),
            (1.046, -0.003, "85c459"),
            (1.038, 0.0017, "71bd70"),
            (0.986, -0.004, "71bd70"),
        ],
        66,
        bend=hem,
    )

    begin("isle_vines")
    # Stems bend away from the trim. Each leaf has a raised midrib and
    # rounded lobes. Offset opposite leaves slightly along the same stem.
    for i, k in enumerate([2, 10, 18, 26, 34, 42, 50]):
        a = tau * k / 56

        def at(t):
            return radial(
                a + 0.019 * sin(5 * t + i),
                1.033 + 0.036 * sin(2.53 * t),
                -0.011 - (0.124 + 0.062 * (0.5 + 0.5 * cos(4 * i))) * t,
            )

        spine = [at(j / 3) for j in range(4)]
        sweep(spine, [0.006, 0.005, 0.004, 0.002], ["6a9e51", "539758", "4c8661", "3c7863"], 3)
        for j in range(2 if i % 3 else 3):
            for side in [-1, 1]:
                u = (j + 0.32 + 0.16 * side) / (2 if i % 3 else 3)
                seg = int(3 * u)
                base = plus(spine[seg], scale(diff(spine[seg + 1], spine[seg]), 3 * u - seg))
                w = (0.031 - 0.004 * j) * side

                def leaf(x, y, z):
                    return plus(
                        base,
                        plus(
                            radial(a, 0.021 * y + 0.014 * z, -0.043 * y + 0.009 * z),
                            radial(a + pi / 2, w * y + 0.021 * x, 0),
                        ),
                    )

                c = ["92ce61", "56b874", "398d69", "337568"][j]
                # The stalk is the top of the leaf.
                root = vertex(leaf(0, 0, 0), c)
                tip = vertex(leaf(0, 1.35, 0), mix(c, "bee26a", 0.26))
                prev = [tip]
                for h, b in [(0.86, 0.82), (0.41, 1)]:
                    ring = [
                        vertex(
                            leaf(b * sin(tau * q / 5), h, b * cos(tau * q / 5)),
                            mix(c, "afe966", 0.24) if q in [0, 4] else c,
                        )
                        for q in range(5)
                    ]
                    join(prev, ring)
                    prev = ring
                join(prev, [root])


def clouds():
    # Sweep the outside of a smooth union, so there are no interpenetrating
    # sphere seams, even in the light. The spine runs down the long axis.
    for key, lobes in {
        "a": [
            (-0.63, 0.42, 0.04, 1.03, 1.03, 1),
            (0.54, 0.21, -0.04, 1.05, 0.76, 1.04),
            (-1.43, 0.14, 0.07, 0.83, 0.64, 0.83),
            (1.42, 0.04, 0.08, 0.81, 0.55, 0.73),
            (-0.26, 0.59, 0.68, 0.65, 0.62, 0.68),
            (-1.16, 0.7, -0.41, 0.57, 0.64, 0.55),
        ],
        "b": [
            (0.51, 0.43, -0.06, 1.18, 1.04, 1.07),
            (-0.79, 0.22, 0, 1.15, 0.81, 1),
            (-1.62, 0.1, -0.07, 0.74, 0.56, 0.69),
            (1.47, 0.15, 0.04, 0.86, 0.68, 0.92),
            (0.96, 0.48, 0.58, 0.62, 0.69, 0.62),
            (-0.16, 0.59, -0.57, 0.59, 0.57, 0.55),
        ],
        "c": [
            (-0.35, 0.33, -0.12, 1.39, 1.06, 1.03),
            (0.97, 0.2, 0.07, 1.17, 0.72, 0.98),
            (-1.48, 0.21, 0, 0.76, 0.65, 0.75),
            (-0.89, 0.44, 0.6, 0.74, 0.68, 0.63),
            (0.24, 0.51, 0.56, 0.62, 0.53, 0.55),
        ],
    }.items():
        begin("cloud_" + key)

        def field(x, y, z):
            d = 10
            for a, b, c, u, v, w in lobes + [(0, -0.044, 0, 2.07, 0.59, 1.05)]:
                e = (hypot((x - a) / u, (y - b) / v, (z - c) / w) - 1) * min(u, v, w)
                d = min(d, e) - max(0.14 - abs(d - e), 0) ** 2 / 0.56
            return d

        # Map local +Y to world X. Nonuniform latitudes round the ends.
        prev = None
        for j in range(25):
            lat = (j - 12) / 12
            ring = []
            n = 1 if abs(lat) == 1 else (9 if abs(lat) > 0.85 else 13)
            for i in range(n):
                a = tau * i / n
                axis = sin(lat * pi * 0.5)
                rad = cos(lat * pi * 0.5)
                ray = 2.28 * axis, -rad * sin(a), rad * cos(a)
                origin = 0, 0.15, 0
                lo, hi = 0, 2
                for _ in range(14):
                    t = (lo + hi) * 0.5
                    p = plus(origin, scale(ray, t))
                    if field(*p) > 0:
                        hi = t
                    else:
                        lo = t
                normal = unit(
                    [
                        field(*plus(p, delta)) - field(*diff(p, delta))
                        for delta in [(0.084, 0, 0), (0, 0.084, 0), (0, 0, 0.084)]
                    ]
                )
                nx, ny, nz = normal
                light = ny * 0.67 - nx * 0.32 + nz * 0.16 + p[1] * 0.123
                c = (
                    mix("ffb7a5", "fff3c9", min(1, (light - 0.19) * 1.6))
                    if light > 0.19
                    else mix("aa8ac3", "ffb7a5", max(0, (light + 0.61) * 1.25))
                )
                ring.append(vertex(p, c, n=normal))
            if prev:
                join(prev, ring)
            prev = ring


def skerry(name):
    begin("skerry_" + name)

    def facets(a, j, r, y, c):
        f = 0.062 * sin(3 * a + j * 0.24) + 0.034 * cos(5 * a)
        return plus(radial(a, r * (1 + f), y + 0.48 * f * r), (0.138 * y, 0, -0.066 * y)), c

    spin(
        [
            (0, -1.08, "786b96"),
            (0.28, -0.98, "84769b"),
            (0.46, -0.68, "a28ca9"),
            (0.71, -0.58, "8e80a1"),
            (0.87, -0.32, "bba0b1"),
            (1, -0.13, "baa4b2"),
            (1, -0.015, "a6c894"),
            (0.86, 0.092, "c4d791"),
            (0, 0.118, "9abf91"),
        ],
        14,
        bend=facets,
    )
    oval((0.317, -0.48, 0.062), (0.36, 0.39, 0.39), "9e8ba7", 8, 5)
    oval((-0.47, -0.346, -0.13), (0.358, 0.351, 0.381), "af98aa", 8, 4)

    def hoop(radius, h, w, vertical):
        rings = []
        for j in range(24):
            a = tau * j / 24
            ring = []
            for k in range(5):
                b = tau * k / 5
                x, y, z = radial(a, radius + w * cos(b), w * sin(b))
                p = (x, h + z, -y) if vertical else (x, h + y + 0.26 * x + 0.21 * z, z)
                ring.append(vertex(p, "ffe6a0" if k < 3 else "df9766", 0.21))
            rings.append(ring)
        for j in range(24):
            join(rings[j], rings[j - 1])

    if name == "tower":
        spin(
            [
                (0.296, 0.04, "b78183"),
                (0.249, 0.295, "f5cb94"),
                (0.148, 1.31, "ffe9bc"),
                (0.226, 1.34, "6cb5ae"),
                (0.236, 1.43, "ffe59a"),
                (0.315, 1.46, "479b99"),
                (0.126, 1.79, "5bb2ab"),
                (0.039, 1.986, "ffdd88"),
                (0, 2.054, "fff3bd", 0.52),
            ],
            8,
        )
        hoop(0.817, 1.062, 0.046, False)
        sweep([(-0.817, 0.85, 0), (0.817, 1.274, 0)], [0.026, 0.026], ["efb466", "ffdc8c"], 4)
        oval((0, 2.016, 0), (0.089, 0.109, 0.089), "ffe890", 6, 3, 0.62)
    if name == "ring":
        hoop(0.696, 0.751, 0.101, True)
        for d in [-1, 1]:
            oval((d * 0.369, 0.128, 0), (0.182, 0.217, 0.187), "dca17f", 6, 3)
        sweep([(0, 1.44, 0), (0, 1.054, 0)], [0.022, 0.021], ["ffcf87", "ffde98"], 5)
        center = vertex((0, 0.812, -0.087), "fffbba", 0.45)
        back = vertex((0, 0.812, 0.087), "fffbba", 0.45)
        ring = []
        for j in range(10):
            a = tau * j / 10
            r = 0.355 if j % 2 == 0 else 0.168
            ring.append(vertex((r * sin(a), 0.812 + r * cos(a), 0), "ffce72", 0.36))
        join([back], ring)
        join(ring, [center])
    if name == "trees":
        for s, h, w, c in [(-1, 0.849, 0.548, "ffb991"), (1, 0.614, 0.412, "ee9bab")]:
            x = 0.413 * s
            sweep(
                [(x, 0.04, 0), (x * 0.86, 0.352, 0), (x, h, 0)],
                [0.104, 0.072, 0.04],
                ["a15a62", "b5786a", "ac726d"],
                6,
            )
            oval((x, h, 0), (w, 0.72 * w, 0.84 * w), c, 9, 5, 0.08)
            for d in [-1, 1]:
                oval((x + d * w * 0.59, h - w * 0.26, -0.04), (0.61 * w, 0.46 * w, 0.57 * w), c, 6, 3, 0.09)
                oval(
                    (x + d * w * 0.72, h - w * 0.62, -0.13),
                    (0.13 * w, 0.45 * w, 0.115 * w),
                    "ffdab1",
                    5,
                    3,
                    0.18,
                )
    if name == "fall":
        for x, h, w in [(-0.38, 0.2, 0.33), (0.27, 0.32, 0.429), (0.681, 0.16, 0.198)]:
            oval((x, h, 0.04), (w, h + 0.07, w), "a5c493", 8, 4)
        flow = [
            (0.05, 0.095, -0.44),
            (0.03, 0.133, -0.874),
            (0, 0.057, -1.046),
            (0, -0.16, -1.133),
            (0.024, -0.71, -1.176),
            (0.11, -1.74, -1.237),
            (0.26, -2.69, -1.3),
        ]
        sweep(
            flow,
            [0.131, 0.114, 0.118, 0.101, 0.086, 0.052, 0],
            ["75c4c3", "8de2d4", "fffbcc", "a5eada", "98dfdc", "bfe9df", "f5dbda"],
            8,
            glow=0.27,
        )
        for i in range(3):
            oval((0.026 + i * 0.134, -2.4 - i * 0.31, -1.208), (0.046, 0.107, 0.041), "fbead7", 6, 3, 0.29)


if __name__ == "__main__":
    wisteria("pink", "ffb0cd", "f27fae", "b9507f")
    wisteria("peach", "ffb98f", "f88a62", "c2543f")
    wisteria("mint", "a5ecc8", "5cc9a0", "2f8f7c")
    wisteria("iris", "c9b3ff", "9a7ff0", "6550b5")
    skirt()
    clouds()
    for style in ["tower", "ring", "trees", "fall"]:
        skerry(style)
    for name, m in parts.items():
        finish()
        # The second Cloudbell brief gives the flowers a 6500-triangle tree budget.
        limit = {"isle_skirt": 2200, "isle_vines": 900}.get(
            name, {"wisteria": 6500, "cloud": 600, "skerry": 700}.get(name.split("_")[0])
        )
        print(name, len(m["t"]), "of", limit, "hull", sum(m["i"][f[0]] for f in m["t"]), flush=True)
        assert len(m["t"]) <= limit
    with TemporaryDirectory() as d:
        Path(d, "mesh.json").write_text(json.dumps(parts))
        subprocess.run(["node", Path(__file__).resolve().with_name("pack.mjs"), d], check=True)
