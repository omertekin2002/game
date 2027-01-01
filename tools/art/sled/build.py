"""Sledding with Frostbun. Indexed surfaces in metres (+Y up, +Z front)."""

import itertools
import json
import subprocess
import tempfile
from collections import Counter
from math import cos, hypot, pi, sin, sqrt, tau
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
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


def start(name):
    global vertices, indices, lookup
    vertices, indices, lookup = [], [], {}
    meshes[name] = {"vertices": vertices, "indices": indices}


def v(p, n, c, g=0, ink=0):
    x, y, z = p
    a, b, d = norm(n)
    key = tuple(round(k, 6) for k in (x, y, z, a, b, d, *map(linear, rgb(c)), g, ink))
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
                points[k],
                sub(points[k], points[j]),
                colors[k] if not callable(colors) else colors(k, 0),
                0,
                ink,
            )
            stitch(rows[k], [center] * n)


BLUE, LIGHT, DEEP, NAVY = "2f7fa0", "6cb8d0", "195571", "21394e"
GOLD, LIT, BRASS = "e0b04e", "ffe497", "ab622c"
CORAL, RED, PINK = "ff7f6d", "b43a41", "ffb096"
CREAM, SNOW, ICE = "fff1d8", "fbf6ee", "c3cdec"
WOOD, GRAIN, BARK, DARK = "9a6844", "d29255", "66382a", "3a2a20"


def relocate(first, center, rx=0, rz=0, scale=1):
    def rotate(x, y, z):
        y, z = y * cos(rx) - z * sin(rx), z * cos(rx) + y * sin(rx)
        return (x * cos(rz) - y * sin(rz), y * cos(rz) + x * sin(rz), z)

    for i in range(first, len(vertices)):
        a = vertices[i]
        vertices[i] = (*add(center, mul(rotate(*a[:3]), scale)), *rotate(*a[3:6]), *a[6:])
    lookup.clear()


def disc(x, y, z, w, h, c, n=16, tilt=0):
    mid = v((x, y, z), Z, c)
    row = [
        v(
            (
                x + w * cos(a) * cos(tilt) - h * sin(a) * sin(tilt),
                y + w * cos(a) * sin(tilt) + h * sin(a) * cos(tilt),
                z,
            ),
            Z,
            c,
        )
        for a in angles(n)
    ]
    stitch(row, [mid] * n)


def lathe(n, profile, ink=1, xy=(1, 1)):
    # Profile in the radial / depth plane. Each band owns its paint at seams.
    def ring(r, z, t, c):
        def point(a):
            return v(
                (r * cos(a) * xy[0], r * sin(a) * xy[1], z),
                (cos(t) * cos(a) / xy[0], cos(t) * sin(a) / xy[1], sin(t)),
                c(a) if callable(c) else c,
                0,
                ink,
            )

        return [point(a) for a in angles(n)]

    for (r, z, t, c), (R, H, T, C) in itertools.pairwise(profile):
        if (r, z) != (R, H):
            stitch(ring(r, z, t, c), ring(R, H, T, C))


def bunny(z, small=False):
    for s in [-1, 1]:
        disc(s * 0.064, 0.106, z, 0.043, 0.109, CREAM, 12 if small else 20, -s * 0.23)
        if not small:
            disc(s * 0.066, 0.124, z + 0.0006, 0.019, 0.065, PINK, 14, -s * 0.23)
    disc(0, -0.051, z + 0.0012, 0.154, 0.128, CREAM, 20 if small else 28)
    for s in [-1, 1]:
        disc(s * 0.064, -0.039, z + 0.002, 0.014, 0.021, DARK, 8 if small else 12)
        disc(s * 0.098, -0.076, z + 0.002, 0.027, 0.018, CORAL, 8 if small else 12)
    disc(0, -0.061, z + 0.002, 0.016, 0.011, BARK, 8)
    if not small:
        for s in [-1, 1]:
            disc(s * 0.063 - 0.004, -0.033, z + 0.0028, 0.005, 0.006, SNOW, 7)


