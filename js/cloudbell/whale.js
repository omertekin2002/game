// Luma, keeper of the moving lighthouse. Her eyes, fins, pennants,
// bell and flukes move independently of the swimming body.
import * as THREE from 'three';
import { addPaintedPart } from '../props.js';
import { GB } from '../toon.js';
import { lerp, smoothstep, TAU } from '../util.js';
import { bead, C, gem, line, star } from './art.js';
import { skinPoint, smile, whaleBody } from './cetacean.js';
import { lighthouse } from './lighthouse.js';

const { sin, cos, PI } = Math;
const ink = 0x211834, lapis = 0x263376, aqua = 0x4fedd7, pearl = 0xfff6c7;

// The leading and trailing edges describe separate curves, with
// elliptical cross sections swept out to a narrow, upturned tip.
const fin = [
  [0, 1.14, -1.11, 0.51, 0], [0.71, 1.31, -1.57, 0.49, -0.25],
  [1.53, 1.27, -2.17, 0.39, -0.4], [2.31, 0.76, -2.68, 0.34, -0.69],
  [3.13, 0.06, -3, 0.27, -0.93], [3.89, -0.78, -3.16, 0.17, -1.11],
  [4.51, -1.76, -3.24, 0.119, -1.09], [5.1, -2.69, -3.28, 0.067, -0.94],
  [5.41, -3.3, -3.32, 0.002, -0.75],
];
const fluke = [
  [0, 0.31, -1.95, 0.35, 0], [0.64, 0.01, -2.31, 0.41, -0.084],
  [1.33, -0.1, -2.72, 0.36, -0.17], [2.09, -0.27, -3.14, 0.29, -0.12],
  [2.89, -0.74, -3.56, 0.22, 0.06], [3.67, -1.57, -3.81, 0.16, 0.36],
  [4.36, -2.69, -4.09, 0.112, 0.83], [4.87, -3.67, -4.21, 0.065, 1.37],
  [5.11, -4.24, -4.26, 0.002, 1.76],
];

