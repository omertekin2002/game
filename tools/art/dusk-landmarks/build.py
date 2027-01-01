"""Duskwick's landmarks in metres, Y up, front +Z: the chimney, the Old Fan's frame, the two door banks,
the star alcove, the coral beside the Cupboard and the broken arch. Everything is drawn from numbers here."""

import json
import os
import subprocess
import sys
from math import cos, hypot, pi, radians, sin, tau
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
WORK = Path(os.environ.get('LANDMARKS_WORK') or Path.home() / 'starseed-art/work/dusk-landmarks/build')
KIT = {}
V = np.array


# ------------------------------------------------------------------ colour
def rgb(c):
    """hex -> linear"""
    if not isinstance(c, str):
        return V(c, float)
    s = V([int(c[i : i + 2], 16) for i in (0, 2, 4)]) / 255
    return np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)


def mix(a, b, k):
    a, b, k = rgb(a), rgb(b), np.clip(np.asarray(k, float), 0, 1)
    return a + (b - a) * (k[..., None] if k.ndim else k)


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def norm(a):
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)


def rand(*k):
    """a steady number 0-1 for a few integers"""
    h = sin(sum((i + 1) * 127.1 * (x + 1.7) for i, x in enumerate(k))) * 43758.5453
    return h - np.floor(h)


def wave(p, seed, f):
    """slow lumps, about -1 to 1"""
    p = np.asarray(p, float)
    o = 0
    for i in range(3):
        d = V([sin(seed * 3.1 + i * 2.1), cos(seed * 1.7 + i * 1.3), sin(seed * 2.3 + i * 4.1)])
        o = o + np.sin(p @ (d * f * (0.8 + 0.35 * i)) + seed * 5 + i * 1.9)
    return o / 2.2


# ------------------------------------------------------------------ a mesh made of pieces
def corner_normals(p, f):
    n = np.zeros_like(p)
    for i in range(3):
        a, b, c = p[f[:, i]], p[f[:, (i + 1) % 3]], p[f[:, (i + 2) % 3]]
        x = np.cross(b - a, c - a)
        l = np.linalg.norm(x, axis=1)
        w = np.arctan2(l, ((b - a) * (c - a)).sum(1)) / np.maximum(l, 1e-12)
        np.add.at(n, f[:, i], x * w[:, None])
    return norm(n)


def flat_normals(p, f):
    """as corner_normals, the large faces counting for more: they stay flat and the bevels turn between them"""
    n = np.zeros_like(p)
    x = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    x *= np.linalg.norm(x, axis=1, keepdims=True)
    for i in range(3):
        np.add.at(n, f[:, i], x)
    return norm(n)


def thin(p, f, target, error=0.4):
    """a closed surface with about `target` triangles left"""
    WORK.mkdir(parents=True, exist_ok=True)
    a, b = WORK / 'thin-in.json', WORK / 'thin-out.json'
    a.write_text(json.dumps([{'points': p[:, :3].tolist(), 'faces': f.tolist(), 'target': int(target), 'error': error}]))
    subprocess.run(['node', HERE / 'pack.mjs', 'simplify', a, b], check=True, cwd=ROOT)
    g = V(json.loads(b.read_text())[0]['faces']).reshape(-1, 3)
    used, inv = np.unique(g, return_inverse=True)
    return p[used], inv.reshape(-1, 3)


class Mesh:
    def __init__(self, name, most):
        self.name, self.most, self.parts = name, most, []

    def add(self, p, f, color, ink=1, n=None, glow=0, shade=1.0):
        """shade: how much of the baked shadow this piece takes"""
        p, f = np.asarray(p, float), np.asarray(f, int).reshape(-1, 3)
        a = p[f]
        keep = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) > 1e-7
        f = f[keep]
        n = corner_normals(p, f) if n is None else norm(np.asarray(n, float))
        c = np.broadcast_to(np.asarray(rgb(color) if isinstance(color, str) else color, float), p.shape).copy()
        self.parts.append(dict(p=p, f=f, n=n, c=c, g=np.broadcast_to(float(glow) if np.isscalar(glow) else glow, len(p)).copy(), k=np.full(len(p), float(ink)), s=np.full(len(p), float(shade))))
        return self.parts[-1]

    def cull(self, part, gone):
        """leave out the triangles all of whose corners (and middle) are `gone` (a test of points)"""
        p, f = part['p'], part['f']
        m = p[f].mean(1)
        g = gone(p)
        part['f'] = f[~(g[f].all(1) & gone(m))]

    def finish(self, ao=(24, 1.2, 0.5), tint='6f5a78', floor=None, lift=0.03):
        P, F, N, C, G, K, S, o = [], [], [], [], [], [], [], 0
        for q in self.parts:
            used, inv = np.unique(q['f'], return_inverse=True)
            if not len(used):
                continue
            for l, k in zip((P, N, C, G, K, S), 'pncgks'):
                l.append(q[k][used])
            F.append(inv.reshape(-1, 3) + o)
            o += len(used)
        p, n, c, g, k, s = map(np.concatenate, (P, N, C, G, K, S))
        f = np.concatenate(F)
        if ao:
            occ = shadow(p, n, f, ao[0], ao[1], floor, lift) * s
            c = c * (1 - ao[2] * occ[:, None] * (1 - rgb(tint) / rgb(tint).max() * 0.55))
        assert np.isfinite(p).all() and np.isfinite(n).all()
        flat = np.linalg.norm(n, axis=1) < 0.5
        n[flat] = [0, 1, 0]
        print(f'{self.name:22}{len(f):6} / {self.most}   x {p[:,0].min():.2f} {p[:,0].max():.2f}  y {p[:,1].min():.2f} {p[:,1].max():.2f}  z {p[:,2].min():.2f} {p[:,2].max():.2f}', flush=True)
        if len(f) > self.most:
            raise SystemExit(f'{self.name} is over its triangles: ' + ' '.join(str(len(q["f"])) for q in self.parts))
        assert len(p) < 65536
        KIT[self.name] = {
            'POSITION': np.round(p, 5).ravel().tolist(), 'NORMAL': np.round(n, 4).ravel().tolist(), 'COLOR_0': np.round(np.clip(c, 0, 1), 5).ravel().tolist(),
            '_GLOW': np.round(g, 3).tolist(), '_INK': k.tolist(), 'indices': f.ravel().tolist(),
        }


def shadow(p, n, f, rays, reach, floor, lift):
    """how much of the sky over each corner the rest shuts out within `reach` m (0-1, near things more)"""
    r = np.random.default_rng(5)
    u, v = r.random(rays), (np.arange(rays) + 0.5) / rays
    d = np.stack([np.sqrt(v) * np.cos(tau * u), np.sqrt(v) * np.sin(tau * u), np.sqrt(1 - v)], 1)
    a = np.where(np.abs(n[:, :1]) < 0.8, V([[1.0, 0, 0]]), V([[0, 1.0, 0]]))
    t = norm(np.cross(a, n))
    b = np.cross(n, t)
    D = (t[:, None] * d[None, :, :1] + b[:, None] * d[None, :, 1:2] + n[:, None] * d[None, :, 2:]).reshape(-1, 3)
    O = np.repeat(p + n * lift, rays, 0)
    A, E1, E2 = p[f[:, 0]], p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]
    hit = np.full(len(D), np.inf)
    mid, rad = p[f].mean(1), np.linalg.norm(p[f] - p[f].mean(1, keepdims=True), axis=2).max(1)
    for s in range(0, len(D), rays * 16):
        o, w = O[s : s + rays * 16], D[s : s + rays * 16]
        c0 = o.mean(0)
        near = np.linalg.norm(mid - c0, axis=1) < reach + rad + np.linalg.norm(o - c0, axis=1).max()
        if not near.any():
            continue
        e1, e2, v0 = E1[near], E2[near], A[near]
        h = np.cross(w[:, None], e2[None])
        det = (h * e1[None]).sum(2)
        with np.errstate(divide='ignore', invalid='ignore'):
            i = 1 / det
            q = o[:, None] - v0[None]
            uu = (q * h).sum(2) * i
            z = np.cross(q, e1[None])
            vv = (z * w[:, None]).sum(2) * i
            tt = (z * e2[None]).sum(2) * i
            ok = (np.abs(det) > 1e-10) & (uu >= 0) & (vv >= 0) & (uu + vv <= 1) & (tt > 1e-4)
        hit[s : s + rays * 16] = np.where(ok, tt, np.inf).min(1)
    if floor is not None:
        with np.errstate(divide='ignore', invalid='ignore'):
            tf = np.where(D[:, 1] < -1e-3, (floor - O[:, 1]) / D[:, 1], np.inf)
        hit = np.minimum(hit, np.where(tf > 0, tf, 0))
    return np.clip(1 - hit / reach, 0, 1).reshape(-1, rays).mean(1) * 1.35


# ------------------------------------------------------------------ shapes with a formula
def tri_rows(rows, close=True):
    """rows of vertex numbers (a row of one is a pole) -> triangles, outward for rows that run counterclockwise seen from the last"""
    f = []
    for a, b in zip(rows, rows[1:]):
        m = max(len(a), len(b))
        for i in range(m if close else m - 1):
            l, r, u, v = a[i % len(a)], a[(i + 1) % len(a)], b[i % len(b)], b[(i + 1) % len(b)]
            if l != r:
                f.append((l, r, u))
            if u != v:
                f.append((r, v, u))
    return f


def loaf(c, s, n, rows, p=2.6, yaw=0, lump=0.05, seed=1):
    """a sea-worn stone: a superellipsoid round c, half sizes s, with slow lumps. rows: heights -1..1 -> points, faces, height"""
    P, R = [], []
    for y in (*rows, None):
        if y is None:
            R.append([len(P)])
            P.append([0, 1, 0])
            continue
        r = (1 - abs(y) ** p) ** (1 / p)
        R.append(list(range(len(P), len(P) + n)))
        for i in range(n):
            a = -tau * (i + 0.5 * (len(R) % 2)) / n
            x, z = cos(a), sin(a)
            k = r / (abs(x) ** p + abs(z) ** p) ** (1 / p)
            P.append([x * k, y, z * k])
    P = V(P)
    h = P[:, 1].copy()
    q = P * (1 + lump * wave(P, seed, 2.2))[:, None] * V(s)
    cs, sn = cos(yaw), sin(yaw)
    q = np.stack([q[:, 0] * cs + q[:, 2] * sn, q[:, 1], -q[:, 0] * sn + q[:, 2] * cs], 1) + V(c)
    return q, V(tri_rows(R)), h


def block(size, bevel, fn=None):
    """a stone with rounded edges, size (x, y, z), its middle at 0; fn bends it"""
    s = V(size) / 2
    P, F, seen = [], [], {}
    ax = [V([-h, -h + bevel, h - bevel, h]) for h in s]

    def vert(i, j, k):
        if (i, j, k) not in seen:
            q = V([ax[0][i], ax[1][j], ax[2][k]])
            c = np.clip(q, -s + bevel, s - bevel)
            d = q - c
            l = np.linalg.norm(d)
            q = c + d / l * bevel if l > 1e-9 else q
            seen[i, j, k] = len(P)
            P.append(q)
        return seen[i, j, k]

    e = 3
    for a in range(e):
        for b in range(e):
            for q, flip in [
                ([(0, a, b), (0, a + 1, b), (0, a + 1, b + 1), (0, a, b + 1)], 1), ([(e, a, b), (e, a + 1, b), (e, a + 1, b + 1), (e, a, b + 1)], 0),
                ([(a, 0, b), (a + 1, 0, b), (a + 1, 0, b + 1), (a, 0, b + 1)], 0), ([(a, e, b), (a + 1, e, b), (a + 1, e, b + 1), (a, e, b + 1)], 1),
                ([(a, b, 0), (a + 1, b, 0), (a + 1, b + 1, 0), (a, b + 1, 0)], 1), ([(a, b, e), (a + 1, b, e), (a + 1, b + 1, e), (a, b + 1, e)], 0),
            ]:
                i = [vert(*x) for x in q]
                i = i[::-1] if flip else i
                F += [(i[0], i[1], i[2]), (i[0], i[2], i[3])]
    p = V(P)
    return (p if fn is None else fn(p)), V(F)


