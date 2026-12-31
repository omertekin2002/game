"""Starseed Isle's airborne hazards and the burrower's earth wake. Python 3 + Node."""
from scipy.spatial import ConvexHull
import json
import subprocess
import tempfile
from math import sin, cos, pi, tau, sqrt, exp, hypot
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
PARTS = {}
UP = (0, 1, 0)


def mul(a, k):
    return tuple(x*k for x in a)


def add(*terms):
    return tuple(map(sum, zip(*terms)))


def dot(a, b):
    return sum(x*y for x, y in zip(a, b))


def unit(v):
    return mul(v, 1/hypot(*v))


def cross(a, b):
    x, y, z = a
    u, v, w = b
    return y*w-z*v, z*u-x*w, x*v-y*u


def direction(a, y=0):
    r = sqrt(max(0, 1-y*y))
    return r*sin(a), y, r*cos(a)


def color(code):
    def linear(c):
        return ((c+.055)/1.055)**2.4 if c > .04045 else c/12.92
    return tuple(linear(c/255) for c in bytes.fromhex(code))


def mix(a, b, t):
    return add(mul(a, 1-t), mul(b, t))


def ramp(t, *keys):
    for (a, lo), (b, hi) in zip(keys, keys[1:]):
        if t <= b:
            f = max(0, (t-a)/(b-a))
            return mix(color(lo), color(hi), f*f*(3-2*f))
    return color(keys[-1][1])


class Mesh:
    def __init__(self, name):
        self.vertices, self.faces = [], []
        PARTS[name] = vars(self)

    def point(self, pos, normal, rgb, glow=0, ink=1):
        self.vertices.append((*pos, *unit(normal), *rgb, glow, ink))
        return len(self.vertices)-1

    def tri(self, i, j, k):
        a, b, c = [self.vertices[v] for v in (i, j, k)]
        e = add(b[:3], mul(a[:3], -1))
        f = add(c[:3], mul(a[:3], -1))
        n = dot(cross(e, f), add(a[3:6], b[3:6], c[3:6]))
        assert abs(n) > 1e-9
        if all(v[1] == 0 for v in (a, b, c)) and min(a[4], b[4], c[4]) < -.99:  # flat underside of the earth skirt
            n = -cross(e, f)[1]
        self.faces.append((i, j, k) if n > 0 else (i, k, j))

    def strip(self, a, b):
        """Zip two latitudes, using fewer vertices at the poles."""
        na, nb = len(a), len(b)
        i = j = 0
        while i < na or j < nb:
            x, y = a[i % na], b[j % nb]
            if (i+.5)*nb < (j+.5)*na:
                i += 1
                if na > 1:
                    self.tri(x, y, a[i % na])
            else:
                j += 1
                if nb > 1:
                    self.tri(x, y, b[j % nb])

    def rings(self, rows, sample):
        prev = None
        for t, n in rows:
            row = [self.point(*sample(t, tau*j/n)) for j in range(n)]
            if prev:
                self.strip(prev, row)
            prev = row

    def sphere(self, counts, sample):
        self.rings([(cos(i*pi/(len(counts)+1)), n)
                    for i, n in enumerate([1, *counts, 1])],
                   lambda y, a: sample(direction(a, y)))

    def bead(self, center, axes, radii, counts, paint, ink=1):
        def sample(v):
            p = add(center, *(mul(u, x*r) for u, x, r in zip(axes, v, radii)))
            normal = add(*(mul(u, x/r) for u, x, r in zip(axes, v, radii)))
            return p, normal, *paint(v, p), ink
        self.sphere(counts, sample)


def frame(v):
    east = unit(cross(UP, v))
    return east, v, cross(v, east)


