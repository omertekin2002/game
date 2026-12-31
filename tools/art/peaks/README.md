# Frostcap Peaks

Run `python3 tools/art/peaks/build.py` from the game root with Python 3, Node and the repository’s development dependencies installed. It builds seven indexed surfaces, converts the sRGB palette to linear colour and invokes `pack.mjs` and the shared `tools/pack-kit.mjs`. The output is `assets/models/kit_peaks.glb`. Intermediate files are temporary.

The kit uses metres, Y up, +Z forward. The two scarf meshes share model space. The moving end rotates about (0, 0.2, 0). The cradle retains the separate painted hollow. The spring has a level surface at local y = 0.2. Three rows of stones and seven snow pillows face the low shore at local azimuth 5.6. The authored backfill goes down to −1.80 m to cover the full slope on seed 7151. Scenery extends only its buried hem for deeper slopes, on a per-world copy. On seeds with a different slope direction, the kit turns to keep the stack downhill. Steam remains a separate game effect.

The cairn is authored at H = 15 m. Both parts join the existing crystal crown in the landmark builder and scale by H / 15. The five snow caps are part of the stones’ profiles. The twelve folded flags share the rope mesh.

`?noassets=kit_peaks` selects the original procedural models.
