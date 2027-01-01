// Procedural prop models (instanced nature + village buildings + Great Tree + bridges + chests).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { GB, outlineGeometry, weldIndexed } from './toon.js';
import { treeRound, treePine, treePalm, bushCrown } from './grove.js';
import { mushroomGills, crownJewels, iceSpire, beaconTrim, millTrim } from './landmark-art.js';
import { LOG_NICHE, gateStarDoor, kitBeacon, kitBench, kitHollowDoor, kitJettyLamp, kitJettyPost, kitLogNiche, kitRootgate, kitRootgatePlug, kitRuinArch, kitRuinLampstump, kitRuinPillar, kitRuinRing } from './props-kit.js';
import { landKeepsake } from './content/keepsakes.js';
import { KEEP_MODELS, lamplighterTrim } from './props-finds.js';
import * as DUSKWICK from './realms/props/duskwick.js';
import { MODELS as DUSKWICK_LANDMARKS } from './realms/props/duskwick-landmarks.js';
import { spiralPoints } from './spiral.js';
import { TAU, hash2, inSteps } from './util.js';
import { world as TW } from './tune.js';

// Baked gradients following the surface normal.
const shade = (dark, light) => {
  const a = new THREE.Color(dark), b = new THREE.Color(light), c = new THREE.Color();
  return (x, y, z, nx, ny) => { c.copy(a).lerp(b, Math.min(1, Math.max(0, ny * 0.55 + 0.5))); return c.getHex(); };
};
function star(r1, r0, n = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * TAU + Math.PI / 2;
    const r = i % 2 ? r0 : r1;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  return s;
}
export function starShape(r1, r0) { return star(r1, r0); }
const _fc = new THREE.Color();
/** recolour the part last added to `b` per triangle: fn(x, y, z, nx, ny, nz) at the triangle's centroid (model space) → hex.
 *  Stripes, bricks and checkers need this: a per-vertex colorFn on a primitive with few vertices blends its colours into
 *  one smear (a 16 m lathe with rings at 0.8 / 6.2 / 11.5 m shows one soft coral band). Give the primitive vertices at the
 *  pattern's edges (lathe rings, box segments): GB parts are non-indexed, so each triangle takes one colour */
function faceColor(b, fn) {
  const g = b.parts[b.parts.length - 1], p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
  for (let i = 0; i + 2 < p.count; i += 3) {
    _fc.set(fn((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, n.getX(i), n.getY(i), n.getZ(i)));
    for (let k = 0; k < 3; k++) c.setXYZ(i + k, _fc.r, _fc.g, _fc.b);
  }
  return b;
}
/** GB.rbox on a 3 × 3 × 3 grid (108 tris, not 192): toon.js roundedBox's corner rounding, its welded smooth normals and
 *  its exact outer size. Where the radius is under a quarter of every side (doors, steps, boards, slabs, rails) the 4 × 4
 *  grid's extra rows sit on the flat faces, so the shape is the same; the big-radius roofs keep b.rbox */
function rbox3(b, w, h, d, color, o = {}) {
  const r = o.radius ?? Math.min(w, h, d) * 0.25, box = new THREE.BoxGeometry(w, h, d, 3, 3, 3);
  box.deleteAttribute('normal'); box.deleteAttribute('uv');
  const g = mergeVertices(box, 1e-4), pos = g.attributes.position, hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
  box.dispose();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const cx = Math.max(-hw, Math.min(hw, x)), cy = Math.max(-hh, Math.min(hh, y)), cz = Math.max(-hd, Math.min(hd, z));
    const dx = x - cx, dy = y - cy, dz = z - cz, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    pos.setXYZ(i, cx + (dx / l) * r, cy + (dy / l) * r, cz + (dz / l) * r);
  }
  g.computeVertexNormals();
  return b.add(g, color, o);
}
/** GB.shape with a one-step bevel (a chamfer: 76 tris for a 5-point star, not 116); the same depth, bevel and centring */
function shape1(b, shp, depth, color, o = {}) {
  const g = new THREE.ExtrudeGeometry(shp, { depth, bevelEnabled: true, bevelThickness: o.bevel ?? depth * 0.35, bevelSize: o.bevel ?? depth * 0.35, bevelSegments: 1, curveSegments: o.curve || 8 });
  g.translate(0, 0, -depth / 2);
  return b.add(g, color, o);
}
export function heartShape(s = 1) {
  const h = new THREE.Shape();
  h.moveTo(0, -0.5 * s);
  h.bezierCurveTo(0.15 * s, -0.32 * s, 0.55 * s, -0.12 * s, 0.5 * s, 0.18 * s);
  h.bezierCurveTo(0.46 * s, 0.45 * s, 0.12 * s, 0.5 * s, 0, 0.26 * s);
  h.bezierCurveTo(-0.12 * s, 0.5 * s, -0.46 * s, 0.45 * s, -0.5 * s, 0.18 * s);
  h.bezierCurveTo(-0.55 * s, -0.12 * s, -0.15 * s, -0.32 * s, 0, -0.5 * s);
  return h;
}

// ---------------------------------------------------------------- nature
function bush() {
  return bushCrown();
}
function rock(big) {
  const b = new GB();
  const moss = (x, y, z, nx, ny) => (ny > 0.62 ? 0x8ab048 : ny > 0.45 ? 0x9aa070 : 0xa8a096);
  if (big) {
    b.ico(1.25, 0, { y: 0.75, sy: 0.72, detail: 1, jitter: 0.28, seed: 3, colorFn: moss });
    b.ico(0.6, 0, { x: 0.95, y: 0.35, z: 0.55, sy: 0.75, detail: 1, jitter: 0.3, seed: 8, colorFn: moss });
  } else {
    b.ico(0.6, 0, { y: 0.3, sy: 0.62, detail: 0, jitter: 0.35, seed: 5, colorFn: moss });
    b.ico(0.28, 0, { x: 0.5, y: 0.1, z: 0.25, sy: 0.7, detail: 0, jitter: 0.3, seed: 2, colorFn: moss, outline: false });
  }
  return b.build();
}
function stumpGB() {
  const b = new GB();
  if (addPaintedPart(b, 'stump')) return b;
  b.lathe([[0, 0], [0.55, 0], [0.47, 0.1], [0.42, 0.45], [0.44, 0.52], [0, 0.53]], 0x8a5a32, { seg: 12 });
  b.cyl(0.4, 0.4, 0.02, 0xe8b878, { y: 0.535, seg: 12 });
  b.torus(0.22, 0.025, 0xc48a50, { y: 0.55, rx: Math.PI / 2, ts: 12, rs: 3, outline: false });
  b.torus(0.1, 0.02, 0xc48a50, { y: 0.55, rx: Math.PI / 2, ts: 8, rs: 3, outline: false });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.6;
    b.sphere(0.18, 0x7a4b2a, { x: Math.sin(a) * 0.45, y: 0.08, z: Math.cos(a) * 0.45, sx: 0.9, sy: 0.55, sz: 1.5, ry: a, ws: 6, hs: 4 });
  }
  return b;
}
function stump() { return stumpGB().build(); }
function flowers() {
  const b = new GB();
  const heads = [[0xff8fa8, 0.0, 0.0], [0xffd85a, 0.14, 0.09], [0xffffff, -0.12, 0.1]];
  heads.forEach(([c, x, z], i) => {
    const h = 0.26 + i * 0.05;
    b.cyl(0.012, 0.016, h, 0x5a9a3a, { x, z, y: h / 2, seg: 3, open: true, outline: false });
    b.cone(0.075, 0.03, c, { x, y: h, z, rx: Math.PI, seg: 5, outline: false, glow: 0.05 });
    b.add(new THREE.OctahedronGeometry(0.03, 0), i === 1 ? 0xff9a3a : 0xffd040, { x, y: h + 0.02, z, outline: false });
    b.add(new THREE.OctahedronGeometry(0.05, 0), 0x6aac3a, { x: x + 0.05, y: h * 0.4, z, sx: 1.5, sy: 0.3, rz: 0.4, outline: false });
  });
  return b.build();
}
function bladeGeo(w, h, lean, ang) {
  // a 3-triangle curved blade, normals tilted up so it shades like the ground
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const P = (u, v) => { const bend = lean * v * v; return [u * w * (1 - v) * ca + bend * sa, v * h, -u * w * (1 - v) * sa + bend * ca]; };
  const pts = [P(-1, 0), P(1, 0), P(-0.55, 0.5), P(0.55, 0.5), P(0, 1)];
  const tri = [0, 1, 2, 1, 3, 2, 2, 3, 4, 0, 2, 1, 1, 2, 3, 2, 4, 3]; // both windings, shared up-normals
  const pos = [];
  for (const i of tri) pos.push(...pts[i]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nor = [];
  for (let i = 0; i < tri.length; i++) nor.push(sa * 0.35, 0.93, ca * 0.35);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
function grassTuft(tall) {
  const b = new GB();
  const n = tall ? 9 : 7;
  const H = tall ? 0.7 : 0.42;
  const c0 = new THREE.Color(tall ? 0x4a8a2a : 0x4f9230), c1 = new THREE.Color(tall ? 0xb6e05a : 0xb0dc64), tmp = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (i % 2) * 0.4;
    const h = H * (0.65 + ((i * 37) % 10) / 22);
    b.add(bladeGeo(tall ? 0.07 : 0.05, h, 0.12 + (i % 3) * 0.06, a), 0, {
      x: Math.sin(a) * 0.07, z: Math.cos(a) * 0.07, outline: false,
      colorFn: (x, y) => tmp.copy(c0).lerp(c1, Math.min(1, y / H)).getHex(),
    });
  }
  return b.build();
}
function fern() {
  const b = new GB();
  const c0 = new THREE.Color(0x2f6a30), c1 = new THREE.Color(0x6aa84a), tmp = new THREE.Color();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    b.sphere(0.2, 0, { x: Math.sin(a) * 0.2, y: 0.16, z: Math.cos(a) * 0.2, sx: 0.28, sy: 0.08, sz: 1.3, ry: a, rx: -0.5, outline: false, ws: 6, hs: 2,
      colorFn: (x, y, z) => tmp.copy(c0).lerp(c1, Math.min(1, Math.hypot(x, z) / 0.4)).getHex() });
  }
  return b.build();
}
function pebble() {
  const b = new GB();
  b.ico(0.12, 0xb0a89e, { y: 0.03, sy: 0.55, detail: 0, jitter: 0.3, seed: 1, outline: false });
  b.ico(0.08, 0x9a948c, { x: 0.15, y: 0.02, z: 0.05, sy: 0.6, detail: 0, jitter: 0.3, seed: 4, outline: false });
  b.ico(0.06, 0xc0b8ac, { x: -0.1, y: 0.02, z: 0.12, sy: 0.6, detail: 0, jitter: 0.3, seed: 6, outline: false });
  return b.build();
}
function shell() {
  const b = new GB();
  b.cone(0.09, 0.2, 0xffb8c0, { y: 0.07, rx: Math.PI / 2 - 0.2, seg: 8, outline: false });
  b.sphere(0.08, 0xffd0d6, { z: -0.08, y: 0.06, ws: 8, hs: 4, outline: false });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    b.sphere(0.035, 0xffa04a, { x: 0.28 + Math.sin(a) * 0.06, y: 0.02, z: 0.1 + Math.cos(a) * 0.06, sx: 1, sy: 0.4, sz: 2.2, ry: a, ws: 4, hs: 4, outline: false });
  }
  return b.build();
}
/** Clover's errand: the decorative shell's spiral and body (no starfish), striped in rainbow hues along its length and
 *  softly glowing, so it reads apart from the plain pink shells scattered on the sand. Model units, ≈ 0.2 m long */
function rainbowShell() {
  const prize = paintedPart('rainbow_shell');
  if (prize) return prize;
  const b = new GB(), col = new THREE.Color();
  const hue = (x, y, z) => col.setHSL((((z + 0.2) * 3.2) % 1 + 1) % 1, 0.9, 0.6).getHex();
  b.cone(0.09, 0.2, 0, { y: 0.07, rx: Math.PI / 2 - 0.2, seg: 10, colorFn: hue, glow: 0.45 });
  b.sphere(0.08, 0, { z: -0.08, y: 0.06, ws: 10, hs: 8, colorFn: hue, glow: 0.45 });
  return b.build();
}
export function rainbowShellModel() { return cache.rainbowShell || (cache.rainbowShell = rainbowShell()); }
/** Ribbit's parade: a paper lantern hung from a short shepherd's-crook post. Two models so the paper can light on its
 *  own material: the post and the lantern's wooden cap and base (model units ≈ m, 1.5 m tall), and the round paper
 *  body (white vertex colour: the scenery tints it, unlit cream to lit warm, and ramps its glow) */
function paradePost() {
  const post = paintedPart('parade_post');
  if (post) return post;
  const b = new GB();
  b.cyl(0.05, 0.065, 1.42, 0x8a5a30, { y: 0.71, seg: 7 });
  b.box(0.46, 0.05, 0.05, 0x8a5a30, { x: 0.2, y: 1.42 });
  b.sphere(0.05, 0x9a6438, { x: 0.42, y: 1.42, ws: 7, hs: 5 });
  b.cyl(0.012, 0.012, 0.12, 0x5a3a24, { x: 0.38, y: 1.36, seg: 4, outline: false });
  b.cyl(0.085, 0.11, 0.05, 0xd0503a, { x: 0.38, y: 1.29, seg: 8 });
  b.cyl(0.11, 0.085, 0.05, 0xd0503a, { x: 0.38, y: 0.95, seg: 8 });
  for (let i = 0; i < 2; i++) b.sphere(0.1, 0x7cbf4a, { x: (i ? -1 : 1) * 0.16, y: 0.06, z: 0.1, sy: 0.6, ws: 8, hs: 6 });
  return b.build();
}
export const PARADE_PAPER = { x: 0.38, y: 1.12 };   // the paper's centre in model space (the post at the origin)
function paradePaper() {
  const paper = new GB();
  if (addPaintedPart(paper, 'parade_paper', new THREE.Matrix4().makeTranslation(PARADE_PAPER.x, PARADE_PAPER.y, 0))) return paper.build();
  const b = new GB();
  b.sphere(0.2, 0xffffff, { x: PARADE_PAPER.x, y: PARADE_PAPER.y, sy: 0.85, ws: 12, hs: 9, glow: 1 });
  return b.build();
}
export function paradeLanternModels() { return cache.paradeLantern || (cache.paradeLantern = { post: paradePost(), paper: paradePaper() }); }
/** the landmark keepsakes (data.js SECRETS): small procedural models, model units ≈ m, resting on the ground at the
 *  origin and facing +Z (out from the landmark). `main` stays; `lid` is the part that goes once a `keep` keepsake is
 *  found (the bottle's cork and rolled message), so an opened bottle stays on the sand. Glowing just enough to catch the
 *  eye up close in shade; the scenery adds no light */
function secretAcorn() {
  const part = paintedPart('acorn');
  if (part) return { main: part };
  const b = new GB();
  b.sphere(0.13, 0xd89a48, { y: 0.15, sy: 1.25, ws: 14, hs: 10, glow: 0.5 });
  b.sphere(0.14, 0x7a5030, { y: 0.24, sy: 0.6, t1: Math.PI * 0.5, ws: 14, hs: 6, colorFn: (x, y, z) => (Math.floor((x + 1) * 40) + Math.floor((z + 1) * 40)) % 2 ? 0x7a5030 : 0x6a4428 });
  b.cyl(0.018, 0.024, 0.08, 0x5a3a24, { y: 0.33, rz: 0.3, seg: 6 });
  b.sphere(0.03, 0xfff0a8, { x: 0.05, y: 0.18, z: 0.11, ws: 6, hs: 4, outline: false, glow: 1 });   // a glint
  for (let i = 0; i < 3; i++) { const a = 0.6 + i * 2.1; b.sphere(0.08, 0x6aae3a, { x: Math.sin(a) * 0.16, y: 0.02, z: Math.cos(a) * 0.16, sy: 0.35, sx: 1.5, ry: a, ws: 7, hs: 4 }); }
  return { main: b.build() };
}
function secretStone() {
  const part = paintedPart('keep_stone');
  if (part) return { main: part };
  const b = new GB();
  b.ico(0.17, 0x9fb2c2, { y: 0.1, sy: 0.65, detail: 1, jitter: 0.25, seed: 3, colorFn: (x, y, z, nx, ny) => (ny > 0.55 ? 0xf6faff : 0xa8b4c0) });
  b.add(new THREE.OctahedronGeometry(0.09, 0), 0x8fd8ff, { x: 0.03, y: 0.22, sy: 2.0, rz: -0.25, flat: true, glow: 0.8 });
  b.add(new THREE.OctahedronGeometry(0.06, 0), 0xc8f0ff, { x: -0.08, y: 0.18, z: 0.04, sy: 1.8, rz: 0.5, flat: true, glow: 0.8 });
  b.add(new THREE.OctahedronGeometry(0.05, 0), 0xb8ecff, { x: 0.06, y: 0.16, z: 0.08, sy: 1.6, rx: 0.5, flat: true, glow: 0.8 });
  return { main: b.build() };
}
function secretBottle(sand = true) {
  if (hasPart('bottle_body') && hasPart('bottle_lid') && (!sand || hasPart('bottle_sand'))) {
    const body = new GB(), top = new GB();
    addPaintedPart(body, 'bottle_body');
    addPaintedPart(top, 'bottle_lid');
    if (sand) addPaintedPart(body, 'bottle_sand');
    const main = body.build(), lid = top.build();
    if (!sand) return { main, lid };
    // Only the cork is beyond the shoulder. Lay it beside the opened bottle in the same draw.
    const cork = lid.geo.clone(), x = cork.attributes.position, ids = [];
    for (let i = 0; i < x.count; i++) if (x.getX(i) > 0.24) ids.push(i);
    cork.setIndex(ids);
    cork.translate(-0.295, -0.07, 0).rotateY(-0.7).translate(0.19, 0.04, 0.105);
    return { main, lid, opened: mergeGeometries([main.geo, cork.toNonIndexed()], false) };
  }
  const b = new GB(), l = new GB();
  // lying on its side along X, half sunk in the sand
  b.cyl(0.08, 0.08, 0.28, 0x9fe0d8, { y: 0.07, rz: Math.PI / 2, seg: 12, glow: 0.25 });
  b.sphere(0.08, 0x9fe0d8, { x: -0.14, y: 0.07, sx: 0.5, ws: 12, hs: 8, glow: 0.25 });
  b.cyl(0.035, 0.07, 0.08, 0x9fe0d8, { x: 0.18, y: 0.07, rz: -Math.PI / 2, seg: 10, glow: 0.25 });   // its shoulder, narrowing to the neck
  b.cyl(0.034, 0.034, 0.06, 0x9fe0d8, { x: 0.25, y: 0.07, rz: Math.PI / 2, seg: 10, glow: 0.25 });
  if (sand) b.sphere(0.07, 0xf6e4b8, { x: 0.04, y: 0.005, sx: 2.6, sy: 0.35, ws: 10, hs: 5, outline: false });   // a little sand drift
  l.cyl(0.03, 0.026, 0.05, 0xb07a48, { x: 0.3, y: 0.07, rz: Math.PI / 2, seg: 8 });                  // the cork
  l.cyl(0.04, 0.04, 0.16, 0xfff4d8, { x: -0.01, y: 0.07, rz: Math.PI / 2, seg: 10, outline: false, glow: 0.3 });   // the rolled message
  l.cyl(0.042, 0.042, 0.02, 0xd0503a, { x: -0.01, y: 0.07, rz: Math.PI / 2, seg: 10, outline: false });           // its ribbon
  return { main: b.build(), lid: l.build() };
}
function secretPouch() {
  const part = paintedPart('keep_pouch');
  if (part) return { main: part };
  const b = new GB();
  b.sphere(0.13, 0xc8a070, { y: 0.11, sy: 0.85, ws: 14, hs: 10, colorFn: (x, y) => (Math.floor(y * 60) % 2 ? 0xc8a070 : 0xbc9466) });
  b.cyl(0.05, 0.08, 0.08, 0xc8a070, { y: 0.24, seg: 10 });
  b.torus(0.055, 0.012, 0xd0503a, { y: 0.23, rx: Math.PI / 2, ts: 14, rs: 4 });
  for (let i = 0; i < 5; i++) b.cone(0.03, 0.07, 0xc8a070, { x: Math.sin(i * 1.26) * 0.045, y: 0.3, z: Math.cos(i * 1.26) * 0.045, rx: Math.cos(i * 1.26) * 0.4, rz: -Math.sin(i * 1.26) * 0.4, seg: 4, outline: false });
  for (const [x, z] of [[0.16, 0.08], [0.12, 0.15], [0.2, 0.02]]) b.sphere(0.022, 0xf5c040, { x, y: 0.015, z, sy: 0.7, ws: 6, hs: 4, outline: false, glow: 0.8 });   // spilled golden seeds
  return { main: b.build() };
}
const SECRET_MODELS = { acorn: secretAcorn, stone: secretStone, bottle: secretBottle, pouch: secretPouch, ...KEEP_MODELS };
/** the painted pieces of Duskwick's four (kit_dusk_keepsakes); js/props-finds.js KEEP_MODELS has the code-built ones */
const KEEP_PARTS = { 'duskwick:k1': 'keep_wick', 'duskwick:k2': 'keep_lantern', 'duskwick:k3': 'keep_pebble', 'duskwick:k4': 'keep_hook' };
/** a keepsake's model parts ({ main, lid? }), cached; null for an unknown id. Another land's (S-082b, js/content/keepsakes.js) has a
 *  builder of its own here under its id, or its row's `model` names one of these */
export function secretModel(id) {
  if (!SECRET_MODELS[id]) { const k = landKeepsake(id); if (!k || !SECRET_MODELS[k.model]) return null; id = k.model; }
  const key = 'secret_' + id;
  if (!cache[key]) { const part = KEEP_PARTS[id] && paintedPart(KEEP_PARTS[id]); cache[key] = part ? { main: part } : SECRET_MODELS[id](); }
  return cache[key];
}
/** a Bottle Chain bottle (col_bottle, S-075a): the keepsake's own model, corked; `afloat` without its drift of sand */
export const chainBottleModel = (afloat) => (afloat ? cache.bottleAfloat || (cache.bottleAfloat = secretBottle(false)) : secretModel('bottle'));
/** a Lamp Log's niche for js/letters-mod.js: the kit's arched one (S-082b, js/props-kit.js kitLogNiche: the niche, and the rolled page
 *  that is gone once it is read) with a Spiral of its own on the keystone, a ribbon that glows while the page waits (S-075a).
 *  { niche, page, spiral }, ≤ 200 tris in all */
