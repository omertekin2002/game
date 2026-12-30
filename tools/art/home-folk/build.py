"""The ferry crew and the two frogs. Millimetres, Y up, facing +Z."""

import itertools
import sys
from math import cos, exp, pi, sin, sqrt, tau
from pathlib import Path

import bpy
from mathutils import Vector

tools = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(tools / "npcs"))

import build as npc
import geometry as geo
from build import angles, loft, out, oval, part, sides
from geometry import at, bark, bright, gold, honey, origin, pipe, strip, tint, turn

cream, sun, wheat = 0xFFF0D2, 0xFFCF64, 0xECD9B4
red, rust, coral = 0xC84E38, 0x943438, 0xEF7550
peach, pouch = 0xE8A878, 0xF5C49C
teal, rib = 0x3F9F9A, 0x338984


def skin(profile, n, warp=None):
    loft(profile, [tint(0xFFFFFF, min(1, 0.78 + 0.068 * j)) for j in range(len(profile))], n, warp)
    npc.skin_end = len(geo.verts)


def feet(x, size):
    # A single soft web, with three rounded ends.
    half = [(0, 160), (19, 154), (38, 132), (54, 129), (74, 136), (94, 128), (99, 111), (83, 59), (47, -11), (26, -34)]
    rim = half + [(0, -40)] + [(-a, b) for a, b in half[:0:-1]]
    for s in sides:
        with at((s * x, 0, 0), (0, s * 0.21, 0)):
            strip(
                [
                    [(a * k * size, y * size, (44 + (b - 44) * k) * size) for a, b in rim]
                    for y, k in [(0, 0.84), (9, 1), (24, 0.97), (45, 0.64), (61, 0.26)]
                ],
                [0xC85F20, 0xE48528, 0xFFAC3C, 0xFFBE5B, 0xF4962D],
            )
            turn((0, 0, 23 * size), [(28 * size, 32 * size), (121 * size, 29 * size)], 0xEA8A29, 10)


def wing(s):
    # A single plump folded wing. The final contour scallops into three lobes.
    p = (s * 203, 653, 0)
    with at(p, (0.16, 0, s * 0.44)):
        rows = []
        start = len(geo.verts)
        steps = 28
        for j in range(steps + 1):
            u = (2 * j - steps) / (steps + 0.09)
            arc = sqrt(1 - u * u)
            top = -119 + 176 * arc
            low = -131 - 177 * arc - arc * 23 * cos(3 * pi * u)
            ring = []
            for a in angles(12):
                y = top + (low - top) * (0.5 + 0.5 * cos(a))
                x = s * (38 + 12 * arc) + sin(a) * arc * 82
                ring.append((x, y, 155 * u))
            rows.append(ring)
        strip(rows, cream)
        for j in range(start, len(geo.verts)):
            y = geo.verts[j][2]
            t = max(0, min(1, (y - 420) / 100))
            tip = geo.linear(0x9199AD)
            geo.colors[j] = tuple(x + (y - x) * t for x, y in zip(tip, geo.linear(cream)))
    part("nell", "armL" if s > 0 else "armR", p)


def duck_wing(s):
    # One closed contour. Wrap the shoulder round the breast and sweep the
    # flat flight feathers aft, following the curve of the flank.
    profile = [
        (87, 132, 183, 7, 11),
        (77, 138, 183, 18, 33),
        (54, 146, 181, 31, 54),
        (22, 152, 177, 37, 66),
        (-14, 153, 172, 39, 70),
        (-49, 151, 166, 37, 65),
        (-81, 145, 161, 33, 56),
        (-111, 136, 158, 29, 44),
        (-140, 123, 157, 23, 31),
        (-162, 109, 161, 16, 19),
        (-179, 96, 168, 9, 10),
        (-184, 91, 172, 4, 4),
    ]
    strip(
        [[(s * x + w * sin(a), y + h * cos(a), z) for a in angles(16)] for z, x, y, w, h in profile],
        [wheat, cream, cream, cream, cream, cream, cream, 0xFFF3D7, 0xFFECC6, wheat, 0xF3CD91, wheat],
    )
    part("duck", "armL" if s > 0 else "armR", (s * 128, 210, 10))


