"""Starseed puzzle fittings. Y up, +Z toward the player, local metres."""

import json
from collections import Counter
from itertools import pairwise, product
from math import cos, pi, sin, tau
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
TOP, FACE, CUT, FOOT = "cdb99e", "b8a48e", "8f7a68", "7d6a5c"
SUN, GOLD, BRONZE = "ffe9a8", "d9a04e", "986037"
BARK, WOOD = "7a5638", "9a6844"
X, Y, Z = np.eye(3)
meshes = {}
V = np.array


def unit(a):
    return a / np.linalg.norm(a)


def rgb(a):
    return (
        np.frombuffer(bytes.fromhex(a), dtype="uint8") / 255
        if isinstance(a, str)
        else a
    )


def mix(a, b, t):
    return rgb(a) * (1 - t) + rgb(b) * t


def begin(name):
    global vertices, indices, lookup
    vertices, indices, lookup = [], [], {}
    meshes["int_" + name] = {"vertices": vertices, "indices": indices}


def v(p, n, color, glow=0, ink=0):
    c = rgb(color)
    key = tuple(
        round(float(a), 6)
        for a in (
            *p,
            *unit(n),
            *np.where(c < 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4),
            glow,
            ink,
        )
    )
    if key not in lookup:
        lookup[key] = len(vertices)
        vertices.append(key)
    return lookup[key]


def face(i, j, k, *more):
    a, b, c = V([vertices[t][:6] for t in (i, j, k)])
    d = np.cross((b - a)[:3], (c - a)[:3]) @ (a + b + c)[3:]
    assert abs(d) > 1e-11
    indices.extend((i, j, k) if d > 0 else (i, k, j))
    if more:
        face(i, k, *more)


def band(a, b, close=True):
    for j in range(0 if close else 1, len(a)):
        face(a[j - 1], a[j], b[j], b[j - 1])


def fan(row, center):
    for i in range(len(row)):
        face(center, row[i - 1], row[i])


def rounded(w, h, r, n):
    for i, (x, y) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
        for a in np.linspace(i * pi / 2, (i + 1) * pi / 2, n):
            yield x * (w - r) + r * cos(a), y * (h - r) + r * sin(a), cos(a), sin(a)


def spiral(center, u, t, scale=1, steps=81):
    """Archimedean relief. The two edges meet the bed and the crown catches the light."""
    z = np.cross(u, t)
    prev = None
    for i in range(steps + 1):
        f = (i / steps) ** 0.82
        a, r = 1.04 - tau * 3 * f, 0.043 + 0.397 * f
        ray = cos(a) * u + sin(a) * t
        tangent = unit(0.397 * ray + 3 * tau * r * (sin(a) * u - cos(a) * t))
        across = np.cross(z, tangent)
        p = center + scale * r * ray

        def edge(d, p=p):
            return v(p + 0.034 * scale * d, z + d * 0.76, "ffd583", 0.13)

        row = [edge(-across), v(p + 0.014 * scale * z, z, SUN, 0.21), edge(across)]
        if prev:
            band(prev, row, False)
        prev = row
        if i in (0, steps):
            cap = (
                [row[0]]
                + [
                    edge(-cos(b) * across + (-1 if not i else 1) * sin(b) * tangent)
                    for b in np.linspace(0, pi, 7)[1:-1]
                ]
                + [row[2]]
            )
            for j in range(1, len(cap)):
                face(row[1], cap[j - 1], cap[j])