def shell(mesh, count, sample, caps):
    """Triangulate a sphere with circular openings, then join the caps to their rims.
    A cap gives its axis, sine of its angular radius, edge count and painter.
    Form one continuous surface so the back faces never outline the trim.
    """
    directions = []
    ids = []
    groups = []
    for i in range(count):
        v = direction(i*2.399963229728653, (2*i+1)/count-1)
        if all(dot(v, axis) < sqrt(1-(r+.075)**2) for axis, r, _, _ in caps):
            directions.append(v)
            ids.append(mesh.point(*sample(v)))
            groups.append(-1)
    for k, (axis, r, n, paint) in enumerate(caps):
        east, _, north = frame(axis)

        def radial(a):
            return add(mul(east, cos(a)), mul(north, sin(a)))

        rim = []
        for j in range(n):
            v = add(mul(axis, sqrt(1-r*r)), mul(radial(tau*j/n), r))
            directions.append(v)
            ids.append(mesh.point(*sample(v)))
            groups.append(k)
            rim.append(ids[-1])
        paint(rim, radial)
    for a, b, c in ConvexHull(directions).simplices:
        if groups[a] < 0 or groups[a] != groups[b] or groups[b] != groups[c]:
            mesh.tri(ids[a], ids[b], ids[c])


def bubble():
    m = Mesh('proj_bubble')

    def pearl(v):
        rgb = ramp(v[1], (-1, '58bfe8'), (-.65, '65c7e9'), (.08, 'c9f1ff'),
                   (.60, 'e6c4f2'), (1, 'fff3ff'))
        return mul(v, .24), v, rgb, .08

    def satellite(axis, r):
        def paint(rim, radial):
            prev = rim
            for width, depth, n in ((.72, .011, 10), (.39, .019, 7), (0, .022, 1)):
                row = []
                for j in range(n):
                    out = radial(tau*j/n)
                    v = add(mul(axis, .24+depth), mul(out, r*width))
                    normal = add(axis, mul(out, 1.9*width))
                    # Match the film at this height. One glint on the raised lip.
                    rgb = pearl(unit(v))[2]
                    if n == 7 and j in (1, 2):
                        rgb = color('ffffff')
                    row.append(m.point(v, normal, rgb, .21))
                m.strip(prev, row)
                prev = row
        return axis, r/.223, 11, paint

    def window(a):
        axis = direction(a, .49)
        def paint(rim, radial):
            prev = rim
            for t, n in ((1, 14), (.52, 8), (0, 1)):
                row = []
                for j in range(n):
                    u = tau*j/n
                    v = direction(a+t*.306*cos(u), .49+t*.129*sin(u))
                    row.append(m.point(mul(v, .24), v, color('ffffff'), .30))
                if prev == rim:
                    edge = [m.point(*pearl(unit(m.vertices[i][:3]))) for i in row]
                    m.strip(rim, edge)
                else:
                    m.strip(prev, row)
                prev = row
        return axis, .326, 13, paint

    caps = [satellite(direction(i*tau/3+.96, h), r)
            for i, (h, r) in enumerate(((.94, .05), (-.83, .055), (.735, .05)))]
    shell(m, 304, pearl, caps+[window(i*tau/3) for i in range(3)])


def snowball():
    m = Mesh('proj_snowball')
    # Stagger two rows of broad, low swells away from the poles.
    bumps = [direction(a, y) for a, y in (
        (.26, .57), (2.36, .63), (4.55, .51),
        (1.12, -.47), (3.27, -.57), (5.41, -.42))]

    def packed(v):
        weights = [exp(7*(dot(b, v)-1)) for b in bumps]
        fullness = sum(weights)
        radius = .192 + .008*fullness
        n = add(v, *(mul(add(b, mul(v, -dot(b, v))), -.056*w/radius)
                     for b, w in zip(bumps, weights)))
        # Let the broad upper face catch the sun, keeping the lower rim cool.
        n = add(n, mul(add(UP, mul(v, -v[1])), .31))
        white = ramp(v[1], (-.5, 'f4f6fb'), (.12, 'fffaf0'))
        hollow = .32 * max(0, 1-2*fullness)
        rgb = mix(white, color('e3ecfa'), hollow)
        f = max(0, min(1, (-v[1]-.445)/.32))
        return mul(v, radius), n, mix(rgb, color('c9dbf6'), f*f*(3-2*f)), .16

    def crumb(axis, r):
        def paint(rim, radial):
            prev = rim
            for width, height, n in ((.61, .265, 7), (0, .43, 1)):
                row = []
                for j in range(n):
                    out = radial(tau*j/n)
                    v = unit(add(axis, mul(out, width*r/.196)))
                    p, normal, rgb, glow = packed(v)
                    p = add(p, mul(v, height*r))
                    normal = add(normal, mul(out, .65*width))
                    row.append(m.point(p, normal, mix(rgb, color('fffaf0'), height/.43), glow))
                m.strip(prev, row)
                prev = row
        return axis, r/.196, 9, paint

    crumbs = [crumb(direction(a, h), r) for a, h, r in (
        (.07, -.54, .019), (1.55, .58, .020), (3.22, .53, .019),
        (4.63, -.51, .019), (1.69, -.60, .016), (3.32, .81, .016))]
    shell(m, 310, packed, crumbs)