def sweep(path, n, ref=(0, 0, 1)):
    """a round limb through [(x, y, z, r)], thin to a point where r is 0"""
    c, r = V([q[:3] for q in path], float), [q[3] for q in path]
    P, R = [], []
    u = None
    for i in range(len(c)):
        t = norm(c[min(i + 1, len(c) - 1)] - c[max(i - 1, 0)])
        w = V(ref, float) if u is None else u
        v = norm(np.cross(t, w))
        u = np.cross(v, t)
        if r[i] == 0:
            R.append([len(P)])
            P.append(c[i])
            continue
        R.append(list(range(len(P), len(P) + n)))
        for k in range(n):
            a = tau * k / n
            P.append(c[i] + r[i] * (u * cos(a) + v * sin(a)))
    return V(P), V(tri_rows(R)), R


def upright(p, f):
    """turn a closed surface's triangles outward"""
    a, b, c = p[f[:, 0]], p[f[:, 1]], p[f[:, 2]]
    return f if (a * np.cross(b, c)).sum() > 0 else f[:, ::-1]


# ------------------------------------------------------------------ smooth unions
def surface(fn, lo, hi, h, target, error=0.5, snug=False, near=None):
    """the surface fn = 0 (below 0 inside) as a thinned mesh with fn's own normals (naive surface nets). h: the grid's pitch (or one each way); snug: laid back on the surface after the thinning; near(points): how much larger than it is a place counts in the thinning"""
    lo, hi, h = V(lo, float), V(hi, float), np.broadcast_to(V(h, float), 3)
    n = np.ceil((hi - lo) / h).astype(int) + 1
    g = np.stack(np.meshgrid(*[lo[i] + h[i] * np.arange(n[i]) for i in range(3)], indexing='ij'), -1)
    d = fn(g.reshape(-1, 3)).reshape(n)
    inside = d < 0
    cells = n - 1
    acc, cnt = np.zeros((*cells, 3)), np.zeros(cells)
    corner = lambda a: tuple(slice(a[i], a[i] + cells[i]) for i in range(3))
    for ax in range(3):
        for i in (0, 1):
            for j in (0, 1):
                a = [0, 0, 0]
                a[(ax + 1) % 3], a[(ax + 2) % 3] = i, j
                b = a.copy()
                b[ax] = 1
                da, db = d[corner(a)], d[corner(b)]
                x = (da < 0) != (db < 0)
                with np.errstate(divide='ignore', invalid='ignore'):
                    t = np.where(x, da / (da - db), 0)
                q = np.broadcast_to(V(a, float), (*cells, 3)).copy()
                q[..., ax] += t
                acc += q * x[..., None]
                cnt += x
    on = cnt > 0
    num = np.full(cells, -1)
    num[on] = np.arange(on.sum())
    base = np.stack(np.meshgrid(*[np.arange(c) for c in cells], indexing='ij'), -1)
    P = lo + h * (base[on] + acc[on] / cnt[on][:, None])
    F = []
    for ax in range(3):
        b, c = (ax + 1) % 3, (ax + 2) % 3
        s = [slice(None)] * 3
        s[ax], s[b], s[c] = slice(0, cells[ax]), slice(1, cells[b]), slice(1, cells[c])
        s2 = list(s)
        s2[ax] = slice(1, cells[ax] + 1)
        a0, a1 = inside[tuple(s)], inside[tuple(s2)]
        for sign, m in ((1, a0 & ~a1), (-1, ~a0 & a1)):
            i = np.argwhere(m)
            if not len(i):
                continue
            i[:, b] += 1
            i[:, c] += 1

            def at(x, y):
                j = i.copy()
                j[:, b] -= x
                j[:, c] -= y
                return num[tuple(j.T)]

            q = np.stack([at(1, 1), at(0, 1), at(0, 0), at(1, 0)], 1)
            q = q if sign > 0 else q[:, ::-1]
            F += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    F = np.concatenate(F)
    assert (F >= 0).all(), 'the surface leaves its box'
    for _ in range(3):
        P = P - grad(fn, P) * fn(P)[:, None] * 0.9
    if near is None:
        P, F = thin(P, F, target, error)
    else:
        k = near(P)[:, None]
        P, F = thin(np.concatenate([P * k, P], 1), F, target, error)
        P = P[:, 3:]
    if snug:
        face = lambda q: np.cross(q[F[:, 1]] - q[F[:, 0]], q[F[:, 2]] - q[F[:, 0]])
        for _ in range(4):   # back onto it, but where that would fold a triangle over
            Q = P - grad(fn, P) * fn(P)[:, None] * 0.6
            old, new = face(P), face(Q)
            l = np.linalg.norm(old, axis=1) * np.linalg.norm(new, axis=1)
            fold = np.unique(F[(old * new).sum(1) < 0.7 * l])
            Q[fold] = P[fold]
            P = Q
    return P, F, norm(grad(fn, P, h.min() * 0.6))


def grad(fn, p, e=0.01):
    g = np.stack([fn(p + V(d) * e) - fn(p - V(d) * e) for d in np.eye(3)], 1) / (2 * e)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-6)


def join(k, *d):
    """a union with a soft seam k wide"""
    o = d[0]
    for x in d[1:]:
        h = np.maximum(k - np.abs(o - x), 0) / k
        o = np.minimum(o, x) - h * h * k / 4
    return o


def ball(p, c, s, e=2.4, yaw=0, lump=0.0, seed=1, f=1.6):
    """about the distance to a pillow with half sizes s"""
    q = p - V(c, float)
    cs, sn = cos(yaw), sin(yaw)
    q = np.stack([q[:, 0] * cs - q[:, 2] * sn, q[:, 1], q[:, 0] * sn + q[:, 2] * cs], 1)
    r = (np.abs(q / V(s, float)) ** e).sum(1) ** (1 / e)
    g = np.linalg.norm(q / V(s, float) ** 2, axis=1) / np.maximum(np.linalg.norm(q / V(s, float), axis=1), 1e-6)
    d = (r - 1) / np.maximum(g, 1e-6)
    return d - lump * wave(p, seed, f) if lump else d


def bone(p, a, b, ra, rb):
    """a round limb from a to b"""
    a, b = V(a, float), V(b, float)
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)


# ------------------------------------------------------------------ things that lie on a surface
class Skin:
    """the surface fn = 0 as `parts` draw it: put(points, lift) -> where they lie on it, and its normals there"""

    def __init__(self, fn, *parts):
        self.fn, self.parts = fn, parts

    def put(self, q, lift=0.0):
        q = np.atleast_2d(np.asarray(q, float)).copy()
        for _ in range(24):
            q -= grad(self.fn, q) * self.fn(q)[:, None] * 0.8
        n = grad(self.fn, q, 0.05)
        o, best = q + n * 0.35, np.full(len(q), np.inf)
        for part in self.parts:
            a, b, c = (part['p'][part['f'][:, i]] for i in range(3))
            e1, e2 = b - a, c - a
            for i in range(len(q)):
                h = np.cross(-n[i], e2)
                det = (e1 * h).sum(1)
                with np.errstate(divide='ignore', invalid='ignore'):
                    w = o[i] - a
                    u = (w * h).sum(1) / det
                    z = np.cross(w, e1)
                    v = -(z @ n[i]) / det
                    t = (z * e2).sum(1) / det
                    ok = (np.abs(det) > 1e-10) & (u >= -1e-4) & (v >= -1e-4) & (u + v <= 1.0002) & (t > 0)
                if ok.any():
                    best[i] = min(best[i], t[ok].min())
        far = ~np.isfinite(best) | (best > 0.7)
        best[far] = 0.35
        return o - n * (best - lift)[:, None], n


def around(fn, x, z, a0, a1, height, count, far=3.4):
    """level places on the surface fn = 0, seen from an upright axis at (x, z): bearings a0 to a1, height(bearing) up"""
    q = []
    for a in np.linspace(a0, a1, count):
        r = np.linspace(far, 0.05, 160)
        P = np.stack([x + r * sin(a), np.full(160, height(a)), z + r * cos(a)], 1)
        q.append(P[np.argmax(fn(P) < 0)])
    return q


def band(m, skin, path, width, colors, lift=0.014, ridge=0.0, shade=0.5, glow=0):
    """a painted stripe along `path` on a skin: two or three rows of colour across (its upper edge last), `width` m, thin at both ends"""
    c = V(path, float)
    k, rows = len(c), len(colors)
    c, n = skin.put(c)
    t = norm(np.gradient(c, axis=0))
    up = np.cross(n, t)
    up = up * np.where((up @ V([0.03, 1, 0.02])) < 0, -1, 1)[:, None] if abs(up.mean(0)[1]) > 0.25 else up
    w = np.asarray(width(np.linspace(0, 1, k)) if callable(width) else np.full(k, width) * np.sin(pi * np.linspace(0.04, 0.96, k)) ** 0.5)
    P, N, C = [], [], []
    for r in range(rows):
        s = r / (rows - 1) - 0.5
        q, nn = skin.put(c + up * (w * s)[:, None], lift + (ridge if 0 < r < rows - 1 else 0))
        P.append(q), N.append(nn), C.append(np.tile(rgb(colors[r]), (k, 1)))
    P, N, C = np.stack(P, 1).reshape(-1, 3), np.stack(N, 1).reshape(-1, 3), np.stack(C, 1).reshape(-1, 3)
    f = []
    for i in range(k - 1):
        for r in range(rows - 1):
            a = i * rows + r
            f += [(a, a + rows, a + rows + 1), (a, a + rows + 1, a + 1)]
    f = V(f)
    out = (np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]) * N[f[:, 0]]).sum(1)
    f[out < 0] = f[out < 0][:, ::-1]
    return m.add(P, f, C, 0, n=N, shade=shade, glow=glow)


def spots(m, skin, at, color, seed=1, lift=0.014):
    """pores worn into a stone: (x, y, z, r) near its surface, each a small dark egg"""
    for i, (x, y, z, r) in enumerate(at):
        c, n = (q[0] for q in skin.put([[x, y, z]]))
        a = norm(np.cross(n, V([0.2, 1, 0.1])))
        b, w = np.cross(n, a), 0.62 + 0.3 * rand(i, seed)
        t = tau * rand(i, seed, 4)
        a, b = a * cos(t) + b * sin(t), b * cos(t) - a * sin(t)
        P, N = skin.put([c + r * (a * cos(tau * j / 6) + b * w * sin(tau * j / 6)) for j in range(6)], lift)
        f = V([(0, j, j + 1) for j in range(1, 5)])
        if (np.cross(P[1] - P[0], P[2] - P[0]) * n).sum() < 0:
            f = f[:, ::-1]
        m.add(P, f, color, 0, n=N, shade=0.3)


# ------------------------------------------------------------------ small growth
LEAF = [(0, 0), (0.34, 0.5), (0.72, 0.47), (0.97, 0.17), (0.97, -0.17), (0.72, -0.47), (0.34, -0.5)]


