"""Sprout Village planting. Y up, +Z out of the window or away from the tree."""

import json
import subprocess
from itertools import pairwise
from math import cos, hypot, sin, sqrt, tau
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORK = Path.home() / 'starseed-art/work/village-planting'
pieces = {}
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
BASE, BODY, TIP = '4f7f3a', '6fa845', 'b4d46a'
CORAL, ROSE, BUTTER, CREAM, VIOLET = 'ff7661', 'fa82b0', 'ffcd47', 'fff2d1', 'ab84f7'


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


def blade(p, a, length, rise, width, arch=0.08, ink=False, sections=4, tone=0):
    # A curved midrib, two rolled margins and the countershaded back of the fold.
    right = (cos(a), 0, -sin(a))
    out = (sin(a), 0, cos(a))
    rows = []
    ts = {
        2: [0.48, 0.82],
        3: [0.34, 0.66, 0.9],
        4: [0.25, 0.53, 0.78, 0.935],
        5: [0.2, 0.45, 0.69, 0.86, 0.96],
    }[sections]
    for t in [0, *ts, 1]:
        center = add(p, mul(out, t * length), mul(Y, t * rise + 4 * arch * t * (1 - t)))
        tangent = unit(add(mul(out, length), mul(Y, rise + 4 * arch * (1 - 2 * t))))
        up = cross(tangent, right)
        c = mix(BASE, BODY, t * 1.8) if t < 0.55 else mix(BODY, TIP, (t - 0.55) * 1.85)
        c = mix(c, '338449' if tone < 0 else 'cfdf65', abs(tone))
        if t in (0, 1):
            rows.append([point(center, tangent if t else mul(tangent, -1), c, 0.019, ink)])
            continue
        w = width * sqrt(1 - (2 * t - 1) ** 2) * (0.62 + 0.64 * t)
        roll = mul(tangent, (t - 0.55) * 1.05)
        side = add(mul(up, 0.23), roll)
        edge = add(center, mul(up, -w * 0.17))
        rows.append(
            [
                point(add(edge, mul(right, w)), add(right, side), c, 0.019, ink),
                point(add(center, mul(up, 0.005)), add(up, roll), mix(c, TIP, 0.36), 0.019, ink),
                point(add(edge, mul(right, -w)), add(mul(right, -1), side), mix(c, BASE, 0.25), 0.019, ink),
                point(add(center, mul(up, -0.009)), mul(up, -1), mix(c, BASE, 0.56), 0.025, ink),
            ]
        )
    strip(rows)


def cushion(p, w, d, h, count, phase=0, moss=False, simple=False):
    # A wavy hem, then staggered scallops. Occlusion deepens under each lobe.
    hem, mid, tip = ('5d4d27', '7d8a3a', 'b0bc51') if moss else ('315936', BASE, '91bf47')
    rows = [[point(p, (0, -1, 0), hem, 0, True)]]
    rings = (
        [(0.918, 0.28, -0.69), (0.864, 0.74, 0.75)]
        if simple
        else [(0.82, 0.13, -0.9), (0.994, 0.47, -0.16), (0.735, 0.84, 1.13)]
    )
    for radius, y, slope in rings:
        row = []
        for j in range(count):
            a = tau * j / count
            wave = sin(phase + 5 * a) * 0.38 + cos(7 * a - phase) * 0.47 + 0.15 * sin(3 * a)
            r = radius * (0.943 + wave * 0.053)
            q = add(p, (w * r * sin(a), h * (y + wave * 0.088), d * r * cos(a)))
            c = mix(hem, mid, y * 1.24) if y < 0.5 else mix(mid, tip, 0.46 + 0.4 * wave)
            row.append(point(q, (sin(a) * d / w, slope + 0.36 * wave, cos(a)), c, 0.03, True))
        rows.append(row)
    strip(rows + [[point(add(p, (0, h, 0)), Y, mid, 0.03, True)]])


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


