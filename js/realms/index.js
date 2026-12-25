// The realm registry (S-018, docs/roadmap/bible/systems.md#realm-registry): every land, dungeon, interior and variant
// is a realm. REALMS is pure data; generateRealm builds one. Home is today's untouched generateWorld; every other realm
// is built by its recipe (RECIPES, filled by js/realms/recipes/*.js). No Three.js here.
import { generateWorld } from '../world.js';
import { RECIPES, REGISTRY } from './world-realm.js';
import { PALETTES } from './palettes.js';
import { REGIONS } from '../data.js';
import { BEDS as DUSKWICK_BEDS, TRACKS as DUSKWICK_TRACKS } from './duskwick.js';
import { BENCH_NAMES } from './duskwick/finds.js';
import { HOME_BENCHES } from '../content/benches.js';
import { dressKit } from './dress.js';
import './recipes/sandbox.js';
import './recipes/cloudbell.js';
import './recipes/dungeon.js';
import './recipes/interior.js';
import './recipes/lagoon.js';

export { RECIPES };
export { RealmWorld } from './world-realm.js';
export { PALETTES } from './palettes.js';

/** a land's views as its atlas gives them: `yaw` a compass bearing in degrees (0 north, clockwise), `pitch` degrees up, `y` the
 *  eye's height when it is not Pip's own → the engine's radians (yaw 0 south, π north). Every land from Duskwick on uses it */
const bearings = (L) => L.map((v) => ({ ...v, yaw: Math.PI - (v.yaw * Math.PI) / 180, pitch: (v.pitch * Math.PI) / 180 }));

