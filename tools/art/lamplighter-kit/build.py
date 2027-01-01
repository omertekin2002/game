"""The Lamplighter kit: bench, round Hollow door, stump door, star door, jetty lamp, log niche. Everything in metres in
the piece's own frame: +Y up, its front to +Z, the origin where js/props-kit.js has it."""

import json
import subprocess
import sys
import tempfile
from math import atan2, cos, hypot, pi, sin, sqrt, tau
from pathlib import Path

import shapes
from shapes import (
    X, Y, Z, add, ball, check, clamp, cushion, frame, lathe, lerp, meshes, mix, moss, mul, norm, rows_of, shell, smooth, spline, start, strip, sub, tube,
)  # fmt: skip

ROOT = Path(__file__).resolve().parents[3]
STONE, SIDE, RECESS, JOINT = "dfc9ab", "c9b192", "aa957d", "857468"   # (the limestone of the brief, #d9cdb4 #c4b698 #a89a80 #8f8078, a shade warmer: the sky greys it)
BRASS, BRIGHT, OLD = "c9a24a", "f0d27a", "8a6428"
NEG, NEG_X = mul(Z, -1), mul(X, -1)


def lime(lo=0.0, hi=0.5, tone=0.0, foot=0.45):
    """limestone: pale where the light falls, its sides a tone lower, its undersides and its foot in the recess tone"""

    def f(p, n):
        c = mix(SIDE, STONE, 0.62 + 0.5 * n[1] + 0.12 * n[2] - tone)
        if n[1] < 0:
            c = mix(c, RECESS, -n[1] * 0.8)
        return mix(RECESS, c, 1 - foot * (1 - smooth(lo, hi, p[1])))

    return f


def brass(lo=None, hi=None):
    """brass: light on its shoulders, dark underneath"""

    def f(p, n):
        k = n[1] * 0.62 + n[2] * 0.3 + n[0] * 0.12
        c = mix(BRASS, BRIGHT, k * 1.15) if k > 0 else mix(BRASS, OLD, -k * 1.25)
        return c

    return f


# ---------------------------------------------------------------- the bench
TEAL, TEAL_DARK, MORTAR = "3f9c92", "2b6f6d", "6f5645"


def sandstone(lo=0.0, hi=0.5, tone=0.0, foot=0.45):
    """the bench's own stone, warmer than the doors': it stands between painted houses, and has to look painted too"""

    def f(p, n):
        worn = 0.16 * sin(7.1 * p[0] + 2.3 * sin(5.3 * p[1] + 1.1)) * sin(8.3 * p[1] + 3.1 * p[2] + 0.7)   # (clouded, as weathered stone is)
        c = mix("bb946a", "ecd0a0", 0.66 + 0.5 * n[1] + 0.12 * n[2] - tone + worn)
        if n[1] < 0:
            c = mix(c, "855e42", -n[1] * 0.8)
        return mix("8c6246", c, 1 - foot * (1 - smooth(lo, hi, p[1])))

    return f


def halved(faces):
    """four-sided faces cut along the diagonal that bends less (the shorter one of two alike), so that left and right match"""
    out = []
    for f in faces:
        g = [p for i, p in enumerate(f) if hypot(*sub(p, f[i - 1])) > 1e-6]
        if len(g) != 4:
            out.append(g)
            continue
        a, b, c, d = g
        cuts = []
        for pair in (((a, b, c), (a, c, d)), ((b, c, d), (b, d, a))):
            n, m = (shapes.cross(sub(q, o), sub(r, o)) for o, q, r in pair)
            cuts.append((round(-shapes.dot(norm(n), norm(m)), 2), round(hypot(*sub(pair[0][0], pair[1][1])) if pair[0][0] == a else hypot(*sub(b, d)), 5), pair))
        out.extend(min(cuts, key=lambda q: q[:2])[2])
    return out


