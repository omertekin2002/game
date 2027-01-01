# Snippy Crab, Dozy Bat and Snowpuff

From the checkout root, with Python 3, NumPy, Node and the game's dependencies installed, run

```sh
python3 tools/art/starters-wild/build.py
```

The script draws the nine rigid parts in creature coordinates, in metres with +Y up and +Z forward. It passes a temporary indexed document to the shared meshopt packer and writes `assets/models/kit_starters_wild.glb`. No Blender scene, external textures or brushes are needed.

The hooks register the kit, keep each original builder available with `?noassets=kit_starters_wild`, and compensate the held projectile for the scale set during a lobber's wind-up.
