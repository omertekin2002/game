# Cloudbell instruments

From the repository root, with the game's Node dependencies installed, run

```sh
uv run --no-project --with numpy==2.5.5 --with scipy==1.18.1 python tools/art/cloudbell-instruments/build.py
```

The Python builder draws the ten meshes in metres, checks triangle counts, winding data and the closed eye surface, then runs the standard meshopt packer via `pack.mjs`. It writes `assets/models/kit_cloudbell_play.glb`. The cheek mesh contains both sides. Each eye uses the same local dome with a mirrored transform. Each bell uses a single petal shape nine times with a shared instance buffer for its ink.

Apply `accepted.patch` once to the 8beb30f base for registration, builder hooks and the three-draw comet. The original shapes remain available with `?noassets=kit_cloudbell_play`.
