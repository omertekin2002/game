"""Pip's Nook. Metres, Y up, +Z out of the cabinet. Deterministic brushwork."""

import json
import subprocess
import sys
from itertools import pairwise
from math import copysign, cos, exp, hypot, pi, sin, tau
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
WORK = Path.home() / "starseed-art/work/nook"
sys.path.insert(0, str(HERE.parent))
from plaza.build import (
    Y,
    Z,
    add,
    cross,
    kit,
    mix,
    mul,
    oval,
    part,
    pieces,
    point,
    spin,
    strip,
    tube,
    turned,
    unit,
)

WOOD = "a8744c"
RIM = "cf9c68"
DARK = "734329"
DEEP = "54362a"
MILK = "f6e8cc"
GOLD = "edb956"


def fan(a, b, c):
    kit.mesh["indices"].extend([a, b, c])


def quad(a, b, c, d):
    fan(a, b, c)
    fan(a, c, d)


def roundrect(w, h, r, n=2):
    # Relative coordinates and outward normals, CCW from the lower right.
    return [
        (i * (w / 2 - r) + r * cos(a), j * (h / 2 - r) + r * sin(a), cos(a), sin(a))
        for k, (i, j) in enumerate([(1, -1), (1, 1), (-1, 1), (-1, -1)])
        for m in range(n + 1)
        for a in [(k - 1 + m / n) * pi / 2]
    ]


def slab(
    p,
    w,
    h,
    d,
    r,
    c,
    *,
    n=2,
    ink=False,
    flat=False,
    angle=0,
    bev=None,
    curve=None,
    g=0.055,
    outline=None,
):
    # Extrude a round profile through four loops. Colour folds into the underside.
    b = bev or min(0.018, d * 0.26, r * 0.55)

    def vec(x, y, z):
        a = x * cos(angle) - y * sin(angle)
        v = x * sin(angle) + y * cos(angle)
        return (a, z, -v) if flat else (a, v, z)

    rows = []
    contour = outline or roundrect(w, h, r, n)
    for z, inset, slope, tone in [
        (-d / 2, b, -5, mix(c, DARK, 0.36)),
        (-d / 2 + b, 0, -0.24, mix(c, DARK, 0.26)),
        (d / 2 - b, 0, 0.18, c),
        (d / 2, b, 5, mix(c, "ffe0a1", 0.21)),
    ]:
        row = []
        for x, y, nx, ny in contour:
            u, v = x - nx * inset, y - ny * inset
            if curve:
                u, v = curve(u, v)
            col = mix(tone, DARK, max(0, -ny) * (0.04 if h > 1.4 else 0.24))
            row.append(point(add(p, vec(u, v, z)), vec(nx, ny, slope), col, g, ink))
        rows.append(row)
    strip(
        [
            [
                point(
                    add(p, vec(0, 0, -d / 2)), vec(0, 0, -1), mix(c, DARK, 0.42), g, ink
                )
            ],
            *rows,
            [point(add(p, vec(0, 0, d / 2)), vec(0, 0, 1), c, g, ink)],
        ]
    )


def leaf(p, dx, dy, width, c, depth=0.018, flat=False):
    # Folded almond, warm edge against a dark half, raised centre vein.
    across = unit((dy, -dx, 0))

    def orient(q):
        return (q[0], q[2], -q[1]) if flat else q

    for side in [-1, 1]:
        prev = None
        for t in [0, 0.22, 0.49, 0.72, 0.9, 1]:
            rise = sin(pi * t) ** 0.75
            row = []
            for f in [0, side]:
                a = add(
                    (dx * t, dy * t, depth * (rise if f == 0 else -0.07)),
                    mul(across, width * (f + 0.15 * t) * rise),
                )
                row.append(
                    point(
                        add(p, orient(a)),
                        orient(add(Z, mul(across, 0.51 * f))),
                        mix(
                            c,
                            "fff3a4" if f == 0 else "476a3e",
                            0.48 if f == 0 else 0.26 + 0.17 * side,
                        ),
                        0.105,
                    )
                )
            if prev:
                q = prev + row[::-1]
                if side < 0:
                    q = q[::-1]
                if t == 0.22:
                    fan(q[0], q[2], q[3]) if side > 0 else fan(q[0], q[1], q[2])
                elif t == 1:
                    fan(q[0], q[1], q[2]) if side > 0 else fan(q[0], q[2], q[3])
                else:
                    quad(*q)
            prev = row