def leaf(m, at, tip, face, w, dark, light, puff=0.2):
    """a rounded leaf from `at` to `tip`, plump along its middle, darker round its edge"""
    at, tip = V(at, float), V(tip, float)
    a = tip - at
    l = np.linalg.norm(a)
    a, n = a / l, V(face, float)
    n = norm(n - a * (n @ a))
    s = np.cross(n, a)
    P = [at + a * l * u + s * w * v - n * w * 0.16 * abs(v) for u, v in LEAF] + [at + a * l * 0.5 + n * w * puff]
    N = [n + s * v * 0.9 + a * (u - 0.5) * 0.5 for u, v in LEAF] + [n]
    k = len(LEAF)
    f = [(k, (i + 1) % k, i) for i in range(k)] if np.cross(a, s) @ n > 0 else [(k, i, (i + 1) % k) for i in range(k)]
    m.add(P, f, V([mix(dark, light, 0.25 + 0.4 * u) for u, _ in LEAF] + [rgb(light)]), 0, n=N, shade=0.35)


VINE = ('1f5a55', '4fa596')


def vine(m, path, put, size=0.18, crown=6, seed=1, tones=VINE, width=0.6):
    """a teal vine lying along `path` on a surface (put(points, lift) -> places, normals): a stem, rounded leaves overlapping down it in turn, a tuft where it starts"""
    c = V(path, float)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
    at = lambda s: V([np.interp(s, d, c[:, i]) for i in range(3)])
    # the stem
    k = max(4, int(d[-1] / 0.16) + 1)
    q, n = put([at(s) for s in np.linspace(0, d[-1] * 0.97, k)], 0.02)
    t = norm(np.gradient(q, axis=0))
    s = np.cross(n, t) * np.linspace(0.1, 0.05, k)[:, None] * size
    P = np.stack([q + s, q - s], 1).reshape(-1, 3)
    f = [x for i in range(k - 1) for x in ((2 * i, 2 * i + 1, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 2))]
    if (np.cross(P[1] - P[0], P[3] - P[0]) * n[0]).sum() < 0:
        f = [x[::-1] for x in f]
    m.add(P, f, tones[0], 0, n=np.repeat(n, 2, 0), shade=0.3)

    def one(base, way, l, lift, w=width, tone=1.0):
        a, n0 = put([base], lift)
        b, n1 = put([a[0] + norm(V(way, float)) * l], lift + 0.02)
        leaf(m, a[0], a[0] + norm(b[0] - a[0]) * l, n0[0] + n1[0], l * w, mix(tones[0], '000000', 0.1 * (1 - tone)), mix(tones[1], tones[0], 0.35 * (1 - tone)))

    p, i = d[-1], 0
    a, n = put([at(p)], 0)
    end = norm(at(p) - at(p - 0.1))
    one(at(p) - end * size * 0.3, end, size * 0.75, 0.02)
    while p > size * 0.45:   # from the tip up, so that each lies over the one below it
        p -= size * 0.36
        k = p / d[-1]
        down = norm(at(min(d[-1], p + 0.05)) - at(max(0, p - 0.05)))
        n = put([at(p)], 0)[1][0]
        side = np.cross(n, down) * (1 if i % 2 else -1)
        one(at(p), side * (0.85 + 0.3 * rand(i, seed)) + down * 0.7, size * (1.08 - 0.3 * k) * (0.9 + 0.2 * rand(i, seed, 2)), 0.02 + 0.012 * (i % 2), tone=0.2 + 0.8 * rand(i, seed, 3))
        i += 1
    n = put([c[0]], 0)[1][0]
    up = norm(V([0, 1, 0]) - n * n[1])
    side = np.cross(n, up)
    for i in range(crown):
        a = (i / (crown - 1) - 0.5) * 3.9 + 0.2 * (rand(i, seed, 7) - 0.5)
        one(c[0], side * sin(a) + up * (cos(a) * 0.85 + 0.05), size * (1.15 + 0.3 * rand(i, seed)), 0.05 + 0.02 * (i % 2), 0.56, 0.3 + 0.7 * rand(i, seed, 5))
    one(c[0] + up * size * 0.1, up * 0.3 - side * 0.4, size * 0.9, 0.10, 0.6)


CORAL = ('b8473f', 'ff7f6c', 'ffd9c4')


def coral(m, base, scale, fingers, n=7, tones=CORAL, rows=((-0.12, 0.9), (0.22, 0.96), (0.52, 0.98), (0.8, 1.14))):
    """a plump finger coral: fingers as (lean x, lean z, height, radius)"""
    b = V(base, float)
    for x, z, h, r in fingers:
        top = V([x, h, z])
        path, col = [], []
        for t, k in rows:
            path.append((*(b + scale * V([x * t ** 0.8 if t > 0 else 0, h * t, z * t ** 0.8 if t > 0 else 0])), scale * r * k))
            col.append(mix(tones[0], tones[1], max(0, t) / 0.75))
        q = norm(top * V([0.75, 1, 0.75]))
        e = V(path[-1][:3])
        path += [(*(e + q * r * scale * 0.72), scale * r * 0.86), (*(e + q * r * scale * 1.12), scale * r * 0.42), (*(e + q * r * scale * 1.2), 0)]
        col += [mix(tones[1], tones[2], 0.8), rgb(tones[2]), rgb(tones[2])]
        p, f, R = sweep(path, n, ref=(0.3, 0.2, 1))
        c = V([col[i] for i, row in enumerate(R) for _ in row])
        m.add(p, upright(p - p.mean(0), f), c)


# ------------------------------------------------------------------ the Three Chimneys
JOINT, LOW, SIDE, TOP = '3a2f44', '54424f', '7b6676', 'a8949f'
GOLD, GOLD_LO = 'f2b45a', 'c98436'


