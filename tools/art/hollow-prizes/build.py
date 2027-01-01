"""Draw the Hollows' prizes: the cage, its stump, the grown bridge and the Reading Nook's stones. Metres, Y up, front +Z."""

import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np

A = np.array
tau = 2 * np.pi
meshes = {}

BARK, RIDGE, GROOVE, CUT = "8a5a3c", "b07a4e", "5e3c28", "c9a274"
STONE, STONE_TOP, STONE_FOOT = "a08366", "bfa386", "6f5644"
TONE = A([0.80, 0.80, 0.77])  # the Lantern and the prize warm the bark by this much again
MOSS, MOSS_LIT, MOSS_DARK = "6f8f3a", "98b04c", "46602e"


def rgb(c):
    """sRGB hex to linear."""
    if not isinstance(c, str):
        return np.asarray(c, float)
    a = np.frombuffer(bytes.fromhex(c), np.uint8) / 255.0
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def mix(a, b, t):
    t = np.clip(np.asarray(t, float), 0, 1)[..., None]
    return rgb(a) * (1 - t) + rgb(b) * t


def step(x, a, b):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def norm(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


class Mesh:
    def __init__(self, name, limit):
        meshes[name] = self
        self.limit = limit
        self.p, self.n, self.c, self.g, self.i, self.t = [], [], [], [], [], []
        self.keep = []  # vertices whose paint takes no baked shade (petals that glow, inlays)

    def add(self, p, t, colour, ink=1, glow=0, shade=1, drop=None):
        """A patch with its own smooth normals. drop: faces only there to shape the normals."""
        p, t = np.asarray(p, float), np.asarray(t, int)
        f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
        n = np.zeros_like(p)
        for k in range(3):
            np.add.at(n, t[:, k], f)
        n = norm(n)
        if drop is not None:
            t = t[~drop]
        used = np.unique(t)
        back = np.full(len(p), -1)
        back[used] = np.arange(len(used))
        c = colour(p, n) if callable(colour) else np.broadcast_to(rgb(colour), p.shape)
        g = glow(p, n) if callable(glow) else np.full(len(p), float(glow))
        base = len(self.p)
        self.p += list(p[used])
        self.n += list(n[used])
        self.c += list(np.clip(c, 0, 1)[used])
        self.g += list(np.clip(g, 0, 1)[used])
        self.i += [ink] * len(used)
        self.keep += [shade] * len(used)
        self.t += (back[t] + base).tolist()

    def loft(self, rings, colour, start=None, end=None, ghost=False, loop=True, **o):
        """Rows of points joined into a skin. start, end: a point that closes it; ghost: the outer rows only shape the normals."""
        rings = np.asarray(rings, float)
        R, S = rings.shape[:2]
        p = list(rings.reshape(-1, 3))
        t, drop = [], []
        for i in range(R - 1):
            for j in range(S if loop else S - 1):
                a, b = i * S + j, i * S + (j + 1) % S
                # the shorter diagonal keeps a turning ridge clean
                c, d = a + S, b + S
                quad = [[a, b, d], [a, d, c]] if np.linalg.norm(p[a] - p[d]) < np.linalg.norm(p[b] - p[c]) else [[a, b, c], [b, d, c]]
                t += quad
                drop += [ghost and i in (0, R - 2)] * 2
        for point, row in ((start, 0), (end, R - 1)):
            if point is None:
                continue
            p.append(A(point, float))
            for j in range(S):
                a, b = row * S + j, row * S + (j + 1) % S
                t.append([b, a, len(p) - 1] if row == 0 else [a, b, len(p) - 1])
                drop.append(False)
        p, t = A(p), A(t)
        # outward: away from each row's middle
        mid = rings.mean(axis=1)
        q = t[: 2 * (R - 1) * (S if loop else S - 1)]
        f = np.cross(p[q[:, 1]] - p[q[:, 0]], p[q[:, 2]] - p[q[:, 0]])
        centre = p[q].mean(axis=1)
        row = np.clip((q.min(axis=1) // S), 0, R - 1)
        flip = o.pop("inward", None)
        if isinstance(flip, np.ndarray):   # a flat face: the way it looks
            if (f @ flip).sum() < 0:
                t = t[:, ::-1]
        elif ((f * (centre - mid[row])).sum() < 0) != bool(flip):
            t = t[:, ::-1]
        self.add(p, t, colour, drop=A(drop) if ghost else None, **o)

    def blob(self, centre, size, colour, seg=10, rows=5, bump=0.0, seed=0.0, cut=None, turn=0.0, tilt=(0, 0), power=1.0, **o):
        """A pebble or a cushion. cut: how far down (-1 .. 1) its skin goes, where the floor or the stone hides the rest."""
        low = -1 if cut is None else cut
        a0 = np.arccos(-low) if cut is not None else 0
        rings = []
        for i in range(1 if cut is None else 0, rows):
            e = a0 + (np.pi - a0) * i / rows
            a = np.arange(seg) * tau / seg + 0.35 * i
            v = np.stack([np.sin(e) ** power * np.cos(a), np.full(seg, -np.cos(e)), np.sin(e) ** power * np.sin(a)], 1)
            rings.append(v)
        rings = A(rings)

        def warp(v):
            x, y, z = np.moveaxis(v, -1, 0)
            k = 1 + bump * (np.sin(2.3 * x + 3.1 * z + seed) + 0.7 * np.sin(3.7 * z - 2.9 * x + 1.7 * y + 2 * seed))
            v = v * k[..., None] * A(size)
            c, s = np.cos(tilt[0]), np.sin(tilt[0])
            v = v @ A([[1, 0, 0], [0, c, s], [0, -s, c]])
            c, s = np.cos(tilt[1]), np.sin(tilt[1])
            v = v @ A([[c, s, 0], [-s, c, 0], [0, 0, 1]])
            c, s = np.cos(turn), np.sin(turn)
            return v @ A([[c, 0, -s], [0, 1, 0], [s, 0, c]]) + A(centre)

        top, bottom = warp(A([[0, 1.0, 0]]))[0], warp(A([[0, -1.0, 0]]))[0]
        self.loft(warp(rings), colour, None if cut is not None else bottom, top, **o)

    def ribbon(self, points, widths, up, colour, **o):
        """A flat inlay along a line."""
        points = A(points, float)
        d = norm(np.gradient(points, axis=0))
        side = norm(np.cross(d, np.broadcast_to(up, points.shape)))
        w = np.broadcast_to(widths, len(points))[:, None]
        rows = np.stack([points - side * w, points + side * w], 1)
        p = rows.reshape(-1, 3)
        t = []
        for i in range(len(points) - 1):
            a = 2 * i
            t += [[a, a + 1, a + 2], [a + 1, a + 3, a + 2]]
        t = A(t)
        f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
        if (f @ A(up) if np.ndim(up) == 1 else (f * np.repeat(up[:-1], 2, 0)).sum(1)).sum() < 0:
            t = t[:, ::-1]
        self.add(p, t, colour, **{"ink": 0, "shade": 0, **o})

    def shade(self, floor=None, reach=0.3, strength=0.62, tint=(0.56, 0.43, 0.35), rays=64):
        """Bake short, soft, warm shade where parts meet."""
        p, n, t = A(self.p), A(self.n), A(self.t)
        k = np.arange(rays) + 0.5
        phi = np.arccos(1 - 2 * k / rays)
        th = np.pi * (1 + 5**0.5) * k
        dirs = np.stack([np.cos(th) * np.sin(phi), np.cos(phi), np.sin(th) * np.sin(phi)], 1)
        v0, e1, e2 = p[t[:, 0]], p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]
        open_ = np.ones(len(p))
        for i in range(len(p)):
            if not self.keep[i]:
                continue
            d = dirs[dirs @ n[i] > 0.12]
            w = d @ n[i]
            o = p[i] + n[i] * 0.006
            h = np.cross(d[:, None], e2[None])
            a = (h * e1[None]).sum(-1)
            f = 1 / np.where(abs(a) < 1e-12, np.inf, a)
            s = o - v0
            u = f * (h * s[None]).sum(-1)
            q = np.cross(s, e1)
            v = f * (d @ q.T)
            r = f * (q * e2).sum(-1)[None]
            r = np.where((u >= 0) & (v >= 0) & (u + v <= 1) & (r > 1e-4), r, 9)
            dist = r.min(axis=1)
            if floor is not None:
                dist = np.minimum(dist, np.where(d[:, 1] < -1e-3, (o[1] - floor) / np.maximum(-d[:, 1], 1e-3), 9).clip(0))
            open_[i] = 1 - (w * np.clip(1 - dist / reach, 0, 1)).sum() / w.sum()
        k = (1 - open_) * strength
        c = A(self.c)
        self.c = list(c * (1 - k[:, None] * (1 - A(tint))))

    def data(self):
        return {"p": A(self.p).tolist(), "n": A(self.n).tolist(), "c": A(self.c).tolist(), "g": A(self.g).tolist(), "i": A(self.i).tolist(), "t": self.t}


def spline(controls, steps):
    p = A(controls, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for t in np.linspace(0, len(p) - 3, steps + 1):
        j = min(int(t), len(p) - 4)
        a, b, c, d = p[j : j + 4]
        f = t - j
        out.append(b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))))
    return A(out)


