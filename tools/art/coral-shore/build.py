"""Duskwick shore. Hand-drawn profiles in game space (metres, Y up)."""

import itertools
import json
import subprocess
import tempfile
from functools import cache
from math import cos, sin, sqrt, tau
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
KIT = {}
X, Y, Z = np.eye(3)
V = np.array


@cache
def rgb(hexcode):
    c = V(list(bytes.fromhex(hexcode))) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def mix(a, b, k):
    return a + (b - a) * min(1, max(0, k))


def unit(a):
    return a / np.linalg.norm(a)


def basis(axis, ref=X):
    v = unit(np.cross(ref, axis))
    return np.cross(axis, v), v


class Part:
    def __init__(self, name, limit):
        self.name, self.limit = name, limit
        self.points, self.faces = [], []

    def vert(self, p, color, ink=1, normal=None):
        self.points.append([*p, *(normal if normal is not None else X * 0), *color, 0, ink])
        return len(self.points) - 1

    def bridge(self, a, b):
        if len(a) > len(b) > 1:
            # Merge a dense profile into a simpler ring on the end grain.
            j = 0
            for i, l in enumerate(a):
                self.faces.append([l, b[j % len(b)], a[(i + 1) % len(a)]])
                if round((i + 1) * len(b) / len(a)) > j:
                    self.faces.append([a[(i + 1) % len(a)], b[j], b[(j + 1) % len(b)]])
                    j += 1
            return
        for i in range(1 if max(len(a), len(b)) == 2 else max(len(a), len(b))):
            l, r = a[i % len(a)], a[(i + 1) % len(a)]
            t, u = b[i % len(b)], b[(i + 1) % len(b)]
            if l != r:
                self.faces.append([l, t, r])
            if t != u:
                self.faces.append([r, t, u])

    def loft(self, rows):
        for a, b in itertools.pairwise(rows):
            self.bridge(a, b)

    def finish(self):
        p, f = V(self.points), V(self.faces)
        used, remap = np.unique(f.flatten(), return_inverse=True)
        p, f = p[used], remap.reshape(f.shape)
        print(self.name, len(f), "/", self.limit, np.round(p[:, :3].min(0), 3), np.round(p[:, :3].max(0), 3))
        assert len(f) <= self.limit
        assert not np.ptp(p[f, -1], axis=1).any()
        smooth = np.zeros_like(p[:, :3])
        for i in range(3):
            a, b, c = np.roll(p[f, :3], -i, axis=1).transpose(1, 0, 2)
            cross = np.cross(b - a, c - a)
            area = np.linalg.norm(cross, axis=1)
            assert min(area) > 1e-8
            weight = np.arctan2(area, ((b - a) * (c - a)).sum(1)) / area
            np.add.at(smooth, f[:, i], cross * weight[:, None])
        auto = ~p[:, 3:6].any(1)
        p[auto, 3:6] = smooth[auto]
        p[:, 3:6] /= np.linalg.norm(p[:, 3:6], axis=1)[:, None]
        assert np.isfinite(p).all()
        KIT[self.name] = {"vertices": p.tolist(), "faces": f.tolist()}


def sweep(m, n, path, ink=1, phase=0):
    # Short end-cap at the buried end. The open tip of the drawing is a pole.
    centers = V([s[:3] for s in path])
    rows = [[m.vert(centers[0] - 0.022 * unit(centers[1] - centers[0]), path[0][4], ink)]]
    ref = Z if abs(unit(centers[-1] - centers[0])[2]) < 0.84 else X
    for j, (p, (_, _, _, r, col)) in enumerate(zip(centers, path)):
        if not r:
            rows.append([m.vert(p, col, ink)])
            continue
        axis = unit(centers[j + 1] - p)
        if j:
            axis = unit(axis + unit(p - centers[j - 1]))
        u, ref = basis(axis, ref)
        row = []
        for i in range(n):
            a = phase + i * tau / n
            row.append(m.vert(p + r * (u * cos(a) + ref * sin(a)), col, ink))
        rows.append(row)
        ref = u
    m.loft(rows)


FOOT, HEART, FLESH, PEARL = map(rgb, ["c9503f", "d9604f", "ff8470", "ffd9c8"])