function wing(b, d, sections) {
  const v = [], ix = [], colors = [], m = 20;
  const path = new THREE.CatmullRomCurve3(sections.map(([x, z, , , y]) => new THREE.Vector3(d * x, y, z)));
  const aft = new THREE.CatmullRomCurve3(sections.map(([x, , z, h]) => new THREE.Vector3(d * x, h, z)));
  const c = new THREE.Color(), tip = new THREE.Color(aqua);
  const N = 34;
  for (let i = 0; i <= N; i++) {
    const u = i / N, a = path.getPoint(u), z = aft.getPoint(u);
    for (let j = 0; j < m; j++) {
      const ph = TAU * j / m, k = (1 - cos(ph)) * 0.5;
      v.push(a.x, a.y + z.y * sin(ph) + 0.08 * sin(k * PI), lerp(a.z, z.z, k));
      c.set(j < m / 2 ? lapis : 0x288fa8);
      c.lerp(tip, smoothstep(0.16, 0.97, u) * 0.79 + (j > m / 2 ? 0.12 : 0));
      if (j === 0 || j === 10) c.set(C.gold);
      if (j === 2 || j === 8 || j === 12) c.set(j === 8 ? C.honey : 0x58dcd4);
      colors.push(c.r, c.g, c.b);
      if (i === N) continue;
      const l = i * m + j, r = i * m + (j + 1) % m;
      if (d === 1) ix.push(l, l + m, r, r, l + m, r + m);
      else ix.push(l, r, l + m, r, r + m, l + m);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.setIndex(ix); geo.computeVertexNormals();
  // GB expands the index. Feed it the matching colour for each corner.
  let i = 0;
  b.add(geo, 0, { glow: 0.19, colorFn: () => c.fromArray(colors, ix[i++] * 3) });
  for (let i = 0; i < 9; i++) {
    const u = 0.19 + 0.073 * i, a = path.getPoint(u), z = aft.getPoint(u);
    for (const s of [-1, 1]) {
      const h = a.y + z.y * s + 0.077;
      b.sphere(i === 3 ? 0.18 : 0.092 - i * 0.004, i % 3 === 0 ? C.honey : pearl, {
        ...bead, x: a.x, y: h, z: (a.z + z.z) * 0.5, sy: 0.48, sz: 1.33, glow: 0.55 });
    }
  }
}

function face(art, root) {
  const b = new GB(), eyes = [];
  const cheeks = addPaintedPart(b, 'luma_blush');
  for (const d of [-1, 1]) {
    const eye = new GB();
    const painted = addPaintedPart(eye, 'luma_eye');
    if (!painted) {
      // A dark lid around a turquoise iris, two reflected lights and a
      // little crescent along the bottom of the pupil.
      eye.sphere(0.739, ink, { sy: 1.09, sz: 0.39, ws: 20, hs: 14 });
      eye.sphere(0.664, 0x3a91ac, { y: -0.032, z: 0.112, sy: 1.06, sz: 0.32, ws: 16, hs: 12, outline: false, glow: 0.3 });
      eye.sphere(0.594, 0x121234, { y: 0.047, z: 0.166, sy: 1.07, sz: 0.29, ws: 18, hs: 12, outline: false });
      eye.sphere(0.211, 0xfffeef, { ...bead, x: -d * 0.182, y: 0.276, z: 0.32, sz: 0.39, glow: 0.83 });
      eye.sphere(0.102, 0xb6ffff, { ...bead, x: d * 0.238, y: -0.273, z: 0.304, sz: 0.39, glow: 0.81 });
    }
    const mesh = art.paint(eye, false);
    if (painted) mesh.scale.x = d;
    mesh.position.set(...skinPoint(2.68, 0.411, d, 0.071));
    mesh.rotation.set(-0.1, d * 0.78, 0, 'YXZ');
    eyes.push(mesh); root.add(mesh);
    const brow = Array.from({ length: 8 }, (_, i) => skinPoint(2.34 + i * 0.146, 0.244 - 0.015 * sin(i / 7 * PI), d, 0.023));
    b.tube(brow, 0.075, ink, line);
    b.tube(brow.map(([x, y, z]) => [x, y + 0.136, z]), 0.043, C.honey, line);
    if (!cheeks) {
      const blush = Array.from({ length: 8 }, (_, i) => skinPoint(3.17 + i * 0.14, 0.48 + 0.01 * sin(i * 0.41), d, 0.028));
      b.tube(blush, 0.156, 0xff898b, { ...line, glow: 0.4 });
      for (let i = 0; i < 3; i++) {
        const [x, y, z] = skinPoint(3.48 + i * 0.21, 0.48, d, 0.214);
        b.sphere(0.053, pearl, { ...bead, x, y, z, glow: 0.88 });
      }
    }
    const points = Array.from({ length: 23 }, (_, i) => {
      const k = 2.27 * i / 22;
      return skinPoint(k, smile(k), d, 0.018 * smoothstep(0, 1, k));
    });
    b.tube(points, 0.079, ink, { ...line, tseg: 32 });
    const [x, y, z] = points.at(-1);
    b.sphere(0.092, ink, { ...bead, x, y, z });
    // A little gold chain tracing the ridge over each eye.
    const strand = Array.from({ length: 10 }, (_, i) => skinPoint(1.79 + i * 0.334, 0.197 * i / 9, d, 0.046));
    b.tube(strand, 0.044, C.gold, { ...line, tseg: 20, glow: 0.32 });
    for (let i = 1; i < strand.length; i += 2) {
      const [x, y, z] = strand[i];
      b.sphere(0.085, C.honey, { ...bead, x, y, z, glow: 0.52 });
    }
  }
  const [, y, z] = skinPoint(1.79, 0, 1, 0.068);
  const medallion = new GB();
  medallion.sphere(0.597, 0x176085, { sz: 0.28, ws: 18, hs: 12 });
  medallion.torus(0.567, 0.076, C.gold, { ts: 24, rs: 6, glow: 0.48 });
  star(medallion, 0.43, C.honey, { z: 0.199, glow: 0.77 });
  gem(medallion, 0.153, aqua, { z: 0.255, sy: 1.19 });
  b.merge(medallion, { y, z, rx: -0.51 });
  root.add(art.paint(b, false));
  return t => {
    const blink = Math.abs((t + 2.09) % 5.67 - 0.3);
    for (const eye of eyes) eye.scale.y = 0.053 + 0.947 * smoothstep(0.021, 0.18, blink);
  };
}

export function makeWhale(art) {
  const root = new THREE.Group(), tail = new GB(), fins = [];
  root.name = 'Luma'; art.root.add(root);
  for (const d of [-1, 1]) {
    wing(tail, d, fluke);
    const b = new GB();
    wing(b, d, fin);
    const flipper = art.paint(b, false);
    flipper.position.set(d * 3.33, -0.54, 2.65);
    root.add(flipper); fins.push({ d, flipper });
  }
  const flukes = art.paint(tail, false);
  root.add(flukes);
  const swim = whaleBody(art, root, flukes), blink = face(art, root), home = lighthouse(art, root);
  return {
    root,
    animate(t) {
      swim(t * 1.92); blink(t); home(t);
      for (const { d, flipper } of fins) {
        flipper.rotation.set(-0.13 + cos(t * 1.48) * 0.14, d * 0.14, d * (-0.12 - 0.34 * sin(t * 1.48 + d * 0.24)), 'ZXY');
      }
    },
  };
}
