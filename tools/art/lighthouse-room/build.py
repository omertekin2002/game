"""Pinch's rooms. Wall tiles are two metres across, with +Z into the room."""

import json
import subprocess
import tempfile
from itertools import pairwise
from math import cos, pi, sin, sqrt, tau
from pathlib import Path

from geometry import (
    X,
    Y,
    Z,
    check,
    face,
    gold,
    meshes,
    mix,
    oval,
    slab,
    start,
    stitch,
    sweep,
    turn,
    v,
)
from paint import paint

ROOT = Path(__file__).resolve().parents[3]
cream = "f1e2c4"
coral = "f5806d"
oak = "b17c50"
dark = "754628"
light = "d09a65"
brass = "d6a142"
pearl = "fff1cc"
front = (X, Z, Y)


def quad(points, normal, col):
    face(*(v(p, normal, col) for p in points))


def trim(width, back, rows):
    last = None
    for height, depth, tone, slope in rows:
        row = [v((x, height, back + depth), (0, slope, 1), tone) for x in (-width, width)]
        if last:
            stitch(last, row, False)
        last = row


def wall(corner):
    start("lh_corner" if corner else "lh_wall")
    z = sqrt(2) if corner else 1
    width = z + 0.009 if corner else z
    quad([(-width, 0.73, z), (width, 0.73, z), (width, 3.0, z), (-width, 3.0, z)], Z, cream)
    # Each half-groove ends exactly on a tile boundary. Short, warm contact shade.
    n = 11 if corner else 8
    for j in range(n):
        mid = width * ((2 * j + 1) / n - 1)
        tone = ["a9cdc4", "adcec4", "a5c9c0", "abcdc3"][j % 4]
        old = None
        for offset, d, color, nx in [
            (-1, 0.003, "83a9a1", -0.4),
            (-0.924, 0.011, tone, -0.12),
            (0.88, 0.011, tone, 0),
            (0.945, 0.01, "bdd8c9", 0.15),
            (1, 0.003, "83a9a1", 0.4),
        ]:
            col = mix(color, "866b51", 0.17)
            row = [
                v((mid + offset * width / n, h, z + d), (nx, 0, 1), c)
                for h, c in [(0.1, col), (0.18, color), (0.635, color), (0.681, col)]
            ]
            if old:
                stitch(old, row, False)
            old = row
    trim(
        width,
        z,
        [
            (0, 0.022, dark, 0),
            (0.088, 0.022, "a37249", 0),
            (0.104, 0.028, oak, 0.3),
            (0.116, 0.024, light, 0.9),
            (0.124, 0.001, light, 6),
        ],
    )
    trim(
        width,
        z,
        [
            (0.661, 0.004, "795535", -2),
            (0.67, 0.021, dark, -1),
            (0.68, 0.028, oak, -0.2),
            (0.723, 0.028, "b78252", 0.14),
            (0.739, 0.022, light, 1),
            (0.746, 0, "d8a773", 4),
        ],
    )
    trim(
        width,
        z,
        [
            (1.98, 0, "d3b895", -2),
            (1.99, 0.011, pearl, -0.3),
            (2, 0.012, pearl, 0.2),
            (2, 0.012, "de685a", 0),
            (2.016, 0.016, coral, 0.1),
            (2.548, 0.016, coral, 0),
            (2.56, 0.011, "ffa28a", 0.4),
            (2.56, 0.011, pearl, 0),
            (2.575, 0.009, pearl, 0.3),
            (2.582, 0, cream, 3),
        ],
    )