def tail():
    # Feather shafts rise 40 degrees from the rump. The two shorter outer
    # feathers flank the longer centre tip and share its warm underside.
    for s in (-1, 1, 0):
        rows = []
        for t, w, h in [
            (-42, 26, 17),
            (-12, 30, 23),
            (18, 30, 21),
            (49, 26, 17),
            (78, 18, 12),
            (96, 10, 7),
            (102, 4, 3),
        ]:
            d = t * (0.72 if s else 1.05)
            x = s * (27 + 0.018 * d)
            y = 166 + 0.643 * d + (0 if s else 14 + 0.0007 * d * d)
            z = -178 - 0.766 * d
            if not s:
                w *= 1.36
                h *= 1.18
            rows.append([(x + w * sin(a), y + 0.766 * h * cos(a), z + 0.643 * h * cos(a)) for a in angles(10)])
        strip(rows, [wheat, wheat, 0xF7D89B, wheat if s else cream, 0xFFF5D8, cream, wheat])


def sweater():
    profile = [
        (169, 296, 269),
        (198, 322, 292),
        (242, 338, 302),
        (307, 346, 309),
        (376, 343, 305),
        (450, 328, 290),
        (533, 295, 265),
        (619, 251, 222),
        (687, 212, 189),
        (739, 180, 160),
        (786, 148, 134),
    ]
    loft(profile, [rib, rib, teal, teal, teal, teal, teal, teal, teal, rib, rib], 40)
    # Ribbing stops at the hem and collar. The main knit is uninterrupted.
    for seq in [
        [(160, 271, 245), (164, 300, 272), (177, 317, 287), (215, 333, 301), (228, 331, 299)],
        [(665, 222, 202), (677, 235, 212), (687, 233, 213), (733, 210, 192), (748, 176, 159)],
    ]:
        loft(
            seq,
            [0x216969, rib, teal, 0x49ABA0, rib],
            56,
            lambda x, y, z, a, j: (x * (1 + 0.009 * cos(28 * a)), y, z * (1 + 0.009 * cos(28 * a))),
        )
        for j in range(-280, 0, 2):
            geo.colors[j] = tint(geo.colors[j], 0.65)

    # Appliqué wrapped to the same changing radii as the chest.
    def surface(u, v, h):
        y = 504 + v
        (y0, w0, d0), (y1, w1, d1) = next((a, b) for a, b in itertools.pairwise(profile) if a[0] <= y <= b[0])
        t = (y - y0) / (y1 - y0)
        w, d = w0 + t * (w1 - w0), d0 + t * (d1 - d0)
        a = 0.465 + u / w
        return ((w + h) * sin(a), y, (d + h) * cos(a))

    pipe([surface(-3 + 4 * cos(i * 0.7), -147 + 24 * i, 4) for i in range(7)], 8, 0x739730, 6, outline=False)
    for s in sides:
        strip(
            [
                [surface(s * t + dx, -139 + 0.57 * t - s * dx, 6 + dz) for dx, dz in [(0, 7), (w, 0), (0, -5), (-w, 0)]]
                for t, w in [(0, 5), (20, 14), (45, 13), (69, 2)]
            ],
            0x94B935,
            outline=False,
        )
    for a in angles(12):
        strip(
            [
                [
                    surface(sin(a) * r + cos(a) * sin(b) * w, cos(a) * r - sin(a) * sin(b) * w, 8 + cos(b) * 7)
                    for b in angles(5)
                ]
                for r, w in [(15, 9), (42, 20), (58, 15), (65, 5)]
            ],
            [honey, gold, 0xFFDE4E, bright],
            outline=False,
            light=0.12,
        )
    strip(
        [[surface(w * cos(a), w * sin(a), h) for a in angles(18)] for w, h in [(28, 7), (34, 16), (29, 23), (11, 28)]],
        [honey, 0xF0901E, gold, sun],
        outline=False,
    )


def scarf():
    for s in sides:
        with at((0, 783 + s * 31, 0), (0.02, 0, s * 0.105)):
            loft(
                [
                    (-57, 156, 146),
                    (-48, 198, 183),
                    (-29, 224, 208),
                    (1, 233, 216),
                    (29, 225, 211),
                    (52, 197, 179),
                    (58, 132, 119),
                ],
                [rust, rust, red, 0xD9563F, 0xE9694F, coral, red],
                26,
            )
    rows = []
    for x, y, z in [
        (-129, 406, 306),
        (-129, 419, 307),
        (-127, 441, 307),
        (-123, 453, 302),
        (-121, 465, 300),
        (-116, 480, 297),
        (-106, 527, 286),
        (-85, 599, 258),
        (-64, 663, 221),
        (-51, 728, 197),
        (-50, 765, 164),
    ]:
        rows.append(
            [(x + 95 * sin(a), y + 9 * sin(a), z + 26 * cos(a) + 32 * sin(a) - 12 * sin(a) ** 2) for a in angles(16)]
        )
    strip(rows, [rust, red, red, 0xFFA567, red, red, 0xD25542, 0xE7694C, red, red, rust])
    for i in range(-2, 3):
        oval((-129 + 35 * i, 391 + 4 * i, 306 + 11 * i - 2 * i * i), (20, 44, 23), red if i % 2 else 0xE56446, 8, 4)


