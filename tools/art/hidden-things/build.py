"""Hidden things. Generate Y-up, indexed painted surfaces directly in metres."""

import json
import subprocess
from math import cos, pi, sin, tau
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

V = np.array
X, Y, Z = np.eye(3)
parts = {}


def unit(v):
    return v / np.linalg.norm(v)


def color(c):
    if isinstance(c, str):
        c = V(list(bytes.fromhex(c))) / 255.0
        return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return c


def mix(a, b, k):
    return color(a) * (1 - k) + color(b) * k


def begin(name):
    global mesh
    mesh = parts[name] = {k: [] for k in "pncgit"}


def point(p, c, ink, glow=0, normal=None):
    m = mesh
    m["p"].append(p)
    m["c"].append(color(c))
    m["i"].append(ink)
    m["g"].append(glow)
    m["n"].append(normal)
    return len(m["p"]) - 1


def join(a, b, closed=True):
    # Axial surfaces run foot to crown. A one-point course is a pole.
    n = max(len(a), len(b))
    for i in range(n if closed else n - 1):
        p, q = a[i % len(a)], a[(i + 1) % len(a)]
        r, s = b[i % len(b)], b[(i + 1) % len(b)]
        if p != q:
            mesh["t"].append((p, q, r))
        if s != r:
            mesh["t"].append((q, s, r))


def basis(axis, hint=X):
    if abs(hint @ axis) > 0.98:
        hint = Z
    v = unit(np.cross(hint, axis))
    return np.cross(axis, v), v


def lathe(origin, axis, rows, n, ink=1, glow=0, *, hint=X, ratio=1, deform=None):
    axis = unit(axis)
    u, v = basis(axis, hint)
    prev = []
    for j, (h, r, c) in enumerate(rows):
        row = []
        for i in range(n if r else 1):
            a = tau * i / n
            p = origin + h * axis + r * (sin(a) * u + cos(a) * v * ratio)
            rgb = color(c)
            if deform:
                p, rgb = deform(p, rgb, j, a)
            row.append(point(p, rgb, ink, glow))
        if prev:
            join(prev, row)
        prev = row


def bead(o, r, c, n=8, steps=4, ink=0, glow=0, axis=Y):
    rows = []
    for j in range(steps + 1):
        t = pi * j / steps
        rows.append((-r[1] * cos(t), r[0] * sin(t) if 0 < j < steps else 0, mix(c, "87506a", 0.17 * (1 + cos(t)))))
    lathe(o, axis, rows, n, ink, glow, ratio=r[2] / r[0])


def tube(path, radii, pigments, sides, ink=0, loop=False):
    # Transport a radial vector along the stem, avoiding a twist at inflections.
    prev, first = [], []
    path = V(path)
    for j, p in enumerate(path):
        t = unit(
            path[(j + 1) % len(path) if loop else min(len(path) - 1, j + 1)]
            - path[j - 1 if loop else max(0, j - 1)]
        )
        if j == 0:
            u, v = basis(t, Y if loop else X)
        else:
            u, v = basis(t, u)
        r = radii[j] if isinstance(radii, list) else radii
        row = []
        for k in range(sides):
            a = tau * k / sides
            d = sin(a) * u + cos(a) * v
            c = pigments(j, d) if callable(pigments) else pigments
            row.append(point(p + d * r, c, ink, 0, d))
        if j == 0:
            first = row
            if not loop:
                join([point(p, c, ink, normal=-t)], row)
        else:
            join(prev, row)
        prev = row
    if loop:
        join(prev, first)
    else:
        join(prev, [point(p + t * r * 0.52, c, ink, normal=t)])


def leaf(p, tip, face, width, lime=False):
    mid = (p + tip) * 0.5 - (0.024 if lime else 0) * Y
    d = unit(np.cross(tip - p, face)) * width
    if lime:
        mid += Y * 0.016
    light, dark = ("abd752", "54932e") if lime else ("719453", "304d49")
    ring = [
        point(q, dark, 1 if lime else 0)
        for q in [
            p,
            mid * 0.68 + p * 0.32 + d * 0.8,
            mid + d,
            mid * 0.61 + tip * 0.39 + d * 0.71,
            tip,
            mid * 0.61 + tip * 0.39 - d * 0.71,
            mid - d,
            mid * 0.68 + p * 0.32 - d * 0.8,
        ]
    ]
    join(ring, [point(mid + face * width * (0.18 if lime else 0.32), light, int(lime))])
    join([point(mid - face * width * 0.29, dark, int(lime))], ring)


