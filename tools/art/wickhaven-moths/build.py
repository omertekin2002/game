"""Wickhaven moon moths. Surfaces in the original moth rig frame (+Y up, +Z front)."""

import json
import subprocess
import tempfile
from collections import Counter
from math import atan2, cos, hypot, pi, sin, sqrt, tau
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
CREAM, SHADE, PEACH = "fff0d8", "cfae9c", "ead2b8"
GOLD, LIT, BRASS = "e9ad42", "ffe5a1", "a66935"
PLUM, HEM, DARK = "6a4a8c", "8d6ab0", "492f60"
# Exact colour keys, replaced by the rig after meshopt packing.
WING, EDGE, SPOT, DEW, TIP = "ff0000", "00ff00", "0000ff", "00ffff", "ff00ff"
Z = (0, 0, 1)
Y = (0, 1, 0)
X = (1, 0, 0)
meshes = {}


def sub(a, b):
    return tuple(x - y for x, y in zip(a, b))


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def cross(a, b):
    x, y, z = a
    i, j, k = b
    return (y * k - z * j, z * i - x * k, x * j - y * i)


def norm(v):
    d = sqrt(dot(v, v))
    return tuple(x / d for x in v)


def rgb(c):
    return tuple(int(c[i : i + 2], 16) / 255 for i in (0, 2, 4)) if isinstance(c, str) else c


def mix(c, d, t):
    return tuple(a + (b - a) * t for a, b in zip(rgb(c), rgb(d)))


def linear(x):
    return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4


def start(name, origin=(0, 0, 0)):
    global vertices, indices, lookup, pivot, side
    vertices, indices, lookup, pivot, side = [], [], {}, origin, 1
    meshes[name] = {"vertices": vertices, "indices": indices}


def v(p, n, c, g=0, ink=0):
    x, y, z = sub(p, pivot)
    a, b, d = norm(n)
    key = tuple(round(k, 6) for k in (x, y, z * side, a, b, d * side, *map(linear, rgb(c)), g, ink))
    if key not in lookup:
        lookup[key] = len(vertices)
        vertices.append(key)
    return lookup[key]


def face(a, b, c, *more):
    p, q, r = (vertices[i] for i in (a, b, c))
    normal = cross(sub(q[:3], p[:3]), sub(r[:3], p[:3]))
    s = dot(normal, tuple(sum(t) for t in zip(p[3:6], q[3:6], r[3:6])))
    if abs(s) > 1e-11:
        indices.extend((a, b, c) if s > 0 else (a, c, b))
    if more:
        face(a, c, *more)


def stitch(a, b, closed=True):
    for j in range(0 if closed else 1, len(a)):
        face(a[j - 1], a[j], b[j], b[j - 1])


def angles(n):
    return (i * tau / n for i in range(n))


def check(vs, idx):
    # The packer snaps positions to this grid. Check after rounding, including
    # joins between adjacent bands of different colours.
    points = [tuple(round(x * 16384) for x in vertex[:3]) for vertex in vs]
    edges = Counter()
    for i, j, k in zip(idx[::3], idx[1::3], idx[2::3]):
        a, b, c = points[i], points[j], points[k]
        assert any(cross(sub(b, a), sub(c, a))), "zero area after packing"
        assert vs[i][-1] == vs[j][-1] == vs[k][-1]
        if vs[i][-1]:
            edges.update([(a, b), (b, c), (c, a)])
    assert all(edges[q, p] == count for (p, q), count in edges.items()), "open ink hull"


def add(*vectors):
    return tuple(map(sum, zip(*vectors)))


def mul(a, f):
    return tuple(x * f for x in a)


def axes(heading, bank):
    """Tangent, up and outward at a bearing on the body, tilted about the tangent."""
    t, r = (cos(heading), 0, -sin(heading)), (sin(heading), 0, cos(heading))
    return t, add(mul(Y, cos(bank)), mul(r, -sin(bank))), add(mul(r, cos(bank)), mul(Y, sin(bank)))


def span(frame, *values):
    return add(*(mul(ax, value) for ax, value in zip(frame, values)))


