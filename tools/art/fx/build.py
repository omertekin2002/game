#!/usr/bin/env python3
"""The painted effects sprites, drawn from formulas: two cells of the particle atlas and the last three frames of the drip.

  python3 -I tools/art/fx/build.py            (from the repository root; NumPy and Pillow with WebP)

Writes assets/textures/fx_atlas.webp, fx_atlas_lo.webp and assets/realms/under_roots/fx_drip.webp in place, lossless, so that
every cell and frame it does not draw keeps its pixels to the last bit however often it runs. The JSON files stay as they are.
"""
import json
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
SS = 4  # samples a side for each pixel
WET = (0.74, 0.69, 0.53)  # the last ring of the drip
PUFF_SHADE = (0.78, 0.68, 0.63)  # the game tones it to about #d9c6bd under a white tint


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def grid(n, m=None):
    """x to the right, y down, in pixels of the finished cell"""
    m = m or n
    y, x = np.mgrid[0:m * SS, 0:n * SS]
    return (x + 0.5) / SS, (y + 0.5) / SS


def shrink(rgb, a):
    """premultiplied box filter down to the cell; colour runs on under the clear pixels (no dark rim from filtering)"""
    h, w = a.shape[0] // SS, a.shape[1] // SS
    box = lambda v: v.reshape(h, SS, w, SS, -1).mean((1, 3))
    aa = box(a)[..., 0]
    col = box(rgb * a[..., None]) / np.maximum(aa, 1e-6)[..., None]
    plain = box(rgb)
    col = np.where(aa[..., None] > 1e-4, col, plain)
    out = np.concatenate([col, aa[..., None]], -1)
    return np.clip(np.round(out * 255), 0, 255).astype(np.uint8)


# ---- the hit puff: a flat storybook cloud of overlapping lobes, each near white with a warm step round its lower right
def soft_puff():
    x, y = grid(256)
    # the back ones first; the last is the big one in front
    lobes = [(174, 92, 51), (112, 76, 58), (62, 132, 48), (186, 164, 53), (96, 184, 47), (134, 138, 63)]
    d, light = np.full_like(x, 1e9), np.ones_like(x)
    for cx, cy, r in lobes:
        q = np.hypot(x - cx, y - cy) - r
        # the light tone of a lobe is the same disc moved to the upper left: the step is a crescent that ends at the notches
        l = 1 - step(-2.5, 2.5, np.hypot(x - (cx - 0.3 * r), y - (cy - 0.34 * r)) - r * 1.02)
        light = light + (l - light) * (1 - step(-2, 0.5, q))
        d = np.minimum(d, q)
    alpha = 1 - step(-5, 1.5, d)
    hi, lo = np.array([1.0, 0.988, 0.962]), np.array(PUFF_SHADE)
    return shrink(lo + (hi - lo) * light[..., None], alpha)


# ---- the star: round corners, a bright rim and a thin middle, so that stars drawn over each other still show their edges
def rounded_star(x, y, R, r, soft):
    """a five-pointed star through radii R and r, blurred by soft px: its 0.5 line has round points and round notches"""
    n, k = 5, 256 * SS
    pts = [(128 + q * math.sin(i * math.pi / n), 137 - q * math.cos(i * math.pi / n)) for i in range(2 * n) for q in [r if i % 2 else R]]
    im = Image.new("L", (k, k), 0)
    ImageDraw.Draw(im).polygon([(a * SS, b * SS) for a, b in pts], fill=255)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(soft * SS)), float) / 255


def star_5():
    """the middle is white and a little clear, the rim solid and grey: js/fx.js turns grey into the tint's own deep colour"""
    x, y = grid(256)
    outer, inner = rounded_star(x, y, 129, 76, 14), rounded_star(x, y, 88, 49, 12)
    edge, mid = step(0.36, 0.62, outer), step(0.3, 0.7, inner)
    return shrink(np.ones(x.shape + (3,)) * mid[..., None], edge * (1 - 0.15 * mid))


# ---- the drip's splash (frames 6 to 8 of 64 px): solid shapes standing on the frame's bottom edge
FLOOR = 62.0  # the ellipses' lowest point: a little over the edge, so that the curve is whole


