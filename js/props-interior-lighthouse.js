// Pinch's Lighthouse inside (S-075b; docs/roadmap/bible/atlas-home.md#lighthouse, ART BRIEF `lighthouse_inside`): the pieces of
// js/realms/interiors/lighthouse.js, built in code and drawn by the interior kit (js/props-interior.js: addPieces), as the
// house furniture is (js/props-interior-home.js: origin on the floor, front toward +z, wall pieces with their back at z = 0).
//  - The tower's shell: lh_wall (cream plaster, a coral stripe), lh_corner across each corner of a room (its origin the corner
//    itself), so the square rooms read as round, lh_porthole on a `w` tile, lh_arch and lh_door the way out.
//  - The stair: lh_stair spirals up through the Keeper's Room ceiling, lh_well is its top in the Lamp Room's floor.
//  - Pinch's things: lh_hammock (a crab-shaped dent in it), lh_ship (in its bottle, with a tiny crab), lh_lantern, lh_rope.
//  - lh_lamp, the great lamp's foot, cage and cap: the glass in it is lampGlass(), which js/lighthouse-mod.js turns and lights.
//    lh_shelf, the bottle shelf: a niche a slot (js/content/lighthouse.js); the bottles are that module's too.
//  - Set of all of them ≤ 4,500 tris, ≤ 600 a piece. A GLB under a piece's own key (the commented slots in assets/manifest.js)
//    replaces it.
import * as THREE from 'three';
import { addPieces, parts } from './props-interior.js';
import { faces, stairWell } from './props-interior-home.js';
import { HOME_CEIL, LIGHTHOUSE_FURNITURE } from './realms/recipes/interior.js';
import { BOTTLE_SHELF, BOTTLE_SLOTS } from './content/lighthouse.js';

/** its colours: the tower's own outside (js/props.js landmarkParts 'shores'), dark wood, brass, bottle glass */
export const LH = { cream: 0xfff6e2, coral: 0xff7a6a, stone: 0xb8aca0, door: 0x4a6aa8, wood: 0x5a3a24, plank: 0x8a5e3a, brass: 0xd9a83e, gold: 0xffe08a, amber: 0xeb9a2c, glass: 0x9fd8c8, rope: 0xd2b078, glow: 0xffcf8a };
const UP = -Math.PI / 2, TAU = Math.PI * 2, plain = { outline: false };
/** the coral stripe and the stone foot along the walls: [middle, height] (m) */
const STRIPE = [2.28, 0.56], FOOT = [0.1, 0.2];

/** a tube of radius r through pts */
function tube(b, pts, r, c, o = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  return b.add(new THREE.TubeGeometry(curve, o.tseg || 6, r, o.rs || 4, false), c, o);
}
/** triangles of g seen from inside: wound the other way, their normals turned */
function inside(g) {
  const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position.array;
  for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const v = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = v; }
  q.computeVertexNormals();
  return q;
}