# Large foliage in the village beds. Keep the crease bright right to the tip.
# The underside bridges the two margins, skipping the vein and hidden centre.
def spray_leaf(p, angle, length, rise, width, arch, bend, tone, full=False, back=True):
    right = (cos(angle), 0, -sin(angle))
    out = (sin(angle), 0, cos(angle))
    start = point(p, Y, '31582b')
    rows = []
    backs = []
    green = ['498629', '78a22b', '22873e'][tone % 3]
    samples = [(0.29, 0.74), (0.58, 1), (0.83, 0.66)] if full else [(0.36, 0.87), (0.68, 0.89)]
    for t, f in samples:
        rib = add(p, mul(out, length * t), mul(right, bend * t * t), mul(Y, rise * t + 4 * arch * t * (1 - t)))
        tangent = unit(add(mul(out, length), mul(right, 2 * bend * t), mul(Y, rise + 4 * arch * (1 - 2 * t))))
        up = unit(cross(tangent, right))
        side = cross(up, tangent)
        shade = mix('355f31', green, min(1, t * 1.65))
        w = width * f
        row = []
        underside = []
        for k in (1, 0, 0, -1):
            q = add(rib, mul(side, k * w), mul(up, -abs(k) * w * (0.31 + k * bend * 2)))
            normal = add(up, mul(side, 0.96 * k), mul(tangent, 0.33 * t))
            paint = (
                mix(shade, TIP, 0.76 * t + 0.055) if k == 0 else mix(shade, '155726', 0.46 if k < 0 else 0.06)
            )
            # Two normals meet along the raised vein so it catches a line of light.
            if not k:
                half = 1 if len(row) == 1 else -1
                normal = add(normal, mul(side, 0.37 * half))
                if half < 0:
                    paint = mix(paint, green, 0.33)
            row.append(point(q, normal, paint, 0.078))
            if k and back:
                underside.append(
                    point(q, add(mul(up, -1), mul(side, k * 0.49)), mix(shade, '25522b', 0.32), 0.045)
                )
        if back:
            backs.append(underside)
        rows.append(row)
    q = add(p, mul(out, length), mul(right, bend), mul(Y, rise))
    tip = point(q, add(up, mul(tangent, 0.5)), TIP, 0.071)
    if back:
        root = point(p, mul(Y, -1), '31582b')
        end = point(q, mul(up, -1), mix(TIP, green, 0.33))
        for (a, c), (x, z) in pairwise([[root] * 2, *backs, [end] * 2]):
            if a != c:
                mesh['indices'].extend((c, a, x))
            if x != z:
                mesh['indices'].extend((c, x, z))
    for (a, b, d, c), (x, y, w, z) in pairwise([[start] * 4, *rows, [tip] * 4]):
        if a != c:
            mesh['indices'].extend((a, b, x, d, c, z))
        if x != z:
            mesh['indices'].extend((b, y, x, d, z, w))


def posy(p, r, c, a, tilt, roll, base, cupped=False, detail=4):
    right = (cos(a), 0, -sin(a))
    face = (sin(a) * cos(tilt), sin(tilt), cos(a) * cos(tilt))
    up = cross(face, right)
    q = add(p, mul(face, -0.13 * r))
    stem = add(q, mul(base, -1))
    spin(q, [(0.009, -hypot(*stem), '447c33', 0), (0.006, 0, '78b441', 0)], 3, axis=unit(stem))
    # A single folded rim shared by the corolla and the darker backs of the petals.
    back = point(add(p, mul(face, -0.23 * r)), mul(face, -1), mix(c, 'a83937', 0.22), 0.17)
    heart = point(p, face, mix(c, 'b52f21', 0.33), 0.21)
    edge = []
    reverse = []
    for k in range(5):
        b = roll + k * tau / 5
        radial = add(mul(right, cos(b)), mul(up, sin(b)))
        side = cross(face, radial)
        for j in range(detail):
            t = (j / detail - 0.5) * 3.97
            x, y = (0.405, -0.29425) if not j else (0.605 + 0.4 * cos(t), 0.414 * sin(t))
            depth = 0.15 + 0.07 * sin(2 * b) + (0.56 * x * x if cupped else 0.14 * abs(sin(t)))
            v = add(mul(radial, x), mul(side, y), mul(face, depth))
            normal = add(mul(face, 1.05), mul(radial, cos(t) * 0.48), mul(side, sin(t) * 0.85))
            color = c if j else mix(c, 'ae2731', 0.37)
            q = add(p, mul(v, r))
            edge.append(point(q, normal, color, 0.261))
            reverse.append(point(q, add(normal, mul(face, -2.1)), mix(color, 'bc3936', 0.11), 0.17))
    strip([[back], reverse])
    strip([edge, [heart]])
    spin(p, [(0.36 * r, 0.086 * r, 'd4680a', 0.3), (0, 0.443 * r, 'ffed77', 1)], 7, g=0.34, axis=face)


