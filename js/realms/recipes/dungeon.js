// The dungeon recipe (S-050, ENGINE F22; docs/roadmap/bible/dungeons.md#format, #rules): a realm built from a compiled
// tile map (js/realms/dungeon-compile.js compile()). Pure: no Three.js, DOM or storage, so `bun test` builds it
// (tests/dungeon-realm.test.js). js/dungeon-mod.js draws what this leaves to the view and runs the dungeon rules.
//  - The grid is the compiled one (size 48-192 m). H holds one height per 1 m vertex: the highest of the cells around it
//    that a floor reads (a wall cell counts as the floor at its foot, void as −4), so every floor tile is flat and a pit
//    drops inside its own tiles. walkable() is the compiled walk grid (floor and door cells), not the slope.
//  - regions: one per room ({ id, name, max: 0, enemies: [], card: false }: a room shows no name card; the waves are
//    dungeon-mod's, never region rolls); a vertex takes the room of a cell beside it.
//  - colliders: each wall box (kind 'dwall', the camera stops at it up to the highest ceiling) and each room's ceiling
//    (kind 'dceil', an overhead `over` box the spring arm and the FP eye stay under; never the body's).
//  - W.spawns.entry from `@`, W.portals from each `X` (a `use` portal to data.exit, else the parent's `door` spawn; S-059: or
//    where its own entity says, `to`, with its own `name`, `verb` and `needs`; `done: true`: going through it finishes the
//    dungeon). The first X is `<id>:exit`, any other `<id>:<its portal, else its entity id>`,
//    W.lamps from the torches (`t`: the 4-light pool takes the nearest; S-051: each on the face of the wall beside its
//    tile, wallMount, where js/props-interior.js hangs its bracket), W.dungeon the compiled object, W.palette the
//    interior light profile (dungeonPalette).
//  - W.arenas[data.boss] (S-061a): the hall of the boss whose spot `M` marks (bossHall; js/boss/arena.js the shape). A map with an
//    `M` and no `boss` has none.
//  - S-077: the things of the map's own letters (dungeon-compile.js THINGS), on floor Pip walks: a body for each that has one (`r`, `h`: m; `lamp`: a light of its own, as a house's `O` has;
//    clearAt() keeps the spots he is put down on out of them), 'npc' a place in W.spots (`<id>:<who>`, lifted `lift` m: js/content/folk.js), 'curio' a Look record.
//  - S-093b: a sign `?` with a `log` is a page pinned to a stone (W.logs, js/letters-mod.js), one with a `trace` one of Mote's scrap lamps on a stone (W.storyMarks, js/mote-traces.js).
import { RealmWorld, RECIPES, REGISTRY } from '../world-realm.js';
import { compile, WALL, VOID, SOLID, FLOOR, GAP, TILE, WALL_H, LOW_H, STEP, PIT_DEPTH, CELL_PIT, CELL_DEEP, CELL_BRIDGE } from '../dungeon-compile.js';
import { DUNGEON_IDS } from '../../content/registry.js';
import { HOME_LAYERS, PALETTES, hexOf } from '../palettes.js';
import SANDBOX_DUNGEON from '../dungeons/sandbox_dungeon.js';
import SANDBOX_DARK from '../dungeons/sandbox_dark.js';
import UNDER_ROOTS from '../dungeons/under_roots.js';
import HOLLOW_HOME_1 from '../hollows/hollow_home_1.js';
import HOLLOW_HOME_2 from '../hollows/hollow_home_2.js';
import HOLLOW_DUSKWICK_1 from '../hollows/hollow_duskwick_1.js';
import HOLLOW_DUSKWICK_2 from '../hollows/hollow_duskwick_2.js';
import PUDDLES_GROTTO from '../interiors/puddles_grotto.js';

/** dungeon data by id (REALMS[id].data names one); S-073: the Hollows' too; S-077: and a home interior's that is a cave, no house */
export const DUNGEON_DATA = { sandbox_dungeon: SANDBOX_DUNGEON, sandbox_dark: SANDBOX_DARK, under_roots: UNDER_ROOTS, hollow_home_1: HOLLOW_HOME_1, hollow_home_2: HOLLOW_HOME_2,
  hollow_duskwick_1: HOLLOW_DUSKWICK_1, hollow_duskwick_2: HOLLOW_DUSKWICK_2, puddles_grotto: PUDDLES_GROTTO };

