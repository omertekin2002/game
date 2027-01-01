"""Draw the living wood of the Great Tree. Coordinates are metres, Y up."""

import json
import subprocess
import tempfile
from math import cos, sin, pi, tau
from pathlib import Path

import numpy as np

X, Y, Z = np.eye(3)
V = np.array
meshes = {}


def unit(v):
    return v / np.linalg.norm(v)


def colour(rgb):
    if not isinstance(rgb, str):
        return rgb
    a = np.frombuffer(bytes.fromhex(rgb), np.uint8) / 255.0
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def mix(a, b, t):
    return colour(a) * (1 - t) + colour(b) * t


def sat(t):
    return max(0, min(1, t))


class Mesh:
    def __init__(self, name, limit):
        meshes[name] = self
        self.limit = limit
        self.points, self.normals, self.colours = [], [], []
        self.ink, self.glow, self.triangles = [], [], []

    def v(self, p, n, c, ink=0, glow=0):
        self.points.append(V(p))
        self.normals.append(unit(V(n)))
        self.colours.append(colour(c))
        self.ink.append(ink)
        self.glow.append(glow)
        return len(self.points) - 1

    def tri(self, a, b, c):
        p, q, r = [self.points[i] for i in (a, b, c)]
        n = np.cross(q - p, r - p)
        assert np.linalg.norm(n) > 1e-10
        assert self.ink[a] == self.ink[b] == self.ink[c]
        if n @ (self.normals[a] + self.normals[b] + self.normals[c]) < 0:
            b, c = c, b
        self.triangles.append([a, b, c])

    def join(self, a, b, loop=True):
        for i in range(0 if loop else 1, len(a)):
            self.tri(a[i - 1], a[i], b[i])
            self.tri(a[i - 1], b[i], b[i - 1])

    def fan(self, ring, k):
        for i, a in enumerate(ring):
            self.tri(ring[i - 1], a, k)

    def data(self):
        return {k: np.asarray(v).tolist() for k, v in vars(self).items() if k != "limit"}


def spline(controls, steps):
    p = V(controls)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    for t in np.linspace(0, len(p) - 3, steps + 1):
        j = min(int(t), len(p) - 4)
        a, b, c, d = p[j : j + 4]
        f = t - j
        yield b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))


def root(
    m,
    controls,
    steps,
    sides,
    front=Y,
    twist=0.85,
    start=-0.45,
    ink=1,
    fade=None,
    tip=False,
    sun=1.0,
    ridges=4,
):
    """A swelling spline with broad turning flutes. Carry the grain with each ring."""
    path = V(list(spline(controls, steps)))
    frames = []
    for i, (x, y, z, radius) in enumerate(path):
        t = i / steps
        center = V([x, y, z])
        delta = path[min(steps, i + 1)] - path[max(0, i - 1)]
        axis = unit(delta[:3])
        right = unit(np.cross(axis, front))
        forward = np.cross(right, axis)
        row = []
        for j in range(sides):
            phase = j * tau / sides
            a = phase + start + twist * t
            ray = forward * cos(a) + right * sin(a)
            w = phase * ridges + 0.22 * sin(phase * 2 + t * 4)
            ridge = 0.5 - 0.5 * cos(w)
            r = radius * (0.939 + 0.115 * ridge + 0.02 * sin(phase * 2 + t * 3))
            p = center + r * ray
            n = unit(
                ray
                + 0.163 * sin(w) * (forward * sin(a) - right * cos(a))
                - axis * delta[3] / np.linalg.norm(delta[:3])
            )
            bark = mix("5e3c28", "8a5a3c", sat(ridge * 2))
            bark = mix(bark, "c28c59", sat(ridge * 2 - 1))
            bark = mix(bark, "6f4a52", sat(-n[1] * 0.78)) * sun * (1 + 0.16 * n[1])
            k = sat(fade(p[1])) if fade else 0
            if fade and y == 0:
                p[1] = 0
            row.append(m.v(p, n, mix(bark, "2a2018", k**0.65), ink, 0.6 * k))
        if i:
            m.join(frames[-1], row)
        frames.append(row)
    if ink:
        m.fan(frames[0], m.v(path[0, :3], -unit(path[1, :3] - path[0, :3]), "6f4a52", ink))
    if ink or tip:
        m.fan(row, m.v(center + axis * radius * 0.52, axis, "996749", ink))
    return frames


