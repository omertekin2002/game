// The house furniture kit (S-054; docs/roadmap/bible/atlas-home.md#interiors, ART BRIEF `cottage_kit`): chunky rounded
// toy-like pieces for Pip's Nook, the cottages and the other small interiors, built in code and drawn by the interior
// kit (js/props-interior.js: addPieces; one InstancedMesh per piece and material). A home interior uses ≤ 24 types.
//  - Each piece's origin is on the floor at its middle, its front toward +z (wall pieces: their back at z = 0); its size is
//    FURNITURE's (js/realms/recipes/interior.js, which places it and gives it its collider box); ≤ 600 tris.
//  - The house itself: home_wall and home_ceiling on each wall and floor tile (js/props-interior.js layoutDungeon), and
//    home_window, the frame of a `w` wall tile's window, whose card (day or night) is the kit's `window` material.
//  - Models: a GLB under the piece's own key (the commented slots in assets/manifest.js) replaces the code model.
import * as THREE from 'three';
import { addPieces, parts } from './props-interior.js';
import { FURNITURE, HOME_CEIL } from './realms/recipes/interior.js';

/** the kit's colours (atlas-home.md `cottage_kit`, `nook_kit`) */
export const HOME = {
  wood: 0xa8723e, light: 0xc08850, dark: 0x7a4e2a, brick: [0xd9783a, 0xc96a34, 0xe38a4c], cloth: 0xf3e3c3, quilt: 0x7aa63a,
  patch: [0x8fd14f, 0xf3e3c3, 0x5f8f34, 0xf2c45a], seat: 0x8fa6c8, seatDark: 0x7a90b4, soot: 0x3a2a22, glow: 0xffcf8a,
};
const H = HOME, UP = -Math.PI / 2, plain = { outline: false };
/** four legs at ±x, ±z, h tall */
function legs(b, x, z, h, w, c = H.dark) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(w, h, w, c, { x: sx * x, y: h / 2, z: sz * z }); }

function bed() {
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
    if ((i + j) % 2) b.quad(0.23, 0.23, H.patch[(i * 2 + j) % 4], { rx: UP, x: (i - 1.5) * 0.24, y: 0.584, z: -0.2 + j * 0.25, ...plain });
  }
  b.box(1.0, 0.03, 0.14, H.cloth, { y: 0.585, z: -0.33, ...plain });             // its turned-down edge
  return o;
}
function table() {
  const o = parts(), b = o.prop;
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

const F = (name, build, tris, occ = false) => ({ [name]: { size: FURNITURE[name].size, tris, occ, build, slot: name } });
/** the pieces this module adds to the interior kit */
export const HOME_PIECES = {
  ...F('home_bed', bed, 600), ...F('home_table', table, 400), ...F('home_chair', chair, 300), ...F('home_shelf', shelf, 600, true),
  ...F('home_rug', rug, 100), ...F('home_fireplace', fireplace, 600, true), ...F('home_armchair', armchair, 600),
  home_wall: { size: [2, 3.2, 2], tris: 24, occ: true, build: homeWall },
  home_ceiling: { size: [2, 0.16, 2], tris: 14, occ: true, build: homeCeiling },
  home_window: { size: [1.6, 1.4, 0.3], tris: 400, occ: false, build: homeWindow },
};
HOME_PIECES.home_fireplace.overlay = fire;
addPieces(HOME_PIECES);
