"""Build Starseed's three wild starters in metres, Y up, facing +Z."""

import json
import subprocess
import tempfile
from math import cos, exp, pi, sin, sqrt, tau
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent
V = np.asarray
INK = "3a2a20"
WHITE = "fffaf2"
parts = {}


def unit(a):
    return a / np.linalg.norm(a, axis=-1, keepdims=True)


def rgb(c):
    return V(list(bytes.fromhex(c)), float) if isinstance(c, str) else V(c)


def mix(a, b, f):
    return rgb(a) + (rgb(b) - rgb(a)) * max(0, min(1, f))


def part(name):
    global mesh
    parts[name] = mesh = {k: [] for k in ("POSITION", "NORMAL", "COLOR_0", "_INK", "_GLOW", "indices")}


def mirror(name):
    old = mesh
    part(name)
    mesh.update(old)
    for k in ("POSITION", "NORMAL"):
        mesh[k] = (V(old[k]) * [-1, 1, 1]).tolist()
    mesh["indices"] = V(old["indices"])[:, ::-1].tolist()


def surface(p, tri, c, ink=1, glow=0, normals=None, paint=None):
    p, tri = V(p), V(tri)
    a, b, d = p[tri].transpose(1, 0, 2)
    fn = unit(np.cross(b - a, d - a))
    n = np.zeros_like(p, dtype=float)
    for col in tri.T:
        np.add.at(n, col, fn)
    n = unit(n)
    if normals:
        n = unit(V([normals(q, t) for q, t in zip(p, n)]))
    assert np.isfinite(n).all()
    colors = [rgb(c(i, q) if callable(c) else c) for i, q in enumerate(p)]
    skin = p[tri]
    if paint:
        # Duplicate only the vertices along a hard paint edge, keeping
        # identical normals there. No extra triangles or material slots.
        new = {}
        for face in tri:
            tint = paint(face)
            if tint:
                for k, j in enumerate(face):
                    if (j, tint) not in new:
                        new[j, tint] = len(colors)
                        colors.append(rgb(tint))
                    face[k] = new[j, tint]
        if new:
            seam = [j for j, _ in new]
            p = np.vstack((p, p[seam]))
            n = np.vstack((n, n[seam]))
    srgb = V(colors) / 255
    linear = np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)
    if callable(ink):
        # The transparent gap in the ink hull is over the webbing only.
        # No inflation there: the wing ridges would fold over one another.
        tagged = {}
        flags = []
        for face in tri:
            flag = ink(face)
            for k, j in enumerate(face):
                if (j, flag) not in tagged:
                    tagged[j, flag] = len(tagged)
                    flags.append(flag)
                face[k] = tagged[j, flag]
        order = [j for j, _ in tagged]
        p, n, linear = p[order], n[order], linear[order]
    else:
        flags = [ink] * len(p)
    mesh["indices"].extend((tri + len(mesh["POSITION"])).tolist())
    mesh["POSITION"].extend(p.tolist())
    mesh["NORMAL"].extend(n.tolist())
    mesh["COLOR_0"].extend(linear.tolist())
    mesh["_INK"].extend(flags)
    mesh["_GLOW"].extend([glow] * len(p))
    return skin


def loft(rows, *args, **kw):
    """Skin rings in order, collapsing a tip to one vertex."""
    p, tri = [], []
    prev = []
    for row in rows:
        cur = list(range(len(p), len(p) + len(row)))
        p.extend(row)
        if prev:
            for j in range(max(len(prev), len(cur))):
                a, b = prev[j % len(prev)], prev[(j + 1) % len(prev)]
                d, e = cur[j % len(cur)], cur[(j + 1) % len(cur)]
                if a != b:
                    tri.append((a, b, d))
                if d != e:
                    tri.append((b, e, d))
        prev = cur
    return surface(p, tri, *args, **kw)


def ring(n, fn):
    return [fn(tau * j / n) for j in range(n)]


