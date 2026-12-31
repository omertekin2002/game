// Market day in Sprout Village. Baked to two batches: the stalls, orchards
// and furniture, then the little things that read from the footpaths.
import * as THREE from 'three';
import { GB, U } from './toon.js';
import { mulberry32, TAU } from './util.js';
import { orchardCrown } from './grove.js';
import { starShape } from './props.js';
import { addPaintedPart } from './props.js';

// The old sprays share a seeded stream with the paving and orchard.
function skipDraws(rng, n) { for (let i = 0; i < n; i++) rng(); }
function plantAt(x, y, z, angle = 0, scale = 1) {
  return new THREE.Matrix4().makeRotationY(angle).scale(new THREE.Vector3(scale, scale, scale)).setPosition(x, y, z);
}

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
  b.add(new THREE.OctahedronGeometry(1), color, { x: x + sin(a) * s * 0.48, y: y + lift * s * 0.5, z: z + cos(a) * s * 0.48,
    ry: a, rx: -lift, order: 'YXZ', sx: s * 0.24, sy: s * 0.11, sz: s * 0.63, outline: false });
}

// Cupped petals with a visible underside when seen from the path.
function bloom(n) {
  const pos = [];
  for (let i = 0; i < n; i++) {
    const a = TAU * i / n;
    const pt = (r, k, z) => [cos(a + k / n) * r, sin(a + k / n) * r, z];
    const heart = pt(0.12, 0, -0.02), left = pt(0.66, -2.4, 0.19), tip = pt(1, 0, 0.16), right = pt(0.66, 2.4, 0.19);
    pos.push(...heart, ...left, ...tip, ...heart, ...tip, ...right,
      ...heart, ...tip, ...left, ...heart, ...right, ...tip);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
const petals = [bloom(5), bloom(7)];
function daisy(b, x, y, z, a, r, color, sunflower = false) {
  b.add(petals[sunflower ? 1 : 0].clone(), color, { x, y, z, ry: a, rx: -0.63, order: 'YXZ', s: r,
    rz: sin(a * 5), outline: false, glow: 0.24 });
  b.add(new THREE.OctahedronGeometry(r * (sunflower ? 0.47 : 0.35)), sunflower ? 0x934331 : gold, {
    x: x + sin(a) * r * 0.11, y: y + r * 0.07, z: z + cos(a) * r * 0.11, outline: false, glow: 0.18 });
}

function bouquet(b, x, y, z, variant, s, rng) {
  const colors = flowers[variant];
  const n = s > 1 ? 8 : 5;
  // The old four pots only used variants 1 and 2. Put coral at front left.
  if (addPaintedPart(b, 'bouquet_' + 'abc'[x < 0 && z > 0 ? 0 : variant], plantAt(x, y, z, 0, s))) {
    skipDraws(rng, 2 * n);
    return;
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, offset = Math.sqrt(i / n) * s;
    const u = x + sin(a) * offset * 0.28, v = z + cos(a) * offset * 0.23;
    const h = (0.58 - offset * 0.19 + rng() * 0.15) * s;
    b.cyl(0.008, 0.017, h, leaf, { x: u, y: y + h * 0.5, z: v, seg: 3, open: true, outline: false });
    sprig(b, u, y + h * 0.28, v, a, s * 0.26, i % 2 ? leaf : lime, 0.84);
    daisy(b, u, y + h, v, i < 3 ? a * 0.18 : a, (0.11 + rng() * 0.07) * s, colors[i % 3], variant === 2);
  }
}

function fruit(b, x, y, z, r, color, top = false, glint = top) {
  b.ico(r, color, { x, y, z, sy: 0.91, detail: 0, flat: false, outline: false, glow: 0.085 });
  if (!top) return;
  const a = x * 27 + z * 17;
  b.cyl(r * 0.073, r * 0.091, r * 0.55, wood, { x, y: y + r, z, seg: 3, open: true, outline: false });
  sprig(b, x, y + r, z, a, r * 0.94, leaf, 0.23);
  if (glint) b.add(new THREE.OctahedronGeometry(r * 0.13), butter, { x: x + r * 0.41, y: y + r * 0.5, z: z + r * 0.64, outline: false, glow: 0.56 });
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
      const u = j / 4;
      return [x0 + u * (x1 - x0), 1.974 - sin(PI * u) * 0.168 + dh, 1.244 + sin(PI * u) * 0.027];
    };
    for (let j = 0; j < 4; j++) {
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
    b.tube(stripes.map(([z, y]) => [x, y, z]), 0.035, gold, { tseg: 10, rs: 4, outline: false });
    b.sphere(0.093, gold, { ...bead, x, y: 2.1, z: 1.22 });
  }
  b.cyl(0.05, 0.05, w + 0.08, wood, { y: 2.071, z: 1.18, rz: PI / 2, ...small });
}

function wheel(b, x, z, tint) {
  const y = 0.436;
  if (addPaintedPart(b, 'cart_wheel', plantAt(x, y, z, x < 0 ? PI : 0))) {
    // The hub alone is painted white so each cart can match its canopy.
    const rgb = b.parts.at(-1).attributes.color, hub = new THREE.Color(tint);
    for (let i = 0; i < rgb.count; i++) if (rgb.getZ(i) > 0.6) rgb.setXYZ(i, hub.r, hub.g, hub.b);
    return;
  }
  b.torus(0.37, 0.075, edge, { x, y, z, ry: PI / 2, ts: 12, rs: 4 });
  b.torus(0.341, 0.047, oak, { x: x * 1.032, y, z, ry: PI / 2, ts: 12, rs: 4, outline: false });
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
      // The skin has a full red channel. Keep stems, leaves and dimples in their own colours.
      if (addPaintedPart(b, 'crate_fruit', plantAt(x, top, 0))) {
        const rgb = b.parts.at(-1).attributes.color, tint = new THREE.Color(j < 0 ? 0xff7057 : 0xb5e545);
        for (let i = 0; i < rgb.count; i++) if (rgb.getX(i) > 0.95)
          rgb.setXYZ(i, rgb.getX(i) * tint.r, rgb.getY(i) * tint.g, rgb.getZ(i) * tint.b);
        b.box(0.841, 0.044, 0.947, 0x5e3c28, { x, y: top + 0.181, outline: false });
        skipDraws(rng, 18);
        continue;
      }
      for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++)
        fruit(b, x + 0.266 * (col - 1), top + 0.204 + rng() * 0.04, 0.244 * (row - 1.5), 0.141, color);
      for (let row = 0; row < 3; row++) for (const offset of [-0.135, 0.135])
        fruit(b, x + offset, top + 0.412 + rng() * 0.02, (row - 1) * 0.259, 0.136, row === 0 ? 0xffac21 : color, true);
    }
  }
  return b;
}