def chimney():
    m = Mesh('duskwick_chimney', 3600)
    # (angle, distance, radius at the foot, height, lean inward, where its sides begin): a crown round the vent, its peak to one side; shoulders; a skirt; stubs
    columns = [(200 + 60 * k, 3.42, 2.28, h, 0.34, 11.6) for k, h in enumerate([20.55, 19.45, 18.7, 18.45, 18.85, 19.9])]
    columns += [(a, 5.28, 2.02, h, 0.42, -1.2) for a, h in [(196, 17.3), (240, 15.4), (284, 12.8), (331, 14.0), (17, 12.6), (62, 14.4), (108, 16.7), (152, 13.6)]]
    columns += [(a, d, r, h, 0.2, -1.2) for a, d, r, h in [
        (218, 6.5, 1.42, 9.8), (174, 6.35, 1.46, 11.4), (130, 6.4, 1.42, 9.0), (85, 6.6, 1.5, 7.4), (39, 6.35, 1.44, 5.4),
        (354, 6.4, 1.42, 8.1), (307, 6.45, 1.48, 6.1), (262, 6.35, 1.42, 8.3)]]
    columns += [(a, d, r, h, 0.08, -1.2) for a, d, r, h in [(14, 7.35, 1.0, 4.4), (68, 7.3, 0.95, 4.2), (152, 6.95, 1.0, 4.9), (238, 7.4, 1.05, 5.2)]]
    columns += [(a, d, r, h, 0.05, -1.2) for a, d, r, h in [(73, 6.9, 0.74, 1.9), (101, 6.75, 0.92, 2.55), (119, 6.85, 0.74, 3.05), (276, 6.6, 0.72, 2.0)]]   # low stubs where the ground's stack looked out
    columns += [(a, 5.22, 1.42, h, 0.42, -1.2) for a, h in [(351, 16.6), (40, 15.9)]]   # and one more in the two widest gaps under the crown
    B, cut = 12, 0.27
    cols = []
    for i, (a, d, r, h, lean, foot) in enumerate(columns):
        a = radians(a)
        cols.append(dict(i=i, x=sin(a) * d, z=cos(a) * d, a=a, d=d, r=r, h=h, lean=lean, foot=foot, turn=a - pi / 6 + (rand(i, 1) - 0.5) * (0.24 if d < 4 else 0.7), tip=0.12 + 0.09 * rand(i, 2) if d > 4 else 0.05 + 0.03 * rand(i, 2)))

    def outline(q, y):
        """the rounded six-sided ring at height y -> points (B, 2), their normals"""
        k = max(0, y) / q['h']
        off = 0
        for jy, ox, oz in q['joints']:
            if y > jy:
                off = V([ox, oz])
        c = V([q['x'], q['z']]) * (1 - q['lean'] * k / q['d']) + off
        r = q['r'] * (1 - 0.105 * k)
        P, N = [], []
        for e in range(6):
            a0 = q['turn'] + e * pi / 3
            p, l, g = (V([sin(a0 + s * pi / 3), cos(a0 + s * pi / 3)]) for s in (0, -1, 1))
            for w, s in ((l, -1), (g, 1)):
                P.append(c + r * 0.985 * (p + (w - p) * cut))
                b = a0 + s * pi / 6 * 0.74
                N.append([sin(b), cos(b)])
        return V(P), V(N), c, r

    for q in cols:   # soft worn joints at uneven heights, some drums a little off
        lo, hi = (13.2 if q['foot'] > 0 else 0.4), q['h'] - 2.1
        n = 0 if hi - lo < 1 else 1 if hi - lo < 5.5 or rand(q['i'], 41) < 0.45 else 2
        q['joints'] = []
        for k in range(n):
            y = lo + (hi - lo) * (k + 0.15 + 0.7 * rand(q['i'], 11 + k)) / n
            a, s = tau * rand(q['i'], 21 + k), 0.10 if rand(q['i'], 31 + k) > 0.45 else 0.02
            q['joints'].append((y, s * sin(a), s * cos(a)))

    def top_at(q, x, z):
        return -q['tip'] * ((x - q['cx']) * sin(q['a']) + (z - q['cz']) * cos(q['a']))

    for q in cols:
        _, _, c, _ = outline(q, q['h'])
        q['cx'], q['cz'] = c

    def within(q, p, margin):
        """points well inside column q"""
        o = np.zeros(len(p), bool)
        k = np.clip(p[:, 1], 0, q['h']) / q['h']
        x = p[:, 0] - q['x'] * (1 - q['lean'] * k / q['d'])
        z = p[:, 2] - q['z'] * (1 - q['lean'] * k / q['d'])
        r = q['r'] * (1 - 0.105 * k) * cos(pi / 6)
        far = np.max([x * sin(q['turn'] + (e + 0.5) * pi / 3) + z * cos(q['turn'] + (e + 0.5) * pi / 3) for e in range(6)], 0)
        return (far < r - margin) & (p[:, 1] < q['h'] - 0.55 + top_at(q, p[:, 0], p[:, 2]))

    for q in cols:
        i, tone = q['i'], 0.86 + 0.28 * rand(q['i'], 3)
        ys = [(q['foot'], 0, 0)]
        for y, *_ in q['joints']:
            if y > q['foot'] + 0.4:
                ys += [(y - 0.2, 0, 1), (y, 0.10, 2), (y + 0.2, 0, 1)]
        ys += [(q['h'] - 0.46, 0, 3), (q['h'] - 0.10, 0.20, 4)]
        P, N, C, R = [], [], [], []
        for y, inset, kind in ys:
            o, n, c, r = outline(q, y)
            o = c + (o - c) * (1 - inset / (r * 0.9))
            tl = smooth(q['h'] - 2.6, q['h'] - 0.4, y)
            yy = y + tl * V([top_at(q, *p) for p in o]) + (0.05 * np.sin(np.arange(B) * 1.3 + i) if kind in (1, 2) else 0)
            up = {0: 0, 1: 0.05, 2: 0, 3: 0.22, 4: 1.5}[kind]
            stub = 0.12 if q['h'] < 3.5 else 1
            col = mix(mix(LOW, SIDE, smooth(-0.5, q['h'] * 0.75, y) * (0.5 if stub < 1 else 1)), TOP, 0.55 * stub * smooth(q['h'] - 3.0, q['h'] - 0.4, y)) * tone
            col = {2: mix(col, JOINT, 0.8), 4: mix(SIDE, TOP, stub) * (0.92 + 0.12 * rand(i, 4))}.get(kind, col)
            R.append(list(range(len(P), len(P) + B)))
            for k in range(B):
                P.append([o[k][0], yy[k] if np.ndim(yy) else yy, o[k][1]])
                N.append([n[k][0], up - (q['tip'] * n[k] @ V([sin(q['a']), cos(q['a'])]) if kind > 2 else 0), n[k][1]])
                C.append(col)
        R.append([len(P)])
        P.append([q['cx'], q['h'] + 0.07, q['cz']])
        N.append([0.1 * sin(q['a']), 1, 0.1 * cos(q['a'])])
        C.append(mix(SIDE, TOP, stub) * (1.0 + 0.1 * rand(i, 4)))
        part = m.add(P, V(tri_rows(R)), V(C), n=N)
        assert (np.cross(part['p'][part['f'][:, 1]] - part['p'][part['f'][:, 0]], part['p'][part['f'][:, 2]] - part['p'][part['f'][:, 0]]) * part['n'][part['f'][:, 0]]).sum() > 0
        # leave out what nobody outside sees: from ten spots of each triangle no way out past the other columns
        others = [w for w in cols if w is not q and hypot(w['x'] - q['x'], w['z'] - q['z']) < 5.6]
        f, p = part['f'], part['p']
        a = p[f]
        face = norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]))
        seen = np.zeros(len(f), bool)
        for w0 in ((0.34, 0.33, 0.33), (0.9, 0.05, 0.05), (0.05, 0.9, 0.05), (0.05, 0.05, 0.9), (0.5, 0.5, 0), (0, 0.5, 0.5), (0.5, 0, 0.5), (0.7, 0.3, 0), (0, 0.7, 0.3), (0.3, 0, 0.7)):
            o = (a * V(w0)[None, :, None]).sum(1) + face * 0.02
            for el in (-0.1, 0.5):
                for az in range(12):
                    d = V([cos(el) * sin(az * tau / 12), sin(el), cos(el) * cos(az * tau / 12)])
                    go = np.flatnonzero((face @ d > 0.1) & ~seen)
                    for t in (0.12, 0.3, 0.6, 1.0, 1.6, 2.4, 3.4, 5.0, 7.0):
                        if not len(go):
                            break
                        x = o[go] + d * t
                        go = go[~np.any([within(w, x, 0.0) for w in others], 0) & ~((np.hypot(x[:, 0], x[:, 2]) < 4.0) & (x[:, 1] < 17.9))]
                    seen[go] = True
        part['f'] = f[seen]

    # gold in a third of them: a seam that wanders over a few faces and dies out, now and then with a gap
    for i, y, start, faces, w in [(0, 18.9, -2, 4, 0.44), (4, 16.6, -2, 3, 0.34), (6, 13.3, -2, 4, 0.42), (9, 9.8, -2, 3, 0.36), (11, 11.0, -1, 3, 0.40), (12, 14.3, -2, 4, 0.38),
                                  (15, 6.8, -2, 4, 0.38), (17, 6.0, -1, 3, 0.32), (20, 3.9, -2, 4, 0.32), (8, 10.6, -1, 3, 0.32)]:
        q = cols[i]
        front = int(round(((q['a'] - q['turn']) % tau) / (pi / 3)))
        idx = [(2 * (front + start) + k) % B for k in range(2 * faces + 1)]
        P, N, C = [], [], []
        for k, j in enumerate(idx):
            t = k / (len(idx) - 1)
            half = w / 2 * (0.42 if t in (0, 1) else 0.7 + 0.6 * rand(i, k, 5))
            yy = y + 0.16 * sin(k * 1.1 + i) + 0.22 * (t - 0.5) * (1 if i % 2 else -1)
            for s, lift in ((-1, 0.0), (0.1, 0.075), (1, 0.0)):
                o, n, c, _ = outline(q, yy + s * half)
                P.append([*(o[j] + n[j] * lift), 0][:1] + [yy + s * half] + [(o[j] + n[j] * lift)[1]])
                N.append([n[j][0], s * 0.5, n[j][1]])
                C.append(mix(GOLD_LO, GOLD, 0.25 + 0.75 * (s + 1) / 2 + 0.15 * sin(k * 2 + i)))
        f = []
        for k in range(len(idx) - 1):
            for s in range(2):
                a, b, c, d = 3 * k + s, 3 * (k + 1) + s, 3 * (k + 1) + s + 1, 3 * k + s + 1
                f += [(a, b, c), (a, c, d)]
        m.add(P, f, V(C), 0, n=N, shade=0.5)

    # a dark sleeve close round the ground's own stack: what shows between two columns is shade
    P, C, R = [], [], []
    for y, r in [(-1.0, 6.8), (3.4, 6.5), (5.6, 6.1), (8.6, 5.66), (12.3, 5.14), (15.7, 4.64), (18.06, 4.36)]:
        R.append(list(range(len(P), len(P) + 16)))
        for k in range(16):
            a = tau * k / 16
            P.append([sin(a) * r, y, cos(a) * r])
            C.append(mix('453747', '4d3f50', y / 18))
    part = m.add(P, tri_rows(R), V(C), 0, shade=0)
    m.cull(part, lambda p: np.any([within(w, p, 0.1) for w in cols], 0))
    # the vent: a warm lip round a dark throat
    P, C, R = [], [], []
    for r, y, c in [(2.35, 18.06, '6a4a4c'), (1.95, 18.6, '8a5a4e'), (1.62, 18.66, 'a87062'), (1.3, 18.1, '4c2a2a')]:
        R.append(list(range(len(P), len(P) + 12)))
        for k in range(12):
            a = tau * k / 12
            P.append([sin(a) * r * (1 + 0.05 * sin(3 * a)), y + 0.05 * sin(2 * a + 1), cos(a) * r])
            C.append(rgb(c))
    R.append([len(P)])
    P.append([0, 18.06, 0])
    C.append(rgb('2a171c'))
    m.add(P, tri_rows(R), V(C), 0, shade=0.3)
    # green that found its way up
    for i, e, l, s in [(9, 0.2, 1.15, 1), (13, -0.3, 1.0, 2)]:
        q = cols[i]
        o, n, c, r = outline(q, q['h'] - 0.5)
        d = V([sin(q['a'] + e), 0, cos(q['a'] + e)])
        far = max(d[0] * (p[0] - c[0]) + d[2] * (p[1] - c[1]) for p in o) * 0.97
        base = V([c[0], q['h'] - 0.28, c[1]]) + d * far
        base[1] += top_at(q, base[0], base[2])
        vine(m, [base - V([0, l * t, 0]) for t in (0, 0.35, 0.7, 1)], lambda q, lift=0.0, d=d, far=far, c=c: (V(q) + d * (far + 0.05 + lift - ((V(q) - V([c[0], 0, c[1]])) @ d))[:, None], np.tile(d, (len(q), 1))), size=0.62, crown=6, seed=s)
    m.finish(ao=(20, 1.7, 0.6), tint='5a4450')


# ------------------------------------------------------------------ the Old Fan
FAN_CARDS = [(0, 1.8, 12.9, 0.0, -0.22), (-1.2, 3.8, 8.9, 0.4, 0.16), (1.2, 3.7, 9.1, -0.42, 0.14), (-0.5, 7.2, 9.5, 0.13, 0.34), (0.8, 7.8, 9.2, -0.15, -0.42), (0.15, 1.5, 8.6, 0.03, 0.5)]


def on_card(i, px, py):
    """a spot of the card's painting (900 across) where the game hangs it"""
    x, y, s, turn, z = FAN_CARDS[i]
    u, v = px / 900, 1 - py / 900
    a, b = (u - 0.5) * s, (v - 0.02) * s
    bow = 0.045 * s * (cos((u - 0.5) * pi) * v - 0.4 * v)
    return V([x + a * cos(turn) - b * sin(turn), y + a * sin(turn) + b * cos(turn), z + bow])


FRAME = 1470   # triangles of the trunk and its limbs, of the 2,493 the kit has room for
# the card's painting: the middle of its stem and how broad it is there on either side (px, py, half), from the cut foot up to where its boughs part
STEM = [(424, 878, 57), (422, 855, 47), (418, 828, 43), (414, 793, 47), (407, 758, 50), (414, 690, 28)]


