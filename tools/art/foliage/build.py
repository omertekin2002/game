"""Build one Duskwick hibiscus in metres, with Y up and +Z out."""
from math import sin, cos, tau, sqrt
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import subprocess

root = Path(__file__).resolve().parents[3]
work = Path.home() / 'starseed-art/work/foliage'
work.mkdir(exist_ok=True, parents=True)
positions, normals, colors, glow, ink, indices = [], [], [], [], [], []


def rgb(hexcode):
    return tuple(((int(hexcode[i:i+2], 16)/255 + .055)/1.055)**2.4 for i in (0, 2, 4))


def unit(p):
    length = sqrt(sum(x*x for x in p))
    return tuple(x/length for x in p)


def vertex(p, normal, paint, light=0, hull=False):
    i = len(ink)
    positions.extend(p)
    normals.extend(unit(normal))
    colors.extend(paint)
    glow.append(light)
    ink.append(int(hull))
    return i


def face(a, b, c):
    indices.extend((a, b, c))


# One cupped flower at its contact point, facing local +Z. The bush
# builder places copies on the actual pillows and inks only the foliage.
def bloom():
    def local(u, v, z, paint, light=.19):
        return vertex((u, v, z), (-3*u, -3*v, 1), rgb(paint), light)
    center = local(0, 0, 0, 'bd4151')
    for j in range(5):
        angle = tau*j/5
        rim = []
        for x, y, h, color in [
            (-.32, .48, .39, 'e65456'),
            (-.39, .78, .39, 'ff8f7a'), (-.19, .985, .45, 'ffcf9e'),
            (.17, 1, .46, 'ffdfac'), (.36, .84, .39, 'ff8f7a'),
            (.26, .43, .40, 'eb535f')]:
            rim.append(local(.14*(cos(angle)*x + sin(angle)*y),
                             .14*(-sin(angle)*x + cos(angle)*y), h*.154, color))
        for i in range(5):
            face(center, rim[i+1], rim[i])
    tip = local(.008, .014, .109, 'fff2a7', .28)
    ring = [local(.007+.021*sin(i*tau/5), .013+.021*cos(i*tau/5), .083,
                  'ffbd35', .23) for i in range(5)]
    for i in range(5):
        face(center, ring[i-1], ring[i])
        face(tip, ring[i], ring[i-1])


bloom()
assert len(indices) == 35*3 and not any(ink)
with TemporaryDirectory(dir=work) as job:
    source = Path(job) / 'flower.json'
    source.write_text(json.dumps(dict(POSITION=positions, NORMAL=normals, COLOR_0=colors,
                                      _GLOW=glow, _INK=ink, indices=indices)))
    subprocess.run(['node', 'tools/art/foliage/pack.mjs', source], cwd=root, check=True)
