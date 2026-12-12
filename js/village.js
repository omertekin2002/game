// Market day in Sprout Village. Baked to two batches: the stalls, orchards
// and furniture, then the little things that read from the footpaths.
import * as THREE from 'three';
import { GB, U } from './toon.js';
import { mulberry32, TAU } from './util.js';
import { starShape } from './props.js';

const { sin, cos, PI } = Math;
const wood = 0x8f472b, edge = 0x5b3341, plank = 0xc5763b, oak = 0xe6a257;
const gold = 0xffbe39, butter = 0xffecae, cream = 0xfff4cd, jade = 0x19736e;
const red = 0xf25148, rose = 0xff8c99, leaf = 0x548636, lime = 0x93c63e;
const small = { seg: 7, outline: false }, bead = { ws: 7, hs: 4, outline: false };

const woodSet = [0xb75f34, 0xd67a40, 0xca6f36, 0xe89344];
const flowers = [[0xff6059, 0xffc351, 0xff9373], [0xa784ff, 0xfff1e0, 0xee82ba], [0xffc020, cream, 0xf98348]];

function gem(b, x, y, z, s, color) {
  b.add(new THREE.OctahedronGeometry(s), color, { x, y, z, sy: 1.4, glow: 0.43, outline: false });
}

function sprig(b, x, y, z, a, s, color, lift = 0.38) {
  b.ico(1, color, { x: x + sin(a) * s * 0.48, y: y + lift * s * 0.5, z: z + cos(a) * s * 0.48,
    ry: a, rx: -lift, order: 'YXZ', sx: s * 0.24, sy: s * 0.11, sz: s * 0.63, detail: 0, outline: false });
}

