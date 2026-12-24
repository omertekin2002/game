// Duskwick's creatures (S-089; docs/roadmap/bible/creatures.md#enemy-sizzle-beetle, #enemy-coco-clonk, #spawn-tables): a
// land's species file, pure data with no imports. js/data.js puts the species into ENEMY (the shape there, with `gems` a
// gem tier: 1) and the tables into REALM_SPAWNS and DARK_SPAWNS. Each teaches one idea: make the charger hit a rock; step
// off the reticle.
//  - emerge: 'sand' (it digs itself out) and 'bush' (it drops from its palm).
//  - body: its own { hurtY, glint, aura } over its archetype's (js/ai/index.js): the beetle is lower than a crab, the
//    monkey stands on the ground where a snowpuff floats.
//  - from: 'ch8': their Bestiary pages are listed once Duskwick's own chapter is done, or as soon as Pip has met one.
export const DUSKWICK_ENEMIES = {
  sizzle_beetle: {
    name: 'Sizzle Beetle', archetype: 'charger', hp: 4, r: 0.46, flying: false, emerge: 'sand', gems: 1, poof: 0xffb36b, realm: 'duskwick',
    params: { windup: 0.65, speed: 7.5, dur: 0.8, reach: 6.8, guard: false, bonkOpen: 1.2, stripeLock: 0.25, missCool: 0.6, tier: 1, scuttle: true, waterEmerge: false },
    body: { hurtY: [0, 0.6], glint: [0, 0.36, 0.5], aura: [1.8, 1.1, 0.36] },
    model: 'enemy_sizzle_beetle', card: 'card_sizzle_beetle', lore: 'best.sizzle_beetle.hoot', tip: 'best.sizzle_beetle.clover', from: 'ch8',
    voice: { wind: 'beetleHiss' },
  },
  // shot: what it throws (js/entities.js Projectile); hold: how high it lifts it (m); perch: the prop it lives under
  coco_clonk: {
    name: 'Coco Clonk', archetype: 'lobber', hp: 3, r: 0.40, flying: false, emerge: 'bush', gems: 1, poof: 0xf3d7b0, realm: 'duskwick',
    params: { windup: 0.60, range: 12, volley: 1, hopBack: 2, hopBackT: 0.5, keep: [8, 12], tier: 1, shot: 'coconut', hold: 0.78, perch: 'tree_palm' },
    body: { hurtY: [0, 0.75], glint: [0, 0.88, 0.1], aura: [1.5, 1.5, 0.46] },
    model: 'enemy_coco_clonk', card: 'card_coco_clonk', lore: 'best.coco_clonk.hoot', tip: 'best.coco_clonk.clover', from: 'ch8',
    voice: { wind: 'cocoWobble' },
  },
};

/** what Duskwick's regions roll, by region id (S-083's W.regions; steps/M09-M12.md R10): [id, weight] pairs and how many may
 *  be about at once. Wickhaven is a town: nothing, ever */
export const DUSKWICK_SPAWNS = {
  wickhaven: { enemies: [], max: 0 },
  towerhead: { enemies: [['sizzle_beetle', 2], ['coco_clonk', 2]], max: 5 },
  coralsteps: { enemies: [['coco_clonk', 3], ['sizzle_beetle', 2]], max: 5 },
  embersands: { enemies: [['sizzle_beetle', 4], ['coco_clonk', 2]], max: 6 },
};
/** and its dark zones (cells W.dark: the Sizzle Sands Tube, the Coral Cupboard), only inside them */
export const DUSKWICK_DARK = { enemies: [['dimling', 1]], max: 3 };