def ceiling():
    start("lh_beams")
    quad([(-1, 3, -1), (1, 3, -1), (1, 3, 1), (-1, 3, 1)], (0, -1, 0), cream)
    old = None
    for z, h, k, t, color in [
        (-0.11, 3, -1, 0, "6a402d"),
        (-0.11, 2.889, -1, 0, "895639"),
        (-0.105, 2.871, -0.84, -0.55, "996744"),
        (-0.09, 2.861, -0.45, -0.9, "b07b50"),
        (-0.078, 2.858, 0, -1, "bd8a59"),
        (0.078, 2.858, 0, -1, "bd8a59"),
        (0.09, 2.861, 0.45, -0.9, "b07b50"),
        (0.105, 2.871, 0.84, -0.55, "996744"),
        (0.11, 2.889, 1, 0, "895639"),
        (0.11, 3, 1, 0, "6a402d"),
    ]:
        row = [v((x, h, z), (0, t, k), color) for x in (-1, 1)]
        if old:
            stitch(old, row, False)
        old = row
    # Bracket facing into the room. The curved underside is a quarter cove.
    start("lh_beams_corner")
    path = [(-0.11, 2.59), (0.121, 2.59), (0.144, 2.604)]
    for i in range(8):
        a = pi - i * pi / 14
        path.append((0.345 + 0.196 * cos(a), 2.617 + 0.196 * sin(a)))
    path.extend([(0.369, 2.813), (0.383, 2.832), (0.383, 2.86), (-0.11, 2.86)])
    old = None
    for j, (d, y) in enumerate(path):
        lo = path[max(0, j - 1)]
        hi = path[min(j + 1, len(path) - 1)]
        row = [v((x, y, d), (0, lo[0] - hi[0], hi[1] - lo[1]), "b98256") for x in (-0.087, 0.087)]
        if old:
            stitch(old, row, False)
        old = row
    for s in (-1, 1):
        ed = [v((s * 0.087, y, d), (s, 0, 0), oak if j > 2 else dark) for j, (d, y) in enumerate(path)]
        for i in range(1, len(ed) - 1):
            face(ed[-1], ed[i - 1], ed[i])


def window():
    start("lh_porthole")
    base = (0, 1.5, 0)
    turn(
        40,
        [
            (0.447, 0.026, -134, "263858"),
            (0.635, 0.002, -60, "253755"),
            (0.669, 0.068, 4, "35517d"),
            (0.635, 0.13, 53, "45669a"),
            (0.56, 0.145, 99, "506d9b"),
            (0.47, 0.097, 155, "243956"),
            (0.447, 0.026, -134, "263858"),
        ],
        base,
        1,
        front,
    )
    turn(
        40,
        [
            (0.541, 0.125, 25, "98612f"),
            (0.522, 0.151, 66, gold),
            (0.483, 0.151, 114, "f2c667"),
            (0.456, 0.044, 171, "91572d"),
        ],
        base,
        0,
        front,
    )
    for j in range(8):
        a = tau * (j + 0.5) / 8
        turn(
            7,
            [(0.034, 0.122, 0, "9c682d"), (0.029, 0.154, 41, gold), (0, 0.178, 90, pearl)],
            (0.594 * sin(a), 1.5 + 0.594 * cos(a), 0),
            0,
            front,
        )


