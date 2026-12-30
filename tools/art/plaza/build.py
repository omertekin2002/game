"""Paint the plaza in metres, Y up. Share the planting kit's ring and colour tools."""

import json
import subprocess
import sys
from math import cos, hypot, pi, sin, tau
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORK = Path.home() / 'starseed-art/work/plaza'
sys.path.insert(0, str(HERE.parent / 'village-planting'))
import build as kit
from build import (
    X,
    Y,
    Z,
    add,
    blade,
    cross,
    mix,
    mul,
    part,
    pieces,
    point,
    spin,
    strip,
    unit,
)


def sub(a, b):
    return add(a, mul(b, -1))


def oval(p, size, c, n=10, m=6, g=0.08, ink=False, tilt=0):
    def turn(v):
        x, y, z = v
        return (cos(tilt) * x - sin(tilt) * y, sin(tilt) * x + cos(tilt) * y, z)

    rows = []
    for i in range(m + 1):
        b = (i / m - 0.5) * pi
        row = []
        for j in range(n if i not in (0, m) else 1):
            a = tau * j / n
            d = sin(a) * cos(b), sin(b), cos(a) * cos(b)
            v = turn([v * r for v, r in zip(d, size)])
            normal = unit(turn([v / r for v, r in zip(d, size)]))
            paint = mix(c, '7c3e39', 0.32 * max(0, -normal[1]))
            row.append(point(add(p, v), normal, paint, g, ink))
        rows.append(row)
    strip(rows)


def tube(path, n, shade, g=0.06, ink=False, reference=Z):
    # Parallel transport avoids a kink at a vertical tangent.
    rows = []
    v = reference
    for i, (*p, r) in enumerate(path):
        t = unit(sub(path[min(len(path) - 1, i + 1)][:3], path[max(0, i - 1)][:3]))
        u = unit(cross(v, t))
        v = cross(t, u)
        row = []
        for j in range(n if r else 1):
            a = tau * j / n
            d = add(mul(u, cos(a)), mul(v, sin(a)))
            if not r:
                d = mul(t, 1 if i else -1)
            c = shade(i, a, d) if callable(shade) else shade
            row.append(point(add(p, mul(d, r)), d, c, g, ink))
        rows.append(row)
    strip(rows)


def ribbon(track, colour):
    # Left edge, fold, right edge. The two faces share a cut swallowtail.
    for sign in (-1, 1):
        prev = None
        for i, (x, y, z, w, dy, dz) in enumerate(track):
            row = []
            t = unit(sub(track[min(i + 1, len(track) - 1)][:3], track[max(0, i - 1)][:3]))
            for j in (-1, 0, 1):
                edge = (w, dy, dz)
                normal = unit(cross(t, add(edge, (0, 0, -j * 0.024))))
                if normal[2] * sign < 0:
                    normal = mul(normal, -1)
                p = add((x, y, z), mul(edge, j))
                if not j:
                    p = add(p, (0, 0, 0.022))
                    if i == len(track) - 1:
                        p = add(p, mul(t, -abs(w) * 0.97))
                row.append(
                    point(
                        p,
                        normal,
                        mix(colour, 'ffba72', 0.33 if not j else 0.02)
                        if sign > 0
                        else mix(colour, '9e2342', 0.26),
                        0.09,
                    )
                )
            if prev:
                for j in range(2):
                    tri = [prev[j], row[j], prev[j + 1], row[j], row[j + 1], prev[j + 1]]
                    kit.mesh['indices'].extend(tri if sign * w > 0 else tri[::-1])
            prev = row


def turned(p, profile, n, ink=False, axis=Y):
    # Each ring has its own slope. Duplicate positions demarcate painted bands.
    u = unit(cross(axis, Y)) if abs(axis[2]) > 0.9 else unit(cross(axis, Z))
    v = cross(axis, u)
    prev, old = None, None
    for r, h, c, s, g in profile:
        row = []
        for j in range(n if r else 1):
            a = tau * j / n
            d = add(mul(u, cos(a)), mul(v, sin(a)))
            normal = add(d, mul(axis, s)) if r else mul(axis, s)
            row.append(point(add(p, mul(axis, h), mul(d, r)), normal, c, g, ink))
        if old and old != (r, h):
            strip([prev, row])
        prev, old = row, (r, h)


