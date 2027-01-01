# The Dandelion, the mooring poles and the leaf flag

From the game root, with Python 3, NumPy and the repository's Node dependencies installed, run

```sh
python3 tools/art/boat/build.py
```

Every form is a grid of points from formulas, in metres, Y up. The script writes the parts to a temporary directory under the game root and calls `pack.mjs`, which writes `assets/models/kit_boat.glb`. `--dry` only counts. No Blender scene and no textures are needed.

| Mesh | What it is | Keep |
|---|---|---|
| `dandelion_hull` | hull, boards, bench, box, mast, boom, stays, lantern hook | the frame and the numbers of `DANDELION` in `js/props.js`: bow to +z, waterline at y 0, mast in z 0.62, gunwale at 0.62 amidships; the lines end at (±0.93, 0.72, 0.1), (±0.55, 0.8, -2.1) and (±0.5, 0.95, 2.1) (`js/sail-mod.js`) |
| `dandelion_rudder` | rudder with its tiller | in the hull's frame; its hinge is the upright line x 0, z -2.853 |
| `mooring_pole` | a pole of `W.moorings` | its foot at y 0, the sea at y 1.5, stripes 0.62 m high; it leans 3 degrees about the waterline, and `js/realms/landmarks-view.js` turns each its own way |
| `leaf_flag` | the far side of a glide | +z looks toward the one who comes, the leaf flies to +x |

The sail and the faces of the two nameboards are painted cloth: `dandelionSails` (the shapes) and `dandelionCloth` (the picture) in `js/props.js`. A nameboard's rim is in the hull: `BOARD` in `build.py` and `NAMEBOARD` in `js/props.js` are the same board and change together.

No coral on the sail and nothing on the lantern hook or at the mast's foot: those places are for later upgrades.

Triangles without ink (`ink=0`) are the inside, the underside of the gunwale, the boards, ribs, straps, stays, hoops, veins and worn paint.

Use `?debug=1&noassets=kit_boat` for the shapes built in code.
