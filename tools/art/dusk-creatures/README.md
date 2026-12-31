# Coco Clonk, his coconut and the Sizzle Beetle

From the checkout root, with Python 3, NumPy, Node and the game's dependencies installed, run

```sh
python3 tools/art/dusk-creatures/build.py
```

The script draws twelve parts in creature space, in metres with +Y up and +Z forward, at their final size. It passes them to the shared kit packer and writes `assets/realms/duskwick/kit_dusk_creatures.glb`. `build.py PARTS.json` writes only the raw meshes, to look at them elsewhere. No Blender scene, textures or brushes are needed.

| Mesh | Pivot in the rig |
| --- | --- |
| `coco_body` | 0, 0, 0 |
| `coco_hat` | 0, 0.441, 0 |
| `coco_armL`, `coco_armR` | ±0.187, 0.319, 0.02 |
| `coco_tail` | 0, 0.109, -0.173 |
| `beetle_body` | 0, 0, 0 |
| `beetle_belly` (its own glowing material, no ink) | 0, 0.205, 0 |
| `beetle_head` | 0, 0.23, 0.25 |
| `beetle_legsA`, `beetle_legsB` | 0, 0.16, 0 |
| `coconut`, `coconut_half` | their middle; the half's rim |

The arms turn right over in the wind-up (`js/ai/lobber.js`) and stretch to 1.4 of their length: each starts in a ball round its pivot, and what bows inward while it hangs bows outward beside the helmet. The beetle's thighs start deep inside the shell, so that no end shows when the legs wave.

Use `?noassets=kit_dusk_creatures` for the code-built shapes.
