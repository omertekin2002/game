# Puzzle pieces

From the game root with Python 3.10+, NumPy and the project’s Node dependencies installed, run

```sh
python3 -I tools/art/puzzle-pieces/build.py
```

The script draws eight indexed meshes in local metres and checks each budget, triangle, ink boundary and block clearance before packing `assets/models/kit_puzzle_pieces.glb` through `tools/pack-kit.mjs`. The four block faces and the hold plate share a clockwise relief. The two crystals share their shape. The lever arm includes its resting tilt about the local pivot.

The kit goes into the interior prop material. Keep the leaf decal at its original height and both switch states in their own pose slots. The camera step compacts visible fittings in place, moving their tint, pose index and ink count together. They share the KB.painted helper and the compaction loop with the glowbud lamps. The puzzle pieces need the transformed bounds of their current pose because blocks can leave their start tiles.