def oval(center, radii, color, n=14, rings=6, frame=(X, Y, Z), ink=0, glow=0):
    old = None
    for j in range(rings + 1):
        a = pi * (j / rings - 0.5)
        row = []
        for t in angles(n):
            d = cos(a) * sin(t), sin(a), cos(a) * cos(t)
            p = add(center, span(frame, *(w * r for w, r in zip(d, radii))))
            normal = span(frame, *(w / r for w, r in zip(d, radii)))
            row.append(v(p, normal, color(d) if callable(color) else color, glow, ink))
        if old:
            stitch(old, row)
        old = row


def turn(n, profile, at, ink=1):
    """Turn a profile with hand-placed highlights and optional azimuth modulation."""
    last = None
    for i, (r, h, c, *extra) in enumerate(profile):
        p = profile[max(i - 1, 0)]
        q = profile[min(i + 1, len(profile) - 1)]
        ny = atan2(p[0] - q[0], q[1] - p[1])
        row = []
        for a in angles(n):
            pos, normal = at(a, r, h, cos(ny), sin(ny))
            row.append(v(pos, normal, c, extra[0] if extra else 0, ink))
        if last:
            stitch(last, row)
        last = row


def sweep(points, sizes, colors, n, ink=1, ref=Z, closed=False):
    """Oriented rings along a curved centre line. Width across, then depth fore/aft."""
    rows = []
    for i, p in enumerate(points):
        tangent = norm(
            sub(
                points[(i + 1) % len(points) if closed else min(len(points) - 1, i + 1)],
                points[i - 1 if closed else max(0, i - 1)],
            )
        )
        x = norm(cross(tangent, ref))
        z = cross(x, tangent)
        w, d = sizes[i]
        slope = 0
        if not closed:
            lo, hi = max(0, i - 1), min(i + 1, len(points) - 1)
            slope = (sizes[lo][0] - sizes[hi][0]) / hypot(*sub(points[hi], points[lo]))
        row = []
        for a in angles(n):
            normal = span((x, tangent, z), sin(a), slope, cos(a) * w / d)
            col = colors[i] if not callable(colors) else colors(i, a)
            row.append(v(add(p, span((x, z), sin(a) * w, cos(a) * d)), normal, col, 0, ink))
        if rows:
            stitch(rows[-1], row)
        rows.append(row)
    if closed:
        stitch(rows[-1], rows[0])
    else:
        for k, j in [(0, 1), (-1, -2)]:
            center = v(
                points[k], sub(points[k], points[j]), colors[k] if not callable(colors) else colors(k, 0), 0, ink
            )
            stitch(rows[k], [center] * n)


def fur(t):
    # Warm reflected shadow to soft golden cream through the turn.
    t = max(0, min(1, t))
    return mix(SHADE, PEACH, 2 * t) if t < 0.5 else mix(PEACH, CREAM, 2 * t - 1)


def head():
    start("moth_head")
    oval(
        (0, 0.7, 0),
        (0.272, 0.226, 0.24),
        lambda d: fur(0.495 + 0.51 * d[1] + 0.18 * d[2] - 0.19 * d[0] ** 2),
        32,
        15,
        ink=1,
    )


