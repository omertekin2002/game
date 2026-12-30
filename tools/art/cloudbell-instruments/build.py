"""Procedural Cloudbell kit in local game coordinates, Y up, metres."""

import itertools
import json
import subprocess
import tempfile
from functools import cache
from math import cos, pi, sin, sqrt, tau
from pathlib import Path

import numpy as np
from scipy.spatial import Delaunay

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

    def vert(self, p, color, ink=1, normal=None, glow=0):
        self.points.append([*p, *(normal if normal is not None else X * 0), *color, glow, ink])
        return len(self.points) - 1

    def bridge(self, a, b):
        assert len(a) == len(b) or min(len(a), len(b)) == 1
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
        # A closed dome, including the boundaries of both catchlights.
        if self.name == "luma_eye":
            _, weld = np.unique(np.round(p[:, :3] * 16384), axis=0, return_inverse=True)
            faces = weld[f]
            edges = np.stack([faces, np.roll(faces, 1, axis=1)], axis=-1).reshape(-1, 2)
            _, counts = np.unique(np.sort(edges, axis=1), axis=0, return_counts=True)
            assert (counts == 2).all()
        KIT[self.name] = {"vertices": p.tolist(), "faces": f.tolist()}


gold, honey, wood, cream = map(rgb, ("f2b43e", "ffe27a", "813f40", "fff2ca"))


def angles(n):
    return [tau * j / n for j in range(n)]


def lathe(m, n, profile, o=0 * Y, axis=Y, ref=X, ink=1, glow=0):
    u, v = basis(axis, ref)
    rows = []
    for h, r, col in profile:
        p = o + h * axis
        rows.append(
            [m.vert(p + r * (cos(a) * u + sin(a) * v), col, ink, glow=glow) for a in angles(n if r else 1)]
        )
    m.loft(rows)


def ball(m, center, scale, col, n=12, h=7, ink=1, glow=0, axes=(X, Y, Z), trim=False):
    u, v, w = axes
    x, y, z = scale
    rows = []
    for j in range(h + 1):
        t = pi * (j / h - 0.5)
        if trim:
            if j == 1:
                continue  # the lower curve is buried in the turf
            if j >= 2:
                t = pi * (-0.074 + 0.574 * (j - 2) / (h - 2))
        row = []
        for a in angles(n if j and j < h else 1):
            i, k, l = cos(t) * cos(a), sin(t), cos(t) * sin(a)
            p = center + x * i * u + y * k * v + z * l * w
            normal = i * u / x + k * v / y + l * w / z
            c = col * (0.77 + 0.23 * k) if k < 0 else mix(col, cream, 0.12 * k)
            row.append(m.vert(p, c, ink, normal, glow))
        rows.append(row)
    m.loft(rows)


def petal(hue, tip, name):
    m = Part("bell_petal_" + name, 256)
    rows = []
    # Each cross section is an oval bent up along the margins. The
    # underside stays saturated, even at the palest end of the petal.
    for z, w, h in [
        (0, 0, 0),
        (0.15, 0.096, 0.052),
        (0.32, 0.149, 0.076),
        (0.49, 0.206, 0.09),
        (0.68, 0.263, 0.099),
        (0.85, 0.301, 0.105),
        (0.99, 0.305, 0.098),
        (1.11, 0.259, 0.086),
        (1.195, 0.192, 0.066),
        (1.247, 0.123, 0.045),
        (1.272, 0.079, 0.025),
        (1.281, 0, 0),
    ]:
        t = z / 1.281
        row = []
        for a in angles(12 if w else 1):
            u, v = cos(a), -sin(a)
            y = 0.05 + 0.04 * t + 0.247 * t**3 + w * 0.255 * u * u + h * v
            c = mix(rgb(hue), rgb(tip), t**7)
            c = mix(c, cream, max(0, (t - 0.975) * 12))
            c *= 0.73 + 0.27 * t + 0.095 * v
            c *= mix(
                {"peach": V([1.0, 0.72, 0.76]), "mint": V([0.52, 0.9, 0.94]), "iris": V([0.77, 0.69, 1.0])}[name],
                V([1.0, 1.0, 1.0]),
                t**5,
            )
            c = mix(c, rgb(tip), 0.065 * (1 - abs(u)) ** 3)
            row.append(m.vert(V([u * w, y, z]), np.minimum(c, 1), glow=0.16))
        rows.append(row)
    m.loft(rows)
    m.finish()