def finger(m, path, r=0.103, n=8, base=FOOT):
    # Last control point = centre of hemisphere. Two staggered colour stops
    # roll the salmon colour over into cream on the very end.
    tip = V(path[-1])
    axis = unit(tip - path[-2])
    stem = [
        (*p, r * (1.23 - 0.23 * j / (len(path) - 1)), mix(base, FLESH, j / (len(path) - 1)))
        for j, p in enumerate(path)
    ]
    sweep(
        m, n, stem + [(*(tip + axis * 0.707 * r), 0.707 * r, mix(FLESH, PEARL, 0.7)), (*(tip + axis * r), 0, PEARL)]
    )


def shrub():
    m = Part("duskwick_coral_shrub", 600)
    sweep(m, 8, [(0, -0.095, 0, 0.197, FOOT * 0.77), (0, 0.166, 0, 0.246, FOOT), (0, 0.374, 0, 0, HEART)])
    fork(
        m,
        [(0, 0.107, 0, 0.141, FOOT), (0.018, 0.559, -0.125, 0.109, mix(HEART, FLESH, 0.41))],
        ((-0.044, 0.886, -0.058), (0.222, 0.752, -0.192)),
        8,
        4,
    )
    fork(
        m,
        [(-0.065, 0.10, 0.04, 0.145, FOOT), (-0.256, 0.329, 0.103, 0.099, HEART)],
        ((-0.274, 0.668, 0.157), (-0.467, 0.558, -0.019)),
        8,
        4,
    )
    fork(
        m,
        [(0.053, 0.09, 0.054, 0.142, FOOT), (0.246, 0.301, 0.16, 0.101, HEART)],
        ((0.451, 0.599, 0.122), (0.18, 0.526, 0.304)),
        8,
        4,
    )
    finger(m, [(-0.03, 0.091, -0.09), (-0.191, 0.295, -0.257), (-0.226, 0.475, -0.35)], 0.109)
    for point in m.points:
        point[6:9] = np.minimum(point[6:9], mix(FLESH, PEARL, 0.8))
    m.finish()
    m = Part("duskwick_coral_shrub_far", 79)
    for x, z, y, r in [(-0.02, -0.12, 1, 0.204), (-0.372, 0.105, 0.77, 0.176), (0.379, 0.176, 0.68, 0.18)]:
        sweep(
            m,
            4,
            [
                (x * 0.24, -0.045, z * 0.25, r, FOOT),
                (x * 0.85, y * 0.53, z * 0.94, r * 1.16, HEART),
                (x, y - 0.088, z, r * 0.81, FLESH),
                (x, y, z, 0, mix(PEARL, FLESH, 0.58)),
            ],
        )
    m.finish()


def fork(m, stems, ends, n, split):
    """Divide the last oval down the middle. Each daughter takes half
    its perimeter and one side of a shared web. No internal cap or ink."""
    a, b = (V(x) for x in ends)
    mid = V(stems[-1][:3])
    up = unit(unit(mid - stems[-2][:3]) + unit(unit(a - mid) + unit(b - mid)))
    across = unit(np.cross(up, a - b))

    def loop(o, u, v, r, s, col, count, phase=0):
        return [
            m.vert(o + r * u * cos(tau * i / count + phase) + s * v * sin(tau * i / count + phase), col)
            for i in range(count)
        ]

    p = V(stems[0][:3])
    rows = [[m.vert(p - 0.028 * unit(stems[1][:3] - p), stems[0][4])]]
    for i, (*xyz, r, c) in enumerate(stems):
        axis = up if i == len(stems) - 1 else unit(V(stems[i + 1][:3]) - stems[max(0, i - 1)][:3])
        u, v = basis(axis, across)
        rows.append(loop(V(xyz), u, v, r, r * (1.58 if i == len(stems) - 1 else 1), c, n))
    m.loft(rows)
    half = n // 2
    r = stems[-1][3]
    seam = [
        m.vert(mid + across * r * (2 * i / split - 1) + up * r * 0.75, stems[-1][4] * 0.94) for i in range(1, split)
    ]
    for j, end in enumerate([a, b]):
        start = rows[-1][: half + 1] + seam if j == 0 else rows[-1][half:] + rows[-1][:1] + seam[::-1]
        axis = unit(end - mid)
        daughter = [start]
        r = stems[-1][3] * (0.93 if j else 1.06)
        # The branch turns up through the web and again at the tip.
        axis = unit(axis + 0.93 * Y)
        u, v = basis(axis, across if not j else -across)
        daughter.append(
            loop(
                mix(mid, end, 0.48) - 0.035 * Y + 0.21 * ((end - mid) * V([1, 0, 1])),
                u,
                v,
                r * 1.04,
                r * 1.04,
                mix(HEART, FLESH, 0.7),
                8,
            )
        )
        daughter.append(loop(end, u, v, r, r, FLESH, 8, 0.16))
        daughter.append(loop(end + 0.59 * axis * r, u, v, r * 0.814, r * 0.814, mix(FLESH, PEARL, 0.72), 8, -0.095))
        daughter.append(loop(end + 0.886 * axis * r, u, v, r * 0.464, r * 0.464, mix(FLESH, PEARL, 0.98), 8, 0.18))
        daughter.append([m.vert(end + axis * r, PEARL)])
        m.loft(daughter)


