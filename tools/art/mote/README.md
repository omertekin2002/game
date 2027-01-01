# Mote the Lamp Thief and his scrap lamp

From the checkout root, with NumPy available to Python 3 and the game's Node dependencies installed, run

```sh
python3 tools/art/mote/build.py
```

The script computes every surface, prints the triangles of each mesh and calls the shared kit packer (`pack.mjs`, `tools/pack-kit.mjs`). Intermediate files go to `~/starseed-art/work/mote/kit/`. The only game asset written is `assets/models/kit_mote.glb`.

- `mote_skull`, `mote_hood`, `mote_cowl`, `mote_cloak`, `mote_jars`, `mote_brooch`: Mote's pieces, in the space of `starkinDef` (`js/models.js`): 1 m from the wisp's tip to the top, front +Z. His face, eyes, brows, mouth, glints, wisp, light and star pendant are still drawn by the code, and `js/starkin.js` lights and moves all of it. The head and the jars are drawn without shading there, so their colours are final; the cloth is shaded.
- The rim of the head is a circle that lies just over the edge of the code's face disc (`face_r`, `face_z`). Move one and the other has to follow.
- The jars and the cloak sway each in its own time (`js/starkin.js`), so the cords bend in under the hem (`IN`, `UP`, `BEND`) and end at the lining. Straight up, they come out through the cloth.
- `scrap_lamp` (what is opaque), `scrap_note` (the letter, left out once there is nothing more to read), `scrap_glass` (drawn last, see-through): the scrap lamp in metres, origin under its middle. They have no ink: an ink hull behind glass turns the jar black. The candle carries the glow that a lit lamp would need; the game keeps it at nothing.

Without the kit (`?noassets=kit_mote`) the code's own shapes are drawn.
