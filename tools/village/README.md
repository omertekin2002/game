# Sprout Village models

The three GLBs in `assets/models` hold six props. Each chest has a separate lid with its origin on the hinge. Mesh coordinates are in metres, Y up and +Z forward. Node placement is only for the group portrait. Keep each local origin when exporting.

- `prop_home_well` contains the well. The frog and lily pad move independently in the game.
- `kit_village` contains the altar, path lamp and breakable jar.
- `kit_chests` contains both chests and their lids. The mimic shares the coin chest.

Blender's `Paint` layer supplies the linear vertex colours. Cycles bakes short-range occlusion separately on each part so opening a lid never reveals its shadow. The game adds dynamic lighting, outlines on faces marked `_INK`, and emission from `_GLOW`. No texture files are needed.

## Rebuild

From the repository root, use Blender 5.2.6 LTS, Node and the project's installed dependencies. The scene has no external assets. The optional CPU draft has fewer samples and a small preview.

```sh
work=test-results/village-studio
blender -b --factory-startup --python-exit-code 1 -P tools/village/build.py -- "$work"
blender -b "$work/village.blend" --python-exit-code 1 -P tools/village/bake.py -- --draft
```

For the production bake, the following block uses a paid Colab L4 runtime and the authenticated Colab CLI. It downloads the GPU result into a separate directory and releases the runtime even on failure.

```bash
(
  set -eu
  work=test-results/village-studio
  mkdir -p "$work/final"
  session="sprout-art-$(date +%s)"
  colab new -s "$session" --gpu L4
  trap 'colab stop -s "$session"; colab sessions' EXIT
  colab upload -s "$session" "$work/village.blend" /content/village.blend
  colab upload -s "$session" tools/village/bake.py /content/bake.py
  colab exec -s "$session" --timeout 0 -f tools/village/colab.py
  colab download -s "$session" /content/sprout.zip "$work/sprout.zip"
  unzip -o "$work/sprout.zip" -d "$work/final"
)
```

Inspect `test-results/village-studio/final/village.png` before replacing the runtime files. The packer preserves the pivots, reduces the dense meshes with colour and normal constraints, then checks each file's size and triangle count.

```sh
node tools/village/pack.mjs test-results/village-studio/final/village.glb
bun test tests/village-models.test.js
node tests/inpage.mjs wp9 wp9-heavy wp7 species
```

To compare with the procedural versions in game, add `?noassets=kit_village,kit_chests,prop_home_well` to the URL.
