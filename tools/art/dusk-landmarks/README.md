# Duskwick's landmarks

From the repository root, with Python 3.10+, NumPy, Node and the game's installed dependencies, run

```sh
python3 tools/art/dusk-landmarks/build.py
```

It takes about two minutes and writes `assets/realms/duskwick/kit_landmarks.glb`. A name or two (`chimney fan dune riser alcove dressing arch`) builds only those and takes the rest from the last run. Working files stay in `~/starseed-art/work/dusk-landmarks/build/`.

| mesh | what it is |
| --- | --- |
| `duskwick_chimney` | one of the Three Chimneys: 32 columns and stubs, a sleeve of shade over the ground's own stack, the vent |
| `prop_duskwick_old_fan` | the trunk and limbs of the six painted cards. `FAN_CARDS` is a copy of the one in `js/realms/props/duskwick-landmarks.js`: change both |
| `bank_dune`, `bank_riser` | the mounds the two Hollow doors are set in (the game asks for them as `rock_bank_<tone>`) |
| `rock_alcove_coral` | the boulders round the star door |
| `coral_dressing` | the coral beside the Coral Cupboard, drawn with the lids of rock in their one draw |
| `kit_ruin_arch` | the broken arch on the saddle |

Metres, Y up, front +Z. Columns, stones of the arch and corals are lofted ring by ring. The trunk, the boulders, the mounds and the grass are smooth unions of simple solids, meshed on a grid, thinned with meshoptimizer and lit by the formula's own normals. `Skin` finds places on such a surface: the seams, cracks, pores, ripples and vines are laid on it.

- The Old Fan's long limbs run between the cards that face the path and those that face the sea, and end behind the cut foot of the painted stem they carry (`tie`). A limb in front of a card shows as a horn.
- The stones beside the star door have a flat side about 5 cm inside the door's edge and stand about 0.2 m before its face, so that the door's own thickness stays hidden.
- The chimney's columns stand inside the solids that `COLUMNS` makes, so keep them within about 7.6 m of its middle.
- The packer takes 12,000 triangles a kit; this one is close to that.

The brow of rock over the Coral Cupboard and the Tube is code: `lid` in `js/realms/landmarks-view.js`.

Use `?noassets=kit_landmarks` for the code-built shapes.