def bench():
    start("kit_bench")
    seat_top, back, half, eye, hole = 0.45, -0.21, 0.06, 0.85, 0.33
    stone = sandstone(0.3, 0.9)
    front, rear = back + half, back - half
    # the back: a half round that runs out into low shoulders, pierced. The Spiral lies on a flat disc; round it the stone comes
    # forward, a little at the top and far down at the shoulders, so that from its end the back leans and stands on a broad foot
    arc = [(0.6 * cos(a), 0.75 + 0.6 * sin(a)) for a in (lerp(0.2, pi - 0.2, i / 20) for i in range(21))]
    right = [(0.604, 0.812), (0.646, 0.772), (0.72, 0.754), (0.81, 0.748), (0.862, 0.727), (0.882, 0.672), (0.882, 0.42)]
    low = [(x, 0.35) for x in (0.5, 0.33, 0.19, 0.06, -0.06, -0.19, -0.33, -0.5)]
    P = arc + [(-x, y) for x, y in right] + [(-x, y) for x, y in low] + right[::-1]
    N = shapes.outline_normals(P)
    H = [atan2(y - eye, x) for x, y in P]
    a0, a1, m = H[0], atan2(low[0][1] - eye, low[0][0]), len(right) + 1
    for i in range(1, m):   # (from the shoulders the hole is gone round evenly, or the stone would fold over itself)
        a = lerp(a0, a1, i / m)
        H[-i], H[20 + i] = a, pi - a
    ring = lambda r, z: [(cos(a) * r, eye + sin(a) * r, z) for a in H]
    swell = lambda y: 0.0 if y < 0.4 else 0.014 + 0.122 * (1 - smooth(0.66, 1.34, y))
    rim = lambda i, z: [(x - n[0] * i, y - n[1] * i, z if z < back else z + swell(y)) for (x, y), n in zip(P, N)]
    rows = [
        ring(hole, front - 0.026), ring(hole + 0.022, front), ring(0.436, front), rim(0.036, front), rim(0, front - 0.034),
        rim(0, rear + 0.028), rim(0.024, rear), ring(hole + 0.022, rear), ring(hole, rear + 0.026),
    ]  # fmt: skip
    rows.append(rows[0])

    def slab(p, n):
        c = stone(p, n)
        r = hypot(p[0], p[1] - eye)
        if r < hole + 0.004:
            return mix(c, "8a6a5a", 0.6)
        if p[2] > back:
            if r < 0.44:   # (the disc lies deeper: shade gathers along its edge)
                c = mix(c, "a07c60", 0.62 if r > 0.4 else 0.18)
            c = mix(c, "8f6c55", 0.55 * (1 - smooth(seat_top, seat_top + 0.2, p[1])))
        return c

    shell(halved(rows_of(rows)), slab, crease=62)
    strip([(cos(a) * 0.543, 0.75 + sin(a) * 0.543, rear) for a in (lerp(0.1, pi - 0.1, i / 20) for i in range(21))], 0.014, NEG, "a67f5b", 0.0015)
    # a slip of teal set in the edge of the back on either side: what one sees of it from its ends
    for s in (-1, 1):
        for grow, c, h in ((0.007, BRASS, 0.0015), (0, TEAL, 0.003)):
            E = [[], []]
            for (x, y), n, k in zip(P[:6], N[:6], (0.002, 0.021, 0.027, 0.025, 0.017, 0.002)):
                z = (front + swell(y) + rear - 0.006) / 2
                for row, v in zip(E, (-1, 1)):
                    row.append((s * (x + n[0] * h), y + n[1] * h, z + v * (k + grow)))
            shell(rows_of(E, False), c, ink=0, facing=(s, 0.3, 0))
    # the seat: edges worn round, a slight dip where people sit
    S, w, d, r = [], 0.9, 0.275, 0.032
    for x, k in ((-w, 0.024), (-w + 0.026, 0), (-0.38, 0), (0, 0), (0.38, 0), (w - 0.026, 0), (w, 0.024)):
        dip = 0.014 * (1 - smooth(0.1, 0.72, abs(x)))
        a, t, b = d - k, seat_top - k, 0.318 + k
        S.append([(x, y, z) for z, y in ((-a, b + r), (-a, t), (-0.02, t - dip * 0.7), (0.13, t - dip), (a - r, t - dip * 0.4), (a, t - r), (a, b + r), (a - r, b))] + [(x, b, -a + r)])

    def top(p, n):
        c = sandstone(0.3, 0.46, 0.02, 0.5)(p, n)
        if n[1] > 0.5:
            c = mix(mix(c, "f4d497", 0.75 * (1 - smooth(0.25, 0.85, abs(p[0])))), "a07c60", 0.5 * (1 - smooth(front, 0.1, p[2])))
        return c

    shell(rows_of(S, True, (True, True)), top, crease=62)
    # a teal band in brass lines round its edge: the plaza's own colours
    for A, B_, n in (((-0.868, 0), (0.868, 0), Z), ((0, 0.243), (0, -0.243), X), ((0, -0.243), (0, 0.243), NEG_X), ((0.868, 0), (-0.868, 0), NEG)):
        at = [(q[0], 0.384, d * n[2]) if n[2] else (n[0] * w, 0.384, q[1]) for q in (A, B_)]
        strip(at, 0.062, n, BRASS, 0.0015)
        strip(at, 0.043, n, TEAL, 0.003)
    # two trestles, each cut out to a fore foot and a hind one
    half_leg = [(0.252, -0.28), (0.252, 0.035), (0.212, 0.085), (0.19, 0.19), (0.222, 0.335)]
    arch = [(0.088, -0.28), (0.088, 0.068), (0.068, 0.13), (0.027, 0.165)]
    L = [(-z, y) for z, y in half_leg] + half_leg[::-1] + arch + [(-z, y) for z, y in arch][::-1]
    LN = shapes.outline_normals(L)
    for s in (-1, 1):
        R = []
        for inset, u in ((0.02, -1), (0, -0.86), (0, 0.86), (0.02, 1)):
            R.append([(s * 0.66 + u * (0.118 + 0.03 * (1 - smooth(0.02, 0.12, y)) + 0.022 * smooth(0.2, 0.33, y)), y - n[1] * inset, z - n[0] * inset) for (z, y), n in zip(L, LN)])
        F = rows_of(R)
        for row, flip in ((R[0], True), (R[-1], False)):
            F.extend([row[i] for i in (t[::-1] if flip else t)] for t in shapes.ears(L))
        shell(F, lambda p, n: mix(mix(sandstone(-0.1, 0.3, 0.25, 0.6)(p, n), MORTAR, 0.7 * smooth(0.2, 0.33, p[1])), MORTAR, 0.35 * (1 - smooth(0.03, 0.1, p[1]))), crease=50)
    # the arms: a moth's folded wing, swept from the shoulder down to the seat's front edge, with air under it
    wing = [
        (-0.16, 0.745), (-0.05, 0.747), (0.05, 0.738), (0.14, 0.724), (0.215, 0.7), (0.26, 0.665), (0.281, 0.62), (0.28, 0.57), (0.266, 0.52), (0.262, 0.43),
        (0.156, 0.43), (0.153, 0.5), (0.122, 0.553), (0.068, 0.582), (0.005, 0.586), (-0.05, 0.566), (-0.082, 0.52), (-0.09, 0.43), (-0.16, 0.43),
    ]  # fmt: skip
    for s in (-1, 1):
        t, base = 0.048, (s * 0.83, 0, 0)
        cushion(wing, [(0.022, -t), (0, -t + 0.022), (0, t - 0.022), (0.022, t)], (Z, Y, (s, 0, 0)), sandstone(0.42, 0.7, 0, 0.5), base, bottom=True, crease=62)
        for q in (-1, 1):   # what is set in it: a line along the wing's edge, three drops that fan out from its root
            n, on = (q, 0, 0), lambda z, y, h: add(base, (q * (t + h), y, z))
            if q * s > 0:
                strip([on(z, y, 0) for z, y in ((-0.06, 0.723), (0.05, 0.714), (0.14, 0.7), (0.205, 0.678), (0.243, 0.645), (0.255, 0.605), (0.243, 0.565))], [0.004, 0.01, 0.011, 0.011, 0.011, 0.01, 0.004], n, "9a6f48", 0.0015)
            for z, y, a, k in ((0.03, 0.655, -0.08, 0.82), (0.122, 0.64, -0.32, 1.0), (0.196, 0.598, -0.8, 1.0)):
                for size, c, h in ((1.34, BRASS, 0.0015), (1.0, TEAL, 0.003))[q * s < 0 :]:
                    D = [(u * k * (size if u < 0 else 1.1 * size - 0.1), v * k * size) for u, v in ((-0.044, 0), (-0.002, 0.0155), (0.021, 0.0145), (0.033, 0), (0.021, -0.0145), (-0.002, -0.0155))]
                    shell([[on(z + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a), h) for u, v in D]], c, ink=0, facing=n)
    # what the years did: cracks and chips
    for V, W, n in (
        ([(-0.44, 1.158, rear), (-0.455, 1.06, rear), (-0.415, 1.0, rear), (-0.43, 0.94, rear)], [0.016, 0.01, 0.009, 0.002], NEG),
        ([(0.885, 0.42, rear), (0.78, 0.5, rear), (0.74, 0.585, rear), (0.66, 0.61, rear)], [0.014, 0.011, 0.009, 0.002], NEG),
        ([(0.882, 0.66, -0.262), (0.882, 0.6, -0.2), (0.882, 0.535, -0.19), (0.882, 0.5, -0.155)], [0.012, 0.011, 0.008, 0.002], X),
        ([(-0.882, 0.5, -0.262), (-0.882, 0.555, -0.215), (-0.882, 0.57, -0.165), (-0.882, 0.64, -0.14)], [0.012, 0.011, 0.008, 0.002], NEG_X),
    ):  # fmt: skip
        strip(V, W, n, "8a6446", 0.0015)
    moss((-0.72, 0.447, 0.14), 0.1, stretch=(1.15, 0.9))
    moss((0.6, 0.448, -0.06), 0.085, stretch=(1.5, 0.75), tone=2)
    moss((0.775, 0.0, 0.175), 0.075, h=0.5, stretch=(0.62, 1.1), tone=1)
    moss((-0.775, 0.0, -0.15), 0.078, h=0.5, stretch=(0.62, 1.3), tone=3)


# ---------------------------------------------------------------- stones along a line (an arch, a ring)
def stone_on(path, s0, s1, w, z0, z1, color, mid=2, b=0.03, crease=62):
    """one rounded stone of an arch: along `path(s)` → (x, y, outward x, outward y) from s0 to s1 (m), from w[0] to w[1] out
    from it, z0 … z1 deep"""
    lo, hi = w
    rows = []
    for s, k in [(s0, b * 0.8), (s0 + b * 0.8, 0)] + [(lerp(s0 + b, s1 - b, (i + 1) / (mid + 1)), 0) for i in range(mid)] + [(s1 - b * 0.8, 0), (s1, b * 0.8)]:
        x, y, nx, ny = path(s)
        L = [(lo + k, z0), (lo + k, z1 - b - k * 0.6), (lo + k + b, z1 - k), (hi - k - b, z1 - k), (hi - k, z1 - b - k * 0.6), (hi - k, z0)]
        rows.append([(x + nx * o, y + ny * o, z) for o, z in L])
    shell(rows_of(rows, True, (True, True)), color, crease=crease)


