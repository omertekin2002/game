"""Build the Sprout Village prop kit. Blender 5.2, background mode, no add-ons."""
import math
from math import pi, sin, cos, tau
import os
import sys
from contextlib import contextmanager

import bpy
from mathutils import Euler, Matrix, Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
out = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
os.makedirs(out, exist_ok=True)

# Author in the game's metres, Y up, +Z front. Only the object transforms in the
# display scene separate the models. Every mesh origin is its actual game pivot.
def xyz(p):
    x, y, z = p
    return x, -z, y


origin = (0, 0, 0)
frame = Matrix.Identity(4)


@contextmanager
def at(p, rot=origin):
    global frame
    prev = frame
    frame = frame @ Matrix.Translation(p) @ Euler(rot).to_matrix().to_4x4()
    try:
        yield
    finally:
        frame = prev


def linear(hex_color):
    def channel(c):
        s = c / 255
        return s / 12.92 if s < 0.04045 else ((s + 0.055) / 1.055) ** 2.4
    return tuple(channel((hex_color >> i) & 255) for i in (16, 8, 0))


def tint(c, k):
    return tuple(min(1, x * k) for x in (linear(c) if isinstance(c, int) else c))


verts, faces, colors, ink, glow = [], [], [], [], []


def strip(rows, paint, outline=True, light=0, caps=True):
    """Loft counterclockwise profiles with painted edge colours."""
    n = len(rows[0])
    start = len(verts)
    for j, row in enumerate(rows):
        col = paint[j] if isinstance(paint, list) else paint
        for i, v in enumerate(row):
            verts.append(xyz(frame @ Vector(v)))
            colors.append(tint(col, 1))
            ink.append(float(outline))
            glow.append(float(light))
            if j:
                a = start + (j - 1) * n
                u, v = a + i, a + (i + 1) % n
                faces.append((u, v, v + n, u + n))
    if caps:
        faces.append(tuple(reversed(range(start, start + n))))
        faces.append(tuple(range(len(verts) - n, len(verts))))


def turn(p, profile, c, n=12, **kw):
    x, y, z = p
    strip([[(x + r * sin(i*tau/n), y + h, z + r * cos(i*tau/n))
            for i in range(n)] for h, r in profile], c, **kw)


def prism(p, poly, d, c, b=0, **kw):
    """A cut-out in XY, with a small, painted chamfer on the front and back."""
    if sum(x*v-y*u for (x, y), (u, v) in zip(poly, poly[1:] + poly[:1])) < 0:
        poly = poly[::-1]
    x, y, z = p
    def layer(points, depth):
        return [(x + a, y + h, z + depth) for a, h in points]
    h = d / 2
    if not b:
        strip([layer(poly, -h), layer(poly, h)], c, **kw)
        return
    inner = []
    for i, q in enumerate(poly):
        a = (Vector(q) - Vector(poly[i-1])).normalized()
        v = (Vector(poly[(i+1) % len(poly)]) - Vector(q)).normalized()
        f = b / max(.4, 1 + a.dot(v))
        inner.append((q[0] - (a.y + v.y)*f, q[1] + (a.x + v.x)*f))
    strip([layer(inner, -h), layer(poly, -h+b), layer(poly, h-b), layer(inner, h)],
          [c, tint(c, .69), tint(c, .84), tint(c, 1.08)], **kw)


def box(p, dims, c, b=0, corner=0, **kw):
    x, y, d = dims[0]/2, dims[1]/2, dims[2]
    t = corner
    poly = [(-x, -y), (x, -y), (x, y), (-x, y)] if not t else [
        (-x+t, -y), (x-t, -y), (x, -y+t), (x, y-t), (x-t, y), (-x+t, y), (-x, y-t), (-x, -y+t)]
    prism(p, poly, d, c, b, **kw)


def pipe(path, r, c, n=6, **kw):
    path = list(map(Vector, path))
    rows = []
    normal = None
    for i, p in enumerate(path):
        tangent = (path[min(i+1, len(path)-1)] - path[max(0, i-1)]).normalized()
        u = tangent.orthogonal().normalized() if normal is None else normal
        v = tangent.cross(u).normalized()
        normal = v.cross(tangent)
        rows.append([p + r*(normal*cos(j*tau/n) + v*sin(j*tau/n)) for j in range(n)])
    strip(rows, c, **kw)


