"""Carved dungeon fittings. Model directly in the dungeon's Y-up, +Z-facing frame."""

import json
import subprocess
import tempfile
from collections import Counter
from math import cos, pi, sin, sqrt, tau
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
WOOD, LIGHT, CUT = "9a6844", "b5835a", "5e3c28"
GOLD, SHINE, BRONZE = "c9a24a", "f0d27a", "8a6428"
IRON, WORN, TEAL = "5b4a44", "7a675c", "3f8f86"
BARK, DARK, SUN = "784529", "402b22", "ffe9a8"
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
    meshes["int_" + name] = {"vertices": vertices, "indices": indices}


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


def disc(x, y, z, profile, n=24, glow=0):
    """Turned hardware. Paint a warm reflected edge and two soft specular sweeps."""
    last = None
    for r, h, c, slope in profile:
        row = []
        for t in angles(n):
            light = sin(t + 0.65)
            tint = mix(c, SUN, 0.32 * max(0, light) ** 5) if light > 0 else mix(c, CUT, -light * 0.24)
            row.append(
                v((x + r * cos(t), y + r * sin(t), z + h), (cos(t) * slope, sin(t) * slope, 1), tint, glow)
            )
        if last:
            stitch(last, row)
        last = row
    center = v((x, y, z + h), Z, c, glow)
    for j in range(n):
        face(center, last[j - 1], last[j])


def stroke(points, width, c, glow=0, relief=0):
    """Tapered engraving or a raised, round-backed cord in the face plane."""
    prev = None
    for i, (x, y, z) in enumerate(points):
        dx, dy, _ = norm(sub(points[min(i + 1, len(points) - 1)], points[max(0, i - 1)]))
        w = width * (0.15 if i in (0, len(points) - 1) else 1)
        row = []
        for f in [-1, 0, 1] if relief else [-1, 1]:
            col = mix(c, BRONZE, 0.55) if relief and f else c
            row.append(
                v(
                    (x + dy * w * f, y - dx * w * f, z + (0 if f else relief)),
                    (dy * f * 1.5, -dx * f * 1.5, 1) if relief else Z,
                    col,
                    glow,
                )
            )
        if prev:
            stitch(prev, row, False)
        prev = row


def spiral(y, z, r, n):
    pts = []
    for i in range(n + 1):
        f = i / n
        a = -pi / 2 - 3 * tau * f
        d = r * (0.066 + 0.9 * f)
        pts.append((d * cos(a), y + d * sin(a), z))
    stroke(pts, r * 0.087, "ffe297", 0.32, r * 0.062)


def keyhole(y, z, r):
    # Circular bow, narrow neck and flared bit; a lower lip catches the light.
    def cut(z, r, c, drop):
        loop = [(cos(t), sin(t)) for t in (i * tau / 20 for i in range(-3, 14))]
        loop += [(-0.82, -2.13), (0.82, -2.13)]
        pts = [v((x * r, y + b * r + drop, z), Z, c) for x, b in loop]
        m = v((0, y + drop, z), Z, c)
        for i in range(len(pts)):
            face(m, pts[i - 1], pts[i])

    cut(z, r * 1.13, SHINE, -r * 0.07)
    cut(z + 0.001, r, DARK, 0)


def panel(x1, x2, lo, hi, hr, d, b, c):
    # Leaves are inset in the stone arch. Avoid hull lines across its moving face.
    ink = 0

    # The front and back bevels are separate from the recessed end grain.
    def corners(a, h):
        return [(x1 + a, lo + a, h), (x2 - a, lo + a, h), (x2 - a, hr - a, h), (x1 + a, hi - a, h)]

    for s in (1, -1):
        f = [
            v(p, (0, 0, s), mix(c, CUT, 0.18 if j < 2 else 0.03), 0, ink)
            for j, p in enumerate(corners(b, s * d))
        ]
        # A broad warm centre, shaded towards the joints.
        m = v(((x1 + x2) / 2, (hi + hr + lo * 2) / 4, s * d), (0, 0, s), mix(c, "f2b865", 0.19), 0, ink)
        for j in range(4):
            face(m, f[j - 1], f[j])
        for j, n in enumerate([(0, -1), (1, 0), (0, 1), (-1, 0)]):
            edge = []
            for a, h, u, k, col in [
                (0, d - b, 0.92, 0.38, CUT),
                (b, d, 0.3, 0.95, mix(c, "edb578", 0.46 if j in (2, 3) else 0.16)),
            ]:
                edge.extend(
                    v(corners(a, s * h)[i], (n[0] * u, n[1] * u, s * k), col, 0, ink)
                    for i in [j, (j + 1) % 4]
                )
            face(*edge[:2], *edge[:1:-1])
    for j, n in enumerate([(0, -1, 0), X, Y, (-1, 0, 0)]):
        face(
            *(
                v(corners(0, s * (d - b))[i], n, CUT, 0, ink)
                for i, s in [(j, 1), ((j + 1) % 4, 1), ((j + 1) % 4, -1), (j, -1)]
            )
        )