/** the Spiral of a Lamp Log: a flat ribbon of two turns on the keystone's face, dz m before it */
function spiralRibbon(dz = 0) {
  const N = LOG_NICHE, s = new GB();
  const n = 20, pos = [], at = (k, r) => { const a = (k / n) * 2 * TAU, q = 0.012 + (k / n) * 0.05 + r; return [Math.sin(a) * q, Math.cos(a) * q, 0]; };
  for (let i = 0; i < n; i++) { const A = at(i, -0.006), B = at(i, 0.006), C = at(i + 1, -0.006), E = at(i + 1, 0.006); pos.push(...A, ...C, ...B, ...B, ...C, ...E); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  s.add(g, 0xffd27a, { x: N.spiral[0], y: N.spiral[1], z: N.spiral[2] + dz, outline: false, flat: true, glow: 1 });
  return s.build();
}
function logNiche() {
  const niche = paintedPart('kit_log_niche'), page = paintedPart('kit_log_page');
  if (niche && page) return { niche, page, open: paintedPart('kit_log_page_open'), spiral: spiralRibbon() };   // (`open`: the page once it is read)
  return { ...kitLogNiche(), spiral: spiralRibbon() };
}
/** S-093b: a page of the Book pinned to a stone, in the niche's frame (the stone's face at z = 0, the Spiral where the niche has its own): { niche (two brass pins, the
 *  dark round the Spiral: they stay), page (the sheet), spiral } */
function pinnedPage() {
  const b = new GB(), p = new GB(), N = LOG_NICHE, INK = 0x3d2f22;
  b.box(0.19, 0.19, 0.03, 0x5a5048, { y: N.spiral[1], z: 0.012 });
  for (const x of [-0.12, 0.12]) b.ico(0.02, 0xd9a54a, { x, y: 0.36, z: 0.035, detail: 0, glow: 0.1, outline: false });
  p.box(0.34, 0.4, 0.012, 0xf3e7c9, { y: 0.2, z: 0.02, rz: 0.03 });
  for (let i = 0; i < 5; i++) p.box(i === 4 ? 0.12 : 0.24, 0.012, 0.004, INK, { x: i === 4 ? -0.06 : 0, y: 0.3 - i * 0.05, z: 0.028, rz: 0.03, outline: false });
  return { niche: b.build(), page: p.build(), spiral: spiralRibbon(0.036 - N.spiral[2]) };
}
export function pinnedPageModel() { return cache.pinnedPage || (cache.pinnedPage = pinnedPage()); }
export function logNicheModel() { return cache.logNiche || (cache.logNiche = logNiche()); }
// ---------------------------------------------------------------- Mote's traces (S-090b, js/mote-traces.js)
/** prop_scrap_lamp: a jam jar 0.25 m tall over all with a wire handle, and a cold wick in it (its glow is there to turn up: glow 1, and the lamp's own toonMat has
 *  glowBase 0). `note`: a folded paper stands in it. One mesh, ≤ 220 triangles: the colours carry their own alpha, the glass last, so that all of it is one draw
 *  and what is inside shows through */
function scrapLamp(note) {
  const alpha = (geo, a) => {
    const c = geo.attributes.color, n = c.count, out = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) out.set([c.getX(i), c.getY(i), c.getZ(i), a], i * 4);
    geo.setAttribute('color', new THREE.BufferAttribute(out, 4));
    return geo;
  };
  const jar = paintedPart('scrap_lamp'), glass = paintedPart('scrap_glass'), paper = note && paintedPart('scrap_note');
  if (jar && glass) {   // (without the paper it is whole)
    const geo = mergeGeometries([alpha(jar.geo, 1), ...(paper ? [alpha(paper.geo, 1)] : []), alpha(glass.geo, SCRAP_GLASS)], false);
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    return { geo, ol: null };
  }
  const b = new GB(), g = new GB(), WIRE = 0x8a8f98;
  b.cyl(0.0765, 0.0765, 0.009, WIRE, { y: 0.166, open: true, seg: 8 });                                         // the wire round its neck
  b.torus(0.072, 0.0055, WIRE, { y: 0.174, arc: Math.PI, rs: 3, ts: 6 });                                       // the handle
  b.torus(0.074, 0.005, 0xe8f0f2, { y: 0.186, rx: Math.PI / 2, rs: 3, ts: 8 });                                 // the lip of the glass
  b.ico(0.016, 0xf2b45a, { x: -0.03, y: 0.024, z: -0.02, detail: 0, glow: 1 });                                 // the wick, cold
  if (note) b.box(0.05, 0.08, 0.01, 0xf3ead8, { x: 0.012, y: 0.062, z: 0.008, rz: -0.3, rx: -0.12, ry: 0.5 });   // the paper, folded, leaning on the glass
  g.cyl(0.072, 0.07, 0.008, 0xe8f0f2, { y: 0.006, open: true, seg: 8 });                                                    // its thick foot
  g.lathe([[0.07, 0.002], [0.087, 0.022], [0.09, 0.1], [0.07, 0.15], [0.074, 0.185]], 0xe8f0f2, { seg: 8 });
  const geo = mergeGeometries([alpha(b.build().geo, 1), alpha(g.build().geo, SCRAP_GLASS)], false);
  geo.computeBoundingSphere(); geo.computeBoundingBox();
  return { geo, ol: null };
}
/** how much of what is behind it the jar's glass covers */
export const SCRAP_GLASS = 0.45;
export function scrapLampModel(note = true) { const k = 'scrapLamp' + (note ? 1 : 0); return cache[k] || (cache[k] = scrapLamp(note)); }
/** decal_scorch_spiral: three turns of soot in the ground, ember at their edge, soft as soot is; it fills the canvas but for a small margin */
export function scorchCanvas(size = 256) {
  const layer = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; }, m = size / 2, P = spiralPoints(size * 0.485, 780, 3);
  /** dabs of `col` along it, `w` wide, uneven, thinning toward both ends (so close together that they run into one stroke where it is thinnest and the turn widest) */
  const dabs = (w, col) => {
    const c = layer(), x = c.getContext('2d');
    P.forEach(([a, b], i) => {
      const k = i / (P.length - 1), r = w * (0.82 + 0.36 * hash2((i / 12) | 0, 7, 90)) * Math.min(1, 0.45 + k * 5, 0.35 + (1 - k) * 14), g = x.createRadialGradient(m + a, m + b, 0, m + a, m + b, r);
      g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(0.55, `rgba(${col},0.85)`); g.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = g; x.beginPath(); x.arc(m + a, m + b, r, 0, TAU); x.fill();
    });
    return c;
  };
  const out = layer(), x = out.getContext('2d'), soot = dabs(size * 0.032, '58,47,42');
  x.drawImage(dabs(size * 0.052, '201,119,46'), 0, 0);
  x.globalCompositeOperation = 'destination-out'; x.drawImage(soot, 0, 0);   // (the ember is only round the soot, not under it)
  x.globalCompositeOperation = 'destination-in'; x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, 0, size, size);
  x.globalCompositeOperation = 'source-over'; x.globalAlpha = 0.55; x.drawImage(soot, 0, 0);
  return out;
}
// ---------------------------------------------------------------- the Catchers' reasons (S-004, world.js placeReasons)
// Code-built fallbacks for the reason_* model slots (assets/manifest.js); model units ≈ m, standing on the origin and
// facing +Z. ART BRIEFs: docs/roadmap/bible/atlas-home.md #placeReasons
const D2R = Math.PI / 180;
/** Grumble's night-lights: a toadstool-shaped glass night-light on a twig stake, 0.42 m tall, cap 0.22 m. Unlit: a
 *  dusty lilac cap with no glow; lit (side story 11, S-195): warm gold. ≤ 500 tris (fallback ≤ 120) */
function nightLight(lit) {
  const lamp = paintedPart(lit ? 'nightlight_lit' : 'nightlight');
  if (lamp) return lamp;
  const b = new GB();
  b.cyl(0.02, 0.02, 0.3, 0x8a5a32, { y: 0.14, seg: 5 });                          // the twig stake (0.01 m in the ground)
  b.cyl(0.028, 0.038, 0.08, 0xf4ead8, { y: 0.33, seg: 6 });                       // the stem
  b.sphere(0.11, lit ? 0xffd27a : 0xb9a6c8, { y: 0.36, sy: 0.55, t1: Math.PI / 2, ws: 8, hs: 4, glow: lit ? 0.9 : 0 });   // the cap: a half sphere
  return b.build();
}
export function nightLightModel(lit = false) { const k = 'nightLight' + (lit ? 1 : 0); return cache[k] || (cache[k] = nightLight(lit)); }
/** Pinch's spyglass: a brass tube 0.55 m long on a three-leg wooden tripod, 0.7 m tall, tilted 6° down toward +Z (the
 *  sea). ≤ 160 tris */
function spyglass() {
  const b = new GB(), top = 0.6, foot = 0.22, lean = Math.atan2(foot, top), leg = Math.hypot(foot, top);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + Math.PI / 3;
    b.box(0.03, leg, 0.03, 0x6e4526, { x: Math.sin(a) * foot / 2, y: top / 2, z: Math.cos(a) * foot / 2, rx: -lean, ry: a, order: 'YXZ' });
  }
  b.box(0.08, 0.04, 0.08, 0x6e4526, { y: top + 0.01 });                            // the tripod head
  const tilt = Math.PI / 2 + 6 * D2R, dy = Math.cos(tilt), dz = Math.sin(tilt), y0 = top + 0.04;
  b.cyl(0.04, 0.032, 0.55, 0xc9a14a, { y: y0, rx: tilt, seg: 8 });                // the brass tube (wider at the lens)
  b.cyl(0.05, 0.05, 0.04, 0x2a3a5a, { x: 0, y: y0 + dy * 0.28, z: dz * 0.28, rx: tilt, seg: 8 });     // the lens rim
  b.cyl(0.024, 0.024, 0.06, 0xc9a14a, { y: y0 - dy * 0.3, z: -dz * 0.3, rx: tilt, seg: 6 });          // the eyepiece
  return b.build();
}
export function spyglassModel() { return cache.spyglass || (cache.spyglass = spyglass()); }
/** Frostbun's scarf: a knee-high round grey rock with a tiny knitted scarf (sky blue, white stripes) folded over it.
 *  Two parts so the scarf can sway: { rock, scarf, pivot } (pivot: the scarf's fold axis, model space). ≤ 220 tris */
function scarfRock() {
  const rock = paintedPart('scarf_rock'), scarf = paintedPart('scarf_sway');
  if (rock && scarf) return { rock, scarf, pivot: [0, 0.2, 0] };
  const r = new GB(), cy = 0.2, R = 0.37;
  r.ico(0.35, 0, { y: cy, sy: 0.8, detail: 1, jitter: 0.12, seed: 7, colorFn: (x, y, z, nx, ny) => (ny > 0.6 ? 0xf2f6fa : 0xa8a096) });
  // the scarf: a box strip 1.1 m × 0.2 m bent over the rock's crown (arc radius R about the x axis through the rock)
  const g = new THREE.BoxGeometry(0.2, 0.02, 1.1, 1, 1, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const th = p.getZ(i) / R, rr = R + 0.008 + p.getY(i);
    p.setXYZ(i, p.getX(i) + Math.sin(th * 3) * 0.015, cy + rr * Math.cos(th) * 0.8 + 0.01, rr * Math.sin(th));
  }
  const s = new GB();
  s.add(g, 0, { flat: true });
  faceColor(s, (x, y, z) => (Math.floor((Math.atan2(z, (y - cy) / 0.8) / (1.1 / R)) * 9 + 4.5) % 2 ? 0xffffff : 0x9fdcff));
  for (const k of [-1, 1]) s.ico(0.035, 0xffffff, { x: 0.05 * k, y: cy + R * 0.8 * Math.cos(1.49) - 0.03, z: k * R * Math.sin(1.49), detail: 0 });   // the pom-pom fringe
  return { rock: r.build(), scarf: s.build(), pivot: [0, cy, 0] };
}
export function scarfRockModel() { return cache.scarfRock || (cache.scarfRock = scarfRock()); }
/** Frostbun's snow cradle: an oval nest of packed snow, 1.4 × 0.9 × 0.25 m, raised rounded walls round a pale-blue
 *  hollow (the decal_snow_cradle texture goes on the hollow when it is loaded). { nest, hollow (a disc with UVs),
 *  hollowColor }. ≤ 200 tris */
function snowCradle() {
  const b = new GB(), shade = (x, y, z, nx, ny) => (ny > 0.35 ? 0xf6faff : 0xdde6ee);
  const nest = paintedPart('snow_cradle');
  if (!nest) b.lathe([[0.71, 0.0], [0.68, 0.17], [0.6, 0.25], [0.5, 0.17], [0.42, 0.02]], 0, { seg: 14, sz: 0.9 / 1.4, colorFn: shade });
  // the hollow keeps its UVs for the decal (GB drops them): a plain disc, its colour from the material
  const hollow = new THREE.CircleGeometry(0.46, 14);
  hollow.rotateX(-Math.PI / 2); hollow.scale(1, 1, 0.9 / 1.4); hollow.translate(0, 0.05, 0);
  return { nest: nest || b.build(), hollow, hollowColor: 0xcfe8ff };
}
export function snowCradleModel() { return cache.snowCradle || (cache.snowCradle = snowCradle()); }
/** the chalk tally's quad on the lighthouse door (m) */
export const TALLY_SIZE = { w: 0.5, h: 0.7 };
/** the F-canvas fallback of the reason_tally decal: 37 white chalk strokes in groups of five (four upright, one across)
 *  and a tiny crab doodle, on transparency, 256 × 256. Drawn 1.4× wide (the quad is 0.5 × 0.7 m), like the webp */
export function tallyCanvas(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), u = size / 256, wide = TALLY_SIZE.h / TALLY_SIZE.w;
  g.scale(u * wide, u);   // drawn in true proportions on a 183 × 256 page: the quad's 0.5 × 0.7 m undoes the 1.4× width
  g.strokeStyle = '#ffffff'; g.fillStyle = '#ffffff'; g.lineCap = 'round'; g.lineWidth = 4;
  const wob = (i) => Math.sin(i * 12.9898) * 1.6;       // a little hand wobble, deterministic
  const line = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  let n = 0;
  const per = [5, 5, 5, 5, 5, 5, 5, 2], rows = [[0, 1, 2], [3, 4, 5], [6, 7]];
  rows.forEach((grp, ri) => grp.forEach((gi, ci) => {
    const x0 = 16 + ci * 56, y0 = 46 + ri * 58, k = per[gi];
    for (let s = 0; s < Math.min(k, 4); s++, n++) line(x0 + s * 9 + wob(n), y0 + wob(n + 7), x0 + s * 9 + wob(n + 3), y0 + 34 + wob(n + 9));
    if (k === 5) { line(x0 - 5, y0 + 26, x0 + 34, y0 + 9); n++; }
  }));
  // the crab: a round body, two claws, little legs and a smile
  const cx = 144, cy = 182;
  g.lineWidth = 3;
  g.beginPath(); g.ellipse(cx, cy, 15, 10, 0, 0, TAU); g.stroke();
  for (const k of [-1, 1]) {
    line(cx + k * 12, cy - 6, cx + k * 20, cy - 17);
    g.beginPath(); g.arc(cx + k * 22, cy - 22, 5.5, 0, TAU * 0.8); g.stroke();
    for (let i = 0; i < 3; i++) line(cx + k * (6 + i * 4), cy + 8, cx + k * (10 + i * 5), cy + 16);
  }
  g.beginPath(); g.arc(cx, cy - 1, 5, 0.2, Math.PI - 0.2); g.stroke();
  for (const k of [-1, 1]) { g.beginPath(); g.arc(cx + k * 5, cy - 4, 1.8, 0, TAU); g.fill(); }
  return c;
}

// ---------------------------------------------------------------- the root door (S-056a, world.js placeRootDoor)
/** the door to Pip's Nook in the Great Tree's roots (the code fallback of the `root_door` model slot; ART BRIEF:
 *  docs/roadmap/bible/atlas-home.md#pips-nook), in metres, standing on the origin and facing +z: a round-topped leaf-green
 *  door 1.1 × 1.6 m with a round lit window and a two-leaf sprout knocker, in a hump of root under a 2.6 m root arch, two
 *  little root steps before it. { frame, leaf, hinge }: the leaf's own origin is its hinge's foot (hinge: [x, y, z] in the
 *  frame's space), so it swings inward about y into the lit hollow behind it. ≤ 500 tris in all */
export const ROOT_DOOR_SIZE = { w: 1.1, h: 1.6, arch: 2.6, sill: 0.16, deep: 1.35, half: 1.06 };
function rootDoor() {
  const frame = new GB(), leaf = paintedPart('root_door_leaf');
  if (leaf && addPaintedPart(frame, 'root_door_frame') && addPaintedPart(frame, 'root_door_room')) {
    return { frame: frame.build(), leaf, hinge: [-ROOT_DOOR_SIZE.w / 2, ROOT_DOOR_SIZE.sill, -0.05] };
  }
  const { w, h, arch, sill, deep, half } = ROOT_DOOR_SIZE, BARK = 0x6e4526, DARK = 0x553420, GREEN = 0x7aa63a, r = w / 2, seg = 5;
  /** a round-topped outline hw wide each side of 0, from y0 up to y1 */
  const arched = (S, hw, y0, y1) => { const s = new S(); s.moveTo(-hw, y0); s.lineTo(hw, y0); s.lineTo(hw, y1 - hw); s.absarc(0, y1 - hw, hw, 0, Math.PI, false); s.lineTo(-hw, y0); return s; };
  const slab = (b, shape, d, c, o) => { const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: seg }); return b.add(g, c, o); };
  const b = new GB(), hump = arched(THREE.Shape, half - 0.08, 0, arch - 0.2);
  hump.holes.push(arched(THREE.Path, r + 0.03, sill, sill + h + 0.03));
  slab(b, hump, deep, 0, { z: -deep, glow: 0.1, colorFn: (x, y, z, nx, ny, nz) => (nz > 0.5 ? BARK : DARK) });
  // the arch: a thick root up one side and down the other, a thinner one twisting over it, toes at its feet
  b.tube([[-half, -0.05, 0.12], [-half + 0.02, 1.2, 0.05], [-0.72, 2.12, 0.04], [0, arch - 0.17, 0.06], [0.74, 2.1, 0.04], [half - 0.04, 1.15, 0.05], [half, -0.05, 0.14]], 0.17, BARK, { tseg: 9, rs: 5, glow: 0.22 });
  b.tube([[-half - 0.02, 0.5, 0.2], [-0.86, 1.75, 0.2], [-0.2, 2.34, 0.22], [0.62, 2.1, 0.17]], 0.07, 0x8a5a34, { tseg: 6, rs: 3, outline: false, glow: 0.2 });
  for (const s of [-1, 1]) b.tube([[s * half, 0.22, 0.1], [s * (half + 0.12), 0.06, 0.34], [s * (half + 0.05), -0.02, 0.62]], 0.1, BARK, { tseg: 3, rs: 3, glow: 0.2 });
  b.box(w + 0.28, 0.08, 0.34, 0x8a5a34, { y: 0.04, z: 0.42, glow: 0.15 }).box(w + 0.1, 0.16, 0.26, 0x9a6a3e, { y: 0.08, z: 0.14, glow: 0.15 });          // the steps
  b.add(new THREE.ShapeGeometry(arched(THREE.Shape, r, sill, sill + h), seg), 0xffb45c, { z: -deep + 0.03, glow: 0.34, outline: false });         // the hollow's warm light
  const l = new GB(), x0 = r, wy = h - 0.5;
  slab(l, arched(THREE.Shape, r - 0.01, 0, h), 0.09, GREEN, { x: x0, z: -0.09, glow: 0.2 });
  for (const x of [-0.24, 0.24]) l.box(0.025, h - 0.25, 0.015, 0x5f8a2c, { x: x0 + x, y: (h - 0.25) / 2, z: 0.004, glow: 0.12, outline: false });
  l.add(new THREE.CircleGeometry(0.2, 10), 0xffe7a0, { x: x0, y: wy, z: 0.012, glow: 0.6, outline: false });
  l.torus(0.2, 0.035, DARK, { x: x0, y: wy, z: 0.015, rs: 3, ts: 9, outline: false });
  l.box(0.03, 0.16, 0.03, 0xc9a14a, { x: x0, y: 0.68, z: 0.025, outline: false });                                 // the knocker: a brass stem, two leaves
  for (const s of [-1, 1]) l.ico(0.1, 0x8fd14f, { x: x0 + s * 0.085, y: 0.77, z: 0.04, detail: 0, sy: 0.5, sz: 0.35, rz: s * 0.5, glow: 0.3, outline: false });
  return { frame: b.build(), leaf: l.build(), hinge: [-r, sill, -0.05] };
}
export function rootDoorBuilt() { return cache.rootDoor || (cache.rootDoor = rootDoor()); }

// ---------------------------------------------------------------- the Hollow doors (S-073, world.js placeHollowDoors)
/** the door in a fairy ring's stump (the ART BRIEF kit_spiral_door_stump, docs/roadmap/bible/dungeons.md#hollows): a round-topped
 *  bark panel 0.9 × 1.1 m under a low hood of root that grows out of the stump's side. In metres, on the ground, facing +z, the
 *  panel's front at z = 0 and the stump's middle PANEL_D behind it. { frame, panel }: the panel sinks HOLLOW_DOOR.sink m into the
 *  stump's foot to open. The Spirals (js/hollow-mod.js: a card on the panel, one on the back of the doorway behind it) lie at
 *  HOLLOW_DOOR.spiral / .back: [y, z, half their size]. ≤ 300 tris in all. The painted one (tools/art/lamplighter-kit) is hollow to its
 *  back, its way down lit from below: the second Spiral (`back`) lies on the lintel over the door instead */