// Cupped petals, with a curved lip and a darker fold under each petal.
// A second fan inside gives a visible underside when seen from the path.
function bloom(n) {
  const pos = [];
  for (let i = 0; i < n; i++) {
    const a = TAU * i / n;
    const pt = (r, k, z) => [cos(a + k / n) * r, sin(a + k / n) * r, z];
    const heart = pt(0.12, 0, -0.02), rib = pt(0.66, 0, 0.09);
    const rim = [pt(0.47, -PI, 0.16), pt(0.88, -2.14, 0.207), pt(1, 0, 0.178),
      pt(0.88, 2.14, 0.207), pt(0.47, PI, 0.16), heart];
    for (let j = 0; j < rim.length; j++) pos.push(...rib, ...rim[j], ...rim[(j + 1) % rim.length]);
    pos.push(...rim[0], ...rim[4], ...rim[2], ...rim[0], ...rim[2], ...rim[1],
      ...rim[2], ...rim[4], ...rim[3], ...heart, ...rim[4], ...rim[0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
const petals = [bloom(6), bloom(9)];
function daisy(b, x, y, z, a, r, color, sunflower = false) {
  b.add(petals[sunflower ? 1 : 0].clone(), color, { x, y, z, ry: a, rx: -0.63, order: 'YXZ', s: r,
    rz: sin(a * 5), outline: false, glow: 0.24 });
  b.ico(r * (sunflower ? 0.47 : 0.35), sunflower ? 0x934331 : gold, {
    x: x + sin(a) * r * 0.11, y: y + r * 0.07, z: z + cos(a) * r * 0.11, detail: 0, outline: false, glow: 0.18 });
}

function bouquet(b, x, y, z, variant, s, rng) {
  const colors = flowers[variant];
  const n = s > 1 ? 11 : 7;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, offset = Math.sqrt(i / n) * s;
    const u = x + sin(a) * offset * 0.28, v = z + cos(a) * offset * 0.23;
    const h = (0.58 - offset * 0.19 + rng() * 0.15) * s;
    b.cyl(0.008, 0.017, h, leaf, { x: u, y: y + h * 0.5, z: v, seg: 4, open: true, outline: false });
    sprig(b, u, y + h * 0.28, v, a, s * 0.26, i % 2 ? leaf : lime, 0.84);
    daisy(b, u, y + h, v, i < 3 ? a * 0.18 : a, (0.1 + rng() * 0.064) * s, colors[i % 3], variant === 2);
  }
}

function fruit(b, x, y, z, r, color, top = false) {
  b.sphere(r, color, { ...bead, x, y, z, sy: 0.91, glow: 0.085 });
  if (!top) return;
  const a = x * 27 + z * 17;
  b.cyl(r * 0.073, r * 0.091, r * 0.55, wood, { x, y: y + r, z, seg: 4, outline: false });
  sprig(b, x, y + r, z, a, r * 0.94, leaf, 0.23);
  b.ico(r * 0.13, butter, { x: x + r * 0.41, y: y + r * 0.5, z: z + r * 0.64, detail: 0, outline: false, glow: 0.56 });
}

// A bolt of canvas draped over a ridge. The stripes share their edge
// vertices, but each has its own rolled, gold-bound scallop at the front.
function awning(b, w, tint, dark) {
  const n = 9;
  const stripes = [
    [-1.14, 2.08], [-0.86, 2.18], [-0.58, 2.32], [-0.36, 2.56], [-0.21, 2.73],
    [-0.1, 2.75], [0.17, 2.58], [0.48, 2.34], [0.79, 2.19], [1.22, 2.1],
  ];
  for (let i = 0; i < n; i++) {
    const x0 = w * (i / n - 0.5), x1 = x0 + w / n;
    const paint = i % 2 ? cream : tint;
    const verts = [], underside = [], taping = [];
    const quad = (v, a, c, d, e) => v.push(...a, ...c, ...d, ...a, ...d, ...e);
    const plane = (v, color) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      b.add(geo, color, { flat: true, outline: false, glow: 0.08 });
    };
    for (let j = 1; j < stripes.length; j++) {
      const [az, ay] = stripes[j - 1], [cz, cy] = stripes[j];
      const left = [x0, ay, az], right = [x1, ay, az], nextL = [x0, cy, cz], nextR = [x1, cy, cz];
      quad(verts, left, nextL, nextR, right);
      quad(underside, left, right, nextR, nextL);
    }
    const scallop = (j, dh) => {
      const u = j / 6;
      return [x0 + u * (x1 - x0), 1.974 - sin(PI * u) * 0.168 + dh, 1.244 + sin(PI * u) * 0.027];
    };
    for (let j = 0; j < 6; j++) {
      const l = scallop(j, 0), r = scallop(j + 1, 0);
      const a = [l[0], 2.102, 1.22], c = [r[0], 2.102, 1.22];
      quad(verts, a, l, r, c);
      quad(underside, a, c, r, l);
      quad(taping, l, scallop(j, -0.038), scallop(j + 1, -0.038), r);
    }
    plane(verts, paint); plane(underside, i % 2 ? 0xffc579 : dark); plane(taping, gold);
    if (!(i % 2)) gem(b, (x0 + x1) / 2, 1.965, 1.283, 0.041, butter);
  }
  for (const x of [w / 2, -w / 2]) {
    b.tube(stripes.map(([z, y]) => [x, y, z]), 0.035, gold, { tseg: 14, rs: 5 });
    b.sphere(0.093, gold, { ...bead, x, y: 2.1, z: 1.22 });
  }
  b.cyl(0.05, 0.05, w + 0.08, wood, { y: 2.071, z: 1.18, rz: PI / 2, ...small });
}

function wheel(b, x, z, tint) {
  const y = 0.436;
  b.torus(0.37, 0.075, edge, { x, y, z, ry: PI / 2, ts: 15, rs: 5 });
  b.torus(0.341, 0.047, oak, { x: x * 1.032, y, z, ry: PI / 2, ts: 15, rs: 4, outline: false });
  for (let j = 0; j < 4; j++) b.box(0.061, 0.72, 0.053, plank, { x, y, z, rx: j * PI / 4, outline: false });
  b.cyl(0.12, 0.12, 0.29, tint, { x, y, z, rz: PI / 2, seg: 8 });
  b.cyl(0.066, 0.066, 0.318, gold, { x, y, z, rz: PI / 2, ...small });
}

function barrow(florist, rng) {
  const b = new GB(), w = florist ? 2.43 : 2.94;
  const tint = florist ? 0xea535e : 0x24aaa2, dark = florist ? 0xad3853 : 0x166772;
  const top = 0.807;
  b.box(w, 0.52, 1.12, wood, { y: 0.49 });
  b.box(w + 0.09, 0.092, 1.22, oak, { y: top - 0.046 });
  for (let j = 0; j < 12; j++) {
    const x = (j - 5.5) * w / 12;
    for (const z of [-0.557, 0.557]) b.box(w / 12 - 0.02, 0.436, 0.048, woodSet[(j * 7) % 4], { x, y: 0.492, z, outline: false });
  }
  for (const z of [-0.59, 0.59]) {
    for (const y of [0.29, 0.684]) b.box(w, 0.078, 0.041, dark, { y, z, outline: false });
    for (let i = -2; i <= 2; i++) gem(b, i * w / 6, 0.48, z * 1.02, 0.069, i % 2 ? gold : cream);
  }
  for (const sign of [-1, 1]) {
    const x = sign * (w * 0.5 - 0.072);
    wheel(b, x + 0.176 * sign, 0, tint);
    for (const z of [-0.51, 0.51]) {
      b.box(0.106, 2.29, 0.106, wood, { x, y: 1.108, z });
      for (const y of [0.26, 0.73, 1.87]) b.box(0.155, 0.094, 0.155, gold, { x, y, z, outline: false });
    }
    b.box(0.082, 0.106, 2.26, plank, { x, z: 0.034, y: 2.032 });
    b.cyl(0.068, 0.081, 0.89, edge, { x, y: 2.47, z: -0.15, ...small });
    b.sphere(0.115, gold, { ...bead, x, y: 2.915, z: -0.15 });
    const px = x + 0.11 * sign;
    b.cyl(0.018, 0.018, 0.43, edge, { x: px, y: 1.92, z: 0.91, ...small });
    b.lathe([[0.054, -0.191], [0.135, -0.119], [0.152, 0.034], [0.12, 0.14], [0.075, 0.19]],
      0xffb641, { x: px, y: 1.68, z: 0.91, seg: 9, glow: 0.84 });
    for (const h of [0.193, -0.193]) b.cyl(0.084, 0.084, 0.045, dark, { x: px, y: 1.68 + h, z: 0.91, ...small });
    gem(b, px, 1.364, 0.91, 0.061, red);
  }
  awning(b, w + 0.72, tint, dark);
  // A padded perch in the middle, just above the fruit boxes. The little
  // finches in market/finches.js can turn to greet visitors on either side.
  b.cyl(0.39, 0.44, 0.114, dark, { y: top + 0.057, seg: 14 });
  b.cyl(0.404, 0.425, 0.034, gold, { y: top + 0.097, seg: 14, outline: false });
  b.cyl(0.368, 0.398, 0.044, tint, { y: top + 0.136, seg: 14, outline: false });
  // A painted shop emblem stands proud of the ridge. No lettering: the same
  // berry or flower that is on sale is the sign, readable across the square.
  b.cyl(0.412, 0.412, 0.125, dark, { y: 2.79, z: 0.23, rx: PI / 2, seg: 16 });
  b.torus(0.388, 0.046, gold, { y: 2.79, z: 0.304, rs: 5, ts: 16, outline: false });
  b.cyl(0.345, 0.345, 0.03, butter, { y: 2.79, z: 0.308, rx: PI / 2, seg: 16, outline: false });
  if (florist) {
    for (let i = 0; i < 6; i++) {
      const a = TAU * i / 6;
      b.sphere(0.116, red, { ...bead, x: 0.159 * sin(a), y: 2.79 + 0.159 * cos(a), z: 0.337, sz: 0.6 });
    }
    b.sphere(0.106, gold, { ...bead, y: 2.79, z: 0.39, sz: 0.58 });
    for (const j of [-2, -1, 1, 2]) {
      const x = Math.sign(j) * (Math.abs(j) === 2 ? 0.946 : 0.674);
      const z = j % 2 ? 0.236 : -0.248, h = j % 2 ? 0.21 : 0.37;
      b.cyl(0.211, 0.135, h, [0x358996, cream, 0xb64446][2 - Math.abs(j)], { x, y: top + h / 2, z, seg: 9 });
      b.cyl(0.228, 0.222, 0.061, gold, { x, y: top + h - 0.04, z, ...small });
      bouquet(b, x, top + h * 0.72, z, (j + 3) % 3, (j % 2 ? 0.83 : 1.08) + rng() * 0.13, rng);
    }
  } else {
    fruit(b, -0.085, 2.762, 0.349, 0.162, red, true);
    fruit(b, 0.113, 2.721, 0.364, 0.135, 0xf37c26, true);
    for (const j of [-1, 1]) {
      const x = j * 0.944;
      b.box(0.851, 0.16, 1.024, wood, { x, y: top + 0.08 });
      for (const z of [-0.509, 0.509]) {
        b.box(0.858, 0.195, 0.074, oak, { x, y: top + 0.105, z, outline: false });
        for (const u of [-0.31, 0.31]) b.ico(0.028, wood, { x: x + u, y: top + 0.118, z: z * 1.08, detail: 0, outline: false });
      }
      const color = j < 0 ? 0xff593b : 0xa3ce36;
      for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++)
        fruit(b, x + 0.266 * (col - 1), top + 0.204 + rng() * 0.04, 0.244 * (row - 1.5), 0.141, color);
      for (let row = 0; row < 3; row++) for (const offset of [-0.135, 0.135])
        fruit(b, x + offset, top + 0.412 + rng() * 0.02, (row - 1) * 0.259, 0.136, row === 0 ? 0xffac21 : color, true);
    }
  }
  return b;
}

// Espalier-like branches carry flat sprays of blossom or small, bright
// clusters of fruit. Keep a clear band under the crown above the footpath.
function orchard(variant, rng) {
  const b = new GB();
  const colors = [
    [0x9b435e, 0xd75975, 0xfc8595, 0xffabb2, 0xffccc4],
    [0x255f47, 0x397b44, 0x68a237, 0x91bb43, 0xbdcf54],
    [0x22605a, 0x267958, 0x50a657, 0x77bf69, 0xb0d861],
  ][variant];
  const bark = 0x85423c;
  b.cyl(0.164, 0.336, 2.72, bark, { y: 1.16, seg: 8, rz: -0.081 });
  for (let j = 0; j < 5; j++) {
    const a = TAU * j / 5;
    b.ico(1, j % 2 ? bark : wood, { x: sin(a) * 0.24 - 0.09, y: 0.061, z: cos(a) * 0.24,
      sx: 0.162, sy: 0.184, sz: 0.432, ry: a, rx: 0.37, order: 'YXZ', detail: 0, outline: false });
  }
  for (let j = 0; j < 6; j++) {
    const a = j * 2.4, r = 1.04 + 0.28 * rng();
    const x = j ? sin(a) * r : 0.12, z = j ? cos(a) * r : -0.145;
    const y = j ? 2.73 + 0.85 * rng() : 3.89 + 0.36 * rng();
    if (j) b.tube([[0, 1.3 + j * 0.133, 0], [x * 0.7, y - 0.84, z * 0.7], [x, y, z]], 0.112,
      bark, { tseg: 4, rs: 5 });
    const w = j ? 0.93 + rng() * 0.38 : 1.72, h = j ? 0.69 + rng() * 0.23 : 1.05;
    const spray = (u, v, t, k) => b.ico(1, 0, {
      x: u, y: v, z: t, sx: w * k, sy: h * k, sz: w * k * 0.87, ry: a, detail: 1,
      jitter: 0.084, seed: j * 0.17, flat: false, glow: variant ? 0 : 0.12,
      colorFn: (px, py, pz) => colors[Math.min(4, Math.max(0, Math.floor(2.1 + (py - v) / (h * k) * 2.26 + sin(px * 7 + pz * 5) * 0.39)))],
    });
    spray(x, y, z, 1);
    spray(x + w * 0.55 * cos(a), y + h * 0.53, z - w * 0.53 * sin(a), 0.615);
    if (!variant) {
      for (let i = 0; i < 7; i++) {
        const t = a + (rng() - 0.5) * 2.44, k = (rng() - 0.5) * 1.21;
        const u = x + sin(t) * w * 0.94 * cos(k), v = y + sin(k) * h, l = z + cos(t) * w * 0.94 * cos(k);
        daisy(b, u, v, l, t, 0.11 + rng() * 0.109, i % 3 === 0 ? rose : 0xffdfcf);
      }
    } else if (j) {
      for (let i = 0; i < 4; i++) {
        const t = a + i * 0.72 - 1.08, k = 0.39 + 0.81 * rng(), f = 0.136 + rng() * 0.077;
        const u = x + sin(t) * w * 0.89 * cos(k), v = y - sin(k) * h, l = z + cos(t) * w * 0.89 * cos(k);
        fruit(b, u, v, l, f, variant === 1 ? (i % 2 ? 0xff7623 : 0xffac2f) : (i % 2 ? 0xf84937 : 0xff7454), true);
      }
    }
  }
  return b;
}

function gardenBench() {
  const b = new GB();
  for (const x of [-0.912, 0.912]) {
    for (const z of [-0.24, 0.24]) b.box(0.156, 0.62, 0.152, jade, { x, y: 0.131, z });
    b.box(0.14, 0.83, 0.131, jade, { x, y: 0.672, z: -0.304, rx: -0.12 });
    b.box(0.139, 0.094, 0.639, plank, { x, y: 0.63, z: -0.052 });
    b.cyl(0.059, 0.082, 0.203, jade, { x, y: 0.537, z: 0.195, seg: 6 });
    b.sphere(0.099, gold, { x, y: 1.091, z: -0.351, ...bead });
  }
  for (let i = 0; i < 3; i++)
    b.box(2.318, 0.094, 0.213, i % 2 ? plank : oak, { y: 0.4, z: 0.068 + 0.234 * (i - 1) });
  for (let i = 0; i < 2; i++) {
    b.box(2.392, 0.185, 0.074, i ? plank : oak, { y: 0.705 + i * 0.216, z: -0.205 - i * 0.026, rx: -0.12 });
    for (const x of [-0.94, 0.94]) b.ico(0.034, butter, { x, y: 0.706 + i * 0.216, z: -0.169 - i * 0.026, detail: 0, outline: false });
  }
  b.cyl(0.222, 0.222, 0.07, jade, { y: 0.84, z: -0.164, rx: PI / 2, seg: 12 });
  b.shape(starShape(0.157, 0.083), 0.028, butter, { y: 0.84, z: -0.117, bevel: 0.009, glow: 0.24, outline: false });
  return b;
}

function bed(veg, v, rng) {
  const b = new GB(), w = veg ? 3.03 : 2.4, d = veg ? 1.61 : 0.86, h = veg ? 0.233 : 0.416;
  const color = veg ? woodSet[v] : [0x21908a, 0xba6046, 0x487ca1][v];
  b.box(w, h + 0.12, d, color, { y: h / 2 - 0.06 });
  b.box(w - 0.13, 0.062, d - 0.13, edge, { y: h });
  for (const sign of [-1, 1]) {
    const z = (d * 0.5 - 0.036) * sign, x = (w * 0.5 - 0.037) * sign;
    b.box(w + 0.056, 0.082, 0.112, veg ? plank : oak, { y: h, z });
    b.box(0.11, 0.082, d + 0.05, veg ? plank : oak, { y: h, x });
    for (const s of [-1, 1]) b.box(0.128, h + 0.24, 0.128, veg ? wood : butter, { x, y: h / 2 + 0.028, z: z * s, outline: false });
    if (!veg) {
      b.box(w, 0.048, 0.02, gold, { y: 0.118, z: sign * (d / 2 + 0.008), outline: false });
      for (let j = -2; j <= 2; j++) gem(b, j * 0.411, 0.251, sign * (d / 2 + 0.009), 0.059, cream);
    }
  }
  if (veg) {
    for (let j = -1; j <= 1; j++) {
      b.ico(1, 0x774337, { y: h + 0.016, z: j * 0.462, sx: 1.47, sy: 0.125, sz: 0.23, outline: false, detail: 1 });
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.372 + rng() * 0.06, y = h + 0.146 + rng() * 0.06, z = 0.446 * j + rng() * 0.064;
        const size = 0.136 + rng() * 0.064;
        if (v === 0) {
          b.cyl(0.109, 0.057, 0.164, 0xff842f, { x, y: y - 0.045, z, ...small });
        } else b.ico(size, v === 1 ? 0xffdaec : 0x9ec54a, { x, y, z, detail: 0, outline: false });
        for (let k = 0; k < 4; k++) sprig(b, x, y + (v === 2 ? -0.091 : 0.057), z, (i + j) + k * 2.4,
          size * (v === 0 ? 1.46 : 1.15), k % 2 ? leaf : lime, v === 0 ? 1.07 : 0.73);
      }
    }
  } else {
    for (let j = 0; j < 11; j++) {
      b.ico(1, j % 2 ? 0x31774c : 0x669931, { x: (j - 5) * 0.194, z: (rng() - 0.5) * 0.3,
        y: h + 0.081, sx: 0.372, sy: 0.25, sz: 0.33, detail: 0, outline: false });
    }
    for (let j = 0; j < 5; j++) bouquet(b, (j - 2) * 0.42, h, sin(j * 3.8) * 0.12, v, 0.51 + rng() * 0.39, rng);
  }
  return b;
}