# ---------------------------------------------------------------- the round Hollow door
def hollow_door():
    start("kit_hollow_door")
    cy, face, front = 1.3, 0.08, 0.2
    ring = lambda r0: lambda s: (cos(s / r0) * 0, 0, 0, 0)
    path = lambda s: (cos(s), cy + sin(s), cos(s), sin(s))   # (s is an angle on the unit circle; out from the middle: o - 1)
    sizes = [1.0, 1.1, 0.92, 1.06, 0.95, 1.12, 0.96, 1.07, 0.9, 1.08, 0.98]
    gap, total, a = 0.024, sum(sizes), pi / 2 - 0.5 * sizes[0] / sum(sizes) * tau
    for i, k in enumerate(sizes):
        w = k / total * tau
        out = (0.0, 0.29 + 0.01 * sin(i * 2.4))
        tone = 0.1 * (0.5 + 0.5 * sin(i * 2.7 + 1))
        stone_on(path, a + gap / 2, a + w - gap / 2, out, -0.24, front + 0.006 * sin(i * 1.9), lime(-0.05, 0.9, tone, 0.5), mid=2, b=0.038)
        a += w
    # what the joints show, and the door's back
    n = 36
    circle = lambda r, z, m=n: [(sin(tau * i / m) * r, cy + cos(tau * i / m) * r, z) for i in range(m)]
    shell(rows_of([circle(1.012, 0.15), circle(1.262, 0.15)]), JOINT, ink=0, facing=Z)
    shell(rows_of([circle(1.02, -0.2, 22), circle(0.0001, -0.2, 22)]), "b5a78c", ink=0, facing=NEG)

    # the disc, set back: a soft lilac shade under the ring, deepest where the ring overhangs it
    def disc(p, n):
        x, y = p[0], p[1] - cy
        r = hypot(x, y)
        shade = smooth(0.80, 1.0, r) * (0.62 + 0.38 * (y / max(r, 1e-6))) + 0.12 * smooth(0.5, 1.0, r)
        return mix(mix("d0bb9d", "dfcaad", 1 - r), "7f6f84", shade * 0.95)

    shell(rows_of([circle(r, face - 0.004 * (r > 0.97)) for r in (1.025, 0.93, 0.82)]) + [[a, b, (0, cy, face)] for a, b in zip(circle(0.82, face), circle(0.82, face)[1:] + circle(0.82, face)[:1])], disc, ink=0, facing=Z)
    moth((0, 0.718, face), 1.0)
    # the lamp on the top stone
    lx, ly, lz = 0, 2.79, 0.16
    lamp_head((lx, ly, lz), 0.112, 2.545)
    # two worn steps, round in front, down into the slope
    for w, d, top, back in ((0.98, 0.36, 0.1, -0.2), (0.76, 0.275, 0.215, -0.2)):
        P = [(w * cos(a), max(back, back + (d - back) * sin(a) ** 0.55)) if 0 < a < pi else (w * cos(a), back) for a in (pi * i / 13 for i in range(14))]
        cushion(P, [(0, -0.35), (0, top - 0.028), (0.028, top)], (X, Z, Y), lime(-0.15, 0.2, 0.05, 0.6), crease=62)
    moss((-0.84, 0.13, 0.17), 0.13, stretch=(1.3, 0.8))
    moss((0.52, 2.5, 0.06), 0.13, up=norm((0.4, 0.92, 0)), stretch=(0.9, 1.3), tone=1)
    moss((0.94, 0.42, 0.13), 0.09, up=norm((0.55, 0.45, 0.6)), tone=2)


def drop(tip, eye, r, n=7, turn=1.9):
    """a wing's outline: from its root at `tip` out round the circle r about `eye`"""
    a0 = atan2(eye[1] - tip[1], eye[0] - tip[0])
    return [tip] + [(eye[0] + r * cos(a0 + a), eye[1] + r * sin(a0 + a)) for a in (-turn + 2 * turn * i / (n - 1) for i in range(n))]


def moth(p, s, ring=True):
    """a plump brass moth to knock with: four rounded wings, one ring"""
    for m in (-1, 1):
        for tip, eye, r, z in (((0.004, -0.012), (0.05, -0.043), 0.03, 0.004), ((0.004, 0.0), (0.076, 0.036), 0.047, 0.009)):
            P = [(m * x * s, y * s) for x, y in drop(tip, eye, r, 7 if ring else 5)]
            cushion(P, [(0, 0.0), (0.0, (0.013 + z) * s), (0.015 * s, (0.026 + z) * s)] if ring else [(0, 0.0), (0.013 * s, (0.024 + z) * s)], (X, Y, Z), brass(), p, ink=0, facing=Z, crease=75)
            if ring:
                strip([add(p, (m * q[0] * s, q[1] * s, (0.0275 + z) * s)) for q in (lerp2(tip, eye, 0.45), lerp2(tip, eye, 1.05))], [0.004 * s, 0.013 * s], Z, OLD)
    ball(add(p, (0, -0.012 * s, 0.022 * s)), (0.018 * s, 0.052 * s, 0.022 * s), lambda q, n: mix(OLD, BRASS, 0.55 + 0.6 * n[1]), 7 if ring else 5, 4 if ring else 3, ink=0)
    ball(add(p, (0, 0.045 * s, 0.026 * s)), (0.019 * s, 0.018 * s, 0.019 * s), brass(), 7 if ring else 5, 3, ink=0)
    if ring:
        c = add(p, (0, -0.09 * s, 0.021 * s))
        tube([(*add(c, (sin(a) * 0.032 * s, cos(a) * 0.032 * s, 0)), 0.0085 * s) for a in (tau * i / 12 for i in range(12))], 4, brass(), ref=Z, closed=True, ink=0)


def lerp2(a, b, k):
    return (lerp(a[0], b[0], k), lerp(a[1], b[1], k))


def lamp_head(c, r, foot):
    """a door's lamp: a turned foot, a round milky glass in slim ribs, a bell cap with a rolled rim"""
    x, y, z = c
    B = brass()
    lathe([(0.066, foot), (0.066, foot + 0.066), (0.036, foot + 0.088), (0.05, y - r - 0.01), (0.09, y - r + 0.014), (0.07, y - r + 0.04)], 12, B, (x, 0, z), crease=60)
    ball(c, (r, r, r), lambda p, n: mix("c9a878", "ecdcae", 0.55 + 0.6 * n[1]), 12, 6, ink=0)
    for i in range(6):
        a = tau * (i + 0.5) / 6
        tube([(x + sin(a) * cos(t) * (r + 0.004), y + sin(t) * (r + 0.004), z + cos(a) * cos(t) * (r + 0.004), 0.0075) for t in (-1.0, -0.2, 0.6)], 3, B, ink=0, ends=(False, False))
    cap(x, z, y + r * 0.62, 0.168, 0.16, 14)


def cap(x, z, y, r, h, seg, top=True):
    """a bell cap: its rim rolled, its crown steep, a bead on it"""
    P = [(r * 0.8, 0.008), (r * 0.94, -0.004), (r, 0.018), (r * 0.94, 0.04), (r * 0.77, 0.05), (r * 0.67, h * 0.52), (r * 0.49, h * 0.83), (r * 0.16, h * 0.98)]
    if top:
        P += [(r * 0.2, h * 1.04), (r * 0.15, h * 1.15), (0, h * 1.19)]

    def f(p, n):
        c = brass()(p, n)
        return mix(c, OLD, 0.55 * (1 - smooth(0.0, 0.02, abs(p[1] - y - 0.052)))) if n[1] < 0.8 else c

    lathe(P, seg, f, (x, y, z), crease=60)


