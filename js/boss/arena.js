// A boss arena's shape (S-061a). Round: home's three { x, z, r, h, entAng, outside }. A hall: a dungeon room's floor between its
// own solid walls, { shape: 'rect', x0, z0, x1, z1, x, z, r, h, entAng, outside, door, doors, room, plates } (js/realms/recipes/dungeon.js
// bossHall): x, z the boss's spot, r half the shorter side (what a round arena's rules read), door the way in { id, x, z, nx, nz }
// (nx, nz: into the hall), doors every door of it [{ x, z }], room the room's id, plates its pit-plates [{ id, x, z }]. Pure: no imports.

/** how far past the middle of its doorway Pip has come when a hall's fight starts: the middle of the second tile in (m) */
export const HALL_IN = 4;
export const isHall = (a) => !!a && a.shape === 'rect';

/** keep p (x, z) at least m metres off hall a's walls → the walls it was over: 1 (an x wall) + 2 (a z wall), 0 for none */
export function holdIn(a, p, m) {
  const x = Math.min(a.x1 - m, Math.max(a.x0 + m, p.x)), z = Math.min(a.z1 - m, Math.max(a.z0 + m, p.z));
  const hit = (x !== p.x ? 1 : 0) + (z !== p.z ? 2 : 0);
  p.x = x; p.z = z;
  return hit;
}
/** along unit (dx, dz) from (x, z), the distance to the first wall of hall a, m metres off it (0 when it is there already) */
export function wallAhead(a, x, z, dx, dz, m = 0) {
  const tx = dx > 1e-9 ? (a.x1 - m - x) / dx : dx < -1e-9 ? (a.x0 + m - x) / dx : Infinity;
  const tz = dz > 1e-9 ? (a.z1 - m - z) / dz : dz < -1e-9 ? (a.z0 + m - z) / dz : Infinity;
  return Math.max(0, Math.min(tx, tz));
}
/** has Pip at (x, z) come far enough into arena a for its fight to start? A round one: 2.5 m inside its ring */
export function entered(a, x, z) {
  if (!isHall(a)) return Math.sqrt((x - a.x) ** 2 + (z - a.z) ** 2) < a.r - 2.5;
  return x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1 && (!a.door || (x - a.door.x) * a.door.nx + (z - a.door.z) * a.door.nz >= HALL_IN);
}

/** where a ball of radius m at (x, z) goes when it is knocked `len` metres along yaw `ang` in hall a: straight, off each wall as a
 *  mirror sends it, and into the first pit-plate whose centre it comes within `reach` of → { pts: [[x, z], …], len (m, all told),
 *  plate (or null) }. The arrow on the floor and the knock itself both use it */
export function knockPath(a, x, z, ang, len, m, reach) {
  const p = { x, z };
  holdIn(a, p, m);
  let dx = Math.sin(ang), dz = Math.cos(ang), left = len, run = 0;
  const pts = [[p.x, p.z]];
  for (let n = 0; n < 8 && left > 1e-6; n++) {
    const wall = wallAhead(a, p.x, p.z, dx, dz, m), step = Math.min(left, wall);
    let plate = null, at = step;
    for (const q of a.plates || []) {
      const ox = p.x - q.x, oz = p.z - q.z, b = ox * dx + oz * dz, c = ox * ox + oz * oz - reach * reach, d = b * b - c;
      const t = c <= 0 ? 0 : d > 0 && b < 0 ? -b - Math.sqrt(d) : Infinity;
      if (t <= at) { plate = q; at = t; }
    }
    p.x += dx * at; p.z += dz * at; run += at; left -= at;
    if (at > 1e-6 || plate) pts.push([p.x, p.z]);
    if (plate) return { pts, len: run, plate };
    if (step < wall || left <= 1e-6) break;
    // (both walls at once in a corner: straight back)
    const ix = Math.abs(p.x + dx * 1e-3 - Math.min(a.x1 - m, Math.max(a.x0 + m, p.x + dx * 1e-3))) > 1e-9, iz = Math.abs(p.z + dz * 1e-3 - Math.min(a.z1 - m, Math.max(a.z0 + m, p.z + dz * 1e-3))) > 1e-9;
    if (ix) dx = -dx;
    if (iz) dz = -dz;
  }
  return { pts, len: run, plate: null };
}
/** the point `d` metres along knockPath's pts → out { x, z, dx, dz } (dx, dz: the way it is going there) */
export function alongPath(pts, d, out = {}) {
  out.x = pts[0][0]; out.z = pts[0][1]; out.dx = 0; out.dz = 1;
  for (let i = 1; i < pts.length; i++) {
    const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], l = Math.sqrt((x1 - x0) ** 2 + (z1 - z0) ** 2);
    if (l < 1e-9) continue;
    const k = Math.min(1, d / l);
    out.dx = (x1 - x0) / l; out.dz = (z1 - z0) / l; out.x = x0 + (x1 - x0) * k; out.z = z0 + (z1 - z0) * k;
    if (d <= l) break;
    d -= l;
  }
  return out;
}
