"""Draw the island stones in metres, Y up. Loft closed profiles around the crown."""
from math import acos, cos, sin, tau, exp
from pathlib import Path
from functools import lru_cache
import json
import subprocess
import numpy as np

HERE = Path(__file__).resolve().parent
WORK = Path.home() / 'starseed-art/work/stones'
WORK.mkdir(exist_ok=True, parents=True)


@lru_cache(None)
def rgb(s):
    a = np.array(list(bytes.fromhex(s))) / 255.
    return np.where(a > .04045, ((a + .055) / 1.055)**2.4, a / 12.92)


def mix(a, b, t):
    return a + (b-a) * min(1., max(0., t))


def wash(palette, t):
    v = min(.99999, max(0., t)) * (len(palette)-1)
    i = int(v)
    return mix(rgb(palette[i]), rgb(palette[i+1]), v-i)


def unit(v):
    return v / np.linalg.norm(v)


kit = {}


class Part:
    def __init__(self, name, limit):
        self.name, self.limit = name, limit
        self.points, self.tris = [], []

    def point(self, pos, color, ink=0, glow=0):
        self.points.append([*pos, 0, 0, 0, *color, glow, ink])
        return len(self.points)-1

    def join(self, a, b):
        # Rings go clockwise as seen from above. Offset diagonals to take
        # the shorter route across an asymmetric shoulder.
        for i in range(max(len(a), len(b))):
            l, r = a[i % len(a)], a[(i+1) % len(a)]
            t, u = b[i % len(b)], b[(i+1) % len(b)]
            if l == r:
                self.tris.append([l, t, u])
            elif t == u:
                self.tris.append([l, t, r])
            else:
                def d(p, q):
                    return sum((self.points[p][j]-self.points[q][j])**2 for j in range(3))
                self.tris.extend([[l, t, r], [r, t, u]] if d(r, t) < d(l, u)
                                 else [[l, t, u], [l, u, r]])

    def finish(self):
        assert len(self.tris) <= self.limit, self.name
        p = np.array(self.points)
        f = np.array(self.tris)
        a, b, c = p[f, :3].transpose(1, 0, 2)
        face = np.cross(b-a, c-a)
        areas = np.linalg.norm(face, axis=1)
        assert min(areas) > 1e-8
        assert np.all(np.ptp(p[f, -1], axis=1) == 0)
        # Angle weights keep broad panels from pulling on a narrow rolled hem.
        for i in range(3):
            u, v, w = np.roll(p[f, :3], i, axis=1).transpose(1, 0, 2)
            angle = np.arctan2(areas, ((v-u)*(w-u)).sum(axis=1))
            np.add.at(p[:, 3:6], f[:, -i], face * (angle/areas)[:, None])
        p[:, 3:6] /= np.linalg.norm(p[:, 3:6], axis=1)[:, None]
        assert np.all(np.isfinite(p))
        kit[self.name] = dict(vertices=p.tolist(), faces=self.tris)
        print(self.name, len(f), '/', self.limit, flush=True)


STONE = ('84706c', '937c74', 'a8927f', 'b9a18a', 'cbb79c')
DUSK = ('453c50', '594d65', '6a5e78', '7c6d86', '8a7d94')
MOSS = ('55803a', '7fa83e', 'a9c65a')
SNOW = ('c3cdec', 'e7eafa', 'fbf6ee')
LILAC = ('65556a', '887f96', 'b4abbf')
SAND = ('aa8476', 'cba98c', 'ecd4ad')
KERB = ('715d5c', '8e7768', 'ac957b')


