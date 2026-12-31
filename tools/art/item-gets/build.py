"""The finds Pip lifts in both hands. Indexed Y-up surfaces in metres, front +Z, drawn with NumPy alone."""

import json
import subprocess
from math import cos, hypot, pi, sin, tau
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

V = np.array
X, Y, Z = np.eye(3)
BRASS, LIT, CREASE, DEEP = "c9a24a", "f0d27a", "9a7030", "8a6428"
parts = {}


# ---------------------------------------------------------------- the pen
def unit(v):
    v = np.asarray(v, float)
    return v / max(1e-12, np.linalg.norm(v))


def color(c):
    if isinstance(c, str):
        c = V(list(bytes.fromhex(c))) / 255.0
        return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return V(c, float)


def mix(a, b, k):
    return color(a) * (1 - k) + color(b) * k


def begin(name):
    """Start a mesh. Every surface after this goes into it, until the next begin."""
    global faces, group
    faces = parts[name] = []
    group = 0


def surface():
    """A new smoothing group: normals are shared inside one, never across two."""
    global group
    group += 1


def tri(a, b, c, rgb, ink=1, glow=0.0):
    if np.linalg.norm(np.cross(b - a, c - a)) < 1e-10:
        return
    faces.append((a, b, c, color(rgb), ink, glow, group))


def quad(a, b, c, d, rgb, ink=1, glow=0.0):
    # Split along the shorter diagonal, so a curved strip stays round.
    if np.linalg.norm(a - c) <= np.linalg.norm(b - d):
        tri(a, b, c, rgb, ink, glow)
        tri(a, c, d, rgb, ink, glow)
    else:
        tri(a, b, d, rgb, ink, glow)
        tri(b, c, d, rgb, ink, glow)


def skin(rows, paint, ink=1, glow=0.0, loop=False, ring=True, caps=True):
    """Join the courses of points one after the other. paint: a colour, or f(j, k, centre) of the face; ink likewise.
    The game's line pushes every corner a full width along its normal on the screen, so a hollow that faces the player
    folds over and shows as a black slit: such faces take no ink."""
    surface()
    n = len(rows[0])
    for j in range(len(rows) if loop else len(rows) - 1):
        a, b = rows[j], rows[(j + 1) % len(rows)]
        for k in range(n if ring else n - 1):
            m = (k + 1) % n
            rgb = paint(j, k, (a[k] + b[m]) / 2) if callable(paint) else paint
            quad(a[k], a[m], b[m], b[k], rgb, int(ink(j, k, (a[k] + b[m]) / 2)) if callable(ink) else ink, glow)
    if caps and ring and not loop:
        ink = 1 if callable(ink) else ink
        for row, j, flip in ((rows[0], 0, True), (rows[-1], len(rows) - 2, False)):
            mid = np.mean(row, axis=0)
            for k in range(n):
                p, q = row[k], row[(k + 1) % n]
                rgb = paint(j, k, mid) if callable(paint) else paint
                tri(mid, q, p, rgb, ink, glow) if flip else tri(mid, p, q, rgb, ink, glow)


def frames(path, loop=False, up=None):
    """Tangent and two normals at each point of a line; `up` holds the second normal toward one direction."""
    n, out = len(path), []
    for j in range(n):
        t = unit(path[(j + 1) % n if loop else min(n - 1, j + 1)] - path[j - 1 if loop else max(0, j - 1)])
        if up is not None:
            v = unit(up - t * (up @ t))
        elif j == 0:
            v = unit(np.cross(t, X if abs(t[0]) < 0.8 else Y))
        else:
            v = unit(out[-1][2] - t * (out[-1][2] @ t))
        out.append((t, np.cross(v, t), v))
    return out


def sweep(path, section, paint, *, loop=False, up=None, **o):
    """section: K points (a, b) round the line, counter-clockwise, or f(j) giving them: a across it, b along `up`."""
    path = V(path, float)
    rows = []
    for j, (p, (_, u, v)) in enumerate(zip(path, frames(path, loop, up))):
        rows.append([p + u * a + v * b for a, b in (section(j) if callable(section) else section)])
    skin(rows, paint, loop=loop, **o)


def oval(a, b, n, power=1.0, turn=0.0):
    """n points on an oval; power under 1 squares it off."""
    out = []
    for i in range(n):
        t = tau * (i + turn) / n
        c, s = cos(t), sin(t)
        out.append((a * np.sign(c) * abs(c) ** power, b * np.sign(s) * abs(s) ** power))
    return out


def lathe(rows, n, paint, *, at=(0, 0, 0), axis=Y, side=None, **o):
    """rows: (height along axis, radius). A radius of 0 closes the end."""
    axis = unit(axis)
    u = unit(np.cross(axis, side if side is not None else (Z if abs(axis[2]) < 0.8 else X)))
    v = np.cross(axis, u)
    ringed = [[V(at) + axis * h + (u * cos(tau * k / n) - v * sin(tau * k / n)) * max(r, 1e-7) for k in range(n)] for h, r in rows]
    skin([row[::-1] for row in ringed], paint, caps=o.pop("caps", False), **o)


def ball(at, r, paint, n=16, steps=9, axis=Y, **o):
    r = V(r, float) if np.ndim(r) else V([r] * 3)
    rows = []
    for j in range(steps + 1):
        a = pi * j / steps
        rows.append([V(at) + V([sin(a) * sin(tau * k / n), -cos(a), sin(a) * cos(tau * k / n)]) * r for k in range(n)])
    skin(rows, paint, caps=False, **o)


def glint(at, r, way, size, rgb, glow, n=12):
    """One round spot of light on a ball."""
    way = unit(way)
    u = unit(np.cross(Y, way))
    v = np.cross(way, u)
    spot = [V(at) + unit(way * r + (u * cos(tau * k / n) + v * sin(tau * k / n)) * size) * r for k in range(n)]
    surface()
    for k in range(n):
        tri(V(at) + way * r * 1.02, spot[k], spot[(k + 1) % n], rgb, 0, glow)


