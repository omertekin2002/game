"""Paint the Starseed deco atlas with tapered, curved brush strokes."""
import json
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[3] / 'assets/sprites'
rng = np.random.default_rng(31207)
# Shadow to light samples of grass_cards/short (in the same warm yellow-green
# as the source, cooled by the terrain tint in game).
GRASS = np.array([(62, 103, 11), (73, 114, 15), (90, 132, 21),
                  (115, 155, 28), (148, 180, 35), (166, 195, 42),
                  (190, 214, 55), (204, 223, 66), (217, 229, 78),
                  (235, 242, 101)])
GOLD = np.array([(116, 79, 30), (165, 121, 58), (217, 181, 106),
                 (241, 211, 134), (255, 240, 178)])
S = 2
cells = dict(fern_a=(0, 288), fern_b=(288, 288), reed=(576, 448))


def bezier(points, t):
    a, b, c, d = np.asarray(points)
    t = t[:, None]
    return (1-t)**3*a + 3*t*(1-t)**2*b + 3*t*t*(1-t)*c + t**3*d


def paper(w, h):
    """Several sizes of pigment granulation and longer vertical brush marks."""
    def grain(x, y):
        a = rng.normal(0, 1, (y, x)).astype('f')
        return np.asarray(Image.fromarray(a).resize((w, h), Image.Resampling.BICUBIC))
    return grain(w, h)*.009 + grain(w//6, h//6)*.016 + grain(w//32, h//24)*.023 + grain(w//5, h//36)*.011


class Painting:
    def __init__(self, width):
        self.width = width
        self.canvas = np.zeros((512*S, width*S, 4), 'uint8')
        self.grain = paper(width*S, 512*S)

    def stroke(self, points, radii, values, mode='leaf'):
        """Sweep a round brush down a cubic. Store the stroke coordinates of
        each texel so the fold, highlight and dry-brush marks follow the bend."""
        t = np.linspace(0, 1, 240)
        path = bezier(points, t)*S
        r = np.interp(t, np.linspace(0, 1, len(radii)), radii)*S
        x0, y0 = np.maximum(0, np.floor((path-r[:, None]).min(0)).astype(int))
        x1, y1 = np.minimum([self.width*S, 512*S], np.ceil((path+r[:, None]).max(0)).astype(int))
        y, x = np.ogrid[y0:y1, x0:x1]
        dist = np.full((y1-y0, x1-x0), 1., 'f')
        idx = np.zeros_like(dist, 'i')
        for k, ((cx, cy), rad) in enumerate(zip(path, r)):
            j = slice(max(0, int(cy-rad)-y0), int(cy+rad)+1-y0)
            i = slice(max(0, int(cx-rad)-x0), int(cx+rad)+1-x0)
            q = ((x[:, i]+.5-cx)**2 + (y[j]+.5-cy)**2)/rad**2
            take = q < dist[j, i]
            dist[j, i][take] = q[take]
            idx[j, i][take] = k
        yy, xx = np.where(dist < 1)
        k = idx[yy, xx]
        v = t[k]
        a = np.sqrt(dist[yy, xx])
        tang = np.gradient(path, axis=0)[k]
        u = a*np.sign(tang[:, 0]*(yy+y0+.5-path[k, 1]) - tang[:, 1]*(xx+x0+.5-path[k, 0]))
        y, x = yy+y0, xx+x0
        tone = np.interp(v, np.linspace(0, 1, len(values)), values)
        tone += self.grain[y, x]
        if mode == 'leaf':
            # Soft bevel, a luminous ridge just to one side of the fold,
            # broken parallel streaks and a darker rolled edge.
            f = u - .14*np.sin(v*4)
            tone += .067*np.tanh(f*8) - .095*a*a + .08*np.exp(-65*f*f)
            tone += .022*np.sin(19*f+v*2) + .014*np.sin(34*f-v*4)
            for _ in range(4):
                centre, p = rng.uniform(-.8, .8), rng.uniform(.36, .92)
                tone += .085*np.exp(-((f-centre)*17)**2-((v-p)*7)**2)
        else:
            tone += .11*(1-a*a) + .04*u
            if mode == 'seed':
                tone = .72*tone - .04
        tone -= .19*np.exp(-((1-a)*r[k]/(2.1*S))**2)
        ramp = GOLD if mode == 'seed' else GRASS
        rgb = np.stack([np.interp(tone, np.linspace(0, 1, len(ch)), ch) for ch in ramp.T], axis=1)
        self.canvas[y, x, :3] = rgb
        self.canvas[y, x, 3] = 255

    def finish(self):
        im = Image.fromarray(self.canvas).resize((self.width, 512), Image.Resampling.BOX)
        # Fit the paint inside the gutter, with all three roots on row 503.
        im = im.crop(im.getbbox())
        fit = Image.new('RGBA', (self.width, 512))
        fit.paste(im.resize((self.width-16, 496), Image.Resampling.BICUBIC), (8, 8))
        data = np.array(fit)
        alpha = data[:, :, 3]
        alpha[alpha < 12] = 0
        # Extend RGB across the transparent border for filtering and mipmaps.
        filled = alpha != 0
        for _ in range(12):
            for axis, d in [(0, 1), (0, -1), (1, 1), (1, -1)]:
                old, new = (slice(None, -1), slice(1, None)) if d == 1 else (slice(1, None), slice(None, -1))
                m, rgb = filled.swapaxes(0, axis), data.swapaxes(0, axis)
                i, j = np.where(m[old] & ~m[new])
                rgb[new][i, j, :3] = rgb[old][i, j, :3]
                m[new][i, j] = True
        return Image.fromarray(data)


def fern(b):
    p = Painting(288)
    sign = -1 if b else 1
    rib = [(144, 503), (144-sign*42, 316), (144+sign*39, 121), (144+sign*9, 54)]
    p.stroke(rib, [15, 10, 8, 6], [.05, .29, .47, .65], 'stem')
    n = 9 if b else 10
    for i in reversed(range(n)):
        for side in (-1, 1):
            z = i/(n-1)
            s = .145 + z*.79 + side*.012 + rng.uniform(-.009, .009)
            x, y = bezier(rib, np.array([s]))[0]
            length = np.interp(z, [0, .23, .48, 1], [65, 119, 97, 30])*rng.uniform(.91, 1.07)
            lift = (38+31*np.sin(z*2.8))*rng.uniform(.8, 1.22)
            end = (x+side*length, y-lift)
            rad = (17+5*np.sin(z*4.1)-z*3)*rng.uniform(.89, 1.1)
            c = .11+.37*s+rng.uniform(-.05, .05) + (.045 if b else -.025)
            p.stroke([(x, y), (x+side*length*.5, y-16),
                      (x+side*length*.63, end[1]-19), end],
                     [8, rad*.74, rad, rad*.92, rad*.59], [c, c+.12, c+.22, c+.29])
    x, y = rib[-1]
    p.stroke([(x, y+18), (x+sign*4, 30), (x-sign*22, 10), (x-sign*38, 23)],
             [9, 16, 14, 7], [.46, .65, .79])
    p.stroke(rib, [7, 6, 5, 3], [.12, .44, .67, .76], 'stem')
    return p.finish()


def reed():
    p = Painting(448)
    # The two foxtails have overlapping, curved scales and a glazed edge.
    for x, y, dx, size in [(179, 116, -48, 1), (264, 177, 64, .77)]:
        p.stroke([(217, 499), (224, 331), (x-dx*.42, y+74), (x, y)], [10, 8, 6], [.08, .28, .53], 'stem')
        p.stroke([(x, y+6), (x+dx*.24, y-47*size), (x+dx*.52, y-83*size), (x+dx, y-99*size)],
                 [9, 20, 19, 8], [.22, .52, .71], 'seed')
        for i in reversed(range(6)):
            for side in (-1, 1):
                a = i/6 + side*.025
                cx, cy = x+dx*(.5*a+.5*a*a), y-a*91*size
                e = side*(19-i)*size
                p.stroke([(cx, cy), (cx+e*.39, cy-14), (cx+e+dx*.13, cy-16), (cx+e+dx*.22, cy-25*size)],
                         [5, 10*size, 6], [.24+a*.27, .42+a*.26, .65+a*.24], 'seed')
    for start, c1, c2, end, r, light in [
        (212, (224, 241), (128, 67), (53, 190), 32, .64),
        (234, (200, 170), (364, 98), (399, 170), 33, .68),
        (216, (179, 220), (236, 90), (284, 76), 31, .83),
        (188, (152, 347), (129, 183), (20, 273), 37, .75),
        (253, (264, 286), (381, 184), (429, 301), 36, .8),
        (210, (195, 352), (95, 338), (84, 478), 34, .57),
        (225, (216, 392), (351, 298), (375, 454), 35, .65),
    ]:
        p.stroke([(start, 492), c1, c2, end], [19, r, r*.94, r*.61, 7],
                 [.08, .2, .31, .42, light-.16, light])
    return p.finish()


if __name__ == '__main__':
    atlas = Image.new('RGBA', (1024, 512))
    meta = {'cells': {}, 'size': list(atlas.size)}
    for name, (x, w) in cells.items():
        atlas.paste(reed() if name == 'reed' else fern(name == 'fern_b'), (x, 0))
        meta['cells'][name] = dict(x=x, y=0, w=w, h=512)
    dest = OUT/'deco_cards.webp'
    atlas.save(dest, quality=85, method=6, exact=True)
    assert dest.stat().st_size <= 90000
    (OUT/'deco_cards.json').write_text(json.dumps(meta, indent=2)+'\n')
    print(dest, dest.stat().st_size)