def loaf(m, center, size, n, rows, palette=STONE, style=0, ink=0,
         cap=None, contact=0, tone=1.):
    """Profile runs from a buried toe, over a high belly, to a worn shoulder.
    The cap replaces part of the surface. Its return, hem and crown are one
    continuous skin, with coincident edge loops at the paint boundary."""
    x0, y0, z0 = center
    w, h, d = size
    phase = (0.32, 2.57, -1.16, 1.08)[style]
    snow = cap == 'snow'
    small = w < .8
    thickness = (0.128 if snow else .108) * min(1, w*1.25)
    height = h - (thickness if cap else 0)
    rings = [[] for _ in range(rows + 2 + bool(cap))]
    rings[0].append(m.point([x0, y0, z0], rgb(palette[0])*tone, ink))
    rings[-1].append(m.point([x0, y0+h, z0], rgb((SNOW if snow else MOSS)[-1] if cap else palette[-1])*tone, ink))
    for i in range(n):
        a = tau*i/n
        x, z = cos(a), sin(a)
        # Unequal shoulders and an oval with a hint of rounded squareness.
        k = 1 + .018*sin(3*a+phase) - .018*cos(4*a+phase) + .042*sin(2*a-phase)
        tilt = .07*cos(a-phase) - .033*sin(2*a+phase)
        base = [(.78, .092), (.956, .216), (1, .414)]
        if rows < 9:
            base = [(.886, .107), (1, .422)]
        if rows < 6:
            base = [(.885, .118), (1, .411)]
        if rows < 4 or (cap and rows < 7):
            base = [(.991, .35)]
        def upper(r):
            return .42 + .58 * (1-r**(2.14 if snow or contact < 0 else 2.38))**.49
        body = [(r, t, 0., None) for r, t in base]
        if cap:
            if snow:
                # Two unequal drips drawn down the shoulder.
                edge = .775 + .032*sin(3*a+phase) + .033*cos(a)
                edge += .201*exp(11*(cos(a-1.8)-1)) + .158*exp(13*(cos(a+.63)-1))
            else:
                edge = (.455 if small else .558) + (.166 if small else .241)*sin(a+phase)
                edge += (.097 if small else .117)*cos(5*a+.58*sin(2*a)+phase) + .034*sin(6*a+phase)
            edge = min(.974, max(.194, edge))
            lip = 3 if rows >= 9 or snow else 2
            cnt = rows-len(base)-lip
            for j in range(1, cnt+1):
                r = cos(acos(edge)*j/cnt)
                body.append((r, upper(r), 0, None))
            # Reuse the last stone edge exactly, then roll out and back.
            body.append((edge, upper(edge), 0., 0.))
            body.append((edge-.015, upper(edge), .53, .37))
            body.append((edge*.785, upper(edge*.785), .91, .82))
            if lip == 3:
                body.append((edge*.49, upper(edge*.49), .99, .98))
        else:
            cnt = rows-len(base)
            for j in range(1, cnt+1):
                r = cos(j/(cnt+1)*1.5707963)**.83
                body.append((r, upper(r), 0., None))
        for j, (r, t, lift, paint) in enumerate(body):
            v = t + tilt*r*sin(t*2.31)*.81
            skew = (v-.38)
            px = x0+w*(x*k*r + skew*.098*cos(phase))
            pz = z0+d*(z*k*r + skew*.115*sin(phase))
            py = y0+height*v+thickness*lift
            c = wash(palette, v+.035*sin(a+phase)*r)
            if paint is not None:
                c = wash(SNOW if snow else MOSS, paint+.09*cos(3*a+phase)*paint)
            elif cap and j+1 < len(body) and body[j+1][3] is not None:
                c = mix(c, rgb('6f5f66'), .58)
            if palette == WARM:
                c *= low_band(v, a, style) * (.71 if w < .4 or style == 3 else .97)
            if contact:
                # The two faces settle against the same sloping plane.
                gap = (.857*px+.515*pz-.16*py-abs(contact)) * (1 if contact > 0 else -1)
                pinch = max(0., gap) if gap > .07*w else max(0., gap+.07*w)**2/(.28*w)
                sign = 1 if contact > 0 else -1
                px -= sign*.857*pinch
                pz -= sign*.515*pinch
                depth = max(0., 1 + gap/(.26*abs(contact))) * (1 if contact < 0 else min(1., max(0., (1.1-v*1.8)*2)))
                c = mix(c, rgb('493d53' if palette == DUSK else '6f5f66'), .88*depth)
            rings[j+1].append(m.point([px, py, pz], c*tone, ink))
    # Stagger meridians at the belly. Interpolating on the circumferential
    # cubic gives intermediate silhouette samples at no extra triangle cost.
    for j, ring in enumerate(rings[1:-1], 1):
        if j % 2 == 0 or (cap and j >= rows-lip):
            continue
        raw = np.array([m.points[v][:3] for v in ring])
        q = (9*(raw+np.roll(raw, -1, 0))-np.roll(raw, 1, 0)-np.roll(raw, -2, 0))/16
        for k, v in enumerate(ring):
            m.points[v][:3] = q[k]
    # Soften the corners between sampled profiles, keeping the seam and
    # both poles pinned. Blend only with neighbours in the same meridian.
    pos = np.array([pt[:3] for pt in m.points])
    for j, ring in enumerate(rings[1:-1], 1):
        if cap and j >= rows-lip:
            continue
        for k, v in enumerate(ring):
            low, high = rings[j-1], rings[j+1]
            u = pos[low[k % len(low)]]
            t = pos[high[k % len(high)]]
            a, b = np.linalg.norm(u-pos[v]), np.linalg.norm(t-pos[v])
            if j > 1:
                m.points[v][:3] = mix(pos[v], (u*b+t*a)/(a+b), .17)
    # Ease the brim towards the top. Roll the tip back to keep the ink
    # from catching on a knife edge when viewed along the crown.
    if cap:
        for idx in range(rows-lip, rows+2):
            ring = rings[idx]
            v = np.array([m.points[i][:3] for i in ring])
            v = .74*v + .13*(np.roll(v, 1, 0)+np.roll(v, -1, 0))
            if idx == rows-lip+2:
                v = .80*v + .20*pos[rings[idx+1]]
            for i, q in zip(ring, v):
                m.points[i][:3] = q
    for j, (bot, top) in enumerate(zip(rings, rings[1:])):
        if cap and j == rows - lip:
            continue
        m.join(bot, top)
    return rings


