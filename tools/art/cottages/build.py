"""Cottages in local metres. Mesh helpers and flower profile adapted from village-planting."""

import json
import subprocess
from itertools import pairwise
from math import cos, hypot, pi, sin, sqrt, tau
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORK = Path.home() / 'starseed-art/work/cottages'
pieces = {}
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
BASE, BODY = '4f7f3a', '6fa845'


def add(*vs):
    return tuple(map(sum, zip(*vs)))


def mul(v, s):
    return tuple(x * s for x in v)


def unit(v):
    return mul(v, 1 / hypot(*v))


def cross(a, b):
    x, y, z = a
    i, j, k = b
    return y * k - z * j, z * i - x * k, x * j - y * i


def rgb(c):
    if not isinstance(c, str):
        return c
    return tuple(int(c[i : i + 2], 16) / 255 for i in (0, 2, 4))


def mix(c, d, t):
    return add(mul(rgb(c), 1 - t), mul(rgb(d), t))


def linear(x):
    return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4


def part(name):
    global mesh
    mesh = pieces[name] = {k: [] for k in ('POSITION', 'NORMAL', 'COLOR_0', '_GLOW', '_INK', 'indices')}


def point(p, n, c, g=0, ink=False):
    i = len(mesh['_INK'])
    mesh['POSITION'].extend(p)
    mesh['NORMAL'].extend(unit(n))
    mesh['COLOR_0'].extend(map(linear, rgb(c)))
    mesh['_GLOW'].append(g)
    mesh['_INK'].append(int(ink))
    return i


def strip(rows):
    # Rings run counterclockwise as seen from the last row. End rows may be poles.
    for a, b in pairwise(rows):
        for j in range(max(len(a), len(b))):
            l, r, u, v = a[(j - 1) % len(a)], a[j % len(a)], b[(j - 1) % len(b)], b[j % len(b)]
            if l != r:
                mesh['indices'].extend((l, r, u))
            if u != v:
                mesh['indices'].extend((r, v, u))


def spin(p, profile, n, ink=False, g=0, axis=Y, inner=()):
    """Profile of radius, altitude, paint and slope of the shading normal."""
    u = unit(cross(axis, Z)) if abs(axis[2]) < 0.95 else unit(cross(axis, Y))
    v = cross(axis, u)
    rows = []
    for r, h, c, slope in profile:
        o = add(p, mul(axis, h))
        row = []
        for j in range(n if r else 1):
            a = tau * j / n
            d = add(mul(u, cos(a)), mul(v, sin(a)))
            normal = add(mul(d, -1 if len(rows) in inner else 1), mul(axis, slope)) if r else mul(axis, slope)
            row.append(point(add(o, mul(d, r)), normal, c, g, ink))
        rows.append(row)
    strip(rows)


def flower(p, r, c, a, tilt, roll, stem=0, detail=6):
    # Five tightly cupped lobes. The two skins share a scalloped rim, with
    # normals curling around each petal separately. Recess the throat in amber.
    right = (cos(a), 0, -sin(a))
    face = (sin(a) * cos(tilt), sin(tilt), cos(a) * cos(tilt))
    up = cross(face, right)

    def local(x, y, z):
        return add(p, mul(right, x * r), mul(up, y * r), mul(face, z * r))

    if stem:
        q = add(p, mul(face, -r * 0.13))
        spin(q, [(0.009, -stem, BASE, 0), (0.006, 0, BODY, 0)], 3)
    back = point(local(0, 0, -0.26), mul(face, -1), mix(c, '8f4757', 0.36), 0.09)
    front = point(p, face, mix(c, 'd66136', 0.48), 0.14)
    edge = []
    # Rounded arcs centred 0.61 radii from the heart, pinched at the seams.
    for i in range(5):
        b = tau * i / 5 + roll
        for j in range(detail):
            t = (j / detail - 0.5) * 3.96
            x, y = 0.61 + 0.4 * cos(t), 0.411 * sin(t)
            if j == 0:
                x, y = 0.411, -0.2986
            u = x * cos(b) - y * sin(b)
            v = x * sin(b) + y * cos(b)
            z = 0.17 + 0.06 * cos(3 * b) + 0.1 * abs(sin(t))
            normal = add(mul(face, 0.68), mul(right, cos(b + t)), mul(up, sin(b + t)))
            paint = mix(c, 'ae4659', 0.21) if not j else mix(c, 'fff4d6', 0.12 * max(0, cos(t)))
            edge.append(point(local(u, v, z), normal, paint, 0.135))
    strip([[back], edge, [front]])
    n = 10 if detail >= 7 else 8
    button = [(0.318 * r, 0.077 * r, 'e18021', 0.25), (0, 0.41 * r, 'ffda5a', 1)]
    if detail >= 7:
        button.insert(1, (0.26 * r, 0.31 * r, 'f2b23a', 0.92))
    spin(p, button, n, g=0.22, axis=face)


def fan(row, reverse=False):
    if reverse:
        row = row[::-1]
    for i in range(2, len(row)):
        mesh['indices'].extend([row[0], row[i - 1], row[i]])


def rect(p, w, h, d, c, ink=False, u=X, v=Y, g=0):
    n = cross(u, v)
    a, b, e = mul(u, w / 2), mul(v, h / 2), mul(n, d / 2)
    for normal, along, across, offset in [(u, b, e, a), (v, e, a, b), (n, a, b, e)]:
        for sign in (-1, 1):
            col = mix(c, '844231', 0.13) if normal == v and sign < 0 else c
            fan(
                [
                    point(add(p, mul(offset, sign), mul(along, i), mul(across, j)), mul(normal, sign), col, g, ink)
                    for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
                ],
                sign < 0,
            )


def face(p, w, h, c, n=Z, u=X, count=10, g=0.04):
    v = cross(n, u)
    fan([point(add(p, mul(u, w * cos(a)), mul(v, h * sin(a))), n, c, g) for a in angles(count)])


def angles(n):
    return [i * tau / n for i in range(n)]


def sphere(p, r, c, n=9, rings=4, ink=False, g=0):
    spin(
        p,
        [
            (
                0 if j in (0, rings) else r * sin(pi * j / rings),
                -r * cos(pi * j / rings),
                mix('753e35', c, 0.68 + 0.32 * j / rings),
                -cos(pi * j / rings) / max(0.01, sin(pi * j / rings)),
            )
            for j in range(rings + 1)
        ],
        n,
        ink,
        g,
    )


