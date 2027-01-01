// Trees seen from below. Profiles run from root to crown, with one shared
// vertex at each pole. The scallops, seams and colour washes are baked into
// the same instanced geometry as the trunk. No extra draw per leaf.
import * as THREE from 'three';
import { GB } from './toon.js';
import { TAU, clamp } from './util.js';

const { cos, sin } = Math;

function surface(positions, indices) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Radius, height, fluting, vertical scallop and optional ring resolution.
 * Walk the two rims in angular order so the tips can afford fewer points. */
function profile(rows, n, phase = 0, lobes = 0, lean = 0) {
  const pos = [], idx = [];
  let prev;
  for (const [r, y, flute = 0, drop = 0, steps = n] of rows) {
    const row = [], count = r ? steps : 1;
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count + phase, wave = cos(lobes * (a - phase)) * 0.76 + sin(3 * a + phase) * 0.24;
      const rr = r * (1 + flute * wave);
      row.push(pos.length / 3);
      pos.push(lean * y * y + sin(a) * rr, y - drop * wave, cos(a) * rr);
    }
    if (prev) {
      const p = prev.length, q = row.length;
      for (let i = 0, j = 0; i < p || j < q;) {
        const u = prev[i % p], v = row[j % q];
        if ((i + 0.5) * q <= (j + 0.5) * p) {
          i++;
          if (p > 1) idx.push(u, prev[i % p], v);
        } else {
          j++;
          if (q > 1) idx.push(v, u, row[j % q]);
        }
      }
    }
    prev = row;
  }
  return surface(pos, idx);
}

function wash(low, high, mix) {
  const a = new THREE.Color(low), b = new THREE.Color(high), c = new THREE.Color();
  return (...p) => c.copy(a).lerp(b, clamp(mix(...p), 0, 1));
}

// Taper the trunk into the fork, then flare just inside the canopy.
// Each bough starts within the bole. Successive cross sections turn
// outwards, then up into the underside, so there are no visible end caps.
function fork(b, a, y, reach, rise, width, bark, extension = 0, bend = 0) {
  const g = profile([[width, 0], [width * (extension ? 0.54 : 0.76), rise * 0.45], [width * (extension ? 0.14 : 0.46), rise]], 6, a);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / rise, d = 0.02 + reach * (t + 0.19 * sin(t * Math.PI)) + extension * 0.36 * sin(t * 2.4);
    // Turn the final ring back into the narrow part of the pine tier.
    const offset = t > 0.9 ? d - bend : d;
    const u = p.getX(i), v = p.getZ(i);
    p.setXYZ(i, u + sin(a) * offset, y + rise * t + extension * t * t - (u * sin(a) + v * cos(a)) * (1 - t) * 0.88, v + cos(a) * offset);
  }
  g.computeVertexNormals();
  b.add(g, 0, { outline: false, colorFn: wash(extension ? 0x51313a : 0x764343, bark, (x, py, z, nx, ny) =>
    0.54 + 0.24 * ny + 0.17 * cos(11 * x + 4 * z) - (extension ? 0.72 : 0.29) * (py - y) / rise) });
}

function trunk(b, radius, height, pine = false) {
  const r = radius;
  const g = profile([[0, -0.18], [1.32 * r, -0.15, 0.18], [r, 0.33, 0.14],
    [0.78 * r, 1.48, 0.055], [pine ? 0.216 : 0.93 * r, 1.96, 0.09], [pine ? 0.105 : 1.40 * r, height], [0, height]], 10, 0.17, 5, 0.009);
  b.add(g, 0, { colorFn: wash(0x62394a, 0xbd7840, (x, y, z) =>
    0.42 - 0.37 * Math.max(0, y - 1.75) + 0.26 * sin(5 * Math.atan2(x, z) + y * 0.5) + 0.15 * sin(y * 2) + 0.08 * y) });
  for (let i = 0; i < 4; i++) {
    const a = i * 2.4 + 0.17, h = 0.28 + 0.085 * (i % 3);
    b.cyl(0.06, 0.13, h, 0x885033, { x: sin(a) * r, y: h * 0.33, z: cos(a) * r,
      ry: a, rx: -0.6, order: 'YXZ', seg: 5, open: true, outline: false });
  }
  for (let i = 0; i < 3; i++) {
    if (pine) fork(b, i * TAU / 3 + 0.42, 1.79 + i * 0.04, 0.64 + i * 0.052, 0.77, 0.143, 0xbe7844, 0.46, 0.31);
    else fork(b, i * TAU / 3 + 0.42, 1.38 + i * 0.085, 0.82 + i * 0.053, 1.24, r * 0.55, 0xbe7844, 0.46);
  }
}

