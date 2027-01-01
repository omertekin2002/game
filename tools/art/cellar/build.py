"""The Lamplighters' cellar works: the stair well, its two lids, the oil pipe, the Wick Wheel, the hanging sign, the
pit-plate. Metres in the piece's own frame: +Y up, its front to +Z, the origin where js/props-dungeon.js,
js/props-interior.js and js/props-interior-home.js have it."""

import json
import subprocess
import sys
import tempfile
from math import atan2, cos, hypot, pi, sin, sqrt, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lamplighter-kit"))
from shapes import (
    X, Y, Z, add, ball, check, clamp, cross, cushion, dot, frame, lathe, lerp, meshes, mix, mul, norm, outline_normals, rows_of, shell, smooth, spline, start, strip, sub, tube,
)  # fmt: skip

ROOT = Path(__file__).resolve().parents[3]
PLANK, PALE, GROOVE = "a8744c", "c99566", "5e3c28"
BRASS, BRIGHT, OLD, GREEN = "ad7d30", "ecc062", "6e481f", "6fa89a"
ROOTS, ROOT_LIGHT, ROOT_DARK = "7d5238", "a4714c", "4c2f20"
PIT = "2e211c"
NEG = mul(Z, -1)


def brass(p, n):
    """brass: light on its shoulders, dark underneath"""
    k = n[1] * 0.66 + n[2] * 0.28 + n[0] * 0.1
    return mix(BRASS, BRIGHT, k * 1.05) if k > 0 else mix(BRASS, OLD, -k * 1.3)


def aged(at, w=0.012):
    """brass with a breath of verdigris round the heights (or places) `at(p)` calls a joint"""
    return lambda p, n: mix(brass(p, n), GREEN, 0.6 * (1 - smooth(0, w, abs(at(p)))))


def wood(base=PLANK, light=PALE, dark=GROOVE):
    return lambda p, n: mix(base, light, 0.75 * n[1]) if n[1] > 0 else mix(base, dark, -0.8 * n[1])


def root(pts, n, sides, lobe=0.11, twist=1.1, turns=3, tone=0.0, ink=1, ends=(True, True), shade=None, turn=0.3, glow=0):
    """a gnarled root along pts (x, y, z, radius): `turns` low ridges that wind round it, dark between them"""
    P = spline(pts, n)
    side, rows, form = None, [], {}
    along = 0.0
    for i, q in enumerate(P):
        p, r = q[:3], q[3]
        t = norm(sub(P[min(n, i + 1)][:3], P[max(0, i - 1)][:3]))
        side = side or norm(cross(t, Y if abs(t[1]) < 0.9 else X))
        side = norm(sub(side, mul(t, dot(side, t))))
        up = cross(side, t)
        if i:
            along += sqrt(dot(sub(p, P[i - 1][:3]), sub(p, P[i - 1][:3])))
        row = []
        for k in range(sides):
            a = turn + tau * k / sides
            w = cos(turns * (a - turn) + along * twist * tau)
            v = add(p, mul(side, cos(a) * r * (1 + lobe * w)), mul(up, sin(a) * r * (1 + lobe * w)))
            v = tuple(round(c, 5) for c in v)
            form[v] = w
            row.append(v)
        rows.append(row)

    def color(p, m):
        c = mix(ROOTS, ROOT_LIGHT, 0.12 + 0.62 * m[1] + 0.34 * form.get(p, 0) + tone) if m[1] > -0.3 else mix(ROOTS, ROOT_DARK, 0.7)
        c = mix(c, ROOT_DARK, 0.45 * clamp(-form.get(p, 0)))
        return shade(p, m, c) if shade else c

    shell(rows_of(rows, True, ends), color, ink=ink, crease=75, glow=glow)


def rrect(x0, x1, y0, y1, r, n=4):
    """a rectangle's outline, its corners rounded by r (one number, or one a corner: x0y0, x1y0, x1y1, x0y1)"""
    r = r if isinstance(r, (list, tuple)) else (r,) * 4
    out = []
    for (cx, cy, a0), q in zip(((x0, y0, pi), (x1, y0, 1.5 * pi), (x1, y1, 0), (x0, y1, 0.5 * pi)), r):
        sx, sy = 1 if cx == x0 else -1, 1 if cy == y0 else -1
        m = n if q > 0.05 else 1
        for i in range(m + 1):
            a = a0 + pi / 2 * i / m
            out.append((cx + sx * q + cos(a) * q, cy + sy * q + sin(a) * q))
    return out


UP = (X, Z, Y)   # (a shape cut out over the floor: across, fore, its height)


# ---------------------------------------------------------------- the stair well
DOOR, SILL = (0, -0.74, -1.0), -1.13   # (the way on: its light's middle, the floor in it)
STEPS, RUN = 6, 2 / 6


def near_door(p, reach=1.75):
    d = sqrt((p[0] * 0.8) ** 2 + (p[1] - DOOR[1]) ** 2 + (p[2] - DOOR[2]) ** 2)
    return (1 - smooth(0.35, reach, d)) ** 1.5


def lit(c, k=0.75):
    return lambda p, n: mix(c(p, n) if callable(c) else c, "ffb964", near_door(p) * k)


def glows(k=0.42):
    return lambda p, n: k * near_door(p) ** 1.4


def doorway(k=1.0, out=0.0, n=14):
    """the round-headed way on, from its left foot over to its right: k times as large about its light, `out` wider all round"""
    hw, cy = 0.5 + out, -0.7
    P = [(-hw, SILL), (-hw - 0.012, lerp(SILL, cy, 0.5))] + [(-cos(pi * i / n) * hw, cy + sin(pi * i / n) * (hw - 0.02)) for i in range(n + 1)] + [(hw + 0.012, lerp(SILL, cy, 0.5)), (hw, SILL)]
    return [(x * k, SILL if y == SILL and k > 0.8 else max(SILL, DOOR[1] + (y - DOOR[1]) * k)) for x, y in P]


