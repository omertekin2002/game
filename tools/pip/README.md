# Pip and the two swords

`assets/models/kit_pip.glb` adds six meshes to the original painted `hero.glb`. The outfit is fitted to that body with Blender surface queries. The moving arm, hand socket, field bag and pin state still come from the game. The standalone studio scene includes reference copies of the body and bag for scale.

- `tailoring` uses the body origin. Its hood stitches, leaf emblem, pin, buckle and boot studs have no separate ink hull.
- `sleeve` runs from the wrist towards the elbow along +Y. Both arms share its design. At runtime each copy joins the hand geometry in a single skinned draw buffer.
- `steelTP` and `shinyTP` have pommels, rolled guards and tips at 0.59 m.
- `steelFP` and `shinyFP` fit the first-person grip at 0.01 m. Their tips at 0.66 m give the existing 0.3575 m reach at the viewmodel scale. Miso displays the same Shiny Sword on the counter.

The village and Pip use the same Blender geometry helpers, Cycles bake and meshopt packing. Each part has its own origin. The game uses the vertex colours, outlines marked by `_INK` and emission marked by `_GLOW`. Missing meshes fall back to the original code-built equipment. Use `?noassets=kit_pip` to try it.

## Rebuild

Work from the repository root with Bun, Node, the project's installed dependencies and Blender 5.2.6 LTS. Bun resolves the game's Three.js imports using `jsconfig.json`.

```sh
work=test-results/pip-studio
mkdir -p "$work"
bun tools/pip/reference.mjs "$work/hero.glb"
blender -b --factory-startup --python-exit-code 1 -P tools/pip/build.py -- "$work"
blender -b "$work/pip.blend" --python-exit-code 1 -P tools/pip/studio.py -- --draft
```

Inspect the CPU proof in `$work/pip.png`. The production command below creates a paid Colab L4 session, uploads the packed scene and two scripts, downloads the result into `$work/final` and releases the session on exit. It needs an authenticated Colab CLI. Inspect the full render before replacing the GLB.

```sh
bash tools/pip/render.sh "$work"
node tools/pip/pack.mjs "$work/final/pip.glb"
bun test tests/pip-models.test.js tests/village-models.test.js
node tests/inpage.mjs wp2 wp7 wp9
```

Rebuild from `pip.blend` for each bake. The editable `final/Pip-Studio.blend` already includes the baked colours, fitted character poses, sword stands and lights.
