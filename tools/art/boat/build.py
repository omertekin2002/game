"""Starseed Isle, Nell's boat the Dandelion with her rudder, the striped mooring poles and the leaf flag.
Every surface is a grid of points from curves and numbers, in metres, Y up, front +Z.
Run from the game root:  python3 tools/art/boat/build.py   (writes assets/models/kit_boat.glb)"""

import json
import subprocess
import sys
from math import cos, pi, sin, sqrt, tau
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

V = np.array
parts = {}

CREAM, SHADE, GREEN, WOOD, DECK, BRASS, IRON, ROPE, CORAL = "f3e3c3", "dcc193", "7aa63a", "9b7a52", "b98a5e", "c08f38", "4a4a52", "cfae72", "ff7d66"


# ------------------------------------------------------------------------------------------------ colour, small numbers
def col(c):
    if not isinstance(c, str):
        return V(c, float)
    a = V(list(bytes.fromhex(c))) / 255
    return np.where(a > 0.04045, ((a + 0.055) / 1.055) ** 2.4, a / 12.92)


def mix(a, b, t):
    t = np.clip(t, 0, 1)
    t = t[..., None] if np.ndim(t) else float(t)
    return (1 - t) * col(a) + t * col(b)


def ss(a, b, x):
    x = np.clip((x - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


def unit(v):
    v = V(v, float)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def spline(rows, n):
    """n + 1 points evenly along a smooth line through rows (any columns; the first three are a place)"""
    r = V(rows, float)
    m = len(r) - 1
    if m == 1:
        return V([r[0] + (r[1] - r[0]) * k / n for k in range(n + 1)])
    e = np.vstack([2 * r[0] - r[1], r, 2 * r[-1] - r[-2]])
    out = []
    for t in np.linspace(0, m, 40 * m + 1):
        i = min(m - 1, int(t))
        w = t - i
        a, b, c, d = e[i : i + 4]
        out.append(0.5 * (2 * b + (c - a) * w + (2 * a - 5 * b + 4 * c - d) * w**2 + (3 * b - a - 3 * c + d) * w**3))
    out = V(out)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(out[:, :3], axis=0), axis=1))])
    return np.stack([np.interp(np.linspace(0, s[-1], n + 1), s, out[:, j]) for j in range(r.shape[1])], 1)


