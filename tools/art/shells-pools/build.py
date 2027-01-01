"""Loft Starseed's shell family and shoreline pieces in metres, Y up."""

import json
import random
import subprocess
from functools import lru_cache
from math import cos, exp, pi, sin, sqrt, tau
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
WORK = Path.home() / "starseed-art/work/shells-pools"
WORK.mkdir(exist_ok=True, parents=True)
kit = {}
cream, rose, coral, amber, lilac = "fff1e6", "ffd2c0", "ff8f7a", "f5a052", "c3b0e6"
ink, gold, navy = "482c32", "ffba39", "214667"


@lru_cache(None)
def rgb(s):
    a = np.array(list(bytes.fromhex(s))) / 255
    return np.where(a > 0.04045, ((a + 0.055) / 1.055) ** 2.4, a / 12.92)


def mix(a, b, t):
    return (1 - t) * rgb(a) + t * rgb(b)


def rot(a=0, pitch=0, roll=0):
    c, s, d, t, e, u = cos(a), sin(a), cos(pitch), sin(pitch), cos(roll), sin(roll)
    return (
        np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
        @ [[1, 0, 0], [0, d, -t], [0, t, d]]
        @ [[e, -u, 0], [u, e, 0], [0, 0, 1]]
    )


def unit(v):
    return v / np.linalg.norm(v)


class Mesh:
    def __init__(self):
        self.v, self.f = [], []

    def pt(self, p, col, hull=0, glow=0):
        self.v.append([*p, 0, 0, 0, *(rgb(col) if isinstance(col, str) else col), glow, hull])
        return len(self.v) - 1

    def join(self, a, b, wrap=True):
        n = max(len(a), len(b))
        for i in range(n - int(not wrap)):
            j = (i + 1) % n
            l, r = a[i % len(a)], a[j % len(a)]
            t, u = b[i % len(b)], b[j % len(b)]
            if l != r:
                self.f.append([l, r, t])
            if t != u:
                self.f.append([r, u, t])

    def add(self, m, pos=(0, 0, 0), scale=1, turn=0, pitch=0, roll=0, hull=None):
        k = len(self.v)
        R = rot(turn, pitch, roll)
        for p in m.v:
            self.v.append(
                [*(R @ (np.array(p[:3]) * scale) + pos), *p[3:-1], p[-1] if hull is None else hull]
            )
        self.f.extend([[i + k for i in f] for f in m.f])

    def fit(self, size):
        xyz = np.array(self.v)[:, :3]
        lo, hi = xyz.min(axis=0), xyz.max(axis=0)
        center = (lo + hi) * 0.5
        center[1] = lo[1]
        for p in self.v:
            p[:3] = (p[:3] - center) * size / max(hi - lo)
        return self

    def save(self, name, limit):
        xyz = np.array(self.v)[:, :3]
        n = np.zeros_like(xyz)
        for f in self.f:
            a, b, c = xyz[f]
            n[f] += unit(np.cross(b - a, c - a))
            assert len({self.v[i][-1] for i in f}) == 1
        for i, p in enumerate(self.v):
            p[3:6] = unit(n[i])
        assert np.isfinite(self.v).all() and len(self.f) <= limit, (name, len(self.f))
        print(name, len(self.f), "hull", sum(self.v[a][-1] for a, b, c in self.f), flush=True)
        kit[name] = {"vertices": self.v, "faces": self.f}

    def ball(self, p, r, c, n=8, h=4, hull=0, turn=0, pitch=0, roll=0, glow=0):
        R = rot(turn, pitch, roll)
        prev = None
        for i in range(h + 1):
            a = pi * (i / h - 0.5)
            col = mix(c, "994655", 0.27 * max(0, -sin(a))) if isinstance(c, str) else c
            row = [
                self.pt(
                    p + R @ (np.array([sin(tau * j / n) * cos(a), sin(a), cos(tau * j / n) * cos(a)]) * r),
                    col,
                    hull,
                    glow,
                )
                for j in range(1 if i in (0, h) else n)
            ]
            if i:
                self.join(prev, row)
            prev = row

    def pipe(self, points, radii, colors, n=5, hull=0):
        prev = None
        pts = np.array(points)
        for i, (p, r, c) in enumerate(zip(pts, radii, colors)):
            d = unit(pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)])
            if i == 0:
                x = np.eye(3)[np.argmin(abs(d))]
            z = unit(np.cross(x, d))
            x = np.cross(d, z)
            row = [
                self.pt(p + r * (sin(tau * j / n) * x + cos(tau * j / n) * z), c, hull)
                for j in range(n if r else 1)
            ]
            if i:
                self.join(prev, row)
            prev = row