def ground_spray(i, border):
    first, second = [('ff7a66', 'ffcf4a'), ('a583e8', 'f5829f'), ('ffcf4a', 'f5829f')][i]
    phase = i * 1.67
    # Only a small dark shadow of the root ball remains between the leaf bases.
    spin((0, 0, 0), [(0.099, -0.03, '3f6b34', 0), (0, 0.065, '3f6b34', 1)], 6)
    for ring, count in enumerate((11, 7) if border else (9, 6, 4)):
        for j in range(count):
            a = tau * j / count + 0.41 * ring + phase * 0.43 + 0.14 * sin(4.3 * j + phase)
            v = sin(phase + 2.31 * j + ring)
            u = cos(1.81 * j + phase + 2 * ring)
            x, z = sin(a), cos(a)
            if border:
                p = (0.128 * x, 0.02, 0.034 * z)
                length = (0.171 if not ring else 0.126) + 0.022 * v
                rise = 0.003 + 0.014 * u if not ring else 0.196 + 0.047 * u
                arch = 0.101 if not ring else 0.047
                width = 0.09 if not ring else 0.073
            else:
                p = (0.046 * x, 0.044, 0.042 * z)
                length = (0.231, 0.171, 0.091)[ring] + 0.032 * v
                rise = (-0.026, 0.079, 0.162)[ring] + (0.016 if not ring else 0.037) * u
                arch = (0.063, 0.071, 0.039)[ring] + 0.014 * v
                width = (0.067, 0.066, 0.052)[ring]
            spray_leaf(
                p,
                a,
                length,
                rise,
                width,
                arch,
                0.034 * sin(3.74 * j + phase + ring),
                i + j + ring,
                (not border and ring < 2) or (border and not ring),
                back=ring != 0,
            )
    if not border:
        # Two small leaves trail out beside the rosette, almost touching the paving.
        for j, sign in enumerate((-1, 1)):
            spray_leaf(
                (0.128 * sign, 0.027, 0.083),
                sign * (0.65 + 0.32 * j) + 0.13 * cos(phase),
                0.163,
                0.002,
                0.042,
                0.032,
                0.017 * sign,
                i + j,
                back=False,
            )
    else:
        spray_leaf((-0.078, 0.038, 0.029), 0.46, 0.166, 0.118, 0.077, 0.065, 0.012, i, back=False)
        spray_leaf((0.071, 0.046, 0.045), -0.59, 0.175, 0.073, 0.065, 0.053, -0.014, i + 2, back=False)
    # The lower pair sits forward of a taller three-flower spray.
    blooms = [
        (-0.162, 0.248, 0.068, 0.07, first, -0.39, 0.62),
        (-0.075, 0.328, -0.035, 0.07, second, -0.24, 0.79),
        (-0.011, 0.211, 0.141, 0.061, 'fff3da', 0.22, 0.41),
        (0.072, 0.288, 0.046, 0.07, first, 0.29, 0.66),
        (0.168, 0.211, 0.048, 0.065, second, 0.61, 0.61),
    ]
    if border:
        blooms.append((0.157, 0.328, -0.071, 0.07, first, 0.38, 0.65))
    flip = -1 if i == 1 else 1
    for k, (x, y, z, r, c, yaw, pitch) in enumerate(blooms):
        x *= flip * (1.55 if border else 1.0)
        y += 0.012 * sin(phase + k * 2.4) + (0.047 if border else 0)
        z += 0.023 * cos(phase + k * 2.14)
        if border and k in (0, 2, 4):
            y += 0.043
        posy(
            (x, y, z),
            r,
            c,
            yaw * flip + 0.15 * sin(phase + k),
            pitch + 0.14 * cos(k + phase),
            k * 2.41 + phase,
            (x * 0.62, 0.039, z * 0.41),
            k == 4,
            4 if border and k in (2, 4) else 5,
        )