# ------------------------------------------------------------------------------------------------ meshes
class Mesh:
    def __init__(self):
        self.p, self.n, self.c, self.i, self.t = [], [], [], [], []

    def grid(self, P, C, ink=1, wrap=False, out=None, split=False):
        """rows of points, one smooth skin. C: a colour, one a row, or one a point; ink: 0/1, or one for each band between two rows;
        wrap: the rows close; out: a point inside it, a direction ('+x' …), or none for the middle; split: no smoothing across the rows"""
        P = np.asarray(P, float)
        nr, nc = P.shape[:2]
        if isinstance(C, (list, tuple)):
            C = np.stack([np.broadcast_to(col(c), (nc, 3)) for c in C])
        C = np.broadcast_to(col(C), P.shape).reshape(-1, 3)
        inks = [ink] * (nr - 1) if np.isscalar(ink) else ink
        bands = []
        for r in range(nr - 1):
            T = []
            for k in range(nc if wrap else nc - 1):
                a, b = r * nc + k, r * nc + (k + 1) % nc
                d, e = a + nc, b + nc
                T += [[a, b, e], [a, e, d]] if (r + k) % 2 or wrap else [[a, b, d], [b, e, d]]
            bands.append(V(T))
        Q = P.reshape(-1, 3)
        T = np.concatenate(bands)
        f = np.cross(Q[T[:, 1]] - Q[T[:, 0]], Q[T[:, 2]] - Q[T[:, 0]])
        mid = Q[T].mean(1)
        if isinstance(out, str):
            d = np.zeros(3)
            d["xyz".index(out[1])] = 1 if out[0] == "+" else -1
            s = (f @ d).sum()
        else:
            s = np.einsum("ij,ij->i", mid - (Q.mean(0) if out is None else V(out, float)), f).sum()
        if s < 0:
            bands = [b[:, ::-1] for b in bands]
            T = np.concatenate(bands)
        _, same = np.unique(np.round(Q, 5), axis=0, return_inverse=True)   # points in one place share a normal
        same = same.ravel()

        def smooth(T):
            acc = np.zeros((same.max() + 1, 3))
            f = np.cross(Q[T[:, 1]] - Q[T[:, 0]], Q[T[:, 2]] - Q[T[:, 0]])
            f = unit(f) * (np.linalg.norm(f, axis=1) > 1e-10)[:, None]
            for j in range(3):   # each corner counts by its angle
                u, v = unit(Q[T[:, (j + 1) % 3]] - Q[T[:, j]]), unit(Q[T[:, (j + 2) % 3]] - Q[T[:, j]])
                np.add.at(acc, same[T[:, j]], f * np.arccos(np.clip((u * v).sum(1), -1, 1))[:, None])
            n = unit(acc)[same]
            assert (np.linalg.norm(n[np.unique(T)], axis=1) > 0.5).all(), "a point without a normal"
            return n

        N = None if split else smooth(T)
        for b, i in zip(bands, inks):
            self.put(Q, smooth(b) if split else N, C, i, b)
        return self

    def put(self, Q, N, C, ink, T):
        area = np.linalg.norm(np.cross(Q[T[:, 1]] - Q[T[:, 0]], Q[T[:, 2]] - Q[T[:, 0]]), axis=1)
        T = T[area > 1e-8]
        used, inv = np.unique(T, return_inverse=True)
        k = len(self.p)
        self.p += list(Q[used])
        self.n += list(N[used])
        self.c += list(C[used])
        self.i += [float(ink)] * len(used)
        self.t += (inv.reshape(-1, 3) + k).tolist()

    def tube(self, rows, sides, steps, color, ink=1, side=(1, 0, 0), flat=1.0, ends=(1, 1), turn=0.0):
        """a round timber or rope along rows [x, y, z, r]; ends: how round each end is (0: open, 1: a dome); color: one, or color(k, a)"""
        S = spline(rows, steps)
        c, r = S[:, :3], S[:, 3]
        t = unit(np.gradient(c, axis=0))
        R, K, sd = [], [], V(side, float)
        k = np.linspace(0, 1, steps + 1)
        a = np.arange(sides) * tau / sides + turn
        rings = [(j, 1.0, 0.0, k[j]) for j in range(steps + 1)]
        if ends[0]:
            rings = [(0, 0.0, -0.75 * ends[0], 0), (0, 0.72, -0.5 * ends[0], 0)] + rings
        if ends[1]:
            rings = rings + [(steps, 0.72, 0.5 * ends[1], 1), (steps, 0.0, 0.75 * ends[1], 1)]
        for j, w, ahead, kk in rings:
            sd = unit(sd - t[j] * (sd @ t[j]))
            up = np.cross(t[j], sd)
            R.append(c[j] + t[j] * r[j] * ahead + (np.cos(a)[:, None] * sd + np.sin(a)[:, None] * up * flat) * r[j] * w)
            K.append([col(color(kk, x)) for x in a] if callable(color) else [col(color)] * sides)
        self.grid(V(R), V(K), ink, True, out=None if len(rows) == 2 else self._in(R))
        return self

    @staticmethod
    def _in(R):
        return None

    def lathe(self, prof, sides, color, at=(0, 0, 0), ink=1, tilt=None, split=False, wob=None):
        """prof: rows of (r, y); color: one, one a row, or color(row, angle)"""
        a = np.arange(sides) * tau / sides
        P = V([[[r * cos(x), y + (wob(j, x) if wob else 0), r * sin(x)] for x in a] for j, (r, y) in enumerate(prof)])
        if tilt is not None:
            P = P @ V(tilt).T
        C = V([[col(color(j, x)) for x in a] for j in range(len(prof))]) if callable(color) else color
        return self.grid(P + V(at), C, ink, True, split=split)

    def slab(self, w, h, d, at, color, bev=0.03, ink=1, n=4, side=None, R=None):
        """a rounded block, round in plan with its top edge rolled: color on top, side below"""
        P, C = [], []
        for y, q in ((-h / 2, 0), (h / 2 - bev, 0), (h / 2 - bev * 0.3, bev * 0.3), (h / 2, bev), (h / 2, None)):
            row = []
            for sx, sz, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
                for k in range(n if n > 1 else 1):
                    a = (a0 + (k / (n - 1) if n > 1 else 0.5)) * pi / 2
                    r = bev * 1.6
                    if q is None:
                        row.append([0, y, 0])
                    else:
                        row.append([sx * (w / 2 - r) + (r - q) * cos(a), y, sz * (d / 2 - r) + (r - q) * sin(a)])
            P.append(row)
            C.append((side or color) if y < h / 2 - bev else color)
        P = V(P)
        if R is not None:
            P = P @ V(R).T
        return self.grid(P + V(at), C, ink, True)

    def add(self, m, at=(0, 0, 0), R=None):
        k, R = len(self.p), np.eye(3) if R is None else V(R)
        self.p += [R @ p + V(at) for p in m.p]
        self.n += [R @ n for n in m.n]
        self.c += m.c
        self.i += m.i
        self.t += [[x + k for x in f] for f in m.t]
        return self

    def save(self, name):
        p, t, i = V(self.p), V(self.t), V(self.i)
        assert np.isfinite(p).all() and np.isfinite(V(self.n)).all() and not np.ptp(i[t], axis=1).any(), name
        parts[name] = dict(p=p.tolist(), n=V(self.n).tolist(), c=np.clip(V(self.c), 0, 1).tolist(), g=[0.0] * len(p), i=i.tolist(), t=t.tolist())
        print(f"{name:16} {len(t):5} tris {len(p):5} verts  ink {int(i[t[:, 0]].sum()):5}  {p.min(0).round(3)} {p.max(0).round(3)}", flush=True)


def rot(ax, a):
    c, s = cos(a), sin(a)
    i, j = [(1, 2), (2, 0), (0, 1)]["xyz".index(ax)]
    m = np.eye(3)
    m[i, i] = m[j, j] = c
    m[i, j], m[j, i] = -s, s
    return m


# ------------------------------------------------------------------------------------------------ the Dandelion
# the numbers of DANDELION in js/props.js
L, B, FLOOR, RIM, MAST = 2.75, 1.0, 0.34, 0.62, 6.0
SAIL = dict(z=0.62, foot=1.35, top=5.75, aft=-2.35)

_y = [-0.55, -0.5, -0.22, 0.12, 0.24, 0.42, 0.62, 0.8]
_r = [0.0, 0.5, 0.84, 0.955, 0.975, 0.99, 0.992, 0.992]


def radius(y):
    """how full she is at height y amidships: the lathe of dandelionModel(), rounded"""
    f = lambda y: np.interp(y, _y, _r)
    return (f(y - 0.05) + f(y - 0.025) + 2 * f(y) + f(y + 0.025) + f(y + 0.05)) / 6 if y > -0.4 else f(y)


def lift(y, k):
    return y + max(0, y + 0.1) * (0.75 if k > 0 else 0.35) * k * k


