# Sledding with Frostbun

Run `python3 tools/art/sled/build.py` from the game root with Python 3.10+, Node and the project dependencies installed. The script builds seven indexed Y-up meshes in metres, checks the triangle caps and closed ink volumes on the packer's grid, then uses `tools/pack-kit.mjs` to write `assets/models/kit_sled.glb`.

The ride and item share a 48-segment dish. The shallow dish clears the packed snow. The start rack uses smaller upright copies and three slope-specific snow banks. The gate pennants point along +X. The board combines the unmodified canvas plane with the wooden body using negative UVs for the wood, so it still costs two draws including ink.

`js/props.js` registers the kit and `js/sled/models.js` takes its meshes. With `?noassets=kit_sled` the existing builders supply the original shapes.