def ears(poly):
    """Triangles of a simple counter-clockwise polygon."""
    idx, out = list(range(len(poly))), []
    area = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    while len(idx) > 3:
        best = None
        for i in range(len(idx)):
            a, b, c = (poly[idx[i - 1]], poly[idx[i]], poly[idx[(i + 1) % len(idx)]])
            s = area(a, b, c)
            if s <= 1e-12:
                continue
            if any(
                area(a, b, poly[q]) >= 0 and area(b, c, poly[q]) >= 0 and area(c, a, poly[q]) >= 0
                for q in idx
                if q not in (idx[i - 1], idx[i], idx[(i + 1) % len(idx)])
            ):
                continue
            # the fattest ear first: no slivers across a face
            q = s / (hypot(*(b - a)) ** 2 + hypot(*(c - b)) ** 2 + hypot(*(a - c)) ** 2)
            if best is None or q > best[0]:
                best = (q, i)
        if best is None:
            raise ValueError("polygon crosses itself")
        i = best[1]
        out.append((idx[i - 1], idx[i], idx[(i + 1) % len(idx)]))
        del idx[i]
    return out + [tuple(idx)]


def soften(poly, r, n=4):
    """Round the corners of a polygon: one radius for all, or one for each."""
    P, out = [V(p, float) for p in poly], []
    for i, p in enumerate(P):
        q = r[i] if np.ndim(r) else r
        a, b = unit(P[i - 1] - p), unit(P[(i + 1) % len(P)] - p)
        if q <= 0:
            out.append(p)
            continue
        half = np.arccos(np.clip(a @ b, -1, 1)) / 2
        d = min(q / np.tan(half), 0.49 * np.linalg.norm(P[i - 1] - p), 0.49 * np.linalg.norm(P[(i + 1) % len(P)] - p))
        for k in range(n + 1):   # a quadratic curve, near enough to an arc
            t = k / n
            out.append((p + a * d) * (1 - t) ** 2 + p * 2 * t * (1 - t) + (p + b * d) * t * t)
    return V(out)


def inset(poly, d):
    n, out = len(poly), []
    for i in range(n):
        a, b = unit(poly[i] - poly[i - 1]), unit(poly[(i + 1) % n] - poly[i])
        na, nb = V([-a[1], a[0]]), V([-b[1], b[0]])
        m = unit(na + nb)
        out.append(poly[i] + m * d / max(0.5, m @ na))
    return V(out)


def plate(poly, z0, z1, r, face, edge=None, side=None, *, place=lambda x, y, z: V([x, y, z]), steps=2, back=True, crisp=False, bare=False, **o):
    """A flat shape with thickness and rounded edges. face, edge, side: colours of the front, the rounded edge, the wall."""
    edge, side = edge or face, side or edge or face
    loops = [(inset(poly, r * (1 - sin(pi / 2 * k / steps))), z0 + r * (1 - cos(pi / 2 * k / steps))) for k in range(steps + 1)] if back else [(V(poly), z0)]
    front = [(inset(poly, r * (1 - cos(pi / 2 * k / steps))), z1 - r * (1 - sin(pi / 2 * k / steps))) for k in range(steps + 1)]
    lows = len(loops)
    rows = [[place(*p, z) for p in q] for q, z in loops + front]
    skin(rows, lambda j, k, c: (side if j <= lows - 1 else edge), caps=False, **({**o, "ink": lambda j, k, c: j < lows} if bare else o))   # (bare: no ink on the front, where the corners are hollow)
    surface() if crisp else None
    o = {**o, "ink": 1} if callable(o.get("ink")) else o
    for (q, z), flip in ((front[-1], False), (loops[0], True)):
        if flip and not back:
            continue
        for a, b, c in ears(q):
            a, b, c = (place(*q[i], z) for i in (a, b, c))
            tri(a, c, b, side, **o) if flip else tri(a, b, c, face, **({**o, "ink": 0} if bare else o))


def turned(name, m, shift=(0, 0, 0)):
    """Turn a finished mesh by a matrix."""
    parts[name][:] = [tuple(m @ q + V(shift) for q in f[:3]) + f[3:] for f in parts[name]]


def rot(axis, a):
    k = unit(axis)
    K = V([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + sin(a) * K + (1 - cos(a)) * K @ K


def bezier(p, n):
    p = V(p, float)
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 3 * p[0] + 3 * t * (1 - t) ** 2 * p[1] + 3 * t * t * (1 - t) * p[2] + t**3 * p[3]


def spline(points, n):
    """n even steps along a Catmull-Rom line through the points."""
    P = V(points, float)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    fine = []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, 24, endpoint=False):
            a, b, c, d = P[i - 1 : i + 3]
            fine.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    fine = V(fine + [P[-2]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(fine, axis=0), axis=1))]
    return V([np.interp(np.linspace(0, s[-1], n), s, c) for c in fine.T]).T


def ribbon(path, width, place, paint, *, ink=0, glow=0.0, ends=4):
    """A flat band of one width along a 2D line, with round ends, laid by place(x, y)."""
    surface()
    path = V(path, float)
    n = len(path)
    half = width / 2
    L, R = [], []
    for j in range(n):
        t = unit(path[min(n - 1, j + 1)] - path[max(0, j - 1)])
        s = V([-t[1], t[0]]) * half
        L.append(place(*(path[j] + s)))
        R.append(place(*(path[j] - s)))
    for j in range(n - 1):
        quad(R[j], R[j + 1], L[j + 1], L[j], paint, ink, glow)
    for j, q in ((0, -1), (n - 1, 1)):
        t = unit(path[min(n - 1, j + 1)] - path[max(0, j - 1)]) * q
        s = V([-t[1], t[0]])
        arc = [place(*(path[j] + (s * -cos(pi * k / (2 * ends)) + t * sin(pi * k / (2 * ends))) * half)) for k in range(2 * ends + 1)]
        mid = place(*path[j])
        for k in range(2 * ends):
            tri(mid, arc[k], arc[k + 1], paint, ink, glow)


def coil(r, turns, n, inner=0.1, start=pi / 2):
    """The Spiral: clockwise from its middle, seen from the front."""
    out = []
    for i in range(n + 1):
        k = (i / n) ** 0.72   # even steps along the line, not round the middle
        a = start - k * turns * tau
        out.append((cos(a) * r * (inner + (1 - inner) * k), sin(a) * r * (inner + (1 - inner) * k)))
    return V(out)


