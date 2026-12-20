# Sprout Village NPCs

The designs follow the dialogue portraits in `assets/sprites/`. Each character has a painted face, a shaped head, and solid accessories. The four GLBs share Pip's Cycles vertex-colour bake, selective ink hulls, glow attributes and meshopt packing.

| Character | Asset in `assets/models/` | Moving details |
| --- | --- | --- |
| Digby | `kit_npc_mole.glb` | Helmet lamp, whiskers and shovel |
| Mayor Ribbit | `kit_npc_frog.glb` | Tilted hat, open monocle and chain |
| Clover | `kit_npc_bunny.glb` | Flower crown, cheek tufts and scooped ears |
| Professor Hoot | `kit_npc_owl.glb` | Spectacles, tassel, wings and field book |

Each file contains four meshes with names prefixed by the character ID. The body rests at zero. Translations locate the neck and both shoulders in metres. The game parents those three meshes to the body and animates them in `js/npcs.js`. The left arm carries props and the right waves. To compare the procedural rigs, append `?noassets=kit_npc_mole,kit_npc_frog,kit_npc_bunny,kit_npc_owl` to the game URL.

## Rebuild

Run from the repository root with the project dependencies installed, Blender 5.2.6 LTS on PATH (or set `BLENDER` to its executable) and an authenticated Colab CLI. The first command starts a paid L4 session and releases it on exit.

```sh
work=test-results/npcs-studio
bash tools/npcs/render.sh "$work"
node tools/npcs/pack.mjs "$work/final/npcs.glb"
bun test tests/npc-models.test.js tests/assets.test.js
```

`paint.mjs` draws the 768² face maps. Its coordinate origin is 700 mm above the feet, with positive Y going down. `build.py` uses millimetres with Y up and +Z forward, and packs the maps into `npcs.blend`. Only the front of the head receives the illustration. The back samples a fur swatch and accessories sample white to preserve their vertex colours.

Colab bakes each joint separately, exports the combined GLB before posing, and returns the front and back renders and the editable `NPCs-Studio.blend`. Re-bake from the original packed scene to avoid shading the same colours twice. The local packing step writes the four game files and enforces the 12,000 triangle and 700,000 byte limits per character.
