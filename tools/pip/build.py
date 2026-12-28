"""Fit a travelling outfit and paired swords to Pip. Run reference.mjs first."""
import sys
from itertools import pairwise
from math import cos, pi, sin, tau
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'village'))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import geometry as geo
import hands
from geometry import (
    at,
    bead,
    box,
    bright,
    deep,
    finish,
    gold,
    honey,
    mint,
    origin,
    pipe,
    prism,
    star,
    strip,
    tint,
    turn,
    xyz,
)

directory = Path(sys.argv[sys.argv.index('--')+1]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(directory / 'hero.glb'))
bpy.ops.file.pack_all()
body = bpy.data.objects['body']
surface = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())

pine, jade = 0x135855, 0x22aa92
alloy, steel, ice = 0x354569, 0x6b83a4, 0xccf2ff
bronze, amber, sun = 0x955127, 0xFFAF2B, 0xFFE68A
plum, rose = 0xA8325C, 0xFF4C76


def diamond(p, w, h, d, col, gl=0):
    prism(p, [(0, h), (-w, 0), (0, -h), (w, 0)], d, col, outline=False, light=gl)


def gemstone(p, r, outer, inner, gl=0):
    # Alternating facets with a tiny warm reflection on the upper left.
    with at(p, (-pi / 2, 0, 0)):
        turn(
            origin,
            [(-0.42 * r, 0.42 * r), (-0.30 * r, 0.9 * r), (0, r)],
            [inner, outer, tint(outer, 0.6)],
            8,
            outline=False,
            light=gl,
        )
    with at(p):
        diamond((-0.23 * r, 0.30 * r, 0.46 * r), r * 0.13, r * 0.18, r * 0.09, 0xFFFCCC, 0.62)


def guard_fp(shiny):
    # Full, rounded lobes tapering towards the swept ends. Cross sections
    # run from the lower fillet over the raised enamel bed to the upper roll.
    profile = (
        [
            (0, 86, 150, 33),
            (41, 86, 144, 34),
            (67, 90, 140, 35),
            (89, 95, 146, 35),
            (109, 107, 151, 34),
            (130, 122, 165, 27),
            (141, 153, 174, 16),
            (146, 175, 178, 3),
        ]
        if shiny
        else [
            (0, 89, 138, 33),
            (45, 89, 139, 34),
            (70, 91, 141, 35),
            (91, 93, 150, 35),
            (106, 96, 156, 34),
            (121, 105, 161, 31),
            (127, 119, 158, 23),
            (131, 145, 152, 11),
        ]
    )
    rows, cols = [], []
    for x, lo, hi, d in [(-x, a, b, r) for x, a, b, r in profile[:0:-1]] + profile:
        row = []
        for i in range(10):
            a = (i + 0.5) * tau / 10
            # Slightly squared ovals, with a warm reflected edge on the belly.
            u, v = sin(a), cos(a)
            row.append(
                (
                    x * 0.001,
                    (lo + (hi - lo) * (0.5 + 0.5 * u * abs(u) ** -0.33 if abs(u) > 1e-5 else 0.5)) * 0.001,
                    -d * 0.001 * (v * abs(v) ** -0.46 if abs(v) > 1e-5 else 0),
                )
            )
            cols.append(tint(gold if shiny else steel, 1 + 0.55 * u - 0.27 * abs(x / 146) ** 6))
        rows.append(row)
    strip(rows, steel)
    geo.colors[-len(cols) :] = cols
    if shiny:
        for s in (-1, 1):
            # The short inner quill is round in section too.
            strip(
                [
                    [
                        (s * x * 0.001 + sin(i * tau / 7) * w * 0.001, y * 0.001, cos(i * tau / 7) * d * 0.001)
                        for i in range(7)
                    ]
                    for x, y, w, d in [(83, 124, 15, 17), (84, 153, 17, 18), (79, 180, 9, 12), (74, 195, 1, 2)]
                ],
                [honey, amber, gold, bright],
                outline=False,
            )
    for sign in (-1, 1):
        with at(origin, (0, pi if sign < 0 else 0, 0)):
            for s in (-1, 1):
                pts = (
                    [(34, 112, 34), (92, 118, 36), (129, 153, 31), (85, 132, 36)]
                    if shiny
                    else [(24, 107, 33), (95, 108, 35), (113, 144, 34), (85, 127, 35)]
                )
                # Pointed inlay set flush against the rolled face.
                points = [(s * x * 0.001, y * 0.001, (z + 1) * 0.001) for x, y, z in pts]
                strip(
                    [[(x, y, z - 0.006) for x, y, z in points[::s]], points[::s]],
                    0x168893 if shiny else alloy,
                    outline=False,
                )
                diamond((s * 0.093, 0.124, 0.038), 0.006, 0.008, 0.004, bright if shiny else gold, 0.17)


