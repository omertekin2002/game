// Strings of paper lanterns, as data (S-084b, docs/roadmap/bible/atlas-isles.md#brief-duskwick-moth-lantern). Pure: no Three.js, no RNG. A recipe lists its
// strings, what stands along its walks and what hangs by its doors; js/realms/landmarks-view.js draws them, W.lampStrings:
//   cords     [{ a, b, sag }]: a cord from a to b ([x, y, z]) that hangs `sag` m in its middle
//   poles     [{ x, y, z, yaw, h }]: a bent pole h m tall on a deck, its arm out along yaw (0 south): POLE.arm m, the lantern under its end
//   lamps     [{ x, y, z, yaw, s, dim, order, seed }]: a lantern hanging from (x, y, z), s its scale. dim: does it burn on a land whose beacon is dark (one in
//             three does: DIM); order: 0-1, when it comes on once the beacon burns (the strings light down from their top)
//   windows   [{ x, y, z, s }]: a lamplit window, for the glow before it by night
import { hash2, len2 } from '../util.js';

/** one lantern in DIM burns while the land is dim: one of each three neighbours, which one by a hash */
export const DIM = 3;
export const POLE = { h: 2.75, arm: 0.62 };
/** the point k (0-1) of the way along cord c */
export const onCord = (c, k) => [c.a[0] + (c.b[0] - c.a[0]) * k, c.a[1] + (c.b[1] - c.a[1]) * k - 4 * c.sag * k * (1 - k), c.a[2] + (c.b[2] - c.a[2]) * k];
/** does lantern i of a row burn in the dim state? */
export const burnsDim = (i, row) => Math.floor(hash2(Math.floor(i / DIM), row, 84) * DIM) === i % DIM;

/** a lantern record. i: its place in row `row` (what its hashes come from) */
export const lampAt = (p, i, row, o = {}) => ({ x: p[0], y: p[1], z: p[2], yaw: hash2(i, row, 85) * Math.PI * 2, s: 1, dim: burnsDim(i, row), order: 0, seed: hash2(i, row, 86), ...o });
/** lanterns every `every` m along cord c, none within `clear` m of its ends. They come on from a (its top) to b */
export function lampsOn(c, every, row, clear = 1.2) {
  const L = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]), n = Math.max(1, Math.floor((L - 2 * clear) / every) + 1), out = [];
  for (let i = 0; i < n; i++) { const k = (clear + (n > 1 ? (i * (L - 2 * clear)) / (n - 1) : (L - 2 * clear) / 2)) / L; out.push(lampAt(onCord(c, k), i, row, { order: k * 0.8 })); }
  return out;
}
/** poles along deck b, one every `every` m, the first `first` m from its start, by turns on its left and right rail line; where no rail stands (a plank goes
 *  off there) it steps along up to 2.5 m, else it goes to the other side. taken: [[x, z, r]] keep off → [{ x, y, z, yaw, h }] */
export function polesAlong(b, every, first, taken = []) {
  const out = [], railed = (x, z) => b.deck.rails.some((r) => { const L = len2(r.bx - r.ax, r.bz - r.az), ux = (r.bx - r.ax) / L, uz = (r.bz - r.az) / L, t = (x - r.ax) * ux + (z - r.az) * uz; return t > 0.25 && t < L - 0.25 && Math.abs((x - r.ax) * uz - (z - r.az) * ux) < 0.2; });
  for (let d = first, i = 0; d < b.len - 1; d += every, i++) {
    let at = null;
    for (const side of [i % 2 ? 1 : -1, i % 2 ? -1 : 1]) for (const o of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5]) {
      if (at || d + o < 0.5 || d + o > b.len - 0.5) continue;
      const nx = -b.dz * side, nz = b.dx * side, x = b.ax + b.dx * (d + o) + nx * (b.w / 2 - 0.08), z = b.az + b.dz * (d + o) + nz * (b.w / 2 - 0.08);
      if (railed(x, z) && !taken.some(([tx, tz, r]) => len2(tx - x, tz - z) < r)) at = { x, y: b.h0, z, yaw: Math.atan2(-nx, -nz), h: POLE.h };
    }
    if (at) out.push(at);
  }
  return out;
}
/** where pole p's lantern hangs from */
export const poleTip = (p) => [p.x + Math.sin(p.yaw) * POLE.arm, p.y + p.h - 0.12, p.z + Math.cos(p.yaw) * POLE.arm];
/** where a cord is tied to pole p */
export const poleTop = (p) => [p.x + Math.sin(p.yaw) * 0.12, p.y + p.h + 0.02, p.z + Math.cos(p.yaw) * 0.12];
