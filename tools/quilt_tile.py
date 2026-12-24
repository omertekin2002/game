#!/usr/bin/env python3
"""Re-lay a painted texture swatch as a seamless tile with no motif that repeats inside it.

Usage:
  python3 -I tools/quilt_tile.py IN.png OUT.png [--size 1024] [--grid 4] [--overlap 0.4] [--rows]
                                 [--even 0.7] [--seed 1]

For a painting tools/make_seamless.py cannot help: one whose picture repeats inside itself (its blend of the image with its
own half-rolled copy then adds each thing to itself, a row of glaring copies), or one whose big shapes come out as ghosts.
Patches of the painting are laid on a grid x grid wrap-around board, each lapping over its neighbours by `overlap` of a
patch, and each lap is cut along the line where the two agree best (image quilting: Efros and Freeman 2001), so every leaf
stays whole and nothing is blended. A patch is never the plain continuation of its neighbour, which would only lay the
painting's own repeat again.
  --rows     strata that come twice down the painting (a cliff): two rows of patches, each keeping its height among the strata;
             only its place along them is free
  --even K   how much of the broad light and dark blotches is taken out (0 none, 1 all): what the eye finds first when a tile
             repeats over a wide stretch of ground
"""
import argparse

import numpy as np
from PIL import Image

FEATHER = 1.4   # px: how soft a cut is


def blur(a, sigma):
    """gaussian blur that wraps round both edges (through the FFT)"""
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.fftfreq(a.shape[1])[None, :]
    k = np.exp(-2 * (np.pi * sigma) ** 2 * (fx ** 2 + fy ** 2))
    return np.stack([np.fft.ifft2(np.fft.fft2(a[..., c]) * k).real for c in range(a.shape[2])], axis=2)


def cut(err):
    """err: a lap's cost, h x w → for each row the column the cheapest top-to-bottom path crosses, and its mean cost"""
    h, w = err.shape
    c = err.copy()
    for y in range(1, h):
        p = np.pad(c[y - 1], 1, constant_values=np.inf)
        c[y] += np.minimum(np.minimum(p[:-2], p[1:-1]), p[2:])
    x = int(np.argmin(c[-1]))
    path = np.zeros(h, int)
    cost = c[-1, x] / h
    for y in range(h - 1, -1, -1):
        path[y] = x
        if y:
            a = max(0, x - 1)
            x = a + int(np.argmin(c[y - 1, a:x + 2]))
    return path, cost


def after(err):
    """1 on the new patch's side of the best cut (its right), else 0"""
    path, cost = cut(err)
    return (np.arange(err.shape[1])[None, :] >= path[:, None]).astype(np.float32), cost


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("inp")
    ap.add_argument("out")
    ap.add_argument("--size", type=int, default=1024)
    ap.add_argument("--grid", type=int, default=4)
    ap.add_argument("--overlap", type=float, default=0.4)
    ap.add_argument("--rows", action="store_true")
    ap.add_argument("--even", type=float, default=0.7)
    ap.add_argument("--seed", type=int, default=1)
    args = ap.parse_args()

    N, rng = args.size, np.random.default_rng(args.seed)
    if N % args.grid:
        raise SystemExit("quilt_tile: --size must be a multiple of --grid")
    im = Image.open(args.inp).convert("RGB")
    s = min(im.size)
    src = np.asarray(im.crop((0, 0, s, s)).resize((N, N), Image.LANCZOS)).astype(np.float32)
    gx, gy = args.grid, 2 if args.rows else args.grid
    sx, sy = N // gx, N // gy
    lx, ly = round(sx * args.overlap), round(sy * args.overlap)
    pw, ph = sx + lx, sy + ly
    # where the painting repeats inside itself: the shifts at which it (nearly) agrees with itself
    f = np.fft.fft2(src.mean(2) - src.mean())
    ac = np.fft.ifft2(f * f.conj()).real
    ac /= ac[0, 0]
    down = N // 4 + int(np.argmax(ac[N // 4:3 * N // 4, 0]))   # --rows: how far down the strata come again
    if args.rows:                                              # ... and what is alike only because the strata are is no repeat
        ac -= ac.mean(axis=1, keepdims=True)
        ac /= ac[0, 0]
    out = np.zeros((N, N, 3), np.float32)
    done = np.zeros((N, N), bool)
    used, near = [], np.arange(-24, 25, 4)
    for j in range(gy):
        for i in range(gx):
            ys, xs = (np.arange(ph) + j * sy) % N, (np.arange(pw) + i * sx) % N
            at = np.ix_(ys, xs)
            have, seen = out[at], done[at]
            best = None
            for _ in range(220):
                oy, ox = int(rng.integers(N - ph)), int(rng.integers(N - pw))
                if args.rows:
                    oy = min(N - ph, max(0, j * sy - round(j * sy / down) * down + int(rng.integers(-6, 7))))
                # not what a patch already laid would go on with (its own place, or a repeat of it)
                bad = 0.0
                for uy, ux, ui, uj in used:
                    dy, dx = oy - uy - (j - uj) * sy, ox - ux - (i - ui) * sx
                    bad = max(bad, ac[np.ix_((near + dy) % N, (near + dx) % N)].max())
                if bad > 0.35:
                    continue
                p = src[oy:oy + ph, ox:ox + pw]
                e = ((p - have) ** 2).sum(2) * seen
                w = np.ones((ph, pw), np.float32)
                cost = 0.0
                if seen[ph // 2, :lx].all():
                    a, c = after(e[:, :lx])
                    w[:, :lx] *= a
                    cost += c
                if seen[ph // 2, -lx:].all():
                    a, c = after(e[:, ::-1][:, :lx])
                    w[:, -lx:] *= a[:, ::-1]
                    cost += c
                if seen[:ly, pw // 2].all():
                    a, c = after(e[:ly].T)
                    w[:ly] *= a.T
                    cost += c
                if seen[-ly:, pw // 2].all():
                    a, c = after(e[::-1][:ly].T)
                    w[-ly:] *= a.T[::-1]
                    cost += c
                if best is None or cost < best[0]:
                    best = (cost, oy, ox, w)
            if best is None:
                raise SystemExit("quilt_tile: every patch only goes on with its neighbour: another --grid or --seed")
            _, oy, ox, w = best
            used.append((oy, ox, i, j))
            w = np.where(seen, w, 1.0)
            soft = blur(np.pad(w, 8, mode="edge")[..., None], FEATHER)[8:-8, 8:-8, 0]
            soft = np.where(seen, np.clip(soft, 0, 1), 1.0)[..., None]
            out[at] = have * (1 - soft) + src[oy:oy + ph, ox:ox + pw] * soft
            done[at] = True
    if args.even > 0:
        low = blur(out, N / 14)
        out = out - args.even * (low - low.mean(axis=(0, 1), keepdims=True))
    Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8)).save(args.out, optimize=True)
    print(args.out)


if __name__ == "__main__":
    main()
