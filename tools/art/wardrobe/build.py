"""Sew Pip's flowers as closed, lobed cushions. Run from the game root."""
import json
from math import cos, sin, pi, tau, hypot
from pathlib import Path
import subprocess
import tempfile

parts = {}


def rgb(hexcode):
    def linear(v):
        return ((v + .055) / 1.055)**2.4 if v > .04045 else v / 12.92
    return [linear((hexcode >> s & 255) / 255) for s in (16, 8, 0)]


def mix(a, b, t):
    return [x + (y - x) * t for x, y in zip(a, b)]


class Mesh:
    def __init__(self, name):
        self.vertices, self.indices = [], []
        parts[name] = vars(self)

    def point(self, xyz, normal, color, glow=0, ink=1):
        length = hypot(*normal)
        self.vertices.append([*xyz, *(x / length for x in normal), *color, glow, ink])
        return len(self.vertices) - 1

    def face(self, *ids):
        for i in range(2, len(ids)):
            self.indices.extend((ids[0], ids[i-1], ids[i]))

    def bridge(self, a, b):
        for i in range(len(a)):
            self.face(a[i-1], a[i], b[i], b[i-1])


def bloom(name, petals, steps, base, pale, centre):
    m = Mesh('bloom_' + name)
    dark, light, gold = map(rgb, (base, pale, centre))
    star = name == 'star'
    glow = .25 if star else .085
    # The two skins share a scalloped perimeter. Each lobe has a soft crown
    # on each side, with a dip at the seam between adjacent petals.
    daisy = petals == 9
    low = .49 if daisy else .45
    half = pi / petals
    width = .62 * sin(half)
    back, front = [], []
    for j in range(petals):
        angle = pi / 2 + j * 2 * half
        for k in range(steps):
            t = (k - steps / 2) * pi / (steps - 2)
            x = 1 - width * (1 - cos(t))
            y = width * sin(t)
            if not k:
                x, y = low * cos(half), -low * sin(half)
            def rotate(a, b, z):
                return [a*cos(angle) - b*sin(angle), a*sin(angle) + b*cos(angle), z]
            h = .04 + .124 * x*x
            # The shared valley normal bisects the adjoining lobes.
            if not k:
                t = -half
            color = mix(dark, light, (.98 if k else .04) * x**2.1)
            if daisy:
                p = m.point(rotate(x, y, h), rotate(.74*cos(t), .74*sin(t), .4), color, glow)
                back.append(p)
                front.append(p)
            else:
                front.append(m.point(rotate(x, y, h+.04), rotate(.57*cos(t), .68*sin(t), .78), color, glow))
                back.append(m.point(rotate(x, y, h-.04), rotate(.83*cos(t), sin(t), -.65),
                                    mix(dark, light, .43 + .23*x), glow))
    if not daisy:
        m.bridge(back, front)
    for side, edge in [(1, front), (-1, back)]:
        center = m.point([0, 0, .086 if side > 0 else 0], [0, 0, side], dark, glow)
        for j in range(petals):
            a = pi/2 + j * 2 * half
            c = m.point([.625*cos(a), .625*sin(a), .194 if side > 0 else .017],
                        [-.14*cos(a), -.14*sin(a), side],
                        mix(dark, light, .12 if side > 0 else .51), glow)
            start = j * steps
            loop = [edge[i % len(edge)] for i in range(start, start+steps+1)] + [center]
            if side < 0:
                loop.reverse()
            for i in range(len(loop)):
                m.face(c, loop[i-1], loop[i])
    # Uninked convex pollen button, set down into the cushion.
    count = 18 if daisy else 13 if petals == 6 else 10
    top = m.point([0, 0, .38], [0, 0, 1], mix(gold, rgb(0xffec91), .18), .28 if star else .12, 0)
    foot = m.point([0, 0, .03], [0, 0, -1], gold, .1, 0)
    bottom, rim = [], []
    for j in range(count):
        a = pi/2 + tau*j/count
        radius = (.602 if j % 2 == 0 else .322) if star else .345
        for loop, scale, h, nz, shade in [(bottom, 1, .116, -.1, .45), (rim, 1 if daisy else .87, .261, .54, .06)]:
            loop.append(m.point([cos(a)*radius*scale, sin(a)*radius*scale, h],
                                [cos(a), sin(a), nz], mix(gold, rgb(0xa04a25), shade), .3 if star else .09, 0))
    m.bridge(bottom, rim)
    for j in range(count):
        m.face(top, rim[j-1], rim[j])
        m.face(foot, bottom[j], bottom[j-1])
    assert len(m.indices) <= 220 * 3