def cabochon(shiny):
    # Oval dome, rim to crown. A glint lies on the upper-left quadrant.
    gem, core = (rose, 0xFFB39B) if shiny else (jade, 0x8EECC6)
    with at((0, 0.137, 0.047), (pi / 2, 0, 0)):
        turn(
            origin,
            [(0, 0.028), (0.005, 0.0265), (0.010, 0.022), (0.014, 0.014), (0.015, 0.006)],
            [plum if shiny else pine, gem, hands.mix(gem, core, 0.55), core, 0xFFF0D7 if shiny else 0xC8FFED],
            10,
            outline=False,
            light=0.27,
            caps=False,
        )
        geo.faces.append(tuple(range(len(geo.verts) - 10, len(geo.verts))))
    with at((0.012, 0.144, 0.062), (-0.28, 0.22, 0.5)):
        geo.faces.append(
            tuple(
                hands.vertex((0.004 * cos(a * pi / 4), 0.005 * sin(a * pi / 4), 0), 0xFFFFFF, False, 0.88)
                for a in range(8)
            )
        )


def sword(shiny, fp):
    # The solid is a continuous loft. Sharpened edges flank two bevels and
    # a recessed fuller. Paint changes across the profile and along the blade.
    rings = [(.108, .046, .019, .53), (.17, .052, .02, .72),
             (.23, .056, .02, .92), (.34, .058, .02, 1), (.39, .058, .02, 1.20),
             (.47, .055, .019, .9), (.527, .047, .017, 1), (.604, .026, .011, 1.22),
             (.66, .0005, .0005, 1.35)]
    if fp:
        rings = rings[:-2] + [(.566,.038,.014,1.12),(.604,.026,.011,1.22),(.637,.012,.006,1.3)]
    section = [(-1, 0), (-.73, .80), (-.24, 1), (-.14, .86), (.14, .86), (.24, 1), (.73, .8), (1, 0)]
    section += [(x, -z) for x, z in section[-2:0:-1]]
    # In the front projection the reflected stripe breaks diagonally.
    rows = [[(x*w, y + (x*.038 if .32 < y < .45 else 0), z*d) for x, z in section]
            for y, w, d, k in rings]
    strip(rows, ice, light=.15 if shiny else .035)
    palette = ([0xffffff, 0xd2fbff, 0x9fe6f8, 0x387cac, 0x4a91bc, 0x98e7f3, 0xcaefff, 0xffffff]
               if shiny else [0xffffff, 0xbdd9ed, 0x8da8c4, 0x54678a, 0x4b6280, 0x7896b4, 0xb7cee8, 0xfcffff])
    palette += palette[-2:0:-1]
    geo.colors[:] = [tint(c, k) for y, w, d, k in rings for c in palette]
    if fp:
        # A single point on the grip axis.
        geo.faces.pop()
        tip = hands.vertex((0,.66,0),0xffffff,True,.15 if shiny else .035)
        for i in range(14):
            geo.faces.append((tip-14+i,tip-14+(i+1)%14,tip))
        guard_fp(shiny)
    else:
        # A swept pair of leaves. The second blade has an extra fork at the end.
        guard = [(-.146, .178), (-.132, .123), (-.090, .095), (-.04, .086),
                 (.04, .086), (.09, .095), (.132, .123), (.146, .178), (.109, .151),
                 (.066, .14), (0, .15), (-.066, .14), (-.109, .151)]
        if not shiny:
            guard = [(-.131, .151), (-.122, .105), (-.105, .095), (-.045, .089),
                     (.045, .089), (.105, .095), (.122, .105), (.131, .151),
                     (.122, .161), (.07, .141), (0, .138), (-.07, .141), (-.122, .161)]
        prism(origin, guard, .065, gold if shiny else steel, .007)
        for s in (-1, 1):
            if shiny:
                prism(origin, [(s*.067, .126), (s*.074, .195), (s*.101, .162), (s*.097, .126)],
                      .037, amber, .005, outline=False)
            for sign in (-1, 1):
                with at(origin, (0, pi if sign < 0 else 0, 0)):
                    if shiny:
                        inlay = [(s*.034, .112), (s*.092, .118), (s*.129, .153), (s*.085, .132)]
                        prism((0, 0, .034), inlay, .007, 0x168893, outline=False)
                    else:
                        inlay = [(s*.024, .107), (s*.095, .108), (s*.113, .144), (s*.085, .127)]
                        prism((0, 0, .034), inlay, .006, alloy, outline=False)
                    diamond((s*.093, .124, .038), .006, .008, .004, bright if shiny else gold, .17)
    # Bronze ferrule and wrapped grip. The first-person palm hides the pommel.
    grip = 0x2b507f if shiny else 0x69342d
    if fp:
        turn(origin, [(-.03,.025),(.093,.03)], [grip,bronze], 8, outline=False)
    else:
        turn(origin, [(-.03, .024), (.072, .027), (.083, .031), (.093, .03)],
             [grip, grip, gold if shiny else honey, bronze], 9, outline=False)
        for i in range(3):
            with at((0, .003 + i*.026, 0), (.18, 0, 0)):
                turn(origin, [(-.01, .026), (-.004, .03), (.009, .029)],
                     [grip, 0x528dda if shiny else 0xbd6533, grip], 8, caps=False, outline=False)
    for angle in (0, pi):
        with at(origin, (0, angle, 0)):
            crest = [(0, .206), (-.054, .145), (-.042, .103), (0, .073), (.042, .103), (.054, .145)]
            prism((0, 0, .035), crest, .018, gold if shiny else 0xd7a664, .005, outline=False)
            prism((0, 0, .045), [(0, .186), (-.04, .14), (0, .091), (.04, .14)],
                  .006, plum if shiny else deep, outline=False)
            if fp:
                cabochon(shiny)
            else:
                gemstone((0, .137, .048), .028, rose if shiny else jade, 0xffb39b if shiny else 0x8eecc6, .27)
            # Inlaid blade mark, high enough to show just above the knuckles.
            for j, y in enumerate([.254, .32] if shiny else [.258]):
                k = .45 if j else 1
                diamond((0, y, .020), .018*k, .046*k, .004, bronze if shiny else alloy)
                diamond((0, y, .023), .011*k, .032*k, .004, sun if shiny else 0x8bf7e6, .37)
    if not fp:
        turn(origin, [(-.071, .01), (-.056, .027), (-.035, .03), (-.021, .024), (-.016, .025)],
             [bronze, rose if shiny else steel, plum if shiny else alloy, gold, bronze], 10)
        # World guard centre .09, tip .59, hilt end -.071. Keep the point over
        # the same swing bearing and the guard ends clear of the cape.
        # Roll around the grip axis, leaving tip and swing bearing unchanged.
        roll = Matrix.Rotation(1.35, 3, 'Z')
        for i, (x, z, y) in enumerate(geo.verts):
            h = .09 + (y-.12)*(.5/.54) if y >= .12 else y * .75 if y > 0 else y
            geo.verts[i] = roll @ Vector((x*(.73 if y > .205 else .655), z*.72, h))
    finish(('shiny' if shiny else 'steel') + ('FP' if fp else 'TP'), origin)


