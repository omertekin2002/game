# Heartwood and living roots

Run from the repository root with Python 3, NumPy and the game’s Node dependencies installed.

```sh
python3 -I tools/art/root-rooms/build.py
```

The script sweeps a fluted cross section along each root in local metres. The Heartwood’s veins share the rings of the bark. Its centre and the stone over the burrow use the same three-turn spiral. The script checks the triangle budgets and ink boundaries, then uses `tools/pack-kit.mjs` to write `assets/models/kit_root_rooms.glb`.

`accepted.patch` is the integration diff for commit `40f886f`. Apply once to that base. The straight ledges and their outside bends share the ledge batch. The floor roots and burrow are at the end of the dressing geometry so the existing wall and frustum test can shorten the draw when those roots are hidden. The chest retains its moving root and the Heartwood uses the existing pulse material. Use `?noassets=kit_root_rooms` for the procedural fallbacks.