def calyx():
    m = Part("bell_calyx", 1440)
    jade = rgb("13777a")
    # Rolled gold edges on the two sides of an inset enamel ribbon.
    lathe(
        m,
        26,
        [
            (0, 0, cream),
            (0, 1.06, cream * 0.75),
            (0.054, 1.111, cream),
            (0.114, 1.113, cream),
            (0.133, 1.127, gold),
            (0.175, 1.106, honey),
            (0.182, 1.052, gold * 0.6),
            (0.193, 1.05, jade),
            (0.333, 1.018, jade),
            (0.345, 1.032, gold),
            (0.395, 1.007, honey),
            (0.405, 0.932, jade * 0.67),
            (0.51, 0.674, rgb("417f39")),
            (0.548, 0, jade),
        ],
        ink=1,
    )
    for j, a in enumerate(angles(9)):
        radial = X * sin(a) + Z * cos(a)
        side = X * cos(a) - Z * sin(a)
        rows = []
        ridge = []
        for r, w, h, y in [
            (0.365, 0, 0, 0.452),
            (0.624, 0.182, 0.067, 0.522),
            (0.97, 0.288, 0.066, 0.491),
            (1.19, 0.34, 0.059, 0.484),
            (1.38, 0.277, 0.051, 0.51),
            (1.54, 0.169, 0.032, 0.556),
            (1.67, 0, 0, 0.629),
        ]:
            row = []
            col = mix(rgb("418739"), rgb("91bf4c"), (r - 0.65) / 1.1)
            for b in angles(8 if w else 1):
                u, v = cos(b), -sin(b)
                p = radial * r + side * (w * u) + Y * (y + h * v - 0.115 * w * u * u)
                row.append(m.vert(p, col * (0.84 + 0.16 * v), glow=0.11))
            rows.append(row)
            if w:
                # A leaf's vein uses the same stations and slopes as its surface.
                ridge.append(
                    [
                        m.vert(radial * r + side * k * w + Y * (y + h + 0.002), rgb("d5e77b"), 0, Y, 0.22)
                        for k in [-0.055, 0.055]
                    ]
                )
        m.loft(rows)
        m.loft(ridge)
    m.finish()
    m = Part("bell_stamens", 1200)
    pollen = rgb("ffc93f")
    lathe(
        m,
        24,
        [
            (0.39, 0, wood),
            (0.475, 0.37, gold),
            (0.588, 0.39, gold),
            (0.686, 0.31, pollen),
            (0.724, 0.249, honey),
            (0.795, 0, pollen),
        ],
        ink=0,
        glow=0.27,
    )
    for j, a in enumerate(angles(10)):
        d = X * sin(a) + Z * cos(a)
        p = 0.292 * d + Y * (0.861 + 0.033 * cos(5 * a))
        lathe(m, 6, [(-0.244, 0.031, gold), (-0.031, 0.023, honey)], p, unit(Y + 0.19 * d), ink=0, glow=0.33)
        ball(m, p, (0.07, 0.078, 0.07), pollen, 8, 5, 0, 0.43)
    ball(m, 0.811 * Y, (0.165, 0.145, 0.165), honey, 12, 6, 0, 0.41)
    m.finish()