def pad(m, center, axes, top, base, segments=10, rings=4, tilt=0, ink=0):
    """A pillow with a shaded seam and a sunlit crown."""

    def at(x, y, z):
        return V([x * cos(tilt) - y * sin(tilt), y * cos(tilt) + x * sin(tilt), z])

    def point(d):
        return m.v(
            center + at(*(axes * d)), at(*(d / axes)), mix(base, top, sat(0.45 + d[1] * 0.73)), ink
        )

    bottom = point(-Y)
    for j in range(1, rings):
        a = j * pi / rings
        row = [
            point(V([sin(a) * cos(b * tau / segments), -cos(a), sin(a) * sin(b * tau / segments)]))
            for b in range(segments)
        ]
        if j == 1:
            m.fan(row, bottom)
        else:
            m.join(last, row)
        last = row
    m.fan(row, point(Y))


def heart():
    m = Mesh("int_heartwood", 3000)
    strands = []
    for s in (-1, 1):
        path = [
            (-0.17, -0.16, 0.105 * s, 0.17),
            (-0.145, 0.08, 0.15 * s, 0.202),
            (0.01, 0.315, 0.16 * s, 0.192),
            (0.32, 0.605, 0.115 * s, 0.196),
            (0.61, 0.94, 0.054 * s, 0.195),
            (0.778, 1.30, 0.005, 0.195),
            (0.789, 1.645, -0.02, 0.19),
            (0.66, 1.898, -0.007, 0.18),
            (0.443, 1.986, 0.015, 0.161),
            (0.235, 1.88, 0.052, 0.144),
            (0.105, 1.64, 0.094, 0.131),
            (0.06, 1.48, 0.091, 0.122),
            (0.031, 1.285, 0.084, 0.087),
        ]
        strands.append(
            root(
                m,
                [(s * x, y, z, r) for x, y, z, r in path],
                29,
                16,
                Z,
                twist=0.88 * s,
                start=-0.40 * s,
                ridges=4,
            )
        )
    # The grain of the foot forks behind the knot. Each side rejoins a lobe.
    for s in (-1, 1):
        root(
            m,
            [
                (s * 0.095, 0.353, 0.035, 0.087),
                (s * 0.122, 0.562, 0.065, 0.141),
                (s * 0.11, 0.86, 0.085, 0.134),
                (s * 0.127, 1.107, 0.096, 0.149),
                (s * 0.109, 1.377, 0.08, 0.117),
                (s * 0.082, 1.601, 0.09, 0.088),
            ],
            10,
            10,
            Z,
            twist=0.77 * s,
        )
    return m, strands


def whorl(m, center, profile, seg, u=X, n=Z):
    """Turn a convex, bevelled surround from the back to the carved face."""
    for i, (r, h, c) in enumerate(profile):
        dr, dh = V(profile[min(len(profile) - 1, i + 1)][:2]) - V(profile[max(0, i - 1)][:2])
        row = []
        for j in range(seg):
            w = j * tau / seg
            v = u * cos(w) + Y * sin(w)
            row.append(m.v(center + r * v + h * n, v * dh - dr * n, c))
        if i:
            m.join(last, row)
        elif n is Z:
            m.fan(row, m.v(center + h * n, -n, c))
        last = row
    m.fan(last, m.v(center + h * n, n, c))


