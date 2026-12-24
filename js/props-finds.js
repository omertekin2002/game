// What a land's finds look like (S-086a; js/realms/isle-finds.js places them): code-built models in metres, standing on the origin, front toward +z.
//  lamplighterTrim   the brass corners and the spiral lock plate that make the shipped chest the Lamplighters' (js/props.js chestParts)
//  GATE_MODELS       what stands for the gates of tools still to come (W.gates; ART BRIEFs: systems.md#brief-gates):
//                    a tide stone, a hookbloom, a mound of soft earth
//  rockModel         the rock of W.rocks: the bank a Hollow's door is set in, the alcove behind a star door, a heap of coral round a chest. Their solids are
//                    js/world-const.js ROCK_SOLID: keep the two together
//  KEEP_MODELS       Duskwick's four keepsakes, by their ids (js/props.js secretModel)
//  prizeBuilt        a hood trim and a Field Notes sticker held up (js/tool-run.js ITEM_MODELS)
// No assets.js here: the world worker loads this file through props.js.
import * as THREE from 'three';
import { GB } from './toon.js';
import { spiralPoints } from './spiral.js';

const TAU = Math.PI * 2;
const _a = new THREE.Color(), _b = new THREE.Color();
const mix = (a, b, k) => _a.setHex(a).lerp(_b.setHex(b), Math.min(1, Math.max(0, k))).getHex();
const cache = {};
const once = (key, make) => cache[key] || (cache[key] = make());

/** the Spiral as a flat ribbon, `r` out from its middle, `w` wide, facing +z (four triangles a step) */
function ribbon(r, w, n = 26) {
  const P = spiralPoints(r, n), pos = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const [ax, ay] = P[i], [bx, by] = P[i + 1], l = Math.hypot(bx - ax, by - ay) || 1, ox = (-(by - ay) / l) * w * 0.5, oy = ((bx - ax) / l) * w * 0.5;
    const q = [[ax + ox, -ay - oy], [ax - ox, -ay + oy], [bx + ox, -by - oy], [bx - ox, -by + oy]];   // (the points are a canvas's: y down)
    pos.push(...q[0], 0, ...q[2], 0, ...q[1], 0, ...q[1], 0, ...q[2], 0, ...q[3], 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  return g;
}

// ---------------------------------------------------------------- the chest
const BRASS = 0xb08a45, BRASS_DARK = 0x6e5530, STONE = 0xd9cdb4, INLAY = 0xe0b050;
/** onto the shipped chest's body and lid (builders in its frames: js/props.js CHEST): brass on its corners, and over the lock a round plate with the Spiral */
export function lamplighterTrim(body, lid) {
  let z = 0.36;   // how far the lock stands out (the painted chest's further than the built one's)
  for (const g of body.parts) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 0.17 && p.getY(i) > 0.24 && p.getY(i) < 0.56) z = Math.max(z, p.getZ(i)); }
  const plate = { y: 0.4, rx: Math.PI / 2, seg: 14 };
  body.cyl(0.185, 0.185, 0.05, BRASS_DARK, { ...plate, z: z - 0.012 });
  body.cyl(0.16, 0.16, 0.05, STONE, { ...plate, z: z - 0.004, outline: false });
  body.add(ribbon(0.135, 0.026), INLAY, { y: 0.4, z: z + 0.024, outline: false, glow: 0.35 });
  for (const x of [-0.49, 0.49]) for (const q of [-0.34, 0.34]) {
    body.box(0.13, 0.15, 0.13, BRASS, { x, y: 0.09, z: q });
    body.box(0.11, 0.11, 0.11, BRASS, { x, y: 0.5, z: q });
  }
  for (const x of [-0.48, 0.48]) lid.box(0.09, 0.09, 0.11, BRASS, { x, y: 0.045, z: 0.68 });
}

