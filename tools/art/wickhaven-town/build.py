"""Wickhaven in metres. Geometry helpers adapted from tools/art/cottages."""

import json
import subprocess
from itertools import pairwise
from math import cos, hypot, pi, sin, sqrt, tau
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORK = Path.home() / 'starseed-art/work/wickhaven-town'
pieces = {}
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
BASE, BODY = '4f7f3a', '6fa845'


def add(*vs):
    return tuple(map(sum, zip(*vs, strict=True)))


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


def out(a):
    return sin(a), 0, cos(a)


def right(a):
    return cos(a), 0, -sin(a)


def loc(a, x, y, z):
    return add(mul(right(a), x), mul(Y, y), mul(out(a), z))


PLUM, BEAM = '4a3a58', '6e4b58'
HAY, STRAW, DUN = 'd2a45a', 'e3bd74', '976b33'
GOLD, RED, OAK, TEAL = 'ebb049', 'b54e40', '835338', '30a69d'
BOOKS = ['b55d4c', '3fa79a', '8d7fb0', 'e8c46a', 'f4e6c0']


def poly(points, c, n=Z, g=0, ink=False):
    fan([point(p, n, c, g, ink) for p in points])


def tube(path, radii, c, n=6, ink=False, ref=Z):
    rows = []
    for i, p in enumerate(path):
        axis = unit(add(path[min(i + 1, len(path) - 1)], mul(path[max(i - 1, 0)], -1)))
        u = unit(cross(axis, ref))
        v = cross(axis, u)
        row = []
        for a in angles(n):
            d = add(mul(u, cos(a)), mul(v, sin(a)))
            row.append(point(add(p, mul(d, radii[i])), d, c[i] if isinstance(c, list) else c, 0, ink))
        rows.append(row)
    strip(rows)
    fan(rows[0], True)
    fan(rows[-1])


def feelers(y, z, w, h, n):
    # Out of the binding, into a tightening, nearly complete spiral.
    for s in [-1, 1]:
        line = [(0.105, -0.17), (0.16, 0.13), (0.27, 0.42), (0.42, 0.66), (0.60, 0.876)]
        for i in range(11):
            a = 2.05 - i * 0.478
            r = 0.31 - i * 0.013
            line.append((0.83 + r * cos(a), 0.695 + r * sin(a)))
        line.append((0.751, 0.595))
        path = [(s * x * w, y + v * h, z) for x, v in line]
        tube(
            path,
            [0.132 - i * 0.0036 for i in range(len(line))],
            [mix(DUN, STRAW, min(1, 0.18 + i * 0.115)) for i in range(len(line))],
            n,
            True,
        )


