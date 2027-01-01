"""Starseed Isle. Dungeon architecture, in local metres, +Y up and +Z into the room."""

import json
import runpy
import subprocess
import tempfile
from collections import Counter
from itertools import pairwise
from math import cos, pi, sin, tau
from pathlib import Path

import numpy as np

# Use the actual Heartwood profiles, pitch and paint on adjoining pieces.
wood = runpy.run_path(str(Path(__file__).resolve().parents[1] / "root-rooms/build.py"))
Mesh, root, spiral, unit, mix, meshes = [
    wood[k] for k in ("Mesh", "root", "spiral", "unit", "mix", "meshes")
]
V = np.array
X, Y, Z = np.eye(3)
BARK, HONEY, GROOVE = "7d5238", "a8744c", "4c3226"
STONE, LIGHT, JOINT = "b09c86", "cbb79c", "6f5f5a"
DARK = "352820"


def crown(kind, variant):
    turn = variant == 3
    m = Mesh("crown_" + kind + "_" + ("a", "b", "c", "corner")[variant], 260)
    # Distance along a corner includes both straight shoulders and the tangent quarter arc.
    length = 2 + (pi / 2 if turn else 0)

    def frame(t):
        s = t * length
        if not turn:
            return (s - 1) * X, Z
        if s < 1:
            return (s - 1) * X + Z, Z
        if s > length - 1:
            return X + (length - 1 - s) * Z, X
        n = cos(s - 1) * Z + sin(s - 1) * X
        return n, n

    rows = []
    if kind == "root":
        # The two flutes cross, separating again at the socket. Front half only.
        steps = 14 if turn else 10
        for i in range(steps + 1):
            t = i / steps
            p, f = frame(t)
            w = sin(pi * t) ** 2 if 1 < i < steps - 1 else 0
            h = 3.082 + w * (0.098 * sin(t * tau + variant * 2) - 0.024)
            k = w * sin(2 * tau * t + variant * 1.9)
            row = []
            for dh, dz, slope, c in [
                (-0.177, -0.044, -1, GROOVE),
                (-0.174, 0.09, -0.67, BARK),
                (-0.12 + 0.015 * k, 0.178 - 0.031 * k, -0.26, "b47b50"),
                (-0.081 + 0.05 * k, 0.183, 0.23, BARK),
                (-0.044 + 0.048 * k, 0.149, -0.12, GROOVE),
                (0.02 + 0.042 * k, 0.221, -0.25, "b38253"),
                (0.101, 0.194, 0.37, BARK),
                (0.19, 0.108, 0.8, DARK),
                (0.2, -0.1, 1, DARK),
            ]:
                row.append(m.v(p + (h + dh) * Y + dz * f, 0.85 * f + slope * Y, c))
            rows.append(row)
        if not turn:
            t = [0.31, 0.57, 0.76][variant]
            x = t * 2 - 1
            side = 1 if variant != 1 else -1
            root(
                m,
                [
                    (x - 0.18 * side, 3.037, 0.045, 0.077),
                    (x, 2.958, 0.154, 0.09),
                    (x + 0.06 * side, 2.823, 0.112, 0.067),
                    (x + 0.14 * side, 2.714, -0.016, 0.019),
                ],
                6,
                8,
                Z,
                ink=0,
                ridges=3,
            )
    else:
        # Each valley rests against the next boulder. Same profile and tangent either end.
        sizes = ([0, 0.44, 1], [0, 0.28, 0.7, 1], [0, 0.59, 1], [0, 0.23, 0.51, 0.76, 1])[variant]
        for j, (a, b) in enumerate(pairwise(sizes)):
            for i in range(0 if not j else 1, 6):
                u = i / 5
                t = a + (b - a) * u
                p, f = frame(t)
                r = sin(pi * u) ** 0.54 if i % 5 else 0
                k = sin(7 * j + 2.7 * variant + u * 1.2)
                h = 3.082 + 0.048 * k * r
                row = []
                for dy, z, slope, c in [
                    (-0.145, -0.05, -1, JOINT),
                    (-0.124, 0.12, -0.72, STONE),
                    (-0.038, 0.236, -0.15, LIGHT),
                    (0.065, 0.219, 0.27, STONE),
                    (0.155, 0.134, 0.68, JOINT),
                    (0.16, -0.1, 1, DARK),
                ]:
                    depth = z * (0.45 + 0.55 * r) if z > 0 else z
                    n = (
                        f * (1 - abs(slope) * 0.7)
                        + Y * slope
                        + np.cross(Y, f) * (-0.56 * cos(pi * u) if i % 5 else 0)
                    )
                    row.append(
                        m.v(
                            p + Y * (h + dy * (0.81 + r * (0.49 + 0.075 * k))) + f * depth,
                            n,
                            mix(JOINT, c, r),
                        )
                    )
                rows.append(row)
        # Two short collars make the joint tangent to both neighbouring profiles.
        for i, direction in [(0, X), (-1, Z if turn else -X)]:
            ring = [m.v(m.points[q] + 0.018 * direction, m.normals[q], m.colours[q]) for q in rows[i]]
            rows.insert(1 if i == 0 else len(rows) - 1, ring)
    for a, b in pairwise(rows):
        m.join(a, b, False)
    for row, other, axis in [(rows[0], rows[1], X), (rows[-1], rows[-2], Z if turn else -X)]:
        for i, j in zip(row, other):
            assert np.allclose(unit(m.points[j] - m.points[i]), axis)
    return [np.array([m.points[i] for i in row]) for row in (rows[0], rows[-1])]


