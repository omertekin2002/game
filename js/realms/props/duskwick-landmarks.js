// Duskwick's other landmarks and the houses of Wickhaven (S-084b, docs/roadmap/bible/atlas-isles.md#duskwick-landmarks, #duskwick-kit; the Tower has a
// file of its own, duskwick-tower.js). Code-built models in metres standing on the origin, their front +z; ART BRIEFs in atlas-isles.md, GLB slots in
// assets/manifest.js. js/props.js makes each a prop type beside those of duskwick.js; js/realms/recipes/lagoon.js puts them on the land.
//   duskwick_wick_mast    three lashed driftwood poles with crossbars and a rope ladder, a brass moth for a vane (MAST: where its strings are tied)
//   duskwick_chimney      a stack of basalt columns with a vent in its top, drawn round the terrain's own (CHIMNEY: its foot and height at scale 1)
//   duskwick_old_fan      the frame of the great sea fan: its trunk and twelve branches; FAN_CARDS: where its six painted cards hang
//   duskwick_stilt_house  a Wickling cabin: thatch with two feelers, a round teal door, round windows that shine at night
//   duskwick_long_house   Granny Wick's: two storeys, a round end with a great window, book-painted shutters, a loft with a crooked chimney
//   not prop types (js/realms/landmarks-view.js draws them): mothLantern(), vaultDoor(); longHouseDoor(), the Long House's door as it stands open (js/lamps-mod.js)
// No assets.js here: the world worker loads this file through props.js.
import * as THREE from 'three';
import { GB } from '../../toon.js';
import { clamp, hash2, inSteps, lerp, TAU } from '../../util.js';
import { DUSK, limb, mix } from './duskwick.js';
import { Faces, towerModel } from './duskwick-tower.js';

// (the bible's planks and thatch, laid a step deeper: the sun and the tone mapping pale them)
const TOWN = { plank: 0xb98a5e, plankLo: 0x85593b, thatch: 0xd2a45a, thatchLo: 0x976b33, straw: 0xe3bd74, dun: 0xbb8a45, trim: 0x2b2238, door: 0x3fa79a, shutter: 0xb55d4c, glow: 0xf2b45a, rope: 0xc9b48a, drift: 0xbd9f72, driftLo: 0x7a5d40, paper: 0xf6e6c4 };
/** half a moth with its wings spread: the painted ones, the mast's vane */
const MOTH = [[0, 0.05], [0.22, 0.24], [0.5, 0.26], [0.42, 0.06], [0.3, -0.02], [0.34, -0.18], [0.16, -0.2], [0, -0.1]];
const v2 = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));

// ---------------------------------------------------------------- the Wick Mast
/** its height, and where a string of lanterns is tied: at the top, `y` up and `r` out from the axis */
export const MAST = { h: 16, tie: { y: 14.5, r: 0.85 }, bars: [[3.2, 5.0, 0.35], [8.0, 4.2, 1.35], [11.8, 3.2, -0.5]], lamp: [0, 13.72, 0.0] };
function wickMast() {
  const b = new GB(), wood = (seed) => (x, y, z, nx) => mix(mix(TOWN.driftLo, 0xc9a877, clamp(0.5 + 0.28 * Math.sin(y * 0.8 + seed) + 0.25 * nx + 0.12 * Math.sin(y * 6 + x * 9), 0, 1)), 0xdcc49a, y > 10 ? 0.3 : 0);
  const band = (r, y, h, color, o = {}) => b.cyl(r, r, h, color, { y, seg: 10, open: true, outline: false, ...o });
  // three poles from a wide foot to one bundle, each with a bend of its own
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5, H = [15.2, 14.4, 13.4][i], P = [];
    for (const [k, r, t] of [[0, 0.72, 0], [0.12, 0.56, 0.08], [0.3, 0.36, 0.22], [0.52, 0.27, 0.45], [0.75, 0.22, 0.65], [1, 0.2 + 0.08 * i, 0.75]]) P.push([Math.sin(a + t) * r + 0.06 * Math.sin(k * 9 + i * 2), k * H - (k ? 0 : 0.3), Math.cos(a + t) * r]);
    b.add(limb(P, [0.31, 0.29, 0.25, 0.22, 0.18, 0.08], 7, { wob: 0.07, turn: i }), 0, { colorFn: wood(i * 2) });
    b.add(limb([[P[2][0], P[2][1] + i * 1.3, P[2][2]], [P[2][0] * 2.3, P[2][1] + 0.4 + i * 1.3, P[2][2] * 2.3]], [0.09, 0.035], 4, { open: true }), 0, { colorFn: wood(i) });   // a broken branch
  }
  // the crossbars, each a little out of true, and the lashings
  for (const [y, w, ry] of MAST.bars) {
    const c = Math.cos(ry), s = Math.sin(ry), tilt = 0.05 * Math.sin(y);
    b.add(limb([[-c * w / 2, y - tilt * w / 2, s * w / 2], [0, y + 0.05, 0], [c * w / 2, y + tilt * w / 2, -s * w / 2]], [0.1, 0.15, 0.09], 6, { wob: 0.08 }), 0, { colorFn: wood(y) });
    for (const e of [-1, 1]) b.cyl(0.14, 0.14, 0.14, 0xe0cfa8, { x: e * c * w * 0.44, y: y + e * tilt * w * 0.44, z: -e * s * w * 0.44, rz: Math.PI / 2, ry, order: 'YXZ', seg: 6, open: true, outline: false });
  }
  for (const [y, r] of [[1.0, 0.86], [3.2, 0.64], [5.6, 0.54], [8.0, 0.5], [11.8, 0.42], [13.1, 0.36]]) for (const [d, e] of [[-0.12, 0], [0, 0.03], [0.12, 0]]) band(r + e, y + d, 0.11, d ? TOWN.rope : 0xe6d7b4, { rx: 0.03 });
  // a hoop like a maypole's to tie the strings to, on three spokes of rope, and over all a brass moth for a vane
  b.torus(MAST.tie.r, 0.06, TOWN.shutter, { y: MAST.tie.y, rx: Math.PI / 2, rs: 5, ts: 16 });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; b.cyl(0.025, 0.025, 0.95, TOWN.rope, { x: Math.sin(a) * 0.42, z: Math.cos(a) * 0.42, y: MAST.tie.y + 0.3, rx: -0.95, ry: a, order: 'YXZ', seg: 3, open: true, outline: false }); }
  b.cyl(0.035, 0.05, 1.0, DUSK.brassDark, { y: 15.2, seg: 5 });
  for (const e of [-1, 1]) b.add(new THREE.ExtrudeGeometry(v2(MOTH.map(([x, y]) => [x * e * 1.5, y * 1.5])), { depth: 0.04, bevelEnabled: false }).translate(0, 15.62, -0.02), 0, { ry: 0.35, colorFn: (x, y) => mix(DUSK.brassDark, 0xe2c078, clamp((y - 15.35) / 0.5, 0, 1)) });
  b.capsule(0.07, 0.3, DUSK.brass, { y: 15.62, seg: 6 });
  // the rope ladder up its north side (behind), eight rungs to the first crossbar
  const n = 8, lz = (y) => -1.12 + y * 0.14;
  for (const e of [-0.26, 0.26]) b.tube([[e, 0.02, lz(0)], [e * 1.06, 1.1, lz(1.1) - 0.04], [e, 2.2, lz(2.2)], [e * 0.9, 3.2, lz(3.2)]], 0.032, TOWN.rope, { tseg: 6, rs: 3, outline: false });
  for (let i = 0; i < n; i++) { const y = 0.3 + (i / n) * 2.9; b.cyl(0.036, 0.036, 0.62, 0xa08a68, { y, z: lz(y) - 0.02, rz: Math.PI / 2 + 0.05 * Math.sin(i * 2.2), seg: 4, outline: false }); }
  return b.build();
}

