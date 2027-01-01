"""Mote the Lamp Thief and his scrap lamp, drawn from numbers. Run from the game root with Python 3 and NumPy.

Mote's pieces are in the space of js/models.js starkinDef (1 m from the wisp's tip to the top, front +Z, his left +X), the lamp's in
metres with the origin under its middle. The face, the eyes, the glints, the wisp, the glow and the star stay with the code."""

import json
import subprocess
from math import acos, atan2, cos, exp, pi, sin, sqrt, tan
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
WORK = Path.home() / "starseed-art/work/mote/kit"
TAU = 2 * pi
HY, NECK = 0.765, 0.6  # the head's middle, and where it turns
parts = {}


# ---------------------------------------------------------------- tools
def lin(c):
    if not isinstance(c, str):
        return np.asarray(c, float)
    v = np.array(list(bytes.fromhex(c.lstrip("#")))) / 255
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


def mix(a, b, t):
    return lin(a) + (lin(b) - lin(a)) * min(1.0, max(0.0, t))


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


class Part:
    """One mesh. Every grid has smooth normals of its own, so a border between two of them is a real edge."""

    def __init__(self, name):
        self.v, self.i = [], []
        parts[name] = self

    def tris(self, P, faces, color, out, ink=1, glow=0.0, normals=None):
        """P: points, faces: index triples, out: a point the surface looks away from, or point -> outward vector"""
        P = np.asarray(P, float)
        key, ids = {}, []
        for p in P:
            ids.append(key.setdefault(tuple(np.round(p, 6)), len(key)))
        look = out if callable(out) else (lambda p, c=np.asarray(out, float): p - c)
        good, area = [], []
        for a, b, c in faces:
            if len({ids[a], ids[b], ids[c]}) < 3:
                continue
            n = np.cross(P[b] - P[a], P[c] - P[a])
            if np.linalg.norm(n) < 1e-10:
                continue
            good.append((a, b, c))
            area.append(n)
        inks = [float(ink(sum(P[k] for k in f) / 3)) for f in good] if callable(ink) else None
        turn = sum(np.dot(n, look((P[a] + P[b] + P[c]) / 3)) for n, (a, b, c) in zip(area, good)) < 0
        N = np.zeros((len(key), 3))
        for n, f in zip(area, good):
            for k in f:
                N[ids[k]] += -n if turn else n
        if inks:  # a corner belongs to the ink or not: one set of corners for each
            for want in (0.0, 1.0):
                base = len(self.v)
                self.corners(P, N, ids, color, normals, want, glow)
                for (a, b, c), g in zip(good, inks):
                    if g == want:
                        self.i += [base + a, base + (c if turn else b), base + (b if turn else c)]
            return
        base = len(self.v)
        self.corners(P, N, ids, color, normals, ink, glow)
        for a, b, c in good:
            self.i += [base + a, base + (c if turn else b), base + (b if turn else c)]

    def corners(self, P, N, ids, color, normals, ink, glow):
        for k, p in enumerate(P):
            n = N[ids[k]] if normals is None else normals[k]
            n = unit(n) if np.linalg.norm(n) > 0 else np.array([0, 1.0, 0])
            c = lin(color(p, n, k) if callable(color) else color[k] if isinstance(color, (list, np.ndarray)) and len(color) == len(P) else color)
            self.v.append([*p, *n, *np.clip(c, 0, 1), float(ink), float(glow)])

    def grid(self, rows, color, out, closed=False, **kw):
        m, n = len(rows), len(rows[0])
        F = []
        for j in range(m - 1):
            for i in range(n if closed else n - 1):
                a, b, c, d = j * n + i, j * n + (i + 1) % n, (j + 1) * n + i, (j + 1) * n + (i + 1) % n
                # the shorter diagonal: rounder forms
                pa, pb, pc, pd = rows[j][i], rows[j][(i + 1) % n], rows[j + 1][i], rows[j + 1][(i + 1) % n]
                if np.linalg.norm(np.subtract(pa, pd)) < np.linalg.norm(np.subtract(pb, pc)) - 1e-7:
                    F += [(a, b, d), (a, d, c)]
                else:
                    F += [(a, b, c), (b, d, c)]
        self.tris([p for r in rows for p in r], F, color, out, **kw)

    def tube(self, path, radius, color, sides=6, closed=False, caps=True, squash=1.0, up=(0, 1, 0), **kw):
        path = [np.asarray(p, float) for p in path]
        L, rows = len(path), []
        for k, p in enumerate(path):
            q, r = (path[k - 1], path[(k + 1) % L]) if closed else (path[max(0, k - 1)], path[min(L - 1, k + 1)])
            t = unit(r - q)
            s = np.cross(t, up)
            s = unit(s if np.linalg.norm(s) > 0.05 else np.cross(t, (0, 0, 1)))
            w = np.cross(s, t)
            R = radius(k / (L - 1)) if callable(radius) else radius
            rows.append([p + (s * cos(TAU * i / sides) + w * sin(TAU * i / sides) * squash) * R for i in range(sides)])
        mids = np.array(path)
        if closed:
            rows.append(rows[0])
        elif caps:
            rows = [[path[0]] * sides] + rows + [[path[-1]] * sides]
        self.grid(rows, color, lambda p: p - mids[np.argmin(((mids - p) ** 2).sum(1))], closed=True, **kw)

    def lathe(self, profile, color, seg=24, at=(0, 0, 0), frame=None, out=None, phase=0.0, **kw):
        """profile: [(r, y)] ; frame: rows x, y, z of a turned axis"""
        F = np.eye(3) if frame is None else np.asarray(frame, float)
        o = np.asarray(at, float)
        rows = [[o + np.array([sin(TAU * i / seg + phase) * r, y, cos(TAU * i / seg + phase) * r]) @ F for i in range(seg)] for r, y in profile]
        mid = o + np.array([0, (profile[0][1] + profile[-1][1]) / 2, 0]) @ F
        self.grid(rows, color, mid if out is None else out, closed=True, **kw)
        return rows


def normal_of(surf, u, v, away, e=1e-3):
    a = np.subtract(surf(u + e, v), surf(u - e, v))
    b = np.subtract(surf(u, v + e), surf(u, v - e))
    n = unit(np.cross(a, b))
    return n if np.dot(n, away(np.asarray(surf(u, v)))) > 0 else -n


