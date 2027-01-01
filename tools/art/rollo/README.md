# Sir Rollo and the Dimling

From the game root with Python 3, NumPy, Node and the checkout's dependencies installed, run

```sh
python3 tools/art/rollo/build.py
```

The script models 14 Rollo parts and 3 Dimling parts in rig-space metres, with +Y up and +Z forward. It checks the triangle limits, ink flags and positions on the packer's grid. It runs the shared 12k-per-batch packer on three groups in `~/starseed-art/work/rollo/`, then combines the packed meshes into one `assets/models/kit_rollo.glb`. The work files stay outside the checkout.

The hook uses the original animated rigs. Rollo's plates have rolled hems and his eyes follow the head. The Dimling's face and wax drips are vertex colours on its body. Its tail pivots at the hook and the wick has its own material. Their groups draw after the translucent body so depth testing hides the embedded ends. Use `?noassets=kit_rollo` to see the code shapes.
