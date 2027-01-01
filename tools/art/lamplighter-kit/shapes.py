"""Small mesh kit for the Lamplighter pieces. Metres, +Y up, +Z to the front."""

from collections import defaultdict
from math import acos, atan2, cos, hypot, pi, sin, sqrt, tau

meshes = {}
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def add(*v):
    return tuple(map(sum, zip(*v)))


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def mul(a, k):
    return (a[0] * k, a[1] * k, a[2] * k)


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def norm(a):
    d = sqrt(dot(a, a)) or 1
    return (a[0] / d, a[1] / d, a[2] / d)


def lerp(a, b, k):
    return a + (b - a) * k


def clamp(x, lo=0.0, hi=1.0):
    return max(lo, min(hi, x))


def smooth(a, b, x):
    k = clamp((x - a) / (b - a))
    return k * k * (3 - 2 * k)


def rgb(c):
    return tuple(int(c[i : i + 2], 16) / 255 for i in (0, 2, 4)) if isinstance(c, str) else c


def mix(a, b, k):
    k = clamp(k)
    return tuple(p + (q - p) * k for p, q in zip(rgb(a), rgb(b)))


def linear(x):
    return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4


def start(name):
    global mesh
    mesh = meshes[name] = {"vertices": [], "indices": [], "look": {}}


def shell(faces, color, ink=1, glow=0, crease=42, facing=None):
    """One smooth piece from polygons of points. Its normals split only where two faces meet at more than `crease`
    degrees. A closed one is turned the right way round by its volume; `facing` (a vector, or a function of a face's
    middle) turns an open one."""
    faces = [[tuple(round(c, 5) for c in p) for p in f] for f in faces]
    tris = []
    for f in faces:
        g = [p for i, p in enumerate(f) if p != f[i - 1]]
        for i in range(1, len(g) - 1):
            t = (g[0], g[i], g[i + 1])
            n = cross(sub(t[1], t[0]), sub(t[2], t[0]))
            if sqrt(dot(n, n)) > 2e-7:
                tris.append(t)
    if facing is None:
        flip = sum(dot(a, cross(b, c)) for a, b, c in tris) < 0
    else:
        s = 0
        for a, b, c in tris:
            mid = mul(add(a, b, c), 1 / 3)
            s += dot(cross(sub(b, a), sub(c, a)), facing(mid) if callable(facing) else facing)
        flip = s < 0
    if flip:
        tris = [(a, c, b) for a, b, c in tris]
    at, normal = defaultdict(list), []
    for i, t in enumerate(tris):
        n = cross(sub(t[1], t[0]), sub(t[2], t[0]))
        big = sqrt(dot(n, n))   # (large faces lead: a flat side stays flat beside its rounded edge)
        normal.append(norm(n))
        for k in range(3):
            u, v = norm(sub(t[(k + 1) % 3], t[k])), norm(sub(t[k - 1], t[k]))
            at[t[k]].append((i, acos(clamp(dot(u, v), -1, 1)) * big))
    limit = cos(crease * pi / 180)
    for i, t in enumerate(tris):
        for p in t:
            n = (0, 0, 0)
            for j, w in at[p]:
                if dot(normal[i], normal[j]) >= limit:
                    n = add(n, mul(normal[j], w))
            n = norm(n)
            c = color(p, n) if callable(color) else color
            g = glow(p, n) if callable(glow) else glow
            key = (*p, *(round(q, 3) for q in n), *(round(linear(clamp(q)), 4) for q in rgb(c)), round(g, 3), ink)
            look = mesh["look"]
            if key not in look:
                look[key] = len(mesh["vertices"])
                mesh["vertices"].append(key)
            mesh["indices"].append(look[key])


def rows_of(rows, closed=True, ends=(False, False)):
    """Polygons between rows of equally many points; `closed`: each row is a loop; `ends`: a flat lid on the first, the last."""
    out = []
    for a, b in zip(rows, rows[1:]):
        for i in range(0 if closed else 1, len(a)):
            out.append([a[i - 1], a[i], b[i], b[i - 1]])
    for row, on in zip((rows[0][::-1], rows[-1]), ends):
        if on:
            if len(row) < 5:
                out.append(list(row))
            else:
                mid = mul(add(*row), 1 / len(row))
                out.extend([row[i - 1], row[i], mid] for i in range(len(row)))
    return out