export const HOLLOW_DOOR = { w: 0.9, h: 1.1, half: 0.66, top: 1.42, deep: 0.95, sink: 1.24, spiral: [0.6, 0.012, 0.33], back: [0.68, -0.36, 0.25] };
function hollowDoor() {
  const leaf = paintedPart('hollow_stump_panel'), shell = new GB();
  if (leaf && addPaintedPart(shell, 'hollow_stump') && addPaintedPart(shell, 'hollow_stump_inside')) return { frame: shell.build(), panel: leaf, back: [1.25, 0.196, 0.088] };
  const { w, h, half, top, deep } = HOLLOW_DOOR, back = 0.375, BARK = 0x6e4526, DARK = 0x4a2e1b, LIGHT = 0x8a5a3c, MOSS = 0x7aa63a;
  const slab = (b, shape, d, c, o = {}) => b.add(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 2 }), c, o);
  /** a round-topped outline: hw wide each side of 0, from y0 up to y1 */
  const arched = (S, hw, y0, y1, r = hw - 0.02) => { const s = new S(); s.moveTo(-hw, y0); s.lineTo(hw, y0); s.lineTo(hw, y1 - r); s.absarc(hw - r, y1 - r, r, 0, Math.PI / 2, false); s.absarc(-hw + r, y1 - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-hw, y0); return s; };
  const b = new GB(), hood = arched(THREE.Shape, half - 0.05, -0.12, top - 0.1);
  hood.holes.push(arched(THREE.Path, w / 2 + 0.015, 0, h + 0.015));
  slab(b, hood, back, 0, { z: -back, glow: 0.08, colorFn: (x, y, z, nx, ny, nz) => (nz > 0.5 ? BARK : ny > 0.3 ? LIGHT : DARK) });
  // the rest of it, shrinking down to the stump; its front is the back of the doorway: dark, lit a little from below
  const rear = new THREE.ExtrudeGeometry(arched(THREE.Shape, half - 0.05, -0.12, top - 0.1), { depth: deep - back, bevelEnabled: false, curveSegments: 2 }), pos = rear.attributes.position;
  for (let i = 0; i < pos.count; i++) if (pos.getZ(i) < 0.01) pos.setXY(i, pos.getX(i) * 0.7, pos.getY(i) * 0.6);
  rear.computeVertexNormals();
  b.add(rear, 0, { z: -deep, glow: 0.2, colorFn: (x, y, z, nx, ny, nz) => (nz > 0.9 ? (y < 0.3 ? 0x7a4c2c : 0x24170e) : ny > 0.3 ? LIGHT : BARK) });
  // the hood's edge: one root up, over and down again, its toes on the ground; a cushion of moss on its shoulder
  b.tube([[-half - 0.02, -0.08, 0.1], [-half + 0.02, 0.7, 0.03], [-0.42, 1.18, 0.02], [0.02, top - 0.07, 0.05], [0.44, 1.16, 0.02], [half - 0.03, 0.68, 0.03], [half + 0.03, -0.08, 0.12]], 0.105, LIGHT, { tseg: 9, rs: 3, glow: 0.1 });
  for (const s of [-1, 1]) b.tube([[s * half, 0.16, 0.08], [s * (half + 0.1), 0.04, 0.28], [s * (half + 0.02), -0.04, 0.5]], 0.075, BARK, { tseg: 2, rs: 3, glow: 0.1 });
  b.ico(0.16, MOSS, { x: -0.36, y: top - 0.16, z: 0.02, detail: 0, rz: 0.6, sx: 1.5, sy: 0.5, outline: false });
  // a root for a step in the doorway (the stump's own come through here)
  b.box(w, 0.24, 0.24, DARK, { y: 0.07, z: -0.26, glow: 0.12, outline: false });
  const p = new GB();
  slab(p, arched(THREE.Shape, w / 2, 0, h), 0.09, 0, { z: -0.09, glow: 0.12, colorFn: (x, y, z, nx, ny, nz) => (nz > 0.9 ? BARK : LIGHT) });
  return { frame: b.build(), panel: p.build() };
}
export function hollowDoorBuilt() { return cache.hollowDoor || (cache.hollowDoor = hollowDoor()); }

/** a Hollow's 60-gem bag (S-073; the glyph `*`): a fat cloth pouch 0.4 m tall, tied, three gems at its neck. It stands on its
 *  own foot */
function gemBag() {
  const part = paintedPart('gem_bag');
  if (part) return part;
  const b = new GB(), T = THORN;
  b.sphere(0.19, T.cloth, { y: 0.14, sy: 0.78, ws: 10, hs: 6 });
  b.cyl(0.05, 0.1, 0.1, T.cloth, { y: 0.29, seg: 8 });
  b.cone(0.1, 0.1, T.cloth, { y: 0.37, seg: 7, rx: Math.PI });
  b.torus(0.06, 0.016, T.string, { y: 0.31, rx: Math.PI / 2, ts: 10, rs: 3, outline: false });
  for (const [x, y, z, k] of [[0.02, 0.43, 0, 1], [-0.05, 0.41, 0.03, 0.75], [0.04, 0.4, -0.04, 0.7]]) b.add(new THREE.OctahedronGeometry(0.055 * k, 0), T.gem, { x, y, z, sy: 1.4, outline: false, glow: 0.6 });
  return b.build();
}
export function gemBagModel() { return cache.gemBag || (cache.gemBag = gemBag()); }

// ---------------------------------------------------------------- healed states (S-011, atlas-home #healed-states)
// Code-built fallbacks for the heal_glowmoss and heal_spring model slots (assets/manifest.js); no outlines (one draw
// each). ART BRIEFs: docs/roadmap/bible/atlas-home.md #healed-states
/** the glow-moss on Grumble's Crown at landmark height H, in the landmark's local frame (props.js landmarkParts 'woods':
 *  the group sits 0.25 m into the ground, so ground level is local y 0.25): 12 flattened-sphere cushions 0.4-1.1 m,
 *  8 on the stem's root flare and 4 under the cap rim, from hash2 (no RNG): half-domes sitting on the surface, darker toward
 *  their rim. { built, patches: [{ p, n, s }] }, p the
 *  cushion's centre, n its outward normal, s its size (m): spore beads in the kit (≤ 3000 tris), cards on the fallback (≤ 600 tris) */
export const MOSS = { color: 0x7aa63a, glow: 0x9be86a, day: 0.3, night: 0.8, flare: 8, rim: 4, size: [0.4, 1.1], seed: 113 };
// Each cushion faces +Z. Wrap its contact plane to the folds of the stem
// or the underside of the fluted cap (tools/art/woods, authored at H = 21).
function mossPillow(b, i, a, r, y, s, rim) {
  addPaintedPart(b, s >= 0.8 ? 'moss_c' : i % 2 ? 'moss_b' : 'moss_a');
  const geo = b.parts.at(-1), pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    const u = pos.getX(k) * s, v = pos.getY(k) * s, depth = pos.getZ(k);
    const h = y + v, theta = a + u / r;
    let R, Y;
    if (rim) {
      R = r + v;
      Y = 13.91 - (R - 5.82) * 0.032 - (0.36 - (R - 5.82) * 0.11) * (0.5 + 0.5 * Math.cos(32 * theta)) - depth;
    } else {
      const t = Math.max(0, Math.min(1, (h - 0.45) / 0.44));
      const fold = (0.5 + 0.5 * Math.cos(12 * theta + 0.33 * Math.sin(4 * theta) + 0.5 * Math.sin(0.54 * h))) ** 0.82;
      R = 2.54 - t * 0.23 + Math.max(0, 0.45 - h) * 0.23 - Math.max(0, h - 0.89) * 0.21 + (0.36 + Math.max(0, 0.45 - h) * 0.59 - 0.17 * t - Math.max(0, h - 0.89) * 0.14) * fold + depth;
      Y = h;
    }
    pos.setXYZ(k, Math.sin(theta) * R, Y, Math.cos(theta) * R);
  }
  geo.attributes.normal.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(
    new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeRotationX(rim ? Math.PI / 2 : -0.35))));
}
function healMoss(H) {
  const beads = H === 21 && ['moss_a', 'moss_b', 'moss_c'].every(hasPart);
  const b = new GB(), w = H / 15, sh = H * 0.7, cr = H * 0.36, cy = sh - 0.2, patches = [];
  // the stem's lathe profile (landmarkParts): radius at local height y on the flare
  const prof = [[2.3 * w, 0], [1.9 * w, 0.35], [1.55 * w, 1.5], [1.35 * w, sh * 0.45]];
  const rAt = (y) => { for (let i = 0; i + 1 < prof.length; i++) { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); } return prof[prof.length - 1][0]; };
  const h = (i, k) => hash2(i, k, MOSS.seed);
  // a cushion: MOSS.color on its crown, a touch darker toward its rim (the dome's normal against the surface it sits on)
  const base = new THREE.Color(MOSS.color), dark = new THREE.Color(MOSS.color).multiplyScalar(0.72), mc = new THREE.Color();
  let up = [0, 0, 1];
  const moss = (x, y, z, nx, ny, nz) => mc.copy(dark).lerp(base, Math.min(1, Math.max(0, nx * up[0] + ny * up[1] + nz * up[2]) * 1.4)).getHex();
  const size = (i) => MOSS.size[0] + (MOSS.size[1] - MOSS.size[0]) * h(i, 2);
  for (let i = 0; i < MOSS.flare; i++) {
    // round the flare in eight sectors (a jittered angle each), 0.4-1.4 m up the stem, hugging its surface
    const a = ((i + 0.2 + 0.6 * h(i, 0)) / MOSS.flare) * TAU, y = 0.4 + 1.0 * h(i, 1), s = size(i), r = rAt(y);
    const sa = Math.sin(a), ca = Math.cos(a);
    up = [sa, 0, ca];
    if (beads) mossPillow(b, i, a, r, y, s, false);
    else b.sphere(s / 2, 0, { x: sa * (r - 0.03), y, z: ca * (r - 0.03), sx: 1, sy: 0.4, sz: 0.75, rx: Math.PI / 2, ry: a, order: 'YXZ', t1: Math.PI / 2, ws: 9, hs: 3, outline: false, colorFn: moss });
    patches.push({ p: [sa * (r + 0.08), y, ca * (r + 0.08)], n: [sa, 0, ca], s });
  }
  for (let i = 0; i < MOSS.rim; i++) {
    // under the cap rim (the gills' lathe starts at cr × 0.97, cy − 0.1), hanging flat: seen from below
    const j = MOSS.flare + i, a = ((i + 0.5 * h(j, 0)) / MOSS.rim) * TAU + 0.4, rr = cr * (0.78 + 0.1 * h(j, 1)), s = size(j);
    const sa = Math.sin(a), ca = Math.cos(a), y = cy - 0.1 + 0.35 * ((cr * 0.97 - rr) / (cr * 0.27)) - 0.06;
    up = [0, -1, 0];
    if (beads) mossPillow(b, j, a, rr, y, s, true);
    else b.sphere(s / 2, 0, { x: sa * rr, y: y + 0.03, z: ca * rr, sx: 1, sy: 0.4, sz: 0.8, rx: Math.PI, ry: a, order: 'YXZ', t1: Math.PI / 2, ws: 9, hs: 3, outline: false, colorFn: moss });
    patches.push({ p: [sa * rr, y - 0.05, ca * rr], n: [0, -1, 0], s });
  }
  return { built: b.build(), patches, beads };
}
export function healMossModel(H) { const k = 'healMoss' + H; return cache[k] || (cache[k] = healMoss(H)); }
/** the warm spring by the Peaks (standing on the origin): a 1.2 m water disc 0.2 m above the ground in the shipped water
 *  material's colours (terrain.js uShallow at the rim, uDeep toward the middle), 7 dark rim stones (ico, #5a5a66) round
 *  r 1.4 m and six snow-melt crocuses (#c9a6ff, #fff3a0) just outside them. ≤ 400 tris */
export const SPRING = { r: 1.2, y: 0.2, rim: 1.4, stones: 7, stone: 0x5a5a66, crocus: [0xc9a6ff, 0xfff3a0], shallow: 0x46dcd2, deep: 0x1b86c8, steam: 24, rise: 1.5 };
function healSpring() {
  const pool = paintedPart('heal_spring');
  if (pool) return pool;
  const b = new GB(), S = SPRING, sh = new THREE.Color(S.shallow), dp = new THREE.Color(S.deep), c = new THREE.Color();
  // the disc (a flat cylinder, so its edge is a short wall down to the ground); the middle a third of the way to deep
  b.cyl(S.r, S.r, S.y, 0, { y: S.y / 2, seg: 16, outline: false, glow: 0.15, colorFn: (x, y, z) => c.copy(sh).lerp(dp, 0.35 * (1 - Math.min(1, Math.hypot(x, z) / S.r))).getHex() });
  for (let i = 0; i < S.stones; i++) {
    const a = ((i + 0.3 * hash2(i, 1, 59)) / S.stones) * TAU, r = 0.2 + 0.12 * hash2(i, 2, 59);
    b.ico(r, S.stone, { x: Math.sin(a) * S.rim, y: r * 0.45, z: Math.cos(a) * S.rim, sy: 0.7, detail: 0, jitter: 0.25, seed: i + 3, outline: false });
  }
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * TAU + 0.25 * hash2(i, 3, 59), r = S.rim + 0.35 + 0.15 * hash2(i, 4, 59), x = Math.sin(a) * r, z = Math.cos(a) * r;
    b.cyl(0.012, 0.015, 0.12, 0x6aae3a, { x, y: 0.06, z, seg: 3, outline: false });                                       // the stalk
    b.cone(0.05, 0.11, S.crocus[i % 2], { x, y: 0.17, z, rx: Math.PI, seg: 5, outline: false, glow: 0.1 });                 // the cup (open side up)
  }
  return b.build();
}
export function healSpringModel() { return cache.healSpring || (cache.healSpring = healSpring()); }

// ---------------------------------------------------------------- thornvine (S-013, world.js placeThorns, gates.js)
// Code-built fallbacks for the thornvine_ring and home_gem_pouch model slots (assets/manifest.js); model units ≈ m,
// standing on the origin. ART BRIEFs: docs/roadmap/bible/atlas-home.md #placeThorns and the S-013 PR
/** the thornvine look: stems, thorns, flowers, leaves; the ring's arcs reach r 1.9 and 1.1 m up; the gem pouch's cloth,
 *  drawstring and gem tip */
export const THORN = { r: 1.9, h: 1.1, arcs: 18, stem: 0x5a2a6a, thorn: 0xb05ab8, flower: 0xe8a8f0, leaf: 0x3a6a2a, petal: 0xb05ab8,
  cloth: 0xc98b4b, string: 0x7a4a2e, gem: 0x8ff0e8, stumpS: 0.6, pouchY: 0.32 };
/** a knee-high closed ring of twisting purple bramble: 18 tube arcs round the centre (each rises from the ground, arches
 *  up to 0.55-1.1 m and comes down 40-55° further on, alternately inside and outside so they cross), curled cone thorns,
 *  a few dusky flowers and leaves. One geometry shared by every ring (cached). ≤ 700 tris, outer radius ≤ 1.9 m */
function thornRing() {
  const part = paintedPart('thorn_ring');
  if (part) return part;
  const b = new GB(), T = THORN, n = T.arcs, tr = 0.075;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU + hash2(i, 1, 71) * 0.12, span = (40 + hash2(i, 2, 71) * 15) * (Math.PI / 180);
    const top = i % 3 === 0 ? T.h - tr : 0.55 + hash2(i, 3, 71) * 0.4, r0 = (i % 2 ? 1.68 : 1.5) + hash2(i, 4, 71) * 0.06;
    const pts = [];
    for (let k = 0; k <= 4; k++) {
      const u = k / 4, a = a0 + span * u, rr = r0 + Math.sin(u * Math.PI * 2 + i) * 0.06, y = Math.sin(u * Math.PI) * top + (k === 0 || k === 4 ? -0.05 : 0);
      pts.push([Math.sin(a) * rr, y, Math.cos(a) * rr]);
    }
    b.tube(pts, tr * (i % 3 === 0 ? 1 : 0.8), T.stem, { tseg: 4, rs: 3 });
  }
  // curled thorns: short cones leaning out of the arcs, pointing outward and up
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.2, y = 0.35 + hash2(i, 5, 71) * 0.55, r = 1.62 + hash2(i, 6, 71) * 0.12;
    b.cone(0.05, 0.16, T.thorn, { x: Math.sin(a) * r, y, z: Math.cos(a) * r, rx: Math.cos(a) * 1.2, rz: -Math.sin(a) * 1.2, seg: 3, outline: false });
  }
  for (let i = 0; i < 5; i++) {   // dusky flowers on the arcs' tops
    const a = (i / 5) * TAU + 0.5, r = 1.58, y = 0.7 + hash2(i, 7, 71) * 0.3;
    b.add(new THREE.OctahedronGeometry(0.08, 0), T.flower, { x: Math.sin(a) * r, y, z: Math.cos(a) * r, sy: 0.6, ry: a, outline: false, glow: 0.15 });
  }
  for (let i = 0; i < 8; i++) {   // leaves
    const a = (i / 8) * TAU + 0.9, r = 1.6 + (i % 2 ? 0.1 : -0.1), y = 0.25 + hash2(i, 8, 71) * 0.5;
    b.add(new THREE.OctahedronGeometry(0.1, 0), T.leaf, { x: Math.sin(a) * r, y, z: Math.cos(a) * r, sx: 0.5, sy: 0.25, sz: 1.2, ry: a + 0.6, outline: false });
  }
  return b.build();
}
export function thornRingModel() { return cache.thornRing || (cache.thornRing = thornRing()); }
/** the cache inside a ring: a small tied cloth gem pouch on a tree stump (the shipped stump at 0.6), one pale-blue gem
 *  peeking out. open: the drawstring loose, the flap folded back and the gem showing. One geometry each (cached); the
 *  pouch's own parts ≤ 300 tris */