def stud(p, r, c=GOLD):
    spin(
        p,
        [
            (r, -0.009, DARK, 0),
            (r, 0.002, WOOD, 0.38),
            (0.84 * r, 0.009, c, 1),
            (0, 0.016, "ffe399", 1),
        ],
        10,
        axis=Z,
        g=0.15,
    )


def roots(s):
    part("nook_rib_a" if s == 1 else "nook_rib_b")
    # An uneven fluted bole. Root ends dive through the ground or the ceiling.
    trunk = [
        (-0.02, -0.065, 0.005, 0.228),
        (-0.024, 0.085, 0.008, 0.212),
        (0.004, 0.26, -0.005, 0.168),
        (0.04, 0.54, -0.006, 0.135),
        (0.048, 0.94, 0.004, 0.122),
        # Seat both 115 mm arch ends in the bole, including the outer flute.
        (0, 1.43, 0, 0.153),
        (-0.042, 1.87, 0.008, 0.128),
        (-0.006, 2.18, 0.01, 0.148),
        (0.021, 2.43, 0.046, 0.173),
        (0.024, 2.83, -0.076, 0.115),
        (0.021, 3.136, -0.145, 0.092),
    ]
    rows = []
    for i, (x, y, z, r) in enumerate(trunk):
        row = []
        if s < 0 and i != 5:
            x += 0.037 * sin(4 * y)
            r *= 0.96 + 0.062 * cos(2 * y)
        for j in range(12):
            a = tau * j / 12 + 0.1 * sin(y * 2)
            f = cos(3 * a + 0.8 * sin(2 * y) + s * 0.36)
            d = (sin(a), 0, cos(a))
            col = mix(DEEP, "ac764c", 0.47 + 0.48 * f)
            col = mix(col, "603524", 0.38 if i in (0, 1, 10, 11) else 0.07)
            row.append(
                point(
                    add((s * x, y, z), mul(d, r * (1 + 0.092 * f))),
                    add(d, (0, 0.14 if i < 4 else -0.08, 0)),
                    col,
                    0.06,
                )
            )
        rows.append(row)
    strip(rows)

    def grain(i, a, d):
        return mix("623b2a", "a8744c", 0.43 + 0.34 * cos(3 * a + i * 0.21))

    for k in (-1, 1):
        tube(
            [
                (s * 0.034, 0.401, 0.026, 0.051),
                (k * 0.056, 0.205, 0.094, 0.086),
                (k * 0.165, 0.052, 0.164, 0.066),
                (k * 0.215, -0.1, 0.182, 0.037),
            ],
            6,
            grain,
        )
        u = 0.95 if s * k == 1 else 0.8
        tube(
            [
                (s * -0.016, 2.155, -0.01, 0.037),
                (k * 0.071, 2.433, 0.069, 0.115),
                (k * 0.185, 2.608, 0.159, 0.118),
                (k * 0.34, 2.732, 0.3, 0.101),
                (k * 0.526, 2.81, 0.465, 0.094),
                (k * 0.739, 2.86, 0.724, 0.077),
                (k * u, 2.937, 1, 0.071),
                (k * (u + 0.057), 3.114, 1.131, 0.049),
            ],
            6,
            grain,
        )


def ceiling():
    part("nook_ceiling")
    # Identical end sections and tangent at the tile join. No exposed end caps.
    rows = []
    for i in range(17):
        t = tau * i / 16
        row = []
        for k in range(12):
            a = tau * k / 12
            f = cos(3 * a + 0.6 * sin(t))
            r = (0.115 + 0.018 * sin(t)) * (1 + 0.052 * f)
            col = mix(DEEP, "996344", 0.52 + 0.38 * f)
            row.append(
                point(
                    (
                        i / 8 - 1,
                        2.925 + 0.027 * cos(t) + r * cos(a),
                        0.089 * sin(t) + r * sin(a),
                    ),
                    (0.085 * sin(t) * cos(a) - 0.28 * cos(t) * sin(a), cos(a), sin(a)),
                    col,
                    0.065,
                )
            )
        rows.append(row)
    strip(rows)