def patch(m, target, scale, shell=False):
    """Seat a blunt barnacle or lichen patch against a sampled face."""
    def pos(i):
        return np.array(m.points[i][:3])
    def center(f):
        return sum(map(pos, f))/3
    f = min((f for f in m.tris if m.points[f[0]][-1]), key=lambda f: np.linalg.norm(center(f)-target))
    a, b, c = map(pos, f)
    up = unit(np.cross(b-a, c-a))
    u = unit(b-a)
    v = np.cross(u, up)
    n = 6 if shell else 14
    org = center(f)
    # Seated foot and blunt, hollow ivory rim. The lichen has a thin raised lip.
    bands = [(1, -.25, '965f54'), (.57, .65, 'fff0d4')] if shell else [
        (1, -.23, '946445'), (.81, .045, 'd9a04e')]
    last = None
    for r, h, col in bands:
        ring = []
        for i in range(n):
            a = tau*i/n
            rr = (1 + .07*sin(3*a+.4)) if shell else (1 + .2*sin(5*a)+.14*cos(3*a))
            p = org+scale*(r*rr*(cos(a)*u+sin(a)*v*(1 if shell else .7))+up*h)
            ring.append(m.point(p, rgb(col)))
        if last:
            m.join(last, ring)
        last = ring
    m.join(last, [m.point(org+up*scale*(.52 if shell else .11), rgb('754e48' if shell else 'ca8d42'))])


# The sky bounce in the toon ramp is quite blue. Warm the unlit planes
# more than the upper ledge so the shaded side still reads as sandstone.
WARM = ('ae9681', 'e9bf9b', 'f4cba6', 'e6c09a', 'd5b892')


def low_band(v, a, style):
    # A single quiet, uneven wash where the stone meets the grass.
    height = .31+.054*cos(3*a+style)+.027*sin(5*a+.4)
    return 1-.21*exp(-((v-height)/.093)**2)


