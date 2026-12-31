"""Captain Pinch’s furniture. Metres, +Y up and +Z forward. Surface helpers adapted from tools/art/sled."""

import itertools
import json
import subprocess
import tempfile
from collections import Counter
from math import cos, hypot, pi, sin, sqrt, tau
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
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


W, L, D, B, G, H = "9a6844", "c08a5a", "5e3c28", "a86930", "d9a94a", "ffe399"
C, R, P, F = "f07f6c", "b84440", "ffb18a", "fff1d8"
T, U = "d9bf8c", "b8965f"


def gold(a):
    return mix(G, H, 0.08 + 0.92 * max(0, cos(5 * a + 0.3)) ** 5)


def wood(a):
    return mix(W, L, 0.22 + 0.22 * sin(3 * a) + 0.10 * cos(a * 9))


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


def rod(p, q, r, c, n=7, ink=0):
    axis = norm(sub(q, p))
    sweep([p, q], [(r, r)] * 2, [c, c], n, ink, ref=Z if abs(axis[2]) < 0.8 else Y)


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


def plank(x, y, z, w, h, d, colors=(D, W, W, L), bevel=0.012, ink=0, front=False):
    if front:
        h, d = d, h
    a, b = w / 2, d / 2
    k = min(a * 0.4, b * 0.4, bevel * 1.4)
    shape = [
        (-a + k, -b),
        (a - k, -b),
        (a, -b + k),
        (a, b - k),
        (a - k, b),
        (-a + k, b),
        (-a, b - k),
        (-a, -b + k),
    ]
    axis = (X, Z, Y) if front else (X, Y, Z)
    slab(shape, sub((x, y, z), mul(axis[1], h / 2)), axis, h, bevel, colors, ink)


def lamp():
    start("lh_lamp")
    turn(
        48,
        [
            (0, 0, -90, D),
            (0.68, 0, -80, D),
            (0.716, 0.025, -28, W),
            (0.72, 0.058, 10, wood),
            (0.699, 0.08, 55, L),
            (0.628, 0.084, 75, D),
            (0.628, 0.084, -10, B),
            (0.633, 0.107, 12, gold),
            (0.614, 0.123, 45, G),
            (0.59, 0.123, 75, D),
            (0.59, 0.123, 0, D),
            (0.59, 0.17, -10, wood),
            (0.665, 0.192, -55, W),
            (0.67, 0.216, 15, L),
            (0.642, 0.23, 50, D),
            (0.642, 0.23, -38, B),
            (0.684, 0.25, -25, G),
            (0.684, 0.274, 23, gold),
            (0.665, 0.297, 65, H),
            (0.61, 0.297, 88, G),
            (0.554, 0.288, 90, B),
            (0, 0.298, 90, D),
        ],
        ink=1,
    )
    # bell, rolled edge, under-eave and finial
    turn(
        48,
        [
            (0, 1.181, -90, B),
            (0.6, 1.181, -75, B),
            (0.647, 1.178, -50, gold),
            (0.663, 1.198, 8, H),
            (0.663, 1.198, -60, R),
            (0.695, 1.195, -54, R),
            (0.718, 1.216, -15, C),
            (0.718, 1.241, 24, P),
            (0.697, 1.261, 66, C),
            (0.65, 1.265, 84, R),
            (0.65, 1.265, 75, C),
            (0.5, 1.295, 73, C),
            (0.342, 1.352, 62, C),
            (0.238, 1.417, 53, C),
            (0.17, 1.47, 46, P),
            (0.105, 1.483, 84, C),
            (0, 1.483, 90, R),
        ],
        ink=1,
    )
    # Brass fillets on the bell echo the four cage uprights.
    for a in angles(4):
        points = [
            (r * sin(a), y, r * cos(a))
            for r, y in [
                (0.648, 1.264),
                (0.5, 1.295),
                (0.342, 1.352),
                (0.238, 1.417),
                (0.17, 1.47),
                (0.095, 1.484),
            ]
        ]
        sweep(points, [(0.009, 0.007)] * 6, [G, G, H, G, G, B], 6, 0, Y)
    turn(20, [(0.115, 1.46, 0, B), (0.116, 1.484, 20, gold), (0.055, 1.504, 75, H), (0.044, 1.52, 10, B)])
    oval((0, 1.54, 0), (0.064, 0.06, 0.064), lambda d: mix(G, H, max(0, d[1])), 16, 7, ink=1)
    for i in range(4):
        a = (i + 0.5) * pi / 2

        def pt(r, h, a=a):
            return (sin(a) * r, h, cos(a) * r)

        curve = [
            (0.612, 0.27, 0.036),
            (0.602, 0.35, 0.035),
            (0.61, 0.415, 0.027),
            (0.651, 0.528, 0.025),
            (0.672, 0.66, 0.024),
            (0.674, 0.786, 0.024),
            (0.656, 0.93, 0.025),
            (0.611, 1.063, 0.027),
            (0.60, 1.132, 0.035),
            (0.614, 1.2, 0.036),
        ]
        sweep(
            [pt(r, h) for r, h, w in curve],
            [(w, w) for r, h, w in curve],
            lambda i, a: gold(a),
            8,
            1,
            ref=pt(1, 0),
        )
        for y, s in [(0.286, 1), (1.192, -1)]:
            turn(
                10,
                [
                    (0.06, 0, 0, B),
                    (0.06, 0.045, 15, gold),
                    (0.043, 0.061, 45, G),
                    (0.04, 0.095, 0, B),
                    (0.045, 0.1, 30, H),
                    (0.027, 0.111, 70, G),
                ],
                pt(0.607, y),
                frame=(X, mul(Y, s), Z),
            )
    start("lh_lamp_glass")
    from math import atan2

    # Fresnel ridges catch a narrow vertical reflection through the keeper's warm daylight tint.
    amber, light, hot = "e8c98a", "f4ecd2", "fffff4"

    def reflection(a):
        return mix("9eeaff", "ffffff", max(0, cos(4 * a - 1.26)) ** 4)

    def rim(a):
        return mix("cfe3d6", hot, max(0, cos(4 * a - 1.26)) ** 4)

    lens = [(0, -0.44, -90, B), (0.242, -0.44, -66, G)]
    for i, (r, y, h) in enumerate(
        [
            (0.336, -0.368, 0.065),
            (0.412, -0.248, 0.054),
            (0.45, -0.147, 0.048),
            (0.456, 0, 0.099),
            (0.45, 0.147, 0.048),
            (0.412, 0.248, 0.054),
            (0.336, 0.368, 0.065),
        ]
    ):
        lens += [
            (r, y - h * 0.25, 39, reflection),
            (r - 0.01, y + h * 0.71, 70, rim),
            (r - 0.055, y + h, -23, amber),
        ]
    lens += [(0.242, 0.44, 66, G), (0, 0.44, 90, B)]
    turn(20, lens, glow=0.15)
    # Let the narrow bright streaks catch sky light instead of the amber ground.
    for j, vertex in enumerate(vertices):
        x, y, z, nx, ny, nz, *paint = vertex
        if abs(y) >= 0.439 or ny < 0:
            continue
        k = max(0, cos(4 * atan2(x, z) - 1.26)) ** 4
        paint[-2] += 0.75 * k
        vertices[j] = (x, y, z, *norm((nx, ny + k * 2, nz)), *paint)
    first_eye = len(vertices)
    for a in angles(4):
        normal = (sin(a), 0, cos(a))
        turn(
            14,
            [
                (0.158, 0.381, -10, B),
                (0.158, 0.465, 15, gold),
                (0.139, 0.477, 66, H),
                (0.112, 0.481, 68, B),
                (0.096, 0.495, 54, "c4f7ff"),
                (0, 0.516, 90, light),
            ],
            frame=((cos(a), 0, -sin(a)), normal, Y),
            glow=0.48,
        )

    # Glints sit on the shallow cone of each bull’s-eye.
    for a in angles(4):
        frame = ((cos(a), 0, -sin(a)), (sin(a), 0, cos(a)), Y)
        points = []
        for u, w in [(-.066, .033), (-.047, .064), (-.022, .069), (-.037, .045), (-.058, .021)]:
            depth = .517 - hypot(u, w) * .21875
            points.append(v(span(frame, u, depth, w), Y, hot, .92))
        face(*points)
    for j in range(first_eye, len(vertices)):
        x, y, z, nx, ny, nz, *paint = vertices[j]
        if hypot(x, z) > 0.5:
            vertices[j] = (x, y, z, *norm((nx, ny + 2.0, nz)), *paint)


