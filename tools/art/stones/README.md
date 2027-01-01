# Starseed Isle stone kit

From the game root, with Python 3, NumPy, Node and the repository's glTF dependencies installed, run

```sh
python3 -I tools/art/stones/build.py
```

The script draws 25 indexed meshes in metres, checks triangle limits, normals and ink membership, then runs the shared kit packer through `pack.mjs`. Intermediate geometry goes in `~/starseed-art/work/stones/`. Only `assets/models/kit_stones.glb` is rebuilt in the checkout.

`loaf` draws the rounded shore, mountain and small stones. `shoulder` shapes the asymmetric stones and folds a tapered ledge into the side. The two paint loops of each cushion share positions, so the colour changes sharply while the ink hull stays closed.

The hooks are in `js/props.js`, `js/scatter.js` and `js/world-mod.js`. Existing code geometry remains available when the kit is missing.
