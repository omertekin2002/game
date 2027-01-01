"""Nori's tack and the koi airship: every form is a grid of points from formulas, in metres, Y up, front +Z.
Run from the game root: python3 tools/art/sky-riders/build.py [--dry]"""
import json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np

TAU = 2 * np.pi
sin, cos, pi = np.sin, np.cos, np.pi
V = lambda *a: np.array(a, float)
unit = lambda a: np.asarray(a, float) / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
lerp = lambda a, b, t: a + (b - a) * t


def step(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lin(c):
    """'#rrggbb' to linear RGB"""
    c = c.lstrip('#')
    s = np.array([int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)


def spline(pts, n, closed=False):
    """n points of a Catmull-Rom curve through pts, evenly spaced along it"""
    P = np.asarray(pts, float)
    P = np.vstack([P[-1], P, P[0], P[1]]) if closed else np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for t in np.linspace(0, 1, 24, endpoint=False):
            out.append(b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))))
    out.append(P[-2])
    out = np.array(out)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))])
    q = np.linspace(0, s[-1], n + 1)[:-1] if closed else np.linspace(0, s[-1], n)
    return np.stack([np.interp(q, s, out[:, k]) for k in range(out.shape[1])], 1)


def basis(up, ref):
    """a frame (x, y, z) as rows whose y is `up` and whose z is as near `ref` as it can be"""
    y = unit(up); z = unit(ref - y * np.dot(ref, y)); x = np.cross(y, z)
    return np.stack([x, y, z])


class Mesh:
    """one mesh of the kit. A triangle has one flat colour, so a border is as crisp as its edge; `tint` may then shade by the point"""
    def __init__(self):
        self.p, self.n, self.c, self.g, self.i, self.t = [], [], [], [], [], []

    @property
    def tris(self): return len(self.t)

    def add(self, P, T, color, glow=0, ink=1, tint=None, normals=None, crease=None, solid=True):
        """P: points, T: triangles, color: one '#hex' or one per triangle; tint(P, N) -> (colour to go toward, how far);
        crease: triangle groups between which the shading breaks"""
        P = np.asarray(P, float); T = np.asarray(T, int); mid = P.mean(0)
        if solid and normals is None and np.einsum('ij,ij->', P[T[:, 0]] - mid, np.cross(P[T[:, 1]] - mid, P[T[:, 2]] - mid)) < 0: T = T[:, ::-1]   # the outside is outside
        F = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); area = np.linalg.norm(F, axis=1)
        keep = area > 1e-6; T, F = T[keep], F[keep]
        cols = [color] * len(T) if isinstance(color, str) else [c for c, k in zip(color, keep) if k]
        glows = [glow] * len(T) if np.isscalar(glow) or callable(glow) else [c for c, k in zip(glow, keep) if k]
        groups = [0] * len(T) if crease is None else [c for c, k in zip(crease, keep) if k]
        key = np.round(P * 4096).astype(int); ids = {}
        if normals is not None and np.einsum('ij,ij->', F, np.asarray(normals)[T[:, 0]]) < 0: T, F = T[:, ::-1], -F
        weld = [ids.setdefault(tuple(k), len(ids)) for k in key]
        if normals is None:
            acc = {}
            for f, t, gr in zip(unit(F), T, groups):
                for a in range(3):
                    u, w = P[t[(a + 1) % 3]] - P[t[a]], P[t[(a + 2) % 3]] - P[t[a]]
                    ang = np.arccos(np.clip(np.dot(u, w) / max(np.linalg.norm(u) * np.linalg.norm(w), 1e-12), -1, 1))
                    k = (weld[t[a]], gr); acc[k] = acc.get(k, 0) + f * ang
        seen = {}
        for t, col, gl, gr in zip(T, cols, glows, groups):
            tri = []
            for v in t:
                k = (weld[v], col, gl, gr)
                if k not in seen:
                    n = unit(acc[(weld[v], gr)]) if normals is None else unit(normals[v])
                    c = lin(col)
                    if tint is not None:
                        to, far = tint(P[v], n); c = lerp(c, lin(to) if isinstance(to, str) else to, far)
                    seen[k] = len(self.p)
                    self.p.append([round(float(x), 5) for x in P[v]]); self.n.append([round(float(x), 4) for x in n])
                    self.c.append([round(float(x), 4) for x in np.clip(c, 0, 1)]); self.g.append(round(float(gl(P[v]) if callable(gl) else gl), 3)); self.i.append(ink)
                tri.append(seen[k])
            if len(set(tri)) == 3: self.t.append(tri)
        return self


def grid(nu, nv, wrap=False, flip=False):
    """triangles of a sheet of nu+1 (or nu when wrapped) by nv+1 points, stored row by row of v"""
    w = nu if wrap else nu + 1; T = []
    for j in range(nv):
        for i in range(nu):
            a, b = j * w + i, j * w + (i + 1) % w if wrap else j * w + i + 1
            c, d = a + w, b + w
            T += [[a, b, d], [a, d, c]] if (i + j) % 2 else [[a, b, c], [b, d, c]]
    T = np.array(T)
    return T[:, ::-1] if flip else T


def cells(nu, nv, f):
    """a colour (or anything) per triangle from f(column, row)"""
    return [f(i, j) for j in range(nv) for i in range(nu) for _ in (0, 1)]


def rings(rows, flip=False, close=(True, True)):
    """a skin over closed rows of points; an end is closed by a fan to its middle"""
    R = np.asarray(rows, float); m, n = len(R), len(R[0])
    return R.reshape(-1, 3), grid(n, m - 1, True, flip)


def tube(path, radius, sides=8, ref=(0, 1, 0), flat=1, caps=(1, 1), closed=False, section=None, twist=0):
    """a skin along a path; radius: number or one per point; flat: thickness over width; caps: how round the ends are (0 open).
    Returns points, triangles, (sides, rows). Column 0 looks along ref"""
    P = np.asarray(path, float); n = len(P)
    r = np.broadcast_to(np.asarray(radius, float), (n,)).copy(); f = np.broadcast_to(np.asarray(flat, float), (n,)).copy()
    d = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0)) if closed else unit(np.gradient(P, axis=0))
    refs = np.broadcast_to(np.asarray(ref, float), (n, 3))
    if not closed:
        for end, k in ((0, caps[0]), (-1, caps[1])):
            if not k: continue
            q, dq, rq, fq, rf = P[end], d[end] * (-1 if end == 0 else 1), r[end], f[end], refs[end]
            add = [(q + dq * rq * fq * k * sin(a), rq * cos(a)) for a in (pi / 5, pi / 2.9, pi / 2)]
            if end == 0: add = add[::-1]
            A = np.array([a[0] for a in add]); B = np.maximum([a[1] for a in add], 1e-4)
            P = np.vstack([A, P] if end == 0 else [P, A]); r = np.concatenate([B, r] if end == 0 else [r, B])
            f = np.concatenate([[fq] * 3, f] if end == 0 else [f, [fq] * 3])
            d = np.vstack([[d[0]] * 3, d] if end == 0 else [d, [d[-1]] * 3]); refs = np.vstack([[rf] * 3, refs] if end == 0 else [refs, [rf] * 3])
    N = unit(refs - d * np.sum(refs * d, 1, keepdims=True)); B = np.cross(d, N)
    ang = np.arange(sides) / sides * TAU + twist
    rows = []
    for j in range(len(P)):
        pts = section(ang, j / (len(P) - 1)) if section else np.stack([cos(ang), sin(ang)], 1)
        rows.append(P[j] + r[j] * (pts[:, :1] * N[j] * f[j] + pts[:, 1:] * B[j]))
    if closed: rows.append(rows[0])
    p, t = rings(rows, flip=True)
    return p, t, (sides, len(rows) - 1)