def gardens():
    for border in (False, True):
        for i in range(3):
            part(('border_' if border else 'garden_clump_') + 'abc'[i])
            ground_spray(i, border)

    part('garden_toadstools')
    # Low tufts spring directly from the cobbles, under the edges of the two caps.
    for j in range(9):
        a = j * tau / 9 + 0.19
        v = cos(1.76 * j)
        spray_leaf(
            (0.086 * sin(a), 0.021, 0.046 * cos(a)),
            a, 0.196 + 0.038 * v, 0.009 + (j % 2) * 0.085,
            0.066, 0.059, 0.031 * sin(2.46 * j), j, back=False,
        )
    for k, (x, z, h, cap, r, n) in enumerate(
        [(-0.092, -0.02, 0.355, 'f04b3c', 0.174, 16), (0.143, 0.084, 0.262, 'ff9d27', 0.103, 11)]
    ):
        spin(
            (x, 0.068, z),
            [
                (0.39 * r, -0.091, 'c79562', -0.3),
                (0.44 * r, h * 0.36, 'ffe6ad', 0.08),
                (0.269 * r, h * 0.72, 'efc895', 0.23),
                (0.26 * r, h * 0.82, 'b87850', 0),
            ],
            8,
        )
        p = (x, h, z)
        axis = unit((-0.1 if not k else 0.19, 1, 0.095))
        spin(
            p,
            [
                (0, -0.16 * r, 'cd8e63', -1),
                (0.79 * r, -0.123 * r, 'ffe4a6', -1.6),
                (0.953 * r, -0.063 * r, mix(cap, 'b73131', 0.35), -0.84),
                (r, 0.09 * r, cap, 0.23),
                (0.826 * r, 0.487 * r, cap, 0.8),
                (0.419 * r, 0.734 * r, mix(cap, 'ffd475', 0.21), 1.67),
                (0, 0.817 * r, mix(cap, 'ffc882', 0.27), 1),
            ],
            n,
            not k,
            0.093,
            axis,
        )
        spin(
            add(p, mul(axis, 0.8 * r)),
            [(r * 0.244, -0.033 * r, CREAM, 0.76), (0, 0.052 * r, CREAM, 1)],
            9,
            g=0.12,
            axis=axis,
        )
    for x, z, r in [(-0.092, -0.02, 0.146), (0.143, 0.084, 0.114)]:
        spin((x, 0, z), [(r, -0.016, '466129', 0.45), (0, 0.074, '849e39', 1)], 8)


def join_rings(rows):
    # Join unequal rings by advancing the nearer edge in azimuth.
    for lower, upper in pairwise(rows):
        i, j = 0, 0
        n, m = len(lower), len(upper)
        while i < n or j < m:
            l, u = lower[i % n], upper[j % m]
            if (i + 1) * m <= (j + 1) * n:
                i += 1
                if n > 1:
                    mesh['indices'].extend((l, lower[i % n], u))
            else:
                j += 1
                if m > 1:
                    mesh['indices'].extend((l, upper[j % m], u))


def shoulder(profile, glow):
    # Put the most samples on the widest part above the earth. A much smaller
    # buried ring closes the gap where the soil curves down at the row ends.
    rows = []
    for count, r, h, slope, offset, paint in profile:
        row = []
        for j in range(count):
            a = tau * (j + offset) / count
            n = (sin(a), slope, cos(a)) if r else Y
            row.append(point((r * sin(a), h, r * cos(a)), n, paint, glow))
        rows.append(row)
    join_rings(rows)


