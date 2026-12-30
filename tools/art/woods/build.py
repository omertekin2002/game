"""Procedural woods miniatures, in the game's Y-up, metre frames."""

import json
import subprocess
from math import atan2, cos, hypot, pi, sin, sqrt, tau
from pathlib import Path
from tempfile import TemporaryDirectory

parts = {}


def diff(a, b):
    return tuple(x - y for x, y in zip(a, b))


def cross(a, b):
    x, y, z = a
    u, v, w = b
    return y * w - z * v, z * u - x * w, x * v - y * u


def unit(a):
    d = hypot(*a)
    return tuple(x / d for x in a)


def color(c):
    if not isinstance(c, str):
        return c
    return tuple(((v / 255 + 0.055) / 1.055) ** 2.4 for v in bytes.fromhex(c))


def mix(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(color(a), color(b)))


def begin(name):
    global m
    m = parts[name] = {k: [] for k in "pncgit"}


def vertex(p, c, g=0, ink=False, n=None):
    for k, v in zip("pncgi", (p, n, color(c), g, int(ink))):
        m[k].append(v)
    return len(m["p"]) - 1


def finish():
    # Angle weighting keeps the pole fans and uneven ring counts smooth.
    sums = [[0.0, 0.0, 0.0] for _ in m["p"]]
    for tri in m["t"]:
        assert len({m["i"][i] for i in tri}) == 1
        for j, k in enumerate(tri):
            a, b = (diff(m["p"][tri[(j + l) % 3]], m["p"][k]) for l in (1, 2))
            u = cross(a, b)
            angle = atan2(hypot(*u), sum(x * y for x, y in zip(a, b)))
            for l, v in enumerate(unit(u)):
                sums[k][l] += angle * v
    for k, n in enumerate(m["n"]):
        if n is None:
            m["n"][k] = unit(sums[k])


def join(lo, hi):
    # Stitch rings even when a small inner ring has fewer samples.
    a, b = len(lo), len(hi)
    i = j = 0
    while i < a or j < b:
        x, y = lo[i % a], hi[j % b]
        if (i + 1) * b <= (j + 1) * a:
            i += 1
            if a > 1:
                m["t"].append((x, lo[i % a], y))
        else:
            j += 1
            if b > 1:
                m["t"].append((x, hi[j % b], y))


def spin(rows, n, ink=False, place=lambda x, y, z: (x, y, z), bend=None):
    prev = None
    for j, (r, h, c, *rest) in enumerate(rows):
        g = rest[0] if rest else 0
        count = rest[1] if len(rest) > 1 else n
        count = count if r else 1
        ring = []
        for i in range(count):
            a = tau * i / count
            x, y, z = r * sin(a), h, r * cos(a)
            p, col = ((x, y, z), c) if bend is None else bend(a, j, r, h, c)
            ring.append(vertex(place(*p), col, g, ink))
        if prev:
            join(prev, ring)
        prev = ring


def mushroom(x, z, h, r, dx, dz, n, purple=False, y0=0, phase=0):
    # The stipe bends out of a common heel. Tilt the cap in the same direction.
    def stalk(u, v, w):
        t = (v - y0) / (h - y0)
        return x + u - dx * (1 - t * (0.7 + 0.3 * t)), v, z + w - dz * (1 - t * (0.7 + 0.3 * t))

    spin(
        [
            (0.46 * r, y0 - 0.024, "914d3e"),
            (0.46 * r, y0 + 0.33 * (h - y0), "f1c5a7"),
            (0.245 * r, h + 0.08 * r, "fff0dc", 0 if purple else 0.25),
        ],
        8 if purple else 5,
        purple,
        stalk,
    )

    def hat(u, v, w):
        k = 0.125 / max(0.01, h - y0)
        return x + r * (u + k * dx * v), h + r * (v - k * (dx * u + dz * w)), z + r * (w + k * dz * v)

    if purple:
        paint = [
            ("ffdb98", 0.12),
            ("ffe7b4", 0.14),
            ("71365b", 0.02),
            ("a54e81", 0.02),
            ("bb70ab", 0.03),
            ("dc95cb", 0.04),
        ]
    else:
        paint = [
            ("ffcf94", 0.65),
            ("fff0c6", 0.92),
            ("21988f", 0.99),
            ("32baae", 0.73),
            ("61cfbe", 0.46),
            ("97e1d4", 0.29),
        ]
    profile = [(0, 0), (0.815, -0.09), (1, 0.07), (0.85, 0.46), (0.47, 0.684), (0, 0.77)]
    start = len(m["t"])
    base = len(m["p"])
    # Spend the larger rings around the visible lip. The tucked underside
    # and button need fewer samples. The landmark's purple caps keep all rings.
    counts = {15: [1, 8, 15, 15, 12, 1], 9: [1, 6, 9, 9, 8, 1], 7: [1, 5, 7, 7, 6, 1]}
    samples = [n] * 6 if purple else counts[n]
    spin([(u, v, *col, k) for (u, v), col, k in zip(profile, paint, samples)], n, True)
    end = len(m["t"])
    # Seats of the raised spots are sampled on the actual low-poly shell.
    dots = [
        (phase + 0.72, 0.64, 0.162),
        (phase + 2.26, 0.282, 0.101),
        (phase + 3.11, 0.64, 0.134),
        (phase + 5.44, 0.64, 0.137),
    ]
    if purple:
        dots.append((phase, 0, 0.127))
    for a, d, s in dots:
        # Keep each cream button on one panel of the dome. The folded
        # normals of adjacent panels would otherwise cut notches in it.
        a = (int(a * n / tau) + 0.5) * tau / n
        patch(
            start,
            end,
            a,
            d,
            s,
            0.029,
            "ffd76a" if purple else "fff4d3",
            0.23 if purple else 0.96,
            8 if purple or n == 15 else 5,
            0.78 if d > 0.4 else 1,
        )
    for i in range(base, len(m["p"])):
        m["p"][i] = hat(*m["p"][i])