def lathe(profile, seg, origin=(0, 0, 0), frame=None, sx=1, sz=1, a0=0):
    """a turned form: (radius, height) from the bottom up the outside; frame: rows x, y (its axis), z"""
    A = np.arange(seg) / seg * TAU + a0; M = np.eye(3) if frame is None else np.asarray(frame)
    rows = [np.stack([sin(A) * max(r, 1e-5) * sx, np.full(seg, float(h)), cos(A) * max(r, 1e-5) * sz], 1) @ M + np.asarray(origin, float) for r, h in profile]
    p, t = rings(rows)
    return p, t, (seg, len(rows) - 1)


def ball(center, radii, seg=12, rows=7, frame=None):
    R = np.broadcast_to(np.asarray(radii, float), (3,)); a = np.linspace(-pi / 2, pi / 2, rows + 1)
    return lathe([(cos(x), sin(x) * R[1]) for x in a], seg, center, frame, R[0], R[2])[:2]


def star(r, inner, height, frame, origin, round_=.16, back=0):
    """a plump five-pointed star with rounded tips, its middle raised along the frame's y; its top point along the frame's z"""
    out = []
    for k in range(5):
        a = k * TAU / 5
        out += [(a - round_, r * .93), (a, r), (a + round_, r * .93), (a + TAU / 10, inner)]
    A = np.array([o[0] for o in out]); R = np.array([o[1] for o in out]); n = len(A)
    ring = lambda k, h: np.stack([sin(A) * R * k, np.full(n, h), cos(A) * R * k], 1) @ frame + origin
    P = np.vstack([ring(1, back), ring(.95, height * .5), (V(0, height, 0) @ frame + origin)[None]])
    T = list(grid(n, 1, True)) + [[n + i, n + (i + 1) % n, 2 * n] for i in range(n)]
    return P, np.array(T)


# ------------------------------------------------------------------ Nori's back at rest (js/skyride/mantle.js SECTIONS)
SECTIONS = [[0, 1.25, -1.72, .48, 0], [.24, 1.224, -1.49, .457, .005], [.5, 1.147, -1.12, .393, .016], [.77, 1.054, -.89, .287, .036],
            [1, 1.003, -.79, .199, .061], [1.38, .945, -.72, .128, .086], [1.71, .86, -.69, .094, .1]]


def back(x, z):
    """height of her back"""
    x = abs(x); i = 0
    while i < len(SECTIONS) - 2 and x > SECTIONS[i + 1][0]: i += 1
    b, c = SECTIONS[i], SECTIONS[i + 1]; a = SECTIONS[i - 1] if i else c; d = SECTIONS[min(i + 2, len(SECTIONS) - 1)]; t = (x - b[0]) / (c[0] - b[0])
    nose, rear, thick, h = [b[j] + .5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j]))) for j in (1, 2, 3, 4)]
    v = np.clip((z - nose) / (rear - nose), 0, 1)
    return h + min(nose - rear, 1) * (sin(v * pi) * .052 - .16 * v ** 3) + 2 * np.sqrt(v * (1 - v)) * thick


def on(x, z, up=0):
    """a point `up` over her back"""
    return V(x, back(x, z), z) + rise(x, z) * up


def rise(x, z, e=.02):
    return unit(V(-(back(x + e, z) - back(x - e, z)) / 2 / e, 1, -(back(x, z + e) - back(x, z - e)) / 2 / e))


GOLD, GOLD_L, GOLD_D, HONEY = '#ffbf33', '#ffe28c', '#d38a26', '#fcae1e'
CORAL, AQUA, VIOLET = '#ff5747', '#2cc4b8', '#8a55e0'
NAVY = '#23365c'
WINE, RED, ROSE = '#7d2a3c', '#b03a48', '#d9606a'
STRAP, STITCH = '#8a3a44', '#f0c98a'


def crown():
    m = Mesh(); z0 = .672; up = unit(rise(0, z0) + V(0, .9, 0)); F = basis(up, V(0, 0, 1)); o = on(0, z0) - up * .02
    at = lambda P: np.asarray(P) @ F + o
    # five fat rounded points: the wall's height round the ring, a point in front, more columns where the wall dips
    n = 40; A = np.array([(k + u / 2) * TAU / 5 for k in range(5) for u in (0, .33, .64, .87, 1, 1.13, 1.36, 1.67)])
    w = np.abs(cos(A * 5 / 2)); w = np.sqrt(1 - (1 - w) ** 2) * .75 + w * .25
    top = .135 + .135 * w; flare = .035 * w
    def ring(r, h, f=1): return at(np.stack([sin(A) * (r + flare * f), np.broadcast_to(h, (n,)), cos(A) * (r + flare * f)], 1))
    rows = [ring(.17, .0, 0), ring(.226, .012, 0), ring(.236, .045, 0), ring(.218, .082, 0), ring(.196, .09, 0), ring(.206, top - .034), ring(.176, top), ring(.142, top - .042), ring(.15, .02, 0)]
    P, T = rings(rows)
    m.add(P, T, cells(n, 8, lambda i, j: GOLD if j < 4 else HONEY if j < 5 else GOLD if j < 6 else GOLD_L if j < 7 else '#c67f24'), glow=cells(n, 8, lambda i, j: .2 if j < 4 or j == 6 else .1), crease=cells(n, 8, lambda i, j: 0 if j < 4 else 1 if j < 7 else 2),
          tint=lambda p, q: (GOLD_D, .6 * step(.19, .09, np.dot(p - o, up)) * step(.0899, .09, np.dot(p - o, up)) if np.dot(q, up) < .6 and np.linalg.norm((p - o) - up * np.dot(p - o, up)) > .19 else 0))
    for k in range(5):
        a = k * TAU / 5; c = at(V(sin(a) * .212, .3, cos(a) * .212))
        m.add(*ball(c, .048, 8, 5, F), HONEY, glow=.14, tint=lambda p, q: (GOLD_L, .8 * step(.35, .95, q[1])))
    for a, col, big in ((0, CORAL, 1), (.94, AQUA, 1.15), (-.94, VIOLET, 1.15)):
        out = V(sin(a), .12, cos(a)); f = basis(out @ F, up); c = at(V(sin(a) * .206, .146, cos(a) * .206))
        P, T, _ = lathe([(r * big, h) for r, h in ((.07, -.01), (.054, .026), (.038, .05), (0, .062))], 10, c, f)
        m.add(P, T, cells(10, 3, lambda i, j: GOLD_D if j < 1 else col), glow=cells(10, 3, lambda i, j: 0 if j < 1 else .12), ink=0,
              tint=lambda p, q: ('#ffffff', .4 * step(.93, 1, np.dot(q, unit(V(.3, .8, .6))))))
    return m