def bend(controls, steps, even=0.4):
    """A spline with its steps gathered where it turns, so that a bend shows no corner."""
    p = spline(controls, 240)
    d = np.diff(p[:, :3], axis=0)
    long = np.linalg.norm(d, axis=1)
    d = norm(d)
    turn = np.append(0, np.arccos(np.clip((d[1:] * d[:-1]).sum(1), -1, 1)))
    k = np.append(0, np.cumsum(even * long / long.sum() + (1 - even) * turn / turn.sum()))
    at = np.interp(np.linspace(0, 1, steps + 1), k, np.arange(241))
    return np.stack([np.interp(at, np.arange(241), p[:, j]) for j in range(p.shape[1])], 1)


def cast(m, o, d):
    """Rays (origins o, one direction d) on what m holds so far: where they meet it and its smooth normal there."""
    p, n, t = A(m.p), A(m.n), A(m.t)
    d = norm(A(d, float))
    v0, e1, e2 = p[t[:, 0]], p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]
    h = np.cross(d, e2)
    a = (h * e1).sum(1)
    f = 1 / np.where(abs(a) < 1e-12, np.inf, a)
    at, up = [], []
    for q in A(o, float).reshape(-1, 3):
        s = q - v0
        u = f * (h * s).sum(1)
        c = np.cross(s, e1)
        v = f * (c @ d)
        r = np.where((u >= -1e-9) & (v >= -1e-9) & (u + v <= 1 + 1e-9), f * (c * e2).sum(1), 9)
        i = int(np.argmin(np.where(r > 1e-6, r, 9)))
        assert r[i] < 9, ("a ray misses", q)
        at.append(q + d * r[i])
        up.append(n[t[i, 0]] * (1 - u[i] - v[i]) + n[t[i, 1]] * u[i] + n[t[i, 2]] * v[i])
    return A(at), norm(A(up))


def cushion(m, eye, look, right, size, thick, seg=16, rows=4, reach=None, colour=None):
    """Moss draped over what is there: a soft dome that follows the ground under it. eye: a point before its middle; size: half its width and height
    as seen along look; reach(angle): how far its hem runs that way."""
    look, right = norm(A(look, float)), A(right, float)
    right = norm(right - look * (right @ look))
    up = np.cross(right, look)
    a = np.arange(seg) * tau / seg
    k = np.ones(seg) if reach is None else reach(a)
    rings = []
    for q in list(np.sin(np.linspace(0, np.pi / 2, rows + 1))[1:][::-1]) + [0]:
        o = A(eye, float) + (np.cos(a) * q * k * size[0])[:, None] * right + (np.sin(a) * q * k * size[1])[:, None] * up
        at, n = cast(m, o if q else o[:1], look)
        rings.append(at + n * (thick * (1 - q**2.6) ** 0.62 - 0.006 * (q == 1)))
    paint = colour or (lambda p, n: np.where((n[:, 1] > 0.3)[:, None], mix(MOSS, MOSS_LIT, (n[:, 1] - 0.3) * 1.3), mix(MOSS_DARK, MOSS, n[:, 1] * 1.1 + 0.67)))
    m.loft(rings[:-1], paint, end=rings[-1][0], inward=-look)


