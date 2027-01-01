# The Lamplighter kit

The bench, the round Hollow door, the door in a stump (shut and open), the star door, the jetty lamp and the Lamp Log's niche with its page rolled and read. From the repository root, with the project's Node dependencies and Python 3.10 or later installed, run

```sh
python3 -B tools/art/lamplighter-kit/build.py
```

It draws every mesh, checks its triangles and packs them into `assets/models/kit_lamplighter.glb`. `shapes.py` holds the mesh helpers (lofts, turned shapes, rounded cut-outs, moss), `pack.mjs` hands the result to the shared meshopt packer.

- Metres, +Y up, front to +Z, the origin where the code-built piece in `js/props-kit.js` has it. No textures: colour, glow and ink are kept at the corners.
- The game draws the Spirals, the light in the lamps and the lit moon and stars over these models. `panesGeo` and `litGeo` in `js/props-kit.js` follow the shapes here: the lamp's `prof`, `STARS` and `MOON` in `build.py` must change together with `LAMP_GLASS` and `plumpMarks` there.
- The niche is shallow: the Tower's wall stands right behind its page.
- `?noassets=kit_lamplighter` shows the code-built shapes.