def project(x, y, front=True, lift=0):
    side = 1 if front else -1
    p = surface.ray_cast((x, -side*.65, y), (0, side, 0))[0]
    if p is None:
        raise ValueError((x, y))
    return x, y, -p.y + side*lift


def sample(points, steps):
    # Arc length along the sketch so the stitching has even spacing.
    lengths = [0]
    for a, b in pairwise(points):
        lengths.append(lengths[-1]+(Vector(a)-Vector(b)).length)
    j = 0
    for i in range(steps+1):
        d = i*lengths[-1]/steps
        while j < len(points)-2 and lengths[j+1] < d:
            j += 1
        yield Vector(points[j]).lerp(Vector(points[j+1]), (d-lengths[j])/(lengths[j+1]-lengths[j]))


def seam(path, front, color, count, r=.0038, lift=.002, dashed=False):
    pts = [project(x, y, front, lift) for x, y in sample(path, count)]
    if dashed:
        for i in range(0, len(pts)-1, 2):
            # A raised ridge on each stitch. The buried halves of the
            # original tubes cost more than the whole cheek seam.
            a, b = map(Vector, pts[i:i+2])
            n = (b-a).cross(Vector((0,0,1 if front else -1))).normalized()*r
            start = len(geo.verts)
            for p in (a,b):
                for k in (-1,0,1):
                    hands.vertex(p+n*k+Vector((0,0,(1 if front else -1)*r*(1-abs(k)))), color)
            for j in (start,start+1):
                geo.faces.append((j,j+1,j+4,j+3))
    else:
        pipe(pts, r, color, 5, outline=False)


