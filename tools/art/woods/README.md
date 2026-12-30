# Whispering Woods

Run `python3 tools/art/woods/build.py` from the repository root with Python 3 and the project's Node dependencies installed. The generator makes the indexed, vertex-painted surfaces in metres and calls `tools/pack-kit.mjs` through the local pack script. It writes `assets/models/kit_woods.glb`. Intermediate mesh data lives in a temporary directory.

The Crown uses H = 21 m. The original cap, plum rim, crown and hanging charms stay in the game builders. The moss pillows face +Z and bend to the stem or gills at assembly. The lamp states share the same geometry. The stump keeps its name for the gem pouch. The glowshroom caps carry ink flags, though the existing decoGlow and fairy ring layers draw only the body.

`accepted.patch` contains the shared-file integration against 1b4517b. It also applies to 13799be. The original builders remain available with `?noassets=kit_woods`.