function gemPouch(open) {
  const b = new GB(), T = THORN, y = T.pouchY;
  // GB.merge only carries hulls that share the same geometry as the body.
  if (!addPaintedPart(b, 'stump', new THREE.Matrix4().makeScale(T.stumpS, T.stumpS, T.stumpS))) b.merge(stumpGB(), { s: T.stumpS });
  if (addPaintedPart(b, open ? 'gem_pouch_open' : 'gem_pouch')) return b.build();
  b.sphere(0.115, T.cloth, { y: y + 0.075, sy: 0.75, ws: 10, hs: 6 });                           // the pouch body
  if (open) {
    b.cyl(0.07, 0.085, 0.04, T.cloth, { y: y + 0.155, seg: 8 });                                 // the open neck
    b.cone(0.09, 0.09, T.cloth, { x: 0.07, y: y + 0.15, rz: -2.2, seg: 6, sy: 0.4 });            // the flap folded back
    b.torus(0.09, 0.01, T.string, { y: y + 0.14, rx: Math.PI / 2, ts: 10, rs: 3, outline: false });   // the loose drawstring
    for (const [x, z, k] of [[0, 0, 1], [-0.03, 0.02, 0.7], [0.02, -0.03, 0.6]]) b.add(new THREE.OctahedronGeometry(0.04 * k, 0), T.gem, { x, y: y + 0.18, z, sy: 1.4, outline: false, glow: 0.6 });
  } else {
    b.cyl(0.03, 0.05, 0.06, T.cloth, { y: y + 0.16, seg: 8 });                                   // the gathered neck
    b.cone(0.05, 0.05, T.cloth, { y: y + 0.21, seg: 6, rx: Math.PI });                           // the frill above the knot
    b.torus(0.036, 0.01, T.string, { y: y + 0.16, rx: Math.PI / 2, ts: 10, rs: 3, outline: false });   // the drawstring
    b.add(new THREE.OctahedronGeometry(0.03, 0), T.gem, { x: 0.015, y: y + 0.215, sy: 1.4, outline: false, glow: 0.6 });   // the gem tip
  }
  return b.build();
}
export function gemPouchModel(open = false) { const k = 'gemPouch' + (open ? 1 : 0); return cache[k] || (cache[k] = gemPouch(open)); }
function crystal() {
  const b = new GB();
  b.add(new THREE.OctahedronGeometry(0.16, 0), 0xa8e4ff, { y: 0.22, sy: 1.8, glow: 0.35, flat: true, outline: false });
  b.add(new THREE.OctahedronGeometry(0.1, 0), 0xc8f0ff, { x: 0.13, y: 0.12, rz: -0.4, sy: 1.6, glow: 0.35, flat: true, outline: false });
  return b.build();
}
function glowshroom() {
  const b = new GB();
  const caps = [[0, 0, 0.3, 0.16], [0.17, 0.08, 0.22, 0.11], [-0.12, 0.14, 0.18, 0.09]];
  for (const [x, z, h, r] of caps) {
    b.cyl(r * 0.35, r * 0.45, h, 0xfff2dc, { x, z, y: h / 2, seg: 5, outline: false });
    b.sphere(r, 0x45d6c4, { x, z, y: h, t1: Math.PI * 0.55, sy: 0.75, glow: 0.35, ws: 8, hs: 3, outline: false });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + x * 10;
      b.sphere(r * 0.2, 0xf4fffa, { x: x + Math.sin(a) * r * 0.55, z: z + Math.cos(a) * r * 0.55, y: h + r * 0.38, sy: 0.4, glow: 0.4, ws: 4, hs: 2, outline: false });
    }
  }
  return b.build();
}
function fence() {
  const b = new GB();
  const wood = 0xc88a4a, dark = 0xa86a34;
  for (const x of [-0.6, 0.6]) {
    b.cyl(0.07, 0.08, 0.85, dark, { x, y: 0.42, seg: 8 });
    b.sphere(0.085, wood, { x, y: 0.86, ws: 6, hs: 4 });
  }
  b.box(1.25, 0.09, 0.05, wood, { y: 0.32, z: 0.06 });
  b.box(1.25, 0.09, 0.05, wood, { y: 0.6, z: 0.06 });
  for (const x of [-0.3, 0, 0.3]) {
    b.box(0.17, 0.6, 0.04, wood, { x, y: 0.42, z: 0.1 });
    b.cone(0.12, 0.12, wood, { x, y: 0.78, z: 0.1, seg: 4, ry: Math.PI / 4, sz: 0.3 });
  }
  return b.build();
}
function lamp() {
  const b = new GB();
  b.lathe([[0, 0], [0.32, 0], [0.3, 0.15], [0.18, 0.28], [0, 0.3]], 0xb0a498, { seg: 8 });
  b.cyl(0.07, 0.09, 2.3, 0x9a6438, { y: 1.35, seg: 8 });
  b.sphere(0.1, 0x8a5a30, { y: 2.52, ws: 6, hs: 4 });
  b.box(0.6, 0.07, 0.07, 0x8a5a30, { x: 0.27, y: 2.35 });
  b.box(0.05, 0.4, 0.05, 0x8a5a30, { x: 0.12, y: 2.15, rz: 0.75 });
  // lantern
  b.cyl(0.13, 0.1, 0.06, 0x5a3a24, { x: 0.52, y: 2.22, seg: 6 });
  b.cyl(0.11, 0.11, 0.3, 0xffd27a, { x: 0.52, y: 2.04, seg: 6, glow: 0.9 });
  b.cone(0.15, 0.13, 0x5a3a24, { x: 0.52, y: 2.28, seg: 6 });
  b.cyl(0.09, 0.12, 0.06, 0x5a3a24, { x: 0.52, y: 1.87, seg: 6 });
  for (let i = 0; i < 2; i++) b.sphere(0.12, 0x7cbf4a, { x: (i ? -1 : 1) * 0.3, y: 0.1, z: 0.15, sy: 0.6, ws: 6, hs: 4 });
  return b.build();
}
// WP9: the post stands behind the board (it no longer runs up through the text); the board face (z = +0.045) carries
// the painted text quad from world-mod.js
export const SIGN_BOARD = { w: 0.98, h: 0.54, y: 1.08, z: 0.046 };
function sign() {
  const b = new GB();
  b.cyl(0.065, 0.08, 1.42, 0x8a5a30, { y: 0.71, z: -0.1, seg: 7 });
  b.sphere(0.08, 0x9a6438, { y: 1.43, z: -0.1, ws: 6, hs: 4 });
  rbox3(b, 1.06, 0.62, 0.08, 0xb07a48, { y: SIGN_BOARD.y, radius: 0.04 });
  b.box(0.12, 0.08, 0.1, 0x7a4b2a, { y: SIGN_BOARD.y + 0.18, z: -0.06, outline: false });
  b.box(0.12, 0.08, 0.1, 0x7a4b2a, { y: SIGN_BOARD.y - 0.18, z: -0.06, outline: false });
  for (let i = 0; i < 2; i++) b.ico(0.12, 0xa8a096, { x: (i ? 0.15 : -0.15), y: 0.04, z: -0.02, sy: 0.5, detail: 0, outline: false });
  return b.build();
}
// WP9: a 1.25 m waymarker post along the paths: an arrow board pointing down the path (local +Z) and a round plaque
// on top that carries the region icon (world-mod.js quads at WAYMARK_PLAQUE)
export const WAYMARK_PLAQUE = { y: 1.12, r: 0.15, x: 0.03 };
function waymarker() {
  const b = new GB();
  b.cyl(0.055, 0.07, 1.1, 0x8a5a30, { y: 0.55, seg: 7 });
  const arrow = new THREE.Shape();
  arrow.moveTo(-0.22, -0.07); arrow.lineTo(0.12, -0.07); arrow.lineTo(0.12, -0.13); arrow.lineTo(0.3, 0); arrow.lineTo(0.12, 0.13); arrow.lineTo(0.12, 0.07); arrow.lineTo(-0.22, 0.07); arrow.closePath();
  b.shape(arrow, 0.035, 0xe8c99a, { y: 0.82, ry: -Math.PI / 2, bevel: 0.008 });
  b.cyl(WAYMARK_PLAQUE.r + 0.025, WAYMARK_PLAQUE.r + 0.025, 0.045, 0xb07a48, { y: WAYMARK_PLAQUE.y, rz: Math.PI / 2, seg: 14 });
  b.ico(0.1, 0xa8a096, { y: 0.03, sy: 0.5, detail: 0, outline: false });
  return b.build();
}
// WP9: tall sunflowers for the meadow heart-chest ring (1.35 m × s, taller than the eye), head facing local +Z
function sunflower() {
  const b = new GB();
  b.cyl(0.025, 0.035, 1.3, 0x5a9a3a, { y: 0.65, seg: 6 });
  for (const [y, s2] of [[0.45, 1], [0.8, -1]]) b.sphere(0.09, 0x6aac3a, { x: s2 * 0.1, y, sx: 1.8, sy: 0.25, sz: 0.8, rz: s2 * 0.4, ws: 8, hs: 4, outline: false });
  const hy = 1.32;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    b.sphere(0.07, i % 2 ? 0xffd23a : 0xffc020, { x: Math.sin(a) * 0.15, y: hy + Math.cos(a) * 0.15, z: 0.02, sx: 0.6, sy: 1.25, sz: 0.25, rz: -a, ws: 4, hs: 4, outline: false, glow: 0.08 });
  }
  b.cyl(0.1, 0.1, 0.06, 0x7a4b2a, { y: hy, z: 0.04, rx: Math.PI / 2, seg: 12 });
  return b.build();
}
function pot() {
  const b = new GB();
  const band = (x, y) => (y > 0.2 && y < 0.34 ? 0xe8a878 : y > 0.5 ? 0xb06a3a : 0xc87848);
  b.lathe([[0, 0], [0.16, 0], [0.26, 0.1], [0.3, 0.26], [0.24, 0.42], [0.15, 0.48], [0.17, 0.54], [0.2, 0.56], [0.15, 0.57], [0.12, 0.5], [0, 0.48]], 0, { seg: 10, colorFn: band });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    b.sphere(0.04, 0xa85a30, { x: Math.sin(a) * 0.29, y: 0.27, z: Math.cos(a) * 0.29, sz: 0.4, ry: a, ws: 4, hs: 2, outline: false });
  }
  return b.build();
}
// WP9: rim lowered to 0.62 m so Pip can look in (water at 0.3 m, a frog on a lily pad: world-mod.js), bucket on a rope
export const WELL = { rim: 0.62, water: 0.42, inner: 0.82 };   // rim = top of the rim torus
function well() {
  const b = new GB();
  const brick = (x, y, z) => ((Math.floor(y * 6) + Math.floor(Math.atan2(x, z) * 4 + (Math.floor(y * 6) % 2) * 0.5)) % 2 ? 0xb8aca0 : 0xa49888);
  b.cyl(1.0, 1.08, WELL.rim - 0.07, 0, { y: (WELL.rim - 0.07) / 2, seg: 16, colorFn: brick, open: true });
  // the inner wall faces inward (lathe points top → bottom), so looking in you see stone, not the outline hull
  b.lathe([[WELL.inner, WELL.rim - 0.06], [WELL.inner, WELL.water - 0.05]], 0x7a7064, { seg: 16, outline: false });
  b.lathe([[0.97, WELL.rim - 0.08], [WELL.inner - 0.01, WELL.rim - 0.08]], 0xb4a89a, { seg: 16, outline: false });
  b.torus(0.93, 0.08, 0xc0b4a8, { y: WELL.rim - 0.08, rx: Math.PI / 2, ts: 18, rs: 6 });
  b.cyl(WELL.inner, WELL.inner, 0.02, 0x3a6a8c, { y: WELL.water, seg: 16, outline: false, glow: 0.12 });
  // r3: the posts stand on the rim (they used to run down through the wall and poke out of it as two stakes) and carry
  // a pitched roof up to the ridge beam (the panels were tilted the other way: a V under the ridge, with a second,
  // narrower panel in the same plane flickering through each)
  for (const x of [-0.95, 0.95]) b.cyl(0.08, 0.09, 2.17, 0x8a5a30, { x, y: 1.635, seg: 7 });
  b.cyl(0.06, 0.06, 2.0, 0x8a5a30, { y: 1.95, rz: Math.PI / 2, seg: 7 });
  b.box(2.5, 0.08, 1.0, 0xc8743f, { y: 2.48, z: 0.4, rx: 0.6 });
  b.box(2.5, 0.08, 1.0, 0xc8743f, { y: 2.48, z: -0.4, rx: -0.6 });
  b.cyl(0.05, 0.05, 2.55, 0x8a5030, { y: 2.78, rz: Math.PI / 2, seg: 6 });
  // crank, rope and a bucket resting on the rim
  b.box(0.05, 0.3, 0.05, 0x7a4b2a, { x: 1.05, y: 1.85 });
  b.cyl(0.012, 0.012, 0.55, 0xd8c49a, { y: 1.65, seg: 3, outline: false });
  b.cyl(0.16, 0.13, 0.25, 0x9a6438, { y: 1.27, seg: 10 });
  b.torus(0.15, 0.015, 0x5a3a24, { y: 1.36, rx: Math.PI / 2, ts: 12, rs: 4, outline: false });
  for (let i = 0; i < 3; i++) b.sphere(0.2, 0x7cbf4a, { x: Math.sin(i * 2) * 1.08, y: 0.1, z: Math.cos(i * 2) * 1.08, sy: 0.6, ws: 6, hs: 4 });
  return b.build();
}
/** S-077: what lets Pip down into the well: a thick rope from its beam into the water, knots to hold on to, and a bucket half under. The well's own frame */
export function wellRopeModel() {
  const b = new GB(), x = -0.5, z = 0.16, y0 = WELL.water - 0.02;
  b.cyl(0.032, 0.032, 1.95 - y0, 0xc9a96c, { x, y: (1.95 + y0) / 2, z, seg: 6 });
  b.torus(0.075, 0.03, 0xb08f58, { x, y: 1.95, z: 0, ry: Math.PI / 2, ts: 10, rs: 5 });
  b.tube([[x, 1.93, 0.07], [x, 1.9, 0.12], [x, 1.8, z]], 0.032, 0xc9a96c, { tseg: 5, rs: 5 });
  for (const y of [0.98, 1.34, 1.68]) b.sphere(0.056, 0xb08f58, { x, y, z, sy: 0.8, ws: 7, hs: 5 });
  b.cyl(0.15, 0.13, 0.12, 0x9a6438, { x, y: y0 + 0.05, z, seg: 10, open: true });
  b.torus(0.15, 0.016, 0x5a3a24, { x, y: y0 + 0.11, z, rx: Math.PI / 2, ts: 12, rs: 4, outline: false });
  return b.build();
}
// WP9: the altar (art §4.4): a 1.05 m stone lectern on a brick ring, its socket slab tilted 0.5 rad back toward the
// south approach so the three star sockets read from 5 m at eye level. Socket i sits at x = (i − 1)·0.58, z = 0.05 on
// the slab top (y = 1.05); world-mod.js lays the pulsing empty-socket glows on them. W.pedestal.sockets holds them
export const ALTAR = { top: TW.pedestalTop, tilt: TW.pedestalTilt, dx: TW.socketDX, z: 0.05, slab: [1.84, 0.14, 0.95] };
function pedestal() {
  const b = new GB();
  const { top, tilt, dx, z: sz, slab } = ALTAR;
  const brick = (x, y, z) => ((Math.floor(y * 7) + Math.floor(Math.atan2(x, z) * 5 + (Math.floor(y * 7) % 2) * 0.5)) % 2 ? 0xb8aca0 : 0xa49888);
  b.cyl(1.0, 1.06, 0.22, 0, { y: 0.11, seg: 20, colorFn: brick });
  b.lathe([[0, 0.2], [0.8, 0.2], [0.72, 0.3], [0.56, 0.42], [0.5, 0.6], [0.56, 0.72], [0.7, 0.8], [0, 0.82]], 0xcfc4ae, { seg: 12 });
  b.torus(0.53, 0.035, 0xb0a48e, { y: 0.6, rx: Math.PI / 2, ts: 12, rs: 3, outline: false });
  // the slab: its top surface centre at (0, top, sz), normal (0, cos t, sin t); a darker recessed panel holds the sockets
  const ny = Math.cos(tilt), nz = Math.sin(tilt), half = slab[1] / 2, ux = 0, uy = -nz, uz = ny;   // u = slab "down-slope"
  rbox3(b, slab[0], slab[1], slab[2], 0xc2b9a4, { y: top - half * ny, z: sz - half * nz, rx: tilt, radius: 0.045 });
  rbox3(b, slab[0] - 0.16, 0.02, slab[2] - 0.2, 0x8f8676, { y: top + 0.004 * ny, z: sz + 0.004 * nz, rx: tilt, radius: 0.01, outline: false });
  b.box(1.0, 0.3, 0.5, 0xc8b8a0, { y: 0.84, z: -0.22, rx: tilt });
  // carved lip along the low (south) edge and a leaf crest along the high edge
  const lo = slab[2] / 2 - 0.02;
  rbox3(b, slab[0] - 0.06, 0.08, 0.08, 0xb0a48e, { y: top + uy * lo + 0.03 * ny, z: sz + uz * lo + 0.03 * nz, rx: tilt, radius: 0.03 });
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.26;
    b.sphere(0.1, i % 2 ? 0x8ab048 : 0x9ac858, { x, y: top - uy * lo + 0.06, z: sz - uz * lo, sx: 1.5, sy: 0.45, sz: 0.9, rz: (i - 3) * 0.15, ws: 6, hs: 4 });
  }
  // three star sockets: gold rim, dark recess (world-mod.js lays the pulsing glow star in each)
  const srx = -(Math.PI / 2 - tilt);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * dx;
    shape1(b, star(0.27, 0.13), 0.02, 0xe8b84a, { x, y: top + 0.012 * ny, z: sz + 0.012 * nz, rx: srx, outline: false, bevel: 0.006 });
    shape1(b, star(0.215, 0.1), 0.02, 0x4e4238, { x, y: top + 0.02 * ny, z: sz + 0.02 * nz, rx: srx, outline: false, bevel: 0.004 });
  }
  void ux;
  // leaf trim around the base and moss on the ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.3;
    b.sphere(0.13, 0x8ab048, { x: Math.sin(a) * 1.04, y: 0.08, z: Math.cos(a) * 1.04, sx: 1.6, sy: 0.4, ry: a, ws: 6, hs: 4 });
    if (i % 2) b.sphere(0.08, 0x9ac858, { x: Math.sin(a) * 0.7, y: 0.8, z: Math.cos(a) * 0.7, sx: 1.6, sy: 0.35, ry: a, ws: 6, hs: 4, outline: false });
  }
  // a little sprout emblem on the column front
  b.sphere(0.07, 0x8fd14f, { x: 0.06, y: 0.52, z: 0.52, sx: 1.4, sy: 0.4, sz: 0.5, rz: 0.5, ws: 6, hs: 4, outline: false });
  b.sphere(0.07, 0x8fd14f, { x: -0.06, y: 0.52, z: 0.52, sx: 1.4, sy: 0.4, sz: 0.5, rz: -0.5, ws: 6, hs: 4, outline: false });
  return b.build();
}

// S-048: the leaf-flag that marks a `gap` gate's far side (debug realm sandbox_gates): a 1 m post with a green cloth
function leafFlag() {
  const b = new GB();
  b.cyl(0.04, 0.05, 1.0, 0x8a5a30, { y: 0.5, seg: 6 });
  b.box(0.04, 0.26, 0.42, 0x6cc04a, { y: 0.84, z: 0.23, outline: false });
  return b.build();
}

// S-054: the sandbox's house front (debug realm sandbox): a 4 × 3 m wall box, 1.6 m deep, with a door in its +z face, a
// window each side and a tiled eave
function houseFront() {
  const b = new GB(), z = 0.74;
  b.box(4, 0.24, 1.6, 0, { y: 0.12, colorFn: (x, y, q) => ((Math.floor(x * 1.6) + Math.floor(q * 1.6)) % 2 ? 0xb8aca0 : 0xa89c8e) });
  b.box(3.8, 2.4, 1.46, 0xf6e6c8, { y: 1.42 });
  for (const x of [-1.85, 1.85]) for (const q of [-0.7, 0.7]) b.box(0.17, 2.4, 0.17, WOOD, { x, z: q, y: 1.42 });
  for (const q of [-0.72, 0.72]) b.box(3.86, 0.16, 0.17, WOOD, { y: 2.56, z: q });
  for (const x of [-1.9, 1.9]) b.box(0.15, 0.16, 1.5, WOOD, { x, y: 2.56 });
  // the eave: a ridge board and three courses of tiles down each side
  for (const d of [-1, 1]) for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) {
    b.box(0.46, 0.07, 0.36, [0x3a6ca3, 0x5187ba, 0x4576a6][(i * 2 + j) % 3], { x: (i - 4) * 0.47, y: 2.97 - j * 0.15, z: d * (0.16 + j * 0.29), rx: d * 0.48, outline: j === 2 });
  }
  b.cyl(0.11, 0.11, 4.3, 0x337782, { y: 3.03, rz: Math.PI / 2, seg: 8 });
  rbox3(b, 0.95, 1.5, 0.12, 0x9a6038, { y: 0.95, z, radius: 0.05 });
  b.cyl(0.475, 0.475, 0.12, 0x9a6038, { y: 1.7, z, rx: Math.PI / 2, seg: 12 });
  b.sphere(0.06, 0xf5c040, { x: 0.3, y: 1.0, z: z + 0.1, glow: 0.2, ws: 6, hs: 4, outline: false });
  doorTrim(b, z + 0.08, 1.7);
  for (const x of [-1.2, 1.2]) {
    const w = { x, y: 1.4, z, ry: 0, w: 0.6, h: 0.6 };
    b.box(w.w, w.h, 0.02, 0xffdc8a, { x, y: w.y, z, glow: 0.35, outline: false });
    squareWindow(b, w);
    flowerBox(b, x, w.y - 0.47, z + 0.13, 0, 0.8);
  }
  for (const s of [-1, 1]) b.box(0.2, 0.3, 0.2, STONE, { x: s * 0.508, y: 0.27, z: z + 0.08, outline: false });
  rbox3(b, 1.3, 0.18, 0.42, STONE, { y: 0.09, z: 1.0, radius: 0.04 });
  return b.build();
}

const PROP_BUILDERS = {
  tree_round: () => treeRound(), tree_pine: () => treePine(false), tree_snow: () => treePine(true), tree_palm: () => treePalm(),
  bush: () => bush(), bush_b: () => bushCrown(true), rock: () => rock(false), boulder: () => rock(true), stump: () => stump(),
  flowers: () => flowers(), grass: () => grassTuft(false), tallgrass: () => grassTuft(true), fern: () => fern(),
  pebble: () => pebble(), shell: () => shell(), crystal: () => crystal(), glowshroom: () => glowshroom(),
  fence: () => fence(), lamp: () => lamp(), sign: () => sign(), pot: () => pot(), well: () => well(), pedestal: () => pedestal(),
  sunflower: () => sunflower(), leaf_flag: () => leafFlag(), house_front: () => houseFront(),
  kit_bench: () => kitBench(), kit_beacon: () => kitBeacon(), kit_jetty_lamp: () => kitJettyLamp(),   // S-082a (js/props-kit.js)
  // S-082b: the ruins, the log niche and its page, the doors (a root-gate's plug of earth is a type of its own: it goes when it opens)
  kit_ruin_pillar: () => kitRuinPillar(), kit_ruin_arch: () => kitRuinArch(), kit_ruin_lampstump: () => kitRuinLampstump(), kit_ruin_ring: () => kitRuinRing(),
  kit_log_niche: () => kitLogNiche().niche, kit_log_page: () => kitLogNiche().page, kit_hollow_door: () => kitHollowDoor(),
  kit_rootgate: () => kitRootgate(), kit_rootgate_plug: () => kitRootgatePlug(), gate_star_door: () => gateStarDoor(),
  kit_jetty_post: () => kitJettyPost().build(),
};
export function waymarkerModel() { return cache.waymarker || (cache.waymarker = waymarker()); }
// material kind per type
export const PROP_KIND = {
  tree_round: 'tree', tree_pine: 'tree', tree_snow: 'tree', tree_palm: 'palm', bush: 'bush', rock: 'solid', boulder: 'big', stump: 'solid',
  flowers: 'grass', grass: 'grass', tallgrass: 'grass', fern: 'grass', pebble: 'deco', shell: 'deco', crystal: 'decoGlow', glowshroom: 'decoGlow',
  // WP9: no `lamp` here: world-mod.js draws every lamp as one island-wide instanced mesh (2 draw calls, not 2 per chunk)
  fence: 'solid', sign: 'solid', pot: 'solid', well: 'big', pedestal: 'solid',
  sunflower: 'bush', house_front: 'big',
  kit_bench: 'solid', kit_beacon: 'big', kit_jetty_lamp: 'solid',
  kit_ruin_pillar: 'solid', kit_ruin_arch: 'solid', kit_ruin_lampstump: 'solid', kit_ruin_ring: 'solid', kit_log_niche: 'solid', kit_log_page: 'solid',
  kit_hollow_door: 'big', kit_rootgate: 'big', kit_rootgate_plug: 'solid', gate_star_door: 'big', kit_jetty_post: 'solid',
};
// S-084a: a land's own props (js/realms/props/<land>.js: MODELS), and the shipped shapes in its colours (SKINS; its palette's `props` names the set)
const LANDS = { duskwick: { ...DUSKWICK, MODELS: { ...DUSKWICK.MODELS, ...DUSKWICK_LANDMARKS } } };   // (S-084b: its landmarks and houses)
for (const land of Object.values(LANDS)) for (const [type, [make, kind]] of Object.entries(land.MODELS)) { PROP_BUILDERS[type] = make; PROP_KIND[type] = kind; }
const cache = {};

// The painted meshes are already in local metres. Each object's scene
// transform only lays out the studio shot. Keep the worker's world generation
// independent of asset loading by installing the kit just before scene assembly.
const kit = new Map();
const LAMPLIGHTER = ['kit_bench', 'kit_beacon', 'kit_jetty_lamp',   // S-082a: each a GLB slot whose mesh carries the slot's name
  'kit_ruin_pillar', 'kit_ruin_arch', 'kit_ruin_lampstump', 'kit_ruin_ring', 'kit_log_niche', 'kit_log_page', 'kit_hollow_door', 'kit_rootgate', 'kit_rootgate_plug', 'gate_star_door'];   // S-082b
export function installPropModels(models) {
  for (const name of Object.keys(cache)) if (/^(rock|boulder|pebble)($|_|@)/.test(name)) delete cache[name];
  kit.clear();
  for (const key of ['kit_village', 'kit_chests', 'prop_home_well', 'kit_pip', 'kit_npc_puddle', 'kit_starters_meadow', 'kit_starters_wild', 'kit_stones', 'kit_chests_doors', 'kit_glowbud', 'kit_plaza', 'kit_village_planting', 'kit_cottages', 'kit_rollo', 'kit_puzzle_pieces', 'kit_treasures', 'kit_root_rooms', 'kit_dungeon_shell', 'kit_cloudbell_play', 'kit_lighthouse_room', 'kit_lighthouse', 'kit_lamplighter', ...LAMPLIGHTER]) {
    models[key]?.scene?.traverse(o => { if (o.isMesh) kit.set(o.name, o.geometry); });
    // Save the chest body under its own key before the pickup named 'heart' loads.
    if (key === 'kit_chests' && kit.has('heart')) {
      kit.set('chest_heart', kit.get('heart'));
      kit.delete('heart');
    }
  }
  models.kit_projectiles?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });
  models.kit_nook?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });
  models.kit_peaks?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });
  for (const name of ['crystal', 'scarfRock', 'snowCradle', 'healSpring']) delete cache[name];
  models.kit_hollow_prizes?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });   // the reliquary and its stump, the grown bridge, the Reading Nook's stones, rubble
  models.kit_shells?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });
  for (const name of ['shell', 'shell_b', 'shell_c', 'rainbowShell']) delete cache[name];
  models.kit_woods?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });
  models.kit_gates?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });   // the root-gate and its earth, the gates of tools to come, a Lamp Log's wall
  models.kit_boat?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); }); delete cache.leaf_flag;   // the Dandelion and her rudder, a mooring pole, the leaf flag
  models.kit_sky_riders?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });   // Nori's tack and crown, the koi airship
  models.kit_hidden?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });
  models.kit_dusk_keepsakes?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });   // Duskwick's four, on the shelf at home too
  for (const id of Object.keys(KEEP_PARTS)) delete cache['secret_' + id];
  models.kit_item_gets?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });   // the finds held up, and the small key on its stump
  for (const key of ['thornRing', 'gemBag', 'bottleAfloat', 'secret_bottle', 'secret_acorn', 'secret_pouch', 'secret_stone']) delete cache[key];
  models.kit_sled?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });
  models.kit_cellar?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });
  models.kit_grotto?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });
  models.kit_cloudbell_isles?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });
  models.kit_wardrobe?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });
  models.kit_mote?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); }); delete cache.scrapLamp0; delete cache.scrapLamp1;   // Mote's pieces (js/models.js starkinDef) and his scrap lamp
  for (const name of Object.keys(cache)) if (/^(stump$|glowshroom$|nightLight|gemPouch|healMoss)/.test(name)) delete cache[name];
  installFoliage(models);
  for (const key of ['well', 'pedestal', 'fence', 'pot', 'lamp', 'chestLamplighter', ...LAMPLIGHTER, ...Object.values(LANDS).flatMap((l) => Object.keys(l.MODELS))]) delete cache[key];
  delete cache.rootDoor; delete cache.paradeLantern; delete cache.hollowDoor; delete cache.logNiche;
  delete cache.house_front;
}

const shoreParts = new WeakSet();
/** S-084a: the painted models of a land's own props (its GLB slots, tagged with its realm), once its bundle is loaded and before its scene is built. A slot
 *  stays as first installed for the session; nothing to do while they are empty */