def out(a):
    return sin(a), 0, cos(a)


def right(a):
    return cos(a), 0, -sin(a)


def loc(a, x, y, z):
    return add(mul(right(a), x), mul(Y, y), mul(out(a), z))


def fence():
    part('fence')
    wood = 'c88a4a'
    for x in [-0.6, 0.6]:
        # Preserve the post and dome. Omit their buried end caps.
        spin((x, 0, 0), [(0.08, -0.005, 'a86a34', 0), (0.07, 0.845, 'a86a34', 0)], 8, True)
        spin(
            (x, 0, 0),
            [(0.06, 0.8, wood, -1), (0.085, 0.86, wood, 0), (0.06, 0.92, wood, 1), (0, 0.945, wood, 1)],
            6,
            True,
        )
    for y in [0.32, 0.6]:
        rect((0, y, 0.06), 1.25, 0.09, 0.05, wood, True)
    for x, h, tilt in [(-0.3, 0.826, -0.025), (0, 0.844, 0.012), (0.3, 0.821, 0.028)]:

        def pt(u, y, z, x=x, tilt=tilt):
            return x + u + tilt * (y - 0.42), y - u * tilt, z

        rows = []
        # Cross-section of a single thick picket. The planar back is against the rails.
        for z, r, nz in [(0.08, 0.085, -0.44), (0.124, 0.085, 0.25), (0.144, 0.065, 7)]:
            row = []
            for i in range(9):
                a = pi * (i - 1) / 6
                u, y = (
                    (r * cos(a), h - 0.085 + r * sin(a))
                    if 0 < i < 8
                    else ((1 if i == 0 else -1) * r, 0.12 + 0.085 - r)
                )
                col = mix(wood, 'ffda89', 0.16 * max(0, sin(a))) if i not in (0, 8) else 'a56737'
                row.append(point(pt(u, y, z), (cos(a), sin(a), nz), col, 0, True))
            rows.append(row)
        strip(rows)
        fan(rows[0], True)
        fan(rows[-1])
        for y in (0.32, 0.6):
            face(pt(0, y, 0.145), 0.018, 0.018, '75442d', count=7)


def pebble(a, p, w, h, d, c, seed):
    # Irregular water-worn caps grow out of the dark mortar bed. The hidden
    # backs end under the wall, with no back faces or separate hull to shade.
    rows = []
    for scale, z, nz in [(1, -0.05, 0.05), (0.765, 0.71, 0.78)]:
        row = []
        for t in angles(7):
            u, v = cos(t), sin(t)
            k = scale * (1 + 0.075 * cos(3 * t + seed))
            x = w * k * (u + 0.12 * sin(seed) * v)
            y = h * k * (v + 0.08 * cos(seed) * u)
            normal = add(mul(right(a), u), mul(Y, v), mul(out(a), nz))
            col = mix(c, '8f5b4f', 0.35 * (1 - z) + 0.23 * max(0, -v))
            row.append(point(add(p, loc(a, x, y, z * d)), normal, col, 0.025))
        rows.append(row)
    strip(rows + [[point(add(p, mul(out(a), d)), out(a), mix(c, 'ffebc6', 0.16), 0.025)]])


def river(a, x, r, w, h, depth, i, n):
    # Two rounded shoulders, buried at the bottom and along the back.
    # The normal follows the compressed ellipsoid, with a little bounce
    # on the crown and warm ambient occlusion close to the grass line.
    paint = mix('cdb79a', 'b3a2ac', 0.5 + 0.49 * sin(i * 7.73))
    low = 0.075 + 0.028 * cos(i * 3.5)
    rows = []
    profile = [(1, -0.13), (0.726, 0.735)]
    if n > 11:
        profile = [(1, -0.13), (0.89, 0.51), (0.562, 0.859)]
    for radius, z in profile:
        row = []
        for j in range(n):
            t = -0.56 + (pi + 1.12) * j / (n - 1)
            u, v = cos(t), sin(t)
            k = radius * (1 + 0.024 * sin(i + 3 * t))
            y = low + h * k * (v + u * 0.12 * cos(i * 8))
            if j == 0 or j == n - 1:
                y = min(y, -0.09)
            px = x + w * k * (u + 0.16 * v * sin(i))
            nz = 0.43 if z < 0 else 0.41 + z * 0.94 / radius
            normal = loc(a, 0.66 * u, v * 0.74, nz)
            shade = 0.155 + 0.165 * (1 - z) + 0.27 * max(0, -v)
            row.append(point(loc(a, px, y, r + depth * z), normal, mix(paint, '794d48', shade), 0.018))
        rows.append(row)
    # Only the upper arc breaks the ground. Join its ends below grade.
    grid(rows)
    peak = point(loc(a, x, low + 0.016, r + depth), out(a), mix(paint, '956253', 0.09), 0.018)
    for j in range(n - 1):
        mesh['indices'].extend((rows[-1][j], rows[-1][j + 1], peak))
    mesh['indices'].extend((rows[-1][-1], rows[-1][0], peak))


