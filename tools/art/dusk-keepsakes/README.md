# Duskwick's keepsakes

From the game root, with Python 3, NumPy and the repository's Node dependencies installed, run

```sh
python3 tools/art/dusk-keepsakes/build.py
```

The generator builds indexed Y-up surfaces in metres, packs them with the shared meshopt kit pipeline (`pack.mjs`) and writes `assets/models/kit_dusk_keepsakes.glb`. No Blender scene or textures are needed.

| Mesh | Keepsake | What it is |
| --- | --- | --- |
| `keep_wick` | `duskwick:k1` | three rounds of cord tipped 18 degrees toward the viewer, a blunt charred end with a light band, a sealed paper belt over the middle |
| `keep_lantern` | `duskwick:k2` | a pleated paper lantern on three hoops, folded from a page of sums, one glued seam |
| `keep_pebble` | `duskwick:k3` | a skipping stone leaning back 66 degrees from the ground: a tree on the water, and under the water an arrow to the tree |
| `keep_hook` | `duskwick:k4` | a brass lamp hook on its darker plate, seen from the side, grown into coral |

Each stands with its foot at the origin and its front toward +Z. The same meshes lie on Duskwick's shores and stand on the shelf in Pip's Nook, so the kit loads with the core files and not with the realm's.

- Keep each mesh at 1,400 triangles or fewer. Triangles that no one can see from above the horizon are left out at the end; `--all` keeps them, to look at a shape from below.
- Ink breaks where two inked pieces meet or a skin folds sharply. So the lantern's top collar slopes and is one skin with the paper, the hook's ball is one skin with the crook, and `bare` leaves the ink out inside the ring, at its foot and in the crease behind the ball.
- Only the coil's outer round and the free end have ink. Between the rounds the paint itself is dark.
- The pebble's three things stand one above the other. Side by side over the wave they were two eyes and a mouth. The rivets are not level for the same reason.
- The build stops when less than 3 cm of air is left between the hook's tip and the coral, as seen from the front and 20 degrees to either side.
- Outdoor light lifts every colour, so the paints in `build.py` are darker than they look in the game.
- The pebble's picture and the lantern's marks lie on the analytic surface (`lift`). Change a body's shape and its marks follow.

Use `?debug=1&noassets=kit_dusk_keepsakes` for the code-built fallback.