export function installLandModels(models, land) {
  if (land === 'duskwick') models.kit_wickhaven?.scene?.traverse((o) => {
    if (!o.isMesh) return;
    const type = o.name.replace(/^prop_/, '');
    if (!kit.has(type)) { kit.set(type, o.geometry); delete cache[type]; }
  });
  // its landmarks: a door's bank goes by the rock's name (js/scatter.js buildFinds asks for rock_<kind>_<tone>), a slot of its own wins
  if (land === 'duskwick') models.kit_landmarks?.scene?.traverse((o) => {
    const type = o.name.replace(/^prop_/, '').replace(/^bank_/, 'rock_bank_');
    if (o.isMesh && !kit.has(type) && !models[o.name]) { kit.set(type, o.geometry); delete cache[type]; }
  });
  if (land === 'duskwick') models.kit_dusk_creatures?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });
  if (land === 'duskwick' && !kit.has('hibiscus')) installFoliage(models);
  if (land === 'duskwick') models.kit_moths?.scene?.traverse((o) => { if (o.isMesh) kit.set(o.name, o.geometry); });
  if (land === 'duskwick') models.kit_coral_shore?.scene?.traverse((o) => {
    if (!o.isMesh) return;
    // Bundles reload on return. Reuse the first mesh unless a dedicated slot overrides it.
    const slot = models[o.name] || models['prop_' + o.name];
    const part = slot?.scene?.getObjectByName(o.name) || slot?.scene?.getObjectByName('prop_' + o.name);
    if (!part?.isMesh && shoreParts.has(kit.get(o.name))) return;
    shoreParts.add(o.geometry);
    const geo = part?.isMesh ? part.geometry : o.geometry;
    if (kit.get(o.name) === geo) return;
    kit.set(o.name, geo);
    delete cache[o.name];
  });
  for (const key of Object.keys((LANDS[land] || { MODELS: {} }).MODELS)) {
    const slot = models[key] ? key : 'prop_' + key;   // (a landmark's slot is prop_duskwick_tower for the type duskwick_tower: S-084b)
    if (!models[slot] || kit.has(key)) continue;
    models[slot].scene.traverse((o) => { if (o.isMesh && (o.name === key || o.name === slot)) kit.set(key, o.geometry); });
    delete cache[key];
  }
}

export const hasPart = (name) => kit.has(name);

/** the painted piece `name` as { geo, ol }, or null without its kit */
export function paintedPart(name) { const it = paintedSteps(name); for (;;) { const r = it.next(); if (r.done) return r.value; } }
/** S-087b: the same, letting go between the piece and its ink (propSteps) */
export function* paintedSteps(name) {
  const src = kit.get(name);
  if (!src?.index || !src.attributes.color || !src.attributes.normal || !src.attributes._glow || !src.attributes._ink) return null;
  // Match GB's non-indexed layout for LOD and welding. Make a fresh copy since
  // the mimic rig translates its lid into body space. Only silhouette pieces
  // get ink, so the hull never covers the inlaid trim or the well water.
  const geo = src.toNonIndexed();
  const { _glow, _ink, position } = geo.attributes;
  geo.setAttribute('glow', _glow);
  geo.deleteAttribute('_glow');
  geo.deleteAttribute('_ink');
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const idx = [];
  for (let i = 0; i < position.count; i += 3) if (_ink.getX(i)) idx.push(i, i + 1, i + 2);
  if (!idx.length) return { geo, ol: null };
  yield;
  const hull = new THREE.BufferGeometry().setAttribute('position', position).setIndex(idx);
  return { geo, ol: outlineGeometry([hull]) };
}

function installFoliage(models) {
  const flower = models.kit_foliage?.scene?.getObjectByName('hibiscus');
  if (flower?.isMesh) kit.set('hibiscus', flower.geometry);
  delete cache['bush@duskwick'];
  delete cache['bush_b@duskwick'];
}
// Join painted details to an existing procedural mesh without a new draw call.
// GB needs float colours on every part, including the meshopt kit's packed RGB.
export function addPaintedPart(builder, name, transform) {
  const part = paintedPart(name);
  if (!part) return false;
  const { geo, ol } = part;
  const color = geo.attributes.color;
  const rgb = new THREE.BufferAttribute(new Float32Array(color.count * 3), 3);
  for (let i = 0; i < color.count; i++) rgb.setXYZ(i, color.getX(i), color.getY(i), color.getZ(i));
  geo.setAttribute('color', rgb);
  if (transform) {
    geo.applyMatrix4(transform);
    ol?.applyMatrix4(transform);
  }
  builder.parts.push(geo);
  if (ol) builder.ol.push(ol);
  return true;
}

/** `geo` (made of prop type `type`'s shape) in the colours of land set `skin`: a copy that shares everything but its vertex colours; the
 *  same geometry when that land has none of its own for the type */
export function skinGeo(geo, type, skin) {
  const lay = skin && LANDS[skin] && LANDS[skin].SKINS[type];
  if (!lay || !geo) return geo;
  const { position: p, normal: n, color: c } = geo.attributes, out = new Float32Array(p.count * 3), q = new THREE.Color(), g = new THREE.BufferGeometry();
  for (const k in geo.attributes) if (k !== 'color') g.setAttribute(k, geo.attributes[k]);
  if (geo.index) g.setIndex(geo.index);
  for (let i = 0; i < p.count; i++) { q.setRGB(c.getX(i), c.getY(i), c.getZ(i)); q.setHex(lay(q, p.getX(i), p.getY(i), p.getZ(i), n.getY(i))); out[i * 3] = q.r; out[i * 3 + 1] = q.g; out[i * 3 + 2] = q.b; }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  g.boundingSphere = geo.boundingSphere; g.boundingBox = geo.boundingBox;
  g.userData = geo.userData;
  return g;
}
// [cell, height, x, z, yaw, curve?, width scale?, fold?]. Curve samples are [outward reach, rise] in units of height.
// Crop the original sheets to the painted footprints (left, top, width, height within a cell).
const arch = [[0, 0], [0.37, 0.68], [0.99, 0.96], [1.56, 0.69]];
const upright = [[0, 0], [0.24, 0.52], [0.57, 0.91], [1, 0.99]];
const curl = [[0, 0], [0.01, 0.48], [0.07, 0.86], [0.16, 0.98], [0.24, 1], [0.32, 0.97],
  [0.36, 0.9], [0.35, 0.84], [0.3, 0.8], [0.25, 0.82], [0.24, 0.87]];
const bow = [[0, 0], [0.018, 0.36], [0.065, 0.7], [0.17, 1]];
export const HOME_CARDS = {
  grass: { key: 'grass_cards', tint: [0.86, 0.94, 1.09], crop: { short: [5, 329, 203, 178] },
    quads: [['short', 0.41, 0, 0, 0], ['short', 0.37, 0, 0, 1.58]] },
  flowers: { key: 'flower_cards', tint: [0.86, 0.94, 1.09], crop: { daisies: [5, 160, 246, 347], cosmos: [5, 153, 246, 354], buttercups: [5, 147, 246, 360] },
    quads: [['daisies', 0.42, -0.071, 0.02, -0.69], ['cosmos', 0.405, 0.053, -0.066, 0.26], ['buttercups', 0.37, 0.052, 0.075, 1.69]] },
  tallgrass: { key: 'deco_cards', tint: [0.86, 0.94, 1.09],
    quads: [['reed', 0.73, 0, 0, 0.18, bow], ['reed', 0.63, 0.01, 0, 2.3, bow], ['reed', 0.51, 0, -0.01, 4.54, bow]] },
  fern: { key: 'deco_cards', tint: [0.82, 1.05, 1.66],
    quads: [['fern_b', 0.30, 0, 0, -0.1, arch, 1.18], ['fern_a', 0.41, 0, 0, 0.86, upright, 1.08], ['fern_a', 0.32, 0, 0, 2.12, arch, 1.25, 0.14],
      ['fern_b', 0.43, 0, 0, 3.18, upright, 1.08], ['fern_a', 0.345, 0, 0, 4.23, arch, 1.18], ['fern_b', 0.32, 0, 0, 5.16, arch, 1.25, 0.14],
      ['fern_a', 0.48, 0, 0, 1.35, curl, 0.36]] },
};
/** the painted cards a deco type is drawn with in land set `skin` (its CARDS row), or null */
export const landCards = (type, skin) => (skin && LANDS[skin] && LANDS[skin].CARDS[type]) || null;
const PAINTED_HOUSES = ['duskwick_stilt_house', 'duskwick_long_house'];
/** a painted house, with the one its builder makes for far off */
const paintedHouse = (painted, far) => ({ ...painted, lod: { geo: far.geo, hull: far.ol, band: [40, 55], together: true } });
/** a prop type's model ({ geo, ol, lod? }), made once a session; `skin`: in the colours of that land's set (its outline is the shipped one) and with
 *  what it wears there (EXTRAS); `plain`: without that, for a proxy */
export function propModel(type, skin = null) {
  if ((type === 'bush' || type === 'bush_b') && skin === 'duskwick') {
    const key = type + '@duskwick';
    if (cache[key]) return cache[key];
    return (cache[key] = bushCrown(type === 'bush_b', (b, m) => addPaintedPart(b, 'hibiscus', m) || DUSKWICK.bushStar(b, m)));   // (coral stars without the kit)
  }
  if (skin && LANDS[skin] && LANDS[skin].SKINS[type]) {
    const key = type + '@' + skin;
    if (cache[key]) return cache[key];
    if (skin === 'duskwick' && (type === 'rock' || type === 'boulder')) {
      const dusk = paintedPart(type + '_dusk');
      if (dusk) return (cache[key] = dusk);
    }
    const m = propModel(type), plain = skinGeo(m.geo, type, skin), more = LANDS[skin].EXTRAS[type];
    if (!more) return (cache[key] = { ...m, geo: plain });
    const geo = mergeGeometries([plain, more().geo], false);
    geo.computeBoundingSphere();
    return (cache[key] = { ...m, geo, plain });
  }
  if (cache[type]) return cache[type];
  const f = PROP_BUILDERS[type];
  if (!f) return /^(rock|boulder|shell)_/.test(type) ? (cache[type] = paintedPart(type)) : null;
  const painted = paintedPart(type);
  if (painted && PAINTED_HOUSES.includes(type)) return (cache[type] = paintedHouse(painted, f()));
  if (painted && type === 'duskwick_coral_shrub') {
    const far = paintedPart(type + '_far');
    if (far) painted.lod = { geo: far.geo, hull: far.ol, band: [38, 48], ink: [44, 55] };
  }
  // (a painted piece of the Lamplighter kit keeps the proxy its builder made, outline range and all: none is fitted to a few instances)
  return (cache[type] = !painted ? f() : LAMPLIGHTER.includes(type) ? { ...painted, lod: f().lod } : painted);
}

/** S-087b: propModel(type, skin), a generator: a builder that comes in parts (its `steps`) lets go between two of them; the model is in the cache when it is done */
export function* propSteps(type, skin = null) {
  const f = PROP_BUILDERS[type];
  if (!cache[type] && f && f.steps && !kit.has(type)) { const m = yield* f.steps(); if (!cache[type] && !kit.has(type)) cache[type] = m; }
  if (!cache[type] && f && f.steps && kit.has(type) && PAINTED_HOUSES.includes(type)) {   // the far shape, the painted one, its ink, and both welded for drawing: each by itself
    const far = yield* f.steps(); yield;
    const painted = yield* paintedSteps(type);
    if (painted && !cache[type]) { cache[type] = paintedHouse(painted, far); for (const g of [painted.geo, far.geo]) { yield; weldIndexed(g); } }
  }
  if (type === 'bush' && skin === 'duskwick') for (const look of ['bush', 'bush_b']) { weldIndexed(propModel(look, skin).geo); yield; }   // (its two looks: Scenery.buildInstanced)
  propModel(type, skin);
}

// ---------------------------------------------------------------- village buildings
function windowRound(b, x, y, z, r, ry = 0) {
  b.torus(r, r * 0.22, 0x8a5a30, { x, y, z, ry, ts: 12, rs: 4 });
  b.cyl(r, r, 0.04, 0xffca71, { x, y, z, rx: Math.PI / 2, ry, order: 'YXZ', seg: 12, glow: 0.91, outline: false });
  b.box(r * 2, 0.05, 0.05, 0x8a5a30, { x, y, z: z + Math.cos(ry) * 0.03, ry, outline: false });
  b.box(0.05, r * 2, 0.05, 0x8a5a30, { x, y, z: z + Math.cos(ry) * 0.03, ry, outline: false });
}
// WP9 (art §4.4): every building is dressed on all four sides at eye level. Low "peekable" windows (sill ≈ 0.75 m)
// carry an interior card drawn by world-mod.js: HOUSE_WINDOWS lists them in model space { x, y, z, ry (facing),
// r (round) | w, h (square) } on the wall surface. Back dressing (woodpile, barrels, laundry line) stands inside the
// footprint colliders (world.js), so walking around a house you meet a woodpile, not an invisible wall.
const WOOD = 0x8a5a30, STONE = 0xc9bfae, LOG = 0x9a6438;
const wallR = (y) => 2.05 - ((y - 0.35) / 2.3) * 0.1;              // house_a round wall radius at height y
const onWallA = (th, y, r, out = 0.035) => ({ x: Math.sin(th) * (wallR(y) + out), y, z: Math.cos(th) * (wallR(y) + out), ry: th, r });
// back dressing footprints (model space: x, z, r, h) — world.js declares them as colliders so they stay solid when the
// footprint circles become fitted boxes (WP3)
export const HOUSE_DRESSING = {
  house_a: [[-0.45, -2.55, 0.62, 0.7], [1.75, -1.95, 0.3, 0.6], [2.12, -1.4, 0.26, 0.5], [-1.15, -2.75, 0.08, 1.6], [0.95, -2.85, 0.08, 1.6]],
  house_b: [[-0.6, -2.2, 0.62, 0.7], [0.75, -2.1, 0.3, 0.6], [1.2, -2.05, 0.26, 0.5], [-1.1, -2.6, 0.08, 1.65], [1.1, -2.62, 0.08, 1.65]],
  shop: [[1.45, -2.05, 0.6, 1.0], [-1.4, -2.05, 0.3, 0.6], [-0.9, -2.15, 0.26, 0.5]],
};
export const SHOP_COUNTER = { top: 0.57, gap: [0.04, 1.05] };   // counter top (m) and the clear stretch in front of Miso (model x)
// Miso's guardian plushies (data.js PLUSHIES) on the counter's front edge, by guardian id: model x / z, yaw, outside the
// clear stretch (gap) so Miso's face stays in view: two in front of the bread and the honey jar, one in front of the potions
export const PLUSHIE_SPOTS = { woods: [-0.46, 2.72, 0.25], shores: [-0.14, 2.74, -0.15], peaks: [1.28, 2.73, -0.2] };
export const PLUSHIE_SIZE = { h: 0.2, w: 0.22 };   // fits inside h tall and w wide / deep (m)
export const HOUSE_WINDOWS = {
  house_a: [onWallA(0.65, 1.12, 0.34), onWallA(-0.7, 1.12, 0.3), onWallA(Math.PI + 0.45, 1.15, 0.3), onWallA(-1.62, 1.15, 0.28)],
  house_b: [{ x: 1.15, y: 1.12, z: 1.625, ry: 0, w: 0.6, h: 0.6 }, { x: -1.15, y: 1.12, z: 1.625, ry: 0, w: 0.6, h: 0.6 },
    { x: 0.55, y: 1.2, z: -1.625, ry: Math.PI, w: 0.6, h: 0.6 }, { x: 1.925, y: 1.15, z: -0.3, ry: Math.PI / 2, w: 0.55, h: 0.55 }],
  shop: [{ x: 0.5, y: 1.55, z: 1.625, ry: 0, w: 1.6, h: 0.75 }, { x: -0.6, y: 1.25, z: -1.625, ry: Math.PI, w: 0.6, h: 0.6 },
    { x: 2.125, y: 1.2, z: 0.45, ry: Math.PI / 2, w: 0.55, h: 0.55 }, { x: -2.125, y: 1.2, z: 0.4, ry: -Math.PI / 2, w: 0.55, h: 0.55 }],
};
function squareWindow(b, wd) {
  const { x, y, z, ry, w, h } = wd, fx = Math.sin(ry), fz = Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry);
  const P = (a, c, d) => ({ x: x + rx * a + fx * d, y: y + c, z: z + rz * a + fz * d });
  for (const [a, c, sw, sh] of [[0, h / 2 + 0.04, w + 0.18, 0.09], [0, -h / 2 - 0.04, w + 0.24, 0.1], [w / 2 + 0.05, 0, 0.09, h + 0.1], [-w / 2 - 0.05, 0, 0.09, h + 0.1]]) {
    const q = P(a, c, 0.02);
    b.box(sw, sh, 0.12, WOOD, { x: q.x, y: q.y, z: q.z, ry });
  }
  const m = P(0, 0, 0.04);
  b.box(0.04, h, 0.03, WOOD, { x: m.x, y: m.y, z: m.z, ry, outline: false });
  b.box(w, 0.04, 0.03, WOOD, { x: m.x, y: m.y, z: m.z, ry, outline: false });
}
function roundFrame(b, wd, sill = true) {
  const { x, y, z, ry, r } = wd;
  b.torus(r, 0.065, WOOD, { x, y, z, ry, ts: 12, rs: 6 });
  b.box(0.04, r * 2, 0.03, WOOD, { x: x + Math.sin(ry) * 0.012, y, z: z + Math.cos(ry) * 0.012, ry, outline: false });
  b.box(r * 2, 0.04, 0.03, WOOD, { x: x + Math.sin(ry) * 0.012, y, z: z + Math.cos(ry) * 0.012, ry, outline: false });
  if (sill) b.box(r * 1.5, 0.06, 0.16, WOOD, { x: x + Math.sin(ry) * 0.05, y: y - r - 0.05, z: z + Math.cos(ry) * 0.05, ry });
}
function stoneSteps(b, z0, w = 1.0) {
  rbox3(b, w, 0.3, 0.34, STONE, { y: 0.15, z: z0 + 0.17, radius: 0.05 });
  rbox3(b, w + 0.1, 0.15, 0.34, 0xbdb2a0, { y: 0.075, z: z0 + 0.5, radius: 0.04 });
}
function woodpile(b, x, z) {
  b.box(1.1, 0.06, 0.66, WOOD, { x, y: 0.03, z });
  [[-0.24, 0.17], [0, 0.17], [0.24, 0.17], [-0.12, 0.38], [0.12, 0.38], [0, 0.59]].forEach(([u, y]) => {
    b.cyl(0.115, 0.115, 1.0, LOG, { x, y, z: z + u, rz: Math.PI / 2, seg: 6 });
    b.cyl(0.08, 0.08, 1.006, 0xe8b878, { x, y, z: z + u, rz: Math.PI / 2, seg: 6, outline: false });
  });
}
function barrel(b, x, z, y0 = 0, s = 1) {
  b.lathe([[0, 0], [0.24 * s, 0], [0.29 * s, 0.3 * s], [0.24 * s, 0.6 * s], [0, 0.6 * s]], 0xa86a34, { x, y: y0, z, seg: 8 });
  for (const yy of [0.12, 0.48]) b.torus(0.272 * s, 0.018, 0x5a3a24, { x, y: y0 + yy * s, z, rx: Math.PI / 2, ts: 8, rs: 3, outline: false });
}
function laundry(b, ax, az, bx, bz, h = 1.5, reverse = false) {
  for (const [x, z] of [[ax, az], [bx, bz]]) b.cyl(0.04, 0.05, h + 0.1, WOOD, { x, y: (h + 0.1) / 2, z, seg: 6 });
  const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az) - Math.PI / 2;
  // Hang the washing at the far post from the back window of each cottage.
  const line = new THREE.Matrix4().makeRotationY(ry + (reverse ? Math.PI : 0))
    .scale(new THREE.Vector3(len, 1, 1)).setPosition((ax + bx) / 2, h, (az + bz) / 2);
  if (addPaintedPart(b, 'laundry', line)) return;
  b.cyl(0.008, 0.008, len, 0xf0e4c8, { x: (ax + bx) / 2, y: h - 0.04, z: (az + bz) / 2, rz: Math.PI / 2, ry, seg: 3, outline: false });
  [0xff9fb6, 0x9fdcff, 0xfff3a0].forEach((c, i) => {
    const t = 0.25 + i * 0.25, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    b.box(0.34, 0.42 - i * 0.05, 0.02, c, { x, y: h - 0.26 + i * 0.025, z, ry: ry, rz: (i - 1) * 0.06 });
  });
}
function ivy(b, pts) {
  for (const [x, y, z, s] of pts) {
    for (let k = 0; k < 3; k++) b.sphere(0.13 * s, k % 2 ? 0x6a9a34 : 0x7aa63a, { x: x + Math.cos(k * 1.7) * 0.12 * s, y: y + Math.sin(k * 2.3) * 0.14 * s, z: z + Math.sin(k * 1.7) * 0.05, sx: 1.3, sy: 0.9, sz: 0.45, ws: 4, hs: 4, outline: false });
  }
}
function flowerBox(b, x, y, z, ry, w = 0.8) {
  // (a little shallower than it is painted, measured from the wall: its front stays within the house's collider, world-collide.js)
  const m = new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(w / 0.8, 1, 0.83)).setPosition(x - 0.02 * Math.sin(ry), y, z - 0.02 * Math.cos(ry));
  if (addPaintedPart(b, 'window_box', m)) return;
  b.box(w, 0.18, 0.22, 0xa86a34, { x, y, z, ry });
  for (let k = 0; k < 4; k++) {
    const u = (k - 1.5) * (w / 4.2);
    b.sphere(0.075, [0xff8fa8, 0xffffff, 0xffd85a, 0xff8fa8][k], { x: x + Math.cos(ry) * u + Math.sin(ry) * 0.03, y: y + 0.14, z: z - Math.sin(ry) * u + Math.cos(ry) * 0.03, ws: 4, hs: 3, outline: false });
  }
}
function plaque(b, x, y, z) {
  b.cyl(0.13, 0.13, 0.04, 0xc88a4a, { x, y, z, rx: Math.PI / 2, seg: 10 });
  b.sphere(0.06, 0x7cc048, { x: x - 0.02, y: y + 0.01, z: z + 0.025, sx: 1.4, sy: 0.6, sz: 0.3, rz: 0.6, ws: 6, hs: 4, outline: false });
}
// A relieved arch, inset diadem, studs and long iron hinges. The gallery
// windows and their parallax cards still sit in their original wall planes.
function doorTrim(b, z, y) {
  const chestnut = 0x6a3632, metal = 0x47334a, brass = 0xf7bd59;
  b.torus(0.505, 0.068, chestnut, { z, y, arc: Math.PI, rs: 5, ts: 13 });
  for (const side of [-1, 1]) {
    b.box(0.135, y - 0.38, 0.135, chestnut, { x: side * 0.508, y: y / 2 + 0.19, z });
    for (const h of [0.49, y - 0.02]) b.box(0.18, 0.09, 0.18, 0xd59751, { x: side * 0.508, y: h, z, outline: false });
  }
  for (const h of [0.65, 1.42]) {
    b.box(0.35, 0.07, 0.04, metal, { x: -0.32, y: h, z: z + 0.043, outline: false });
    for (const x of [-0.42, -0.2]) b.sphere(0.027, brass, { x, y: h, z: z + 0.077, ws: 5, hs: 3, outline: false });
  }
  b.cyl(0.184, 0.184, 0.06, 0x325366, { z: z + 0.012, y, rx: Math.PI / 2, seg: 12 });
  b.torus(0.175, 0.022, brass, { z: z + 0.048, y, ts: 12, rs: 4, outline: false });
  b.shape(star(0.128, 0.063), 0.02, 0xffde85, { y, z: z + 0.052, glow: 0.75, outline: false });
}

