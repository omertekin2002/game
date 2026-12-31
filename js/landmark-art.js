// Detail carried by the existing landmark meshes. All coordinates are local
// to their tower or hill. Keep the lower decorations inside the walk blockers
// and the special lighting channels reserved for the lamp and summit crystals.
import * as THREE from 'three';
import { TAU } from './util.js';

const white = 0xfff7e1, cream = 0xffedb9, navy = 0x214667, teal = 0x19868b, red = 0xd34c3c;
const oak = 0x763e2c, honey = 0xc4753c, gold = 0xffb83a;
const small = { ws: 7, hs: 4, outline: false };
const fine = { seg: 6, outline: false };
const flat = { outline: false };
const hoop = { rx: Math.PI / 2, rs: 4, ts: 20, outline: false };
function around(a, r, y) {
  return { x: r * Math.sin(a), z: r * Math.cos(a), y, ry: a, order: 'YXZ' };
}

export function mushroomGills(b, cy, cr, sh, u, painted = false) {
  // A rolled plum lip around a luminous apricot underside, with tapered
  // ribs. The surface winds from the stem out so it faces the ground.
  const y = cy - cr * 0.086;
  if (!painted) b.lathe([[0.24, 0.095], [0.48, 0.035], [0.84, -0.005], [0.973, 0], [0.992, 0.019]], 0xf6b285,
    { s: cr, y, seg: 32, glow: 0.2, ...flat });
  b.torus(cr * 0.965, cr * 0.034, 0x853768, { ...hoop, y: y + 0.019 * cr, ts: 40, rs: 6 });
  for (let i = 0; i < 32; i++) {
    const a = TAU * i / 32;
    if (!painted) b.sphere(1, i % 2 ? 0xffd798 : 0xffe7ac, { ...around(a, cr * 0.626, y + 0.018 * cr),
      sx: cr * 0.031, sy: cr * 0.047, sz: cr * 0.352, rx: 0.138, glow: 0.19, ...small });
    b.ico((i % 2 ? 0.082 : 0.13) * u, i % 2 ? cream : gold,
      { ...around(a, cr * 0.994, cy - 0.011 * cr), detail: 0, glow: 0.46, ...flat });
    if (i % 4 === 0) {
      const h = u * (i % 8 ? 0.73 : 0.41), r = cr * 0.868;
      b.cyl(0.019 * u, 0.03 * u, h, 0x8c4751, { ...around(a, r, y - h * 0.5), ...fine });
      b.add(new THREE.OctahedronGeometry(0.145 * u), 0xffc24a, { ...around(a, r, y - h), sy: 1.7, glow: 0.65 });
    }
  }
  if (painted) return;
  // Soft, scalloped skirt where the stem flares under the cap.
  for (let i = 0; i < 16; i++) {
    const a = TAU * i / 16;
    b.sphere(u, i % 2 ? 0xffddaa : 0xffebc4, { ...around(a, 2.01 * u, sh * 0.62 - 0.46 * u),
      rx: 0.49, sx: 0.59, sy: 0.2, sz: 0.98, ...small });
  }
}

export function crownJewels(b, cy, cr, top, u) {
  for (let i = 0; i < 18; i++) {
    const a = i * TAU / 18;
    const t = 1.28 + Math.sin(a * 5) * 0.096;
    b.sphere(u * (i % 3 === 0 ? 0.28 : 0.16), i % 3 === 0 ? 0xff9f63 : cream, {
      ...around(a, Math.sin(t) * cr, cy + Math.cos(t) * cr * 0.58), rx: t, sz: 0.31, glow: 0.27, ...small });
  }
  b.torus(u, 0.087 * u, 0xc26328, { ...hoop, y: top + 0.15 * u });
  for (let i = 0; i < 5; i++) {
    const a = TAU * i / 5;
    b.add(new THREE.OctahedronGeometry(0.173 * u), i % 2 ? 0x45e7dd : 0xf64249,
      { ...around(a, 1.025 * u, top + 0.26 * u), sy: 1.4, glow: 0.38, ...flat });
  }
}

