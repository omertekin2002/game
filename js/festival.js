// Handwork for Sprout Village. The tree wears the same brass and teal as the
// sky bell. The decorations fit inside the existing roots and never need new
// collision shapes, lights or a draw call per flower / lantern.
import * as THREE from 'three';
import { GB } from './toon.js';
import { addPaintedPart } from './props.js';
import { TAU, mulberry32 } from './util.js';

const GOLD = 0xffc050, AMBER = 0xbb6335, JADE = 0x26726b, INK = 0x623646;
const thread = { seg: 4, outline: false, open: true };
const bead = { ws: 7, hs: 4, outline: false };
const rad = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];

// Folded lanceolate leaf. A curved centre rib and rolled edges on both sides,
// with the tip bent back towards the ground. Countershaded on the underside.
function leafBlade() {
  const vertices = [
    0, 0, 0,
    -0.16, 0.15, 0.32, 0, 0.26, 0.32, 0.18, 0.15, 0.34,
    -0.17, 0.21, 0.68, 0.01, 0.3, 0.68, 0.16, 0.2, 0.68, -0.04, 0.13, 1,
  ];
  const idx = [0, 1, 2, 0, 2, 3, 1, 4, 2, 4, 5, 2, 2, 5, 3, 5, 6, 3, 4, 7, 5, 5, 7, 6];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g.toNonIndexed();
}

function flower(b, x, y, z, a, r, color) {
  const [dx, dz] = rad(a, 1);
  b.cyl(0.01, 0.018, y, 0x5c902d, { x, y: y / 2, z, seg: 3, outline: false, open: true });
  for (let i = 0; i < 5; i++) {
    const ph = TAU * i / 5 + a, u = Math.cos(ph) * r * 0.6, v = Math.sin(ph) * r * 0.6;
    b.add(new THREE.OctahedronGeometry(1), color, { x: x + u * dz - v * dx * 0.56, y: y + v * 0.83,
      z: z - u * dx - v * dz * 0.56, sz: r * 0.24, sx: r * 0.56, sy: r * 0.54,
      ry: a, rx: -0.6, order: 'YXZ', glow: 0.17, outline: false });
  }
  b.add(new THREE.OctahedronGeometry(r * 0.46), GOLD, { x: x + dx * r * 0.22, y: y + r * 0.19, z: z + dz * r * 0.22, glow: 0.39, outline: false });
}

function garden(b, W) {
  // The tree group sits 10 cm below the plaza. Bearings and radii follow
  // the actual low bark (rootRAt is a coarser envelope for collision).
  const islands = [
    [0.29, 6.105, 'c'], [0.74, 7.96, 'a'], [1.62, 8.79, 'toadstools'],
    [3.84, 5.231, 'a'], [4.71, 7.591, 'c'], [5.31, 7.685, 'b'],
    [5.91, 7.051, 'b'],
  ];
  const plants = new GB(), rng = mulberry32(927);
  if (islands.every(([a, radius, kind]) => {
    const [x, z] = rad(a, radius);
    const m = new THREE.Matrix4().makeRotationY(a + 0.16 * Math.sin(13 * a)).setPosition(x, 0.1, z);
    return addPaintedPart(plants, kind === 'toadstools' ? 'garden_toadstools' : 'garden_clump_' + kind, m);
  })) {
    // Match the fallback stream: 36 offsets and sizes, 29 fans, 20 pairs of flowers.
    for (let i = 0; i < 36 * 2 + 29 * 5 + 20 * 6; i++) rng();
    b.parts.push(...plants.parts);
    b.ol.push(...plants.ol);
    return;
  }
  const blade = leafBlade();
  const colors = [0xff6668, 0xffedc0, 0xffb445, 0xf987a6, 0xf6f9ec, 0xa599ff];
  const moss = [0x449351, 0x79ae3e, 0xaac949, 0x57ac67, 0x8fb944];
  for (let i = 0; i < 36; i++) {
    // Roots dip below the paving in places. Link the islands of planting with
    // low mossy stones, broken up at the root tips.
    const a = i / 36 * TAU, r = W.rootRAt(a) - 0.2 - rng() * 0.38;
    const [x, z] = rad(a, r), k = 0.78 + 0.52 * rng(), c = moss[i % 3];
    if (i % 4 !== 1) {
      b.ico(1, 0, { x, y: 0.08, z, sx: 0.88 * k, sy: 0.3 * k, sz: 0.72 * k, ry: a, detail: 0, flat: false,
        colorFn: (x, y, z, nx, ny) => ny > 0.45 ? c : ny > 0.18 ? 0x638538 : 0x827963, outline: false });
    }
    if (i % 5 === 3) continue;
    for (let j = 0; j < 5; j++) {
      const [u, w] = rad(a + j * 2.4, 0.16);
      const s = (0.52 + rng() * 0.45) * k;
      b.add(blade.clone(), moss[(i + j) % 5], { x: x + u, z: z + w, y: 0.14, ry: a + j * 2.4,
        rx: -(0.18 + (j % 3) * 0.35), order: 'YXZ', s, sx: s * 1.32, outline: false });
    }
    if (i % 3 === 0) {
      for (let j = 0; j < 2; j++) {
        const h = (j ? 0.34 : 0.58) * k, [dx, dz] = rad(a + j, 0.5), m = { x: x + dx, z: z + dz };
        b.cyl(h * 0.13, h * 0.21, h, 0xffe6ba, { ...m, y: 0.1 + h / 2, seg: 5, outline: false });
        b.lathe([[0, -0.09], [0.52, -0.09], [0.54, 0.02], [0.4, 0.21], [0.19, 0.33], [0, 0.34]], 0, {
          ...m, y: h + 0.1, s: h, seg: 7, outline: !j, colorFn: (x, y, z, nx, ny) => ny < -0.4 ? 0xffe9b8 : j ? 0xfbaa37 : 0xe8533f, glow: 0.12 });
        b.add(new THREE.OctahedronGeometry(h * 0.18), 0xfff0c6, { ...m, sy: 0.35, y: h * 1.33 + 0.1, outline: false });
      }
    } else {
      for (let j = 0; j < 2; j++) {
        const [dx, dz] = rad(a + j * 2.4, 0.31);
        flower(b, x + dx, (0.49 + 0.29 * rng()) * k, z + dz, a + rng() * 1.8 - 0.9,
          0.12 + 0.06 * rng(), colors[(i + (j === 1 ? 1 : 0)) % colors.length]);
      }
    }
  }
  blade.dispose();
}