def radial(a, r, y):
    return sin(a) * r, y, cos(a) * r


def tread(a, y, i, below=False):
    r = 0.915
    outline = [(r * sin(t), r * cos(t)) for t in [0.262, 0.19, 0.10, 0, -0.10, -0.19, -0.262]]
    outline += [
        (-0.246, 0.862),
        (-0.247, 0.82),
        (-0.03, 0.068),
        (0.03, 0.068),
        (0.247, 0.82),
        (0.246, 0.862),
    ]
    top = "c58d5c" if i % 2 else "dda46c"
    if below:
        top = mix(top, D, 0.07 + 0.16 * i)
    slab(
        outline,
        (0, y - 0.096, 0),
        ((cos(a), 0, -sin(a)), Y, (sin(a), 0, cos(a))),
        0.096,
        0.018,
        (D, W, L, top),
        not below,
    )


def post(x, z, h, n=10, r=0.074):
    p = [
        (0, 0, -90, D),
        (1.22, 0, -35, D),
        (1.25, 0.045, 12, W),
        (1, 0.1, 43, L),
        (0.74, 0.18, 12, W),
        (0.77, h - 0.31, -5, wood),
        (1.03, h - 0.25, -27, L),
        (1.01, h - 0.21, 19, W),
        (0.81, h - 0.2, 10, D),
        (0.81, h - 0.2, 0, B),
        (0.85, h - 0.103, 0, gold),
        (1.08, h - 0.095, -20, H),
        (1.02, h - 0.075, 30, G),
        (0, h - 0.075, 90, B),
    ]
    turn(n, [(k * r, t, el, c) for k, t, el, c in p], (x, 0, z), 1)
    oval((x, h - 0.024, z), (r * 1.11,) * 3, lambda d: mix(B, H, 0.58 + 0.42 * d[1]), n, 6, ink=1)