def patch(start, end, angle, d, r, height, c, g, n, stretch):
    x, z = sin(angle) * d, cos(angle) * d

    def surface(u, v):
        best = None
        for tri in m["t"][start:end]:
            a, b, d = [m["p"][i] for i in tri]
            p, q = diff(b, a), diff(d, a)
            normal = cross(p, q)
            if normal[1] <= 0:
                continue
            f = ((v - a[2]) * q[0] - (u - a[0]) * q[2]) / normal[1]
            k = ((u - a[0]) * p[2] - (v - a[2]) * p[0]) / normal[1]
            if min(f, k, 1 - f - k) >= -1e-6:
                best = max(best or -100, a[1] + f * p[1] + k * q[1])
        assert best is not None, (x, z, u, v)
        return best

    top = surface(x, z)
    ring = []
    for i in range(n):
        a = tau * i / n
        w, t = r * sin(a), r * cos(a) * stretch
        u, v = x + cos(angle) * w + sin(angle) * t, z - sin(angle) * w + cos(angle) * t
        y = surface(u, v)
        ring.append(vertex((u, y - 0.013 * height, v), c, g))
    join(ring, [vertex((x, top + height, z), c, g)])


def shrooms():
    begin("glowshroom")
    mushroom(-0.037, -0.039, 0.30, 0.155, -0.04, -0.039, 15)
    mushroom(0.17, 0.08, 0.218, 0.109, 0.107, 0.051, 9, phase=1)
    mushroom(-0.119, 0.145, 0.15, 0.092, -0.067, 0.087, 7, phase=3)


def clump(place, size, n=7, deep=False):
    for x, y, z, r in [(-0.48, 0, 0, 0.51), (0.04, 0.08, -0.08, 0.63), (0.5, 0, 0.12, 0.43)]:
        rows = [
            (r * 0.76, -0.25, "45662c"),
            (r, 0.01, "709438"),
            (r * 0.76, 0.27, "9ec451"),
            (0, 0.39, "c5df75"),
        ]
        spin(
            rows if deep else rows[1:],
            n,
            False,
            lambda u, v, w, x=x, y=y, z=z: place((u + x) * size, (y + v) * size, (w + z) * size),
        )


