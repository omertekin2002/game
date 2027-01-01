"""Sir Rollo and the Dimling. Rig-space metres, +Z forward, +Y up."""

import json
import subprocess
from functools import cache
from math import cos, exp, pi, sin, sqrt, tau
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
WORK = Path.home() / "starseed-art/work/rollo"
WORK.mkdir(parents=True, exist_ok=True)
parts = {}
V = np.array
INK, CREAM, SKIN = "462921", "f6e8c8", "e2d3ba"


@cache
def rgb(h):
    a = V(list(bytes.fromhex(h))) / 255
    return np.where(a < 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def col(c):
    return rgb(c) if isinstance(c, str) else c


def mix(a, b, f):
    return col(a) + (col(b) - col(a)) * max(0, min(f, 1))


def unit(v):
    return v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))


def spline(points, n, loop=False):
    p = V(points)
    out = []
    for t in np.linspace(0, len(p) - int(not loop), n, endpoint=not loop):
        i, u = int(t), t - int(t)
        a, b, c, d = np.take(p, range(i - 1, i + 3), axis=0, mode="wrap" if loop else "clip")
        out.append(b + u * 0.5 * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))))
    return V(out)


class Piece:
    def __init__(self, name):
        self.vertices, self.indices = parts[name] = [[], []]

    def loft(self, rings, paint, glow=0, ink=1, across=False, normals=None, flip=False, bridge=False):
        """Join successive rings, welding poles. Split only the colour at a paint stop."""
        p = V(rings, float)
        m, n, _ = p.shape
        grid = np.arange(m * n).reshape(m, n)
        for i in range(m):
            if np.ptp(p[i], axis=0).max() < 1e-8:
                grid[i] = grid[i, 0]
        if bridge:
            for i in (n // 4, 3 * n // 4):
                grid[:3, i] = grid[3, i]
        tri, bands = [], []
        for j in range(m - 1):
            for i in range(n):
                q, r = (i + 1) % n, (j + 1) % m
                a, b, c, d = grid[j, i], grid[j, q], grid[r, q], grid[r, i]
                for t in [(a, b, c), (a, c, d)]:
                    if len(set(t)) == 3:
                        tri.append(t[::-1] if flip else t)
                        bands.append(i if across else j)
        if bridge:
            # Join the two sides of the longitudinal midline.
            twin = (n // 2 - np.arange(n)) % n
            assert n % 4 == 0
            for i in range(n // 2):
                a, b = i - n // 4, i - n // 4 + 1
                u, v = grid[0, a], grid[0, b]
                w, x = grid[0, twin[b]], grid[0, twin[a]]
                for t in [(v, u, w), (w, u, x)]:
                    if len(set(t)) == 3:
                        tri.append(t)
                        bands.append(0)
        p = p.reshape(-1, 3)
        tri = V(tri)
        a, b, c = p[tri].transpose(1, 0, 2)
        cross = np.cross(b - a, c - a)
        # Closed volumes may have been reflected across the midline.
        if ink and (a * cross).sum() < 0:
            tri = tri[:, ::-1]
            cross *= -1
        if normals is None:
            normals = np.zeros_like(p)
            np.add.at(normals, tri.ravel(), np.repeat(unit(cross), 3, axis=0))
            normals = unit(normals)
        else:
            normals = V(normals).reshape(-1, 3)
        ids = {}
        for t, band in zip(tri, bands):
            for k in t:
                j, i = divmod(int(k), n)
                color = col(paint(p[k], normals[k], j, i, band) if callable(paint) else paint)
                key = k, color.tobytes()
                if key not in ids:
                    ids[key] = len(self.vertices)
                    self.vertices.append([*p[k], *normals[k], *color, glow, ink])
                self.indices.append(ids[key])

    def egg(self, center, size, paint, n, h, glow=0, ink=1, warp=None):
        rows = V(
            [
                [[cos(t) * sin(a), sin(t), cos(t) * cos(a)] for a in angles(n)]
                for t in np.linspace(-pi / 2, pi / 2, h + 1)
            ]
        )
        p = rows * size + center
        self.loft(warp(p) if warp else p, paint, glow, ink, normals=None if warp else unit(rows / V(size)))

    def sweep(self, path, paint, sides=8, guide=(0, 0, 1), glow=0, ink=1):
        """A rounded stroke. Last two coordinates are the half-width and half-depth."""
        path = V(path)
        v = path[:, :3]
        tan = unit(np.gradient(v, axis=0))
        wide = unit(np.cross(tan, guide))
        deep = np.cross(wide, tan)
        rings = [v + wide * path[:, 3, None] * cos(a) + deep * path[:, -1, None] * sin(a) for a in angles(sides)]
        self.loft(np.stack(rings, axis=1), paint, glow, ink, flip=True)


def angles(n):
    return np.arange(n) * tau / n


def stamp(obj, at, color, cx, cy, rx, ry, n=16, lift=0.005, glow=0, bend=lambda x, y: (x, y), steps=1):
    rings = [
        [at(*bend(cx + rx * u * cos(a), cy + ry * u * sin(a)), lift) for a in angles(n)]
        for u in np.linspace(0, 1, steps + 1)
    ]
    obj.loft(rings, color, glow, 0, flip=True)


def line(obj, at, color, points, width, lift=0.006):
    p = V(points)
    v = unit(np.gradient(p, axis=0))
    perp = V([-v[:, 1], v[:, 0]]).T * width
    # A ribbon following the curved face, with round ends.
    outline = [p + perp, p - perp]
    verts = [at(*q, lift) for row in outline for q in row]
    n = len(p)
    start = len(obj.vertices)
    for pos in verts:
        obj.vertices.append([*pos, 0, 0, 1, *rgb(color), 0, 0])
    for i in range(n - 1):
        obj.indices.extend(start + x for x in [i, i + n, i + 1, i + 1, i + n, i + 1 + n])
    for x, y in [p[0], p[-1]]:
        stamp(obj, at, color, x, y, width, width, 10, lift + 0.0004)


def blue(y):
    return mix("3f5c90", "4f76b0", (y - 0.28) / 0.46) if y < 0.74 else mix("4f76b0", "7299d0", (y - 0.74) / 0.6)


def panel(boundary, center, orient, n, swell=None, lip=0.046, shade=0):
    """Loft a pillow over an arched contour. Return the cream hem under the tile."""
    edge = spline(boundary, n, True)
    center = V(center)
    base = V(orient)
    around = unit(np.roll(edge, -1, axis=0) - np.roll(edge, 1, axis=0))
    long = swell is None
    if long:
        # Follow the dome from ear to ear, interpolating across the short
        # dimension of the plate instead of fanning triangles out from a pole.
        out = unit((edge - [0, 0.405, 0]) * [1, 1.21, 0.72])
        out = unit(out - around * (around * out).sum(1, keepdims=True))
    else:
        v = edge - center
        out = unit(np.cross(around, v - swell(v)))
        if (out @ base).sum() < 0:
            out = -out
    across = unit(np.cross(out, around))
    if ((edge - center) * across).sum() < 0:
        across = -across
    inner = edge - across * lip
    if long:
        other = (n // 2 - np.arange(n)) % n
        width = np.linalg.norm(inner - inner[other], axis=1, keepdims=True)
        rings = []
        for u in [0.432, 0.26, 0.112]:
            v = inner * (1 - u) + inner[other] * u
            normal = unit((v - [0, 0.405, 0]) * [1, 1.21, 0.72])
            v += normal * width**2 * u * (1 - u) * 0.56
            for j in (n // 4, 3 * n // 4):
                # Clip the entire end fan to the same point at the rim.
                v[j] = inner[j]
            rings.append(v)
    else:
        rings = [center + v * k + k * (1 - k) * swell(v) for k in [0, 0.57]]
    if long:
        # Relax around the corners where the last cross-section reaches the
        # hem. This keeps the ink from peeking through the surface there.
        side = (abs(np.sin(angles(n))) ** 6)[:, None]
        for _ in range(3):
            for k in range(len(rings)):
                v = rings[k]
                forw = rings[k + 1] if k < 2 else inner
                prev = rings[k - 1] if k else rings[0][other]
                avg = (np.roll(v, 1, axis=0) + np.roll(v, -1, axis=0) + forw + prev) / 4
                rings[k] = v + side * 0.65 * (avg - v)
        for k in range(3):
            for i in (n // 4, 3 * n // 4):
                rings[k][i] = inner[i]
        inner += out * lip * 0.19 * side
    rings += [
        inner,
        edge + out * lip * 0.29,
        edge + across * lip * 0.88,
        edge + across * lip * 0.76 - out * lip * 0.95,
        edge - out * lip * 1.5,
        np.tile(center - base * 0.23, (n, 1)),
    ]

    hem = len(rings) - 6

    def paint(p, normal, j, i, band):
        if hem <= band <= hem + 3:
            return mix(CREAM, "bf906d", [0.06, 0, 0.07, 0.35, 0.54][j - hem])
        c = blue(p[1])
        return mix(c, "503655", shade + [0.08, 0.025, 0.0, 0.0][hem - j] if j <= hem else 0.56)

    armor.loft(rings, paint, 0.075, bridge=long)


def mirror(points):
    return points + [(-x, y, z) for x, y, z in points[-2:0:-1]]


def plates():
    # Half-perimeters, from the middle of the brow round one ear and up the spine.
    hood = [
        (0, 1.059, 1.085),
        (0.25, 1.03, 1.04),
        (0.48, 0.926, 0.955),
        (0.615, 0.79, 0.893),
        (0.733, 0.66, 0.819),
        (0.855, 0.596, 0.663),
        (0.958, 0.635, 0.49),
        (0.983, 0.78, 0.298),
        (0.89, 1.026, 0.188),
        (0.675, 1.167, 0.128),
        (0.36, 1.255, 0.119),
        (0, 1.295, 0.111),
    ]
    panel(mirror(hood), (0, 1.285, 0.61), (0, 1, 0.34), 72, lip=0.052)
    first = [
        (0, 1.202, 0.36),
        (0.47, 1.13, 0.35),
        (0.73, 0.93, 0.32),
        (0.853, 0.73, 0.32),
        (0.961, 0.66, 0.094),
        (0.987, 0.592, -0.158),
        (0.927, 0.625, -0.361),
        (0.851, 0.813, -0.485),
        (0.646, 1.031, -0.577),
        (0.33, 1.149, -0.613),
        (0, 1.189, -0.615),
    ]
    panel(mirror(first), (0, 1.277, -0.125), (0, 1, -0.15), 48)
    second = [
        (0, 1.146, -0.325),
        (0.445, 1.06, -0.30),
        (0.73, 0.797, -0.29),
        (0.81, 0.63, -0.36),
        (0.881, 0.561, -0.568),
        (0.789, 0.499, -0.778),
        (0.62, 0.622, -0.956),
        (0.4, 0.761, -1.065),
        (0, 0.836, -1.102),
    ]

    def rear(v):
        return V(
            [0 * v[:, 0], v[:, 0] ** 2 * 0.48 + v[:, 2] ** 2 * 0.4, -(v[:, 0] ** 2) * 0.28 - v[:, 1] ** 2 * 0.47]
        ).T

    panel(mirror(second), (0, 1.101, -0.768), (0, 0.7, -0.7), 48)
    rump = [
        (0, 0.919, -0.891),
        (0.41, 0.795, -0.85),
        (0.64, 0.624, -0.782),
        (0.71, 0.483, -0.795),
        (0.647, 0.359, -0.865),
        (0.537, 0.305, -0.992),
        (0.32, 0.286, -1.111),
        (0, 0.282, -1.157),
    ]
    panel(mirror(rump), (0, 0.611, -1.157), (0, 0, -1), 36, rear)
    # Three paired lower scallops, tucked inside the rim of the larger plates.
    for s in [-1, 1]:
        for pts, c in [
            (
                [
                    (0.405, 0.697, 0.81),
                    (0.526, 0.742, 0.58),
                    (0.733, 0.723, 0.232),
                    (0.885, 0.537, 0.225),
                    (0.887, 0.39, 0.32),
                    (0.797, 0.322, 0.54),
                    (0.67, 0.352, 0.749),
                    (0.488, 0.315, 0.857),
                    (0.429, 0.456, 0.881),
                ],
                (0.774, 0.522, 0.652),
            ),
            (
                [
                    (0.624, 0.62, 0.438),
                    (0.735, 0.748, 0.09),
                    (0.721, 0.777, -0.274),
                    (0.858, 0.58, -0.375),
                    (0.9, 0.377, -0.277),
                    (0.89, 0.298, -0.035),
                    (0.858, 0.32, 0.24),
                    (0.773, 0.47, 0.41),
                ],
                (0.911, 0.492, 0.035),
            ),
            (
                [
                    (0.601, 0.566, -0.191),
                    (0.572, 0.639, -0.492),
                    (0.45, 0.586, -0.751),
                    (0.623, 0.366, -0.815),
                    (0.744, 0.291, -0.702),
                    (0.8, 0.268, -0.492),
                    (0.836, 0.327, -0.275),
                    (0.838, 0.484, -0.178),
                ],
                (0.809, 0.43, -0.532),
            ),
        ]:

            def round_side(v, s=s):
                return V([s * (v[:, 1] ** 2 * 0.74 + v[:, 2] ** 2 * 0.54), 0 * v[:, 0], 0 * v[:, 0]]).T

            panel(V(pts) * [s, 1, 1], V(c) * [s, 1, 1], (s, 0, 0), 32, round_side, 0.043, 0.065)


def feet():
    body = Piece("rollo_loaf")
    body.egg(
        [0, 0.508, -0.082], [0.788, 0.399, 1.032], lambda p, n, *_: mix("9b7459", "c9b9a0", 0.65 - n[1] * 0.52), 20, 6
    )
    legs = [Piece("rollo_legs" + str(i)) for i in range(3)]
    for i, (x, z, r) in enumerate(
        [
            (0.288, 0.926, 0.181),
            (0.61, 0.585, 0.162),
            (0.702, 0.279, 0.16),
            (0.732, -0.013, 0.152),
            (0.691, -0.327, 0.149),
            (0.585, -0.611, 0.146),
            (0.32, -0.899, 0.155),
        ]
    ):
        for s in [-1, 1]:

            def foot(p, n, *_, i=i):
                return mix(SKIN if i == 0 else "c9b9a0", "94624b", 0.47 * max(0, n[1]) + 0.19 * max(0, -n[1]))

            legs[i % 3].egg([s * x, r * 0.977, z], [r, r * 0.966, r * 1.103], foot, 20, 9 if not i else 6, 0.085)


def features():
    head, awake, shut, dizzy = [Piece("rollo_" + s) for s in ("head", "eyes", "shut", "dizzy")]

    def pillow(p):
        t = (p[:, :, 1] - 0.649) / 0.447
        p[:, :, 0] *= 1 - 0.134 * t + 0.038 * np.sin(t * pi) ** 2
        p[:, :, 2] += 0.029 * (1 - t * t) + 0.061 * np.maximum(0, t) ** 2
        return p

    def skin(p, n, *_):
        return mix(SKIN, "ac7055", 0.38 * max(0, n[1]) ** 2 + 0.20 * max(0, -n[1]) ** 2 + 0.24 * max(0, -n[2]))

    head.egg([0, 0.649, 0.689], [0.573, 0.447, 0.485], skin, 36, 13, 0.106, warp=pillow)

    def face(x, y, lift):
        t = (y - 0.649) / 0.447
        u = x / (0.573 * (1 - 0.134 * t + 0.038 * sin(t * pi) ** 2))
        return (
            x,
            y,
            0.689 + 0.029 * (1 - t * t) + 0.061 * max(0, t) ** 2 + 0.485 * sqrt(max(0, 1 - t * t - u * u)) + lift,
        )

    for s in [-1, 1]:
        x, y = s * 0.211, 0.685
        stamp(
            head,
            face,
            lambda p, n, j, *_: mix("f3ac92", SKIN, (j / 3) ** 1.65),
            s * 0.361,
            0.568,
            0.099,
            0.076,
            20,
            0.004,
            0.09,
            steps=3,
        )
        # Low, curved, sleepy lids. Whites and irises are clipped at the same upper arc.
        for iris in [False, True]:
            w = 0.059 if iris else 0.095
            cx = x - 0.011 * s if iris else x
            rows = []
            for u in np.linspace(-1, 1, 17):
                px = cx + w * u
                hi = y + 0.037 - 0.17 * s * (px - x) - 0.015 * ((px - x) / 0.1) ** 2
                lo = hi - (0.095 if iris else 0.085) * sqrt(max(0, 1 - u * u))
                rows.append([face(px, lo, 0.013 if iris else 0.007), face(px, hi, 0.013 if iris else 0.007)])
            # A two-sided ring would draw both faces. Triangulate the half-oval once.
            start = len(awake.vertices)
            for i, row in enumerate(rows):
                for j, p in enumerate(row):
                    c = mix("75432b", "3a2a20", j) if iris else rgb("fff5de")
                    awake.vertices.append([*p, 0, 0, 1, *c, 0.065 if iris else 0.24, 0])
                if i:
                    k = start + 2 * i
                    if i > 1:
                        awake.indices.extend([k - 2, k, k - 1])
                    if i < 16:
                        awake.indices.extend([k, k + 1, k - 1])
        stamp(awake, face, "fff8dc", x + 0.013, y + 0.006, 0.013, 0.014, 12, 0.018, 0.97)
        line(
            awake,
            face,
            INK,
            [(x + u, y + 0.037 - 0.17 * s * u - 0.015 * (u / 0.1) ** 2) for u in np.linspace(-0.103, 0.103, 16)],
            0.012,
            0.019,
        )
        line(
            shut,
            face,
            INK,
            [(x + 0.078 * sin(t), y + 0.012 - 0.057 * cos(t)) for t in np.linspace(-1.43, 1.43, 20)],
            0.014,
        )
        stamp(dizzy, face, "fff9eb", x, y, 0.119, 0.119, 28, 0.006, 0.19, steps=2)
        # Archimedean spiral with equal spacing between the two turns.
        spiral = [
            (x + s * (0.014 + t * 0.0071) * cos(t), y + (0.014 + t * 0.0071) * sin(t))
            for t in np.linspace(0, 4 * pi, 55)
        ]
        line(dizzy, face, INK, spiral, 0.0105, 0.014)
        brow = []
        for t in np.linspace(0, pi, 12):
            u = -0.085 * cos(t)
            brow.append(
                [*face(s * (0.224 + u), 0.846 - 0.25 * u + 0.016 * sin(t), -0.003), 0.031 * sin(t), 0.022 * sin(t)]
            )
        head.sweep(brow, "ca9c68", 8, glow=0.09, ink=0)
        antenna = Piece("rollo_feeler" + ("L" if s == 1 else "R"))
        path = spline(
            [
                [0.2, 1.047, 0.7, 0],
                [0.203, 1.25, 0.72, 0.044],
                [0.23, 1.357, 0.751, 0.052],
                [0.316, 1.425, 0.788, 0.064],
                [0.416, 1.421, 0.834, 0.071],
                [0.459, 1.395, 0.855, 0.058],
                [0.48, 1.38, 0.867, 0.036],
                [0.49, 1.376, 0.871, 0],
            ],
            16,
        )
        path[:, 0] *= s * 0.876
        antenna.sweep(path, lambda p, n, *_: mix("bd8d68", SKIN, (p[1] - 1.126) * 4.4), 10, glow=0.12)
    line(
        head, face, "603523", [(u, 0.494 + 0.049 * (u / 0.144) ** 2) for u in np.linspace(-0.144, 0.144, 22)], 0.0105
    )
    for s in [-1, 1]:
        stamp(head, face, "603523", s * 0.144, 0.544, 0.013, 0.014, 10, 0.008)


def plume():
    crest = Piece("rollo_plume")

    # The fan lies diagonally, so its curl reads in both elevations.
    def frond(points, n, offset, side=10):
        path = []
        for x, y, w, r in spline(points, n):
            path.append([x * 0.77 + offset * 0.64, 1.24 + y, 0.26 - x * 0.64 + offset * 0.77, w, r])

        def vermilion(p, no, j, i, _):
            f = (0.48 + 0.49 * no[1] + 0.18 * no[2] + 0.23 * cos(4 * tau * i / side)) * (
                0.58 + 0.42 * sin(pi * j / n)
            )
            return mix(mix("92372e", "c2563f", min(1, j / 6)), "e07a5c", f) * (0.67 if i in (0, side // 2) else 1)

        crest.sweep(path, vermilion, side, (0.64, 0, 0.77), 0.084)

    frond(
        [
            (0.01, -0.045, 0.0, 0.0),
            (-0.173, 0.215, 0.114, 0.065),
            (-0.269, 0.36, 0.133, 0.076),
            (-0.314, 0.447, 0.091, 0.068),
            (-0.34, 0.49, 0, 0),
        ],
        12,
        -0.025,
    )
    frond(
        [
            (0, -0.05, 0, 0),
            (-0.014, 0.287, 0.137, 0.065),
            (0.092, 0.585, 0.189, 0.094),
            (0.315, 0.692, 0.158, 0.085),
            (0.536, 0.642, 0.122, 0.065),
            (0.651, 0.496, 0, 0),
        ],
        19,
        -0.034,
    )
    frond(
        [
            (0.0, -0.036, 0, 0),
            (0.117, 0.255, 0.086, 0.049),
            (0.283, 0.377, 0.09, 0.067),
            (0.422, 0.368, 0.044, 0.037),
            (0.476, 0.335, 0, 0),
        ],
        13,
        -0.034,
        8,
    )
    frond(
        [
            (0.005, -0.065, 0, 0),
            (0.079, 0.244, 0.091, 0.052),
            (0.236, 0.455, 0.122, 0.079),
            (0.455, 0.597, 0.152, 0.096),
            (0.7, 0.601, 0.145, 0.087),
            (0.866, 0.465, 0.132, 0.081),
            (0.857, 0.296, 0.126, 0.077),
            (0.714, 0.214, 0.104, 0.074),
            (0.578, 0.276, 0.096, 0.073),
            (0.563, 0.382, 0.068, 0.073),
            (0.647, 0.43, 0.064, 0.066),
            (0.744, 0.395, 0.041, 0.045),
            (0.753, 0.338, 0, 0),
        ],
        40,
        0.047,
        12,
    )


def ball():
    orb = Piece("rollo_ball")
    # Rounded cream rolls sunk into a sphere, tapering to the poles.
    rings = []
    stops = [0, 0.116, 0.307, 0.495, 0.691, 0.854, 0.896, 0.961]
    for i in range(7):
        for j, u in enumerate(stops):
            a = (i + u - 0.5) * tau / 7
            ring = []
            for b in np.linspace(-pi / 2, pi / 2, 21):
                t = a - 0.12 * cos(b) ** 2
                r = 0.8 - [0.009, 0.003, 0, 0, 0.001, 0.006, 0.001, 0.0001][j] * cos(b)
                ring.append([r * sin(b), 0.8 + r * cos(b) * sin(t), r * cos(b) * cos(t)])
            rings.append(ring)

    # Successive crescents meet in a common pole. Swap axes to weld them.
    def enamel(p, n, j, i, band):
        if band % 8 >= 5:
            return mix(CREAM, "d29d78", 0.22 if i % 8 == 5 else 0)
        return mix(blue(0.3 + p[1] * 0.68), "503655", 0.26 if i % 8 == 0 else 0.04)

    rows = V(rings).transpose(1, 0, 2)
    # Duplicate the last blue sample at each cream stop for a hard colour change.
    orb.loft(rows, enamel, 0.09, across=True, normals=unit(rows - [0, 0.8, 0]))

    def slot(x, y, lift):
        return x, y, 0.798 * sqrt(max(0, 1 - (x / 0.8) ** 2 - ((y - 0.8) / 0.8) ** 2)) + lift

    stamp(
        orb,
        slot,
        "3c3040",
        0,
        0.801,
        0.303,
        0.113,
        32,
        0.006,
        0.02,
        bend=lambda x, y: (x, y - 0.036 * (x / 0.303) ** 2),
        steps=3,
    )
    for s in [-1, 1]:
        stamp(orb, slot, "ffefd0", s * 0.122, 0.798, 0.062, 0.068, 20, 0.013, 0.5)
        stamp(orb, slot, INK, s * 0.118, 0.794, 0.034, 0.042, 16, 0.018)
        stamp(orb, slot, "fff9e5", s * 0.118 + 0.01, 0.81, 0.011, 0.012, 9, 0.022, 1)
    orb.sweep(
        spline(
            [
                [0, 1.5, 0, 0],
                [0.016, 1.68, -0.04, 0.083],
                [0.101, 1.77, -0.141, 0.092],
                [0.219, 1.789, -0.16, 0.069],
                [0.28, 1.742, -0.14, 0.053],
                [0.305, 1.69, -0.133, 0],
            ],
            13,
        ),
        lambda p, n, *_: mix("c2563f", "e07a5c", n[1]),
        8,
        (0, 0, 1),
        0.06,
    )
    roots = Piece("rollo_roots")
    for k in range(4):
        path = []
        for t in np.linspace(0, 1, 9):
            a = k * pi / 2 + t * 2
            r = 1.045 - 0.18 * sin(t * pi)
            path.append(
                [
                    sin(a) * r,
                    -0.067 + (0.467 + 0.07 * (k % 2)) * sin(t * pi),
                    cos(a) * r,
                    0.113 * sin(pi * t) ** 0.45 if 0 < t < 1 else 0,
                ]
            )
        roots.sweep(path, lambda p, n, *_: mix("70422e", "ac7444", 0.35 + 0.48 * n[1]), 6, (0, 1, 0))


def dimling():
    body, tail, wick = [Piece("dimling_" + s) for s in ("body", "tail", "wick")]
    profile = [
        (0, 0.0, -0.147),
        (0.013, 0.014, -0.147),
        (0.029, 0.023, -0.108),
        (0.046, 0.042, -0.063),
        (0.068, 0.066, -0.035),
        (0.096, 0.103, -0.012),
        (0.14, 0.151, 0),
        (0.182, 0.193, 0),
        (0.221, 0.222, 0),
        (0.263, 0.243, 0),
        (0.307, 0.252, 0),
        (0.35, 0.251, 0),
        (0.393, 0.239, 0),
        (0.433, 0.217, 0),
        (0.47, 0.185, 0),
        (0.502, 0.142, 0),
        (0.525, 0.089, 0),
        (0.535, 0.04, 0),
        (0.538, 0, 0),
    ]

    def paint(p, no, *_):
        x, y, z = p
        c = mix("8478c4", "aaa2e0", (y - 0.025) / 0.365)
        if z < 0:
            return c
        d = np.hypot(x / 0.189, (y - 0.327) / 0.163)
        c = mix(c, "ece8ff", 0.5 + 0.5 * cos(pi * np.clip((d - 0.55) / 0.68, 0, 1)))
        return mix(c, "f393aa", 0.79 * exp(-(((abs(x) - 0.126) / 0.031) ** 2) - ((y - 0.265) / 0.021) ** 2))

    # The transverse rings rotate to stay perpendicular to the curved tail.
    def loop(r, y, z, angle=0, n=32):
        return V([[r * sin(a), y - r * cos(a) * sin(angle), z + r * cos(a) * cos(angle)] for a in angles(n)])

    rings = [
        loop(0, 0.014, -0.133),
        loop(0.012, 0.015, -0.129, 1.52),
        loop(0.021, 0.023, -0.102, 1.02),
        loop(0.038, 0.04, -0.066, 0.57),
        loop(0.066, 0.068, -0.034, 0.26),
        loop(0.103, 0.096, -0.012, 0.11),
    ]
    rings += [loop(r, y, z) for y, r, z in profile[6:-4]]

    # Delimit the pale wax with a rippling ring actually on the body.
    def melt(r, amp):
        ring = []
        for a in angles(32):
            d = max(0, cos(3 * a - 0.45)) ** 2
            radius = r + amp * d
            ring.append([radius * sin(a), 0.541 - 0.224 * (1 - sqrt(1 - (radius / 0.252) ** 2)), radius * cos(a)])
        return V(ring)

    rings += [
        melt(0.123, 0.06),
        melt(0.096, 0.084),
        melt(0.091, 0.085) + [0, 0.008, 0],
        melt(0.074, 0.069) + [0, 0.013, 0],
        loop(0.054, 0.54, 0),
        loop(0, 0.542, 0),
    ]
    body.loft(
        rings,
        lambda p, n, j, i, b: (
            mix("b9a6d6", "fff7ec", 1 if j >= len(rings) - 4 else 0.72) if b >= len(rings) - 5 else paint(p, n)
        ),
        0.29,
    )
    trail = spline(
        [
            [0, 0.015, -0.127, 0],
            [0, 0.015, -0.13, 0.0119],
            [0.005, 0.013, -0.148, 0.013],
            [0.013, 0.019, -0.164, 0.011],
            [0.018, 0.03, -0.171, 0.009],
            [0.017, 0.038, -0.17, 0],
        ],
        10,
    )
    tail.sweep(trail, paint, 10, (1, 0, 0), glow=0.29)

    def skin(x, y, lift):
        r = np.interp(y, [row[0] for row in profile], [row[1] for row in profile])
        return x, y, sqrt(r * r - x * x) + lift

    for s in [-1, 1]:
        stamp(body, skin, "2a2440", s * 0.083, 0.321, 0.035, 0.052, 22, 0.002, 0, steps=2)
        stamp(body, skin, "fff7f5", s * 0.083 + 0.009, 0.342, 0.011, 0.013, 12, 0.005, 1)
    line(body, skin, "523963", [(t, 0.273 - 0.009 * (t / 0.021) ** 2) for t in np.linspace(-0.021, 0.021, 10)], 0.004)
    wick.loft(
        [
            loop(r, y, 0, n=16)
            for r, y in [(0, 0.537), (0.043, 0.537), (0.058, 0.542), (0.051, 0.558), (0.035, 0.565), (0, 0.566)]
        ],
        "f5e8fb",
        ink=0,
    )
    wick.sweep(
        spline(
            [
                [0, 0.536, 0, 0],
                [-0.012, 0.56, 0.004, 0.017],
                [-0.008, 0.59, 0.005, 0.018],
                [0.022, 0.608, 0.012, 0.018],
                [0.049, 0.601, 0.022, 0.017],
                [0.056, 0.585, 0.026, 0],
            ],
            13,
        ),
        lambda p, n, j, i, b: "574053" if b >= 8 else "a086ab",
        8,
        ink=0,
    )


armor = Piece("rollo_bands")
plates()
feet()
features()
plume()
ball()
dimling()
for name, (vertices, triangles) in parts.items():
    print(name, len(triangles) // 3)
    v = np.asarray(vertices)
    assert np.isfinite(v).all() and len(vertices) < 65536
    faces = np.asarray(triangles).reshape(-1, 3)
    assert not np.ptp(v[faces, 10], axis=1).any(), name + " mixes ink within a triangle"
    a, b, c = np.rint(v[faces, :3] * 16384).transpose(1, 0, 2)
    assert np.all(np.linalg.norm(np.cross(b - a, c - a), axis=1) > 0), name + " collapses when packed"
for name, budget in [("rollo", 16000), ("dimling", 1920)]:
    count = sum(len(t) // 3 for k, (v, t) in parts.items() if k.startswith(name))
    print(name, count, "/", budget)
    assert count <= budget
source = WORK / "geometry.json"
source.write_text(json.dumps(parts, separators=(",", ":")))
subprocess.run(["node", Path(__file__).with_name("pack.mjs"), source], cwd=ROOT, check=True)
