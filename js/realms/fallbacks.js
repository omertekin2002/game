// Asset fallbacks (S-029b, docs/roadmap/bible/art-audio.md §2.4 and #bundles): what the engine shows for each manifest
// key when its file is absent (?noassets, a 404, a realm bundle not cached yet). Pure data with no three and no DOM;
// tests/assets.test.js checks that every key in assets/manifest.js (commented `models` slots included) has a row here and
// that every row names a manifest key. A new manifest key needs a row in the same PR.
//
// Rows are keyed '<section>.<key>', because a key can repeat across sections (boss_crab is a sprite and a model). Codes:
//   F-home:<key>      the matching shipped home asset (the key named exists in the manifest)
//   F-flat:<hex>      a 4×4 canvas of one colour (Assets.tex's solid fallback; js/assets.js SOLID)
//   F-canvas:<recipe> a drawing made at runtime: a canvas, an SVG or a CSS look (the recipe names it)
//   F-mesh            the code-built model is the fallback (every 3D thing)
//   F-glyph:<chars>   a Fredoka glyph on a cream disc or in the icon box (icons)
//   F-none            not drawn at all (decorative only, or nothing in the code reads the key)
// The `sprites` section is the 2D game's sheet. The 3D world builds every creature, prop and building in code, so a
// sprite whose thing the world builds is F-mesh; the sprites the DOM still shows (HUD, shop, portraits, icons) have the
// fallback their caller draws.

/** the code-built model stands in (enemies, props, trees, buildings, the hero) */
const MESH = 'F-mesh';
/** an act_* / icon_* button or key cap without its picture shows its text label alone (js/touch.js, js/hud/keys.js) */
const LABEL = 'F-canvas:the text label alone (touch button, key cap; js/touch.js, js/hud/keys.js)';
/** a region icon without its art: the coloured badge with a simple glyph (js/world-mod.js drawIconFallback) */
const BADGE = 'F-canvas:coloured badge with a simple glyph (js/world-mod.js drawIconFallback)';
/** a Bestiary card (S-046): a #f4e9c4 cream disc with the creature's shipped sprite (its initial without one) */
const CARD = 'F-canvas:cream disc with the shipped sprite (js/hud/journal-best.js cardHtml)';
/** a Starkin's portrait (S-090): a soft round of his own light */
const GLOW = 'F-canvas:radial gradient #fff2c4 to nothing (styles.css .jfriend .jpor)';
/** a vista sketch (S-076): a cream page with a pencilled frame and the view's name (styles.css .vsk, js/vista-models.js drawSketch) */
const SKETCH = 'F-canvas:cream page with the view\'s name in Fredoka (js/hud/sketches.js, js/vista-models.js drawSketch)';
/** an NPC portrait: the dialogue box hides it; the journal shows the speaker's initial on a cream disc */
const portrait = (ch) => 'F-glyph:' + ch;

/** S-052b: the icons_items cells that exist, in row order, with the glyph each shows under ?noassets or a 404
 *  (art-audio.md #ui 7.2; row 4 came first, later rows are appended) */
export const ITEM_CELLS = [['key_small', '⚷'], ['key_boss', '⚿'], ['map_dungeon', '▤'], ['compass', '✧'], ['ships_bell', '♫'],
  ['hanky_miso', '❀'], ['hanky_shellby', '❀'], ['bun', '◎'],
  // S-057, row 1: the tools (js/items.js icon)
  ['lantern', '✺'], ['glider', '❧'], ['tide_bell', '♩'], ['hook', '✾'], ['sunglass', '☼'], ['mitts', '◒'], ['starsong', '♬'], ['sling', '✹'],
  // S-091, row 2: the last tools, the swords, the rod and the two charts
  ['gloves', '✋'], ['cloudstep', '☁'], ['sword_wood', '⚔'], ['sword_shiny', '⚔'], ['sword_starsteel', '⚔'], ['rod', '⚲'], ['chart', '⌖'], ['chart_clover', '⌖'],
  // S-092, the first of row 5: Kinako's upgrades
  ['bright_wick', '☀'], ['swift_fluff', '❋'], ['quick_draw', '✹']];
/** an atlas cell's own fallback glyph by key ('icons_items:key_small' → '⚷'), for a caller with no glyph of its own (the
 *  item-get portraits: js/ui.js say through js/hud/icons.js) */