def arch():
    start("lh_arch")
    # The original one-metre reveal reaches a 2.60 m crown.
    arc = [(cos(i * pi / 28), 1.9 + 0.7 * sin(i * pi / 28)) for i in range(29)]

    def reveal(a, b, z):
        return v((a, b, z), (-a, -(b - 1.9) / 0.49, 0), "e4cfaf")

    def edge(y):
        return min(1, sqrt(max(0, 1 - ((y - 1.9) / 0.8) ** 2)) * 1.065)

    for (x, y), (u, w) in pairwise(arc):
        quad([(x, y, 1), (x, 3, 1), (u, 3, 1), (u, w, 1)], Z, cream)
        face(reveal(x, y, 1), reveal(x, y, -0.18), reveal(u, w, -0.18), reveal(u, w, 1))
    for s in (-1, 1):
        quad([(s, 0, -0.18), (s, 0, 1), (s, 1.9, 1), (s, 1.9, -0.18)], (-s, 0, 0), "ebd9ba")

        # Continue the raised stripe up to the curved edge of the moulding.
        def stripe(u, y, side=s):
            return side * u, y, 1.016

        for y1, y2 in pairwise([2.0, 2.12, 2.24, 2.36, 2.46, 2.56]):
            quad([stripe(1, y1), stripe(edge(y1), y1), stripe(edge(y2), y2), stripe(1, y2)], Z, coral)
        outline = [
            (-0.138, -0.115),
            (0.138, -0.115),
            (0.138, 0.087),
            (0.114, 0.116),
            (-0.114, 0.116),
            (-0.138, 0.087),
        ]
        slab(outline, (s, 0.001, 1), (X, Y, Z), 0.23, 0.018, ("9e856b", "bca58a", "ddc8a3", "f3ddba"))
    # A rounded moulding, lighter across its crown.
    path = [(1, 0.214)] + arc + [(-1, 0.214)]
    old = None
    for x, y in path:
        dx = x
        dy = max(0, (y - 1.9) / 0.49)
        length = sqrt(dx * dx + dy * dy)
        dx /= length
        dy /= length
        row = [
            v((x + r * dx, y + r * dy, z), (s * dx, s * dy, t), c)
            for r, z, s, t, c in [
                (0.103, 0.988, 1, 0, "c55343"),
                (0.103, 1.052, 1, 0.1, "df6853"),
                (0.084, 1.088, 0.64, 0.8, coral),
                (0.052, 1.104, 0.3, 1, "ff9880"),
                (-0.013, 1.108, 0, 1, coral),
                (-0.05, 1.094, -0.59, 0.8, "ea705c"),
                (-0.071, 1.062, -1, 0.35, "d35c50"),
                (-0.071, 0.98, -1, 0, "ba4c40"),
            ]
        ]
        if old:
            stitch(old, row, False)
        old = row


def door():
    start("lh_door")
    # Five elliptical plank tops. Narrow bevels share a deep blue seam.
    for j, col in enumerate(["30598c", "3a68a4", "345c94", "38669d", "2f598e"]):
        old = None
        for t, z, n, c in [
            (0, 0.064, -0.8, "1e385f"),
            (0.04, 0.08, -0.25, "507ab2"),
            (0.12, 0.08, 0, col),
            (0.3, 0.08, 0, col),
            (0.5, 0.08, 0, col),
            (0.7, 0.08, 0, col),
            (0.88, 0.08, 0, col),
            (0.96, 0.08, 0.28, col),
            (1, 0.064, 0.8, "1e385f"),
        ]:
            x = -1 + 0.4 * (j + t)
            top = 1.9 + 0.7 * sqrt(max(0, 1 - x * x)) + 0.012
            row = [
                v((x, h, z), (n, 0, 1), k)
                for h, k in [(0, mix(c, "162c51", 0.32)), (0.29, c), (top, c)]
            ]
            if old:
                stitch(old, row, False)
            old = row
    for y in [0.42, 1.92]:
        outline = [
            (-1, -0.061),
            (-0.42, -0.061),
            (-0.32, -0.084),
            (-0.227, 0),
            (-0.32, 0.084),
            (-0.42, 0.061),
            (-1, 0.061),
        ]
        slab(outline, (0, y, 0.078), front, 0.043, 0.009, ("482d27", "583629", "6e442e", "67402f"))
        for x in [-0.9, -0.57, -0.32]:
            turn(
                8,
                [(0.026, 0.119, 0, brass), (0.024, 0.134, 45, gold), (0, 0.14, 90, pearl)],
                (x, y, 0),
                0,
                front,
            )
    turn(
        26,
        [
            (0.29, 0.079, 0, "945927"),
            (0.29, 0.119, 6, brass),
            (0.273, 0.14, 55, gold),
            (0.233, 0.145, 100, "f7ce74"),
            (0.219, 0.125, 157, brass),
            (0.219, 0.1, 180, "9b6834"),
        ],
        (0, 1.406, 0),
        0,
        front,
    )
    turn(26, [(0.221, 0.109, 55, "afe0df"), (0, 0.115, 90, "f4fbeb")], (0, 1.406, 0), 0, front, 0.35)
    turn(
        14,
        [
            (0.072, 0.078, 0, "996434"),
            (0.072, 0.137, 28, brass),
            (0.059, 0.157, 70, gold),
            (0, 0.159, 90, brass),
        ],
        (0.715, 1.199, 0),
        0,
        front,
    )
    loop = [
        (0.715 + 0.098 * sin(tau * i / 18), 1.068 + 0.13 * cos(tau * i / 18), 0.164) for i in range(18)
    ]
    sweep(
        loop,
        [(0.024, 0.024)] * 18,
        lambda i, a: mix("c69b59", "ffe5a1", 0.5 + 0.45 * cos(2 * a + 2.3 * i)),
        7,
        0,
        Z,
        True,
    )


