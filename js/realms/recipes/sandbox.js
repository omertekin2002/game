// The sandbox realm's recipe (S-018): a 96 m debug island every realm-engine test after S-018 uses. Hidden; never
// offered to players. Everything is drawn from W.rng (new RNG(seed × 7 + 3)) and W.noise (makeNoise(seed)) in a fixed
// order, so its prints are frozen in tests/fixtures/realm-prints/sandbox.json.
// S-048: a realm entry's `layout` picks another debug layout on the same recipe; no layout is the island above, as
// shipped. 'gap' (realm sandbox_gates, tests/fixtures/realm-prints/sandbox_gates.json): flat ground at h 1, platform A
// (x −12..−4, z −4..4) at h 4 and platform B (x 4..12, z −4..4) at h 2, joined by nothing; one `gap` gate record
// between them (W.gates) and a leaf-flag post on B. Its world sets W.airOver: an airborne walker passes over terrain
// below its feet (the platforms' cliff faces), which the walk gate otherwise refuses (js/phys.js standOK), so a hop off
// A lands on the ground or, floating, on B.
// S-054: the house front whose door leads into the test cottage (SANDBOX.house, .cottage): placed after every draw but the
// decoration's, which skips its footprint (the draws themselves are unchanged). Not in the 'gap' layout.
// S-080: two Lamplighter benches (W.waystones, js/travel.js), 1.8 m in from the step's (∓20, 0), where two rocks of the ring
// stand; S-082a: a beacon (W.beacons, js/kit-mod.js), dark, in sight of all four views (G.debug.kit.beacon(on) lights it). A record is
// no prop, collider or interactable: the frozen print is unchanged. Not in the 'gap' layout.
import { RealmWorld, RECIPES } from '../world-realm.js';
import { lerp, smoothstep, TAU } from '../../util.js';

export const SANDBOX = {
  land: 1.2, bumps: 0.15, bumpScale: 12, shore: 30, shelf: 44, floor: -2.0,
  rocks: { n: 12, r: 20, jitter: 0.07, s: [0.9, 1.2] },
  sign: { x: 0, z: 6, lines: ['Sandbox: a debug realm.', 'Nothing to see here. Probably.'] },
  // the way home (S-026; it replaces S-021's debug interactable): a walk-in portal 2 m in front of the sign. A portal
  // record adds no prop, collider or interactable, so the frozen print is unchanged
  portal: { id: 'sandbox:home', x: 0, z: 8, r: 1.2, facing: 0, to: { realm: 'home', spawn: 'tree' }, how: 'walk', verb: 'Enter', name: 'Home', back: 'centre' },
  // S-054: a small house front (a prop, 4 × 3 m, w × d its box) with its door on the box's −x face at (10, 0): the way into
  // the test cottage. `door: true`: the portal is a door (js/portals.js); its back spawn 1.5 m out
  house: { x: 10.8, z: 0, rot: -Math.PI / 2, w: 4, d: 1.6, h: 3 },
  cottage: { id: 'sandbox:cottage', x: 10, z: 0, r: 1.2, facing: -Math.PI / 2, to: { realm: 'sandbox_cottage', spawn: 'entry' }, how: 'use', verb: 'Enter', name: 'A Test Cottage', back: 'cottage', door: true, debug: true },
  benches: [
    { id: 'b1', name: 'West Bench', region: 'sandbox', x: -18.2, z: 0, facing: Math.PI / 2 },
    { id: 'b2', name: 'East Bench', region: 'sandbox', x: 18.2, z: 0, facing: -Math.PI / 2 },
  ],
  beacons: [{ id: 'sandbox', kind: 'beacon', x: -9, z: -12 }],
  grass: { n: 300, r: 28, s: [0.8, 1.5] },      // scales: the home scatter's grass and flower ranges
  flowers: { n: 40, r: 24, s: [0.7, 1.15] },
};

/** the 'gap' layout (S-048): ground, the two platforms (inclusive grid extents), the gate record and the flag post */
export const GAP = {
  ground: 1, shore: 24, shelf: 30, floor: -2.0,
  A: { x: [-12, -4], z: [-4, 4], h: 4 },
  B: { x: [4, 12], z: [-4, 4], h: 2 },
  gate: { id: 'gap-ab', type: 'gap', x: 0, z: 0, rot: Math.PI / 2 },
  flag: { x: 10, z: 2.5, rot: -Math.PI / 2 },
  spawns: {
    ground: { x: 0, z: 10, facing: Math.PI, name: 'the ground' },
    a: { x: -8, z: 0, facing: Math.PI / 2, name: 'platform A' },
    b: { x: 8, z: 0, facing: -Math.PI / 2, name: 'platform B' },
  },
};
const inRect = (P, x, z) => x >= P.x[0] && x <= P.x[1] && z >= P.z[0] && z <= P.z[1];

