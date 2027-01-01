// The lagoon recipe (S-083, docs/roadmap/bible/atlas-isles.md#duskwick-recipe): Duskwick, a ring isle round a lagoon. Inland a knoll
// climbs to a saddle and a headland plateau (Tower Head); the west shore is black dunes with hot pools and basalt stacks (Ember
// Sands); the east falls to the reef in coral terraces (Coral Steps); Wickhaven stands on stilts over the lagoon. LAGOON holds every
// number, so the steps that dress the land (S-084a on) read the same coordinates. Each stage that draws has its own stream,
// new RNG(seed * 3 + c): 1 the outline and the Mouth Rocks, 3 the knoll, 5 the plateau, 7 the dunes, 9 the terraces and the tide pools.
// What grows and lies on it (S-084a: dress(), SCATTER; the models: js/realms/props/duskwick.js) draws from new RNG(seed * 5 + 1). The landmarks, the
// town's houses and its lantern strings (S-084b: towerStair(), landmarkProps(), strings(); js/realms/props/duskwick-landmarks.js, duskwick-tower.js) draw from none.
// Bearings are compass degrees (0 north, clockwise); d is the distance inland from the shore line, dL from the lagoon's edge.
import { RealmWorld, RECIPES } from '../world-realm.js';
import { RNG, clamp, lerp, smoothstep, sampleSpline, distToSeg, len2, TAU } from '../../util.js';
import { addDeck, deckRails, layRails, standStilts } from '../decks.js';
import { bareMask, onLine, scatterTable } from '../scatter-table.js';
import { CORAL_TINTS, RIM, SOLID as KIT } from '../props/duskwick.js';
import { CHIMNEY, HOUSE, LONG, MAST, SOLID as BIG, chimneySolid } from '../props/duskwick-landmarks.js';
import { TOWER, TOWER_POSTS, around, towerDecks, towerR } from '../props/duskwick-tower.js';
import { lampAt, lampsOn, poleTip, poleTop, polesAlong } from '../lamp-strings.js';
import { TOWER_DOOR } from '../duskwick/tower.js';
import { darkAt } from '../../dark.js';
import { duskwickFinds } from '../duskwick/finds.js';
import { duskwickPeople } from '../duskwick/people.js';
import { LAMPS, LONG_DOOR } from '../duskwick/stories.js';
import { isleFinds } from '../isle-finds.js';
import { addBazaar, addBerth } from '../berth.js';

const D2R = Math.PI / 180;
/** compass bearing (degrees) → the engine's facing (rad, 0 south, π north) */
export const facingOf = (deg) => Math.PI - deg * D2R;
/** (x, z) `rho` m from (cx, cz) on compass bearing `deg` */
const polar = (cx, cz, deg, rho) => ({ x: cx + Math.sin(deg * D2R) * rho, z: cz - Math.cos(deg * D2R) * rho });
const bearing = (x, z) => { const a = Math.atan2(x, -z) / D2R; return a < 0 ? a + 360 : a; };
/** b − a on the compass, −180 … 180 */
const turn = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
/** the smaller / larger of a and b, rounded where they meet (k: over how many metres) */
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
/** 0 → 1 as t goes 0 → 1, straight but for its rounded ends (r of the way): a slope that stays near its mean */
const ease = (t, r = 0.12) => { t = clamp(t, 0, 1); const q = t < r ? (t * t) / (2 * r) : t > 1 - r ? 1 - r - ((1 - t) ** 2) / (2 * r) : t - r / 2; return q / (1 - r); };

export const LAGOON = {
  /** the shore line r(θ) and its two lobes (Tower Head, the Coral Steps: R39), the beach and the sea floor */
  shore: { r: 168, wave: 10, cycles: 3, lobes: [{ at: 45, r: 30, pow: 10 }, { at: 115, r: 28, pow: 6 }] },
  beach: { top: 1.2, w: 8, edge: -0.4, floor: -6, fall: 30 },
  ground: { h: 1.2, bump: 0.6, scale: 8 },
  knoll: { x: 18, z: -28, r: 64, h: 16, bump: 1.5, scale: 26 },
  head: { x: 112, z: -112, r: 42, h: 14, land: 20, cliff: 1.35, sea: [330, 120] },
  /** the saddle's crest: from the knoll's shoulder over its low point (h 6) on to the plateau; w its flat top */
  saddle: { w: 10, side: 0.62, crest: [[52, -44, 8], [66, -72, 6], [92, -94, 14]] },
  stacks: [{ id: 'gullStack', x: 160, z: -98, r: 5, h: 20 }, { id: 'lanternStack', x: 98, z: -176, r: 6, h: 8 }],
  lagoon: { x: -8, z: 92, rx: 74, rz: 58, floor: [-2.4, -1.0, -0.3] },
  /** where rings of light lie on the lagoon by night (S-085): open water beside the walks, near enough to look down on */
  glows: [[-16, 62], [-1, 71], [-15, 108], [0, 116], [-16, 124], [-1, 131], [14, 81], [30, 82], [30, 97], [46, 97], [61, 95], [-29, 84], [-14, 40], [-46, 83], [-60, 98], [-75, 99], [-76, 84], [-3, 42]],
  mouth: { x: -8, z0: 150, z1: 182, w: 26, h: -2.6 },
  /** the berth before the jetty's head, dug for a boat: too deep to wade from the planks' end (hw: half its width; south of it the rim goes on round) */
  berth: { x: -8, z0: 136, z1: 142.4, hw: 4.6, h: -1.1 },
  rocks: { x: [-24, 8], z: [150, 176], every: 3.5, r: [1.2, 2.0] },
  dunes: { from: 175, to: 315, w: 40, h: [0.6, 4], along: 20, wave: 30 },
  /** x, z, radius, rim height: a small terrace between P2 and P5, the highest to the north. The first is the largest */
  pools: [[-125.5, -50.75, 5, 2.0], [-119.5, -61, 4.5, 2.7], [-109.8, -56.5, 4, 2.3], [-109, -67, 4, 3.0], [-118, -69.9, 3.5, 3.5], [-101.5, -55, 3, 2.0]],
  chimneys: [{ x: -152, z: -22, r: 5, h: 18 }, { x: -160, z: -8, r: 4, h: 14 }, { x: -145, z: -2, r: 3.5, h: 11 }],
  tube: { x: -62, z: -40, bx: -86, bz: -58, w: 12, h: 4.4, lane: 4, room: 5 },
  /** the terraces by d (their risers' feet), the ramps' bearings, how long and wide a ramp is; the reef shelf's heights */
  steps: { from: 70, to: 175, d: [14, 26, 38, 50], h: [3, 6, 9, 12], riser: 1.45, ramps: [85, 120, 160], run: 7, w: 3, shelf: [0.4, 1.0], pools: 22 },
  /** the Coral Cupboard: a notch in the h-3 riser beside the 120° ramp (which cuts that riser on bearing 120 itself) */
  cupboard: { at: 124.5, w: 4, deep: 4 },
  /** the stair down the north cliff: its top and foot, the ledge's radius, and its flights: the first `first` m north of the top, `row` m apart */
  vault: { top: [138.5, -128, 14], foot: [146, -140, 1.2], ledge: 6, flights: 6, w: 1.6, run: 5.2, first: 3.5, row: 2, gate: 2.5 },
  paths: {
    P1: { w: 2.4, k: 1, pts: [[-8, 30], [40, -20], [66, -72], [92, -94], [121, -119]] },
    P2: { w: 2.4, k: 1, pts: [[-8, 30], [-64, 28], [-112, -46], [-140, -14]] },
    P2b: { w: 2.4, k: 1, pts: [[-84, 92], [-96, 66], [-90, 40], [-64, 28]] },   // the west boardwalk's way to P2
    P3: { w: 2.4, k: 1, pts: [[68, 88], [64, 36], [120, 30]] },   // then down the 120° ramps to the Reef Shelf (160, 90): makePaths
    P4: { w: 2.4, k: 1, pts: [[40, -20], [18, -28]] },
    P5: { w: 1.8, k: 0.5, pts: [[-140, -14], [-120, -90], [-60, -140], [52, -112], [66, -72]] },   // the Old Shore Walk, half grown over
  },
  /** where a player enters each region (the sightlines start here) */
  entries: { wickhaven: [-8, 128], towerhead: [44, -40], coralsteps: [64, 36], embersands: [-64, 28] },
  spawns: { jetty: [-8, 128, 0, 'jetty'], tower: [124, -104, 225, "Lamplighters' Tower"], rootgate: [52, -104, 157, 'root-gate'], vault: [146, -134, 200, 'Vault door'] },
  /** ground a later step builds on: flat within r (h: at that height) */
  flats: [{ id: 'tower', x: 126, z: -124, r: 7.5, h: 14 }, { id: 'oldFan', x: 136, z: 40, r: 3, h: 12 }, { id: 'knollRing', x: 20, z: -32, r: 2.2, h: 17.05 }],
  /** the old Lamplighters' ruins (S-084b): the beacon ring on Candle Knoll, half an arch by the path over the saddle, its broken end toward the path */
  ruins: [{ id: 'duskwick:knoll-ring', kind: 'kit_ruin_ring', x: 20, z: -32, rot: 0.5 }, { id: 'duskwick:saddle-arch', kind: 'kit_ruin_arch', x: 84, z: -86, rot: 2.16 }],
  /** the Vault door: in the cliff behind the ledge, looking out to sea (the ledge's middle is (146, -140)) */
  vaultDoor: { x: 146, z: -132.9, deg: 0 },
  /** Wickhaven's band round the lagoon; how far from the isle's middle the two shore regions begin (nearer in all of it is Tower Head's knoll); the blend at each border */
  town: { band: 20, blend: 12, middle: 60 },
  /** each region's landmark (S-084b builds them; the Chimneys stand) and its top's height; S-086a's benches and the landmark each looks at.
   *  From every entry and bench the view to it is kept clear: sightlines() */
  landmarks: { wickhaven: [-8, 86, 17.6], towerhead: [126, -124, 42], coralsteps: [136, 40, 27], embersands: [-152, -22, 18] },
  benches: { jetty: [-2, 97, 'wickhaven'], knoll: [24, -26, 'towerhead'], saddle: [80, -88, 'towerhead'], pools: [-108, -44, 'embersands'], fan: [126, 30, 'coralsteps'] },
  sight: 3,
  /** the Coco Grove: a ring of palms, those the path runs through a step aside; the coconuts piled in it and on Tower Head */
  grove: { x: -90, z: 40, r: 9, n: 14 },
  stashes: [[-84, 46], [-98, 30], [77, -126.5]],   // (the last 8 m from the atlas's spot, up off the slope)
  /** the Lamp Hooks: along the top terrace's edge between two bearings */
  hooks: { from: 98, to: 115, every: 2 },
  /** ground kept bare for what S-084b, S-086a and S-182 put there (x, z, radius): the Tower with its stair and door, the Old Fan, the ruin ring,
   *  the Saddle Arch, the root-gate, the head of the Vault Stair, the thornglass chest's place */
  keep: [[123.5, -122, 11], [136, 40, 4.5], [20, -32, 4.5], [84, -86, 3.5], [52, -112, 8], [138.5, -126, 4], [120, 4, 3]],
};
/** the lines of sight nothing may stand in, each to its landmark's top: from every region's entry point and bench, and from the jetty to the
 *  Tower → [{ id, x, z, tx, tz, top }]; LAGOON.sight m either side of each is bare */
