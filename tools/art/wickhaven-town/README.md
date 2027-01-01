# Wickhaven town

From the repository root, with Python 3.10+, Node and the game's installed dependencies, run

```sh
python3 tools/art/wickhaven-town/build.py
```

The Python script builds the two houses, reading room and two lamp meshes directly in metres. The Node helper uses the repository's kit packer and writes `assets/realms/duskwick/kit_wickhaven.glb`. Intermediate files stay in `~/starseed-art/work/wickhaven-town/`. The vector and mesh helpers are adapted from the cottages generator.

The code houses are the far models. Each house type swaps as a group at 40 m on approach and 55 m on departure to keep its single body and outline draws. The furniture shares the open leaf's outline. String lanterns use the 60-triangle stream. Nearby pole and door lamps use the detailed stream in the same instanced draw. The existing shader drives the sway and lighting.

Use `?noassets=kit_wickhaven` for the original builders.