function chimney(b, x, z, bottom, top) {
  const step = (top - bottom) / 5;
  for (let i = 0; i < 5; i++) {
    const y = bottom + (i + 0.5) * step;
    b.cyl(0.267, 0.287, step, i % 2 ? 0xb96b54 : 0xcf8864, { x, z, y, seg: 8, ry: i % 2 ? 0.21 : 0, outline: false });
  }
  b.cyl(0.33, 0.34, 0.14, 0x88534a, { x, z, y: top, seg: 8 });
  b.cyl(0.238, 0.238, 0.03, 0x543345, { x, z, y: top + 0.066, seg: 8, outline: false });
  for (const d of [-1, 1]) b.cyl(0.032, 0.032, 0.34, 0x4c5469, { x: x + d * 0.217, z, y: top + 0.21, seg: 5, outline: false });
  b.cone(0.41, 0.23, 0x38878a, { x, z, y: top + 0.42, seg: 8 });
  b.sphere(0.081, 0xffbc42, { x, z, y: top + 0.57, ws: 7, hs: 4 });
}

// A shingle has a raised lip and a chamfered toe. The seams of each course
// line up with the centres below it. Only the timber beneath needs an ink hull.
function slateRoof(b) {
  const cols = [0x3a6ca3, 0x5187ba, 0x5586af, 0x376297, 0x659bc2, 0x4576a6];
  const pitch = 0.66, cs = Math.cos(pitch), sn = Math.sin(pitch);
  for (const d of [-1, 1]) {
    b.rbox(2.66, 0.22, 3.97, 0x344971, { x: d * 1.05, y: 3.38, rz: -d * pitch, radius: 0.08 });
    for (const e of [-1, 1]) {
      b.box(2.93, 0.22, 0.18, 0x9f5a39, { x: d * 1.058, y: 3.42, z: 1.973 * e, rz: -d * pitch });
      b.box(2.79, 0.043, 0.05, 0xffc572, { x: d * 1.08, y: 3.44, z: 2.066 * e, rz: -d * pitch, outline: false });
    }
    b.box(0.15, 0.16, 4.02, 0x7b4544, { x: d * 2.12, y: 2.57, z: 0 });
    for (let j = 0; j < 6; j++) {
      const n = 8 + j % 2, step = 3.9 / 8;
      for (let i = 0; i < n; i++) {
        const off = (j % 2) * 0.5;
        const l = Math.max(0, i - off) * step - 1.95, u = Math.min(8, i + 1 - off) * step - 1.95;
        const g = new THREE.BufferGeometry(), verts = [], ix = [];
        for (const [a, w, k] of [[-0.11, 0.015, 0.105], [-0.11, 0.985, 0.105], [0.385, 0.985, 0.173], [0.475, 0.76, 0.195], [0.49, 0.34, 0.195], [0.41, 0.015, 0.173]]) {
          const along = a + 0.443 * j;
          for (const h of [k, k - 0.067]) verts.push((along * cs + h * sn) * d, 4.18 - along * sn + h * cs, l + w * (u - l));
        }
        for (let k = 0; k < 6; k++) {
          const a = k * 2, next = (a + 2) % 12;
          if (k > 0 && k < 5) ix.push(0, a, next);
          ix.push(a, a + 1, next, next, a + 1, next + 1);
        }
        if (d < 0) ix.reverse();
        g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        g.setIndex(ix);
        b.add(g, cols[(i * 13 + j * 17 + (i * j) % 7) % cols.length], { flat: true, outline: false });
      }
    }
  }
  for (let i = 0; i < 9; i++) b.cyl(0.21, 0.235, 0.485, 0x337782, { rx: Math.PI / 2, y: 4.218, z: (i - 4) * 0.46, seg: 10, outline: false });
  for (const z of [-2.035, 2.035]) {
    b.cyl(0.07, 0.12, 0.47, WOOD, { z, y: 4.4, seg: 7 });
    b.sphere(0.15, 0xffc459, { z, y: 4.68, ws: 8, hs: 5 });
  }
  chimney(b, -1.02, -0.98, 3.1, 4.57);
}

export function houseA() {
  const b = new GB();
  const body = addPaintedPart(b, 'house_a_body');
  if (!body) {
    b.cyl(2.35, 2.45, 0.45, 0, { y: 0.22, seg: 11, colorFn: (x, y, z) => (Math.floor(Math.atan2(x, z) * 3) % 2 ? 0xb8aca0 : 0xa89c8e) });
    b.cyl(1.95, 2.05, 2.3, 0xf6e6c8, { y: 1.5, seg: 18 });
  }
  // A warm upturned lip with a band of pleated cream gills.
  b.sphere(2.95, 0, { y: 2.45, sy: 0.72, t1: Math.PI * 0.505, ws: 28, hs: 11,
    colorFn: shade(0xab3541, 0xf56246) });
  b.lathe([[1.94, 2.51], [2.61, 2.29], [2.88, 2.207], [3.007, 2.232], [3.027, 2.36], [2.93, 2.58]], 0,
    { seg: 32, colorFn: (x, y, z, nx, ny) => ny < -0.55 ? 0xffcc89 : y < 2.3 ? 0xff9959 : 0xd84446 });
  for (let i = 0; i < 32; i++) {
    const a = i / 32 * TAU;
    b.sphere(1, i % 2 ? 0xffdda2 : 0xf2b976, { x: 2.43 * Math.sin(a), z: 2.43 * Math.cos(a),
      y: 2.315, sx: 0.121, sy: 0.085, sz: 0.545, ry: a, rx: 0.275, order: 'YXZ', ws: 6, hs: 4, outline: false });
  }
  if (!body) {
    const spots = [[0.62, 1.86, 0.44], [-0.68, 1.75, 0.48], [1.39, 2.23, 0.26], [-1.16, 2.18, 0.2], [0.3, 1.0, 0.45], [1.6, 0.6, 0.38], [-1.5, 0.75, 0.4], [-0.6, 0.35, 0.3], [0.9, 0.25, 0.32], [-0.2, 1.3, 0.28], [2.1, 1.2, 0.3], [-2.0, 1.9, 0.32], [0.4, 2.3, 0.3], [3.4, 0.9, 0.36], [4.4, 0.7, 0.34]];
    for (const [a, p, r] of spots) {
      const th = p * 0.62;
      const x = Math.sin(a) * Math.sin(th) * 2.95, z = Math.cos(a) * Math.sin(th) * 2.95, y = 2.45 + Math.cos(th) * 2.95 * 0.72;
      b.sphere(r, 0xfff4e8, { x, y, z, sy: 0.185, ry: a, rx: Math.atan(Math.tan(th) * 0.72), order: 'YXZ', outline: false, ws: 11, hs: 5 });
    }
  }
  chimney(b, 1.3, -0.9, 3.74, 4.93);
  // The baker's round skylight looks out from under a small copper hood.
  windowRound(b, 0, 3.19, 2.97, 0.35);
  b.cyl(0.407, 0.41, 0.8, 0x8f473b, { y: 3.19, z: 2.53, rx: Math.PI / 2, seg: 16 });
  b.torus(0.441, 0.105, 0x2e777b, { y: 3.19, z: 2.94, arc: Math.PI, ts: 12, rs: 5 });
  b.sphere(0.107, 0xffc35b, { y: 3.72, z: 2.93, ws: 8, hs: 5 });
  // door, plaque and stone steps down to the ground
  rbox3(b, 0.95, 1.5, 0.15, 0x9a6038, { y: 1.05, z: 1.98, radius: 0.06 });
  b.cyl(0.475, 0.475, 0.15, 0x9a6038, { y: 1.8, z: 1.98, rx: Math.PI / 2, seg: 12, t: 0 });
  b.box(0.04, 1.3, 0.02, 0x7a4828, { x: -0.2, y: 1.15, z: 2.07, outline: false });
  b.box(0.04, 1.3, 0.02, 0x7a4828, { x: 0.2, y: 1.15, z: 2.07, outline: false });
  b.sphere(0.06, 0xf5c040, { x: 0.3, y: 1.1, z: 2.1, glow: 0.2, ws: 6, hs: 4, outline: false });
  doorTrim(b, 2.065, 1.8);
  plaque(b, -0.66, 1.62, 2.0);
  stoneSteps(b, 2.44);
  // low peekable windows (cards: world-mod.js) + one high window that just glows
  for (const w of HOUSE_WINDOWS.house_a) roundFrame(b, w, !body);
  windowRound(b, -1.15, 2.05, -1.62, 0.22, Math.PI + 0.62);
  // side: flower box under the side window; ivy on the other side
  { const w = HOUSE_WINDOWS.house_a[3]; flowerBox(b, w.x + Math.sin(w.ry) * 0.12, w.y - w.r - 0.15, w.z + Math.cos(w.ry) * 0.12, w.ry, 0.7); }
  if (!body) ivy(b, [[2.0, 0.9, 0.35, 1], [2.02, 1.35, 0.1, 1.1], [1.95, 1.8, -0.35, 0.9], [1.9, 1.15, -0.6, 1], [1.98, 2.15, 0.2, 0.8]].map(([x, y, z, s2]) => { const th = Math.atan2(x, z); const R = wallR(y) + 0.05; return [Math.sin(th) * R, y, Math.cos(th) * R, s2]; }));
  // back: woodpile, barrels, laundry line
  woodpile(b, -0.45, -2.55);
  barrel(b, 1.75, -1.95); barrel(b, 2.12, -1.4, 0, 0.85);
  laundry(b, -1.15, -2.75, 0.95, -2.85, 1.5);
  if (!body) {
    // little bushes
    for (const s2 of [-1, 1]) {
      b.sphere(0.45, 0x6aae3a, { x: s2 * 1.75, y: 0.5, z: 1.35, ws: 8, hs: 6 });
      b.sphere(0.32, 0x7cc048, { x: s2 * 2.15, y: 0.4, z: 0.85, ws: 8, hs: 6 });
    }
  }
  return b.build();
}
export function houseB() {
  const b = new GB();
  const body = addPaintedPart(b, 'house_b_body');
  if (!body) {
    b.box(4.2, 0.45, 3.6, 0, { y: 0.22, colorFn: (x, y, z) => ((Math.floor(x * 1.6) + Math.floor(z * 1.6)) % 2 ? 0xb8aca0 : 0xa89c8e) });
    b.box(3.7, 2.3, 3.1, 0xf6e6c8, { y: 1.55 });
  }
  // timber frame (all four sides)
  const tim = WOOD;
  for (const x of [-1.85, 1.85]) for (const z of [-1.55, 1.55]) b.box(0.18, 2.35, 0.18, tim, { x, z, y: 1.55 });
  for (const z of body ? [1.56] : [1.56, -1.56]) { b.box(3.8, 0.16, 0.18, tim, { y: 2.66, z }); b.box(3.8, 0.16, 0.18, tim, { y: 0.48, z }); }
  if (!body) {
    b.box(0.16, 0.16, 3.2, tim, { y: 2.66, x: 1.86 });
    b.box(0.16, 0.16, 3.2, tim, { y: 2.66, x: -1.86 });
    // diagonal braces: the east one sits on the window-free half of its wall (the side window is at z −0.3)
    for (const x of [1.86, -1.86]) { b.box(0.16, 0.16, 3.2, tim, { y: 0.48, x }); b.box(0.12, 2.0, 0.12, tim, { x, y: 1.55, z: x > 0 ? 0.8 : 0.45, rx: 0.62 }); }
  }
  // gable fill
  const gable = new THREE.Shape(); gable.moveTo(-1.85, 0); gable.lineTo(1.85, 0); gable.lineTo(0, 1.45); gable.closePath();
  b.shape(gable, 2.9, body ? 0xffdda3 : 0xf6e6c8, { y: 2.66, bevel: 0.02 });
  slateRoof(b);
  // door, plaque, steps
  rbox3(b, 0.95, 1.55, 0.15, 0x9a6038, { y: 1.15, z: 1.58, radius: 0.06 });
  b.cyl(0.475, 0.475, 0.15, 0x9a6038, { y: 1.92, z: 1.58, rx: Math.PI / 2, seg: 12 });
  b.sphere(0.06, 0xf5c040, { x: 0.3, y: 1.15, z: 1.7, glow: 0.2, ws: 6, hs: 4, outline: false });
  doorTrim(b, 1.662, 1.92);
  plaque(b, 0.0, 2.55, 1.66);
  stoneSteps(b, 1.8);
  // low windows with flower boxes; attic windows front and back
  HOUSE_WINDOWS.house_b.forEach((w, i) => { squareWindow(b, w); if (i < 2) flowerBox(b, w.x, w.y - w.h / 2 - 0.17, 1.74, 0, 0.82); });
  { const w = HOUSE_WINDOWS.house_b[3]; flowerBox(b, w.x + 0.13, w.y - w.h / 2 - 0.17, w.z, Math.PI / 2, 0.7); }
  windowRound(b, 0, 3.2, 1.5, 0.28);
  windowRound(b, 0, 3.2, -1.5, 0.24, Math.PI);
  // ivy up the west wall; back: woodpile, barrels, laundry line
  if (!body) ivy(b, [[-1.9, 0.9, 0.8, 1.1], [-1.92, 1.4, 0.35, 1], [-1.9, 1.9, 0.6, 0.9], [-1.9, 1.2, -0.4, 1], [-1.92, 2.2, -0.1, 0.8]]);
  woodpile(b, -0.6, -2.2);
  barrel(b, 0.75, -2.1); barrel(b, 1.2, -2.05, 0, 0.85);
  laundry(b, -1.1, -2.6, 1.1, -2.62, 1.55, true);
  return b.build();
}
export function shopModel() {
  const b = new GB();
  const shell = addPaintedPart(b, 'shop_shell');
  if (!shell) {
    b.box(4.6, 0.45, 3.6, 0, { y: 0.22, colorFn: (x, y, z) => ((Math.floor(x * 1.6) + Math.floor(z * 1.6)) % 2 ? 0xb8aca0 : 0xa89c8e) });
    b.box(4.1, 2.4, 3.1, 0xf8e8cc, { y: 1.6 });
  }
  for (const x of [-2.05, 2.05]) for (const z of [-1.55, 1.55]) b.box(0.18, 2.45, 0.18, WOOD, { x, z, y: 1.6 });
  if (!shell) {
    // roof (rounded orange-brown) with cat ears
    b.rbox(4.7, 0.9, 3.8, 0xd9783a, { y: 3.15, radius: 0.4 });
    b.rbox(4.0, 0.6, 3.2, 0xe08a48, { y: 3.65, radius: 0.28 });
    for (const s2 of [-1, 1]) {
      b.cone(0.75, 1.2, 0xd9783a, { x: s2 * 1.45, y: 4.3, z: 0.6, seg: 4, ry: Math.PI / 4, sz: 0.55, rz: -s2 * 0.15 });
      b.cone(0.45, 0.8, 0xffb8c0, { x: s2 * 1.45, y: 4.18, z: 0.8, seg: 4, ry: Math.PI / 4, sz: 0.3, rz: -s2 * 0.15, outline: false });
    }
  }
  // sprout on top
  b.cyl(0.05, 0.06, 0.45, 0x5a9a3a, { y: 4.15, seg: 6 });
  b.sphere(0.25, 0x8fd14f, { x: 0.22, y: 4.42, sx: 1.3, sy: 0.4, rz: 0.4, ws: 8, hs: 4 });
  b.sphere(0.25, 0x8fd14f, { x: -0.22, y: 4.42, sx: 1.3, sy: 0.4, rz: -0.4, ws: 8, hs: 4 });
  if (!shell) {
    // striped awning (green / cream, art §4.4): 8 stripes of 0.375 m, one box segment each, coloured per face so the edges
    // are hard; each stripe runs on into the valance scallop below it (scallop i sits at stripe i's centre)
    b.add(new THREE.BoxGeometry(3.0, 0.08, 1.2, 8, 1, 1), 0, { x: 0.5, y: 2.55, z: 2.05, rx: 0.35 });
    faceColor(b, (x) => (Math.min(7, Math.max(0, Math.floor((x - 0.5 + 1.5) / 0.375))) % 2 ? 0x7cc35a : 0xfff6e2));
    for (let i = 0; i < 8; i++) b.sphere(0.19, i % 2 ? 0x7cc35a : 0xfff6e2, { x: -0.85 + i * 0.385, y: 2.3, z: 2.62, sz: 0.4, sy: 0.6, ws: 8, hs: 4 });
  }
  for (const x of [-0.95, 1.95]) b.cyl(0.05, 0.05, 2.3, WOOD, { x, y: 1.15, z: 2.6, seg: 6 });
  // the window behind Miso (kitchen card: world-mod.js) and the outdoor counter. Its top is at SHOP_COUNTER.top (0.57 m,
  // below Miso's chin from Pip's 0.88 m eye) and the goods stand at its two ends, so the middle metre in front of Miso
  // (model x 0.04–1.05; she stands at x 0.55) is clear: from the FP eye you see her whole face over the counter
  HOUSE_WINDOWS.shop.forEach((w, i) => { squareWindow(b, w); if (i > 1) flowerBox(b, w.x + Math.sin(w.ry) * 0.13, w.y - w.h / 2 - 0.17, w.z, w.ry, 0.7); });
  const ct = SHOP_COUNTER.top, cy = ct - 0.035;
  const front = addPaintedPart(b, 'shop_front');
  if (!front) {
    b.box(2.2, cy - 0.04, 0.46, 0xa86a34, { x: 0.55, y: (cy - 0.04) / 2, z: 2.55 });
    for (let i = 0; i < 5; i++) b.box(0.03, cy - 0.1, 0.02, 0x8a5428, { x: -0.4 + i * 0.47, y: (cy - 0.04) / 2, z: 2.79, outline: false });
    rbox3(b, 2.36, 0.07, 0.58, 0xc88a4a, { x: 0.55, y: cy, z: 2.55, radius: 0.025 });
    // goods: bread and a honey jar on the left end, a potion row and the shiny sword on a little stand on the right end
    b.sphere(0.17, 0xe0a050, { x: -0.33, y: ct + 0.065, z: 2.5, sx: 1.45, sy: 0.6, ws: 8, hs: 6 });
    for (let k = 0; k < 3; k++) b.box(0.025, 0.02, 0.12, 0xb87830, { x: -0.43 + k * 0.1, y: ct + 0.165, z: 2.5, outline: false });
    b.cyl(0.08, 0.08, 0.16, 0xffc870, { x: -0.05, y: ct + 0.085, z: 2.45, seg: 8, glow: 0.15 });
    b.cyl(0.085, 0.085, 0.03, WOOD, { x: -0.05, y: ct + 0.175, z: 2.45, seg: 8 });
    for (let k = 0; k < 3; k++) {
      const x = 1.12 + k * 0.15;
      b.sphere(0.065, 0xff7ab0, { x, y: ct + 0.065, z: 2.6, ws: 8, hs: 4, glow: 0.3 });
      b.cyl(0.022, 0.025, 0.07, 0xe8f4ff, { x, y: ct + 0.155, z: 2.6, seg: 6, outline: false });
      b.cyl(0.026, 0.026, 0.025, WOOD, { x, y: ct + 0.205, z: 2.6, seg: 6, outline: false });
    }
  }
  // The same sword that Miso hands over, fitted into a brass display socket.
  const stand = new THREE.Matrix4().makeRotationZ(0.21).multiply(new THREE.Matrix4().makeRotationY(-0.31));
  stand.scale(new THREE.Vector3().setScalar(0.86)).setPosition(1.6, ct + 0.086, 2.43);
  if (addPaintedPart(b, 'shinyFP', stand)) {
    b.cyl(0.087, 0.106, 0.05, 0x125659, { x: 1.6, y: ct + 0.025, z: 2.43, seg: 12 });
    b.cyl(0.053, 0.089, 0.024, 0xffba40, { x: 1.6, y: ct + 0.062, z: 2.43, seg: 12, outline: false });
  } else {
    b.box(0.06, 0.14, 0.06, WOOD, { x: 1.6, y: ct + 0.065, z: 2.4 });
    b.box(0.06, 0.03, 0.42, 0xdcecff, { x: 1.6, y: ct + 0.165, z: 2.48, rx: -0.25, glow: 0.25 });
    b.box(0.16, 0.03, 0.05, 0xf5c040, { x: 1.6, y: ct + 0.185, z: 2.3, rx: -0.25 });
  }
  // crates at the counter's ends (world.js colliders): a basket of apples on the left one, flowers on the right one
  for (const [x, z, c] of [[-0.62, 2.0, 0], [1.95, 2.0, 0xffb0c8]]) {
    b.box(0.52, 0.5, 0.52, 0xb07a48, { x, y: 0.25, z });
    b.box(0.54, 0.05, 0.54, 0x8a5428, { x, y: 0.12, z, outline: false });
    if (c) { for (let k = 0; k < 3; k++) b.sphere(0.08, c, { x: x - 0.12 + k * 0.12, y: 0.55, z, ws: 6, hs: 4, outline: false }); continue; }
    b.cyl(0.16, 0.12, 0.1, 0x9a6438, { x, y: 0.55, z, seg: 8 });
    for (const [ax, az, ac] of [[-0.04, -0.02, 0xff6a5a], [0.06, 0.06, 0x9ad04e], [0.02, -0.06, 0xff6a5a], [-0.06, 0.08, 0xff6a5a]]) b.sphere(0.06, ac, { x: x + ax, y: 0.64, z: z + az, ws: 6, hs: 4 });
  }
  if (!front) {
    // door
    rbox3(b, 0.85, 1.5, 0.15, 0x9a6038, { x: -1.4, y: 1.1, z: 1.58, radius: 0.06 });
    b.cyl(0.425, 0.425, 0.15, 0x9a6038, { x: -1.4, y: 1.85, z: 1.58, rx: Math.PI / 2, seg: 12 });
    b.sphere(0.06, 0xf5c040, { x: -1.15, y: 1.1, z: 1.7, ws: 6, hs: 4, outline: false });
  }
  // paw sign on a bracket
  b.box(0.9, 0.08, 0.08, WOOD, { x: 2.45, y: 2.75, z: 1.4 });
  b.cyl(0.36, 0.36, 0.08, 0xf5c040, { x: 2.75, y: 2.3, z: 1.4, rx: Math.PI / 2, seg: 12 });
  b.cyl(0.29, 0.29, 0.02, 0xffe080, { x: 2.75, y: 2.3, z: 1.45, rx: Math.PI / 2, seg: 12, outline: false });
  b.sphere(0.11, WOOD, { x: 2.75, y: 2.22, z: 1.47, sz: 0.3, ws: 8, hs: 4, outline: false });
  for (let i = 0; i < 4; i++) b.sphere(0.05, WOOD, { x: 2.75 + (i - 1.5) * 0.09, y: 2.36 + (i === 0 || i === 3 ? 0 : 0.04), z: 1.47, sz: 0.3, ws: 6, hs: 4, outline: false });
  if (!front) {
    // flower pot by the door
    b.cyl(0.25, 0.2, 0.35, 0xc87848, { x: -2.0, y: 0.62, z: 1.55, seg: 8 });
    b.sphere(0.28, 0x6aae3a, { x: -2.0, y: 0.9, z: 1.55, ws: 8, hs: 6 });
    for (let k = 0; k < 3; k++) b.sphere(0.08, 0xff8fa8, { x: -2.0 + (k - 1) * 0.15, y: 1.1, z: 1.65, ws: 6, hs: 4, outline: false });
  }
  // back and sides: stacked crates, barrels, ivy
  for (const [x, y, z] of [[1.2, 0.25, -2.05], [1.75, 0.25, -2.0], [1.45, 0.74, -2.05]]) b.box(0.5, 0.48, 0.5, 0xb07a48, { x, y, z, ry: x * 0.3 });
  barrel(b, -1.4, -2.05); barrel(b, -0.9, -2.15, 0, 0.85);
  ivy(b, [[2.1, 0.9, -0.5, 1.1], [2.12, 1.45, -0.9, 1], [2.1, 1.95, -0.3, 0.9], [-2.1, 1.0, -0.8, 1], [-2.12, 1.6, -0.3, 0.9]]);
  return b.build();
}

