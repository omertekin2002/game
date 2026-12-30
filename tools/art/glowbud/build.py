"""Starseed's closed tulip and the roots, twig and vines that carry it. Y up, +Z forward."""

import json
import subprocess
from math import cos, pi, sin, tau
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

here = Path(__file__).resolve().parent
meshes = {}
v = np.array
X, Y, Z = np.eye(3)


def unit(a):
    return a / np.linalg.norm(a)


def rgb(c):
    if isinstance(c, str):
        a = v(list(bytes.fromhex(c))) / 255
        return np.where(a < 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    return c


def mix(a, b, f):
    return rgb(a) * (1 - f) + rgb(b) * f


class Mesh:
    def __init__(self, name):
        self.name = name
        self.pos, self.col, self.glow, self.ink, self.faces = [], [], [], [], []

    def point(self, p, c, glow=0, ink=True):
        self.pos.append(p)
        self.col.append(rgb(c))
        self.glow.append(glow)
        self.ink.append(int(ink))
        return len(self.pos) - 1

    def join(self, a, b, closed=True):
        n = max(len(a), len(b))
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            if len(a) > 1:
                self.faces.append((a[i], a[j], b[j % len(b)]))
            if len(b) > 1:
                self.faces.append((a[i % len(a)], b[j], b[i]))

    def save(self):
        p = v(self.pos)
        # Angle-weighted normals. Match normals across duplicated colour boundaries.
        f = v(self.faces)
        pts, ids = np.unique(p.round(6), axis=0, return_inverse=True)
        norm = np.zeros_like(pts)
        for i in range(3):
            a, b, c = p[f[:, [i, (i + 1) % 3, (i + 2) % 3]]].transpose(1, 0, 2)
            cross = np.cross(b - a, c - a)
            area = np.linalg.norm(cross, axis=1, keepdims=True)
            assert area.min() > 1e-10
            angle = np.arctan2(area, ((b - a) * (c - a)).sum(axis=1, keepdims=True))
            np.add.at(norm, ids[f[:, i]], cross * angle / area)
        norm /= np.linalg.norm(norm, axis=1, keepdims=True)
        assert np.isfinite(norm).all()
        assert np.all(np.ptp(v(self.ink)[f], axis=1) == 0)
        meshes[self.name] = {
            'POSITION': p.flatten().tolist(),
            'NORMAL': norm[ids].flatten().tolist(),
            'COLOR_0': v(self.col).flatten().tolist(),
            '_GLOW': self.glow,
            '_INK': self.ink,
            'indices': f.flatten().tolist(),
        }
        print(self.name, len(f), 'tris', p.min(0).round(3), p.max(0).round(3), flush=True)


def sweep(m, path, n, color, ink=True, axis=X):
    """Sweep a tapered root with a moving frame to keep the grain continuous."""
    last = None
    pts = v([p[:3] for p in path], float)
    for i, (p, row) in enumerate(zip(pts, path)):
        t = unit(pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)])
        side = unit(np.cross(axis, t))
        axis = np.cross(t, side)
        ring = []
        for j in range(n if row[3] else 1):
            a = j * tau / n
            c = color(i, j, a) if callable(color) else color
            ring.append(m.point(p + row[3] * (axis * sin(a) + side * cos(a)), c, ink=ink))
        if last:
            m.join(last, ring)
        last = ring


def lathe(m, centre, rows, n, ink=True, scale=(1, 1), phase=0):
    last = None
    for h, r, c in rows:
        ring = []
        for j in range(n if r else 1):
            a = j * tau / n + phase
            ring.append(
                m.point(
                    centre + v([r * sin(a) * scale[0], h, r * cos(a) * scale[1]]),
                    c(a) if callable(c) else c,
                    ink=ink,
                )
            )
        if last:
            m.join(last, ring)
        last = ring


def grain(base, shadows, high, n, contact=()):
    def paint(i, j, a):
        # Two ripples of pale grain and a few narrow, meandering bark grooves.
        k = (j + 0.44 * sin(i * 1.4 + a)) % n
        c = mix(base, high, 0.29 + 0.26 * sin(a * 3 + i * 0.4))
        depth = min(abs((k - s + n / 2) % n - n / 2) for s in (1, n * 0.44, n * 0.79))
        return mix(c, shadows, max(0.88 if i in contact else 0, max(0, 1 - depth) ** 0.6))

    return paint


