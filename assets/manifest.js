// Asset manifest — maps sprite/texture keys to files.
// Owned by the art pipeline (tools/*.py). The engine must tolerate any key
// being absent (draw a fallback) so the game always runs.
//
// sprites:  transparent PNGs, tightly trimmed (2px pad), bottom edge = feet/ground contact.
//           Optional animation strips: { src, frames, fps } — a horizontal strip of equal-width frames.
// textures: seamless tiles (THREE textures, repeat). `<name>_hd` = 1024² version, loaded after the title; its `lo`
//           (512²) is used on phones / low quality. `atlas` = JSON of named cells { cells: { name: {x,y,w,h} }, size }.
// billboards: transparent painted cards (THREE textures, clamped): sky sprites, foliage / grass cards, effects.
// ui:       full images used by the DOM (title art, icons, backdrops); only `title` and `eager` ones are preloaded. A loading card may have
//           `tall`, the same painting for an upright screen, or `at`, the place across it such a screen looks at ('0%' left, '100%' right).
// models:   GLB files normalised to origin bottom-centre (feet), facing +Z, exactly 1 unit tall.
//           { src, height } — height = in-game size in metres (scale uniformly by it).
// realm:    any entry may carry realm: '<realmId>' (S-029): its file lives under assets/realms/<realmId>/ and ships in
//           that realm's PWA bundle (cached when the player first finds the way there, not at install). The engine
//           loads it when the realm is entered (Assets.loadRealm) and frees it when the realm leaves the resident set.
// precache: false (S-087): the entry's files are not in the game's first download (tools/build-pages.mjs); the browser
//           fetches them if they are ever asked for. For a spare that shows only when other art fails, and for art no code
//           asks for yet: whoever starts to use one takes the tag off (tests/assets.test.js holds the list).
window.ASSET_MANIFEST = {
  sprites: {
    bat: { src: 'assets/sprites/bat.png' },
    bee: { src: 'assets/sprites/bee.png' },
    boss_crab: { src: 'assets/sprites/boss_crab.png' },
    boss_frost: { src: 'assets/sprites/boss_frost.png' },
    boss_shroom: { src: 'assets/sprites/boss_shroom.png' },
    coin: { src: 'assets/sprites/coin.png' },
    crab: { src: 'assets/sprites/crab.png' },
    heart: { src: 'assets/sprites/heart.png' },
    heart_container: { src: 'assets/sprites/heart_container.png' },
    heart_empty: { src: 'assets/sprites/heart_empty.png' },
    mushroom: { src: 'assets/sprites/mushroom.png' },
    npc_bunny: { src: 'assets/sprites/npc_bunny.png' },
    npc_cat: { src: 'assets/sprites/npc_cat.png' },
    npc_frog: { src: 'assets/sprites/npc_frog.png' },
    npc_mole: { src: 'assets/sprites/npc_mole.png' },
    npc_owl: { src: 'assets/sprites/npc_owl.png' },
    npc_turtle: { src: 'assets/sprites/npc_turtle.png' },
    potion: { src: 'assets/sprites/potion.png' },
    seed_forest: { src: 'assets/sprites/seed_forest.png' },
    seed_frost: { src: 'assets/sprites/seed_frost.png' },
    seed_sea: { src: 'assets/sprites/seed_sea.png' },
    shell_deco: { src: 'assets/sprites/shell_deco.png' },
    slime: { src: 'assets/sprites/slime.png' },
    snowpuff: { src: 'assets/sprites/snowpuff.png' },
    sword_shiny: { src: 'assets/sprites/sword_shiny.png' },
    sword_wood: { src: 'assets/sprites/sword_wood.png' },
  },
  textures: {
    // the eight first tiles: each key boots on its _hd key's lo file (js/assets.js BOOT_LO); these load only when that one fails
    grass: { src: 'assets/textures/grass.png', precache: false },
    forest: { src: 'assets/textures/forest.png', precache: false },
    meadow: { src: 'assets/textures/meadow.png', precache: false },
    sand: { src: 'assets/textures/sand.png', precache: false },
    snow: { src: 'assets/textures/snow.png', precache: false },
    dirt: { src: 'assets/textures/dirt.png', precache: false },
    water: { src: 'assets/textures/water.png', precache: false },
    rock: { src: 'assets/textures/rock.png', precache: false },
    grass_hd: { src: 'assets/textures/grass_hd.ktx2', lo: 'assets/textures/grass_hd_lo.ktx2', avg: [0.15073, 0.39122, 0.03789] },
    forest_hd: { src: 'assets/textures/forest_hd.ktx2', lo: 'assets/textures/forest_hd_lo.ktx2', avg: [0.04928, 0.10402, 0.00846] },
    meadow_hd: { src: 'assets/textures/meadow_hd.ktx2', lo: 'assets/textures/meadow_hd_lo.ktx2', avg: [0.37225, 0.55454, 0.12129] },
    sand_hd: { src: 'assets/textures/sand_hd.ktx2', lo: 'assets/textures/sand_hd_lo.ktx2', avg: [0.94585, 0.53318, 0.12767] },
    snow_hd: { src: 'assets/textures/snow_hd.ktx2', lo: 'assets/textures/snow_hd_lo.ktx2', avg: [0.7477, 0.83083, 0.95649] },
    dirt_hd: { src: 'assets/textures/dirt_hd.ktx2', lo: 'assets/textures/dirt_hd_lo.ktx2', avg: [0.47023, 0.17894, 0.0681] },
    rock_hd: { src: 'assets/textures/rock_hd.ktx2', lo: 'assets/textures/rock_hd_lo.ktx2', avg: [0.42388, 0.28794, 0.19851] },
    water_hd: { src: 'assets/textures/water_hd.jpg', lo: 'assets/textures/water_hd_lo.jpg' },
    cobble_hd: { src: 'assets/textures/cobble_hd.ktx2', lo: 'assets/textures/cobble_hd_lo.ktx2', avg: [0.79218, 0.54549, 0.38144] },
    planks_hd: { src: 'assets/textures/planks_hd.jpg', lo: 'assets/textures/planks_hd_lo.jpg' },
    cliff_hd: { src: 'assets/textures/cliff_hd.ktx2', lo: 'assets/textures/cliff_hd_lo.ktx2', avg: [0.43986, 0.28732, 0.19399] },
    // S-051 the interior kit's wall and floor sets (seamless, one repeat per 2 m; js/props-interior.js)
    wall_stone_hd: { src: 'assets/textures/wall_stone_hd.webp', lo: 'assets/textures/wall_stone_hd_lo.webp' },
    wall_brick_hd: { src: 'assets/textures/wall_brick_hd.webp', lo: 'assets/textures/wall_brick_hd_lo.webp' },
    wall_moss_hd: { src: 'assets/textures/wall_moss_hd.webp', lo: 'assets/textures/wall_moss_hd_lo.webp' },
    // first-person conversion art (see docs/ARCHITECTURE.md §14 for the loader rules)
    stars: { src: 'assets/textures/stars.webp', deferred: true },                                  // seamless RGBA star field (night dome)
    fx_atlas: { src: 'assets/textures/fx_atlas.webp', lo: 'assets/textures/fx_atlas_lo.webp', atlas: 'assets/textures/fx_atlas.json', loAtlas: 'assets/textures/fx_atlas_lo.json', wrap: 'clamp', deferred: true },
    fx_foam: { src: 'assets/textures/fx_foam.webp', deferred: true },                              // seamless white foam lace (shoreline)
    interiors: { src: 'assets/textures/interiors.jpg', atlas: 'assets/textures/interiors.json', wrap: 'clamp', deferred: true },   // 2×2 room cards behind windows
    prop_home_hoots_board: { src: 'assets/textures/prop_home_hoots_board.webp', wrap: 'clamp', deferred: true },   // S-076 the cork of Hoot's Board: read by a canvas (js/vista-models.js), never uploaded itself
    surf_detail: { src: 'assets/textures/surf_detail.jpg', atlas: 'assets/textures/surf_detail.json', deferred: true, srgb: false }, // 6 greyscale 512² detail layers in a vertical strip (each tiles alone)
    // realm bundles (S-029)
    sandbox_lilac_hd: { src: 'assets/realms/sandbox/sandbox_lilac_hd.ktx2', avg: [0.5475, 0.45133, 0.8402], realm: 'sandbox' },   // debug only: the sandbox's slot-0 ground (procedural, docs/art/prompts.md); fallback home's grass_hd
    // S-062 Under the Roots' bundle (js/realms/index.js REALMS.nook uses it too): the kit's root walls; the second one's gold veins glow
    floor_earth_hd: { src: 'assets/realms/under_roots/floor_earth_hd.webp', lo: 'assets/realms/under_roots/floor_earth_hd_lo.webp', realm: 'under_roots' },
    wall_rootwood_hd: { src: 'assets/realms/under_roots/wall_rootwood_hd.webp', lo: 'assets/realms/under_roots/wall_rootwood_hd_lo.webp', realm: 'under_roots' },
    wall_glowroot_hd: { src: 'assets/realms/under_roots/wall_glowroot_hd.webp', lo: 'assets/realms/under_roots/wall_glowroot_hd_lo.webp', realm: 'under_roots' },
    // S-085 Duskwick's ground: the seven splat layers in slot order and the cliff (fallback: home's layer of the slot, tinted: js/layer-tint.js)
    duskwick_palmgrass_hd: { src: 'assets/realms/duskwick/duskwick_palmgrass_hd.webp', lo: 'assets/realms/duskwick/duskwick_palmgrass_hd_lo.webp', realm: 'duskwick' },
    duskwick_jungle_hd: { src: 'assets/realms/duskwick/duskwick_jungle_hd.webp', lo: 'assets/realms/duskwick/duskwick_jungle_hd_lo.webp', realm: 'duskwick' },
    duskwick_blossom_hd: { src: 'assets/realms/duskwick/duskwick_blossom_hd.webp', lo: 'assets/realms/duskwick/duskwick_blossom_hd_lo.webp', realm: 'duskwick' },
    duskwick_goldsand_hd: { src: 'assets/realms/duskwick/duskwick_goldsand_hd.webp', lo: 'assets/realms/duskwick/duskwick_goldsand_hd_lo.webp', realm: 'duskwick' },
    duskwick_coral_hd: { src: 'assets/realms/duskwick/duskwick_coral_hd.webp', lo: 'assets/realms/duskwick/duskwick_coral_hd_lo.webp', realm: 'duskwick' },
    duskwick_redearth_hd: { src: 'assets/realms/duskwick/duskwick_redearth_hd.webp', lo: 'assets/realms/duskwick/duskwick_redearth_hd_lo.webp', realm: 'duskwick' },
    duskwick_basalt_hd: { src: 'assets/realms/duskwick/duskwick_basalt_hd.webp', lo: 'assets/realms/duskwick/duskwick_basalt_hd_lo.webp', realm: 'duskwick' },
    duskwick_cliff_hd: { src: 'assets/realms/duskwick/duskwick_cliff_hd.webp', lo: 'assets/realms/duskwick/duskwick_cliff_hd_lo.webp', realm: 'duskwick' },
  },
  // billboards: transparent painted cards loaded as clamped, mip-mapped sRGB textures (sky, foliage, effects).
  billboards: {
    cloud_a: { src: 'assets/sprites/cloud_a.webp', deferred: true },
    cloud_b: { src: 'assets/sprites/cloud_b.webp', deferred: true },
    cloud_c: { src: 'assets/sprites/cloud_c.webp', deferred: true },
    cloud_d: { src: 'assets/sprites/cloud_d.webp', deferred: true },
    cloud_e: { src: 'assets/sprites/cloud_e.webp', deferred: true },
    cloud_f: { src: 'assets/sprites/cloud_f.webp', deferred: true },
    horizon_isle_a: { src: 'assets/sprites/horizon_isle_a.webp', deferred: true },
    horizon_isle_b: { src: 'assets/sprites/horizon_isle_b.webp', deferred: true },
    horizon_isle_c: { src: 'assets/sprites/horizon_isle_c.webp', deferred: true },
    horizon_isle_d: { src: 'assets/sprites/horizon_isle_d.webp', deferred: true },
    horizon_isle_e: { src: 'assets/sprites/horizon_isle_e.webp', deferred: true },   // S-064: Kettle Isle
    horizon_isle_f: { src: 'assets/sprites/horizon_isle_f.webp', deferred: true },   // S-064: Saltglass Flats
    horizon_home: { src: 'assets/sprites/horizon_home.webp', deferred: true },   // S-091: Starseed Isle and the Great Tree, from the other isles (js/sky-home.js SKY_TABLES)
    horizon_window: { src: 'assets/sprites/horizon_window.webp', deferred: true },   // S-064: the glow of a lit window on the isles, additive
    boat_far: { src: 'assets/sprites/boat_far.webp', deferred: true },             // S-066: the Dandelion coming home, far out (js/scene-fx.js)
    fx_streak: { src: 'assets/sprites/fx_streak.webp', deferred: true },           // S-066: a stolen light flying up, its head on top, additive (js/scene-fx.js)
    sun: { src: 'assets/sprites/sun.webp', deferred: true },
    moon: { src: 'assets/sprites/moon.webp', deferred: true },
    sky_isle: { src: 'assets/sprites/sky_isle.webp', deferred: true },
    grass_cards: { src: 'assets/sprites/grass_cards.webp', atlas: 'assets/sprites/grass_cards.json' },     // cells: short, airy, clover, seed_heads (bottom-aligned)
    deco_cards: { src: 'assets/sprites/deco_cards.webp', atlas: 'assets/sprites/deco_cards.json' },
    flower_cards: { src: 'assets/sprites/flower_cards.webp', atlas: 'assets/sprites/flower_cards.json' },  // cells: daisies, cosmos, forget_me_nots, buttercups
    gt_foliage_card: { src: 'assets/sprites/gt_foliage_card.webp' },
    gt_foliage_card_b: { src: 'assets/sprites/gt_foliage_card_b.webp' },
    fx_slash_swoosh: { src: 'assets/sprites/fx_slash_swoosh.webp', deferred: true },   // white crescent, bright head on the right
    fx_raysburst: { src: 'assets/sprites/fx_raysburst.webp', deferred: true },         // additive rays behind a held-up item
    fx_footprint: { src: 'assets/sprites/fx_footprint.webp' },
    fx_crack: { src: 'assets/sprites/fx_crack.webp' },
    reason_tally: { src: 'assets/sprites/reason_tally.webp', deferred: true },             // S-004: the chalk tally on the lighthouse door (drawn on a 0.5 × 0.7 m quad: authored 1.4× wide)
    decal_snow_cradle: { src: 'assets/sprites/decal_snow_cradle.webp' },   // S-004: the hollow of Frostbun's snow cradle (seen from above)
    tree_blossom_cluster: { src: 'assets/sprites/tree_blossom_cluster.webp', deferred: true },   // S-009: the blossom card of the Great Tree's seed boughs
    card_fx_torchflame: { src: 'assets/sprites/card_fx_torchflame.webp', frames: 6, fps: 10 },   // S-051: the torch flame, six 128 × 256 frames in a row
    card_fx_zpuff: { src: 'assets/sprites/card_fx_zpuff.webp' },   // S-086b: the puff over a Sleeping Acorn as it snores (js/acorns-mod.js), 128²; core: every land has them
    decal_plate: { src: 'assets/sprites/decal_plate.webp' },   // S-051: the pressure plate's top (seen from above)
    lh_window: { src: 'assets/sprites/lh_window.webp' },
    lh_window_night: { src: 'assets/sprites/lh_window_night.webp' },
    nook_window: { src: 'assets/realms/under_roots/nook_window.webp', realm: 'under_roots' },   // S-056b: the Woods path through the Nook's knot-hole windows (a round card); with the walls the Nook wears (S-087)
    nook_window_night: { src: 'assets/realms/under_roots/nook_window_night.webp', realm: 'under_roots' },   // ... by night; with the walls the Nook wears (S-087)
    decal_glowbud_door: { src: 'assets/realms/under_roots/decal_glowbud_door.webp', realm: 'under_roots' },   // S-062: the glowbud door's painted face (fallback: the code bud)
    fx_drip: { src: 'assets/realms/under_roots/fx_drip.webp', frames: 8, fps: 12, realm: 'under_roots' },     // S-062: a drop falling (5 frames), its gold ring (3), 64² each
    // S-085 Duskwick's cards: its grass and flowers (js/perf/grass.js, by the palette's `cards`), the glow on the lagoon at night, the moths of its
    // evenings, the steam of the hot pools and the Chimneys (js/realms/air-cards.js), a string of moth lanterns, one branch of the Old Fan (S-084b)
    duskwick_card_palmfrond: { src: 'assets/realms/duskwick/duskwick_card_palmfrond.webp', atlas: 'assets/realms/duskwick/duskwick_card_palmfrond.json', realm: 'duskwick' },   // cells: sprout, frond, beachgrass, coralflower (bottom-aligned)
    duskwick_card_lagoonglow: { src: 'assets/realms/duskwick/duskwick_card_lagoonglow.webp', realm: 'duskwick' },
    duskwick_card_moth: { src: 'assets/realms/duskwick/duskwick_card_moth.webp', frames: 4, fps: 8, realm: 'duskwick' },
    duskwick_card_steam: { src: 'assets/realms/duskwick/duskwick_card_steam.webp', realm: 'duskwick' },
    duskwick_card_lantern_string: { src: 'assets/realms/duskwick/duskwick_card_lantern_string.webp', realm: 'duskwick' },
    duskwick_fan_card: { src: 'assets/realms/duskwick/duskwick_fan_card.webp', realm: 'duskwick' },
    kit_spiral: { src: 'assets/sprites/kit_spiral.webp', lo: 'assets/sprites/kit_spiral_lo.webp', deferred: true },   // S-082a: the Lamplighters' Spiral, a carved groove of gold in pale stone (js/kit-mod.js)
    fx_beacon_glow: { src: 'assets/sprites/fx_beacon_glow.webp', deferred: true },         // S-082a: a lamp's round glow (additive)
    fx_mote_glow: { src: 'assets/sprites/fx_mote_glow.webp', deferred: true },             // S-090: the glow behind a Starkin and his pool on the ground (additive)
    // prop_sled_board: { src: 'assets/sprites/prop_sled_board.webp' },   // S-158a: the painted slate of the Sledding Times board; fallback: drawn (js/sled/models.js)
  },
  models: {
    hero: { src: 'assets/models/hero.glb', height: 1.0 },
    kit_projectiles: { src: 'assets/models/kit_projectiles.glb' },
    kit_rollo: { src: 'assets/models/kit_rollo.glb' },
    kit_pip: { src: 'assets/models/kit_pip.glb' },   // fitted embroidery, bracers and both sword tiers in each camera
    kit_wardrobe: { src: 'assets/models/kit_wardrobe.glb' },
    kit_mote: { src: 'assets/models/kit_mote.glb' },
    boss_shroom: { src: 'assets/models/boss_shroom.glb', height: 3.2, deferred: true },
    boss_crab: { src: 'assets/models/boss_crab.glb', height: 2.6, deferred: true },
    boss_frost: { src: 'assets/models/boss_frost.glb', height: 3.4, deferred: true },
    great_tree: { src: 'assets/models/great_tree.glb', height: 9.0 },
    great_tree_bloom: { src: 'assets/models/great_tree_bloom.glb', height: 9.5, deferred: true },
    npc_turtle: { src: 'assets/models/npc_turtle.glb', height: 1.15 },
    npc_cat: { src: 'assets/models/npc_cat.glb', height: 1.1 },
    // npc_nell: { src: 'assets/models/npc_nell.glb', height: 1.35 },   // S-068a: built in code until then (js/models.js birdDef)
    // npc_puddle: { src: 'assets/models/npc_puddle.glb', height: 0.12 },   // S-077: built in code until then (js/models.js frogDef)
    // npc_duck: { src: 'assets/models/npc_duck.glb', height: 0.5 },   // S-068b: the five of the Mayor's speech, built in code until then (js/models.js birdDef)
    // S-088, Wickhaven's moths: built in code until then (js/moth.js). One slot for every Wickling (js/content/folk.js `model`)
    kit_wickhaven: { src: 'assets/realms/duskwick/kit_wickhaven.glb', realm: 'duskwick' },
    kit_moths: { src: 'assets/realms/duskwick/kit_moths.glb', realm: 'duskwick' },
    kit_landmarks: { src: 'assets/realms/duskwick/kit_landmarks.glb', realm: 'duskwick' },
    kit_dusk_creatures: { src: 'assets/realms/duskwick/kit_dusk_creatures.glb', realm: 'duskwick' },
    // npc_wick: { src: 'assets/models/npc_wick.glb', height: 1.1 },
    // npc_flick: { src: 'assets/models/npc_flick.glb', height: 0.55 },
    // npc_kinako: { src: 'assets/models/npc_kinako.glb', height: 1.1 },   // S-092: built in code until then (js/cat.js)
    // npc_wickling: { src: 'assets/models/npc_wickling.glb', height: 0.75 },
    kit_npc_nell: { src: 'assets/models/kit_npc_nell.glb' },
    kit_npc_duck: { src: 'assets/models/kit_npc_duck.glb' },
    kit_npc_puddle: { src: 'assets/models/kit_npc_puddle.glb' },
    kit_npc_frog: { src: 'assets/models/kit_npc_frog.glb' },
    kit_npc_bunny: { src: 'assets/models/kit_npc_bunny.glb' },
    kit_npc_owl: { src: 'assets/models/kit_npc_owl.glb' },
    kit_npc_mole: { src: 'assets/models/kit_npc_mole.glb' },
    // Named prop meshes in local metres. The chest lids pivot at their back hinges.
    kit_plaza: { src: 'assets/models/kit_plaza.glb' },
    kit_village_planting: { src: 'assets/models/kit_village_planting.glb' },
    kit_cottages: { src: 'assets/models/kit_cottages.glb' },
    kit_village: { src: 'assets/models/kit_village.glb' },
    kit_starters_meadow: { src: 'assets/models/kit_starters_meadow.glb' },
    kit_starters_wild: { src: 'assets/models/kit_starters_wild.glb' },
    kit_shells: { src: 'assets/models/kit_shells.glb' },
    kit_woods: { src: 'assets/models/kit_woods.glb' },
    kit_hidden: { src: 'assets/models/kit_hidden.glb' },
    kit_dusk_keepsakes: { src: 'assets/models/kit_dusk_keepsakes.glb' },
    kit_item_gets: { src: 'assets/models/kit_item_gets.glb' },
    kit_hollow_prizes: { src: 'assets/models/kit_hollow_prizes.glb' },
    kit_peaks: { src: 'assets/models/kit_peaks.glb' },
    kit_gates: { src: 'assets/models/kit_gates.glb' },
    kit_boat: { src: 'assets/models/kit_boat.glb' },
    kit_sky_riders: { src: 'assets/models/kit_sky_riders.glb' },
    kit_lamplighter: { src: 'assets/models/kit_lamplighter.glb' },
    kit_lighthouse_room: { src: 'assets/models/kit_lighthouse_room.glb' },
    kit_lighthouse: { src: 'assets/models/kit_lighthouse.glb' },
    kit_sled: { src: 'assets/models/kit_sled.glb' },
    kit_cellar: { src: 'assets/models/kit_cellar.glb' },
    kit_grotto: { src: 'assets/models/kit_grotto.glb' },
    kit_stones: { src: 'assets/models/kit_stones.glb' },
    kit_chests_doors: { src: 'assets/models/kit_chests_doors.glb' },
    kit_nook: { src: 'assets/models/kit_nook.glb' },
    kit_glowbud: { src: 'assets/models/kit_glowbud.glb' },
    kit_puzzle_pieces: { src: 'assets/models/kit_puzzle_pieces.glb' },
    kit_cloudbell_play: { src: 'assets/models/kit_cloudbell_play.glb' },
    kit_dungeon_shell: { src: 'assets/models/kit_dungeon_shell.glb' },
    kit_root_rooms: { src: 'assets/models/kit_root_rooms.glb' },
    kit_treasures: { src: 'assets/models/kit_treasures.glb' },
    kit_cloudbell_isles: { src: 'assets/models/kit_cloudbell_isles.glb' },
    kit_chests: { src: 'assets/models/kit_chests.glb' },
    prop_home_well: { src: 'assets/models/prop_home_well.glb' },
    // S-004 reason props (code-built in js/props.js until a GLB from the ART BRIEF lands here):
    // reason_nightlight: { src: 'assets/models/reason_nightlight.glb', height: 0.42 },
    // reason_spyglass: { src: 'assets/models/reason_spyglass.glb', height: 0.7 },
    // reason_scarf: { src: 'assets/models/reason_scarf.glb', height: 0.45 },
    // reason_cradle: { src: 'assets/models/reason_cradle.glb', height: 0.25 },
    // S-068b Nell's boat (code-built in js/props.js dandelionModel until a GLB from the ART BRIEF in docs/roadmap/bible/systems.md #brief-boat lands here; in metres, its bow to +z, its waterline at y 0):
    // model_dandelion: { src: 'assets/models/dandelion.glb', height: 1 },
    // ... and her jetty, all of it in one model (code-built from js/props-kit.js by js/jetty-mod.js; height 1: in metres, its origin the root at sea level, the deck to +z):
    // home_jetty: { src: 'assets/models/home_jetty.glb', height: 1 },
    // S-158a the sled run (code-built in js/sled/models.js until a GLB from the ART BRIEF lands here):
    // prop_tea_tray: { src: 'assets/models/prop_tea_tray.glb', height: 0.09 },
    // prop_sled_flag: { src: 'assets/models/prop_sled_flag.glb', height: 1.8 },
    // S-009 seed bough (code-built in js/scatter.js buildBoughs until a GLB from the ART BRIEF lands here):
    // tree_bough: { src: 'assets/models/tree_bough.glb', height: 3.6 },
    // S-011 healed states (code-built in js/props.js healMossModel / healSpringModel until a GLB from the ART BRIEF in
    // docs/roadmap/bible/atlas-home.md #healed-states lands here):
    // heal_glowmoss: { src: 'assets/models/heal_glowmoss.glb', height: 1.1 },
    // heal_spring: { src: 'assets/models/heal_spring.glb', height: 0.4 },
    // S-013 thornvine (code-built in js/props.js thornRingModel / gemPouchModel until a GLB from the ART BRIEFs in
    // docs/roadmap/bible/atlas-home.md #placeThorns and the S-013 PR lands here; the ring keeps its 1.9 m collider):
    // thornvine_ring: { src: 'assets/models/thornvine_ring.glb', height: 1.1 },
    // home_gem_pouch: { src: 'assets/models/home_gem_pouch.glb', height: 0.5 },
    // S-051 the interior kit (code-built in js/props-interior.js <piece>Parts until a GLB from the ART BRIEF in
    // docs/roadmap/bible/dungeons.md#kit lands here). The briefs of every slot from here on: docs/roadmap/briefs/batch-02.md. A height other than
    // 1 is the piece's in-game height (a normalised GLB); height 1: the GLB is in metres in the piece's own frame, the box in its brief (S-063):
    // int_wall: { src: 'assets/models/int_wall.glb', height: 3.2 },
    // int_wall_corner: { src: 'assets/models/int_wall_corner.glb', height: 3.4 },
    // int_arch: { src: 'assets/models/int_arch.glb', height: 1 },
    // int_door_leaf: { src: 'assets/models/int_door_leaf.glb', height: 2.5 },
    // int_door_locked: { src: 'assets/models/int_door_locked.glb', height: 2.5 },
    // int_door_boss: { src: 'assets/models/int_door_boss.glb', height: 3.0 },
    // int_door_glowbud: { src: 'assets/models/int_door_glowbud.glb', height: 2.6 },
    // int_pillar: { src: 'assets/models/int_pillar.glb', height: 3.2 },
    // int_stairs: { src: 'assets/models/int_stairs.glb', height: 0.6 },
    // int_torch: { src: 'assets/models/int_torch.glb', height: 1 },
    // int_lantern_wall: { src: 'assets/models/int_lantern_wall.glb', height: 1 },
    // int_brazier: { src: 'assets/models/int_brazier.glb', height: 0.9 },
    // int_crate: { src: 'assets/models/int_crate.glb', height: 1.0 },
    // int_barrel: { src: 'assets/models/int_barrel.glb', height: 1.0 },
    // int_block: { src: 'assets/models/int_block.glb', height: 1.9 },
    // int_plate: { src: 'assets/models/int_plate.glb', height: 1 },
    // int_switch: { src: 'assets/models/int_switch.glb', height: 1.4 },
    // int_key_small: { src: 'assets/models/int_key_small.glb', height: 1 },
    // int_key_big: { src: 'assets/models/int_key_big.glb', height: 1 },
    // int_chest_small: { src: 'assets/models/int_chest_small.glb', height: 0.8 },
    // int_chest_big: { src: 'assets/models/int_chest_big.glb', height: 1.05 },
    // int_cracked_floor: { src: 'assets/models/int_cracked_floor.glb', height: 1 },
    // int_rubble: { src: 'assets/models/int_rubble.glb', height: 0.4 },
    // int_lever: { src: 'assets/models/int_lever.glb', height: 0.2 },   // the stone base (S-053: the arm is its own piece)
    // int_lever_arm: { src: 'assets/models/int_lever_arm.glb', height: 1 },   // the wooden arm, its origin at the pivot
    // int_sign: { src: 'assets/models/int_sign.glb', height: 2.3 },
    // int_pedestal_root: { src: 'assets/models/int_pedestal_root.glb', height: 0.8 },
    // int_stair_warp: { src: 'assets/models/int_stair_warp.glb', height: 1 },
    // S-059 the roots along the edge of a raised floor that takes a hop (js/props-interior.js ledgeParts): its origin the middle of the edge
    // on the lower floor, +z toward that floor
    // int_ledge: { src: 'assets/models/int_ledge.glb', height: 1 },
    // S-060 the dungeons' own pieces (js/props-dungeon.js; int_heartwood's ART BRIEF: docs/roadmap/bible/dungeons.md#d1): a hidden bridge's
    // 2 m tile along its +z and the root ends on its banks, a boss's floor grate, the heartwood knot (front +z), the root lift (back at -z)
    // int_bridge_root: { src: 'assets/models/int_bridge_root.glb', height: 1 },
    // int_bridge_stub: { src: 'assets/models/int_bridge_stub.glb', height: 1 },
    // int_pitplate: { src: 'assets/models/int_pitplate.glb', height: 1 },
    // int_heartwood: { src: 'assets/models/int_heartwood.glb', height: 2.2 },
    // int_root_lift: { src: 'assets/models/int_root_lift.glb', height: 1 },
    // int_root_stair: { src: 'assets/models/int_root_stair.glb', height: 1 },
    // S-060b the annexes' shared pieces, and Under the Roots' flip prop (its ART BRIEF: docs/roadmap/steps/M05-M08.md S-060b): a hatch's root
    // lid (its origin the hinge at its back edge, +z over the well), the steps up, a metre of floor pipe; the wheel's post and pipes, and
    // its rim (its origin its hub: it turns)
    // int_sealed_hatch: { src: 'assets/models/int_sealed_hatch.glb', height: 1 },
    // int_stair_up: { src: 'assets/models/int_stair_up.glb', height: 3.2 },
    // int_oil_pipe: { src: 'assets/models/int_oil_pipe.glb', height: 1 },
    // int_wick_wheel: { src: 'assets/models/int_wick_wheel.glb', height: 1 },
    // int_wick_rim: { src: 'assets/models/int_wick_rim.glb', height: 1.0 },
    // S-062 hanging roots (code-built in js/props-interior.js root_curtainParts): its origin on the ceiling, 2.5 m down
    // int_root_curtain: { src: 'assets/models/int_root_curtain.glb', height: 1 },
    // S-093 a wall tile only 1 m high, the post of a lantern that no wall holds, the roots across a floor tile no block slides over (code-built in js/props-dungeon.js LOOSE_PIECES; +z the way its lantern looks).
    // One wall GLB serves alone and in a run: its sides go straight up to a flat top, for a bevel at the tile's edge would be a notch at each joint
    // int_wall_low: { src: 'assets/models/int_wall_low.glb', height: 1 },
    // int_lantern_post: { src: 'assets/models/int_lantern_post.glb', height: 1 },
    // int_floor_roots: { src: 'assets/models/int_floor_roots.glb', height: 1 },
    // S-093b the reliquary over a Hollow's prize, ONE of its four roots (the game stands four round the pedestal and folds them back; ART BRIEF int_reliquary in
    // docs/roadmap/steps/M09-M12.md S-093b; origin its foot, +z out of the cage, in metres), a standing stone for a pinned page (+z), a flat one for a jam jar
    // (code-built in js/props-dungeon.js HOLLOW_PIECES)
    // int_reliquary: { src: 'assets/models/int_reliquary.glb', height: 1 },
    // int_page_stone: { src: 'assets/models/int_page_stone.glb', height: 1 },
    // int_jar_stone: { src: 'assets/models/int_jar_stone.glb', height: 1 },
    // S-058 the Dimling (code-built in js/models.js enemyDef until a GLB from the ART BRIEF in docs/roadmap/steps/M05-M08.md
    // S-058 lands here; its node `wick`, with a material of its own, is what lights as it poofs):
    // dimling: { src: 'assets/models/dimling.glb', height: 0.6 },
    // S-061a Sir Rollo (code-built in js/models.js rolloRig until a GLB from the ART BRIEF in docs/roadmap/steps/M05-M08.md S-061a
    // lands here; nodes `bands`, `head`, `feelerL`, `feelerR`, `plume`, `ball`; his ball, sit and feet are posed in js/boss/rollo.js):
    // boss_rollo: { src: 'assets/models/boss_rollo.glb', height: 1.3 },
    // S-089 Duskwick's creatures (code-built in js/models.js enemyDef until a GLB from the ART BRIEFs in
    // docs/roadmap/bible/creatures.md#enemy-sizzle-beetle and #enemy-coco-clonk lands here):
    // enemy_sizzle_beetle: { src: 'assets/realms/duskwick/models/enemy_sizzle_beetle.glb', height: 0.55, realm: 'duskwick' },
    // enemy_coco_clonk: { src: 'assets/realms/duskwick/models/enemy_coco_clonk.glb', height: 0.7, realm: 'duskwick' },
    // S-090 Mote (code-built in js/models.js starkinDef until a GLB from the ART BRIEF in docs/roadmap/bible/cast.md#mote lands here; its nodes: head, hood):
    // npc_mote: { src: 'assets/models/npc_mote.glb', height: 1.0 },
    // S-090b his scrap lamp (code-built in js/props.js scrapLampModel until a GLB from the ART BRIEF in docs/roadmap/steps/M09-M12.md S-090b lands here; in metres, origin
    // under its middle; its node `note` is the folded paper, which goes when there is none left to read):
    // prop_scrap_lamp: { src: 'assets/models/prop_scrap_lamp.glb', height: 1 },
    // S-057 the Glowbud Lantern (code-built in js/models.js lanternBuilt until a GLB from the ART BRIEF in
    // docs/roadmap/steps/M05-M08.md S-057 lands here; its node `bulb` is the part that glows):
    // tool_lantern: { src: 'assets/models/tool_lantern.glb', height: 0.25 },
    // the house furniture (S-054, js/props-interior-home.js, ART BRIEF cottage_kit): origin on the floor, front toward +z
    // (home_fireplace: its back at z = 0; the fire is the game's own card)
    // home_bed: { src: 'assets/models/home_bed.glb', height: 1.1 },
    // home_table: { src: 'assets/models/home_table.glb', height: 0.89 },
    // home_chair: { src: 'assets/models/home_chair.glb', height: 0.86 },
    // home_shelf: { src: 'assets/models/home_shelf.glb', height: 1.6 },
    // home_rug: { src: 'assets/models/home_rug.glb', height: 1 },
    // home_fireplace: { src: 'assets/models/home_fireplace.glb', height: 1 },
    // home_armchair: { src: 'assets/models/home_armchair.glb', height: 1.0 },
    // S-056a the root door (code-built in js/props.js rootDoorBuilt; ART BRIEF: atlas-home.md#pips-nook) and Pip's Nook's own
    // pieces (js/props-interior-home.js, ART BRIEF nook_kit; the wall pieces' backs at z = 0):
    // root_door: { src: 'assets/models/root_door.glb', height: 1 },
    // nook_bed: { src: 'assets/models/nook_bed.glb', height: 1.12 },
    // nook_cabinet: { src: 'assets/models/nook_cabinet.glb', height: 1 },
    // nook_desk: { src: 'assets/models/nook_desk.glb', height: 0.95 },
    // nook_hook: { src: 'assets/models/nook_hook.glb', height: 1 },
    // nook_rail: { src: 'assets/models/nook_rail.glb', height: 1 },
    // nook_hatstand: { src: 'assets/models/nook_hatstand.glb', height: 1.6 },
    // nook_frame: { src: 'assets/models/nook_frame.glb', height: 1 },
    // nook_sconce: { src: 'assets/models/nook_sconce.glb', height: 1 },
    // nook_shelf: { src: 'assets/models/nook_shelf.glb', height: 1 },   // S-056b: its niches and plaque where SHELF has them
    // S-082a the Lamplighter kit (code-built in js/props-kit.js; ART BRIEFs: docs/roadmap/bible/atlas-isles.md#kit-bench, #kit-beacon,
    // #kit-jetty). One mesh, named after its slot, in local metres with kit_village's vertex data (js/props.js paintedPart); its
    // Spiral, its panes and its light stay the game's own, so it leaves the round hole and the eight round windows open:
    // kit_bench: { src: 'assets/models/kit_bench.glb', height: 1.35 },
    // kit_beacon: { src: 'assets/models/kit_beacon.glb', height: 1.6 },
    // kit_jetty_lamp: { src: 'assets/models/kit_jetty_lamp.glb', height: 3.24 },
    // S-082b the rest of the kit (js/props-kit.js; ART BRIEFs: atlas-isles.md#kit-ruins, #kit-log-niche, #kit-hollow-door, #kit-root-gate,
    // systems.md#brief-gates). Their Spirals and what shines on them stay the game's own, so each keeps the places in SPIRALS, HOLLOW_DOOR,
    // ROOT_DOOR and STAR_DOOR. The pillar is stretched to 1.2-3.2 m and has a flat strip in front; the root-gate's long axis is z, its
    // door looks along +z, and the earth that seals it is a slot of its own, like the log's page; the origin is each one's bottom centre:
    // kit_ruin_pillar: { src: 'assets/models/kit_ruin_pillar.glb', height: 2.2 },
    // kit_ruin_arch: { src: 'assets/models/kit_ruin_arch.glb', height: 2.8 },
    // kit_ruin_lampstump: { src: 'assets/models/kit_ruin_lampstump.glb', height: 1.1 },
    // kit_ruin_ring: { src: 'assets/models/kit_ruin_ring.glb', height: 0.27 },
    // kit_log_niche: { src: 'assets/models/kit_log_niche.glb', height: 0.6 },
    // kit_log_page: { src: 'assets/models/kit_log_page.glb', height: 0.18 },
    // kit_hollow_door: { src: 'assets/models/kit_hollow_door.glb', height: 2.98 },   // (2.6 without its lamp)
    // kit_rootgate: { src: 'assets/models/kit_rootgate.glb', height: 2.8 },
    // kit_rootgate_plug: { src: 'assets/models/kit_rootgate_plug.glb', height: 1.0 },
    // gate_star_door: { src: 'assets/models/gate_star_door.glb', height: 2.8 },
    // S-084a Duskwick's own props (code-built in js/realms/props/duskwick.js; ART BRIEFs: atlas-isles.md#brief-duskwick-coral, #brief-duskwick-small). One mesh, named after
    // its slot, in local metres with kit_village's vertex data, origin at its foot. The coral is painted in its first colour, #ff8f7a: an instance's tint makes peach and rose of it:
    kit_foliage: { src: 'assets/realms/duskwick/kit_foliage.glb', realm: 'duskwick' },
    kit_coral_shore: { src: 'assets/realms/duskwick/kit_coral_shore.glb', realm: 'duskwick' },
    // duskwick_coral_shrub: { src: 'assets/realms/duskwick/duskwick_coral_shrub.glb', height: 1.0, realm: 'duskwick' },
    // duskwick_coconut_pile: { src: 'assets/realms/duskwick/duskwick_coconut_pile.glb', height: 0.75, realm: 'duskwick' },
    // S-084b its landmarks and houses (js/realms/props/duskwick-tower.js, duskwick-landmarks.js; ART BRIEFs: atlas-isles.md#brief-duskwick-tower, -wick-mast, -old-fan, -stilt-house,
    // -long-house), on the same terms, their front +z (the Tower stands unturned: its door to the south-west, the frame of its stair with it, its planks and ropes not):
    // prop_duskwick_tower: { src: 'assets/realms/duskwick/prop_duskwick_tower.glb', height: 28, realm: 'duskwick' },
    // prop_duskwick_wick_mast: { src: 'assets/realms/duskwick/prop_duskwick_wick_mast.glb', height: 16, realm: 'duskwick' },
    // duskwick_chimney: { src: 'assets/realms/duskwick/duskwick_chimney.glb', height: 18, realm: 'duskwick' },
    // prop_duskwick_old_fan: { src: 'assets/realms/duskwick/prop_duskwick_old_fan.glb', height: 15, realm: 'duskwick' },
    // prop_duskwick_stilt_house: { src: 'assets/realms/duskwick/prop_duskwick_stilt_house.glb', height: 6.5, realm: 'duskwick' },
    // prop_duskwick_bazaar_boat: { src: 'assets/realms/duskwick/prop_duskwick_bazaar_boat.glb', height: 7, realm: 'duskwick' },   // S-092: Kinako's (js/props-bazaar.js; bow at +x, the counter to +z, afloat at y 0)
    // prop_duskwick_long_house: { src: 'assets/realms/duskwick/prop_duskwick_long_house.glb', height: 9, realm: 'duskwick' },
    // S-076 Hoot's vista post and his Board (code-built in js/vista-models.js; ART BRIEFs: atlas-isles.md#kit-vista, atlas-home.md#vistas).
    // The card and the cork are pictures the game draws (EASEL.card, HOOTS_BOARD.cork): a GLB leaves those faces out, in their place. In metres:
    // kit_vista: { src: 'assets/models/kit_vista.glb', height: 1 },
    // hoots_board: { src: 'assets/models/hoots_board.glb', height: 1 },
    // S-077, Puddle's Grotto (js/props-grotto.js; height 1: in metres in the piece's own frame, not normalised)
    // int_bud_curtain: { src: 'assets/models/int_bud_curtain.glb', height: 1 },
    // int_shy_stone: { src: 'assets/models/int_shy_stone.glb', height: 1 },
    // int_lily_pad: { src: 'assets/models/int_lily_pad.glb', height: 1 },
    // int_mushroom_stool: { src: 'assets/models/int_mushroom_stool.glb', height: 1 },
    // int_treasure_box: { src: 'assets/models/int_treasure_box.glb', height: 1 },
    // int_bucket_rope: { src: 'assets/models/int_bucket_rope.glb', height: 1 },
    // S-075b Pinch's Lighthouse inside (js/props-interior-lighthouse.js, ART BRIEF lighthouse_inside in atlas-home.md#lighthouse; the briefs of this and of
    // S-068a to S-077's: docs/roadmap/briefs/batch-03.md. height 1: in metres in the piece's own frame, not normalised (S-079: what hangs, has a back or a well)):
    // lh_hammock: { src: 'assets/models/lh_hammock.glb', height: 1.48 },
    // lh_ship: { src: 'assets/models/lh_ship.glb', height: 1 },
    // lh_lantern: { src: 'assets/models/lh_lantern.glb', height: 1 },
    // lh_rope: { src: 'assets/models/lh_rope.glb', height: 0.4 },
    // lh_corner: { src: 'assets/models/lh_corner.glb', height: 1 },
    // lh_porthole: { src: 'assets/models/lh_porthole.glb', height: 1 }, // the pane is the game's own card
    // lh_stair: { src: 'assets/models/lh_stair.glb', height: 2.9 },
    // lh_well: { src: 'assets/models/lh_well.glb', height: 1 },
    // lh_lamp: { src: 'assets/models/lh_lamp.glb', height: 1.6 },          // its glass stays the game's own: it turns and is lit
    // lh_shelf: { src: 'assets/models/lh_shelf.glb', height: 1 },       // its niches where BOTTLE_SLOTS has them
    // S-073 the Hollow door in a fairy ring's stump (code-built in js/props.js hollowDoorBuilt; ART BRIEF: dungeons.md#hollows): in metres, facing +z,
    // the panel's front at z = 0; its node `panel` is the part that sinks; the Spirals stay the game's own cards (HOLLOW_DOOR)
    // kit_spiral_door_stump: { src: 'assets/models/kit_spiral_door_stump.glb', height: 1 },
  },
  ui: {
    title: { src: 'assets/ui/title.jpg', precache: false },          // the last spare of title_fp_v2 (js/ui.js titleArt)
    icon: { src: 'assets/ui/icon.png' },
    title_fp_v2: { src: 'assets/ui/title_fp_v2.jpg', eager: true },   // first-person title painting (preferred)
    title_fp: { src: 'assets/ui/title_fp.jpg', precache: false },    // the first one
    loading_bg: { src: 'assets/ui/loading_bg.jpg', lo: 'assets/ui/loading_bg_lo.jpg' },
    ending_art: { src: 'assets/ui/ending_art.jpg' },
    vista_village: { src: 'assets/ui/vista_village.jpg' },
    vista_woods: { src: 'assets/ui/vista_woods.jpg' },
    vista_peaks: { src: 'assets/ui/vista_peaks.jpg' },
    vista_shores: { src: 'assets/ui/vista_shores.jpg' },
    vista_meadow: { src: 'assets/ui/vista_meadow.jpg' },
    ui_vignette_hurt: { src: 'assets/ui/ui_vignette_hurt.webp' },
    ui_wenna_glow: { src: 'assets/ui/ui_wenna_glow.webp' },               // S-065: round the screen while Wenna speaks (js/ui.js loadWennaArt)
    portrait_nell: { src: 'assets/ui/portraits/portrait_nell.webp' },    // S-068a (js/hud/portraits.js)
    portrait_puddle: { src: 'assets/ui/portraits/portrait_puddle.webp' },   // S-077
    portrait_wick: { src: 'assets/ui/portraits/portrait_wick.webp' },   // S-088: core, for she comes to home's festival (steps/M09-M12.md R36)
    portrait_kinako: { src: 'assets/ui/portraits/portrait_kinako.webp' },   // S-092: core, for the bazaar goes from land to land
    portrait_flick: { src: 'assets/realms/duskwick/ui/portrait_flick.webp', realm: 'duskwick' },
    ui_frame_wenna_corner: { src: 'assets/ui/ui_frame_wenna_corner.webp' },   // S-065: the curl of leaves on her frame's corner
    ui_cursor: { src: 'assets/ui/ui_cursor.png' },
    ui_paper: { src: 'assets/textures/ui_paper.jpg' },               // seamless parchment
    icon_tree: { src: 'assets/ui/icon_tree.webp' },
    icon_woods: { src: 'assets/ui/icon_woods.webp' },
    icon_peaks: { src: 'assets/ui/icon_peaks.webp' },
    icon_shores: { src: 'assets/ui/icon_shores.webp' },
    icon_meadow: { src: 'assets/ui/icon_meadow.webp' },
    icon_village: { src: 'assets/ui/icon_village.webp' },
    icon_shop: { src: 'assets/ui/icon_shop.webp' },
    icon_chest: { src: 'assets/ui/icon_chest.webp' },
    icon_waypoint: { src: 'assets/ui/icon_waypoint.webp' },
    icon_talk: { src: 'assets/ui/icon_talk.webp' },
    act_swing: { src: 'assets/ui/act_swing.webp' },
    act_roll: { src: 'assets/ui/act_roll.webp' },
    act_hop: { src: 'assets/ui/act_hop.webp' },
    act_use: { src: 'assets/ui/act_use.webp' },
    act_view: { src: 'assets/ui/act_view.webp' },
    act_lock: { src: 'assets/ui/act_lock.webp' },
    act_map: { src: 'assets/ui/act_map.webp' },
    act_settings: { src: 'assets/ui/act_settings.webp' },
    act_tool: { src: 'assets/ui/act_tool.webp' },
    act_journal: { src: 'assets/ui/act_journal.webp' },
    sword_steel: { src: 'assets/ui/sword_steel.webp' },   // Pip's first sword (js/hud/journal-items.js); sprites.sword_shiny is the shop's
    pic_mouse: { src: 'assets/ui/pic_mouse.webp' },
    pic_keycap: { src: 'assets/ui/pic_keycap.webp' },
    pic_controller: { src: 'assets/ui/pic_controller.webp' },
    pic_phone: { src: 'assets/ui/pic_phone.webp' },
    // the same icons as atlases (cells by name in the JSON), for anything that wants one image
    ui_icons: { src: 'assets/textures/ui_icons.webp', atlas: 'assets/textures/ui_icons.json' },
    action_icons: { src: 'assets/textures/action_icons.webp', atlas: 'assets/textures/action_icons.json' },
    pictos: { src: 'assets/textures/pictos.webp', atlas: 'assets/textures/pictos.json' },
    // S-037b Hoot's Field Notes: the journal's icon atlas (12 cells of 128², read as 'icons_journal:<cell>' through
    // js/hud/icons.js; fallback: each caller's glyph) and its cover painting (js/hud/journal.js; fallback: the CSS spread)
    icons_journal: { src: 'assets/ui/icons_journal.webp', atlas: 'assets/ui/icons_journal.json' },
    ui_journal_cover: { src: 'assets/ui/ui_journal_cover.webp' },
    // S-075a the letter card's papers (js/hud/letter.js; 768 × 1024): a bottle's letter, cut out along its torn edge, and a
    // page of the Lamplighters' Book, whose rules styles.css sets the lines on (fallback: plain CSS sheets)
    ui_letter_paper: { src: 'assets/ui/ui_letter_paper.webp' },
    ui_logpage: { src: 'assets/ui/ui_logpage.webp' },
    // S-052b the item icons' atlas (8 × 6 cells of 128² when whole; a row per sheet of 8, appended with pack_atlas.py
    // --append, so cells never move): row 4, keys and dungeon, came first, then row 1 (S-057), row 2 (S-091) and the first three of row 5 (S-092). Read as 'icons_items:<cell>' (js/hud/icons.js)
    icons_items: { src: 'assets/ui/icons_items.webp', atlas: 'assets/ui/icons_items.json' },
    // S-080 the map card: the World tab's painting (1600 × 1000: js/chart.js's node units; loaded on the first chart opened with
    // the item; fallback: drawn parchment), a roundel per land and the map markers (16 cells of 128² each)
    ui_chart_world: { src: 'assets/ui/ui_chart_world.webp' },
    icons_lands: { src: 'assets/ui/icons_lands.webp', atlas: 'assets/ui/icons_lands.json' },
    icons_hud: { src: 'assets/ui/icons_hud.webp', atlas: 'assets/ui/icons_hud.json' },
    // S-074 the collectible kinds (8 × 2 cells of 128²): the Field Notes' Completion tab, the heart petal's item-get
    icons_collect: { src: 'assets/ui/icons_collect.webp', atlas: 'assets/ui/icons_collect.json' },
    // S-046 the Bestiary's painted cards (384², core; js/hud/journal-best.js; fallback: a cream disc with the sprite)
    card_slime: { src: 'assets/ui/cards/card_slime.webp' },
    card_mushroom: { src: 'assets/ui/cards/card_mushroom.webp' },
    card_bat: { src: 'assets/ui/cards/card_bat.webp' },
    card_bee: { src: 'assets/ui/cards/card_bee.webp' },
    card_crab: { src: 'assets/ui/cards/card_crab.webp' },
    card_snowpuff: { src: 'assets/ui/cards/card_snowpuff.webp' },
    card_dimling: { src: 'assets/ui/cards/card_dimling.webp' },   // S-058 (fallback: a drawn teardrop)
    // S-089 Duskwick's creatures (in the land's bundle; fallback: a small drawing, js/hud/journal-best.js DRAWN)
    card_sizzle_beetle: { src: 'assets/realms/duskwick/ui/card_sizzle_beetle.webp', realm: 'duskwick' },
    card_coco_clonk: { src: 'assets/realms/duskwick/ui/card_coco_clonk.webp', realm: 'duskwick' },
    // S-090 Mote, the Lamp Thief (js/content/friends.js; only the hooded face shows before he says his name, S-128): fallbacks a drawn gold blob, a soft gold round
    card_mote: { src: 'assets/ui/cards/card_mote.webp' },
    portrait_mote_cloaked: { src: 'assets/ui/portraits/portrait_mote_cloaked.webp' },
    portrait_mote: { src: 'assets/ui/portraits/portrait_mote.webp', precache: false },   // (nobody shows it before S-128)
    portrait_mote_cross: { src: 'assets/ui/portraits/portrait_mote_cross.webp', precache: false },   // (nobody shows it before S-128)
    portrait_mote_bright: { src: 'assets/ui/portraits/portrait_mote_bright.webp', precache: false },   // (nobody shows it before S-128)
    card_boss_shroom: { src: 'assets/ui/cards/card_boss_shroom.webp' },
    card_boss_crab: { src: 'assets/ui/cards/card_boss_crab.webp' },
    card_boss_frost: { src: 'assets/ui/cards/card_boss_frost.webp' },
    card_boss_rollo: { src: 'assets/ui/cards/card_boss_rollo.webp' },   // S-062 (fallback: a drawn slate disc with two dots)
    // S-062 the painted faces of the dialogue box (512², core; js/ui.js say; fallback: a drawn disc with the initial)
    portrait_rollo: { src: 'assets/ui/portraits/portrait_rollo.webp' },
    // what stands for a portrait of Wenna's: her gold leaf (256²; js/hud/icons.js leafHtml). Fallback: the
    // drawing in that module (tools/art/ui-pictures)
    portrait_wenna: { src: 'assets/ui/portrait_wenna.webp' },
    // S-062 loading cards (js/ui.js showRealmCard; fallback: loading_bg)
    load_under_roots: { src: 'assets/realms/under_roots/load_under_roots.webp', lo: 'assets/realms/under_roots/load_under_roots_lo.webp', at: '70%', realm: 'under_roots' },
    load_sailing: { src: 'assets/ui/load_sailing.webp', lo: 'assets/ui/load_sailing_lo.webp', tall: 'assets/ui/load_sailing_tall.webp', at: '8%' },   // S-081: every crossing on the Dandelion (js/realms/manager.js)
    map_home: { src: 'assets/ui/map_home.webp' },
    minimap_home: { src: 'assets/ui/minimap_home.webp' },
    // S-085 Duskwick: its loading card (js/ui.js showRealmCard) and the painting under the markers of its map card (js/hud/nav.js; laid out on the
    // land by tools/maps/duskwick.py: run it again when the ground, a path or a deck moves)
    load_duskwick: { src: 'assets/realms/duskwick/load_duskwick.webp', lo: 'assets/realms/duskwick/load_duskwick_lo.webp', at: '83%', realm: 'duskwick' },
    map_duskwick: { src: 'assets/realms/duskwick/map_duskwick.webp', realm: 'duskwick' },
    // S-076 Hoot's vistas (512 × 288, core; js/hud/sketches.js, js/vistas-mod.js; fallback: a cream page with the view's name)
    sketch_home_1: { src: 'assets/ui/sketches/sketch_home_1.webp' },
    sketch_home_2: { src: 'assets/ui/sketches/sketch_home_2.webp' },
    sketch_home_3: { src: 'assets/ui/sketches/sketch_home_3.webp' },
    sketch_home_4: { src: 'assets/ui/sketches/sketch_home_4.webp' },   // (its post: S-248)
    sketch_duskwick_1: { src: 'assets/realms/duskwick/ui/sketch_duskwick_1.webp', realm: 'duskwick' },   // S-086b
    sketch_duskwick_2: { src: 'assets/realms/duskwick/ui/sketch_duskwick_2.webp', realm: 'duskwick' },
  },
};