def stairwell():
    start("stairwell")
    # its earth walls: dark under the rim, warm toward the way on
    earth = lit(lambda p, n: mix("54341f", "2a1912", smooth(-0.85, -0.05, p[1])))
    for s in (-1, 1):
        rows = [[(s * 1.0, y, z) for z in (1.0, 0.45, -0.1, -0.6, -1.0)] for y in (-0.0, -0.3, -0.7, -1.36)]
        shell(rows_of(rows, False), earth, ink=0, facing=(-s, 0, 0), glow=glows(0.3))
    hole = doorway(1.0, 0.02)
    back = []

    def edge(x, y):
        dy = y - DOOR[1]
        k = min(1.0 / abs(x) if abs(x) > 1e-6 else 9, (-DOOR[1] if dy > 0 else 1.3 + DOOR[1]) / abs(dy) if abs(dy) > 1e-6 else 9)
        return (x * k, DOOR[1] + dy * k, -1.0)

    for a, b in zip(hole, hole[1:]):
        e, f = edge(*a), edge(*b)
        back.append([(*a, -1.0), (*b, -1.0), f] + ([(e[0] if abs(abs(e[0]) - 1) < 1e-6 else f[0], 0.0 if a[1] > DOOR[1] else -1.3, -1.0)] if abs(e[0] - f[0]) > 1e-6 and abs(e[1] - f[1]) > 1e-6 else []) + [e])
    shell(back, earth, ink=0, facing=Z, glow=glows(0.3))
    # the ground under the steps, seen only between them
    shell([[(-1.03, -0.2, 1.02), (1.03, -0.2, 1.02), (1.03, -1.3, -1.02), (-1.03, -1.3, -1.02)]], lit("2a1a12", 0.35), ink=0, facing=Y, glow=glows(0.08))
    # six half logs, no two alike
    wob = [(0.02, -0.012, 0.0), (-0.03, 0.02, 0.01), (0.035, 0.012, -0.012), (-0.015, -0.02, 0.008), (0.03, 0.016, 0.0), (0.0, 0.0, 0.0)]
    for i in range(STEPS):
        yaw, roll, dx = wob[i]
        y0, z0, h = -0.2 * (i + 1) + 0.06, 1 - RUN * (i + 0.5), 0.142 + 0.007 * sin(i * 2.6)
        at = lambda x, u, y: (x, y0 + y + roll * x, z0 + u + yaw * x + 0.012 * sin(5 * x + i * 1.7))
        xs = (-1.0, -0.38, 0.3, 1.0)
        top = [[at(x, u, 0.004 if u == 0 else -0.008) for x in xs] for u in (h - 0.024, 0.0, -(h - 0.024))]
        def cut(p, n, i=i, z0=z0, yaw=yaw):   # worn pale at the far edge, in the shade of the log above at the near one
            c = mix(mix("85522f", "a06a40", 0.5 + 0.5 * sin(i * 2.1)), "5e3a26", 0.7 * smooth(0.35, 1.0, abs(p[0])))
            k = p[2] - z0 - yaw * p[0]
            return mix(mix(c, "3a2217", 0.9 * smooth(-0.03, 0.12, k)), "dda873", 0.75 * smooth(0.0, -0.12, k) * (1 - 0.75 * smooth(0.35, 1, abs(p[0]))))

        shell(rows_of(top, False), lit(cut, 0.3), ink=0, facing=Y, glow=glows(0.26))
        for s in (-1, 1):
            side = [[at(x, s * u, y) for x in xs] for u, y in ((h - 0.024, -0.008), (h, -0.05), (h - 0.03, -0.14))]
            shell(rows_of(side, False), lit(lambda p, n, y0=y0: mix("5a3826", "8a5b3c", smooth(-0.13, 0.0, p[1] - y0)), 0.5), ink=0, facing=(0, 0, s), glow=glows(0.26))
    # the first log is the sill: it closes the floor's edge on the open side
    rows = []
    for x, up, fat in ((-1.0, 0.03, 0.03), (-0.8, 0.022, 0.012), (-0.52, 0.006, -0.006), (-0.2, 0.002, 0.014), (0.12, 0.008, 0.004), (0.42, 0.0, -0.012), (0.75, 0.018, 0.008), (1.0, 0.032, 0.03)):   # worn low where feet go, fat at its ends
        rows.append([(x, y + (up if y > -0.05 else 0), z) for z, y in ((1.018, -0.24), (1.024, -0.05), (1.006, 0.002), (0.945 - fat / 2, 0.016), (0.872 - fat, 0.004), (0.828 - fat, -0.04), (0.83 - fat, -0.16))])
    shell(rows_of(rows, False), lambda p, n: mix("4c2f20", mix("93603a", PLANK, 0.5 + 0.5 * sin(4 * p[0])), smooth(0.7, 0.99, n[1])), ink=0, facing=lambda c: sub(c, (c[0], -0.12, 0.93)), crease=70)
    # broad ribs of root down its walls, one in each back corner
    warm = lambda p, n, c: mix(c, "ffb964", 0.42 * near_door(p))
    for s in (-1, 1):
        root([(s * 0.97, 0.0, -0.94, 0.12), (s * 0.95, -0.4, -0.95, 0.09), (s * 0.99, -0.8, -0.96, 0.1), (s * 0.93, -1.3, -0.9, 0.13)], 5, 6, ink=0, ends=(False, False), shade=warm, glow=glows(0.2))
        root([(s * 0.99, 0.02, 0.06 + 0.12 * s, 0.13), (s * 0.99, -0.3, 0.0 + 0.1 * s, 0.1), (s * 1.0, -0.7, -0.08 + 0.12 * s, 0.11), (s * 0.98, -1.2, -0.04 + 0.12 * s, 0.13)], 5, 7, ink=0, ends=(False, False), shade=warm, glow=glows(0.2))
    # the doorway's frame: one stout root bent round, and a thin one that winds over it
    thick = [0.115, 0.1, 0.088, 0.094, 0.082, 0.09, 0.08, 0.092, 0.084, 0.094, 0.1, 0.118]
    W = spline([(-0.6, -1.32)] + doorway(1.0, 0.06, 10)[1:-1] + [(0.6, -1.32)], len(thick) - 1)
    K = [(x + 0.012 * sin(i * 2.2), y, lerp(-0.945, -0.9, smooth(-0.75, -0.3, y)), r) for i, ((x, y), r) in enumerate(zip(W, thick))]
    inside = lambda p, n, c: mix(mix(c, ROOT_DARK, 0.35), "ffa94a", 0.7 * clamp(-(n[0] * p[0] + n[1] * (p[1] - DOOR[1])) / max(0.01, hypot(p[0], p[1] - DOOR[1]))))
    root(K, 30, 8, ink=1, shade=inside, glow=lambda p, n: 0.08 + 0.34 * clamp(-(n[0] * p[0] + n[1] * (p[1] - DOOR[1])) / max(0.01, hypot(p[0], p[1] - DOOR[1]))))
    rim()