def pillar(kind):
    prev = None
    m = Mesh("pillar_" + kind, 700)
    if kind == "root":
        for k in range(3):
            for i, (y, d, r) in enumerate(
                [
                    (0, 0.298, 0.25),
                    (0.115, 0.277, 0.245),
                    (0.34, 0.23, 0.239),
                    (0.78, 0.207, 0.247),
                    (1.24, 0.212, 0.235),
                    (1.72, 0.219, 0.238),
                    (2.2, 0.206, 0.246),
                    (2.61, 0.22, 0.243),
                    (2.94, 0.243, 0.249),
                    (3.2, 0.28, 0.27),
                ]
            ):
                a = k * tau / 3 + y * 0.68
                radial = cos(a) * Z + sin(a) * X
                row = []
                for j in range(10):
                    phi = j * tau / 10
                    b = a + phi + 0.38 * y
                    n = cos(b) * Z + sin(b) * X
                    u = 0.5 - 0.5 * cos(4 * phi)
                    col = mix("563624", "b87c4c", u)
                    col = mix(col, "c28c59", 0.32 * u)
                    pt = radial * d + Y * y + n * r * (0.959 + 0.06 * u)
                    row.append(m.v(pt, n + Y * (0.33 if y < 0.34 else -0.29 if y > 2.9 else 0), col))
                if i:
                    m.join(prev, row)
                prev = row
            m.fan(prev, m.v(radial * d + Y * y, Y, DARK))
            # Broad feet split into small toes at the floor.
            a = k * tau / 3 - 0.58
            n = cos(a) * Z + sin(a) * X
            root(
                m,
                [
                    [*(Y * y + n * d), r]
                    for y, d, r in [(0.4, 0.165, 0.062), (0.143, 0.391, 0.127), (0.039, 0.492, 0.06)]
                ],
                3,
                6,
                np.cross(n, Y),
                ink=0,
                ridges=3,
                tip=True,
            )
    else:
        for k, (low, high) in enumerate([(0, 1.02), (1.02, 2.05), (2.05, 3.2)]):
            for i, (t, r, c, s) in enumerate(
                [
                    (0, 0.4, JOINT, -0.8),
                    (0.064, 0.45, STONE, -0.48),
                    (0.22, 0.446, LIGHT, -0.06),
                    (0.77, 0.437, STONE, 0.06),
                    (0.94, 0.432, LIGHT, 0.58),
                    (1, 0.396, JOINT, 0.92),
                ]
            ):
                row = []
                for j in range(20):
                    a = tau * j / 20
                    n = cos(a) * Z + sin(a) * X
                    y = (
                        low
                        + t * (high - low)
                        + (1 - t) * (0.069 * cos(2 * a + k) if k else 0)
                        + t * (0.069 * cos(2 * a + k + 1) if k < 2 else 0)
                    )
                    radius = r * (1 + 0.048 * sin(3 * a + 2 * k + t) + 0.033 * cos(5 * a + k))
                    if y < 0.25 or y > 2.94:
                        radius += 0.053
                    row.append(
                        m.v(radius * n + Y * y, n + Y * s, mix(c, JOINT, 0.07 + 0.065 * sin(3 * a + k)))
                    )
                if i:
                    m.join(prev, row)
                elif k:
                    m.fan(row, m.v(Y * low, -Y, JOINT))
                prev = row
            m.fan(row, m.v(Y * high, Y, JOINT if k < 2 else DARK))