def bead(p, r, c, n=7, **kw):
    with at(p, (pi/2, 0, 0)):
        turn(origin, [(-r*.4, r*.85), (0, r), (.48*r, .8*r), (.69*r, .38*r)],
             [tint(c, .58), c, tint(c, 1.16), tint(c, 1.55)], n, outline=False, **kw)


def star(r, inside=.51):
    return [(sin(i*pi/5)*r*(inside if i % 2 else 1), cos(i*pi/5)*r*(inside if i % 2 else 1)) for i in range(10)]


def leaf(p, a, length, width, c, tilt=0):
    # Curled leaf with a central fold, broader toward the tip.
    with at(p, (tilt, 0, a)):
        strip([[(0, y*length, z + .23*w), (w, y*length, z),
                (0, y*length, z - .28*w), (-w, y*length, z)]
               for y, w, z in [(0, width*.09, 0), (.42, width*.9, .15*width),
                               (.72, width, 0), (1, width*.09, -.3*width)]],
              [tint(c, .45), c, tint(c, 1.2), tint(c, 1.5)], outline=False)


honey, gold, bright = 0xc7772b, 0xffbc41, 0xffeb93
bark, timber, oak = 0x67352c, 0x9f5330, 0xca763c
deep, teal, mint = 0x20494f, 0x208880, 0x62cfaf
greens = [0x61a73f, 0x88be3f, 0x318859]
berry, pearl = 0xeb5265, 0xffedbc


def sprig(p, a, k=1):
    with at(p, (0, a, 0)):
        for i, angle in enumerate([.99, -.78, .25, -.32]):
            leaf(origin, angle, [.23, .28, .31, .18][i]*k, .07*k, greens[i % 3], [.3, .45, .19, .75][i])
        bead((.015*k, .086*k, .086*k), .047*k, berry, 6)
        bead((-.057*k, .069*k, .07*k), .032*k, gold, 5)


def finish(name, pos, yaw=0):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    mesh.shade_smooth()
    mesh.set_sharp_from_angle(angle=math.radians(49))
    for f in mesh.polygons:
        if len(f.vertices) > 4:
            f.use_smooth = False
    color = mesh.color_attributes.new(name='Paint', type='FLOAT_COLOR', domain='POINT')
    for dst, rgb in zip(color.data, colors):
        dst.color = (*rgb, 1)
    for key, values in [('_INK', ink), ('_GLOW', glow)]:
        mesh.attributes.new(name=key, type='FLOAT', domain='POINT').data.foreach_set('value', values)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = xyz(pos)
    obj.rotation_euler.z = yaw
    print(name, len(mesh.loop_triangles), 'triangles')
    for acc in (verts, faces, colors, ink, glow):
        acc.clear()