def rim():
    """the roots round the hole, open on Pip's side, where the two ends dive into the floor"""
    P = [
        (-1.12, -0.12, 1.34, 0.03), (-1.03, 0.004, 1.17, 0.07), (-0.962, 0.045, 0.9, 0.103), (-0.955, 0.046, 0.45, 0.094), (-0.972, 0.05, 0.0, 0.106), (-0.96, 0.044, -0.45, 0.095),
        (-0.965, 0.048, -0.72, 0.1), (-0.915, 0.05, -0.915, 0.108), (-0.72, 0.048, -0.965, 0.1), (-0.38, 0.044, -0.962, 0.094), (0.05, 0.05, -0.95, 0.108), (0.42, 0.044, -0.96, 0.095), (0.73, 0.048, -0.965, 0.1), (0.915, 0.05, -0.915, 0.108),
        (0.965, 0.048, -0.72, 0.1), (0.96, 0.045, -0.4, 0.094), (0.952, 0.05, 0.08, 0.106), (0.972, 0.046, 0.52, 0.095), (0.96, 0.045, 0.92, 0.104), (1.035, 0.004, 1.18, 0.07), (1.13, -0.12, 1.33, 0.03),
    ]  # fmt: skip
    root(P, 46, 8, lobe=0.1, twist=0.75)
    # thinner ones that grew over it
    for V, r in (
        ([(-1.075, 0.02, 0.62), (-1.02, 0.12, 0.42), (-0.93, 0.145, 0.16), (-0.86, 0.1, -0.1), (-0.845, 0.02, -0.26)], 0.036),
        ([(-0.36, 0.0, -0.86), (-0.22, 0.1, -0.87), (0.02, 0.152, -0.93), (0.26, 0.12, -1.02), (0.4, 0.02, -1.06)], 0.038),
        ([(0.85, 0.02, 0.3), (0.87, 0.11, 0.44), (0.955, 0.146, 0.68), (1.05, 0.1, 0.86), (1.09, 0.0, 0.98)], 0.036),
    ):
        root([(*p, r * k) for p, k in zip(V, (0.6, 1, 1.1, 0.95, 0.55))], 8, 5, lobe=0, tone=0.12)


EYE = (0, 1.05, 2.3)   # (where Pip looks into the well from)


def beam(p):
    """how far from the middle of the doorway a point behind it looks from there: 0 the middle, 1 its frame"""
    k = (EYE[2] + 0.94) / (EYE[2] - p[2])
    return hypot(p[0] * k / 0.5, (EYE[1] + (p[1] - EYE[1]) * k + 0.67) / 0.47)


TUNNEL = [(1.0, -0.9), (0.985, -1.14), (0.95, -1.36), (0.8, -1.54), (0.52, -1.64), (0.24, -1.675)]   # (its size, how far in)
GLOW = [(0.0, "ffe2a0", 0.95), (0.34, "ffd285", 0.88), (0.6, "f0a84e", 0.72), (0.84, "b06a30", 0.42), (1.03, "4a2815", 0.12), (1.2, "2b190f", 0.03)]


def beamed(p):
    q = beam(p)
    for (a, c, g), (b, d, h) in zip(GLOW, GLOW[1:]):
        if q <= b:
            k = clamp((q - a) / (b - a))
            return mix(c, d, k), lerp(g, h, k)
    return GLOW[-1][1:]


def stairwell_light():
    """the way on: a round root-dark burrow with its path, bending up into one light; no corner in it anywhere"""
    start("stairwell_light")
    cy, n = -0.72, 12
    arch = [(-0.5, SILL), (-0.512, -0.92)] + [(-cos(pi * i / n) * 0.5, -0.7 + sin(pi * i / n) * 0.48) for i in range(n + 1)] + [(0.512, -0.92), (0.5, SILL), (0.25, SILL), (0, SILL), (-0.25, SILL)]
    ring = lambda k, z, out=1.0: [(x * k * out, cy + (y - cy) * k * (out if y > SILL else 1), z) for x, y in arch]
    rows = [ring(k, z, 1.05 if i == 0 else 1) for i, (k, z) in enumerate(TUNNEL)]
    end = (0, cy, -1.685)
    shell(rows_of(rows) + [[rows[-1][i - 1], rows[-1][i], end] for i in range(len(arch))], lambda p, m: beamed(p)[0], ink=0, facing=lambda q: (-q[0], cy - q[1], 0.25), glow=lambda p, m: beamed(p)[1], crease=180)
    # the steps go on into it: low treads, each dark at its near edge and lit along its far one, fading as they reach the light
    deep = lambda z: next(lerp(j[0], k[0], (j[1] - z) / (j[1] - k[1])) for j, k in zip(TUNNEL, TUNNEL[1:]) if z >= k[1])
    cuts = [-0.93, -1.1, -1.25, -1.38, -1.48, -1.55]
    for i, (z0, z1) in enumerate(zip(cuts, cuts[1:])):
        skew, dim = (0.02, -0.024, 0.018, -0.012, 0.0)[i], (0.8, 0.66, 0.5, 0.34, 0.2)[i]
        rows = []
        for f, h in ((0, 0.004), (0.3, 0.024), (1, 0.034)):
            z = lerp(z0, z1, f)
            w = 0.47 * deep(z)
            rows.append([(x, cy + (SILL - cy) * deep(z) + h, z + skew * x / w * (f < 1)) for x in (-w, 0.02, w)])
        edge = {tuple(round(v, 5) for v in q): j for j, row in enumerate(rows) for q in row}

        def tread(p, m, edge=edge, dim=dim):
            j = edge[p]
            return mix(mix(beamed(p)[0], "c98a52", 0.4 * dim), "4a2614", dim * (0.95, 0.35, 0.0)[j]), beamed(p)[1] * (1 - dim * (0.85, 0.35, 0.0)[j]) + 0.06

        shell(rows_of(rows, False), lambda p, m, t=tread: t(p, m)[0], ink=0, facing=Y, glow=lambda p, m, t=tread: t(p, m)[1], crease=180)