def rod():
    base = Vector((-245, 288, -271))
    joint = Vector((314, 864, -283))
    end = Vector((660, 1229, -290))

    def cane(a, b, profile, colors):
        d = b - a
        u = d.normalized().cross(Vector((0, 0, 1))).normalized()
        v = u.cross(d.normalized())
        strip([[a + d * t + r * (u * sin(w) + v * cos(w)) for w in angles(8)] for t, r in profile], colors)

    cane(
        base,
        joint,
        [
            (0, 18),
            (0.01, 20),
            (0.025, 19),
            (0.24, 19),
            (0.25, 17),
            (0.27, 12),
            (0.55, 11),
            (0.57, 12),
            (0.58, 11),
            (0.98, 9),
            (1.012, 10),
        ],
        [bark, honey, gold, 0x834128, gold, honey, 0xBD7134, bright, honey, 0xCA8946, gold],
    )
    with at((-61, 397, -304), (pi / 2, 0, 0)):
        turn(
            origin,
            [(-29, 38), (-25, 50), (-17, 53), (-11, 37), (15, 37), (18, 51), (25, 51), (29, 41)],
            [honey, gold, bright, bark, 0xB06732, gold, gold, honey],
            12,
        )
    oval((-61, 397, -336), (19, 19, 15), sun)
    pipe([(-61, 397, -337), (-26, 390, -342), (-26, 390, -365)], 6, bark, 6, outline=False)
    oval((-26, 390, -365), (11, 11, 17), gold, 8, 4)
    part("nell", "extra", base)
    cane(
        joint,
        end,
        [(-0.01, 8), (0.02, 11), (0.045, 10), (0.05, 8), (0.95, 5), (0.96, 7), (1, 6)],
        [honey, bright, honey, 0xD49648, 0xC77C2D, bright, honey],
    )
    pipe([(657 + 13 * sin(a), 1207 + 16 * cos(a), -290) for a in angles(14) + [tau]], 4, gold, 5, outline=False)
    pipe([(658, 1195, -290), (658, 1082, -290)], 2.4, 0xA97942, 5, outline=False)
    turn(
        (658, 1050, -290),
        [(-59, 4), (-32, 7), (-25, 19), (-12, 28), (0, 31), (2, 31), (20, 24), (29, 13), (39, 6)],
        [red, red, cream, cream, cream, 0xE43A32, 0xF34731, coral, gold],
        12,
    )
    part("nell", "tip", joint, base)


def rainhat():
    # Continuous underbrim, rolled edge, ribbon and dome. The back drops over the nape.
    def brim(x, y, z, a, j):
        f = max(0, min(1, (abs(x) ** 2 + z * z) ** 0.5 / 330))
        front = cos(a)
        return x, y + f * (front * 77 - 61 * max(0, -front) ** 2), z - 16 - 116 * f**3 * max(0, -front) ** 2

    straw = 0xE6AE42
    loft(
        [
            (1128, 180, 174),
            (1117, 239, 219),
            (1096, 314, 295),
            (1087, 360, 326),
            (1089, 376, 338),
            (1100, 384, 346),
            (1114, 383, 346),
            (1124, 374, 337),
            (1126, 357, 324),
            (1124, 341, 314),
            (1141, 282, 262),
            (1158, 230, 223),
            (1163, 225, 218),
            (1171, 227, 219),
            (1203, 220, 212),
            (1208, 214, 208),
            (1251, 194, 190),
            (1291, 159, 155),
            (1320, 113, 110),
            (1341, 59, 58),
            (1346, 13, 13),
        ],
        [
            0xB37126,
            0xC58134,
            0xC58736,
            0xAD7531,
            0xCD8F39,
            straw,
            0xFFD670,
            0xF6C760,
            straw,
            0xD1A041,
            straw,
            straw,
            0x894638,
            0x98462B,
            0xAF5C2E,
            straw,
            straw,
            0xE7BC58,
            0xEFCB72,
            0xF2CB72,
            0xF5D076,
        ],
        42,
        brim,
    )