def egg(center, radii, n, h, c, ink=1, glow=0, shape=None, normals=None):
    rows = []
    for i in range(h + 1):
        a = pi * (i / h - 0.5)

        def pt(t, a=a):
            xyz = V([cos(t) * cos(a), sin(t) * cos(a), sin(a)])
            return V(center) + V(radii) * (shape(*xyz, t) if shape else xyz)

        rows.append(ring(n if 0 < i < h else 1, pt))
    if not shape and not normals:
        normals = lambda p, n: (p - center) / V(radii) ** 2
    return loft(rows, c, ink, glow, normals)


def tube(profile, n, c, ink=1, glow=0, depth=1, ref=(0, 0, 1), paint=None):
    """Tapered brush stroke. First and last knots have radius zero."""
    path = V(profile)
    rows = []
    for j, (x, y, z, r) in enumerate(profile):
        t = unit(path[min(j + 1, len(path) - 1), :3] - path[max(j - 1, 0), :3])
        u = unit(np.cross(t, ref))
        v = np.cross(t, u)
        rows.append(
            ring(
                n if r else 1,
                lambda a, base=(x, y, z), r=r, u=u, v=v: base + r * (cos(a) * u + depth * sin(a) * v),
            )
        )
    return loft(rows, c, ink, glow, paint=paint)