def cabinet():
    part("nook_cabinet")
    # The backs all end on z=.05. The inner loops bake warm shadow under each shelf.
    for i in range(4):
        for j in range(4):
            x = (i - 1.5) * 0.46
            y = 0.355 + j * 0.53
            rows = []
            for w, h, c in [(0.46, 0.53, "925939"), (0.329, 0.347, "d5ba96")]:
                rows.append(
                    [
                        point(
                            (x + a * w / 2, y + b * h / 2, 0.05),
                            Z,
                            mix(c, "9b643c", 0.18 * (b + 1)),
                            0.09,
                        )
                        for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
                    ]
                )
            strip(rows + [[point((x, y - 0.024, 0.05), Z, "e6d3b0", 0.066)]])
    slab((0, 1.14, 0.021), 1.84, 2.154, 0.04, 0.012, WOOD, n=1)
    for k in (-1, 1):
        x = 0.922 * k
        slab((x, 1.147, 0.21), 0.056, 2.19, 0.4, 0.022, WOOD, ink=True)
        spin(
            (x * 0.977, 0.08, 0.375),
            [
                (0.025, 0, DARK, -1),
                (0.041, 0.063, WOOD, 0),
                (0.044, 0.112, RIM, 0.2),
                (0.042, 1.96, WOOD, 0),
                (0.044, 2.067, RIM, 0.5),
                (0.03, 2.12, WOOD, 1),
            ],
            10,
        )
        for z in [0.106, 0.322]:
            oval((0.854 * k, 0.047, z), (0.074, 0.047, 0.076), DARK, 10, 5, 0.04, False)
    for i in range(5):
        y = 0.09 + i * 0.53
        slab((0, y, 0.2), 1.84, 0.06, 0.38, 0.027, RIM, n=1)
        if i in (0, 4):
            slab((0, y + 0.005, 0.386), 1.898, 0.057, 0.061, 0.027, WOOD)
    for x in [-0.46, 0, 0.46]:
        slab((x, 1.14, 0.18), 0.04, 2.1, 0.34, 0.018, WOOD, n=1)
    # Quarter-round haunches return all the way to the back, including the two far corners.
    for i in range(4):
        for j in range(4):
            y = 0.59 + 0.53 * j
            for k in (-1, 1):
                x = (i - 1.5) * 0.46 + k * (0.204 if i + k in (-1, 4) else 0.21)
                row = []
                for a in np.linspace(0, pi / 2, 5):
                    u, v = cos(a), sin(a)
                    row.append(
                        [
                            point(
                                (x - k * 0.066 * (1 - u), y - 0.066 * (1 - v), z),
                                (-k * u, -v, 0),
                                c,
                                0.055,
                            )
                            for z, c in [(0.049, DARK), (0.347, WOOD)]
                        ]
                    )
                for a, b in pairwise(row):
                    q = [a[0], a[1], b[1], b[0]]
                    quad(*(q if k > 0 else q[::-1]))
                pole = point((x, y, 0.347), Z, WOOD, 0.065)
                for a, b in pairwise(row):
                    fan(pole, *([b[1], a[1]] if k > 0 else [a[1], b[1]]))
    # Raised cornice across all four bays.
    slab(
        (0, 2.267, 0.207),
        1.898,
        0.078,
        0.394,
        0.037,
        WOOD,
        outline=arch(1.898, 0.078, 0.037, 0.125),
        n=3,
        ink=True,
    )
    path = [
        (x, 2.278 + 0.115 * (1 - (x / 0.92) ** 2), 0.394, 0.023)
        for x in np.linspace(-0.92, 0.92, 19)
    ]
    tube(path, 7, RIM)
    for k in [-1, 1]:
        leaf((0, 2.26, 0.404), k * 0.195, 0.09, 0.049, "85af43", 0.014)
        stud((k * 0.808, 2.272, 0.402), 0.023)
    stud((0, 2.262, 0.404), 0.026)
    # Compress only the crown, above the topmost shelf.
    a = kit.mesh["POSITION"]
    for i in range(1, len(a), 3):
        if a[i] > 2.24:
            a[i] = 2.24 + (a[i] - 2.24) * 0.628


def arch(w, h, r, lift):
    edges = roundrect(w, h, r, 3)
    for i in range(17):
        x = (w / 2 - r) * (1 - (i + 1) / 9)
        edges.insert(
            8 + i,
            (
                x,
                h / 2 + lift * (1 - (x / (w / 2 - r)) ** 2),
                *unit((2 * x * lift / (w / 2 - r) ** 2, 1)),
            ),
        )
    return edges