def hat(long):
    # Three rolls of straw. Four samples per lock. The outer lip curls under;
    # the recessed land between courses casts a soft baked shadow.
    if long:
        tiers = [(5.53, 4.72), (3.52, 5.54), (1.78, 6.67), (0.18, 8.19)]
    else:
        tiers = [(3.59, 2.33), (1.98, 2.87), (1.02, 3.76), (0.29, 4.89)]

    def ring(r, y):
        if not long:
            q = 2 + 1.25 * min(1, r / 3.59)
            for a in angles(40):
                x, z = sin(a), cos(a)
                d = r / (abs(x) ** q + abs(z) ** q) ** (1 / q)
                yield (x * d, y, z * d * 3.608 / 3.59), unit((x * abs(x) ** (q - 1), 0, z * abs(z) ** (q - 1)))
            return
        # Semicircle around Granny's door, parallel eaves, hipped back.
        t = (5.53 - r) / 5.35
        f = 2 + 0.42 * t
        b = -7.5 + 1.32 * t
        for i in range(24):
            a = pi * (i / 24 - 0.5)
            yield (r * sin(a), y, f + r * cos(a)), out(a)
        for i in range(12):
            yield (r, y, f + (b - f) * i / 12), X
        for i in range(12):
            yield (r * (1 - i / 6), y, b), (0, 0, -1)
        for i in range(12):
            yield (-r, y, b + (f - b) * i / 12), (-1, 0, 0)

    rows = []
    for j, ((r, y), (r1, y1)) in enumerate(pairwise(tiers)):
        # y, outward slope, scallop depth, ridge relief, groove colour
        for radius, level, ny, depth, ridge, col in (
            [(r - 0.23, y + 0.025, -1.9, 0.12, 0.016, '75472d' if not j else '885127')] if not j else []
        ) + [
            (r, y + 0.015, -0.15, 0.204, 0.072, DUN),
            (r - 0.033, y + 0.216, 0.82, 0.154, 0.09, STRAW),
            (
                r1 - 0.18 if j < 2 else r1,
                y1 + 0.023 if j < 2 else y1,
                1.6 if not j else 0.65,
                0,
                0.015,
                'b47d38' if j < 2 else HAY,
            ),
        ]:
            row = []
            for i, (p, d) in enumerate(ring(radius, level)):
                a = i * pi / 2 + j * pi * 0.5
                k = (1 - cos(a)) * 0.5
                drop = depth * (k + 0.075 * sin(1.43 * i))
                if long and 36 <= i <= 48:
                    # The short hip is steep. A deeper overlap seats its rolled edge.
                    if j < 2 and depth == 0:
                        p = add(p, (0, 0, 0.24))
                    drop *= 0.56
                if long and i < 24:
                    drop += 0.14 * sin(pi * i / 24) ** 2 * (1 - j / 2)
                normal = add(d, mul(Y, ny), mul(cross(Y, d), -0.31 * sin(a)))
                paint = mix(
                    col,
                    DUN if col == STRAW else '78472b',
                    (0.38 if col == STRAW else 0.28) * (1 - k) + 0.046 * (1 + cos(i * 0.71)),
                )
                row.append(point(add(p, mul(d, -ridge * (1 - k)), (0, -drop, 0)), normal, paint, 0, True))
            rows.append(row)
    strip(rows)
    fan(rows[0], True)
    if long:
        # Close across the ridge inside the binding without near-collinear triangles.
        strip([rows[-1], [point((0, 8.196, -1.9), Y, HAY, 0, True)]])
    else:
        fan(rows[-1])
    # Rounded rafter tips in the shadow of the hat
    for s in [-1, 1]:
        for x in [-1.88, -0.84, 0.84, 1.88] if not long else [-5, -3, -1, 1]:
            if long:
                p = (4.43 * s, 4.7, x)
                q = (5.25 * s, 4.566, x)
            else:
                p = (x, 2.33, s * 2.44)
                q = (x, 2.244, s * 3.14)
            tube([p, q], [0.117, 0.086], ['673d32', 'a96c40'], 6, False, Y)
    if long:
        for a in [-1.12, -0.48, 0, 0.48, 1.12]:
            tube(
                [add((0, 4.72, 2), mul(out(a), 4.43)), add((0, 4.55, 2), mul(out(a), 5.19))],
                [0.13, 0.10],
                OAK,
                6,
                False,
                Y,
            )
        spin(
            (0, 8.17, -1.9),
            [(0, -4.56, DUN, -1), (0.23, -4.56, DUN, 0), (0.23, 4.56, HAY, 0), (0, 4.56, DUN, 1)],
            10,
            True,
            axis=Z,
        )
        for z in [-6.13, -3.2, -0.8, 2.4]:
            spin(
                (0, 8.17, z),
                [(0.22, -0.12, RED, -1), (0.27, -0.085, RED, 0), (0.27, 0.085, RED, 0), (0.22, 0.12, RED, 1)],
                8,
                axis=Z,
            )
        feelers(8.22, 2.4, 1.55, 0.947, 5)
        feelers(8.22, -6.13, 1.33, 0.86, 4)
    else:
        spin(
            (0, 4.8, 0),
            [
                (0, -0.22, RED, -1),
                (0.47, -0.15, '9f4130', -0.4),
                (0.45, -0.018, RED, 0),
                (0.37, 0.016, RED, 1),
                (0.32, 0.155, HAY, 1),
                (0, 0.218, STRAW, 1),
            ],
            16,
            True,
        )
        feelers(4.9, 0, 1.53, 1.481, 5)