def stump():
    begin("stump")

    def trunk(a, j, r, y, c):
        ridge = cos(9 * a + 0.29 * sin(3 * a) + y * 0.7)
        toe = ((1 + cos(a * 5 + 0.32 * sin(3 * a) + y)) / 2) ** 1.2
        k = (0.211, 0.159, 0.085, 0.012, 0, 0, 0)[j]
        radius = r + (0.005 if j < 3 else 0.017) * ridge + toe * k + 0.009 * sin(3 * a)
        tint = mix("633a2c", c, 0.65 + 0.35 * ridge)
        return (
            radius * sin(a),
            y - (0.044 if j < 3 else 0) * toe + (0.004 * sin(a * 4) + 0.004 * sin(a * 2)) * (j != 6),
            radius * cos(a),
        ), tint

    spin(
        [
            (0.516, -0.153, "7c4835"),
            (0.506, 0.056, "9c5936"),
            (0.47, 0.147, "ac683c"),
            (0.416, 0.33, "ad6239"),
            (0.433, 0.505, "ae7043"),
            (0.418, 0.557, "cc884b"),
            (0.366, 0.534, "9d623d"),
        ],
        24,
        True,
        bend=trunk,
    )

    def grain(a, j, r, y, c):
        k = r * (1 + sin(3 * a + r * 5) * 0.039 + 0.022 * cos(5 * a))
        return (k * sin(a) + 0.013, y, k * cos(a) - 0.014), c

    def trunk_top(a, j, r, y, c):
        return (trunk(a, 6, r, y, c)[0] if r else (0, y, 0)), c

    # Distinct edges on the growth rings. A shared centre sits below the pouch.
    spin([(0.366, 0.534, "edb475"), (0, 0.535, "ffdb92")], 24, bend=trunk_top)
    for r, n in [(0.294, 18), (0.184, 14), (0.082, 10)]:
        spin([(r + 0.011, 0.536, "bf7946"), (r - 0.008, 0.536, "c57a43")], n, bend=grain)
    clump(lambda x, y, z: (x - 0.11, y + 0.528, z + 0.303), 0.133, 6)


def lamp(lit):
    begin("nightlight" + ("_lit" if lit else ""))

    def twig(x, y, z):
        return x - 0.019 * sin(y * 25), y, z + 0.013 * sin(y * 18)

    spin(
        [
            (0.018, -0.027, "71422d"),
            (0.019, 0.072, "b76c36"),
            (0.015, 0.168, "985129"),
            (0.018, 0.218, "da9b52"),
        ],
        6,
        True,
        twig,
    )
    # One folded leaf, with both faces, stalk buried in the elbow.
    pts = [
        (0.001, 0.143, -0.004),
        (0.042, 0.173, 0.022),
        (0.078, 0.181, 0.007),
        (0.103, 0.192, 0),
        (0.068, 0.135, -0.012),
        (0.041, 0.13, -0.012),
        (0.055, 0.168, 0.017),
    ]
    for side in [1, -1]:
        v = [
            vertex(p, c)
            for p, c in zip(pts, ["597134", "a5cf48", "d4ec70", "d4e869", "789b28", "527935", "99bc36"])
        ]
        for k in range(6):
            m["t"].append((v[6], v[k], v[(k + side) % 6]))
    brass = "ca791a"
    spin(
        [
            (0, 0.184, "76412c"),
            (0.042, 0.187, "945322"),
            (0.052, 0.198, brass),
            (0.047, 0.215, "f7b637"),
            (0.035, 0.223, "92512a"),
        ],
        10,
        True,
    )
    warm = 0.62 if lit else 0

    def glass(a, j, r, h, c):
        # A wick seen through opal glass, mirrored on the back.
        if j in (1, 2) and abs(sin(a)) < 0.01:
            c = "8c533a" if lit else "69455a"
        return (r * sin(a), h, r * cos(a)), c

    spin(
        [
            (0.034, 0.214, "d79855", warm),
            (0.05, 0.232, "ffdb83" if lit else "e3bc9e", warm),
            (0.055, 0.269, "fffab6" if lit else "fff4e4", warm),
            (0.052, 0.284, "fff4b1" if lit else "f6e3ee", warm),
            (0.044, 0.316, "e89738" if lit else "bda2c3", warm),
        ],
        12,
        True,
        bend=glass,
    )
    palette = (
        ["ffe599", "e6740b", "f9901e", "ffae2b", "ffbf4d", "ffd27a", "ffdf88"]
        if lit
        else ["e4cce5", "87649f", "9364ba", "af89d5", "b699dd", "cdb8ec", "ead5fd"]
    )
    profile = [
        (0, 0.296),
        (0.098, 0.297),
        (0.11, 0.312),
        (0.103, 0.339),
        (0.079, 0.367),
        (0.046, 0.383),
        (0, 0.389),
    ]
    start = len(m["t"])
    spin(
        [
            (r, y, c, (0.25 if j in (1, 2) else 0.28) if lit else 0)
            for j, ((r, y), c) in enumerate(zip(profile, palette))
        ],
        16,
        True,
    )
    for a in [3 * pi / 16 + i * pi / 2 for i in range(4)]:
        patch(start, start + 160, a, 0.089, 0.016, 0.0028, "fff9d6", warm, 8, 0.61)
    spin([(0.022, 0.377, "985327"), (0.023, 0.388, brass), (0, 0.395, "ffd26c")], 7)
    rings = []
    for i in range(12):
        a = tau * i / 12
        ring = []
        for j in range(3):
            b = tau * j / 3
            r = 0.016 + 0.0048 * cos(b)
            ring.append(
                vertex((r * sin(a), 0.399 + r * cos(a), 0.005 * sin(b)), "ffcf60" if j != 2 else "a65926")
            )
        rings.append(ring)
    for i in range(12):
        join(rings[i - 1], rings[i])