def tray(item=False, rack=None):
    n = 36 if rack else 48
    ink = int(item or bool(rack))
    color = rack or BLUE
    shade = RED if color == CORAL else DEEP
    base = [(0, 0, -pi / 2, shade), (0.307, 0, -1.35, NAVY), (0.39, 0.054, -0.68, shade)]
    if rack:
        base += [
            (0.4, 0.08, 0.2, BRASS),
            (0.379, 0.09, 1.55, LIT),
            (0.356, 0.066, 2.7, GOLD),
            (0.31, 0.021, 2.05, shade),
        ]
    else:
        glint = lambda a: mix(GOLD, LIT, 0.32 + 0.68 * max(0, cos(5 * a + 0.8)) ** 4)
        base += [
            (0.39, 0.054, -0.68, BRASS),
            (0.4, 0.069, 0, GOLD),
            (0.394, 0.084, 0.88, glint),
            (0.377, 0.09, 1.65, LIT),
            (0.362, 0.077, 2.77, GOLD),
            (0.365, 0.065, 3.46, BRASS),
            (0.365, 0.065, 2.49, NAVY),
            (0.319, 0.057, 2.25, shade),
        ]
    # The riding dish clears the packed snow. Keep its bottom and radii fixed.
    floor = 0.018 if rack else 0.055
    inner = 0.285 if rack else 0.289
    base += [
        (0.30, floor, pi / 2, color),
        (0.30, floor, pi / 2, CREAM),
        (inner, floor, pi / 2, CREAM),
        (inner, floor, pi / 2, color),
        (0, floor, pi / 2, mix(color, PINK if color == CORAL else LIGHT, 0.33)),
    ]
    lathe(n, base, ink)
    bunny(floor + 0.00055, bool(rack))
    if not rack:
        for s in [-1, 1]:
            path = [
                (
                    s * (0.364 - 0.067 * sin(pi * i / 8)),
                    0.096 * cos(pi * i / 8),
                    0.071 + 0.006 * sin(pi * i / 8),
                )
                for i in range(9)
            ]
            sweep(path, [(0.015, 0.012)] * 9, lambda i, a: mix(BRASS, LIT, 0.45 + 0.5 * cos(a)), 6, ink)


start("tray")
tray()
relocate(0, (0, 0, 0), -pi / 2)
start("tray_item")
tray(True)
relocate(0, (0, -0.009, -0.02), 1.15 - pi / 2, scale=0.525)


def mast(n, levels, ink, caps=True):
    for (y, r, c), (h, R, _) in itertools.pairwise(levels):

        def ring(y, r, c=c):
            return [
                v(
                    (r * cos(a), y, r * sin(a)),
                    (cos(a), 0, sin(a)),
                    mix(c, BARK, (0.6 if not ink else 0.42) * abs(cos(a)) ** 4),
                    0,
                    ink,
                )
                for a in angles(n)
            ]

        stitch(ring(y, r), ring(h, R))
    if not caps:
        return
    for (y, r, c), s in [(levels[0], -1), (levels[-1], 1)]:
        row = [v((r * cos(a), y, r * sin(a)), (0, s, 0), c, 0, ink) for a in angles(n)]
        for i in range(2, n):
            face(row[0], row[i - 1], row[i])


def snowbank(n, r, h, ink):
    rings = []
    for w, y, c in [(1, -0.045, ICE), (0.82, 0.54, mix(ICE, SNOW, 0.46)), (0.37, 1, SNOW)]:
        row = []
        for a in angles(n):
            k = 1 + 0.09 * cos(3 * a) + 0.05 * sin(5 * a)
            row.append(
                v(
                    (r * w * k * cos(a), h * y * (1 + 0.09 * cos(3 * a)), r * w * k * sin(a)),
                    (w * cos(a), y, w * sin(a)),
                    c,
                    0,
                    ink,
                )
            )
        if rings:
            stitch(rings[-1], row)
        rings.append(row)
    for row, s in [(rings[0], -1), (rings[-1], 1)]:
        if not ink and s < 0:
            continue
        mid = v((0, h * (-0.08 if s < 0 else 1.04), 0), (0, s, 0), ICE if s < 0 else SNOW, 0, ink)
        stitch(row, [mid] * n)


