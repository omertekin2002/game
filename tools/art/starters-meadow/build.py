"""Starseed Isle meadow starters. Model space is metres, +Y up and +Z forward."""
from functools import cache
import json
from math import cos, sin, pi, tau
from pathlib import Path
import subprocess
import tempfile

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
WORK = Path.home() / 'starseed-art/work/starters-meadow'
parts = {}
INK = '3a2a20'


@cache
def rgb(h):
    c = np.array(list(bytes.fromhex(h))) / 255
    return np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def mix(a, b, t):
    return rgb(a) * (1-t) + rgb(b) * t


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def round_profile(rows, split, dimensions=2):
    """Insert smooth Hermite midpoints along a meridian, keeping the paint stops."""
    points = np.array([r[:dimensions] for r in rows])
    colors = [rgb(r[dimensions]) for r in rows]
    out = []
    for i, p in enumerate(points):
        out.append((*p, colors[i]))
        if i in split:
            q = points[i+1]
            tangent0 = (q-points[i-1])/2
            tangent1 = (points[i+2]-p)/2 if i+2 < len(rows) else 0
            out.append((*(.5*(p+q)+.125*(tangent0-tangent1)), .5*(colors[i]+colors[i+1])))
    return out


class Skin:
    """Project paint to the actual triangles, including at the edge of a facet."""
    def __init__(self, points, triangles, normals):
        self.xyz = points[triangles]
        self.norm = normals[triangles]

    def projector(self, origin=(0, 0, 0), u=(1, 0, 0), v=(0, 1, 0)):
        local = (self.xyz - origin) @ np.stack([u, v, np.cross(u, v)]).T
        a, b, c = local.transpose(1, 0, 2)
        mat = np.stack([b[:, :2]-a[:, :2], c[:, :2]-a[:, :2]], axis=2)
        keep = np.linalg.det(mat) > 1e-10
        inv = np.linalg.inv(mat[keep])
        base = a[keep, :2]
        dz = local[keep, :, 2]
        ids = np.flatnonzero(keep)

        def project(x, y, lift):
            bc = np.einsum('ijk,ik->ij', inv, (x, y) - base)
            abc = np.column_stack((1-bc.sum(axis=1), bc))
            valid = abc.min(axis=1) >= -1e-6
            assert valid.any(), (x, y)
            j = np.argmax(np.where(valid, (abc*dz).sum(axis=1), -np.inf))
            i = ids[j]
            return abc[j] @ self.xyz[i] + lift * unit(abc[j] @ self.norm[i])
        return project