# ---------------------------------------------------------------- the door in a stump
BARK, PALE, GROOVE, DEEP = "8c5034", "ab6b45", "57301f", "2b1910"


def arch(hw, top, r, n, foot=0.0, square=0.0):
    """a round-topped outline from its left foot over to its right one: n points round the top, two up each side"""
    y = top - r
    P = [(-hw, foot), (-hw, lerp(foot, y, 0.55))]
    for i in range(n):
        a = pi * (1 - i / (n - 1))
        cx = -hw + r if a > pi / 2 + 1e-6 else hw - r if a < pi / 2 - 1e-6 else 0
        P.append((cx + r * cos(a), y + r * sin(a)))
    return P + [(hw, lerp(foot, y, 0.55)), (hw, foot)]


def stump():
    start("hollow_stump")
    # the trunk behind the hood: round at the back, cut aslant on top, a few broad ridges of bark; hollow in front
    n = 17

    def ridge(i, z, amount):
        return 1 + amount * (0.6 * cos(i * 2.1 + 0.4) + 0.4 * cos(i * 1.1 + 2))

    rows = []
    K = [(-1.12, 0.3, 0.6, 0.12), (-1.0, 0.43, 0.72, 0.14), (-0.78, 0.53, 0.9, 0.2), (-0.5, 0.585, 1.08, 0.3), (-0.25, 0.6, 1.22, 0.44), (-0.03, 0.6, 1.3, 0.54)]
    folds = [(-1.12, 0), (-0.98, 0), (-0.8, 0.02), (-0.7, -0.03), (-0.6, 0.025), (-0.46, 0.03), (-0.37, -0.035), (-0.28, 0.02), (-0.16, 0.02), (-0.08, -0.02), (-0.03, -0.02)]
    for z, bulge in folds:   # broad ridges of bark stand up its sides
        k = next(i for i in range(5) if z <= K[i + 1][0])
        hw, top, r = (lerp(a, b, (z - K[k][0]) / (K[k + 1][0] - K[k][0])) for a, b in zip(K[k][1:], K[k + 1][1:]))
        A = arch(hw, top, min(r, hw - 0.01), n, -0.25)
        rows.append([(x + (bulge + 0.05 * (1 - smooth(-0.1, 0.35, y)) * (bulge > 0)) * (1 if x > 0 else -1) * (abs(x) > hw - 0.1), y, z) for x, y in A])
    inner = [(-0.03, 0.466, 1.117), (-0.12, 0.466, 1.117), (-0.18, 0.41, 1.0), (-0.24, 0.4, 0.97), (-0.29, 0.335, 0.8), (-0.35, 0.325, 0.77)]
    for z, hw, top in inner:
        rows.append([(x, y, z) for x, y in arch(hw, top, hw - 0.01, n, -0.02 if z < -0.03 else -0.25)])
    groove = lambda z: max((clamp(1 - abs(z - q) / 0.075) for q, b in folds if b < 0), default=0)

    def trunk(p, m):
        x, y, z = p
        if z > -0.36 and abs(x) < 0.47 and y < 1.12 and (abs(x) < 0.45 or m[0] * x < 0) and (y < 1.0 or m[1] < 0):   # inside
            deep = smooth(-0.1, -0.33, z)
            c = mix("7a4a2e", "24140c", 0.25 + 0.75 * deep)
            return mix(c, "e09a3e", 0.75 * (1 - smooth(0.0, 0.3, y)) * smooth(-0.2, -0.33, z))
        if m[1] > 0.55 and z < -0.1:
            return mix("e0bd8c", "c99a66", 0.25 + 0.5 * smooth(0.25, 0.5, abs(x)))
        c = mix(BARK, GROOVE, 0.8 * groove(z))
        return mix(mix(c, PALE, 0.5 * clamp(m[1])), GROOVE, 0.4 * (1 - smooth(-0.1, 0.25, y)))

    glow = lambda p, m: 0.1 + (0.5 * (1 - smooth(0.0, 0.28, p[1])) * smooth(-0.2, -0.33, p[2]) if p[2] > -0.36 and abs(p[0]) < 0.34 else 0)
    shell(rows_of(rows, True, (True, True)), trunk, glow=glow, crease=50)
    # the rings of the cut
    for k in (0.42, 0.7, 0.93):
        L = []
        for i in range(9):
            a = pi * i / 8
            x, z = cos(a) * 0.5 * k, -0.93 + sin(a) * 0.62 * k
            L.append((x, cut_height(x, z) + 0.006, z))
        strip(L, 0.02, norm((0, 0.86, -0.5)), "b07d4c")
    # the hood: one fat root rolled over the door, down to the ground on both sides
    lip = [(-0.665, -0.12, 0.1, 0.135), (-0.635, 0.2, 0.06, 0.118), (-0.6, 0.6, 0.035, 0.108), (-0.505, 0.94, 0.03, 0.112), (-0.29, 1.175, 0.04, 0.125), (0.0, 1.252, 0.05, 0.134), (0.3, 1.168, 0.04, 0.122), (0.51, 0.93, 0.03, 0.11), (0.6, 0.58, 0.035, 0.106), (0.64, 0.2, 0.065, 0.12), (0.675, -0.12, 0.11, 0.138)]

    def rolled(p, m):
        # bark turned over: broad folds that run along the root
        a = atan2(m[2], m[0] * (1 if p[0] > 0 else -1) + 1e-6 if p[1] < 0.95 else m[1])
        fold = 0.5 + 0.5 * cos(a * 4 + p[1] * 0.8)
        c = mix(mix(GROOVE, BARK, 0.35 + 0.65 * fold), PALE, 0.55 * clamp(m[1] * 0.8 + m[2] * 0.35))
        return mix(c, GROOVE, 0.45 * clamp(-m[1]) + 0.3 * (1 - smooth(-0.1, 0.2, p[1])))

    tube(spline(lip, 30), 9, rolled, ref=None, glow=0.1, crease=80)
    # four toes of root
    for pts in (
        [(-0.67, 0.2, 0.1, 0.085), (-0.735, 0.085, 0.23, 0.08), (-0.75, 0.01, 0.38, 0.058), (-0.7, -0.05, 0.5, 0.03)],
        [(0.67, 0.18, 0.1, 0.088), (0.755, 0.075, 0.22, 0.078), (0.765, 0.0, 0.36, 0.055), (0.725, -0.05, 0.49, 0.028)],
        [(-0.47, 0.44, -0.44, 0.07), (-0.6, 0.2, -0.46, 0.115), (-0.75, 0.03, -0.5, 0.075), (-0.86, -0.08, -0.55, 0.03)],
        [(0.47, 0.42, -0.46, 0.07), (0.6, 0.19, -0.47, 0.115), (0.75, 0.02, -0.47, 0.075), (0.87, -0.08, -0.44, 0.03)],
    ):
        tube(spline(pts, 5), 7, lambda p, m: mix(mix(GROOVE, BARK, 0.55 + 0.5 * m[1]), PALE, 0.5 * clamp(m[1])), glow=0.1, crease=80)
    # the lintel: a round of pale wood, where the Spiral lies that stays when the door is down
    lathe([(0.118, 0.0), (0.122, 0.03), (0.112, 0.042), (0.1, 0.044), (0.093, 0.036)], 18, lambda p, m: mix("a8744a", "d6aa76", 0.4 + 0.5 * m[1]) if hypot(p[0], p[1] - 1.25) > 0.0935 else "6e4526", (0, 1.25, 0.148), (X, Z, Y), glow=0.12, crease=50)
    moss((-0.33, 1.255, 0.05), 0.15, up=norm((-0.42, 0.88, 0.14)), stretch=(1.35, 0.95))
    moss((0.715, 0.215, 0.13), 0.085, up=norm((0.45, 0.8, 0.35)), stretch=(1.0, 1.2), tone=1)