gold = 'ffbd3a'
light = 'fff1a7'
red = 'db3741'
bronze = '7f3930'
teal = '179aa6'


def star(p, r, face, depth, curve=0):
    # Wrapped around the bell wall instead of a flat badge balancing on its middle.
    u = unit(cross(Y, face))
    rows = []
    for scale, h, c in [
        (1, -depth, 'cf752d'),
        (1, 0.002, gold),
        (0.87, depth, light),
        (0, depth * 1.28, 'fffac9'),
    ]:
        row = []
        for j in range(10 if scale else 1):
            a = pi / 2 + j * pi / 5
            d = r * scale * (0.52 if j % 2 else 1)
            x, y = d * cos(a), d * sin(a)
            z = h - curve * (x * x + 0.084 * y)
            normal = add(face, mul(u, x / r), mul(Y, y / r)) if scale else face
            row.append(point(add(p, mul(u, x), mul(Y, y), mul(face, z)), normal, c, 0.43))
        rows.append(row)
    strip(rows)


def bell():
    part('skybell_frame')
    turned(
        (0, 0, 0),
        [
            (0.71, -0.07, '915a3a', -0.3, 0),
            (0.71, 0.108, 'ae7046', 0.1, 0),
            (0.67, 0.156, 'edaf65', 1, 0.05),
            (0.67, 0.156, '1c646e', 0, 0.05),
            (0.618, 0.255, teal, 0.14, 0.12),
            (0.601, 0.302, '62cebd', 0.65, 0.12),
            (0.601, 0.302, gold, 0.6, 0.21),
            (0.58, 0.328, 'ffda71', 1, 0.2),
            (0.542, 0.334, 'dda145', 2, 0.15),
            (0.542, 0.334, '935334', 5, 0.08),
            (0, 0.334, 'ac6843', 1, 0.06),
        ],
        26,
        True,
    )

    # The bell swings through ±0.59 rad. Bow out to clear the swept hem and
    # bring the feet back in onto the plinth. The handles are outside the posts.
    def wood(i, a, d):
        return mix('602838', 'a34d37', 0.46 + 0.31 * d[1] + 0.18 * cos(3 * a))

    for s in [-1, 1]:
        path = [
            (0.56, 0.23, 0.115),
            (0.57, 0.37, 0.098),
            (0.662, 0.557, 0.086),
            (0.798, 0.787, 0.078),
            (0.844, 0.997, 0.073),
            (0.854, 1.201, 0.073),
            (0.84, 1.46, 0.074),
            (0.79, 1.741, 0.078),
            (0.708, 1.923, 0.085),
            (0.57, 2.07, 0.09),
            (0.365, 2.166, 0.083),
            (0.144, 2.211, 0.081),
            (0, 2.22, 0.078),
        ]
        tube([(s * x, y, 0, r) for x, y, r in path], 10, wood, 0.1, True)
        spin(
            (0.57 * s, 0.3, 0),
            [(0.111, -0.072, 'a45535', 0), (0.124, 0.088, gold, 0.3), (0.076, 0.118, 'ffd968', 1)],
            10,
            g=0.18,
        )
        for i in range(3):
            # Pointed, swept primaries, rooted under a round brass stud.
            a = s * (0.86 - i * 0.445)
            axis = (s * cos(a), sin(abs(a)) if i < 2 else -0.08, 0)
            spin(
                (s * 0.762, 1.722 - i * 0.035, 0.041),
                [
                    (0.035, 0, 'be6c39', -0.6),
                    (0.064, 0.142 - i * 0.019, [light, 'ffd87b', gold][i], 0.03),
                    (0.043, 0.244 - i * 0.025, [light, 'ffdf7b', gold][i], 0.44),
                    (0, 0.318 - i * 0.031, 'fff0a2', 1),
                ],
                6,
                g=0.32,
                axis=axis,
            )
        oval((s * 0.79, 1.688, 0.061), (0.11, 0.11, 0.095), gold, 12, 6, 0.31)
        oval((s * 0.79, 1.688, 0.132), (0.055, 0.055, 0.042), teal, 10, 5, 0.2)
        ribbon(
            [
                (s * x, y, z if s > 0 else -z * 0.96, s * w, d, dz)
                for x, y, z, w, d, dz in [
                    (0.48, 2.11, -0.02, 0.031, 0.063, 0),
                    (0.688, 2.059, -0.067, 0.04, 0.07, 0.02),
                    (0.925, 1.964, -0.13, 0.074, 0.046, 0.025),
                    (1.028, 1.85, -0.139, 0.077, 0.033, 0.017),
                    (1.129, 1.65, -0.17, 0.078, 0.015, -0.036),
                    (1.124, 1.493, -0.248, 0.058, 0.006, -0.066),
                    (1.173, 1.343, -0.32, 0.074, 0.038, -0.02),
                    (1.302, 1.201, -0.351, 0.066, 0.054, 0.026),
                ]
            ],
            red,
        )
        for j in range(2):
            oval(
                (s * (0.64 - 0.107 * j), 0.04, 0.314 + 0.163 * j),
                (0.12, 0.083 - 0.02 * j, 0.099),
                ['b69274', 'e3c18a'][j],
                7,
                4,
            )
    for s in (-1, 1):
        f = mul(Z, s)
        turned(
            (0, 2.224, 0),
            [
                (0.191, 0, 'af5d28', 0, 0.11),
                (0.19, 0.082, gold, 0.22, 0.19),
                (0.168, 0.104, 'ffdb67', 1.3, 0.21),
                (0.148, 0.108, 'bd6626', 3, 0.18),
                (0.148, 0.108, '1a7a82', 5, 0.18),
                (0, 0.109, '197b89', 1, 0.19),
            ],
            24,
            axis=f,
        )
        star((0, 2.224, 0.118 * s), 0.144, f, 0.014)
    spin(
        (0, 1.9, 0),
        [(0.043, -0.033, '57293a', -0.6), (0.038, 0.192, bronze, 0), (0.045, 0.211, gold, 0.1)],
        9,
    )
    part('skybell_bell')
    tube(
        [(0.102 * sin(tau * i / 16), -0.093 + 0.102 * cos(tau * i / 16), 0, 0.029) for i in range(17)],
        6,
        bronze,
        0.15,
        True,
    )
    turned(
        (0, 0, 0),
        [
            (0, -0.675, '863e34', -1, 0),
            (0.329, -0.726, 'a85827', -1, 0.05),
            (0.349, -0.71, 'ea8a26', -0.25, 0.24),
            (0.349, -0.687, gold, 0.27, 0.28),
            (0.328, -0.67, 'ffde74', 0.89, 0.32),
            (0.308, -0.667, 'ffe67f', 3, 0.37),
            (0.308, -0.667, '173562', 0.56, 0.14),
            (0.271, -0.6, '174e7e', 0.35, 0.19),
            (0.257, -0.535, '1c7c9e', 0.23, 0.15),
            (0.257, -0.535, gold, 0.24, 0.24),
            (0.252, -0.51, light, 0.19, 0.34),
            (0.252, -0.51, '167ca3', 0.19, 0.14),
            (0.216, -0.309, '0b9bac', 0.2, 0.17),
            (0.216, -0.309, 'ffa42a', 0.25, 0.22),
            (0.207, -0.285, 'ffd661', 0.46, 0.34),
            (0.207, -0.285, '51cabf', 0.46, 0.18),
            (0.176, -0.24, '71e0c4', 0.94, 0.22),
            (0.083, -0.199, 'a4f3cb', 3, 0.2),
            (0.083, -0.199, red, 0.22, 0.18),
            (0.073, -0.161, 'ef5342', 1, 0.17),
            (0, -0.155, 'f76b47', 1, 0.18),
        ],
        24,
        True,
    )
    for i in range(5):
        f = (sin(i * tau / 5), 0, cos(i * tau / 5))
        star(add((0, -0.41, 0), mul(f, 0.235)), 0.093, f, 0.009, 2.1)
    spin((0, -0.85, 0), [(0.016, 0, bronze, 0), (0.021, 0.203, '9a533f', 0)], 7)
    oval((0, -0.826, 0), (0.089, 0.1, 0.089), 'ffc340', 12, 7, 0.37, True)