def fan():
    """Five twice-divided, cupped ribs with fifteen staggered terminal beads.
    Both splits keep a shared web. The inner branch divides a second time."""
    m = Part("duskwick_coral_small", 400)
    sweep(m, 4, [(0, -0.07, 0, 0.068, FOOT), (-0.019, 0.112, 0.005, 0.062, HEART), (0.003, 0.207, 0, 0, HEART)])
    ribs = [
        (
            (-0.245, 0.269, 0.088),
            (-0.335, 0.377, 0.144),
            (-0.487, 0.346, 0.156),
            (-0.462, 0.442, 0.187),
            (-0.394, 0.498, 0.182),
        ),
        (
            (-0.159, 0.356, -0.018),
            (-0.23, 0.492, -0.015),
            (-0.327, 0.583, -0.012),
            (-0.255, 0.663, -0.013),
            (-0.163, 0.683, -0.027),
        ),
        (
            (0.003, 0.442, -0.079),
            (-0.004, 0.595, -0.098),
            (-0.074, 0.716, -0.094),
            (0.002, 0.765, -0.083),
            (0.095, 0.719, -0.063),
        ),
        (
            (0.141, 0.35, 0.013),
            (0.244, 0.493, 0.039),
            (0.164, 0.657, 0.016),
            (0.273, 0.645, 0.051),
            (0.347, 0.561, 0.101),
        ),
        (
            (0.254, 0.247, 0.081),
            (0.355, 0.328, 0.126),
            (0.404, 0.506, 0.148),
            (0.481, 0.415, 0.195),
            (0.507, 0.314, 0.163),
        ),
    ]

    def ring(p, u, v, r, s, c, phase=0):
        return [
            m.vert(p + u * (r * cos(t + phase)) + v * (s * sin(t + phase)), c)
            for t in (0, tau / 4, tau / 2, 3 * tau / 4)
        ]

    def branch(root, mid, tip0, tip1, row, r, c):
        axis = unit(unit(mid - root) + unit(unit(tip0 - mid) + unit(tip1 - mid)))
        u = unit(np.cross(axis, tip0 - tip1))
        v = np.cross(u, axis)
        rim = ring(mid, u, v, r, 1.51 * r, c)
        m.bridge(row, rim)
        seam = m.vert(mid + axis * r * 0.77, c * 0.96)
        return [(rim[:3] + [seam], u), (rim[2:] + [rim[0], seam], -u)]

    def bead(row, u, p, tip):
        axis = unit(unit(tip - p) + 0.26 * Y)
        u, v = basis(axis, u)
        # Round over the tip on two staggered rings. Use radial normals
        # at the poles so the long ribs cannot flatten the highlights.
        collar = ring(tip - axis * 0.004, u, v, 0.035, 0.035, mix(FLESH, PEARL, 0.48), -0.14)
        crown = ring(tip + axis * 0.022, u, v, 0.026, 0.026, mix(FLESH, PEARL, 0.78), 0.36)
        for index in collar + crown:
            point = m.points[index]
            point[3:6] = unit(V(point[:3]) - tip + axis * 0.005)
        m.loft([row, collar, crown, [m.vert(tip + axis * 0.035, PEARL, normal=axis)]])

    root = V([-0.014, 0.12, 0.003])
    for i, rib in enumerate(ribs):
        a, b, c, d, e = map(V, rib)
        if i == 4:
            c, e = e, c
        axis = unit(a - root)
        u = unit(np.cross(axis, c - b))
        row = ring(root, u, np.cross(u, axis), 0.046, 0.05, HEART)
        first, second = branch(root, a, c, b, row, 0.031, mix(HEART, FLESH, 0.46))
        m.faces.extend([[row[0], row[1], row[2]], [row[2], row[3], row[0]]])
        if i in (0, 2, 4):
            # Collapse one edge within the buried end.
            for f in m.faces[-10:]:
                if row[3] in f:
                    f[f.index(row[3])] = row[0]
            m.faces[-10:] = [f for f in m.faces[-10:] if len(set(f)) == 3]
        bead(*first, a, c)
        # Carry the orientation across the second split.
        if np.dot(np.cross(unit(b - a), d - e), second[1]) < 0:
            d, e = e, d
        left, right = branch(a, b, d, e, second[0], 0.021, mix(FLESH, PEARL, 0.086))
        bead(*left, b, d)
        bead(*right, b, e)
    m.finish()