def boards(long):
    # Each bay is a plank with bevels turning into a narrow recessed seam.
    plan = []

    def arc(x, z, r, a, b, n):
        for i in range(n):
            u = a + (b - a) * i / n
            plan.append((add((x, 0, z), mul(out(u), r)), out(u)))

    def line(x, z, a, length, n):
        for i in range(n):
            plan.append((add((x, 0, z), mul(right(a), length * i / n)), out(a)))

    if long:
        arc(0, 2, 4.62, -pi / 2, pi / 2, 26)
        line(4.62, 2, pi / 2, 7.75, 13)
        arc(3.82, -5.75, 0.8, pi / 2, pi, 4)
        line(3.82, -6.55, pi, 7.64, 13)
        arc(-3.82, -5.75, 0.8, pi, 1.5 * pi, 4)
        line(-4.62, -5.75, -pi / 2, 7.75, 13)
    else:
        for j in range(4):
            a = j * pi / 2
            line(*loc(a, -1.4, 0, 2.59)[::2], a, 2.8, 6)
            arc(*loc(a, 1.4, 0, 1.4)[::2], 1.19, a, a + pi / 2, 5)
    for j, ((p, n), (q, m)) in enumerate(pairwise(plan + plan[:1])):
        col = ['b98a5e', 'a37650', 'b98a5e', 'cda074', 'b98a5e', 'b98a5e', 'a37650'][j % 7]
        rows = []
        for y, shade in [(0.16, 0.26), (4.86 if long else 2.49, 0.06)]:
            row = []
            for t, k in [(0, -0.025), (0.067, 0.008), (0.933, 0.008), (1, -0.025)]:
                d = mix(n, m, t)
                paint = mix(col, '602e29', 0.71 if k < 0 else shade)
                normal = add(d, mul(cross(Y, d), (-0.86 if t == 0 else 0.86 if t == 1 else 0)))
                row.append(point(add(mix(p, q, t), mul(d, k), (0, y, 0)), normal, paint))
            rows.append(row)
        for i in range(3):
            fan([rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]])

    # Continuous turned foundation and string course
    def beam(profile, ink):
        rows = []
        simple = [
            (p, n)
            for i, (p, n) in enumerate(plan)
            if not (long and (26 < i < 39 or 43 < i < 56 or 60 < i < 73)) and not (not long and 0 < i % 11 < 6)
        ]
        for y, k, col, ny in profile:
            rows.append([point(add(p, mul(n, k), (0, y, 0)), add(n, (0, ny, 0)), col, 0, ink) for p, n in simple])
        strip(rows)
        fan(rows[0], True)
        fan(rows[-1])

    beam([(-0.10, 0.17, PLUM, 0), (0.205, 0.18, BEAM, 0.05)], True)
    if long:
        beam([(2.705, 0.148, PLUM, -0.2), (2.96, 0.148, BEAM, 0.25)], False)
        for a in [-1.36, -0.72, -0.325, 0.325, 0.72, 1.36]:
            p = add((0, 2.715, 2), mul(out(a), 4.68))
            spin(p, [(0.08, -0.34, PLUM, -0.3), (0.174, 0.023, BEAM, 0)], 5)
        for s in (-1, 1):
            for z in (1.4, -2.55, -5.6):
                spin((s * 4.65, 2.72, z), [(0.075, -0.33, PLUM, -1), (0.18, 0.03, BEAM, 0)], 6)


def rim(p, a, r, t, depth, carved=False):
    # The sleeve seats in the wall all the way around the glass.
    n = out(a)
    profile = [(r + t, -depth, PLUM, 0), (r + t, 0.035, PLUM, 0.10), (r + 0.61 * t, 0.095, BEAM, 1.6)]
    if carved:
        profile.extend(
            [(r + 0.36 * t, 0.097, 'bf8050', 4), (r + 0.12 * t, 0.11, GOLD, 4), (r - 0.25 * t, 0.09, BEAM, 3)]
        )
    profile.extend([(r - 0.66 * t, 0.085, PLUM, 3), (r - t, 0.04, PLUM, 0.5), (r - t, -0.03, OAK, 0)])
    if r < 0.9:
        profile = [profile[0], (r + t, 0.062, BEAM, 1.4), (r - t, 0.073, PLUM, 1.8), (r - t, 0.012, PLUM, 0)]
    elif carved:
        profile = [profile[i] for i in (0, 1, 3, 4, 6, 8)]
    spin(p, profile, 32, axis=n, inner=(len(profile) - 2, len(profile) - 1))


def window(p, a, r, great=False):
    n = out(a)
    u = right(a)

    def at(x, y, z):
        return add(p, loc(a, x, y, z))

    t = 0.16 if great else 0.089
    rim(p, a, r, t, 0.43 if r < 0.46 or great else 0.25, great)
    face(at(0, 0, 0.017), r, r, 'f2b45a', n, u, 32, 0.6)
    for b in angles(8 if great else 4)[: 4 if great else 2]:
        v = add(mul(u, cos(b)), mul(Y, sin(b)))
        w = cross(n, v)
        poly(
            [
                add(p, mul(v, i * (r - t + 0.022)), mul(w, j * 0.035), mul(n, 0.051 + 0.004 * b))
                for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            ],
            PLUM,
            n,
        )
    if great:
        spin(p, [(0.47, 0.066, BEAM, 2), (0.402, 0.068, PLUM, 2)], 24, axis=n)
        face(at(0, 0, 0.077), 0.116, 0.116, GOLD, n, u)
        rect(at(0, -1.124, -0.036), 2.07, 0.106, 0.46, OAK, u=u)
        for i in range(12):
            b = i * pi / 6
            face(at(0.978 * cos(b), 0.978 * sin(b), 0.115), 0.036, 0.036, 'ffda77', n, u, 6)
    else:
        face(at(0, 0, 0.068), 0.059, 0.059, GOLD, n, u, 8)