def block():
    begin("block")
    # Build the eight spherical patches and all twelve rolls on a common lattice.
    a, r, n = 0.804, 0.146, 4
    center = 0.95 * Y

    def stone(base, d):
        normal = unit(d)
        p = base + r * normal
        shade = max(0, min(1, (p[1] + 0.81) / 1.62))
        c = mix(FOOT, "e1cdb0", shade**0.66)
        if p[1] < -0.8:
            c = mix(c, "68534b", (-0.8 - p[1]) * 3)
        # One soft bruise cut into the lower left corner.
        chip = max(0, 1 - np.linalg.norm(p - [-0.91, -0.788, 0.897]) / 0.15)
        return v(center + p - 0.05 * chip * normal, normal, mix(c, CUT, chip), ink=1)

    for s in product((-1, 1), repeat=3):
        s = V(s)
        ids = {
            (i, j): stone(a * s, s * [i, j, n - i - j])
            for i in range(n + 1)
            for j in range(n + 1 - i)
        }
        for (i, j), corner in ids.items():
            if i + j < n:
                face(corner, ids[i + 1, j], ids[i, j + 1])
            if i + j < n - 1:
                face(ids[i + 1, j], ids[i + 1, j + 1], ids[i, j + 1])
    for u, t, z in ((X, Y, Z), (Y, Z, X), (Z, X, Y)):
        for x, y in product((-1, 1), repeat=2):
            prev = None
            for i in range(n + 1):
                row = [
                    stone(a * (u * x + t * y + z * k), u * x * i + t * y * (n - i))
                    for k in np.linspace(-1, 1, 4)
                ]
                if prev:
                    band(prev, row, False)
                prev = row
    for z in (Z, X, -Z, -X, Y, -Y):
        t = Y if z[1] == 0 else -z[1] * Z
        u = np.cross(t, z)
        outer = [
            stone(a * (u * x + t * y + z), z)
            for x, y in [
                (1, 1),
                (1 / 3, 1),
                (-1 / 3, 1),
                (-1, 1),
                (-1, 1 / 3),
                (-1, -1 / 3),
                (-1, -1),
                (-1 / 3, -1),
                (1 / 3, -1),
                (1, -1),
                (1, -1 / 3),
                (1, 1 / 3),
            ]
        ]
        if z[1]:
            fan(outer, v(center + z * 0.95, z, TOP if z[1] > 0 else FOOT, ink=1))
            continue
        # Flush outer lip, chamfered inner shadow, flat inset and raised gilding.
        for w, rad, depth, c, slope in [
            (0.655, 0.195, 0.955, FACE, 0),
            (0.623, 0.17, 0.954, "dfc9a7", -0.19),
            (0.585, 0.15, 0.911, "79604f", -0.6),
            (0.553, 0.14, 0.91, CUT, 0),
        ]:
            row = [
                v(
                    center + u * x + t * y + z * depth,
                    z + slope * (u * nx + t * ny),
                    mix(c, TOP, max(y, 0) * 0.24),
                    ink=1,
                )
                for x, y, nx, ny in rounded(w, w, rad, 3)
            ]
            row = row[1:] + row[:1]
            band(outer, row)
            outer = row
        fan(outer, v(center + 0.91 * z, z, "a58d76", ink=1))
        spiral(center + 0.9102 * z, u, t)
    prev = None
    for x, y, w in [
        (-0.79, -0.535, 0.001),
        (-0.758, -0.586, 0.01),
        (-0.748, -0.637, 0.012),
        (-0.735, -0.69, 0.011),
        (-0.718, -0.738, 0.008),
        (-0.682, -0.804, 0.001),
    ]:
        row = [
            v(
                center
                + X * (x + d * w)
                + Y * y
                + Z * (0.951 + 0.045 * (a + min(x, y))),
                Z,
                "715949",
            )
            for d in [-1, 1]
        ]
        if prev:
            band(prev, row, False)
        prev = row