def fluff():
    start("moth_body")

    def bell(a, r, y, nr, ny):
        wave = cos(8 * a) * min(1, max(0, (0.2 - y) * 10)) if r else 0
        R = r * (1 + 0.035 * wave)
        return (R * sin(a), y - 0.014 * wave, R * cos(a)), (nr * sin(a), ny, nr * cos(a))

    turn(
        40,
        [
            (0, 0.055, SHADE),
            (0.159, 0.053, SHADE),
            (0.232, 0.075, PEACH),
            (0.256, 0.119, mix(SHADE, PEACH, 0.55)),
            (0.26, 0.186, mix(PEACH, CREAM, 0.82)),
            (0.242, 0.286, SHADE),
            (0.212, 0.36, SHADE),
            (0.174, 0.451, SHADE),
            (0, 0.51, SHADE),
        ],
        bell,
    )
    for s in (-1, 1):
        oval(
            (s * 0.111, 0.044, 0.114),
            (0.076, 0.055, 0.097),
            lambda d: mix("cf9d8b", PEACH, 0.45 + d[2] * 0.48),
            12,
            5,
            axes(s * 0.15, 0),
            1,
        )
    # One collar. Each felt lobe tucks under its neighbour at the root.
    for a in angles(12):
        f = axes(a, 0.45)
        center = span(axes(a, 0), 0, 0.465 - 0.018 * cos(a), 0.232)
        oval(
            center,
            (0.085, 0.087, 0.043),
            lambda d: fur(0.055 + 0.94 * max(0, d[2]) ** 2 + 0.24 * d[1]),
            10,
            4,
            f,
        )
    for sd, key in [(1, "L"), (-1, "R")]:
        start("moth_arm" + key)
        # Curled to the belly, with the paw and shoulder in a single silhouette.
        pts = [
            (0.172, 0.411, 0.119),
            (0.187, 0.39, 0.145),
            (0.193, 0.359, 0.187),
            (0.184, 0.32, 0.23),
            (0.151, 0.28, 0.265),
            (0.116, 0.258, 0.286),
            (0.089, 0.252, 0.295),
            (0.067, 0.252, 0.299),
            (0.054, 0.252, 0.3),
        ]
        sizes = [0.037, 0.055, 0.064, 0.063, 0.059, 0.067, 0.061, 0.043, 0.015]
        sweep(
            [(sd * x, y, z) for x, y, z in pts],
            [(w, w * 0.97) for w in sizes],
            lambda i, a: fur(0.31 + 0.39 * cos(a) + 0.2 * i / 8),
            14,
            ref=Y,
        )


def feathers(name, cap):
    """One plume, reflected by the rig. The first quarter is bare shaft.
    The two fans and quill share one closed surface."""
    start(name)

    def spine(t):
        if cap:
            # Start below the hatband, then turn up as we clear its overhang.
            root = max(0, 1 - t / 0.26) ** 2
            return (
                0.201 + 0.365 * t - 0.078 * root,
                0.78 + 0.112 * sin(pi * t) + 0.067 * t - 0.052 * root,
                0.10 + 0.088 * t * t - 0.025 * root,
            )
        return 0.123 + 0.36 * t, 0.86 + 0.13 * sin(pi * t) + 0.11 * t, 0.051 + 0.14 * t * t

    profile = [(0, 0.012), (0.065, 0.012), (0.13, 0.0115), (0.2, 0.01), (0.26, 0.009)]
    for j in range(6):
        length = [0.041, 0.054, 0.065, 0.064, 0.054, 0.038][j] * (0.82 if cap else 1)
        for dt, k in [(0.14, 0.80), (0.3, 0.97), (0.5, 1), (0.7, 0.95), (0.85, 0.81), (1, 0.625 if j < 5 else 0.29)]:
            profile.append((0.26 + (j + dt) * 0.12, k * length))
    profile.append((1, 0.004))
    last = None
    for i, (t, w) in enumerate(profile):
        p = spine(t)
        tangent = norm(sub(spine(t + 0.001), spine(t - 0.001)))
        transverse = norm(cross(Z, tangent))
        front = cross(tangent, transverse)
        radius = 0.013 - 0.006 * t + 0.006 * min(1, w / 0.047)
        # A hint of forward rake to each rounded tooth.
        lean = 0.018 * max(0, w - radius)
        q = add(p, mul(tangent, lean))
        ends = TIP if w > 0.026 else "ffff00" if w > 0.016 else "d9af75"
        row = [
            v(add(p, mul(front, radius)), front, "ffe1a9" if t < 0.26 else "ffff00", 0, 1),
            v(add(q, mul(transverse, w)), transverse, ends, 0, 1),
            v(sub(p, mul(front, radius)), mul(front, -1), "efcd95" if t < 0.26 else "ffff00", 0, 1),
            v(sub(q, mul(transverse, w)), mul(transverse, -1), ends, 0, 1),
        ]
        if last:
            stitch(last, row)
        if i in (0, len(profile) - 1):
            pole = v(
                add(p, mul(tangent, -0.007 if i == 0 else 0.006)), mul(tangent, -1 if i == 0 else 1), "ebc789", 0, 1
            )
            stitch(row, [pole] * 4)
        last = row