def stem():
    begin("crown_stem")
    # Long shallow creases widen into the toes. Continue below the origin
    # so even the downhill side of the landmark grows out of the earth.
    rows = [
        (2.72, -1.7, "b78a86", 0.55),
        (2.48, -0.1, "c49ba8", 0.64),
        (2.6, 0.18, "e9b38c", 0.53),
        (2.54, 0.45, "ffe3ac", 0.36),
        (2.31, 0.89, "ffdfaf", 0.19),
        (2.18, 1.5, "ffe4bd", 0.1),
        (2.04, 2.5, "ffe8c8", 0.079),
        (2.13, 4.5, "fff0d7", 0.082),
        (1.94, 6.85, "f7e6cb", 0.074),
        (1.87, 8.65, "e6b291", 0.064),
        (1.96, 10, "ffe2ba", 0.078),
        (2.02, 12.5, "ffebc9", 0.094),
        (2.47, 14.78, "f1b88b", 0.12),
    ]

    def fold(a, j, r, y, c):
        ripple = (0.5 + 0.5 * cos(12 * a + 0.33 * sin(a * 4) + 0.5 * sin(0.54 * y))) ** 0.82
        k = r + rows[j][3] * ripple
        shade = ["80504c", "976372", "bd8584", "cc8d76", "dc9877", "e4a882"][j] if j < 6 else "e8b79a"
        return (k * sin(a), y, k * cos(a)), mix(shade, c, ripple**0.55)

    spin([(r, y, c, 0.085 if y > 0 else 0) for r, y, c, _ in rows], 60, True, bend=fold)

    # Draped annulus with a turned-under hem. Pleat valleys rise at the edge.
    def pleat(a, j, r, y, c):
        w = 0.5 + 0.5 * cos(12 * a + 0.33 * sin(a * 4) + 0.35)
        fall = (r - 1.78) / 2.22
        R = r + fall * 0.36 * w
        return (R * sin(a), y - fall * (0.51 * w + 0.16 * sin(3 * a)), R * cos(a)), mix(
            "da9069", c, 0.32 + 0.68 * w
        )

    spin(
        [
            (1.76, 8.58, "ad665b"),
            (2.5, 8.52, "eca477"),
            (3.57, 8.18, "ffd38e"),
            (3.85, 8.2, "ffd69f"),
            (3.86, 8.36, "ffefbf"),
            (3.42, 8.79, "fff2cd"),
            (2.34, 9.12, "fff2cd"),
            (1.79, 9.64, "ffe6b8"),
        ],
        60,
        False,
        bend=pleat,
    )


def gills():
    begin("crown_gills")
    # Corrugate a single continuous sheet. The outer seam disappears
    # inside the original plum torus, the inner seam inside the stipe.
    rows = [
        (2.05, 14.52, 0.04),
        (2.57, 14.31, 0.21),
        (3.92, 14.06, 0.36),
        (5.82, 13.91, 0.37),
        (6.9, 13.88, 0.22),
        (7.3, 13.93, 0.065),
    ]

    def fan(a, j, r, y, c):
        w = 0.5 + 0.5 * cos(a * 32)
        col = mix("df8769", "ffe8ad" if cos(a * 16) > 0 else "ffd597", w)
        return (r * sin(a), y - rows[j][2] * w, r * cos(a)), col

    spin([(r, y, "ffffff", 0.147) for r, y, k in rows], 128, bend=fan)


def spots():
    begin("crown_spots")
    # Project on the same oblate cap as props.js. Sink the boundary
    # below even the chord of a cap segment nearest the steep shoulder.
    for a, th, r in [
        (0, 0.35, 0.95),
        (1.2, 0.62, 0.85),
        (2.4, 0.5, 1),
        (3.5, 0.7, 0.8),
        (4.6, 0.45, 0.95),
        (5.6, 0.75, 0.8),
        (0.6, 0.95, 0.6),
        (1.9, 1, 0.65),
        (3, 0.98, 0.6),
        (4.1, 1.02, 0.62),
        (5.1, 0.98, 0.6),
        (6, 1, 0.55),
    ]:

        def seat(u, y, v, th=th, a=a):
            d = 7.56 * sin(th) + v * cos(th)
            x, z = d * sin(a) + u * cos(a), d * cos(a) - u * sin(a)
            return x, 14.5 + 0.58 * sqrt(7.56**2 - x * x - z * z) + y, z

        s = r * 1.4
        spin(
            [
                (s, -0.16, "c56929", 0.08),
                (0.97 * s, 0.03, "ec9337", 0.115),
                (0.74 * s, 0.17, "ffd76a", 0.13),
                (0, 0.235, "ffdf71", 0.145),
            ],
            16,
            place=seat,
        )


