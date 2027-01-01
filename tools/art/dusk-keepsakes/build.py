"""Duskwick's four keepsakes: the wick, the paper lantern, the picture pebble, the hook in coral.

Indexed painted surfaces in metres, Y up, front +Z, the foot at the origin. Pure NumPy, no textures.
"""

import json
import subprocess
import sys
from math import cos, pi, radians, sin, tau
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

V = np.array
X, Y, Z = np.eye(3)
parts = {}


# ------------------------------------------------------------------ helpers
def unit(v):
    return v / np.linalg.norm(v)


def color(c):
    if isinstance(c, str):
        c = V(list(bytes.fromhex(c))) / 255.0
        return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return c


def mix(a, b, k):
    k = min(1.0, max(0.0, k))
    return color(a) * (1 - k) + color(b) * k


def smooth(a, b, x):
    k = min(1.0, max(0.0, (x - a) / (b - a)))
    return k * k * (3 - 2 * k)


def begin(name):
    global mesh
    mesh = parts[name] = {k: [] for k in "pncgit"}
    mesh["bare"] = None


def point(p, c, ink=0, glow=0, normal=None):
    m = mesh
    m["p"].append(V(p, float))
    m["c"].append(color(c))
    m["i"].append(ink)
    m["g"].append(glow)
    m["n"].append(normal)
    return len(m["p"]) - 1


def join(a, b, closed=True):
    """A strip between two courses. Outward when the course turns right-handed round the way from a to b."""
    n = max(len(a), len(b))
    for i in range(n if closed else n - 1):
        p, q = a[i % len(a)], a[(i + 1) % len(a)]
        r, s = b[i % len(b)], b[(i + 1) % len(b)]
        if p != q:
            mesh["t"].append((p, q, r))
        if s != r:
            mesh["t"].append((q, s, r))


def basis(axis, hint=X):
    if abs(hint @ axis) > 0.98:
        hint = Z
    v = unit(np.cross(hint, axis))
    return np.cross(axis, v), v


def lathe(origin, axis, rows, n, ink=1, glow=0, hint=X, deform=None):
    """rows: (height, radius, colour). A radius of 0 is a pole; the same row twice is a crisp colour border."""
    axis = unit(V(axis, float))
    u, v = basis(axis, hint)
    prev, last = [], None
    for j, (h, r, c) in enumerate(rows):
        row = []
        for i in range(n if r else 1):
            a = tau * i / n
            p, rgb = V(origin) + h * axis + r * (sin(a) * u + cos(a) * v), color(c)
            if deform:
                p, rgb = deform(p, rgb, j, a)
            row.append(point(p, rgb, ink, glow))
        if prev and last != (h, r):
            join(prev, row)
        prev, last = row, (h, r)


def frames(path, hint=Y):
    """Tangent, side and up along a path, carried without a twist."""
    path, out, u = V(path, float), [], None
    for j in range(len(path)):
        t = unit(path[min(len(path) - 1, j + 1)] - path[max(0, j - 1)])
        u = (hint if u is None else u) - t * (t @ (hint if u is None else u))
        u = unit(u)
        out.append((t, np.cross(t, u), u))
    return path, out