def rounded(w, d, r, n):
    return [
        ((w / 2 - r) * s + r * cos(t), (d / 2 - r) * k + r * sin(t))
        for i, (s, k) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)])
        for j in range(n + 1)
        for t in [(i + j / n) * pi / 2]
    ]


def rug():
    start("home_rug")
    old = None
    for w, d, r, y, c, t in [
        (2, 2.8, 0.114, 0.002, "9c4c46", 0.1),
        (1.996, 2.796, 0.112, 0.016, "ac5146", 0.5),
        (1.97, 2.77, 0.102, 0.025, "bd5b4e", 1),
        (1.78, 2.58, 0.08, 0.026, "bf5949", 1),
        (1.78, 2.58, 0.08, 0.026, "efdfbe", 1),
        (1.62, 2.42, 0.056, 0.026, "efdfbe", 1),
    ]:
        row = [v((x, y, z), ((1 - t) * x, t, (1 - t) * z), c) for x, z in rounded(w, d, r, 4)]
        if old:
            stitch(old, row)
        old = row
    # A fine value stripe in the field, with the motifs just above it.
    old = None
    for i in range(81):
        z = (i / 40 - 1) * 1.21
        bound = 0.811 - max(0, abs(z) - 1.16) * 0.72
        row = [v((x, 0.0259, z), Y, "c9695a" if i % 2 else "c66657") for x in (-bound, bound)]
        if old:
            stitch(old, row, False)
        old = row
    for mid in [-0.72, 0, 0.72]:
        for r, y, c in [(0.608, 0.0275, "efdfbe"), (0.416, 0.029, "d9a54a")]:
            p = [
                v(((x - z) / sqrt(2), y, mid + (x + z) / sqrt(2)), Y, c)
                for x, z in rounded(r, r, 0.046, 3)
            ]
            stitch(p, [v((0, y, mid), Y, c)] * len(p))
    for s in [-1, 1]:
        for i in range(10):
            x = (i - 4.5) * 0.191
            for j in [-1, 0, 1]:
                a = x + j * 0.03
                b = x + j * 0.039
                z = s * (1.493 - 0.006 * abs(j) + 0.006 * cos(i * 2))
                quad(
                    [
                        (a - 0.016, 0.012, s * 1.39),
                        (a + 0.016, 0.012, s * 1.39),
                        (b + 0.016, 0.006, z),
                        (b - 0.016, 0.006, z),
                    ],
                    Y,
                    "e4d1aa" if j else "f3e1be",
                )
            quad(
                [
                    (x - 0.047, 0.013, s * 1.398),
                    (x + 0.047, 0.013, s * 1.398),
                    (x + 0.047, 0.013, s * 1.422),
                    (x - 0.047, 0.013, s * 1.422),
                ],
                Y,
                "c79864",
            )


