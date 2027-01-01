# Starseed Isle treasures

From the checkout root, with NumPy available to Python 3 and the game's Node dependencies installed, run

```sh
python3 tools/art/treasures/build.py
```

The script draws the sections, facets and brush marks in local coordinates. It checks the ink shells and the triangle limits before calling the shared kit packer. Intermediate JSON and GLB files go to `~/starseed-art/work/treasures/`. The only game asset written is `assets/models/kit_treasures.glb`.

The game selects the three Starseeds by the game palette and displays the toys on Miso's counter. Both GLBs call a mesh `heart`. The loader reserves `chest_heart` for the chest body so the pickup and the lid each keep their own geometry. The original builders and boss clones remain available when the kit is missing.