def cut_height(x, z):
    """the height of the trunk's cut at (x, z), between the rows it is lofted through"""
    K = [(-1.12, 0.6), (-1.0, 0.72), (-0.78, 0.9), (-0.5, 1.08), (-0.25, 1.22), (-0.03, 1.3)]
    y = K[0][1]
    for (a, p), (b, q) in zip(K, K[1:]):
        if a <= z <= b:
            y = lerp(p, q, (z - a) / (b - a))
    r, hw = lerp(0.14, 0.44, smooth(-1.0, -0.25, z)), lerp(0.43, 0.6, smooth(-1.0, -0.3, z))
    over = abs(x) - (hw - r)
    return y - (r - sqrt(max(0, r * r - over * over)) if over > 0 else 0)


def stump_panel():
    start("hollow_stump_panel")
    P = arch(0.45, 1.1, 0.43, 17)
    P = [(x, y) for x, y in P]

    def f(p, m):
        if p[2] > -0.0135 and m[2] > 0.9:
            edge = p[2] > -0.004
            return mix("7a4e2c", "8a5a3c", 0.6) if edge else mix("5f3a20", "6e4526", smooth(0.0, 0.5, p[1]))
        return mix("4a2e1b", "8a5a3c", 0.35 + 0.5 * m[1])

    cushion(P, [(0, -0.09), (0, -0.022), (0.01, -0.012)], (X, Y, Z), f, glow=0.12, bottom=True, crease=50)
    cushion(P, [(0.002, -0.02), (0.013, 0.0), (0.046, 0.0), (0.058, -0.0125)], (X, Y, Z), f, glow=0.12, top=False, ink=0, crease=50, facing=Z)


def stump_inside():
    """what the open door shows: two root ribs, each lower and farther in, and at the end a low dark way down, lit from below"""
    start("hollow_stump_inside")
    warm = lambda p: (1 - smooth(0.0, 0.5, p[1])) * smooth(-0.1, -0.3, p[2])   # (from below, and from behind)
    for z, hw, top, r, k in ((-0.165, 0.405, 0.985, 0.062, 1.0), (-0.27, 0.32, 0.765, 0.052, 0.7)):
        A = [(-hw, -0.03)] + arch(hw, top, hw - 0.01, 11)[1:-1] + [(hw, -0.03)]
        pts = [(x, y, z, r * (1 + 0.12 * sin(i * 1.7 + z * 9))) for i, (x, y) in enumerate(A)]
        tube(pts, 6, lambda p, m, k=k: mix(mix("3f2517", "8a5638", clamp(0.5 + 0.55 * m[2] + 0.2 * m[1]) * k), "f0a84a", 0.75 * warm(p) * clamp(0.55 - m[2])), glow=lambda p, m: 0.1 + 0.5 * warm(p) * clamp(0.5 - m[2]), ink=0, crease=80, ref=Z)
    for z, y, hw, r, k in ((-0.15, 0.04, 0.43, 0.062, 0.95), (-0.235, 0.1, 0.36, 0.05, 0.6)):   # two roots for steps
        tube(spline([(-hw, y - 0.02, z, r * 0.8), (-hw * 0.4, y, z + 0.012, r * 1.05), (hw * 0.4, y - 0.008, z - 0.006, r), (hw, y - 0.02, z, r * 0.8)], 5), 6, lambda p, m, k=k: mix(mix("3f2517", "8a5638", (0.55 + 0.5 * m[1]) * k), "f0a84a", 0.6 * warm(p) * clamp(0.7 - m[2])), glow=lambda p, m: 0.12 + 0.4 * warm(p) * clamp(0.6 - m[2]), ink=0, crease=80)
    G = [[(x, y, z) for x in (-0.34, -0.12, 0.12, 0.34)] for y, z in ((0.0, -0.24), (0.13, -0.245), (0.2, -0.262), (0.28, -0.29), (0.37, -0.32), (0.48, -0.34), (0.8, -0.35))]
    depth = lambda p: smooth(0.08, 0.5, p[1])
    shell(rows_of(G, False), lambda p, m: mix("ffb64a", "160c08", depth(p) ** 0.7), ink=0, glow=lambda p, m: 0.9 * (1 - depth(p)) ** 1.5, facing=Z)


# ---------------------------------------------------------------- the star door
STAR_R, STAR_Y, PANEL = 0.79, 1.8, 0.085   # its opening's half width, where its arch springs, the panel's face
MOON = (-0.05, 1.93, 0.36)
STARS = [(0.42, 2.27, 0.118), (-0.42, 2.29, 0.1), (0.6, 1.62, 0.11), (-0.6, 1.42, 0.12), (0.2, 1.16, 0.1), (-0.3, 0.82, 0.13), (0.52, 0.62, 0.1)]


def star_line(r, turn=0.0):
    """a plump star of five round-tipped arms: the tip, a point on each side of it, the notch"""
    P = []
    for i in range(5):
        for a, q in ((-0.225, 0.9), (0, 1.0), (0.225, 0.9), (pi / 5, 0.56)):
            b = tau * i / 5 + a + turn
            P.append((sin(b) * q * r, cos(b) * q * r))
    return P


def moon_line(n=12):
    """a fat crescent, open to the upper right: its outline, out along its back and home along its hollow, and for each point the
    middle of its breadth there"""
    R, a0, t, r2, cx = MOON[2], 0.98, 0.5, 0.27, 0.185
    lo = atan2(sin(a0) * R * 0.86, cos(a0) * R * 0.93 - cx)
    out = [(cos(a) * R, sin(a) * R) for a in (a0 + (tau - 2 * a0) * i / n for i in range(n + 1))]
    inn = [(cx + cos(a) * r2, sin(a) * r2) for a in (lo + (tau - 2 * lo) * i / n for i in range(n, -1, -1))]
    P = [(MOON[0] + x * cos(t) - y * sin(t), MOON[1] + x * sin(t) + y * cos(t)) for x, y in out + inn]
    return P, [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(P, P[::-1])]


def plump(P, C, h, k, color):
    """a mark raised on the boards: from its outline P up to a shoulder, k of the way in to its middle line C, and over that"""
    m = len(P)
    S = [(lerp(p[0], c[0], k), lerp(p[1], c[1], k), PANEL + h * 0.75) for p, c in zip(P, C)]
    F = []
    for i in range(m):
        j = (i + 1) % m
        F += [[(*P[i], PANEL - 0.008), (*P[j], PANEL - 0.008), S[j], S[i]], [S[i], S[j], (*C[j], PANEL + h), (*C[i], PANEL + h)]]
    shell(F, color, ink=0, glow=0.3, crease=85, facing=Z)


