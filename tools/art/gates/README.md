# Gates of the lands

From the game root, with Python 3, NumPy and the repository's Node dependencies installed, run

```sh
python3 tools/art/gates/build.py
```

Round forms (the root with all that grows out of it, the earth, the stones, moss, petals) are woven finely from formulas, then thinned by the shared pipeline's simplifier (`pack.mjs --thin`, kept running by `build.py`) with the smooth normals of the fine weave. The script writes the parts in metres, Y up, to a temporary directory under the game root and calls `pack.mjs`, which writes `assets/models/kit_gates.glb`. No Blender scene and no textures are needed. `python3 tools/art/gates/build.py wall plug` builds only those parts and writes no file.

`tools/pack-kit.mjs` stops at 12,000 triangles for a kit, and this one is close to it: each `patch(..., target)` says how many a form may have.

| Mesh | What it is | Keep |
|---|---|---|
| `kit_rootgate` | one of the Great Tree's roots with the door in its end | its underside follows `ROOT` of `js/props-kit.js` (the light under it lies there); nothing under 1.2 m between z -3.3 and 2.9; the boards stay behind z 5.88 |
| `kit_rootgate_plug` | the earth that seals the door | under y 1.0, so that the Spiral stays free; no crack and no glint: it cannot be dug yet |
| `gate_soft_earth` | dig here | the crack with its glint looks along +z, on the front of the crown |
| `gate_hookbloom` | throw a hook there | the landing's top at y 4.995, 0.62 m out |
| `gate_tide_stone` | ring to the tide | the Spiral and the wave lie on the front face's triangles (`Mesh.ribbon`), so they are drawn after it is thinned |
| `rock_wall_dune` | the wall of a Lamp Log | the niche (0.45 m wide, foot at 0.62 m) stands in its gap; nothing in the gap in front of z 0.012; the stones beside it and its arch come forward to within 3 cm of its front (z 0.375) |

Triangles without ink (`ink=0`) are inlays, crumbs, the door's boards, the knots' rings, barnacles and most of the weed.

Use `?debug=1&noassets=kit_gates` for the shapes built in code.
