// The house furniture kit (S-054; docs/roadmap/bible/atlas-home.md#interiors, ART BRIEF `cottage_kit`): chunky rounded
// toy-like pieces for Pip's Nook, the cottages and the other small interiors, built in code and drawn by the interior
// kit (js/props-interior.js: addPieces; one InstancedMesh per piece and material). A home interior uses ≤ 24 types.
//  - Each piece's origin is on the floor at its middle, its front toward +z (wall pieces: their back at z = 0); its size is
//    FURNITURE's (js/realms/recipes/interior.js, which places it and gives it its collider box); ≤ 600 tris.
//  - The house itself: home_wall and home_ceiling on each wall and floor tile (js/props-interior.js layoutDungeon), and
//    home_window, the frame of a `w` wall tile's window, whose card (day or night) is the kit's `window` material.
//  - Pip's Nook (S-056a): its own furniture (NOOK_FURNITURE) and its own shell: nook_wall and nook_ceiling (roots for ribs),
//    nook_knothole (a round window), nook_stairwell (the stair down, under the floor) and the nook_lid over it; S-056b: the Keepsake Hollow's nook_shelf.
//  - Models: a GLB under the piece's own key (the commented slots in assets/manifest.js) replaces the code model.
import * as THREE from 'three';
import { addPieces, mix, parts } from './props-interior.js';
import { FURNITURE, NOOK_FURNITURE, HOME_CEIL } from './realms/recipes/interior.js';

/** the kit's colours (atlas-home.md `cottage_kit`, `nook_kit`) */
export const HOME = {
  wood: 0xa8723e, light: 0xc08850, dark: 0x7a4e2a, brick: [0xd9783a, 0xc96a34, 0xe38a4c], cloth: 0xf3e3c3, quilt: 0x7aa63a,
  patch: [0x8fd14f, 0xf3e3c3, 0x5f8f34, 0xf2c45a], seat: 0x8fa6c8, seatDark: 0x7a90b4, soot: 0x3a2a22, glow: 0xffcf8a,
};
const H = HOME, UP = -Math.PI / 2, plain = { outline: false };
/** four legs at ±x, ±z, h tall */
function legs(b, x, z, h, w, c = H.dark) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(w, h, w, c, { x: sx * x, y: h / 2, z: sz * z }); }