# (meridian, distance along the side) around the small snow pillow.
# Spend the closer samples on the two rounded, unequal drooping ends.
SNOW_HEM = [
    (0, .57), (.458, .54), (.927, .618), (1.391, .59),
    (1.87, .57), (2.10, .614), (2.34, .598), (2.415, .509), (2.485, .49),
    (2.56, .506), (2.655, .617), (2.89, .628), (3.045, .57), (3.134, .415),
    (3.26, .35), (3.419, .344), (3.56, .392), (3.71, .554), (3.96, .589),
    (4.34, .534), (4.82, .585), (5.35, .617), (5.85, .541),
]


def shoulder(m, big, alt, cap, palette):
    """A soft, wind-worn ridge. The low end leans away from the higher plane.
    The profile parameter is arc distance along the side, then across the top.
    A broad cap can therefore droop right down the rock without folding over."""
    snow = cap == 'snow'
    n = (39 if cap else 35) if big else (23 if cap else 20)
    if snow:
        n = len(SNOW_HEM)
    rows = 10 if big else 7
    x0, y0, z0 = (-.049, -.09, -.02) if big else (-.026, -.033, -.01)
    w, d = (1.262, 1.15) if big else (.58, .535)
    if alt:
        w *= .938
        d *= 1.074
    if snow:
        y0 -= .024  # 20% more than the .12 m already buried by composeFor
    lift = (.113 if big else .054) if cap else 0
    h = (1.63 if big else .67) - y0 - lift
    until = rows - (4 if big else 3) if cap else rows
    rings = [[] for _ in range(rows+2+bool(cap))]
    rings[0].append(m.point([x0, y0-(.106 if snow else 0), z0], rgb(palette[0]), 1))
    top = SNOW if snow else MOSS if cap else palette
    rings[-1].append(m.point([x0, y0+h+lift, z0], rgb(top[-1]), 1))
    # Tangencies at the foot, flank, shoulder, bevel and broad crown.
    profile = [(0, .79, .086), (.10, .949, .176), (.22, .998, .348),
               (.36, .987, .577), (.46, .952, .734), (.54, .887, .845),
               (.62, .785, .923), (.72, .623, .968), (.845, .366, .99), (1, 0, 1)]
    def trace(t):
        for (a, r, v), (b, s, y) in zip(profile, profile[1:]):
            if t <= b:
                return mix(r, s, (t-a)/(b-a)), mix(v, y, (t-a)/(b-a))
    angles = []
    for i in range(n):
        a = tau*i/n
        if snow:
            a, hem = SNOW_HEM[i]
        elif cap:
            a -= .165*sin(a-(3.7 if alt else 5.71))
        angles.append(a)
        x, z = cos(a), sin(a)
        angle = a + (.71 if alt else -.16)
        # Ease an asymmetric rounded square into two big weathered faces.
        power = 2.54 if alt else 2.87
        k = (abs(cos(angle))**power + abs(sin(angle))**power)**(-1/power)
        k *= .936 + .042*cos(3*angle-.9) - .031*sin(2*angle+.3)
        worn = (.5+.5*cos(a-(3.56 if alt else -.68)))**2
        if cap == 'moss':
            phase = 3.61 if alt else 5.80
            hem = (.542 if big else .66) - .068*cos(a-phase)
            hem += .085*sin(6*a+.67*cos(2*a)+alt-.4)+.039*cos(3*a-.35)
            hem -= (.114 if big else .112)*exp(-92*(1-cos(a-phase))**1.53)
        elif not cap:
            hem = .871
        samples = [(j*hem/(until-1), 0, None) for j in range(until)]
        if cap:
            samples += [(hem, 0, 0), (hem+.009, .58, .29),
                        (hem+(1-hem)*.174, .93, .78), (hem+(1-hem)*(.49 if big else .557), 1, .96)]
            if big:
                samples.append((.789+.211*hem, 1, 1))
        for j, (t, puff, paint) in enumerate(samples):
            r, v = trace(t)
            # The drooping end loses height and rolls further inward.
            weight = r**1.77 if cap else r
            v -= weight*v**1.45*((.283 if cap else .259)*worn+.038*sin(2*angle)+.021)
            r *= 1 - (.172*worn+.018)*v**2
            side = min(1, max(0, (.692-t)*4.15))
            y = y0+h*v+lift*puff*(1-.57*side)
            if snow:
                y -= .024*(v-v**6) + .106*max(0, 1-v/.32)**2
            radius = r*k + lift/w*puff*side*.66
            px = x0+w*(x*radius + (.124 if alt else -.068)*v*r)
            pz = z0+d*(z*radius + (.049 if alt else .078)*v*r)
            c = wash(palette, v+.035*r*sin(angle))
            if palette == WARM:
                c *= low_band(v, a, alt)
                if not big or alt:
                    c *= np.array([.586, .666, .718])
            if paint is not None:
                c = wash(top, paint+.088*cos(3*a+alt)*paint)
            elif cap and j == until-1:
                c = mix(c, rgb('80715f' if palette == WARM else '82574c'), .47)
            gap = .857*px+.515*pz-.16*y-(.975 if big else .478)
            pinch = gap if gap > .07*w else max(0., gap+.07*w)**2/(.28*w)
            shade = '493d53' if palette == DUSK else '976d62'
            if palette == WARM and paint is None:
                shade = '8d7c68'
            c = mix(c, rgb(shade), .72*(1+gap/(.21*w)))
            rings[j+1].append(m.point([px-.857*pinch, y, pz-.515*pinch], c, 1))
    for j, ring in enumerate(rings[1:-1], 1):
        v = np.array([m.points[i][:3] for i in ring])
        fac = .159 if big else .105
        v = (1-2*fac)*v + fac*(np.roll(v, 1, 0)+np.roll(v, -1, 0))
        for i, q in zip(ring, v):
            m.points[i][:3] = q
    # Fair the long flanks with distance-weighted neighbours. At the two
    # paint loops the positions must still coincide for the back-face hull.
    strip = rings[:until+1]+rings[until+2:] if cap else rings
    for _ in range(2):
        pos = np.array([p[:3] for p in m.points])
        for j, row in enumerate(strip[1:-1], 1):
            low, high = strip[j-1], strip[j+1]
            for i, idx in enumerate(row):
                p, q, r = pos[low[i % len(low)]], pos[idx], pos[high[i % len(high)]]
                a, b = np.linalg.norm(p-q), np.linalg.norm(r-q)
                blend = .195 if cap and j in (until, until+1) else .31
                m.points[idx][:3] = mix(q, (b*p+a*r)/(a+b), blend)
    if cap:
        for i, idx in enumerate(rings[until]):
            m.points[rings[until+1][i]][:3] = m.points[idx][:3]

    # A short, tapering shelf cut into one exposed plane. Keep the two
    # returns joined to the flank and darken just the recess.
    level = (4 if big else 3) if cap else (5 if big else 4)
    line = rings[level]
    mid = round((2.22 if palette == DUSK else 5.06 if alt else 4.99)*n/tau)
    if snow:
        mid = 20  # Behind the drips, on the more widely spaced part of the hem.
    half = 3 if big else 2
    above = line.copy()
    lower, inside, upper = [], [], []
    for k in range(-half, half+1):
        i = (mid+k) % n
        idx = line[i]
        if abs(k) == half:
            lower.append(idx)
            inside.append(idx)
            upper.append(idx)
            continue
        p = np.array(m.points[idx][:3])
        c = np.array(m.points[idx][6:9])
        weight = (1-(k/half)**2)*w
        p[1] += weight*(.019*k-.012)
        m.points[idx][:3] = p
        lower.append(idx)
        recess = p + weight*np.array([-.012*cos(angles[i]), .015, -.012*sin(angles[i])])
        inside.append(m.point(recess, c*.52, 1))
        above[i] = m.point(p+[0, weight*.031, 0], c*.94, 1)
        upper.append(above[i])
    for bot, top in [(lower, inside), (inside, upper)]:
        for i in range(2*half):
            if bot[i] != top[i]:
                m.tris.append([bot[i], top[i], bot[i+1]])
            if bot[i+1] != top[i+1]:
                m.tris.append([bot[i+1], top[i], top[i+1]])
    for j, (lower, upper) in enumerate(zip(rings, rings[1:])):
        if not cap or j != until:
            m.join(above if j == level else lower, upper)