# ---------------------------------------------------------------- the lids
def trapdoor(z0, z1, y, two_sided, hx=0.862, light=0.0, r0=0.2, r1=0.2, wood=(PLANK, PALE), tones=(0.18, 0.5, 0.05, 0.42, 0.25)):
    """five broad planks, the outer ones round-cornered, side by side over a dark board: from z0 to z1, their top at y"""
    n, gap, t = 5, 0.011, 0.075
    widths = [0.345, 0.36, 0.33, 0.352, 0.337]
    k = 2 * hx / sum(widths)
    # (a lid that never swings has a board as wide as the roots round it: no gap at its corners)
    dark = rrect(-hx + 0.03, hx - 0.03, z0 + 0.03, z1 - 0.03, 0.12, 1) if two_sided else rrect(-0.91, 0.91, z0 - 0.06, z1 - 0.03, 0.06, 1)
    cushion(dark, [(0, y - t * 0.62), (0, y - t * 0.42)], UP, mix(GROOVE, "2a1a12", 0.35) if two_sided else "6e452e", ink=0, bottom=two_sided)
    x = -hx
    for i, w in enumerate(widths):
        w *= k
        a, b = x + gap / 2, x + w - gap / 2
        ea, eb = z0 + (0.0, 0.012, 0.004, 0.016, 0.002)[i], z1 - (0.004, 0.014, 0.0, 0.01, 0.003)[i]
        r = 0.022
        c = {0: (r0, r, r, r1), 4: (r, r0, r1, r)}.get(i, r)
        P = rrect(a, b, ea, eb, c, 3 if two_sided else 4)
        tone = tones[i]
        face = lambda p, m, q=tone: mix(mix(mix(mix(*wood, q), "e3b888", light), GROOVE, 0.42 * clamp(-m[1]) + 0.3 * (1 - abs(m[1]))), wood[1], 0.35 * smooth(0.35, 0.75, m[1]) * (1 - smooth(0.8, 0.95, m[1])))
        R = [(0.012, y - t), (0, y - t + 0.012), (0, y - 0.02), (0.018, y)] if two_sided else [(0, y - t), (0, y - 0.02), (0.018, y)]
        cushion(P, R, UP, face, ink=1, bottom=two_sided, crease=62)
        for side in (1,):   # a line or two of grain
            for u, v0, v1, bend in (((0.32, 0.12, 0.52, 0.012), (0.68, 0.45, 0.9, -0.014)) if i % 2 else ((0.62, 0.08, 0.6, -0.012),)):
                q = [(lerp(a, b, u) + bend * sin(pi * s), y + 0.0015 if side > 0 else y - t - 0.0015, lerp(ea, eb, lerp(v0, v1, s))) for s in (0, 0.33, 0.67, 1)]
                strip(q, [0.002, 0.011, 0.011, 0.002], (0, side, 0), mix(PLANK, GROOVE, 0.55))
        x += w
    return y - t


def stud(at, up, r, seg=7):
    """a round nail head"""
    u = norm(cross(up, X if abs(up[0]) < 0.8 else Z))
    v = cross(up, u)
    row = lambda k, h: [add(at, mul(u, cos(tau * j / seg) * r * k), mul(v, sin(tau * j / seg) * r * k), mul(up, h * r)) for j in range(seg)]
    A, B = row(1, 0), row(0.72, 0.42)
    shell(rows_of([A, B]) + [[B[j - 1], B[j], add(at, mul(up, 0.56 * r))] for j in range(seg)], lambda p, n: mix(BRASS, BRIGHT, 0.2 + 0.8 * clamp(dot(n, norm(add(up, (0.2, 0.5, 0.3)))))), ink=0, facing=up, crease=85)


def batten(z, y, side, half, skew=0.0, tone=("8c5b3a", "ad7a50")):
    """a cross board on the face at height y (side 1: on top, -1: under it), pinned at both ends"""
    t = 0.036
    P = [(-half, -0.075), (half, -0.075), (half, 0.075), (-half, 0.075)] if side < 0 else rrect(-half, half, -0.075, 0.075, 0.026)
    ax = (norm((1, 0, skew)), norm((-skew, 0, 1)), (0, side, 0))
    f = lambda p, m: mix(mix(*tone, 0.5 + 0.5 * m[1] * side), GROOVE, 0.55 * (1 - abs(m[1])))
    cushion(P, [(0, -0.008), (0, t - 0.014), (0.014, t)], ax, f, (0, y, z), ink=1, bottom=side < 0, crease=62)
    for s in (-1, 1):
        stud(add((0, y + side * t, z), mul(ax[0], s * (half - 0.09))), (0, side, 0), 0.027, 5 if side < 0 else 7)


def nook_lid():
    start("nook_lid")
    y = 0.108
    trapdoor(-0.855, 1.0, y, False, r0=0.2, r1=0.12, wood=("a87646", "d4a464"), tones=(0.4, 0.95, 0.15, 0.8, 0.5))
    for z, skew in ((-0.55, 0.012), (0.6, -0.014)):
        batten(z, y, 1, 0.79, skew, ("6b4428", "85583a"))
    # the ring: a clasp on a round plate holds its far edge, its near one lies on the plank
    zc, R = 0.04, 0.168
    c = (0, y, zc - R)
    lathe([(0.092, 0.0), (0.088, 0.012), (0.074, 0.017), (0, 0.018)], 16, lambda p, n: mix(brass(p, n), OLD, 0.45), (0, y, zc - R - 0.012), ink=1, crease=50)
    high = lambda z: y + lerp(0.024, 0.04, clamp((zc + R - z) / (2 * R)))
    tube([(sin(a) * R, high(zc - cos(a) * R), zc - cos(a) * R, 0.0235) for a in (tau * i / 24 for i in range(24))], 7, brass, ref=Y, closed=True)
    rows = [[(x, y + h, c[2] + d) for x in (-0.05, -0.038, 0.038, 0.05)] for d, h in ((0.05, 0.016), (0.04, 0.05), (0.018, 0.067), (-0.018, 0.067), (-0.045, 0.045), (-0.075, 0.016))]
    for q in rows:
        q[0], q[3] = add(q[0], (0, -0.01, 0)), add(q[3], (0, -0.01, 0))
    shell(rows_of(rows, False), brass, ink=0, facing=Y, crease=60)
    # its shade on the planks
    sh = [(sin(a) * R, y + 0.0022, zc + 0.012 - cos(a) * R) for a in (tau * i / 16 for i in range(17))]
    strip(sh, 0.06, Y, mix(PLANK, GROOVE, 0.5))


