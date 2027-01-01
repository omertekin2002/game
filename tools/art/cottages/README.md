# Cottages and Miso’s shop

From the game root with Python 3.10+, Node and the project dependencies installed, run

```sh
python3 tools/art/cottages/build.py
```

The Python builder draws the six indexed meshes in local metres, checks triangle limits and verifies that every triangle has one ink flag. The Node adapter passes them to the shared Meshopt packer. Only `assets/models/kit_cottages.glb` is written in the game tree. Intermediate files go in `~/starseed-art/work/cottages/`.

`js/props.js` takes the six parts where the kit has them and keeps its own builders otherwise.

The two house bodies, washing and shop parts join the existing building batch. The clothesline spans local X from −0.5 to +0.5, with Y relative to the post height. The timber house reverses the line to keep washing on the far side of its window. Fence modules use the existing instanced prop path. The old shapes remain available with `?noassets=kit_cottages`.

Keep the mushroom doorway recessed below the bevel and the hidden sides of the river stones sunk into the foot. The plaster uses a warmer tint to compensate for the cool light in shade. Test the front and rear windows at night and check the counter from Pip’s eye after changing the geometry.