def bud(m, base, r, height, turn, kind, ink=True):
    # The petal winds over its neighbour. A folded lip and a shadow band have
    # independent colour vertices, so even in the bright hand light the seam holds.
    palette = {
        'sleep': ('8f80b0', 'a297cd', 'c4b6dc', 'eee1fa', 0.19),
        'lit': ('d97a22', 'e8912e', 'f2a541', 'ffe9a8', 0.59),
        'hand': ('d97a22', 'e8912e', 'ffc45a', 'ffe9a8', 0.43),
        'nook': ('d97a22', 'e8912e', 'ffc45a', 'ffe9a8', 0.38),
    }
    shadow, edge, petal, honey, power = palette[kind]
    rows = [
        (0, 0),
        (0.037, 0.46),
        (0.112, 0.74),
        (0.21, 0.923),
        (0.34, 1),
        (0.467, 0.978),
        (0.61, 0.86),
        (0.75, 0.64),
        (0.88, 0.352),
        (0.971, 0.118),
        (1, 0),
    ]
    if kind in ('hand', 'nook'):
        rows = [
            (0, 0),
            (0.037, 0.46),
            (0.112, 0.74),
            (0.193, 0.9),
            (0.27, 0.973),
            (0.35, 1),
            (0.435, 0.992),
            (0.52, 0.948),
            (0.612, 0.86),
            (0.705, 0.718),
            (0.8, 0.534),
            (0.89, 0.326),
            (0.971, 0.118),
            (1, 0),
        ]
    for k in range(5):
        last = None
        for h, w in rows:
            ring = []
            for q in [0, 0.072, 0.265, 0.54, 0.78, 0.934, 1] if w else [0.5]:
                a = turn + (k + q - 0.5) * tau / 5 + 1.03 * (h - 0.42) + 0.24 * sin(2 * pi * h + 0.32)
                a += 0.095 * sin(k * tau / 5) * sin(pi * q)
                bulge = sin(pi * q)
                radius = r * w * (0.966 + 0.048 * bulge + 0.025 * sin(q * tau))
                p = base + v([radius * sin(a) + r * 0.05 * h * h, height * h, radius * cos(a)])
                light = max(0, 1 - abs(h - 0.4) * 2.55) ** 1.3
                c = mix(petal, honey, light * (0.22 + 0.54 * bulge))
                c = mix(c, edge, max(0, 0.65 - bulge * 0.84, 1 - h * 5))
                glow = power * (0.35 + 0.54 * light) * (0.58 + 0.42 * bulge)
                if q in (0, 0.072):
                    c, glow = mix(shadow, edge, 0.16 * light), power * 0.13
                if q == 0.934:
                    c, glow = mix(petal, honey, 0.23), power * 0.7
                if kind != 'sleep':
                    # Compensate for the additional point light inside each fixture.
                    c = rgb(c) * v([0.96, 0.71, 0.74])
                    if q in (0, 0.072):
                        c *= v([0.82, 0.61, 0.47])
                ring.append(m.point(p, c, glow, ink))
            if last:
                m.join(*((last, ring) if height > 0 else (ring, last)), closed=False)
            last = ring


def sepals(m, base, r, h, angles, ink=False):
    # Cupped, ridged leaves, rooted in the collar. The outside tapers to a recurved point.
    for a in angles:
        u = v([sin(a), 0, cos(a)])
        t = v([cos(a), 0, -sin(a)])
        last = None
        for i, (rad, y, width, thick) in enumerate(
            [
                (0, -0.043, 0, 0),
                (0.45, 0.019, 0.35, 0.095),
                (0.844, 0.125, 0.52, 0.155),
                (1.035, 0.245, 0.4, 0.14),
                (1.12, 0.346, 0.23, 0.08),
                (1.215, 0.411, 0, 0),
            ]
        ):
            ring = []
            for j in range(6 if width else 1):
                ang = j * tau / 6
                p = (
                    base
                    + u * r * (rad + thick * cos(ang) - 0.12 * width * sin(ang) ** 2)
                    + t * r * (width * sin(ang) + 0.1 * y)
                    + Y * h * y
                )
                c = ['496f30', '628e32', '7aa63a', '90b536', 'abca42', 'c7da59'][i]
                c = mix(c, 'e5e76b', 0.44 if j == 0 else 0) if j in (0, 1, 5) else mix(c, '466730', 0.4)
                ring.append(m.point(p, c, ink=ink))
            if last:
                m.join(*((last, ring) if h > 0 else (ring, last)))
            last = ring


