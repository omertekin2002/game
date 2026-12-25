// The Lamplighters' Tower (S-084b, docs/roadmap/bible/atlas-isles.md#duskwick-landmarks; ART BRIEF #brief-duskwick-tower): the round stone tower on
// Duskwick's headland, code-built, and the numbers of its outer stair. Local metres: the origin is the middle of its foot on the plateau, x east,
// z south, y up, so it stands unturned. TOWER and towerDecks() are the one source of its geometry: the recipe (js/realms/recipes/lagoon.js) makes
// the decks and colliders from them, js/realms/decks-view.js draws the planks, treads and ropes, and this model the frame that carries them.
//   duskwick_tower   the wall of stacked stones (its window dark behind its frame), the gallery, the open lamp room, the slate cap with the Spiral,
//                    the porch with the moth door, the stair's posts and braces; past 115-125 m a proxy that has the stair as slabs too
// The panes are a mesh of their own (js/realms/landmarks-view.js), the great lamp is a kit_beacon (W.beacons 'duskwick:beacon').
import * as THREE from 'three';
import { GB } from '../../toon.js';
import { clamp, hash2, inSteps, lerp, TAU } from '../../util.js';
import { DUSK, limb, mix } from './duskwick.js';

const D2R = Math.PI / 180;
/** height; the wall's radius at the foot and where the taper would end; the lamp room's floor, its glass and the cap's foot (y), 3.5 m over the floor; the compass bearing the
 *  door and the window look to. stair: the two lines its flights run on (x), their south and north ends (z), width, rise of a flight, how many,
 *  a landing's size, how far outside the planks the ropes run. ledge: the balcony under the window: its middle's distance from the axis, width, depth,
 *  height. glimpse (S-090's scene): how far from the axis the Lamp Thief hovers off the ledge's edge, at its height, and where his picture is taken from ([x, y, z]), clear of the stair, its posts and
 *  the ropes, with the sky behind him. sill: the step from it to the wall. porch: from the wall out to `r`, half width, height; door: where Pip knocks */
export const TOWER = {
  h: 28, r: [4.5, 3.0], room: 20.6, glass: [21.3, 24.1], cap: 24.1, dir: 225,
  window: { y: 19.2, r: 0.7 },
  stair: { x: [-6.0, -7.4], z: [3.5, -3.5], w: 1.2, rise: 3, n: 6, landing: [2.6, 1.6], rope: -0.05 },
  ledge: { r: 6.2, w: 3.0, d: 2.4, y: 18 }, sill: { r: [3.3, 5.05], w: 2.2 },
  glimpse: { r: 8.2, view: [-5.1, 14.6, 13.3] },
  porch: { r: 6.72, hw: 0.95, h: 2.75 }, door: [-5, 5],
};
/** how high the cap's cone is: with the ball and the Spiral on it the Tower ends at h */
const CONE = TOWER.h - TOWER.cap - 0.75;
/** the wall's radius at height y */
export const towerR = (y) => lerp(TOWER.r[0], TOWER.r[1], y / TOWER.h);
/** [x, z] at `r` m from the axis on compass bearing `deg` */
export const around = (r, deg = TOWER.dir) => [Math.sin(deg * D2R) * r, -Math.cos(deg * D2R) * r];

/** the outer stair's decks in local metres → [{ id, ax, az, bx, bz, w, y0, y1, steps?, open? }]: six flights to and fro on two lines, the landings
 *  that join them, the walkway from the last one's top, the window ledge and the step to its sill */
export function towerDecks() {
  const T = TOWER, S = T.stair, [A, B] = S.x, [s, n] = S.z, mid = (A + B) / 2, hl = S.landing[0] / 2, out = [];
  for (let k = 0; k < S.n; k++) {
    const x = k % 2 ? B : A, up = k % 2 === 0, y = k * S.rise, z = up ? n - S.landing[1] / 2 : s + S.landing[1] / 2;
    out.push({ id: 'towerF' + (k + 1), ax: x, az: up ? s : n, bx: x, bz: up ? n : s, w: S.w, y0: y, y1: y + S.rise, steps: true, open: k ? '' : 'a' });
    if (k < S.n - 1) out.push({ id: 'towerL' + (k + 1), ax: mid - hl, az: z, bx: mid + hl, bz: z, w: S.landing[1], y0: y + S.rise, y1: y + S.rise });
  }
  const L = T.ledge, wz = s + S.w / 2, [ax, az] = around(L.r - L.d / 2), [bx, bz] = around(L.r + L.d / 2), [px, pz] = around(T.sill.r[0]), [qx, qz] = around(T.sill.r[1]);
  out.push({ id: 'towerWalk', ax: B - S.w / 2, az: wz, bx: B + 1.9, bz: wz, w: S.w, y0: L.y, y1: L.y });
  out.push({ id: 'towerLedge', ax, az, bx, bz, w: L.w, y0: L.y, y1: L.y });
  out.push({ id: 'towerSill', ax: px, az: pz, bx: qx, bz: qz, w: T.sill.w, y0: L.y, y1: L.y });
  return out;
}
/** the posts that carry the stair: [x, z, how high]. They stand just outside its planks, clear of the ground before the door */
export const TOWER_POSTS = [
  [-8.17, 5.25, 19.05], [-8.17, 1.75, 17.3], [-8.17, -1.75, 16.0], [-8.17, -5.25, 16.05],
  [-6.7, 3.5, 19.0], [-6.7, 0, 16.4], [-6.7, -3.5, 16.0], [-5.23, 1.2, 14.2], [-5.23, -1.75, 13.0], [-5.23, -5.25, 16.05],
];