def keystone(m):
    prev = None
    outline = [
        (-0.154, -0.214),
        (0.154, -0.214),
        (0.187, -0.183),
        (0.263, 0.204),
        (0.21, 0.242),
        (-0.21, 0.242),
        (-0.263, 0.204),
        (-0.187, -0.183),
    ]
    for i, (s, z, c) in enumerate(
        [
            (1, 0.993, "55352a"),
            (0.996, 1.075, "a37043"),
            (0.864, 1.108, "e3b575"),
            (0.766, 1.108, "98623e"),
        ]
    ):
        row = []
        for x, y in outline:
            n = unit(X * x + Y * y)
            row.append(m.v(s * x * X + (2.823 + s * y) * Y + z * Z, n * (1 - i / 3) + Z * (i / 3), c))
        if i:
            m.join(prev, row)
        prev = row
    m.fan(row, m.v(Z * 1.108 + Y * 2.823, Z, "885134"))
    spiral(m, Z * 1.106 + Y * 2.827, 0.142, 0.012, 50)


def arch(kind):
    prev = None
    m = Mesh("arch_" + kind, 1100)
    keystone(m)
    for side in (-1, 1):

        def jamb(a, side=side):
            if a < 0:
                return V([side * 1.056, 1.9 + a, 1]), side * X
            return V([side * 1.046 * cos(a), 1.9 + 0.818 * sin(a), 1]), unit(
                side * X * 0.818 * cos(a) + Y * 1.046 * sin(a)
            )

        if kind == "root":
            for i, a in enumerate(
                [-1.9, -1.74, -1.49, -1.02, -0.6, -0.24, 0, 0.24, 0.48, 0.7, 0.92, 1.14, 1.38, pi / 2]
            ):
                p, n = jamb(a)
                row = []
                for d, z, c in [
                    (-1, -0.009, GROOVE),
                    (-0.73, 0.079, BARK),
                    (-0.39, 0.107, "c18a58"),
                    (0.05, 0.068, GROOVE),
                    (0.57, 0.1, "bb8254"),
                    (1, -0.008, GROOVE),
                ]:
                    w = 0.089 if a <= 0 else 0.104 + 0.052 * sin(a)
                    grain = sin(i * 1.18 + side) * (0.032 if a < 0 else 0.05)
                    z += 0.011 * sin(d * pi) * sin(i * 0.84)
                    d += grain * (1 - abs(d)) / w
                    if i == 13:
                        z *= 0.55
                        w = 0.108
                    row.append(
                        m.v(
                            p + n * (w * d + 0.006 * sin(1.4 * i)) + Z * z,
                            Z * (1 - 0.75 * abs(d)) + n * d,
                            c,
                        )
                    )
                if i:
                    m.join(prev, row, False)
                prev = row
        else:
            spans = [
                -1.9,
                -1.4 + 0.09 * side,
                -0.63 + 0.08 * side,
                0,
                0.42 + 0.06 * side,
                0.945 - 0.02 * side,
                1.45,
            ]
            for j, (a, b) in enumerate(pairwise(spans)):
                row = []
                for u, d in [
                    (0, -0.44),
                    (0.11, -1),
                    (0.82, -0.92),
                    (1, -0.34),
                    (0.96, 0.65),
                    (0.49, 0.92 + 0.08 * sin(j + side)),
                    (0, 0.5),
                ]:
                    p, n = jamb(a + (b - a) * u)
                    w = (
                        0.088 + 0.013 * sin(j * 2 + side)
                        if j < 3
                        else 0.117 + 0.044 * sin(a + (b - a) * u)
                    )
                    row.append(m.v(p + n * (w * d) - Z * 0.002, n * d + 0.26 * Z, JOINT))
                p, n = jamb((a + b) * 0.5)
                face = []
                for k in row:
                    v = m.points[k] - p
                    face.append(
                        m.v(
                            p + 0.75 * v + 0.079 * Z,
                            Z + 0.67 * unit(v),
                            mix(STONE, LIGHT, 0.46 + 0.43 * sin(k)),
                        )
                    )
                m.join(row, face)
                m.fan(face, m.v(p + 0.108 * Z, Z, LIGHT))
    for p in m.points:
        # Keep the two-metre opening clear, including the spring of the elliptical arch.
        p[0] = np.clip(p[0], -1.148, 1.148)
        if p[1] <= 1.9:
            p[0] = np.sign(p[0]) * (1 + 0.146 * (abs(p[0]) - 0.94) / 0.21)
        elif abs(p[0]) < 1:
            p[1] = max(p[1], 1.9 + 0.7 * (1 - p[0] ** 2) ** 0.5 + 0.003)
    # Both faces, same handed spiral. The passage itself stays clear.
    N = len(m.points)
    for i in range(N):
        m.v(m.points[i] * [-1, 1, -1], m.normals[i] * [-1, 1, -1], m.colours[i], 0, m.glow[i])
    for a, b, c in list(m.triangles):
        m.tri(a + N, b + N, c + N)