// Small hand-cut slabs. A chamfered edge, ochre underside and a narrow
// shadow in the joint make each stepping stone legible at eye height.
function walks(W, b, rng) {
  const colors = [0xe7ca99, 0xecd3a7, 0xd7b48c, 0xd7b397, 0xe3c793, 0xf0cfac];
  for (const p of W.village.steps) {
    const l = p.w * (0.34 + rng() * 0.32);
    for (const [u, width] of [[(l - p.w) / 2, l], [l / 2, p.w - l]]) {
      const x = p.x + cos(p.rot) * u, z = p.z - sin(p.rot) * u, y = W.ground(x, z);
      const h = width / 2 - 0.016, d = p.d / 2 - 0.014;
      const c = 0.053 + rng() * 0.051;
      const rim = [[-h, -d + c], [-h, d - c], [-h + c, d], [h - c, d], [h, d - c], [h, -d + c], [h - c, -d], [-h + c, -d]];
      const pos = [], ix = [];
      const tint = colors[Math.floor(rng() * colors.length)];
      for (let i = 0; i < 8; i++) {
        const [a, v] = rim[i], j = 3 * i, n = 3 * ((i + 1) % 8);
        pos.push(a, -0.151, v, a, 0.037, v, a * 0.93, 0.068, v * 0.86);
        ix.push(j, n, j + 1, j + 1, n, n + 1, j + 1, n + 1, n + 2, j + 1, n + 2, j + 2);
        if (i && i < 7) ix.push(2, j + 2, n + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(ix);
      b.add(g, 0, { x, y, z, ry: p.rot, flat: true, outline: false,
        colorFn: (x, y, z, nx, ny) => ny > 0.93 ? tint : ny > 0.2 ? 0xbb9576 : 0x846252 });
    }
  }
}

export function buildVillage(W) {
  const rng = mulberry32(84838), big = new GB(), details = new GB();
  const bench = gardenBench();
  for (const p of W.village.props) {
    const { x, y, z, rot: ry, variant: v, kind, s } = p;
    const part = kind === 'orchard' ? orchard(v, rng) : kind === 'bench' ? bench
      : kind === 'plot' || kind === 'box' ? bed(kind === 'plot', v, rng) : barrow(kind === 'flowers', rng);
    (kind === 'box' || kind === 'plot' ? details : big).merge(part, { x, y, z, ry, s });
  }
  walks(W, details, rng);
  // Flowering borders follow the existing fence runs. The flowers are
  // soft, with no extra walls along either side of the gate.
  for (const h of W.houses) {
    for (const side of [-1, 1]) {
      const a = 3.65 * side;
      for (let i = 0; i < 7; i++) {
        const d = 1.18 + 0.42 * i;
        const x = h.x + cos(h.rot) * a + sin(h.rot) * d, z = h.z - sin(h.rot) * a + cos(h.rot) * d;
        const y = W.ground(x, z), k = 0.75 + rng() * 0.55;
        details.ico(1, i % 2 ? 0x5ca541 : 0x75aa38, { x, y: y + 0.13, z, sx: k * 0.42, sy: k * 0.46, sz: k * 0.51,
          ry: h.rot, detail: 0, outline: false });
        for (let j = 0; j < 4; j++) {
          const u = x + sin(j * 2.4) * 0.203, v = z + cos(j * 2.4) * 0.249;
          daisy(details, u, y + 0.145 + rng() * 0.125 + 0.36 * k, v, h.rot + side * j * 0.53, 0.09 + rng() * 0.087, flowers[h.n % 3][j % 3]);
        }
      }
    }
  }
  return [big.build(), details.build()];
}

// In still weather, little curls of steam escape from the chimney caps.
// One translucent draw for the whole village. Each puff expands and
// dissolves as it drifts, with a sunlit top edge and a soft violet base.
export function chimneySteam(W) {
  const geo = new THREE.SphereGeometry(1, 8, 6);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uNight: U.uNight },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform float uTime;
      varying float vAlpha;
      varying float vSun;
      void main() {
        vec3 centre = instanceMatrix[3].xyz;
        float id = float(gl_InstanceID);
        float seed = centre.x * .39 + centre.z * .11;
        float age = fract(uTime * (.212 + .022 * cos(seed)) + id * .125 + seed);
        float phase = uTime * 1.5 - age * 7.3 + seed;
        float r = (.106 + age * .735) * (.85 + .21 * cos(id * 5.3));
        vec3 drift = vec3(age * (1.74 + .39 * sin(phase)) + .21, age * 3.89, .44 * age * cos(phase));
        vec4 p = viewMatrix * vec4(centre + drift + position * vec3(1.24,1.,1.) * r, 1.);
        float edge = dot(normalize(-p.xyz), mat3(viewMatrix) * normal);
        vAlpha = smoothstep(0.,.093,age) * (1. - smoothstep(.23,1.,age)) * smoothstep(-.22,.79,edge);
        vAlpha *= 1. - smoothstep(52.,81.,-p.z);
        vSun = normal.y * .5 + .5;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform float uNight;
      varying float vAlpha;
      varying float vSun;
      void main() {
        vec3 c = mix(vec3(.69,.61,.72), vec3(1.,.974,.864), smoothstep(.06,.62,vSun));
        gl_FragColor = vec4(mix(c,vec3(.57,.58,.78),uNight), vAlpha * (.57 - .26 * uNight));
      }`,
  });
  const im = new THREE.InstancedMesh(geo, mat, W.houses.length * 8);
  const m = new THREE.Matrix4();
  for (const [k, h] of W.houses.entries()) {
    const [u, y, v] = h.type === 'house_a' ? [1.3, 4.93, -0.9] : [-1.02, 4.57, -0.98];
    const x = h.x + u * cos(h.rot) + v * sin(h.rot), z = h.z - u * sin(h.rot) + v * cos(h.rot);
    m.makeTranslation(x, h.y + y + 0.092, z);
    for (let i = 0; i < 8; i++) im.setMatrixAt(k * 8 + i, m);
  }
  im.name = 'Chimney smoke';
  im.computeBoundingSphere();
  im.boundingSphere.radius += 5;
  return im;
}