def moth(z):
    # Domed enamel wings with a little gold eye on each upper lobe.
    for s in [-1, 1]:
        for upper in [True, False]:
            x0, y0, w, h, b = (0.205, 0.087, 0.243, 0.132, 0.46) if upper else (0.148, -0.102, 0.159, 0.104, -0.58)

            def pos(x, y, d, s=s, b=b, x0=x0, y0=y0):
                return s * (x0 + cos(b) * x - sin(b) * y), y0 + sin(b) * x + cos(b) * y + 1.36, z + d

            row = []
            for a in angles(20):
                x = w * cos(a)
                yy = h * sin(a) * (1 + 0.23 * cos(a))
                row.append(
                    point(
                        pos(x, yy, 0.003), (s * cos(a) * 0.52, sin(a) * 0.52, 1), 'ffe5b5' if upper else 'efb975', 0.06
                    )
                )
            strip([row[::s], [point(pos(0, 0, 0.041), Z, 'fff5d6' if upper else 'ffe5ae', 0.07)]])
            if upper:
                spin(
                    pos(0.084, 0, 0.032),
                    [(0.052, -0.021, 'cc7029', 1), (0.043, 0.022, 'ef992f', 3), (0, 0.027, 'ffcb54', 1)],
                    12,
                    axis=Z,
                )
        tube(
            [(s * 0.01, 1.45, z + 0.02), (s * 0.042, 1.545, z + 0.012), (s * 0.095, 1.584, z + 0.003)],
            [0.016, 0.012, 0.008],
            GOLD,
            5,
        )
    spin(
        (0, 1.36, z + 0.017),
        [(0, -0.155, OAK, -1), (0.044, -0.08, 'dc8f2a', -0.25), (0.047, 0.071, GOLD, 0.2), (0, 0.138, 'ffcf6a', 1)],
        10,
    )


def door(long):
    y, z = (1.26, 6.62) if long else (1.18, 2.62)
    p = (0, y, z)
    rim(p, 0, 1.094 if long else 1.027, 0.121, 0.29, long)
    dz = z + (0.055 if long else 0.082)
    face((0, y, dz), 1.027 if long else 1, 1.027 if long else 1, TEAL, count=32, g=0)
    for j in range(-2, 3):
        x = j * 0.348
        h = sqrt(0.962**2 - x * x)
        # Continuous join behind the badge, below its domed enamel.
        poly([(x + i * 0.012, y + j * h, dz + 0.0015) for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]], '277571')
    if long:
        for s in [-1, 1]:
            poly(
                [
                    (s * x, y + v, dz + (0.012 if x else 0.007))
                    for x, v in [
                        (0, 0.028),
                        (0.136, 0.082),
                        (0.322, 0.064),
                        (0.322, 0.424),
                        (0.143, 0.437),
                        (0, 0.382),
                    ][::s]
                ],
                'f4e2bc' if s == 1 else 'fff2d3',
            )
    else:
        moth(dz)
    # Shallow escutcheon on Granny's closed door so the room fully masks it.
    spin(
        (0.66, y - 0.08, dz),
        [(0.077, -0.008, OAK, 0), (0.085, 0.009, GOLD, 0.5), (0.071, 0.02, GOLD, 2), (0, 0.028, 'ffdc77', 1)]
        if long
        else [(0.068, -0.007, OAK, 0), (0.09, 0.052, 'cf8834', -0.2), (0.073, 0.116, GOLD, 1), (0, 0.147, 'ffda70', 1)],
        12,
        axis=Z,
    )
    rect((0, 0.075, z + 0.368), 1.56, 0.15, 0.71, 'aa7350')
    rect((0, 0.14, z + 0.374), 1.62, 0.06, 0.74, 'd79c65')
    for x in [1.75, -1.75] if long else [1.32]:
        ly, lz = (2.35, 7.25) if long else (1.92, 2.98)
        base = 6.18 if long else 2.53
        tube(
            [
                (x, ly - 0.03, base),
                (x, ly + 0.106, base + 0.21),
                (x, ly + 0.18, lz - 0.135),
                (x, ly + 0.155, lz - 0.043),
                (x, ly + 0.095, lz),
                (x, ly - 0.021, lz),
            ],
            [0.05, 0.044, 0.04, 0.036, 0.032, 0.027],
            ['684329', OAK, 'bd833c', 'be8745', OAK, '654139'],
            6,
            False,
            X,
        )
    if long:
        rect((0, 2.59, 6.92), 2.85, 0.14, 1.22, PLUM)
        rect((0, 2.675, 6.93), 2.93, 0.073, 1.17, 'bf7651')
        for s in [-1, 1]:
            tube(
                [(s * 1.22, 2.03, 6.32), (s * 1.22, 2.26, 6.83), (s * 1.22, 2.54, 7.29)],
                [0.102, 0.09, 0.116],
                OAK,
                7,
                False,
                X,
            )