// ---------------------------------------------------------------- building
/** flat faces with a colour each, gathered into one part: q(a, b, c, d) a quad seen counter-clockwise, t(a, b, c) a triangle */
export class Faces {
  constructor() { this.P = []; this.C = []; this.c = new THREE.Color(); }
  t(a, b, c, hex, hex2 = hex, hex3 = hex) { this.P.push(...a, ...b, ...c); for (const h of [hex, hex2, hex3]) { this.c.setHex(h); this.C.push(this.c.r, this.c.g, this.c.b); } return this; }
  /** hex: at a and b; top: at c and d */
  q(a, b, c, d, hex, top = hex) { this.t(a, b, c, hex, hex, top); return this.t(a, c, d, hex, top, top); }
  into(b, o = {}) {
    if (!this.P.length) return;
    const g = new THREE.BufferGeometry(), n = this.P.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.computeVertexNormals();
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(o.glow || 0), 1));
    b.parts.push(g);
    if (o.outline) b.ol.push(g);
  }
}
const at = (r, a, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
// (the bible's limestone, laid a step deeper and warmer: the sun and the tone mapping pale a wall this wide to a cold white)
const STONE = { hi: 0xdccaa2, mid: 0xc6b087, warm: 0xb99866, cool: 0xa39784, low: 0x8c7c5f, joint: 0x6f6049, moss: 0x7f9a5a, mossDark: 0x5f7c49 };
const SLATE = [0x4a4458, 0x554e66, 0x403a4d, 0x5d5670];
const WOOD = { post: 0x7d6246, beam: 0x8d6f4e, dark: 0x5e4a34, oak: 0x6b4b36, oakDark: 0x4c3428 };

/** a round wall of stacked stones: courses of `n` blocks standing a little proud of a dark core, each its own tone and set; r(y) the radius, `moss`: how high
 *  it grows */
function stones(b, y0, y1, n, r, seed, { course = 0.92, proud = 0.05, moss = 0 } = {}) {
  const F = new Faces(), rows = Math.max(1, Math.round((y1 - y0) / course)), G = 0.035, H = (i, k) => hash2(i, k, seed);
  const ys = [y0];
  for (let j = 1; j < rows; j++) ys.push(lerp(y0, y1, (j + 0.3 * (H(j, 91) - 0.5)) / rows));
  ys.push(y1);
  for (let j = 0; j < rows; j++) {
    const lo = ys[j], hi = ys[j + 1], joint = (k) => ((k + 0.5 * (j % 2) + 0.34 * (H(j, ((k % n) + n) % n) - 0.5)) / n) * TAU;
    for (let k = 0; k < n; k++) {
      const a0 = joint(k), a1 = joint(k + 1), ym = (lo + hi) / 2, R0 = r(lo), R1 = r(hi), h = H(j + 7, k);
      const p = proud * (0.2 + h) + (h > 0.93 ? 0.07 : 0), g = G / R0, u0 = a0 + g, u1 = a1 - g, A = lo + G, B = hi - G;
      const tone = mix(h < 0.18 ? STONE.cool : h > 0.72 ? STONE.warm : STONE.mid, STONE.low, 0.32 * H(k, j + 40));
      const m = moss ? clamp((moss * (0.1 + 1.1 * H(k + 3, j)) - (ym - y0)) / (0.55 * moss), 0, 1) : 0, hexLo = mix(mix(tone, STONE.low, 0.3), STONE.mossDark, m * 0.9), hexHi = mix(mix(tone, STONE.hi, 0.45), STONE.moss, m * 0.85);
      const q = (rr, a, y) => at(rr, a, y), f0 = R0 + p, f1 = R1 + p, b1 = R1 - 0.17;
      F.q(q(f0, u0, A), q(f0, u1, A), q(f1, u1, B), q(f1, u0, B), hexLo, hexHi);
      F.q(q(f1, u0, B), q(f1, u1, B), q(b1, u1, B), q(b1, u0, B), hexHi, mix(hexHi, STONE.low, 0.5));   // (its other sides are lost in the joint)
    }
  }
  b.cyl(r(y1) - 0.17, r(y0) - 0.17, y1 - y0 + 0.3, STONE.joint, { y: (y0 + y1) / 2, seg: 24, open: true, outline: false });
  F.into(b);
}
/** a flat spiral standing up: `turns` of it, r wide, its outer end at the foot */
const curl = (r, turns, n) => Array.from({ length: n }, (_, i) => { const k = i / (n - 1), a = -Math.PI / 2 + k * turns * TAU, q = r * (1 - 0.86 * k); return [Math.cos(a) * q, Math.sin(a) * q + r, 0]; });
/** a straight bar from p to q, w thick (a square section) */
function bar(b, p, q, w, color, o = {}) {
  const v = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), L = v.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.divideScalar(L)));
  return b.cyl(w * 0.7, w * 0.7, L, color, { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, z: (p[2] + q[2]) / 2, rx: e.x, ry: e.y, rz: e.z, seg: 4, open: true, ...o });
}
/** a ring of wedge stones round a hole in a wall that looks along +z: from angle a0 to a1 (0 up, clockwise), radii r0-r1, from z0 out to z1 */
function voussoirs(F, x, y, r0, r1, z0, z1, n, seed, a0 = 0, a1 = TAU) {
  for (let i = 0; i < n; i++) {
    const g = 0.012 / r0, u = lerp(a0, a1, i / n) + g, v = lerp(a0, a1, (i + 1) / n) - g, h = hash2(i, 3, seed), t = mix(h > 0.6 ? STONE.warm : STONE.mid, STONE.low, 0.25 * h), hi = mix(t, STONE.hi, 0.4), R = r1 + 0.05 * (h - 0.4);
    const p = (r, a, z) => [x + Math.sin(a) * r, y + Math.cos(a) * r, z];
    F.q(p(r0, u, z1), p(r0, v, z1), p(R, v, z1), p(R, u, z1), t, hi);
    F.q(p(R, u, z1), p(R, v, z1), p(R, v, z0), p(R, u, z0), hi);
    F.q(p(r0, v, z1), p(r0, u, z1), p(r0, u, z0), p(r0, v, z0), STONE.low);
  }
}