def bed():
    part("nook_bed")
    # Bowed boards, lower one at the toes. Mattress and two side rails.
    for s in [-1, 1]:
        z = 1.037 * s
        h, lift = (0.834, 0.236) if s < 0 else (0.304, 0.043)
        slab(
            (0, h / 2 + 0.038, z),
            1.08,
            h,
            0.096,
            0.081,
            WOOD,
            ink=True,
            outline=arch(1.08, h, 0.081, lift),
        )
        for k in [-1, 1]:
            spin(
                (k * 0.518, 0, z),
                [
                    (0, 0, DARK, -1),
                    (0.068, 0, DARK, 0),
                    (0.066, 0.101, RIM, 0.15),
                    (0.063, h - 0.026, WOOD, 0.05),
                    (0.07, h + 0.018, RIM, 0.24),
                    (0.047, h + 0.063, RIM, 0.8),
                    (0, h + 0.076, WOOD, 1),
                ],
                12,
                True,
            )
            stud((k * 0.521, h - 0.028, z + 0.061), 0.029)
    leaf((-0.112, 0.886, -0.989), 0.211, 0.126, 0.064, "b2c754", 0.027)
    for k in [-1, 1]:
        slab((k * 0.483, 0.244, 0), 0.13, 0.2, 1.99, 0.048, WOOD, n=1)
    slab(
        (0, 0.42, 0),
        1.034,
        1.98,
        0.231,
        0.123,
        "e9d7b1",
        ink=True,
        flat=True,
        n=3,
        bev=0.064,
    )
    # Pillow with a pinched welt and a hollow under Pip's head.
    rings = []
    for r, y, c, s in [
        (0.71, 0.523, "c69e87", -2),
        (1, 0.584, "dfc9a5", -0.6),
        (1.02, 0.603, "fff6d4", 0),
        (0.9, 0.672, MILK, 0.7),
        (0.64, 0.716, "fff5dc", 4),
        (0.34, 0.696, "efdfca", 6),
    ]:
        row = []
        for j in range(20):
            t = tau * j / 20
            x, v = (copysign(abs(a) ** 0.56, a) for a in (cos(t), sin(t)))
            row.append(
                point(
                    (
                        0.405 * x * r - 0.012,
                        y + 0.011 * cos(4 * t) + 0.009 * x,
                        -0.737 - 0.217 * v * r + 0.024 * x,
                    ),
                    (cos(t), s, -sin(t)),
                    c,
                    0.08,
                    False,
                )
            )
        rings.append(row)
    strip(
        [
            [point((0, 0.522, -0.737), (0, -1, 0), DARK, 0.04, False)],
            *rings,
            [point((0, 0.672, -0.737), Y, "d6bea9", 0.08, False)],
        ]
    )
    # Each patch is a surface with rolled, inset seams. The two outer columns wrap the sides.
    colors = ["7ca63f", MILK, "83b5d7", "a1bf50", "f1e3c0", "72b0d4"]
    pattern = ["340125", "203241", "312013", "041230", "520142", "310215"]

    def surface(u, v):
        x = (u - 3) * 0.242
        t = max(0, abs(u - 3) - 1.82) / 1.18
        if t:
            x = copysign(0.44 + 0.142 * sin(t * 1.64), x)
        # a diagonal lap at the pillow end, and the tuck around the foot
        z = -0.475 + 0.243 * v + 0.031 * sin(0.8 * u) + max(0, u - 3.7 - v) * 0.12
        y = (
            0.604
            + 0.036 * cos((u - 3) * 0.76)
            - 0.281 * t**2
            - 0.115 * max(0, v - 5) ** 2
        )
        y += 0.034 * exp(-((v - 0.3) ** 2)) + 0.009 * sin(3 * v + u)
        return np.array((x, y, z))

    def quilt(u, v):
        p = surface(u, v)
        a = surface(u + 0.003, v) - surface(u - 0.003, v)
        b = surface(u, v + 0.003) - surface(u, v - 0.003)
        n = unit(cross(b, a))
        loft = abs(sin(pi * u) * sin(pi * v)) ** 0.66
        return (
            add(p, mul(n, 0.035 * loft)),
            unit(
                add(
                    n,
                    mul(unit(a), -0.17 * sin(2 * pi * u)),
                    mul(unit(b), -0.16 * sin(2 * pi * v)),
                )
            ),
            loft,
        )

    quilt_start = len(kit.mesh["_INK"])
    for i in range(6):
        for j in range(6):
            c = colors[int(pattern[j][i])]
            last = None
            for l in range(4):
                row = []
                for k in range(4):
                    p, n, f = quilt(i + k / 3, j + l / 3)
                    col = mix(c, "946254", 0.275 * (1 - f) ** 3)
                    row.append(point(p, n, mix(col, "fff2c9", 0.094 * f), 0.104))
                if last:
                    for k in range(3):
                        quad(last[k], row[k], row[k + 1], last[k + 1])
                last = row
    for edge, side in [
        (lambda u: (u, 0), (0, 0, -1)),
        (lambda u: (6 - u, 6), Z),
        (lambda u: (0, 6 - u), (0, -1, 0)),
        (lambda u: (6, u), (0, -1, 0)),
    ]:
        path = []
        for u in np.linspace(0, 6, 19):
            p, n, _ = quilt(*edge(u))
            q = add(p, mul(n, -0.119))
            path.append(
                [point(p, side, "ffe3ac", 0.08), point(q, side, "b48665", 0.03)]
            )
        for a, b in pairwise(path):
            quad(a[0], b[0], b[1], a[1])
    # Cream lining follows the dome over the folded corner. Its edges roll back
    # through the top layer instead of floating above the green fabric.
    path = []
    for u in np.linspace(0, 6, 19):
        p, n, _ = quilt(u, 0)
        path.append((*p, 0.034 if u < 3.7 else 0.039))
    tube(
        [(-0.549, 0.326, -0.48, 0), *path, (0.549, 0.326, -0.193, 0)],
        7,
        "fff0c8",
        0.12,
        reference=Y,
    )
    last = None
    for i in range(11):
        u = 3.67 + i * 0.233
        row = []
        for v, h, c in [
            (0, 0.012, "fff6d1"),
            (0.14, 0.044, "fff2d2"),
            (0.36, 0.029, "ffe7b0"),
            (0.43, -0.02, "d8ad78"),
        ]:
            p, n, _ = quilt(u, v * (u - 3.67))
            row.append(point(add(p, mul(n, h * min(1, i / 3))), n, c, 0.09))
        if last:
            for k in range(3):
                if i == 1:
                    fan(last[k], row[k + 1], row[k])
                else:
                    quad(last[k], last[k + 1], row[k + 1], row[k])
        last = row

    a = kit.mesh["POSITION"]
    for i in range(3 * quilt_start, len(a), 3):
        a[i] = (
            copysign(0.52 + 0.08 * (1 - exp(-max(0, abs(a[i]) - 0.52) / 0.083)), a[i])
            if abs(a[i]) > 0.52
            else a[i]
        )


