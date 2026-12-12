// The Great Tree's extra crown. A low, spreading silhouette and smaller
// sprays arch over the plaza. Both seasons use the same skeleton. No extra
// materials, skeleton animation or objects for individual branches.
import * as THREE from 'three';
import { TAU, clamp, mulberry32 } from './util.js';
import { cushion } from './grove.js';

const autumn = {
  shade: 0x845626, middle: 0xd38826, light: 0xffbd33,
  tips: [0xffd652, 0xec972d, 0xeaaa23, 0xffb732, 0xc8ae37],
};
const spring = {
  shade: 0x35683f, middle: 0x69b144, light: 0xa4d943,
  tips: [0xbcdf56, 0x9be04d, 0xe7e779, 0x6fcb55, 0xffc8d3],
};

// Taper the tube along its arc, all the way down to the curl at its tip.
// A few lengthwise ridges catch highlights from the brighter side of the tree.
function limb(b, nodes, radius, scale) {
  const points = nodes.map(([x, y, z]) => new THREE.Vector3(x, y, z).multiplyScalar(scale));
  const curve = new THREE.CatmullRomCurve3(points);
  const n = 3 * (points.length - 1), rs = 8;
  const tube = new THREE.TubeGeometry(curve, n, radius * scale, rs, false);
  const p = tube.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const u = i / n, pt = curve.getPointAt(u);
    for (let j = 0; j <= rs; j++) {
      const k = i * (rs + 1) + j;
      const size = (1.02 - 0.91 * u) * (1 + Math.sin(3 * j * TAU / rs + u * 3) * 0.1);
      v.fromBufferAttribute(p, k).lerp(pt, 1 - size);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  tube.computeVertexNormals();
  const dark = new THREE.Color(0x573342), light = new THREE.Color(0xbf7843), c = new THREE.Color();
  b.add(tube, 0, { colorFn: (x, y, z, nx, ny) =>
    c.copy(dark).lerp(light, clamp(0.59 + ny * 0.38 + 0.14 * Math.sin(3 * y - z), 0, 1)) });
}

// A folded six-vertex leaf with two differently lit sides. Most are
// gathered in fans, like the little pointed locks above the Tree's brow.
function leaves() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, -0.13, -0.4, -0.08, 0.38, 0, -0.47, 1, 0.4, -0.08, 0.38, 0, 0.1, 0.45, 0, -0.21, 0.45,
  ], 3));
  geo.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4, 0, 5, 1, 1, 5, 2, 2, 5, 3, 3, 5, 0]);
  geo.computeVertexNormals();
  return geo;
}