// ---------------------------------------------------------------- the shell
function lhWall() {
  const o = parts(), b = o.prop;
  if (b.painted('lh_wall')) return o;
  o.wall.box(2, 3.2, 2, 0xffffff, { y: 1.6 });   // (the plaster's own cream)
  b.box(2.03, STRIPE[1], 2.03, LH.coral, { y: STRIPE[0], ...plain }).box(2.05, FOOT[1], 2.05, LH.stone, { y: FOOT[0], ...plain });
  return o;
}
function lhCorner() {
  const o = parts(), b = o.prop, z = Math.SQRT2, w = 2 * z;
  if (b.painted('lh_corner')) return o;
  o.wall.quad(w, HOME_CEIL, 0xffffff, { y: HOME_CEIL / 2, z });
  b.box(w + 0.04, STRIPE[1], 0.06, LH.coral, { y: STRIPE[0], z: z - 0.015, ...plain }).box(w + 0.06, FOOT[1], 0.06, LH.stone, { y: FOOT[0], z: z - 0.005, ...plain });
  return o;
}
/** a brass-rimmed porthole and its pane, the outside's card (js/window-card.js) */
const PANE = { y: 1.5, r: 0.5 };
const pane = (o) => o.window.add(new THREE.CircleGeometry(PANE.r, 20), 0xffffff, { y: PANE.y, z: 0.03, uv: 'own', glow: 1, outline: false });
function lhPorthole() {
  const o = parts(), b = o.prop, { y, r: R } = PANE;
  pane(o);
  if (b.painted('lh_porthole')) return o;
  b.torus(R + 0.07, 0.1, LH.door, { y, z: 0.03, rs: 4, ts: 16 }).torus(R + 0.01, 0.035, LH.brass, { y, z: 0.1, rs: 4, ts: 16, ...plain });
  for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU; b.octa(0.034, LH.brass, { x: Math.sin(a) * (R + 0.09), y: y + Math.cos(a) * (R + 0.09), z: 0.12, ...plain }); }
  return o;
}
/** the way out's opening: round-topped, a coral rib round it on either face */
function lhArch() {
  const o = parts(), s = new THREE.Shape();
  if (o.prop.painted('lh_arch')) return o;
  s.moveTo(-1, 3.2); s.lineTo(-1, 1.9); s.absellipse(0, 1.9, 1, 0.7, Math.PI, 0, true); s.lineTo(1, 3.2); s.lineTo(-1, 3.2);
  o.wall.extrude(s, 2, 0xffffff, { curve: 7 });
  for (const z of [-1, 1]) tube(o.prop, [[-1, 0, z], [-1, 1.2, z], [-0.96, 2.05, z], [-0.6, 2.5, z], [0, 2.64, z], [0.6, 2.5, z], [0.96, 2.05, z], [1, 1.2, z], [1, 0, z]], 0.1, LH.coral, { tseg: 12, rs: 4, ...plain });
  return o;
}
/** the inside of the tower's blue door */
function lhDoor() {
  const o = parts(), b = o.prop, W = 1.9, T = 2.5, plank = (x) => (Math.floor((x + W / 2) / 0.38) % 2 ? LH.door : 0x43609a);
  if (b.painted('lh_door')) return o;
  b.box(W, T, 0.16, 0, { y: T / 2, colorFn: plank });
  for (const y of [0.45, 1.95]) b.box(W, 0.13, 0.05, LH.wood, { y, z: 0.1, ...plain });
  b.torus(0.25, 0.05, LH.brass, { y: 1.42, z: 0.1, rs: 4, ts: 12, ...plain }).disc(0.24, 0xcfe9f5, { y: 1.42, z: 0.1, seg: 12, glow: 0.4, ...plain });
  b.ico(0.075, LH.brass, { x: 0.7, y: 1.12, z: 0.14, ...plain });
  return o;
}

// ---------------------------------------------------------------- the stair
/** the spiral stair up: its first step at the front, two thirds of a turn and more round a post, through a hatch in the ceiling */
const SPIRAL = { steps: 10, rise: 0.272, turn: 0.6, from: -0.35 };
function lhStair() {
  const o = parts(), b = o.prop, { steps: n, rise, turn, from } = SPIRAL, top = HOME_CEIL - 0.17, rail = [];
  if (b.painted('lh_stair')) return o;
  b.cyl(0.085, 0.1, top, LH.wood, { y: top / 2, seg: 8 });
  for (let i = 0; i < n; i++) {
    const a = from + i * turn, y = (i + 1) * rise, s = Math.sin(a), c = Math.cos(a);
    b.box(0.82, 0.075, 0.42, i % 2 ? LH.plank : 0x9a6c44, { x: s * 0.5, z: c * 0.5, y: y - 0.04, ry: a - Math.PI / 2 });
    if (y + 0.72 > top) continue;
    b.box(0.035, 0.7, 0.035, LH.brass, { x: s * 0.86, z: c * 0.86, y: y + 0.35, ...plain });
    rail.push([s * 0.86, y + 0.72, c * 0.86]);
  }
  tube(b, rail, 0.035, LH.coral, { tseg: 12, rs: 4 });
  b.disc(0.86, 0xffe9bc, { y: top - 0.004, rx: Math.PI / 2, seg: 18, glow: 0.55, ...plain }).torus(0.9, 0.07, LH.wood, { y: top, rx: Math.PI / 2, rs: 3, ts: 14, ...plain });   // the lamp room's light in the hatch
  return o;
}
/** ... and its top in the floor above: the well with a rope rail round it, open where Pip steps off */
function lhWell() {
  const o = parts(), b = o.prop, h = 0.95;
  if (b.painted('lh_well')) return o;
  stairWell(b, { shade: 0x8f7a5c, glow: LH.glow, step: LH.plank, sill: LH.wood });
  for (const [w, d, x, z] of [[0.1, 2, -h, 0], [0.1, 2, h, 0], [2, 0.1, 0, -h]]) b.box(w, 0.1, d, LH.wood, { x, y: 0.05, z, ...plain });   // the kerb
  for (const x of [-h, h]) for (const z of [-h, h]) b.cyl(0.05, 0.06, 0.86, LH.wood, { x, y: 0.43, z, seg: 6 }).octa(0.08, LH.brass, { x, y: 0.89, z, ...plain });
  const sag = (p, q) => tube(b, [p, [(p[0] + q[0]) / 2, 0.62, (p[2] + q[2]) / 2], q], 0.028, LH.rope, { tseg: 6, rs: 4, ...plain });
  sag([-h, 0.78, h], [-h, 0.78, -h]); sag([-h, 0.78, -h], [h, 0.78, -h]); sag([h, 0.78, -h], [h, 0.78, h]);
  return o;
}

