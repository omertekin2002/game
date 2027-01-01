"""Hand-drawn sections in local metres. Run from the game root with Python and NumPy."""

import json
import subprocess
from collections import Counter, defaultdict
from math import cos, pi, sin
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
WORK = Path.home() / "starseed-art/work/treasures"
SIDES = (1, -1)
TAU = 2 * pi
parts = {}


def unit(v):
    return v / np.linalg.norm(v)


def linear(c):
    v = np.array(list(bytes.fromhex(c))) / 255
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


def rgb(c):
    if not isinstance(c, str):
        return c
    return linear(c)


def mix(c, d, t):
    return rgb(c) + (rgb(d) - rgb(c)) * np.clip(t, 0, 1)


def point(p):
    return tuple(np.round(p, 9))


class Form:
    """Area-independent smooth normals. Paint seams share normals with the underlying volume."""

    def __init__(self, name):
        self.name = name
        self.faces = []
        self.normals = defaultdict(lambda: np.zeros(3))
        self.group = 0

    def face(self, a, b, c, color, glow=0.0, ink=1, flip=False, flat=False):
        pts = [point(p) for p in (a, b, c)]
        if flip:
            pts.reverse()
        u, v, w = np.array(pts)
        n = np.cross(v - u, w - u)
        if np.linalg.norm(n) < 1e-11:
            return
        n = unit(n)
        paint = [rgb(color(*p) if callable(color) else color) for p in pts]
        for p in pts:
            self.normals[self.group, p] += n
        self.faces.append((pts, paint, glow, ink, self.group, n if flat else None))

    def strip(self, outer, inner, color, **kw):
        for i in range(len(outer)):
            a, b, c, d = outer[i - 1], outer[i], inner[i], inner[i - 1]
            self.face(a, b, c, color, **kw)
            self.face(a, c, d, color, **kw)

    def fan(self, ring, center, color, **kw):
        for i, b in enumerate(ring):
            self.face(ring[i - 1], b, center, color, **kw)

    def relief(self, group, x, y, rx, ry, angle, color, sign=1, count=10, glow=0.1, lift=0.002):
        # Sample the actual triangles, including flat planes, to fit glossy marks to curved surfaces.
        patches = []
        for ps, _, _, _, g, _ in self.faces:
            if g != group:
                continue
            a, b, c = np.array(ps)
            J = np.array([b[:2] - a[:2], c[:2] - a[:2]]).T
            if abs(np.linalg.det(J)) > 1e-12:
                patches.append((a, b, c, np.linalg.inv(J)))

        def sample(u, v):
            X, Y = x + u * cos(angle) - v * sin(angle), y + u * sin(angle) + v * cos(angle)
            hits = []
            for a, b, c, inv in patches:
                s, t = inv @ ([X, Y] - a[:2])
                if min(s, t, 1 - s - t) >= -1e-6:
                    hits.append(sign * (a[2] + s * (b[2] - a[2]) + t * (c[2] - a[2])))
            assert hits, (self.name, X, Y)
            return X, Y, sign * (max(hits) + lift)

        self.group += 1
        # Tuck the outside of each mark into its support. A second dot can sit on
        # top of a button, so project that one onto the button's own triangles.
        rim = []
        for i in range(count):
            p = np.array(sample(rx * cos(TAU * i / count), ry * sin(TAU * i / count)))
            p[2] -= sign * lift * 1.02
            rim.append(p)
        if self.name.startswith("plush") and rx > 1.45:
            inner = [
                sample(0.72 * rx * cos(TAU * i / count), 0.72 * ry * sin(TAU * i / count)) for i in range(count)
            ]
            self.strip(rim, inner, color, glow=glow, ink=0, flip=sign < 0)
            rim = inner
        center = np.array(sample(0, 0))
        center[2] += sign * lift * 2.65
        self.fan(rim, center, color, glow=glow, ink=0, flip=sign < 0)

    def ball(self, pos, size, color, n=10, h=6, tilt=0, ink=1, glow=0.0, shape=None):
        self.group += 1

        def at(i, j):
            a, b = TAU * i / n, pi * (j / h - 0.5)
            x, y, z = cos(a) * cos(b), sin(b), -sin(a) * cos(b)
            if shape:
                x, y, z = shape(x, y, z)
            x, y, z = x * size[0], y * size[1], z * size[2]
            return np.array(pos) + [x * cos(tilt) - y * sin(tilt), y * cos(tilt) + x * sin(tilt), z]

        prev = None
        for j in range(h + 1):
            ring = [at(i, j) for i in range(n)]
            if j:
                self.strip(prev, ring, color, ink=ink, glow=glow)
            prev = ring
        return self.group

    def finish(self, budget, fit=False):
        lookup, indices = {}, []
        for ps, colors, glow, ink, group, flat in self.faces:
            for p, c in zip(ps, colors):
                n = flat if flat is not None else unit(self.normals[group, p])
                key = (*p, *n, *c, ink, glow)
                indices.append(lookup.setdefault(key, len(lookup)))
        verts = np.array(list(lookup))
        if fit:
            pts = verts[:, :3]
            scale = min(0.2 / np.ptp(pts[:, 1]), 0.22 / np.ptp(pts[:, 0]), 0.22 / np.ptp(pts[:, 2]))
            pts[:, 1] -= pts[:, 1].min()
            pts *= scale
        print(self.name, len(self.faces), "/", budget, np.ptp(verts[:, :3], axis=0).round(4), flush=True)
        assert len(self.faces) <= budget and np.isfinite(verts).all()
        # Check the same 1/16384 m grid used by packKits before writing.
        xyz = np.rint(verts[:, :3] * 16384).astype(int)
        edges = Counter()
        for ids in np.reshape(indices, (-1, 3)):
            a, b, c = xyz[ids]
            assert np.any(np.cross(b - a, c - a)), self.name
            assert np.ptp(verts[ids, 9]) == 0
            if verts[ids[0], 9]:
                for u, v in [(a, b), (b, c), (c, a)]:
                    edges[tuple(u), tuple(v)] += 1
        assert all(n == 1 and edges[b, a] == 1 for (a, b), n in edges.items()), self.name
        parts[self.name] = {"verts": verts.tolist(), "indices": indices}


