# Hidden things

From the game root, with Python 3, NumPy and the repository's Node dependencies installed, run

```sh
python3 tools/art/hidden-things/build.py
```

The generator builds indexed Y-up surfaces in metres. It uses a temporary directory under the game root, calls the local packing script and writes `assets/models/kit_hidden.glb`. The packing script uses the shared meshopt kit pipeline. No Blender scene or textures are needed.

The ring has 16 tapered stems with 39 blunt thorns. Three end in small spirals. The crossing vines dip to reveal the prize. Root ends continue below the origin for sloping terrain. The two teal pouches start at 0.33 m so the game can merge either one with the existing Woods stump. The ochre Hollow bag and linen seed pouch stand on the ground.

The bottle rests along X, with the foot at −0.18 m and its centreline at Y = 0.07 m for the lighthouse shelf. Keep the cork entirely beyond X = 0.24 m and the letter entirely behind that plane. The opened beach variant reuses those cork triangles beside the bottle. The separate sand drift is omitted afloat and on the lighthouse shelf.

Use `?debug=1&noassets=kit_hidden` for the procedural fallback.