// ---------------------------------------------------------------- the Keeper's Room
/** Pinch's hammock between two posts, along z: cream and coral sailcloth, a dent the shape of a crab in the middle */
function lhHammock() {
  const o = parts(), b = o.prop, L = 0.92, W = 0.46, end = 1.28, at = (u, v) => [v * W * (0.72 + 0.28 * (1 - u * u)), 0.44 + 0.42 * u * u + 0.1 * v * v, u * L];
  if (b.painted('lh_hammock')) return o;
  for (const s of [-1, 1]) {
    b.cyl(0.055, 0.075, 1.4, LH.wood, { y: 0.7, z: s * end, seg: 7 }).box(0.62, 0.08, 0.13, LH.wood, { y: 0.04, z: s * end }).octa(0.09, LH.brass, { y: 1.4, z: s * end, ...plain });
    for (const v of [-1, 0, 1]) tube(b, [[0, 1.2, s * end], at(s, v)], 0.014, LH.rope, { tseg: 1, rs: 3, ...plain });
  }
  const n = 9, m = 4, up = [[], []], q = (i, j) => at((i / n) * 2 - 1, (j / m) * 2 - 1);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const A = q(i, j), B = q(i + 1, j), C = q(i + 1, j + 1), E = q(i, j + 1); up[i % 2].push(...A, ...B, ...C, ...A, ...C, ...E); }
  up.forEach((pts, i) => {   // cream stripes, coral ones; both faces
    const cloth = () => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), c = i ? LH.coral : LH.cream;
    b.add(cloth(), c, { flat: true, ...plain }).add(inside(cloth()), c, plain);
  });
  // the dent: a shell, two claws and three legs a side, lying on the cloth's own curve
  const D = 0xb86f4e, w = (z) => W * (0.72 + 0.28 * (1 - (z / L) ** 2)), on = ([k, f]) => { const x = -f, z = k; return [x, 0.462 + 0.42 * (z / L) ** 2 + 0.1 * (x / w(z)) ** 2, z]; }, dent = [];   // (k: to the crab's side, along the hammock; f: the way it faces, to the wall)
  const blob = (x, z, rx, rz, k) => { for (let i = 0; i < k; i++) { const q = (j) => on([x + Math.cos((j / k) * TAU) * rx, z - Math.sin((j / k) * TAU) * rz]); dent.push(...on([x, z]), ...q(i), ...q(i + 1)); } };
  const limb = (k0, f0, k1, f1, t) => {   // a strip t wide, seen from above
    const l = Math.hypot(k1 - k0, f1 - f0), nk = (-(f1 - f0) / l) * t / 2, nf = ((k1 - k0) / l) * t / 2, A = on([k0 + nk, f0 + nf]), B = on([k0 - nk, f0 - nf]), C = on([k1 + nk, f1 + nf]), E = on([k1 - nk, f1 - nf]);
    dent.push(...A, ...E, ...B, ...A, ...C, ...E);
  };
  blob(0, -0.05, 0.17, 0.21, 12);
  for (const s of [-1, 1]) {
    limb(s * 0.12, 0.06, s * 0.23, 0.2, 0.045);                                         // an arm, its claw open
    blob(s * 0.245, 0.24, 0.06, 0.07, 8); blob(s * 0.285, 0.33, 0.03, 0.08, 6); blob(s * 0.2, 0.33, 0.026, 0.07, 6);
    for (let i = 0; i < 3; i++) limb(s * 0.13, 0.0 - i * 0.08, s * 0.29, -0.04 - i * 0.12, 0.036);
  }
  b.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dent, 3)), D, { flat: true, ...plain });
  return o;
}
/** a wall shelf with a ship in a bottle: the bottle's back is glass seen from inside, its front open but for two glints */
function lhShip() {
  const o = parts(), b = o.prop, y = 1.18, z = 0.2, R = 0.19;
  if (b.painted('lh_ship')) { b.painted('lh_ship_glass'); return o; }
  b.rbox(1.1, 0.07, 0.4, 0.025, LH.plank, { y: 0.86, z: 0.2, seg: 1 });
  for (const s of [-1, 1]) {
    b.box(0.07, 0.3, 0.26, LH.wood, { x: s * 0.38, y: 0.69, z: 0.13 });
    b.box(0.07, 0.12, 0.3, LH.wood, { x: s * 0.2, y: 0.95, z, ...plain });   // the bottle's cradle
  }
  const half = (rt, rb, h, x) => b.add(inside(new THREE.CylinderGeometry(rt, rb, h, 9, 1, true, Math.PI / 2 + 0.25, Math.PI + 0.35)), 0xbfe8dc, { rz: UP, x, y, z, glow: 0.12, ...plain });
  half(R, R, 0.6, -0.08); half(0.07, R, 0.14, 0.29);
  b.cyl(0.062, 0.062, 0.12, LH.glass, { rz: UP, x: 0.42, y, z, seg: 8 }).cyl(0.05, 0.045, 0.09, 0xb07a48, { rz: UP, x: 0.505, y, z, seg: 7, ...plain });   // its neck, the cork
  b.disc(R, LH.glass, { ry: Math.PI / 2, x: -0.378, y, z, seg: 12, ...plain }).torus(R, 0.018, LH.glass, { ry: Math.PI / 2, x: -0.38, y, z, rs: 3, ts: 14, ...plain });   // the foot
  b.quad(0.42, 0.02, 0xffffff, { x: -0.1, y: y + 0.155, z: z + 0.115, rx: -0.9, glow: 0.5, ...plain }).quad(0.1, 0.016, 0xffffff, { x: 0.2, y: y + 0.12, z: z + 0.12, rx: -0.9, glow: 0.5, ...plain });
  // a putty sea, the hull, two masts, three sails and a pennant
  b.box(0.54, 0.05, 0.24, 0x5aa6c4, { x: -0.08, y: y - 0.135, z, ...plain });
  b.box(0.28, 0.06, 0.085, 0x9a5a34, { x: -0.08, y: y - 0.09, z, ...plain }).box(0.09, 0.05, 0.075, 0x9a5a34, { x: 0.06, y: y - 0.06, z, rz: 0.35, ...plain }).box(0.06, 0.05, 0.08, 0x9a5a34, { x: -0.2, y: y - 0.045, z, ...plain });
  for (const [x, h] of [[-0.13, 0.2], [0, 0.17]]) b.box(0.011, h, 0.011, LH.wood, { x, y: y - 0.06 + h / 2, z, ...plain });
  for (const [x, yy, w, h] of [[-0.13, 0.075, 0.1, 0.05], [-0.13, 0.01, 0.12, 0.06], [0, 0.035, 0.09, 0.09]]) b.box(w, h, 0.012, LH.cream, { x, y: y + yy, z: z + 0.014, glow: 0.1, ...plain });
  b.box(0.045, 0.022, 0.006, 0xd2463a, { x: -0.105, y: y + 0.135, z, ...plain });
  // its keeper: a crab the size of a pea
  b.ico(0.021, 0xe0432e, { x: 0.045, y: y - 0.022, z: z + 0.035, sx: 1.3, glow: 0.25, ...plain });
  for (const s of [-1, 1]) b.ico(0.0105, 0xe0432e, { x: 0.045 + s * 0.035, y: y - 0.006, z: z + 0.045, glow: 0.25, ...plain });
  return o;
}
/** a ship's lantern on an iron arm */
function lhLantern() {
  const o = parts(), b = o.prop, z = 0.36, y = 1.5;
  b.box(0.16, 0.34, 0.05, LH.wood, { y: 1.95, z: 0.025 });
  tube(b, [[0, 1.86, 0.04], [0, 2.02, 0.16], [0, 2.04, 0.36]], 0.025, LH.wood, { tseg: 4 });
  b.cyl(0.012, 0.012, 0.12, LH.wood, { y: 1.98, z, seg: 4, ...plain });
  b.lathe([[0.16, 0.27], [0.15, 0.3], [0.06, 0.4], [0.001, 0.42]], LH.coral, { y, z, seg: 8 });
  b.cyl(0.115, 0.115, 0.24, LH.glow, { y: y + 0.15, z, seg: 8, glow: 0.6, ...plain });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; b.box(0.018, 0.25, 0.018, LH.brass, { x: Math.sin(a) * 0.125, y: y + 0.15, z: z + Math.cos(a) * 0.125, ...plain }); }
  b.cyl(0.15, 0.13, 0.05, LH.brass, { y: y + 0.01, z, seg: 8 });
  return o;
}
/** a coil of rope with its end lying loose, a float beside it */
function lhRope() {
  const o = parts(), b = o.prop;
  if (b.painted('lh_rope')) return o;
  for (let i = 0; i < 4; i++) b.torus(0.27 - (i % 2) * 0.02, 0.05, i % 2 ? 0xc09a62 : LH.rope, { y: 0.05 + i * 0.085, x: Math.sin(i * 2) * 0.012, rx: UP, rs: 4, ts: 10 });
  tube(b, [[0.27, 0.35, 0], [0.33, 0.22, 0.1], [0.36, 0.05, 0.2], [0.22, 0.04, 0.38], [0.02, 0.04, 0.4]], 0.045, LH.rope, { tseg: 8 });
  return o;
}

