// Steps along the ground for the archetypes that choose where to go (the kiter's retreat, S-041; the Coco Clonk's hops,
// S-089): what a walking critter may step onto, and which way is free.
import { G } from '../core.js';
import { walksPast } from '../phys.js';

const LEDGE = 0.6;              // a step never drops (or climbs) more than this (m), or this much a metre
const FAN = [0, 0.5, -0.5, 1.05, -1.05];   // bearings tried, off the wanted one (rad; ±60°)
const _near = [];

/** a free step of L m for e toward bearing a: walkable land above the water line, no ledge, no arena (e.canGo), clear of
 *  every body collider it cannot walk under */
export function freeAhead(W, e, a, L = e.r + 0.5) {
  const x = e.pos.x + Math.sin(a) * L, z = e.pos.z + Math.cos(a) * L;
  if (!W.walkable(x, z) || W.hAt(x, z) < 0.05 || !e.canGo(x, z)) return false;
  if (Math.abs(W.ground(x, z) - e.pos.y) > LEDGE * Math.max(1, L)) return false;
  W.nearColliders(x, z, e.r + 1.5, _near);
  for (const c of _near) if (c.body !== false && !walksPast(c, e.pos.y) && W.colliderDist(c, x, z) < e.r) return false;
  return true;
}
/** the free bearing nearest a, within ±60° of it (every `step` m of L m must be free), or null */
export function freeBearing(e, a, L = e.r + 0.5, step = L) {
  const W = G.world;
  for (const off of FAN) {
    let ok = true;
    for (let l = Math.min(step, L); ok; l = Math.min(L, l + step)) { ok = freeAhead(W, e, a + off, l); if (l >= L) break; }
    if (ok) return a + off;
  }
  return null;
}
