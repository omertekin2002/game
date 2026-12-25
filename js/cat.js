// The cat rig family (docs/roadmap/bible/cast.md "Rig families", #miso, #kinako): Miso as she is built when her model is missing, and her twin Kinako (S-092). js/models.js
// builds a rig from catParts(look); js/npcs.js moves it.
//  `look`: a js/content/looks.js record. eyes 'shut' (happy arcs) | 'open' (big and bright, with a laughing mouth and a cream muzzle); head (1): how big the head is, about the neck; ears 'cone' | 'big' (soft
//   leaves with tufts in them); tail (0.05): its half thickness, over 0.05 with a round tip and clean bands; h: how tall he stands, ears and cap and all (without it: as built).
//   acc: 'apron', 'bandana' (Miso's); 'waistcoat' (open in front, gold along its edges), 'pins' (badges on it), 'neckerchief', 'captainCap' (a gold star on it, no letter: steps/M09-M12.md R26),
//   'spoon' (held up in the right paw, the arm built raised: what `show` in js/npcs.js lifts to the light).
//   pal: fur, stripes, muzzle, shirt (the body and the sleeves; the fur's own without it), and where they are worn apron, button, bandana, waistcoat, trim, neckerchief, cap, badge, pins, spoon.
//  MISO is the shipped cat (npcDef('miso')): her geometry is what it was, to the last bit (tests/bazaar.test.js). Nodes: body > head, armL, armR.
import * as THREE from 'three';
import { GB } from './toon.js';
import { TAU, clamp, lerp } from './util.js';

const INK = 0x2a1a12;
const c1 = new THREE.Color(), c2 = new THREE.Color();
const mix = (a, b, k) => c1.set(a).lerp(c2.set(b), clamp(k, 0, 1)).getHex();

/** the shipped shopkeeper. No row of NPC_LOOKS: in play she is her painted model */
export const MISO = {
  rig: 'cat', eyes: 'shut', acc: ['apron', 'bandana'],
  pal: { fur: '#f5a050', stripes: '#d9783a', muzzle: '#fff0d8', shirt: '#fff0d8', apron: '#6f8f3a', button: '#f5c040', bandana: '#fff3e0' },
};

/** the head's middle and half axes; the neck it turns and grows about; the bell of the body (radius, height) */
const HY = 0.7, HX = 0.27, HH = 0.22, HZ = 0.25, NECK = 0.5, BELL = [[0, 0.05], [0.24, 0.05], [0.25, 0.2], [0.2, 0.45], [0, 0.5]];
const bellR = (y) => (y < 0.2 ? lerp(0.24, 0.25, (y - 0.05) / 0.15) : lerp(0.25, 0.2, (y - 0.2) / 0.25));

/** a sheet at(u, v) → [x, y, z] of nu × nv, seen from the side its u × v faces */
function sheet(nu, nv, at) {
  const pos = [], idx = [], g = new THREE.BufferGeometry();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = j * (nu + 1) + i, q = p + 1, r = p + nu + 1, s = r + 1; idx.push(p, q, r, q, s, r); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** a point on the head at bearing a (from his nose to his left) and height e (rad), `off` m proud of it */
const onHead = (a, e, off) => [(HX + off) * Math.cos(e) * Math.sin(a), HY + (HH + off) * Math.sin(e), (HZ + off) * Math.cos(e) * Math.cos(a)];
/** a stripe painted on the head: from bearing and height p to q, `w` rad wide at its middle and pointed at q */
function stripe(b, p, q, w, color) {
  const da = q[0] - p[0], de = q[1] - p[1], l = Math.hypot(da, de), na = -de / l, ne = da / l;
  b.add(sheet(5, 1, (u, v) => { const k = w * (u < 0.3 ? lerp(0.62, 1, u / 0.3) : Math.cos((u - 0.3) / 0.7 * Math.PI / 2) ** 0.8) * (v - 0.5); return onHead(p[0] + da * u + na * k, p[1] + de * u + ne * k, 0.0075); }), color, { outline: false });
}
/** a flat star of radius r, `t` m thick */
function star(b, r, t, color, o) {
  const s = new THREE.Shape();
  for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU + Math.PI / 2, k = i % 2 ? r * 0.5 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); }
  b.shape(s, t, color, { bevel: t * 0.4, outline: false, ...o });
}