def scallop(n=21):
    m = Mesh()
    # Seven radiating ribs. Fan loft from the hinge out to the cream edge and back underneath.
    hinge = [m.pt((0, 0.02, -0.71), "bc5161", 1)]
    prev = hinge
    for r, y, w in [(0.56, 0.44, 0.11), (0.92, 0.25, 0.095), (1, 0.12, 0.06), (0.96, 0.015, 0)]:
        row = []
        for i in range(n + 1):
            a = 2.12 * (i / n - 0.5)
            peak = 0.5 - 0.5 * cos(tau * 7 * i / n)
            rad = r * (1 + 0.076 * peak)
            col = (
                mix("dc5361", "ffb490", peak)
                if r < 1 and y > 0.02
                else mix("ff9976", cream, 0.76 * peak + 0.16)
            )
            row.append(
                m.pt((rad * sin(a), 0.018 + (y + w * peak) * cos(1.25 * a), rad * cos(a) - 0.62), col, 1)
            )
        m.join(row, prev, False)
        for j in [0, -1]:
            if len(prev) > 1:
                t = [hinge[0], prev[j], row[j]]
                m.f.append(t[::-1] if j == 0 else t)
        prev = row
    m.join(hinge, prev, False)
    for s in [-1, 1]:
        m.ball((0.235 * s, 0.071, -0.585), (0.21, 0.085, 0.15), coral, 5, 2, 1, turn=s * 0.27)
    return m.fit(1)


def conch(tall=False, n=6):
    m = Mesh()
    # Axial section with the recessed seam winding upwards over successive whorls.
    prev = [m.pt((0, -0.12, 0), "bb5459", 1)]
    for k in range(4 if tall else 3):
        scale = 0.68**k
        y = (1 - scale) / 0.32 * (1.13 if tall else 0.82)
        for j, (r, h) in enumerate([(0.79, 0.02), (1, 0.42), (0.83, 0.77), (0.58, 0.85)]):
            row = []
            for i in range(n):
                a = tau * i / n
                col = (
                    [coral, rose, cream, "c67469"][j] if not tall else ["b95747", amber, cream, "bf6352"][j]
                )
                row.append(
                    m.pt(
                        (
                            scale * r * sin(a),
                            y + scale * (h * (1.31 if tall else 1) + 0.11 * sin(a)),
                            scale * r * cos(a),
                        ),
                        col,
                        1,
                    )
                )
            m.join(prev, row)
            prev = row
    m.join(prev, [m.pt((0, y + scale * 1.27, 0), rose, 1)])
    # Flared oval aperture at the shoulder.
    for r, z, col in [
        (1, 0.62, rose),
        (1.08, 1.05, cream),
        (0.78, 1.103, rose),
        (0.58, 1.002, "a13c50"),
        (0, 1.008, ink),
    ]:
        row = [
            m.pt((0.5 * r * cos(tau * i / n), 0.33 + 0.62 * r * sin(tau * i / n), z), col)
            for i in range(n if r else 1)
        ]
        if r != 1:
            m.join(prev, row)
        prev = row
    o = Mesh()
    o.add(m, pitch=-1.16, turn=-0.53, roll=-0.3)
    return o.fit(1)