/** the porch and its door, looking along +z from the tower's axis: a stone arch under a slate hood, a round-headed oak door with a brass gear for a lock and
 *  a moth's face in it, an empty lamp hook beside it */
function porch() {
  const b = new GB(), F = new Faces(), P = TOWER.porch, z1 = P.r, z0 = 4.0, w = P.hw, spring = 1.72, rd = 0.66, zf = z1 - 0.02;
  const arch = (r, n, y = spring) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI / 2 - (i / n) * Math.PI; return [Math.sin(a) * r, y + Math.cos(a) * r]; });
  // its sides and the vault over them, then the front round the door
  const prof = [[w, -0.4], ...arch(w, 8), [-w, -0.4]];
  for (let i = 0; i + 1 < prof.length; i++) { const [xa, ya] = prof[i], [xb, yb] = prof[i + 1]; F.q([xa, ya, z1], [xa, ya, z0], [xb, yb, z0], [xb, yb, z1], ya < 0 || yb < 0 ? STONE.cool : STONE.mid); }
  for (const s of [-1, 1]) for (const [ya, yb, k] of [[-0.4, 0.42, 1], [0.42, 1.06, 2], [1.06, spring, 3]]) {
    const xa = s * rd, xb = s * w, t = [STONE.warm, STONE.mid, STONE.cool, STONE.mid][(k + (s > 0 ? 1 : 0)) % 4], m = ya < 0 ? mix(t, STONE.moss, 0.55) : t, [l, r] = s > 0 ? [xa, xb] : [xb, xa];
    F.q([l, ya + 0.02, z1], [r, ya + 0.02, z1], [r, yb - 0.02, z1], [l, yb - 0.02, z1], m, mix(t, STONE.hi, 0.35));
    F.q([s * rd, ya, z1], [s * rd, ya, z1 - 0.3], [s * rd, yb, z1 - 0.3], [s * rd, yb, z1], STONE.low);
    if (s < 0) F.q([s * rd, yb, z1], [s * rd, yb, z1 - 0.3], [s * rd, ya, z1 - 0.3], [s * rd, ya, z1], STONE.low);
  }
  voussoirs(F, 0, spring, rd, w + 0.03, z1 - 0.3, z1 + 0.05, 9, 5, -Math.PI / 2, Math.PI / 2);
  // the slate hood: courses along the vault, out over the door
  const hood = arch(w + 0.13, 8).map(([x, y]) => [x * 1.04, y + 0.03]), over = arch(w + 0.2, 8).map(([x, y]) => [x * 1.04, y + 0.03]);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
    const za = lerp(z1 + 0.24, z0, j / 4), zb = lerp(z1 + 0.24, z0, (j + 1) / 4), A = over[i], B = over[i + 1], a = hood[i], c = hood[i + 1], t = SLATE[(i * 3 + j * 5) % 4];
    F.q([A[0], A[1], za], [a[0], a[1], zb], [c[0], c[1], zb], [B[0], B[1], za], t, mix(t, 0x8d86a8, 0.12));
    if (!j) { F.q([a[0], a[1], za], [A[0], A[1], za], [B[0], B[1], za], [c[0], c[1], za], SLATE[2]); F.q([a[0], a[1], za - 0.3], [a[0], a[1], za], [c[0], c[1], za], [c[0], c[1], za - 0.3], 0x2f2a3a); }
  }
  F.into(b);
  b.ol.push(new THREE.ExtrudeGeometry(new THREE.Shape([[w, -0.3], ...arch(w + 0.14, 8), [-w, -0.3]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: z1 + 0.2 - z0, bevelEnabled: false }).translate(0, 0, z0));
  // the door: five oak planks under an arch, brass straps
  const D = new Faces(), top = (x) => spring + Math.sqrt(Math.max(0, rd * rd - x * x)), z = z1 - 0.2;
  for (let i = 0; i < 5; i++) {
    const xa = lerp(-rd, rd, i / 5) + 0.012, xb = lerp(-rd, rd, (i + 1) / 5) - 0.012, t = [WOOD.oak, 0x7a5740, 0x62442f, 0x745139, 0x684a35][i];
    D.q([xa, 0, z], [xb, 0, z], [xb, top(xb), z], [xa, top(xa), z], mix(t, WOOD.oakDark, 0.35), t);
  }
  D.q([-rd, -0.1, z - 0.02], [rd, -0.1, z - 0.02], [rd, 2.42, z - 0.02], [-rd, 2.42, z - 0.02], WOOD.oakDark);
  D.into(b);
  for (const y of [0.42, 1.98]) { b.box(1.16, 0.1, 0.03, DUSK.brass, { y, z: z + 0.015, outline: false }); for (const x of [-0.46, 0.46]) b.sphere(0.035, 0xd9b566, { x, y, z: z + 0.035, ws: 5, hs: 3, outline: false }); }
  b.box(1.7, 0.16, 0.62, 0, { y: 0.0, z: z1 + 0.24, colorFn: (x, y) => mix(STONE.low, STONE.mid, y * 6) });   // the doorstep
  // the lock: a gear as wide as two hands, and in it a moth: two round eyes, furred cheeks, feelers, folded wings
  const gy = 1.18, gz = z + 0.03;
  b.cyl(0.345, 0.345, 0.06, DUSK.brassDark, { y: gy, z: gz, rx: Math.PI / 2, seg: 20 });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.box(0.1, 0.1, 0.055, DUSK.brass, { x: Math.sin(a) * 0.37, y: gy + Math.cos(a) * 0.37, z: gz, rz: -a, outline: false }); }
  b.torus(0.3, 0.035, 0xd2ab5c, { y: gy, z: gz + 0.035, rs: 4, ts: 20, outline: false });
  for (const s of [-1, 1]) {
    const wing = new THREE.Shape([[0.02, 0.05], [0.13, 0.1], [0.225, 0.04], [0.2, -0.06], [0.235, -0.13], [0.13, -0.2], [0.03, -0.12]].map(([x, y]) => new THREE.Vector2(x * s, y)));
    b.add(new THREE.ShapeGeometry(wing), s > 0 ? 0xc79a4a : 0xc79a4a, { y: gy, z: gz + 0.042, sx: 1, outline: false, colorFn: (x, y) => mix(0xa47a36, 0xe2c078, clamp((y - gy + 0.2) / 0.3, 0, 1)) });
    b.sphere(0.052, 0xf4e6c0, { x: s * 0.062, y: gy + 0.055, z: gz + 0.075, ws: 8, hs: 6, outline: false });
    b.sphere(0.026, 0x2b2238, { x: s * 0.062, y: gy + 0.055, z: gz + 0.115, ws: 6, hs: 4, outline: false });
    b.tube([[s * 0.03, gy + 0.12, gz + 0.06], [s * 0.08, gy + 0.21, gz + 0.06], [s * 0.15, gy + 0.225, gz + 0.06], [s * 0.165, gy + 0.18, gz + 0.06]], 0.011, 0xe2c078, { tseg: 6, rs: 3, outline: false });
  }
  b.sphere(0.075, 0xe2c078, { y: gy - 0.03, z: gz + 0.05, sy: 1.3, sz: 0.7, ws: 8, hs: 6, outline: false });
  b.cyl(0.018, 0.018, 0.03, 0x2b2238, { y: gy - 0.075, z: gz + 0.1, rx: Math.PI / 2, seg: 6, outline: false });   // the keyhole
  // a lamp hook with no lamp on it
  b.add(limb([[-0.82, 1.42, z1 - 0.02], [-0.82, 1.62, z1 + 0.16], [-0.82, 1.68, z1 + 0.36], [-0.82, 1.58, z1 + 0.5], [-0.82, 1.45, z1 + 0.47], [-0.82, 1.42, z1 + 0.38]], [0.034, 0.03, 0.028, 0.026, 0.022, 0.012], 4, { ref: [1, 0, 0] }), DUSK.brass, {});
  return b;
}