def hand():
    m = Mesh('lantern_twig')
    sweep(
        m,
        [
            (0, 0, 0, 0),
            (0, 0.002, 0, 0.012),
            (0.001, 0.009, 0, 0.016),
            (0.003, 0.018, 0, 0.014),
            (0.006, 0.04, 0.002, 0.012),
            (-0.004, 0.075, 0.003, 0.013),
            (-0.003, 0.093, 0.001, 0.016),
            (0, 0.112, 0, 0.017),
            (0, 0.119, 0, 0),
        ],
        12,
        grain('8a5a3c', '633926', 'c89156', 12, (1, 6)),
    )
    lathe(
        m,
        v([0, 0, 0]),
        [
            (0.089, 0, '70422a'),
            (0.094, 0.019, '6b4430'),
            (0.098, 0.022, 'bb7a41'),
            (0.102, 0.021, '895534'),
            (0.118, 0.026, 'b88346'),
            (0.124, 0.022, '75492d'),
            (0.131, 0, '623820'),
        ],
        14,
        False,
    )
    sepals(m, v([0, 0.128, 0]), 0.0675, 0.156, [-0.17, 2.11], True)
    m.save()
    m = Mesh('lantern_bulb')
    bud(m, v([0, 0.119, 0]), 0.061, 0.131, 0.69, 'hand')
    m.save()


def wall():
    m = Mesh('int_lantern_wall')
    # The leaf plate sinks into the wall, with the stem of the hook set into its midrib.
    lathe(
        m,
        v([0, 0, 0.008]),
        [
            (1.982, 0, '574229'),
            (2.084, 0.1, '775635'),
            (2.234, 0.132, 'a47543'),
            (2.345, 0.09, 'bb884f'),
            (2.437, 0, 'daab69'),
        ],
        12,
        scale=(1, 0.38),
    )
    sweep(
        m,
        [
            (0, 2.122, -0.015, 0),
            (0, 2.155, 0.008, 0.076),
            (-0.086, 2.22, 0.106, 0.065),
            (-0.168, 2.314, 0.207, 0.056),
            (-0.194, 2.378, 0.27, 0.053),
            (-0.197, 2.43, 0.326, 0.049),
            (-0.185, 2.475, 0.381, 0.046),
            (-0.156, 2.508, 0.42, 0.044),
            (-0.122, 2.523, 0.45, 0.042),
            (-0.085, 2.524, 0.473, 0.041),
            (-0.044, 2.51, 0.493, 0.039),
            (-0.016, 2.478, 0.5, 0.036),
            (-0.004, 2.439, 0.5, 0.033),
            (0, 2.387, 0.5, 0.029),
            (0, 2.285, 0.5, 0.024),
            (0, 2.259, 0.5, 0),
        ],
        10,
        grain('8a5a3c', '603923', 'c88e53', 10, (1, 13)),
    )

    def brass(a):
        return mix('c9a24a', 'ffe39a', max(0, cos(a * 3 + 1)) ** 6)

    at = v([0, 0, 0.5])
    lathe(
        m,
        at,
        [
            (2.258, 0, '865421'),
            (2.278, 0.042, '90582a'),
            (2.316, 0.053, brass),
            (2.353, 0.041, 'edc86c'),
            (2.372, 0, '966228'),
        ],
        12,
        False,
    )
    lathe(
        m,
        at,
        [
            (2.158, 0, '7b4e2d'),
            (2.189, 0.124, '955c29'),
            (2.207, 0.125, brass),
            (2.245, 0.066, 'ac762e'),
            (2.272, 0.042, brass),
            (2.279, 0, '724126'),
        ],
        16,
        False,
    )
    base = v([0, 2.205, 0.5])
    sepals(m, base, 0.19, -0.44, [1.08, -1.21, 3.04])
    bud(m, base, 0.19, -0.47, 0.13, 'sleep')
    m.save()
    m = Mesh('int_lantern_wall_on')
    bud(m, base, 0.19, -0.47, 0.13, 'lit', False)  # both states share the wall mesh's hull
    m.save()