def sealed_hatch():
    start("int_sealed_hatch")
    y = 0.165
    under = trapdoor(0.14, 1.975, y, True, 0.874, 0.6, 0.09, 0.13)
    for z in (0.52, 1.6):
        batten(z, under, -1, 0.74, 0.014 if z < 1 else -0.012)
    lip = [(-0.76, 1.9), (0.76, 1.9), (0.76, 1.955), (-0.76, 1.955)]   # an edge board under its front: no light gets out while it is shut
    cushion(lip, [(0.0, under + 0.004), (0, 0.03), (0.008, 0.022)], UP, mix(PLANK, GROOVE, 0.35), ink=1, crease=50)
    # two straps over the rim to the hinge
    for s in (-1, 1):
        x = s * 0.52
        rows = []
        for z, h, w in ((-0.012, 0.118, 0.034), (0.03, 0.166, 0.04), (0.2, y + 0.012, 0.046), (0.4, y + 0.012, 0.058), (0.47, y + 0.012, 0.03)):
            rows.append([(x - w, h - 0.012, z), (x - w + 0.01, h + 0.006, z), (x + w - 0.01, h + 0.006, z), (x + w, h - 0.012, z)])
        shell(rows_of(rows, True, (True, True)), lambda p, n: mix(brass(p, n), OLD, 0.45), ink=1, crease=60)
        stud((x, y + 0.017, 0.39), Y, 0.024, 6)
    # the root that holds it shut: one thick S, pressed into the planks, both its ends curled in and flat on them
    P = [(-0.6, 0.158, 0.93, 0.022), (-0.68, 0.18, 1.1, 0.06), (-0.62, 0.196, 1.34, 0.088), (-0.42, 0.208, 1.5, 0.094), (-0.18, 0.213, 1.42, 0.099), (-0.02, 0.215, 1.15, 0.101), (0.12, 0.213, 0.86, 0.099), (0.34, 0.207, 0.68, 0.093), (0.57, 0.192, 0.73, 0.084), (0.68, 0.18, 0.95, 0.058), (0.61, 0.158, 1.12, 0.02)]
    root(P, 21, 7, lobe=0.15, twist=0.8)
    # one closed glowbud on it, on a short stalk
    c, up = (0.02, 0.345, 1.08), norm((0.1, 1, 0.32))
    root([(-0.03, 0.28, 1.06, 0.04), (0.0, 0.33, 1.07, 0.03), (*add(c, mul(up, 0.02)), 0.034)], 2, 6, lobe=0, tone=0.1, ends=(False, False), ink=0)
    side = norm(cross(up, X))
    ax = (norm(cross(side, up)), up, side)
    rows, seg = [], 12
    for r, h in ((0.05, 0.0), (0.104, 0.04), (0.122, 0.1), (0.1, 0.165), (0.05, 0.225), (0.0, 0.275)):   # six folded petals round one light
        rows.append([frame(c, ax, sin(a) * r * k, h, cos(a) * r * k) for a, k in ((tau * i / seg + 1.6 * h, 1.03 if i % 2 == 0 else 0.96) for i in range(seg))])
    heat = lambda p: dot(sub(p, c), up)
    seam = {tuple(round(v, 5) for v in q) for R in rows[:-1] for q in R[1::2]}
    shell(rows_of(rows), lambda p, n: mix(mix("d9822a", "f6b445", smooth(0.0, 0.12, heat(p))), "ffe2a0", smooth(0.12, 0.25, heat(p))) if p not in seam else mix("b8661e", "f0b04a", smooth(0.02, 0.24, heat(p))), glow=lambda p, n: 0.2 + 0.5 * smooth(0.06, 0.24, heat(p)), crease=180)
    for i in range(4):   # and the sepals that hold it
        a = tau * (i + 0.5) / 4
        o = add(mul(ax[0], sin(a)), mul(ax[2], cos(a)))
        w = norm(cross(o, up))
        at = lambda r, h, k: add(c, mul(o, r), mul(up, h), mul(w, k))
        A, B, C, D, E = at(0.04, -0.02, 0.0), at(0.1, 0.035, -0.072), at(0.1, 0.035, 0.072), at(0.13, 0.055, 0), at(0.15, 0.17, 0)
        shell([[A, B, D], [A, D, C], [B, E, D], [D, E, C]], lambda p, n: mix("5c8038", "a3c463", smooth(0, 0.12, heat(p))), ink=0, facing=o, crease=80)


# ---------------------------------------------------------------- the oil pipe
PIPE, COLLAR = 0.05, 0.0725
PIPE_LOW, PIPE_TOP, PIPE_LIT = "6f5426", "a07c38", "d8b45e"   # (a dull brass, one oil with the wheel's)


def half_tube(rows, color, n=8, low=-0.35, **o):
    """the part of a tube that shows over the moss: rows of (middle, across, up, radius)"""
    A = [low + (pi - 2 * low) * i / n for i in range(n + 1)]
    R = [[add(c, mul(u, cos(a) * r), mul(v, sin(a) * r)) for a in A] for c, u, v, r in rows]
    shell(rows_of(R, False), color, crease=50, facing=o.pop("facing", lambda q: Y), **o)


def pipe_brass(p, n):
    c = mix(PIPE_LOW, PIPE_TOP, smooth(0.0, 0.7, n[1]))
    c = mix(c, PIPE_LIT, 0.75 * smooth(0.9, 0.985, n[1]))   # one thin line of light along its back
    return mix(c, "3a2614", 0.75 * (1 - smooth(-0.005, 0.03, p[1])))


def collar(at, u, v, t, r=COLLAR, half=0.058, rivets=True, floor=True):
    """a fat collar round a pipe along t"""
    prof = [(-half - 0.004, PIPE - 0.006), (-half, r - 0.004), (-half + 0.006, r), (half - 0.006, r), (half, r - 0.004), (half + 0.004, PIPE - 0.006)]

    def f(p, n):
        k, d = n[1] if floor else n[0] * 0.8 + n[2] * 0.2, dot(sub(p, at), t)
        c = mix(mix("7a5a28", "bc9443", smooth(0.0, 0.8, k)), "ecca72", 0.7 * smooth(0.8, 1.0, k))
        away = sqrt(max(0, dot(sub(p, at), sub(p, at)) - d * d))
        return mix(c, GREEN, 0.7) if away < r - 0.01 else c

    if not floor:
        prof = [prof[0], (-half, r), (half, r), prof[-1]]
    if floor:
        half_tube([(add(at, mul(t, d)), u, v, q) for d, q in prof], f, facing=lambda q: add(sub(q, at), mul(Y, 0.02)), ink=1)
    else:
        lathe([(q, d) for d, q in prof], 9, f, at, (u, t, v), ink=1, crease=50)
    if rivets:
        for a in (0.5, 1.2, pi - 1.2, pi - 0.5):
            o = add(mul(u, cos(a)), mul(v, sin(a)))
            b, w = add(at, mul(o, r - 0.001)), norm(cross(o, t))
            q = [add(b, mul(t, 0.0105 * cos(j * tau / 8)), mul(w, 0.0105 * sin(j * tau / 8))) for j in range(8)]
            shell([[q[j - 1], q[j], add(b, mul(o, 0.0075))] for j in range(8)], lambda p, n: mix("a07c38", "e6c46a", dot(sub(p, b), o) / 0.0075), ink=0, facing=o, crease=180)


def oil_pipe():
    start("int_oil_pipe")
    half_tube([((0, 0, z), X, Y, PIPE) for z in (-0.5, 0.5)], pipe_brass, facing=Y, ink=1)
    collar((0, 0, 0), X, Y, Z)


ELBOW = 0.2   # (js/props-interior.js hatchLayout: where the straight pipe stops short of a corner)


def elbow():
    """round a corner, from the run that comes in along +z of it to the one that leaves along +x"""
    start("int_oil_pipe_elbow")
    c, rows = (ELBOW, 0, ELBOW), []
    A = [pi / 2 * i / 6 for i in range(7)]
    for a in A:   # a = 0: on the +z arm
        o = (-cos(a), 0, -sin(a))
        rows.append((add(c, mul(o, ELBOW)), o, Y, PIPE + 0.006))
    half_tube(rows, pipe_brass, facing=lambda q: Y, ink=1)
    collar((0, 0, ELBOW), X, Y, Z, half=0.036)
    collar((ELBOW, 0, 0), Z, Y, X, half=0.036)


