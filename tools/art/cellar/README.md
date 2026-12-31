# The Lamplighters' cellar works

The stair well under the Nook's lid and every dungeon hatch, the two lids, the oil pipe with its elbow and riser, the Wick Wheel and its post, the hanging sign, the pit-plate. From the repository root, with the project's Node dependencies and Python 3.10 or later installed, run

```sh
python3 -B tools/art/cellar/build.py
```

It draws every mesh, checks its triangles and packs them into `assets/models/kit_cellar.glb`. The mesh helpers are `tools/art/lamplighter-kit/shapes.py`; `pack.mjs` hands the result to the shared meshopt packer.

- Metres, +Y up, front to +Z, the origin where the code-built piece in `js/props-dungeon.js`, `js/props-interior.js` or `js/props-interior-home.js` has it. No textures: colour, glow and ink are kept at the corners.
- `stairwell` and `stairwell_light` are one well: the floor is cut out over the whole 2 m tile, so its walls, its first log and the roots round it must reach the tile's edges. The passage runs on under the next tile. `beam` in `build.py` colours it by how far from the middle of the doorway a point looks from Pip's eye (`EYE`), so the light has no corner in it.
- `int_sealed_hatch` turns about its origin, the back edge of the tile. Its underside shows when it is open.
- `int_oil_pipe` is one metre along z and is stretched a little to fit its run (`pipeLayout` in `js/props-interior.js`); `ELBOW` in `build.py` and `PIPE_BEND` there must change together. The elbow joins a +z arm to a +x arm; the riser comes out of a wall at -x and runs off along +z. Nothing on the floor is higher than 8 cm.
- `int_pitplate`: only the bed under the stones is inked, so the ring stays one pale ring from across the hall.
- `int_wick_rim` turns about its hub, 0.7 m up.
- `?noassets=kit_cellar` shows the code-built shapes.
