"""Puddle's Grotto: the well's mouth in the ceiling with its rope and bucket, his treasure box, the water lily, the fern.
Metres in the piece's own frame (the lily: its radius is 1): +Y up, its front to +Z, the origin where js/props-grotto.js
has it."""

import json
import subprocess
import sys
import tempfile
from math import asin, atan2, cos, hypot, pi, sin, sqrt, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lamplighter-kit"))
from shapes import (
    X, Y, Z, add, ball, check, clamp, cross, cushion, dot, frame, lathe, lerp, meshes, mix, mul, norm, rows_of, shell, smooth, spline, start, strip, sub, tube,
)  # fmt: skip

ROOT = Path(__file__).resolve().parents[3]
STONE, STONE_TOP, STONE_LOW = "9a8f8a", "c0b4a4", "5d5964"
CAVE = "202b35"   # (a stone all but lost in the realm's own dark, #121a24)
ROPE, ROPE_LOW = "d9bf8c", "a98a58"
WOOD, WOOD_TOP, WOOD_LOW = "a8744c", "cf9a68", "6b432c"
BRASS, BRASS_TOP, BRASS_LOW = "c0913f", "f0cd74", "7d5a2a"
DAY, SKY = "ffe9b8", "a8dcf5"


def rnd(n):
    s = sin(n * 127.1 + 11.7) * 43758.5453
    return s - int(s // 1)


def brass(p, n):
    k = n[1] * 0.7 + n[2] * 0.3
    return mix(BRASS, BRASS_TOP, k) if k > 0 else mix(BRASS, BRASS_LOW, -k)


def on_rock(c, axes, radii, seed, t, a, k=1.0):
    """the point of a stone's skin at the angles t round it and a up it"""
    v = [sin(t) * cos(a), sin(a), cos(t) * cos(a)]
    v = [(1 if q > 0 else -1) * abs(q) ** 0.8 for q in v]
    k *= 1 + 0.07 * sin(2 * t + seed * 2.3) * cos(a) + 0.05 * sin(3 * a + seed)
    return frame(c, axes, v[0] * radii[0] * k, v[1] * radii[1] * k, v[2] * radii[2] * k)


def rock(c, axes, radii, seed, color, seg=10, rings=6, low=-2.0, high=2.0, **o):
    """a chunky river stone: a ball pressed toward a box, no two alike. low, high: what is sunk in something is left out (radians up it)"""
    rows = []
    for j in range(rings + 1):
        a = pi * (j / rings - 0.5)
        if not low < a < high:
            continue
        rows.append([on_rock(c, axes, radii, seed, tau * i / seg + 0.3 * sin(seed), a) for i in range(seg)])
    shell(rows_of(rows), color, crease=180, **o)


def draped(c, axes, radii, seed, way, wide, turn=0.0, seg=9):
    """moss lying on such a stone, round the side of it that looks along `way` (in the stone's own axes): it follows the stone, lobed at its edge; no ink"""
    way = norm(way)
    e1 = norm(cross(way, (0.3, 1, 0.2)))
    e2 = cross(way, e1)
    rows, top = [], {}
    for k, lift in ((1.0, 1.0), (0.93, 1.075), (0.5, 1.12)):
        row = []
        for i in range(seg):
            f = tau * i / seg
            r = wide * k * (1 + 0.17 * sin(3 * f + turn) + 0.08 * sin(5 * f + 2 * turn))
            d = add(mul(way, cos(r)), mul(e1, sin(r) * cos(f)), mul(e2, sin(r) * sin(f)))
            row.append(on_rock(c, axes, radii, seed, atan2(d[0], d[2]), asin(clamp(d[1], -1, 1)), lift))
            top[tuple(round(q, 5) for q in row[-1])] = 1 - k
        rows.append(row)
    mid = on_rock(c, axes, radii, seed, atan2(way[0], way[2]), asin(clamp(way[1], -1, 1)), 1.13)
    shell(rows_of(rows) + [[rows[-1][i - 1], rows[-1][i], mid] for i in range(seg)], lambda p, q: mix("4c6238", "7d9a55", 0.25 + 1.2 * top.get(p, 0.75)), ink=0, facing=lambda m: sub(m, c), crease=180, glow=0.05)


# ---------------------------------------------------------------- the well's mouth, the rope, the bucket
# The mouth looks down and a little toward the room, so that whoever stands in it sees the sky at the shaft's end.
TILT = 0.4
MOUTH = (0, 4.2, 0)
IN = (0, cos(TILT), -sin(TILT))   # up the shaft
FORE = (0, sin(TILT), cos(TILT))
RING, HOLE, DEEP = 0.565, 0.43, 0.46


def to_room():
    """Drawn with the room at +z. Its tile's front is to the side of it (g1:X1 is turned a quarter), so the mesh is turned back"""
    from shapes import mesh

    mesh["vertices"] = [(-v[2], v[1], v[0], -v[5], v[4], v[3], *v[6:]) for v in mesh["vertices"]]


def at(r, a, h=0.0):
    """round the mouth: r from its middle, a = 0 toward the room, h up the shaft"""
    return add(MOUTH, mul(X, sin(a) * r), mul(FORE, cos(a) * r), mul(IN, h))


def mouth():
    n = 11
    a = 0.12
    size = [1.05, 0.92, 1.1, 0.95, 1.02, 0.88, 1.08, 0.97, 1.0, 1.12, 0.91]
    for i, k in enumerate(size):
        w = k / sum(size) * tau
        m = a + w / 2
        a += w
        out = norm(sub(at(1, m), MOUTH))
        side = norm(cross(IN, out))
        up = norm(add(IN, mul(out, 0.22 * (rnd(i) - 0.5))))
        fore = norm(cross(side, up))
        c = at(RING + 0.02 * (rnd(i + 5) - 0.5), m, 0.02 + 0.03 * (rnd(i + 9) - 0.5))
        tone = 0.35 * rnd(i + 3)

        def f(p, q, out=out, tone=tone, i=i):
            inward = -dot(q, out)
            base = mix(mix(STONE, STONE_TOP, tone + 0.45 * clamp(-dot(q, IN)) + 0.5 * clamp(q[2])), STONE_LOW, 0.85 * clamp(-inward * 1.1 - 0.15))
            return mix(base, "ffd993", 0.85 * smooth(0.25, 0.95, inward))

        stone = c, (side, up, fore), (RING * w * 0.515, 0.135 + 0.012 * rnd(i + 2), 0.125), i * 1.7
        if i in MOSS:
            way, wide = MOSS[i]
            draped(*stone, way, wide, i * 1.3)
        rock(*stone, f, ink=1, glow=lambda p, q, out=out: 0.05 + 0.34 * smooth(0.3, 1.0, -dot(q, out)), high=1.2, facing=lambda m, c=c: sub(m, c))
    # the rock it is set in: darker stones behind the ring, in twos and threes, each group running out into the cave's dark.
    # No sheet between them: whatever its colour, the lantern would show its edge, or the day would
    for i, (m, r, s, h) in enumerate(ROCKS):
        out = norm(sub(at(1, m), MOUTH))
        far = smooth(0.8, 1.16, r)

        def f(p, q, out=out, far=far):
            low, inward = clamp(-dot(q, IN)), -dot(q, out)
            c = mix("4a4852", "8d8683", 0.75 * low * low + 0.45 * clamp(inward))
            c = mix(c, "d9b384", 0.4 * smooth(0.3, 1.0, inward))      # (the light that spills over the ring)
            gone = max(0.82 * far, smooth(0.72, 1.06, hypot(p[0], dot(sub(p, MOUTH), FORE))))
            return mix(mix(c, CAVE, 0.9 * smooth(0.1, 0.9, -inward)), CAVE, gone)

        turn = 0.5 * (rnd(i + 60) - 0.5)
        side = norm(add(cross(IN, out), mul(out, turn)))
        rock(at(r, m, h), (side, IN, cross(side, IN)), (s * 1.12, 0.1 + 0.25 * s, s * 0.85), i * 2.1 + 40, f, 8 if s < 0.16 else 11, 6, high=0.1, ink=0, facing=mul(IN, -1), glow=lambda p, q: 0.12 + 0.4 * smooth(0.72, 1.0, hypot(p[0], dot(sub(p, MOUTH), FORE))))
    # the dark behind them, only as wide as they hide: without it the sky shows through a chink from the side
    shell(rows_of([[at(r, tau * i / 14, h) for i in range(14)] for r, h in ((0.5, 0.06), (0.74, 0.13))]), "1b1a20", ink=0, facing=mul(IN, -1), crease=180)


# round the mouth, from its middle, size, how deep it sits
ROCKS = (
    (0.12, 0.8, 0.21, 0.07), (0.5, 0.79, 0.13, 0.1), (1.02, 0.77, 0.12, 0.1),
    (1.5, 0.83, 0.23, 0.08), (1.95, 0.78, 0.14, 0.09),
    (2.62, 0.8, 0.2, 0.08), (3.02, 0.79, 0.13, 0.1), (3.5, 0.79, 0.17, 0.08),
    (4.2, 0.84, 0.24, 0.07), (4.62, 0.78, 0.13, 0.1), (4.42, 1.03, 0.13, 0.13),
    (5.35, 0.79, 0.16, 0.08), (5.78, 0.78, 0.14, 0.1),
)  # fmt: skip
# moss on the ring: stone -> the side it lies on (along the ring, up the shaft, outward), how far round it reaches
MOSS = {0: ((0.25, -0.75, 0.75), 0.75), 1: ((-0.75, -0.45, 0.8), 0.5), 3: ((0.2, -0.7, 0.9), 0.62), 6: ((0.1, -0.75, 0.85), 0.72), 9: ((-0.2, -0.7, 0.85), 0.66)}


BEAM = 4.66   # (the beam over the shaft that the rope is tied to)


def rope():
    """three strands laid round each other, from the bucket's handle up into the sky"""
    y0, y1, n, r = 1.3, BEAM, 46, 0.026
    rows, lobe = [], {}
    for i in range(n + 1):
        y = lerp(y0, y1, i / n)
        row = []
        for k in range(6):
            a = tau * k / 6 + i * 0.95
            q = r if k % 2 == 0 else r * 0.8
            p = tuple(round(v, 5) for v in (sin(a) * q, y, cos(a) * q))
            lobe[p] = k % 2 == 0
            row.append(p)
        rows.append(row)
    shell(rows_of(rows, True, (True, True)), lambda p, q: ROPE if lobe.get(p) else mix(ROPE_LOW, "7d6238", 0.45), ink=1, crease=180, glow=lambda p, q: 0.06 + 0.3 * smooth(3.4, 4.5, p[1]))


STAVES = [(0.0, 0.478), (0.196, 0.478), (0.212, 0.492), (0.25, 0.64), (0.279, 0.8), (0.3, 0.985), (0.292, 1.002), (0.262, 0.996), (0.25, 0.9)]


def girth(y):
    for (r, a), (s, b) in zip(STAVES[2:], STAVES[3:]):
        if a <= y <= b:
            return lerp(r, s, (y - a) / (b - a))
    return STAVES[-1][0]


def bucket():
    seg, rows, groove, tone = 30, [], set(), {}   # (six staves, each five steps round)
    for j, (r, y) in enumerate(STAVES):
        row = []
        for i in range(seg):
            k = i % 5
            a = tau * (i // 5 + (0, 0.045, 0.345, 0.655, 0.955)[k]) / 6
            fat = 1 - 0.055 * (k == 0) if 2 <= j <= 6 else 1
            fat *= 1 + (0.022 if k in (2, 3) and 2 <= j <= 6 else 0)
            lift = 0.016 * (rnd(i // 5 + 21) - 0.5) * (j in (5, 6, 7)) * (k != 0)
            p = tuple(round(v, 5) for v in (sin(a) * r * fat, y + lift, cos(a) * r * fat))
            if k == 0 and j >= 2:
                groove.add(p)
            tone[p] = rnd(i // 5 + 31)
            row.append(p)
        rows.append(row)
    F = [f for f in rows_of(rows[1:])] + [[rows[1][i], rows[1][i - 1], (0, STAVES[0][1], 0)] for i in range(seg)] + [[rows[-1][i - 1], rows[-1][i], (0, STAVES[-1][1], 0)] for i in range(seg)]

    def f(p, q):
        if p in groove:
            return mix(WOOD_LOW, "4a2c1d", 0.4)
        c = mix(mix(WOOD, "bd875a", tone.get(p, 0) * 0.9), WOOD_LOW, 0.55 * (1 - smooth(0.48, 0.64, p[1])))
        return mix(c, "e0b382", 0.8 * smooth(0.5, 0.95, q[1]))

    shell(F, f, ink=1, crease=58, glow=0.05)
    for y, w in ((0.6, 0.026), (0.865, 0.028)):
        prof = [(girth(y + h) * 1.022 + d, y + h) for d, h in ((-0.012, -w), (0.011, -w + 0.005), (0.011, w - 0.005), (-0.012, w))]
        lathe(prof, 24, lambda p, q: brass(p, q), ink=1, facing=lambda m: (m[0], 0, m[2]), crease=50, glow=0.04)
    # it came up full: water to just under its rim, and a bit of sky in it
    lathe([(0.268, 0.976), (0.0, 0.976)], 20, lambda p, q: "3fa3ad" if hypot(p[0], p[2]) > 0.1 else "8fdce0", ink=0, facing=Y, glow=0.12)
    arc = [(sin(t) * 0.18, 0.98, cos(t) * 0.18) for t in (0.5 + 1.5 * i / 6 for i in range(7))]
    strip(arc, [0.004, 0.02, 0.028, 0.03, 0.028, 0.02, 0.004], Y, "e6fbff", glow=0.4)
    # the handle, its two ears, and the rope made fast to it
    P = [(cos(t) * 0.306, 0.93 + sin(t) * 0.3, 0.0, 0.0165) for t in (pi * i / 16 for i in range(17))]
    tube([(P[0][0], 0.895, 0, 0.0165)] + P + [(P[-1][0], 0.895, 0, 0.0165)], 6, lambda p, q: mix("6f5a4c", "a58d74", clamp(0.3 + 0.7 * q[1])), ref=Z, ink=1, crease=180)
    for s in (-1, 1):
        ball((s * 0.304, 0.9, 0), (0.03, 0.042, 0.042), brass, 8, 4, ink=1, crease=180)
    wind = lambda p, q: mix(ROPE_LOW, ROPE, 0.55 + 0.45 * sin(38 * p[0] + 60 * p[1]))
    lathe([(0.0, 1.27), (0.036, 1.276), (0.053, 1.3), (0.052, 1.326), (0.038, 1.35), (0.02, 1.364), (0.0, 1.34)], 10, wind, ink=1, crease=180, glow=0.05)
    # two turns round the handle: one volume, so that its line is one line
    pro = ((0.022, -0.036), (0.041, -0.034), (0.049, -0.019), (0.041, 0.0), (0.049, 0.019), (0.041, 0.034), (0.022, 0.036))
    ring = [[add((h, 1.236, 0), (0, cos(t) * r, sin(t) * r)) for t in (tau * i / 10 for i in range(10))] for r, h in pro]
    shell(rows_of(ring, True, (True, True)), lambda p, q: mix("8a6a3e", wind(p, q), smooth(0.041, 0.047, hypot(p[1] - 1.236, p[2]))), ink=1, crease=180, glow=0.05)


def bucket_rope():
    start("int_bucket_rope")
    mouth()
    rope()
    bucket()
    # the beam it hangs from, dark against the sky
    o = (0, BEAM, 0)
    tube([(x, BEAM + 0.012, 0, 0.034) for x in (-0.42, 0.0, 0.42)], 6, lambda p, q: mix("5e3c28", "a8744c", clamp(-q[1])), ink=0, crease=40, glow=0.1)
    ball(o, (0.05, 0.05, 0.05), lambda p, q: mix(ROPE_LOW, ROPE, 0.5 + 0.5 * sin(90 * p[0])), 9, 5, ink=0, crease=180, glow=0.25)
    # what fell in long ago
    for c, r, k in (((0.45, 0.034, 0.3), (0.145, 0.066, 0.115), 3.0), ((-0.47, 0.027, 0.14), (0.115, 0.055, 0.095), 8.0), ((0.3, 0.024, -0.42), (0.1, 0.048, 0.085), 5.0)):
        turn = (cos(k), 0, sin(k)), Y, (-sin(k), 0, cos(k))
        if k == 3.0:
            draped(c, turn, r, k, (-0.2, 0.9, 0.35), 0.6, 1.0)
        rock(c, turn, r, k, lambda p, q: mix("5d5a62", "8a8378", smooth(-0.3, 0.8, q[1])), 9, 5, low=-0.8, ink=1, facing=lambda m, c=c: sub(m, c))
    to_room()


def bucket_rope_light():
    """the shaft's inside and the sky at its end; it shines by itself"""
    start("int_bucket_rope_light")
    seg = 22
    prof = ((0.49, -0.03), (HOLE, 0.05), (0.42, 0.2), (0.41, 0.33), (0.4, DEEP))
    rows = [[at(r * (1 + 0.012 * sin(9 * t + j * 2)), t, h) for t in (tau * i / seg for i in range(seg))] for j, (r, h) in enumerate(prof)]
    deep = lambda p: dot(sub(p, MOUTH), IN)
    course = lambda p: 0.5 + 0.5 * sin(atan2(p[0], dot(sub(p, MOUTH), FORE)) * 11 + round(deep(p) * 8) * pi)
    shell(rows_of(rows), lambda p, q: mix(mix("b9803f", "ffd88c", smooth(-0.02, 0.2, deep(p))), DAY, smooth(0.12, 0.36, deep(p)) * (0.8 + 0.2 * course(p))), ink=0, facing=lambda m: sub(add(MOUTH, mul(IN, deep(m))), m), crease=180, glow=lambda p, q: 0.4 + 0.5 * smooth(-0.02, 0.3, deep(p)))
    ring = lambda r, h: [at(r, tau * i / seg, h) for i in range(seg)]
    A, B, C = ring(0.405, DEEP - 0.004), ring(0.36, DEEP + 0.004), ring(0.17, DEEP + 0.006)
    mid = at(0, 0, DEEP + 0.006)
    # (the sky: blue, paler toward its edge, where the light is thickest)
    shell(rows_of([A, B, C]) + [[C[i - 1], C[i], mid] for i in range(seg)], lambda p, q: mix("6fc0f0", "c4e9fa", smooth(0.26, 0.41, hypot(p[0], dot(sub(p, MOUTH), FORE)))), ink=0, facing=mul(IN, -1), glow=0.8)
    # one leaf, hanging in from the side, where the sky shows from the entry
    o, u = at(0.4, 2.05, DEEP - 0.07), norm(sub(at(0.05, 3.3, DEEP - 0.11), at(0.4, 2.05, DEEP - 0.07)))
    v = norm(cross(u, IN))
    L = lambda s, w, h=0: add(o, mul(u, s * 1.15 - 0.03), mul(v, w * 1.2), mul(IN, h))
    strip([L(-0.02, 0.0), L(0.1, 0.0)], 0.018, mul(IN, -1), "3c6b35", glow=0.25)
    edge = [(0.1, 0.0), (0.075, 0.03), (0.076, 0.066), (0.112, 0.096), (0.165, 0.09), (0.225, 0.048), (0.272, 0.0)]
    edge += [(s, -w) for s, w in edge[-2:0:-1]]
    rib = L(0.165, 0, -0.014)
    leaf = [[L(*edge[i - 1]), L(*edge[i]), rib] for i in range(len(edge))]
    shell(leaf, lambda p, q: mix("4c8a3c", "9ccb5a", 0.9 if dot(sub(p, o), v) > 0.02 else 0.15), ink=0, facing=mul(IN, -1), glow=0.32)
    to_room()


# ---------------------------------------------------------------- the treasure box
BW, BD, BH = 0.225, 0.135, 0.2   # (half its width, half its depth, its height)
FLOOR = (X, Z, Y)


def rrect(hx, hz, r, n=3):
    out = []
    for cx, cz, a0 in ((-hx + r, -hz + r, pi), (hx - r, -hz + r, 1.5 * pi), (hx - r, hz - r, 0), (-hx + r, hz - r, 0.5 * pi)):
        out += [(cx + cos(a0 + pi / 2 * i / n) * r, cz + sin(a0 + pi / 2 * i / n) * r) for i in range(n + 1)]
    return out


def wood(p, q):
    c = mix(WOOD, WOOD_TOP, 0.75 * clamp(q[1])) if q[1] > 0 else mix(WOOD, WOOD_LOW, -0.8 * q[1])
    return mix(c, WOOD_LOW, 0.4 * (1 - smooth(0.0, 0.06, p[1])))


def treasure_box():
    start("int_treasure_box")
    # the body: two fat boards high, a little wider at its waist
    P = rrect(BW, BD, 0.042)
    seam = 0.103
    R = [(0.012, 0.0), (0.0, 0.012), (-0.006, 0.055), (-0.004, seam - 0.008), (0.004, seam), (-0.004, seam + 0.008), (-0.005, 0.15), (0.0, BH - 0.008), (0.007, BH), (0.022, BH)]
    dark = lambda p, q: mix(WOOD_LOW, "4a2c1d", 0.5) if abs(p[1] - seam) < 0.002 or (p[1] < BH - 0.02 and p[1] > 0.11 and abs(p[0]) < BW - 0.02 and abs(p[2]) < BD - 0.02) else wood(p, q)
    away = lambda m: (m[0], m[1] - 0.1, m[2])
    cushion(P, R, FLOOR, dark, ink=0, bottom=True, top=False, facing=away, crease=50)
    # (its ink belongs to a plain body just under this one: the groove and the foot would break the line)
    cushion(P, [(0.002, 0.008), (-0.003, 0.055), (-0.002, 0.15), (0.004, BH - 0.004)], FLOOR, WOOD, ink=1, top=False, facing=lambda m: (m[0], 0, m[2]))
    cushion(P, [(0.022, BH), (0.028, BH - 0.01), (0.028, 0.115)], FLOOR, dark, ink=0, top=False, facing=lambda m: (-m[0], 0.02, -m[2]), crease=50)
    # a brass shoe on every corner, foot and shoulder
    for sx in (-1, 1):
        for sz in (-1, 1):
            for y0, y1 in ((0.004, 0.058), (0.15, BH + 0.002)):
                rows = []
                for y, w in ((y0, 0.0), (y0 + 0.006, 0.0065), (y1 - 0.006, 0.0065), (y1, 0.0)):
                    r = 0.042 + w
                    arc = [(BW - 0.042, BD - 0.042, pi / 2 * i / 3) for i in range(4)]
                    pts = [(BW - 0.042 + cos(t) * (r + 0.004), BD - 0.042 + sin(t) * (r + 0.004)) for _, _, t in arc]
                    pts = [(pts[0][0], pts[0][1] - 0.028 * (1 - 0.3 * (w == 0)))] + pts + [(pts[-1][0] - 0.028 * (1 - 0.3 * (w == 0)), pts[-1][1])]
                    rows.append([(sx * x, y, sz * z) for x, z in pts])
                shell(rows_of(rows, False), brass, ink=0, facing=lambda m, sx=sx, sz=sz: (sx, 0, sz), crease=60, glow=0.03)
    lid()
    clasp()
    cloth()
    treasures()


HINGE, OPEN = (0, BH + 0.004, -BD + 0.012), 1.92
LD, LH = 0.25, 0.088   # (the lid: how deep, how high)


def lid_at(x, u, v):
    """on the lid: u from its hinge to its front edge, v up from its rim while it is shut"""
    c, s = cos(OPEN), sin(OPEN)
    return add(HINGE, (x, u * s + v * c, u * c - v * s))


def arch(inset, k=1.0):
    """the lid's round back from the hinge over to the front, a seam between its three boards"""
    pts, n = [], 12
    for i in range(n + 1):
        a = pi * (1 - i / n)
        c, s = cos(a), sin(a)
        r = -0.006 if i in (4, 8) and not inset else 0
        u = LD / 2 + (abs(c) ** 0.8) * (1 if c > 0 else -1) * (LD / 2 - inset + r)
        v = 0.03 + (s**0.85 if s > 1e-9 else 0) * (LH - 0.03 - inset + r)
        pts.append((LD / 2 + (u - LD / 2) * k, v * k if not inset else v))
    return [(pts[0][0], 0.0)] + pts + [(pts[-1][0], 0.0)]


def lid():
    seams = {}
    rows = []
    for x, k in ((-BW, 0.93), (-BW + 0.012, 1.0), (-0.08, 1.0), (0.08, 1.0), (BW - 0.012, 1.0), (BW, 0.93)):
        row = [lid_at(x, u, v) for u, v in arch(0, k)]
        for i in (5, 9) if abs(x) < BW else ():
            seams[tuple(round(q, 5) for q in row[i])] = 1
        rows.append(row)
    inner = [[lid_at(x, u, max(0.0, v)) for u, v in arch(0.024)] for x in (-BW + 0.026, BW - 0.026)]
    n = len(rows[0])
    F = [f for f in rows_of(rows, False)]
    fan = lambda row: [[row[i - 1], row[i], lid_at(row[0][0], LD / 2, 0.0)] for i in range(1, n)]
    F += fan(rows[0]) + fan(rows[-1])
    within = fan(inner[0]) + fan(inner[1]) + rows_of(inner, False)
    skin = len(F)
    # its rim, all round
    for e in (0, n - 1):
        F.append([r[e] for r in rows] + [inner[1][e], inner[0][e]])
    for row, q in ((rows[0], inner[0]), (rows[-1], inner[1])):
        a, b = lid_at(row[0][0], LD / 2, 0), lid_at(q[0][0], LD / 2, 0)
        F += [[row[0], q[0], b, a], [row[-1], q[-1], b, a]]
    side = {tuple(round(c, 5) for c in p) for r in inner for p in r}
    out = lid_at(0, LD / 2, 1)
    back = norm(sub(out, lid_at(0, LD / 2, 0)))

    def f(p, q):
        if p in seams:
            return mix(WOOD_LOW, "4a2c1d", 0.5)
        if p in side:
            return mix("7a4d33", "94613f", clamp(0.5 + 0.5 * q[1]))
        return mix(wood(add(p, (0, 0.1, 0)), q), WOOD_TOP, 0.2 * clamp(dot(q, back)))

    hinge = lambda face: all(hypot(p[1] - HINGE[1], p[2] - HINGE[2]) < 0.034 for p in face)
    line = [q for q in F[:skin] if not hinge(q)]   # (the hinge's side rests on the box and the rim looks inward: a line there breaks up)
    for part, ink in ((line, 1), ([q for q in F if q not in line] + within, 0)):
        shell(oriented(part, lid_middle), f, ink=ink, crease=48, facing=lambda m: (0, 0, 0))
    # two hinges behind it
    for s in (-1, 1):
        x = s * 0.125
        pts = [(u, v + 0.004) for u, v in arch(0)[:5]]
        rows = [[lid_at(x - w, u - 0.004, v) for u, v in pts] for w in (0.017, -0.017)]
        shell(rows_of(rows, False), brass, ink=0, facing=back, crease=80)
        tube([(x - 0.024, HINGE[1] - 0.002, HINGE[2] - 0.016, 0.0095), (x + 0.024, HINGE[1] - 0.002, HINGE[2] - 0.016, 0.0095)], 6, brass, ref=Y, ink=0, crease=70)


def lid_middle(m):
    """away from the middle of the lid's own wood, at the place of the lid nearest to m"""
    p = sub(m, HINGE)
    c, s = cos(OPEN), sin(OPEN)
    u, v, x = p[1] * s + p[2] * c, p[1] * c - p[2] * s, p[0]
    if v < 0.0015:
        d = (0, 0, -1)
    else:
        cu, cv = u - LD / 2, max(0, v - 0.0)
        shellness = max(abs(cu) / (LD / 2 - 0.012), sqrt((cu / (LD / 2 - 0.012)) ** 2 + max(0, v - 0.03) ** 2 / (LH - 0.042) ** 2))
        ends = abs(x) / (BW - 0.013)
        if ends > 0.999:
            d = (1 if x > 0 else -1, 0, 0)
        elif abs(x) > BW - 0.0275 and shellness < 0.97:
            d = (-1 if x > 0 else 1, 0, 0)
        else:
            k = 1 if shellness > 1 else -1
            d = (0, cu / LD * 2 * k, max(0, v - 0.03) / LH * k)
    return (d[0], d[1] * s + d[2] * c, d[1] * c - d[2] * s)


def oriented(faces, way):
    """each polygon turned to look along way(its middle)"""
    out = []
    for f in faces:
        g = [p for i, p in enumerate(f) if p != f[i - 1]]
        if len(g) < 3:
            continue
        m = mul(add(*g), 1 / len(g))
        n = (0, 0, 0)
        for i in range(1, len(g) - 1):
            n = add(n, cross(sub(g[i], g[0]), sub(g[i + 1], g[0])))
        out.append(g if dot(n, way(m)) >= 0 else g[::-1])
    return out


def clasp():
    # a plate with a round button on the box, its tongue on the lid's edge; nothing to lock
    z = BD + 0.004
    plate = [(sin(t) * 0.03, 0.163 + cos(t) * 0.031 * (1 if cos(t) < 0 else 0.95)) for t in (tau * i / 12 for i in range(12))]
    cushion(plate, [(0, -0.004), (0, 0.004), (0.005, 0.0075)], (X, Y, Z), brass, (0, 0, z), ink=0, crease=55, bottom=True, glow=0.03)
    ball((0, 0.158, z + 0.012), (0.0125, 0.0125, 0.0105), lambda p, q: mix(BRASS, BRASS_TOP, 0.5 + 0.5 * q[1]), 8, 5, ink=0, crease=180, glow=0.05)
    tongue = [(-0.018, 0.0), (0.018, 0.0), (0.018, 0.032), (0.01, 0.044), (-0.01, 0.044), (-0.018, 0.032)]
    c, s = cos(OPEN), sin(OPEN)
    ax = (X, (0, s, c), (0, -c, s))
    cushion([(u, v - 0.012) for u, v in tongue], [(0, -0.002), (0, 0.004), (0.004, 0.007)], ax, brass, add(lid_at(0, LD + 0.004, 0.012), mul(ax[2], 0.0)), ink=0, crease=55, bottom=True, glow=0.03)


LILAC, LILAC_TOP, LILAC_LOW = "a98fe0", "c9b4f4", "7c5fb4"
WING = 0.45   # (how far the wing is turned toward the pool)


def cloth():
    """a lilac rag heaped in the box, one corner of it hanging over the front"""
    hx, hz = BW - 0.028, BD - 0.028
    nx, nz = 9, 5
    heap = lambda x, z: 0.152 + 0.02 * sin(24 * x + 11 * z + 0.6) * cos(17 * z - 6 * x) + 0.012 * cos(38 * x - 20 * z)
    rows = [[(x, heap(x, z), z) for x in (lerp(-hx, hx, i / nx) for i in range(nx + 1))] for z in (lerp(-hz, hz, j / nz) for j in range(nz + 1))]
    high = {tuple(round(c, 5) for c in p): p[1] for r in rows for p in r}
    shell(rows_of(rows, False), lambda p, q: mix(LILAC_LOW, mix(LILAC, LILAC_TOP, 0.6 * q[1]), smooth(0.13, 0.165, p[1])), ink=0, facing=Y, crease=180, glow=0.05)
    # what hangs out: up from the heap, over the lip, down the boards; folds that widen to its hem
    path = [(BD - 0.075, 0.16), (BD - 0.04, 0.196), (BD - 0.018, 0.2105), (BD + 0.004, 0.209), (BD + 0.016, 0.192), (BD + 0.019, 0.15), (BD + 0.0215, 0.1), (BD + 0.0225, 0.062)]
    n, rows = 12, []
    for j, (z, y) in enumerate(path):
        t = j / (len(path) - 1)
        row = []
        for i in range(n + 1):
            u = i / n
            x = lerp(-0.19 + 0.008 * t, -0.054 + 0.0 * t, u) + 0.004 * sin(9 * u + 2 * t)
            fold = (0.5 - 0.5 * cos(u * tau * 3)) * (0.35 + 0.65 * t)
            edge = 1 if i in (0, n) else 0
            down = 0.02 * abs(sin(3 * pi * u)) ** 0.6 * (j == len(path) - 1)   # (three soft scallops)
            out = (0.012 * fold if j >= 3 else 0) - 0.003 * edge * (j >= 3)
            row.append((x, y - down + (0.008 * fold if j < 4 else 0) - (0.008 * edge if j < 4 else 0), z + out))
        rows.append(row)
    fold = {}
    for j, r in enumerate(rows):
        for i, p in enumerate(r):
            fold[tuple(round(c, 5) for c in p)] = (0.5 - 0.5 * cos(i / n * tau * 3), j / (len(path) - 1))

    def f(p, q):
        k, t = fold[p]
        c = mix("8a6cc2", mix("a98fe0", "c9b4f4", 0.8 * smooth(0.55, 1, k)), 0.1 + 0.9 * smooth(0.0, 0.7, k))
        return mix(c, "8f74c4", 0.75) if t == 1 else c   # (a deeper hem)

    shell(rows_of(rows, False), f, ink=0, facing=lambda m: (0, 1, 1), crease=180, glow=0.03)
    # what draws its line: a flat lens behind it, a little smaller
    z = BD + 0.0105
    rim = [(rows[j][0][0] + 0.007, rows[j][0][1]) for j in (5, 6)] + [(p[0], p[1] + 0.002) for p in rows[-1]] + [(rows[j][n][0] - 0.007, rows[j][n][1]) for j in (6, 5)]
    rim[2], rim[-3] = (rim[2][0] + 0.007, rim[2][1]), (rim[-3][0] - 0.007, rim[-3][1])
    P = [(x, y, z + 0.009 * (1 - smooth(0.05, 0.1, y))) for x, y in rim]
    mid = mul(add(*P), 1 / len(P))
    shell([[P[i - 1], P[i], add(mid, (0, 0, s * 0.003))][::s] for s in (1, -1) for i in range(len(P))], "8f74c4", ink=1, crease=180)


def pebble(c, ax, k, seg, rings, ink):
    """worn, not round: flat, its outline a little uneven"""
    rows = []
    for j in range(rings + 1):
        a = pi * (j / rings - 0.5)
        row = []
        for i in range(seg):
            t = tau * i / seg
            w = 1 + 0.07 * sin(2 * t + 0.7) + 0.05 * sin(3 * t + 2.0)
            row.append(frame(c, ax, sin(t) * cos(a) * (0.066 * w - k), sin(a) * (0.028 - k), cos(t) * cos(a) * (0.052 * w - k)))
        rows.append(row)
    shell(rows_of(rows), lambda p, q: mix("566c88", mix("8fa6bd", "b6c9da", clamp(q[1])), smooth(-0.6, 0.5, q[1])), ink=ink, crease=180, glow=0.06)


HALF = 0.011   # (the treasures' ink belongs to a smaller twin inside each, so that the line round so small a thing is half as wide)


def treasures():
    # one shiny pebble
    c, turn = (-0.12, 0.2, 0.036), 0.3
    ax = ((cos(turn), 0.12, sin(turn)), Y, (-sin(turn), 0, cos(turn)))
    pebble(c, ax, 0, 16, 7, 0)
    pebble(c, ax, HALF, 12, 4, 1)
    n = norm((-0.35, 0.78, 0.5))
    e1 = norm(cross(n, Y))
    e2 = cross(e1, n)
    m = add(c, (n[0] * 0.06, n[1] * 0.0315, n[2] * 0.052))
    dab = [add(m, mul(e1, cos(t) * 0.0165 + sin(t) * 0.004), mul(e2, sin(t) * 0.0085)) for t in (tau * i / 9 for i in range(9))]
    shell([dab], "ffffff", ink=0, facing=n, glow=0.8)

    # a beetle's wing, propped up and turned toward the pool's side, from where one comes: a long domed drop, two veins, a straight inner side
    base, up = (0.006, 0.155, -0.012), norm((0.06, 0.88, -0.4))
    look = (sin(WING), 0.35, cos(WING))
    out = norm(sub(look, mul(up, dot(look, up))))
    side = norm(cross(up, out))
    wide = [(0.0, 0.006), (0.022, 0.026), (0.06, 0.046), (0.1, 0.054), (0.132, 0.047), (0.152, 0.03), (0.162, 0.01)]
    bow = lambda v: 0.031 * sqrt(max(0, sin(pi * clamp((v + 0.006) / 0.172)))) 
    skin = lambda v, w, t, k=0: add(base, mul(up, clamp(v, k, 0.162 - k)), mul(side, (cos(t) * (w - k) + 0.12 * w)), mul(out, sin(t) * max(0.002, bow(v) - k) * (1 if sin(t) > 0 else 0.25)))
    tall = lambda p: dot(sub(p, base), up) / 0.16

    def wing(p, q):
        c = mix(mix("17606c", "2fa79a", smooth(0.0, 0.5, tall(p))), "63d6bb", 0.7 * smooth(0.6, 1.0, dot(q, norm((0.2, 0.85, 0.5)))))
        return mix(c, "14525e", 0.55 * smooth(0.1, -0.5, dot(q, out)))

    for k, seg, ink in ((0, 12, 0), (0.0085, 8, 1)):
        rows = [[skin(v, w, tau * i / seg, k) for i in range(seg)] for v, w in (wide if not k else wide[1:-1])]
        shell(rows_of(rows, True, (True, True)), wing, ink=ink, crease=180, glow=0.08)
    line = lambda t0, t1, w, c, lift, glow, V: strip([add(skin(v, next(lerp(a[1], b[1], (v - a[0]) / (b[0] - a[0])) for a, b in zip(wide, wide[1:]) if a[0] <= v <= b[0]), lerp(t0, t1, (v - V[0]) / (V[-1] - V[0]))), mul(out, lift)) for v in V], w, out, c, glow=glow)
    for t0, t1 in ((1.95, 1.98), (1.2, 1.08)):
        line(t0, t1, [0.002, 0.0055, 0.006, 0.005, 0.0015], "0f4650", 0.0022, 0.03, (0.016, 0.045, 0.08, 0.112, 0.138))
    line(1.55, 1.5, [0.003, 0.0105, 0.0115, 0.003], "d9fff0", 0.0025, 0.45, (0.088, 0.104, 0.122, 0.137))

    # a very small spoon, tarnished: its bowl on the cloth in front, its handle up over the corner behind
    head, foot = (0.112, 0.189, 0.05), (0.168, 0.236, -0.1)
    up = norm(sub(foot, head))
    look = (0.3, 1.0, 0.42)
    out = norm(sub(look, mul(up, dot(look, up))))
    side = norm(cross(up, out))
    silver = lambda p, q: mix(mix("6d6a72", "bdbab8", smooth(-0.3, 0.6, q[1] * 0.8 + q[2] * 0.3)), "8d7a55", 0.45 * smooth(0.0, 1.0, 0.5 + 0.5 * sin(60 * p[2] + 60 * p[0])))
    L = sqrt(dot(sub(foot, head), sub(foot, head)))
    stem = [add(head, mul(up, lerp(0.034, L, t)), mul(out, 0.01 * sin(pi * t))) for t in (0, 0.3, 0.6, 0.85, 1.0)]
    tube([(*p, r) for p, r in zip(stem, (0.0075, 0.0075, 0.0085, 0.0125, 0.0095))], 6, silver, ink=0, crease=180, ref=out)
    line = lambda faces: shell(faces, "3d2416", ink=0, facing=out, crease=180)   # (its line: a dark twin a little larger, just under it)
    under = [add(p, mul(out, -0.002)) for p in stem] + [add(foot, mul(up, 0.006), mul(out, -0.002))]
    line(rows_of([[add(p, mul(side, j * w)) for p, w in zip(under, (0.0125, 0.0125, 0.0135, 0.018, 0.016, 0.011))] for j in (-1, 1)], False))
    c, seg = head, 12
    ring = lambda a, b, h, n=seg: [add(c, mul(side, sin(t) * a), mul(up, cos(t) * b * (1.12 if cos(t) > 0 else 1)), mul(out, h)) for t in (tau * i / n for i in range(n))]
    rows = [ring(0.012, 0.016, -0.0165), ring(0.029, 0.037, -0.009), ring(0.036, 0.0455, 0.002), ring(0.0305, 0.0385, 0.002), ring(0.017, 0.0215, -0.008)]
    F = rows_of(rows) + [[rows[0][i], rows[0][i - 1], add(c, mul(out, -0.0185))] for i in range(seg)] + [[rows[-1][i - 1], rows[-1][i], add(c, mul(out, -0.0105))] for i in range(seg)]
    shell(F, lambda p, q: mix(silver(p, q), "4d4a55", 0.7 * smooth(0.0, 0.007, 0.002 - dot(sub(p, c), out)) * (1 if dot(q, out) > 0.2 else 0)) if dot(sub(p, c), out) < 0.0015 else "d5d2cc", ink=0, crease=45, glow=0.03)
    line(rows_of([ring(0.0415, 0.0505, -0.003, 14), ring(0.031, 0.04, -0.003, 14)]))
    # one small light in its bowl
    m = add(c, mul(side, -0.011), mul(up, 0.012), mul(out, -0.0035))
    shell([[add(m, mul(side, cos(t) * 0.005), mul(up, sin(t) * 0.0085)) for t in (tau * i / 6 for i in range(6))]], "f4f1ea", ink=0, facing=out, glow=0.4)


# ---------------------------------------------------------------- the water lily
PINK, PALE, DEEP_PINK, GOLD = "f59ab8", "ffe4ea", "d9688f", "ffc93f"


def petal(a, foot, length, width, lean, rise, back=False, inner=False):
    """one spoon of a petal, round at its end: it leaves the middle at `foot`, leans `lean` over the water, its sides cup and its tip bends up. back: seen from behind as well.
    -> its left and its right side, each: its widest point, its shoulder, the corner of its round end"""
    out, side = (sin(a), 0, cos(a)), (cos(a), 0, -sin(a))
    rows, along = [], {}
    key = lambda q: tuple(round(v, 5) for v in q)
    for t, w in ((0.0, 0.3), (0.34, 0.72), (0.68, 1.0), (0.9, 0.8), (0.985, 0.42)):
        spot = lambda t: add(mul(out, foot + (length * t) * cos(lean + rise * t)), (0, 0.05 + 0.03 * smooth(0.8, 1, t) + (length * t) * sin(lean + rise * t), 0))
        c = spot(t)
        tan = add(mul(out, cos(lean + 2 * rise * t)), (0, sin(lean + 2 * rise * t), 0))
        up = norm(cross(side, tan))
        up = mul(up, -1) if up[1] < 0 else up
        cup = 0.36 * width * w
        rows.append([add(c, mul(side, -width * w), mul(up, cup)), spot(1.03) if t > 0.95 else c, add(c, mul(side, width * w), mul(up, cup))])
        for j, q in enumerate(rows[-1]):
            along[key(q)] = (t, j == 1)
    F = rows_of(rows, False)

    def f(p, q):
        t, rib = along[p]
        c = mix("c4507c" if inner else DEEP_PINK, PINK, smooth(0.1, 0.62, t) if inner else smooth(0.05, 0.5, t))
        c = mix(c, PALE, 0.95 * smooth(0.6, 1.0, t))
        return mix(c, DEEP_PINK, 0.4 * (1 - 0.8 * t)) if rib else c

    shell(F, f, ink=0, facing=add(Y, mul(out, -0.6)), crease=180, glow=0.07)
    if back:
        shell([[add(p, mul(out, 0.012)) for p in q] for q in F], lambda p, q: mix("b8446f", mix(PINK, PALE, 0.7 * smooth(0.45, 0.62, p[1])), smooth(0.12, 0.5, p[1])), ink=0, facing=add(mul(out, 1), mul(Y, -0.6)), crease=180, glow=0.05)
    return [r[0] for r in rows[2:]], [r[2] for r in rows[2:]]


def lily_flower():
    """eight open petals round five that cup the middle. The ink belongs to one star-shaped dish under them, so that it runs round the whole flower and
    nowhere inside it"""
    start("lily_flower")
    edges = [petal(tau * i / 8, 0.12, 0.88, 0.292, 0.2, 0.3) for i in range(8)]
    for i in range(5):
        petal(tau * (i + 0.5) / 5, 0.13, 0.56, 0.2, 0.46, 0.5, True, True)
    lathe([(0.2, 0.1), (0.25, 0.25), (0.19, 0.36), (0.0, 0.41)], 10, lambda p, q: mix("e08a1c", mix(GOLD, "ffe27a", 0.6 * smooth(0.31, 0.41, p[1])), smooth(0.1, 0.3, p[1])), ink=0, facing=lambda m: (m[0], m[1] - 0.1, m[2]), crease=180, glow=0.14)
    rim, foot = [], []
    for i, (left, right) in enumerate(edges):
        gap = mul(add(edges[i - 1][1][0], left[0]), 0.5)   # (where two neighbours part)
        for p, low in ((gap, 0.05), (left[1], 0.14), (left[2], 0.11), (right[2], 0.11), (right[1], 0.14)):   # (under each petal's rib, which hangs lower than its sides)
            r = hypot(p[0], p[2])
            rim.append((p[0] * (1 - 0.012 / r), p[1] - low, p[2] * (1 - 0.012 / r)))
        foot.append(tau * (i - 0.5) / 8)
    band, heart = [], []   # (only the dish's outer band draws the line: nearer the middle it would show through the petals)
    for y, down in ((0.025, True), (0.05, False)):
        ring = [(sin(a) * 0.29, y, cos(a) * 0.29) for a in foot]
        sink = [(sin(tau * i / 8) * 0.6, y + 0.1, cos(tau * i / 8) * 0.6) for i in range(8)]   # (under each petal's rib)
        B, H = [], [[ring[i - 1], ring[i], (0, -0.24 if down else 0.03, 0)] for i in range(8)]
        for i in range(8):
            edge, e, m, n = rim[5 * i : 5 * i + 5] + [rim[(5 * i + 5) % 40]], sink[i], ring[i], ring[(i + 1) % 8]
            B += [[p, q, e] for p, q in zip(edge, edge[1:])]
            H += [[edge[0], e, m], [e, n, m], [e, edge[-1], n]]
        for F, G in ((band, B), (heart, H)):
            F += [f[::-1] for f in G] if down else G
    for F, ink in ((band, 1), (heart, 0)):
        shell(F, lambda p, q: mix("b84f78", DEEP_PINK, smooth(0.0, 0.4, p[1])), ink=ink, crease=60, glow=0.05, facing=None if ink else lambda m: (0, 0, 0))
    # where it stands the pad hides that line in front: a dark spot on the pad closes it
    spot = [(sin(tau * i / 16) * r, -0.09, cos(tau * i / 16) * r) for i in range(16) for r in (0.57 if i % 2 == 0 else 0.54,)]
    shell([spot], "3d2416", ink=0, facing=Y)


# ---------------------------------------------------------------- the fern
SHADE, LIGHT = "3f7a68", "8fc49a"


RIM = "1d4a42"


def leaflet(o, along, across, up, length, width, k, seen, fine=True):
    """a paddle: narrow where it leaves the stem, round at its end, folded along its rib. The leaf under it is a little larger and nearly black-green:
    that is its line, thinner than the ink's and thinner still from afar"""
    L = lambda s, w, h: add(o, mul(along, s * length), mul(across, w * width), mul(up, h))
    half = ((0.3, 0.33, -0.08), (0.64, 0.5, -0.16), (0.89, 0.37, -0.15), (1.0, 0.13, -0.09)) if fine else ((0.36, 0.38, -0.1), (0.8, 0.46, -0.16), (0.99, 0.16, -0.09))
    A, M = L(0, 0, 0), L(0.58, 0, 0.13 * width)
    left, right = ([L(s, w * j, h * width) for s, w, h in half] for j in (-1, 1))
    rim = [A, *left, *right[::-1]]
    shell([[rim[i - 1], rim[i], M] for i in range(len(rim))], lambda p, q: leafy(p, A, M, k), ink=0, facing=up, crease=180, glow=seen)
    e = 0.0042
    under = [L(-0.02, 0, -0.004)] + [L(s + e / length * (0.4 if s < 0.7 else 1), w * j + j * e / width, h * width - 0.003) for j, H in ((-1, half), (1, half[::-1])) for s, w, h in H]
    shell([[under[0], under[i], under[i + 1]] for i in range(1, len(under) - 1)], RIM, ink=0, facing=up, crease=180, glow=0.02)
    low = [L(-0.02, 0, -0.005), L(0.45, -0.5, -0.17 * width), L(1, -0.16, -0.1 * width), L(1, 0.16, -0.1 * width), L(0.45, 0.5, -0.17 * width)]   # (seen from under it)
    shell([low], mix(SHADE, RIM, 0.45), ink=0, facing=mul(up, -1), crease=180, glow=0.02)


def leafy(p, foot, rib, k):
    c = mix("2f6355", mix(SHADE, LIGHT, 0.55), k)
    p, foot, rib = (tuple(round(v, 4) for v in q) for q in (p, foot, rib))
    return mix(c, "2c5c50", 0.7) if p == foot else mix(c, LIGHT, 0.42) if p == rib else c


def fern():
    start("cave_fern")
    for i, (a, reach, high) in enumerate(((0.15, 0.43, 0.38), (1.45, 0.4, 0.45), (2.6, 0.42, 0.36), (3.85, 0.41, 0.46), (5.1, 0.43, 0.4))):
        out, side = (sin(a), 0, cos(a)), (cos(a), 0, -sin(a))
        at = lambda r, y: add(mul(out, r), (0, y, 0))
        P = spline([(*at(0.015, 0.02), 0.013), (*at(reach * 0.2, high * 0.62), 0.0105), (*at(reach * 0.55, high * 0.99), 0.0085), (*at(reach * 0.88, high * 0.86), 0.006), (*at(reach * 1.0, high * 0.62), 0.003)], 40)
        tube([P[j] for j in (0, 10, 22, 40)], 3, lambda p, q: mix("2a5448", "4f8a66", smooth(0.02, 0.4, p[1])), ref=side, ink=0, ends=(False, False), crease=180)
        for j in range(4):
            m = 12 + int(6.6 * j)
            o, t = P[m][:3], norm(sub(P[min(40, m + 2)][:3], P[m - 2][:3]))
            up = norm(cross(t, side))
            if up[1] < 0:
                up = mul(up, -1)
            size = (0.145, 0.16, 0.142, 0.108)[j]
            for s in (-1, 1):
                d = norm(add(mul(side, s), mul(t, 0.42 + 0.09 * j), mul(up, -0.12)))
                n = norm(sub(up, mul(d, dot(up, d))))
                leaflet(o, d, norm(cross(n, d)), n, size, size * 0.64, 0.12 + 0.2 * j + 0.16 * (i % 2), 0.03, j < 2)
        o, t = P[-3][:3], norm(sub(P[-1][:3], P[-4][:3]))
        n = norm(cross(side, t))
        n = mul(n, -1) if dot(n, out) < 0 else n
        leaflet(o, t, side, n, 0.095, 0.06, 0.95, 0.04, False)
    # one young curl, still shut
    a = 0.85
    out = (sin(a), 0, cos(a))
    pts = [(0.03, 0.02, 0.016), (0.05, 0.16, 0.015), (0.062, 0.28, 0.014)]
    for j in range(7):
        q, r = -0.25 + j * 0.95, 0.044 * (1 - 0.12 * j)
        pts.append((0.106 - cos(q) * r, 0.312 + sin(q) * r, 0.0135 - 0.0004 * j))
    tube([(*add(mul(out, r), (0, y, 0)), w) for r, y, w in pts], 3, lambda p, q: mix("4f7f3c", "8fb84c", smooth(0.05, 0.27, p[1])), ref=cross(out, Y), ink=0, ends=(False, False), crease=180, glow=0.03)
    # moss it stands in: low, three lobes to it
    rows = [[(sin(t) * r * w, y, cos(t) * r * w) for t, w in ((t, 1 + 0.17 * sin(3 * t + 0.6) + 0.07 * sin(2 * t)) for t in (tau * i / 16 for i in range(16)))] for r, y in ((0.135, -0.002), (0.1, 0.026))]
    shell(rows_of(rows) + [[rows[-1][i - 1], rows[-1][i], (0, 0.036, 0)] for i in range(16)], lambda p, q: mix("2f4c33", "4f7644", smooth(0.0, 0.03, p[1])), ink=0, facing=Y, crease=180, glow=0.02)


# ---------------------------------------------------------------- the mushrooms
CREAM, CREAM_LOW, GILL, GILL_LOW = "f6e6c8", "8f7462", "f3ddb4", "c79b78"
RED, RED_TOP, RED_LOW = "d63a2c", "f0694a", "8f2028"


def leaning(x, z):
    """the axes of something that leans by x to the right and z to the front (rad, small)"""
    up = norm((x, 1, z))
    side = norm(cross(up, Z))
    return side, up, cross(side, up)


def dome(at, axes, profile, seg, color, turn=0, wave=0.0, seed=0, **o):
    """a cap: (radius, height) from the middle of its underside, round the rim, to its top, no rounder than a grown thing is. color(a, k, r, h): the angle,
    the row, the radius and the height there. -> on(a, k, lift): the point `lift` over its skin at angle a, row k (any number between two rows)"""
    def spot(a, k, lift=0.0):
        j = min(len(profile) - 2, int(k))
        f = k - j
        (r0, h0), (r1, h1) = profile[j : j + 2]
        r, h = lerp(r0, r1, f), lerp(h0, h1, f)
        l = hypot(r1 - r0, h1 - h0)
        r, h = r + (h1 - h0) / l * lift, h - (r1 - r0) / l * lift
        w = 1 + wave * (sin(2 * a + seed) + 0.6 * sin(3 * a + 2.1 * seed + 1))
        big = max(q[0] for q in profile)
        return frame(at, axes, sin(a) * r * w, h + wave * 0.5 * big * sin(3 * a + seed) * (r / big) ** 2 * (k < len(profile) - 3), cos(a) * r * w)

    look, rows = {}, []
    for k in range(len(profile)):
        rows.append([])
        for i in range(seg):
            a = turn + tau * i / seg
            p = tuple(round(c, 5) for c in spot(a, k))
            look[p] = color(a, k, *profile[k])
            rows[-1].append(p)
    glow = o.pop("glow", None)
    shell(rows_of(rows), lambda p, n: look[p], crease=180, glow=(lambda p, n: glow(*look[p])) if glow else 0, **o)
    return spot


def wart(on, a, k, size, r, rise, seed, seg=10, steep=1.0, tint=CREAM):
    """a raised patch of a cap's old veil, no two of one shape: `size` its half width, `r` the cap's radius there, `steep` metres a row"""
    def ring(q, lift):
        out = []
        for i in range(seg):
            t = tau * i / seg
            w = size * q * (1 + 0.1 * sin(2 * t + seed) + 0.025 * sin(3 * t + seed * 1.7))
            out.append(on(a + sin(t) * w / r, k + cos(t) * w / steep, lift))
        return out

    low, high, mid = ring(1.0, -0.0012), ring(0.78, rise * 0.84), on(a, k, rise)
    F = rows_of([low, high]) + [[high[i - 1], high[i], mid] for i in range(seg)]
    lows = {tuple(round(c, 5) for c in p) for p in low}
    c = on(a, k, -size)
    shell(F, lambda p, n: mix(tint, "a8593f", 0.55) if p in lows else tint, ink=0, facing=lambda m: sub(m, c), crease=180, glow=0.04)


def tuft(x, z, r, wide, seed, seg=8):
    """a flat cushion of moss at a mushroom's foot, dark: the lamp's light falls right on it"""
    ring = lambda q, y: [(x + sin(a) * r * q * wide * (1 + 0.14 * sin(3 * a + seed)), y, z + cos(a) * r * q * (1 + 0.14 * sin(3 * a + seed))) for a in (tau * i / seg for i in range(seg))]
    low, high, mid = ring(1, -0.002), ring(0.72, r * 0.42), (x, r * 0.55, z)
    shell(rows_of([low, high]) + [[high[i - 1], high[i], mid] for i in range(seg)], lambda p, n: mix("2c3f24", "5c7a34", p[1] / (r * 0.55)), ink=0, facing=Y, crease=180)


def toadstool(x, z, h, r, lean, seg, seed, warts):
    """one of the two little ones: its cap's rim at the height h"""
    axes = leaning(*lean)
    at = (x + lean[0] * h * 0.6, h, z + lean[1] * h * 0.6)
    P = spline([(x, -0.002, z, r * 0.46), (x, h * 0.3, z, r * 0.38), (*add(at, mul(axes[1], r * 0.12)), r * 0.26)], 3)
    tube(P, 8, lambda p, n: mix(CREAM_LOW, CREAM, smooth(-0.01, h * 0.7, p[1])), crease=180, glow=0.03, ends=(False, False))
    def paint(a, k, q, y):
        return mix(GILL_LOW, GILL, 0.5) if k < 1 else mix(RED_LOW, RED, 0.25) if k == 1 else mix(mix(RED_LOW, RED, 0.75), RED_TOP, smooth(0.1, 0.95, y / r) * 0.9) if k > 2 else mix(RED_LOW, RED, 0.7)
    prof = [(0, 0.05 * r), (0.9 * r, -0.16 * r), (r, 0.02 * r), (0.9 * r, 0.3 * r), (0.64 * r, 0.58 * r), (0.3 * r, 0.75 * r), (0, 0.79 * r)]
    on = dome(at, axes, prof, seg, paint, turn=seed, wave=0.02, seed=seed)
    for a, k, s in warts:
        wart(on, a, k, s, r * 0.8, 0.0035, seed + a, 7, steep=0.4 * r)


def mushroom_stool():
    """Puddle's seat: a fat cap with a hollow in its top, two young ones at its foot, and the one he reads by"""
    start("int_mushroom_stool")
    # the stem: a pear on a wide foot, a frill round its neck
    def stem(p, n):
        c = mix(CREAM_LOW, CREAM, smooth(0.0, 0.07, p[1]))
        return mix(c, "a87c68", 0.75 * smooth(0.09, 0.128, p[1]))   # (in the shade of its frill, and of the cap)
    prof = [(0.092, -0.002), (0.101, 0.014), (0.09, 0.042), (0.083, 0.078), (0.074, 0.118), (0.057, 0.165), (0.05, 0.21), (0.056, 0.292)]
    rows = [[((r * (1 + (0.05 if k < 3 else 0.02) * sin(3 * a + 0.8))) * sin(a), y, (r * (1 + (0.05 if k < 3 else 0.02) * sin(3 * a + 0.8))) * cos(a)) for a in (tau * i / 18 for i in range(18))] for k, (r, y) in enumerate(prof)]
    shell(rows_of(rows, True, (True, True)), stem, crease=180)
    n = 22
    frill = [[(r * (1 + 4 * e * sin(7 * a)) * sin(a), y + e * sin(7 * a), r * (1 + 4 * e * sin(7 * a)) * cos(a)) for a in (tau * i / n for i in range(n))] for r, y, e in ((0.05, 0.178, 0), (0.08, 0.168, 0.001), (0.101, 0.138, 0.007))]
    shell(rows_of(frill), lambda p, q: mix("fff6e0", "dcb98e", smooth(0.15, 0.178, p[1])), ink=0, facing=Y, crease=180, glow=0.03)
    # the cap
    def cap(a, k, r, h):
        if k < 2:
            return mix(GILL_LOW, GILL, (round(a / tau * 28) % 2) * 0.9)
        if k == 2:
            return mix(RED_LOW, "d98a62", 0.35)
        c = mix("c4503a", RED, 0.3) if k in (3, 4) else mix(RED_LOW, RED, smooth(0.26, 0.335, h))
        c = mix(c, RED_TOP, 0.85 * smooth(0.33, 0.395, h) * (0.85 + 0.15 * sin(a + 0.6)))
        return mix(c, RED_LOW, 0.5 * (1 - smooth(0.02, 0.075, r)))   # (the hollow he sits in)
    prof = [(0, 0.3), (0.155, 0.284), (0.176, 0.266), (0.194, 0.27), (0.199, 0.286), (0.191, 0.312), (0.177, 0.342), (0.152, 0.37), (0.117, 0.39), (0.078, 0.3994), (0.034, 0.3977), (0, 0.3974)]
    on = dome((0, 0, 0), (X, Y, Z), prof, 28, cap, wave=0.012, seed=0.7)
    for i, (a, k, s) in enumerate(((0.35, 6.75, 0.03), (1.3, 6.1, 0.022), (2.05, 6.9, 0.026), (2.95, 6.3, 0.03), (3.95, 6.8, 0.022), (4.75, 6.3, 0.031), (5.55, 6.85, 0.023), (6.05, 5.35, 0.018), (0.85, 5.1, 0.016), (4.3, 5.0, 0.015))):
        wart(on, a, k, s, 0.16, 0.0062, i * 1.9, 12 if s > 0.028 else 10, steep=0.036)
    # the young ones, each its own way up
    toadstool(0.19, 0.09, 0.145, 0.062, (0.17, -0.14), 16, 0.4, ((0.5, 3.6, 0.0125), (2.6, 3.9, 0.011), (4.6, 3.5, 0.012)))
    toadstool(0.128, 0.19, 0.09, 0.049, (-0.2, -0.06), 14, 2.2, ((0.2, 3.7, 0.011), (2.3, 3.5, 0.009), (4.4, 4.0, 0.01)))
    # his lamp: a bell on a stem that bends to it
    at, axes, r = (-0.24, 0.24, 0.1), leaning(-0.1, 0.1), 0.072
    P = spline([(-0.198, -0.002, 0.135, 0.024), (-0.222, 0.055, 0.128, 0.018), (-0.256, 0.14, 0.108, 0.0145), (*add(at, mul(axes[1], 0.03)), 0.0135)], 6)
    tube(P, 7, lambda p, q: mix("7d6a4c", mix("eadfbe", "ffc76a", smooth(0.13, 0.24, p[1])), smooth(-0.01, 0.1, p[1])), crease=180, glow=lambda p, q: 0.3 * smooth(0.08, 0.24, p[1]), ends=(False, False))
    def bell(a, k, q, y):
        return ("ffe9a6", 0.75) if k < 2 else ("ffd877", 0.66) if k == 2 else (mix("ffc24e", "f59a2c", smooth(0.1, 0.8, y / r)), 0.56 - 0.16 * smooth(0.0, 0.9, y / r))
    prof = [(0, 0.1 * r), (0.9 * r, -0.22 * r), (1.04 * r, -0.24 * r), (0.9 * r, 0.05 * r), (0.8 * r, 0.42 * r), (0.6 * r, 0.76 * r), (0.3 * r, 0.96 * r), (0, 1.01 * r)]
    glowing(at, axes, prof, 18, bell, 0.01, 1.0)
    # moss: three uneven swells of it creep up the foot (between them it is under the stem), and a cushion at each of the others' feet
    n, grown = 21, lambda a: max(0.0, 0.55 * sin(a + 0.9) + 0.6 * sin(3 * a + 0.4)) ** 0.7
    rings = [[((r + out * g) * sin(a), y + up * g, (r + out * g) * cos(a)) for a, g in ((a, grown(a)) for a in (tau * i / n for i in range(n)))] for r, out, y, up in ((0.096, 0.046, -0.002, 0), (0.093, 0.036, 0.0, 0.022), (0.076, 0.012, 0.004, 0.046))]
    shell(rows_of(rings), lambda p, q: mix("1d2b18", "4f6e2c", smooth(0.0, 0.04, p[1])), ink=0, facing=lambda m: (m[0], 0.1, m[2]), crease=180)
    for i, (x, z, r, wide) in enumerate(((0.178, 0.125, 0.036, 1.2), (-0.198, 0.137, 0.036, 1.15))):
        tuft(x, z, r, wide, i * 2.1)


def glowing(at, axes, prof, seg, paint, wave, seed):
    """a cap with light in it. paint -> (colour, glow)"""
    light = {}

    def color(a, k, r, h):
        c, g = paint(a, k, r, h)
        light[rgb_of(c)] = g
        return rgb_of(c)

    return dome(at, axes, prof, seg, color, turn=seed, wave=wave, seed=seed, glow=lambda *c: light[c])


def rgb_of(c):
    return mix(c, c, 0)


def glowcaps():
    """four bells of his secret garden: light from inside, strongest at the rim and in the gills, which show through the skin as faint ribs"""
    start("grotto_glowcaps")
    for i, (x, z, h, r, seg, foot, lean) in enumerate((
        (0, 0, 0.3, 0.12, 20, (0.035, -0.015), (-0.1, 0.1)), (0.17, 0.08, 0.19, 0.085, 14, (0.11, 0.05), (0.18, 0.06)),
        (-0.13, 0.14, 0.15, 0.075, 14, (-0.085, 0.09), (-0.16, 0.16)), (0.04, -0.17, 0.12, 0.06, 14, (0.03, -0.12), (0.06, -0.12)))):  # fmt: skip
        big = i == 0
        axes = leaning(*lean)
        top = add((x, h, z), mul(axes[1], 0.25 * r))
        P = spline([(foot[0], -0.002, foot[1], 0.3 * r), (lerp(foot[0], x, 0.22), h * 0.42, lerp(foot[1], z, 0.22), 0.2 * r), (*top, 0.16 * r)], 4 if big else 2)
        tube(P, 8 if big else 5, lambda p, q: mix("3c7478", "cdeee0", smooth(-0.02, h * 0.6, p[1])), crease=180, glow=lambda p, q: 0.04 + 0.18 * smooth(h * 0.3, h, p[1]), ends=(False, False))

        def paint(a, k, q, y):
            if q > 0 and y < 0:
                return ("a8f4de", 0.5) if k == 1 else ("b4f5e2", 0.4)
            rib = round((a - i * 1.3) / tau * seg) % 2
            d = smooth(0.05, 0.85, y / r)
            return mix(mix("46d2ba", "2bb5a4", rib), "178e8a", d), 0.33 - 0.16 * d
        prof = [(0, 0.05), (0.88, -0.2), (1.02, -0.22), (0.88, 0.1), (0.75, 0.46), (0.45, 0.76), (0, 0.87)] if big else [(0, 0.05), (1.02, -0.2), (0.88, 0.12), (0.7, 0.52), (0.38, 0.79), (0, 0.87)]
        glowing((x, h, z), axes, [(q * r, y * r) for q, y in prof], seg, paint, 0.015, i * 1.3)


LIMITS = {   # (1.6 times the brief's budgets, which its contract allows a piece a player stands next to; the five ferns are counted so too)
    "int_bucket_rope": 4180, "int_bucket_rope_light": 300, "int_treasure_box": 2400, "lily_flower": 512, "cave_fern": 960,
    "int_mushroom_stool": 2240, "grotto_glowcaps": 700,
}  # fmt: skip

if __name__ == "__main__":
    bucket_rope()
    bucket_rope_light()
    treasure_box()
    lily_flower()
    fern()
    mushroom_stool()
    glowcaps()
    count = {k: len(m["indices"]) // 3 for k, m in meshes.items()}
    for name, m in meshes.items():
        bad, loose = check(name, m)
        P = [v[:3] for v in m["vertices"]]
        box = " ".join(f"{min(p[i] for p in P):.3f}..{max(p[i] for p in P):.3f}" for i in range(3))
        ink = sum(1 for i in m["indices"][::3] if m["vertices"][i][-1])
        print(f"{name}: {count[name]} of {LIMITS[name]} triangles ({ink} inked), box {box}, flat {bad}, open ink edges {loose}", flush=True)
        m.pop("look")
    over = [name for name, limit in LIMITS.items() if count[name] > limit]
    if over:
        print("over their budget:", ", ".join(over))
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "kit.json"
        source.write_text(json.dumps(meshes))
        subprocess.run(["node", Path(__file__).with_name("pack.mjs"), source], cwd=ROOT, check=True)
    assert (ROOT / "assets/models/kit_grotto.glb").stat().st_size <= 250_000
    if over:
        raise SystemExit(1)