def riser():
    """where the pipe starts: out of the wall (-x) under the lantern, down it, and away over the floor along +z"""
    start("int_oil_pipe_riser")
    wall, x = -0.158, -0.082
    P = [(wall - 0.05, 1.5, 0), (wall + 0.03, 1.497, 0), (x - 0.012, 1.46, 0), (x, 1.38, 0), (x, 0.8, 0), (x, 0.24, 0), (x + 0.012, 0.11, 0.022), (x * 0.55, 0.028, 0.1), (0, 0, ELBOW), (0, 0, ELBOW + 0.03)]
    tube([(*p, PIPE - 0.004) for p in P], 8, lambda p, n: mix(mix(PIPE_LOW, PIPE_TOP, smooth(-0.2, 0.6, n[0] + 0.3 * n[1])), PIPE_LIT, 0.7 * smooth(0.8, 0.98, n[0] + 0.25 * n[1])), ends=(False, False), crease=80)
    lathe([(0.108, 0.0), (0.108, 0.036), (0.095, 0.047), (0.054, 0.049)], 12, brass, (wall, 1.5, 0), (Z, X, Y), crease=50)
    for y in (0.42, 1.14):
        collar((x, y, 0), Z, X, Y, half=0.04, floor=False)
    collar((0, 0, ELBOW + 0.02), X, Y, Z, half=0.036)


# ---------------------------------------------------------------- the Wick Wheel
HUB = 0.7


def wheel_post():
    start("int_wick_wheel")
    c = (0, 0, -0.27)
    # a stepped base of oak, a turned brass column
    lathe([(0.285, -0.03), (0.285, 0.055), (0.268, 0.075), (0.222, 0.078), (0.222, 0.135), (0.204, 0.155), (0.12, 0.158)], 18, wood("8a5633", "b07748", "4c2f20"), c, crease=50)
    lathe([(0.226, 0.092), (0.231, 0.1), (0.231, 0.116), (0.226, 0.124)], 18, brass, c, ink=0, facing=lambda q: (q[0], 0, q[2] + 0.27), crease=70)
    lathe([(0.13, 0.15), (0.13, 0.175), (0.085, 0.21), (0.07, 0.3), (0.09, 0.4), (0.12, 0.45), (0.12, 0.5)], 12, brass, c, crease=60)
    # the valve: one round body, an amber window in its brow
    z0, z1 = -0.42, -0.13
    body = [(0.12, z0 - 0.02), (0.215, z0), (0.272, z0 + 0.03), (0.29, z0 + 0.075), (0.29, z1 - 0.075), (0.272, z1 - 0.03), (0.24, z1 - 0.012), (0.105, z1 + 0.004), (0.085, z1 + 0.05), (0.06, z1 + 0.055)]
    lathe(body, 24, lambda p, n: mix(mix(brass(p, n), "6e4c22", 0.8), OLD, 0.45 * (1 - smooth(0.0, 0.03, abs(hypot(p[0], p[1] - HUB) - 0.24))) * (n[2] > 0.5)), (0, HUB, 0), (X, Z, mul(Y, -1)), crease=55)
    # the window: a brass cup on its brow, clear of the hub, a dark ring round the light
    w, AX = (0, HUB + 0.212, z1 - 0.05), (X, Z, mul(Y, -1))
    lathe([(0.104, -0.06), (0.108, 0.075), (0.1, 0.086), (0.09, 0.08), (0.084, 0.066)], 16, lambda p, n: mix(brass(p, n), "3a2414", 0.95 * (hypot(p[0], p[1] - w[1]) < 0.095)), w, AX, ink=1, crease=50)
    lathe([(0.085, 0.066), (0.055, 0.082), (0, 0.09)], 16, lambda p, n: mix("f08a1c", "ffc45a", 1 - hypot(p[0], p[1] - w[1]) / 0.085), w, AX, ink=0, facing=Z, crease=180, glow=lambda p, n: 0.6 + 0.15 * (1 - hypot(p[0], p[1] - w[1]) / 0.085))
    # two fat pipes: out of its sides, back, and into the wall
    for s in (-1, 1):
        P = [(s * 0.2, 0.68, -0.275, 0.07), (s * 0.34, 0.68, -0.275, 0.07), (s * 0.48, 0.695, -0.3, 0.07), (s * 0.57, 0.75, -0.4, 0.07), (s * 0.6, 0.83, -0.55, 0.07), (s * 0.6, 0.89, -0.72, 0.07), (s * 0.6, 0.91, -0.9, 0.07), (s * 0.6, 0.91, -1.03, 0.07)]
        tube(spline(P, 9), 9, brass, ends=(False, False), crease=80)
        lathe([(0.092, -0.028), (0.1, -0.018), (0.1, 0.018), (0.092, 0.028)], 12, aged(lambda p: abs(p[0]) - 0.312 - 0.028, 0.012), (s * 0.312, 0.68, -0.275), (Y, X, Z), crease=50)
        lathe([(0.15, -0.04), (0.15, 0.03), (0.138, 0.044), (0.096, 0.046), (0.094, 0.074), (0.07, 0.076)], 16, aged(lambda p: p[2] + 0.925, 0.01), (s * 0.6, 0.91, -1.0), (X, Z, mul(Y, -1)), crease=50)
        for i in range(4):
            a = tau * i / 4 + 0.3
            stud((s * 0.6 + cos(a) * 0.121, 0.91 + sin(a) * 0.121, -0.956), Z, 0.014, 5)