HORN = (.655, .915)      # where a horn stands on her head


def bridle():
    m = Mesh()
    # the medallion lies on the forehead
    z0 = 1.085; up = unit(rise(0, z0) + V(0, .1, .08)); F = basis(up, V(0, 1, 0)); o = on(0, z0) + up * .05
    P, T, _ = lathe([(.148, -.012), (.162, .008), (.146, .034), (.131, .026), (0, .05)], 23, o, F)
    m.add(P, T, cells(23, 4, lambda i, j: GOLD if j < 3 else NAVY), glow=cells(23, 4, lambda i, j: .2 if j < 3 else 0))
    m.add(*star(.117, .06, .048, F, o + up * .033), GOLD, glow=.4, ink=0, tint=lambda p, q: (GOLD_L, step(.06, .09, np.dot(p - o, up))))
    # six round beads a side on a thin cord, resting on the skin from the horn's ring to the medallion
    for d in (1, -1):
        way = spline([(d * .155, 1.09), (d * .27, 1.045), (d * .42, .968), (HORN[0] * d - d * .10, HORN[1] + .016)], 200)
        L = np.array([on(x, z, .043) for x, z in way]); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]); n = 6
        at = lambda q: np.stack([np.interp(np.asarray(q) * s[-1], s, c) for c in (*L.T, *way.T)], -1)
        c = at(np.linspace(0, 1, 8)); m.add(*tube(c[:, :3], .013, 3, [rise(*q) for q in c[:, 3:]], caps=(0, 0))[:2], GOLD_D, ink=0)
        for k in range(n):
            q = (k + .5) / n; c = at(q); e = at(q + .02)[:3] - at(q - .02)[:3]; N = rise(*c[3:]); big = .043; gap = s[-1] / n * .455
            m.add(*lathe([(big * r, gap * h) for r, h in ((0, -1), (.76, -.72), (1, 0), (.76, .72), (0, 1))], 8, on(*c[3:], big * 1.02), basis(e, N), 1, .8)[:2], GOLD, glow=.18, tint=lambda p, v: (GOLD_L, .55 * step(.5, 1, v[1])) if v[1] > .4 else (GOLD_D, .6 * step(.1, -.7, v[1])))
    return m


def fins():
    m = Mesh()
    for d in (1, -1):
        # a soft horn: it rises out of its ring, narrows, and curls outward like a ram's, its round tip clear of the skin
        x, z = HORN; up = unit(V(-.06, 1, .02)); out = V(.965, 0, -.26); out = unit(out - up * np.dot(out, up)); fore = unit(np.cross(out, up)); fore = fore * np.sign(fore[2])
        n = 13; s = np.linspace(0, 1, n); turn = 3.95 * s ** 1.3; pace = lerp(.066, .032, s); way = [on(x, z, -.02)]
        for k in range(1, n): way.append(way[-1] + (up * cos(turn[k]) + out * sin(turn[k])) * pace[k] + fore * .017 * step(.3, .8, s[k]))
        way = np.array(way); r = np.interp(s, [0, .2, .5, .8, 1], [.098, .096, .078, .055, .042]); front = np.array([unit(fore * .9 + up * .35 + out * .1)] * n)
        def fold(ang, t):
            k = 1 - .38 * np.exp(-(np.minimum(ang, TAU - ang) / .45) ** 2) * step(0, .15, t) * step(.86, .66, t)
            return np.stack([cos(ang) * k, sin(ang)], 1)
        P, T, (a, b) = tube(way, r, 9, front, flat=.92, caps=(0, 1), section=fold)
        P = P * V(d, 1, 1); T = T if d > 0 else T[:, ::-1]
        col = cells(a, b, lambda i, j: TIP if j >= 9 else '#6be3cb' if i in (0, 8) else '#295293')
        m.add(P, T, col, glow=[.2 if c == '#6be3cb' else .1 if c == TIP else 0 for c in col], tint=lambda p, n: ('#1b3a75', .5 * step(.36, .22, p[1])))
        ring = basis(up, V(0, 0, 1)); q = np.arange(14) / 14 * TAU; c = on(x, z, .035)
        m.add(*tube((np.stack([sin(q) * .112, q * 0, cos(q) * .107], 1) @ ring + c) * V(d, 1, 1), .03, 5, ring[1] * V(d, 1, 1), closed=True)[:2], GOLD, glow=.18, tint=lambda p, n: (GOLD_D, .7 * step(.3, -.6, n[1])))
    return m


TIP = '#1fa39a'
SEAT = V(0, 0, -.236)
def rim(a, k=1):
    """the saddle's outline: a soft square"""
    e = 2 / 2.5; s, c = sin(a), cos(a)
    return np.sign(s) * np.abs(s) ** e * .70 * k, SEAT[2] + np.sign(c) * np.abs(c) ** e * .645 * k


