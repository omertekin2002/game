"""Starseed Isle, the gates of the lands: the root-gate and its earth, soft earth, the hookbloom, the tide stone and the
bit of wall a Lamp Log stands in. Every surface is made here from curves and numbers, in metres, Y up, front +Z.
Run from the game root:  python3 tools/art/gates/build.py   (writes assets/models/kit_gates.glb)"""

import json
import subprocess
import sys
from functools import lru_cache
from math import atan2, cos, exp, hypot, pi, sin, sqrt, tau
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

V = np.array
parts = {}


# ------------------------------------------------------------------------------------------------ colour, small numbers
@lru_cache(None)
def rgb(s):
    a = V(list(bytes.fromhex(s))) / 255
    return np.where(a > 0.04045, ((a + 0.055) / 1.055) ** 2.4, a / 12.92)


def col(c):
    return rgb(c) if isinstance(c, str) else V(c, float)


def mix(a, b, t):
    t = np.clip(t, 0, 1)
    t = t[..., None] if np.ndim(t) else float(t)
    return (1 - t) * col(a) + t * col(b)


def ss(a, b, x):
    x = np.clip((x - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


def unit(v):
    return v / (np.linalg.norm(v) + 1e-12)


def hash1(i):
    h = sin(i * 12.9898 + 4.137) * 43758.5453
    return h - np.floor(h)


def turn(ax, a):
    c, s, k = cos(a), sin(a), {"x": 0, "y": 1, "z": 2}[ax]
    m, i, j = np.eye(3), (k + 1) % 3, (k + 2) % 3
    m[i, i] = m[j, j] = c
    m[i, j], m[j, i] = -s, s
    return m


def bumps(p, seed, f):
    """soft noise, about -1 to 1"""
    p = V(p, float)
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    s = seed * 1.7
    return (np.sin(f * x + s) * np.cos(f * 1.13 * z - s * 0.7) + np.sin(f * 0.9 * y + 2.1 * s + f * 0.6 * z) + np.cos(f * 0.8 * (x - y) + s)) / 2.6


class Curve:
    """a centripetal Catmull-Rom line through rows of numbers, the first three a place (as three.js draws it)"""

    def __init__(self, rows, even=True):
        self.r = V(rows, float)
        self.n = len(rows) - 1
        self.t = np.linspace(0, 1, 401)
        P = V([self.raw(t) for t in self.t])
        d = np.linalg.norm(np.diff(P[:, :3], axis=0), axis=1)
        self.len = d.sum()
        self.s = np.concatenate([[0], np.cumsum(d)]) / d.sum()

    def raw(self, t):
        r, n = self.r, self.n
        i = min(n - 1, int(t * n))
        w = t * n - i
        b, c = r[i], r[i + 1]
        a = r[i - 1] if i else 2 * b - c
        d = r[i + 2] if i + 2 <= n else 2 * c - b
        d0, d1, d2 = [max(1e-4, np.linalg.norm((q - p)[:3])) ** 0.5 for p, q in ((a, b), (b, c), (c, d))]
        t1 = ((b - a) / d0 - (c - a) / (d0 + d1) + (c - b) / d1) * d1
        t2 = ((c - b) / d1 - (d - b) / (d1 + d2) + (d - c) / d2) * d1
        return b + t1 * w + (-3 * b + 3 * c - 2 * t1 - t2) * w**2 + (2 * b - 2 * c + t1 + t2) * w**3

    def __call__(self, s):
        return self.raw(float(np.interp(s, self.s, self.t)))


# ------------------------------------------------------------------------------------------------ meshes
class Mesh:
    def __init__(self):
        self.p, self.c, self.g, self.i, self.t, self.n = [], [], [], [], [], []

    def pt(self, p, c, ink=0, glow=0, n=None):
        self.p.append(V(p, float))
        self.c.append(col(c))
        self.g.append(float(glow))
        self.i.append(float(ink))
        self.n.append(n)
        return len(self.p) - 1

    def row(self, P, C, ink=0, glow=0):
        return [self.pt(p, C[k] if isinstance(C, list) else C, ink, glow) for k, p in enumerate(P)]

    def join(self, a, b, wrap=True):
        n = max(len(a), len(b))
        for i in range(n if wrap else n - 1):
            j = (i + 1) % n
            l, r, t, u = a[i % len(a)], a[j % len(a)], b[i % len(b)], b[j % len(b)]
            if l != r:
                self.t.append([l, r, t])
            if t != u:
                self.t.append([r, u, t])

    def loft(self, rings, colors, ink=1, glow=0, wrap=True, start=None, end=None, out=None):
        """rings: lists of points; colors: a colour, or one for a ring, or one for a point; start/end: a (point, colour) that closes it"""
        k0, prev, mids = len(self.t), None, []
        if start:
            prev = [self.pt(start[0], start[1], ink, glow)]
        for r, R in enumerate(rings):
            c = colors[r] if isinstance(colors, list) else colors
            ids = self.row(R, c, ink, glow)
            if prev:
                self.join(prev, ids, wrap)
            prev = ids
        if end:
            self.join(prev, [self.pt(end[0], end[1], ink, glow)], wrap)
        self.face_out(k0, out)
        return self

    def face_out(self, k0, out=None):
        """turn the triangles made since k0 outward: away from the middle of what they enclose, or toward `out`"""
        T = V(self.t[k0:])
        P = V(self.p)
        a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
        n = np.cross(b - a, c - a)
        if out is None:
            m = P[np.unique(T)].mean(0)
            v = np.einsum("ij,ij->i", a - m, n).sum()
        else:
            v = (n @ V(out, float)).sum()
        if v < 0:
            self.t[k0:] = [[x, z, y] for x, y, z in self.t[k0:]]

    def add(self, m, at=(0, 0, 0), R=None, s=1, ink=None):
        k, R = len(self.p), np.eye(3) if R is None else R
        for p, c, g, i in zip(m.p, m.c, m.g, m.i):
            self.pt(R @ (p * s) + V(at), c, i if ink is None else ink, g, None if m.n[len(self.p) - k] is None else R @ m.n[len(self.p) - k])
        self.t += [[x + k for x in f] for f in m.t]
        return self

    def tube(self, rows, sides, steps, color, ink=1, flat=1, shape=None, tip=True, s0=0, s1=1, side0=(1, 0, 0), bare=0):
        """a tapering limb along rows [x, y, z, r]; color(k, a, p, n) -> a colour; shape(k, a) -> a factor on its radius"""
        c = Curve(rows)
        rings, cols, side = [], [], V(side0, float)
        for j in range(steps + 1):
            k = s0 + (s1 - s0) * j / steps
            q, q1, q0 = c(k), c(min(1, k + 0.01)), c(max(0, k - 0.01))
            t = unit((q1 - q0)[:3])
            side = unit(side - t * (side @ t))
            up = np.cross(t, side)
            R, C = [], []
            for i in range(sides):
                a = tau * i / sides
                d = side * cos(a) + up * sin(a) * flat
                p = q[:3] + d * q[3] * (shape(k, a) if shape else 1)
                R.append(p)
                C.append(color(k, a, p, unit(d)))
            rings.append(R)
            cols.append(C)
        q = c(s1)
        e = (q[:3] + unit((q - c(s1 - 0.02))[:3]) * q[3] * 0.55, color(1, 0, q[:3], V([0, 0, 0]))) if tip else None
        # (faced ring by ring: outward from the middle of the first two)
        k0 = len(self.t)
        if bare:
            self.loft(rings[: bare + 1], cols[: bare + 1], 0)
            k1 = len(self.t)
            self.loft(rings[bare:], cols[bare:], ink, end=e)
            a, b, d = [self.p[x] for x in self.t[k1]]
            if np.cross(b - a, d - a) @ (a - c(s0 + (s1 - s0) * bare / steps)[:3]) < 0:
                self.t[k1:] = [[x, z, y] for x, y, z in self.t[k1:]]
            rest = self.t[k1:]
            del self.t[k1:]
        else:
            self.loft(rings, cols, ink, end=e)
            rest = []
        a, b, d = [self.p[x] for x in self.t[k0]]
        if np.cross(b - a, d - a) @ (a - c(s0)[:3]) < 0:
            self.t[k0:] = [[x, z, y] for x, y, z in self.t[k0:]]
        self.t += rest
        return self

    def top(self, x, y, axis=2):
        """how far out along `axis` the surface lies at (x, y): z of the front, or y (axis 1: x and z given) of the top"""
        if not hasattr(self, "_T") or len(self._T) != len(self.t):
            self._P, self._T = V(self.p), V(self.t)
        u, v = (0, 1) if axis == 2 else (0, 2)
        A, B, C = [self._P[self._T[:, k]] for k in range(3)]
        d = (B[:, v] - C[:, v]) * (A[:, u] - C[:, u]) + (C[:, u] - B[:, u]) * (A[:, v] - C[:, v])
        d = np.where(abs(d) < 1e-12, 1e-12, d)
        a = ((B[:, v] - C[:, v]) * (x - C[:, u]) + (C[:, u] - B[:, u]) * (y - C[:, v])) / d
        b = ((C[:, v] - A[:, v]) * (x - C[:, u]) + (A[:, u] - C[:, u]) * (y - C[:, v])) / d
        c = 1 - a - b
        ok = (a > -1e-6) & (b > -1e-6) & (c > -1e-6)
        if not ok.any():
            return None
        return (a * A[:, axis] + b * B[:, axis] + c * C[:, axis])[ok].max()

    def ribbon(self, base, pts, width, color, lift=0.005, glow=0, axis=2, caps=True, dome=0.0):
        """a strip w wide along the 2-D line pts, laid on the surface of `base`, round at its ends; width may be a function of 0..1"""
        pts = V(pts, float)
        n = len(pts)
        W = width if callable(width) else (lambda k: width)
        rows = []
        for i, q in enumerate(pts):
            d = unit(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])
            o = V([-d[1], d[0]]) * W(i / (n - 1)) / 2
            rows.append([q + o, q, q - o] if dome else [q + o, q - o])
        if caps:
            for end in (0, -1):
                d = unit(pts[1] - pts[0]) * -1 if end == 0 else unit(pts[-1] - pts[-2])
                w = W(0 if end == 0 else 1) / 2
                o = V([-d[1], d[0]]) * w * (1 if end else -1)
                for a in (0.55, 1.1):
                    e = pts[end] + d * w * sin(a)
                    r = [e + o * cos(a), e, e - o * cos(a)] if dome else [e + o * cos(a), e - o * cos(a)]
                    rows.append(r) if end else rows.insert(0, r)
        k0, prev = len(self.t), None
        for r in rows:
            ids = []
            for j, q in enumerate(r):
                h = base.top(q[0], q[1], axis)
                h = (h if h is not None else self._last) + lift + (dome if len(r) == 3 and j == 1 else 0)
                self._last = h - lift
                ids.append(self.pt((q[0], q[1], h) if axis == 2 else (q[0], h, q[1]), color(q, h) if callable(color) else color, 0, glow))
            if prev:
                self.join(prev, ids, False)
            prev = ids
        self.face_out(k0, (0, 0, 1) if axis == 2 else (0, 1, 0))
        return self

    def patch(self, P, T, C, target, ink=1, glow=0.0, err=0.05, wn=0.02, wc=0.10, lock=False, out=None, N=None):
        """a finely woven surface (points, triangles, colours), thinned to about `target` triangles by the kit pipeline's own
        simplifier. It keeps the smooth normals of the fine weave, so that few triangles still shade as one round form"""
        P, T = np.asarray(P, float), np.asarray(T, int)
        C = np.broadcast_to(col(C), P.shape)
        a, b, c = P[T].transpose(1, 0, 2)
        n = np.cross(b - a, c - a)
        m = P[np.unique(T)].mean(0)
        if out is not False and (np.einsum("ij,ij->i", a - m, n).sum() if out is None else (n @ V(out, float)).sum()) < 0:
            T, n = T[:, ::-1], -n
        if N is None:
            N = np.zeros_like(P)
            for j in range(3):
                np.add.at(N, T[:, j], n)
            N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
        T = thin(P, T, N, C, target, err, wn, wc, lock) if target < len(T) else T
        used, inv = np.unique(T, return_inverse=True)
        k = len(self.p)
        for v in used:
            self.pt(P[v], C[v], ink, glow if np.isscalar(glow) else glow[v], N[v])
        self.t += (inv.reshape(-1, 3) + k).tolist()
        return self

    def save(self, name):
        used = np.unique(V(self.t))
        at = {int(v): k for k, v in enumerate(used)}
        p = V(self.p)[used]
        t = V([[at[x] for x in f] for f in self.t])
        a, b, c = p[t].transpose(1, 0, 2)
        area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
        t = t[area > 1e-9]
        a, b, c = p[t].transpose(1, 0, 2)
        fn = np.cross(b - a, c - a)
        fn /= np.linalg.norm(fn, axis=1)[:, None]
        acc = np.zeros_like(p)
        for j in range(3):   # each corner counts by its angle
            u, v = p[t[:, (j + 1) % 3]] - p[t[:, j]], p[t[:, (j + 2) % 3]] - p[t[:, j]]
            w = np.arccos(np.clip(np.einsum("ij,ij->i", u, v) / np.linalg.norm(u, axis=1) / np.linalg.norm(v, axis=1), -1, 1))
            np.add.at(acc, t[:, j], fn * w[:, None])
        _, same = np.unique(np.round(p, 5), axis=0, return_inverse=True)   # (points in one place share a normal)
        same = same.ravel()
        whole = np.zeros((same.max() + 1, 3))
        np.add.at(whole, same, acc)
        acc = whole[same]
        n = V([unit(acc[k]) if self.n[v] is None else self.n[v] for k, v in enumerate(used)])
        i = V(self.i)[used]
        assert np.isfinite(n).all() and np.isfinite(p).all()
        assert not np.ptp(i[t], axis=1).any(), name
        c = np.clip(V(self.c)[used], 0, 1)
        parts[name] = dict(p=p.tolist(), n=n.tolist(), c=c.tolist(), g=V(self.g)[used].tolist(), i=i.tolist(), t=t.tolist())
        print(f"{name:20} {len(t):5} tris {len(p):5} verts  ink {int(i[t[:, 0]].sum()):5}  {p.min(0).round(2)} {p.max(0).round(2)}", flush=True)


def ico(sub):
    f = (1 + sqrt(5)) / 2
    P = [unit(V(p, float)) for p in [(-1, f, 0), (1, f, 0), (-1, -f, 0), (1, -f, 0), (0, -1, f), (0, 1, f), (0, -1, -f), (0, 1, -f), (f, 0, -1), (f, 0, 1), (-f, 0, -1), (-f, 0, 1)]]
    T = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(sub):
        mid, U = {}, []

        def m(a, b):
            k = (min(a, b), max(a, b))
            if k not in mid:
                mid[k] = len(P)
                P.append(unit(P[a] + P[b]))
            return mid[k]

        for a, b, c in T:
            x, y, z = m(a, b), m(b, c), m(c, a)
            U += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
        T = U
    return P, T


ICO = [ico(0), ico(1)]


class Thin:
    """tools/art/gates/pack.mjs --thin: the simplifier, kept running; one mesh a line"""

    def __init__(self):
        self.dir = TemporaryDirectory()
        self.run = subprocess.Popen(["node", str(Path(__file__).resolve().parent / "pack.mjs"), "--thin"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)

    def __call__(self, P, T, N, C, target, err, wn, wc, lock):
        f = self.dir.name + "/mesh.bin"
        with open(f, "wb") as h:
            h.write(np.asarray(P, "<f4").tobytes() + np.hstack([N, C]).astype("<f4").tobytes() + np.asarray(T, "<u4").tobytes())
        self.run.stdin.write(json.dumps(dict(f=f, n=len(P), t=len(T), target=int(target), err=err, w=[wn] * 3 + [wc] * 3, lock=lock)) + "\n")
        self.run.stdin.flush()
        assert self.run.stdout.readline().strip() == "ok"
        return np.fromfile(f + ".out", "<u4").reshape(-1, 3).astype(int)


_thin = []


def thin(*a):
    if not _thin:
        _thin.append(Thin())
    return _thin[0](*a)


@lru_cache(None)
def sphere(sub=5):
    P, T = ico(sub)
    return V(P), V(T)


def weave(nr, nc, wrap=True):
    """the triangles of nr rows of nc points"""
    i, j = np.meshgrid(np.arange(nr - 1), np.arange(nc if wrap else nc - 1), indexing="ij")
    a, b = i * nc + j, i * nc + (j + 1) % nc
    return np.concatenate([np.stack([a, b, a + nc], -1), np.stack([b, b + nc, a + nc], -1)]).reshape(-1, 3)


def out_to(f, c, D, far, steps=72, near=0.0):
    """how far from c along D the shape f < 0 reaches (its last crossing); 0 where a ray never meets it. c: one point or one a ray"""
    D = np.asarray(D, float)
    c = np.broadcast_to(np.asarray(c, float), D.shape)
    s = np.linspace(near, far, steps)
    F = f(c[:, None] + D[:, None] * s[None, :, None])
    inside = F < 0
    k = steps - 1 - np.argmax(inside[:, ::-1], 1)
    lo, hi = s[k], s[np.minimum(k + 1, steps - 1)]
    for _ in range(9):
        m = (lo + hi) / 2
        q = f((c + D * m[:, None])[:, None])[:, 0] < 0
        lo, hi = np.where(q, m, lo), np.where(q, hi, m)
    return np.where(inside.any(1), lo, 0.0)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def blob(m, f, c, far, color, target, ink=1, sub=5, show=None, **kw):
    """a closed form f(p) < 0 seen whole from c, one smooth skin; color(p, n) -> colours; show(p): faces without a point in it are left out"""
    D, T = sphere(sub)
    P = V(c) + D * out_to(f, c, D, far)[:, None]
    a, b, d = P[T].transpose(1, 0, 2)
    n = np.cross(b - a, d - a)
    N = np.zeros_like(P)
    for j in range(3):
        np.add.at(N, T[:, j], n)
    N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
    if (N * D).sum() < 0:
        N, T = -N, T[:, ::-1]
    C = color(P, N)
    if show is not None:
        T = T[show(P)[T].any(1)]
    m.patch(P, T, C, target, ink, N=N, out=False, **kw)   # (turned the right way above)


def cushion(m, surf, lobes, h, target, seed=0, rim=0.10):
    """moss: a pad with round lobes [(x, y, r)] lying on a surface: surf(x, y) -> points, outward directions. Its rim is a quarter round"""
    n, K = 72, np.concatenate([[1.0, 0.995, 0.97, 0.93, 0.88, 0.80, 0.70], np.linspace(0.58, 0.08, 5)])
    a = np.arange(n) * tau / n
    d = np.stack([np.cos(a), np.sin(a), 0 * a], -1)

    def f(p):
        v = None
        for x, y, r in lobes:
            q = np.hypot(p[..., 0] - x, p[..., 1] - y) - r
            v = q if v is None else smin(v, q, 0.16)
        return v

    R = out_to(f, (0, 0, 0), d, 2.0, 160)
    x, y = (K[:, None] * R * np.cos(a)).ravel(), (K[:, None] * R * np.sin(a)).ravel()
    x, y = np.append(x, 0), np.append(y, 0)
    e = np.append((np.minimum(1, (1 - K)[:, None] * R / rim)).ravel(), 1)
    th = h * np.sqrt(1 - (1 - e) ** 2) * (1 + 0.12 * bumps(np.stack([x, 0 * x, y], -1), seed, 9)) - 0.035 * (e <= 0)
    P, N = surf(x, y)
    P = P + N * th[:, None]
    T = weave(len(K), n)
    last = len(P) - 1
    fan = V([[last - n + i, last - n + (i + 1) % n, last] for i in range(n)])
    k = ss(0.15, 0.95, e)
    C = mix(mix("5f7c45", "8aa662", ss(0.0, 0.4, e)), "b2c87c", 0.75 * k + 0.12 * bumps(P, seed, 7))
    m.patch(P, np.concatenate([T, fan]), C, target, 1, out=N.mean(0), err=0.05, wn=0.004, wc=0.02)


def lump(m, at, r, color, seed, ink=1, sub=1, square=5.0, rough=0.3, keep=None, tilt=None, sy=1.0):
    """a soft lump (a clod, a pebble): a ball pressed a little square, turned any way. color(p, n); keep(p): which of its points
    show (a face with none is left out)"""
    P, T = ICO[sub]
    R = turn("y", seed * 2.399) @ turn("x", seed * 1.31) @ turn("z", seed * 0.77) if tilt is None else tilt
    r = V([r, r, r]) if np.isscalar(r) else V(r)
    pts = []
    for q in P:
        k = 1 / (abs(q) ** square).sum() ** (1 / square)
        k *= 1 + rough * bumps(q, seed, 2.3)
        d = R @ (q * k)
        pts.append(V(at) + d * r * V([1, sy, 1]))
    show = [True if keep is None else keep(p) for p in pts]
    ids = {}
    for t in T:
        if not any(show[k] for k in t):
            continue
        for k in t:
            if k not in ids:
                ids[k] = m.pt(pts[k], color(pts[k], unit(pts[k] - V(at))), ink)
        m.t.append([ids[k] for k in t])


# ------------------------------------------------------------------------------------------------ earth (soft earth, the plug)
CLOD, DRY, HOLLOW, STONE = "84563a", "b98659", "55382a", "c9b48e"


def soil(hill, clods, seed, run=0.024):
    """earth thrown up: the height of a mound `hill` with clods [x, z, r, how much of it shows, longer than wide, turned] sunk in it, all
    one soft skin. -> height(x, z), shade(x, z): 1 on a clod's top, below 0 in the crease round its foot"""

    def both(x, z):
        x, z = np.asarray(x, float), np.asarray(z, float)
        g = hill(x, z)
        h = g + 0.007 * bumps(np.stack([x, 0 * x, z], -1), seed, 13)
        lit = np.zeros_like(g)
        for i, (cx, cz, r, up, long, turned) in enumerate(clods):
            dx, dz = x - cx, z - cz
            u, v = dx * cos(turned) + dz * sin(turned), -dx * sin(turned) + dz * cos(turned)
            t = np.arctan2(v, u)
            q = np.hypot(u / long, v * long) / (r * (1 + 0.09 * np.sin(3 * t + i * 2.1) + 0.05 * np.sin(5 * t + i)))
            y0 = float(hill(V([cx]), V([cz]))[0])
            foot = 0.35 * g + 0.65 * y0   # (a clod lies on the slope, but its top is flatter than the slope)
            c = foot + r * up * (1.55 * np.clip(1 - q**2.5, 0, 1) ** 0.62 - 0.30) + 0.05 * r * bumps(np.stack([x, 0 * x, z], -1), i, 1.6 / r)
            c = np.where(q < 1.02, c, -9)
            w = np.clip(0.5 + 0.5 * (c - h) / run, 0, 1)
            fold = np.exp(-((np.maximum(q - 0.97, 0) / 0.12) ** 2)) * min(1, r / 0.08)
            lit = np.where(w > 0.5, np.clip((c - h) / (0.5 * r * up), 0, 1), lit * (1 - fold) - fold)
            h = np.where(q < 1.02, c * w + h * (1 - w) + run * w * (1 - w), h)
        return h, lit

    return both


def soil_colour(lit, ny, low):
    c = np.broadcast_to(mix(CLOD, DRY, 0.10), (*lit.shape, 3))
    c = mix(c, DRY, 0.95 * ss(0.05, 0.60, lit) * ss(0.35, 0.80, ny))
    c = mix(c, HOLLOW, 0.95 * np.clip(-lit, 0, 1))
    return mix(c, HOLLOW, 0.55 * low)


def pebble(m, at, r, seed, sy=0.74, n=40):
    f = lambda p: (np.abs((p - V(at)) / (V([1.12, sy, 0.95]) * r)) ** 2.3).sum(-1) ** (1 / 2.3) - 1 + 0.06 * bumps((p - V(at)) / r, seed, 2.2)
    blob(m, f, at, r * 1.6, lambda p, n: mix("8b7758", "d3bf97", 0.35 + 0.65 * n[:, 1]), n, sub=4, show=lambda p: p[:, 1] > at[1] - r * 0.3, wn=0.004)


def crumb(m, at, r, seed):
    lump(m, at, r, lambda p, n: mix(CLOD, DRY, 0.35 + 0.65 * n[1]), seed, 0, 0, 2.6, 0.2, sy=0.8)


def limb(m, rows, color, target, ink=1, flat=1.0, side0=(1, 0, 0), nc=14, nr=26, shape=None, **kw):
    """a tapering limb with round ends along rows [x, y, z, r], one smooth skin"""
    c = Curve(rows)
    k = np.linspace(0, 1, nr)
    Q = V([c(x) for x in k])
    T = np.gradient(Q[:, :3], axis=0)
    side, R, C = V(side0, float), [], []
    a = tau * np.arange(nc) / nc
    ends = [(0, -sin(b), cos(b)) for b in (1.45, 1.05, 0.55)] + [(j, 0, 1) for j in range(nr)] + [(nr - 1, sin(b), cos(b)) for b in (0.55, 1.05, 1.45)]
    for j, along, w in ends:
        t = unit(T[j])
        side = unit(side - t * (side @ t))
        up = np.cross(t, side)
        d = side * np.cos(a)[:, None] + up * np.sin(a)[:, None] * flat
        r = Q[j, 3] * w * (shape(k[j], a) if shape else 1)
        P = Q[j, :3] + t * along * Q[j, 3] * 0.9 + d * np.reshape(r, (-1, 1))
        R.append(P)
        C.append(color(k[j], a, P, d / np.linalg.norm(d, axis=1)[:, None]) * np.ones((nc, 1)))
    n = len(R)
    W = np.concatenate([weave(n, nc), [[0, i + 1, i] for i in range(1, nc - 1)], [[(n - 1) * nc, (n - 1) * nc + i, (n - 1) * nc + i + 1] for i in range(1, nc - 1)]])
    m.patch(np.concatenate(R), W, np.concatenate(C), target, ink, **kw)


def blade(m, at, a, l, w, lean, c0, c1, bend=0.6):
    """a thick grass blade or a long leaf: three-sided, so that it shows from everywhere"""
    d = V([sin(a), 0, cos(a)])
    s = V([cos(a), 0, -sin(a)])
    rings, cols = [], []
    for k, wk in ((0, 0.6), (0.4, 1.0), (0.75, 0.75)):
        q = V(at) + V([0, 1, 0]) * l * (k - 0.25 * bend * k * k) + d * l * lean * k * k
        rings.append([q - s * w * wk / 2, q + s * w * wk / 2, q + d * w * 0.3 * wk])
        cols.append(mix(c0, c1, k))
    e = V(at) + V([0, 1, 0]) * l * (1 - 0.25 * bend) + d * l * lean
    m.loft(rings, cols, 1, end=(e, col(c1)))


def leaf(m, at, a, l, w, rise, drop, c0, c1, target=26, thick=0.16):
    """a small rounded leaf, thick enough to show from everywhere"""
    d = V([sin(a), 0, cos(a)])
    rows = [[*(V(at) + d * l * k + V([0, 1, 0]) * l * (rise * k - drop * k * k)), w * (0.16 + 0.84 * sin(pi * min(1, 0.12 + 0.80 * k)) ** 0.9) / 2] for k in (0, 0.2, 0.45, 0.7, 0.88, 1)]
    limb(m, rows, lambda k, t, p, n: mix(c0, c1, ss(-0.2, 0.9, n[:, 1]) * 0.7 + 0.3 * k), target, flat=thick, side0=(cos(a), 0, -sin(a)), nc=12, nr=14, wn=0.004)


def soft_earth():
    m = Mesh()
    rim = lambda a: 0.82 * (1 + 0.055 * np.sin(3 * a + 0.6) + 0.045 * np.sin(5 * a + 2.0) + 0.022 * np.sin(11 * a) + 0.016 * np.sin(17 * a + 1))
    Y = [
        [(0.0, 0.25), (0.035, 0.34), (-0.03, 0.43), (0.025, 0.52), (-0.01, 0.64)],
        [(0.0, 0.25), (-0.07, 0.175), (-0.14, 0.19), (-0.21, 0.10), (-0.29, 0.10)],
        [(0.0, 0.25), (0.075, 0.17), (0.15, 0.20), (0.22, 0.11), (0.31, 0.12)],
    ]
    Y = [V([Curve([(x, 0, z) for x, z in A])(k)[[0, 2]] for k in np.linspace(0, 1, 17)]) for A in Y]
    half = lambda k: 0.047 * (1 - np.clip(k, 0, 1) ** 1.3) * (1 + 0.22 * np.sin(k * 15))   # half as wide as the crack is, along an arm

    def split(x, z):
        """how deep in the crack: 1 in its middle, 0 at its lips, below 0 outside"""
        v = np.full(np.shape(x), -9.0)
        for A in Y:
            for i in range(16):
                p, q = A[i], A[i + 1]
                e = q - p
                t = np.clip(((x - p[0]) * e[0] + (z - p[1]) * e[1]) / (e @ e), 0, 1)
                d = np.hypot(x - p[0] - e[0] * t, z - p[1] - e[1] * t)
                v = np.maximum(v, 1 - d / (half((i + t) / 16) + 0.004))
        return v

    def hill(x, z):
        k = np.hypot(x, z) / rim(np.arctan2(x, z))
        return np.where(k < 1, -0.15 + 0.50 * np.clip(1 - np.clip(k, 0, 1) ** 2.0, 0, 1) ** 0.80, -0.15)

    #        x      z      r     shows long  turned     (its right side in front is nearly bare)
    clods = [(-0.42, 0.33, 0.175, 0.44, 1.10, 0.5), (0.10, -0.26, 0.21, 0.42, 1.12, 0.1), (-0.47, -0.19, 0.155, 0.48, 1.08, 1.1), (0.50, 0.02, 0.155, 0.44, 1.10, 2.0),
             (-0.20, 0.66, 0.110, 0.55, 1.12, 0.2), (0.52, -0.28, 0.115, 0.55, 1.05, 0.7), (-0.64, 0.13, 0.095, 0.50, 1.1, 1.4), (0.41, 0.42, 0.085, 0.50, 1.1, 2.4),
             (-0.22, -0.53, 0.115, 0.55, 1.1, 0.4), (-0.46, 0.55, 0.062, 0.6, 1.1, 2), (0.20, 0.66, 0.058, 0.6, 1.1, 0.5),
             (0.65, 0.17, 0.060, 0.6, 1, 0), (0.26, -0.52, 0.07, 0.55, 1.1, 1), (-0.60, -0.38, 0.06, 0.6, 1, 0), (0.04, 0.74, 0.042, 0.6, 1.1, 1)]
    both = soil(hill, clods, 3)

    def height(x, z):
        h, lit = both(x, z)
        v = split(x, z)
        lip = np.exp(-(((v + 0.55) / 0.5) ** 2)) * (v > -4) * 0.012
        return h + lip - 0.050 * ss(-0.25, 0.8, v), lit

    n, K = 220, np.linspace(0, 1, 84)[1:]
    a = tau * np.arange(n) / n
    r = K[:, None] * rim(a)
    x, z = np.append((np.sin(a) * r).ravel(), 0), np.append((np.cos(a) * r).ravel(), 0)
    y, lit = height(x, z)
    P = np.stack([x, y, z], -1)
    T = np.concatenate([weave(len(K), n), [[len(x) - 1, (i + 1) % n, i] for i in range(n)]])
    e = 0.012
    ny = 1 / np.sqrt(1 + ((height(x + e, z)[0] - y) / e) ** 2 + ((height(x, z + e)[0] - y) / e) ** 2)
    C = soil_colour(lit, ny, ss(0.09, -0.05, y))
    C = mix(C, "3f281c", 0.8 * ss(-0.2, 0.5, split(x, z)))
    m.patch(P, T, C, 880, 1, out=(0, 1, 0), wn=0.006, wc=0.05)
    body = Mesh()
    body.p, body.t = m.p[:], m.t[:]
    # the crack: dark, warmer where the light comes up out of it
    amber = lambda q, h: mix(mix("2c1a12", "a8602c", 0.75 * exp(-((hypot(q[0], q[1] - 0.25) / 0.12) ** 2))), "5a3823", ss(0.30, 0.42, hypot(q[0], q[1] - 0.25)))
    for A in Y:
        m.ribbon(body, A[::2], lambda k: 2 * float(half(V(k))) * 0.92 + 0.004, amber, 0.006, axis=1, caps=False, dome=1e-6)
    g = [(0.036 * sin(t) * (1 + 0.25 * cos(3 * t + 0.4)), 0.032 * cos(t) * (1 + 0.25 * cos(3 * t + 0.4))) for t in tau * np.arange(9) / 9]
    y = max(body.top(0, 0.25, 1), 0) + 0.018
    k0 = len(m.t)
    m.join([m.pt((0, y + 0.006, 0.25), "ffe7a8", 0, 0.9)], [m.pt((u, y - 0.25 * v, 0.25 + v), "ffc868", 0, 0.7) for u, v in g])
    m.face_out(k0, (0, 1, 0))
    # what has rolled off, two pebbles, a sprout pulled up
    for i, (x, z, r) in enumerate([(-0.33, 0.84, 0.040), (0.15, 0.89, 0.032), (0.70, 0.46, 0.043), (-0.84, -0.12, 0.036), (0.50, 0.71, 0.028), (-0.09, 0.80, 0.024), (0.36, 0.77, 0.036), (-0.72, 0.42, 0.028), (0.80, 0.16, 0.026)]):
        crumb(m, (x, r * 0.35, z), r, i + 3)
    pebble(m, (0.62, 0.055, 0.36), 0.078, 4)
    pebble(m, (-0.57, 0.04, 0.55), 0.055, 9, n=32)
    b = V([0.27, float(both(V([0.27]), V([0.46]))[0][0]), 0.46])
    limb(m, [[*(b + V([-0.13, -0.005, 0.055])), 0.008], [*(b + V([-0.06, 0.016, 0.03])), 0.017], [*(b + V([0.0, 0.03, 0.0])), 0.022], [*(b + V([0.065, 0.065, -0.01])), 0.019], [*(b + V([0.11, 0.115, -0.01])), 0.015]],
         lambda k, a, p, n: mix(mix("e2cfa2", "8db455", ss(0.38, 0.60, k)), "f0e2bc", 0.3 * ss(0.2, 0.9, n[:, 1]) * (k < 0.4)), 44, nc=10, wn=0.003)
    leaf(m, b + V([0.11, 0.11, -0.01]), 1.75, 0.125, 0.075, 0.75, 0.75, "6f9a42", "b4d56c")
    leaf(m, b + V([0.108, 0.115, -0.01]), -0.55, 0.115, 0.070, 0.95, 0.85, "6f9a42", "b4d56c")
    m.save("gate_soft_earth")


# ------------------------------------------------------------------------------------------------ the root-gate
BARK, RIDGE, GROOVE, UNDER = "7f5038", "ab774c", "57372a", "6f4a4a"
ROOT = [[0, -1.0, -5.55, 0.86], [0, 0.35, -5.2, 0.8], [0.05, 1.5, -4.35, 0.72], [0.1, 2.02, -3.0, 0.68], [0.05, 2.08, -0.9, 0.69], [-0.05, 2.08, 1.3, 0.7], [-0.03, 1.95, 3.0, 0.74], [0, 1.5, 4.1, 0.86], [0, 0.7, 4.6, 0.92], [0, -0.5, 4.75, 0.88]]
DOOR = dict(hx=0.7, hy=1.1, y=1.14, face=5.86)   # js/props-kit.js ROOT_DOOR
LOBES = [(0.15, 0.72, 0.33), (2.25, 0.56, 0.47), (4.25, 0.50, 0.52)]   # three strands: where, how thick, how far from the middle
# the roots that grow out of it, [x, y, z, r]: a thick one and a thin one at each side of the door, two behind, five where it dives
SIDE = [
    [[-0.30, 1.95, 2.55, 0.20], [-0.74, 1.72, 3.10, 0.27], [-0.99, 1.26, 3.42, 0.28], [-1.02, 0.76, 3.55, 0.26], [-1.10, 0.32, 3.52, 0.25], [-1.22, 0.02, 3.40, 0.22], [-1.32, -0.30, 3.30, 0.14]],
    [[-0.98, 1.72, 3.78, 0.12], [-1.07, 1.32, 4.04, 0.16], [-1.10, 0.86, 4.28, 0.15], [-1.12, 0.46, 4.42, 0.14], [-1.18, 0.18, 4.52, 0.13], [-1.36, 0.0, 4.54, 0.12], [-1.46, -0.25, 4.55, 0.08]],
    [[-0.98, 1.80, 4.55, 0.11], [-1.05, 1.30, 4.78, 0.15], [-1.07, 0.70, 5.02, 0.145], [-1.14, 0.26, 5.24, 0.145], [-1.30, 0.02, 5.36, 0.14], [-1.42, -0.25, 5.42, 0.09]],
    [[0.40, 2.02, 3.30, 0.18], [0.84, 1.70, 3.86, 0.25], [1.05, 1.16, 4.36, 0.26], [1.13, 0.66, 4.74, 0.24], [1.26, 0.26, 4.98, 0.24], [1.45, 0.00, 5.10, 0.21], [1.60, -0.30, 5.16, 0.13]],
    [[0.45, 1.72, 2.80, 0.12], [0.76, 1.34, 3.18, 0.15], [0.88, 0.80, 3.46, 0.145], [0.98, 0.34, 3.54, 0.15], [1.14, 0.03, 3.54, 0.15], [1.28, -0.28, 3.52, 0.10]],
    [[0.18, 1.45, 3.55, 0.16], [0.30, 0.80, 3.62, 0.17], [0.36, 0.30, 3.46, 0.17], [0.40, 0.00, 3.26, 0.16], [0.42, -0.30, 3.12, 0.10]],
    [[-0.22, 1.40, 3.62, 0.14], [-0.34, 0.75, 3.74, 0.15], [-0.42, 0.28, 3.62, 0.15], [-0.48, 0.00, 3.46, 0.14], [-0.50, -0.30, 3.36, 0.09]],
]
TOES = [(0.45, 0.86, 0.25, 0.5), (1.65, 1.08, 0.28, -0.45), (2.75, 1.16, 0.25, 0.4), (3.95, 1.10, 0.27, -0.4), (5.35, 0.92, 0.24, -0.4)]


class Trunk:
    """the great root. Its underside keeps to js/props-kit.js ROOT, whose light runs along there; its top grows thinner toward the far end"""

    KNOTS = [(0.36, 1.0, 0.27, 0.50), (0.655, -1.2, 0.25, 0.55)]   # (along, round, how high, how wide in metres)
    CEN = V([0.0, 1.12, 2.02, 3.22, 4.18, 5.32])   # six broad ridges of bark: the middle of each at u = 0, how high it stands
    AMP = V([1.0, 0.7, 1.15, 0.8, 1.05, 0.75])

    def __init__(self):
        code = Curve([r[:3] for r in ROOT])
        mine = {0: 0.50, 1: 0.50, 2: 0.50, 3: 0.54, 4: 0.63, 5: 0.70, 6: 0.80}
        rows = []
        for k in (0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 5.5):
            t = k / 9
            c, d = code.raw(t), unit(code.raw(t + 0.004) - code.raw(max(0, t - 0.004)))
            down = np.cross(d, V([1.0, 0, 0]))
            down = unit(down) * (1 if down[1] < 0 or (abs(down[1]) < 0.3 and down[2] > 0) else -1)
            i = min(5, int(k))
            r = mine[i] + (mine[i + 1] - mine[i]) * (k - i)
            R = ROOT[i][3] + (ROOT[i + 1][3] - ROOT[i][3]) * (k - i)
            q = c + down * (R * 1.06 - r * 1.04)
            rows.append([*q, r, r, r * 1.04])
        rows += [[0, 1.96, 3.10, 0.84, 0.80, 0.70], [0, 1.90, 3.42, 0.91, 0.84, 0.90], [0, 1.81, 3.74, 0.98, 0.92, 1.62], [0, 1.69, 4.05, 1.03, 1.00, 2.40], [0, 1.54, 4.40, 1.04, 1.12, 2.62], [0, 1.30, 5.0, 1.00, 1.27, 2.45], [0, 1.16, 5.5, 0.92, 1.26, 2.35], [0, 1.14, 5.86, 0.82, 1.17, 2.33]]
        self.c = Curve(rows)
        self.u = np.linspace(0, 1, 301)
        Q = V([self.c(u) for u in self.u])
        self.P, self.R = Q[:, :3], Q[:, 3:]
        T = np.gradient(self.P, axis=0)
        self.T = V([unit(t) for t in T])
        side = V([1.0, 0, 0])
        S = []
        for t in self.T:
            side = unit(side - t * (side @ t))
            S.append(side)
        self.S = V(S)
        self.U = np.cross(self.T, self.S)
        if self.U[150][1] < 0:
            self.U = -self.U
        self.roots = [V(r, float) for r in SIDE]
        cz = -5.06
        for ang, l, r, curl in TOES:
            rows = []
            for out, y, w in ((0.02, 1.62, 0.7), (0.24, 1.08, 1.0), (0.46, 0.56, 1.0), (0.72, 0.22, 0.92), (0.95, 0.03, 0.80), (1.06, -0.14, 0.52), (1.12, -0.34, 0.30)):
                t = ang + curl * max(0, out - 0.4) ** 1.3
                f = out if out < 0.6 else 0.6 + (out - 0.6) * l
                o = self.at(np.interp(y, self.P[:90, 1], self.u[:90]), self.P)   # (round the leg's own middle at that height)
                rows.append([o[0] * ss(0, 1, y) + sin(t) * f, y, (o[2] if y > 0.5 else cz + (o[2] - cz) * ss(0, 0.5, y)) + cos(t) * f, r * w * (0.55 if cos(ang) > 0.5 and y > 1 else 1)])
            self.roots.append(V(rows))
        fine = []
        for r in self.roots:
            c = Curve(r)
            fine.append(V([c(k) for k in np.linspace(0, 1, 15)]))
        self.roots = fine

    def at(self, u, A):
        return np.stack([np.interp(u, self.u, A[:, k]) for k in range(3)], -1)

    def z(self, z):
        return float(np.interp(z, self.P[:, 2], self.u))

    def bark(self, u, a):
        """the broad ridges, turning slowly with the strands: how far out of the smooth form, and 0 on a ridge's back .. 1 in a groove"""
        q = (np.asarray(a) - 1.75 * u + 0.5) % tau - 0.5
        cen = np.concatenate([[self.CEN[-1] - tau], self.CEN, [tau]])
        amp = np.concatenate([[self.AMP[-1]], self.AMP, [self.AMP[0]]])
        edge = (cen[1:] + cen[:-1]) / 2
        i = np.clip(np.searchsorted(edge, q), 1, 6)
        lo, hi = edge[i - 1], edge[i]
        t = np.where(q < cen[i], (cen[i] - q) / (cen[i] - lo), (q - cen[i]) / (hi - cen[i]))
        A = amp[i] * (0.80 + 0.20 * np.sin(u * (9 + 2 * i) + i * 2.1))
        g = np.where(q < cen[i], (amp[i - 1] + amp[i]) / 2, (amp[i] + amp[np.minimum(i + 1, 7)]) / 2)
        far = np.abs(t) ** 3.2
        h = 0.068 * A * (1 - far) - 0.112 * g * far
        # where the root swells to hold the door, each strand parts in two
        fan = ss(0.70, 0.84, u) * (1 - 0.8 * ss(0.94, 1.0, u))
        mid = np.exp(-(((q - cen[i] - 0.10) / 0.105) ** 2)) * fan
        return h * (1 + 0.55 * fan) - 0.115 * mid + 0.05 * fan * (1 - far), np.clip(np.maximum(far**1.5, 0.95 * mid), 0, 1), A

    def shape(self, u, a):
        """how far out, 1 = the plain oval; a: the angle from the top, clockwise seen from the door"""
        low = ss(0.35, 1.0, -np.cos(a)) * (1 - ss(0.72, 0.8, u))
        L = [d * np.cos(a - f - 1.75 * u) + np.sqrt(np.maximum(0.02, r * r - (d * np.sin(a - f - 1.75 * u)) ** 2)) for f, r, d in LOBES]
        k = 16
        v = np.log(sum(np.exp(k * x) for x in L)) / k
        v = 1 + (v - 0.97) * (1 - 0.95 * ss(0.80, 0.985, u))
        v = v * (1 - low * 0.9) + low * 0.9
        for ku, ka, h, w in self.KNOTS:
            du, da = (u - ku) * self.c.len, (a - ka + pi) % tau - pi
            v = v + h * np.exp(-(du * du + (da * 0.75) ** 2) / (w * w) * 1.6) / 0.7
        h, g, A = self.bark(u, a)
        return v + h * (1 - 0.65 * low)

    def near(self, p):
        """the distance to the roots that grow out of it"""
        v = np.full(p.shape[:-1], 9.0)
        for r in self.roots:
            lo, hi = r[:, :3].min(0) - 0.55, r[:, :3].max(0) + 0.55
            on = ((p > lo) & (p < hi)).all(-1)
            if not on.any():
                continue
            q, d = p[on], np.full(on.sum(), 9.0)
            for a, b in zip(r[:-1], r[1:]):
                e = b[:3] - a[:3]
                t = np.clip((q - a[:3]) @ e / (e @ e), 0, 1)
                w = q - a[:3] - t[:, None] * e
                d = np.minimum(d, np.sqrt((w * w).sum(-1)) - a[3] - (b[3] - a[3]) * t)
            v[on] = smin(v[on], d, 0.10)
        return v

    def skin(self, u, a, more=False):
        """the whole root, all that grows out of it run into one form -> points, outward directions (and: how far out of the root itself)"""
        u, a = np.asarray(u, float), np.asarray(a, float)
        c, s, up, R = self.at(u, self.P), self.at(u, self.S), self.at(u, self.U), self.at(u, self.R)
        low = ss(0.0, 0.5, -np.cos(a)) * ss(3.0, 4.3, c[:, 2])
        sa = np.sin(a) * (1 - low) + low * 1.12 * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.45
        d = s * (sa * R[:, 0])[:, None] + up * (np.cos(a) * np.where(np.cos(a) > 0, R[:, 1], R[:, 2]))[:, None]
        d = d * self.shape(u, a)[:, None]
        r0 = np.linalg.norm(d, axis=1)
        D = d / r0[:, None]
        r = r0.copy()
        S = np.linspace(-0.05, 0.95, 60)
        for i in range(0, len(u), 6000):
            j = slice(i, i + 6000)
            q = c[j, None] + D[j, None] * (r0[j, None] + S)[..., None]
            F = smin(np.broadcast_to(S, q.shape[:-1]), self.near(q), 0.19)
            k = S.size - 1 - np.argmax((F < 0)[:, ::-1], 1)
            k1 = np.minimum(k + 1, S.size - 1)
            f0, f1 = np.take_along_axis(F, k[:, None], 1)[:, 0], np.take_along_axis(F, k1[:, None], 1)[:, 0]
            r[j] = r0[j] + S[k] + (S[1] - S[0]) * np.clip(f0 / np.minimum(f0 - f1, -1e-6), 0, 1)
        P = c + D * r[:, None]
        return (P, D, r - r0) if more else (P, D)


def rootgate():
    m, T = Mesh(), Trunk()
    # ---- the root with all that grows out of it, one skin
    nu, na = 250, 170
    us = np.concatenate([np.linspace(0, T.z(2.6), 120)[:-1], np.linspace(T.z(2.6), T.z(5.80), nu - 119)])
    ang = tau * np.arange(na) / na
    U, A = [q.ravel() for q in np.meshgrid(us, ang, indexing="ij")]
    P, D, out = T.skin(U, A, True)
    soft = out.reshape(nu, na)   # (where a side root stands clear of the trunk the rays jump: run it over)
    for _ in range(5):
        soft = (np.roll(soft, 1, 1) + 2 * soft + np.roll(soft, -1, 1)) / 4
        soft[1:-1] = (soft[:-2] + 2 * soft[1:-1] + soft[2:]) / 4
    P, out = P + D * (soft.ravel() - out)[:, None], soft.ravel()
    G = P.reshape(nu, na, 3)
    N = np.cross(np.gradient(G, axis=0), np.roll(G, -1, 1) - np.roll(G, 1, 1)).reshape(-1, 3)
    N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
    N *= np.sign((N * D).sum())
    h, groove, amp = T.bark(U, A)
    on = ss(0.03, 0.16, out)   # (1 where a side root covers the bark)
    y = P[:, 1]
    down = ss(0.1, 0.9, -N[:, 1])
    C = mix(mix(BARK, RIDGE, (0.10 + 0.70 * amp) * (1 - groove) ** 2.2), GROOVE, ss(0.35, 1.0, groove))
    own = mix(np.broadcast_to(col(BARK), P.shape), RIDGE, 0.75 * ss(-0.1, 0.9, N[:, 1] + 0.35 * bumps(P, 2, 4)) + 0.10)
    C = mix(C, own, on)
    C = mix(C, GROOVE, 0.75 * np.exp(-(((out - 0.045) / 0.035) ** 2)) * (P[:, 2] > 2))   # (the fold where it leaves the trunk)
    C = mix(C, mix(UNDER, GROOVE, 0.5 * groove * (1 - on)), 0.85 * down * (1 - 0.5 * ss(3.2, 4.0, P[:, 2])))
    C = mix(mix(C, "5c3d34", 0.45), C, ss(-0.15, 0.45, y))
    C = mix(C, "50342c", 0.55 * ss(5.6, 5.8, P[:, 2]))
    m.patch(P, weave(nu, na), C, 1960, 1, N=N, wn=0.045, wc=0.07)
    # ---- its knots: a ring of bark round a dark eye
    for ku, ka, hh, w in T.KNOTS:
        at = lambda du, da: T.skin(V([ku + du]), V([ka + da]))[0][0]
        o, e1, e2 = at(0, 0), unit(at(0.01, 0) - at(-0.01, 0)), unit(at(0, 0.12) - at(0, -0.12))
        n = np.cross(e1, e2)
        n = unit(n if n @ T.skin(V([ku]), V([ka]))[1][0] > 0 else -n)
        rows, cc = [], []
        for r, up, c in ((0.255, -0.06, GROOVE), (0.215, 0.016, BARK), (0.160, 0.034, RIDGE), (0.112, 0.012, GROOVE), (0.070, 0.028, "9a6843")):
            rows.append([o + (e1 * cos(tau * i / 13) * 1.25 + e2 * sin(tau * i / 13)) * r * (1 + 0.06 * sin(3 * tau * i / 13 + ku * 9)) + n * up for i in range(13)])
            cc.append(col(c))
        k1 = len(m.t)
        m.loft(rows, cc, 0, end=(o + n * 0.034, "a06d47"))
        m.face_out(k1, n)
    # ---- the door: five bowed boards with dark joints
    B = DOOR
    ex, ey = B["hx"] + 0.09, B["hy"] + 0.09
    xs = [-ex, -0.42, -0.14, 0.14, 0.42, ex]
    H = lambda x: ey * sqrt(max(0.0, 1 - (x / ex) ** 2))
    for i in range(5):
        a, b = xs[i] + (0.014 if i else 0), xs[i + 1] - (0.014 if i < 4 else 0)
        rows, cc = [], []
        for f in (0, 0.18, 0.5, 0.82, 1):
            x = a + (b - a) * f
            z = B["face"] - 0.012 + 0.030 * sin(pi * min(1, max(0, f)))
            rows.append([(x, B["y"] + H(x) * t, z) for t in (-1, -0.35, 0.35, 0.78, 1)])
            e = mix("8a5a3c", "b98253", [0.55, 0.25, 0.62, 0.35, 0.5][i])
            e = mix(e, GROOVE, 0.42 if f in (0, 1) else 0)
            cc.append([mix(e, "5a382c", s) for s in (0.35, 0.05, 0, 0.35, 0.75)])
        m.loft(rows, cc, 0, wrap=False, out=(0, 0, 1))
    for x in xs[1:5]:
        m.loft([[(x + e, B["y"] + H(x) * t, B["face"] - 0.022) for t in (-1, 1)] for e in (-0.02, 0.02)], "3b241a", 0, wrap=False, out=(0, 0, 1))
    # ---- and the one thick round root that is its lip: its feet swell and go into the ground
    n, k = 34, 9
    t, b = [q.ravel() for q in np.meshgrid(tau * np.arange(n) / n, tau * np.arange(k) / k, indexing="ij")]
    wx, wy = B["hx"] + 0.15, B["hy"] + 0.15
    o = np.stack([np.sin(t) * wx, B["y"] + np.cos(t) * wy, 0 * t + B["face"] - 0.005], -1)
    d = np.stack([np.sin(t) / wx, np.cos(t) / wy, 0 * t], -1)
    d /= np.linalg.norm(d, axis=1)[:, None]
    foot = ss(0.75, 0.05, o[:, 1])
    r = 0.163 * (1 + 0.08 * np.sin(2 * t + 0.8) + 0.05 * np.sin(5 * t) + 0.05 * np.sin(3 * t + 2 * b))
    cb, sb = np.cos(b), np.sin(b)
    big = r * (1 + foot * np.where(cb > 0, cb, 0) * (0.55 + 2.0 * np.clip(-np.cos(t), 0, 1) ** 4))
    P = o + d * (cb * big)[:, None] + V([0, 0, 1]) * (sb * r * (1 + 0.12 * foot))[:, None]
    c = mix(BARK, RIDGE, 0.12 + 0.72 * ss(0.05, 1, sb + 0.25 * cb) + 0.16 * np.sin(3 * t + b))
    c = mix(c, GROOVE, 0.5 * ss(0.3, 1, -cb))
    c = mix(mix(c, "5c3d34", 0.5), c, ss(-0.15, 0.5, P[:, 1]))
    m.patch(P, np.concatenate([weave(n, k), V([[(n - 1) * k + j, (n - 1) * k + (j + 1) % k, j] for j in range(k)]), V([[(n - 1) * k + (j + 1) % k, (j + 1) % k, j] for j in range(k)])]), c, 9999, 1, wn=0.010, wc=0.03)
    # ---- moss lying over it, two mushrooms
    def lie(u0, a0):
        R = float(np.interp(u0, T.u, T.R[:, 0]))
        return lambda x, y: T.skin(u0 + x / T.c.len, a0 + y / R)

    cushion(m, lie(T.z(4.78), -0.22), [(0.02, 0.10, 0.30), (-0.14, 0.42, 0.20), (0.14, -0.30, 0.24), (-0.20, -0.26, 0.25)], 0.13, 180, 1, 0.20)
    cushion(m, lie(T.z(2.10), 0.24), [(0, 0, 0.30), (0.34, 0.10, 0.21), (-0.30, 0.14, 0.22), (0.10, 0.34, 0.17)], 0.13, 130, 2.4, 0.17)
    cushion(m, lie(T.z(-0.75), -0.08), [(0, 0, 0.29), (0.38, -0.06, 0.20), (-0.36, 0.10, 0.23), (-0.18, -0.30, 0.17)], 0.12, 130, 4.1, 0.16)
    cushion(m, lie(T.z(-3.35), 0.30), [(0, 0, 0.26), (0.26, 0.10, 0.17), (-0.22, -0.12, 0.18)], 0.11, 96, 5.3, 0.15)
    for z, a, h, r in ((4.02, 0.30, 0.20, 0.135), (3.78, 0.50, 0.12, 0.09)):
        p, q = T.skin(V([T.z(z)]), V([a]))
        b = p[0] - q[0] * 0.02
        d = unit(V([0.18, 1, 0.08 if h > 0.15 else -0.2]))
        s = unit(np.cross(d, V([0, 0, 1])))
        f = np.cross(s, d)
        ring = lambda r, y, n=10: [b + d * y + (s * cos(tau * i / n) + f * sin(tau * i / n)) * r for i in range(n)]
        m.loft([ring(r * 0.42, -0.02, 6), ring(r * 0.30, h, 6)], [col("c9b48e"), col("efe0bd")], 1)
        m.loft([ring(r * 0.35, h * 0.98), ring(r, h * 0.92), ring(r * 0.93, h * 0.92 + r * 0.30), ring(r * 0.55, h * 0.92 + r * 0.62)], [col("a8875f"), col("cfae7a"), col("e2c890"), col("eed9a8")], 1, end=(b + d * (h * 0.92 + r * 0.72), "f3e2b6"))
    m.save("kit_rootgate")


def plug():
    m = Mesh()
    zc = 5.92
    # how far the slide reaches in each direction from (0, zc): round the lip at both sides, run out thin in front
    def reach(a, rough=1):   # a from +x toward +z
        s, c = np.sin(a), np.cos(a)
        n = 3.2
        f = 1 / (np.abs(c / 1.26) ** n + np.abs(s / np.where(s > 0, 0.73, 0.42)) ** n) ** (1 / n)
        return f * (1 + rough * (0.030 * np.sin(5 * a + 0.7) + 0.030 * np.sin(8 * a + 2) + 0.016 * np.sin(15 * a)))

    def crest(x):
        return 0.80 + 0.050 * np.sin(3.1 * x + 0.5) + 0.045 * np.sin(6.7 * x + 1.7) - 0.05 * x

    def hill(x, z):   # (broad across the door, an even slope down in front of it)
        wob = reach(np.arctan2(z - zc, x)) / reach(np.arctan2(z - zc, x), 0)
        kx, kz = np.abs(x) / (1.26 * wob), np.abs(z - zc) / (np.where(z > zc, 0.73, 0.42) * wob)
        side = 1 - 0.34 * ss(0.45, 1.15, np.abs(x))
        return -0.20 + (crest(x) * side + 0.20) * np.clip(1 - kx**3.4 - kz**1.75, 0, 1) ** 0.88

    clods = [(-0.42, 6.20, 0.20, 0.44, 1.12, 0.3), (0.40, 6.24, 0.175, 0.7, 1.1, 1.2), (-0.88, 6.04, 0.155, 0.48, 1.1, 0.8), (0.93, 6.02, 0.14, 0.48, 1.08, 2.0),
             (0.02, 6.40, 0.115, 0.52, 1.1, 0.1), (0.14, 6.02, 0.10, 0.52, 1.1, 0.5), (-0.62, 6.42, 0.085, 0.7, 1.1, 0.9), (0.66, 6.42, 0.08, 0.7, 1.1, 2.2), (-0.17, 5.98, 0.065, 0.7, 1, 0), (0.62, 6.02, 0.07, 0.7, 1.1, 1),
             (-0.18, 6.45, 0.05, 0.8, 1, 0), (0.24, 6.48, 0.055, 0.8, 1.1, 1), (-1.06, 5.86, 0.07, 0.7, 1.1, 1.5), (1.08, 5.86, 0.06, 0.7, 1.1, 1.5), (0.80, 6.24, 0.05, 0.8, 1.1, 0.4), (-0.42, 6.50, 0.045, 0.8, 1, 0)]
    both = soil(hill, clods, 7, 0.045)
    n, K = 230, np.linspace(0, 1, 74)[1:]
    a = tau * np.arange(n) / n
    r = K[:, None] * reach(a)
    x, z = np.append((np.cos(a) * r).ravel(), 0), np.append((zc + np.sin(a) * r).ravel(), zc)
    y, lit = both(x, z)
    T = np.concatenate([weave(len(K), n), [[len(x) - 1, (i + 1) % n, i] for i in range(n)]])
    hid = (np.abs(x) < 0.93) & (z < 5.80)   # (inside the lip and behind the boards)
    T = T[~hid[T].all(1) & (y[T] > -0.19).any(1)]
    e = 0.012
    ny = 1 / np.sqrt(1 + ((both(x + e, z)[0] - y) / e) ** 2 + ((both(x, z + e)[0] - y) / e) ** 2)
    m.patch(np.stack([x, y, z], -1), T, soil_colour(lit, ny, ss(0.14, -0.05, y)), 840, 1, out=(0, 0.8, 1), wn=0.008, wc=0.05)
    at = lambda x, z: float(both(V([x]), V([z]))[0][0])
    for i, (x, z, r, s) in enumerate([(-0.10, 6.33, 0.105, 0.05), (0.62, 6.21, 0.075, 0.15), (-0.66, 6.30, 0.058, 0.15), (0.30, 6.50, 0.045, 0.2)]):
        pebble(m, (x, at(x, z) - r * s, z), r, i + 12, sy=0.80, n=38 if r > 0.07 else 30)
    for i, (x, z, r) in enumerate([(-0.42, 6.74, 0.044), (0.20, 6.78, 0.036), (0.56, 6.70, 0.046), (-1.13, 6.24, 0.042), (1.20, 6.12, 0.040), (0.36, 6.84, 0.026), (-0.10, 6.72, 0.028), (-0.78, 6.62, 0.032), (0.90, 6.52, 0.034)]):
        crumb(m, (x, -r * 0.05, z), r, i + 60)
    # two rootlets that come out of the soil and go back into it
    for A in ([(0.20, 6.10, -0.03), (0.27, 6.24, 0.055), (0.36, 6.34, 0.05), (0.44, 6.43, -0.035)], [(-0.70, 6.06, -0.03), (-0.76, 6.17, 0.05), (-0.86, 6.24, 0.045), (-0.95, 6.27, -0.03)]):
        rows = [[x, at(x, z) + up, z, r] for (x, z, up), r in zip(A, (0.024, 0.021, 0.017, 0.010))]
        limb(m, rows, lambda k, a, p, n: mix("80523a", "b98253", ss(-0.5, 0.9, n[:, 1])), 40, nc=8, wn=0.003)
    g = V([-0.60, at(-0.60, 6.0) - 0.01, 6.0])
    for a, l, w, lean in ((0.2, 0.26, 0.05, 0.45), (1.5, 0.21, 0.045, 0.7), (-1.3, 0.22, 0.045, 0.75), (3.0, 0.20, 0.045, 0.35), (0.8, 0.18, 0.04, 1.0)):
        blade(m, g + V([sin(a), 0, cos(a)]) * 0.015, a, l, w, lean, "4f7d36", "9cc45c")
    m.save("kit_rootgate_plug")


# ------------------------------------------------------------------------------------------------ the hookbloom
def hookbloom():
    m = Mesh()
    top = 4.995   # the landing's top: js/props-finds.js hookbloom (6 m - 1 m), 0.62 m out
    stalk = [[0, -0.35, 0, 0.24], [0.0, 0.0, 0, 0.215], [0.06, 0.5, 0.02, 0.135], [0.17, 1.4, 0.05, 0.105], [0.10, 2.5, 0.05, 0.10], [-0.13, 3.5, 0.0, 0.105], [-0.10, 4.3, -0.02, 0.125], [0.0, 4.85, 0, 0.175], [0, 5.2, 0, 0.22]]
    m.tube(stalk, 9, 11, lambda k, a, p, n: mix(mix("47773a", "7fae55", 0.5 + 0.5 * sin(5 * a)), "3d6334", 0.55 * ss(0.5, 0, p[1])), shape=lambda k, a: 1 + 0.05 * sin(5 * a), tip=False)
    line = Curve(stalk)
    at_y = lambda y: next(line(k / 200)[:3] for k in range(201) if line(k / 200)[1] >= y)
    # four cupped leaves with round tips, a pale raised midrib down each
    for y, a, l, w in ((0.35, 1.75, 1.50, 0.56), (1.05, 3.90, 1.42, 0.54), (2.05, 1.02, 1.20, 0.48), (3.0, 3.0, 1.05, 0.42)):
        d, s, o = V([sin(a), 0, cos(a)]), V([cos(a), 0, -sin(a)]), at_y(y)
        ks, n = np.linspace(0, 1, 26), 11
        rows, cc = [], []
        spine = Curve([(0, 0, 0), (0, 0.27 * l, 0.22 * l), (0, 0.35 * l, 0.50 * l), (0, 0.23 * l, 0.80 * l), (0, 0.05 * l, 0.98 * l)])
        for k in ks:
            q, t = spine(k), unit(spine(min(1, k + 0.02)) - spine(max(0, k - 0.02)))
            up = d * -t[1] + V([0, t[2], 0])
            p = o + d * (0.05 + q[2]) + V([0, q[1], 0])
            wk = w / 2 * (0.15 + 0.85 * ss(0, 0.42, k)) * sqrt(max(0.0, 1 - max(0.0, (k - 0.50) / 0.50) ** 2.3))
            R, C = [], []
            for e, side in [(e, 1) for e in np.linspace(-1, 1, n)] + [(e, -1) for e in np.linspace(1, -1, n)[1:-1]]:
                rib = exp(-((e * max(wk, 0.02) / 0.028) ** 2))
                h = 0.30 * abs(e) ** 1.7 * wk + 0.016 * rib + side * 0.020 * sqrt(max(0, 1 - e * e))
                R.append(p + s * e * wk + up * h)
                c = mix("5f9447", "93c25e", abs(e) ** 1.5) if side > 0 else mix("4a7a3e", "6da04e", abs(e))
                C.append(mix(mix(c, "a9cd72", 0.40 * k), "c6de94", 0.9 * rib))
            rows.append(R)
            cc.append(C)
        P, C = V(rows).reshape(-1, 3), V(cc).reshape(-1, 3)
        m.patch(P, weave(len(ks), len(rows[0])), C, 98, 1, wn=0.0015, wc=0.02)
    # the landing: one broad collar of six leaves grown together, flat on top, held by its own funnel
    n = 24
    lobe = lambda t: 1 - 0.085 * (0.5 - 0.5 * cos(6 * t)) ** 3
    prof = [(0.30, top - 0.002, "8fb964", 0), (0.555, top, "a6cc74", 0), (0.62, top - 0.022, "c3de90", 0), (0.632, top - 0.065, "a9cd72", 1), (0.575, top - 0.125, "6f9f4d", 1), (0.33, top - 0.29, "558541", 1), (0.17, top - 0.52, "4a7a3c", 1)]
    rows, cc = [], []
    for r, y, c, under in prof:
        R, C = [], []
        for i in range(n):
            t = tau * i / n
            e = lobe(t) if r > 0.5 else 1
            rib = 0.5 + 0.5 * cos(6 * t)
            R.append((sin(t) * r * e, y - (0.03 * rib * (r > 0.2) if under and r < 0.6 else 0), cos(t) * r * e))
            C.append(mix(c, "d3e8a4", 0.75 * rib**4) if not under else mix(mix(c, "3f6a35", 0.55 * (1 - rib)), "8fbe5c", 0.4 * rib**3))
        rows.append(R)
        cc.append(C)
    m.loft([rows[0]][:0] + rows, cc, 1, start=((0, top - 0.002, 0), "7fa956"))
    # the bulb: a fat ball under three rows of plump scales
    by, br, bh = 5.52, 0.435, 0.43
    ball = lambda a, e, r=1.0: V([sin(a) * cos(e) * br * r, by + sin(e) * bh * r, cos(a) * cos(e) * br * r])
    rows = [[ball(tau * i / 10, e) for i in range(10)] for e in (-1.3, -0.85, -0.3, 0.45)]
    m.loft(rows, [mix("4a7a3c", "6f9a50", k / 3) for k in range(4)], 1)
    for row, (e0, cnt, l, w) in enumerate(((0.05, 10, 0.80, 0.40), (-0.42, 10, 0.78, 0.40), (-1.0, 8, 0.80, 0.36))):
        for i in range(cnt):
            a = tau * (i + 0.5 * (row % 2)) / cnt + 0.1
            R, C = [], []
            for k in (0, 0.40, 0.82):
                wk = w * sqrt(max(0, 1 - (max(0, k - 0.3) / 0.72) ** 2.4))
                out = 1.03 + 0.10 * k + 0.05 * (k > 0.8)
                r = []
                for e in (-1, 0, 1):
                    ee = e0 + l * k
                    r.append(ball(a + e * wk / max(0.35, cos(min(ee, 1.0))) * 0.80, ee, out + (0.075 if e == 0 else -0.02)))
                R.append(r)
                C.append([mix("618a46", mix("7aa658", "c4dd92", ss(0.30, 0.90, k)), 0.25 + 0.75 * (e == 0) + 0.50 * k) for e in (-1, 0, 1)])
            k1 = len(m.t)
            m.loft(R, C, 1, wrap=False, end=(ball(a, e0 + l, 1.17), "d6e8a8"))
            m.face_out(k1, ball(a, e0 + l / 2) - V([0, by, 0]))
    # the bloom: one full dome of thick round petals in rows half a petal apart, the outer row curling down over the bulb
    cy = 5.74
    dome = [[V([sin(tau * i / 8) * cos(e) * 0.44, cy + sin(e) * 0.62, cos(tau * i / 8) * cos(e) * 0.44]) for i in range(8)] for e in (-0.35, 0.3, 0.95)]
    m.loft(dome, [col("6a3cb8"), col("7646c0"), col("8c5ad8")], 1, end=((0, cy + 0.62, 0), "8c5ad8"))
    P0, P1 = "8c5ad8", "d6b4ff"

    def petal(a, path, w, under=0.0, target=35):
        """path: [out, up] from the middle of the dome; a paddle, thick and round at its end. under: how light its lower side is"""
        d, s = V([sin(a), 0, cos(a)]), V([cos(a), 0, -sin(a)])
        c = Curve([[0, q[1], q[0]] for q in path])
        L, n = c.len, 14
        b = tau * np.arange(n) / n
        rows, cc = [], []
        for k in np.concatenate([np.linspace(0.26, 0.80, 8), 1 - 0.2 * (1 - np.sin(np.linspace(0.25, 1.5, 7)))]):
            q, t = c(k), unit(c(min(1, k + 0.03)) - c(k - 0.03))
            nrm = d * -t[1] + V([0, t[2], 0])
            o = d * q[2] + V([0, cy + q[1], 0])
            left = (1 - k) * L / w
            wk = w * (0.62 + 0.38 * ss(0.1, 0.6, k)) * sqrt(max(0.0, 1 - max(0.0, 1 - left) ** 2))
            rows.append(o + s * np.cos(b)[:, None] * wk + nrm * np.sin(b)[:, None] * wk * 0.62)
            f = 0.5 + 0.5 * np.sin(b)   # (1 on its upper side)
            c0 = mix(np.broadcast_to(col("7444c4"), (n, 3)), P0, 0.35 + 0.65 * f)
            cc.append(mix(c0, P1, ss(0.20, 0.90, k) * (0.84 + 0.16 * f)) if not under else mix(c0, P1, np.maximum(ss(0.20, 0.90, k), under * (1 - f))))
        P, C = np.concatenate(rows), np.concatenate(cc)
        last = len(rows) - 1
        T = np.concatenate([weave(len(rows), n), [[last * n, last * n + i, last * n + i + 1] for i in range(1, n - 1)]])
        m.patch(P, T, C, target, 1, wn=0.0015, wc=0.008)

    for i in range(11):
        j = 0.05 * (hash1(i) - 0.5)
        petal(tau * i / 11 + j, [[0.30, 0.04], [0.52, 0.17], [0.69, 0.15 + j], [0.78, 0.0 + j], [0.79, -0.17 + j]], 0.158, 0.9, 40)
    for i in range(11):
        j = 0.07 * (hash1(i + 20) - 0.5)
        petal(tau * (i + 0.5) / 11 + j, [[0.24, 0.12], [0.50, 0.32], [0.66, 0.42 + j], [0.75, 0.40 + j]], 0.150, 0.5)
    for i in range(9):
        j = 0.07 * (hash1(i + 40) - 0.5)
        petal(tau * (i + 0.2) / 9 + j, [[0.20, 0.30], [0.38, 0.54], [0.52, 0.68 + j], [0.60, 0.71 + j]], 0.150, 0, 32)
    for i in range(5):
        petal(tau * (i + 0.6) / 5, [[0.06, 0.4], [0.17, 0.66], [0.25, 0.80], [0.31, 0.87 - 0.02 * (i % 2)]], 0.145, 0, 28)
    petal(0.4, [[0.0, 0.5], [0.01, 0.75], [0.02, 0.88], [0.03, 0.96]], 0.14, 0, 28)
    m.save("gate_hookbloom")


# ------------------------------------------------------------------------------------------------ the tide stone
def spiral_points(r, n):
    """js/spiral.js spiralPoints, y up"""
    out = []
    for i in range(n + 1):
        k = i / n
        a, q = pi / 2 + k * 2.5 * tau, r * (0.08 + 0.8 * k)
        out.append((cos(a) * q, -sin(a) * q))
    a = pi / 2 + 2.5 * tau + 0.16
    out.append((cos(a) * r, -sin(a) * r))
    return out


def tide_stone():
    m = Mesh()
    # [y, half width, half depth, lean x]
    prof = Curve([[-0.4, 0, 0, 0.47, 0.36, 0.0], [0.0, 0, 0, 0.445, 0.335, 0.0], [0.4, 0, 0, 0.375, 0.28, 0.015], [0.85, 0, 0, 0.355, 0.262, 0.035], [1.2, 0, 0, 0.335, 0.245, 0.085], [1.42, 0, 0, 0.265, 0.205, 0.12], [1.54, 0, 0, 0.165, 0.135, 0.15], [1.58, 0, 0, 0.09, 0.075, 0.158]])
    tab = V([prof(k / 400) for k in range(401)])

    def skin(y, t):
        """the stone's face at a height, t round it from +x toward +z -> points"""
        y, t = np.broadcast_arrays(np.asarray(y, float), np.asarray(t, float))
        a, b, lx = [np.interp(y, tab[:, 0], tab[:, k]) for k in (3, 4, 5)]
        c, s = np.cos(t), np.sin(t)
        n = np.where(s > 0, 3.2, 2.3)
        k = 1 / (np.abs(c) ** n + np.abs(s) ** n) ** (1 / n)
        w = 1 + 0.030 * bumps(np.stack([c, y * 1.6, s], -1), 4, 2.2)
        return np.stack([lx + c * k * a * w, y, s * k * b * w - 0.02 * y], -1)

    def out(y, t, e=0.01):
        n = np.cross(skin(y + e, t) - skin(y - e, t), skin(y, t + e) - skin(y, t - e))
        n /= np.linalg.norm(n, axis=-1)[..., None]
        q = skin(y, t)
        return n * np.sign((n * np.stack([q[..., 0], 0 * q[..., 0], q[..., 2]], -1)).sum(-1))[..., None]

    def slate(P, N):
        c = mix("665c70", "74808a", ss(-0.75, 0.30, N[:, 2] * 0.7 + N[:, 1] + 0.15 * bumps(P, 6, 3)))
        edge = ss(0.55, 0.95, np.abs(N[:, 0]) * np.abs(N[:, 2]) * 2.1) * 0.45
        return mix(c, "a6b0b6", np.maximum(edge, ss(0.35, 1.0, N[:, 1]) * 0.85) + 0.10 * bumps(P, 3, 5))

    n = 32
    ang = tau * (np.arange(n) + 0.5) / n
    tide = 0.255 + 0.028 * np.sin(2 * ang + 0.6) + 0.018 * np.sin(5 * ang) + 0.010 * np.sin(9 * ang + 2)   # (how high the water has wetted it)
    for lo, hi, rows, target, wet in ((np.full(n, -0.30), tide, 5, 116, 1), (tide, np.full(n, 1.565), 40, 270, 0)):
        f = np.linspace(0, 1, rows)[:, None]
        Y = (lo + (hi - lo) * f).ravel()
        P = skin(Y, np.tile(ang, rows))
        T = weave(rows, n)
        if not wet:
            P = np.concatenate([P, [[0.165, 1.605, -0.03]]])
            T = np.concatenate([T, [[len(P) - 1, (rows - 1) * n + i, (rows - 1) * n + (i + 1) % n] for i in range(n)]])
        a, b, c = P[T].transpose(1, 0, 2)
        g = np.cross(b - a, c - a)
        N = np.zeros_like(P)
        for j in range(3):
            np.add.at(N, T[:, j], g)
        if (N * (P - [0.05, 0.7, 0])).sum() < 0:
            N = -N
        N /= np.linalg.norm(N, axis=1)[:, None]
        k = np.arange(n) if not wet else np.arange(n) + (rows - 1) * n
        N[k] = out(tide, ang)   # (the two parts shade as one where they meet)
        C = slate(P, N)
        if wet:
            C = mix(C * 0.60, "45404c", 0.25)
        m.patch(P, T, C, target, 1, N=N, lock=True, wn=0.01, wc=0.05)
    body = Mesh()
    body.p, body.t = m.p[:], m.t[:]
    cx, cy = 0.055, 1.0
    P = [(cx + x, cy + y) for x, y in spiral_points(0.245, 46)]
    m.ribbon(body, [(cx + x, cy + y) for x, y in spiral_points(0.245, 30)], 0.072, "3d4a5c", 0.005)
    m.ribbon(body, P, 0.046, "7fd3d0", 0.010, glow=0.32)
    # one flowing line, three round crests that lean a little the way the tide comes
    W = []
    for i in range(34):
        t = i / 33 * 3.0
        h = 0.5 - 0.5 * cos(tau * t)
        W.append((0.022 - 0.23 + 0.46 * t / 3 + 0.014 * h * h, 0.560 + 0.060 * h))
    m.ribbon(body, W, 0.058, "3d4a5c", 0.005)
    m.ribbon(body, W, 0.038, "7fd3d0", 0.010, glow=0.28)
    # barnacles by the waterline: one family of small cones, each open a little to one side of its top
    for t, y, r in ((2.20, 0.285, 0.052), (2.40, 0.225, 0.040), (2.02, 0.215, 0.034), (2.28, 0.165, 0.028), (2.47, 0.315, 0.024)):
        p, nn = skin(y, t), out(y, t)
        s = unit(np.cross(nn, V([0, 1, 0])))
        u = np.cross(s, nn)
        q = 9
        ring = lambda f, h, o: [p + nn * h + (s * cos(tau * j / q) + u * sin(tau * j / q) + (s * 0.6 + u) * o) * f * r * (1 + 0.10 * sin(3 * j)) for j in range(q)]
        m.loft([ring(1.0, -0.012, 0), ring(0.46, r * 0.80, 0.25), ring(0.26, r * 0.74, 0.45)], [col("a89c8a"), col("e6dcc6"), col("8d7f70")], 0, end=(p + nn * r * 0.45 + (s * 0.6 + u) * 0.1 * r, "5f5148"))
    # teal weed: six thick strands of different lengths, hanging side by side from the shoulder of the face
    for i, (t0, y0, l, w, off) in enumerate(((-0.08, 0.69, 0.40, 0.034, 0.0), (0.06, 0.76, 0.22, 0.036, 0.0), (0.21, 0.80, 0.64, 0.044, 0.0), (0.38, 0.77, 0.32, 0.040, 0.03), (0.54, 0.80, 0.50, 0.042, 0.03), (0.70, 0.73, 0.27, 0.036, 0.05))):
        rows = []
        for k in (0, 0.18, 0.42, 0.70, 1.0):
            y, t = max(-0.05, y0 - l * k), t0 + off * k**0.8 + 0.05 * sin(k * 6.5 + i * 2.2) * min(1, 3 * k)
            rows.append([*(skin(y, t) + out(y, t) * 0.012), w * (0.62, 1.0, 0.95, 1.05, 0.62)[(0, 0.18, 0.42, 0.70, 1.0).index(k)]])
        limb(m, rows, lambda k, a, p, nn: mix(mix("2f8f82", "3fae9c", k), "a8ecd4", 0.75 * ss(0.2, 0.95, nn[:, 1] * 0.5 + np.sin(a) * 0.5 + 0.2) * (0.4 + 0.6 * k)), 36, int(i == 0), glow=0.12, flat=0.60, side0=unit(np.cross(out(y0, t0), V([0, 1, 0]))), nc=10, nr=18, wn=0.003, wc=0.02)
    for i, (x, z, r) in enumerate(((0.47, 0.26, 0.15), (-0.50, 0.20, 0.115), (-0.36, 0.40, 0.075))):
        f = lambda p, at=V([x, r * 0.28, z]), r=r, i=i: (np.abs((p - at) / (V([1.15, 0.8, 1.0]) * r)) ** 2.2).sum(-1) ** (1 / 2.2) - 1 + 0.05 * bumps((p - at) / r, i + 2, 2)
        blob(m, f, (x, r * 0.28, z), r * 1.6, lambda P, N: mix("4d5063", "93a0ae", 0.3 + 0.7 * N[:, 1]), (48, 42, 36)[i], sub=4, show=lambda p: p[:, 1] > -0.10, wn=0.005)
    m.save("gate_tide_stone")


# ------------------------------------------------------------------------------------------------ the wall of a Lamp Log
PLUM, WORN, JOINT, GOLD = "5d5062", "8b7a86", "3b2f33", "f2b45a"


def edge(p, Q):
    """how far the points p (.., 2) are from the outline Q (turning left); below 0 inside"""
    d, inside = np.full(p.shape[:-1], 9.0), np.zeros(p.shape[:-1], bool)
    for a, b in zip(Q, np.roll(Q, -1, 0)):
        e, w = b - a, p - a
        t = np.clip(w @ e / (e @ e), 0, 1)
        d = np.minimum(d, np.hypot(w[..., 0] - e[0] * t, w[..., 1] - e[1] * t))
        up = (a[1] <= p[..., 1]) != (b[1] <= p[..., 1])
        x = a[0] + (p[..., 1] - a[1]) * (e[0] / (e[1] if e[1] else 1e-9))
        inside ^= up & (p[..., 0] < x)
    return np.where(inside, -d, d)


class Loaf:
    """a stone like a loaf: an outline (x, y; turning left) with round corners, one round bevel all about, its face bulging a little.
    f(p) < 0 inside it"""

    def __init__(self, poly, z0, z1, seed, gap=0.010, bulge=0.036, r=0.080, bevel=0.068, wob=0.013):
        P = V(poly, float)
        n, d, L = len(P), gap + r, []
        for i in range(n):   # (each side moved in, to be rounded out again)
            u, w = unit(P[i] - P[i - 1]), unit(P[(i + 1) % n] - P[i])
            nu, nw = V([-u[1], u[0]]), V([-w[1], w[0]])
            L.append(P[i] + (nu + nw) * d / max(0.5, 1 + nu @ nw))
        self.Q, self.r, self.bevel, self.seed, self.bulge, self.wob = V(L), r, bevel, seed, bulge, wob
        x, y = P[:, 0], P[:, 1]
        k = x * np.roll(y, -1) - np.roll(x, -1) * y
        c = V([((x + np.roll(x, -1)) * k).sum(), ((y + np.roll(y, -1)) * k).sum()]) / (3 * k.sum())
        if edge(c, self.Q) > -0.01:   # (an arch stone's middle)
            c = P.mean(0)
        self.c, self.z, self.h = V([*c, (z0 + z1) / 2]), (z0 + z1) / 2, (z1 - z0) / 2
        self.lo, self.hi = y.min(), y.max()
        self.far = np.hypot(np.hypot(x - c[0], y - c[1]).max(), self.h) + 0.15

    def __call__(self, p):
        p = np.asarray(p, float)
        s = edge(p[..., :2], self.Q) - self.r + self.wob * bumps(p, self.seed, 5.5)
        h = self.h + self.bulge * ss(0, 0.16, -s) + self.wob * bumps(p, self.seed + 9, 4)
        b = self.bevel
        u, v = s + b, np.abs(p[..., 2] - self.z) - h + b
        return np.minimum(np.maximum(u, v), 0) + np.hypot(np.maximum(u, 0), np.maximum(v, 0)) - b

    def draw(self, m, target=84):
        tone = 0.16 * (hash1(self.seed * 3.7) - 0.5)
        face = mix(PLUM, WORN if tone > 0 else JOINT, abs(tone) * 2.2)

        def color(P, N):
            up = (P[:, 1] - self.lo) / (self.hi - self.lo)
            rim = ss(0.35, 0.75, np.abs(N[:, 2])) * ss(0.98, 0.80, np.abs(N[:, 2]))
            c = mix(np.broadcast_to(mix(JOINT, face, 0.72), P.shape), face, ss(0.1, 0.8, np.abs(N[:, 2])))
            c = mix(c, WORN, np.clip(0.85 * ss(0.25, 0.95, N[:, 1]) + 0.55 * rim * ss(0.2, 0.9, up) + 0.18 * up, 0, 1))
            c = mix(c, JOINT, 0.55 * ss(0.2, 0.95, -N[:, 1]))
            return mix(c, "4a3a45", 0.55 * ss(0.12, -0.12, P[:, 1]))

        blob(m, self, self.c, self.far, color, target, wn=0.006, wc=0.03, show=lambda p: p[:, 1] > -0.16)
        return self

    def band(self, m, y0, y1, w, a0=-1.95, a1=1.95, n=26):
        """a vein of gold right across its face and round both its corners"""
        a = np.linspace(a0, a1, n)
        D = np.stack([np.sin(a), 0 * a, np.cos(a)], -1)
        x = np.sin(a) * 0.5 + 0.5
        mid = y0 + (y1 - y0) * x + 0.016 * np.sin(a * 3.1 + self.seed) + 0.007 * np.sin(a * 8)
        half = w / 2 * (1 + 0.20 * np.sin(a * 4.3 + 1) + 0.12 * np.sin(a * 9.1))
        rows, cc = [], []
        for e, c in ((-1, "b9762f"), (-0.72, "e0983f"), (0.15, "f2b45a"), (1, "f7c878")):
            c0 = V([self.c[0], 0, self.c[2]]) + np.stack([0 * a, mid + e * half, 0 * a], -1)
            rows.append(c0 + D * (out_to(self, c0, D, self.far)[:, None] + (0.011 if abs(e) < 1 else 0.004)))
            cc.append(np.broadcast_to(col(c), (n, 3)))
        k0 = len(m.t)
        ids = [m.row(list(r), list(c), 0) for r, c in zip(rows, cc)]
        for p, q in zip(ids, ids[1:]):
            m.join(p, q, False)
        m.face_out(k0, (0, 0, 1))


def wall():
    m = Mesh()
    nw, ny = 0.232, 0.62   # half the niche's gap and its foot (js/world-const.js WALL_NICHE, js/props-kit.js LOG_NICHE: its front at z 0.375)
    top, by = ny + 0.375, 0.352   # by: the front of the stones that stand by it
    S = [
        # outline, back, front, triangles
        ([(-0.97, -0.28), (-0.40, -0.28), (-0.36, 0.27), (-0.97, 0.36)], -0.33, 0.28, 68),
        ([(-0.40, -0.28), (0.03, -0.28), (0.0, 0.20), (-0.365, 0.25)], -0.31, 0.25, 56),
        ([(0.03, -0.28), (0.60, -0.28), (0.635, 0.44), (0.0, 0.47)], -0.33, 0.29, 68),
        ([(0.60, -0.28), (0.97, -0.28), (0.96, 0.55), (0.64, 0.60)], -0.30, 0.31, 68),
        ([(-0.365, 0.265), (0.0, 0.21), (0.0, 0.49), (-0.37, 0.50)], -0.30, 0.27, 60),
        ([(-0.96, 0.365), (-0.37, 0.275), (-0.37, 0.61), (-0.70, 0.655), (-0.96, 0.64)], -0.32, 0.31, 80),
        ([(-0.68, 0.665), (-nw, 0.55), (-nw, top + 0.03), (-0.40, 1.09), (-0.67, 1.06)], -0.33, by, 86),
        ([(-0.96, 0.655), (-0.69, 0.668), (-0.685, 1.075), (-0.94, 1.12)], -0.29, 0.25, 64),
        ([(-0.93, 1.125), (-0.67, 1.065), (-0.40, 1.095), (-0.35, 1.30), (-0.45, 1.47), (-0.86, 1.49)], -0.30, 0.27, 82),
        ([(0.36, 0.475), (0.64, 0.455), (0.64, 0.61), (0.36, 0.655)], -0.30, 0.28, 60),
        ([(nw, 0.55), (0.63, 0.60), (0.96, 0.565), (0.95, 0.88), (0.42, 0.975), (nw, top + 0.03)], -0.33, by, 90),
        ([(0.44, 0.965), (0.80, 0.905), (0.77, 1.13), (0.47, 1.18)], -0.27, 0.26, 74),
    ]
    stones = [Loaf(P, z0, z1, i + 1).draw(m, t) for i, (P, z0, z1, t) in enumerate(S)]
    stones[5].band(m, 0.46, 0.50, 0.070)
    stones[10].band(m, 0.80, 0.73, 0.078, -1.25)
    # the sill, standing out under the niche, and the three stones of its arch, close about it
    Loaf([(-0.375, 0.478), (0.365, 0.478), (0.365, 0.628), (-0.375, 0.628)], -0.28, 0.405, 31, 0.004, 0.012, 0.045, 0.045, 0.006).draw(m, 74)
    A = [pi + 0.10, pi * 0.665, pi * 0.36, -0.10]
    for i in range(3):
        a, b = A[i], A[i + 1]
        r0, r1 = nw - 0.004, 0.445 if i != 1 else 0.485
        L = [(cos(a + (b - a) * t) * r0, top + sin(a + (b - a) * t) * r0) for t in (0, 0.33, 0.67, 1)]
        O = [(cos(b + (a - b) * t) * r1 * (0.93 if i != 1 else 1), top + sin(b + (a - b) * t) * r1) for t in (0, 0.5, 1)]
        Loaf((L + O)[::-1], -0.26, 0.362 + 0.016 * (i == 1), 41 + i, 0.003, 0.012, 0.030, 0.034, 0.005).draw(m, 82)
    # what fills the joints, kept well behind the stones' faces, and the back of the niche
    core = [(-0.82, -0.28), (0.82, -0.28), (0.82, 0.48), (0.78, 0.78), (0.58, 0.86), (0.56, 1.02), (0.38, 1.06), (0.28, 1.24), (0.0, 1.36), (-0.32, 1.22), (-0.50, 1.32), (-0.74, 1.32), (-0.80, 1.0)]
    ctr = (0.0, 0.6)
    m.loft([[(x, y, -0.20) for x, y in core], [(x, y, 0.012) for x, y in core]], JOINT, 0, start=((*ctr, -0.20), JOINT), end=((*ctr, 0.012), JOINT))
    Loaf([(-nw, 0.60), (nw, 0.60), (nw, top + 0.04), (0.13, 1.235), (-0.13, 1.235), (-nw, top + 0.04)], -0.31, -0.18, 51, 0.0, 0.0, 0.04, 0.03, 0.004).draw(m, 56)
    # one that fell
    f = Mesh()
    Loaf([(-0.21, -0.14), (0.20, -0.15), (0.22, 0.11), (-0.16, 0.14)], -0.15, 0.13, 61, 0.0, 0.03, 0.07, 0.06).draw(f, 66)
    m.add(f, (1.03, 0.10, 0.30), turn("y", -0.55) @ turn("z", 0.38) @ turn("x", -0.25))

    # moss over two shoulders: a pad that follows the stone it grows on, so that no stone cuts it
    def over(s, x0, z0):
        def surf(x, z):
            D = np.stack([x0 + x, 0 * x + (s.hi - s.c[1]) * 1.0, z0 + z], -1)
            D /= np.linalg.norm(D, axis=1)[:, None]
            P = s.c + D * out_to(s, s.c, D, s.far)[:, None]
            e = 0.004
            N = np.stack([s(P + V(q) * e) - s(P - V(q) * e) for q in np.eye(3)], -1)
            return P, N / np.linalg.norm(N, axis=1)[:, None]
        return surf

    cushion(m, over(stones[8], -0.05, 0.05), [(0, 0, 0.19), (-0.17, 0.10, 0.15), (0.15, 0.13, 0.12), (-0.05, 0.27, 0.11)], 0.080, 120, 1.0, 0.15)
    cushion(m, over(stones[11], 0.0, 0.0), [(0, 0.02, 0.13), (0.10, 0.15, 0.10), (-0.10, -0.10, 0.10)], 0.065, 84, 3.0, 0.13)
    m.save("rock_wall_dune")


ALL = dict(rootgate=rootgate, plug=plug, soft_earth=soft_earth, hookbloom=hookbloom, tide_stone=tide_stone, wall=wall)
if __name__ == "__main__":
    for name in sys.argv[1:] or ALL:   # (names: only those, and no file is written)
        ALL[name]()
    if sys.argv[1:]:
        sys.exit()
    src = Path(__file__).resolve().parent
    root = src.parents[2]
    with TemporaryDirectory(dir=root) as d:
        Path(d, "mesh.json").write_text(json.dumps(parts))
        subprocess.run(["node", src / "pack.mjs", d], cwd=root, check=True)