def leaf(base, tip, face, width, light="a4d873", dark="6fae48", thick=0.011, fold=0.35, n=7):
    """A plump two-tone leaf, folded a little along its midrib."""
    base, tip = V(base, float), V(tip, float)
    d = tip - base
    f = unit(V(face) - unit(d) * (V(face) @ unit(d)))
    w = unit(np.cross(d, f))
    top, low = [], []
    for j in range(n + 1):
        t = j / n
        half = width * (sin(pi * t**0.8) ** 0.8 if 0 < j < n else 0)
        c = base + d * t + f * 0.10 * np.linalg.norm(d) * sin(pi * t)
        lift = fold * half
        bulge = thick * (sin(pi * t) if 0 < j < n else 0)
        top.append([c - w * half + f * lift, c - w * half * 0.5 + f * (lift * 0.5 + bulge * 0.6), c, c + w * half * 0.5 + f * (lift * 0.5 + bulge * 0.6), c + w * half + f * lift])
        low.append([c + w * half + f * lift, c - f * bulge, c - w * half + f * lift])
    skin(top, lambda j, k, c: dark if k > 1 else light, ring=False, glow=0.12, ink=0)   # (folded toward the player: no ink on the hollow side)
    skin(low, dark, ring=False, glow=0.08)


# ---------------------------------------------------------------- the finds
def rim(j, k, n, inner=()):
    return CREASE if k in inner else BRASS


def shaft(x0, x1, r, n=14, glow=0.25):
    lathe([(x0, r), (x1, r)], n, lambda j, k, c: LIT if k in (0, n // 2) else BRASS, axis=X, glow=glow)


def collar(x, r, half, n=16, glow=0.25, bare=True):
    """A plump ring round a shaft along X."""
    rows = [(x + half * a, r * b) for a, b in [(-1, 0.6), (-0.62, 0.98), (0.62, 0.98), (1, 0.6)]]
    lathe(rows, n, lambda j, k, c: LIT if j == 1 else BRASS, axis=X, glow=glow, ink=lambda j, k, c: j > 0 or not bare)   # (bare: its bow side takes none: tipped, it would lie over the bow)


def key():
    """item_key: the small key along X, its bow at -X (box x -0.21 to 0.19, y -0.09 to 0.08)."""
    begin("item_key")
    half = bezier([(-0.060, 0), (-0.054, 0.128), (-0.126, 0.068), (-0.200, 0)], 60)
    line = np.vstack([half, (half * [1, -1])[::-1][1:-1]])
    for _ in range(4):   # the tip and the stem round over
        line = (np.roll(line, 1, 0) + 2 * line + np.roll(line, -1, 0)) / 4
    line[:, 1] += 0.016 * np.clip((-0.115 - line[:, 0]) / 0.085, 0, 1) ** 1.6   # and the leaf's tip bends a little
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([line, line[:1]]), axis=0), axis=1))]
    at = np.linspace(0, s[-1], 36, endpoint=False)
    line = V([np.interp(at, s, np.r_[c, c[0]]) for c in line.T]).T
    path = np.c_[line, np.zeros(len(line))]
    # across: 0 deg is the hole's side
    ring = oval(0.0160, 0.0245, 10, 0.8, 0.5)
    sweep(path, ring, lambda j, k, c: LIT if k in (3, 5) else DEEP if k == 9 else CREASE if k in (0, 8) else BRASS, loop=True, up=Z, ink=lambda j, k, c: k not in (8, 9, 0, 1), glow=0.25)   # (the hole's side takes no ink, or it shuts at six metres)
    # the midrib: half of the way in, no further
    rib = V([(-0.055, 0, 0), (-0.080, 0, 0), (-0.104, 0.001, 0), (-0.114, 0.002, 0)])
    sweep(rib, lambda j: oval(*[(0.0110, 0.017), (0.0085, 0.014), (0.0060, 0.010), (0.002, 0.003)][j], 8), lambda j, k, c: BRASS if k in (1, 2) else CREASE, up=Z, ink=0, glow=0.25)   # no ink of its own: on the stump the line is as wide as the rib, and it would shut the hole
    collar(-0.040, 0.034, 0.011)
    collar(-0.013, 0.031, 0.009, bare=False)
    shaft(-0.01, 0.168, 0.0240)
    ball((0.166, 0, 0), 0.0245, lambda j, k, c: LIT if j == 4 else BRASS, 14, 7, glow=0.25)
    for x, w, y in ((0.043, 0.041, -0.0895), (0.146, 0.034, -0.068)):
        p = soften([(x - w / 2, -0.004), (x - w / 2, y), (x + w / 2, y), (x + w / 2, -0.004)], [0, 0.012, 0.012, 0], 3)
        plate(p, -0.019, 0.019, 0.006, BRASS, LIT, BRASS, glow=0.25, ink=lambda j, k, c: c[1] < -0.012)   # (its foot stands in the shaft)


def rootkey():
    """item_rootkey: a curl of living root round a blue stone, on a short brass shaft; drawn along X, then tipped bow up."""
    begin("item_rootkey")
    ROOT, RIDGE, DARK = "8a5a3c", "b07a4e", "6f452e"
    c = V([-0.184, 0, 0])
    n, turns = 63, 1.5
    path, thick = [], []
    for j in range(n + 1):
        t = 1 - (1 - j / n) ** 0.86
        a = -0.12 + t * turns * tau
        r = 0.170 - 0.119 * t**0.92
        path.append(c + V([cos(a) * r, sin(a) * r, 0.010 * sin(a * 2.0)]))
        thick.append((0.0275 - 0.0135 * t) * (1 + 0.05 * sin(j * 1.6)))
    path = [V([0.024, -0.006, 0]), V([0.002, -0.012, 0])] + path   # the root grows out of the collar
    thick = [0.02, 0.030] + thick
    sweep(path, lambda j: oval(thick[j], thick[j] * 1.12, 9, 0.9, 0.5), lambda j, k, q: RIDGE if k in (1, 2) else DARK if k in (0, 8) else ROOT, up=Z, glow=0.18, ink=lambda j, k, q: k in (2, 3, 4, 5, 6))   # (the coil's inner side takes no ink: the gap would fill)
    # a rootlet leaves the curl
    k = 25
    go = unit(path[k + 1] - path[k - 1])
    out = unit(path[k] - c)
    sweep(spline([path[k], path[k] + go * 0.045 + out * 0.026, path[k] + go * 0.072 + out * 0.060, path[k] + go * 0.056 + out * 0.088, path[k] + go * 0.034 + out * 0.082], 9),
          lambda j: oval(0.0185 * (1 - j / 11), 0.0185 * (1 - j / 11), 7), lambda j, k, q: RIDGE if k in (2, 3) else ROOT, up=Z, glow=0.18)
    collar(0.026, 0.062, 0.020, 20)
    collar(0.064, 0.050, 0.015, 20, bare=False)
    shaft(0.05, 0.304, 0.0315, 16)
    ball((0.304, 0, 0), 0.039, lambda j, k, q: LIT if j == 4 else BRASS, 14, 8, glow=0.25)
    bit = [(0.140, -0.01), (0.140, -0.094), (0.180, -0.094), (0.180, -0.156), (0.246, -0.156), (0.246, -0.094), (0.286, -0.094), (0.286, -0.01)]
    plate(soften(bit, [0, 0.016, 0.006, 0.018, 0.018, 0.006, 0.016, 0], 3), -0.027, 0.027, 0.009, BRASS, LIT, BRASS, bare=True, glow=0.25)
    leaf((0.010, 0.030, 0.030), (0.078, 0.150, 0.046), (0.1, 0, 1), 0.040)
    leaf((-0.002, -0.034, 0.026), (0.070, -0.128, 0.060), (0, 0, 1), 0.031)
    m = rot(Z, -2.35) @ rot(Y, -0.26)   # the tip leans to the player, so that its line stands clear of the thumb
    turned("item_rootkey", m)
    ball(m @ c, (0.050, 0.050, 0.046), lambda j, k, q: "7fc4e6" if j > 5 else "5fb4de" if j > 2 else "4596c6", 16, 9, ink=0, glow=0.55)
    glint(m @ c, 0.0505, V([-0.42, 0.52, 0.80]), 0.0125, "d8f0fa", 0.6)