def planter(p, a):
    rect(p, 1.12, 0.208, 0.47, RED, u=right(a))
    rect(add(p, (0, 0.078, 0)), 1.19, 0.068, 0.51, 'e68656', u=right(a))
    for j, c in enumerate(['f6795a', 'fff2c8', 'e96045']):
        q = add(p, loc(a, (j - 1) * 0.324, 0.214 if j != 1 else 0.269, 0.123))
        flower(q, 0.179, c, a, 0.325, j * 0.63, stem=0.18, detail=2)


def shutters(s, y, z):
    a = s * pi / 2
    u = right(a)
    n = out(a)

    def pos(x, h, d):
        return add((s * 4.62, y, z), loc(a, x, h, d))

    def card(x, h, d, w, t, c, g=0):
        poly([pos(x + i * w / 2, h + j * t / 2, d) for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]], c, n, g)

    card(0, 0, 0.042, 1, 1.05, 'f2b45a', 0.6)
    for t in [-1, 1]:
        rect(pos(0, t * 0.535, 0.056), 1.25, 0.116, 0.171, PLUM, u=u)
        card(0.495 * t, 0, 0.057, 0.097, 1.03, PLUM)
        x = 0.847 * t
        rect(pos(x, 0, 0.064), 0.534, 1.142, 0.144, RED, u=u)
        for k in range(4):
            h = [0.233, 0.316, 0.276, 0.251][k]
            card(x + (k - 1.5) * 0.107, h / 2 + 0.02, 0.142, 0.089, h, BOOKS[(k + 1) % 5])
        for j in [0, -0.457, 0.457]:
            card(x, j, 0.147, 0.48, 0.055, '813e39')
    card(0, 0, 0.067, 0.056, 1, PLUM)
    card(0, 0.055, 0.072, 1, 0.054, PLUM)


def loft():
    rect((-2.337, 5.92, -2.4), 2.05, 1.81, 1.94, 'ac7647')
    poly([(-3.363, 6.82, -3.37), (-3.363, 7.61, -2.4), (-3.363, 6.82, -1.43)], 'c28a53', (-1, 0, 0))
    for s in [-1, 1]:
        u = (0, -0.577, s * 0.817)
        rect((-2.489, 7.205, -2.4 + s * 0.645), 1.718, 2.34, 0.2, STRAW, u=u, v=X)
    window((-3.414, 6.26, -2.4), -pi / 2, 0.45)
    for j in range(6):
        rect(
            (-2.2 - min(0.25, j * 0.061), 6.62 + j * 0.35, -5),
            0.8 - j * 0.029,
            0.392,
            0.724,
            ['948075', 'c7a892', 'ac8975'][j % 3],
            True,
        )
    rect((-2.45, 8.66, -5), 0.92, 0.152, 0.92, '795350', True)
    spin(
        (-2.45, 8.72, -5),
        [(0.225, 0, RED, 0), (0.188, 0.269, RED, 0), (0.235, 0.30, RED, 0), (0.226, 0.39, RED, 0), (0, 0.39, PLUM, 1)],
        10,
    )


def house(long):
    part('prop_duskwick_' + ('long' if long else 'stilt') + '_house')
    boards(long)
    hat(long)
    door(long)
    if long:
        for a, y, r in [(-0.6, 3.62, 0.98), (0.72, 3.7, 0.5), (0.95, 1.55, 0.46), (-1, 1.55, 0.46)]:
            window(add((0, y, 2), mul(out(a), 4.7)), a, r, r > 0.9)
        for s in [-1, 1]:
            for z in [-0.9, -4.2]:
                for y in [1.6, 3.75]:
                    shutters(s, y, z)
            planter((4.806 * s, 3.01, -0.9 if s < 0 else -4.2), s * pi / 2)
        loft()
    else:
        for s in [-1, 1]:
            window((s * 1.954, 1.60, 2.483), s * 0.45, 0.42)
            window((s * 2.66, 1.55, -0.1), s * pi / 2, 0.5)
        planter((2.78, 0.851, -0.1), pi / 2)