def wheel_rim():
    start("int_wick_rim")
    AX = (X, Z, mul(Y, -1))
    seg = 36
    # the felloe: a broad brass tyre, light on its edges, round a lip of oak
    ring = lambda prof, col, out, g=0: shell(rows_of([[(sin(a) * r, cos(a) * r, z) for a in (tau * i / seg for i in range(seg))] for r, z in prof]), col, crease=52, facing=out, glow=g)
    ring([(0.41, -0.036), (0.392, 0.0), (0.41, 0.032)], lambda p, n: mix("7c4a2b", "a66c40", 0.35 + 0.45 * n[2] + 0.3 * n[1]), lambda q: add(mul(norm((q[0], q[1], 0)), -0.01), (0, 0, q[2])))
    tyre = lambda p, n: mix(mix("bb8f3c", "eccb70", clamp(1.1 * smooth(0.012, 0.028, abs(hypot(p[0], p[1]) - 0.444)) - 0.3 + 0.45 * n[1])), OLD, 0.8 * clamp(-n[2]))
    ring([(0.41, 0.032), (0.421, 0.043), (0.444, 0.046), (0.468, 0.041), (0.482, 0.012), (0.478, -0.03), (0.41, -0.036)], tyre, lambda q: add(mul(norm((q[0], q[1], 0)), 0.01 * (hypot(q[0], q[1]) - 0.43)), (0, 0, q[2])), 0.07)
    # six turned spokes and, past the tyre, six rounded grips
    for i in range(6):
        a = tau * i / 6
        d = (sin(a + pi / 6), cos(a + pi / 6), 0)
        ax = (norm(cross(d, Z)), d, Z)
        lathe([(0.03, 0.07), (0.025, 0.16), (0.04, 0.25), (0.025, 0.34), (0.036, 0.405)], 6, lambda p, n: mix("9a6238", "d09a62", 0.3 + 0.5 * n[2] + 0.3 * n[1]), (0, 0, 0), ax, ink=1, facing=lambda q: sub(q, mul(d, dot(q, d))), crease=80)
        lathe([(0.02, 0.472), (0.024, 0.49), (0.036, 0.525), (0.027, 0.558), (0, 0.572)], 8, lambda p, n: mix("7a4a2b", "b87c4a", 0.35 + 0.4 * n[2] + 0.4 * n[1]), (0, 0, 0), ax, crease=180)
    # the hub, a smooth boss
    lathe([(0.075, -0.046), (0.096, -0.02), (0.096, 0.03), (0.078, 0.062), (0.042, 0.082), (0, 0.089)], 16, lambda p, n: mix("b8903f", "e6c46a", 0.25 + 0.5 * n[2] + 0.35 * n[1]), (0, 0, 0), AX, crease=70, glow=0.12)


# ---------------------------------------------------------------- the sign
def sign():
    start("int_sign")
    # a crooked branch for a post, three toes of root, one arm that forks
    root([(-0.5, -0.1, 0.0, 0.105), (-0.47, 0.1, 0.0, 0.092), (-0.41, 0.55, 0.012, 0.074), (-0.475, 1.05, -0.012, 0.07), (-0.45, 1.55, -0.02, 0.066), (-0.5, 1.95, -0.012, 0.062), (-0.46, 2.18, 0.0, 0.05), (-0.5, 2.31, 0.0, 0.036)], 15, 8, lobe=0.1, twist=0.5, ends=(False, True))
    root([(-0.42, 0.98, 0.02, 0.034), (-0.35, 1.03, 0.05, 0.03), (-0.31, 1.1, 0.06, 0.022)], 2, 5, lobe=0, ends=(False, True), tone=0.1)   # a twig that broke off
    for a, l in ((0.5, 0.24), (2.5, 0.22), (4.4, 0.23)):
        d = (sin(a), 0, cos(a))
        root([(*add((-0.48, 0.2, 0), mul(d, 0.03)), 0.05), (*add((-0.48, 0.07, 0), mul(d, 0.12)), 0.048), (*add((-0.48, -0.03, 0), mul(d, l)), 0.03)], 2, 6, lobe=0, ends=(False, False))
    root([(-0.47, 1.86, -0.01, 0.052), (-0.3, 2.03, 0.0, 0.05), (-0.05, 2.09, 0.012, 0.045), (0.2, 2.065, 0.006, 0.04), (0.45, 2.12, 0.0, 0.034), (0.63, 2.1, 0.0, 0.022)], 9, 6, lobe=0.08, twist=0.8)
    root([(0.1, 2.07, 0.0, 0.036), (0.24, 2.17, -0.02, 0.031), (0.3, 2.3, -0.03, 0.018)], 3, 5, lobe=0, ends=(False, True))
    # the board, a little askew on its two ropes
    t, cx, cy = -0.035, 0.115, 1.56
    ax = ((cos(t), sin(t), 0), (-sin(t), cos(t), 0), Z)
    c = (cx, cy, 0.0)
    P = rrect(-0.43, 0.43, -0.27, 0.27, 0.12, 4)
    wooden = lambda p, n: mix(mix(PLANK, PALE, 0.3 + 0.35 * n[1] + 0.25 * n[2]), GROOVE, 0.5 * clamp(-n[1]) + 0.25 * clamp(-n[2]))
    frame_board(P, ax, c, wooden)
    face = [(u - n[0] * 0.056, v - n[1] * 0.056) for (u, v), n in zip(P, outline_normals(P))]
    mid = frame(c, ax, 0, 0, 0.021)
    F = [[frame(c, ax, *face[i - 1], 0.018), frame(c, ax, *face[i], 0.018), mid] for i in range(len(face))]
    glow = lambda p, n: 0.2
    shell(F, lambda p, n: "ead6ac" if p[2] > 0.02 else "d3b988", ink=0, facing=Z, glow=glow, crease=80)
    for v in (-0.085, 0.095):   # its back: three boards
        strip([frame(c, ax, u, v + 0.004 * sin(u * 9), -0.0345) for u in (-0.4, -0.1, 0.15, 0.4)], [0.004, 0.012, 0.012, 0.004], NEG, GROOVE)
    # three loose waves and a leaf
    ink = "6b4630"
    for v, u0, u1, w, h, f in ((0.12, -0.27, 0.26, 0.026, 0.017, 2.1), (0.012, -0.28, 0.2, 0.026, 0.018, 1.8), (-0.1, -0.26, 0.02, 0.026, 0.016, 1.2)):
        n = 11 if u1 > 0.1 else 6
        L = [frame(c, ax, lerp(u0, u1, i / n), v + h * sin(tau * f * i / n + v * 20), 0.0225) for i in range(n + 1)]
        strip(L, [w * (0.45 + 0.55 * sin(pi * clamp(0.12 + 0.76 * i / n))) for i in range(n + 1)], Z, ink)
    leaf((0.2, -0.115), 0.55, 0.15, ax, c)
    for u in (-0.27, 0.27):   # the ropes: round the arm, down to the board
        top = frame(c, ax, u, 0.27, 0.0)
        x = top[0]
        y = {True: 2.066, False: 2.088}[u < 0]
        rope = lambda p, n: mix("a98a5c", "d9c08c", 0.5 + 0.5 * n[1] + 0.2 * n[2])
        foot, m = frame(c, ax, u, 0.275, 0.0), 5
        line = [(lerp(x + 0.004, foot[0], i / m) + 0.016 * sin(pi * i / m) * (1 if u < 0 else -1), lerp(y - 0.058, foot[1], i / m), 0.008 * sin(pi * i / m), 0.0165 if i % 2 else 0.0148) for i in range(m + 1)]
        dark = {round(q[1], 3) for q in line[::2]}   # (its strands: thin and dark, fat and pale by turns)
        shade = lambda p, n: mix(rope(p, n), "7a5c38", 0.5 * (min(abs(p[1] - q) for q in dark) < 0.004))
        tube(line, 5, shade, turn=0.3, ref=Z, ends=(False, False), crease=85)
        tube([(x + 0.004 + 0.008 * sin(a), y + cos(a) * 0.056, sin(a) * 0.056, 0.0195) for a in (tau * i / 8 for i in range(8))], 4, rope, ref=X, turn=pi / 4, closed=True)
        ball(frame(c, ax, u, 0.283, 0), (0.033, 0.024, 0.033), rope, 7, 3)


