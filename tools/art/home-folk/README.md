# Home folk

From the checkout root with project dependencies installed, Node, Blender 5.2.6
and the Starseed art queue available, run

```sh
bash tools/art/home-folk/rebuild.sh "$HOME/starseed-art/work/home-folk"
```

The script paints the faces with SVG and Sharp, builds the four rigs in Blender
and packs the kits into `assets/models`. Intermediate PNGs and the combined GLB
stay in the work directory. The draft switch selects the local CPU at startup.
The exporter restores full bake settings before baking. Keep the existing
`kit_npc_frog.glb` in place so the packer can reuse the original suit and sleeve
colours after checking that their vertices match.

Geometry is authored in millimetres, +Y up and +Z forward. Exported joints are
parent-relative in metres. Nell's pouch follows her head and the rod tip follows
the rod. Puddle's pad sits under the root and his whole rig scales to 0.1 after
outline construction. The two larger heads use 768 px maps and the two smaller
ones use 512 px maps. Leave the upper left corner of each new map white.
The distant model uses that swatch for all untextured parts, preserving the
two draws for colour and ink.

The kits hook into `villagerRig` (`js/models.js`), the held pad and `js/still.js`.
The procedural rigs remain available
when a kit is missing.