// ---------------------------------------------------------------- the Three Chimneys
/** a chimney at scale 1: the radius of its foot and top and its height to the vent (its rim stands higher); core: how far out its columns stand so close
 *  that nobody gets in between; lean: how much higher than its middle a column's top stands at its highest corner, for each metre of its radius */
export const CHIMNEY = { foot: 7.1, r: 5, h: 18, core: 6.7, lean: 0.42 };
const chance = (i, k) => hash2(i, k, 61);
/** its columns at scale 1: [x, z, radius, height, its number]. Hexagons packed round a vent, stepping down outward, and five low ones (80 on) at their foot. The
 *  ground's own stack stands inside: level at h out to 4.1 m, then down 7.5 m a metre; no column is lower than what it covers */
export const COLUMNS = (() => {
  const out = [], R = 1.42, core = (r) => 18 - 7.5 * Math.max(0, r - 4.1);
  for (let q = -5; q <= 5; q++) for (let p = -5; p <= 5; p++) {
    const x = (p + (q % 2 ? 0.5 : 0)) * R * Math.sqrt(3), z = q * R * 1.5, d = Math.hypot(x, z), j = chance(p + 9, q + 40);
    if (d < 1 || d > 6.9) continue;   // (the middle one is the vent)
    out.push([x, z, R * 1.01, Math.max(core(Math.max(0, d - 1.0)) + 0.15, d < 2.8 ? 18.1 : 0) + (d < 4.7 ? 2.3 * j : d < 5.6 ? 0.3 + 1.6 * j : 0.8 + 4.6 * j * j), out.length + 1]);
  }
  for (let k = 0; k < 5; k++) { const a = k * 1.27 + 0.2, r = 7.2 + 0.7 * chance(k, 1); out.push([Math.sin(a) * r, Math.cos(a) * r, 0.95, 0.9 + 3.2 * chance(k, 2), 80 + k]); }
  return out;
})();
/** what of a chimney stands in the way where it is put (addProp's `collider`): one circle for its middle, one round each column that reaches out of that and more
 *  than a step (0.3 m) up from the ground there, and round all of these a wall of boxes that turns only one way, `back` m behind the lines that touch them: he
 *  slides past, and does not catch in a corner between two columns. ground(x, z): the land's height */
export function chimneySolid(x, z, s, rot, stretch, ground) {
  const c = Math.cos(rot), n = Math.sin(rot), stand = [], back = 0.15, thick = 0.7;
  for (const [u, v, r, y] of COLUMNS) {
    if (Math.hypot(u, v) + r <= CHIMNEY.core) continue;
    const h = y + CHIMNEY.lean * r, px = x + (u * c + v * n) * s, pz = z + (v * c - u * n) * s;
    let low = ground(px, pz);
    for (let k = 0; k < 6; k++) low = Math.min(low, ground(px + Math.sin((k * TAU) / 6) * r * s, pz + Math.cos((k * TAU) / 6) * r * s));
    if (h * s * stretch - low > 0.3) stand.push({ x: u, z: v, r, h });
  }
  // the line that touches a and b on the outside: its way `to`, and out from it (nx, nz)
  const line = (a, b) => { const to = Math.atan2(b.x - a.x, b.z - a.z) - Math.asin((a.r - b.r) / Math.hypot(b.x - a.x, b.z - a.z)); return { to, nx: -Math.cos(to), nz: Math.sin(to) }; };
  const ring = stand.slice().sort((a, b) => Math.atan2(a.x, a.z) - Math.atan2(b.x, b.z));
  for (let i = 0, calm = 0; calm < ring.length; i = (i + 1) % ring.length) {   // a column behind the line of its neighbours is no corner of the wall
    const a = ring[(i + ring.length - 1) % ring.length], q = ring[i], b = ring[(i + 1) % ring.length], l = line(a, b);
    if ((q.x - a.x) * l.nx + (q.z - a.z) * l.nz + q.r <= a.r) { ring.splice(i, 1); i -= 2; if (i < -1) i += ring.length; calm = 0; } else calm++;
  }
  const walls = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length], { to, nx, nz } = line(a, b), ax = a.x + nx * a.r, az = a.z + nz * a.r, bx = b.x + nx * b.r, bz = b.z + nz * b.r;
    return { x: (ax + bx) / 2 - nx * (back + thick), z: (az + bz) / 2 - nz * (back + thick), hx: thick, hz: Math.hypot(bx - ax, bz - az) / 2, rot: to, h: Math.min(a.h, b.h) };
  });
  return { r: Math.max(...stand.map((q) => Math.hypot(q.x, q.z) + q.r)), h: CHIMNEY.h, parts: [{ r: CHIMNEY.core, h: CHIMNEY.h }, ...stand, ...walls] };
}
/** the columns, with the gold bands of the land's own cliffs through them */
function chimney() {
  const F = new Faces(), hull = [], H = chance;
  const SIDE = [0x5b5168, 0x453d52, 0x6a6078], BANDS = [3.4, 7.6, 11.2, 15.2];
  const hex = (x, z, r, y, i, low, foot = -1.2) => {   // low, foot: its sides are drawn from there up, the ones toward the middle and the outer ones: below that others hide them
    const V = Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * TAU; return [x + Math.sin(a) * r, z + Math.cos(a) * r]; }), top = (k) => y + CHIMNEY.lean * r * Math.sin(k * 1.05 + i * 1.7), tone = H(i, 4), lip = tone > 0.5 ? 0x94889f : 0x7d718c;
    const band = BANDS.filter((q) => q < y - 1.4).pop() ?? null, g0 = band === null ? 0 : band + 0.7 * (H(i, 8) - 0.5), gh = 0.2 + 0.22 * H(i, 9);
    for (let k = 0; k < 6; k++) {
      const [xa, za] = V[k], [xb, zb] = V[(k + 1) % 6], out = Math.hypot(xa + xb, za + zb) > Math.hypot(x, z) * 2, f = mix(SIDE[k % 3], 0x3b3540, 0.45 * tone), ta = top(k), tb = top((k + 1) % 6), up = mix(f, 0xa297b2, 0.22 + 0.3 * tone);
      const q = (ya, yb, yc, yd, c0, c1) => F.q([xa, ya, za], [xb, yb, zb], [xb, yc, zb], [xa, yd, za], c0, c1);
      if (!out) { if (y > low) q(low, low, tb, ta, 0x2c2734, f); continue; }
      if (band === null || g0 < foot) { q(foot, foot, tb, ta, foot > 0 ? mix(f, 0x24212a, 0.5) : 0x1c1a20, up); continue; }
      q(foot, foot, g0 + 0.12, g0, foot > 0 ? mix(f, 0x24212a, 0.5) : 0x1c1a20, mix(f, 0x24212a, 0.15));
      q(g0, g0 + 0.12, g0 + gh + 0.1, g0 + gh, 0xc58d3c, DUSK.gold);
      q(g0 + gh, g0 + gh + 0.1, tb, ta, f, up);
    }
    for (let k = 1; k < 5; k++) F.t([V[0][0], top(0), V[0][1]], [V[k][0], top(k), V[k][1]], [V[k + 1][0], top(k + 1), V[k + 1][1]], lip, mix(lip, 0xb5aac2, 0.4), lip);
    if (Math.hypot(x, z) > 2.5) hull.push(new THREE.CylinderGeometry(r, r, y + 1.2, 6, 1, true).translate(x, (y - 1.2) / 2, z));
  };
  for (const [x, z, r, y, i] of COLUMNS) { const d = Math.hypot(x, z); if (i < 80) hex(x, z, r, y, i, d < 5 ? 16.5 : Math.max(-1, y - 9), d < 2.8 ? 16.5 : d < 4.7 ? 9 : -1.2); else hex(x, z, r, y, i, -1); }
  const b = new GB();
  // a little green has found its way up it, as on the cliffs
  for (let k = 0; k < 7; k++) { const a = k * 2.4 + 0.5, r = 5.4 + 0.5 * H(k, 3), y = 2.5 + 11 * H(k, 5) * (k % 2 ? 1 : 0.4); for (const s of [-1, 0, 1]) { const e = a + s * 0.14, w = 0.42; F.t([Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(e - 0.05) * (r + 0.7), y - 0.5 + 0.25 * s * s, Math.cos(e - 0.05) * (r + 0.7)], [Math.sin(e + 0.05) * (r + 0.62), y - 0.5 + 0.25 * s * s + w, Math.cos(e + 0.05) * (r + 0.62)], 0x2f7f78, 0x3fa79a, 0x5cc0a8); } }
  F.into(b);
  b.ol.push(...hull);
  return b.build();
}

