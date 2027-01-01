# Nori's tack and the koi airship

From the game root, with Python 3, NumPy and the repository's Node dependencies installed, run

```sh
python3 tools/art/sky-riders/build.py
```

Every form is a grid of points from formulas, in metres, Y up, front +Z. The script writes the parts to a temporary directory under the game root and calls `pack.mjs`, which writes `assets/models/kit_sky_riders.glb`. `--dry` only counts. No Blender scene and no textures are needed.

| Mesh | What it is | Keep |
|---|---|---|
| `nori_crown` | the reward for a perfect circuit | in Nori's frame; a node of its own, which the landing scales up from her middle |
| `nori_bridle` | the star medallion and six beads a side on a thin cord | the chain ends in the rings of the horns (`HORN`); beads and rim stand about 1 cm clear of the skin, or their ink line breaks |
| `nori_saddle` | quilted pad, piping, back rest, handhold, straps through rings into two teal bags | the seat: `js/skyride/ride.js` puts Pip at (0, 0.593, -0.214) |
| `nori_fins` | the two curled horns with their gold rings | on the corners of her head, clear of the eyes; they curl in a plane that faces forward (`out`) and drift forward, so neither turns edge-on from the plaza; the tip stays 6 cm over the skin |
| `koi_body` | the envelope with its patches, belts, eyes, blush, smile, stars and scales | the belts' stations `FORE` and `AFT`: the ropes start there |
| `koi_fins` | tail, back fin, two side fins | |
| `koi_gondola` | hull, rail, cabin, lanterns, ropes, bow knob, the screw's shaft | the shaft ends at (0, -7.06, -4.72); the turning screw is built in `js/skyride/airship.js` |

`back(x, z)` is the height of Nori's back at rest and repeats `SECTIONS` of `js/skyride/mantle.js`: change both together. The tack is rigid. Her skin moves less than 2 cm inside 0.8 m of the spine and up to 6 cm at 1.05 m, where the bags end, so nothing reaches farther out.

The koi's patches are the functions `hood`, `cape` and `stern` (above 0 is inside). `koi_skin` cuts the envelope exactly along them, so every triangle has one flat colour. Nori's own smile, blush and eyes are not in the kit: they stay in `js/skyride/nori.js`.

`tools/pack-kit.mjs` refuses more than 12,000 triangles and the kit is close to that. Triangles without ink (`ink=0`) are the pad (its piping has the line), stars, gems, windows, cabin wall, blush, scales, stitches and ropes.

Use `?debug=1&noassets=kit_sky_riders` for the shapes built in code.