def vegetables():
    part('veg_turnip')
    shoulder(
        [
            (6, 0.118, -0.069, -0.64, 0, 'e2ad86'),
            (13, 0.157, 0.032, -0.04, 0.08, CREAM),
            (12, 0.14, 0.095, 0.59, 0.45, 'dc8abe'),
            (8, 0.087, 0.143, 1.43, 0.18, 'c477b2'),
            (1, 0, 0.163, 1, 0, '9b4c8a'),
        ],
        0.145,
    )
    for i in range(3):
        blade(
            (0, 0.138, 0),
            0.36 + tau * i / 3,
            0.146 if i else 0.058,
            0.147 if i else 0.209,
            0.066,
            0.058,
            sections=2,
            tone=0.18 * (i - 1),
        )
    part('veg_carrot')
    shoulder(
        [
            (6, 0.096, -0.05, -0.51, 0, 'bc562b'),
            (12, 0.124, 0.014, 0.09, 0.23, 'fc7920'),
            (9, 0.099, 0.073, 1.03, 0.48, 'ff9332'),
            (1, 0, 0.104, 1, 0, 'ffae4e'),
        ],
        0.148,
    )
    # Each frond has a raised central vein and notches in the two margins.
    for i in range(3):
        a = i * tau / 3
        right = (cos(a), 0, -sin(a))
        out = (sin(a), 0, cos(a))
        vein = unit(add(mul(out, 0.145 if i else 0.035), mul(Y, 0.234 if i else 0.309)))
        normal = cross(right, vein)
        origin = (0, 0.087, 0)
        top = point(add(origin, mul(vein, 0.302)), vein, TIP)
        bottom = point(origin, mul(vein, -1), BASE)
        middle = add(origin, mul(vein, 0.169))
        front = point(add(middle, mul(normal, 0.012)), normal, BODY)
        back = point(add(middle, mul(normal, -0.012)), mul(normal, -1), BASE)
        row = [bottom]
        for sign in (1, -1):
            for j in range(5) if sign == 1 else reversed(range(5)):
                t = [0.125, 0.145, 0.191, 0.21, 0.255][j]
                w = [0.052, 0.031, 0.061, 0.038, 0.051][j] * sign
                row.append(
                    point(
                        add(origin, mul(vein, t), mul(right, w)),
                        add(mul(right, sign), mul(Y, 0.6)),
                        mix(BODY, TIP, j / 5),
                    )
                )
            if sign == 1:
                row.append(top)
        strip([[back], row, [front]])


def trough_leaves(w, d, h, y, n):
    # Bunches rise and dip along the rail, leaving pockets for the flowers.
    rows = [[point((-w, y + 0.34 * h, 0), (-1, 0, 0), BASE, 0, True)]]
    for j in range(n):
        x = (2 * j / (n - 1) - 1) * w * 0.875
        lift = 0.91 + 0.11 * sin(j * 2.89) + 0.098 * cos(j * 4)
        row = []
        for side, v, shade in [
            (0.57, 0.01, '2e593b'),
            (1, 0.45, BASE),
            (0.58, 0.92, '79af45'),
            (-0.41, 1.04, '90c156'),
            (-0.91, 0.26, BASE),
        ]:
            wave = sin(j * 2.71 + v * 2 + side)
            z = side * d * (0.956 + 0.109 * wave)
            row.append(
                point(
                    (x + 0.038 * w * wave, y + v * h * lift, z),
                    (0.43 * cos(j * 2.51 + v * 3), 2 * v - 0.87, side),
                    mix(shade, '3f803c', 0.36 + 0.34 * wave),
                    0.046,
                    True,
                )
            )
        rows.append(row[::-1])
    strip(rows + [[point((w, y + 0.34 * h, 0), X, BASE, 0, True)]])