def cushion(mid, width, height, angle, n, place, color, spot=None, cloak=False):
    """Closed rolled cushion. Both faces share the silhouette. The spots are
    concentric bands in the surface, so they cannot lift off at the edge."""

    def outline(t):
        u, w = cos(t), sin(t)
        scallop = 1 - 0.07 * ((1 + cos(6 * t)) * 0.5) ** 2 * max(0, 0.45 + 0.55 * u)
        x, y = u * width * scallop, w * height * scallop * (1 + 0.25 * u)
        return x * cos(angle) - y * sin(angle), y * cos(angle) + x * sin(angle)

    def point(x, y, z):
        return place(mid[0] + x, mid[1] + y, z)

    def vertex(t, r, z, slope, c, radius=0):
        x, y = outline(t)
        dx, dy = sub(outline(t + 0.001), outline(t - 0.001))
        if radius or not r:
            x, y = radius * cos(t + angle), radius * sin(t + angle)
            if cloak:
                x += 0.128
                y -= 0.069
        else:
            x, y = x * r, y * r
        a, b = norm((dy, -dx))
        normal = sub(
            point(x + 0.01 * slope * a, y + 0.01 * slope * b, z + (0.01 if z >= 0 else -0.01) * (1 - slope)),
            point(x, y, z),
        )
        return v(point(x, y, z), normal, c, 0, 1)

    for sd in [1, -1]:
        prev = None

        def row(r, z, slope, c, radius=0, sd=sd):
            nonlocal prev
            line = [vertex(t, r, z * sd, slope, c, radius) for t in angles(n)]
            if prev:
                stitch(prev, line)
            prev = line

        if spot:
            rim, core, glint = spot
            radius = 0.066 if cloak else 0.081
            row(0, 0.021, 0, glint)
            row(0, 0.02, 0.02, glint, radius * 0.38)
            row(0, 0.02, 0.02, core, radius * 0.38)
            row(0, 0.019, 0.03, core, radius * 0.75)
            row(0, 0.019, 0.03, rim, radius * 0.75)
            row(0, 0.018, 0.04, rim, radius)
            row(0, 0.018, 0.04, color, radius)
        else:
            row(0, 0.018, 0, color)
        row(0.89, 0.014, 0.16, color)
        if cloak:
            row(0.89, 0.014, 0.16, CREAM)
        row(0.98, 0.009, 0.45, CREAM if cloak else EDGE)
        row(1, 0, 1, "e5bc96" if cloak else EDGE)


def wings():
    for sd, key in [(1, "L"), (-1, "R")]:
        start("moth_wing" + key)

        def place(x, y, h, sd=sd):
            return sd * (0.095 + x * 0.936 + h * 0.352), 0.42 + y, -0.113 - 0.352 * x + 0.936 * h

        cushion((0.189, -0.104), 0.198, 0.129, -0.63, 21, lambda x, y, h: place(x, y, h - 0.041), WING)
        cushion((0.24, 0.144), 0.287, 0.168, 0.56, 26, place, WING, (DEW, SPOT, CREAM))


def cloak():
    start("wick_cloak")

    # Positive side; mirrored once by the rig, one half for each moving shoulder.
    def place(x, y, h):
        return (0.346 + 1.15 * x - 0.27 * y + 0.31 * h, 0.267 + y, -0.077 - 0.38 * x + 0.95 * h)

    cushion((0, 0), 0.272, 0.234, -1.29, 34, place, "bfe6cf", ("ffdf92", "ad92d6", "fff1ce"), True)
    sweep(
        [
            (0.272, 0.224, -0.073),
            (0.25, 0.129, -0.213),
            (0.243, 0.068, -0.308),
            (0.27, 0.037, -0.394),
            (0.315, 0.034, -0.439),
            (0.374, 0.048, -0.453),
            (0.416, 0.077, -0.422),
        ],
        [(0.024, 0.015), (0.048, 0.018), (0.055, 0.021), (0.051, 0.018), (0.041, 0.018), (0.03, 0.016), (0.01, 0.01)],
        lambda i, a: mix("72baaf", "bfe6cf", 0.5 + 0.42 * cos(a)),
        10,
        ref=Y,
    )