def frame_board(P, ax, c, color):
    """the frame's round-edged wood, open in front where the face lies, closed behind"""
    N = outline_normals(P)
    row = lambda inset, h: [frame(c, ax, u - n[0] * inset, v - n[1] * inset, h) for (u, v), n in zip(P, N)]
    R = [row(0.02, -0.034), row(0, -0.018), row(0, 0.02), row(0.013, 0.036), row(0.044, 0.036), row(0.056, 0.014)]
    shell(rows_of(R, True, (True, False)), color, crease=55)


def leaf(at, turn, l, ax, c):
    d, s = (cos(turn), sin(turn)), (-sin(turn), cos(turn))
    q = lambda u, v, h=0.0235: frame(c, ax, at[0] + d[0] * u + s[0] * v, at[1] + d[1] * u + s[1] * v, h)
    K = [(-0.5, 0.0), (-0.36, 0.17), (-0.1, 0.27), (0.16, 0.22), (0.5, 0.0)]
    for side, col in ((1, "7fa04a"), (-1, "5f8238")):
        shell([[q(l * u0, 0, 0.026), q(l * u1, 0, 0.026), q(l * u1, side * l * v1), q(l * u0, side * l * v0)] for (u0, v0), (u1, v1) in zip(K, K[1:])], col, ink=0, facing=Z, glow=0.12)
    strip([q(-l * 0.78, -0.01, 0.0245), q(-l * 0.5, 0, 0.0265), q(l * 0.3, 0, 0.0275)], [0.012, 0.011, 0.003], Z, "4c6a2c")


# ---------------------------------------------------------------- the pit-plate
def pitplate():
    start("int_pitplate")
    # the pit: warm and dark, deepest under the middle
    m = 30
    ring = lambda r, y: [(sin(tau * i / m) * r, y, cos(tau * i / m) * r) for i in range(m)]
    mid = (0, 0.013, 0)
    R = [ring(1.0, 0.014), ring(0.8, 0.0135)]
    shell(rows_of(R) + [[a, b, mid] for a, b in zip(R[1], R[1][1:] + R[1][:1])], lambda p, n: mix("5a3a28", "2a1a14", smooth(0.98, 0.55, hypot(p[0], p[2]))), ink=0, facing=Y, glow=0.1)
    # rounded, uneven stones, dished toward the pit
    sizes = [1.0, 1.16, 0.9, 1.08, 1.2, 0.88, 1.05, 0.95, 1.14, 0.92, 1.1, 0.98, 1.04]
    a, total = 0.2, sum(sizes)
    # (they lie in one bed, and only that is inked: from across the hall the ring stays one pale ring)
    m = 32
    bed = [ring(q, y) for q, y in ((0.966, -0.028), (0.966, 0.004), (1.0, 0.016), (1.13, 0.018), (1.202, 0.004), (1.202, -0.028))]
    shell(rows_of(bed + bed[:1]), "57463a", ink=1, crease=60)
    for i, k in enumerate(sizes):
        w = k / total * tau
        a0, a1 = a + 0.006, a + w - 0.006
        a += w
        r0, r1 = 0.95 + 0.01 * sin(i * 2.3), 1.198 + 0.007 * sin(i * 1.7 + 1)
        top = 0.054 + 0.004 * sin(i * 3.1)
        rows, n = [], 5
        for j in range(n + 1):
            q = lerp(a0, a1, j / n)
            e = 1 if j in (0, n) else 0
            x0, x1, y = r0 + 0.008 * e, r1 - 0.016 * e, top - 0.013 * e
            rows.append([(sin(q) * r, h, cos(q) * r) for r, h in ((x0, 0.0), (x0, 0.018), (lerp(x0, x1, 0.2), y - 0.009), (lerp(x0, x1, 0.72), y), (x1 - 0.004, y - 0.02), (x1, 0.0))])
        tone = 0.5 + 0.5 * sin(i * 2.7)
        shell(rows_of(rows, False), lambda p, n, t=tone: mix(mix("d8c6aa", "c6b296", t * 0.7), "8a7664", 0.75 * (1 - smooth(0.15, 0.85, n[1])) + 0.35 * (1 - smooth(0.96, 1.06, hypot(p[0], p[2])))), ink=0, facing=lambda q: add(q, (-q[0] * 1.08 / hypot(q[0], q[2]), 0.01, -q[2] * 1.08 / hypot(q[0], q[2]))), crease=60)
    # five round brass bars side by side, bowed away from the middle, no two gaps alike, their ends under the stones
    for z0, bow in ((-0.67, -0.07), (-0.36, -0.055), (-0.02, 0.03), (0.28, 0.06), (0.63, 0.08)):
        x1, rows = sqrt(0.985 ** 2 - z0 * z0), []
        for u in (-1, -0.94, -0.5, 0, 0.5, 0.94, 1):
            x, z, w = u * x1, z0 + bow * (1 - u * u), 0.032 + 0.006 * abs(u)
            rows.append([(x, 0.012 + h * (0 if abs(u) == 1 else 0.75 if abs(u) > 0.9 else 1), z + w * v) for v, h in ((-1, -0.002), (-0.66, 0.015), (0, 0.022), (0.66, 0.015), (1, -0.002))])
        shell(rows_of(rows, False), lambda p, n: mix(mix(mix(PIT, OLD, 0.25), "b08638", smooth(0.011, 0.032, p[1])), "f0cf78", 0.6 * smooth(0.029, 0.034, p[1]) * (1 - smooth(0.3, 0.9, abs(p[0])))), ink=0, facing=Y, crease=80, glow=lambda p, n: 0.1 * smooth(0.9, 1.0, n[1]))


LIMITS = {   # (1.6 times the brief's budgets: what its contract allows a piece a player stands next to; the riser has no figure there)
    "stairwell": 2500, "stairwell_light": 380, "nook_lid": 1120, "int_sealed_hatch": 1120, "int_oil_pipe": 260, "int_oil_pipe_elbow": 330, "int_oil_pipe_riser": 560,
    "int_wick_wheel": 2240, "int_wick_rim": 1440, "int_sign": 1120, "int_pitplate": 1440,
}  # fmt: skip

if __name__ == "__main__":
    stairwell()
    stairwell_light()
    nook_lid()
    sealed_hatch()
    oil_pipe()
    elbow()
    riser()
    wheel_post()
    wheel_rim()
    sign()
    pitplate()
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
    assert (ROOT / "assets/models/kit_cellar.glb").stat().st_size <= 400_000
    if over:
        raise SystemExit(1)