// ---------------------------------------------------------------- the gates of tools to come
/** a basalt standing stone, 0.8 × 1.6 m, a wave spiral inlaid on its face, wet at the foot (≤ 300 triangles) */
function tideStone() {
  const b = new GB(), g = new THREE.CylinderGeometry(0.27, 0.42, 1.95, 6, 3), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.625, k = y / 1.6; p.setXYZ(i, p.getX(i) * 1.02 + 0.06 * k * k, y + (y > 1.5 ? 0.12 * Math.sin(p.getX(i) * 9 + 1) : 0), Math.max(-0.3, Math.min(0.24, p.getZ(i) * 0.82))); }
  b.add(g, 0, { flat: true, colorFn: (x, y, z, nx, ny) => (y < 0.22 ? 0x232d38 : mix(0x36414f, 0x5d6c7d, 0.2 + 0.7 * ny + 0.25 * y)) });
  b.add(new THREE.CircleGeometry(0.235, 16), 0x242e3a, { x: 0.02, y: 0.98, z: 0.247, outline: false });
  b.add(ribbon(0.2, 0.042, 22), 0x7fd3d0, { x: 0.02, y: 0.98, z: 0.252, outline: false, glow: 0.3 });
  for (let k = 0; k < 3; k++) b.add(new THREE.TorusGeometry(0.09, 0.017, 3, 7, Math.PI), 0x7fd3d0, { x: 0.02 + (k - 1) * 0.17, y: 0.55, z: 0.248, outline: false, glow: 0.25 });   // three waves under it
  for (const [x, z, r] of [[0.44, 0.2, 0.17], [-0.4, 0.26, 0.14], [0.1, -0.42, 0.18]]) b.ico(r, 0x2b3541, { x, y: 0.03, z, detail: 0, jitter: 0.25, seed: x * 9 });
  return b.build();
}
/** a giant purple thistle on a 6 m stalk, a little wooden landing under its head (≤ 700 triangles) */
function hookbloom() {
  const b = new GB(), H = 6, line = [[0, -0.3, 0], [0.08, 1.5, 0.05], [-0.06, 3.2, 0.1], [0.02, 4.8, 0.02], [0, H - 0.5, 0]];
  b.tube(line, 0.1, 0x5f8f4a, { tseg: 10, rs: 6 });
  for (let i = 0; i < 6; i++) {   // spiny leaves, wide at the foot
    const a = i * 2.4, y = 0.25 + i * 0.72, l = 0.95 - i * 0.1, s = new THREE.Shape();
    [[0, -0.03], [0.26, -0.16], [0.4, -0.06], [0.6, -0.15], [1, 0], [0.6, 0.15], [0.4, 0.06], [0.26, 0.16], [0, 0.03]].forEach(([x, z], k) => (k ? s.lineTo(x * l, z * l * 1.5) : s.moveTo(x * l, z * l * 1.5)));
    b.add(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }).rotateX(-Math.PI / 2).rotateZ(0.55), 0x5f8f4a, { x: Math.sin(a) * 0.06, y, z: Math.cos(a) * 0.06, ry: a - Math.PI / 2, colorFn: (x, v, z, nx, ny) => mix(0x4b7a3e, 0x86b45e, 0.4 + 0.5 * ny) });
  }
  b.cyl(0.62, 0.58, 0.09, 0x9b7a52, { y: H - 1.05, seg: 12 });
  b.add(new THREE.RingGeometry(0.2, 0.56, 12).rotateX(-Math.PI / 2), 0xb8966a, { y: H - 1.0, outline: false });
  b.sphere(0.36, 0x6f9a50, { y: H - 0.28, ws: 9, hs: 5, sy: 0.95, colorFn: (x, y, z) => (Math.sin(y * 34) * Math.cos(Math.atan2(x, z) * 8) > 0.2 ? 0x89b862 : 0x557f43) });
  for (let r = 0; r < 3; r++) for (let i = 0; i < [14, 10, 5][r]; i++) {   // the bloom: spikes that open upward
    const n = [14, 10, 5][r], a = (i / n) * TAU + r * 0.4, lean = [0.95, 0.55, 0.2][r], l = [0.72, 0.8, 0.84][r], g = new THREE.ConeGeometry(0.075, l, 4).translate(0, l / 2, 0).rotateX(lean).rotateY(a);
    b.add(g, 0, { y: H - 0.06, colorFn: (x, y) => mix(0x7a48c8, 0xd6b4ff, (y - H - 0.1) / 0.65) });
  }
  return b.build();
}
/** soft earth: a brown mound 0.8 m round, a crack over what is under it, two pebbles (≤ 150 triangles) */
function softEarth() {
  const b = new GB(), g = new THREE.SphereGeometry(0.82, 10, 4, 0, TAU, 0, Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i); p.setXYZ(i, x * (1 + 0.05 * Math.sin(z * 7)), y * 0.56 * (1 + 0.1 * Math.sin(x * 6 + z * 4)) - 0.07, z * (1 + 0.05 * Math.sin(x * 5))); }
  g.computeVertexNormals();
  b.add(g, 0, { colorFn: (x, y, z, nx, ny) => mix(0x553422, 0x94663f, 0.2 + 0.55 * ny + 0.3 * Math.sin(x * 13 + z * 17)) });
  for (const [x, z, a, l] of [[0.02, 0.05, 0.5, 0.42], [-0.14, 0.2, -0.7, 0.26], [0.2, -0.05, -0.5, 0.24]]) b.box(0.035, 0.03, l, 0x4a2d1d, { x, y: 0.4 - Math.hypot(x, z) * 0.25, z, ry: a, outline: false });
  for (const [x, z, r] of [[0.66, 0.42, 0.11], [-0.6, 0.5, 0.09]]) b.ico(r, 0xa89a80, { x, y: 0.05, z, detail: 0, sy: 0.75 });
  return b.build();
}
/** gate type → its model, for the types that have one here */
export const GATE_MODELS = { tide_stone: tideStone, hookbloom, soft_earth: softEarth };
export const gateModel = (type) => (Object.hasOwn(GATE_MODELS, type) ? once('gate_' + type, GATE_MODELS[type]) : null);