def fan():
    m = Mesh('prop_duskwick_old_fan', 2493)

    def stem(i, side=0):
        """a limb's end, round the cut foot of card i and up its painted stem, as broad as the painting times k. side 1 or -1: the side the card is seen from. There the limb
        has the foot inside it, then passes back through the card and ends behind the stem; 0: seen from both, it narrows to a round end in the card's own plane"""
        s = FAN_CARDS[i][2] / 900
        rows = [(1.05, -0.12, 0.5), (1.14, -0.13, 0.5), (1.12, -0.15, 0.5), (0.98, -0.18, 0.46), (0.8, -0.22, 0.42), (0, -0.2, 0.4)] if side else [(1.1, 0, 0.5), (1.15, 0, 0.5), (1.1, 0, 0.45), (0.98, 0, 0.36), (0.78, 0, 0.28), (0, 0, 0.28)]
        pts = STEM if side else [*STEM[:4], (411, 775, 47), (409, 760, 47)]
        return [(on_card(i, x, y) + V([0, 0, dz * side]), h * s * k, flat, k) for (x, y, h), (k, dz, flat) in zip(pts, rows)]

    def way(flat, *q):
        return [(V(c, float), r, flat, 2) for c, r in q]

    # card 5 before the trunk and card 0 behind it: the trunk narrows back through their stems, and the painting goes on alone. (From the front, +Z, the sea's side, cards 5 and 3 are seen; from the path 0 and 4)
    limbs = [
        [*way(0.88, ((-0.14, 1.5, -0.12), 0.74), ((-0.34, 2.6, -0.16), 0.72), ((-0.47, 3.7, -0.24), 0.64), ((-0.40, 4.8, -0.28), 0.57)), *way(0.6, ((-0.14, 5.8, -0.30), 0.55), ((0.20, 6.7, -0.31), 0.555), ((0.42, 7.3, -0.30), 0.56)), *stem(4, -1)],
        [*way(0.8, ((0.0, 2.4, 0.06), 0.70)), *way(0.66, ((-0.10, 3.8, 0.12), 0.60)), *way(0.58, ((-0.34, 5.1, 0.20), 0.54), ((-0.62, 6.3, 0.18), 0.55)), *stem(3, 1)],
        [*way(0.72, ((-0.22, 1.5, 0.04), 0.60)), *way(0.62, ((-0.70, 2.65, 0.12), 0.58)), *stem(1)],
        [*way(0.72, ((0.22, 1.5, 0.04), 0.60)), *way(0.62, ((0.62, 2.70, 0.11), 0.58)), *stem(2)],
    ]
    limbs = [tuple(V(q) for q in zip(*l)) for l in limbs]

    def into(p):
        """1 on the front where the trunk goes back through card 5"""
        return smooth(1.7, 2.5, p[:, 1]) * smooth(4.0, 3.3, p[:, 1]) * smooth(0.1, 0.4, p[:, 2])

    def trunk(p):
        y = p[:, 1]
        r = np.interp(y, [-0.6, -0.1, 0.3, 0.8, 1.5, 2.3, 3.0, 3.5, 3.9], [1.62, 1.44, 1.2, 1.02, 0.92, 0.87, 0.66, 0.36, 0.0])
        q = np.stack([p[:, 0] + 0.22 * smooth(1.5, 3.0, y), p[:, 2] / 0.88], 1)
        a = np.arctan2(q[:, 0], q[:, 1])
        fl = np.cos(7 * a + 0.35 * np.sin(y * 0.9) + 0.5)
        k = smooth(4.2, 3.0, y) * (0.095 + 0.05 * smooth(1.4, -0.2, y)) * (1 - 0.8 * into(p))
        return (np.hypot(q[:, 0], q[:, 1]) - r * (1 + k * (0.35 + fl - 0.35 * fl * fl))) * 0.8

    def nearest(p):
        """the distance to each limb, the flutes that run on up it, how thick it is there and its k"""
        E, W, R, K = [], [], [], []
        for c0, r0, f0, k0 in limbs:
            e, w, rr, kk = np.full(len(p), 9.0), np.zeros(len(p)), np.zeros(len(p)), np.ones(len(p))
            for a, b, ra, rb, fa, fb, ka, kb in zip(c0, c0[1:], r0, r0[1:], f0, f0[1:], k0, k0[1:]):
                far = max(ra, rb) * 1.1 + 0.45   # (further off it is no matter)
                i = np.flatnonzero(((p > np.minimum(a, b) - far) & (p < np.maximum(a, b) + far)).all(1))
                ab, u = b - a, p[i] - a
                t = np.clip((u @ ab) / (ab @ ab), 0, 1)
                r, flat = ra + (rb - ra) * t, fa + (fb - fa) * t
                q = u - t[:, None] * ab
                q[:, 2] /= flat
                g = np.cos(5 * np.arctan2(q[:, 0], q[:, 2]) + 0.5 * np.sin(p[i, 1] * 0.8) + 0.5)
                d = (np.linalg.norm(q, axis=1) - r * (1 + 0.08 * g * smooth(0.25, 0.5, r))) * (0.5 + 0.5 * flat)
                near = d < e[i]
                i = i[near]
                e[i], w[i], rr[i], kk[i] = d[near], g[near], r[near], (ka + (kb - ka) * t)[near]
            E.append(e), W.append(w), R.append(rr), K.append(kk)
        return E, W, R, K

    def frame(p):
        d = join(0.20, *nearest(p)[0])
        return np.maximum(join(0.34, trunk(p), d), -0.6 - p[:, 1])

    p, f, n = surface(frame, (-3.2, -0.75, -1.75), (2.6, 10.2, 1.75), (0.07, 0.07, 0.04), FRAME, 0.05, True, lambda p: 1 + 0.9 * into(p))
    # slivers in the crotches that look the wrong way, by themselves or once the ink has pushed them out: they would show as black dashes
    fold = np.zeros(len(f), bool)
    for _ in range(4):
        hull = corner_normals(p, f[~fold])
        for d in (0, 0.02, 0.05):
            a, b, c = (p[f[:, i]] + d * hull[f[:, i]] for i in range(3))
            x = np.cross(b - a, c - a)
            fold |= ((x[:, None] * n[f]).sum(2) < 0.12 * np.linalg.norm(x, axis=1)[:, None]).any(1)
    y = p[:, 1]
    a = np.arctan2(p[:, 0], p[:, 2] / 0.88)
    fl = np.cos(7 * a + 0.35 * np.sin(y * 0.9) + 0.5)
    E, W, R, K = (np.stack(q, 1) for q in nearest(p))
    at = (np.arange(len(p)), E.argmin(1))
    on = smooth(-0.02, 0.12, trunk(p))   # 0 on the trunk, 1 out on a limb
    fl = fl * (1 - on) + W[at] * on * smooth(0.16, 0.4, R[at])
    # up the trunk into the painting's own coral: its stems (251, 154, 127) and boughs (252, 168, 142) under the cards' tint
    bough = mix(rgb('fb9a7f') * rgb('fac4b8'), rgb('fca88e') * rgb('fac4b8'), smooth(0.5, 0.2, R[at])) * V([1, 0.94, 1])
    body = mix(mix('d96a56', 'f47c64', smooth(0.2, 2.6, y)), bough, np.maximum(on, smooth(1.8, 3.2, y)))
    there = into(p)   # (its flutes end before the painting begins)
    fl = fl * (1 - 0.9 * there)
    body = body + (bough * V([1, 1.05, 1.14]) - body) * there[:, None]
    c = body + (rgb('b9543f') - body) * (smooth(0.0, -0.85, fl) * (0.95 - 0.3 * on))[:, None]
    c = c + (rgb('f0a08c') - c) * (smooth(0.35, 0.95, fl) * 0.75 * (1 - 0.7 * smooth(1.6, 3.2, y)) * (1 - there))[:, None]
    c = c + (rgb('8f4a3e') - c) * (0.5 * smooth(0.55, -0.1, y))[:, None]
    # a limb is deeper in colour round its sides, as the painted ones are
    c = c * (1 - 0.34 * (on * (1 - there) * smooth(0.75, 0.2, np.abs(n[:, 2])))[:, None] * V([0.55, 1.0, 1.0]))
    # streaks along the growth, as the cards are painted
    grain = wave(p * V([1, 0.35, 1]), 3, 6.5) * 0.6 + wave(p * V([1, 0.4, 1]), 8, 3.1) * 0.6
    c = c * (1 + 0.17 * grain)[:, None] * mix('ffffff', 'f2ccca', (0.5 + 0.5 * wave(p, 5, 1.7)) * (1 - 0.6 * on))
    # its end takes the light as the cards do, more and more
    lies = np.maximum(smooth(1.12, 0.8, K[at]) * on, 0.85 * smooth(2.0, 2.9, y) * smooth(0.42, 0.6, p[:, 2]) * there)
    # the toon light steps from tone to tone: on the trunk its edge is to run up a flute, not across where a limb leans out
    out = norm(np.stack([p[:, 0] + 0.22 * smooth(1.5, 3.0, y), 0 * y, p[:, 2] / 0.88], 1))
    n = norm(n + (out - n) * (0.8 * smooth(0.9, 1.9, y) * smooth(4.0, 3.2, y))[:, None])
    n = norm(n + (V([0, 0.25, 0.9]) * np.where(n[:, 2:] < 0, -1, 1) - n) * (lies * smooth(0.1, 0.5, np.abs(n[:, 2])))[:, None])
    # (and no ink, for the painting has a line of its own; nor has a sliver, where it would be a black dash)
    ink = (K[at][f] > 0.95).all(1) & ~fold
    for on in (True, False):
        m.add(p, f[ink == on], c, int(on), n=n)
    # stones it stands among, half sunk, with moss
    for i, (a, d, s, h) in enumerate([(0.55, 1.42, 0.62, 0.42), (1.55, 1.38, 0.5, 0.33), (2.45, 1.5, 0.66, 0.44), (3.7, 1.36, 0.52, 0.36), (4.75, 1.48, 0.62, 0.4)]):
        x, z = sin(a) * d, cos(a) * d * 0.9
        p, f, h1 = loaf((x, 0.0, z), (s, h * 0.86, s * 0.74), 11, (-0.3, 0.25, 0.65, 0.9), 2.5, a, 0.10, i + 3)
        m.add(p, f, mix('75684f', 'a99a78', smooth(-0.3, 0.9, h1)))
        if i % 2 == 0:
            p, f, h1 = loaf((x * 0.95, h * 0.50, z * 0.95), (s * 0.72, h * 0.46, s * 0.56), 11, (0.1, 0.55, 0.85), 2.3, a + 0.2, 0.06, i + 9)
            m.add(p, f, mix('5f7f3c', '93b457', smooth(-0.2, 0.8, h1)), 0)
    # soft strokes along the growth, up out of the foot and on through the fork
    skin = Skin(frame, *m.parts[:2])
    dark, pale = ('bd5a48', 'bd5a48'), ('dd7c66', 'dd7c66')
    pink, light = ('e36a5a', 'e36a5a'), ('f98e74', 'f98e74')
    thinly = lambda t: 0.06 * np.sin(pi * np.clip(t, 0.02, 0.98)) ** 0.7
    for i in range(7):
        a, y0, l = tau * (i + 0.6 * rand(i, 2)) / 7, 0.35 + 0.9 * rand(i, 3), 1.5 + 0.8 * rand(i, 4)
        line = [q for t in np.linspace(0, 1, 7) for q in around(frame, 0, 0, a + 0.07 * sin(t * 4 + i), 0, lambda _: y0 + l * t, 1)]
        band(m, skin, line, thinly, pale if i % 3 == 1 else dark, 0.03, 0, 0.6)
    for l, a, y0, y1, tone in (0, pi + 0.35, 2.3, 4.9, dark), (0, pi - 0.45, 3.6, 6.3, dark), (0, pi + 0.1, 4.3, 6.9, pale), (0, pi + 0.6, 5.3, 7.2, dark), (1, -0.5, 3.6, 5.8, dark), (1, 0.35, 4.7, 6.7, dark), (3, 0.3, 1.9, 3.4, dark), (3, pi - 0.3, 2.0, 3.6, dark), (2, pi + 0.3, 2.2, 3.6, dark):
        c, r = limbs[l][:2]   # up a limb, at bearing a round it
        h = np.linspace(y0, y1, 7)
        line = np.stack([np.interp(h, c[:, 1], c[:, j]) for j in range(3)], 1)
        w = a + 0.14 * np.sin(h * 1.7 + l)
        band(m, skin, line + np.stack([np.sin(w), 0 * w, 0.6 * np.cos(w)], 1) * np.interp(h, c[:, 1], r)[:, None], thinly, tone, 0.03, 0, 0.6)
    for x, y0, y1, tone in (-0.44, 1.9, 2.75, pink), (-0.14, 2.0, 3.1, light), (0.06, 1.7, 2.75, pink), (-0.30, 1.5, 2.5, light):   # and on the front, where the painting takes over, some of the painting's own
        band(m, skin, [(x - 0.05 * t + 0.02 * sin(t * 6 + y0), y0 + (y1 - y0) * t, 0.75 - 0.2 * t) for t in np.linspace(0, 1, 7)], thinly, tone, 0.02, 0, 0.6)
    # barnacle cups, a small crust of them low by a stone on either side
    for a, y0, cups in [(0.86, 0.30, [(0, 0, 0.105), (0.17, 0.03, 0.075), (-0.13, 0.06, 0.06), (0.07, 0.15, 0.08), (0.21, 0.15, 0.05), (-0.04, 0.22, 0.045)]), (3.36, 0.28, [(0, 0, 0.095), (0.15, 0.05, 0.07), (-0.13, 0.02, 0.055), (0.04, 0.15, 0.065), (0.16, 0.17, 0.045)])]:
        for dx, dy, r in cups:
            b, y = a + dx / 1.15, y0 + dy
            d = V([sin(b), 0.25, cos(b)])
            q0 = V([sin(b) * 0.5, y, cos(b) * 0.44])
            for _ in range(24):
                q0 = q0 + norm(d * V([1, 0, 1])) * -frame(q0[None])[0]
            o = norm(grad(frame, q0[None], 0.15)[0] + V([0, 0.35, 0]))
            path = [(*(q0 - o * 0.05), r * 1.4), (*(q0 + o * r * 1.0), r * 0.72), (*(q0 + o * r * 0.55), 0)]
            p, f, R = sweep(path, 7)
            col = [rgb(x) for x in ('9a7458', 'd8bf9a', '4a2a2a')]
            m.add(p, upright_first(p, f, o, q0), V([col[i] for i, row in enumerate(R) for _ in row]), 0)
    m.finish(ao=(24, 1.0, 0.42), tint='7a4a50', floor=0)


