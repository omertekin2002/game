// Portals at runtime (S-026; docs/roadmap/bible/systems.md#portals): whether a portal record (W.portals) is offered, and
// the debug overrides G.debug.portals sets. Pure: no Three.js, DOM or storage, so `bun test` covers it. Targeting
// (js/targeting.js) offers the `use` portals, the realm manager (js/realms/manager.js) checks the walk-in ones each fixed
// step and reports first sight; js/portals-mod.js wires both into the game.
//
// portalState(p, S, ctx) → 'hidden' | 'locked' | 'open':
//   hidden  p.needs fails (cond.test), or p's destination realm is not in REALMS, or it is `hidden` there (a realm
//           nobody may enter yet: "Hidden until whole"); G.debug.portals.showHidden(true) lifts the last rule on ?debug=1
//           loads. A realm with `hiddenTill` (a condition: Pip's Nook, S-056a) counts as hidden only until it holds for the
//           save. A hidden portal leaves what it stands on as shipped (the well still Peeks, a door still Knocks). A portal
//           marked `debug` (one inside a debug realm, such as the test dungeon's way out, S-050) may lead to a hidden
//           realm: only a ?debug=1 load ever stands next to it. The same goes for every portal while Pip is in a realm
//           that is itself still hidden for this save (?realm=under_roots before Wenna wakes): a tester gets out again
//   locked  p.locked is set and p.locked.needs fails: offered, and Use says p.locked.say
//   open    otherwise: Use (how 'use') or walking in (how 'walk' / 'climb') takes Pip through; how 'sail' (S-068b, a
//           jetty's mooring post) leads to no realm of its own: Use opens the sea chart, whatever lies in the fog
// A forced portal (G.debug.portals.force(id, to?), page session only, never saved) has its needs lifted, and the hidden-
// realm rule with it (forcing is the debug way to reach a hidden realm such as the sandbox); `to` replaces its
// destination. portalDest(p) is where a portal leads, force included.
// House doors (S-054). A portal record with `door` set is a door: `door: <n>` one of home's house doors (its index in
// DOOR_LINES, on the W.interact record as `n`), `door: true` any other (a debug realm's house front, an interior's way
// out). DOOR_PORTALS maps a house door's index to its portal (the active world's records, filled on every world by
// js/portals-mod.js). A house door stays a door until its portal is offered: then the first Use still says its shipped
// line and sets flag seen:door:<n>, and from then on the portal stands there (js/targeting.js, js/interact.js). Going
// through a door swaps realms with how 'door', and an interior's way out leads back to the door Pip came in by.
import { test as condTest } from './cond.js';
import { REALMS } from './realms/index.js';

/** walk-in portals wait this long (s) after Pip arrives anywhere, so he is never bounced back */
export const WALK_HOLD = 1.0;
/** a portal is "seen" (EV.PORTAL_SEEN) within this many metres (XZ) of Pip and in the view frustum */
export const SEEN_R = 40;

const forced = new Map();   // portal id → { to: { realm, spawn } | null }
let hiddenShown = false;

/** house door index → its portal record (see the header) */
export const DOOR_PORTALS = {};
/** DOOR_PORTALS from world W's portal records */
export function fillDoorPortals(W) {
  for (const n of Object.keys(DOOR_PORTALS)) delete DOOR_PORTALS[n];
  for (const p of (W && W.portals) || []) if (Number.isInteger(p.door)) DOOR_PORTALS[p.door] = p;
}
/** the flag a house door sets once its line was heard with its portal offered */
export const doorSeen = (n) => 'seen:door:' + n;
/** house door `it`'s portal when it is offered now, else null (the door is as shipped) */
export function doorPortal(it, S, ctx) {
  const p = it.n != null && Object.hasOwn(DOOR_PORTALS, it.n) ? DOOR_PORTALS[it.n] : null;
  return p && S && portalState(p, S, ctx) !== 'hidden' ? p : null;
}

/** where portal p leads ({ realm, spawn }; null for a jetty's), a debug force's destination included */
export function portalDest(p) {
  const f = forced.get(p.id);
  return (f && f.to) || p.to;
}

/** is realm id one a portal may lead to now (in REALMS, and not hidden unless shown, forced or its hiddenTill holds)? */
function realmOpen(id, force, S, ctx) {
  const R = id && Object.hasOwn(REALMS, id) ? REALMS[id] : null;
  return !!R && (!R.hidden || force || hiddenShown || (R.hiddenTill != null && condTest(S, R.hiddenTill, ctx)));
}

/** is Pip in a realm that is still hidden for save S (js/realms/place.js savedRealm: only a debug load gets him there)? Not a debug
 *  realm: its own ways out are marked */
function astray(S, ctx) {
  const id = ctx.realm || (S && S.realm && S.realm.id), R = id && Object.hasOwn(REALMS, id) ? REALMS[id] : null;
  return !!R && !!R.hidden && !R.debug && !realmOpen(id, false, S, ctx);
}
/** portal p for save S (ctx: cond.js's { realm, region, hour }) → 'hidden' | 'locked' | 'open' */
export function portalState(p, S, ctx = {}) {
  const force = forced.has(p.id);
  if (!force && !condTest(S, p.needs, ctx)) return 'hidden';
  const to = portalDest(p);
  if (p.how !== 'sail' && (!to || !realmOpen(to.realm, force || p.debug === true || astray(S, ctx), S, ctx))) return 'hidden';
  if (p.locked && !condTest(S, p.locked.needs, ctx)) return 'locked';
  return 'open';
}

/** G.debug.portals.force: lift portal `id`'s needs (and the hidden-realm rule) and, with `to`, send it there instead */
export function forcePortal(id, to = null) {
  forced.set(id, { to: to && typeof to.realm === 'string' ? { realm: to.realm, spawn: to.spawn ?? null } : null });
}
/** undo forcePortal(id); no id: every force */
export function unforcePortal(id) {
  if (id == null) forced.clear();
  else forced.delete(id);
}
export const isForced = (id) => forced.has(id);
/** G.debug.portals.showHidden (debug loads only: the caller checks): offer portals into hidden realms */
export function showHiddenPortals(on) { hiddenShown = !!on; return hiddenShown; }
export const hiddenPortalsShown = () => hiddenShown;