def surface(m, start, center, outward):
    """Project small inlays onto the actual triangles of their host."""
    tri = V(m.points)[V(m.faces[start:]), :3]
    a, b, c = tri.transpose(1, 0, 2)
    n = np.cross(b - a, c - a)
    keep = (n @ outward) > 1e-7
    a, b, c, n = a[keep], b[keep], c[keep], n[keep]

    def project(offset, lift=0.001):
        p = center + offset
        t = ((a - p) * n).sum(1) / (n @ outward)
        q = p + t[:, None] * outward
        valid = np.ones(len(a), dtype=bool)
        for u, v in [(a, b), (b, c), (c, a)]:
            valid &= (np.cross(v - u, q - u) * n).sum(1) >= -1e-12
        return p + outward * (max(t[valid]) + lift)

    return project


def spot(m, project, offset, u, v, colors, n=8, lift=0.002):
    rows = []
    for scale, color in colors:
        rows.append(
            [
                m.vert(project(offset + scale * (u * cos(tau * i / n) + v * sin(tau * i / n)), lift), color, 0)
                for i in range(n if scale else 1)
            ]
        )
    m.loft(rows)


def log():
    m = Part("duskwick_driftwood", 400)
    shade, wood, top, cut = map(rgb, ["8a7258", "b39a78", "d2bd98", "e3c399"])
    # Across X. A pair of tucked edges on either side of a recessed grain,
    # a third long streak along the far shoulder.
    rows = [[m.vert((-1.246, 0.174, 0.05), shade)]]
    for j, (x, z, r) in enumerate(
        [
            (-1.21, 0.027, 0.139),
            (-1.055, 0.029, 0.22),
            (-0.53, -0.039, 0.211),
            (0.30, -0.045, 0.183),
            (1.266, 0.052, 0.191),
            (1.4, 0.061, 0.149),
        ]
    ):
        row = []
        for k in range(12):
            for d in [-0.142, 0, 0.142] if k in (2, 10) else [0]:
                a = tau * k / 12 + d + 0.175 * sin(j * 1.86 + k * 0.44)
                c = mix(shade, top, 0.21 + 0.69 * cos(a)) * (0.67 + 0.08 * cos(k * 5 + j * 1.86))
                deep = k in (2, 10) and not d
                if deep or k in (0, 8):
                    c = shade * (0.52 if deep else 0.77 if k == 0 and j in (1, 2, 3) else 1.12)
                elif d or k == 11:
                    c = mix(c, top, 0.21 if d > 0 else 0.46)
                w = 0.91 if deep else 1
                dx = 0.033 * cos(3 * a + 1) if j == 0 else 0
                p = (x + dx, 0.177 + (0.203 if j < 5 else 0.157) * cos(a) * w, z - r * sin(a) * w)
                row.append(m.vert(p, c if j < 5 else cut))
        rows.append(row)
    for r, col in [(0.109, shade * 0.48), (0.089, cut * 0.8)]:
        rows.append(
            [m.vert((1.413, 0.188 + r * cos(tau * i / 13), 0.049 - r * sin(tau * i / 13)), col) for i in range(13)]
        )
    rows.append([m.vert((1.42, 0.188, 0.049), wood)])
    m.loft(rows)
    face = unit(V([0, 0.46, 1]))
    proj = surface(m, 0, V([0.30, 0.18, -0.028]), face)
    spot(
        m, proj, X * 0, X * 0.123, np.cross(X, face) * 0.061, [(1, top), (0.71, shade), (0, shade * 0.45)], 8, 0.003
    )
    for sign in [-1, 1]:
        # Swept, domed knuckles start inside the log and roll away from
        # its axis. The forward one is lower and more worn.
        center = V([-1.292, 0.187 - 0.025 * sign, 0.045 + 0.126 * sign])
        axis = unit(V([-1, -0.16 * sign, 0.415 * sign]))
        r = 0.14 if sign == 1 else 0.126
        sweep(
            m,
            8,
            [
                (-1.088, 0.182 - 0.018 * sign, 0.032 + 0.046 * sign, 0.122, wood * 0.78),
                (*center, r, wood * 0.69),
                (*(center + 0.67 * axis * r), 0.74 * r, wood),
                (*(center + r * axis), 0, mix(wood, top, 0.32)),
            ],
            phase=0.37,
        )
    sweep(
        m,
        6,
        [
            (-0.66, 0.239, -0.094, 0.11, shade),
            (-0.69, 0.366, -0.121, 0.106, wood * 0.8),
            (-0.825, 0.523, -0.181, 0.065, wood * 0.86),
            (-0.84, 0.545, -0.185, 0, cut),
        ],
    )
    m.finish()