export const REALMS = {
  home: {
    id: 'home', name: 'Starseed Isle', kind: 'overworld', size: 360, seed: 7151, recipe: 'home',
    palette: 'home', music: 'village', hidden: false, parent: null, arrive: 'tree',
    benches: Object.fromEntries(HOME_BENCHES.map((b) => [b.id, b.name])),   // S-082a: their names while another realm is loaded (js/travel.js travelMenu)
    // the four WP7 perf views (village, woods, shores, hilltop: perfLocations(generateWorld(7151)), js/perf/locations.js;
    // tests/realms.test.js keeps them equal)
    views: [
      { x: 0, z: 13, yaw: Math.PI, pitch: 0 },
      { x: -0.041292587733492425, z: -65.83406201188745, yaw: Math.PI, pitch: 0 },
      { x: 4.086398320847746, z: 84.10943212649214, yaw: Math.PI, pitch: 0 },
      { x: 84.5, z: 32.5, yaw: Math.PI, pitch: 0 },
    ],
  },
  cloudbell: {
    id: 'cloudbell', name: 'Cloudbell Gardens', kind: 'overworld', size: 96, seed: 2141, recipe: 'cloudbell',
    palette: 'cloudbell', music: 'cloudbell', hidden: false, parent: 'home', arrive: 'quay', tod: 17.35 / 24,
    tracks: { cloudbell: { from: 'peaks', transpose: 5, bpm: 88, drop: ['perc'] } },
    views: [
      { x: 0, z: 29.75, yaw: Math.PI, pitch: 0.15 }, { x: 0, z: -27, yaw: 0, pitch: 0.06 },
      { x: 26, z: 0, yaw: -Math.PI / 2, pitch: 0.22 }, { x: -8, z: 0, yaw: Math.PI / 2, pitch: 0.3 },
    ],
  },
  sandbox: {
    id: 'sandbox', name: 'Sandbox', kind: 'overworld', size: 96, seed: 9001, recipe: 'sandbox',
    palette: 'sandbox', music: 'sandbox', hidden: true, debug: true, parent: 'home', arrive: 'jetty',
    // S-028: registered with G.audio.addTrack before the realm is first built (RealmManager.swap); its region plays it
    tracks: { sandbox: { from: 'meadow', transpose: 2, bpm: 96, drop: ['perc'] } },
    views: [
      { x: 0, z: 10, yaw: Math.PI, pitch: 0 }, { x: 0, z: -24, yaw: 0, pitch: 0 },
      { x: 24, z: 0, yaw: -Math.PI / 2, pitch: 0 }, { x: -20, z: 20, yaw: 2.4, pitch: -0.1 },
    ],
  },
  // S-048: the sandbox recipe's 'gap' layout (js/realms/recipes/sandbox.js GAP): two platforms joined by nothing and a
  // `gap` gate record, for the movement-ability tests (the `tools` in-page suite). Debug only, never unhidden
  sandbox_gates: {
    id: 'sandbox_gates', name: 'Sandbox gates', kind: 'overworld', size: 64, seed: 9002, recipe: 'sandbox', layout: 'gap',
    palette: 'sandbox', music: 'sandbox', hidden: true, debug: true, parent: 'home', arrive: 'ground',
    tracks: { sandbox: { from: 'meadow', transpose: 2, bpm: 96, drop: ['perc'] } },
    views: [
      { x: 0, z: 14, yaw: Math.PI, pitch: 0 }, { x: -8, z: 0, yaw: Math.PI / 2, pitch: -0.1 },
      { x: 8, z: 0, yaw: -Math.PI / 2, pitch: -0.1 }, { x: 0, z: -14, yaw: 0, pitch: 0.05 },
    ],
  },
  // S-050: the test dungeon (js/realms/dungeons/sandbox_dungeon.js, built by the dungeon recipe): four rooms the dungeon
  // steps fill with the kit and the puzzle entities. Debug only, never unhidden. size is the compiled grid (the recipe
  // checks it); the views: the entrance looking south, r2's centre facing north, r3 (dark) facing east from two tiles
  // west of its centre (the centre is the pit), r4's centre facing north
  sandbox_dungeon: {
    id: 'sandbox_dungeon', name: 'Sandbox Dungeon', kind: 'dungeon', size: 56, seed: 9003, recipe: 'dungeon', data: 'sandbox_dungeon',
    palette: 'sandbox_dungeon', music: 'sandbox', hidden: true, debug: true, parent: 'sandbox', arrive: 'entry', tod: 0.5,
    tracks: { sandbox: { from: 'meadow', transpose: 2, bpm: 96, drop: ['perc'] } },
    views: [
      { x: -7, z: -17, yaw: 0, pitch: 0 }, { x: -13, z: 0, yaw: Math.PI, pitch: 0 },
      { x: -3, z: 0, yaw: Math.PI / 2, pitch: 0 }, { x: -5, z: 13, yaw: Math.PI, pitch: 0 },
    ],
  },
  // S-057: the dark test dungeon (js/realms/dungeons/sandbox_dark.js): wall-lanterns, glowbud doors and a ghost for the
  // Glowbud Lantern. Debug only, never unhidden. The views: the entrance looking south, the lit hall facing west, the
  // dark room facing east, the ghost's room facing west
  sandbox_dark: {
    id: 'sandbox_dark', name: 'Sandbox Dark', kind: 'dungeon', size: 48, seed: 9005, recipe: 'dungeon', data: 'sandbox_dark',
    palette: 'sandbox_dark', music: 'sandbox', hidden: true, debug: true, parent: 'sandbox', arrive: 'entry', tod: 0.5,
    tracks: { sandbox: { from: 'meadow', transpose: 2, bpm: 96, drop: ['perc'] } },
    views: [
      { x: -3, z: -13, yaw: 0, pitch: 0 }, { x: 5, z: -9, yaw: -Math.PI / 2, pitch: 0 },
      { x: -9, z: -3, yaw: Math.PI / 2, pitch: 0 }, { x: 5, z: 5, yaw: -Math.PI / 2, pitch: 0 },
    ],
  },
  // S-059: Under the Roots (js/realms/dungeons/under_roots.js), the first dungeon, below the stair in Pip's Nook, open to every player since chapter 7
  // is whole (S-067). Like the Nook it is `hidden` only until Wenna wakes (`hiddenTill`): no save from before that Continues in there, and a
  // tester who went ahead (?realm=under_roots) gets out again (js/portals.js); home stays its resident parent through the Nook. Its bed is a deep root hum and drips. The
  // views: the Drip Hall's dais from the arch, the Glow Pit from its east door, the Wick Room and the Oil Cellar from the foot of their
  // stairs (S-060b)
  under_roots: {
    id: 'under_roots', name: 'Under the Roots', kind: 'dungeon', size: 124, seed: 40308, recipe: 'dungeon', data: 'under_roots', bundle: 'under_roots',
    palette: 'under_roots', music: 'under_roots', hidden: true, hiddenTill: 'flag:wennaAwake', parent: 'home', arrive: 'entry', tod: 0.5,
    beds: { under_roots: { drone: [55, 0.05, 300], ev: [['ambDrip', 0.25, -1]] } },
    views: [
      { x: -23, z: -35, yaw: 0, pitch: 0 }, { x: -35, z: -13, yaw: -Math.PI / 2, pitch: -0.15 },
      { x: 17, z: -39, yaw: 2.68, pitch: -0.05 }, { x: 37, z: -39, yaw: 2.6, pitch: -0.05 },
    ],
  },
  // S-073: the two Hollows of home (js/realms/hollows/*.js), puzzle caves behind the stumps of the Woods' fairy rings. Not
  // hidden: their doors wait for the Lantern (js/content/portals.js HOLLOW_DOORS). Their walls are Under the Roots', so `bundle` names
  // its art. The views: the entry looking north, the prize looking south, the two near corners looking across
  hollow_home_1: {
    id: 'hollow_home_1', name: 'The Glow-Ring Hollow', kind: 'hollow', size: 48, seed: 40373, recipe: 'dungeon', data: 'hollow_home_1', bundle: 'under_roots',
    palette: 'hollow_home_1', music: 'hollow', hidden: false, parent: 'home', arrive: 'entry', tod: 0.5,
    beds: { dungeon: { drone: [62, 0.04, 280], ev: [['ambDrip', 0.12, -1]] } },
    views: [
      { x: -5, z: 3, yaw: Math.PI, pitch: 0 }, { x: -5, z: -11, yaw: 0, pitch: 0 },
      { x: -13, z: 3, yaw: 2.4, pitch: 0 }, { x: 3, z: 3, yaw: -2.4, pitch: 0 },
    ],
  },
  hollow_home_2: {
    id: 'hollow_home_2', name: 'The Moonring Hollow', kind: 'hollow', size: 48, seed: 40374, recipe: 'dungeon', data: 'hollow_home_2', bundle: 'under_roots',
    palette: 'hollow_home_2', music: 'hollow', hidden: false, parent: 'home', arrive: 'entry', tod: 0.5,
    beds: { dungeon: { drone: [62, 0.04, 280], ev: [['ambDrip', 0.12, -1]] } },
    views: [
      { x: -5, z: 3, yaw: Math.PI, pitch: 0 }, { x: -5, z: -11, yaw: 0, pitch: 0 },
      { x: -13, z: 3, yaw: 2.4, pitch: 0 }, { x: 3, z: 3, yaw: -2.4, pitch: 0 },
    ],
  },
  // S-093: Duskwick's two Hollows, behind the Spiral doors S-086a set in the dunes and the third terrace (W.portals `duskwick:hollow1`, `hollow2`; the
  // Lantern opens them). Out with their land since S-091 (tests/hollows.test.js holds the three together); before `ch7` neither counts, for their land's `open` is asked (js/completion.js). Rock and floors
  // are their land's; H03's walls are Under the Roots', so it loads both bundles. H03 is the first Deep Hollow, three rooms in a row (S-093b): 78 m. The views of H04: as home's, its third
  // a tile up, clear of its lever
  hollow_duskwick_1: {
    id: 'hollow_duskwick_1', name: 'The Ember-Sand Hollow', kind: 'hollow', size: 78, seed: 40378, recipe: 'dungeon', data: 'hollow_duskwick_1', bundle: ['duskwick', 'under_roots'],
    palette: 'hollow_duskwick_1', music: 'hollow', hidden: false, parent: 'duskwick', arrive: 'entry', tod: 0.5,
    beds: { dungeon: { drone: [62, 0.04, 280], ev: [['ambDrip', 0.12, -1]] } },
    views: [   // the entry looking north, the Wax Cellar from its door and from its far bank, the Reading Nook from its door
      { x: -20, z: -12, yaw: Math.PI, pitch: 0 }, { x: -8, z: -28, yaw: 0.52, pitch: 0 },
      { x: 8, z: -14, yaw: -2.55, pitch: 0 }, { x: 12, z: -12, yaw: 2.68, pitch: 0 },
    ],
  },
  hollow_duskwick_2: {
    id: 'hollow_duskwick_2', name: 'The Coral Shelf Hollow', kind: 'hollow', size: 48, seed: 40379, recipe: 'dungeon', data: 'hollow_duskwick_2', bundle: 'duskwick',
    palette: 'hollow_duskwick_2', music: 'hollow', hidden: false, parent: 'duskwick', arrive: 'entry', tod: 0.5,
    beds: { dungeon: { drone: [62, 0.04, 280], ev: [['ambDrip', 0.12, -1]] } },
    views: [
      { x: -5, z: 3, yaw: Math.PI, pitch: 0 }, { x: -5, z: -11, yaw: 0, pitch: 0 },
      { x: -13, z: 1, yaw: 2.4, pitch: 0 }, { x: 3, z: 3, yaw: -2.4, pitch: 0 },
    ],
  },
  // S-077: Puddle's Grotto (js/realms/interiors/puddles_grotto.js), down the village well. A home interior like the cottages, but a cave with water in it,
  // so the dungeon recipe builds it. Not hidden: the well shows the way down from the first Peek with the Lantern on (js/content/portals.js home:well).
  // 56 m, not the 48 of the others: its three rooms are 20 tiles long. The views: the landing from the rope, the pond from its north door and from its far side,
  // Puddle's pool from the arch
  puddles_grotto: {
    id: 'puddles_grotto', name: "Puddle's Grotto", sub: 'Drip, drip, splash', kind: 'interior', size: 56, seed: 40377, recipe: 'dungeon', data: 'puddles_grotto',
    palette: 'puddles_grotto', music: 'hollow', hidden: false, parent: 'home', arrive: 'entry', tod: 0.5,
    beds: { dungeon: { drone: [62, 0.04, 280], ev: [['ambDrip', 0.12, -1]] } },
    views: [
      { x: -11, z: -14, yaw: 0, pitch: 0 }, { x: -11, z: -5, yaw: 0, pitch: -0.1 },
      { x: -11, z: 5, yaw: Math.PI, pitch: -0.05 }, { x: -11, z: 11, yaw: 0, pitch: -0.1 },
    ],
  },
  // S-054: the test cottage (js/realms/interiors/sandbox_cottage.js, built by the interior recipe) behind the sandbox's
  // house front. Debug only, never unhidden. No `tod`: an interior's clock runs. The views: the entry looking north, the
  // bed corner, the table from the rug, the way out from the fireplace
  sandbox_cottage: {
    id: 'sandbox_cottage', name: 'A Test Cottage', kind: 'interior', size: 48, seed: 9004, recipe: 'interior', data: 'sandbox_cottage',
    palette: 'home_interior', music: 'nook', hidden: true, debug: true, parent: 'sandbox', arrive: 'entry',
    views: [
      { x: -9, z: -7, yaw: Math.PI, pitch: 0 }, { x: -9, z: -9, yaw: -2.4, pitch: -0.1 },
      { x: -9, z: -9, yaw: 2.4, pitch: -0.1 }, { x: -9, z: -12, yaw: 0, pitch: 0 },
    ],
  },
  // S-075b: Pinch's Lighthouse inside (js/realms/interiors/lighthouse.js), behind its door on the Sunny Shores. Not hidden: the
  // door waits for `lanternGot` (js/content/portals.js home:lighthouse), which the end of chapter 7 sets (S-067). The views: the
  // entry looking north, the hammock from the stair, the Lamp Room as Pip steps off the stair, the way back down from the shelf
  lighthouse: {
    id: 'lighthouse', name: "Pinch's Lighthouse", sub: 'Mind the stairs', kind: 'interior', size: 48, seed: 40375, recipe: 'interior', data: 'lighthouse',
    palette: 'home_interior', music: 'nook', hidden: false, parent: 'home', arrive: 'entry',
    views: [
      { x: -9, z: -5, yaw: Math.PI, pitch: 0 }, { x: -6, z: -8, yaw: -1.9, pitch: -0.1 },
      { x: 7, z: -7, yaw: Math.PI, pitch: 0 }, { x: 11, z: -12, yaw: -0.4, pitch: -0.1 },
    ],
  },
  // S-056a: Pip's Nook (js/realms/interiors/nook.js) behind the Great Tree's root door. `hidden` like every unfinished realm,
  // but its portals open once `hiddenTill` holds for the save (js/portals.js): the I.6 scene sets it (S-066), nothing before.
  // Its bed is the step's: a slow root hum and a creak now and then. The views: the entry looking north, the bed corner, the
  // stair, the doorway to the Keepsake Hollow. S-062: its root walls are Under the Roots' painted ones, so it loads that bundle
  nook: {
    id: 'nook', name: "Pip's Nook", sub: 'Home sweet roots', kind: 'interior', size: 48, seed: 40307, recipe: 'interior', data: 'nook',
    bundle: 'under_roots', palette: 'home_interior', music: 'nook', hidden: true, hiddenTill: 'flag:wennaAwake', parent: 'home', arrive: 'entry',
    beds: { nook_room: { drone: [55, 0.02, 280], ev: [['ambCreak', 0.05, -1]] } },
    views: [
      { x: -7, z: -3, yaw: Math.PI, pitch: 0 }, { x: -9.4, z: -9.4, yaw: -2.3, pitch: -0.1 },
      { x: -8.6, z: -5, yaw: -1.35, pitch: -0.3 }, { x: -7, z: -9, yaw: Math.PI / 2, pitch: 0 },
    ],
  },
  // S-083: Duskwick, the first land beyond home (js/realms/recipes/lagoon.js; docs/roadmap/bible/atlas-isles.md#duskwick). Out since
  // chapter 8 (S-091): from here on its prints are frozen, and what comes later comes in post-passes. `open`: when the chart may list it; `bollard`: where the Dandelion ties up (S-081); `lit`: what ends
  // its dimness (S-085: until then its track and its town's bed miss a voice, js/realms/duskwick.js). The views: the jetty spawn, the Tower's headland from the saddle, the
  // Coco Grove toward Wickhaven, the whole isle from the height of the Tower's window ledge
  duskwick: {
    id: 'duskwick', name: 'Duskwick', kind: 'overworld', size: 448, seed: 40211, recipe: 'lagoon',
    palette: 'duskwick', music: 'duskwick', hidden: false, open: 'flag:ch7', parent: null, arrive: 'jetty',
    tod: null, bundle: 'duskwick', enemies: 'duskwick', dash: true, benches: BENCH_NAMES, rootgate: true,
    bollard: { x: -6, z: 140 },
    tracks: DUSKWICK_TRACKS, beds: DUSKWICK_BEDS, lit: 'flag:beacon:duskwick',
    views: bearings([
      { x: -8, z: 128, yaw: 0, pitch: 0 }, { x: 66, z: -72, yaw: 45, pitch: 12 },
      { x: -90, z: 40, yaw: 90, pitch: -2 }, { x: 120, z: -118, y: 33.5, yaw: 220, pitch: -12 },
    ]),
  },
};