def ellipse_line(x, y, w, h, line):
    """an unbroken ellipse w wide and h high; its line is a little thinner at the far side"""
    a, b, cy = w / 2, h / 2, FLOOR - h / 2
    return (np.hypot((x - 32) / a, (y - cy) / b) <= 1) & (np.hypot((x - 32) / (a - line * 1.2), (y - cy + 0.15) / (b - line)) >= 1)


def drops(x, y, at):
    """droplets flung up off the ring → (inside, light 0 to 1, how far down the droplet 0 to 1): cx, cy, r, and how far the
    tail reaches down and to the side"""
    m, lit, fall = np.zeros(x.shape, bool), np.zeros(x.shape), np.zeros(x.shape)
    for cx, cy, r, down, side in at:
        q = np.hypot(x - cx, y - cy) / r
        t = np.clip((y - cy) / down, 0, 1)
        neck = (y >= cy) & (y <= cy + down) & (np.abs(x - cx - side * t * t) <= r * (1 - t) ** 0.8 * (1 - 0.25 * t))
        here = (q <= 1) | neck
        l = 1 - step(0.15, 0.6, np.hypot(x - (cx - r * 0.34), y - (cy - r * 0.3)) / r)
        lit = np.where(here, l, lit)
        fall = np.where(here, np.clip((y - cy) / r * 0.5 + 0.5, 0, 1), fall)
        m |= here
    return m, lit, fall


def splash(k):
    x, y = grid(64)
    gold, wet, blue = np.array([1.0, 0.82, 0.45]), np.array(WET), np.array([0.66, 0.70, 0.88])  # (gold: #ffd98a once the card glows)
    if k == 0:
        ring, col = ellipse_line(x, y, 27, 9.6, 3.0), gold
        m, lit, fall = drops(x, y, [(18.6, 50.6, 3.0, 7.4, 3.0), (32, 46.8, 3.9, 8.6, 0), (45.4, 50.6, 3.0, 7.4, -3.0)])
    elif k == 1:
        ring, col = ellipse_line(x, y, 38, 12.4, 3.0), gold
        m, lit, fall = drops(x, y, [(13.8, 48.2, 2.5, 4.6, 1.4), (50.2, 47.2, 2.5, 4.6, -1.4)])
    else:
        ring, col = ellipse_line(x, y, 45, 13, 2.7), wet
        m, lit, fall = drops(x, y, [])
    # the droplets are the falling drop's: lilac over gold, with its white light
    drop = blue + (gold - blue) * step(0.1, 0.8, fall)[..., None]
    drop = drop + (1 - drop) * (0.9 * lit[..., None])
    rgb = np.where(m[..., None], drop, col * np.ones(x.shape + (1,)))
    return shrink(rgb, (ring | m).astype(float))


def put(path, cells):
    im = np.array(Image.open(path).convert("RGBA"))
    for (px, py), cell in cells:
        im[py:py + cell.shape[0], px:px + cell.shape[1]] = cell
    Image.fromarray(im, "RGBA").save(path, "WEBP", lossless=True, quality=100, method=6, exact=True)
    print(os.path.relpath(path, ROOT), im.shape[1], "x", im.shape[0], os.path.getsize(path), "bytes")


def half(cell):
    c = cell.astype(float) / 255
    a = c[..., 3:]
    box = lambda v: v.reshape(c.shape[0] // 2, 2, c.shape[1] // 2, 2, -1).mean((1, 3))
    al = box(a)
    rgb = np.where(al > 1e-4, box(c[..., :3] * a) / np.maximum(al, 1e-6), box(c[..., :3]))
    return np.clip(np.round(np.concatenate([rgb, al], -1) * 255), 0, 255).astype(np.uint8)


def main():
    art = {"soft_puff": soft_puff(), "star_5": star_5()}
    tex = os.path.join(ROOT, "assets", "textures")
    for name, f in (("fx_atlas", lambda c: c), ("fx_atlas_lo", half)):
        cells = json.load(open(os.path.join(tex, name + ".json")))["cells"]
        put(os.path.join(tex, name + ".webp"), [((cells[k]["x"], cells[k]["y"]), f(v)) for k, v in art.items()])
    put(os.path.join(ROOT, "assets", "realms", "under_roots", "fx_drip.webp"), [((64 * (5 + k), 0), splash(k)) for k in range(3)])


if __name__ == "__main__":
    main()