/** a bed under a patchwork quilt; patch: its patches' colours over H.quilt */
function bed(P, variant, patch = H.patch) {
  const o = parts(), b = o.prop;
  b.rbox(1.2, 0.98, 0.12, 0.05, H.wood, { y: 0.51, z: -1.04 });                  // the headboard and its foot
  b.rbox(1.2, 0.56, 0.12, 0.05, H.wood, { y: 0.3, z: 1.04 });
  for (const s of [-1, 1]) {
    b.box(0.08, 0.2, 2.0, H.light, { x: s * 0.55, y: 0.24 });
    for (const [z, y] of [[-1.04, 1.03], [1.04, 0.62]]) b.ico(0.08, H.light, { x: s * 0.52, y, z, ...plain });
  }
  b.rbox(1.06, 0.26, 1.98, 0.09, H.cloth, { y: 0.4 });                           // the mattress, the pillow
  b.rbox(0.78, 0.18, 0.42, 0.08, 0xfff8ea, { y: 0.58, z: -0.72 });
  b.rbox(1.14, 0.24, 1.36, 0.07, H.quilt, { y: 0.46, z: 0.3 });                  // the quilt, its patches on top
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
    if ((i + j) % 2) b.quad(0.23, 0.23, patch[(i * 2 + j) % patch.length], { rx: UP, x: (i - 1.5) * 0.24, y: 0.584, z: -0.2 + j * 0.25, ...plain });
  }
  b.box(1.0, 0.03, 0.14, H.cloth, { y: 0.585, z: -0.33, ...plain });             // its turned-down edge
  return o;
}
function table() {
  const o = parts(), b = o.prop;
  if (b.painted('home_table')) return o;
  b.rbox(1.2, 0.09, 0.8, 0.04, H.wood, { y: 0.575 });
  legs(b, 0.47, 0.28, 0.54, 0.09);
  b.box(0.92, 0.08, 0.06, H.dark, { y: 0.47, z: 0.29, ...plain }).box(0.92, 0.08, 0.06, H.dark, { y: 0.47, z: -0.29, ...plain });
  b.lathe([[0.05, 0], [0.13, 0.05], [0.12, 0.17], [0.07, 0.22], [0.001, 0.22]], 0x6f9fb8, { y: 0.62, x: 0.2, z: -0.08, seg: 8 });   // a teapot, a cup
  b.ico(0.035, H.cloth, { x: 0.2, y: 0.86, z: -0.08, ...plain }).box(0.12, 0.04, 0.04, 0x6f9fb8, { x: 0.36, y: 0.75, z: -0.08, rz: 0.6, ...plain });
  b.cyl(0.07, 0.05, 0.09, H.cloth, { x: -0.22, y: 0.665, z: 0.1, seg: 8 }).disc(0.055, 0x9a5a30, { x: -0.22, y: 0.712, z: 0.1, rx: UP, seg: 8, ...plain });
  return o;
}
function chair() {
  const o = parts(), b = o.prop;
  b.rbox(0.48, 0.07, 0.48, 0.03, H.light, { y: 0.36 }).rbox(0.36, 0.06, 0.36, 0.03, H.quilt, { y: 0.41, ...plain });
  legs(b, 0.18, 0.18, 0.34, 0.06);
  for (const s of [-1, 1]) b.box(0.06, 0.48, 0.06, H.wood, { x: s * 0.19, y: 0.6, z: -0.2 });
  b.rbox(0.48, 0.13, 0.07, 0.03, H.wood, { y: 0.79, z: -0.2 }).box(0.34, 0.06, 0.04, H.wood, { y: 0.58, z: -0.2, ...plain });
  return o;
}
function shelf() {
  const o = parts(), b = o.prop, D = 0.38;
  for (const s of [-1, 1]) b.box(0.08, 1.56, D, H.wood, { x: s * 0.94, y: 0.78 });
  b.rbox(2.0, 0.09, 0.4, 0.03, H.light, { y: 1.555 }).box(1.84, 1.5, 0.04, H.dark, { y: 0.77, z: -0.17, ...plain });
  for (const y of [0.1, 0.57, 1.04]) b.box(1.82, 0.06, D - 0.02, H.light, { y, ...plain });
  // books in runs along the two upper shelves and part of the lowest, each a little taller or leaning
  const cols = [0xb8574a, 0x5f8f6a, 0xd9a54a, 0x5a7aa8, 0x8a6aa0, 0xe8d8b0];
  let n = 0;
  for (const [y, from, to] of [[1.07, -0.86, 0.2], [0.6, -0.3, 0.86], [0.13, -0.86, -0.3]]) for (let x = from; x < to; n++) {
    const w = 0.095 + ((n * 7) % 4) * 0.014, h = 0.27 + ((n * 5) % 4) * 0.026;
    b.box(w - 0.008, h, 0.24, cols[(n * 5) % 6], { x: x + w / 2, y: y + h / 2, z: -0.01, ...plain });
    x += w;
  }
  b.lathe([[0.07, 0], [0.12, 0.08], [0.1, 0.2], [0.001, 0.2]], H.brick[0], { x: 0.55, y: 1.07, seg: 8, ...plain });   // a pot plant, a jar, a basket
  for (let i = 0; i < 4; i++) b.ico(0.075, i % 2 ? H.quilt : H.patch[0], { x: 0.55 + Math.sin(i * 1.7) * 0.08, y: 1.31 + (i % 3) * 0.05, z: Math.cos(i * 1.7) * 0.07, sy: 1.3, ...plain });
  b.cyl(0.09, 0.09, 0.2, 0xe0b04a, { x: -0.62, y: 0.73, seg: 6, ...plain });
  b.box(0.56, 0.24, 0.28, H.light, { x: 0.45, y: 0.25, ...plain }).quad(0.48, 0.2, H.cloth, { x: 0.45, y: 0.375, rx: UP, ...plain });
  return o;
}
function rug() {
  const o = parts(), b = o.prop, flat = (w, d, c, y, z = 0, x = 0, ry = 0) => b.quad(w, d, c, { rx: UP, ry: 0, rz: ry, x, y, z, ...plain });
  if (b.painted('home_rug')) return o;
  flat(2, 2.8, 0xb8574a, 0.012); flat(1.76, 2.56, H.cloth, 0.017); flat(1.6, 2.4, 0xc9695a, 0.022);
  for (const z of [-0.72, 0, 0.72]) { flat(0.62, 0.62, H.cloth, 0.027, z, 0, Math.PI / 4); flat(0.42, 0.42, 0xd9a54a, 0.032, z, 0, Math.PI / 4); }
  for (const z of [-1.45, 1.45]) for (let i = 0; i < 12; i++) flat(0.07, 0.1, H.cloth, 0.012, z, (i - 5.5) * 0.17);
  return o;
}
function fireplace() {
  const o = parts(), b = o.prop, D = 0.44, brick = (i) => H.brick[(i * 5 + (i >> 2)) % 3];
  let n = 0;
  // two jambs of six courses, a lintel of seven bricks on end, over a dark hearth; a stone slab before it
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++, n++) b.box(k % 2 ? 0.4 : 0.37, 0.155, D - (k % 2) * 0.03, brick(n), { x: s * 0.585, y: 0.085 + k * 0.17, z: D / 2, ...plain });
  for (let i = 0; i < 9; i++, n++) b.box(0.168, 0.22, D, brick(n + 1), { x: (i - 4) * 0.173, y: 1.13, z: D / 2, ...plain });
  b.box(0.78, 1.04, 0.04, H.soot, { y: 0.52, z: 0.03, ...plain }).box(0.78, 0.04, D, H.soot, { y: 0.03, z: D / 2, ...plain });
  b.box(1.56, 1.24, 0.02, H.brick[1], { y: 0.62, z: 0.02 });                                 // (the outline's hull)
  b.rbox(1.6, 0.1, 0.56, 0.03, H.wood, { y: 1.29, z: 0.28 }).box(1.3, 0.05, 0.3, 0xb8aca0, { y: 0.025, z: 0.45 });   // the mantel, the slab
  for (const [x, z, ry] of [[-0.02, 0.2, 0.25], [0.02, 0.3, -0.3]]) b.cyl(0.055, 0.055, 0.56, H.dark, { x, y: 0.1, z, rz: Math.PI / 2, ry, seg: 6, ...plain });
  b.cyl(0.05, 0.05, 0.42, H.wood, { x: 0, y: 0.19, z: 0.25, rz: Math.PI / 2, ry: 0.1, seg: 6, ...plain });
  for (let i = 0; i < 5; i++) b.octa(0.05, 0xff9a4a, { x: (i - 2) * 0.12, y: 0.07, z: 0.33, glow: 0.8, ...plain });
  b.cyl(0.05, 0.06, 0.14, H.cloth, { x: -0.6, y: 1.41, z: 0.28, seg: 8, ...plain }).octa(0.03, H.glow, { x: -0.6, y: 1.51, z: 0.28, sy: 1.5, glow: 0.9, ...plain });   // on the mantel: a candle, a clock
  b.rbox(0.24, 0.26, 0.12, 0.05, H.dark, { x: 0.45, y: 1.47, z: 0.26, ...plain }).disc(0.075, H.cloth, { x: 0.45, y: 1.48, z: 0.325, seg: 10, ...plain });
  fire(o);
  return o;
}
/** the fire card: three frames of the flame strip side by side in the hearth, facing the room */
function fire(o) {
  for (const [x, w, h, z] of [[-0.16, 0.28, 0.5, 0.22], [0.16, 0.28, 0.46, 0.24], [0, 0.36, 0.66, 0.28]]) {
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / 6);
    o.fire.add(g, 0xffffff, { x, y: 0.1 + h / 2, z, uv: 'own', glow: 1, ...plain });
  }
}
function armchair() {
  const o = parts(), b = o.prop;
  legs(b, 0.34, 0.28, 0.14, 0.09);
  b.rbox(0.8, 0.26, 0.72, 0.07, H.seatDark, { y: 0.25 }).rbox(0.62, 0.16, 0.6, 0.07, H.seat, { y: 0.43, z: 0.05 });
  b.rbox(0.86, 0.72, 0.22, 0.1, H.seat, { y: 0.62, z: -0.29, rx: -0.12, seg: 3 });
  for (const s of [-1, 1]) b.rbox(0.2, 0.36, 0.7, 0.09, H.seat, { x: s * 0.38, y: 0.46, z: 0.02, seg: 3 });
  b.rbox(0.38, 0.32, 0.12, 0.06, 0xf2c45a, { x: 0.05, y: 0.64, z: -0.12, rx: -0.3, rz: 0.2, ...plain });   // a cushion
  return o;
}
/** a `w` tile's window: the card and its frame on the wall's face, a sill, short curtains */
function homeWindow() {
  const o = parts(), b = o.prop, W = 1.2, T = 1.0, y = 1.55;
  o.window.add(new THREE.PlaneGeometry(W, T), 0xffffff, { y, z: 0.02, uv: 'own', glow: 1, outline: false });
  for (const s of [-1, 1]) b.box(0.1, T + 0.2, 0.1, H.wood, { x: s * (W / 2 + 0.05), y, z: 0.04 }).box(W + 0.2, 0.1, 0.1, H.wood, { y: y + s * (T / 2 + 0.05), z: 0.04 });
  b.box(0.05, T, 0.04, H.light, { y, z: 0.04, ...plain }).box(W, 0.05, 0.04, H.light, { y, z: 0.04, ...plain });
  b.rbox(W + 0.4, 0.07, 0.24, 0.025, H.light, { y: y - T / 2 - 0.12, z: 0.11 });
  b.cyl(0.025, 0.025, W + 0.6, H.dark, { y: y + T / 2 + 0.17, z: 0.13, rz: Math.PI / 2, seg: 6, ...plain });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.rbox(0.13, 1.06, 0.07, 0.03, i % 2 ? 0xe9d3a6 : H.cloth, { x: s * (W / 2 + 0.16 - i * 0.1), y: y + 0.12, z: 0.13 + (i % 2) * 0.02, seg: 1, ...plain });
  return o;
}