class Sheet:
    """A window on a surface in metres: (x to the viewer's right as it is looked at from outside, y up) -> a point `off` above it."""

    def __init__(self, surf, away, turn=0.0):
        self.surf, self.away, self.c, self.s = surf, away, cos(turn), sin(turn)

    def __call__(self, x, y, off):
        X, Y = x * self.c - y * self.s, x * self.s + y * self.c
        n = normal_of(self.surf, X, Y, self.away)
        return np.asarray(self.surf(X, Y)) + n * off, n


def spread(part, sheet, cols, color, off, rows=3, glow=0.3, **kw):
    """cols: [(x, y0, y1)], a colour for each gap when `color` is a list"""
    runs = []
    if isinstance(color, list):
        start = 0
        for k in range(1, len(color) + 1):
            if k == len(color) or color[k] != color[start]:
                runs.append((cols[start : k + 1], color[start]))
                start = k
    else:
        runs = [(cols, color)]
    for cs, c in runs:
        P, N = [], []
        for j in range(rows + 1):
            for x, y0, y1 in cs:
                p, n = sheet(x, y0 + (y1 - y0) * j / rows, off)
                P.append(p)
                N.append(n)
        n = len(cs)
        F = [f for j in range(rows) for i in range(n - 1) for f in ((j * n + i, j * n + i + 1, (j + 1) * n + i), (j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i))]
        part.tris(P, F, c, lambda p, N=N, P=np.array(P): N[int(np.argmin(((P - p) ** 2).sum(1)))], ink=0, glow=glow, normals=N, **kw)


def rounded(w, h, r, xs):
    """columns of a rounded rectangle 2w x 2h"""
    out = []
    for x in xs:
        d = max(0.0, abs(x) - (w - r))
        y = h - r + sqrt(max(0.0, r * r - d * d))
        out.append((x, -y, y))
    return out


