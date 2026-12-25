# Owner GLB briefs · batch 04 (M11-M12: Duskwick, its people and creatures, the Lamplighter kit)

This batch holds one brief for every model that M11 and M12 (S-080 to S-093b) build in code and that waits for a painted
GLB: 36 of them. Six are Granny Wick, Flick, a Wickling, Kinako, Mote and his jam jar, two are creatures, nine are
Duskwick's landmarks, houses, the Floating Bazaar and two small things, thirteen are the Lamplighter kit that stands on
every land from here on, and six are pieces of the Hollows. Each is a copy of the [ART BRIEF
template](../bible/art-audio.md#brief-template). Its look comes from the bible: [cast.md](../bible/cast.md#granny-wick),
[creatures.md](../bible/creatures.md#enemy-sizzle-beetle), [atlas-isles.md#shared](../bible/atlas-isles.md#shared),
[atlas-isles.md#duskwick-kit](../bible/atlas-isles.md#duskwick-kit),
[dungeons.md#hollows](../bible/dungeons.md#hollows). Where the two differ, the brief follows what was built and
approved. Sizes, boxes, triangles and primitive counts were measured with a script over the built geometry, without the
ink hull.

**If you only make a few**, these are seen most and gain most: `npc_kinako`, `enemy_sizzle_beetle`, `enemy_coco_clonk`,
`prop_duskwick_stilt_house`, `prop_duskwick_long_house`, `kit_bench`. Wait with `npc_wick`, `npc_wickling`, `npc_mote`
and `int_wall_low`: their briefs say why.

**How to use a brief**

1. Generate a turnaround sheet from the **Image prompt**: the preamble of [art-audio
   §1.1](../bible/art-audio.md#preamble), then the `sheet` suffix of [§1.2](../bible/art-audio.md#kinds), then the
   subject quoted here. Then generate the model from the **3D prompt** with the 3D generator of your choice, using the
   sheet as reference.
2. Put the model in its place. **Size** says which of four ways. The first three are as in [batch 02](batch-02.md); the
   last is new:
   - **`height: <m>`, normalised** (it stands on the floor, in its own middle): `node tools/normalize_glb.mjs IN.glb
     <the slot's path> --tris <poly budget> [--yaw DEG]`. Use `--info` first to see its size and triangles, and `--yaw`
     if it does not face +Z.
   - **In its frame**: do **not** normalise it. In any 3D editor scale it to metres, move it into the box given under
     **Size** (x across, y up, z toward the viewer; the origin stays where it is), apply the transforms and export. Its
     manifest line has `height: 1`, which means metres as they are.
   - **By hand** (its middle is not where it stands, or it has named parts the code moves or hides; the normaliser joins
     every mesh into one): place the origin, scale it as the brief says and export.
   - **A kit mesh** (`kit_*`, `gate_star_door`, `duskwick_*`, `prop_duskwick_*` but for the boat): the game draws these
     by the hundred in few draws, and reads a mesh of its own kind: vertex colours instead of a texture, and two marks a
     corner, what glows and what gets ink. **A textured GLB put straight into such a slot is ignored** and the code
     model stays. One command makes it: `node tools/kit_mesh.mjs IN.glb <the slot's path> <slot> --box "<the box under
     Size>" --tris <poly budget> [--yaw DEG] [--glow '#hex:strength']`. It scales the model by the height of the box,
     sets it on the box's floor and centres it, bakes the texture into the corners, and prints by how much it is wider
     or narrower than the box. Where a part must meet something the game draws, add `--stretch`.
3. Uncomment the `<key>` line in the `models` block of `assets/manifest.js`. It holds the key, the path (Duskwick's own
   lie under `assets/realms/duskwick/`: make the folder if it is not there) and the `height`.
4. Load the game (Duskwick: `?debug=1&realm=duskwick`). Check the test named under **Acceptance** (`node
   tests/inpage.mjs <suite>`), and take a side-by-side screenshot with the code version.

**Rules**

- Pip's GLB (`hero`) is never re-briefed or replaced. Hood trims tint it.
- No brief names another game, studio or artist. Every 3D prompt ends with the template's fixed sentence.
- The keys are the manifest slots in `assets/manifest.js`, the ones the code reads.
- **Ink.** Out on the land and on the folk the engine draws an ink line round every separate shape of a GLB. So seams
  between planks, eyes, whiskers and buttons belong in the texture, and a thin thing (a wing, an awning) needs a
  thickness, or the line covers its back in black. In the Hollows (`int_*`) and on the jam jar there is no ink at all.
  Do not paint one to make up for it.
- **Vertex colours are coarse.** A kit mesh of 300 triangles has some 200 places to hold a colour. Ask the generator for
  flat areas of colour, and give an edge in the mesh to what must be sharp.
- One mesh, one material, one atlas, unless the brief names nodes.
- **The bundle.** What belongs to Duskwick (`realm: 'duskwick'`) downloads with the land: 1.96 MB of pictures today, 2.5
  MB the limit without GLBs and 4 MB with them. The kit and the folk are in the first download, 28.4 MB of 30: compress
  them (`tools/normalize_glb.mjs` keeps a compressed file compressed) and run `node tools/build-pages.mjs`, which says
  what is over.

**What drops in with no code change, and what does not yet**

- **Tried on 2026-12-25** with all 36 slots filled by a GLB: the code models themselves, exported with plain colours and
  brought in by the way their brief gives, the kit's through `tools/kit_mesh.mjs`. Side by side with the code models on
  Duskwick, on the pier, in both Hollows and by night, every one stood in its place, and the Lamp Round with its scene,
  Flick's flight and both creatures ran without an error.
- The trial led to four changes (S-094). A textured GLB could not get into 21 of the slots at all: `tools/kit_mesh.mjs`
  is the way now. Mote in a GLB showed a white face under his hood. The jam jar got an ink line that turned its glass
  black, and the test that should have seen it looked for the wrong line. The chimney had a brief in the bible and no
  slot.
- A GLB brings **no light of its own** (but for a kit mesh's `--glow`). The briefs say under **Materials** what each
  piece loses.
- A villager in a GLB rocks, bobs, nods and breathes as a whole; no head turns and no wing beats until a code step moves
  the nodes of one. The shipped Miso and Elder Shellby are like that.

**Not in this batch**

- No slot in the manifest: the paper moth lanterns and their cords, the striped poles, the Vault door, the lids of rock
  over the Tube and the Cupboard, the open door of the Long House, the bazaar's bell, board and flags; the sleeping
  acorns and what they lie in; the small curios (a kite, a cairn, chalk moths, shells); the hot pools' rims, driftwood,
  hook posts and small corals; the jetty's planks, posts and bollards; the item-get models of the Chart, the pages, the
  Bright Wick and the spoon.
- The palms, rocks, bushes and tufts of Duskwick are the shipped ones in the land's colours.
- The gate objects of later tools (tide stone, hookbloom, soft earth, thornglass): each comes with the milestone of its
  tool.
- `docs/art/ref/` has no turnaround sheet of Granny Wick, Flick or Kinako: S-088 and S-092 asked for them (docs only)
  and they were never painted. Their portraits are the reference.

---

## The folk of Wickhaven, Kinako and Mote

### ART BRIEF: Granny Wick (`npc_wick`)

- **What and where:** the last Lamplighter, a very old moon moth: before the Long House by day, at the Tower's foot from
  six to nine in the evening; code version in S-088 (`js/moth.js`, moved by `js/npcs.js`). Her painted face is
  `assets/ui/portraits/portrait_wick.webp`: use it as the reference.
- **Silhouette:** a small round body in a cloak of two wide wings whose tails brush the floor, and a brass pole taller
  than she is with a lit lamp on its hook; reads as "somebody with a light" from 30 m. Shapes: a bell of fluff, two
  leaf-shaped wings, a ball, two feathers, a thin pole.
- **Size:** 0.95 m tall to the crown, 1.12 m with her feelers, × 0.7 m wide × 0.95 m deep with her wing tails, which
  trail 0.6 m behind; the pole stands beside her right hand, 0.42 m from the middle, and is 1.39 m high; manifest
  `height: 1.1`. **By hand** (the normaliser would make the pole 1.1 m high and her a head shorter): export at 1 unit =
  1.1 m, the origin between her feet.
- **Palette:** wings `#cfeedd`, eyespots `#b8a6e0`, their rings `#f2b45a`, wing tails `#a8d8c0`, fluff `#fff4e0`, shawl
  `#5a3d6b` (outline `#3a2a20` is drawn by the engine; never paint it on). Small things: ruff `#ffffff`, spectacles and
  shawl hem `#f2c94c`, pole `#c99a4a`, its lamp `#ffcf7a`, candle `#fff8e6`.
- **Materials:** toon base, the fluff in soft lobes, the wings thin cushions with a thickness (3 cm at the middle), no
  alpha edges; nothing emissive or transparent. The engine draws an ink line round every separate shape: paint eyes,
  lashes, whiskers, cheeks and the mouth **into the texture**, or each gets a ring of its own; one texture atlas ≤
  1024², no PBR maps, no normal map. **What a GLB loses today:** her lamp and her candle do not shine and the candle
  does not go out and catch again (the soft light round the lamp goes too), her wings do not stir, her head does not
  turn to Pip. Until a code step moves the nodes of a GLB she is better in code by night.
- **Poly budget:** 6,000 tris (the code version: 1,596).
- **Pose / animation:** standing, facing +Z, wings folded round her, the pole upright in her right hand, the candle in
  her left, a dry fond smile. It survives a sway of 1.5°, a bob of 0.06 m, a nod while she talks and a breath of 2 %.
- **Named nodes:** none read today; keep `head`, `armL`, `armR` (the wings), `extra` (pole and candle), `lamp` and
  `flame` as separate nodes with their origins at the joint, for the code step that lights and moves them.
- **Code fallback:** `js/moth.js:mothParts` (7 parts, 1,596 tris).
- **Image prompt:** preamble + `sheet` + "A tiny, very old moon moth grandmother with large pale mint wings with lilac
  eyespots ringed in gold folded around her like a cloak, long trailing wing tails, a fluffy white collar, feathery
  antennae, round gold spectacles, a plum shawl, holding a tall brass pole with a tiny glowing lamp. Palette: #cfeedd
  #b8a6e0 #5a3d6b #c99a4a."
- **3D prompt:** "Stylised low-poly toy figure, soft rounded forms, hand-painted texture: a tiny very old moon moth
  grandmother, an original character, 0.95 m tall, large pale mint (#cfeedd) wings with lilac (#b8a6e0) eyespots ringed
  in gold (#f2b45a) folded round her like a cloak, long mint (#a8d8c0) wing tails trailing on the floor, cream (#fff4e0)
  fluff, a white collar ruff, two feathery antennae, round gold spectacles, a plum (#5a3d6b) shawl, holding a brass
  (#c99a4a) pole 1.4 m high with a small lamp on its hook and a stub of candle, neutral standing pose. Original design.
  Single mesh, game-ready, under 6000 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `npc_wick` at `height` 1.1; its named nodes and origin are as above; the `duskwick`
  tests "Wickhaven's people (S-088) …" and "Granny Wick at dusk (S-088) …" pass, but for what they ask of her lamp and
  candle; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Flick (`npc_flick`)

- **What and where:** Granny Wick's great-grandchild, a small moth who is wide awake when the whole town dozes: on Wick
  Square, and flying ahead of Pip in the Lamp Round; code version in S-088 (`js/moth.js`). Her painted face is
  `assets/realms/duskwick/ui/portrait_flick.webp`.
- **Silhouette:** a ball of fluff under a cap far too big for it, two round golden wings out to the sides, a toy pole
  with a paper lantern; reads as "the small one with the cap" from 15 m. Shapes: a small bell, a big ball, a drum of a
  cap, two round wings.
- **Size:** 0.55 m tall to the crown, 0.63 m with her cap, × 0.59 m wide × 0.41 m deep; manifest `height: 0.55`. **By
  hand** (the normaliser would centre her on the lantern and count the cap): export at 1 unit = 0.55 m, the origin
  between her feet.
- **Palette:** wings `#f2b45a`, eyespots and lantern `#ff8f7a`, fluff `#fff4e0`, cap `#2b2238`, badge `#c99a4a`, toy
  pole `#8a5a30` (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base, soft fluff, the wings thin cushions with a thickness; nothing emissive or transparent. The
  engine draws an ink line round every separate shape: paint eyes, lashes, whiskers, cheeks and the mouth **into the
  texture**, or each gets a ring of its own; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB loses
  today:** her wings do not flutter, her lantern does not shine or flicker, her head does not turn. She still flies
  ahead in the Lamp Round, but like a balloon.
- **Poly budget:** 2,500 tris (the code version: 1,486).
- **Pose / animation:** standing, facing +Z, wings half spread, the pole in her right hand, mouth open in a laugh, the
  cap down over one eye. It survives a sway of 1.5°, a hop, and flying 2 m over the planks.
- **Named nodes:** none read today; keep `head`, `armL`, `armR` (the wings, origins at the shoulder) and `lamp` as
  separate nodes for the code step that moves them.
- **Code fallback:** `js/moth.js:mothParts` (6 parts, 1,486 tris).
- **Image prompt:** preamble + `sheet` + "A small, fuzzy, wide-eyed young moth girl with orange-gold wings with coral
  eyespots, a dark lamplighter's cap far too big for her sliding over one eye, holding a toy pole with a paper lantern,
  bursting with excitement. Palette: #f2b45a #ff8f7a #fff4e0 #2b2238."
- **3D prompt:** "Stylised low-poly toy figure, soft rounded forms, hand-painted texture: a small fuzzy young moth girl,
  an original character, 0.55 m tall, round orange-gold (#f2b45a) wings with coral (#ff8f7a) eyespots, cream (#fff4e0)
  fluff, short feathery antennae, an oversized dark (#2b2238) lamplighter's cap with a small brass (#c99a4a) badge
  sliding over one eye, a brown (#8a5a30) toy pole with a round coral paper lantern, laughing, neutral standing pose.
  Original design. Single mesh, game-ready, under 2500 triangles, feet at the origin, facing forward, no base plate, no
  text."
- **Acceptance:** drops in through `npc_flick` at `height` 0.55; its named nodes and origin are as above; the `duskwick`
  test "the Lamp Round: Flick flies ahead of him …" passes; "Wickhaven's people (S-088) …" and "their sounds and what is
  seen of each …" but for her wings and her lantern; side-by-side screenshot with the code version in the PR.

### ART BRIEF: A Wickling (`npc_wickling`)

- **What and where:** the moth folk of Wickhaven, six of them in one slot: Taper, Mallow, Dimmity and three more; drowsy
  until the stilt lamps burn again; code version in S-088 (`js/moth.js`, a look record each in `js/content/looks.js`).
- **Silhouette:** a plump bell of cream fluff with a big round head, two feathers and two round wings like ears of cloth
  at its sides; reads as "a sleepy moth" from 20 m. Shapes: a bell, a ball, two round cushions, two feathers.
- **Size:** 0.75 m tall to the crown and 0.83 m with its feelers × 0.79 m wide × 0.48 m deep (the code version of Mallow
  without his pole); the six are 0.62 to 0.85 m; manifest `height: 0.75`; manifest `height: 0.75` (the GLB is normalised
  to 1 unit, the engine scales).
- **Palette:** fluff `#f3e6d0`, wings `#c9a46b`, eyes `#2a1a12` (outline `#3a2a20` is drawn by the engine; never paint
  it on). In code the six differ: wings `#8f7aa8`, `#c9a46b`, `#7fb3a8` or `#d9a0a0`, caps `#3fa79a`, aprons `#2b2238`.
- **Materials:** toon base, soft fluff, the wings thin cushions with a thickness; nothing emissive or transparent. The
  engine draws an ink line round every separate shape: paint eyes, lashes, whiskers, cheeks and the mouth **into the
  texture**, or each gets a ring of its own; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB loses
  today:** all six become the same moth, the same size: names, voices and lines stay, caps, aprons, poles and cans go.
  And nobody is seen to sleep or wake: the lids, the drooping wings, the stretch and the flutter of the Lamp Round are
  the code rig's. **Wait with this one** until a code step reads tints, sizes and nodes from the look records.
- **Poly budget:** 3,500 tris (the code version: 1,349).
- **Pose / animation:** standing, facing +Z, wings half open at its sides, eyes open, a small smile. It survives a sway
  of 1.5°, a hop of 0.2 m and a breath of 2 %.
- **Named nodes:** none read today; keep `head`, `lids` (the lids shut), `armL`, `armR` (the wings), `cap` and `apron`
  as separate nodes for the code step above.
- **Code fallback:** `js/moth.js:mothParts` (5 parts, 1,349 tris).
- **Image prompt:** preamble + `sheet` + "A plump drowsy moon moth villager with a big round head, cream fluff, dusty
  sand-gold round wings held at its sides, two feathery antennae, half-closed eyes and a small smile, no clothes.
  Palette: #f3e6d0 #c9a46b #e8ccb2 #2a1a12."
- **3D prompt:** "Stylised low-poly toy figure, soft rounded forms, hand-painted texture: a plump small moon moth
  villager, an original character, 0.75 m tall, a bell of layered cream (#f3e6d0) fluff on two small paws, a big round
  head with dark (#2a1a12) friendly eyes, two feathery antennae, two round sand-gold (#c9a46b) wings held at its sides
  like cloth, no clothes, neutral standing pose. Original design. Single mesh, game-ready, under 3500 triangles, feet at
  the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `npc_wickling` at `height` 0.75; `tools/normalize_glb.mjs` passes; the `duskwick`
  tests "Wickhaven's people (S-088) …" and "the town with everybody in it (S-088) …" pass; "drowsy and awake …" and the
  Lamp Round's waking tests cannot, see above; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Kinako (`npc_kinako`)

- **What and where:** Miso's twin brother, who sells from the Floating Bazaar: on the bazaar pier of Duskwick; code
  version in S-092 (`js/cat.js`). His painted face is `assets/ui/portraits/portrait_kinako.webp`; Miso's model
  (`npc_cat`) is his sister in shape.
- **Silhouette:** a round cat with a big head, big ears and a captain's cap, a waistcoat that flares, one arm up with a
  golden spoon; reads as "a salesman" from 25 m. Shapes: a bell, a big ball, two soft triangles, a flat cap, a raised
  arm.
- **Size:** 1.1 m tall with his cap × 0.89 m wide with the raised arm × 0.72 m deep, his tail curling behind to his
  left; manifest `height: 1.1`. **By hand** (the normaliser would centre him between his spoon and his tail): export at
  1 unit = 1.1 m, the origin between his feet.
- **Palette:** fur `#e2c79a`, stripes `#b8894a`, muzzle and belly `#fff0d8`, waistcoat `#6b4a8c`, neckerchief `#3fa79a`,
  cap `#2b2238` (outline `#3a2a20` is drawn by the engine; never paint it on). Small things: gold trim `#f5c040`, star
  and spoon `#f2c94c`, pins `#ff8f7a` and `#7fd3d0`. The sun pales sand to grey: paint the fur a step deeper than its
  hex, as the code does (`#e1ae72`).
- **Materials:** toon base; nothing emissive or transparent; a small gold star on the cap and no letter. The engine
  draws an ink line round every separate shape: paint eyes, lashes, whiskers, cheeks and the mouth **into the texture**,
  or each gets a ring of its own. (Seen in the trial: whiskers as separate shapes come out as thick black bars); one
  texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB loses today:** the arm with the spoon does not go up
  to the light, his head does not turn to Pip and his tail does not sway.
- **Poly budget:** 6,000 tris (the code version: 5,370).
- **Pose / animation:** standing, facing +Z, right arm raised with the spoon held up like a treasure, left paw out, a
  huge open grin. It survives a sway of 1.5°, a bob of 0.06 m and a nod while he talks.
- **Named nodes:** none read today; keep `head`, `armL` and `armR` (with the spoon) as separate nodes, their origins at
  the joint.
- **Code fallback:** `js/cat.js:catParts` (4 parts, 5,370 tris).
- **Image prompt:** preamble + `sheet` + "A sandy-beige tabby cat merchant with toffee stripes and wide sparkling eyes,
  a flashy purple waistcoat with gold trim covered in colourful pin badges, a teal neckerchief, a small dark captain's
  cap with a small gold star badge, holding up a shiny spoon like a treasure, huge salesman grin. Palette: #e2c79a
  #6b4a8c #3fa79a #f2c94c."
- **3D prompt:** "Stylised low-poly toy figure, soft rounded forms, hand-painted texture: a round sandy-beige (#e2c79a)
  tabby cat merchant, an original character, 1.1 m tall, a big head with wide open eyes and big ears, toffee (#b8894a)
  stripes, a cream (#fff0d8) muzzle, a purple (#6b4a8c) open waistcoat with gold trim and round pin badges, a teal
  (#3fa79a) neckerchief, a small dark (#2b2238) captain's cap with a gold star, the right arm raised holding a golden
  (#f2c94c) spoon, a striped tail, standing. Original design. Single mesh, game-ready, under 6000 triangles, feet at the
  origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `npc_kinako` at `height` 1.1; its named nodes and origin are as above; the `duskwick`
  tests that begin "Kinako's Floating Bazaar (S-092)", "Kinako's counter (S-092)" and "the pier with the boat at its end
  …" pass; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Mote (`npc_mote`)

- **What and where:** the Lamp Thief, a child of light in a patched cloak: over the window ledge of the Lamplighters'
  Tower in chapter 8, and in many later scenes; code version in S-090 (`js/models.js`, lit and moved by
  `js/starkin.js`). His painted card is `assets/ui/cards/card_mote.webp`.
- **Silhouette:** a small cone of cloak that trails into a wisp of light instead of feet, a pointed hood with two glints
  in it, three tiny jars at the hem; reads as "a light that has put on a coat" from 20 m. Shapes: a cone, a ball with a
  point, a curl.
- **Size:** 1.09 m from the wisp's tip to the hood's point (1.0 m to the crown of his head) × 0.68 m wide × 0.71 m deep;
  he hovers 0.2 m over the ground by himself; manifest `height: 1`. **By hand** (his forms are nodes): export in metres,
  the origin at the wisp's tip, under his middle.
- **Palette:** light `#fff2c4`, its warm edge `#ffcf7a`, cloak `#2a3358`, stitches `#e8b86a`, sea-glass patch `#7fd3d0`,
  jars `#f2c94c` (outline `#3a2a20` is drawn by the engine; never paint it on). More patches: sailcloth `#e9d8b0`, moth
  wing `#c9b6ec`, `#cfeedd`; face `#fff8e6`, eyes `#2a1a12`, mouth `#c98b4b`, brooch `#ffe9a8` with its crack `#8a6a3a`.
  Paint the cloak one step lighter, `#574f80` where the light falls: he is seen at night.
- **Materials:** toon cloth for the cloak, plain bright colours for the light, nothing transparent. The soft glow behind
  him and the pool of light on the ground are the game's and stay. The engine draws an ink line round every separate
  shape: paint eyes, lashes, whiskers, cheeks and the mouth **into the texture**, or each gets a ring of its own; one
  texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB loses today:** he does not shine by himself: his light
  is a painted colour in the world's light, so his face is grey by night, and he does not flicker or redden when he is
  upset; his line is ink and not gold. **Wait with this one** until a code step gives the nodes `skull`, `light`,
  `wisp`, `jars`, `glints` and `face` their unlit material.
- **Poly budget:** 5,000 tris (the code version: 1,872).
- **Pose / animation:** floating upright, facing +Z, arms not seen, a little worried. The code bobs him 0.3 m, swings
  the wisp and the jars, dips the head as he starts and stretches him in flight.
- **Named nodes:** `body` (all of him) with `cloak`, `light`, `wisp`, `jars`, `cowl` (the hood laid back), `brooch`,
  `pendant`, and `head` with `skull`, `face`, `eyes`, `mouth`, `brows`, `glints` (two lights in the hood's dark),
  `hood`. The game shows some and hides others: cloaked `glints`, `hood`, `brooch`; open `skull`, `face`, `eyes`,
  `brows`, `mouth`, `cowl`, `brooch`; bright the same with `pendant` for the brooch. Pivots: `head` and all on the neck
  at y 0.6, `cloak` 0.635, `light` and `body` 0.45, `wisp` 0.32, `jars` 0.28.
- **Code fallback:** `js/models.js:starkinDef` (16 parts, 1,872 tris).
- **Image prompt:** preamble + `sheet` + "A small star-child made of soft pale-gold light, a round glowing face with two
  small dark dot eyes and a tiny worried mouth, inside a patched navy-violet hooded cloak stitched from sea-glass,
  sailcloth and moth-wing scraps, three tiny firefly jars at the hem, a cracked glass lens for a brooch, no feet: the
  cloak trails into a wisp; the hood shown up and laid back. Palette: #fff2c4 #2a3358 #7fd3d0 #f2c94c."
- **3D prompt:** "Stylised low-poly toy figure, soft rounded forms, hand-painted texture: a small star-child made of
  pale-gold (#fff2c4) light, an original character, 1.0 m tall, a round face with two dark dot eyes and a tiny mouth, a
  patched navy-violet (#2a3358) cloak with sea-glass (#7fd3d0), sailcloth (#e9d8b0) and lilac moth-wing patches and gold
  (#e8b86a) stitches, three tiny glowing (#f2c94c) jars at the hem, a cracked lens brooch, no feet: a curl of light
  under the cloak; as separate pieces a pointed hood standing up, the same hood laid back as a collar, and the head.
  Original design. Single mesh, game-ready, under 5000 triangles, feet at the origin, facing forward, no base plate, no
  text."
- **Acceptance:** drops in through `npc_mote` at `height` 1; its named nodes and origin are as above; the `duskwick`
  tests "mote, a GLB for him …" and those that begin "the Lamp Thief:" pass, but for the one on his light; side-by-side
  screenshot with the code version in the PR.

### ART BRIEF: Mote's scrap lamp (`prop_scrap_lamp`)

- **What and where:** what Mote leaves by a beacon he has taken the light from: a jam jar with a cold wick and a note
  folded in it, on a burnt spiral that the game draws; in no land yet but by a stone in a Duskwick Hollow (S-093b), from
  M13 on one on each of the three isles; code version in S-090b (`js/props.js`, placed by `js/mote-traces.js`).
- **Silhouette:** a squat jam jar with its wire handle raised; reads as "somebody's poor lamp" from 4 m. Shapes: a short
  bulging cylinder, a half ring of wire, a small folded sheet.
- **Size:** 0.25 m tall with its handle × 0.18 m wide × 0.18 m deep; manifest `height: 1`. **By hand** (the paper goes
  by itself): in metres as they are, the origin under its middle.
- **Palette:** glass `#e8f0f2`, wire `#8a8f98`, paper `#f3ead8`, cold wick `#f2b45a` (outline `#3a2a20` is drawn by the
  engine; never paint it on).
- **Materials:** glass a material of its own with alpha 0.45 (glTF `BLEND`), drawn over what is in it; wire, wick and
  paper opaque; nothing emissive: the wick is cold. The engine draws no ink on this one; one texture atlas ≤ 1024², no
  PBR maps, no normal map.
- **Poly budget:** 600 tris (the code version: 212).
- **Pose / animation:** still, the handle up, the paper leaning on the glass.
- **Named nodes:** `note`, the folded paper alone: it is hidden once there is nothing more to read.
- **Code fallback:** `js/props.js:scrapLamp` (8 primitives, 212 tris).
- **Image prompt:** preamble + `sheet` + "A small empty glass jam jar with a raised wire handle, a cold stub of wick and
  a folded handwritten note inside. Palette: #e8f0f2 #8a8f98 #f3ead8 #f2b45a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small squat glass (#e8f0f2,
  half transparent) jam jar 0.19 m high with a raised grey (#8a8f98) wire bail handle, a cold amber (#f2b45a) wick on
  its floor, and as a separate piece named note a small folded cream (#f3ead8) paper leaning inside it. Original design.
  Single mesh, game-ready, under 600 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `prop_scrap_lamp` at `height` 1; its named nodes and origin are as above; the
  `duskwick` tests that begin "mote-trace" pass; side-by-side screenshot with the code version in the PR.

---

## Duskwick's creatures

### ART BRIEF: Sizzle Beetle (`enemy_sizzle_beetle`)

- **What and where:** the charger of the Ember Sands: it digs itself out of the hot sand, hisses and runs at Pip in a
  straight line; code version in S-089 (`js/models.js`, moved by `js/ai/charger.js`). Its painted card is
  `assets/realms/duskwick/ui/card_sizzle_beetle.webp`: use it as the reference.
- **Silhouette:** a round dome with a gold seam and rim, low to the ground, a small head with big eyes before it; reads
  as "a beetle, and it looks at me" from 15 m. Shapes: a half ball, a small ball, six short legs.
- **Size:** 0.55 m tall × 0.8 m wide × 0.9 m long (the code version); manifest `height: 0.55` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** shell `#2b2238`, rim and seam `#f2b45a`, belly `#ec5c20`, head `#5d4a68`, legs `#4a3a50`, eyes `#fff3d8`
  (outline `#3a2a20` is drawn by the engine; never paint it on). The shell has a sheen of dusk, `#65528a`, toward its
  top, or its round is lost against black sand.
- **Materials:** toon base, a smooth shell; nothing emissive or transparent. The engine draws an ink line round every
  separate shape: paint eyes, lashes, whiskers, cheeks and the mouth **into the texture**, or each gets a ring of its
  own; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB loses today:** the belly does not glow
  brighter as it winds up, the legs do not patter and do not wave when it lies on its back; the stripe on the ground,
  the hiss and the flip stay, so it is fair without.
- **Poly budget:** 3,000 tris (the code version: 1,196).
- **Pose / animation:** standing, facing +Z, legs under it, the belly seen as an orange band under the rim, whole from
  below. It survives squash and stretch of 15 %, being rolled on to its back about its long axis and a shake.
- **Named nodes:** none read today; keep `belly`, `head`, `legsA` and `legsB` (front and back left with middle right,
  and the others) as separate nodes for the code step that moves them.
- **Code fallback:** `js/models.js:enemyDef` (5 parts, 1,196 tris).
- **Image prompt:** preamble + `sheet` + "A round black-and-gold dome beetle with a softly glowing ember-orange belly, a
  small head with big friendly eyes and two short feelers, little stubby legs. Palette: #2b2238 #f2b45a #ec5c20
  #fff3d8."
- **3D prompt:** "Stylised low-poly toy creature, soft rounded forms, hand-painted texture: a cute round dome beetle, an
  original creature, 0.55 m tall and 0.9 m long, a smooth black-violet (#2b2238) half-ball shell with a gold (#f2b45a)
  rim and seam, an ember-orange (#ec5c20) belly showing under the rim, a small mauve (#5d4a68) head with big cream
  (#fff3d8) eyes and two short feelers with gold tips, six stubby (#4a3a50) legs, neutral standing pose. Original
  design. Single mesh, game-ready, under 3000 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `enemy_sizzle_beetle` at `height` 0.55; `tools/normalize_glb.mjs` passes; the
  `duskwick` tests that begin "duskwick creatures:" and "sizzle beetle:" pass; side-by-side screenshot with the code
  version in the PR.

### ART BRIEF: Coco Clonk (`enemy_coco_clonk`)

- **What and where:** the lobber under Duskwick's palms: a round little monkey with half a coconut for a hat, who lobs
  coconuts from 8 to 12 m; code version in S-089 (`js/models.js`, moved by `js/ai/lobber.js`). Its painted card is
  `assets/realms/duskwick/ui/card_coco_clonk.webp`: use it as the reference.
- **Silhouette:** two brown balls, one on the other, under a coconut helmet with a teal sprig; reads as "a monkey in a
  hat" from 15 m. Shapes: two balls, a half ball, two round ears, two short arms.
- **Size:** 0.7 m tall with the sprig × 0.57 m wide × 0.59 m deep with its tail (the code version); manifest `height:
  0.7` (the GLB is normalised to 1 unit, the engine scales).
- **Palette:** fur `#b07a4a`, face `#f3d7b0`, helmet `#6b4a2e`, its rim `#f6ead6`, leaves `#3fa79a`, eyes `#2a2440`
  (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent. The engine draws an ink line round every separate shape:
  paint eyes, lashes, whiskers, cheeks and the mouth **into the texture**, or each gets a ring of its own. Paint the
  face a little lighter than its hex: the code's has a light of its own, so that it is seen at night; one texture atlas
  ≤ 1024², no PBR maps, no normal map. **What a GLB loses today:** its arms do not lift the coconut: the coconut is over
  its head all the same, with the wobble of the whole body and the ring on the ground, so the throw can be read.
- **Poly budget:** 3,000 tris (the code version: 1,183).
- **Pose / animation:** sitting upright, facing +Z, arms at its sides, tail curled behind. It survives squash and
  stretch of 15 %, a wobble and a hop back of 2 m.
- **Named nodes:** none read today; keep `hat`, `armL`, `armR` (origins at the shoulder) and `tail` as separate nodes
  for the code step that moves them.
- **Code fallback:** `js/models.js:enemyDef` (5 parts, 1,183 tris).
- **Image prompt:** preamble + `sheet` + "A round little tan monkey with a cream face and round ears, wearing half a
  coconut shell as a helmet with a teal leaf tuft on top, sitting. Palette: #b07a4a #f3d7b0 #6b4a2e #3fa79a."
- **3D prompt:** "Stylised low-poly toy creature, soft rounded forms, hand-painted texture: a cute ball-shaped little
  monkey, an original creature, 0.7 m tall, tan (#b07a4a) fur, a cream (#f3d7b0) face with big dark (#2a2440) eyes,
  round ears, half a brown (#6b4a2e) coconut shell with a pale rim for a helmet, a tuft of three teal (#3fa79a) leaves
  on it, short arms, a curled tail, sitting upright. Original design. Single mesh, game-ready, under 3000 triangles,
  feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `enemy_coco_clonk` at `height` 0.7; `tools/normalize_glb.mjs` passes; the `duskwick`
  tests that begin "duskwick creatures:" and "coco clonk:" pass; side-by-side screenshot with the code version in the
  PR.

---

## Duskwick's landmarks and houses

All of these are **kit meshes** (see above): the texture ends up as one colour a corner, so what must be read from afar
(a window, a band of gold, a shutter) needs edges of its own in the mesh.

### ART BRIEF: The Lamplighters' Tower (`prop_duskwick_tower`)

- **What and where:** the old light of Duskwick on its headland, outside: its door is locked and its lamp dark until Act
  Two ends; code version in S-084b (`js/realms/props/duskwick-tower.js`).
- **Silhouette:** a tall round tower of stacked stones that tapers gently, a glass lamp room and a slate cone on top,
  one round window two thirds up and a wooden stair that zigzags up **one side only**; reads as "the lighthouse that is
  out" from 200 m.
- **Size:** 28.62 m tall × 13.49 m wide × 11.35 m deep (the code version); the wall 9 m across at the foot, 6 m under
  the lamp room. **A kit mesh**: `--box "-8.38,5.11 -0.65,27.97 -5.49,5.86"` (metres, x across, y up, z toward the
  viewer); manifest `height: 28`, which this kind of slot does not read.
- **Palette:** stone `#d9cdb4`, its shadow `#a89a80`, slate `#4a4458`, brass `#b08a45`, stair wood `#8d6f4e`, moss
  `#7f9a5a` (outline `#3a2a20` is drawn by the engine; never paint it on). The code lays the stone deeper (`#8c7c5f` to
  `#c6b087`), because the sun pales it.
- **Materials:** toon stone, slate and wood in vertex colours. **Leave out** what the game draws: the glass of the lamp
  room (y 21.3 to 24.1, r 3) and of the round window (its middle at y 19.2, r 0.7, looking south-west), the great lamp
  on the lamp room's floor (y 20.6), and the planks, treads and ropes of the stair. **Keep** the posts and braces that
  carry it (`TOWER_POSTS`), the ledge under the window (y 18), the gallery and the porch; vertex colours in the end:
  paint one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 7,000 tris (the code version: 6,768; the slot keeps the code's own far shape of 580).
- **Pose / animation:** still; from y −0.65, so that no gap shows on the slope. It stands unturned: x east, z south; the
  door with its brass moth looks south-west, the stair is on the west face (x −8.4 to −5.2, z −5.3 to 5.3).
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/realms/props/duskwick-tower.js:towerModel` (183 primitives, 6,768 tris).
- **Image prompt:** preamble + `sheet` + "A tall round lighthouse-like tower of pale stacked stones, one round window
  two thirds up, a glass lamp room at the top, a slate cone roof topped by a small brass spiral, a wooden outside stair
  of six straight flights zig-zagging up one side only, a small porch with a door with a brass moth, soft moss at the
  base. Palette: #d9cdb4 #4a4458 #b08a45 #8d6f4e."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a stone tower 28 m tall, a
  tapering round body of stacked pale (#d9cdb4) stones 9 m across at the foot, one round window opening at 19 m, an open
  lamp room without glass, a slate (#4a4458) cone cap with a small brass (#b08a45) spiral, a wooden (#8d6f4e) frame of
  posts and braces for a stair zig-zagging up one side only, a small porch, moss at the base. Original design. Single
  mesh, game-ready, under 7000 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `prop_duskwick_tower` at `height` 28; `tools/kit_mesh.mjs` prints no more than 0.1 m
  against the box; the `duskwick` tests "the Tower (S-084b): Knock at its locked door …", "Save & Quit on the Tower's
  stair …" and "the landmarks (S-084b) …" pass; walk the stair to the ledge in both cameras: no post stands on the
  planks; side-by-side screenshot with the code version in the PR.

### ART BRIEF: The Wick Mast (`prop_duskwick_wick_mast`)

- **What and where:** the mast in the middle of Wick Square, from whose top the strings of paper lanterns fan out over
  the town; code version in S-084b (`js/realms/props/duskwick-landmarks.js`).
- **Silhouette:** three thin driftwood poles lashed into one, three crooked crossbars and a hoop near the top; reads as
  "a maypole for lamps" from the jetty.
- **Size:** 16.34 m tall × 4.76 m wide × 4.14 m deep (the code version); the foot 1.7 m across, the crossbars 5.0, 4.2
  and 3.2 m long at y 3.2, 8.0 and 11.8. **A kit mesh**: `--box "-2.38,2.38 -0.33,16.01 -2.07,2.07"` (metres, x across,
  y up, z toward the viewer); manifest `height: 16`, which this kind of slot does not read.
- **Palette:** driftwood `#bd9f72`, its shadow `#7a5d40`, rope `#c9b48a`, hoop `#b55d4c`, brass moth `#b08a45` (outline
  `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon wood and rope. **Leave out** the lanterns, their cords and the lamp at the top: the game hangs
  them. They are tied to the hoop, 0.85 m from the axis at y 14.5: it must be there; vertex colours in the end: paint
  one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 1,800 tris (the code version: 1,390).
- **Pose / animation:** still; a rope ladder on its north side (−z) up to the first crossbar, for show.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/realms/props/duskwick-landmarks.js:wickMast` (51 primitives, 1,390 tris).
- **Image prompt:** preamble + `sheet` + "A tall mast of three silvery driftwood poles lashed with rope, three
  crossbars, a red hoop near the top, a small brass moth for a weather vane, a rope ladder at the foot. Palette: #bd9f72
  #7a5d40 #c9b48a #b55d4c."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a 16 m tall mast of three thin
  silvery-brown (#bd9f72) driftwood poles lashed together with rope (#c9b48a), three crooked crossbars, a red (#b55d4c)
  wooden hoop 1.7 m across near the top, a small brass (#b08a45) moth on the tip, a rope ladder at the foot. Original
  design. Single mesh, game-ready, under 1800 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `prop_duskwick_wick_mast` at `height` 16; `tools/kit_mesh.mjs` prints no more than
  0.1 m against the box; the `duskwick` tests "the landmarks (S-084b) …" and "the lanterns (S-084b) …" pass, and every
  string ends at the hoop; side-by-side screenshot with the code version in the PR.

### ART BRIEF: A basalt chimney (`duskwick_chimney`)

- **What and where:** the Three Chimneys in the surf of the Ember Sands, one model three times, 11 to 18 m high; code
  version in S-084b (`js/realms/props/duskwick-landmarks.js`). Its slot in the manifest is new (S-094).
- **Silhouette:** a black stack of six-sided columns, highest in the middle and stepping down outward, with thin bands
  of gold; reads as "organ pipes with steam on them" from across the isle.
- **Size:** 22.15 m tall × 15.82 m wide × 16.32 m deep (the code version); the middle columns 18 to 20.9 m high, the
  ring that stops Pip 7 m out. **A kit mesh**: `--box "-7.39,8.43 -1.20,20.95 -7.82,8.50"` (metres, x across, y up, z
  toward the viewer); manifest `height: 18`, which this kind of slot does not read.
- **Palette:** basalt `#3b3540`, its light sides `#6a6078`, wet foot `#1c1a20`, gold bands `#f2b45a` (outline `#3a2a20`
  is drawn by the engine; never paint it on).
- **Materials:** toon rock; the steam is the game's own. The land has a stack of its own inside this one, up to 4.1 m
  from the middle at full height: the model must cover it, and leave the vent in the middle open; vertex colours in the
  end: paint one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 900 tris (the code version: 893).
- **Pose / animation:** still; its foot 1.2 m under the sand. The land sets the width of each (0.79 to 1) and height by
  itself.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/realms/props/duskwick-landmarks.js:chimney` (some 60 columns, 893 tris).
- **Image prompt:** preamble + `sheet` + "A tall black sea stack made of hexagonal basalt columns, highest in the
  middle, stepping down outward, thin bands of gold mineral through them, a dark vent in the top. Palette: #3b3540
  #6a6078 #1c1a20 #f2b45a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a black (#3b3540) basalt sea
  stack 20 m high and 16 m across made of hexagonal columns, the tallest in the middle and shorter ones stepping down
  round them, thin gold (#f2b45a) mineral bands, an open vent in the middle of the top. Original design. Single mesh,
  game-ready, under 900 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `duskwick_chimney` at `height` 18; `tools/kit_mesh.mjs` prints no more than 0.1 m
  against the box; the `duskwick` test "as solid as they are drawn (S-084b) …" passes: walk round one, he stops at the
  rock and not before it or in it; side-by-side screenshot with the code version in the PR.

### ART BRIEF: The Old Fan (`prop_duskwick_old_fan`)

- **What and where:** the frame of the great sea fan on the top terrace of the Coral Steps: its trunk and twelve
  branches; code version in S-084b (`js/realms/props/duskwick-landmarks.js`).
- **Silhouette:** a thick coral trunk that opens into branches all in one plane, like a hand; with the game's six
  painted cards on it, a pink fan 15 m high that is seen from the jetty.
- **Size:** 10.46 m tall × 9.38 m wide × 3.42 m deep (the code version); with the cards 15 m tall and 13 m wide. **A kit
  mesh**: `--box "-4.63,4.75 -0.64,9.82 -1.79,1.63"` (metres, x across, y up, z toward the viewer); manifest `height:
  15`, which this kind of slot does not read.
- **Palette:** trunk `#d9604a`, branches `#ee7a64`, tips `#f6a08c`, old rock and barnacles `#dccfb4` (outline `#3a2a20`
  is drawn by the engine; never paint it on).
- **Materials:** toon coral. **Leave out the lattice**: six painted cards of it (`duskwick_fan_card`) hang on the frame,
  at the places and sizes in `FAN_CARDS`; every branch must end inside one; vertex colours in the end: paint one texture
  ≤ 1024², the tool bakes it.
- **Poly budget:** 2,400 tris (the code version: 856).
- **Pose / animation:** still; flat in the plane z = 0, its face to +z; the trunk goes 0.6 m into the ground.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/realms/props/duskwick-landmarks.js:oldFan` (27 primitives, 856 tris).
- **Image prompt:** preamble + `sheet` + "The bare frame of a giant sea-fan coral: a thick short trunk on old pale rock,
  opening into twelve branches in one flat plane, no fine lattice. Palette: #d9604a #ee7a64 #f6a08c #dccfb4."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: the bare branching frame of a
  giant flat sea-fan coral, 10 m tall and 9 m wide, a thick fluted red-pink (#d9604a) trunk on a foot of pale (#dccfb4)
  old rock, twelve tapering pink (#ee7a64) branches all in one plane, no fine twigs. Original design. Single mesh,
  game-ready, under 2400 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `prop_duskwick_old_fan` at `height` 15; `tools/kit_mesh.mjs` prints no more than 0.1
  m against the box; the `duskwick` tests "the landmarks (S-084b) …" and "its finds on foot (S-086a) …" pass; look at it
  from the reef: no branch sticks out of the lattice; side-by-side screenshot with the code version in the PR.

### ART BRIEF: A stilt house (`prop_duskwick_stilt_house`)

- **What and where:** the round cabins of the Wicklings, eight on their decks over the lagoon, one model; code version
  in S-084b (`js/realms/props/duskwick-landmarks.js`).
- **Silhouette:** a round-shouldered cabin under a pointed straw hat with two long curled tips, like a moth's feelers, a
  round door between two round windows for a face; reads as "somebody asleep under a hat" from 80 m.
- **Size:** 6.58 m tall × 7.18 m wide × 7.17 m deep (the code version); 6.5 m over its deck to the feelers' tips; the
  stilts are the deck's, not the house's. **A kit mesh**: `--box "-3.59,3.59 -0.10,6.48 -3.58,3.58"` (metres, x across,
  y up, z toward the viewer); manifest `height: 6.5`, which this kind of slot does not read.
- **Palette:** planks `#b98a5e`, thatch `#d2a45a`, trim `#2b2238`, door `#3fa79a`, windows `#f2b45a`, flower box and
  ring `#b55d4c` (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon wood and straw; the windows glow by night: `--glow '#f2b45a:0.6'`; vertex colours in the end:
  paint one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 1,600 tris (the code version: 1,598).
- **Pose / animation:** still; the door in the middle of the +z side, its middle at y 1.18, z 2.62; the lantern's hook
  at (1.32, 1.92, 2.98), where the game hangs one. What stops Pip is 2.66 m from the middle.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/realms/props/duskwick-landmarks.js:stiltHouse` (40 primitives, 1,598 tris).
- **Image prompt:** preamble + `sheet` + "A tiny round wooden cabin with a peaked straw roof with two long curling tips
  like moth antennae, a round teal door with a painted moth, round glowing windows, a flower box, a hook for a lantern
  by the door, no stilts. Palette: #b98a5e #d2a45a #3fa79a #f2b45a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small round-cornered wooden
  (#b98a5e) cabin 5.5 m wide under a peaked straw (#d2a45a) roof 7 m across with two long curling tips like moth
  antennae, a round teal (#3fa79a) door between two round amber (#f2b45a) windows, dark (#2b2238) trim, a flower box,
  6.5 m tall in all, no stilts and no deck. Original design. Single mesh, game-ready, under 1600 triangles, feet at the
  origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `prop_duskwick_stilt_house` at `height` 6.5; `tools/kit_mesh.mjs` prints no more than
  0.1 m against the box; the `duskwick` tests "Wickhaven: over the planks to every house …" and "the doors of the stilt
  houses (S-088) …" pass; at 22:00 its windows shine; side-by-side screenshot with the code version in the PR.

### ART BRIEF: The Long House (`prop_duskwick_long_house`)

- **What and where:** Granny Wick's library on Wickhaven's stilts, outside; its round door opens at the end of the Lamp
  Round; code version in S-084b (`js/realms/props/duskwick-landmarks.js`).
- **Silhouette:** two storeys of planks under a long straw ridge, one end round with a big round window, red shutters
  with books painted on them, a loft and a crooked chimney; reads as "the big house" from the jetty.
- **Size:** 9.37 m tall × 11.06 m wide × 15.03 m deep (the code version); 10 m wide, 14 m long, the chimney's top at 9.1
  m. **A kit mesh**: `--box "-5.53,5.53 -0.10,9.27 -7.50,7.53"` (metres, x across, y up, z toward the viewer); manifest
  `height: 9`, which this kind of slot does not read.
- **Palette:** planks `#b98a5e`, thatch `#d2a45a`, trim `#2b2238`, shutters `#b55d4c`, door `#3fa79a`, windows `#f2b45a`
  (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon wood and straw; the windows glow by night: `--glow '#f2b45a:0.6'`; vertex colours in the end:
  paint one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 3,200 tris (the code version: 3,143).
- **Pose / animation:** still; the round end to +z, the door in its middle at y 1.26, z 6.62, 1 m in radius. **The door
  must be there to the centimetre**: when it opens the game lays the lit room over it and swings a door of its own
  (`longHouseDoor`). Hooks for two lanterns at (±1.75, 2.35, 7.25).
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/realms/props/duskwick-landmarks.js:longHouse` (220 primitives, 3,143 tris).
- **Image prompt:** preamble + `sheet` + "A long two-storey wooden house with one rounded end with a big round window
  and a round teal door, red shutters painted with little books, a straw roof with curling tips, a loft dormer and a
  crooked chimney, lantern light inside, no stilts. Palette: #b98a5e #d2a45a #b55d4c #f2b45a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a long two-storey plank
  (#b98a5e) house 10 m wide and 14 m long with one rounded end, a round teal (#3fa79a) door in the middle of that end, a
  big round amber (#f2b45a) window above and to the side, red (#b55d4c) shutters with small painted books, a straw
  (#d2a45a) roof with curling tips, a loft dormer, a crooked chimney, 9 m tall, no stilts and no deck. Original design.
  Single mesh, game-ready, under 3200 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `prop_duskwick_long_house` at `height` 9; `tools/kit_mesh.mjs` prints no more than
  0.1 m against the box; the `duskwick` tests "chapter 8 (S-091): Use on Granny Wick begins her scene …" and "the Lamp
  Round: its scene …" pass; the open door covers the painted one; side-by-side screenshot with the code version in the
  PR.

### ART BRIEF: Kinako's Floating Bazaar (`prop_duskwick_bazaar_boat`)

- **What and where:** Kinako's barge at the end of the bazaar pier, his shop on it; code version in S-092
  (`js/props-bazaar.js`, moored by `js/bazaar-mod.js`).
- **Silhouette:** a wide round-bellied barge, plum and gold, with a striped awning over a full counter and a mast; reads
  as "a shop that floats" from 150 m. Shapes: a halved egg, a striped roof, a mast with a furled sail.
- **Size:** 12.6 m long × 5.1 m wide; the mast's top 7 m over the water, the keel 0.9 m under it; manifest `height: 7`.
  **By hand** (the normaliser would set the water at the keel and the mast a metre short): export at 1 unit = 7 m with
  **the origin 0.6 m under the waterline**, in the middle of the hull, her bow to +x, the counter to +z. The game lowers
  her by those 0.6 m.
- **Palette:** hull `#9c6a42`, plum sides `#6b4a8c`, gold `#e2a62c`, awning `#e8c46a`, its other stripe `#b55d4c`, teal
  `#2f9a92` (outline `#3a2a20` is drawn by the engine; never paint it on). Goods on the shelves: `#ff8f7a`, `#7fd3d0`,
  `#ffd98a`, `#fff0d8`.
- **Materials:** toon wood and cloth; nothing emissive or transparent. **Cloth needs a thickness** (the awning, the
  sail): the ink line is a shell a little larger than the model. **Leave out** what the game draws: the painted face of
  the board (5 × 1.25 m, its middle at (−1.18, 3.95), 7 cm before z 0, both sides), the bell at (1.72, 2.5, 1.72) with
  its arm's end there, the bunting and the flag at the masthead (2.2, 7). Keep the board's wooden back and the cleat at
  (1.9, 1.24, 2.28), where her line is tied; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB loses
  today:** the gold-rimmed windows and the paper lantern do not glow by night.
- **Poly budget:** 3,500 tris (the code version: 3,206, and 290 more in the board, the bell and the flags).
- **Pose / animation:** afloat, level. The code bobs her 0.07 m in 3.4 s and rolls her 1°.
- **Named nodes:** none.
- **Code fallback:** `js/props-bazaar.js:bazaarBoat` (182 primitives, 3,206 tris).
- **Image prompt:** preamble + `sheet` + "A wide round-bellied wooden sailing barge used as a floating market stall,
  plum and gold sides with round windows, a red and yellow striped awning over a counter full of jars, hats and boxes, a
  blank wooden sign board above it, a short mast with a furled striped sail, crates and barrels on deck. Palette:
  #9c6a42 #6b4a8c #e8c46a #b55d4c."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a wide round-bellied wooden
  (#9c6a42) barge 12.5 m long and 5 m wide, plum (#6b4a8c) sides with a gold (#e2a62c) rail, a stall amidships with a
  thick yellow (#e8c46a) and red (#b55d4c) striped awning over a counter with jars and boxes, a blank board above the
  awning, a 6 m mast with a furled striped sail, crates and a barrel on the foredeck, no letters. Original design.
  Single mesh, game-ready, under 3500 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `prop_duskwick_bazaar_boat` at `height` 7; its named nodes and origin are as above;
  the `duskwick` tests "a GLB for the boat (S-092) …" and "the pier with the boat at its end …" pass; the board and the
  flags sit where the wood is; side-by-side screenshot with the code version in the PR.

### ART BRIEF: A coral shrub (`duskwick_coral_shrub`)

- **What and where:** the finger coral on the Coral Steps, the reef and the lagoon's rim, 142 of them in three colours;
  code version in S-084a (`js/realms/props/duskwick.js`).
- **Silhouette:** a knobbly bush of six blunt fingers; reads as "coral, not a plant" from 20 m.
- **Size:** 1.14 m tall × 1.14 m wide × 1.2 m deep (the code version); the land scales it 0.6 to 1.4. **A kit mesh**:
  `--box "-0.55,0.59 -0.14,1.01 -0.62,0.58"` (metres, x across, y up, z toward the viewer); manifest `height: 1`, which
  this kind of slot does not read.
- **Palette:** fingers `#ff8470`, tips `#ffa28e`, foot `#5f8f80` (outline `#3a2a20` is drawn by the engine; never paint
  it on). Paint it in this one coral tone: an instance's tint makes peach and rose of it.
- **Materials:** toon coral; vertex colours in the end: paint one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 220 tris (the code version: 210; the slot keeps the code's own far shape of 60).
- **Pose / animation:** still; its foot 14 cm in the ground.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/realms/props/duskwick.js:coralShrub` (9 primitives, 210 tris).
- **Image prompt:** preamble + `sheet` + "A knobbly rounded bush of blunt finger coral, six thick fingers. Palette:
  #ff8470 #ffa28e #d9604f #5f8f80."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a rounded knobbly bush of six
  blunt coral-pink (#ff8470) finger corals 1 m high with paler (#ffa28e) tips, a greenish (#5f8f80) foot. Original
  design. Single mesh, game-ready, under 220 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `duskwick_coral_shrub` at `height` 1; `tools/kit_mesh.mjs` prints no more than 0.1 m
  against the box; the `duskwick` tests "what grows there (S-084a) …" and "in his way (S-084a) …" pass; side-by-side
  screenshot with the code version in the PR.

### ART BRIEF: A pile of coconuts (`duskwick_coconut_pile`)

- **What and where:** somebody's stash under the palms (a Coco Clonk's, says the line), three of them; code version in
  S-084a (`js/realms/props/duskwick.js`).
- **Silhouette:** a small pyramid of ten coconuts; reads as itself from 12 m.
- **Size:** 0.77 m tall × 0.86 m wide × 0.81 m deep (the code version). **A kit mesh**: `--box "-0.43,0.43 -0.02,0.76
  -0.33,0.48"` (metres, x across, y up, z toward the viewer); manifest `height: 0.75`, which this kind of slot does not
  read.
- **Palette:** husk `#7a5a3e`, its light `#a17d58`, its shade `#5a432d` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon husk; vertex colours in the end: paint one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 200 tris (the code version: 200).
- **Pose / animation:** still.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/realms/props/duskwick.js:coconutPile` (10 primitives, 200 tris).
- **Image prompt:** preamble + `sheet` + "A neat little pyramid of ten brown coconuts. Palette: #7a5a3e #a17d58 #5a432d
  #906e4d."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small pyramid of ten round
  brown (#7a5a3e) coconuts, 0.86 m wide and 0.75 m high. Original design. Single mesh, game-ready, under 200 triangles,
  feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `duskwick_coconut_pile` at `height` 0.75; `tools/kit_mesh.mjs` prints no more than
  0.1 m against the box; the `duskwick` tests "a painted model in one of the land's slots (S-084a) …" and "its curios
  and sites (S-086b) …" pass; side-by-side screenshot with the code version in the PR.

---

## The Lamplighter kit

These stand on **every** land from here on, home included. All are **kit meshes**. The Spiral on them (`kit_spiral`,
painted), what lights up and every glow are the game's own cards: leave their places plain, and where the brief says so,
open. The kit's palette is one for all: limestone `#d9cdb4` with `#a89a80` in the shade, moss `#7f9a5a`, brass `#b08a45`
/ `#6e5530`.

### ART BRIEF: The Lamplighter bench (`kit_bench`)

- **What and where:** the bench Pip rests at and travels between, five at home, five on Duskwick, four to six on every
  land; code version in S-082a (`js/props-kit.js`).
- **Silhouette:** a low stone seat under a round-shouldered back with a hole through it, in which a Spiral hangs, and
  two folded moth wings for arms; reads as "sit here" from 25 m.
- **Size:** 1.63 m tall × 1.81 m wide × 0.6 m deep (the code version); the seat 0.45 m high, the back 1.35 m; its feet
  go 0.28 m into a slope. **A kit mesh**: `--box "-0.91,0.90 -0.28,1.35 -0.28,0.33"` (metres, x across, y up, z toward
  the viewer); manifest `height: 1.35`, which this kind of slot does not read.
- **Palette:** limestone `#d9cdb4`, its shadow `#a89a80`, moss `#7f9a5a` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon stone. **The back is pierced**: a round hole of 0.33 m radius, its middle at (0, 0.85), so that
  the sky shows between the turns of the Spiral, which the game hangs in it on both faces of the slab (z −0.27 and
  −0.15); vertex colours in the end: paint one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 420 tris (the code version: 378; the slot keeps the code's own far shape of 120).
- **Pose / animation:** still; the back slab 0.12 m thick, its middle at z −0.21; the seat's front to +z, where Pip
  sits.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/props-kit.js:kitBench` (16 primitives, 378 tris).
- **Image prompt:** preamble + `sheet` + "A small weathered limestone bench with a tall rounded back slab with one round
  hole right through it, armrests shaped like folded moth wings, soft moss on the corners, no carving. Palette: #d9cdb4
  #a89a80 #7f9a5a #c9a24a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small weathered limestone
  (#d9cdb4) bench 1.8 m long with a seat 0.45 m high, a tall back slab 1.35 m high ending in a half disc and pierced by
  one round hole 0.66 m across, armrests shaped like folded moth wings, soft moss (#7f9a5a) on the corners, no carving.
  Original design. Single mesh, game-ready, under 420 triangles, feet at the origin, facing forward, no base plate, no
  text."
- **Acceptance:** drops in through `kit_bench` at `height` 1.35; `tools/kit_mesh.mjs` prints no more than 0.1 m against
  the box; the `travel` tests "home: each of the five benches heals …" and "the first Sit fills the Spiral …" and the
  `duskwick` test "its finds on foot (S-086a) …" pass; the Spiral hangs in the hole and not in the stone; side-by-side
  screenshot with the code version in the PR.

### ART BRIEF: The beacon lamp (`kit_beacon`)

- **What and where:** the lamp cage of every isle's beacon; on Duskwick the great lamp in the Tower, 2.4 times as large;
  code version in S-082a (`js/props-kit.js`, lit by `js/kit-mod.js`).
- **Silhouette:** an eight-sided brass cage with a pointed cap and a curl of brass on it, on a short stone plinth; reads
  as "an old lamp" from 40 m.
- **Size:** 1.87 m tall × 0.96 m wide × 0.96 m deep (the code version). **A kit mesh**: `--box "-0.48,0.48 -0.30,1.57
  -0.48,0.48"` (metres, x across, y up, z toward the viewer); manifest `height: 1.6`, which this kind of slot does not
  read.
- **Palette:** brass `#b08a45`, old brass `#6e5530`, plinth `#d9cdb4`, curl `#c9a24a` (outline `#3a2a20` is drawn by the
  engine; never paint it on).
- **Materials:** toon metal and stone. **No glass**: the game draws the eight panes, 0.128 m in radius, 0.352 m from the
  axis at y 0.63, one toward +z, and the light inside; leave eight round openings there with a rim of brass; vertex
  colours in the end: paint one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 900 tris (the code version: 520, and 170 more in its glass).
- **Pose / animation:** still, the glass between y 0.3 and 0.93; 0.3 m of the plinth in the ground.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/props-kit.js:kitBeacon` (38 primitives, 520 tris).
- **Image prompt:** preamble + `sheet` + "An old eight-sided brass lantern cage with eight round empty openings, a
  pointed cap topped by a small brass spiral, on a short limestone plinth. Palette: #b08a45 #6e5530 #d9cdb4 #c9a24a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: an old eight-sided brass
  (#b08a45) lamp cage 1.6 m tall, eight round empty openings with brass rims round the middle, a pointed cap with a
  small flat brass (#c9a24a) spiral on top, a short limestone (#d9cdb4) plinth, no glass. Original design. Single mesh,
  game-ready, under 900 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `kit_beacon` at `height` 1.6; `tools/kit_mesh.mjs` prints no more than 0.1 m against
  the box; the `travel` test "the beacon: dark; kindled …" passes, and the Tower's lamp room looks right from the jetty
  by day and night; side-by-side screenshot with the code version in the PR.

### ART BRIEF: The lamp post (`kit_jetty_lamp`)

- **What and where:** the lamp at the landward end of every jetty, and Wickhaven's eight stilt lamps of the Lamp Round;
  code version in S-082a (`js/props-kit.js`, lit by `js/kit-mod.js` and `js/lamps-mod.js`).
- **Silhouette:** a thin post with a small brass cage on it; reads as "a lamp to light" from 30 m.
- **Size:** 3.53 m tall × 0.37 m wide × 0.37 m deep (the code version). **A kit mesh**: `--box "-0.18,0.18 -0.30,3.23
  -0.18,0.18"` (metres, x across, y up, z toward the viewer); manifest `height: 3.24`, which this kind of slot does not
  read.
- **Palette:** post `#9b7b56`, its foot `#5e4a34`, brass `#b08a45`, old brass `#6e5530` (outline `#3a2a20` is drawn by
  the engine; never paint it on).
- **Materials:** toon wood and metal. **No glass**: the game draws the small panes round y 2.85 (0.4 times the beacon's)
  and the light inside; leave them open; vertex colours in the end: paint one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 300 tris (the code version: 190, and 70 more in its glass).
- **Pose / animation:** still; 0.3 m of the post in the ground.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/props-kit.js:kitJettyLamp` (13 primitives, 190 tris).
- **Image prompt:** preamble + `sheet` + "A slim wooden lamp post with a small eight-sided brass lantern cage with empty
  openings on top, a pointed cap with a tiny spiral. Palette: #9b7b56 #5e4a34 #b08a45 #6e5530."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a slim round wooden (#9b7b56)
  lamp post 2.6 m high with a small eight-sided brass (#b08a45) lantern cage 0.6 m high on it, empty openings, a pointed
  cap with a tiny brass spiral, no glass. Original design. Single mesh, game-ready, under 300 triangles, feet at the
  origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `kit_jetty_lamp` at `height` 3.24; `tools/kit_mesh.mjs` prints no more than 0.1 m
  against the box; the `duskwick` tests that begin "the Lamp Round" pass; side-by-side screenshot with the code version
  in the PR.

### ART BRIEF: A snapped pillar (`kit_ruin_pillar`)

- **What and where:** a pillar the Lamplighters left, for the ruins of the lands to come (Duskwick has the ring and the
  half arch, no pillar); code version in S-082b (`js/props-kit.js`).
- **Silhouette:** a fluted stub of two drums, broken off aslant; reads as "something stood here" from 40 m.
- **Size:** 2.46 m tall × 0.84 m wide × 0.83 m deep (the code version); the land stretches it to 1.2, 2.2 or 3.2 m. **A
  kit mesh**: `--box "-0.42,0.42 -0.28,2.18 -0.42,0.42"` (metres, x across, y up, z toward the viewer); manifest
  `height: 2.2`, which this kind of slot does not read.
- **Palette:** limestone `#d9cdb4`, its shadow `#a89a80`, moss `#7f9a5a` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon stone. Its front has **a flat strip 0.33 m wide** at z 0.322, plain from y 0.8 to 1.2: the Spiral
  lies there, at 1 m on a pillar of any height; vertex colours in the end: paint one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 260 tris (the code version: 221).
- **Pose / animation:** still; its foot 0.28 m in the ground; the break highest over the Spiral.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/props-kit.js:kitRuinPillar` (4 primitives, 221 tris).
- **Image prompt:** preamble + `sheet` + "A snapped fluted limestone pillar of two drums, broken off at a slant, a flat
  plain strip down its front, moss. Palette: #d9cdb4 #a89a80 #7f9a5a #c9a24a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a snapped fluted limestone
  (#d9cdb4) pillar stub 2.2 m high and 0.7 m across, two drums with a dark joint between them, broken off at a slant, a
  flat plain strip 0.33 m wide down its front, moss (#7f9a5a) at the foot and on the break. Original design. Single
  mesh, game-ready, under 260 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `kit_ruin_pillar` at `height` 2.2; `tools/kit_mesh.mjs` prints no more than 0.1 m
  against the box; the `travel` test "S-082b: a curio on each ruin of the kit …" passes; a pillar of 3.2 m still shows a
  round Spiral; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Half an arch (`kit_ruin_arch`)

- **What and where:** half of a small arch, on the saddle before Duskwick's Tower and on later lands; code version in
  S-082b (`js/props-kit.js`).
- **Silhouette:** one post with a curved stub that ends in the air; reads as "a gate that was" from 60 m.
- **Size:** 3.11 m tall × 2.29 m wide × 0.67 m deep (the code version). **A kit mesh**: `--box "-1.19,1.10 -0.30,2.81
  -0.32,0.35"` (metres, x across, y up, z toward the viewer); manifest `height: 2.8`, which this kind of slot does not
  read.
- **Palette:** limestone `#d9cdb4`, joints `#a89a80`, moss `#7f9a5a` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon stone; paint the joints, do not cut them; vertex colours in the end: paint one texture ≤ 1024²,
  the tool bakes it.
- **Poly budget:** 320 tris (the code version: 274).
- **Pose / animation:** still; the post at x −0.82, the only part that stops Pip (r 0.44): he walks under the stub, so
  keep it over 1.9 m from x −0.3 on.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/props-kit.js:kitRuinArch` (10 primitives, 274 tris).
- **Image prompt:** preamble + `sheet` + "Half of a small ruined limestone arch: one square post and a curved stub of
  the lintel ending in the air, moss on top. Palette: #d9cdb4 #a89a80 #7f9a5a #bbae95."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: half of a small ruined limestone
  (#d9cdb4) arch, one square post 2.8 m high at the left and a curved stub reaching 1.6 m to the right and ending broken
  in the air, darker (#a89a80) joints, moss (#7f9a5a) on top. Original design. Single mesh, game-ready, under 320
  triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `kit_ruin_arch` at `height` 2.8; `tools/kit_mesh.mjs` prints no more than 0.1 m
  against the box; the `travel` test "S-082b: a curio on each ruin of the kit …" passes; walk under the stub in both
  cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: An empty lamp-stand (`kit_ruin_lampstump`)

- **What and where:** the lamp-stands along the Lamplighters' night path, nine on Duskwick: `Look` says how smooth the
  stone round the hook is worn; code version in S-082b (`js/props-kit.js`).
- **Silhouette:** a waist-high square stand with a hook bent over it and nothing on the hook; reads as "a lamp is
  missing" from 15 m.
- **Size:** 1.34 m tall × 0.55 m wide × 0.53 m deep (the code version). **A kit mesh**: `--box "-0.29,0.26 -0.24,1.10
  -0.26,0.27"` (metres, x across, y up, z toward the viewer); manifest `height: 1.1`, which this kind of slot does not
  read.
- **Palette:** limestone `#d9cdb4`, its shadow `#a89a80`, brass hook `#6e5530`, moss `#7f9a5a` (outline `#3a2a20` is
  drawn by the engine; never paint it on).
- **Materials:** toon stone, the hook flat-coloured; vertex colours in the end: paint one texture ≤ 1024², the tool
  bakes it.
- **Poly budget:** 180 tris (the code version: 162).
- **Pose / animation:** still; the hook turned to the side, so that from the front one sees that it is a hook, and
  empty.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/props-kit.js:kitRuinLampstump` (5 primitives, 162 tris).
- **Image prompt:** preamble + `sheet` + "A waist-high square mossy limestone lamp stand with a bent empty brass hook on
  top. Palette: #d9cdb4 #a89a80 #6e5530 #7f9a5a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a waist-high square limestone
  (#d9cdb4) stand 1.1 m high in all with a thick foot and a flat top, a thin old brass (#6e5530) hook bent over it to
  the side with nothing on it, moss (#7f9a5a) at the foot. Original design. Single mesh, game-ready, under 180
  triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `kit_ruin_lampstump` at `height` 1.1; `tools/kit_mesh.mjs` prints no more than 0.1 m
  against the box; the `duskwick` test "its curios and sites (S-086b) …" passes; side-by-side screenshot with the code
  version in the PR.

### ART BRIEF: The ruin ring (`kit_ruin_ring`)

- **What and where:** an old beacon's base: on Duskwick's Candle Knoll, with a chest on its slab, and on later lands;
  code version in S-082b (`js/props-kit.js`).
- **Silhouette:** eight kerb stones that have leaned over round a cracked round slab; reads as "a circle, on purpose"
  from 30 m.
- **Size:** 0.62 m tall × 3.41 m wide × 3.42 m deep (the code version). **A kit mesh**: `--box "-1.71,1.71 -0.35,0.28
  -1.71,1.71"` (metres, x across, y up, z toward the viewer); manifest `height: 0.27`, which this kind of slot does not
  read.
- **Palette:** limestone `#d9cdb4`, its shadow `#a89a80`, moss `#7f9a5a` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon stone. The slab is **2.4 m across and its top at y 0.022**, no higher, or it hides Pip's boots: he
  stands on the ground. Leave its middle plain, 0.95 m round: the Spiral lies there; vertex colours in the end: paint
  one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 400 tris (the code version: 314).
- **Pose / animation:** still, and laid on the slope by the game; the stones on a circle of 1.5 m.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/props-kit.js:kitRuinRing` (15 primitives, 314 tris).
- **Image prompt:** preamble + `sheet` + "A ring of eight tilted kerb stones round a cracked flat round slab, moss
  between them, seen from above at an angle. Palette: #d9cdb4 #a89a80 #7f9a5a #c5b89f."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a ring 3.4 m across of eight low
  tilted limestone (#d9cdb4) kerb stones round a flat cracked round slab 2.4 m across that lies almost level with the
  ground, moss (#7f9a5a) between the stones, no carving. Original design. Single mesh, game-ready, under 400 triangles,
  feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `kit_ruin_ring` at `height` 0.27; `tools/kit_mesh.mjs` prints no more than 0.1 m
  against the box; the `travel` test "S-082b: a curio on each ruin of the kit …" passes; the chest on Candle Knoll
  stands on the slab; side-by-side screenshot with the code version in the PR.

### ART BRIEF: A Lamp Log's niche (`kit_log_niche`)

- **What and where:** the little stone niche in a wall that holds a page of the Lamplighters' Book, thirty in the whole
  game; code version in S-082b (`js/props-kit.js`, its glow by `js/letters-mod.js`).
- **Silhouette:** an arched hole a hand deep with a stub of candle in it; reads as "there is something in there" from 8
  m.
- **Size:** 0.6 m tall × 0.45 m wide × 0.36 m deep (the code version). **A kit mesh**: `--box "-0.23,0.23 0.00,0.60
  -0.17,0.19"` (metres, x across, y up, z toward the viewer); manifest `height: 0.6`, which this kind of slot does not
  read.
- **Palette:** limestone `#d9cdb4`, its shadow `#a89a80`, back wall `#91857c`, candle `#f4e6c0` (outline `#3a2a20` is
  drawn by the engine; never paint it on).
- **Materials:** toon stone. The page is a model of its own (`kit_log_page`): leave the floor of the niche free. On the
  keystone a dark plain face 0.15 m square at (0, 0.505, 0.192), where the Spiral glows; vertex colours in the end:
  paint one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 200 tris (the code version: 111).
- **Pose / animation:** still; its foot at y 0, its back at z −0.175 against the wall, open toward +z.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/props-kit.js:kitLogNiche` (6 primitives, 111 tris).
- **Image prompt:** preamble + `sheet` + "A small arched limestone wall niche with a plain dark keystone and a stub of
  candle inside, empty. Palette: #d9cdb4 #a89a80 #91857c #f4e6c0."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a tiny arched limestone
  (#d9cdb4) wall niche 0.45 m wide, 0.6 m high and 0.35 m deep, a hollow with a grey (#91857c) back, a small square
  darker plain keystone at the top, a stub of cream (#f4e6c0) candle at the right, otherwise empty. Original design.
  Single mesh, game-ready, under 200 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `kit_log_niche` at `height` 0.6; `tools/kit_mesh.mjs` prints no more than 0.1 m
  against the box; the `duskwick` test "its letters (S-086b) …" passes; side-by-side screenshot with the code version in
  the PR.

### ART BRIEF: The rolled page (`kit_log_page`)

- **What and where:** the page in the niche, until it is read; code version in S-082b (`js/props-kit.js`).
- **Silhouette:** a small roll of paper with a red ribbon.
- **Size:** 0.08 m tall × 0.21 m wide × 0.11 m deep, lying in the niche (the code version). **A kit mesh**: `--box
  "-0.14,0.08 0.10,0.18 -0.01,0.11"` (metres, x across, y up, z toward the viewer); manifest `height: 0.18`, which this
  kind of slot does not read.
- **Palette:** paper `#efe3c8`, ribbon `#b55d4c`, its shade `#d8c9a8` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon paper; vertex colours in the end: paint one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 60 tris (the code version: 42).
- **Pose / animation:** lying aslant on the niche's floor, in the niche's own frame.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/props-kit.js:kitLogNiche` (6 primitives, 42 tris).
- **Image prompt:** preamble + `sheet` + "A small rolled parchment tied with a red ribbon. Palette: #efe3c8 #b55d4c
  #d8c9a8 #8a3a30."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small rolled cream (#efe3c8)
  parchment 0.2 m long tied with a red (#b55d4c) ribbon round its middle, lying flat. Original design. Single mesh,
  game-ready, under 60 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `kit_log_page` at `height` 0.18; `tools/kit_mesh.mjs` prints no more than 0.1 m
  against the box; the `duskwick` test "its letters (S-086b) …" passes: it is gone once the log is read; side-by-side
  screenshot with the code version in the PR.

### ART BRIEF: A Hollow's round door (`kit_hollow_door`)

- **What and where:** the way into every Hollow beyond home, two on Duskwick (at home it is the panel in a stump, batch
  03); code version in S-082b (`js/props-kit.js`).
- **Silhouette:** a round stone door in a ring of wedge stones with a small lamp over it; reads as "a door for somebody
  round" from 40 m.
- **Size:** 3.23 m tall × 2.6 m wide × 0.7 m deep (the code version); 2.6 m without the lamp and its sill. **A kit
  mesh**: `--box "-1.30,1.30 -0.25,2.98 -0.33,0.37"` (metres, x across, y up, z toward the viewer); manifest `height:
  2.98`, which this kind of slot does not read.
- **Palette:** limestone `#d9cdb4`, its shadow `#a89a80`, brass moth `#b08a45`, old brass `#6e5530`, dark glass
  `#6b6478`, moss `#7f9a5a` (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon stone and brass. **The door's face is plain**: the Spiral lies over all of it, 0.93 m in radius,
  its middle at (0, 1.3), 1 cm before the face at z 0.08. The lamp's glass at (0, 2.79, 0.16), 0.085 m in radius: the
  game lights one of 0.094 over it once the Hollow is done, so no larger; vertex colours in the end: paint one texture ≤
  1024², the tool bakes it.
- **Poly budget:** 500 tris (the code version: 454; the slot keeps the code's own far shape of 96).
- **Pose / animation:** shut, facing +z, its back sunk in a bank; the moth that one knocks with below the middle, no
  more than 6 cm proud.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/props-kit.js:kitHollowDoor` (29 primitives, 454 tris).
- **Image prompt:** preamble + `sheet` + "A round plain stone door set in a round frame of wedge stones, a small brass
  moth-shaped knocker low on it, a tiny unlit lamp on a bracket above the frame, a flat stone sill. Palette: #d9cdb4
  #a89a80 #b08a45 #6b6478."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a round plain limestone
  (#d9cdb4) door 2 m across set in a round frame of wedge stones 2.6 m across, a small brass (#b08a45) moth-shaped
  knocker with a ring low on the door, a tiny dark-glass lamp on a bracket above the frame, a flat stone sill, moss, no
  carving. Original design. Single mesh, game-ready, under 500 triangles, feet at the origin, facing forward, no base
  plate, no text."
- **Acceptance:** drops in through `kit_hollow_door` at `height` 2.98; `tools/kit_mesh.mjs` prints no more than 0.1 m
  against the box; the `travel` test "S-082b: the Hollow door …" and the `duskwick` tests that begin "hollows_duskwick"
  pass; side-by-side screenshot with the code version in the PR.

### ART BRIEF: The root-gate (`kit_rootgate`)

- **What and where:** where one of the Great Tree's longest roots comes up on another land, with a door in it, sealed
  until chapter 13 or the Digging Paws: one a land; code version in S-082b (`js/props-kit.js`).
- **Silhouette:** a root as thick as a cart that arches out of the ground and dives back into a knot with an oval door;
  reads as "that came from home" from 80 m.
- **Size:** 4.09 m tall × 3.29 m wide × 12.35 m deep (the code version); the arch 2.87 m at its top, free to walk under.
  **A kit mesh**: `--box "-1.54,1.75 -1.23,2.87 -6.32,6.02"` (metres, x across, y up, z toward the viewer); manifest
  `height: 2.8`, which this kind of slot does not read.
- **Palette:** bark `#8a5a3c`, dark bark `#5e3c28`, moss `#7f9a5a` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon bark. The door stays plain in its middle: the Spiral, 0.42 m in radius, at (0, 1.52, 5.89). Once
  the gate is open the game draws amber light through **the seams of the code's door** (four grooves at x ±0.14 and
  ±0.42, an oval 1.4 × 2.2 m round y 1.14, at z 5.86) and along the underside of **the code's root**: follow both
  closely (`ROOT`, `ROOT_DOOR`), or the light floats beside them; vertex colours in the end: paint one texture ≤ 1024²,
  the tool bakes it.
- **Poly budget:** 1,000 tris (the code version: 1,000; the slot keeps the code's own far shape of 142).
- **Pose / animation:** still; its long axis z, the door looking to +z; 1.2 m of it under the ground. Pip walks under
  the arch between z −3.3 and 2.9: nothing there under 1.2 m.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/props-kit.js:kitRootgate` (19 primitives, 1,000 tris).
- **Image prompt:** preamble + `sheet` + "An enormous old tree root breaking out of the ground in a low arch and diving
  back into it at a thick knot, in the knot an oval door of bark boards, plain, smaller roots gripping the ground, moss.
  Palette: #8a5a3c #5e3c28 #7f9a5a #6d4530."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a giant tree root (#8a5a3c) 12 m
  long and 1.4 m thick that rises out of the ground in a low arch 2.9 m high and dives into a thick knot at one end, in
  the knot an oval door 1.4 m wide and 2.2 m high of four dark-grooved (#5e3c28) bark boards, smaller roots gripping the
  ground, moss (#7f9a5a) on top, no carving. Original design. Single mesh, game-ready, under 1000 triangles, feet at the
  origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `kit_rootgate` at `height` 2.8; `tools/kit_mesh.mjs` prints no more than 0.1 m
  against the box; the `duskwick` test "its finds on foot (S-086a) …" and the `travel` test "S-082b: the root-gate:
  sealed under its earth …" pass; with the gate open the light lies in the seams; side-by-side screenshot with the code
  version in the PR.

### ART BRIEF: The root-gate's earth (`kit_rootgate_plug`)

- **What and where:** what seals a root-gate: packed earth and stones against its door, gone when it opens; code version
  in S-082b (`js/props-kit.js`).
- **Silhouette:** a waist-high heap with stones in it before the door.
- **Size:** 1.1 m tall × 2 m wide × 1.25 m deep (the code version). **A kit mesh**: `--box "-1.00,1.00 -0.12,0.98
  5.32,6.57"` (metres, x across, y up, z toward the viewer); manifest `height: 1`, which this kind of slot does not
  read.
- **Palette:** earth `#7a5a3e`, dark earth `#5e3c28`, stones `#a89a80` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon earth; vertex colours in the end: paint one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 240 tris (the code version: 190).
- **Pose / animation:** still, in the root-gate's own frame: before the door at z 5.86, no higher than y 1.0, or it
  hides the Spiral.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/props-kit.js:kitRootgatePlug` (7 primitives, 190 tris).
- **Image prompt:** preamble + `sheet` + "A heap of packed brown earth with a few pale stones in it, flat at the back.
  Palette: #7a5a3e #5e3c28 #a89a80 #6e4e35."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a waist-high heap of packed
  brown (#7a5a3e) earth 2 m wide, 1 m high and 1.2 m deep with six pale (#a89a80) stones in it, its back flat as if
  against a door. Original design. Single mesh, game-ready, under 240 triangles, feet at the origin, facing forward, no
  base plate, no text."
- **Acceptance:** drops in through `kit_rootgate_plug` at `height` 1; `tools/kit_mesh.mjs` prints no more than 0.1 m
  against the box; the `travel` test "S-082b: the root-gate: sealed under its earth …" passes; side-by-side screenshot
  with the code version in the PR.

### ART BRIEF: A star door, shut (`gate_star_door`)

- **What and where:** the door that opens to the Starsong at night, one on Duskwick's Reef Shelf; a stand-in that stays
  shut until S-208; code version in S-082b (`js/props-kit.js`).
- **Silhouette:** a dark blue slab with a moon and seven stars; reads as "not by day" from 30 m.
- **Size:** 3.1 m tall × 2 m wide × 0.38 m deep (the code version); 0.3 m of it under the ground. **A kit mesh**: `--box
  "-1.00,1.00 -0.30,2.80 -0.17,0.20"` (metres, x across, y up, z toward the viewer); manifest `height: 2.8`, which this
  kind of slot does not read.
- **Palette:** slab `#4d5883`, its edge `#717fb5`, moon and stars, dull `#c6c4b3` (outline `#3a2a20` is drawn by the
  engine; never paint it on).
- **Materials:** toon stone. By night the game lights the code's own moon and stars over these, at z 0.192: the moon
  round (−0.05, 1.98), 0.36 m in radius, open to the upper right; stars at (0.55, 2.4), (−0.6, 2.42), (0.62, 1.62),
  (−0.62, 1.42), (0.2, 1.16), (−0.3, 0.82), (0.52, 0.62), 0.1 to 0.13 m. Paint them there, flat, no farther out than z
  0.182, or leave the face plain; vertex colours in the end: paint one texture ≤ 1024², the tool bakes it.
- **Poly budget:** 400 tris (the code version: 176; the slot keeps the code's own far shape of 68).
- **Pose / animation:** shut, facing +z, the slab 0.34 m thick round z 0.
- **Named nodes:** none (the tool makes one mesh of it, named after the slot).
- **Code fallback:** `js/props-kit.js:gateStarDoor` (22 primitives, 176 tris).
- **Image prompt:** preamble + `sheet` + "A tall dark blue stone door slab with a raised border, a pale crescent moon
  and seven small five-pointed stars inlaid in it, dull. Palette: #4d5883 #717fb5 #c6c4b3 #2a3358."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a dark blue (#4d5883) stone slab
  door 2 m wide, 2.8 m high and 0.34 m thick with a lighter (#717fb5) raised border and a flat inlaid pale (#c6c4b3)
  crescent moon in its upper half and seven small stars. Original design. Single mesh, game-ready, under 400 triangles,
  feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `gate_star_door` at `height` 2.8; `tools/kit_mesh.mjs` prints no more than 0.1 m
  against the box; the `duskwick` tests "out of reach (S-086a) …" and "its letters (S-086b) …" pass; at 22:00 moon and
  stars shine where they are painted; side-by-side screenshot with the code version in the PR.

---

## Pieces of the Hollows (the interior kit)

Taken as in [batch 02](batch-02.md): a textured GLB, no ink, no glow of its own. Every dungeon may use them later.

### ART BRIEF: A low wall (`int_wall_low`)

- **What and where:** a wall one metre high that Pip sees over and cannot hop, one tile of it; rooms are divided with
  it; code version in S-093 (`js/props-dungeon.js`).
- **Silhouette:** a knee-high block with a flat top that joins up into a run.
- **Size:** 1 m tall × 2 m wide × 2 m deep (the code version). **In its frame**: x −1 to 1, y 0 to 1, z −1 to 1 m;
  manifest `height: 1` (metres as they are).
- **Palette:** stone `#c1c4c7`, top `#e2e4e7`, joints `#9a9ea3` (outline `#3a2a20` is drawn by the engine; never paint
  it on). In the code version it wears **the dungeon's own wall painting** (black basalt in Duskwick's Hollow).
- **Materials:** toon stone; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
  **What a GLB loses today:** the dungeon's own stone (in the trial it stood grey beside red walls) and the bevel along
  its outer edges, for one GLB serves alone and in a run. **Fill this slot only if every dungeon is to have the same low
  wall**.
- **Poly budget:** 60 tris (the code version: 18).
- **Pose / animation:** still; one tile, 2 × 2 m. **Its sides go straight up to a flat top**: a bevel at the tile's edge
  would be a notch at every joint.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:wallLow` (2 primitives, 18 tris).
- **Image prompt:** preamble + `sheet` + "A square block of old grey stone masonry, one metre high, flat on top, sides
  straight. Palette: #c1c4c7 #e2e4e7 #9a9ea3 #7a8a9a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a square block of old grey
  (#c1c4c7) masonry 2 by 2 m and 1 m high, straight sides, a flat paler (#e2e4e7) top, joints painted and not cut.
  Original design. Single mesh, game-ready, under 60 triangles, feet at the origin, facing forward, no base plate, no
  text."
- **Acceptance:** drops in through `int_wall_low` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "hollow_duskwick_1: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; it looks right in its room (`?debug=1&realm=hollow_duskwick_1`) in both
  cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: A lantern's post (`int_lantern_post`)

- **What and where:** the root post that holds a wall lantern where there is no wall; code version in S-093
  (`js/props-dungeon.js`).
- **Silhouette:** a crooked root on three toes, a head taller than Pip.
- **Size:** 2.5 m tall × 0.6 m wide × 0.68 m deep (the code version). **In its frame**: x −0.38 to 0.22, y −0.06 to
  2.44, z −0.33 to 0.34 m; manifest `height: 1` (metres as they are).
- **Palette:** root `#8a5a3c`, dark root `#5a3d2b`, brass ring `#c9a24a` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon bark; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 300 tris (the code version: 166).
- **Pose / animation:** still; the lantern (`int_lantern_wall`) hangs from the brass ring at y 2.22 on its +z side:
  nothing there.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:lanternPost` (6 primitives, 166 tris).
- **Image prompt:** preamble + `sheet` + "A crooked upright tree root growing out of the floor on three root toes, a
  brass ring near its top. Palette: #8a5a3c #5a3d2b #c9a24a #6d4530."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a crooked upright root (#5a3d2b)
  2.4 m high and 0.2 m thick standing on three short root toes, a paler (#8a5a3c) knob on top, a thin brass (#c9a24a)
  ring round it at 2.2 m. Original design. Single mesh, game-ready, under 300 triangles, feet at the origin, facing
  forward, no base plate, no text."
- **Acceptance:** drops in through `int_lantern_post` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "hollow_duskwick_1: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; it looks right in its room (`?debug=1&realm=hollow_duskwick_1`) in both
  cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Roots across a floor (`int_floor_roots`)

- **What and where:** the tile no block slides over: roots that Pip steps over, and that stop a pushed stone; code
  version in S-093 (`js/props-dungeon.js`).
- **Silhouette:** four roots that rise out of the floor and go back into it, crossing.
- **Size:** 0.44 m tall × 2.09 m wide × 1.76 m deep (the code version). **In its frame**: x −1.05 to 1.03, y −0.22 to
  0.22, z −0.71 to 1.05 m; manifest `height: 1` (metres as they are).
- **Palette:** dark root `#5a3d2b`, light root `#8a5a3c`, its worn back `#a5714c` (outline `#3a2a20` is drawn by the
  engine; never paint it on).
- **Materials:** toon bark; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 300 tris (the code version: 202).
- **Pose / animation:** still; no higher than 0.22 m over the floor (Pip walks over it), its ends under the floor at the
  tile's edges.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:floorRoots` (4 primitives, 202 tris).
- **Image prompt:** preamble + `sheet` + "A patch of floor crossed by four thick low tree roots that rise out of the
  ground and dive back into it. Palette: #5a3d2b #8a5a3c #a5714c #3e2a1e."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: four low brown (#5a3d2b,
  #8a5a3c) tree roots 0.2 m thick that cross each other on a patch of 2 by 2 m, each rising 0.2 m out of the ground and
  diving back into it at both ends, no ground. Original design. Single mesh, game-ready, under 300 triangles, feet at
  the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_floor_roots` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "hollow_duskwick_2: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; it looks right in its room (`?debug=1&realm=hollow_duskwick_2`) in both
  cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: A reliquary's root (`int_reliquary`)

- **What and where:** one of the four roots that close over a Hollow's prize until its second lock is solved: the game
  stands four round the pedestal and folds them back; code version in S-093b (`js/props-dungeon.js`).
- **Silhouette:** a claw of root, bent inward, with a bud of gold at its tip.
- **Size:** 1.1 m tall × 0.17 m wide × 0.55 m deep (the code version). **In its frame**: x −0.09 to 0.09, y −0.04 to
  1.06, z −0.28 to 0.26 m; manifest `height: 1` (metres as they are).
- **Palette:** root `#8a5a3c`, dark root `#6f5a44`, gold bud `#5c4210` (outline `#3a2a20` is drawn by the engine; never
  paint it on). The bud is this dark because it glows in the code version: for a GLB paint it `#f2c94c`.
- **Materials:** toon bark, a gold bud; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no
  normal map. **What a GLB loses today:** the golden light of the buds, which says "not yet".
- **Poly budget:** 120 tris (the code version: 26).
- **Pose / animation:** its foot at the origin, +z out of the cage; the code turns it 2.25 rad about its foot and
  shrinks it to 0.6 as it opens.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:reliquaryRoot` (2 primitives, 26 tris).
- **Image prompt:** preamble + `sheet` + "A single curved tree root like a claw, rising from the ground and bending
  inward, a small golden bud at its tip. Palette: #8a5a3c #6f5a44 #f2c94c #5a3d2b."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a single curved brown (#8a5a3c)
  root like a claw 1.06 m high, thick at the foot, bulging outward and bending back inward to a thin tip with a small
  golden (#f2c94c) bud. Original design. Single mesh, game-ready, under 120 triangles, feet at the origin, facing
  forward, no base plate, no text."
- **Acceptance:** drops in through `int_reliquary` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "hollow_duskwick_2: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; it looks right in its room (`?debug=1&realm=hollow_duskwick_2`) in both
  cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: A standing stone (`int_page_stone`)

- **What and where:** the stone a page of the Lamplighters' Book is pinned to in a Deep Hollow (Lamp Log 10); code
  version in S-093b (`js/props-dungeon.js`).
- **Silhouette:** a flat upright stone as high as Pip, its top worn aslant.
- **Size:** 1.62 m tall × 1.64 m wide × 0.61 m deep (the code version). **In its frame**: x −0.83 to 0.8, y −0.06 to
  1.56, z −0.25 to 0.35 m; manifest `height: 1` (metres as they are).
- **Palette:** stone `#847a73`, foot stones `#9a9590`, moss `#6f8f3a` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon stone; nothing emissive or transparent. Its front is **flat at z 0.16** and plain between y 0.6
  and 1.35: the page and its Spiral hang there; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 250 tris (the code version: 104).
- **Pose / animation:** still, its front to +z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:pageStone` (6 primitives, 104 tris).
- **Image prompt:** preamble + `sheet` + "A flat upright old standing stone with a worn slanting top, two small stones
  at its foot, a little moss, no writing. Palette: #847a73 #9a9590 #6f8f3a #5f5852."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a flat upright standing stone
  (#847a73) 1.04 m wide, 1.55 m high and 0.32 m thick with a smooth plain front and a worn slanting top, two small paler
  stones at its foot, a cushion of moss (#6f8f3a) on top. Original design. Single mesh, game-ready, under 250 triangles,
  feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_page_stone` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "hollow_duskwick_1: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; it looks right in its room (`?debug=1&realm=hollow_duskwick_1`) in both
  cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: A flat stone (`int_jar_stone`)

- **What and where:** the stone Mote's jam jar stands on in the same Hollow; code version in S-093b
  (`js/props-dungeon.js`).
- **Silhouette:** a low round table of rock with two pebbles.
- **Size:** 0.5 m tall × 1.43 m wide × 1.14 m deep (the code version). **In its frame**: x −0.68 to 0.75, y −0.05 to
  0.45, z −0.54 to 0.6 m; manifest `height: 1` (metres as they are).
- **Palette:** stone `#847a73`, pebbles `#9a9590`, moss `#6f8f3a` (outline `#3a2a20` is drawn by the engine; never paint
  it on).
- **Materials:** toon stone; nothing emissive or transparent. **Its top is flat at y 0.42**: the jar stands on it; one
  texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 200 tris (the code version: 88).
- **Pose / animation:** still.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:jarStone` (4 primitives, 88 tris).
- **Image prompt:** preamble + `sheet` + "A low flat-topped round rock like a small table with two pebbles beside it and
  a patch of moss. Palette: #847a73 #9a9590 #6f8f3a #5f5852."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a low flat-topped rock (#847a73)
  like a small round table, 0.42 m high and 1.2 m across at the foot, two paler (#9a9590) pebbles beside it, a patch of
  moss (#6f8f3a) on top. Original design. Single mesh, game-ready, under 200 triangles, feet at the origin, facing
  forward, no base plate, no text."
- **Acceptance:** drops in through `int_jar_stone` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "hollow_duskwick_1: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; it looks right in its room (`?debug=1&realm=hollow_duskwick_1`) in both
  cameras; side-by-side screenshot with the code version in the PR.

---

## Images already generated in M11-M12

These are done, not briefs. Each links to its row in the [prompt log](../../art/prompts.md).

| Key | Step | What | Prompt log |
|---|---|---|---|
| `duskwick_palmgrass_hd` … `duskwick_cliff_hd` | S-085 | eight terrain layers: palm grass, jungle, blossom, gold sand, coral, red earth, basalt, cliff (+ `lo` each) | [row](../../art/prompts.md#duskwick_palmgrass_hd) |
| `duskwick_card_palmfrond`, `_moth`, `_lagoonglow`, `_steam`, `_lantern_string` | S-085 | palm fronds and flowers; moths; light on the lagoon; steam; the lantern string | [row](../../art/prompts.md#duskwick_card_palmfrond) |
| `duskwick_fan_card` | S-085 | the lattice of the Old Fan, six cards of it on the frame above | [row](../../art/prompts.md#duskwick_fan_card) |
| `load_duskwick`, `map_duskwick` | S-085 | the loading card (+ `lo`) and the painted map | [row](../../art/prompts.md#load_duskwick) |
| `ui_chart_world` | S-080 | the sea chart | [row](../../art/prompts.md#ui_chart_world) |
| `icons_lands`, `icons_hud` | S-080 | the lands' and the maps' icons | [row](../../art/prompts.md#icons_lands) |
| `load_sailing` | S-081 | the sailing card (+ `lo`) | [row](../../art/prompts.md#load_sailing) |
| `kit_spiral`, `fx_beacon_glow` | S-082a | the Spiral, and the glow of a lamp | [row](../../art/prompts.md#kit_spiral) |
| `sketch_duskwick_1`, `sketch_duskwick_2` | S-086b | Hoot's two sketches of Duskwick | [row](../../art/prompts.md#sketch_duskwick_1) |
| `card_fx_zpuff` | S-086b | the golden z of a sleeping acorn | [row](../../art/prompts.md#card_fx_zpuff) |
| `portrait_wick` | S-088 | Granny Wick's face | [row](../../art/prompts.md#portrait_wick) |
| `portrait_flick` | S-088 | Flick's face | [row](../../art/prompts.md#portrait_flick) |
| `card_sizzle_beetle`, `card_coco_clonk` | S-089 | the two creatures' Bestiary cards | [row](../../art/prompts.md#card_sizzle_beetle) |
| `portrait_mote_*`, `card_mote`, `fx_mote_glow` | S-090 | Mote's four faces, his card and his glow | [row](../../art/prompts.md#portrait_mote) |
| `horizon_home` | S-091 | the Great Tree's isle seen from Duskwick | [row](../../art/prompts.md#horizon_home) |
| `icons_items` (row 2) | S-091 | the last tools, the swords, the rod and the charts | [row](../../art/prompts.md#icons_items-row2) |
| `portrait_kinako` | S-092 | Kinako's face | [row](../../art/prompts.md#portrait_kinako) |
| `icons_items` (row 5) | S-092 | what he sells | [row](../../art/prompts.md#icons_items-row5) |

**Never painted:** the turnaround sheets named above. Nobody asked for a sticker picture (`sticker_duskwick`): the map
card draws it.