def nuts():
    m = Part("duskwick_coconut_pile", 1440)
    dark, light, shade, eye, fiber, milk = map(rgb, ["8a6644", "a87f55", "5a432d", "422e23", "d5ad76", "fff1e6"])
    # Four on the ground, two on their shoulders, and one rolling away.
    for j, (x, y, z, axis, eyes) in enumerate(
        [
            (-0.168, 0.126, -0.192, (-1, 0.63, -0.8), True),
            (0.119, 0.13, -0.203, (0.72, 0.65, -0.9), False),
            (-0.152, 0.126, 0.082, (-0.22, 0.71, 1), True),
            (0.133, 0.127, 0.074, (0.6, 0.35, 0.7), False),
            (0.274, 0.121, 0.325, (-0.47, 0.7, 1), True),
            (-0.141, 0.367, -0.048, (-0.8, 0.03, 0.82), False),
            (0.136, 0.378, -0.054, (0.37, 0.63, 0.83), True),
        ]
    ):
        col = light if j in (1, 2, 4, 5) else dark
        o = V([x, y, z])
        w = unit(V(axis))
        u, v = basis(w)
        start = len(m.faces)
        rows = []
        for ring in range(8):
            a = (ring / 7 - 0.5) * tau / 2
            row = []
            for i in range(12 if ring not in (0, 7) else 1):
                t = tau * (i + 0.48 * ring) / 12
                p = (u * cos(t) + v * sin(t)) * (0.149 - 0.008 * sin(a)) * cos(a) + w * 0.156 * sin(a)
                c = mix(shade, col, 0.76 + 2.33 * p[1] + 0.12 * cos(5 * t + j))
                if ring == 7:
                    c = mix(c, shade, 0.5)
                row.append(m.vert(o + p, c))
            rows.append(row)
        m.loft(rows)
        project = surface(m, start, o, w)
        if eyes:
            for i in range(3):
                a = tau * i / 3 + j * 1.37
                spot(
                    m,
                    project,
                    (u * cos(a) + v * sin(a)) * 0.034,
                    u * 0.016,
                    v * 0.018,
                    [(1, eye), (0, eye * 0.84)],
                    7,
                )
        for k in range(2):
            a = 0.61 * j + 2.6 * k
            radial = cos(a) * u + sin(a) * v
            across = np.cross(radial, w)
            lines = []
            for t, b in [(-0.05, 0), (0, 0.004), (0.04, 0.003), (0.085, 0)]:
                lines.append(
                    [
                        m.vert(
                            project((radial * (0.108 - t * 0.49) + across * (t * t * 1.6 + s * b)), 0.002),
                            mix(col, fiber, 0.81),
                            0,
                        )
                        for s in ([-1, 1] if b else [0])
                    ]
                )
            m.loft(lines)
    # A tilted half shell with a thick cut edge, hollow inside.
    o = V([-0.009, 0.648, -0.022])
    w = unit(V([-0.38, 1, 0.785]))
    u, v = basis(w)
    rows = []
    for h, r, c in [
        (-0.185, 0, shade),
        (-0.164, 0.086, dark),
        (-0.097, 0.139, light),
        (-0.023, 0.153, dark),
        (0, 0.151, light),
        (0.004, 0.143, milk),
        (0.004, 0.105, milk),
        (-0.009, 0.101, rgb("efc9aa")),
        (-0.067, 0.088, rgb("c68f64")),
        (-0.097, 0.052, rgb("d5a07b")),
        (-0.105, 0, rgb("a86f53")),
    ]:
        rows.append(
            [
                m.vert(o + w * h + (u * cos(i * tau / 15) + v * sin(i * tau / 15)) * r, c)
                for i in range(15 if r else 1)
            ]
        )
    m.loft(rows)
    # Torn palm scrap tucked under the front row.
    for k in range(5):
        p = V([-0.072, 0.012, 0.074])
        q = V([-0.432 + 0.077 * k, 0.029, 0.126 + 0.055 * k])
        side = unit(np.cross(Y, q - p)) * 0.054
        m.loft(
            [
                [m.vert(p, rgb("38624a"), 0)],
                [
                    m.vert(mix(p, q, 0.58) + side * s + Y * 0.006, rgb(c), 0)
                    for s, c in [(-1, "467c54"), (1, "83a850")]
                ],
                [m.vert(q, rgb("b2bd60"), 0)],
            ]
        )
    m.finish()