def cloth(goal):
    us = (
        [0, 0.042] + [0.042 + 0.916 * i / 18 for i in range(1, 19)] + [1]
        if goal
        else [0, 0.19, 0.38, 0.58, 0.81, 1]
    )
    vs = [0, 0.06, 0.28, 0.5, 0.72, 0.94, 1] if goal else [0, 0.111, 0.889, 1]

    def at(u, t, s):
        wave = sin(7.5 * u + 0.65 * t)
        if goal:
            return (
                0.035 + 1.025 * u,
                1.256 + 0.68 * t + 0.065 * sin(6.7 * u + 0.75 * t) * u - 0.035 * u,
                0.090 * wave * min(1, u * 5) + s * 0.011,
            )
        return (
            0.018 + 0.67 * u,
            1.466 + 0.475 * (t - 0.5) * (1 - 0.96 * u) + 0.028 * sin(6 * u),
            0.048 * sin(6.5 * u) + s * 0.009,
        )

    def point(u, t, s, c):
        du = sub(at(u + 0.001, t, s), at(u - 0.001, t, s))
        dt = sub(at(u, t + 0.001, s), at(u, t - 0.001, s))
        amt = 0.13 * (1 - cos(7 * u)) + 0.18 * (1 - t) ** 5
        return v(
            at(u, t, s), mul(cross(du, dt), s), mix(c, BARK if c in (CORAL, CREAM) else NAVY, amt), 0, goal
        )

    for i, (u, w) in enumerate(itertools.pairwise(us)):
        for j, (t, h) in enumerate(itertools.pairwise(vs)):
            if goal:
                color = CORAL if i in (0, 19) or j in (0, 5) else (DEEP if ((i - 1) // 3 + j) % 2 else CREAM)
            else:
                color = BLUE if j == 1 else CREAM
            corners = [(u, t), (w, t), (w, h), (u, h)]
            for s in [-1, 1]:
                face(*(point(a, b, s, color) for a, b in corners))
            for k, edge in enumerate([t == 0, w == 1, h == 1, u == 0]):
                if edge:
                    A, B = corners[k], corners[(k + 1) % 4]
                    normal = cross(sub(at(*B, 1), at(*A, 1)), Z)
                    face(
                        *(
                            v(at(*p, s), normal, RED if goal else NAVY, 0, goal)
                            for p, s in [(A, -1), (B, -1), (B, 1), (A, 1)]
                        )
                    )


start("sled_flag")
mast(
    6,
    [
        (0, 0.046, CORAL),
        (0.47, 0.043, CREAM),
        (0.59, 0.042, CORAL),
        (1.075, 0.038, CREAM),
        (1.2, 0.037, CORAL),
        (1.74, 0.034, CORAL),
    ],
    0,
    False,
)
oval((0, 1.732, 0), (0.072, 0.068, 0.072), lambda d: mix(BARK, GRAIN, 0.5 + 0.5 * d[1]), 8, 4)
# Ground hides the underside at the flag pivot.
snowbank(4, 0.21, 0.242, 0)
cloth(False)
start("sled_finish")
mast(
    16,
    [(i * 0.253 - 0.04, 0.09 - 0.002 * i, BLUE if i % 2 else CREAM) for i in range(9)] + [(2.1, 0.07, GOLD)],
    1,
)
oval((0, 2.115, 0), (0.154, 0.154, 0.154), lambda d: mix(LIGHT, SNOW, 0.5 + 0.5 * d[1]), 20, 10, ink=1)
snowbank(16, 0.33, 0.21, 1)
cloth(True)


def beam(center, size, color=WOOD, rounding=0.02, axis=0, ink=1):
    """Wood with planed shoulders, darker bottom and end grain."""
    length, h, d = [size[i] / 2 for i in ([0, 1, 2] if not axis else [1, 0, 2])]
    r = min(rounding, h * 0.9, d * 0.9)
    profile = (
        [(-h, -d + r), (-h + r, -d), (h - r, -d), (h, -d + r), (h, d - r), (h - r, d), (-h + r, d), (-h, d - r)]
        if r
        else [(-h, -d), (h, -d), (h, d), (-h, d)]
    )

    def xyz(x, y, z):
        return (x, y, z) if not axis else (y, x, z)

    def pos(s, k):
        return add(center, xyz(s * length, *profile[k]))

    for i, (u, w) in enumerate(profile):
        p, q = profile[i - 1]
        normal = norm(xyz(0, w - q, p - u))

        def paint(j):
            top = (profile[j][0] / h + 1) / 2
            return mix(mix(color, BARK, 0.36), mix(color, LIT, 0.27), top)

        face(*(v(pos(s, k), normal, paint(k), 0, ink) for s, k in [(-1, i - 1), (1, i - 1), (1, i), (-1, i)]))
    for s in [-1, 1]:
        row = [v(pos(s, i), xyz(s, 0, 0), mix(color, BARK, 0.26), 0, ink) for i in range(len(profile))]
        for i in range(2, len(row)):
            face(row[0], row[i - 1], row[i])


def drift(x, y, z, length, w, h, ink=1):
    # A ridge of snow settles into the roof. Ends curl under the eaves.
    path = [
        (x + length * t, y + h * dy, z)
        for t, dy in [
            (-0.5, -0.29),
            (-0.46, 0.04),
            (-0.2, 0.16),
            (0.06, 0),
            (0.35, 0.23),
            (0.47, 0),
            (0.5, -0.24),
        ]
    ]
    sweep(
        path,
        [(h * k, w * k) for k in [0.49, 0.98, 1.03, 0.84, 1, 0.91, 0.43]],
        lambda i, a: mix(ICE, SNOW, min(1, 0.94 - 0.79 * sin(a))),
        6,
        ink,
    )


start("sled_board")
beam((0, 0.88, -0.069), (1.16, 0.91, 0.123), BARK, 0)
for s in [-1, 1]:
    k = len(vertices)
    mast(10, [(-0.085, 0.078, WOOD), (0.443, 0.071, WOOD)], 1)
    relocate(k, (s * 0.445, 0, -0.076))
    beam((s * 0.588, 0.884, -0.046), (0.085, 0.86, 0.174), WOOD, 0.024, 1)
for y in [0.414, 1.343]:
    beam((0, y, -0.046), (1.27, 0.089, 0.176), WOOD, 0.022)
beam((0, 0.384, 0.066), (1.055, 0.054, 0.16), GRAIN, 0.014)
beam((0, 1.401, -0.043), (1.42, 0.062, 0.274), BLUE, 0.019)
drift(0, 1.448, -0.046, 1.46, 0.161, 0.071)
sweep([(0.244, 0.426, 0.093), (0.401, 0.426, 0.093)], [(0.017, 0.017)] * 2, [SNOW, CREAM], 6, 0)


def rounded_sign():
    rings = []
    for w, h, z, c in [
        (0.431, 0.172, -0.047, BARK),
        (0.451, 0.189, -0.023, WOOD),
        (0.451, 0.189, 0.033, GRAIN),
        (0.426, 0.164, 0.058, WOOD),
    ]:
        row = []
        for i in range(4):
            for j in range(5):
                a = pi / 2 * (i + j / 4)
                p = (
                    (w - 0.057) * [1, -1, -1, 1][i] + 0.057 * cos(a),
                    1.301 + (h - 0.057) * [1, 1, -1, -1][i] + 0.057 * sin(a),
                    0.088 + z,
                )
                row.append(v(p, (cos(a), sin(a), 1.5 if z > 0.05 else -1 if z < -0.04 else 0), c, 0, 1))
        if rings:
            stitch(rings[-1], row)
        rings.append(row)
    for s, row, c in [(-1, rings[0], BARK), (1, rings[-1], WOOD)]:
        row = [v(vertices[i][:3], (0, 0, s), mix(c, BARK, 0.35), 0, 1) for i in row]
        stitch(row, [v((0, 1.301, vertices[row[0]][2]), (0, 0, s), c, 0, 1)] * len(row))
    drift(0, 1.486, 0.088, 0.933, 0.069, 0.051)
    # One curving swoosh. A tiny saucer is already taking the slope.
    rows = []
    for i in range(19):
        t = i / 18
        x = -0.35 + 0.7 * t
        y = 1.349 - 0.186 * (3 * t * t - 2 * t**3) + 0.031 * t
        w = 0.032 * sin(pi * t) ** 0.48
        rows.append([v((x, y + s * w, 0.1467), Z, CREAM) for s in [-1, 1]])
        if i:
            stitch(rows[-2], rows[-1], False)
    disc(-0.127, 1.369, 0.147, 0.119, 0.042, CREAM, 20, -0.36)
    disc(-0.121, 1.384, 0.148, 0.111, 0.03, BLUE, 20, -0.36)
    disc(-0.12, 1.388, 0.149, 0.083, 0.014, LIGHT, 16, -0.36)


start("sled_start")
mast(
    16,
    [(-0.49, 0.084, WOOD), (0.08, 0.099, WOOD), (0.34, 0.094, WOOD), (1.08, 0.084, WOOD), (1.474, 0.075, BARK)],
    1,
)
rounded_sign()
for x in [0.22, 1.09]:
    k = len(vertices)
    beam((x, -0.21, 0.016), (0.117, 1.11, 0.139), WOOD, 0.024, 1)
    for i in range(k, len(vertices)):
        a, b, c, *rest = vertices[i]
        if b < 0:
            vertices[i] = (x + (a - x) * 0.76, b, 0.016 + (c - 0.016) * 0.76, *rest)
    lookup.clear()

# Follow the cross slope at the start. The lower skirts sit below both
# terrain diagonals and the crowns meet the timber above the packed snow.
for x, ground, z, radius in [(0, 0, 0, 0.181), (0.22, -0.08, 0.016, 0.147), (1.09, -0.31, 0.016, 0.179)]:
    k = len(vertices)
    # Buried banks use lilac contact shade. An inflated hull here would
    # end in two ink spikes where the strip cuts across each bank.
    snowbank(16, radius, 0.215, 0)
    for i in range(k, len(vertices)):
        dx, dy, dz, *rest = vertices[i]
        vertices[i] = (dx, dy - 0.24 * dx + 0.09 * dz, dz, *rest)
    lookup.clear()
    relocate(k, (x, ground - 0.068, z))
beam((0.65, 0.31, 0.02), (1.19, 0.086, 0.313), WOOD, 0.023)
beam((0.651, 0.407, -0.099), (1.17, 0.15, 0.065), BARK, 0.02)
for i, c in enumerate([BLUE, CORAL]):
    k = len(vertices)
    tray(rack=c)
    relocate(k, (0.374 + i * 0.55, 0.618, 0.01), -0.162, scale=0.68)
beam((0.65, 0.374, 0.15), (1.17, 0.072, 0.064), GRAIN, 0.015)
# A wrapped scarf with two striped tails.
for y, r, c in [(1.015, 0.13, RED), (1.077, 0.135, CORAL)]:
    sweep(
        [(0, y + h, 0) for h in [-0.042, -0.028, 0.024, 0.041]],
        [(r * k, r * k) for k in [0.88, 1, 1.02, 0.89]],
        [mix(c, BARK, 0.2), c, c, mix(c, PINK, 0.22)],
        16,
    )
for m in [0, 1]:
    # The neighbouring bands share their end rings, even where the scarf bends.
    last = None
    for j, t in enumerate([0, 0.25, 0.43, 0.56, 0.67, 0.82, 0.91, 1]):
        center = (
            -0.085 - (0.311 - 0.15 * m) * t,
            1.05 - (0.215 + 0.172 * m) * t + 0.029 * sin(t * 5),
            0.082 + 0.037 * sin(3 * t) + 0.063 * m,
        )
        tangent = norm((-0.311 + 0.15 * m, -0.215 - 0.172 * m + 0.145 * cos(t * 5), 0.111 * cos(3 * t)))
        side_axis = norm(cross(tangent, Z))
        depth = cross(side_axis, tangent)
        ring = [
            (
                add(center, mul(side_axis, 0.053 * sin(a)), mul(depth, 0.026 * cos(a))),
                add(mul(side_axis, 0.48 * sin(a)), mul(depth, cos(a))),
            )
            for a in angles(8)
        ]
        if last:
            c = [RED, CORAL, CORAL, CORAL, CREAM, CORAL, CREAM, RED][j]
            stitch(*[[v(p, n, c, 0, 1) for p, n in row] for row in [last, ring]])
        if j in [0, 7]:
            nor = mul(tangent, 1 if j else -1)
            stitch([v(p, nor, RED, 0, 1) for p, n in ring], [v(center, nor, RED, 0, 1)] * 8)
        last = ring
oval((-0.084, 1.042, 0.115), (0.091, 0.083, 0.082), CORAL, 14, 6, ink=1)


start("sled_plaque")
lathe(
    44,
    [
        (0, -0.025, -pi / 2, BARK),
        (0.214, -0.025, -1.5, WOOD),
        (0.23, -0.013, 0, WOOD),
        (0.226, 0.006, 0.66, GRAIN),
        (0.212, 0.015, 1.5, "edb46c"),
        (0.197, 0.009, 2.2, WOOD),
        (0.19, -0.003, 2.72, BARK),
        (0.19, -0.003, pi / 2, "78adcf"),
        (0, -0.003, pi / 2, "9cd0ec"),
    ],
    1,
    (1, 0.739),
)
# The white hillside runs exactly to the inside of the rolled lip.
hill = []
for a in angles(80):
    x, y = 0.191 * cos(a), 0.1412 * sin(a)
    if y < -0.058 - 0.25 * x:
        hill.append(v((x, y, -0.002), Z, ICE))
for i in range(len(hill)):
    x, y, z = vertices[hill[i]][:3]
    hill[i] = v((x, y, z), Z, mix(SNOW, ICE, max(0, -y * 7)))
stitch(hill, [v((0, -0.087, -0.002), Z, SNOW)] * len(hill))
# One snow puff, the rider and a coral muffler.
oval((-0.134, -0.015, 0.001), (0.031, 0.024, 0.008), lambda d: mix(ICE, SNOW, 0.56 + 0.42 * d[1]), 12, 4)
oval((-0.018, -0.026, 0.003), (0.053, 0.05, 0.016), DEEP, 16, 5)
for s in [-1, 1]:
    k = len(vertices)
    oval((0, 0, 0), (0.019, 0.043, 0.009), CREAM, 12, 5)
    oval((0, 0, 0.007), (0.009, 0.028, 0.004), CORAL, 8, 3)
    relocate(k, (s * 0.033 - 0.027, 0.065, 0.003), rz=0.55 - 0.27 * s)
oval(
    (-0.007, 0.022, 0.006),
    (0.065, 0.048, 0.013),
    lambda d: mix("d89468", CREAM, min(1, 0.92 + d[1] * 0.39)),
    20,
    7,
)
for s in [-1, 1]:
    oval((0.027 * s - 0.005, 0.021, 0.017), (0.0075, 0.011, 0.004), DARK, 8, 3)
    oval((0.044 * s - 0.005, 0.009, 0.014), (0.012, 0.007, 0.004), CORAL, 8, 3)
oval((-0.005, 0.009, 0.018), (0.008, 0.005, 0.003), BARK, 8, 3)
k = len(vertices)
oval((0, 0, 0), (0.055, 0.014, 0.008), RED, 14, 4)
relocate(k, (-0.012, -0.019, 0.015), rz=-0.21)
k = len(vertices)
lathe(
    24,
    [
        (0, 0, -pi / 2, NAVY),
        (0.087, 0, -0.8, DEEP),
        (0.112, 0.007, 0, BLUE),
        (0.112, 0.018, 0.95, GOLD),
        (0.096, 0.024, 1.7, LIT),
        (0.091, 0.015, 2.1, DEEP),
        (0, 0.015, pi / 2, BLUE),
    ],
    0,
    (1, 0.237),
)
relocate(k, (0.009, -0.066, 0.0005), rz=-0.24)
for x, y in [(-0.029, -0.041), (0.028, -0.052)]:
    oval((x, y, 0.017), (0.018, 0.015, 0.007), CREAM, 10, 4)
star = []
for i in range(10):
    a = pi / 2 + i * pi / 5
    r = 0.034 if i % 2 == 0 else 0.017
    star.append(v((r * cos(a), 0.136 + r * sin(a), 0.016), Z, BRASS if i % 2 else GOLD))
for i in range(10):
    face(star[i - 1], star[i], v((0, 0.136, 0.025), Z, LIT if i % 2 else GOLD))
    face(star[i - 1], star[i], v((0, 0.136, -0.01), (0, 0, -1), BRASS))

if __name__ == "__main__":
    limits = {
        "tray": 1440,
        "tray_item": 1440,
        "sled_flag": 220,
        "sled_finish": 1400,
        "sled_start": 2880,
        "sled_board": 900,
        "sled_plaque": 1920,
    }
    assert meshes.keys() == limits.keys()
    for name, m in meshes.items():
        assert len(m["indices"]) <= 3 * limits[name], name
        print(
            name,
            len(m["indices"]) // 3,
            "triangles,",
            sum(m["vertices"][i][-1] for i in m["indices"][::3]),
            "ink",
        )
        check(m["vertices"], m["indices"])
    with tempfile.TemporaryDirectory() as work:
        source = Path(work) / "sled.json"
        source.write_text(json.dumps(meshes))
        subprocess.run(["node", Path(__file__).with_name("pack.mjs").resolve(), source], check=True, cwd=ROOT)