class Mesh:
    def __init__(self, name):
        self.table = {}
        self.tris = []
        parts[name] = self

    def surface(self, rows, n, shape, color, glow=0, ink=1, reverse=False, normal=None):
        """Loft sections in order. Smooth through paint seams before splitting RGB."""
        points, coords, faces, spans = [], [], [], []
        for j, row in enumerate(rows):
            ring = []
            for k in range(n):
                a = k*tau/n
                p = np.asarray(shape(row, a), float)
                if k and np.linalg.norm(points[ring[0]]-p) < 1e-9:
                    ring.append(ring[0])
                else:
                    ring.append(len(points))
                    points.append(p)
                    coords.append((row, a))
            if j:
                for i in range(n):
                    q = last[i-1], last[i], ring[i], ring[i-1]
                    for f in [q[:3], (q[0], q[2], q[3])]:
                        if len(set(f)) == 3:
                            faces.append(f[::-1] if reverse else f)
                            spans.append(j-1)
            last = ring
        points, faces = np.array(points), np.array(faces)
        normals = np.zeros_like(points)
        for i in range(3):
            a, b, c = points[np.roll(faces, -i, axis=1)].transpose(1, 0, 2)
            cross = np.cross(b-a, c-a)
            angle = np.arctan2(np.linalg.norm(cross, axis=1), ((b-a)*(c-a)).sum(axis=1))
            np.add.at(normals, faces[:, i], unit(cross)*angle[:, None])
        normals = unit(normals)
        if normal:
            normals = unit(np.array([normal(*coord) for coord in coords]))
        for f, span in zip(faces, spans):
            for i in f:
                row, a = coords[i]
                col = color(row, a, span) if callable(color) else color
                g = glow(row, a) if callable(glow) else glow
                vertex = (*points[i], *normals[i], *(rgb(col) if isinstance(col, str) else col), g, ink)
                self.tris.append(self.table.setdefault(vertex, len(self.table)))
        return Skin(points, faces, normals)

    def lathe(self, rows, n, **kw):
        return self.surface(rows, n, lambda r, a: (r[1]*sin(a), r[0], r[1]*cos(a)),
                            lambda r, a, j: r[2], **kw)

    def stroke(self, skin, curve, color, lift=.008, steps=14):
        """Open ribbon with round tapered ends. Follow the skin at each step."""
        for i in range(steps+1):
            angle = i*pi/steps
            x, y, w = curve(-cos(angle))
            edge = []
            for side in [-1, 1]:
                yy = y+side*w*sin(angle)
                point = skin(x, yy, lift)
                normal = unit(point - skin(x, yy, 0))
                vertex = (*point, *normal, *rgb(color), 0, 0)
                edge.append(self.table.setdefault(vertex, len(self.table)))
            if i:
                if i != 1:
                    self.tris.extend((previous[0], edge[0], previous[1]))
                if i != steps:
                    self.tris.extend((previous[1], edge[0], edge[1]))
            previous = edge

    def oval(self, skin, x, y, w, h, color, lift, n=14, rings=1, glow=0, bend=0):
        def pos(r, a):
            dx, dy = r*cos(a), r*sin(a)
            return skin(x+w*dx, y+h*(dy+bend*dx*dx), lift(r) if callable(lift) else lift)
        self.surface(np.linspace(0, 1, rings+1), n, pos, color, glow, 0, True)


def face(m, skin, kind):
    # Centre, half separation, eye radii, blusher centre and width.
    y, dx, rx, ry, cx, cy, blush = {
        'slime': (.301, .14, .059, .078, .239, .218, .050),
        'bee': (.03, .08, .034, .046, .14, -.03, .0357),
        'mushroom': (.336, .085, .038, .051, .16, .27, .04)
    }[kind]
    jelly, angry = kind == 'slime', kind == 'mushroom'
    for s in [-1, 1]:
        x = s * dx
        def eye(r, a, span):
            return mix(INK, 'ae5531', max(0., -sin(a)*r)**3 * (.94 if jelly else .45))
        m.oval(skin, x, y, rx, ry, eye, lambda r: .0084-(.0009 if jelly else .0018)*r*r,
               n=20 if jelly else 16, rings=3 if jelly else 2)
        m.oval(skin, x+rx*.30, y+ry*.32, rx*.38, rx*.38, 'fffefa', .0099, 14, glow=.55)
        if not jelly:
            m.oval(skin, x-rx*.30, y-ry*.32, rx*.18, rx*.18, 'fff6de', .0099, 8, glow=.48)
        m.oval(skin, s*cx, cy, blush, blush*.58,
               lambda r, a, j: mix('ff9590', 'ffbd99' if jelly else 'ffb5ac', r**2),
               .0078 if jelly else .007, 14 if kind == 'bee' else 16, 1 if kind == 'bee' else 2, .15)
        if jelly:
            # Short peach reflections across each cheek.
            for d in [-.011, .009]:
                m.oval(skin, s*cx+d, cy+.002, .004, .008, 'ffe2ad', .0098, n=8, glow=.19)
        if angry:
            # Broad slanted brows with rounded ends.
            def brow(r, a):
                u, v = r*cos(a), r*sin(a)
                return skin(s*.088 + .048*u, .406 + s*.019*u + .013*v, .007)
            m.surface([0, 1], 18, brow, INK, ink=0, reverse=True)
    radius = .032 if angry else .022 if kind == 'bee' else .044
    base = .231 if angry else -.05 if kind == 'bee' else .242
    depth = .025 if angry else -.021 if kind == 'bee' else -.026
    m.stroke(skin, lambda t: (radius*t, base+depth*(1-t*t), .009 if kind != 'bee' else .006), INK, lift=.009 if jelly else .008)