def chart():
    """item_map: four panels of folded paper, five rooms and the way to the mark."""
    begin("item_map")
    PALE, SHADE, ROOM, RED = "f4e6c6", "d8bd8c", "b88a5a", "c2563f"
    W, H, tilt = 0.118, 0.172, 0.50

    def bend(u):
        k = min(3, max(0, int(u / W + 1e-9)))
        d = u - k * W
        s = 1 if k % 2 == 0 else -1
        z0 = 0 if k % 2 == 0 else W * sin(tilt)
        return (k * W + d) * cos(tilt) - 2 * W * cos(tilt), z0 + s * d * sin(tilt) - W * sin(tilt) / 2

    def lay(u, v, h=0.0):
        x, z = bend(u)
        p = V([x, v + 0.0065 * sin(u * 31 + 0.6) * abs(v) / H, z + h])
        # the upper right corner curls toward the reader
        a, r = unit(V([0.62, 0.79])), 0.029
        d = (V([u - 4 * W, v - H]) @ a) + 0.094
        if d > 0:
            t = min(d / r, 3.6)
            q = V([x, v, z]) - V([a[0] * cos(tilt), a[1], -a[0] * sin(tilt)]) * d
            along = V([a[0] * cos(tilt), a[1], -a[0] * sin(tilt)])
            out = V([sin(tilt), 0, cos(tilt)])
            rr = r - h
            p = q + along * rr * sin(t) + out * (r - rr * cos(t))
        return p

    curls = lambda u, v, past=0: (V([u - 4 * W, (v - 1) * H]) @ unit(V([0.62, 0.79]))) + 0.094 > past   # the rolled corner is hollow
    us = [0, 0.006, 0.5 * W] + [k * W + W * f for k in (1, 2) for f in (0, 0.5)] + [3 * W + W * f for f in (0, 0.2, 0.4, 0.52, 0.64, 0.76, 0.87, 0.95, 1)]
    folds = [us.index(k * W) for k in range(4)]
    vs = [-1, -0.965, -0.5, 0, 0.36, 0.52, 0.64, 0.76, 0.88, 0.965, 1]
    T = 0.004
    edge = lambda i, a, b: abs(a) == 1 or abs(b) == 1 or i in (0, len(us) - 2)
    # beside the last fold, and where the corner starts to roll, the line of the back would come through to the front
    thin = lambda i, a, b: not edge(i, a, b) and (i in (folds[3] - 1, folds[3]) or curls(us[i + 1], b)) and not curls(us[i], a)
    tone = lambda u: PALE if int(u / W) % 2 else SHADE
    for i in range(len(us) - 1):
        surface() if i in folds else None
        mid = (us[i] + us[i + 1]) / 2
        rows = vs if us[i] >= 3 * W - 1e-9 else [-1, -0.965, 0, 0.965, 1]
        for a, b in zip(rows, rows[1:]):
            quad(lay(us[i], a * H, T), lay(us[i + 1], a * H, T), lay(us[i + 1], b * H, T), lay(us[i], b * H, T), tone(mid), int(edge(i, a, b) and not curls(us[i + 1], b, -0.01)), 0.16 if tone(mid) == PALE else 0.08)
    for i in range(len(us) - 1):
        surface() if i in folds else None
        rows = vs if us[i] >= 3 * W - 1e-9 else [-1, -0.965, 0, 0.965, 1]
        for a, b in zip(rows, rows[1:]):
            quad(lay(us[i + 1], a * H, -T), lay(us[i], a * H, -T), lay(us[i], b * H, -T), lay(us[i + 1], b * H, -T), "c39a63" if curls(us[i + 1], b) else "cfae7c", int(not thin(i, a, b)), 0.10)
    surface()
    rim_ = [(u, -H) for u in us] + [(4 * W, v * H) for v in vs[1:]] + [(u, H) for u in us[::-1][1:]] + [(0, 0), (0, -H)]
    # the cut edge swells a little, so the ink has a side to stand on
    def swell(i):
        u, v = rim_[i]
        p, m = lay(u, v), lay(2 * W + (u - 2 * W) * 0.98, v * 0.98)
        return p + unit(p - m) * 0.0035

    for i, (a, b) in enumerate(zip(rim_, rim_[1:])):
        p, q = swell(i), swell(i + 1)
        ink = int(not curls(max(a[0], b[0]), max(a[1], b[1]) / H, 0.055))   # the free corner lies on the sheet
        quad(lay(*a, -T), lay(*b, -T), q, p, "c49a62", ink, 0.12)
        quad(p, q, lay(*b, T), lay(*a, T), "d9b983", ink, 0.12)

    def room(u, v, w, h):
        p = soften([(u - w / 2, v - h / 2), (u + w / 2, v - h / 2), (u + w / 2, v + h / 2), (u - w / 2, v + h / 2)], 0.020, 3)
        plate(p, 0, 0.010, 0.010, ROOM, "94683f", "8f6540", place=lambda a, b, c: lay(a, b, T + c), steps=1, back=False, crisp=True, ink=0, glow=0.10)

    def hall(u0, v0, u1, v1, w=0.024):
        if u0 != u1:
            cuts = [u0] + [k * W for k in range(1, 4) if u0 < k * W < u1] + [u1]
            boxes = [(a, v0 - w / 2, b, v0 + w / 2) for a, b in zip(cuts, cuts[1:])]
        else:
            boxes = [(u0 - w / 2, v0, u0 + w / 2, v1)]
        surface()
        for a, b, c, d in boxes:
            h = T + 0.0075
            p = [lay(a, b, h), lay(c, b, h), lay(c, d, h), lay(a, d, h)]
            quad(*p, ROOM, 0, 0.10)
            q = [lay(a, b, T), lay(c, b, T), lay(c, d, T), lay(a, d, T)]
            for i in (0, 2) if u0 != u1 else (1, 3):
                quad(q[i], q[(i + 1) % 4], p[(i + 1) % 4], p[i], "8f6540", 0, 0.1)

    A, B, C, D, E = (0.058, -0.068), (0.177, 0.066), (0.177, -0.122), (0.295, 0.012), (0.412, 0.0)
    hall(A[0], A[1], B[0], A[1])
    hall(B[0], C[1], B[0], B[1])
    hall(B[0], 0.030, D[0], 0.030)
    hall(D[0], 0.004, E[0], 0.004)
    for (u, v), w, h in ((A, 0.088, 0.088), (B, 0.092, 0.100), (C, 0.080, 0.058), (D, 0.086, 0.118), (E, 0.098, 0.102)):
        room(u, v, w, h)

    def dot(u, v, r, n, h, dome):
        surface()
        mid = lay(u, v, T + h + dome)
        p = [lay(u + r * cos(tau * k / n), v + r * sin(tau * k / n), T + h) for k in range(n)]
        for k in range(n):
            tri(mid, p[k], p[(k + 1) % n], RED, 0, 0.2)

    # one size of dot, on room middles and along the halls, never on a fold or a rim
    for u, v in (A, (0.146, A[1]), (B[0], A[1] + 0.026), (B[0], A[1] + 0.062), B, D):
        dot(u, v, 0.0128, 12, 0.0128, 0.002)
    dot(E[0], E[1], 0.0325, 18, 0.0135, 0.007)
    ribbon(coil(0.037, 2.1, 40, 0.06) + V([0.058, 0.093]), 0.0125, lambda u, v: lay(u, v, T + 0.004), "a86a3c", glow=0.1, ends=3)