def foot(round_wall, shop=False):
    if round_wall:
        spin(
            (0, 0, 0),
            [(2.255, -0.11, '886451', 0), (2.229, 0.249, 'ac836c', 0.33), (2.0, 0.29, 'b38b74', 1)],
            28,
            True,
        )
        # The threshold ends just below the door, flush with the step.
        rect((0, 0.134, 2.185), 1.086, 0.327, 0.526, 'bda289', True)
        for i in range(1, 24):
            if i in (4, 20):
                continue  # buried in the larger bushes
            a = tau * i / 24 + 0.019 * sin(9 * i)
            w = 0.353 + 0.062 * sin(5 * i)
            if i in (1, 23):
                a = 0.364 if i == 1 else -0.364
                w = 0.27
            river(
                a,
                0,
                2.187,
                w,
                0.259 + 0.062 * sin(7.77 * i),
                0.228 + 0.018 * cos(6.9 * i),
                i,
                13 if min(i, 24 - i) < 3 else 10,
            )
    else:
        half = 2.18 if shop else 1.982
        top = 0.445 if shop else 0.38
        rect((0, (top - 0.105) / 2, 0), 2 * half, top + 0.105, 3.3, 'a98269', True)
        if not shop:
            rect((0, 0.142, 1.64), 1.07, 0.327, 0.36, 'b69c88', True)
        for side, a in enumerate((0, pi, pi / 2, -pi / 2)):
            n = (8 if shop else 7) if side < 2 else 6
            span = half if side < 2 else 1.65
            step = span * 2 / n
            for j in range(n):
                if not side and not shop and j == 3:
                    continue
                if shop and side == 1 and j in (1, 2, 5, 6):
                    continue  # behind crates and barrels
                i = side * 9 + j + 2
                x = (j - (n - 1) / 2) * step + 0.032 * cos(7 * i)
                w = step * (0.62 + 0.10 * sin(i * 8))
                r = 1.622 if side < 2 else half - 0.036
                depth = (0.176 if shop else 0.213) if side < 2 else 0.24
                h = top - 0.057 + 0.059 * sin(i * 5)
                if not side:
                    if shop and j < 3:
                        h = min(h, 0.31)
                    if not shop and j in (2, 4):
                        x = (-1 if j == 2 else 1) * 0.747
                        h = 0.216 if j == 2 else 0.246
                        w = 0.303
                    if not shop and j in (1, 5):
                        x = (-1 if j == 1 else 1) * 1.21
                        w = 0.286
                        h = 0.27 if j == 1 else 0.322
                river(
                    a,
                    x,
                    r,
                    w,
                    h,
                    depth + 0.016 * sin(7 * i),
                    i,
                    12 if not side and (not shop or j < 3) else 10 if side > 1 else 9,
                )


def plaster(shop):
    half = 2.05 if shop else 1.85
    for a, w, r in [(0, half, 1.55), (pi, half, 1.55), (pi / 2, 1.55, half), (-pi / 2, 1.55, half)]:
        rows = []
        for y in (0.37 if shop else 0.3, 0.77, 2.12, 2.8 if shop else 2.7):
            row = []
            for x in (-w, 0.27 - w, w - 0.27, w):
                k = 0.57 * int(abs(x) == w) + 0.68 * int(y < 0.5 or y > 2.4)
                if shop and not a and x > 0 and y > 2:
                    k += 0.28
                col = mix('ffdaa0', 'cb836e' if y < 0.5 else 'd89484', min(1, k))
                row.append(point(loc(a, x, y, r), out(a), col, 0.105, True))
            rows.append(row)
        grid(rows)


def vine(round_wall):
    # Use the same curve for the stem and the bases of each folded leaf.
    def plant(t):
        y = 0.34 + 2.01 * t
        s = 0.18 * sin(8 * t) + 0.076 * cos(15 * t)
        if round_wall:
            a = 1.48 + 0.19 * t + s * 0.5
            return loc(a, 0, y, wall(y) + 0.013), a
        a = -pi / 2
        return loc(a, -0.82 + 0.54 * t + s, y, 1.863), a

    stem = []
    for i in range(-1 if round_wall else 0, 16):
        p, a = plant(i / 15)
        stem.append(
            [
                point(add(p, loc(a, 0.024 * cos(t), 0, 0.022 * sin(t))), loc(a, cos(t), 0, sin(t)), '54713c')
                for t in angles(3)[::-1]
            ]
        )
    strip(stem)
    for i in range(17):
        p, a = plant(0.119 + i * 0.054)
        sign = (-1) ** i
        size = 0.14 * (1 + 0.18 * sin(3.63 * i)) * (1 - 0.28 * (i / 16) ** 3)
        theta = sign * (1.04 + 0.23 * sin(2 * i))
        col = ['8aca47', '4caa50', '9ccf41', '69ae42'][i % 4]

        def leaf(x, y, z, p=p, a=a, theta=theta, size=size):
            return add(
                p,
                loc(
                    a, (x * cos(theta) + y * sin(theta)) * size, (x * sin(theta) - y * cos(theta)) * size, z * size
                ),
            )

        row = []
        for x, y in [
            (0, 0),
            (-0.36, -0.13),
            (-0.65, 0.04),
            (-0.7, 0.43),
            (-0.52, 0.89),
            (0, 1.59),
            (0.52, 0.89),
            (0.7, 0.43),
            (0.65, 0.04),
            (0.36, -0.13),
        ]:
            n = add(
                out(a), loc(a, x * cos(theta) + (y - 0.4) * sin(theta), x * sin(theta) - (y - 0.4) * cos(theta), 0)
            )
            row.append(
                point(
                    leaf(x, y, 0.025 + y * 0.14),
                    add(n, mul(out(a), -0.86)),
                    mix(col, '245c38', 0.27 if x < 0 else 0.0),
                    0.05,
                )
            )
        strip(
            [
                [point(leaf(0, 0.5, 0.05), mul(out(a), -1), '387436')],
                row,
                [point(leaf(0, 0.46, 0.62), out(a), mix(col, 'c5de58', 0.79), 0.085)],
            ]
        )


def wall(y):
    return 2.05 - (y - 0.35) / 23 + 0.018 * sin(pi * (y - 0.35) / 2.3)


def bush(p, w, h, d, n=16):
    rows = [[point(add(p, (0, -h, 0)), (0, -1, 0), '245638', 0, w > 0.29)]]
    for level, r, slope in [(-0.54, 0.90, -0.5), (0.25, 1, 0.3), (0.733, 0.69, 1.3)]:
        row = []
        for i, a in enumerate(angles(n)):
            k = 0.96 + 0.039 * cos(4 * a) + 0.02 * sin(3 * a)
            f = 0.075 * cos(4 * a) + 0.032 * sin(3 * a)
            col = mix('26633d', '9dcd45', 0.42 + 0.43 * level + f * 1.6)
            row.append(
                point(
                    add(p, (w * k * r * sin(a), h * (level + f), d * k * r * cos(a))),
                    loc(a, 0.29 * sin(4 * a), slope + f, 1),
                    col,
                    0.04,
                    w > 0.29,
                )
            )
        rows.append(row)
    strip(rows + [[point(add(p, (0, h, 0)), Y, 'a4cd58', 0.04, w > 0.29)]])