def slime():
    m = Mesh('slime_body')
    # Five cushions grow out of the same continuous skirt as the gumdrop.
    rows = [
        (0, 0, 0, '609d36'),
        (.010, .27, .019, '5fae33'), (.019, .321, .030, '5fae33'),
        (.032, .351, .033, '62b531'), (.048, .367, .033, '62b531'),
        (.069, .379, .030, '6bbd34'), (.104, .393, .016, '72c938'),
        (.153, .405, .005, '72c938'),
        (.215, .410, 0, '8fd63f'), (.294, .402, 0, '93dc43'),
        (.382, .375, 0, '9fe54e'), (.46, .335, 0, 'afe95a'),
        (.527, .279, 0, 'b9ec68'), (.578, .21, 0, 'c8ec7a'),
        (.61, .118, 0, 'c8ec7a'), (.62, 0, 0, 'abda58')]
    def cushion(row, a):
        y, r, lobe, _ = row
        # Ease the valleys. Keep the base tangent to the floor under each lobe.
        r -= lobe*cos(5*a)
        return (r*sin(a), y + lobe*.33*(1+cos(5*a)), .94*r*cos(a))
    rows = round_profile(rows, range(8, 15), 3)
    skin = m.surface(rows, 50, cushion, lambda r, a, j: r[3], .19).projector()
    f = Mesh('slime_face')
    face(f, skin, 'slime')
    # Curve the bean along a latitude, tapering at its lower end.
    def shine(r, a):
        u, v = r*cos(a), r*sin(a)
        return skin(-.164 + .090*u - .013*v, .475 + .049*u + .036*v*(1+.22*u) - .019*u*u, .00865)
    f.surface([0, .34, .68, 1], 20, shine, lambda r, a, j: mix('ffffed', 'eeffbf', r*r),
              glow=.4, ink=0, reverse=True)
    stem = [(0, .61, 0), (0, .614, .022), (-.007, .658, .017),
            (.004, .692, .015), (.015, .707, 0)]
    m.surface(stem, 6, lambda r, a: (r[0]+r[2]*sin(a), r[1], r[2]*cos(a)),
              lambda r, a, j: mix('51892e', '96ca3c', (r[1]-.61)*8))
    for s in [-1, 1]:
        def leaf(row, a):
            t, w, h = row
            return (.003+s*t*(.208 if s==1 else .157),
                    .682 + t*(.123 if s==1 else .072) + .022*sin(pi*t)
                    + h*(cos(a)+.45*sin(a)**2) - .033*sin(a)*w/.08,
                    -.021*s*t + w*sin(a)*s)
        m.surface([(0, 0, 0), (.18, .044, .019), (.39, .070, .033), (.52, .077, .037), (.60, .078, .038),
                   (.70, .072, .034), (.79, .058, .026), (.93, .029, .012), (1, 0, 0)], 12, leaf,
                  lambda r, a, j: mix('418736', 'b9ed48', .12+.27*r[0]+.6*max(0, cos(a))), .1)


