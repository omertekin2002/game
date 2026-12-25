// The realm swap's pure parts (S-021, docs/roadmap/bible/systems.md#realm-swap): where Pip lands, which realm a save or
// the ?realm= debug flag asks for, and what a save stores of the realm Pip is in. No Three.js, no DOM: unit-tested in
// tests/realm-swap.test.js; js/realms/manager.js and js/game.js use them.
import { test as condTest } from '../cond.js';
export { standable, walkableNear, benchFront, rootGateYaw, rootGateDoor, dressKit } from './dress.js';

const num = (v) => (v != null && v !== '' && Number.isFinite(+v) ? +v : null);
/** realm kinds whose save stores the entrance spawn, not Pip's spot (bible: dungeons and Hollows restart at the door) */
export const ENTRANCE_KINDS = new Set(['dungeon', 'hollow']);

/** the realm a save Continues in, when it is not home → { id, spawn, at: { x, z, facing, pitch, y? } | null } or null (home,
 *  no realm, an id this build lacks (S-024's shape-only rule: kept in the save, Pip plays at home), or, without ?debug=1, a
 *  debug realm or one still hidden for this save (its `hiddenTill` does not hold: only a tester's ?realm= has been there, and
 *  its ways out may lead to hidden realms, too): hidden until whole) */
export function savedRealm(S, realms, debugAllowed = false) {
  const r = S && S.realm;
  if (!r || typeof r.id !== 'string' || r.id === 'home' || !Object.hasOwn(realms, r.id)) return null;
  const R = realms[r.id];
  if (!debugAllowed && (R.debug || (R.hidden && !(R.hiddenTill != null && condTest(S, R.hiddenTill))))) return null;
  const spawn = typeof r.spawn === 'string' && r.spawn ? r.spawn : R.arrive;
  const x = num(S.px), z = num(S.pz), y = num(S.py);
  // (a dungeon or Hollow save holds its entrance, not Pip's look: no pitch, so the arrival takes the room camera's)
  const pitch = ENTRANCE_KINDS.has(R.kind) ? null : num(S.pitch) ?? null;
  const at = x != null && z != null ? { x, z, facing: num(S.facing) ?? null, pitch, ...(y != null ? { y } : null) } : null;
  return { id: r.id, spawn, at };
}

/** whose loading painting (ui `load_<id>`) a swap to realm `id` shows: its own; a dungeon's or a Hollow's without one is its land's (art-audio.md 11.3);
 *  over the sea (`how` 'sail', S-081) the Dandelion's; null: the shared one. has(id): is there such a painting? */
export function cardOf(id, realms, has, how) {
  if (how === 'sail') return 'sailing';
  if (has(id)) return id;
  const R = Object.hasOwn(realms, id) ? realms[id] : {};
  return (R.kind === 'hollow' || R.kind === 'dungeon') && R.parent && has(R.parent) ? R.parent : null;
}

/** ?realm=<id>&spawn=<spawnId> (debug loads only) → { id, spawn | null } or null (absent, or not in `realms`) */
export function bootRealm(search, realms) {
  const m = /[?&]realm=([a-z0-9_-]+)/.exec(search || '');
  if (!m || !Object.hasOwn(realms, m[1])) return null;
  const s = /[?&]spawn=([a-z0-9_-]+)/.exec(search);
  return { id: m[1], spawn: s ? s[1] : null };
}

/** what a save writes for Pip in realm R of world W (game.saveData): { realm: { id, spawn }, px, pz } plus facing /
 *  pitch when they are his own. Home stores spawn null; a dungeon or Hollow stores its entrance (R.arrive) and that
 *  spawn's spot; any other realm the spawn Pip last arrived at and his own spot, with his feet's height (py) where there are decks: on the Tower's stair (S-084b) or
 *  under a boardwalk (S-083) x and z do not say which floor he is on */
export function realmSave(R, W, lastSpawn, pos) {
  const id = R ? R.id : 'home';
  if (id === 'home') return { realm: { id, spawn: null }, px: pos.x, pz: pos.z, own: true };
  if (ENTRANCE_KINDS.has(R.kind)) {
    const s = (W.spawns && W.spawns[R.arrive]) || W.spawn;
    return { realm: { id, spawn: R.arrive }, px: s.x, pz: s.z, facing: s.facing ?? Math.PI, own: false };
  }
  const spawn = lastSpawn && W.spawns && Object.hasOwn(W.spawns, lastSpawn) ? lastSpawn : R.arrive;
  return { realm: { id, spawn }, px: pos.x, pz: pos.z, own: true, ...(W.decks && Number.isFinite(pos.y) ? { py: +pos.y.toFixed(2) } : null) };
}