def house_a():
    part('house_a_body')
    spin(
        (0, 0, 0),
        [
            (wall(y), y, c, s)
            for y, c, s in [
                (0.28, 'd58f68', -0.1),
                (0.63, 'ffd293', 0),
                (1.39, 'ffdda2', 0.03),
                (2.12, 'ffcc92', 0.09),
                (2.63, 'bd8091', 0.15),
            ]
        ],
        32,
        True,
        0.106,
    )
    # Recess the wall locally behind the round door's bevel.
    for i in range(0, len(mesh['POSITION']), 3):
        x, y, z = mesh['POSITION'][i : i + 3]
        if z > 1.9 and abs(x) < 0.42 and y < 2.3:
            mesh['POSITION'][i + 2] = min(z, 1.942)
    foot(True)
    for a, y, r in [(0.65, 1.12, 0.34), (-0.7, 1.12, 0.3), (pi + 0.45, 1.15, 0.3), (-1.62, 1.15, 0.28)]:
        rect(loc(a, 0, y - r - 0.065, wall(y) + 0.045), 1.55 * r, 0.079, 0.205, 'a5683c', True, right(a))
        rect(loc(a, 0, y - r - 0.044, wall(y) + 0.065), 1.65 * r, 0.029, 0.215, 'd59751', False, right(a))
    for a, y in [(1.09, 1.69), (2.26, 0.8), (-1.99, 1.57)]:
        for u, v, k in [(0, 0, 1), (0.16, 0.037, 0.66), (0.068, 0.109, 0.75)]:
            pebble(
                a + u / 2, loc(a + u / 2, 0, y + v, wall(y + v) - 0.03), 0.105 * k, 0.061 * k, 0.054, 'edd0b8', a
            )
    vine(True)
    for s in [-1, 1]:
        # Closed lobes grow out of a lower cushion. Keep the underside
        # inside the grass and the outer leaves inside the two colliders.
        for x, y, z, w, h, d, n in [
            (1.75, 0.253, 1.35, 0.45, 0.461, 0.44, 15),
            (2.15, 0.196, 0.85, 0.31, 0.366, 0.309, 12),
            (1.65, 0.555, 1.384, 0.285, 0.312, 0.288, 11),
            (1.954, 0.453, 1.322, 0.238, 0.294, 0.231, 10),
            (2.14, 0.431, 0.89, 0.226, 0.231, 0.232, 10),
            (1.87, 0.343, 1.573, 0.193, 0.267, 0.184, 9),
        ]:
            bush((s * x, y, z), w, h, d, n)
        for x, y, z, a in [(1.743, 0.563, 1.616, 0.12), (2.088, 0.492, 1.439, 1.03), (2.284, 0.43, 1.012, 0.97)]:
            for sign in (-1, 1):
                p = (s * x, y, z)
                d = unit(loc(s * a, 0.42 * sign, 0.61, 0.43))
                spin(
                    p,
                    [(0, -0.083, '497d36', -1), (0.06, 0.034, '82bf40', 0.1), (0, 0.129, 'c2df67', 1)],
                    6,
                    axis=d,
                    g=0.052,
                )
    # Spots sit just proud of the ellipsoid, with their outer rims sunk
    # through the underlying faceted cap. No pale outline over the silhouette.
    for a, p, r in [
        (0.62, 1.86, 0.44),
        (-0.68, 1.75, 0.48),
        (1.39, 2.23, 0.26),
        (-1.16, 2.18, 0.2),
        (0.3, 1, 0.45),
        (1.6, 0.6, 0.38),
        (-1.5, 0.75, 0.4),
        (-0.6, 0.35, 0.3),
        (0.9, 0.25, 0.32),
        (-0.2, 1.3, 0.28),
        (2.34, 1.28, 0.27),
        (-2, 1.9, 0.32),
        (0.4, 2.3, 0.3),
        (3.4, 0.9, 0.36),
        (4.04, 0.63, 0.27),
        (2.78, 1.92, 0.39),
        (-2.76, 1.57, 0.3),
    ]:
        t = p * 0.62
        o = loc(a, 0, 2.45 + 2.124 * cos(t), 2.95 * sin(t))
        n = unit(loc(a, 0, cos(t) / 0.72, sin(t)))
        u = right(a)
        v = cross(n, u)
        rows = []
        for size, z in [(1, -0.102), (0.91, 0.013)]:
            row = []
            for b in angles(14 if r > 0.33 else 11):
                tangent = add(mul(u, cos(b)), mul(v, sin(b)))
                row.append(
                    point(
                        add(o, mul(tangent, r * size), mul(n, z)),
                        add(n, mul(tangent, 0.48 * size)),
                        'ffedd4',
                        0.07,
                    )
                )
            rows.append(row)
        strip(rows + [[point(add(o, mul(n, 0.057)), n, 'fff8e4', 0.07)]])


def timber(a, path, w, r):
    # Bevelled oak. The back is let into the plaster. At each end the
    # visible peg is centred on the intersection with the rail or post.
    rows = []
    for i, (x, y) in enumerate(path):
        lo, hi = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
        tangent = unit(loc(a, hi[0] - lo[0], hi[1] - lo[1], 0))
        side = cross(tangent, out(a))
        row = []
        for dx, z, s, t in [
            (w, -0.04, 1, 0),
            (w, 0.063, 1, 0.16),
            (w - 0.023, 0.086, 0.16, 1),
            (-w + 0.023, 0.086, -0.16, 1),
            (-w, 0.063, -1, 0.16),
            (-w, -0.04, -1, 0),
        ]:
            p = add(loc(a, x, y, r + z), mul(side, dx))
            c = '8a5a30' if z == 0.086 else '713d28'
            row.append(point(p, add(mul(side, s), mul(out(a), t)), c, 0.045))
        rows.append(row[::-1])
    grid(rows)
    fan(rows[0], True)
    fan(rows[-1])


def house_b():
    part('house_b_body')
    foot(False)
    plaster(False)
    for a, w, r in [(pi, 1.85, 1.55), (pi / 2, 1.55, 1.85), (-pi / 2, 1.55, 1.85)]:
        for y in [0.48, 2.66]:
            timber(a, [(-w, y), (w, y)], 0.08, r)
        if a == pi:
            continue
        side = -1 if a > 0 else 1
        path = [
            (side * (0.165 + 1.335 * t + 0.105 * sin(pi * t)), 0.49 + t * 2.0) for t in (0, 0.2, 0.4, 0.6, 0.8, 1)
        ]
        timber(a, path, 0.078, r + 0.019)
        for x, y in [path[0], path[-1]]:
            spin(
                loc(a, x, y, r + 0.094),
                [(0.052, 0, '72472b', 0.32), (0.045, 0.037, 'daa361', 2), (0, 0.038, 'd09450', 1)],
                9,
                axis=out(a),
            )
    vine(False)