def lantern():
    part('parade_post')
    path = [(0, -0.048, 0, 0.07), (0, 0.175, 0, 0.058), (0, 0.997, 0, 0.045), (0, 1.248, 0, 0.04)]
    for j in range(1, 12):
        a = pi * j / 11
        path.append(
            (0.196 - 0.196 * cos(a), 1.248 + 0.235 * sin(a) + 0.103 * j / 11, 0, 0.04 - 0.013 * j / 11)
        )
    for j in range(1, 6):
        a = pi * j / 5
        path.append((0.46 - 0.068 * cos(a), 1.351 - 0.043 * sin(a), 0, 0.027 - 0.009 * j / 5))
    path.extend([(0.515, 1.388, 0, 0.014), (0.49, 1.394, 0, 0)])
    tube(path, 8, lambda i, a, d: mix('703620', 'bb793b', 0.53 + 0.27 * sin(a * 2) + 0.15 * d[1]), 0.07, True)
    for j in range(7):
        a = 2.4 * j
        kit.spray_leaf(
            (0, 0.016, 0),
            a,
            0.238 + 0.046 * sin(j),
            0.022 + 0.154 * (j % 2),
            0.084,
            0.072,
            0.024 * cos(j),
            j,
            False,
            j % 2,
        )
    # Sash, two folded loops, knot and tails fastened against the crook.
    spin(
        (0, 1.182, 0),
        [
            (0.044, -0.067, 'b72e38', -0.3),
            (0.058, -0.05, 'eb4947', 0),
            (0.054, 0.023, red, 0),
            (0.041, 0.032, 'ff9868', 1),
        ],
        10,
        g=0.15,
    )
    for s in (-1, 1):
        tube(
            [
                (0, 1.16, 0.036, 0.013),
                (0.061 * s, 1.177, 0.054, 0.029),
                (0.104 * s, 1.203, 0.059, 0.029),
                (0.126 * s, 1.183, 0.061, 0.021),
                (0.115 * s, 1.144, 0.065, 0.023),
                (0.067 * s, 1.143, 0.064, 0.023),
                (0, 1.163, 0.073, 0.012),
            ],
            5,
            lambda i, a, d: mix('c62142', 'ff8461', 0.48 + 0.49 * d[1]),
            0.14,
        )
        ribbon(
            [
                (0, 1.166, 0.056, 0.022 * s, 0, 0),
                (0.063 * s, 1.084, 0.067, 0.032 * s, 0.01, 0),
                (0.071 * s, 1.023, 0.044, 0.032 * s, 0.008, 0.006),
                (0.104 * s, 0.966 + 0.027 * s, 0.028, 0.032 * s, 0.014, 0),
            ],
            'f85146',
        )
    oval((0, 1.164, 0.08), (0.047, 0.043, 0.031), 'ff8052', 8, 4, 0.18)
    for s in (-1, 1):
        turned(
            (0.38, 1.12, 0),
            [
                (0.078, 0.124, 'b22c31', -2, 0.07),
                (0.11, 0.126, 'b22c31', -0.6, 0.07),
                (0.115, 0.146, 'fc7340', 0.1, 0.16),
                (0.087, 0.169, 'd53431', 0.3, 0.13),
                (0.086, 0.182, 'ff9052', 1, 0.18),
                (0, 0.183, 'b5312f', 1, 0.1),
            ],
            14,
            True,
            mul(Y, s),
        )
    spin(
        (0.38, 0.923, 0),
        [
            (0, -0.185, 'b52935', -1),
            (0.041, -0.189, 'c82738', -0.4),
            (0.047, -0.17, 'f44c40', 0),
            (0.019, -0.05, 'fa6348', 0.4),
            (0.029, -0.029, gold, 0),
            (0.012, 0.024, 'f09b30', 0),
        ],
        9,
        g=0.21,
    )
    part('parade_paper')
    rows = []
    for r, h, slope, t in [
        (0.088, -0.144, -1.9, 0.72),
        (0.149, -0.108, -1.01, 0.94),
        (0.19, -0.062, -0.44, 0.99),
        (0.204, 0, 0, 1),
        (0.19, 0.062, 0.44, 0.99),
        (0.149, 0.108, 1.01, 0.94),
        (0.088, 0.144, 1.9, 0.72),
    ]:
        row = []
        for j in range(32):
            a = tau * j / 32
            f = (0.962, 0.991, 1, 0.991)[j % 4]
            b = a + (0, 0.105, 0, -0.105)[j % 4]
            c = mix('a9644b', 'fffffa', t * (0.58 if j % 4 == 0 else 1))
            row.append(
                point(
                    (sin(a) * r * f, h, cos(a) * r * f),
                    (sin(b), slope, cos(b)),
                    c,
                    t * (0.58 if not j % 4 else 1),
                    True,
                )
            )
        rows.append(row)
    strip(rows)