function lantern(b, { x, y, z, top, s = 0.7, tint = 0xffac38 }) {
  const height = Math.max(0.15, top - y - 0.56 * s);
  b.cyl(0.022, 0.022, height, INK, { x, y: y + 0.56 * s + height * 0.5, z, seg: 3, open: true, outline: false });
  // Ribbed paper globe, engraved cap and bell-shaped copper eaves.
  const at = (h) => ({ x, y: y + h * s, z, s, seg: 8 });
  b.lathe([[0.24, -0.43], [0.36, -0.32], [0.445, -0.07], [0.445, 0.11], [0.36, 0.3], [0.24, 0.42]], tint,
    { ...at(0), glow: 0.88, colorFn: (px, py) => Math.abs(py - y) < 0.2 * s ? 0xffdc7b : tint });
  for (const side of [-1, 1]) b.cyl(0.284, 0.284, 0.1, AMBER, { ...at(0.42 * side), outline: false });
  b.lathe([[0.06, 0.36], [0.5, 0.38], [0.49, 0.435], [0.28, 0.51], [0.12, 0.65], [0, 0.68]], JADE,
    { ...at(0), colorFn: (px, py) => py - y < s * 0.435 ? GOLD : JADE });
  for (const t of [0.69, -0.52]) b.add(new THREE.OctahedronGeometry(0.13), GOLD, { ...at(t), outline: false, glow: 0.24 });
  b.cyl(0.023, 0.023, 0.29, AMBER, { ...at(-0.69), seg: 3, open: true, outline: false });
  b.add(new THREE.OctahedronGeometry(0.2), 0xffd457, { ...at(-0.9), sy: s * 1.58, outline: false, glow: 0.62 });
  b.cyl(0.04, 0.1, 0.33, 0xe84f47, { ...at(-1.32), seg: 5, outline: false });
}

function garlands(b, lanterns) {
  // Hang each swag in a catenary-like arc between the trunk and a high limb.
  // No line across the face or the seed sockets.
  for (const side of [-1, 1]) {
    const path = (t) => [side * (2.85 + t * 4.22), 6.35 + t * (side === 1 ? 5.5 : 5.0) - Math.sin(t * Math.PI) * 2.55, 1.3 + Math.sin(t * Math.PI) * 2.6];
    b.tube(Array.from({ length: 13 }, (_, i) => path(i / 12)), 0.037, AMBER, { rs: 4, tseg: 16, outline: false });
    for (let i = 1; i <= 18; i++) {
      const [x, y, z] = path(i / 19), big = i === 5 || i === 12 || i === 16;
      b.add(new THREE.OctahedronGeometry(big ? 0.115 : 0.066), GOLD, { x, y, z, outline: false, glow: 0.52 });
      if (big) {
        const s = i === 12 ? 0.99 : 0.72, drop = i === 5 ? 1.48 : i === 12 ? 2.42 : 1.64;
        lanterns.push({ x, y: y - drop, z, top: y, s, tint: 0xff783c });
      } else if (i % 2 === 0) {
        const h = 0.29 + (i % 3) * 0.24;
        b.cyl(0.014, 0.014, h, AMBER, { x, y: y - h / 2, z, ...thread });
        b.add(new THREE.OctahedronGeometry(0.125), i % 4 === 0 ? 0x5ad8c9 : 0xffdb78, { x, y: y - h, z, sy: 1.82, glow: 0.52, outline: false });
      }
    }
    lanterns.push({ x: side * 7.2, y: side === 1 ? 8.6 : 7.47, z: 1.4, top: 12.4, s: 0.91 });
  }
  for (const l of lanterns) lantern(b, l);
}

export function treeFestival(W, lanterns) {
  const b = new GB();
  garden(b, W);
  garlands(b, lanterns);
  return b.build();
}
