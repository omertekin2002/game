// What a land's finds look like (S-086a; js/realms/isle-finds.js places them): code-built models in metres, standing on the origin, front toward +z.
//  lamplighterTrim   the brass corners and the spiral lock plate that make the shipped chest the Lamplighters' (js/props.js chestParts)
//  GATE_MODELS       what stands for the gates of tools still to come (W.gates; ART BRIEFs: systems.md#brief-gates):
//                    a tide stone, a hookbloom, a mound of soft earth
//  rockModel         the rock of W.rocks: the bank a Hollow's door is set in, the alcove behind a star door, a heap of coral round a chest, a bit of wall for a Lamp Log (S-086b). Their solids are
//                    js/world-const.js ROCK_SOLID: keep the two together
//  KEEP_MODELS       Duskwick's four keepsakes, by their ids (js/props.js secretModel)
//  acornModel, bedModel, lookModel   S-086b: a Sleeping Acorn (js/acorns-mod.js), what one lies in, the small things of W.curios with a `look`; their solids: world-const.js BED_SOLID, LOOK_SOLID
//  prizeBuilt        a hood trim and a Field Notes sticker held up (js/tool-run.js ITEM_MODELS)
// No assets.js here: the world worker loads this file through props.js.
import * as THREE from 'three';
import { GB } from './toon.js';
import { spiralPoints } from './spiral.js';
import { LOG_NICHE } from './props-kit.js';
import { WALL_NICHE } from './world-const.js';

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
/** a bit of the old terrace wall, three courses of dark stones 1.4 m tall, with a gap in the middle of the upper two for a Lamp Log's niche (S-086b: its foot at WALL_NICHE.y, its middle
 *  WALL_NICHE.z in front of the wall's, js/realms/isle-finds.js): the stones lie against its frame and none stands in it */
function wall(T) {
  const b = new GB(), rnd = (i) => { const h = Math.sin(i * 12.9898) * 43758.5453; return h - Math.floor(h); };
  b.box(1.6, 1.25, 0.18, mix(T.dark, 0x000000, 0.25), { y: 0.55, z: -0.13, outline: false });
  let k = 0;
  const g = LOG_NICHE.w / 2 - 0.04, y0 = WALL_NICHE.y, y1 = y0 + LOG_NICHE.h;   // (half the gap, its foot and its top)
  const course = (y, h, xs) => { for (let i = 0; i + 1 < xs.length; i++) { const [a, c] = [xs[i], xs[i + 1]]; k++; if (a === -g && c === g) continue; const e = (rnd(k) - 0.5) * 0.12, by = Math.abs(a) === g || Math.abs(c) === g;
    b.add(new THREE.BoxGeometry(c - a - 0.03 + (by ? 0 : e), h - 0.02, 0.66 + 0.1 * rnd(k + 9), 2, 2, 2), 0, { x: (a + c) / 2, y: y + h / 2 + (y > 0.8 && !by ? 0.05 * (rnd(k + 4) - 0.5) : 0), z: -0.02, ry: by ? 0 : e * 0.6, jitter: by ? 0.05 : 0.09, seed: k, colorFn: tone(T) }); } };
  course(-0.02, 0.5, [-0.95, -0.475, 0, 0.475, 0.95]); course(0.47, y0 - 0.44, [-0.42, 0.42]);
  course(0.47, 0.42, [-0.95, -0.42]); course(0.47, 0.42, [0.42, 0.95]); course(y0 + 0.03, 0.86 - y0, [-0.42, -g, g, 0.42]);
  course(0.88, 0.42, [-0.95, -0.5, -g, g, 0.5, 0.95]); course(y1 - 0.03, 0.22, [-0.36, 0.36]);
  stone(b, T, -1.02, 0.12, 0.12, 0.3, 0.34, 0.3, 21, 0); stone(b, T, 1.04, 0.06, -0.05, 0.26, 0.26, 0.28, 23, 0);
  for (const [x, z, r] of [[-0.55, 0.02, 0.24], [0.62, -0.08, 0.2]]) b.sphere(r, T.growth, { x, y: 1.3, z, sy: 0.32, ws: 7, hs: 3, t1: Math.PI / 2, outline: false });
  return b.build();
}
const ROCKS = { bank, alcove, heap, wall };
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
/** a painted part in white, its colours multiplied by `hex` */
function tinted(b, name, hex, paint) {
  if (!paint(b, name)) return false;
  const c = b.parts.at(-1).attributes.color;
  _a.setHex(hex);
  for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * _a.r, c.getY(i) * _a.g, c.getZ(i) * _a.b);
  return true;
}
/** kind 'trim': a roll of ribbon in its colour; 'sticker': a round paper sticker with a scalloped white edge, in its land's (hex). paint: js/props.js addPaintedPart, from whoever asks
 *  (this file is loaded by props.js and by the world's worker: importing it here would close a circle) */