export class SandboxWorld extends RealmWorld {
  /** the sandbox's region table (S-027): one region, everywhere (fillRegions' default) */
  static REGIONS = [{ id: 'sandbox', name: 'Sandbox', sub: 'Debug only', music: 'sandbox', ambient: 'fluff', enemies: [], max: 0 }];

  /** an island disc: 1.2 m ± 0.15 m of noise inside r 30, a smooth shelf down to −2 m between r 30 and 44 */
  terrain() {
    if (this.R.layout === 'gap') return this.gapTerrain();
    const { n, half, H, noise } = this, C = SANDBOX;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i - half, z = j - half, r = Math.hypot(x, z);
      const land = C.land + C.bumps * noise.noise2(x / C.bumpScale, z / C.bumpScale);
      H[j * n + i] = lerp(land, C.floor, smoothstep(C.shore, C.shelf, r));
    }
  }

  /** 'gap': flat h 1 inside r 24 down to −2 m by r 30, the platforms at their heights (no noise) */
  gapTerrain() {
    const { n, half, H } = this, C = GAP;
    this.airOver = true;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i - half, z = j - half, r = Math.hypot(x, z);
      H[j * n + i] = inRect(C.A, x, z) ? C.A.h : inRect(C.B, x, z) ? C.B.h : lerp(C.ground, C.floor, smoothstep(C.shore, C.shelf, r));
    }
  }
  /** 'gap': the spawns (the ground first: reachability floods from it, so the platforms are unreached, joined by
   *  nothing), the gap gate record and the leaf-flag post on B */
  gapPlaces() {
    const C = GAP;
    this.spawns = Object.fromEntries(Object.entries(C.spawns).map(([k, s]) => [k, { ...s }]));
    this.spawn = this.spawns.ground;
    this.gates.push({ ...C.gate });
    this.addProp('leaf_flag', C.flag.x, C.flag.z, { rot: C.flag.rot });
  }

  /** 'gap': only the ground spawn is a walking target, so nothing is carved up to A (B's 1 m rim is a walkable slope) */
  reachTargets() {
    if (this.R.layout !== 'gap') return super.reachTargets();
    const s = this.spawns.ground;
    return [{ name: 'spawn ground', x: s.x, z: s.z }];
  }

  places() {
    if (this.R.layout === 'gap') return this.gapPlaces();
    const R = this.rng, C = SANDBOX;
    this.spawns = {
      centre: { x: 0, z: 0, facing: Math.PI, name: 'centre stone' },
      north: { x: 0, z: -24, facing: 0, name: 'north stone' },
      east: { x: 24, z: 0, facing: -Math.PI / 2, name: 'east stone' },
    };
    this.spawn = this.spawns.centre;
    this.portals.push({ ...C.portal, to: { ...C.portal.to }, needs: null, locked: null, bundle: 'home' });
    this.spawns.cottage = { x: C.cottage.x - 1.5, z: C.cottage.z, facing: C.cottage.facing, name: 'cottage door' };
    this.portals.push({ ...C.cottage, to: { ...C.cottage.to }, needs: null, locked: null, bundle: C.cottage.to.realm });
    this.waystones = C.benches.map((b) => ({ ...b }));
    this.beacons = C.beacons.map((b) => ({ ...b }));
    // a ring of rocks, one every 30°
    for (let k = 0; k < C.rocks.n; k++) {
      const a = (k / C.rocks.n) * TAU + R.range(-C.rocks.jitter, C.rocks.jitter), s = R.range(C.rocks.s[0], C.rocks.s[1]);
      this.addProp('rock', Math.sin(a) * C.rocks.r, Math.cos(a) * C.rocks.r, { s });
    }
    // the sign faces south (+Z)
    this.addSign(C.sign.x, C.sign.z, C.sign.lines, C.sign.x, C.sign.z + 1);
    // the house front (its rot is given: no draw), clear of the decoration below
    const h = C.house, inside = (x, z) => Math.abs(x - h.x) < h.d / 2 + 0.3 && Math.abs(z - h.z) < h.w / 2 + 0.3;
    this.addProp('house_front', h.x, h.z, { rot: h.rot, collider: { shape: 'obb', hx: h.w / 2, hz: h.d / 2, h: h.h } });
    // decoration, uniform over a disc
    for (const type of ['grass', 'flowers']) {
      const D = C[type];
      for (let k = 0; k < D.n; k++) {
        const a = R.range(0, TAU), d = D.r * Math.sqrt(R.next());
        const x = Math.sin(a) * d, z = Math.cos(a) * d, s = R.range(D.s[0], D.s[1]), rot = R.range(0, TAU);
        if (!inside(x, z)) this.addDeco(type, x, z, { rot, s });
      }
    }
  }
}

RECIPES.sandbox = SandboxWorld;