def turn(profile, n, ink=1, tilt=0):
    """Turn a profile including its poles, with a soft longitudinal wash."""
    t = Y * cos(tilt) + Z * sin(tilt)
    z = Z * cos(tilt) - Y * sin(tilt)
    prev = None
    for r, h, c, s in profile:
        if r == 0:
            pole = v(h * t, s * t, c, ink=ink)
            if prev:
                fan(prev, pole)
            continue
        row = []
        for a in np.arange(n) * tau / n:
            u = cos(a) * X + sin(a) * z
            tint = mix(c, SUN, 0.15 * max(0, cos(2 * a + 1)) ** 4)
            if tilt and h > 0.754:
                tint = mix(
                    c,
                    "ffdfb5",
                    0.9
                    * max(
                        max(0, unit(u + s * t) @ unit(V([-0.65, 0.75, -0.35]))) ** 19,
                        max(0, unit(u + s * t) @ unit(V([0.65, 0.75, 0.38]))) ** 16,
                    ),
                )
            row.append(v(h * t + r * u, u + s * t, tint, ink=ink))
        if prev:
            band(prev, row)
        else:
            fan(row, pole)
        prev = row


def plate(hold):
    begin("plate_hold" if hold else "plate")
    turn(
        [
            (0, 0, FOOT, -1),
            (0.778, 0, FOOT, -1),
            (0.8, 0.02, FOOT, 0),
            (0.8, 0.08, CUT, 0),
            (0.794, 0.094, FACE, 1),
            (0.78, 0.1, CUT if hold else FACE, 8),
            (0, 0.1, FACE, 1),
        ],
        44,
        0,
    )
    if not hold:
        return
    # Eleven distinct kerbs. The gaps show the bed of the stone.
    bounds = [0, 4, 7, 12, 16, 20, 25, 28, 32, 37, 41, 44]
    for i, (start, h) in enumerate(pairwise(bounds)):
        prev = None
        for j in range(start, h + 1):
            end = j in (start, h)
            a = (j + (0.036 if j == start else -0.036 if j == h else 0)) * tau / 44
            u = X * cos(a) + Z * sin(a)
            row = [
                v(
                    r * u + y * Y,
                    Y + u * s,
                    CUT if end else mix(c, FACE, 0.06 * (i % 4)),
                )
                for r, y, c, s in [
                    (0.568, 0.1, CUT, -0.7),
                    (0.593, 0.11, TOP, 0),
                    (0.767, 0.11, "e5ceb3", 0),
                    (0.78, 0.1, FACE, 1),
                ]
            ]
            if end:
                # Bevel the joint down to its bed on both ends of the kerb.
                edge = a + (-0.004 if j == start else 0.004)
                b = X * cos(edge) + Z * sin(edge)
                inset = [
                    v(r * b + 0.1 * Y, Y, FOOT) for r in (0.568, 0.593, 0.767, 0.784)
                ]
                band(inset, row, False)
            if prev:
                band(prev, row, False)
            prev = row
    prev = None
    for w, r, h, c in [
        (0.4, 0.106, 0.1, BRONZE),
        (0.39, 0.106, 0.12, GOLD),
        (0.348, 0.095, 0.12, GOLD),
        (0.342, 0.09, 0.118, SUN),
        (0.32, 0.08, 0.118, SUN),
        (0.313, 0.077, 0.116, BRONZE),
        (0.301, 0.075, 0.116, CUT),
    ]:
        row = [
            v(x * X - y * Z + h * Y, Y, c, 0.075 if c in (SUN, GOLD) else 0)
            for x, y, _, _ in rounded(w, w, r, 4)
        ]
        if prev:
            band(prev, row)
        prev = row
    fan(prev, v(0.116 * Y, Y, CUT))
    spiral(0.1162 * Y, X, -Z, 0.59, 66)


def tube(path, widths, guide, sides=8, ink=1, colors=("50372c", BARK, "b8804e")):
    """Transport a painted cross section along a taper. Both ends are buried."""
    prev = None
    for i, (p, r) in enumerate(zip(path, widths)):
        d = unit(path[min(i + 1, len(path) - 1)] - path[max(0, i - 1)])
        t = unit(np.cross(guide, d))
        guide = np.cross(d, t)
        row = []
        for a in np.arange(sides) * tau / sides:
            q = t * cos(a) + guide * sin(a)
            light = sin(a + 0.39)
            c = mix(colors[1], colors[2 if light > 0 else 0], abs(light) ** 2)
            row.append(v(p + r * q, q, c, ink=ink))
        if prev:
            band(prev, row)
        else:
            fan(row, v(p, -d, BARK, ink=ink))
        prev = row
    fan(prev, v(p, d, BARK, ink=ink))


