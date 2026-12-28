"""Pip's viewmodel. Cross sections below are dimensioned in millimetres."""

from math import cos, pi, sin, sqrt, tau

import bpy
import geometry as geo
from geometry import (
    at,
    bright,
    finish,
    gold,
    honey,
    origin,
    pearl,
    strip,
    tint,
    xyz,
)
from mathutils import Vector

skin, light, shade, blush, crease = 0xEC9E6C, 0xFFB47F, 0xD8875A, 0xF7A88A, 0x9A5136


def mix(a, b, t):
    return tuple(i * (1 - t) + j * t for i, j in zip(tint(a, 1), tint(b, 1)))


def soft(name):
    finish(name, origin)
    mesh = bpy.data.objects[name].data
    mesh.shade_smooth()
    if 'sharp_edge' in mesh.attributes:
        mesh.attributes.remove(mesh.attributes['sharp_edge'])


def bean(profile, n, paint, ink=True):
    """Loft a bent finger along local Y. Each row gives centre and section radii."""
    rows, colors = [], []
    for j, (x, y, z, rx, rz) in enumerate(profile):
        row = []
        for i in range(n):
            u, v = sin(tau * i / n), cos(tau * i / n)
            row.append(((x + rx * u) * 0.001, y * 0.001, (z + rz * v) * 0.001))
            colors.append(tint(paint(j, u, v), 1))
        rows.append(row)
    strip(rows, skin, outline=ink)
    geo.colors[-len(colors) :] = colors


def fist():
    # Heel rolls up behind the little finger. Leave the exposed side
    # of the grip to the knuckles, especially at the wrist end.
    bean(
        [
            (0, -34, 10, 12, 10),
            (0, -31, 6, 21, 19),
            (0, -24, 4, 29, 25),
            (1, -8, 3, 33, 31),
            (1, 13, 3, 33, 31),
            (1, 29, 2, 28, 25),
            (2, 35, 1, 16, 16),
        ],
        11,
        lambda j, u, v: mix([shade, skin, skin, skin, skin, light, light][j], shade, max(0, -v) * 0.4),
    )
    # Local -Y points to the outside of the fist. Each roll has two
    # domed ends and a slight lift over the first knuckle.
    rolls = len(geo.faces)

    def paint(j, u, v):
        col = mix(blush if j >= 6 else skin, light, max(0, -v) * 0.78)
        return mix(col, crease, min(1, max(0, (abs(u) - 0.38) * 2.95)) * (0.58 if j == 0 else 1))

    for y, r, span, z in [
        (26, 15.8, 1, -32),
        (6, 15.2, 1.03, -33),
        (-12, 14.1, 0.99, -32),
        (-27, 12.7, 0.88, -28),
    ]:
        with at((0.004, y * 0.001, z * 0.001), (0, 0, pi / 2)):
            bean(
                [
                    (1, -35 * span, 8, 0.29 * r, 0.31 * r),
                    (0.5, -31 * span, 6, 0.76 * r, 0.76 * r),
                    (0, -25 * span, 4, 0.97 * r, 0.97 * r),
                    (0, -15 * span, 0, r, 1.03 * r),
                    (0, -2 * span, 0, 0.96 * r, 0.99 * r),
                    (0.5, 9 * span, 0, r, r),
                    (1, 18 * span, 2, 0.92 * r, 0.93 * r),
                    (1, 24 * span, 4, 0.68 * r, 0.69 * r),
                    (1, 27 * span, 5, 0.28 * r, 0.32 * r),
                ],
                10,
                paint,
            )
    thumb = len(geo.faces)
    with at(origin, (-pi / 2, 0, 0)):
        bean(
            [
                (-19, -11, 9, 11, 11),
                (-27, 4, 18, 15, 16),
                (-32, 21, 24, 16, 17),
                (-31, 36, 26, 16, 16),
                (-26, 47, 23, 14, 14),
                (-21, 54, 20, 10, 10),
                (-19, 57, 19, 5, 5),
            ],
            10,
            lambda j, u, v: mix(blush if j >= 4 else skin, light if v > 0 else shade, abs(v)),
        )
    soft('fist')
    mesh = bpy.data.objects['fist'].data
    inside = []
    for f in mesh.polygons:
        x, depth, y = f.center * 1000
        # Keep the outer knuckles and the crown of the index finger.
        curled = rolls <= f.index < thumb and x < 27 and y < 31
        thumb_pad = f.index >= thumb and 36 < depth < 53 and x > -18 and y < 27
        if curled or thumb_pad:
            inside.append(f.index)
    no_ink(mesh, inside)