def saddle():
    m = Mesh(); n = 40; A = np.array([(k + u) * TAU / 8 for k in range(8) for u in (-.035, .035, .27, .5, .73)])
    # one quilted pad: a wine hem, a ring of puffs, a plump seat
    def pad(k, a):
        x, z = rim(a, k); puff = np.abs(sin(a * 4)) ** .5
        if k >= .97: h = .012
        elif k > .6:
            t = (k - .6) / .37; h = .03 + .095 * (sin(pi * np.clip(t, 0, 1)) ** .6) * (.25 + .75 * puff)
        else: h = .045 + .125 * np.sqrt(max(0, 1 - (k / .62) ** 2))
        dip = back(x, z); mid = back(0, z)
        return on(x, z, h) if k > .6 else V(x, lerp(mid - .02, dip, (k / .6) ** 2) + h, z)
    K = [.965, .87, .72, .60, .575, .38, 0]
    rows = [[pad(k, a) for a in A] for k in K]
    P, T = rings(rows)
    paint = lambda i, j: WINE if j == 3 or (i % 5 == 0 and j < 3) else RED if j < 3 else ROSE
    m.add(P, T, cells(n, len(K) - 1, paint), ink=0, tint=lambda p, q: (WINE, 0))
    # rolled piping, all the way round
    A = np.arange(36) / 36 * TAU; ring = np.array([on(*rim(a, 1.0), .016) for a in A]); refs = np.array([rise(*rim(a, 1.0)) for a in A])
    m.add(*tube(ring, .045, 5, refs, closed=True)[:2], GOLD, glow=.15, tint=lambda p, q: (GOLD_D, .75 * step(.35, -.5, q[1])))
    # the back rest, a bolster bent round behind the rider
    b = np.linspace(-1.25, 1.25, 10); way = np.array([V(sin(t) * .43, .63 - .17 * step(.15, 1.5, abs(t)), -.17 - cos(t) * .42) for t in b])
    r = lerp(.12, .07, step(.3, 1.4, np.abs(b)))
    m.add(*tube(way, r, 9, (0, 1, 0), flat=1.2, caps=(1, 1))[:2], RED, tint=lambda p, q: (WINE, .6 * step(.62, .47, p[1])))
    # the star is sewn on: it bends with the bolster
    P, T = star(.122, .063, .035, np.eye(3), V(0, 0, 0)); yc = .622
    P = np.array([V(sin(-x / .52) * (.42 + k), yc + z, -.17 - cos(x / .52) * (.42 + k)) for x, h, z in P for k in [.118 * np.sqrt(1 - min(.93, abs(z) / .1416) ** 2) + h + .004]])
    m.add(P, T, GOLD, glow=.25, ink=0, tint=lambda p, q: (GOLD_L, .7 * step(.05, 0, np.hypot(p[0], p[1] - yc))))
    # a round padded handhold in front
    q = np.linspace(-1, 1, 13); way = np.array([V(sin(t * 1.45) * .27, .47 + .235 * cos(t * 1.45) ** .8 if abs(t) < 1 else .46, .165 + .1 * cos(t * 1.45)) for t in q])
    r = np.where(np.abs(q) < .5, .056, .036); P, T, (a, b2) = tube(way, r, 7, (0, 0, 1), caps=(0, 0))
    m.add(P, T, cells(a, b2, lambda i, j: STRAP if 3 <= j < 9 else GOLD), tint=lambda p, n: (GOLD_D if p[1] < .6 else WINE, .5 * step(.2, -.8, n[1])))
    for d in (1, -1):
        # a strap: a flat band with two stitched edges, from under the seat through its ring into the bag
        way = np.array([on(d * x, zz, h) for x, zz, h in ((.59, -.285, .03), (.68, -.315, .042), (.76, -.345, .052), (.84, -.375, .036), (.94, -.41, .022))])
        refs = np.array([rise(p[0], p[2]) for p in way])
        P, T, (a, b2) = tube(way, .078, 6, refs, flat=.3, caps=(0, 0), section=lambda g, t: np.stack([np.sign(cos(g)) * np.abs(cos(g)) ** .5, np.sign(sin(g)) * np.abs(sin(g)) ** .62], 1), twist=pi / 6)
        m.add(P, T, STRAP, tint=lambda p, n: (WINE, .6 * step(.2, -.4, n[1])))
        side = unit(np.cross(way[-1] - way[0], rise(way[2][0], way[2][2]))); ts = np.linspace(0, 1, len(way))
        for s in (1, -1):
            for i in range(6):
                c0 = [np.array([np.interp((i + .35 + u) / 7, ts, way[:, k]) for k in range(3)]) for u in (0, .5)]
                c0 = [c + side * s * .054 + rise(c[0], c[2]) * .0245 for c in c0]; w = side * .0055
                m.add([c0[0] - w, c0[0] + w, c0[1] + w, c0[1] - w], [[0, 1, 2], [0, 2, 3]] if d > 0 else [[0, 2, 1], [0, 3, 2]], STITCH, ink=0, normals=[rise(way[2][0], way[2][2])] * 4)
        g = np.arange(12) / 12 * TAU; c = way[2]; N = rise(c[0], c[2]); along = unit(way[3] - way[1]); f = basis(unit(N * .55 + along * -.85), side)
        m.add(*tube(np.stack([sin(g) * .082, g * 0, cos(g) * .112], 1) @ f + c + N * .012, .026, 5, f[1], closed=True)[:2], GOLD, glow=.18, tint=lambda p, n: (GOLD_D, .7 * step(.3, -.6, n[1])))
        # the teal saddlebag the strap holds: a flat round-cornered pouch, its flap buttoned down on the outer side
        x, zz = d * .965, -.42; N = rise(x, zz); f = basis(N, along); c = on(x, zz, 0)
        A = np.arange(16) / 16 * TAU; sq = lambda v: np.sign(v) * np.abs(v) ** .68
        row = lambda k, h, q=A: np.stack([sq(sin(q)) * .135 * k, np.full(len(q), float(h)), sq(cos(q)) * .108 * k], 1) @ f + c
        P, T = rings([row(.9, -.04), row(1, .025), row(.9, .066), row(.5, .088), row(.001, .092)]); m.add(P, T, cells(16, 4, lambda i, j: '#2a918f' if j < 1 else '#38b3ad'))
        q = np.linspace(pi / 2, 3 * pi / 2, 9); u = sin(q)
        lip = np.stack([u * .128, .106 - .045 * np.abs(u) ** 3, .055 * (1 - u * u) ** .8 - .005], 1) @ f + c
        m.add(np.vstack([row(1.05, .025, q), row(.94, .082, q), lip]), grid(8, 2), '#1b7a7a', ink=0, tint=lambda p, v: ('#2a9a96', .6 * step(.6, 1, np.dot(v, N))))
        B = f[2] * .03 + N * .1; m.add(*lathe([(.03, -.004), (.024, .014), (0, .02)], 9, c + B, f)[:2], GOLD, glow=.2, ink=0)
    return m


# ------------------------------------------------------------------ the koi
CREAM, LILAC = '#fff3e0', '#e2cfd8'
ORANGE, DEEP = '#f5803a', '#e0523c'
BELT, GILT, INKY = '#b62635', '#ffb83b', '#21213d'
FORE, AFT = 4.62, -5.0            # the two belts
HULL_T = V([-9.75, -9.62, -9.2, -8.5, -7.5, -6.25, -5, -3.6, -2.1, -.4, 1.3, 3, 4.62, 6, 7.2, 8.15, 8.85, 9.3, 9.55], ).ravel()
HULL_R = V([0, .52, .98, 1.5, 2.2, 2.98, 3.62, 4.13, 4.48, 4.68, 4.75, 4.64, 4.33, 3.83, 3.14, 2.36, 1.53, .82, 0]).ravel()


def radius(z):
    """a smooth plump profile (a monotone cubic through the stations, round at both ends)"""
    z = np.clip(z, HULL_T[0], HULL_T[-1]); x, y = HULL_T, HULL_R ** 2; h = np.diff(x); d = np.diff(y) / h
    k = np.concatenate([[d[0]], (d[:-1] + d[1:]) / 2, [d[-1]]]); i = np.clip(np.searchsorted(x, z) - 1, 0, len(h) - 1); t = (z - x[i]) / h[i]
    v = y[i] * (1 + 2 * t) * (1 - t) ** 2 + h[i] * k[i] * t * (1 - t) ** 2 + y[i + 1] * t * t * (3 - 2 * t) + h[i] * k[i + 1] * t * t * (t - 1)
    return np.sqrt(np.maximum(v, 0))


keel = lambda z: .55 * step(-3.5, -9.75, z)      # the tail end lifts a little
GORES = 10


def skin(z, a, out=0):
    """a point of the envelope: a from the top round over +x"""
    r = radius(z); r = r * (1 - .012 * (1 - np.abs(sin(a * GORES / 2)) ** .7) * step(0, 2, r)) + out
    return np.stack(np.broadcast_arrays(sin(a) * r, cos(a) * r + keel(z), z), -1)