// Fruit and blossom hang from the same folded hems as the wild trees.
function orchard(variant, rng) {
  return orchardCrown(variant, rng);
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
  const planted = addPaintedPart(b, veg ? (v ? 'veg_turnip' : 'veg_carrot') : 'planter_fill', plantAt(0, h + (veg ? 0.124 : 0), 0));
  // A chamfered profile along each rail. The corner posts cover the ends.
  const board = (w, h, d, color, o) => {
    if (veg || !planted) return b.box(w, h, d, color, o);
    const u = Math.min(w, d) / 2, v = h / 2, bevel = 0.015;
    const rail = new THREE.Shape();
    rail.moveTo(-u, -v); rail.lineTo(u, -v); rail.lineTo(u, v - bevel);
    rail.lineTo(u - bevel, v); rail.lineTo(bevel - u, v); rail.lineTo(-u, v - bevel);
    const length = Math.max(w, d);
    const g = new THREE.ExtrudeGeometry(rail, { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2);
    b.add(g, color, { ...o, ry: w > d ? PI / 2 : 0, outline: false });
  };
  b.box(w, h + 0.12, d, color, { y: h / 2 - 0.06 });
  b.box(w - 0.13, 0.062, d - 0.13, planted ? (veg ? 0x533426 : 0x3f6b34) : edge, { y: h });
  for (const sign of [-1, 1]) {
    const z = (d * 0.5 - 0.036) * sign, x = (w * 0.5 - 0.037) * sign;
    board(w + 0.056, 0.082, 0.112, veg ? plank : oak, { y: h, z });
    board(0.11, 0.082, d + 0.05, veg ? plank : oak, { y: h, x });
    for (const s of [-1, 1]) b.box(0.128, h + 0.24, 0.128, veg ? wood : butter, { x, y: h / 2 + 0.028, z: z * s, outline: false });
    if (!veg) {
      b.box(w, 0.048, 0.02, gold, { y: 0.118, z: sign * (d / 2 + 0.008), outline: false });
      for (let j = -2; j <= 2; j++) gem(b, j * 0.411, 0.251, sign * (d / 2 + 0.009), 0.059, cream);
    }
  }
  if (planted) {
    if (!veg) skipDraws(rng, 7 + 4 * 11);
    else for (let j = -1; j <= 1; j++) {
      b.sphere(1, 0x6b4a34, { y: h + 0.014, z: j * 0.462, sx: 1.434, sy: 0.115, sz: 0.245, ws: 14, hs: 7, glow: 0.156, outline: false });
      for (let i = -3; i <= 3; i++) {
        const dx = rng(), turn = rng(), dz = rng(), size = rng();
        if (Math.abs(i) === 3 || (!i && !j)) continue; // centre already planted
        const m = plantAt(i * 0.537 + (dx - 0.5) * 0.057, h + 0.116 - 0.012 * i * i,
          j * 0.462 + (dz - 0.5) * 0.06, turn * TAU, 0.9 + 0.23 * size);
        addPaintedPart(b, v ? 'veg_turnip' : 'veg_carrot', m);
      }
    }
    return b;
  }
  if (veg) {
    for (let j = -1; j <= 1; j++) {
      b.ico(1, 0x774337, { y: h + 0.016, z: j * 0.462, sx: 1.47, sy: 0.125, sz: 0.23, outline: false, detail: 0 });
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.372 + rng() * 0.06, y = h + 0.146 + rng() * 0.06, z = 0.446 * j + rng() * 0.064;
        const size = 0.136 + rng() * 0.064;
        if (v === 0) {
          b.cyl(0.109, 0.057, 0.164, 0xff842f, { x, y: y - 0.045, z, seg: 5, outline: false });
        } else b.add(new THREE.OctahedronGeometry(size), v === 1 ? 0xffdaec : 0x9ec54a, { x, y, z, outline: false });
        for (let k = 0; k < 3; k++) sprig(b, x, y + (v === 2 ? -0.091 : 0.057), z, (i + j) + k * 2.1,
          size * (v === 0 ? 1.46 : 1.15), k % 2 ? leaf : lime, v === 0 ? 1.07 : 0.73);
      }
    }
  } else {
    for (let j = 0; j < 7; j++) {
      b.ico(1, j % 2 ? 0x31774c : 0x669931, { x: (j - 3) * 0.31, z: (rng() - 0.5) * 0.3,
        y: h + 0.081, sx: 0.44, sy: 0.25, sz: 0.35, detail: 0, outline: false });
    }
    for (let j = 0; j < 4; j++) bouquet(b, (j - 1.5) * 0.54, h, sin(j * 3.8) * 0.12, v, 0.54 + rng() * 0.36, rng);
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
    const target = kind === 'box' || kind === 'plot' ? details : big;
    target.merge(part, { x, y, z, ry, s });
    // GB.merge handles body pieces used as their own hull. Carry the kit's separate hull too.
    for (const hull of part.ol) if (!part.parts.includes(hull)) target.ol.push(hull.clone().applyMatrix4(plantAt(x, y, z, ry, s)));
  }
  walks(W, details, rng);
  // Flowering borders follow the existing fence runs. The flowers are
  // soft, with no extra walls along either side of the gate.
  for (const h of W.houses) {
    for (const side of [-1, 1]) {
      // Leave open ground at the gate. Stagger the tufts on opposite rails.
      const border = 'border_' + 'abc'[h.n % 3], angle = h.rot - side * 1.09;
      const place = (d) => {
        const x = h.x + cos(h.rot) * 2.88 * side + sin(h.rot) * d;
        const z = h.z - sin(h.rot) * 2.88 * side + cos(h.rot) * d;
        return addPaintedPart(details, border, plantAt(x, W.ground(x, z), z, angle, 0.985 + 0.015 * sin(d * 8)));
      };
      if (place(side < 0 ? 3.29 : 3.18)) {
        skipDraws(rng, 7 * 7);
        continue;
      }
      const a = 3.65 * side;
      for (let i = 0; i < 7; i++) {
        const d = 1.18 + 0.42 * i;
        const x = h.x + cos(h.rot) * a + sin(h.rot) * d, z = h.z - sin(h.rot) * a + cos(h.rot) * d;
        const y = W.ground(x, z), k = 0.75 + rng() * 0.55;
        details.ico(1, i % 2 ? 0x5ca541 : 0x75aa38, { x, y: y + 0.13, z, sx: k * 0.42, sy: k * 0.46, sz: k * 0.51,
          ry: h.rot, detail: 0, outline: false });
        for (let j = 0; j < 3; j++) {
          const u = x + sin(j * 2.4) * 0.203, v = z + cos(j * 2.4) * 0.249;
          daisy(details, u, y + 0.145 + rng() * 0.125 + 0.36 * k, v, h.rot + side * j * 0.53, 0.105 + rng() * 0.087, flowers[h.n % 3][j % 3]);
        }
      }
    }
  }
  // Positive for the leaf print, negative for bark. Mark the finished batch so all other
  // GB parts retain their standard attributes, including the fruit stalls.
  const market = big.build();
  if (market.geo) {
    const mask = new Float32Array(market.geo.attributes.position.count);
    let start = 0;
    for (const g of big.parts) {
      const end = start + g.attributes.position.count;
      if (g.userData.leafPrint) mask.fill(g.userData.leafPrint, start, end);
      start = end;
    }
    market.geo.setAttribute('leafMask', new THREE.BufferAttribute(mask, 1));
  }
  return [market, details.build()];
}