def star_door():
    start("gate_star_door")
    outer, deep = 0.995, 0.17
    dusk = lambda f: lambda p, n: mix(f(p, n), "f0b48a", 0.14)   # (it stands in the rock's own shade, which is blue)
    L = STAR_Y + 0.3
    q = pi / 2 * STAR_R
    total = 2 * L + 2 * q

    def path(s):
        if s < L:
            return (-STAR_R, -0.3 + s, -1, 0)
        if s > total - L:
            return (STAR_R, -0.3 + total - s, 1, 0)
        a = pi - (s - L) / STAR_R
        return (cos(a) * STAR_R, STAR_Y + sin(a) * STAR_R, cos(a), sin(a))

    # nine chunky stones: two up each side, five over the top, the middle one a little proud
    g = 0.016
    arc = 2 * q / 5
    cuts = [0, L * 0.52, L, L + arc, L + 2 * arc, L + 3 * arc, L + 4 * arc, total - L, total - L * 0.52, total]
    for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
        key = i == 4
        stone_on(path, a + g * 0.8, b - g * 0.8, (0.0, outer - STAR_R + (0.012 if 2 <= i <= 6 else 0)), -deep, 0.185 + (0.02 if key else 0.006 * sin(i * 2.3)), dusk(lime(-0.1, 0.9, 0.12 * (0.5 + 0.5 * sin(i * 2.9 + 1)))), mid=2 if 2 <= i <= 6 else 0, b=0.03)
    # the corners of the rock's opening, filled with stone; what the joints show
    m = 8
    for s in (-1, 1):
        A = [(s * cos(a) * (STAR_R + 0.03), STAR_Y + sin(a) * (STAR_R + 0.03)) for a in (pi / 2 * i / m for i in range(m + 1))]
        rim = [(s * 1.0, lerp(STAR_Y, 2.8, min(1, i / (m / 2)))) if i <= m / 2 else (s * lerp(1.0, 0, (i - m / 2) / (m / 2)), 2.8) for i in range(m + 1)]
        F, B = 0.125, -deep
        rows = [[(x, y, B) for x, y in A], [(x, y, F) for x, y in A], [(x, y, F) for x, y in rim], [(x, y, B) for x, y in rim]]
        shell(rows_of(rows + [rows[0]], False) + [[r[0] for r in rows], [r[-1] for r in rows][::-1]], lambda p, n: mix(dusk(lime(0, 1, 0.3))(p, n), "8c7d76", 0.55 * (1 - smooth(0.02, 0.2, hypot(p[0], p[1] - STAR_Y) - 0.99)) if p[2] > 0.1 else 0.2), crease=50)
        shell([[(s * (STAR_R + 0.01), -0.3, 0.13), (s * 0.99, -0.3, 0.13), (s * 0.99, STAR_Y, 0.13), (s * (STAR_R + 0.01), STAR_Y, 0.13)]], JOINT, ink=0, facing=Z)
    # behind the boards; the door's back
    P = [(-STAR_R - 0.02, -0.3)] + [(-cos(a) * (STAR_R + 0.02), STAR_Y + sin(a) * (STAR_R + 0.02)) for a in (pi * i / 11 for i in range(12))] + [(STAR_R + 0.02, -0.3)]
    back = [(x, y, 0.055) for x, y in P]
    shell([[(0, 1.2, 0.055), back[i - 1], back[i]] for i in range(len(back))], "151a33", ink=0, facing=Z)
    shell([[(-0.99, -0.3, -0.165), (0.99, -0.3, -0.165), (0.99, 2.79, -0.165), (-0.99, 2.79, -0.165)]], "a3957f", ink=0, facing=NEG)

    def night(p, n):
        """indigo, deeper toward its foot and under the frame"""
        c = mix("3a4060", "5b638d", smooth(0.2, 2.3, p[1]) + 0.12 * n[1])
        e = STAR_R - abs(p[0]) if p[1] < STAR_Y else STAR_R - hypot(p[0], p[1] - STAR_Y)
        c = mix("33364e", c, smooth(-0.02, 0.13, e))
        return mix(c, "282b42", 0.75 * clamp(abs(n[0]) * 1.5 - 0.2))

    w = 2 * 0.775 / 4
    for i in range(4):   # four broad bowed boards
        x0 = -0.775 + i * w + 0.006
        cols = []
        for k, z in ((0, 0.056), (0.09, PANEL - 0.009), (0.5, PANEL), (0.91, PANEL - 0.009), (1, 0.056)):
            x = x0 + k * (w - 0.012)
            top = STAR_Y + sqrt(max(0, 0.785**2 - x * x))
            cols.append([(x, lerp(-0.25, top, t), z) for t in (0, 0.5, 1)])
        shell(rows_of(cols, False), night, ink=0, glow=0.05, facing=Z, crease=50)
    # a thin band of brass round the boards
    ed = [(-0.768, -0.25)] + [(-cos(a) * 0.768, STAR_Y + sin(a) * 0.768) for a in (pi * i / 15 for i in range(16))] + [(0.768, -0.25)]
    N = [(1, 0)] + [(cos(a), -sin(a)) for a in (pi * i / 15 for i in range(16))] + [(-1, 0)]
    band = [[(x + n[0] * o, y + n[1] * o, z) for (x, y), n in zip(ed, N)] for o, z in ((-0.024, 0.088), (-0.006, 0.109), (0.02, 0.07))]
    shell(rows_of(band, False), lambda p, n: mix(OLD, BRIGHT, 0.45 + 0.5 * n[1] + 0.15 * n[0]), ink=0, facing=Z, crease=60)
    # the moon and seven stars, raised and round
    cream = lambda p, n: mix("bda260", "f3dfa0", 0.2 + 0.55 * n[2] + 0.28 * n[1])
    P, C = moon_line()
    plump(P, C, 0.05, 0.6, cream)
    for i, (x, y, r) in enumerate(STARS):
        S = [(x + u, y + v) for u, v in star_line(r, 0.12 * sin(i * 2.1))]
        plump(S, [(x, y)] * len(S), 0.038, 0.17, cream)
    # two strap hinges that end in a curl, a small moth for a lock
    for y, end, up in ((0.4, -0.2, 1), (1.13, -0.36, -1)):
        S = [(-0.755, y, 0.05)] + [(lerp(-0.755, end, k), y, 0.05 - 0.018 * k) for k in (0.3, 1.0)]
        c, r = (end, y + up * 0.062), 0.062
        S += [(c[0] + sin(a) * r * (1 - 0.1 * a), c[1] - up * cos(a) * r * (1 - 0.1 * a), 0.031 - 0.0025 * a) for a in (0.95 * i for i in range(1, 6))]
        L, H, R = [], [], []
        for i, (x, v, hw) in enumerate(S):
            a, b = S[max(0, i - 1)], S[min(len(S) - 1, i + 1)]
            t = norm((b[0] - a[0], b[1] - a[1], 0))
            L.append((x - t[1] * hw, v + t[0] * hw, PANEL - 0.012))
            R.append((x + t[1] * hw, v - t[0] * hw, PANEL - 0.012))
            H.append((x, v, PANEL + 0.026))
        shell(rows_of([L, H, R], False), brass(), ink=0, facing=Z, crease=60)
        ball((-0.66, y, PANEL + 0.026), (0.02, 0.02, 0.014), brass(), 6, 3, ink=0)
    cushion([(0.612 + 0.105 * cos(a), 1.135 + 0.125 * sin(a)) for a in (tau * i / 11 for i in range(11))], [(0, PANEL - 0.01), (0.008, PANEL + 0.013)], (X, Y, Z), lambda p, n: mix(OLD, BRASS, 0.35 + 0.4 * n[1]), ink=0, crease=60, facing=Z)
    moth((0.612, 1.155, PANEL + 0.012), 0.72, ring=False)
    lathe([(0.017, 0), (0.017, 0.002), (0, 0.002)], 6, "2b1e18", (0.612, 1.062, PANEL + 0.014), (X, Z, Y), ink=0, facing=Z)
    # a low worn step
    P = [(0.86 * cos(a), -0.1 + 0.385 * sin(a) ** 0.4 if 0 < a < pi else -0.1) for a in (pi * i / 9 for i in range(10))]
    cushion(P, [(0, -0.3), (0, 0.052), (0.026, 0.078)], (X, Z, Y), lime(-0.2, 0.05, 0.05), crease=62)
    moss((-0.885, 0.085, 0.16), 0.075, up=norm((0, 0.8, 0.5)), stretch=(1, 0.8))
    moss((0.7, 2.6, 0.17), 0.085, up=norm((0.4, 0.75, 0.5)), stretch=(1.2, 0.8), tone=1)


