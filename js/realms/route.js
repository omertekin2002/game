// The way on foot from realm to realm (S-067): through the houses and dungeons one inside the other, by their doors and stairs. From the
// village to Under the Roots it is the root door, then the stair in the Nook; back out of there, the lift or the stair, then the root door.
// The objective line, the compass and the journal point at the next of them while a quest's step is somewhere else (js/quests.js stepPos).
// Pure: no Three.js, DOM or storage.
//  nextRealm(from, to) → the realm to go through next, or null when no such way joins them (another isle: nobody walks there)
//  wayTo(W, S, to, pos) → { x, z } of the open portal of world W that leads there next (the nearest one to pos), or null
import { REALMS } from './index.js';
import { DUNGEON_DATA } from './recipes/dungeon.js';
import { INTERIOR_DATA } from './recipes/interior.js';
import { portalDest, portalState } from '../portals.js';

/** realm `id` and all it lies within, inside first: under_roots, nook, home. A dungeon or a house has its way out in its data; an isle has none */
function within(id) {
  const out = [];
  for (let r = id; r && !out.includes(r);) {
    out.push(r);
    const R = Object.hasOwn(REALMS, r) ? REALMS[r] : null, data = R && R.kind !== 'overworld' ? { ...DUNGEON_DATA, ...INTERIOR_DATA }[R.data] : null;
    r = data ? (data.exit && data.exit.realm) || data.parent : null;
  }
  return out;
}
export function nextRealm(from, to) {
  const a = within(from), b = within(to), i = b.indexOf(from);
  if (from === to) return null;
  if (i > 0) return b[i - 1];                                        // further in
  return a.length > 1 && a.some((r) => b.includes(r)) ? a[1] : null;   // out first
}
export function wayTo(W, S, to, pos = null) {
  const from = (W && W.realm) || 'home', next = nextRealm(from, to);
  if (!next) return null;
  const d = (p) => (pos ? Math.hypot(p.x - pos.x, p.z - pos.z) : 0);
  const list = (W.portals || []).filter((p) => { const t = portalDest(p); return t && t.realm === next && portalState(p, S, { realm: from }) === 'open'; });
  const p = list.sort((a, b) => d(a) - d(b))[0];
  return p ? { x: p.x, z: p.z } : null;
}