def boxes():
    part('planter_fill')
    # Individual fans along the trough. Four long leaves curl across the front lip.
    for j in range(12):
        x = -0.996 + j * 0.18
        for side in (-1, 1):
            spill = j in ((0, 4, 7, 10) if side > 0 else (1, 6, 9))
            angle = (0 if side > 0 else tau / 2) + 0.294 * sin(j * 4.29 + side)
            if side < 0 and not spill:
                angle += 0.36 * sin(j * 1.76)
            reach = 0.417 if spill else 0.29 + 0.049 * cos(j * 2.5 + side)
            rise = -0.061 - 0.027 * sin(j * 2.82) if spill else 0.036 + 0.048 * sin(j * 3.72 + side)
            spray_leaf(
                (x, 0.052, side * 0.127),
                angle,
                reach,
                rise,
                0.101 + 0.016 * cos(j * 2.5),
                0.139 + 0.023 * cos(2 * j + side),
                0.038 * cos(j * 2 + side),
                j + side,
                spill or (side > 0 and j % 2 == 0),
                spill,
            )
        if j % 3 != 1:
            spray_leaf(
                (x, 0.034, 0.023),
                2.84 * j + 1,
                0.194 + 0.048 * cos(j + 2),
                0.098 + 0.039 * sin(j * 2.67),
                0.117,
                0.064,
                0.049 * cos(j + 1),
                j + 1,
                back=False,
            )
    # Short leaves below the arches keep the dark soil between the stems in shadow.
    for side in (-1, 1):
        for j in range(9):
            x = -0.97 + j * 0.242
            z = side * 0.307
            lift = 0.105 + 0.041 * cos(j * 3.6 + side)
            stem = point((x, 0.042, 0.164 * side), Y, '35712b')
            rib = point((x, lift, z), Y, '7eae3b', 0.047)
            tip = point(
                (x + 0.079 * cos(4 * j + side), 0.054 + 0.013 * sin(j * 2.5), 0.422 * side),
                (0, 0.7, side),
                '93bc49',
                0.057,
            )
            for k in (-1, 1):
                edge = point((x + k * side * 0.177, 0.074, z + 0.027 * k), (k * side, 0.7, side), '386729')
                if k > 0:
                    mesh['indices'].extend((stem, rib, edge, rib, tip, edge))
                else:
                    mesh['indices'].extend((stem, edge, rib, rib, edge, tip))
    coral, rose, butter, violet = 'ff7a66', 'f5829f', 'ffcf4a', 'a583e8'
    for j, (x, y, z, c, yaw) in enumerate(
        [
            (-0.968, 0.22, 0.246, butter, -0.31),
            (-0.828, 0.269, 0.189, coral, -0.13),
            (-0.688, 0.226, 0.255, rose, 0.21),
            (-0.528, 0.276, -0.105, coral, -2.73),
            (-0.369, 0.226, 0.22, butter, -0.2),
            (-0.245, 0.206, 0.298, 'fff3da', 0.51),
            (-0.079, 0.224, 0.217, violet, -0.27),
            (0.053, 0.211, 0.312, rose, 0.31),
            (0.293, 0.252, 0.239, coral, -0.32),
            (0.431, 0.272, -0.081, rose, 2.92),
            (0.705, 0.248, 0.154, violet, -0.45),
            (0.839, 0.202, 0.296, butter, 0.23),
            (0.969, 0.232, -0.105, coral, 1.88),
        ]
    ):
        posy(
            (x, y, z),
            0.07 if j % 3 else 0.066,
            c,
            yaw,
            0.46 + 0.18 * cos(2 * j),
            j * 1.47,
            (x * 0.946, 0.033, z * 0.65),
            j in (0, 6, 12),
            4,
        )

    part('window_box')
    rows = []
    for y, w, d, c, ny in [
        (-0.09, 0.368, 0.084, '814528', -0.81),
        (-0.066, 0.387, 0.098, 'ac5b2e', -0.16),
        (0.065, 0.4, 0.11, 'c67b3d', 0),
        (0.09, 0.389, 0.099, 'f4ab59', 0.98),
    ]:
        row = []
        for x, z in [
            (-w + 0.02, d),
            (w - 0.02, d),
            (w, d - 0.02),
            (w, -d + 0.02),
            (w - 0.02, -d),
            (-w + 0.02, -d),
            (-w, -d + 0.02),
            (-w, d - 0.02),
        ]:
            row.append(
                point(
                    (x, y, z),
                    (x / w * (1 if abs(x) == w else 0.09), ny, z / d * (1 if abs(z) == d else 0.09)),
                    c,
                    0,
                    True,
                )
            )
        rows.append(row)
    strip(
        [
            [point((0, -0.09, 0), (0, -1, 0), '78442a', 0, True)],
            *rows,
            [point((0, 0.09, 0), Y, '6b4a34', 0, True)],
        ]
    )
    trough_leaves(0.382, 0.113, 0.101, 0.071, 6)
    for x, a in [(-0.25, 0.32), (0.17, -0.41)]:
        blade((x, 0.134, 0.073), a, 0.111, -0.122, 0.055, 0.038, sections=3)
    for j, c in enumerate([ROSE, CREAM, BUTTER, ROSE, BUTTER, CREAM]):
        flower(
            (
                [-0.304, -0.216, -0.075, 0.035, 0.175, 0.294][j],
                [0.176, 0.201, 0.165, 0.198, 0.179, 0.193][j],
                0.089 + 0.015 * sin(3.6 * j),
            ),
            0.045,
            c,
            0.32 * sin(j + 1),
            0.43 + 0.21 * cos(j),
            j * 0.7,
            0.085,
            4,
        )