/** the round window's frame and bars on the wall, looking along +z (its panes: js/realms/landmarks-view.js) */
function windowFrame(b) {
  const W = TOWER.window, z = towerR(W.y), F = new Faces(), g = new GB();
  voussoirs(F, 0, W.y, W.r, W.r + 0.27, z - 0.25, z + 0.2, 12, 9);
  F.into(g);
  g.cyl(W.r + 0.02, W.r + 0.02, 0.04, 0x2f2a3a, { y: W.y, z: z + 0.05, rx: Math.PI / 2, seg: 20, outline: false });
  for (const [w, h] of [[W.r * 2, 0.06], [0.06, W.r * 2]]) g.box(w, h, 0.05, DUSK.brass, { y: W.y, z: z + 0.13, outline: false });
  g.torus(W.r * 0.5, 0.025, DUSK.brass, { y: W.y, z: z + 0.13, rs: 4, ts: 16, outline: false });
  g.torus(W.r, 0.04, DUSK.brassDark, { y: W.y, z: z + 0.16, rs: 4, ts: 20, outline: false });
  g.ol.push(new THREE.CylinderGeometry(W.r + 0.27, W.r + 0.27, 0.42, 16).rotateX(Math.PI / 2).translate(0, W.y, z));
  // the balcony's two struts, from the wall below it
  for (const s of [-1, 1]) bar(g, [s * 0.95, 14.9, towerR(14.9) - 0.1], [s * 1.2, 17.75, 6.9], 0.16, WOOD.beam);
  bar(g, [-1.45, 17.72, 6.75], [1.45, 17.72, 6.75], 0.13, WOOD.dark);
  b.merge(g, { ry: -TOWER.dir * D2R + Math.PI });
}