/** the interior light profile (bible R6, R11; R10 of the M05-M08 reconciliations: dark rooms at ambient 0.22) */
//   hemi: a room has no sky: its hemisphere is warm light from above over the stone's bounce, `full` at ambient 1 (the
//   ambient scales it; noon outdoors is 1.45 plus a 2.6 sun, so a lit room at 0.55 reads a little under the open air)
export const INTERIOR = { far: 120, fog: [6, 60], dark: { ambient: 0.22, fog: [2, 14] }, ambient: 0.55, blend: 0.6, hemi: { sky: 0xfff1de, full: 3 } };
// (a dungeon whose own stone is dark may ask for more in its dark rooms: `light.dark`, S-060; never less, dungeons.md R6)
/** S-059: how far over the lower floor (m) Pip's feet must be to be on a 2-digit ledge */
const HOP_ON = 0.12;
/** S-059: how far under a pit's rim (m) his feet may be as he reaches it, and still land */
const CATCH = 0.4;
/** S-060b: how high the steps up out of a cellar and their shaft are for a camera (m): the ceiling's own height */
const CLIMB_H = 5;
/** S-093: a lantern post's body (its radius, m) */
const POST_R = 0.12;
/** S-093b: a page pinned to its stone (js/props-dungeon.js page_stone): the face of the stone from its middle, the page's foot over the floor; how high a jar stands on
 *  its own (jar_stone) */
export const PAGE = { face: 0.16, y: 0.72 }, JAR_Y = 0.42;
/** S-093b: the reliquary's four roots (js/props-dungeon.js): m from the prize's middle, m over its floor */
export const CAGE_AT = { r: 0.33, y: 0.72 };
const DEFAULT_COLOURS = { stone: '#7d7468', trim: '#4f4840', accent: '#ffd36b', dark: '#1a1612' };

/** the dungeon's W.palette from its data: the interior flag, the 120 m far plane, fog 6-60 m in its dark tint (one row
 *  for every room: `all`), no sky, no sun, its ambient and frozen hour, its colours and its hemisphere light (hemi). The fields every other palette
 *  has (sky, water, layers ...) are home's, so the shared consumers read it unchanged */
export function dungeonPalette(data) {
  const C = { ...DEFAULT_COLOURS, ...(data.palette && typeof data.palette === 'object' ? data.palette : {}) };
  const tint = hexOf(C.dark), L = data.light || {};
  return {
    id: data.id, interior: true, far: INTERIOR.far, skyHidden: true, sun: L.sun === true,
    ambient: L.ambient ?? INTERIOR.ambient, tod: L.tod ?? 0.5,
    fog: { all: [INTERIOR.fog[0], INTERIOR.fog[1], tint, 1] },
    dark: { ambient: Math.max(INTERIOR.dark.ambient, L.dark ?? 0), fog: [INTERIOR.dark.fog[0], INTERIOR.dark.fog[1], tint, 1] },
    colours: { stone: hexOf(C.stone), trim: hexOf(C.trim), accent: hexOf(C.accent), dark: tint },
    // (light.fill, fillK: a colour mixed into both ends, S-059: a dungeon of dark stone or root whose walls would be black)
    hemi: { sky: INTERIOR.hemi.sky, ground: hexOf(C.stone), full: INTERIOR.hemi.full, ...(L.fill ? { fill: hexOf(L.fill), fillK: L.fillK ?? 0.25 } : {}) },
    swatch: [C.dark, C.stone, C.trim, C.accent], sky: null, skyFixed: null, cloud: null,
    water: { deep: C.dark, shallow: C.trim, foam: C.stone }, layers: HOME_LAYERS.slice(), cliff: 'cliff', grade: null,
    music: data.music || null, ambience: {},
  };
}

export class DungeonWorld extends RealmWorld {
  /** the data table REALMS[id].data names a row of (S-054: the interior recipe has its own) */
  static DATA = DUNGEON_DATA;
  constructor(R, o = {}) {
    const DATA = new.target.DATA, data = Object.hasOwn(DATA, R.data) ? DATA[R.data] : null;
    if (!data) throw new Error(`realm ${R.id}: no dungeon data ${R.data}`);
    const t0 = performance.now(), c = compile(data);
    if (c.size !== R.size) throw new Error(`realm ${R.id}: size ${R.size} but the map compiles to ${c.size} m`);
    super(R, o);
    this.data = data;
    this.dungeon = c;
    this.compileMs = performance.now() - t0;
    this.dry = true;   // no sea level: ground under 0 is a pit or a pool's floor, never the shallows (js/player.js groundAt)
    // (super set W.palette from REALMS[id].palette: each dungeon's palette is registered below under its data id)
    this.regions = c.rooms.map((r) => ({ id: r.id, name: r.name, sub: '', music: null, ambient: data.ambience || null, enemies: [], max: 0, card: false }));
  }