def boards(boss):
    n = 8 if boss else 5
    w = 2.6 / n if boss else 1.9 / n
    d = 0.15 if boss else 0.125
    for i in range(n):
        x = (i - n / 2) * w

        def top(u, i=i):
            return (
                1.9 + 1.1 * sqrt(max(0, 1 - (u / 1.3) ** 2))
                if boss
                else 2.5 - 0.122 * u * u - [0.018, 0, 0.002, 0.011, 0][i]
            )

        c = [WOOD, LIGHT, "ac7347", "c08b59", "a16a3d", "b77b4f", "a06c46", WOOD][i]
        panel(x, x + w, 0, top(x), top(x + w), d, 0.028 if boss and i in (3, 4) else 0.022, c)
    return d


def grain(boss, d):
    n = 8 if boss else 5
    w = 2.6 / n if boss else 1.9 / n
    for i in range(n):
        for k in range(1 if boss else 2):
            x = (i - n / 2 + 0.5) * w + (-1) ** (i + k) * w * 0.23
            y = 0.07 + 0.12 * (i % 3) if not k else 1.24 + 0.17 * (i % 4)
            pts = [(x + 0.015 * sin(j * 1.45 + i), y + j * 0.179, d + 0.001) for j in range(5)]
            stroke(pts, 0.007, mix(CUT, WOOD, 0.51))


def button(x, y, z, r):
    # The convex cap catches light on the top left, brass reflected below.
    m = v((x, y, z + 0.49 * r), Z, SHINE)
    row = [
        v((x + r * cos(a), y + r * sin(a), z), (cos(a), sin(a), 0.21), mix(BRONZE, GOLD, 0.5 + 0.5 * sin(a)))
        for a in angles(14)
    ]
    for i in range(len(row)):
        face(m, row[i - 1], row[i])


def band(y, d):
    # Hammered rolled edge above and below; three broad brass-capped rivets.
    prev = None
    for dy, h, c, b in [
        (-0.087, 0, CUT, -1),
        (-0.079, 0.026, IRON, -0.55),
        (-0.061, 0.039, WORN, 0),
        (0.054, 0.039, IRON, 0),
        (0.073, 0.034, "ad9073", 0.65),
        (0.084, 0, WORN, 1),
    ]:
        row = [v((x, y + dy, d + h), (0, b, 1), c) for x in (-0.95, 0.95)]
        if prev:
            stitch(prev, row, False)
        prev = row
    for x in (-0.715, 0, 0.715):
        button(x, y, d + 0.039, 0.042)


def knocker(d):
    disc(0.554, 1.415, d, [(0.106, 0, CUT, 4), (0.09, 0.047, BRONZE, 1), (0.067, 0.054, GOLD, 0.2)], 10)
    disc(0.554, 1.41, d + 0.054, [(0.055, 0, IRON, 3), (0.045, 0.055, WORN, 1)], 9)
    prev = None
    for j in range(25):
        t = tau * j / 24
        row = []
        for j2 in range(5):
            a = pi * j2 / 4
            r = 0.183 + 0.042 * cos(a)
            col = mix("713e22", "ffda85", (0.5 + 0.5 * cos(2 * a - t * 7)) ** 2)
            row.append(
                v(
                    (0.554 + r * cos(t), 1.2 + r * sin(t), d + 0.074 * sin(a)),
                    (cos(t) * cos(a), sin(t) * cos(a), sin(a)),
                    col,
                    0,
                    0,
                )
            )
        if prev:
            stitch(prev, row, False)
        prev = row