// ---------------------------------------------------------------- the Lamp Room
/** the great lamp's glass: eight tall facets between two bevelled rims, gold and a deeper gold by turns, so that it is seen to
 *  turn; turned and lit by js/lighthouse-mod.js. y: its middle */
export const GLASS = { r: 0.46, y: 0.74, h: 0.5 };
export function lampGlass() {
  const o = parts(), b = o.prop, { r, h } = GLASS, A = TAU / 8;
  if (b.painted('lh_lamp_glass')) return b.build(true);
  for (const [rt, rb, hh, y] of [[r, r, h, 0], [r * 0.62, r, 0.17, h / 2 + 0.085], [r, r * 0.62, 0.17, -h / 2 - 0.085]]) {
    for (let i = 0; i < 8; i++) b.add(new THREE.CylinderGeometry(rt, rb, hh, 1, 1, true, i * A, A).toNonIndexed(), i % 2 ? LH.gold : LH.amber, { y, flat: true, glow: 1 });
  }
  for (let i = 0; i < 4; i++) { const a = ((i + 0.25) / 4) * TAU, d = r * Math.cos(Math.PI / 8) + 0.012; b.disc(0.12, 0xffe9a0, { x: Math.sin(a) * d, z: Math.cos(a) * d, ry: a, seg: 10, glow: 1.3, ...plain }); }   // a bull's-eye on every other face
  return b.build(true);
}
function lhLamp() {
  const o = parts(), b = o.prop, R = 0.62, lo = 0.26, hi = 1.21;
  if (b.painted('lh_lamp')) return o;
  b.lathe([[0.72, 0], [0.68, 0.07], [0.5, 0.11], [0.7, 0.2], [0.66, 0.26], [0.001, 0.26]], LH.plank, { seg: 8, ry: Math.PI / 8 });
  b.torus(R, 0.045, LH.brass, { y: lo + 0.03, rx: UP, rs: 4, ts: 12, ...plain }).torus(R, 0.045, LH.brass, { y: hi, rx: UP, rs: 4, ts: 12, ...plain });
  for (let i = 0; i < 4; i++) { const a = ((i + 0.5) / 4) * TAU; b.cyl(0.032, 0.032, hi - lo, LH.brass, { x: Math.sin(a) * R, y: (lo + hi) / 2, z: Math.cos(a) * R, seg: 5 }); }
  b.lathe([[0.001, 1.2], [0.7, 1.18], [0.72, 1.23], [0.46, 1.32], [0.12, 1.45], [0.001, 1.5]], LH.coral, { seg: 8, ry: Math.PI / 8 });
  b.octa(0.08, LH.brass, { y: 1.52, ...plain });
  return o;
}
/** the bottle shelf: a dark case against the wall, a round-topped niche for each of BOTTLE_SLOTS, a closed cupboard under them */
function lhShelf() {
  const o = parts(), b = o.prop, { w: W, h: T, d: D, niche: N } = BOTTLE_SHELF, r = N.w / 2, y0 = 0.42, back = 0x6e4a30;
  if (b.painted('lh_shelf')) return o;
  const s = new THREE.Shape();
  s.moveTo(-W / 2, y0); s.lineTo(W / 2, y0); s.lineTo(W / 2, 1.6); s.absellipse(0, 1.6, W / 2, T - 1.6, 0, Math.PI, false); s.lineTo(-W / 2, y0);
  for (const { x, y } of BOTTLE_SLOTS) { const q = new THREE.Path(); q.moveTo(x - r, y); q.lineTo(x + r, y); q.lineTo(x + r, y + N.h - r); q.absarc(x, y + N.h - r, r, 0, Math.PI, false); q.lineTo(x - r, y); s.holes.push(q); }
  const g = new THREE.ExtrudeGeometry(s, { depth: D - 0.02, bevelEnabled: false, curveSegments: 3 });
  g.translate(0, 0, 0.02);
  b.add(faces(g, (z) => z > -0.5), 0, { colorFn: (x, y, z) => (z > D - 0.03 ? LH.wood : 0x7a5436), ...plain });
  b.quad(W - 0.02, 1.2, back, { y: 1.06, z: 0.012, ...plain });
  b.box(W, y0, D - 0.03, 0x4a2f1c, { y: y0 / 2, z: (D - 0.03) / 2 });
  for (const x of [-0.78, 0, 0.78]) b.box(0.7, 0.28, 0.02, LH.plank, { x, y: 0.2, z: D - 0.02, ...plain }).octa(0.035, LH.brass, { x: x + 0.26, y: 0.2, z: D + 0.005, ...plain });
  for (const y of BOTTLE_SHELF.rows) b.box(W + 0.04, 0.035, 0.05, LH.brass, { y: y - 0.02, z: D, ...plain });
  b.box(W + 0.06, 0.05, D + 0.04, LH.plank, { y: y0 + 0.01, z: D / 2 + 0.01, ...plain });
  tube(b, [[-W / 2, 1.0, D - 0.02], [-W / 2, 1.6, D - 0.02], [-0.8, 1.69, D - 0.02], [0, 1.73, D - 0.02], [0.8, 1.69, D - 0.02], [W / 2, 1.6, D - 0.02], [W / 2, 1.0, D - 0.02]], 0.035, LH.brass, { tseg: 8, rs: 3, ...plain });
  g.dispose();
  return o;
}