def roots():
    begin("block_root")

    # Two shallow sweeps curl into the quarter-rounds. Keep the tile envelope
    # by sinking the back of each root in the stone, even at the knot.
    def root(u, t, z, phase):
        # Unroll three neighbouring faces and both rounded corners to one strip.
        # Every cross-section of the vine follows the surface underneath, even
        # where the two roots cross. Their tips disappear into the bevel.
        prev = None
        for i in range(41):
            s = i / 40
            if i <= 10 or i >= 30:
                q = u if i <= 10 else -u
                p = q * 0.804 + z * (0.804 - 0.157 * min(abs(i - 10), abs(i - 30)))
            elif i <= 15 or i >= 25:
                a = (i - 10 if i <= 15 else i - 20) * pi / 10
                q = u * cos(a) + z * sin(a)
                p = (u if i <= 15 else -u) * 0.804 + z * 0.804
            else:
                q = z
                p = z * 0.804 + u * (20 - i) * 0.1608
            w = 0.009 + 0.071 * max(0, sin(s * pi)) ** 0.6
            height = 0.732 + 0.061 * sin(s * 17 + phase) + 0.034 * cos(s * 8 + phase)
            h = 0.0067 if phase else 0.005
            row = []
            for a in np.linspace(-1.76, 1.76, 7):
                b = height + w * sin(a)
                # Slide the outer edge onto the next bevel, compressing only
                # the depth of the round section to keep the tile clearance.
                edge = max(0, b - 0.804) / 0.146
                radial = q * cos(edge) + t * sin(edge)
                depth = (
                    0.146
                    - 0.006
                    + h * cos(a)
                    + 0.009 * cos(a)
                    - 0.033 * max(0, 1 - min(i, 40 - i) / 2)
                )
                p0 = 0.95 * Y + p + t * min(b, 0.804) + radial * depth
                normal = radial * cos(a) + (t * cos(edge) - q * sin(edge)) * sin(a)
                c = mix("503225", "b27b4f", max(0, cos(a - 0.29)) ** 1.4)
                row.append(v(p0, normal, c))
            if prev:
                band(prev, row, False)
            prev = row

    root(X, Y, Z, 0)
    root(Z, -X, Y, 2)
    # A branch joint and folded leaf blades on the upper rail.
    for x, y in [(0.292, -0.028), (0.215, -0.20), (-0.012, -0.175)]:
        stem = V([-0.692, 1.705, 0.951])
        d = X * x + Y * y
        b = unit(np.cross(Z, d))
        old = None
        for f, w in [
            (0, 0.003),
            (0.24, 0.052),
            (0.48, 0.07),
            (0.76, 0.045),
            (1, 0.001),
        ]:
            p = stem + d * f + Y * (0.036 * sin(pi * f)) + Z * (0.0005 * sin(pi * f))
            row = [
                v(
                    p + b * w * k + Z * (0.008 if k == 0 else 0.003),
                    Z + k * b * 0.56,
                    mix(("7a9746", "c6d76e", "839b4b")[k + 1], "566331", (1 - f) * 0.6),
                )
                for k in (-1, 0, 1)
            ]
            if old:
                band(old, row, False)
            old = row
    path = []
    for a in np.linspace(0, tau, 9):
        path.append(V([-0.692 + 0.081 * cos(a), 1.705 + 0.065 * sin(a), 0.933]))
    tube(path, [0.026] * len(path), Z, 6, 0, ("563424", "98693f", "d29b59"))