def pebble(m, center, size, top, side, n=7, ink=0):
    p = V(center)
    x, y, z = size
    rows = [[m.vert(p - Y * y, side, ink)]]
    for h, r in [(-0.04, 1), (0.73, 0.73)]:
        rows.append(
            [
                m.vert(p + V([x * r * cos(i * tau / n), y * h, z * r * sin(i * tau / n)]), mix(side, top, h), ink)
                for i in range(n)
            ]
        )
    m.loft(rows + [[m.vert(p + Y * y, top, ink)]])


def rim():
    m = Part("duskwick_hot_pool_rim", 1920)
    top, side, wet, salt, gold = map(rgb, ["8a7d94", "5d5168", "40384f", "e8d8c0", "d9a04e"])
    # RIM_STONES and SOLID.parts in js/realms/props/duskwick.js.
    pitch = (tau - 0.98 - 0.2) / 11
    for j in range(12):
        a = 0.59 + j * pitch
        f = (sin(j * 12.9898) * 43758.5453) % 1
        g = (f * 7.31) % 1
        r, s = 4.12 + 0.16 * g, 0.46 + 0.2 * f
        h = round(s * (0.62 + 0.25 * g) * 0.95, 3)
        u, v = V([cos(a), 0, -sin(a)]), V([sin(a), 0, cos(a)])
        o = np.round(v * r, 3)
        width = [0.76, 1.02, 0.81, 0.89, 1.05, 0.84, 0.73, 1.03, 0.87, 0.98, 0.79, 0.93][j]
        depth = s * 1.15
        start = len(m.faces)
        rows = [[m.vert(o - 0.31 * Y, wet)]]
        for k, (radius, y, c) in enumerate(
            [
                (0.982, -0.049, wet),
                (1, 0.042, salt),
                (1, 0.104, side),
                (0.93, h * 0.73, side),
                (0.68, h * 0.96, top),
            ]
        ):
            row = []
            for i in range(13):
                t = i * tau / 13 + 0.12 * j
                ripple = 0.025 * sin(3 * t + 1.7 * j) + 0.016 * cos(t - j)
                b = 0.032 * sin(3 * t + j * 0.81) + 0.012 * sin(5 * t + j)

                def cushion(t):
                    return np.sign(t) * abs(t) ** 0.84

                p = (width * u * cushion(cos(t)) + depth * v * cushion(sin(t))) * (radius + b)
                height = y + (ripple if k < 4 else ripple * 0.23)
                tone = mix(side, salt, (0.36 - 0.17 * sin(t)) * (0.67 + 0.38 * sin(t * 3 + j))) if k == 1 else c
                row.append(m.vert(o + p + height * Y, tone * (0.86 + 0.124 * cos(j) + b)))
            rows.append(row)
        m.loft(rows + [[m.vert(o + h * Y, top)]])
        if j in (1, 8):
            project = surface(m, start, o, Y)
            for dx, dz, size in [
                (0.26, -0.12, 0.122),
                (0.17, -0.22, 0.073),
                (0.11, -0.061, 0.059),
                (-0.011, -0.085, 0.029),
            ]:
                spot(
                    m, project, u * dx + v * dz, u * size, v * size * 0.87, [(1, gold), (0, gold * 1.15)], 7, 0.005
                )
        if j < 11:
            b = a + 0.5 * pitch
            d = 4.2 - 0.21 * cos(j * 2)
            size = 0.142 + 0.069 * (0.5 + 0.5 * sin(j * 4))
            pebble(m, (sin(b) * d, -0.028, cos(b) * d), (size * 1.23, 0.93 * size, size), top, side, 6, 1)
    m.finish()


