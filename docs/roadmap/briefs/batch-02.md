# Owner GLB briefs · batch 02 (M07-M08: the dungeon kit, Pip's Nook, Under the Roots)

This batch holds one brief for every model that M07 and M08 (S-051 to S-062) build in code and that waits for a painted
GLB: 61 of them. Four are characters and things of their own (Sir Rollo, the Dimling, the Glowbud Lantern, the root
door), nine are the furniture of Pip's Nook, thirteen are pieces that Under the Roots brought, 28 are the kit every
dungeon is built from, seven are the cottages' furniture. Each is a copy of the [ART BRIEF
template](../bible/art-audio.md#brief-template). Its look comes from the bible section or the step the piece was built
from ([dungeons.md#kit](../bible/dungeons.md#kit), [#d1](../bible/dungeons.md#d1),
[atlas-home.md#pips-nook](../bible/atlas-home.md#pips-nook),
[creatures.md#boss-rollo](../bible/creatures.md#boss-rollo)); where the two differ, the brief follows what was built and
approved. Sizes, boxes, triangles and primitive counts were measured with a script over the built geometry, without the
ink hull.

**If you only make a few**, these are seen most and gain most: `boss_rollo`, `dimling`, `root_door`, `nook_bed`,
`nook_shelf`, `int_door_boss`, `int_chest_big`, `int_block`, `int_root_lift`.

**How to use a brief**

1. Generate a turnaround sheet from the **Image prompt**: the preamble of [art-audio
   §1.1](../bible/art-audio.md#preamble), then the `sheet` suffix of [§1.2](../bible/art-audio.md#kinds), then the
   subject quoted here. Then generate the model from the **3D prompt** with the 3D generator of your choice, using the
   sheet as reference. (Sir Rollo has his sheet.)
2. Put the model in its place. **Size** says which of three ways:
   - **`height: <m>`, normalised** (it stands on the floor, in its own middle): `node tools/normalize_glb.mjs IN.glb
     assets/models/<key>.glb --tris <poly budget> [--yaw DEG]`. Use `--info` first to see its size and triangles, and
     `--yaw` if it does not face +Z.
   - **In its frame** (it hangs on a wall or from a ceiling, turns about a hinge, joins up with its neighbour, or is so
     flat that a centimetre of height would change its width): do **not** normalise it, or it lands on the floor in the
     middle of its tile. In any 3D editor scale it to metres, move it into the box given under **Size** (x across, y up
     from the floor, z out of the wall toward the room; the origin stays where it is), apply the transforms and export.
     Its manifest line has `height: 1`, which means metres as they are.
   - **By hand** (it has named parts that the code moves or lights; the normaliser joins every mesh into one): cut it
     into the named parts, give each its origin, scale it as the brief says and export.
3. Uncomment the `<key>` line in the `models` block of `assets/manifest.js`. It holds the key, the path and the
   `height`.
4. Load the game. Check the test named under **Acceptance**, and take a side-by-side screenshot with the code version.

**Rules**

- Pip's GLB (`hero`) is never re-briefed or replaced. Hood trims tint it.
- No brief names another game, studio or artist. Every 3D prompt ends with the template's fixed sentence.
- The keys are the manifest slots in `assets/manifest.js`, the ones the code reads.
- The interior kit draws no ink line round a GLB (its code pieces have one). Do not paint a line to make up for it.
- A kit GLB may have several meshes and materials, but each is one more draw call wherever the piece stands in view: one
  mesh, one material, one atlas.

**What drops in with no code change, and what does not yet**

- **Tried on 2026-12-23** with every one of the 61 slots filled by a GLB: the code models themselves, exported and
  brought in by the way their brief gives. Compared with the code models in Under the Roots, the Nook, the test cottage
  and the test dungeons, every piece stood in its place: the frame ones exactly, the normalised ones within 0.1 m. The
  `species`, `bosses` and `realm` budget tests of those creatures and rooms passed. Six pieces (`int_stairs`,
  `int_stair_warp`, `int_brazier`, `int_crate`, `int_barrel`, `int_key_big`) stand in no realm yet and were not seen.
  The trial found three faults in how the code takes a GLB, now mended (S-063): a loaded Lantern stopped its module, a
  torch had no flame, and a lit wall-lantern was lost in the dark fog.
- Three `dungeons` tests check the code models themselves and will need a look when these land: `root_door` (its leaf),
  `int_door_glowbud` (the painted leaves), `int_heartwood` (the veins).
- Every slot below is read: a GLB in it replaces the code model. But a GLB brings **no light of its own** into the kit
  (`int_*`, `home_*`, `nook_*`): its material has no glow, so what shines in the code version stays dark unless the
  engine draws it over the model. The briefs say under **Materials** what each piece loses.
- **Wait with these two** until a small code step draws their light over a GLB: `int_heartwood` (its veins breathe) and
  `int_stair_warp` (dark pebbles say nothing). The step: an `OVERLAY` entry in `js/props-interior.js` for each.
- **Drawn over a GLB already**: a torch's flame (`int_torch`), the lit lantern's glow (`int_lantern_wall`), the
  switched-on crystal (`int_switch`), the hold plate's square (`int_plate`), the roots of `block:root` (`int_block`),
  the map's and the Chime Stone's signs (`int_chest_small`), the fire (`home_fireplace`). Those briefs say how big the
  model may be, or the engine's part does not cover it.
- `int_wall`, `int_wall_corner`, `int_arch`, `int_pillar`, `int_stairs`, `int_block` wear the dungeon's own texture set
  in the code version (stone, brick, moss, root). A GLB brings one look to every dungeon: fill these only if all are to
  look alike.
- `root_door`: a GLB stays shut. The I.6 scene (S-066) swings the leaf open, so a code step has to look for a node
  `leaf` first.
- `int_door_glowbud` takes the place of the painted door of Under the Roots too, and sinks into the floor instead of
  opening.
- `tools/normalize_glb.mjs` joins every mesh into one, so `boss_rollo`, `dimling` and `tool_lantern` must not go through
  it.

**Not in this batch**

- The rooms' own shells, `home_wall`, `home_ceiling`, `home_window`, `nook_wall`, `nook_ceiling`, `nook_arch`,
  `nook_exit`, `nook_knothole`, `nook_stairwell` and `nook_lid`, and the faces and leaves of the painted walls and the
  bud door (`wall_face`, `bud_leaf`, `bud_petal`, `bud_root`): built to the wall, tile by tile, round textures and
  window paintings, with no slot in the manifest.
- The item-get models of the keys, the map and the Chime Stone (`js/models.js` `dungeonItemBuilt`): no slot; the keys'
  own are `int_key_small` and `int_key_big`.
- The sled run (`prop_tea_tray`, `prop_sled_flag`, `prop_sled_board`, S-158a in M07) is in batch 08 (S-159).
- The gate objects of S-048 (updrafts, hookblooms, tide stones …): each comes with the milestone of its tool.

---

## Characters, the tool and the root door

### ART BRIEF: Sir Rollo (`boss_rollo`)

- **What and where:** the boss of Under the Roots, in his Rolling Hall (r8), where he later naps; code version in S-061a
  (`js/models.js`, posed by `js/boss/rollo.js`). The approved painted sheet is `docs/art/ref/boss_rollo.webp`: use it as
  the reference image.
- **Silhouette:** a long round loaf of seven overlapping armour plates with a sleepy face looking out from under the
  first, two short feelers and one big plume curling over; reads as "an armoured pill-bug, asleep on his feet" from 20
  m. Shapes: a long dome cut into seven bands, a small round head, a row of stub feet; and, by itself, a ball.
- **Size:** 2.4 m long × 2.0 m wide, his back 1.3 m high; the plume stands 0.8 m over it, so the whole model is 2.1 m
  tall. The ball is 1.6 m across. Manifest `height: 1.3`, which is his **back**, not the plume's tip: the top of his
  back is at y = 1 in the GLB, the plume above it. **By hand** (its named parts do not survive the normaliser): export
  it at 1 unit = that height, the origin at its feet.
- **Palette:** plates `#5d7391`, plate edges `#f1e4c3`, face and front feet `#e2d3ba`, underside and feet `#c9b9a0`,
  eyes `#2a2440`, plume `#c2563f` (outline `#3a2a20` is drawn by the engine; never paint it on). The torches of his hall
  wash slate to grey, so paint the plates a touch bluer than the hex (the code uses `#4f76b0`).
- **Materials:** toon base, matte plates, the cream edges a little lighter than their light; nothing emissive or
  transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 10,000 tris (the code version: 4,000).
- **Pose / animation:** flat on his feet, facing +Z, eyes open. The code walks him (a bob of the whole body), curls him
  up in 0.4 s (`bands`, `head`, feelers and plume shrink away, `ball` takes their place), rolls the ball and leans him
  back 20° for the sit. The rippling feet, the shut eyes and the dizzy spirals are nodes of the code rig only: a GLB
  does without them.
- **Named nodes:** `bands` (plates and body), `head`, `feelerL`, `feelerR`, `plume`, `ball` (the closed ball, a shape of
  its own standing on the origin). Each node's own origin is where it hangs: `head` at the neck, a feeler at its root,
  `ball` at its middle, 0.8 m up.
- **Code fallback:** `js/models.js:rolloRig` (14 nodes, 4,000 tris).
- **Image prompt:** preamble + `sheet` + "A big gentle slate-blue pill-bug with seven cream-edged armour bands, a sleepy
  beige face under the first band, tiny feelers, stubby beige feet and a big curled red plume like a knight's; beside it
  the same creature rolled into a perfect ball. Palette: #5d7391 #f1e4c3 #c9b9a0 #c2563f."
- **3D prompt:** "Stylised low-poly toy figure, soft rounded forms, hand-painted texture: a cute chunky giant pill-bug
  knight, an original character, 2.4 m long and 1.3 m high at the back, seven rounded slate-blue (#5d7391) armour bands
  with cream (#f1e4c3) edges, a small sleepy beige (#e2d3ba) face with dark (#2a2440) eyes looking out from under the
  first band, two short feelers, stubby beige (#c9b9a0) feet, one big curled red (#c2563f) plume, neutral standing pose;
  and as a separate piece the same armour rolled into a closed ball 1.6 m across. Original design. Single mesh,
  game-ready, under 10000 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `boss_rollo` at `height` 1.3; it keeps the nodes named above; the `bosses` tests "Sir
  Rollo: his busiest frames stay within 120 draw calls and 150 k triangles in both cameras" and "Sir Rollo: a GLB with
  the six nodes of his brief curls up, uncurls and sits as the rig does" pass; side-by-side screenshot with the code
  version in the PR.

### ART BRIEF: Dimling (`dimling`)

- **What and where:** the shy light of dark places: Under the Roots' dark rooms, later home's own dark corners and the
  sea caves; code version in S-058 (`js/models.js`, moved by `js/ai/ghost.js`).
- **Silhouette:** a soft upside-down teardrop with a round pale face and a little candle wick on top, its tail trailing
  down and back; reads as "a sleepy night-light looking for its flame" from 10 m. Shapes: a squashed sphere, a cone, a
  short curved wick.
- **Size:** 0.6 m tall × 0.5 m wide × 0.5 m deep, the tip of its tail at the origin; manifest `height: 0.6`. **By hand**
  (its named parts do not survive the normaliser): export it at 1 unit = that height, the origin at its feet.
- **Palette:** body `#b9b3d6`, face `#ece8ff`, eyes `#2a2440`, wick `#8a86b0`, the wick lit (the code's) `#ffd98a`
  (outline `#3a2a20` is drawn by the engine; never paint it on). Lamplight is warm and washes lilac to beige: paint the
  body bluer than the hex (`#aaa2e0`, the tail `#8478c4`).
- **Materials:** toon base; the body's material alpha-blended at 0.85; the wick's material is its own, opaque (it alone
  turns gold when the Dimling poofs); one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 2,000 tris (the code version: 489).
- **Pose / animation:** upright, facing +Z. It survives a bob of 0.15 m at 0.6 Hz, the swell of the wind-up and the fade
  in and out (the code sets every material's opacity).
- **Named nodes:** `wick`, a mesh with a material nothing else wears. A node `tail` is welcome but the code does not
  sway it in a GLB (it sways the code rig's).
- **Code fallback:** `js/models.js:enemyDef('dimling')` (3 nodes, 489 tris).
- **Image prompt:** preamble + `sheet` + "A shy lilac-grey wisp shaped like a soft upside-down teardrop, round pale face
  with two dot eyes, a little unlit candle wick on its head, floating. Palette: #b9b3d6 #ece8ff #8a86b0 #2a2440."
- **3D prompt:** "Stylised low-poly toy figure, soft rounded forms, hand-painted texture: a cute chunky toy-like little
  wisp creature, an original character, 0.6 m tall, shaped like a soft upside-down teardrop, lilac-grey body (#b9b3d6),
  round pale face (#ece8ff) with two dot eyes (#2a2440), a tiny unlit candle wick (#8a86b0) on its head. Original
  design. Single mesh, game-ready, under 2000 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `dimling` at `height` 0.6; it keeps the nodes named above; the four `species` tests
  that begin "dimling:" pass (see-through outside the light, solid within it, the wick gold as it poofs); side-by-side
  screenshot with the code version in the PR.

### ART BRIEF: Glowbud Lantern (`tool_lantern`)

- **What and where:** the first tool, in Pip's left hand in both cameras and on his belt when it is down; code version
  in S-057 (`js/models.js`, `js/tools/lantern.js`).
- **Silhouette:** a round glass flower bud in a two-leaf cap on a short twig; its glowing bud is what shows at the lower
  left of the first-person view. Shapes: a fat teardrop, two leaves, a stick.
- **Size:** 0.25 m tall × 0.17 m wide × 0.15 m deep, the twig's foot at the origin; manifest `height: 0.25`. **By hand**
  (its named parts do not survive the normaliser): export it at 1 unit = that height, the origin at its feet.
- **Palette:** glass `#ffd98a`, leaf cap `#7aa63a`, twig `#8a5a3c`, veins on the glass `#f2b45a` (outline `#3a2a20` is
  drawn by the engine; never paint it on).
- **Materials:** toon base; the glass is the only part that glows (`bulb`: the code drives its light, 1.4 held up, 0.2
  lowered); one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 1,200 tris (the code version: 260).
- **Pose / animation:** upright, held at the middle of the twig; the engine swings, bobs and lifts it.
- **Named nodes:** `bulb` (the glass), a mesh with a material of its own, or the lantern never lights.
- **Code fallback:** `js/models.js:lanternBuilt` (5 primitives, 260 tris).
- **Image prompt:** preamble + `sheet` + "A small round glass lamp shaped like a closed flower bud glowing soft gold, a
  two-leaf green cap, a short twig handle, thin gold veins on the glass. Palette: #ffd98a #7aa63a #8a5a3c #f2b45a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small round glass bud lamp
  0.25 m tall glowing gold (#ffd98a) with a two-leaf green cap (#7aa63a) and a short twig handle (#8a5a3c), thin gold
  (#f2b45a) veins on the glass. Original design. Single mesh, game-ready, under 1200 triangles, feet at the origin,
  facing forward, no base plate, no text."
- **Acceptance:** drops in through `tool_lantern` at `height` 0.25; it keeps the nodes named above; the `tools` tests
  "Lantern in first person: the bud lies in the lower left quarter of the screen …" and "Lantern in third person: on his
  belt or held out …" pass. "Lantern: the tool key raises and lowers it …" allows two draw calls more, the code model's
  count: a GLB with its bulb as a mesh of its own takes six in first person, four in third, so raise that limit as it
  lands; side-by-side screenshot with the code version in the PR.

### ART BRIEF: The root door (`root_door`)

- **What and where:** the little door to Pip's Nook on the Great Tree's north side, there once Wenna is awake; code
  version in S-056a (`js/props.js`, placed by `js/world-mod.js` `buildRootDoor`).
- **Silhouette:** a round-topped leaf-green door in a hump of root under a thick root arch, two little root steps before
  it; reads as "somebody small lives in this tree" from 20 m. Shapes: a rounded slab, a fat bent tube, two flat boxes.
- **Size:** 2.6 m tall × 2.5 m wide × 2.0 m deep (the door 1.1 × 1.6 m, its sill 0.16 m up). **In its frame**: x −1.22
  to 1.27, y −0.11 to 2.5, z −1.35 to 0.65 m; manifest `height: 1` (metres as they are).
- **Palette:** door `#7aa63a`, two-leaf sprout knocker `#8fd14f`, its stem `#c9a14a`, root `#6e4526`, root in shade
  `#553420`, window `#ffe7a0` (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; the window lit by paint alone (a GLB gets no glow here). The door stands in the Tree's own
  shade: paint the green light; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 1,500 tris (the code version: 489).
- **Pose / animation:** shut, facing +Z, the sill's front edge at z = 0. The code version swings its leaf inward over
  0.8 s for the I.6 scene; a GLB stays shut until a code step looks for a node `leaf`.
- **Named nodes:** none read today; keep the leaf a separate node `leaf`, its origin at the foot of its hinge (x −0.55,
  y 0.16, z −0.05), for that step.
- **Code fallback:** `js/props.js:rootDoorBuilt` (a frame and a leaf, 24 primitives, 489 tris).
- **Image prompt:** preamble + `sheet` + "A small round-topped leaf-green wooden door set into the huge root of a
  friendly giant tree, a brass knocker shaped like a two-leaf sprout, a round glowing window, tiny root steps. Palette:
  #7aa63a #8fd14f #6e4526 #ffe7a0."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small round-topped leaf-green
  (#7aa63a) wooden door 1.1 m wide and 1.6 m tall grown into a hump of thick brown (#6e4526) tree root, a root arch 2.6
  m tall over it, a round warm window (#ffe7a0), a brass (#c9a14a) knocker with two bright leaves (#8fd14f), two low
  root steps in front. Original design. Single mesh, game-ready, under 1500 triangles, feet at the origin, facing
  forward, no base plate, no text."
- **Acceptance:** drops in through `root_door` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `dungeons` tests "the root door leads home and back" and "the
  door is invisible before Wenna wakes …" pass; its collider is the engine's, not the model's; side-by-side screenshot
  with the code version in the PR.

---

## Pip's Nook (`nook_kit`)

### ART BRIEF: Pip's bed (`nook_bed`)

- **What and where:** Pip's own bed in the corner of his room (`Look · Bed`: "Not sleepy. Too much to do."); code
  version in S-056a.
- **Silhouette:** a short chunky wooden bed, headboard higher than the foot, under a fat patchwork quilt with a two-leaf
  sprout on the headboard. Shapes: rounded boxes, a flat checkerboard, two leaves.
- **Size:** 1.12 m tall × 1.2 m wide × 2.22 m deep (the code version); manifest `height: 1.12` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** wood `#a8723e`, rails `#c08850`, quilt `#7aa63a`, patches `#8fd14f`, mattress and turned-down edge
  `#f3e3c3` (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 1,200 tris (the code version: 436).
- **Pose / animation:** static; the pillow end toward −Z, the foot toward +Z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:nookBed` (25 primitives, 436 tris).
- **Image prompt:** preamble + `sheet` + "A small wooden child's bed with a leaf-green patchwork quilt, a plump pillow
  and a two-leaf sprout carved on the headboard. Palette: #a8723e #7aa63a #8fd14f #f3e3c3."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a short chunky wooden (#a8723e)
  child's bed 1.2 m wide and 2.2 m long, a headboard 1 m tall with a two-leaf green sprout on it, a fat leaf-green
  (#7aa63a) patchwork quilt with bright green (#8fd14f) and cream (#f3e3c3) patches, a plump pillow. Original design.
  Single mesh, game-ready, under 1200 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `nook_bed` at `height` 1.12; `tools/normalize_glb.mjs` passes; the `realm` test
  "nook: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; side-by-side screenshot with the code
  version in the PR.

### ART BRIEF: Plushie cabinet (`nook_cabinet`)

- **What and where:** the tall cabinet on the north wall between the windows, empty until the plushies move in (S-305);
  code version in S-056a.
- **Silhouette:** a tall open cupboard of four shelves by four slots with a sprout on its cornice; reads as "a shelf
  waiting for something" from the door. Shapes: a shallow box, a grid of planks.
- **Size:** 2.36 m tall × 2 m wide × 0.42 m deep (the code version). **In its frame**: x −1 to 1, y 0 to 2.36, z 0 to
  0.42 m; manifest `height: 1` (metres as they are).
- **Palette:** sides `#a8723e`, shelves `#c08850`, back and plinth `#7a4e2a`, sprout `#8fd14f` (outline `#3a2a20` is
  drawn by the engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 900 tris (the code version: 288).
- **Pose / animation:** static. The sixteen slots stay empty and open to the front: shelves at y 0.09, 0.62, 1.15 and
  1.68, uprights at x −0.46, 0 and 0.46.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:nookCabinet` (16 primitives, 288 tris).
- **Image prompt:** preamble + `sheet` + "A tall open wooden toy cabinet with four shelves of four empty compartments, a
  little two-leaf sprout on top. Palette: #a8723e #c08850 #7a4e2a #8fd14f."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a tall open wooden (#a8723e)
  cabinet 2 m wide, 2.36 m tall and 0.42 m deep, four shelves (#c08850) each split into four empty square compartments,
  a dark (#7a4e2a) back, a small two-leaf green (#8fd14f) sprout on the cornice. Original design. Single mesh,
  game-ready, under 900 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `nook_cabinet` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "nook: budgets at its 4 views" stays within 120
  draw calls and 150 k triangles; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Pip's desk (`nook_desk`)

- **What and where:** the desk under Hoot's frame in the north-east corner; code version in S-056a.
- **Silhouette:** a wide low desk with a drawer pedestal on its right, two sheets of paper, an inkpot with a quill and a
  leaning stack of books. Shapes: a slab, a box, two legs, small boxes.
- **Size:** 0.96 m tall × 2 m wide × 0.9 m deep (the code version); manifest `height: 0.95` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** top `#a8723e`, drawers `#c08850`, legs `#7a4e2a`, knobs `#c9a14a`, paper `#fff8ea`, books `#b8574a`
  (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 900 tris (the code version: 240).
- **Pose / animation:** static; the drawers face +Z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:nookDesk` (16 primitives, 240 tris).
- **Image prompt:** preamble + `sheet` + "A little wooden writing desk with two drawers, two sheets of paper, an inkpot
  with a white quill and three stacked books. Palette: #a8723e #c08850 #b8574a #fff8ea."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a chunky wooden (#a8723e)
  child's desk 2 m wide and 0.72 m high at the top, a two-drawer pedestal (#c08850) with brass (#c9a14a) knobs on the
  right, two dark (#7a4e2a) legs on the left, on it two sheets of paper (#fff8ea), a blue inkpot with a quill, three
  stacked books (#b8574a). Original design. Single mesh, game-ready, under 900 triangles, feet at the origin, facing
  forward, no base plate, no text."
- **Acceptance:** drops in through `nook_desk` at `height` 0.95; `tools/normalize_glb.mjs` passes; the `realm` test
  "nook: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; side-by-side screenshot with the code
  version in the PR.

### ART BRIEF: Bell hook (`nook_hook`)

- **What and where:** the hook on the east wall that waits for the Bell Duel's bell; code version in S-056a.
- **Silhouette:** a brass hook on a round wooden plate. Shapes: a disc, a rod, two thirds of a ring.
- **Size:** 0.26 m tall × 0.26 m wide × 0.25 m deep (the code version). **In its frame**: x −0.13 to 0.13, y 1.59 to
  1.85, z 0 to 0.25 m; manifest `height: 1` (metres as they are).
- **Palette:** hook `#c9a14a`, plate `#a8723e`, brass in shade `#8f7034` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon base, a soft painted brass sheen; nothing emissive or transparent; one texture atlas ≤ 1024², no
  PBR maps, no normal map.
- **Poly budget:** 250 tris (the code version: 120).
- **Pose / animation:** static; the crook opens upward at y 1.68, 0.17 m off the wall: a bell hangs there later.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:nookHook` (3 primitives, 120 tris).
- **Image prompt:** preamble + `sheet` + "A round-ended brass wall hook on a small round wooden plate, side view.
  Palette: #c9a14a #8f7034 #a8723e #7a4e2a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a rounded brass (#c9a14a) wall
  hook with an open crook on a round wooden (#a8723e) plate, 0.26 m tall. Original design. Single mesh, game-ready,
  under 250 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `nook_hook` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "nook: budgets at its 4 views" stays within 120
  draw calls and 150 k triangles; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Towel rail (`nook_rail`)

- **What and where:** the rail on the east wall that waits for Soakley's bath towel; code version in S-056a.
- **Silhouette:** a round wooden bar between two blocks. Shapes: a long cylinder, two rounded boxes.
- **Size:** 0.18 m tall × 1.28 m wide × 0.17 m deep (the code version). **In its frame**: x −0.64 to 0.64, y 1.06 to
  1.24, z 0 to 0.17 m; manifest `height: 1` (metres as they are).
- **Palette:** bar `#c08850`, blocks `#7a4e2a`, end knobs `#a8723e` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 300 tris (the code version: 164).
- **Pose / animation:** static; the bar lies along X at y 1.15, 0.13 m off the wall, and stays bare.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:nookRail` (5 primitives, 164 tris).
- **Image prompt:** preamble + `sheet` + "A simple wooden towel rail with rounded ends on two dark wooden wall blocks,
  empty. Palette: #c08850 #7a4e2a #a8723e #f3e3c3."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a simple empty wooden (#c08850)
  towel rail 1.28 m wide with round knobs (#a8723e) at its ends, held by two dark (#7a4e2a) rounded wall blocks.
  Original design. Single mesh, game-ready, under 300 triangles, feet at the origin, facing forward, no base plate, no
  text."
- **Acceptance:** drops in through `nook_rail` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "nook: budgets at its 4 views" stays within 120
  draw calls and 150 k triangles; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Hat stand (`nook_hatstand`)

- **What and where:** the stand by the lookout corner that waits for Shellby's old hat; code version in S-056a.
- **Silhouette:** a thin pole on a round foot with a ball on top and four pegs turned up. Shapes: a disc, a pole, four
  short rods.
- **Size:** 1.58 m tall × 0.51 m wide × 0.5 m deep (the code version); manifest `height: 1.6` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** pole `#a8723e`, foot `#7a4e2a`, pegs and ball `#c08850` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 500 tris (the code version: 182).
- **Pose / animation:** static; the pegs stay empty.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:nookHatstand` (7 primitives, 182 tris).
- **Image prompt:** preamble + `sheet` + "An empty old wooden hat stand with a round foot, a ball on top and four
  upturned pegs. Palette: #a8723e #7a4e2a #c08850 #f3e3c3."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: an empty wooden (#a8723e) hat
  stand 1.58 m tall on a round dark (#7a4e2a) foot, a ball (#c08850) on top and four short upturned pegs near the top.
  Original design. Single mesh, game-ready, under 500 triangles, feet at the origin, facing forward, no base plate, no
  text."
- **Acceptance:** drops in through `nook_hatstand` at `height` 1.6; `tools/normalize_glb.mjs` passes; the `realm` test
  "nook: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; side-by-side screenshot with the code
  version in the PR.

### ART BRIEF: Empty picture frame (`nook_frame`)

- **What and where:** the frame on the west wall that waits for Shellby's hanky; code version in S-056a.
- **Silhouette:** a chunky wooden frame round bare cream card, a tiny sprout on its top edge. Shapes: four bars, a flat
  panel.
- **Size:** 0.63 m tall × 0.8 m wide × 0.07 m deep (the code version). **In its frame**: x −0.4 to 0.4, y 1.28 to 1.91,
  z 0 to 0.08 m; manifest `height: 1` (metres as they are).
- **Palette:** frame `#a8723e`, card `#e9d8b4`, sprout `#8fd14f`, sprout stem `#7aa63a` (outline `#3a2a20` is drawn by
  the engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 250 tris (the code version: 110).
- **Pose / animation:** static; the card (0.7 × 0.5 m at y 1.58) stays bare.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:nookFrame` (8 primitives, 110 tris).
- **Image prompt:** preamble + `sheet` + "A chunky wooden picture frame holding an empty piece of cream card, a tiny
  two-leaf sprout growing on the top edge. Palette: #a8723e #e9d8b4 #8fd14f #7aa63a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a chunky wooden (#a8723e)
  picture frame 0.8 m wide and 0.6 m tall round an empty cream (#e9d8b4) panel, a tiny two-leaf green (#8fd14f) sprout
  on the top edge. Original design. Single mesh, game-ready, under 250 triangles, feet at the origin, facing forward, no
  base plate, no text."
- **Acceptance:** drops in through `nook_frame` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "nook: budgets at its 4 views" stays within 120
  draw calls and 150 k triangles; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Glowroot sconce (`nook_sconce`)

- **What and where:** the wall lights of the Nook and the Keepsake Hollow, four of them; code version in S-056a.
- **Silhouette:** a root curling out of the wall and up, holding a round glowing bud with three small leaves. Shapes:
  two bent tubes, a teardrop.
- **Size:** 0.84 m tall × 0.29 m wide × 0.42 m deep (the code version). **In its frame**: x −0.16 to 0.13, y 1.13 to
  1.97, z −0.02 to 0.4 m; manifest `height: 1` (metres as they are).
- **Palette:** bud `#ffcf8a`, root `#8a5a34`, thin root `#6e4526`, leaves `#7aa63a` (outline `#3a2a20` is drawn by the
  engine; never paint it on).
- **Materials:** toon base; the bud painted pale gold, brightest in its middle: a kit GLB does not glow by itself (the
  room's light comes from the engine's lamp pool); one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB
  loses today:** the bud's own glow (0.6).
- **Poly budget:** 500 tris (the code version: 224).
- **Pose / animation:** static; the bud's middle at y 1.75, 0.27 m off the wall, where the engine's light sits.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:nookSconce` (6 primitives, 224 tris).
- **Image prompt:** preamble + `sheet` + "A wall lamp made of a gnarled brown root curling out of the wall round a
  softly glowing golden flower bud with three tiny green leaves. Palette: #ffcf8a #8a5a34 #6e4526 #7aa63a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a wall lamp of brown (#8a5a34)
  curling root 0.84 m tall holding one round glowing golden (#ffcf8a) bud 0.26 m across with three tiny green (#7aa63a)
  leaves. Original design. Single mesh, game-ready, under 500 triangles, feet at the origin, facing forward, no base
  plate, no text."
- **Acceptance:** drops in through `nook_sconce` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "nook: budgets at its 4 views" stays within 120
  draw calls and 150 k triangles; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Keepsake shelf (`nook_shelf`)

- **What and where:** one of the eleven shelves of the Keepsake Hollow, one a land: four round niches over a brass
  plaque; what stands in them is drawn by `js/shelves-mod.js`; code version in S-056b.
- **Silhouette:** a mound of root wood against the wall with four round holes, two low and two high, a thick root bent
  over it and a blank brass plate below. Shapes: a half-round slab with four holes, a bent tube, a flat plate.
- **Size:** 1.62 m tall × 2.01 m wide × 0.34 m deep (the code version). **In its frame**: x −1.01 to 1.01, y 0.1 to
  1.72, z 0 to 0.34 m; manifest `height: 1` (metres as they are).
- **Palette:** mound `#8a5a34`, mound toward the top `#a8723e`, root and niche shade `#553420`, niche rims `#c08850`,
  plaque `#c9a14a`, sprout `#8fd14f` (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 1,200 tris (the code version: 521).
- **Pose / animation:** static. **The niches must be where the code puts the keepsakes** (`SHELF`): round, 0.41 m
  across, their middles at x −0.69 and 0.69, y 0.92, and x −0.25 and 0.25, y 1.24, open to the front, 0.3 m deep, a flat
  floor 0.14 m under the middle; the plaque's face 1.24 × 0.17 m at y 0.42, z 0.348, blank (the code writes on it).
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:keepsakeShelf` (13 primitives, 521 tris).
- **Image prompt:** preamble + `sheet` + "A shelf carved into a mound of tree root with four round empty niches, two low
  and two high, a thick root arched over it, a small two-leaf sprout in the middle and a blank brass plate underneath.
  Palette: #8a5a34 #a8723e #c08850 #c9a14a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a wall shelf carved from a
  rounded mound of brown (#8a5a34) root wood 2 m wide and 1.6 m tall, four round empty niches 0.41 m across with light
  rims (#c08850), two low at the sides and two high in the middle, a thick dark root arched over the top, a blank brass
  (#c9a14a) plate 1.24 m wide below them. Original design. Single mesh, game-ready, under 1200 triangles, feet at the
  origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `nook_shelf` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "nook: budgets at its 4 views" stays within 120
  draw calls and 150 k triangles; side-by-side screenshot with the code version in the PR.

---

## Under the Roots' own pieces

### ART BRIEF: The heartwood (`int_heartwood`)

- **What and where:** the glowing knot of root at the bottom of the dungeon (r9), where Wenna first speaks from below;
  on the pillar glyph `I`, solid; S-060.
- **Silhouette:** a squat heart-shaped knot of three twisted roots with a soft spiral where they meet, moss on its two
  shoulders and seven little root tips hanging below them; reads as "a wooden heart" from the door, 12 m away. Shapes:
  two fat curling tubes, a thick stem, a spiral ridge.
- **Size:** 2.25 m tall × 1.77 m wide × 0.84 m deep (the code version); manifest `height: 2.2` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** bark `#5a3d2b`, light bark `#8a5a3c`, veins `#ffcf7a`, moss `#6f8f3a` (outline `#3a2a20` is drawn by the
  engine; never paint it on). The code's vein colour is `#f29a2e`, which shows as `#ffcf7a` once it glows; in a GLB,
  where nothing glows, paint the veins `#ffcf7a` and lighter in their middles.
- **Materials:** toon base, matte bark; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB loses
  today:** the veins breathing (their glow swells and fades over 2.5 s on the kit's `pulse` material). Wire that before
  this one lands: the pulse is what the room is about.
- **Poly budget:** 1,200 tris (the code version: 295).
- **Pose / animation:** static, its face toward +Z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:heartwoodParts` (15 primitives, 295 tris).
- **Image prompt:** preamble + `sheet` + "A glowing knot of tree roots shaped softly like a heart, amber light in its
  veins, tufts of moss, in a cosy underground root chamber. Palette: #5a3d2b #8a5a3c #ffcf7a #6f8f3a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a squat heart-shaped knot of
  three thick twisted brown (#5a3d2b, #8a5a3c) tree roots 2.2 m tall and 1.8 m wide, glowing amber (#ffcf7a) veins
  running up both halves into a soft spiral in the middle, tufts of green (#6f8f3a) moss on the shoulders, small root
  tips hanging below. Original design. Single mesh, game-ready, under 1200 triangles, feet at the origin, facing
  forward, no base plate, no text."
- **Acceptance:** drops in through `int_heartwood` at `height` 2.2; `tools/normalize_glb.mjs` passes; the `realm` test
  "under_roots: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`G.debug.dungeon.warp('r9')` in `?realm=under_roots`) in both cameras; side-by-side screenshot with the code version
  in the PR.

### ART BRIEF: Hanging roots (`int_root_curtain`)

- **What and where:** roots hanging from the ceilings of r1, r2, r6 and r9, two bunches a room, the sleeping bats among
  them in the Drip Hall; code version in `js/props-interior.js` (S-062).
- **Silhouette:** a loose bunch of eight tapering roots, the outer ones longer, pointed at their tips. Shapes: thin bent
  cones.
- **Size:** 2.51 m tall × 1.1 m wide × 0.93 m deep (the code version). **In its frame**: x −0.56 to 0.54, y −2.5 to
  0.01, z −0.48 to 0.45 m; manifest `height: 1` (metres as they are).
- **Palette:** roots `#8a5a3c`, lighter strands `#7a5638`, where they leave the roof `#1e1610` (outline `#3a2a20` is
  drawn by the engine; never paint it on).
- **Materials:** matte bark: toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no
  normal map.
- **Poly budget:** 600 tris (the code version: 384).
- **Pose / animation:** hanging down from the origin, which is on the ceiling; the engine sways the whole bunch about it
  (±0.045 rad at 0.3 Hz). Fade the top 0.4 m to the near-black of the roof, or the cut shows.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:root_curtainParts` (8 primitives, 384 tris).
- **Image prompt:** preamble + `sheet` + "A loose bunch of eight thin tapering brown tree roots hanging straight down,
  the outer ones longer, pointed tips. Palette: #8a5a3c #7a5638 #5a3d2b #1e1610."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a loose bunch of eight thin
  tapering brown (#8a5a3c) tree roots hanging down, 1 to 2.5 m long, the longer ones outside, gently bent, pointed tips,
  darkening to near black (#1e1610) at the top. Original design. Single mesh, game-ready, under 600 triangles, feet at
  the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_root_curtain` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "under_roots: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r2')` in `?realm=under_roots`)
  in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Root ledge (`int_ledge`)

- **What and where:** the roots along the edge of a raised floor that takes a hop (the crystal's dais in r2); code
  version in `js/props-interior.js` (S-059).
- **Silhouette:** three gnarled roots lying one above the other like a step no foot can walk up. Shapes: three fat bent
  tubes.
- **Size:** 0.86 m tall × 2.99 m wide × 0.95 m deep (the code version). **In its frame**: x −1.49 to 1.5, y −0.22 to
  0.64, z −0.03 to 0.92 m; manifest `height: 1` (metres as they are).
- **Palette:** roots `#94735e`, darker roots `#5a3d2b`, light ridges `#a8876e` (outline `#3a2a20` is drawn by the
  engine; never paint it on).
- **Materials:** matte bark: toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no
  normal map.
- **Poly budget:** 400 tris (the code version: 180).
- **Pose / animation:** static; +Z is the lower floor. Its ends run into the next one's: no caps, and nothing that marks
  the middle.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:ledgeParts` (3 primitives, 180 tris).
- **Image prompt:** preamble + `sheet` + "Three thick smooth tree roots lying stacked along a low earth step, seen from
  the front. Palette: #94735e #8a5a3c #5a3d2b #7a5638."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: three thick smooth brown
  (#94735e) tree roots lying stacked along a low step, 2.9 m wide, 0.65 m high and 0.9 m deep, open at both ends so that
  copies join up. Original design. Single mesh, game-ready, under 400 triangles, feet at the origin, facing forward, no
  base plate, no text."
- **Acceptance:** drops in through `int_ledge` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "under_roots: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r2')` in `?realm=under_roots`)
  in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Root bridge plank (`int_bridge_root`)

- **What and where:** one 2 m tile of a hidden bridge, the one in the Glow Pit and the two in the cellars; code version
  in `js/props-dungeon.js` (S-060).
- **Silhouette:** four planks across two roots, a thin gold vein lying on each root. Shapes: flat boxes, two long tubes,
  two thin ones.
- **Size:** 0.28 m tall × 1.96 m wide × 2.02 m deep (the code version). **In its frame**: x −0.98 to 0.98, y −0.08 to
  0.2, z −1.01 to 1.01 m; manifest `height: 1` (metres as they are).
- **Palette:** planks `#8a5a3c`, planks in between `#774f35`, side roots `#5a3d2b`, veins `#ffcf7a` (outline `#3a2a20`
  is drawn by the engine; never paint it on).
- **Materials:** matte bark: toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no
  normal map. **What a GLB loses today:** the veins' glow (0.3).
- **Poly budget:** 500 tris (the code version: 208).
- **Pose / animation:** the engine raises it from 2.2 m below, tipping and growing it into place; +Z is along the
  bridge. Its deck is at y 0.02 and the side roots leave the tile at the same place at both ends (x ±0.82), so that
  tiles in a row join up.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:bridgeRoot` (8 primitives, 208 tris).
- **Image prompt:** preamble + `sheet` + "A short section of a little bridge, four worn wooden planks laid across two
  brown roots, a thin line of golden light along each root. Palette: #8a5a3c #5a3d2b #774f35 #ffcf7a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: one 2 m section of a small
  bridge: four worn wooden (#8a5a3c) planks across two thick brown (#5a3d2b) roots, a thin glowing gold (#ffcf7a) vein
  along the top of each root, square open ends so that sections join. Original design. Single mesh, game-ready, under
  500 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_bridge_root` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "under_roots: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r7')` in `?realm=under_roots`)
  in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Waiting root ends (`int_bridge_stub`)

- **What and where:** the two root ends on each bank where a bridge will grow: they say that something waits here; code
  version in `js/props-dungeon.js` (S-060).
- **Silhouette:** two thick root ends curling up out of the edge of a pit, a small gold bud on each tip. Shapes: two
  hooked tubes, two beads.
- **Size:** 0.6 m tall × 2.13 m wide × 1.19 m deep (the code version). **In its frame**: x −1.05 to 1.08, y −0.2 to 0.4,
  z −0.75 to 0.45 m; manifest `height: 1` (metres as they are).
- **Palette:** roots `#5a3d2b`, buds `#ffb84a`, light bark `#8a5a3c` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** matte bark: toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no
  normal map. **What a GLB loses today:** the buds' glow (0.4).
- **Poly budget:** 350 tris (the code version: 160).
- **Pose / animation:** static; the origin is the edge of the bank, +Z over the pit.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:bridgeStub` (4 primitives, 160 tris).
- **Image prompt:** preamble + `sheet` + "Two brown root ends curling up out of the edge of an earth bank, a small
  golden bud on each tip. Palette: #5a3d2b #8a5a3c #ffb84a #ffcf7a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: two thick brown (#5a3d2b)
  tree-root ends lying 1.7 m apart, each curling up at the front into a hook with a small golden (#ffb84a) bud on its
  tip, 2.1 m wide and 0.6 m high in all. Original design. Single mesh, game-ready, under 350 triangles, feet at the
  origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_bridge_stub` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "under_roots: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r7')` in `?realm=under_roots`)
  in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Pit-plate (`int_pitplate`)

- **What and where:** the three round grates in Sir Rollo's hall: only he, curled up, presses one; code version in
  `js/props-dungeon.js` (S-060).
- **Silhouette:** a round iron grate over a shallow dark pit in a stone ring, flush with the floor. Shapes: a flat ring,
  a dark disc, five bars.
- **Size:** 0.09 m tall × 2.42 m wide × 2.42 m deep (the code version). **In its frame**: x −1.21 to 1.21, y −0.03 to
  0.06, z −1.21 to 1.21 m; manifest `height: 1` (metres as they are).
- **Palette:** ring `#afa597`, bars `#5b5e66`, pit `#1e1610` (outline `#3a2a20` is drawn by the engine; never paint it
  on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 400 tris (the code version: 204).
- **Pose / animation:** static and walked over: nothing may stand over 6 cm. The engine tints the whole piece gold when
  it is pressed and draws the light round it.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:pitplate` (7 primitives, 204 tris).
- **Image prompt:** preamble + `sheet` + "A round iron floor grate over a shallow dark pit, set in a pale stone ring,
  seen from above. Palette: #afa597 #5b5e66 #1e1610 #8a8580."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a round flat iron (#5b5e66)
  floor grate 2.4 m across, five thick rounded bars over a shallow near-black (#1e1610) hollow, set in a low rounded
  pale stone (#afa597) ring, almost flush with the floor. Original design. Single mesh, game-ready, under 400 triangles,
  feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_pitplate` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "under_roots: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r8')` in `?realm=under_roots`)
  in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Root lift (`int_root_lift`)

- **What and where:** the way home behind the heartwood, up to Pip's Nook (`Use · Root Lift`); stands in a doorway, its
  arch drawn by the kit; code version in `js/props-dungeon.js` (S-060).
- **Silhouette:** a round wooden platform held by two long roots in a tall shaft that is light at the top, a rail to
  hold and one hanging bud lamp. Shapes: a disc, two long tubes, a back wall.
- **Size:** 3.22 m tall × 2 m wide × 1.72 m deep (the code version). **In its frame**: x −1 to 1, y 0 to 3.22, z −0.96
  to 0.76 m; manifest `height: 1` (metres as they are).
- **Palette:** platform `#8a5a3c`, roots `#5a3d2b`, bud lamp `#ffb84a`, the shaft, top `#cca561`, the shaft, bottom
  `#1e1610` (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; the light that falls down the shaft is painted on its back wall; one texture atlas ≤ 1024²,
  no PBR maps, no normal map. **What a GLB loses today:** the glow of the shaft and the lamp.
- **Poly budget:** 700 tris (the code version: 286).
- **Pose / animation:** static; its back toward −Z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:rootLift` (8 primitives, 286 tris).
- **Image prompt:** preamble + `sheet` + "A round woven wooden platform hanging on two long roots at the bottom of an
  earth shaft, golden daylight falling from above, a small bud lamp. Palette: #8a5a3c #5a3d2b #ffb84a #cca561."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a round wooden (#8a5a3c) lift
  platform 1.7 m across held by two long brown (#5a3d2b) roots, a simple rail, one small hanging golden (#ffb84a) bud
  lamp, a flat back wall 2 m wide and 3.2 m tall painted from dark earth (#1e1610) at the bottom to warm daylight
  (#cca561) at the top. Original design. Single mesh, game-ready, under 700 triangles, feet at the origin, facing
  forward, no base plate, no text."
- **Acceptance:** drops in through `int_root_lift` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "under_roots: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r9')` in `?realm=under_roots`)
  in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Stair to the Nook (`int_root_stair`)

- **What and where:** the way in seen from inside (r1): the first steps of the stair up to Pip's Nook; in a doorway;
  code version in `js/props-dungeon.js` (S-059's review).
- **Silhouette:** four wooden steps going up into a shaft of daylight, a root for a rail on each side. Shapes: four
  stacked boxes, two bent tubes, a back wall.
- **Size:** 3.23 m tall × 2.08 m wide × 1.09 m deep (the code version). **In its frame**: x −1.04 to 1.04, y −0.03 to
  3.2, z −0.97 to 0.12 m; manifest `height: 1` (metres as they are).
- **Palette:** steps `#936a43`, top step `#cda060`, rails `#5a3d2b`, daylight `#e1b66b`, shade `#1e1610` (outline
  `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; the daylight painted on the back wall and warmer on each higher step; one texture atlas ≤
  1024², no PBR maps, no normal map. **What a GLB loses today:** the glow of the shaft.
- **Poly budget:** 400 tris (the code version: 114).
- **Pose / animation:** static; +Z is the room, and the steps lie behind the origin (−Z).
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:rootStair` (7 primitives, 114 tris).
- **Image prompt:** preamble + `sheet` + "Four worn wooden steps climbing into a narrow earth shaft filled with warm
  daylight, a brown root as a handrail on each side. Palette: #936a43 #cda060 #5a3d2b #e1b66b."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: four chunky wooden (#936a43)
  steps 1.9 m wide climbing 1.1 m into a narrow shaft, a brown (#5a3d2b) root as a rail on each side, a flat back wall
  3.2 m tall painted with warm daylight (#e1b66b) from above and dark earth (#1e1610) below. Original design. Single
  mesh, game-ready, under 400 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_root_stair` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "under_roots: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r1')` in `?realm=under_roots`)
  in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Root hatch lid (`int_sealed_hatch`)

- **What and where:** the lid over a cellar stair, in r3 and r4; in later dungeons a hatch whose far side is not built
  keeps it shut; code version in `js/props-dungeon.js` (S-060b).
- **Silhouette:** three broad planks with one root grown across them. Shapes: three flat boxes, a bent tube.
- **Size:** 0.23 m tall × 2.02 m wide × 1.96 m deep (the code version). **In its frame**: x −1.01 to 1.01, y 0.02 to
  0.25, z 0.02 to 1.98 m; manifest `height: 1` (metres as they are).
- **Palette:** planks `#6f5a44`, middle plank `#68513d`, root `#8a5a3c` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** matte bark: toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no
  normal map.
- **Poly budget:** 240 tris (the code version: 60).
- **Pose / animation:** the origin is the hinge at its back edge, the lid lying toward +Z over the well: the engine tips
  it up 1.45 rad about X as it opens.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:sealedHatch` (4 primitives, 60 tris).
- **Image prompt:** preamble + `sheet` + "A square wooden trapdoor of three broad planks held shut by one thick root
  grown across it, seen from above. Palette: #6f5a44 #68513d #8a5a3c #5a3d2b."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a square trapdoor 2 m wide of
  three broad weathered planks (#6f5a44), one thick smooth brown (#8a5a3c) root grown diagonally across it. Original
  design. Single mesh, game-ready, under 240 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_sealed_hatch` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "under_roots: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r4')` in `?realm=under_roots`)
  in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Cellar steps (`int_stair_up`)

- **What and where:** the way up out of a cellar (r10, r11); code version in `js/props-dungeon.js` (S-060b).
- **Silhouette:** six steps climbing into a lit shaft between two roots that meet over the top. Shapes: six stacked
  boxes, two long bent tubes, a back wall.
- **Size:** 3.32 m tall × 2.07 m wide × 1.93 m deep (the code version); manifest `height: 3.2` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** steps `#90613f`, upper steps `#a77a4c`, roots `#5a3d2b`, light `#dab168`, shade `#1e1610` (outline
  `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; the light painted on the back wall; one texture atlas ≤ 1024², no PBR maps, no normal map.
  **What a GLB loses today:** the glow of the shaft.
- **Poly budget:** 800 tris (the code version: 178).
- **Pose / animation:** static; the steps start at +Z and climb toward −Z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:stairUp` (10 primitives, 178 tris).
- **Image prompt:** preamble + `sheet` + "Six chunky wooden steps climbing between two arching roots into a shaft of
  warm light. Palette: #90613f #a77a4c #5a3d2b #dab168."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: six chunky wooden (#90613f)
  steps 1.6 m wide climbing 1.6 m toward the back, two thick brown (#5a3d2b) roots rising beside them and meeting in an
  arch 3.2 m up, a back wall lit by warm light (#dab168) from above. Original design. Single mesh, game-ready, under 800
  triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_stair_up` at `height` 3.2; `tools/normalize_glb.mjs` passes; the `realm` test
  "under_roots: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`G.debug.dungeon.warp('r10')` in `?realm=under_roots`) in both cameras; side-by-side screenshot with the code version
  in the PR.

### ART BRIEF: Oil pipe (`int_oil_pipe`)

- **What and where:** a metre of pipe along the floor, from the Rolled Tunnel's dry lantern to the hatch it opens; code
  version in `js/props-dungeon.js` (S-060b).
- **Silhouette:** a flat brass strip with one collar. Shapes: two flat boxes.
- **Size:** 0.05 m tall × 0.17 m wide × 1 m deep (the code version). **In its frame**: x −0.09 to 0.09, y 0 to 0.05, z
  −0.5 to 0.5 m; manifest `height: 1` (metres as they are).
- **Palette:** pipe `#c9a24a`, collar `#9e7d3d`, brass in shade `#8f7034` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon base, a soft painted brass sheen; nothing emissive or transparent; one texture atlas ≤ 1024², no
  PBR maps, no normal map.
- **Poly budget:** 100 tris (the code version: 24).
- **Pose / animation:** static; along Z, its ends square and open so that metres join up; Pip walks over it.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:oilPipe` (2 primitives, 24 tris).
- **Image prompt:** preamble + `sheet` + "A short straight piece of flat old brass pipe with one rounded collar, lying
  on the floor. Palette: #c9a24a #9e7d3d #8f7034 #5a3d2b."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: one metre of low flattened brass
  (#c9a24a) pipe, 0.17 m wide and 0.05 m high, one darker (#9e7d3d) collar near one end, square open ends. Original
  design. Single mesh, game-ready, under 100 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_oil_pipe` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "under_roots: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r3')` in `?realm=under_roots`)
  in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: The Wick Wheel, its post (`int_wick_wheel`)

- **What and where:** what the Wick Wheel turns on, in the Wick Room (r10), with the pipes that carry the Lamplighters'
  oil; code version in `js/props-dungeon.js` (S-060b). Its rim is the next brief.
- **Silhouette:** a short wooden post with two brass pipes curling away from its top into the wall behind. Shapes: a
  tapered post, two bent tubes.
- **Size:** 1.18 m tall × 1.56 m wide × 1.06 m deep (the code version). **In its frame**: x −0.78 to 0.78, y 0 to 1.18,
  z −1.03 to 0.03 m; manifest `height: 1` (metres as they are).
- **Palette:** pipes `#c9a24a`, post `#5a3d2b`, brass in shade `#8f7034` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon base, a soft painted brass sheen; nothing emissive or transparent; one texture atlas ≤ 1024², no
  PBR maps, no normal map.
- **Poly budget:** 240 tris (the code version: 56).
- **Pose / animation:** static; the wall is at −Z, the hub of the rim at y 0.7, z 0.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:wickWheel` (3 primitives, 56 tris).
- **Image prompt:** preamble + `sheet` + "A short wooden post with two old brass pipes curling from its top back into a
  wall. Palette: #c9a24a #5a3d2b #8f7034 #ffcf7a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a short sturdy wooden (#5a3d2b)
  post 0.66 m tall, two brass (#c9a24a) pipes leaving its top, bending out to the sides and back and ending 1 m behind
  it at a height of 1.15 m. Original design. Single mesh, game-ready, under 240 triangles, feet at the origin, facing
  forward, no base plate, no text."
- **Acceptance:** drops in through `int_wick_wheel` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "under_roots: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r10')` in `?realm=under_roots`)
  in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: The Wick Wheel, its rim (`int_wick_rim`)

- **What and where:** the hand wheel itself, a piece of its own because it turns; code version in `js/props-dungeon.js`
  (S-060b).
- **Silhouette:** a brass ring with two crossed wooden spokes and a small golden gem at the hub. Shapes: a torus, two
  bars, an octahedron.
- **Size:** 0.96 m tall × 1.01 m wide × 0.22 m deep (the code version). **In its frame**: x −0.5 to 0.5, y −0.48 to
  0.48, z −0.06 to 0.16 m; manifest `height: 1` (metres as they are).
- **Palette:** ring `#c9a24a`, spokes `#8a5a3c`, hub `#ffcf7a` (outline `#3a2a20` is drawn by the engine; never paint it
  on).
- **Materials:** toon base, a soft painted brass sheen; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a
  GLB loses today:** the hub's glow (0.35).
- **Poly budget:** 360 tris (the code version: 92).
- **Pose / animation:** the origin is the hub; the engine turns it about Z when Pip uses it, so it must be round and
  flat to XY.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-dungeon.js:wickRim` (4 primitives, 92 tris).
- **Image prompt:** preamble + `sheet` + "A round brass hand wheel with two crossed wooden spokes and a small golden gem
  in the middle, front view. Palette: #c9a24a #8a5a3c #ffcf7a #8f7034."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a round brass (#c9a24a) hand
  wheel 1 m across with two crossed wooden (#8a5a3c) spokes and a small faceted golden (#ffcf7a) gem at the hub,
  standing upright. Original design. Single mesh, game-ready, under 360 triangles, feet at the origin, facing forward,
  no base plate, no text."
- **Acceptance:** drops in through `int_wick_rim` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "under_roots: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r10')` in `?realm=under_roots`)
  in both cameras; side-by-side screenshot with the code version in the PR.

---

## The dungeon kit (`int_*`)

### ART BRIEF: Wall block (`int_wall`)

- **What and where:** one 2 m tile of every dungeon wall, hundreds of them; code version in S-051.
- **Silhouette:** a tall block with a bevelled top. Shapes: a box, a square frustum.
- **Size:** 3.2 m tall × 2 m wide × 2 m deep (the code version); manifest `height: 3.2` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** stone `#a8a0ac`, cap `#8f8598`, mortar `#d9d2c3` (outline `#3a2a20` is drawn by the engine; never paint
  it on).
- **Materials:** toon base; its texture must tile with itself on all four sides; one texture atlas ≤ 1024², no PBR maps,
  no normal map. **What a GLB loses today:** the room's own wall set: the code block wears `wall_stone`, `wall_brick`,
  `wall_moss`, `wall_rootwood` or `wall_glowroot` as its dungeon says, laid over the whole wall, and a GLB brings one
  look to every dungeon. Leave this slot empty unless all are to look alike.
- **Poly budget:** 48 tris (the code version: 18).
- **Pose / animation:** static, repeated edge to edge: all four sides flat and exactly 2 m apart.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:wallParts` (3 primitives, 18 tris).
- **Image prompt:** preamble + `sheet` + "One square block of rounded grey-lilac fieldstone wall with a bevelled top.
  Palette: #a8a0ac #8f8598 #d9d2c3 #8fae6a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: one tall square wall block 2 × 2
  m and 3.2 m high of rounded grey-lilac (#a8a0ac) fieldstones in pale (#d9d2c3) mortar with a bevelled darker (#8f8598)
  cap, flat sides that join up with copies of itself. Original design. Single mesh, game-ready, under 48 triangles, feet
  at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_wall` at `height` 3.2; `tools/normalize_glb.mjs` passes; the `realm` test
  "sandbox_dungeon: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; side-by-side screenshot
  with the code version in the PR.

### ART BRIEF: Wall corner (`int_wall_corner`)

- **What and where:** the post where two walls meet at an outer corner; code version in S-051.
- **Silhouette:** a block with one tall edge rounded off. Shape: a square with one quarter round.
- **Size:** 3.4 m tall × 2 m wide × 2 m deep (the code version); manifest `height: 3.4` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** stone `#a8a0ac`, mortar `#d9d2c3`, stone in shade `#8f8598` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon base; as the wall block; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB loses
  today:** the room's own wall set, as the wall block.
- **Poly budget:** 160 tris (the code version: 52).
- **Pose / animation:** static; the rounded edge toward +X and +Z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:wall_cornerParts` (1 primitive, 52 tris).
- **Image prompt:** preamble + `sheet` + "One tall block of rounded grey-lilac fieldstone with one corner rounded off.
  Palette: #a8a0ac #8f8598 #d9d2c3 #8fae6a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: one tall wall block 2 × 2 m and
  3.4 m high of rounded grey-lilac (#a8a0ac) fieldstones in pale (#d9d2c3) mortar, its front right edge rounded to a
  quarter circle, the other sides flat. Original design. Single mesh, game-ready, under 160 triangles, feet at the
  origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_wall_corner` at `height` 3.4; `tools/normalize_glb.mjs` passes; the `realm` test
  "sandbox_dungeon: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; side-by-side screenshot
  with the code version in the PR.

### ART BRIEF: Doorway arch (`int_arch`)

- **What and where:** over every doorway, door or not; code version in S-051.
- **Silhouette:** the top of a wall with a round opening cut out below and a keystone with a small spiral on both faces.
  Shapes: a slab with an arch, two small blocks.
- **Size:** 1.3 m tall × 2 m wide × 2.18 m deep (the code version). **In its frame**: x −1 to 1, y 1.9 to 3.2, z −1.09
  to 1.09 m; manifest `height: 1` (metres as they are).
- **Palette:** stone `#a8a0ac`, keystone `#b28853`, spiral `#ffcf7a` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon base; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB loses today:** the
  room's own wall set, as the wall block, and the spiral's glow (0.25).
- **Poly budget:** 480 tris (the code version: 98).
- **Pose / animation:** static; only the part over the opening: the opening is 2 m wide, 1.9 m high at the sides and 2.6
  m at the crown.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:archParts` (5 primitives, 98 tris).
- **Image prompt:** preamble + `sheet` + "The round-arched top of a stone doorway with a carved keystone bearing a small
  spiral. Palette: #a8a0ac #b28853 #ffcf7a #d9d2c3."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: the upper part of a stone
  (#a8a0ac) doorway 2 m wide and 2 m deep, a round arch cut into its underside, a warm keystone (#b28853) with a small
  golden (#ffcf7a) spiral in the middle of the front and the back. Original design. Single mesh, game-ready, under 480
  triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_arch` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "sandbox_dungeon: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Plank door (`int_door_leaf`)

- **What and where:** a door that opens by what Pip does in the room; code version in S-051.
- **Silhouette:** a plain wooden door with two iron bands and a round knob. Shapes: a flat box, two strips, a bead.
- **Size:** 2.5 m tall × 1.92 m wide × 0.38 m deep (the code version); manifest `height: 2.5` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** planks `#7a5232`, dark planks `#5e3e26`, bands `#5b5e66`, knob `#c9a24a` (outline `#3a2a20` is drawn by
  the engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 240 tris (the code version: 56).
- **Pose / animation:** static, shut, its face toward +Z; the engine slides it up into the lintel over 0.6 s, squashing
  it as it goes.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:door_leafParts` (4 primitives, 56 tris).
- **Image prompt:** preamble + `sheet` + "A plain sturdy wooden plank door with two iron bands and a round brass knob.
  Palette: #7a5232 #5e3e26 #5b5e66 #c9a24a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a sturdy wooden (#7a5232) plank
  door 1.9 m wide, 2.5 m tall and 0.25 m thick, two flat iron (#5b5e66) bands, one round brass (#c9a24a) knob. Original
  design. Single mesh, game-ready, under 240 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_door_leaf` at `height` 2.5; `tools/normalize_glb.mjs` passes; the `realm` test
  "under_roots: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`G.debug.dungeon.warp('r4')` in `?realm=under_roots`) in both cameras; side-by-side screenshot with the code version
  in the PR.

### ART BRIEF: Locked door (`int_door_locked`)

- **What and where:** a door that takes a small key; code version in S-051.
- **Silhouette:** the plank door with a big round brass keyhole plate. Shapes: a flat box, a disc.
- **Size:** 2.5 m tall × 1.92 m wide × 0.35 m deep (the code version); manifest `height: 2.5` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** planks `#7a5232`, dark planks `#5e3e26`, bands `#5b5e66`, keyhole plate `#c9a24a` (outline `#3a2a20` is
  drawn by the engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 360 tris (the code version: 80).
- **Pose / animation:** as the plank door.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:door_lockedParts` (5 primitives, 80 tris).
- **Image prompt:** preamble + `sheet` + "A sturdy wooden plank door with two iron bands and a big round brass plate
  with a keyhole. Palette: #7a5232 #5e3e26 #5b5e66 #c9a24a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a sturdy wooden (#7a5232) plank
  door 1.9 m wide, 2.5 m tall and 0.25 m thick, two flat iron (#5b5e66) bands, a round brass (#c9a24a) plate 0.5 m
  across with a keyhole in the middle. Original design. Single mesh, game-ready, under 360 triangles, feet at the
  origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_door_locked` at `height` 2.5; `tools/normalize_glb.mjs` passes; the `realm` test
  "under_roots: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`G.debug.dungeon.warp('r2')` in `?realm=under_roots`) in both cameras; side-by-side screenshot with the code version
  in the PR.

### ART BRIEF: Boss door (`int_door_boss`)

- **What and where:** the big door that takes the Root Key; code version in S-051.
- **Silhouette:** two half-moon leaves meeting under a round top, a big brass disc with a spiral where they meet.
  Shapes: two quarter-round slabs, a disc.
- **Size:** 3 m tall × 2.6 m wide × 0.44 m deep (the code version); manifest `height: 3` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** planks `#7a5232`, dark planks `#5e3e26`, lock `#c9a24a`, spiral `#ffcf7a` (outline `#3a2a20` is drawn by
  the engine; never paint it on).
- **Materials:** toon base, a soft painted brass sheen on the lock; one texture atlas ≤ 1024², no PBR maps, no normal
  map. **What a GLB loses today:** the spiral's glow (0.4).
- **Poly budget:** 880 tris (the code version: 232).
- **Pose / animation:** shut, its face toward +Z; the engine slides it up over 1.2 s.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:door_bossParts` (4 primitives, 232 tris).
- **Image prompt:** preamble + `sheet` + "A big round-topped double wooden door with a large round brass lock in the
  middle bearing a golden spiral. Palette: #7a5232 #5e3e26 #c9a24a #ffcf7a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a big round-topped wooden
  (#7a5232) door 2.6 m wide, 3 m tall and 0.3 m thick made of two half-moon leaves, a large round brass (#c9a24a) lock
  0.9 m across in the middle with a golden (#ffcf7a) spiral on it. Original design. Single mesh, game-ready, under 880
  triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_door_boss` at `height` 3; `tools/normalize_glb.mjs` passes; the `realm` test
  "under_roots: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`G.debug.dungeon.warp('r7')` in `?realm=under_roots`) in both cameras; side-by-side screenshot with the code version
  in the PR.

### ART BRIEF: Glowbud door (`int_door_glowbud`)

- **What and where:** a door that opens for light; the game shows the painted door (`decal_glowbud_door`) in Under the
  Roots and this code bud elsewhere; code version in S-051.
- **Silhouette:** a fat closed flower bud filling a doorway, five overlapping petals, held by two roots. Shapes: five
  curved leaves, two bent tubes.
- **Size:** 2.57 m tall × 2.17 m wide × 2.09 m deep (the code version); manifest `height: 2.6` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** petals `#6f8f3a`, veins `#f2b45a`, inside `#ffb84a`, roots `#6b4a32` (outline `#3a2a20` is drawn by the
  engine; never paint it on).
- **Materials:** toon base; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB loses today:** the
  veins' glow and the folding petals.
- **Poly budget:** 640 tris (the code version: 240).
- **Pose / animation:** shut. A GLB is one model, so it sinks into the floor as it opens where the code bud folds its
  petals out; and it takes the painted door's place too.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:door_glowbudParts` (7 primitives, 240 tris).
- **Image prompt:** preamble + `sheet` + "A big closed green flower bud filling a round doorway, golden veins on its
  petals, two brown roots holding it. Palette: #6f8f3a #f2b45a #6b4a32 #ffcf7a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a big closed flower bud 2.5 m
  tall and 1.6 m across of five overlapping green (#6f8f3a) petals with golden (#f2b45a) veins, one thick brown
  (#6b4a32) root curling round it from each side, 2.2 m wide in all. Original design. Single mesh, game-ready, under 640
  triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_door_glowbud` at `height` 2.6; `tools/normalize_glb.mjs` passes; the `realm`
  test "under_roots: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`G.debug.dungeon.warp('r3')` in `?realm=under_roots`) in both cameras; side-by-side screenshot with the code version
  in the PR.

### ART BRIEF: Pillar (`int_pillar`)

- **What and where:** a round column (`I`), solid; code version in S-051.
- **Silhouette:** a plain round column with a wider foot and head. Shape: a lathe.
- **Size:** 3.2 m tall × 1.1 m wide × 1.1 m deep (the code version); manifest `height: 3.2` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** stone `#afa597`, rings `#8f8598`, light edges `#d9d2c3` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon base; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB loses today:** the
  dungeon's own wall set.
- **Poly budget:** 256 tris (the code version: 64).
- **Pose / animation:** static.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:pillarParts` (1 primitive, 64 tris).
- **Image prompt:** preamble + `sheet` + "A plain round stone pillar with a wider ring at its foot and its head.
  Palette: #afa597 #8f8598 #d9d2c3 #8fae6a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a plain round stone (#afa597)
  pillar 0.9 m across and 3.2 m tall with a wider darker (#8f8598) ring at the foot and at the head. Original design.
  Single mesh, game-ready, under 256 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_pillar` at `height` 3.2; `tools/normalize_glb.mjs` passes; the `realm` test
  "sandbox_dungeon: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; side-by-side screenshot
  with the code version in the PR.

### ART BRIEF: Stair block (`int_stairs`)

- **What and where:** four steps up (`^`), where a stair has no well of its own; code version in S-051.
- **Silhouette:** four broad steps. Shapes: four boxes.
- **Size:** 0.6 m tall × 2 m wide × 2 m deep (the code version); manifest `height: 0.6` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** stone `#afa597`, edges `#d9d2c3`, risers `#8f8598` (outline `#3a2a20` is drawn by the engine; never paint
  it on).
- **Materials:** toon base; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB loses today:** the
  dungeon's own wall set.
- **Poly budget:** 192 tris (the code version: 48).
- **Pose / animation:** static; climbs toward −Z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:stairsParts` (4 primitives, 48 tris).
- **Image prompt:** preamble + `sheet` + "Four broad worn stone steps with rounded edges. Palette: #afa597 #8f8598
  #d9d2c3 #8fae6a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: four broad worn stone (#afa597)
  steps with rounded lighter (#d9d2c3) edges, 2 m wide, 2 m deep and 0.6 m high. Original design. Single mesh,
  game-ready, under 192 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_stairs` at `height` 0.6; `tools/normalize_glb.mjs` passes; no realm places one
  yet: look at it in the first dungeon that does; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Wall torch (`int_torch`)

- **What and where:** the light of every room that is not dark (`t`), four or five a room; code version in S-051.
- **Silhouette:** an iron plate and arm holding a tulip-shaped cup. Shapes: a plate, a bar, an open cone.
- **Size:** 0.46 m tall × 0.24 m wide × 0.66 m deep (the code version). **In its frame**: x −0.12 to 0.12, y 1.38 to
  1.84, z 0 to 0.66 m; manifest `height: 1` (metres as they are).
- **Palette:** iron `#5b5e66`, flame (the engine's) `#ffcf7a`, iron in shade `#3f4248` (outline `#3a2a20` is drawn by
  the engine; never paint it on).
- **Materials:** toon base; no flame in the model; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 160 tris (the code version: 40).
- **Pose / animation:** static; the engine draws the flame over it, its foot at y 1.72, 0.52 m off the wall: the cup
  belongs right there.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:torchParts` (5 primitives, 40 tris).
- **Image prompt:** preamble + `sheet` + "An empty wrought-iron wall torch holder with a flower-shaped cup, no flame.
  Palette: #5b5e66 #3f4248 #8a8580 #c9a24a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: an empty wrought-iron (#5b5e66)
  wall torch: a small wall plate, a short arm and an open tulip-shaped cup 0.28 m across. Original design. Single mesh,
  game-ready, under 160 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_torch` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "under_roots: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r1')` in `?realm=under_roots`)
  in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Wall-lantern (`int_lantern_wall`)

- **What and where:** the Lamplighters' lantern Pip lights (`l`); the unlit one is this model, the lit one the same
  model with the engine's glowing ball over the paper; code version in S-051.
- **Silhouette:** a round paper lantern hanging from a curled bracket. Shapes: a fat spindle, a bar, a cap.
- **Size:** 0.64 m tall × 0.42 m wide × 0.74 m deep (the code version). **In its frame**: x −0.21 to 0.21, y 1.72 to
  2.36, z 0 to 0.74 m; manifest `height: 1` (metres as they are).
- **Palette:** paper, unlit `#a9b8c8`, brass `#c9a24a`, lit (the engine's) `#ffb84a` (outline `#3a2a20` is drawn by the
  engine; never paint it on).
- **Materials:** toon base; paint the paper pale and cool, so that an unlit one can be found in a dark room; one texture
  atlas ≤ 1024², no PBR maps, no normal map. **What a GLB loses today:** the unlit paper's faint glow (0.16): check that
  it can still be found in a dark room.
- **Poly budget:** 280 tris (the code version: 84).
- **Pose / animation:** static; the paper's middle at y 1.97, 0.5 m off the wall, no more than 0.5 m across, or the lit
  ball (0.54 m) does not cover it.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:lantern_wallParts` (3 primitives, 84 tris).
- **Image prompt:** preamble + `sheet` + "A round unlit paper lantern, pale blue-grey, hanging from a curled brass wall
  bracket. Palette: #a9b8c8 #c9a24a #8f7034 #f4e6c6."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a round unlit paper lantern 0.48
  m across in pale blue-grey (#a9b8c8) with a small brass (#c9a24a) cap, hanging from a curled brass wall bracket.
  Original design. Single mesh, game-ready, under 280 triangles, feet at the origin, facing forward, no base plate, no
  text."
- **Acceptance:** drops in through `int_lantern_wall` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `dungeons` test "Under the Roots, the dark rooms …" passes (a
  lit one stands out from an unlit one across the pit) and the `realm` test "under_roots: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r2')` in
  `?realm=under_roots`) in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Brazier (`int_brazier`)

- **What and where:** a floor lamp for the Ember Sling (used from S-227), cold until then; code version in S-051.
- **Silhouette:** a wide bowl of ash on three splayed legs. Shapes: a lathe bowl, three bars.
- **Size:** 0.92 m tall × 0.9 m wide × 0.9 m deep (the code version); manifest `height: 0.9` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** iron `#5b5e66`, ash `#8a8580`, iron in shade `#3f4248` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 320 tris (the code version: 92).
- **Pose / animation:** static, cold.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:brazierParts` (5 primitives, 92 tris).
- **Image prompt:** preamble + `sheet` + "A wide iron fire bowl on three splayed legs, filled with cold grey ash.
  Palette: #5b5e66 #8a8580 #3f4248 #c9a24a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a wide iron (#5b5e66) fire bowl
  0.9 m across and 0.9 m tall on three splayed legs, filled with cold grey (#8a8580) ash. Original design. Single mesh,
  game-ready, under 320 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_brazier` at `height` 0.9; `tools/normalize_glb.mjs` passes; no realm places one
  yet: look at it in the first dungeon that does; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Crate (`int_crate`)

- **What and where:** what an `O` tile stands for in a house, and dressing; code version in S-051.
- **Silhouette:** a chunky wooden box. Shapes: a cube, a lid board.
- **Size:** 1 m tall × 1.04 m wide × 1.04 m deep (the code version); manifest `height: 1` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** planks `#7a5232`, dark planks `#5e3e26`, light edges `#a8723e` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 100 tris (the code version: 24).
- **Pose / animation:** static.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:crateParts` (2 primitives, 24 tris).
- **Image prompt:** preamble + `sheet` + "A chunky wooden crate with rounded edges. Palette: #7a5232 #5e3e26 #a8723e
  #c08850."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a chunky wooden (#7a5232) crate,
  a 1 m cube with rounded edges and darker (#5e3e26) boards. Original design. Single mesh, game-ready, under 100
  triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_crate` at `height` 1; `tools/normalize_glb.mjs` passes; no realm places one yet:
  look at it in the first dungeon that does; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Barrel (`int_barrel`)

- **What and where:** dressing; code version in S-051.
- **Silhouette:** a small fat barrel with two bands. Shape: a lathe.
- **Size:** 1 m tall × 0.74 m wide × 0.74 m deep (the code version); manifest `height: 1` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** staves `#7a5232`, bands `#5b5e66`, staves in between `#5e3e26` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 240 tris (the code version: 64).
- **Pose / animation:** static.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:barrelParts` (1 primitive, 64 tris).
- **Image prompt:** preamble + `sheet` + "A small fat wooden barrel with two iron bands. Palette: #7a5232 #5b5e66
  #5e3e26 #a8723e."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small fat wooden (#7a5232)
  barrel 0.74 m across and 1 m tall with two iron (#5b5e66) bands. Original design. Single mesh, game-ready, under 240
  triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_barrel` at `height` 1; `tools/normalize_glb.mjs` passes; no realm places one
  yet: look at it in the first dungeon that does; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Push-block (`int_block`)

- **What and where:** the carved block Pip pushes (`b`); `block:root`, bound in two roots, is this model with the
  engine's roots over it; code version in S-051.
- **Silhouette:** a big rounded cube with a carved four-pointed mark on each side. Shapes: a rounded cube, four inlays.
- **Size:** 1.9 m tall × 1.92 m wide × 1.92 m deep (the code version); manifest `height: 1.9` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** stone `#c8c0bb`, inlay `#ffe9a8`, stone in shade `#8f8598` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon base; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB loses today:** the
  inlay's glow (0.3) and the dungeon's own wall set.
- **Poly budget:** 240 tris (the code version: 64).
- **Pose / animation:** static; the engine slides it. Its sides stay within 0.96 m of the middle, or the roots of
  `block:root` sink into them.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:blockParts` (5 primitives, 64 tris).
- **Image prompt:** preamble + `sheet` + "A big rounded cube of pale stone with the same soft golden carved mark on each
  side. Palette: #c8c0bb #ffe9a8 #8f8598 #afa597."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a big cube of pale stone
  (#c8c0bb) with well rounded edges, 1.9 m on a side, a soft golden (#ffe9a8) four-pointed inlay 0.7 m across in the
  middle of each of its four sides. Original design. Single mesh, game-ready, under 240 triangles, feet at the origin,
  facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_block` at `height` 1.9; `tools/normalize_glb.mjs` passes; the `realm` test
  "under_roots: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`G.debug.dungeon.warp('r3')` in `?realm=under_roots`) in both cameras; side-by-side screenshot with the code version
  in the PR.

### ART BRIEF: Pressure plate (`int_plate`)

- **What and where:** the floor plate (`p`); the hold plate `P`, which only a block keeps down, is this model with the
  engine's square inlay over it; code version in S-051.
- **Silhouette:** a low round stone disc. Shape: a flat cylinder.
- **Size:** 0.1 m tall × 1.52 m wide × 1.6 m deep (the code version). **In its frame**: x −0.76 to 0.76, y 0 to 0.1, z
  −0.8 to 0.8 m; manifest `height: 1` (metres as they are).
- **Palette:** stone `#afa597`, leaf mark `#8fae6a`, inlay (the engine's, on `P`) `#ffe6c5` (outline `#3a2a20` is drawn
  by the engine; never paint it on).
- **Materials:** toon base; paint the leaf mark into the top: the code plate's painted decal is not drawn over a GLB;
  one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 160 tris (the code version: 48).
- **Pose / animation:** the engine sinks it 0.08 m and tints it gold while it is down; the top flat at y 0.1.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:plateParts` (3 primitives, 48 tris).
- **Image prompt:** preamble + `sheet` + "A low round stone pressure plate with a simple leaf carved in the middle, seen
  from above at a slight angle. Palette: #afa597 #8fae6a #d9d2c3 #8f8598."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a low round stone (#afa597)
  floor plate 1.6 m across and 0.1 m high with a rounded edge and a simple green (#8fae6a) leaf mark carved in the flat
  top. Original design. Single mesh, game-ready, under 160 triangles, feet at the origin, facing forward, no base plate,
  no text."
- **Acceptance:** drops in through `int_plate` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "under_roots: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r3')` in `?realm=under_roots`)
  in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Crystal switch (`int_switch`)

- **What and where:** the crystal Pip swings at (`s`); switched on, the engine draws a gold crystal over the blue one;
  code version in S-051.
- **Silhouette:** a faceted crystal standing on a stubby stone foot. Shapes: a six-sided stand, an octahedron.
- **Size:** 1.4 m tall × 0.6 m wide × 0.6 m deep (the code version); manifest `height: 1.4` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** crystal, off `#9fdcff`, crystal, on (the engine's) `#ffd36b`, stand `#afa597` (outline `#3a2a20` is drawn
  by the engine; never paint it on).
- **Materials:** toon base; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB loses today:** the blue
  crystal's glow (0.6).
- **Poly budget:** 200 tris (the code version: 32).
- **Pose / animation:** static; the crystal's middle at y 0.98, no wider than 0.6 m and no taller than 0.84 m, or the
  gold one does not cover it.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:switchParts` (2 primitives, 32 tris).
- **Image prompt:** preamble + `sheet` + "A pale blue faceted crystal standing on a short stone foot. Palette: #9fdcff
  #afa597 #d9d2c3 #ffd36b."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a pale blue (#9fdcff) faceted
  crystal 0.6 m across and 0.84 m tall standing on a stubby six-sided stone (#afa597) foot 0.6 m high, 1.4 m tall in
  all. Original design. Single mesh, game-ready, under 200 triangles, feet at the origin, facing forward, no base plate,
  no text."
- **Acceptance:** drops in through `int_switch` at `height` 1.4; `tools/normalize_glb.mjs` passes; the `realm` test
  "under_roots: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`G.debug.dungeon.warp('r2')` in `?realm=under_roots`) in both cameras; side-by-side screenshot with the code version
  in the PR.

### ART BRIEF: Small key (`int_key_small`)

- **What and where:** the key on its stump, turning; code version in S-051.
- **Silhouette:** a short brass key with a leaf-shaped bow. Shapes: a flat bead, a bar, a bit.
- **Size:** 0.17 m tall × 0.4 m wide × 0.05 m deep (the code version). **In its frame**: x −0.21 to 0.19, y −0.09 to
  0.08, z −0.02 to 0.02 m; manifest `height: 1` (metres as they are).
- **Palette:** brass `#c9a24a`, brass in shade `#8f7034`, brass in the light `#ffe9a8` (outline `#3a2a20` is drawn by
  the engine; never paint it on).
- **Materials:** toon base, a soft painted brass sheen; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a
  GLB loses today:** its glow (0.2).
- **Poly budget:** 160 tris (the code version: 44).
- **Pose / animation:** lying along X round its own middle, the bow at −X; the engine stands it over its stump.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:key_smallParts` (3 primitives, 44 tris).
- **Image prompt:** preamble + `sheet` + "A small brass key with a leaf-shaped bow. Palette: #c9a24a #8f7034 #ffe9a8
  #7aa63a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small chunky brass (#c9a24a)
  key 0.4 m long with a leaf-shaped bow and one simple bit. Original design. Single mesh, game-ready, under 160
  triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_key_small` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "under_roots: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r3')` in `?realm=under_roots`)
  in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Root Key (`int_key_big`)

- **What and where:** the key to the boss door; code version in S-051.
- **Silhouette:** a big brass key with a ring for a bow and a ribbon. Shapes: a torus, a bar, a bit, a strip.
- **Size:** 0.47 m tall × 0.79 m wide × 0.07 m deep (the code version). **In its frame**: x −0.44 to 0.35, y −0.3 to
  0.17, z −0.04 to 0.04 m; manifest `height: 1` (metres as they are).
- **Palette:** brass `#c9a24a`, ribbon `#ffcf7a`, brass in shade `#8f7034` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon base, a soft painted brass sheen; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a
  GLB loses today:** its glow (0.2).
- **Poly budget:** 360 tris (the code version: 96).
- **Pose / animation:** lying along X round its own middle, the bow at −X.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:key_bigParts` (4 primitives, 96 tris).
- **Image prompt:** preamble + `sheet` + "A big old brass key with a spiral ring for a bow and a golden ribbon tied to
  it. Palette: #c9a24a #ffcf7a #8f7034 #8a5a3c."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a big chunky brass (#c9a24a) key
  0.8 m long with a spiral ring for a bow, one square bit and a short golden (#ffcf7a) ribbon. Original design. Single
  mesh, game-ready, under 360 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_key_big` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); no realm places one yet: look at it in the first dungeon that does;
  side-by-side screenshot with the code version in the PR.

### ART BRIEF: Small chest (`int_chest_small`)

- **What and where:** gems, the map (a rolled map on its lid) or the Chime Stone (a gold star on its lid): the engine
  draws both signs over the model; code version in S-051.
- **Silhouette:** a small domed chest with brass corners and a leaf clasp. Shapes: a box, a half cylinder, two bands.
- **Size:** 0.82 m tall × 1 m wide × 0.77 m deep (the code version); manifest `height: 0.8` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** wood `#7a5232`, lid `#5e3e26`, brass `#c9a24a` (outline `#3a2a20` is drawn by the engine; never paint it
  on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 360 tris (the code version: 80).
- **Pose / animation:** shut, its front toward +Z; it does not open in a dungeon: the engine tints it once it is empty.
  The lid's top at y 0.8, flat enough in the middle for the sign.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:chest_smallParts` (5 primitives, 80 tris).
- **Image prompt:** preamble + `sheet` + "A small domed wooden treasure chest with brass corners and a leaf-shaped
  clasp, closed. Palette: #7a5232 #5e3e26 #c9a24a #7aa63a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small closed wooden (#7a5232)
  treasure chest 1 m wide, 0.8 m tall and 0.75 m deep with a domed darker (#5e3e26) lid, brass (#c9a24a) bands and a
  leaf-shaped clasp. Original design. Single mesh, game-ready, under 360 triangles, feet at the origin, facing forward,
  no base plate, no text."
- **Acceptance:** drops in through `int_chest_small` at `height` 0.8; `tools/normalize_glb.mjs` passes; the `realm` test
  "under_roots: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`G.debug.dungeon.warp('r4')` in `?realm=under_roots`) in both cameras; side-by-side screenshot with the code version
  in the PR.

### ART BRIEF: Big chest (`int_chest_big`)

- **What and where:** the dungeon's tool or the Root Key; code version in S-051.
- **Silhouette:** a big domed chest with gold bands, light in its seam and a round mark on the lid. Shapes: a box, a
  half cylinder, two bands.
- **Size:** 1.09 m tall × 1.4 m wide × 0.94 m deep (the code version); manifest `height: 1.05` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** wood `#7a5232`, lid `#5e3e26`, gold bands `#e0b84e`, seam `#ffe9a8`, mark `#ffcf7a` (outline `#3a2a20` is
  drawn by the engine; never paint it on).
- **Materials:** toon base; paint the seam as light; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB
  loses today:** the glow of the seam (0.8) and of the spiral (0.4).
- **Poly budget:** 640 tris (the code version: 80).
- **Pose / animation:** shut, its front toward +Z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:chest_bigParts` (6 primitives, 80 tris).
- **Image prompt:** preamble + `sheet` + "A big domed wooden treasure chest with golden bands, warm light in the seam
  under the lid and a round golden spiral on the lid, closed. Palette: #7a5232 #5e3e26 #e0b84e #ffe9a8."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a big closed wooden (#7a5232)
  treasure chest 1.4 m wide, 1.05 m tall and 0.9 m deep with a domed darker (#5e3e26) lid, broad golden (#e0b84e) bands,
  a warm light (#ffe9a8) line in the seam and a round golden (#ffcf7a) spiral on the lid. Original design. Single mesh,
  game-ready, under 640 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_chest_big` at `height` 1.05; `tools/normalize_glb.mjs` passes; the `realm` test
  "under_roots: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`G.debug.dungeon.warp('r5')` in `?realm=under_roots`) in both cameras; side-by-side screenshot with the code version
  in the PR.

### ART BRIEF: Cracked floor (`int_cracked_floor`)

- **What and where:** a cracked patch of floor, dressing in room corners (today the shipped decal `fx_crack` on one
  square); code version in S-051.
- **Silhouette:** a few cracks in the floor. Shape: a flat square.
- **Size:** 0.02 m tall × 1.6 m wide × 1.6 m deep (the code version). **In its frame**: x −0.8 to 0.8, y 0 to 0.02, z
  −0.8 to 0.8 m; manifest `height: 1` (metres as they are).
- **Palette:** floor `#afa597`, cracks `#6f6860`, light edges `#d9d2c3` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon base; it lies on the dungeon's own floor, so paint only a thin worn slab, not a border; one
  texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 100 tris (the code version: 2).
- **Pose / animation:** static and walked over; nothing over 2 cm.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:cracked_floorParts` (1 primitive, 2 tris).
- **Image prompt:** preamble + `sheet` + "A worn square floor slab with three soft cracks running from its middle, seen
  from above. Palette: #afa597 #6f6860 #d9d2c3 #8f8598."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a thin worn square stone
  (#afa597) floor slab 1.6 m wide and 0.02 m high with ragged edges and three soft darker (#6f6860) cracks. Original
  design. Single mesh, game-ready, under 100 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_cracked_floor` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "sandbox_dungeon: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Rubble (`int_rubble`)

- **What and where:** three stones in a room corner, dressing; code version in S-051.
- **Silhouette:** three rounded stones, one big, two small. Shapes: three lumpy balls.
- **Size:** 0.4 m tall × 1 m wide × 0.79 m deep (the code version); manifest `height: 0.4` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** stone `#afa597`, shade `#8f8598`, light tops `#d9d2c3` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 240 tris (the code version: 60).
- **Pose / animation:** static.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:rubbleParts` (3 primitives, 60 tris).
- **Image prompt:** preamble + `sheet` + "Three smooth rounded grey stones lying together. Palette: #afa597 #8f8598
  #d9d2c3 #8fae6a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: three smooth rounded stones
  (#afa597) lying together, the biggest 0.6 m across, 1 m wide and 0.4 m high in all. Original design. Single mesh,
  game-ready, under 240 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_rubble` at `height` 0.4; `tools/normalize_glb.mjs` passes; the `realm` test
  "sandbox_dungeon: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; side-by-side screenshot
  with the code version in the PR.

### ART BRIEF: Lever base (`int_lever`)

- **What and where:** the foot of the lever that puts a room's block back (`r`); code version in S-051.
- **Silhouette:** a low six-sided stone foot. Shape: a flat cylinder.
- **Size:** 0.2 m tall × 0.52 m wide × 0.6 m deep (the code version); manifest `height: 0.2` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** stone `#afa597`, shade `#8f8598`, light edge `#d9d2c3` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 100 tris (the code version: 24).
- **Pose / animation:** static; the arm's pivot is on top of it, in its middle.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:leverParts` (1 primitive, 24 tris).
- **Image prompt:** preamble + `sheet` + "A low rounded six-sided stone foot with a small slot in the top. Palette:
  #afa597 #8f8598 #d9d2c3 #5b5e66."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a low rounded six-sided stone
  (#afa597) foot 0.6 m across and 0.2 m high with a small slot in the middle of the top. Original design. Single mesh,
  game-ready, under 100 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_lever` at `height` 0.2; `tools/normalize_glb.mjs` passes; the `realm` test
  "under_roots: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`G.debug.dungeon.warp('r3')` in `?realm=under_roots`) in both cameras; side-by-side screenshot with the code version
  in the PR.

### ART BRIEF: Lever arm (`int_lever_arm`)

- **What and where:** the arm on that foot, a piece of its own because it swings; code version in S-051.
- **Silhouette:** a wooden stick with a round knob, leaning. Shapes: a bar, a bead.
- **Size:** 0.91 m tall × 0.17 m wide × 0.51 m deep (the code version). **In its frame**: x −0.09 to 0.09, y −0.02 to
  0.89, z −0.03 to 0.48 m; manifest `height: 1` (metres as they are).
- **Palette:** arm `#7a5232`, knob `#ffcf7a`, wood in shade `#5e3e26` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 160 tris (the code version: 32).
- **Pose / animation:** the origin is the pivot at its foot; at rest it leans 0.45 rad toward +Z, and the engine swings
  it about X.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:lever_armParts` (2 primitives, 32 tris).
- **Image prompt:** preamble + `sheet` + "A wooden lever arm with a round golden knob on top, leaning. Palette: #7a5232
  #ffcf7a #5e3e26 #c9a24a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a wooden (#7a5232) lever arm 0.9
  m long with a round golden (#ffcf7a) knob on its end, leaning forward. Original design. Single mesh, game-ready, under
  160 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_lever_arm` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "under_roots: budgets at its 4 views" stays within
  120 draw calls and 150 k triangles; it looks right in its room (`G.debug.dungeon.warp('r3')` in `?realm=under_roots`)
  in both cameras; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Hanging sign (`int_sign`)

- **What and where:** a sign to read (`?`): the Lamplighters' by the Root Stair; code version in S-051.
- **Silhouette:** a board on a post with a short arm. Shapes: two bars, a flat box.
- **Size:** 2.3 m tall × 0.95 m wide × 0.1 m deep (the code version); manifest `height: 2.3` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** post `#5e3e26`, board `#7a5232`, light edges `#a8723e` (outline `#3a2a20` is drawn by the engine; never
  paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 120 tris (the code version: 36).
- **Pose / animation:** static; the board faces +Z, blank.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:signParts` (3 primitives, 36 tris).
- **Image prompt:** preamble + `sheet` + "A blank wooden signboard hanging from the arm of a wooden post. Palette:
  #7a5232 #5e3e26 #a8723e #c08850."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a blank wooden (#7a5232)
  signboard 0.8 m wide and 0.5 m tall hanging from a short arm of a dark (#5e3e26) wooden post 2.3 m tall. Original
  design. Single mesh, game-ready, under 120 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_sign` at `height` 2.3; `tools/normalize_glb.mjs` passes; the `realm` test
  "under_roots: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`G.debug.dungeon.warp('r1')` in `?realm=under_roots`) in both cameras; side-by-side screenshot with the code version
  in the PR.

### ART BRIEF: Root stump (`int_pedestal_root`)

- **What and where:** what a key, a petal or a heart stands on; code version in S-051.
- **Silhouette:** a waisted stone stump with two roots leaning on it. Shapes: a lathe, two bars.
- **Size:** 0.86 m tall × 0.82 m wide × 0.82 m deep (the code version); manifest `height: 0.8` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** stone `#afa597`, roots `#6b4a32`, stone in shade `#8f8598` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 320 tris (the code version: 72).
- **Pose / animation:** static; the top flat at y 0.8, empty; nothing of it below the floor.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:pedestal_rootParts` (3 primitives, 72 tris).
- **Image prompt:** preamble + `sheet` + "A small waisted stone stump hugged by two brown roots, its flat top empty.
  Palette: #afa597 #6b4a32 #8f8598 #8fae6a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small waisted stone (#afa597)
  stump 0.8 m tall and 0.75 m across with a flat empty top, two brown (#6b4a32) roots leaning against it. Original
  design. Single mesh, game-ready, under 320 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_pedestal_root` at `height` 0.8; `tools/normalize_glb.mjs` passes; the `realm`
  test "under_roots: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; it looks right in its room
  (`G.debug.dungeon.warp('r3')` in `?realm=under_roots`) in both cameras; side-by-side screenshot with the code version
  in the PR.

### ART BRIEF: Stair pebbles (`int_stair_warp`)

- **What and where:** the ring of light round a stair's mouth: this way; code version in S-051.
- **Silhouette:** six small pebbles in a ring. Shapes: six low tetrahedra.
- **Size:** 0.06 m tall × 1.59 m wide × 1.82 m deep (the code version). **In its frame**: x −0.79 to 0.79, y 0.01 to
  0.07, z −0.91 to 0.91 m; manifest `height: 1` (metres as they are).
- **Palette:** pebbles `#ffcf7a`, their middles `#ffe9a8`, their edges `#c9a24a` (outline `#3a2a20` is drawn by the
  engine; never paint it on).
- **Materials:** toon base; paint them as light; one texture atlas ≤ 1024², no PBR maps, no normal map. **What a GLB
  loses today:** their glow (1): dark pebbles say nothing. Leave this slot empty until the kit can light a GLB.
- **Poly budget:** 120 tris (the code version: 24).
- **Pose / animation:** static and walked over.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior.js:stair_warpParts` (6 primitives, 24 tris).
- **Image prompt:** preamble + `sheet` + "Six small golden glowing pebbles lying in a wide ring, seen from above.
  Palette: #ffcf7a #ffe9a8 #c9a24a #8a5a3c."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: six small flat golden (#ffcf7a)
  pebbles lying in a ring 1.8 m across, 0.06 m high. Original design. Single mesh, game-ready, under 120 triangles, feet
  at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `int_stair_warp` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); no realm places one yet: look at it in the first dungeon that does;
  side-by-side screenshot with the code version in the PR.

---

## The cottage kit (`home_*`)

### ART BRIEF: Cottage bed (`home_bed`)

- **What and where:** the bed of the cottages: the test cottage today, five homes later; code version in S-054.
- **Silhouette:** a short chunky wooden bed with a ball on each post, under a fat patchwork quilt. Shapes: rounded
  boxes, a flat checkerboard.
- **Size:** 1.08 m tall × 1.2 m wide × 2.22 m deep (the code version); manifest `height: 1.1` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** wood `#a8723e`, rails `#c08850`, quilt `#7aa63a`, patches `#f2c45a`, mattress `#f3e3c3` (outline
  `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 600 tris (the code version: 376).
- **Pose / animation:** static; the pillow end toward −Z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:bed` (22 primitives, 376 tris).
- **Image prompt:** preamble + `sheet` + "A short chunky wooden bed with a patchwork quilt in greens, cream and yellow
  and a plump pillow. Palette: #a8723e #7aa63a #f2c45a #f3e3c3."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a short chunky wooden (#a8723e)
  bed 1.2 m wide and 2.2 m long with a round ball on each post, a fat green (#7aa63a) patchwork quilt with cream
  (#f3e3c3) and yellow (#f2c45a) patches, a plump pillow. Original design. Single mesh, game-ready, under 600 triangles,
  feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `home_bed` at `height` 1.1; `tools/normalize_glb.mjs` passes; the `realm` test
  "sandbox_cottage: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; side-by-side screenshot
  with the code version in the PR.

### ART BRIEF: Tea table (`home_table`)

- **What and where:** a table laid for tea; code version in S-054.
- **Silhouette:** a small sturdy table with a round teapot and a cup. Shapes: a slab, four legs, a lathe pot.
- **Size:** 0.89 m tall × 1.2 m wide × 0.8 m deep (the code version); manifest `height: 0.89` (the GLB is normalised to
  1 unit, the engine scales).
- **Palette:** top `#a8723e`, legs `#7a4e2a`, teapot `#6f9fb8`, cup `#f3e3c3` (outline `#3a2a20` is drawn by the engine;
  never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 600 tris (the code version: 256).
- **Pose / animation:** static; the table top at y 0.62, the teapot's lid at y 0.89.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:table` (12 primitives, 256 tris).
- **Image prompt:** preamble + `sheet` + "A small sturdy wooden table with a round blue teapot and one cream cup of tea.
  Palette: #a8723e #7a4e2a #6f9fb8 #f3e3c3."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small sturdy wooden (#a8723e)
  table 1.2 m wide, 0.8 m deep and 0.62 m high at the top with four dark (#7a4e2a) legs, a round blue (#6f9fb8) teapot
  and a cream (#f3e3c3) cup on it, 0.89 m tall in all. Original design. Single mesh, game-ready, under 600 triangles,
  feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `home_table` at `height` 0.89; `tools/normalize_glb.mjs` passes; the `realm` test
  "sandbox_cottage: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; side-by-side screenshot
  with the code version in the PR.

### ART BRIEF: Chair (`home_chair`)

- **What and where:** a kitchen chair; code version in S-054.
- **Silhouette:** a small chair with a green cushion. Shapes: a slab, four legs, a back of two bars.
- **Size:** 0.86 m tall × 0.48 m wide × 0.48 m deep (the code version); manifest `height: 0.86` (the GLB is normalised
  to 1 unit, the engine scales).
- **Palette:** seat `#c08850`, back `#a8723e`, legs `#7a4e2a`, cushion `#7aa63a` (outline `#3a2a20` is drawn by the
  engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 400 tris (the code version: 228).
- **Pose / animation:** static; it faces +Z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:chair` (10 primitives, 228 tris).
- **Image prompt:** preamble + `sheet` + "A small rounded wooden chair with a green cushion. Palette: #a8723e #c08850
  #7a4e2a #7aa63a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small rounded wooden (#a8723e)
  chair 0.48 m wide and 0.86 m tall with a green (#7aa63a) cushion. Original design. Single mesh, game-ready, under 400
  triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `home_chair` at `height` 0.86; `tools/normalize_glb.mjs` passes; the `realm` test
  "sandbox_cottage: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; side-by-side screenshot
  with the code version in the PR.

### ART BRIEF: Bookshelf (`home_shelf`)

- **What and where:** a shelf of books, a pot plant, a jar and a basket; code version in S-054.
- **Silhouette:** a low wide bookcase, books in runs of six colours. Shapes: a box, planks, many thin boxes.
- **Size:** 1.6 m tall × 2 m wide × 0.4 m deep (the code version); manifest `height: 1.6` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** sides `#a8723e`, shelves `#c08850`, back `#7a4e2a`, books `#b8574a`, more books `#5a7aa8` (outline
  `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 600 tris (the code version: 598).
- **Pose / animation:** static; its front toward +Z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:shelf` (41 primitives, 598 tris).
- **Image prompt:** preamble + `sheet` + "A low wide wooden bookcase with colourful books, a small pot plant, a yellow
  jar and a basket. Palette: #a8723e #c08850 #b8574a #5a7aa8."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a low wide wooden (#a8723e)
  bookcase 2 m wide, 1.6 m tall and 0.4 m deep with three shelves of chunky red (#b8574a), blue (#5a7aa8), green and
  yellow books, a small pot plant, a yellow jar and a basket. Original design. Single mesh, game-ready, under 600
  triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `home_shelf` at `height` 1.6; `tools/normalize_glb.mjs` passes; the `realm` test
  "sandbox_cottage: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; side-by-side screenshot
  with the code version in the PR.

### ART BRIEF: Rug (`home_rug`)

- **What and where:** a woven rug; code version in S-054.
- **Silhouette:** a flat red rug with three cream diamonds and a fringe. Shape: a flat rectangle.
- **Size:** 0.02 m tall × 2 m wide × 3 m deep (the code version). **In its frame**: x −1 to 1, y 0.01 to 0.03, z −1.5 to
  1.5 m; manifest `height: 1` (metres as they are).
- **Palette:** red `#b8574a`, inner red `#c9695a`, border and diamonds `#f3e3c3`, diamond middles `#d9a54a` (outline
  `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 100 tris (the code version: 66).
- **Pose / animation:** static and walked over: nothing over 3 cm.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:rug` (33 primitives, 66 tris).
- **Image prompt:** preamble + `sheet` + "A woven red rug with a cream border, three cream and gold diamonds and a short
  fringe at both ends, seen from above. Palette: #b8574a #c9695a #f3e3c3 #d9a54a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a flat woven red (#b8574a) rug 2
  m wide, 3 m long and 0.02 m thick with a cream (#f3e3c3) border, three cream and gold (#d9a54a) diamonds in a row and
  a short fringe at both ends. Original design. Single mesh, game-ready, under 100 triangles, feet at the origin, facing
  forward, no base plate, no text."
- **Acceptance:** drops in through `home_rug` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "sandbox_cottage: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Fireplace (`home_fireplace`)

- **What and where:** the hearth on a north wall; the fire is the engine's card, drawn over the model; code version in
  S-054.
- **Silhouette:** a brick hearth with a wooden mantel, a candle and a clock on it. Shapes: brick courses, a slab, logs.
- **Size:** 1.6 m tall × 1.6 m wide × 0.6 m deep (the code version). **In its frame**: x −0.8 to 0.8, y 0 to 1.6, z 0 to
  0.6 m; manifest `height: 1` (metres as they are).
- **Palette:** bricks `#d9783a`, darker bricks `#c96a34`, mantel `#a8723e`, hearth's inside `#3a2a22`, candle `#f3e3c3`
  (outline `#3a2a20` is drawn by the engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
  **What a GLB loses today:** the embers' and the candle's glow; the fire itself stays.
- **Poly budget:** 600 tris (the code version: 564).
- **Pose / animation:** static; its back against the wall. The hearth stays open and empty but for its logs: 0.78 m wide
  and 1 m high from the floor, 0.3 m deep, where the fire card burns.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:fireplace` (41 primitives, 564 tris).
- **Image prompt:** preamble + `sheet` + "A small brick fireplace with a wooden mantel, a candle and a little clock on
  it, unlit logs inside. Palette: #d9783a #a8723e #3a2a22 #f3e3c3."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small brick (#d9783a)
  fireplace 1.6 m wide and 1.34 m tall at the wooden (#a8723e) mantel, an open dark (#3a2a22) hearth with three logs and
  no fire, a candle and a small clock on the mantel, 1.6 m tall in all. Original design. Single mesh, game-ready, under
  600 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `home_fireplace` at `height` 1; its box is the one under Size (`node
  tools/normalize_glb.mjs <file> --info` prints it); the `realm` test "sandbox_cottage: budgets at its 4 views" stays
  within 120 draw calls and 150 k triangles; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Armchair (`home_armchair`)

- **What and where:** a fat armchair by the fire; code version in S-054.
- **Silhouette:** a round fat armchair with a yellow cushion. Shapes: five rounded boxes.
- **Size:** 0.98 m tall × 0.96 m wide × 0.78 m deep (the code version); manifest `height: 1` (the GLB is normalised to 1
  unit, the engine scales).
- **Palette:** cloth `#8fa6c8`, seat front `#7a90b4`, feet `#7a4e2a`, cushion `#f2c45a` (outline `#3a2a20` is drawn by
  the engine; never paint it on).
- **Materials:** toon base; nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no normal map.
- **Poly budget:** 600 tris (the code version: 516).
- **Pose / animation:** static; it faces +Z.
- **Named nodes:** none (the kit draws every mesh of the GLB as one instanced piece and reads no node).
- **Code fallback:** `js/props-interior-home.js:armchair` (10 primitives, 516 tris).
- **Image prompt:** preamble + `sheet` + "A round fat blue armchair with a yellow cushion and short wooden feet.
  Palette: #8fa6c8 #7a90b4 #7a4e2a #f2c45a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a round fat soft blue (#8fa6c8)
  armchair 0.96 m wide and 1 m tall with short wooden (#7a4e2a) feet and a yellow (#f2c45a) cushion. Original design.
  Single mesh, game-ready, under 600 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `home_armchair` at `height` 1; `tools/normalize_glb.mjs` passes; the `realm` test
  "sandbox_cottage: budgets at its 4 views" stays within 120 draw calls and 150 k triangles; side-by-side screenshot
  with the code version in the PR.

---

## Images already generated in M07-M08

These are done, not briefs. Each links to its row in the [prompt log](../../art/prompts.md).

| Key | Step | What | Prompt log |
|---|---|---|---|
| `wall_stone_hd` | S-051 | the kit's grey-lilac fieldstone wall (+ `lo`) | [row](../../art/prompts.md#wall_stone_hd) |
| `wall_brick_hd` | S-051 | the kit's old brick wall (+ `lo`) | [row](../../art/prompts.md#wall_brick_hd) |
| `wall_moss_hd` | S-051 | the kit's mossy stone, for floors and walls (+ `lo`) | [row](../../art/prompts.md#wall_moss_hd) |
| `card_fx_torchflame` | S-051 | the torch's and the fireplace's flame, six frames | [row](../../art/prompts.md#card_fx_torchflame) |
| `decal_plate` | S-051 | the pressure plate's top | [row](../../art/prompts.md#decal_plate) |
| `icons_items` (row 4) | S-052b | the dungeon items' icons: small key, Root Key, map, Chime Stone | [row](../../art/prompts.md#icons_items) |
| `nook_window` | S-056b | the Woods path through the Nook's round windows, by day | [row](../../art/prompts.md#nook_window) |
| `nook_window_night` | S-056b | the same by night | [row](../../art/prompts.md#nook_window_night) |
| `icons_items` (row 1) | S-057 | the first eight tools' icons, the Lantern's among them | [row](../../art/prompts.md#icons_items-row1) |
| `card_dimling` | S-058 | the Dimling's Bestiary card | [row](../../art/prompts.md#card_dimling) |
| `wall_rootwood_hd` | S-062 | packed earth and roots, the walls of Under the Roots and the Nook (+ `lo`) | [row](../../art/prompts.md#wall_rootwood_hd) |
| `wall_glowroot_hd` | S-062 | roots with gold veins, the walls of r5 and r9 (+ `lo`) | [row](../../art/prompts.md#wall_glowroot_hd) |
| `decal_glowbud_door` | S-062 | the bud door's painted face | [row](../../art/prompts.md#decal_glowbud_door) |
| `portrait_rollo` | S-062 | Sir Rollo's face in the dialogue box | [row](../../art/prompts.md#portrait_rollo) |
| `docs/art/ref/boss_rollo.webp` | S-062 | Sir Rollo's turnaround sheet, the reference for `boss_rollo` | [row](../../art/prompts.md#ref-boss_rollo) |
| `card_boss_rollo` | S-062 | his Bestiary card and his plushie's picture | [row](../../art/prompts.md#card_boss_rollo) |
| `load_under_roots` | S-062 | the loading card (+ `lo`) | [row](../../art/prompts.md#load_under_roots) |
| `fx_drip` | S-062 | the falling drop and its gold ring, eight frames | [row](../../art/prompts.md#fx_drip) |