def orchard_fruit(p, tint, phase):
    # Stagger the latitude samples for a round silhouette in side view.
    rows = []
    for count, r, y, slope, c, offset in [
        (1, 0, -0.13, -1, 'ffae58', 0),
        (6, 0.095, -0.091, -0.93, 'ffb465', 0),
        (10, 0.13, -0.041, -0.35, mix(tint, 'ffb46f', 0.63), 0.28),
        (11, 0.135, 0.032, 0.18, tint, 0),
        (8, 0.106, 0.101, 0.93, mix(tint, 'fff4cf', 0.3), 0.38),
        (5, 0.045, 0.124, 2.1, mix(tint, 'ffffff', 0.3), 0),
        (1, 0, 0.1, 1, '995026', 0),
    ]:
        row = []
        for j in range(count):
            a = phase + tau * (j + offset) / count
            # Leave a small sunward highlight, with warm shade at the joins.
            sheen = max(0, cos(a + 0.5)) ** 11 if y > 0.02 and y < 0.105 else 0
            paint = mix(c, 'fffeea', sheen * 0.88)
            row.append(
                point(
                    add(p, (sin(a) * r, y, cos(a) * r)),
                    (sin(a) if r else 0, slope, cos(a) if r else 0),
                    paint,
                    0.108 + 0.34 * sheen,
                )
            )
        rows.append(row)
    join_rings(rows)


