# Pip’s wardrobe

From the game root with the project dependencies installed, run

```sh
python3 tools/art/wardrobe/build.py
```

Python uses only the standard library. It builds indexed cushions, leaves and an arbor clump in local coordinates. The Node adapter writes a temporary GLB and runs the shared Meshopt kit packer. The output is `assets/models/kit_wardrobe.glb`.

Blooms face +Z with unit radius. The front skin also supplies the first-person corsage, so keep the positive-XY-winding triangle count at or below 90 and the whole flower at or below 220. Keep the daisy button’s sides vertical. The wrist uses just the lid. The crown and arbor fold their thin inverted hulls into the same draw as their petals. The bag is sewn at runtime in `js/satchel.js` so the three pin colours can change independently.

