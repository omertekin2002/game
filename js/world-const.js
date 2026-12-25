// The home island recipe's grid dimensions: only the default size. A World reads its own grid from the instance
// (W.size, W.half, W.n; new World(seed, { size })), so code that works on a world reads those, never these.
export const SIZE = 360, HALF = 180, N = SIZE + 1;
export const CHUNK = 40;
export const NCH = Math.ceil(SIZE / CHUNK);
/** how far (m) the beams of a plank deck reach down from its top (js/realms/decks.js): a head lower than that passes under it (S-083) */
export const DECK_UNDER = 0.25;
/** the Lamplighter kit's solids (S-082a; docs/roadmap/bible/atlas-isles.md#shared): the `solid` a record of W.waystones or
 *  W.beacons carries, which world-post.js attachPost makes a collider. Half length, half depth and height of a bench; a
 *  beacon's plinth and height at scale 1; a jetty lamp's post */
export const KIT_SOLID = { bench: { hx: 0.9, hz: 0.275, h: 1.35 }, beacon: { r: 0.5, h: 1.6 }, lamp: { r: 0.14, h: 3.2 } };
/** the same for the pieces of S-082b and the shipped props a curio may bring, by prop type (js/props-kit.js; a piece's own frame, +z
 *  its front). `parts`: several solids; `over` (m): one that starts that high, to walk under; `body: false`: nothing to bump into,
 *  only no grass through the slab and its kerb; `cover`: there only while what covers the piece is (a root-gate's earth, kit-mod.js) */
export const PIECE_SOLID = {
  kit_ruin_pillar: { r: 0.45, h: 2.2 }, kit_ruin_arch: { parts: [{ x: -0.82, r: 0.44, h: 2.8 }] }, kit_ruin_lampstump: { r: 0.36, h: 1.1 },
  kit_ruin_ring: { r: 1.75, h: 0.1, body: false }, kit_log_niche: { hx: 0.225, hz: 0.175, h: 0.6 },
  kit_hollow_door: { hx: 1.3, hz: 0.27, h: 2.6 }, gate_star_door: { hx: 1, hz: 0.17, h: 2.8 },
  kit_rootgate: { parts: [{ z: 4.5, r: 1.5, h: 2.7 }, { z: -4.95, r: 1.3, h: 1.9 }, { z: -0.2, hx: 0.72, hz: 3.1, h: 2.8, over: 1.2 }, { z: 5.5, r: 1.05, h: 0.95, cover: true }] },
  sign: { hx: 0.5, hz: 0.1, h: 1.3 }, pot: { r: 0.3, h: 0.57 },
};
/** S-086a, a land's finds (js/realms/isle-finds.js): the chests' box (world-collide.js CHEST_FIT and the closed lid's top); what stands for the gates of the tools to
 *  come; the rock round a Hollow door (its bank, behind it), round a star door (the alcove it shuts, which goes back from it) and round a chest (a heap), as js/props-finds.js draws them. `level`: solid at its own height only, for
 *  who walks on the terrace over it */
export const CHEST_SOLID = { parts: [{ z: 0.03, hx: 0.52, hz: 0.41, h: 0.849 }] };
export const GATE_SOLID = { tide_stone: { r: 0.42, h: 1.6 }, hookbloom: { r: 0.3, h: 4.6 }, soft_earth: { r: 0.72, h: 0.42 } };
export const ROCK_SOLID = {
  bank: { parts: [{ z: -1.6, r: 1.45, h: 3, level: true }, { x: -1.75, z: -0.75, r: 0.85, h: 1.7, level: true }, { x: 1.75, z: -0.75, r: 0.85, h: 1.7, level: true }] },
  alcove: { parts: [{ x: -1.65, z: -0.95, hx: 0.65, hz: 1.2, h: 3.3, level: true }, { x: 1.65, z: -0.95, hx: 0.65, hz: 1.2, h: 3.3, level: true }, { z: -2.55, hx: 2.2, hz: 0.55, h: 3.3, level: true }, { z: -0.95, hx: 1, hz: 1.2, h: 3.7, over: 2.8 }] },
  heap: { r: 2.3, h: 1.9 },
  wall: { hx: 0.95, hz: 0.36, h: 1.42 },
};
/** where the Lamp Log's niche stands in that bit of wall: its foot over the ground, its middle in front of the wall's (m) */
export const WALL_NICHE = { y: 0.62, z: 0.2 };
/** S-086b: what a Sleeping Acorn lies in, in the acorn's own frame (y: how high it lies over the ground), and the curios js/props-finds.js draws. A palm's kite has none */
export const BED_SOLID = {
  stump: { solid: { parts: [{ r: 0.3, h: 0.25, body: false }, { z: -0.62, r: 0.32, h: 0.62 }] } },
  stones: { solid: { parts: [{ r: 0.3, h: 0.25, body: false }, { x: -0.2, z: -0.5, r: 0.34, h: 0.5 }, { x: 0.42, z: -0.28, r: 0.22, h: 0.36 }] } },
  flowers: { y: 0.27, solid: { hx: 0.62, hz: 0.19, h: 0.06 } },
};
export const LOOK_SOLID = { chalk_moth: { hx: 0.62, hz: 0.42, h: 0.62 }, chalk_tree: { hx: 0.62, hz: 0.42, h: 0.62 }, shell_row: { hx: 0.66, hz: 0.38, h: 0.4 }, stone_stack: { r: 0.3, h: 0.95 }, moth_kite: null, pool_crab: null, pool_shells: null, pool_star: null };
/** S-090b, one of Mote's traces (W.storyMarks; js/realms/dress.js dressTrace): the scorched spiral is 2r across, the scrap lamp stands on its outermost turn, `lamp` from its middle (m) */
export const TRACE = { r: 0.8, lamp: 0.72 };
/** Pip arrives, and stands up, this far (m) in front of a bench */
export const BENCH_FRONT = 1.2;