  /** generate(), with the compile counted in genMs (the budget is the whole build) */
  generate(o = {}) {
    super.generate(o);
    this.genMs += this.compileMs;
    this.genT.compile = +this.compileMs.toFixed(1);
  }

  /** the compiled cell (1 m) under (x, z), or −1 off the grid */
  cellAt(x, z) {
    const i = Math.floor(x + this.half), j = Math.floor(z + this.half);
    return i < 0 || j < 0 || i >= this.size || j >= this.size ? -1 : j * this.size + i;
  }
  /** the compiled tile under (x, z) (an index into W.dungeon.tiles), or −1 */
  tileAt(x, z) { const k = this.cellAt(x, z); return k < 0 ? -1 : this.dungeon.cells.tile[k]; }
  /** the room under (x, z) (an index into W.dungeon.rooms and W.regions), or −1 (a wall, a door, the void) */
  roomAt(x, z) { const t = this.tileAt(x, z); return t < 0 ? -1 : this.dungeon.tiles.room[t]; }
  /** the cell kind under (x, z): CELL_PIT, CELL_DEEP ... (dungeon-compile.js), 0 for plain floor and off the grid */
  cellKind(x, z) { const k = this.cellAt(x, z); return k < 0 ? 0 : this.dungeon.cells.kind[k]; }
  /** the compiled walk grid: floor and door cells (walls, solid entity tiles, pits and the void are not) */
  walkable(x, z) {
    const k = this.cellAt(x, z);
    return k >= 0 && this.dungeon.cells.walk[k] === 1;
  }
  /** the edge the player slides along (js/phys.js slideWalk): a closed cell (a pedestal, a crystal, a chest) has straight sides the
   *  walkability field knows nothing of: beside a wall or on a mound its gradient is the floor's own, and it stopped Pip dead there.
   *  So the normal is that of the cell's nearest side with floor (or a pit) beyond it; on an open cell (a ledge's slope) the field's */
  walkNormal(x, z, out = {}, e = 0.25, y = null) {
    const open = (px, pz) => this.walkable(px, pz) || this.hazard(px, pz);
    if (open(x, z)) return super.walkNormal(x, z, out, e, y);
    const fx = x - Math.floor(x), fz = z - Math.floor(z);   // (half is whole: the cells' sides lie on whole metres)
    let best = Infinity;
    for (const [d, nx, nz] of [[fx, -1, 0], [1 - fx, 1, 0], [fz, 0, -1], [1 - fz, 0, 1]]) if (d < best && open(x + nx, z + nz)) { best = d; out.x = nx; out.z = nz; }
    return best < Infinity ? out : null;
  }
  /** a pit or deep-water cell (R4): never walkable or reachable, but the player may step off the edge into one
   *  (js/phys.js standOK, the player's slide walker only); dungeon-mod brings him back out */
  hazard(x, z) { const c = this.cellKind(x, z); return c === CELL_PIT || c === CELL_DEEP; }
  /** the floor height round a pit or deep-water cell (it is cut PIT_DEPTH m into its level): where a flyer over it stays */
  rimY(x, z) { const t = this.tileAt(x, z); return t < 0 ? 0 : this.dungeon.tiles.y[t] + PIT_DEPTH; }
  /** S-059: a pit is as deep at its rim as in its middle for whoever is over it (the heightfield slopes down its first metre):
   *  Pip runs off the edge into the air, with the moment every edge gives him to still hop */
  ground(x, z) { return this.hazard(x, z) ? this.rimY(x, z) - PIT_DEPTH : super.ground(x, z); }
  groundFor(x, z, feetY, stand, out) {
    if (!this.hazard(x, z)) return super.groundFor(x, z, feetY, stand, out);
    if (out) out.on = null;
    return this.rimY(x, z) - PIT_DEPTH;
  }
  /** a ledge (reach rules: a rise of 2+ digits per tile is a hop or a wall): the heightfield turns the step between two
   *  floor heights into a 1 m slope across the lower cell, which Pip could walk up. On such a cell (ledgeCells) the
   *  player's walker (js/phys.js standOK) may only go where the ground is not above his feet: a drop or the end of a
   *  hop, never a walk up. A rise of just 2 digits is a hop's (ledgeCells 2): with his feet HOP_ON m over the lower floor he
   *  is on it, and goes on up. The walk and reach grids are unchanged */
  ledge(x, z, feetY) {
    const k = this.cellAt(x, z), L = k < 0 ? 0 : this.ledgeCells[k];
    // out of a pit: a hop that comes down no more than CATCH m short of the far rim still lands on it, a deeper one falls
    if (k >= 0 && feetY < this.dungeon.cells.H[k] - CATCH) return true;
    // (1e-4: any more and the slide walker creeps up it, a sliver a step)
    return L > 0 && this.hAt(x, z) > feetY + 1e-4 && !(L === 2 && feetY > this.dungeon.cells.H[k] + HOP_ON);
  }