# ---------------------------------------------------------------- the jetty's lamp
def jetty_lamp():
    start("kit_jetty_lamp")
    top, glass = 2.6, 2.6 + 0.4 * 0.63
    wood = ("6f5a44", "9b7f5c", "b89c74")
    bow = lambda y: (0.034 * sin(pi * clamp(y / top)), 0.02 * sin(pi * clamp(y / top) * 1.7))
    rows = []
    for y, r in ((-0.3, 0.112), (0.02, 0.107), (0.3, 0.095), (1.1, 0.085), (1.95, 0.08), (2.63, 0.08)):
        x, z = bow(y)
        rows.append([(x + sin(a) * r * (1 + 0.05 * sin(3 * a + y * 0.7)), y, z + cos(a) * r * (1 + 0.05 * sin(3 * a + y * 0.7))) for a in (tau * i / 9 for i in range(9))])

    def driftwood(p, n):
        a = atan2(p[0] - bow(p[1])[0], p[2] - bow(p[1])[1])
        c = mix(wood[0], wood[2], 0.55 + 0.4 * sin(3 * a + p[1] * 0.7) + 0.1 * n[0])
        return mix("5a4838", c, smooth(-0.05, 0.7, p[1]))

    shell(rows_of(rows, True, (True, True)), driftwood, crease=70)
    # two turns of rope
    x, z = bow(1.65)
    lathe([(0.08, 1.592), (0.106, 1.6), (0.115, 1.619), (0.106, 1.638), (0.094, 1.645), (0.106, 1.652), (0.115, 1.671), (0.106, 1.69), (0.08, 1.698)], 10, lambda p, n: mix("a08a60", "e6d6b0", 0.55 + 0.5 * n[1]) if hypot(p[0] - x, p[2] - z) > 0.1 else "8f7a54", (x, 0, z), crease=80)
    B = brass()
    # collar and dish, six slim ribs, the glass
    lathe([(0.09, top - 0.17), (0.104, top - 0.15), (0.104, top - 0.1), (0.088, top - 0.075), (0.105, top - 0.015), (0.2, top + 0.035), (0.206, top + 0.058), (0.19, top + 0.078)], 14, B, crease=60)
    prof = [(0.172, top + 0.074), (0.195, glass - 0.07), (0.193, glass + 0.06), (0.168, glass + 0.155)]
    lathe([(r - 0.012, y - 0.004 * (i == 0)) for i, (r, y) in enumerate(prof)], 12, lambda p, n: mix("c9a468", "ecd49a", 0.3 + 0.75 * smooth(top + 0.05, glass + 0.2, p[1])), ink=0, crease=80)
    for i in range(6):
        a = tau * (i + 0.5) / 6
        tube([(sin(a) * r, y, cos(a) * r, 0.0125) for r, y in prof], 3, B, turn=pi / 2, crease=80, ends=(False, False), ink=0)
    c = glass + 0.13
    cap(0, 0, c, 0.255, 0.158, 14, top=False)
    # one bold spiral on it
    S, y0 = [], c + 0.155
    for i in range(15):
        k = i / 14
        a = -pi / 2 - 0.25 + k * 1.3 * tau
        r = 0.072 * (1 - 0.74 * k)
        S.append((cos(a) * r, y0 + 0.09 + sin(a) * r, 0, lerp(0.0165, 0.012, k)))
    tube([(0.004, y0 - 0.03, 0, 0.02), *S], 4, B, ref=Z, turn=pi / 4, crease=80)


# ---------------------------------------------------------------- a Lamp Log's niche
def niche():
    start("kit_log_niche")
    half, y0, w = 0.225, 0.375, 0.07
    inn = half - w
    L, q = y0, pi / 2 * inn
    total = 2 * L + 2 * q

    def path(s):
        if s < L:
            return (-inn, s, -1, 0)
        if s > total - L:
            return (inn, total - s, 1, 0)
        a = pi - (s - L) / inn
        return (cos(a) * inn, y0 + sin(a) * inn, cos(a), sin(a))

    key = 0.052
    cuts = [0.09, L * 0.66, L + q * 0.22, L + q - key, L + q + key, total - L - q * 0.22, total - L * 0.66, total - 0.09]
    for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
        if i == 3:
            continue
        stone_on(path, a + 0.0035, b - 0.0035, (0, w), -0.175, 0.168 + 0.003 * sin(i * 2.2), lime(0.0, 0.4, 0.14 * (0.5 + 0.5 * sin(i * 2.6)), 0.35), mid=0 if i in (0, 6) else 1, b=0.016)
    # the keystone: one true wedge, flush, and on it a round boss for the Spiral
    K = [(-0.046, 0.437), (0.046, 0.437), (0.082, 0.588), (0.04, 0.6), (-0.04, 0.6), (-0.082, 0.588)]
    cushion(K, [(0, -0.175), (0, 0.16), (0.011, 0.172)], (X, Y, Z), lime(0.3, 0.7, 0.05), crease=60, bottom=True)
    lathe([(0.071, 0.168), (0.0685, 0.185), (0.062, 0.189), (0.0, 0.189)], 16, lambda p, n: mix("6d5c52", "8a7768", 0.5 + 0.5 * n[1]) if n[2] > 0.9 else mix(RECESS, STONE, 0.4 + 0.6 * n[1]), (0, 0.505, 0), (X, Z, Y), ink=0, crease=50, facing=Z)
    # the shell behind the stones, and the recess, hollowed along the same curve
    m = 9
    A = lambda r, lo, top=y0: [(-r, lo)] + [(-cos(a) * r, top + sin(a) * r) for a in (pi * i / m for i in range(m + 1))] + [(r, lo)]
    rows = [[(x, y, z) for x, y in A(r, lo)] for r, lo, z in ((half - 0.01, 0.0, 0.147), (inn + 0.006, 0.095, 0.147), (inn + 0.006, 0.095, 0.092), (inn - 0.008, 0.099, 0.086), (inn - 0.011, 0.099, 0.05), (inn - 0.03, 0.108, 0.024))]   # (shallow: the Tower's wall stands right behind)

    def hollow(p, n):
        r = hypot(p[0], max(0, p[1] - y0))
        if r > inn + 0.02:
            return mix(JOINT, RECESS, 0.2 if p[2] > 0.1 else 0.55 + 0.3 * n[1])
        return mix(mix("75635a", "5f5048", smooth(0.085, 0.03, p[2])), "8d7768", 0.5 * smooth(0.02, 0.14, p[2]) + 0.35 * clamp(n[1]))

    shell(rows_of(rows, True, (False, True)), hollow, crease=62, ink=0, facing=lambda q: (0, 0, 1) if q[2] > 0.1 else (-q[0], y0 - q[1], 0.05))
    # a rounded sill
    P = [(-0.225, 0.0), (0.225, 0.0), (0.225, 0.094), (-0.225, 0.094)]
    S = []
    for x, k in ((-0.225, 0.013), (-0.212, 0), (0.212, 0), (0.225, 0.013)):
        d, t = 0.19 - k, 0.099 - k
        S.append([(x, y, z) for z, y in ((-0.175, 0.0), (d, 0.0), (d, t - 0.02), (d - 0.02, t), (-0.175, t))])
    shell(rows_of(S, True, (True, True)), lime(-0.05, 0.08, 0.0, 0.5), crease=62)
    # a short fat candle beside the page, burnt down unevenly
    cx, cz, cy = 0.106, 0.07, 0.098
    lathe([(0.04, 0), (0.036, 0.085), (0.036, 0.102), (0.022, 0.1), (0, 0.096)], 8, lambda p, n: mix("cdb588", "f7ecca", 0.35 + 0.75 * smooth(cy, cy + 0.11, p[1])), (cx, cy, cz), ink=0, crease=60)
    tube([(cx, cy + 0.094, cz, 0.006), (cx + 0.002, cy + 0.114, cz, 0.0055), (cx + 0.009, cy + 0.127, cz + 0.002, 0.0045)], 4, "2b1f1a", ink=0, crease=80)
    moss((-0.205, 0.1, 0.12), 0.036, stretch=(0.8, 1.3))
    moss((0.13, 0.572, 0.07), 0.05, up=norm((0.55, 0.83, 0)), stretch=(0.9, 1.2), tone=1)