def arch(cx, bottom, spring, r, z, c, g, ink, face, depth=0):
    # Round-headed perimeter, from bottom right anticlockwise.
    row = []
    for j in range(-1, 22):
        a = pi * min(20, max(0, j)) / 20
        x, y = r * cos(a), spring + r * sin(a)
        if j in (-1, 21):
            y = bottom
        h = z - depth * (1 - (x / r) ** 2)
        n = add(mul(Z, face), mul((cos(a), sin(a), 0), 1 - abs(face)))
        colour = mix(c, '512838', 0.34 if y == bottom else 0)
        row.append(point((cx + x, y, h), n, colour, g, ink))
    return row


def step(w, z0, z1, h):
    rows = []
    for inset, y, c, slope in [
        (0, -0.04, '6e3925', -0.25),
        (0, h - 0.032, '97542c', 0.05),
        (0.018, h - 0.009, 'c5884d', 1),
        (0.051, h, 'd89d5a', 5),
    ]:
        row = []
        for k in range(4):
            for j in range(5):
                a = pi * (k + j / 4) / 2
                r = 0.093 - inset
                x = (w - 0.093) * (1 if k < 2 else -1) + r * sin(a)
                z = (z1 - 0.093 if k in (0, 3) else z0 + 0.093) + r * cos(a)
                row.append(point((x, y, z), (sin(a), slope, cos(a)), c, 0.14))
        rows.append(row)
    strip(rows + [[point((0, h, (z0 + z1) / 2), Y, 'b57844', 0.15)]])