def lamp(far=False, desk=False):
    if not desk:
        part('moth_lantern_far' if far else 'moth_lantern')
    start = len(mesh['_INK'])
    wood = '5e3c28'
    edge = 'eebf74'
    paper = 'ffe6b4'
    if far:
        # Eight paper panels, a bevel around the foot and two flat wooden
        # ends cost 32 + 16 + 12 triangles. Keep the pivot on the cord.
        dirs = [out(a + pi / 8) for a in angles(8)]

        def ring(r, y):
            return [add(mul(d, r), (0, y, 0)) for d in dirs]

        foot = ring(0.077, -0.35)
        base = ring(0.112, -0.323)
        belly = ring(0.205, -0.174)
        cap = ring(0.101, 0)
        for i in range(8):
            # Split the ribs so light never bleeds across the panel seam.
            col, glow = (edge, 0.29) if i % 2 else (paper, 1)

            lo, mid, hi = [
                [point(row[j], add(dirs[j], (0, slope, 0)), mix(col, 'b26223', tint), glow) for j in (i - 1, i)]
                for row, slope, tint in [(base, -2, 0.36), (belly, 0, 0), (cap, 2, 0.53)]
            ]
            fan(lo + mid[::-1])
            fan(mid + hi[::-1])

        # The bevel catches a honey-coloured glint around the dark disc.
        strip(
            [
                [point(p, add(d, (0, -1, 0)), c) for p, d in zip(row, dirs, strict=True)]
                for row, c in [(foot, 'ce8945'), (base, wood)]
            ]
        )
        poly(foot[::-1], wood, (0, -1, 0))
        poly(cap, wood, Y)
        return
    # Fluted ribs across the shoulder. In the room the paper is seen straight on.
    n = 8 if desk else 12
    rows = []
    for r, y, slope, col in [
        (0.075, -0.349, -1.76, edge),
        (0.154, -0.303, -0.96, 'f7cb8d'),
        (0.19, -0.231, -0.23, paper),
        (0.187, -0.151, 0.39, paper),
        (0.148, -0.095, 1.04, 'ffda98'),
        (0.075, -0.062, 1.82, edge),
    ]:
        row = []
        for j, a in enumerate(angles(n)):
            ridge = j % 2
            p = add((0, y, 0), mul(out(a), r * (1 if ridge else 0.974)))
            row.append(point(p, add(out(a), (0, slope, 0)), mix(col, 'd98231', 0.045 if ridge else 0.61), 1))
        rows.append(row)
    strip(rows)
    for y, s in [(-0.345, -1), (-0.066, 1)]:
        spin(
            (0, y, 0),
            [(0.089, -0.014, wood, 0), (0.087, 0.022, '75452b', 0.13), (0, 0.024, wood, 1)],
            8,
            axis=mul(Y, s),
        )
    for s in [-1, 1]:
        # A folded paper wing, clasped to the shoulder with a gold spot.
        wing = [
            (0.084, -0.093, 0.078),
            (0.151, -0.102, 0.083),
            (0.206, -0.152, 0.079),
            (0.207, -0.231, 0.075),
            (0.176, -0.289, 0.075),
            (0.144, -0.251, 0.132),
            (0.101, -0.228, 0.177),
            (0.098, -0.149, 0.17),
        ]
        row = [
            point((s * x, y, z), (s * 0.57, 0, 1), 'b05629' if i in (3, 4, 5, 6) else 'e8a34d', 0.4)
            for i, (x, y, z) in enumerate(wing)
        ]
        strip([row[::-s], [point((s * 0.146, -0.181, 0.171), (s * 0.49, 0, 1), 'fff2ae', 0.4)]])
        spin(
            (s * 0.147, -0.181, 0.169),
            [(0.023, -0.026, 'a64a2a', 0), (0.028, 0.002, 'cc641e', 0.66), (0, 0.007, 'ffad36', 1)],
            6,
            g=0.4,
            axis=unit((s * 0.89, 0, 1)),
        )
        # Two curved strips (the lamp shader is double sided).
        curl = [(0.022, -0.046), (0.052, -0.006), (0.087, 0.009), (0.112, -0.004), (0.108, -0.033), (0.089, -0.036)]
        for i in range(len(curl) - 1):

            def v(j, k, s=s, curl=curl):
                a, b = curl[j]
                dx, dy = add(curl[min(5, j + 1)], mul(curl[max(0, j - 1)], -1))
                return (s * (a - k * dy), b + k * dx, 0)

            poly([v(i, -0.156), v(i + 1, -0.156), v(i + 1, 0.156), v(i, 0.156)][::s], wood)
    if not desk:
        spin((0, 0, 0), [(0.014, -0.062, wood, 0), (0.014, 0.016, wood, 0)], 4)
    if desk:
        for i in range(start, len(mesh['_INK'])):
            j = i * 3
            x, y, z = mesh['POSITION'][j : j + 3]
            mesh['POSITION'][j : j + 3] = [-0.091 + x * 0.62, 1.243 + y * 0.62, 6.849 + z * 0.124]
            if mesh['_GLOW'][i] == 1:
                mesh['COLOR_0'][j : j + 3] = map(linear, rgb('ffd98a'))