def market():
    part('crate_fruit')
    # Warm white fruit is tinted in the cart. Darker cavities, twigs and
    # leaflets retain their local paint on both sides of the perch.
    for k in range(2):
        for j in range(5):
            # Three fruit nestle in the trough, two sit in the saddles.
            x = (j - 1) * 0.266 if j < 3 else (j - 3.5) * 0.266
            z = (2 * k - 1) * (0.273 + 0.026 * sin(j * 3.6 + k))
            p = (x, (0.275 if j < 3 else 0.483) + 0.006 * sin(j + k), z)
            tint = 'fff8cd' if (j + k) % 2 else 'ffb889'
            orchard_fruit(p, tint, 1.43 * j + 0.51 * k)
            a = j * 1.68 + k
            if j >= 3:
                spin(
                    add(p, (0, 0.101, 0)),
                    [(0.011, 0, '663829', 0), (0.007, 0.087, '946039', 0)],
                    3,
                    axis=unit((0.22 * sin(a), 1, 0.19 * cos(a))),
                )
                blade(
                    add(p, (0.013 * sin(a), 0.151, 0.008 * cos(a))), a, 0.112, 0.047, 0.043, 0.021, sections=2
                )

    for i, c in enumerate([CORAL, CREAM, VIOLET]):
        part('bouquet_' + 'abc'[i])
        for j in range(5):
            a = 1.25 * j + 0.31 * i
            blade(
                (0.049 * sin(a), 0.041, 0.05 * cos(a)),
                a,
                0.182,
                0.199 + 0.039 * cos(j),
                0.068,
                0.085,
                sections=2,
                tone=0.28 * sin(2 * j),
            )
        for j, (x, y, z, a) in enumerate(
            [
                (-0.131, 0.358, 0.026, -0.48),
                (0.123, 0.359, 0.058, 0.5),
                (0.012, 0.468, 0.014, 0.12),
                (-0.008, 0.271, 0.135, -0.09),
            ]
        ):
            flower(
                (x, y + 0.023 * cos(i * 2 + j), z),
                0.07,
                c,
                a + 0.08 * i,
                0.21 + 0.23 * sin(j + 2),
                0.5 * j + i,
                y - 0.013,
                5,
            )

    part('cart_wheel')
    # Wheel axis points out along X. Build the tyre, gold bevel and inner rim
    # as one turned profile so the hub, rim and spokes meet without seams.
    dark, oak, plank = '5b3341', 'e6a257', 'c5763b'
    profile = [
        (0.31, -0.051, dark, -1.55),
        (0.409, -0.061, dark, -1.5),
        (0.444, -0.03, dark, -0.42),
        (0.444, 0.039, dark, 0.36),
        (0.419, 0.066, dark, 1.62),
        (0.381, 0.067, dark, 2.1),
        (0.368, 0.086, oak, 1.43),
        (0.318, 0.086, oak, 1.74),
        (0.296, 0.061, plank, 0.32),
        (0.296, -0.03, dark, -0.28),
    ]
    spin((0, 0, 0), profile + [profile[0]], 24, True, axis=X, inner=(0, 7, 8, 9, 10))
    for j in range(8):
        a = tau * j / 8
        direction = (0, cos(a), sin(a))
        spin(mul(direction, 0.095), [(0.041, 0, '984a2d', 0), (0.045, 0.23, plank, 0)], 6, axis=direction)
    spin(
        (0, 0, 0),
        [
            (0, -0.145, dark, -1),
            (0.119, -0.145, 'dfe5dc', -0.5),
            (0.119, 0.114, 'ffffff', 0),
            (0.096, 0.145, 'ffffff', 1),
            (0.071, 0.146, 'a4622f', 1.1),
            (0.059, 0.16, 'ffbe39', 1.5),
            (0, 0.16, 'ffdf68', 1),
        ],
        16,
        True,
        axis=X,
    )


if __name__ == '__main__':
    gardens()
    vegetables()
    boxes()
    market()
    caps = {
        'garden': 800,
        'border': 700,
        'veg': 120,
        'planter': 1100,
        'window': 500,
        'crate': 900,
        'bouquet': 350,
    }
    for name, data in pieces.items():
        group = name.split('_')[0]
        if group in caps:
            assert len(data['indices']) // 3 <= caps[group], name
        for i, j, k in zip(*[iter(data['indices'])] * 3):
            assert data['_INK'][i] == data['_INK'][j] == data['_INK'][k], name
        assert all(0 <= x <= 1 for x in data['_GLOW'] + data['COLOR_0'])

        coords = data['POSITION']
        bounds = [(round(min(coords[i::3]), 3), round(max(coords[i::3]), 3)) for i in range(3)]
        print(name, len(data['indices']) // 3, bounds, flush=True)
    WORK.mkdir(parents=True, exist_ok=True)
    path = WORK / 'planting.json'
    path.write_text(json.dumps(pieces))
    subprocess.run(['node', HERE / 'pack.mjs', path], check=True, cwd=HERE.parents[2])