def cushion(profile, n, intervals, color, depth=1, lining=None):
    """Sweep a rounded limb through its original centreline rings.
    Interpolate the circumference too, so tight bends have a soft inside.
    The edges of the cream lining follow two curved meridians."""
    path = V(profile)
    rings = []
    for j, (x, y, z, r) in enumerate(profile):
        t = unit(path[min(j + 1, len(path) - 1), :3] - path[max(j - 1, 0), :3])
        u = unit(np.cross(t, [0, 0, 1]))
        v = np.cross(t, u)
        angles = np.arange(n) * tau / n
        rings.append([V([x, y, z]) + r * (cos(a) * u + depth * sin(a) * v) for a in angles])
    rings = V(rings)
    rows = [[rings[0, 0]]]
    for j in range(1, intervals):
        q = (len(path) - 1) * j / intervals
        k = int(q)
        t = q - k
        a, b, c, d = rings[np.clip(np.arange(k - 1, k + 3), 0, len(path) - 1)]
        # Blended cubic basis retains the broad silhouette at a bend.
        row = (1 - t) * b + t * c + t * (1 - t) * ((2 - 3 * t) * b + (3 * t - 1) * c - (1 - t) * a - t * d) * 0.41
        # Soften the bend at the elbow and knee. A radius correction
        # preserves the fullness of the upper arm under the pincer.
        if not lining:
            soft = (
                (1 - t) ** 3 * a
                + (4 - 6 * t * t + 3 * t**3) * b
                + (1 + 3 * t + 3 * t * t - 3 * t**3) * c
                + t**3 * d
            ) / 6
            row = 0.24 * row + 0.76 * soft
            center = row.mean(axis=0)
            row = center + (row - center) * 1.07
        if lining:
            start, end = lining
            center = (row[0] + row[n // 2]) * 0.5
            tangent = row[0] - center
            side = (row[1] - center - cos(tau / n) * tangent) / sin(tau / n)
            u = max(0, min(1, (j - start) / (end - start)))
            half = 0.42 + 0.95 * sqrt(4 * u * (1 - u))
            if j < start or j > end:
                half = min(3 * tau / n, 0.42 + 0.26 * max(start - j, j - end))
            for i in range(n):
                delta = i - n // 2
                angle = (
                    pi
                    + 0.08
                    + np.sign(delta)
                    * (min(1, abs(delta) / 3) * half + max(0, abs(delta) - 3) * (pi - half) / (n // 2 - 3))
                )
                # Re-evaluate on the same circle basis without a chord across the paint edge.
                row[i] = center + cos(angle) * tangent + sin(angle) * side
                if j in (start, end) and abs(delta) < 3:
                    # Ease the paint into a rounded end rather than a square termination.
                    axis = unit(path[k + 1, :3] - path[k, :3])
                    row[i] += (
                        axis * (1 if j == end else -1) * (1 - (delta / 3) ** 2) * np.linalg.norm(tangent) * 0.12
                    )
        rows.append(row)
    rows.append([rings[-1, 0]])

    def band(face):
        level, index = divmod(face - 1, n)
        if min(level) >= lining[0] - 1 and max(level) <= lining[1] - 1 and max(abs(index - n // 2)) <= 3:
            return "ffd9a8"

    loft(rows, color, paint=band if lining else None)


def height(tris, axis=2):
    """Project paint onto the actual triangles, including the slightly flattened cheeks."""
    a, b, c = np.roll(tris, 2 - axis, axis=2).transpose(1, 0, 2)
    u, v = b - a, c - a
    det = u[:, 0] * v[:, 1] - v[:, 0] * u[:, 1]
    det[abs(det) < 1e-10] = 1e-18

    def z(x, y):
        dx, dy = x - a[:, 0], y - a[:, 1]
        r = (dx * v[:, 1] - dy * v[:, 0]) / det
        s = (dy * u[:, 0] - dx * u[:, 1]) / det
        ok = (r >= -1e-6) & (s >= -1e-6) & (r + s <= 1.000001) & (abs(det) > 1e-15)
        return max((a[:, 2] + r * u[:, 2] + s * v[:, 2])[ok])

    return z


def dab(z, x, y, w, h, c, depth=0.004, n=12, glow=0, offset=0.002, tilt=0):
    def pt(t):
        a = x + w * cos(t)
        b = y + h * sin(t) + w * cos(t) * tilt
        return (a, b, z(a, b) + offset)

    return loft([ring(n, pt), [(x, y, z(x, y) + depth + offset)]], c, 0, glow)


def eye(z, x, y, w, h, dozy=False):
    def color(i, p):
        return mix("a45a42", INK, (p[1] - y + h) / (0.85 * h))

    iris = height(dab(z, x, y, w, h, color, 0.009, 16, 0.06))
    for k, a, b in [(1, 0.28, 0.10 if dozy else 0.4), (0.47, -0.32, -0.44)]:
        dab(iris, x + a * w, y + b * h, 0.34 * k * w, 0.34 * k * w, WHITE, 0.001, 9, 0.85, 0.0015)
    if dozy:
        # A round upper lid, its lower hem almost horizontal.
        rows = []
        for i in range(11):
            t = pi * i / 10
            xx = x + w * 1.08 * cos(t)
            rows.append(
                [
                    (
                        xx,
                        y + h * 0.44 + sin(t) * dy + 0.003 * cos(t) * (-1 if x > 0 else 1),
                        z(xx, y + h * 0.44 + sin(t) * dy + 0.003 * cos(t) * (-1 if x > 0 else 1)) + dz,
                    )
                    for dy, dz in [(-0.004, 0.011), (0.002, 0.013), (0.030, 0.003)]
                ]
            )
        tris = []
        for j in range(0, 30, 3):
            for k in (j, j + 1):
                tris.extend([(k, k + 1, k + 3), (k + 1, k + 4, k + 3)])
        surface([p for row in rows for p in row], tris, lambda i, p: ("553956", "ba91cc", "8a68a8")[i % 3], 0)


def stroke(z, path, c):
    tube([(x, y, z(x, y) + 0.003, r) for x, y, r in path], 6, c, 0, 0.03, 0.7)


def smile(z, y, r):
    stroke(
        z,
        [
            (r * cos(a), y - 0.82 * r * sin(a), r * (0.24 if i in (2, 3, 4) else 0.21) if 0 < i < 8 else 0)
            for i, a in enumerate(np.linspace(-0.16, pi + 0.16, 9))
        ],
        INK,
    )


def snowpuff():
    part("snowpuff_body")
    # Eight low banks of snow around a single ellipsoid. Keep one continuous
    # lighting normal across the valleys so the toon bands flow over them.
    center = (0, 0.348, 0)
    radii = (0.411, 0.366, 0.323)

    # Project one continuous mesh onto the union of the dome and mittens.
    # The shoulders have no internal ink surface. Lighting eases towards
    # the dome normal through the soft join.
    def glove(p):
        x, y, z = p
        return (
            np.linalg.norm(
                [(abs(x) - 0.306 - 0.12 * (y - 0.339)) / 0.119, (y - 0.339) / 0.129, (z - 0.215) / 0.129]
            )
            - 1
        )

    def cloud(x, y, z, t):
        q = 1 + (0.059 * cos(8 * t) - 0.006 * cos(16 * t)) * (1 - z * z) ** 2.5
        ray = V([x * q * (1 - 0.05 * y), y * q, z])
        if abs(x) < 0.37 or z < 0.10 or abs(y) > 0.5:
            return ray
        lo, hi = 1, 1.5
        for _ in range(16):
            r = (lo + hi) * 0.5
            a = (r - 1) * 0.38
            b = glove(center + ray * radii * r) * 0.125
            distance = min(a, b) - max(0.089 - abs(a - b), 0) ** 2 / 0.356
            if distance < 0:
                lo = r
            else:
                hi = r
        return ray * lo

    def normal(p, n):
        f = 0.1 + 0.60 * max(0, 1 - max(0, glove(p)) * 1.6) ** 2
        return (1 - f) * unit((p - center) / V(radii) ** 2) + f * n

    def snow(i, p):
        base = mix("b3caff", WHITE, (p[1] - 0.075) / 0.41)
        g = glove(p)
        weight = min(1, max(0, 1 - 2 * g))
        shade = exp(-(((g - 0.17) / 0.23) ** 2))
        base = mix(base, "878cd6", shade * 0.25)
        return mix(base, mix("9bb7f1", WHITE, (p[1] - 0.205) / 0.23), weight)

    # Use fewer azimuths near the poles to avoid long, skinny triangles
    # across the face. Spend the detail on the banks along the outline.
    verts = []
    faces = []
    prev = []
    for i, count in enumerate([1, 24, 48, 48, 96, 96, 96, 96, 96, 96, 96, 96, 96, 96, 96, 96, 48, 24, 1]):
        a = pi * (i / 18 - 0.5)
        cur = list(range(len(verts), len(verts) + count))
        for j in range(count):
            t = tau * j / count
            verts.append(center + radii * cloud(cos(t) * cos(a), sin(t) * cos(a), sin(a), t))
        if prev:
            m = max(len(prev), count)
            for j in range(m):
                ab = [prev[(k * len(prev)) // m % len(prev)] for k in (j, j + 1)]
                de = [cur[(k * count) // m % count] for k in (j, j + 1)]
                if ab[0] != ab[1]:
                    faces.append((*ab, de[0]))
                if de[0] != de[1]:
                    faces.append((ab[1], de[1], de[0]))
        prev = cur
    skin = surface(verts, faces, snow, 1, 0.26, normal)
    z = height(skin)
    for s in (-1, 1):
        eye(z, s * 0.09, 0.36, 0.036, 0.05)
        dab(z, s * 0.161, 0.30, 0.038, 0.021, "96c6fa", 0.003, 14, 0.07)
        for j in (-1, 1):
            dab(z, s * 0.161 + j * 0.008, 0.302, 0.003, 0.006, "d4efff", 0.001, 6, 0.18, 0.007, 0.45)
        stroke(
            z,
            [
                (s * x, y, r)
                for x, y, r in [
                    (0.047, 0.416, 0),
                    (0.054, 0.42, 0.011),
                    (0.081, 0.435, 0.013),
                    (0.12, 0.451, 0.014),
                    (0.132, 0.452, 0.009),
                    (0.139, 0.453, 0),
                ]
            ],
            "573239",
        )

    stroke(
        z,
        [
            (-0.03, 0.247, 0),
            (-0.026, 0.252, 0.006),
            (-0.017, 0.262, 0.007),
            (0, 0.266, 0.008),
            (0.017, 0.262, 0.007),
            (0.026, 0.252, 0.006),
            (0.03, 0.247, 0),
        ],
        "613638",
    )
    dab(z, 0, 0.249, 0.011, 0.004, "bc8284", 0.001, 10, 0.08)
    # Taper the strand as its centreline spirals in.
    curl = [(0, 0.105, -0.02, 0), (0, 0.038, -0.02, 0.093)]
    for u in np.linspace(0, 1, 25):
        angle = 0.44 - 6.6 * u
        r = 0.090 - 0.065 * u
        curl.append((-0.038 + r * cos(angle), -0.080 + r * sin(angle), -0.02, 0.009 + 0.031 * (1 - u) ** 2))
    curl.append((-0.017, -0.086, -0.02, 0))
    tube(curl, 8, lambda i, p: mix("c2d2f5", "f3fcff", -0.5 - p[1] * 15), 1, 0.18)

    part("snowpuff_top")
    # Broad hexagonal prisms and a shallow chisel cut, with a bevel
    # between the long facets and the blunt end.
    for side in (-1, 0, 1):
        rows = []
        for y, r, lean in [
            (0, 0, 0),
            (0.046, 0.062, 0.018),
            (0.151, 0.073, 0.070),
            (0.161, 0.069, 0.075),
            (0.207, 0.035, 0.095),
            (0.214, 0.026, 0.098),
            (0.214, 0, 0.098),
        ]:
            row = []
            for j in range(6 if r else 1):
                a = tau * j / 6 + 0.13 * side
                x = r * sin(a)
                row.append(
                    (
                        side * (0.072 + lean) + x,
                        0.65 + y * (1 if side else 1.23) - side * x * 0.36,
                        -0.032 - (0 if side else 0.058) + r * cos(a),
                    )
                )
            rows.append(row)

        def facet(face):
            level, sector = divmod(face - 1, 6)
            k = int(min(sector) if max(sector) - min(sector) == 1 else 5)
            if min(level) >= 4:
                return "e1fcff"
            if min(level) >= 2:
                return ("dcfaff", "a8e0ff", "c4f0ff", "dcfaff", "a8e0ff", "e1fcff")[k]
            return ("a8e0ff", "7cc0f0", "c4f0ff", "a8e0ff", "7cc0f0", "7cc0f0")[k]

        loft(rows, "a8e0ff", 1, 0.26, paint=facet)


def crab():
    part("crab_body")
    # Lower plates and the rolled edge share the shell's topology.
    rows = []
    colors = []
    for y, w, d, cz, c, wave in [
        (0.079, 0, 0, 0.038, "e69559", 0),
        (0.094, 0.159, 0.151, 0.044, "ffb375", 0),
        (0.141, 0.272, 0.231, 0.049, "ffc890", 0),
        (0.193, 0.31, 0.265, 0.035, "ffda9d", 0.55),
        (0.222, 0.319, 0.254, 0.026, "de8c56", 1),
        (0.227, 0.342, 0.271, 0.02, "bd512b", 1),
        (0.242, 0.365, 0.283, 0.014, "e86a2f", 1),
        (0.261, 0.368, 0.288, 0.012, "ffa257", 1),
        (0.283, 0.36, 0.287, 0.01, "f07a3a", 0.6),
        (0.335, 0.362, 0.284, 0, "f47c3a", 0.16),
        (0.396, 0.34, 0.257, 0, "ff8c43", 0),
        (0.46, 0.26, 0.20, 0, "ff9a5c", 0),
        (0.493, 0.148, 0.121, 0, "ffac68", 0),
        (0.507, 0, 0, 0, "ffb36f", 0),
    ]:

        def pt(t, y=y, w=w, d=d, cz=cz, c=c, wave=wave):
            ridge = cos(6 * t) * wave
            groove = max(0, 1 - abs(abs(sin(t)) - 0.5) * 12) * max(0, cos(t)) if y < 0.222 else 0
            tone = mix(c, "ae502a", groove * 0.94)
            # Warm contact under the eye stalks and where shoulders roll.
            contact = exp(
                -((abs(sin(t) * w) - 0.12) ** 2 + (y - 0.47) ** 2 + (cz + cos(t) * d - 0.1) ** 2) / 0.004
            )
            joint = exp(-((abs(sin(t) * w) - 0.35) ** 2 + (y - 0.38) ** 2 + (cz + cos(t) * d - 0.1) ** 2) / 0.009)
            colors.append(mix(tone, "b34a27", 0.43 * contact + 0.51 * joint))
            return (
                sin(t) * (w + 0.003 * ridge),
                y - 0.013 * ridge + 0.009 * groove,
                cz + cos(t) * (d + 0.005 * ridge) - 0.014 * groove,
            )

        rows.append(ring(24 if w else 1, pt))
    shell = loft(rows, lambda i, p: colors[i])
    z = height(shell)
    # Back spots project down the y axis (coordinates in z,x).
    top = height(shell, 1)
    for x, b, r in [(-0.17, -0.113, 0.039), (0, -0.139, 0.057), (0.17, -0.113, 0.039)]:

        def pt(t, x=x, b=b, r=r):
            a, d = x + r * cos(t), b - r * 0.77 * sin(t)
            return (a, top(d, a) + 0.003, d)

        loft([ring(12, pt), [(x, top(b, x) + 0.005, b)]], "ffd48f", 0)
    for s in (-1, 1):
        x = 0.12 * s
        tube(
            [
                (x, 0.414, 0.1, 0),
                (x, 0.466, 0.1, 0.035),
                (x, 0.49, 0.1, 0.029),
                (x, 0.575, 0.11, 0.026),
                (x, 0.595, 0.11, 0),
            ],
            8,
            lambda i, p: mix("c65526", "ff9a52", (p[1] - 0.47) * 13),
        )
        egg(
            (x, 0.63, 0.11),
            (0.076, 0.077, 0.076),
            16,
            6,
            lambda i, p: mix("f2d9d0", WHITE, (p[1] - 0.55) * 15),
            1,
            0.06,
        )
        eye(lambda a, b, x=x: 0.11 + sqrt(0.076**2 - (a - x) ** 2 - (b - 0.63) ** 2), x, 0.635, 0.04, 0.041)
        dab(z, s * 0.2, 0.32, 0.045, 0.024, "ff9f9f", 0.005, 12, 0.04, 0.004, s * -0.04)
        for j in (-1, 1):
            dab(z, s * 0.20 + j * 0.009, 0.322, 0.003, 0.007, "ffdfba", 0.001, 6, 0.1, 0.011, 0.7)
    smile(z, 0.316, 0.04)

    part("crab_legs")
    for s in (-1, 1):
        for j in (-1, 0, 1):
            # Three fans, a little of the joint above the knee visible from the front.
            x = 0.415 - 0.039 * j * j - 0.033 * j
            a = 0.177 * j - 0.012
            cushion(
                [
                    (s * 0.20, 0.21, 0.11 * j, 0),
                    (s * 0.26, 0.203, 0.115 * j, 0.047),
                    (s * (x - 0.044), 0.186, a * 0.89, 0.051),
                    (s * x, 0.163, a, 0.046),
                    (s * (x + 0.015), 0.144, a, 0.03),
                    (s * (x + 0.022), 0.136, a, 0),
                ],
                8,
                6,
                lambda i, p: mix("ca5128", "ff9148", (p[1] - 0.146) * 14),
            )
            cushion(
                [
                    (s * (x - 0.015), 0.195, a, 0),
                    (s * (x + 0.006), 0.166, a, 0.039),
                    (s * (x + 0.039), 0.132, a * 1.13, 0.047),
                    (s * (x + 0.061), 0.079, a * 1.27, 0.036),
                    (s * (x + 0.069), 0.022, a * 1.35, 0.022),
                    (s * (x + 0.066), 0.001, a * 1.36, 0),
                ],
                10,
                7,
                lambda i, p: mix("a33e29", "ef6d31", (p[1] - 0.028) * 13),
            )
    part("crab_clawL")
    egg((0.35, 0.38, 0.1), (0.076, 0.076, 0.076), 11, 6, "d85f2a")
    cushion(
        [
            (0.34, 0.37, 0.115, 0),
            (0.38, 0.36, 0.132, 0.056),
            (0.426, 0.364, 0.166, 0.066),
            (0.458, 0.399, 0.192, 0.057),
            (0.474, 0.421, 0.198, 0),
        ],
        10,
        7,
        "ed7437",
    )
    cushion(
        [
            (0.425, 0.356, 0.161, 0),
            (0.45, 0.388, 0.18, 0.053),
            (0.479, 0.43, 0.199, 0.059),
            (0.487, 0.484, 0.21, 0.05),
            (0.49, 0.503, 0.21, 0),
        ],
        10,
        7,
        "d85f2a",
    )

    # A curved mitten: the outside finger grows straight from the heel.
    def palm(i, p):
        return mix("d85f2a", "ff9751", (p[1] - 0.43) * 3.65)

    cushion(
        [
            (0.454, 0.427, 0.213, 0),
            (0.47, 0.454, 0.218, 0.064),
            (0.486, 0.496, 0.227, 0.099),
            (0.499, 0.54, 0.231, 0.105),
            (0.511, 0.581, 0.235, 0.092),
            (0.519, 0.623, 0.237, 0.075),
            (0.509, 0.668, 0.24, 0.062),
            (0.473, 0.704, 0.244, 0.051),
            (0.426, 0.72, 0.25, 0.038),
            (0.399, 0.719, 0.254, 0.03),
            (0.38, 0.709, 0.257, 0.019),
            (0.371, 0.698, 0.26, 0.011),
            (0.369, 0.691, 0.26, 0),
        ],
        14,
        17,
        palm,
        depth=0.96,
        lining=(5, 15),
    )
    cushion(
        [
            (0.512, 0.533, 0.22, 0),
            (0.471, 0.518, 0.24, 0.06),
            (0.416, 0.515, 0.249, 0.055),
            (0.367, 0.536, 0.257, 0.041),
            (0.343, 0.567, 0.26, 0.026),
            (0.339, 0.582, 0.26, 0.014),
            (0.342, 0.591, 0.26, 0),
        ],
        12,
        10,
        "f57e3e",
        lining=(1, 8),
    )
    mirror("crab_clawR")


def bat():
    part("bat_body")

    def fur(i, p):
        x, y, z = p
        c = mix("735291", "966fb2", (0.25 + y) * 2.2)
        return mix(c, "573973", 0.5 * exp(-((abs(x) - 0.135) ** 2 + (y - 0.193) ** 2 + (z - 0.075) ** 2) / 0.005))

    skin = egg((0, 0, 0), (0.24, 0.237, 0.232), 20, 9, fur, 1, 0.12)
    z = height(skin)

    # A continuous chin bib, three soft lobes in the hem.
    patch = []
    tri = []
    for i in range(19):
        u = i / 9 - 1
        x = u * 0.143
        fall = sqrt(1 - u * u)
        start = -0.109 + 0.049 * fall
        end = -0.109 - (0.064 + 0.018 * cos(3 * pi * u)) * fall
        for j in range(4):
            y = start + (end - start) * j / 3
            patch.append((x, y, 0.232 * sqrt(1 - (x / 0.24) ** 2 - (y / 0.237) ** 2) + 0.005))
        if i:
            for k in range(4 * i - 4, 4 * i - 1):
                if i != 1:
                    tri.append((k, k + 1, k + 4))
                if i != 18:
                    tri.append((k + 1, k + 5, k + 4))
    used = sorted(set(np.ravel(tri)))
    surface(
        [patch[i] for i in used],
        [[used.index(i) for i in face] for face in tri],
        lambda i, p: mix("b793d3", "e6c8ee", 1 + p[1] * 4),
        0,
        0.15,
        lambda p, n: p,
    )
    for s in (-1, 1):
        eye(z, s * 0.075, 0.03, 0.035, 0.047, True)
        dab(z, s * 0.13, -0.03, 0.031, 0.018, "ffacaa", 0.004, 12, 0.09, 0.004)

        # The petal rolls over onto a deep pink cup.
        # A convex outline prevents the hull inverting in the cup.
        def petal(r, d, s=s):
            def ear(t):
                y = r * sin(t)
                x = r * cos(t) * (0.087 - 0.026 * y)
                return (s * (0.133 + 0.045 * y) + x, 0.247 + 0.132 * y, 0.071 + d - 0.012 * y)

            return ring(30 if r else 1, ear)

        loft(
            [petal(0, -0.066), petal(0.74, -0.045), petal(1, 0), petal(0.86, 0.031), petal(0, 0.018)],
            lambda i, p: ["765299", "815fa4", "976eb5", "bd95cf", "976eb5"][(i + 29) // 30],
            1,
            0.12,
        )
        loft(
            [petal(0.73, 0.033), petal(0.61, 0.042), petal(0, 0.023)],
            lambda i, p: ["ef9db1", "ffb4b9", "cd6487"][i // 30],
            0,
            0.12,
        )
        egg(
            (s * 0.068, -0.209, 0.043),
            (0.041, 0.052, 0.05),
            8,
            4,
            lambda i, p: mix("f8a07e", "ffcfaa", (p[1] + 0.255) * 18),
            1,
            0.07,
        )
    smile(z, -0.019, 0.026)
    tube(
        [
            (0.017, -0.031, 0.231, 0),
            (0.017, -0.035, 0.234, 0.011),
            (0.018, -0.049, 0.235, 0.008),
            (0.018, -0.058, 0.232, 0),
        ],
        6,
        WHITE,
        0,
        0.18,
        0.6,
    )

    part("bat_wingL")
    egg((0.16, 0.02, 0), (0.083, 0.077, 0.078), 10, 4, "8a68a8", 1, 0.06)
    # Spanwise sections. At the wrist the leading edge folds over itself,
    # then the two padded ribs fan out to the scallop tips on both faces.
    rows = [[(0.155, 0.019, 0)]]
    colors = ["795997"]
    # Equal parabolic scallops beneath one continuous arched leading edge.
    sections = [(0.19, 0.054, -0.055, 0)]
    for j in range(40):
        x = 0.218 + 0.60 * j / 39
        f = (j % 13) / 13
        u = j / 39
        y = 0.058 + 0.145 * sin(pi * u * 0.84) + 0.048 * u - 0.238 * u**9
        low = -0.117 + 0.062 * 4 * f * (1 - f)
        ridge = exp(-((min(abs(j - 13), abs(j - 26)) / 1.16) ** 2))
        sections.append((x, y, low, ridge))
    sections.extend([(0.827, -0.084, -0.121, 0), (0.831, -0.096, -0.12, 0)])
    for x, y, low, ridge in sections:
        row = []
        for f, d, c in [
            (1, 0, "8968ac"),
            (0.95, 0.016, "a386c2"),
            (0.89, 0.021, "a88dcb"),
            (0.8, 0.019, "8c68ad"),
            (0.68, 0.016, "ab8fce"),
            (0.38, 0.015, "c7a6db"),
            (0.085, 0.013, "c7abdf"),
            (0, 0, "9271b6"),
            (0.085, -0.012, "a58ccc"),
            (0.48, -0.016, "a58ccc"),
            (0.74, -0.016, "9475ba"),
            (0.91, -0.019, "9679ba"),
        ]:
            bow = sin(pi * f)
            xx = x + f * max(0.48 - x, 0) * 0.16
            zc = -0.044 - 0.107 * (1 - exp(-max(x - 0.18, 0) * 13)) + 0.004 * bow * min(1, (0.835 - x) / 0.08)
            row.append((xx, low + (y - low) * f, zc + d * (1 + ridge * 0.45 * bow) * min(1, (y - low) / 0.064)))
            colors.append(mix(c, "8159a4", ridge * 0.95))
        rows.append(row)
    rows.append([(0.835, -0.108, -0.151)])
    colors.append("9674b9")

    def rim(face):
        band, around = divmod(face - 1, 12)
        if min(band) < 0 or min(band) >= len(rows) - 9:
            return 1
        return int(min(around) in (0, 1, 6, 7, 10) or max(around) - min(around) > 1)

    loft(rows, lambda i, p: colors[i], rim, 0.14)
    mirror("bat_wingR")


def build():
    snowpuff()
    crab()
    bat()
    for name, limit in [("snowpuff", 3600), ("crab", 4500), ("bat", 3600)]:
        counts = {k: len(v["indices"]) for k, v in parts.items() if k.startswith(name + "_")}
        print(name, sum(counts.values()), limit, counts, flush=True)
        assert sum(counts.values()) <= limit
    with tempfile.TemporaryDirectory() as tmp:
        file = Path(tmp) / "parts.json"
        file.write_text(json.dumps(parts))
        subprocess.run(["node", HERE / "pack.mjs", file, Path(tmp) / "raw.glb"], cwd=ROOT, check=True)


if __name__ == "__main__":
    build()
