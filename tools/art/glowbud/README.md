# Glowbud lamps

From the game root, with NumPy and the repository's Node dependencies installed, run

```sh
python3 -I tools/art/glowbud/build.py
```

The script sweeps the bark, folds the sepals and draws five curved petal panels with shared smooth normals. The curtain uses a reduced profile with a split colour boundary under each calyx. The Node stage writes a temporary indexed GLB and passes it through the shared meshopt packer to produce `assets/models/kit_glowbud.glb`.

The two wall states share a silhouette. Only sleeping petals have nonzero glow in the wall mesh, which lets the lit variant replace just those triangles with its lamp pass. The dungeon camera compacts visible painted lamp instances and their outlines together, preserving the entity slots used by Kindle. The fallback builders stay available with `?noassets=kit_glowbud`.