def table():
    start("home_table")
    slab(
        rounded(1.2, 0.8, 0.074, 4),
        (0, 0.53, 0),
        (X, Y, Z),
        0.09,
        0.021,
        ("865332", "b37846", "cc9050", "d19958"),
        1,
    )
    for s in [-1, 1]:
        for k in [-1, 1]:
            old = None
            for y, r, col in [
                (0, 0.04, "73432c"),
                (0.048, 0.041, "99623a"),
                (0.448, 0.059, "af7645"),
                (0.53, 0.06, "8c5533"),
            ]:
                row = [
                    v((0.47 * s + x, y, 0.28 * k + z), (x, 0.03 * r, z), col, 0, 1)
                    for x, z in rounded(2 * r, 2 * r, 0.014, 1)
                ]
                if old:
                    stitch(old, row)
                if y in (0, 0.53):
                    stitch(
                        row, [v((s * 0.47, y, k * 0.28), (0, 1 if y else -1, 0), col, 0, 1)] * len(row)
                    )
                old = row
        slab(
            rounded(0.85, 0.065, 0.009, 1),
            (0, 0.425, 0.28 * s),
            (X, Y, Z),
            0.106,
            0.008,
            ("754228", "8a5532", "9a633a", "825132"),
        )
        old = None
        for i in range(14):
            x = (i / 13 - 0.5) * 0.95
            z = s * (0.254 + 0.046 * sin(x * 6 + s))
            row = [v((x, 0.6207, z + 0.011 * k * sin(i * pi / 13)), Y, "b88044") for k in [-1, 1]]
            if old:
                stitch(old, row, False)
            old = row
    blue, high, shade = "72b3d5", "b3def1", "43779d"
    # The pot sits just behind the cup. Warm foot, reflected sky, fine brass lid.
    for x, z, r in [(0.173, -0.072, 0.08), (-0.214, 0.079, 0.085), (0.05, 0.214, 0.064)]:
        turn(
            18,
            [(r * 1.44, 0.6204, 90, "d19958"), (r, 0.621, 90, "a26237"), (0, 0.621, 90, "995736")],
            (x, 0, z),
        )
    center = (0.173, 0.62, -0.072)
    turn(
        22,
        [
            (0, 0, -90, shade),
            (0.069, 0, -78, shade),
            (0.081, 0.012, -46, blue),
            (0.118, 0.037, -36, blue),
            (0.139, 0.076, -14, blue),
            (0.142, 0.117, 6, "79bada"),
            (0.127, 0.158, 31, "85c2e5"),
            (0.103, 0.186, 51, high),
            (0.075, 0.2, 74, blue),
            (0, 0.2, 90, shade),
        ],
        center,
        1,
    )
    turn(
        20,
        [
            (0.08, 0.195, 0, "5382a3"),
            (0.086, 0.204, 14, brass),
            (0.084, 0.211, 38, gold),
            (0.073, 0.218, 54, blue),
            (0.042, 0.23, 77, high),
            (0, 0.231, 90, high),
        ],
        center,
    )
    turn(
        22,
        [
            (0.1415, 0.095, -6, "467da2"),
            (0.143, 0.104, 3, "5884a7"),
            (0.143, 0.115, 4, "eaf4e7"),
            (0.142, 0.12, 10, "dcf1ec"),
        ],
        center,
    )
    oval((0.173, 0.867, -0.072), (0.026, 0.025, 0.026), gold_tip, 12, 5)
    loop = [
        (0.064 - 0.114 * sin(i * pi / 12), 0.732 + 0.072 * cos(i * pi / 12), -0.072) for i in range(13)
    ]
    sweep(loop, [(0.016, 0.017)] * 13, lambda i, a: mix(blue, high, 0.45 + 0.41 * cos(a)), 8, 1)
    spout = [
        (0.276, 0.69),
        (0.313, 0.707),
        (0.345, 0.731),
        (0.36, 0.769),
        (0.381, 0.802),
        (0.409, 0.818),
        (0.423, 0.822),
    ]
    sweep(
        [(x, y, -0.072) for x, y in spout],
        [(r, r) for r in [0.043, 0.039, 0.032, 0.026, 0.023, 0.024, 0.029]],
        [blue, blue, blue, blue, high, high, brass],
        10,
        1,
    )
    oval((0.424, 0.823, -0.072), (0.004, 0.021, 0.021), shade, 9, 3)
    oval((0.235, 0.777, 0.036), (0.016, 0.011, 0.007), "f7ffff", 9, 4, glow=0.14)
    # Plate, porcelain cup with an actual hollow rim, tea and a ring biscuit.
    p = (-0.214, 0.62, 0.079)
    turn(
        22,
        [
            (0, 0.001, -90, shade),
            (0.085, 0.001, -75, shade),
            (0.134, 0.019, -20, blue),
            (0.135, 0.029, 32, "fbe6ac"),
            (0.128, 0.032, 72, high),
            (0.079, 0.018, 90, blue),
            (0, 0.018, 90, shade),
        ],
        p,
    )
    turn(
        18,
        [
            (0, 0.018, -90, "b88850"),
            (0.047, 0.018, -72, brass),
            (0.064, 0.051, -23, pearl),
            (0.074, 0.099, -4, "fff3ce"),
            (0.074, 0.112, 30, brass),
            (0.068, 0.114, 126, "ffdf86"),
            (0.065, 0.091, 171, "e4c698"),
            (0.065, 0.091, 90, "914121"),
            (0, 0.091, 90, "c27330"),
        ],
        p,
        1,
    )
    handle = [
        (-0.27 - 0.058 * sin(i * pi / 10), 0.689 + 0.03 * cos(i * pi / 10), 0.079) for i in range(11)
    ]
    sweep(handle, [(0.01, 0.01)] * 11, [pearl] * 11, 6, 1)
    turn(
        14,
        [
            (0, 0, -90, "ac612b"),
            (0.064, 0.003, -20, "bc7137"),
            (0.065, 0.018, 18, "d78939"),
            (0.057, 0.025, 64, "e79e4a"),
            (0, 0.025, 90, "de9846"),
        ],
        (0.05, 0.62, 0.214),
    )
    for x, z in [(0, 0), (0.03, 0.01), (-0.03, -0.01), (-0.01, 0.03), (0.01, -0.03)]:
        oval((0.05 + x, 0.645, 0.214 + z), (0.006, 0.001, 0.006), "b67036", 6, 2)