def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return lerp(b, a, h) - k * h * (1 - h)


def hood(z, a):
    """above 0 on the coral of the head: over the cheeks, clear of the round muzzle"""
    x, y, _ = np.moveaxis(skin(z, a), -1, 0); s = np.where(z > 5, np.hypot(x, y + .2) - 2.05, 9)
    return smin(s, y + 2.35 + .30 * cos((z - 5.2) * 1.4), 2.7)


def cape(z, a):
    """the orange of the back"""
    x, y, _ = np.moveaxis(skin(z, a), -1, 0)
    return smin(y + 1.75 + .6 * sin(z * 1.28 + .5 * np.sign(x)), z + 1.55 - .45 * cos(a * 3 + .6), 1.3)


def stern(z, a):
    """the coral before the tail"""
    x, y, _ = np.moveaxis(skin(z, a), -1, 0)
    return smin(smin(y + 1.25 + .42 * sin(z * 1.7 - 1), -3.25 - z + .38 * cos(a * 4), 1.0), z + 7.55 + .42 * cos(a * 3 + 1.5), 1.0)


def koi_skin():
    """the envelope, cut exactly along the borders of its patches: points, triangles, colours"""
    n = GORES * 4; Z = np.array([-9.75, -9.5, -8.85, -7.9, -6.9, -5.9, AFT, -3.9, -2.7, -1.4, .1, 1.6, 3.1, FORE, 5.8, 6.9, 7.8, 8.5, 9.05, 9.4, 9.55])
    A = np.linspace(pi, 3 * pi, n + 1)      # (the seam is under the belly, where no border is)
    Q = [[z, a] for z in Z for a in A]
    T, w, few = [], n + 1, {0, 1, 2, len(Z) - 2, len(Z) - 1}      # (half the columns at the two ends, where it is narrow)
    for j in range(len(Z) - 1):
        lo, hi = j * w, j * w + w
        if j not in few and j + 1 not in few: T += [list(t + lo) for t in grid(n, 1)]; continue
        for i in range(0, n, 2):
            a, b = lo + i, hi + i
            if j in few and j + 1 in few: T += [[a, a + 2, b + 2], [a, b + 2, b]]
            elif j in few: T += [[a, a + 2, b + 1], [a, b + 1, b], [a + 2, b + 2, b + 1]]
            else: T += [[a, a + 1, b], [a + 1, b + 2, b], [a + 1, a + 2, b + 2]]
    Q = [np.array(q, float) for q in Q]
    fields = [hood, cape, stern]; lo_hi = [(FORE, 99), (-99, FORE), (-99, 99)]
    for f, (lo, hi) in zip(fields, lo_hi):
        val = lambda q: float(f(np.float64(q[0]), np.float64(q[1])))
        Q, T = refine(val, Q, T, lo, hi); F = [val(q) for q in Q]
        # a point close to the border goes onto it, so no sliver is left
        moved = {}
        for t in T:
            zc = np.mean([Q[v][0] for v in t])
            if not lo < zc < hi: continue
            for u, v in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
                for a, b in ((u, v), (v, u)):
                    if F[a] * F[b] < 0 and a not in moved:
                        k = F[a] / (F[a] - F[b])
                        if k < .22 and abs(Q[a][0] - FORE) > 1e-6 and abs(Q[a][1] - A[0]) > 1e-6 and abs(Q[a][1] - A[-1]) > 1e-6: moved[a] = root(val, Q[a], Q[b])
        for a, q in moved.items(): Q[a] = q; F[a] = 0.0
        out, mid = [], {}
        def cross(u, v):
            k = (min(u, v), max(u, v))
            if k not in mid: mid[k] = len(Q); Q.append(root(val, Q[u], Q[v])); F.append(0.0)
            return mid[k]
        for t in T:
            zc = np.mean([Q[v][0] for v in t]); s = [np.sign(F[v]) if abs(F[v]) > 1e-9 else 0 for v in t]
            if not (lo < zc < hi) or min(s) * max(s) >= 0: out.append(t); continue
            while not (s[0] != 0 and s[0] != s[1] and s[0] != s[2] and (s[1] != 0 or s[2] != 0)): t = t[1:] + t[:1]; s = s[1:] + s[:1]
            a, b, c = t
            p = cross(a, b) if s[1] else b; q = cross(a, c) if s[2] else c
            out.append([a, p, q])
            if s[1] and s[2]: out += [[p, b, c], [p, c, q]]
            elif s[1]: out.append([p, b, c])
            else: out.append([b, c, q])
        T = bend(val, Q, F, out)
    way = np.sign(sum(turn(Q, t) for t in T)); folded = sum(turn(Q, t) * way < -1e-9 for t in T)
    if folded: print('folded triangles in the envelope:', folded)
    Q = np.array(Q); C = []
    for t in T:
        # a triangle lies on one side of every border: its corner farthest from the border tells which
        side = lambda f: max((float(f(Q[v][0], Q[v][1])) for v in t), key=abs) > 0
        if Q[t][:, 0].mean() > FORE: C.append(DEEP if side(hood) else CREAM)
        else: C.append(ORANGE if side(cape) else DEEP if side(stern) else CREAM)
    return Q, T, C


def refine(f, Q, T, lo, hi, tol=.075):
    """smaller triangles wherever the border bends more than a straight cut could follow"""
    Q = list(Q)
    for _ in range(3):
        F = [f(q) for q in Q]; mark = {}
        for t in T:
            if not lo < np.mean([Q[v][0] for v in t]) < hi: continue
            size = V(1, radius(np.mean([Q[v][0] for v in t]))); bad = False; hits = []
            for u, v in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
                q = [np.sign(f(lerp(Q[u], Q[v], k))) for k in (.001, .2, .4, .6, .8, .999)]; turns = sum(a != b for a, b in zip(q, q[1:]))
                bad |= turns > 1
                if turns == 1: hits.append(root(f, Q[u], Q[v]))
            if len(hits) == 2 and not bad:
                a, b = hits; m = (a + b) / 2; g = V(-(b - a)[1] * size[1], (b - a)[0]) / size; w = np.linalg.norm(g * size)
                if w > .25:
                    g = g / w * tol * (w / .5); bad = f(m - g) * f(m + g) > 0
            if bad:
                e = max(((t[0], t[1]), (t[1], t[2]), (t[2], t[0])), key=lambda e: np.linalg.norm((Q[e[0]] - Q[e[1]]) * size)); mark[(min(e), max(e))] = None
        if not mark: break
        for k in mark: mark[k] = len(Q); Q.append((Q[k[0]] + Q[k[1]]) / 2)
        out = []
        for t in T:
            t = list(t); e = [mark.get((min(a, b), max(a, b))) for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))]; k = sum(x is not None for x in e)
            if k == 0: out.append(t); continue
            if k == 3: out += [[t[0], e[0], e[2]], [e[0], t[1], e[1]], [e[2], e[1], t[2]], e]; continue
            while not (e[0] is not None and (k == 1 or e[1] is not None)): t = t[1:] + t[:1]; e = e[1:] + e[:1]
            out += [[t[0], e[0], t[2]], [e[0], t[1], t[2]]] if k == 1 else [[t[0], e[0], t[2]], [e[0], t[1], e[1]], [e[0], e[1], t[2]]]
        T = out
    return Q, T