def spore():
    m = Mesh('proj_spore')
    buds = [direction(i*tau/3+a, y) for y, a in ((.78, 0), (0, 1.04), (-.77, .39))
            for i in range(3)]

    def core(v):
        rgb = ramp(v[1], (-.86, '9a5cc0'), (.63, 'c07ad8'))
        shade = max(dot(v, b) for b in buds)
        return mul(v, .172), v, mix(rgb, color('7e429e'), .65*exp(19*(shade-1))), .26

    def bud(axis):
        def paint(rim, radial):
            prev = rim
            for h, width, slope, rgb, glow, n in [
                    (.174, .049, .28, 'ab5abb', .24, 10),
                    (.188, .040, .44, 'f0d0ff', .39, 10),
                    (.196, .025, .72, 'f0d0ff', .53, 8),
                    (.200, 0, 1, 'f0d0ff', .60, 1)]:
                row = []
                for j in range(n):
                    out = radial(tau*j/n)
                    p = add(mul(axis, h), mul(out, width))
                    row.append(m.point(p, mix(out, axis, slope), color(rgb), glow))
                m.strip(prev, row)
                prev = row
        return axis, .387, 11, paint

    shell(m, 145, core, [bud(v) for v in buds])


def pebble():
    m = Mesh('proj_pebble')

    def shape(v):
        x, y, z = v
        return (.282*x + .018*(1-y*y) + .019*y, .253*y*(1-.145*x) + .017*z, .272*z*(1-.115*x))

    def sample(t, a):
        # A single tilted mineral seam. The two sides share positions and
        # normals but use separate colours, so its edges stay crisp.
        band, h = t
        y = h + (.25*sin(a+.38) + .085*cos(2*a))*max(0, 1-abs(h-.08)*1.4)
        v = direction(a, y)
        x, _, z = v
        dx = (.282, -.253*.145*y, -.272*.115*z)
        dy = (.019-.036*y, .253*(1-.145*x), 0)
        dz = (0, .017, .272*(1-.115*x))
        n = add(mul(cross(dy, dz), x), mul(cross(dz, dx), y), mul(cross(dx, dy), z))
        rgb = ramp(y, (-.85, '7d6a68'), (-.1, 'a8927f'), (.88, 'cbb79c'))
        return shape(v), n, color('e3ceb0') if band else rgb

    for band, rows in [(False, [(1, 1), (.93, 8), (.78, 13), (.58, 18), (.39, 20), (.16, 22)]),
                       (True, [(.16, 22), (.025, 22)]),
                       (False, [(.025, 22), (-.23, 20), (-.46, 18), (-.68, 15), (-.85, 11), (-.96, 6), (-1, 1)])]:
        m.rings([((band, h), n) for h, n in rows], sample)