def gold_tip(d):
    return mix(brass, pearl, max(0, d[1] * 0.7 + d[2] * 0.3))


if __name__ == "__main__":
    wall(False)
    wall(True)
    ceiling()
    arch()
    door()
    window()
    table()
    rug()
    # KIT.md close-up allowance for the tea service and door surround.
    limits = {
        "lh_wall": 260,
        "lh_corner": 300,
        "lh_beams": 200,
        "lh_beams_corner": 200,
        "lh_arch": 1200,
        "lh_door": 1200,
        "lh_porthole": 900,
        "home_table": 2880,
        "home_rug": 700,
    }
    assert sum(len(meshes[k]["indices"]) // 3 for k in ["lh_arch", "lh_door"]) <= 1920
    for name, m in meshes.items():
        count = len(m["indices"]) // 3
        print(name, count, flush=True)
        assert count <= limits[name], name
        check(m["vertices"], m["indices"])
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "room.json"
        source.write_text(json.dumps(meshes))
        subprocess.run(["node", Path(__file__).with_name("pack.mjs"), source], cwd=ROOT, check=True)
    paint(ROOT / "assets")
    for name, limit in [
        ("models/kit_lighthouse_room.glb", 250000),
        ("sprites/lh_window.webp", 50000),
        ("sprites/lh_window_night.webp", 40000),
        ("textures/planks_hd.jpg", 110 * 1024),
        ("textures/planks_hd_lo.jpg", 40 * 1024),
    ]:
        assert (ROOT / "assets" / name).stat().st_size <= limit, name