def chime():
    """item_chime: a river pebble with the Spiral let in, and a little bell on a brass strap."""
    begin("item_chime")
    PALE, STONE, LILAC = "b9c8dc", "8fa4c4", "7a7ca6"
    a, b, d = 0.215, 0.158, 0.118

    def pebble(lon, lat, h=0.0):
        n = V([cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon)])
        p = n * V([a, b, d])
        x = p[0] / a
        p[1] *= 1 - 0.13 * x
        p[1] += 0.016 * x * x - 0.012 * x
        p[2] *= 1 - 0.05 * x
        return p + unit(n / V([a, b, d])) * h

    def front(x, y, h):
        """The point of the stone's face straight behind (x, y)."""
        lo, la = 0.0, 0.0
        for _ in range(30):
            p = pebble(lo, la)
            la = np.clip(la + (y - p[1]) / b * 0.8, -1.5, 1.5)
            lo = np.clip(lo + (x - p[0]) / a / max(0.2, cos(la)) * 0.8, -1.5, 1.5)
        return pebble(lo, la, h)

    n, lats = 24, np.radians([-90, -74, -60, -47, -34, -21, -8, 5, 17, 28, 40, 52, 64, 76, 90])
    skin([[pebble(tau * k / n, la) for k in range(n)] for la in lats],
         lambda j, k, c: LILAC if j < 3 else PALE if j > 8 else STONE, caps=False, glow=0.10)
    line = coil(0.097, 2.75, 72, 0.05, pi * 0.12) + V([-0.088, -0.024])
    ribbon(line, 0.0272, lambda x, y: front(x, y, 0.0018), "66719f", glow=0.05, ends=3)
    ribbon(line, 0.0146, lambda x, y: front(x, y, 0.0040), "ffd870", glow=0.75, ends=3)
    # the strap comes up the back and over the top, and reaches out to a loop
    x = 0.076
    crown = max(pebble(lo, la)[1] for lo in (0.5, 1.57, 2.6) for la in (1.1, 1.3)) - 0.012
    path = spline([(x, -0.03, -0.098), (x, 0.055, -0.098), (x, crown - 0.022, -0.055), (x, crown + 0.012, 0), (x, crown + 0.040, 0.065), (x, crown + 0.060, 0.135), (x, crown + 0.052, 0.194)], 18)
    wide = lambda j: 0.030 - 0.017 * max(0, (j - 8) / 9) ** 1.4
    sweep(path, lambda j: oval(wide(j), 0.0110, 8, 0.6, 0.5), lambda j, k, c: LIT if k in (1, 2) else BRASS if k in (0, 3) else CREASE, up=Y + Z * 0.02, glow=0.25)
    hook = V([x, crown + 0.034, 0.200])
    torus(hook, 0.0190, 0.0070, Z)
    bell(hook - Y * 0.020, 0.140, 0.079)


def torus(at, r, t, axis, n=14, k=6, glow=0.25):
    u = unit(np.cross(axis, X if abs(axis[0]) < 0.8 else Y))
    v = np.cross(axis, u)
    sweep([V(at) + (u * cos(tau * i / n) + v * sin(tau * i / n)) * r for i in range(n)], oval(t, t, k), lambda j, q, c: LIT if q in (1, 2) else BRASS, loop=True, up=axis, glow=glow, ink=lambda j, q, c: q not in (0, 1, 5))


def bell(top, h, r, n=20):
    """A hand-high brass bell hung by its crown from `top`."""
    P = [(0, 0.02), (0.0, 0.13), (-0.055, 0.17), (-0.09, 0.40), (-0.18, 0.60), (-0.34, 0.68), (-0.52, 0.71), (-0.68, 0.77), (-0.80, 0.87), (-0.90, 1.0), (-0.965, 1.0), (-1.0, 0.93)]
    pigment = {4: LIT, 6: CREASE, 8: LIT, 9: LIT, 10: CREASE}
    lathe([(y * h, q * r) for y, q in P[::-1]], n, lambda j, k, c: pigment.get(len(P) - 2 - j, BRASS), at=top, glow=0.25,
          ink=lambda j, k, c: not (3 < len(P) - 2 - j < 8 and c[2] - top[2] > 0.6 * hypot(c[0] - top[0], c[2] - top[2])))   # (the front of the waist is hollow)
    lathe([(-0.72 * h, 0.001), (-0.74 * h, 0.66 * r), (-1.0 * h, 0.93 * r)][::1], n, "6b4a22", at=top, ink=0, glow=0.1)
    ball(V(top) - Y * h * 1.09, 0.0235, lambda j, k, c: LIT if j > 4 else "a87c36", 12, 8, glow=0.25)