// ---------------------------------------------------------------- the Old Fan
/** the six painted cards on its frame: [x, y] of a card's foot, its size (m), its turn (rad, + to the left) and how far before (+) or behind the frame.
 *  A card is square, its coral's foot at the middle of its lower edge, its crown 0.81 of its size above that */
export const FAN_CARDS = [[0, 1.8, 12.9, 0.0, -0.22], [-1.2, 3.8, 8.9, 0.4, 0.16], [1.2, 3.7, 9.1, -0.42, 0.14], [-0.5, 7.2, 9.5, 0.13, 0.34], [0.8, 7.8, 9.2, -0.15, -0.42], [0.15, 1.5, 8.6, 0.03, 0.5]];
function oldFan() {
  const b = new GB(), col = (x, y, z, nx, ny, nz) => mix(mix(0xa8462f, 0xd9604a, clamp(y / 5, 0, 1)), mix(0xee7a64, 0xf6a08c, clamp((Math.hypot(x, y - 1) - 6) / 4, 0, 1)), clamp((Math.hypot(x, y) - 2.5) / 5, 0, 1) * 0.9 + 0.08 * nz);
  // the stalk: a fluted trunk on a foot of old coral rock
  b.add(limb([[0.1, -0.5, 0], [0, 0.5, 0], [0.05, 1.6, 0], [0, 2.7, 0], [0, 3.6, 0], [0, 4.7, 0]], [1.5, 1.05, 0.9, 0.98, 0.66, 0], 10, { wob: 0.12, open: true }), 0, { sz: 0.8, colorFn: col });
  for (const [a, r, s, h] of [[0.4, 1.3, 0.66, 0.5], [1.7, 1.25, 0.55, 0.42], [2.9, 1.35, 0.7, 0.46], [4.1, 1.25, 0.56, 0.5], [5.3, 1.3, 0.62, 0.4]]) b.ico(s, 0, { x: Math.sin(a) * r, y: 0.05, z: Math.cos(a) * r * 0.85, sy: h, detail: 0, jitter: 0.3, seed: a * 7, colorFn: (x, y) => mix(0x85776a, 0xdccfb4, clamp(y * 2.2, 0, 1)) });
  // twelve branches in one plane: five from the trunk, the others forking off them, each lost in the lattice before its tip
  const B = [], grow = (x, y, a, l, r, bend) => { const p = [[x, y, 0]]; for (let i = 1; i <= 4; i++) { const k = i / 4, t = a + bend * k; const q = p[p.length - 1]; p.push([q[0] + Math.sin(t) * l / 4, q[1] + Math.cos(t) * l / 4, 0.06 * Math.sin(i * 2 + a * 5)]); } B.push([p, r]); return p; };
  const mid = grow(0, 2.5, 0.05, 6.6, 0.46, -0.12), L1 = grow(-0.5, 2.4, -0.6, 6.4, 0.44, 0.26), R1 = grow(0.5, 2.4, 0.64, 6.3, 0.44, -0.28), R2 = grow(0.75, 2.0, 1.12, 5.0, 0.37, -0.3);
  grow(-0.75, 2.0, -1.08, 4.9, 0.37, 0.26); grow(mid[2][0], mid[2][1], -0.44, 4.2, 0.28, 0.25); grow(mid[1][0], mid[1][1], 0.42, 5.2, 0.3, -0.22); grow(L1[2][0], L1[2][1], -0.1, 4.0, 0.26, -0.16); grow(R1[2][0], R1[2][1], 0.16, 4.0, 0.26, 0.12);
  grow(L1[1][0], L1[1][1], -1.0, 3.2, 0.24, 0.2); grow(R1[1][0], R1[1][1], 1.05, 3.2, 0.24, -0.2); grow(R2[2][0], R2[2][1], 0.55, 2.8, 0.19, 0.2);
  for (const [p, r] of B) b.add(limb(p, p.map((_, i) => (i === 4 ? 0 : r * (1 - 0.2 * i) + 0.02)), 6, { ref: [0, 0, 1], wob: 0.06 }), 0, { colorFn: col });
  // barnacles up the trunk
  for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.7 + i * 0.22, r = 0.92 - 0.02 * i; b.cone(0.15 + 0.05 * (i % 3), 0.18, 0xdccfb4, { x: Math.sin(a) * r, y, z: Math.cos(a) * r * 0.8, rx: Math.PI / 2, ry: a, order: 'YXZ', seg: 5, outline: false }); }
  return b.build();
}