def eye():
    m = Part("luma_eye", 1120)
    navy, ink, teal, light = map(rgb, ("151637", "201831", "2986a2", "56e9db"))

    def ring(r, h, y=0, n=44, x=0):
        return [(x + r * cos(a), y + h * sin(a)) for a in angles(n)]

    def put(p, c, g=0):
        x, y = p
        w = sqrt(max(0, 1 - (x / 0.74) ** 2 - (y / 0.807) ** 2))
        return m.vert(V([x, y, 0.36 * w]), c, 0, V([x / 0.74**2, y / 0.807**2, w / 0.36]), g)

    # All boundaries, including the two glints, are cuts in one dome.
    # The glints use the exact same boundary positions as their holes.
    pupil = ring(0.577, 0.595, 0.071)
    pts = pupil.copy()
    holes = [(-0.182, 0.276, 0.204, 26, "fffef3"), (0.238, -0.273, 0.099, 18, "c9ffff")]
    for x, y, r, n, col in holes:
        edge = ring(r, r, y, n, x)
        pts.extend(edge)
        m.bridge([put((x, y), rgb(col), 0.84)], [put(p, rgb(col), 0.84) for p in edge])
    for j in range(-4, 5):
        for i in range(-4, 5):
            a, b = 0.117 * (i + 0.5 * (j % 2)), 0.122 * j + 0.056
            if (a / 0.54) ** 2 + ((b - 0.056) / 0.56) ** 2 < 1 and all(
                np.hypot(x - a, y - b) > r + 0.03 for x, y, r, n, c in holes
            ):
                pts.append((a, b))
    ids = [put(p, navy) for p in pts]
    for tri in Delaunay(pts).simplices:
        a, b = V(pts)[tri].mean(0)
        if all(np.hypot(x - a, y - b) > r for x, y, r, n, c in holes):
            m.faces.append([ids[i] for i in tri])
    iris = ring(0.67, 0.707, -0.018)
    crescent = ring(0.646, 0.661, 0.023)

    def band(inner, outer, col, g=0):
        m.bridge(*[[put(p, col(*p), g) for p in ring] for ring in (inner, outer)])

    band(pupil, crescent, lambda x, y: mix(rgb("235782"), teal, 0.65 - y), 0.29)
    band(crescent, iris, lambda x, y: mix(teal, light, -y * 1.66 - 0.14), 0.4)
    rim = ring(0.739, 0.805)
    band(iris, ring(0.718, 0.777), lambda x, y: ink)
    band(ring(0.718, 0.777), rim, lambda x, y: ink)
    m.loft(
        [
            [put(p, ink) for p in rim],
            [m.vert([x, y, -0.094], ink, 0, [x, y, -0.4]) for x, y in ring(0.707, 0.773)],
            [m.vert([0, 0, -0.24], ink, 0, -Z)],
        ]
    )
    m.finish()


def cheeks():
    m = Part("luma_blush", 850)
    # Local patch of cetacean.js's cubic hull. Same control stations,
    # unanimated this far forward. Tuck the edge under the skin.
    sections = V(
        [[6.88, 2.09, 1.79, -0.28], [6.19, 2.84, 2.46, -0.09], [5.08, 3.43, 2.96, 0], [3.36, 3.84, 3.28, 0.04]]
    )

    def skin(k, v, pad):
        a, b, c, d = sections
        t = k - 3
        z, w, h, y = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
        return V([(w + pad) * sin(pi * v), y + (h + pad) * cos(pi * v), z])

    rows = []
    for r, pad, col in [
        (0, 0.049, "ff8588"),
        (0.57, 0.045, "ff8588"),
        (0.87, 0.032, "fa9093"),
        (0.98, 0.013, "e39da8"),
        (1.04, -0.032, "e2ada7"),
    ]:
        rows.append(
            [
                m.vert(
                    skin(3.602 + 0.348 * r * cos(a), 0.495 - 0.024 * r * sin(a) - 0.004 * r * cos(a), pad),
                    rgb(col),
                    0,
                    glow=0.36,
                )
                for a in angles(20 if r else 1)
            ]
        )
    m.loft(rows)
    for j in range(3):
        ball(
            m,
            skin(3.602 + 0.173 * (j - 1), 0.493 - 0.002 * (j - 1), 0.045),
            (0.042, 0.048, 0.048),
            rgb("fff6c7"),
            9,
            5,
            0,
            0.88,
        )
    # Mirror in body coordinates at build time, reversing winding once.
    count = len(m.points)
    m.points += [[-x, y, z, -nx, ny, nz, *rest] for x, y, z, nx, ny, nz, *rest in m.points]
    m.faces += [[a + count, c + count, b + count] for a, b, c in m.faces]
    m.finish()