def desk():
    part("nook_desk")

    def wave(x, y):
        return x, y + 0.021 * sin(6 * x + 0.3) + 0.011 * sin(12 * x + 1)

    outline = roundrect(1.99, 0.848, 0.12, 4)
    for i in range(11):
        x = 0.875 - (i + 1) * 1.75 / 12
        outline.insert(10 + i, (x, 0.424, 0, 1))
        outline.append((-x, -0.424, 0, -1))
    slab(
        (0, 0.656, 0),
        1.99,
        0.85,
        0.128,
        0.12,
        "b87f50",
        flat=True,
        ink=True,
        curve=wave,
        outline=outline,
        bev=0.034,
    )
    for s in [-1, 1]:
        tube(
            [
                (-0.874, -0.012, s * 0.32, 0),
                (-0.874, -0.002, s * 0.32, 0.062),
                (-0.838, 0.069, s * 0.31, 0.081),
                (-0.793, 0.307, s * 0.263, 0.064),
                (-0.815, 0.477, s * 0.287, 0.083),
                (-0.85, 0.652, s * 0.316, 0.092),
                (-0.85, 0.659, s * 0.316, 0),
            ],
            10,
            lambda i, a, d: mix(DARK, WOOD, 0.31 + 0.31 * cos(3 * a) + 0.12 * i),
            ink=True,
        )
        tube(
            [
                (-0.806, 0.304, s * 0.263, 0.029),
                (-0.74, 0.461, s * 0.274, 0.049),
                (-0.614, 0.569, s * 0.301, 0.064),
                (-0.546, 0.659, s * 0.301, 0.061),
            ],
            8,
            WOOD,
        )
    slab((0.636, 0.322, -0.022), 0.612, 0.58, 0.702, 0.054, "895233", ink=True)
    for k in (-1, 1):
        oval((0.636 + k * 0.215, 0.035, 0.236), (0.075, 0.035, 0.073), DARK, 8, 4)
    for y in [0.214, 0.477]:
        slab((0.636, y, 0.35), 0.551, 0.244, 0.092, 0.072, "c48b59", bev=0.032)
        spin(
            (0.636, y, 0.381),
            [
                (0.041, 0, DARK, 0),
                (0.056, 0.021, DEEP, 0),
                (0.058, 0.032, DARK, 0.2),
                (0.043, 0.033, "b37627", 0.22),
                (0.037, 0.053, GOLD, 0.4),
                (0.02, 0.063, "cc8734", 1),
                (0, 0.068, WOOD, 1),
            ],
            12,
            axis=Z,
            g=0.13,
        )
    # Three cloth-bound books, gilt spine bands and a cream paper block.
    books = len(kit.mesh["_INK"])
    for i, (col, a, w) in enumerate(
        [("a64f38", -0.09, 0.39), ("3f8397", 0.078, 0.353), ("739344", -0.174, 0.334)]
    ):
        y = 0.72 + 0.083 * i

        def local(x, h, z, a=a, y=y):
            return (
                -0.654 + x * cos(a) + z * sin(a),
                y + h,
                -0.113 - x * sin(a) + z * cos(a),
            )

        slab(
            local(0, 0.0415, 0),
            w - 0.023,
            0.26,
            0.064,
            0.02,
            "f1d3a3",
            flat=True,
            angle=a,
            n=1,
        )
        for dy in [0.007, 0.076]:
            slab(local(0, dy, 0), w, 0.29, 0.014, 0.025, col, n=1, flat=True, angle=a)
        tube(
            [
                (*local(x, 0.041, 0.12), r)
                for x, r in [
                    (-w * 0.493, 0),
                    (-w * 0.49, 0.039),
                    (w * 0.49, 0.039),
                    (w * 0.493, 0),
                ]
            ],
            8,
            col,
        )
        for x in [-0.33 * w, 0.33 * w]:
            tube(
                [(*local(u, 0.041, 0.122), 0.04) for u in (x - 0.011, x + 0.011)],
                8,
                GOLD,
                0.17,
            )
    for j in range(books, len(kit.mesh["_INK"])):
        a = kit.mesh["POSITION"]
        a[3 * j + 1] = 0.72 + (a[3 * j + 1] - 0.72) * 0.94
    # Leather sketchbook, curved leaves with a folded gutter and one botanical study.
    slab((-0.039, 0.733, 0.129), 0.611, 0.411, 0.026, 0.028, "884c35", flat=True, n=1)
    for s in [-1, 1]:
        last = None
        for x, y in [
            (0, 0.76),
            (0.047, 0.797),
            (0.142, 0.797),
            (0.246, 0.797),
            (0.283, 0.78),
        ]:
            row = [
                point((-0.039 + x * s, h, 0.129 + z), n, c, 0.11)
                for z, h, n, c in [
                    (0.191, 0.745, Z, "c49261"),
                    (0.191, y, Y, MILK if x else "c5a17d"),
                    (-0.191, y, Y, "fff7dd" if x else "c5a17d"),
                    (-0.191, 0.745, (0, 0, -1), "d4a676"),
                ]
            ]
            if last:
                for i in range(3):
                    q = [last[i], row[i], row[i + 1], last[i + 1]]
                    quad(*(q if s > 0 else q[::-1]))
            last = row
        quad(*([row[0], row[1], row[2], row[3]] if s < 0 else row[::-1]))

    # Press the drawing into the page curvature, leaving a thin ochre midrib.
    def paper(x):
        return float(
            np.interp(
                x + 0.039,
                [0, 0.047, 0.142, 0.246, 0.283],
                [0.76, 0.797, 0.797, 0.797, 0.78],
            )
        )

    start = len(kit.mesh["_INK"])
    leaf((0.049, 0.803, 0.213), 0.105, 0.193, 0.063, "377554", 0.002, flat=True)
    for j in range(start, len(kit.mesh["_INK"])):
        kit.mesh["POSITION"][j * 3 + 1] = paper(kit.mesh["POSITION"][j * 3]) + 0.0018

    def stroke(x, z, u, v, w, c):
        l = hypot(u - x, v - z)
        a, b = (v - z) * w / l, (x - u) * w / l
        quad(
            *[
                point((q, paper(q) + 0.003, r), Y, c, 0.04)
                for q, r in [
                    (x - a, z - b),
                    (u - a, v - b),
                    (u + a, v + b),
                    (x + a, z + b),
                ]
            ]
        )

    stroke(0.018, 0.265, 0.052, 0.204, 0.004, "416338")
    stroke(0.05, 0.21, 0.104, 0.112, 0.003, "f7db8c")
    stroke(0.104, 0.112, 0.143, 0.041, 0.002, "f7db8c")
    for x, z in [(0.076, 0.163), (0.098, 0.122), (0.119, 0.084)]:
        stroke(x, z, x - 0.018, z - 0.048, 0.0019, "e9d587")
        stroke(x, z, x + 0.047, z - 0.016, 0.0019, "e9d587")
    pot = len(kit.mesh["_INK"])
    # A flared lip, liquid in the opening and a broad notched quill.
    spin(
        (0.477, 0.719, -0.117),
        [
            (0.063, 0, "374361", 0),
            (0.089, 0.033, "37527c", -0.4),
            (0.087, 0.106, "487ead", 0.4),
            (0.055, 0.131, "3b647e", 0.6),
            (0.056, 0.149, DARK, 0),
            (0.067, 0.153, GOLD, 0),
            (0.067, 0.171, GOLD, 1),
            (0.048, 0.172, GOLD, 1),
            (0.047, 0.158, "36354a", 2),
            (0, 0.157, "2e324b", 1),
        ],
        14,
        g=0.088,
        inner=(7, 8),
    )
    quill = len(kit.mesh["_INK"])
    tube(
        [
            (0.478, 0.861, -0.116, 0.009),
            (0.52, 0.946, -0.122, 0.008),
            (0.687, 1.189, -0.17, 0.005),
        ],
        6,
        RIM,
    )
    track = [
        (0.511, 0.926, 0),
        (0.521, 0.949, 0.033),
        (0.551, 1.008, 0.058),
        (0.578, 1.047, 0.062),
        (0.589, 1.058, 0.032),
        (0.591, 1.066, 0.061),
        (0.617, 1.106, 0.055),
        (0.64, 1.14, 0.048),
        (0.65, 1.149, 0.026),
        (0.654, 1.16, 0.042),
        (0.699, 1.206, 0.038),
        (0.762, 1.255, 0),
    ]
    for s in (-1, 1):
        last = None
        for j, (x, y, r) in enumerate(track):
            row = []
            for k in [-1, 0, 1]:
                u = (r if k == 1 or j not in [4, 8] else 0.052) * k
                row.append(
                    point(
                        (
                            x + u * 0.83,
                            y - 0.55 * u,
                            -0.119 - 0.16 * (y - 0.92) + (0.008 if not k and r else 0),
                        ),
                        (0.46 * k, 0.14, s),
                        "fff3cd" if not k else ("98d6da" if k > 0 else "5595ac"),
                        0.16,
                    )
                )
            if last:
                for i in range(2):
                    q = [last[i], last[i + 1], row[i + 1], row[i]]
                    if j == 1:
                        q = q[1:]
                    elif j == len(track) - 1:
                        q = q[:3]
                    if s < 0:
                        q = q[::-1]
                    (quad if len(q) == 4 else fan)(*q)
            last = row

    # Tip the quill out over the right drawer, pivoting inside the ink.
    a, n = kit.mesh["POSITION"], kit.mesh["NORMAL"]
    for j in range(pot, len(kit.mesh["_INK"])):
        i = 3 * j
        if j < quill:
            a[i] -= 0.044
            a[i + 1] = 0.719 + 0.666 * (a[i + 1] - 0.719)
        else:
            dx, dy = a[i] - 0.477, a[i + 1] - 0.861
            a[i] = 0.433 + 0.87 * dx + 0.493 * dy
            a[i + 1] = 0.812 + 0.66 * (0.87 * dy - 0.493 * dx)
            u, v, w = n[i : i + 3]
            n[i : i + 3] = unit(
                (0.87 * u + 0.493 * v, (0.87 * v - 0.493 * u) / 0.66, w)
            )
    for j in range(1, len(a), 3):
        if a[j] < 0.03:
            a[j] = max(0, a[j])