bloom('peach', 5, 8, 0xff5761, 0xffb18e, 0xffbd37)
bloom('daisy', 9, 6, 0xffaa21, 0xffe04c, 0x9e462b)
bloom('iris', 6, 6, 0x6851d5, 0xc9baff, 0xffec7c)
bloom('star', 5, 8, 0x3a3caa, 0x7a93ff, 0xffd55b)
bloom('small', 5, 6, 0xffd898, 0xfff4d2, 0xffba20)


def leaf(m, center, size, turn, deep, tip):
    # A curved leaf running along local Y, with a shallow channel down its face.
    def rotate(x, y, z):
        return (x*cos(turn) - y*sin(turn), x*sin(turn) + y*cos(turn), z)

    def point(x, y, z, normal, t):
        xyz = rotate(x*size[0], y*size[1], (z+.28*y*y)*size[2])
        return m.point([a+b for a, b in zip(center, xyz)], rotate(*normal), mix(rgb(deep), rgb(tip), t))

    last = None
    for y, w in [(-1, 0), (-.54, .70), (.12, 1), (.64, .84), (.9, .49), (1, 0)]:
        if not w:
            pole = point(0, y, 0, (0, y, .17), .5 + .49*y)
            if last:
                for i in range(8):
                    m.face(pole, last[i], last[i-1])
            continue
        loop = []
        for i in range(8):
            a = i * tau/8
            z = .48 if i == 2 else sin(a)
            loop.append(point(w*cos(a), y, w*z, (cos(a), y*.52, sin(a)),
                              (.5+.4*y) * (.4 if i == 2 else .98 if i < 5 else .65)))
        if last:
            m.bridge(loop, last)
        else:
            for i in range(8):
                m.face(pole, loop[i-1], loop[i])
        last = loop


def puff(m, center, size, deep, light):
    n = 22
    last = None
    for i in range(13):
        t = pi*i/12
        color = mix(rgb(deep), rgb(light), .5+.5*cos(t))
        if i in (0, 12):
            pole = m.point([center[0], center[1]+cos(t)*size[1], center[2]], [0, cos(t), 0], color)
            if last:
                for j in range(n):
                    m.face(pole, last[j-1], last[j])
            continue
        loop = []
        for j in range(n):
            a = tau*j/n
            v = [cos(a)*sin(t), cos(t), sin(a)*sin(t)]
            loop.append(m.point([c+r*d for c, r, d in zip(center, size, v)],
                                [d/r for r, d in zip(size, v)], color))
        if last:
            m.bridge(last, loop)
        else:
            for j in range(n):
                m.face(pole, loop[j], loop[j-1])
        last = loop


leaf(Mesh('garland_leaf'), (0, 0, 0), (.028, .061, .014), 0, 0x247555, 0x94d642)
arbor = Mesh('arbor_clump')
puff(arbor, (.659, -.073, -.201), (.199, .19, .181), 0x174e48, 0x247555)
puff(arbor, (.758, -.138, -.011), (.153, .142, .168), 0x196658, 0x54af66)
puff(arbor, (.59, -.138, .125), (.166, .147, .159), 0x247555, 0x84b83a)
for x, y, z, angle, length, col in [
        (.791, .034, -.148, -.93, .139, 0xa7d649), (.73, .085, -.135, -.40, .15, 0x65c590),
        (.592, .068, -.094, .49, .155, 0x98cd41), (.54, .019, .012, .91, .125, 0x6dbc68),
        (.743, -.048, .136, -1.06, .127, 0x9bd950), (.655, -.007, .109, -.23, .121, 0x84b83a)]:
    leaf(arbor, (x, y, z), (.046, length, .027), angle, 0x236446, col)

if __name__ == '__main__':
    for name, mesh in parts.items():
        print(name, len(mesh['indices'])//3, 'triangles', flush=True)
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp) / 'wardrobe.json'
        source.write_text(json.dumps(parts))
        subprocess.run(['node', Path(__file__).with_name('pack.mjs'), source,
                        source.with_suffix('.glb')], check=True)
