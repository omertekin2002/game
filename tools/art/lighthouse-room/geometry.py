"""Mesh primitives from tools/art/lighthouse-furniture. Metres, +Y up, +Z forward."""

import itertools
from collections import Counter
from math import cos, hypot, pi, sin, sqrt, tau

Z = (0, 0, 1)
Y = (0, 1, 0)
X = (1, 0, 0)
meshes = {}


def sub(a, b):
    return tuple(x - y for x, y in zip(a, b))


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def cross(a, b):
    x, y, z = a
    i, j, k = b
    return (y * k - z * j, z * i - x * k, x * j - y * i)


def norm(v):
    d = sqrt(dot(v, v))
    return tuple(x / d for x in v)


def rgb(c):
    return tuple(int(c[i : i + 2], 16) / 255 for i in (0, 2, 4)) if isinstance(c, str) else c


def mix(c, d, t):
    return tuple(a + (b - a) * t for a, b in zip(rgb(c), rgb(d)))


def linear(x):
    return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4


def start(name):
    global vertices, indices, lookup
    vertices, indices, lookup = [], [], {}
    meshes[name] = {"vertices": vertices, "indices": indices}


def v(p, n, c, g=0, ink=0):
    x, y, z = p
    a, b, d = norm(n)
    key = tuple(round(k, 6) for k in (x, y, z, a, b, d, *map(linear, rgb(c)), g, ink))
    if key not in lookup:
        lookup[key] = len(vertices)
        vertices.append(key)
    return lookup[key]


def face(a, b, c, *more):
    p, q, r = (vertices[i] for i in (a, b, c))
    normal = cross(sub(q[:3], p[:3]), sub(r[:3], p[:3]))
    s = dot(normal, tuple(sum(t) for t in zip(p[3:6], q[3:6], r[3:6])))
    if abs(s) > 1e-11:
        indices.extend((a, b, c) if s > 0 else (a, c, b))
    if more:
        face(a, c, *more)


def stitch(a, b, closed=True):
    for j in range(0 if closed else 1, len(a)):
        face(a[j - 1], a[j], b[j], b[j - 1])


def angles(n):
    return (i * tau / n for i in range(n))


def check(vs, idx):
    # The packer snaps positions to this grid. Check after rounding, including
    # joins between adjacent bands of different colours.
    points = [tuple(round(x * 16384) for x in vertex[:3]) for vertex in vs]
    edges = Counter()
    for i, j, k in zip(idx[::3], idx[1::3], idx[2::3]):
        a, b, c = points[i], points[j], points[k]
        assert any(cross(sub(b, a), sub(c, a))), "zero area after packing"
        assert vs[i][-1] == vs[j][-1] == vs[k][-1]
        if vs[i][-1]:
            edges.update([(a, b), (b, c), (c, a)])
    assert all(edges[q, p] == count for (p, q), count in edges.items()), "open ink hull"


def add(*vectors):
    return tuple(map(sum, zip(*vectors)))


def mul(a, f):
    return tuple(x * f for x in a)


def span(frame, *values):
    return add(*(mul(ax, value) for ax, value in zip(frame, values)))


def oval(center, radii, color, n=14, rings=6, frame=(X, Y, Z), ink=0, glow=0):
    old = None
    for j in range(rings + 1):
        a = pi * (j / rings - 0.5)
        row = []
        for t in angles(n):
            d = cos(a) * sin(t), sin(a), cos(a) * cos(t)
            p = add(center, span(frame, *(w * r for w, r in zip(d, radii))))
            normal = span(frame, *(w / r for w, r in zip(d, radii)))
            row.append(v(p, normal, color(d) if callable(color) else color, glow, ink))
        if old:
            stitch(old, row)
        old = row


def sweep(points, sizes, colors, n, ink=1, ref=Z, closed=False):
    """Oriented rings along a curved centre line. Width across, then depth fore/aft."""
    rows = []
    for i, p in enumerate(points):
        tangent = norm(
            sub(
                points[(i + 1) % len(points) if closed else min(len(points) - 1, i + 1)],
                points[i - 1 if closed else max(0, i - 1)],
            )
        )
        x = norm(cross(tangent, ref))
        z = cross(x, tangent)
        w, d = sizes[i]
        slope = 0
        if not closed:
            lo, hi = max(0, i - 1), min(i + 1, len(points) - 1)
            slope = (sizes[lo][0] - sizes[hi][0]) / hypot(*sub(points[hi], points[lo]))
        row = []
        for a in angles(n):
            normal = span((x, tangent, z), sin(a), slope, cos(a) * w / d)
            col = colors[i] if not callable(colors) else colors(i, a)
            row.append(v(add(p, span((x, z), sin(a) * w, cos(a) * d)), normal, col, 0, ink))
        if rows:
            stitch(rows[-1], row)
        rows.append(row)
    if closed:
        stitch(rows[-1], rows[0])
    else:
        for k, j in [(0, 1), (-1, -2)]:
            center = v(
                points[k],
                sub(points[k], points[j]),
                colors[k] if not callable(colors) else colors(k, 0),
                0,
                ink,
            )
            stitch(rows[k], [center] * n)


def gold(a):
    return mix("d9a94a", "ffe399", 0.08 + 0.92 * max(0, cos(5 * a + 0.3)) ** 5)


def turn(n, profile, base=(0, 0, 0), ink=0, frame=(X, Y, Z), glow=0):
    # radius, height, surface normal elevation in degrees, paint
    for ring, next_ring in itertools.pairwise(profile):
        if ring[:2] == next_ring[:2]:
            continue
        rows = []
        for r, h, t, c in [ring, next_ring]:
            t *= pi / 180
            rows.append(
                [
                    v(
                        add(base, span(frame, r * sin(a), h, r * cos(a))),
                        span(frame, cos(t) * sin(a), sin(t), cos(t) * cos(a)),
                        c(a) if callable(c) else c,
                        glow,
                        ink,
                    )
                    for a in angles(n)
                ]
            )
        stitch(*rows)


def slab(outline, base, frame, depth, bevel, colors, ink=0):
    # perimeter in local X,Z. Round the shoulder at both faces.
    normals = []
    for i, p in enumerate(outline):
        dx, dz = sub(outline[(i + 1) % len(outline)], outline[i - 1])
        normals.append(norm((dz, -dx)))
    old = None
    for y, b, t, c in zip(
        [0, bevel, depth - bevel, depth], [bevel, 0, 0, bevel], [-90, -20, 18, 90], colors
    ):
        t *= pi / 180
        row = [
            v(
                add(base, span(frame, x - b * u, y, z - b * w)),
                span(frame, cos(t) * u, sin(t), cos(t) * w),
                c,
                0,
                ink,
            )
            for (x, z), (u, w) in zip(outline, normals)
        ]
        if old:
            stitch(old, row)
        if b != 0:
            mid = v(
                add(
                    base,
                    span(
                        frame,
                        sum(x for x, z in outline) / len(outline),
                        y,
                        sum(z for x, z in outline) / len(outline),
                    ),
                ),
                mul(frame[1], sin(t)),
                c,
                0,
                ink,
            )
            stitch(row, [mid] * len(row))
        old = row
