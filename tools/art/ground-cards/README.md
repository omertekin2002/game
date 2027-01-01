# Ground cards

From the repository root, run `python3 -I tools/art/ground-cards/draw.py` with NumPy and Pillow (WebP support). This rewrites `assets/sprites/deco_cards.webp` and its atlas JSON. Seed 31207 fixes leaflet spacing, pigment grain and brush marks. The greens are samples from the shipped short grass.

Each 512 px tall cell has an 8 px gutter. The brush follows a cubic with a variable radius, then shades across the fold and along the blade. After antialiasing, RGB extends into the transparent border for mip filtering.

The two fronds and reed share the new sheet. The short grass and wildflowers use crops of the original sheets. Home scatter keeps the same instance slots and switches back to code tufts on low quality or missing art.