def page_open():
    """the page once it is read: open, leaning on the back of the recess, its ribbon over the sill"""
    start("kit_log_page_open")
    o, u, up = (-0.035, 0.103, 0.12), X, norm((0, 0.87, -0.49))
    nrm = norm((0, 0.49, 0.87))
    W, H = 0.092, 0.17
    cols = []
    for k in (-1, -0.8, -0.4, 0, 0.4, 0.8, 1):
        lift = 0.03 * max(0, abs(k) - 0.55) / 0.45 + 0.006 * (1 - abs(k))
        cols.append([add(o, mul(u, k * W), mul(up, t * H), mul(nrm, lift + 0.03 * max(0, t - 0.75) ** 1.3 * 4 + (0.02 * max(0, 0.12 - t) / 0.12))) for t in (0, 0.1, 0.35, 0.65, 0.85, 1)])
    paper = lambda p, n: mix("d8c49c", "f6ecd2", 0.5 + 0.5 * dotn(n, nrm))
    shell(rows_of(cols, False) + rows_of([[c[0] for c in cols], [add(c[0], mul(nrm, -0.006)) for c in cols]], False), lambda p, n: mix("a8875a", paper(p, n), smooth(0.0, 0.05, p[1] - 0.095) * 0.4 + 0.6), ink=0, crease=50, facing=nrm)
    for i, (x0, x1) in enumerate(((-0.62, 0.5), (-0.62, 0.62), (-0.62, 0.55), (-0.62, 0.6), (-0.62, 0.05))):
        t = 0.8 - i * 0.125
        strip([add(o, mul(u, x * W), mul(up, t * H), mul(nrm, 0.0075 + 0.012 * max(0, abs(x) - 0.55))) for x in (x0, 0, x1)] if x1 > 0.1 else [add(o, mul(u, x * W), mul(up, t * H), mul(nrm, 0.0065)) for x in (x0, x1)], 0.0075, nrm, "8a6a4c")
    # the ribbon: across the foot of the page, one end over the edge of the sill
    red = lambda p, n: mix("8a3f36", "cf6a57", 0.55 + 0.4 * n[1] + 0.2 * n[2])
    R = [(0.055, 0.112, 0.105), (0.03, 0.109, 0.135), (0.012, 0.1045, 0.165), (0.006, 0.101, 0.187), (0.004, 0.083, 0.1965), (0.012, 0.055, 0.196), (0.006, 0.03, 0.1955)]
    side = (0.0145, 0, 0)
    shell(rows_of([[add(p, mul(side, -1)) for p in R], [add(p, side) for p in R]], False), red, ink=0, facing=(0, 0.6, 0.8), crease=80)


def dotn(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def page():
    """the page before that: rolled, tied with its ribbon"""
    start("kit_log_page")
    c = (-0.036, 0.139, 0.084)
    ax = norm((cos(0.22), 0, -sin(0.22)))
    side = norm((sin(0.22), 0, cos(0.22)))
    r = 0.037
    paper = lambda p, n: mix("cbb68c", "f6ecd2", 0.55 + 0.45 * n[1] + 0.15 * n[2])
    prof = [(r, -0.098), (r * 0.95, 0), (r, 0.098)]
    lathe(prof, 12, paper, c, (side, ax, Y), crease=50)
    for s in (-1, 1):   # the roll's end: dark turns of paper
        f = mul(ax, s)
        e = add(c, mul(ax, s * 0.0985))
        lathe([(0.029, 0), (0.021, 0)], 10, "b79c70", e, (side, f, Y), ink=0, facing=f)
        lathe([(0.012, 0), (0, 0)], 6, "b79c70", e, (side, f, Y), ink=0, facing=f)
    red = lambda p, n: mix("8a3f36", "cf6a57", 0.5 + 0.5 * n[1] + 0.15 * n[2])
    lathe([(0.0385, -0.014), (0.0385, 0.014)], 12, red, c, (side, ax, Y), ink=0, crease=60)
    k = add(c, (0, 0.034, 0.016))
    for s in (-1, 1):
        ball(add(k, mul(ax, s * 0.02), (0, 0.006, 0)), (0.017, 0.0075, 0.011), red, 6, 3, (ax, Y, side), ink=0)


LIMITS = {   # (triangles without their ink: the brief's budgets and the 1.6 of KIT.md for what a player stands next to)
    "kit_bench": 1920, "kit_hollow_door": 2400, "hollow_stump": 2880, "gate_star_door": 1760, "kit_jetty_lamp": 1120, "kit_log_niche": 800,
}  # fmt: skip

if __name__ == "__main__":
    bench()
    hollow_door()
    stump()
    stump_panel()
    stump_inside()
    star_door()
    jetty_lamp()
    niche()
    page()
    page_open()
    count = {k: len(m["indices"]) // 3 for k, m in meshes.items()}
    for name, m in meshes.items():
        bad, loose = check(name, m)
        P = [v[:3] for v in m["vertices"]]
        box = " ".join(f"{min(p[i] for p in P):.2f}..{max(p[i] for p in P):.2f}" for i in range(3))
        ink = sum(1 for i in m["indices"][::3] if m["vertices"][i][-1])
        print(f"{name}: {count[name]} triangles ({ink} inked), box {box}, flat {bad}, open edges {loose}", flush=True)
        m.pop("look")
    count["hollow_stump"] += count["hollow_stump_panel"] + count["hollow_stump_inside"]
    for name, limit in LIMITS.items():
        if count[name] > limit:
            raise SystemExit(f"{name}: {count[name]} triangles, {limit} allowed")
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "kit.json"
        source.write_text(json.dumps(meshes))
        subprocess.run(["node", Path(__file__).with_name("pack.mjs"), source], cwd=ROOT, check=True)
    assert (ROOT / "assets/models/kit_lamplighter.glb").stat().st_size <= 400_000