def frame(p, f, u, v, w=0):
    return add(p, mul(f[0], u), mul(f[1], v), mul(f[2], w))


def lathe(profile, seg, color, base=(0, 0, 0), axes=(X, Y, Z), turn=0, squash=1, **o):
    """profile: (radius, height) from the foot up. axes: across, along the axis, fore."""
    rows = []
    for r, h in profile:
        rows.append([frame(base, axes, sin(a) * r, h, cos(a) * r * squash) for a in (turn + tau * i / seg for i in range(seg))])
    lids = o.get("facing") is None   # (what lies on a surface needs none)
    shell(rows_of(rows, True, (lids and profile[0][0] > 0, lids and profile[-1][0] > 0)), color, **o)


def ball(center, radii, color, seg=12, rings=6, axes=(X, Y, Z), **o):
    rows = []
    for j in range(rings + 1):
        a = pi * (j / rings - 0.5)
        rows.append([frame(center, axes, sin(t) * cos(a) * radii[0], sin(a) * radii[1], cos(t) * cos(a) * radii[2]) for t in (tau * i / seg for i in range(seg))])
    shell(rows_of(rows), color, **o)


def spline(pts, n):
    """n + 1 points on a Catmull-Rom curve through `pts` (of any length each: position and radius go together)"""
    out, m = [], len(pts) - 1
    for i in range(n + 1):
        k = i / n * m
        j = min(m - 1, int(k))
        f = k - j
        a, b, c, d = (pts[max(0, min(m, j + q))] for q in (-1, 0, 1, 2))
        out.append(tuple(0.5 * (2 * q + (r - p) * f + (2 * p - 5 * q + 4 * r - s) * f * f + (3 * q - p - 3 * r + s) * f**3) for p, q, r, s in zip(a, b, c, d)))
    return out


def tube(pts, sides, color, flat=1, ref=None, turn=0, ends=(True, True), closed=False, **o):
    """pts: (x, y, z, radius). flat: how thick it is across the first side axis. Rounded ends: one more ring, drawn in."""
    P = [p[:3] for p in pts]
    n = len(P)
    side, rows = None, []
    for i, p in enumerate(P):
        t = norm(sub(P[(i + 1) % n if closed else min(n - 1, i + 1)], P[i - 1 if closed else max(0, i - 1)]))
        if ref:
            side = norm(cross(t, ref))
        else:
            side = side or norm(cross(t, Y if abs(t[1]) < 0.9 else X))
            side = norm(sub(side, mul(t, dot(side, t))))
        up = cross(side, t)
        r = pts[i][3]
        rows.append([add(p, mul(side, cos(a) * r * flat), mul(up, sin(a) * r)) for a in (turn + tau * k / sides for k in range(sides))])
    if closed:
        rows.append(rows[0])
        ends = (False, False)
    shell(rows_of(rows, True, ends), color, **o)


def outline_normals(P):
    out = []
    for i, p in enumerate(P):
        a, b = P[i - 1], P[(i + 1) % len(P)]
        d1, d2 = (p[0] - a[0], p[1] - a[1]), (b[0] - p[0], b[1] - p[1])
        l1, l2 = hypot(*d1) or 1, hypot(*d2) or 1
        n = (d1[1] / l1 + d2[1] / l2, -d1[0] / l1 - d2[0] / l2)
        l = hypot(*n) or 1
        out.append((n[0] / l, n[1] / l))
    area = sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in range(len(P)))
    return out if area > 0 else [(-x, -y) for x, y in out]