def spherical_mesh(points):
    # Incremental convex hull on the unit sphere. Start with an octahedron.
    # Replacing the visible faces with a fan from the horizon keeps the
    # winding and makes the whole carved stone one continuous ink volume.
    faces = []
    for j in range(4):
        i = (j + 1) % 4
        faces.extend([[j, 4, i], [i, 5, j]])
    for i in range(6, len(points)):
        a, b, c = points[V(faces)].transpose(1, 0, 2)
        visible = (np.cross(b - a, c - a) * (points[i] - a)).sum(1) > 1e-11
        edges = set()
        keep = []
        for flag, face in zip(visible, faces):
            if not flag:
                keep.append(face)
                continue
            for l, r in zip(face, face[1:] + face[:1]):
                if (r, l) in edges:
                    edges.remove((r, l))
                else:
                    edges.add((l, r))
        faces = keep + [[l, r, i] for l, r in sorted(edges)]
    assert len(faces) == 2 * len(points) - 4
    return faces


def brain(m, center, size, j):
    base, side, crest = map(rgb, ["9f5d5b", "cc8a81", "f6d6c8"])
    # Draw in longitude and latitude. Three samples across each cut give
    # it a pink floor and a cream lip. Alternate rocks carry different whorls.
    paths = [
        [
            (-1.08, 0.42),
            (-0.99, 0.6),
            (-0.87, 0.72),
            (-0.72, 0.76),
            (-0.55, 0.72),
            (-0.45, 0.62),
            (-0.46, 0.49),
            (-0.56, 0.4),
            (-0.69, 0.38),
            (-0.765, 0.47),
            (-0.71, 0.555),
        ],
        [
            (-0.89, 0.18),
            (-0.73, 0.13),
            (-0.57, 0.14),
            (-0.42, 0.215),
            (-0.316, 0.36),
            (-0.277, 0.55),
            (-0.185, 0.677),
            (-0.05, 0.708),
            (0.064, 0.643),
            (0.092, 0.526),
            (0.039, 0.421),
            (-0.062, 0.34),
            (-0.124, 0.214),
            (-0.08, 0.10),
            (0.054, 0.056),
            (0.196, 0.102),
            (0.268, 0.235),
            (0.299, 0.41),
            (0.426, 0.501),
            (0.577, 0.472),
            (0.645, 0.37),
            (0.598, 0.27),
            (0.5, 0.243),
        ],
        [
            (-0.73, 1.02),
            (-0.427, 0.994),
            (-0.142, 0.935),
            (0.091, 0.909),
            (0.291, 0.815),
            (0.47, 0.738),
            (0.65, 0.719),
            (0.831, 0.648),
            (0.952, 0.523),
            (0.975, 0.356),
            (0.921, 0.206),
            (0.807, 0.103),
        ],
    ]
    if j:
        paths[0] = [
            (-1, 0.226),
            (-0.867, 0.362),
            (-0.837, 0.55),
            (-0.748, 0.67),
            (-0.602, 0.72),
            (-0.459, 0.645),
            (-0.429, 0.499),
            (-0.517, 0.371),
            (-0.645, 0.313),
        ]
        paths[1] = paths[1][3:]
    samples = [X, Z, -X, -Z, Y, -Y]
    relief = [(1, None)] * 6
    for path in paths:

        def globe(lon, lat):
            a = (lon - 0.19 if j else -0.05 - lon) + 0.069 * sin(4 * lat + j)
            t = lat + 0.085 * cos(3 * lon + j * 2) + 0.067 * j
            return V([sin(a) * cos(t), sin(t), cos(a) * cos(t)])

        curve = [globe(*p) for p in path]
        for k, p in enumerate(curve):
            d = unit(np.cross(p, curve[min(k + 1, len(curve) - 1)] - curve[max(0, k - 1)]))
            s = 0.05 if k in (0, len(curve) - 1) else 0.083
            samples.extend([unit(p - s * d), p, unit(p + s * d)])
            relief.extend([(1.007, crest), (0.977, rgb("af6d64")), (1.007, crest)])
    # Fill only the smooth areas with regular samples.
    for h, n in [(-0.72, 10), (-0.29, 14), (0.105, 16), (0.478, 15), (0.8, 11), (0.949, 7)]:
        for k in range(n):
            t = k * tau / n + h * 0.41
            p = V([sqrt(1 - h * h) * sin(t), h, sqrt(1 - h * h) * cos(t)])
            if min(np.linalg.norm(V(samples) - p, axis=1)) > 0.162:
                samples.append(p)
                relief.append((1, None))
    start = len(m.points)
    for p, (radius, c) in zip(samples, relief):
        x, y, z = p
        ripple = 0.036 * sin(4 * x + j) * cos(3 * z + 2 * y) + 0.02 * sin(5 * y - x + j)
        q = center + size * p * (radius + ripple) + 0.061 * y * X
        if c is None:
            c = mix(base, side, (y + 0.26) * 2.19) if y < 0.32 else mix(side, crest, (y - 0.44) * 1.71)
        m.vert(q, c * (0.69 + ripple))
    m.faces.extend((V(spherical_mesh(V(samples))) + start).tolist())