// ---------------------------------------------------------------- Wickhaven's houses
/** a flat part (two triangles) facing +z */
const card = (g, w, h, color, o = {}) => g.add(new THREE.PlaneGeometry(w, h), color, { outline: false, ...o });
/** a paper-warm round window on a wall that looks along +z of its own frame: glow, frame, bars → builder parts put at (x, y, z) turned by ry */
function roundWindow(b, x, y, z, r, ry = 0, sill = true) {
  const g = new GB();
  g.add(new THREE.CircleGeometry(r, 12), TOWN.glow, { z: 0.02, glow: 0.6, outline: false });
  g.torus(r, r * 0.17, TOWN.trim, { ts: 12, rs: 4 });
  card(g, r * 2, 0.06, TOWN.trim, { z: 0.05 }); card(g, 0.06, r * 2, TOWN.trim, { z: 0.05 });
  if (sill) g.box(r * 1.9, 0.09, 0.24, TOWN.plankLo, { y: -r - 0.1, z: 0.08, outline: false });
  b.merge(g, { x, y, z, ry });
}
/** a round teal door with its frame and knob, r across the half, its middle at (0, y, z) */
function roundDoor(b, y, z, r) {
  b.add(new THREE.CircleGeometry(r, 20), 0, { y, z: z + 0.08, outline: false, colorFn: (x, py) => mix(TOWN.door, 0x2a6f6c, clamp((y - py) / (r * 1.6), 0, 0.7)) });
  for (let i = -2; i <= 2; i++) card(b, 0.03, 2 * Math.sqrt(r * r - (i * r * 0.36) ** 2) - 0.1, 0x2f7f78, { x: i * r * 0.36, y, z: z + 0.09 });
  b.torus(r + 0.03, 0.12, TOWN.trim, { y, z: z + 0.04, rs: 5, ts: 18 });
  b.sphere(0.075, DUSK.brass, { x: r * 0.66, y: y - 0.08, z: z + 0.14, ws: 6, hs: 4, outline: false });
  b.box(r * 1.5, 0.14, 0.6, 0x8e7150, { y: 0.07, z: z + 0.42 });
}
/** a box of coral flowers under a window */
function flowers(b, x, y, z, w, ry = 0) {
  const g = new GB();
  g.box(w, 0.2, 0.26, 0x8a6545, { outline: false });
  for (let i = 0; i < 4; i++) { const u = (i / 3 - 0.5) * w * 0.8; g.ico(0.1 + 0.03 * (i % 2), [DUSK.coral, 0xfff1e6, 0x5a9a58, DUSK.peach][i], { x: u, y: 0.19 + 0.05 * (i % 2), z: 0.05, detail: 0, outline: false }); }
  b.merge(g, { x, y, z, ry });
}
/** a wall of upright planks round a plan given as a list of [x, z] corners, from the front (+z) round by +x, from y0 to y1; bulge(k): how far it leans out at height k (0-1) */
function plankWall(F, plan, y0, y1, board, bulge = null, seed = 1) {
  const n = plan.length; let i = 0;
  for (let e = 0; e < n; e++) {
    const [xa, za] = plan[e], [xb, zb] = plan[(e + 1) % n], c = 0.985;
    F.q([xa * c, y0, za * c], [xb * c, y0, zb * c], [xb * c, y1 - 0.02, zb * c], [xa * c, y1 - 0.02, za * c], 0x3a2c30);   // the dark between the boards
    const L = Math.hypot(xb - xa, zb - za), m = Math.max(1, Math.round(L / board));
    for (let q = 0; q < m; q++, i++) {
      const g = 0.03 / L, u = q / m + g, w = (q + 1) / m - g, h = hash2(i, 2, seed), t = mix(TOWN.plank, h > 0.5 ? 0xcb9c6e : TOWN.plankLo, 0.5 * Math.abs(h - 0.5) + 0.12 * h);
      const P = (k, y, j) => { const x = lerp(xa, xb, k), z = lerp(za, zb, k), d = Math.hypot(x, z) || 1, o = 1 + (bulge ? bulge(j) / d : 0); return [x * o, y, z * o]; }, rows = bulge ? 2 : 1;
      for (let j = 0; j < rows; j++) { const ka = j / rows, kb = (j + 1) / rows; F.q(P(u, lerp(y0, y1, ka), ka), P(w, lerp(y0, y1, ka), ka), P(w, lerp(y0, y1, kb), kb), P(u, lerp(y0, y1, kb), kb), j ? t : mix(t, TOWN.plankLo, 0.45), j ? mix(t, TOWN.plankLo, 0.25) : t); }
    }
  }
}
/** a square with round shoulders, half-width w: its corners from the front (+z) round by +x (n steps to each shoulder) */
const roundSquare = (w, r, n = 4) => { const out = []; for (let c = 0; c < 4; c++) for (let i = 0; i <= n; i++) { const a = (c + i / n) * Math.PI / 2; out.push([(c < 2 ? 1 : -1) * (w - r) + Math.sin(a) * r, (c % 3 ? -1 : 1) * (w - r) + Math.cos(a) * r]); } return out; };
/** thatch over a plan: tiers from the eaves up to the ridge, each hem ragged. ring(k): the outline at height k (0 eaves … 1 top) as n points [x, y, z] */
function thatch(F, ring, tiers, n, seed) {
  for (let j = 0; j < tiers; j++) {
    const A = ring(j / tiers), B = ring((j + 1) / tiers), lip = 0.17;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, h = hash2(i, j, seed), h2 = hash2(k, j, seed), a = A[i], b = A[k], c = B[k], d = B[i];
      const low = (p, q) => { const l = Math.hypot(p[0], p[2]) || 1, o = 1 + lip / l; return [p[0] * o, p[1] - 0.1 - 0.16 * q, p[2] * o]; };
      const t = mix(TOWN.thatch, h > 0.6 ? TOWN.straw : TOWN.dun, 0.7 * h), pa = low(a, h), pb = low(b, h2);
      F.q(pa, pb, c, d, mix(t, TOWN.thatchLo, 0.42), mix(t, 0xecca86, 0.25));
      F.q([a[0] * 0.97, a[1] - 0.04, a[2] * 0.97], [b[0] * 0.97, b[1] - 0.04, b[2] * 0.97], pb, pa, 0x6f4e26, TOWN.thatchLo);   // the hem's underside
    }
  }
}
/** two long curled feelers from (x, y, z), out to either side of the +x axis turned by ry */
function feelers(b, x, y, z, h, w, r, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const e of [-1, 1]) {
    const P = [[0.1, -0.35], [0.24, 0.3], [0.42, 0.68], [0.72, 0.93], [1.02, 0.92], [1.1, 0.7], [0.92, 0.64]].map(([u, v]) => [x + e * u * w * c, y + v * h, z - e * u * w * s]);
    b.add(limb(P, [r, r * 0.86, r * 0.72, r * 0.6, r * 0.5, r * 0.4, r * 0.3], 5, { ref: [s, 0, c] }), 0, { colorFn: (px, py) => mix(TOWN.thatchLo, TOWN.thatch, clamp((py - y) / h + 0.25, 0, 1)) });
  }
}

