"""Build Coco Clonk, his coconut and the Sizzle Beetle in metres, Y up, facing +Z."""

import json
import subprocess
import sys
import tempfile
from math import cos, exp, pi, sin, sqrt, tau
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent
V = np.asarray
KEYS = ("POSITION", "NORMAL", "COLOR_0", "_INK", "_GLOW", "indices")
parts = {}


# ------------------------------------------------------------------ mesh helpers
def unit(a):
    a = V(a, float)
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)


def rgb(c):
    return V(list(bytes.fromhex(c)), float) if isinstance(c, str) else V(c, float)


def mix(a, b, f):
    return rgb(a) + (rgb(b) - rgb(a)) * max(0.0, min(1.0, f))


def part(name):
    global mesh
    parts[name] = mesh = {k: [] for k in KEYS}


def mirror(name):
    old = mesh
    part(name)
    mesh.update(old)
    for k in ("POSITION", "NORMAL"):
        mesh[k] = (V(old[k]) * [-1, 1, 1]).tolist()
    mesh["indices"] = V(old["indices"])[:, ::-1].tolist()


def surface(p, tri, color, ink=1, glow=0, zones=None):
    """Add one surface with smooth normals. `zones` gives each triangle a zone: colour borders between two zones are
    crisp (their vertices are doubled, the normal is shared). color(zone, point, normal) or one colour; `ink` and
    `glow` may depend on the zone too. Returns the triangles for paint to be projected on to."""
    p, tri = V(p, float), V(tri, int)
    a, b, c = p[tri].transpose(1, 0, 2)
    cross = np.cross(b - a, c - a)
    keep = np.linalg.norm(cross, axis=1) > 1e-10
    tri, cross = tri[keep], cross[keep]
    zones = V(zones)[keep] if zones is not None else np.zeros(len(tri), int)
    n = np.zeros_like(p)
    for col in tri.T:
        np.add.at(n, col, unit(cross))
    # where a ring closes on itself both ends share one normal
    _, same = np.unique(np.round(p, 6), axis=0, return_inverse=True)
    both = np.zeros((same.max() + 1, 3))
    np.add.at(both, same.ravel(), n)
    n = unit(both[same.ravel()])
    seen, order, faces = {}, [], []
    for f, z in zip(tri, zones):
        z = int(z)
        face = []
        for j in f:
            key = (int(j), z)
            if key not in seen:
                seen[key] = len(order)
                order.append(key)
            face.append(seen[key])
        faces.append(face)
    base = len(mesh["POSITION"])
    pick = lambda v, z: v(z) if callable(v) else v
    for j, z in order:
        srgb = rgb(color(z, p[j], n[j]) if callable(color) else color) / 255
        lin = np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)
        mesh["POSITION"].append(p[j].tolist())
        mesh["NORMAL"].append(n[j].tolist())
        mesh["COLOR_0"].append(np.clip(lin, 0, 1).tolist())
        mesh["_INK"].append(int(pick(ink, z)))
        mesh["_GLOW"].append(float(pick(glow, z)))
    mesh["indices"].extend((V(faces) + base).tolist())
    return p[tri]


