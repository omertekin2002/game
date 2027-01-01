#!/usr/bin/env python3
"""The interface pictures, rebuilt from the original files and the drawn svg/*.svg.

  python3 build.py ORIG DRAWN OUT [name ...]
ORIG: a copy of assets/ as it was before (README.md); DRAWN: the folder draw.mjs filled;
OUT: the assets folder to write to. Names: icons sword items leaf rollo cards mushroom (default: all)
"""
import io, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

ORIG, DRAWN, OUT, *ONLY = sys.argv[1:]
L3 = Image.LANCZOS
CREAM = None


def path(*p):
    f = os.path.join(OUT, *p); os.makedirs(os.path.dirname(f), exist_ok=True); return f


def drawn(n): return Image.open(f'{DRAWN}/{n}.png').convert('RGBA')
def orig(p, mode='RGB'): return Image.open(f'{ORIG}/{p}').convert(mode)
def arr(im): return np.asarray(im, np.float32)
def img(a, mode=None): return Image.fromarray(np.clip(np.rint(a), 0, 255).astype(np.uint8), mode)
def blur(a, r): return arr(img(a * 255).filter(ImageFilter.GaussianBlur(r))) / 255 if a.ndim == 2 else a


def premul_resize(im, size):
    a = arr(im.convert('RGBA')).copy(); a[..., :3] *= a[..., 3:] / 255
    b = np.stack([arr(Image.fromarray(a[..., i], 'F').resize(size, L3)) for i in range(4)], -1); al = np.clip(b[..., 3:], 0, 255)
    b[..., :3] = np.where(al > 0.5, b[..., :3] * 255 / np.maximum(al, 0.5), 0); b[..., 3:] = al
    return img(b, 'RGBA')


def noise(n, cell, seed, octaves=3):
    """smooth noise, -1..1"""
    r = np.random.default_rng(seed); o = np.zeros((n, n), np.float32); w = 0
    for k in range(octaves):
        m = max(2, int(n / cell * 2 ** k)); g = Image.fromarray((r.random((m, m)) * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC); o += (arr(g) / 127.5 - 1) * 0.5 ** k; w += 0.5 ** k
    return o / w


def icons():
    for k in ('act_tool', 'act_journal'): premul_resize(drawn(k), (128, 128)).save(path('ui', k + '.webp'), 'WEBP', quality=86, alpha_quality=90, method=6)


def sword():
    premul_resize(drawn('sword_shiny'), (95, 144)).save(path('sprites', 'sword_shiny.png'), optimize=True)
    premul_resize(drawn('sword_steel'), (95, 144)).save(path('ui', 'sword_steel.webp'), 'WEBP', quality=86, alpha_quality=90, method=6)   # the first sword, in the hand until the shop's


def items():
    from vp8_cell import replace
    cell = Image.new('RGBA', (128, 128)); cell.paste(premul_resize(drawn('sword_cell'), (79, 120)), (24, 4))
    open(path('ui', 'icons_items.webp'), 'wb').write(replace(open(f'{ORIG}/ui/icons_items.webp', 'rb').read(), (384, 256, 128), cell))


def leaf():
    """Wenna: her gold leaf with the Spiral on its blade, on a pale halo"""
    n = 256; N = n * 4; y, x = np.mgrid[0:N, 0:N]; r = np.hypot(x - N / 2 + .5, y - N / 2 + .5) / (N / 2); t = np.clip((0.97 - r) / (0.97 - 0.42), 0, 1); halo = t * t * (3 - 2 * t)
    o = np.zeros((N, N, 4), np.float32); o[..., :3] = (255, 241, 196); o[..., 3] = halo * 255; out = img(o, 'RGBA'); out.alpha_composite(drawn('wenna_leaf'))
    premul_resize(out, (n, n)).save(path('ui', 'portrait_wenna.webp'), 'WEBP', quality=86, alpha_quality=85, method=6)


def rollo():
    """the opaque white square cut to a soft chalk-edged circle fitted to its golden disc (the paint is solid to 235 px from the
    middle and gone at 251); the page's white is taken out of the rim, whose colour comes from just inside it"""
    a = arr(orig('ui/portraits/portrait_rollo.webp')); n = a.shape[0]; cx, cy, solid, rad = 254.5, 256, 234, 245
    y, x = np.mgrid[0:n, 0:n]; r = np.hypot(x - cx, y - cy)
    # the ground's colour round the rim: what is pale just inside it, evened out over some 10 degrees (never his feet or his plates)
    t = np.radians(np.arange(720) / 2); ring = a[np.rint(cy + np.sin(t) * solid).astype(int), np.rint(cx + np.cos(t) * solid).astype(int)]; w = (ring.min(-1) > 165).astype(float)
    g = np.exp(-(np.minimum(np.arange(720), 720 - np.arange(720)) / 20.0) ** 2); even = lambda v: np.fft.ifft(np.fft.fft(v) * np.fft.fft(g)).real
    ring = np.stack([even(ring[:, i] * w) / even(w) for i in range(3)], -1); ground = ring[np.rint(np.degrees(np.arctan2(y - cy, x - cx)) * 2).astype(int) % 720]
    rim = (np.clip((r - solid + 6) / 6, 0, 1) * np.clip((a.min(-1) - ground.min(-1)) / 12 + 1, 0, 1))[..., None]; a = a + (ground - a) * rim
    d = rad - r + noise(n, 150, 5, 2) * 2.2 + noise(n, 7, 6, 2) * 3.0; al = np.clip(d / 7 + 0.5, 0, 1); al = al * al * (3 - 2 * al)
    Image.fromarray(np.dstack([np.clip(a, 0, 255), al * 255]).astype(np.uint8), 'RGBA').save(path('ui', 'portraits', 'portrait_rollo.webp'), 'WEBP', quality=82, alpha_quality=70, method=6)


def cream():
    a = arr(orig('ui/cards/card_slime.webp')); m = np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3), a[:, :8].reshape(-1, 3), a[:, -8:].reshape(-1, 3)]); return np.median(m, 0)


