# Interface pictures

Touch icons (Tool, Notes), the two swords, Wenna's leaf, and the edges of six Bestiary cards and Sir Rollo's portrait.
Everything is drawn from code or cut from the pictures the game already had.

| File | Makes |
|---|---|
| `svg/*.svg`, `draw.mjs` | the drawn icons, four times their size |
| `vp8_cell.py` | one cell of a lossy WebP atlas replaced, every visible pixel of the others kept |
| `build.py` | every file in `assets/` |

Rebuild, from the repository's root. Python needs numpy and Pillow with WebP. `fdf0144` is the last commit with the pictures as they were: the
cards, the portrait and the atlas start from those files, never from a file this wrote.

```sh
W=$(mktemp -d)
git archive fdf0144 assets | tar x -C "$W"
node tools/art/ui-pictures/draw.mjs "$W/drawn"
python3 tools/art/ui-pictures/build.py "$W/assets" "$W/drawn" assets
```

Name parts to make only those: `icons sword items leaf rollo cards mushroom`. The lock on a crown is an inline SVG in `styles.css`.