def turban(tilt=0.49, lean=-0.05, lip=0.665, phase=0.1):
    m = Mesh()
    # Continuous meridian from the swollen belly to the three successively smaller shoulders.
    n = 17
    bottom = [m.pt((0, -0.79, 0), "ffbc82", 1)]
    top = [m.pt((0.061, 1.336, 0), "ffd7ba", 1)]
    # At the back of the shell the ridges run across the shoulders.
    # At the mouth they descend obliquely and run into its raised lip.
    profile = [
        (0.52, -0.707, "f88d73"),
        (0.81, -0.531, "ffa791"),
        (0.958, -0.286, "ff7366"),
        (1, -0.102, "ff655b"),
        (1, -0.065, "ffca48"),
        (0.995, 0.086, "ffde6f"),
        (0.983, 0.121, "42e8b1"),
        (0.923, 0.257, "29d4b0"),
        (0.901, 0.283, "42baff"),
        (0.803, 0.408, "66c0ff"),
        (0.774, 0.436, "af91fa"),
        (0.644, 0.498, "d399f6"),
        (0.49, 0.508, "a85285"),
        (0.464, 0.553, "f97a6f"),
        (0.551, 0.612, "ff9573"),
        (0.561, 0.714, "ffde71"),
        (0.515, 0.809, "57dfbe"),
        (0.43, 0.873, "6fb6f9"),
        (0.276, 0.892, "a97ada"),
        (0.231, 0.918, "a75882"),
        (0.29, 0.965, "ff8969"),
        (0.304, 1.046, "ffe08c"),
        (0.24, 1.139, "65dddc"),
        (0.137, 1.183, "bc88ee"),
        (0.119, 1.263, "ffeaaa"),
    ]
    prev = bottom
    for i, (rad, h, col) in enumerate(profile):
        row = []
        for j in range(n):
            a = tau * j / n
            q = rad * (1 + 0.045 * sin(a + 0.9))
            y = h + (0.21 if i < 12 else 0.116 if i < 20 else 0.064) * sin(a + phase)
            if i < 3:
                y = h + (y - h) * 0.38
            x = q * sin(a)
            if i >= 12:
                x += 0.12 * (h - 0.5)
            if i >= 20:
                x += 0.049 * sin((i - 20) * 0.85)
            if i > 22:
                y += 0.031 * cos(a + 0.6)
            x = max(x, -0.88)
            row.append(m.pt((x, y, q * cos(a)), col, 1))
        m.join(prev, row)
        prev = row
    m.join(prev, top)
    # A rolled lip turned outward at the broad end of the final whorl.
    for z, r, col, g in [
        (0.29, 0.76, "dc696a", 0),
        (0.56, 0.89, "ff9775", 0),
        (0.78, 1.03, rose, 0),
        (0.87, 1.09, cream, 0),
        (0.929, 0.96, cream, 0),
        (0.911, 0.82, "ffb98b", 0.08),
        (0.829, 0.71, "ed6b71", 0.2),
        (0.76, 0, "923c63", 0.25),
    ]:
        row = []
        for j in range(n if r else 1):
            b = tau * j / n
            x = lip * r * cos(b) * (1 + 0.095 * sin(b))
            y = 0.68 * r * sin(b)
            p = rot(-pi / 2 + phase) @ np.array([x + 0.14, y - 0.054, z + 0.284 - 0.15 * x - 0.48 * y])
            row.append(m.pt(p, col, 1, g))
        if z != 0.29:
            m.join(prev, row)
        else:
            m.join([m.pt((-0.43, -0.05, 0.1), rose, 1)], row)
        prev = row
    o = Mesh()
    o.add(m, turn=1.02, pitch=tilt, roll=lean)
    return o.fit(1)


def spiral():
    m = Mesh()
    # The cross-section grows along a logarithmic spiral. Its tangent bends out
    # towards the viewer at the mouth. The nacre rim rolls inward to a deep throat.
    n = 7
    count = 15
    prev = None
    for i in range(count + 1):
        t = (i / count) ** 0.82
        a = (t - 1) * tau * 2.72 + 0.48
        r = exp((t - 1) * 3.14)
        center = np.array([r * cos(a), r * sin(a), 1.45 * (1 - r)])
        U = np.array([cos(a), sin(a), 0])
        V = np.array([-sin(a), cos(a), 0])
        Z = np.array([0, 0, 1])
        bend = 0.98 * max(0, (t - 0.88) / 0.12) ** 1.5
        F = V * cos(bend) + Z * sin(bend)
        B = Z * cos(bend) - V * sin(bend)
        row = []
        for j in range(n if i else 1):
            b = tau * j / n
            c = [coral, rose, cream, coral, "e97086", rose, "ff989f"][j]
            p = center + r * (0.63 * U * cos(b) - 0.86 * B * sin(b))
            row.append(m.pt(p, rgb(c) * (0.59 + 0.41 * min(1, r * 2.4)) * (1 - 0.33 * max(0, -cos(b))), 1))
        if i:
            m.join(prev, row)
        prev = row
    for d, s, c in [
        (0.12, 1.12, rose),
        (0.21, 1.16, cream),
        (0.27, 1.03, cream),
        (0.22, 0.85, "ffb58e"),
        (-0.06, 0.76, "d54d62"),
        (-0.2, 0, "8d324d"),
    ]:
        row = []
        for j in range(n if s else 1):
            b = tau * j / n
            p = center + d * F + s * (0.63 * U * cos(b) - 0.86 * B * sin(b))
            row.append(m.pt(p, c, 1))
        m.join(prev, row)
        prev = row
    o = Mesh()
    o.add(m, pitch=-0.49, roll=-0.45)
    return o.fit(1)