// Leave the original Great Tree and high crowns alone. Closer to the
// eye the skirt rolls under itself, then draws up towards the stem.
export function cushion(b, x, y, z, r, h, phase, lo, hi, style) {
  const { n, lobes, rows, glow, paint } = style || {
    n: 10, lobes: 5, rows: [[0, -0.72], [0.64, -0.56, 0.15, 0.12], [0.99, -0.17, 0.10, 0.13],
      [0.86, 0.44, 0.12, 0.06], [0.51, 0.85, 0.13], [0, 1]],
  };
  const g = profile(rows, n, phase, lobes);
  const colorFn = paint || wash(lo, hi, (px, py, pz, nx, ny) => {
    const t = (py - y) / h;
    return 0.35 + 0.46 * t + 0.21 * ny + 0.13 * sin(6 * px + 2 * pz + phase);
  });
  b.add(g, 0, { x, y, z, sx: r, sz: r, sy: h, colorFn, glow });
}

const folded = [[0, -0.36], [0.40, -0.52, 0.08, 0.055, 9], [0.68, -0.69, 0.06, 0.106, 12],
  [0.90, -0.51, 0.049, 0.114, 24], [0.99, -0.29, 0.045, 0.106, 24], [1, 0.015, 0.043, 0.076, 16], [0.89, 0.45, 0.066, 0.04],
  [0.55, 0.83, 0.07, 0, 10], [0, 1]];

export function treeRound() {
  const b = new GB();
  trunk(b, 0.4, 2.82);
  const tones = [0x75b949, 0x92c84b, 0x99c63e, 0x71b74e, 0x8eb83d];
  cushion(b, 0, 3.12, 0, 1.47, 1.4, 0, 0x2c5f52, 0x94c34c, { lobes: 4, rows: garden, glow: 0.047 });
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5 + 0.34;
    cushion(b, sin(a) * 1.03, 2.77 + 0.21 * sin(a * 2), cos(a) * 1.03, 1.04, 0.92, a, 0x34725a, tones[i],
      { n: 16, lobes: 4, rows: folded, glow: 0.058 });
  }
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 - 0.71;
    cushion(b, sin(a) * 0.79, 3.63 + 0.17 * cos(a), cos(a) * 0.79, 1.07, 1.0, a, 0x468632, 0xb6d94c);
  }
  cushion(b, 0.12, 4.34, 0, 1.03, 0.86, 0.11, 0x629a34, 0xc7e35a);
  return b.build();
}

const PINE_TIERS = [[1.54, 1.93, 1.96], [1.34, 1.85, 2.96], [1.06, 1.68, 3.84], [0.73, 1.54, 4.65]];