REGISTRY.realms = REALMS;   // what the recipes read (a portal's destination name)

/** home's realm fields on a World from generateWorld; the generated data is not touched. W.spawns: the Tree first,
 *  then the portals' back spawns placePortals wrote (S-026), then the five benches' (S-082a). W.palette / W.regions (S-027): the shipped look and home's
 *  region table (data.js REGIONS itself, by reference: W.reg holds its indices) */
export function decorateHome(W) {
  W.realm = 'home';
  W.palette = PALETTES.home;
  W.regions = REGIONS;
  W.spawns = { tree: { x: W.spawn.x, z: W.spawn.z, facing: Math.PI }, ...(W.spawns || {}) };
  W.portals = W.portals || [];
  return dressKit(W);
}

/** build realm `id`. o.seed overrides the realm's seed; the other options go to its generator (generateWorld's or the
 *  recipe's generate) */
export function generateRealm(id, o = {}) {
  const R = Object.hasOwn(REALMS, id) ? REALMS[id] : null;
  if (!R) throw new Error(`unknown realm ${id}`);
  if (R.recipe === 'home') return decorateHome(generateWorld(o.seed ?? R.seed, o));
  const Recipe = RECIPES[R.recipe];
  if (!Recipe) throw new Error(`realm ${id}: no recipe ${R.recipe}`);
  const W = new Recipe(R, o);
  W.generate(o);
  return dressKit(W);
}
