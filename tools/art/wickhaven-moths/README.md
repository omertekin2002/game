# Wickhaven moths

Rebuild from the game root with Python 3, Node and the project dependencies.

```sh
python3 tools/art/wickhaven-moths/build.py
```

The build sweeps the shapes directly in the Y-up frame of `js/moth.js`, checks closed ink volumes on the packer's grid and uses `tools/pack-kit.mjs` to write `assets/realms/duskwick/kit_moths.glb`. The fifteen meshes share the original animated rig. The code still draws the faces, moving lamps, candle, aprons, oil can and punt pole. The kit is optional.

`js/moth.js` builds the moths from the kit and falls back to its own shapes without it. The kit name is shorter than the batch name.

The wing field, edge, eyespot, ring and feather tips use red, green, blue, cyan and magenta as keys. Yellow marks the transition to the tip. The two smaller caps remap the packed plum and gold swatches using the look record. The other colours are baked.