export function treePine(snow) {
  const b = new GB();
  trunk(b, 0.32, 2.6, true);
  for (const [i, [r, h, y]] of PINE_TIERS.entries()) {
    const a = i * 0.63;
    // A dark turned-under lip (at least 1.55 m clearance at minimum scale).
    const rows = !i ? [[0, 0.26], [0.43, 0.185, 0.10, 0.048, 12], [0.66, 0.12, 0.06, 0.053, 18],
      [0.88, 0.080, 0.047, 0.063, 30], [0.99, 0.119, 0.047, 0.069, 42], [0.89, 0.27, 0.056, 0.084, 30],
      [0.46, 0.61, 0.09, 0.04, 16], [0.10, 0.965, 0, 0, 8], [0, 1]] : [[0, 0.12], [0.70, 0.095, 0.13, 0.06], [1, 0.085, 0.09, 0.083],
      [0.84, 0.29, 0.08, 0.11], [0.46, 0.61, 0.11, 0.04], [0.10, 0.965], [0, 1]];
    const colorFn = wash(snow ? 0x224f56 : 0x205747, snow ? 0x7cc0a6 : 0x92cb50,
      (x, py, z) => 0.17 + 0.52 * (py - y) / h + 0.09 * i + 0.12 * sin(Math.atan2(x, z) * 6 + a));
    const underside = wash(0x356e5c, snow ? 0x579688 : 0x598e60, (x, py, z) =>
      0.18 + 0.17 * sin(5 * Math.atan2(x, z) + 2) + 0.23 * cos(9 * Math.hypot(x, z)));
    b.add(profile(rows, 12, a, 6), 0, { y, sx: r, sz: r, sy: h, glow: i ? 0 : 0.038,
      colorFn: (x, py, z, nx, ny) => !i && ny < -0.42 ? underside(x, py, z) : colorFn(x, py, z) });
    if (snow) {
      // A rolled cuff of snow. Pull a few low points down, carrying the
      // return edge along so the lip keeps its thickness around each drip.
      const drift = [[0, 0.42], [0.76, 0.295, 0.04, 0.048, 10], [0.88, 0.27, 0.045, 0.056],
        [0.92, 0.32, 0.043, 0.057], [0.82, 0.45, 0.045, 0.038], [0.21, 0.965, 0, 0, 8], [0, 1.06]];
      const cap = profile(drift, 18, a, 5), p = cap.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const x = p.getX(j), z = p.getZ(j);
        if (Math.hypot(x, z) < 0.72) continue;
        const t = Math.atan2(x, z) - a - 0.7 * (i + 1);
        const drip = 0.115 * Math.max(0, cos(t)) ** 26 + 0.083 * Math.max(0, cos(t + 2.45)) ** 30;
        p.setY(j, p.getY(j) - drip / h);
      }
      cap.computeVertexNormals();
      b.add(cap, 0, { y, sx: r, sz: r, sy: h, outline: false,
        colorFn: wash(0x94b5d6, 0xfffcf0, (x, py, z, nx, ny) => 0.52 + ny * 0.5) });
    }
  }
  const model = b.build();
  // The branches extend past the trunk. Keep only the central bole when
  // the camera cuts through a pine, including the lean at its tip.
  model.geo.userData.trunkRadius = 0.285;
  return model;
}

// Gardens use the same turned hems at a smaller scale. Spend samples
// where the outline runs across the shoulder, not on the buried poles.
const garden = [[0, -0.42], [0.66, -0.69, 0.055, 0.1, 8], [0.94, -0.41, 0.056, 0.15, 14],
  [1, 0.03, 0.032, 0.081, 14], [0.84, 0.52, 0.05, 0.05, 10], [0.49, 0.86, 0.05, 0, 6], [0, 1]];
const shrub = [[0, -0.50], [0.66, -0.74, 0.06, 0.095, 8], [0.93, -0.46, 0.05, 0.11, 14],
  [1, -0.01, 0.038, 0.06, 16], [0.89, 0.42, 0.067, 0.067, 14],
  [0.64, 0.75, 0.085, 0.05, 10], [0.37, 0.93, 0.055, 0, 6], [0, 1]];

// A petal or fruit stem must meet the actual folded surface, even in
// a deep groove. Intersect just the cushion it belongs to at build time.
function seat(part, x, y, z, a, slope) {
  const d = new THREE.Vector3(sin(a), slope, cos(a)).normalize();
  const ray = new THREE.Ray(new THREE.Vector3(x, y, z), d);
  const p = part.attributes.position, t = new THREE.Triangle(), hit = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    t.setFromAttributeAndIndices(p, i, i + 1, i + 2);
    if (ray.intersectTriangle(t.a, t.b, t.c, false, hit)) return hit;
  }
  throw new Error('Missing cushion surface');
}

// A thin folded leaf with independent normals on its two sides.
function leaflet(b, pos, a, l) {
  const blade = [0, 0, 0, -0.30, 0.02, 0.44, 0, -0.18, 1, 0.30, 0.02, 0.44];
  const g = surface([...blade, ...blade], [0, 1, 2, 2, 3, 0, 4, 6, 5, 6, 4, 7]);
  b.add(g, 0, { x: pos.x, y: pos.y, z: pos.z, ry: a, rx: -0.25, rz: 0.50, order: 'YXZ', s: l, outline: false,
    colorFn: wash(0x397744, 0xa5d450, (x, y, z, nx, ny) => 0.57 + 0.40 * ny) });
}