def crack(m, points, look, width, dark="4a3930", lit="c2ab97", lift=0.0036):
    """A crack drawn on the surface along look, with its lit lip."""
    at, n = cast(m, points, look)
    w = np.sin(np.linspace(0.35, np.pi - 0.02, len(at))) * width
    side = norm(np.cross(np.gradient(at, axis=0), n))
    if lit:
        m.ribbon(at + n * 0.0022 + side * width * 0.55, w, n, lit)
    m.ribbon(at + n * lift, w, n, dark)


def wood(ridge, n, light=0.0):
    """Bark by how far up its broad ridge a point lies; lit from above."""
    c = mix(GROOVE, BARK, np.clip(ridge * 1.9, 0, 1))
    c = c * (1 - np.clip(ridge * 1.9 - 0.9, 0, 1)[..., None]) + rgb(RIDGE) * np.clip(ridge * 1.9 - 0.9, 0, 1)[..., None]
    return c * TONE * (1 + light + 0.16 * n[..., 1:2])


def root(m, controls, steps, sides, front=(0, 0, 1), ridges=3, twist=0.9, start=0.0, depth=0.10, light=0.0, tip=0.5, tone=None, line=spline, **o):
    """A round living root with a few soft ridges that turn slowly round it."""
    path = line(controls, steps)
    q, r = path[:, :3], path[:, 3]
    d = norm(np.gradient(q, axis=0))
    side = norm(np.cross(d, np.broadcast_to(A(front, float), d.shape)))
    fore = np.cross(side, d)
    t = np.linspace(0, 1, steps + 1)[:, None]
    a = np.arange(sides)[None] * tau / sides
    w = a * ridges + 0.5 * np.sin(a + 5 * t)
    ridge = 0.5 + 0.5 * np.cos(w)
    turn = a + start + twist * t
    rad = r[:, None] * (1 - depth / 2 + depth * ridge)
    rings = q[:, None] + rad[..., None] * (fore[:, None] * np.cos(turn)[..., None] + side[:, None] * np.sin(turn)[..., None])
    flat = np.concatenate([ridge.ravel(), np.ones(2)])
    along = np.concatenate([np.repeat(t.ravel(), sides), [0, 1]])

    def paint(p, n):
        c = wood(flat[: len(p)], n, light)
        return tone(c, p, n, along[: len(p)]) if tone else c

    m.loft(rings, paint, q[0] - d[0] * r[0] * 0.3, q[-1] + d[-1] * r[-1] * tip, **o)


def moss(m, centre, size, seg=12, rows=4, **o):
    top = centre[1] + size[1]
    m.blob(centre, size, lambda p, n: np.where((n[:, 1] > 0.35)[:, None], mix(MOSS, MOSS_LIT, (n[:, 1] - 0.35) * 1.5), mix(MOSS_DARK, MOSS, n[:, 1] * 1.4 + 0.5)), seg, rows, **{"bump": 0.07, "power": 0.8, **o})


def rock(foot, top, h):
    """The Nook's warm stone: darker at the foot, paler on what faces up."""
    return lambda p, n: mix(mix(foot, STONE, step(p[:, 1], -0.02, 0.38 * h)), top, np.clip(0.75 * n[:, 1], 0, 1) * step(p[:, 1], 0.1 * h, 0.8 * h))


# ------------------------------------------------------------------ the pedestal
def pedestal():
    m = Mesh("int_pedestal_root", 2080)
    S = 40
    a = np.arange(S) * tau / S
    ys = A([0, 0.028, 0.065, 0.115, 0.18, 0.27, 0.37, 0.47, 0.57, 0.66, 0.725, 0.765, 0.788, 0.8])
    rings, lobes = [], []
    toes = A([1.0, 0.9, 1.06, 0.94, 1.02])
    for y in ys:
        turn = a - 0.42 * step(y, 0, 0.75) - 0.2
        lobe = (0.5 + 0.5 * np.cos(5 * turn)) ** 1.15
        big = np.interp((turn % tau) / tau * 5, np.arange(6), np.append(toes, toes[0]))
        r = 0.245 + 0.03 * max(0, (0.42 - y) / 0.42) ** 2 + 0.098 * step(y, 0.44, 0.76)
        r = r + lobe * (0.026 + big * 0.138 * np.exp(-((y / 0.15) ** 1.25))) - (1 - lobe) * 0.05 * np.exp(-y / 0.12) - 0.013
        r = r - (0.016 if y == 0 else 0.007 if y > 0.785 and y < 0.8 else 0.02 if y == 0.8 else 0)
        rings.append(np.stack([np.sin(a) * r, np.full(S, y), np.cos(a) * r], 1))
        lobes.append(lobe)
    flat = A(lobes).ravel()

    def paint(p, n):
        c = wood(0.12 + 0.88 * flat, n, 0.02)
        c = c * mix((0.72, 0.68, 0.7), (1, 1, 1), step(p[:, 1], -0.02, 0.24))
        lip = step(p[:, 1], 0.72, 0.785)
        return c * (1 - lip[:, None]) + rgb("a87450") * lip[:, None]

    m.loft(rings, paint)
    # the cut top: a crisp edge, two growth rings and the Spiral
    edge = A(rings[-1])
    mid = edge * A([0.62, 1, 0.62])
    m.loft([edge, mid], lambda p, n: mix(CUT, "d2ae82", 1 - np.hypot(p[:, 0], p[:, 2]) / 0.33), end=(0, 0.8, 0), ink=0, shade=0, inward=A([0, 1.0, 0]))
    for k, w in ((0.84, 0.0065), (0.62, 0.006)):
        q = edge * A([k, 1, k]) + A([0, 0.0022, 0])
        q = np.vstack([q[::2], q[:1]])
        m.ribbon(q, w, (0, 1, 0), "a9794f")
    b = np.linspace(0, 1, 26)
    r, th = 0.012 + 0.118 * b, 0.6 + b * tau * 2.1
    m.ribbon(np.stack([r * np.sin(th), np.full(26, 0.8026), r * np.cos(th)], 1), 0.0095 * np.minimum(1, np.minimum(b, 1 - b) * 9 + 0.25), (0, 1, 0), "966037")
    # one cushion of moss draped over the lip, two mushrooms against a toe
    for x, z, h, r, lean in ((-0.115, 0.335, 0.088, 0.056, -0.012), (-0.205, 0.322, 0.058, 0.041, -0.012)):
        root(m, [(x, -0.012, z, 0.030 * r / 0.056), (x + lean * 0.4, h * 0.5, z, 0.0245 * r / 0.056), (x + lean, h, z + 0.004, 0.023 * r / 0.056)], 2, 8, ridges=0, tone=lambda c, p, n, t: mix("a88f78", "e2cdb0", t), ink=0)
        m.blob((x + lean, h - 0.004, z + 0.004), (r, r * 0.80, r), lambda p, n: mix("1f6a68", "4fb3a6", 0.35 + 0.75 * n[:, 1]), 14, 5, cut=-0.18)
    m.shade(floor=0)
    cushion(m, (0.62, 1.10, 0.06), (-0.70, -0.71, 0), (0, 0, -1), (0.130, 0.112), 0.046, 26, 7,
            reach=lambda a: 1 + 0.06 * np.sin(2 * a + 0.6) + 0.06 * np.sin(3 * a + 2.2) + 0.12 * np.exp(-(((a - 4.6) / 0.6) ** 4)) + 0.10 * np.exp(-(((a - 5.7) / 0.35) ** 2)))