def cloth(segments, depth):
    # The same fold line runs down both faces. Bridge them a column at
    # a time along the cuffs and hem so the stitching follows every fold.
    for (top, col), (bottom, _) in pairwise(segments):
        for side in (-1, 1):
            rows = []
            for curve in (top, bottom):
                row = []
                for i, p in enumerate(curve):
                    left, right = curve[max(i - 1, 0)], curve[min(i + 1, len(curve) - 1)]
                    dx, dz = right[0] - left[0], right[2] - left[2]
                    shade = 0.125 * (i % 2 == 0) + 0.033 * (side < 0)
                    row.append(
                        point(
                            add(p, (0, 0, side * depth)),
                            (-side * dz, 0, side * dx),
                            mix(col, 'bd795a', shade),
                            0.15,
                            True,
                        )
                    )
                rows.append(row)
            grid(rows, side > 0)

        def seam(curve, n, reverse, col=col):
            grid(
                [
                    [point(add(p, (0, 0, d)), n, mix(col, 'c87964', 0.19), 0.12, True) for p in curve]
                    for d in (-depth, depth)
                ],
                reverse,
            )

        for i in (0, -1):
            delta = add(bottom[i], mul(top[i], -1))
            sign = 1 if i == 0 else -1
            seam((top[i], bottom[i]), mul(cross(delta, Z), sign), i != 0)
        if top is segments[0][0]:
            seam(top, Y, True)
        if bottom is segments[-1][0]:
            seam(bottom, mul(Y, -1), False)


def laundry():
    part('laundry')

    # Coordinates relative to the post tops, X scaled to the distance between them.
    def at(x):
        return -0.035 - 0.11 * (1 - 4 * x * x)

    def pin(x):
        rect((x, at(x) + 0.008, 0), 0.016, 0.092, 0.054, 'd69147', False, g=0.09)
        for side in (-1, 1):
            fan(
                [
                    point((x + u, at(x) + v, side * 0.028), (0, 0, side), '81482a')
                    for u, v in [(-0.008, -0.005), (0.008, -0.005), (0.008, 0.011), (-0.008, 0.011)]
                ],
                side < 0,
            )

    strip(
        [
            [
                point((x, at(x) + 0.013 * cos(a), 0.013 * sin(a)), (0, cos(a), sin(a)), 'ffdc93', 0.11)
                for a in angles(4)
            ]
            for x in (i / 9 - 0.5 for i in range(10))
        ]
    )
    first = len(mesh['_INK'])
    pink, sky, yellow = 'f5a9c4', '9cc8ec', 'ffd98a'
    cream = 'fff9e3'

    def garment(x, rows, n=5):
        parts = []
        for y, w, c, shift in rows:
            row = []
            for i in range(n):
                t = 2 * i / (n - 1) - 1
                u = x + shift + w * t
                row.append((u, at(u) - y - 0.022 * (1 - t * t) * y * 2, 0.011 * sin(5 * t + 0.9) + 0.13 * y * y))
            parts.append((row, c))
        cloth(parts, 0.011)

    garment(
        0.055,
        [
            (0, 0.081, sky, 0),
            (0.212, 0.081, cream, 0),
            (0.237, 0.081, sky, 0),
            (0.269, 0.082, cream, 0),
            (0.294, 0.082, sky, 0),
            (0.343, 0.082, sky, 0),
        ],
        5,
    )
    for x in [-0.008, 0.118]:
        pin(x)
    for x in (0.187, 0.277):
        garment(
            x,
            [
                (0, 0.027, pink, 0),
                (0.04, 0.027, cream, 0),
                (0.157, 0.024, pink, 0),
                (0.186, 0.035, cream, 0.01),
                (0.223, 0.035, cream, 0.013),
                (0.237, 0.022, pink, 0.016),
            ],
            3,
        )
        pin(x)
    # Bell sleeves taper back into the body. A gathered hood is folded over the neckline.
    garment(
        -0.171,
        [
            (0, 0.073, yellow, 0),
            (0.077, 0.128, cream, 0),
            (0.114, 0.119, yellow, 0),
            (0.123, 0.07, yellow, 0),
            (0.299, 0.079, cream, 0),
            (0.323, 0.079, yellow, 0),
        ],
        5,
    )
    for x in (-0.234, -0.108):
        pin(x)
    p = (-0.171, at(-0.171) - 0.031, 0)
    for s in [-1, 1]:
        rows = []
        for k, z in [(1, 0), (0.86, 0.057), (0.63, 0.059)]:
            row = []
            for a in angles(12):
                dx = cos(a) * 0.054 * (1 + 0.28 * sin(a))
                dy = sin(a) * 0.092
                normal = (cos(a), sin(a), s * 0.49) if k == 1 else (cos(a) * 0.27, sin(a) * 0.27, s)
                row.append(
                    point(add(p, (k * dx, k * dy, s * z)), normal, mix('ffb047', 'fff3b7', 0.43 + 0.38 * k), 0.17)
                )
            rows.append(row[::s])
        strip(rows)
        edge = [point(mesh['POSITION'][v * 3 : v * 3 + 3], (0, 0, s), 'ce722f', 0.12) for v in rows[-1]]
        strip([edge, [point(add(p, (0, -0.009, s * 0.032)), (0, 0, s), '883e27', 0.086)]])
        for sign in (-1, 1):
            # Ties tuck into the folded fabric at the base of the hood.
            spin(
                add(p, (0.009 * sign, -0.081, s * 0.03)),
                [(0.005, -0.077, 'eda04b', -0.5), (0.004, 0.037, 'fffada', 0.5)],
                4,
                g=0.16,
                axis=unit((-0.14 * sign, 1, 0.15 * s)),
            )
    for k in range(first * 3, len(mesh['POSITION']), 3):
        x = mesh['POSITION'][k]
        u = 0.235 + 0.714 * x
        mesh['POSITION'][k] = u
        mesh['POSITION'][k + 1] += at(u) - at(x)


def grid(rows, rev=False):
    for a, b in pairwise(rows):
        for j in range(len(a) - 1):
            fan([a[j], a[j + 1], b[j + 1], b[j]], rev)


