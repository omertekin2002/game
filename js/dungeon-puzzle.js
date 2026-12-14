// The dungeon puzzle rules (S-052, ENGINE F23 part 1; docs/roadmap/bible/dungeons.md#entities, #state): what a door, a
// small key and a plate do, from the save (S.dungeons[id], R12 of docs/roadmap/steps/M05-M08.md) and the live state.
// Pure: no Three.js, DOM or storage, so `bun test` runs it (tests/dungeon-puzzle.test.js). js/dungeon-mod.js calls these
// every step and draws the result; the conditions themselves are S-049's doorOpen (js/realms/dungeon-compile.js).
//  - A door `D` opens on its condition. `plate` / `plates` / `switch` doors (and `always`, a decor door that opens on
//    approach) follow their trigger live; any other condition (`clear`, `lit`, `boss`, `flag`) opens it for good
//    (S.dungeons[id].open[ent] = true). A locked door `L` and the boss door `B` are open only once unlocked (open[ent]).
//  - A small key `k` shows while its condition holds (default `always`) and until it is taken (open[ent] = true: taken
//    for good, so a Continue never offers it twice).
//  - A plate `p` is down while Pip (a circle of r 0.32 m) or a block overlaps its tile centre ± 0.8 m; a hold plate `P`
//    only under a block. Plates are never saved.
import { doorOpen } from './realms/dungeon-compile.js';

export const PLATE_HALF = 0.8, PIP_R = 0.32, KEY_REACH = 0.9, PLATE_DY = 0.5, DOOR_NEAR = 4;
/** the condition kinds that open a door for good (the rest follow their trigger live) */
export const FOR_GOOD = ['clear', 'lit', 'boss', 'flag'];
const LIVE = ['plate', 'plates', 'switch'];
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const kinds = (w) => (w == null ? [] : Array.isArray(w) ? w.flatMap(kinds) : [String(w).split(':')[0]]);

/** S.dungeons[id] (a new empty entry when `make`, else null when there is none) */
export function dstate(S, id, make = false) {
  if (!S) return null;
  const all = isObj(S.dungeons) ? S.dungeons : make ? (S.dungeons = {}) : null;
  if (!all) return null;
  if (isObj(all[id])) return all[id];
  return make ? (all[id] = {}) : null;
}
/** set a for-good mark (`open`, `lit`, `rooms`) on dungeon id's state → true when it is new */
export function mark(S, id, field, key) {
  const D = dstate(S, id, true), m = isObj(D[field]) ? D[field] : (D[field] = {});
  if (m[key] === true) return false;
  m[key] = true;
  return true;
}
/** is entity id opened (or taken) for good? */
export const isOpen = (D, id) => !!(D && isObj(D.open) && D.open[id] === true);

/** does a met condition `when` open its door for good? (no live atom, and at least one for-good one) */
export function forGood(when) {
  const k = kinds(when);
  return k.length > 0 && !k.some((x) => LIVE.includes(x)) && k.some((x) => FOR_GOOD.includes(x));
}

/** the doorOpen query for an entity: live.plate(id) (a plate down now), switches from D.state (S-053), lanterns from
 *  D.lit, live.clear(ent) (the waves beside it cleared), boss = the dungeon done, flags from S.flags */
export function query(D, S, live, ent = null) {
  const st = D && isObj(D.state) ? D.state : {}, lit = D && isObj(D.lit) ? D.lit : {}, F = S && isObj(S.flags) ? S.flags : {};
  return {
    plate: (id) => !!(live && live.plate && live.plate(id)),
    switch: (id) => st[id] === true,
    lit: (id) => lit[id] === true,
    clear: () => !!(live && live.clear ? live.clear(ent) : false),
    boss: () => !!(D && D.done === true),
    flag: (name) => !!F[name],
  };
}

/** should door entity e be open now? near: Pip within DOOR_NEAR m (an `always` door opens on approach) */
export function doorWants(e, D, q, near = false) {
  if (isOpen(D, e.id)) return true;
  if (e.glyph === 'L' || e.glyph === 'B') return false;
  if (e.when == null || e.when === 'always') return !!near;
  return doorOpen(e.when, q);
}

/** is small key entity e out (its condition holds and it is not taken)? */
export function keyShown(e, D, q) {
  return !isOpen(D, e.id) && doorOpen(e.when ?? 'always', q);
}

/** does a circle (cx, cz, r) overlap the square (x, z) ± h? */
export function circleBox(cx, cz, r, x, z, h) {
  const dx = Math.max(Math.abs(cx - x) - h, 0), dz = Math.max(Math.abs(cz - z) - h, 0);
  return dx * dx + dz * dz < r * r;
}
/** is plate entity e down? pip: { x, y, z } or null (a hold plate `P` ignores Pip); blocks: [{ x, z }] (S-053) */
export function plateDown(e, pip, blocks = []) {
  for (const b of blocks) if (Math.abs(b.x - e.x) < PLATE_HALF && Math.abs(b.z - e.z) < PLATE_HALF) return true;
  if (e.glyph !== 'p' || !pip) return false;
  return Math.abs((pip.y ?? e.y) - e.y) < PLATE_DY && circleBox(pip.x, pip.z, PIP_R, e.x, e.z, PLATE_HALF);
}

/** a dungeon's puzzle state for G.debug.dungeon.state(): the save's entry (a copy), the dungeon's opened chests
 *  (S.chests['<id>:<ent>']), and the live doors and plates */
export function snapshot(S, id, live = {}) {
  const D = dstate(S, id), pre = id + ':';
  const chests = {};
  for (const k of Object.keys((S && S.chests) || {})) if (k.startsWith(pre) && S.chests[k]) chests[k.slice(pre.length)] = true;
  return { id, save: D ? structuredClone(D) : {}, chests, doors: { ...(live.doors || {}) }, plates: { ...(live.plates || {}) }, keys: { ...(live.keys || {}) } };
}