def room():
    part('longhouse_room')
    z0 = 6.715

    def p(x, y, z):
        return x, y + 1.26, z0 + z

    # Circular reveal, then panels cut to the curve and washed with lamplight.
    spin(
        p(0, 0, 0),
        [
            (1.019, -0.009, PLUM, 0),
            (1.019, 0.166, '542d3b', 0.2),
            (0.996, 0.179, '794038', 2),
            (0.958, 0.16, '48253a', 0.8),
            (0.958, 0, '48253a', 0),
        ],
        40,
        axis=Z,
        inner=(3, 4),
    )

    def wash(x, y):
        d = hypot(x + 0.046, y + 0.107)
        return mix(mix('ffd98a', 'b95728', min(1, d * 1.48)), '47223b', min(1, max(0, (d - 0.46) * 2.04)))

    for j in range(14):
        a, b = (j - 7) * 0.1395, (j - 6) * 0.1395
        rows = []
        for k in range(4):
            row = []
            for x in [a, a + 0.009, b - 0.009, b]:
                y = -0.42 + (sqrt(max(0, 0.978**2 - x * x)) + 0.42) * k / 3
                row.append(
                    point(p(x, y, 0), Z, mix(wash(x, y), '68303a', 0.33 if x in (a, b) else 0.04 * (j % 2)), 0.73)
                )
            rows.append(row)
        for lo, hi in pairwise(rows):
            for i in range(3):
                fan([lo[i], lo[i + 1], hi[i + 1], hi[i]])
    # Floor in perspective. Board seams radiate from above the horizon.
    for j in range(20):
        a, b = [pi + 0.414 + (i / 20) * (pi - 0.828) for i in [j, j + 1]]

        def floor(a, back, j=j):
            x = 0.974 * cos(a)
            y = -sqrt(0.974**2 - x * x)
            y = max(-0.974, min(y, -0.397))
            if back:
                x *= 0.68 + 0.32 * (abs(x) / 0.895) ** 2
                y = -0.392
            x = max(-sqrt(0.978**2 - y * y), min(x, sqrt(0.978**2 - y * y)))
            return point(
                p(x, y, 0.009 + (-0.392 - y) * 0.208),
                Z,
                mix('f7ae56' if j % 2 else 'df8e43', '542637', max(0, (hypot(x, y) - 0.51) * 2)),
                0.52,
            )

        fan([floor(a, 1), floor(a, 0), floor(b, 0), floor(b, 1)])
    poly(
        [p(u, v, 0.017) for u, v in [(-0.88, -0.421), (0.88, -0.421), (0.88, -0.374), (-0.88, -0.374)]],
        '853b29',
        g=0.28,
    )

    def oval(y, w, h, z, d, c, g, n=22):
        fan([point(p(w * cos(a), y + h * sin(a), z - d * sin(a)), Z, c, g) for a in angles(n)])

    for i, (c, k) in enumerate([('672d3b', 1), ('d27347', 0.95), ('f9bb62', 0.85), ('a73938', 0.78)]):
        oval(-0.692, 0.538 * k, 0.161 * k, 0.078 + 0.003 * i, 0.0335 * k, c, 0.36)
    # Chunky bookcases, little highlights along the spines and top planes.
    for s in [-1, 1]:
        x = s * 0.556
        rect(p(x, 0.025, 0.023), 0.489, 1.019, 0.036, '56263a', g=0.2)
        for u in [-1, 1]:
            rect(p(x + u * 0.227, 0.014, 0.066), 0.049, 1.038, 0.088, 'a65630', True, g=0.32)
        for j in range(4):
            y = -0.472 + j * 0.326
            rect(p(x, y, 0.067), 0.535, 0.053, 0.109, 'a45329', True, g=0.24)
            poly(
                [p(x + u * 0.26, y + v, 0.122) for u, v in [(-1, 0.005), (1, 0.005), (1, 0.021), (-1, 0.021)]],
                'e19a49',
                g=0.34,
            )
            if j == 3:
                break
            for i in range(5):
                c = BOOKS[(i + j + s) % 5]
                w = [0.076, 0.061, 0.068, 0.055, 0.079][i]
                xx = x - 0.196 + sum([0.081, 0.067, 0.076, 0.067][:i])
                tilt = 0.047 if i == 4 else 0
                h = [0.172, 0.242, 0.195, 0.227, 0.186][(i + 2 * j + s) % 5]

                def q(u, v, d, xx=xx, y=y, w=w, tilt=tilt, h=h):
                    return p(xx + u * w + v * tilt, y + 0.028 + h * v, d)

                poly([q(0, 0, 0.1), q(1, 0, 0.1), q(1, 1, 0.1), q(0, 1, 0.1)], c, g=0.41)
                poly([q(0, 1, 0.1), q(1, 1, 0.1), q(1, 1.07, 0.079), q(0, 1.07, 0.079)], 'ffce82', g=0.35)
                poly([q(0, 0, 0.068), q(0, 0, 0.1), q(0, 1, 0.1), q(0, 1, 0.068)], mix(c, PLUM, 0.32), (-1, 0, 0), 0.27)
                v = 0.75
                poly(
                    [q(0.06, v, 0.103), q(0.94, v, 0.103), q(0.94, v + 0.072, 0.103), q(0.06, v + 0.072, 0.103)],
                    mix(c, 'ffdc86', 0.67),
                    g=0.47,
                )

    # A carved pedestal with an elliptical foot and softly scalloped cloth.
    def turned(profile, n, ink):
        rows = []
        for w, y, h, z, d, c, g in profile:
            row = []
            for a in angles(n):
                row.append(point(p(w * sin(a), y - h * cos(a), z + d * cos(a)), (sin(a), 0.4, cos(a)), c, g, ink))
            rows.append(row)
        strip(rows)
        fan(rows[0], True)
        fan(rows[-1])

    turned(
        [
            (0.15, -0.628, 0.031, 0.102, 0.035, '552734', 0.21),
            (0.143, -0.588, 0.027, 0.103, 0.034, 'a7502e', 0.29),
            (0.061, -0.539, 0.014, 0.121, 0.023, '723138', 0.18),
            (0.084, -0.337, 0.015, 0.121, 0.028, 'a95b2b', 0.36),
        ],
        12,
        True,
    )
    turned(
        [
            (0.276, -0.324, 0.063, 0.122, 0.049, '692c34', 0.25),
            (0.28, -0.289, 0.061, 0.122, 0.05, 'bd5935', 0.31),
            (0.266, -0.255, 0.062, 0.122, 0.05, 'df8941', 0.37),
        ],
        24,
        True,
    )
    # A teal runner and a folded open book on the right.
    poly(
        [
            p(x, y, z)
            for x, y, z in [
                (-0.123, -0.319, 0.174),
                (0.079, -0.319, 0.174),
                (0.065, -0.197, 0.123),
                (-0.106, -0.197, 0.123),
            ]
        ],
        '388e87',
        g=0.38,
    )
    for f, c in [(0, '267070'), (0.016, 'e3b16c'), (0.026, '388e87')]:
        poly(
            [
                p(x, y, 0.173 + f * 0.16)
                for x, y in [
                    (-0.123 + f, -0.398 + f),
                    (-0.022, -0.463 + f),
                    (0.079 - f, -0.398 + f),
                    (0.079 - f, -0.306),
                    (-0.123 + f, -0.306),
                ]
            ],
            c,
            g=0.38,
        )
    poly(
        [p(x, y, 0.18) for x, y in [(-0.045, -0.372), (-0.022, -0.397), (0.001, -0.372), (-0.022, -0.347)]],
        'ffda74',
        g=0.44,
    )
    for s in [-1, 1]:
        for j, col in enumerate(['b64d35', 'ffe2a7', 'fff0bd']):
            poly(
                [
                    p(0.098 + s * x, y + 0.012 * j, z + 0.003 * j)
                    for x, y, z in [
                        (0, -0.256, 0.165),
                        (0.104, -0.233, 0.164),
                        (0.092, -0.163, 0.114),
                        (0, -0.187, 0.115),
                    ][::s]
                ],
                col,
                g=0.43,
            )
        for yt in [-0.203, -0.185]:
            poly(
                [
                    p(0.098 + s * x, y + yt, z)
                    for x, y, z in [
                        (0.024, 0.002, 0.166),
                        (0.081, 0.01, 0.166),
                        (0.081, 0.016, 0.166),
                        (0.024, 0.009, 0.166),
                    ][::s]
                ],
                'b97d43',
                g=0.34,
            )
        poly(
            [
                p(0.098 + s * x, y, z)
                for x, y, z in [(0, -0.236, 0.174), (0.011, -0.225, 0.175), (0.008, -0.158, 0.133), (0, -0.164, 0.132)][
                    ::s
                ]
            ],
            'a95734',
            g=0.3,
        )
    lamp(desk=True)


if __name__ == '__main__':
    WORK.mkdir(exist_ok=True, parents=True)
    house(False)
    house(True)
    room()
    lamp()
    lamp(True)
    limits = {
        'prop_duskwick_stilt_house': 5600,
        'prop_duskwick_long_house': 9600,
        'longhouse_room': 2400,
        'moth_lantern': 250,
        'moth_lantern_far': 60,
    }
    assert pieces.keys() == limits.keys()
    for name, data in pieces.items():
        ids = data['indices']
        assert len(ids) % 3 == 0 and len(ids) <= 3 * limits[name]
        assert max(ids) < len(data['_INK']) <= 65535
        assert all(0 <= g <= 1 for g in data['_GLOW'])
        print(name, len(ids) // 3, 'triangles', sum(data['_INK'][i] for i in ids) // 3, 'ink')
        for i in range(0, len(ids), 3):
            assert len({data['_INK'][j] for j in ids[i : i + 3]}) == 1
    path = WORK / 'pieces.json'
    path.write_text(json.dumps(pieces))
    subprocess.run(['node', HERE / 'pack.mjs', path], check=True)
    assert Path('assets/realms/duskwick/kit_wickhaven.glb').stat().st_size < 450000