def garden():
    m = Part("grove", 2500)
    lathe(
        m,
        24,
        [
            (-0.57, 0, wood),
            (-0.55, 2.95, rgb("24644e")),
            (-0.364, 3.03, rgb("318059")),
            (-0.18, 2.86, rgb("429353")),
            (0.13, 1.3, rgb("499451")),
            (0.18, 0, rgb("55a052")),
        ],
    )
    for j, a in enumerate(angles(14)):
        radial = sin(a) * X + cos(a) * Z
        side = cos(a) * X - sin(a) * Z
        p = radial * (2.54 + 0.103 * sin(3 * a)) - 0.276 * Y
        col = rgb(["8aba41", "bed04a", "55a455", "388e5e", "90b836"][j % 5])
        h = 0.43 + 0.088 * sin(j * 2.33)
        ball(m, p, (0.741 + 0.13 * cos(j * 2), h, 0.504), col, 11, 5, 1, 0.06, (side, Y, radial), trim=True)
        if j % 2 == 0:
            ball(m, p + Y * (h - 0.025), (0.113, 0.127, 0.113), honey if j % 4 else rgb("fc654d"), 6, 3, 0, 0.29)
    # Sample a smooth union of four lobes along rays from inside the puff.
    for j, (x, z, s) in enumerate(
        [(-1.71, 0.75, 1.26), (0.64, 1.92, 0.81), (-1.39, -1.84, 1.3), (1.44, -1.81, 0.73)]
    ):
        origin = x * X + z * Z
        lathe(
            m,
            8,
            [
                (-0.23, 0, wood),
                (-0.15, 0.139 * s, wood),
                (0.68 * s, 0.104 * s, rgb("a95939")),
                (1.32 * s, 0, wood),
            ],
            origin,
        )
        center = origin + 1.57 * s * Y
        directions = []
        for k in range(10):
            b = pi * (k / 9 - 0.5)
            directions.append(
                [V([cos(b) * cos(a), sin(b), cos(b) * sin(a)]) for a in angles(16 if 0 < k < 9 else 1)]
            )
        rays = V(list(itertools.chain.from_iterable(directions)))
        lobes = V(
            [[0.025, 0.426, 0.015]]
            + [[0.49 * sin(a + j), -0.196 + 0.068 * sin(a), 0.49 * cos(a + j)] for a in angles(3)]
        )
        lo, hi = np.zeros(len(rays)), np.full(len(rays), 1.25)
        for _ in range(15):
            radius = (lo + hi) / 2
            delta = (radius[:, None] * rays)[:, None] - lobes
            w = np.exp(-24 * (np.linalg.norm(delta, axis=2) - [0.567, 0.554, 0.529, 0.507]))
            inside = w.sum(1) > 1
            lo[inside] = radius[inside]
            hi[~inside] = radius[~inside]
        weight = w / w.sum(1)[:, None]
        normals = (weight[:, :, None] * delta / np.linalg.norm(delta, axis=2)[:, :, None]).sum(1)
        stops = (
            ["ffb281", "ff8362", "f05b6c", "ff9267"] if j in (0, 3) else ["efb4fc", "b579da", "a768cb", "dc8ae6"]
        )
        colors = weight @ V(list(map(rgb, stops)))
        ids = iter(
            m.vert(center + s * r * u, c * (0.86 + 0.14 * u[1]), 1, n, 0.212)
            for r, u, c, n in zip(radius, rays, colors, normals)
        )
        m.loft([[next(ids) for _ in row] for row in directions])
    m.finish()
    m = Part("mill_body", 600)
    sea = rgb("137987")
    lathe(
        m,
        20,
        [
            (-0.17, 0, wood),
            (-0.14, 0.726, wood),
            (0.11, 0.702, cream),
            (1.40, 0.532, cream * 0.71),
            (1.402, 0.729, wood),
            (1.44, 0.788, gold),
            (1.492, 0.8, honey),
            (1.537, 0.78, gold),
            (1.55, 0.77, sea * 0.61),
            (1.612, 0.75, sea),
            (1.787, 0.575, sea),
            (2.06, 0.406, sea),
            (2.51, 0.198, rgb("21928c")),
            (2.65, 0.115, sea),
            (2.713, 0, sea),
        ],
    )
    lathe(m, 12, [(0.39, 0.135, wood), (0.79, 0.117, wood), (0.84, 0, gold)], 1.59 * Y, Z, ink=0)
    m.finish()