export function prizeBuilt(kind, hex, paint = () => false) {
  return once(`prize_${kind}_${hex}`, () => {
    const b = new GB(), pale = mix(hex, 0xffffff, 0.45);
    if (kind === 'trim') {
      if (tinted(b, 'trim', hex, paint) && paint(b, 'trim_cream')) return b.build();
      b.torus(0.15, 0.062, 0, { y: 0.1, rs: 6, ts: 18, sz: 1.7, glow: 0.3, colorFn: (x, y) => (Math.sin(Math.atan2(y - 0.1, x) * 9) > 0.6 ? pale : hex) });
      b.box(0.34, 0.02, 0.16, hex, { x: 0.2, y: -0.09, rz: -0.28, glow: 0.3 });
      return b.build();
    }
    if (paint(b, 'sticker_edge') && paint(b, 'sticker_spiral')) {
      for (const z of [0.0125, -0.0125]) b.add(new THREE.CircleGeometry(0.205, 64), hex, { y: 0.1, z, ry: z < 0 ? Math.PI : 0, outline: false, glow: 0.3 });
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

// ---------------------------------------------------------------- S-086b: the Sleeping Acorns and what they lie in
/** a line over a face looking along +z, w wide, its points [x, y, z] */
function stroke(P, w) {
  const pos = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const [ax, ay, az] = P[i], [bx, by, bz] = P[i + 1], l = Math.hypot(bx - ax, by - ay) || 1, ox = (-(by - ay) / l) * w * 0.5, oy = ((bx - ax) / l) * w * 0.5;
    const q = [[ax + ox, ay + oy, az], [ax - ox, ay - oy, az], [bx + ox, by + oy, bz], [bx - ox, by - oy, bz]];
    pos.push(...q[0], ...q[1], ...q[2], ...q[1], ...q[3], ...q[2]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
/** col_acorn_sleeping: an acorn 0.25 m tall in its cap, a little to one side, its eyes shut (≤ 200 triangles) */
export const acornModel = () => once('acorn', () => {
  const b = new GB(), CAP = 0x7a5a3a, r = 0.092, y = 0.1, front = (x, v) => 0.004 + Math.sqrt(Math.max(0, r * r - x * x - ((v - y) / 1.08) ** 2)), ink = { outline: false };
  b.sphere(r, 0, { y, sy: 1.08, ws: 10, hs: 6, glow: 0.35, colorFn: (x, v, z, nx, ny) => mix(0xa8693a, 0xe2ab68, 0.35 + 0.4 * ny + 2.2 * (v - y) + 0.12) });
  b.sphere(r * 1.17, 0, { y: y + 0.028, sy: 0.92, t1: Math.PI / 2.05, ws: 10, hs: 3, glow: 0.2, colorFn: (x, v, z, nx, ny) => mix(0x5f4329, 0x9a7449, 0.25 + 0.6 * ny + 0.25 * Math.sin(x * 90) * Math.sin(z * 90)) });
  b.cyl(0.009, 0.016, 0.05, CAP, { x: 0.006, y: y + 0.145, rz: -0.25, seg: 4 });
  for (const s of [-1, 1]) {
    const cx = s * 0.036, P = [-1, -0.4, 0.4, 1].map((k) => { const x = cx + k * 0.019, v = y - 0.004 - 0.011 * (1 - k * k); return [x, v, front(x, v)]; });
    b.add(stroke(P, 0.008), 0x3a2a20, ink);
    const bx = s * 0.057, bv = y - 0.03;
    b.add(new THREE.CircleGeometry(0.013, 5), 0xf09a78, { x: bx, y: bv, z: front(bx, bv) - 0.002, ry: s * 0.65, glow: 0.4, ...ink });
  }
  b.add(stroke([[-0.009, y - 0.034, front(0.009, y - 0.034)], [0, y - 0.039, front(0, y - 0.039)], [0.009, y - 0.034, front(0.009, y - 0.034)]], 0.006), 0x3a2a20, ink);
  return b.build();
});
/** the stump of an old palm, its roots round the acorn that lies before it (at the origin) */
function bedStump() {
  const b = new GB(), bark = (x, y, z, nx, ny) => (ny > 0.8 ? 0xcaa06c : mix(0x5a3c28, 0xa87a4c, 0.35 + 0.3 * ny + 0.35 * (Math.sin(y * 42) > 0.2 ? 1 : 0)));
  b.cyl(0.235, 0.33, 0.66, 0, { y: 0.28, z: -0.62, rx: -0.08, seg: 9, colorFn: bark });
  for (const r of [0.07, 0.15]) b.add(new THREE.RingGeometry(r, r + 0.018, 9).rotateX(-Math.PI / 2 - 0.08), 0x9a6c42, { y: 0.614, z: -0.645, outline: false });
  for (const [a, l] of [[0.62, 0.62], [-0.62, 0.66], [1.5, 0.5], [-1.45, 0.52], [2.6, 0.42], [-2.5, 0.45]]) {   // (0: toward the acorn)
    const at = (d, y) => [Math.sin(a) * d, y, -0.62 + Math.cos(a) * d];
    b.tube([at(0.2, 0.2), at(0.36, 0.1), at(0.3 + l * 0.5, 0.05), at(0.3 + l, -0.05)], 0.055, 0, { tseg: 6, rs: 5, colorFn: bark });
  }
  for (const [x, z, s] of [[0.16, -0.42, 1], [-0.2, -0.36, 0.8]]) b.add(new THREE.ConeGeometry(0.02, 0.2 * s, 3), 0x5a9a58, { x, y: 0.08, z, rz: x, outline: false });
  return b.build();
}
/** warm black stones with a crack between them: the acorn lies in the mouth of it */
function bedStones() {
  const b = new GB(), T = TONES.dune;
  stone(b, T, -0.2, 0.16, -0.5, 0.36, 0.4, 0.32, 3); stone(b, T, 0.42, 0.1, -0.28, 0.24, 0.3, 0.24, 5); stone(b, T, -0.52, 0.05, -0.16, 0.16, 0.16, 0.16, 7, 0); stone(b, T, 0.18, 0.02, -0.62, 0.2, 0.2, 0.18, 9, 0);
  return b.build();
}
/** a planked box of coral flowers, the acorn asleep in the middle of them (the origin: 0.27 m over the planks) */
function bedFlowers() {
  const b = new GB(), top = -0.05, F = [0xff8f7a, 0xfff1e6, 0xffd98a, 0xff8f7a, 0xc9b6ec];
  b.box(1.2, 0.24, 0.36, 0, { y: top - 0.12, colorFn: (x, y, z, nx, ny) => mix(0x6d4e36, 0xb08a5e, 0.35 + 0.3 * ny + 0.25 * (Math.floor((x + 5) / 0.24) % 2)) });
  b.box(1.1, 0.02, 0.28, 0x4d3626, { y: top + 0.005, outline: false });
  for (let i = 0; i < 12; i++) {
    const x = (i < 6 ? -1 : 1) * (0.17 + (i % 6) * 0.068), z = i % 2 ? 0.07 : -0.08, h = 0.1 + 0.05 * ((i * 5) % 3);
    b.add(new THREE.ConeGeometry(0.035, h + 0.03, 3), i % 3 ? 0x5a9a58 : 0x3fa79a, { x, y: top + h / 2, z, outline: false });
    if (i % 3 !== 1) b.ico(0.052, F[i % 5], { x, y: top + h + 0.01, z, detail: 0, sy: 0.7, ry: i, glow: 0.12 });
  }
  return b.build();
}
const BEDS = { stump: bedStump, stones: bedStones, flowers: bedFlowers };
export const bedModel = (bed) => (Object.hasOwn(BEDS, bed) ? once('bed_' + bed, BEDS[bed]) : null);

// ---------------------------------------------------------------- S-086b: small things to look at (W.curios `look`)
/** a slab of rock leaning back, 0.6 m tall, and a drawing in chalk on its face: lines in the face's own frame (m, 0, 0 its middle) */
function chalkSlab(lines, w = 0.028) {
  const b = new GB(), lean = 0.5, T = TONES.riser, g = new THREE.BoxGeometry(1.24, 0.94, 0.26, 4, 3, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), c = Math.abs(x) > 0.5 && Math.abs(y) > 0.4 ? 0.8 : 1; p.setXYZ(i, x * c + 0.04 * Math.sin(y * 7), y * c + 0.045 * Math.sin(x * 5 + 1), z > 0 ? z : z * (1 + 0.3 * Math.sin(x * 4))); }
  b.add(g, 0, { y: 0.28, z: -0.06, rx: -lean, flat: true, colorFn: (x, y, z, nx, ny, nz) => (nz > 0.6 ? mix(0x5b4d4d, 0x7a6a66, 0.4 + 0.4 * Math.sin(x * 9 + y * 6)) : tone(T)(x, y, z, nx, ny)) });
  stone(b, T, -0.62, 0.02, 0.12, 0.2, 0.18, 0.17, 4, 0); stone(b, T, 0.58, 0.0, 0.2, 0.15, 0.13, 0.15, 8, 0);
  for (const P of lines) b.add(stroke(P.map(([x, y]) => [x, y, 0]), w).translate(0, 0, 0.137), 0xf4efe6, { y: 0.28, z: -0.06, rx: -lean, outline: false, glow: 0.3 });
  return b.build();
}
const arc = (cx, cy, rx, ry, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
/** a chalk moth holding a lantern, two wobbly lines of writing under it */
const chalkMoth = () => chalkSlab([
  arc(0, 0.12, 0.055, 0.12, 0, TAU, 10), ...[-1, 1].flatMap((s) => [arc(s * 0.19, 0.17, 0.15, 0.13, 0, TAU, 10), arc(s * 0.15, 0.03, 0.09, 0.08, 0, TAU, 8), [[s * 0.02, 0.24], [s * 0.06, 0.33], [s * 0.12, 0.36]]]),
  [[0.06, 0.02], [0.3, -0.03]], arc(0.31, -0.1, 0.055, 0.07, 0, TAU, 8),
  ...[-0.2, -0.3].map((y, k) => Array.from({ length: 17 }, (_, i) => [-0.42 + i * 0.045 + k * 0.03, y + (i % 2 ? 0.03 : -0.02) + 0.008 * Math.sin(i * 3)])),
]);
/** a big tree on a small island, and an arrow over the waves */
const chalkTree = () => chalkSlab([
  arc(-0.2, 0.16, 0.2, 0.17, -0.3, TAU - 0.9, 12), [[-0.23, 0.02], [-0.22, -0.14]], [[-0.16, 0.02], [-0.16, -0.14]], arc(-0.2, -0.2, 0.24, 0.07, 0.1, Math.PI - 0.1, 8),
  ...[-0.24, -0.33].map((y) => Array.from({ length: 13 }, (_, i) => [-0.44 + i * 0.05, y + (i % 2 ? 0.018 : -0.018)])),
  [[0.42, -0.18], [0.24, 0.14]], [[0.24, 0.04], [0.24, 0.14], [0.33, 0.09]],
]);
/** a flat rock with six shells on it in a row, the smallest first, and a pebble */
function shellRow() {
  const b = new GB(), T = TONES.riser, C = [0xff8f7a, 0xf2b45a, 0xe88fb4, 0xfff1e6, 0xff8f7a, 0xb79ae0];
  b.add(new THREE.CylinderGeometry(0.62, 0.72, 0.42, 9, 1), 0, { y: 0.1, sz: 0.58, jitter: 0.06, seed: 3, colorFn: tone(T) });
  let x = -0.5;
  C.forEach((c, i) => {   // fans lying on their backs, ribbed, the hinge away from who looks
    const r = 0.036 + i * 0.011, n = 5, s = new THREE.Shape(); x += r;
    s.moveTo(0, -r * 0.9);
    for (let k = 0; k <= n * 2; k++) { const a = Math.PI * (1.12 - (1.24 * k) / (n * 2)), q = r * (k % 2 ? 1.08 : 0.94); s.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    const g = new THREE.ExtrudeGeometry(s, { depth: r * 0.55, bevelEnabled: false }).rotateX(1.05).rotateY(Math.sin(i * 5) * 0.25);
    b.add(g, 0, { x, y: 0.335 + r * 0.3, z: 0.08, flat: true, glow: 0.1, outline: false, colorFn: (u, v, z) => mix(c, 0xffffff, Math.max(0, 0.45 - ((z - 0.08) / r) * 0.5) * 0.6 + (Math.sin((u - x) * (30 / r) * 0.6) > 0 ? 0.12 : 0)) });
    x += r + 0.034;
  });
  b.ico(0.045, 0x5f6470, { x: x + 0.05, y: 0.335, z: 0.08, detail: 0, sy: 0.7 });
  return b.build();
}
/** six flat stones, one on the other, and a leaf for a flag */
function stoneStack() {
  const b = new GB(), T = TONES.riser; let y = 0;
  [[0.3, 0.17], [0.25, 0.15], [0.21, 0.14], [0.16, 0.12], [0.125, 0.1], [0.085, 0.09]].forEach(([r, h], i) => { b.ico(1, 0, { x: 0.025 * Math.sin(i * 2.3), y: y + h * 0.42, z: 0.02 * Math.cos(i * 1.7), sx: r, sy: h * 0.62, sz: r * 0.9, ry: i * 1.1, detail: 1, jitter: 0.12, seed: i + 2, colorFn: tone(T) }); y += h; });
  b.cyl(0.008, 0.01, 0.3, 0x8a6545, { x: 0.03, y: y + 0.1, seg: 4, rz: -0.08 });
  const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.09, 0.09, 0.22, 0.02); s.quadraticCurveTo(0.1, -0.07, 0, 0);
  b.add(new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false, curveSegments: 4 }), 0x5fae5a, { x: 0.045, y: y + 0.2, z: -0.004 });
  return b.build();
}
/** a paper kite like a moth, stuck up a palm's trunk that leans toward +x (its axis 1.5 m up is the origin's): 2.75 m up, its string down to a small bow round the trunk */
function mothKite() {
  const b = new GB(), cx = 0.25, cy = 2.75, z = 0.3, paper = (g, c, o = {}) => b.add(g, c, { x: cx, y: cy, z, rz: 0.22, rx: -0.12, glow: 0.2, ...o });
  const shape = (P) => { const s = new THREE.Shape(); s.moveTo(...P[0]); for (const q of P.slice(1)) (q.length > 2 ? s.quadraticCurveTo(...q) : s.lineTo(...q)); return new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false, curveSegments: 5 }); };
  for (const s of [-1, 1]) {
    paper(shape([[0, 0.12], [s * 0.3, 0.52, s * 0.62, 0.4], [s * 0.66, 0.1, s * 0.36, 0.0], [0, -0.04]]), 0xf6ecd2);
    paper(shape([[0, 0.0], [s * 0.36, -0.02, s * 0.36, -0.22], [s * 0.2, -0.44, 0, -0.16]]), 0xd9c8ee);
    for (const f of [0.02, -0.006]) { paper(new THREE.CircleGeometry(0.085, 10), 0xf2b45a, { x: cx + s * 0.38, y: cy + 0.21 + s * 0.09, z: z + f, ry: f < 0 ? Math.PI : 0, outline: false }); paper(new THREE.CircleGeometry(0.04, 8), 0x5b4a7a, { x: cx + s * 0.38, y: cy + 0.21 + s * 0.09, z: z + f * 1.5, ry: f < 0 ? Math.PI : 0, outline: false }); }
    b.tube([[cx - 0.05 + s * 0.02, cy + 0.2, z + 0.02], [cx - 0.06 + s * 0.1, cy + 0.36, z + 0.04], [cx - 0.08 + s * 0.17, cy + 0.42, z + 0.02]], 0.009, 0x5b4a7a, { tseg: 4, rs: 3, outline: false });
  }
  b.cyl(0.03, 0.022, 0.42, 0x5b4a7a, { x: cx - 0.01, y: cy + 0.02, z: z + 0.012, rz: 0.22, seg: 5 });
  b.tube([[cx, cy - 0.16, z], [0.2, 2.2, 0.34], [0.06, 1.85, 0.3], [0, 1.52, 0.245]], 0.008, 0xf4ead8, { tseg: 9, rs: 3, outline: false });
  b.add(new THREE.TorusGeometry(0.235, 0.012, 4, 14).rotateX(Math.PI / 2).rotateZ(-0.3), 0xf4ead8, { y: 1.5, outline: false });
  for (const s of [-1, 1]) { b.torus(0.05, 0.011, 0xb55d4c, { x: s * 0.055, y: 1.52, z: 0.25, sy: 0.7, rs: 4, ts: 8, outline: false }); b.box(0.02, 0.13, 0.01, 0xb55d4c, { x: s * 0.03, y: 1.44, z: 0.255, rz: s * 0.35, outline: false }); }
  return b.build();
}
/** one shell on its back in a pool: a ribbed fan r across, the hinge at -z turned by `ry` */
function poolShell(b, c, x, z, r, ry) {
  const s = new THREE.Shape(), n = 6; s.moveTo(0, -r * 0.9);
  for (let k = 0; k <= n * 2; k++) { const a = Math.PI * (1.12 - (1.24 * k) / (n * 2)), q = r * (k % 2 ? 1.08 : 0.94); s.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  b.add(new THREE.ExtrudeGeometry(s, { depth: r * 0.4, bevelEnabled: false }), 0, { x, y: 0.05 + r * 0.25, z, rx: -1.1, ry, order: 'YXZ', flat: true, glow: 0.12, colorFn: (u, v, w, nx, ny) => mix(c, 0xffffff, 0.02 + 0.22 * Math.max(0, ny) * (Math.sin((u - x) * (34 / r) * 0.5) > 0 ? 1 : 0.35)) });
}
/** what lies in the tide pools (the origin: a pool's middle, on its water): a very small crab, up to its middle in it, its eyes shut */
function poolCrab() {
  const b = new GB(), C = 0xe8674f, D = 0xb8453a, L = 0xffb59a;
  stone(b, TONES.riser, 0, -0.03, -0.02, 0.24, 0.09, 0.19, 5, 0);   // (it sits on a stone)
  b.sphere(0.12, 0, { y: 0.115, sy: 0.62, sz: 0.8, ws: 9, hs: 5, colorFn: (x, y, z, nx, ny) => mix(D, C, 0.5 + 0.6 * ny) });
  b.sphere(0.075, L, { y: 0.09, z: 0.045, sy: 0.55, sz: 0.8, ws: 7, hs: 4, outline: false });
  for (const s of [-1, 1]) {
    b.cyl(0.011, 0.013, 0.06, C, { x: s * 0.042, y: 0.2, z: 0.05, seg: 5, rz: -s * 0.12 });
    b.sphere(0.03, C, { x: s * 0.046, y: 0.235, z: 0.055, ws: 7, hs: 5 });
    b.tube([[-0.018, 0.004, 0], [0, -0.01, 0.005], [0.018, 0.004, 0]].map(([x, y, z]) => [s * 0.046 + x, 0.235 + y, 0.086 + z]), 0.006, 0x3d2f22, { tseg: 3, rs: 3, outline: false });   // shut
    b.tube([[s * 0.1, 0.1, 0.03], [s * 0.165, 0.12, 0.07], [s * 0.15, 0.11, 0.12]], 0.018, C, { tseg: 3, rs: 4 });
    b.sphere(0.045, C, { x: s * 0.135, y: 0.115, z: 0.14, sy: 0.75, sz: 1.15, ws: 7, hs: 5 });
    b.add(new THREE.ConeGeometry(0.014, 0.05, 4).rotateX(Math.PI / 2), L, { x: s * 0.12, y: 0.12, z: 0.2, outline: false });
    for (let k = 0; k < 3; k++) b.tube([[s * 0.09, 0.1, 0.01 - k * 0.04], [s * (0.18 + 0.01 * k), 0.12, -0.01 - k * 0.05], [s * (0.225 - 0.012 * k), 0.02, -0.02 - k * 0.06]], 0.011, D, { tseg: 3, rs: 3 });
  }
  b.tube([[-0.028, 0.118, 0.088], [0, 0.106, 0.098], [0.028, 0.118, 0.088]], 0.0045, 0x3d2f22, { tseg: 5, rs: 3, outline: false });
  return b.build();
}
/** three pink shells, a blue pebble, and a shrimp holding very still */
function poolShells() {
  const b = new GB();
  b.add(new THREE.CylinderGeometry(0.4, 0.46, 0.1, 9, 1), 0, { y: 0.0, sz: 0.66, jitter: 0.05, seed: 7, colorFn: tone(TONES.riser) });   // (the flat stone they lie on, just out of the water)
  poolShell(b, 0xec5f8a, -0.21, 0.06, 0.08, 0.5); poolShell(b, 0xf27fa2, -0.05, 0.12, 0.066, -0.3); poolShell(b, 0xec5f8a, -0.12, -0.1, 0.056, 0.1);
  b.ico(0.055, 0x4f7fd0, { x: 0.1, y: 0.075, z: 0.12, detail: 1, sy: 0.7, sx: 1.15 });
  const P = [[0.29, 0.105, 0.05], [0.24, 0.13, 0.0], [0.17, 0.13, -0.04], [0.11, 0.1, -0.05], [0.07, 0.072, -0.03]], S = 0xffa98c;   // (head at +x)
  P.forEach(([x, y, z], i) => b.sphere([0.03, 0.033, 0.03, 0.025, 0.018][i], i % 2 ? 0xffc7b0 : S, { x, y, z, ws: 6, hs: 4 }));
  for (const s of [-1, 1]) {
    b.tube([[0.31, 0.115, 0.055], [0.36, 0.17, 0.08 + s * 0.03], [0.4, 0.15, 0.1 + s * 0.07]], 0.0045, 0xe8674f, { tseg: 6, rs: 3, outline: false });
    b.sphere(0.009, 0x3d2f22, { x: 0.305, y: 0.122, z: 0.05 + s * 0.022, ws: 5, hs: 4, outline: false });
    b.add(new THREE.ConeGeometry(0.018, 0.05, 3), 0xe8674f, { x: 0.045, y: 0.065, z: -0.015 + s * 0.016, rz: Math.PI / 2 + 0.2, ry: s * 0.4, outline: false });
  }
  for (let k = 0; k < 4; k++) b.cyl(0.0045, 0.0045, 0.06, 0xe8674f, { x: 0.13 + k * 0.045, y: 0.08, z: -0.02 + k * 0.012, seg: 3, outline: false });
  return b.build();
}
/** a starfish the colour of a sunset, its five arms laid over a stone (each a ridge with a slope to either side) */
function poolStar() {
  const b = new GB(), top = 0.15, h = (r) => top * Math.sqrt(Math.max(0, 1 - (r / 0.31) ** 2)) + 0.012, P = [], rows = [[0.035, 0.05], [0.1, 0.05], [0.16, 0.036], [0.21, 0.022], [0.245, 0.004]];
  b.ico(1, 0, { y: 0, sx: 0.3, sy: top, sz: 0.3, detail: 1, colorFn: tone(TONES.riser) });
  for (let i = 0; i < 5; i++) {
    const a = 0.3 + (i / 5) * TAU, at = (r, u, up) => { const q = a + r * 0.7, x = Math.sin(q) * r + Math.cos(q) * u, z = Math.cos(q) * r - Math.sin(q) * u; return [x, h(Math.hypot(x, z)) + up, z]; };
    const S = rows.map(([r, w]) => [at(r, -w, 0.004), at(r, 0, 0.018 + w * 0.5), at(r, w, 0.004)]);
    for (let k = 0; k + 1 < S.length; k++) for (const s of [0, 1]) P.push(...S[k][s], ...S[k + 1][s], ...S[k + 1][s + 1], ...S[k][s], ...S[k + 1][s + 1], ...S[k][s + 1]);
    P.push(0, h(0) + 0.046, 0, ...S[0][0], ...S[0][1], 0, h(0) + 0.046, 0, ...S[0][1], ...S[0][2]);
    for (const r of [0.06, 0.11, 0.16]) { const [x, y, z] = at(r, 0, 0.04); b.sphere(0.009, 0xfff1c8, { x, y, z, ws: 4, hs: 2, outline: false, glow: 0.2 }); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  b.add(g, 0, { flat: true, glow: 0.14, colorFn: (x, y, z) => mix(0xff5f5a, 0xffc04a, Math.hypot(x, z) / 0.24) });
  return b.build();
}
const LOOKS = { pool_crab: poolCrab, pool_shells: poolShells, pool_star: poolStar, chalk_moth: chalkMoth, chalk_tree: chalkTree, shell_row: shellRow, stone_stack: stoneStack, moth_kite: mothKite };
/** curio `look` → its model */
export const lookModel = (look) => (Object.hasOwn(LOOKS, look) ? once('look_' + look, LOOKS[look]) : null);
export const LOOK_KEYS = Object.keys(LOOKS);