// ---------------------------------------------------------------- Great Tree
export function greatTreeParts() {
  const trunk = new GB();
  const bark = shade(0x6e4526, 0xa8723e);
  trunk.lathe([[0, 0], [2.7, 0], [2.3, 0.6], [1.85, 1.8], [1.6, 4], [1.55, 6], [1.8, 7.4], [2.1, 8.2], [0, 8.4]], 0, { seg: 16, colorFn: bark });
  // twisted strands
  for (let s = 0; s < 6; s++) {
    const a0 = (s / 6) * TAU;
    const pts = [];
    for (let k = 0; k <= 6; k++) {
      const y = k * 1.35, a = a0 + k * 0.45;
      const r = 1.65 - Math.sin((k / 6) * Math.PI) * 0.15;
      pts.push([Math.sin(a) * r, y + 0.2, Math.cos(a) * r]);
    }
    trunk.tube(pts, 0.42, 0x8a5a32, { tseg: 14, rs: 5 });
  }
  // roots
  for (let s = 0; s < 7; s++) {
    const a = (s / 7) * TAU + 0.2;
    trunk.tube([[Math.sin(a) * 1.6, 1.4, Math.cos(a) * 1.6], [Math.sin(a) * 2.8, 0.5, Math.cos(a) * 2.8], [Math.sin(a + 0.2) * 3.9, 0.05, Math.cos(a + 0.2) * 3.9]], 0.38, 0x7e5030, { tseg: 8, rs: 5 });
    trunk.sphere(0.3, 0x8a9a3a, { x: Math.sin(a) * 2.7, y: 0.75, z: Math.cos(a) * 2.7, sy: 0.4, ws: 6, hs: 4, outline: false });
  }
  // branches
  const branchEnds = [];
  for (let s = 0; s < 6; s++) {
    const a = (s / 6) * TAU + 0.5;
    const len = 4.2 + (s % 2) * 1.2;
    const end = [Math.sin(a) * len, 10.5 + (s % 3) * 0.6, Math.cos(a) * len];
    trunk.tube([[Math.sin(a) * 1.0, 7.6, Math.cos(a) * 1.0], [Math.sin(a) * len * 0.5, 9.3, Math.cos(a) * len * 0.5], end], 0.42 - (s % 2) * 0.06, 0x8a5a32, { tseg: 8, rs: 5 });
    branchEnds.push(end);
  }
  // shelf fungi on the sides + a smooth bark "face plate" so the face is never hidden by the twisted strands
  for (const [a, y] of [[-1.7, 2.6], [1.9, 3.4], [2.6, 5.4], [-2.4, 6.0]]) {
    trunk.sphere(0.42, 0xe8c48a, { x: Math.sin(a) * 1.95, y, z: Math.cos(a) * 1.95, sy: 0.28, ws: 8, hs: 4 });
  }
  trunk.sphere(1.05, 0xa8723e, { y: 4.3, z: 1.55, sx: 1.15, sy: 1.2, sz: 0.55, ws: 16, hs: 12 });
  const trunkB = trunk.build();

  // sleepy canopy: sparse droopy moss clumps
  const canopy = new GB();
  const moss = shade(0x7a8a30, 0xb8b450);
  for (const e of branchEnds) {
    canopy.sphere(1.7, 0, { x: e[0], y: e[1] + 0.3, z: e[2], sy: 0.62, colorFn: moss, ws: 12, hs: 8 });
    canopy.sphere(1.1, 0, { x: e[0] * 0.75, y: e[1] + 0.9, z: e[2] * 0.75, sy: 0.65, colorFn: moss, ws: 10, hs: 6 });
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7;
      canopy.sphere(0.22, 0x8a9a38, { x: e[0] + Math.sin(a) * 1.1, y: e[1] - 0.9, z: e[2] + Math.cos(a) * 1.1, sy: 3.2, ws: 6, hs: 4 });
    }
  }
  canopy.sphere(2.0, 0, { y: 12.2, sy: 0.6, colorFn: moss, ws: 12, hs: 8 });
  const canopyB = canopy.build();

  // lush bloom canopy + blossoms
  const bloom = new GB();
  const lush = shade(0x5aa03a, 0xa8dc5a);
  for (const e of branchEnds) {
    bloom.sphere(2.4, 0, { x: e[0], y: e[1] + 0.5, z: e[2], sy: 0.8, colorFn: lush, ws: 12, hs: 8 });
    bloom.sphere(1.7, 0, { x: e[0] * 0.6, y: e[1] + 1.6, z: e[2] * 0.6, colorFn: lush, ws: 12, hs: 8 });
  }
  bloom.sphere(3.2, 0, { y: 12.8, sy: 0.75, colorFn: lush, ws: 16, hs: 10 });
  const blossom = new GB();
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) {
    const e = branchEnds[i % branchEnds.length];
    const a = rnd() * TAU, el = rnd() * 1.2 - 0.2, r = 2.3 + rnd() * 0.5;
    const x = e[0] + Math.cos(el) * Math.sin(a) * r, y = e[1] + 0.5 + Math.sin(el) * r * 0.8, z = e[2] + Math.cos(el) * Math.cos(a) * r;
    const c = rnd() < 0.62 ? 0xffb0c8 : rnd() < 0.5 ? 0xffffff : 0xffd0e0;
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * TAU;
      blossom.sphere(0.13, c, { x: x + Math.sin(pa) * 0.13, y: y + Math.cos(pa) * 0.13, z, sz: 0.5, ws: 4, hs: 4, outline: false, glow: 0.12 });
    }
    blossom.sphere(0.07, 0xffd040, { x, y, z: z + 0.04, ws: 4, hs: 4, outline: false, glow: 0.2 });
  }
  bloom.merge(blossom);
  const bloomB = bloom.build();

  // faces
  const sleepy = new GB();
  for (const s of [-1, 1]) {
    sleepy.torus(0.3, 0.07, 0x3a2416, { x: s * 0.5, y: 4.6, z: 2.08, arc: Math.PI, rz: Math.PI, ts: 12, rs: 5, outline: false });
    sleepy.sphere(0.24, 0xff9f9f, { x: s * 0.85, y: 4.1, z: 1.98, sz: 0.3, sy: 0.6, ws: 10, hs: 6, outline: false });
  }
  sleepy.torus(0.22, 0.06, 0x3a2416, { y: 3.8, z: 2.08, arc: Math.PI, rz: Math.PI, ts: 12, rs: 5, outline: false });
  const awake = new GB();
  for (const s of [-1, 1]) {
    awake.sphere(0.27, 0x2a1a12, { x: s * 0.5, y: 4.6, z: 2.0, sz: 0.5, sy: 1.2, ws: 12, hs: 10, outline: false });
    awake.sphere(0.09, 0xffffff, { x: s * 0.5 + 0.09, y: 4.8, z: 2.13, glow: 1, ws: 8, hs: 6, outline: false });
    awake.sphere(0.26, 0xff9f9f, { x: s * 0.88, y: 4.05, z: 1.98, sz: 0.3, sy: 0.6, ws: 10, hs: 6, outline: false });
  }
  awake.torus(0.34, 0.08, 0x3a2416, { y: 4.0, z: 2.08, arc: Math.PI, rz: Math.PI, ts: 14, rs: 5, outline: false });
  // WP9: the procedural fallback (no GLB) is authored 14 m tall; scale it to the Great Tree's height like the GLB
  const k = TW.treeH / 14, out = { trunk: trunkB, canopy: canopyB, bloom: bloomB, sleepy: sleepy.build(), awake: awake.build() };
  for (const key in out) for (const g of [out[key].geo, out[key].ol]) if (g) { g.scale(k, k, k); g.computeBoundingSphere(); g.computeBoundingBox && g.computeBoundingBox(); }
  out.branchEnds = branchEnds.map((e) => e.map((v) => v * k));
  out.height = TW.treeH;
  return out;
}

// ---------------------------------------------------------------- bridge (per instance; length varies)
export function bridgeGeo(br) {
  const b = new GB();
  const n = Math.max(3, Math.round(br.len / 0.45));
  const ang = Math.atan2(br.dx, br.dz);
  const deck = (t) => br.h0 + (br.h1 - br.h0) * t + Math.sin(t * Math.PI) * br.arch;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = br.ax + br.dx * br.len * t, z = br.az + br.dz * br.len * t;
    const y = deck(t);
    const t2 = Math.min(1, t + 0.5 / n), t1 = Math.max(0, t - 0.5 / n);
    const pitch = Math.atan2(deck(t2) - deck(t1), (t2 - t1) * br.len);
    b.box(br.w, 0.1, 0.4, i % 3 === 0 ? 0xb07a48 : i % 3 === 1 ? 0xc08850 : 0xa87040, { x, y: y - 0.05, z, ry: ang, rx: -pitch, order: 'YXZ' });
  }
  const posts = Math.max(2, Math.round(br.len / 1.8) + 1);
  for (let i = 0; i < posts; i++) {
    const t = i / (posts - 1);
    const cx = br.ax + br.dx * br.len * t, cz = br.az + br.dz * br.len * t, y = deck(t);
    for (const s of [-1, 1]) {
      const x = cx + br.dz * s * (br.w / 2 - 0.08), z = cz - br.dx * s * (br.w / 2 - 0.08);
      b.cyl(0.08, 0.09, 0.85, 0x8a5a30, { x, y: y + 0.38, z, seg: 7 });
      b.sphere(0.09, 0x9a6438, { x, y: y + 0.82, z, ws: 7, hs: 5 });
      if (i === 0 || i === posts - 1 || i % 2 === 0) b.cyl(0.1, 0.1, 2.2, 0x6a4428, { x, y: y - 1.2, z, seg: 6, outline: false });
    }
  }
  // rails
  const segs = Math.max(4, Math.round(br.len / 1.2));
  for (const s of [-1, 1]) {
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs, tm = (t0 + t1) / 2;
      const cx = br.ax + br.dx * br.len * tm + br.dz * s * (br.w / 2 - 0.08), cz = br.az + br.dz * br.len * tm - br.dx * s * (br.w / 2 - 0.08);
      const pitch = Math.atan2(deck(t1) - deck(t0), (t1 - t0) * br.len);
      b.box(0.08, 0.08, br.len / segs + 0.02, 0xc88a4a, { x: cx, y: deck(tm) + 0.72, z: cz, ry: ang, rx: -pitch, order: 'YXZ' });
    }
  }
  return b.build();
}

// ---------------------------------------------------------------- the Dandelion (S-068b; docs/roadmap/bible/systems.md#brief-boat)
/** Nell's boat, in metres: length, beam, the deck, the gunwale amidships and the mast's top over the water; the bow points to +z */
export const DANDELION = { len: 5.5, beam: 2.0, deck: 0.34, rim: 0.62, mast: 6.0, sail: { z: 0.62, foot: 1.35, top: 5.75, aft: -2.35, belly: 0.42 } };
/** her two nameboards, one on each bow: the middle and half the length of a board (m along her), its middle's height amidships and half its height, how far out of the planks its face is (build.py's BOARD) */
const NAMEBOARD = { z: 0.93, half: 0.56, y: 0.508, h: 0.082, off: 0.0455 };
/** the cloth of the painted boat: the sail full of wind, one smooth skin of 10 x 14, and her name on the two boards, which follow the planks */
function dandelionSails() {
  const D = DANDELION, S = D.sail, L = D.len / 2, N = NAMEBOARD, pos = [], uv = [], idx = [];
  const skin = (n, m, at) => {
    const o = pos.length / 3, w = n + 1;
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const [p, q] = at(i / n, j / m); pos.push(...p); uv.push(...q); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = o + j * w + i; idx.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); }
  };
  skin(10, 14, (u, k) => {
    const v = k * (1.12 - 0.12 * k), wide = 1 - v, full = S.belly * Math.sin(Math.PI * u ** 0.85) * Math.sin(Math.PI * (0.13 + 0.87 * v)) * wide ** 0.62;
    return [[full, S.foot + (S.top - S.foot) * v - 0.05 * Math.sin(Math.PI * u) * (1 - v) ** 6, S.z + (S.aft - S.z) * u * wide], [u * wide * 0.5, v]];
  });
  const x = (z) => { const t = z / L, r = 0.992; return r * Math.sqrt(1 - (t / r) ** 2) * (1 - 0.3 * Math.max(0, t) ** 3) * D.beam / 2; };
  const ends = [-1, -0.97, -0.91, -0.7, -0.45, -0.2, 0, 0.2, 0.45, 0.7, 0.91, 0.97, 1], round = N.h / N.half;
  for (const s of [1, -1]) skin(ends.length - 1, 1, (i, j) => {
    const u = ends[Math.round(i * (ends.length - 1))] * -s, e = Math.max(0, (Math.abs(u) - 1 + round) / round), up = (j * 2 - 1) * 0.92 * Math.sqrt(1 - e * e);   // (from left to right as it is read)
    const z = N.z + u * N.half * 0.99, y = N.y + up * N.h, d = (x(z + 0.01) - x(z)) / 0.01, k = N.off / Math.hypot(1, d), t = z / L;
    return [[s * (x(z) + k), y + (y + 0.1) * 0.75 * t * t, z - d * k], [0.75 - s * u * 0.23, 0.07 + up * 0.054]];
  });
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cloth.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  cloth.setIndex(idx); cloth.computeVertexNormals(); cloth.computeBoundingSphere();
  const n = cloth.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < 11 * 15; i++) { v.fromBufferAttribute(n, i); v.x += Math.sign(v.x) * 3; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); }   // the sail takes the light almost as if it were flat: no edge of shade across the clock
  return cloth;
}
/** the boat → { body: a GB's build (hull, deck, mast, tiller, bow lantern hook), cloth: the geometry of what is painted (the sail, and her name on both bows; uv: dandelionCloth's picture) } */
export function dandelionModel() {
  const D = DANDELION, b = new GB(), L = D.len / 2, B = D.beam / 2, WOOD = 0x9b7a52;
  if (addPaintedPart(b, 'dandelion_hull')) { addPaintedPart(b, 'dandelion_rudder'); return { body: b.build(), cloth: dandelionSails() }; }
  /** a round-bellied lathe pulled out to a boat: pointed a little at the bow, and rising to both ends */
  const hull = (pts, color, o = {}) => {
    const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 22), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = p.getZ(i), y = p.getY(i), up = Math.max(0, y + 0.1);
      p.setXYZ(i, p.getX(i) * B * (1 - 0.3 * Math.max(0, k) ** 3), y + up * (k > 0 ? 0.75 : 0.35) * k * k, k * L);
    }
    g.computeVertexNormals();
    return b.add(g, color, o);
  };
  hull([[0, -0.55], [0.5, -0.5], [0.84, -0.22], [0.96, 0.12], [0.985, 0.24]], 0xf3e3c3);
  hull([[0.985, 0.24], [1.0, 0.42]], 0x7aa63a);                                                           // the leaf-green stripe
  hull([[1.0, 0.42], [1.0, D.rim]], 0xf3e3c3);
  hull([[1.0, D.rim], [1.03, D.rim + 0.05], [0.93, D.rim + 0.05], [0.91, D.rim - 0.02]], WOOD);              // the gunwale
  hull([[0.91, D.rim - 0.02], [0.88, D.deck]], 0xe6d2ac, { outline: false });                               // her inside
  hull([[0.9, D.deck], [0, D.deck + 0.02]], 0xc9a06b, { outline: false });
  b.box(1.2, 0.3, 0.7, 0xc9a06b, { y: D.deck + 0.15, z: 1.15 });                                          // the deck box, with its lid
  b.box(1.28, 0.06, 0.78, 0xb0875a, { y: D.deck + 0.32, z: 1.15, outline: false });
  b.box(1.5, 0.07, 0.34, 0xb0875a, { y: D.deck + 0.3, z: -0.55 });                                         // the little bench
  const S = D.sail;
  b.cyl(0.055, 0.08, D.mast - D.deck, WOOD, { y: (D.mast + D.deck) / 2, z: S.z, seg: 7 });
  b.sphere(0.09, 0xf6d36b, { y: D.mast, z: S.z, ws: 7, hs: 5 });
  b.cyl(0.04, 0.045, S.z - S.aft + 0.25, WOOD, { x: 0.02, y: S.foot - 0.07, z: (S.z + S.aft) / 2 - 0.05, rx: Math.PI / 2, seg: 6 });   // the boom
  b.tube([[0, D.deck + 0.1, -2.5], [0, D.deck + 0.55, -2.35], [0.05, D.deck + 0.62, -1.75]], 0.045, WOOD, { tseg: 6, rs: 5 });              // the tiller
  b.box(0.07, 0.85, 0.36, 0xb0875a, { y: 0.15, z: -L - 0.1 });                                             // and the rudder
  b.tube([[0, 1.0, 2.55], [0, 1.5, 2.62], [0, 1.68, 2.86], [0, 1.54, 3.02], [0, 1.44, 2.96]], 0.024, 0x4a4a52, { tseg: 8, rs: 4 });       // the lantern hook on the bow
  for (const [p, q] of [[[0, D.mast - 0.1, S.z], [0, 1.02, 2.62]], [[0, D.mast - 0.1, S.z], [0, 0.95, -2.62]]]) b.tube([p, q], 0.014, 0xb8894a, { tseg: 1, rs: 3, outline: false });   // the stays
  b.cyl(0.06, 0.06, 0.16, 0x4a4a52, { x: -0.93, y: D.rim + 0.1, z: 0.1, seg: 6, outline: false });            // a cleat to tie her by
  // the sail: a triangle from the mast aft, bellied to one side; then her name on the cream under the gunwale, twice
  const pos = [], uv = [], n = 7, sail = (u, v) => [S.belly * Math.sin(Math.PI * Math.min(1, u * 1.1)) * Math.sin(Math.PI * (0.12 + v * 0.88)) * (1 - v), S.foot + (S.top - S.foot) * v, S.z + (S.aft - S.z) * u * (1 - v)];
  const put = (P, U) => { pos.push(...P); uv.push(...U); };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, c]) => [a / n, c / n]), at = ([u, v]) => put(sail(u, v), [u * (1 - v) * 0.5, v]);
    at(q[0]); at(q[1]); at(q[2]);
    if (j < n - 1) { at(q[0]); at(q[2]); at(q[3]); }
  }
  for (const s of [1, -1]) {
    const P = (k, up) => { const z = 0.9 + k * 0.5, t = z / L, x = Math.sqrt(1 - t * t) * B * (1 - 0.3 * Math.max(0, t) ** 3) + 0.012, y = 0.445 + up * 0.165; return [s * x, y + (y + 0.1) * 0.75 * t * t, z]; };
    const c = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([k, up]) => [P(-k * s, up), [0.52 + 0.46 * (k + 1) / 2, 0.02 + 0.1 * up]]);
    for (const k of [0, 1, 2, 0, 2, 3]) put(...c[k]);
  }
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cloth.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  cloth.computeVertexNormals(); cloth.computeBoundingSphere();
  return { body: b.build(), cloth };
}
/** what is painted on her: the butter-yellow sail with the dandelion clock on the left half, her name along the foot of the right one → a canvas, or null without a DOM */
export function dandelionCloth() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const x = c.getContext('2d');
  if (!x) return null;
  const S = DANDELION.sail, W = S.z - S.aft, H = S.top - S.foot, TAU2 = Math.PI * 2;
  const line = (w, color, ...p) => { x.strokeStyle = color; x.lineWidth = w; x.beginPath(); x.moveTo(p[0], p[1]); if (p.length > 4) x.quadraticCurveTo(...p.slice(2)); else x.lineTo(p[2], p[3]); x.stroke(); };
  const disc = (r, color, X = 0, Y = 0) => { x.fillStyle = color; x.beginPath(); x.arc(X, Y, r, 0, TAU2); x.fill(); };
  x.fillStyle = '#ffcd5e'; x.fillRect(0, 0, 512, 1024);
  // the sail in metres: aft from the mast, up from its foot
  x.save(); x.beginPath(); x.rect(0, 0, 512, 1024); x.clip(); x.transform(512 / W, 0, 0, -1024 / H, 0, 1024); x.lineCap = x.lineJoin = 'round';
  const veil = (g, ...stops) => { for (const [k, a] of stops) g.addColorStop(k, `rgba(220,174,74,${a})`); x.fillStyle = g; x.fillRect(0, 0, W, H); };
  veil(x.createLinearGradient(0, 0, 0.5, 0), [0, 0.75], [1, 0]);                     // a warm shade by the mast and along the foot
  veil(x.createLinearGradient(0, 0, 0, 0.42), [0, 0.7], [1, 0]);
  for (const y of [2.42, 3.32]) { line(0.05, 'rgba(220,174,74,0.85)', 0, y, W * 0.25, y - 0.11, W, y - 0.02); line(0.014, 'rgba(255,240,180,0.7)', 0, y + 0.034, W * 0.25, y - 0.076, W, y + 0.014); }   // two seams
  line(0.13, '#dcae4a', 0, H, W, 0); line(0.12, '#dcae4a', 0, 0.01, W, 0.01);         // the hem
  // the clock: a stalk with its leaf, a round heart, two dozen seeds on their stems, each with five soft hairs
  const white = '#fffbe8', seed = (r0, r1, f) => {                                   // (along +x)
    line(0.026, white, r0, 0, r1, 0);
    x.fillStyle = 'rgba(255,251,232,0.5)'; x.beginPath(); x.moveTo(r1 - 0.01, 0); x.arc(r1, 0, f * 0.86, -0.5, 0.5); x.fill();
    for (const a of [-0.56, -0.28, 0, 0.28, 0.56]) line(0.026, white, r1, 0, r1 + f * Math.cos(a), f * Math.sin(a));
  };
  const at = (X, Y, turn, k, f) => { x.save(); x.translate(X, Y); x.rotate(turn); x.scale(k, k); f(); x.restore(); };
  const cx = 1.0, cy = 1.36;
  line(0.075, '#8a9440', cx, cy, cx - 0.16, cy - 0.7, cx + 0.03, 0.14);
  at(cx - 0.04, 0.3, 0.5, 1, () => { x.fillStyle = '#8a9440'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(0.2, 0.2, 0.52, 0.03); x.quadraticCurveTo(0.24, -0.14, 0, 0); x.fill(); line(0.018, '#b9bd62', 0.05, 0.005, 0.42, 0.03); });
  const down = x.createRadialGradient(cx, cy, 0.1, cx, cy, 0.85);
  down.addColorStop(0, 'rgba(212,154,54,0.7)'); down.addColorStop(0.8, 'rgba(212,154,54,0.55)'); down.addColorStop(1, 'rgba(212,154,54,0)');
  disc(0.85, down, cx, cy);
  for (let i = 0; i < 24; i++) if (i !== 7 && i !== 8) at(cx, cy, (i / 24) * TAU2 + 0.06, 1.12, () => seed(0.1, i % 2 ? 0.36 + 0.02 * Math.sin(i * 2.6) : 0.49 + 0.045 * Math.sin(i * 1.9), i % 2 ? 0.13 : 0.18));   // (two have left the rim)
  disc(0.15, white, cx, cy); disc(0.12, '#7d7434', cx, cy); disc(0.05, '#a9a254', cx - 0.03, cy + 0.035);
  for (const [X, Y, turn, k] of [[0.5, 2.3, 1.2, 1.25], [0.96, 2.38, 1.45, 1.05], [0.36, 2.88, 1.1, 1.05], [0.2, 3.38, 1.3, 0.85]]) at(X, Y, turn, k, () => { seed(0, 0.2, 0.13); disc(0.034, '#7d7434'); });   // four are on their way
  x.restore();
  // her name
  x.fillStyle = '#fbeed2'; x.fillRect(512, 0, 512, 1024);
  x.save(); x.translate(768, 1024 * 0.93); x.scale(1, 1.33);                           // (a board is 1.1 x 0.17 m)
  x.fillStyle = x.strokeStyle = '#7a4a2e'; x.lineWidth = 2.5; x.lineJoin = 'round'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.font = "700 87px 'Fredoka', 'Nunito', ui-rounded, system-ui, sans-serif";
  x.fillText('Dandelion', 0, 30, 440); x.strokeText('Dandelion', 0, 30, 440);
  x.restore();
  return c;
}