export function sightlines() {
  const L = LAGOON, out = [], add = (id, x, z, region) => { const [tx, tz, top] = L.landmarks[region]; out.push({ id, x, z, tx, tz, top }); };
  for (const r in L.entries) add('entry ' + r, ...L.entries[r], r);
  for (const b in L.benches) add('bench ' + b, ...L.benches[b]);
  add('jetty to the Tower', ...L.entries.wickhaven, 'towerhead');
  return out;
}
/** how many of each kind for 100 m² of a region's free ground (the step's table; what is free, and where in it each kind keeps to: dress()) */
export const SCATTER = {
  wickhaven: { palm: 0.6, shrub: 0.2, bush: 0.4, rock: 0.1, driftwood: 0.1, grass: 6, flowers: 3, shell: 0.5 },
  embersands: { palm: 0.3, bush: 0.1, rock: 0.4, driftwood: 0.15, grass: 3, flowers: 1, shell: 0.3 },
  coralsteps: { palm: 0.15, shrub: 0.8, fan: 0.6, bush: 0.4, rock: 0.2, driftwood: 0.05, grass: 4, flowers: 2, shell: 0.4 },
  towerhead: { palm: 0.25, bush: 0.3, rock: 0.5, grass: 6, flowers: 3 },
};

/** Wickhaven's decks (top h 1.6; #duskwick-wickhaven): [id, ax, az, bx, bz, width, group, options]. The planks to the houses are as
 *  long as the gap is (5-10 m), each lapping 0.5 m on to both decks */
export const DECK_H = 1.6;
export const TOWN = {
  decks: [
    ['square', -22, 88, 6, 88, 20, 'square', { plank: 'along' }],
    ['north', -8, 78.5, -8, 30, 3, 'north'], ['west', -21.5, 90, -84, 92, 3, 'west'], ['east', 5.5, 90, 68, 88, 3, 'east'],
    ['jetty', -8, 97.5, -8, 136, 3, 'square'], ['jettyHead', -8, 135.5, -8, 140.5, 6, 'square', { plank: 'along', open: 'b' }],
    ['pierLink', 5.5, 96, 13.2, 96, 3, 'east'], ['pier', 12, 96, 20, 112, 3, 'east', { open: 'b' }],
    ['longHouse', -34, 97.5, -34, 117, 14, 'west', { plank: 'along' }], ['longPlank', -20.5, 96.6, -29, 99.4, 2.4, 'west'],
  ],
  /** the eight houses' 8 × 8 m decks and the point of a boardwalk each plank runs to */
  houses: [
    ['W1', -36, 80, -36, 90.45], ['W2', -52, 102, -52, 90.97], ['W3', -66, 80, -66, 91.42], ['N1', 6, 60, -8, 60], ['N2', -22, 52, -8, 52],
    ['E1', 22, 102, 22, 89.48], ['E2', 38, 78, 38, 88.96], ['E3', 52, 104, 52, 88.51],
  ],
  house: 8, plank: 2.4,
  /** where moths flutter on Wickhaven's evenings (S-085: x, z, how far they stray): the square, the boardwalks, the jetty's head */
  moths: [[-15, 82, 3], [-4, 84, 2.5], [-9, 93, 3], [1, 90, 3], [-8, 62, 2], [-8, 40, 2], [-44, 91, 2.5], [-68, 91.5, 2.5], [28, 89.5, 2.5], [56, 88.5, 2.5], [-8, 112, 2], [-8, 134, 2.5]],
  /** the pots (S-084a): x, z, size: one by each house's plank, a pair by the Long House's door, three in the square's corners */
  pots: [[-20.9, 79.1, 1], [-20.1, 79, 0.8], [5, 96.9, 0.95], [-31.3, 99.6, 1], [-37, 99.8, 0.85]],
  /** the decks a boat ties up at: a round piling every 4 m in place of every other thin rail post (the kit's jetty post) */
  piers: ['jetty', 'jettyHead', 'pier'],
  mast: { x: -8, z: 86, r: 1.6 }, longHouse: { x: -34, z: 108, r: 8.6 }, bollard: { x: -6, z: 140, r: 0.22 },
  /** the Dandelion's berth, her bow north (x, z, bearing), and where Nell stands on the jetty's head, looking to the town (S-081) */
  boat: [-4, 136, 0], nell: [-9.6, 138.4, 0],
  /** S-084b. strings: the rail posts of the square (the nearest to each point) a cord of lanterns comes down to from the mast's top; walks: the decks
   *  with a lantern on a pole every 8 m, the first so far from their start; lamp: the jetty's lamp post, on the square beside the jetty's mouth */
  strings: [[-22, 78], [-15, 78], [-1, 78], [6, 78], [6, 98], [-1.5, 98], [-14.5, 98], [-22, 94]],
  walks: { north: 4.5, west: 4, east: 4, jetty: 2.5, pier: 5 }, lampEvery: 8,
  lamp: { x: -10.3, z: 97.45 },
  /** the bazaar pier's mooring: a bollard on its end, two striped poles in the water, before the bow and behind the stern of Kinako's boat (S-092: she lies across the pier's end, bow to the jetty: x, z,
   *  bearing) */
  mooring: { bollard: [20.7, 111.0], poles: [[17.5, 117.6], [30.6, 111.1]], boat: [24, 114, 243.435] },
  /** the shore heads: ground raised to the planks where a boardwalk lands */
  heads: [[-8, 27.6], [-86.4, 92.1], [70.4, 87.9]],
};

export class LagoonWorld extends RealmWorld {
  /** S-089 fills the three wild regions' tables; Wickhaven is a town: no enemies, ever */
  static REGIONS = [
    { id: 'wickhaven', name: 'Wickhaven', sub: 'Stilts, moths and lamplight', music: 'duskwick', ambient: 'sea', enemies: [], max: 0, town: true },
    { id: 'towerhead', name: 'Tower Head', sub: 'The last light', music: 'duskwick', ambient: 'butterflies', enemies: [], max: 0 },
    { id: 'coralsteps', name: 'Coral Steps', sub: 'Mind the coral', music: 'duskwick', ambient: 'sea', enemies: [], max: 0 },
    { id: 'embersands', name: 'Ember Sands', sub: 'Black sand, warm toes', music: 'duskwick', ambient: 'fluff', enemies: [], max: 0 },
  ];

  constructor(R, o) {
    super(R, o);
    this.sites = {};          // named spots of the ground: { x, z } (S-084b and S-086b add theirs)
    this.tidePools = [];      // still water above the sea: { x, z, r, y, kind: 'tide' | 'hot' } (js/realms/decks-view.js draws it)
    this.air = [];            // cards that hang in the air (airRows)
    this.dark = new Uint8Array(this.size * this.size);   // 1: a cell under a roof (the Tube, the Cupboard), indexed as W.walk
  }
  stream(c) { return new RNG(this.seed * 3 + c); }
  /** is (x, z) in a dark place (W.dark)? */
  darkAt(x, z) { return darkAt(this, x, z); }