def mound():
    m = Mesh('mound')
    # Lay out round concentric rings on a hemisphere at each clod. The rise
    # and its derivative both vanish at the join with the earth beneath it.
    clods = [(direction(i*tau/5+.4+.08*sin(3*i), y), width, rise)
             for i, (y, width, rise) in enumerate((
                 (.593, .446, .034), (.686, .463, .036), (.574, .422, .034),
                 (.68, .49, .038), (.584, .422, .039)))]

    def cap(v):
        dist, axis, width, rise = min((2*(1-dot(v, axis))/width**2, axis, width, rise)
                                      for axis, width, rise in clods)
        k = max(0, min(1, 1-dist))
        radius = 1 + rise/.31*k*k
        normal = add(v, mul(add(axis, mul(v, -dot(axis, v))), -4*k*rise/(.31*width**2*radius)))
        base = (.328*v[0], .30*v[1]**1.31, .328*v[2])
        value = .82+.18*min(1, 1.3*k)-.225*exp(-((dist-.835)/.33)**2)
        return mul(base, radius), (normal[0], (.328/(.393*v[1]**.31))*normal[1], normal[2]), (value, .96*value, .91*value)

    points = [UP]
    for axis, width, _ in clods:
        points.append(axis)
        east, _, north = frame(axis)
        for t, count in ((.43, 9), (.88, 12)):
            for i in range(count):
                h = 1-(t*width)**2/2
                a = i*tau/count
                lateral = add(mul(east, cos(a)), mul(north, sin(a)))
                points.append(add(mul(axis, h), mul(lateral, sqrt(1-h*h))))
    for i in range(184):
        v = direction(i*2.399963229728653, .26+.737*i/184)
        if all(dot(v, axis) < 1-(width+.065)**2/2 for axis, width, _ in clods):
            points.append(v)
    inner = len(points)
    points.extend(direction(i*tau/28, .192) for i in range(28))
    ids = [m.point(*cap(v)) for v in points]
    for a, b, c in ConvexHull(points).simplices:
        if min(a, b, c) < inner:
            m.tri(ids[a], ids[b], ids[c])
    prev = ids[inner:]
    skirt = []
    for j in range(28):
        a = j*tau/28
        fold = .56*sin(5*a+.2)+.34*cos(8*a)+.10*sin(3*a)
        p = mul(direction(a), min(.4, .384+.025*fold))
        skirt.append(m.point(p, mix(UP, direction(a), .24), (.72, .69, .65)))
    m.strip(prev, skirt)
    m.strip(skirt, [m.point((0, 0, 0), (0, -1, 0), (.60, .58, .54))])

    for a in (.74, 3.24):
        v = direction(a)
        m.bead(add(mul(v, .32), mul(UP, .043)), (cross(UP, v), UP, v),
               (.041, .034, .036), [5, 5], lambda q, p: ((.94, .89, .83), 0), 0)


def validate(name, mesh):
    """Check the same position grid the kit packer writes. No cut seams in the ink."""
    from collections import Counter
    limits = {'proj_bubble': 900, 'proj_snowball': 800, 'proj_spore': 900, 'proj_pebble': 350, 'mound': 450}
    assert len(mesh['faces']) <= limits[name]
    vertices = mesh['vertices']
    pos = [tuple(round(c*16384)/16384 for c in v[:3]) for v in vertices]
    edges = Counter()
    for face in mesh['faces']:
        assert len({vertices[i][-1] for i in face}) == 1
        if vertices[face[0]][-1]:
            a, b, c = (pos[i] for i in face)
            edges.update(((a, b), (b, c), (c, a)))
    assert all(a != b and n == 1 and edges[b, a] == 1 for (a, b), n in edges.items())
    # The support of the silhouette in every direction is bounded by the
    # inscribed and circumscribed spheres. Include both extremes of the wobble.
    radii = {'proj_bubble': .228, 'proj_snowball': .178, 'proj_spore': .167}
    if name in radii:
        radius = radii[name]
        shrink = .965 if name == 'proj_bubble' else 1
        assert min(-ConvexHull(pos).equations[:, 3])*shrink >= radius
        assert max(hypot(*v) for v in pos)/shrink <= 1.2*radius
    elif name == 'mound':
        assert min(v[1] for v in pos) == 0 and abs(max(v[1] for v in pos)-.3) < .0001
        assert abs(max(hypot(x, z) for x, _, z in pos)-.4) < .0001


if __name__ == '__main__':
    for build in (bubble, snowball, spore, pebble, mound):
        build()
    for name, mesh in PARTS.items():
        validate(name, mesh)
        print(name, len(mesh['faces']), 'triangles', flush=True)
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp)/'parts.json'
        path.write_text(json.dumps(PARTS))
        subprocess.run(['node', HERE/'pack.mjs', path, path.with_suffix('.glb')], cwd=ROOT, check=True)