def star(m, y, z, r, depth):
    for d in (1, -1):
        rows = []
        for t, s, c in [(0, 0, wood), (0.06, 1, gold), (0.78, 1, gold), (1, 0.91, honey), (1, 0, cream)]:
            row = []
            for j, a in enumerate(angles(10 if s else 1)):
                p = Y * y + d * Z * (z + t * depth) + s * r * (0.5 if j % 2 else 1) * (sin(a) * X * d + cos(a) * Y)
                row.append(m.vert(p, c, 0, glow=0.52))
            rows.append(row)
        m.loft(rows)


def harp():
    m = Part("harp_bow", 5600)
    # The cradle is broad at its feet, then curves up around the sockets.
    # A flat central cheek seats a shallow star on each face.
    rows = []
    for x in [-0.791, -0.763, -0.681, -0.55, -0.387, -0.268, 0, 0.268, 0.387, 0.55, 0.681, 0.763, 0.791]:
        k = abs(x)
        low = 1.175 + 0.303 * (k / 0.791) ** 3
        high = 1.648 + 0.14 * k * k
        radius = 0.258 * (1 - 0.24 * (k / 0.791) ** 2)
        if k > 0.68:
            q = sqrt(max(0, 1 - ((k - 0.68) / 0.111) ** 2))
            radius *= q
            low, high = mix(1.609, low, q), mix(1.609, high, q)
        row = []
        for h, z, col in (
            [(0.5, 0, wood)]
            if k == 0.791
            else [
                (0, 0, wood * 0.73),
                (0.045, 0.72, wood),
                (0.175, 1, wood),
                (0.78, 1, rgb("af5040")),
                (0.89, 0.95, wood),
                (0.935, 0.93, gold),
                (0.982, 0.82, honey),
                (1, 0, wood),
                (0.982, -0.82, honey),
                (0.935, -0.93, gold),
                (0.89, -0.95, wood),
                (0.78, -1, rgb("af5040")),
                (0.175, -1, wood),
                (0.045, -0.72, wood),
            ]
        ):
            row.append(m.vert([x, mix(low, high, h), radius * z], col, glow=0.065))
        rows.append(row)
    m.loft(rows)
    star(m, 1.428, 0.181, 0.223, 0.101)
    star(m, 3.174, 0.0, 0.221, 0.149)

    # Gold scroll in the xy plane. The final arc rolls around a complete
    # turquoise bead. Duplicate the two edges of the chased stripe.
    path = [
        (0.51, 1.497, 0.146),
        (0.646, 1.62, 0.15),
        (0.759, 1.768, 0.151),
        (0.855, 1.945, 0.151),
        (0.915, 2.128, 0.147),
        (0.925, 2.261, 0.143),
        (0.911, 2.406, 0.135),
        (0.881, 2.568, 0.129),
        (0.872, 2.698, 0.127),
        (0.878, 2.825, 0.125),
        (0.9, 2.96, 0.125),
        (0.917, 3.057, 0.125),
    ]
    for i in range(19):
        a = pi - i * pi * 1.515 / 18
        r = 0.287 - 0.084 * i / 18
        path.append((1.208 + r * cos(a), 3.163 + r * sin(a), 0.124 - 0.06 * (i / 18) ** 2))
    for d in (1, -1):
        centers = [V([x * d, y, 0]) for x, y, r in path]
        rows = []
        stripe = []
        for i, (p, (_, _, r)) in enumerate(zip(centers, path)):
            axis = unit(centers[min(i + 1, len(path) - 1)] - centers[max(0, i - 1)])
            u = np.cross(axis, Z)
            row = []
            edging = []
            for j, a in enumerate([0, 0.58, 1.1, 1.41, 1.73, 2.04, 2.56, pi, 3.91, 4.71, 5.49]):
                n = u * cos(a) + Z * sin(a)
                pt = p + n * r
                c = mix(gold, rgb("ca7524"), max(0, -d * cos(a) * 0.5))
                row.append(m.vert(pt, c, 1, n, 0.215))
                if j in (3, 4):
                    edging.append(m.vert(pt, honey, 1, n, 0.387))
            rows.append(row)
            stripe.append(edging)
        for i, (a, b) in enumerate(itertools.pairwise(rows)):
            for j in range(len(a)):
                if j == 3:
                    m.bridge(stripe[i], stripe[i + 1])
                else:
                    m.bridge([a[j], a[(j + 1) % len(a)]], [b[j], b[(j + 1) % len(b)]])
        m.bridge([m.vert(centers[0], wood)], rows[0])
        m.bridge(rows[-1], [m.vert(centers[-1], gold)])
        ball(m, V([1.208 * d, 3.153, 0]), (0.165, 0.166, 0.169), rgb("4edbdb"), 16, 8, 0, 0.37)
        # Plumage fans out from behind the jewel socket.
        for i in range(3):
            a = 0.98 - 0.266 * i
            axis = X * d * cos(a) + Y * sin(a)
            u = X * sin(a) - Y * d * cos(a)
            p = 0.928 * d * X + (2.282 - 0.098 * i) * Y - 0.04 * Z
            c = [cream, honey, cream][i]
            rows = []
            for t, r in [
                (-0.08, 0),
                (0.18, 0.08),
                (0.45, 0.115),
                (0.69, 0.106),
                (0.878, 0.067),
                (0.966, 0.036),
                (1, 0),
            ]:
                row = []
                for b in angles(8 if r else 1):
                    pos = (
                        p
                        + axis * t * (0.759 - 0.056 * i)
                        + u * (r * cos(b) + 0.084 * d * t * (1 - t))
                        + Z * (0.752 * r * sin(b))
                    )
                    row.append(m.vert(pos, mix(c * 0.72, c, t + 0.22), glow=0.28))
                rows.append(row)
            m.loft(rows)
        socket = V([0.91 * d, 2.114, 0.087])
        lathe(
            m,
            18,
            [
                (-0.052, 0, wood),
                (0.018, 0.164, gold),
                (0.067, 0.167, honey),
                (0.088, 0.13, gold),
                (0.089, 0, wood),
            ],
            socket,
            Z,
            ink=0,
            glow=0.22,
        )
        ball(m, socket + 0.081 * Z, (0.123, 0.129, 0.089), rgb("f54146"), 16, 7, 0, 0.26)
    rows = []
    for x in np.linspace(-0.92, 0.92, 15):
        rows.append(
            [
                m.vert([x, 3.04 - 0.33 * x * x + 0.081 * cos(a), -0.082 * sin(a)], rgb("ad5032"), 0)
                for a in angles(8)
            ]
        )
    m.loft(rows)
    for i in range(-3, 4):
        x = i * 0.214
        lathe(
            m,
            10,
            [(-0.027, 0.049, gold), (0.087, 0.063, gold), (0.126, 0.05, honey), (0.136, 0, cream)],
            V([x, 3.04 - 0.33 * x * x, 0]),
            Z,
            ink=0,
            glow=0.3,
        )
    m.finish()


if __name__ == "__main__":
    for params in [("ff9c7c", "ffd9b8", "peach"), ("8f78e8", "d9ccff", "iris"), ("5fcaa8", "d4f7e4", "mint")]:
        petal(*params)
    calyx()
    eye()
    cheeks()
    garden()
    harp()
    work = Path.home() / "starseed-art/work/cloudbell-instruments"
    work.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=work) as folder:
        src = Path(folder) / "play.json"
        src.write_text(json.dumps(KIT))
        subprocess.run(["node", HERE / "pack.mjs", src, src.with_suffix(".glb")], cwd=HERE.parents[2], check=True)