def lock(d):
    disc(
        0,
        1.27,
        d,
        [
            (0.25, 0, CUT, 4),
            (0.247, 0.042, BRONZE, 3),
            (0.223, 0.061, SHINE, 0.25),
            (0.207, 0.061, GOLD, 0),
            (0.19, 0.054, "d6a451", 0),
        ],
        30,
    )
    pts = []
    for i in range(40):
        a = tau * i / 35 + 0.39
        r = 0.105 + i * 0.00193
        pts.append((r * cos(a), 1.27 + r * sin(a), d + 0.055))
    stroke(pts, 0.014, CUT)
    keyhole(1.29, d + 0.057, 0.047)


def curve(controls, steps):
    out = []
    for i in range(len(controls) - 1):
        p, q, r, s = [controls[max(0, min(j, len(controls) - 1))] for j in range(i - 1, i + 3)]
        for j in range(steps):
            t = j / steps
            out.append(
                tuple(
                    b + t * 0.5 * ((c - a) + t * ((2 * a - 5 * b + 4 * c - d) + t * (3 * b - 3 * c + d - a)))
                    for a, b, c, d in zip(p, q, r, s)
                )
            )
    return out + [controls[-1]]


def root(nodes, d, steps=2):
    """Half-round root moulding, embedded flat side against the planks."""
    pts = curve(nodes, steps)
    prev = None
    for i, (x, y, r) in enumerate(pts):
        dx, dy = norm(sub(pts[min(i + 1, len(pts) - 1)][:2], pts[max(0, i - 1)][:2]))
        row = []
        for j, col in enumerate([DARK, "864620", "f2ab69", "cd7b3a", "9b4d2a", CUT]):
            a = j * pi / 5
            k = r * cos(a)
            row.append(
                v(
                    (x + dy * k, max(0, y - dx * k), d + 0.75 * r * sin(a)),
                    (dy * cos(a), -dx * cos(a), sin(a)),
                    col,
                )
            )
        if prev:
            stitch(prev, row, False)
        prev = row


def gate(d):
    # Keep the curls under the *inner* arch, which masks the top half metre.
    for s in [-1, 1]:
        root(
            [
                (x * s, y, r)
                for x, y, r in [
                    (0.63, 0, 0.143),
                    (0.638, 0.129, 0.144),
                    (0.789, 0.49, 0.128),
                    (0.706, 1, 0.14),
                    (0.791, 1.55, 0.128),
                    (0.64, 1.99, 0.125),
                    (0.46, 2.19, 0.113),
                    (0.135, 2.25, 0.093),
                    (0.081, 2.13, 0.075),
                    (0.187, 2.076, 0.06),
                    (0.233, 2.141, 0.036),
                    (0.187, 2.165, 0.001),
                ]
            ],
            d,
            4,
        )
        root(
            [
                (x * s, y, r)
                for x, y, r in [
                    (0.747, 0.84, 0.042),
                    (0.605, 0.57, 0.067),
                    (0.43, 0.43, 0.061),
                    (0.352, 0.23, 0.041),
                    (0.232, 0.13, 0.001),
                ]
            ],
            d,
            3,
        )
        root(
            [
                (x * s, y, r)
                for x, y, r in [
                    (0.77, 1.44, 0.036),
                    (0.58, 1.801, 0.062),
                    (0.46, 1.866, 0.047),
                    (0.39, 1.826, 0.026),
                    (0.414, 1.776, 0.001),
                ]
            ],
            d,
            3,
        )
    disc(
        0,
        1.33,
        d,
        [
            (0.45, 0, CUT, 4),
            (0.443, 0.052, BRONZE, 3),
            (0.415, 0.089, SHINE, 0.65),
            (0.37, 0.089, GOLD, 0.1),
            (0.35, 0.069, BRONZE, 0),
        ],
        36,
    )
    spiral(1.419, d + 0.07, 0.249, 72)
    keyhole(1.104, d + 0.072, 0.045)