def stones(big):
    for suf in ('', '_b', '_snow', '_shore', '_dusk', '_dusk_b'):
        m = Part(('boulder' if big else 'rock')+suf, 1000 if big else 420)
        alt = int(suf.endswith('_b'))
        palette = DUSK if 'dusk' in suf else STONE
        cap = {'': 'moss', '_b': 'moss', '_snow': 'snow'}.get(suf)
        beach = suf == '_shore'
        rounded = beach or (big and cap == 'snow')
        if not rounded:
            palette = WARM if cap == 'moss' else palette
            shoulder(m, big, alt, cap, palette)
        elif big:
            loaf(m, (-.049, -.09, -.02), (1.262, 1.72, 1.15),
                 24 if beach else 27, 9 if beach else 10, palette, 0, 1, cap, .975)
        else:
            loaf(m, (-.026, -.033, -.01), (.58, .703, .535), 15, 6,
                 palette, 0, 1, contact=.478)

        # A smaller neighbour leans against the same sloping contact plane.
        if big:
            n = 14 if beach else 15 if rounded else 16
            loaf(m, (1.047, -.085, .61), (.553, .891-alt*.115, .541+alt*.046),
                 n, 5 if cap == 'snow' else 6, palette, 2+alt, 1, contact=-.975, tone=.935)
        else:
            loaf(m, (.554, -.058 if cap == 'snow' else -.034, .292), (.234, .37-alt*.04, .238),
                 10 if beach else 11, 3, palette, 2+alt, 1, contact=-.478, tone=.92)
        if beach:
            for x, y, r in [(-.4, .56, .122), (-.113, .384, .09), (-.668, .372, .084)]:
                s = 1 if big else .46
                patch(m, np.array([x, y, 1.1])*s, s*r, True)
        elif suf == '_dusk':
            patch(m, np.array([-.33, 1.28, .99])*(1 if big else .45), .232 if big else .124)
            if big:
                patch(m, [-.67, 1.19, .98], .092)
        m.finish()