def upright_first(p, f, o, base):
    """outward for a cup: its first ring's faces look away from the axis"""
    a, b, c = p[f[0]]
    n = np.cross(b - a, c - a)
    mid = (a + b + c) / 3 - base
    return f if n @ (mid - o * (mid @ o)) > 0 else f[:, ::-1]


# ------------------------------------------------------------------ the Hollow doors' banks
GRASS_LO, GRASS, GRASS_HI = '55793a', '7d9d4b', 'a9c566'


def tufts(m, fn, at, seed, blades=6):
    """a few curved blades of grass from one root in the green: at (x, z, y about, how tall)"""
    for i, (x, z, y, s) in enumerate(at):
        q = V([x, y, z], float)
        for _ in range(30):
            q[1] -= fn(q[None])[0] * 0.8
        for k in range(blades):
            a = tau * (k + 0.35 * rand(i, k, seed)) / blades + 1.7 * i
            l, w, bow = s * (0.62 + 0.5 * rand(i, k, seed)), s * 0.115, s * (0.22 + 0.42 * rand(k, i, seed + 1))
            d, u = V([sin(a), 0, cos(a)]), V([cos(a), 0, -sin(a)])
            b = q + d * 0.05 - V([0, 0.07, 0])
            line = [(b + d * bow * t ** 2.1 + V([0, l * (t - 0.24 * t ** 3) * 1.2, 0]), w * g) for t, g in ((0, 0.75), (0.42, 1.0), (0.78, 0.62), (1.0, 0))]
            p = V([line[0][0] - u * line[0][1], line[0][0] + u * line[0][1], line[1][0] - u * line[1][1], line[1][0] + u * line[1][1], line[2][0] - u * line[2][1], line[2][0] + u * line[2][1], line[3][0]])
            f = V([(0, 1, 3), (0, 3, 2), (2, 3, 5), (2, 5, 4), (4, 5, 6)])
            tone = 0.85 + 0.3 * rand(i, k, seed + 2)
            col = V([rgb(c) * tone for c in ('3f7434', '3f7434', '5d9342', '5d9342', '86b455', '86b455', 'a6c96a')])
            m.add(np.concatenate([p, p]), np.concatenate([f, f[:, ::-1] + 7]), np.concatenate([col, col]), 0, n=np.tile([d[0] * 0.5, 1, d[2] * 0.5], (14, 1)), shade=0.3)


def sward(m, fn, c, r, target, lift=0.07, seed=1, wob=0.16):
    """a cushion of grass lying over fn round c, r wide, with a scalloped hem"""
    c = V(c, float)

    def g(p):
        q = p - c
        a = np.arctan2(q[:, 0], q[:, 2])
        e = np.sqrt((q[:, 0] / r[0]) ** 2 + (q[:, 1] / r[1]) ** 2 + (q[:, 2] / r[2]) ** 2) - (1 + wob * 0.5 * np.sin(7 * a + seed) + wob * 0.35 * np.sin(4 * a + 2 * seed))
        e = e * min(r)
        d = fn(p) - lift
        return -join(0.08, -d, -e)

    p, f, n = surface(g, c - V(r) * 1.35 - 0.1, c + V(r) * 1.35 + 0.1, 0.075, target, 0.05)
    part = m.add(p, f, mix(GRASS_LO, GRASS_HI, 0.15 + 0.75 * smooth(0.1, 1, n[:, 1]) + 0.1 * wave(p, seed, 3)), 1, n=n)
    m.cull(part, lambda q: fn(q) < -0.03)


def chipped(p, d, c, half, seed, cuts=8, k=0.16, lo=0.76, hi=0.92, e=2.6, more=()):
    """a stone d round c with flat worn faces cut from it, their edges soft"""
    half, q = V(half, float), e / (e - 1)
    way = [(norm(V([rand(i, seed) - 0.5, (rand(i, seed, 1) - 0.5) * 0.9, rand(i, seed, 2) - 0.5])), lo + (hi - lo) * rand(i, seed, 3)) for i in range(cuts)]
    for n, far in [*way, *[(norm(V(n, float)), x) for n, x in more]]:
        reach = (np.abs(half * n) ** q).sum() ** (1 / q)
        d = -join(k, -d, -((p - V(c, float)) @ n - reach * far))
    return d


def faceted(n, seed, k=0.10):
    """each worn face a little lighter or darker than the next"""
    return 1 + k * np.sin(n @ V([5.1, 3.3, 4.4]) + seed * 1.7)


def dune():
    m = Mesh('bank_dune', 1330)

    def rock(p):
        a = chipped(p, ball(p, (-0.05, 1.3, -1.52), (1.74, 2.12, 1.24), 2.3, 0.0, 0.05, 2), (-0.05, 1.3, -1.52), (1.74, 2.12, 1.24), 5, 7, 0.22, 0.84, 0.95)
        b = chipped(p, ball(p, (-1.50, 0.70, -0.98), (1.08, 1.55, 0.92), 2.2, -0.2, 0.05, 5), (-1.50, 0.70, -0.98), (1.08, 1.55, 0.92), 9, 7, 0.2, 0.8, 0.94)
        c = ball(p, (1.4, 0.5, -1.05), (0.85, 1.15, 0.8), 2.4, 0.2, 0.04, 8)
        return join(0.16, a, b, c)

    def sand(p):
        # one long low lee slope off the right shoulder, spread out at its foot, its upper edge in tongues; a thin skirt on the left
        a = ball(p, (1.70, -0.45, -0.86), (1.42, 1.75, 1.22), 2.0, 0.0, 0.05, 3, 1.3)
        b = ball(p, (1.05, 0.25, -1.36), (1.0, 1.62, 1.04), 2.0, 0.0, 0.03, 4)
        c = ball(p, (-1.72, -0.48, -0.55), (1.22, 0.78, 0.94), 2.0, 0.2, 0.04, 6)
        way = np.arctan2(p[:, 0] - 1.1, p[:, 2] + 1.5)
        return join(0.6, a, b, c) + 0.075 * smooth(0.5, 1.5, p[:, 1]) * np.sin(3.6 * way + 0.6)

    p, f, n = surface(rock, (-3, -1.4, -3.3), (3, 3.9, 0.4), 0.1, 390, 0.05)
    c = mix(mix(JOINT, SIDE, 0.3 + 0.7 * smooth(-0.2, 1.7, p[:, 1])), TOP, 0.75 * smooth(0.25, 0.95, n[:, 1]))
    stone = m.add(p, f, c * faceted(n, 2)[:, None], n=n)
    p, f, n = surface(sand, (-3.6, -2.5, -3.4), (3.6, 3.0, 0.9), 0.1, 380, 0.03)
    c = mix('c99a62', 'f3d49b', 0.25 + 0.75 * smooth(-0.1, 0.9, n[:, 1]))
    thin_ = smooth(0.16, 0.0, rock(p))   # where it runs out over the stone
    drift = m.add(p, f, c + (rgb('a98268') - c) * (0.6 * thin_)[:, None], n=n)
    skin = Skin(sand, dict(drift))
    m.cull(drift, lambda q: (rock(q) < -0.04) | (q[:, 1] < -0.6))
    m.cull(stone, lambda q: (sand(q) < -0.04) | (q[:, 1] < -0.55))
    # the wind's ripples: soft crests across the slope
    for y, a0, a1 in [(1.42, -0.9, 1.25), (1.02, -0.35, 1.7), (0.58, -0.75, 1.35), (0.16, -0.1, 1.9)]:
        band(m, skin, [(1.45 + 1.7 * sin(a), y + 0.09 * sin(a * 3 + y * 5), -1.0 + 1.5 * cos(a)) for a in np.linspace(a0, a1, 9)], 0.13, ('cf9f66', 'f7dcaa', 'eccb90'), 0.02, 0.018)
    for y, a0, a1 in [(0.10, -1.6, 0.5), (-0.14, -1.1, 0.8)]:
        band(m, skin, [(-1.72 + 1.5 * sin(a), y + 0.03 * sin(a * 3), -0.55 + 1.2 * cos(a)) for a in np.linspace(a0, a1, 8)], 0.11, ('cf9f66', 'f7dcaa', 'eccb90'), 0.02, 0.016)
    top = lambda p: np.minimum(rock(p), sand(p))
    sward(m, rock, (-0.42, 3.25, -1.35), (1.05, 0.62, 1.0), 220, 0.09, seed=2)
    sward(m, rock, (-1.75, 2.05, -0.92), (0.58, 0.42, 0.56), 90, 0.08, seed=5)
    tufts(m, rock, [(-0.95, -1.15, 3.2, 0.44), (0.12, -1.2, 3.4, 0.5), (-1.85, -0.85, 2.1, 0.4)], 3)
    # two cracks in the big stone
    skin = Skin(rock, stone)
    band(m, skin, [(-1.9 + 0.06 * sin(t * 9), 1.7 - 1.5 * t, 0.4) for t in np.linspace(0, 1, 6)], 0.05, (JOINT, JOINT), shade=0.2)
    band(m, skin, [(-2.9, 1.3 - 1.1 * t, -0.9 + 0.12 * sin(t * 7)) for t in np.linspace(0, 1, 5)], 0.045, (JOINT, JOINT), shade=0.2)
    m.finish(ao=(24, 1.0, 0.45), tint='5a4450', floor=0)