def foot():
    begin("crown_foot")
    for a, h, s, y0 in [(1.56, 1.18, 0.87, 0.14), (2.23, 0.36, 0.91, -0.66), (3.52, 0.02, 1, -1.08)]:
        mushroom(2.89 * sin(a), 2.89 * cos(a), h, 0.392 * s, 0.28 * sin(a), 0.28 * cos(a), 12, True, y0, a)
    # Low moss drapes over the toes. Wind the same three lobes round
    # the foot, carrying the lower edge into the creases of the root.
    for a, y in [(1.56, 0.46), (2.23, -0.37), (2.88, -0.74), (3.52, -0.75), (4.42, -0.21), (4.88, 0.18)]:
        for x, h, w in [(-0.28, 0.01, 0.24), (0, 0.05, 0.32), (0.29, -0.041, 0.245), (0.103, -0.15, 0.153)]:

            def seat(u, v, z, a=a, x=x, w=w, y=y, h=h):
                b = a + (x + u * w) / 2.95
                Y = y + h - z * 0.235
                d = min(0.33, max(0, Y - 0.18))
                fold = (0.5 + 0.5 * cos(12 * b + 0.33 * sin(b * 4) + 0.5 * sin(0.54 * Y))) ** 0.82
                R = min(
                    3.28,
                    2.49
                    + max(0, -Y) * 0.13
                    + max(0, min(0.12, Y * 0.66))
                    - d * 0.35
                    + (0.62 - 0.27 * d) * fold
                    + v,
                )
                return R * sin(b), Y, R * cos(b)

            spin(
                [(1, -0.155, "416024"), (0.99, 0.06, "64902a"), (0.73, 0.15, "9cbc40"), (0, 0.197, "b5d960")],
                8,
                place=seat,
            )


def cushion(k):
    begin("moss_" + "abc"[k])
    # Patches are modelled facing +Z, with the origin on the contact
    # plane. The builder wraps them to the host before merging.
    bulbs = [
        (-0.3, 0.01, 0.226, 0.21),
        (0.28, 0.015, 0.224, 0.198),
        (0.015, 0.084, 0.27, 0.236),
        (-0.162, -0.131, 0.136, 0.198),
        (0.152, -0.102, 0.162, 0.228),
    ]
    for j, (x, y, w, h) in enumerate(bulbs):
        y += 0.038 * sin(j * 3 + k * 2)
        x += 0.026 * cos(j + 2 * k)

        def place(u, v, z, x=x, y=y, h=h, w=w):
            return x + u * w, y - z * h, v

        spin(
            [
                (1, -0.121, "496e28"),
                (0.984, 0.047, "4f7a30", 0.08),
                (0.72, 0.135, "7aa63a", 0.48),
                (0, 0.18, "b8e08a", 0.92),
            ],
            8,
            place=place,
        )
        if k == 2 and j < 3:
            spin(
                [(0.037, 0.14, "e29434"), (0.056, 0.188, "fff3a0", 0.9), (0, 0.224, "fffacd", 1)],
                5,
                place=lambda u, v, z, x=x, y=y: (x + u, y - z, v),
            )


if __name__ == "__main__":
    shrooms()
    stump()
    lamp(False)
    lamp(True)
    stem()
    gills()
    spots()
    foot()
    for k in range(3):
        cushion(k)
    for name, m in parts.items():
        finish()
        print(name, len(m["t"]), "hull", sum(m["i"][t[0]] for t in m["t"]), flush=True)
    for key, limit in {
        "glowshroom": 350,
        "stump": 450,
        "nightlight": 500,
        "nightlight_lit": 500,
        "moss_a": 250,
        "moss_b": 250,
        "moss_c": 250,
    }.items():
        assert len(parts[key]["t"]) <= limit, key
    assert sum(len(v["t"]) for key, v in parts.items() if key.startswith("crown_")) <= 6000
    with TemporaryDirectory() as d:
        Path(d, "mesh.json").write_text(json.dumps(parts))
        script = Path(__file__).resolve().with_name("pack.mjs")
        subprocess.run(["node", script, d], check=True, cwd=script.parents[3])