def gem():
    m = Form("gem")
    # Taper the girdle towards both tips, keeping the two tables flat.
    half = [(0.003, 0.21), (0.135, 0.047), (0.15, 0.024), (0.15, 0.009), (0.135, -0.017), (0.003, -0.21)]
    path = [(-x, y) for x, y in half] + half[::-1]

    def contour(r, z):
        return [(x * r, y * r, z * (0.16 if r == 1 and abs(y) == 0.21 else 1)) for x, y in path]

    m.strip(contour(1, -0.025), contour(1, 0.025), "159b8d", flat=True, glow=0.1)
    for s in SIDES:
        a, b = contour(1, 0.025 * s), contour(0.61, 0.108 * s)
        for i in range(12):
            j = i if i <= 6 else 12 - i
            c, d = [
                ("b3ffe8", "ccfff3"),
                ("b2ffeb", "7ff4d4"),
                ("69edc4", "39dcb8"),
                ("21c8ac", "159b93"),
                ("128b83", "19b29c"),
                ("118977", "30c7a6"),
                ("16796c", "1e9686"),
            ][j]
            if i > 6:
                c, d = d, c
            m.face(a[i - 1], a[i], b[i], c, flat=True, flip=s < 0, glow=0.13)
            m.face(a[i - 1], b[i], b[i - 1], d, flat=True, flip=s < 0, glow=0.13)
        m.fan(b, (0, 0, 0.108 * s), lambda x, y, z: mix("23c7a4", "71edcd", y * 5 + 0.48), glow=0.13, flip=s < 0)
        pts = [
            (s * (-0.033 + x), 0.039 + y, 0.108 * s)
            for x, y in [
                (0, 0.042),
                (-0.008, 0.01),
                (-0.03, 0),
                (-0.008, -0.009),
                (0, -0.039),
                (0.008, -0.009),
                (0.03, 0),
                (0.008, 0.01),
            ]
        ]
        m.fan(pts, (-0.033 * s, 0.039, 0.109 * s), "fffde1", ink=0, glow=0.34)
    m.finish(120)


