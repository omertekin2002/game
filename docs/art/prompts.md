# Art prompt log

One row per generated asset (docs/roadmap/bible/art-audio.md §2.3), so a prompt can be rerun later. Raw generations
are never committed; only the processed files under `assets/` are. "Preamble" is the image-prompt preamble of
art-audio.md §1.1, copied exactly; the kind suffix follows it, then the subject, each part separated by a blank line.

| key | step | generator | prompt (full text) | processing commands | date |
|---|---|---|---|---|---|
| <a id="reason_tally"></a>`reason_tally` | S-004 | GPT Sol (Codex `image_gen.imagegen`), 1024² PNG | Preamble<br><br>A single flat motif painted as if inlaid in stone, centred, symmetric where possible, on a plain flat pure magenta (#ff00ff) background, no perspective.<br><br>White chalk tally marks, thirty-seven marks in groups of five (four upright strokes crossed by one diagonal), arranged in neat rows, with a tiny friendly crab doodle beside them, drawn in white chalk lines only, nothing else on the magenta. Palette: #ffffff #3f6fa8 #e8604a. | Magenta key (white-key is wrong for white chalk): alpha = clamp((‖rgb − bg‖ − 30) / 90, 0, 1) with bg the median corner colour, RGB un-premultiplied toward the paint, then RGB set to pure white (chalk; drops the magenta fringe) → `python3 -I tools/slice_sheet.py raw/reason_tally_a.png work/tally/ --alpha 40 --down 8 --grow 14 --min 2000` (one part) → `python3 -I tools/export_sprites.py work/tally work/tally/out part_00=reason_tally:512` → fitted into 256² stretched 1.4× wide (the door quad is 0.5 × 0.7 m), webp q 85, lossless alpha: 12 KB | 2026-11-23 |
| <a id="decal_snow_cradle"></a>`decal_snow_cradle` | S-004 | GPT Sol (Codex `image_gen.imagegen`), 1024² PNG | Preamble<br><br>A single flat motif painted as if inlaid in stone, centred, symmetric where possible, on a plain flat pure magenta (#ff00ff) background, no perspective.<br><br>A small round hollow pressed in soft snow shaped like a cradle, blue shadows inside, seen from directly above. Palette: #ffffff #cfe6ff #9fdcff. | Magenta key as above (white-key is wrong on light blue) → crop the hollow (x 215–795, y 225–805) → Lanczos to 256² → round alpha edge (r 128 px, 8 % soft) → webp q 85: 7 KB | 2026-11-23 |
| <a id="tree_blossom_cluster"></a>`tree_blossom_cluster` | S-009 | GPT Sol (Codex `image_gen.imagegen`), generated near-square and padded with white to 1024² PNG by the generating agent | Preamble<br><br>A single isolated element centred on a plain flat pure white background, soft edges, generous empty margin, no ground shadow, no other objects.<br><br>A round cluster of soft pink and cream five-petal blossoms with a few fresh green leaves, painted loosely, glowing faintly at the centre. Palette: #f6c6d8 #fff1e6 #9cb84a #ffe9a8. | White key limited to the background (the plain one-liner made the cream petals translucent): k = clamp((765 − (r+g+b)) / 60, 0, 1), the near-white pixels (k < 0.5) flood-filled from the corner, that region grown 2 px (5 px max filter), alpha = k inside it and 1 elsewhere, RGB un-premultiplied toward the paint inside it → `python3 -I tools/slice_sheet.py raw/tree_blossom_cluster_a.png work/tbc/ --alpha 40 --down 4 --grow 3 --min 2000` (one part, 880 × 827) → `python3 -I tools/export_sprites.py work/tbc work/tbc/out part_00=tree_blossom_cluster:252` → trimmed, fitted into 252 px (Lanczos) and centred on a 256² transparent canvas, webp q 85: 16 KB | 2026-11-30 |
| <a id="icons_journal"></a>`icons_journal` | S-037b | Gemini 4 Neon in T3 (Antigravity `generate_image`; the fallback generator: GPT Sol's `image_gen.imagegen` was not available through the T3 Codex proxy), 1264 × 848 PNG (its size for a 3:2 ask; 2048 × 1366 was asked) | Preamble<br><br>A grid sheet of 12 separate small game icons, each centred in its own equal cell with wide white gaps between cells, same scale and lighting, plain pure white background. Lay them out as a 6 × 4 grid and use only the first two rows (6 icons per row, the bottom two rows left empty white).<br><br>The twelve objects listed, in that order, left to right then top to bottom: a quill on a list; a satchel; a paw print in a magnifier; an open old book with a spiral; a folded map; a ribboned rosette; a small tree with a speech-leaf; one leaf; two leaves; a rolled letter with a ribbon; a glowing knot; a little film of three frames drawn as leaves. Palette: #8aa83c #c98b4b #5a3e2b #ffd98a. | White key limited to the background (the plain one-liner made the cream paper, the magnifier glass and the film frames translucent, and the sheet's faint cell lines, r+g+b 756–759, joined the icons into five blobs): the near-white pixels (r+g+b ≥ 744) in 4-connected regions of at least 4 px, that region grown 2 px (5 px max filter), alpha = clamp((720 − (r+g+b)) / 60, 0, 1) inside it and 1 elsewhere, RGB un-premultiplied toward the paint inside it; `memories` (the glowing knot, whose cream glow that key kept solid) comes from the plain soft key with the same 45 offset, alpha = clamp((720 − (r+g+b)) / 60, 0, 1) everywhere → `python3 -I tools/slice_sheet.py raw/icons_journal_a.png work/ij/ --alpha 40 --down 4 --grow 3 --min 2000` (12 parts) → `python3 -I tools/export_sprites.py work/ij/ work/ij/out part_00=tab_quests:120 part_01=tab_items:120 part_02=tab_bestiary:120 part_03=tab_lore:120 part_04=tab_map:120 part_05=tab_completion:120 part_06=ask_tree:120 part_07=nudge:120 part_08=answer:120 part_09=letters:120 part_10=memories:120 part_11=replay:120` → `python3 -I tools/pack_atlas.py assets/ui/icons_journal.webp assets/ui/icons_journal.json 128 128 6 tab_quests=work/ij/out/tab_quests.png tab_items=work/ij/out/tab_items.png tab_bestiary=work/ij/out/tab_bestiary.png tab_lore=work/ij/out/tab_lore.png tab_map=work/ij/out/tab_map.png tab_completion=work/ij/out/tab_completion.png ask_tree=work/ij/out/ask_tree.png nudge=work/ij/out/nudge.png answer=work/ij/out/answer.png letters=work/ij/out/letters.png memories=work/ij/out/memories.png replay=work/ij/out/replay.png` (the wider parts shrink to fit their 128² cell) → 768 × 256 webp q 85: 68 KB | 2026-12-03 |
| <a id="ui_journal_cover"></a>`ui_journal_cover` | S-037b | Gemini 4 Neon in T3 (Antigravity `generate_image`, as above), 1264 × 848 PNG; the second generation (the first, from the subject alone, laid the feather across the right page and the pencil up the whole fold, under the journal's text) | Preamble<br><br>A flat painting seen from directly above, filling the whole frame edge to edge, no perspective.<br><br>An open naturalist's field notebook seen flat from directly above, two blank cream pages, a worn leaf-green cloth cover edge around them, a brown owl feather as a bookmark ribbon, a pencil tucked in the spine. Palette: #fdf6e3 #8aa83c #5a3e2b #c98b4b. The two cream pages are completely empty: nothing lies on them. The owl feather bookmark hangs out of the spine past the bottom edge of the book, only its tip showing over the bottom cover edge. The pencil is short and lies inside the centre fold, in the bottom third only. The open book fills the whole frame, the cover edge is thin. | The white paper around the book made transparent (the card shows the book only): the near-white pixels (r+g+b ≥ 700) flood-filled from the four corners, that region grown 1 px (3 px max filter) and blurred (Gaussian r 1.2) for a soft edge, alpha = 1 − it → Lanczos to 1536 × 1024 → webp q 80 (alpha q 90): 62 KB | 2026-12-03 |
| <a id="sandbox_lilac_hd"></a>`sandbox_lilac_hd` | S-029a | procedural (Pillow 12, no image model; debug only: the sandbox realm's slot-0 ground and the test asset of its bundle) | none: seamless value noise on `#b9a6e8` → `#cdbef0` (three octaves, 16², 64² and 256² random grids, each tiled 3 × 3, upscaled bicubic to 768², blurred and centre-cropped so it wraps; weights 0.4 / 0.3 / 0.3, stretched across the two colours) | [the `python3 -I -c` command below](#sandbox_lilac_hd-command), run from the repo root (seeded: it rewrites the same file) → `assets/realms/sandbox/sandbox_lilac_hd.webp`, 256² webp q 90: 3 KB; since the KTX2 terrain, `node tools/encode-ktx2.mjs --only sandbox_lilac_hd --manifest` (reads that webp from git) → `assets/realms/sandbox/sandbox_lilac_hd.ktx2`, 1024² (wrapped linear upscale) UASTC + Zstandard with mips: 291 KB | 2026-12-05 |
| <a id="card_slime"></a>`card_slime` | S-046 | Gemini 4 Neon in T3 (Antigravity `generate_image`, the fallback generator as in S-037b), 1024² PNG | Preamble<br><br>A storybook field-guide painting of one creature in its home, the creature centred and filling 60 % of the frame, soft vignette background of its land, friendly pose.<br><br>A round lime-green jelly slime #8cc63f with a single green leaf on top, big shiny eyes and rosy cheeks, smiling, sitting in short meadow grass with daisies. Palette: #8cc63f #f4e9c4 #ff9f8f #5aaef2. | [the card command below](#cards-command) (Lanczos to 384², webp q 82, method 6): 19 KB | 2026-12-06 |
| <a id="card_mushroom"></a>`card_mushroom` | S-046 | Gemini 4 Neon in T3 (Antigravity `generate_image`, the fallback generator as in S-037b), 1024² PNG | Preamble<br><br>A storybook field-guide painting of one creature in its home, the creature centred and filling 60 % of the frame, soft vignette background of its land, friendly pose.<br><br>A small grumpy mushroom creature with a red cap with cream spots #d9483b, a cream stalk body, frowning eyebrows and stubby feet, standing on mossy woodland floor under ferns. Palette: #d9483b #f4e2c8 #9cc79a #6f5a44. | [the card command below](#cards-command) (Lanczos to 384², webp q 82, method 6): 21 KB | 2026-12-06 |
| <a id="card_bat"></a>`card_bat` | S-046 | Gemini 4 Neon in T3 (Antigravity `generate_image`, the fallback generator as in S-037b), 1024² PNG | Preamble<br><br>A storybook field-guide painting of one creature in its home, the creature centred and filling 60 % of the frame, soft vignette background of its land, friendly pose.<br><br>A sleepy purple bat #7a5aa8 with big pink-lined ears and soft wings spread, tiny fang, half-closed happy eyes, hanging in front of a misty mountain dusk. Palette: #7a5aa8 #f6b6c8 #e6eef8 #3d4c8f. | [the card command below](#cards-command) (Lanczos to 384², webp q 82, method 6): 26 KB | 2026-12-06 |
| <a id="card_bee"></a>`card_bee` | S-046 | Gemini 4 Neon in T3 (Antigravity `generate_image`, the fallback generator as in S-037b), 1024² PNG | Preamble<br><br>A storybook field-guide painting of one creature in its home, the creature centred and filling 60 % of the frame, soft vignette background of its land, friendly pose.<br><br>A fuzzy round yellow-and-brown striped bee #f2c43a with small white wings and curly antennae, cheerful, hovering over pink and white meadow flowers. Palette: #f2c43a #5a3e2b #f6a6c0 #f4e9c4. | [the card command below](#cards-command) (Lanczos to 384², webp q 82, method 6): 23 KB | 2026-12-06 |
| <a id="card_crab"></a>`card_crab` | S-046 | Gemini 4 Neon in T3 (Antigravity `generate_image`, the fallback generator as in S-037b), 1024² PNG | Preamble<br><br>A storybook field-guide painting of one creature in its home, the creature centred and filling 60 % of the frame, soft vignette background of its land, friendly pose.<br><br>A small orange crab #f08a3c with one big raised claw, eyes on stalks, a determined little grin, on warm sand by gentle surf. Palette: #f08a3c #f6e6c4 #7fd3d0 #ffffff. | [the card command below](#cards-command) (Lanczos to 384², webp q 82, method 6): 11 KB | 2026-12-06 |
| <a id="card_snowpuff"></a>`card_snowpuff` | S-046 | Gemini 4 Neon in T3 (Antigravity `generate_image`, the fallback generator as in S-037b), 1024² PNG | Preamble<br><br>A storybook field-guide painting of one creature in its home, the creature centred and filling 60 % of the frame, soft vignette background of its land, friendly pose.<br><br>A round white snow-cloud puff with a tiny ice crystal crown #9fdcff, puffed cheeks and a cross little frown, floating over snowy peaks. Palette: #ffffff #9fdcff #e6eef8 #5f70bf. | [the card command below](#cards-command) (Lanczos to 384², webp q 82, method 6): 15 KB | 2026-12-06 |
| <a id="card_boss_shroom"></a>`card_boss_shroom` | S-046 | Gemini 4 Neon in T3 (Antigravity `generate_image`, the fallback generator as in S-037b), 1024² PNG | Preamble<br><br>A storybook field-guide painting of one creature in its home, the creature centred and filling 60 % of the frame, soft vignette background of its land, friendly pose.<br><br>Grumble Shroom: a large old mushroom guardian with a purple cap with yellow spots #7a4a8c, a tiny gold crown, a big white moustache and beard, mossy shoulders, grumpy but kind eyes, standing by a fairy ring in deep woods at dusk with three little night-lights. Palette: #7a4a8c #f2c43a #f4e2c8 #9cc79a. | [the card command below](#cards-command) (Lanczos to 384², webp q 82, method 6): 22 KB | 2026-12-06 |
| <a id="card_boss_crab"></a>`card_boss_crab` | S-046 | Gemini 4 Neon in T3 (Antigravity `generate_image`, the fallback generator as in S-037b), 1024² PNG | Preamble<br><br>A storybook field-guide painting of one creature in its home, the creature centred and filling 60 % of the frame, soft vignette background of its land, friendly pose.<br><br>Captain Pinch: a big red crab #d9483b in a small navy pirate captain's hat with an anchor badge, barnacles on the shell, one claw raised in salute, on a rocky shore under a lighthouse. Palette: #d9483b #2f3f6a #f6e6c4 #7fd3d0. | [the card command below](#cards-command) (Lanczos to 384², webp q 82, method 6): 19 KB | 2026-12-06 |
| <a id="card_boss_frost"></a>`card_boss_frost` | S-046 | Gemini 4 Neon in T3 (Antigravity `generate_image`, the fallback generator as in S-037b), 1024² PNG | Preamble<br><br>A storybook field-guide painting of one creature in its home, the creature centred and filling 60 % of the frame, soft vignette background of its land, friendly pose.<br><br>Frostbun: a huge fluffy white rabbit guardian with icicle-tipped ears #ffffff, pale blue ice crystals in the fur #9fdcff, a cross sleepy face with a frosty breath puff, sitting in a snow nest on a mountain summit. Palette: #ffffff #9fdcff #e6eef8 #f6b6c8. | [the card command below](#cards-command) (Lanczos to 384², webp q 82, method 6): 26 KB | 2026-12-06 |

| <a id="wall_stone_hd"></a>`wall_stone_hd` (+ `lo`) | S-051 | Gemini 4 Neon in T3 (Antigravity `generate_image`, the fallback generator: the GPT Sol request through the T3 Codex proxy failed with 429 Too Many Requests), 1024² (a JPEG saved as PNG) | Preamble<br><br>A flat top-down texture swatch filling the whole square edge to edge, even lighting, no perspective, no horizon, no single focal object, no vignette, small repeating detail about one tenth of the image wide, suitable for seamless tiling.<br><br>Rounded soft fieldstones of warm grey and lilac fitted in a wall with pale mortar, gentle moss in a few cracks. Palette: #b8b0b8 #8f8598 #d9d2c3 #8fae6a. | `python3 -I tools/make_seamless.py raw/wall_stone.png work/wall_stone_hd.png --size 1024 --band 0.22`, the same at `--size 512` to `work/wall_stone_hd_lo.png`, then [the kit tile command below](#kit-tiles-command) (the webp one-liner with a light Gaussian blur first: the gouache grain did not fit at q 74 unblurred, and the step's 520 KB core cap needs the sets under 96 / 35 KB): `_hd` blur 1.0 q 74: 94.6 KB; `lo` blur 0.9 q 76: 33.3 KB; 3 × 3 contact checked, no seam | 2026-12-14 |
| <a id="wall_brick_hd"></a>`wall_brick_hd` (+ `lo`) | S-051 | Gemini 4 Neon in T3 (Antigravity `generate_image`, the fallback generator: the GPT Sol request through the T3 Codex proxy failed with 429 Too Many Requests), 1024² (a JPEG saved as PNG) | Preamble<br><br>A flat top-down texture swatch filling the whole square edge to edge, even lighting, no perspective, no horizon, no single focal object, no vignette, small repeating detail about one tenth of the image wide, suitable for seamless tiling.<br><br>Old rounded bricks in warm terracotta and honey colours, uneven soft edges, pale mortar. Palette: #c98b4b #b5674c #e8c89a #6f5a44. | `python3 -I tools/make_seamless.py raw/wall_brick.png work/wall_brick_hd.png --size 1024 --band 0.22`, the same at `--size 512` to `work/wall_brick_hd_lo.png`, then [the kit tile command below](#kit-tiles-command) (the webp one-liner with a light Gaussian blur first: the gouache grain did not fit at q 74 unblurred, and the step's 520 KB core cap needs the sets under 96 / 35 KB): `_hd` blur 0.8 q 74: 93.1 KB; `lo` blur 0.7 q 74: 33.5 KB; 3 × 3 contact checked, no seam | 2026-12-14 |
| <a id="wall_moss_hd"></a>`wall_moss_hd` (+ `lo`) | S-051 | Gemini 4 Neon in T3 (Antigravity `generate_image`, the fallback generator: the GPT Sol request through the T3 Codex proxy failed with 429 Too Many Requests), 1024² (a JPEG saved as PNG) | Preamble<br><br>A flat top-down texture swatch filling the whole square edge to edge, even lighting, no perspective, no horizon, no single focal object, no vignette, small repeating detail about one tenth of the image wide, suitable for seamless tiling.<br><br>Stone floor thickly covered with soft green moss and tiny clover, a few flat stones peeking through. Palette: #6f9a4a #8fae6a #b8b0b8 #4a6a3a. | `python3 -I tools/make_seamless.py raw/wall_moss.png work/wall_moss_hd.png --size 1024 --band 0.22`, the same at `--size 512` to `work/wall_moss_hd_lo.png`, then [the kit tile command below](#kit-tiles-command) (the webp one-liner with a light Gaussian blur first: the gouache grain did not fit at q 74 unblurred, and the step's 520 KB core cap needs the sets under 96 / 35 KB): `_hd` blur 1.0 q 76: 95.2 KB; `lo` blur 0.7 q 74: 33.1 KB; 3 × 3 contact checked, no seam | 2026-12-14 |
| <a id="card_fx_torchflame"></a>`card_fx_torchflame` | S-051 | Gemini 4 Neon in T3 (Antigravity `generate_image`, the fallback generator: the GPT Sol request through the T3 Codex proxy failed with 429 Too Many Requests), 1344 × 756 | Preamble<br><br>A single isolated element centred on a plain flat pure white background, soft edges, generous empty margin, no ground shadow, no other objects. A grid of 6 animation frames of the same element, equal cells, left to right, all six frames in one single row.<br><br>a soft rounded cartoon flame, warm orange and gold, six animation frames of a gentle flicker | white-key one-liner → `raw/torch_a.png`; the six flames were not centred in equal cells, so `process_strip.py`'s grid cut them: `python3 -I tools/slice_sheet.py raw/torch_a.png work/flame/ --alpha 40 --down 4 --grow 3 --min 2000` (six parts) → [the strip command below](#flame-strip-command) (each part trimmed, all scaled by one factor to fit 124 × 252, bottom-aligned and centred in a 128 × 256 frame) → 768 × 256 webp q 85: 27 KB | 2026-12-14 |
| <a id="decal_plate"></a>`decal_plate` | S-051 | Gemini 4 Neon in T3 (Antigravity `generate_image`, the fallback generator: the GPT Sol request through the T3 Codex proxy failed with 429 Too Many Requests), 1024² | Preamble<br><br>A single flat motif painted as if inlaid in stone, centred, symmetric where possible, on a plain pure white background, no perspective.<br><br>a round stone pressure plate with a raised leaf emblem, seen from above. Palette: #d9d2c3 #8fae6a #7fb6c9. | white-key one-liner → `python3 -I tools/slice_sheet.py raw/decal_plate_a.png work/decal/ --alpha 40 --down 4 --grow 3 --min 2000` (one part) → `python3 -I tools/export_sprites.py work/decal/ work/decal/out part_00=decal_plate:252` → webp q 85: 18 KB | 2026-12-14 |
| <a id="icons_items"></a>`icons_items` (row 4) | S-052b | GPT Sol (Codex `image_gen.imagegen`), 1774 × 887 PNG (its size for a wide ask; 2048 × 1366 was asked) | Preamble<br><br>A grid sheet of 8 separate small game icons, each centred in its own equal cell with wide white gaps between cells, same scale and lighting, plain pure white background. Lay them out as a 4 × 2 grid (4 icons per row, two rows), each a single small game icon of one object, bold simple shape readable at 32 pixels, thick soft dark-brown outline, two-tone shading, no shadow.<br><br>The eight objects listed, in that order, left to right then top to bottom: a little brass key with a leaf bow; the Root Key: a brass key whose bow is a twist of tree root curled into a spiral; a folded paper map; the Chime Stone: a smooth round blue-grey pebble with a tiny brass bell set into it and a soft star-shaped glow; a ship's bell, polished #c9a24a; a frilly pink hanky with a rosette, no text; a soft cream hanky with a blue spiral embroidered; a cinnamon bun. Palette: #c9a24a #7fb6c9 #f6a6c0 #c98b4b. | White key limited to the background (the plain one-liner would make the cream hanky and the map's paper translucent): the near-white pixels (r+g+b ≥ 744) connected to the sheet's edge (flood-filled from the corners), that region grown 2 px (5 px max filter), alpha = clamp((720 − (r+g+b)) / 60, 0, 1) inside it and 1 elsewhere, RGB un-premultiplied toward the paint inside it → `python3 -I tools/slice_sheet.py raw/icons_items_r4_a.png work/ii/ --alpha 40 --down 4 --grow 3 --min 2000` (8 parts) → `python3 -I tools/export_sprites.py work/ii work/ii/out part_00=key_small:120 part_01=key_boss:120 part_02=map_dungeon:120 part_03=compass:120 part_04=ships_bell:120 part_05=hanky_miso:120 part_06=hanky_shellby:120 part_07=bun:120` → `python3 -I tools/pack_atlas.py assets/ui/icons_items.webp assets/ui/icons_items.json 128 128 8 key_small=work/ii/out/key_small.png key_boss=work/ii/out/key_boss.png map_dungeon=work/ii/out/map_dungeon.png compass=work/ii/out/compass.png ships_bell=work/ii/out/ships_bell.png hanky_miso=work/ii/out/hanky_miso.png hanky_shellby=work/ii/out/hanky_shellby.png bun=work/ii/out/bun.png` (the first row of the sheet; later rows use `--append assets/ui/icons_items.json`) → 1024 × 128 webp q 85: 46 KB | 2026-12-14 |
| <a id="nook_window"></a>`nook_window` | S-056b | GPT Sol (Codex `image_gen.imagegen`), 1254² PNG (its size for a 1024² ask) | Preamble<br><br>A single isolated element centred on a plain flat pure white background, soft edges, generous empty margin, no ground shadow, no other objects.<br><br>A forest path seen through a round knot-hole window in a tree's root, warm daylight, soft ferns, a little sign post far away, no characters. Palette: #8aa83c #ffe7a0 #6e4526 #bfe4f7.<br><br>1024 × 1024 PNG. Keep the entire circular knot-hole window inside the canvas on white. The path and ferns are visible inside the aperture. The distant signpost has no lettering. The supplied loading art is a palette and brushwork reference only. | no keying: cropped to the inside of the painted rim (936 px round (611, 642)), Lanczos to 512², `#6e4526` outside the window's circle, Gaussian blur 0.5 px (for the step's 90 KB of precache), webp q 82: 33.6 KB; [the command](#nook-window-command) | 2026-12-22 |
| <a id="nook_window_night"></a>`nook_window_night` | S-056b | GPT Sol (Codex `image_gen.imagegen`), 1254² PNG (its size for a 1024² ask), an edit of `nook_window` | Preamble<br><br>A single isolated element centred on a plain flat pure white background, soft edges, generous empty margin, no ground shadow, no other objects.<br><br>A forest path seen through a round knot-hole window in a tree's root, at night under a deep blue sky with a few soft stars and fireflies. Palette: #1c2a63 #3d4c8f #ffd98a #6e4526.<br><br>1024 × 1024 PNG. Repaint only lighting and time of day of the attached daylight window. Preserve the exact composition, aperture, white outside, ferns, blank signpost, stones and path. | no keying: cropped to the inside of the painted rim (936 px round (611, 642)), Lanczos to 512², `#6e4526` outside the window's circle, Gaussian blur 0.5 px (for the step's 90 KB of precache), webp q 82: 32.7 KB; [the command](#nook-window-command) | 2026-12-22 |
| <a id="icons_items-row1"></a>`icons_items` (row 1, tools) | S-057 | GPT Sol (Codex `image_gen.imagegen`), 1536 × 1024 PNG (its size; 2048 × 1366 was asked) | Preamble<br><br>A grid sheet of 8 separate small game icons, each centred in its own equal cell with wide white gaps between cells, same scale and lighting, plain pure white background.<br><br>round green bud lamp glowing gold #ffd98a; a broad curled leaf #9cb84a with a twig grip; a small sea-green bell #3fa79a with a shell clapper; a purple thistle head #8a5a9c on a coil of twine; a round brass lens #c9a24a with a sunburst glint; a pair of brown digging mitts #8a5a3c with pale claws; a leaf whistle #8be07a with three tiny stars; a wooden Y-sling with a glowing ember seed #e66f4f. Palette: #ffd98a #9cb84a #3fa79a #8a5a9c.<br><br>2048 × 1366 PNG. Exactly two rows, four separate icons per row. First four listed objects go left to right on top, remaining four left to right below. Make the pair of mitts touch each other and make the three tiny stars meet the leaf whistle so each icon is a single cluster. Wide clear white gaps, no artwork touching adjacent cells. No cell outlines or captions. Existing atlas is for icon rendering style only. | The background-only white key of row 4 (above), plus the six holes through the ropes, loops and the sling's band (each the connected region of r+g+b ≥ 700 round a point picked in it; the lens's white glint stays) → `python3 -I tools/slice_sheet.py keyed.png parts/ --alpha 40 --down 4 --grow 3 --min 2000` (8 parts) → `python3 -I tools/export_sprites.py parts out part_00=lantern:120 part_01=glider:120 part_02=tide_bell:120 part_03=hook:120 part_04=sunglass:120 part_05=mitts:120 part_06=starsong:120 part_07=sling:120` → `python3 -I tools/pack_atlas.py assets/ui/icons_items.webp assets/ui/icons_items.json 128 128 8 --append assets/ui/icons_items.json lantern=out/lantern.png glider=out/glider.png tide_bell=out/tide_bell.png hook=out/hook.png sunglass=out/sunglass.png mitts=out/mitts.png starsong=out/starsong.png sling=out/sling.png` → 1024 × 256 webp q 85: 88 KB (row 4's cells stay in place) | 2026-12-22 |
| <a id="card_dimling"></a>`card_dimling` | S-058 | GPT Sol (Codex `image_gen.imagegen`), 1254² PNG; the third generation: the first gave it hands and feet, the second and third repainted that image with the second prompt | First: Preamble<br><br>A storybook field-guide painting of one creature in its home, the creature centred and filling 60 % of the frame, soft vignette background of its land, friendly pose.<br><br>a shy lilac-grey wisp shaped like a soft teardrop, round pale face with two dot eyes, a little unlit candle wick on its head, peeking out of the dark with a lantern glow touching it, in a dark root tunnel lit by a single glowbud. Palette: #8a5a3c #ffcf7a #9cb84a #3a2a20.<br><br>1024 × 1024 PNG. The character is a shy little living light with a solid pear-like teardrop silhouette and a tiny wick on the pointed top, with no ghost tail, shroud, spectral transparency or resemblance to a spirit of the dead. Attached card is only a rendering and framing reference.<br><br>Then: Preamble<br><br>A storybook field-guide painting of one creature in its home, the creature centred and filling 60 % of the frame, soft vignette background of its land, friendly pose.<br><br>Repaint only the Dimling in the supplied finished painting. Match its wood grain, dark tunnel, single glowing hanging glowbud, warm lighting, peeking position behind the root on the right, and soft vignette on cream. The Dimling is a tiny living light creature, about 60 cm tall. Its opaque, round lilac-grey body (#b9b3d6) is an upside-down teardrop: broadly domed at the top, narrowing DOWN and slightly back into a short soft rounded tail. It has no arms, hands, legs or feet. Leave a clearly visible gap below the whole creature and paint a faint soft shadow on the ground beneath it. Its round pale face disc (#ece8ff) has exactly two small dot eyes (#2a2440). A very tiny UNLIT candle-wick tuft (#8a86b0) sits on top of the smooth rounded dome. It peeks timidly by floating sideways from behind the root. Make it feel like a solid friendly floating candle creature, with warm reflected light from the glowbud. Avoid a ghost, spirit, shroud, eerie glow or transparency. Palette: #8a5a3c #ffcf7a #9cb84a #3a2a20. Square PNG, aim for 1024 × 1024.<br><br>Shape correction for this edit: round the upper outline into a broad hemispherical dome like the top of an egg, widest near the height of the eyes, with the tiny wick protruding from the middle of the round dome. Then narrow more quickly beneath the face to a soft little tapered tip that curves subtly back toward the right-hand root. The top should be much wider and rounder than the bottom. Keep the hover gap, soft shadow and all background elements exactly where they are. | [the card command below](#cards-command) (Lanczos to 384², webp q 82, method 6): 15 KB | 2026-12-22 |
| <a id="wall_rootwood_hd"></a>`wall_rootwood_hd` (+ `lo`) | S-062 | GPT Sol (Codex `image_gen.imagegen`), 1254² PNG (its size for a 1024² ask) | Preamble<br><br>A flat top-down texture swatch filling the whole square edge to edge, even lighting, no perspective, no horizon, no single focal object, no vignette, small repeating detail about one tenth of the image wide, suitable for seamless tiling.<br><br>Packed warm brown earth threaded with smooth twisting tree roots, a few small pebbles and pale rootlets. Palette: #8a5a3c #6f4a32 #c98b4b #3a2a20.<br><br>1024 × 1024 PNG. Small uniformly distributed roots and pebbles at the material scale of the reference swatches. No directional light gradient or dominant root. Existing tiles are examples of scale and detail only. | `python3 -I tools/make_seamless.py raw/wall_rootwood_hd.png work/wall_rootwood_hd.png --size 1024 --band 0.22`, the same at `--size 512` to `work/wall_rootwood_hd_lo.png`, then [the root tiles command below](#root-tiles-command) (the light above luma 0.6 pressed to a third, because the seam blend doubled some pebbles' highlights; webp at the highest quality that fits): `_hd` q 76: 101.9 KB; `lo` q 76: 37.5 KB; 3 × 3 contact and a 22 m wall in the game checked, no seam | 2026-12-23 |
| <a id="wall_glowroot_hd"></a>`wall_glowroot_hd` (+ `lo`) | S-062 | GPT Sol (Codex `image_gen.imagegen`), 1254² PNG (its size for a 1024² ask), an edit of `wall_rootwood_hd` | Preamble<br><br>A flat top-down texture swatch filling the whole square edge to edge, even lighting, no perspective, no horizon, no single focal object, no vignette, small repeating detail about one tenth of the image wide, suitable for seamless tiling.<br><br>Smooth tree roots woven together with thin veins of soft golden light running along them, dark warm earth between. Palette: #6f4a32 #ffcf7a #ffe9a8 #3a2a20.<br><br>1024 × 1024 PNG. Preserve the framing, root paths, scale and layout of the supplied rootwood tile. Deepen the warm tones of the dirt, pebbles and roots so that only the narrow golden veins are bright enough to be emissive. Even distribution and minimal bloom. | `python3 -I tools/make_seamless.py raw/wall_glowroot_hd.png work/wall_glowroot_hd.png --size 1024 --band 0.22`, the same at `--size 512` to `work/wall_glowroot_hd_lo.png`, then [the root tiles command below](#root-tiles-command) (painted dark: only 0.3 % of it was over luma 0.7, the glow's threshold, and that in specks. So the veins are found by colour in the raw painting, 2 px wider, lifted to `#ffdb8a`, and everything else is held under luma 0.5: over 0.7 are the veins and only they; webp as above): `_hd` q 78: 105.9 KB; `lo` q 76: 38.2 KB; checked as above | 2026-12-23 |
| <a id="decal_glowbud_door"></a>`decal_glowbud_door` | S-062 | GPT Sol (Codex `image_gen.imagegen`), 1254² PNG (its size for a 1024² ask) | Preamble<br><br>A single flat motif painted as if inlaid in stone, centred, symmetric where possible, on a plain pure white background, no perspective.<br><br>A round wooden door made of curled roots with a big closed flower bud at its centre, petals tight shut. Palette: #8a5a3c #9cb84a #ffd98a.<br><br>1024 × 1024 PNG. Completely flat uninterrupted white outside the motif, no ground shadow, keep generous white margin around the entire door. | white-key one-liner → `raw/decal_glowbud_door_a.png` → `python3 -I tools/slice_sheet.py raw/decal_glowbud_door_a.png work/door/ --alpha 40 --down 4 --grow 3 --min 2000` (one part, 1138 × 1150) → `python3 -I tools/export_sprites.py work/door/ work/door/out part_00=decal_glowbud_door:504` → 503 × 508, webp at the highest quality from 85 down that fits 40 KB: 39.0 KB | 2026-12-23 |
| <a id="portrait_rollo"></a>`portrait_rollo` | S-062 | GPT Sol (Codex `image_gen.imagegen`), 1254² PNG (its size for a 1024² ask) | Preamble<br><br>Head-and-shoulders character portrait, three-quarter view facing left, friendly expression, soft round background disc in the palette's light colour fading to white at the edges, centred, the character fills 70 % of the height.<br><br>Sir Rollo, a big gentle slate-blue pill-bug with cream-edged armour bands, tiny feelers and a little red plume like a knight's, a sleepy relieved smile. Palette: #5d7391 #f1e4c3 #c9b9a0 #c2563f.<br><br>1024 × 1024 PNG. Give the actual pill-bug a low rounded toy-like body and broad curved slate-blue shell segments, each edged in cream, with a short curled red plume behind its tiny feelers. No separate metal helmet. The attached card is a rendering reference only. | Lanczos to 512², webp q 82, method 6: 21.7 KB | 2026-12-23 |
| <a id="ref-boss_rollo"></a>`docs/art/ref/boss_rollo.webp` | S-062 | GPT Sol (Codex `image_gen.imagegen`), 1774 × 887 PNG (its size for a 2048 × 1024 ask) | Preamble<br><br>Character turnaround sheet: front, three-quarter, side and back views of the same character standing in a neutral pose, evenly spaced on one row, same scale, plain white background, flat even lighting.<br><br>Sir Rollo, a big gentle slate-blue pill-bug with cream-edged armour bands, tiny feelers and a little red plume like a knight's, a sleepy relieved smile. Palette: #5d7391 #f1e4c3 #c9b9a0 #c2563f.<br><br>2048 × 1024 PNG. Reproduce the identical character from the portrait. Four full-body angles in one row in the order specified, with ample white around each. Same shell segmentation, stubby feet, cream feelers, swept curled red plume and sleepy face. No labels, guides, dividers, ground or added features. | Lanczos to 1600 × 800, webp q 80, method 6: 65 KB; docs only, never shipped | 2026-12-23 |
| <a id="card_boss_rollo"></a>`card_boss_rollo` | S-062 | GPT Sol (Codex `image_gen.imagegen`), 1254² PNG (its size for a 1024² ask) | Preamble<br><br>A storybook field-guide painting of one creature in its home, the creature centred and filling 60 % of the frame, soft vignette background of its land, friendly pose.<br><br>a big gentle slate-blue pill-bug with cream-edged armour bands, tiny feelers and a little red plume like a knight's, in a root tunnel lit by lanterns. Palette: #5d7391 #f1e4c3 #ffcf7a #8a5a3c.<br><br>1024 × 1024 PNG. The attached portrait is the exact character design: preserve the sleepy smiling face, warm cream feelers, stubby feet, swept curled red plume and overlapping slate-blue shell with cream bands. Keep the blue shell blue in warm tunnel light. Frame the whole body with breathing room. | [the card command below](#cards-command) (Lanczos to 384², webp q 82, method 6): 23.7 KB | 2026-12-23 |
| <a id="load_under_roots"></a>`load_under_roots` (+ `lo`) | S-062 | GPT Sol (Codex `image_gen.imagegen`), 1672 × 941 PNG (its size for a wide ask) | Preamble<br><br>A wide painted landscape vista, cinematic composition with a clear focal landmark on a third line, soft depth haze, room at the bottom fifth for a line of text (keep it calm and empty).<br><br>A warm underground tunnel of woven tree roots lit by small glowing buds, a narrow stair curling down into golden light, a tiny round door at the bottom. Palette: #8a5a3c #ffcf7a #9cb84a #3a2a20.<br><br>PNG at 16:9, aim for 1792 × 1008. No lettering or characters. The loading image is a brushwork reference only. | cropped to 16:9 from its top left (a pixel or two), Lanczos to 1600 × 900, webp q 80, method 6: 176.5 KB; the `lo` to 960 × 540: 67.2 KB | 2026-12-23 |
| <a id="fx_drip"></a>`fx_drip` | S-062 | GPT Sol (Codex `image_gen.imagegen`), 1774 × 887 PNG (its size for a wide ask) | Preamble<br><br>A single isolated element centred on a plain flat pure white background, soft edges, generous empty margin, no ground shadow, no other objects. A grid of 8 animation frames of the same element, equal cells, left to right then top to bottom.<br><br>a single water drop falling and a tiny gold splash ring, eight animation frames<br><br>1024 × 512 PNG. Use one horizontal row of eight equal, invisible cells. Exactly eight isolated marks at even horizontal intervals, one per cell. The first five cells each have one blue-gold water drop, starting high in the first cell and progressively falling lower and stretching slightly toward the fifth. The last three cells each show one small gold splash ring, progressively widening and fading. No additional droplets, no visible grid lines or marks. Pure white canvas. | the eight marks were not centred in equal cells, so [the drip cells command below](#drip-cells-command) cuts them into 300 × 400 cells first (white key; the drops' white glints stay opaque; the rings, painted as pale cream haze, take `#ffd682`) → `python3 -I tools/process_strip.py work/drip_cells.png work/drip.png --fw 300 --fh 400 --frames 8 --height 60 --alpha 40` → each 40 × 64 frame centred in 64 × 64, webp q 85: 4.6 KB | 2026-12-23 |
| <a id="duskwick_palmgrass_hd"></a>`duskwick_palmgrass_hd` (+ `lo`) | S-085 | Gemini (Antigravity `generate_image`), 1024² PNG | Preamble<br><br>A flat top-down texture swatch filling the whole square edge to edge, even lighting, no perspective, no horizon, no single focal object, no vignette, small repeating detail about one tenth of the image wide, suitable for seamless tiling.<br><br>Short soft tropical grass with a few fallen palm fronds and tiny orange flowers. Palette: #6fa04a #9cc85a #f2b45a #3fa79a. | `python3 -I tools/quilt_tile.py raw/duskwick_palmgrass.png work/duskwick_palmgrass.png` (make_seamless ran its teal patches together in the corners, seen again every 7 m) → [the ground tiles command below](#ground-tiles-command): q 82, 89.6 KB; `lo` 32.7 KB | 2026-12-23 |
| <a id="duskwick_jungle_hd"></a>`duskwick_jungle_hd` (+ `lo`) | S-085 | Gemini (Antigravity `generate_image`), 1024² PNG | Preamble<br><br>A flat top-down texture swatch filling the whole square edge to edge, even lighting, no perspective, no horizon, no single focal object, no vignette, small repeating detail about one tenth of the image wide, suitable for seamless tiling.<br><br>Shady jungle floor of broad dark leaves, ferns and fallen coconut husks. Palette: #3f6a4a #2f4a3a #8a6a3c #3fa79a. | `python3 -I tools/quilt_tile.py raw/duskwick_jungle.png work/duskwick_jungle.png` (the painting repeats 2 × 2 inside itself: make_seamless added each thing to its own copy, rows of glaring coconuts) → [the ground tiles command below](#ground-tiles-command): blur 0.6 px, q 74, 104.3 KB; `lo` 39.0 KB | 2026-12-23 |
| <a id="duskwick_blossom_hd"></a>`duskwick_blossom_hd` (+ `lo`) | S-085 | Gemini (Antigravity `generate_image`), 1024² PNG | Preamble<br><br>A flat top-down texture swatch filling the whole square edge to edge, even lighting, no perspective, no horizon, no single focal object, no vignette, small repeating detail about one tenth of the image wide, suitable for seamless tiling.<br><br>Low turf covered with coral-pink and gold tropical blossoms. Palette: #ff8f7a #f2b45a #6fa04a #fff1e6. | `python3 -I tools/quilt_tile.py raw/duskwick_blossom.png work/duskwick_blossom.png` (make_seamless left ghosts of flowers along the edges) → [the ground tiles command below](#ground-tiles-command): q 76, 103.9 KB; `lo` 38.6 KB | 2026-12-23 |
| <a id="duskwick_goldsand_hd"></a>`duskwick_goldsand_hd` (+ `lo`) | S-085 | GPT Sol (Codex `image_gen.imagegen`), 1254 × 1254 PNG | Preamble<br><br>A flat top-down texture swatch filling the whole square edge to edge, even lighting, no perspective, no horizon, no single focal object, no vignette, small repeating detail about one tenth of the image wide, suitable for seamless tiling.<br><br>Swirled black and gold volcanic sand with tiny shell fragments. Palette: #2b2238 #f2b45a #8a7458 #fff1e6.<br><br>1024 × 1024 PNG for seamless terrain. Interpret swirled as small even gently bowed ripple marks at the scale of sand grains, never a spiral. No concentric marks, large waves, ridges, dark islands, prominent shells or standout repeated motif. Tiny shell crumbs are the size of sand flecks. Volcanic near-black purple-brown and muted gold intermix everywhere evenly under flat lighting. | `python3 -I tools/make_seamless.py raw/duskwick_goldsand.png work/duskwick_goldsand.png --size 1024 --band 0.22` → [the ground tiles command below](#ground-tiles-command): blur 1 px, q 76, 108.6 KB; `lo` 38.5 KB | 2026-12-23 |
| <a id="duskwick_coral_hd"></a>`duskwick_coral_hd` (+ `lo`) | S-085 | GPT Sol (Codex `image_gen.imagegen`), 1254 × 1254 PNG | Preamble<br><br>A flat top-down texture swatch filling the whole square edge to edge, even lighting, no perspective, no horizon, no single focal object, no vignette, small repeating detail about one tenth of the image wide, suitable for seamless tiling.<br><br>Pale coral rubble and bleached-pink coral pebbles on sand, soft and rounded. Palette: #f6d6c8 #ff8f7a #f2e6d6 #c9a48a.<br><br>1024 × 1024 PNG. Pale coral sand dominates. Tiny worn coral crumbs and rounded pebbles scattered evenly at a fine scale, low contrast, with even color and detail density from corner to corner. All coral fragments are short rounded chips with occasional chalky pores. No branching coral, roots, tendrils, diagonal bands, cast shadows or large clusters. | `python3 -I tools/make_seamless.py raw/duskwick_coral.png work/duskwick_coral.png --size 1024 --band 0.22` → [the ground tiles command below](#ground-tiles-command): q 78, 101.9 KB; `lo` 38.7 KB | 2026-12-23 |
| <a id="duskwick_redearth_hd"></a>`duskwick_redearth_hd` (+ `lo`) | S-085 | GPT Sol (Codex `image_gen.imagegen`), 1254 × 1254 PNG | Preamble<br><br>A flat top-down texture swatch filling the whole square edge to edge, even lighting, no perspective, no horizon, no single focal object, no vignette, small repeating detail about one tenth of the image wide, suitable for seamless tiling.<br><br>Warm red-orange packed earth path with small round stones. Palette: #b5674c #c98b4b #8a5a3c #e8c89a.<br><br>1024 × 1024 PNG. Packed red earth fills the whole square uniformly. Keep the rounded stones tiny, low contrast, dispersed and evenly sized. Avoid large marks, bands, stone clusters, directional streaks and changes in brightness across the tile. Use the attached terrain swatch only as a reference for brushwork and the scale of fine detail. | `python3 -I tools/make_seamless.py raw/duskwick_redearth.png work/duskwick_redearth.png --size 1024 --band 0.22` → [the ground tiles command below](#ground-tiles-command): q 82, 61.4 KB; `lo` 17.2 KB | 2026-12-23 |
| <a id="duskwick_basalt_hd"></a>`duskwick_basalt_hd` (+ `lo`) | S-085 | Gemini (Antigravity `generate_image`), 1024² PNG | Preamble<br><br>A flat top-down texture swatch filling the whole square edge to edge, even lighting, no perspective, no horizon, no single focal object, no vignette, small repeating detail about one tenth of the image wide, suitable for seamless tiling.<br><br>Dark warm purple-brown volcanic rock with rounded bubbles and gold lichen spots. Palette: #3b3040 #5a4a5a #f2b45a #2b2238. | `python3 -I tools/quilt_tile.py raw/duskwick_basalt.png work/duskwick_basalt.png` (its lichen came out in one knot) → [the ground tiles command below](#ground-tiles-command): q 82, 102.1 KB; `lo` 39.9 KB | 2026-12-23 |
| <a id="duskwick_cliff_hd"></a>`duskwick_cliff_hd` (+ `lo`) | S-085 | Gemini (Antigravity `generate_image`), 1024² PNG | Preamble<br><br>A flat top-down texture swatch filling the whole square edge to edge, even lighting, no perspective, no horizon, no single focal object, no vignette, small repeating detail about one tenth of the image wide, suitable for seamless tiling.<br><br>Layered dark volcanic cliff face with warm gold bands and hanging vines, seen straight on. Palette: #3b3040 #6a5068 #f2b45a #3fa79a. | `python3 -I tools/quilt_tile.py raw/duskwick_cliff.png work/duskwick_cliff.png --rows --even 0.5` (the painting repeats inside itself, as the jungle does) → [the ground tiles command below](#ground-tiles-command): q 74, 110.0 KB; `lo` 39.2 KB | 2026-12-23 |
| <a id="duskwick_card_palmfrond"></a>`duskwick_card_palmfrond` | S-085 | GPT Sol (Codex `image_gen.imagegen`), 1774 × 887 PNG | Preamble<br><br>A grid sheet of 4 separate small game icons, each centred in its own equal cell with wide white gaps between cells, same scale and lighting, plain pure white background.<br><br>four low ground plants: a palm sprout, a single fallen palm frond tip, a tuft of beach grass, a coral-pink flower cluster. Palette: #6fa04a #9cc85a #ff8f7a #f2b45a.<br><br>1024 × 512 PNG, landscape 2:1. Exactly four equal cells in a single horizontal row, in the order given. These are low foliage billboards seen from the side, so show each whole plant with a crisp, coherent silhouette, no dirt or roots. The sprout is upright, the loose frond is broad and arched, the grass is narrow-bladed, and the flower cluster reads as coral pink. Keep all forms well within their cells on pure #ffffff without gridlines or shadows. | [the land cards command below](#land-cards-command): the four plants keyed at their ink, one scale, 2 × 2 cells of 512 × 256, webp q 85: 88.3 KB | 2026-12-23 |
| <a id="duskwick_card_lagoonglow"></a>`duskwick_card_lagoonglow` | S-085 | GPT Sol (Codex `image_gen.imagegen`), 1254 × 1254 PNG | Preamble<br><br>A single isolated element centred on a plain flat pure white background, soft edges, generous empty margin, no ground shadow, no other objects.<br><br>a soft ring of tiny teal glowing specks on water, seen from above. Palette: #7be0c8 #3fa79a.<br><br>1024 × 1024 PNG. Use teal pigment bright enough to survive white keying. Depict water only with the position of the specks and a couple of subtle diffuse traces of light. Leave the rest flat #ffffff, including the centre and corners. No outline, dark backing or rendered water plane. | [the land cards command below](#land-cards-command) (no ink to key at: its colour is its alpha, the white cores closed again): 40.0 KB | 2026-12-23 |
| <a id="duskwick_card_moth"></a>`duskwick_card_moth` | S-085 | GPT Sol (Codex `image_gen.imagegen`), 2172 × 724 PNG | Preamble<br><br>A single isolated element centred on a plain flat pure white background, soft edges, generous empty margin, no ground shadow, no other objects.<br><br>a small round cream moth with soft gold-dotted wings, four frames of wing flutter. Palette: #f6efe0 #c9a24a #ffd98a.<br><br>A grid of 4 animation frames of the same element, equal cells, left to right then top to bottom. Compose exactly four moths on one horizontal strip, no cell borders, one complete moth per cell, 1024 × 256 PNG. Hold the tiny round cream torso and antennae steady at the same size and altitude across the strip. Change only the angle of the same gold-dotted wings: lifted, open, lowered, half open. Friendly moth, clean silhouette, pure flat white outside. | one wing crosses its cell's edge, so not `process_strip.py`: [the land cards command below](#land-cards-command) cuts at the gaps and lays each body on its frame's middle, four 256² frames: 52.6 KB | 2026-12-23 |
| <a id="duskwick_card_steam"></a>`duskwick_card_steam` | S-085 | GPT Sol (Codex `image_gen.imagegen`), 1254 × 1254 PNG | Preamble<br><br>A single isolated element centred on a plain flat pure white background, soft edges, generous empty margin, no ground shadow, no other objects.<br><br>a soft rising curl of white steam, fading at the top<br><br>1024 × 1024 PNG. Duskwick palette anchors #2b2238 #f2b45a #ff8f7a #3fa79a inform the warm peach tint only. Use a pale lilac-peach interior to preserve the white steam shape through white keying. A single slender vertical gentle curl with feathered contours. Unmarked flat white exterior, no ink outline, no scene. | [the land cards command below](#land-cards-command) (as the glow; the hollows a white key leaves in it are filled): 26.2 KB | 2026-12-23 |
| <a id="duskwick_card_lantern_string"></a>`duskwick_card_lantern_string` | S-085 | GPT Sol (Codex `image_gen.imagegen`), 2172 × 724 PNG | Preamble<br><br>A single isolated element centred on a plain flat pure white background, soft edges, generous empty margin, no ground shadow, no other objects.<br><br>a drooping string of small round paper lanterns glowing warm gold, seen from the side<br><br>1024 × 256 PNG. Palette: #2b2238 #f2b45a #ff8f7a #3fa79a. One gently sagging thin cord with evenly spaced small round golden paper lanterns attached to it, in a short shallow arc. Retain both cord ends and every lantern fully within the canvas. Plain #ffffff exterior and no scenery or visible supports. | [the land cards command below](#land-cards-command): 49.5 KB | 2026-12-23 |
| <a id="duskwick_fan_card"></a>`duskwick_fan_card` | S-085 | GPT Sol (Codex `image_gen.imagegen`), 1254 × 1254 PNG | Preamble<br><br>A single isolated element centred on a plain flat pure white background, soft edges, generous empty margin, no ground shadow, no other objects.<br><br>a single huge pink sea-fan coral seen face-on, delicate branching lattice of fronds, pale tips, painterly, transparent background. Palette: #ff8f7a #ffd0c0 #c8604f #efe3c8.<br><br>1024 × 1024 PNG. A single broad sea-fan lattice in one plane, viewed exactly face-on, on a short thick stalk. Organic branched fan silhouette, broad and airy, with pale rounded tips and clear transparent openings between the branches. Use true transparent alpha for the backdrop and openings in place of the white card convention. No water, seabed, terrace or cast shadow.<br><br>Important framing: the coral extends across only the central 72% of the square in width and height, with visibly clear 14% margins on all four sides. Delicate branching with thin secondary fronds finer than the main branches. Use the pure opaque white background convention for this generation, including every hole in the lattice. Background will be keyed downstream. | [the land cards command below](#land-cards-command): the holes of the lattice keyed too, webp q 62, alpha q 30: 130.1 KB | 2026-12-23 |
| <a id="load_duskwick"></a>`load_duskwick` (+ `lo`) | S-085 | GPT Sol (Codex `image_gen.imagegen`), 1659 × 948 PNG | Preamble<br><br>A wide painted landscape vista, cinematic composition with a clear focal landmark on a third line, soft depth haze, room at the bottom fifth for a line of text (keep it calm and empty).<br><br>Dusk over a small warm palm island: wooden stilt houses with round lit windows over a calm lagoon, strings of little lanterns, black-and-gold sand, coral shrubs, and on a headland a tall pale stone lamp tower with a dark lamp at its top. Palette: #2b2238 #f2b45a #ff8f7a #3fa79a.<br><br>1792 × 1024 PNG. The scene is seen from near the water at a small adventurer's eye level. A calm blue-lilac dusk and companionable amber pools of light. Keep the distinct silhouette of the tall warm stone tower and its unlit top clear against the sky. | [the loading card and map command below](#land-card-map-command): cropped to 16:9 from the bottom, Lanczos to 1600 × 900, webp q 80: 151.9 KB; the `lo` 960 × 540: 66.4 KB | 2026-12-23 |
| <a id="map_duskwick"></a>`map_duskwick` | S-085 | GPT Sol (Codex `image_gen.imagegen`), 1254 × 1254 PNG | Preamble<br><br>A hand-painted storybook map of one island seen from directly above, parchment-coloured sea around it, soft painted terrain colours, small painted icons of landmarks only, no lettering, no compass rose, no grid.<br><br>A ring-shaped palm island with a lagoon opening to the south, stilt houses on the lagoon, a headland tower in the north-east, black sand beaches. Palette: #2b2238 #f2b45a #ff8f7a #3fa79a.<br><br>1024 × 1024 PNG. North is up. Show one continuous horseshoe-shaped island open at the bottom, with stilt houses near the southern lagoon entrance. The north-east headland carries one pale tower. Small cues for western chimneys and an eastern coral fan. Leave space around the entire shoreline. Include no labels, route lines, map pins, border or compass. Use a strict overhead orthographic plan like a cartographic terrain painting. Draw a flat coast outline, thin sand bands and flat shapes of tree crowns viewed straight down. Show only roofs of the stilt houses and only a circular roof and base for the tower. No front walls, vertical heights, horizon, reflections, tilted objects or three-quarter perspective. Keep landmark icons small. | the painting is a free picture of the isle, so its pieces are laid out on the real one: `bun tools/maps/geometry.mjs duskwick work/duskwick.json` → `python3 -I tools/maps/duskwick.py raw/map_duskwick.png work/duskwick.json map_out.png` → [the command below](#land-card-map-command), webp q 82: 100.2 KB. Run all three again when the ground, a path or a deck moves (`tests/assets.test.js` compares the map with the land) | 2026-12-23 |
| <a id="ui_chart_world"></a>`ui_chart_world` | S-080 | GPT Sol (Codex `image_gen.imagegen`), 1659 × 948 PNG (its size; 1792 × 1024 was asked) | Preamble<br><br>A hand-painted storybook map of one island seen from directly above, parchment-coloured sea around it, soft painted terrain colours, small painted icons of landmarks only, no lettering, no compass rose, no grid.<br><br>An old hand-painted sea chart on parchment, a small island with a great tree in the middle, little painted islands around it on a turquoise sea (a palm isle with a stone tower to the south-south-east, a pine isle to the north-north-west, a rocky isle with a sea arch to the east-south-east, a hill isle with three windmills to the west-south-west, a volcano shaped like a teakettle to the east-north-east, a pale desert isle to the south-south-west), shallow glassy reefs to the south, a floating sky isle drawn in the north-east corner, a compass rose made of a spiral, no text.<br><br>1792 × 1024 PNG. Specific world chart exception to the single-island convention: show the islands at these normalized canvas centres measured from the upper-left corner: Great Tree (50%,52%); palm tower (56.6%,82%); pine (43.1%,17%); sea arch (78.1%,64%); three mills (20.6%,65%); reef (50%,90%); kettle (84.4%,36%); desert (35%,93%); sky isle (73.8%,12%). Keep the individual islands small and clearly separated with open water. One small decorative spiral in the far upper-left. Palette: #efe3c8 #3fa79a #6f8f3a #c98b4b. | Lanczos to 1600 × 1000 (from 1.75 : 1 to 1.6 : 1: 9 % taller, which the isles do not show), webp at the highest quality ≤ 141 KB (q 64), so that the whole step adds ≤ 350 KB to core. The node table of js/chart.js laid over it: every node lands on its painted isle, the four near ones within 60 units ([command](#ui_chart_world-command)) | 2026-12-23 |
| <a id="icons_lands"></a>`icons_lands` | S-080 | GPT Sol (Codex `image_gen.imagegen`), 2172 × 724 PNG (its size; 2048 × 1024 was asked) | Preamble<br><br>A grid sheet of 16 separate small game icons, each centred in its own equal cell with wide white gaps between cells, same scale and lighting, plain pure white background.<br><br>One painted roundel per land. Row 1, from left to right: the Great Tree; the Tower; the Whistling Pine; the Great Arch; three mills on a hill; the Taproot; the bell spire in shallows; the kettle-shaped volcano. Row 2, from left to right: the Academy bell tower in dunes; the Spiral Arch on a floating isle; a ladder of lights; lanterns in a canopy; the Tree in sepia; the Moon Tree; the Tree under a new star; a sketched pine.<br><br>Canvas 2048 × 1024 PNG. Exactly eight columns and two rows, 16 equal circular silhouettes. White exterior and white gutters, no outer frame, labels or grid lines. Each circle fits entirely inside its cell. Respect the listed order. Use the attached world chart for the look of its shared landmarks only. | The roundels nearly touch, so no slicing: each one's circle is measured on the white key (its middle column and row), cut 4 px inside its edge with a smooth round alpha, scaled to 120 px → `python3 -I tools/pack_atlas.py assets/ui/icons_lands.webp assets/ui/icons_lands.json 128 128 8 home=… margins=…`, then the same cells again at the highest webp quality ≤ 80 KB (q 84) ([command](#icons_lands-command)) | 2026-12-23 |
| <a id="icons_hud"></a>`icons_hud` | S-080 | GPT Sol (Codex `image_gen.imagegen`), 1774 × 887 PNG (its size; 2048 × 1024 was asked) | Preamble<br><br>A grid sheet of 16 separate small game icons, each centred in its own equal cell with wide white gaps between cells, same scale and lighting, plain pure white background.<br><br>Row 1 in order: three curved sound lines around a bell; a soft "z" cloud; marker_bench; a round root door; a flame on a pillar; a keystone; an arched door; a little boat. Row 2 in order: marker_hollow; a glowing knot; a door with a star; a gold leaf; the Dandelion from above; a cream ring frame for the HUD tool slot; a padlock with a leaf; a puff of grey-lilac fog for unbuilt isles on the chart.<br><br>Wide 2048 × 1024 PNG, exactly 8 columns × 2 rows. Use a tiny stone bench for marker_bench and a spiral carved round hillside door for marker_hollow. Keep every icon inside the middle 70% of its cell so nothing touches a neighbour or edge. The little jetty boat is a side-view wooden boat. The Dandelion is an overhead cream hull with a leaf-green stripe and yellow sail. Evoke the z-shaped sleep cloud through its soft zigzag silhouette with no printed glyph or lettering. No grid, panels, shadows or tint in the white gaps. | The background-only white key (as row 4 of `icons_items`), plus the holes in the bell, the bench, the knot (four), the ring and the lock → each icon cut by its own box (`tools/slice_sheet.py` merges neighbours here, or splits the bell's sound lines off), scaled to 120 px on its longer side → `tools/pack_atlas.py … 128 128 8 chime=… fog=…`, then the same cells at the highest webp quality ≤ 70 KB (q 77) ([command](#icons_lands-command)) | 2026-12-23 |
| <a id="kit_spiral"></a>`kit_spiral` | S-082a | GPT Sol (Codex `image_gen.imagegen`), 1254² PNG | Preamble<br><br>A single flat motif painted as if inlaid in stone, centred, symmetric where possible, on a plain pure white background, no perspective.<br><br>A single hand-carved spiral glyph, two and a half turns, ending in a short outward tick, chiselled into pale stone with soft golden light in the groove, centred. Palette: #c9a24a #d9cdb4 #ffd27a.<br><br>1024 × 1024 PNG. Clockwise from the centre. Only the gold inlaid groove and a narrow pale bevel on pure white, no stone plaque or backing shape. Keep generous blank margins. A single continuous open curve with consistent stroke width and a short final outward tick. | [the commands below](#kit_spiral-command): cropped so that the round hole of the bench's back lies in the middle, mirrored (it was painted turning anticlockwise from its centre; the Lamplighters' turns clockwise), white-keyed by the smallest channel (the groove's highlights are pale but never blue), 256² webp q 70: 11 KB, `kit_spiral_lo` 128²: 8 KB | 2026-12-23 |
| <a id="fx_beacon_glow"></a>`fx_beacon_glow` | S-082a | GPT Sol (Codex `image_gen.imagegen`), 1254² PNG, painted on black | Preamble<br><br>A single isolated element centred on a plain flat pure white background, soft edges, generous empty margin, no ground shadow, no other objects.<br><br>A soft round warm-gold lamp glow, bright creamy centre fading to transparent edges, gentle painterly bloom, no hard rim. Palette: #ffd27a #fff1c4.<br><br>1024 × 1024 PNG. A radial additive glow sprite with a genuinely transparent backdrop, replacing the opaque white requirement. Start with a broad soft creamy centre, warm honey gold around it, alpha falling continuously to zero well before all four edges. No ring, stars, sparkles, outline, card, or visible object.<br><br>For this attempt use pure opaque #000000 as the additive neutral backdrop, with the light softly dimming to exact black and remaining exact black over an outer margin of 20% on all sides. The black is only the additive neutral background, never a shadow or an outline. Use RGB intensity falloff, no visible rim, no texture in the neutral background. | [the commands below](#kit_spiral-command): no white key: the brightness is the alpha, faded to nothing at the edge, the colour un-premultiplied; 256² webp q 80: 10 KB | 2026-12-23 |
| <a id="card_sizzle_beetle"></a>`card_sizzle_beetle` | S-089 | Antigravity `generate_image` (Nano Banana), 1024² | Preamble<br><br>A storybook field-guide painting of one creature in its home, the creature centred and filling 60 % of the frame, soft vignette background of its land, friendly pose.<br><br>A round black-and-gold dome beetle with a softly glowing ember-orange belly, little stubby legs, standing on warm black sand with a curl of steam, in its home on Duskwick's black dunes. Palette: #2b2238 #f2b45a #ff8f7a #3fa79a.<br><br>Model details to match: low rounded half-sphere dome shell in deep black-violet (#2b2238) with a bright gold rim line (#f2b45a), a small round head with two cute cream highlight eyes (#fff3d8), six stubby dark-violet rounded legs (#4a3a50), and a warm softly glowing ember-orange belly underside (#ff8f4a). Soft rounded storybook vignette fading cleanly to white at the outer edges, like a field-guide spot illustration. | [the card command below](#cards-command), written to `assets/realms/duskwick/ui/` (Lanczos to 384², webp q 82, method 6): 14 KB | 2026-12-23 |
| <a id="card_coco_clonk"></a>`card_coco_clonk` | S-089 | Antigravity `generate_image` (Nano Banana), 1024² | Preamble<br><br>A storybook field-guide painting of one creature in its home, the creature centred and filling 60 % of the frame, soft vignette background of its land, friendly pose.<br><br>A round little tan monkey with a cream face, wearing half a coconut shell as a helmet with a teal leaf on top, holding a coconut overhead under a palm, in its home on Duskwick's coral terraces. Palette: #2b2238 #f2b45a #ff8f7a #3fa79a.<br><br>Model details to match: chunky ball-shaped tan monkey body (#b07a4a), round cream face disc (#f3d7b0) with cute dark dot eyes (#2a2440) and friendly smile, round ears, half a brown coconut shell (#6b4a2e) worn as a helmet with a small teal palm-leaf tuft (#3fa79a) sticking up from the top, holding a whole round coconut overhead with both paws under a palm tree on coral-pink coastal terraces. Soft rounded storybook vignette fading cleanly to white at the outer edges, like a field-guide spot illustration. | [the card command below](#cards-command), written to `assets/realms/duskwick/ui/` (Lanczos to 384², webp q 82, method 6): 24 KB | 2026-12-23 |
| <a id="portrait_mote"></a>`portrait_mote_cloaked`, `portrait_mote`, `portrait_mote_cross`, `portrait_mote_bright` (one sheet) | S-090 | GPT Sol (Codex `image_gen.imagegen`), 1254² PNG (its size for a 2048² ask), its second attempt, on near-white instead of a transparent ground | Preamble<br><br>Head-and-shoulders character portrait, three-quarter view facing left, friendly expression, soft round background disc in the palette's light colour fading to white at the edges, centred, the character fills 70 % of the height.<br><br>Four portraits of the same small star-child made of soft pale-gold light, with a round glowing face, two small dark dot eyes and a tiny worried mouth, wearing a patched navy-violet cloak stitched from sea-glass, sailcloth and moth-wing scraps, with three tiny firefly jars hanging from the hem and a cracked glass lens pinned at his throat like a brooch, each alone on transparent background in a 2 × 2 grid: top-left hood up, face hidden in shadow except two glinting eyes; top-right hood down, earnest and a little sad; bottom-left cross and flickering, sparks falling like tears; bottom-right glowing bright white-gold and smiling, cloak glowing softly. Palette: #fff2c4 #2a3358 #7fd3d0 #f2c94c.<br><br>2048 × 2048 PNG. Four matching extended portraits with generous transparent gutters, no circular discs or frames for this sheet. Each cloak is a small rounded cone with a taper into a short soft gold wisp and absolutely no feet. He hovers. Three jars at the hem. No human hair, horns or star-shaped head. Keep the exact same patch layout, shoulder silhouette and hood design across the four poses, changing the hood position and expression. In the bright portrait, the same dark cloak with unlit patches surrounds a brighter face and the star pendant is tiny. Keep Mote friendly and lively throughout.<br><br>For this attempt use a SQUARE overall canvas, with four SQUARE quadrants. Each full character including wisp, sparks and glow must fit entirely in the middle 75% of its quadrant. Paint on untextured opaque white for clean slicing and keying downstream, with no vignette or overlapping glow. Bright state has a small gold star pendant instead of the cracked lens. | [the portraits command below](#portrait_mote-command): the paper flood-filled from the edge, the rim un-mixed from white, cut in four, each figure whole at 488 px on a transparent 512², webp q 82: 29, 26, 30 and 26 KB | 2026-12-23 |
| <a id="fx_mote_glow"></a>`fx_mote_glow` | S-090 | GPT Sol (Codex `image_gen.imagegen`), 1254² PNG on black (its size for a 1024² ask) | Preamble<br><br>A single isolated element centred on a plain flat pure white background, soft edges, generous empty margin, no ground shadow, no other objects.<br><br>A soft round pale-gold glow with a faint warm halo, centred. Palette: #fff2c4 #ffcf7a.<br><br>1024 × 1024 PNG. A soft radial additive light with bright pale cream core, a barely warm pale-gold halo, and steady smooth falloff to exact #000000 on a neutral opaque black backdrop for additive compositing, replacing the white card backing. Leave a broad dark border on every edge. Make the small Mote glow paler and more delicate than the warm Beacon effect. No actual character, hard edge, flare, rays, specks or outline. | [the glow command below](#fx_mote_glow-command): Lanczos to 256², brightness as the alpha, webp q 82: 6 KB | 2026-12-23 |
| <a id="card_mote"></a>`card_mote` | S-090 | GPT Sol (Codex `image_gen.imagegen`), 1254² PNG (its size for a 1024² ask) | Preamble<br><br>A storybook field-guide painting of one creature in its home, the creature centred and filling 60 % of the frame, soft vignette background of its land, friendly pose.<br><br>A soft cloaked little light in a patched navy-violet cloak, two glinting eyes under the hood, standing in a meadow lit by many small scrap lamps at night. Palette: #fff2c4 #2a3358 #7fd3d0 #f2c94c.<br><br>1024 × 1024 PNG. Follow only the top-left figure of the reference sheet for his exact hood-up design. Cloak is a small cone with patches of teal sea-glass, tan sailcloth and pale moth wing, three tiny firefly jars, round cracked lens brooch, tapering hem and a little golden wisp instead of feet. He hovers 20 cm over the grass. Two soft gold eye glints look curious and shy. Small warm scrap lamps on varied low posts dot a softly moonlit meadow. Friendly and alive, no threat. No other creature. | [the card command below](#cards-command) (Lanczos to 384², webp q 82): 31 KB | 2026-12-23 |
## Procedural commands

<a id="sandbox_lilac_hd-command"></a>`sandbox_lilac_hd` (S-029a):

```sh
python3 -I -c "
import random
from PIL import Image, ImageFilter
random.seed(29); N = 256
def tile(n, blur):  # n² random values, wrapped 3×3, upscaled to N, blurred, centre crop: seamless
    im = Image.frombytes('L', (n, n), bytes(random.randrange(256) for _ in range(n * n)))
    big = Image.new('L', (3 * n, 3 * n))
    for i in range(9): big.paste(im, (i % 3 * n, i // 3 * n))
    return big.resize((3 * N, 3 * N), Image.BICUBIC).filter(ImageFilter.GaussianBlur(blur)).crop((N, N, 2 * N, 2 * N)).tobytes()
v = [0.4 * l + 0.3 * m + 0.3 * f for l, m, f in zip(tile(16, 6), tile(64, 1.5), tile(256, 0.6))]
lo, hi = min(v), max(v); a, b = (0xb9, 0xa6, 0xe8), (0xcd, 0xbe, 0xf0)
px = bytes(round(a[c] + (b[c] - a[c]) * (x - lo) / (hi - lo)) for x in v for c in range(3))
Image.frombytes('RGB', (N, N), px).save('assets/realms/sandbox/sandbox_lilac_hd.webp', 'WEBP', quality=90, method=6)
"
```

<a id="cards-command"></a>The Bestiary cards (S-046), run from the repo root with the raw PNGs in `raw/` (outside the repo):

```sh
python3 -I -c "
import sys, os
from PIL import Image
for f in sys.argv[1:]:
    k = os.path.basename(f)[:-4]
    Image.open(f).convert('RGB').resize((384, 384), Image.LANCZOS).save('assets/ui/cards/' + k + '.webp', 'WEBP', quality=82, method=6)
" raw/card_*.png
```

<a id="kit-tiles-command"></a>The S-051 wall sets, run from the repo root with the seamless PNGs in `work/` (outside the repo): each file gets
the lightest Gaussian blur (from 0.6 px for `_hd`, 0.4 px for `lo`, in 0.1 px steps) and the highest webp quality (82
down to 74 in steps of 2) that fits under 96,000 / 35,000 bytes (the step's core cap, below the 110 / 40 KB limits):

```sh
python3 -I -c "
import io, sys
from PIL import Image, ImageFilter
def fit(src, cap, blur0):
    for blur in [blur0 + 0.1 * i for i in range(14)]:
        x = src.filter(ImageFilter.GaussianBlur(blur))
        for q in range(82, 73, -2):
            b = io.BytesIO(); x.save(b, 'WEBP', quality=q, method=6)
            if len(b.getvalue()) <= cap: return b.getvalue()
    raise SystemExit('cannot fit')
for n in ['wall_stone', 'wall_brick', 'wall_moss']:
    for suf, cap, b0 in [('_hd', 96000, 0.6), ('_hd_lo', 35000, 0.4)]:
        open('assets/textures/' + n + suf + '.webp', 'wb').write(fit(Image.open('work/' + n + suf + '.png').convert('RGB'), cap, b0))
"
```

<a id="flame-strip-command"></a>`card_fx_torchflame` (S-051), from the six parts `slice_sheet.py` wrote:

```sh
python3 -I -c "
import glob
from PIL import Image
ims = [Image.open(p).convert('RGBA') for p in sorted(glob.glob('work/flame/part_*.png'))]
ims = [im.crop(im.getbbox()) for im in ims]
k = min(124 / max(i.size[0] for i in ims), 252 / max(i.size[1] for i in ims))
strip = Image.new('RGBA', (128 * 6, 256), (0, 0, 0, 0))
for f, im in enumerate(ims):
    im = im.resize((round(im.size[0] * k), round(im.size[1] * k)), Image.LANCZOS)
    strip.paste(im, (f * 128 + (128 - im.size[0]) // 2, 254 - im.size[1]), im)
strip.save('assets/sprites/card_fx_torchflame.webp', quality=85, method=6)
"
```

<a id="nook-window-command"></a>`nook_window` and `nook_window_night` (S-056b), run from the repo root with the raw PNGs in `raw/` (outside the repo):

```sh
python3 -I -c "
from PIL import Image, ImageDraw, ImageFilter
m = Image.new('L', (2048, 2048), 0); ImageDraw.Draw(m).ellipse((-24, -24, 2072, 2072), fill=255); m = m.resize((512, 512), Image.LANCZOS)
for n in ['nook_window', 'nook_window_night']:
    im = Image.open('raw/' + n + '.png').convert('RGB').crop((143, 174, 1079, 1110)).resize((512, 512), Image.LANCZOS)
    im = Image.composite(im, Image.new('RGB', (512, 512), (0x6e, 0x45, 0x26)), m).filter(ImageFilter.GaussianBlur(0.5))
    im.save('assets/sprites/' + n + '.webp', 'WEBP', quality=82, method=6)
"
```

<a id="root-tiles-command"></a>`wall_rootwood_hd` and `wall_glowroot_hd` (S-062), after `make_seamless.py`, saved as `tiles.py` and run with `python3 -I tiles.py` beside
`raw/` and `work/`; it writes `work/<key>.webp` and `work/<key>_lo.webp`:

```python
import io, numpy as np
from PIL import Image, ImageFilter
W = np.array([.2126, .7152, .0722])
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def ceil(a, top):                       # the light above luma `top` pressed to a third (the seam blend doubles a pebble's highlight)
    L = a @ W; return np.clip(a * (np.where(L > top, top + (L - top) * .33, L) / np.maximum(L, 1e-3))[..., None], 0, 1)
def tileable(m, band=.22):              # a mask through make_seamless.py's blend: of the image and its rolled copy, the stronger
    for ax in (1, 0):
        n = m.shape[ax]; w = ss(0, 1, np.minimum(np.arange(n), n - 1 - np.arange(n)) / (n * band)).reshape((1, n) if ax else (n, 1))
        m = np.maximum(m * ss(.3, .7, w), np.roll(m, n // 2, ax) * ss(.3, .7, 1 - w))
    return m
def veins(a, r):                        # the gold veins, found by colour in the raw painting (yellow and strong: no pebble is), made
    n = a.shape[0]                      # tileable like it, r px wider, lifted to #ffdb8a; everything else stays under luma 0.5
    p = np.asarray(Image.open('raw/wall_glowroot_hd.png').convert('RGB').resize((n, n), Image.LANCZOS)) / 255.
    m = tileable(ss(.40, .54, p[..., 1]) * ss(.30, .42, p[..., 0] - p[..., 2]))
    k = Image.fromarray((np.pad(m, 16, mode='wrap') * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * r + 1)).filter(ImageFilter.GaussianBlur(r * .7))
    m = np.asarray(k)[16:-16, 16:-16, None] / 255.
    return ceil(a, .5) * (1 - m) + np.array([255, 219, 138]) / 255 * m
def earth(a, gain=(1, 1.75, 2.3)):     # the glowing one was painted redder than its sister: its earth back to #3a2a20 / #6f4a32 (in
    l = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4) * gain   # linear light, green a third of the red as there)
    return np.clip(np.where(l <= .0031308, l * 12.92, 1.055 * np.maximum(l, 1e-6) ** (1 / 2.4) - .055), 0, 1)
def fit(im, cap, b0):
    for blur in [b0 + .1 * i for i in range(20)]:
        x = Image.fromarray(np.pad(np.asarray(im), ((16, 16), (16, 16), (0, 0)), mode='wrap')).filter(ImageFilter.GaussianBlur(blur)).crop((16, 16, 16 + im.size[0], 16 + im.size[1])) if blur else im
        for q in range(82, 73, -2):
            b = io.BytesIO(); x.save(b, 'WEBP', quality=q, method=6)
            if len(b.getvalue()) <= cap: print('blur %.1f q %d %.1f KB' % (blur, q, len(b.getvalue()) / 1024)); return b.getvalue()
for n in ['wall_rootwood', 'wall_glowroot']:
    for suf, cap, r in [('_hd', 110 * 1024, 2), ('_hd_lo', 40 * 1024, 1)]:
        a = np.asarray(Image.open('work/' + n + suf + '.png').convert('RGB')) / 255.
        a = veins(earth(a), r) if 'glow' in n else ceil(a, .6)
        im = Image.fromarray((a * 255 + .5).astype(np.uint8)); print(n + suf, end=' ')
        open('work/' + n + suf + '.webp', 'wb').write(fit(im, cap, 0))
```

<a id="drip-cells-command"></a>`fx_drip`'s cells (S-062), run the same way:

```python
import numpy as np
from PIL import Image, ImageDraw
im = Image.open('raw/fx_drip.png').convert('RGB'); a = np.asarray(im).astype(np.float32)
f = Image.fromarray(((a.sum(2) >= 690) * 255).astype(np.uint8)).copy(); ImageDraw.floodfill(f, (0, 0), 128, thresh=0); out = np.asarray(f) == 128
k = np.clip((765 - a.sum(2)) / 60, 0, 1); rgb = np.clip((a - 255 * (1 - k[..., None])) / np.maximum(k[..., None], 1e-3), 0, 255)
cx = [128, 129, 128, 127, 121, 111, 116, 0]; sheet = Image.new('RGBA', (300 * 8, 400), (0, 0, 0, 0))
for i in range(8):
    x0 = i * 221 + cx[i] - 150 if i < 7 else 0
    if i == 7: m = (k[520:630, 1540:] > .25).any(0); xs = np.nonzero(m)[0]; x0 = 1540 + (xs.min() + xs.max()) // 2 - 150
    c = np.zeros((400, 300, 4)); s0, s1 = max(0, x0), min(1774, x0 + 300)
    lo, hi = max(s0, i * 221 + (0 if i < 7 else -20)), min(s1, (i + 1) * 221 + (0 if i < 6 else -14 if i == 6 else 40))
    A = np.where(out, k, 1) if i < 5 else k * 1.0
    C = np.where(out[..., None], rgb, a) if i < 5 else rgb * .35 + np.array([255, 214, 130]) * .65
    c[:, lo - x0:hi - x0, :3] = C[238:638, lo:hi]; c[:, lo - x0:hi - x0, 3] = A[238:638, lo:hi] * 255
    sheet.paste(Image.fromarray(c.astype(np.uint8), 'RGBA'), (i * 300, 0))
sheet.save('work/drip_cells.png')
```

<a id="ground-tiles-command"></a>Duskwick's ground (S-085): each tile from `quilt_tile.py` or `make_seamless.py` in `work/` as `duskwick_<layer>.png`, 1024², then this saved as
`tiles.py` and run with `python3 -I tiles.py assets/realms/duskwick` beside `work/`: the full file and its `lo`, with the lightest blur and the highest
quality that fit under 110 and 40 KB:

```python
import io, os, sys, numpy as np
from PIL import Image, ImageFilter
OUT = sys.argv[1]
def soft(im, r):                        # a blur that wraps round the tile's edges
    if not r: return im
    a = np.pad(np.asarray(im), ((16, 16), (16, 16), (0, 0)), mode='wrap')
    return Image.fromarray(a).filter(ImageFilter.GaussianBlur(r)).crop((16, 16, 16 + im.size[0], 16 + im.size[1]))
def fit(im, cap):                       # the lightest blur, then the highest quality, that fits
    for blur in [.1 * i for i in range(20)]:
        x = soft(im, blur if blur > .25 else 0)
        for q in range(82, 73, -2):
            b = io.BytesIO(); x.save(b, 'WEBP', quality=q, method=6)
            if len(b.getvalue()) <= cap: return b.getvalue(), 'blur %.1f q %d %.1f KB' % (blur if blur > .25 else 0, q, len(b.getvalue()) / 1024)
for n in ['palmgrass', 'jungle', 'blossom', 'goldsand', 'coral', 'redearth', 'basalt', 'cliff']:
    im = Image.open('work/duskwick_' + n + '.png').convert('RGB')
    for suf, side, cap in [('_hd', 1024, 110 * 1024), ('_hd_lo', 512, 40 * 1024)]:
        big = Image.fromarray(np.tile(np.asarray(im), (3, 3, 1))).resize((side * 3, side * 3), Image.LANCZOS).crop((side, side, side * 2, side * 2)) if side != im.size[0] else im
        b, how = fit(big, cap); print('duskwick_' + n + suf, how)
        open(os.path.join(OUT, 'duskwick_' + n + suf + '.webp'), 'wb').write(b)
```

<a id="land-cards-command"></a>Duskwick's cards (S-085), saved as `cards.py` and run with `python3 -I cards.py assets/realms/duskwick` beside `raw/`:

```python
import json, sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = sys.argv[1]
raw = lambda n: np.asarray(Image.open('raw/duskwick_' + n + '.png').convert('RGB')).astype(np.float32)
img8 = lambda a: Image.fromarray(a.clip(0, 255).astype(np.uint8))
grow = lambda m, px: np.asarray(img8(m * 255.).filter(ImageFilter.MaxFilter(px * 2 + 1))) / 255.
shrink = lambda m, px: np.asarray(img8(m * 255.).filter(ImageFilter.MinFilter(px * 2 + 1))) / 255.
blur = lambda m, r: np.asarray(img8(m * 255.).filter(ImageFilter.GaussianBlur(r))) / 255.
def inked(a, holes=False):              # an outlined thing on white. What is outside its ink goes (holes: every white too); the ink's own soft edge
    f = img8((a.sum(2) >= 735) * 255.).copy()                # is part ink and part white: its alpha is how much of it is ink
    if not holes: ImageDraw.floodfill(f, (0, 0), 128, thresh=0)
    o = np.asarray(f) == (255 if holes else 128); near = grow(o * 1., 3) > .5
    k = np.clip((765 - a.sum(2)) / 400, 0, 1); al = np.where(o, 0, np.where(near, k, 1))
    rgb = np.where((near & (k > .05))[..., None], np.clip((a - 255 * (1 - k[..., None])) / np.maximum(k[..., None], .05), 0, 255), a)
    return under(rgb, al), al
def under(rgb, al, keep=.6):            # the paint's colour carried on under the transparent pixels, so no mip level fringes white
    im = Image.fromarray(np.dstack([rgb * (al > keep)[..., None], (al > keep) * 255.]).astype(np.uint8), 'RGBA'); out = np.zeros_like(rgb); have = np.zeros(al.shape)
    for r in (3, 9, 27, 81, 243):       # nearer paint first
        b = np.asarray(im.filter(ImageFilter.BoxBlur(r))).astype(np.float32); m = b[..., 3] > 2; w = np.asarray(im.split()[3].filter(ImageFilter.BoxBlur(r))).astype(np.float32) / 255
        c = np.stack([np.asarray(im.split()[i].filter(ImageFilter.BoxBlur(r))).astype(np.float32) for i in range(3)], 2) / np.maximum(w, 1e-3)[..., None]
        t = (w > .02) & (have == 0); out[t] = c[t]; have[t] = 1
    return np.where((al > keep)[..., None], rgb, np.clip(out, 0, 255))
def rgba(rgb, al): return Image.fromarray(np.dstack([rgb, al * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
def parts(al, n, gap):                  # the n things side by side in a sheet: their boxes
    r = []
    for x in np.nonzero((al > .15).any(0))[0]:
        if r and x - r[-1][1] <= gap: r[-1][1] = x + 1
        else: r.append([x, x + 1])
    r = [q for q in r if q[1] - q[0] > 40]; assert len(r) == n, r
    out = []
    for x0, x1 in r: ys = np.nonzero((al[:, x0:x1] > .15).any(1))[0]; out.append((x0, x1, ys[0], ys[-1] + 1))
    return out
def scaled(im, w, h): return Image.merge('RGBA', [c.resize((w, h), Image.LANCZOS) for c in im.split()])   # (channel by channel: Pillow scales RGBA with
                                        # the colour under its clear pixels made black, and the mip levels then ink a dotted black edge round every plant)
def save(im, n, q=85, aq=100):          # with paint under every clear pixel, the bare sheet between the pieces too
    a = np.asarray(im).astype(np.float32); al = a[..., 3] / 255
    rgba(under(a[..., :3], al, .02), al).save(OUT + '/duskwick_' + n + '.webp', 'WEBP', quality=q, alpha_quality=aq, method=6, exact=True)
def fitted(im, w, h): k = min(w / im.size[0], h / im.size[1], 1); return scaled(im, round(im.size[0] * k), round(im.size[1] * k))

# the palm-frond atlas: four plants at one scale, 2 x 2 cells of 512 x 256, each standing on its cell's floor
rgb, al = inked(raw('card_palmfrond'), holes=True); im = rgba(rgb, al); sheet = Image.new('RGBA', (1024, 512)); cells = {}
P = [im.crop((x0, y0, x1, y1)) for x0, x1, y0, y1 in parts(al, 4, 6)]; k = min(min(504 / p.size[0], 248 / p.size[1]) for p in P)
for i, (n, p) in enumerate(zip(['sprout', 'frond', 'beachgrass', 'coralflower'], P)):
    p = scaled(p, round(p.size[0] * k), round(p.size[1] * k)); cx, cy = i % 2 * 512, i // 2 * 256
    sheet.paste(p, (cx + (512 - p.size[0]) // 2, cy + 252 - p.size[1])); cells[n] = dict(x=cx, y=cy, w=512, h=256)
save(sheet, 'card_palmfrond'); json.dump({'cells': cells, 'size': [1024, 512]}, open(OUT + '/duskwick_card_palmfrond.json', 'w'))

# the moth's four frames: cut at the gaps between the moths (one wing crosses its equal cell's edge), its body (x below) on the middle of each
rgb, al = inked(raw('card_moth')); im = rgba(rgb, al); F = parts(al, 4, 3); y = (min(f[2] for f in F) + max(f[3] for f in F)) / 2; strip = Image.new('RGBA', (1024, 256))
for i, ((x0, x1, _, _), x) in enumerate(zip(F, [281, 818, 1360, 1904])):
    one = Image.new('RGBA', im.size); one.paste(im.crop((x0, 0, x1, im.size[1])), (x0, 0)); r = 290
    strip.paste(scaled(one.crop((round(x - r), round(y - r), round(x + r), round(y + r))), 256, 256), (i * 256, 0))
save(strip, 'card_moth')

# the lantern string, 4:1
rgb, al = inked(raw('card_lantern_string')); (x0, x1, t, b), = parts(al, 1, 400)
p = fitted(rgba(rgb, al).crop((x0, t, x1, b)), 1016, 248); s = Image.new('RGBA', (1024, 256)); s.paste(p, ((1024 - p.size[0]) // 2, 4)); save(s, 'card_lantern_string')

# the sea fan: the holes of its lattice go too; it stands on the card's floor
rgb, al = inked(raw('fan_card'), holes=True); (x0, x1, t, b), = parts(al, 1, 400)
p = fitted(rgba(rgb, al).crop((x0, t, x1, b)), 1012, 1016); s = Image.new('RGBA', (1024, 1024)); s.paste(p, ((1024 - p.size[0]) // 2, 1022 - p.size[1])); save(s, 'fan_card', 62, 30)

# the ring of glow and the steam have no outline: how much colour they hold is how thick they are, and their white cores are closed again
a = raw('card_lagoonglow'); d = 255 - a.min(2); al = np.clip((d - 5) / 75, 0, 1) ** .8; core = shrink(grow(al, 6), 6); al = np.maximum(al, blur(core, 1))
c = np.array([123., 224, 200]) * (1 - .0) + 0 * a; w = blur(np.clip(core - np.clip((d - 5) / 75, 0, 1), 0, 1), 1.5)[..., None]; c = c * (1 - w) + 255 * w      # #7be0c8, white at the cores
ys, xs = np.nonzero(al > .2); cx, cy, r = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, max(xs.max() - xs.min(), ys.max() - ys.min()) * .53
save(scaled(rgba(c, al).crop((round(cx - r), round(cy - r), round(cx + r), round(cy + r))), 512, 512), 'card_lagoonglow')
a = raw('card_steam'); d = blur((255 - a.min(2)) / 255, 4) * 255; al = np.clip((d - 3) / 30, 0, 1); small = img8(al * 255).resize((314, 314), Image.LANCZOS)
core = np.asarray(small.filter(ImageFilter.MaxFilter(31)).filter(ImageFilter.MinFilter(31)).filter(ImageFilter.GaussianBlur(3)).resize(al.T.shape, Image.BICUBIC)) / 255.
al = blur(np.maximum(al, core * .9), 9); al = al * al * (3 - 2 * al) * .85; c = np.array([255., 250, 244]) * .5 + np.asarray(img8(a).filter(ImageFilter.GaussianBlur(4))) * .5
ys, xs = np.nonzero(al > .03); cx, cy, r = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, (ys.max() - ys.min()) * .515
save(scaled(rgba(c, al).crop((round(cx - r), round(cy - r), round(cx + r), round(cy + r))), 512, 512), 'card_steam')
```

<a id="land-card-map-command"></a>`load_duskwick` and `map_duskwick` (S-085), saved as `big.py` and run the same way, beside `raw/` and the `map_out.png` that `tools/maps/duskwick.py` wrote:

```python
import io, sys
from PIL import Image
OUT = sys.argv[1]
def fit(im, name, cap, q0):
    for q in range(q0, 69, -1):
        b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6)
        if len(b.getvalue()) <= cap: open(OUT + '/' + name + '.webp', 'wb').write(b.getvalue()); print(name, im.size, 'q', q, round(len(b.getvalue()) / 1024, 1), 'KB'); return
    raise SystemExit(name + ' does not fit')
im = Image.open('raw/load_duskwick.png').convert('RGB'); w, h = im.size; k = round(w * 9 / 16); im = im.crop((0, h - k - 6, w, h - 6))   # 16:9, a little off the top
fit(im.resize((1600, 900), Image.LANCZOS), 'load_duskwick', 200 * 1024, 80); fit(im.resize((960, 540), Image.LANCZOS), 'load_duskwick_lo', 70 * 1024, 80)
fit(Image.open('map_out.png').convert('RGB'), 'map_duskwick', 190 * 1024, 82)
```

<a id="icons_lands-command"></a>`icons_hud` and `icons_lands` (S-080): `python3 -I key.py raw/icons_hud.png hud_a.png 1217,635 1440,575 112,208 332,668 334,576 278,632 382,632 566,304`,
`python3 -I key.py raw/icons_lands.png lands_a.png`, `python3 -I cut.py`, `tools/pack_atlas.py` as in their rows, `python3 -I squeeze.py`.

```python
# python3 -I key.py raw.png keyed.png [hole x,y ...]: only the white that reaches the sheet's edge, and the holes at the points given, goes
import sys, numpy as np
from collections import deque
from PIL import Image
raw, out = sys.argv[1:3]
a = np.asarray(Image.open(raw).convert('RGB')).astype(np.float32)
s = a.sum(2); H, W = s.shape
bg = s >= 700
seen = np.zeros((H, W), bool); q = deque()
def push(y, x):
    if 0 <= y < H and 0 <= x < W and bg[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
for x in range(W): push(0, x); push(H - 1, x)
for y in range(H): push(y, 0); push(y, W - 1)
for h in sys.argv[3:]:
    x, y = map(int, h.split(',')); assert bg[y, x], (h, s[y, x]); push(y, x)
while q:
    y, x = q.popleft(); push(y + 1, x); push(y - 1, x); push(y, x + 1); push(y, x - 1)
near = seen.copy()
for _ in range(4):
    n = near.copy(); n[1:] |= near[:-1]; n[:-1] |= near[1:]; n[:, 1:] |= near[:, :-1]; n[:, :-1] |= near[:, 1:]; near = n
k = np.clip((765 - s) / 60.0, 0, 1); k[~near] = 1
k[seen & (k < 0.12)] = 0
rgb = np.clip((a - 255 * (1 - k[..., None])) / np.maximum(k[..., None], 1e-3), 0, 255)
Image.fromarray(np.dstack([rgb, k * 255]).astype(np.uint8), 'RGBA').save(out)
```

```python
import os, numpy as np
from PIL import Image, ImageDraw
HUD = dict(chime=(10,182,209,360), zpuff=(246,176,419,359), marker_bench=(454,230,655,352), marker_rootgate=(674,166,878,358), marker_beacon=(910,136,1082,369), marker_stone=(1124,192,1310,356),
  marker_dungeon=(1338,160,1545,363), marker_jetty=(1570,232,1763,339), marker_hollow=(8,536,223,727), marker_memory=(238,538,427,720), marker_star_door=(450,524,655,725), marker_quest=(702,538,848,722),
  boat=(882,520,1092,713), tool_ring=(1110,544,1325,724), lock=(1358,526,1526,730), fog=(1554,544,1769,719))
LANDS = 'home duskwick pinewhistle archwater threemills rootdeep glassway kettle saltglass driftholm starmeadow crown remembered moonmere night margins'.split()
def save(im, d, n):
    k = 120 / max(im.size); im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    os.makedirs(d, exist_ok=True); im.save(f'{d}/{n}.png')
h = Image.open('hud_a.png')
for n, (a, b, c, d) in HUD.items(): save(h.crop((a - 2, b - 2, c + 2, d + 2)), 'hud_out', n)
raw = Image.open('raw/icons_lands.png').convert('RGB')
al = np.asarray(Image.open('lands_a.png'))[..., 3] > 128
for i, n in enumerate(LANDS):
    r, c = divmod(i, 8); x0, x1 = round(c * 271.5), round((c + 1) * 271.5); y0, y1 = (40, 345) if r == 0 else (380, 690)
    # the disc: its middle column and row, measured where no neighbour can touch
    cx = (x0 + x1) // 2; ys = np.where(al[y0:y1, cx - 6:cx + 6].any(1))[0]; top, bot = y0 + ys[0], y0 + ys[-1]
    cy, rad = (top + bot) / 2, (bot - top) / 2
    row = al[int(cy)]; lo = cx
    while row[lo]: lo -= 1
    hi = cx
    while row[hi]: hi += 1
    if hi - lo < rad * 2.06: cx = (lo + hi) / 2
    rad = min(rad, (hi - lo) / 2) - 4
    print(n, cx, cy, round(rad, 1), hi - lo)
    m = Image.new('L', (int(rad * 8) + 8,) * 2, 0); ImageDraw.Draw(m).ellipse((4, 4, 4 + rad * 8, 4 + rad * 8), fill=255)
    s = int(rad * 2) + 2; m = m.resize((s, s), Image.LANCZOS); im = raw.crop((round(cx - rad) - 1, round(cy - rad) - 1, round(cx - rad) - 1 + s, round(cy - rad) - 1 + s)).convert('RGBA'); im.putalpha(m)
    save(im, 'lands_out', n)
```

<a id="ui_chart_world-command"></a>`squeeze.py` (`chart_1600.png` is the raw chart at 1600 × 1000, Lanczos):

```python
# the packed sheets again from the same cells at the quality that meets their limits, and the chart
import json, os, sys
from PIL import Image
O = 'assets/ui/'
def fit(im, path, limit):
    for q in range(85, 59, -1):
        im.save(path, 'WEBP', quality=q, method=6)
        if os.path.getsize(path) <= limit * 1024: break
    print(path, q, os.path.getsize(path))
for f, d, lim in (('icons_hud', 'hud_out', 70), ('icons_lands', 'lands_out', 80)):
    j = json.load(open(O + f + '.json')); im = Image.new('RGBA', tuple(j['size']))
    for n, c in j['cells'].items():
        p = Image.open(f'{d}/{n}.png'); im.paste(p, (c['x'] + (c['w'] - p.width) // 2, c['y'] + (c['h'] - p.height) // 2))
    fit(im, O + f + '.webp', lim)
fit(Image.open('chart_1600.png'), O + 'ui_chart_world.webp', 141)
```

<a id="kit_spiral-command"></a>`kit_spiral` and `fx_beacon_glow` (S-082a): `python3 -I spiral.py raw/kit_spiral.png assets/sprites`, `python3 -I glow.py raw/fx_beacon_glow.png assets/sprites`.

```python
import os, sys, numpy as np
from PIL import Image, ImageOps
raw, out = sys.argv[1:3]
im = ImageOps.mirror(Image.open(raw).convert('RGB').crop((37, 96, 1119, 1178)))
a = np.asarray(im).astype(np.float32)
k = np.clip((250 - a.min(2)) / 42, 0, 1)
rgb = np.clip((a - 255 * (1 - k[..., None])) / np.maximum(k[..., None], 1e-3), 0, 255)
rgb[k < 0.02] = (217, 205, 180)
im = Image.fromarray(np.dstack([rgb, k * 255]).astype(np.uint8), 'RGBA')
for n, s in (('kit_spiral', 256), ('kit_spiral_lo', 128)):
    p, small = f'{out}/{n}.webp', im.resize((s, s), Image.LANCZOS)
    for q in range(84, 40, -2):
        small.save(p, 'WEBP', quality=q, alpha_quality=q, method=6)
        if os.path.getsize(p) <= 12 * 1024: break
    print(n, q, os.path.getsize(p))
```

```python
import sys, numpy as np
from PIL import Image
raw, out = sys.argv[1:3]
a = np.asarray(Image.open(raw).convert('RGB').resize((256, 256), Image.LANCZOS)).astype(np.float32)
h = np.hypot(*np.mgrid[-127.5:128, -127.5:128]) / 128
k = np.clip(a.max(2) / 253, 0, 1)
k = np.clip((k - 0.012) / 0.988, 0, 1) * np.clip((1 - h) / 0.08, 0, 1)
rgb = np.clip(a / np.maximum(a.max(2, keepdims=True), 1) * 255, 0, 255); rgb[k < 0.004] = (255, 210, 122)
Image.fromarray(np.dstack([rgb, k * 255]).astype(np.uint8), 'RGBA').save(f'{out}/fx_beacon_glow.webp', 'WEBP', quality=80, method=6)
```

<a id="portrait_mote-command"></a>Mote's four portraits (S-090), from the raw sheet (outside the repo):

```sh
python3 -I -c "
import io, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
src, out = sys.argv[1:3]
im = Image.open(src).convert('RGB'); W, H = im.size
# the white paper, from the edge inwards: every pixel lighter than 236 in its darkest channel that the border reaches
light = Image.fromarray((np.asarray(im).min(2) >= 236).astype('uint8') * 255)
paper = Image.new('L', (W + 2, H + 2), 255); paper.paste(light, (1, 1))
ImageDraw.floodfill(paper, (0, 0), 128)
bg = np.asarray(paper)[1:-1, 1:-1] == 128
# the rim (2 px inside the paper): how much white is mixed in, taken out again
near = np.asarray(Image.fromarray(bg.astype('uint8') * 255).filter(ImageFilter.MaxFilter(5))) > 0
P = np.asarray(im).astype('float32')
a = np.where(bg, 0.0, np.where(near, np.clip((255 - P.min(2)) / 90, 0, 1), 1.0))
C = np.clip((P - (1 - a[..., None]) * 255) / np.maximum(a[..., None], 1e-3), 0, 255)
sheet = Image.fromarray(np.dstack([C, a * 255]).round().astype('uint8'), 'RGBA')
for i, k in enumerate(['portrait_mote_cloaked', 'portrait_mote', 'portrait_mote_cross', 'portrait_mote_bright']):
    x, y = i % 2 * W // 2, [0, round(H * 0.483), H]   # (a spark of the lower row flies over the middle)
    q = sheet.crop((x, y[i // 2], x + W // 2, y[i // 2 + 1])); q = q.crop(q.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
    s = 488 / max(q.size); q = q.resize((round(q.width * s), round(q.height * s)), Image.LANCZOS)
    c = Image.new('RGBA', (512, 512)); c.paste(q, ((512 - q.width) // 2, (512 - q.height) // 2))
    c.save(os.path.join(out, k + '.webp'), 'WEBP', quality=82, method=6)
    print(k, q.size, os.path.getsize(os.path.join(out, k + '.webp')))
" raw/portrait_mote_S-090.png assets/ui/portraits
```

<a id="fx_mote_glow-command"></a>`fx_mote_glow` (S-090):

```sh
python3 -I -c "
import sys, numpy as np
from PIL import Image
glow = sys.argv[1]
# painted on black: the light's strength is the alpha, its colour what is left; the middle on the middle, black at the edge
P = np.asarray(Image.open(glow).convert('RGB').resize((256, 256), Image.LANCZOS)).astype('float32') / 255
v = P.max(2); a = np.clip((v - 0.012) / 0.988, 0, 1); C = P / np.maximum(v, 1e-3)[..., None]
C = np.where((v > 0.05)[..., None], C, C[v > 0.05].reshape(-1, 3)[v[v > 0.05].argsort()[:200]].mean(0))
Image.fromarray((np.dstack([C, a]) * 255).round().clip(0, 255).astype('uint8'), 'RGBA').save('assets/sprites/fx_mote_glow.webp', 'WEBP', quality=82, method=6, exact=True)
" raw/fx_mote_glow.png
```