def doors():
    global side
    for name in ("leaf", "locked", "boss"):
        start("door_" + name)
        boss = name == "boss"
        d = boards(boss)
        for side in [1, -1]:
            grain(boss, d)
            if boss:
                gate(d)
            else:
                for y in [0.546, 1.897]:
                    band(y, d)
                knocker(d)
                if name == "locked":
                    lock(d)


def octagon(w, d, r):
    return [
        (w - r, d),
        (-w + r, d),
        (-w, d - r),
        (-w, -d + r),
        (-w + r, -d),
        (w - r, -d),
        (w, -d + r),
        (w, d - r),
    ]


def frame(w, d, rows, ink=0):
    prev = None
    for y, inset, c, ny, g in rows:
        ring = octagon(w - inset, d - inset, 0.033)
        row = []
        for i, (x, z) in enumerate(ring):
            nx, nz = norm((x * 0.19, z)) if i % 4 in [0, 1] else norm((x, z * 0.24))
            if ny is None:
                n = Y
            elif ny == "lining":
                n = (0, -1, 0)
            elif isinstance(ny, tuple):
                n = (-nx, ny[0], -nz)
            else:
                n = (nx, ny, nz)
            row.append(v((x, y, z), n, c, g, ink))
        if prev:
            stitch(prev, row)
        prev = row
    return row


def foot(x, z, h, big):
    prev = None
    for f, r in [(0, 0.083), (0.16, 0.098), (0.74, 0.079), (1, 0.108)] if big else [(0, 0.064), (1, 0.075)]:
        row = []
        for a in angles(8):
            k = (1 - f) ** 2 if big else 0
            dx = x + (1 if x > 0 else -1) * 0.061 * k
            col = mix(BARK, SHINE, 0.19 + 0.18 * cos(a + 1) - 0.13 * f)
            row.append(
                v((dx + r * cos(a), h * f, z + r * sin(a)), (cos(a), -0.24 if f < 0.2 else 0.07, sin(a)), col)
            )
        if prev:
            stitch(prev, row)
        prev = row


def hasp(h, d):
    # A single pressed brass leaf, point down, with a shadowed bow.
    prev = None
    for f, z, c in [(1, 0, BRONZE), (0.97, 0.024, GOLD), (0.83, 0.041, SHINE)]:
        row = []
        for i in range(20):
            a = i * pi / 10
            x = 0.106 * sin(a) * (0.8 + 0.24 * cos(a))
            y = 0.122 * cos(a) - 0.035 * max(0, -cos(a)) ** 7
            row.append(
                v((x * f, h - 0.09 + y * f, d + z), (x * 5, y * 4, 1), mix(c, BRONZE, 0.36 * (1 + sin(a))))
            )
        if prev:
            stitch(prev, row)
        prev = row
    m = v((0, h - 0.09, d + 0.041), Z, GOLD)
    for i in range(20):
        face(m, row[i - 1], row[i])
    keyhole(h - 0.07, d + 0.042, 0.024)