def door():
    part('root_door_frame')
    # An inner rebate clips the roots to a continuous shadow, even where the
    # existing tree wraps over a shoulder of the doorway.
    strip(
        [
            arch(0, -0.04, 1.21, 1.26, -1.34, '4a2924', 0.04, False, 0),
            arch(0, -0.04, 1.21, 1.22, -0.32, '673529', 0.1, False, 0.6),
            arch(0, -0.04, 1.21, 0.93, 0.061, '703a2c', 0.13, False, 0.5),
            arch(0, 0.16, 1.21, 0.597, 0.134, '9d5b32', 0.16, False, 0.94),
            arch(0, 0.16, 1.21, 0.565, 0.042, '5d3028', 0.09, False, 0.85),
            arch(0, 0.16, 1.21, 0.565, -0.085, '412627', 0.04, False, 0),
        ]
    )
    for s in (-1, 1):
        path = [
            (1.032, -0.064, 0.301, 0.206),
            (0.973, 0.127, 0.253, 0.244),
            (0.933, 0.34, 0.155, 0.286),
            (0.942, 0.57, 0.115, 0.313),
            (0.945, 0.773, 0.085, 0.325),
            (0.924, 1.162, 0.075, 0.31),
            (0.824, 1.466, 0.095, 0.261),
            (0.724, 1.699, 0.144, 0.24),
            (0.594, 1.886, 0.191, 0.237),
            (0.414, 2.041, 0.166, 0.228),
            (0.189, 2.135, 0.141, 0.224),
            (-0.038, 2.193, 0.069, 0.19),
            (-0.292, 2.232, -0.056, 0.172),
            (-0.55, 2.22, -0.27, 0.095),
        ]

        def bark(i, a, d):
            return mix(
                '623029',
                'b97542',
                max(0, 0.42 + 0.28 * d[1] + 0.146 * cos(4 * a + 0.32 * i) + 0.115 * cos(3 * a - 0.23 * i)),
            )

        tube(
            [
                (s * x, y + 0.048 * s * i / 13, z + 0.05 * s * i / 13, r)
                for i, (x, y, z, r) in enumerate(path)
            ],
            12,
            bark,
            0.158,
            True,
        )
        for i, (x, y, z, r) in enumerate(
            [
                (0.558, 2.061, 0.288, 0.203),
                (0.365, 2.215, 0.254, 0.22),
                (0.194, 2.296, 0.19, 0.17),
                (0.643, 1.963, 0.329, 0.139),
            ]
        ):
            oval(
                (s * x, y + 0.04 * s, z),
                (r, r * 0.583, r * 0.79),
                ['899837', '9ead48', 'b8bc52', '84943b'][i],
                8,
                4,
                0.18,
                False,
                -s * 0.36,
            )
        for i in range(3):
            blade(
                (s * 0.512, 2.125 + 0.04 * s, 0.308),
                s * (1.19 - 0.54 * i),
                0.254 - 0.039 * i,
                -0.143 + 0.091 * i,
                0.065,
                0.069,
                sections=2,
            )
        # Rootlets taper into the paving at the outer corners of the tread.
        tube(
            [
                (s * 0.963, 0.364, 0.191, 0.122),
                (s * 0.929, 0.166, 0.356, 0.127),
                (s * 0.839, 0.053, 0.457, 0.087),
                (s * 0.783, -0.034, 0.561, 0),
            ],
            7,
            bark,
            0.13,
            False,
            X,
        )
    step(0.689, 0.206, 0.59, 0.08)
    step(0.606, -0.12, 0.284, 0.16)
    part('root_door_leaf')
    x = 0.55
    strip(
        [
            [point((x, 0.76, -0.055), mul(Z, -1), '526429', 0.09, True)],
            arch(x, 0, 1.06, 0.539, -0.055, '557333', 0.11, True, -0.93),
            arch(x, 0, 1.06, 0.539, 0.025, '567d2e', 0.15, True, 0),
            arch(x, 0.016, 1.06, 0.517, 0.048, '92b743', 0.23, True, 0.75),
            [point((x, 0.82, 0.048), Z, '84b13b', 0.218, True)],
        ]
    )
    for s in (-1, 1):
        # Two slim board seams with a light-catching edge.
        for off, col in [(0, '62882e'), (0.012, 'a4c34c')]:
            x0 = x + s * 0.243 + off
            strip(
                [
                    [point((x0, 0.012, 0.049), Z, col, 0.14)],
                    [point((x0 + 0.011, 0.012, 0.049), Z, col, 0.14), point((x0, 1.51, 0.049), Z, col, 0.14)],
                    [point((x0 + 0.011, 1.51, 0.049), Z, col, 0.14)],
                ]
            )
    turned(
        (x, 1.1, 0.048),
        [
            (0.236, -0.014, '603025', -0.1, 0.056),
            (0.238, 0.017, '643629', 0.1, 0.08),
            (0.22, 0.047, '864121', 1.25, 0.09),
            (0.2, 0.05, 'c48235', 2, 0.13),
            (0.184, 0.045, 'ffdc77', 1, 0.29),
            (0.177, 0.022, '7c3b29', 2, 0.08),
            (0.177, 0.022, 'ffb64d', 4, 0.45),
            (0, 0.031, 'fff8bc', 1, 0.74),
        ],
        32,
        False,
        Z,
    )
    spin(
        (x, 0.66, 0.042),
        [
            (0.066, -0.004, '875531', 0),
            (0.065, 0.029, 'bf8130', 0.1),
            (0.039, 0.043, gold, 1),
            (0, 0.049, gold, 1),
        ],
        12,
        axis=Z,
        g=0.23,
    )
    tube(
        [
            (x, 0.648, 0.066, 0.024),
            (x, 0.671, 0.141, 0.021),
            (x, 0.739, 0.144, 0.015),
            (x, 0.747, 0.146, 0.009),
        ],
        8,
        'ffb630',
        0.25,
    )
    for s in (-1, 1):
        oval((x + s * 0.081, 0.766, 0.143), (0.11, 0.056, 0.038), '8bd743', 12, 6, 0.24, False, s * 0.519)
    part('root_door_room')
    # Concentric, progressively warmer coves. The ceiling and sides turn
    # inward to keep the light behind the door, including at oblique angles.
    rows = []
    for r, h, y, z, c, g, d in [
        (0.566, 0.16, 1.21, -0.084, '482729', 0.055, 0),
        (0.574, 0.16, 1.21, -0.722, '754035', 0.14, 0),
        (0.569, 0.161, 1.21, -1.025, '83412b', 0.2, 0),
        (0.51, 0.178, 1.21, -1.195, 'ac592c', 0.29, 0.08),
        (0.409, 0.302, 1.159, -1.257, 'ef9639', 0.36, 0.032),
        (0.337, 0.515, 1.109, -1.296, 'e79839', 0.34, 0.01),
    ]:
        rows.append(arch(0, h, y, r, z, c, g, False, 1, d))
    strip(rows + [[point((0, 1.13, -1.311), Z, 'ffe895', 0.46)]])
    spin((0.052, 1.303, -1.114), [(0.013, -0.04, '88411b', 0), (0.01, 0.51, '934022', 0)], 6)
    turned(
        (0.052, 1.163, -1.114),
        [
            (0, -0.184, 'ffbb2f', -1, 0.44),
            (0.064, -0.114, 'ffbd3a', -0.74, 0.4),
            (0.116, -0.011, 'fff8a3', 0, 0.55),
            (0.097, 0.058, 'ffeb85', 0.44, 0.46),
            (0.063, 0.082, 'f9932d', 1, 0.35),
            (0.092, 0.097, '54a257', 0.19, 0.17),
            (0.034, 0.146, '578c41', 1, 0.16),
            (0, 0.146, gold, 1, 0.22),
        ],
        12,
    )
    for x0, x1, y0, y1, z, c in [
        (-0.562, 0.013, 0.661, 0.715, -1.138, '643022'),
        (-0.431, -0.35, 0.694, 0.892, -1.164, '80352b'),
        (-0.343, -0.28, 0.688, 0.924, -1.168, '863d28'),
        (-0.278, -0.203, 0.691, 0.865, -1.184, '944124'),
    ]:
        a, b, c1, d = [point((u, v, z), Z, c, 0.105) for u, v in [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]]
        kit.mesh['indices'].extend((a, b, c1, a, c1, d))
        for xx, yy, front in [(x1, y1, (c1, d)), (x1, y0, (b, c1))]:
            normal = Y if yy == y1 else X
            a0 = point((xx, yy, -1.33), normal, c, 0.1)
            a1 = point((x0 if yy == y1 else xx, y1, -1.33), normal, c, 0.1)
            i, j = front
            kit.mesh['indices'].extend((i, a0, a1, i, a1, j))
    for w, h, z0, z1, c in [
        (0.567, 0.161, -1.127, 0.044, '703923'),
        (0.31, 0.165, -1.084, -0.08, '9d3625'),
        (0.308, 0.166, -0.22, -0.181, 'ffbc50'),
        (0.308, 0.166, -0.171, -0.146, 'ed8442'),
    ]:
        a, b, c1, d = [point((x, h, z), Y, c, 0.24) for x, z in [(-w, z1), (w, z1), (w, z0), (-w, z0)]]
        kit.mesh['indices'].extend((a, b, c1, a, c1, d))


