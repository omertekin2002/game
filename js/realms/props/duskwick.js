// Duskwick's own props (S-084a, docs/roadmap/bible/atlas-isles.md#duskwick-kit): what grows and lies on the palm isle. Code-built models in
// metres, standing on the origin; ART BRIEFs in atlas-isles.md (#brief-duskwick-coral, #brief-duskwick-small), GLB slots in
// assets/manifest.js. js/props.js makes each a prop type (Scenery draws them, instanced); js/realms/recipes/lagoon.js puts them on the land.
//   duskwick_coral_shrub (with a proxy of its own, `lod`), duskwick_coral_small, duskwick_driftwood, duskwick_coconut_pile,
//   duskwick_hot_pool_rim, duskwick_lamp_hook_post
//   SOLID    what a body bumps into, by type (addProp's `collider`)
//   SKINS    the shipped props in this land's colours: the palm, the rocks, the bush, the tufts of grass and flowers. The shape and the
//            type stay (a rock still flips a beetle, a bush is still cut), only the vertex colours are laid again
//   EXTRAS   what a shipped prop wears here besides (the bush's coral blossoms)
//   CARDS    the tufts as painted cards, once the land's atlas is loaded (js/scatter.js; the skinned tufts stand in for them)
// No assets.js here: the world worker loads this file through props.js.
import * as THREE from 'three';
import { GB } from '../../toon.js';
import { clamp, TAU } from '../../util.js';

/** the bible's colours for this kit, and the coral's three */
export const DUSK = { trunk: 0x7a5a3e, leaf: 0x3fa79a, basalt: 0x3b3540, coral: 0xff8f7a, peach: 0xffb38a, rose: 0xe8708a, drift: 0xc8b8a0, coconut: 0x7a5a3e, brass: 0xb08a45, brassDark: 0x6e5530, stone: 0xd9cdb4, stoneDark: 0xa89a80, gold: 0xf2b45a, cream: 0xfff1e6 };
const D = DUSK;
const _a = new THREE.Color(), _b = new THREE.Color(), _c = new THREE.Color();
/** a → b by k, as a hex */
export const mix = (a, b, k) => _a.setHex(a).lerp(_b.setHex(b), clamp(k, 0, 1)).getHex();
const _t = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3(), _r = new THREE.Vector3();

/** a limb along `pts` ([x, y, z]), `radii` thick at each, `seg`-sided, its ends closed (a radius of 0 is a tip): smooth, one surface.
 *  `open`: no cap at the foot (it stands in something); 'both': nor at the end */
export function limb(pts, radii, seg, o = {}) {
  const pos = [], idx = [], n = pts.length;
  let prev = null;
  _r.set(...(o.ref || [0.31, 0.2, 0.93])).normalize();
  const cap = (i, row, flip) => { const c = pos.length / 3; pos.push(...pts[i]); for (let k = 0; k < seg; k++) { const a = row[k], b = row[(k + 1) % seg]; if (flip) idx.push(c, b, a); else idx.push(c, a, b); } };
  for (let i = 0; i < n; i++) {
    const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)], row = [], r = radii[i];
    _t.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
    _u.crossVectors(_t, _r).normalize(); _v.crossVectors(_t, _u);
    if (r > 0) for (let k = 0; k < seg; k++) {
      const a = (k / seg) * TAU + (o.turn || 0), w = r * (o.wob ? 1 + o.wob * Math.sin(k * 2.4 + i * 1.9) : 1), cs = Math.cos(a) * w, sn = Math.sin(a) * w;
      row.push(pos.length / 3); pos.push(pts[i][0] + _u.x * cs + _v.x * sn, pts[i][1] + _u.y * cs + _v.y * sn, pts[i][2] + _u.z * cs + _v.z * sn);
    }
    if (prev) {
      if (row.length) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; idx.push(prev[k], prev[j], row[k], row[k], prev[j], row[j]); } else cap(i, prev, false);
    }
    if (i === 0 && r > 0 && !o.open) cap(0, row, true);
    if (i === n - 1 && r > 0 && o.open !== 'both') cap(i, row, false);
    prev = row;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- coral