const F = (name, build, tris, occ = false) => ({ [name]: { size: LIGHTHOUSE_FURNITURE[name].size, tris, occ, build, slot: name } });
/** the pieces this module adds to the interior kit */
export const LIGHTHOUSE_PIECES = {
  ...F('lh_hammock', lhHammock, 460), ...F('lh_ship', lhShip, 560), ...F('lh_lantern', lhLantern, 240), ...F('lh_rope', lhRope, 420),
  ...F('lh_porthole', lhPorthole, 420), ...F('lh_corner', lhCorner, 30, true), ...F('lh_shelf', lhShelf, 600, true),
  lh_wall: { size: [2.05, 3.2, 2.05], tris: 36, occ: true, build: lhWall },
  lh_arch: { size: [2.25, 3.2, 2.25], tris: 320, occ: true, build: lhArch },
  lh_door: { size: [1.9, 2.5, 0.25], tris: 180, occ: true, build: lhDoor },
  lh_stair: { size: [2, 3, 2], tris: 480, occ: true, build: lhStair, slot: 'lh_stair' },
  lh_well: { size: [2.1, 2.6, 2.1], tris: 460, occ: false, build: lhWell, slot: 'lh_well' },
  lh_lamp: { size: [1.5, 1.6, 1.5], tris: 440, occ: true, build: lhLamp, slot: 'lh_lamp' },
};
LIGHTHOUSE_PIECES.lh_porthole.overlay = pane;
// The painted beam and its wall bracket are placed only with the room kit installed.
function timber(piece, size) {
  return { size, occ: true, build() { const o = parts(); o.prop.painted(piece); return o; } };
}
addPieces({ lh_beams: timber('lh_beams', [2, 0.16, 2]), lh_beams_corner: timber('lh_beams_corner', [0.18, 0.3, 0.5]) });
addPieces(LIGHTHOUSE_PIECES);