/** a wall tile of a house: flat plaster faces (the dungeon's wall has smooth corners and a bevelled top, S-051) and a
 *  skirting board */
function homeWall(P) {
  const o = parts();
  o.wall.box(2, 3.2, 2, P.body, { y: 1.6 });
  o.prop.box(2.05, 0.18, 2.05, H.wood, { y: 0.09, ...plain });
  return o;
}
/** the ceiling over one floor tile, HOME_CEIL up: plaster and a beam along x */
function homeCeiling(P) {
  const o = parts();
  o.wall.quad(2, 2, P.body, { rx: Math.PI / 2, y: HOME_CEIL, outline: false });
  o.prop.box(2, 0.16, 0.2, H.dark, { y: HOME_CEIL - 0.08, ...plain });
  return o;
}

// ---------------------------------------------------------------- Pip's Nook (S-056a; atlas-home.md#pips-nook, `nook_kit`)
/** the Nook's own colours: root wood and its shaded side, brass, the glowroot's glow, the sprout */
export const NOOK = { root: 0x6e4526, rootDark: 0x553420, rootLight: 0x8a5a34, brass: 0xc9a14a, glow: 0xffcf8a, sprout: 0x8fd14f, leaf: 0x7aa63a, quilt: [0x8fd14f, 0xf3e3c3] };
const N = NOOK;
/** a root: a tube of radius r through pts */
function root(b, pts, r, c, o = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  return b.add(new THREE.TubeGeometry(curve, o.tseg || 6, r, o.rs || 5, false), c, o);
}
/** a two-leaf sprout at (x, y, z), s its size */
function sprout(b, x, y, z, s) {
  b.cyl(0.02 * s, 0.03 * s, 0.14 * s, N.leaf, { x, y: y + 0.06 * s, z, seg: 5, ...plain });
  for (const k of [-1, 1]) b.ico(0.11 * s, N.sprout, { x: x + k * 0.1 * s, y: y + 0.16 * s, z, sy: 0.45, sz: 0.4, rz: k * 0.5, ...plain });
}
/** Pip's bed: the house bed in leaf greens and cream, a sprout on its headboard */
function nookBed() {
  const painted = parts();
  if (painted.prop.painted('nook_bed')) return painted;
  const o = bed(null, null, N.quilt);
  sprout(o.prop, 0, 0.98, -1.04, 0.7);
  return o;
}
/** the plushie cabinet: four shelves of four slots, empty until S-305 */
function nookCabinet() {
  const o = parts(), b = o.prop, D = 0.4, W = 1.96;
  if (b.painted('nook_cabinet')) return o;
  b.box(W, 2.2, 0.04, H.dark, { y: 1.14, z: 0.03 });
  for (const s of [-1, 1]) b.box(0.08, 2.24, D, H.wood, { x: s * (W / 2 - 0.04), y: 1.12, z: D / 2 });
  for (let i = 0; i < 5; i++) b.box(W - 0.12, 0.06, D - 0.02, H.light, { y: 0.09 + i * 0.53, z: D / 2, ...plain });
  for (const x of [-0.46, 0, 0.46]) b.box(0.04, 2.1, D - 0.06, H.wood, { x, y: 1.14, z: D / 2 - 0.02, ...plain });
  b.rbox(2.0, 0.12, 0.42, 0.04, H.wood, { y: 2.26, z: 0.21 }).rbox(2.0, 0.1, 0.42, 0.03, H.dark, { y: 0.05, z: 0.21 });
  sprout(b, 0, 2.2, 0.36, 0.7);
  return o;
}
function nookDesk() {
  const o = parts(), b = o.prop;
  if (b.painted('nook_desk')) return o;
  b.rbox(2.0, 0.09, 0.9, 0.04, H.wood, { y: 0.675 });
  b.box(0.5, 0.6, 0.72, H.light, { x: 0.68, y: 0.33 });
  for (const y of [0.2, 0.46]) b.box(0.42, 0.2, 0.03, H.wood, { x: 0.68, y, z: 0.37, ...plain }).ico(0.03, N.brass, { x: 0.68, y, z: 0.4, ...plain });
  for (const z of [-0.34, 0.34]) b.box(0.09, 0.64, 0.09, H.dark, { x: -0.9, y: 0.32, z });
  b.box(1.36, 0.08, 0.05, H.dark, { x: -0.24, y: 0.5, z: -0.34, ...plain });
  // two sheets, an inkpot with a quill, a stack of books
  b.quad(0.34, 0.26, H.cloth, { x: -0.28, y: 0.725, z: 0.12, rx: UP, rz: 0.2, ...plain }).quad(0.3, 0.24, 0xfff8ea, { x: -0.02, y: 0.729, z: 0.06, rx: UP, rz: -0.15, ...plain });
  b.cyl(0.05, 0.06, 0.08, 0x3f5a78, { x: 0.32, y: 0.76, z: -0.14, seg: 7, ...plain }).box(0.015, 0.22, 0.05, 0xfff8ea, { x: 0.35, y: 0.85, z: -0.14, rz: -0.35, ...plain });
  [[0xb8574a, 0.36], [0x5f8f6a, 0.32], [0xd9a54a, 0.28]].forEach(([c, w], i) => b.box(w, 0.07, 0.24, c, { x: -0.72, y: 0.755 + i * 0.07, z: -0.18, ry: i * 0.18, ...plain }));
  return o;
}
/** a brass hook on a little plate (the Bell Duel bell's) */
function nookHook() {
  const o = parts(), b = o.prop;
  b.cyl(0.11, 0.13, 0.04, H.wood, { y: 1.72, z: 0.02, rx: Math.PI / 2, seg: 8 });
  b.cyl(0.022, 0.022, 0.14, N.brass, { y: 1.74, z: 0.1, rx: Math.PI / 2, seg: 6 });
  b.torus(0.06, 0.02, N.brass, { y: 1.68, z: 0.17, ry: Math.PI / 2, arc: Math.PI * 1.3, rz: Math.PI * 0.7, order: 'YXZ', rs: 4, ts: 8 });
  return o;
}
/** a towel rail (Soakley's bath towel) */
function nookRail() {
  const o = parts(), b = o.prop;
  for (const s of [-1, 1]) b.rbox(0.1, 0.18, 0.14, 0.03, H.dark, { x: s * 0.56, y: 1.15, z: 0.07 });
  b.cyl(0.03, 0.03, 1.2, H.light, { y: 1.15, z: 0.13, rz: Math.PI / 2, seg: 7 });
  for (const s of [-1, 1]) b.ico(0.045, H.wood, { x: s * 0.6, y: 1.15, z: 0.13, ...plain });
  return o;
}
function nookHatstand() {
  const o = parts(), b = o.prop;
  b.lathe([[0.001, 0.09], [0.1, 0.09], [0.24, 0.03], [0.26, 0]], H.dark, { seg: 9 });
  b.cyl(0.03, 0.045, 1.4, H.wood, { y: 0.78, seg: 7 }).ico(0.07, H.light, { y: 1.52, ...plain });
  for (let i = 0; i < 4; i++) {   // four pegs, turned up
    const a = (i / 4) * Math.PI * 2 + 0.4;
    b.cyl(0.018, 0.024, 0.24, H.light, { x: Math.sin(a) * 0.1, y: 1.36, z: Math.cos(a) * 0.1, rx: 0.95, ry: a, order: 'YXZ', seg: 5 });
  }
  return o;
}
/** an empty picture frame (Shellby's hanky, S-289) */
function nookFrame() {
  const o = parts(), b = o.prop, y = 1.58;
  b.quad(0.7, 0.5, 0xe9d8b4, { y, z: 0.02, ...plain });
  for (const s of [-1, 1]) b.box(0.8, 0.07, 0.07, H.wood, { y: y + s * 0.265, z: 0.04 }).box(0.07, 0.48, 0.07, H.wood, { x: s * 0.365, y, z: 0.04 });
  sprout(b, 0, y + 0.24, 0.05, 0.4);
  return o;
}
/** a glowroot sconce: a root curling out of the wall round a glowing bud */
function nookSconce() {
  const o = parts(), b = o.prop;
  if (b.painted('nook_sconce')) return o;
  root(b, [[0, 1.15, 0.02], [0.03, 1.32, 0.13], [-0.02, 1.48, 0.24], [0, 1.6, 0.27]], 0.045, N.rootLight, { tseg: 6 });
  root(b, [[-0.1, 1.95, 0.01], [-0.13, 1.8, 0.12], [-0.08, 1.62, 0.2], [0, 1.52, 0.26]], 0.03, N.root, { tseg: 5, rs: 4 });
  b.lathe([[0.02, 0], [0.1, 0.05], [0.13, 0.15], [0.09, 0.27], [0.001, 0.34]], N.glow, { y: 1.6, z: 0.27, seg: 8, glow: 0.6, ...plain });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; b.ico(0.09, N.leaf, { x: Math.sin(a) * 0.09, y: 1.62, z: 0.27 + Math.cos(a) * 0.09, sx: 0.55, sz: 0.35, ry: a, ...plain }); }
  return o;
}
/** a keepsake shelf (S-056b): what stands in it is js/shelves-mod.js's. Four round niches (radius r, a flat floor `sill` under
 *  the middle, `back` m off the wall to `depth`) at niches [x, y] left to right, a brass plaque (its face at z) under them */