export function bushCrown(alt = false, bloom = null) {
  const b = new GB();
  const shade = wash(0x2f6b4c, 0x5a9a58, t => t), sun = wash(0x5a9a58, 0xa0c465, t => t);
  const centers = alt ? [[0, 0.32, 0, 0.82, 0.45, 2.6], [0.39, 0.52, 0.28, 0.47, 0.43, 0.8],
    [-0.41, 0.46, 0.19, 0.42, 0.42, -1.5], [-0.18, 0.70, -0.16, 0.58, 0.48, -2.7]]
    : [[0, 0.32, 0, 0.82, 0.48, -2.0], [-0.37, 0.51, -0.07, 0.49, 0.46, -1.4],
      [0.075, 0.49, 0.445, 0.415, 0.38, 0.2], [0.23, 0.72, -0.14, 0.55, 0.54, 1.2]];
  for (const [i, [x, y, z, r, h, a]] of centers.entries()) {
    const hi = [0x7cb346, 0xa3c84b, 0x91c44c, 0xb9d854][i];
    const paint = bloom ? (u, v, w, nx, ny) => {
      const t = 0.58 * (v - y) / h + 0.4 * ny + 0.13 * sin(u * 11 + w * 9);
      return t < 0 ? shade(1 + t) : sun(t);
    } : wash(0x2b6745, hi, (u, v, w, nx, ny) =>
      0.22 + 0.56 * (v - y) / h + 0.21 * ny + 0.083 * sin(u * 11 + w * 9));
    cushion(b, x, y, z, r, h, a, 0x2b6745, hi, { rows: shrub, lobes: 3, paint, glow: 0.036 });
  }
  if (bloom) {
    const parts = b.parts.slice();
    // Paired hibiscus. Orient each flower on the actual outer cushion,
    // even where one shoulder rises behind another.
    const sites = alt ? [[0.26, 0.14], [0.99, 0.44], [1.78, 0.12], [2.57, 0.49],
      [3.40, 0.12], [4.14, 0.52], [4.97, 0.12], [5.74, 0.34]]
      : [[-0.16, 0.21], [0.59, 0.39], [1.37, 0.14], [2.16, 0.51],
        [2.96, 0.13], [3.72, 0.32], [4.57, 0.07], [5.34, 0.39]];
    for (const [a, elevation] of sites) {
      const axis = new THREE.Vector3(sin(a), elevation, cos(a)).normalize();
      const { point, normal } = outerFace(parts, new THREE.Vector3(0, 0.37, 0), axis);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.lerp(axis, 0.88).normalize());
      q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a * 3));
      bloom(b, new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition(point.addScaledVector(axis, -0.003)));
    }
  }
  return b.build();
}

// Find the first face seen along a ray looking in from outside the crown.
function outerFace(parts, origin, axis) {
  const ray = new THREE.Ray(origin.clone().addScaledVector(axis, 4), axis.clone().negate());
  const t = new THREE.Triangle(), hit = new THREE.Vector3(), point = new THREE.Vector3(), normal = new THREE.Vector3();
  let distance = Infinity;
  for (const part of parts) {
    const p = part.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      t.setFromAttributeAndIndices(p, i, i + 1, i + 2);
      if (!ray.intersectTriangle(t.a, t.b, t.c, true, hit)) continue;
      const d = ray.origin.distanceToSquared(hit);
      if (d < distance) {
        distance = d;
        point.copy(hit);
        t.getNormal(normal);
      }
    }
  }
  if (!Number.isFinite(distance)) throw new Error('Missing crown surface');
  return { point, normal };
}

function clusterFlower(b, pos, a, tilt, radius, phase) {
  const points = [0, 0, 0], indices = [];
  for (let i = 0; i < 5; i++) {
    const t = phase + i * TAU / 5, k = points.length / 3;
    for (const [dx, dy, depth] of [[-0.29, 0.41, 0.18], [-0.32, 0.78, 0.22],
      [-0.14, 0.97, 0.26], [0.17, 0.97, 0.29], [0.33, 0.73, 0.26], [0.28, 0.42, 0.18]]) {
      points.push(cos(t) * dx + sin(t) * dy, cos(t) * dy - sin(t) * dx, depth);
    }
    for (let j = k; j < k + 5; j++) indices.push(0, j + 1, j);
  }
  const g = surface(points, indices);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan(tilt), a, 0, 'YXZ'));
  const { x, y, z } = pos;
  b.add(g.applyQuaternion(q), 0, { x, y, z, s: radius, outline: false, glow: 0.59,
    colorFn: wash(0xffb899, 0xfff9df, (u, v, w) => Math.hypot(u - x, v - y, w - z) / radius) });
  const heart = new THREE.Vector3(0, 0, radius * 0.19).applyQuaternion(q).add(pos);
  b.add(new THREE.ConeGeometry(radius * 0.34, radius * 0.50, 5, 1, true).rotateX(Math.PI / 2).applyQuaternion(q),
    0xffb123, { x: heart.x, y: heart.y, z: heart.z, outline: false, glow: 0.26 });
}