def body(big, w, h, d, x, b):
    global side
    u = 0.136 if big else 0.09
    # Contiguous outside, rolled top return and inset cloth. Each stave has a
    # bright top bevel, narrow dark V and a soft umber foot.
    rows = []
    for i, c in enumerate([WOOD, "b47a4a", LIGHT]):
        pitch = (h - u - 0.019) / 3
        a = u + i * pitch
        rows.extend(
            [
                (a, 0.031, CUT, -0.8, 0),
                (a + 0.012, 0.018, mix(c, CUT, 0.26), 0, 0),
                (a + pitch - 0.01, 0.018, mix(c, SUN, 0.15), 0.14, 0),
            ]
        )
    rows.extend(
        [
            (h - 0.017, 0.026, CUT, 0, 0),
            (h, 0.023, BARK, 1, 0),
            (h, 0.064, WOOD, None, 0),
            (h - 0.014, 0.081, "64b4a3", (-0.2,), 0),
            (h - 0.09, 0.089, TEAL, (0,), 0),
            (u + 0.05, 0.089, "29534b", (0.5,), 0),
        ]
    )
    last = frame(w, d, rows, 1)
    for i in range(8):
        face(last[i - 1], last[i], v((0, u + 0.05, 0), Y, TEAL, 0, 1))
        ring = octagon(w - 0.031, d - 0.031, 0.033)
        face(*(v((a, u, bz), (0, -1, 0), CUT, 0, 1) for a, bz in [ring[i - 1], ring[i], (0, 0)]))
    if big:
        frame(
            w,
            d,
            [
                (h - 0.022, 0.017, BRONZE, -1, 0),
                (h - 0.017, 0.01, GOLD, 0, 0),
                (h - 0.012, 0.013, SUN, 0, 0.58),
                (h - 0.004, 0.013, SUN, 0, 0.58),
                (h, 0.019, BRONZE, 0.8, 0),
            ],
        )
        frame(
            w,
            d,
            [
                (u - 0.012, 0.035, CUT, -1, 0),
                (u, 0.016, BRONZE, -0.35, 0),
                (u + 0.021, 0.012, SHINE, 0.47, 0),
                (u + 0.026, 0.021, WOOD, 1, 0),
            ],
        )
    for side in (1, -1):
        for s in (-1, 1):
            foot(s * x, d - (0.139 if big else 0.104), u, big)
            prev = None
            for dx, dz, c in [
                (-b, 0.025, BRONZE),
                (-b + 0.01, 0.002, SUN),
                (b - 0.01, 0.002, GOLD),
                (b, 0.025, BRONZE),
            ]:
                row = [
                    v((x * s + dx, y, d - dz), (dx * 9, 0, 1), mix(c, CUT, k))
                    for y, k in [(u, 0.22), (0.59 * h, 0), (h, 0.13)]
                ]
                if prev:
                    stitch(prev, row, False)
                prev = row
            for y in [u + 0.064, h - 0.072] if big else [u + 0.059]:
                button(s * x, y, d - 0.002, 0.036)
        for j in range(3):
            a = (-1) ** j
            stroke(
                [
                    (
                        a * (0.115 + 0.043 * i),
                        u + (j + 0.48) * (h - u - 0.019) / 3 + 0.009 * sin(i * 1.47 + j),
                        d - 0.017,
                    )
                    for i in range(5)
                ],
                0.0055,
                "82502e",
            )
    side = 1
    if big:
        disc(
            0,
            h - 0.115,
            d - 0.018,
            [
                (0.15, 0, CUT, 4),
                (0.15, 0.045, BRONZE, 3),
                (0.135, 0.065, SHINE, 0.62),
                (0.12, 0.065, GOLD, 0),
                (0.11, 0.059, BRONZE, 0),
            ],
            32,
        )
        spiral(h - 0.115, d + 0.06, 0.102, 60)
    else:
        hasp(h, d - 0.017)