def spiral(m, center, radius, width, count, stone=False):
    u, n = (Z, -X) if stone else (X, Z)
    # Constant pitch, three revolutions from the seed out. Use the tangent,
    # not the radius, to offset the stroke in the tight innermost turn.
    pitch = (radius - 0.011) / (3 * tau)
    for i in range(count + 1):
        a = i * 3 * tau / count
        r = 0.011 + pitch * a
        x = 0.62 - a
        d = u * cos(x) + Y * sin(x)
        e = u * sin(x) - Y * cos(x)
        p = center + r * d
        tangent = unit(d * pitch + e * r)
        side = np.cross(n, tangent)
        row = []
        for j in (-1, 1) if stone else (-1, 0, 1):
            c = (["512f20", "563524", "835734"] if stone else ["de7314", "ffca62", "e07b1a"])[j + 1]
            h = 0.0015 if j else (0.002 if stone else 0.008)
            row.append(m.v(p + j * side * width + n * h, n + 0.3 * j * side, c, 0, 0 if stone else 0.95))
        if i:
            m.join(last, row, False)
        if i in (0, count):
            hub = m.v(p + n * 0.0015, n, "60361b") if stone else row[1]
            prev = row[0]
            for b in range(1, 9):
                along = tangent * (1 if i else -1)
                ray = -side * cos(b * pi / 8) + along * sin(b * pi / 8)
                k = (
                    row[-1]
                    if b == 8
                    else m.v(
                        p + width * ray + 0.0015 * n,
                        n,
                        "70482a" if stone else "ffb84a",
                        0,
                        0 if stone else 0.82,
                    )
                )
                m.tri(hub, prev, k)
                prev = k
        last = row


def veins(m, frames):
    pulse = Mesh("int_heartwood_veins", 600)
    for strand in frames:
        for j, first, end, scale in [(0, 5, 27, 0.021), (4, 9, 16, 0.012)]:
            for i in range(first, end + 1):
                row = strand[i]
                a = row[j]
                p, n = m.points[a], m.normals[a]
                weight = sat(min(i - first, end - i) / 3)
                band = []
                for k in [-1, 0, 1]:
                    v = unit(m.points[row[j + (k or 1)]] - p)
                    c = mix("904619", "dc7219" if k else "ffcd68", weight)
                    band.append(
                        pulse.v(
                            p
                            + abs(k) * v * scale * (0.15 + 0.85 * weight)
                            + n * (0.001 if k else 0.008),
                            n,
                            c,
                            0,
                            weight * (0.56 if k else 1),
                        )
                    )
                if i > first:
                    pulse.join(last, band, False)
                last = band
    center = V([0, 1.15, 0])
    # Swollen rim with a teardrop of grain running toward the crossing.
    start = len(m.points)
    whorl(
        m,
        center,
        [
            (0.118, -0.03, "79482c"),
            (0.258, 0.062, "815036"),
            (0.296, 0.149, "a1643d"),
            (0.287, 0.216, "b17a4e"),
            (0.255, 0.254, "794326"),
            (0.24, 0.256, "764328"),
        ],
        21,
    )
    for p in m.points[start:]:
        u = sat((0.255 - p[2]) / 0.14)
        p[1] += u * (0.105 * p[1] - 0.123) + 0.183 * u * (p[1] - 1.15)
        p[0] *= 1 - 0.16 * u
    spiral(pulse, center + Z * 0.256, 0.223, 0.015, 88)
    for s in (-1, 1):
        for x, y, z, w, h, d, tilt in [
            (0.578, 2.061, 0.024, 0.208, 0.081, 0.165, -0.32),
            (0.687, 1.999, 0.079, 0.134, 0.092, 0.114, -0.53),
            (0.501, 2.071, 0.108, 0.139, 0.063, 0.088, -0.16),
            (0.62, 1.982, 0.143, 0.082, 0.069, 0.062, -0.37),
        ]:
            pad(m, V([s * x, y, z]), V([w, h, d]), "a7bf63", "516633", 8, 4, tilt * s)