export const SHELF = { r: 0.205, sill: 0.14, back: 0.012, depth: 0.3, niches: [[-0.69, 0.92], [-0.25, 1.24], [0.25, 1.24], [0.69, 0.92]], plaque: { y: 0.42, w: 1.24, h: 0.174, z: 0.348 } };
/** the triangles of non-indexed geometry g whose normal's z passes keep(nz), as a geometry of their own */
export function faces(g, keep) {
  const p = g.attributes.position, m = g.attributes.normal, pos = [], nor = [];
  for (let i = 0; i < p.count; i += 3) if (keep(m.getZ(i))) for (let k = i; k < i + 3; k++) { pos.push(p.getX(k), p.getY(k), p.getZ(k)); nor.push(m.getX(k), m.getY(k), m.getZ(k)); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
}
export function keepsakeShelf() {
  const o = parts(), b = o.prop, { r, sill, back, depth: D, niches, plaque: P } = SHELF, a = Math.asin(sill / r);
  const s = new THREE.Shape();   // a mound of root wood against the wall, a hole for each niche
  s.moveTo(-0.95, 0.1); s.lineTo(0.95, 0.1); s.lineTo(0.95, 1.1); s.absellipse(0, 1.1, 0.95, 0.56, 0, Math.PI, false); s.lineTo(-0.95, 0.1);
  for (const [x, y] of niches) { const h = new THREE.Path(); h.absarc(x, y, r, -a, Math.PI + a, false); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: 7 });
  b.add(faces(g, (z) => z > 0.9), 0, { colorFn: (x, y) => mix(N.rootLight, H.wood, Math.min(1, y / 1.3)), ...plain });
  b.add(faces(g, (z) => Math.abs(z) < 0.5), 0, { colorFn: (x, y, z) => (z > D / 2 ? N.rootLight : N.rootDark), ...plain });
  g.dispose();
  b.quad(1.8, 0.44, N.rootDark, { y: 0.92, z: back, ...plain }).quad(0.92, 0.44, N.rootDark, { y: 1.24, z: back, ...plain });   // the niches' backs
  for (const [x, y] of niches) b.add(new THREE.RingGeometry(r, r + 0.03, 12, 1, -a, Math.PI + 2 * a), H.light, { x, y, z: D + 0.004, ...plain });
  root(b, [[-0.93, 0.12, D - 0.04], [-0.95, 0.7, D - 0.02], [-0.9, 1.26, D - 0.02], [-0.5, 1.58, D - 0.02], [0, 1.66, D - 0.02], [0.5, 1.58, D - 0.02], [0.9, 1.26, D - 0.02], [0.95, 0.7, D - 0.02], [0.93, 0.12, D - 0.04]], 0.055, N.root, { tseg: 14, rs: 4 });
  sprout(b, 0, 0.68, D + 0.01, 0.9);
  b.box(P.w + 0.06, P.h + 0.06, 0.05, N.brass, { y: P.y, z: P.z - 0.03 });
  return o;
}
/** a wall tile of the Nook: packed earth between roots standing at its corners (so on every seam of a wall), a low root
 *  along its foot */