def loops_of_box(w, d, r, marks=(), n=3):
    """A rounded rectangle seen from above, with extra points at the marks along each wall."""
    out = []
    for cx, cz, a0, wall, sign in ((1, 1, 0, "x", 1), (-1, 1, pi / 2, "z", 1), (-1, -1, pi, "x", -1), (1, -1, 3 * pi / 2, "z", -1)):
        for k in range(n + 1):
            a = a0 + pi / 2 * k / n
            out.append((cx * (w / 2 - r) + r * cos(a), cz * (d / 2 - r) + r * sin(a)))
        for m in marks:
            m = m * sign
            out.append((m, cz * d / 2) if wall == "x" else (cx * w / 2, m))
    return out


def gift():
    """gift_box: plump, a lid over its edge, a raised ribbon and a full bow."""
    begin("gift_box")
    CREAM, SIDE, STRIPE = "efcf98", "d9b47a", "dcae74"
    GREEN, SHINE, DARK = "7cc35a", "a9e07f", "4d8f3d"
    w, y0, y1 = 0.318, -0.195, 0.062
    marks = (0.114, 0.062, -0.062, -0.114)
    grow = lambda q, y, w, r, marks: [V([px, y, pz]) for px, pz in loops_of_box(w - 2 * q, w - 2 * q, max(0.006, r - q), marks)]
    rows = [grow(q, y, w, 0.040, marks) for q, y in ((0.030, y0), (0.010, y0 + 0.007), (0, y0 + 0.028), (0, y1))]

    def paper(j, k, c):
        side = abs(c[0]) > abs(c[2])
        if 0.061 < min(abs(c[0]), abs(c[2])) < 0.115:
            return mix(STRIPE, "cfa267", 0.5 if side else 0)
        return mix(CREAM, SIDE, 0.55 if side else 0) if j else SIDE

    skin([q[::-1] for q in rows], paper, caps=False, glow=0.26)
    lip = [grow(-0.0012, y, w, 0.040, ()) for y in (y1 - 0.034, y1)]   # the lid's soft shade on the box
    skin([q[::-1] for q in lip], "bd8d55", caps=False, ink=0, glow=0.08)
    floor = rows[0]
    for k in range(len(floor)):
        tri(V([0, y0, 0]), floor[k], floor[(k + 1) % len(floor)], SIDE, 1, 0.1)
    lw, l0, l1 = 0.360, 0.046, 0.128
    lid = [grow(q, y, lw, 0.046, ()) for q, y in ((0.012, l0), (0, l0 + 0.010), (0, l1 - 0.026), (0.008, l1 - 0.009), (0.026, l1))]
    skin([q[::-1] for q in lid], lambda j, k, c: SIDE if j == 0 else "f5dba8" if j == 3 else mix(CREAM, SIDE, 0.5 if abs(c[0]) > abs(c[2]) and j < 3 else 0), glow=0.26, ink=lambda j, k, c: j > 0 or c[2] < 0.12)   # (under the front lip a painted shade does the line's work)

    for k in range(16):
        tri(V([0, l1, 0]), lid[-1][(k + 1) % 16], lid[-1][k], "f5dba8", 1, 0.26)

    band = [(0.036, -0.004), (0.031, 0.0085), (-0.031, 0.0085), (-0.036, -0.004)][::-1]
    green = lambda j, k, c: GREEN if k == 1 else SHINE
    for turn in range(4):
        m = rot(Y, turn * pi / 2)
        path = [m @ V(p) for p in ((0, y0 + 0.005, w / 2 - 0.004), (0, y0 + 0.03, w / 2), (0, y1, w / 2))]
        skin([[p + (m @ X) * a + (m @ Z) * b for a, b in band] for p in path], green, ring=False, ink=0, glow=0.14)
        path = [m @ V(p) for p in ((0, l0 + 0.002, lw / 2 - 0.001), (0, l1 - 0.026, lw / 2), (0, l1 - 0.008, lw / 2 - 0.008), (0, l1, lw / 2 - 0.026), (0, l1, 0))]
        normals = [Z, Z, unit(V([0, 1, 1])), Y, Y]
        rows = []
        for p, q in zip(path, normals):
            rows.append([p + (m @ X) * a + (m @ q) * b for a, b in band])
        skin(rows, green, ring=False, ink=0, glow=0.14)

    # the bow: two fat loops with their dark insides, two notched tails, a knot over all
    top = l1 + 0.030
    for s in (-1, 1):
        ring = spline([(0.012, 0.004), (0.060, 0.052), (0.118, 0.082), (0.160, 0.060), (0.158, 0.014), (0.108, -0.010), (0.050, -0.010), (0.012, -0.004)], 22)
        path = [V([s * px, top + py, 0.004]) for px, py in ring]
        inner = (1, 2, 3) if s > 0 else (0, 5, 4)
        lit = 0 if s > 0 else 1
        paint = lambda j, k, c: SHINE if k == lit else DARK if k == inner[1] else GREEN
        sweep(path, oval(0.0135, 0.036, 6, 0.75, 0.5), paint, up=Z, glow=0.14, ink=lambda j, k, c: k not in inner and not (abs(c[0]) < 0.062 and c[1] < top + 0.002))   # (nor under the knot)
        surface()
        mid = V([s * 0.100, top + 0.036, -0.012])
        for p, q in zip(path, path[1:] + path[:1]):
            p, q = p * [1, 1, 0] + Z * -0.012, q * [1, 1, 0] + Z * -0.012
            (tri(mid, q, p, DARK, 0, 0.08) if s > 0 else tri(mid, p, q, DARK, 0, 0.08))
        line = spline([(0.000, top - 0.006, 0.020), (0.024, top - 0.010, 0.080), (0.048, l1 + 0.016, 0.150), (0.072, l1 - 0.018, 0.200), (0.094, l0 - 0.026, 0.204), (0.112, l0 - 0.072, 0.212)], 8)
        rows = []
        for j, p in enumerate(line):
            p = p * [s, 1, 1]
            t = unit((line[min(7, j + 1)] - line[max(0, j - 1)]) * [s, 1, 1])
            out = unit(V([0, 0.45, 1]))
            out = unit(out - t * (out @ t))
            side = np.cross(t, out)
            half = 0.020 + 0.010 * j / 7
            dip = t * (0.026 if j == 7 else 0)
            rows.append([p - side * half + dip - out * 0.004, p - out * 0.004, p + side * half + dip - out * 0.004, p + side * half + dip + out * 0.005, p + out * 0.006, p - side * half + dip + out * 0.005])
        skin([r[::-1] for r in rows], lambda j, k, c: DARK if k in (3, 4) else GREEN if k in (0, 1) else SHINE, glow=0.14, ink=lambda j, k, c: j > 1)
    ball((0, top + 0.004, 0.014), (0.034, 0.036, 0.042), lambda j, k, c: SHINE if j == 3 else GREEN, 10, 6, glow=0.14, ink=lambda j, k, c: j > 1)