def star(big=False):
    m = Mesh()
    # A single closed cushion, drawn from each armpit round a toe to the next armpit.
    half = [(0.38, 0.276), (0.63, 0.202), (0.87, 0.16), (0.97, 0.103), (1, 0)]
    if not big:
        half = [half[0], half[2], half[-1]]
    edge = half + [(z, -x) for z, x in half[-2:0:-1]]

    def point(i, z, x, h):
        a = tau * i / 5 + 0.4 + max(0, z - 0.45) ** 2 * (1.3 if i == 0 else -0.35)
        y = h + (0.55 * sqrt(max(0.01, 1 - (z * z + x * x) * 0.92)) if big else 0)
        if not i:
            y += max(0, z - 0.68) ** 2 * 2.72
        return (sin(a) * z + cos(a) * x, y, cos(a) * z - sin(a) * x)

    prev = [m.pt(point(0, 0, 0, 0.34), "ff8f53", 1)]
    for r, h, col in (
        [
            (0.5, 0.31, "ff9444"),
            (0.78, 0.245, "f6ae4f"),
            (0.94, 0.173, "ffc45e"),
            (1, 0.09, "ed8540"),
            (0.962, 0.01, "e06645"),
        ]
        if big
        else [(0.61, 0.265, amber), (1, 0.045, "ff9847")]
    ):
        row = [m.pt(point(i, z * r, -x * r, h), col, 1) for i in range(5) for z, x in edge]
        m.join(row, prev)
        prev = row
    m.join([m.pt((0, 0, 0), "dd6355", 1)], prev)
    for i in range(5):
        for r, h, sz in (
            [(0.24, 0.322, 0.048), (0.5, 0.31, 0.043), (0.78, 0.245, 0.035)]
            if big
            else [(0.61, 0.265, 0.06)]
        ):
            if big:
                m.ball(point(i, r, 0, h), sz, cream, 6, 2)
            else:
                x, y, z = point(i, r, 0, h)
                m.f.append(
                    [
                        m.pt((x + dx, y + 0.007, z + dz), cream)
                        for dx, dz in [(-0.053, -0.04), (0, 0.073), (0.053, -0.04)]
                    ]
                )
    return m


def cowrie():
    m = Mesh()
    prev = None
    for i in range(9):
        a = pi * (i / 8 - 0.5)
        row = []
        for j in range(1 if i in (0, 8) else 12):
            b = tau * j / 12
            x = 0.6 * sin(b) * cos(a)
            y = 0.49 * cos(b) * cos(a)
            if j == 0:
                y -= 0.12 * cos(a)
            row.append(m.pt((x, y, -sin(a)), ["93558b", "f6c9e9", lilac, "b297dc"][min(3, j, 12 - j)], 1))
        if i:
            m.join(prev, row)
        prev = row
    for s in [-1, 1]:
        for z in [-0.62, -0.4, -0.16, 0.09, 0.33, 0.57]:
            m.ball(
                (s * 0.135, 0.415 * sqrt(1 - z * z), z), (0.119, 0.044, 0.045), cream, 4, 2, turn=s * 0.15
            )
    o = Mesh()
    o.add(m, turn=0.5, pitch=0.15)
    return o.fit(1)


def limpet():
    m = Mesh()
    prev = [m.pt((0, 0, 0), "c86754", 1)]
    for r, y in [(1, 0.04), (0.88, 0.24), (0.31, 0.71), (0, 0.78)]:
        row = []
        for j in range(16 if r else 1):
            a = tau * j / 16
            q = r * (1 if j % 2 else 0.89)
            row.append(m.pt((q * sin(a) + 0.28 * y, y, q * cos(a)), cream if j % 2 else amber, 1))
        m.join(prev, row)
        prev = row
    return m.fit(1)