def flower(p, face, r, roll):
    a = unit(cross(Y, face))
    b = cross(face, a)
    edge = []
    for i in range(5):
        t = roll + tau * i / 5
        radial = add(mul(a, cos(t)), mul(b, sin(t)))
        tangent = cross(face, radial)
        for j, (x, y) in enumerate(
            [(0.36, -0.262), (0.756, -0.347), (0.99, -0.14), (0.986, 0.17), (0.697, 0.344)]
        ):
            d = add(mul(radial, x), mul(tangent, y))
            n = add(mul(face, 0.73), mul(radial, x - 0.63), mul(tangent, y))
            edge.append(
                point(
                    add(p, mul(d, r), mul(face, r * (0.034 if not j else 0.245))),
                    n,
                    'e58d97' if not j else 'fff7da',
                    0.32,
                )
            )
    strip(
        [
            [point(add(p, mul(face, -0.52 * r)), mul(face, -1), 'ffbfa8', 0.18)],
            edge,
            [point(p, face, 'ffdab2', 0.27)],
        ]
    )
    spin(p, [(0.344 * r, 0.09 * r, 'df532d', 0.17), (0, 0.45 * r, 'ffbd35', 1)], 8, g=0.39, axis=face)


def bough():
    part('bough_branch')

    def bark(i, a, d):
        if i > 0 and i < 4 and d[1] > 0.46 + 0.17 * sin(i + a):
            return mix('567228', 'aac84e', max(0, d[1] * 0.83))
        return mix('654029', '9e6a3b', 0.51 + 0.23 * d[1] + 0.18 * sin(a * 3 + 0.39 * i))

    tube(
        [
            (0, 0, 0, 0.317),
            (0.075, -0.04, 0.69, 0.283),
            (0.244, 0.034, 1.37, 0.25),
            (0.238, 0.23, 2.134, 0.224),
            (-0.027, 0.438, 2.683, 0.172),
            (-0.074, 0.713, 3.286, 0.144),
            (0, 0.88, 3.6, 0.103),
            (0, 0.98, 3.66, 0),
        ],
        8,
        bark,
        0.03,
        True,
        X,
    )
    tube(
        [
            (0.124, 0.14, 1.874, 0.171),
            (-0.291, 0.212, 2.216, 0.142),
            (-0.634, 0.478, 2.54, 0.11),
            (-0.731, 0.792, 2.81, 0.083),
            (-0.636, 0.92, 2.981, 0),
        ],
        7,
        bark,
        0.03,
        True,
        X,
    )
    for i in range(3):
        blade((-0.64, 0.796, 2.84), i * 2.32, 0.44, 0.19, 0.144, 0.11, sections=2)
    part('bough_leaf')
    blade((0, 0, 0), 0, 0.858, 0.04, 0.224, 0.125, sections=2)
    part('bough_flower')
    flower((0, 0, 0), Z, 0.218, 0.22)
    part('bough_bloom')
    # Puffs are painted in the north key. The engine maps the same three
    # colours to the other Starseeds. Small blossoms stay warm on every tree.
    lobes = [
        (-1.29, -0.068, -0.058, 0.759),
        (-0.618, 0.416, -0.248, 0.861),
        (0.44, 0.454, -0.16, 0.911),
        (1.292, -0.09, 0.057, 0.741),
        (-0.568, -0.246, 0.39, 0.863),
        (0.54, -0.258, 0.44, 0.83),
    ]
    latitudes = [1, 9, 16, 19, 20, 19, 16, 9, 1]
    for k, (x, y, z, r) in enumerate(lobes):
        rows = []
        for j in range(9):
            row = []
            b = pi * (j / 8 - 0.5)
            for i in range(latitudes[j]):
                a = tau * (i + 0.23 * (j % 2)) / latitudes[j]
                d = (sin(a) * cos(b), sin(b), cos(a) * cos(b))
                rr = r * (1 + 0.036 * cos(4 * a + k) * cos(b) ** 2 + 0.016 * sin(3 * b + a) * cos(b))
                p = add((x, y, z), mul(d, rr))
                nearest = min(hypot(*sub(p, (u, v, w))) / s for u, v, w, s in lobes if (u, v, w) != (x, y, z))
                t = sin(b) + 0.11 * sin(3 * a + 1.41 * k) - max(0, 1.42 - nearest) * 2.5
                c = 'ffc2d6' if t > 0.486 else 'f58bb0' if t > -0.36 else 'cf5f8c'
                row.append(point(p, d, c, 0.268 + 0.076 * d[1] - 0.093 * max(0, 1.49 - nearest), True))
            rows.append(row)
        kit.join_rings(rows)
        n = unit(
            [
                (-0.951, 0.245, 0.135),
                (-0.71, 0.624, -0.26),
                (0.21, 0.97, 0.05),
                (0.95, 0.27, 0.24),
                (-0.37, -0.59, 0.72),
                (0.16, -0.26, 0.93),
            ][k]
        )
        flower(add((x, y, z), mul(n, r * 0.98)), n, 0.21, k * 1.47)


def finish():
    def tris(name):
        return len(pieces[name]['indices']) // 3

    assert tris('bough_branch') <= 400
    assert tris('bough_bloom') + 14 * tris('bough_flower') <= 2500
    assert tris('skybell_frame') + tris('skybell_bell') <= 3500
    assert tris('root_door_frame') + tris('root_door_leaf') + tris('root_door_room') <= 3000
    # Extra close-up allowance from KIT.md for the crook, cap rims and pleated belly.
    assert tris('parade_post') + tris('parade_paper') <= 900 * 1.6
    for name, data in pieces.items():
        count = len(data['indices']) // 3
        print(name, count, flush=True)
        for i, j, k in zip(*[iter(data['indices'])] * 3):
            assert data['_INK'][i] == data['_INK'][j] == data['_INK'][k]
        assert all(0 <= x <= 1 for x in data['_GLOW'] + data['COLOR_0'])
    WORK.mkdir(parents=True, exist_ok=True)
    path = WORK / 'plaza.json'
    path.write_text(json.dumps(pieces))
    subprocess.run(['node', HERE / 'pack.mjs', path], check=True, cwd=HERE.parents[2])


if __name__ == '__main__':
    bell()
    lantern()
    door()
    bough()
    finish()
