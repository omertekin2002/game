// The perf sweep's fixed camera points on the home island (WP7). Pure (no Three.js), so the realm registry's tests can
// check REALMS.home.views against it (S-018); js/debug/debug.js re-exports it for the in-page suites.
import { yawOf } from '../util.js';

/** the perf sweep's 9 locations (render map §: village spawn, four path points, the highest reachable cell, three arena
 *  interiors 4 m inside the ring on the entrance side) */
export function perfLocations(W) {
  if (W._perfLocs) return W._perfLocs;
  const L = [{ name: 'village', x: W.spawn.x, z: W.spawn.z }];
  for (const k of ['woods', 'peaks', 'shores', 'meadow']) { const pts = W.paths[k], p = pts[Math.round(pts.length * (k === 'meadow' ? 0.85 : 0.55))]; L.push({ name: k, x: p.x, z: p.z }); }
  let best = null;
  const { size, half } = W;
  for (let j = 0; j < size; j += 2) for (let i = 0; i < size; i += 2) { if (W.reach && !W.reach[j * size + i]) continue; const x = i - half + 0.5, z = j - half + 0.5, h = W.hAt(x, z); if (!best || h > best.h) best = { x, z, h }; }
  L.push({ name: 'hilltop', x: best.x, z: best.z });
  for (const id of ['woods', 'peaks', 'shores']) { const a = W.arenas[id], dx = a.outside.x - a.x, dz = a.outside.z - a.z, l = Math.hypot(dx, dz); L.push({ name: 'arena-' + id, x: a.x + (dx / l) * (a.r - 4), z: a.z + (dz / l) * (a.r - 4), arena: id, yaw: yawOf(-dx, -dz) }); }
  return (W._perfLocs = L);
}