def slab(m, w, h, d, base, n=18):
    prev = [m.pt((0, base - 0.13, 0), "594e69", 1)]
    for r, y, c in [
        (0.88, base - 0.1, "594e69"),
        (1, base, "6a5e78"),
        (0.98, h - 0.063, "6a5e78"),
        (0.92, h - 0.013, "897588"),
        (0.8, h, "8a7d94"),
        (0, h, "a190a1"),
    ]:
        row = []
        for i in range(n if r else 1):
            a = tau * i / n
            q = r * (1 + 0.026 * sin(3 * a + 0.2) + 0.018 * cos(a * 5))
            x, z = sin(a), cos(a)
            row.append(m.pt((w * q * x * (1 + 0.23 * z * z), y, d * q * z), c, 1))
        m.join(prev, row)
        prev = row


def turret():
    m = Mesh()
    prev = [m.pt((0, -0.35, 0), rose, 1)]
    for i in range(4):
        for y, r, col in [(0, 1, amber), (0.62, 0.57, "c57454")]:
            row = [
                m.pt(((1 - i * 0.17) * r * sin(a), i * 0.84 + y, (1 - i * 0.17) * r * cos(a)), col, 1)
                for a in [tau * j / 4 for j in range(4)]
            ]
            m.join(prev, row)
            prev = row
    m.join(prev, [m.pt((0, 3.6, 0), cream, 1)])
    o = Mesh()
    o.add(m, pitch=-1.25)
    return o.fit(1)


def shells():
    m = Mesh()
    m.add(scallop(14), (0, -0.014, 0), 0.258)
    m.save("shell", 160)
    m = Mesh()
    m.add(conch(n=5), (0, -0.014, 0), 0.26)
    m.save("shell_b", 160)
    m = Mesh()
    m.add(star(), (-0.061, -0.01, 0), 0.094)
    m.add(turret(), (0.093, -0.009, -0.038), 0.122, turn=-0.25)
    m.save("shell_c", 160)
    m = Mesh()
    m.add(turban(), scale=0.25)
    m.save("rainbow_shell", 1120)
    m = Mesh()
    slab(m, 0.715, 0.315, 0.385, 0.042)
    # The English Look line counts smallest first. Leave the seventh spot to a dark pebble.
    for model, x, z, s, a in [
        (limpet(), -0.53, 0.016, 0.094, 0),
        (conch(True, 4), -0.421, -0.02, 0.124, 0.3),
        (cowrie(), -0.288, 0.027, 0.138, 0.08),
        (conch(n=5), -0.122, -0.024, 0.157, -0.7),
        (spiral(), 0.073, 0.028, 0.177, 0.43),
        (scallop(), 0.306, -0.018, 0.221, 0.32),
    ]:
        m.add(model, (x, 0.309, z), s, turn=a, hull=0)
    m.ball((0.508, 0.333, 0.041), (0.061, 0.048, 0.059), "504964", 9, 4, 1)
    m.save("shell_row", 1440)


def pool_finds():
    m = Mesh()
    m.ball((0, 0, 0), (0.327, 0.171, 0.327), "927f91", 16, 6, 1)
    m.add(star(True), (0, 0, 0), 0.317, turn=-0.18)
    m.save("pool_star", 1280)
    m = Mesh()
    slab(m, 0.496, 0.082, 0.317, -0.028, 16)
    m.add(scallop(), (-0.224, 0.079, 0.041), 0.248, 0.32, pitch=-0.105)
    m.add(spiral(), (-0.015, 0.076, -0.076), 0.199, -0.15)
    m.add(cowrie(), (0.197, 0.076, 0.085), 0.191, -0.3)
    m.ball((-0.018, 0.102, 0.136), (0.062, 0.044, 0.047), "4f88cb")
    # The little shrimp and blue pebble are both named in the Look.
    m.pipe(
        [
            (0.109, 0.092, -0.062),
            (0.16, 0.118, -0.108),
            (0.215, 0.147, -0.125),
            (0.263, 0.153, -0.113),
            (0.307, 0.148, -0.087),
            (0.35, 0.111, -0.04),
        ],
        [0, 0.023, 0.032, 0.035, 0.041, 0],
        [coral, rose, coral, rose, coral, amber],
        7,
        1,
    )
    for s in [-1, 1]:
        m.ball((0.128, 0.098, -0.067 + s * 0.019), (0.034, 0.013, 0.022), coral, 5, 2, turn=s * 0.5)
        m.ball((0.31, 0.167, -0.076 + s * 0.029), 0.01, ink, 5, 3)
        m.pipe(
            [(0.326, 0.154, -0.062), (0.37, 0.189, -0.052 + s * 0.035), (0.407, 0.17, -0.036 + s * 0.066)],
            [0.005, 0.004, 0],
            [coral] * 3,
            3,
        )
    m.save("pool_shells", 1280)