def shaft(m, cellar=False, lift=False):
    prev = None
    # Cross sections of the earthen bore. Cool at the sides, pale at its distant lip.
    base = 1.48 if cellar else 0
    for i, (t, tone, glow) in enumerate(
        [
            (0, "6b4430", 0.08),
            (0.24, "995a37", 0.21),
            (0.5, "cf8744", 0.39),
            (0.7, "ffbf6f", 0.56),
            (0.88, "ffe2a0", 0.79),
            (1, "ffe2a0", 0.84),
        ]
    ):
        y = base + t * (3.19 - base)
        row = []
        for a in np.linspace(-pi / 2, pi / 2, 17):
            x = sin(a) * (0.84 if cellar else 1)
            z = -0.952 + (1 - cos(a)) * (0.09 if cellar else 0.59 if lift else 0.47)
            h = y
            if cellar:
                h -= 0.79 * t**3 * (1 - cos(a))
            c = mix(tone, "6b4430", (0.99 - 0.104 * t) * abs(sin(a)) ** 2)
            row.append(
                m.v([x, h, z], Z * cos(a) - X * sin(a) * 0.54, c, 0, glow * (0.46 + 0.54 * cos(a)))
            )
        if i:
            m.join(prev, row, False)
        prev = row


def tread(m, i, cellar):
    prev = None
    h = 0.26 if cellar else 0.27
    run = 1.9 / 6 if cellar else 0.24
    y = (i + 1) * h
    front = (0.95 if cellar else 0) - i * run
    width = 0.869 if cellar else 0.924
    # The flat split face folds over into a rounded bark nose. Continue the skirt to the floor.
    profile = [
        (0, -run, "513123", -1, 0),
        (0, -0.034, "583522", 0, 1),
        (y - h + 0.014, -0.034, GROOVE, 0, 1),
        (y - h + 0.047, 0.002, "633b2a", -0.65, 0.77),
        (y - h + 0.103, 0.032, "885735", -0.25, 1),
        (y - 0.085, 0.036, "bb8351", 0.25, 1),
        (y - 0.028, 0.014, "ab6c41", 0.7, 0.74),
        (y, -0.033, "dca867", 1, 0.08),
        (y, -run * 0.58, "ad7544", 1, 0),
        (y, -run, "8f5839", 1, 0),
    ]
    for j, u in enumerate([-1, -0.86, -0.39, 0.19, 0.84, 1]):
        row = []
        for k, (dy, z, c, ny, nz) in enumerate(profile):
            bend = 0.016 * sin(u * 6 + i * 4 + k * 0.4) * (2 < k < 8)
            p = [width * u, dy + bend * 0.48, front + z + bend - 0.025 * abs(u) ** 9 * (k < 8)]
            col = mix(c, "ffd37b", 0.23 * (i + 1) / (6 if cellar else 4) if k > 3 else 0)
            col = mix(col, GROOVE, 0.66 * abs(u) ** 5)
            row.append(m.v(p, Y * ny + Z * nz + X * u**13, col, 0, 0.024 * i * (k > 3)))
        if j:
            m.join(prev, row, False)
        if j in (0, 5):
            side = [m.v(m.points[q], X * u, mix("98643f", GROOVE, 0.52)) for q in row]
            m.fan(side, m.v([width * u, y * 0.48, front - run * 0.57], X * u, "855533"))
        prev = row