function nookWall(P, variant) {
  const o = parts(), b = o.prop;
  if (variant?.startsWith('rib_') && b.painted('nook_' + variant)) return o;
  o.wall.box(2, 3.2, 2, 0xffffff, { y: 1.6 });   // (the texture's own colour, no plaster tint)
  if (variant === 'earth') return o;
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.lathe([[0.27, 0], [0.17, 0.28], [0.12, 1.1], [0.13, 2.2], [0.24, HOME_CEIL]], N.root, { x, z, seg: 6, ry: 0.5, ...plain });
  b.box(2.09, 0.13, 2.09, N.rootDark, { y: 0.065, ...plain });
  return o;
}
/** the ceiling over one floor tile: earth, and a root across it */
function nookCeiling() {
  const o = parts(), y = HOME_CEIL;
  o.wall.quad(2, 2, 0xffffff, { rx: Math.PI / 2, y, outline: false });
  if (o.prop.painted('nook_ceiling')) return o;
  root(o.prop, [[-1, y - 0.02, 0], [-0.4, y - 0.07, 0.05], [0.3, y - 0.05, -0.04], [1, y - 0.02, 0]], 0.13, N.rootDark, { tseg: 5, ...plain });
  return o;
}
/** a doorway of the Nook: the kit's round opening in earth, a root bent over it on either face */
function nookArch() {
  const o = parts(), s = new THREE.Shape();
  s.moveTo(-1, 3.2); s.lineTo(-1, 1.9); s.absellipse(0, 1.9, 1, 0.7, Math.PI, 0, true); s.lineTo(1, 3.2); s.lineTo(-1, 3.2);
  o.wall.extrude(s, 2, 0xffffff, { curve: 7 });
  for (const z of [-1, 1]) root(o.prop, [[-1, 1.45, z], [-0.93, 2.0, z], [-0.52, 2.53, z], [0.05, 2.66, z], [0.56, 2.48, z], [0.94, 1.95, z], [1, 1.4, z]], 0.115, N.rootLight, { tseg: 9, ...plain });   // (it springs from the ribs at the jambs)
  return o;
}
/** the way out: the inside of the root door, leaf green with its round window */
function nookExit() {
  const o = parts(), b = o.prop, W = 1.9, HT = 2.5;
  if (b.painted('nook_exit')) return o;
  b.box(W, HT, 0.16, N.leaf, { y: HT / 2 });
  for (const x of [-0.5, 0, 0.5]) b.box(0.03, HT, 0.02, 0x5f8a2c, { x, y: HT / 2, z: 0.085, ...plain });
  for (const y of [0.5, 2.05]) b.box(W, 0.16, 0.05, H.wood, { y, z: 0.1, ...plain });
  b.disc(0.27, 0xffe7a0, { y: 1.45, z: 0.1, seg: 14, glow: 0.5, ...plain }).torus(0.28, 0.05, H.dark, { y: 1.45, z: 0.1, rs: 4, ts: 14, ...plain });
  b.ico(0.07, N.brass, { x: 0.68, y: 1.12, z: 0.13, ...plain });
  return o;
}
/** a round knot-hole window on a `w` tile: the card in a ring of root */
function nookKnothole() {
  const o = parts(), b = o.prop, y = 1.6, R = 0.54;
  o.window.add(new THREE.CircleGeometry(R, 20), 0xffffff, { y, z: 0.03, uv: 'own', glow: 1, outline: false });
  b.torus(R + 0.05, 0.1, N.rootLight, { y, z: 0.05, rs: 5, ts: 16 }).torus(R + 0.17, 0.055, N.rootDark, { y, z: 0.02, rs: 4, ts: 14, ...plain });
  root(b, [[-0.62, y - 0.3, 0.05], [-0.3, y - R - 0.1, 0.16], [0.25, y - R - 0.12, 0.16], [0.66, y - 0.22, 0.05]], 0.05, N.root, { tseg: 7, ...plain });
  sprout(b, 0.34, y - R - 0.06, 0.17, 0.55);
  return o;
}
/** the stair down (a `^` that leaves the house; +z the side Pip steps in from): six steps in a root-walled well under the
 *  floor, a warm glow from the arch at the bottom. js/dungeon-mod.js cuts the floor over it: the whole tile, so the well is as
 *  wide (half), a sill closes the floor's edge on the open side and the roots round the others lie on theirs */
