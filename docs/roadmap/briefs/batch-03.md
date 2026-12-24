# Owner GLB briefs · batch 03 (M09-M10: Nell and her jetty, the easels, the lighthouse, the grotto)

This batch holds one brief for every model that M09 and M10 (S-064 to S-077) build in code and that waits for a painted
GLB: 24 of them, and two pictures that may be done again larger. Three are folk (Nell, Puddle, a duck), two are the
jetty and the boat, three stand out on the island (the Hollow door, Hoot's easel and his Board), ten furnish Pinch's
Lighthouse (the set `lighthouse_inside`) and six Puddle's Grotto (the set `grotto_kit`). Each is a copy of the [ART
BRIEF template](../bible/art-audio.md#brief-template). Its look comes from the bible: [cast.md](../bible/cast.md#nell),
[atlas-home.md](../bible/atlas-home.md#lighthouse), [systems.md#brief-boat](../bible/systems.md#brief-boat),
[dungeons.md#hollows](../bible/dungeons.md#hollows), [atlas-isles.md#kit-vista](../bible/atlas-isles.md#kit-vista).
Where the two differ, the brief follows what was built and approved. Sizes, boxes, triangles and primitive counts were
measured with a script over the built geometry, without the ink hull.

**If you only make a few**, these are seen most and gain most: `npc_nell`, `model_dandelion`, `kit_vista`, `npc_puddle`,
`lh_lamp`, `home_jetty`.

**How to use a brief**

1. Generate a turnaround sheet from the **Image prompt**: the preamble of [art-audio
   §1.1](../bible/art-audio.md#preamble), then the `sheet` suffix of [§1.2](../bible/art-audio.md#kinds), then the
   subject quoted here. Then generate the model from the **3D prompt** with the 3D generator of your choice, using the
   sheet as reference.
2. Put the model in its place. **Size** says which of three ways, as in [batch 02](batch-02.md):
   - **`height: <m>`, normalised** (it stands on the floor, in its own middle): `node tools/normalize_glb.mjs IN.glb
     assets/models/<key>.glb --tris <poly budget> [--yaw DEG]`. Use `--info` first to see its size and triangles, and
     `--yaw` if it does not face +Z.
   - **In its frame** (it hangs, has a wall behind it, floats, or must meet something the game draws): do **not**
     normalise it. In any 3D editor scale it to metres, move it into the box given under **Size** (x across, y up, z
     toward the viewer; the origin stays where it is), apply the transforms and export. Its manifest line has `height:
     1`, which means metres as they are.
   - **By hand** (its middle is not where it stands, or it has a named part the code moves; the normaliser joins every
     mesh into one): place the origin, scale it as the brief says and export.
3. Uncomment the `<key>` line in the `models` block of `assets/manifest.js`. It holds the key, the path and the
   `height`. (The *Dandelion*'s file is `assets/models/dandelion.glb`.)
4. Load the game. Check the test named under **Acceptance**, and take a side-by-side screenshot with the code version.

**Rules**

- Pip's GLB (`hero`) is never re-briefed or replaced. Hood trims tint it.
- No brief names another game, studio or artist. Every 3D prompt ends with the template's fixed sentence.
- The keys are the manifest slots in `assets/manifest.js`, the ones the code reads.
- **Ink.** Out on the island and on the folk the engine draws an ink line round every separate shape of a GLB. So seams
  between planks, eyes, lashes and buttons belong in the texture, and a thin thing (a sail, a cloth) needs a thickness,
  or the line covers its back in black. Indoors (`lh_*`, `int_*`) a GLB gets no ink line at all. Do not paint one to
  make up for it.
- One mesh, one material, one atlas, unless the brief names nodes: each further mesh is one more draw call wherever the
  thing stands in view, and the village and the Shores have none to spare.

**What drops in with no code change, and what does not yet**

- **Tried on 2026-12-24** with all 24 slots filled by a GLB: the code models themselves, exported and brought in by the
  way their brief gives. Side by side with the code models on the island, on the jetty, in the lighthouse and in the
  grotto, every one stood in its place. The trial led to four changes in the code (S-079): the easel, the Board and the
  jetty had a slot, or a brief, that nothing read; Puddle in a GLB was drowned by an ink line made for people ten times
  his size; his lily pad was not found in one; and the slots of what hangs, floats or has a back were 'normalised',
  which would have put them on the floor in the middle of their tile.
- Every slot below is read: a GLB in it replaces the code model. But a GLB brings **no light of its own**: what glows in
  the code version stays dark unless the game draws it. The briefs say under **Materials** what each piece loses. The
  great lamp's glass, the pane of the portholes and the light round Puddle's lamp are the game's and stay.
- A villager in a GLB rocks, bobs, nods and breathes as a whole; no head turns and no arm waves until a code step moves
  the nodes of one. The shipped Miso and Elder Shellby are like that.
- The `wenna` test "Nell is home …" says that she is built in code and will need that line changed when hers lands.

**Not in this batch**

- The four old villagers (`npc_frog`, `npc_bunny`, `npc_owl`, `npc_mole`), which [cast.md](../bible/cast.md) put here:
  they have had painted rigs since 2026-12-20 (`kit_npc_*`).
- No slot in the manifest: the heart petal, a Hollow's gem bag, the bottle on the beach and on the shelf, Hoot's
  sketches, the lighthouse's own walls, arch and door (`lh_wall`, `lh_arch`, `lh_door`), the great lamp's glass, the
  grotto's ferns, glowcaps and pond pads (one merged draw call), the well's rope and the frog in the well, the old posts
  of the jetty and the note on them.
- The stone niche of a Lamp Log and its page, the round Hollow door of the other lands, the beacon, the bench and the
  jetty lamp: the Lamplighter kit, batch 04 (S-094).
- The sled run (`prop_tea_tray`, `prop_sled_flag`, `prop_sled_board`) is in batch 08 (S-159).

---

## The folk

### ART BRIEF: Nell Pelliwick (`npc_nell`)

- **What and where:** the pelican of the "Gone fishing" cottage, skipper of the *Dandelion*: by her door from the
  evening Wenna wakes on, by day on her jetty once it stands; code version in S-068a (`js/models.js`, moved by
  `js/npcs.js`). Her painted face is `assets/ui/portraits/portrait_nell.webp`: use it as the reference.
- **Silhouette:** a tall teardrop with a wide mustard hat on top and a long bill straight out in front; reads as "the
  sailor" from 20 m, by the hat and the bill. Shapes: a pear, a ball, a half-metre bill with a soft bag under it.
- **Size:** 1.35 m tall with her hat × 0.85 m wide × 1.3 m deep, bill and brim included; the rod on her back leans out
  to her left, 0.72 m from the middle; manifest `height: 1.35`. **By hand** (the normaliser would centre her on the
  rod's tip): export her at 1 unit = that height, the origin between her feet.
- **Palette:** feathers `#f7f4ec`, bill `#f2b48a`, hat `#e2b33c`, jumper `#3fa79a`, scarf `#c2563f`, feet `#f29b38`
  (outline `#3a2a20` is drawn by the engine; never paint it on). Small things: wing tips `#8f97a3`, pouch `#f6c9a4`,
  dandelion patch `#f2c94c`, rod `#9b7a52`.
- **Materials:** toon base; feathers soft-painted, a chunky ribbed knit, an oilcloth hat; nothing emissive or
  transparent. The engine draws an ink line round every separate shape: paint eyes, lashes, cheeks and the smile **into
  the texture**, or each gets a ring of its own; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB
  loses today:** her head does not turn to Pip, her pouch does not wobble and the rod's tip does not twitch as the reel
  clicks (the code moves those nodes of its own rig only).
- **Poly budget:** 6,000 tris (the code version: 1,794).
- **Pose / animation:** standing, facing +Z, wings folded, one on the rod's strap, calm eyes half shut. It survives a
  sway of 1.5°, a bob of 0.06 m, a nod while she talks and a breath of 2 %.
- **Named nodes:** none read today; keep `head`, `pouch`, `armL`, `armR`, `extra` (the rod) and `tip` as separate nodes
  with their origins at the joint, for the code step that moves them in a GLB too.
- **Code fallback:** `js/models.js:birdDef` (7 parts, 1,794 tris).
- **Image prompt:** preamble + `sheet` + "A tall, calm pelican with a long peach bill and a big pouch, a mustard rain
  hat with a wide back brim, a chunky teal fisherman's jumper with a yellow dandelion patch on the chest, a red scarf, a
  fishing rod across her back. Palette: #f7f4ec #e2b33c #3fa79a #c2563f."
- **3D prompt:** "Stylised low-poly toy figure, soft rounded forms, hand-painted texture: a tall calm white (#f7f4ec)
  pelican sailor, an original character, 1.35 m tall, long peach (#f2b48a) bill with a soft pouch, mustard (#e2b33c)
  rain hat with a wide back brim, chunky teal (#3fa79a) knitted jumper with a small yellow dandelion patch, red
  (#c2563f) knitted scarf, a fishing rod slanting across her back, orange (#f29b38) webbed feet, neutral standing pose.
  Original design. Single mesh, game-ready, under 6000 triangles, feet at the origin, facing forward, no base plate, no
  text."
- **Acceptance:** drops in through `npc_nell` at `height` 1.35; its named nodes and origin are as above; the `wenna`
  tests that begin "Nell is home" and "Talk with Nell" pass; the first of them says "built in code" today, so change
  that line as the GLB lands; she stays within 0.05 m of 1.35 m; side-by-side screenshot with the code version in the
  PR.

### ART BRIEF: Puddle (`npc_puddle`)

- **What and where:** the tiny frog of the village well, in Puddle's Grotto on his mushroom stool; code version in S-077
  (`js/models.js`, his pad shown by `js/grotto-mod.js`). The frog in the well itself is another, simpler model
  (`js/world-mod.js`). His painted face is `assets/ui/portraits/portrait_puddle.webp`.
- **Silhouette:** a frog the size of a teacup with an acorn cap for a hat, sitting on a round leaf; reads as "somebody
  very small and very proud" from a metre. Shapes: two balls, two eye bumps, a scaled cap with a stem, a flat disc with
  a notch.
- **Size:** 0.12 m tall from his seat to the cap's stem × 0.08 m wide; the lily pad under him 0.4 m across and 1 cm
  thick, its top at y 0, its middle his; manifest `height: 0.12`, which is **him**, not the pad's width. **By hand**
  (the pad must stay a part of its own): export at 1 unit = that height, the origin where he sits.
- **Palette:** skin `#9bd46a`, belly `#f4e8b0`, acorn cap `#8a5a30`, lily pad `#3f8f5a`, its flower `#f7b6c8` (outline
  `#3a2a20` is drawn by the engine; never paint it on). He sits in the dark and warm lamplight: keep the skin bright.
- **Materials:** toon base; two white glints in the eyes are painted; nothing emissive or transparent. His ink line is a
  fine one of his own (`tiny`): paint the face into the texture all the same; one texture atlas ≤ 1024², no PBR maps, no
  normal map. **What a GLB loses today:** his head does not turn and he does not wave an arm: he rocks as a whole.
- **Poly budget:** 1,500 tris (the code version has 2,000 with its pad, all of them seen from 0.85 m).
- **Pose / animation:** sitting upright, facing +Z, hands on the leaf, mouth a little open. It survives a bob of a few
  millimetres and a hop.
- **Named nodes:** `pad`, the lily pad and its flower: hidden until Pip has brought it back, then he sits on it.
- **Code fallback:** `js/models.js:frogDef` (5 parts, 2,000 tris).
- **Image prompt:** preamble + `sheet` + "A frog the size of a teacup on a lily pad with a pink flower, wearing an acorn
  cap as a hat, waving. Palette: #9bd46a #f4e8b0 #8a5a30 #3f8f5a."
- **3D prompt:** "Stylised low-poly toy figure, soft rounded forms, hand-painted texture: a tiny proud green (#9bd46a)
  frog, an original character, 12 cm tall, cream (#f4e8b0) belly, big shiny eyes on top of his head, a brown (#8a5a30)
  acorn cap with a stem as a hat, sitting; and as a separate piece named pad a round green (#3f8f5a) lily pad 40 cm
  across with one notch and a pink (#f7b6c8) flower. Original design. Single mesh, game-ready, under 1500 triangles,
  feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `npc_puddle` at `height` 0.12; its named nodes and origin are as above; the `collect`
  tests that begin "Puddle:" and "a GLB for Puddle" pass; side-by-side screenshot with the code version in the PR.

### ART BRIEF: A Quackenbush duck (`npc_duck`)

- **What and where:** the five ducks on the sand at Mayor Ribbit's jetty speech, one mesh five times; code version in
  S-068b (`js/models.js`, scene `ch7-jetty`). S-136 brings them to the pond with names, ribbons, a paper hat and a
  yellow duckling.
- **Silhouette:** a round white body with a round head and a short flat bill; reads as "a duck" from 30 m. Shapes: two
  balls, a flat bill, two folded wings, two feet.
- **Size:** 0.5 m tall × 0.44 m wide × 0.47 m deep (the code version); manifest `height: 0.5` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** feathers `#f6f1e4`, feathers in shade `#dad2d6`, bill and feet `#f2b45a`, eyes `#2a1a12` (outline
  `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent; the eyes painted into the texture. Leave the crown of the
  head and the throat plain: S-136 puts a hat, a ribbon or a bow tie there; one texture atlas ≤ 1024², no PBR maps, no
  normal map. **What a GLB loses today:** the head does not turn and the wings do not lift: a duck rocks as a whole.
- **Poly budget:** 1,500 tris (the code version: 862).
- **Pose / animation:** standing, facing +Z, wings folded, bill shut. It survives a hop of 0.2 m (the five hop one after
  another) and a sway of 1.5°.
- **Named nodes:** none read today; keep `head` a separate node for S-136.
- **Code fallback:** `js/models.js:birdDef` (4 parts, 862 tris).
- **Image prompt:** preamble + `sheet` + "One round white cartoon duck with an orange bill and orange feet, small folded
  wings, a friendly dot eye, a plain head with no hat. Palette: #f6f1e4 #dad2d6 #f2b45a #2a1a12."
- **3D prompt:** "Stylised low-poly toy figure, soft rounded forms, hand-painted texture: a round white (#f6f1e4)
  cartoon duck, an original character, 0.5 m tall, short flat orange (#f2b45a) bill, orange webbed feet, small folded
  wings, dark (#2a1a12) dot eyes, plain head, neutral standing pose. Original design. Single mesh, game-ready, under
  1500 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `npc_duck` at `height` 0.5; `tools/normalize_glb.mjs` passes; the `wenna` test "the
  speech on the beach …" passes (five ducks in the picture); side-by-side screenshot with the code version in the PR.

---

## Nell's Jetty and the *Dandelion*

### ART BRIEF: The *Dandelion* (`model_dandelion`)

- **What and where:** Nell's sailing boat: tied to the old posts on the beach from the evening Wenna wakes on, then at
  the jetty's east side; from S-081 on it is what Pip sails in; code version in S-068b (`js/props.js`, moored by
  `js/jetty-mod.js`).
- **Silhouette:** a small round-bellied boat with one yellow three-cornered sail with a dandelion clock on it; reads as
  "Nell's boat" from 80 m, by the sail. Shapes: a halved egg, a mast, a triangle.
- **Size:** 5.5 m long at the water, 6.1 m over rudder and hook, × 2.0 m beam, the mast's top 6.1 m over the water. **In
  its frame**: x −1.02 to 1.02, y −0.55 to 6.09, z −3.03 to 3.03 m; manifest `height: 1` (metres as they are).
- **Palette:** hull `#f3e3c3`, stripe `#7aa63a`, deck `#c9a06b`, sail `#f6d36b`, mast, boom and gunwale `#9b7a52`, stays
  `#b8894a` (outline `#3a2a20` is drawn by the engine; never paint it on). Painted on: the clock of seeds `#fffbe8` on
  both sides of the sail, the name "Dandelion" `#7a4a2e` on both bows.
- **Materials:** toon wood and cloth, nothing emissive or transparent. **The sail needs a thickness** (3 cm, closed,
  both faces painted): the engine's ink line is a shell a little larger than the model, and round a sheet without a
  thickness it covers the back in black; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 2,500 tris (the code version: 895).
- **Pose / animation:** afloat, bow to +Z, the sail bellied to one side. The code bobs her 0.12 m in 2.4 s and rolls her
  3°; nothing on her moves by itself.
- **Named nodes:** none read today; keep the sail a separate node `sail`, its origin at the mast's foot, for her later
  upgrades (a second stripe, a bow lamp, a bell).
- **Code fallback:** `js/props.js:dandelionModel` (31 shapes and the painted cloth, 895 tris).
- **Image prompt:** preamble + `sheet` + "A small round-bellied wooden sailing boat with a cream hull and a green
  stripe, a yellow triangular sail painted with a white dandelion seed clock, a tiller at the back, a lantern hook on
  the bow. Palette: #f3e3c3 #7aa63a #c9a06b #f6d36b."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small round-bellied wooden
  sailing boat 5.5 m long, cream (#f3e3c3) hull with a leaf-green (#7aa63a) stripe, tan (#c9a06b) deck with a box and a
  little bench, one yellow (#f6d36b) triangular sail 3 cm thick with a white dandelion seed clock painted on both sides,
  brown (#9b7a52) mast 6 m high, a tiller at the stern, an iron lantern hook on the bow. Original design. Single mesh,
  game-ready, under 2500 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `model_dandelion` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `wenna` tests of the jetty pass; from the T-head
  (`G.debug.warpTo("w:jetty")`) the view keeps its 200 main-pass calls: the code model takes three, so at most three
  meshes; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Nell's Jetty (`home_jetty`)

- **What and where:** the jetty Mayor Ribbit has been about to build for years, on the beach below the lighthouse: ramp,
  deck, T-head, bollards, crate of nets, mooring post, ropes, in one model; code version in S-068b, put together from
  `kitJettyPlank`, `kitJettyPost`, `kitBollard`, `netCrate`, `lampHook` and `ropes` of `js/props-kit.js` by
  `js/jetty-mod.js`. The bible's `kit_jetty_*` pieces have no slots of their own at home: they are these parts.
- **Silhouette:** a long plank walk on round posts with sagging rope rails and a square end; reads as "a jetty" from
  across the bay. Shapes: a flat strip, a flat square, 22 short round posts, ropes between them.
- **Size:** the deck 2.4 m wide, 22 m long, its top 1.3 m over the sea; before it a 3 m ramp down to y 0.8, after it a 4
  × 4 m T-head; the pilings every 3 m, 0.3 m thick, 1 m over the deck and 5 m under it. Pip walks on the game's own deck
  and against its own posts: keep the planks' top and every post where the box, the bible (`atlas-home.md#placeJetty`)
  and `js/content/jetty.js` have them. **In its frame**: x −2.08 to 2.49, y −3.7 to 2.65, z −2.99 to 26.18 m; manifest
  `height: 1` (metres as they are).
- **Palette:** planks `#c8a878`, gaps `#5e4a34`, pilings `#8a6a48`, rope `#e8dcc0`, crate `#a87a48`, iron `#4a4a52`
  (outline `#3a2a20` is drawn by the engine; never paint it on). Nets `#7f9f94` with floats `#e07a4a`; pilings dark
  `#5f4a35` where they are wet.
- **Materials:** toon wood, nothing emissive or transparent. **The deck is one slab with its seams painted on**: a line
  of ink runs round every separate plank, and seen along the deck they join into one black slab; one texture atlas ≤
  1024², no PBR maps, no normal map.
- **Poly budget:** 2,400 tris (the code version: 2,399).
- **Pose / animation:** still, the deck running to +Z from the root, where the ramp ends and the deck begins. Shown from
  the Mayor's speech on; before it the three old posts and the pinned note are drawn by the code.
- **Named nodes:** none.
- **Code fallback:** `js/jetty-mod.js:layout` (one merged mesh, 2,399 tris).
- **Image prompt:** preamble + `sheet` + "A small sun-bleached wooden jetty on round pilings with rope rails and a
  T-shaped end, two iron bollards, nets in a crate, an iron lantern hook on the last post. Palette: #c8a878 #8a6a48
  #e8dcc0 #a87a48."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a long sun-bleached (#c8a878)
  plank jetty in one piece, 2.4 m wide and 22 m long with a 3 m ramp at one end and a 4 by 4 m square platform at the
  other, round brown (#8a6a48) pilings every 3 m standing 1 m over the deck with sagging cream (#e8dcc0) rope rails, two
  dark iron bollards, a crate (#a87a48) of green nets, an iron lantern hook on the corner post, plank seams painted and
  not modelled. Original design. Single mesh, game-ready, under 2400 triangles, feet at the origin, facing forward, no
  base plate, no text."
- **Acceptance:** drops in through `home_jetty` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `collect` test "a GLB for Nell's Jetty …" and the `wenna` tests
  of the jetty pass; walk it to its end in both cameras: his boots stand on the planks; side-by-side screenshot with the
  code version in the PR.

---

## Out on the island

### ART BRIEF: The Hollow door in a stump (`kit_spiral_door_stump`)

- **What and where:** the way into a Hollow at home, in the side of the stump of two of the Woods' fairy rings, there
  once Pip has the Lantern; code version in S-073 (`js/props.js`, moved and lit by `js/hollow-mod.js`). The round stone
  door of the other lands (`kit_hollow_door`, S-082b) is in batch 04.
- **Silhouette:** a round-topped panel of bark under a low hood of root; reads as "a very small front door" from 15 m.
  Shapes: an arch, a fat bent root, a cushion of moss on its shoulder.
- **Size:** 1.4 m tall × 1.6 m wide × 1.5 m deep with its toes of root; the panel 0.9 × 1.1 m. **In its frame**: x −0.8
  to 0.83, y −0.12 to 1.39, z −0.95 to 0.53 m; manifest `height: 1` (metres as they are).
- **Palette:** bark `#6e4526`, light bark `#8a5a3c`, the doorway's dark `#24170e`, moss `#7aa63a` (outline `#3a2a20` is
  drawn by the engine; never paint it on). The Spirals (`#c9a24a`, glowing `#ffcf7a`) are the game's own cards: leave
  the panel and the doorway's back plain.
- **Materials:** toon bark, a little self-lit in the code version so that it can be read in the stump's shade (a GLB is
  not: paint it a tone lighter); nothing transparent; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a
  GLB loses today:** it cannot fade out of the third-person camera's way; the code hides it for that moment.
- **Poly budget:** 300 tris (the code version: 294).
- **Pose / animation:** shut, facing +Z, the panel's front at z = 0, the back of the hood sunk into the stump behind it.
  The code sinks `panel` 1.24 m into the ground in 0.8 s; behind it the doorway is a dark hollow 0.36 m deep with a
  plain back.
- **Named nodes:** `panel`, the bark door alone (its bottom at y 0); the rest is one mesh.
- **Code fallback:** `js/props.js:hollowDoorBuilt` (a frame and a panel, 294 tris).
- **Image prompt:** preamble + `sheet` + "A round-topped little door of tree bark set into the side of a mossy tree
  stump under a low hood of thick root, plain and smooth in the middle, two root toes on the ground. Palette: #6e4526
  #8a5a3c #24170e #7aa63a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small round-topped bark
  (#6e4526) door panel 0.9 m wide and 1.1 m high as a separate piece, set under a low hood of thick lighter (#8a5a3c)
  root that grows out of a tree stump, a shallow dark (#24170e) hollow behind it, a cushion of moss (#7aa63a) on one
  shoulder, no carving. Original design. Single mesh, game-ready, under 300 triangles, feet at the origin, facing
  forward, no base plate, no text."
- **Acceptance:** drops in through `kit_spiral_door_stump` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `collect` tests that begin "Hollows: the panel …" and "Hollows:
  home left …" pass, and the Woods view of the `realm` test "home: budgets at its 4 views"; side-by-side screenshot with
  the code version in the PR.

### ART BRIEF: Hoot's vista post (`kit_vista`)

- **What and where:** the easel where a view opens, three on Starseed Isle and two or three in every land, thirty in
  all; code version in S-076 (`js/vista-models.js`, dressed by `js/vistas-mod.js`).
- **Silhouette:** a little three-legged easel with a card on it and a round owl's face on top; reads as "somebody paints
  here" from 25 m. Shapes: three thin legs, a flat card, a disc with two tufts.
- **Size:** 1.3 m tall × 0.6 m wide × 0.5 m deep. **In its frame**: x −0.3 to 0.3, y −0.06 to 1.32, z −0.35 to 0.15 m;
  manifest `height: 1` (metres as they are).
- **Palette:** wood `#9b7b56`, dark wood `#7a5e40`, owl `#7a5a3e`, its eyes `#e8c46a`, pupils `#3a2a20` (outline
  `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon wood, nothing emissive or transparent. **Leave the card out**: the game draws it, blank or with
  the sketch, 0.56 × 0.315 m, its middle at (0, 0.86, 0.075), leaning back 8° (`EASEL`). Keep everything there at least
  1 cm behind it; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 160 tris (the code version: 137).
- **Pose / animation:** still, the card facing +Z, all three feet a hand deep in the ground.
- **Named nodes:** none.
- **Code fallback:** `js/vista-models.js:kitVista` (13 primitives, 137 tris).
- **Image prompt:** preamble + `sheet` + "A little wooden painter's easel on three legs with an empty board on its ledge
  and a round wooden owl face with two ear tufts at the top. Palette: #9b7b56 #7a5e40 #7a5a3e #e8c46a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small three-legged wooden
  (#9b7b56) painter's easel 1.3 m tall with a ledge and a dark (#7a5e40) backing board but no picture on it, a round
  flat owl face (#7a5a3e) with two tufts and yellow (#e8c46a) eyes at the top. Original design. Single mesh, game-ready,
  under 160 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `kit_vista` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `collect` tests "a GLB for Hoot's easel and his Board …" and "a
  post and the Board are a draw each …" pass (one mesh, one material); side-by-side screenshot with the code version in
  the PR.

### ART BRIEF: Hoot's Board (`hoots_board`)

- **What and where:** the cork board in the plaza where every sketch is pinned, west of the Great Tree by the fruit
  cart; code version in S-076 (`js/vista-models.js`).
- **Silhouette:** a wide board on two posts under a little shingled roof with a brass owl on its ridge; reads as "the
  village notice board" from 30 m. Shapes: a framed rectangle, two posts, a flat gable, a ball with two tufts.
- **Size:** 2.3 m tall × 2.6 m wide at the roof × 0.66 m deep; the board 2.2 × 1.4 m. **In its frame**: x −1.29 to 1.29,
  y −0.1 to 2.32, z −0.33 to 0.33 m; manifest `height: 1` (metres as they are).
- **Palette:** wood `#a8723e`, dark wood `#84562c`, shingles `#8a5a32`, brass owl `#c9a14a` (outline `#3a2a20` is drawn
  by the engine; never paint it on). The cork (`#c98b4b`) is the game's own painting.
- **Materials:** toon wood, the brass flat-coloured, no metalness; nothing emissive or transparent. **Leave the cork
  out**: the game draws it with the sketches on it, 2.04 × 1.24 m, its middle at (0, 1.22, 0.05), upright
  (`HOOTS_BOARD`); the backing board stays at z 0.02 or behind; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 300 tris (the code version: 277).
- **Pose / animation:** still, the cork facing +Z.
- **Named nodes:** none.
- **Code fallback:** `js/vista-models.js:hootsBoard` (22 primitives, 277 tris).
- **Image prompt:** preamble + `sheet` + "A wide wooden cork notice board on two posts with a little shingled roof and a
  small brass owl sitting on the ridge, nothing pinned to it. Palette: #a8723e #84562c #8a5a32 #c9a14a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a wooden (#a8723e) notice board
  on two posts, 2.3 m tall, an empty frame 2.2 m wide with a dark (#84562c) back panel, a small shingled (#8a5a32) gable
  roof, a little round brass (#c9a14a) owl on the ridge. Original design. Single mesh, game-ready, under 300 triangles,
  feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `hoots_board` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `collect` tests "a GLB for Hoot's easel and his Board …" and "a
  post and the Board are a draw each …" pass, and the village view of the `realm` test "home: budgets at its 4 views";
  side-by-side screenshot with the code version in the PR.

---

## Pinch's Lighthouse inside (`lighthouse_inside`)

One set, ten slots: round rooms of cream plaster with a coral stripe, dark wood, brass, bottle glass. The whole set in
the code version is 3,511 triangles; keep it under 6,000. Concept for all ten: "inside a small striped lighthouse: a
round keeper's room with a hammock, and a lamp room with a big golden lamp and a curved shelf of old message bottles,
storybook style".

### ART BRIEF: Pinch's hammock (`lh_hammock`)

- **What and where:** Captain Pinch's bed in the Keeper's Room (`Look · Hammock`: "A hammock with a crab-shaped dent in
  it."); code version in S-075b.
- **Silhouette:** a striped cloth slung between two posts; reads as "a hammock" from the door. Shapes: a sagging sheet,
  two posts on wide feet.
- **Size:** 1.49 m tall × 0.92 m wide × 2.74 m deep (the code version); manifest `height: 1.48` (the GLB is normalised
  to 1 unit, the engine scales).
- **Palette:** posts `#5a3a24`, cloth `#fff6e2`, stripes `#ff7a6a`, the dent `#b86f4e`, rope `#d2b078`, brass `#d9a83e`
  (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; the cloth 2 cm thick, seen from both sides; the dent, a crab's round shell with two claws
  and six legs, is painted or pressed into its middle; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 900 tris (the code version: 344).
- **Pose / animation:** still, its long side along Z, the dent's claws toward −X.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-lighthouse.js:lhHammock` (17 primitives, 344 tris).
- **Image prompt:** preamble + `sheet` + "A cream and coral striped canvas hammock slung between two short dark wooden
  posts, a crab-shaped dent pressed into the middle of the cloth. Palette: #5a3a24 #fff6e2 #ff7a6a #d2b078."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a cream (#fff6e2) and coral
  (#ff7a6a) striped canvas hammock 2.7 m long slung on ropes (#d2b078) between two short dark wooden (#5a3a24) posts
  with brass knobs, a shallow crab-shaped dent in the middle of the cloth. Original design. Single mesh, game-ready,
  under 900 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `lh_hammock` at `height` 1.48; `tools/normalize_glb.mjs` passes; the `realm` test
  "lighthouse: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`?debug=1&realm=lighthouse`) in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: The ship in a bottle (`lh_ship`)

- **What and where:** the wall shelf with a ship in a bottle in the Keeper's Room (`Look · Ship in a bottle`), a crab
  the size of a pea at her helm; code version in S-075b.
- **Silhouette:** a fat lying bottle on a little shelf with a small ship in it; reads as "a ship in a bottle" from 5 m.
  Shapes: a cylinder, a neck, a hull with three sails.
- **Size:** 0.84 m tall × 1.09 m wide × 0.42 m deep (the code version). **In its frame**: x −0.54 to 0.55, y 0.54 to
  1.38, z −0.01 to 0.41 m; manifest `height: 1` (metres as they are).
- **Palette:** shelf `#8a5e3a`, brackets `#5a3a24`, glass `#9fd8c8`, sails `#fff6e2`, hull `#9a5a34`, the crab `#e0432e`
  (outline `#3a2a20` is drawn by the engine; never paint it on). A sea of putty `#5aa6c4`, a cork `#b07a48`.
- **Materials:** toon base; the glass is **opaque**: model the back half of the bottle, its foot and its neck, and leave
  the front open but for two thin white glints; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 1,200 tris (the code version: 436).
- **Pose / animation:** still, its back against the wall.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-lighthouse.js:lhShip` (26 primitives, 436 tris).
- **Image prompt:** preamble + `sheet` + "A little wooden wall shelf with a fat glass bottle lying on it, a tiny
  two-masted ship with cream sails inside on a blue putty sea, a tiny red crab at the helm. Palette: #8a5e3a #9fd8c8
  #fff6e2 #9a5a34."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small wooden (#8a5e3a) wall
  shelf on two brackets with a fat pale green glass (#9fd8c8) bottle lying on it, modelled as an open half shell, a tiny
  two-masted brown (#9a5a34) ship with cream (#fff6e2) sails and a tiny red (#e0432e) crab inside on blue putty.
  Original design. Single mesh, game-ready, under 1200 triangles, feet at the origin, facing forward, no base plate, no
  text."
- **Acceptance:** drops in through `lh_ship` at `height` 1; its box is the one under Size (`node tools/normalize_glb.mjs
  IN.glb --info` prints it); the `realm` test "lighthouse: budgets at its 4 views" stays within 120 draw calls and 150 k
  triangles; it looks right in its room (`?debug=1&realm=lighthouse`) in both cameras; side-by-side screenshot with the
  code version in the PR.

### ART BRIEF: The ship's lantern (`lh_lantern`)

- **What and where:** the lamp over the table in the Keeper's Room, on a wooden arm; its light on the wall is the
  game's; code version in S-075b.
- **Silhouette:** a round lantern with a coral cap hanging from a short arm; reads as "a lamp" across the room. Shapes:
  a short cylinder, a pointed cap, a bent arm.
- **Size:** 0.64 m tall × 0.32 m wide × 0.52 m deep (the code version). **In its frame**: x −0.16 to 0.16, y 1.49 to
  2.12, z 0 to 0.52 m; manifest `height: 1` (metres as they are).
- **Palette:** cap `#ff7a6a`, glass `#ffcf8a`, brass `#d9a83e`, arm `#5a3a24` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon base; nothing transparent; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB
  loses today:** the glass does not glow (0.6 in the code version): paint it at its brightest, almost white in the
  middle.
- **Poly budget:** 500 tris (the code version: 220).
- **Pose / animation:** still, its plate against the wall.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-lighthouse.js:lhLantern` (10 primitives, 220 tris).
- **Image prompt:** preamble + `sheet` + "A round brass ship's lantern with a coral cap and warm glowing glass, hanging
  from a short bent wooden arm on a wall plate. Palette: #ff7a6a #ffcf8a #d9a83e #5a3a24."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a round ship's lantern with a
  pointed coral (#ff7a6a) cap, bright warm glass (#ffcf8a) and brass (#d9a83e) bars, hanging from a short bent dark
  wooden (#5a3a24) arm on a small wall plate. Original design. Single mesh, game-ready, under 500 triangles, feet at the
  origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `lh_lantern` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "lighthouse: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`?debug=1&realm=lighthouse`) in both cameras;
  side-by-side screenshot with the code version in the PR.

### ART BRIEF: The coil of rope (`lh_rope`)

- **What and where:** a coil of rope on the floor, one in each room; code version in S-075b.
- **Silhouette:** four thick turns of rope with a loose end; reads as "a coil of rope". Shapes: four rings, one curved
  tail.
- **Size:** 0.39 m tall × 0.73 m wide × 0.75 m deep (the code version); manifest `height: 0.4` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** rope `#d2b078`, rope in between `#c09a62`, strands `#a8834e` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon base, matte; the strands painted, not modelled; one texture atlas ≤ 1024², no PBR maps, no normal
  map.
- **Poly budget:** 600 tris (the code version: 384).
- **Pose / animation:** still, the loose end toward +Z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-lighthouse.js:lhRope` (5 primitives, 384 tris).
- **Image prompt:** preamble + `sheet` + "A neat coil of thick ship's rope lying on the floor, four turns high, its end
  trailing loose. Palette: #d2b078 #c09a62 #a8834e #8a6a3e."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a coil of thick tan (#d2b078)
  ship's rope, four turns high, 0.6 m across, its end trailing loose on the floor. Original design. Single mesh,
  game-ready, under 600 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `lh_rope` at `height` 0.4; `tools/normalize_glb.mjs` passes; the `realm` test
  "lighthouse: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`?debug=1&realm=lighthouse`) in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: The rounded corner (`lh_corner`)

- **What and where:** a slanted wall across each of a room's four corners, which makes the square rooms read as round;
  eight stand in the two rooms; code version in S-075b.
- **Silhouette:** a flat strip of wall with the tower's coral stripe and stone foot; it should not be noticed at all.
  Shapes: one flat panel, two flat bands.
- **Size:** 3 m tall × 2.89 m wide × 0.07 m deep (the code version). **In its frame**: x −1.44 to 1.44, y 0 to 3, z 1.37
  to 1.44 m; manifest `height: 1` (metres as they are).
- **Palette:** plaster `#fff6e2`, stripe `#ff7a6a`, stone foot `#b8aca0` (outline `#3a2a20` is drawn by the engine;
  never paint it on). The walls beside it are the game's: match their cream, or the corner shows as a pale strip.
- **Materials:** toon base, matte plaster; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 120 tris (the code version: 26).
- **Pose / animation:** still; its origin is the room's corner on the floor, its face looks to +Z, 1.4 m from the
  origin. A gentle curve inside the box is welcome.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-lighthouse.js:lhCorner` (3 primitives, 26 tris).
- **Image prompt:** preamble + `sheet` + "A plain strip of cream lighthouse plaster wall with one broad coral stripe
  near the top and a low stone foot. Palette: #fff6e2 #ff7a6a #b8aca0 #e6d8bc."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a plain flat wall panel 2.9 m
  wide and 3 m high, cream (#fff6e2) plaster with one broad coral (#ff7a6a) stripe centred 2.28 m up and a low stone
  (#b8aca0) foot. Original design. Single mesh, game-ready, under 120 triangles, feet at the origin, facing forward, no
  base plate, no text."
- **Acceptance:** drops in through `lh_corner` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "lighthouse: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`?debug=1&realm=lighthouse`) in both cameras;
  side-by-side screenshot with the code version in the PR.

### ART BRIEF: The porthole (`lh_porthole`)

- **What and where:** the round windows of both rooms; code version in S-075b. The pane is the game's own card, day or
  night, drawn over a GLB too (radius 0.5 m, its middle at (0, 1.5, 0.03)).
- **Silhouette:** a thick blue ring with a brass one inside and six bolts; reads as "a porthole" across the room.
  Shapes: two rings, six studs.
- **Size:** 1.34 m tall × 1.34 m wide × 0.22 m deep (the code version). **In its frame**: x −0.67 to 0.67, y 0.83 to
  2.17, z −0.07 to 0.15 m; manifest `height: 1` (metres as they are).
- **Palette:** rim `#4a6aa8`, rim in shade `#3a5488`, brass `#d9a83e` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon base; **leave the pane out**, a round hole or a flat back behind z 0; one texture atlas ≤ 1024²,
  no PBR maps, no normal map.
- **Poly budget:** 600 tris (the code version: 304).
- **Pose / animation:** still, its back against the wall.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-lighthouse.js:lhPorthole` (9 primitives, 304 tris).
- **Image prompt:** preamble + `sheet` + "A round ship's porthole frame with a thick blue painted rim, a thin brass ring
  inside it and six brass bolts, no glass. Palette: #4a6aa8 #3a5488 #d9a83e #fff6e2."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a round ship's porthole frame
  1.34 m across, a thick blue (#4a6aa8) rim, a thin brass (#d9a83e) ring inside it, six brass bolts, an open hole in the
  middle with no glass. Original design. Single mesh, game-ready, under 600 triangles, feet at the origin, facing
  forward, no base plate, no text."
- **Acceptance:** drops in through `lh_porthole` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "lighthouse: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`?debug=1&realm=lighthouse`) in both cameras;
  side-by-side screenshot with the code version in the PR.

### ART BRIEF: The spiral stair (`lh_stair`)

- **What and where:** the way up in the middle of the Keeper's Room (`Climb · Stairs`), through a hatch in the ceiling;
  code version in S-075b.
- **Silhouette:** steps winding round a post with a coral rail; reads as "up" from the door. Shapes: a post, ten wedges,
  one curved rail.
- **Size:** 2.89 m tall × 1.94 m wide × 1.89 m deep (the code version); manifest `height: 2.9` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** post `#5a3a24`, steps `#8a5e3a`, light steps `#9a6c44`, rail `#ff7a6a`, brass `#d9a83e`, the light above
  `#ffe9bc` (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; nothing transparent; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB
  loses today:** the light of the Lamp Room in the hatch does not glow (0.55 in the code version): paint it bright.
- **Poly budget:** 900 tris (the code version: 434).
- **Pose / animation:** still, the first step at +Z, the rest winding toward +X. The hatch's round disc closes it at the
  top, just under the 3 m ceiling.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-lighthouse.js:lhStair` (21 primitives, 434 tris).
- **Image prompt:** preamble + `sheet` + "A small wooden spiral staircase winding round a dark post with a coral
  handrail on thin brass bars, ending in a round bright hatch. Palette: #5a3a24 #8a5e3a #ff7a6a #d9a83e."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small wooden (#8a5e3a) spiral
  staircase of ten steps winding round a dark (#5a3a24) post, 1.9 m across and 2.9 m high, a coral (#ff7a6a) handrail on
  thin brass (#d9a83e) bars, a round bright (#ffe9bc) hatch disc on top. Original design. Single mesh, game-ready, under
  900 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `lh_stair` at `height` 2.9; `tools/normalize_glb.mjs` passes; the `realm` test
  "lighthouse: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`?debug=1&realm=lighthouse`) in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: The stair's top (`lh_well`)

- **What and where:** the same stair as it comes up through the Lamp Room's floor; code version in S-075b.
- **Silhouette:** a square hole with a warm glow and steps going down, a rope rail on three sides; reads as "down".
  Shapes: a shaft, four posts, three sagging ropes.
- **Size:** 2.61 m tall × 2.06 m wide × 2.06 m deep (the code version). **In its frame**: x −1.03 to 1.03, y −1.64 to
  0.97, z −1.03 to 1.03 m; manifest `height: 1` (metres as they are).
- **Palette:** kerb and posts `#5a3a24`, steps `#8a5e3a`, the shaft `#b18657`, light below `#ffcf8a`, rope `#d2b078`,
  brass `#d9a83e` (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; nothing transparent; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB
  loses today:** the light from below does not glow: paint the shaft from `#936841` at the top to `#ffcf8a` at the
  bottom.
- **Poly budget:** 800 tris (the code version: 412).
- **Pose / animation:** still, open toward +Z, where Pip steps off. The floor has a 2 × 2 m hole for it: what is under y
  0 goes 1.64 m down and must fill the hole to its edges.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-lighthouse.js:lhWell` (25 primitives, 412 tris).
- **Image prompt:** preamble + `sheet` + "A square stairwell opening in a wooden floor seen from above, steps going down
  into warm light, a rope rail on three sides between four short posts with brass knobs. Palette: #5a3a24 #8a5e3a
  #ffcf8a #d2b078."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a square stairwell 2 m wide
  going 1.6 m down below the floor, wooden (#8a5e3a) steps, walls growing bright (#ffcf8a) toward the bottom, a low dark
  (#5a3a24) kerb, four short posts with brass (#d9a83e) knobs and sagging rope (#d2b078) rails on three sides, the
  fourth side open. Original design. Single mesh, game-ready, under 800 triangles, feet at the origin, facing forward,
  no base plate, no text."
- **Acceptance:** drops in through `lh_well` at `height` 1; its box is the one under Size (`node tools/normalize_glb.mjs
  IN.glb --info` prints it); the `realm` test "lighthouse: budgets at its 4 views" stays within 120 draw calls and 150 k
  triangles; it looks right in its room (`?debug=1&realm=lighthouse`) in both cameras; side-by-side screenshot with the
  code version in the PR.

### ART BRIEF: The great lamp (`lh_lamp`)

- **What and where:** the lighthouse's lamp in the middle of the Lamp Room: foot, cage and cap; code version in S-075b.
  The faceted glass in it is the game's own (`lampGlass`): it turns 0.2 rad/s and is lit when the lamp outside is.
- **Silhouette:** a big round lantern on a stepped foot with a coral roof; reads as "the lamp" from the stair. Shapes: a
  stepped drum, four bars, a low cone.
- **Size:** 1.6 m tall × 1.33 m wide × 1.33 m deep (the code version); manifest `height: 1.6` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** cap `#ff7a6a`, foot `#8a5e3a`, brass `#d9a83e`, brass in shade `#a87c28` (outline `#3a2a20` is drawn by
  the engine; never paint it on).
- **Materials:** toon base; **leave the glass out**: keep a cylinder of radius 0.52 m from y 0.3 to y 1.18 free; one
  texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 800 tris (the code version: 440).
- **Pose / animation:** still; the glass turns inside it.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-lighthouse.js:lhLamp` (9 primitives, 440 tris).
- **Image prompt:** preamble + `sheet` + "The frame of a big lighthouse lamp with no glass in it: a stepped round wooden
  foot, four slim brass bars between two brass rings, a low coral cone cap with a brass knob. Palette: #ff7a6a #8a5e3a
  #d9a83e #a87c28."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: the empty frame of a big
  lighthouse lamp 1.6 m tall and 1.3 m across, a stepped round wooden (#8a5e3a) foot, four slim brass (#d9a83e) bars
  between two brass rings, a low coral (#ff7a6a) cone cap with a brass knob, nothing inside. Original design. Single
  mesh, game-ready, under 800 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `lh_lamp` at `height` 1.6; `tools/normalize_glb.mjs` passes; the `realm` test
  "lighthouse: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`?debug=1&realm=lighthouse`) in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: The bottle shelf (`lh_shelf`)

- **What and where:** the case on the Lamp Room's north wall with a niche for each letter of the Bottle Chain (`Read ·
  Bottle n`); code version in S-075b. The bottles are the game's own.
- **Silhouette:** a wide dark case with two rows of six round-topped niches; reads as "a shelf made for twelve things".
  Shapes: a wide low arch, twelve small arches, a cupboard under them.
- **Size:** 1.76 m tall × 2.54 m wide × 0.35 m deep (the code version). **In its frame**: x −1.27 to 1.27, y 0 to 1.76,
  z −0.01 to 0.34 m; manifest `height: 1` (metres as they are).
- **Palette:** case `#5a3a24`, niches `#7a5436`, their backs `#6e4a30`, cupboard doors `#8a5e3a`, brass `#d9a83e`
  (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 1,200 tris (the code version: 511).
- **Pose / animation:** still, its back against the wall. **The niches stay where they are** (`BOTTLE_SLOTS`,
  `BOTTLE_SHELF` in `js/content/lighthouse.js`): a bottle stands in each.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-lighthouse.js:lhShelf` (13 primitives, 511 tris).
- **Image prompt:** preamble + `sheet` + "A wide dark wooden wall case with a gently arched top, two rows of six small
  round-topped empty niches edged in brass, a closed cupboard underneath. Palette: #5a3a24 #7a5436 #8a5e3a #d9a83e."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a wide dark wooden (#5a3a24)
  wall case 2.5 m wide and 1.76 m high with a gently arched top, two rows of six small round-topped empty niches
  (#7a5436), brass (#d9a83e) edges under each row, three closed cupboard doors (#8a5e3a) below. Original design. Single
  mesh, game-ready, under 1200 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `lh_shelf` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "lighthouse: budgets at its 4 views" and the
  `collect` test "the bottle shelf …" pass: every bottle stands in its niche, not in the wood; it looks right in its
  room (`?debug=1&realm=lighthouse`) in both cameras; side-by-side screenshot with the code version in the PR.

---

## Puddle's Grotto (`grotto_kit`)

One set, six slots: a small wet cave of smooth blue-grey rock, dark until Pip lights it, so paint everything a tone
lighter than daylight asks. The set in the code version is 2,626 triangles; keep it under 4,000. Concept for all six: "a
tiny friendly grotto under a village well, smooth blue-grey rock, a still pool with lily pads, curtains of sleeping pale
glowing buds, cushion-shaped stepping stones side by side in the water, lantern light, storybook style".

### ART BRIEF: The curtain of glowbuds (`int_bud_curtain`)

- **What and where:** the sleeping buds that hang in the doorway between the landing and the pond, until the lit Lantern
  comes near; code version in S-077 (its two halves are one model here).
- **Silhouette:** eight strings of closed pale buds hanging from the arch; reads as "a bead curtain, asleep" by lantern
  light. Shapes: thin vines, small upright eggs.
- **Size:** 2.37 m tall × 1.82 m wide × 0.31 m deep (the code version). **In its frame**: x −0.89 to 0.93, y 0.2 to
  2.57, z −0.15 to 0.15 m; manifest `height: 1` (metres as they are).
- **Palette:** buds `#f6f3d8`, vine and caps `#5d8a4a`, vine in shade `#476a3a` (outline `#3a2a20` is drawn by the
  engine; never paint it on).
- **Materials:** toon base; nothing transparent; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB
  loses today:** the buds do not shine as they wake (0.42 in the code version; the code still darkens and brightens the
  whole): paint them almost white.
- **Poly budget:** 900 tris (the code version: 880).
- **Pose / animation:** hanging, shut, across the whole doorway. The code draws the model **twice** and gathers one copy
  at each jamb as it opens, squeezed to a quarter of its width: keep it the same seen from both sides, and even from
  left to right.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-grotto.js:budCurtain` (64 primitives, 880 tris).
- **Image prompt:** preamble + `sheet` + "A curtain of eight thin green vines hanging in a doorway, each strung with
  small closed pale cream flower buds like beads. Palette: #f6f3d8 #5d8a4a #476a3a #ffe7a0."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a bead curtain of eight thin
  green (#5d8a4a) vines 1.8 m wide and 2.4 m long, each strung with three or four small closed cream (#f6f3d8) flower
  buds, evenly spread, the same from both sides. Original design. Single mesh, game-ready, under 900 triangles, feet at
  the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_bud_curtain` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "puddles_grotto: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; it looks right in its room (`?debug=1&realm=puddles_grotto`) in both
  cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: A shy stone (`int_shy_stone`)

- **What and where:** the six stepping stones that come up out of the Lily Pond once its two lanterns are lit; code
  version in S-077.
- **Silhouette:** a wide stone cushion with a sleepy face; reads as "a stone you may step on, if you are gentle".
  Shapes: a square pillow with round corners, two closed eyes and a smile.
- **Size:** 0.65 m tall × 2.24 m wide × 2.24 m deep (the code version); the stone 1.94 m square; the moss at its corners
  reaches over the tile's edge, where it closes the gap to the next. **In its frame**: x −1.13 to 1.11, y −0.62 to 0.03,
  z −1.11 to 1.13 m; manifest `height: 1` (metres as they are).
- **Palette:** stone `#7f92a4`, stone in the light `#97a7b7`, stone under water `#55677a`, the face `#33404e`, cheeks
  `#d99a9a`, moss `#6f8f3a` (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base, matte; the face painted into the texture; one texture atlas ≤ 1024², no PBR maps, no normal
  map.
- **Poly budget:** 600 tris (the code version: 398).
- **Pose / animation:** risen: its flat top at y 0, where Pip walks, the rest under the water; it comes up 0.95 m in 0.6
  s with a little swing. The face is upright for whoever comes from the north, that is from −Z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-grotto.js:shyStone` (10 primitives, 398 tris).
- **Image prompt:** preamble + `sheet` + "A big square cushion-shaped blue-grey stepping stone with rounded corners seen
  from above at an angle, a faint sleepy face with closed eyes and a small smile carved in its top, moss at the corners.
  Palette: #7f92a4 #97a7b7 #55677a #6f8f3a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a big square cushion-shaped
  blue-grey (#7f92a4) stepping stone 1.94 m wide with rounded corners, 0.6 m deep, flat top, a faint sleepy face with
  closed eyes and a small smile in dark lines (#33404e) on the top, soft rosy cheeks, moss (#6f8f3a) at each corner.
  Original design. Single mesh, game-ready, under 600 triangles, feet at the origin, facing forward, no base plate, no
  text."
- **Acceptance:** drops in through `int_shy_stone` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "puddles_grotto: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; it looks right in its room (`?debug=1&realm=puddles_grotto`) in both
  cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Puddle's lost lily pad (`int_lily_pad`)

- **What and where:** the leaf at the far side of the pond that Pip picks up and gives back; code version in S-077. Make
  it match the `pad` of `npc_puddle`.
- **Silhouette:** a small round leaf with a notch and a pink flower; found by its glint. Shapes: a disc, a bloom of six
  petals.
- **Size:** 0.07 m tall × 0.4 m wide × 0.39 m deep (the code version). **In its frame**: x −0.2 to 0.2, y 0.02 to 0.09,
  z −0.2 to 0.19 m; manifest `height: 1` (metres as they are).
- **Palette:** pad `#3f8f5a`, its rim `#6aae3a`, veins `#9dc380`, flower `#f7b6c8`, its heart `#f2c94c` (outline
  `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; nothing transparent; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB
  loses today:** the flower does not glow (0.12): paint it light.
- **Poly budget:** 400 tris (the code version: 256).
- **Pose / animation:** lying on the floor, the notch toward +Z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-grotto.js:lilyPad` (13 primitives, 256 tris).
- **Image prompt:** preamble + `sheet` + "One small round green lily pad with a notch and fine light veins, a pink water
  lily on its edge. Palette: #3f8f5a #6aae3a #f7b6c8 #f2c94c."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a round green (#3f8f5a) lily pad
  0.4 m across and 2 cm thick with one notch, a lighter (#6aae3a) rim and fine veins, a small pink (#f7b6c8) water lily
  with a yellow heart near its edge. Original design. Single mesh, game-ready, under 400 triangles, feet at the origin,
  facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_lily_pad` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "puddles_grotto: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; it looks right in its room (`?debug=1&realm=puddles_grotto`) in both
  cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Puddle's mushroom stool (`int_mushroom_stool`)

- **What and where:** what he sits on, at the edge of his pool; its glowcap is his lamp (the light round it is the
  game's); code version in S-077.
- **Silhouette:** a flat-topped mushroom with a small lit one beside it; reads as "a seat for somebody tiny". Shapes: a
  stem, a flat cap, three little mushrooms at the foot.
- **Size:** 0.4 m tall × 0.56 m wide × 0.44 m deep (the code version). **In its frame**: x −0.31 to 0.25, y 0 to 0.4, z
  −0.19 to 0.25 m; manifest `height: 1` (metres as they are).
- **Palette:** cap `#c9785a`, stem and dots `#f4e8cf`, the lamp `#ffb84a`, its stem `#e6f0e0` (outline `#3a2a20` is
  drawn by the engine; never paint it on).
- **Materials:** toon base; nothing transparent; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB
  loses today:** the little lamp does not glow (0.6): paint its cap bright `#ffd98a` with a white middle.
- **Poly budget:** 800 tris (the code version: 416).
- **Pose / animation:** still, the lamp at his left (−X). **The top is flat, 0.4 m up**, 0.18 m across at least: Puddle
  sits there.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-grotto.js:mushroomStool` (13 primitives, 416 tris).
- **Image prompt:** preamble + `sheet` + "A small flat-topped terracotta mushroom like a stool with cream dots, a tiny
  glowing yellow mushroom beside it and two baby mushrooms at its foot. Palette: #c9785a #f4e8cf #ffb84a #e6f0e0."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small flat-topped terracotta
  (#c9785a) mushroom stool 0.4 m high with a cream (#f4e8cf) stem and cream dots, one tiny glowing yellow (#ffb84a)
  mushroom lamp beside it and two baby mushrooms at its foot. Original design. Single mesh, game-ready, under 800
  triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_mushroom_stool` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "puddles_grotto: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; it looks right in its room (`?debug=1&realm=puddles_grotto`) in both
  cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Puddle's treasure box (`int_treasure_box`)

- **What and where:** the open box behind his pool (`Look · Puddle's treasure box`: "one shiny pebble, a beetle wing,
  and a very small spoon"); code version in S-077.
- **Silhouette:** a small open wooden box with something that shines in it; reads as "somebody's treasures". Shapes: a
  box, a lid leaning back, three small things.
- **Size:** 0.46 m tall × 0.49 m wide × 0.43 m deep (the code version). **In its frame**: x −0.24 to 0.24, y 0 to 0.46,
  z −0.26 to 0.17 m; manifest `height: 1` (metres as they are).
- **Palette:** wood `#7a5232`, dark wood `#5e3e26`, brass `#c9a24a`, the pebble `#bff6ff`, the wing `#4f9c8a`, the cloth
  `#6a4a7a` (outline `#3a2a20` is drawn by the engine; never paint it on). The spoon `#d8dde2`.
- **Materials:** toon base; nothing transparent; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB
  loses today:** the pebble does not glow (0.45): paint it almost white.
- **Poly budget:** 500 tris (the code version: 168).
- **Pose / animation:** still, open, its front to +Z, the lid behind.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-grotto.js:treasureBox` (12 primitives, 168 tris).
- **Image prompt:** preamble + `sheet` + "A small open wooden box with a brass clasp, inside on a purple cloth one shiny
  pale blue pebble, a green beetle wing and a very small silver spoon. Palette: #7a5232 #c9a24a #bff6ff #4f9c8a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small open wooden (#7a5232)
  box 0.46 m wide with a brass (#c9a24a) clasp and its lid leaning back, inside on purple (#6a4a7a) cloth one shiny pale
  blue (#bff6ff) pebble, a green (#4f9c8a) beetle wing and a very small silver spoon. Original design. Single mesh,
  game-ready, under 500 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_treasure_box` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "puddles_grotto: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; it looks right in its room (`?debug=1&realm=puddles_grotto`) in both
  cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: The bucket on its rope (`int_bucket_rope`)

- **What and where:** the way back up (`Climb · Bucket rope`), and the foot of the well's shaft over it, with the
  daylight that falls through; code version in S-077.
- **Silhouette:** a wooden bucket on a rope under a round shaft of light; reads as "the way out" from the pond. Shapes:
  a bucket, a long rope, a short wide pipe of stone high up.
- **Size:** 5 m tall × 1.4 m wide × 1.44 m deep (the code version). **In its frame**: x −0.7 to 0.7, y −0.02 to 4.98, z
  −0.72 to 0.72 m; manifest `height: 1` (metres as they are).
- **Palette:** bucket `#9a6438`, hoops `#5a3a24`, rope `#d8c49a`, knot `#c2a878`, stone `#7f92a4`, daylight `#fff4d6`
  (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; nothing transparent; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB
  loses today:** the shaft's inside does not glow (0.8 at the top): paint it from `#55677a` at its lower rim to
  `#fff4d6`.
- **Poly budget:** 900 tris (the code version: 508).
- **Pose / animation:** still; the rope hangs in the middle. The shaft's ring is seen from inside: model its inner face,
  open below, a bright disc closing it at y 4.96.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-grotto.js:bucketRope` (11 primitives, 508 tris).
- **Image prompt:** preamble + `sheet` + "A wooden well bucket hanging on a long rope that comes down out of a round
  stone shaft with daylight in it, a few round stones on the floor below. Palette: #9a6438 #d8c49a #7f92a4 #fff4d6."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a wooden (#9a6438) well bucket
  with dark (#5a3a24) hoops hanging half a metre over the floor on a 4 m rope (#d8c49a) that comes down out of a short
  round shaft of blue-grey (#7f92a4) stone, bright (#fff4d6) inside, a few round stones on the floor. Original design.
  Single mesh, game-ready, under 900 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_bucket_rope` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs IN.glb --info` prints it); the `realm` test "puddles_grotto: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; it looks right in its room (`?debug=1&realm=puddles_grotto`) in both
  cameras; side-by-side screenshot with the code version in the PR.

---

<a id="image-briefs"></a>

## Pictures to do again, larger

Both are painted and in the game (GPT Sol, 2026-12-23; prompts and commands in the [prompt
log](../../art/prompts.md#horizon_isle_e)). They are on the list because the raw paintings are twice as large as the
cards: 2171 × 724 against 1024 × 307. **By the numbers, neither needs it for sharpness.** The cards stand 760 m out, 165
and 210 m wide, so at 1080p in first person they are about 175 and 220 pixels across on the screen, and twice that at
4K: a 1024-pixel card has more than two of its own for each. Do them again only for a better painting (a clearer kettle,
a bell tower that reads), and then keep the outline, or the lit windows (`js/sky-home.js` `SKY_HOME`) miss their towers.
A picture over 1024 px a side breaks the asset rule (`tests/assets.test.js`), so the larger version is a source to scale
down from, not a file to ship.

### ART BRIEF: Kettle Isle on the horizon (`horizon_isle_e`, image)

- **What and where:** the painted card of Kettle Isle on home's horizon, bearing 67.5°, 165 m wide, a pale shape in the
  mist until Act Two ends; wired in S-064 (`js/sky-home.js`).
- **Silhouette:** a round volcanic cone with a small vent on its shoulder and one thin curl of steam, a tiny forge town
  at its foot; reads as "the teakettle" at 12° of the view. No handle, no knob, no lid.
- **Size:** 1024 × 307 webp with alpha (21 KB today); paint it at the largest wide size the tool gives and scale it to
  the card, the isle standing on row 303 of 307.
- **Palette:** rock `#3b3540`, warm windows `#e66f4f`, steam and light `#f4d1a6`, terraces `#8fc7a0`, all hazed toward
  pale blue-lilac.
- **Materials:** a flat cut-out: alpha outside the isle, soft edges, no outline, no painted water or sky.
- **Poly budget:** 0 (one quad of the sky's single draw).
- **Pose / animation:** still; the game fades it with the mist and adds the lit windows at (0.36, 0.89) and (0.68, 0.31)
  of the card, which must stay the forge and the vent.
- **Named nodes:** none (a picture).
- **Code fallback:** none drawn, the shipped rule for painted isles (`js/realms/fallbacks.js` `F-none`).
- **Image prompt:** preamble + `horizon` + "A distant small volcanic island shaped a little like a teakettle, a gentle
  steam curl from a side vent, terraced green flanks, a tiny warm-lit forge village at its foot, seen across the sea
  from far away. Palette: #3b3540 #e66f4f #f4d1a6 #8fc7a0."
- **3D prompt:** none: it is a picture.
- **Acceptance:** drops in through `horizon_isle_e`; the `wenna` tests of the horizon's windows pass; from the beach and
  from the Peaks at noon and at 22:00 it sits on the sea's line beside the shipped four and is no crisper than they are.

### ART BRIEF: Saltglass Flats on the horizon (`horizon_isle_f`, image)

- **What and where:** the painted card of the Saltglass Flats on home's horizon, bearing 202.5°, 210 m wide, a pale
  shape in the mist until Act Two ends; wired in S-064 (`js/sky-home.js`).
- **Silhouette:** a long low line of dunes with one old bell tower half buried a little right of its middle; reads as
  "sand, and something in it" at 16° of the view.
- **Size:** 1024 × 307 webp with alpha (19 KB today); paint it at the largest wide size the tool gives and scale it to
  the card, the isle standing on row 303 of 307.
- **Palette:** dunes `#efe3c8`, dunes in shade `#c9a46b`, glass `#8ec9d8`, tiles `#b55d4c`, all hazed toward pale
  blue-lilac.
- **Materials:** a flat cut-out: alpha outside the isle, soft edges, no outline, no painted water or sky.
- **Poly budget:** 0 (one quad of the sky's single draw).
- **Pose / animation:** still; the game fades it with the mist and adds the lit window at (0.63, 0.57) of the card,
  which must stay the tower's.
- **Named nodes:** none (a picture).
- **Code fallback:** none drawn, the shipped rule for painted isles (`js/realms/fallbacks.js` `F-none`).
- **Image prompt:** preamble + `horizon` + "A distant flat island of pale salt dunes with glinting glassy ridges and an
  old half-buried stone bell tower poking out of the sand, seen across the sea from far away. Palette: #efe3c8 #c9a46b
  #8ec9d8 #b55d4c."
- **3D prompt:** none: it is a picture.
- **Acceptance:** drops in through `horizon_isle_f`; the `wenna` tests of the horizon's windows pass; from the south
  beach at noon and at 22:00 it sits on the sea's line beside the shipped four and is no crisper than they are.

---

## Images already generated in M09-M10

These are done, not briefs. Each links to its row in the [prompt log](../../art/prompts.md).

| Key | Step | What | Prompt log |
|---|---|---|---|
| `horizon_isle_e` | S-064 | Kettle Isle on the horizon | [row](../../art/prompts.md#horizon_isle_e) |
| `horizon_isle_f` | S-064 | the Saltglass Flats on the horizon | [row](../../art/prompts.md#horizon_isle_f) |
| `horizon_window` | S-064 | the glow of a lit window over the sea | [row](../../art/prompts.md#horizon_window) |
| `ui_frame_wenna_corner` | S-065 | the corner of Wenna's gold frame | [row](../../art/prompts.md#ui_frame_wenna_corner) |
| `ui_wenna_glow` | S-065 | the light round the screen while she speaks | [row](../../art/prompts.md#ui_wenna_glow) |
| `boat_far` | S-066 | the *Dandelion* far out, coming home | [row](../../art/prompts.md#boat_far) |
| `fx_streak` | S-066 | a light flying to the sky isle | [row](../../art/prompts.md#fx_streak) |
| `portrait_nell` | S-068a | Nell's face in the dialogue box | [row](../../art/prompts.md#portrait_nell) |
| `icons_collect` | S-074 | the pictures of the Completion rows | [row](../../art/prompts.md#icons_collect) |
| `ui_letter_paper` | S-075a | the old paper of a bottle's letter | [row](../../art/prompts.md#ui_letter_paper) |
| `ui_logpage` | S-075a | the ruled page of the Lamplighters' Book | [row](../../art/prompts.md#ui_logpage) |
| `sketch_home_1` - `sketch_home_4` | S-076 | Hoot's sketches of the isle (the fourth waits for S-248) | [row](../../art/prompts.md#sketch_home_1) |
| `prop_home_hoots_board` | S-076 | the cork of Hoot's Board | [row](../../art/prompts.md#prop_home_hoots_board) |
| `portrait_puddle` | S-077 | Puddle's face in the dialogue box | [row](../../art/prompts.md#portrait_puddle) |

**Never painted:** the turnaround sheets `docs/art/ref/nell.webp` and `docs/art/ref/dandelion.webp` that S-068a and
S-068b ask for (docs only), and an icon for the lily pad (the item-get box shows an empty picture for it).