def switch(on):
    begin("switch_on" if on else "switch")
    turn(
        [
            (0, 0, FOOT, -1),
            (0.27, 0, FOOT, -1),
            (0.3, 0.045, CUT, 0),
            (0.29, 0.144, FACE, 0.3),
            (0.245, 0.262, TOP, 0.56),
            (0.177, 0.326, FACE, 0.48),
            (0.205, 0.47, BARK, 0.08),
            (0.191, 0.596, BARK, 1),
            (0, 0.602, FOOT, 1),
        ],
        16,
    )
    for a in np.arange(4) * pi / 2 + 0.78:
        u = cos(a) * X + sin(a) * Z
        b = np.cross(Y, u)
        tube(
            [
                h * Y + r * u + k * b
                for h, r, k in [
                    (0.264, 0.137, -0.04),
                    (0.318, 0.151, -0.04),
                    (0.36, 0.18, -0.015),
                    (0.43, 0.198, 0.012),
                    (0.53, 0.214, 0.04),
                    (0.628, 0.202, 0.057),
                    (0.69, 0.18, 0.06),
                    (0.748, 0.142, 0.055),
                ]
            ],
            [0.045, 0.066, 0.073, 0.088, 0.078, 0.053, 0.037, 0.013],
            u,
            7,
            0,
        )
    pale, mid, dark = (
        ("ffd36b", "ffb347", "d98a2c") if on else ("d8f4ff", "8fcaf0", "4f8fcc")
    )

    def shard(center, d, r, h, angle):
        t = unit(d)
        u = unit(np.cross(t, Z))
        z = np.cross(u, t)
        n = 6
        glow = 0.78 if on else 0.26
        dirs = [u * cos(a) + z * sin(a) for a in np.arange(n) * tau / n + angle]
        rings = []
        for y, w in [
            (0, 0.64),
            (0.21, 0.955),
            (0.69, 1),
            (0.713, 0.969),
            (0.975, 0.28),
            (1, 0.14),
        ]:
            row = []
            for i, a in enumerate(dirs):
                for j in [-1, 1]:
                    neighbor = dirs[(i + j) % n]
                    q = 0.93 * a + 0.07 * neighbor
                    k = y + (0.055 * (a @ X) if 0.65 < y < 0.75 else 0)
                    slope = 1.17 if y > 0.7 else -0.12
                    color = [mid, dark, pale, mid, dark, pale][(i + (j < 0) * 5) % n]
                    c = (
                        mix(dark, color, min(1, 0.12 + y * 1.45))
                        if y < 0.7
                        else mix(color, pale, 0.55 if y < 0.98 else 0.94)
                    )
                    row.append(
                        v(
                            center + h * k * t + w * r * q,
                            unit(a + neighbor) + slope * t,
                            c,
                            glow,
                            1,
                        )
                    )
            if rings:
                band(rings[-1], row)
            rings.append(row)
        fan(rings[0], v(center, -t, dark, glow, 1))
        fan(rings[-1], v(center + t * h, t, pale, glow, 1))

    shard(0.56 * Y, Y, 0.202, 0.84, 0.21)
    shard(0.53 * Y + 0.085 * X + 0.082 * Z, Y + 0.44 * X + 0.17 * Z, 0.105, 0.49, 0.53)
    shard(
        0.509 * Y - 0.076 * X - 0.045 * Z, Y - 0.53 * X - 0.18 * Z, 0.099, 0.398, 0.11
    )