# Traverse the left lobe, cheek and point, then mirror for the right half.
HEART = [
    (0, 0.58),
    (-0.13, 0.725),
    (-0.3, 0.834),
    (-0.50, 0.866),
    (-0.70, 0.827),
    (-0.852, 0.713),
    (-0.956, 0.553),
    (-1, 0.35),
    (-0.98, 0.144),
    (-0.91, -0.038),
    (-0.793, -0.207),
    (-0.65, -0.366),
    (-0.49, -0.51),
    (-0.323, -0.65),
    (-0.171, -0.778),
    (-0.08, -0.848),
    (0, -0.87),
]


def heart():
    m = Form("heart")
    for s in SIDES:
        last = None
        profile = [v for i, v in enumerate(HEART) if i not in (10, 12, 14)]
        for r, z in [(1, 0), (0.941, 0.225), (0.784, 0.389), (0.48, 0.478)]:
            ring = [
                (0.21 * r * x, 0.21 * (y * r + 0.08 * (1 - r)), s * 0.21 * z * (1 - 0.21 * abs(y) ** 3))
                for x, y in profile + [(-x, y) for x, y in profile[-2:0:-1]]
            ]

            def paint(x, y, z, s=s):
                return mix("c61640", "ff4966", 0.26 + 4 * abs(z) + 2.5 * y - 8 * abs(z) * s * x)

            if r < 1:
                m.strip(last, ring, paint, glow=0.095, flip=s < 0)
            last = ring
        m.fan(last, (0, 0.02, 0.107 * s), paint, glow=0.095, flip=s < 0)
    for s in SIDES:
        m.relief(0, -s * 0.107, 0.099, 0.046, 0.024, 0.68 * s, "fff3dc", s, 15, 0.26, 0.0033)
        m.relief(0, -s * 0.148, 0.046, 0.014, 0.014, 0, "ffe1c5", s, 8, 0.19, 0.002)
    m.finish(416)


def petal():
    m = Form("petal")
    # Outline in millimetres, from the shallow notch to the rounded stem end.
    shoulder = [
        (0, 114),
        (-13, 121),
        (-29, 136),
        (-46, 146),
        (-62, 150),
        (-80, 146),
        (-96, 135),
        (-109, 117),
        (-117, 91),
        (-120, 55),
        (-116, 33),
        (-106, 9),
        (-85, -20),
        (-56, -52),
        (-31, -89),
        (-16, -129),
        (-14, -150),
    ]
    # Each ring follows the outline more loosely as it sinks into the cup.
    # Give the inner skin wide triangles so that screen-space ink cannot invert
    # the long, thin triangles that would otherwise converge at the centre.
    mid = [
        (0, 85),
        (-30, 102),
        (-60, 112),
        (-80, 92),
        (-90, 60),
        (-83, 24),
        (-68, -9),
        (-47, -43),
        (-27, -76),
        (-13, -105),
        (-6, -129),
    ]
    core = [(0, 52), (-36, 62), (-53, 36), (-44, 3), (-25, -31), (-10, -65)]

    def shell(profile, side, depth):
        points = []
        for x, y in profile + [(-x, y) for x, y in profile[:0:-1]]:
            # The right shoulder opens away from the viewer and dips slightly.
            y -= 10 * max(0, x / 68) * max(0, y / 150) ** 3
            z = 40 * (x / 120) ** 2 + 25 * (y / 150) ** 2 - 17
            z -= 52 * max(0, x / 120) * max(0, y / 150) ** 2
            z -= 4 * max(0, 1 - abs(x) / 36)
            z += side * depth * min(1, (y + 155) / 70)
            points.append((x / 1000, y / 1000, z / 1000))
        return points

    def silk(x, y, z):
        c = mix("e95383", "fa8db0", 1 + y / 0.124) if y < 0 else mix("fa8db0", "ffa5c1", y / 0.15)
        return mix(c, "df537e", 0.275 * max(0, 1 - abs(x) / 0.028))

    def panel(a, b, c):
        assert (b[0] - a[0]) * (c[1] - a[1]) > (b[1] - a[1]) * (c[0] - a[0])
        m.face(a, b, c, "bbdc83" if max(a[1], b[1], c[1]) <= -0.129 else silk, flip=side < 0, glow=0.055)

    def join(outer, inner, steps):
        i = 0
        for j, stop in enumerate(steps):
            while i < stop:
                panel(outer[i], outer[(i + 1) % len(outer)], inner[j])
                i += 1
            panel(outer[i % len(outer)], inner[(j + 1) % len(inner)], inner[j])
        while i < len(outer):
            panel(outer[i], outer[(i + 1) % len(outer)], inner[0])
            i += 1

    for side in SIDES:
        edge = shell(shoulder, side, 0)
        middle = shell(mid, side, 21)
        center = shell(core, side, 29)
        join(edge, middle, [1, 3, 5, 7, 9, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 24, 26, 28, 30, 32])
        join(middle, center, [1, 3, 5, 6, 7, 10, 13, 14, 15, 16, 18])
        m.fan(center, (0, 0.01, (-20 + side * 32) / 1000), silk, flip=side < 0, glow=0.055)
    m.finish(200)