def bee():
    m = Mesh('bee_body')
    # Egg runs along Z. The colour of an interval is selected by the two
    # neighbouring rings, so even the underside has clean, continuous stripes.
    rows = [
        (-.317, 0), (-.3, .088), (-.267, .148), (-.22, .204),
        (-.167, .242), (-.13, .259), (-.087, .272), (-.019, .282), (.028, .281),
        (.071, .271), (.095, .259), (.114, .240), (.133, .209), (.16, .202),
        (.197, .18), (.238, .14), (.267, .09), (.282, 0)]
    def paint(r, a, j):
        if j in (2, 3, 7, 8, 9, 10, 11):
            return mix(INK, '633d27', max(0, sin(a))*.42)
        return mix('ffc93c', 'ffab29', max(0, -sin(a))*.55)
    skin = m.surface(rows, 44, lambda r, a: (r[1]*cos(a), r[1]*sin(a), r[0]), paint, .075)
    face(m, skin.projector(), 'bee')
    # A short ruff, scalloped along both cheeks, rolls back into the neck.
    def ruff(row, a):
        r, z, depth = row
        petal = .5 + .5*cos(10*a)
        radius = r + depth*petal
        return (radius*cos(a), radius*sin(a), z)
    m.surface([(.190, .175, 0), (.212, .167, .004), (.222, .146, .016),
               (.218, .11, .013)], 100, ruff,
              lambda r, a, j: mix('ffe1a3', 'fff5d6', .46+.4*cos(10*a)),
              .1, ink=0, reverse=True)
    # Round off the end of the doubled sting.
    m.surface([(-.488, 0), (-.48, .023), (-.445, .041), (-.348, .087),
               (-.293, .096), (-.28, 0)], 14,
              lambda r, a: (r[1]*cos(a), r[1]*sin(a), r[0]),
              lambda r, a, j: mix(INK, '774735', .5+.35*sin(a)))
    for s in [-1, 1]:
        m.surface([(.196, 0), (.197, .010), (.366, .010), (.367, 0)], 6,
                  lambda r, a: (s*(.08+(r[0]-.27)*.31)+r[1]*sin(a), r[0], .08+r[1]*cos(a)),
                  INK, ink=0)
        m.surface(range(10), 14, lambda i, a: (.11*s+.035*sin(pi*i/9)*sin(a),
                  .37-.035*cos(pi*i/9), .08+.035*sin(pi*i/9)*cos(a)), 'ffb020')
        # Each pair tucks under a different curve of the belly. Splay the
        # toes, with the front pair reaching forward and the last trailing.
        for x, y, z, side, reach in [(.082, -.231, .110, .025, .043),
                                     (.110, -.241, -.012, .034, .008),
                                     (.076, -.224, -.130, .013, -.045)]:
            axis = unit(np.array([-s*side, .046, -reach]))
            across = unit(np.cross(axis, [0, 0, 1]))
            front = np.cross(across, axis)
            def foot(i, a):
                t = cos(pi*i/7)
                w = .029*sin(pi*i/7)*(1+.12*t)
                center = np.array([s*(x+side*t), y-.046*t, z+reach*t])
                return center+w*(across*sin(a)+front*cos(a))
            m.surface(range(8), 11, foot,
                      lambda i, a, j: mix('5d3927', 'a36a3a', .36*(1+cos(pi*i/7))))
        wing = Mesh('bee_wingL' if s==1 else 'bee_wingR')
        for length, angle, sweep, width in [(.48, .333, -.155, .096), (.389, -.081, -.239, .066)]:
            # A lenticular cross-section with a central pale blue vein.
            def feather(row, a):
                t, w = row
                d = w*width*cos(a)
                return (s*(.06+length*t*cos(angle)-d*sin(angle)),
                        .2+length*t*sin(angle)+d*cos(angle),
                        -.04+sweep*t+.010*w*sin(a)*s)
            wing.surface([(0, 0), (.22, .30), (.49, .73), (.70, 1),
                          (.843, .94), (.935, .71), (.985, .38), (1, 0)], 8, feather,
                         lambda r, a, j: mix('eef6ff', '6196c9', max(0, 1-r[0]) * abs(sin(a))**8),
                         .21)