/** a coral's colour at height k (0 foot, green with the lagoon's weed … 1 tip) of its base tone; an instance's tint (CORAL_TINTS) turns it into its own */
const coralAt = (k) => (k < 0.3 ? mix(0x5f8f80, 0xd9604f, k / 0.3) : k < 0.72 ? mix(0xd9604f, 0xff8470, (k - 0.3) / 0.42) : mix(0xff8470, 0xffa28e, (k - 0.72) / 0.28));
const ratio = (hex) => { _a.setHex(hex); _b.setHex(D.coral); return [_a.r / _b.r, _a.g / _b.g, _a.b / _b.b].map((v) => +v.toFixed(3)); };
/** what makes the coral tone (`#ff8f7a`) into peach and rose: a prop's `extra: { tint }` (linear factors) */
export const CORAL_TINTS = [[1, 1, 1], ratio(D.peach), ratio(D.rose)];

/** a knobbly rounded bush of finger coral, 1 m high at scale 1 (0.6-1.4 m; ≤ 220 triangles): six blunt fingers, each swelling twice, out of one
 *  foot. Past 38-48 m a lump of the same outline takes over */
function coralShrub() {
  const b = new GB(), p = new GB();
  const F = [[0, 0.1, 1.04, 0.17], [0.5, 0.68, 0.8, 0.155], [1.75, 0.82, 0.68, 0.15], [2.9, 0.62, 0.86, 0.165], [4.1, 0.88, 0.64, 0.15], [5.3, 0.6, 0.88, 0.16]];   // bearing, lean, length, thickness
  for (const [a, lean, len, r] of F) {
    const at = (k) => { const l = lean * (1.12 - 0.3 * k), o = 0.09; return [Math.sin(a) * (o + Math.sin(l) * len * k), Math.cos(l) * len * k - 0.03, Math.cos(a) * (o + Math.sin(l) * len * k)]; };
    b.add(limb([at(0), at(0.42), at(0.64), at(0.91), at(1)], [r * 0.95, r * 1.12, r * 0.74, r * 1.05, 0], 5, { wob: 0.07, turn: a * 1.7, open: true }), 0, { colorFn: (x, y, z) => coralAt(Math.hypot(x, y, z) / 0.95) });
  }
  for (const [x, y, z, r, sy] of [[0, 0.54, 0, 0.34, 1.25], [0.3, 0.42, 0.2, 0.3, 1.2], [-0.3, 0.4, -0.18, 0.31, 1.2]]) p.add(new THREE.IcosahedronGeometry(r, 0), 0, { x, y, z, sy, colorFn: (px, py) => mix(0xd9604f, 0xff9280, py) });
  const P = p.build();
  return { ...b.build(), lod: { geo: P.geo, hull: P.ol, band: [38, 48], ink: [44, 55] } };
}
/** a small sea fan, 0.8 m high (≤ 140 triangles): forked ribs in one plane, facing ±z */
function coralSmall() {
  const b = new GB(), bar = (p, q, r0, r1, open = 'both') => b.add(limb([p, q], [r0, r1], 3, { open, ref: [0, 0, 1] }), 0, { colorFn: (x, y) => coralAt(0.1 + y) });
  const Y0 = 0.12, at = (a, r, z = 0) => [Math.sin(a) * r, Y0 + Math.cos(a) * r, z];
  bar([0, -0.06, 0], at(0, 0.02), 0.06, 0.055);
  const A = [-1.02, -0.5, 0, 0.5, 1.02], len = (i) => 0.66 - 0.05 * Math.abs(i - 2);
  A.forEach((a, i) => {
    const z = (i % 2 ? 1 : -1) * 0.02;
    bar(at(0, 0), at(a, len(i) * 0.52, z), 0.05, 0.036);
    for (const s of [-1, 1]) bar(at(a, len(i) * 0.5, z), at(a + s * 0.15, len(i), z), 0.036, 0.024, true);
  });
  for (const [i, j] of [[0, 1], [3, 4]]) bar(at(A[i], len(i) * 0.6), at(A[j], len(j) * 0.6), 0.022, 0.022);   // ribs grown together
  return b.build();
}