def stairs(cellar):
    name = "int_stair_up" if cellar else "int_root_stair"
    m = Mesh(name, 1400 if cellar else 1200)
    light = Mesh(name + "_light", 180)
    shaft(light, cellar=cellar)
    for i in range(6 if cellar else 4):
        tread(m, i, cellar)
    for s in [-1, 1]:
        path = (
            [
                (s * 0.879, 0, 0.83, 0.132),
                (s * 0.894, 0.45, 0.69, 0.116),
                (s * 0.893, 1.29, -0.18, 0.102),
                (s * 0.84, 2.18, -0.814, 0.127),
                (s * 0.709, 2.817, -0.826, 0.137),
                (s * 0.40, 3.098, -0.843, 0.12),
                (-s * 0.048, 3.159, -0.84, 0.119),
            ]
            if cellar
            else [
                (s * 0.9, 0, 0.0, 0.116),
                (s * 0.901, 0.46, -0.036, 0.127),
                (s * 0.886, 1.06, -0.325, 0.104),
                (s * 0.873, 1.56, -0.64, 0.106),
                (s * 0.935, 1.88, -0.85, 0.075),
            ]
        )
        root(m, path, 13 if cellar else 11, 10 if cellar else 12, X, ink=1, ridges=4)


def lift():
    prev = None
    m = Mesh("int_root_lift", 2200)
    light = Mesh("int_root_lift_light", 400)
    shaft(light, lift=True)
    # A basket with a rolled rim, the bright top of the cord worn by many paws.
    for i, (r, y, dy, c) in enumerate(
        [
            (0.758, 0, -0.3, GROOVE),
            (0.825, 0.036, -0.4, BARK),
            (0.851, 0.106, 0.11, HONEY),
            (0.833, 0.152, 0.67, "d69e61"),
            (0.785, 0.173, 0.91, "aa7446"),
            (0.736, 0.141, 0.41, BARK),
            (0.71, 0.088, -0.1, GROOVE),
        ]
    ):
        row = []
        for j in range(32):
            a = tau * j / 32
            n = cos(a) * Z + sin(a) * X
            row.append(m.v(n * r + Y * y - Z * 0.1, n * cos(pi * i / 6) + Y * dy, c))
        if i:
            m.join(prev, row)
        prev = row
    m.fan(row, m.v(Y * 0.088 - Z * 0.1, Y, GROOVE))
    for direction in [0, 1]:
        for j in range(-4, 5):
            v = 0.155 * j
            span = (0.741**2 - v * v) ** 0.5
            steps = round(span / 0.155)
            for i, u in enumerate(np.linspace(-span, span, 2 * steps + 1)):
                row = []
                high = (i + steps + j + direction) % 2
                for offset, c in [
                    (-0.079, GROOVE),
                    (0, "ca8f55" if direction else HONEY),
                    (0.079, BARK),
                ]:
                    x, z = (u, v + offset) if direction else (v + offset, u)
                    n = X if not direction else Z
                    row.append(
                        m.v(
                            [x, 0.108 + 0.032 * high - 0.013 * (offset != 0), z - 0.1],
                            Y + n * offset * 6,
                            c,
                        )
                    )
                if i:
                    m.join(prev, row, False)
                prev = row
    for s in [-1, 1]:
        root(
            m,
            [
                (s * 0.757, 0, -0.366, 0.132),
                (s * 0.799, 0.83, -0.42, 0.119),
                (s * 0.729, 1.73, -0.465, 0.109),
                (s * 0.601, 2.25, -0.421, 0.13),
                (s * 0.344, 2.53, -0.437, 0.133),
                (0, 2.598, -0.442, 0.116),
            ],
            14,
            12,
            Z,
            ink=1,
            ridges=4,
        )
    # Hanging glowbud, overlapping pointed tepals and a calyx on the stem.
    root(
        m,
        [(0, 2.64, -0.442, 0.045), (0.02, 2.46, -0.434, 0.028), (0, 2.202, -0.43, 0.044)],
        4,
        7,
        Z,
        ink=0,
        ridges=3,
    )
    for k in range(5):
        for i, (y, r, w, c, g) in enumerate(
            [
                (2.395, 0.03, 0.83, "9d6128", 0.1),
                (2.315, 0.123, 0.75, "e38929", 0.42),
                (2.224, 0.155, 0.71, "ffab26", 0.57),
                (2.134, 0.114, 0.56, "ffca45", 0.69),
                (2.082, 0.032, 0.22, "fff1ae", 0.95),
            ]
        ):
            row = []
            for j in range(-2, 3):
                a = k * tau / 5 + w * j / 2
                n = cos(a) * Z + sin(a) * X
                row.append(
                    light.v(
                        n * (r * 1.17 - 0.009 * abs(j)) + Y * (y - 0.11 + 0.036 * abs(j)) - Z * 0.43,
                        n + Y * (2 - i) * 0.62,
                        mix(c, "d57229", 0.12 * abs(j)),
                        0,
                        g,
                    )
                )
            if i:
                light.join(prev, row, False)
            prev = row
    wood["pad"](light, V([0, 2.084, -0.43]), V([0.109, 0.115, 0.109]), "ffce53", "ffe595", 10, 4)
    light.glow[-32:] = [0.86] * 32