// ---------------------------------------------------------------- the rock round a find
/** each stone's colours: its lee, its face, its top; what grows on it */
const TONES = {
  dune: { dark: 0x3b2f33, face: 0x5a474b, top: 0x8f6a55, growth: 0x7d9d4b },
  riser: { dark: 0x57484a, face: 0x7d6b66, top: 0xb39a84, growth: 0x7d9d4b },
  coral: { dark: 0x7d5f5c, face: 0xb58f80, top: 0xf0c4ab, growth: 0xe8708a },
};
const tone = (T) => (x, y, z, nx, ny) => (ny > 0.55 ? mix(T.face, T.top, (ny - 0.3) * 1.3) : mix(T.dark, T.face, 0.55 + 0.45 * ny + 0.25 * Math.sin(x * 5 + y * 7 + z * 3)));
/** a stone: a lumpy ball squashed to (sx, sy, sz) */
const stone = (b, T, x, y, z, sx, sy, sz, seed, detail = 1) => b.ico(1, 0, { x, y, z, sx, sy, sz, detail, jitter: 0.2, seed, colorFn: tone(T) });
/** a bank for a round door 2.6 m across to be set in: it rises behind the frame and falls away at both sides */
function bank(T) {
  const b = new GB();
  stone(b, T, 0, 1.15, -1.55, 1.75, 1.95, 1.35, 1); stone(b, T, 0.5, 2.2, -1.75, 1.15, 0.85, 1.05, 2);
  for (const s of [-1, 1]) { stone(b, T, s * 1.72, 0.5, -0.8, 0.95, 1.25, 0.95, 3 + s); stone(b, T, s * 1.15, 1.75, -1.05, 0.75, 0.85, 0.75, 6 + s); stone(b, T, s * 2.35, 0.1, -0.45, 0.45, 0.42, 0.42, 9 + s, 0); }
  for (const [x, y, z, r] of [[0.1, 3.0, -1.6, 0.6], [-1.15, 2.4, -1.0, 0.42], [1.7, 1.62, -0.75, 0.42]]) b.sphere(r, T.growth, { x, y, z, sy: 0.3, ws: 7, hs: 3, t1: Math.PI / 2, outline: false });
  return b.build();
}
/** an alcove 2 m wide, 2.8 high and 1.9 deep behind a star door that stands at its mouth */
function alcove(T) {
  const b = new GB(), wall = (x, y, z, w, h, d, seed) => b.add(new THREE.BoxGeometry(w, h, d, 2, 3, 2), 0, { x, y, z, jitter: 0.07, seed, colorFn: tone(T) });
  for (const s of [-1, 1]) { wall(s * 1.66, 1.45, -0.95, 1.25, 3.5, 2.45, 2 + s); stone(b, T, s * 2.25, 0.3, 0.05, 0.6, 0.85, 0.6, 5 + s); stone(b, T, s * 1.75, 3.05, -0.75, 0.8, 0.55, 1.05, 7 + s); }
  wall(0, 1.45, -2.5, 4.2, 3.5, 1.0, 4);
  wall(0, 3.28, -1.0, 2.9, 0.85, 2.35, 5); stone(b, T, 0.25, 3.75, -1.2, 1.25, 0.5, 1.0, 11);
  b.add(new THREE.PlaneGeometry(2.1, 2.0).rotateX(-Math.PI / 2), mix(T.dark, T.face, 0.5), { y: 0.02, z: -1.0, outline: false });
  for (const [x, y, z, r] of [[-1.7, 3.5, -0.4, 0.45], [0.5, 4.2, -1.1, 0.5]]) b.sphere(r, T.growth, { x, y, z, sy: 0.3, ws: 7, hs: 3, t1: Math.PI / 2, outline: false });
  return b.build();
}
/** a heap of old coral grown shut round a chest, 2.3 m out from its middle: one sees through its gaps that there is something in it */
function heap(T) {
  const b = new GB(), n = 10, coral = (x, y) => mix(0xc9604f, 0xffb3a0, (y - 0.5) / 1.2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, k = Math.sin(i * 12.99) * 43758.5453, f = k - Math.floor(k), g = (f * 7.3) % 1, at = (r, u = a) => [Math.sin(u) * r, Math.cos(u) * r];
    const [x, z] = at(1.72 + 0.1 * (g - 0.5)), h = i === 0 ? 0.42 : 0.62 + 0.3 * f;   // (lowest before the lock)
    b.ico(1, 0, { x, y: h * 0.45, z, sx: 0.66 + 0.08 * g, sy: h, sz: 0.6, ry: a + g, detail: 0, jitter: 0.32, seed: i + 1, colorFn: tone(T) });
    if (i % 3 === 1) { const [u, v] = at(1.55); b.ico(1, 0, { x: u, y: h * 1.25, z: v, sx: 0.46, sy: 0.4, sz: 0.44, ry: g * 5, detail: 0, jitter: 0.32, seed: i + 20, colorFn: tone(T) }); }
    if (i % 2 === 0 && i) for (let q = 0; q < 5; q++) {   // branches of coral out of the cracks, every way
      const u = a + 0.31 + (q - 2) * 0.09, l = 0.62 + 0.4 * ((q * 0.37 + f) % 1), [cx, cz] = at(1.75, u), lean = (q - 2) * 0.33;
      b.add(new THREE.CylinderGeometry(0.028, 0.075, l, 5).translate(0, l / 2, 0).rotateZ(-lean).rotateX(0.25).rotateY(u), 0, { x: cx, y: 0.42, z: cz, colorFn: coral });
    }
  }
  return b.build();
}
const ROCKS = { bank, alcove, heap };
export const rockModel = (kind, t) => once(`rock_${kind}_${t}`, () => ROCKS[kind](TONES[t]));