// Four latitudes, rolled in at the stem. The cheek faces out from the tree. Each fruit
// sits half in the leaves: further out it reads as a bauble floating beside the crown.
function orchardFruit(b, pos, a, r, orange, fall) {
  const x = pos.x + sin(a) * 0.066, z = pos.z + cos(a) * 0.066, y = pos.y - fall;
  const g = profile([[0, -0.99], [0.69, -0.72, 0, 0, 6], [1, -0.06],
    [0.84, 0.55, 0, 0, 8], [0.39, 0.92, 0, 0, 5], [0, 0.73]], 10, a);
  const cheek = wash(orange ? 0xff9f2e : 0xea4b45, orange ? 0xffdf79 : 0xff9674, (u, v, w, nx, ny, nz) =>
    0.015 + 0.94 * Math.max(0, 0.78 * (nx * sin(a + 0.52) + nz * cos(a + 0.52)) + ny * 0.61) ** 3);
  b.add(g, 0, { x, y, z, s: r, outline: false, colorFn: cheek, glow: 0.30 });
  const stem = new THREE.Vector3(x, y + 0.68 * r, z);
  const tip = pos.clone().lerp(stem, -0.12);
  const rod = new THREE.CylinderGeometry(0.014, 0, tip.distanceTo(stem), 3, 1, true);
  rod.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().sub(stem).normalize()));
  const center = tip.lerp(stem, 0.5);
  b.add(rod, 0x774730, { x: center.x, y: center.y, z: center.z, outline: false });
  leaflet(b, stem.lerp(center, 0.74), a + 1.16, r * 1.66);
}

