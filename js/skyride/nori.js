// Nori, a sky ray. Local +Z is forward, +Y is up. The body, eyes and saddle
// each use a single skin. The ribbon tail has a live spine and a weighted fin.
import * as THREE from 'three';
import { GB, meshWithOutline, toonMat, sharedOutline, weldIndexed } from '../toon.js';
import { TAU, clamp, smoothstep } from '../util.js';
import { addPaintedPart, starShape } from '../props.js';
import { mantleGeometry, mantleSkin, strokeWing } from './mantle.js';

const navy = 0x23365c, amber = 0xd2823b, gold = 0xffc257, sunshine = 0xffec99;
const red = 0xb33b49, leather = 0x733743, pearl = 0xfff2c8, teal = 0x36c7bc, ink = 0x241e3c;
const detail = { ws: 10, hs: 6, outline: false };
const cable = { rs: 5, tseg: 12, outline: false };
function build(b, mat, outline = true) {
  const { geo, ol } = b.build();
  return meshWithOutline({ geo: weldIndexed(geo), ol }, mat, outline ? sharedOutline('char') : null, { cast: false });
}

// Her blush and her smile, and the soft horns at the corners of her head.
function features(b) {
  const painted = addPaintedPart(b, 'nori_fins');
  for (const d of [-1, 1]) {
    const a = d * 0.34;
    b.sphere(0.116, 0xff948b, { x: d * 0.625, y: -0.085, z: 1.104, ry: a, sx: 1.02, sy: 0.54, sz: 0.24, ...detail });
    b.sphere(0.035, 0xffefe5, { x: d * 0.651, y: -0.062, z: 1.131, ry: a, sx: 0.7, sy: 0.44, sz: 0.3, ...detail });
    if (painted) continue;
    // The front of the cephalic fins curls backwards, like little seal ears.
    b.sphere(0.14, 0x295293, { x: 0.71 * d, y: 0.27, z: 0.815, sy: 0.86, sz: 2.51, rx: 0.67, ry: -d * 0.65, order: 'YXZ', ws: 12, hs: 7 });
    b.sphere(0.095, 0x6be3cb, { x: 0.774 * d, y: 0.383, z: 0.814, sy: 0.54, sz: 2.8, rx: 0.67, ry: -d * 0.65, order: 'YXZ', ...detail, glow: 0.22 });
    b.sphere(0.081, gold, { x: 0.87 * d, y: 0.502, z: 0.616, ...detail, glow: 0.24 });
  }
  b.tube([[-0.157, -0.054, 1.247], [-0.112, -0.104, 1.239], [0, -0.124, 1.226], [0.112, -0.104, 1.239], [0.157, -0.054, 1.247]], 0.019, ink, { ...cable, rs: 6 });
}

// The brow chain with its star medallion.
function bridle(b) {
  if (addPaintedPart(b, 'nori_bridle')) return;
  for (const d of [-1, 1]) {
    b.tube([[0, 0.292, 1.107], [d * 0.34, 0.348, 0.838], [d * 0.65, 0.347, 0.39], [d * 0.765, 0.252, 0.025]], 0.035, gold, cable);
    b.sphere(0.087, gold, { x: d * 0.375, y: 0.347, z: 0.815, ...detail, glow: 0.18 });
  }
  b.sphere(0.17, navy, { x: 0, y: 0.296, z: 1.092, sy: 1.01, sz: 0.39, rx: -0.66, ws: 10, hs: 6 });
  b.shape(starShape(0.15, 0.075), 0.041, gold, { y: 0.329, z: 1.142, rx: -0.66, bevel: 0.013, glow: 0.5, outline: false });
  b.sphere(0.052, sunshine, { y: 0.356, z: 1.173, glow: 0.43, ...detail });
}