def stair():
    start("lh_stair")
    turn(
        20,
        [
            (0, 0, -90, D),
            (0.18, 0, 0, D),
            (0.177, 0.074, 20, wood),
            (0.119, 0.143, 40, L),
            (0.108, 0.21, 4, W),
            (0.108, 2.85, 0, wood),
            (0.135, 2.91, -22, W),
            (0, 2.91, 90, D),
        ],
        ink=1,
    )
    for i in range(10):
        a = -0.35 + 0.6 * i
        y = 0.272 * (i + 1)
        tread(a, y, i)
        h = min(0.72, 2.794 - y)
        profile = [
            (0.046, 0, 0, D),
            (0.049, 0.06, 25, G),
            (0.033, 0.10, 30, H),
            (0.023, 0.22, 9, W),
            (0.023, 0.61, 0, L),
            (0.038, 0.65, -34, B),
            (0.041, 0.671, 5, gold),
            (0.031, 0.7, 18, H),
        ]
        turn(
            8,
            [(r, s * h / 0.72, t, c) for r, s, t, c in profile] + [(0.028, h, 0, B)],
            radial(a, 0.825, y - 0.004),
        )
    # A turned socket where the centre post meets the warm-lit opening.
    turn(
        20,
        [
            (0.105, 2.724, 0, D),
            (0.12, 2.742, -25, W),
            (0.133, 2.807, -10, L),
            (0.169, 2.823, -52, G),
            (0.172, 2.838, 0, B),
        ],
    )

    # The rail climbs to the underside of the coaming. Last two spindles shorten to meet it.
    def rail(t):
        return radial(-0.35 + t * 0.6, 0.825, min(0.992 + 0.272 * t, 2.789))

    path = [rail(i / 6) for i in range(55)]
    sweep(path, [(0.042, 0.048)] * len(path), lambda i, a: mix(R, P, 0.59 + 0.33 * cos(a)), 10, 1, Y)
    oval(path[0], (0.068,) * 3, gold_ball, 12, 6, ink=1)
    turn(
        48,
        [
            (0.846, 2.787, -145, D),
            (0.87, 2.747, -48, W),
            (0.927, 2.747, -82, L),
            (0.968, 2.765, -24, W),
            (0.977, 2.798, -6, D),
            (0.973, 2.816, 22, G),
            (0.938, 2.84, 48, L),
            (0.936, 2.998, 0, W),
            (0.846, 2.998, 90, W),
            (0.846, 2.787, 180, D),
        ],
        ink=1,
    )
    turn(
        48,
        [
            (0.85, 2.756, -165, W),
            (0.834, 2.8, -165, "c4692d"),
            (0.786, 2.829, -117, "f39832"),
            (0.625, 2.836, -94, "ffcf79"),
            (0, 2.836, -90, "ffaf47"),
        ],
        glow=0.31,
    )


def gold_ball(d):
    return mix(B, H, 0.58 + 0.42 * d[1])


