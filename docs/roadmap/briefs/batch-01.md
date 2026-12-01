# Owner GLB briefs · batch 01 (M01-M02: Act I deepened)

This batch holds the briefs for the nine models that M01-M02 (S-004, S-009, S-011 and S-013) build in code and that
have no painted GLB yet: Grumble's night-lights, Pinch's spyglass, Frostbun's scarf and snow cradle, the Great Tree's
seed bough, the glow-moss and the warm spring of the healed regions, and the thornvine ring with its gem pouch. Each
brief is a copy of the [ART BRIEF template](../bible/art-audio.md#brief-template). Its look comes from the atlas-home
section named in the brief, or from the S-013 PR for the pouch. "Code fallback", "Named nodes", "Poly budget" and the
code version's measured size were read from the shipped code. Triangle counts were measured with a `bun` script over
the built geometry, without the outline hull.

**How to use a brief**

1. Generate a turnaround sheet from the **Image prompt**: the preamble of [art-audio §1.1](../bible/art-audio.md#preamble),
   then the `sheet` suffix of [§1.2](../bible/art-audio.md#kinds), then the subject quoted here. Then generate the model
   from the **3D prompt** with the 3D generator of your choice, using the sheet as reference.
2. Normalise it: `node tools/normalize_glb.mjs IN.glb assets/models/<key>.glb --tris <poly budget> [--yaw DEG]`.
   Use `--info` first to see its size and triangles, and `--yaw` if it does not face +Z.
3. Uncomment the `<key>` line in the `models` block of `assets/manifest.js`. The line already holds the key, the path
   and the `height`.
4. Load the game. Check the views named under **Acceptance**, and take a side-by-side screenshot with the code version.

**Rules**

- Pip's GLB (`hero`) is never re-briefed or replaced. Hood trims tint it.
- No brief names another game, studio or artist. Every 3D prompt ends with the template's fixed sentence.
- The keys are the manifest slots in `assets/manifest.js`. The [brief index](../bible/art-audio.md#brief-index) lists
  batch 01 under older names and heights (`prop_home_reason_rings`, `prop_home_spyglass`, `prop_home_snow_cradle`,
  `prop_home_bough_blossom`, `prop_home_thornvine`, `prop_home_glowmoss`). The slots below are the ones the code uses.

**What drops in with no code change, and what does not yet**

- `reason_nightlight`, `reason_spyglass`, `reason_scarf`, `reason_cradle`, `thornvine_ring` and `home_gem_pouch`: the
  code checks these slots (`js/scatter.js` `REASON_GLB` and `THORN_GLB`). A GLB in the slot replaces the code model.
- `tree_bough`, `heal_glowmoss` and `heal_spring`: the slots exist, commented, but nothing reads them yet.
  `Scenery.buildBoughs`, `buildSpring` (`js/scatter.js`) and `buildMoss` (`js/world-mod.js`) always build the code
  version. Uncommenting one of these slots changes nothing in the game until a small code step reads it. Their briefs
  are ready, so the models can be made now.
- `tools/normalize_glb.mjs` joins every mesh into one (`flatten()` and `join()`). A named node such as `scarf` does not
  survive it, so a GLB that needs one must be normalised another way, or it loses that motion (see `reason_scarf`).

---

### ART BRIEF: Grumble's night-light (`reason_nightlight`)

- **What and where:** a toadstool-shaped glass night-light for the little shroomlets, three in a row beside Grumble
  Shroom's Hollow sign in Whispering Woods; code version in S-004 (`js/props.js`, placed by `world.js` `placeReasons`).
- **Silhouette:** a thin twig stake with a short pale stem and a rounded half-dome cap on top; reads as "a tiny
  mushroom lamp" from 20 m. Shapes: cylinder stake, short cylinder stem, flattened half sphere.
- **Size:** 0.42 m tall × 0.22 m wide × 0.22 m deep (cap 0.22 m across; the code version measures 0.22 × 0.42 × 0.22 m
  above the ground); manifest `height: 0.42` (the GLB is normalised to 1 unit, the engine scales)
- **Palette:** cap glass unlit `#b9a6c8` (dusty lilac), cap glass lit `#ffd27a` (warm gold), stake `#8a5a32`, stem
  `#f4ead8` (outline `#3a2a20` is drawn by the engine; never paint it on)
- **Materials:** toon base; the cap is the unlit dusty lilac with no glow (the lit state, gold at `glow` 0.9 pulsing
  0.9-1.0 at 0.5 Hz, comes with side story 11, S-195); no transparency; one texture atlas ≤ 1024², no PBR maps, no
  normal map
- **Poly budget:** 120 tris (the code version: 100)
- **Pose / animation:** static, standing upright on its stake, facing +Z.
- **Named nodes:** none (one mesh; the code reads no node)
- **Code fallback:** `js/props.js:nightLightModel(lit)` (3 primitives: stake, stem, cap; 100 tris, the same for the unlit
  and lit variants)
- **Image prompt:** preamble + `sheet` + "A tiny toadstool-shaped glass night-light on a twig stake, made for very small
  mushroom children, a rounded lilac glass cap on a short cream stem, unlit and a little dusty. Palette: #b9a6c8 #f4ead8
  #8a5a32 #ffd27a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a tiny toadstool-shaped
  night-light, a rounded dusty lilac (#b9a6c8) glass half-dome cap 0.22 m across on a short cream (#f4ead8) stem, set on
  a thin brown (#8a5a32) twig stake pushed into the ground, 0.42 m tall in all, unlit. Original design. Single mesh,
  game-ready, under 120 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `reason_nightlight` at `height` 0.42; `tools/normalize_glb.mjs` passes; the in-page
  view at the `wp9` test "reason props by the arenas (S-004)" and the Woods arena view stay within draw-call and
  triangle budgets; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Pinch's spyglass (`reason_spyglass`)

- **What and where:** a brass spyglass on a wooden tripod on the gallery of Pinch's Lighthouse, Sunny Shores, pointing
  out to sea toward the reef; code version in S-004 (`js/props.js`, attached to the lighthouse by `placeReasons`).
- **Silhouette:** a three-leg tripod with a short brass tube lying across its head, tilted a little down toward the sea;
  reads as "a telescope on legs" from 20 m. Shapes: three thin boxes, a small box head, a tapered cylinder tube.
- **Size:** 0.7 m tall × 0.42 m wide × 0.63 m deep (tube 0.55 m long; the code version measures 0.42 × 0.71 × 0.63 m);
  manifest `height: 0.7` (the GLB is normalised to 1 unit, the engine scales)
- **Palette:** tube and eyepiece `#c9a14a` (brass), tripod legs and head `#6e4526` (wood), lens rim `#2a3a5a` (outline
  `#3a2a20` is drawn by the engine; never paint it on)
- **Materials:** toon base; brass painted, no specular; nothing emissive or transparent; one texture atlas ≤ 1024², no
  PBR maps, no normal map
- **Poly budget:** 160 tris (the code version: 136)
- **Pose / animation:** static; the tube points along +Z (the sea side) and dips 6° below level, the eyepiece toward −Z.
- **Named nodes:** none (one mesh; the code reads no node)
- **Code fallback:** `js/props.js:spyglassModel` (7 primitives: three legs, head, tube, lens rim, eyepiece; 136 tris)
- **Image prompt:** preamble + `sheet` + "A small brass spyglass on a wooden three-leg tripod, pointing out to sea and
  tilted slightly down, sea-weathered wood, a dark blue rim round the lens. Palette: #c9a14a #6e4526 #2a3a5a #d4f0fc."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small brass (#c9a14a) spyglass
  0.55 m long resting on a three-leg wooden (#6e4526) tripod 0.7 m tall, the tube tilted 6 degrees down toward the
  front, a dark blue (#2a3a5a) rim round the big lens end, a slim eyepiece at the back. Original design. Single mesh,
  game-ready, under 160 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `reason_spyglass` at `height` 0.7; `tools/normalize_glb.mjs` passes; the in-page view
  at the `wp9` test "reason props by the arenas (S-004)" and the Shores arena view stay within draw-call and triangle
  budgets; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Frostbun's scarf on a rock (`reason_scarf`)

- **What and where:** a tiny hand-knitted scarf draped over a knee-high snowy rock in Frostcap Peaks, about 20 m from
  Frostbun's arena; code version in S-004 (`js/props.js`, placed by `placeReasons`).
- **Silhouette:** a round grey rock with a snowy top and a striped strip of knitting folded over its crown, a pom-pom at
  each end; reads as "a scarf left on a rock" from 20 m. Shapes: a lumpy ball, a bent strip, two small balls.
- **Size:** 0.52 m tall above the ground × 0.71 m wide × 0.8 m deep (rock 0.7 m wide, scarf 1.1 m long along its fold;
  the code version's rock sinks 0.09 m into the ground); manifest `height: 0.45` (the GLB is normalised to 1 unit, the
  engine scales, so at this slot it comes out a little smaller than the code version)
- **Palette:** scarf `#9fdcff` (sky blue) with `#ffffff` stripes and pom-poms, rock `#a8a096`, snow cap `#f2f6fa`
  (outline `#3a2a20` is drawn by the engine; never paint it on)
- **Materials:** toon base; vertex colours or the atlas for the stripes; nothing emissive or transparent; one texture
  atlas ≤ 1024², no PBR maps, no normal map
- **Poly budget:** 220 tris (the code version: 220, rock 80 + scarf 140)
- **Pose / animation:** the rock rests on the ground, the scarf folded over it front to back (along Z); the code sways
  the scarf about the rock's crown (0.09 rad at 0.4 Hz) when the GLB has a node named `scarf`.
- **Named nodes:** `scarf` (the scarf and its pom-poms; `buildReasons` sways it if found). The normaliser joins it into
  the rock, so a single-mesh GLB from `tools/normalize_glb.mjs` works but its scarf stays still.
- **Code fallback:** `js/props.js:scarfRockModel` (4 primitives: rock, scarf strip, two pom-poms; 220 tris; built as
  `{ rock, scarf, pivot }` with the pivot at (0, 0.2, 0))
- **Image prompt:** preamble + `sheet` + "A tiny hand-knitted sky-blue scarf with white stripes and a pom-pom at each
  end, draped over a round knee-high grey rock with a little snow on top. Palette: #9fdcff #ffffff #a8a096 #f2f6fa."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a round knee-high grey (#a8a096)
  rock 0.7 m wide with a little snow (#f2f6fa) on top, a tiny hand-knitted sky-blue (#9fdcff) scarf with white (#ffffff)
  stripes folded over its crown from front to back, a white pom-pom hanging at each end. Original design. Single mesh,
  game-ready, under 220 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `reason_scarf` at `height` 0.45; `tools/normalize_glb.mjs` passes; the in-page view
  at the `wp9` test "reason props by the arenas (S-004)" and the Peaks arena view stay within draw-call and triangle
  budgets; the rock keeps its `solid: { r: 0.5 }` collider (set by `placeReasons`, not the model); side-by-side
  screenshot with the code version in the PR.

### ART BRIEF: Frostbun's snow cradle (`reason_cradle`)

- **What and where:** an oval nest of packed snow shaped like a cradle, with a hollow the size of a Starseed, in Frostcap
  Peaks near Frostbun's sign; code version in S-004 (`js/props.js`, placed by `placeReasons`, lying on its slope).
- **Silhouette:** a low oval ring of soft rounded snow walls round a shallow pale-blue hollow; reads as "a little snow
  bed" from 20 m. Shapes: a lathed oval ring and a flat disc.
- **Size:** 0.25 m tall × 1.4 m wide × 0.9 m deep (the code version measures 1.38 × 0.25 × 0.91 m); manifest
  `height: 0.25` (the GLB is normalised to 1 unit, the engine scales)
- **Palette:** snow tops `#f6faff`, snow in shade `#dde6ee`, hollow `#cfe8ff` (outline `#3a2a20` is drawn by the
  engine; never paint it on)
- **Materials:** toon snow; the hollow carries the star-shaped dip of `decal_snow_cradle` painted into its texture (the
  code puts that decal on a separate disc); nothing emissive or transparent; one texture atlas ≤ 1024², no PBR maps, no
  normal map
- **Poly budget:** 200 tris (the code version: 126, nest 112 + hollow 14)
- **Pose / animation:** static, lying flat on the origin with its long side along X; the engine tilts the whole group to
  the slope.
- **Named nodes:** none (one mesh; the code reads no node)
- **Code fallback:** `js/props.js:snowCradleModel` (2 primitives: a lathed oval nest and the hollow disc with UVs for the
  decal; 126 tris)
- **Image prompt:** preamble + `sheet` + "A little oval cradle shaped from packed snow, soft rounded walls, a small
  star-shaped hollow in the middle with a faint pale-blue shade. Palette: #f6faff #dde6ee #cfe8ff #9fdcff."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a little oval cradle of packed
  snow 1.4 m long, 0.9 m wide and 0.25 m tall, soft rounded walls in white (#f6faff) shading to cool grey-blue (#dde6ee),
  a shallow pale-blue (#cfe8ff) hollow in the middle with a small star-shaped dip. Original design. Single mesh,
  game-ready, under 200 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `reason_cradle` at `height` 0.25; `tools/normalize_glb.mjs` passes; the in-page view
  at the `wp9` test "reason props by the arenas (S-004)" and the Peaks arena view stay within draw-call and triangle
  budgets; it stays walk-over (no collider); side-by-side screenshot with the code version in the PR.

### ART BRIEF: Great Tree seed bough (`tree_bough`)

- **What and where:** one of the four seed boughs on the Great Tree in Sprout Village, a stout branch that blossoms when
  its Starseed is placed; code version in S-009 (`js/scatter.js` `Scenery.buildBoughs`).
- **Silhouette:** a stout branch that curves gently out and up and tapers toward its tip; reads as "a big branch
  reaching out of the crown" from 20 m. Shape: one tapered tube. The round puff at its end is not part of the GLB: 14
  camera-facing cards per bough (leaf, or `tree_blossom_cluster` once it blossoms) stay billboards.
- **Size:** 3.6 m long × 0.64 m thick at the base, tapering to 0.38 m (the code branch is 3.56 m long and rises 1.19 m
  from base to tip on the 19.8 m tree); manifest `height: 3.6` (the GLB is normalised to 1 unit, the engine scales).
  `height` scales the model's Y extent, so model the branch standing up along +Y with its base at the origin: then 3.6 m
  is its length, and the step that wires the slot tilts it into place.
- **Palette:** bark `#8a5a32` (the code version), bark highlights `#a8723e`, bark shadow `#6e4526`, moss touches
  `#5aa03a` (outline `#3a2a20` is drawn by the engine; never paint it on)
- **Materials:** toon bark; nothing emissive or transparent (the cards are alpha-tested billboards outside the GLB); one
  texture atlas ≤ 1024², no PBR maps, no normal map
- **Poly budget:** 300 tris per bough (the code version: 96 per bough, 384 for the four merged into one mesh)
- **Pose / animation:** static, straight up along +Y with a gentle S-curve; the engine places four of them round the
  crown. The cards, not the branch, play the blossom (scale 0 → 1 over 1.5 s).
- **Named nodes:** none (one mesh; the code reads no node)
- **Code fallback:** `js/scatter.js:Scenery.buildBoughs` (1 primitive per bough: a `TubeGeometry` of 8 × 6 segments
  through 3 points, tapered to 0.6; 96 tris per bough; four merged into one branch mesh with its outline, plus two
  `InstancedMesh` card sets of 56 cards; constants in `BOUGH` and `BOUGHS`)
- **Image prompt:** preamble + `sheet` + "One stout curving tree branch cut from a great old tree, warm brown bark with
  lighter ridges and a few soft moss touches, tapering toward a rounded tip. Palette: #8a5a32 #a8723e #6e4526 #5aa03a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: one stout tree branch 3.6 m long,
  standing straight up with a gentle S-curve, 0.64 m thick at the base tapering to a rounded tip 0.38 m thick, warm
  brown bark (#8a5a32) with lighter ridges (#a8723e), darker grooves (#6e4526) and a few soft moss touches (#5aa03a), no
  leaves and no flowers. Original design. Single mesh, game-ready, under 300 triangles, feet at the origin, facing
  forward, no base plate, no text."
- **Acceptance:** drops in through `tree_bough` at `height` 3.6 once a code step reads the slot (today nothing does);
  `tools/normalize_glb.mjs` passes; the in-page view at the `act1` test "budgets: the boughs add at most 4 main-pass draw
  calls to the four WP7 views" stays within draw-call and triangle budgets; side-by-side screenshot with the code
  version in the PR.

### ART BRIEF: Glow-moss cushion (`heal_glowmoss`)

- **What and where:** soft cushions of glowing moss that grow on Grumble's Crown, the giant mushroom of Whispering Woods,
  once the Woods Starseed is placed; code version in S-011 (`js/props.js`, placed by `js/world-mod.js` `buildMoss`).
- **Silhouette:** a flat rounded cushion of moss, thicker in the middle and thinning to its rim; reads as "a soft green
  pad" from 20 m. Shape: a flattened half sphere. The code builds 12 of them on the stem flare and under the cap rim;
  the GLB is one cushion.
- **Size:** 0.22 m tall × 1.1 m wide × 0.83 m deep for the biggest cushion (the code cushions are 0.4-1.1 m across, 0.2
  of their width thick and 0.75-0.8 of it deep); manifest `height: 1.1` (the GLB is normalised to 1 unit, the engine scales).
  The slot's 1.1 is the cushion's width, while `height` scales the Y extent, so the step that wires the slot sets it to
  the cushion's thickness or scales by width.
- **Palette:** moss `#7aa63a`, moss rim (darker) `#698f31`, glow `#9be86a`, spore dots `#fff3a0` (outline `#3a2a20` is
  drawn by the engine; never paint it on)
- **Materials:** toon base with emissive `#9be86a` at 0.3 by day and 0.8 at night (the engine sets the level); spore
  dots in vertex colour or the atlas; no transparency; one texture atlas ≤ 1024², no PBR maps, no normal map
- **Poly budget:** 50 tris per cushion, 600 for all 12 (the code version: 45 per cushion, 540 for the 12)
- **Pose / animation:** static, lying flat with its dome up; the engine turns each copy to the surface it sits on. The
  24 spore tufts (`card_fx_glowmoss` cards, two per cushion) stay billboards outside the GLB.
- **Named nodes:** none (one mesh; the code reads no node)
- **Code fallback:** `js/props.js:healMossModel(H)` (12 primitives: flattened half spheres of 9 × 3 segments; 540 tris
  in all, the same at every landmark height H)
- **Image prompt:** preamble + `sheet` + "A soft flat cushion of bright green glow-moss, thick in the middle and thinning
  to its rim, scattered with tiny luminous pale-yellow spores, softly glowing. Palette: #7aa63a #698f31 #9be86a #fff3a0."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: one flat cushion of soft moss 1.1
  m across, 0.83 m deep and 0.22 m thick, a gentle dome thinning to its rim, green (#7aa63a) darkening to (#698f31) at
  the edge, a soft green glow (#9be86a) and tiny pale-yellow (#fff3a0) spore dots on top. Original design. Single mesh,
  game-ready, under 50 triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `heal_glowmoss` at the `height` its wiring step sets (today nothing reads the slot);
  `tools/normalize_glb.mjs` passes; the in-page view at the `act1` test "budgets: the Woods arena, Peaks arena and Peaks
  Summit views with every region healed stay ≤ 200 main-pass calls (S-011)" stays within draw-call and triangle
  budgets; side-by-side screenshot with the code version in the PR.

### ART BRIEF: Warm spring (`heal_spring`)

- **What and where:** a small steaming warm pool in the snow of Frostcap Peaks that appears once the Frost Starseed is
  placed; code version in S-011 (`js/props.js`, placed by `js/scatter.js` `buildSpring`).
- **Silhouette:** a round shallow pool ringed by dark wet stones, with tiny crocuses poking out just beyond them; reads
  as "a little hot pool" from 20 m. Shapes: a flat disc, seven lumpy stones, six small cups on stalks.
- **Size:** 0.32 m tall × 3.73 m wide × 3.39 m deep (pool r 1.2 m, stones round r 1.4 m, crocuses out to r 1.9 m; the
  code version measures 3.73 × 0.32 × 3.39 m above the ground); manifest `height: 0.4` (the GLB is normalised to 1
  unit, the engine scales)
- **Palette:** water `#46dcd2` at the rim to `#1b86c8` in the middle (the shipped water colours), stones `#5a5a66`,
  crocuses `#c9a6ff` and `#fff3a0`, stalks `#6aae3a` (outline `#3a2a20` is drawn by the engine; never paint it on)
- **Materials:** toon base; the water a faint emissive (`glow` 0.15), the crocus cups 0.1; no transparency (the water is
  an opaque disc); one texture atlas ≤ 1024², no PBR maps, no normal map
- **Poly budget:** 400 tris (the code version: 336)
- **Pose / animation:** static, lying on the origin; the engine tilts it to the slope and grows it in (scale 0 → 1 over
  1.5 s). The steam (24 puffs, `springSteam()` in `js/scatter.js`) stays separate, outside the GLB.
- **Named nodes:** none (one mesh; the code reads no node)
- **Code fallback:** `js/props.js:healSpringModel` (20 primitives: the water disc, 7 rim stones, 6 crocus stalks and 6
  cups; 336 tris)
- **Image prompt:** preamble + `sheet` + "A small round steaming warm spring in the snow, turquoise water, wet dark rim
  stones, tiny purple and pale-yellow crocuses poking through the melting snow round it. Palette: #46dcd2 #5a5a66
  #c9a6ff #fff3a0."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a small round warm pool 2.4 m
  across of turquoise water (#46dcd2) deepening to blue (#1b86c8) in the middle, ringed by seven dark wet stones
  (#5a5a66), six tiny crocuses in lilac (#c9a6ff) and pale yellow (#fff3a0) on green stalks (#6aae3a) just outside the
  stones, everything low and flat. Original design. Single mesh, game-ready, under 400 triangles, feet at the origin,
  facing forward, no base plate, no text."
- **Acceptance:** drops in through `heal_spring` at `height` 0.4 once a code step reads the slot (today nothing does);
  `tools/normalize_glb.mjs` passes; the in-page view at the `act1` test "budgets: the Woods arena, Peaks arena and Peaks
  Summit views with every region healed stay ≤ 200 main-pass calls (S-011)" stays within draw-call and triangle
  budgets; Pip can still wade into it (the engine's walkable disc, not the model); side-by-side screenshot with the code
  version in the PR.

### ART BRIEF: Thornvine ring (`thornvine_ring`)

- **What and where:** a knee-high closed ring of twisting purple bramble that guards a small gem cache, four of them on
  the home island; the Shiny Sword cuts it; code version in S-013 (`js/props.js`, placed by `world.js` `placeThorns`).
  The same prop is the thornvine gate in every later land.
- **Silhouette:** a low ring of crossing arched vines with curled thorns and a few dusky flowers, closed all round;
  reads as "a ring of brambles" from 20 m. Shapes: 18 arched tubes, small cones, small diamonds.
- **Size:** 1.1 m tall × 3.6 m wide × 3.57 m deep (inside the 1.9 m collider; the code version measures 3.6 × 1.1 × 3.57 m
  above the ground); manifest `height: 1.1` (the GLB is normalised to 1 unit, the engine scales)
- **Palette:** stems `#5a2a6a`, thorns `#b05ab8`, flowers `#e8a8f0`, leaves `#3a6a2a` (outline `#3a2a20` is drawn by the
  engine; never paint it on)
- **Materials:** toon base; the flowers a faint emissive (`glow` 0.15); no transparency; one texture atlas ≤ 1024², no
  PBR maps, no normal map
- **Poly budget:** 700 tris (the code version: 608)
- **Pose / animation:** standing on the origin, centred; it must survive the engine's wither (the whole ring scales Y
  1 → 0 over 0.6 s when cut). The code version sways 0.02 m in the wind through its material, which a GLB does not get.
- **Named nodes:** none (one mesh; the code reads no node)
- **Code fallback:** `js/props.js:thornRingModel` (43 primitives: 18 tube arcs, 12 cone thorns, 5 flowers, 8 leaves;
  608 tris)
- **Image prompt:** preamble + `sheet` + "A knee-high ring of twisting purple bramble, closed all round, crossing arched
  vines with curly thorns, a few dusky pink flowers and small dark leaves, magical but friendly. Palette: #5a2a6a
  #b05ab8 #e8a8f0 #3a6a2a."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a closed ring of twisting bramble
  3.6 m across and 1.1 m tall, arched purple vines (#5a2a6a) crossing in and out, curled soft thorns (#b05ab8) leaning
  outward, five dusky pink flowers (#e8a8f0) on the arches and small dark green leaves (#3a6a2a), an empty clear circle
  in the middle. Original design. Single mesh, game-ready, under 700 triangles, feet at the origin, facing forward, no
  base plate, no text."
- **Acceptance:** drops in through `thornvine_ring` at `height` 1.1; `tools/normalize_glb.mjs` passes; the in-page view
  at the `act1` test "budgets: the thornvine rings in the Woods and Shores views (paths and arenas) stay ≤ 200 main-pass
  calls, ≤ 4 added (S-013)" stays within draw-call and triangle budgets; the ring keeps its `solid: { r: 1.9 }` collider
  (set by `placeThorns`, not the model); side-by-side screenshot with the code version in the PR.

### ART BRIEF: Gem pouch on a stump (`home_gem_pouch`)

- **What and where:** the cache inside each thornvine ring, a small tied cloth gem pouch on a tree stump with one
  pale-blue gem peeking out (`[E] Open · Gem pouch`, 15 gems); code version in S-013 (`js/props.js`, placed at the
  ring's centre by `js/scatter.js` `buildThorns`).
- **Silhouette:** a short stump with a round cloth bag on top, gathered at the neck with a frill; reads as "a little bag
  on a stump" from 20 m. Shapes: a lathed stump, a squashed sphere, a short cylinder neck, a frill cone, a gem.
- **Size:** 0.58 m tall × 0.71 m wide × 0.71 m deep (stump 0.33 m tall, pouch body r 0.115 m; the code version measures
  0.71 × 0.58 × 0.71 m above the ground); manifest `height: 0.5` (the GLB is normalised to 1 unit, the engine scales, so
  at this slot it comes out about 14 % smaller than the code version)
- **Palette:** cloth `#c98b4b`, drawstring `#7a4a2e`, gem `#8ff0e8`, stump bark `#8a5a32`, stump top `#e8b878` with
  rings `#c48a50` (outline `#3a2a20` is drawn by the engine; never paint it on)
- **Materials:** toon base; the gem emissive `#8ff0e8` at `glow` 0.6; no transparency; one texture atlas ≤ 1024², no
  PBR maps, no normal map
- **Poly budget:** 1,400 tris for the pouch and stump together, the pouch's own parts ≤ 300 (the code version: 1,348
  closed, of which the shipped stump is 1,136 and the pouch 212; open 1,364)
- **Pose / animation:** static, standing on the origin; the engine turns it to a yaw taken from its position. The closed state only: the
  code swaps to its own open model (flap folded back, three gems showing) only when it built both, so with a GLB in the
  slot the pouch looks closed after it is opened.
- **Named nodes:** none (one mesh; the code reads no node)
- **Code fallback:** `js/props.js:gemPouchModel(open)` (13 primitives closed: the 8 of the shipped stump plus body, neck,
  frill, drawstring and gem tip; 1,348 tris. 15 primitives open; 1,364 tris)
- **Image prompt:** preamble + `sheet` + "A small tied cloth gem pouch sitting on a short tree stump, the drawstring
  gathered with a little frill on top, one pale-blue gem peeking out. Palette: #c98b4b #7a4a2e #8ff0e8 #8a5a32."
- **3D prompt:** "Stylised low-poly toy prop, soft rounded forms, hand-painted texture: a short tree stump 0.33 m tall
  with brown bark (#8a5a32) and a pale cut top (#e8b878) showing rings (#c48a50), a small round tied cloth pouch
  (#c98b4b) sitting on it, gathered at the neck by a drawstring (#7a4a2e) with a little frill above the knot, one
  pale-blue gem (#8ff0e8) peeking out, 0.5 m tall in all. Original design. Single mesh, game-ready, under 1400
  triangles, feet at the origin, facing forward, no base plate, no text."
- **Acceptance:** drops in through `home_gem_pouch` at `height` 0.5; `tools/normalize_glb.mjs` passes; the in-page view
  at the `act1` test "budgets: the thornvine rings in the Woods and Shores views (paths and arenas) stay ≤ 200 main-pass
  calls, ≤ 4 added (S-013)" stays within draw-call and triangle budgets; `[E] Open · Gem pouch` still works (the
  interactable is set by the engine, not the model); side-by-side screenshot with the code version in the PR.

---

## Images already generated in M01-M02

These are done, not briefs. Each links to its row in the [prompt log](../../art/prompts.md).

| Key | Step | What | Prompt log |
|---|---|---|---|
| `reason_tally` | S-004 | the chalk tally on the lighthouse door | [row](../../art/prompts.md#reason_tally) |
| `decal_snow_cradle` | S-004 | the hollow of Frostbun's snow cradle, seen from above | [row](../../art/prompts.md#decal_snow_cradle) |
| `tree_blossom_cluster` | S-009 | the blossom card of the Great Tree's seed boughs | [row](../../art/prompts.md#tree_blossom_cluster) |
| `card_fx_glowmoss` | S-011 | the spore tuft card on the glow-moss | not generated yet: S-011 shipped its canvas fallback in `js/world-mod.js` `buildMoss`, so it has no row |