def trim():
    """trim and trim_cream: a fat roll of ribbon, its end seen, its tail waving out to the right. White: the game tints the cloth."""
    turns, r0, r1, H = 3.15, 0.030, 0.132, 0.082
    end = 0.55 * pi   # where the tail leaves the roll (angle from +X toward +Z)
    pts = []
    n = 74
    for j in range(n + 1):
        t = (j / n) ** 0.72
        a = end + (1 - t) * turns * tau
        r = r0 + (r1 - r0) * t
        pts.append((cos(a) * r, sin(a) * r))
    last = V(pts[-1])
    way = unit(V([sin(end), -cos(end)]))
    tail = spline([last, last + way * 0.060 + V([0, 0.006]), (0.150, 0.150), (0.205, 0.108), (0.250, 0.110), (0.292, 0.134), (0.318, 0.156)], 20)
    line = V(pts + [tuple(p) for p in tail[1:]])
    m = len(line)
    lean = rot(Z, -0.06) @ rot(X, 0.62)

    def frame(j):
        t = unit(line[min(m - 1, j + 1)] - line[max(0, j - 1)])
        return V([-t[1], t[0]])   # outward

    half = 0.0118

    def at(j, y, off):
        p = line[j] + frame(j) * off
        # the tail sinks and turns its face up a little on the way
        k = max(0, j - n) / (m - 1 - n)
        return V([p[0], y + 0.165 * k**1.4 - 0.02 * sin(pi * k), p[1] - 0.12 * y * k])

    notch = lambda j, y: 0.040 * (1 - abs(y) / H) if j == m - 1 else 0
    first = n - 27   # the last turn shows its face; before it only the edge is seen
    band = 0.024

    def strip(y0, y1, o0, o1, a, b, rgb, glow, inked=0):
        """One face of the band from step a to step b."""
        for j in range(a, b):
            q = [at(j, y0, o0), at(j + 1, y0, o0), at(j + 1, y1, o1), at(j, y1, o1)]
            for i, y in ((1, y0), (2, y1)):
                if j + 1 == m - 1:
                    q[i] = q[i] - (at(m - 1, y, 0) - at(m - 2, y, 0)) / np.linalg.norm(at(m - 1, y, 0) - at(m - 2, y, 0)) * notch(m - 1, y)
            quad(*q, rgb(j) if callable(rgb) else rgb, int(j >= max(first, inked)), glow)

    begin("trim")
    white, fold, gap = (1, 1, 1), color("e2dbe9"), color("7d7290")
    shade = lambda j: fold if j > n and (tail[min(19, j - n)][1] < 0.118) else white
    surface()
    strip(0, H - band, half, half, first, m - 1, shade, 0.2)
    strip(-(H - band), 0, half, half, first, m - 1, shade, 0.2)
    surface()   # the back of the tail
    strip(H - band, 0, -half, -half, n - 2, m - 1, fold, 0.12)
    strip(0, -(H - band), -half, -half, n - 2, m - 1, fold, 0.12)
    surface()
    disc = [V([cos(tau * k / 28) * (r1 - 0.004), H - 0.013, -sin(tau * k / 28) * (r1 - 0.004)]) for k in range(28)]
    low = [V([p[0], -H + 0.004, p[2]]) for p in disc]
    for k in range(28):
        tri(V([0, H - 0.013, 0]), disc[k], disc[(k + 1) % 28], gap, 0, 0.06)
        tri(V([0, -H + 0.004, 0]), low[(k + 1) % 28], low[k], fold, 0, 0.06)
    # a darker cloth rim behind each diamond, so that a pale colour shows them too
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]

    def diamonds(w, h, lift, rgb):
        def face(d, y):
            j = int(np.clip(np.searchsorted(s, d) - 1, 0, m - 2))
            k = (d - s[j]) / (s[j + 1] - s[j])
            return at(j, y, half + lift) * (1 - k) + at(j + 1, y, half + lift) * k

        for d in (s[n] - 0.158, s[n] - 0.052, s[n] + 0.054, s[n] + 0.156):
            surface()
            cols = np.linspace(-1, 1, 9)
            for a, b in zip(cols, cols[1:]):
                ha, hb = h * (1 - abs(a)), h * (1 - abs(b))
                quad(face(d + a * w, -ha), face(d + b * w, -hb), face(d + b * w, hb), face(d + a * w, ha), rgb, 0, 0.2)

    diamonds(0.0500, 0.0580, 0.0028, color("b59a9a"))
    turned("trim", lean)

    begin("trim_cream")
    CREAM, SOFT, EDGE = "fbeccb", "ecd3a2", "fff1d6"
    surface()
    strip(H - band, H - 0.006, half, half, first, m - 1, CREAM, 0.2)
    strip(H - 0.006, H, half, half * 0.5, 0, m - 1, EDGE, 0.2)
    strip(H, H, half * 0.5, -half * 0.5, 0, m - 1, EDGE, 0.2, n + 3)   # (the roll's top is flat to the eye: no ink inside it)
    strip(H, H - 0.006, -half * 0.5, -half, 0, m - 1, SOFT, 0.2, n + 3)
    strip(H - 0.006, H - band, -half, -half, n - 2, m - 1, SOFT, 0.15)
    surface()
    strip(-H + 0.003, -(H - band), half, half, first, m - 1, CREAM, 0.2)
    strip(-H, -H + 0.003, -half, half, first, m - 1, SOFT, 0.2)
    strip(-(H - band), -H, -half, -half, n - 2, m - 1, SOFT, 0.15)
    surface()   # the notched end
    for a, b in ((-H, 0), (0, H)):
        cut = lambda y, o: at(m - 1, y, o) - unit(at(m - 1, y, 0) - at(m - 2, y, 0)) * notch(m - 1, y)
        quad(cut(a, half), cut(a, -half), cut(b, -half), cut(b, half), SOFT, 1, 0.2)
    diamonds(0.0415, 0.0490, 0.0046, CREAM)   # large, along the face
    turned("trim_cream", lean)