def riser():
    m = Mesh('bank_riser', 1500)
    # (middle x, z, half width, half depth, foot, top): four fat ledges, each well down in the one under it, one hill from the ground up
    ledges = [(0.02, -1.42, 2.40, 1.36, -0.9, 1.04), (-0.06, -1.50, 2.28, 1.28, 0.74, 2.00), (0.04, -1.58, 1.78, 1.18, 1.70, 2.80), (-0.14, -1.66, 1.30, 1.02, 2.45, 3.52)]

    def ledge(p, k):
        x, z, a, b, y0, y1 = ledges[k]
        u, v = p[:, 0] - x, p[:, 2] - z
        way = np.arctan2(u, v)
        e = 2.7
        r = ((np.abs(u) / a) ** e + (np.abs(v) / b) ** e) ** (1 / e)
        g = np.hypot(u / a**2, v / b**2) / np.maximum(np.hypot(u / a, v / b), 1e-6)
        flat = (r - 1) / np.maximum(g, 1e-6) + 0.055 * np.sin(4 * way + 1.9 * k) + 0.04 * np.sin(7 * way + 2.7 * k + 1)
        y = p[:, 1] + 0.07 * np.sin(p[:, 0] * 1.4 + k * 1.9) + 0.04 * np.sin(p[:, 0] * 3.1 + k)
        tall = np.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2
        R = 0.3
        s, t = np.maximum(flat + R, 0), np.maximum(tall + R, 0)
        return np.hypot(s, t) + np.minimum(np.maximum(flat + R, tall + R), 0) - R

    def rock(p):
        return join(0.10, *[ledge(p, k) for k in range(4)])

    p, f, n = surface(rock, (-3.1, -1.3, -3.3), (3.1, 4.0, 0.5), 0.085, 740, 0.04)
    each = np.stack([ledge(p, k) for k in range(4)], 1)
    k = each.argmin(1)
    near = np.sort(each, 1)
    crease = smooth(0.24, 0.02, near[:, 1])   # the shade where one ledge comes out of the next
    c = mix(mix(LOW, SIDE, 0.55 + 0.45 * smooth(-0.1, 1.4, p[:, 1])), TOP, 0.9 * smooth(0.25, 0.9, n[:, 1])) * faceted(n, 1, 0.07)[:, None] * V([0.96, 1.07, 0.98, 1.06])[k][:, None]
    c = c + (rgb(JOINT) - c) * (0.62 * crease)[:, None]
    part = m.add(p, f, c, n=n)
    skin = Skin(rock, dict(part))
    m.cull(part, lambda q: (q[:, 1] < -0.45) | ((q[:, 2] < -2.45) & (q[:, 1] < 2.7)))
    # thin gold in the seams, along the ledge's side and gone behind the door
    gold = ('a06c38', 'dca752', 'c48d46')
    for i, y, a0, a1, w in [(0, 0.56, 0.62, 1.8, 0.10), (0, 0.40, -1.9, -0.72, 0.095), (1, 1.52, -1.7, -0.6, 0.085), (1, 1.36, 0.95, 1.75, 0.07), (2, 2.36, 0.35, 1.6, 0.085)]:
        band(m, skin, around(rock, ledges[i][0], ledges[i][1], a0, a1, lambda a: y + 0.05 * sin(a * 2.6 + i * 2), 10), lambda t, w=w: w * np.sin(pi * np.clip(t, 0.03, 0.97)) ** 0.6 * (0.8 + 0.35 * np.sin(t * 9 + w * 90)), gold, 0.026, 0.004)
    # cracks down the ledges' fronts
    for x, y0, y1, w in [(1.95, 0.72, 0.05, 0.05), (-2.0, 0.30, -0.35, 0.045), (-1.72, 1.72, 1.15, 0.045), (1.5, 2.55, 2.05, 0.04), (0.55, 3.2, 2.95, 0.04)]:
        band(m, skin, [(x + 0.05 * sin(t * 8), y0 + (y1 - y0) * t, 0.3) for t in np.linspace(0, 1, 5)], w, (JOINT, JOINT), shade=0.2)
    sward(m, rock, (-0.15, 3.52, -1.45), (1.12, 0.5, 0.92), 200, 0.09, seed=3)
    sward(m, rock, (1.45, 2.70, -1.35), (0.46, 0.3, 0.6), 64, 0.07, seed=6)
    tufts(m, rock, [(-0.72, -1.2, 3.5, 0.46), (0.42, -1.25, 3.5, 0.5), (1.4, -1.15, 2.75, 0.36)], 7)
    vine(m, [(1.72, 1.96 - 1.25 * t, 0.3 + 0.0 * t) + V([0.09 * sin(t * 4), 0, 0]) for t in np.linspace(0, 1, 7)], skin.put, size=0.2, crown=6, seed=2)
    m.finish(ao=(24, 1.0, 0.45), tint='5a4450', floor=0)


# ------------------------------------------------------------------ the star alcove
def alcove():
    m = Mesh('rock_alcove_coral', 2480)
    LO, FACE, HI, CREAM = '8f7064', 'c79d86', 'efd0b5', 'f3e2c0'

    def stone(c, half, seed, target, yaw=0.0, more=(), cuts=8, e=2.7, tint=1.0, warm=0.5, foot=-0.5):
        """one sea-worn boulder with chipped faces -> its skin"""
        fn = lambda p: chipped(p, ball(p, c, half, e, yaw, 0.05, seed, 1.5), c, half, seed, cuts, 0.15, 0.78, 0.93, e, more)
        r = V(half) * 1.12 + 0.12
        p, f, n = surface(fn, V(c) - r, V(c) + r, 0.09, target, 0.05)
        h = (p[:, 1] - c[1]) / half[1]
        col = mix(mix(LO, mix('bd9c88', 'd09e83', warm), 0.25 + 0.75 * smooth(-0.95, 0.1, h)), HI, 0.8 * smooth(0.2, 0.95, n[:, 1])) * (faceted(n, seed, 0.09) * tint * (1 + 0.05 * wave(p, seed, 2.6)))[:, None]
        part = m.add(p, f, col, n=n)
        skin = Skin(fn, dict(part))
        m.cull(part, lambda q: (q[:, 1] < foot) | ((np.abs(q[:, 0]) < 1.02) & (q[:, 1] < 2.8) & (q[:, 2] > -2.3) & (q[:, 2] < 0.1)))
        return skin

    # the flat side each jamb turns to the door stands just inside the door's own edge, and comes well before it: the door sits in the rock
    jamb = lambda c, half, side: [((side, 0, 0), (0.945 - abs(c[0])) / -half[0]), ((0, 0, 1), (0.44 - c[2]) / half[2])]
    L1, L2 = ((-1.70, 0.42, -0.70), (0.94, 1.18, 1.62)), ((-1.62, 2.16, -0.74), (0.82, 0.92, 1.55))
    R1, R2 = ((1.74, 0.16, -0.66), (0.98, 0.94, 1.62)), ((1.60, 1.86, -0.74), (0.82, 1.22, 1.55))
    l1 = stone(*L1, 3, 175, 0.05, jamb(*L1, 1), warm=0.35)
    l2 = stone(*L2, 25, 150, -0.08, jamb(*L2, 1), warm=0.75, tint=1.05)
    r1 = stone(*R1, 8, 160, -0.05, jamb(*R1, -1), warm=0.7, tint=0.97)
    r2 = stone(*R2, 12, 180, 0.08, jamb(*R2, -1), warm=0.3, tint=1.03)
    # two at the back, down into the slope
    b1 = stone((-1.05, 1.15, -2.72), (1.30, 2.0, 0.92), 47, 120, 0.05, [((-0.8, 0.6, 0), 0.72)], 9, warm=0.6, tint=0.97, foot=-0.8)
    b2 = stone((1.12, 0.95, -2.74), (1.34, 1.85, 0.92), 52, 120, -0.05, [((0.8, 0.6, -0.1), 0.74)], 9, warm=0.4, tint=0.95, foot=-0.8)
    # the lintel, one thick loaf that has sunk in the middle; the peak of the mound left of its middle, a small stone on the right
    c, half = (-0.10, 3.42, -0.82), (1.86, 0.74, 1.30)

    def loaf_(p):
        q = p.copy()
        q[:, 1] += 0.13 * np.exp(-(((p[:, 0] - 0.1) / 0.8) ** 2)) - 0.045 * p[:, 0]
        return chipped(q, ball(q, c, half, 2.9, 0.0, 0.05, 21, 1.5), c, half, 27, 7, 0.15, 0.82, 0.94, 2.9, [((0, -1, 0), 0.92)])

    r = V(half) * 1.12 + 0.2
    p, f, n = surface(loaf_, V(c) - r, V(c) + r, 0.09, 200, 0.05)
    h = (p[:, 1] - c[1]) / half[1]
    lintel = m.add(p, f, mix(mix(LO, FACE, 0.3 + 0.7 * smooth(-0.95, 0.1, h)), HI, 0.8 * smooth(0.2, 0.95, n[:, 1])) * (faceted(n, 21, 0.09) * (1 + 0.05 * wave(p, 9, 2.6)))[:, None], n=n)
    lintel = Skin(loaf_, dict(lintel))
    peak = stone((-0.82, 4.20, -1.08), (0.96, 0.60, 0.92), 31, 110, 0.25, warm=0.6, tint=1.02)
    stone((0.66, 4.06, -1.2), (0.66, 0.38, 0.64), 33, 80, -0.3, warm=0.3, tint=0.97)
    # the ridge of cream, worn and broken, and under it a thin dark one; the same layers show in the stones below
    ring = lambda skin, k, y, a0, a1, wob, count: around(skin.fn, k[0][0], k[0][2], a0, a1, lambda a: y + wob * sin(a * 4 + y) + 0.4 * wob * sin(a * 11), count)
    fat = lambda w: lambda t: w * np.sin(pi * np.clip(t, 0.02, 0.98)) ** 0.4 * (0.85 + 0.22 * np.sin(t * 13 + w * 30))
    band(m, lintel, ring(lintel, (c, half), 3.42, -1.75, 1.5, 0.04, 16), fat(0.2), ('d9bf98', CREAM, 'f4e6c8'), 0.028, 0.01, 0.3)
    band(m, lintel, ring(lintel, (c, half), 3.18, -1.1, 1.75, 0.03, 12), fat(0.05), (LO, LO), 0.022, 0, 0.3)
    band(m, l1, ring(l1, L1, 0.72, -2.1, 0.7, 0.03, 12), fat(0.11), ('cdb08c', 'e2caa4', 'dcc09a'), 0.028, 0.008, 0.3)
    band(m, l1, ring(l1, L1, 0.40, -1.7, 0.2, 0.03, 9), fat(0.045), (LO, LO), 0.022, 0, 0.3)
    band(m, r2, ring(r2, R2, 1.72, -0.45, 1.9, 0.035, 12), fat(0.10), ('cdb08c', 'e2caa4', 'dcc09a'), 0.028, 0.008, 0.3)
    band(m, r2, ring(r2, R2, 1.44, 0.1, 2.0, 0.03, 9), fat(0.045), (LO, LO), 0.022, 0, 0.3)
    band(m, b1, [(-3.2, 1.5 + 0.05 * sin(z * 5), z) for z in np.linspace(-3.5, -1.9, 8)], fat(0.11), ('cdb08c', 'e2caa4', 'dcc09a'), 0.028, 0.008, 0.3)
    band(m, b2, [(3.2, 1.25 + 0.05 * sin(z * 5), z) for z in np.linspace(-3.5, -1.9, 8)], fat(0.11), ('cdb08c', 'e2caa4', 'dcc09a'), 0.028, 0.008, 0.3)
    # cracks and pores, as old coral has them
    for skin, line, w in [(l2, [(-2.0, 2.75, 0.5), (-1.92, 2.45, 0.5), (-2.05, 2.2, 0.5), (-1.95, 1.95, 0.5)], 0.045), (r1, [(2.05, 0.75, 0.6), (2.0, 0.5, 0.7), (2.12, 0.25, 0.7), (2.06, 0.05, 0.7)], 0.045),
                          (l1, [(-2.75, 0.3, -0.9), (-2.75, 0.05, -0.75), (-2.75, -0.2, -0.85)], 0.04), (r2, [(2.5, 2.7, -0.5), (2.5, 2.4, -0.62), (2.5, 2.1, -0.5)], 0.04)]:
        band(m, skin, line, w, ('6f574d', '6f574d'), 0.016, 0, 0.2)
    for skin, at in [(l1, [(-1.35, 1.1, 0.5, 0.065), (-1.52, 1.0, 0.5, 0.04), (-2.7, 1.0, -0.3, 0.06), (-2.7, 0.88, -0.5, 0.04), (-1.5, 0.1, 0.6, 0.05), ]),
                     (l2, [(-1.3, 2.05, 0.4, 0.05), (-2.5, 2.3, -0.5, 0.065), (-2.5, 2.15, -0.7, 0.04), ]),
                     (r1, [(1.4, 0.35, 0.6, 0.06), (1.56, 0.25, 0.6, 0.04), (2.8, 0.4, -0.4, 0.06), (2.8, 0.25, -0.55, 0.04)]),
                     (r2, [(1.35, 2.35, 0.4, 0.06), (1.5, 2.25, 0.4, 0.04), (1.7, 1.15, 0.5, 0.05), (2.5, 1.2, -0.7, 0.06), (2.5, 1.08, -0.9, 0.04)]),
                     (lintel, [(-1.1, 3.75, 0.6, 0.06), (-0.92, 3.8, 0.6, 0.04), (0.55, 3.0, 0.6, 0.045), ]), (peak, [(-0.5, 4.35, 0.0, 0.05), (-0.37, 4.27, 0.0, 0.035)])]:
        spots(m, skin, at, '80675b', 3)
    # the way in behind the door: smooth dark walls that shut every chink between the stones
    x, z0, z1, y1 = 1.0, -0.2, -2.12, 2.86
    P = [[-x, -0.3, z0], [-x, y1, z0], [x, y1, z0], [x, -0.3, z0], [-x, -0.3, z1], [-x, y1, z1], [x, y1, z1], [x, -0.3, z1]]
    for q in ([0, 4, 5, 1], [7, 3, 2, 6], [1, 5, 6, 2], [4, 7, 6, 5]):
        pts = V([P[i] for i in q])
        nn = np.cross(pts[1] - pts[0], pts[2] - pts[0])
        o = [0, 1, 2, 0, 2, 3] if nn @ (V([0, 1.3, -1.1]) - pts.mean(0)) > 0 else [0, 2, 1, 0, 3, 2]
        m.add(pts, [o], [mix('6a5148', FACE, 0.1 + 0.35 * (v[1] > 1)) for v in pts], 0, shade=0.3)
    m.add([[-1.05, 0.02, 0.0], [1.05, 0.02, 0.0], [1.05, 0.02, -2.1], [-1.05, 0.02, -2.1]], [[0, 1, 2, 0, 2, 3]], mix(LO, FACE, 0.5), 0, shade=0.3)
    # two corals: a low wide fan at the outer corner, half behind the stone, and a small one on the crown
    coral(m, (-2.52, -0.10, -0.62), 1.0, [(-0.10, -0.42, 0.40, 0.105), (-0.17, -0.18, 0.56, 0.115), (-0.12, 0.07, 0.62, 0.12), (-0.18, 0.32, 0.47, 0.11), (-0.08, 0.55, 0.30, 0.10)], n=6, rows=((-0.12, 0.86), (0.35, 0.94), (0.8, 1.14)))
    coral(m, (0.95, 4.20, -0.9), 1.0, [(0.03, 0.0, 0.50, 0.115), (-0.24, 0.04, 0.36, 0.105), (0.25, 0.03, 0.40, 0.105)], n=6, tones=('b04a5c', 'f0788e', 'ffd6d2'), rows=((-0.1, 0.9), (0.4, 0.95), (0.8, 1.14)))
    # one vine out of the joint over the right-hand stone
    vine(m, [(1.42, 2.98, 0.2), (1.44, 2.75, 0.4), (1.52, 2.45, 0.5), (1.50, 2.15, 0.5), (1.58, 1.85, 0.5), (1.55, 1.58, 0.5)], r2.put, size=0.2, crown=7, seed=4)
    m.finish(ao=(24, 1.0, 0.45), tint='8a5a58', floor=0)