def small_stones():
    m = Part('pebble', 100)
    for x, z, w, h, d, style, tone, n in [
            (0, 0, .124, .111, .088, 1, 1., 10),
            (.152, .045, .068, .09, .066, 2, .78, 8),
            (-.073, .092, .059, .077, .052, 0, 1.22, 7)]:
        loaf(m, (x, -h/4, z), (w, h, d), n, 2, STONE, style, tone=tone)
    m.finish()
    for i, (w, h, d) in enumerate([(.246, .189, .163), (.183, .153, .142), (.219, .182, .143)]):
        m = Part('kerb_'+'abc'[i], 140)
        loaf(m, (0, -h/3, 0), (w, h, d), 14, 5, KERB, i, 1, 'moss' if i == 2 else None)
        m.finish()


def log(m, i):
    # A bowed trunk with a ragged moss saddle. Only the occasional cut
    # gets a pair of growth rings, inside the bevel of the bark.
    cut = i == 2
    n = 10 if cut else 12
    sign = -1 if i == 1 else 1
    previous = [m.point((-.338, .164, 0), rgb('58443b'))]
    moss = {}
    rails = [(-.334, .87), (-.292, 1), (-.164, 1.04), (-.045, 1.02),
             (.085, .97), (.223, 1), (.306, .93), (.33, .782)]
    if cut:
        rails = rails[:4] + [(.185, .98), (.306, .94), (.319, .81),
                             (.32, .657), (.322, .47), (.323, .29)]
    for j, (x, r) in enumerate(rails):
        ring = []
        for k in range(n):
            a = tau*k/n
            edge = min(k, n-k) == 3
            if edge:
                a += (.235 if n == 12 else -.06)*(-1 if k > 3 else 1)
                a += .294*cos(1.77*j+i+k)+.115*sin(i+j)
            q = cos(a)
            radius = r*((.24, .217, .231)[i]+.012*cos(3*a+i)+.009*sin(2*a+i))
            y = .16+radius*q+x*.067*sign+.024*sin(9*x+i)
            z = -.96*radius*sin(a)+.039*cos(7*x+i)
            wood = wash(('584039', '6d5241', '80624e'), .37+.23*q+.24*sin(4*a+j*.25))
            under = j < (6 if cut else 7) and min(k, n-k) <= 3
            if cut and j >= 6:
                wood = rgb(('c19e7e', '9f7c62', 'c9a27a', 'a17e62')[j-6])
            elif under and not edge:
                y += .037+.017*sin(3*a+j*1.43+i)
            at = (x, y, z)
            ring.append(m.point(at, wood))
            if under:
                t = .025 if edge else .29+.37*q+.24*cos(j+a+i)
                moss[ring[-1]] = m.point(at, wash(('405931', '607e3c', '8da548'), t))
        m.join(previous, ring)
        previous = ring
    m.join(previous, [m.point((.333, .168, -.008), rgb('c9a27a' if cut else '604a3d'))])
    for j, tri in enumerate(m.tris):
        if all(v in moss for v in tri):
            m.tris[j] = [moss[v] for v in tri]
    used = sorted(set(v for tri in m.tris for v in tri))
    remap = {v: i for i, v in enumerate(used)}
    m.points = [m.points[v] for v in used]
    m.tris = [[remap[v] for v in tri] for tri in m.tris]


