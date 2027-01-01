# Held-up finds

The small key (also the one floating over its stump in a dungeon), the Root Key, the dungeon map, the Chime Stone, the gift box, a hood trim and a Field Notes sticker. From the game root, with Python 3, NumPy and the repository's Node dependencies installed, run

```sh
python3 tools/art/item-gets/build.py
```

The script draws indexed Y-up surfaces in metres, bakes a soft shade where two pieces meet, and packs them with the shared meshopt kit pipeline into `assets/models/kit_item_gets.glb`. No Blender scene, texture or image is needed.

- `item_key` lies along X with its bow at -X, in the box of the dungeon's small key. `js/models.js` tips it bow up for the item-get. Its bow's inner side and its midrib carry no ink: the dungeon's line is as wide as the rib and would shut the hole. The tip leans a little to the player, so that its outline stands clear of the thumb.
- `item_rootkey`, `item_map`, `item_chime` and `gift_box` face +Z as they are held. The two keys point their teeth up and to the left, because Pip's right hand covers the lower right corner.
- `trim` is drawn in white and grey and multiplied by the prize's colour; `trim_cream` keeps its own. `sticker_edge` and `sticker_spiral` keep theirs, and `js/props-finds.js` lays the coloured disc between them.
- The game pushes each corner of the ink hull a full line width along its normal on the screen, at its own depth. Where a surface is hollow toward the player the hull folds over and shows as a black slit or dashes, so such faces carry no ink: the front of the bell's waist, the inside of the root's coil and of the bow's loops, the rolled corner of the map. Check any change in third person, where the line is widest for the size of the find.
- Rooms, dots, stripes, diamonds and Spirals are inlays without ink. The Spiral on the stone and the stone in the Root Key glow.

Use `?debug=1&noassets=kit_item_gets` for the code-built shapes.
