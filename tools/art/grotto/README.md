# Puddle's Grotto

The well's mouth in the ceiling with its rope and bucket, the daylight in its shaft, Puddle's treasure box, the water lily, the fern, his mushroom stool, the glowcaps. From the repository root, with the project's Node dependencies and Python 3.10 or later installed, run

```sh
python3 -B tools/art/grotto/build.py
```

It draws every mesh, checks its triangles and packs them into `assets/models/kit_grotto.glb`. The mesh helpers are `tools/art/lamplighter-kit/shapes.py`; `pack.mjs` hands the result to the shared meshopt packer.

- Metres, +Y up, front to +Z, the origin where the code-built piece in `js/props-grotto.js` has it. No textures: colour, glow and ink are kept at the corners.
- `int_bucket_rope` is drawn with the room at +Z and then turned a quarter (`to_room`), because the exit it stands for is turned a quarter in the map. The mouth leans toward the room, so the sky shows from the far side of it. The rock round it is loose stones in groups (`ROCKS`) that run out into `CAVE`, near the realm's own dark. There is no sheet of rock between them: it is lit and the background is not, so its edge would show either by the lantern or by day.
- `int_bucket_rope_light` is the inside of the shaft, the sky and the leaf. It goes into the piece's `lamp` part, which the fog of a dark room hardly dims.
- `lily_flower` has a radius of 1 and stands on its origin; `flower()` in `js/props-grotto.js` scales it. Its ink belongs to the outer band of the dish under the petals, so it runs round the whole flower and nowhere inside it; a dark spot on the pad closes the line in front, where the pad hides it.
- `puddle_pad_lily` is Puddle's own pad with this flower on it: `pack.mjs` takes the leaf out of `assets/models/kit_npc_puddle.glb` and leaves the old flower behind; the line there is finer (`thin`), because Pip holds that pad close to the eye. Build this kit again after `tools/art/home-folk`.
- `cave_fern` has no ink: fifty small leaflets with a line round each turn black at three metres. A dark green twin under each leaflet, 4 mm larger, is its line.
- In `int_treasure_box` the ink of the pebble and the wing belongs to a smaller twin inside each, which halves the line, and the box's own to a plain body under the grooved one. The spoon has a dark twin like the leaflets'.
- `int_mushroom_stool`: nothing within the pad's radius (0.2 m) may stand higher than 0.3995, or it comes through Puddle's pad, which lies at 0.4; the hollow in the top is 2 mm deep and mostly paint. His lamp's cap stays at (-0.24, 0.24, 0.1). His lamp and the light from the well bleach whatever is near the floor there, so the feet and the moss are painted much darker than they look.
- `grotto_glowcaps` is merged with the dressing, its ink too (`painted()` in `js/props-grotto.js`). It is drawn eight times: 700 triangles at most.
- The kit has 11,967 of the 12,000 triangles the packer allows: whatever comes next needs a kit of its own.
- `?noassets=kit_grotto` shows the code-built shapes.