// ---------------------------------------------------------------- what lies about
/** a bleached log, 3 m long at scale 1 (2-4 m; ≤ 120 triangles), along x: a slow bend, broken stubs, grey grain. Its top is level to a few centimetres and
 *  its bend slight, since Pip walks along it on the one box in SOLID */
function driftwood() {
  const b = new GB();
  const wood = (x, y, z, nx, ny) => mix(mix(D.drift, 0x7f6f5c, 0.8), mix(D.drift, 0xe6d8bf, 0.5), 0.36 + 0.36 * ny + 0.2 * Math.sin(x * 3.1 + z * 9) + (Math.abs(x) > 1.4 ? 0.3 : 0));
  b.add(limb([[-1.5, 0.17, 0.06], [-0.8, 0.17, 0.01], [0, 0.17, -0.04], [0.8, 0.18, -0.01], [1.5, 0.24, 0.07]], [0.15, 0.2, 0.21, 0.17, 0.1], 7, { wob: 0.07, ref: [0, 0, 1] }), 0, { colorFn: wood });
  b.add(limb([[-0.75, 0.24, 0.02], [-0.98, 0.52, 0.12]], [0.075, 0.04], 4, { open: true }), 0, { colorFn: wood });
  b.add(limb([[0.45, 0.17, -0.09], [0.7, 0.24, -0.47]], [0.07, 0.035], 4, { open: true }), 0, { colorFn: wood });
  b.add(limb([[1.05, 0.2, 0.05], [1.32, 0.5, 0.0]], [0.055, 0.03], 4, { open: true }), 0, { colorFn: wood });
  return b.build();
}
/** ten coconuts in a neat pyramid, 0.75 m high (≤ 200 triangles): six, three and one, each with its dark end turned its own way. Twenty triangles
 *  make no round nut, so the ink line round each is a finer ball's */
function coconutPile() {
  const b = new GB(), R = 0.155, d = 0.3, h = d * 0.816, up = new THREE.Color();
  let i = 0;
  for (const [n, y] of [[3, 0], [2, 1], [1, 2]]) for (let r = 0; r < n; r++) for (let q = 0; q < n - r; q++, i++) {
    const g = new THREE.IcosahedronGeometry(R, 0), a = i * 2.4, cx = (q + r / 2 - (n - 1) / 2) * d, cy = R * 0.86 + y * h, cz = (r * 0.866 - (n - 1) * 0.289) * d;
    g.setAttribute('normal', new THREE.BufferAttribute(g.attributes.position.array.map((v) => v / R), 3));   // shaded round, not cut like a gem
    b.add(g, 0, { x: cx, y: cy, z: cz, ry: a, rx: 0.4 * (i % 3), outline: false, colorFn: (x, py, z) => {
      const k = ((x - cx) * Math.sin(a) * 0.85 + (py - cy) * 0.4 + (z - cz) * Math.cos(a) * 0.85) / R;
      return up.setHex(mix(D.coconut, 0xb08a62, 0.35 + 0.6 * ((py - cy) / R))).lerp(_c.setHex(0x43301f), clamp((k - 0.6) * 3, 0, 0.85)).getHex();
    } });
    b.ol.push(new THREE.IcosahedronGeometry(R * 0.955, 1).translate(cx, cy, cz));
  }
  return b.build();
}

/** the ring of black stones round a hot pool, for a basin of radius RIM.r (≤ 300 triangles; a pool's scale is its radius / RIM.r): twelve stones round
 *  it and a way in, RIM.gap wide, on +z. [bearing, distance, size, height] */
export const RIM = { r: 4, gap: 0.98 };
const RIM_STONES = Array.from({ length: 12 }, (_, i) => {
  const a = RIM.gap / 2 + 0.1 + (i / 11) * (TAU - RIM.gap - 0.2), k = Math.sin(i * 12.9898) * 43758.5453, f = k - Math.floor(k), g = (f * 7.31) % 1;
  return [a, RIM.r + 0.12 + 0.16 * g, 0.46 + 0.2 * f, 0.62 + 0.25 * g];
});
function hotPoolRim() {
  const b = new GB();
  const rock = (x, y, z, nx, ny) => (ny > 0.75 ? 0x6b6070 : ny > 0.35 ? 0x514858 : mix(D.basalt, 0x231f29, 0.25));
  RIM_STONES.forEach(([a, r, s, h], i) => b.ico(s, 0, { x: Math.sin(a) * r, y: 0.02, z: Math.cos(a) * r, ry: a + i, sx: 1.18, sz: 0.92, sy: h, detail: 0, jitter: 0.3, seed: i + 2, colorFn: rock }));
  for (const [i, s] of [[2, 0.17], [6, 0.2], [9, 0.16]]) { const [a, r] = RIM_STONES[i]; b.ico(s, 0, { x: Math.sin(a + 0.21) * (r + 0.42), y: 0.03, z: Math.cos(a + 0.21) * (r + 0.42), detail: 0, jitter: 0.35, seed: i + 20, colorFn: rock, outline: false }); }
  return b.build();
}