def turn(Q, t):
    a, b, c = Q[t[0]], Q[t[1]], Q[t[2]]
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


def bend(f, Q, F, T, tol=.03):
    """the straight pieces of a border get a middle point on the curve where they need one"""
    for _ in range(2):
        edges = {}
        for i, t in enumerate(T):
            for u, v in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
                if abs(F[u]) < 1e-5 and abs(F[v]) < 1e-5: edges.setdefault((min(u, v), max(u, v)), []).append(i)
        out, done = {}, set()
        for (u, v), own in edges.items():
            if len(own) != 2 or done & set(own): continue
            far = [next(w for w in T[i] if w not in (u, v)) for i in own]
            if F[far[0]] * F[far[1]] >= 0: continue
            size = V(1, radius((Q[u][0] + Q[v][0]) / 2)); m = (Q[u] + Q[v]) / 2; e = (Q[v] - Q[u]) * size; long = np.linalg.norm(e); g = V(-e[1], e[0]) / long * .3 * long / size
            if f(m - g) * f(m + g) > 0: continue
            w = root(f, m - g, m + g)
            if np.linalg.norm((w - m) * size) < tol: continue
            k = len(Q); Q.append(w); F.append(0.0)
            new = {i: [[k if x == v else x for x in T[i]], [k if x == u else x for x in T[i]]] for i in own}
            if any(turn(Q, t) * turn(Q, T[i]) <= 0 for i in own for t in new[i]): Q.pop(); F.pop(); continue   # (it would fold over)
            done |= set(own); out.update(new)
        if not out: break
        T = [n for i, t in enumerate(T) for n in out.get(i, [t])]
    return T


def root(f, a, b):
    fa = f(a)
    for _ in range(26):
        m = (a + b) / 2; fm = f(m)
        if fa * fm <= 0: b = m
        else: a, fa = m, fm
    return (a + b) / 2


def outward(z, a, e=.01):
    """the envelope's normal, almost without its gores"""
    r = radius(np.clip(z, -9.7, 9.5)); dr = (radius(np.clip(z + e, -9.75, 9.55)) - radius(np.clip(z - e, -9.75, 9.55))) / 2 / e
    g = .03 * cos(a * GORES / 2) * np.sign(sin(a * GORES / 2)) * step(.4, 2.6, r)
    return unit(np.stack(np.broadcast_arrays(sin(a - g), cos(a - g), -np.clip(dr, -30, 30)), -1))


def color_at(z, a):
    z, a = np.float64(z), np.float64(a)
    if z > FORE: return DEEP if hood(z, a) > 0 else CREAM
    return ORANGE if cape(z, a) > 0 else DEEP if stern(z, a) > 0 else CREAM


def face_on(x, y):
    """the station z and angle where the front of the envelope is at (x, y)"""
    a = np.arctan2(x, y) % TAU; lo, hi = 2.0, 9.55
    for _ in range(40):
        m = (lo + hi) / 2; r = float(np.linalg.norm(skin(np.float64(m), a)[:2]))
        lo, hi = (m, hi) if r > np.hypot(x, y) else (lo, m)
    return (lo + hi) / 2, a


def koi_body():
    m = Mesh(); Q, T, C = koi_skin()
    P = skin(Q[:, 0], Q[:, 1]); N = outward(Q[:, 0], Q[:, 1])
    valley = lambda p: (1 - np.abs(sin((np.arctan2(p[0], p[1] - keel(p[2]))) * GORES / 2))) ** 3 * step(.6, 2.6, radius(p[2]))
    def shade(p, n):
        low = step(-.9, -4.4, p[1]); return ('#f6cfcd', np.clip(.85 * low + .14 * valley(p), 0, 1))
    for col, glow, tint in ((CREAM, lambda p: .13 + .15 * step(-.9, -4.4, p[1]), shade), (ORANGE, .1, lambda p, n: ('#e2692c', .3 * valley(p))), (DEEP, .06, lambda p, n: ('#c23e30', .3 * valley(p)))):
        m.add(P, [t for t, c in zip(T, C) if c == col], col, glow=glow, normals=N, tint=tint)
    # two belts: a red band between two gold cords, lying on the cloth
    for z0 in (AFT, FORE):
        n = 40 if z0 == FORE else 32; A = np.arange(n) / n * TAU
        prof = [(-.40, -.05), (-.30, .14), (-.17, .08), (.17, .08), (.30, .14), (.40, -.05)]
        rows = []
        for dz, h in prof: rows.append(skin(np.full(n, z0 + dz), A, h))
        P, T = rings(rows)
        m.add(P, T, cells(n, 5, lambda i, j: BELT if j == 2 else GILT), glow=.12)
    # a faint row of scales along each flank
    for d in (1, -1):
        for i in range(7):
            z0 = 3.35 - i * 1.02 - .35 * (i > 7); a0 = 1.02 + .02 * (i % 2)
            if len({color_at(z0 + dz, (a0 + da) * d) for dz in (-.65, .1) for da in (-.13, .13)}) > 1: continue
            q = np.linspace(-1.25, 1.25, 5); w = np.array([0, .8, 1, .8, 0]) * .075
            rr = .5; P = []
            for t, ww in zip(q, w):
                for s in (-1, 1):
                    k = rr + s * ww; z = z0 - cos(t) * k; a = a0 + sin(t) * k / radius(z0); P.append(skin(np.float64(z), np.float64(a * d), .035))
            tt = grid(1, 4, flip=d > 0); under = color_at(z0 - rr, a0 * d)
            m.add(P, tt, {CREAM: '#f0cdb4', ORANGE: '#d9602a', DEEP: '#b93a2c'}[under], glow=.12, ink=0, normals=[outward(np.float64(z0), np.float64(a0 * d))] * len(P))
    # huge round eyes, blush, the star on each side, the smile
    for d in (1, -1):
        ax = V(d * sin(1.055), 0, cos(1.055)); F = basis(ax, V(0, 1, 0)); o = V(d * 3.29, .28, 7.17)
        def dome(rr, t, keep, h):
            """a point of the eye: the skin below it counts for `keep`, so the rim lies on the head and the pupil bulges"""
            q = o + (F[0] * sin(t) + F[2] * cos(t)) * rr; a, b = -3.0, 1.5
            for _ in range(24):
                c = (a + b) / 2; w = q + ax * c; a, b = (c, b) if np.hypot(w[0], w[1] - keel(w[2])) < radius(w[2]) and w[2] < 9.5 else (a, c)
            return q + ax * ((a + b) / 2 * keep + h)
        t = np.arange(24) / 24 * TAU; rows = [[dome(rr, x, k, h) for x in t] for rr, k, h in ((1.17, 1, -.10), (1.13, 1, .15), (.96, .97, .22), (.78, .85, .38), (.66, .72, .53), (.38, .62, .68), (.001, .6, .74))]
        P, T = rings(rows)
        m.add(P, T, cells(24, 6, lambda i, j: BELT if j < 2 else '#ffe6a7' if j < 3 else INKY), glow=cells(24, 6, lambda i, j: .1 if j < 2 else .3 if j < 3 else 0))
        for u, v, r, col, g in ((-.13, .30, .27, '#fffaf0', .7), (.10, -.30, .14, '#8fe8ee', .5)):
            u *= d; c = dome(np.hypot(u, v), np.arctan2(u, v), .64, .64)
            m.add(*lathe([(r, -.06), (r * .9, r * .28), (r * .5, r * .46), (0, r * .52)], 12 if r > .2 else 8, c, F)[:2], col, glow=g, ink=0)
        x, y = 3.62 * d, -1.02; z, a = face_on(x, y); q = np.arange(16) / 16 * TAU; P = [skin(np.float64(z), np.float64(a), .06)]; R = radius(z)
        for rr in (1,): P += [skin(np.float64(z + sin(t) * .66 * rr), np.float64(a + cos(t) * .33 * rr / R), .045) for t in q]
        tt = [[0, 1 + i, 1 + (i + 1) % 16] for i in range(16)]; p = np.array(P); nn = outward(np.float64(z), np.float64(a))
        if np.dot(np.cross(p[1] - p[0], p[2] - p[0]), nn) < 0: tt = [t[::-1] for t in tt]
        m.add(P, tt, '#ffa583', glow=.38, ink=0, normals=[nn] * len(P))
        zc, ac = 1.77, np.arctan2(1, .19) * d; nn = outward(np.float64(zc), np.float64(ac)); F = basis(nn, V(0, 1, 0)); o = skin(np.float64(zc), np.float64(ac))
        P, T, _ = lathe([(1.18, -.25), (1.14, .18), (.97, .1), (0, .14)], 20, o, F)
        m.add(P, T, cells(20, 3, lambda i, j: GILT if j < 2 else BELT), glow=.1)
        m.add(*star(.88, .46, .26, F, o + nn * .09), CREAM, glow=.4, ink=0)
    way = []
    for t in np.linspace(-1, 1, 9):
        x = 1.12 * t; y = -.70 + .40 * t * t; z, a = face_on(x, y); way.append(skin(np.float64(z), np.float64(a), .03))
    m.add(*tube(way, .1, 4, (0, 0, 1), caps=(1, 1))[:2], '#6b2a2c', ink=0)
    return m