# ------------------------------------------------------------------ one root of the cage
def bud(m, frame, length, radius, base, tip, seam, seg=12, rows=6, glow=0.0, petals=3, ink=1, drop=False, **o):
    """A closed tulip: petals wrapped round one another, a point at the top. frame: (middle, up, right)."""
    mid, up, right = (A(v, float) for v in frame)
    up = norm(up)
    right = norm(right - up * (right @ up))
    fore = np.cross(right, up)
    a = np.arange(seg) * tau / seg
    ts = np.linspace(0, 1, rows + 1)[1:-1] ** 0.92
    prof = np.interp(ts, [0, 0.12, 0.3, 0.45, 0.62, 0.8, 1], [0, 0.66, 0.97, 1.0, 0.8, 0.42, 0])
    if drop:   # a teardrop: plump below, drawn out to a point
        ts = A([0.07, 0.20, 0.38, 0.56, 0.72, 0.87])
        prof = A([0.52, 0.90, 1.0, 0.83, 0.52, 0.20])
    rings, wrap = [], []
    for t, r in zip(ts, prof):
        w = 0.5 + 0.5 * np.cos(petals * a - 1.6 * t)
        rad = radius * r * (0.95 + 0.07 * w)
        rings.append(mid + up * length * (t - 0.46) + rad[:, None] * (np.cos(a)[:, None] * right + np.sin(a)[:, None] * fore))
        wrap.append(w)
    w = np.concatenate([A(wrap).ravel(), [1, 1]])
    h = np.concatenate([np.repeat(ts, seg), [0, 1]])

    def paint(p, n):
        c = mix(base, tip, h[: len(p)] * 1.15)
        k = np.clip(1 - w[: len(p)] * 2.6, 0, 1)[:, None] * 0.85
        return c * (1 - k) + rgb(seam) * k

    m.loft(rings, paint, mid - up * length * 0.46, mid + up * length * 0.54, ink=ink, glow=glow, **o)
    return mid - up * length * 0.46, up, right, fore


def sepals(m, frame, count, length, radius, colour=("5f7f34", "8fb04a"), phase=0.4, flare=1.05, ink=1):
    foot, up, right, fore = frame
    for i in range(count):
        a = phase + i * tau / count
        out = np.cos(a) * right + np.sin(a) * fore
        side = np.cross(up, out)
        rows = []
        for t, w, r in ((0, 0.34, 0.24), (0.42, 0.52, 0.80), (0.78, 0.30, 1.0)):
            c = foot + up * length * t + out * radius * r * flare
            rows.append([c - side * radius * w, c + out * radius * 0.13, c + side * radius * w])
        p = A(rows).reshape(-1, 3)
        tip = foot + up * length + out * radius * 1.03 * flare
        p = np.vstack([p, tip])
        t = []
        for r in range(2):
            for j in range(2):
                q = r * 3 + j
                t += [[q, q + 1, q + 4], [q, q + 4, q + 3]]
        t += [[6, 7, 9], [7, 8, 9]]
        t = A(t)
        f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
        if (f @ out).sum() < 0:
            t = t[:, ::-1]
        h = A([0, 0, 0, 0.4, 0.4, 0.4, 0.75, 0.75, 0.75, 1])
        m.add(p, t, lambda q, n: mix(colour[0], colour[1], h), ink=ink, shade=0)


def reliquary():
    m = Mesh("int_reliquary", 560)
    # it leans a little to one side as it climbs, so the four turn round the prize and the heart looks out past the nearest one
    path = [(0, -0.165, -0.065, 0.034), (0, -0.05, -0.02, 0.082), (0.004, 0.08, 0.055, 0.096), (0.024, 0.22, 0.175, 0.083), (0.058, 0.37, 0.283, 0.067), (0.092, 0.53, 0.333, 0.056),
            (0.104, 0.69, 0.292, 0.051), (0.084, 0.83, 0.170, 0.044), (0.044, 0.925, 0.015, 0.035), (0.014, 0.985, -0.108, 0.025)]
    root(m, path, 17, 11, front=(1, 0, 0), ridges=3, twist=1.5, glow=0.14, light=0.0, ink=1, line=bend)
    up = norm(A([-0.04, 0.90, -0.42]))
    f = bud(m, ((0.006, 1.040, -0.136), up, (1, 0, 0)), 0.205, 0.074, "9c5406", "d8951a", "6e3a06", 11, 6,
            glow=lambda p, n: np.where(p[:, 1] > 0.99, 1.0, 0.8), petals=2, shade=0)
    sepals(m, f, 3, 0.082, 0.070, ("4d6a2c", "7d9a40"), phase=0.5)
    m.shade()