  terrain() {
    this.ledgeCells = new Uint8Array(this.size * this.size);
    this.heights(0, 0, this.size, this.size);
  }
  /** H from the cells, for the vertices (i0, j0) to (i1, j1): each the highest floor among the (up to 4) cells around it, a wall
   *  cell counting as the floor at its foot (its top − WALL_H) and the void as −4; then the ledge cells among them */
  heights(i0, j0, i1, j1) {
    const { n, size, H } = this, C = this.dungeon.cells, T = this.dungeon.tiles;
    const floorOf = (k) => {
      const t = C.tile[k];
      if (t < 0 || T.cls[t] === VOID) return -4;
      return T.cls[t] === WALL ? C.H[k] - WALL_H : C.H[k];
    };
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      let h = -Infinity;
      for (let dj = -1; dj <= 0; dj++) for (let di = -1; di <= 0; di++) {
        const ci = i + di, cj = j + dj;
        if (ci < 0 || cj < 0 || ci >= size || cj >= size) continue;
        h = Math.max(h, floorOf(cj * size + ci));
      }
      H[j * n + i] = Number.isFinite(h) ? h : -4;
    }
    // the ledge cells: walkable cells whose corners rise more than one digit (a walk-up step) above their own floor
    for (let cj = Math.max(0, j0 - 1); cj < Math.min(size, j1 + 1); cj++) for (let ci = Math.max(0, i0 - 1); ci < Math.min(size, i1 + 1); ci++) {
      const k = cj * size + ci;
      this.ledgeCells[k] = 0;
      if (C.walk[k] !== 1) continue;
      const top = Math.max(H[cj * n + ci], H[cj * n + ci + 1], H[(cj + 1) * n + ci], H[(cj + 1) * n + ci + 1]);
      if (top - C.H[k] > STEP + 0.05) this.ledgeCells[k] = top - C.H[k] > 2 * STEP + 0.05 ? 1 : 2;
    }
  }
  /** S-060: hidden bridge entity e up (floor at its deck: walked on, no hazard) or down (a pit), everywhere the game asks: the
   *  tiles, the cells, the heights and slopes round it, the walk and reach grids. The terrain mesh keeps its pit (js/dungeon-mod.js
   *  draws the planks over it and puts the bridge down again as it leaves the world) */
  setBridge(e, up) {
    const { tiles: T, cells: C } = this.dungeon, { size } = this;
    if ((T.cls[e.tiles[0]] === FLOOR) === up) return;
    let i0 = size, j0 = size, i1 = 0, j1 = 0;
    for (const t of e.tiles) {
      const i = (t % T.w) * TILE, j = Math.floor(t / T.w) * TILE, y = up ? e.y : e.y - PIT_DEPTH;
      T.cls[t] = up ? FLOOR : GAP; T.y[t] = y;
      for (let dj = 0; dj < TILE; dj++) for (let di = 0; di < TILE; di++) {
        const k = (j + dj) * size + i + di;
        C.H[k] = y; C.kind[k] = up ? CELL_BRIDGE : e.water ? CELL_DEEP : CELL_PIT; C.walk[k] = up ? 1 : 0;
        if (this.walk) this.walk[k] = C.walk[k];
        if (this.reach) this.reach[k] = C.walk[k];
      }
      i0 = Math.min(i0, i); j0 = Math.min(j0, j); i1 = Math.max(i1, i + TILE); j1 = Math.max(j1, j + TILE);
    }
    this.heights(i0, j0, i1, j1);
    this.computeSlope(i0 - 1, j0 - 1, i1 + 1, j1 + 1);
  }
  /** reg: each vertex takes the room of a cell around it (the first in reading order that has one), else room 0 */
  fillRegions() {
    const { n, size, reg } = this, C = this.dungeon.cells, T = this.dungeon.tiles;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let r = -1;
      for (let dj = -1; dj <= 0 && r < 0; dj++) for (let di = -1; di <= 0 && r < 0; di++) {
        const ci = i + di, cj = j + dj;
        if (ci < 0 || cj < 0 || ci >= size || cj >= size) continue;
        const t = C.tile[cj * size + ci];
        if (t >= 0 && T.room[t] >= 0) r = T.room[t];
      }
      reg[j * n + i] = Math.max(0, r);
    }
  }

  places() {
    const c = this.dungeon, data = this.data, R = this.R;
    const e = c.spawns.entry;
    this.spawns = { entry: { x: e.x, z: e.z, facing: e.facing, name: 'entrance' } };
    this.spawn = this.spawns.entry;
    // the exits: a `use` portal on each X tile, facing out of the room (away from the entry side); an interior's `u` door
    // (S-054) leads where its entity says
    const way = data.exit || { realm: data.parent, spawn: data.door }, REALMS = REGISTRY.realms;
    let first = true;
    for (const x of c.exits) {
      if (c.ents[x.id].kind === 'stair') continue;   // (an interior's, js/realms/recipes/interior.js)
      const e = c.ents[x.id], out = this.outward(x), deck = e.kind === 'deck', to = e.to || way;
      const pid = deck ? x.id : e.portal || (first ? 'exit' : x.id);
      if (!deck) first = false;
      const P = Object.hasOwn(REALMS, to.realm) ? REALMS[to.realm] : null;
      this.portals.push({ id: `${c.id}:${pid}`, x: x.x, z: x.z, r: 1.4, facing: out, how: 'use', verb: e.verb || 'Enter', name: e.name || (P ? P.name : to.realm),
        to: { realm: to.realm, spawn: to.spawn ?? null }, back: 'entry', needs: e.needs ?? null, locked: null, bundle: to.realm, debug: !!R.debug, ...(e.done ? { done: true } : {}) });
      // a camera-only stop over the X tile's outer half: the opening never shows the camera the outside (`steps`: the piece that
      // stands there is a stair, a wall to Pip too)
      const fx = Math.sin(out), fz = Math.cos(out), hx = Math.abs(fx) > 0.5 ? TILE / 4 : TILE / 2, hz = Math.abs(fz) > 0.5 ? TILE / 4 : TILE / 2;
      this.colliders.push({ kind: 'dexit', shape: 'obb', x: x.x + fx * TILE / 4, z: x.z + fz * TILE / 4, hx, hz, rot: 0, r: Math.hypot(hx, hz),
        y0: -0.1, y1: 8, camTop: 8, rEye: Math.hypot(hx, hz), ...(e.steps ? {} : { body: false }), fixed: true });
    }
    // colliders: wall boxes (the camera stops at them up to the highest ceiling) and the room ceilings (overhead)
    const roof = Math.max(...c.ceilings.map((q) => q.y)) + 1;
    for (const w of c.walls) {
      this.colliders.push({ kind: 'dwall', shape: 'obb', x: w.x, z: w.z, hx: w.hx, hz: w.hz, rot: 0, r: Math.hypot(w.hx, w.hz),
        y0: w.h - (w.low ? LOW_H : WALL_H) - 0.1, y1: w.h, camTop: w.low ? w.h : Math.max(w.h, roof), rEye: Math.hypot(w.hx, w.hz), fixed: true });
    }
    for (const t of c.posts || []) {   // S-093: the post of a lantern with no wall (the camera takes no notice of it)
      const e = Object.values(c.ents).find((q) => q.t === t);
      this.colliders.push({ kind: 'dpost', id: e.id, x: e.x, z: e.z, r: POST_R, y0: e.y - 0.1, y1: e.y + 2.4, camTop: e.y, rEye: POST_R, fixed: true });
    }
    for (const q of c.ceilings) {
      this.colliders.push({ kind: 'dceil', room: q.room, shape: 'obb', x: q.x, z: q.z, hx: q.hx, hz: q.hz, rot: 0, r: Math.hypot(q.hx, q.hz),
        y0: q.y, y1: q.y + 1, camTop: q.y + 1, rEye: Math.hypot(q.hx, q.hz), over: true, body: false, fixed: true });
    }
    // the solid entity tiles (chest, switch, lever ...): camera-only boxes matching dungeon-mod's placeholders (the walk
    // grid already keeps Pip off them); low, so the TP camera rides over them instead of pulling in
    const T = c.tiles, solid = new Set(Object.values(c.ents).filter((e) => e.kind === 'solid').map((e) => e.t));
    const climbs = new Set(Object.values(c.ents).filter((e) => e.kind === 'hatch' && e.up).map((e) => e.t));
    const wells = Object.values(c.ents).filter((e) => e.kind === 'hatch' && !e.up), stairs = new Set([...Object.values(c.ents).filter((e) => e.kind === 'stair'), ...wells].map((e) => e.t));
    this.holes = wells.map((e) => ({ x: e.x, z: e.z }));   // S-060b: a hatch's stair well (js/dungeon-mod.js cuts the floor mesh there)
    for (let t = 0; t < T.cls.length; t++) {
      if (T.lv[t] < 0 || T.cls[t] !== SOLID || stairs.has(t)) continue;   // (a stair well stands no higher than its kerb)
      const x = (t % T.w) * TILE + 1 - this.half, z = Math.floor(t / T.w) * TILE + 1 - this.half;
      if (solid.has(t)) {   // an interior's `O` (S-054): a 1.8 m box
        this.colliders.push({ kind: 'dsolid', shape: 'obb', x, z, hx: 0.9, hz: 0.9, rot: 0, r: 1.28, y0: T.y[t] - 0.1, y1: T.y[t] + 1.8,
          camTop: T.y[t] + 1.8, rEye: 1.28, fixed: true });
        continue;
      }
      if (climbs.has(t)) {   // S-060b: steps up into a shaft fill their tile to its top, a wall to a camera, and to Pip's body (or his shoulder is in them, and the boom's start)
        this.colliders.push({ kind: 'dsolid', shape: 'obb', x, z, hx: 1, hz: 1, rot: 0, r: Math.SQRT2, y0: T.y[t] - 0.1, y1: T.y[t] + CLIMB_H, camTop: T.y[t] + CLIMB_H, rEye: Math.SQRT2, fixed: true });
        continue;
      }
      this.colliders.push({ kind: 'dsolid', shape: 'obb', x, z, hx: 0.7, hz: 0.7, rot: 0, r: 0.99, y0: T.y[t] - 0.1, y1: T.y[t] + 0.8,
        camTop: T.y[t] + 0.8, rEye: 0.99, body: false, fixed: true });
    }
    // the torches (`t`, lit from the start): lamp records (the light pool and the lamp posts read { x, y, z, rot }); rot
    // points into the room. Lanterns (`l`) join the pool once lit (S-057, js/dungeon-mod.js)
    this.lamps = c.lamps.filter((l) => c.ents[l.id] && c.ents[l.id].glyph === 't').map((l) => {
      const ent = c.ents[l.id], m = wallMount(c, ent);
      return { id: l.id, x: m.x, y: ent.y, z: m.z, rot: Math.atan2(-m.dz, m.dx), lamp: l.y };
    });
    if (data.boss) this.bossHall(data.boss);
    this.things();
  }

  /** S-077: somebody's place, a thing to pick up, a thing to look at (see the header) */
  things() {
    this.bodies = [];
    for (const e of Object.values(this.dungeon.ents)) {
      if (e.lamp && e.kind !== 'solid') this.lamps.push({ id: e.id, x: e.x, y: e.y, z: e.z, rot: 0, haloOut: 0, ...e.lamp });
      if (e.log != null) (this.logs = this.logs || []).push({ kind: 'log', n: e.log, key: `${this.data.parent}:${e.log}`, pinned: true, ...this.before(e, PAGE.face), y: e.y + PAGE.y });
      if (e.trace) (this.storyMarks = this.storyMarks || []).push({ id: e.trace, x: e.x, y: e.y + JAR_Y, z: e.z, rot: propRot(this.dungeon, e), scorch: false });
      if (!['npc', 'item', 'curio'].includes(e.kind)) continue;
      if (e.r > 0) this.colliders.push(this.bodies[this.bodies.push({ kind: 'dprop', id: e.id, x: e.x, z: e.z, r: e.r, y0: e.y - 0.1, y1: e.y + (e.h ?? 0.5), camTop: e.y + (e.h ?? 0.5), rEye: e.r, fixed: true }) - 1]);
      if (e.kind === 'npc') (this.spots = this.spots || []).push({ id: `${this.dungeon.id}:${e.who}`, x: e.x, z: e.z, rot: propRot(this.dungeon, e), lift: e.lift || 0 });
      if (e.kind === 'curio') this.addInteract('look', e.x, e.z, { y: e.y, r: 1.4, h: e.h ?? 0.5, tall: e.tall || [0.2, 1.1, 0.4], name: e.name, say: e.say });
    }
  }
  /** the point d m before entity e, the way it faces → { x, z, rot } */
  before(e, d) { const rot = propRot(this.dungeon, e); return { x: e.x + Math.sin(rot) * d, z: e.z + Math.cos(rot) * d, rot }; }
  /** may Pip be put down at (x, z) (js/realms/place.js standable): not inside one of them */
  clearAt(x, z) { return !this.bodies || !this.bodies.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + 0.32) ** 2); }

  /** S-061a: the room of the boss's spot `M` as the arena W.arenas[name] (js/boss/arena.js): its floor's bounds, the way in (its
   *  boss door, else its first door), the tile outside that, all its doors, its pit-plates */
  bossHall(name) {
    const c = this.dungeon, T = c.tiles, half = this.half, E = Object.values(c.ents), M = E.find((e) => e.glyph === 'M');
    if (!M) return;
    const ri = c.rooms.findIndex((r) => r.id === M.room), cols = c.rooms[ri].cells.map((t) => t % T.w), rows = c.rooms[ri].cells.map((t) => Math.floor(t / T.w));
    const x0 = Math.min(...cols) * TILE - half, x1 = (Math.max(...cols) + 1) * TILE - half, z0 = Math.min(...rows) * TILE - half, z1 = (Math.max(...rows) + 1) * TILE - half;
    let door = null;
    const doors = [];
    for (const e of E) {   // (a door's tile is no room's)
      const n = [[-T.w, 0, -1], [T.w, 0, 1], [-1, -1, 0], [1, 1, 0]].find(([d]) => T.room[e.t + d] === ri);
      if (T.room[e.t] >= 0 || !n) continue;
      doors.push({ x: e.x, z: e.z });
      if (!door || (e.glyph === 'B' && door.glyph !== 'B')) door = { id: e.id, glyph: e.glyph, x: e.x, z: e.z, nx: n[1], nz: n[2] };
    }
    this.arenas[name] = {
      id: name, shape: 'rect', x0, z0, x1, z1, x: M.x, z: M.z, h: M.y, r: Math.min(x1 - x0, z1 - z0) / 2, room: M.room, door, doors,
      entAng: door ? Math.atan2(door.x - M.x, door.z - M.z) : 0,
      outside: door ? { x: door.x - door.nx * TILE, z: door.z - door.nz * TILE } : { x: M.x, z: M.z },
      plates: E.filter((e) => e.kind === 'pitplate' && e.room === M.room).map((e) => ({ id: e.id, x: e.x, z: e.z })),
    };
  }

  /** an exit's facing: toward the side of its tile that is not a room (the way out) */
  outward(x) {
    const T = this.dungeon.tiles, w = T.w, t = this.tileAt(x.x, x.z);
    for (const [dt, f] of [[-w, Math.PI], [w, 0], [-1, -Math.PI / 2], [1, Math.PI / 2]]) if (T.room[t + dt] < 0 && T.cls[t + dt] !== WALL) return f;
    return Math.PI;
  }

  /** what Pip can get to is the solver's to prove (hops over a pit, 2-digit ledges, doors, stair warps: the island's
   *  walking search follows none of them, and would carve a ramp to an exit it missed). So every cell he can stand on
   *  counts as reached and the map's floor is never touched; a target with no such cell beside it is unreachable */
  reachability() {
    this.reach = this.buildWalk().slice();
    this.unreachable = this.reachTargets().filter((t) => !this.isReached(this.reach, t.x, t.z, t.adj));
  }

  /** splat: the dungeon floor has no splat art (dungeon-mod colours it by height band); all slot 0 */
  splat() { this.splatA.fill(0); this.splatB.fill(0); for (let k = 0; k < this.n * this.n; k++) this.splatA[k * 4] = 1; }
}

