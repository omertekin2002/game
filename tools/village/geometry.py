"""Painted Blender mesh primitives shared by the village and Pip kits."""
import math
from math import pi, sin, cos, tau
from contextlib import contextmanager
import bpy
from mathutils import Euler, Matrix, Vector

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
