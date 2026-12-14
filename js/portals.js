// Portals at runtime (S-026; docs/roadmap/bible/systems.md#portals): whether a portal record (W.portals) is offered, and
// the debug overrides G.debug.portals sets. Pure: no Three.js, DOM or storage, so `bun test` covers it. Targeting
// (js/targeting.js) offers the `use` portals, the realm manager (js/realms/manager.js) checks the walk-in ones each fixed
// step and reports first sight; js/portals-mod.js wires both into the game.
//
// portalState(p, S, ctx) → 'hidden' | 'locked' | 'open':
//   hidden  p.needs fails (cond.test), or p's destination realm is not in REALMS, or it is `hidden` there (a realm
//           nobody may enter yet: "Hidden until whole"); G.debug.portals.showHidden(true) lifts the last rule on ?debug=1
//           loads. A hidden portal leaves what it stands on as shipped (the well still Peeks, a door still Knocks). A portal
//           marked `debug` (one inside a debug realm, such as the test dungeon's way out, S-050) may lead to a hidden
//           realm: only a ?debug=1 load ever stands next to it
//   locked  p.locked is set and p.locked.needs fails: offered, and Use says p.locked.say
//   open    otherwise: Use (how 'use') or walking in (how 'walk' / 'climb') takes Pip through
// A forced portal (G.debug.portals.force(id, to?), page session only, never saved) has its needs lifted, and the hidden-
// realm rule with it (forcing is the debug way to reach a hidden realm such as the sandbox); `to` replaces its
// destination. portalDest(p) is where a portal leads, force included.
import { test as condTest } from './cond.js';
import { REALMS } from './realms/index.js';

/** walk-in portals wait this long (s) after Pip arrives anywhere, so he is never bounced back */
export const WALK_HOLD = 1.0;
/** a portal is "seen" (EV.PORTAL_SEEN) within this many metres (XZ) of Pip and in the view frustum */
export const SEEN_R = 40;

const forced = new Map();   // portal id → { to: { realm, spawn } | null }
let hiddenShown = false;

/** where portal p leads ({ realm, spawn }), a debug force's destination included */
export function portalDest(p) {
  const f = forced.get(p.id);
  return (f && f.to) || p.to;
}

/** is realm id one a portal may lead to now (in REALMS, and not hidden unless shown or forced)? */
function realmOpen(id, force) {
  const R = id && Object.hasOwn(REALMS, id) ? REALMS[id] : null;
  return !!R && (!R.hidden || force || hiddenShown);
}

/** portal p for save S (ctx: cond.js's { realm, region, hour }) → 'hidden' | 'locked' | 'open' */
export function portalState(p, S, ctx = {}) {
  const force = forced.has(p.id);
  if (!force && !condTest(S, p.needs, ctx)) return 'hidden';
  const to = portalDest(p);
  if (!to || !realmOpen(to.realm, force || p.debug === true)) return 'hidden';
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