  // ------------------------------------------------------------------ the ground
  /** the shore's radius by bearing, in a table of 1440 (every quarter degree) */
  shoreTable(R) {
    const S = LAGOON.shore, n = 1440, T = new Float32Array(n + 1), k = S.cycles / TAU, ox = R.range(-400, 400), oz = R.range(-400, 400);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU;
      let r = S.r + S.wave * this.noise.fbm(Math.cos(a) * k + ox, Math.sin(a) * k + oz, 3);
      for (const L of S.lobes) r += L.r * Math.max(0, Math.cos(a - L.at * D2R)) ** L.pow;
      T[i] = r;
    }
    return T;
  }
  /** the shore radius on compass bearing `deg` */
  shoreAt(deg) { const f = (((deg % 360) + 360) % 360) * 4, i = Math.floor(f); return lerp(this.shoreT[i], this.shoreT[i + 1], f - i); }
  /** metres inland from the shore line (< 0: at sea) */
  inland(x, z) { return this.shoreAt(bearing(x, z)) - len2(x, z); }

  terrain() {
    const { n, half, H, noise } = this, L = LAGOON;
    const R1 = this.stream(1), R3 = this.stream(3), R5 = this.stream(5), R7 = this.stream(7), R9 = this.stream(9);
    this.shoreT = this.shoreTable(R1);
    this.R1 = R1; this.R9 = R9;   // the Mouth Rocks and the tide pools draw on from their streams
    const off = (R) => [R.range(-400, 400), R.range(-400, 400)];
    const [kx, kz] = off(R3), [px, pz] = off(R5), [ux, uz] = off(R7), [tx, tz] = off(R9);
    const G = L.ground, B = L.beach, K = L.knoll, P = L.head, S = L.steps, D = L.dunes, LG = L.lagoon, M = L.mouth;
    const ds = Math.sin(D.along * D2R), dc = -Math.cos(D.along * D2R);
    // generation-only fields: the distance from the lagoon's edge (> 0 on land), the distance inland, the bearing
    const dLs = (this.dL = new Float32Array(n * n)), dS = (this.dS = new Float32Array(n * n)), degs = (this.deg = new Float32Array(n * n));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i - half, z = j - half, k = j * n + i, rho = len2(x, z), deg = bearing(x, z), d = this.shoreAt(deg) - rho;
      const e = Math.sqrt(((x - LG.x) / LG.rx) ** 2 + ((z - LG.z) / LG.rz) ** 2), dp = len2(x - P.x, z - P.z);
      // (further out than 50 m only that it is far matters)
      const dL = (dLs[k] = e < 1.9 ? ellipseDist(x - LG.x, z - LG.z, LG.rx, LG.rz) : (e - 1) * LG.rz);
      dS[k] = d; degs[k] = deg;
      if (d < -B.fall && dp > P.r + 26 && (z < M.z0 || Math.abs(x - M.x) > M.w)) { H[k] = B.floor; continue; }   // the open sea
      // the sea floor, the beach, then the low bumpy ground inland
      let h = d < 0 ? Math.max(B.floor, lerp(B.edge, B.floor, -d / B.fall)) : lerp(B.edge, B.top, Math.min(1, d / B.w));
      // (even ground under the headland's landward slope: no bump of it may make that too steep)
      if (d > B.w) h = G.h + G.bump * noise.fbm(x / G.scale, z / G.scale, 2) * smoothstep(B.w, B.w + 10, d) * (dp < P.r + 30 ? smoothstep(P.r + P.land - 3, P.r + 30, dp) : 1);
      const land = h;
      // Ember Sands: long dunes whose crests run across bearing 20
      const wd = d > 5 && d < D.w + 12 ? Math.min(sector(deg, D.from, D.to, 9), smoothstep(5, 13, d) * (1 - smoothstep(D.w, D.w + 12, d))) : 0;
      if (wd > 0) {
        const s = (x * ds + z * dc) / D.wave + 0.34 * noise.fbm(x / 46 + ux, z / 46 + uz, 2), f = s - Math.floor(s);
        const crest = f < 0.64 ? ease(f / 0.64, 0.3) : ease((1 - f) / 0.36, 0.3);   // a long back and a short lee
        const top = lerp(0.55, 1, 0.5 + 0.5 * noise.noise2(x / 38 + uz, z / 38 + ux));
        h = lerp(h, smin(lerp(D.h[0], D.h[1], crest * top), 1.2 + 0.4 * Math.max(0, dL - 5), 1), wd);
      }
      // Candle Knoll
      const dk = len2(x - K.x, z - K.z);
      if (dk < K.r) { const u = 1 - (dk / K.r) ** 2; h += K.h * u * u + K.bump * noise.fbm(x / K.scale + kx, z / K.scale + kz, 3) * smoothstep(0, 0.5, u); }
      // the Coral Steps: terraces by the distance from the shore, falling back to the low ground toward the lagoon and the middle
      const ws = d > 0 ? sector(deg, S.from, S.to, 11) : 0;
      if (ws > 0) h = lerp(h, this.stepsAt(x, z, d, rho, deg, dL, h, tx, tz), ws);
      // the headland: a plateau, a slope inland of it and cliffs into the sea
      if (dp < P.r + 26) {
        const b = bearing(x - P.x, z - P.z), sea = sector(b, P.sea[0], P.sea[1], 13), t = dp - P.r;
        const top = P.h + 0.22 * noise.fbm(x / 13 + px, z / 13 + pz, 2) * smoothstep(3, 14, -t);
        const back = t <= 0 ? top : lerp(P.h, h, ease(t / P.land, 0.05));
        const face = t <= 0 ? top : Math.max(B.floor, P.h - P.cliff * t);
        // no beach at the seaward cliffs' feet: the water comes up to the rock
        const foot = smoothstep(0.55, 1, sea) * smoothstep(5, 9, t), low = lerp(h, Math.min(h, -1.6), foot);
        h = lerp(t <= 0 ? top : Math.max(back, h), Math.max(face, low), sea);
      }
      // the lagoon: the pool, the flats and the wading rim, and the bank up from it
      if (dL < 9) {
        const F = LG.floor;
        const bed = lerp(lerp(F[0], F[1], smoothstep(0.355, 0.445, e)), F[2], smoothstep(0.755, 0.845, e));
        h = dL <= 0 ? bed : lerp(F[2] + 0.3 * dL, Math.max(h, land * 0.6), smoothstep(1.5, 9, dL));
      }
      // the mouth: a channel out to sea
      if (z > M.z0 - 6 && Math.abs(x - M.x) < M.w) {
        const dm = distToSeg(x, z, M.x, M.z0 + M.w / 2, M.x, M.z1 + 30) - M.w / 2;
        if (dm < 5) h = Math.min(h, lerp(M.h, h, smoothstep(-1.5, 4, dm)));
      }
      const Q = L.berth;
      if (z > Q.z0 && z < Q.z1 + 2) h = Math.min(h, lerp(Q.h, h, smoothstep(0, 1.6, Math.max(Math.abs(x - Q.x) - Q.hw, z - Q.z1))));
      H[k] = h;
    }
    this.saddle();
    for (const s of L.stacks) this.stack(s, true);
    for (const c of L.chimneys) this.stack(c, false);
    this.hotPools();
    this.tube();
    this.mouthBanks();
    for (const [x, z] of TOWN.heads) this.flattenDisc(x, z, 3, 4, DECK_H - 0.02);
    this.computeSlope();
    this.makePaths();
    this.basins();
    this.computeSlope(...this.box(...HOT));
    for (const f of L.flats) this.flattenDisc(f.x, f.z, f.r, 3, f.h);
    this.cupboard();
    this.vaultCut();
  }

  /** the Coral Steps' height at a point: the reef shelf, four terraces with cliff risers and, on three bearings, ramps cut through them */
  stepsAt(x, z, d, rho, deg, dL, low, tx, tz) {
    const S = LAGOON.steps, { noise } = this, q = d + 1.1 * noise.noise2(x / 17 + tx, z / 17 + tz);
    const shelf = lerp(-0.4, S.shelf[0] + 0.28 + 0.26 * noise.noise2(x / 11 + tz, z / 11 + tx), smoothstep(0, 3.5, d));
    let step = lerp(clamp(shelf, d > 3.5 ? S.shelf[0] : -0.4, S.shelf[1]), S.shelf[0], smoothstep(10.5, 13, q)), ramp = step;
    for (let i = 0; i < S.d.length; i++) {
      const from = i ? S.h[i - 1] : S.shelf[0];
      if (q > S.d[i]) { step = lerp(from, S.h[i], clamp((q - S.d[i]) / S.riser, 0, 1)); ramp = lerp(from, S.h[i], ease((q - S.d[i]) / S.run)); }
    }
    let side = Infinity;
    for (const a of S.ramps) { const t = turn(a, deg); if (Math.abs(t) < 20) side = Math.min(side, Math.abs(rho * Math.sin(t * D2R))); }
    const h = side < 6 ? lerp(ramp, step, smoothstep(S.w / 2 + 0.6, S.w / 2 + 1.9, side)) : step;
    // toward the lagoon and the middle of the isle the terraces run out in one long slope
    const back = smin(1.2 + 0.42 * (dL - 8), 1.2 + 0.42 * (rho - 84), 3);
    return smax(smin(h, back, 1.5), Math.min(low, h), 0.8);
  }

  /** the saddle: a flat crest 10 m wide along its line, its sides walkable */
  saddle() {
    const S = LAGOON.saddle, { H } = this;
    for (let q = 0; q < S.crest.length - 1; q++) {
      const [ax, az, ah] = S.crest[q], [bx, bz, bh] = S.crest[q + 1], L2 = (bx - ax) ** 2 + (bz - az) ** 2, m = S.w / 2 + 22;
      this.cells(Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m, (x, z, k) => {
        const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L2, 0, 1), dist = len2(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
        const h = lerp(ah, bh, t) - S.side * Math.max(0, dist - S.w / 2);
        if (h > H[k] - 1.2) H[k] = smax(H[k], h, 1.2);
      });
    }
  }

  /** a basalt stack: a flat top, sheer sides; `moat`: the ground round it is cut down to the sea first */
  stack(s, moat) {
    const { H } = this, m = s.r + 6;
    this.cells(s.x - m, s.z - m, s.x + m, s.z + m, (x, z, k) => {
      const d = len2(x - s.x, z - s.z);
      if (moat && d < s.r + 5) H[k] = Math.min(H[k], lerp(-2.5, H[k], smoothstep(s.r + 2, s.r + 5, d)));
      H[k] = Math.max(H[k], s.h - Math.max(0, d - (s.r - 0.9)) * (s.h + 3) / 2.8);
    });
  }

  /** the hot pools: a low mound, then each basin on its own step of it, its floor 0.3 m under the rim */
  hotPools() {
    const { H } = this, P = LAGOON.pools;
    this.cells(...HOT, (x, z, k) => {
      let near = Infinity, lv = 0, sum = 0;
      for (const [px, pz, r, y] of P) { const d = Math.max(0, len2(x - px, z - pz) - r - 1.1), w = 1 / (0.05 + d * d); near = Math.min(near, d); lv += y * w; sum += w; }
      const t = smoothstep(0.3, 7.5, near);
      if (t < 1) H[k] = lerp(lv / sum, H[k], t);
    });
    this.basins();
    for (const [x, z, r, y] of P) this.tidePools.push({ x, z, r: r - 0.15, y: y - 0.1, kind: 'hot' });
  }
  /** each pool's level rim and the floor 0.3 m under it. Pressed in again once the paths are laid: the bank of one that passes by may not rise in the water */
  basins() {
    const { H } = this;
    this.cells(...HOT, (x, z, k) => {
      let q = null, out = 1.5;   // the pool he is in or nearest to, metres outside its rim
      for (const p of LAGOON.pools) { const d = len2(x - p[0], z - p[1]) - p[2]; if (d < out) { out = d; q = p; } }
      if (q) H[k] = lerp(lerp(q[3] - 0.3, q[3], smoothstep(-0.9, 0.3, out)), H[k], smoothstep(0.4, 1.5, out));
    });
  }

  /** the Sizzle Sands Tube: a basalt ridge with a lane cut through it at ground height to a round room, open at one end (its roof is
   *  S-084b's) */
  tube() {
    const T = LAGOON.tube, { H } = this, L = len2(T.bx - T.x, T.bz - T.z), ux = (T.bx - T.x) / L, uz = (T.bz - T.z) / L, m = T.w / 2 + T.room + 4, floor = 1.2;
    this.cells(Math.min(T.x, T.bx) - m, Math.min(T.z, T.bz) - m, Math.max(T.x, T.bx) + m, Math.max(T.z, T.bz) + m, (x, z, k) => {
      const s = (x - T.x) * ux + (z - T.z) * uz, lat = Math.abs((x - T.x) * uz - (z - T.z) * ux), room = len2(x - T.bx, z - T.bz);
      // metres outside the ridge's flat top (its outer face), and into the lane or the room
      const out = Math.min(Math.max(lat - T.w / 2 + 1.6, s < 0 ? -s : 0, s > L ? s - L : 0), room - T.room - 2.3);
      const inside = Math.min(s < L ? Math.max(lat - T.lane / 2, -s - 5) : Infinity, room - T.room);
      const wall = floor + T.h - 2.3 * Math.max(0, out);
      if (wall > H[k] - 0.4 || inside < 2) {
        let h = Math.max(H[k], wall);
        if (inside < 1.8) h = Math.min(h, lerp(floor, Math.max(h, floor), clamp(inside / 1.4, 0, 1)));
        H[k] = h;
      }
      if (s > 0.5 && inside < 0.9) this.markDark(x, z);
    });
    // the way in: the ground before the mouth runs level into the lane
    this.flattenDisc(T.x - ux * 3.5, T.z - uz * 3.5, 2.4, 3, floor);
    this.sites.tube = { x: T.x, z: T.z };
    this.sites.tubeRoom = { x: T.bx, z: T.bz };
  }
  /** the 1 m cells round grid point (x, z) are dark */
  markDark(x, z) {
    for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const i = x + this.half + a, j = z + this.half + b; if (i >= 0 && j >= 0 && i < this.size && j < this.size) this.dark[j * this.size + i] = 1; }
  }

  /** a low bank under each row of the Mouth Rocks, so they stand on something out to sea */
  mouthBanks() {
    const R = LAGOON.rocks, { H } = this;
    for (const rx of R.x) this.cells(rx - 5, R.z[0] - 4, rx + 5, R.z[1] + 5, (x, z, k) => {
      const d = distToSeg(x, z, rx, R.z[0], rx, R.z[1]);
      H[k] = Math.max(H[k], lerp(-0.7, H[k], smoothstep(1.2, 4, d)));
    });
  }

  /** the Coral Cupboard: a notch in the lowest riser, its floor at the reef's height, dark inside */
  cupboard() {
    const C = LAGOON.cupboard, S = LAGOON.steps, r = this.shoreAt(C.at), foot = r - S.d[0], a = polar(0, 0, C.at, foot), { H } = this;
    const ox = Math.sin(C.at * D2R), oz = -Math.cos(C.at * D2R), y = S.shelf[0] + 0.05;
    this.cells(a.x - 9, a.z - 9, a.x + 9, a.z + 9, (x, z, k) => {
      const t = (x - a.x) * -ox + (z - a.z) * -oz, lat = Math.abs((x - a.x) * oz - (z - a.z) * ox);   // t: metres into the rock
      const into = Math.max(lat - C.w / 2, t - C.deep, -t - 3);
      if (t > -3 && into < 1.4) H[k] = lerp(y, Math.max(H[k], t > 0.6 ? S.h[0] : y), clamp(into / 1.3, 0, 1));
      if (t > 0.4 && into < 0.6) this.markDark(x, z);
    });
    this.computeSlope(...this.box(a.x - 11, a.z - 11, a.x + 11, a.z + 11));
    this.sites.coralCupboard = { x: +(a.x - ox * 0.6).toFixed(3), z: +(a.z - oz * 0.6).toFixed(3) };
  }

  /** the cut in the north cliff the Vault Stair hangs in, open to the sea, and the ledge at its foot */
  vaultCut() {
    const V = LAGOON.vault, [x0, z0, top] = V.top, [bx, bz, y] = V.foot, [sx, sz] = LAGOON.spawns.vault, { H } = this;
    this.cells(x0 - 16, bz - 26, bx + 14, z0 + 6, (x, z, k) => {
      const s = z0 - 1.2 - z, l = x0 - x;   // s: north from the cut's edge, l: west along the flights
      // under the flights the rock falls faster than they do; at their foot it is the ledge, and past that the sea
      const under = s < 1.5 ? lerp(top, 10.6, s / 1.5) : s < 14.4 ? Math.max(y, 10.6 - 1.55 * (s - 1.5)) : Math.max(-3, y - 0.9 * (s - 14.4));
      const side = Math.max(-2.4 - l, l - 7.95);
      if (s > 0 && side < 1.6) H[k] = Math.min(H[k], lerp(under, Math.max(H[k], under), clamp(side / 1.6, 0, 1)));
      const d = Math.min(len2(x - bx, z - bz) - V.ledge, len2(x - sx, z - sz) - 1.6, s > 8.2 && s < 14.4 ? side : Infinity);
      if (d < 3) H[k] = lerp(y, H[k], d <= 0.3 ? 0 : clamp((d - 0.3) / (H[k] > y ? 1.6 : 2.7), 0, 1));
    });
    this.computeSlope(...this.box(x0 - 18, bz - 28, bx + 16, z0 + 8));
  }

  /** a box in metres as the grid's corners (computeSlope's) */
  box(x0, z0, x1, z1) { const h = this.half; return [Math.floor(x0 + h), Math.floor(z0 + h), Math.ceil(x1 + h), Math.ceil(z1 + h)]; }
  /** fn(x, z, k) for each grid point of a box */
  cells(x0, z0, x1, z1, fn) {
    const { half, size, n } = this, i0 = Math.max(0, Math.floor(x0 + half)), i1 = Math.min(size, Math.ceil(x1 + half)), j0 = Math.max(0, Math.floor(z0 + half)), j1 = Math.min(size, Math.ceil(z1 + half));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(i - half, j - half, j * n + i);
  }

  // ------------------------------------------------------------------ paths
  /** the paths as sampled lines (W.paths[id] = [{ x, z, h, … }]), pathD (the distance to the nearest one) and pathK (its strength), and
   *  the ground eased to a walkable grade under each. P3 ends down the 120° ramps on the Reef Shelf */
  makePaths() {
    const { n, H, pathD } = this, L = LAGOON;
    this.pathK = new Float32Array(n * n);
    const defs = Object.fromEntries(Object.entries(L.paths).map(([id, P]) => [id, P.pts.map(([x, z]) => ({ x, z }))]));
    const r = this.shoreAt(120), ray = (d) => polar(0, 0, 120, r - d);
    defs.P3.push(ray(60), ray(50), ray(30), ray(12), { x: 160, z: 90 });
    this.paths = {};
    for (const id in defs) {
      const pts = sampleSpline(defs[id], 1), w = L.paths[id].w / 2, k = L.paths[id].k;
      for (const p of pts) p.h = this.hAt(p.x, p.z);
      for (let pass = 0; pass < 3; pass++) {
        const src = pts.map((p) => p.h);
        for (let i = 0; i < pts.length; i++) { let s = 0, c = 0; for (let o = -4; o <= 4; o++) { s += src[clamp(i + o, 0, pts.length - 1)]; c++; } pts[i].h = s / c; }
      }
      for (const p of pts) p.h = Math.max(0.45, p.h);
      for (let it = 0; it < 3; it++) {
        for (let i = 1; i < pts.length; i++) pts[i].h = clamp(pts[i].h, pts[i - 1].h - 0.5, pts[i - 1].h + 0.5);
        for (let i = pts.length - 2; i >= 0; i--) pts[i].h = clamp(pts[i].h, pts[i + 1].h - 0.5, pts[i + 1].h + 0.5);
      }
      // a path that starts at a boardwalk's landing starts level with its planks
      if (TOWN.heads.some(([x, z]) => len2(x - pts[0].x, z - pts[0].z) < 3.5)) for (let i = 0; i < 16 && i < pts.length; i++) pts[i].h = lerp(DECK_H - 0.02, pts[i].h, smoothstep(4, 15, i));
      this.paths[id] = pts;
      const near = new Map();   // this path's own nearest sample per cell
      for (const p of pts) this.cells(p.x - 6, p.z - 6, p.x + 6, p.z + 6, (x, z, c) => { const d = len2(x - p.x, z - p.z), q = near.get(c); if (d <= 6 && (!q || d < q[0])) near.set(c, [d, p.h]); });
      for (const [c, [d, h]] of near) {
        H[c] = lerp(H[c], h, 1 - smoothstep(w + 0.4, w + 3.8, d));
        const e = d - w + 1.2;   // pathD reads as if every path were 2.4 m wide (the shader's ruts, the grass)
        if (e < pathD[c]) { pathD[c] = Math.max(0, e); this.pathK[c] = k; }
      }
    }
    this.computeSlope();
  }

  // ------------------------------------------------------------------ regions
  /** Wickhaven: the lagoon, the mouth's shores and the land within its band; elsewhere by bearing, but the middle of the isle, where the
   *  sectors are only metres wide, is Tower Head's: P1 over the knoll leads from one into the other. regW keeps the four weights (blended
   *  over 12 m) for the splat */
  fillRegions() {
    const { n, half, reg, deg, dL } = this, T = LAGOON.town, M = LAGOON.mouth, W = (this.regW = new Float32Array(n * n * 4)), b = T.blend / 2;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i - half, z = j - half, k = j * n + i, a = deg[k], rho = len2(x, z);
      const shores = z > 100 && Math.abs(x - M.x) < 60 ? distToSeg(x, z, M.x, M.z0, M.x, M.z1) - M.w / 2 : Infinity;
      const town = 1 - smoothstep(-b, b, Math.min(dL[k], shores) - T.band);
      const far = smoothstep(-b, b, rho - T.middle), sC = far * inSector(a, rho, 70, 105, b), sE = far * inSector(a, rho, 175, 140, b), sH = Math.max(1 - far, inSector(a, rho, 315, 115, b));
      const f = (1 - town) / (sH + sC + sE || 1), o = k * 4;
      W[o] = town; W[o + 1] = sH * f; W[o + 2] = sC * f; W[o + 3] = sE * f;
      let best = 0;
      for (let q = 1; q < 4; q++) if (W[o + q] > W[o + best]) best = q;
      reg[k] = best;
    }
  }

  // ------------------------------------------------------------------ what stands on it
  places() {
    const L = LAGOON;
    for (const [id, [x, z, deg, name]] of Object.entries(L.spawns)) this.spawns[id] = { x, z, facing: facingOf(deg), name };
    this.spawn = this.spawns.jetty;
    this.townDecks();
    this.vaultStair();
    this.towerStair();
    layRails(this);
    this.landmarkProps();
    this.strings();
    // the Mouth Rocks: two rows of boulders
    const B = L.rocks;
    for (const x of B.x) for (let z = B.z[0]; z <= B.z[1]; z += B.every) {
      const s = this.R1.range(B.r[0], B.r[1]) / 1.29, rot = this.R1.range(0, TAU);
      this.addProp('boulder', x + this.R1.range(-0.4, 0.4), z, { s, rot });
    }
    this.placeTidePools();
    this.R1 = this.R9 = null;
    this.dress();
    standStilts(this);
  }

  /** S-084a: what grows and lies here, on a stream of its own. First what has a place of its own (the pools' stones, the coconuts, the grove,
   *  the Lamp Hooks, the town's pots and pilings), then SCATTER's table on what ground is left */
  dress() {
    const L = LAGOON, T = TOWN, R = new RNG(this.seed * 5 + 1), lines = sightlines(), put = (type, x, z, o = {}) => this.addProp(type, x, z, { collider: KIT[type], ...o });
    for (const [x, z, r] of L.keep) this.reserveCircle(x, z, r);
    for (const id in this.spawns) this.reserveCircle(this.spawns[id].x, this.spawns[id].z, 2.5);
    for (const [x, z] of Object.values(L.entries)) this.reserveCircle(x, z, 2.5);
    this.reserveCircle(this.sites.coralCupboard.x, this.sites.coralCupboard.z, 4.5);
    // a ring of stones round each hot pool, its way in toward the nearest path
    for (const [x, z, r, y] of L.pools) {
      let to = null, bd = Infinity;
      for (const id of ['P2', 'P5']) for (const p of this.paths[id]) { const d = len2(p.x - x, p.z - z); if (d < bd) { bd = d; to = p; } }
      put('duskwick_hot_pool_rim', x, z, { y, s: r / RIM.r, rot: Math.atan2(to.x - x, to.z - z) });
      this.reserveCircle(x, z, r + 1.8);
    }
    for (const [x, z] of L.stashes) put('duskwick_coconut_pile', x, z, { rot: R.range(0, TAU) });
    const G = L.grove;
    for (let k = 0; k < G.n; k++) {
      const a0 = (k / G.n) * TAU;
      for (const [dr, da] of GROVE_STEPS) {
        const a = a0 + da, x = G.x + Math.sin(a) * (G.r + dr), z = G.z + Math.cos(a) * (G.r + dr);
        if (this.pathDAt(x, z) < 2.4 || this.solidNear(x, z, 1.6)) continue;
        put('tree_palm', x, z, { s: R.range(0.95, 1.2), rot: a + R.range(-0.5, 0.5), extra: { grove: true, stretch: R.range(1, 1.25) } });   // (each leans outward: its trunk bends toward its own +x)
        break;
      }
    }
    for (const h of this.hookLine()) if (!onLine(lines, h.x, h.z, L.sight)) put('duskwick_lamp_hook_post', h.x, h.z, { rot: h.rot, s: R.range(0.95, 1.05) });
    for (const [x, z, s] of T.pots) put('pot', x, z, { s, rot: R.range(0, TAU), extra: { breakable: true } });
    for (const [, x, z, px, pz] of T.houses) {
      const l = len2(px - x, pz - z), ux = (px - x) / l, uz = (pz - z) / l, side = R.chance(0.5) ? 1 : -1;
      put('pot', x + ux * 3.4 + uz * 2.8 * side, z + uz * 3.4 - ux * 2.8 * side, { s: R.range(0.85, 1), rot: R.range(0, TAU), extra: { breakable: true } });
    }
    for (const p of this.pilings()) put('kit_jetty_post', p.x, p.z, { y: DECK_H, solid: false, rot: R.range(0, TAU) });

    // ground nothing is scattered on: the paths, 2 m round the decks, the reserved discs (to the very spot: free()), the sightlines, the ramps, the Tube, the pools
    const bare = bareMask(this), S = L.steps, tb = L.tube;
    for (const b of this.bridges) bare.strip(b.ax, b.az, b.bx, b.bz, b.w / 2 + 1.9);
    for (const p of this.tidePools) bare.disc(p.x, p.z, p.r + 1);
    const crowns = bareMask(this);   // (a palm keeps its whole crown out of a sightline)
    for (const l of lines) { bare.strip(l.x, l.z, l.tx, l.tz, L.sight + 0.75); crowns.strip(l.x, l.z, l.tx, l.tz, L.sight + 3); }   // (a cell's middle: what stands in it is within 0.71 m)
    for (const a of S.ramps) { const r = this.shoreAt(a); bare.strip(...xz(a, r), ...xz(a, r - 62), S.w / 2 + 1.2); }
    bare.strip(tb.x, tb.z, tb.bx, tb.bz, 9);
    const coast = (x, z) => Math.min(this.sampleA(this.dS, x, z), this.sampleA(this.dL, x, z));   // metres from the nearest water's edge
    const free = (q) => {
      if (q.h <= 0.1 || bare.at(q.i) || this.pathDAt(q.x, q.z) < 2.4 || this.dark[q.i] || this.reserved.some((c) => len2(q.x - c.x, q.z - c.z) < c.r)) return false;
      q.shore = coast(q.x, q.z);
      return true;
    };
    // what covers the ground there decides what grows: no plant on bare rock, tufts but no flowers on black sand, coral by the sea only
    this.splat();
    const A = this.splatA, B = this.splatB, k4 = (q) => this.splatK(q.x, q.z) * 4, sea = (q) => this.sampleA(this.dS, q.x, q.z);
    const green = (q) => { const k = k4(q); return A[k] + A[k + 1] + A[k + 2]; }, rock = (q) => B[k4(q) + 2], pale = (q) => B[k4(q)];
    const reef = (q) => (this.regionAt(q.x, q.z) === 0 ? q.shore < 14 : sea(q) < 66);   // round the lagoon, or on the terraces
    // how far the ground falls away under the edge of a stone of size q.s: it is set deeper by most of that, or its downhill side would hang in the air;
    // where it would be too far (a steep bank, the lip of a terrace) no stone lies
    const falls = (q) => { let lo = q.h; for (let k = 0; k < 12; k++) lo = Math.min(lo, this.hAt(q.x + Math.sin((k / 12) * TAU) * 0.75 * q.s, q.z + Math.cos((k / 12) * TAU) * 0.75 * q.s)); return q.h - lo; };
    const solid = (type, r, gap, o) => ({ type, r, gap, ...o }), size = (type, o) => ({ collider: KIT[type], ...o });
    const kinds = {
      palm: solid('tree_palm', 0.42, 2.2, { s: [0.9, 1.25], clump: 26, ok: (q) => q.slope < 0.5 && q.h > 0.75 && q.shore > 2.5 && !crowns.at(q.i), more: (q, r) => ({ extra: { stretch: r.range(0.85, 1.3) } }) }),
      rock: solid('rock', 0.55, 1.1, { s: [0.8, 1.8], clump: 14, ok: (q) => q.slope < 0.6 && q.h > 0.5 && (!q.s || falls(q) < 0.4 * q.s), more: (q) => ({ y: q.h - 0.85 * falls(q) }) }),
      shrub: solid('duskwick_coral_shrub', 0.46, 0.25, { s: [0.6, 1.4], clump: 11, ok: (q) => q.slope < 0.6 && q.h > 0.35 && q.shore > 1.5 && reef(q), more: (q, r) => size('duskwick_coral_shrub', { extra: { tint: r.pick(CORAL_TINTS) } }) }),
      fan: solid('duskwick_coral_small', 0.36, 0.25, { s: [0.75, 1.2], clump: 11, ok: (q) => q.slope < 0.5 && q.h > 0.35 && q.shore > 1 && reef(q), more: (q, r) => size('duskwick_coral_small', { extra: { tint: r.pick(CORAL_TINTS) } }) }),
      bush: solid('bush', 0.62, 0.6, { s: [0.8, 1.25], clump: 16, ok: (q) => q.slope < 0.6 && q.h > 1 && q.shore > 7 && rock(q) < 0.4, more: () => ({ extra: { cuttable: true } }) }),
      // a log lies along the shore, as the sea left it
      driftwood: solid('duskwick_driftwood', 1.43, 0.8, { s: [0.7, 1.3], ok: (q) => q.slope < 0.4 && q.h > 0.12 && q.h < 1.6 && q.shore > 1.2 && q.shore < 7.5,
        more: (q, r) => size('duskwick_driftwood', { rot: Math.atan2(coast(q.x + 1, q.z) - coast(q.x - 1, q.z), coast(q.x, q.z + 1) - coast(q.x, q.z - 1)) + (r.chance(0.5) ? Math.PI : 0) + r.range(-0.3, 0.3) }) }),
      grass: { type: 'grass', deco: true, s: [0.8, 1.5], clump: 9, ok: (q) => q.slope < 0.75 && q.h > 0.9 && q.shore > 8 && rock(q) < 0.3 && pale(q) < 0.4 },
      flowers: { type: 'flowers', deco: true, s: [0.8, 1.25], clump: 12, ok: (q) => q.slope < 0.75 && q.h > 0.9 && q.shore > 8 && green(q) > 0.55 },
      shell: { type: 'shell', deco: true, s: [0.8, 1.3], ok: (q) => q.slope < 0.45 && q.h < 1.7 && q.shore > 0.5 && q.shore < 9 && green(q) < 0.4 },
    };
    this.freeGround = scatterTable(this, R, { kinds, table: SCATTER, free });
    // every instanced type drawn here, the lanterns with them (≤ 24 a land; what there is but one of, ONCE and ONE_OF, is no instanced type; the finds' four are added in postPasses)
    this.scatterTypes = [...new Set([...this.props, ...this.deco].map((p) => p.type).filter((t) => !ONCE.includes(t)).concat('duskwick_moth_lantern'))].sort();
  }
  // ------------------------------------------------------------------ the landmarks (S-084b)
  /** the Tower's outer stair, its walkway and the window ledge, as high decks: they lie over each other and over the ground before the door */
  towerStair() {
    const T = LAGOON.landmarks.towerhead, y = LAGOON.head.h;
    for (const d of towerDecks()) addDeck(this, T[0] + d.ax, T[1] + d.az, T[0] + d.bx, T[1] + d.bz, d.w, y + d.y0, y + d.y1, { id: d.id, group: 'tower', high: true, legs: false, rope: TOWER.stair.rope, steps: d.steps, open: d.open });
    const F4 = this.bridges.find((b) => b.id === 'towerF4'), [lx, lz] = around(TOWER.ledge.r);
    this.sites.towerF4 = { x: F4.bx, z: F4.bz, y: F4.h1 };                                    // (the glimpse of S-090 starts here)
    this.sites.towerLedge = { x: T[0] + lx, z: T[1] + lz, y: y + TOWER.ledge.y };             // the balcony under the window: open from day one
    const [gx, gz] = around(TOWER.glimpse.r), [vx, vy, vz] = TOWER.glimpse.view;
    this.sites.towerPerch = { x: T[0] + gx, z: T[1] + gz, y: y + TOWER.ledge.y };              // (where he hovers in it, and where it is seen from)
    this.sites.towerView = { x: T[0] + vx, z: T[1] + vz, y: y + vy };
  }
  /** what stands on the land and never moves: the Tower, the Wick Mast, the Chimneys, the Old Fan, the houses, the ruins, the rock roofs, the Vault door */
  landmarkProps() {
    const L = LAGOON, T = TOWN, put = (type, x, z, o = {}) => this.addProp(type, x, z, { rot: 0, collider: BIG[type], ...o });
    const solid = (kind, o) => this.colliders.push({ kind, ...o, decl: { h: o.y1 - o.y0, eyeAdd: 0.1 } });
    // the Tower: its wall a storey at a time (it tapers), the porch, the posts of its stair; the great lamp, dark
    const [tx, tz] = L.landmarks.towerhead, ty = L.head.h, yaw = facingOf(TOWER.dir), P = TOWER.porch, [px, pz] = around((P.r + 4) / 2);
    put('duskwick_tower', tx, tz, { y: ty, solid: false });
    for (const [a, b] of [[0, 6], [6, 12], [12, 18], [18, TOWER.h]]) solid('tower', { x: tx, z: tz, r: towerR(a) + (a ? 0.12 : 0.45), y0: ty + a - (a ? 0 : 0.6), y1: ty + b, level: true });
    solid('tower', { x: tx + px, z: tz + pz, shape: 'obb', hx: P.hw + 0.04, hz: (P.r - 4) / 2, rot: yaw, r: Math.hypot(P.hw + 0.04, (P.r - 4) / 2), y0: ty - 0.4, y1: ty + P.h, level: true });
    for (const [x, z, top] of TOWER_POSTS) solid('tower', { x: tx + x, z: tz + z, r: 0.14, y0: ty - 0.6, y1: ty + top, level: true });
    this.beacons = [{ id: 'duskwick:beacon', kind: 'beacon', x: tx, z: tz, y: ty + TOWER.room, s: 2.4 }, { id: 'duskwick:jetty-lamp', kind: 'lamp', ...T.lamp, lit: 'night' }];
    this.towerGlass = { x: tx, y: ty, z: tz };
    // its door, locked from the inside, and the way in that S-162 builds behind it; the Long House's, which S-167 does
    const [dx, dz] = TOWER.door;
    this.addInteract('door', tx + dx, tz + dz, { ...TOWER_DOOR, r: 1.6, h: 2.2 });
    const way = (id, x, z, facing, realm, name, needs, back) => this.portals.push({ id, x, z, r: 1.2, facing, to: { realm, spawn: 'entry' }, how: 'use', verb: 'Enter', name, needs, locked: null, bundle: realm, back });
    way('duskwick:tower', tx + dx, tz + dz, yaw, 'lamplighters_tower', "The Lamplighters' Tower", 'flag:towerOpen', 'tower');
    way('duskwick:library', -34, 101, facingOf(0), 'wick_library', "Granny Wick's Library", 'flag:ch8', 'library');
    this.spawns.library = { x: -34, z: 99.5, facing: facingOf(0), name: "Granny Wick's Library" };
    // the town
    put('duskwick_wick_mast', T.mast.x, T.mast.z, { y: DECK_H });
    T.houses.forEach(([, x, z, ax, az], i) => put('duskwick_stilt_house', x, z, { y: DECK_H, rot: Math.atan2(ax - x, az - z), extra: { tint: HOUSE_TINTS[i % 3] } }));
    put('duskwick_long_house', T.longHouse.x, T.longHouse.z, { y: DECK_H, rot: facingOf(0) });
    const [bx, bz] = T.mooring.bollard;
    solid('bollard', { x: bx, z: bz, r: T.bollard.r, y0: DECK_H, y1: DECK_H + 0.5 });
    this.moorings = T.mooring.poles.map(([x, z]) => ({ x, z, y: -1.5 }));
    // the basalt columns stand round the ground's own stacks, each as wide at its foot as that is and as high
    L.chimneys.forEach((c, i) => {
      const s = (c.r + 2.1) / CHIMNEY.foot, rot = i * 2.3, stretch = c.h / (CHIMNEY.h * s);
      const p = put('duskwick_chimney', c.x, c.z, { y: 0, s, rot, collider: chimneySolid(c.x, c.z, s, rot, stretch, (x, z) => this.hAt(x, z)), extra: { stretch } });
      this.reserveCircle(c.x, c.z, p.r + 2.3);   // (no stone so close to it that he wedges between the two)
    });
    const [fx, fz] = L.landmarks.coralsteps, frot = facingOf(135);
    put('duskwick_old_fan', fx, fz, { rot: frot });
    this.fan = { x: fx, y: this.ground(fx, fz), z: fz, rot: frot };
    this.ruins = L.ruins.map((r) => ({ ...r }));
    this.rockRoofs = this.roofs(solid);
    const V = L.vaultDoor;
    this.vaultDoor = { x: V.x, y: L.vault.foot[2], z: V.z, rot: facingOf(V.deg) };
    solid('tower', { x: V.x, z: V.z, shape: 'obb', hx: 2.1, hz: 0.34, rot: facingOf(V.deg), r: 2.13, y0: 0.8, y1: 4.8 });
    this.sites.vaultDoor = { x: V.x, z: V.z - 1.1 };
    // what the compass shows and the fog never swallows: one for each region (`drawn`: the painted map shows it, so its badge stays off that; the mast is not on it, Wick Square is bare planks there)
    const mark = (id, name, height, y, r, o = {}) => { const [x, z] = L.landmarks[id]; return { id: 'duskwick:' + id, name, region: id, x, z, y, height, r, drawn: id !== 'wickhaven', ...o }; };
    this.landmarks = [mark('towerhead', "The Lamplighters' Tower", TOWER.h, ty, 9, { fogCap: 0.24 }), mark('wickhaven', 'The Wick Mast', MAST.h, DECK_H, 15), mark('embersands', 'The Three Chimneys', 19, 0, 25), mark('coralsteps', 'The Old Fan', 15, 12, 9)];
  }
  /** the lids of rock over the Sizzle Sands Tube and the Coral Cupboard (js/realms/landmarks-view.js lays them). Seen only, but at their own height they are solid: to
   *  whoever walks on the terrace over the Cupboard, and to the camera of whoever is inside */
  roofs(solid) {
    const T = LAGOON.tube, L = len2(T.bx - T.x, T.bz - T.z), ux = (T.bx - T.x) / L, uz = (T.bz - T.z) / L, ry = Math.atan2(ux, uz), top = 1.2 + T.h;
    solid('roof', { x: T.x + ux * (L / 2), z: T.z + uz * (L / 2), shape: 'obb', hx: T.lane / 2 + 2, hz: L / 2, rot: ry, r: Math.hypot(T.lane / 2 + 2, L / 2), y0: top - 0.9, y1: top + 1.4, level: true });
    solid('roof', { x: T.bx, z: T.bz, r: T.room + 1.6, y0: top - 0.9, y1: top + 1.4, level: true });
    const C = LAGOON.cupboard, at = this.sites.coralCupboard, ox = Math.sin(C.at * D2R), oz = -Math.cos(C.at * D2R), on = (t) => [at.x - ox * (t - 0.6), at.z - oz * (t - 0.6)], [ax, az] = on(-0.1), [bx, bz] = on(C.deep - 0.2), [mx, mz] = on(2.1);
    solid('roof', { x: mx, z: mz, shape: 'obb', hx: 3.4, hz: 3.0, rot: Math.atan2(ox, oz), r: 4.6, y0: 2.75, y1: 4.7, level: true });
    // it laps on to the terrace: rounded inland, and out over the bank on the mouth's right side, where the ground falls away under it
    const [ix, iz] = on(3.55), [sx, sz] = on(1.9), side = 0.5;
    solid('roof', { x: ix - oz * 0.15, z: iz + ox * 0.15, r: 3.05, y0: 2.75, y1: 4.7, level: true });
    solid('roof', { x: sx - oz * side, z: sz + ox * side, shape: 'obb', hx: 3.95, hz: 0.7, rot: Math.atan2(ox, oz), r: 4.05, y0: 2.7, y1: 4.7, level: true });
    return [
      { ax: T.x + ux * 0.4, az: T.z + uz * 0.4, bx: T.bx, bz: T.bz, half: T.lane / 2, room: T.room, lap: 2.7, top, rise: 1.3, under: top - 0.9, seed: 11 },
      { ax, az, bx, bz, half: C.w / 2, lap: 2.5, top: 3, rise: 1.3, under: 2.72, seed: 12 },
    ];
  }
  /** the paper lanterns (js/realms/lamp-strings.js): eight cords from the mast's hoop down to the square's rail, poles along the walks with a cord from each to the
   *  next, one by every house's door, and the great one at the mast's top, which stays dark until the beacon burns */
  strings() {
    const T = TOWN, S = { cords: [], poles: [], lamps: [] }, deck = (id) => this.bridges.find((b) => b.id === id), M = T.mast, top = DECK_H + MAST.tie.y;
    const posts = deck('square').deck.rails.flatMap((r) => { const n = Math.max(1, Math.round(len2(r.bx - r.ax, r.bz - r.az) / 2)); return Array.from({ length: n + 1 }, (_, i) => [lerp(r.ax, r.bx, i / n), lerp(r.az, r.bz, i / n)]); });
    T.strings.forEach(([wx, wz], i) => {
      const [x, z] = posts.reduce((a, p) => (len2(p[0] - wx, p[1] - wz) < len2(a[0] - wx, a[1] - wz) ? p : a)), a = Math.atan2(x - M.x, z - M.z);
      const c = { a: [M.x + Math.sin(a) * MAST.tie.r, top, M.z + Math.cos(a) * MAST.tie.r], b: [x, DECK_H + 0.98, z], sag: 0.9 };
      S.cords.push(c); S.lamps.push(...lampsOn(c, 1.9, i).map((l) => ({ ...l, cord: true })));
    });
    const taken = [[T.lamp.x, T.lamp.z, 1.2], ...this.pilings().map((p) => [p.x, p.z, 0.45])];
    Object.entries(T.walks).forEach(([id, first], w) => {
      const poles = polesAlong(deck(id), T.lampEvery, first, taken);
      poles.forEach((p, i) => {
        S.poles.push(p);
        S.lamps.push(lampAt(poleTip(p), i, 20 + w, { yaw: p.yaw, order: 0.5 + 0.38 * Math.min(1, len2(p.x - M.x, p.z - M.z) / 70) }));
        if (i) S.cords.push({ a: poleTop(poles[i - 1]), b: poleTop(p), sag: 0.45 });
      });
    });
    const door = (q, spots, row) => spots.forEach(([lx, ly, lz], i) => { const c = Math.cos(q.rot), s = Math.sin(q.rot); S.lamps.push(lampAt([q.x + lx * c + lz * s, q.y + ly, q.z - lx * s + lz * c], row + i, 40, { yaw: q.rot, order: 0.75 })); });
    this.props.filter((p) => p.type === 'duskwick_stilt_house').forEach((p, i) => door(p, [HOUSE.lamp], i));
    const long = this.props.find((p) => p.type === 'duskwick_long_house');
    door(long, LONG.lamps, 9);
    S.windows = [...this.props.filter((p) => p.type === 'duskwick_stilt_house').map((p) => [p, HOUSE.windows]), [long, LONG.windows]].flatMap(([q, W]) => W.map(([lx, ly, lz, s = 1]) => { const c = Math.cos(q.rot), n = Math.sin(q.rot); return { x: q.x + lx * c + lz * n, y: q.y + ly + 0.2, z: q.z - lx * n + lz * c, s }; }));
    S.lamps.push(lampAt([M.x + MAST.lamp[0], DECK_H + MAST.lamp[1], M.z + MAST.lamp[2]], 0, 50, { s: 3, dim: false, order: 0 }));
    this.lampStrings = S;
  }
  /** where the Lamp Hooks stand: every 2 m along the lip of the top terrace, each with its hook out over the drop → [{ x, z, rot }] */
  hookLine() {
    const { from, to, every } = LAGOON.hooks, foot = LAGOON.steps.d[3], top = LAGOON.steps.h[3], out = [];
    for (let deg = from; deg <= to; deg += 0.02) {
      const r = this.shoreAt(deg);
      let d = foot - 2;
      while (d < foot + 6 && (this.hAt(...xz(deg, r - d)) < top - 0.15 || this.slopeAt(...xz(deg, r - d)) > 0.35)) d += 0.1;
      const [x, z] = xz(deg, r - d - 0.45), last = out[out.length - 1];
      if (d < foot + 6 && this.pathDAt(x, z) > 2.2 && (!last || len2(x - last.x, z - last.z) >= every)) out.push({ x, z, rot: facingOf(deg) });
    }
    return out;
  }
  /** where the pilings of the jetty and the bazaar pier stand: on the rail line, every other of its posts */
  pilings() {
    const out = [];
    for (const b of this.bridges) if (b.deck && TOWN.piers.includes(b.id)) for (const r of b.deck.rails) {
      const n = Math.max(1, Math.round(len2(r.bx - r.ax, r.bz - r.az) / 2));   // (the thin posts' own spacing: decks-view.js rails)
      for (let i = 0; i <= n; i += 2) { const x = lerp(r.ax, r.bx, i / n), z = lerp(r.az, r.bz, i / n); if (!out.some((q) => len2(q.x - x, q.z - z) < 1.2)) out.push({ x, z }); }
    }
    return out;
  }

  townDecks() {
    const T = TOWN, H = DECK_H;
    for (const [id, ax, az, bx, bz, w, group, o] of T.decks) addDeck(this, ax, az, bx, bz, w, H, H, { id, group, ...o });
    const half = T.house / 2;
    for (const [id, x, z, px, pz] of T.houses) {
      const group = { W: 'west', N: 'north', E: 'east' }[id[0]], l = len2(px - x, pz - z), ux = (px - x) / l, uz = (pz - z) / l;
      addDeck(this, x - ux * half, z - uz * half, x + ux * half, z + uz * half, T.house, H, H, { id, group });
      // from half a metre inside the house's deck to half a metre inside the boardwalk (3 m wide)
      addDeck(this, x + ux * (half - 0.5), z + uz * (half - 0.5), px - ux, pz - uz, T.plank, H, H, { id: id + 'plank', group });
      this.reserveCircle(x, z, half + 0.8);
    }
    this.reserveCircle(T.mast.x, T.mast.z, T.mast.r);
    this.reserveCircle(T.longHouse.x, T.longHouse.z, T.longHouse.r);
    const b = T.bollard;
    this.colliders.push({ x: b.x, z: b.z, r: b.r, kind: 'bollard', y0: H, y1: H + 0.5, decl: { h: 0.5, eyeAdd: 0.1 } });
  }

  /** the Vault Stair: a landing on the plateau behind a lattice gate, six flights running west and east and the turns between
   *  them, each on a row or a column of the walk grid (a narrow deck across the grid would read as broken). W.gates.vaultGate: its
   *  collider stays `active` until S-297 opens it at mainEnding */
  vaultStair() {
    const V = LAGOON.vault, [x0, z0, y0] = V.top, drop = (y0 - V.foot[2]) / V.flights, o = { group: 'vault', shut: true }, half = V.w / 2, xe = x0 - 0.9, xw = xe - V.run;
    addDeck(this, x0, z0 + 0.6, x0, z0 - V.first - half, 2, y0, y0, { ...o, id: 'vaultTop', open: 'a' });
    for (let k = 0; k < V.flights; k++) {
      const z = z0 - V.first - V.row * k, west = k % 2 === 0, a = y0 - drop * k, b = a - drop, last = k === V.flights - 1;
      addDeck(this, west ? xe : xw, z, west ? xw : xe, z, V.w, a, b, { ...o, id: 'vault' + (k + 1), open: last ? 'b' : '' });
      if (!last) addDeck(this, west ? xw - 0.9 : x0, z + half, west ? xw - 0.9 : x0, z - V.row - half, 1.8, b, b, { ...o, id: 'vaultTurn' + (k + 1) });
    }
    const x = x0, z = z0 - V.gate, rot = Math.PI / 2, hz = 1.0;
    const collider = { x, z, r: Math.hypot(0.12, hz), kind: 'lattice', shape: 'obb', hx: 0.12, hz, rot, y0, y1: y0 + 2.1, active: true, decl: { h: 2.1, eyeAdd: 0.1 } };
    this.colliders.push(collider);
    this.gates.vaultGate = { id: 'vaultGate', x, y: y0, z, rot, w: hz * 2, flag: 'mainEnding', collider };   // (a named record, not one of the list's gate types)
  }

  /** 22 tide pools on the Reef Shelf, clear of the ramps, the path's end and each other */
  placeTidePools() {
    const S = LAGOON.steps, R = this.R9, out = [], end = this.paths.P3[this.paths.P3.length - 1];
    for (let t = 0; t < 4000 && out.length < S.pools; t++) {
      const deg = R.range(S.from + 6, S.to - 9), d = R.range(4.6, 9.6), r = R.range(0.8, 1.9), p = polar(0, 0, deg, this.shoreAt(deg) - d);
      if (S.ramps.some((a) => Math.abs(p.x * -Math.cos(a * D2R) - p.z * Math.sin(a * D2R)) < 3.4 + r && Math.abs(turn(a, deg)) < 30)) continue;
      if (len2(p.x - end.x, p.z - end.z) < 4 + r || this.pathDAt(p.x, p.z) < 2 + r || out.some((q) => len2(q.x - p.x, q.z - p.z) < q.r + r + 3)) continue;
      const h = this.hAt(p.x, p.z);
      if (h < 0.42 || h > 1.05 || this.slopeAt(p.x, p.z) > 0.16) continue;
      out.push({ x: +p.x.toFixed(2), z: +p.z.toFixed(2), r: +r.toFixed(2), y: null, kind: 'tide' });
    }
    this.tidePools.push(...out);
  }

  /** the decks' rails stand where layRails put them */
  railShapes(b) { return b.deck ? deckRails(b) : super.railShapes(b); }

  // ------------------------------------------------------------------ reach
  /** the vault stays shut until the main ending, so its spawn is no walking target; each region's entry point is one */
  reachTargets() {
    return super.reachTargets().filter((t) => t.name !== 'spawn vault').concat(Object.entries(LAGOON.entries).map(([id, [x, z]]) => ({ name: 'entry ' + id, x, z })));
  }

  // ------------------------------------------------------------------ the ground's layers
  /** slots: 0 palm grass, 1 jungle, 2 blossom, 3 black-gold sand, 4 pale coral, 5 red earth, 6 basalt. Laid from the top down: each
   *  layer covers its share of what is still bare, and what grows takes the rest */
  splat() {
    if (this.laid === this.carved) return;   // (dress() laid it already; again only if a way had to be carved since)
    this.laid = this.carved;
    const { n, half, H, S, splatA, splatB, noise, pathD, pathK, regW, dL, dS, dark, size } = this, T = LAGOON.tube, M = LAGOON.mouth, w = new Float64Array(7);
    let bare = 1;
    const lay = (slot, f) => { if (f > 0) { if (f > 1) f = 1; w[slot] += bare * f; bare *= 1 - f; } };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = i - half, z = j - half, h = H[k], a = k * 4, d = dS[k], wT = regW[a], wH = regW[a + 1], wC = regW[a + 2], wE = regW[a + 3];
      w.fill(0); bare = 1;
      // how steep it is here or a metre away: a cliff's lip and foot are rock too, so it never shows as torn at the coarse grid of far chunks
      const steep = i && j && i < n - 1 && j < n - 1 ? Math.max(S[k], 0.92 * Math.max(S[k - 1], S[k + 1], S[k - n], S[k + n])) : 0;
      if (h < -3 && steep < 1) { w[3] = 1 - wC; w[4] = wC; }   // the open sea's floor
      else {
        const n1 = noise.noise2(x * 0.045 + 7, z * 0.045 - 3), n2 = noise.noise2(x * 0.19 - 5, z * 0.19 + 2);
        if (pathD[k] < 4 && h > 0.2) lay(5, (1 - smoothstep(1.0, 1.75, pathD[k] + n2 * 0.4 + n1 * 0.2)) * (pathK[k] < 1 ? pathK[k] * (0.6 + 0.8 * smoothstep(-0.3, 0.3, n2)) : 1));
        lay(6, smoothstep(0.74, 1.0, steep + n2 * 0.06));   // the cliffs
        // under water: sand, but pale in the lagoon, out through the mouth and off the reef
        const wet = smoothstep(0, -0.5, h), pool = dL[k] < 6 ? 1 - smoothstep(-2, 0.5, dL[k]) : 0;
        const out = wet > 0 && z > 138 ? (1 - smoothstep(M.w / 2 - 3, M.w / 2 + 3, Math.abs(x - M.x))) * smoothstep(138, 146, z) * (1 - smoothstep(174, 206, z)) : 0;
        lay(4, 0.88 * Math.max(pool, wet * Math.max(out, wC)));
        lay(3, wet);
        if (dL[k] < 6) lay(3, (1 - smoothstep(2.5, 5, dL[k] + n2 * 1.2)) * 0.9);
        if (wE > 0) {
          // nothing grows in the Tube; round it and the hot pools the rock is bare
          if (i < size && j < size && dark[j * size + i]) lay(6, 1);
          const hot = Math.max(1 - smoothstep(14, 21, len2(x + 118, z + 57) + n2 * 2), 1 - smoothstep(5, 9, distToSeg(x, z, T.x, T.z, T.bx, T.bz) + n2));
          if (hot > 0) for (const [px, pz, r] of LAGOON.pools) if (len2(x - px, z - pz) < r + 0.5) lay(6, 1);   // (no grass through a pool's water)
          lay(6, hot * (0.55 + 0.45 * smoothstep(-0.2, 0.3, n2)));
        }
        // sand on every beach (the reef's is coral), in the dune band and in scraps inland of it
        const beach = d < 18 ? (1 - smoothstep(10.5, 14.5, d + n2 * 1.6)) * (1 - smoothstep(0.42, 0.62, S[k])) * (1 - smoothstep(2.2, 3.6, h)) : 0;
        lay(4, beach * wC); lay(3, beach);
        if (wE > 0) lay(3, wE * Math.max(1 - smoothstep(40, 56, d + n1 * 7), 0.85 * smoothstep(0.25, 0.6, n2 + n1 * 0.5)));
        // basalt showing through on the headland; coral rubble on the lower terraces and the reef
        if (h > 12.5) lay(6, wH * smoothstep(12.5, 13.5, h) * smoothstep(0.38, 0.75, n1 + n2 * 0.35) * 0.62);
        if (wC > 0) lay(4, wC * (1 - smoothstep(26, 44, d + n1 * 9)) * smoothstep(-0.55, 0.2, n1 + n2 * 0.5) * 0.9);
        if (bare > 0.002) {
          // what grows: jungle on the knoll's flanks and in patches up north, blossom on the coral terraces and round the town
          const patch = smoothstep(-0.15, 0.45, n1 + n2 * 0.3), bloom = smoothstep(0.1, 0.5, noise.noise2(x * 0.06 + 40, z * 0.06 + 9) + n2 * 0.25);
          const shade = smoothstep(2.5, 6, h) * (1 - smoothstep(11, 15, h));
          lay(1, (wH * (0.25 + 0.75 * shade) + wT * 0.35 + wE * 0.25) * patch);
          lay(2, (wC * (h > 7 ? 0.95 : 0.55) + wT * 0.6 + wH * 0.35 * (1 - shade)) * bloom);
        }
        w[0] = bare;
      }
      splatA[a] = w[0]; splatA[a + 1] = w[1]; splatA[a + 2] = w[2]; splatA[a + 3] = w[3];
      splatB[a] = w[4]; splatB[a + 1] = w[5]; splatB[a + 2] = w[6]; splatB[a + 3] = 0;
    }
  }
  anchors() {
    super.anchors();
    for (const id in this.sites) { const s = this.sites[id]; s.y ??= this.ground(s.x, s.z); }   // (a site up on a high deck has its own)
    for (const p of this.tidePools) if (p.y == null) p.y = this.hAt(p.x, p.z);
    this.airRows();
    this.regW = this.dL = this.dS = this.deg = this.pathK = null;   // generation-only
  }
  /** what hangs in the air (js/realms/air-cards.js): steam over the hot pools and off the Chimneys' tops, the town's moths, and rings of light
   *  on the open water of the lagoon, clear of every deck */
  airRows() {
    const L = LAGOON, out = this.air;
    for (const p of this.tidePools) if (p.kind === 'hot') out.push({ kind: 'steam', x: p.x, y: p.y - 0.1, z: p.z, r: p.r, w: 1.5 + p.r * 0.3, rise: 2.2 });
    for (const c of L.chimneys) out.push({ kind: 'steam', x: c.x, y: this.hAt(c.x, c.z) - 0.4, z: c.z, r: c.r * 0.35, w: c.r * 1.1, rise: 6.5 });
    for (const [x, z, r] of TOWN.moths) out.push({ kind: 'moth', x, y: DECK_H + 1.9, z, r, w: 0.42 });
    for (const [x, z] of L.glows) out.push({ kind: 'glow', x, y: 0.08, z, r: 2.4 });
  }
  /** what there is to find (S-086a, S-086b): its table js/realms/duskwick/finds.js, on streams of their own; who lives there (S-088: js/realms/duskwick/people.js), and what its story puts there
   *  (S-091b: js/realms/duskwick/stories.js). Nothing above moves for it */
  postPasses(o) {
    addBerth(this, { boat: TOWN.boat, bollard: [TOWN.bollard.x, TOWN.bollard.z], y: DECK_H, nell: TOWN.nell });
    addBazaar(this, { boat: TOWN.mooring.boat, tie: TOWN.mooring.bollard, y: DECK_H });
    isleFinds(this, { ...duskwickFinds(LAGOON), people: duskwickPeople(TOWN, LAGOON), stories: { lamps: LAMPS, longDoor: LONG_DOOR } }, o);
    if (this.waystones && this.waystones.length) this.scatterTypes = [...this.scatterTypes, 'kit_bench'];
    if (this.portals.some((p) => p.piece)) this.scatterTypes = [...this.scatterTypes, 'kit_hollow_door'];
    this.scatterTypes = [...new Set([...this.scatterTypes, ...(this.curios || []).map((c) => c.prop).filter(Boolean), ...((this.storyMarks || []).some((m) => m.kind === 'lamp') ? ['kit_jetty_lamp'] : [])])].sort();   // (S-086b: the lamp-stands and signs; S-091b: the stilt lamps)
  }
  /** slot 4 is coral rubble here, not snow: it sounds and dusts like sand. Bare basalt is the floor of whole places (the Tube, the pools' terraces, the
   *  headland): stone. In a hot pool his feet splash, though it is too shallow to slow him (wading) */
  surfaceAt(x, z, y) {
    const s = super.surfaceAt(x, z, y);
    if (s === 'wood') return s;
    if (this.darkAt(x, z) && s !== 'dirt') return 'stone';   // (bare rock, as it is drawn: js/terrain.js)
    if (this.tidePools.some((p) => p.kind === 'hot' && len2(x - p.x, z - p.z) < p.r)) return 'water';
    return s === 'snow' ? 'sand' : s === 'grass' && this.splatB[this.splatK(x, z) * 4 + 2] > 0.5 ? 'stone' : s;
  }
  dustColor(x, z) {
    const k = this.splatK(x, z) * 4, B = this.splatB;
    return B[k] > 0.5 && !this.darkAt(x, z) ? 0xf6ddcf : B[k] > 0.5 || B[k + 2] > 0.5 ? 0xb9adc6 : super.dustColor(x, z);
  }
}