const WELL = { half: 1, deep: 1.2, steps: 6 };
/** such a well's three walls, its steps, the lit way on at the bottom and the sill, onto b (S-075b: every house's). c: the wall's
 *  shade, the glow, the steps' and the sill's colours */
export function stairWell(b, { shade, glow, step, sill }) {
  const { half: h, deep: D, steps: n } = WELL, run = (h * 2) / n, warm = (y) => Math.max(0, Math.min(1, -y / D));
  const wall = (w, x, z, ry) => b.quad(w, D, 0, { x, y: -D / 2, z, ry, colorFn: (px, y) => mix(shade, glow, warm(y) * 0.45), glowFn: (px, y) => 0.45 * warm(y), ...plain });
  wall(h * 2, -h, 0, Math.PI / 2); wall(h * 2, h, 0, -Math.PI / 2); wall(h * 2, 0, -h, 0);
  for (let i = 0; i < n; i++) {
    const y = -(D / n) * (i + 1) + 0.06, k = (i + 1) / n;
    b.box(h * 2, 0.5, run + 0.02, 0, { y: y - 0.25, z: h - run * (i + 0.5), colorFn: () => mix(step, glow, k * 0.3), glow: 0.04 + 0.2 * k * k, ...plain });
  }
  b.disc(0.62, glow, { y: -D + 0.26, z: -h + 0.02, seg: 14, glow: 0.6, ...plain });   // the lit way on, under the wall
  b.box(h * 2, 0.24, 0.1, sill, { y: -0.11, z: h - 0.03, ...plain });   // the sill, a hair over the floor
}
/** Pip's Nook's: roots round it */
function nookStairwell() {
  const o = parts(), b = o.prop, h = WELL.half;
  if (b.painted('stairwell')) { b.painted('stairwell_light'); return o; }
  stairWell(b, { shade: N.rootDark, glow: N.glow, step: H.light, sill: H.wood });
  // roots round the hole, half sunk in the floor, open on Pip's side, where the two ends dive into it
  for (const s of [-1, 1]) root(b, [[s * 0.98, -0.1, h + 0.24], [s * 0.96, 0.04, h - 0.02], [s * 0.93, 0.06, 0.4], [s * 0.96, 0.05, -0.35], [s * 0.94, 0.045, -h]], 0.09, N.rootLight, { tseg: 7 });
  root(b, [[-h, 0.045, -0.95], [0, 0.06, -0.94], [h, 0.045, -0.95]], 0.09, N.rootLight, { tseg: 5 });
  return o;
}
/** the lid on the stair while its way is not open: a round root lid with a ring to lift it by */
function nookLid() {
  const o = parts(), b = o.prop, h = WELL.half, D = h + 0.95, z0 = (h - 0.95) / 2;   // (a hair over the floor's edge on the open side, to the middle of the roots on the others)
  if (b.painted('nook_lid')) return o;
  b.box(1.9, 0.05, D + 0.04, N.rootDark, { y: 0.03, z: z0 + 0.01, ...plain });
  for (let i = 0; i < 5; i++) b.box(0.36, 0.06, D - 0.02, i % 2 ? H.wood : H.light, { x: (i - 2) * 0.375, y: 0.08, z: z0, ...plain });
  for (const z of [-0.6, 0.6]) b.box(1.84, 0.05, 0.16, H.dark, { y: 0.12, z, ...plain });
  b.torus(0.14, 0.025, N.brass, { y: 0.145, rx: Math.PI / 2, rs: 4, ts: 10, ...plain });
  return o;
}