def fan(m, root, tip, bulge, normal, lobes, thick, cup=0, per=4, paint=(DEEP, ORANGE, '#ffd9a0'), wave=.12):
    """a thick rounded fan: root(a) and tip(a) for a in 0..1 across it, `lobes` broad soft ribs, a wavy rounded edge"""
    n = lobes * per; a = np.linspace(0, 1, n + 1); rib = np.abs(sin(a * lobes * pi))
    t = np.array([0, .42, .78, .93, 1.0])
    R = np.array([root(x) for x in a]); E = np.array([tip(x) for x in a]); D = E - R; E = R + D * ((1 - wave + wave * rib ** .7) * (1 - .10 * np.abs(2 * a - 1) ** 8))[:, None]
    N = unit(np.array([normal(x) for x in a])); side = np.sqrt(np.clip(1 - (2 * a - 1) ** 6, 0, 1))
    front, rear = [], []
    for v in t:
        mid = R + (E - R) * v + np.array([bulge(x, v) for x in a]) + N * (cup * (v ** 2) * (1 - (2 * a - 1) ** 2))[:, None]
        h = thick * (1 - .45 * v) * (.55 + .45 * rib) * side * np.sqrt(max(0, 1 - max(0, (v - .72) / .28) ** 2))
        front.append(mid + N * h[:, None]); rear.append(mid - N * h[:, None])
    P = np.vstack([np.vstack(front), np.vstack(rear)]); k = (n + 1) * len(t); g = grid(n, len(t) - 1); top = n * (len(t) - 2); w = n + 1; q = w * (len(t) - 2)
    for i, (a0, b0, c0, d0) in ((0, (1, w + 1, 0, w)), (n - 1, (n - 1, w + n - 1, n, w + n))): g[2 * (top + i)] = [q + a0, q + b0, q + d0]; g[2 * (top + i) + 1] = [q + a0, q + d0, q + c0]
    if True: g[2 * (top + n - 1):2 * (top + n)] = g[2 * (top + n - 1):2 * (top + n), ::-1]
    T = np.vstack([g, g[:, ::-1] + k])
    if np.dot(np.cross(P[g[n][1]] - P[g[n][0]], P[g[n][2]] - P[g[n][0]]), N[1]) < 0: T = T[:, ::-1]
    col = cells(n, len(t) - 1, lambda i, j: paint[2] if j >= 2 else paint[1] if per == 4 and i % 4 in (1, 2) and j > 0 else paint[0]) * 2
    m.add(P, T, col, glow=.14)


def koi_fins():
    m = Mesh(); up = lambda a: V(cos(a) * 0, sin(a), -cos(a))
    # the tail: two broad lobes, forked, cupped a little so they show from the front
    for d in (1, -1):
        c = V(0, .55, -9.0)
        ang = lambda a: d * lerp(.10, 1.12, a)
        fan(m, lambda a: c + V(0, d * lerp(.02, .72, a), -lerp(.5, 0, a)), lambda a: c + V(0, sin(ang(a)), -cos(ang(a))) * lerp(3.3, 5.6, step(0, .85, a)),
            lambda a, v: V(0, 0, -.55 * sin(pi * v) * a), lambda a: V(1, 0, 0), 4, .36, cup=.5 * d)
    # the fin on her back
    fan(m, lambda a: V(0, lerp(4.45, 3.95, a) + .1 * sin(pi * a), lerp(2.2, -3.9, a)), lambda a: V(0, lerp(5.9, 5.35, a) + 1.0 * sin(pi * a ** .8), lerp(1.2, -5.6, a)),
        lambda a, v: V(0, .25 * sin(pi * v), 0), lambda a: V(1, 0, 0), 5, .36)
    # a fin on each side, held open like a hand
    for d in (1, -1):
        ang = lambda a: lerp(.55, -.95, a)
        c = V(d * 4.35, -.75, -1.1); out = V(d * .80, .0, -.60); aft = V(0, 1, .0)
        n = unit(V(-d * .45, .25, -.9))
        u = unit(V(d * .86, .12, -.42)); w = unit(np.cross(n, u)); w = w if w[1] > 0 else -w
        fan(m, lambda a: c + w * lerp(.55, -.65, a), lambda a: c + (u * cos(ang(a)) + w * sin(ang(a))) * lerp(3.3, 3.0, a) * (1 + .22 * sin(pi * a)),
            lambda a, v: V(0, -.25 * v * v, -.5 * v * v), lambda a: n, 4, .33, cup=.35)
    return m