// In still weather, soft puffs of smoke climb from the chimney caps, small and close at first, wide and thin at the end.
// One translucent draw for the whole village: a card to a puff, turned to the eye, with five overlapping discs painted on it,
// cream where the light comes from (upper left) and lilac away from it, as on the clouds.
const PUFFS = 6;
export function chimneySteam(W) {
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uNight: U.uNight },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform float uTime;
      varying float vAlpha;
      varying vec3 vP;
      flat varying vec4 vTurn;
      void main() {
        vec3 centre = instanceMatrix[3].xyz;
        float id = float(gl_InstanceID), seed = centre.x * .39 + centre.z * .11;
        float k = uTime * (.135 + .015 * cos(seed)) + (id + .12 * sin(id * 2.4)) / ${PUFFS}. + seed, age = fract(k);
        // each climb of a puff has its own turn, size and way round
        float own = fract(sin(floor(k) * 12.99 + id * 78.23) * 437.58), turn = (own - .5) * 1.7 + age * (own < .5 ? -.7 : .7);
        float r = mix(.13, .43, age * (2. - age)) * (.78 + .5 * fract(own * 7.3)) * 1.32;
        float sway = uTime * .6 - age * 4.2 + seed;
        vec3 drift = vec3(.12 + age * (.85 + .3 * sin(sway)), .17 + r * .75 + age * (1.25 + 1.15 * age), .4 * age * cos(sway));   // (r: a new puff clears the cap's knob)
        vec4 p = viewMatrix * vec4(centre + drift, 1.);
        p.xy += position.xy * r;
        vP = vec3(position.xy * 1.32, age);
        vTurn = vec4(cos(turn), sin(turn), own < .5 ? -1. : 1., own);
        vAlpha = smoothstep(.03, .13, age) * (1. - smoothstep(.34, .94, age));
        vAlpha *= 1. - smoothstep(52., 81., -p.z);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform float uNight;
      varying float vAlpha;
      varying vec3 vP;
      flat varying vec4 vTurn;
      void main() {
        // x, y, radius of the discs, the back ones first
        const vec3 D[5] = vec3[5](vec3(-.2, .38, .5), vec3(.4, .26, .46), vec3(-.5, -.14, .44), vec3(.46, -.24, .42), vec3(-.02, -.18, .56));
        float a = 0., sun = 0.;
        for (int i = 0; i < 5; i++) {
          float h = fract(vTurn.w * 5.7 + float(i) * .618), fat = .7 + .62 * h * h;   // one or two of the discs are the large ones
          vec2 c = D[i].xy * vec2(vTurn.z, 1.) * (1.08 - .2 * h);
          c = vec2(vTurn.x * c.x - vTurn.y * c.y, vTurn.y * c.x + vTurn.x * c.y);
          float r = D[i].z * fat;
          vec2 q = (vP.xy - c) / r;
          float d = dot(q, q), rim = 1. - smoothstep(.5 - .5 * vP.z, 1.1, d);
          sun = mix(sun, dot(q, vec2(-.3, .36)) + dot(vP.xy, vec2(-.2, .24)), 1. - smoothstep(.7, 1., d));
          a = max(a, rim);
        }
        float lit = smoothstep(-.34, .2, sun);
        vec3 c = mix(vec3(.812, .769, .886), vec3(1., .965, .902), lit);
        gl_FragColor = vec4(mix(c, vec3(.57, .58, .78) * mix(.8, 1.12, lit), uNight), a * vAlpha * (.6 - .24 * uNight));
      }`,
  });
  const im = new THREE.InstancedMesh(geo, mat, W.houses.length * PUFFS);
  const m = new THREE.Matrix4();
  for (const [k, h] of W.houses.entries()) {
    const [u, y, v] = h.type === 'house_a' ? [1.3, 4.93, -0.9] : [-1.02, 4.57, -0.98];
    const x = h.x + u * cos(h.rot) + v * sin(h.rot), z = h.z - u * sin(h.rot) + v * cos(h.rot);
    m.makeTranslation(x, h.y + y + 0.092, z);
    for (let i = 0; i < PUFFS; i++) im.setMatrixAt(k * PUFFS + i, m);
  }
  im.name = 'Chimney smoke';
  im.computeBoundingSphere();
  im.boundingSphere.radius += 5;
  return im;
}