def paw():
    # The knuckle ring is also the last palm section. Each pair of fingers
    # shares two edges there, so the hull follows the webs without four
    # little black lines at the roots.
    previous = None
    for y, z, rx, rz, c in [
        (-42, 10, 9, 14, shade),
        (-29, 6, 16, 27, skin),
        (-9, 3, 18, 34, skin),
        (12, 1, 17, 36, light),
        (24, 0, 15, 36, light),
    ]:
        row = []
        for i in range(20):
            a = i * tau / 20
            x = sin(a)
            pad = max(0, -x) ** 5 * max(0, 1 - abs(y - 6) / 26)
            row.append(
                vertex(
                    ((x * rx - 4 * pad) * 0.001, y * 0.001, (z + rz * cos(a)) * 0.001), mix(c, blush, pad), True
                )
            )
        if previous is None:
            geo.faces.append(tuple(reversed(row)))
        else:
            stitch(previous, row)
        previous = row
    roots = []
    for i, (z, end, r, splay) in enumerate(
        [(25.5, 81, 10, 4), (8.5, 85, 10, 1), (-8.5, 80, 9.6, -1), (-25.5, 73, 8.5, -4)]
    ):
        root = []
        for j, (x, d) in enumerate(
            [(0, 8.5), (8, 8.5), (12, 0), (8, -8.5), (0, -8.5), (-8, -8.5), (-12, 0), (-8, 8.5)]
        ):
            if i and j in (7, 0, 1):
                root.append(roots[-1][{7: 5, 0: 4, 1: 3}[j]])
            else:
                root.append(vertex((x * 0.001, 0.035, (z + d) * 0.001), skin, True))
        roots.append(root)
        last = root
        for x, t, k in [
            (0, 0.27, 1.11),
            (-2, 0.55, 1.07),
            (-6, 0.78, 1.03),
            (-10, 0.93, 0.78),
            (-12, 0.985, 0.43),
        ]:
            row = []
            for j in range(8):
                u, v = sin(j * tau / 8), cos(j * tau / 8)
                p = (
                    (x + k * r * u) * 0.001,
                    (35 + (end - 35) * t + u * (t**3) * 3) * 0.001,
                    (z + t * splay + k * r * v) * 0.001,
                )
                c = mix(blush if t > 0.78 else light, shade, abs(v) ** 4 * 0.79)
                row.append(vertex(p, c, True))
            stitch(last, row)
            last = row
        geo.faces.append(tuple(last))
    edge = [roots[0][0]]
    for row in roots:
        edge.extend(row[1:3])
    edge.extend(roots[-1][3:5])
    for row in reversed(roots):
        edge.extend(row[5:7])
    edge.append(roots[0][7])
    stitch(previous, edge)
    thumb = len(geo.faces)
    with at((-0.008, 0.012, 0.016), (1.06, 0, 0.57)):
        bean(
            [
                (0, -9, 0, 9, 8),
                (0, 1, 0, 14, 14),
                (0, 14, 0, 14, 14),
                (-3, 24, 0, 13, 13),
                (-6, 30, 0, 10, 10),
                (-8, 34, 0, 5, 5),
            ],
            9,
            lambda j, u, v: mix(blush if j >= 4 else light, skin, 0.5 + 0.5 * v),
        )
    soft('paw')
    # Exclude only the buried walls of the three finger webs from the
    # inflated outline. Copy the finished normals to keep the paint smooth.
    mesh = bpy.data.objects['paw'].data
    inside = []
    for face in mesh.polygons:
        x, depth, y = face.center * 1000
        thumb_tip = face.index >= thumb and x < -21 and depth < -32
        web = 31 < y < 64 and any(abs(depth - k) < 5 for k in (-17, 0, 17)) and abs(x) < 11
        curl = 64 <= y < 78 and -13 < x < 0 and abs(abs(depth) - 17) < 3
        if thumb_tip or web or curl:
            inside.append(face.index)
    no_ink(mesh, inside)