def shell(y, a, off=0.0, r=None):
    """the point of her skin at height y (as amidships), a round from the bow; off: m out from it"""
    r = radius(y) if r is None else r
    k = r * cos(a)
    q = lambda a: V([r * sin(a) * B * (1 - 0.3 * max(0, r * cos(a)) ** 3), 0, r * cos(a) * L])
    p, t = q(a), q(a + 0.004) - q(a - 0.004)
    n = unit([-t[2], 0, t[0]])
    n = n if n @ p > 0 else -n
    p = p + n * off
    p[1] = lift(y, k)
    return p


def around(n):
    """n angles round her: closer together where she turns"""
    a = np.linspace(0, pi, 721)
    P = V([shell(RIM, x) for x in a])[:, [0, 2]]
    d = np.diff(P, axis=0)
    ln = np.hypot(*d.T)
    h = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
    w = ln / ln.sum() * 0.42 + np.concatenate([[0], abs(np.diff(h))]) / abs(np.diff(h)).sum() * 0.58
    s = np.concatenate([[0], np.cumsum(w)])
    half = np.interp(np.linspace(0, s[-1], n // 2 + 1), s, a)
    return np.concatenate([half, tau - half[1:-1][::-1]])


def hull():
    m = Mesh()
    A, A2 = around(50), around(26)
    ring = lambda y, off, a=A: [shell(y, x, off) for x in a]
    # her bottom, then three broad strakes, each lapped over the one below, soft at its lower edge
    m.grid(V([[shell(y, x, 0, r) for x in A2] for y, r in ((-0.55, 0.02), (-0.5, 0.48), (-0.36, 0.72), (-0.18, 0.865))]), ["b99c6c", "b99c6c", "c9b083", SHADE], 1, True)
    for y0, y1, c, low, top in ((-0.2, 0.235, CREAM, "cdb284", "ecd9b3"), (0.235, 0.425, GREEN, "5c8a2c", "74a037"), (0.425, 0.66, CREAM, "d8bf92", "e3cda2")):
        rows = [(y0 + 0.012, -0.006, low), (y0, 0.015, low), (y0 + 0.02, 0.027, c), ((y0 + y1) / 2, 0.022, c), (y1 + 0.004, 0.004, top)]
        m.grid(V([ring(y, o) for y, o, _ in rows]), [k for *_, k in rows], [0, 1, 1, 1], True)
    # the gunwale, thick and round, and her inside down to the boards
    sec = [(-0.02, -0.036), (0.045, -0.036), (0.056, 0.012), (0.026, 0.05), (-0.035, 0.055), (-0.082, 0.026), (-0.088, -0.03)]
    # (no ink under it: seen from the jetty its line would hang loose below the edge; the edge is painted dark instead)
    m.grid(V([ring(RIM + y, o) for o, y in sec]), ["4a3422", "654a30", WOOD, "ab8859", "ab8859", WOOD, "7f6140"], [0, 1, 1, 1, 1, 1], True)
    m.grid(V([ring(RIM - 0.02, -0.075), ring(0.5, -0.082), ring(FLOOR - 0.01, -0.1)]), ["c9ae7e", "e6d2ac", "cdb180"], 0, True, out="+y")

    # the boards: broad ones from bow to stern, a dark seam between two
    def reach(x, bow):
        r, z = 0.94, 0
        for q in np.linspace(0, r, 400):
            if sqrt(r * r - q * q) * (1 - 0.3 * (q if bow else 0) ** 3) * B > x:
                z = q
        return z * L * (1 if bow else -1)

    def floor(x, z, d=0.0):
        return [x, lift(FLOOR + 0.012 - d, z / L), z]

    e = [0.0, 0.125, 0.385, 0.64, 0.905]
    planks = [(-0.125, 0.125)] + [(s * a, s * b) for s in (1, -1) for a, b in zip(e[1:], e[2:])]
    for i, (a, b) in enumerate(planks):
        g, s = 0.011, 1 if b > a else -1
        xs = [(a, 0.016), (a + s * g, 0), (b - s * g, 0), (b, 0.016)]
        rows = np.linspace(0, 1, 8)
        P = [[floor(x, reach(abs(x), False) * (1 - k) + reach(abs(x), True) * k, d) for x, d in xs] for k in rows]
        c = mix(DECK, "a87a4f" if i % 2 else "c4966a", 0.5)
        P, C = V(P), np.stack([np.stack([col("6b4a2e"), c, c, col("6b4a2e")])] * 8)
        m.grid(P[:, :2], C[:, [0, 0]], 0, out="+y").grid(P[:, 1:3], C[:, 1:3], 0, out="+y").grid(P[:, 2:], C[:, [3, 3]], 0, out="+y")

    # four fat ribs a side, from the boards up under the gunwale
    for z in (-1.62, -0.02, 0.62, 1.86):
        for s in (1, -1):
            a0 = np.interp(-z, [-shell(0.5, x)[2] for x in np.linspace(0, pi, 200)], np.linspace(0, pi, 200))
            line = [shell(0.60, s * a0, -0.082), shell(0.5, s * a0, -0.09), shell(0.42, s * a0, -0.10)]
            foot = shell(FLOOR, s * a0, -0.13)
            into = unit([-foot[0], 0, 0])
            line += [foot + into * 0.03 + V([0, 0.03, 0]), foot + into * 0.20 + V([0, 0.010, 0])]
            P = []
            for j, q in enumerate(line):
                up, w, h = (0, 0.078, 0.056) if j < 3 else (1, 0.078 - 0.014 * (j - 3), 0.056 - 0.026 * (j - 3))
                n = unit(into * (1, 1, 1, 0.7, 0.05)[j] + V([0, (0, 0, 0.1, 0.7, 1)[j], 0]))
                P.append([q + V([0, 0, w * c]) + n * h * d for c, d in ((-1, -0.5), (-0.8, 0.75), (0, 1.1), (0.8, 0.75), (1, -0.5))])
            m.grid(V(P), ["8d6d47", "ab8859", "ab8859", "a2805a", "8d6d47"], 0, out=line[2] - into)

    # the bench from side to side, with its one cushion
    sec = [(-0.155, -0.035), (-0.18, 0), (-0.155, 0.035), (0.155, 0.035), (0.18, 0), (0.155, -0.035)]
    by, bz = 0.545, -0.55
    m.grid(V([[[x, by + y, bz + z] for z, y in sec] for x in (-0.875, 0, 0.875)]), V([[col(c) for c in ("8a6440", "a87f52", "c79a69", "c79a69", "a87f52", "8a6440")]] * 3), 1, True)
    m.add(cushion(0.54, 0.075, 0.33), (0.12, by + 0.095, bz), rot("y", 0.10))

    # the box before the mast, its lid a little wider
    y = lift(FLOOR, 1.15 / L)
    m.slab(1.12, 0.27, 0.6, (0, y + 0.135, 1.17), "c9a06b", 0.03, 1, 3, side="b98f5b")
    m.slab(1.2, 0.075, 0.68, (0, y + 0.29, 1.17), "c89865", 0.03, 1, 3, side="96704a")
    m.slab(0.13, 0.12, 0.03, (0, y + 0.235, 0.855), BRASS, 0.012, 0, 2)
    coil(m, (-0.47, FLOOR + 0.012, 0.22))

    # the mast in its collar, wooden hoops that hold the sail, the gold ball
    s = SAIL["z"]
    m.lathe([(0.082, 0.3), (0.08, 1.4), (0.073, 3.2), (0.064, 5.0), (0.057, 5.86)], 10, ["7f6140", WOOD, WOOD, "a5835a", "a5835a"], (0, 0, s))
    m.lathe([(0.17, FLOOR), (0.165, FLOOR + 0.05), (0.14, FLOOR + 0.085), (0.082, FLOOR + 0.095)], 12, ["7f6140", "ab8859", "ab8859", "7f6140"], (0, 0, s), 0)
    m.lathe([(0.057, 5.84), (0.082, 5.865), (0.082, 5.9), (0.05, 5.925)], 10, "8d6d47", (0, 0, s))
    m.lathe([(0.0, 5.9), (0.07, 5.935), (0.092, 6.0), (0.066, 6.065), (0.0, 6.092)], 10, ["c9a24a", "e0b552", "f6d36b", "fbe08a", "fbe08a"], (0, 0, s))
    for h in (1.62, 2.66, 3.7, 4.7):
        r = np.interp(h, [1.4, 3.2, 5.0], [0.08, 0.073, 0.064])
        m.lathe([(r, h - 0.034), (r + 0.024, h - 0.016), (r + 0.024, h + 0.016), (r, h + 0.034)], 10, ROPE, (0, 0, s), 0)
    # the boom: round, thicker in the middle, a collar at the mast and a lashing at the sail's corner
    y = SAIL["foot"] - 0.075
    m.tube([[0, y, s - 0.03, 0.044], [0.0, y, -0.8, 0.05], [0, y, -2.5, 0.038]], 8, 4, WOOD, ends=(0, 1))
    m.lathe([(0.075, y - 0.05), (0.1, y - 0.035), (0.1, y + 0.035), (0.075, y + 0.05)], 10, "7f6140", (0, 0, s), 1)
    for z in (-2.33, -2.27):
        m.lathe([(0.04, -0.028), (0.062, 0), (0.04, 0.028)], 8, ROPE, (0, y, z), 0, rot("x", pi / 2))
    # the stays; the one astern parts in two over the tiller
    st = lambda a, b, r=0.012: m.tube([[*a, r], [*b, r]], 4, 1, "b8894a", 0, ends=(0, 0))
    fork = (0, 1.95, -2.035)
    st((0, 5.88, s + 0.04), (0, 1.13, 2.47))
    st((0, 5.88, s - 0.04), fork)
    for x in (1, -1):
        st(fork, (x * 0.36, 0.9, -2.5))

    # the timber along her middle: keel, stem with its knob, and the post her rudder hangs on
    ys = [0.68, 0.5, 0.3, 0.1, -0.12, -0.32, -0.45]
    line = [(shell(y, 0), 1) for y in ys] + [(V([0, -0.55, 0.8]), 0), (V([0, -0.55, -0.9]), 0)] + [(shell(y, pi), 1) for y in (-0.46, -0.36)]
    P = [p for p, _ in line]
    P[0] = P[1] + unit(P[1] - P[2]) * 0.24
    t = unit(np.gradient(V(P), axis=0))
    o = np.stack([0 * t[:, 0], t[:, 2], -t[:, 1]], 1)
    o = V([x if x @ (p - V([0, 0.4, 0])) > 0 else -x for x, p in zip(o, P)])
    R = [[p + V([x * w, 0, 0]) + q * d for x, d in ((0.055, -0.04), (0.052, 0.035), (0.026, 0.062), (-0.026, 0.062), (-0.052, 0.035), (-0.055, -0.04))]
         for p, q, w in zip(P, o, [1.15, 1.1] + [1] * 20)]
    m.grid(V(R), [WOOD, WOOD, WOOD, "8d6d47", "7a5c3c"] + ["6b4f33"] * 6, 1, out=(0, 0.4, 0))
    top = P[0]
    m.lathe([(0.062, -0.09), (0.066, 0.0), (0.05, 0.02), (0.068, 0.05), (0.09, 0.10), (0.082, 0.155), (0.045, 0.19), (0, 0.2)], 10, [WOOD, "ab8859", "7f6140", "8d6d47", "ab8859", "b9976a", "b9976a", "b9976a"],
            top + V([0, -0.01, 0.005]), 1, rot("x", 0.14))
    post, skeg = [], []
    for y in (-0.42, -0.15, 0.1, 0.35, 0.7, 0.935, 0.96):
        yy = np.interp(y, [lift(q, -radius(q)) for q in np.linspace(-0.5, 0.75, 60)], np.linspace(-0.5, 0.75, 60))
        zi, zo, w = shell(yy, pi)[2] + 0.05, POST, 0.044 if y < 0.95 else 0.032
        zo = zo if y < 0.95 else zo + 0.015
        ze = zo + (0.10 if y < 0.95 else 0.085)
        post.append([[w, y, ze], [w, y, zo + 0.03], [w * 0.5, y, zo], [-w * 0.5, y, zo], [-w, y, zo + 0.03], [-w, y, ze]])
        if y < 0.4:
            skeg.append([[0.036, y, zi], [0.036, y, ze - 0.01], [-0.036, y, ze - 0.01], [-0.036, y, zi]])
    post.append([[0, 0.96, POST + 0.06]] * 6)
    m.grid(V(post), ["7a5a3a", "8d6d47", WOOD, "ab8859", "ab8859", "b9976a", "b9976a", "b9976a"], 1, out=(0, 0.3, -2.4))
    m.grid(V(skeg), ["b99c6c", SHADE, CREAM, CREAM], 1, out=(0, 0, -2.3), split=True)
    # a knee in the bow, which carries the lantern's hook and the stay, and one astern
    for a, z0, z1, y in ((0, 2.3, 0.95 * L, 0.635), (pi, -2.36, -0.95 * L, 0.63)):
        rows = []
        for k in np.linspace(0, 1, 4):
            z = z0 + (z1 - z0) * k
            q = z / L
            w = sqrt(0.965**2 - q * q) * (1 - 0.3 * max(0, q) ** 3)
            rows.append([[x * w, lift(y - 0.02 * abs(x) + 0.012 * (1 - abs(x)), q), z - (0.07 * (1 - x * x) if k == 0 else 0) * np.sign(z)] for x in (-1, -0.5, 0, 0.5, 1)])
        edge = [[x, h - 0.05, z] for x, h, z in rows[0]]
        m.grid(V([edge] + rows), ["7f6140", "ab8859", "ab8859", WOOD, WOOD], 0, out="+y")
    # the iron hook for a lantern
    m.tube([[0, 1.12, 2.55, 0.03], [0, 1.5, 2.6, 0.027], [0, 1.68, 2.82, 0.026], [0, 1.58, 3.0, 0.024], [0, 1.45, 2.95, 0.028]], 6, 9, lambda k, a: mix(IRON, "6b6b76", max(0, sin(a))), ends=(0, 1))
    m.lathe([(0.075, 0), (0.07, 0.03), (0.03, 0.04)], 8, IRON, (0, 1.115, 2.55), 0)
    # a cleat on either side to tie her by
    for x in (-1, 1):
        q = V([x * 0.935, 0.672, 0.1])
        m.lathe([(0.036, -0.01), (0.028, 0.035)], 6, IRON, q, 0)
        m.tube([[*(q + V([0, 0.055, -0.11])), 0.016], [*(q + V([0, 0.04, 0])), 0.026], [*(q + V([0, 0.055, 0.11])), 0.016]], 6, 4, IRON)
    # the rims of her two nameboards: the boards' faces are painted cloth (dandelionBoards in js/props.js, the same curve)
    for s in (1, -1):
        rim, lip = [], []
        for u, v in board_edge():
            rim.append([board(s, u, v, 0.0), board(s, u, v, 0.016), board(s, u - np.sign(u) * 0.026, v * 0.84, 0.019)])
        m.grid(V(rim + [rim[0]]).transpose(1, 0, 2), ["7f6140", "8d6d47", "9b7a52"], 0, out=board(s, 0, 0, -0.1), split=True)
    m.save("dandelion_hull")


POST = -2.835
BOARD = dict(z=0.93, half=0.58, y=0.508, h=0.095, off=0.027)   # NAME in js/props.js


def board(s, u, v, d):
    """a point of the nameboard on side s: u -1 .. 1 from its stern end to its bow end, v -1 .. 1 up, d m out of the planks"""
    y, z = BOARD["y"] + v * BOARD["h"], BOARD["z"] + u * BOARD["half"]
    t = z / L
    x = 0.992 * sqrt(1 - (t / 0.992) ** 2) * (1 - 0.3 * max(0, t) ** 3)
    x1 = 0.992 * sqrt(1 - ((z + 0.01) / L / 0.992) ** 2) * (1 - 0.3 * ((z + 0.01) / L) ** 3)
    n = unit([1, 0, -(x1 - x) / 0.01])
    o = BOARD["off"] + d
    return V([s * (x + n[0] * o), lift(y, t), z + n[2] * o])


def board_edge():
    """round a board: half round ends, and points along its straight sides, which have to bend with the planks"""
    r = BOARD["h"] / BOARD["half"]
    end = [(1 - r + r * cos(a), sin(a)) for a in np.linspace(-pi / 2, pi / 2, 8)]
    side = [(u, 1.0) for u in np.linspace(1 - r, -1 + r, 7)[1:-1]]
    half = end + side
    return half + [(-u, -v) for u, v in half]


def cushion(w, h, d):
    m = Mesh()
    P, C = [], []
    for v in np.linspace(-1, 1, 7):
        row = []
        for k in range(16):
            a = tau * (k + 0.5) / 16
            q = lambda c, e: np.sign(c) * abs(c) ** e
            f = cos(v * pi / 2) ** 0.45 if abs(v) < 1 else 0
            x, z = q(cos(a), 0.5), q(sin(a), 0.5)
            pinch = 1 - 0.06 * (1 - (abs(x) * abs(z)))
            row.append([x * f * w / 2 * pinch, np.sin(v * pi / 2) * h * (1 - 0.55 * (abs(x * z) * f) ** 2), z * f * d / 2 * pinch])
        P.append(row)
        C.append(mix("d9695a", mix(CORAL, "ffab98", ss(0.4, 1, v)), ss(-0.6, 0.3, v)))
    return m.grid(V(P), C, 1, True)


def coil(m, at):
    """one rope laid down in two and a half turns, each a third into the one below; its end lies on the boards"""
    r, R, rise, turns = 0.036, 0.185, 0.049, 2.5
    x, y, z = at[0], at[1] + r * 0.9, at[2]
    a0 = 0.75 * pi   # where the tail runs into the ring
    c, t = V([x + R * cos(a0), y, z + R * sin(a0)]), V([-sin(a0), 0, cos(a0)])
    away = V([cos(a0), 0, sin(a0)])
    line = [[*(c - t * q + away * w), r * k] for q, w, k in ((0.30, 0.10, 1.12), (0.20, 0.03, 1), (0.10, 0.004, 1))]
    n = 34
    for k in range(n + 1):
        u = turns * k / n
        a = a0 + tau * u
        q = R + 0.007 * sin(a * 1.4 + 1) - (0.02 * ss(turns - 0.25, turns, u))
        line.append([x + q * cos(a), y + rise * u, z + q * sin(a), r])
    m.tube(line, 5, 43, lambda k, a: mix("7d5f33", mix(ROPE, "e6cd9a", ss(0.5, 1, cos(a))), ss(-0.55, 0.45, cos(a))), side=(0, 1, 0), ends=(1, 1))


def strap(m, w, y, z0, z1, h=0.034):
    """a brass strap, one plate on either side (x = +-w), from the hinge at z0 to its round end at z1"""
    d = 1 if z1 > z0 else -1
    edge = [(z0, -h)] + [(z1 - d * h + d * h * cos(a), h * sin(a)) for a in np.linspace(-pi / 2, pi / 2, 6)] + [(z0, h)]
    for sd in (1, -1):
        c = [sd * (w + 0.009), y, (z0 + z1) / 2]
        P = [[[sd * (w - 0.006), y + b, z] for z, b in edge], [[sd * (w + 0.007), y + b * 0.86, z] for z, b in edge], [c] * len(edge)]
        m.grid(V(P), ["8a6424", BRASS, "d2a44a"], 0, True, out="+x" if sd > 0 else "-x")


def rudder():
    m = Mesh()
    # the blade under its narrow neck: rows of height, how far aft it reaches, how thick it is
    P, C = [], []
    for y, aft, w in ((-0.45, 0.09, 0.018), (-0.44, 0.165, 0.03), (-0.38, 0.225, 0.037), (-0.24, 0.258, 0.04), (0.0, 0.262, 0.04), (0.18, 0.225, 0.04), (0.32, 0.16, 0.04), (0.44, 0.118, 0.04), (0.75, 0.108, 0.041), (0.95, 0.114, 0.046), (1.005, 0.114, 0.044), (1.03, 0.088, 0.03)):
        z = POST - 0.035
        P.append([[w * 0.55, y, z], [w, y, z - 0.024], [w, y, z - aft * 0.78], [w * 0.4, y, z - aft], [-w * 0.4, y, z - aft], [-w, y, z - aft * 0.78], [-w, y, z - 0.024], [-w * 0.55, y, z]])
        C.append(mix("7a5a3a", "b9905f", ss(-0.12, 0.1, y)))
    top = V([[0, 1.03, POST - 0.085]] * 8)
    m.grid(V([[[0, -0.45, POST - 0.1]] * 8] + P + [top]), [C[0]] + C + [C[-1]], 1, True)
    # two brass pintles: a barrel on the hinge, a strap on the post and one on the blade, round at their ends
    for y in (0.2, 0.68):
        m.lathe([(0, -0.07), (0.024, -0.056), (0.024, 0.056), (0, 0.07)], 8, [BRASS, BRASS, "d2a44a", "d2a44a"], (0, y, POST - 0.018), 1)
        strap(m, 0.044, y, POST + 0.0, POST + 0.092)
        strap(m, 0.041, y, POST - 0.036, POST - 0.128)
    # the tiller, over the gunwale to where he stands
    m.tube([[0, 0.975, POST - 0.155, 0.033], [0, 0.985, -2.7, 0.034], [0.01, 1.065, -2.3, 0.033], [0.04, 1.055, -1.92, 0.03], [0.05, 1.045, -1.74, 0.036]], 8, 7, lambda k, a: mix(WOOD, "b9976a", k * 0.8), ends=(1, 1))
    m.save("dandelion_rudder")


# ------------------------------------------------------------------------------------------------ the mooring pole
def pole():
    """as W.moorings has it: its foot at y 0, 1.5 m under the sea, stripes 0.62 m high, 0.31 the first edge (the code's cylinders stand on their middles)"""
    m, SEA, N = Mesh(), 1.5, 14
    red, yellow = "b55d4c", "e8c46a"
    R = lambda y: np.interp(y, [0, 1.3, 1.9, 3.0, 4.0], [0.165, 0.163, 0.15, 0.137, 0.131])
    edge = lambda i, a: 0.02 * sin(a * 2 + i * 2.3) + 0.012 * sin(a * 3 + i * 4.1) + 0.006 * sin(a * 5 + i)
    tide = lambda a: 0.03 * sin(a + 1) + 0.016 * sin(3 * a)
    TOP = 3.83
    cuts = [0.0, SEA + 0.19, 2.17, 2.79, 3.41, TOP]
    cols = (red, yellow, red, yellow, red)
    for i, (y0, y1) in enumerate(zip(cuts, cuts[1:])):
        c = cols[i]
        lo, hi = ("4d322b", "6f3f34") if i == 0 else (mix(c, "8f4a3c" if c == red else "c99b4a", 0.25), c)
        w = lambda j, a, i=i: 0 if i + j in (0, 5) else tide(a) if i + j == 1 else edge(i + j, a)
        m.lathe([(R(y0), y0), (R(y1), y1)], N, [lo, hi], ink=1, wob=w)
    # one normal all the way up: the stripes are paint, not collars
    k = V(m.p)
    m.n = list(unit(np.stack([k[:, 0], 0 * k[:, 1] + 0.005, k[:, 2]], 1)))
    # the turned head, and its ball; the ball's top is a hand over the old pole's (4.03)
    m.lathe([(0.131, TOP), (0.165, TOP + 0.022), (0.165, TOP + 0.052), (0.128, TOP + 0.078), (0.092, TOP + 0.135), (0.03, TOP + 0.155)], N, ["8f4a3c", "a45242", red, "a45242", "c26a57", "c26a57"])
    m.lathe([(0.071 * cos(a), 4.052 + 0.071 * sin(a)) for a in np.radians((-62, -31, 0, 30, 60, 90))], 11, ["8f6a26", "a88232", "c09843", "cfa850", "dcb65c", "dcb65c"])
    # two slivers where the paint is gone, each from the edge of a stripe
    for a0, y0, h, w, hang in ((0.55, 2.79, 0.22, 0.04, -1), (3.75, 2.17, 0.20, 0.04, 1)):
        y0 += edge((2.17, 2.79, 3.41).index(y0) + 2, a0) - hang * 0.012
        P = lambda x, k, o: V([(R(y0) * 1.004 + o) * cos(a0 + x / R(y0)), y0 + hang * h * k, (R(y0) * 1.004 + o) * sin(a0 + x / R(y0))])
        k0 = len(m.p)
        ring = [P(x * w, k, 0.002) for x, k in ((-0.75, 0), (0.85, 0), (1.0, 0.3), (0.5, 0.62), (0.3, 0.86), (0.05, 1), (-0.45, 0.7), (-0.95, 0.35))]
        m.grid(V([ring, [P(0, 0.4, 0.004)] * 8]), ["a87a50", "c29768"], 0, True, out=(0, y0, 0))
        m.grid(V([[P(-0.1 * w, 0.1, 0.005), P(0.12 * w, 0.1, 0.005)], [P(-0.2 * w, 0.72, 0.005), P(-0.1 * w, 0.72, 0.005)]]), "7d5838", 0, out=(0, y0, 0))
        for q in range(k0, len(m.p)):
            m.n[q] = unit([m.p[q][0], 0, m.p[q][2]])
    # a fat rope, three times round the red under the head: one skin, dark in its two grooves; its end hangs
    y0, d = 3.50, 0.062
    q = R(y0)
    prof, tone = [(q, y0 - 0.014)], ["8a7a60"]
    for k in range(3):
        prof += [(q + 0.044, y0 + k * d + 0.003), (q + 0.044, y0 + k * d + 0.037)] + ([(q + 0.02, y0 + (k + 0.5) * d + 0.02)] if k < 2 else [])
        tone += ["d9c9a2", "f3e6c6"] + (["5f4d38"] if k < 2 else [])
    m.lathe(prof + [(q, y0 + 2 * d + 0.054)], 12, tone + ["b3a27e"], ink=1, wob=lambda j, a: 0.010 * sin(a + 0.4) * (1 if 0 < j < 9 else 0.5))
    q = R(y0) + 0.05
    m.tube([[q * 0.97, y0 + 0.08, 0.03, 0.034], [q + 0.03, y0 + 0.0, 0.06, 0.036], [q + 0.012, y0 - 0.14, 0.075, 0.033], [q + 0.02, y0 - 0.32, 0.065, 0.031], [q + 0.018, y0 - 0.38, 0.062, 0.042]], 5, 5, lambda k, a: mix("b3a27e", "f3e6c6", 0.5 + 0.5 * cos(a)), ends=(0, 1))
    # it leans three degrees, about the place where it stands in the water
    T = rot("z", -3 * pi / 180)
    m.p = [T @ (p - V([0, SEA, 0])) + V([0, SEA, 0]) for p in m.p]
    m.n = [T @ n for n in m.n]
    m.save("mooring_pole")


# ------------------------------------------------------------------------------------------------ the leaf flag
def flag():
    """its foot at y 0; +z looks the way he comes from, the leaf flies to +x"""
    m = Mesh()
    line = [[0.0, -0.12, 0, 0.044], [0.035, 0.6, 0.01, 0.041], [0.05, 1.2, 0.0, 0.037], [0.03, 1.8, -0.01, 0.034], [-0.01, 2.27, 0, 0.032]]
    bark = lambda k, a: mix(mix("8a6a4c", "c2a27c", 0.5 + 0.5 * sin(a * 2 + k * 5)), "7a5a40", ss(0.25, 0, k) * 0.7)
    m.tube(line, 8, 5, bark, ends=(0, 0), side=(0, 0, 1))
    m.lathe([(0.03, 2.25), (0.07, 2.295), (0.074, 2.345), (0.046, 2.395), (0, 2.408)], 8, ["8a6a4c", "a98862", "bb9a72", "ceb08a", "ceb08a"], (-0.012, 0, 0))
    # three rounded stones round its foot, sunk in the grass, moss where they meet it
    for x, z, r, h, c, sd in ((0.15, 0.11, 0.185, 0.155, "7d756b", 0), (-0.17, 0.07, 0.165, 0.125, "867d72", 2), (0.0, -0.17, 0.18, 0.145, "746c64", 4)):
        w = lambda a: 1 + 0.07 * sin(2 * a + sd) + 0.03 * sin(3 * a + 2 * sd)
        P = [[[x + cos(a) * r * k * w(a), y * h, z + sin(a) * r * k * w(a)] for a in np.arange(9) * tau / 9] for k, y in ((1.0, -0.3), (0.94, 0.42), (0.6, 0.88), (0, 1.0))]
        m.grid(V(P), ["4c5534", mix(c, "5f6a42", 0.35), c, mix(c, "b5aa9a", 0.3)], 1, True)

    # the leaf: s along it, v across it (-1 its lower edge)
    def mid(s):   # one bow to the wind; only the last hand of it curls, the same way
        return V([0.075 + 1.10 * s - 0.03 * ss(0.8, 1, s), 2.12 + 0.17 * sin(pi * s * 0.75) - 0.13 * s * s, 0.06 * s * s + 0.02 * ss(0.8, 1.1, s)])

    def wide(s):
        return 0.315 * (sin(pi * min(1, s) ** 0.68)) ** 0.72 * (1 - 0.16 * s) if 0 < s < 1 else 0

    def leaf(s, v, side=0):
        p, t = mid(s), unit(mid(min(1, s + 0.01)) - mid(max(0, s - 0.01)))
        n = unit(np.cross(t, [0, 1, 0]))   # (to +z)
        up = np.cross(n, t)
        w = wide(s)
        cup = 0.36 * w * v * v
        th = 0.019 * (1 - 0.5 * v * v) * min(1, w / 0.06)
        return p + up * v * w + n * (cup + side * th)

    S = [0, 0.008, 0.032, 0.075, 0.135, 0.215, 0.31, 0.415, 0.52, 0.625, 0.725, 0.815, 0.895, 0.96, 1.0]
    K = [-1, -0.5, 0, 0.5, 1]
    body, sun, vein = "9cc85a", "cfe88a", "6fa04a"

    def tint(s, v, side):
        c = mix(body, "86b64c", ss(0.0, -0.9, v))
        c = mix(c, sun, ss(0.5, 1.0, v) * 0.9 + ss(0.75, 1, s) * 0.25)
        return mix(c, "7fae48", 0.25) if side < 0 else c

    for sd in (1, -1):
        P = V([[leaf(s, v, sd if abs(v) < 1 else 0) for v in K] for s in S])
        C = V([[tint(s, v, sd) for v in K] for s in S])
        m.grid(P, C, 1, out="+z" if sd > 0 else "-z")
        # the midrib and its veins lie on it
        rib = [[leaf(s, v, sd) + V([0, 0, sd * d]) for v, d in ((-0.022 * (1.1 - s) / max(0.05, wide(s)), 0.013), (0.022 * (1.1 - s) / max(0.05, wide(s)), 0.013))] for s in S[2:-1]]
        m.grid(V(rib), vein, 0, out="+z" if sd > 0 else "-z")
        for s0 in (0.16, 0.34, 0.52):
            for e in (1, -1):
                row = []
                for k in (0, 0.5, 1) if sd > 0 else (0, 1):
                    s, v, h = s0 + 0.15 * k, e * (0.05 + 0.75 * k), 0.017 * (1 - 0.8 * k)
                    row.append([leaf(s - h, v, sd) + V([0, 0, sd * 0.011]), leaf(s + h, v, sd) + V([0, 0, sd * 0.011])])
                m.grid(V(row), mix(vein, body, 0.25), 0, out="+z" if sd > 0 else "-z")
    # its stalk comes out of the lashing; three turns of rope that touch, one skin, all the way round
    m.tube([[0.03, 2.0, 0.0, 0.02], [0.06, 2.075, 0.0, 0.021], [0.14, 2.142, 0.004, 0.016]], 5, 2, vein, ends=(0, 0))
    y, d = 1.925, 0.043
    prof, tone = [(0.032, y - 0.016)], ["8a7038"]
    for k in range(3):
        prof += [(0.051, y + k * d - 0.010), (0.051, y + k * d + 0.012)] + ([(0.040, y + (k + 0.5) * d)] if k < 2 else [])
        tone += ["cdb07a", "e2cc9c"] + (["6e5630"] if k < 2 else [])
    m.lathe(prof + [(0.032, y + 2 * d + 0.02)], 8, tone + ["a88a54"], (0.016, 0, -0.003), 1)
    # one short coral ribbon under the lashing
    for q, sg in (([[0.05, 1.945, 0.045], [0.13, 1.88, 0.07], [0.22, 1.87, 0.05], [0.31, 1.78, 0.08]], 1), ([[0.04, 1.94, 0.05], [0.075, 1.84, 0.085], [0.12, 1.74, 0.07], [0.14, 1.63, 0.095]], -1)):
        c = spline(q, 4)
        t = unit(np.gradient(c, axis=0))
        side = unit(np.cross(t, [0, 0, 1]))
        w = V([0.024, 0.034, 0.038, 0.04, 0.042])[:, None]
        cut = V([0, 0, 0, 0, 0.035])[:, None] * t
        f = V([0, 0, 0.006])
        P = np.stack([c - side * w + cut, c - cut * 0.2 + f, c + side * w + cut, c - cut * 0.2 - f], 1)
        m.grid(P, ["d9695a", "ff8f7a", "ff8f7a", "ff8f7a", "ffa794"], 1, True)
    m.save("leaf_flag")


hull()
rudder()
pole()
flag()
if __name__ == "__main__":
    root = Path.cwd()
    assert (root / "tools/pack-kit.mjs").exists(), "run it from the game root"
    if "--dry" not in sys.argv:
        with TemporaryDirectory(dir=root) as d:
            Path(d, "mesh.json").write_text(json.dumps(parts))
            subprocess.run(["node", "tools/art/boat/pack.mjs", d], check=True)