def ice(m, x, z, size, tilt):
    last = None
    for h, r, color in [(0, 1., '659ab9'), (.78, .81, 'afe2ee'), (1, .39, 'eefbff')]:
        ring = []
        for i in range(5):
            a = tau*i/5
            p = (x+size*(tilt*h+.39*r*cos(a)), .22+h*size, z+size*.4*r*sin(a))
            ring.append(m.point(p, rgb(color)))
        if last:
            m.join(last, ring)
        last = ring
    m.join(last, [m.point((x+tilt*size, .22+size*1.03, z), rgb('fcfaff'))])


def scallop(m):
    # Hinge at the sand. Crown lobes and long flutes in peach and pearl.
    last = [m.point((-.05, .012, -.154), rgb('ae6456'))]
    for j in range(1, 4):
        ring = []
        for i in range(13):
            a = (i-6)*.17
            t = j/3
            r = t*(.251-.02*(i % 2))
            x = -.05+r*sin(a+.11)
            y = .012+r*cos(a)
            z = -.168-.017*t-.046*sin(t*2.8)*cos(a)-.017*(1-i%2)
            ring.append(m.point((x, y, z), wash(('bc7159', 'efaa89', 'ffe1b3'), t-.28*(i%2))))
        # Open fan faces the centre of the arena (-Z).
        for k in range(12):
            m.tris.append([last[k % len(last)], ring[k], ring[k+1]])
            if j > 1:
                m.tris.append([last[k], ring[k+1], last[k+1]])
        last = ring


def rings():
    for region in ('woods', 'peaks', 'shores'):
        for i in range(3):
            m = Part('ring_'+region+'_'+'abc'[i], 200)
            if region == 'woods':
                log(m, i)
            elif region == 'peaks':
                loaf(m, (0, -.06, 0), (.36, .498, .273), 12 if i == 2 else 16, 6, LILAC, i, cap='snow')
                if i == 2:
                    ice(m, .115, -.139, .244, .21)
                    ice(m, -.015, -.152, .181, -.29)
            else:
                loaf(m, (-.091, -.055, .038), (.269, .46-.042*i, .234), 12, 4, SAND, i)
                loaf(m, (.221, -.047, -.035), (.15, .295+.043*i, .202), 7, 3, SAND, 3-i, tone=.85)
                if i == 1:
                    loaf(m, (-.197, -.042, -.173), (.148, .202, .106), 10, 3, SAND, i, tone=.94)
                if i == 2:
                    scallop(m)
            m.finish()


if __name__ == '__main__':
    stones(True)
    stones(False)
    small_stones()
    rings()
    src = WORK/'lofts.json'
    src.write_text(json.dumps(kit))
    subprocess.run(['node', HERE/'pack.mjs', src, WORK/'lofts.glb'], cwd=HERE.parents[2], check=True)