def out_dir(a):
    return V([sin(a), 0, cos(a)])


def flower(p, face, radius, twist):
    u, v = basis(face)
    # Five scallops share a warm centre. The underside is visible from inside.
    top = point(p + 0.038 * face, "ffa743", 0, 0.18)
    back = point(p - 0.035 * face, "af507a", 0)
    edge = []
    for i in range(25):
        a = twist + tau * i / 25
        f = [0.40, 0.85, 1, 1, 0.85][i % 5]
        d = sin(a) * u + cos(a) * v
        edge.append(point(p + radius * f * d + f * 0.028 * face, mix("a63671", "ffbadb", f), 0, 0.12))
    join(edge, [top])
    join([back], edge)


def spine(p, axis, d, r):
    # Grow from inside the branch, curving slightly toward the tip.
    base = p + d * (r - 0.019)
    u, v = basis(d)
    prev = []
    for h, w, c in [(0, 0.049, "9a537e"), (0.044, 0.039, "fac899"), (0.082, 0.020, "fff6c7")]:
        q = base + d * h + axis * (h * h * 4.4)
        row = [point(q + w * a, c, 0, 0.08) for a in [v, 0.866 * u - 0.5 * v, -0.866 * u - 0.5 * v]]
        if prev:
            join(prev, row)
        prev = row
    join(prev, [point(q + d * 0.007, "fffbd0", 0, 0.12)])


