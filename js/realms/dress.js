// What a World gets once it is generated, whatever its recipe: the spots Pip can be put down on and the Lamplighter kit's records made
// whole (S-082a, S-082b; docs/ARCHITECTURE.md 9a.10). No Three.js, no DOM. Apart from place.js because generateRealm runs it: the world
// worker loads this file, and place.js reads conditions (js/cond.js, js/items.js), whose modules import each other in a ring a worker waits
// on for ever (tests/realms.test.js); place.js hands these names on.
import { TAU } from '../util.js';
import { BENCH_FRONT, KIT_SOLID, PIECE_SOLID, TRACE } from '../world-const.js';
import { solidShapesOf } from '../world-post.js';

/** may Pip be put down at (x, z) on W: walkable, and clear of an interior's furniture (W.clearAt, S-054). y: how high his feet were there, in a world with
 *  decks (S-084b) */
export const standable = (W, x, z, y = null) => W.walkable(x, z, y) && (!W.clearAt || W.clearAt(x, z));

/** (x, z) when it is standable on W, else the nearest standable point within maxR m (rings every `step` m, each ring
 *  walked clockwise from +Z), else null */
export function walkableNear(W, x, z, maxR = 6, step = 0.5) {
  if (standable(W, x, z)) return { x, z };
  for (let r = step; r <= maxR + 1e-9; r += step) {
    const n = Math.max(8, Math.ceil((TAU * r) / step));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (standable(W, px, pz)) return { x: px, z: pz };
    }
  }
  return null;
}

/** the spot in front of bench b (a W.waystones record), on ground Pip can stand on, facing the way it faces */
export function benchFront(W, b) {
  const x = b.x + Math.sin(b.facing) * BENCH_FRONT, z = b.z + Math.cos(b.facing) * BENCH_FRONT;
  return { ...(walkableNear(W, x, z, 3) || { x, z }), facing: b.facing };
}
/** a kit piece's solid at the size it stands: PIECE_SOLID's times the record's `s`, a pillar as high as its `h`; null: none */
function pieceSolid(type, r) {
  const T = Object.hasOwn(PIECE_SOLID, type) ? PIECE_SOLID[type] : null, s = r.s ?? 1;
  if (!T) return null;
  const at = (q) => Object.fromEntries(Object.entries(q).map(([k, v]) => [k, typeof v === 'number' ? v * s : v]));
  const o = T.parts ? { parts: T.parts.map(at) } : at(T);
  if (type === 'kit_ruin_pillar' && r.h) o.h = r.h * s;
  return o;
}
/** the way a root-gate must turn so that its long axis points at compass bearing `deg` (home's from that land, atlas-isles.md
 *  #horizon), with its door in the end toward home, looking there, or in the other one, looking away ('away') */
export const rootGateYaw = (deg, door = 'home') => Math.PI * (door === 'away' ? 0 : 1) - (deg * Math.PI) / 180;
/** which end of root-gate r has the door: what its record says; else the one that looks the way Pip does as he comes out (the land's
 *  spawn `rootgate`: toward home on three isles, away from it on Duskwick); else 'home' */
export function rootGateDoor(W, r) {
  const out = W.spawns && W.spawns.rootgate;
  return r.door ?? (out && Math.cos((out.facing ?? 0) - rootGateYaw(r.home ?? 0)) < 0 ? 'away' : 'home');
}
/** is r, a W.storyMarks record, one of Mote's traces (S-090b): by its kind or its id, '<realm>:mote-trace', '<realm>:mote-trace-<name>' */
export const isTrace = (r) => r.kind === 'mote-trace' || /:mote-trace(-|$)/.test(r.id);
/** one of Mote's traces made whole (S-090b; js/mote-traces.js) → r: { id, x, z } is all a land has to say, the middle of the scorched spiral. It gets its height,
 *  `rot` (the way from the middle to the lamp: the one of eight where the ground is levellest and Pip can stand), `lamp` { x, y, z } and a `solid` that stops
 *  nobody and keeps the grass off the scorch. `scorch: false`: the lamp alone, at (x, y, z) itself (on a door's handle, on a rim) */
export function dressTrace(W, r) {
  r.kind = 'mote-trace';
  r.y ??= W.ground(r.x, r.z);
  if (r.scorch === false) { r.rot ??= 0; r.lamp = { x: r.x, y: r.y, z: r.z }; return r; }
  const at = (a) => { const x = r.x + Math.sin(a) * TRACE.lamp, z = r.z + Math.cos(a) * TRACE.lamp, y = W.ground(x, z), off = Math.abs(y - r.y) > 0.6; return { x, y: off ? r.y : y, z, off }; };   // (off: past the edge of the deck or the rock it lies on)
  if (r.rot == null) {
    let best = Infinity;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU, p = at(a), c = Math.abs(p.y - r.y) + (standable(W, p.x, p.z) ? 0 : 10) + (p.off ? 20 : 0);
      if (c < best - 1e-6) { best = c; r.rot = a; }
    }
  }
  const { off, ...lamp } = at(r.rot);
  r.lamp = lamp;
  if (r.solid === undefined) r.solid = { r: TRACE.r + 0.05, h: 0.05, body: false };
  return r;
}
/** the Lamplighter kit's records made whole (S-082a, S-082b; generateRealm runs it for every realm, so a land lists what it has
 *  and no more) → W. Each stands on the ground unless its record has a y, and gets the kit's `solid` (world-post.js; a beacon with a y
 *  of its own stands on something solid already; `solid: null` in a record keeps it from being one). A bench also gets its arrival
 *  spawn `bench_<n>` (reconciliation R28), where Pip stands up from it. The lists: ARCHITECTURE 9a.10 */
export function dressKit(W) {
  for (const b of W.waystones || []) {
    b.y ??= W.ground(b.x, b.z);
    b.solid ??= { ...KIT_SOLID.bench };
    const f = benchFront(W, b);
    (W.spawns = W.spawns || {})['bench_' + String(b.id).slice(1)] = { ...f, y: W.ground(f.x, f.z), name: b.name };
  }
  for (const b of W.beacons || []) {
    const s = (b.s ??= 1), T = KIT_SOLID[b.kind];
    b.rot ??= 0;
    if (b.y == null) { b.y = W.ground(b.x, b.z); b.solid ??= { r: T.r * s, h: T.h * s }; }
  }
  const piece = (r, type) => {
    r.y ??= W.ground(r.x, r.z);
    if (r.solid === undefined) { const o = pieceSolid(type, r); if (o) r.solid = o; }
  };
  for (const r of W.ruins || []) { r.rot ??= 0; piece(r, r.kind); }
  for (const r of W.curios || []) {
    r.kind ??= 'curio'; r.rot ??= 0; piece(r, r.prop);
    if (r.solid && r.solid.parts && !r.at) { const c = solidShapesOf(r)[0]; r.at = { x: c.x, z: c.z, r: c.r }; }   // (the stone one looks at)
  }
  for (const r of W.rootGates || []) { r.rot ??= rootGateYaw(r.home ?? 0, rootGateDoor(W, r)); piece(r, 'kit_rootgate'); }
  for (const p of W.portals || []) if (p.piece) piece(p, p.piece);
  for (const g of W.gates || []) if (g.type === 'star_door') { g.rot ??= 0; piece(g, 'gate_star_door'); }
  for (const k of W.secrets || []) { k.kind ??= 'secret'; k.rot ??= 0; k.y ??= W.ground(k.x, k.z); }
  for (const r of W.storyMarks || []) if (isTrace(r)) dressTrace(W, r);
  return W;
}