export function canopy(b, lobes, H, bloom) {
  const palette = bloom ? spring : autumn, k = H / 19.8;
  const rnd = mulberry32(6142), blade = leaves();
  const fan = (x, y, z, angle, l) => {
    for (let i = -2; i <= 2; i++) {
      const length = l * (1.12 + 0.24 * rnd() - 0.13 * Math.abs(i));
      b.add(blade.clone(), palette.tips[Math.floor(rnd() * palette.tips.length)], {
        x, y, z, s: length * 0.84, ry: angle + i * 0.49, rx: 0.05 + 0.89 * rnd(),
        rz: i * 0.39, order: 'YXZ', glow: 0.09, outline: false });
    }
  };
  function pad(x, y, z, r, a, bright, fringe) {
    const { shade, middle, light, tips } = palette;
    const base = bright ? middle : shade;
    cushion(b, x, y, z, r, 0.67 * r, a, base, bright ? tips[0] : light);
    for (let i = -2; i <= 2; i++) {
      const angle = a + i * 0.69;
      const radius = r * (0.31 + 0.235 * rnd()), d = r * (0.65 + 0.18 * rnd());
      const px = x + Math.sin(angle) * d, pz = z + Math.cos(angle) * d;
      const py = y + r * (0.31 * rnd() - 0.24);
      // Scalloped lower hem. Per-vertex colour varies across the rim as
      // well as from bottom to top, so the tiers still read from above.
      b.sphere(radius, 0, { x: px, y: py, z: pz, sy: 0.61, ws: 8, hs: 4,
        colorFn: (x, y, z, nx, ny) => ny < -0.2 ? base : ny > 0.56 ? tips[i + 2] : bright ? light : middle });
      if (fringe && Math.abs(i) !== 2) fan(px, py - radius * 0.18, pz, angle, radius * 1.07);
      if (bloom) {
        b.ico(radius * 0.29, i % 2 ? 0xffafbb : 0xfffaed, { x: px + Math.sin(angle) * radius * 0.78,
          y: py + radius * 0.32, z: pz + Math.cos(angle) * radius * 0.78, detail: 0, glow: 0.26, outline: false });
      }
    }
  }
  for (const L of lobes) {
    pad(L.x, L.y + (bloom ? 0.2 : 0), L.z, L.r * (bloom ? 1.04 : 1), L.ang, !!L.top, !L.top);
  }
  // Bend the branches back behind the four Starseed clusters. Those flowers
  // must remain in clear sight from the ground, in both seasons.
  for (const side of [-1, 1]) {
    const offset = side > 0 ? 0.48 : -0.55, reach = side > 0 ? 0.91 : 1.04;
    const twig = (points, radius) => limb(b, points.map(([x, y, z]) => [x * side * reach, y + offset, z]), radius, k);
    twig([[2.5, 9.1, -0.6], [5.3, 11.03, -0.82], [7.3, 12.33, -1.1], [9.25, 12.14, -1.31],
      [10.78, 12.73, -1.08], [12.4, 12.44, -0.87]], 0.88);
    twig([[8, 12.29, -1.24], [8.6, 13.13, -1.6], [8.35, 14.26, -1.92], [9.1, 15.22, -2]], 0.45);
    twig([[10.6, 12.72, -1.04], [11.5, 12.77, -0.17], [12.88, 12.17, 0.1], [13.53, 12.47, -0.12]], 0.24);
    for (const [x, y, z, r] of [[6.2, 14.45, -1.5, 3.5], [8.25, 14.8, -1.85, 2.18], [10.8, 13.44, -1.85, 2.21],
      [12.47, 12.6, 0.12, 1.36], [8.1, 14.15, 0.27, 1.32]]) {
      pad(x * k * side * reach, (y + offset) * k, z * k, r * k, side * 0.9, x > 8, true);
    }
    // A spray trailing under each low branch, with a tiny fruit at the tip.
    for (let i = 0; i < 3; i++) {
      const u = 10.4 + 1.12 * i, x = u * side * reach, y = 12.85 - 0.42 * i, h = y + offset;
      // Put the first two on the far side of the limb, behind the flowers.
      const z = i < 2 ? -1.24 : 0.52;
      const d = 1.6 + Math.sin(i * 4 + side) * 0.49;
      twig([[u, y + 0.5, -0.27], [u, y, z], [u - 0.13, y - d, z]], 0.064);
      for (let j = 0; j < 3; j++) fan(x * k, (h - d * j * 0.33) * k, z * k, j % 2 ? side : -side, (0.83 - 0.15 * j) * k);
      b.ico(0.142 * k, bloom ? 0xffadac : 0xffbc41, { x: (x - 0.13 * side * reach) * k, y: (h - d) * k,
        z: z * k, detail: 0, sy: 1.36, outline: false, glow: 0.5 });
    }
    // Fork the forward-reaching bough, leaving a window onto its blossom.
    limb(b, [[0.34, 11.69, 4.68], [side, 11.94 + offset, 5.05], [side * 1.64, 12.7 + offset, 5.15],
      [side * 2.81, 13.03 + offset, 5.61]], 0.32, k);
    pad(2.42 * k * side, (13 + offset) * k, 5.23 * k, 1.85 * k, side * 0.38, false, true);
    fan(side * 0.26 * k, 11.74 * k, 5.16 * k, side * 1.2, 0.85 * k);
    fan(0.38 * k, 12.12 * k, 6.14 * k, side * 0.86, 0.71 * k);
  }
  blade.dispose();
}