/** the posts, rails across them and crossed braces of the stair's frame */
function frame(b) {
  for (const [x, z, top] of TOWER_POSTS) {
    b.cyl(0.095, 0.125, top + 0.6, 0, { x, z, y: (top - 0.6) / 2, seg: 7, colorFn: (px, y) => mix(WOOD.dark, WOOD.post, clamp(y / 3, 0, 1)) });
    b.cyl(0.13, 0.13, 0.1, DUSK.brassDark, { x, z, y: top, seg: 7, outline: false });
    b.cyl(0.2, 0.24, 0.3, 0, { x, z, y: 0.05, seg: 6, colorFn: (px, y) => mix(STONE.low, STONE.mid, y * 4) });   // its footing
  }
  const W = -8.17, M = -6.7, E = -5.23;
  // under each landing, across the lines; along the west face crossed braces, two storeys at a time
  for (let k = 1; k < 6; k++) { const z = k % 2 ? -5.25 : 5.25, y = k * 3 - 0.32; bar(b, [W, y, z], [k % 2 ? E : -5.45, y, z], 0.12, WOOD.beam); }
  for (const [za, zb] of [[5.25, 1.75], [1.75, -1.75], [-1.75, -5.25]]) for (const y of [0.9, 6.9]) {
    const f = za === 1.75 ? 1 : 0;
    bar(b, [W, y + (f ? 5.4 : 0), za], [W, y + (f ? 0 : 5.4), zb], 0.075, WOOD.beam, { outline: false });
  }
  for (const y of [6.3, 12.3]) for (const [za, zb] of [[5.25, 1.75], [1.75, -1.75], [-1.75, -5.25]]) bar(b, [W, y, za], [W, y, zb], 0.085, WOOD.beam);
  // tied back to the wall
  for (const [z, y] of [[-1.75, 5.2], [-1.75, 11.2], [1.2, 8.2], [1.2, 13.4]]) bar(b, [M, y, z], [-Math.sqrt(towerR(y) ** 2 - z * z) + 0.1, y, z], 0.1, WOOD.beam);
}