// ---------------------------------------------------------------- chest (body + lid separately)
// The world worker bakes collision before the models load. Keep the hinge,
// height of the brass trim above it, and heart scale identical in both paths.
export const CHEST = { hinge: [0, 0.56, -0.35], lidHeight: 0.289, heartScale: 1.15 };

/** the Lamplighters' chest (S-086a): the shipped one, painted or built, with brass corners and a spiral lock plate */
export const lamplighterChestParts = inSteps(function* () {   // (S-087b: in pieces, js/land-ahead.js)
  if (cache.chestLamplighter) return cache.chestLamplighter;
  const body = new GB(), lid = new GB();
  if (!addPaintedPart(body, 'coin') || !addPaintedPart(lid, 'coinLid')) {
    body.parts.length = body.ol.length = lid.parts.length = lid.ol.length = 0;
    chestInto(body, lid, false);
  }
  yield;
  lamplighterTrim(body, lid);
  yield;
  const made = { body: yield* body.buildSteps(), lid: yield* lid.buildSteps() };
  return (cache.chestLamplighter = cache.chestLamplighter || made);
});
export function chestParts(heart) {
  const name = heart ? 'heart' : 'coin';
  const base = paintedPart(heart ? 'chest_heart' : name), top = paintedPart(name + 'Lid');
  if (base && top) return { body: base, lid: top };
  const body = new GB(), lid = new GB();
  chestInto(body, lid, heart);
  return { body: body.build(), lid: lid.build() };
}
/** the code-built chest into two builders */
function chestInto(body, lid, heart) {
  const wood = heart ? 0xa8603a : 0x9a6034, gold = 0xf5c040;
  body.rbox(1.0, 0.55, 0.7, wood, { y: 0.29, radius: 0.06 });
  for (const x of [-0.42, 0.42]) body.box(0.1, 0.57, 0.74, gold, { x, y: 0.29 });
  body.box(1.04, 0.08, 0.74, 0x7a4828, { y: 0.06 });
  body.rbox(0.22, 0.26, 0.06, gold, { y: 0.45, z: 0.36, radius: 0.03 });
  body.sphere(0.04, 0x5a3a24, { y: 0.45, z: 0.4, ws: 6, hs: 4, outline: false });
  if (heart) body.shape(heartShape(0.2), 0.04, 0xff5a7a, { y: 0.24, z: 0.37, glow: 0.25, outline: false });
  // Rotate the cylinder onto its side. Local X sets the height above the hinge.
  lid.add(new THREE.CylinderGeometry(0.36, 0.36, 1.0, 14, 1, false, 0, Math.PI), wood, { z: 0.35, rz: Math.PI / 2, sx: (CHEST.lidHeight - 0.018) / 0.36 });
  for (const x of [-0.42, 0.42]) lid.add(new THREE.CylinderGeometry(0.375, 0.375, 0.1, 14, 1, false, 0, Math.PI), gold, { x, z: 0.35, rz: Math.PI / 2, sx: CHEST.lidHeight / 0.375 });
  lid.rbox(0.18, 0.14, 0.06, gold, { y: 0.02, z: 0.71, radius: 0.02 });
}

// ---------------------------------------------------------------- WP9 region landmarks (art §4.5 / §4.7, RULINGS)
// Original designs in the game's style, one per region, tall enough to read over the canopy. Each returns
// { main: built, spin?: { built, pivot: [x, y, z] } (a part world-mod.js turns), lamp?: [x, y, z] (night light point),
// beam?: [x, y, z] } in model space: origin at the base centre, front toward +Z, height H.
// collider radius per landmark (m) at height H: the stem flare / stone stack / base plinth at eye height plus a margin, so
// neither Pip's body nor the FP eye ever enters the model (decor stays inside this ring). world.js declares them
export const LANDMARK_R = { woods: (H) => 2.35 * (H / 15), peaks: (H) => 2.75 * (H / 15), shores: (H) => 2.1 * (H / 16), meadow: (H) => 2.3 * (H / 13) };
/** the lighthouse model (landmarkParts 'shores', authored at H = 16 m and scaled by height / 16; its group sits `sink` m
 *  into the ground): the gallery deck's top (tTop + 0.1 + 0.11) and the door's front face (rbox at z 1.52, 0.16 deep;
 *  y the middle of the 0.8–2.25 m leaf). world.js placeReasons puts the spyglass and the chalk tally on them */
export const LIGHTHOUSE = { H: 16, sink: 0.25, deck: 16 * 0.72 + 0.21, door: { z: 1.6, y: 1.55 } };
/** uniform scale of a landmarkParts result (geometry, outline hull, pivot / lamp / beam points) */
function scaleParts(p, k) {
  if (k === 1) return p;
  const sc = (bt) => { for (const g of [bt.geo, bt.ol]) if (g) { g.scale(k, k, k); g.computeBoundingSphere(); g.computeBoundingBox(); } };
  sc(p.main);
  if (p.spin) { sc(p.spin.built); p.spin.pivot = p.spin.pivot.map((v) => v * k); }
  for (const key of ['lamp', 'beam']) if (p[key]) p[key] = p[key].map((v) => v * k);
  return p;
}
export function landmarkParts(id, H) {
  if (id === 'woods') {
    // Grumble's Crown: a giant purple-capped mushroom with golden spots and a little golden crown on top
    const b = new GB(), sh = H * 0.7, cr = H * 0.36, cy = sh - 0.2, w = H / 15;
    const scale = new THREE.Matrix4().makeScale(H / 21, H / 21, H / 21);
    if (!addPaintedPart(b, 'crown_stem', scale)) b.lathe([[0, 0], [2.3 * w, 0], [1.9 * w, 0.35], [1.55 * w, 1.5], [1.35 * w, sh * 0.45], [1.42 * w, sh * 0.8], [1.75 * w, sh], [0, sh + 0.1]], 0, { seg: 18, colorFn: (x, y) => (y < 1.2 ? 0xe8cfa6 : 0xf3dfba) });
    mushroomGills(b, cy, cr, sh, w, addPaintedPart(b, 'crown_gills', scale));
    const capA = new THREE.Color(0x5e3060), capB = new THREE.Color(0x9a5aa0), t = new THREE.Color();
    b.sphere(cr, 0, { y: cy, sy: 0.58, t1: Math.PI * 0.55, ws: 26, hs: 12, colorFn: (x, y, z, nx, ny) => t.copy(capA).lerp(capB, Math.max(0, ny) * 0.75).getHex() });
    if (!addPaintedPart(b, 'crown_spots', scale)) for (const [a, th, r] of [[0, 0.35, 0.95], [1.2, 0.62, 0.85], [2.4, 0.5, 1.0], [3.5, 0.7, 0.8], [4.6, 0.45, 0.95], [5.6, 0.75, 0.8], [0.6, 0.95, 0.6], [1.9, 1.0, 0.65], [3.0, 0.98, 0.6], [4.1, 1.02, 0.62], [5.1, 0.98, 0.6], [6.0, 1.0, 0.55], [0.2, 0.12, 0.7]]) {
      b.sphere(r * w, 0xf5c040, { x: Math.sin(a) * Math.sin(th) * cr, y: cy + Math.cos(th) * cr * 0.58, z: Math.cos(a) * Math.sin(th) * cr, sy: 0.3, rx: Math.cos(a) * th * 0.8, rz: -Math.sin(a) * th * 0.8, ws: 10, hs: 6, outline: false, glow: 0.35 });
    }
    const top = cy + cr * 0.58;
    b.cyl(0.95 * w, 1.05 * w, 0.55 * w, 0xf5c040, { y: top + 0.2 * w, seg: 14, glow: 0.2 });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; b.cone(0.24 * w, 0.6 * w, 0xf5c040, { x: Math.sin(a) * 0.85 * w, y: top + 0.72 * w, z: Math.cos(a) * 0.85 * w, seg: 6, glow: 0.2 }); b.sphere(0.11 * w, 0xff4a5a, { x: Math.sin(a) * 0.85 * w, y: top + 1.05 * w, z: Math.cos(a) * 0.85 * w, ws: 6, hs: 4, outline: false, glow: 0.6 }); }
    crownJewels(b, cy, cr, top, w);
    // baby mushrooms and moss on the stem's root flare, all inside the collider ring (LANDMARK_R.woods); the group sits
    // 0.25 m into the ground, so ground level is local y 0.25
    if (addPaintedPart(b, 'crown_foot', scale)) return { main: b.build(), lamp: [0, top + 0.8 * w, 0] };
    for (const [a, d, s] of [[0.5, 2.02, 1], [2.2, 2.05, 0.8], [4.0, 2.0, 1.05], [5.3, 2.05, 0.7]]) {
      const x = Math.sin(a) * d * w, z = Math.cos(a) * d * w;
      b.cyl(0.12 * s, 0.16 * s, 0.6 * s, 0xfff0d8, { x, y: 0.25 + 0.3 * s, z, seg: 8 });
      b.sphere(0.42 * s, 0xb06ab0, { x, y: 0.25 + 0.6 * s, z, sy: 0.62, t1: Math.PI * 0.55, ws: 12, hs: 6 });
      b.sphere(0.09 * s, 0xf5c040, { x, y: 0.25 + 0.85 * s, z: z + 0.12 * s, sy: 0.4, ws: 6, hs: 4, outline: false, glow: 0.5 });
    }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; b.sphere(0.35 * w, 0x7aa63a, { x: Math.sin(a) * 2.1 * w, y: 0.3, z: Math.cos(a) * 2.1 * w, sy: 0.35, sx: 1.4, ry: a, ws: 8, hs: 5 }); }
    return { main: b.build(), lamp: [0, top + 0.8 * w, 0] };
  }
  if (id === 'peaks') {
    // Summit Crystal Cairn: five stacked snow-capped stones (≈ 0.55 H) crowned by a frost-blue crystal cluster, with two
    // rings of blue and white diamond pennants wrapped round the stack (nothing anchored to the ground, so it sits on any
    // summit). Authored for H = 15; everything scales with u
    const b = new GB(), u = H / 15;
    if (hasPart('cairn_stones') && hasPart('cairn_rope')) {
      const scale = new THREE.Matrix4().makeScale(u, u, u);
      addPaintedPart(b, 'cairn_stones', scale);
      addPaintedPart(b, 'cairn_rope', scale);
      iceSpire(b, u);
      return { main: b.build(), lamp: [0, 10.2 * u, 0] };
    }
    const stone = (x, y, z, nx, ny) => (ny > 0.55 ? 0xf6faff : ny > 0.3 ? 0xdde6ee : 0xa8a096);
    const stack = [[2.3, 1.0, 0, 0, 1, 0.6], [1.95, 2.9, 0.15, -0.1, 2, 0.6], [1.6, 4.55, -0.12, 0.1, 3, 0.62], [1.25, 5.95, 0.1, 0, 4, 0.62], [0.95, 7.15, -0.05, 0.08, 5, 0.65]];
    for (const [r, y, x, z, sd, sy] of stack) b.ico(r * u, 0, { x: x * u, y: y * u, z: z * u, sy, detail: 1, jitter: 0.18, seed: sd, colorFn: stone });
    for (const [a, r] of [[0.6, 0.7], [2.5, 0.55], [4.2, 0.8], [5.4, 0.5]]) b.ico(r * u, 0, { x: Math.sin(a) * 1.95 * u, y: r * 0.3 * u, z: Math.cos(a) * 1.95 * u, sy: 0.7, detail: 1, jitter: 0.3, seed: a * 10, colorFn: stone });
    const cy = 7.6 * u;
    iceSpire(b, u);
    // pennant garlands: a sagging rope ring round a stone's waist, tied at 7 points, two diamond flags per span
    for (const [y0, R0, seed] of [[4.55, 2.02, 0.3], [2.9, 2.42, 1.1]]) {
      const ties = 7, pts = [], y = y0 * u, R = R0 * u;
      for (let i = 0; i <= ties * 4; i++) {
        const t = i / 4, a = (t / ties) * TAU + seed, sag = Math.sin((t % 1) * Math.PI) * 0.32 * u;
        pts.push([Math.sin(a) * R, y - sag, Math.cos(a) * R]);
      }
      b.tube(pts, 0.022 * u, 0xf0e4c8, { tseg: ties * 8, rs: 3, outline: false });
      for (let i = 0; i < ties; i++) for (const f of [0.33, 0.67]) {
        const a = ((i + f) / ties) * TAU + seed, sag = Math.sin(f * Math.PI) * 0.32 * u;
        b.add(new THREE.OctahedronGeometry(0.17 * u, 0), (i + (f > 0.5 ? 1 : 0)) % 2 ? 0x6ab4f0 : 0xffffff, { x: Math.sin(a) * (R + 0.02), y: y - sag - 0.2 * u, z: Math.cos(a) * (R + 0.02), sx: 0.12, sy: 1.3, ry: a + Math.PI / 2, outline: false });
      }
    }
    return { main: b.build(), lamp: [0, cy + 2.6 * u, 0] };
  }
  if (id === 'shores') {
    // Pinch's Lighthouse: cream and coral stripes, a gallery, a gold lamp room and a coral cap; the beam is world-mod.js's.
    // Authored at 16 m and scaled uniformly to H (scaleParts)
    const k = H / 16; H = 16;
    const b = new GB(), base = 0.8, tTop = H * 0.72;
    const brick = (x, y, z) => ((Math.floor(y * 4) + Math.floor(Math.atan2(x, z) * 4 + (Math.floor(y * 4) % 2) * 0.5)) % 2 ? 0xb8aca0 : 0xa49888);
    const foot = addPaintedPart(b, 'lighthouse_foot');
    if (!foot) b.cyl(2.0, 2.15, base, 0, { y: base / 2, seg: 16, colorFn: brick });
    // cream and coral stripes 1.55 m tall: a lathe ring at every stripe edge (radius along the tower's profile) and one
    // colour per face, so the stripes are hard-edged (on the 5-point profile they blended into one soft coral band)
    const SW = 1.55, band = (x, y) => (Math.floor((y - base) / SW) % 2 ? 0xec4a35 : 0xfff6e2);
    const prof = [[1.55, base], [1.38, base + (tTop - base) * 0.5], [1.05, tTop]], ys = prof.map((q) => q[1]);
    for (let y = base + SW; y < tTop - 0.05; y += SW) if (!ys.some((v) => Math.abs(v - y) < 0.05)) ys.push(y);
    const rAt = (y) => { const i = y <= prof[1][1] ? 0 : 1, [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); };
    const courses = ys.sort((p, q) => p - q).map((y) => [rAt(y), y]);
    if (foot) {
      // The plinth and gallery close both ends. Ink needs the taper, but no stripe boundaries.
      b.lathe(courses, 0, { seg: 32, outline: false });
      b.ol.push(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 32));
    } else b.lathe([[0, base], ...courses, [0, tTop]], 0, { seg: 18 });
    faceColor(b, band);
    b.cyl(1.55, 1.45, 0.22, 0xf0e4d0, { y: tTop + 0.1, seg: 18 });
    b.torus(1.45, 0.04, 0x5a3a24, { y: tTop + 0.75, rx: Math.PI / 2, ts: 28, rs: 4 });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; b.cyl(0.035, 0.035, 0.55, 0x5a3a24, { x: Math.sin(a) * 1.45, y: tTop + 0.48, z: Math.cos(a) * 1.45, seg: 4, outline: false }); }
    b.cyl(0.8, 0.8, 1.35, 0xffe08a, { y: tTop + 0.9, seg: 12, glow: 0.8 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box(0.06, 1.35, 0.06, 0x5a3a24, { x: Math.sin(a) * 0.82, y: tTop + 0.9, z: Math.cos(a) * 0.82, outline: false }); }
    b.cone(1.15, 1.5, 0xff7a6a, { y: tTop + 2.3, seg: 14 });
    b.sphere(0.2, 0xf5c040, { y: tTop + 3.15, ws: 10, hs: 8, glow: 0.3 });
    b.cyl(0.02, 0.02, 0.9, 0x5a3a24, { y: tTop + 3.6, seg: 3, outline: false });
    b.box(0.5, 0.3, 0.02, 0xff5a4a, { x: 0.26, y: tTop + 3.85, outline: false });
    // door, porthole windows, a life ring and a crab-shell sign by the door
    const door = addPaintedPart(b, 'lighthouse_door');
    if (!door) b.rbox(0.85, 1.45, 0.16, 0x4a6aa8, { y: base + 0.72, z: 1.52, radius: 0.08 });
    if (!door) b.cyl(0.425, 0.425, 0.16, 0x4a6aa8, { y: base + 1.45, z: 1.52, rx: Math.PI / 2, seg: 14 });
    b.torus(0.32, 0.08, 0xff7a6a, { x: 1.05, y: base + 1.2, z: 1.2, ry: 0.7, ts: 16, rs: 6 });
    if (!door) b.sphere(0.3, 0xe05a40, { x: -0.95, y: base + 1.15, z: 1.3, sy: 0.6, sz: 0.4, ry: -0.6, ws: 10, hs: 6 });
    if (!foot) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.4; b.sphere(0.3, i % 2 ? 0xffb8c0 : 0xf5e0c0, { x: Math.sin(a) * 2.25, y: 0.12, z: Math.cos(a) * 2.25, sy: 0.4, ws: 8, hs: 5 }); }
    beaconTrim(b, rAt, tTop, door, addPaintedPart(b, 'lighthouse_rail'));
    return scaleParts({ main: b.build(), lamp: [0, tTop + 0.9, 0], beam: [0, tTop + 0.9, 0] }, k);
  }
  // meadow: the windmill: an octagonal cream tower with timber bands, a terracotta cap and four canvas sails (spin part).
  // Authored at 13 m and scaled uniformly to H
  const k = H / 13; H = 13;
  const b = new GB(), tw = H * 0.64, hub = [0, tw - 0.35, 2.48];
  const oct = Math.PI / 8;   // a face (not a corner) of the octagon toward +Z, where the door and windows sit
  b.cyl(2.25, 2.4, 0.4, 0xb8aca0, { y: 0.2, seg: 8, ry: oct });
  b.cyl(1.35, 2.05, tw - 0.4, 0xf6e6c8, { y: 0.4 + (tw - 0.4) / 2, seg: 8, ry: oct });
  for (const y of [1.0, tw * 0.5, tw - 0.2]) { const r = 2.05 - ((y - 0.4) / (tw - 0.4)) * 0.7 + 0.04; b.cyl(r, r + 0.02, 0.16, 0x8a5a30, { y, seg: 8, ry: oct, outline: false }); }
  b.cone(1.95, H * 0.24, 0xd9783a, { y: tw + H * 0.12 - 0.05, seg: 8, ry: oct });
  b.sphere(0.24, 0xf5c040, { y: tw + H * 0.24, ws: 10, hs: 8 });
  b.rbox(0.9, 1.5, 0.15, 0x9a6038, { y: 1.15, z: 2.0, radius: 0.06 });
  b.cyl(0.45, 0.45, 0.15, 0x9a6038, { y: 1.9, z: 2.0, rx: Math.PI / 2, seg: 12 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.sphere(0.3, i % 2 ? 0xff8fa8 : 0xfff3a0, { x: Math.sin(a) * 2.5, y: 0.25, z: Math.cos(a) * 2.5, ws: 7, hs: 5, outline: false }); b.sphere(0.32, 0x6aae3a, { x: Math.sin(a + 0.4) * 2.55, y: 0.18, z: Math.cos(a + 0.4) * 2.55, sy: 0.6, ws: 7, hs: 5 }); }
  const s = new GB(), L = H * 0.4;
  s.cyl(0.42, 0.42, 0.3, 0x8a5a30, { rx: Math.PI / 2, seg: 10 });
  s.sphere(0.2, 0xf5c040, { z: 0.2, ws: 8, hs: 6 });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.3, ca = Math.cos(a), sa = Math.sin(a);
    const P = (u, v) => ({ x: ca * u - sa * v, y: sa * u + ca * v });
    const m = P(L / 2, 0);
    s.box(L, 0.13, 0.1, 0x8a5a30, { x: m.x, y: m.y, z: 0.08, rz: a });
    for (let j = 0; j < 5; j++) { const q = P(0.95 + j * (L - 1.1) / 4.2, 0.48); s.box(0.06, 0.95, 0.05, 0x9a6438, { x: q.x, y: q.y, z: 0.1, rz: a, outline: false }); }
    const c = P(0.95 + (L - 1.1) / 2, 0.5);
    s.box(L - 1.1, 0.88, 0.03, 0xfff6e2, { x: c.x, y: c.y, z: 0.12, rz: a });
  }
  millTrim(b, tw, s, hub);
  return scaleParts({ main: b.build(), spin: { built: s.build(), pivot: hub }, lamp: [0, 5.2, 1.4] }, k);
}