def bill():
    # Flattened upper mandible. Its seam sweeps up to both cheeks, with a flexible pouch below.
    # Keep the width and smile at the cheeks, extend the exposed bill.
    def reach(z):
        return z + max(0, z - 225) * 0.25

    stations = [
        (140, 104, 25, 1004),
        (179, 150, 23, 1009),
        (205, 139, 29, 991),
        (255, 124, 37, 973),
        (314, 112, 42, 961),
        (390, 101, 39, 951),
        (455, 92, 35, 945),
        (493, 81, 31, 939),
        (518, 59, 24, 935),
        (532, 36, 19, 933),
        (538, 23, 15, 932),
        (542, 14, 10, 928),
        (543, 5, 5, 926),
    ]
    strip(
        [
            [(w * sin(a), y + h * max(0, -cos(a)) + min(0, -cos(a)) * 11, reach(z)) for a in angles(20)]
            for z, w, h, y in stations
        ],
        [
            peach,
            peach,
            0xF2B77C,
            0xF6BB85,
            0xF4B477,
            peach,
            peach,
            0xE69D66,
            0xE79B5A,
            0xE2935A,
            0xE48E4C,
            0xD97942,
            0xBD5630,
        ],
        outline=False,
    )
    seam = [
        (s * w, y - 4 + max(0, z - 538), reach(z))
        for s, seq in [(1, stations), (-1, stations[::-1])]
        for z, w, h, y in seq
    ]
    pipe(seam, 5.5, 0x803624, 6, outline=False)
    part("nell", "head", (0, 811, 0), window=(754, 600))
    strip(
        [
            [(w * sin(a), y - h * max(0, cos(a)) + max(0, -cos(a)) * 12, reach(z)) for a in angles(20)]
            for z, w, h, y in [
                (166, 91, 44, 993),
                (199, 121, 88, 989),
                (238, 116, 123, 973),
                (274, 110, 144, 968),
                (326, 104, 149, 962),
                (369, 96, 134, 953),
                (420, 90, 105, 948),
                (463, 81, 75, 941),
                (492, 65, 50, 938),
                (509, 45, 31, 935),
                (519, 21, 15, 932),
            ]
        ],
        [peach, peach, pouch, pouch, pouch, pouch, pouch, pouch, 0xF1B282, peach, peach],
    )
    part("nell", "pouch", (0, 963, 240), (0, 811, 0))


def nell():
    feet(133, 1.15)
    loft(
        [(76, 92, 96), (91, 168, 155), (127, 235, 218), (185, 289, 263), (276, 318, 285)],
        [0xD3AB84, wheat, cream, cream, wheat],
        32,
    )
    with at((0, 160, -235), (-1.22, 0, 0)):
        loft(
            [(-43, 87, 49), (54, 120, 64), (119, 93, 54), (182, 37, 21), (201, 7, 6)],
            [wheat, cream, cream, wheat, wheat],
            16,
        )
    sweater()
    scarf()
    part("nell")
    skin(
        [
            (811, 92, 88),
            (832, 141, 139),
            (863, 182, 177),
            (898, 214, 207),
            (946, 236, 226),
            (995, 244, 239),
            (1047, 242, 236),
            (1095, 232, 219),
            (1137, 212, 194),
            (1176, 169, 168),
            (1208, 115, 112),
            (1225, 38, 34),
        ],
        36,
    )
    rainhat()
    bill()
    for s in sides:
        wing(s)
    rod()