export function orchardCrown(variant, rng) {
  const b = new GB(), plum = !variant;
  const bole = profile([[0, -0.20], [0.46, -0.08, 0.26], [0.29, 0.30, 0.18], [0.20, 1.6, 0.04],
    [0.24, 2.19, 0.09, 0, 8], [0.39, 3.19, 0.1, 0, 6], [0, 3.21]], 10, 0.31, 5, 0.012);
  b.add(bole, 0, { x: -0.055, colorFn: wash(0x75443a, 0xb47b4f, (x, y, z) =>
    0.39 + 0.25 * sin(Math.atan2(x, z) * 4 + y) + 0.13 * cos(y * 3)) });
  b.parts.at(-1).userData.leafPrint = -1;
  // Keep the old layout stream. The cap used two draws, then each
  // side used four. There were five flowers per spray or three fruits.
  const turn = rng() * 0.73, top = 3.89 + 0.36 * rng();
  const lo = plum ? 0xc9587f : 0x2f6b4c, hi = plum ? 0xffb3cd : 0xa9cf5c;
  function mound(x, y, z, r, h, a, high) {
    const mid = plum ? 0xf284ac : variant === 1 ? 0x7fb648 : 0x66af4e;
    const low = wash(lo, mid, t => t), light = wash(mid, hi, t => t);
    const paint = (u, v, w, nx, ny) => {
      const t = (v - y) / h * 0.73 + ny * 0.28 + 0.14 * sin(5 * u + 3 * w + a) + (high ? 0.19 : 0);
      if (!plum) return t > 0 ? light(t) : low(1 + t);
      // Deepen the contact folds between neighbouring puffs.
      const fold = Math.max(0, 0.82 - (u * sin(a) + w * cos(a) - x * sin(a) - z * cos(a)) / r);
      const blush = t - (high ? 0.07 : 0.88 * fold);
      const petal = blush > 0 ? light(blush) : low(1 + blush * 1.55);
      return petal.multiplyScalar(1 - 0.34 * Math.min(1, fold * (high ? 0.25 : 1.4)));
    };
    cushion(b, x, y, z, r, h, a, lo, hi, { n: 10, lobes: high ? 3 : 4, paint, glow: plum ? 0.38 : 0.089,
      rows: high ? [[0, -0.48], [0.71, -0.54, 0.09, 0.13, 6], [1, -0.04, 0.044, 0.10, 11],
        [0.88, 0.47, 0.05, 0.05, 10], [0.51, 0.85, 0.051, 0, 7], [0, 1]] : garden });
    const part = b.parts.at(-1);
    part.userData.leafPrint = 1;
    return part;
  }
  mound(0.22 + turn * 0.34, top, -0.20, 1.45, 1.05, turn, true);
  mound(-0.70, top - 0.30 + 0.18 * sin(turn * 7), 0.35, 1.31, 1.015, turn + 1, true);
  const spray = plum ? Array.from({ length: 15 }, () => rng()) : [];
  for (let j = 0; j < 5; j++) {
    const a = j * TAU / 5 + turn, d = 1.03 + 0.17 * rng(), x = sin(a) * d, z = cos(a) * d;
    const y = 2.96 + rng() * 0.45, r = 0.99 + rng() * 0.22, h = 0.85 + rng() * 0.21;
    if (j % 2 === 0) {
      fork(b, a, 1.52 + j * 0.091, d, y - 1.46 - j * 0.091, 0.156, 0xad7446);
      b.parts.at(-1).userData.leafPrint = -1;
    }
    const part = mound(x, y, z, r, h, a, false);
    if (plum) {
      for (let i = 0; i < 5; i++) {
        const t = a + [-0.62, -0.31, -0.44, 0.26, 0.54][i] + rng() * 0.06;
        const slope = [-0.32, -0.37, -0.039, -0.09, -0.29][i] + rng() * 0.055;
        clusterFlower(b, seat(part, x, y, z, t, slope), t, slope, 0.115 + 0.014 * rng(), t * 7);
      }
    } else {
      for (const k of [-1, 0, 1]) {
        const t = a + k * 0.742 + (rng() - 0.5) * 0.13;
        const slope = (k === 0 ? -0.53 : -0.10) + (rng() - 0.5) * 0.27;
        orchardFruit(b, seat(part, x, y, z, t, slope), t, 0.125 + 0.005 * sin(3 * t), variant === 1, k ? 0.11 : 0.125);
      }
    }
  }
  if (plum) {
    const puffs = b.parts.filter(g => g.userData.leafPrint === 1);
    for (let j = 0; j < 5; j++) {
      const a = turn + j * TAU / 5 + spray[3 * j] * 0.24, tilt = 0.14 + 0.24 * spray[3 * j + 1];
      const axis = new THREE.Vector3(sin(a), tilt, cos(a)).normalize();
      const { point, normal } = outerFace(puffs, new THREE.Vector3(0, top, 0), axis);
      clusterFlower(b, point, Math.atan2(normal.x, normal.z), normal.y, 0.117 + 0.012 * spray[3 * j + 2], a);
    }
  }
  return b;
}

function frond(length, lift, drop) {
  // Curved in three dimensions, with a raised spine, folded underside and
  // incised edges. A single continuous frond all the way to the tip.
  const pos = [], idx = [];
  const widths = [0.035, 0.25, 0.36, 0.23, 0.39, 0.34, 0.20, 0.30, 0.19, 0.12, 0.01];
  for (let i = 0; i < widths.length; i++) {
    const k = i / (widths.length - 1), w = widths[i], bend = k * k;
    const y = lift * (1 - (1 - k * 1.8) ** 2) - drop * bend, z = k * length;
    pos.push(-w, y - w * 0.32, z, 0, y + 0.05, z, w, y - w * 0.32, z + w * 0.12, 0, y - 0.03, z);
    if (!i) continue;
    const v = i * 4;
    for (let j = 0; j < 4; j++) {
      const a = v + j, b = v + (j + 1) % 4;
      idx.push(a - 4, a, b, a - 4, b, b - 4);
    }
  }
  return surface(pos, idx);
}

export function treePalm() {
  const b = new GB();
  for (let i = 0; i < 7; i++) {
    const a = i / 7, x = 0.92 * sin(a * 1.6), dx = 0.92 * sin((a + 1 / 7) * 1.6) - x, r = 0.265 - 0.013 * i;
    b.cyl(r * 0.85, r, 0.77, i % 2 ? 0xae6639 : 0xc78344, { x: x + dx / 2, y: i * 0.68 + 0.34, rz: -Math.atan2(dx, 0.68), seg: 8 });
    b.cyl(r * 1.04, r, 0.075, 0x774338, { x, y: i * 0.68 + 0.018, rz: -Math.atan2(dx, 0.68), seg: 8, open: true, outline: false });
  }
  const dark = 0x217257;
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, upper = i >= 7;
    const green = wash(dark, upper ? 0xc3e055 : 0x91ce46, (x, y, z, nx, ny) =>
      0.42 + (y - 4.65) * 0.24 + 0.22 * ny + 0.1 * cos(i * 3));
    b.add(frond(upper ? 1.48 : 2.33, upper ? 0.93 : 0.48, upper ? 0.15 : 0.87 + 0.25 * cos(i * 3)),
      0, { x: 0.92, y: 4.72, ry: a, colorFn: green });
  }
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4;
    b.sphere(0.21, i % 2 ? 0xce8137 : 0x95522a, { x: 0.92 + sin(a) * 0.21, y: 4.54 + sin(i * 3) * 0.11,
      z: cos(a) * 0.21, sy: 1.22, ws: 7, hs: 5 });
  }
  return b.build();
}