def stone_ring(y, h, ri, ro, n, offset, palette):
    # Individual tapered voussoirs. The mortar behind them closes the joints.
    turn(origin, [(y, ro-.042), (y+h-.018, ro-.042), (y+h-.018, ri+.042), (y, ri+.042)],
         0x806353, n*2, outline=False, caps=False)
    for i in range(n):
        a = (i+offset)*tau/n
        rows = []
        for t, bevel in [(0, .016), (.022, 0), (h-.025, 0), (h, .018)]:
            da = pi/n - (.004+bevel)/ro
            rows.append([(sin(u)*r, y+t, cos(u)*r)
                         for r, angles in [(ro-bevel, (a-da, a, a+da)), (ri+bevel, (a+da, a, a-da))]
                         for u in angles])
        c = palette[(5*i + i//3) % len(palette)]
        strip(rows, [tint(c, .55), tint(c, .82), c, tint(c, 1.18)], outline=False)


def well():
    turn(origin, [(-.045, 1.025), (.035, 1.072), (.10, 1.046), (.108, .84)],
         [0x785252, 0xa37c66, 0xb49777, 0x795b50], 32, caps=False)
    stone_ring(.09, .18, .832, 1.026, 15, .5, [0xc09b87, 0xb29484, 0xd4ad89, 0xb08571])
    stone_ring(.267, .18, .832, 1.016, 15, 0, [0xd2af90, 0xe4c598, 0xb19282, 0xcca785])
    stone_ring(.446, .174, .805, 1.074, 16, 0, [0xefce98, 0xffda9e, 0xf0c791, 0xe2ae79])
    turn(origin, [(.398, .86), (.423, .841), (.425, .715), (.426, .40), (.427, .14)],
         [0x164569, 0x18637d, 0x299fba, 0x50d5cb, 0x247898], 40, outline=False, light=.15)
    for k in range(7):
        a, r = k*2.4, .453 + .04*(k % 5)
        pipe([(r*sin(a+t*.07), .428, r*cos(a+t*.07)) for t in range(5)], .004,
             0xaaf5dc if k % 2 else 0x99f6ff, 4, outline=False)
    for i in range(9):
        a = .41 + i*tau/9
        sprig((1.03*sin(a), .004, 1.03*cos(a)), a, .74 + (i % 3)*.18)

    for s in (-1, 1):
        x = .935*s
        box((x, 1.624, 0), (.164, 2.058, .17), timber, .016, .022)
        for y, h, w, c in [(.693, .156, .211, deep), (.786, .065, .207, teal), (.831, .037, .202, gold),
                           (2.264, .082, .211, gold), (2.36, .141, .239, teal)]:
            box((x, y, 0), (w, h, w), c, .009, outline=False)
        for side in (0, pi):
            with at((x, 0, 0), (0, side, 0)):
                box((0, 1.541, .086), (.039, 1.253, .012), oak, .004, outline=False)
                bead((0, .708, .111), .032, gold)
                with at((0, 1.06, .098), (0, 0, pi/4)):
                    box(origin, (.085, .085, .02), gold, .006, outline=False)
                with at((0, 2.27, .232), (.89, 0, 0)):
                    box(origin, (.112, .64, .102), timber, .014)
        box((x, 2.42, 0), (.16, .13, 1.51), bark, .018)
    # Winch: bronze collars, fluted rope drum, a handle past the right post.
    with at((0, 1.934, 0), (0, 0, -pi/2)):
        turn(origin, [(-1.14, .062), (-1.10, .077), (1.166, .077)], [gold, bark, oak], 10)
        for s in (-1, 1):
            for x, w, r, c in [(1.045, .078, .133, teal), (1.1, .045, .103, gold),
                               (.21, .045, .146, bark), (.174, .03, .123, gold)]:
                turn((0, x*s, 0), [(-w/2, r*.91), (0, r), (w/2, r*.91)], c, 12, outline=False)
        for i in range(8):
            turn((0, (i-3.5)*.04, 0), [(-.021, .098), (0, .118), (.021, .098)],
                 [0xaf6535, 0xffda88, 0xd58846], 12, outline=False)
    box((1.14, 1.781, 0), (.067, .386, .105), honey, .016)
    pipe([(1.13, 1.62, 0), (1.187, 1.62, 0), (1.32, 1.62, 0), (1.344, 1.62, 0)],
         .045, [honey, bark, timber, gold], 8)
    pipe([(0, 1.441, .097), (0, 1.958, .097)], .016, 0xe9af65, 7, outline=False)
    with at((0, 1.046, .097)):
        pipe([(.167*cos(i*pi/12), .25+.157*sin(i*pi/12), 0) for i in range(13)], .014, honey, 6)
        turn(origin, [(0, .134), (.249, .171), (.259, .144), (.044, .115)],
             [bark, oak, 0x905335, 0x482526], 12, outline=False)
        for i in range(12):
            a = i*tau/12
            pipe([(.136*sin(a), .021, .136*cos(a)), (.17*sin(a), .239, .17*cos(a))], .004, bark, 4, outline=False)
        for h, r in [(.043, .148), (.218, .174)]:
            turn(origin, [(h-.024, r-.009), (h-.016, r), (h+.016, r), (h+.023, r-.009)],
                 [deep, teal, mint, gold], 12, outline=False, caps=False)
        bead((0, .13, .155), .036, gold)
    roof()
    finish('well', (-1.805, 0, -.56), -.32)


def roof():
    # Paired courses of overlapping fish-scale shingles on both pitches.
    for side in (0, pi):
        with at((0, 2.954, 0), (0, side, 0)):
            with at(origin, (.626, 0, 0)):
                box((0, -.073, .536), (2.494, .132, 1.16), bark, .024)
                box((0, -.065, 1.077), (2.582, .158, .123), teal, .024)
                for i in range(9):
                    bead(((i-4)*.28, -.069, 1.142), .029, gold, 6)
                for row in range(3):
                    with at((0, .115-.042*row, .192+row*.339), (-pi/2+.092, 0, 0)):
                        for i in range(8+row % 2):
                            w = 2.63/(8+row % 2)
                            x = (i-(7+row % 2)/2)*w
                            t = w/2-.003
                            pts = [(-t, .223), (-t, -.132), (-.78*t, -.207), (-.32*t, -.241),
                                   (.32*t, -.241), (.78*t, -.207), (t, -.132), (t, .223)]
                            c = [0xda5639, 0xe66d38, 0xf77e45, 0xdf5333, 0xee6945][(i*3+row*2) % 5]
                            prism((x, 0, 0), pts, .069, c, .014, outline=False)
        with at((0, 0, 0), (0, side, 0)):
            # A little gilded bud under the eaves, centred on the drum.
            box((0, 2.189, .934), (.36, .304, .075), gold, .012, .104)
            box((0, 2.19, .978), (.306, .252, .034), deep, .008, .089, outline=False)
            for s in (-1, 1):
                leaf((0, 2.107, 1.007), s*.683, .168, .042, mint)
            bead((0, 2.225, 1.013), .038, gold)
    with at((0, 3.039, 0), (0, 0, -pi/2)):
        turn(origin, [(-1.37, .108), (1.37, .108)], teal, 10)
        for x in [-1.342, -.82, 0, .82, 1.342]:
            turn((0, x, 0), [(-.04, .113), (0, .136), (.04, .113)], [honey, bright, gold], 10, outline=False)
    for x in [-1.242, 1.242]:
        with at((x, 3.082, 0)):
            turn(origin, [(0, .086), (.108, .052), (.19, .095), (.236, .073), (.301, .019)],
                 [deep, gold, honey, gold, bright], 9)
            sprig((-.21 if x>0 else .21, -.579, 0), x*1.26, .78)


def altar():
    # Sunken gold and deep jade under the three live socket stars. The base
    # fits the 1.02 m circle, even at the outside corners of the sloping deck.
    turn(origin, [(-.032, .976), (.017, 1.022), (.082, 1.018), (.102, .966)],
         [0x7e5849, 0x985536, 0xc1925c, 0x845249], 36)
    stone_ring(.083, .141, .77, .999, 18, .5, [0xf3ce89, 0xe4b587, 0xd39a71, 0xffdc96])
    turn(origin, [(.092, .847), (.22, .859), (.255, .803), (.297, .728), (.31, .695),
                  (.34, .671), (.413, .589), (.54, .514), (.642, .491), (.692, .475), (.706, .45), (.719, .437)],
         [bark, deep, teal, 0x55af95, gold, honey, deep, 0x286869, 0x206461, 0x14464e, gold, honey], 32)
    for h, r in [(.317, .697), (.669, .486)]:
        turn(origin, [(h-.022, r-.017), (h-.009, r+.014), (h+.012, r+.014), (h+.024, r-.014)],
             [honey, gold, bright, honey], 32, outline=False, caps=False)
    for i in range(12):
        with at(origin, (0, i*tau/12, 0)):
            # The petal relief follows the flared foot of the column.
            for s in (-1, 1):
                leaf((s*.032, .364, .642), -.47*s, .31, .061, 0x42ad88, -.51)
            with at((0, .522, .545), (-.39, 0, 0)):
                prism(origin, [(0, -.123), (.06, -.013), (0, .106), (-.06, -.013)], .036, gold, .009, outline=False)
                bead((0, -.011, .022), .031, bright if i else berry)
            if i % 2 == 1:
                sprig((0, .003, .975), 0, .53)
    # The saddle stays completely beneath the face of the tilted slab.
    prism((0, .721, 0), [(-.558, -.092), (.558, -.092), (.71, .036), (.61, .117), (-.61, .117), (-.71, .036)],
          .48, 0xd6a975, .032)
    with at((0, 1.05, .05), (.68-pi/2, 0, 0)):
        for z, w, h, d, c, r in [(-.153, 1.751, .874, .132, 0xac7452, .136),
                                 (-.096, 1.83, .929, .092, 0xf5d5a2, .128),
                                 (-.056, 1.837, .917, .049, gold, .132),
                                 (-.031, 1.787, .863, .046, 0xffe3ab, .108),
                                 (-.017, 1.704, .75, .045, deep, .087),
                                 (-.003, 1.666, .701, .033, teal, .068)]:
            box((0, 0, z), (w, h, d), c, min(.017, d*.28), r, outline=z in (-.153, -.096))
        for i in (-1, 0, 1):
            x = i*.58
            # Faceted gilding surrounds a dark recess. The game's glow starts at z=.032.
            for r, z, d, c in [(.276, .016, .018, 0x653623), (.26, .022, .02, gold),
                               (.227, .027, .016, bright), (.209, .033, .012, 0x452536)]:
                prism((x, 0, z), star(r, .54), d, c, .004, outline=False)
            for s in (-1, 1):
                bead((x+s*.152, .247, .018), .019, gold)
        for x in (-.29, .29):
            for a in (0, pi):
                with at((x, 0, .018), (0, 0, a)):
                    prism((0, .162, 0), [(0, -.112), (.031, 0), (0, .106), (-.031, 0)], .015, gold, outline=False)
            bead((x, 0, .018), .029, bright)
        for s in (-1, 1):
            for i in range(5):
                leaf((s*(.098+i*.127), .416, -.048), -s*(.36+i*.173), .239-.016*i, .063, greens[(i+2) % 3], -.07)
            for i in range(3):
                bead((s*(.18+i*.248), .433, .005), .038, 0xf86551)
        bead((0, .449, -.008), .091, gold)
        bead((0, .449, .049), .059, mint)
    finish('pedestal', (1.826, 0, -.39), -.20)


def jar():
    # Terracotta with a slip-painted collar and a real, shadowed opening.
    turn(origin, [(0, .153), (.116, .257), (.233, .295),
                  (.335, .284), (.348, .282), (.362, .277), (.421, .243),
                  (.436, .233), (.485, .151), (.522, .187), (.564, .19),
                  (.58, .145), (.544, .13), (.211, .18)],
         [0x723134, 0xd7673b, 0xe57143, 0xffb761, pearl,
          teal, teal, pearl, 0xce6234, honey, 0xf5a854, pearl, 0x813431, 0x391e2b], 12)
    for s in (-1, 1):
        pipe([(s*x, y, 0) for x, y in [(.174, .465), (.255, .474), (.319, .425), (.322, .362), (.266, .261)]],
             .027, [0xbc552e, 0xffb05a, 0xe77a41, 0xd15d31, 0xa3482c], 4, caps=False)
    # Diamond slip on the six front-facing facets. Follow the clay's taper.
    for i in range(6):
        with at(origin, (0, i*tau/6+pi/12, 0)):
            for k, z, c in [(1, .289, 0xffdf91), (.56, .291, 0xae412f)]:
                j = len(verts)
                for x, y in [(0, -.069), (.052, 0), (0, .072), (-.052, 0)]:
                    verts.append(xyz(frame @ Vector((x*k, .233+y*k, z-abs(y)*k*(.115 if y > 0 else .318)))))
                    ink.append(0.)
                    glow.append(0.)
                    colors.append(linear(c))
                faces.append((j, j+1, j+2, j+3))
    finish('pot', (.61, 0, 1.318), -.29)


def lamp():
    turn(origin, [(-.028, .286), (.056, .315), (.126, .29), (.238, .196), (.263, .153),
                  (.306, .157), (.338, .12), (.53, .105), (.57, .123), (.616, .086),
                  (2.177, .077), (2.215, .106), (2.255, .087), (2.539, .084)],
         [0x705348, 0xa47a59, 0xd29762, 0xffd492, deep, gold, deep, teal,
          gold, bark, oak, gold, timber, bark], 7)
    turn(origin, [(2.518, .112), (2.58, .096), (2.66, .055), (2.683, .024)], [honey, gold, teal, mint], 7)
    box((.264, 2.453, 0), (.763, .114, .123), timber, .013)
    box((.601, 2.453, 0), (.086, .145, .144), gold, outline=False)
    pipe([(.036, 2.0, 0), (.128, 2.202, 0), (.237, 2.325, 0), (.399, 2.433, 0)], .039, teal, 5, caps=False, outline=False)
    for s in (-1, 1):
        with at(origin, (0, pi if s < 0 else 0, 0)):
            bead((0, 2.44, .088), .043, gold, 5)
            with at((0, 0, .103)):
                leaf((0, .321, 0), .35, .189, .041, mint)
                leaf((0, .321, 0), -.58, .142, .042, gold)
    with at((.52, 2.04, 0)):
        # Halo centre and glow strength match the night pass.
        turn(origin, [(-.307, .016), (-.246, .052), (-.199, .047), (-.177, .135), (-.136, .122)],
             [honey, gold, deep, teal, gold], 8)
        turn(origin, [(-.146, .106), (-.075, .149), (.034, .161), (.157, .12)],
             [0xed7e2a, 0xffc760, 0xffea98, 0xffad42], 10, light=.92, caps=False)
        for i in range(5):
            with at(origin, (0, (i+.5)*tau/5, 0)):
                pipe([(0, -.149, .108), (0, -.071, .149), (0, .033, .163), (0, .154, .122)],
                     .009, honey, 3, outline=False, caps=False)
        turn(origin, [(.139, .126), (.155, .191), (.179, .196), (.207, .133),
                      (.287, .052), (.315, .052), (.326, .023), (.376, .019)],
             [bark, honey, bright, teal, deep, gold, honey, deep], 8)
    finish('lamp', (.345, 0, -1.205), -.35)


def chest(heart, pos, yaw):
    label = 'heart' if heart else 'coin'
    panel = [0x9c3037, 0xcf443b, 0xe95845] if heart else [0xa14c2c, 0xb75a2f, 0xce6b36]
    enamel = 0x962640 if heart else deep
    box((0, .066, 0), (1.045, .105, .751), bark, .017, .022)
    box((0, .129, 0), (.942, .051, .628), enamel, .009, outline=False)
    for s in (-1, 1):
        # Three boards on each wall. Trim surrounds a hollow, lined compartment.
        for j in range(3):
            y = .178+j*.139
            box((0, y, s*.322), (.986, .14, .059), panel[j], .009, outline=False)
            box((.461*s, y, 0), (.063, .14, .623), panel[j], .009, outline=False)
        for y, c in [(.124, honey), (.528, bark), (.547, gold)]:
            box((0, y, .323*s), (1.006, .032, .067), c, .006, outline=False)
            box((s*.469, y, 0), (.072, .032, .619), c, .006, outline=False)
        for side in (-1, 1):
            x = .412*s
            with at(origin, (0, pi if side < 0 else 0, 0)):
                box((x, .32, .352), (.127, .467, .046), honey, .01)
                box((x, .32, .375), (.085, .447, .019), gold, .005, outline=False)
                for y in (.186, .458):
                    bead((x, y, .387), .028, bright, 8)
                box((x, .069, .273), (.168, .136, .237), gold, .018, .025, outline=False)
                bead((x, .072, .391), .019, honey)
        with at((.494*s, .415, 0), (0, s*pi/2, 0)):
            box(origin, (.252, .124, .046), enamel, .009, .032, outline=False)
            pipe([(.103*cos(t*pi/8), -.148*sin(t*pi/8), .048+.034*sin(t*pi/8))
                  for t in range(9)], .019, gold, 6)
            for u in (-.103, .103):
                bead((u, 0, .04), .047, gold)
        with at((s*.268, .56, -.354), (0, 0, pi/2)):
            turn(origin, [(-.09, .037), (-.064, .046), (.064, .046), (.09, .037)], [honey, gold, gold, honey], 8)
        for i in range(2):
            leaf((.143*s, .183, .366), -s*(.92-i*.56), .202-i*.044, .037, [gold, 0xffcf6e][i])
        bead((s*.292, .391, .358), .021, gold)
    box((0, .397, .375), (.274, .294, .08), honey, .014, .061)
    box((0, .397, .414), (.245, .26, .038), gold, .011, .052, outline=False)
    box((0, .397, .434), (.192, .205, .022), enamel, .006, .054, outline=False)
    if heart:
        shape = [(sin(t)**3, (13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t)+2)/16)
                 for t in (i*tau/24 for i in range(24))]
        for r, z, c in [(.112, .45, pearl), (.096, .468, 0xff3158)]:
            prism((0, .402, z), [(x*r, y*r) for x, y in shape], .027, c, .005, outline=False, light=.24)
        bead((-.045, .447, .484), .014, 0xffc3aa)
    else:
        with at((0, .399, .446), (pi/2, 0, 0)):
            turn(origin, [(-.004, .084), (.006, .088), (.02, .073)], [honey, bright, gold], 12, outline=False)
        bead((0, .418, .469), .03, 0x462333, 10)
        prism((0, .372, .471), [(-.024, -.023), (.024, -.023), (.009, .034), (-.009, .034)], .014, 0x422332, outline=False)
    finish(label, pos, yaw)

    # Raised oak staves over a continuous, curved lining. The local origin
    # sits at the back of the lid, not in the centre of its bounding box.
    with at((0, 0, .35), (0, -pi/2, 0)):
        def arch(a, b, rx, ry, n):
            return [(rx*cos(a+(b-a)*k/n), ry*sin(a+(b-a)*k/n)) for k in range(n+1)]

        shell = arch(0, pi, .344, .244, 18) + arch(pi, 0, .302, .197, 18)
        prism(origin, shell, .99, enamel)
        for j in range(9):
            a, b = j*pi/9+.005, (j+1)*pi/9-.005
            stave = arch(a, b, .353, .257, 2) + arch(b, a, .332, .228, 2)
            prism(origin, stave, .987, panel[[1, 2, 1, 2, 2, 1, 2, 1, 0][j]], .005, outline=False)
        for s in (-1, 1):
            prism((0, 0, s*.476), arch(0, pi, .347, .252, 14), .067, panel[1], .008)
            band = arch(0, pi, .376, .282, 18) + arch(pi, 0, .33, .236, 18)
            prism((0, 0, s*.412), band, .13, honey, .007)
            trim = arch(0, pi, .382, .289, 18) + arch(pi, 0, .363, .267, 18)
            prism((0, 0, s*.412), trim, .086, gold, .005, outline=False)
            for a in (.257, 1.17, 1.97, 2.885):
                with at((.382*cos(a), .289*sin(a), .412*s), (-pi/2, 0, a-pi/2)):
                    bead(origin, .027, bright, 7)
    for s in (-1, 1):
        box((0, .018, .35+s*.334), (1.02, .036, .058), bark, .007, outline=False)
        box((0, .017, .35+s*.308), (.902, .028, .022), gold, .005, outline=False)
    box((0, .053, .708), (.141, .121, .064), gold, .012, .02)
    bead((0, .064, .737), .027, enamel)
    # Inlaid brass and a small sprout inside the curved lining, revealed only on opening.
    for s in (-1, 1):
        pipe([(s*.351, .191*sin(t*pi/14), .35+.294*cos(t*pi/14)) for t in range(15)],
             .009, honey, 4, outline=False)
    with at((0, .189, .35), (pi/2, 0, 0)):
        for s in (-1, 1):
            leaf((0, -.067, .006), -.89*s, .186, .047, gold, .078)
            bead((s*.223, 0, .004), .013, honey, 6)
        bead((0, .048, .01), .031, mint)
    # Location of the hinge in the display scene.
    hinge = (pos[0]-.35*sin(yaw), pos[1]+.56, pos[2]-.35*cos(yaw))
    finish(label + 'Lid', hinge, yaw)


well()
altar()
jar()
lamp()
chest(False, (-.502, 0, 1.25), .33)
chest(True, (1.863, 0, 1.302), -.32)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, 'village.blend'), compress=True)