def mushroom():
    m = Mesh('mushroom_body')
    pear = [(.11, 0, 'cb986c'), (.115, .154, 'd9a981'), (.135, .215, 'efcda8'),
            (.17, .247, 'f6dcb8'), (.222, .267, 'f9e2bf'), (.28, .269, 'fbe4c1'),
            (.345, .257, 'f6dcb8'), (.42, .232, 'f3d4af'), (.48, .21, 'edc79c'),
            (.559, .189, 'cf9972'), (.611, 0, 'bd8969')]
    pear = round_profile(pear, [2, 3, 4])
    # A continuous slope along the pear keeps the toon ramp smooth over the cheeks.
    def stem_normal(r, a):
        y = r[0]
        if not r[1]:
            return (0, -1 if y < .3 else 1, 0)
        slope = np.interp(y, [.115, .135, .17, .222, .28, .345, .42, .48, .559, .598],
                          [-4, -1.44, -.70, -.30, -.12, .07, .175, .21, .26, 1.42])
        return (sin(a), slope, cos(a))
    face(m, m.lathe(pear, 36, normal=stem_normal).projector(), 'mushroom')
    for s in [-1, 1]:
        boot = Mesh('mushroom_legL' if s==1 else 'mushroom_legR')
        shoe = boot.surface([(0, 0, '66402e'), (.022, .067, '7e5036'),
                      (.034, .086, '8a5a3a'), (.048, .097, '8a5a3a'),
                      (.068, .101, '976141'), (.096, .095, '996441'), (.127, .077, '845337'),
                      (.148, 0, '73452e')], 18,
                     lambda r, a: (s*(.117+.071*r[1]*cos(a))+r[1]*sin(a), r[0],
                                   .063-.27*r[0]+1.41*r[1]*cos(a)), lambda r, a, j: r[2])
        shine = shoe.projector()
        boot.oval(shine, s*.117-.028, .086, .022, .009, 'c78851', .003, n=10)
    cap = Mesh('mushroom_cap')
    # Underneath: twelve radial folds between the warm throat and the tucked hem.
    brim = [(.546, 0, 'bd875e', 0), (.532, .187, 'c5946e', .005),
            (.518, .27, 'e0b98c', .011),
            (.499, .345, 'c67952', 0), (.495, .359, 'be433b', 0),
            (.501, .374, 'd54940', 0), (.519, .382, 'e2574c', 0),
            (.551, .381, 'e2574c', 0), (.607, .363, 'e2574c', 0),
            (.666, .32, 'e85c4d', 0), (.722, .25, 'ef6352', 0),
            (.768, .163, 'f36b58', 0), (.79, .084, 'f4725b', 0),
            (.798, 0, 'ef6854', 0)]
    def hood(row, a):
        y, r, _, fold = row
        # Lift the roll over the brows, including at the peak of a puff.
        lift = .058*max(0, cos(a))**2 * min(1, r/.31) * max(0, min(1, (.767-y)/.19))
        return (r*sin(a), y+lift-fold*cos(12*a), r*cos(a))
    # Balance radial segments at the rolled lip against the meridian
    # samples around the dome. Keep the twelve folds in phase.
    dome = round_profile([r[:3] for r in brim[6:]], [1, 2, 3, 4])
    brim = brim[:6] + [(*r, 0) for r in dome]
    cap_skin = cap.surface(brim, 48, hood,
                           lambda r, a, j: mix(r[2], 'ab6f58', r[3]*28*(1-cos(12*a))) if j < 5 else r[2])
    for a, th, radius in [(-.42, .81, .080), (.54, 1.02, .061), (1.36, .8, .085),
                          (2.31, 1.13, .064), (3.14, .61, .077),
                          (4.38, .97, .078), (.36, .34, .054)]:
        p = np.array([.382*sin(a)*sin(th), .52+.278*cos(th), .382*cos(a)*sin(th)])
        u = np.array([cos(a), 0, -sin(a)])
        v = unit(np.array([-.382*sin(a)*cos(th), .278*sin(th), -.382*cos(a)*cos(th)]))
        project = cap_skin.projector(p, u, v)
        cap.oval(project, 0, 0, radius, radius, lambda r, a, j: mix('fff2dc', 'ffe9d0', r*r),
                 lambda r: .003+.004*(1-r*r), 20, 2)


def build():
    slime()
    bee()
    mushroom()
    WORK.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=WORK) as path:
        data = {}
        for name, m in parts.items():
            print(name, len(m.tris)//3, flush=True)
            data[name] = [list(m.table), m.tris]
        source = Path(path)/'parts.json'
        source.write_text(json.dumps(data, allow_nan=False))
        subprocess.run(['node', Path(__file__).with_name('pack.mjs'), source], cwd=ROOT, check=True)


if __name__ == '__main__':
    build()