def spiral_root():
    m = Mesh("spiral_root", 900)
    root(
        m,
        [
            (0, 0.01, 0, 0.24),
            (0.41, 0.126, -0.31, 0.213),
            (1.5, 0.046, -0.95, 0.191),
            (2.7, 0.061, -1.535, 0.178),
            (3.6, -0.207, -2, 0.168),
            (5.4, -0.251, -2.7, 0.173),
            (7.4, -0.198, -3.6, 0.155),
            (8.5, -0.035, -3.98, 0.154),
            (9.13, 0.244, -4, 0.14),
        ],
        13,
        9,
    )
    center = V([8.974, 0.24, -4])
    # Half-buried mouth with a round rolled edge, darkening into its throat.
    whorl(
        m,
        center,
        [
            (0.54, -0.13, "614131"),
            (0.607, -0.012, "926446"),
            (0.576, 0.078, "ba8655"),
            (0.489, 0.102, "885534"),
            (0.426, 0.055, "42291c"),
            (0.388, 0.006, "35231a"),
        ],
        18,
        Z,
        -X,
    )
    center = V([8.99, 1.32, -4])
    whorl(
        m,
        center,
        [(0.418, -0.052, "785039"), (0.433, 0.049, "c79761"), (0.399, 0.081, "b68e68")],
        22,
        Z,
        -X,
    )
    spiral(m, center - 0.081 * X, 0.323, 0.022, 78, True)
    for s in (-1, 1):
        root(
            m,
            [
                (9.059, 0.701, -4 + s * 0.152, 0.066),
                (8.959, 0.94, -4 + s * 0.30, 0.084),
                (8.933, 1.18, -4 + s * 0.418, 0.072),
                (8.939, 1.431, -4 + s * 0.445, 0.071),
                (8.954, 1.665, -4 + s * 0.303, 0.053),
                (9.048, 1.805, -4 + s * 0.122, 0.033),
            ],
            7,
            6,
            -X,
            twist=s * 0.7,
            ink=0,
            ridges=3,
        )


def spark():
    m = Mesh("spark_root", 600)
    root(
        m,
        [
            (0.8, 4, 1.4, 0.12),
            (0.7, 3.2, 1.28, 0.155),
            (0.42, 2.6, 1.02, 0.146),
            (0.02, 2.1, 0.86, 0.14),
            (-0.22, 1.66, 0.7, 0.125),
            (-0.12, 1.3, 0.46, 0.096),
            (0, 1.077, 0.194, 0.067),
            (0.01, 0.979, 0.14, 0.038),
        ],
        24,
        12,
        -Z,
        1.48,
        ink=0,
        fade=lambda y: (y - 2.2) / 1.5,
        tip=True,
    )


def sprout(m, base, span, size):
    # Folded pairs of leaves with a pale midrib.
    for j, s in enumerate([-1, 1]):
        axis = (s * span + Y * (0.33 + 0.43 * j)) * size * (1 - 0.25 * j)
        if base[1] > 0:
            axis[1] = 0.079 - 0.009 * j
        width = np.cross(span, Y) * size * 0.31
        n = unit(np.cross(width, axis)) * -s
        a = m.v(base, n, "506035")
        b = m.v(base + axis, n, "cfdd73")
        row = [
            m.v(
                base + axis * 0.48 + Y * 0.015 + width * k + (1 - abs(k)) * Y * size * 0.18,
                n + k * unit(width) * 0.6,
                "bbd752" if not k else "72943e",
            )
            for k in (-1, 0, 1)
        ]
        for i in (0, 1):
            for end in (a, b):
                m.tri(row[i], row[i + 1], end)
                tri = m.triangles[-1]
                # The leaf has a shaded underside.
                m.triangles.append(
                    [m.v(m.points[v], -m.normals[v], m.colours[v] * 0.81) for v in tri[::-1]]
                )