def duck():
    feet(73, 0.65)
    # Broad rump and soft neck.
    loft(
        [
            (51, 44, 51),
            (64, 93, 113),
            (79, 130, 149, 0, -9),
            (111, 157, 179, 0, -15),
            (151, 164, 183, 0, -14),
            (191, 155, 165, 0, -6),
            (222, 138, 139),
            (248, 119, 112),
            (275, 99, 93, 0, 12),
            (316, 83, 81, 0, 15),
        ],
        [0xE49F56, 0xF0BD70, 0xF7D696, 0xFFE1AA, 0xFFEDBF, cream, cream, cream, wheat, wheat],
        24,
    )
    tail()
    part("duck")
    skin(
        [
            (231, 49, 48, 0, 16),
            (243, 83, 79, 0, 16),
            (264, 110, 105, 0, 16),
            (291, 129, 119, 0, 16),
            (324, 138, 132, 0, 16),
            (358, 137, 131, 0, 16),
            (394, 129, 124, 0, 14),
            (425, 111, 108, 0, 12),
            (449, 84, 82, 0, 9),
            (465, 55, 49, 0, 6),
            (473, 15, 15, 0, 6),
        ],
        28,
    )
    loft(
        [(446, 25, 26), (467, 33, 28), (484, 27, 20, -6, -8), (496, 16, 13, -14, -16), (500.2, 7, 6, -20, -22)],
        [wheat, cream, 0xFFECBE, cream, cream],
        16,
    )
    with at((0, 310, 114), (pi / 2 + 0.09, 0, 0)):
        loft(
            [(0, 31, 11), (25, 49, 21), (51, 53, 17), (74, 58, 15), (87, 48, 12), (95, 30, 8), (98, 7, 3)],
            [honey, gold, 0xFFBC52, 0xFFAD36, 0xFA942C, 0xF99434, 0xE77C29],
            16,
        )
        loft(
            [(10, 30, 8, 0, 15), (38, 43, 11, 0, 17), (67, 50, 9, 0, 18), (81, 31, 4, 0, 16)],
            [honey, 0xE98322, 0xF48A22, honey],
            14,
            outline=False,
        )
    part("duck", "head", (0, 257, 0), window=(184, 330))
    for s in sides:
        duck_wing(s)


def lily():
    # Run the edge round both shoulders of the cleft and roll it back under.
    rim = [(0, 422), (71, 492), (363, 1819), (408, 1944), (494, 1938)]
    rim += [(2000 * sin(a), 2000 * cos(a)) for a in [0.32 + i * (tau - 0.64) / 30 for i in range(31)]]
    rim += [(-494, 1938), (-408, 1944), (-363, 1819), (-71, 492)]
    leaf = 0x50A366
    with at(origin, (0, 0.6, 0)):
        rows = []
        for k, y in [(0.98, -58), (1, -32), (1, -8), (0.988, 2), (0.72, 0), (0.18, 0)]:
            rows.append([(x * k, y + max(0, (x * x + z * z) * k * k / 4e6 - 0.4) * 44, z * k) for x, z in rim])
        strip(rows, [0x377E49, 0x659F4A, 0x96C458, 0x88BF55, leaf, 0x428952])
        for i in range(7):
            with at(origin, (0, 0.57 + i * 0.86, 0)):
                strip(
                    [
                        [(w, y, z), (0, y + 3, z), (-w, y, z), (0, y - 4, z)]
                        for z, w, y in [(285, 9, 1), (950, 18, 2), (1470, 10, 9), (1820, 2, 22)]
                    ],
                    0x91C065,
                    outline=False,
                )
    for a in angles(8):
        with at((-1260, 0, 312), (0, a, 0)):
            loft(
                [
                    (0, 42, 63, 0, 52),
                    (45, 98, 126, 0, 124),
                    (128, 102, 109, 0, 195),
                    (248, 68, 75, 0, 241),
                    (303, 14, 15, 0, 268),
                ],
                [0xB84762, 0xF67D9B, 0xF7B6C8, 0xFFCED5, 0xFFEEE4],
                7,
                outline=False,
            )
    oval((-1260, 149, 312), (132, 90, 132), gold, 10, 4)
    part("puddle", "pad")