/** where a house's paper lantern hangs by its door (its own frame), S-084b's strings hang one there; its windows' middles, a little before the wall; its floor */
export const HOUSE = { lamp: [1.32, 1.92, 2.98], windows: [[-2.1, 1.6, 2.85], [2.1, 1.6, 2.85], [2.95, 1.55, -0.1], [-2.95, 1.55, -0.1]], floor: 0.2 };
const stiltHouse = inSteps(function* () {
  const b = new GB(), F = new Faces(), plan = roundSquare(2.55, 1.15, 3), y0 = HOUSE.floor, y1 = 2.52;
  b.add(new THREE.ExtrudeGeometry(v2(roundSquare(2.78, 1.2, 3).map(([x, z]) => [x, -z])), { depth: y0 + 0.1, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -0.1, 0), TOWN.trim, {});
  plankWall(F, plan, y0, y1, 0.47, (k) => 0.1 * Math.sin(k * Math.PI));
  // the roof: a round-shouldered hat drawn up to a point
  const n = 18, ring = (k) => { const w = lerp(3.42, 0.32, Math.pow(k, 0.72)), y = 2.35 + 2.55 * Math.pow(k, 1.32); return Array.from({ length: n }, (_, i) => { const a = -(i / n) * TAU, q = lerp(3.2, 2, Math.min(1, k * 1.4)), c = Math.cos(a), s = Math.sin(a), d = w / Math.pow(Math.abs(c) ** q + Math.abs(s) ** q, 1 / q); return [c * d, y, s * d]; }); };
  thatch(F, ring, 4, n, 5);
  F.into(b);
  yield;
  b.ol.push(new THREE.ExtrudeGeometry(v2(roundSquare(2.66, 1.2, 3).map(([x, z]) => [x, -z])), { depth: 2.5, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 0.1, 0));
  const hat = []; for (let j = 0; j < 5; j++) hat.push(ring(j / 4)); const H = new Faces(); for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n, o = (p, m) => [p[0] * m, p[1] - (m > 1 ? 0.16 : 0), p[2] * m], m = j ? 1 : 1.05; H.q(o(hat[j][i], m), o(hat[j][k], m), hat[j + 1][k], hat[j + 1][i], 0); } const hg = new GB(); H.into(hg, { outline: true }); b.ol.push(...hg.ol);
  b.sphere(0.36, TOWN.thatchLo, { y: 4.86, sy: 0.6, ws: 8, hs: 4 });
  b.cyl(0.38, 0.42, 0.12, TOWN.shutter, { y: 4.7, seg: 10, open: true, outline: false });
  feelers(b, 0, 4.9, 0, 1.62, 1.5, 0.13);
  yield;
  // the front: a round teal door between two round windows, like a moth's sleepy face
  const z = 2.62;
  roundDoor(b, 1.18, z, 1.0);
  for (const e of [-1, 1]) b.add(new THREE.ShapeGeometry(v2(MOTH.map(([x, y]) => [x * e, y]))), 0xd9f0e4, { y: 1.36, z: z + 0.1, outline: false });   // a painted moth
  for (const e of [-1, 1]) roundWindow(b, e * 1.97, 1.6, 2.64, 0.42, e * 0.45, false);
  // a window on each side, one with flowers
  roundWindow(b, 2.7, 1.55, -0.1, 0.5, Math.PI / 2); roundWindow(b, -2.7, 1.55, -0.1, 0.5, -Math.PI / 2);
  flowers(b, 2.86, 0.86, -0.1, 1.1, Math.PI / 2);
  // the lantern's hook by the door
  const [lx, ly, lz] = HOUSE.lamp;
  b.add(limb([[lx, ly + 0.02, 2.5], [lx, ly + 0.2, 2.74], [lx, ly + 0.2, 2.94], [lx, ly + 0.04, lz]], [0.035, 0.03, 0.026, 0.02], 4), DUSK.brassDark, { outline: false });
  yield;
  return yield* b.buildSteps();
});

/** the Long House: 10 m wide, 14 m long, its round end (+z) round a middle at z = 2 */
export const LONG = { half: 5, long: 7, round: 2, eave: 5.15, window: { y: 3.62, r: 0.98, turn: -0.6 }, lamps: [[1.75, 2.35, 7.25], [-1.75, 2.35, 7.25]],
  windows: [[-2.8, 3.62, 6.1, 1.5], ...[-1, 1].flatMap((e) => [-0.9, -4.2].flatMap((z) => [[e * 4.95, 3.75, z], [e * 4.95, 1.6, z]])), [3.25, 3.7, 5.7], [-4.1, 1.55, 4.7], [3.95, 1.55, 4.9]] };
const longHouse = inSteps(function* () {
  const b = new GB(), F = new Faces(), L = LONG, hw = 4.62, back = -6.55, cz = L.round;
  // the plan, clockwise from above: the straight sides, the square back with soft corners, the round front
  const plan = (o = 0) => { const p = [], w = hw + o, m = 12; for (let i = 0; i <= m; i++) { const a = Math.PI / 2 - (i / m) * Math.PI; p.push([Math.sin(a) * w, cz + Math.cos(a) * w]); } p.push([-w, back - o + 0.8], [-w + 0.8, back - o], [w - 0.8, back - o], [w, back - o + 0.8]); return p; };
  const shape = (o) => new THREE.Shape(plan(o).map(([x, z]) => new THREE.Vector2(x, -z)));
  b.add(new THREE.ExtrudeGeometry(shape(0.22), { depth: 0.34, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -0.1, 0), TOWN.trim, {});
  const walls = plan().reverse();
  plankWall(F, walls, 0.24, 2.72, 0.62, null, 3); plankWall(F, walls, 2.98, L.eave - 0.22, 0.62, null, 4);
  b.add(new THREE.ExtrudeGeometry(shape(0.13), { depth: 0.3, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 2.7, 0), TOWN.trim, { outline: false });
  b.ol.push(new THREE.ExtrudeGeometry(shape(0), { depth: L.eave, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 0.1, 0));
  yield;
  // the roof: a long ridge that ends in a hood over the round end
  const outline = (k) => { const w = lerp(5.35, 0.24, Math.pow(k, 0.82)), y = L.eave - 0.3 + 3.35 * Math.pow(k, 1.18), zb = lerp(back - 0.75, back + 0.35, k), zc = lerp(cz, cz + 0.4, k), p = []; for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 - (i / 12) * Math.PI; p.push([Math.sin(a) * w, y, zc + Math.cos(a) * w]); } for (const t of [0.34, 0.68]) p.push([-w, y, lerp(zc, zb, t)]); p.push([-w, y, zb], [0, y + 0.02, zb - 0.02], [w, y, zb]); for (const t of [0.68, 0.34]) p.push([w, y, lerp(zc, zb, t)]); return p; };
  const n = outline(0).length;
  for (let j = 0; j < 4; j++) {
    const A = outline(j / 4).reverse(), B = outline((j + 1) / 4).reverse();
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, h = hash2(i, j, 8), h2 = hash2(k, j, 8), low = (p, q) => { const m = 0.18, zz = Math.min(p[2], cz), d = Math.hypot(p[0], p[2] - zz) || 1; return [p[0] * (1 + m / d), p[1] - 0.12 - 0.17 * q, p[2] + ((p[2] - zz) * m) / d - (p[2] < back ? m : 0)]; };
      const t = mix(TOWN.thatch, h > 0.6 ? TOWN.straw : TOWN.dun, 0.7 * h), pa = low(A[i], h), pb = low(A[k], h2);
      F.q(pa, pb, B[k], B[i], mix(t, TOWN.thatchLo, 0.42), mix(t, 0xecca86, 0.25));
      F.q([A[i][0] * 0.98, A[i][1] - 0.04, A[i][2]], [A[k][0] * 0.98, A[k][1] - 0.04, A[k][2]], pb, pa, 0x6f4e26, TOWN.thatchLo);
    }
  }
  yield;
  const top = L.eave + 3.05, hull = new Faces();
  for (const [ka, kb] of [[0, 0.4], [0.4, 1]]) { const A = outline(ka).reverse(), B = outline(kb).reverse(); for (let i = 0; i < n; i++) { const k = (i + 1) % n; hull.q(A[i], A[k], B[k], B[i], 0); } }
  { const h = new GB(); hull.into(h, { outline: true }); b.ol.push(...h.ol); }
  b.cyl(0.2, 0.2, 9.3, TOWN.thatchLo, { y: top, z: -1.9, rx: Math.PI / 2, seg: 7 });
  for (const z of [-5.6, -3.2, -0.8, 1.6]) b.cyl(0.25, 0.25, 0.16, TOWN.shutter, { y: top, z, rx: Math.PI / 2, seg: 7, open: true, outline: false });
  feelers(b, 0, top + 0.05, cz + 0.55, 1.0, 1.55, 0.15); feelers(b, 0, top + 0.05, back + 0.35, 0.86, 1.3, 0.13);
  yield;
  // the round end: the door, and over it, turned to the Tower (which stands to the right of whoever comes out), the great round window of the reading room
  const fz = cz + hw;
  roundDoor(b, 1.26, fz, 1.06);
  for (const e of [-1, 1]) card(b, 0.32, 0.42, e > 0 ? 0xf6ecd4 : 0xe6d6b6, { x: e * 0.16, y: 1.5, z: fz + 0.1, ry: -e * 0.2 });   // an open book for a sign
  for (const e of [-1, 1]) { const [lx, ly, lz] = L.lamps[e > 0 ? 0 : 1]; b.add(limb([[lx * 0.92, ly + 0.02, lz - 0.62], [lx * 0.98, ly + 0.2, lz - 0.3], [lx, ly + 0.2, lz - 0.06], [lx, ly + 0.04, lz]], [0.035, 0.03, 0.026, 0.02], 4), DUSK.brassDark, { outline: false }); }
  const W = L.window, onEnd = (turn, d = 0.06) => [Math.sin(turn) * (hw + d), cz + Math.cos(turn) * (hw + d)];
  { const g = new GB(), [x, z] = onEnd(W.turn, 0.1);
    g.add(new THREE.CircleGeometry(W.r, 20), TOWN.glow, { z: 0.02, glow: 0.6, outline: false });
    g.torus(W.r, 0.15, TOWN.trim, { rs: 5, ts: 20 });
    for (let i = 0; i < 4; i++) card(g, W.r * 2, 0.06, TOWN.trim, { z: 0.05, rz: (i / 4) * Math.PI });
    g.add(new THREE.RingGeometry(W.r * 0.4, W.r * 0.47, 14), TOWN.trim, { z: 0.055, outline: false });
    g.box(W.r * 2, 0.1, 0.3, TOWN.plankLo, { y: -W.r - 0.18, z: 0.08 });
    b.merge(g, { x, y: W.y, z, ry: W.turn }); }
  for (const [a, y, r] of [[0.72, 3.7, 0.5], [0.95, 1.55, 0.46], [-1.0, 1.55, 0.46]]) roundWindow(b, onEnd(a)[0], y, onEnd(a)[1], r, a);
  yield;
  // the long sides: windows between red shutters, a little open book painted on each leaf
  for (const e of [-1, 1]) for (const [zw, y] of [[-0.9, 3.75], [-4.2, 3.75], [-0.9, 1.6], [-4.2, 1.6]]) {
    const g = new GB(), ww = 1.0, wh = 1.05;
    card(g, ww, wh, TOWN.glow, { glow: 0.6, z: 0.02 });
    for (const [w, h, yy] of [[ww + 0.18, 0.1, wh / 2], [ww + 0.26, 0.12, -wh / 2]]) g.box(w, h, 0.14, TOWN.trim, { y: yy, outline: false });
    for (const x of [-ww / 2, 0, ww / 2]) card(g, x ? 0.1 : 0.05, wh, TOWN.trim, { x, z: 0.04 }); card(g, ww, 0.05, TOWN.trim, { y: 0.08, z: 0.04 });
    for (const q of [-1, 1]) {
      const x = q * (ww / 2 + 0.34);
      g.box(0.52, wh + 0.06, 0.08, TOWN.shutter, { x, z: 0.05, outline: false });
      for (let k = 0; k < 4; k++) card(g, 0.085, 0.26 + 0.06 * (k % 2), [0xf4e6c0, 0x3fa79a, 0xe8c46a, 0x8d7fb0][k], { x: x + (k - 1.5) * 0.1, y: 0.16, z: 0.095 });   // books on a shelf
      card(g, 0.44, 0.04, 0x7a3a30, { x, y: 0.0, z: 0.095 });
    }
    b.merge(g, { x: e * (hw + 0.05), y, z: zw, ry: (e * Math.PI) / 2 });
  }
  flowers(b, -hw - 0.25, 3.02, -0.9, 1.1, -Math.PI / 2); flowers(b, hw + 0.25, 3.02, -4.2, 1.1, Math.PI / 2);
  yield;
  // the loft: a dormer on the side toward the square, a crooked chimney beside it
  { const g = new GB(), D = new Faces();
    g.box(1.9, 1.5, 2.2, 0, { y: 0.2, z: -0.7, colorFn: (x, y) => mix(TOWN.plankLo, TOWN.plank, Math.floor((x + 5) / 0.38) % 2 ? 0.7 : 1) });
    for (const q of [-1, 1]) { D.q([q * 0.02, 1.86, 0.62], [q * 0.02, 1.86, -1.9], [q * 1.34, 0.72, -1.9], [q * 1.34, 0.72, 0.62], q > 0 ? TOWN.straw : TOWN.thatch, TOWN.thatchLo); D.q([q * 1.34, 0.72, 0.62], [q * 1.34, 0.72, -1.9], [q * 0.02, 1.86, -1.9], [q * 0.02, 1.86, 0.62], TOWN.thatchLo, TOWN.thatch); }
    D.t([-0.95, 0.95, 0.4], [0.95, 0.95, 0.4], [0, 1.78, 0.4], TOWN.plank); D.into(g);
    g.ol.push(new THREE.CylinderGeometry(1.36, 1.36, 2.5, 3).rotateX(-Math.PI / 2).scale(1, 0.66, 1).translate(0, 1.0, -0.62));
    const q = new GB(); roundWindow(q, 0, 0.42, 0.44, 0.5, 0, true); g.merge(q);
    b.merge(g, { x: -2.75, y: L.eave + 0.62, z: -2.4, ry: -Math.PI / 2 }); }
  for (const [i, x, y, z, rz] of [[0, -2.2, 6.6, -5.0, 0.0], [1, -2.27, 7.42, -5.02, 0.16], [2, -2.45, 8.16, -5.0, 0.02]]) b.box(0.74 - i * 0.05, 0.92, 0.74 - i * 0.05, 0, { x, y, z, rz, colorFn: (px, py) => mix(0x8f8172, 0xc9bba4, 0.4 + 0.5 * hash2(Math.floor(py * 4), Math.floor(px * 3 + 9), 3)) });
  b.box(0.92, 0.14, 0.92, 0x7d7264, { x: -2.45, y: 8.66, z: -5.0 });
  b.cyl(0.19, 0.22, 0.42, TOWN.shutter, { x: -2.45, y: 8.9, z: -5.0, seg: 8 });
  F.into(b);
  yield;
  return yield* b.buildSteps();
});

// ---------------------------------------------------------------- small things
/** a paper lantern folded like a resting moth, 0.35 m, hanging from the origin (≤ 60 triangles): the wings one tent of paper, scalloped below, a lit body between
 *  them, two feelers for its hook. Glow: 1 at the body, less toward the wings' hems */
export function mothLantern() {
  const P = [], C = [], G = [], c = new THREE.Color();
  const v = (p, hex, g) => { P.push(...p); c.setHex(hex); C.push(c.r, c.g, c.b); G.push(g); }, tri = (a, b, d) => { v(...a); v(...b); v(...d); };
  const top = [[0, -0.05, 0], TOWN.paper, 0.85];
  // each wing: from the shoulder out and down, its hem in two scallops; front and back
  for (const e of [-1, 1]) for (const f of [1, -1]) {
    const Q = [[e * 0.075, -0.075, f * 0.03], [e * 0.185, -0.2, f * 0.045], [e * 0.15, -0.29, f * 0.07], [e * 0.1, -0.265, f * 0.085], [e * 0.055, -0.345, f * 0.075], [0, -0.3, f * 0.095]].map((p, i) => [p, [0xfbe9c4, 0xc9a27a, 0xd9b98c, 0xf3dcae, 0xd0aa7c, 0xffcf7e][i], [0.8, 0.5, 0.5, 0.75, 0.6, 1][i]]);
    for (let i = 0; i + 1 < Q.length; i++) { const flip = (e > 0) === (f > 0); tri(top, flip ? Q[i + 1] : Q[i], flip ? Q[i] : Q[i + 1]); }
  }
  // the hem closed below, the edges between front and back, the head
  for (const e of [-1, 1]) { const a = [[e * 0.185, -0.2, 0.045], 0xc9a27a, 0.5], b = [[e * 0.185, -0.2, -0.045], 0xc9a27a, 0.5], d = [[e * 0.075, -0.075, 0.03], TOWN.paper, 0.6], g = [[e * 0.075, -0.075, -0.03], TOWN.paper, 0.6], h = [[e * 0.15, -0.29, 0.07], 0xc9a27a, 0.5], k = [[e * 0.15, -0.29, -0.07], 0xc9a27a, 0.5]; if (e > 0) { tri(d, a, b); tri(d, b, g); tri(a, h, k); tri(a, k, b); } else { tri(d, b, a); tri(d, g, b); tri(a, k, h); tri(a, b, k); } }
  const ball = new THREE.OctahedronGeometry(0.052, 0).translate(0, -0.045, 0).attributes.position;
  for (let i = 0; i < ball.count; i++) v([ball.getX(i), ball.getY(i), ball.getZ(i)], 0x8a5a4e, 0.12);
  for (const e of [-1, 1]) for (const f of [1, -1]) { const a = [[e * 0.01, -0.02, 0.01], 0x5e3c28, 0], b = [[e * 0.035, 0.05, 0.0], 0x5e3c28, 0], d = [[e * 0.075, 0.06, 0.0], 0x5e3c28, 0]; if (f > 0) tri(a, d, b); else tri(a, b, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(G, 1));
  g.computeBoundingSphere();
  return g;
}

/** the Vault door's radius, its frame's, and the middle of both over the ledge */
export const VAULT_DOOR = { r: 1.5, frame: 2.05, y: 1.62, lamps: 100 };
/** a round stone door in a ring of wedge stones, a hundred little lamps carved on it in the turn of a sunflower, every one dark (≤ 800 triangles) */
export function vaultDoor() {
  const b = new GB(), F = new Faces(), D = VAULT_DOOR, st = (x, y, z, nx, ny, nz) => mix(0x8c7c5f, 0xc6b087, clamp(0.35 + 0.45 * ny + 0.3 * nz + 0.12 * Math.sin(x * 5 + y * 7), 0, 1));
  b.cyl(D.r, D.r, 0.34, 0, { y: D.y, z: 0, rx: Math.PI / 2, seg: 24, colorFn: st, outline: false });
  b.add(new THREE.CircleGeometry(D.frame - 0.06, 16), 0x3a3446, { y: D.y, z: -0.05, outline: false });
  for (let i = 0; i < 16; i++) {
    const a0 = (i / 16) * TAU + 0.012, a1 = ((i + 1) / 16) * TAU - 0.012, h = hash2(i, 3, 21), R = D.frame + 0.1 * (h - 0.4), z1 = 0.32 + 0.06 * h, t = mix(h > 0.55 ? 0xb99866 : 0xc6b087, 0x8c7c5f, 0.3 * h), p = (r, a, z) => [Math.sin(a) * r, D.y + Math.cos(a) * r, z], low = Math.cos((a0 + a1) / 2) < -0.4 ? 0.5 : 0;
    F.q(p(D.r + 0.02, a0, z1), p(D.r + 0.02, a1, z1), p(R, a1, z1), p(R, a0, z1), mix(t, 0x7f9a5a, low), mix(mix(t, 0xdccaa2, 0.4), 0x7f9a5a, low));
    F.q(p(R, a0, z1), p(R, a1, z1), p(R, a1, -0.5), p(R, a0, -0.5), t);
    F.q(p(D.r + 0.02, a1, z1), p(D.r + 0.02, a0, z1), p(D.r + 0.02, a0, 0), p(D.r + 0.02, a1, 0), DUSK.stoneDark);
  }
  // the lamps: a pale rim cut in the stone and a dark glass in it, each a leaf of light turned to the middle
  const z = 0.176, turn = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < D.lamps; i++) {
    const r = 0.3 + 1.06 * Math.sqrt((i + 0.5) / D.lamps), a = i * turn, s = 0.052 + 0.018 * (i / D.lamps), cs = Math.cos(a), sn = Math.sin(a), at = (u, w, d) => [sn * (r + w) + cs * u, D.y + cs * (r + w) - sn * u, z + d];
    F.q(at(-s * 1.05, 0, 0.004), at(0, -s * 1.5, 0.004), at(s * 1.05, 0, 0.004), at(0, s * 1.75, 0.004), 0x4a4458, 0x2f2a3a);
  }
  F.into(b);
  b.ol.push(new THREE.CylinderGeometry(D.frame, D.frame, 0.84, 20).rotateX(Math.PI / 2).translate(0, D.y, -0.08));
  b.torus(0.2, 0.045, DUSK.brass, { y: D.y, z: 0.18, rs: 5, ts: 16, outline: false });
  b.tube(Array.from({ length: 11 }, (_, i) => { const k = i / 10, a = k * 2.5 * TAU, r = 0.02 + 0.13 * k; return [Math.sin(a) * r, D.y + Math.cos(a) * r, 0.185]; }), 0.016, 0xc9a24a, { tseg: 22, rs: 3, outline: false });   // the Spiral
  b.box(3.3, 0.16, 0.7, 0, { y: 0.0, z: 0.42, colorFn: (x, y) => mix(0x8c7c5f, 0xc6b087, 0.3 + y * 4) });
  return b.build();
}

/** the Long House's round door, open (S-091b, js/lamps-mod.js), in the house's own frame: `room`, what is seen through it, laid over the painted door, warm from inside; `leaf`, the door itself about
 *  `hinge`, its left edge as one looks at it from within */
export function longHouseDoor(paintedRoom = null) {
  const r = 1.0, y = 1.26, z0 = LONG.round + 4.62, room = new GB(), leaf = new GB(), wall = (x, py) => { const d = Math.hypot(x, (py - y) - 0.1) / r; return mix(mix(0xf0a850, 0xb4602c, clamp(d * 1.5, 0, 1)), 0x3a2028, clamp((d - 0.55) * 2.4, 0, 1)); };
  room.cyl(r + 0.02, r + 0.02, 0.17, 0x3a2740, { y, z: z0 + 0.105, rx: Math.PI / 2, seg: 24, open: true, outline: false });   // (its jamb)
  room.add(new THREE.CircleGeometry(r + 0.02, 28), 0, { y, z: z0 + 0.19, outline: false, glow: 0.85, colorFn: wall });
  // shelves of books to either side, a lamp on a table, a rug
  const at = (x, py, w, h, c, k = 0, glow = 0.35) => card(room, w, h, c, { x, y: y + py, z: z0 + 0.195 + 0.004 * k, glow });
  for (const e of [-1, 1]) for (const [py, w] of [[0.34, 0.42], [-0.02, 0.5], [-0.38, 0.42]]) {
    at(e * 0.6, py, w, 0.035, 0x7a4b30, 1);
    for (let i = 0; i < 5; i++) at(e * 0.6 + (i - 2) * w * 0.19, py + 0.105 + 0.02 * (i % 2), 0.066, 0.17 + 0.04 * ((i * 2 + (e > 0)) % 3), [0xb55d4c, 0x3fa79a, 0x8d7fb0, 0xe8c46a, 0xf4e6c0][(i + (py > 0) + (e > 0)) % 5], 2);
  }
  at(0, -0.44, 0.5, 0.045, 0x6a4028, 2); for (const x of [-0.2, 0.2]) at(x, -0.6, 0.04, 0.3, 0x6a4028, 2);
  at(0, -0.36, 0.05, 0.12, 0xfff1d0, 3, 1); room.add(new THREE.CircleGeometry(0.055, 8), 0xfff6d8, { y: y - 0.26, z: z0 + 0.21, sy: 1.6, outline: false, glow: 1 });
  room.add(new THREE.CircleGeometry(0.62, 18, Math.PI * 1.16, Math.PI * 0.68), 0xb55d4c, { y: y - 0.36, z: z0 + 0.197, outline: false, glow: 0.3 });
  // the leaf, its face to +z while it is shut: planks, the painted book, brass; bare boards on its back
  const X = r - 0.02;
  leaf.cyl(X, X, 0.1, 0, { x: X, rx: Math.PI / 2, seg: 22, colorFn: (x, py) => mix(TOWN.door, 0x2a6f6c, clamp((0.2 - py) / 1.7, 0, 0.7)) });
  for (const f of [1, -1]) { for (let i = -2; i <= 2; i++) card(leaf, 0.03, 2 * Math.sqrt(X * X - (i * X * 0.36) ** 2) - 0.12, 0x2f7f78, { x: X + i * X * 0.36, z: f * 0.054, ry: f > 0 ? 0 : Math.PI }); leaf.sphere(0.07, DUSK.brass, { x: X * 1.72, y: -0.08, z: f * 0.09, ws: 6, hs: 4, outline: false }); }
  for (const e of [-1, 1]) card(leaf, 0.32, 0.42, e > 0 ? 0xf6ecd4 : 0xe6d6b6, { x: X + e * 0.16, y: 0.24, z: 0.075, ry: -e * 0.2 });
  for (const py of [0.42, -0.42]) leaf.box(0.52, 0.09, 0.125, DUSK.brassDark, { x: 0.26, y: py, outline: false });
  return { room: paintedRoom || room.build(), leaf: leaf.build(), hinge: [-X, y, z0 + 0.25] };
}

/** what stands in the way, at scale 1 (addProp's `collider`). The Tower's wall is laid a storey at a time by the recipe, a chimney's columns by chimneySolid */
export const SOLID = {
  duskwick_wick_mast: { r: 1.0, h: 14, eyeAdd: 0.1 },
  duskwick_old_fan: { r: 1.4, h: 3.2, eyeAdd: 0.15 },
  duskwick_stilt_house: { r: 3.1, h: 4.6, parts: [{ hx: 2.66, hz: 1.42 }, { hx: 1.42, hz: 2.66 }, ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => ({ x: x * 1.4, z: z * 1.4, r: 1.27 }))] },
  duskwick_long_house: { r: 7.2, h: 8, parts: [{ hx: 4.72, hz: 4.35, z: -2.3 }, { r: 4.74, z: LONG.round }] },
};
/** prop type → how it is built and its material kind (js/props.js) */
export const MODELS = {
  duskwick_tower: [towerModel, 'big'], duskwick_wick_mast: [wickMast, 'big'], duskwick_chimney: [chimney, 'big'], duskwick_old_fan: [oldFan, 'big'],
  duskwick_stilt_house: [stiltHouse, 'big'], duskwick_long_house: [longHouse, 'big'],
};