def curve(points, n):
    """n + 1 evenly spaced points on a smooth curve through the given ones."""
    P = V(points, float)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    q = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1 : i + 3]
        for t in np.linspace(0, 1, 24, endpoint=False):
            q.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    q = V(q + [P[-2]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    return V([np.interp(np.linspace(0, s[-1], n + 1), s, k) for k in q.T]).T


def tube(path, radius, paint, sides, ink=1, tip=0.6, foot=True, hint=Y):
    """radius(j), paint(j, outward): a round pipe with a domed end."""
    path, F = frames(path, hint)
    prev = None
    for j, (t, s, u) in enumerate(F):
        r, row = radius(j), []
        for k in range(sides):
            d = sin(tau * k / sides) * s + cos(tau * k / sides) * u
            row.append(point(path[j] + d * r, paint(j, d), ink))
        if prev:
            join(prev, row)
        elif foot:
            join([point(path[0] - t * r * 0.2, paint(0, -t), ink)], row)
        prev = row
    if tip:
        join(prev, [point(path[-1] + F[-1][0] * radius(len(path) - 1) * tip, paint(len(path) - 1, F[-1][0]), ink)])


def stroke(line, lift, width, c, glow=0, closed=False, caps=True):
    """A flat painted line on a surface. line: 2D points. lift(u, v, h) → the point h over the surface. Its edges dip into
    the paint below, so no gap can show; the ends are round."""
    L = V(line, float)
    n = len(L)
    rows = []
    for j in range(n):
        a, b = (L[j - 1], L[(j + 1) % n]) if closed else (L[max(0, j - 1)], L[min(n - 1, j + 1)])
        t = unit(b - a)
        rows.append((L[j], t, width))
    if not closed and caps:   # round ends
        (p, t, w), (q, e, _) = rows[0], rows[-1]
        rows = [(p - t * w * 0.42, t, w * 0.5)] + rows + [(q + e * w * 0.42, e, w * 0.5)]
    prev = first = None
    for p, t, w in rows:
        o = V([-t[1], t[0]])
        row = [
            point(lift(*(p + o * w * k), h), c, 0, glow)
            for k, h in [(0.5, -0.0012), (0.36, 0.0026), (-0.36, 0.0026), (-0.5, -0.0012)]
        ]
        if prev:
            join(prev, row, False)
        else:
            first = row
        prev = row
    if closed:
        join(prev, first, False)


def ribbon(line, lift, width, c, glow=0, closed=False, h=0.0016):
    """A thin flat painted line with pointed ends."""
    L = V(line, float)
    n = len(L)
    prev = first = None
    for j in range(n):
        a, b = (L[j - 1], L[(j + 1) % n]) if closed else (L[max(0, j - 1)], L[min(n - 1, j + 1)])
        t = unit(b - a)
        o = V([-t[1], t[0]]) * width / 2
        row = [point(lift(*(L[j] + o), h), c, 0, glow), point(lift(*(L[j] - o), h), c, 0, glow)]
        if prev:
            join(prev, row, False)
        else:
            first = row
            if not closed:
                e = point(lift(*(L[0] - t * width * 0.45), h), c, 0, glow)
                mesh["t"].append((e, row[1], row[0]))
        prev = row
    if closed:
        join(prev, first, False)
    else:
        e = point(lift(*(L[-1] + t * width * 0.45), h), c, 0, glow)
        mesh["t"].append((prev[0], prev[1], e))


def patch(outline, lift, c, glow=0, centre=None, h=0.0026, inset=0.12):
    """A filled painted shape (star-shaped round its middle), anticlockwise, its rim dipped like a stroke's."""
    P = V(outline, float)
    m = V(centre) if centre is not None else P.mean(0)
    rim = [point(lift(*p, -0.0012), c, 0, glow) for p in P]
    top = [point(lift(*(p + (m - p) * inset), h), c, 0, glow) for p in P]
    join(rim, top)
    join(top, [point(lift(*m, h), c, 0, glow)])


# ------------------------------------------------------------------ k1: the wick
def wick():
    begin("keep_wick")
    # (darker than they should look: out of doors the game lifts every colour)
    OAT, LIGHT, TWIST, DEEP, CHAR, ASH = "c4985a", "dfba7c", "a57a42", "3f2515", "33271f", "f3e0b4"
    cord, R1, GAP = 0.0205, 0.147, 0.050
    # Drawn lying flat, then tipped toward the viewer: three rounds side by side with a wide dark groove between them.
    TIP = radians(18)

    def place(q):
        y, z = q[1], q[2] - 0.166
        return V([q[0], y * cos(TIP) - z * sin(TIP), y * sin(TIP) + z * cos(TIP) + 0.160])

    def dome(r):
        return cord + 0.012 * (1 - r / R1)

    # Each round is a true circle; the step to the next lies at the back, under the free end.
    spiral, last, start = [], 172, -900
    for a in np.linspace(start, last, 180):
        back = (last - a) / 360   # rounds from the free end inward
        k = min(2, int(back + 20 / 360)) if back % 1 > 0.7 or back < 0.3 else int(back)
        s = back - int(back)
        r = R1 - GAP * min(2.0, int(back) + smooth(0.66, 0.96, s))
        spiral.append([r * sin(radians(a)), dome(r), r * cos(radians(a))])
    free = [[-0.022, 0.029, -0.149], [-0.062, 0.050, -0.152], [-0.087, 0.092, -0.158], [-0.088, 0.136, -0.170], [-0.104, 0.176, -0.184]]
    fine = curve(spiral[::6] + [spiral[-1]] + free, 400)
    rr = np.linalg.norm(fine[:, [0, 2]], axis=1)
    gap = V([0.55 + 0.45 * smooth(0.04, 0.14, r) for r in rr[1:]])
    at_ = np.r_[0, np.cumsum(1 / gap)]
    STEPS = 62
    path = V([np.interp(np.linspace(0, at_[-1], STEPS + 1), at_, q) for q in fine.T]).T
    length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    # crisp borders: the charred end, a light band behind it
    end = length[-1]
    marks = [end - 0.052, end - 0.052, end - 0.034, end - 0.034]
    s = np.sort(np.r_[length[length < marks[0] - 0.008], marks, end - 0.012, end - 0.002, end])
    path = V([np.interp(s, length, q) for q in path.T]).T
    even = path.copy()
    even[1:] += (np.diff(path, axis=0, prepend=path[:1])[1:]) * 1e-4   # (doubled rows still have a direction)
    _, F = frames(even)
    n, M = len(path), 8
    rest = int(np.argmax((path[:, 1] > 0.036) & (np.arange(n) > 30)))
    PITCH = 0.190
    prev = None
    for j, (t, side, up) in enumerate(F):
        flat = smooth(0.040, 0.075, path[j][1])   # 0 in the coil, 1 in the free end
        left = end - s[j]
        burnt = left < 0.0339 or (left < 0.0341 and s[j - 1] == s[j])
        ash = not burnt and (left < 0.0519 or (left < 0.0521 and s[j - 1] == s[j]))
        border = 0.033 < left < 0.053   # (one skin there: its ink runs on)
        r0 = cord * (1.04 if border else 0.99 if left > 0.011 else 0.90 if left > 0.001 else 0.55)
        row = []
        for k in range(M):
            w = tau * k / M + tau * s[j] / PITCH
            d = cos(w) * up + sin(w) * side
            twist = k % 4 == 0 and left > 0.053
            r = r0 * (1.0 if border else 0.90 - 0.08 * flat if twist else 1.02)
            # between the rounds all is dark; the twist is only a light line
            c = mix(OAT, LIGHT, smooth(0.45, 0.95, d[1]))
            if twist:
                c = mix(c, TWIST, 0.80 + 0.20 * flat)
            c = mix(c, DEEP, (1 - smooth(0.02, 0.62, d[1])) * (1 - 0.62 * flat))
            if ash:
                c = mix(ASH, TWIST, 0.5 * max(0, -d[1]))
            if burnt:
                c = mix(CHAR, "5d4a3b", 0.7 * max(0, d[1]))
            row.append(point(path[j] + d * r, c, 1))
        if prev:
            if s[j] != s[j - 1]:
                join(prev, row)
        else:
            join([point(path[0], DEEP, 1)], row)
        prev = row
    join(prev, [point(path[-1] + F[-1][0] * 0.0015, "4b3a2e", 1)])
    first = len(mesh["p"]) - M * n - 1
    outer = int(np.argmax(np.linalg.norm(path[:, [0, 2]], axis=1) > R1 - 0.94 * GAP))
    mesh["cord"] = len(mesh["p"])
    world = V([place(q) for q in path])
    heart = place(V([0, 0.02, 0]))
    flatY = V([0, cos(TIP), sin(TIP)])

    def bare(f, nf):   # ink round the outer round and the free end only; between the rounds the paint is dark enough
        j = (np.mean(f) - first) / M
        if j > rest:
            return False
        q = world[int(min(n - 1, max(0, j)))] - heart
        q = unit(q - flatY * (q @ flatY))
        return j < outer

    mesh["bare"] = bare

    # the dark under the rounds
    rim = [point([0.150 * sin(tau * i / 16), 0.010, 0.150 * cos(tau * i / 16)], DEEP) for i in range(16)]
    join(rim, [point([0, 0.016, 0], DEEP)])

    # the paper band: a belt over the middle, from the ground in front to the ground behind
    PAPER, SHADE, WAX = "efdfb6", "bfa26c", "b55d4c"
    WIDE = 0.056

    def band(line, wide, thick, paint, ink=1):
        prev = None
        L = V(line, float)
        for j, (z, y) in enumerate(L):
            d = unit(L[min(len(L) - 1, j + 1)] - L[max(0, j - 1)])
            o = V([d[1], -d[0]])   # outward of the belt
            row = []
            for side, lift in [(-1, 0), (-1, 1), (1, 1), (1, 0)]:
                q = V([z, y]) + o * thick * lift
                row.append((X * side * wide / 2 + Z * q[0] + Y * q[1], lift))
            ids = [[point(p, paint(j, e), ink) for p, e in (row[k], row[(k + 1) % 4])] for k in range(4)]
            if prev:
                for a, b in zip(prev, ids):
                    join(a, b, False)
            else:
                mesh["t"] += [(ids[0][0], ids[2][0], ids[0][1]), (ids[0][0], ids[2][1], ids[2][0])]
            prev = ids
        mesh["t"] += [(prev[0][0], prev[0][1], prev[2][0]), (prev[0][0], prev[2][0], prev[2][1])]

    belt = [(0.1700, 0.000), (0.1705, 0.022), (0.1640, 0.0370), (0.1470, 0.0440), (0.097, 0.0480), (0.047, 0.0520), (0.0, 0.0530), (-0.047, 0.0520), (-0.097, 0.0480), (-0.1470, 0.0440), (-0.1640, 0.0370), (-0.1705, 0.022), (-0.172, 0.0), (-0.142, -0.096)]
    band(belt, WIDE, 0.004, lambda j, e: mix(SHADE, PAPER, 1 - 0.45 * (j == 0 or j == 13)) if e else SHADE)
    # its loose end, lapped over on top and turned up toward the viewer
    loose = [(0.055, 0.0760), (0.049, 0.0655), (0.035, 0.0590), (0.008, 0.0565), (-0.047, 0.0515)]
    band(loose, WIDE - 0.002, 0.003, lambda j, e: mix("fff3d2", PAPER, j / 3) if e else SHADE, 0)

    # its small writing: three lines, nobody can read them
    def lift(u, v, h):
        return X * u - Z * v + Y * (np.interp(-v, [0.047, 0.097, 0.147, 0.164], [0.0520, 0.0480, 0.0440, 0.0370]) + 0.0042 + h)

    for i, (a, b) in enumerate([(-0.019, 0.019), (-0.019, 0.016), (-0.019, 0.003)]):
        v = -0.074 - 0.018 * i
        m = 6 if i < 2 else 3
        ribbon([(a + (b - a) * k / m, v + 0.0028 * (1 if k % 2 else -1)) for k in range(m + 1)], lift, 0.0042, "5f4534", h=0.0012)

    ribbon([(-0.024, -0.060), (0.024, -0.060)], lift, 0.008, "a98a5c", h=0.0006)

    def wax(p, rgb, j, a):
        if j == 1:
            p = p + unit(p - wax.o) * 0.0026 * sin(3 * a + 1)
        return p, rgb

    d = unit(V([0, 0.72, 0.69]))
    wax.o = V([0.0, 0.0425, 0.1625])
    lathe(wax.o, d, [(-0.004, 0.0235, "7c382e"), (0.0065, 0.0225, WAX), (0.0105, 0.0165, "cb7361"), (0.0078, 0.0115, "a65243"), (0.0092, 0, "b55d4c")], 12, 0, deform=wax)
    mesh["p"] = [place(q) for q in mesh["p"]]

    # what the raised back lies on: more rounds of the same cord
    rows = []
    for a in range(40, 321, 20):
        a = radians(a)
        p = place(V([0.150 * sin(a), 0.014, 0.150 * cos(a)]))
        o = unit(V([sin(a), 0, cos(a)]))
        big = 0.014 * min(1.0, p[1] / 0.06) ** 2 * smooth(0.0, -0.5, cos(a))
        p = p - o * 0.022 * smooth(-0.4, 0.1, cos(a))
        side, ink = smooth(0.1, -0.4, cos(a)), int(cos(a) < -0.3)   # in front it is only the coil's shadow
        rows.append([point(V([p[0], p[1] * f, p[2]]) + o * big * b, mix(DEEP, c, side), ink) for f, b, c in [(1.0, -0.3, DEEP), (0.76, 1.0, OAT), (0.50, -0.3, DEEP), (0.24, 1.0, OAT), (0.0, -0.3, DEEP)]])
    for a, b in zip(rows, rows[1:]):
        if mesh["i"][a[0]] != mesh["i"][b[0]]:   # (a strip is inked or it is not)
            dry = a if mesh["i"][a[0]] else b
            new = [point(mesh["p"][i], mesh["c"][i], 0) for i in dry]
            a, b = (new, b) if dry is a else (a, new)
        join(a, b, False)


# ------------------------------------------------------------------ k2: the paper lantern
def lantern():
    begin("keep_lantern")
    CREAM, PALE, FOLD, HOOP, WOOD, PLUM = "f0d9a8", "fbedcb", "d3ad70", "a87a40", "9b7b56", "653f78"
    N = 24
    G = 0.12
    hoops = [(0.074, 0.136), (0.146, 0.1625), (0.216, 0.149)]

    def radius(y):
        """the full round body; the paper sags a little between its hoops"""
        k = (y - 0.155) / 0.150
        return 0.1625 * max(0.0, 1 - abs(k) ** 2.35) ** 0.5

    rows = [(0.024, 0.066, FOLD), (0.044, 0.103, CREAM)]
    for i, (y, _) in enumerate(hoops):
        a, b = y - 0.006, y + 0.006
        rows += [(a, radius(a), FOLD), (a, radius(a), HOOP), (b, radius(b), HOOP), (b, radius(b), FOLD)]
        m = (y + hoops[i + 1][0]) / 2 if i < 2 else 0.252
        rows.append((m, radius(m) + 0.001, CREAM))
    # the top collar is one skin with the paper and slopes: upright, its ink stood out over the paper in two spikes
    rows += [(0.2775, 0.0780, FOLD), (0.2775, 0.0780, "7f6243"), (0.2970, 0.0640, "a5825a"), (0.3100, 0.0500, "b8966c"), (0.3150, 0, WOOD)]

    def pleat(p, rgb, j, a):
        k = cos(12 * a)
        full = rows[j][2] in (CREAM,)
        q = 0.030 if full else 0.0
        o = V([p[0], 0, p[2]])
        p = p - o * q * (0.5 - 0.5 * k)
        if full:
            rgb = mix(mix(rgb, PALE, 0.8), FOLD, 0.50 * (0.5 - 0.5 * k))
        return p, rgb

    lathe(V([0.0, 0.0, 0.0]), Y, rows, N, 1, G, deform=pleat)
    mesh["g"][-3 * N - 1 :] = [0] * (3 * N + 1)   # (the wood does not glow)
    # the collars and the ring
    lathe(V([0.0, 0.0, 0.0]), Y, [(0.0, 0.060, "6f5438"), (0.005, 0.067, WOOD), (0.026, 0.067, "ad8a62")], 13, 1)
    ring = [[0.032 * sin(tau * i / 16), 0.348 + 0.032 * cos(tau * i / 16), 0] for i in range(16)]
    prev = first = None
    foot = len(mesh["p"])
    for p in ring:
        o = unit(V(p) - V([0, 0.348, 0]))
        row = [point(V(p) + 0.0088 * (cos(tau * k / 5) * o + sin(tau * k / 5) * Z), mix("7f6243", "c9a87c", 0.5 + 0.5 * (cos(tau * k / 5) * o[1])), 1) for k in range(5)]
        if prev:
            join(prev, row)
        else:
            first = row
        prev = row
    join(prev, first)
    # no ink inside the ring nor where it stands in the collar: it came out there as a scratch
    mesh["cord"] = len(mesh["p"])
    at = list(mesh["p"])

    def bare(f, nf):
        q = V([at[i] for i in f]).mean(0)
        return min(f) >= foot and (q[1] < 0.333 or q[1] < 0.345 and nf[1] < -0.25 or nf @ (V([0, 0.348, 0]) - q) > 0.004)

    mesh["bare"] = bare

    # an old page of sums: a few big hand-drawn marks that go round with the paper (u: arc along the belly, v: height)
    def lift(u, v, h):
        a = u / 0.16
        r = radius(v)
        k = 0.5 - 0.5 * cos(12 * a)
        near = min(abs(v - y) for y, _ in hoops)
        r *= 1 - 0.030 * k * smooth(0.004, 0.03, near)
        slope = (radius(v + 0.004) - radius(v - 0.004)) / 0.008
        return V([r * sin(a), v, r * cos(a)]) + unit(V([sin(a), -slope, cos(a)])) * (h + 0.0006)

    lantern.lift = lift
    w = 0.0088

    def line(*q, width=w):
        L = [V(q[0], float)]
        for a, b in zip(q, q[1:]):
            m = max(1, int(np.ceil(abs(b[0] - a[0]) / 0.021)))
            L += [V(a) + (V(b) - V(a)) * (i + 1) / m for i in range(m)]
        ribbon(L, lift, width, PLUM)

    def circle(u, v, r):
        ribbon([(u + r * cos(tau * i / 8), v + r * 1.02 * sin(tau * i / 8)) for i in range(8)], lift, w, PLUM, closed=True)

    # upper row: a circle, a plus, three tally strokes, a minus
    circle(-0.092, 0.181, 0.0165)
    line((-0.054, 0.180), (-0.020, 0.183)); line((-0.037, 0.198), (-0.036, 0.165))
    for i in range(3):
        line((0.016 + 0.019 * i, 0.199 - 0.002 * i), (0.012 + 0.019 * i, 0.164))
    line((0.080, 0.181), (0.112, 0.184))
    # lower row: a wrong one, struck out, and a double line under the result
    for i in range(3):
        line((-0.097 + 0.0165 * i, 0.127), (-0.100 + 0.0165 * i, 0.095))
    line((-0.046, 0.110), (-0.018, 0.112)); line((-0.032, 0.126), (-0.031, 0.096))
    circle(0.017, 0.111, 0.0145)
    line((-0.113, 0.097), (0.046, 0.124), width=0.0065)
    line((0.066, 0.118), (0.102, 0.120)); line((0.068, 0.103), (0.104, 0.105))
    # the glued seam: the page's edge, lapped over the next fold
    P0 = -0.160
    seam = [0.046, 0.070, 0.110, 0.146, 0.181, 0.216, 0.250, 0.284]
    prev = None
    for v in seam:
        near = min(abs(v - y) for y, _ in hoops)
        row = [point(lift(P0 + du, v, h), c, 0, G) for du, h, c in [(0.0, 0.0004, PALE), (0.0155, 0.0024, PALE), (0.0200, 0.0004, "8f6a3a")]]
        if prev:
            join(prev, row, False)
        prev = row


# ------------------------------------------------------------------ k3: the picture pebble
def pebble():
    begin("keep_pebble")
    DARK, PLUM, SHEEN, GOLD = "3a2838", "58404f", "9a80a0", "ffbe48"
    A, B, C = 0.170, 0.147, 0.060   # half the width, the height of the face, the thickness
    tilt = radians(66)
    face, upv = V([0, cos(tilt), sin(tilt)]), V([0, sin(tilt), -cos(tilt)])
    mid = V([0, 0.0, 0.0])
    E = 3.2   # fuller than an egg: the face is nearly flat and the rim is round

    def shell(x, y):
        k = (abs(x / A) ** 2 + abs(y / B) ** 2) ** 0.5
        return C * max(0.0, 1 - k**E) ** (1 / 2)

    def out(x, y, z):
        return mid + X * x + upv * y + face * z

    rows = [(-1, k) for k in (0.0, 0.50, 0.80, 0.955)] + [(1, 1.0)] + [(1, k) for k in (0.955, 0.83, 0.62, 0.34, 0.0)]
    n = 30
    pts = []
    for s, k in rows:
        for i in range(n if k else 1):
            a = tau * i / n
            x, y = A * k * sin(a), B * k * cos(a)
            # a skipping stone is never quite an ellipse
            f = 1 + 0.022 * cos(2 * a + 0.7) + 0.014 * cos(3 * a - 0.5)
            pts.append((s, k, out(x * f, y * f, s * shell(x, y))))
    ground = -min(p[1] for *_, p in pts) - 0.006
    mid = Y * ground + Z * 0.0
    prev, q = None, 0
    for s, k in rows:
        row = []
        for i in range(n if k else 1):
            p = pts[q][2] + mid
            q += 1
            x, y = (p - mid) @ X, (p - mid) @ upv
            nz = s * max(0.0, 1 - k**6)
            up = unit(upv * (y / B) * 1.2 + face * nz * 0.9 + X * x / A * 0.6)[1] if k else s * cos(tilt)
            c = mix(DARK, PLUM, smooth(-0.75, 0.15, up))
            c = mix(c, SHEEN, 0.95 * smooth(0.50, 0.98, up))
            row.append(point(p, c, 1))
        if prev:
            join(row, prev)
        prev = row

    def lift(u, v, h):
        # the same slightly uneven outline as the stone's
        a = np.arctan2(u / A, v / B)
        f = 1 + 0.022 * cos(2 * a + 0.7) + 0.014 * cos(3 * a - 0.5)
        x, y = u / f, v / f
        z = shell(x, y)
        e = 1e-3
        g = V([shell(x + e, y) - shell(x - e, y), shell(x, y + e) - shell(x, y - e)]) / (2 * e)
        nn = unit(V([-g[0], -g[1], 1.0]))
        return out(u + nn[0] * h, v + nn[1] * h, z + nn[2] * h)

    G = 0.5
    W = 0.0225
    # from the top down, as the text has it: a tree on the water's edge, the water, an arrow over the water to the tree
    def water(x):
        return -0.028 + 0.0100 * cos((x - TX) / 0.100 * tau)

    TX = -0.038
    stroke([(x, water(x)) for x in np.linspace(-0.128, 0.122, 26)], lift, W * 0.84, GOLD, G)
    stroke([(TX, 0.052), (TX, 0.018), (TX, -0.015)], lift, W * 0.98, GOLD, G)
    # its crown: three round lobes, one shape
    lobes, heart = [(-0.0350, 0.058, 0.0265), (0.0350, 0.058, 0.0265), (0.0, 0.089, 0.0275)], V([0.0, 0.066])
    crown = []
    for a in np.sort(np.r_[np.arange(27) * tau / 27, [radians(k) for k in (38, 142, 270)]]):
        d = V([cos(a), sin(a)])
        far = 0.018
        for x, y, r in lobes:
            q = V([x, y]) - heart
            b = q @ d
            if b * b - q @ q + r * r > 0:
                far = max(far, b + (b * b - q @ q + r * r) ** 0.5)
        crown.append(V([TX, 0]) + heart + d * far)
    patch(crown, lift, GOLD, G, centre=V([TX, 0]) + heart, inset=0.10)
    # the fat arrow: north-north-west, which is up and a little left, to the tree
    d = unit(V([-0.42, 0.91]))
    o = V([-d[1], d[0]])
    tip = V([0.010, -0.049])
    tail, neck = tip - d * 0.079, tip - d * 0.038
    stroke([neck + d * 0.008, (neck + tail) / 2, tail], lift, W * 1.12, GOLD, G)
    head = [(tip, 0.004), (neck + o * 0.040, 0.005), (neck - o * 0.040, 0.005)]
    m = neck + d * 0.012
    ring = []
    for i, (p, r) in enumerate(head):
        a, b = head[i - 1][0], head[(i + 1) % 3][0]
        ring += [p + unit(a - p) * r * 1.9, p + unit(m - p) * r * 0.55, p + unit(b - p) * r * 1.9]
    patch(ring, lift, GOLD, G, centre=m, inset=0.12)


def shellfan(foot, size, toward, roll=0.0, ribs=7):
    """a cockle: its hinge at the foot, ribs fanned upward, domed toward the viewer"""
    f = unit(V(toward, float))
    s = unit(np.cross(Y, f))
    u = np.cross(f, s)
    s, u = s * cos(roll) + u * sin(roll), u * cos(roll) - s * sin(roll)
    hinge = point(foot + f * size * 0.10, "e3b9a0", 1)
    back = point(foot + u * size * 0.5 - f * size * 0.12, "d9bfa6", 1)
    mid, rim = [], []
    n = ribs * 2 + 1
    for i in range(n):
        a = radians(-78 + 156 * i / (n - 1))
        bump = 1.0 if i % 2 else 0.9
        d = sin(a) * s + cos(a) * u
        mid.append(point(foot + d * size * 0.60 * (0.94 + 0.06 * bump) + f * size * (0.30 if i % 2 else 0.24) * cos(a * 0.8), "fff6e4" if i % 2 else "e9cdb2", 1))
        rim.append(point(foot + d * size * bump, "fffaf0" if i % 2 else "e2c2a8", 1))
    join([hinge], mid, False)
    join(mid, rim, False)
    join(rim, [back], False)
    mesh["t"] += [(hinge, mid[0], rim[0]), (hinge, rim[0], back), (hinge, rim[-1], mid[-1]), (hinge, back, rim[-1])]


# ------------------------------------------------------------------ k4: the hook in coral
def hook():
    begin("keep_hook")
    SHADE, BRASS, LIGHT, TEAL = "8a6530", "d2aa52", "f7dd98", "5f9a86"
    PLATE, RIM = "8f6a30", "c19a4c"
    lean = radians(-12)

    def rot(p):
        x, y, z = p
        return V([x * cos(lean) - y * sin(lean), x * sin(lean) + y * cos(lean), z])

    off = V([-0.056, 0.0, 0.0])

    def brass(n):
        return mix(mix(SHADE, BRASS, smooth(-0.75, 0.25, n[1] + 0.35 * n[2])), LIGHT, 0.9 * smooth(0.35, 0.95, n[1] * 0.75 + n[2] * 0.45))

    # the back plate: a broad rounded shield of darker brass, its rim bevelled
    n, mid = 24, V([0, 0.134])
    outline = [V([0.079 * np.sign(sin(a)) * abs(sin(a)) ** 0.8, mid[1] + 0.100 * np.sign(cos(a)) * abs(cos(a)) ** 0.8]) for a in np.arange(n) * tau / n]
    prev = [point(rot([0, mid[1], -0.032]) + off, SHADE, 1)]
    last = None
    for z, inset, c in [(-0.032, 0.003, SHADE), (-0.014, 0.0, PLATE), (-0.005, 0.009, RIM), (-0.005, 0.009, PLATE)]:
        row = []
        for q in outline:
            e = q - unit(q - mid) * inset
            row.append(point(rot([e[0], e[1], z]) + off, mix(c, TEAL, 0.35 * smooth(0.10, 0.05, e[1])), 1))
        if last != z or c == RIM:
            join(row, prev)
        prev, last = row, z
    join([point(rot([0, mid[1], -0.005]) + off, "9a7436", 1)], prev)

    # the crook: up the plate, over, and down to a small curled tip that ends in a ball, all one skin
    R, BALL = 0.064, 0.0185
    line = [[0, 0.045, 0.008], [0, 0.11, 0.012], [0, 0.18, 0.014], [0.0, 0.245, 0.012]]
    for a in range(30, 181, 30):
        a = radians(a)
        line.append([R - R * cos(a), 0.262 + R * sin(a), 0.012])
    line += [[0.1290, 0.243, 0.012], [0.1350, 0.226, 0.012], [0.1480, 0.2175, 0.012], [0.1620, 0.2205, 0.012], [0.1690, 0.2285, 0.012]]
    L = curve(line, 200)
    bend = np.r_[0, np.linalg.norm(L[2:] - 2 * L[1:-1] + L[:-2], axis=1), 0] / np.linalg.norm(L[1] - L[0]) ** 2
    way = np.r_[0, np.cumsum(1 + 0.16 * (bend[1:] + bend[:-1]) / 2)]   # closer steps where it bends
    path = [V([np.interp(w, way, q) for q in L.T]) for w in np.linspace(0, way[-1], 26)]
    rad = [0.0200 - 0.0080 * smooth(0.45, 0.95, j / 25) for j in range(26)]
    t = unit(path[-1] - path[-2])
    heart = path[-1] + t * BALL * 0.95
    for k in (-0.30, 0.10, 0.50, 0.85):
        path.append(heart + t * BALL * k)
        rad.append(BALL * (1 - k * k) ** 0.5)
    path = [rot(p) + off for p in path]
    hook.tip = rot(heart) + off, BALL
    start, inward = len(mesh["p"]), rot([-0.20, 0.98, 0])
    tube(path, lambda j: rad[j], lambda j, d: brass(d), 10, 1, 0.15 / (1 - 0.85**2) ** 0.5, foot=False, hint=Z)
    # no ink in the crease behind the ball: it came out on the brass as a crack
    mesh["cord"] = len(mesh["p"])
    mesh["bare"] = lambda f, nf: start + 210 <= min(f) < start + 270 and nf @ inward > 0.30
    # two domed rivets, one on each side of it and not level: side by side they were a pair of eyes
    for x, y in ((-0.046, 0.196), (0.051, 0.142)):
        lathe(rot([x, y, -0.006]) + off, Z, [(0.0, 0.0175, TEAL), (0.0035, 0.0150, "4d7f70"), (0.0035, 0.0150, "b08840"), (0.0095, 0.0105, BRASS), (0.0135, 0, "e6c374")], 9, 0)

    # the coral it has grown into: fat rounded fingers from one foot
    CORAL, DEEP, TIP = "f57a62", "b8432f", "f3c3ae"

    def finger(L, rad, paint, m):
        tube(L, lambda j: rad[j], paint, m, 1, 0, foot=False, hint=Z)
        t, rr = unit(L[-1] - L[-2]), rad[-1]
        last = [len(mesh["p"]) - m + k for k in range(m)]
        row = [point(V(mesh["p"][i]) * 0.66 + L[-1] * 0.34 + t * rr * 0.60, mix(CORAL, TIP, 0.8), 1) for i in last]
        join(last, row)
        join(row, [point(L[-1] + t * rr * 0.84, "fbe3d6", 1)])

    fingers = [
        # foot x, z, top x, y, z, radius
        (-0.062, 0.030, -0.122, 0.096, 0.046, 0.0260),
        (-0.014, 0.052, -0.030, 0.062, 0.086, 0.0260),
        (0.046, 0.040, 0.062, 0.060, 0.080, 0.0270),
        (0.070, 0.006, 0.120, 0.056, 0.030, 0.0265),
        (-0.082, 0.000, -0.138, 0.050, 0.000, 0.0200),
        (-0.034, -0.045, -0.078, 0.085, -0.070, 0.0260),
    ]
    m, first = 8, len(mesh["p"])
    for fx, fz, tx, ty, tz, r in fingers:
        a, b = V([fx, -0.010, fz]), V([tx, ty, tz])
        bend = (a + b) / 2 + V([tx - fx, 0, tz - fz]) * 0.28 - Y * 0.006
        L = curve([a, bend, b], 3)
        finger(L, [r * k for k in (1.15, 0.98, 0.98, 1.10)], lambda j, d: mix(DEEP, CORAL, smooth(-0.005, 0.050, L[j][1] + 0.01 * d[1])), m)

    # the foot they share
    def knob(p, rgb, j, a):
        k = 1 + 0.10 * cos(3 * a + 0.6) + 0.05 * cos(5 * a)
        return V([p[0] * k * 1.15, p[1], p[2] * k * 0.88]), rgb

    lathe(V([0, 0, 0.0]), Y, [(-0.026, 0.092, DEEP), (0.006, 0.100, DEEP), (0.030, 0.070, "e06450"), (0.040, 0, CORAL)], 14, 1, deform=knob)
    shellfan(V([0.020, 0.002, 0.112]), 0.042, V([0.10, 0.50, 0.9]), -0.25, 4)
    # clear air under the curled tip, as the eye sees it
    coral = V(mesh["p"][first:])
    least = 9
    for el in (0, 15, 30, 48):   # 48: from standing height, 1.2 m off
        for az in (-20, 0, 20):
            e, z = radians(el), radians(az)
            d = V([cos(e) * sin(z), sin(e), cos(e) * cos(z)])
            q = coral - hook.tip[0]
            least = min(least, np.linalg.norm(q - np.outer(q @ d, d), axis=1).min() - BALL)
    print("hook: air between tip and coral", round(least * 100, 1), "cm")
    assert least > 0.03


# ------------------------------------------------------------------ out
def cull(P, T, N, ink):
    """Leave out what nobody can see: a triangle stays when some spot of it, or of its ink, is seen from any side a little
    over the horizon or from higher up. Seen = nearest in a depth picture (1.5 mm a pixel) of points strewn over every triangle."""
    if "--all" in sys.argv:
        return np.ones(len(T), bool)
    a, b, c = P[T].transpose(1, 0, 2)
    nf = np.cross(b - a, c - a)
    nf /= np.linalg.norm(nf, axis=1)[:, None]
    spots, of = [], []
    for i in range(len(T)):
        k = max(3, int(np.ceil(max(np.linalg.norm(b[i] - a[i]), np.linalg.norm(c[i] - a[i]), np.linalg.norm(c[i] - b[i])) / 0.0011)))
        u, v = np.meshgrid(np.arange(k + 1), np.arange(k + 1))
        ok = u + v <= k
        u, v = u[ok, None] / k, v[ok, None] / k
        spots.append(a[i] + u * (b[i] - a[i]) + v * (c[i] - a[i]))
        of.append(np.full(len(u), i))
    spots, of = np.vstack(spots), np.concatenate(of)
    few = np.linspace(0.06, 0.88, 5)
    bary = V([(1 - u - v, u, v) for u in few for v in few if u + v < 0.97])
    seen = np.zeros(len(T), bool)
    look = [(e, z + e) for e in (3, 12, 26, 44, 64, 84) for z in range(0, 360, 24 if e < 60 else 60)]
    for el, az in look:
        e, z = radians(el), radians(az)
        d = V([cos(e) * sin(z), sin(e), cos(e) * cos(z)])
        s = unit(np.cross(Y, d))
        u = np.cross(d, s)

        def cell(q):
            return ((q @ s + 0.4) / 0.0015).astype(int) * 600 + ((q @ u + 0.4) / 0.0015).astype(int)

        depth = np.full(360000, -9.0)
        face = nf[of] @ d > 0
        np.maximum.at(depth, cell(spots[face]), spots[face] @ d)
        for w in bary:
            q = w[0] * a + w[1] * b + w[2] * c
            nq = w[0] * N[T[:, 0]] + w[1] * N[T[:, 1]] + w[2] * N[T[:, 2]]
            hull = q + nq * 0.006
            slope = np.clip(nf @ d, 0.05, 1)
            seen |= (slope > 0.05) & (q @ d > depth[cell(q)] - 0.0008 - 0.0012 / slope)
            seen |= (ink[T[:, 0]] > 0) & (nq @ d < 0.1) & (hull @ d > depth[cell(hull)] - 0.0005)
    return seen


def finish():
    for name, m in parts.items():
        p, t = V(m["p"]), V(m["t"])
        a, b, c = p[t].transpose((1, 0, 2))
        area = np.cross(b - a, c - a)
        size = np.linalg.norm(area, axis=1)
        t, area, size = t[size > 1e-9], area[size > 1e-9], size[size > 1e-9]
        flat = area / size[:, None]
        acc = np.zeros_like(p)
        corner = p[t]
        for j in range(3):   # weighted by the corner's angle: even shading on uneven strips
            u, v = corner[:, (j + 1) % 3] - corner[:, j], corner[:, (j + 2) % 3] - corner[:, j]
            w = np.arccos(np.clip(np.einsum("ij,ij->i", u, v) / np.linalg.norm(u, axis=1) / np.linalg.norm(v, axis=1), -1, 1))
            np.add.at(acc, t[:, j], flat * w[:, None])
        ln = np.linalg.norm(acc, axis=1)
        acc[ln < 1e-9] = Y
        n = V([unit(acc[i]) if v is None else v for i, v in enumerate(m["n"])])
        ink, all_ = V(m["i"]), len(t)
        assert not np.ptp(ink[t], axis=1).any()
        if m["bare"]:   # no ink on these: give them corners of their own (the shading stays one)
            nf = np.cross(p[t][:, 1] - p[t][:, 0], p[t][:, 2] - p[t][:, 0])
            nf /= np.linalg.norm(nf, axis=1)[:, None]
            dry = V([max(f) < m["cord"] and m["bare"](f, q) for f, q in zip(t, nf)])
            v = np.unique(t[dry])
            new = np.arange(len(p))
            new[v] = len(p) + np.arange(len(v))
            t[dry] = new[t[dry]]
            p, n, ink = np.vstack([p, p[v]]), np.vstack([n, n[v]]), np.r_[ink, np.zeros(len(v))]
            m["c"], m["g"] = list(m["c"]) + [m["c"][i] for i in v], list(m["g"]) + [m["g"][i] for i in v]
        keep = cull(p, t, n, ink)
        t = t[keep]
        used = np.unique(t)
        new = np.zeros(len(p), int)
        new[used] = np.arange(len(used))
        p = p[used]
        m.update(t=new[t].tolist(), p=p.tolist(), n=n[used].tolist(), c=np.clip(V(m["c"])[used], 0, 1).tolist(), i=ink[used].tolist(), g=V(m["g"])[used].tolist())
        print(name, len(t), "of", all_, "tris", len(p), "verts", p.min(0).round(3), p.max(0).round(3), flush=True)
    src = Path(__file__).resolve().parent
    root = src.parents[2]
    with TemporaryDirectory(dir=root) as d:
        Path(d, "mesh.json").write_text(json.dumps({k: {a: m[a] for a in "pncgit"} for k, m in parts.items()}))
        subprocess.run(["node", src / "pack.mjs", d], cwd=root, check=True)


if __name__ == "__main__":
    wick()
    lantern()
    pebble()
    hook()
    finish()