/** an empty lamp hook, 1.4 m (≤ 120 triangles): a brass crook on a stub of the Lamplighters' stone, its hook out over +z */
function lampHookPost() {
  const b = new GB();
  const st = (x, y, z, nx, ny) => mix(0x877a63, 0xc4b79c, 0.3 + 0.5 * ny + y * 1.2);
  b.cyl(0.15, 0.2, 0.42, 0, { y: 0.09, seg: 6, colorFn: st });
  b.cyl(0.07, 0.085, 0.07, D.brassDark, { y: 0.33, seg: 6, open: true });
  const brass = (x, y) => mix(D.brassDark, D.brass, 0.35 + y * 0.6);
  b.add(limb([[0, 0.28, 0], [0, 1.08, 0], [0, 1.31, 0.06], [0, 1.385, 0.2], [0, 1.3, 0.34], [0, 1.15, 0.35], [0, 1.1, 0.27]], [0.034, 0.03, 0.03, 0.03, 0.028, 0.026, 0.016], 4, { open: true, ref: [1, 0, 0] }), 0, { colorFn: brass });
  b.add(new THREE.OctahedronGeometry(0.05, 0), D.brass, { y: 1.42, z: 0.2, outline: false });
  return b.build();
}

/** prop type → how it is built and its material kind (js/props.js) */
export const MODELS = {
  duskwick_coral_shrub: [coralShrub, 'solid'], duskwick_coral_small: [coralSmall, 'solid'], duskwick_driftwood: [driftwood, 'solid'], duskwick_coconut_pile: [coconutPile, 'solid'],
  duskwick_hot_pool_rim: [hotPoolRim, 'solid'], duskwick_lamp_hook_post: [lampHookPost, 'solid'],
};
/** what stands in the way, at scale 1 (addProp's `collider`). A log and the stones round a pool are low enough to hop on to */
export const SOLID = {
  duskwick_coral_shrub: { r: 0.46, h: 0.95, eyeAdd: 0.12 },
  duskwick_coral_small: { r: 0.36, h: 0.78, eyeAdd: 0.1 },   // (round, not the flat of the fan: a walker slides off it; its tips reach 0.15 m further)
  duskwick_driftwood: { shape: 'obb', hx: 1.42, hz: 0.19, h: 0.38, eyeAdd: 0.1, stand: true },
  duskwick_coconut_pile: { r: 0.42, h: 0.75, eyeAdd: 0.1 },
  duskwick_hot_pool_rim: { r: 0.5, h: 0.42, eyeAdd: 0.08, stand: true, parts: RIM_STONES.map(([a, r, s, h]) => ({ x: +(Math.sin(a) * r).toFixed(3), z: +(Math.cos(a) * r).toFixed(3), r: +(s * 1.0).toFixed(3), h: +(s * h * 0.95).toFixed(3), stand: true })) },
  duskwick_lamp_hook_post: { r: 0.19, h: 1.4, eyeAdd: 0.1 },
};