function eyes(mat) {
  const b = new GB();
  for (const d of [-1, 1]) {
    const x = 0.432 * d, z = 1.179, ry = d * 0.285;
    b.sphere(0.158, ink, { x, z, ry, sy: 1.14, sz: 0.596, ...detail, ws: 14, hs: 10 });
    b.sphere(0.111, 0x347691, { x, y: -0.041, z: z + 0.038, ry, sy: 1.04, sz: 0.561, ...detail, glow: 0.38 });
    b.sphere(0.118, 0x141430, { x, y: 0.01, z: z + 0.054, ry, sy: 1.04, sz: 0.48, ...detail });
    b.sphere(0.058, 0xffffff, { x: x + 0.042, y: 0.056, z: z + 0.105, sz: 0.44, ...detail, glow: 0.9 });
    b.sphere(0.025, 0xe5ffff, { x: x - 0.036, y: -0.056, z: z + 0.102, sz: 0.44, ...detail, glow: 0.7 });
  }
  const g = build(b, mat, false); g.position.y = 0.042;
  return g;
}

function saddle(b) {
  if (addPaintedPart(b, 'nori_saddle')) return;
  // Quilted red saddlecloth with rolled borders, polished wood and a handhold.
  b.sphere(1, leather, { sx: 0.745, sy: 0.186, sz: 0.668, y: 0.33, z: -0.236, ws: 20, hs: 9 });
  b.sphere(1, red, { sx: 0.69, sy: 0.208, sz: 0.65, y: 0.343, z: -0.208, ws: 18, hs: 9, outline: false });
  for (const d of [-1, 1]) {
    b.tube([[0, 0.408, -0.945], [d * 0.49, 0.429, -0.7], [d * 0.7, 0.354, -0.32], [d * 0.65, 0.39, 0.146], [d * 0.24, 0.452, 0.416]], 0.047, gold, cable);
    b.tube([[d * 0.276, 0.456, -0.2], [d * 0.775, 0.365, -0.277], [d * 1.1, 0.302, -0.43]], 0.083, leather, cable);
    b.torus(0.122, 0.035, gold, { x: 0.872 * d, y: 0.386, z: -0.358, rx: -1.35, ts: 12, rs: 5, glow: 0.27 });
    b.sphere(0.13, 0x38b3ad, { x: 0.814 * d, y: 0.35, z: -0.631, sx: 0.87, sz: 1.69, sy: 0.54, ry: -0.55 * d, ...detail });
    b.tube([[d * 0.355, 0.47, -0.35], [d * 0.41, 0.552, -0.125], [d * 0.306, 0.61, 0.24]], 0.078, amber, cable);
  }
  b.tube([[-0.32, 0.485, 0.18], [-0.278, 0.673, 0.265], [0, 0.69, 0.303], [0.278, 0.673, 0.265], [0.32, 0.485, 0.18]], 0.047, gold, { ...cable, rs: 7 });
  b.sphere(1, 0x95424a, { sx: 0.366, sy: 0.13, sz: 0.43, y: 0.532, z: -0.151, ...detail });
  b.sphere(1, red, { sx: 0.393, sy: 0.182, sz: 0.102, y: 0.546, z: -0.54, ws: 12, hs: 7 });
  b.shape(starShape(0.13, 0.063), 0.026, gold, { y: 0.542, z: -0.648, bevel: 0.009, glow: 0.32, outline: false });
}