def roof():
    # A continuous rounded hipped shell, with a shadow under the eaves.
    # Four rows of individually cupped, overlapping terracotta tiles follow it.
    def on(t, a, bump=0):
        u, v = sin(a), cos(a)
        f = (u**6 + v**6) ** (-1 / 6)
        x, z = u * f, v * f
        y = 2.94 + 1.04 * sin(t * 1.39)
        n = unit((x**5, 1.4 * sin(t * 1.39), z**5))
        return add(
            (x * (2.35 - 1.38 * (1 - cos(t * 1.45))), y, z * (1.9 - 1.28 * (1 - cos(t * 1.45)))), mul(n, bump)
        ), n

    rows = []
    for t, b, color in [
        (-0.16, -0.18, '823c32'),
        (-0.12, -0.04, 'a8553c'),
        (0, 0, 'cd603e'),
        (0.51, 0, 'ae5038'),
        (1, 0, 'd9774a'),
    ]:
        row = []
        for a in angles(32):
            p, n = on(t, a, b)
            row.append(point(p, n, color, 0.045, True))
        rows.append(row)
    strip(rows)
    # Fan from the centres. On each flat eave a boundary vertex can
    # be collinear with the next two after meshopt position rounding.
    for ring, y, sign, c in [(rows[0], 2.71, -1, '823c32'), (rows[-1], 3.967, 1, 'd9774a')]:
        pole = point((0, y, 0), mul(Y, sign), c, 0.045, True)
        strip([[pole], ring] if sign < 0 else [ring, [pole]])
    for j, n in enumerate([26, 24, 20, 16]):
        for i in range(n):
            c = ['d9774a', 'e58350', 'f09a68', 'da6944', 'eb8752'][(i * 11 + j * 3 + i * j) % 5]
            a = (i + j * 0.43) * tau / n
            base = j / 4 - 0.047
            # Rolled lip, convex lit face and a dark reveal at the bottom.
            tile = []
            for q, r, b, f in [(-0.01, 0.96, -0.01, 0.54), (0.005, 1, 0.075, 0.04), (0.255, 1, 0.016, 0.35)]:
                row = []
                for u in (-1, -0.54, 0, 0.54, 1) if j < 2 else (-1, -0.33, 0.33, 1):
                    fall = (1 - u * u) * (0.046 + 0.008 * sin(i * 7 + j)) if q < 0.1 else 0
                    t = base + q - fall + 0.009 * cos(a * 9)
                    p, normal = on(t, a + u * r * pi / n, b + 0.04 * (1 - u * u))
                    light = mix(c, 'ffb875', 0.27 * (1 - u * u))
                    row.append(
                        point(
                            p,
                            add(normal, mul(right(a), u * 0.41), mul(Y, -0.36 if q < 0 else 0)),
                            mix(light, '8e422f', f + 0.16 * abs(u)),
                            0.065,
                        )
                    )
                tile.append(row)
            grid(tile)
            for k in (0, -1):
                fan([rr[k] for rr in tile], k != 0)


def ear(side):
    # Curved ears rooted deep into the roof. Split paint at the pink inset.
    profile = [
        (3.32, 1.23, 0.59, 0.38),
        (3.85, 1.30, 0.59, 0.39),
        (4.10, 1.375, 0.50, 0.345),
        (4.45, 1.51, 0.33, 0.256),
        (4.77, 1.62, 0.152, 0.137),
        (4.89, 1.644, 0.077, 0.084),
    ]

    def pt(j, a):
        y, x, r, d = profile[j]
        p = (side * x + r * sin(a), y, 0.69 + d * cos(a))
        n = (sin(a), 0.45 - 0.23 * side * sin(a), cos(a))
        return p, n

    rows = []
    for j in range(len(profile)):
        row = []
        for a in angles(16):
            p, n = pt(j, a)
            row.append(point(p, n, mix('b65436', 'ffac64', j / 5), 0.06, True))
        rows.append(row)
    strip(rows + [[point((1.65 * side, 4.93, 0.69), Y, 'ffbf7c', 0.07, True)]])
    patch = []
    for j, spread in [(1, 0.63), (2, 0.87), (3, 0.76), (4, 0.23)]:
        row = []
        for u in (-1, -0.56, 0, 0.56, 1):
            p, n = pt(j, spread * u)
            row.append(
                point(
                    add(p, (0, 0.025 * (1 - u * u), 0.012)),
                    n,
                    mix('ec7b7f', 'ffc0b5', 0.2 + 0.19 * j - 0.18 * abs(u)),
                    0.12,
                )
            )
        patch.append(row)
    grid(patch)


def awning():
    # The broad canvas folds continue over the rolled edge and down to
    # each arc of the valance. Give the underside its own warm bounce.
    for i in range(7):
        c = '58b75e' if i % 2 == 0 else 'fff8df'
        skins = []
        for s in [-1, 1]:
            rows = []
            for j, (z, y, k) in enumerate(
                [(1.48, 2.8, 0), (2.11, 2.525, 0.72), (2.55, 2.445, 1), (2.66, 2.39, 1), (2.68, 2.25, 1)]
            ):
                row = []
                for u in range(6):
                    t = u / 5
                    x = -1.018 + (i + t) * 3.036 / 7
                    arch = sin(pi * t)
                    drop = 0 if j < 4 else 0.147 * arch**0.59
                    p = (
                        x,
                        y - drop + (k * 0.035 * arch if j < 4 else 0) + s * (0.018 if j < 3 else 0),
                        z + (k * 0.027 * arch + s * 0.017 if j >= 3 else 0),
                    )
                    n = mul((-0.26 * cos(pi * t), 1 if j < 3 else 0.24 if j == 3 else 0, 0.35 if j < 3 else 1), s)
                    color = mix(c, 'a45c3a', 0.22 * (1 - arch) + (0.1 if s < 0 else 0))
                    row.append(point(p, n, color, 0.12))
                rows.append(row)
            grid(rows, s > 0)
            skins.append(rows)
        grid([skins[0][-1], skins[1][-1]], True)
        for u in (0, 5):
            if (u == 0 and i == 0) or (u == 5 and i == 6):
                grid([[r[u] for r in skin] for skin in skins], u == 5)
    rect((0.5, 2.329, 2.586), 3.015, 0.092, 0.081, '804327', True)
    for x in (-0.95, 1.95):
        spin((x, 2.26, 2.6), [(0.068, -0.046, 'a5642d', 0), (0.075, 0.028, 'ffca65', 0.3)], 10)