def floor():
    m = Mesh("int_floor_roots", 700)
    for path in [
        [
            (-0.933, -0.137, -0.63, 0.09),
            (-0.66, 0.021, -0.46, 0.123),
            (-0.23, 0.052, -0.46, 0.124),
            (0.36, 0.027, -0.61, 0.109),
            (0.78, 0.02, -0.45, 0.091),
            (0.96, -0.12, -0.31, 0.055),
        ],
        [
            (-0.93, -0.127, 0.31, 0.118),
            (-0.66, 0.017, 0.124, 0.136),
            (-0.21, 0.046, -0.061, 0.143),
            (0.22, 0.054, 0.031, 0.132),
            (0.67, 0.039, 0.21, 0.116),
            (0.954, -0.124, 0.114, 0.06),
        ],
        [
            (-0.81, -0.12, 0.91, 0.086),
            (-0.57, 0.027, 0.664, 0.107),
            (-0.13, 0.054, 0.428, 0.115),
            (0.245, 0.041, 0.551, 0.116),
            (0.59, 0.04, 0.663, 0.096),
            (0.84, -0.12, 0.891, 0.058),
        ],
    ]:
        root(m, path, 10, 10, sun=1.12, twist=1.22)
    sprout(m, V([0.48, 0.111, -0.563]), unit(X + Z * 0.65), 0.195)


def curtain():
    m = Mesh("int_root_curtain", 900)

    def hang(path, steps, sides, front, tip=True):
        root(m, path, steps, sides, front, 1.05, ink=0, fade=lambda y: 1 + y / 0.9, tip=tip)

    hang(
        [(0, 0, 0, 0.438), (0, -0.29, 0, 0.36), (-0.031, -0.57, 0, 0.267), (-0.06, -0.86, 0, 0.145)],
        4,
        11,
        Z,
        False,
    )
    for i, (x, z, h, r) in enumerate(
        [
            (-0.42, -0.164, 1.9, 0.107),
            (-0.2, 0.278, 2.46, 0.135),
            (0.15, -0.307, 2.17, 0.125),
            (0.44, 0.11, 1.82, 0.097),
            (0.022, 0.001, 1.52, 0.125),
        ]
    ):
        dx, dz = 0.073 * cos(1.1 + i), 0.079 * sin(1.1 + i)
        hang(
            [
                (x * 0.45, -0.215, z * 0.45, r * 1.45),
                (x * 0.8, -0.37 * h, z * 0.81, r * 1.14),
                (x + dx, -0.585 * h, z + dz, r),
                (x - dx * 0.35, -0.79 * h, z - dz * 0.5, r * 0.68),
                (x + dx * 0.25, -h + 0.116, z - dz * 0.23, r * 0.42),
                (x + dx * 0.33, -h, z - dz * 0.15, r * 0.215),
            ],
            9,
            8,
            Z,
        )
    sprout(m, V([-0.24, -1.899, 0.298]), unit(X - Z * 0.23), 0.254)
    sprout(m, V([0.486, -1.22, 0.088]), unit(X + Z * 0.9), 0.223)
    sprout(m, V([0.12, -1.64, -0.274]), unit(X * 0.56 + Z), 0.206)