/** → the parts of a rig for buildRig (js/models.js): [{ name, parent, pivot, b }] */
export function catParts(look) { const it = catSteps(look); for (;;) { const r = it.next(); if (r.done) return r.value; } }
/** S-087b: the same in a few parts, for whoever makes him between two frames (js/models.js npcSteps) */
catParts.steps = catSteps;
function* catSteps(look) {
  const hex = (c) => new THREE.Color(c).getHex(), P = Object.fromEntries(Object.entries(look.pal).map(([k, c]) => [k, Array.isArray(c) ? c.map(hex) : hex(c)])), wears = (x) => look.acc.includes(x), open = look.eyes === 'open';
  // (under this sun and tone mapping the card's sand pales to grey, and the kerchief to mint: both are laid a step deeper, as Duskwick's planks are)
  if (open) { P.fur = mix(P.fur, 0xe09a48, 0.6); P.stripes = mix(P.stripes, 0x8a4a1c, 0.5); if (P.neckerchief != null) P.neckerchief = mix(P.neckerchief, 0x0e7a78, 0.5); }
  const body = new GB(), head = new GB(), armL = new GB(), armR = new GB(), LO = mix(P.fur, P.stripes, 0.55), shirt = P.shirt ?? P.fur;
  const fur = (y0, y1) => ({ colorFn: (x, y) => mix(LO, P.fur, (y - y0) / (y1 - y0)) });   // (softly darker below)
  // ---- the body on two feet, and the tail round to his left
  body.lathe(BELL, shirt, { seg: 16, ...(P.shirt == null ? fur(0.03, 0.3) : null) });
  if (open) body.add(sheet(8, 4, (u, v) => { const y = lerp(0.075, 0.46, v), a = (u - 0.5) * 1.5 * Math.sin(Math.PI * clamp(0.14 + v * 0.7, 0, 1)) ** 0.7, q = bellR(y) + 0.006; return [Math.sin(a) * q, y, Math.cos(a) * q]; }), P.muzzle, { outline: false });   // a pale belly
  if (wears('apron')) {
    body.lathe([[0, 0.06], [0.255, 0.06], [0.26, 0.2], [0.22, 0.36], [0, 0.37]], P.apron, { seg: 16, sz: 0.85 });
    body.sphere(0.06, P.button, { x: 0.1, y: 0.2, z: 0.2, ws: 8, hs: 6, glow: 0.15 });
  }
  if (open) for (const sd of [-1, 1]) body.sphere(0.088, 0, { x: sd * 0.118, y: 0.04, z: 0.155, sy: 0.62, sz: 1.3, ry: sd * 0.18, ws: 9, hs: 6, colorFn: (x, y, z) => mix(P.fur, P.muzzle, (z - 0.17) / 0.05) });
  else for (const sd of [-1, 1]) body.sphere(0.08, P.fur, { x: sd * 0.12, y: 0.05, z: 0.08, sy: 0.6, sz: 1.3, ws: 10, hs: 6 });
  if (look.tail > 0.05) {
    const line = [[0.02, 0.13, -0.19], [0.15, 0.13, -0.34], [0.33, 0.24, -0.38], [0.38, 0.44, -0.33], [0.33, 0.6, -0.28]], n = 16, seg = (i) => Math.min(n - 1, i) % 4 >= 2;
    body.tube(line, look.tail, 0, { tseg: n, rs: 6 });
    // bands with clean edges: a colour to each ring of the tube, whose corners come ring by ring (6 to a face)
    const g = body.parts.at(-1), c = g.attributes.color, C = new THREE.Color();
    for (let i = 0; i < c.count; i++) { C.set(seg(Math.floor(i / 6 / 6) % n) ? P.stripes : P.fur); c.setXYZ(i, C.r, C.g, C.b); }
    body.sphere(look.tail * 1.04, mix(P.fur, P.muzzle, 0.45), { x: 0.325, y: 0.615, z: -0.277, ws: 8, hs: 6 });
  } else body.tube([[0, 0.15, -0.2], [0.12, 0.2, -0.35], [0.22, 0.45, -0.32], [0.18, 0.62, -0.25]], 0.05, 0, { tseg: 16, rs: 6, colorFn: (x, y) => (Math.floor(y * 14) % 2 ? P.fur : P.stripes) });

  if (wears('waistcoat')) {
    // a shell round the body, open a hand's breadth in front and flared at the hem, gold along every edge
    const GAP = 0.2, r = (y) => bellR(y) + 0.022 + 0.032 * clamp((0.26 - y) / 0.1, 0, 1), rows = [0.155, 0.23, 0.31, 0.4, 0.468], deep = mix(P.waistcoat, 0x1c1030, 0.38), lit = mix(P.waistcoat, 0xc9a6f0, 0.16), edge = (y) => GAP + (y > 0.33 ? (y - 0.33) * 2.6 : (0.33 - y) * 1.1);
    const at = (u, y, off = 0) => { const e = edge(y), a = lerp(e, TAU - e, u); return [Math.sin(a) * (r(y) + off), y - 0.018 * Math.cos(a) * (y < 0.2 ? 1 : 0), Math.cos(a) * (r(y) + off)]; };
    const N = 18, yv = (v) => { const k = v * (rows.length - 1), i = Math.min(rows.length - 2, Math.floor(k)); return lerp(rows[i], rows[i + 1], k - i); };
    body.add(sheet(N, 4, (u, v) => at(u, yv(v))), 0, { colorFn: (x, y) => mix(deep, lit, (y - 0.1) / 0.34) });
    body.add(sheet(N, 1, (u, v) => at(1 - u, lerp(rows[0], 0.22, v), -0.012)), deep, { outline: false });   // its lining at the hem
    const trim = mix(P.trim, 0xb86a18, 0.16), T = 0.0145;
    body.tube(Array.from({ length: 13 }, (_, i) => at(i / 12, rows[0], 0.002)), T, trim, { tseg: 22, rs: 4 });
    for (const u of [0, 1]) body.tube([0, 1, 2, 3, 4].map((i) => at(u, rows[i], 0.004)), T, trim, { tseg: 6, rs: 4, outline: false });
    for (const [y, sd] of [[0.225, -1], [0.295, -1]]) { const a = sd * (edge(y) + 0.13); body.sphere(0.021, trim, { x: Math.sin(a) * (r(y) + 0.006), y, z: Math.cos(a) * (r(y) + 0.006), sz: 0.7, ws: 6, hs: 4, glow: 0.12, outline: false }); }
    if (wears('pins')) {
      // from far and wide: a star, a mushroom, a clover, a paw, a rosette, a little boat, each on a gold round
      const [coral, aqua, gold] = P.pins, WHITE = 0xfff6e4;
      const pin = (a, y, size, draw) => {
        const q = new GB(), R = r(y) + 0.01;
        q.cyl(size, size, 0.012, mix(gold, 0xb87818, 0.25), { rx: Math.PI / 2, seg: 9, outline: false }); draw(q, size);
        body.merge(q, { x: Math.sin(a) * R, y, z: Math.cos(a) * R, ry: a });
      };
      const dot = (q, x, y, rad, c, z = 0.008) => q.sphere(rad, c, { x, y, z, sz: 0.35, ws: 6, hs: 2, rx: Math.PI / 2, sy: 0.3, sz: 1, t1: Math.PI / 2, outline: false });
      pin(0.62, 0.375, 0.031, (q, s) => { dot(q, 0, 0, s * 0.82, coral); for (const [x, y] of [[-0.45, 0.42], [0, 0.6], [0.45, 0.42]]) dot(q, x * s, y * s, s * 0.2, WHITE, 0.016); dot(q, 0, -s * 0.2, s * 0.34, WHITE, 0.016); });   // a paw
      pin(1.0, 0.28, 0.034, (q, s) => { dot(q, 0, 0, s * 0.82, aqua); q.box(s * 1.05, s * 0.3, 0.008, WHITE, { y: -s * 0.32, z: 0.017, outline: false }); q.cone(s * 0.4, s * 0.8, WHITE, { x: s * 0.06, y: s * 0.24, z: 0.015, seg: 3, sz: 0.2, outline: false }); });   // a boat
      pin(0.66, 0.225, 0.027, (q, s) => dot(q, 0, 0, s * 0.8, gold));
      pin(-0.78, 0.38, 0.03, (q, s) => star(q, s * 0.95, 0.012, WHITE, { z: 0.012 }));   // a star
      pin(-0.98, 0.275, 0.035, (q, s) => { dot(q, 0, s * 0.15, s * 0.72, coral); q.box(s * 0.42, s * 0.55, 0.01, WHITE, { y: -s * 0.42, z: 0.015, outline: false }); for (const x of [-0.35, 0.3]) dot(q, x * s, s * 0.3, s * 0.17, WHITE, 0.019); });   // a mushroom
      pin(-1.42, 0.35, 0.028, (q, s) => { for (const a of [0, 1, 2]) dot(q, Math.sin(a / 3 * TAU) * s * 0.42, Math.cos(a / 3 * TAU) * s * 0.42, s * 0.44, aqua); });   // a clover
      pin(1.42, 0.38, 0.026, (q, s) => dot(q, 0, 0, s * 0.8, coral));
    }
  }
  if (wears('neckerchief')) {
    const K = P.neckerchief, lo = mix(K, 0x123a44, 0.35), hi = mix(K, 0xa8f0e0, 0.12), col = { colorFn: (x, y, z, nx, ny) => mix(lo, hi, ny * 0.5 + 0.5) };
    body.torus(0.176, 0.046, 0, { y: 0.475, rx: Math.PI / 2, ts: 14, rs: 5, ...col });
    body.sphere(0.047, 0, { y: 0.452, z: 0.222, sy: 0.92, ws: 7, hs: 5, ...col });
    for (const sd of [-1, 1]) body.cone(0.055, 0.15, 0, { x: sd * 0.05, y: 0.375, z: 0.243, rz: Math.PI + sd * 0.42, rx: -0.1, sz: 0.36, seg: 7, ...col });
  }

  yield;
  // ---- the head
  const plain = (x, y, z) => (z < 0.1 && Math.abs(x) < 0.12 && y > 0.78 && Math.floor(x * 30 + 10) % 2 ? P.stripes : P.fur);
  head.sphere(0.25, 0, { y: HY, sy: 0.88, sx: 1.08, ws: open ? 16 : 20, hs: open ? 11 : 14, colorFn: open ? (x, y) => mix(mix(P.fur, P.muzzle, 0.75), P.fur, (y - 0.52) / 0.1) : plain });
  if (open) for (const sd of [-1, 1]) head.sphere(0.115, P.muzzle, { x: sd * 0.066, y: 0.607, z: 0.142, sy: 0.7, sz: 0.93, ws: 10, hs: 7, outline: false });
  else head.sphere(0.13, P.muzzle, { y: 0.63, z: 0.13, sy: 0.6, sz: 0.7, outline: false });
  if (look.ears === 'big') for (const sd of [-1, 1]) {
    // a soft leaf bowed to the front, pink inside, two pale tufts at its root
    const o = { x: sd * 0.172, y: 0.915, z: -0.005, rz: -sd * 0.36, ry: sd * 0.2, order: 'ZXY' }, ear = (w, h, z, c, up = 0) => new GB().add(new THREE.SphereGeometry(1, 8, 6).applyMatrix4(new THREE.Matrix4().makeScale(w, h, z)), c).parts.map((g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getY(i) / h, n = k > 0 ? 1 - 0.62 * k ** 1.6 : 1; p.setX(i, p.getX(i) * n); p.setY(i, p.getY(i) + up); } g.computeVertexNormals(); return g; })[0];
    head.add(ear(0.102, 0.165, 0.045, P.fur), 0, { ...o, colorFn: (x, y) => mix(P.fur, P.stripes, (y - 0.97) / 0.12) });
    head.add(ear(0.07, 0.122, 0.034, 0xffa9a6, 0.0), 0xffa9a6, { ...o, z: 0.02, outline: false });
    for (const [dx, a] of [[-0.022, 0.24], [0.022, -0.2]]) head.cone(0.026, 0.1, P.muzzle, { x: sd * 0.156 + dx, y: 0.878, z: 0.052, rz: a - sd * 0.3, sz: 0.4, seg: 5, outline: false });
  }
  for (const sd of [-1, 1]) {
    if (look.ears !== 'big') {
      head.cone(0.1, 0.17, P.fur, { x: sd * 0.16, y: 0.92, rz: -sd * 0.35, seg: 8 });
      head.cone(0.06, 0.11, 0xffb8c0, { x: sd * 0.155, y: 0.91, z: 0.03, rz: -sd * 0.35, seg: 8, sz: 0.4, outline: false });
    }
    if (open) for (let k = 0; k < 2; k++) head.tube([[sd * 0.15, 0.632 - k * 0.032, 0.222], [sd * 0.215, 0.642 - k * 0.044, 0.205], [sd * 0.282, 0.636 - k * 0.062, 0.17]], 0.0042, 0x5a3420, { tseg: 4, rs: 3, outline: false });
    else for (let k = 0; k < 2; k++) head.box(0.12, 0.008, 0.008, INK, { x: sd * 0.24, y: 0.63 - k * 0.03, z: 0.18, rz: sd * (0.15 - k * 0.25), outline: false });
  }
  yield;
  if (open) {
    // wide awake and shining: a rim of ink that is heavier above, a sliver of white, a big brown round, black, and two lights in each
    for (const sd of [-1, 1]) {
      // (rounds a few millimetres thick, one on the other)
      const a = 0.4, disc = (r, color, off, up, out, o = {}) => { const e = 0.09 + up, q = onHead(sd * a + sd * out, e, off); head.sphere(r, color, { x: q[0], y: q[1], z: q[2], ry: sd * a * 0.85, rx: Math.PI / 2 - 0.1, order: 'YXZ', sy: 0.008 / r, sz: 1.22, ws: 14, hs: 2, t1: Math.PI / 2, outline: false, ...o }); };
      disc(0.0575, INK, -0.002, 0.016, 0.004); disc(0.052, 0xfffaf0, 0.002, 0, 0);
      disc(0.0455, 0x7a3f28, 0.0055, 0.012, -0.02, { sz: 1.24 }); disc(0.033, 0x26120c, 0.009, 0.03, -0.02, { ws: 12 });
      disc(0.0165, 0xffffff, 0.0125, 0.115, sd * -0.07, { sz: 1.05, glow: 1, ws: 8 }); disc(0.009, 0xffffff, 0.0125, -0.08, sd * 0.035, { sz: 1, glow: 1, ws: 7 });
    }
    // laughing: the mouth wide open under a cat's lip
    head.sphere(0.084, 0x8f3028, { y: 0.589, z: 0.206, sy: 1.12, sz: 0.62, t0: Math.PI / 2, t1: Math.PI / 2, ws: 10, hs: 5, rx: -0.16, outline: false });
    head.sphere(0.05, 0xff8f86, { y: 0.535, z: 0.23, sy: 0.62, sz: 0.62, ws: 9, hs: 6, outline: false });
    for (const sd of [-1, 1]) head.torus(0.041, 0.0058, 0x4a2414, { x: sd * 0.041, y: 0.603, z: 0.2505, arc: Math.PI, rz: Math.PI, ry: sd * 0.2, sy: 0.36, ts: 7, rs: 3, outline: false });
    head.sphere(0.023, 0xf0787e, { y: 0.647, z: 0.254, sx: 1.25, sy: 0.8, ws: 7, hs: 5, outline: false });
    // tabby: three stripes down the brow, two on each cheek, two over the back of the head
    for (const [a, l] of [[-0.3, 0.3], [0, 0.42], [0.3, 0.3]]) stripe(head, [a * 1.12, 0.9], [a * 0.95, 0.9 - l], 0.15, P.stripes);
    for (const sd of [-1, 1]) for (const [e, l] of [[0.14, 0.62], [-0.18, 0.56]]) stripe(head, [sd * 1.62, e + 0.05], [sd * (1.62 - l), e], 0.16, P.stripes);
    for (const e of [0.62, 0.2, -0.2]) for (const sd of [-1, 1]) stripe(head, [sd * (Math.PI - 0.02), e], [sd * (Math.PI - 0.85), e + 0.12], 0.17, P.stripes);
  } else for (const sd of [-1, 1]) head.torus(0.035, 0.011, INK, { x: sd * 0.085, y: 0.7, z: 0.235, arc: Math.PI, ts: 8, rs: 4, outline: false });   // happy closed eyes ^^
  if (open) for (const sd of [-1, 1]) { const q = onHead(sd * 0.72, -0.2, -0.008); head.sphere(0.044, 0xff9d92, { x: q[0], y: q[1], z: q[2], ry: sd * 0.72, sz: 0.3, sy: 0.62, ws: 7, hs: 4, outline: false }); }
  else {
    for (const sd of [-1, 1]) head.sphere(0.04, 0xff9f9f, { x: sd * 0.15, y: 0.64, z: 0.21, sz: 0.3, sy: 0.6, ws: 8, hs: 5, outline: false });
    head.sphere(0.022, 0xff8a9a, { y: 0.655, z: 0.255, ws: 8, hs: 6, outline: false });
    head.torus(0.035, 0.01, INK, { y: 0.61, z: 0.245, arc: Math.PI, rz: Math.PI, ts: 8, rs: 4, outline: false });
  }
  if (wears('bandana')) {
    head.sphere(0.255, P.bandana, { y: 0.74, sy: 0.88, sx: 1.09, t1: Math.PI * 0.32, ws: 20, hs: 6, rx: -0.25 });
    head.sphere(0.06, P.bandana, { x: 0.25, y: 0.75, z: -0.08, sx: 1.4, sy: 0.7, ws: 8, hs: 6 });
  }
  if (wears('captainCap')) {
    // small, soft and a little to one side: a band, a crown wider than it, a peak, a gold cord with two buttons, and the star
    const q = new GB(), lo = mix(P.cap, 0x0c0814, 0.3), hi = mix(P.cap, 0x9a86d8, 0.24), trim = mix(P.trim, 0xb86a18, 0.16), col = { colorFn: (x, y, z, nx, ny) => mix(lo, hi, ny * 0.5 + 0.5) };
    q.lathe([[0.128, -0.02], [0.13, 0.045], [0.165, 0.085], [0.158, 0.116], [0.09, 0.142], [0.001, 0.146]], 0, { seg: 14, ...col });
    q.add(sheet(8, 2, (u, v) => { const a = lerp(-1.12, 1.12, u), k = Math.cos(a / 1.12 * Math.PI / 2); return [Math.sin(a) * (0.126 + 0.012 * v), 0.012 - 0.036 * v * v * (0.5 + 0.5 * k), Math.cos(a) * 0.126 + 0.115 * v * k ** 0.6]; }), 0, { colorFn: () => mix(P.cap, 0x9a86d8, 0.1) });
    q.add(sheet(8, 1, (u, v) => { const a = lerp(1.12, -1.12, u), k = Math.cos(a / 1.12 * Math.PI / 2); return [Math.sin(a) * (0.126 + 0.012 * v), 0.0 - 0.03 * v * (0.5 + 0.5 * k), Math.cos(a) * 0.126 + 0.115 * v * k ** 0.6]; }), lo, { outline: false });
    q.tube(Array.from({ length: 9 }, (_, i) => { const a = lerp(-1.3, 1.3, i / 8); return [Math.sin(a) * 0.137, 0.026, Math.cos(a) * 0.137]; }), 0.0105, trim, { tseg: 10, rs: 4, outline: false });
    for (const sd of [-1, 1]) q.sphere(0.019, trim, { x: sd * 0.134, y: 0.026, z: 0.036, ws: 7, hs: 5, outline: false });
    star(q, 0.044, 0.014, P.badge, { y: 0.084, z: 0.162, rx: -0.42, glow: 0.2 });
    head.merge(q, { x: 0.025, y: 0.905, z: -0.002, rx: -0.16, rz: -0.15, s: 0.88 });
  }
  if ((look.head ?? 1) !== 1) for (const g of head.parts) { const k = look.head; g.translate(0, -NECK, 0).scale(k, k, k).translate(0, NECK, 0); }

  yield;
  // ---- the arms
  for (const [b, sd] of [[armL, 1], [armR, -1]]) {
    if (sd < 0 && wears('spoon')) {
      // held up beside his cheek: a sleeve of fur, a pale paw, and the spoon
      b.capsule(0.055, 0.12, P.fur, { x: -0.262, y: 0.385, z: 0.05, rz: 0.92, rx: -0.2, seg: 8 });
      b.capsule(0.05, 0.09, P.fur, { x: -0.352, y: 0.46, z: 0.1, rz: 0.2, rx: 0.12, seg: 8 });
      b.sphere(0.064, P.muzzle, { x: -0.374, y: 0.55, z: 0.118, sy: 1.02, ws: 9, hs: 6 });
      const S = P.spoon, col = { colorFn: (x, y, z, nx, ny, nz) => mix(mix(S, 0x9a5208, 0.6), mix(S, 0xf0b030, 0.5), (ny * 0.7 - nx * 0.5) * 0.5 + 0.5) }, q = new GB();
      q.cyl(0.013, 0.019, 0.24, 0, { y: 0.06, seg: 6, ...col });
      q.sphere(0.024, 0, { y: -0.062, ws: 6, hs: 4, ...col });
      q.sphere(0.066, 0, { y: 0.232, sy: 1.28, sz: 0.36, ws: 10, hs: 6, ...col });
      q.sphere(0.05, mix(S, 0xc87810, 0.55), { y: 0.232, z: 0.015, sy: 1.28, sz: 0.22, ws: 10, hs: 4, outline: false });
      q.sphere(0.017, 0xfffbe8, { x: -0.018, y: 0.262, z: 0.026, sy: 1.5, sz: 0.3, rz: -0.3, ws: 6, hs: 4, glow: 0.7, outline: false });
      b.merge(q, { x: -0.386, y: 0.555, z: 0.162, rz: 0.24, rx: 0.06 });
      continue;
    }
    if (open) { b.capsule(0.052, 0.1, P.fur, { x: sd * 0.272, y: 0.35, z: 0.015, rz: sd * 0.62, seg: 8 }); b.sphere(0.06, P.muzzle, { x: sd * 0.332, y: 0.262, z: 0.03, ws: 9, hs: 6 }); continue; }
    b.capsule(0.05, 0.1, shirt, { x: sd * 0.25, y: 0.33, rz: sd * 0.4 });
    b.sphere(0.055, P.fur, { x: sd * 0.29, y: 0.24, ws: 10, hs: 8 });
  }
  const all = [['body', null, [0, 0, 0], body], ['head', 'body', [0, NECK, 0], head], ['armL', 'body', [0.2, 0.42, 0], armL], ['armR', 'body', [-0.2, 0.42, 0], armR]];
  let s = 1;
  if (look.h) {
    let top = 0;
    for (const g of head.parts) { g.computeBoundingBox(); top = Math.max(top, g.boundingBox.max.y); }
    s = look.h / top;
    for (const [, , , b] of all) for (const g of b.parts) g.scale(s, s, s);
  }
  return all.map(([name, parent, pivot, b]) => ({ name, ...(parent ? { parent } : null), pivot: pivot.map((v) => v * s), b }));
}