def ears(P):
    """a flat lid on a loop of any shape: its triangles, as indices, turned the way the loop runs"""
    idx = list(range(len(P)))
    area = sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in idx)
    if area < 0:
        idx.reverse()
    out = []

    def turn(a, b, c):
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

    while len(idx) > 3:
        best = None
        for k in range(len(idx)):
            a, b, c = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            if turn(P[a], P[b], P[c]) <= 1e-12:
                continue
            if any(q not in (a, b, c) and turn(P[a], P[b], P[q]) >= 0 and turn(P[b], P[c], P[q]) >= 0 and turn(P[c], P[a], P[q]) >= 0 for q in idx):
                continue
            d = hypot(P[a][0] - P[c][0], P[a][1] - P[c][1])
            if best is None or d < best[0]:
                best = (d, k, (a, b, c))
        if best is None:
            break
        out.append(best[2])
        idx.pop(best[1])
    out.append(tuple(idx[:3]))
    return out if area > 0 else [t[::-1] for t in out]


def cushion(P, rows, axes, color, base=(0, 0, 0), top=True, bottom=False, **o):
    """a shape cut out along the outline P (u, v) and rounded: rows (inset, height) from its foot up"""
    N, R = outline_normals(P), []
    for inset, h in rows:
        R.append([frame(base, axes, u - n[0] * inset, v - n[1] * inset, h) for (u, v), n in zip(P, N)])
    F = rows_of(R)
    for on, row, inset in ((bottom, R[0], rows[0][0]), (top, R[-1], rows[-1][0])):
        if on:
            Q = [(u - n[0] * inset, v - n[1] * inset) for (u, v), n in zip(P, N)]
            F.extend([row[i] for i in (t if row is R[-1] else t[::-1])] for t in ears(Q))
    if not bottom:
        o.setdefault("facing", None)
    shell(F, color, **o)


def moss(p, r, up=Y, seg=9, h=0.55, stretch=(1, 1), tone=0):
    """a small domed cushion on whatever is under it; no ink"""
    fore = norm(cross(up, X if abs(up[0]) < 0.8 else Z))
    side = cross(fore, up)
    rows = []
    for k, y in ((1.0, -0.12), (0.96, 0.13), (0.62, 0.36)):
        rows.append([add(p, mul(side, sin(a) * r * k * stretch[0] * (1 + 0.1 * sin(3 * a + tone))), mul(fore, cos(a) * r * k * stretch[1] * (1 + 0.1 * sin(3 * a + tone))), mul(up, y * r * h / 0.42)) for a in (tau * i / seg for i in range(seg))])
    F = rows_of(rows)
    mid = add(p, mul(up, r * h))
    F += [[rows[-1][i - 1], rows[-1][i], mid] for i in range(seg)]
    shell(F, lambda q, n: mix("4f6e3c", "89a558", 0.2 + 0.85 * clamp(dot(sub(q, p), up) / (r * h))), ink=0, facing=lambda m: add(sub(m, p), mul(up, 0.3 * r)))


def strip(pts, width, normal, color, lift=0.0, **o):
    """a thin flat line painted on a surface: along pts, `width` (one number or one a point) across, looking along `normal`"""
    L, R = [], []
    for i, p in enumerate(pts):
        t = norm(sub(pts[min(len(pts) - 1, i + 1)], pts[max(0, i - 1)]))
        s = norm(cross(t, normal))
        w = (width[i] if isinstance(width, (list, tuple)) else width) / 2
        q = add(p, mul(normal, lift))
        L.append(add(q, mul(s, w)))
        R.append(add(q, mul(s, -w)))
    shell(rows_of([L, R], False), color, ink=0, facing=normal, **o)


def check(name, m):
    """no broken triangle after the packer's rounding; every ink volume closed"""
    V, I = m["vertices"], m["indices"]
    P = [tuple(round(c * 16384) for c in v[:3]) for v in V]
    edges = defaultdict(int)
    bad = 0
    for i, j, k in zip(I[::3], I[1::3], I[2::3]):
        assert V[i][-1] == V[j][-1] == V[k][-1]
        if not any(cross(sub(P[j], P[i]), sub(P[k], P[i]))):
            bad += 1
        if V[i][-1]:
            for a, b in ((i, j), (j, k), (k, i)):
                edges[P[a], P[b]] += 1
    open_ = sum(1 for (a, b), n in edges.items() if edges.get((b, a), 0) != n)
    return bad, open_
