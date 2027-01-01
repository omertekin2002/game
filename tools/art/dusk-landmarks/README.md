# Duskwick's landmarks

From the repository root, with Python 3.10+, NumPy, Node and the game's installed dependencies, run

```sh
python3 tools/art/dusk-landmarks/build.py
```

It takes about two minutes and writes `assets/realms/duskwick/kit_landmarks.glb`. A name or two (`chimney fan dune riser alcove dressing arch`) builds only those and takes the rest from the last run. Working files stay in `~/starseed-art/work/dusk-landmarks/build/`, or in the folder that `LANDMARKS_WORK` names.

| mesh | what it is |
| --- | --- |
| `duskwick_chimney` | one of the Three Chimneys: 32 columns and stubs, a sleeve of shade over the ground's own stack, the vent |
| `prop_duskwick_old_fan` | the trunk and limbs of the six painted cards. `FAN_CARDS` is a copy of the one in `js/realms/props/duskwick-landmarks.js`: change both |
| `bank_dune`, `bank_riser` | the mounds the two Hollow doors are set in (the game asks for them as `rock_bank_<tone>`) |
| `rock_alcove_coral` | the boulders round the star door |
| `coral_dressing` | the coral beside the Coral Cupboard, drawn with the lids of rock in their one draw |
| `kit_ruin_arch` | the broken arch on the saddle |

Metres, Y up, front +Z. Columns, stones of the arch and corals are lofted ring by ring. The trunk, the boulders, the mounds and the grass are smooth unions of simple solids, meshed on a grid, thinned with meshoptimizer and lit by the formula's own normals. `Skin` finds places on such a surface: the seams, cracks, pores, ripples and vines are laid on it.

- The Old Fan: the trunk narrows back through the painted stems of cards 5 (the sea's side) and 0 (the path's side), so that their painted boughs grow out of it. Two leaders and two side limbs carry cards 3, 4, 1 and 2: `stem` closes a limb round the card's cut foot and ends it behind the painted stem, or, for the cards seen from both sides, in the card's own plane. Keep every limb behind the painting that stands before it, or it shows as a horn. `into` marks where the trunk goes through card 5: its flutes end there, its colour is the painting's, and the thinning leaves more triangles.
- The stones beside the star door have a flat side about 5 cm inside the door's edge and stand about 0.2 m before its face, so that the door's own thickness stays hidden.
- The chimney's columns stand inside the solids that `COLUMNS` makes, so keep them within about 7.6 m of its middle.
- The packer takes 12,000 triangles a kit; this one is close to that.

The brow of rock over the Coral Cupboard and the Tube is code: `lid` in `js/realms/landmarks-view.js`.

Use `?noassets=kit_landmarks` for the code-built shapes.
