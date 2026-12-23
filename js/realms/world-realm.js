// RealmWorld: a World built by a realm recipe instead of the home island's generator (S-018,
// docs/roadmap/bible/systems.md#realms). It reuses World's grid, queries, collision and reachability, and runs a short
// recipe pipeline in place of World.generate(). Nothing here changes how World behaves for home.
import { World } from '../world.js';
import { smoothstep } from '../util.js';
import { paletteOf } from './palettes.js';
import { REALM_SPAWNS } from '../data.js';

/** recipe name → class extending RealmWorld; each recipe module registers itself (js/realms/recipes/<recipe>.js) */
export const RECIPES = {};
/** the realm registry for the recipes (`REGISTRY.realms`: js/realms/index.js puts REALMS here). A recipe never imports
 *  index.js, which imports every recipe: S-054's interior recipe extends the dungeon one, so a cycle would break it */
export const REGISTRY = { realms: {} };

/** a recipe's region rows with a land's spawn table laid over them (S-089): the row's own `enemies` and `max` where the
 *  table names its id, a town's never. The recipe's shared rows are not touched */
export function withSpawns(rows, table) {
  return table ? rows.map((r) => (r.town || !Object.hasOwn(table, r.id) ? r : { ...r, ...table[r.id] })) : rows;
}

export class RealmWorld extends World {
  /** R: the realm's REALMS entry; o.seed overrides R.seed */
  constructor(R, o = {}) {
    super(o.seed ?? R.seed, { size: R.size });
    this.realm = R.id;
    this.R = R;
    // S-027: the realm's look (REALMS[id].palette → js/realms/palettes.js) and its region table (W.reg holds indices into
    // it): the recipe's static REGIONS, else one region named after the realm. S-089: with REALMS[id].enemies, that land's
    // spawn table (data.js REALM_SPAWNS) fills their `enemies` and `max`
    this.palette = paletteOf(R.palette);
    const RS = this.constructor.REGIONS;
    this.regions = withSpawns(Array.isArray(RS) && RS.length ? RS : [{ id: R.id, name: R.name, sub: '', music: R.music || null, ambient: null, enemies: [], max: 0 }], REALM_SPAWNS[R.enemies]);
    this.spawns = {};      // id → { x, z, facing } (the recipe fills it; R.arrive names the default)
    this.portals = [];
    this.arenas = {};
    this.landmarks = [];
    this.pedestal = null;
    this.greatTree = null;
    this.paths = {};
    // home-only fields that World methods or the runtime read: safe empties (S-020 teaches the modules about realms)
    this.meadowCenter = null;
    this.plaza = null;
    this.woodsGaps = { clearings: [], trails: [] };
    this.islets = [];
  }

  /** the recipe pipeline, each stage timed in genT. o: the generateRealm options (reserved for post-passes) */
  generate(o = {}) {
    const t0 = performance.now();
    const T = (this.genT = {});
    let tl = t0;
    const lap = (k) => { const n = performance.now(); T[k] = +(n - tl).toFixed(1); tl = n; };
    this._gen = true;    // World's generation-only fast paths (collidersSome's grid, walkMask's cache)
    this.terrain();
    this.computeSlope(); lap('terrain');
    this.fillRegions(); lap('regions');
    this.places(); lap('places');
    this.reachability(); lap('reach');
    this.computeSlope();
    this.splat();
    this.buildColliderHash();
    this.anchors(); lap('splat');
    if (o.postPasses !== false) { this.postPasses(o); lap('post'); }
    this.RW = this.pathH = this.flatF = this.trailD = this.D = null;   // generation-only, as on home (World.generate)
    this._gen = false; this._wm = this._cq = null;
    this.genMs = performance.now() - t0;
  }

  // ---- stages: a recipe overrides what it needs
  /** fill H (sea level 0) */
  terrain() {}
  /** fill reg with indices into this.regions (S-027: the realm's own table); the default is region 0 everywhere */
  fillRegions() { this.reg.fill(0); }
  /** props, decoration, interactables, chests and the spawns. W.spawn must be set here: reachability() seeds from it */
  places() {}
  /** splatA / splatB from the height alone: slot 0 (grass) at h ≥ hi, slot 3 (sand) at h ≤ lo, smoothstep between */
  splat(lo = 0.3, hi = 0.6) {
    const { n, H, splatA, splatB } = this;
    splatA.fill(0); splatB.fill(0);
    for (let k = 0; k < n * n; k++) {
      const g = smoothstep(lo, hi, H[k]);
      splatA[k * 4] = g; splatA[k * 4 + 3] = 1 - g;
    }
  }
  /** what the runtime reads after generation: each spawn's and each portal's ground height */
  anchors() {
    for (const id in this.spawns) { const s = this.spawns[id]; s.y = this.ground(s.x, s.z); }
    for (const p of this.portals) p.y = this.ground(p.x, p.z);
  }
  /** post-passes on their own RNG streams (none yet) */
  postPasses() {}

  // ---- World overrides for what is home-specific
  /** reachability targets: every spawn, chest, interactable and portal */
  reachTargets() {
    const T = [];
    for (const id in this.spawns) T.push({ name: 'spawn ' + id, x: this.spawns[id].x, z: this.spawns[id].z });
    for (const c of this.chests) T.push({ name: 'chest ' + c.id, x: c.x, z: c.z, adj: true });
    for (const it of this.interact) T.push({ name: it.kind, x: it.x, z: it.z, adj: true });
    for (const p of this.portals) T.push({ name: 'portal ' + (p.id ?? ''), x: p.x, z: p.z, adj: true });
    return T;
  }
}
