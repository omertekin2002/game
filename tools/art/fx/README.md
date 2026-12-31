# Effects

From the repository root, run `python3 -I tools/art/fx/build.py` with NumPy and Pillow (WebP support). It takes about 15 seconds and rewrites, in place:

- `assets/textures/fx_atlas.webp` and `fx_atlas_lo.webp`: only the cells `soft_puff` and `star_5`
- `assets/realms/under_roots/fx_drip.webp`: only frames 6 to 8 of its eight

The files are lossless WebP, so every other cell and frame keeps its pixels to the last bit however often the script runs. The atlas JSON files are read and never written.

`soft_puff` is six overlapping discs, each near white with a warm step round its lower right, so that a heap of puffs still shows its lobes. The game keeps every puff nearly upright (`PUFF_TURN` in `js/fx.js`), or the step would point every way.

`star_5` is not white for tinting: its middle is white and its rim black. The particle shader in `js/fx.js` turns black into the tint's own deep colour (cream to honey), so the file looks odd by itself. The stars are laid over the scene, not added to it, or a bright sky would bleach them.

The drip's splash is cut at alpha 0.4 in the game, so its shapes are solid and its lines about 3 px wide in the 64 px frame. The ellipses stop 2 px above the frame's edge, so that their lower curve is whole. Keep the drop frames as they are: `DRIP.up` in `js/dungeon-drips.js` is measured in them.

The other effects are drawn in the game's code:

- wave crests: `whitecaps()` in the water shader of `js/terrain.js`
- chimney smoke: `chimneySteam()` in `js/village.js`
- Nori's wake and the ring burst: `js/skyride/wake.js`, one mesh and one draw for both
- the star burst and the hit puff: `burst()` and `poof()` in `js/fx.js`