def exit_door():
    part("nook_exit")
    # Match the outside's wide central board, two narrow ones and honey glass.
    slab((0, 1.294, -0.03), 2.026, 2.63, 0.103, 0.12, "3e622a", n=2)
    for x, w, c in [
        (-0.711, 0.542, "568e32"),
        (0, 0.857, "609834"),
        (0.711, 0.542, "588e31"),
    ]:

        def bow(u, v, x=x):
            return u, v - max(0, v / 1.3) * (0.57 * ((u + x) / 0.99) ** 2)

        slab((x, 1.262, 0.05), w, 2.554, 0.094, 0.043, c, curve=bow, n=3, g=0.066)
    for y, w in [(0.427, 1.925), (2.006, 1.766)]:
        slab((0, y, 0.13), w, 0.135, 0.086, 0.055, "99623f", ink=True, n=3)
        for s in [-1, 1]:
            stud((s * (w / 2 - 0.092), y, 0.174), 0.029)
    turned(
        (0, 1.488, 0.097),
        [
            (0.365, -0.009, "603025", -0.1, 0.056),
            (0.368, 0.023, "643629", 0.1, 0.08),
            (0.346, 0.067, "864121", 1.25, 0.09),
            (0.315, 0.074, "c48235", 2, 0.13),
            (0.289, 0.065, "ffdc77", 4, 0.29),
            (0.279, 0.038, "7c3b29", 5, 0.08),
            (0.279, 0.038, "ffb64d", 4, 0.41),
            (0, 0.05, "ffe2a0", 1, 0.65),
        ],
        40,
        False,
        Z,
    )
    for w, h in [(0.593, 0.039), (0.041, 0.588)]:
        slab((0, 1.488, 0.156 if w > h else 0.159), w, h, 0.029, 0.015, "7c482a", n=1)
    spin(
        (0.684, 1.022, 0.09),
        [
            (0.108, 0, DARK, 0),
            (0.109, 0.018, DARK, 0.3),
            (0.088, 0.037, GOLD, 0.9),
            (0.044, 0.04, WOOD, 1),
            (0.043, 0.079, DARK, 0.1),
            (0.073, 0.096, "be792b", -0.5),
            (0.081, 0.131, "d4892e", 0),
            (0.064, 0.172, "ffbd46", 0.9),
            (0.037, 0.196, "ffda79", 1),
            (0, 0.2, "e4aa42", 1),
        ],
        16,
        axis=Z,
        g=0.102,
    )
    for s in [-1, 1]:
        leaf((0, 1.017, 0.097), s * 0.129, 0.074, 0.043, "9ad445", 0.018)
    stud((0, 1.015, 0.097), 0.025)