# ------------------------------------------------------------------ the bridge
def twist(m, vein, s, steps=14, sides=8):
    """Two roots wound once round each other in a tile; both ends of the tile are the same cut, so tiles join."""
    z = np.linspace(-1, 1, steps + 1)
    h = z[1] - z[0]
    z = np.concatenate([[z[0] - h], z, [z[-1] + h]])
    ph = np.pi * z * s
    cx = s * (0.858 + 0.012 * np.cos(2 * np.pi * z))
    cy = 0.030 + 0.012 * np.sin(np.pi * z * 2)
    for k in (0, 1):
        q = ph + k * np.pi + 0.5
        r = 0.069 + 0.006 * np.sin(np.pi * z * 2 + 2.4 * k)
        c = np.stack([cx + 0.052 * np.cos(q), cy + 0.052 * np.sin(q), z], 1)
        d = norm(np.gradient(c, axis=0))
        d[0], d[-1] = d[-3], d[2]
        side = norm(np.cross(np.broadcast_to(A([0, 1.0, 0]), d.shape), d))
        up = np.cross(d, side)
        a = np.arange(sides) * tau / sides
        turn = a[None] + q[:, None]
        ridge = 0.5 + 0.5 * np.cos(2 * a)[None] * np.ones((len(z), 1))
        rad = r[:, None] * (0.965 + 0.06 * ridge)
        rings = c[:, None] + rad[..., None] * (np.cos(turn)[..., None] * side[:, None] + np.sin(turn)[..., None] * up[:, None])
        rings[1, :, 2], rings[-2, :, 2] = -1, 1
        fl = ridge.ravel()
        light = 0.05 if k else -0.06
        m.loft(rings, lambda p, n, fl=fl, light=light: wood(0.16 + 0.8 * fl[: len(p)], n, light), ghost=True, ink=1)
        for e, sign in ((1, -1), (-2, 1)):   # the cut ends, seen while the tile rises
            ring = rings[e]
            t = [[0, j, j + 1] for j in range(1, sides - 1)]
            f = np.cross(ring[1] - ring[0], ring[2] - ring[0])
            m.add(ring, [v[::-1] for v in t] if f[2] * sign < 0 else t, "b98a5e", ink=0, shade=0)
    # the light that raised it wells up in the two grooves between them
    zz = np.linspace(-1, 1, steps + 1)
    x = s * (0.858 + 0.012 * np.cos(2 * np.pi * zz))
    y = 0.030 + 0.012 * np.sin(np.pi * zz * 2)
    for k in (0, 1):
        q = np.pi * zz * s + 0.5 + np.pi / 2 + k * np.pi
        out = np.stack([np.cos(q), np.sin(q), 0 * q], 1)
        c = np.stack([x, y, zz], 1) + out * 0.069
        width = 0.024 + 0.004 * np.sin(2 * np.pi * zz + k * 2)
        side = norm(np.cross(norm(np.gradient(c, axis=0)), out))
        rows = np.stack([c - side * width[:, None] - out * 0.010, c + out * 0.006, c + side * width[:, None] - out * 0.010], 1)
        S = 3
        p = rows.reshape(-1, 3)
        t = []
        for i in range(len(zz) - 1):
            for j in range(2):
                a = i * S + j
                t += [[a, a + 1, a + S + 1], [a, a + S + 1, a + S]]
        t = A(t)
        f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
        if (f * out[t[:, 0] // S]).sum() < 0:
            t = t[:, ::-1]
        core = np.tile([0, 1, 0], len(zz))
        vein.add(p, t, lambda p, n: mix("e07f1c", "ffb84a", core), ink=0, glow=lambda p, n: 0.32 + 0.16 * core, shade=0)


def bridge():
    m, v = Mesh("int_bridge_root", 1536), Mesh("int_bridge_root_vein", 224)   # (1,760 together)
    for s in (-1, 1):
        twist(m, v, s)
    # seven plump half-round rungs, no two alike: what lies between two of them is drawn, and each fills what is left
    N = 7
    # round the section: from the front foot over the crown to the back foot, then its flat underside
    sec = A([(-1.0, -0.55), (-0.90, -0.12), (-0.55, 0.02), (0.02, 0.0), (0.50, 0.02), (0.90, -0.12), (1.0, -0.55), (0.55, -1.0), (-0.55, -1.0)])
    hi = A([0.02, 0.50, 1.0, 0.56, 0.90, 0.36, 0.02, 0, 0])
    #        where        turn        bow (all 0 at the tile's ends, where the next one joins)
    seams = [(-1.0, 0, 0), (-0.752, 0.050, 0.020), (-0.405, -0.044, -0.016), (-0.172, 0.036, -0.024), (0.180, -0.052, 0.012), (0.412, 0.030, 0.026), (0.742, -0.040, 0.014), (1.0, 0, 0)]
    line = lambda k, x: seams[k][0] + seams[k][1] * x / 0.8 + seams[k][2] * np.cos(np.pi * x / 0.8)
    for i in range(N):
        tone = (-0.10, 0.07, -0.03, 0.11, -0.09, 0.04, -0.05)[i]
        rings = []
        xs = np.linspace(-0.80, 0.80, 5 if i in (0, 3, 6) else 6)
        for x in xs:
            a, b = line(i, x) + 0.017, line(i + 1, x) - 0.017
            # two of them run thin toward one end, as roots do
            slim = {1: step(x, 0.05, 0.8), 4: step(-x, 0.05, 0.8)}.get(i, 0) * 0.030
            w, z = (b - a) / 2 - slim, (a + b) / 2
            top = 0.005 + 0.012 * (1 - (x / 0.8) ** 2) + 0.003 * (-1) ** i
            y = top + np.where(sec[:, 1] > 0, sec[:, 1] * 0.12, sec[:, 1] * 0.088)
            rings.append(np.stack([np.full(len(sec), x), y, np.clip(z + sec[:, 0] * w, -0.998, 0.998)], 1))
        fl = np.tile(hi, len(xs))
        m.loft(rings, lambda p, n, fl=fl, tone=tone: mix(GROOVE, "a56e46", fl) * (1 + tone + 0.1 * np.sin(5.5 * p[:, 0] + 2.1 * i))[:, None], ink=1)
    m.shade(reach=0.16, strength=0.7)


HOLD = A([0.6, 0.32, 0.28])   # where the game puts a stub's light
RISE = 0.04                   # both buds, asleep and awake, sit this much higher, clear of the rootlets


def stub():
    m = Mesh("int_bridge_stub", 1120)
    for s in (-1, 1):
        S = A([s, 1, 1])
        # one root that comes over the bank, thins out and winds once round the bud, a nest for it, its tip curling away
        th = np.linspace(-0.25, tau * 1.0, 9)
        k = np.linspace(0, 1, 9)
        c, r = HOLD, 0.098 + 0.088 * k**0.7
        coil = np.stack([c[0] + np.cos(th) * r, 0.128 + 0.200 * k**1.15, c[2] + np.sin(th) * r, 0.074 - 0.049 * k**1.1], 1)
        body = np.vstack([[(0.985, -0.13, -0.80, 0.10), (0.96, 0.03, -0.54, 0.120), (0.93, 0.065, -0.26, 0.115), (0.855, 0.056, -0.02, 0.102), (0.755, 0.088, 0.165, 0.086)], coil[1:],
                          [(coil[-1][0] + 0.035, 0.368, coil[-1][2] + 0.062, 0.018), (coil[-1][0] + 0.095, 0.395, coil[-1][2] + 0.075, 0.010)]])
        root(m, body * A([s, 1, 1, 1]), 25, 7, front=(0, 1, 0), ridges=3, twist=1.6 * s, start=0.4, line=bend, tip=1.0)
        # a rootlet of its own
        root(m, A([(0.94, 0.09, -0.20, 0.038), (1.005, 0.135, -0.13, 0.031), (1.045, 0.165, -0.04, 0.022), (1.06, 0.205, 0.05, 0.011)]) * A([s, 1, 1, 1]), 3, 4, front=(0, 0.2, 1), ridges=2, tip=1.2, light=0.04)
        # fast asleep: shut, dim, its head a little on one side
        up = A([-0.17 * s, 0.96, 0.14])
        g = bud(m, (HOLD * S + A([0, RISE - 0.004, 0]), up, (1, 0, 0)), 0.250, 0.096, "85552f", "b98a55", "5f3a24", 11, 6, glow=0.03, petals=3, drop=True)
        sepals(m, g, 3, 0.12, 0.093, ("4f6c30", "7c9a42"), phase=0.4, flare=1.0, ink=0)
    m.shade(reach=0.2, strength=0.7)


def awake():
    """The same bud with the bridge's light in it, drawn over the sleeping one by the game's own light: middle at the origin."""
    m = Mesh("int_bridge_bud", 640)
    petals, each = 5, 6
    seg = petals * each
    a = np.arange(seg) * tau / seg
    u = (np.arange(seg) % each) / each          # across one petal, 0 at the seam
    round_ = np.sqrt(np.clip(1 - (2 * u - 1) ** 2, 0, 1))
    seam = np.where(u == 0, 1.0, 0)
    rows = [(0.0, 0.074), (0.14, 0.130), (0.42, 0.150), (0.68, 0.140), (0.88, 0.143), (1.0, 0.155)]
    low, high = -0.150, 0.078 + 0.098 * round_
    rings = []
    for t, r in rows:
        rr = r * (1 + 0.055 * (round_ - 0.6) - 0.05 * seam * t)
        rings.append(np.stack([np.cos(a) * rr, low + (high - low) * t + RISE, np.sin(a) * rr], 1))
    h = np.repeat([t for t, _ in rows], seg)
    k = np.tile(seam, len(rows)) * np.clip(h * 3, 0, 1)

    def cup(p, n):
        n = len(p)
        c = mix("c06a14", "f2ae2e", np.append(h, 0)[:n] ** 1.2)
        q = np.append(k, 0)[:n, None] * 0.75
        return c * (1 - q) + rgb("8a3f06") * q

    m.loft(rings, cup, start=(0, low - 0.008 + RISE, 0), ink=0, glow=lambda p, n: 0.26 + 0.14 * np.append(h, 0)[: len(p)], shade=0)
    floor = rings[-1] * A([0.55, 0, 0.55]) + A([0, 0.100 + RISE, 0])
    m.loft([rings[-1], floor], lambda p, n: mix("a8500a", "f0a62a", (p[:, 1] - RISE - 0.09) * 11), end=(0, 0.098 + RISE, 0), ink=0, glow=0.3, shade=0, inward=True)
    m.blob((0, 0.112 + RISE, 0), (0.062, 0.072, 0.062), lambda p, n: mix("d87f10", "f8b030", 0.5 + 0.6 * n[:, 1]), 14, 6, ink=0, glow=0.42, shade=0, cut=-0.3)


# ------------------------------------------------------------------ the Reading Nook's stones, rubble
def pebble(m, x, z, size, seed, seg=10, rows=4, foot="7a6350", top="b89e84", sink=0.35, **o):
    y = size[1] * sink
    m.blob((x, y, z), size, lambda p, n: mix(foot, top, 0.35 + 0.6 * n[:, 1] + 0.12 * np.sin(4 * p[:, 0] / size[0] + seed)), seg, rows, bump=0.05, seed=seed, cut=-sink - 0.12, turn=seed, **o)


DUST = "7a4a2c"   # the floor's own sand, rubbed into the lowest few centimetres


def dusty(c, p, k=0.55):
    k = k * (1 - step(p[:, 1], -0.01, 0.075))[:, None]
    return c * (1 - k) + rgb(DUST) * k


TONGUE = 1.75   # which way round the cushion its tongue runs


def page_stone():
    m = Mesh("int_page_stone", 1440)
    # round it: the flat front from its right edge to its left, a broad worn edge, the side, the back
    S = 34
    front, edge, back = 7, 5, 15
    ys = A([-0.03, 0.05, 0.15, 0.29, 0.47, 0.68, 0.90, 1.10, 1.25, 1.345, 1.41, 1.445])
    W = np.interp(ys, [0, 0.12, 0.3, 0.5, 0.9, 1.15, 1.27, 1.35, 1.41, 1.445], [0.61, 0.575, 0.528, 0.498, 0.462, 0.44, 0.405, 0.35, 0.26, 0.15])
    F = np.interp(ys, [0, 0.15, 0.3, 0.45, 1.27, 1.345, 1.41, 1.445], [0.30, 0.27, 0.205, 0.16, 0.16, 0.16, 0.125, 0.06])
    B = np.interp(ys, [0, 0.2, 0.5, 1.1, 1.3, 1.41, 1.445], [0.36, 0.31, 0.27, 0.27, 0.25, 0.19, 0.11])
    cx = np.interp(ys, [0, 0.5, 0.9, 1.25, 1.35, 1.445], [0.03, 0.01, -0.015, -0.05, -0.085, -0.15])
    rings = []
    for i, y in enumerate(ys):
        # the worn edges wander: wide here, narrow there
        bl = min(0.115 + 0.030 * np.sin(5.2 * y + 0.6), 0.8 * W[i])
        br = min(0.085 + 0.018 * np.sin(4.4 * y + 2.6), 0.8 * W[i])
        d = min(0.14, F[i] + 0.55 * B[i])
        e = np.arange(1, edge + 1) / (edge + 1) * np.pi / 2
        q = np.pi * np.arange(1, back + 1) / (back + 1)
        flat = np.linspace(W[i] - br, -(W[i] - bl), front)
        x = np.concatenate([flat, -(W[i] - bl) - bl * np.sin(e), [-W[i]], -W[i] * np.sign(np.cos(q)) * abs(np.cos(q)) ** 0.72, [W[i]], (W[i] - br) + br * np.sin(e[::-1])])
        zz = np.concatenate([np.full(front, F[i]), F[i] - d * (1 - np.cos(e)), [F[i] - d], F[i] - d - (B[i] + F[i] - d) * np.sin(q) ** 0.72, [F[i] - d], F[i] - d * (1 - np.cos(e[::-1]))])
        sg = np.sign(x)
        x = cx[i] + x * (1 + 0.022 * np.sin(6.1 * y + 2.0 * sg + 1.0) * step(abs(x), 0.1, 0.4))
        zz = zz - 0.012 * np.sin(5 * y + 3 * x) * step(-zz, 0.05, 0.2)
        # the right shoulder has worn lower than the left; two soft chips
        yy = y - 0.16 * step(x, 0.0, 0.42) * step(y, 0.95, 1.35)
        for q, rad, deep in ((A([0.455, 0.93, 0.10]), 0.16, 0.085), (A([-0.52, 0.56, 0.10]), 0.13, 0.040)):
            k = np.exp(-(((x - q[0]) ** 2 + (yy - q[1]) ** 2 + (zz - q[2]) ** 2) / rad**2)) * deep
            x = x - np.sign(q[0]) * k
        rings.append(np.stack([x, yy, zz], 1))

    def paint(p, n):
        k = rock(STONE_FOOT, STONE_TOP, 1.45)(p, n)
        rim = step(n[:, 2], 0.25, 0.7) * (1 - step(n[:, 2], 0.9, 0.99))      # the worn edge round the panel
        k = k * (1 + 0.16 * rim * step(p[:, 1], 0.2, 0.6))[:, None]
        for q in (A([0.42, 0.90, 0.10]), A([-0.46, 0.48, 0.12])):
            k = k * (1 + 0.24 * np.exp(-(((p - q) ** 2).sum(1)) / 0.012))[:, None]
        return dusty(k * (1 + 0.045 * np.sin(4.3 * p[:, 0] + 3.1 * p[:, 1] + 2 * p[:, 2]))[:, None], p)

    m.loft(rings, paint, end=(cx[-1] + 0.0, 1.452, -0.03))
    # one crack, from the worn shoulder down beside the page
    line = spline([(0.222, 1.205, 0.4), (0.240, 1.13, 0.4), (0.284, 1.04, 0.4), (0.296, 0.95, 0.4), (0.280, 0.86, 0.4), (0.290, 0.76, 0.4)], 12)
    crack(m, line, (0, 0, -1), 0.0100)
    crack(m, spline([(0.286, 1.035, 0.4), (0.318, 1.0, 0.4), (0.330, 0.945, 0.4)], 4), (0, 0, -1), 0.007)
    # one cushion on the high shoulder, with a tongue that has run down the side
    pebble(m, 0.60, 0.20, (0.155, 0.115, 0.125), 0.6, 12, 4)
    pebble(m, 0.73, -0.02, (0.092, 0.07, 0.08), 2.2, 9, 3)
    pebble(m, -0.615, 0.17, (0.128, 0.095, 0.11), 3.9, 11, 4)
    m.shade(floor=0, reach=0.28)
    cushion(m, (-0.60, 1.86, -0.04), (0.50, -0.86, 0.0), (0, 0, -1), (0.175, 0.235), 0.062, 22, 5,
            reach=lambda a: 1 + 0.07 * np.sin(3 * a + 1) + 0.05 * np.sin(5 * a) + 0.42 * np.exp(-(((a - TONGUE) / 0.52) ** 4)))


def jar_stone():
    m = Mesh("int_jar_stone", 960)
    S = 28
    a = np.arange(S) * tau / S
    # sunk in the sand: its widest is a hand over the floor
    ys = A([-0.03, 0.045, 0.12, 0.20, 0.275, 0.34, 0.385, 0.412, 0.42, 0.42])
    rs = A([0.575, 0.602, 0.608, 0.590, 0.548, 0.485, 0.420, 0.362, 0.322, 0.17])
    rings = []
    for y, r in zip(ys, rs):
        k = step(y, 0.42, 0.2)
        # a river stone: worn round, but with a shape of its own; one soft chip on its front edge
        w = r * (1 + (0.35 + 0.65 * k) * (0.060 * np.sin(2 * a + 0.7) + 0.045 * np.sin(3 * a + 2) + 0.020 * np.sin(5 * a)))
        w = w - 0.060 * np.exp(-(((a - 5.75) / 0.26) ** 2) - ((y - 0.29) / 0.085) ** 2)
        rings.append(np.stack([np.sin(a) * w * 1.04, np.full(S, y), np.cos(a) * w * 0.90], 1))

    def paint(p, n):
        c = mix(mix(STONE_FOOT, STONE, step(p[:, 1], -0.02, 0.17)), STONE_TOP, step(p[:, 1], 0.24, 0.40))
        chip = np.exp(-(((p - A([np.sin(5.75) * 0.52, 0.29, np.cos(5.75) * 0.45])) ** 2).sum(1)) / 0.009)
        return dusty(c * (1 + 0.05 * np.sin(5 * p[:, 0] - 4 * p[:, 2] + 6 * p[:, 1]) + 0.20 * chip)[:, None], p)

    m.loft(rings, paint, end=(0, 0.42, 0))
    # the page stone's crack, from the edge of the top down the front
    q = spline([(0.150, 0.80, 0.312), (0.185, 0.70, 0.40), (0.150, 0.60, 0.44), (0.185, 0.48, 0.47), (0.170, 0.38, 0.49)], 20)
    crack(m, q + A([0, 0, 0.4]), (0, -0.55, -0.83), 0.0085)
    pebble(m, 0.62, 0.23, (0.135, 0.10, 0.115), 1.1, 11, 4)
    pebble(m, 0.49, 0.44, (0.078, 0.06, 0.07), 2.9, 9, 3)
    pebble(m, -0.58, 0.30, (0.105, 0.08, 0.095), 4.4, 10, 4)
    m.shade(floor=0, reach=0.25)
    cushion(m, (-0.50, 0.90, -0.22), (0.27, -0.95, 0.12), (0, 0, -1), (0.195, 0.175), 0.056, 20, 4,
            reach=lambda a: 1 + 0.08 * np.sin(3 * a + 1) + 0.04 * np.sin(5 * a) + 0.3 * np.exp(-(((a - 2.0) / 0.55) ** 2)))


def cobble(m, at, size, seed, seg, rows, tilt=(0, 0)):
    """A flat worn stone like the ones painted in the floor: an uneven outline, a broad pale top, dark at its foot."""
    rng = np.random.default_rng(int(seed * 10))
    ph = rng.uniform(0, tau, 3)
    e = np.linspace(0.46 * np.pi, 0, rows + 1)[:-1] if rows < 4 else np.concatenate([[0.62 * np.pi], np.linspace(0.47 * np.pi, 0, rows)[:-1]])
    a = np.arange(seg) * tau / seg
    edge = 1 + 0.085 * np.sin(2 * a + ph[0]) + 0.065 * np.sin(3 * a + ph[1]) + 0.035 * np.sin(5 * a + ph[2])
    c1, s1, c2, s2, c3, s3 = np.cos(tilt[0]), np.sin(tilt[0]), np.cos(tilt[1]), np.sin(tilt[1]), np.cos(seed), np.sin(seed)
    turn = A([[1, 0, 0], [0, c1, s1], [0, -s1, c1]]) @ A([[c2, s2, 0], [-s2, c2, 0], [0, 0, 1]]) @ A([[c3, 0, -s3], [0, 1, 0], [s3, 0, c3]])
    rings = [np.stack([np.sin(q) ** 0.72 * edge * np.cos(a), np.full(seg, np.sign(np.cos(q)) * abs(np.cos(q)) ** 0.85), np.sin(q) ** 0.72 * edge * np.sin(a)], 1) * A(size) @ turn + A(at) for q in e]
    peak = (A([0, 1.0, 0]) * A(size)) @ turn + A(at)

    def paint(p, n):
        c = mix(mix("5d4a3b", "94795f", step(p[:, 1], -0.01, 0.10)), "bfa587", step(n[:, 1], 0.35, 0.95))
        return c * (1 + 0.06 * np.sin(7 * p[:, 0] + 5 * p[:, 2] + seed))[:, None]

    m.loft(rings, paint, end=peak)


def rubble():
    for name, stones, tufts, line in (
        ("int_rubble_a", (((-0.17, 0.045, 0.02), (0.265, 0.150, 0.225), 0.4, 14, 5, (0, 0.10)), ((0.235, 0.035, 0.10), (0.190, 0.115, 0.165), 2.0, 12, 4, (0.08, -0.10)), ((0.08, 0.030, -0.245), (0.150, 0.090, 0.130), 3.3, 10, 4, (-0.1, 0)),
                          ((0.065, 0.175, 0.015), (0.150, 0.075, 0.125), 4.6, 10, 3, (0.10, -0.24)), ((0.02, 0.015, 0.315), (0.085, 0.055, 0.070), 5.0, 8, 3, (0, 0))),
         ((0.045, 0.075, 0.165, 0.10), (-0.045, 0.085, -0.155, 0.095)), [(-0.335, 0.5, 0.14), (-0.285, 0.5, 0.075), (-0.262, 0.5, 0.0), (-0.205, 0.5, -0.06), (-0.19, 0.5, -0.12)]),
        ("int_rubble_b", (((0.15, 0.045, -0.03), (0.250, 0.145, 0.215), 1.2, 14, 5, (0.06, -0.06)), ((-0.225, 0.035, 0.09), (0.185, 0.120, 0.160), 4.1, 12, 4, (0, 0.12)), ((-0.12, 0.025, -0.25), (0.140, 0.080, 0.120), 0.2, 10, 4, (-0.1, 0.06)),
                          ((0.10, 0.018, 0.28), (0.110, 0.065, 0.090), 2.7, 8, 3, (0, 0)), ((-0.455, 0.012, -0.05), (0.075, 0.050, 0.065), 5.6, 9, 3, (0, 0))),
         ((-0.04, 0.085, 0.10, 0.10), (0.01, 0.070, -0.165, 0.09)), [(0.265, 0.5, 0.07), (0.225, 0.5, 0.035), (0.215, 0.5, -0.01), (0.165, 0.5, -0.06), (0.155, 0.5, -0.12)]),
    ):
        m = Mesh(name, 480)
        for at, size, seed, seg, rows, tilt in stones:
            cobble(m, at, size, seed, seg, rows, tilt)
        q = A([(*p, ) for p in line], float)
        q[:, 1] = 0.6
        crack(m, spline(q, 10), (0, -1, 0), 0.0075, lit=None, lift=0.005)
        for x, y, z, w in tufts:
            moss(m, (x, y, z), (w, 0.066, w * 0.8), 9, 3, seed=x * 9, cut=-0.2, power=1.0)
        m.shade(floor=0, reach=0.2)


def build():
    for f in (reliquary, pedestal, bridge, stub, awake, page_stone, jar_stone, rubble):
        f()
    for name, m in meshes.items():
        p, t = np.round(A(m.p) * 16384) / 16384, A(m.t)
        area = np.linalg.norm(np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]), axis=1) / 2
        ink = A(m.i)[t]
        assert (ink.min(1) == ink.max(1)).all(), name
        assert np.isfinite(p).all() and np.isfinite(A(m.n)).all() and np.isfinite(A(m.c)).all(), name
        print(f"{name:22} {len(t):5} / {m.limit:5}  thin {int((area < 1e-8).sum())}  {p.min(0).round(3)} {p.max(0).round(3)}")
        m.t = t[area >= 1e-9].tolist()


    over = [k for k, m in meshes.items() if len(m.t) > m.limit]
    assert not over, over


if __name__ == "__main__":
    build()
    here = Path(__file__).resolve().parent
    top = here.parents[2]
    with tempfile.TemporaryDirectory(dir=top) as d:
        Path(d, "mesh.json").write_text(json.dumps({k: m.data() for k, m in meshes.items()}))
        subprocess.run(["node", str(here / "pack.mjs"), d], cwd=top, check=True)