def post():
    m = Mesh('int_lantern_post')

    def wood(n):
        return grain('b39a78', '5a402c', 'cdb18c', n, (0, 1))

    trunk, snap = wood(14), wood(9)
    sweep(
        m,
        [
            (0, -0.06, 0, 0),
            (0, -0.04, 0, 0.174),
            (-0.018, 0.108, 0.01, 0.158),
            (-0.061, 0.367, 0.024, 0.119),
            (-0.095, 0.83, 0.045, 0.098),
            (-0.056, 1.19, 0.017, 0.096),
            (0.018, 1.65, -0.018, 0.099),
            (0.021, 1.902, -0.043, 0.089),
            (0.01, 2.2, -0.038, 0.086),
            (-0.015, 2.308, -0.027, 0.087),
            (-0.028, 2.357, -0.02, 0.099),
            (-0.033, 2.405, -0.02, 0.082),
            (-0.032, 2.434, -0.021, 0.051),
            (-0.032, 2.445, -0.02, 0),
        ],
        14,
        lambda i, j, a: mix(trunk(i, j, a), '674a34', 0.75 if j in (2, 5, 10) and 2 <= i <= 9 else 0),
    )
    for a in (-1.72, 0.6, 2.78):
        path = [
            (sin(a) * r - 0.04, h, cos(a) * r, s)
            for r, h, s in [
                (0, 0.418, 0),
                (0.052, 0.284, 0.086),
                (0.137, 0.121, 0.078),
                (0.231, 0.05, 0.063),
                (0.315, -0.018, 0.045),
                (0.329, -0.054, 0),
            ]
        ]
        sweep(m, path, 7, wood(7), axis=Y + X * 0.3)
    # Broken fork with a pale exposed centre.
    sweep(
        m,
        [
            (-0.037, 1.188, 0.018, 0),
            (-0.08, 1.3, 0.016, 0.064),
            (-0.17, 1.434, 0.04, 0.052),
            (-0.249, 1.569, 0.101, 0.048),
            (-0.25, 1.573, 0.103, 0),
        ],
        9,
        lambda i, j, a: 'f2ce96' if i == 4 else snap(i, j, a),
        axis=Z,
    )
    # Fork tip supports the underside of the wall lamp's crook.
    sweep(
        m,
        [
            (0.022, 1.82, -0.036, 0),
            (0.036, 1.933, 0.002, 0.068),
            (0.028, 2.09, 0.114, 0.056),
            (-0.063, 2.205, 0.204, 0.048),
            (-0.159, 2.324, 0.233, 0.037),
            (-0.17, 2.35, 0.255, 0),
        ],
        8,
        wood(8),
    )
    lathe(
        m,
        v([0, 0, 0]),
        [
            (-0.037, 0.33, '9e7755'),
            (0.008, 0.325, 'c49463'),
            (0.034, 0.241, 'd4b382'),
            (0.049, 0.167, 'b18b60'),
            (0.055, 0, '977052'),
        ],
        13,
        False,
        (1, 0.93),
    )
    for x, z, r, c in [
        (-0.163, 0.184, 0.118, 'aea090'),
        (0.194, -0.089, 0.105, '7a7181'),
        (0.013, 0.245, 0.091, '988681'),
    ]:
        lathe(
            m,
            v([x, 0.04, z]),
            [
                (-r * 0.52, 0, '796556'),
                (-r * 0.29, r * 0.84, '856f62'),
                (0, r, c),
                (0.64 * r, 0.82 * r, mix(c, 'f4dcba', 0.18)),
                (0.92 * r, 0, mix(c, 'ffe8cd', 0.32)),
            ],
            9,
            False,
            (1, 0.78),
            0.3,
        )
    m.save()