def bramble():
    begin("thorn_ring")
    # Draw the tangle unrolled, in metres along a band. A slanted crown can
    # overshoot the returning foot. Radial offsets weave the stems in depth.
    R = 1.45
    # Arc length, sign of lean, rise, foot spacing, overhang
    layout = [
        (-0.78, 1, 0.55, 1.04, 0.31),
        (0.11, -1, 0.57, 0.9, 0.34),
        (0.78, 1, 0.91, 0.86, 0.28),
        (1.82, -1, 0.59, 1.02, 0.31),
        (2.29, 1, 0.66, 0.94, 0.39),
        (3.01, -1, 0.95, 0.87, 0.22),
        (3.71, 1, 0.76, 1.01, 0.28),
        (4.34, -1, 0.55, 0.87, 0.34),
        (5.05, 1, 0.85, 0.92, 0.32),
        (5.83, -1, 0.967, 0.89, 0.21),
        (6.57, 1, 0.60, 0.99, 0.33),
        (7.15, -1, 0.86, 0.92, 0.31),
        (7.57, 1, 0.86, 1.04, 0.23),
    ]
    buds = {2: [5, 6, 7], 6: [6, 7], 10: [5, 6]}

    def paint(path, i, spiral=False):
        assert np.max(np.linalg.norm(np.diff(path, axis=0), axis=1)) <= 0.30
        radii = [0.09 - 0.052 * (j / (len(path) - 1)) for j in range(len(path))]
        if spiral:
            radii = [0.087, 0.081, 0.074, 0.066, 0.055, 0.042, 0.033, 0.023] + list(
                np.linspace(0.019, 0.010, len(path) - 8)
            )

        def shade(j, d):
            y = max(0, path[j][1])
            plum = mix("6b4258", "7a4a80", min(1, y * 2.6))
            return mix(plum, "a873ac", min(1, 0.13 * y + 0.57 * max(0, d[1])))

        tube(path, radii, shade, 4 if spiral else 5, 1)
        for j, tilt in (
            [(4, 1.45), (6, 1.86)]
            if spiral
            else [(4, 2.2), (len(path) - 5, 2.6)] + ([(len(path) // 2, 3.1)] if i % 3 == 0 or i in (1, 7) else [])
        ):
            p = path[j]
            axis = unit(path[j + 1] - path[j - 1])
            out = unit(p * V([1, 0, 1]))
            normal = unit(np.cross(axis, out))
            if normal[1] < 0:
                normal = -normal
            d = unit(normal * tilt + out - axis * (axis @ out))
            spine(p, axis, d, radii[j])
        for j in buds.get(i, []):
            p = path[j]
            face = unit(p * V([1, 0, 1]) + Y * 0.9 - (0.56 if i == 2 else 0.04) * np.cross(Y, p))
            flower(p + face * 0.072, face, 0.116 if j == 6 else 0.092, i + j)
        if i in buds:
            for j in (4, 8):
                p = path[j]
                face = unit(p * V([1, 0, 1]) + Y * 0.64)
                d = unit(np.cross(Y, face)) * (1 if j > 6 else -1)
                leaf(p + 0.024 * face, p + 0.128 * face + 0.164 * d + 0.098 * Y, face, 0.074)

    for i, (a, sign, h, span, reach) in enumerate(layout):
        # Sweep through a leaning arch. Shift each crown along the ring and
        # weave radially so its feet lie under two different neighbours.
        t = np.linspace(0, pi, 101)
        h0 = 0.415
        y = (h + h0) * np.sin(t) - h0
        x = -span * 0.5 * np.cos(t) + (0.404 + reach * 0.57) * np.sin(t) ** 1.36
        az = (a + sign * x) / R
        rad = R + 0.133 * np.sin(2.3 * t + 2.4 * i)
        pts = V([rad * np.sin(az), y, rad * np.cos(az)]).T
        arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
        # Extra segments on the high-curvature returns, fewer in the buried roots.
        mid = np.argmax(y)

        def steps(start, end):
            return np.linspace(start, end, int(np.ceil((end - start) / 0.286)) + 1)

        left = arc[mid] - 0.28
        right = arc[mid] + 0.23
        sample = np.r_[steps(0, left)[:-1], np.linspace(left, right, 5)[:-1], steps(right, arc[-1])]
        path = V([np.interp(sample, arc, p) for p in pts.T]).T
        # Lower the weaving near four bearings so the prize peeks through.
        for p in path:
            q = np.arctan2(p[0], p[2])
            dip = max(np.exp(-(((q - b) / 0.34) ** 2)) for b in [0, 1.57, -1.57, 2.48])
            if p[1] > 0:
                p[1] *= 1 - (0.405 + 0.12 * np.exp(-((q / 0.3) ** 2))) * dip
        paint(path, i)
    for i, (a, h, sign) in enumerate([(-1.89, 0.86, 1), (2.38, 0.78, -1), (4.89, 0.87, 1)]):
        path = []
        for j in range(8):
            t = j / 8
            angle = (a + sign * (1.25 * t * t + 0.19 * sin(pi * t))) / R
            rad = R + 0.145 * cos(5.8 * t + 0.6)
            path.append(out_dir(angle) * rad + ((h + 0.43) * (1 - (1 - t) ** 1.63) - 0.43) * Y)
        centre = out_dir((a + sign * 1.25) / R) * 1.60 + Y * (h - 0.09)
        u = sign * unit(np.cross(Y, centre))
        for j in range(14):
            t = j / 13
            angle = t * tau * 1.3
            path.append(centre + (0.09 - 0.071 * t) * (u * sin(angle) + Y * cos(angle)))
        paint(path, i + 13, True)


def badge(o, r, star):
    # Domed applique, following the belly around the front.
    ring = []
    n = 10 if star else 12
    for j in range(n):
        a = tau * j / n
        k = r * (0.5 if star and j % 2 else 1)
        x, y = -k * sin(a), k * cos(a)
        if not star:
            x = 0.91 * x - 0.25 * y
            y = 0.83 * y + 0.22 * x
        ring.append(
            point(
                o + V([x, y, -(x * x + 1.6 * y * y) * 3.4 - 0.09 * y]),
                "ffedb3" if star else "c96263",
                0,
                0.18 if star else 0,
            )
        )
    join(ring, [point(o + Z * 0.003, "fff9dc" if star else "f79886", 0, 0.2 if star else 0)])


def jewel(p, axis, r, h, ink=True, ice=False):
    # Split at the six prism edges. The pale bevel and the table catch the light.
    u, v = basis(axis)
    rows = (
        [
            (0, 0, "35467e"),
            (0.12, 0.92, "356e9f"),
            (0.69, 1, "4da9d3"),
            (0.78, 0.98, "73c8e5"),
            (0.98, 0.54, "def6ff"),
            (1, 0, "f2ffff"),
        ]
        if ice
        else [
            (0, 0, "12637c"),
            (0.39, 0.94, "169790"),
            (0.65, 1, "32cbc9"),
            (0.94, 0.6, "8ff0e8"),
            (1, 0.41, "cafff7"),
            (1, 0, "ebffff"),
        ]
    )

    def ray(k):
        a = tau * k / 6 + 0.17
        return sin(a) * u + cos(a) * v

    for k in range(6):
        prev = []
        for height, width, c in rows:
            shade = [0.08, 0.33, 0.16, 0.03, 0.24, 0][k] if height < 0.95 else 0
            rgb = mix(c, "22539b" if ice else "08677e", shade)
            row = [
                point(p + axis * h * height + ray(i) * r * width, rgb, int(ink), 0.15 if ice else 0.30)
                for i in ([k, k + 1] if width else [k])
            ]
            if prev:
                join(prev, row, False)
            prev = row


def drawstring(origin, neck, c, loose, bow):
    ring = []
    for i in range(16):
        a = tau * i / 16
        rad = neck + (0.045 + 0.006 * cos(a) if loose else 0)
        ring.append(
            origin + V([sin(a) * rad, -0.007 * cos(a) - (0.169 + 0.033 * cos(a) if loose else 0), cos(a) * rad])
        )
    tube(ring, 0.0125, c, 4, loop=True)
    knot = ring[0] + Z * 0.008
    if bow:
        for s in [-1, 1]:
            path = [
                knot + V([s * x, y + 0.09 * s * x, z])
                for x, y, z in [
                    (0.005, 0, 0),
                    (0.039, 0.032, -0.004),
                    (0.072, 0.041, -0.01),
                    (0.088, 0.027, -0.01),
                    (0.09, 0.006, -0.005),
                    (0.073, -0.015, 0.002),
                    (0.039, -0.013, 0.007),
                    (0.007, 0.004, 0.009),
                ]
            ]
            tube(path, 0.011, c, 4)
    for s in [-1, 1]:
        path = [
            knot + V([s * x, y, z])
            for x, y, z in (
                [(0, 0, 0), (0.028, -0.032, 0.024), (0.043, -0.068, 0.04), (0.067, -0.081, 0.037)]
                if not loose
                else [(0, 0, 0), (0.022, -0.008, 0.021), (0.051, -0.012, 0.033), (0.09, -0.011, 0.022)]
            )
        ]
        tube(path, [0.01, 0.011, 0.009, 0.014], c, 4)
    bead(knot + Z * 0.009, [0.023, 0.02, 0.017], c, 6, 3)


def pouch(name):
    begin(name)
    opening, linen, hollow = name == "gem_pouch_open", name == "keep_pouch", name == "gem_bag"
    origin = Y * (0 if linen or hollow else 0.33)
    if linen:
        dark, mid, light, rope = "a16b53", "dcbf90", "f6d7a5", "df5347"
    elif hollow:
        dark, mid, light, rope = "99532e", "c98b4b", "f1b96b", "429967"
    else:
        dark, mid, light, rope = "1f6e72", "2f9a92", "6cc8bc", "f9bc43"
    neck = 0.105 if opening else 0.065 if linen or hollow else 0.05
    rim = 0.142 if opening else 0.071 if not linen and not hollow else 0.092

    def pleat(p, rgb, j, a):
        k = cos(6 * a + 0.32 * j)
        fold = [0, 0.04, 0.07, 0.08, 0.09, 0.11, 0.21, 0.04, 0.06, 0.115, 0.115, 0.1, 0.07, 0][j]
        p = p + V([p[0], 0, p[2]]) * fold * (0.76 * k + 0.24 * sin(3 * a))
        p[0] += max(0, p[1] - 0.10) * 0.097
        if 8 <= j <= 12:
            p[1] += (0.009 * sin(3 * a) + 0.005 * k) * min(1, (j - 7) / 2)
        if k < 0:
            rgb = mix(rgb, dark, min(0.76, -k * fold * 5))
        else:
            rgb = mix(rgb, light, k * 0.24)
        return p, rgb

    w = 0.155 if opening or linen else 0.145
    rows = [
        (0, 0, dark),
        (0.002, 0.082, dark),
        (0.022, 0.122, mid),
        (0.066, w * 0.98, mid),
        (0.105, w, mid),
        (0.15, 0.133 if opening else 0.124, mid),
        (0.193, 0.12 if opening else 0.091, light),
        (0.226, neck, dark),
        (0.25, neck + 0.006, mid),
        (0.279, rim, mid),
        (0.295, rim, light),
        (0.297, rim - 0.014, light),
        (0.263, neck - 0.012, dark),
        (0.253, 0, dark),
    ]
    lathe(V([0.0, 0.0, 0.0]), Y, rows, 18 if hollow or linen else 24, 1, ratio=0.92, deform=pleat)
    drawstring(V([0.012, 0.237, 0]), neck + 0.015, rope, opening, not opening)
    if not hollow and not opening:
        badge(V([-0.022 if linen else 0, 0.092, w * 0.994]), 0.046, not linen)
    if opening or hollow:
        jewel(V([0.02, 0.257, -0.027]), unit(Y + 0.14 * X), 0.059 if opening else 0.048, 0.15, True)
        for a in [-1.1, 0.28, 1.78, 3.34] if opening else [-0.75, 1.1]:
            d = V([sin(a), 0, cos(a)])
            jewel(
                V([0.018, 0.254, 0]) + d * (0.061 if opening else 0.033),
                unit(Y + 0.43 * d),
                0.046 if opening else 0.039,
                0.122 if a < 0 else 0.107,
                True,
            )
    if linen:
        for x, y, z, s in [
            (-0.026, 0.301, 0.014, -0.6),
            (0.023, 0.315, -0.028, 0.55),
            (0.064, 0.294, 0.031, 0.84),
            (0.195, 0.021, 0.043, 0.85),
            (0.158, 0.021, 0.115, 0.6),
            (0.227, 0.021, 0.142, -0.62),
        ]:
            bead(
                V([x, y, z]),
                [0.024, 0.043, 0.023],
                "ffbf39",
                6,
                3,
                0,
                0.16,
                unit(V([s, 0.28 if y < 0.1 else 0.84, 0.58])),
            )
    scale = (
        V([1, 0.79, 1])
        if linen
        else V([1.25, 1.22, 1.25])
        if hollow
        else V([1, 0.86, 1])
        if opening
        else V([1, 1, 1])
    )
    mesh["p"] = [origin + p * scale for p in mesh["p"]]


def acorn():
    begin("acorn")
    # A single silhouette for the burnished nut and overhanging cup.
    lathe(
        V([0.0, 0.0, 0.0]),
        Y,
        [
            (0, 0, "914827"),
            (0.008, 0.039, "a7592f"),
            (0.036, 0.077, "be7133"),
            (0.078, 0.108, "d3883c"),
            (0.135, 0.128, "e5a447"),
            (0.184, 0.13, "edb04d"),
            (0.223, 0.121, "d48a39"),
            (0.233, 0.116, "99552f"),
            (0.237, 0.137, "6b3927"),
            (0.248, 0.145, "76412b"),
            (0.265, 0.14, "985a35"),
            (0.294, 0.117, "85472a"),
            (0.314, 0.079, "996243"),
            (0.322, 0.037, "75452a"),
            (0.324, 0, "643724"),
        ],
        24,
        1,
        0.12,
    )
    tube(
        [[0, 0.312, 0], [-0.003, 0.345, 0.002], [-0.021, 0.37, 0.011], [-0.042, 0.376, 0.015]],
        [0.024, 0.021, 0.018, 0.016],
        "6e4129",
        8,
        1,
    )
    for i in range(3):
        a = 0.58 + tau * i / 3
        d = out_dir(a)
        leaf(0.053 * d + Y * 0.021, 0.258 * d + 0.084 * np.cross(d, Y) + Y * 0.056, unit(Y + 0.26 * d), 0.085, True)
    face = unit(V([0.44, 0.16, 1]))
    bead(V([0.052, 0.177, 0.115]), [0.021, 0.007, 0.028], "fff4b4", 12, 4, 0, 0.55, face)


def stone():
    begin("keep_stone")
    # Smooth outer shell, lilac band and a dark blue cup cut into its face.
    normal = unit(V([0.0, 0.77, 0.64]))

    def rock(p, rgb, j, a):
        p[1] = 0.129 + p[1] * 0.86
        p[1] += 0.023 * sin(a + 0.9) * sin(a * 2 + 0.7) if j not in (0, 10) else 0
        if j >= 6:
            p[1] -= 0.018 * cos(a)
        p[0] *= 1.12 + 0.07 * cos(3 * a)
        return p, rgb

    lathe(
        V([0.0, 0.0, 0.0]),
        normal,
        [
            (-0.151, 0, "706583"),
            (-0.142, 0.073, "857e99"),
            (-0.113, 0.116, "9c96b2"),
            (-0.069, 0.149, "b6afc6"),
            (-0.012, 0.16, "c9bfd3"),
            (0.037, 0.155, "c4bbce"),
            (0.072, 0.138, "dbd6df"),
            (0.08, 0.125, "b09fc7"),
            (0.073, 0.106, "636d9e"),
            (0.042, 0.101, "4b7093"),
            (0.017, 0, "446582"),
        ],
        22,
        1,
        0,
        deform=rock,
    )
    for x, y, z, r, h, tilt in [
        (-0.034, 0.129, -0.02, 0.052, 0.218, -0.19),
        (0.053, 0.136, -0.007, 0.042, 0.172, 0.47),
        (-0.092, 0.13, 0.028, 0.035, 0.106, -0.49),
        (0.091, 0.111, 0.049, 0.032, 0.093, 0.7),
        (-0.036, 0.106, 0.074, 0.039, 0.083, -0.26),
        (0.027, 0.11, 0.061, 0.04, 0.123, 0.19),
    ]:
        d = unit(V([tilt, 1.0, 0.31 + z * 5]))
        jewel(V([x, y, z]), d, r, h, True, True)
    bead(V([-0.119, 0.174, 0.069]), [0.052, 0.025, 0.043], "faf8ff", 10, 4, 0, 0.16, unit(Y - X * 0.8 + Z * 0.35))


def bottle():
    begin("bottle_body")
    # The angle around X starts on +Z. Fit the lower edge of the foot at -18 cm
    # for the lighthouse's quarter turn. Carry one ink hull over shoulder and lip.
    center = Y * 0.07
    lathe(
        center,
        X,
        [
            (-0.18, 0, "498a83"),
            (-0.18, 0.067, "5b9d92"),
            (-0.173, 0.08, "6fb8a4"),
            (-0.156, 0.09, "89cfbf"),
            (-0.123, 0.094, "93d2c2"),
            (0.088, 0.095, "98d7c8"),
            (0.125, 0.09, "95d8c7"),
            (0.152, 0.08, "7cc4af"),
            (0.184, 0.054, "67b7a9"),
            (0.202, 0.041, "79beb0"),
            (0.239, 0.039, "a7e2ce"),
            (0.243, 0.048, "589c92"),
            (0.265, 0.049, "a9dfcf"),
            (0.274, 0.044, "7ac3b7"),
            (0.274, 0.028, "42867f"),
            (0.248, 0.026, "397572"),
            (0.24, 0, "37716b"),
        ],
        16,
        1,
        0.06,
        hint=Y,
    )

    def stroke(rows, c, glow=0.1):
        prev = []
        for x, a, b, r in rows:
            row = []
            for j in range(2):
                t = b if j == 0 else a
                d = Y * sin(t) + Z * cos(t)
                row.append(point(center + X * x + r * d, c, 0, glow, d))
            if prev:
                join(prev, row, False)
            prev = row

    stroke(
        [
            (-0.157, 1.43, 1.54, 0.092),
            (-0.128, 1.43, 1.65, 0.096),
            (0.08, 1.43, 1.58, 0.097),
            (0.127, 1.38, 1.47, 0.092),
            (0.159, 1.23, 1.26, 0.078),
        ],
        "fffceb",
        0.55,
    )
    begin("bottle_lid")
    lathe(
        center,
        X,
        [
            (0.265, 0, "703d26"),
            (0.273, 0.033, "7b4527"),
            (0.307, 0.036, "ce8850"),
            (0.32, 0.031, "eab675"),
            (0.32, 0, "d99857"),
        ],
        10,
        1,
        hint=Y,
    )

    # Follow the curvature of the glass so both a standing and a beached
    # bottle show the letter. Short strips keep chords above the glass.
    # Slanted scroll ends, shaded continuously around the roll, tied at the middle.
    def paper(x0, x1, rad, light, edge):
        prev = []
        for j in range(11):
            k = j / 10
            a = -0.42 + 1.62 * k
            d = Y * sin(a) + Z * cos(a)
            shade = (2 * k - 1) ** 2
            lean = 0.037 * (k - 0.5)
            row = []
            for x in [x0, x1]:
                round_end = -np.sign(x) * 0.012 * shade**3 if abs(x) > 0.06 else 0
                row.append(
                    point(center + X * (x + round_end + lean) + rad * d, mix(light, edge, shade), 0, 0.06, d)
                )
            if prev:
                join(prev, row, False)
            prev = row

    paper(-0.121, 0.084, 0.0965, "fff4c8", "dcaa62")
    paper(-0.103, -0.095, 0.0977, "dea460", "b77948")
    paper(-0.035, -0.005, 0.0985, "ee5b45", "ba3b3e")
    # Rolled end seen through the glass, an ochre crescent inside the paper.
    for j in range(2):
        prev = []
        for i in range(11):
            a = -0.42 + 0.162 * i
            d = Y * sin(a) + Z * cos(a)
            x = 0.078 + 0.037 * (i / 10 - 0.5) - 0.012 * (i / 5 - 1) ** 6
            width = 0.012 * (1 - (i / 5 - 1) ** 2) ** 0.5
            row = (
                [
                    point(
                        center + X * (x + t * width) + d * (0.098 + j * 0.001), ["c78949", "fff0bc"][j], 0, 0.03, d
                    )
                    for t in [-1 + 0.72 * j, 1 - 0.42 * j]
                ]
                if width
                else [point(center + X * x + d * (0.098 + j * 0.001), "d19759", 0, 0.03, d)]
            )
            if prev:
                join(prev, row, False)
            prev = row
    bead(center + V([-0.019, 0.035, 0.094]), [0.021, 0.018, 0.019], "e94d3c", 7, 3, 0, 0.06)
    for sign in [-1, 1]:
        tube(
            [
                center + V([-0.021, 0.033, 0.096]),
                center + V([-0.036, 0.031 + 0.015 * sign, 0.098]),
                center + V([-0.059, 0.024 + 0.023 * sign, 0.095]),
            ],
            [0.007, 0.008, 0.012],
            "dc4339",
            4,
        )
    begin("bottle_sand")
    bead(V([0.046, 0.001, 0.025]), [0.185, 0.026, 0.092], "efce94", 9, 4)


def finish():
    for name, m in parts.items():
        p, t = V(m["p"]), V(m["t"])
        a, b, c = p[t].transpose((1, 0, 2))
        normals = np.cross(b - a, c - a)
        normals /= np.linalg.norm(normals, axis=1)[:, None]
        acc = np.zeros_like(p)
        for j in range(3):
            np.add.at(acc, t[:, j], normals)
        n = V([unit(acc[i]) if v is None else v for i, v in enumerate(m["n"])])
        assert np.isfinite(n).all()
        assert not np.ptp(V(m["i"])[t], axis=1).any()
        m.update(n=n.tolist(), p=p.tolist(), c=V(m["c"]).tolist())
        print(name, len(t), "tris", len(p), "verts", p.min(0).round(3), p.max(0).round(3), flush=True)
        if name == "thorn_ring":
            radial = np.hypot(p[:, 0], p[:, 2])
            print("radii", radial.min(), radial.max())
    src = Path(__file__).resolve().parent
    root = src.parents[2]
    with TemporaryDirectory(dir=root) as d:
        Path(d, "mesh.json").write_text(json.dumps(parts))
        subprocess.run(["node", src / "pack.mjs", d], cwd=root, check=True)


bramble()
for kind in ("gem_pouch", "gem_pouch_open", "keep_pouch", "gem_bag"):
    pouch(kind)
acorn()
stone()
bottle()
finish()