def leaf(m, base, end, width, palette, n=8):
    """Pointed lenticular leaf with a cupped transverse section and a central fold."""
    m.group += 1
    v = np.array(end) - base
    u = unit(np.array([v[1], -v[0], 0]))
    prev = None
    for j, (t, w) in enumerate([(0, 0), (0.17, 0.62), (0.4, 0.985), (0.64, 0.97), (0.85, 0.64), (1, 0)]):
        row = []
        for i in range(n):
            a = TAU * i / n
            p = base + t * v + width * w * (cos(a) * u + [0, 0, -0.51 * sin(a) + 0.19 * cos(a) ** 2])
            row.append(p)
        if j:

            def color(x, y, z, t=t):
                return mix(*palette, 0.02 + 0.78 * t + 0.13 * z / width)

            m.strip(prev, row, color, glow=0.06)
        prev = row


def seed(id, dark, base, top):
    m = Form("seed_" + id)
    # One side of an arm. Five rotations turn the shoulder back into the next rounded point.
    arm = [(0, 0.316), (-0.032, 0.308), (-0.061, 0.274), (-0.106, 0.188), (-0.126, 0.1735)]

    def loop(scale, z, groove=0):
        pts = []
        for k in range(5):
            for j in range(8):
                x, y = arm[min(j, 8 - j)]
                a = TAU * (k + (j > 4)) / 5
                x *= -1 if j > 4 else 1
                # A shallow, wider well at the inner corners keeps the inflated hull inside.
                shoulder = 1 + max(0, 0.8 - scale) * 0.18 * (1 - cos(TAU * j / 8))
                x, y = x * shoulder, y * shoulder
                pts.append(
                    (
                        scale * (x * cos(a) - y * sin(a)),
                        scale * (x * sin(a) + y * cos(a)),
                        z + groove * (1 - cos(TAU * j / 8)),
                    )
                )
        return pts

    def body(x, y, z):
        return mix(dark, base, 0.29 + 0.95 * y + 4.6 * abs(z) - 0.46 * x)

    for s in SIDES:
        last = None
        for j, (scale, z, dip, color) in enumerate(
            [
                (1, 0, 0, body),
                (0.935, 0.061, -0.006, body),
                (0.76, 0.109, -0.006, body),
                (0.582, 0.133, -0.003, lambda x, y, z: mix(base, top, 0.4 + y * 2 - x)),
                (0.49, 0.123, -0.002, dark),
            ]
        ):
            row = loop(scale, z * s, dip * s)
            if j:
                m.strip(last, row, color, flip=s < 0, glow=0.095)
            last = row
        m.fan(
            last,
            (0, 0, s * 0.131),
            lambda x, y, z: mix("f7bc4f", "ffe493", 0.55 + 3 * y - 1.6 * x),
            glow=0.115,
            flip=s < 0,
        )
    m.group += 1
    prev = None
    for j, (x, y, r) in enumerate(
        [(0, 0.287, 0.016), (-0.006, 0.323, 0.018), (-0.013, 0.352, 0.016), (-0.008, 0.382, 0.013)]
    ):
        row = [(x + r * cos(TAU * i / 6), y, -r * sin(TAU * i / 6)) for i in range(6)]
        if j:
            m.strip(prev, row, "659324")
        else:
            m.fan(row, (x, y, 0), "568032", flip=True)
        prev = row
    m.fan(row, (x, y, 0), "80ad30")
    leaf(m, [-0.009, 0.356, 0], [-0.171, 0.46, 0.017], 0.055, ("518e23", "bde442"))
    leaf(m, [-0.014, 0.356, 0], [0.145, 0.485, -0.009], 0.058, ("468c28", "acd941"))
    m.finish(980)