RECIPES.dungeon = DungeonWorld;
// each dungeon's palette under its id (REALMS[id].palette names it), as the recipes register themselves
// and its map's size in tiles under DUNGEON_IDS (js/content/registry.js: the save normaliser's known dungeons, S-052)
for (const [id, data] of Object.entries(DUNGEON_DATA)) {
  PALETTES[id] = dungeonPalette(data);
  DUNGEON_IDS.set(id, mapSize(data));
}
/** where a wall-hung entity (a torch `t`, a lantern `l`) of compiled dungeon c hangs (S-051): on the face of the wall
 *  beside its tile that looks most toward its room's centre → { x, z, dx, dz } (the point on the wall face, 1 m from the
 *  tile's centre, and the unit direction out of the wall into the room). A tile with no wall beside it (a low one holds
 *  nothing): its own centre, facing the room's centre; a lantern there has a post (S-093, c.posts) */
export function wallMount(c, e) {
  const T = c.tiles, TW = T.w, room = c.rooms.find((r) => r.id === e.room);
  const cx = room ? room.centre.x - e.x : 0, cz = room ? room.centre.z - e.z : 1;
  let best = null;
  for (const [u, dx, dz] of [[e.t - TW, 0, 1], [e.t + TW, 0, -1], [e.t - 1, 1, 0], [e.t + 1, -1, 0]]) {
    if (T.lv[u] < 0 || T.cls[u] !== WALL || (c.low && c.low.has(u))) continue;
    const d = dx * cx + dz * cz;
    if (!best || d > best.d) best = { d, dx, dz };
  }
  if (best) return { x: e.x - best.dx * (TILE / 2), z: e.z - best.dz * (TILE / 2), dx: best.dx, dz: best.dz };
  const l = Math.hypot(cx, cz) || 1;
  return { x: e.x, z: e.z, dx: cx / l, dz: cz / l };
}
/** S-093: what stands loose on compiled dungeon c's floor, for the kit's layout (js/props-interior.js layoutDungeon): a post under each lantern no wall holds, turned as
 *  that lantern is, and the roots a block does not slide over (a quarter turn by their tile; part of the dressing); S-093b: the four roots of a
 *  reliquary round its prize, between the four sides he comes to it from */