def earth():
    rng = np.random.default_rng(19725)
    n = 1024

    def clouds(scale):
        raw = rng.standard_normal((scale, scale)).astype("f")
        full = Image.fromarray(np.pad(raw, 2, mode="wrap"))
        return np.asarray(
            full.resize(
                (n, n), Image.Resampling.BICUBIC, box=(2, 2, scale + 2, scale + 2)
            )
        )

    field = (
        clouds(6) * 3.4
        + clouds(12) * 2.6
        + clouds(24) * 1.7
        + clouds(47) * 1.36
        + clouds(104)
        + clouds(233) * 1.2
    )
    sheen = np.maximum(0, clouds(15) * 0.8 + clouds(38) * 0.32 - 0.49) * 2.55
    field += sheen + rng.normal(size=(n, n)) * 1.97
    color = np.asarray([185, 143, 102])[None, None, :] + field[:, :, None] * [
        0.85,
        1,
        0.92,
    ]
    for i in range(51):
        x, y = rng.integers(0, n, size=2)
        a = rng.random() * tau
        u, v = np.mgrid[-16:17, -16:17]
        r = rng.uniform(2, 7.6)
        t = (u * cos(a) + v * sin(a)) / r
        b = (v * cos(a) - u * sin(a)) / (r * rng.uniform(0.45, 0.86))
        d = t * t + b * b
        idx = ((y + u) % n, (x + v) % n)
        shade = np.exp(-d * 0.44)[:, :, None]
        mask = np.clip(2.45 - 2 * d, 0, 1)[:, :, None]
        color[idx] = color[idx] * (1 - 0.068 * shade) * (1 - mask) + mask * (
            [205, 179, 144] - np.clip(9 * u / r, -8, 20)[:, :, None]
        )
    src = Image.fromarray(np.clip(color, 0, 255).astype("uint8"))
    for suffix, k in [("", 1024), ("_lo", 512)]:
        dest = (
            HERE.parents[2] / f"assets/realms/under_roots/floor_earth_hd{suffix}.webp"
        )
        src.resize((k, k), Image.Resampling.LANCZOS).save(dest, quality=91, method=6)
        print(dest.name, dest.stat().st_size)
        assert dest.stat().st_size <= (110000 if k == 1024 else 40000)


def build():
    WORK.mkdir(parents=True, exist_ok=True)
    roots(1)
    roots(-1)
    ceiling()
    cabinet()
    bed()
    desk()
    exit_door()
    limits = {
        "rib_a": 500,
        "rib_b": 500,
        "ceiling": 500,
        "cabinet": 2880,
        "desk": 2560,
        "bed": 2880,
        "exit": 1920,
    }
    for name, data in pieces.items():
        count = len(data["indices"]) // 3
        print(name, count, flush=True)
        assert count <= limits[name.removeprefix("nook_")]
        for i, j, k in zip(*[iter(data["indices"])] * 3):
            assert data["_INK"][i] == data["_INK"][j] == data["_INK"][k]
        assert all(0 <= x <= 1 for x in data["_GLOW"] + data["COLOR_0"])
    path = WORK / "nook.json"
    path.write_text(json.dumps(pieces))
    subprocess.run(["node", HERE / "pack.mjs", path], check=True, cwd=HERE.parents[2])
    assert (HERE.parents[2] / "assets/models/kit_nook.glb").stat().st_size < 250000
    earth()


if __name__ == "__main__":
    build()