def lid(big, w, h, d, x, b):
    # One continuous 24-segment half barrel. Parallel, slightly proud bands
    # use the same angles as the staves, so their borders stay perfectly snug.
    r = d - 0.015
    for i in range(24):
        prev = None
        for t in (i * pi / 24, (i + 1) * pi / 24):
            n = (0, sin(t), cos(t))
            c = ["ad7042", "ba8151", "a56843", "b87c4d", "b58052", "a06840"][i // 4]
            if i % 4 == 0 and t == i * pi / 24:
                c = mix(c, CUT, 0.73)
            row = [v((s * (w - 0.012), h + r * sin(t), r * cos(t)), n, c, 0, 1) for s in [-1, 1]]
            if prev:
                stitch(prev, row, False)
            prev = row
    for s in [-1, 1]:
        prev = None
        for i in range(25):
            t = i * pi / 24
            row = [
                v((x * s + dx, h + rad * sin(t), rad * cos(t)), (nx, sin(t), cos(t)), c)
                for dx, rad, nx, c in [
                    (-b, r, -1, BRONZE),
                    (-b + 0.011, d, -0.25, mix(SHINE, SUN, 0.5 + 0.5 * cos(7 * t))),
                    (b - 0.011, d, 0.25, mix(GOLD, SHINE, 0.5 + 0.5 * cos(7 * t))),
                    (b, r, 1, BRONZE),
                ]
            ]
            if prev:
                stitch(prev, row, False)
            prev = row
        prev = None
        for i in range(25):
            t = i * pi / 24
            rim = (s * w, h + (r - 0.022) * sin(t), (r - 0.022) * cos(t))
            row = [
                v((s * (w - 0.012), h + r * sin(t), r * cos(t)), (s * 0.5, sin(t), cos(t)), BRONZE, 0, 1),
                v(rim, (s, 0.2 * sin(t), 0.2 * cos(t)), SHINE, 0, 1),
                v(rim, (s, 0, 0), LIGHT, 0, 1),
                v((s * w, h, 0), (s, 0, 0), WOOD, 0, 1),
            ]
            if prev:
                stitch(prev[:2], row[:2], False)
                face(prev[2], row[2], row[3])
            prev = row
        # A sunlit arched reveal and two incised strokes on the end board.
        for j in range(2):
            last = None
            for i in range(6):
                z = (i / 5 - 0.5) * r * (1.52 if not j else 1.08)
                y = h + r * (0.21 + 0.3 * j + 0.025 * sin(i * 1.8 + j))
                k = 0.006 if i not in (0, 5) else 0.001
                row = [
                    v((s * (w + 0.001), y + k * sign, z), (s, 0, 0), c)
                    for sign, c in [(-1, "a96f3c"), (1, CUT)]
                ]
                if last:
                    stitch(last, row, False)
                last = row
    for i in [-1, 1]:
        face(
            *(
                v((sx * w2, h, i * z), (0, -1, 0), CUT, 0, 1)
                for sx, w2, z in [
                    (-1, w - 0.012, r),
                    (1, w - 0.012, r),
                    (1, w, r - 0.022),
                    (-1, w, r - 0.022),
                ]
            )
        )
    for end in [-1, 1]:
        face(
            *(
                v((sx * w, h, sz * end * (r - 0.022)), (0, -1, 0), CUT, 0, 1)
                for sx, sz in [(-1, 0), (1, 0), (1, 1), (-1, 1)]
            )
        )
    # Slightly padded liner with a shadow under its turned edge.
    ring = frame(
        w,
        d,
        [
            (h - 0.001, 0.056, CUT, "lining", 0),
            (h - 0.003, 0.066, LIGHT, "lining", 0),
            (h - 0.003, 0.08, "285552", "lining", 0),
            (h - 0.009, 0.108, TEAL, "lining", 0),
        ],
    )
    for i in range(8):
        face(ring[i - 1], ring[i], v((0, h - 0.016, 0), (0, -1, 0), "57ab98"))
    if big:
        frame(
            w + 0.011,
            d,
            [
                (h, 0.02, BRONZE, -1, 0),
                (h + 0.009, 0.003, GOLD, -0.3, 0),
                (h + 0.029, 0.003, SHINE, 0.5, 0),
                (h + 0.043, 0.023, BRONZE, 1, 0),
            ],
        )


def roll():
    prev = None
    for x, r, c in [
        (-0.245, 0.063, "d8ac67"),
        (-0.23, 0.067, "f6dfa3"),
        (-0.036, 0.066, "fff0c1"),
        (-0.033, 0.071, "b24837"),
        (0.033, 0.071, "e56444"),
        (0.036, 0.066, "f8d57e"),
        (0.24, 0.064, "fff0b5"),
    ]:
        row = [v((x, 0.849 + r * sin(a), r * cos(a)), (0, sin(a), cos(a)), c, 0, 1) for a in angles(12)]
        if prev:
            stitch(prev, row)
        else:
            first = row
        prev = row
    for s, row in [(-1, first), (1, prev)]:
        m = v((s * 0.245, 0.849, 0), (s, 0, 0), "ca9552", 0, 1)
        for i in range(12):
            face(m, row[i - 1], row[i])
        # Rolled parchment, seen down the ends.
        last = None
        for i in range(32):
            a = tau * i / 19
            rad = 0.014 + i * 0.00138
            arc = [
                v((s * 0.246, 0.849 + (rad + offset) * sin(a), (rad + offset) * cos(a)), (s, 0, 0), "af6e38")
                for offset in (-0.004, 0.004)
            ]
            if last:
                stitch(last, arc, False)
            last = arc
    for s in [-1, 1]:
        face(
            *(
                v((s * x, y, z), (0, 0.52, 1), "d64431")
                for x, y, z in [
                    (0.012, 0.893, 0.052),
                    (0.048, 0.809, 0.077),
                    (0.117, 0.799, 0.07),
                    (0.044, 0.893, 0.051),
                ]
            )
        )
    disc(0, 0.865, 0.062, [(0.035, 0, BRONZE, 3), (0.027, 0.016, SHINE, 1)], 12)


def bell():
    # Upturned leaf, river pebble, brass bell with dark mouth.
    prev = None
    for j in range(9):
        u = j / 4 - 1
        row = []
        for k in [-1, 0, 1]:
            row.append(
                v(
                    (
                        u * 0.226,
                        0.783 + 0.144 * u * u + 0.073 * abs(k) * (1 - u * u),
                        0.117 * k * (1 - u * u),
                    ),
                    (-u, -0.55, k),
                    ["a2bf64", "647e37", "a7be57"][k + 1],
                )
            )
        if prev:
            stitch(prev, row, False)
        prev = row
    prev = None
    for j in range(9):
        t = pi * j / 8
        row = [
            v(
                (0.116 * cos(a) * sin(t), 0.898 + 0.108 * cos(t), 0.102 * sin(a) * sin(t)),
                (cos(a) * sin(t), cos(t), sin(a) * sin(t)),
                mix("256659", "72d3c4", 0.5 + 0.5 * cos(t)),
                0.12,
                1,
            )
            for a in angles(18)
        ]
        if prev:
            stitch(prev, row)
        prev = row
    prev = None
    for y, r, c in [
        (0.855, 0.054, BRONZE),
        (0.867, 0.059, SHINE),
        (0.88, 0.045, BRONZE),
        (0.934, 0.032, SHINE),
        (0.969, 0, BRONZE),
    ]:
        row = [v((r * cos(a), y, 0.111 + r * sin(a)), (cos(a), 0.4, sin(a)), c) for a in angles(10)]
        if prev:
            stitch(prev, row)
        prev = row
    disc(0, 0.855, 0.149, [(0.017, 0, BRONZE, 3), (0.012, 0.011, GOLD, 0.3)], 8)


def chests():
    for big in (False, True):
        base = "chest_big" if big else "chest_small"
        w, h, d, x, b = (0.7, 0.6, 0.45, 0.498, 0.09) if big else (0.5, 0.45, 0.35, 0.352, 0.053)
        start(base)
        body(big, w, h, d, x, b)
        start(base + "_lid", (0, h, -d))
        lid(big, w, h, d, x, b)
    start("chest_small_map")
    roll()
    start("chest_small_chime")
    bell()


def check(vs, idx):
    # The packer snaps positions to this grid. Check after rounding, including
    # the joins where two neighbouring boards have different colours.
    points = [tuple(round(x * 16384) for x in vertex[:3]) for vertex in vs]
    edges = Counter()
    for i, j, k in zip(idx[::3], idx[1::3], idx[2::3]):
        a, b, c = points[i], points[j], points[k]
        assert any(cross(sub(b, a), sub(c, a))), "zero area after packing"
        assert vs[i][-1] == vs[j][-1] == vs[k][-1]
        if vs[i][-1]:
            edges.update([(a, b), (b, c), (c, a)])
    assert all(edges[q, p] == count for (p, q), count in edges.items()), "open ink hull"


def main():
    doors()
    chests()
    for name, m in meshes.items():
        vs, idx = m.values()
        tris = len(idx) // 3
        hull = sum(vs[i][-1] for i in idx[::3])
        print(name, tris, "ink", hull, flush=True)
        check(vs, idx)

    # Budget the most expensive small variant, including its ornament.
    def size(*names):
        return sum(len(meshes["int_" + name]["indices"]) // 3 for name in names)

    assert (
        size("chest_small", "chest_small_lid") + max(size("chest_small_map"), size("chest_small_chime"))
        <= 1600
    )
    assert size("chest_big", "chest_big_lid") <= 2600
    for name, limit in [("leaf", 900), ("locked", 1300), ("boss", 2800)]:
        assert size("door_" + name) <= limit * 1.6
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "mesh.json"
        src.write_text(json.dumps(meshes))
        subprocess.run(["node", Path(__file__).with_name("pack.mjs").resolve(), src], cwd=ROOT, check=True)


if __name__ == "__main__":
    main()