def tailoring():
    # Hood: piping just outside the folded inner edge. The crown flowers sit
    # higher up. Its other side has a stitched, flowering Starseed sprig.
    brim = [(0, .779), (.034, .773), (.072, .76), (.107, .741), (.146, .715),
            (.18, .684), (.212, .648), (.245, .604), (.264, .57), (.276, .536), (.278, .518)]
    for s in (-1, 1):
        path = [(s*x, y) for x, y in brim]
        seam(path, True, 0x506b29, 30, .007)
        seam(path, True, 0xffd46a, 30, .0045, .007)
        seam([(x*.98, y-.014) for x, y in path[:-1]], True, 0xffea95, 28, .0023, .003, True)
        # Gold tabs where the edge turns under the cheek.
        bead(project(s*.268, .547, True, .007), .011, gold)
        seam([(s*x, y) for x, y in [(.018, .837), (.069, .794), (.154, .749), (.212, .684),
              (.243, .613), (.24, .565), (.213, .516), (.142, .477), (.057, .46), (0, .458)]],
             False, 0x779641, 48, .0046)
        seam([(s*x, y) for x, y in [(.032, .827), (.083, .787), (.163, .741), (.222, .678),
              (.251, .611), (.249, .56), (.215, .51), (.141, .47), (.06, .453), (.006, .452)]],
             False, 0xffe385, 60, .0029, .0055, True)
    # Back view looks along +Z, so +X reads on the left. The stem follows
    # the hood surface and the leaves have a raised, satin-stitched midrib.
    stem = [
        (-0.011, 0.522),
        (0.002, 0.539),
        (0.008, 0.561),
        (0.004, 0.581),
        (-0.006, 0.598),
        (-0.010, 0.616),
        (-0.006, 0.638),
        (0.004, 0.661),
    ]
    seam(stem, False, 0xB06625, 16, 0.007, 0.004)
    seam(stem, False, gold, 16, 0.0054, 0.009)
    seam(stem, False, bright, 16, 0.0022, 0.013)
    for a, b, c, radius in [
        ((0.004, 0.541), (0.046, 0.535), (0.067, 0.577), 0.018),
        ((0.005, 0.568), (-0.047, 0.561), (-0.063, 0.616), 0.021),
        ((-0.010, 0.601), (0.024, 0.588), (0.046, 0.625), 0.015),
    ]:
        a, b, c = map(Vector, (a, b, c))
        rows = []
        for k in range(10):
            t = k / 9
            p = a.lerp(b, t).lerp(b.lerp(c, t), t)
            d = (b - a).lerp(c - b, t).normalized()
            n = Vector((-d.y, d.x)) * radius * (0.04 + sin(pi * t) ** 0.83)
            # Wind outwards, including on the opposite side of the stem.
            rows.append(
                [
                    project(*(p + n * u), False, z)
                    for u, z in [(0, 0.002), (-1, 0.006), (-0.69, 0.013), (0, 0.017), (0.69, 0.013), (1, 0.006)]
                ]
            )
        strip(rows, jade, outline=False)
        geo.colors[-60:] = [
            tint(col, 0.68 + 0.05 * k)
            for k in range(10)
            for col in (pine, pine, 0x138884, 0x21AF99, 0x44C8AB, 0x168785)
        ]
        pipe([row[3] for row in rows[1:-1]], 0.002, 0xFFEC97, 5, outline=False)
    # Fit every point of the flower, including the tips, to the dome.
    first = len(geo.verts)
    with at((0.004, 0.659, 0), (0, pi, 0)):
        prism(origin, star(0.053, 0.56), 0.012, 0x985324, 0.004, outline=False)
        prism((0, 0, 0.006), star(0.050, 0.55), 0.011, gold, 0.003, outline=False)
        prism((0, 0, 0.012), star(0.036, 0.55), 0.006, bright, 0.002, outline=False, light=0.17)
        gemstone((0, 0.001, 0.017), 0.016, pine, mint)
    for i in range(first, len(geo.verts)):
        x, lift, y = geo.verts[i]
        geo.verts[i] = xyz(project(x, y, False, lift + 0.006))
    # The cape closes with a matching enamel pin. Twin row of brass studs
    # on the boots and the buckle follow existing painted leather.
    with at((.004, .362, .122)):
        prism(origin, star(.035, .58), .021, 0x975622, .005, outline=False)
        prism((0, 0, .009), star(.032, .56), .016, gold, .003, outline=False)
        gemstone((0, 0, .019), .014, pine, mint)
    box((.004, .242, .124), (.074, .064, .023), gold, .006, .013, outline=False)
    box((.004, .242, .138), (.05, .039, .008), 0x76432e, .003, .008, outline=False)
    diamond((.004, .242, .145), .014, .016, .008, bright)
    for s in (-1, 1):
        for x in (.064, .086):
            bead(project(x*s, .241, True, .001), .006, gold, 6)
        x = .063*s+.004
        with at((x, .093, .073)):
            box(origin, (.05, .022, .011), bronze, .003, .005, outline=False)
            diamond((0, 0, .007), .009, .009, .005, bright)
    finish('tailoring', origin)


tailoring()
hands.sleeve()
hands.fist()
hands.paw()
hands.potion()
for shiny in (False, True):
    for fp in (False, True):
        sword(shiny, fp)
bpy.ops.wm.save_as_mainfile(filepath=str(directory / 'pip.blend'), compress=True)