def specs():
    start("wick_head")

    def gold(i, a):
        return mix("cf812a", "ffdf6a", 0.5 + 0.47 * cos(a - 0.45))

    for sd in (-1, 1):
        f = axes(0.29 * sd, 0)
        center = (0.127 * sd, 0.698, 0.261)
        pts = [add(center, span(f, 0.093 * sin(t), 0.093 * cos(t), 0)) for t in angles(40)]
        sweep(pts, [(0.009, 0.009)] * 40, gold, 6, 0, f[2], True)
        sweep(
            [
                add(center, mul(f[0], sd * 0.092)),
                (0.249 * sd, 0.696, 0.169),
                (0.266 * sd, 0.684, 0.082),
                (0.253 * sd, 0.666, 0.019),
            ],
            [(0.008, 0.008)] * 4,
            gold,
            6,
            0,
            Y,
        )
    sweep(
        [(0.041 * u, 0.706 + 0.019 * (1 - u * u), 0.288) for u in [-1, -0.66, -0.33, 0, 0.33, 0.66, 1]],
        [(0.008, 0.008)] * 7,
        gold,
        6,
        0,
    )


def shawl():
    start("wick_body")

    def mantle(a, r, h, nr, ny):
        wave = (0.014 * cos(10 * a) + 0.018 * max(0, cos(a)) ** 4) * min(1, max(0, (0.47 - h) * 8)) if r else 0
        return (r * sin(a), h - wave, r * cos(a)), (nr * sin(a), ny, nr * cos(a))

    turn(
        60,
        [
            (0, 0.329, DARK),
            (0.256, 0.309, DARK),
            (0.3, 0.306, DARK),
            (0.315, 0.314, HEM),
            (0.316, 0.332, "aa80c4"),
            (0.307, 0.343, HEM),
            (0.301, 0.345, PLUM),
            (0.242, 0.414, PLUM),
            (0.164, 0.477, PLUM),
            (0, 0.48, PLUM),
        ],
        mantle,
    )
    # Five gold leaves laid directly into the cloth, following the flare.
    for a in [-1.38, -0.405, -0.105, 0.227, 1.38]:
        f = axes(a, 0.49)
        p = mantle(a, 0.291, 0.361, 1, 0)[0]
        tilt = 0.52 if a > 0 else -0.52
        frame = [span(f, cos(tilt), sin(tilt), 0), span(f, -sin(tilt), cos(tilt), 0), f[2]]
        oval(p, (0.015, 0.025, 0.011), lambda d: mix(GOLD, LIT, 0.55 + 0.45 * d[0]), 8, 4, frame)
    for sd in [-1, 1]:
        k = 0.39 * sd
        oval(
            (sd * 0.049, 0.404, 0.275),
            (0.055, 0.036, 0.029),
            lambda d: mix(DARK, "b07aca", 0.52 + 0.47 * d[1]),
            12,
            5,
            ((cos(k), sin(k), 0), (-sin(k), cos(k), 0), Z),
        )
    oval((0, 0.404, 0.293), (0.027, 0.03, 0.026), HEM, 10, 5)


def cap():
    start("flick_cap")

    def crown(a, r, h, nr, ny):
        return (sin(a) * r, h, cos(a) * r * 0.966 - 0.016), (nr * sin(a), ny, nr * cos(a))

    turn(
        24,
        [
            (0, 0.012, DARK),
            (0.25, 0.001, DARK),
            (0.266, 0.012, DARK),
            (0.269, 0.052, DARK),
            (0.29, 0.071, PLUM),
            (0.304, 0.116, PLUM),
            (0.294, 0.164, PLUM),
            (0.253, 0.207, HEM),
            (0.158, 0.239, HEM),
            (0, 0.248, HEM),
        ],
        crown,
    )
    oval((0, 0.014, 0.204), (0.235, 0.035, 0.17), DARK, 20, 4, axes(0, -0.145), 1)
    oval((0, 0.103, 0.281), (0.059, 0.059, 0.027), GOLD, 16, 5, axes(0, 0.13))
    oval((0, 0.107, 0.3), (0.031, 0.031, 0.013), LIT, 12, 4, axes(0, 0.13), glow=0.38)