export const CELL_GLYPH = Object.fromEntries(ITEM_CELLS.map(([k, g]) => ['icons_items:' + k, g]));
/** S-074: the icons_collect cells in sheet order, each with its glyph (the Completion tab, the heart petal's item-get) */
export const COLLECT_CELLS = [['acorn', '▣'], ['keepsake', '❖'], ['bottle', '✉'], ['lamp_log', '✎'], ['petal', '♥'], ['vista', '✐'], ['fish', '◓'],
  ['plushie_shelf', '♡'], ['hollow', '◎'], ['region', '⚑'], ['bench', '⌂'], ['chest', '▣'], ['gem_bag', '◈'], ['crown_lantern', '✺'], ['beacon', '☼'], ['dream', '◡']];
for (const [k, g] of COLLECT_CELLS) CELL_GLYPH['icons_collect:' + k] = g;

export const FALLBACKS = {
  // ---------------------------------------------------------------- sprites
  'sprites.bat': MESH,
  'sprites.bee': MESH,
  'sprites.boss_crab': 'F-none',               // the boss banner shows no picture, the plushie's shop row a ♡ (js/ui.js renderShop)
  'sprites.boss_frost': 'F-none',              // as boss_crab
  'sprites.boss_shroom': 'F-glyph:♡',          // the completion tracker's Plushies row (js/completion.js)
  'sprites.coin': 'F-canvas:gem SVG (js/ui.js gemFb)',
  'sprites.crab': MESH,
  'sprites.heart': 'F-canvas:HUD heart SVG (js/ui.js heartSvg)',
  'sprites.heart_container': 'F-glyph:♥',
  'sprites.heart_empty': 'F-canvas:HUD heart SVG (js/ui.js heartSvg)',
  'sprites.mushroom': MESH,
  'sprites.npc_bunny': portrait('C'),          // Clover
  'sprites.npc_cat': portrait('M'),            // Miso
  'sprites.npc_frog': portrait('R'),           // Mayor Ribbit
  'sprites.npc_mole': portrait('D'),           // Digby
  'sprites.npc_owl': portrait('H'),            // Professor Hoot
  'sprites.npc_turtle': portrait('S'),         // Elder Shellby
  'sprites.potion': 'F-canvas:potion SVG (js/ui.js potFb)',
  'sprites.seed_forest': 'F-glyph:✦',
  'sprites.seed_frost': 'F-glyph:✦',
  'sprites.seed_sea': 'F-glyph:✦',
  'sprites.shell_deco': 'F-glyph:✿',
  'sprites.slime': MESH,
  'sprites.snowpuff': MESH,
  'sprites.sword_shiny': 'F-glyph:⚔',          // the Field Notes' upgrades glyph (js/hud/journal-items.js GLYPH)
  'sprites.sword_wood': 'F-none',              // only warmed into the cache

  // ---------------------------------------------------------------- textures
  'textures.grass': 'F-flat:#8ccf63',
  'textures.forest': 'F-flat:#5f9a4f',
  'textures.meadow': 'F-flat:#a9da78',
  'textures.sand': 'F-flat:#f1dba2',
  'textures.snow': 'F-flat:#eef5fb',
  'textures.dirt': 'F-flat:#c4935d',
  'textures.water': 'F-flat:#57bfe6',
  'textures.rock': 'F-canvas:procedural rock (js/assets.js proceduralRockTexture)',
  // Assets.tex('<base>') tries <base>_hd, then <base>
  'textures.grass_hd': 'F-home:grass',
  'textures.forest_hd': 'F-home:forest',
  'textures.meadow_hd': 'F-home:meadow',
  'textures.sand_hd': 'F-home:sand',
  'textures.snow_hd': 'F-home:snow',
  'textures.dirt_hd': 'F-home:dirt',
  'textures.rock_hd': 'F-home:rock',
  'textures.water_hd': 'F-home:water',
  'textures.cobble_hd': 'F-home:dirt',         // js/terrain.js homeTex: tex('cobble', 'dirt')
  'textures.planks_hd': 'F-flat:#c88a4a',
  'textures.cliff_hd': 'F-home:rock',          // js/terrain.js homeTex: tex('cliff', 'rock')
  'textures.wall_stone_hd': 'F-flat:#a8a0ac',  // S-051 (js/props-interior.js KIT_TEX)
  'textures.wall_brick_hd': 'F-flat:#b97a52',
  'textures.wall_moss_hd': 'F-flat:#7a9a5a',
  'textures.floor_earth_hd': 'F-flat:#a8723e',
  'textures.wall_rootwood_hd': 'F-flat:#7a5038',   // S-062 (KIT_TEX)
  'textures.wall_glowroot_hd': 'F-flat:#8a5a3c',   // S-062: flat, and it does not glow
  'textures.stars': 'F-none',                  // the night dome without its star field (js/sky.js uHasStars)
  'textures.fx_atlas': 'F-canvas:procedural 2×2 particle cells (soft glow, star sparkle, leaf, dot; js/fx.js)',
  'textures.fx_foam': 'F-none',                // the shader's own shoreline foam band stays; only the lace goes
  'textures.interiors': 'F-canvas:window room cards (js/world-mod.js interiorFallback)',
  'textures.prop_home_hoots_board': 'F-flat:#c98b4b',   // S-076 (js/vista-models.js drawCork)
  'textures.surf_detail': 'F-none',            // the near-detail layers: nothing in the code samples them yet
  'textures.sandbox_lilac_hd': 'F-home:grass_hd',
  // S-085, Duskwick's ground: home's layer in the same slot, tinted to its colour (js/layer-tint.js)
  'textures.duskwick_palmgrass_hd': 'F-home:grass_hd',
  'textures.duskwick_jungle_hd': 'F-home:forest_hd',
  'textures.duskwick_blossom_hd': 'F-home:meadow_hd',
  'textures.duskwick_goldsand_hd': 'F-home:sand_hd',
  'textures.duskwick_coral_hd': 'F-home:snow_hd',
  'textures.duskwick_redearth_hd': 'F-home:dirt_hd',
  'textures.duskwick_basalt_hd': 'F-home:rock_hd',
  'textures.duskwick_cliff_hd': 'F-home:cliff_hd',

  // ---------------------------------------------------------------- billboards
  'billboards.cloud_a': 'F-canvas:soft puff cluster (js/sky.js drawFallback)',
  'billboards.cloud_b': 'F-canvas:soft puff cluster (js/sky.js drawFallback)',
  'billboards.cloud_c': 'F-canvas:soft puff cluster (js/sky.js drawFallback)',
  'billboards.cloud_d': 'F-canvas:soft puff cluster (js/sky.js drawFallback)',
  'billboards.cloud_e': 'F-canvas:soft puff cluster (js/sky.js drawFallback)',
  'billboards.cloud_f': 'F-canvas:soft puff cluster (js/sky.js drawFallback)',
  'billboards.horizon_isle_a': 'F-none',
  'billboards.horizon_isle_b': 'F-none',
  'billboards.horizon_isle_c': 'F-none',
  'billboards.horizon_isle_d': 'F-none',
  'billboards.horizon_isle_e': 'F-none',
  'billboards.horizon_isle_f': 'F-none',
  'billboards.horizon_home': 'F-none',   // S-091
  'billboards.horizon_window': 'F-canvas:radial gradient #ffd98a (js/sky.js drawFallback)',   // S-064
  'billboards.boat_far': 'F-canvas:a warm dot #ffd36b in its glow (js/scene-fx.js)',   // S-066
  'billboards.fx_streak': 'F-canvas:vertical gradient #fff1c4 (js/scene-fx.js)',   // S-066
  'billboards.sun': 'F-canvas:rayed gold disc (js/sky.js drawFallback)',
  'billboards.moon': 'F-canvas:cream crescent (js/sky.js drawFallback)',
  'billboards.sky_isle': 'F-none',
  'billboards.grass_cards': MESH,              // the scatter's grass tufts (js/perf/grass.js)
  'billboards.deco_cards': MESH,               // fern and tallgrass
  'billboards.flower_cards': MESH,             // scatter flowers (near grass omits them)
  'billboards.gt_foliage_card': 'F-canvas:drawn leaf tuft on a twig (js/world-mod.js)',
  'billboards.gt_foliage_card_b': 'F-canvas:round tuft of painted leaves (js/scatter.js leafFallback)',
  'billboards.fx_slash_swoosh': MESH,          // the code-built trail ribbon in its plain colour (js/fx-trail.js, js/vm/fx.js)
  'billboards.fx_raysburst': 'F-canvas:drawn rays (js/vm/fx.js fallbackRays)',
  'billboards.fx_footprint': 'F-canvas:drawn boot prints (js/player-fx.js drawPrintTex)',
  'billboards.fx_crack': MESH,                 // a flat danger ring (js/fx-ground.js)
  'billboards.reason_tally': 'F-canvas:37 chalk strokes in groups of five (js/props.js tallyCanvas)',   // S-004
  'billboards.decal_snow_cradle': MESH,        // S-004: the lathe disc colour
  'billboards.tree_blossom_cluster': 'F-canvas:three overlapping #f6c6d8 circles with #fff1e6 centres (js/scatter.js blossomFallback)',   // S-009
  'billboards.card_fx_torchflame': 'F-canvas:six frames of two layered teardrops #f2b45a / #ffe9a8 (js/props-interior.js flameStrip)',   // S-051
  'billboards.card_fx_zpuff': 'F-canvas:a soft cream z with a lilac edge (js/acorns-mod.js zTex)',   // S-086b
  'billboards.prop_sled_board': 'F-canvas:a framed slate with a chalk bunny (js/sled/models.js frame)',   // S-158a
  'billboards.lh_window': 'F-canvas:a sail at sea (js/window-card.js)',
  'billboards.lh_window_night': 'F-canvas:moonlight on the sea (js/window-card.js)',
  'billboards.nook_window': 'F-canvas:a day sky over a green hill (js/window-card.js)',   // S-056b
  'billboards.nook_window_night': 'F-canvas:a night sky over a hill, two stars (js/window-card.js)',
  // S-085, Duskwick's cards: home's grass and flowers grow there without the first; the others are drawn (js/realms/air-cards.js DRAWN)
  'billboards.duskwick_card_palmfrond': 'F-home:grass_cards',
  'billboards.duskwick_card_lagoonglow': 'F-canvas:a ring of teal dots (js/realms/air-cards.js)',
  'billboards.duskwick_card_moth': 'F-canvas:a cream moth in four wing beats (js/realms/air-cards.js)',
  'billboards.duskwick_card_steam': 'F-canvas:a curl of soft white puffs (js/realms/air-cards.js)',
  'billboards.duskwick_card_lantern_string': 'F-canvas:seven gold discs on a cord (js/realms/air-cards.js landCard)',
  'billboards.duskwick_fan_card': 'F-canvas:a forked coral-pink lattice (js/realms/air-cards.js landCard)',
  'billboards.kit_spiral': 'F-canvas:arc spiral, #c9a24a in a groove of pale stone (js/props-kit.js spiralCanvas)',   // S-082a
  'billboards.fx_beacon_glow': 'F-canvas:radial gradient #fff1c4 to #ffd27a (js/props-kit.js glowCanvas)',   // S-082a
  'billboards.fx_mote_glow': 'F-canvas:radial gradient #fff2c4 to nothing (js/starkin.js glowTex)',   // S-090
  'billboards.decal_plate': MESH,              // S-051: the code plate's spiral inlay (js/props-interior.js plateParts)

  'billboards.decal_glowbud_door': MESH,       // S-062: the code bud (js/props-interior.js door_glowbudParts)
  'billboards.fx_drip': 'F-canvas:a falling white dot and its ring (js/dungeon-drips.js dripStrip)',   // S-062

  // ---------------------------------------------------------------- models (all code-built without their GLB)
  'models.hero': MESH,
  'models.kit_foliage': MESH,   // the bush in Duskwick colours with coral stars
  'models.kit_projectiles': MESH,
  'models.kit_rollo': MESH,
  'models.kit_pip': MESH,   // original hood, code-built swords and sleeves
  'models.kit_wardrobe': MESH,
  'models.kit_mote': MESH,
  'models.boss_shroom': MESH,
  'models.boss_crab': MESH,
  'models.boss_frost': MESH,
  'models.great_tree': MESH,
  'models.great_tree_bloom': MESH,
  'models.npc_turtle': MESH,
  'models.npc_cat': MESH,
  'models.npc_nell': MESH,                        // S-068a (js/models.js birdDef)
  'models.npc_puddle': MESH,                      // S-077 (js/models.js frogDef)
  'models.npc_duck': MESH,                        // S-068b (js/models.js birdDef)
  'models.kit_cloudbell_play': MESH,
  'models.kit_coral_shore': MESH,
  'models.kit_wickhaven': MESH,
  'models.kit_moths': MESH,
  'models.kit_landmarks': MESH,
  'models.kit_dusk_creatures': MESH,              // Coco Clonk, his coconut, the Sizzle Beetle
  'models.npc_wick': MESH,                        // S-088 (js/moth.js)
  'models.npc_flick': MESH,
  'models.npc_wickling': MESH,
  'models.npc_kinako': MESH,                      // S-092 (js/cat.js)
  'models.kit_npc_nell': MESH,
  'models.kit_npc_duck': MESH,
  'models.kit_npc_puddle': MESH,
  'models.kit_npc_frog': MESH,
  'models.kit_npc_bunny': MESH,
  'models.kit_npc_owl': MESH,
  'models.kit_npc_mole': MESH,
  'models.kit_plaza': MESH,
  'models.kit_village_planting': MESH,
  'models.kit_cottages': MESH,
  'models.kit_village': MESH,   // js/props.js: pedestal, lamp, pot
  'models.kit_starters_meadow': MESH,
  'models.kit_starters_wild': MESH,
  'models.kit_shells': MESH,
  'models.kit_woods': MESH,
  'models.kit_hidden': MESH,
  'models.kit_dusk_keepsakes': MESH,
  'models.kit_item_gets': MESH,
  'models.kit_hollow_prizes': MESH,
  'models.kit_peaks': MESH,
  'models.kit_gates': MESH,
  'models.kit_boat': MESH,
  'models.kit_sky_riders': MESH,
  'models.kit_lamplighter': MESH,
  'models.kit_lighthouse_room': MESH,
  'models.kit_lighthouse': MESH,
  'models.kit_sled': MESH,
  'models.kit_cellar': MESH,
  'models.kit_grotto': MESH,
  'models.kit_stones': MESH,
  'models.kit_chests_doors': MESH,
  'models.kit_nook': MESH,
  'models.kit_glowbud': MESH,
  'models.kit_puzzle_pieces': MESH,
  'models.kit_dungeon_shell': MESH,
  'models.kit_root_rooms': MESH,
  'models.kit_treasures': MESH,
  'models.kit_cloudbell_isles': MESH,
  'models.kit_chests': MESH,    // js/props.js: both bodies and lids
  'models.prop_home_well': MESH,
  // commented slots in assets/manifest.js: code-built until their GLB lands
  'models.reason_nightlight': MESH,            // S-004 (js/props.js)
  'models.reason_spyglass': MESH,
  'models.reason_scarf': MESH,
  'models.reason_cradle': MESH,
  'models.prop_tea_tray': MESH,                   // S-158a (js/sled/models.js trayGeo)
  'models.prop_sled_flag': MESH,                  // S-158a (js/sled/models.js flagGeo)
  'models.model_dandelion': MESH,                 // S-068b (js/props.js dandelionModel)
  'models.home_jetty': MESH,                      // S-068b (js/jetty-mod.js layout, js/props-kit.js)
  'models.tree_bough': MESH,                   // S-009 (js/scatter.js buildBoughs)
  'models.dimling': MESH,                         // S-058 (js/models.js enemyDef 'dimling')
  'models.boss_rollo': MESH,                      // S-061a (js/models.js rolloRig)
  'models.enemy_sizzle_beetle': MESH,             // S-089 (js/models.js enemyDef)
  'models.enemy_coco_clonk': MESH,
  'models.npc_mote': MESH,                        // S-090 (js/models.js starkinDef)
  'models.prop_scrap_lamp': MESH,                 // S-090b (js/props.js scrapLampModel)
  'models.tool_lantern': MESH,                    // S-057 (js/models.js lanternBuilt)
  'models.heal_glowmoss': MESH,                // S-011 (js/props.js healMossModel)
  'models.heal_spring': MESH,                  // S-011 (js/props.js healSpringModel)
  'models.thornvine_ring': MESH,               // S-013 (js/props.js thornRingModel)
  'models.home_gem_pouch': MESH,               // S-013 (js/props.js gemPouchModel)
  'models.kit_vista': MESH,                       // S-076 (js/vista-models.js kitVista)
  'models.hoots_board': MESH,                     // S-076 (js/vista-models.js hootsBoard)
  'models.int_wall': MESH,                        // S-051 (js/props-interior.js wallParts)
  'models.int_wall_corner': MESH,                 // S-051 (js/props-interior.js wall_cornerParts)
  'models.int_arch': MESH,                        // S-051 (js/props-interior.js archParts)
  'models.int_door_leaf': MESH,                   // S-051 (js/props-interior.js door_leafParts)
  'models.int_door_locked': MESH,                 // S-051 (js/props-interior.js door_lockedParts)
  'models.int_door_boss': MESH,                   // S-051 (js/props-interior.js door_bossParts)
  'models.int_door_glowbud': MESH,                // S-051 (js/props-interior.js door_glowbudParts)
  'models.int_pillar': MESH,                      // S-051 (js/props-interior.js pillarParts)
  'models.int_stairs': MESH,                      // S-051 (js/props-interior.js stairsParts)
  'models.int_torch': MESH,                       // S-051 (js/props-interior.js torchParts)
  'models.int_lantern_wall': MESH,                // S-051 (js/props-interior.js lantern_wallParts)
  'models.int_brazier': MESH,                     // S-051 (js/props-interior.js brazierParts)
  'models.int_crate': MESH,                       // S-051 (js/props-interior.js crateParts)
  'models.int_barrel': MESH,                      // S-051 (js/props-interior.js barrelParts)
  'models.int_block': MESH,                       // S-051 (js/props-interior.js blockParts)
  'models.int_plate': MESH,                       // S-051 (js/props-interior.js plateParts)
  'models.int_switch': MESH,                      // S-051 (js/props-interior.js switchParts)
  'models.int_key_small': MESH,                   // S-051 (js/props-interior.js key_smallParts)
  'models.int_key_big': MESH,                     // S-051 (js/props-interior.js key_bigParts)
  'models.int_chest_small': MESH,                 // S-051 (js/props-interior.js chest_smallParts)
  'models.int_chest_big': MESH,                   // S-051 (js/props-interior.js chest_bigParts)
  'models.int_cracked_floor': MESH,               // S-051 (js/props-interior.js cracked_floorParts)
  'models.int_rubble': MESH,                      // S-051 (js/props-interior.js rubbleParts)
  'models.int_lever': MESH,                       // S-051 (js/props-interior.js leverParts)
  'models.int_lever_arm': MESH,                   // S-053 (js/props-interior.js lever_armParts)
  'models.int_sign': MESH,                        // S-051 (js/props-interior.js signParts)
  'models.int_pedestal_root': MESH,               // S-051 (js/props-interior.js pedestal_rootParts)
  'models.int_stair_warp': MESH,                  // S-051 (js/props-interior.js stair_warpParts)
  'models.int_ledge': MESH,                       // S-059 (js/props-interior.js ledgeParts)
  'models.int_bridge_root': MESH,                 // S-060, the dungeons' own pieces (js/props-dungeon.js)
  'models.int_bridge_stub': MESH,
  'models.int_pitplate': MESH,
  'models.int_heartwood': MESH,
  'models.int_root_lift': MESH,
  'models.int_root_stair': MESH,
  'models.int_sealed_hatch': MESH,               // S-060b
  'models.int_stair_up': MESH,
  'models.int_oil_pipe': MESH,
  'models.int_wick_wheel': MESH,
  'models.int_wick_rim': MESH,
  'models.int_wall_low': MESH,                    // S-093 (js/props-dungeon.js LOOSE_PIECES)
  'models.int_lantern_post': MESH,
  'models.int_floor_roots': MESH,
  'models.int_reliquary': MESH,                   // S-093b (js/props-dungeon.js HOLLOW_PIECES)
  'models.int_page_stone': MESH,
  'models.int_jar_stone': MESH,
  'models.int_root_curtain': MESH,                // S-062 (js/props-interior.js root_curtainParts)
  'models.kit_spiral_door_stump': MESH,           // S-073 (js/props.js hollowDoorBuilt)
  'models.home_bed': MESH,                        // S-054, the house furniture (js/props-interior-home.js)
  'models.home_table': MESH,
  'models.home_chair': MESH,
  'models.home_shelf': MESH,
  'models.home_rug': MESH,
  'models.home_fireplace': MESH,
  'models.home_armchair': MESH,
  'models.root_door': MESH,                       // S-056a (js/props.js rootDoorBuilt)
  'models.kit_bench': MESH,                       // S-082a, the Lamplighter kit (js/props-kit.js)
  'models.kit_beacon': MESH,
  'models.kit_jetty_lamp': MESH,
  'models.duskwick_coral_shrub': MESH,            // S-084a, Duskwick's own props (js/realms/props/duskwick.js)
  'models.duskwick_coconut_pile': MESH,
  'models.prop_duskwick_tower': MESH,             // S-084b, its landmarks (js/realms/props/duskwick-tower.js, duskwick-landmarks.js)
  'models.prop_duskwick_wick_mast': MESH,
  'models.duskwick_chimney': MESH,
  'models.prop_duskwick_old_fan': MESH,
  'models.prop_duskwick_stilt_house': MESH,
  'models.prop_duskwick_long_house': MESH,
  'models.prop_duskwick_bazaar_boat': MESH,       // S-092 (js/props-bazaar.js)
  'models.kit_ruin_pillar': MESH,                 // S-082b
  'models.kit_ruin_arch': MESH,
  'models.kit_ruin_lampstump': MESH,
  'models.kit_ruin_ring': MESH,
  'models.kit_log_niche': MESH,
  'models.kit_log_page': MESH,
  'models.kit_hollow_door': MESH,
  'models.kit_rootgate': MESH,
  'models.kit_rootgate_plug': MESH,
  'models.gate_star_door': MESH,
  'models.nook_bed': MESH,                        // S-056a, Pip's Nook (js/props-interior-home.js)
  'models.nook_cabinet': MESH,
  'models.nook_desk': MESH,
  'models.nook_hook': MESH,
  'models.nook_rail': MESH,
  'models.nook_hatstand': MESH,
  'models.nook_frame': MESH,
  'models.nook_sconce': MESH,
  'models.nook_shelf': MESH,                      // S-056b
  'models.int_bud_curtain': MESH,                 // S-077, Puddle's Grotto (js/props-grotto.js)
  'models.int_shy_stone': MESH,
  'models.int_lily_pad': MESH,
  'models.int_mushroom_stool': MESH,
  'models.int_treasure_box': MESH,
  'models.int_bucket_rope': MESH,
  'models.lh_hammock': MESH,                      // S-075b, Pinch's Lighthouse inside (js/props-interior-lighthouse.js)
  'models.lh_ship': MESH,
  'models.lh_lantern': MESH,
  'models.lh_rope': MESH,
  'models.lh_corner': MESH,
  'models.lh_porthole': MESH,
  'models.lh_stair': MESH,
  'models.lh_well': MESH,
  'models.lh_lamp': MESH,
  'models.lh_shelf': MESH,

  // ---------------------------------------------------------------- ui
  'ui.title': 'F-canvas:the drawn title sky (js/ui.js titleArt)',
  'ui.icon': 'F-none',                         // the favicon: the browser's default
  'ui.title_fp_v2': 'F-home:title_fp',         // js/ui.js titleArt: title_fp_v2 → title_fp → title → drawn sky
  'ui.title_fp': 'F-home:title',
  'ui.loading_bg': 'F-canvas:the plain loading card (CSS)',
  'ui.ending_art': 'F-canvas:the plain ending card (CSS)',
  'ui.vista_village': 'F-none',                // the region banner without its vista (js/hud/notify.js)
  'ui.vista_woods': 'F-none',
  'ui.vista_peaks': 'F-none',
  'ui.vista_shores': 'F-none',
  'ui.vista_meadow': 'F-none',
  'ui.ui_vignette_hurt': 'F-canvas:CSS radial vignette (styles.css #vignette)',
  'ui.ui_cursor': 'F-none',                    // the system cursor
  'ui.ui_paper': 'F-canvas:the map card\'s CSS cream background',
  'ui.icon_tree': 'F-glyph:✿',                 // the map legend's glyphs (js/ui.js)
  'ui.icon_woods': 'F-glyph:!',
  'ui.icon_peaks': BADGE,
  'ui.icon_shores': BADGE,
  'ui.icon_meadow': BADGE,
  'ui.icon_village': BADGE,
  'ui.icon_shop': 'F-glyph:$',
  'ui.icon_chest': 'F-glyph:▣',
  'ui.icon_waypoint': 'F-glyph:★',
  'ui.icon_talk': LABEL,
  'ui.act_swing': LABEL,
  'ui.act_roll': LABEL,
  'ui.act_hop': LABEL,
  'ui.act_use': LABEL,
  'ui.act_view': LABEL,
  'ui.act_lock': LABEL,
  'ui.act_map': LABEL,
  'ui.act_settings': LABEL,
  'ui.act_tool': LABEL,
  'ui.act_journal': LABEL,
  'ui.sword_steel': 'F-glyph:⚔',
  'ui.pic_mouse': 'F-glyph:•',                 // the controls card's row glyph (js/hud/menus.js)
  'ui.pic_keycap': 'F-glyph:•',
  'ui.pic_controller': 'F-glyph:•',
  'ui.pic_phone': 'F-glyph:•',
  'ui.ui_icons': BADGE,                        // world signs (js/world-mod.js); item rows fall back to the item's own key
  'ui.action_icons': 'F-none',                 // nothing reads the sheet: the act_* keys are used one by one
  'ui.pictos': 'F-none',                       // as action_icons, for the pic_* keys
  'ui.icons_journal': 'F-glyph:✎ ◆ ♞ ❦ ⌖ ✿ ✲ · ‥ ✉ ✺ ↺',   // S-037b: one per cell, each caller's glyph (js/hud/icons.js)
  'ui.ui_wenna_glow': 'F-canvas:CSS radial gradient #ffe9a8 (styles.css #wenna-glow)',   // S-065
  'ui.portrait_puddle': 'F-canvas:a #8a5a30 disc with a P in Fredoka (js/hud/portraits.js)',   // S-077
  'ui.portrait_nell': 'F-canvas:a #c2563f disc with an N in Fredoka (js/hud/portraits.js)',   // S-068a
  'ui.portrait_kinako': 'F-canvas:a #6b4a8c disc with a K in Fredoka (js/hud/portraits.js)',   // S-092
  'ui.portrait_wick': 'F-canvas:a #5a3d6b disc with a W in Fredoka (js/hud/portraits.js)',   // S-088
  'ui.portrait_flick': 'F-canvas:a #2b2238 disc with an F in Fredoka (js/hud/portraits.js)',
  'ui.ui_frame_wenna_corner': 'F-none',        // S-065: her frame without the ornament
  'ui.ui_journal_cover': 'F-canvas:CSS two-page spread (js/hud/journal.js)',   // S-037b
  'ui.ui_letter_paper': 'F-canvas:CSS sheet in the bottle\'s paper colour with an inset border (styles.css #lettercard)',   // S-075a
  'ui.ui_logpage': 'F-canvas:CSS ruled page (styles.css #lettercard .lpage)',
  'ui.icons_items': 'F-glyph:' + ITEM_CELLS.map(([, g]) => g).join(' '),   // S-052b row 4, S-057 row 1, S-091 row 2, S-092 the first of row 5: one per cell (CELL_GLYPH)
  'ui.ui_chart_world': 'F-canvas:a parchment sheet with home as a green isle (js/hud/chart-card.js draw)',   // S-080
  'ui.icons_lands': 'F-canvas:a coloured dot per land (js/chart.js CHART_NODES dot)',
  'ui.icons_hud': 'F-glyph:♫ z @ ◍ ♨ ◈ ∩ ≈ ◉ ✺ ★ ❧ ≈ ○ ⚿ ☁',   // one per cell, each caller's glyph (the fog is drawn: js/hud/chart-card.js)
  'ui.icons_collect': 'F-glyph:' + COLLECT_CELLS.map(([, g]) => g).join(' '),   // S-074: one per cell (CELL_GLYPH)
  'ui.card_slime': CARD,   // S-046
  'ui.card_mushroom': CARD,
  'ui.card_bat': CARD,
  'ui.card_bee': CARD,
  'ui.card_crab': CARD,
  'ui.card_snowpuff': CARD,
  'ui.card_dimling': 'F-canvas:a lilac teardrop with two dot eyes on the cream disc (js/hud/journal-best.js DRAWN)',   // S-058
  'ui.card_sizzle_beetle': 'F-canvas:a violet dome beetle with two dot eyes on a gold swatch disc (js/hud/journal-best.js DRAWN)',   // S-089
  'ui.card_coco_clonk': 'F-canvas:a tan monkey blob with two dot eyes on a teal swatch disc (js/hud/journal-best.js DRAWN)',
  'ui.card_mote': 'F-canvas:a gold blob of light on a night-blue swatch disc (js/hud/journal-best.js DRAWN)',   // S-090
  'ui.portrait_mote_cloaked': GLOW,
  'ui.portrait_mote': GLOW,
  'ui.portrait_mote_cross': GLOW,
  'ui.portrait_mote_bright': GLOW,
  'ui.card_boss_shroom': CARD,
  'ui.card_boss_crab': CARD,
  'ui.card_boss_frost': CARD,
  'ui.card_boss_rollo': 'F-canvas:a slate disc with two dots on the cream disc (js/hud/journal-best.js DRAWN)',   // S-062
  'ui.portrait_rollo': 'F-canvas:a #5d7391 disc with an R in Fredoka (js/hud/portraits.js)',
  'ui.portrait_wenna': 'F-canvas:the gold leaf drawn as an inline SVG (js/hud/icons.js leafHtml)',
  'ui.load_under_roots': 'F-home:loading_bg',
  'ui.load_sailing': 'F-home:loading_bg',      // S-081
  'ui.load_duskwick': 'F-home:loading_bg',     // S-085 (js/ui.js showRealmCard)
  'ui.map_home': 'F-canvas:the map made from the ground itself (js/terrain.js buildMapCanvas)',
  'ui.minimap_home': 'F-canvas:the map made from the ground itself (js/terrain.js buildMapCanvas)',
  'ui.map_duskwick': 'F-canvas:the map made from the ground itself (js/terrain.js buildMapCanvas)',
  'ui.sketch_home_1': SKETCH,   // S-076
  'ui.sketch_home_2': SKETCH,
  'ui.sketch_home_3': SKETCH,
  'ui.sketch_home_4': SKETCH,
  'ui.sketch_duskwick_1': SKETCH,   // S-086b
  'ui.sketch_duskwick_2': SKETCH,
};

/** the code's kind: 'home' | 'flat' | 'canvas' | 'mesh' | 'glyph' | 'none', or null when it is not a valid code */
export function fallbackKind(code) {
  if (typeof code !== 'string') return null;
  if (code === 'F-mesh') return 'mesh';
  if (code === 'F-none') return 'none';
  let m = code.match(/^F-home:([a-z0-9_]+)$/);
  if (m) return 'home';
  m = code.match(/^F-flat:#[0-9a-f]{6}$/);
  if (m) return 'flat';
  if (/^F-canvas:\S/.test(code)) return 'canvas';
  if (/^F-glyph:\S/.test(code)) return 'glyph';
  return null;
}