def build():
    for kind in ["root", "stone"]:
        sockets = [crown(kind, i) for i in range(4)]
        seam = sockets[0][0] + X
        for left, right in sockets[:3]:
            assert np.allclose(left + X, seam) and np.allclose(right - X, seam)
        left, right = sockets[-1]
        assert np.allclose(left + X - Z, seam)
        assert np.allclose(right + Z - X, seam[:, [2, 1, 0]])
        arch(kind)
        pillar(kind)
    stairs(False)
    stairs(True)
    lift()
    for name, m in meshes.items():
        # Check triangles after the packer snaps positions, and every ink edge in both directions.

        edges = Counter()
        pos = np.rint(np.array(m.points) * 16384).astype(int)
        for i, j, k in m.triangles:
            assert np.cross(pos[j] - pos[i], pos[k] - pos[i]).any(), name
            if m.ink[i]:
                edges.update([(i, j), (j, k), (k, i)])
        assert all(edges[a, b] == edges[b, a] for a, b in edges), name
        assert np.allclose(np.linalg.norm(m.normals, axis=1), 1)
        assert min(m.glow) >= 0 and max(m.glow) <= 1
        if name.startswith("arch_"):
            assert np.max(np.abs(m.points), axis=0)[0] <= 1.15
            assert np.max(np.abs(m.points), axis=0)[2] <= 1.12
        size = len(m.triangles)
        if name + "_light" in meshes:
            size += len(meshes[name + "_light"].triangles)
        assert size <= m.limit, name
        print(
            name,
            len(m.triangles),
            size,
            "/",
            m.limit,
            np.min(m.points, axis=0).round(3),
            np.max(m.points, axis=0).round(3),
            flush=True,
        )
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp) / "shell.json"
        source.write_text(json.dumps({k: m.data() for k, m in meshes.items()}, allow_nan=False))
        subprocess.run(["node", Path(__file__).with_name("pack.mjs"), source], check=True)
    assert Path("assets/models/kit_dungeon_shell.glb").stat().st_size < 250000


if __name__ == "__main__":
    build()