def shop_shell():
    part('shop_shell')
    for sign, path in (
        (1, [(0.38, -0.67), (0.68, -0.49), (0.9, -0.5), (1.18, -0.79), (1.45, -0.9), (1.72, -0.69), (1.95, -0.3)]),
        (-1, [(0.39, -0.49), (0.71, -0.72), (1, -0.8), (1.25, -0.68), (1.6, -0.3)]),
    ):
        rows = []
        for y, z in path:
            rows.append(
                [
                    point((sign * 2.062 + 0.018 * cos(a), y, z + 0.018 * sin(a)), (cos(a), 0, sin(a)), '588236')
                    for a in angles(3)[::-1]
                ]
            )
        strip(rows)
    plaster(True)
    foot(False, True)
    roof()
    for s in (-1, 1):
        ear(s)
    awning()
    for x in (2.61, 2.83):
        rect((x, 2.65, 1.4), 0.029, 0.176, 0.034, '704331')


def counter():
    # Recessed oak case with individually coloured honey boards.
    rect((0.55, 0.24, 2.55), 2.2, 0.525, 0.45, '92512c', True, g=0.08)
    for i in range(9):
        x = 0.55 + (i - 4) * 0.242
        fan(
            [
                point((x + dx, y, 2.778), Z, ['d9a868', 'c5874e', 'd99c58'][i % 3], 0.11)
                for dx, y in [(-0.1175, 0.11), (0.1175, 0.11), (0.1175, 0.47), (-0.1175, 0.47)]
            ]
        )
        face((x, 0.272, 2.779), 0.017, 0.017, '75412a', count=8)
        if i not in (0, 8):
            fan(
                [
                    point((x + u, 0.205 + y, 2.779), Z, 'ffdf87' if i % 2 else 'fff3c6', 0.24)
                    for u, y in [(0.042, 0), (0, 0.049), (-0.042, 0), (0, -0.049)]
                ]
            )
    for y in [0.117, 0.463]:
        rect((0.55, y, 2.793), 2.21, 0.05, 0.04, '168a85', g=0.13)
    # A quarter-round nosing, with the runner turned down over the front.
    rows = []
    for x in (-0.63, 1.73):
        row = []
        for z, y, nz, ny in [
            (2.26, 0.5, -1, -1),
            (2.26, 0.57, -1, 1),
            (2.8, 0.57, 0, 1),
            (2.828, 0.562, 0.6, 0.8),
            (2.84, 0.536, 1, 0),
            (2.829, 0.509, 0.7, -0.7),
            (2.801, 0.5, 0, -1),
        ]:
            row.append(point((x, y, z), (0, ny, nz), 'e9b770' if y > 0.51 else 'b97540', 0.12, True))
        rows.append(row)
    strip(rows)
    fan(rows[0], True)
    fan(rows[-1])
    for z in [2.4, 2.63]:
        fan(
            [
                point((x, 0.571, y), Y, '955738')
                for x, y in [(-0.61, z), (1.71, z), (1.71, z - 0.007), (-0.61, z - 0.007)]
            ]
        )
    for i in range(9):

        def layer(y, z, n, drop=0, i=i):
            return [
                (0.55 + (i - 4 + t / 5 - 0.5) * 0.254, y - drop * sin(pi * t / 5) ** 0.61, z, n) for t in range(6)
            ]

        def band(a, b, c):
            grid([[point((x, y, z), n, c, 0.16) for x, y, z, n in row] for row in (a, b)])

        a = layer(0.573, 2.8, Y)
        b = layer(0.557, 2.851, Z)
        c = layer(0.436, 2.852, Z, 0.084)
        d = layer(0.41, 2.852, Z, 0.084)
        band(b, a, '219d93')
        band(c, b, '168b89')
        band(d, c, 'fff1bf')
    fan(
        [
            point((x, 0.573, z), Y, '219d93', 0.16)
            for x, z in [(-0.593, 2.8), (1.693, 2.8), (1.693, 2.35), (-0.593, 2.35)]
        ]
    )


def goods():
    p = (-0.383, 0.571, 2.46)
    spin(
        p,
        [
            (0, 0, 'aa5625', -1),
            (0.145, 0, 'b96128', -0.7),
            (0.182, 0.053, 'd27b29', 0),
            (0.165, 0.116, 'ee9a36', 0.57),
            (0.122, 0.162, 'ffbd62', 1.3),
            (0, 0.193, 'ffdc8f', 1),
        ],
        16,
        True,
        0.15,
    )
    # Three curved scoring cuts on the dome.
    for x in [-0.077, 0, 0.077]:
        rows = []
        for i in range(5):
            t = i / 2 - 1
            row = []
            for j in (-1, 0, 1):
                dx = x + t * 0.03 + 0.024 * (1 - 0.81 * t * t) * j
                dz = t * (0.124 if x else 0.146)
                y = 0.202 - 0.29 * hypot(dx, dz)
                if hypot(dx, dz) > 0.116:
                    y = 0.162 - (hypot(dx, dz) - 0.122) * 1.04 + 0.008
                row.append(point(add(p, (dx, y, dz)), (dx, 0.18, dz), '8a341b' if j == 0 else 'fff0ac', 0.1))
            rows.append(row)
        grid(rows, True)
    jar = (-0.072, 0.571, 2.47)
    spin(
        jar,
        [
            (0, 0, '944528', -1),
            (0.078, 0, 'be5218', -0.54),
            (0.098, 0.049, 'ed8715', 0),
            (0.098, 0.144, 'ffaf1a', 0),
            (0.073, 0.18, 'ffcf38', 1),
            (0, 0.19, 'cf7521', 1),
        ],
        12,
        True,
        0.23,
    )
    spin(jar, [(0.103, 0.164, 'af4530', 0.2), (0.081, 0.218, 'fa7356', 1), (0, 0.219, 'ff9572', 1)], 12, g=0.13)
    spin(jar, [(0.094, 0.195, 'ffedaf', 0), (0.089, 0.205, 'fff5cd', 0)], 12, g=0.25)
    face((-0.072, 0.67, 2.569), 0.055, 0.046, 'fff6c8', count=12, g=0.26)
    fan(
        [
            point((-0.072 + u, 0.669 + y, 2.57), Z, 'ef7a0d', 0.22)
            for u, y in [(0, 0.034), (-0.023, 0.002), (-0.02, -0.016), (0, -0.027), (0.02, -0.016), (0.023, 0.002)]
        ]
    )
    for i, (x, c, d) in enumerate([(1.161, 'f04979', 'ff9ac4'), (1.369, '359bc9', '82f8ff')]):
        jar = (x, 0.571, 2.489 + i * 0.026)
        spin(
            jar,
            [
                (0, 0, c, -1),
                (0.055, 0, c, -1),
                (0.085, 0.041, c, -0.5),
                (0.089, 0.093, c, 0.18),
                (0.065, 0.143, d, 0.73),
                (0.033, 0.163, 'ccffff', 1),
                (0.032, 0.21, 'd7faff', 0),
                (0, 0.21, 'd7faff', 1),
            ],
            12,
            True,
            0.29,
        )
        spin(jar, [(0.041, 0.192, '946139', 0), (0.044, 0.229, 'd58938', 0), (0, 0.23, 'ffbd67', 1)], 9, g=0.16)
        face((x - 0.033, 0.68, jar[2] + 0.081), 0.014, 0.021, 'fffbf1', count=8, g=0.56)


