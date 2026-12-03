#!/usr/bin/env python3
"""Pack named images into an equal-cell atlas (docs/roadmap/bible/art-audio.md#pack-atlas).

Usage:
  python3 -I tools/pack_atlas.py OUT.webp OUT.json CELL_W CELL_H COLS name=path ... [--append OLD.json]

Lays the images row by row into CELL_W x CELL_H cells, COLS cells per row, each centred in its cell (never scaled
up; one larger than its cell is shrunk to fit with Lanczos), writes OUT.webp (quality 85) and OUT.json in the
shipped atlas format: { "cells": { name: {x, y, w, h} }, "size": [W, H] } (see assets/textures/ui_icons.json).

--append OLD.json keeps every cell of OLD.json where it is (its pixels come from the image beside it, OLD.webp) and
adds the new names after the last of them; a name OLD.json already has is repainted in its own cell. So an atlas
grows without moving a cell other code reads.
"""
import json
import math
import os
import sys

from PIL import Image


def fail(msg):
    print("pack_atlas: " + msg, file=sys.stderr)
    sys.exit(2)


def parse(argv):
    args, old = [], None
    i = 0
    while i < len(argv):
        if argv[i] == "--append":
            if i + 1 >= len(argv):
                fail("--append needs OLD.json")
            old = argv[i + 1]
            i += 2
            continue
        args.append(argv[i])
        i += 1
    if len(args) < 6:
        print(__doc__)
        sys.exit(1)
    out_img, out_json = args[0], args[1]
    try:
        cw, ch, cols = int(args[2]), int(args[3]), int(args[4])
    except ValueError:
        fail("CELL_W, CELL_H and COLS must be integers")
    if cw < 1 or ch < 1 or cols < 1:
        fail("CELL_W, CELL_H and COLS must be at least 1")
    items = []
    for spec in args[5:]:
        if "=" not in spec:
            fail("bad mapping %r (want name=path)" % spec)
        name, path = spec.split("=", 1)
        if not name or not path:
            fail("bad mapping %r (want name=path)" % spec)
        if any(n == name for n, _ in items):
            fail("duplicate name %r" % name)
        items.append((name, path))
    return out_img, out_json, cw, ch, cols, items, old


def main(argv):
    out_img, out_json, cw, ch, cols, items, old = parse(argv)
    cells, slots, base = {}, {}, None
    if old:
        with open(old) as f:
            prev = json.load(f)
        src = os.path.splitext(old)[0] + ".webp"
        if not os.path.exists(src):
            fail("--append: no image beside %s (want %s)" % (old, src))
        base = Image.open(src).convert("RGBA")
        for name, c in prev["cells"].items():
            if c["x"] % cw or c["y"] % ch or c["w"] != cw or c["h"] != ch:
                fail("--append: cell %r is not on the %dx%d grid" % (name, cw, ch))
            slot = (c["y"] // ch) * cols + c["x"] // cw
            if c["x"] // cw >= cols:
                fail("--append: cell %r lies past column %d" % (name, cols))
            cells[name] = dict(c)
            slots[name] = slot
    nxt = max(slots.values()) + 1 if slots else 0
    for name, _ in items:
        if name not in slots:
            slots[name] = nxt
            nxt += 1
    rows = max(1, math.ceil(nxt / cols))
    W, H = cols * cw, rows * ch
    sheet = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    if base is not None:
        sheet.alpha_composite(base.crop((0, 0, min(W, base.width), min(H, base.height))), (0, 0))
    for name, path in items:
        im = Image.open(path).convert("RGBA")
        if im.width > cw or im.height > ch:
            k = min(cw / im.width, ch / im.height)
            im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        s = slots[name]
        x, y = (s % cols) * cw, (s // cols) * ch
        sheet.paste((0, 0, 0, 0), (x, y, x + cw, y + ch))
        sheet.alpha_composite(im, (x + (cw - im.width) // 2, y + (ch - im.height) // 2))
        cells[name] = {"x": x, "y": y, "w": cw, "h": ch}
    order = sorted(cells, key=lambda n: slots[n])
    os.makedirs(os.path.dirname(os.path.abspath(out_img)), exist_ok=True)
    sheet.save(out_img, "WEBP", quality=85, method=6)
    with open(out_json, "w") as f:
        json.dump({"cells": {n: cells[n] for n in order}, "size": [W, H]}, f, indent=2)
        f.write("\n")
    print("pack_atlas: %d cells, %dx%d -> %s (%d bytes), %s" % (len(order), W, H, out_img, os.path.getsize(out_img), out_json))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