const F = (name, build, tris, occ = false) => ({ [name]: { size: FURNITURE[name].size, tris, occ, build, slot: name } });
const K = (name, build, tris, occ = false) => ({ [name]: { size: NOOK_FURNITURE[name].size, tris, occ, build, slot: name } });
/** the pieces this module adds to the interior kit */
export const HOME_PIECES = {
  ...F('home_bed', bed, 600), ...F('home_table', table, 400), ...F('home_chair', chair, 300), ...F('home_shelf', shelf, 600, true),
  ...F('home_rug', rug, 100), ...F('home_fireplace', fireplace, 600, true), ...F('home_armchair', armchair, 600),
  home_wall: { size: [2, 3.2, 2], tris: 24, occ: true, build: homeWall },
  home_ceiling: { size: [2, 0.16, 2], tris: 14, occ: true, build: homeCeiling },
  home_window: { size: [1.6, 1.4, 0.3], tris: 400, occ: false, build: homeWindow },
  // S-056a, Pip's Nook
  ...K('nook_bed', nookBed, 600), ...K('nook_cabinet', nookCabinet, 400, true), ...K('nook_desk', nookDesk, 400), ...K('nook_hook', nookHook, 160),
  ...K('nook_rail', nookRail, 200), ...K('nook_hatstand', nookHatstand, 200), ...K('nook_frame', nookFrame, 120), ...K('nook_sconce', nookSconce, 260),
  ...K('nook_shelf', keepsakeShelf, 600, true),   // S-056b
  nook_wall: { size: [2.54, 3.2, 2.54], tris: 230, occ: true, build: nookWall },
  nook_ceiling: { size: [2, 0.2, 2], tris: 60, occ: true, build: nookCeiling },
  nook_arch: { size: [2.2, 3.2, 2.24], tris: 260, occ: true, build: nookArch },
  nook_exit: { size: [1.9, 2.5, 0.25], tris: 240, occ: true, build: nookExit },
  nook_knothole: { size: [1.5, 1.5, 0.25], tris: 480, occ: false, build: nookKnothole },
  nook_stairwell: { size: [2.14, 0.2, 2.4], tris: 320, occ: false, build: nookStairwell },
  nook_lid: { size: [1.9, 0.17, 2], tris: 200, occ: false, build: nookLid },
};
HOME_PIECES.home_fireplace.overlay = fire;
// Work from the finished layout. Only exposed wall joints get a root, once even at
// a corner, and never through a piece of furniture. Local +Z faces into the room.
HOME_PIECES.nook_wall.ribs = (groups) => {
  const walls = groups.get('nook_wall'), floor = groups.get('nook_ceiling') || [];
  groups.delete('nook_wall');
  groups.set('nook_wall:earth', walls);
  const joints = new Map();
  for (const w of walls) for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    if (!floor.some((f) => f.x === w.x + dx * 2 && f.z === w.z + dz * 2)) continue;
    for (const side of [-1, 1]) {
      const x = w.x + dx + side * dz, z = w.z + dz - side * dx, id = 'rib/' + x + '/' + z;
      joints.set(id, { id, x, z, y: w.y, rot: Math.atan2(dx, dz) });
    }
  }
  const wells = groups.get('nook_stairwell') || [];
  const furniture = ['nook_bed', 'nook_desk', 'nook_cabinet', 'nook_shelf'].flatMap((k) => groups.get(k) || []);
  let i = 0;
  for (const p of joints.values()) {
    // The stair owns its rim. There is no floor under a toe on the cut tile.
    if (wells.some((w) => Math.abs(w.x - p.x) <= WELL.half && Math.abs(w.z - p.z) <= WELL.half)) continue;
    if (furniture.some((f) => {
      const [w, , d] = NOOK_FURNITURE[f.piece].size, u = f.x - p.x, v = f.z - p.z;
      return Math.abs(u * Math.cos(f.rot) - v * Math.sin(f.rot)) < w / 2 + 0.27 &&
        Math.abs(u * Math.sin(f.rot) + v * Math.cos(f.rot)) < d / 2 + 0.27;
    })) continue;
    const piece = i++ % 2 ? 'nook_wall:rib_b' : 'nook_wall:rib_a';
    if (!groups.has(piece)) groups.set(piece, []);
    groups.get(piece).push({ ...p, piece });
  }
};
addPieces(HOME_PIECES);