def crab():
    m = Mesh()
    red = "ff7a5c"
    m.ball((0, 0.144, 0), (0.193, 0.119, 0.152), red, 14, 6, 1)
    m.ball((0, 0.094, 0.052), (0.15, 0.074, 0.112), "ffd9ae", 10, 4)
    m.pipe(
        [
            (-0.045, 0.16, 0.148),
            (-0.027, 0.145, 0.154),
            (0, 0.14, 0.156),
            (0.027, 0.145, 0.154),
            (0.045, 0.16, 0.148),
        ],
        [0.005, 0.009, 0.009, 0.009, 0.005],
        [ink] * 5,
        4,
    )
    for s in [-1, 1]:
        m.ball((s * 0.071, 0.258, 0.061), (0.024, 0.067, 0.024), red, 6, 3, 1, roll=-s * 0.13)
        m.ball((s * 0.079, 0.306, 0.069), 0.056, red, 11, 5, 1)
        m.ball((s * 0.079, 0.31, 0.094), (0.049, 0.049, 0.038), "fff0cc", 9, 4)
        m.pipe(
            [
                (s * 0.079 + x, 0.313 - h, 0.124 + h)
                for x, h in [(-0.034, 0), (-0.016, 0.009), (0, 0.011), (0.016, 0.009), (0.034, 0)]
            ],
            [0.005, 0.009, 0.009, 0.009, 0.005],
            [ink] * 5,
            4,
        )
        m.ball((s * 0.079 - 0.013, 0.336, 0.122), 0.01, cream, 5, 2)
        m.ball((s * 0.091, 0.176, 0.135), (0.027, 0.014, 0.012), "ef5151", 6, 2, turn=s * 0.38)
        for k in range(3):
            z = 0.078 - 0.091 * k
            x = 0.292 - 0.007 * k
            m.pipe(
                [
                    (s * 0.107, 0.112, z * 0.52),
                    (s * (x - 0.036), 0.114, z),
                    (s * x, 0.061, z - 0.011),
                    (s * (x + 0.015), -0.013, z - 0.018),
                ],
                [0, 0.038, 0.03, 0],
                ["db513e", red, "ef5539", "c4443a"],
                6,
                1,
            )
        m.pipe(
            [(s * 0.125, 0.133, 0.058), (s * 0.223, 0.135, 0.087), (s * 0.261, 0.224, 0.106)],
            [0, 0.038, 0],
            [red, "dc4b3e", red],
            6,
            1,
        )
        m.ball((s * 0.269, 0.225, 0.113), (0.089, 0.081, 0.071), red, 11, 5, 1)
        for a in [-1, 1]:
            m.ball(
                (s * (0.269 + 0.044 * a), 0.281 + 0.012 * a, 0.113),
                (0.038, 0.066, 0.045),
                "ff9471",
                9,
                4,
                1,
                roll=s * a * 0.24,
            )
    o = Mesh()
    o.add(m, turn=0.42)
    o.save("pool_crab", 1280)


def cobble(m, x, z, width, height, tint, turn, n):
    # Model only the wet crown. The contact ring is exactly on the water.
    prev = None
    for y, radius in [(0, 1), (0.56, 0.9), (0.89, 0.53), (1, 0)]:
        row = []
        for i in range(n if radius else 1):
            a = tau * i / n
            u, v = radius * width * sin(a), radius * width * 0.79 * cos(a)
            row.append(
                m.pt(
                    (x + u * cos(turn) + v * sin(turn), height * y, z + v * cos(turn) - u * sin(turn)),
                    mix(tint, "8c5458", (1 - y) * 0.23),
                )
            )
        if prev:
            m.join(prev, row)
        prev = row