def loft(rows, color, ink=1, glow=0, zone=None, closed=True):
    """Skin rings one after the other. Two rings may differ in their number of points; one point is a tip.
    zone(row, col) → the zone of the quads between that row and the next."""
    p, tri, zones, prev = [], [], [], None
    for i, row in enumerate(rows):
        cur = list(range(len(p), len(p) + len(row)))
        p.extend(row)
        if prev:
            m = max(len(prev), len(cur))
            for j in range(m if closed or m == 1 else m - 1):
                # nearest neighbour on the thinner ring
                near = lambda r, k: r[(k * len(r) // m) % len(r)] if closed else r[min(k * len(r) // m, len(r) - 1)]
                a, b, d, e = near(prev, j), near(prev, j + 1), near(cur, j), near(cur, j + 1)
                z = zone(i - 1, j) if zone else 0
                for f in ((a, b, d), (b, e, d)):
                    if len(set(f)) == 3:
                        tri.append(f)
                        zones.append(z)
        prev = cur
    return surface(p, tri, color, ink, glow, zones)


def spin(n, fn, start=0.0):
    return [fn(start + tau * j / n) for j in range(n)]


def egg(center, radii, n, h, color, ink=1, glow=0, turn=None):
    """An ellipsoid, its poles on Y. turn: a rotation matrix."""
    turn = np.eye(3) if turn is None else turn
    rows = []
    for i in range(h + 1):
        a = pi * (i / h - 0.5)
        ring = lambda t, a=a: V(center) + turn @ (V(radii) * [sin(t) * cos(a), sin(a), cos(t) * cos(a)])
        rows.append(spin(n if 0 < i < h else 1, ring))
    return loft(rows, color, ink, glow)


def rot(x=0, y=0, z=0):
    cx, sx, cy, sy, cz, sz = cos(x), sin(x), cos(y), sin(y), cos(z), sin(z)
    return (
        V([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
        @ V([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
        @ V([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    )


def curve(knots, count):
    """A Catmull-Rom spline through knots (rows of any width), `count` points, evenly spread over the knots."""
    k = V(knots, float)
    out = []
    for q in np.linspace(0, len(k) - 1, count):
        i = min(int(q), len(k) - 2)
        t = q - i
        a, b, c, d = (k[np.clip(i + j, 0, len(k) - 1)] for j in (-1, 0, 1, 2))
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return V(out)


def limb(path, n, color, ink=1, glow=0, ref=(0, 0, 1), flat=1, zone=None, start=None, deep=1.0, caps=(0.62, 0.62)):
    """A tube along path [(x, y, z, r)] with round ends. flat: its width across `ref` over the one along it.
    `start` = radius of a ball joint round the first point, `deep` = how far it reaches back over that radius."""
    path = V(path, float)
    c, r = path[:, :3], path[:, 3]
    t = unit(np.gradient(c, axis=0))
    rows = []
    frame = []
    for i in range(len(path)):
        u = unit(np.cross(t[i], ref))
        frame.append((u, np.cross(t[i], u)))
    flat = [flat] * len(path) if not hasattr(flat, "__len__") else flat
    ring = lambda i, at, k: spin(n, lambda a: at + r[i] * k * (cos(a) * flat[i] * frame[i][0] + sin(a) * frame[i][1]))
    if start:
        for a in (-1, -0.62, -0.28):
            at = c[0] + t[0] * start * deep * sin(a * pi / 2)
            rows.append([at] if a == -1 else spin(n, lambda q, at=at, a=a: at + start * cos(a * pi / 2) * (cos(q) * frame[0][0] + sin(q) * frame[0][1])))
    else:
        rows += [[c[0] - t[0] * r[0] * caps[0]], ring(0, c[0] - t[0] * r[0] * caps[0] * 0.72, 0.66)]
    rows += [ring(i, c[i], 1) for i in range(len(path))]
    rows += [ring(-1, c[-1] + t[-1] * r[-1] * caps[1] * 0.72, 0.66), [c[-1] + t[-1] * r[-1] * caps[1]]]
    return loft(rows, color, ink, glow, zone)


class Frame:
    """A place to paint from: looks along its own +z at the triangles `on`. point(x, y, lift) lies on them."""

    def __init__(self, on, origin=(0, 0, 0), yaw=0, pitch=0):
        self.o, self.m = V(origin, float), rot(-pitch, yaw)
        self.t = (V(on) - self.o) @ self.m

    def z(self, x, y):
        a, b, c = self.t.transpose(1, 0, 2)
        u, v = b - a, c - a
        det = u[:, 0] * v[:, 1] - v[:, 0] * u[:, 1]
        ok = det > 1e-12  # (only what faces the painter)
        det = np.where(ok, det, 1)
        dx, dy = x - a[:, 0], y - a[:, 1]
        r = (dx * v[:, 1] - dy * v[:, 0]) / det
        s = (dy * u[:, 0] - dx * u[:, 1]) / det
        ok &= (r > -1e-6) & (s > -1e-6) & (r + s < 1 + 1e-6)
        assert ok.any(), ("no surface under", x, y)
        return (a[:, 2] + r * u[:, 2] + s * v[:, 2])[ok].max()

    def point(self, x, y, lift=0):
        return self.o + self.m @ V([x, y, self.z(x, y) + lift])


def patch(on, cx, cy, edge, rings, n, color, glow=0, start=0.0, bump=None, zone=None):
    """Paint with a body: rings [(share of the way out, lift)] round (cx, cy), out to edge(angle) (or radii (w, h))."""
    if not callable(edge):
        w, h = edge
        edge = lambda a: 1 / sqrt((cos(a) / w) ** 2 + (sin(a) / h) ** 2)
        way = lambda a: (w * cos(a), h * sin(a))
    else:
        way = lambda a: (edge(a) * cos(a), edge(a) * sin(a))

    def at(k, lift):
        def f(a):
            x, y = way(a)
            x, y = cx + x * k, cy + y * k
            return on.point(x, y, lift + (bump(x, y) if bump else 0))

        return f

    rows = [spin(n, at(k, lift), start) if k else [at(0, lift)(0)] for k, lift in rings]
    return loft(rows, color, 0, glow, zone)


def stroke(on, path, n, color, lift=0.002, glow=0):
    """A brush stroke [(x, y, r)] on a surface."""
    pts = [(*on.point(x, y, lift), r) for x, y, r in path]
    return limb(pts, n, color, 0, glow, ref=on.m[:, 2], caps=(0.9, 0.9))


def smin(values, k):
    """Smooth minimum."""
    v = V(values, float)
    m = v.min()
    return m - k * np.log(np.exp(-(v - m) / k).sum())


def outer(j, n):
    """1 on the outer side of a ring's section: only that side carries ink, or its line would show inside the ring."""
    return int(cos(tau * ((j - 0.5) % n) / n) > -0.35)


# ------------------------------------------------------------------ Coco Clonk
FUR, FUR_HI, FUR_LO = "b9824f", "cf9661", "9c6a41"
CREAM, CREAM_LO = "f3d7b0", "dfb988"
HUSK, HUSK_HI = "644228", "7a5230"
RIM = "f6ead6"
LEAF, LEAF_HI, LEAF_LO = "3fa79a", "6cc4b4", "2c8378"


def fur(p, n, dark=0.0):
    up = n[1] * 0.5 + 0.5
    c = mix(FUR_LO, FUR, up * 2.1) if up < 0.48 else mix(FUR, FUR_HI, (up - 0.48) * 2.0)
    return mix(c, "85552f", dark)


def figure(y):
    """Half width, half depth and forward shift of head and body at height y: two balls joined by a narrow neck."""
    ball = lambda c, h: sqrt(max(0.0, 1 - ((y - c) / h) ** 2))
    head, body = ball(0.428, 0.163), ball(0.160, 0.152)
    k = 0.022
    soft = lambda a, b: k * np.log(np.exp(a / k) + np.exp(b / k)) - k * np.log(1 + np.exp(-abs(a - b) / k)) * 0.35
    w = soft(0.200 * head, 0.152 * body)
    d = soft(0.182 * head, 0.143 * body)
    return w, d, 0.012 * body * (1 if y < 0.3 else 0)


def coco():
    part("coco_body")
    # head and body in one skin
    ys = [0.018, 0.045, 0.085, 0.13, 0.175, 0.215, 0.246, 0.268, 0.284, 0.301, 0.323, 0.352, 0.386, 0.424, 0.47]
    rows = [[(0, 0.009, 0.01)]]
    for i, y in enumerate(ys):
        w, d, f = figure(y)
        n = 13 if i == 0 else 26
        rows.append(spin(n, lambda a, y=y, w=w, d=d, f=f: (sin(a) * w, y, cos(a) * d + f)))
    rows.append([(0, 0.52, 0)])

    def skin(z, p, n):
        neck = exp(-(((p[1] - 0.283) / 0.022) ** 2))
        brow = max(0, (p[1] - 0.40) / 0.045)
        return fur(p, n, 0.62 * neck + 0.35 * brow)

    body = loft(rows, skin)
    front = Frame(body)

    # shoulders: a short fur root inside each arm's ball
    for s in (-1, 1):
        egg((s * 0.136, 0.279, 0.006), (0.066, 0.05, 0.052), 10, 6, lambda z, p, n: fur(p, n, 0.08), 0, turn=rot(z=s * 0.35))

    # the face: one mask, two soft rounds over a muzzle
    lobes = [(-0.067, 0.403, 0.0685), (0.067, 0.403, 0.0685), (0, 0.351, 0.0835)]
    inside = lambda x, y: smin([(sqrt((x - a) ** 2 + ((y - b) * (1 if r < 0.08 else 1.36)) ** 2) - r) for a, b, r in lobes], 0.008)

    def edge(a):
        lo, hi = 0.0, 0.2
        for _ in range(24):
            m = (lo + hi) / 2
            if inside(m * cos(a), 0.378 + m * sin(a)) < 0:
                lo = m
            else:
                hi = m
        return lo

    muzzle = lambda x, y: 0.03 * exp(-((x / 0.052) ** 2) - ((y - 0.343) / 0.034) ** 2)

    def cream(z, p, n):
        rim = max(0, 1 + inside(p[0], p[1]) / 0.014)
        return mix(mix(CREAM, "fbe8c9", n[1] * 0.8 + 0.1), CREAM_LO, 0.45 * rim + 0.5 * max(0, -n[1] - 0.15))

    mask = patch(front, 0, 0.378, edge, [(1, 0.0036), (0.9, 0.0062), (0.62, 0.006), (0.3, 0.006), (0, 0.006)], 32, cream, 0.2, pi / 2, muzzle)
    face = Frame(np.concatenate([body, mask]))
    for s in (-1, 1):
        eye = patch(Frame(mask, (0, 0, 0), s * 0.12), s * 0.053, 0.399, (0.0345, 0.0435), [(1, 0.0008), (0.86, 0.0065), (0.45, 0.0108), (0, 0.012)], 18, lambda z, p, n: mix("4a3a66", "2a2440", (p[1] - 0.36) / 0.03), 0.04)
        glass = Frame(eye)
        patch(glass, s * 0.070 + 0.0115, 0.4155, (0.0125, 0.0125), [(1, 0.0008), (0, 0.0022)], 10, "ffffff", 0.9)
        patch(glass, s * 0.070 - 0.012, 0.3815, (0.0058, 0.0058), [(1, 0.0008), (0, 0.0016)], 8, "ffffff", 0.8)
        patch(face, s * 0.103, 0.3585, (0.022, 0.0145), [(1, 0.0022), (0, 0.0045)], 14, "ff9f8a", 0.12)
        patch(face, s * 0.0095, 0.3655, (0.0042, 0.0052), [(1, 0.0008), (0, 0.0016)], 8, "8a5636")
    smile = [(0.029 * cos(a), 0.3495 - 0.0205 * sin(a), 0.0038 if 0.3 < a < 2.84 else 0.0028) for a in np.linspace(0.02, pi - 0.02, 8)]
    stroke(face, smile, 4, "5a3420", 0.0012)

    # ears: a rolled fur rim round a cream cup
    for s in (-1, 1):
        turn = rot(y=s * 0.32, z=-s * 0.12)
        ring = lambda k, z: spin(15, lambda a: V([s * 0.231, 0.395, 0.006]) + turn @ V([0.057 * k * cos(a), 0.06 * k * sin(a), z])) if k else [V([s * 0.231, 0.395, 0.006]) + turn @ V([0, 0, z])]
        loft([ring(0, -0.024), ring(0.72, -0.017), ring(1, 0.002), ring(0.87, 0.018), ring(0.68, 0.016), ring(0, 0.004)],
             lambda z, p, n: mix("ffe9c8", CREAM_LO, 0.15) if z else fur(p, n), zone=lambda i, j: int(i >= 4), glow=lambda z: 0.1 * z)

    # the tummy
    w = 0.09
    patch(front, 0, 0.158, lambda a: 1 / sqrt((cos(a) / (w - 0.012 * sin(a))) ** 2 + (sin(a) / 0.098) ** 2), [(1, 0.0026), (0.9, 0.0055), (0.5, 0.007), (0, 0.0075)], 26,
          lambda z, p, n: mix("efcfa4", "dcb081", 0.5 * max(0, -n[1] + 0.1) + 0.25 * max(0, (p[1] - 0.215) / 0.04)), 0.06, pi / 2)

    # feet
    for s in (-1, 1):
        rows = []
        for y, k in ((0.0, 0.0), (0.0, 0.74), (0.014, 0.97), (0.034, 0.98), (0.056, 0.7), (0.069, 0)):
            foot = lambda a, y=y, k=k: V([s * (0.083 + 0.012 * cos(a)), y, 0.062]) + V([0.059 * k * sin(a), 0.004 * cos(a) if y > 0.02 else 0, (0.08 - 0.006 * cos(2 * a)) * k * cos(a)])
            rows.append(spin(15 if k else 1, foot))
        loft(rows, lambda z, p, n: mix(fur(p, n, 0.12), CREAM_LO, max(0, (p[2] - 0.095) / 0.05) * 0.55))

    # the hat: half a coconut, tipped back a little; built round (0, 0, 0) at its rim's middle
    part("coco_hat")
    T, O = rot(x=-0.19), V([0, 0.452, -0.006])
    place = lambda q: O + T @ V(q, float)
    R, H, RIDGES, PER = 0.199, 0.158, 6, 6
    # a ridge's columns: foot, shoulder, middle, shoulder, foot, then the valley's middle
    step, lift = [0.0, 0.1, 0.31, 0.52, 0.62, 0.81], [0.0, 1.0, 1.08, 1.0, 0.0, -0.05]
    rows = [[place((0, H * 1.02, 0))]]
    fis = [0.17, 0.42, 0.70, 0.99, 1.26, 1.45, 1.74]
    for q, f in enumerate(fis):
        def shell(a, j, f=f):
            bend = lambda k: 0.10 * sin(3.6 * f + 1.9 * (k % RIDGES)) * min(1, f / 0.5)
            k = j // PER
            sway = bend(k) + (bend(k + 1) - bend(k)) * (0, 0, 0, 0, 0.12, 0.5)[j % PER]
            t = tau * (j // PER + step[j % PER]) / RIDGES + sway + 0.35
            k = 1 + 0.052 * lift[j % PER] * min(1, f / 0.9) * (1 - 0.6 * max(0, f - 1.3) / 0.3)
            return place((R * sin(f) * k * sin(t), H * cos(f) * k if f <= pi / 2 else -0.03, R * sin(f) * k * cos(t)))

        rows.append([shell(0, j) for j in range(RIDGES * PER)])
    hat = loft(rows[::-1], lambda z, p, n: mix(HUSK_HI if z % 2 else HUSK, "84592f" if z % 2 else "6c492d", max(0, n[1]) * 0.6), lambda z: int(z < 2), zone=lambda i, j: int(j % PER < 4) + 2 * (i == 0))

    # its rim, thick and uneven
    ring = []
    for i in range(34):
        a = tau * i / 34
        thick = 0.0215 + 0.0024 * sin(3 * a + 0.6) + 0.0014 * sin(7 * a)
        y = 0.003 * sin(2 * a + 1.1) + 0.0022 * sin(5 * a)
        ring.append([place(((R + 0.004 + thick * 0.92 * cos(b)) * sin(a), y + thick * 1.12 * sin(b), (R + 0.004 + thick * 0.92 * cos(b)) * cos(a))) for b in (tau * j / 7 for j in range(7))])
    ring.append(ring[0])
    loft([r[::-1] for r in ring], lambda z, p, n: mix(RIM, "d9bf98", max(0, -n[1]) * 0.7), lambda z: z, 0.12, zone=lambda i, j: int(outer(6 - j, 7) and j not in (0, 4)))

    # the coconut's own three eyes, on the back of it
    back = Frame(hat, O, pi, 0.44)
    for x, y, r in ((-0.031, 0.02, 0.0135), (0.031, 0.02, 0.0135), (0, -0.026, 0.0155)):
        patch(back, x, y, (r, r * 1.12), [(1, 0.0015), (0, 0.003)], 12, "4c3020")

    # three leaves at its back edge, fanned out
    for s, reach, up, w in ((0, 0.040, 0.112, 0.034), (-1, 0.050, 0.070, 0.033), (1, 0.050, 0.070, 0.033)):
        root = V([s * 0.012, 0.146, -0.046])
        tip = root + V([s * 0.140, up, -reach - 0.012])
        bow = unit(np.cross(tip - root, [cos(s * 0.4), 0, sin(s * 0.4)])) * 0.022
        rows = []
        side = unit(np.cross(tip - root, bow))
        for u, k in ((0, 0), (0.05, 0.42), (0.25, 0.8), (0.48, 1.0), (0.72, 0.8), (0.9, 0.4), (1, 0)):
            c = root + (tip - root) * u + bow * sin(pi * u) * 0.9
            nrm = unit(np.cross(side, tip - root))
            pts = [(1, 0), (0.45, 0.34), (0, 0.20), (-0.45, 0.34), (-1, 0), (0, -0.42)]
            rows.append([place(c + side * w * k * a + nrm * w * k * b) for a, b in pts] if k else [place(c)])
        a, b, d = rows[2][0], rows[2][1], rows[3][0]
        mid = V(rows[2]).mean(axis=0)
        flip = np.dot(np.cross(V(b) - a, V(d) - a), V(a) - mid) < 0
        rows = [r[::-1] if flip else r for r in rows]
        loft(rows, lambda z, p, n: mix(LEAF_LO, LEAF_HI, (p[1] - 0.58) / 0.12), 1, 0.08)

    # an arm, long and curved, with a mitten hand
    part("coco_armL")
    P = V([0.187, 0.319, 0.02])
    path = curve([(*P, 0.039), (0.183, 0.262, -0.014, 0.0405), (0.168, 0.206, -0.038, 0.0455), (0.157, 0.152, -0.039, 0.0480), (0.157, 0.112, -0.024, 0.0455)], 7)
    hand = [(0.159, 0.099, -0.019, 0.0475), (0.162, 0.083, -0.013, 0.0535), (0.165, 0.057, -0.004, 0.0545), (0.167, 0.034, 0.003, 0.0455)]
    arm = [*path, *hand]
    k = 2 + len(path)
    loft_color = lambda z, p, n: mix(CREAM, "fbe8c9", n[1]) if z and n[1] > 0 else mix(CREAM, CREAM_LO, -n[1] * 0.8) if z else fur(p, n, 0.4 * max(0, 1 - np.linalg.norm(p - P) / 0.085))
    limb(arm, 12, loft_color, flat=[1] * len(path) + [0.97, 0.88, 0.82, 0.82], start=0.039, deep=0.5, zone=lambda i, j: int(i >= k), glow=lambda z: 0.1 * z, caps=(0.6, 0.66))
    limb([(0.152, 0.090, 0.014, 0.018), (0.146, 0.077, 0.042, 0.0195), (0.143, 0.059, 0.057, 0.0175)], 8, lambda z, p, n: mix(CREAM, CREAM_LO, -n[1] * 0.7), 1, 0.1, ref=(1, 0, 0), caps=(0.7, 0.8))
    mirror("coco_armR")

    # the tail, fat, wound into a spiral
    part("coco_tail")
    yaw, lean = 0.8, 0.42  # turned to the side and leant, so that the curl shows from behind and from the front
    flat = lambda u, y: tuple(V([u * sin(yaw), y, -0.10 - u * cos(yaw)]) + V([cos(yaw), 0, sin(yaw)]) * lean * (y - 0.11) * min(1, u / 0.1))
    knots = [(*flat(0, 0.112), 0.028), (*flat(0.05, 0.103), 0.031), (*flat(0.115, 0.093), 0.033), (*flat(0.185, 0.107), 0.033)]
    cx, cy = 0.193, 0.203
    for i in range(16):
        u = i / 15
        a = -pi / 2 + 0.35 + 2.05 * tau * 0.78 * u
        r = 0.094 * (1 - u) ** 0.85 + 0.006
        knots.append((*flat(cx + r * cos(a), cy + r * sin(a)), 0.033 - 0.008 * u))
    limb(curve(knots, 36), 8, lambda z, p, n: fur(p, n, 0.3 * z), lambda z: 1 - z, zone=lambda i, j: int(i >= 26), ref=(cos(yaw), 0, sin(yaw)), caps=(0.6, 0.8))


# ------------------------------------------------------------------ the coconut
NUT_LO, NUT_HI, NUT_FACE = "7a5230", "a0713f", "cda472"
# the husk's broad fibres, no two alike: (width, how far they reach down from the tuft: first and last ring of eleven)
FIBRES = [(1.25, 1, 9), (0.70, 3, 10), (1.05, 0, 8), (0.62, 2, 7), (1.20, 1, 10), (0.78, 4, 9), (1.00, 0, 7), (0.66, 2, 10)]
RINGS = [0.20, 0.46, 0.74, 1.02, 1.30, 1.57, 1.84, 2.12, 2.40, 2.68, 2.95]
GAP = 0.235


def husk(i, j, f, lift):
    """The angle, the lift and the zone of column j of the husk on ring i (its polar angle f)."""
    k, q = j // 4, j % 4
    scale = (tau - GAP * len(FIBRES)) / sum(w for w, *_ in FIBRES)
    at = sum(w * scale + GAP for w, *_ in FIBRES[:k]) + (FIBRES[k][0] - FIBRES[0][0]) * scale / 2
    w, a, b = FIBRES[k]
    way = (i - a) / (b - a)
    full = max(0.0, sin(pi * way)) ** 0.5 if 0 <= way <= 1 else 0.0
    half = w * scale / 2 * (0.12 + 0.88 * full if 0 < way < 1 else 0.0 if way in (0, 1) else 0.5)
    t = at + half * (-1, -0.6, 0.6, 1)[q] + 0.09 * sin(1.9 * f + 1.7 * k)
    return t, lift * full * (q in (1, 2))


def fibre(i, j):
    k, q = j // 4, j % 4
    return int(q < 3 and FIBRES[k][1] <= i < FIBRES[k][2])


def coconut():
    part("coconut")
    COLS = 4 * len(FIBRES)
    LOOK = unit([0, 0.034, 0.17])  # where its face is
    rows = [[(0, 0.172, 0)]]
    for i, f in enumerate(RINGS):
        row = []
        for j in range(COLS):
            t, up = husk(i, j, f, 0.06)
            d = V([sin(f) * sin(t), cos(f), sin(f) * cos(t)])
            up *= min(1, max(0, np.arccos(np.clip(d @ LOOK, -1, 1)) - 0.44) / 0.24)
            tip = 1 + 0.08 * max(0, -d[1]) ** 5
            row.append(d * [0.1705, 0.173 * tip, 0.1705] * (1 + up))
        rows.append(row)
    rows.append([(0, -0.190, 0)])
    last = len(rows) - 2
    nut = loft(rows[::-1], lambda z, p, n: NUT_HI if z else NUT_LO, 1, 0.1, zone=lambda i, j: fibre(last - i - 1, j) if 0 < i < last else 0)
    front = Frame(nut)
    pale = patch(front, 0, 0.034, lambda a: 0.062 - 0.006 * sin(a) + 0.003 * cos(3 * a), [(1, 0.002), (0.6, 0.0065), (0, 0.0075)], 16, NUT_FACE, 0.1, pi / 2)
    face = Frame(pale)
    for x, y, w, h in ((-0.024, 0.050, 0.0125, 0.0155), (0.024, 0.050, 0.0125, 0.0155), (0, 0.013, 0.0135, 0.0135)):
        patch(face, x, y, (w, h), [(1, 0.0018), (0, 0.003)], 9, "3a2a20")
    # a low frayed tuft: three blunt fibres, spread flat
    for a, l, h in ((0.5, 0.040, 0.020), (2.7, 0.046, 0.013), (4.6, 0.043, 0.016)):
        c, d = V([sin(a), 0, cos(a)]), V([0, 1, 0])
        limb([(*(c * 0.004 + d * 0.166), 0.021), (*(c * l * 0.6 + d * (0.170 + h * 0.6)), 0.0175), (*(c * l + d * (0.168 + h * 0.7)), 0.012)], 5,
             lambda z, p, n: mix("5c3e27", "7d5835", (p[1] - 0.172) / 0.03), 1, 0.06, ref=(cos(a), 0, -sin(a)), caps=(0.4, 0.7))

    part("coconut_half")
    rows = [[(0, -0.17, 0)]]
    for i, f in ((9, 0.34), (8, 0.74), (6, 1.12), (5, 1.44)):
        row = []
        for j in range(COLS):
            t, up = husk(i, j, f, 0.06 * (1 - 0.7 * max(0, f - 1.38) / 0.12))
            r = 0.161 * (1 + up)
            row.append((r * sin(f) * sin(t), -0.17 * cos(f) - 0.006, r * sin(f) * cos(t)))
        rows.append(row)
    loft(rows, lambda z, p, n: NUT_HI if z else NUT_LO, 1, 0.08, zone=lambda i, j: fibre((9, 8, 6)[i - 1] - 1, j) if 0 < i < 4 else 0)
    rim = lambda r, y: spin(26, lambda a: ((r + 0.0015 * sin(3 * a)) * sin(a), y + 0.0015 * sin(2 * a + 1), (r + 0.0015 * sin(3 * a)) * cos(a)))
    # (no ink on the hollow nor on the rim's slope into it: the near wall's would show as a line across the white)
    loft([rim(0.150, -0.032), rim(0.1715, -0.012), rim(0.167, 0.009), rim(0.147, 0.0145), rim(0.121, 0.003), rim(0.088, -0.032), [(0, -0.044, 0)]],
         lambda z, p, n: mix("fff6e6", "f0dfc2", max(0, -n[1])) if z < 2 else mix("e2cda8", "cfb488", -(p[1] + 0.012) / 0.05), lambda z: int(z == 0), lambda z: 0.2 if z < 2 else 0.06, zone=lambda i, j: 0 if i < 2 else 1 if i < 4 else 2)


# ------------------------------------------------------------------ the Sizzle Beetle
SHELL_LO, SHELL_HI, GOLD = "2b2238", "65528a", "f2b45a"
LEG, TOE, HEAD = "5a4862", "382b42", "7a6488"
R, BASE, HIGH = 0.36, 0.205, 0.342


def beetle():
    part("beetle_body")
    # the dome's grid runs from neck to tail, so the seam's groove is a line of it
    cross = [0, 0.15, 0.36, 0.60, 0.85, 1.10, 1.32, 1.47, 1.531]
    cross = cross + [pi / 2] + [pi - a for a in cross[::-1]]
    groove = lambda a, k: 0.016 * exp(-(((a - pi / 2) * k / 0.10) ** 2))

    def dome(b, a, out=0.0):
        s = sin(b)
        q = 1 - groove(a, s) * min(1, s / 0.4) + out
        return (R * s * cos(a) * q, BASE + HIGH * s * sin(a) * q, R * cos(b))

    rows = [[dome(0, 0)]]
    turns = np.linspace(0, pi, 22)[1:-1]
    for b in turns:
        rows.append([dome(b, a) for a in cross[::-1]])
    rows.append([dome(pi, 0)])

    def violet(z, p, n):
        up = max(0, n[1])
        edge = exp(-(((abs(p[0]) - 0.015) / 0.02) ** 2)) * (p[1] > 0.3)
        return mix(mix(SHELL_LO, SHELL_HI, 0.1 + 0.95 * up**1.7), SHELL_LO, 0.45 * edge)

    loft(rows, violet, closed=False)
    # the seam, a thin rounded band in the groove
    rows = []
    for b in np.linspace(0.30, pi - 0.12, 22):
        c = V(dome(b, pi / 2))
        nrm = unit([0, sin(b) / HIGH, cos(b) / R])
        w = 0.016 * min(1, 0.55 + 1.2 * min(b - 0.3, pi - 0.12 - b))
        rows.append([c + V([x * w, 0, 0]) + nrm * h for x, h in ((-1, -0.004), (-0.62, 0.009), (0.62, 0.009), (1, -0.004))])
    loft(rows, lambda z, p, n: mix(GOLD, "ffd486", max(0, n[1]) * 0.5), 0, 0.12, closed=False)
    # the rim
    ring = []
    for i in range(37):
        a = tau * i / 36
        ring.append([((R + 0.006 + 0.0325 * cos(b)) * sin(a), BASE + 0.016 + 0.031 * sin(b), (R + 0.006 + 0.0325 * cos(b)) * cos(a)) for b in (tau * j / 7 for j in range(7))])
    loft([r[::-1] for r in ring], lambda z, p, n: mix(mix(GOLD, "c9843c", max(0, -n[1]) * 0.9), "ffd486", max(0, n[1] - 0.2) * 0.7), lambda z: z, 0.12, zone=lambda i, j: outer(6 - j, 7))

    # the belly, a cushion of five overlapping bands
    part("beetle_belly")
    WX, WY, WZ, SEG = 0.342, 0.186, 0.346, 5
    rows = [[(0, BASE, WZ * 0.945)]]
    cols = 16
    prof = [(0.0, -0.045), (0.13, -0.004), (0.38, 0.024), (0.70, 0.027), (0.95, 0.004)]
    for s in range(SEG):
        for q, (u, h) in enumerate(prof):
            v = (s + u) / SEG
            b = 0.16 + (pi - 0.32) * v
            row = []
            for i in range(cols):
                a = pi * i / (cols - 1)
                k = sin(b)
                full = sin(a) ** 0.62 if sin(a) > 0 else 0
                g = 1 + h * (0.35 + 0.65 * full)
                side = abs(cos(a)) ** 0.72 * (1 if a < pi / 2 else -1)
                row.append((WX * k**0.85 * side * g, BASE - WY * (k**0.75) * full * (1 + 1.7 * h), WZ * cos(b) * (0.96 if b < pi / 2 else 1) - 0.05 * full * k))
            rows.append(row)
    rows.append([(0, BASE, -WZ * 0.985)])

    def coal(z, p, n):
        d = sqrt((p[0] / 0.22) ** 2 + ((p[2] + 0.03) / 0.24) ** 2)
        c = mix("ffba58", "f56a20", (d - 0.05) / 0.62)
        return mix(c, "c23a10", 1.0 if z == 0 else 0.6 * max(0, d - 0.95))

    loft(rows, lambda z, p, n: coal(z, p, n), 0, 0.55, zone=lambda i, j: int(i < 2 or i > 24 or i % 5 > 1), closed=False)

    # the head
    part("beetle_head")
    hy, hz = 0.245, 0.33
    C = V([0, hy, hz])
    head = egg(C, (0.158, 0.1485, 0.158), 25, 12, lambda z, p, n: mix(mix(HEAD, "5e4b6c", max(0, -n[1]) * 0.8), "9a84a8", max(0, n[1] - 0.25) * 0.5))
    for s in (-1, 1):
        side = Frame(head, C, s * 0.30, 0.05)
        white = patch(side, s * 0.026, 0.016, (0.0545, 0.061), [(1, 0.001), (0.9, 0.0105), (0.55, 0.0235), (0, 0.029)], 20, lambda z, p, n: mix("fff3d8", "e6cfc0", max(0, -n[1] - 0.1)), 0.22)
        ball = Frame(white, C, s * 0.16, 0.03)
        pupil = patch(ball, s * 0.043, 0.013, (0.036, 0.0415), [(1, 0.0008), (0.82, 0.004), (0, 0.006)], 18, "1d1626")
        glass = Frame(pupil, C, s * 0.16, 0.03)
        patch(glass, s * 0.043 + 0.012, 0.031, (0.0135, 0.0135), [(1, 0.0008), (0, 0.002)], 10, "ffffff", 0.95)
        patch(glass, s * 0.043 - 0.012, -0.004, (0.006, 0.006), [(1, 0.0008), (0, 0.0016)], 8, "ffffff", 0.8)
        patch(Frame(head, C, s * 0.72, -0.27), 0, 0, (0.031, 0.0205), [(1, 0.0008), (0, 0.004)], 14, "ff9f8a", 0.1)
        feeler = curve([(s * 0.05, hy + 0.128, hz + 0.028, 0.0145), (s * 0.072, hy + 0.178, hz + 0.042, 0.0125), (s * 0.103, hy + 0.212, hz + 0.072, 0.0115), (s * 0.138, hy + 0.226, hz + 0.1, 0.0115)], 5)
        limb(feeler, 6, LEG, lambda z: 1 - z, ref=(0, 0, 1), zone=lambda i, j: int(i < 2))
        egg((s * 0.145, hy + 0.23, hz + 0.106), (0.031, 0.031, 0.031), 11, 6, lambda z, p, n: mix(GOLD, "ffd486", n[1]), 1, 0.18)
    low = Frame(head, C, 0, -0.20)
    stroke(low, [(0.039 * cos(a), -0.007 - 0.026 * sin(a), 0.0056 if 0.3 < a < 2.84 else 0.0042) for a in np.linspace(-0.05, pi + 0.05, 10)], 5, "1d1626", 0.0015)

    # six legs: a thigh from inside the shell, one soft knee, a round dark toe
    legs = {"beetle_legsA": [], "beetle_legsB": []}
    for s in (-1, 1):
        for k in range(3):
            legs["beetle_legsA" if (s > 0) == (k != 1) else "beetle_legsB"].append((s, 1 - k))
    for name, three in legs.items():
        part(name)
        for s, z in three:
            out = 1.0 if z else 1.1
            at = lambda x, y, fz, r: (s * x * out, y, z * fz, r)
            shin = curve([at(0.20, 0.196, 0.150, 0.054), at(0.290, 0.162, 0.170, 0.054), at(0.330, 0.118, 0.186, 0.046), at(0.340, 0.074, 0.196, 0.0405), at(0.341, 0.052, 0.200, 0.0405)], 7)
            toe = [at(0.342, 0.033, 0.205, 0.0445), at(0.343, 0.016, 0.209, 0.039)]
            n = 1 + len(shin)
            limb([*shin, *toe], 8, lambda q, p, m: mix(TOE, "5a4866", max(0, m[1])) if q == 1 else mix(LEG, "766080", max(0, m[1])), lambda q: int(q < 2), ref=(0, 0, 1), zone=lambda i, j, n=n: 2 if i < 3 else int(i >= n), caps=(0.7, 0.42))


def build(out=None):
    coco()
    coconut()
    beetle()
    for name, limit in (("coco_", 4800), ("beetle_", 4800), ("coconut", 960), ("coconut_half", 560)):
        mine = {k: len(v["indices"]) for k, v in parts.items() if (k == name if name.startswith("coconut") else k.startswith(name))}
        print(name, sum(mine.values()), "of", limit, mine, flush=True)
        assert out or sum(mine.values()) <= limit, name + " is over its budget"
    if out:
        Path(out).write_text(json.dumps(parts))
        return
    with tempfile.TemporaryDirectory() as tmp:
        file = Path(tmp) / "parts.json"
        file.write_text(json.dumps(parts))
        subprocess.run(["node", HERE / "pack.mjs", file, ROOT / "assets/realms/duskwick/kit_dusk_creatures.glb"], cwd=ROOT, check=True)


if __name__ == "__main__":
    build(*sys.argv[1:])