// Very light streaming tail, with gold piping along the two edges. Section
// coordinates advance from the body towards the floating star on its end.
function makeTail(mat) {
  const root = new THREE.Group(), tip = new GB();
  const N = 23, M = 10, v = new Float32Array((N + 1) * M * 3);
  const colors = [], glow = [], ix = [], c = new THREE.Color();
  for (let i = 0; i <= N; i++) for (let j = 0; j < M; j++) {
    c.set(j === 0 || j === 5 ? gold : j < 5 ? teal : navy);
    colors.push(c.r, c.g, c.b); glow.push(j === 0 || j === 5 ? 0.67 : 0.26);
    const a = i * M + j, b = i * M + (j + 1) % M;
    if (i < N) ix.push(a, b, a + M, b, b + M, a + M);
  }
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(v, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pos); geo.setIndex(ix);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.5, -2), 3.2);
  root.add(new THREE.Mesh(geo, mat));
  tip.sphere(0.122, amber, { z: 0.19, ...detail });
  tip.shape(starShape(0.23, 0.126), 0.07, gold, { bevel: 0.035, glow: 0.62 });
  tip.sphere(0.074, sunshine, { z: -0.076, glow: 0.94, ...detail });
  const star = build(tip, mat); root.add(star);
  function wave(phase, turn) {
    for (let i = 0; i <= N; i++) {
      const u = i / N, t = phase * 0.81 - u * 3.7;
      const x = (Math.sin(t) * 0.235 + turn * 0.8) * u ** 1.7;
      const y = -0.105 - 0.34 * u + 0.21 * u * Math.cos(t), z = -1.28 - 2.13 * u;
      const r = 0.049 + 0.105 * (1 - u) ** 5 + 0.16 * Math.exp(-130 * (u - 0.77) ** 2);
      for (let j = 0; j < M; j++) {
        const a = j / M * TAU;
        pos.setXYZ(i * M + j, x + Math.cos(a) * r, y - Math.sin(a) * (0.024 + 0.26 * r), z);
      }
      if (i === N) { star.position.set(x, y, z); star.rotation.set(-0.43, 0.17 * Math.cos(t) + turn, t * 0.39); }
    }
    pos.needsUpdate = true; geo.computeVertexNormals();
  }
  return { root, wave };
}

export function createNori() {
  const root = new THREE.Group(), mat = toonMat({ glow: true, nightGlow: true, glowBase: 0.43, nightGlowAmt: 0.9 });
  const skin = toonMat({ map: mantleSkin(), grad: 'soft', vc: false, glow: true, glowBase: 0.32, nightGlow: true, nightGlowAmt: 1.05 });
  const body = mantleGeometry(), gear = new GB(), gaze = eyes(mat), tail = makeTail(mat);
  features(gear); bridle(gear); saddle(gear);
  root.name = 'Nori';
  root.add(meshWithOutline({ geo: body.geo, ol: body.geo }, skin, sharedOutline('char'), { cast: false }),
    build(gear, mat), gaze, tail.root);
  const crown = new GB();
  // A perfect circuit earns a tiny brass crown permanently.
  const painted = addPaintedPart(crown, 'nori_crown');
  if (!painted) crown.cyl(0.218, 0.175, 0.115, gold, { y: 0.436, z: 0.732, seg: 10, glow: 0.24 });
  for (let i = painted ? 5 : 0; i < 5; i++) {
    const x = 0.16 * Math.sin(i * TAU / 5), z = 0.732 + 0.16 * Math.cos(i * TAU / 5);
    crown.cone(0.11, 0.205, gold, { x, y: 0.572, z, seg: 5, glow: 0.23 });
    crown.sphere(0.042, i % 2 ? teal : 0xff6153, { x, y: 0.665, z, ...detail, glow: 0.47 });
  }
  const reward = build(crown, mat); reward.visible = false; root.add(reward);
  function animate(t, phase, turn, motion) {
    const blink = (t + 2.12) % 4.48;
    gaze.scale.y = 0.066 + 0.934 * smoothstep(0, 0.089, Math.abs(blink - 0.16));
    strokeWing(body, phase, 0.39 + 0.49 * clamp(motion, 0, 1), turn);
    tail.wave(phase, turn);
  }
  // The first and last sections of the mantle converge to the wing tips.
  function tip(index, out) {
    const p = body.geo.attributes.position;
    return out.fromBufferAttribute(p, index ? p.count - 1 : 0).applyMatrix4(root.matrixWorld);
  }
  animate(0, 0, 0, 0.5);
  const normal = skin.map;
  let stars;
  // One texture per livery for the session. The material and geometry
  // stay shared when starting a new save after meeting Luma.
  function starlight(on) {
    skin.map = on ? (stars ||= mantleSkin(true)) : normal;
  }
  return { root, reward, animate, tip, starlight };
}