// Fitting ellipsoids to a palm's folded leaves joins them into a single disc.
// Keep the same profile and orientation at distance, with far fewer segments.
// The other trunks have flared feet which a fitted primitive would shorten.
export function treeProxy(type) {
  const b = new GB(), parts = [];
  if (type === 'tree_palm') {
    for (let i = 0; i < 3; i++) {
      const a = i / 3, x = 0.92 * sin(a * 1.6), dx = 0.92 * sin((a + 1 / 3) * 1.6) - x;
      b.cyl(0.23 - i * 0.03, 0.26 - i * 0.03, 1.69, 0xae6b3b, { x: x + dx / 2,
        y: (a + 1 / 6) * 4.76, rz: -Math.atan2(dx, 4.76 / 3), seg: 5, open: true, outline: false });
      parts.push('cyl');
    }
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, upper = i >= 7, l = upper ? 1.48 : 2.33, h = upper ? 0.93 : 0.48;
      const y = h * 0.36 - (upper ? 0.15 : 0.87 + 0.25 * cos(i * 3));
      const geom = surface([0, 0, 0, -0.39, h - 0.24, l * 0.48, 0.39, h - 0.24, l * 0.48, 0, y, l,
        0, h - 0.11, l * 0.48, 0, h - 0.30, l * 0.48],
        [0, 1, 4, 1, 3, 4, 3, 2, 4, 2, 0, 4, 0, 5, 1, 1, 5, 3, 3, 5, 2, 2, 5, 0]);
      b.add(geom, upper ? 0x92bf46 : 0x62a747, { x: 0.92, y: 4.72, ry: a, outline: false });
      parts.push('frond');
    }
  } else if (type === 'tree_round') {
    b.cyl(0.28, 0.43, 2.7, 0x905033, { y: 1.35, seg: 6, open: true, outline: false });
    parts.push('cyl');
    for (let i = 0; i <= 5; i++) {
      const a = i * TAU / 5 + 0.34, top = i === 5;
      const g = profile([[0, -0.74], [1.0, -0.15], [0.84, 0.52], [0, 1]], 6, a);
      b.add(g, 0, { x: top ? 0 : sin(a) * 1.02, y: top ? 3.96 : 2.94 + 0.19 * sin(a * 2),
        z: top ? 0 : cos(a) * 1.02, s: top ? 1.6 : 1.13, sy: top ? 1.30 : 1.17, outline: false,
        colorFn: wash(0x286947, top ? 0xc7e35a : 0x94c34c, (x, y, z, nx, ny) => 0.4 + 0.39 * ny + 0.24 * (y - 3.4)) });
      parts.push('crown');
    }
  } else if (type === 'tree_pine' || type === 'tree_snow') {
    b.cyl(0.19, 0.33, 2.6, 0x854a31, { y: 1.3, seg: 6, open: true, outline: false });
    parts.push('cyl');
    const snow = type === 'tree_snow';
    for (const [i, [r, h, y]] of PINE_TIERS.entries()) {
      const rows = [[0, 0.08], [r, 0.09 * h, 0.07, 0.12], [0.83 * r, 0.35 * h, 0.05, 0.12], [0, h]];
      b.add(profile(rows, 9, i * 0.63, 4), 0, { y, outline: false, colorFn: (x, py) => {
        if (py - y < h * 0.21) return snow ? 0x366966 : 0x397648;
        if (snow) return 0xf0f9ff;
        return i > 1 ? 0x83bf50 : 0x65a94b;
      } });
      parts.push('cone');
    }
  } else return null;
  const geo = b.build().geo;
  geo.userData.parts = parts;
  return geo;
}