def margin(a, low, close):
    """the near-white area joined to the border: 1 there, 0 in the painting. low: how white; close: gaps narrower than this stop it"""
    n = a.shape[0]; w = img((a.min(-1) >= low) * 255.0, 'L'); core = w.filter(ImageFilter.MinFilter(close)); p = Image.new('L', (n + 2, n + 2), 255); p.paste(core, (1, 1)); ImageDraw.floodfill(p, (0, 0), 128)
    f = p.crop((1, 1, n + 1, n + 1)).point(lambda v: 255 if v == 128 else 0).filter(ImageFilter.MaxFilter(close)); return np.minimum(arr(f), arr(w)) / 255


# name -> folder, how white the margin is, the gap that closes it, how far the tint feathers in
CARDS = {'card_crab': ('ui/cards', 246, 9, 5), 'card_snowpuff': ('ui/cards', 250, 9, 5), 'card_boss_rollo': ('ui/cards', 240, 5, 6),
         'card_sizzle_beetle': ('realms/duskwick/ui', 240, 7, 6), 'card_coco_clonk': ('realms/duskwick/ui', 244, 7, 5)}


def cards():
    c = cream(); print('cream', c)
    for k, (d, low, close, soft) in CARDS.items():
        a = arr(orig(f'{d}/{k}.webp')); m = margin(a, low, close); m = np.maximum(m, np.clip(blur(m, soft) * 1.6, 0, 1))[..., None]; white = (a[:4, :4].reshape(-1, 3)).mean(0)
        o = a * (1 + (c / np.maximum(white, 250) - 1) * m); img(o, 'RGB').save(path(d, k + '.webp'), 'WEBP', quality=QUAL.get(k, 86), method=6)
        if os.environ.get('MASKS'): img(np.repeat(m, 3, -1) * 255 * 0.6 + a * 0.4, 'RGB').save(f"{os.environ['MASKS']}/{k}.png")


QUAL = {}


def mushroom():
    """a full-bleed painting given its sisters' chalk edge: a rounded square over about 90 % of the frame, its sides a little wavy. In the
    last few pixels the paint turns to pale chalk of its own hue, whatever was dark there, and its grain fades into the cream"""
    a = arr(orig('ui/cards/card_mushroom.webp')); n = a.shape[0]; c = cream(); y, x = np.mgrid[0:n, 0:n]; u, v = (x - n / 2 + .5) / (n / 2), (y - n / 2 + .5) / (n / 2)
    r = (np.abs(u) ** 5 + np.abs(v) ** 5) ** (1 / 5); d = (0.925 + noise(n, 150, 11, 2) * 0.016 + noise(n, 40, 12, 1) * 0.004 - r) * n / 2
    soft = arr(img(a, 'RGB').filter(ImageFilter.GaussianBlur(5))); g = (soft @ np.float32([0.3, 0.59, 0.11]))[..., None]
    chalk = soft + (c - soft) * np.clip((230 - g) / 165, 0.25, 0.74)   # as pale as chalk: the darker it was, the more
    grain = noise(n, 3.5, 13, 2)
    k = np.clip(1 - (d + grain * 1.5) / 14, 0, 1)[..., None]; o = a + (chalk - a) * np.maximum(k * k * (3 - 2 * k) * 0.85, np.clip(1 - d / 44, 0, 1)[..., None] * np.clip((120 - g) / 80, 0, 1) * 0.55)   # and its dark corners lift sooner
    t = np.clip(d / 2.8 + 0.5 + grain * 0.3, 0, 1); t = t * t * (3 - 2 * t)
    img(c + (o - c) * t[..., None], 'RGB').save(path('ui', 'cards', 'card_mushroom.webp'), 'WEBP', quality=86, method=6)


if __name__ == '__main__':
    for f in (icons, sword, items, leaf, rollo, cards, mushroom):
        if not ONLY or f.__name__ in ONLY: f(); print(f.__name__)