def nook():
    m = Mesh('nook_sconce')
    sweep(
        m,
        [
            (0.012, 1.18, -0.055, 0),
            (0.01, 1.207, -0.022, 0.064),
            (0.029, 1.262, 0.124, 0.055),
            (0.037, 1.34, 0.208, 0.044),
            (0.019, 1.432, 0.251, 0.043),
            (-0.016, 1.516, 0.265, 0.046),
            (-0.02, 1.565, 0.263, 0.053),
            (-0.058, 1.593, 0.22, 0.036),
            (-0.111, 1.683, 0.147, 0.031),
            (-0.127, 1.82, 0.108, 0.032),
            (-0.093, 1.913, 0.045, 0.039),
            (-0.075, 1.927, -0.012, 0.041),
            (-0.058, 1.94, -0.049, 0),
        ],
        10,
        grain('8a5a34', '603623', 'c48145', 10, (0, 1, 7, 11)),
    )
    base = v([-0.009, 1.566, 0.268])
    sepals(m, base, 0.115, 0.36, [-1.50, 1.46, 0.24])
    bud(m, base, 0.115, 0.371, 0.32, 'nook')
    m.save()


def torch():
    m = Mesh('int_torch')
    sweep(
        m,
        [
            (0, 1.535, -0.025, 0),
            (0, 1.531, 0.004, 0.115),
            (-0.006, 1.503, 0.112, 0.088),
            (-0.024, 1.466, 0.222, 0.076),
            (-0.026, 1.454, 0.285, 0.07),
            (-0.021, 1.456, 0.35, 0.066),
            (-0.014, 1.466, 0.411, 0.064),
            (-0.006, 1.484, 0.458, 0.063),
            (-0.002, 1.506, 0.49, 0.062),
            (0, 1.536, 0.508, 0.062),
            (0, 1.602, 0.52, 0.054),
            (0, 1.641, 0.52, 0),
        ],
        12,
        grain('6b4430', '532f23', 'a76a40', 12, (0, 1, 10)),
    )

    def brass(a):
        return mix('8a541b', 'e8a241', max(0, cos(a * 3)) ** 6)

    lathe(
        m,
        v([0, 0, 0.52]),
        [
            (1.564, 0, '593123'),
            (1.572, 0.069, '82532b'),
            (1.6, 0.077, brass),
            (1.621, 0.065, '69361a'),
            (1.667, 0.105, '8e5421'),
            (1.732, 0.127, brass),
            (1.751, 0.122, '462b21'),
            (1.763, 0.14, '724224'),
            (1.784, 0.144, brass),
            (1.804, 0.132, 'cd974b'),
            (1.793, 0.113, '975027'),
            (1.771, 0.085, '4a2f24'),
            (1.76, 0, '3a2a20'),
        ],
        22,
    )
    for k in range(5):
        a = k * tau / 5
        lathe(
            m,
            v([0.068 * sin(a), 1.783, 0.52 + 0.068 * cos(a)]),
            [(-0.034, 0, '3a2a20'), (0.006, 0.043, '483026'), (0.025, 0, '77351f')],
            6,
            False,
        )
    m.save()


def heart(m, at, size, tilt, tint, face):
    # A shallow fold on both faces, two round lobes either side of the attachment.
    down = v([sin(tilt), -cos(tilt), 0]) * size
    side = v([cos(tilt), sin(tilt), 0]) * size
    outline = [
        (0, 0),
        (-0.29, -0.145),
        (-0.49, -0.022),
        (-0.57, 0.236),
        (-0.43, 0.556),
        (0, 1),
        (0.43, 0.556),
        (0.57, 0.236),
        (0.49, -0.022),
        (0.29, -0.145),
    ]
    rim = []
    for x, y in outline:
        c = mix(tint, 'd4df61', 0.28 + 0.22 * x + 0.22 * y)
        rim.append(
            m.point(at + side * x + down * y + Z * face * size * (0.34 * y - 0.18 * x * x), c, 0.18, ink=False)
        )
    for sign in (-1, 1):
        p = m.point(
            at + 0.31 * down + Z * size * (sign * 0.17 + face * 0.08), mix(tint, 'bcd24c', 0.3), 0.165, ink=False
        )
        m.join(*((rim, [p]) if sign > 0 else ([p], rim)))