def sticker():
    """sticker_edge: the white paper round the coloured disc; sticker_spiral: the Spiral, on both faces."""
    begin("sticker_edge")
    n, at = 96, V([0, 0.1, 0])
    lobe, mid = 0.062, 0.199   # twelve round scallops, each an arc of one circle

    def r(a, d):
        b = (a + tau / 24) % (tau / 12) - tau / 24
        return mid * cos(b) + (lobe**2 - (mid * sin(b)) ** 2) ** 0.5 - d

    rows = []
    for z, d in ((-0.0112, None), (-0.0140, 0.008), (0.0, 0.0), (0.0140, 0.008), (0.0112, None)):
        rows.append([at + V([cos(tau * k / n) * (0.2 if d is None else r(tau * k / n, d)), sin(tau * k / n) * (0.2 if d is None else r(tau * k / n, d)), z]) for k in range(n)])
    skin(rows, lambda j, k, c: "fff8ec" if j in (0, 3) else "e6dcd2", caps=False, glow=0.3)
    begin("sticker_spiral")
    def at_turn(q):   # js/spiral.js spiralPoints: two and a half turns, then out to the full radius
        a = pi / 2 + q * 2.5 * tau
        r = 0.13 * (0.08 + 0.8 * q + 0.05 * np.clip((q - 0.90) / 0.115, 0, 1) ** 2)
        return cos(a) * r, -sin(a) * r

    line = [at_turn(1.015 * (j / 96) ** 0.72) for j in range(97)]
    for s in (1, -1):
        ribbon(line, 0.030, lambda x, y: V([x * s, y + 0.1, s * 0.0170]), "ffd98a", glow=0.6, ends=4)


# ---------------------------------------------------------------- normals, shade, packing
def occlusion(P, N, T, reach, rays=40):
    """How much of the near half-space over each point is shut off, 0 to 1."""
    rng = np.random.default_rng(3)
    d = rng.normal(size=(rays, 3))
    d /= np.linalg.norm(d, axis=1)[:, None]
    a, e1, e2 = T[:, 0], T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
    out = np.zeros(len(P))
    for i, (p, n) in enumerate(zip(P, N)):
        w = d @ n
        dirs = np.where(w[:, None] < 0, -d, d)
        w = abs(w)
        o = p + n * reach * 0.02
        near = np.linalg.norm(a - o, axis=1) < reach * 2 + np.linalg.norm(e1, axis=1) + np.linalg.norm(e2, axis=1)
        A, E1, E2 = a[near], e1[near], e2[near]
        h = np.cross(dirs[:, None], E2[None])
        det = (h * E1).sum(-1)
        with np.errstate(divide="ignore", invalid="ignore"):
            f = 1 / det
            s = o - A
            u = f * (s * h).sum(-1)
            q = np.cross(s, E1)
            v = f * (dirs @ q.T)
            t = f * (E2 * q).sum(-1)
        hit = (abs(det) > 1e-14) & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 0) & (t < reach)
        close = np.where(hit, 1 - t / reach, 0).max(1, initial=0)
        out[i] = (close * w).sum() / w.sum()
    return out


def finish():
    src = Path(__file__).resolve().parent
    root = src.parents[2]
    packed, total = {}, 0
    whole = {"trim": ("trim", "trim_cream"), "trim_cream": ("trim", "trim_cream")}
    warm = {"item_chime": "6f6a9a", "trim": "8d84a0", "item_map": "c79a62"}
    for name, F in parts.items():
        P = V([q for f in F for q in f[:3]])
        C, I, G, S = (np.repeat(V([f[i] for f in F]), 3, 0) for i in (3, 4, 5, 6))
        T = P.reshape(-1, 3, 3)
        n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
        flat = n / np.linalg.norm(n, axis=1)[:, None]
        corner = []
        for i in range(3):
            a, b = T[:, (i + 1) % 3] - T[:, i], T[:, (i + 2) % 3] - T[:, i]
            corner.append(np.arccos(np.clip((a * b).sum(1) / np.linalg.norm(a, axis=1) / np.linalg.norm(b, axis=1), -1, 1)))
        weight = V(corner).T.reshape(-1)
        fn = np.repeat(flat, 3, 0)
        spot = np.unique(np.c_[np.round(P / 2e-5), S], axis=0, return_inverse=True)[1].reshape(-1)
        N = np.zeros_like(P)
        order = np.argsort(spot)
        for idx in np.split(order, np.flatnonzero(np.diff(spot[order])) + 1):
            near = fn[idx] @ fn[idx].T > 0.42   # about 65 degrees: past it an edge stays an edge
            N[idx] = near @ (fn[idx] * weight[idx][:, None])
        N /= np.linalg.norm(N, axis=1)[:, None]
        # Soft shade where two pieces meet, warm in the brass and lilac in the stone. What glows takes none.
        around = V([q for o in whole.get(name, (name,)) for f in parts[o] if f[4] for q in f[:3]]).reshape(-1, 3, 3)
        size = np.ptp(P[:, :2], axis=0).max()
        uniq, back = np.unique(np.c_[np.round(P, 5), np.round(N, 3)], axis=0, return_inverse=True)
        ao = np.zeros(len(P)) if not around.size else occlusion(uniq[:, :3], uniq[:, 3:], around, size * 0.10)[back.reshape(-1)]
        k = np.clip(ao * 0.75, 0, 0.5) * (G < 0.5)
        C = C * (1 - k[:, None]) + C * color(warm.get(name, "8a5a3a")) * k[:, None]
        table, index = np.unique(np.round(np.c_[P, N, C, G, I], 6), axis=0, return_inverse=True)
        packed[name] = {"p": table[:, :3].tolist(), "n": table[:, 3:6].tolist(), "c": table[:, 6:9].tolist(),
                        "g": table[:, 9].tolist(), "i": table[:, 10].tolist(), "t": index.reshape(-1, 3).tolist()}
        total += len(F)
        print(f"{name:15s}{len(F):6d} tris {len(table):6d} verts", P.min(0).round(3), P.max(0).round(3), flush=True)
    print("total", total)
    with TemporaryDirectory(dir=root) as d:
        Path(d, "mesh.json").write_text(json.dumps(packed))
        subprocess.run(["node", src / "pack.mjs", d], cwd=root, check=True)


if __name__ == "__main__":
    for draw in (key, rootkey, chart, chime, gift, trim, sticker):
        draw()
    finish()