// ---------------------------------------------------------------- Duskwick's keepsakes
/** a stub of old candle-wick, coiled, a paper band wound round it */
function keepWick() {
  const b = new GB(), pts = [];
  for (let i = 0; i <= 26; i++) { const a = (i / 26) * TAU * 2.6, r = 0.13 - i * 0.0026; pts.push([Math.sin(a) * r, 0.03 + i * 0.0042, Math.cos(a) * r]); }
  pts.push([0.03, 0.2, 0.02], [0.05, 0.27, 0.0]);
  b.tube(pts, 0.026, 0xf0dfb4, { tseg: 60, rs: 5 });
  b.sphere(0.028, 0x4a3b30, { x: 0.05, y: 0.28, ws: 6, hs: 4, outline: false });
  b.cyl(0.165, 0.17, 0.07, 0xf7efdc, { y: 0.07, seg: 14, open: true });
  b.box(0.1, 0.045, 0.012, 0xb55d4c, { y: 0.07, z: 0.17, outline: false });
  return { main: b.build() };
}
/** a tiny paper lantern folded from a page of sums: cream paper on wooden hoops, rows of small figures on it */
function keepLantern() {
  const b = new GB(), P = [[0.055, 0.02], [0.12, 0.06], [0.155, 0.12], [0.16, 0.16], [0.145, 0.22], [0.1, 0.27], [0.055, 0.3]];
  b.lathe(P, 0xf0d9a6, { seg: 10, glow: 0.18, colorFn: (x, y) => mix(0xe6c98f, 0xfbeccb, 0.5 + 0.5 * Math.sin(y * 60)) });
  for (const [y, r] of [[0.07, 0.127], [0.14, 0.163], [0.21, 0.152]]) b.torus(r, 0.006, 0xb98f58, { y, rx: Math.PI / 2, rs: 3, ts: 14, outline: false });
  for (let k = 0; k < 4; k++) for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.2 + (k % 2) * 0.07, y = 0.095 + k * 0.034, r = 0.164 - Math.abs(y - 0.145) * 0.12; b.box(0.013 + 0.007 * ((i * 7 + k * 3) % 3), 0.013, 0.004, 0x5a4a86, { x: Math.sin(a) * r, y, z: Math.cos(a) * r, ry: a, outline: false }); }
  b.cyl(0.062, 0.062, 0.022, 0x9b7b56, { y: 0.31, seg: 8 }); b.cyl(0.058, 0.062, 0.022, 0x9b7b56, { y: 0.012, seg: 8 }); b.torus(0.04, 0.009, 0x9b7b56, { y: 0.355, rs: 4, ts: 8 });
  return { main: b.build() };
}
/** a smooth black pebble with a little gold tree, a wavy line and an arrow on it */
function keepPebble() {
  const b = new GB(), G = 0xffd06a, o = { outline: false, glow: 0.6 };
  b.sphere(0.17, 0x2e2a33, { y: 0.09, sy: 0.55, sz: 0.82, ws: 14, hs: 8, colorFn: (x, y, z, nx, ny) => mix(0x232028, 0x5b5563, ny * 0.8) });
  const top = (x, z) => 0.092 + 0.0935 * Math.sqrt(Math.max(0, 1 - (x / 0.17) ** 2 - (z / 0.139) ** 2));
  const put = (w, d, x, z, ry, y = 0.004) => b.box(w, 0.008, d, G, { x, y: top(x, z) + y, z, ry, ...o });
  put(0.014, 0.05, -0.065, 0.0, 0); b.cyl(0.03, 0.03, 0.01, G, { x: -0.065, y: top(-0.065, -0.035) + 0.004, z: -0.035, seg: 7, ...o });
  for (let i = 0; i < 3; i++) put(0.034, 0.012, -0.018 + i * 0.028, i % 2 ? -0.012 : 0.004, i % 2 ? -0.5 : 0.5);
  put(0.013, 0.07, 0.085, -0.002, 0.3); put(0.013, 0.034, 0.07, -0.03, 1.1); put(0.013, 0.034, 0.09, -0.036, -0.5);
  return { main: b.build() };
}
/** a brass lamp hook on its plate, the plate grown into a crust of old coral */
function keepHook() {
  const b = new GB(), brass = (x, y, z, nx, ny) => mix(0x8a6530, 0xe8b85a, 0.55 + 0.45 * ny);
  for (let i = 0; i < 9; i++) { const a = i * 0.7, r = i ? 0.105 + 0.02 * Math.sin(i * 3) : 0; b.ico(i ? 0.05 + 0.014 * Math.sin(i * 5) : 0.1, 0, { x: Math.sin(a) * r, y: i ? 0.03 : 0.04, z: Math.cos(a) * r, sy: 0.75, detail: 0, jitter: 0.3, seed: i + 2, colorFn: (x, y) => mix(0xa8543f, 0xf09a84, y * 9) }); }
  b.box(0.075, 0.2, 0.02, 0, { y: 0.17, z: -0.02, colorFn: brass });
  for (const y of [0.13, 0.24]) b.sphere(0.012, 0x6e5530, { y, z: -0.006, ws: 5, hs: 4, outline: false });
  b.tube([[0, 0.2, 0], [0, 0.215, 0.07], [0, 0.16, 0.13], [0, 0.11, 0.15], [0, 0.115, 0.2], [0, 0.165, 0.215]], 0.016, 0, { tseg: 14, rs: 5, glow: 0.12, colorFn: brass });
  b.sphere(0.025, 0xe8b85a, { y: 0.175, z: 0.216, ws: 7, hs: 5 });
  return { main: b.build() };
}
export const KEEP_MODELS = { 'duskwick:k1': keepWick, 'duskwick:k2': keepLantern, 'duskwick:k3': keepPebble, 'duskwick:k4': keepHook };

