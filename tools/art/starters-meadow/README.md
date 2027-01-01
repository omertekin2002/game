# Meadow starters

From the game root, with Python 3, NumPy, Node and the checkout's dependencies installed, run

```sh
python3 tools/art/starters-meadow/build.py
```

The script lofts nine indexed meshes in creature space. It projects the faces and cap spots onto the actual triangles, shades the folds and contact areas with vertex colour, then invokes the shared meshopt packer. Intermediate files live under `~/starseed-art/work/starters-meadow/`. The only build output is `assets/models/kit_starters_meadow.glb`.

The hooks in `js/models.js` and `js/props.js` register the kit and its fallback and keep the procedural shapes for missing parts. Test with `?noassets=kit_starters_meadow` to see the old rig. Only the fallback slime uses the transparent material.