def lever():
    begin("lever")
    # From the outside foot to the dark floor of the slot. No face across the opening.
    prev = None
    for x, z, r, y, c, s in [
        (0.245, 0.273, 0.111, 0, FOOT, -1),
        (0.28, 0.297, 0.127, 0.038, FOOT, 0),
        (0.275, 0.292, 0.124, 0.094, FACE, 0.18),
        (0.259, 0.277, 0.12, 0.16, FACE, 0.42),
        (0.23, 0.249, 0.107, 0.194, TOP, 1.5),
        (0.199, 0.232, 0.092, 0.2, TOP, 9),
        (0.119, 0.211, 0.081, 0.2, CUT, 8),
        (0.112, 0.206, 0.077, 0.208, BRONZE, 1),
        (0.099, 0.192, 0.066, 0.216, SUN, 8),
        (0.079, 0.173, 0.056, 0.214, GOLD, 5),
        (0.073, 0.165, 0.051, 0.19, BRONZE, -0.32),
        (0.072, 0.163, 0.05, 0.13, "4a3427", -0.4),
    ]:
        row = [
            v(
                px * X + pz * Z + Y * y,
                (X * nx + Z * nz) * (-1 if s < 0 and y else 1) + Y * abs(s)
                if y
                else -Y,
                c,
                ink=1,
            )
            for px, pz, nx, nz in rounded(x, z, r, 5)
        ]
        if prev:
            band(prev, row)
        else:
            fan(row, v(0 * Y, -Y, FOOT, ink=1))
        prev = row
    fan(prev, v(0.13 * Y, Y, "402d25", ink=1))
    begin("lever_arm")
    profile = [
        (0, -0.1, FOOT, -1),
        (0.057, -0.1, "573827", -0.1),
        (0.055, 0.066, BARK, 0),
        (0.043, 0.26, WOOD, 0.045),
        (0.038, 0.51, "b58053", 0),
        (0.045, 0.635, WOOD, -0.1),
        (0.058, 0.659, BRONZE, -0.5),
        (0.061, 0.672, GOLD, 0),
        (0.063, 0.725, SUN, 0),
        (0.052, 0.74, GOLD, 0.6),
        (0, 0.751, GOLD, 1),
    ]
    turn(profile, 9, tilt=0.45)
    ball = [(0, 0.705, "a8403c", -1)]
    for a in np.linspace(-pi / 2, pi / 2, 10)[1:-1]:
        c = mix("ff7f6d", "a73a38", max(0, -sin(a)) ** 2)
        ball.append((0.119 * cos(a), 0.824 + 0.119 * sin(a), c, sin(a) / cos(a)))
    turn(ball + [(0, 0.943, "ffad86", 1)], 19, tilt=0.45)


def check(vs, idx):
    # The packer snaps positions to this grid. Check after rounding, including
    # joints where consecutive profiles have different colours.
    points = [tuple(round(x * 16384) for x in vertex[:3]) for vertex in vs]
    edges = Counter()
    for i, j, k in zip(idx[::3], idx[1::3], idx[2::3]):
        a, b, c = points[i], points[j], points[k]
        assert any(np.cross(V(b) - a, V(c) - a)), "zero area after packing"
        assert vs[i][-1] == vs[j][-1] == vs[k][-1]
        if vs[i][-1]:
            edges.update([(a, b), (b, c), (c, a)])
    assert all(edges[q, p] == count for (p, q), count in edges.items()), "open ink hull"


def main():
    block()
    roots()
    plate(False)
    plate(True)
    switch(False)
    switch(True)
    lever()
    for (name, m), budget in zip(
        meshes.items(), [1400, 700, 500, 900, 700, 700, 500, 300], strict=True
    ):
        vs, idx = m["vertices"], m["indices"]
        print(name, len(idx) // 3, "ink", sum(vs[i][-1] for i in idx[::3]), flush=True)
        check(vs, idx)
        assert len(idx) // 3 <= 1.6 * budget
        if name == "int_block":
            assert min(p[1] for p in vs) == 0 and max(p[1] for p in vs) == 1.9
        if name.startswith("int_block"):
            assert np.max(np.abs(V(vs)[:, [0, 2]])) <= 0.96
    with TemporaryDirectory() as tmp:
        src = Path(tmp) / "mesh.json"
        src.write_text(json.dumps(meshes))
        run(
            ["node", Path(__file__).with_name("pack.mjs").resolve(), src],
            cwd=ROOT,
            check=True,
        )
    assert (ROOT / "assets/models/kit_puzzle_pieces.glb").stat().st_size < 250000


if __name__ == "__main__":
    main()