def container():
    m = Form("heart_container")
    # Rounded gold frame: loft from the inset on the back, over the outside to the inset on the front.
    profile = [v for i, v in enumerate(HEART) if i not in (10, 13)]
    outline = profile + [(-x, y) for x, y in profile[-2:0:-1]]

    def ring(r, z):
        return [(x * r * 0.3, y * r * 0.295 + 0.006, z) for x, y in outline]

    def gold(x, y, z):
        return mix("ad4913", "ffcc3b", 0.1 + 0.7 * y - 0.63 * x + 8 * abs(z))

    sections = [(0.74, 0), (0.789, 0.058), (0.90, 0.065), (1, 0)]
    sections += [(r, -z) for r, z in sections[-2:0:-1]]
    for j, (r, z) in enumerate(sections):
        R, Z = sections[j - 1]
        paint = gold
        if r == 0.90 and z > 0 or R == 0.90 and z < 0:
            paint = lambda x, y, z: mix("e9881e", "ffdf58", 0.63 + 1.08 * y - 0.76 * x)
        if max(R, r) < 0.797:
            paint = "ad5020"
        m.strip(ring(r, z), ring(R, Z), paint, glow=0.07)
    m.group += 1
    ruby = m.group
    for s in SIDES:
        rim = ring(0.80, 0)
        girdle = ring(0.765, 0.072 * s)
        m.strip(rim, girdle, "ae143d", flip=s < 0, glow=0.075)
        # Broad kite cuts on the ruby, smooth across paint boundaries.
        corners = [0, 3, 6, 8, 10, 12, 14, 16, 18, 20, 22, 25]
        inner = ring(0.50, 0.138 * s)
        table = (0, 0.014, 0.161 * s)
        for j, i in enumerate(corners):
            end = corners[(j + 1) % len(corners)] or 28
            mid = (i + end) // 2
            k = end % 28
            pal = [
                ("ff82a0", "ffbfd1", "ff7b88"),
                ("ff647e", "ff8090", "f83958"),
                ("ee284e", "ff5b77", "ed324d"),
                ("cc173b", "ed3051", "df2048"),
                ("ad1137", "df2245", "d32445"),
                ("ad1137", "c91536", "d52042"),
                ("a51338", "c3143a", "cc193d"),
                ("aa1238", "dd2244", "d62646"),
                ("b50f38", "e82e4f", "eb3052"),
                ("d42544", "ff5071", "f53d60"),
                ("ef3150", "ff687e", "ff4562"),
                ("ff4867", "ff7a85", "ff4b65"),
            ]
            edge, facet, core = pal[j if s > 0 else 11 - j]
            for n in range(i, end):
                m.face(girdle[n], girdle[(n + 1) % 28], inner[i if n < mid else k], edge, flip=s < 0, glow=0.07)
            m.face(inner[i], girdle[mid], inner[k], facet, flip=s < 0, glow=0.09)
            m.face(inner[i], inner[k], table, core, flip=s < 0, glow=0.09)
    for s in SIDES:
        m.relief(ruby, -0.128 * s, 0.119, 0.052, 0.026, s * 0.74, "ffecd6", s, 12, 0.23, 0.005)
        m.relief(ruby, -0.173 * s, 0.056, 0.014, 0.014, 0, "ffd9a5", s, 8, 0.2, 0.003)
    leaf(m, [0, 0.19, 0], [0, 0.344, 0], 0.055, ("ce6b19", "ffdf53"), 6)
    for s in SIDES:
        # Scrolls grow from the point and roll back under the cheeks.
        m.group += 1
        path = [
            (0.012, -0.25, 0.023),
            (0.059, -0.225, 0.04),
            (0.12, -0.221, 0.042),
            (0.166, -0.213, 0.04),
            (0.19, -0.195, 0.036),
            (0.194, -0.17, 0.028),
            (0.175, -0.146, 0),
        ]
        prev = None
        for j, (x, y, r) in enumerate(path):
            dx, dy, _ = np.subtract(path[min(j + 1, len(path) - 1)], path[max(0, j - 1)])
            u = unit(np.array([dy, -s * dx, 0]))
            row = [
                np.array([s * x, y, 0]) + r * (cos(TAU * i / 8) * u + [0, 0, -1.45 * sin(TAU * i / 8)])
                for i in range(8)
            ]
            if j:
                m.strip(
                    prev,
                    row,
                    lambda x, y, z: mix("b95719", "ffcc40", 0.22 + 11 * abs(z) + 5 * (y + 0.21)),
                    glow=0.09,
                )
            else:
                m.fan(row, (s * x, y, 0), "c98a2c", flip=True)
            prev = row
    m.ball(
        (0, -0.26, 0),
        (0.054, 0.06, 0.074),
        lambda x, y, z: mix("c47823", "ffdf5a", 0.55 + (y + 0.255) * 8 + 4 * abs(z)),
        10,
        6,
        glow=0.09,
    )
    m.finish(1000)