def stitch(part, sheet, x, y, turn, length=0.034, width=0.0105, color="#f6e7c4", off=0.0075, glow=0.4, bends=1):
    """one running stitch with rounded ends, lying on the cloth"""
    c, s = cos(turn), sin(turn)
    ts = [-0.5, -0.36] + [-0.36 + 0.72 * k / bends for k in range(1, bends)] + [0.36, 0.5]
    P, N = [], []
    for t in ts:
        w = width * (0.22 if abs(t) == 0.5 else 0.5)
        for sd in (-1, 1):
            p, n = sheet(x + c * t * length - s * sd * w, y + s * t * length + c * sd * w, off)
            P.append(p)
            N.append(n)
    F = [f for k in range(len(ts) - 1) for f in ((2 * k, 2 * k + 1, 2 * k + 2), (2 * k + 1, 2 * k + 3, 2 * k + 2))]
    part.tris(P, F, color, lambda p, n=N[len(N) // 2]: n, ink=0, glow=glow, normals=N)


def dot(part, sheet, x, y, r, color, off, seg=8, glow=0.3):
    P, N = zip(*[sheet(x, y, off)] + [sheet(x + r * cos(TAU * k / seg), y + r * sin(TAU * k / seg), off) for k in range(seg)])
    part.tris(P, [(0, 1 + k, 1 + (k + 1) % seg) for k in range(seg)], color, lambda p, n=N[0]: n, ink=0, glow=glow, normals=N)


def patch(part, sheet, w, h, color, stitches, stripes=None, dots=None, glow=0.42, lift=0.0):
    """a rounded scrap of cloth on its own darker hem, and the cream stitches that hold it: (x, y) where each crosses its edge"""
    r = min(w, h) * 0.42
    ease = [-1, -0.93, -0.76, -0.38, 0, 0.38, 0.76, 0.93, 1]
    color = PATCH[color]
    hem = mix(color, "#3b2f58", 0.5)
    spread(part, sheet, rounded(w + 0.0065, h + 0.0065, r + 0.0065, [x * (w + 0.0065) for x in ease]), hem, 0.0030 + lift, rows=2, glow=glow * 0.6)
    if stripes:
        xs = sorted({x * w for x in ease} | {s * w for s in stripes[1]})
        xs = [x for k, x in enumerate(xs) if k == 0 or x - xs[k - 1] > 1e-6]
        edges = [s * w for s in stripes[1]]
        cols = [color if sum(e < (a + b) / 2 for e in edges) % 2 == 0 else stripes[0] for a, b in zip(xs, xs[1:])]
        spread(part, sheet, rounded(w, h, r, xs), cols, 0.0052 + lift, rows=4, glow=glow)
    else:
        spread(part, sheet, rounded(w, h, r, [x * w for x in ease]), color, 0.0052 + lift, rows=4, glow=glow)
    for x, y, s in dots[1] if dots else []:
        dot(part, sheet, x * w, y * h, s, dots[0], 0.0066 + lift, glow=glow)
    for x, y in stitches:
        # across the edge it holds
        turn = 0.0 if abs(x) >= 1 else pi / 2
        stitch(part, sheet, x * w * (1.0 if abs(x) >= 1 else 1), y * h, turn + (0.18 if (x + y) * 7 % 2 > 1 else -0.14), 0.03, 0.0095, off=0.0080 + lift)


# ---------------------------------------------------------------- his colours
CLOTH, LIGHT, INSIDE, DEEP = "#443e70", "#665d9a", "#2d2a50", "#332e5a"
TEAL, SAND, LILAC, MINT = "#5f9a96", "#d9bf94", "#a08cc8", "#98c8a6"
PATCH = {TEAL: "#60b0a8", SAND: "#eec888", LILAC: "#ab90e0", MINT: "#90d2a4"}  # the same on his scraps: they have to show by night
CREAM = "#f6e7c4"
BRASS, BRASS_HI = "#b9833f", "#e0b566"
FRONT = np.array([0, 0, 1.0])


def two_poles(alpha, tip):
    """rings on the unit sphere from the circle `alpha` rad round +Z to the point `tip`: the finest where the point is.
    -> f(rho 1..0, theta of the rim) = a direction"""
    c = 1 / tan(alpha / 2)
    T = complex(tip[0], tip[1]) / (1 - tip[2]) / c

    def f(rho, th):
        rim = complex(cos(th), sin(th))
        z = (rim - T) / (1 - T.conjugate() * rim)  # so that the rim's points lie evenly
        z = z / abs(z) * rho
        w = c * (z + T) / (1 + T.conjugate() * z)
        m = abs(w) ** 2
        return np.array([2 * w.real / (m + 1), 2 * w.imag / (m + 1), (m - 1) / (m + 1)])

    return f


# ---------------------------------------------------------------- the head: a candle flame
def build_skull():
    part = Part("mote_skull")
    tip = unit([-0.30, 0.90, -0.30])
    face_r, face_z = 0.1345, 0.1625  # just outside the face's own disc, so that its edge is a circle
    rim = acos(sqrt(1 - (face_r / 0.192) ** 2))

    def at(h):
        al = acos(max(-1, min(1, h[2])))
        p = h * 0.192
        off = smooth(rim, rim + 0.5, al)  # its rim is the face's own circle
        p[1] = p[1] * (1 - 0.02 * off) - 0.005 * (1 - off)
        p[2] += (face_z - 0.192 * cos(rim)) * (1 - smooth(rim, rim + 0.95, al))
        ph = acos(max(-1, min(1, float(np.dot(h, tip)))))
        w = exp(-((ph / 0.60) ** 2)) * 0.50 + exp(-((ph / 0.27) ** 2)) * 0.34 + exp(-((ph / 0.12) ** 2)) * 0.16
        w *= smooth(rim, rim + 0.4, al)  # the rim of the face stays a circle
        p += tip * 0.108 * w + np.array([0.004, 0.0, -0.036]) * w ** 3
        return p + [0, HY, 0]

    f = two_poles(rim, tip)
    nu = 38
    rho = [1, 0.95, 0.87, 0.77, 0.66, 0.55, 0.44, 0.34, 0.25, 0.17, 0.105, 0.055, 0.02, 0]
    rows = [[at(f(r, TAU * i / nu)) for i in range(nu)] for r in rho]
    cen = np.array([0, HY - 0.005, 0])

    def color(p, n, k):
        q = p - [0, HY, 0]
        edge = smooth(0.165, 0.035, q[2])
        c = mix("#fff0c4", "#ffdc94", edge)
        c = mix(c, "#ffcb78", smooth(0.03, -0.17, q[1]) * edge * 0.8)  # warmer into the collar
        return mix(c, "#fff0c8", smooth(0.14, 0.27, q[1]) * 0.75)  # and pale again at the tip

    part.grid(rows, color, lambda p: p - [0, HY - 0.02, 0], closed=True, glow=1, ink=lambda p: p[2] < 0.10)  # (no line round the face)
    # the lip turns in under the face
    lip = [[np.array([p[0] * k, cen[1] + (p[1] - cen[1]) * k, p[2] - d]) for p in rows[0]] for k, d in ((1, 0), (0.970, 0.004), (0.955, 0.03))]  # from the very points of the rim: no gap
    part.grid(lip, "#fff8e6", lambda p: FRONT, closed=True, ink=0, glow=1)


# ---------------------------------------------------------------- the hood
R, OPEN = 0.242, 1.06
FLOP = unit([0.28, 0.84, -0.46])


def gather(h):
    return cos(8 * atan2(h[0], -h[2] + 0.35) + 0.6)


def hood_at(h, cloth=True):
    h = unit(h)
    v = (acos(max(-1, min(1, h[2]))) - OPEN) / (pi - OPEN)
    p = np.array([h[0] * 1.04, h[1], h[2]]) * R
    a = atan2(h[0], h[1])  # 0 over his brow
    if cloth:
        # it gathers toward the neck, in folds that die away over the crown
        low = smooth(0.35, -0.9, h[1]) * smooth(0.02, 0.4, v)
        p *= 1 + 0.036 * low * gather(h)
        ph = acos(max(-1, min(1, float(np.dot(h, FLOP)))))
        w = exp(-((ph / 0.44) ** 2))
        p += FLOP * 0.135 * w + np.array([0.110, -0.014, -0.040]) * w**3 + np.array([0.014, -0.030, -0.006]) * w**7
    return np.array([p[0], HY + p[1], p[2] - 0.012 + h[1] * R * 0.2 * (1 - min(1, max(0, v)))])


def build_hood():
    part = Part("mote_hood")
    f = two_poles(OPEN, FLOP)
    nu = 52
    rho = [1, 0.93, 0.86, 0.78, 0.7, 0.61, 0.51, 0.42, 0.34, 0.26, 0.19, 0.125, 0.065, 0]
    rows = [[hood_at(f(r, TAU * i / nu)) for i in range(nu)] for r in rho]
    cen = np.array([0, HY, -0.03])

    def color(p, n, k):
        c = mix(DEEP, CLOTH, 0.45 + n[1] * 0.6 + (p[1] - HY) * 1.4)
        c = mix(c, LIGHT, smooth(0.2, 1.0, n[1]) * 0.55)
        h = unit((p - cen) * [1, 1, 1])
        k = gather(h) * smooth(0.45, -0.6, h[1]) * smooth(0.12, -0.05, p[2])  # the folds
        return mix(mix(c, LIGHT, max(0, k) * 0.45), "#28244a", max(0, -k) * 0.7)

    part.grid(rows, color, lambda p: p - cen, closed=True, glow=0.3)
    # inside it is night
    dark = [[hood_at(f(r, TAU * i / 40), False) * 0.955 + cen * 0.045 for i in range(40)] for r in (1, 0.6, 0)]
    part.grid(dark, "#241a35", lambda p: cen - p, closed=True, ink=0)
    # the thick rolled rim
    path = []
    for i in range(nu):
        h = f(1, TAU * i / nu)
        p = hood_at(h, False)
        brow = exp(-(((atan2(h[0], h[1]) - 0.12) / 0.55) ** 2))  # it sags to a soft peak over his brow
        path.append(p + unit([h[0], h[1], 0]) * 0.003 + [0, 0.010 * brow, 0.004 + 0.012 * brow])
    path = np.array(path)
    rows = []
    sides = 8
    for i in range(nu):
        t = unit(path[(i + 1) % nu] - path[i - 1])
        s = unit(np.cross(t, unit(path[i] - [0, HY, path[i][2]])))
        o = np.cross(s, t)
        up = path[i][1] - HY
        al = atan2(path[i][0], up)
        r = (0.0285 + 0.003 * up / 0.21) * (1 + 0.07 * sin(5 * al + 0.8) + 0.05 * sin(3 * al))
        # thinner at the lower sides and softly dented beside his brow, on the outside only: the opening keeps its shape
        thin = 1 - 0.20 * exp(-(((abs(al) - 2.05) / 0.62) ** 2)) - 0.30 * exp(-(((al + 0.42) / 0.17) ** 2)) + 0.10 * exp(-(((al + 0.80) / 0.30) ** 2)) + 0.08 * exp(-(((al - 0.15) / 0.42) ** 2))
        rows.append([path[i] + (o * cos(TAU * k / sides) * (thin if cos(TAU * k / sides) > 0.01 else 1) + s * sin(TAU * k / sides)) * r * (0.84 if k == 1 else 1.04) for k in range(sides)])
    rows.append(rows[0])
    mids = path

    def rim_color(p, n, k):
        c = mix(CLOTH, LIGHT, 0.55 + n[1] * 0.5)
        q = p - [0, HY, 0]
        inner = -np.dot(unit([q[0], q[1], 0]), n)
        if k % sides == 1:  # the crease where it is rolled over
            c = mix(c, DEEP, 0.75)
        return mix(c, DEEP, smooth(0.1, 0.9, inner) * 0.8)  # it turns into the dark

    part.grid(rows, rim_color, lambda p: p - mids[np.argmin(((mids - p) ** 2).sum(1))], closed=True, glow=0.3)
    # a running stitch behind it
    away = lambda p: p - cen
    n = 16
    for k in range(n):
        a = TAU * (k + 0.5) / n
        if abs(a - pi) < 0.42:  # under his chin
            continue
        pol = OPEN + 0.30
        e1 = np.array([sin(a) * sin(pol), cos(a) * sin(pol), cos(pol)])
        along = np.array([cos(a), -sin(a), 0])
        back = np.cross(e1, along)
        stitch(part, Sheet(lambda x, y, e=e1, u=along, w=back: hood_at(e + (u * x + w * y) / R), away), 0, 0, 0, 0.04, 0.0105, bends=2, off=0.006)
    # one scrap on the side of the crown, where it was torn
    d = unit([-0.50, 0.50, -0.70])
    e = unit(np.cross((0, 1, 0), d))
    m = np.cross(d, e)
    sh = Sheet(lambda x, y: hood_at(d + (e * x + m * y) / R), away, 0.2)
    patch(part, sh, 0.052, 0.046, TEAL, [(-1, 0.1), (1, -0.2), (-0.35, 1), (0.45, 1), (0.05, -1)])


# ---------------------------------------------------------------- the hood laid back
def build_cowl():
    part = Part("mote_cowl")
    nu, sides = 44, 12
    rows, mids, hangs = [], [], []
    for i in range(nu + 1):
        a = TAU * (i % nu) / nu
        back = 0.5 - 0.5 * cos(a)  # 0 at his throat, 1 behind
        c = np.array([sin(a) * (0.150 + 0.008 * back), NECK - 0.010 + 0.082 * back**0.90, cos(a) * 0.130 - 0.022 - 0.022 * back])
        o = unit([sin(a), 0, cos(a)])
        r = 0.042 + 0.018 * back
        x = a - pi - 0.08
        drop = 0.88 * max(0.0, 1 - (sin(x) / sin(1.25)) ** 2) ** 0.62 * (abs(x) < 1.25) + 0.13 * exp(-(((x - 0.26) / 0.36) ** 2))  # a full round bag, its point fallen to one side
        ring = []
        for k in range(sides):
            t = TAU * k / sides
            q = c + o * cos(t) * r * (1 + 0.10 * cos(2 * t + 3 * a)) + np.array([0, 1, 0]) * sin(t) * r * (1.0 + 0.06 * sin(5 * a))
            low = max(0.0, -sin(t + 0.35)) ** 1.3 * drop
            hangs.append(low)
            q += np.array([-0.020 * low, -0.120 * low, -0.052 * low])  # the bag of it hangs down his back, to its point
            ring.append(q)
        rows.append(ring)
        mids.append(c)
    mids = np.array(mids)

    def color(p, n, k):
        c = mix(DEEP, CLOTH, 0.55 + n[1] * 0.6)
        c = mix(c, LIGHT, smooth(0.1, 1.0, n[1]) * 0.75)
        i, j, h = k // sides, k % sides, hangs[k]
        if j in (8, 9, 10, 11) and max(hangs[i * sides : i * sides + sides]) > 0.1:  # the bag: in the shade under the roll, then a broad fold down it
            x = TAU * i / nu - pi - 0.08
            f = cos(5.2 * (x - 0.16)) * smooth(0.05, 0.5, h)
            body = mix(mix(CLOTH, LIGHT, 0.10 + max(0, f) * 0.55), DEEP, max(0, -f) * 0.75)
            c = mix(body, "#241f45", 0.85 if j == 11 else 0.0)
        return c

    away = lambda p: p - mids[np.argmin(((mids - p) ** 2).sum(1))]
    part.grid(rows, color, away, closed=True, glow=0.3)

    # the hood's running stitch goes round it still
    def at(u, w):
        i, j = (u * nu) % nu, (w * sides) % sides
        a, b = int(i), int(j)
        f, g = i - a, j - b
        q = lambda x, y: rows[x % nu][y % sides]
        return (q(a, b) * (1 - f) + q(a + 1, b) * f) * (1 - g) + (q(a, b + 1) * (1 - f) + q(a + 1, b + 1) * f) * g

    n = 18
    for k in range(3, n - 2):  # none beside the brooch, where his chin would cut them
        u = k / n
        stitch(part, Sheet(lambda x, y, u=u: at(u + x / (TAU * 0.20), 0.055 + y / (TAU * 0.055)), away), 0, 0, 0, 0.036, 0.0095, bends=2, off=0.0045)


# ---------------------------------------------------------------- the cloak
FOLDS = 7


def fold(a, v):
    """-1 in a valley, 1 on the back of a fold: broad backs, narrow valleys"""
    x = FOLDS * a + 0.55 * sin(2 * a + 1.0) + 0.35 * sin(a - 0.6)
    k = 0.5 + 0.5 * cos(x)
    return 2 * ((k + 0.06) ** 0.62 - 0.06**0.62) / (1.06**0.62 - 0.06**0.62) - 1


def cloak_at(a, v):
    r = 0.1 + 0.215 * (0.62 * v + 0.38 * v * v) + 0.03 * max(0.0, v) ** 6
    k = fold(a, v)
    r *= 1 + 0.085 * k * max(0.0, v) ** 1.25
    y = 0.635 - 0.375 * v + 0.05 * max(0.0, cos(a)) ** 2 * max(0.0, v) ** 5 - 0.011 * k * max(0.0, v) ** 4
    return np.array([sin(a) * r, y, cos(a) * r])


def cloak_sheet(a, v, turn=0.0):
    """a window in metres round (a, v)"""
    r = np.linalg.norm(cloak_at(a, v)[[0, 2]])
    slope = 0.44
    return Sheet(lambda x, y: cloak_at(a + x / r, v - y / slope), lambda p: np.array([p[0], 0.05, p[2]]), turn)


def build_cloak():
    part = Part("mote_cloak")
    nu = 84
    vs = [0, 0.17, 0.36, 0.54, 0.7, 0.84, 0.94, 1]
    axis = lambda p: np.array([p[0], 0.0, p[2]])
    rows = [[cloak_at(TAU * i / nu, v) for i in range(nu)] for v in vs]
    # the hem turns under
    hem = []
    for d, up in ((0.0035, -0.0045), (0.011, -0.0025), (0.014, 0.008)):
        hem.append([p - unit(axis(p)) * d + [0, up, 0] for p in rows[-1]])
    shade = []
    for v in vs + [1, 1, 1]:
        for i in range(nu):
            k = fold(TAU * i / nu, v) * max(0, v) ** 0.7
            c = mix(CLOTH, LIGHT, smooth(0.1, 1.0, k) * 0.6 + 0.12 * v)
            c = mix(c, DEEP, smooth(0.15, -0.9, k) * 0.9)
            shade.append(mix(c, INSIDE, smooth(0.3, 0.02, v) * 0.7))  # in the collar's shade
    part.grid(rows + hem, np.array(shade), axis, closed=True, glow=0.3)
    # the lining: night-blue, a little of his own light on it toward the hem
    m = 42
    inner = [[p - unit(axis(p)) * 0.014 + [0, 0.008 if v == 1 else 0, 0] for p in (cloak_at(TAU * i / m, v) for i in range(m))] for v in (1, 0.7, 0.1)]
    part.grid(inner, lambda p, n, k: mix(INSIDE, "#8a6a5c", smooth(0.36, 0.25, p[1]) * 0.45), lambda p: -axis(p), closed=True, ink=0, glow=0.45)
    # the neckband under hood and collar
    ring = [np.array([sin(TAU * i / 20) * 0.115, NECK + 0.012, cos(TAU * i / 20) * 0.128 + 0.004]) for i in range(20)]
    part.tube(ring, 0.033, lambda p, n, k: mix(INSIDE, CLOTH, 0.2 + n[1] * 0.3), sides=6, closed=True, glow=0.3)
    # nothing of his light shows over it, in the dark under the hood
    lid = [[np.array([sin(TAU * i / 20) * q, y, cos(TAU * i / 20) * q * 1.1 + 0.004]) for i in range(20)] for q, y in ((0.116, 0.636), (0.07, 0.655), (0, 0.660))]
    part.grid(lid, "#241a35", (0, 0.3, 0), closed=True, ink=0)
    # what he has sewn on
    patch(part, cloak_sheet(-0.62, 0.70, 0.10), 0.046, 0.056, TEAL, [(-1, 0.35), (1, 0.3), (1, -0.45), (-0.3, 1), (0.1, -1)])
    patch(part, cloak_sheet(0.16, 0.70, -0.06), 0.056, 0.046, SAND, [(-1, -0.1), (1, 0.25), (-0.5, 1), (0.4, 1), (-0.2, -1), (0.55, -1)], stripes=("#d0a36c", [-0.62, -0.2, 0.22, 0.64]))
    patch(part, cloak_sheet(0.92, 0.54, 0.12), 0.047, 0.050, LILAC, [(-1, 0.3), (-1, -0.45), (1, 0.0), (0.2, 1), (0.1, -1)], dots=("#cfc4e6", [(-0.45, 0.42, 0.0105), (0.4, 0.5, 0.009), (0.02, -0.08, 0.0115), (-0.5, -0.55, 0.009), (0.52, -0.5, 0.0105)]))
    patch(part, cloak_sheet(pi - 0.12, 0.66, -0.12), 0.058, 0.050, MINT, [(-1, 0.1), (1, -0.2), (-0.45, 1), (0.5, 1), (0.0, -1)])
    # a running stitch along the hem, over fold and valley
    n = 28
    for k in range(n):
        a = TAU * (k + 0.5) / n
        stitch(part, cloak_sheet(a, 0.915), 0, 0, 0, 0.040, 0.0105, bends=2, off=0.0050)


# ---------------------------------------------------------------- three jars of fireflies on cords from the hem
IN, UP, BEND = 0.090, 0.032, 0.022  # where a cord ends, in from the lip and up, and where it bends


def build_jars():
    part = Part("mote_jars")
    for a, drop, size, lid, turn in ((-0.62, 0.050, 1.0, TEAL, 0.10), (0.08, 0.075, 1.06, None, -0.05), (0.78, 0.045, 0.95, LILAC, -0.10)):
        hem = cloak_at(a, 1.0)
        o = unit([sin(a), 0, cos(a)])
        top = hem - o * 0.024
        neck = np.array([top[0], hem[1] - drop, top[2]])
        side = np.array([o[2], 0, -o[0]])
        axis = unit(np.array([0, 1.0, 0]) + side * turn)
        F = np.array([side - axis * np.dot(side, axis), axis, np.cross(unit(side - axis * np.dot(side, axis)), axis)])
        F[0], F[2] = unit(F[0]), unit(F[2])
        s = size
        base = neck - axis * 0.082 * s
        seg = 16
        prof = [(0, 0), (0.028, 0), (0.0355, 0.008), (0.0385, 0.027), (0.0365, 0.046), (0.0285, 0.058), (0.0235, 0.063)]
        mid = base + axis * 0.03 * s

        def amber(p, n, k, mid=mid, axis=axis, s=s):
            y = np.dot(p - mid, axis) / s
            c = mix("#ffe9a6", "#ffb84a", smooth(0.002, 0.014, abs(y)))
            c = mix(c, "#ef9a34", smooth(0.018, 0.031, -y))
            return mix(c, "#f3a640", smooth(0.02, 0.032, y))

        part.lathe([(r * s, y * s) for r, y in prof], amber, seg, base, F, out=mid, glow=1)
        # the lid: a scrap of cloth tied down, or a round of brown bark
        if lid:
            cap = [(0.0335, 0.0535), (0.0365, 0.0545), (0.0288, 0.0665), (0.0308, 0.072), (0.024, 0.0795), (0, 0.082)]
            hi = mix(lid, "#ffffff", 0.22)
            rows = [[base + (np.array([sin(TAU * i / seg) * r * (1 + (0.07 * (i % 2 == 0) if j < 2 else 0)), y, cos(TAU * i / seg) * r]) * s) @ F for i in range(seg)] for j, (r, y) in enumerate(cap)]
            part.grid(rows, lambda p, n, k: mix(mix(lid, "#28305a", 0.25), hi, k // seg / 4), mid, closed=True, ink=lambda p, b=base, x=axis, s=s: not 0.0670 < np.dot(p - b, x) / s < 0.0715)  # (no line from under the string: it looks down, and would lie over it)
            ring = [base + (np.array([sin(TAU * i / 12) * 0.0300, 0.0667, cos(TAU * i / 12) * 0.0300]) * s) @ F for i in range(12)]
            part.tube(ring, 0.0032, CREAM, sides=4, closed=True, ink=0)
        else:
            cap = [(0, 0.0575), (0.0325, 0.0585), (0.0338, 0.071), (0.0300, 0.078), (0, 0.080)]
            part.lathe([(r * s, y * s) for r, y in cap], lambda p, n, k: mix("#7a4a2c", "#b57a48", 0.35 + 0.65 * k // seg / 4), seg, base, F, out=base + axis * 0.068 * s)
        # one bold light on the glass
        for y0, y1, w in ((0.024, 0.046, 0.0046), (0.013, 0.018, 0.0036)):
            P = []
            for j in range(5):
                y = y0 + (y1 - y0) * j / 4
                r = np.interp(y, [q[1] for q in prof[1:]], [q[0] for q in prof[1:]]) + 0.0011
                ww = w * (0.45 if j in (0, 4) else 1)
                for sd in (-1, 1):
                    b = -0.62 + sd * ww / r
                    P.append(base + (np.array([sin(b) * r, y, cos(b) * r]) * s) @ F)
            part.tris(P, [f for j in range(4) for f in ((2 * j, 2 * j + 1, 2 * j + 2), (2 * j + 1, 2 * j + 3, 2 * j + 2))], "#fff8e2", mid, ink=0, glow=1)
        # its cord: out from under the hem, a knot on the lid
        lidtop = base + axis * 0.080 * s
        # it bends in under the hem to the lining: jars and cloak sway each in its own time (js/starkin.js), and a cord that
        # went straight up would come through the cloth. No line round what is up there
        lip = np.array([top[0], hem[1], top[2]])
        cord = [lidtop - axis * 0.004, lidtop + (lip - lidtop) * 0.42 + side * 0.003, lip - o * BEND - [0, 0.012, 0], lip - o * (BEND * 0.45 + IN * 0.55) + [0, UP * 0.3, 0], lip - o * IN + [0, UP, 0]]
        part.tube(cord, 0.0046, "#c79a62", sides=5, caps=False, ink=lambda p, y=hem[1] - 0.004: p[1] < y)
        k = [(0, -0.004), (0.0075, 0.0005), (0.0085, 0.005), (0.005, 0.010), (0, 0.0115)]
        part.lathe(k, "#c79a62", 8, lidtop, F)


# ---------------------------------------------------------------- the brooch: a round beacon lens with one crack
def build_brooch():
    part = Part("mote_brooch")
    n = unit([0, 0.12, 0.993])
    up = unit([0, 0.993, -0.12])
    F = np.array([[1.0, 0, 0], n, -up])  # its axis is n
    at = np.array([0, NECK - 0.005, 0.172])
    prof = [(0, -0.018), (0.044, -0.018), (0.0520, -0.002), (0.0495, 0.0065), (0.0445, 0.0085), (0.0390, 0.0055)]
    part.lathe(prof, lambda p, m, k: mix(BRASS, BRASS_HI, 0.3 + 0.55 * m[1] + 0.25 * m[2]), 26, at, F, out=lambda p: p - at + n * 0.004, glow=0.2, ink=lambda p: np.dot(p - at, up) < 0.026)  # (no line over his chin, which would break it)
    H = lambda r: 0.0035 + 0.0125 * sqrt(max(0, 1 - (r / 0.0405) ** 2))
    dome = [(r, H(r)) for r in (0.0405, 0.034, 0.02, 0)]
    part.lathe(dome, lambda p, m, k: mix("#fff4cd", "#f0c878", (np.linalg.norm(np.cross(p - at, n)) / 0.0405) ** 2.2), 26, at, F, out=at - n, ink=0, glow=0.6)

    def on(x, y, off=0.0012):
        return at + [x, 0, 0] + up * y + n * (H(sqrt(x * x + y * y)) + off)

    line = [(0.0150, 0.0345), (0.0035, 0.0175), (0.0100, 0.0060), (-0.0050, -0.0110), (-0.0015, -0.0205), (-0.0105, -0.0300)]
    wide = [0.0034, 0.0032, 0.0030, 0.0028, 0.0022, 0.0004]
    P = []
    for k, (x, y) in enumerate(line):
        a, b = np.array(line[max(0, k - 1)]), np.array(line[min(len(line) - 1, k + 1)])
        t = unit(b - a)
        for sd in (-1, 1):
            P.append(on(x - t[1] * sd * wide[k], y + t[0] * sd * wide[k]))
    part.tris(P, [f for j in range(len(line) - 1) for f in ((2 * j, 2 * j + 1, 2 * j + 2), (2 * j + 1, 2 * j + 3, 2 * j + 2))], "#8a6a3a", lambda p: n, ink=0, glow=0.2)
    P = []
    for j in range(6):
        a = 2.15 + 0.95 * j / 5
        w = 0.0030 * sin(pi * (j + 0.4) / 5.8) + 0.0006
        for sd in (-1, 1):
            P.append(on(cos(a) * (0.0275 + sd * w), sin(a) * (0.0275 + sd * w)))
    part.tris(P, [f for j in range(5) for f in ((2 * j, 2 * j + 1, 2 * j + 2), (2 * j + 1, 2 * j + 3, 2 * j + 2))], "#ffffff", lambda p: n, ink=0, glow=0.7)


# ---------------------------------------------------------------- the scrap lamp
GLASS = [(0.066, 0.003), (0.080, 0.010), (0.0900, 0.038), (0.0930, 0.074), (0.0870, 0.104), (0.0680, 0.126)]


def ring_path(r, y, n, wob=0.0):
    return [np.array([sin(TAU * i / n) * r, y + wob * sin(3 * TAU * i / n), cos(TAU * i / n) * r]) for i in range(n)]


def build_lamp():
    seg = 24
    glass = Part("scrap_glass")
    # its thick foot: green-blue, dark in the middle, bright at the edge
    glass.lathe([(0.0735, 0.0070), (0.0610, 0.0112), (0, 0.0118)], lambda p, n, k: mix("#4d8f8a", "#e6fff4", smooth(0.050, 0.072, np.hypot(p[0], p[2]))), seg, ink=0, out=(0, -1, 0))
    glass.lathe(GLASS, lambda p, n, k: mix("#fff8e6", "#f6dda8", smooth(0.05, 0.0, p[1])), seg, ink=0)
    part = Part("scrap_lamp")
    part.lathe([(0.0660, 0.0), (0.0750, 0.0040), (0.0722, 0.0085)], lambda p, n, k: mix("#7a4a2c", "#a8b59a", smooth(0.0050, 0.0085, p[1])), seg, ink=0, out=(0, 0.004, 0))
    # his own night-blue cloth round its neck, and the string that holds it
    rows = []
    cloth = [(0.0790, 0.1105), (0.0840, 0.1165), (0.0738, 0.1265), (0.0780, 0.1345), (0.0680, 0.1420)]
    for j, (r, y) in enumerate(cloth):
        rows.append([np.array([sin(TAU * i / seg) * (r + 0.0016 * cos(9 * TAU * i / seg + j)), y + 0.0012 * sin(4 * TAU * i / seg), cos(TAU * i / seg) * (r + 0.0016 * cos(9 * TAU * i / seg + j))]) for i in range(seg)])
    part.grid(rows, lambda p, n, k: mix(mix(DEEP, CLOTH, 0.7 + 0.5 * n[1]), LIGHT, smooth(0.0, 0.9, n[1]) * 0.8), lambda p: p - [0, 0.126, 0] if np.hypot(p[0], p[2]) > 0.068 else np.array([0, p[1] - 0.126, 0]), closed=True, ink=0)
    part.tube(ring_path(0.0762, 0.1265, 15), 0.0035, CREAM, sides=4, closed=True, ink=0)
    # the knot, and one end sticking out
    a = 0.62
    o, sd, y = np.array([sin(a), 0, cos(a)]), np.array([cos(a), 0, -sin(a)]), np.array([0, 1.0, 0])
    kn = o * 0.0840 + y * 0.1265
    part.lathe([(0, -0.012), (0.0095, -0.007), (0.0125, 0), (0.0095, 0.007), (0, 0.012)], mix(CLOTH, LIGHT, 0.5), 7, kn, np.array([o, sd, y]), ink=0)
    end = [(0.004, 0.000, 0.008), (0.026, 0.010, 0.012), (0.046, 0.008, 0.016), (0.064, -0.004, 0.0185)]
    rows = []
    for s, h, w in end:
        c = kn + (sd * 0.80 + o * 0.60) * s + y * h
        rows.append([c + y * w * 0.95 + o * 0.002, c + o * 0.005 - sd * 0.002, c - y * w * 0.95 - o * 0.001])
    for off, col in ((0.0012, CLOTH), (-0.0012, INSIDE)):
        part.grid([[p + unit(o - sd * 0.3) * off for p in r] for r in rows], lambda p, n, k, col=col: mix(col, LIGHT, 0.25 + 0.3 * (k // 3) / 3 if col == CLOTH else 0), lambda p, off=off: (o - sd * 0.3) * off, ink=0)
    for t, l in ((-0.5, 0.030), (0.12, 0.024)):
        part.tube([kn + o * 0.011, kn + o * 0.016 + sd * t * 0.010 - y * l * 0.45, kn + o * 0.012 + sd * t * 0.026 - y * l], 0.0026, CREAM, sides=4, ink=0)
    # the narrow brass collar
    col = [(0.0690, 0.1385), (0.0712, 0.1450), (0.0675, 0.1530), (0.0610, 0.1525), (0.0605, 0.1390)]
    part.lathe(col, lambda p, n, k: mix("#8e6126", "#ffd976", 0.42 + 0.45 * n[1] + 0.3 * smooth(0.140, 0.150, p[1])), seg, ink=0, out=lambda p: np.array([p[0], 0, p[2]]) * (1 if np.hypot(p[0], p[2]) > 0.065 else -1) + [0, (p[1] - 0.146) * 5, 0])
    # a thick bent wire, fallen to one side
    yaw, lean = -0.30, 0.52
    X, Z = np.array([cos(yaw), 0, -sin(yaw)]), np.array([sin(yaw), 0, cos(yaw)])
    arch = []
    for k in range(11):
        t = pi * k / 10
        h, x = sin(t) * 0.112, -cos(t) * (0.0755 + 0.004 * sin(t))
        h += 0.004 * sin(2.4 * t)
        arch.append(X * x + y * (0.1455 + h * cos(lean)) - Z * h * sin(lean))
    part.tube(arch, 0.0062, lambda p, n, k: mix("#8a5a3a", "#e0ab78", smooth(0.1, 1.0, n[1]) * 0.85), sides=6, ink=0)
    for sgn in (-1, 1):
        part.lathe([(0, -0.0075), (0.0085, -0.0045), (0.0100, 0.0005), (0.0070, 0.0060), (0, 0.0075)], "#96643f", 7, X * sgn * 0.0745 + y * 0.1455, np.array([Z, X, y]), ink=0)
    # a stub of honey candle that has gone out (its wax has the glow there is to turn up, as the code's wick)
    cx, cz = -0.022, 0.012
    part.lathe([(0.0280, 0.012), (0.0262, 0.046), (0.0225, 0.0515), (0, 0.0490)], lambda p, n, k: mix("#b06a08", "#f5b414", smooth(0.010, 0.050, p[1])), 12, (cx, 0, cz), ink=0, glow=1)
    part.tube([(cx, 0.047, cz), (cx + 0.001, 0.056, cz), (cx + 0.007, 0.0645, cz + 0.001)], 0.0039, "#1c140e", sides=5, ink=0)
    # one bold light on the glass
    for a0, y0, y1, w in ((-0.36, 0.044, 0.099, 0.0076), (-0.36, 0.026, 0.0345, 0.0058)):
        P = []
        for j in range(7):
            v = j / 6
            yy = y0 + (y1 - y0) * v
            r = np.interp(yy, [q[1] for q in GLASS], [q[0] for q in GLASS]) + 0.0016
            ww = w * sqrt(max(0.05, 1 - abs(2 * v - 1) ** 4))
            for s in (-1, 1):
                b = a0 + s * ww / r
                P.append((sin(b) * r, yy, cos(b) * r))
        part.tris(P, [f for j in range(6) for f in ((2 * j, 2 * j + 1, 2 * j + 2), (2 * j + 1, 2 * j + 3, 2 * j + 2))], "#fffaf0", (0, 0.07, 0), ink=0)
    # the letter: folded, one corner curling, tied with a scrap of lilac. It stands on the candle, its head well over the rim
    note = Part("scrap_note")
    c0, ex = np.array([-0.006, 0.0, -0.006]), unit([0.95, -0.12, 0.20])
    ez = unit(np.cross(ex, unit([0.12, 0.97, -0.10])))
    ey = np.cross(ez, ex)

    FOOT, CUT = 0.034 / 0.150, (0.60, 0.80)  # it ends in the neck, clear of the candle; where the corner is turned over

    def sheet(u, v, side):
        x, yy = (u - 0.5) * 0.074, v * 0.150
        z = 0.010 * (1 - abs(2 * u - 1) ** 1.5) * side * (0.55 + 0.45 * v) + 0.004 * sin(v * 3)
        return c0 + ey * (0.072 + yy) + ex * x + ez * z

    us, vs2 = (0, 0.30, CUT[0], 1), (FOOT, 0.46, CUT[1], 1)
    for side, hue in ((1, "#fff6df"), (-1, "#ecd9b4")):
        P = [[sheet(*((CUT[0] / 2 + 0.5, CUT[1] / 2 + 0.5) if u == v == 1 else (u, v)), side) + ez * side * 0.0012 for u in us] for v in vs2]
        note.grid(P, lambda p, n, k, hue=hue, side=side: mix(hue, "#d9c298", 0.55 if side > 0 and k % 4 == 0 else 0.0), lambda p, side=side: ez * side, ink=0)
    # the corner, rolled over to the front: its warmer inside shows, darkest where it turns
    A, C = sheet(CUT[0], 1, 1), sheet(1, CUT[1], 1)
    tip = A + C - sheet(1, 1, 1)
    rows = []
    for t, lift, w in ((0, 0.0012, 1), (0.22, 0.0085, 0.86), (0.62, 0.0105, 0.46), (0.95, 0.0060, 0.08)):
        m = (A + C) / 2
        rows.append([m + (tip - m) * t + (A - C) * 0.5 * w * q + ez * lift for q in (1, 0, -1)])
    note.grid(rows, lambda p, n, k: mix("#a9814f", "#e2c492", (0.35, 1.0, 0.85, 0.75)[k // 3]), lambda p: ez, ink=0)
    # a fold right across its back
    fold_ = [[sheet(u, v, -1) - ez * 0.0026 for u in (0.01, 0.30, CUT[0], 0.99)] for v in (0.700, 0.716)]
    note.grid(fold_, "#a98a5c", lambda p: -ez, ink=0)
    # the tie
    P = []
    for u in (0, 0.17, 0.36, 0.64, 0.83, 1):
        for v in (0.600, 0.632):
            P.append(sheet(u, v, 1.0) + ez * 0.0034)
    note.tris(P, [f for j in range(5) for f in ((2 * j, 2 * j + 1, 2 * j + 2), (2 * j + 1, 2 * j + 3, 2 * j + 2))], LILAC, lambda p: ez, ink=0)
    note.grid([[sheet(u, v, -1.0) - ez * 0.0030 for u in (0, 0.30, CUT[0], 1)] for v in (0.600, 0.632)], LILAC, lambda p: -ez, ink=0)  # and round behind
    m = sheet(0.5, 0.62, 1.0) + ez * 0.006
    for s in (-1, 1):
        up, wide = unit(ex * s * 0.80 + ey * 0.62), unit(-ex * s * 0.62 + ey * 0.80)  # two loops that stand up, two ends that hang
        loop = [m, m + up * 0.010 + wide * 0.0050, m + up * 0.0175 + wide * 0.0040, m + up * 0.0205, m + up * 0.0165 - wide * 0.0045, m + up * 0.008 - wide * 0.0042]
        loop = [q + ez * 0.004 * (k > 0) for k, q in enumerate(loop)]
        note.tris(loop, [(0, k, k + 1) for k in range(1, 5)], lambda p, n, k: mix(LILAC, "#ffffff", 0.05 + 0.25 * (k in (2, 3))), lambda p: ez, ink=0)
        end = [m - ex * s * 0.001, m + ex * s * 0.004 - ey * 0.001, m + ex * s * 0.0135 - ey * 0.021, m + ex * s * 0.0065 - ey * 0.0235]
        note.tris([q + ez * 0.001 for q in end], [(0, 1, 2), (0, 2, 3)], mix(LILAC, "#5b4a86", 0.15), lambda p: ez, ink=0)
    note.tris([m + ex * 0.005 + ez * 0.006, m + ey * 0.006 + ez * 0.006, m - ex * 0.005 + ez * 0.006, m - ey * 0.006 + ez * 0.006], [(0, 1, 2), (0, 2, 3)], mix(LILAC, "#5b4a86", 0.35), lambda p: ez, ink=0)


def main():
    for f in (build_skull, build_hood, build_cowl, build_cloak, build_jars, build_brooch, build_lamp):
        f()
    out = {}
    for name, p in parts.items():
        keep, verts, index = {}, [], []
        for i in p.i:  # corners that are alike in everything are one
            k = tuple(np.round(p.v[i], 6))
            if k not in keep:
                keep[k] = len(verts)
                verts.append([float(x) for x in k])
            index.append(keep[k])
        ink = np.array([verts[i][9] for i in index]).reshape(-1, 3)
        assert (ink.min(1) == ink.max(1)).all(), name
        out[name] = {"verts": verts, "indices": index}
        print(f"{name}: {len(index) // 3} triangles ({int(ink[:, 0].sum())} inked), {len(verts)} corners")
    WORK.mkdir(parents=True, exist_ok=True)
    (WORK / "parts.json").write_text(json.dumps(out))
    subprocess.run(["node", str(HERE / "pack.mjs"), str(WORK)], check=True)


if __name__ == "__main__":
    main()