// ---------------------------------------------------------------- the shipped props in this land's colours
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
/** lay `to` over a shape's leaves and wood: dark, middle and light tone by how bright the shipped colour was (lo … hi, linear) */
const ramp = (dark, mid, light, lo, hi) => (c) => { const k = clamp((lum(c) - lo) / (hi - lo), 0, 1); return k < 0.5 ? mix(dark, mid, k * 2) : mix(mid, light, k * 2 - 1); };
const isBark = (c) => c.r > c.g * 1.2;
const palmLeaf = ramp(0x1d5f5c, D.leaf, 0x9ed9a8, 0.12, 0.62), palmBark = ramp(0x4f3828, D.trunk, 0xa8825c, 0.07, 0.32);
const stoneOf = (c, x, y, z, ny) => (c.g > c.r * 1.15 ? 0x6b5f6c : c.g > c.b * 1.5 ? 0x554b5a : mix(D.basalt, 0x26212b, ny < -0.2 ? 0.5 : 0));
const bushLeaf = ramp(0x2f6b4c, 0x5a9a58, 0xa0c465, 0.19, 0.5);
/** shipped type → colour of a vertex from its shipped one, its place and how far its normal looks up */
export const SKINS = {
  tree_palm: (c) => (isBark(c) ? palmBark(c) : palmLeaf(c)),
  rock: stoneOf, boulder: stoneOf,
  bush: (c) => (lum(c) > 0.62 ? D.coral : bushLeaf(c)),
  grass: ramp(0x5e7438, 0x9aab50, 0xd6cf78, 0.2, 0.62),
  flowers: (c) => (isBark(c) ? (c.b > 0.2 ? D.coral : D.gold) : lum(c) > 0.9 ? D.cream : 0x6f9a50),
};
/** the bush's blossoms: ten coral stars with a gold middle, on the outside of its lobes */
function bushBlossoms() {
  const b = new GB(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), q = new THREE.Quaternion();
  const put = (c, r, a, e, s, i) => {
    dir.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    q.setFromUnitVectors(up, dir);
    const P = [], rim = (k) => { const t = (k / 10) * TAU + i, w = (k % 2 ? 0.5 : 1) * s; return [Math.sin(t) * w, 0.012, Math.cos(t) * w]; };
    for (let k = 0; k < 10; k++) P.push(0, 0.05, 0, ...rim(k), ...rim(k + 1));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.computeVertexNormals();
    const x = c[0] + dir.x * r, y = c[1] + dir.y * r, z = c[2] + dir.z * r;
    b.add(g.applyQuaternion(q), 0, { x, y, z, outline: false, colorFn: (px, py, pz) => mix(D.coral, 0xffc3ae, 1 - Math.hypot(px - x, py - y, pz - z) / s) });
    b.add(new THREE.OctahedronGeometry(s * 0.26, 0), D.gold, { x: x + dir.x * 0.055, y: y + dir.y * 0.055, z: z + dir.z * 0.055, outline: false });
  };
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; put([Math.sin(a) * 0.48, 0.36, Math.cos(a) * 0.48], 0.41, a + 0.35 * Math.sin(i * 2.1), 0.35 + 0.3 * Math.sin(i * 1.7), 0.12 + 0.015 * (i % 3), i); }
  for (const [i, a, e] of [[5, 0.9, 0.7], [6, 3.1, 0.55], [7, 5.2, 0.8]]) put([0.1, 0.86, 0], 0.39, a, e, 0.125, i);
  for (const [i, a, e] of [[8, 1.95, 0.62], [9, 4.4, 0.6]]) put([0, 0.5, 0], 0.585, a, e, 0.12, i);
  return b.build();
}
/** shipped type → what it wears here on top of its own shape ({ geo }) */
export const EXTRAS = { bush: bushBlossoms };
/** shipped deco type → its painted cards: an atlas of `billboards`, the crossed quads of one tuft ([cell, height, x, z, yaw]; a cell is twice as
 *  wide as high) and the colour laid over them (linear), which makes the gold painting the green of this ground, as the near grass is */
export const CARDS = {
  grass: { key: 'duskwick_card_palmfrond', tint: [0.42, 0.74, 1.35], quads: [['beachgrass', 0.4, 0, 0, 0.2], ['sprout', 0.34, 0.12, 0.05, 1.35], ['beachgrass', 0.32, -0.1, 0.06, 2.4]] },
  flowers: { key: 'duskwick_card_palmfrond', tint: [0.86, 0.9, 1.1], quads: [['coralflower', 0.34, 0, 0, 0], ['coralflower', 0.3, 0.05, -0.04, 1.6], ['sprout', 0.24, -0.08, 0.05, 0.8]] },
};
