# Starseed Isle maps

Run from the game root with Bun, Python 3, Pycairo, NumPy and Pillow with WebP support.

```sh
mkdir -p ~/starseed-art/work/maps
bun tools/maps/geometry.mjs home ~/starseed-art/work/maps/home.json
python3 -I tools/maps/home.py ~/starseed-art/work/maps/home.json assets/ui
```

The exporter samples the same world used for the map markers. Run both commands after changes to terrain, paths, bridges, landmarks or buildings. Inspect the hand-placed tree and peak groups against new labels and paths. Both pictures are drawn at 2048 square with fixed seeds. The HUD uses three pixels per metre. The WebP stores the central 1024 of 1080 pixels. CSS restores the plain water margin at the same scale.

The dungeon card is drawn live in `js/hud/nav.js` from the visible rooms in `mapModel`. `js/ui.js` loads the two pictures and falls back to the canvas map without them.