def no_ink(mesh, faces):
    # A glTF scalar belongs to a vertex. The two sides of an ink seam
    # therefore need distinct indices, even though they meet exactly.
    import bmesh

    normals = {tuple(v.co): v.normal.copy() for v in mesh.vertices}
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.ensure_lookup_table()
    hidden = {bm.faces[i] for i in faces}
    boundary = [
        e
        for e in bm.edges
        if any(f in hidden for f in e.link_faces) and any(f not in hidden for f in e.link_faces)
    ]
    bmesh.ops.split_edges(bm, edges=boundary)
    ink = bm.verts.layers.float['_INK']
    for f in hidden:
        for v in f.verts:
            v[ink] = 0
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    ink = mesh.attributes['_INK'].data
    assert all(len({ink[i].value for i in f.vertices}) == 1 for f in mesh.polygons)
    mesh.normals_split_custom_set_from_vertices([normals[tuple(v.co)] for v in mesh.vertices])


def vertex(p, col, ink=False, glow=0):
    geo.verts.append(xyz(geo.frame @ Vector(p)))
    geo.colors.append(tint(col, 1))
    geo.ink.append(float(ink))
    geo.glow.append(float(glow))
    return len(geo.verts) - 1


def stitch(a, b):
    # Join even when the elbow and the wrist have different radial resolutions.
    i = j = 0
    while i < len(a) or j < len(b):
        lo, hi = (i + 1) * len(b), (j + 1) * len(a)
        face = [a[i % len(a)]]
        if lo <= hi:
            i += 1
            face.append(a[i % len(a)])
        if hi <= lo:
            face.append(b[(j + 1) % len(b)])
        face.append(b[j % len(b)])
        geo.faces.append(tuple(face))
        if hi <= lo:
            j += 1


def lathe(profile, ink=True):
    """Each band has its own paint at the edge. Reuse the ring for gradients."""
    last = None
    prev_y = prev_r = None
    for y, r, n, c, *opts in profile:
        glow, gather = (opts + [0, 0])[:2]
        row = []
        for i in range(n):
            a = i * tau / n
            fold = gather * (max(0, cos(a * 2 + 0.45)) ** 8)
            radius = 0.001 * (r - fold)
            row.append(
                vertex((sin(a) * radius, y * 0.001, cos(a) * radius), tint(c, 1 - 0.08 * fold), ink, glow)
            )
        if last is None:
            geo.faces.append(tuple(reversed(row)))
        elif y != prev_y or r != prev_r:
            stitch(last, row)
        last, prev_y, prev_r = row, y, r
    geo.faces.append(tuple(last))


