# Duskwick shore

Run `python3 -I tools/art/coral-shore/build.py` from the game root with NumPy, Node and the repository's JS dependencies installed. It writes `assets/realms/duskwick/kit_coral_shore.glb` through `tools/pack-kit.mjs`. The temporary uncompressed mesh lives in `~/starseed-art/work/coral-shore/` during the build.

The profiles are in metres, Y up. Forks share a web of vertices. The two brain corals use a spherical triangulation with the channels built into the surface. The mineral band follows the waterline. The pile and rim use the close-up silhouette allowance. Keep the fan at 400 triangles or less to avoid a second scatter layer.

`accepted.patch` integrates the kit against `1b4517b`. It includes the manifest and fallback entries. The procedural models remain available with `?noassets=kit_coral_shore`.