def toy(id):
    m = Form("plush_" + id)
    # Work in centimetres for the sewing patterns, then fit to the common display box.
    woods, crab = id == "woods", id == "shores"
    cy, width, height, depth, eye = (
        (7.7, 8.55, 7.3, 7.8, 8.45)
        if woods
        else ((8.3, 8.1, 7.9, 7.6, 9.2) if crab else (7.45, 8.3, 7.4, 7.8, 8.6))
    )
    if woods:
        colors = ("c67340", "ffdfa0")
    elif crab:
        colors = ("ab232e", "ff573a")
    else:
        colors = ("afa3ca", "fff7ed")

    def cloth(x, y, z):
        return mix(*colors, 0.25 + 0.72 * y / cy - 0.035 * x)

    def slouch(x, y, z):
        return x * (1 - 0.1 * y), max(y, -0.92), z + 0.09 * y

    body = m.ball((0, cy, 0), (width, height, depth), cloth, 16, 10, shape=slouch, glow=0.045)
    for s in SIDES:
        # Beans sewn into a flat seated base.
        feet = "915237" if woods else ("dc3832" if crab else "bfdffc")
        m.ball(
            (s * 4.2, 1.95, 3.5),
            (2.9, 2.1, 3.55),
            feet,
            8,
            5,
            -0.08 * s,
            shape=lambda x, y, z: (x, max(-0.88, y), z),
        )
        m.relief(
            body,
            s * 4.35,
            eye - 1.81,
            1.35,
            0.79,
            -s * 0.12,
            "ff8364" if not crab else "ff9c62",
            count=10,
            lift=0.095,
        )
        m.relief(body, 2.8 * s, eye, 1.03, 1.34, 0.045 * s, "422539", count=12, lift=0.1, glow=0)
        m.relief(m.group, 2.8 * s - 0.22, eye + 0.48, 0.32, 0.36, 0, "fffae7", count=7, lift=0.038)
    if woods:
        for s in SIDES:
            m.ball((s * 2.12, 5.79, 7.67), (2.65, 1.52, 1.69), "fff2cf", 10, 6, -0.27 * s, ink=0)
        # A low velvet dome and a turned-up brim with custard yellow spots.
        m.group += 1
        cap = m.group
        prev = None
        for j, (r, y) in enumerate(
            [
                (0, 11.9),
                (8.5, 11.25),
                (10.5, 11.28),
                (11, 12.1),
                (10.69, 13.8),
                (9.44, 16.2),
                (7.35, 18.13),
                (4.45, 19.45),
                (0, 20.05),
            ]
        ):
            row = [
                (
                    r * cos(TAU * i / 18),
                    y - 0.095 * r * cos(TAU * i / 18) - 0.066 * r * sin(TAU * i / 18),
                    -0.93 * r * sin(TAU * i / 18),
                )
                for i in range(18)
            ]
            if j:
                c = (lambda x, y, z: mix("742c69", "b7599c", (y - 12) * 0.15)) if j >= 4 else "77355a"
                m.strip(prev, row, c, glow=0.055)
            prev = row
        for s in SIDES:
            for x, y, r in [(-6.8, 15.15, 1.74), (-0.95, 16.4, 2.25), (5.7, 14.35, 1.62)]:
                m.relief(cap, x, y, r, r * 0.83, 0.05, "ffce4b", s, 10, 0.115, 0.185)
    elif crab:
        for s in SIDES:
            m.ball(
                (s * 8.01, 9.67, 3.93),
                (3.22, 4.55, 3.63),
                lambda x, y, z: mix("d22235", "ff6642", 0.1 + 0.077 * y),
                12,
                7,
                -s * 0.17,
            )
            m.ball((s * 5.79, 10.49, 5.89), (1.59, 2.64, 1.87), "ff7543", 8, 5, 0.32 * s, ink=0)
        m.ball((0, 15.68, 0), (5.5, 1.2, 4.55), "ffc44e", 12, 4, -0.16)
        m.ball((0.25, 16.75, 0), (4.38, 2.9, 4.18), "464473", 12, 6, -0.16)
    else:
        for s in SIDES:
            # Each ear bends out and down over a soft pink lining.
            m.group += 1
            curve = [
                (2.45, 11.3, 0.1, 0, 0, 0),
                (3.05, 14.15, 0.24, 2.03, 1.71, 0.24),
                (4.33, 17.13, 0.55, 2.31, 2.05, 0.59),
                (5.81, 18.68, 1.21, 2.28, 1.92, 1.01),
                (7.41, 19.22, 1.95, 2.08, 1.64, 1.49),
                (8.88, 18.96, 2.76, 1.83, 1.48, 1.98),
                (10.02, 17.96, 3.35, 1.54, 1.24, 2.55),
                (10.39, 16.68, 3.61, 1.05, 0.94, 2.94),
                (10.4, 15.83, 3.73, 0, 0, 3.12),
            ]
            prev = None
            for j, (x, y, z, r, d, b) in enumerate(curve):
                row = []
                for i in range(12):
                    a = TAU * i / 12
                    row.append((s * (x + r * cos(a) * cos(b)), y - r * cos(a) * sin(b), z - d * sin(a)))
                if j:
                    for i in range(12):
                        c = "ff9377" if i in (9, 10) and j in (2, 3, 4) else ("aeddfc" if j >= 5 else "fff7ed")
                        m.face(prev[i - 1], prev[i], row[i], c, flip=s < 0)
                        m.face(prev[i - 1], row[i], row[i - 1], c, flip=s < 0)
                prev = row
        m.ball(
            (0, 4.4, 0.04),
            (8.56, 1.64, 7.82),
            lambda x, y, z: mix("285aad", "50baf8", (y - 3) / 3),
            16,
            5,
            -0.085,
            ink=0,
        )
        m.ball((3.61, 3.15, 6.72), (1.45, 2.59, 1.0), "47a6ef", 8, 4, 0.38, ink=0)
        m.relief(body, 0, eye - 0.83, 0.63, 0.42, 0, "9e554b", count=8, lift=0.1)
    m.finish(1120, fit=True)


if __name__ == "__main__":
    gem()
    heart()
    petal()
    seed("woods", "188749", "5fc44e", "a6e452")
    seed("peaks", "2465b5", "6cc0f5", "89e8fa")
    seed("shores", "be3547", "ff7f6d", "ffae68")
    container()
    for guardian in ("woods", "shores", "peaks"):
        toy(guardian)
    WORK.mkdir(parents=True, exist_ok=True)
    (WORK / "parts.json").write_text(json.dumps(parts))
    subprocess.run(["node", HERE / "pack.mjs", WORK], check=True, cwd=HERE.parents[2])
