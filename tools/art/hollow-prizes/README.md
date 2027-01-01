# The Hollows' prizes

The reliquary cage and its stump, the grown root bridge with its stubs and light, the Reading Nook's two stones, and rubble.

From the game root, with Python 3, NumPy and the repository's Node dependencies installed, run

```sh
python3 tools/art/hollow-prizes/build.py
```

It draws every surface from code (metres, Y up, front +Z), bakes short warm shade into the vertex colours, writes a temporary directory under the game root, calls `pack.mjs` and writes `assets/models/kit_hollow_prizes.glb` through the shared meshopt kit pipeline. No Blender scene and no textures.

| Mesh | Frame |
| --- | --- |
| `int_reliquary` | one root of the cage: its foot at the origin, +Z out of the cage. The game stands four round the prize, tips them by `CAGE.tip`, shrinks them to `CAGE.open` and lets them slide down the stump by `CAGE.sink`; the curve is shaped for that motion |
| `int_pedestal_root` | the stump: top flat at Y = 0.8, toes within 0.41 m |
| `int_bridge_root`, `int_bridge_root_vein` | a 2 m tile along Z. Both ends are the same cut through the same two twisted roots, so tiles join. Keep the rungs' crowns between 0 and 0.025 m, which is where feet walk |
| `int_bridge_stub` | the bank's edge at the origin, +Z over the pit. One root on each side winds once round its bud. The game's light belongs at (±0.6, 0.32, 0.28); both buds sit `RISE` (0.04) above that |
| `int_bridge_bud` | the same bud awake, its middle at the origin. The game's own bridge light draws it over the sleeping one, so it must stay larger by more than an ink line (about 2.5 cm) |
| `int_page_stone` | its front is flat at Z = 0.16 behind the page (X within ±0.17, Y = 0.47 to 1.28) and its Spiral (X within ±0.10, up to Y = 1.32) |
| `int_jar_stone` | its top is flat at Y = 0.42 |
| `int_rubble_a`, `int_rubble_b` | merged into a dungeon's dressing with their own geometry as ink. The game lays them along a sloping floor and tints what is not moss with the place's stone colour, so paint them for the root-walled rooms |

Use `?debug=1&noassets=kit_hollow_prizes` for the code-built shapes.