def poles():
    start("wick_pole")
    z = 0.342
    # Grip position and lamp hook are shared with the moving candle and lantern in mothParts.
    x = -0.302
    profile = [
        (0, 0.002, BRASS),
        (0.023, 0.008, BRASS),
        (0.031, 0.029, GOLD),
        (0.021, 0.055, BRASS),
        (0.016, 0.068, GOLD),
    ]
    for y in [0.212, 0.604, 1.03]:
        profile.extend(
            [(0.016, y - 0.022, GOLD), (0.024, y - 0.011, BRASS), (0.025, y + 0.011, LIT), (0.016, y + 0.021, GOLD)]
        )
    profile.extend([(0.016, 1.267, GOLD), (0, 1.268, GOLD)])
    turn(10, profile, lambda a, r, h, nr, ny: ((x + sin(a) * r, h, z + cos(a) * r), (nr * sin(a), ny, nr * cos(a))))
    arc = [(x - 0.103 + 0.103 * cos(i * pi / 16), 1.266 + 0.103 * sin(i * pi / 16), z) for i in range(17)]
    sweep(arc, [(0.016, 0.016)] * len(arc), lambda i, a: mix(BRASS, LIT, 0.56 + 0.39 * cos(a)), 8)
    start("flick_pole")
    pts = [
        (-0.122, 0.083),
        (-0.141, 0.163),
        (-0.228, 0.367),
        (-0.272, 0.489),
        (-0.319, 0.556),
        (-0.378, 0.747),
        (-0.454, 0.885),
        (-0.461, 0.94),
    ]
    sweep(
        [(x, y, 0.31) for x, y in pts],
        [(0.022 - i * 0.001, 0.022 - i * 0.001) for i in range(len(pts))],
        lambda i, a: mix("79472e", "c8864f", 0.53 + 0.4 * cos(a)),
        8,
    )
    sweep(
        [(-0.43, 0.854, 0.31), (-0.516, 0.89, 0.31), (-0.648, 0.88, 0.31)],
        [(0.015, 0.015)] * 3,
        ["985933", "b97e4c", "855131"],
        8,
    )
    oval((-0.444, 0.865, 0.31), (0.03, 0.03, 0.03), "f2c493", 10, 4)


def hip():
    start("flick_body")
    # A rounder ball and a narrow, high collar on the small apprentice.
    oval(
        (0, 0.253, 0), (0.248, 0.241, 0.241), lambda d: fur(0.78 - 1.12 * d[1] ** 2 - 0.22 * abs(d[0])), 22, 10, ink=1
    )
    for sd in (-1, 1):
        oval((sd * 0.11, 0.05, 0.104), (0.077, 0.059, 0.097), PEACH, 12, 5, axes(sd * 0.17, 0), 1)
    for a in angles(10):
        f = axes(a, 0.52)
        center = span(axes(a, 0), 0, 0.461 - 0.018 * cos(a), 0.204)
        oval(center, (0.087, 0.065, 0.04), lambda d: fur(0.09 + 0.92 * max(0, d[2]) ** 2 + 0.22 * d[1]), 10, 4, f)
    sweep(
        [
            (0.174, 0.409, 0.106),
            (0.24, 0.406, 0.13),
            (0.34, 0.341, 0.136),
            (0.376, 0.289, 0.141),
            (0.346, 0.239, 0.158),
            (0.288, 0.207, 0.182),
            (0.23, 0.201, 0.17),
            (0.192, 0.218, 0.172),
            (0.158, 0.224, 0.172),
        ],
        [(w, w) for w in [0.043, 0.055, 0.052, 0.048, 0.046, 0.05, 0.062, 0.051, 0.02]],
        lambda i, a: fur(0.375 + 0.4 * cos(a)),
        14,
    )


def main():
    head()
    fluff()
    feathers("moth_feelers", False)
    feathers("flick_head", True)
    wings()
    cloak()
    specs()
    shawl()
    cap()
    poles()
    hip()
    for name, m in meshes.items():
        vs, idx = m.values()
        print(name, len(idx) // 3, flush=True)
        check(vs, idx)
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "mesh.json"
        src.write_text(json.dumps(meshes))
        subprocess.run(["node", Path(__file__).with_name("pack.mjs").resolve(), src], cwd=ROOT, check=True)


if __name__ == "__main__":
    main()