def rims():
    for seed, name in enumerate("abc"):
        m = Mesh()
        rng = random.Random(101 + seed)
        for start, num in [(0.12, 3), (1.67, 2), (2.87, 4), (5.3, 2)]:
            a = start + seed * 0.45 + rng.uniform(-0.22, 0.22)
            for i in range(num):
                w = rng.uniform(0.073, 0.137)
                d = rng.uniform(0.958, 1.04)
                a += w
                cobble(
                    m,
                    d * sin(a),
                    d * cos(a),
                    w,
                    0.038 + 0.36 * w,
                    rng.choice(["f6d6c8", "f6d6c8", "e0a898", "7a6d80"]),
                    a + rng.uniform(-0.32, 0.32),
                    8 if i else 7,
                )
                a += w + 0.006
        for a, d in [(0.9, 0.73), (1.05, 0.75), (3.17, 0.6), (3.49, 0.55), (3.53, 0.66)]:
            a += seed
            m.ball((d * sin(a), 0.009, d * cos(a)), (0.041, 0.009, 0.029), "78b2a5", 6, 2, turn=a)
        for a in [1.06, 4.37]:
            prev = None
            for i in range(15):
                u = i / 14
                b = a + u * (0.61 if a < 2 else 0.41) + seed
                row = []
                for s in [-1, 1]:
                    d = 0.83 + 0.023 * sin(u * pi) + s * (0.002 + 0.012 * sin(u * pi))
                    row.append(m.pt((d * sin(b), 0.006, d * cos(b)), mix("75c5ba", "fff1cd", sin(u * pi))))
                if i:
                    m.join(prev, row, False)
                prev = row
        for i in [-1, 0, 1]:
            x = 0.48 + seed * 0.043
            m.pipe(
                [
                    (x, 0.001, 0.49),
                    (x + 0.074 * i, 0.016, 0.54),
                    (x + 0.103 * i + 0.017, 0.023, 0.58),
                    (x + 0.138 * i, 0.012, 0.69 - 0.048 * abs(i)),
                ],
                [0, 0.016, 0.013, 0],
                ["317e79", "4da881", "84bd83", "9fd890"],
                4,
            )
        assert all(0 <= p[1] < 0.09 for p in m.v)
        m.save("pool_rim_" + name, 600)


def foot():
    m = Mesh()
    # The mortar and the level ledge under the door. Only the masonry's exposed faces need geometry.
    prev = None
    for r, y, c in [
        (2.04, 0.04, "976b5c"),
        (1.994, 0.745, "ad8068"),
        (1.99, 0.8, "d7ab8a"),
        (0, 0.8, "efceab"),
    ]:
        row = [m.pt((r * sin(tau * i / 32), y, r * cos(tau * i / 32)), c) for i in range(32 if r else 1)]
        if prev:
            m.join(prev, row)
        prev = row
    rng = random.Random(44)
    for layer, n in enumerate([15, 18]):
        cuts = [i * tau / n + rng.uniform(-0.06, 0.06) + 0.21 * layer for i in range(n)]
        for i, a in enumerate(cuts):
            b = cuts[i + 1] if i + 1 < n else cuts[0] + tau
            hue = rng.choice(["d0a58c", "d9b8a2", "e8c2ab", "e3b69a", "bda496", "e3bc9c"])
            prev = None
            for y, k, rad, shade in [
                (-1, 0.71, 1.99, 0.36),
                (-0.61, 0.958, 2.084, 0.16),
                (0.61, 0.961, 2.082, 0.025),
                (1, 0.72, 2, 0.03),
            ]:
                row = []
                for j in [-1, 0, 1]:
                    t = (a + b) / 2 + j * (b - a) * k * 0.5
                    mid = 0.436 + 0.048 * sin(5 * t) + 0.021 * cos(7 * t)
                    height = (
                        0.06 + (mid - 0.06) * (y + 1) * 0.5
                        if not layer
                        else mid + (0.756 - mid) * (y + 1) * 0.5
                    )
                    r = rad + 0.041 * (1 - layer) - 0.056 * abs(j) + rng.uniform(-0.012, 0.012)
                    row.append(
                        m.pt((r * sin(t), height, r * cos(t)), mix(hue, "874d51", shade + 0.075 * abs(j)))
                    )
                if prev:
                    m.join(prev, row, False)
                prev = row
    for a, s in [(0.46, 0.36), (1.83, 0.36), (3.6, 0.314), (5.91, 0.33)]:
        m.add(scallop(14), (sin(a) * 2.25, 0.253, cos(a) * 2.25), s, a + 0.21, hull=0)
    m.save("lighthouse_foot", 1600)