def sleeve():
    # The rolled rims and leather are one continuous piece, with a dark
    # end face inside the cuff. A shallow opposed pair of tucks in the puff.
    lathe(
        [
            (-3, 41, 28, 0x4A2A1C),
            (-3, 41, 28, gold),
            (0, 43, 28, bright),
            (3, 42, 28, gold),
            (3, 42, 28, 0x75392B),
            (30, 43, 28, 0x8A4730),
            (30, 43, 28, honey),
            (33, 45, 28, bright),
            (36, 44, 28, gold),
            (36, 44, 28, 0xE7C294),
            (41, 49, 18, pearl, 0, 2.4),
            (50, 51, 18, 0xFFF2CD, 0, 1.6),
            (59, 49, 18, 0xFFEDCE, 0, 0.4),
            (65, 46, 18, 0xECCDA5),
            (65, 46, 18, 0x176760),
            (75, 45, 18, 0x20A490),
            (75, 45, 18, gold),
            (77, 44.8, 18, bright),
            (77, 44.8, 18, 0xFFCC6A),
            (175, 39, 12, 0xDFBB87),
            (290, 34, 10, 0xD2AE7F),
            (419, 32, 10, 0xE1C18E),
            (456, 28, 10, 0xDDBA84),
            (472, 15, 10, 0xB47A4D),
            (476, 3, 10, 0xBF946A),
        ]
    )
    for i in range(8):
        with at(origin, (0, tau * i / 8, 0)):
            # Gold bezels, slightly raised cream centres and thread dashes.
            def kite(w, h, z, c, glow=0):
                return [
                    vertex((x, 0.017 + y, z + y * 0.037), c, False, glow)
                    for x, y in [(0, h), (-w, 0), (0, -h), (w, 0)]
                ]

            stitch(kite(0.0068, 0.009, 0.0428, 0xFFAF2B), kite(0.0038, 0.005, 0.045, 0xFFD058))
            geo.faces.append(tuple(kite(0.0038, 0.005, 0.045, 0xFFEC96, 0.12)))
            with at(origin, (0, pi / 8, 0)):
                for s in (-1, 1):
                    geo.faces.append(
                        tuple(
                            vertex((x, 0.024 + y * 0.001, sqrt(0.043**2 - x * x)), 0xFFCC78)
                            for u, y in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
                            for x in [s * 0.005 + u * 0.004]
                        )
                    )
    finish('sleeve', origin)


def potion():
    # The liquid, glass and lip share one silhouette. Keep the inset
    # cork out of the hull to avoid arcs across the lip while drinking.
    lathe(
        [
            (-51, 10, 10, 0xD43760, 0.15),
            (-45, 26, 14, 0xEE4167, 0.25),
            (-33, 40, 14, 0xFF5078, 0.32),
            (-16, 49.5, 14, 0xFF5A7A, 0.32),
            (0, 52, 16, 0xFF5A7A, 0.32),
            (12, 50.6, 16, 0xFF5A7A, 0.32),
            (25, 45.5, 16, 0xFF5A7A, 0.32),
            (40, 33, 16, 0xFF5A7A, 0.32),
            (40, 33, 16, 0xFF9FB5, 0.22),
            (45, 26, 16, 0xFF9FB5, 0.22),
            (45, 26, 16, 0xFFE3EA, 0.15),
            (49, 19, 16, 0xED819E, 0.1),
            (62, 18, 16, 0xFFE3EA, 0.1),
            (65, 23, 16, 0xCE556B, 0.1),
            (71, 24, 16, 0xFFF9F7, 0.18),
            (76, 21, 16, 0xFFE3EA, 0.1),
            (76, 15, 16, 0xD28991),
        ]
    )
    # Round out the side that sits against the palm. The neck and
    # the stopper remain concentric with the grip axis.
    for i, (x, d, y) in enumerate(geo.verts):
        if x < 0 and y < 0.049:
            geo.verts[i] = (x - 0.004 * (x / 0.052) ** 2, d, y)
    lathe([(75.5, 15, 16, 0x784126), (95, 16.5, 16, 0xA0683A), (99, 14, 16, 0xC5844A)], ink=False)
    # Round glints on the spherical body. Follow the curvature so only the
    # body meets the ink at grazing angles.
    for x, y, w, h in [(-14, -9, 6, 6), (-2, 4, 3.5, 3.5), (-21, -22, 3, 3), (26, 16, 5, 10)]:
        glint(x, y, w, h, y < 10)
    finish('potion', origin)


def glint(x, y, w, h, bubble):
    def point(u, v, k, c, gl):
        a, b = x + w * u - (0 if bubble else 0.38 * v * h), y + h * v
        return vertex((a * 0.001, b * 0.001, sqrt(k * k - a * a - b * b) * 0.001), c, False, gl)

    n = 8 if bubble else 12
    center = point(0, 0, 52.45, 0xFF88AA if bubble else 0xFFFFFF, 0.65)
    ring = [
        point(cos(tau * i / n), sin(tau * i / n), 52.25, 0xFFEDF5 if i < n / 2 or not bubble else 0xFF769C, 0.5)
        for i in range(n)
    ]
    for i in range(n):
        geo.faces.append((center, ring[i - 1], ring[i]))