def puddle():
    lime, leaf, belly = 0x9BD46A, 0x7CBE56, 0xF4E8B0
    profile = [
        (0, 107, 98),
        (27, 188, 157),
        (100, 237, 184),
        (194, 248, 203),
        (297, 230, 191),
        (389, 189, 159),
        (487, 125, 110),
    ]
    loft(profile, [leaf, leaf, lime, lime, lime, leaf, leaf], 20)

    # A conformal patch with a rolled-away border and no ink.
    def front(x, y, h):
        (l, w, d), (u, W, D) = next((a, b) for a, b in itertools.pairwise(profile) if a[0] <= y <= b[0])
        k = (y - l) / (u - l)
        return x, y, h + (d + k * (D - d)) * sqrt(1 - (x / (w + k * (W - w))) ** 2)

    strip(
        [
            [front(r * 140 * cos(a), 224 + r * 184 * sin(a), h) for a in angles(20)]
            for r, h in [(1, -14), (1, 10), (0.62, 10), (0.29, 9), (0.1, 8)]
        ],
        belly,
        outline=False,
    )
    for s in sides:
        oval((226 * s, 136, -27), (142, 132, 180), lime, 11, 6, True, rot=(-0.4, 0, -s * 0.24))
        oval((s * 261, 48, 100), (105, 46, 118), lime, 9, 4, True)
    part("puddle")

    def brow(x, y, z, a, j):
        bump = exp(-(((abs(x) - 179) / 113) ** 2)) * max(0, (y - 678) / 196)
        return (x, y + bump * 106, z + max(0, cos(a)) * bump * 89)

    skin(
        [
            (401, 102, 93),
            (427, 214, 166),
            (488, 302, 223),
            (552, 350, 258),
            (638, 368, 270),
            (716, 350, 255),
            (788, 315, 227),
            (837, 292, 197),
            (875, 248, 149),
            (899, 189, 86),
            (909, 132, 40),
            (914, 66, 17),
        ],
        28,
        brow,
    )
    # Tipped acorn cup, three offset rows of imbricated scales.
    with at((0, 938, -60), (-0.29, 0, 0.064)):
        turn(
            origin,
            [(-53, 266), (-41, 317), (-15, 336), (6, 331), (17, 300), (74, 275), (122, 213), (159, 121), (168, 30)],
            [0x683015, 0x85431F, 0xC48543, 0xE1A45D, 0x713719, 0x8A5A30, 0x92572A, 0xA06633, honey],
            24,
        )
        for j, (y, r, n) in enumerate([(38, 293, 11), (92, 246, 9), (134, 174, 7)]):
            with at(origin, (0, j * 0.22, 0)):
                loft(
                    [(-23, r - 3, r - 3), (-13, r + 18, r + 18), (13, r + 7, r + 7), (33, r - 31, r - 31)],
                    [0x8A5029, 0xDA9954, 0xC3793D, 0x98562A],
                    n * 3,
                    lambda x, h, z, a, i, y=y, n=n: (x, h + y - 16 * cos(a * n), z),
                    outline=False,
                )
        loft(
            [
                (144, 43, 42),
                (168, 36, 35),
                (201, 27, 25, 15, 0),
                (231, 28, 26, 45, 0),
                (248, 30, 25, 63, 0),
                (264, 16, 15, 68, 0),
            ],
            [bark, 0x8A5A30, 0xB47B45, 0x955828, 0xBA7336, 0xE4AB6A],
            10,
        )
    part("puddle", "head", (0, 460, 0), window=(283, 840))
    for s in sides:
        p = (s * 176, 357, 78)
        loft(
            [
                (27, 28, 26, s * 222, 178),
                (43, 71, 68, s * 219, 175),
                (88, 59, 55, s * 212, 155),
                (167, 52, 49, s * 202, 133),
                (300, 58, 54, s * 188, 88),
                (385, 47, 41, s * 159, 67),
            ],
            [leaf, lime, 0xB5E465, lime, lime, leaf],
            10,
        )
        part("puddle", "armL" if s > 0 else "armR", p)
    lily()


def export():
    # Keep the normal full bake settings on CPU after initializing the local device.
    import bake

    bake.draft = False
    parts = list(bpy.context.scene.objects)
    # The pouch is a single convex surface with no contact surfaces of its own.
    shell = bpy.data.objects["nell_pouch"]
    bake.bake_parts([o for o in parts if o != shell], None, 0.075)
    shell.data.materials.append(bpy.data.materials["Paint"])
    shell.select_set(True)
    for obj in parts:
        name, joint = obj.name.split("_")
        if joint == "head":
            mat = obj.data.materials[0].copy()
            obj.data.materials[0] = mat
            tree = mat.node_tree
            tex = tree.nodes.new("ShaderNodeTexImage")
            tex.image = bpy.data.images[name]
            tree.links.new(tex.outputs["Color"], tree.nodes.get("Principled BSDF").inputs["Base Color"])
    bpy.ops.export_scene.gltf(
        filepath=str(out / "folk.glb"),
        export_format="GLB",
        use_selection=True,
        export_attributes=True,
        export_vertex_color="ACTIVE",
        export_animations=False,
    )


for make in (npc.ribbit, nell, duck, puddle):
    make()
export()