def door():
    m = Mesh()
    # Fitted planks with a rebated seam at each edge. The chalk plane is at 1.61.
    for i in range(7):
        prev = None
        for dx, z, dark in [(0, 1.585, 0.46), (0.1, 1.60, 0.02), (0.91, 1.60, 0), (1, 1.585, 0.46)]:
            x = ((i + dx) / 7 - 0.5) * 0.842
            top = 2.25 + sqrt(0.425**2 - x * x)
            row = [
                m.pt((x, y, z), mix(["517aa9", "537dae", "4973a1"][i % 3], navy, dark)) for y in [0.8, top]
            ]
            if prev:
                m.join(row, prev, False)
            prev = row
    for y in [1.057, 2.128]:
        coords = [(-0.398, -0.048), (-0.141, -0.031), (-0.084, 0), (-0.141, 0.031), (-0.398, 0.048)]
        ids = [m.pt((x, y + h, 1.609), navy) for x, h in coords]
        for i in range(1, 4):
            m.f.append([ids[0], ids[i], ids[i + 1]])
        for x in [-0.352, -0.164]:
            m.ball((x, y, 1.611), (0.018, 0.018, 0.01), gold, 6, 2)
    m.ball((0.311, 1.48, 1.605), (0.082, 0.111, 0.033), navy, 10, 4)
    m.ball((0.311, 1.48, 1.679), 0.071, gold, 12, 6)
    # Carved relief: cream chamfer, walnut panel, raised red claws and a smiling carapace.
    sign = Mesh()
    sign.ball((0, 0, 0), (0.422, 0.069, 0.306), "914f35", 18, 4, 1, pitch=pi / 2)
    sign.ball((0, 0, 0.036), (0.382, 0.051, 0.267), "ffda86", 18, 4, pitch=pi / 2)
    sign.ball((0, -0.021, 0.082), (0.16, 0.109, 0.056), "fa5534", 10, 4)
    for s in [-1, 1]:
        for i in range(3):
            sign.pipe(
                [
                    (s * 0.078, -0.02 - 0.025 * i, 0.076),
                    (s * 0.198, -0.032 - 0.029 * i, 0.078),
                    (s * (0.26 - 0.026 * i), -0.065 - 0.042 * i, 0.068),
                ],
                [0, 0.019, 0],
                ["d84c32"] * 3,
                4,
            )
        sign.ball((s * 0.203, 0.063, 0.083), (0.072, 0.065, 0.035), "ed5538", 7, 3)
        for j in [-1, 1]:
            sign.ball(
                (s * (0.2 + j * 0.038), 0.113 + 0.01 * j, 0.082),
                (0.029, 0.055, 0.028),
                "ed5538",
                5,
                2,
                roll=s * j * 0.33,
            )
        sign.ball((s * 0.064, 0.067, 0.121), 0.029, ink, 6, 3)
        sign.ball((s * 0.068 - 0.005, 0.079, 0.144), 0.01, cream, 4, 2)
    sign.pipe(
        [(-0.048, 0.012, 0.125), (0, -0.028, 0.135), (0.048, 0.012, 0.125)],
        [0.007, 0.012, 0.007],
        [ink] * 3,
        4,
    )
    m.add(sign, (-0.988, 1.944, 1.234), turn=-0.68)
    m.save("lighthouse_door", 1050)


def rail():
    m = Mesh()
    for i in range(10):
        a = tau * i / 10
        m.ball((1.45 * sin(a), 12.28, 1.45 * cos(a)), 0.095, gold, 11, 6, pitch=0.34, roll=0.31, glow=0.29)
    m.save("lighthouse_rail", 1100)


if __name__ == "__main__":
    shells()
    pool_finds()
    crab()
    rims()
    foot()
    door()
    rail()
    src = WORK / "shells.json"
    src.write_text(json.dumps(kit))
    subprocess.run(["node", HERE / "pack.mjs", src, WORK / "shells.glb"], cwd=HERE.parents[2], check=True)
