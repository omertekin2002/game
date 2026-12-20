"""Fit a travelling outfit and paired swords to Pip. Run reference.mjs first."""
import sys
from math import sin, pi, tau
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'village'))
import geometry as geo
from geometry import (at, origin, xyz, tint, strip, prism, bead, box,
                      turn, pipe, star, finish, gold, bright, mint, deep, honey, pearl)

directory = Path(sys.argv[sys.argv.index('--')+1]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(directory / 'hero.glb'))
bpy.ops.file.pack_all()
body = bpy.data.objects['body']
surface = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())

pine, jade, lime = 0x135855, 0x22aa92, 0xc7e573
alloy, steel, ice = 0x354569, 0x6b83a4, 0xccf2ff
bronze, amber, sun = 0x955127, 0xffaf2b, 0xffe68a
plum, rose = 0xa8325c, 0xff4c76


def diamond(p, w, h, d, col, gl=0):
    prism(p, [(0, h), (-w, 0), (0, -h), (w, 0)], d, col,
          outline=False, light=gl)


def gemstone(p, r, outer, inner, gl=0):
    # Alternating facets with a tiny warm reflection on the upper left.
    with at(p, (-pi/2, 0, 0)):
        turn(origin, [(-.42*r, .42*r), (-.30*r, .9*r), (0, r)], [inner, outer, tint(outer, .6)],
             8, outline=False, light=gl)
    with at(p):
        diamond((-.23*r, .30*r, .46*r), r*.13, r*.18, r*.09, 0xfffccc, .62)


def sword(shiny, fp):
    # The solid is a continuous loft. Sharpened edges flank two bevels and
    # a recessed fuller. Paint changes across the profile and along the blade.
    rings = [(.108, .046, .019, .53), (.17, .052, .02, .72),
             (.23, .056, .02, .92), (.34, .058, .02, 1), (.39, .058, .02, 1.20),
             (.47, .055, .019, .9), (.527, .047, .017, 1), (.604, .026, .011, 1.22),
             (.66, .0005, .0005, 1.35)]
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


def sleeve():
    # Wrist origin, +Y toward the elbow. The right and left sleeves share
    # this geometry. Keep the flower bracelet band at 17 mm unobstructed.
    leather = 0x75392b
    turn(origin, [(-.005, .039), (.001, .041), (.009, .042), (.029, .043), (.036, .044)],
         [0x4f2824, 0xb96932, leather, 0x8a4730, 0x592a21], 12, caps=False)
    for y, r in [(0, .042), (.034, .044)]:
        turn(origin, [(y-.003, r), (y, r+.001), (y+.003, r)], [honey, bright, gold], 12, caps=False, outline=False)
    turn(origin, [(.032, .042), (.04, .049), (.051, .051), (.063, .047),
                  (.067, .046), (.076, .045), (.081, .044), (.175, .039), (.29, .034),
                  (.419, .032), (.456, .028), (.472, .015), (.476, .002)],
         [0xcb8951, pearl, 0xfff2cd, 0xe7c294, pine, jade, 0xffcc6a, 0xdfbb87, 0xd2ae7f,
          0xe1c18e, 0xddba84, 0xb47a4d, 0xbf946a], 12)
    for i in range(8):
        with at(origin, (0, tau*i/8, 0)):
            diamond((0, .017, .042), .0068, .009, .003, amber)
            diamond((0, .017, .044), .0038, .005, .002, 0xffec96, .12)
            # A flush thread between studs. Only the outward face is visible.
            with at(origin, (0, pi/8, 0)):
                for s in (-1, 1):
                    i = len(geo.verts)
                    for x, y in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
                        geo.verts.append(xyz(geo.frame @ Vector((s*.005+x*.004, .024+y*.001, .043))))
                        geo.colors.append(tint(0xffcc78, 1))
                        geo.ink.append(0.)
                        geo.glow.append(0.)
                    geo.faces.append((i, i+1, i+2, i+3))
    finish('sleeve', origin)


def project(x, y, front=True, lift=0):
    side = 1 if front else -1
    p = surface.ray_cast((x, -side*.65, y), (0, side, 0))[0]
    if p is None:
        raise ValueError((x, y))
    return x, y, -p.y + side*lift


def sample(points, steps):
    # Arc length along the sketch so the stitching has even spacing.
    lengths = [0]
    for a, b in zip(points, points[1:]):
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
            pipe(pts[i:i+2], r, color, 4, outline=False)
    else:
        pipe(pts, r, color, 5, outline=False)


def tailoring():
    # Hood: piping just outside the folded inner edge. The crown flowers sit
    # higher up. Its other side has a stitched, split-leaf Starseed appliqué.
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
        # A folded leaf that conforms to the back of the hood.
        for j in range(2):
            path = ([(.006, .557), (.058, .603), (.114, .621), (.16, .645)] if not j else
                    [(.026, .558), (.061, .551), (.10, .556), (.132, .578)])
            line = list(sample([(s*x, y) for x, y in path], 10))
            rows = []
            for k, pos in enumerate(line):
                tangent = (line[min(10, k+1)] - line[max(0, k-1)]).normalized()
                n = Vector((-tangent.y, tangent.x)) * (.034 if not j else .018) * (.03 + sin(k*pi/10))
                rows.append([project(*(pos+n*f), False, z) for f, z in [(0, .001), (-1, .007), (0, .017), (1, .007)]])
            strip(rows, [tint(pine if j else jade, .57+.062*k) for k in range(11)], outline=False)
            pipe([row[2] for row in rows[1:-1]], .0028, lime if j else bright, 5, outline=False)
    with at((0, .651, -.254), (0, pi, 0)):
        prism(origin, star(.071, .54), .022, 0x694632, .006, outline=False)
        prism((0, 0, .011), star(.066, .54), .012, gold, .004, outline=False)
        prism((0, 0, .017), star(.044, .56), .008, bright, .002, outline=False, light=.17)
        gemstone((0, .002, .023), .019, pine, mint)
    for s in (-1, 1):
        with at(project(s*.097, .683, False, .003), (0, pi-s*.32, 0)):
            diamond(origin, .012, .024, .012, 0xffe897)
        bead(project(s*.143, .694, False, .002), .006, bright)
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
sleeve()
for shiny in (False, True):
    for fp in (False, True):
        sword(shiny, fp)
bpy.ops.wm.save_as_mainfile(filepath=str(directory / 'pip.blend'), compress=True)