def pendant(m, at, h, a, face):
    # The same five-fold tulip compressed to two samples per petal at garland scale.
    last = None
    # Duplicate the rim once for a crisp calyx boundary.
    for row, (y, r, c, g) in enumerate(
        [
            (0, 0, '41622c', 0.08),
            (0.2, 0.348, '84ad3d', 0.145),
            (0.2, 0.348, 'f5b856', 0.35),
            (0.383, 0.406, 'ffdf9a', 0.48),
            (0.65, 0.334, 'ffe299', 0.61),
            (1, 0, 'fff0c4', 0.75),
        ]
    ):
        ring = []
        for j in range(10 if r else 1):
            angle = a + j * tau / 10 + 0.74 * y
            ridge = j % 2
            k = 1 if ridge else 0.94
            drop = y + (0.085 * ridge if y == 0.2 else 0)
            p = at + h * v(
                [k * r * sin(angle) + 0.12 * y * sin(a), -drop, k * r * cos(angle) + face * min(0.46, 0.78 * drop)]
            )
            color = mix(c, 'ce782d', 0.69) if 0.37 < y < 1 and not ridge else c
            ring.append(m.point(p, color, g))
        if last and row != 2:
            m.join(ring, last)
        last = ring


def curtain(s):
    m = Mesh('bud_curtain_' + ('l' if s < 0 else 'r'))

    def arch(x):
        return 1.9 + 0.7 * max(0, 1 - x * x) ** 0.5

    path = [(s * x, arch(x) - 0.008, 0, 0.068) for x in (0, 0.18, 0.37, 0.54, 0.68, 0.8, 0.89, 0.951, 1)]
    sweep(m, path, 5, grain('698b35', '365432', 'a8c64a', 5), False, axis=Z)
    for i in range(5):
        x = 0.096 + 0.195 * i
        end = [0.51, 0.689, 0.44, 0.59, 0.522][i] + 0.06 * s * sin(i * 4.3)
        top = arch(x)
        f = 1 if i % 2 else -1
        path = []
        for j in range(9):
            u = j / 8
            z = f * 0.026 * sin(pi * min(1, u * 4) / 2)
            path.append(
                (
                    s * (x + 0.044 * sin(u * 10 + i * 0.64) * sin(pi * u)),
                    top - u * (top - end),
                    z,
                    0.022 - 0.008 * u,
                )
            )
        sweep(m, path, 4, grain('63873b', '39582a', 'b2ca50', 4), False)

        def at(t, path=path):
            j = min(int(t), 7)
            return v(path[j][:3]) * (j + 1 - t) + v(path[j + 1][:3]) * (t - j)

        for j in [0, 2, 3, 5, 7]:
            tilt = 0.64 * sin(i * 5 + j * 1.9 + s)
            heart(
                m,
                at(max(0.13, j + 0.3 + 0.34 * sin(i * 2 + j * 3 + s))),
                0.27 + 0.044 * cos(i * 3 + j),
                tilt,
                ['4a812e', '5c9834', '427334', '639338'][(i + j) % 4],
                f,
            )
        for j in [1, 4, 6, 8] if i == 1 else [1, 4, 8] if i != 4 else [2, 8]:
            h = [0.18, 0.235, 0.288][(j + i + (s + 1)) % 3]
            pos = at(j if j == 8 else j + 0.51 * sin(i * 5.3 + s + j))
            pendant(m, pos, h, i * 4 + j + s, (-1 if i % 3 != 1 else 1) if j != 8 else 0)
    m.save()


if __name__ == '__main__':
    hand()
    wall()
    post()
    nook()
    torch()
    curtain(-1)
    curtain(1)
    with TemporaryDirectory() as work:
        raw = Path(work) / 'parts.json'
        raw.write_text(json.dumps(meshes))
        subprocess.run(['node', here / 'pack.mjs', raw], cwd=here.parents[2], check=True)