# ------------------------------------------------------------------ the coral beside the Cupboard's mouth
def dressing():
    m = Mesh('coral_dressing', 320)
    coral(m, (0, 0.05, 0), 1.0, [(0.02, 0.0, 0.68, 0.15), (-0.29, 0.05, 0.47, 0.135), (0.29, 0.07, 0.43, 0.13), (0.06, 0.26, 0.29, 0.12)], n=6, rows=((-0.12, 0.95), (0.35, 0.97), (0.8, 1.14)))
    m.finish(ao=(24, 0.5, 0.45), tint='7a4a50', floor=0)


# ------------------------------------------------------------------ the broken arch
def arch():
    m = Mesh('kit_ruin_arch', 1450)
    LIME, SHADE, SEAM, PALE = 'd9cdb4', 'b8a888', '8f8166', 'f0e6cf'
    X = -0.82

    def stone(p, f, k):
        n = flat_normals(p, f)
        c = mix(mix(SHADE, LIME, 0.35 + 0.45 * smooth(-0.6, 0.7, n[:, 1]) + 0.35 * rand(k, 2)), PALE, 0.6 * smooth(0.5, 1, n[:, 1]))
        m.add(p, f, c * (0.93 + 0.14 * rand(k, 4) + 0.04 * wave(p, k, 4))[:, None], n=n)

    # the post: three courses, none like the other, the last a broad capital
    for k, (dx, y, dz, s, b, yaw) in enumerate([(-0.03, 0.05, 0.0, (0.86, 0.70, 0.72), 0.09, 0.05), (0.03, 0.56, -0.01, (0.70, 0.36, 0.60), 0.08, -0.09), (0.0, 0.90, 0.0, (0.88, 0.34, 0.72), 0.09, 0.02)]):
        def bend(p, dx=dx, y=y, dz=dz, yaw=yaw, k=k):
            q = p * (1 + 0.04 * wave(p, k + 3, 3))[:, None]
            c, s = cos(yaw), sin(yaw)
            return np.stack([q[:, 0] * c + q[:, 2] * s + X + dx, q[:, 1] + y, -q[:, 0] * s + q[:, 2] * c + dz], 1)
        stone(*block(s, b, bend), k)
    # six wedges up and over, each set a little apart from the next and the last ones thinner, tipping down again past the crown, where it snapped aslant: the eye draws the rest
    cx, cy, ri, ro = 0.68, 1.06, 1.24, 1.74
    rm, ends = (ri + ro) / 2, [180, 160, 139, 119, 98.5, 79, 62]
    for k, (a0, a1) in enumerate(zip(ends, ends[1:])):
        long, off = rm * radians(a0 - a1) - 0.03, (0.0, 0.035, -0.02, 0.03, -0.015, 0.01)[k]

        def bend(p, a0=a0, a1=a1, k=k, off=off, long=long):
            x = p[:, 0].copy()
            if k == 5:   # a rough slanting face where it snapped
                x = x + smooth(0.0, long / 2, x) * (-0.20 * p[:, 1] + 0.075 * np.sin(p[:, 1] * 12 + 2.2) + 0.07 * np.sin(p[:, 2] * 8 + 0.6) - 0.02)
            r = rm + off + p[:, 1] * (1.02 - 0.018 * k)
            a = radians((a0 + a1) / 2) - x / rm
            return np.stack([cx + r * np.cos(a), cy + r * np.sin(a), p[:, 2] * (1 + 0.05 * sin(k * 3.1)) + 0.02 * sin(k * 1.7)], 1)
        stone(*block((long, ro - ri, 0.60 - 0.012 * k), 0.065, bend), k + 5)
    # mortar behind the joints
    P, R = [], []
    for a in np.linspace(180, 70, 8):
        R.append(list(range(len(P), len(P) + 4)))
        for r, z in ((ri + 0.07, -0.24), (ro - 0.07, -0.24), (ro - 0.07, 0.24), (ri + 0.07, 0.24)):
            P.append([cx + r * cos(radians(a)), cy + r * sin(radians(a)), z])
    P, f = V(P), V(tri_rows(R))
    x = np.cross(P[f[0, 1]] - P[f[0, 0]], P[f[0, 2]] - P[f[0, 0]])
    m.add(P, f if x @ (P[f[0]].mean(0) - P[:8].mean(0)) > 0 else f[:, ::-1], SEAM, 0, shade=0.3)
    P = V([[X + x * 0.29, y, z * 0.24] for y in (0.2, 1.0) for x, z in ((-1, -1), (-1, 1), (1, 1), (1, -1))])
    m.add(P, upright(P - P.mean(0), V(tri_rows([[0, 1, 2, 3], [4, 5, 6, 7]]))), SEAM, 0, shade=0.3)
    # moss on its shoulder, thin, in two patches, with a few round drips over the joints
    for a0, a1, drips, seed in [(163, 129, [(0.25, 1, 0.22), (0.65, 1, 0.12), (0.45, -1, 0.19)], 1), (116, 101, [(0.5, 1, 0.12), (0.4, -1, 0.10)], 2)]:
        P, R, C = [], [], []
        nA = 10 if seed == 1 else 6
        for i in range(nA):
            t = i / (nA - 1)
            a, w = radians(a0 + (a1 - a0) * t), sin(pi * min(1, max(0, t))) ** 0.5
            hem = lambda s: w * 0.05 + sum(d * np.exp(-(((t - at) / (0.135 if seed == 1 else 0.24)) ** 4)) for at, e, d in drips if e == s)
            zz, top = 0.305, ro + 0.062
            row = [(-zz - 0.012, top - 0.05 - hem(-1), 0), (-zz - 0.03, top - 0.05 - 0.6 * hem(-1), 0.35), (-zz + 0.01, top - 0.004, 0.75), (0, top + 0.03 * w, 1), (zz - 0.01, top - 0.004, 0.75), (zz + 0.03, top - 0.045 - 0.6 * hem(1), 0.35), (zz + 0.012, top - 0.05 - hem(1), 0)]
            R.append(list(range(len(P), len(P) + len(row))))
            for z, r, c in row:
                if i in (0, nA - 1):
                    z, r = z * 0.55, ro + 0.0
                P.append([cx + r * cos(a), cy + r * sin(a), z])
                C.append(mix('4f7038', '9dbb5e', c * 0.8 + 0.2 * rand(i, 3, seed)))
        P, f = V(P), V(tri_rows(R, False))
        x = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]])
        m.add(P, f if (x * (P[f].mean(1) - V([cx, cy, 0]))).sum() > 0 else f[:, ::-1], V(C), 0, shade=0.5)
    # two stones that came down, off the way
    for k, (c, s, yaw, rx) in enumerate([((-0.30, 0.17, 0.50), (0.50, 0.46, 0.44), 0.5, 0.34), ((-1.30, 0.13, 0.46), (0.42, 0.38, 0.36), -0.6, -0.38)]):
        def bend(p, c=c, yaw=yaw, rx=rx, k=k):
            q = p * (1 + 0.05 * wave(p, k + 13, 4))[:, None]
            q[:, 0] *= 1 - 0.35 * q[:, 1]
            q = np.stack([q[:, 0], q[:, 1] * cos(rx) - q[:, 2] * sin(rx), q[:, 1] * sin(rx) + q[:, 2] * cos(rx)], 1)
            return np.stack([q[:, 0] * cos(yaw) + q[:, 2] * sin(yaw), q[:, 1], -q[:, 0] * sin(yaw) + q[:, 2] * cos(yaw)], 1) + V(c)
        stone(*block(s, 0.07, bend), k + 11)
    m.finish(ao=(24, 0.6, 0.45), tint='8a7460', floor=0)


ALL = [chimney, fan, dune, riser, alcove, dressing, arch]


def main():
    WORK.mkdir(parents=True, exist_ok=True)
    only = sys.argv[1:]
    if only:   # rebuild some, keep the rest
        old = WORK / 'kit.json'
        KIT.update(json.loads(old.read_text()) if old.exists() else {})
    for make in ALL:
        if not only or make.__name__ in only:
            make()
    (WORK / 'kit.json').write_text(json.dumps(KIT))
    subprocess.run(['node', HERE / 'pack.mjs', 'kit', WORK / 'kit.json', ROOT / 'assets/realms/duskwick/kit_landmarks.glb'], check=True, cwd=ROOT)


if __name__ == '__main__':
    main()