function lampRoom(b) {
  const T = TOWER, F = new Faces(), n = 16, ring = (r, a, y) => at(r, a, y);
  // the gallery: brackets, a flared slab, a brass rail
  for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * TAU, [x, , z] = at(3.62, a, 0); b.box(0.24, 0.62, 0.55, 0, { x, z, y: 19.98, ry: a, outline: false, colorFn: (px, y) => mix(STONE.low, STONE.mid, (y - 19.7) * 1.6) }); }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, c = ((i + 1) / n) * TAU, t = i % 2 ? STONE.mid : STONE.warm;
    F.q(ring(3.95, a, 20.28), ring(3.95, c, 20.28), ring(4.02, c, 20.6), ring(4.02, a, 20.6), mix(t, STONE.low, 0.3), t);
    F.q(ring(4.02, a, 20.6), ring(4.02, c, 20.6), ring(2.7, c, 20.62), ring(2.7, a, 20.62), STONE.hi, STONE.mid);
    F.q(ring(3.4, a, 20.26), ring(3.4, c, 20.26), ring(3.95, c, 20.28), ring(3.95, a, 20.28), STONE.low);
    F.q(ring(3.0, a, 20.6), ring(3.0, c, 20.6), ring(3.0, c, T.glass[0]), ring(3.0, a, T.glass[0]), mix(t, STONE.low, 0.2), STONE.hi);
    F.q(ring(3.0, a, T.glass[0]), ring(3.0, c, T.glass[0]), ring(2.74, c, T.glass[0]), ring(2.74, a, T.glass[0]), STONE.hi);
    F.q(ring(2.74, c, 20.62), ring(2.74, a, 20.62), ring(2.74, a, T.glass[0]), ring(2.74, c, T.glass[0]), STONE.low);
  }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, [x, , z] = at(3.88, a, 0); b.cyl(0.028, 0.028, 0.86, DUSK.brass, { x, z, y: 21.02, seg: 4, open: true, outline: false }); }
  for (const y of [21.05, 21.45]) b.torus(3.88, 0.032, DUSK.brass, { y, rx: Math.PI / 2, rs: 3, ts: 20, outline: false });
  // eight brass ribs round the glass and the hoops that hold them
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU, [x, , z] = at(2.93, a, 0); b.box(0.13, T.glass[1] - T.glass[0], 0.13, 0, { x, z, y: (T.glass[0] + T.glass[1]) / 2, ry: a, colorFn: (px, y) => mix(DUSK.brassDark, DUSK.brass, clamp((y - 21.2) / 1.6, 0, 1)) }); }
  for (const y of [T.glass[0] + 0.03, 22.6, T.glass[1] - 0.04]) b.torus(2.93, 0.055, DUSK.brass, { y, rx: Math.PI / 2, rs: 3, ts: 20, outline: false });
  // the cap: eight courses of slates on a flared cone, a dark ceiling under them
  const prof = [[0, 3.98], [0.1, 3.42], [0.22, 2.92], [0.36, 2.36], [0.51, 1.78], [0.67, 1.2], [0.83, 0.64], [1, 0.16]].map(([k, r]) => [r, T.cap + k * CONE]), m = 20;
  for (let j = 0; j + 1 < prof.length; j++) for (let i = 0; i < m; i++) {
    const o = j % 2 ? 0.5 : 0, a = ((i + o) / m) * TAU, c = ((i + 1 + o) / m) * TAU, [r0, ya] = prof[j], [r1, yb] = prof[j + 1], t = SLATE[Math.floor(hash2(i, j, 31) * 4)], lip = j ? 0.05 : 0;
    F.q(ring(r0 + lip, a, ya - lip), ring(r0 + lip, c, ya - lip), ring(r1, c, yb), ring(r1, a, yb), mix(t, 0x2f2a3a, 0.2), mix(t, 0x857da0, 0.16));
    if (lip) F.q(ring(r0 - 0.04, a, ya - lip), ring(r0 - 0.04, c, ya - lip), ring(r0 + lip, c, ya - lip), ring(r0 + lip, a, ya - lip), 0x2f2a3a);
    else F.t(ring(r0, c, ya), ring(r0, a, ya), [0, ya + 0.25, 0], 0x3a3446);
  }
  F.into(b);
  b.sphere(0.24, DUSK.brass, { y: T.cap + CONE + 0.07, ws: 8, hs: 6 });
  b.tube(curl(0.24, 1.9, 17).map(([x, y]) => [x * 0.7071, T.cap + CONE + 0.25 + y, x * 0.7071]), 0.045, 0xd2ab5c, { tseg: 24, rs: 4 });   // the Spiral, broadside to the door's side
}