/** the landmarks of which there is one */
export const ONCE = ['duskwick_tower', 'duskwick_wick_mast', 'duskwick_old_fan', 'duskwick_long_house'];
/** the Lamplighters' pieces of which there is one: the beacon, the ring, the arch, the root-gate with its earth, the star door. Like ONCE they are no
 *  instanced types, so they are not among the 24 a land may have */
export const ONE_OF = ['kit_beacon', 'kit_ruin_ring', 'kit_ruin_arch', 'kit_rootgate', 'kit_rootgate_plug', 'gate_star_door'];
/** the houses' own shades of wood and thatch */
const HOUSE_TINTS = [[1, 1, 1], [1.05, 0.97, 0.9], [0.95, 0.98, 1.0]];
/** the tries of a palm of the Coco Grove, on its own spot first: [m out from the ring, rad round it] */
const GROVE_STEPS = [0, 0.13, -0.13, 0.22, -0.22].flatMap((da) => [0, 1.2, -1.2, 2.4].map((dr) => [dr, da])).sort((a, b) => Math.abs(a[0]) + Math.abs(a[1]) * 9 - Math.abs(b[0]) - Math.abs(b[1]) * 9);
/** the box round the hot pools and their mound */
const HOT = [-150, -86, -88, -24];
/** [x, z] at `rho` m from the middle on compass bearing `deg` */
const xz = (deg, rho) => [Math.sin(deg * D2R) * rho, -Math.cos(deg * D2R) * rho];
/** 1 inside the compass sector from → to (clockwise), 0 outside, blended over `blend` degrees just inside each border */
function sector(deg, from, to, blend) {
  const w = (to - from + 360) % 360, a = (deg - from + 360) % 360;
  return a >= w ? 0 : smoothstep(0, blend, a) * smoothstep(0, blend, w - a);
}
/** 1 inside the sector `span`° wide from bearing `from`, 0 outside, blended from b m outside its nearer border to b m inside it, for a point
 *  `rho` m from the middle */