// The ice is darkest at its roots. Each long, flat face refracts a
// different blue. The existing healed-state pulse still lights every facet.
export function iceSpire(b, u) {
  const base = 7.55 * u;
  const colors = [0x2164c0, 0x22a9db, 0x6285eb, 0x33c6db, 0x3967be, 0x8fe2ed];
  function shard(r, h, a, x, slope) {
    const shape = [[0, -0.09], [r * 0.7, 0.09], [r, 0.69], [0, 1]];
    const g = new THREE.LatheGeometry(shape.map(([w, t]) => new THREE.Vector2(w * u, t * h * u)), 6);
    const col = new THREE.Color(), tip = new THREE.Color(0xc5ffff);
    b.add(g, 0, { ...around(a, x * u, base), rx: slope, flat: true, glow: 0.7,
      colorFn: (px, py, pz, nx, ny, nz) => {
        const f = Math.floor(Math.atan2(nx, nz) / TAU * 6 + 6) % 6;
        const k = Math.max(0, (py - base) / (h * u));
        return col.setHex(colors[f]).lerp(tip, k ** 6 * 0.91).multiplyScalar(0.24 + 0.71 * k);
      } });
  }
  shard(1.11, 6.19, 0.15, 0, 0.018);
  for (let i = 0; i < 6; i++) {
    const a = TAU * i / 6 + 0.38;
    shard(i % 2 ? 0.46 : 0.61, 2.15 + 1.41 * (0.5 + 0.5 * Math.cos(i * 3.7)), a, 0.47, 0.38 + 0.072 * (i % 3));
  }
  b.torus(1.08 * u, 0.09 * u, 0x447495, { y: base + 0.12 * u, ...hoop });
  b.torus(1.14 * u, 0.035 * u, gold, { y: base + 0.19 * u, ...hoop, glow: 0.34 });
  // Tilted brass orbit with little ice prisms hanging from its rim.
  const tilt = 0.36;
  b.torus(2.16 * u, 0.036 * u, gold, { ...hoop, y: base + 2.21 * u, rx: Math.PI / 2 + tilt, ts: 36, glow: 0.34 });
  for (let i = 0; i < 9; i++) {
    const a = TAU * i / 9, s = u * 2.16 * Math.sin(a);
    const y = base + 2.21 * u - s * Math.sin(tilt), x = u * 2.16 * Math.cos(a), z = s * Math.cos(tilt);
    b.sphere(u * 0.092, cream, { x, y, z, ...small, glow: 0.32 });
    b.add(new THREE.OctahedronGeometry(u * 0.138), i % 2 ? 0x4bd2fd : 0xc7f1ff, { x, y: y - 0.24 * u, z, sy: 1.76, glow: 0.44, ...flat });
  }
}

export function beaconTrim(b, rAt, deck, door = false, rail = false) {
  // Cast-iron mullions and stepped brass rims on the gallery.
  for (const [r, y, h, c] of [[1.61, deck - 0.13, 0.21, navy], [1.48, deck - 0.32, 0.16, teal],
    [1.57, deck + 0.22, 0.073, gold], [1.19, deck + 1.56, 0.16, navy], [1.3, deck + 1.69, 0.096, red]]) {
    b.cyl(r, r - 0.09, h, c, { y, seg: 18, ...flat });
  }
  for (let i = 0; i < 10; i++) {
    const a = TAU * i / 10;
    b.box(0.115, 0.77, 0.14, navy, { ...around(a, 1.26, deck - 0.5), rx: 0.58, ...flat });
    if (!rail) b.sphere(0.095, gold, { ...around(a, 1.45, deck + 0.76), ...small, glow: 0.29 });
  }
  // Portholes spiral up the stairs on the inside of the tower.
  for (let i = 0; i < 9; i++) {
    const y = 3.11 + i * 0.946, a = (1 + i) * Math.PI * 0.5, r = rAt(y);
    const at = off => around(a, r + off, y);
    if (rail) {
      // Same stepped rims, omitting the backs buried in the wall and under the glass.
      const rim = (points, color, glow = 0) => b.lathe(points, color, { ...at(0), rx: Math.PI / 2, seg: 12, glow, outline: false });
      rim([[0.354, -0.036], [0.35, 0.044], [0.292, 0.082], [0.258, 0.074]], navy);
      rim([[0.265, 0.07], [0.246, 0.108], [0.215, 0.087]], gold);
      rim([[0.222, 0.086], [0, 0.103]], 0xffb854, 0.46);
    } else {
      b.torus(0.284, 0.07, navy, { ...at(0.012), ts: 12, rs: 5, outline: false });
      b.torus(0.242, 0.023, gold, { ...at(0.085), ts: 12, rs: 4, outline: false });
      b.sphere(1, 0xffb854, { ...at(0.04), sx: 0.243, sy: 0.243, sz: 0.063, glow: 0.46, ...small });
    }
    b.box(0.042, 0.46, 0.032, navy, { ...at(0.106), ...flat });
  }
  for (const h of [2.35, 6.42, 10.1]) b.torus(rAt(h) + 0.015, 0.061, 0x973f36, { ...hoop, y: h });
  b.torus(2.04, 0.079, navy, { ...hoop, y: 0.76 });
  b.torus(1.56, 0.084, honey, { ...hoop, y: 0.89 });
  // Keep the chalk tally in the middle of the original door unobstructed.
  b.torus(0.455, 0.079, navy, { y: 2.25, z: 1.54, arc: Math.PI, ts: 14, rs: 6 });
  for (const x of [-0.452, 0.452]) b.box(0.14, 1.48, 0.13, navy, { x, y: 1.54, z: 1.54 });
  if (!door) b.sphere(0.076, gold, { x: 0.31, y: 1.48, z: 1.652, ...small });
  for (let i = 0; i < 4; i++) b.torus(0.32, 0.087, white, {
    x: 1.05, y: 2, z: 1.2, ry: 0.7, rz: i * Math.PI / 2, order: 'YXZ', ts: 4, rs: 6, arc: 0.42, ...flat });
  b.torus(1.14, 0.082, red, { ...hoop, y: deck + 1.78 });
  b.torus(0.65, 0.058, red, { ...hoop, y: deck + 2.29 });
}