def ledges():
    """The two strands trade places. Both ends and the returns share an exact ring."""
    m = Mesh("int_ledge", 700)
    c = Mesh("int_ledge_corner", 400)

    def section(mesh, side, t, x, turn=None):
        # A half twist with horizontal tangents at both ends. One strand folds
        # under the soil as the other bends up and over it toward the player.
        phase = pi * (t * t * (3 - 2 * t))
        q = side * cos(phase)
        w = side * sin(phase)
        y = 0.294 + 0.116 * q + 0.112 * w
        z = 0.552 - 0.175 * q + 0.128 * w
        radius = 0.164 + 0.009 * q + 0.014 * w
        row = []
        for i in range(10):
            u = i * tau / 10
            a = u + 0.18 + 0.65 * w
            ridge = 0.5 - 0.5 * cos(4 * u)
            r = radius * (0.927 + 0.138 * ridge)
            dy, dz = r * cos(a), r * sin(a)
            n = unit(V([0, cos(a) - 0.14 * sin(4 * u) * sin(a), sin(a) + 0.14 * sin(4 * u) * cos(a)]))
            bark = mix("5e3c28", "bd8751", ridge**1.45)
            bark = mix(bark, "6f4a52", sat(-n[1] * 0.85)) * (0.93 + 0.21 * n[1])
            if turn is None:
                p = V([x, y + dy, z + dz])
            else:
                out = X * sin(turn) + Z * cos(turn)
                # Clear the diagonal of the sloping terrain at the outside turn.
                lift = (0.069 - 0.026 * q) * sin(2 * turn) ** 2
                p = out * (z + dz) + Y * (y + dy + lift)
                n = out * n[2] + Y * n[1]
            row.append(mesh.v(p, n, bark, 1))
        return row

    for side in [-1, 1]:
        for i in range(16):
            t = i / 15
            row = section(m, side, t, 2.9 * (t - 0.5))
            if i:
                m.join(last, row)
            last = row
        for i in range(10):
            row = section(c, side, 0, 0, i * pi / 18)
            if i:
                c.join(last, row)
            last = row
    for x, y, z, w, h in [
        (-0.94, 0.296, 0.58, 0.268, 0.095),
        (-0.72, 0.291, 0.604, 0.172, 0.078),
        (0.926, 0.291, 0.543, 0.27, 0.093),
    ]:
        pad(m, V([x, y, z]), V([w, h, 0.128]), "93b355", "495934", 8, 3)
    pad(c, V([0.407, 0.346, 0.417]), V([0.225, 0.1, 0.176]), "97af56", "495934", 8, 3)
    scale = 0.6 / max(p[1] for p in m.points)
    for mesh in (m, c):
        for p in mesh.points:
            p[1] *= scale


def build():
    m, strands = heart()
    veins(m, strands)
    spiral_root()
    spark()
    floor()
    curtain()
    ledges()


def check(m):
    """Check the same position grid and winding the packed hull uses."""
    from collections import Counter

    edges = Counter()
    p = np.rint(np.array(m.points) * 16384).astype(int)
    assert len(m.triangles) <= m.limit
    assert np.isfinite(m.normals).all()
    assert np.allclose(np.linalg.norm(m.normals, axis=1), 1.0)
    for i, j, k in m.triangles:
        assert np.cross(p[j] - p[i], p[k] - p[i]).any(), "collapsed triangle"
        if m.ink[i]:
            edges.update([(i, j), (j, k), (k, i)])
    # Open sockets on the two ledge pieces are welded together by the kit.
    boundary = [(a, b) for (a, b), n in edges.items() if edges[b, a] != n]
    if m in (meshes["int_ledge"], meshes["int_ledge_corner"]):
        assert len(boundary) == 40
    else:
        assert not boundary, "open ink hull"
    assert min(m.glow) >= 0 and max(m.glow) <= 1


def check_sockets():
    straight, turn = (meshes[k] for k in ("int_ledge", "int_ledge_corner"))

    def ring(m, i, swap=False):
        yz = [(p[1], p[0 if swap else 2]) for p in m.points[i : i + 10]]
        return np.rint(V(yz) * 16384)

    for i in range(2):
        a = ring(straight, i * 160)
        assert np.array_equal(a, ring(straight, (1 - i) * 160 + 150))
        assert np.array_equal(a, ring(turn, 100 * i))
        assert np.array_equal(a, ring(turn, 100 * i + 90, True))
    assert abs(max(p[1] for p in straight.points) - 0.6) < 1e-6
    assert max(p[1] for p in turn.points) <= 0.6
    assert max(p[1] for p in meshes["int_floor_roots"].points) < 0.2


if __name__ == "__main__":
    build()
    check_sockets()
    for name, part in meshes.items():
        count = len(part.triangles)
        print(
            name,
            count,
            "/",
            part.limit,
            "bounds",
            np.min(part.points, axis=0).round(3),
            np.max(part.points, axis=0).round(3),
            flush=True,
        )
        check(part)
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "roots.json"
        src.write_text(json.dumps({k: v.data() for k, v in meshes.items()}, allow_nan=False))
        subprocess.run(["node", Path(__file__).with_name("pack.mjs"), src], check=True)
    assert Path("assets/models/kit_root_rooms.glb").stat().st_size < 250000