/** what grows on it: cushions of moss at its foot, two vines up the sunny side with coral blossoms */
function growth(b) {
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + 0.4, r = 4.62 + 0.12 * hash2(i, 2, 77), s = 0.38 + 0.3 * hash2(i, 5, 77), [x, , z] = at(r, a, 0); if (Math.abs(((a - (-TOWER.dir * D2R + Math.PI)) % TAU + TAU * 1.5) % TAU - Math.PI) < 0.4) continue; b.sphere(s, 0, { x, z, y: 0.02, sy: 0.6, ws: 7, hs: 3, t1: Math.PI / 2, outline: false, colorFn: (px, y) => mix(STONE.mossDark, 0x97b266, y * 2.2) }); }
  const F = new Faces();
  for (const [a0, len, lean] of [[2.5, 7.4, 0.05], [2.72, 5.2, -0.06], [0.7, 6.2, 0.07]]) {
    const pts = [], n = 7, on = (k) => { const y = -0.2 + len * k, a = a0 + lean * k * 3 + 0.05 * Math.sin(k * 9 + a0); return [a, y]; };
    for (let i = 0; i <= n; i++) { const [a, y] = on(i / n); pts.push(at(towerR(y) + 0.09, a, y)); }
    b.add(limb(pts, pts.map((_, i) => 0.06 * (1 - i / (n + 1)) + 0.015), 4, { open: true }), 0x5b5a3c, { outline: false });
    for (let i = 0; i < 18; i++) {
      const k = 0.06 + (i / 18) * 0.94, [a, y] = on(k), side = i % 2 ? 1 : -1, s = 0.42 * (1.15 - 0.45 * k), r = towerR(y) + 0.13, blossom = i % 7 === 5;
      const p = (u, v, d) => at(r + d, a + (side * u) / r, y + v), t = [0x3fa79a, 0x4f8f58, 0x6fae62][i % 3];
      if (blossom) { for (let q = 0; q < 5; q++) { const e = (q / 5) * TAU, f = ((q + 1) / 5) * TAU, z = (g, w, d) => p(0.12 + Math.sin(g) * w, Math.cos(g) * w, d); F.t(z(e, 0, 0.09), z(side > 0 ? f : e, 0.13, 0.05), z(side > 0 ? e : f, 0.13, 0.05), DUSK.gold, DUSK.coral, 0xffc3ae); } continue; }
      const A = p(0, 0, 0), B = p(s * 0.55, -s * 0.45, 0.07), C = p(s * 1.25, -s * 0.1, 0.02), E = p(s * 0.6, s * 0.4, 0.05);
      if (side > 0) F.q(A, B, C, E, mix(t, 0x23453a, 0.25), t); else F.q(A, E, C, B, mix(t, 0x23453a, 0.25), t);
    }
  }
  F.into(b);
}