def door():
    x = -1.4
    # Inset five arch-topped planks between the copper-banded jambs.
    spin((x, 1.85, 1.541), [(0.421, 0.104, '82422a', 0), (0, 0.104, '82422a', 1)], 18, axis=Z)
    rect((x, 1.136, 1.588), 0.82, 1.421, 0.119, '894329')
    for i in range(5):
        l = x + (i - 2.5) * 0.17
        r = l + 0.17
        col = ['a76337', 'bd7540', 'ac6335'][i % 3]
        fan(
            [
                point((u, y, 1.657), Z, c, 0.072)
                for u, y, c in [
                    (l, 0.43, '82412e'),
                    (r, 0.43, '82412e'),
                    (r, 1.85 + sqrt(max(0, 0.425**2 - (r - x) ** 2)), col),
                    (l, 1.85 + sqrt(max(0, 0.425**2 - (l - x) ** 2)), col),
                ]
            ]
        )
        if i:
            top = 1.85 + sqrt(0.425**2 - (l - x) ** 2)
            rect((l, (top + 0.432) / 2, 1.66), 0.012, top - 0.432, 0.011, '6f3828')
    rows = []
    for u, y, nx, ny in (
        [(0.443, 0.439, 1, 0)]
        + [(0.443 * cos(a), 1.85 + 0.443 * sin(a), cos(a), sin(a)) for a in [pi * j / 20 for j in range(21)]]
        + [(-0.443, 0.439, -1, 0)]
    ):
        row = []
        for r, z, n in [
            (-0.072, 1.54, -1),
            (-0.072, 1.686, -1),
            (-0.048, 1.72, -0.27),
            (0.051, 1.72, 0.24),
            (0.072, 1.684, 1),
            (0.072, 1.54, 1),
        ]:
            row.append(
                point(
                    (x + u + r * nx, y + r * ny, z),
                    (nx * n, ny * n, 0.11 if abs(n) == 1 else 1),
                    '783b2b' if abs(n) == 1 else '955039',
                    0.06,
                    True,
                )
            )
        rows.append(row)
    grid(rows)
    fan(rows[0], True)
    fan(rows[-1])
    for s in [-1, 1]:
        for y in [0.51, 1.848]:
            rect((x + s * 0.443, y, 1.64), 0.167, 0.076, 0.183, 'df9842', g=0.13)
    for y in [0.72, 1.4]:
        rect((x - 0.264, y, 1.69), 0.31, 0.069, 0.067, '47334a', g=0.05)
        for a in [-0.34, -0.174]:
            face((x + a, y, 1.725), 0.019, 0.019, 'ffcd66', count=7, g=0.25)
    sphere((x + 0.269, 1.118, 1.701), 0.066, 'ffbc42', 10, 5, True, 0.27)
    p = (x, 1.842, 1.66)
    spin(
        p,
        [(0.215, -0.02, '86351f', 0), (0.209, 0.053, 'f5b94e', 0.2), (0.182, 0.069, 'ffdc7a', 1)],
        24,
        axis=Z,
        g=0.13,
    )
    face((x, 1.842, 1.725), 0.183, 0.183, '246069', count=24)
    face((x, 1.803, 1.727), 0.084, 0.067, 'ffdb75', count=16, g=0.69)
    for dx in (-0.104, -0.037, 0.037, 0.104):
        face((x + dx, 1.933 - 0.33 * abs(dx), 1.727), 0.029, 0.038, 'ffe68f', count=10, g=0.69)


def pot():
    p = (-2.066, 0.443, 1.608)
    spin(
        p,
        [
            (0.143, 0, '94422b', -0.23),
            (0.182, 0.248, 'e97544', 0),
            (0.208, 0.275, 'aa3b27', 0),
            (0.206, 0.33, 'ff9a65', 0),
            (0.16, 0.343, 'ffbe78', 1),
            (0, 0.337, '71382c', 1),
        ],
        14,
        True,
        0.09,
    )
    bush((-2.066, 0.884, 1.608), 0.251, 0.282, 0.216, 18)
    for i in range(3):
        a = (i - 1) * 0.85
        flower(
            add((-2.066, 1.042 + 0.061 * (i == 1), 1.608), loc(a, 0, 0, 0.17)),
            0.11,
            ['ff7797', 'ffbe53', 'ff87b8'][i],
            a,
            0.63,
            0.6 * i,
            detail=5,
        )


def shop_front():
    part('shop_front')
    counter()
    goods()
    door()
    pot()


if __name__ == '__main__':
    WORK.mkdir(exist_ok=True, parents=True)
    for fn in [house_a, house_b, shop_shell, shop_front, fence, laundry]:
        fn()
        print(
            fn.__name__,
            len(mesh['indices']) // 3,
            'triangles',
            sum(mesh['_INK'][i] for i in mesh['indices']) // 3,
            'ink',
            flush=True,
        )

    def triangles(name):
        return len(pieces[name]['indices']) // 3

    for name, limit in (('house_a_body', 3500), ('house_b_body', 3500), ('fence', 350), ('laundry', 900)):
        assert triangles(name) <= limit, name
    assert triangles('shop_front') + triangles('shop_shell') <= 6000
    for name, data in pieces.items():
        ids = data['indices']
        for i in range(0, len(ids), 3):
            assert len({data['_INK'][j] for j in ids[i : i + 3]}) == 1, name
    path = WORK / 'pieces.json'
    path.write_text(json.dumps(pieces))
    subprocess.run(['node', HERE / 'pack.mjs', path], check=True)