export function loosePlaces(c) {
  const T = c.tiles, half = c.size / 2, out = [];
  for (const e of Object.values(c.ents)) if (c.posts && c.posts.has(e.t)) { const m = wallMount(c, e); out.push({ piece: 'lantern_post', x: m.x, y: e.y, z: m.z, rot: Math.atan2(m.dx, m.dz) }); }
  for (const t of c.rough || []) if (!c.posts || !c.posts.has(t)) out.push({ piece: 'floor_roots', x: (t % T.w) * TILE + 1 - half, y: T.y[t], z: Math.floor(t / T.w) * TILE + 1 - half, rot: ((t * 7) % 4) * (Math.PI / 2), dress: true });
  for (const e of Object.values(c.ents)) if (e.reliquary) for (let i = 0; i < 4; i++) { const a = (i + 0.5) * (Math.PI / 2); out.push({ piece: 'reliquary', x: e.x + Math.sin(a) * CAGE_AT.r, y: e.y + CAGE_AT.y, z: e.z + Math.cos(a) * CAGE_AT.r, rot: a, id: e.id }); }
  return out;
}
/** which way a prop entity of compiled dungeon c faces (rad): its own `facing`, else its room's centre, to a quarter turn */
export function propRot(c, e) {
  if (e.facing != null) return e.facing;
  const room = c.rooms.find((r) => r.id === e.room);
  return room ? Math.round(Math.atan2(room.centre.x - e.x, room.centre.z - e.z) / (Math.PI / 2)) * (Math.PI / 2) : 0;
}
/** the inner face of wall tile t of compiled dungeon c (S-054: a window's card, a wall-mounted piece): the side a room is
 *  on → { x, z, dx, dz } (the point on the face, 1 m from the tile's centre, and the unit direction into the room), or
 *  null (no room beside it). A wall between two rooms has two faces: `room` (an id) picks the one looking into that room */
export function wallFace(c, t, room = null) {
  const T = c.tiles, TW = T.w, half = c.size / 2, x = (t % TW) * TILE + 1 - half, z = Math.floor(t / TW) * TILE + 1 - half;
  for (const [u, dx, dz] of [[t + TW, 0, 1], [t - TW, 0, -1], [t + 1, 1, 0], [t - 1, -1, 0]]) {
    if (T.lv[u] === T.lv[t] && T.room[u] >= 0 && (room == null || c.rooms[T.room[u]].id === room)) return { x: x + dx * (TILE / 2), z: z + dz * (TILE / 2), dx, dz };
  }
  return null;
}
/** a dungeon's map size in tiles: the levels' extent (each level's `at` plus its rows) → { cols, rows } */
export function mapSize(data) {
  let cols = 0, rows = 0;
  for (const L of Object.values(data.levels || {})) {
    const [ax, az] = L.at || [0, 0], m = L.map || [];
    rows = Math.max(rows, az + m.length);
    cols = Math.max(cols, ax + Math.max(0, ...m.map((r) => r.length)));
  }
  return { cols, rows };
}