def hawser(path, r, n=6):
    # Every other ring is offset by one strand. The seam spirals along the rope.
    old = None
    for i, p in enumerate(path):
        axis = norm(sub(path[min(i + 1, len(path) - 1)], path[max(i - 1, 0)]))
        u = norm(cross(axis, Y))
        w = cross(u, axis)

        def strand(j, col, p=p, i=i, u=u, w=w):
            a = tau * (j + i * 0.71) / n
            d = add(mul(u, sin(a)), mul(w, cos(a)))
            return v(add(p, mul(d, r * (1 if j % (n // 2) else 0.87))), d, col)

        row = [[strand(j, c), strand(j + 1, c)] for j, c in enumerate([T] * (n // 2) + [U] * (n // 2))]
        if i:
            for a, b in zip(old, row):
                stitch(a, b, False)
        old = row


def well():
    start("lh_well")
    h = 0.935
    for x in [-h, h]:
        for z in [-h, h]:
            post(x, z, 0.904, 10, 0.079)
        plank(x, 0.055, 0, 0.13, 0.11, 1.9, bevel=0.026)
    plank(0, 0.055, -h, 1.9, 0.11, 0.13, bevel=0.026)
    corners = [(-h, h), (-h, -h), (h, -h), (h, h)]
    for (x, z), (u, w) in itertools.pairwise(corners):
        hawser(
            [
                (x + (u - x) * t, 0.763 - 0.16 * 4 * t * (1 - t), z + (w - z) * t)
                for t in [i / 24 for i in range(25)]
            ],
            0.027,
        )
    for i in range(4):
        a = i * pi / 2
        contour = lambda r, y, t, a=a: add(radial(a, r, y), radial(a + pi / 2, t, 0))
        rows = [
            [v(contour(0.999, y, t), radial(a, -1, 0), c, g) for t in [-1, 1]]
            for y, c, g in [(0, D, 0), (-0.66, "89512e", 0.07), (-1.62, "d28247", 0.3)]
        ]
        for p, q in itertools.pairwise(rows):
            stitch(p, q, False)
    plank(0, 0.003, 0.96, 2, 0.035, 0.08, bevel=0.009)
    for i in range(6):
        tread(-0.48 - 0.6 * i, -0.065 - 0.272 * i, i, True)
    turn(
        16,
        [
            (0.105, -1.62, 0, D),
            (0.105, -0.12, 0, wood),
            (0.128, -0.09, -35, D),
            (0.126, -0.043, 19, G),
            (0.108, -0.026, 62, L),
            (0, -0.026, 90, W),
        ],
    )
    face(*(v((x, -1.62, z), Y, "c67a43", 0.4) for x, z in [(-1, -1), (-1, 1), (1, 1), (1, -1)]))


def coil():
    start("lh_rope")
    # An annular shell. Four lobes on the outside, a softly shaded bore,
    # no internal ink hulls or hidden torus surfaces.
    n = 24
    profile = [(0.215, 0, -104), (0.274, 0, -71)]
    for i in range(4):
        y = 0.052 + 0.089 * i
        profile.extend(
            [
                (0.313, y - 0.034, -41),
                (0.324, y, 0),
                (0.314, y + 0.032, 41),
                (0.281 if i == 3 else 0.306, y + 0.045, 80 if i == 3 else 0),
            ]
        )
    profile.extend(
        [(0.243, 0.374, 106), (0.213, 0.352, 147), (0.205, 0.308, 180), (0.201, 0.062, 180), profile[0]]
    )
    last = None
    for j, (r, y, el) in enumerate(profile):

        def vertex(i, c, r=r, y=y, el=el, j=j):
            a = (i - j * 10 / (len(profile) - 1)) * tau / n
            dr = 0.012 * sin(a * 3 + 10 * y) + 0.009 * cos(2 * a + 18 * y)
            p = radial(a, r + dr, y + 0.011 * sin(2 * a + 6 * y) * min(1, 12 * y))
            t = el * pi / 180
            k = 0.49 if j in (5, 9, 13) else 0.7 if j >= 19 else 0.06
            return v(p, radial(a, cos(t), sin(t)), mix(c, D, k), 0, 1)

        row = [[vertex(i, c), vertex(i + 1, c)] for i, c in enumerate(([T, U] * 13)[:n])]
        if j:
            for a, b in zip(last, row):
                stitch(a, b, False)
        last = row
    # A bight hangs against the front of the stack and settles on the floor.
    path = [
        (0.177, 0.317, 0.193),
        (0.214, 0.289, 0.268),
        (0.239, 0.247, 0.28),
        (0.25, 0.181, 0.281),
        (0.24, 0.103, 0.29),
        (0.212, 0.058, 0.323),
        (0.161, 0.045, 0.351),
        (0.094, 0.045, 0.37),
        (0.042, 0.077, 0.372),
        (0.015, 0.14, 0.37),
        (-0.004, 0.194, 0.366),
        (-0.049, 0.223, 0.362),
        (-0.112, 0.203, 0.347),
        (-0.143, 0.148, 0.343),
        (-0.166, 0.085, 0.338),
        (-0.218, 0.048, 0.322),
        (-0.293, 0.046, 0.288),
    ]
    hawser(path, 0.044, 8)
    end = path[-1]
    axis = norm(sub(end, path[-2]))
    turn(
        10,
        [
            (0.047, -0.085, 0, R),
            (0.049, -0.045, 0, C),
            (0.049, -0.039, 0, P),
            (0.05, -0.003, 0, C),
            (0.043, 0.008, 55, R),
            (0, 0.008, 90, L),
        ],
        end,
        frame=(Y, axis, cross(Y, axis)),
    )


def triangulate(outer, holes):
    code = """import {ShapeUtils, Vector2} from './vendor/three/build/three.core.js';
    const [outer,...holes]=JSON.parse(process.argv[1]).map(loop=>loop.map(p=>new Vector2(...p)));
    console.log(JSON.stringify(ShapeUtils.triangulateShape(outer,holes)))"""
    return json.loads(
        subprocess.check_output(
            [
                "node",
                "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
                "--input-type=module",
                "-e",
                code,
                json.dumps([outer, *holes]),
            ],
            cwd=ROOT,
        )
    )


def hammock():
    start("lh_hammock")

    def at(x, z, d=0):
        return x, 0.447 + 0.495 * z * z + 0.38 * x * x + d, z

    def cloth(x, z, d, c, lower=False):
        return v(at(x, z, d), mul((-0.76 * x, 1, -0.99 * z), -1 if lower else 1), c)

    def width(z):
        return 0.46 - 0.081 * z * z

    for s in (-1, 1):
        z = 1.28 * s
        post(0, z, 1.427, 12, 0.083)
        plank(0, 0.049, z, 0.65, 0.098, 0.176, bevel=0.024, ink=1)
        rod((-0.431, 0.888, s * 0.91), (0.431, 0.888, s * 0.91), 0.041, W, 10, 1)
        for sign in [-1, 1]:
            rod((sign * 0.386, 0.888, s * 0.91), (sign * 0.437, 0.888, s * 0.91), 0.045, G, 9)
        for x in [-0.339, -0.17, 0, 0.17, 0.339]:
            rod((0, 1.236, z), (x, 0.89, s * 0.91), 0.016, T, 6)
    # Central sailcloth panel with a real scalloped depression. Outline is
    # drawn in the bed's plane: +z to the left from the foot of the room.
    half = [
        (0, 0.146),
        (0.058, 0.14),
        (0.073, 0.173),
        (0.092, 0.174),
        (0.105, 0.154),
        (0.097, 0.126),
        (0.14, 0.099),
        (0.172, 0.065),
        (0.195, 0.111),
        (0.167, 0.149),
        (0.153, 0.198),
        (0.164, 0.244),
        (0.198, 0.273),
        (0.228, 0.279),
        (0.211, 0.227),
        (0.232, 0.201),
        (0.261, 0.22),
        (0.278, 0.284),
        (0.307, 0.261),
        (0.327, 0.21),
        (0.32, 0.151),
        (0.291, 0.111),
        (0.252, 0.097),
        (0.212, 0.028),
        (0.186, 0.003),
        (0.256, 0.011),
        (0.299, -0.013),
        (0.322, -0.057),
        (0.277, -0.034),
        (0.184, -0.042),
        (0.258, -0.066),
        (0.284, -0.094),
        (0.295, -0.141),
        (0.246, -0.103),
        (0.159, -0.089),
        (0.222, -0.131),
        (0.237, -0.158),
        (0.241, -0.208),
        (0.195, -0.163),
        (0.124, -0.119),
        (0.068, -0.14),
        (0, -0.147),
    ]
    crab = [(-x, z) for z, x in half] + [(-x, -z) for z, x in half[-2:0:-1]]
    rows = [-0.91, -0.855, -0.75, -0.59, -0.556, -0.53, -0.366, 0.366, 0.53, 0.556, 0.59, 0.75, 0.855, 0.91]
    colors = [R, C, F, R, F, C, F, C, F, R, F, C, R]
    xs = [-1, -0.77, -0.44, 0, 0.44, 0.77, 1]
    for i, (z, q) in enumerate(itertools.pairwise(rows)):
        for lower in [True, False]:
            if i == 6 and not lower:
                continue
            last = None
            for j in range(5 if i == 6 else 2):
                f = j / (4 if i == 6 else 1)
                t = z + (q - z) * f
                row = [
                    cloth(
                        x * width(t),
                        t,
                        -0.069 if lower else 0,
                        mix(colors[i], D, 0.18 if lower else 0.09 * abs(x)),
                        lower,
                    )
                    for x in xs
                ]
                if last:
                    stitch(last, row, False)
                last = row
        for s in [-1, 1]:
            for a, b in itertools.pairwise([z, q] if i != 6 else [-0.366, -0.183, 0, 0.183, 0.366]):
                stitch(
                    *[
                        [
                            v(at(s * width(t), t, d), (s, 0, 0.16 * t), c)
                            for d, c in [(0, colors[i]), (-0.038, colors[i]), (-0.069, R)]
                        ]
                        for t in (a, b)
                    ],
                    False,
                )
    for s in [-1, 1]:
        stitch(
            *[[v(at(x * width(0.91), s * 0.91, d), (0, 0, s), R) for x in xs] for d in [0, -0.069]], False
        )
        path = [at(s * (width(z) - 0.005), z, -0.018) for z in [i * 0.091 for i in range(-10, 11)]]
        sweep(path, [(0.018, 0.022)] * len(path), [C] * len(path), 6, 0, X)
    boundary = (
        [(x * width(0.366), -0.366) for x in xs]
        + [(width(t), t) for t in [-0.183, 0, 0.183]]
        + [(x * width(0.366), 0.366) for x in reversed(xs)]
        + [(-width(t), t) for t in [0.183, 0, -0.183]]
    )
    ring = [cloth(x, z, 0, mix(F, D, 0.09 * abs(x) / width(z))) for x, z in boundary]
    ring.extend(cloth(x, z, 0, "f7d4a9") for x, z in crab)

    def top(a, b, c):
        # Thin triangles along the silhouette must face up even over a fold.
        A, B, C = (vertices[i][:3] for i in (a, b, c))
        indices.extend((a, b, c) if cross(sub(B, A), sub(C, A))[1] > 0 else (a, c, b))

    for tri in triangulate(boundary, [crab]):
        top(*(ring[i] for i in tri))
    inner = [cloth(x, z, -0.027, "ad593d") for x, z in crab]
    for (x, z), (u, w) in zip(crab, crab[1:] + crab[:1]):
        n = (w - z, 0, x - u)
        stitch(
            *[
                [v(at(a, b, d), n, c) for a, b in [(x, z), (u, w)]]
                for d, c in [(0, "c9875b"), (-0.027, "8a452f")]
            ],
            False,
        )
    for tri in triangulate(crab, []):
        top(*(inner[i] for i in tri))
    # Plump pillow and folded quilt sit along the slope of the sling.
    frame = (X, (0, 0.819, 0.574), (0, -0.574, 0.819))
    oval(
        (0, 0.766, -0.69),
        (0.311, 0.105, 0.21),
        lambda d: mix("e5bb91", F, 0.6 + 0.4 * d[1]),
        16,
        7,
        frame,
        0,
    )
    # The quilt has one coral return and a narrow contrasting hem.
    for j, c in enumerate([R, C]):
        old = None
        for i in range(7):
            z = 0.567 + i * 0.049 + 0.013 * j
            row = []
            for k in range(9):
                x = (k - 4) * 0.088
                d = 0.003 + 0.049 * j + 0.038 * sin(i * pi / 6)
                row.append(
                    v(
                        at(x, z, d),
                        (-0.7 * x, 1, -z - 0.38 * cos(i * pi / 6)),
                        F if i in [2, 3] and j else c,
                    )
                )
            if old:
                stitch(old, row, False)
            old = row
    for t in [0.571, 0.866]:
        path = [at(x * 0.071, t, 0.032) for x in range(-5, 6)]
        sweep(path, [(0.045, 0.045)] * 11, [C if t < 0.7 else R] * 11, 8, 0, Y)


def shelf():
    start("lh_shelf")
    arch = [(1.2 * cos(i * pi / 36), 1.6 + 0.12 * sin(i * pi / 36)) for i in range(37)]
    case = [(-1.2, 0.4), (1.2, 0.4)] + arch
    holes = []
    for y in [1.11, 0.57]:
        for i in range(6):
            x = (i - 2.5) * 0.385
            holes.append(
                [(x - 0.165, y), (x + 0.165, y)]
                + [(x + 0.165 * cos(j * pi / 12), y + 0.265 + 0.165 * sin(j * pi / 12)) for j in range(13)]
            )
    front = [v((x, y, 0.30), Z, mix(D, W, 0.52 + 0.15 * y)) for x, y in case + list(itertools.chain.from_iterable(holes))]
    for tri in triangulate(case, holes):
        face(*(front[i] for i in tri))
    for k, hole in enumerate([case, *holes]):
        for p, q in zip(hole, hole[1:] + hole[:1]):
            u, w = sub(q, p)
            normal = mul((w, -u, 0), -1 if k else 1)
            stitch(
                *[
                    [v((x, y, z), normal, c) for x, y in [p, q]]
                    for z, c in [(0.3, L if k else W), (0.276, W)]
                ],
                False,
            )
            stitch(
                *[[v((x, y, z), normal, c) for x, y in [p, q]] for z, c in [(0.276, W), (0.018, D)]], False
            )
        if k:
            m = v((hole[0][0] + 0.165, hole[0][1] + 0.19, 0.018), Z, "a87c58")
            stitch([m] * len(hole), [v((x, y, 0.018), Z, "905e42") for x, y in hole])
    rear = [v((x, y, 0.012), mul(Z, -1), D) for x, y in case]
    for tri in triangulate(case, []):
        face(*(rear[i] for i in tri))
    path = [(1.2, 0.442, 0.29)] + [(x, y, 0.29) for x, y in arch] + [(-1.2, 0.442, 0.29)]
    sweep(path, [(0.026, 0.026)] * len(path), lambda i, a: gold(a), 8, 0, Z)
    plank(0, 0.208, 0.133, 2.4, 0.416, 0.266, (D, D, W, D), 0.022, 1)
    plank(0, 0.427, 0.166, 2.468, 0.068, 0.339, (D, W, W, L), 0.012)
    for y in [0.57, 1.11]:
        plank(0, y - 0.02, 0.294, 2.437, 0.04, 0.07, (B, G, G, H), 0.009)
    for x in [-0.779, 0, 0.779]:
        plank(x, 0.21, 0.281, 0.729, 0.306, 0.045, (D, L, W, W), 0.013, front=True)
        oval((x + 0.261, 0.21, 0.31), (0.035,) * 3, gold_ball, 10, 5)
    for j in range(-3, 4):
        a = 0.342 * j
        oval(
            (0.057 * sin(a), 1.579 + 0.048 * cos(a), 0.304),
            (0.019, 0.055 - 0.002 * abs(j), 0.016),
            lambda d: mix(B, H, 0.56 + 0.34 * d[1]),
            6,
            4,
            ((cos(a), -sin(a), 0), (sin(a), cos(a), 0), Z),
        )


def ship():
    start("lh_ship_glass")
    center = (0, 1.18, 0.205)
    glass, seafoam, light = "539d9b", "91cdbc", "cdf3e7"
    # Opaque half-shell as in the original. The near half is open for the ship.
    barrel = [
        (-0.382, 0.162),
        (-0.376, 0.18),
        (-0.354, 0.19),
        (-0.309, 0.193),
        (0.172, 0.193),
        (0.213, 0.185),
        (0.25, 0.167),
        (0.284, 0.132),
        (0.317, 0.088),
        (0.35, 0.064),
    ]
    for invert in [-1, 1]:
        last = None
        for x, r in barrel:
            row = []
            for j in range(21):
                a = -1.96 + j * 4.36 / 20
                normal = (0, sin(a), -cos(a))
                c = mix(glass, light, 0.36 + 0.29 * sin(a)) if j not in [0, 20] else glass
                row.append(v((x, 1.18 + r * sin(a), 0.205 - r * cos(a)), mul(normal, invert), c, 0.03))
            if last:
                stitch(last, row, False)
            last = row
    frame = (Y, X, Z)
    turn(
        24,
        [
            (0, -0.39, -90, glass),
            (0.165, -0.39, -60, glass),
            (0.187, -0.383, -18, seafoam),
            (0.194, -0.369, 13, light),
            (0.183, -0.354, 44, seafoam),
            (0.172, -0.353, 60, glass),
            (0.16, -0.377, 72, seafoam),
            (0, -0.377, 90, glass),
        ],
        center,
        frame=frame,
    )
    turn(
        20,
        [
            (0, 0.31, -90, glass),
            (0.083, 0.31, -33, glass),
            (0.064, 0.344, -5, seafoam),
            (0.064, 0.421, 0, glass),
            (0.08, 0.427, -34, seafoam),
            (0.082, 0.462, 18, light),
            (0.068, 0.473, 62, seafoam),
            (0, 0.473, 90, glass),
        ],
        center,
        frame=frame,
    )
    for x, y, l in [(-0.278, 0.119, 0.248), (0.007, 0.116, 0.089)]:
        z = 0.205 + sqrt(0.193**2 - y * y)
        oval((x + l / 2, 1.18 + y, z), (l / 2, 0.006, 0.003), "fffdf3", 10, 4, glow=0.46)
    start("lh_ship")
    plank(0, 0.862, 0.20, 1.088, 0.074, 0.4, (D, W, L, L), 0.014, 1)
    for s in [-1, 1]:
        # brackets run into both wall and shelf
        curve = [
            (s * 0.382, 0.56, 0.03),
            (s * 0.382, 0.613, 0.048),
            (s * 0.382, 0.698, 0.085),
            (s * 0.382, 0.75, 0.15),
            (s * 0.382, 0.786, 0.225),
            (s * 0.382, 0.819, 0.319),
        ]
        sweep(curve, [(0.039, 0.03)] * 6, [W, D, W, W, W, L], 8, 1, X)
        plank(s * 0.382, 0.694, 0.023, 0.082, 0.303, 0.05, bevel=0.011)
        x = -0.075 + s * 0.19
        outline = [
            (-0.15, 0),
            (0.15, 0),
            (0.15, 0.163),
            (0.116, 0.132),
            (0.072, 0.115),
            (0, 0.099),
            (-0.072, 0.115),
            (-0.116, 0.132),
            (-0.15, 0.163),
        ]
        # Concave cradle with an arc seated under the glass.
        for a, b in zip(outline, outline[1:] + outline[:1]):
            u, w = sub(b, a)
            stitch(
                *[
                    [v((x + k, 0.895 + y, 0.205 + z), (0, -u, w), W) for z, y in [a, b]]
                    for k in [-0.034, 0.034]
                ],
                False,
            )
        for k in [-1, 1]:
            pts = [v((x + k * 0.034, 0.895 + y, 0.205 + z), mul(X, k), L) for z, y in outline]
            for tri in triangulate(outline, []):
                face(*(pts[i] for i in tri))
    turn(
        14,
        [(0.043, 0.46, 0, D), (0.053, 0.528, 0, W), (0.047, 0.54, 60, L), (0, 0.54, 90, W)],
        center,
        frame=frame,
    )
    # Cross sections of the sea are polylines inside the bottle's circular bore.
    xs = [
        -0.343,
        -0.324,
        -0.294,
        -0.262,
        -0.228,
        -0.18,
        -0.112,
        -0.035,
        0.025,
        0.086,
        0.123,
        0.15,
        0.17,
        0.196,
        0.214,
    ]
    heights = [
        -0.123,
        -0.101,
        -0.092,
        -0.101,
        -0.111,
        -0.105,
        -0.099,
        -0.109,
        -0.107,
        -0.108,
        -0.096,
        -0.074,
        -0.077,
        -0.098,
        -0.115,
    ]
    old = None
    for i, (x, h) in enumerate(zip(xs, heights)):
        r = 0.175 if i in [0, len(xs) - 1] else 0.184
        row = []
        for a, c in [
            (-0.69, "327d8e"),
            (-0.29, "286b7c"),
            (0.27, "327c94"),
            (0.63, "3098a7"),
            (0.77, "58c3be"),
        ]:
            y = -r * cos(a)
            z = r * sin(a)
            row.append(v((x, 1.18 + y, 0.205 + z), (0, y, z), c))
        for z, d, c in [
            (0.095, -0.009, "88ddd4"),
            (0.071, -0.005, "42b1ae"),
            (-0.065, 0, "369ca1"),
            (-0.112, -0.008, "328ea1"),
        ]:
            assert hypot(h + d, z) < r
            row.append(v((x, 1.18 + h + d, 0.205 + z), (0, 1, 0.24), c))
        if i:
            stitch(old, row)
        else:
            stitch(row, [v((x, 1.051, 0.205), mul(X, -1), glass)] * len(row))
        old = row
    stitch(row, [v((x, 1.051, 0.205), X, glass)] * len(row))
    sweep(
        [
            (0.109, 1.07, 0.299),
            (0.129, 1.083, 0.30),
            (0.152, 1.097, 0.30),
            (0.172, 1.095, 0.30),
            (0.18, 1.086, 0.299),
            (0.174, 1.082, 0.30),
        ],
        [(0.004, 0.005), (0.006, 0.006), (0.009, 0.008), (0.009, 0.01), (0.008, 0.009), (0.005, 0.006)],
        [F] * 6,
        7,
        0,
        Z,
    )
    # Round-bellied walnut cutter with a high bow and gilded gunwale
    for j, (x, w, h) in enumerate(
        [
            (-0.266, 0.026, 0.0),
            (-0.238, 0.052, -0.012),
            (-0.161, 0.065, -0.022),
            (-0.048, 0.069, -0.023),
            (0.035, 0.057, -0.015),
            (0.092, 0.038, -0.004),
            (0.133, 0.007, 0.026),
        ]
    ):
        row = []
        for k, y, c, ny in [
            (0, -0.113, D, -1),
            (1, -0.094, W, -0.36),
            (1.12, -0.065, L, 0),
            (1.13, -0.06, D, 0),
            (1.14, -0.055, G, 0),
            (1.12, -0.047, H, 0.65),
            (0, -0.047, L, 1),
            (-1.12, -0.047, W, 0.65),
            (-1, -0.095, D, 0),
        ]:
            row.append(v((x, 1.189 + y + h, 0.205 + w * k), (0, ny, k), c))
        if j:
            stitch(old, row)
        else:
            stitch(row, [v((x, 1.103, 0.205), mul(X, -1), W)] * len(row))
        old = row
    stitch(row, [v((x, 1.134, 0.205), X, W)] * len(row))
    for x, h in [(-0.132, 0.141), (-0.023, 0.103)]:
        rod((x, 1.096, 0.205), (x, 1.18 + h, 0.205), 0.005, D, 7)
    for p, q in [
        ((-0.246, 1.12, 0.205), (-0.132, 1.298, 0.205)),
        ((-0.132, 1.292, 0.205), (-0.023, 1.275, 0.205)),
        ((-0.023, 1.278, 0.205), (0.128, 1.156, 0.205)),
    ]:
        rod(p, q, 0.0026, W, 5)
    for x, y, w, h in [
        (-0.133, 0.076, 0.092, 0.055),
        (-0.138, 0.006, 0.117, 0.079),
        (-0.021, 0.033, 0.09, 0.091),
    ]:
        rod((x - w / 2, 1.18 + y + h / 2, 0.21), (x + w / 2, 1.18 + y + h / 2, 0.21), 0.004, W, 6)
        for j in range(5):
            t = j / 4
            row = []
            for a in [-1, -0.5, 0, 0.5, 1]:
                d = sin(t * pi)
                row.append(
                    v(
                        (
                            x + w * 0.49 * a * (1 - 0.18 * d),
                            1.18 + y + h * (0.5 - t) - 0.006 * t * (1 - a * a),
                            0.212 + 0.032 * d + 0.01 * d * (1 - a * a),
                        ),
                        (a * 0.23, 0.67 * cos(pi * t), 1),
                        mix("c89161", F, 0.54 + 0.46 * d - 0.18 * abs(a)),
                        0.035,
                    )
                )
            if j:
                stitch(old, row, False)
            old = row
    face(
        *(v((x, y, 0.208), Z, "e23930", 0.1) for x, y in [(-0.13, 1.319), (-0.193, 1.308), (-0.13, 1.292)])
    )
    for x in [-0.19, -0.14, -0.09, -0.04]:
        z = 0.277 - 0.8 * (x + 0.09) ** 2
        oval((x, 1.091, z), (0.009, 0.008, 0.004), D, 8, 4)
        oval((x, 1.091, z + 0.002), (0.005, 0.005, 0.003), G, 7, 3)
    # Pinch himself, claws aloft at a tiny wheel
    oval((0.055, 1.15, 0.24), (0.035, 0.026, 0.023), "e54634", 12, 6, glow=0.16)
    for s in [-1, 1]:
        x = 0.055 + s * 0.041
        rod((0.055 + s * 0.02, 1.15, 0.246), (x, 1.175, 0.247), 0.006, "c7392e")
        oval((x, 1.174, 0.249), (0.014, 0.013, 0.012), "ee4936", 8, 4, glow=0.16)
        for k in [-1, 1]:
            oval((x + 0.008 * k, 1.185, 0.249), (0.005, 0.009, 0.007), C, 6, 3)
        oval((0.055 + 0.013 * s, 1.167, 0.254), (0.005, 0.007, 0.004), "3a2a20", 7, 4)
    rod((0.055, 1.126, 0.256), (0.055, 1.143, 0.271), 0.004, D)
    wheel = [(0.055 + 0.016 * cos(a), 1.141 + 0.016 * sin(a), 0.271) for a in angles(10)]
    sweep(wheel, [(0.003, 0.003)] * 10, [G] * 10, 5, 0, Z, True)
    for a in [0, pi / 3, pi * 2 / 3]:
        rod(
            *[(0.055 + s * 0.021 * cos(a), 1.141 + s * 0.021 * sin(a), 0.271) for s in [-1, 1]],
            0.0025,
            G,
            4,
        )


lamp()
stair()
well()
coil()
hammock()
shelf()
ship()
# Close-interaction allowance, KIT.md. The ship and its bottle share one limit.
for key, limit in zip(
    ["lamp", "lamp_glass", "stair", "well", "rope", "hammock", "shelf", "ship"],
    [3500, 900, 3500, 2200, 900, 2200, 1800, 2500],
):
    count = len(meshes["lh_" + key]["indices"]) // 3
    if key == "ship":
        count += len(meshes["lh_ship_glass"]["indices"]) // 3
    assert count <= 1.6 * limit, key
for name, m in meshes.items():
    print(name, len(m["indices"]) // 3, flush=True)
    check(m["vertices"], m["indices"])
with tempfile.TemporaryDirectory() as temp:
    out = Path(temp) / "parts.json"
    out.write_text(json.dumps(meshes))
    subprocess.run(["node", Path(__file__).with_name("pack.mjs"), out], cwd=ROOT, check=True)
