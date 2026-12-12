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

/** Radius, height, optional amount of fluting and of vertical scallop. */
function profile(rows, n, phase = 0, lobes = 0, lean = 0) {
  const pos = [], idx = [];
  let prev;
  for (const [r, y, flute = 0, drop = 0] of rows) {
    const row = [];
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + phase, wave = cos(lobes * (a - phase)) * 0.76 + sin(3 * a + phase) * 0.24;
      const rr = r * (1 + flute * wave);
      row.push(i && r === 0 ? row[0] : pos.length / 3);
      if (!i || r) pos.push(lean * y * y + sin(a) * rr, y - drop * wave, cos(a) * rr);
    }
    if (prev) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (prev[i] !== prev[j]) idx.push(prev[i], prev[j], row[i]);
      if (row[i] !== row[j]) idx.push(row[i], prev[j], row[j]);
    }
    prev = row;
  }
  return surface(pos, idx);
}

function wash(low, high, mix) {
  const a = new THREE.Color(low), b = new THREE.Color(high), c = new THREE.Color();
  return (...p) => c.copy(a).lerp(b, clamp(mix(...p), 0, 1));
}

// Warm, flared roots running up into a slightly curved trunk. The trunk
// remains its own connected piece so distant proxies retain its silhouette.
function trunk(b, radius, height) {
  const r = radius;
  const g = profile([[0, -0.18], [1.32 * r, -0.15, 0.18], [r, 0.33, 0.14],
    [0.78 * r, height * 0.64, 0.055], [0.68 * r, height], [0, height]], 10, 0.17, 5, 0.009);
  b.add(g, 0, { colorFn: wash(0x62394a, 0xbd7840, (x, y, z) =>
    0.42 + 0.26 * sin(5 * Math.atan2(x, z) + y * 0.5) + 0.15 * sin(y * 2) + 0.08 * y) });
  for (let i = 0; i < 4; i++) {
    const a = i * 2.4 + 0.17, h = 0.28 + 0.085 * (i % 3);
    b.cyl(0.06, 0.13, h, 0x885033, { x: sin(a) * r, y: h * 0.33, z: cos(a) * r,
      ry: a, rx: -0.6, order: 'YXZ', seg: 5, open: true, outline: false });
  }
}

// Two facing sheets folded along a bright central vein. The leaves sit proud
// of the silhouette and catch light even from the foot of a tree.
const blade = () => surface(
  [0, 0, 0, -0.58, -0.12, 0.51, 0, -0.36, 1, 0.58, -0.12, 0.51, 0, 0.17, 0.48, 0, -0.16, 0.48],
  [0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4, 0, 5, 1, 1, 5, 2, 2, 5, 3, 3, 5, 0]);

/** An irregular tier of overlapping leafy cushions with light and dark folds. */
export function cushion(b, x, y, z, r, h, phase, lo, hi, leaves = 0) {
  const g = profile([[0, -0.72], [0.64, -0.56, 0.15, 0.12], [0.99, -0.17, 0.10, 0.13],
    [0.86, 0.44, 0.12, 0.06], [0.51, 0.85, 0.13], [0, 1]], 10, phase, 5);
  const colorFn = wash(lo, hi, (px, py, pz, nx, ny) => {
    const t = (py - y) / h;
    return 0.35 + 0.46 * t + 0.21 * ny + 0.13 * sin(6 * px + 2 * pz + phase);
  });
  b.add(g, 0, { x, y, z, sx: r, sz: r, sy: h, colorFn });
  for (let i = 0; i < leaves; i++) {
    const a = phase + TAU * i / leaves, sa = sin(a), ca = cos(a);
    const angle = a + 0.3, l = (0.37 + 0.09 * cos(i * 2.3)) * r;
    b.add(blade(), i % 3 ? hi : 0x78b345, { x: x + sa * r * 0.8, y: y + h * (0.19 + 0.19 * sin(i * 3.9)),
      z: z + ca * r * 0.8, sx: 0.8 * l, sy: l, sz: l, ry: angle, rz: 0.48, rx: 0.41, order: 'YXZ', outline: false });
  }
}

export function treeRound() {
  const b = new GB();
  trunk(b, 0.4, 2.7);
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + 0.5;
    b.cyl(0.11, 0.21, 1.29, 0x8c512f, { y: 1.96 + i * 0.14, x: sin(a) * 0.42, z: cos(a) * 0.42,
      ry: a, rx: 0.83, order: 'YXZ', seg: 6, open: true });
  }
  // Stagger the lobes so the underside rises around one side of the fork.
  const tones = [0x75b949, 0x92c84b, 0x99c63e, 0x71b74e, 0x8eb83d];
  cushion(b, 0, 3.12, 0, 1.47, 1.4, 0, 0x215d48, 0x94c34c);
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5 + 0.34;
    cushion(b, sin(a) * 1.03, 2.77 + 0.21 * sin(a * 2), cos(a) * 1.03, 1.04, 0.92, a, 0x276946, tones[i], 4);
  }
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 - 0.71;
    cushion(b, sin(a) * 0.79, 3.63 + 0.17 * cos(a), cos(a) * 0.79, 1.07, 1.0, a, 0x468632, 0xb6d94c, 4);
  }
  cushion(b, 0.12, 4.34, 0, 1.03, 0.86, 0.11, 0x629a34, 0xc7e35a, 4);
  return b.build();
}

const PINE_TIERS = [[1.54, 1.93, 1.96], [1.34, 1.85, 2.96], [1.06, 1.68, 3.84], [0.73, 1.54, 4.65]];

export function treePine(snow) {
  const b = new GB();
  trunk(b, 0.32, 2.6);
  const tiers = PINE_TIERS;
  for (let i = 0; i < tiers.length; i++) {
    const [r, h, y] = tiers[i], a = i * 0.63;
    // A dark turned-under lip (at least 1.55 m clearance at minimum scale).
    const rows = [[0, 0.12], [0.70, 0.095, 0.13, 0.06], [1, 0.085, 0.09, 0.083],
      [0.84, 0.29, 0.08, 0.11], [0.46, 0.61, 0.11, 0.04], [0.10, 0.965], [0, 1]];
    const colorFn = wash(snow ? 0x224f56 : 0x205747, snow ? 0x7cc0a6 : 0x92cb50,
      (x, py, z) => 0.17 + 0.52 * (py - y) / h + 0.09 * i + 0.12 * sin(Math.atan2(x, z) * 6 + a));
    b.add(profile(rows, 12, a, 6), 0, { y, sx: r, sz: r, sy: h, colorFn });
    if (snow) {
      const drift = [[0, 0.36], [0.77, 0.28, 0.07, 0.09], [0.9, 0.29, 0.065, 0.092],
        [0.81, 0.45, 0.046, 0.056], [0.21, 0.965], [0, 1.06]];
      b.add(profile(drift, 12, a, 6), 0, { y, sx: r, sz: r, sy: h, outline: false,
        colorFn: wash(0x94b5d6, 0xfffcf0, (x, py, z, nx, ny) => 0.52 + ny * 0.5) });
    }
  }
  return b.build();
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