WOOD, WOOD_L, WOOD_D, SEAM, TEAL = '#a46a44', '#b98055', '#8a5639', '#55311f', '#1d8a86'


def koi_gondola():
    m = Mesh(); n = 24; A = np.arange(n) / n * TAU; A = A - .16 * sin(2 * A)      # (closer together round the bow and the stern)
    LEN, BEAM, TOP = 4.45, 1.78, -6.62
    plan = lambda k, kx=None: (np.sign(sin(A)) * np.abs(sin(A)) ** .86 * BEAM * (k if kx is None else kx), np.sign(cos(A)) * np.abs(cos(A)) ** .94 * LEN * k)
    sheer = lambda z: .42 * np.abs(z / LEN) ** 2.6 + .12 * np.clip(z / LEN, 0, 1) ** 3
    def ring(k, y, kx=None, s=1):
        x, z = plan(k, kx); return np.stack([x, y + sheer(z) * s, z], 1)
    # a round hull in broad strakes, each lapping a little over the next
    rows = [ring(1.0, TOP), ring(1.0, TOP - .40, 1.0, .9), ring(.965, TOP - .43, .96, .9), ring(.915, TOP - .78, .89, .72), ring(.895, TOP - .84, .865, .7),
            ring(.77, TOP - 1.15, .70, .44), ring(.735, TOP - 1.21, .655, .4), ring(.46, TOP - 1.45, .36, .15), ring(.001, TOP - 1.56, .001, 0)]
    P, T = rings(rows, flip=True); hue = [TEAL, SEAM, WOOD_L, SEAM, WOOD, SEAM, WOOD_D, WOOD_D]
    m.add(P, T, cells(n, 8, lambda i, j: hue[j]), glow=.12, tint=lambda p, q: ('#4a2c2a', .35 * step(-7.5, -8.3, p[1])))
    P, T, _ = tube(ring(1.0, TOP + .03), .12, 5, (0, 1, 0), closed=True); m.add(P, T, GILT, glow=.12)
    m.add(np.vstack([ring(.98, TOP - .02), [[0, TOP - .02, 0]]]), [[i, (i + 1) % n, n] for i in range(n)], WOOD_L, ink=0, normals=[(0, 1, 0)] * (n + 1))
    # the cabin: a cream wall with round windows under a soft roof
    CL, CB = 3.1, 1.32; W = 22; B = np.arange(W) / W * TAU; B = B - .14 * sin(2 * B)
    wall = lambda a, y, o=0: V(np.sign(sin(a)) * np.abs(sin(a)) ** .7 * (CB + o), y, np.sign(cos(a)) * np.abs(cos(a)) ** .8 * (CL + o))
    P, T = rings([[wall(a, y) for a in B] for y in (TOP - .05, -5.42)]); m.add(P, T, '#ffe3b4', glow=.12, ink=0)
    prof = [(.80, -5.47), (1.0, -5.50), (1.01, -5.36), (.94, -5.15), (.74, -4.98), (.42, -4.88), (0, -4.85)]
    P, T = rings([[V(np.sign(sin(a)) * np.abs(sin(a)) ** .85 * 1.74 * k, y, np.sign(cos(a)) * np.abs(cos(a)) ** .9 * 3.6 * k) for a in B] for k, y in [(max(k, .002), y) for k, y in prof]])
    m.add(P, T, cells(W, 6, lambda i, j: GILT if j == 1 else TEAL), glow=.1)
    for d in (1, -1):
        for z in (-1.75, 0, 1.75):
            x = CB * (1 - np.abs(z / CL) ** (2 / .8)) ** .35; f = basis(V(d, 0, 0), V(0, 1, 0)); o = V(d * x, -5.98, z)
            P, T, _ = lathe([(.46, -.03), (.33, .10), (0, .07)], 12, o, f)
            m.add(P, T, cells(12, 2, lambda i, j: '#b9772c' if j < 1 else '#ffd98a'), glow=cells(12, 2, lambda i, j: 0 if j < 1 else .5), ink=0)
            m.add(np.array([(-.17, .1, .03), (-.10, .1, -.02), (.06, .1, .16), (-.01, .1, .21)]) @ f + o, [[0, 1, 2], [0, 2, 3]], '#fffaf0', glow=.6, ink=0, normals=[(d, 0, 0)] * 4)
        for z in (-2.35, 0, 2.35):
            x = BEAM * (1 - np.abs(z / LEN) ** (2 / .94)) ** .43; y = TOP + sheer(z) - .47; o = V(d * (x + .20), y, z)
            P, T, _ = lathe([(0, -.29), (.17, -.21), (.255, -.02), (.16, .18), (.19, .21), (0, .36)], 9, o)
            m.add(P, T, cells(9, 5, lambda i, j: '#ffc552' if j < 3 else GILT), glow=cells(9, 5, lambda i, j: .8 if j < 3 else .1))
        # ropes from the belts, over a gold eye on the rail
        for z0, end in ((AFT, -2.95), (FORE, 2.95)):
            a = 2.12 * d; top = skin(np.float64(z0), np.float64(a), .1); x = BEAM * (1 - np.abs(end / LEN) ** (2 / .94)) ** .43; low = V(d * x, TOP + sheer(end) + .08, end)
            m.add(*tube(spline([top, lerp(top, low, .5) + V(d * .22, -.12, 0), low], 5), .075, 4, (0, 0, 1), caps=(0, 0))[:2], '#6b3a30', ink=0)
            m.add(*ball(top, .30, 8, 3), GILT); m.add(*ball(low, .24, 6, 3), GILT)
    # a round knob at the bow, the screw's shaft at the stern
    m.add(*ball(V(0, TOP + .42, LEN + .12), .42, 12, 6), GILT, glow=.25)
    P, T, _ = tube([V(0, -7.06, -3.7), V(0, -7.06, -4.72)], [.30, .24], 7, (0, 1, 0), caps=(0, 0)); m.add(P, T, WOOD_D)
    return m


PARTS = {'nori_crown': crown, 'nori_bridle': bridle, 'nori_saddle': saddle, 'nori_fins': fins, 'koi_body': koi_body, 'koi_fins': koi_fins, 'koi_gondola': koi_gondola}

if __name__ == '__main__':
    out, total = {}, 0
    for name, make in PARTS.items():
        m = make(); total += m.tris; inked = sum(1 for t in m.t if m.i[t[0]])
        p = np.array(m.p); print(f'{name:14s}{m.tris:6d} triangles{inked:6d} inked  {len(m.p):6d} points  {np.round(p.min(0), 2)} {np.round(p.max(0), 2)}')
        out[name] = {'p': m.p, 'n': m.n, 'c': m.c, 'g': m.g, 'i': m.i, 't': m.t}
    print('all', total)
    if '--dry' not in sys.argv:
        with tempfile.TemporaryDirectory(dir='.') as d:
            Path(d, 'mesh.json').write_text(json.dumps(out)); subprocess.run(['node', str(Path(__file__).with_name('pack.mjs')), d], check=True)