function inSector(deg, rho, from, span, b) {
  const a = Math.abs(turn(from, deg)), c = Math.abs(turn(deg, from + span)), q = Math.min(a, c, 90), side = (deg - from + 360) % 360 < span ? 1 : -1;
  if (rho * q > b * 90) return side > 0 ? 1 : 0;   // (sin q ≥ q / 90: past the blend)
  return smoothstep(-b, b, side * rho * Math.sin(q * D2R));
}
/** the signed distance from (x, z) to the ellipse with half axes a, b round the origin (< 0 inside) */
export function ellipseDist(x, z, a, b) {
  const px = Math.abs(x), pz = Math.abs(z);
  let tx = Math.SQRT1_2, tz = Math.SQRT1_2;
  for (let i = 0; i < 4; i++) {   // the evolute's centre of curvature, four rounds
    const ex = ((a * a - b * b) * (tx * tx * tx)) / a, ez = ((b * b - a * a) * (tz * tz * tz)) / b, rx = a * tx - ex, rz = b * tz - ez, qx = px - ex, qz = pz - ez;
    const r = len2(rx, rz), q = len2(qx, qz) || 1e-9;
    tx = clamp((qx * r / q + ex) / a, 0, 1); tz = clamp((qz * r / q + ez) / b, 0, 1);
    const t = len2(tx, tz) || 1; tx /= t; tz /= t;
  }
  return len2(px - a * tx, pz - b * tz) * ((px / a) ** 2 + (pz / b) ** 2 < 1 ? -1 : 1);
}

RECIPES.lagoon = LagoonWorld;