// ---------------------------------------------------------------- the prizes held up
/** kind 'trim': a roll of ribbon in its colour; 'sticker': a round paper sticker with a scalloped white edge, in its land's (hex) */
export function prizeBuilt(kind, hex) {
  return once(`prize_${kind}_${hex}`, () => {
    const b = new GB(), pale = mix(hex, 0xffffff, 0.45);
    if (kind === 'trim') {
      b.torus(0.15, 0.062, 0, { y: 0.1, rs: 6, ts: 18, sz: 1.7, glow: 0.3, colorFn: (x, y) => (Math.sin(Math.atan2(y - 0.1, x) * 9) > 0.6 ? pale : hex) });
      b.box(0.34, 0.02, 0.16, hex, { x: 0.2, y: -0.09, rz: -0.28, glow: 0.3 });
      return b.build();
    }
    const s = new THREE.Shape(), n = 60;
    for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, r = 0.245 + 0.016 * Math.cos(a * 12); if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(r, 0); }
    b.add(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }), 0xffffff, { y: 0.1, z: -0.01, glow: 0.35 });
    for (const z of [0.012, -0.012]) {
      b.add(new THREE.CircleGeometry(0.205, 20), hex, { y: 0.1, z, ry: z < 0 ? Math.PI : 0, outline: false, glow: 0.3 });
      b.add(ribbon(0.13, 0.03), 0xffd98a, { y: 0.1, z: z * 1.4, ry: z < 0 ? Math.PI : 0, outline: false, glow: 0.6 });
    }
    return b.build();
  });
}