def heap():
    m = Part("rock_heap_coral", 1800)
    base, side, crest = map(rgb, ["9f5d5b", "cc8a81", "f6d6c8"])
    for j, (x, y, z, sx, sy, sz, turn) in enumerate(
        [
            (-1.28, 0.358, 0.822, 0.926, 1.052, 1.044, -0.38),
            (1.314, 0.214, 0.773, 0.94, 0.78, 1.084, 0.49),
            (-0.937, 0.175, -0.991, 1.126, 0.76, 0.955, 0.54),
            (1.034, 0.373, -0.931, 1.16, 1.241, 1.021, -0.63),
            (0.032, 0.042, 1.706, 0.868, 0.369, 0.585, 0.1),
        ]
    ):
        o = V([x, y, z])
        if j < 2:
            brain(m, o, V([sx, sy, sz]), j)
            continue
        u, v = V([cos(turn), 0, -sin(turn)]), V([sin(turn), 0, cos(turn)])
        n = 18 if j < 4 else 13
        rows = [[m.vert(o - Y * sy, base)]]
        for k, (h, r) in enumerate(
            [(-0.295, 0.952), (-0.008, 1), (0.21, 0.986), (0.49, 0.902), (0.736, 0.707), (0.924, 0.416)]
        ):
            row = []
            for i in range(n):
                t = tau * (i + 0.38 * (k % 2)) / n + 0.2 * j
                wave = 0.022 * sin(3 * t + j) + 0.016 * sin(5 * t + 2 * j)
                p = (
                    o
                    + (sx * u * cos(t) + sz * v * sin(t)) * r * (1 + wave)
                    + Y * sy * (h + wave * 0.75)
                    + X * 0.075 * h
                )
                c = mix(base, side, (h + 0.28) * 1.98) if k < 3 else mix(side, crest, (h - 0.45) * 1.82)
                if j < 4:
                    p += Y * sy * (0.058 * cos(t * 2 + j) + 0.033 * sin(t * 4)) * (1 - abs(h))
                    if k == 2:
                        c = mix(c, base, 0.55)
                    if k == 3:
                        c = mix(c, crest, 0.68)
                row.append(m.vert(p, c * (0.69 + wave)))
            rows.append(row)
        m.loft(rows + [[m.vert(o + Y * sy + X * 0.075, crest)]])
    for j, (x, z, h) in enumerate([(-1.786, 0.161, 1.584), (1.47, 0.081, 1.405), (-0.611, 1.568, 0.818)]):
        s = -1 if x < 0 else 1
        finger(
            m,
            [(x, 0.21, z), (x + 0.019 * s, h * 0.71, z + 0.09), (x - 0.049 * s, h, z + 0.135)],
            0.114 if j < 2 else 0.087,
        )
        finger(m, [(x, h * 0.54, z + 0.07), (x + 0.249 * s, h - 0.127, z + 0.106)], 0.091 if j < 2 else 0.072)
    for x, z, r in [
        (-1.21, 1.802, 0.261),
        (-0.988, 1.799, 0.174),
        (0.743, 1.834, 0.189),
        (0.967, 1.847, 0.246),
        (1.157, 1.88, 0.161),
    ]:
        pebble(m, (x, 0.035, z), (r, 0.69 * r, r * 0.866), rgb("88a540"), rgb("40633c"), 6)
    m.finish()


if __name__ == "__main__":
    shrub()
    fan()
    log()
    nuts()
    rim()
    heap()
    work = Path.home() / "starseed-art/work/coral-shore"
    work.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=work) as folder:
        src = Path(folder) / "shore.json"
        src.write_text(json.dumps(KIT))
        subprocess.run(["node", HERE / "pack.mjs", src, src.with_suffix(".glb")], cwd=HERE.parents[2], check=True)