/** the Tower from afar (≤ 600 triangles): its bands of stone, the porch, the stair as slabs, the lamp room, the cap */
function proxy() {
  const b = new GB(), T = TOWER;
  for (let i = 0; i < 6; i++) { const y0 = -0.6 + i * 3.48, y1 = y0 + 3.48; b.cyl(towerR(y1), towerR(y0) + (i ? 0 : 0.25), 3.48, 0, { y: (y0 + y1) / 2, seg: 10, open: true, colorFn: (x, y) => mix(mix(STONE.mid, i ? [STONE.mid, STONE.warm, STONE.cool][i % 3] : STONE.moss, i ? 0.3 : 0.5), STONE.low, 0.14 + (y - y0 < 1 ? 0.16 : 0)) }); }   // (its stones run together that far off: bands of their tones)
  b.cyl(4.02, 3.7, 0.5, STONE.warm, { y: 20.4, seg: 12 });
  b.cyl(3.0, 3.0, 0.7, STONE.mid, { y: 20.95, seg: 12, open: true });
  b.cyl(2.86, 2.86, T.glass[1] - T.glass[0], 0x6b6478, { y: (T.glass[0] + T.glass[1]) / 2, seg: 8, open: true });
  b.cone(3.98, 0.8, SLATE[1], { y: T.cap + 0.4, seg: 12 }); b.cone(3.1, 2.55, SLATE[0], { y: T.cap + 1.8, seg: 12 });
  b.sphere(0.32, DUSK.brass, { y: T.cap + CONE + 0.35, ws: 5, hs: 3, sy: 1.4 });
  const yaw = -T.dir * D2R + Math.PI, [wx, wz] = around(towerR(T.window.y) + 0.02), [px, pz] = around(5.6);
  b.cyl(0.95, 0.95, 0.35, STONE.warm, { x: wx, y: T.window.y, z: wz, rx: Math.PI / 2, ry: yaw, order: 'YXZ', seg: 8, outline: false });
  b.cyl(0.66, 0.66, 0.42, 0x4a4458, { x: wx, y: T.window.y, z: wz, rx: Math.PI / 2, ry: yaw, order: 'YXZ', seg: 8, outline: false });
  b.box(1.9, 2.7, 2.6, STONE.mid, { x: px, y: 1.25, z: pz, ry: yaw });
  for (const D of towerDecks()) {
    const L = Math.hypot(D.bx - D.ax, D.bz - D.az), s = Math.hypot(L, D.y1 - D.y0);
    b.box(D.w + 0.1, 0.34, s, D.steps ? 0x8a6d4c : 0x9b7b56, { x: (D.ax + D.bx) / 2, y: (D.y0 + D.y1) / 2 - 0.2, z: (D.az + D.bz) / 2, ry: Math.atan2(D.bx - D.ax, D.bz - D.az), rx: -Math.atan2(D.y1 - D.y0, L), order: 'YXZ' });
  }
  for (const i of [0, 3, 4, 6, 9]) { const [x, z, top] = TOWER_POSTS[i]; b.box(0.24, top + 0.5, 0.24, WOOD.post, { x, z, y: (top - 0.5) / 2, outline: false }); }
  return b.build();
}

/** the Tower (≤ 7,000 triangles, its proxy ≤ 600) */
export const towerModel = inSteps(function* () {   // (S-087b: a few courses of stone at a time, js/props.js propSteps)
  const b = new GB(), yaw = -TOWER.dir * D2R + Math.PI;
  b.cyl(4.68, 4.86, 1.3, 0, { y: 0.0, seg: 20, open: true, outline: false, colorFn: (x, y) => mix(STONE.joint, STONE.mossDark, 0.4) });
  stones(b, -0.35, 0.62, 13, () => 4.82, 3, { course: 1, proud: 0.09, moss: 1.3 });
  b.cyl(4.55, 4.86, 0.12, 0, { y: 0.66, seg: 26, open: true, outline: false, colorFn: () => mix(STONE.mid, STONE.moss, 0.45) });
  yield;
  stones(b, 0.68, 17.4, 14, towerR, 1, { moss: 3.4 });
  yield;
  stones(b, 17.4, 17.95, 18, (y) => towerR(y) + 0.12, 2, { course: 0.6, proud: 0.03 });   // a string course under the window
  stones(b, 17.95, 20.3, 14, towerR, 6);
  b.ol.push(new THREE.CylinderGeometry(towerR(19.75), 4.6, 19.4, 20).translate(0, 10.0, 0));
  yield;
  const P = porch(); b.merge(P, { ry: yaw });
  yield;
  windowFrame(b); frame(b);
  yield;
  lampRoom(b); growth(b);
  yield;
  b.ol.push(new THREE.CylinderGeometry(4.02, 3.6, 0.9, 20).translate(0, 20.15, 0), new THREE.CylinderGeometry(3.0, 3.0, 0.7, 16).translate(0, 20.95, 0),
    new THREE.LatheGeometry([[3.98, 0], [3.42, 0.1], [2.92, 0.22], [2.36, 0.36], [1.78, 0.51], [1.2, 0.67], [0.64, 0.83], [0.16, 1]].map(([r, k]) => new THREE.Vector2(r, TOWER.cap + k * CONE)), 20));
  const X = proxy();
  yield;
  return { ...b.build(), lod: { geo: X.geo, hull: X.ol, band: [112, 124], ink: [1e9, 2e9] } };
});