export function millTrim(b, tw, s, hub) {
  const oct = Math.PI / 8, radius = y => 2.05 - (y - 0.4) / (tw - 0.4) * 0.7;
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    b.box(0.112, tw - 0.44, 0.14, oak, { ...around(a + oct, 1.69, tw * 0.5 + 0.21), rx: -0.086, ...flat });
    // Bay windows with folded teal shutters on the seaward sides.
    if (i % 2 || i === 4 || i === 0) {
      const y = i % 2 ? 3.22 : 4.99, r = radius(y) * Math.cos(oct);
      b.box(0.82, 1.03, 0.15, oak, { ...around(a, r, y), rx: -0.09 });
      b.box(0.63, 0.8, 0.09, 0xffbf4b, { ...around(a, r + 0.105, y), rx: -0.09, glow: 0.51, ...flat });
      b.box(0.073, 0.85, 0.074, oak, { ...around(a, r + 0.15, y), ...flat });
      b.box(0.69, 0.07, 0.074, oak, { ...around(a, r + 0.15, y), ...flat });
      for (const d of [-1, 1]) b.box(0.29, 0.99, 0.084, teal, { ...around(a + d * 0.322, r + 0.16, y), ...flat });
      b.box(1.45, 0.14, 0.37, honey, { ...around(a, r + 0.12, y - 0.52), ...flat });
    }
    const x = Math.sin(a), z = Math.cos(a);
    // Baluster, beam, handrail and lower diagonal brace.
    b.cyl(0.059, 0.091, 1.03, oak, { ...around(a + oct, 2.08, 6.38), ...fine });
    b.box(0.101, 1.02, 0.13, oak, { ...around(a + oct, 1.79, 5.47), rx: 0.63, ...flat });
    b.box(1.68, 0.105, 0.13, honey, { x: x * 1.94, y: 6.86, z: z * 1.94, ry: a, ...flat });
    b.box(1.65, 0.08, 0.107, teal, { x: x * 1.94, y: 6.29, z: z * 1.94, ry: a, ...flat });
  }
  for (const [y, r, h, c] of [[5.89, 2.24, 0.25, oak], [6.02, 2.3, 0.1, honey], [tw, 2.01, 0.26, oak], [tw + 0.17, 1.94, 0.15, gold]]) {
    b.cyl(r, r - 0.13, h, c, { y, seg: 8, ry: oct });
  }
  // Overlapping courses of terracotta tiles and a sun finial.
  for (let i = 0; i < 5; i++) {
    const y = tw + 0.24 + i * 0.557, r = 1.98 - i * 0.355;
    b.cyl(r - 0.48, r, 0.635, i % 2 ? 0xe45f38 : 0xc4402a, { y: y + 0.295, seg: 8, ry: oct });
  }
  b.torus(0.495, 0.069, oak, { y: 1.9, z: 2.035, arc: Math.PI, rs: 5, ts: 11 });
  for (const x of [-0.484, 0.484]) b.box(0.124, 1.53, 0.133, oak, { x, y: 1.15, z: 2.035 });
  b.torus(0.173, 0.048, gold, { y: 1.88, z: 2.082, rs: 5, ts: 10, ...flat });
  b.sphere(0.16, teal, { y: 1.88, z: 2.081, sz: 0.31, ...small });
  b.sphere(0.073, gold, { x: 0.32, y: 1.23, z: 2.109, ...small });
  // The new balcony needs a longer axle. Four folded cloth sails rotate as
  // one, with painted tips and gold battens visible from either side.
  b.cyl(0.28, 0.28, hub[2] - 1.11, oak, { y: hub[1], z: (hub[2] + 1.11) / 2, rx: Math.PI / 2, seg: 10 });
  s.torus(0.391, 0.087, gold, { z: 0.15, rs: 5, ts: 14, glow: 0.21, ...flat });
  s.sphere(0.3, teal, { z: 0.23, sz: 0.49, ws: 10, hs: 6 });
  for (let i = 0; i < 4; i++) {
    const a = TAU * i / 4 + 0.3;
    const at = (l, w, z) => ({ x: Math.cos(a) * l - Math.sin(a) * w, y: Math.sin(a) * l + Math.cos(a) * w, rz: a, z, ...flat });
    s.box(0.38, 0.936, 0.082, teal, at(4.8, 0.51, 0.11));
    s.box(0.114, 0.94, 0.092, gold, at(4.48, 0.51, 0.11));
    s.box(0.48, 0.93, 0.081, red, at(1.18, 0.51, 0.11));
    s.box(4.1, 0.093, 0.07, honey, at(2.98, 0.951, 0.116));
    for (let j = 0; j < 4; j++) s.box(0.047, 0.847, 0.085, 0xe5ad6e, at(1.68 + j * 0.81, 0.524, 0.109));
  }
}
