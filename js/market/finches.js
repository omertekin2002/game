// Fig and Tansy perch on their counters. The feet stay planted while the
// body pivots above them, and the two wings can open independently.
import * as THREE from 'three';
import { GB, meshWithOutline, sharedOutline, toonMat } from '../toon.js';
import { clamp, damp, smoothstep, TAU } from '../util.js';
import { rosette, styles } from './flowers.js';
import { stillFor, stillOf } from '../still.js';

const { sin, cos } = Math;
const ink = 0x2d2037, cream = 0xfff3d4, peach = 0xff9076, orange = 0xe87c25, gold = 0xffca44;
const detail = { outline: false, ws: 9, hs: 6 };
const fine = { outline: false, rs: 4, tseg: 9 };
const bead = { outline: false, ws: 7, hs: 4 };

function tail(b, mantle, wing, spot) {
  for (let i = -1; i <= 1; i++) {
    b.sphere(0.11, i ? wing : mantle, { x: i * 0.12, z: -0.34, y: 0.208,
      sx: 0.83, sy: 0.43, sz: i ? 2.18 : 2.61, rx: 0.41, ry: -i * 0.38, order: 'YXZ', ...detail });
    b.sphere(0.051, spot, { x: i * 0.17, z: i ? -0.475 : -0.53, y: i ? 0.302 : 0.325,
      sy: 0.5, rx: 0.41, ry: -i * 0.38, ...bead });
  }
}

function eyes(b, iris) {
  for (const dir of [-1, 1]) {
    const x = dir * 0.143, z = 0.349;
    b.sphere(0.068, ink, { x, z, sy: 1.22, sz: 0.55, ry: dir * 0.45, ...detail, ws: 13, hs: 9 });
    b.sphere(0.047, iris, { x: x + dir * 0.009, y: -0.021, z: z + 0.014, sz: 0.54, ry: dir * 0.45, glow: 0.19, ...detail });
    b.sphere(0.047, ink, { x: x + dir * 0.012, y: 0.013, z: z + 0.028, sy: 1.08, sz: 0.49, ry: dir * 0.45, ...detail });
    b.sphere(0.023, 0xfffdf0, { x: x + dir * 0.016 + 0.012, y: 0.039, z: z + 0.047, ...bead, glow: 0.9 });
    b.sphere(0.012, cream, { x: x + dir * 0.01 - 0.013, y: -0.032, z: z + 0.04, ...bead, glow: 0.92 });
  }
}

function leaf(b, x, y, z, flip) {
  const rz = -flip * 0.97;
  b.sphere(0.071, flip > 0 ? 0x84be3b : 0x448c3d, { x, y, z, rz, sy: 1.74, sz: 0.48, ...detail });
  b.tube([[x - flip * 0.089, y - 0.069, z], [x, y, z + 0.036], [x + flip * 0.072, y + 0.052, z + 0.015]], 0.006, 0xc8e55a, fine);
}

export function makeFinch(florist) {
  const mantle = florist ? 0x55cbbe : 0xffb142, wing = florist ? 0x167d91 : 0xd74e37;
  const spot = florist ? 0x94ffdc : 0xffe68a, tie = florist ? 0xed405c : 0x168577;
  const mat = toonMat({ glow: true, rim: 0.65 }), ol = sharedOutline('char');
  const mesh = b => meshWithOutline(b.build(), mat, ol, { cast: false });
  const root = new THREE.Group(), body = new THREE.Group();
  root.name = florist ? 'Tansy' : 'Fig';
  const feet = new GB();
  for (const dir of [-1, 1]) {
    for (let i = -1; i <= 1; i++) feet.sphere(0.043, orange,
      { x: dir * 0.12 + i * 0.049, y: 0.046, z: i ? 0.09 : 0.111, sy: 0.89, sz: 1.93, ry: 0.39 * i, ...detail });
  }
  body.position.y = 0.067;
  const rig = new THREE.Group();
  rig.add(mesh(feet), body);
  root.add(rig);
  const b = new GB();
  tail(b, mantle, wing, spot);
  b.sphere(0.324, mantle, { y: 0.263, sy: 0.855, sz: 0.88, ws: 16, hs: 11 });
  b.sphere(0.24, cream, { y: 0.213, z: 0.108, sy: 0.865, sz: 0.8, ...detail, ws: 15, hs: 9 });
  b.torus(0.294, 0.037, tie, { y: 0.367, rx: Math.PI / 2, rs: 6, ts: 22, outline: false });
  for (const dir of [-1, 1]) {
    b.sphere(0.063, tie, { x: 0.058 * dir, y: 0.315, z: 0.311, sx: 1.16, sy: 0.78, sz: 0.54, rz: dir * 0.2, ...detail });
    b.sphere(0.058, 0xffbc41, { x: dir * 0.066, y: 0.16, z: 0.296, sy: 0.19, sz: 0.18, rz: dir * 0.53, ...bead });
  }
  b.sphere(0.039, gold, { y: 0.313, z: 0.353, ...detail, glow: 0.15 });
  // A soft heart-shaped face mask in front of the mantle.
  b.sphere(0.38, mantle, { y: 0.558, sy: 0.823, sz: 0.886, ws: 18, hs: 13 });
  for (const dir of [-1, 1]) {
    b.sphere(0.22, cream, { x: dir * 0.111, y: 0.539, z: 0.162, sx: 0.967, sy: 0.922, sz: 0.91,
      ...detail, ws: 16, hs: 11 });
    b.sphere(0.067, peach, { x: dir * 0.228, y: 0.496, z: 0.307, ry: dir * 0.54, sy: 0.54, sz: 0.286, ...detail });
    for (let j = 0; j < 2; j++) b.sphere(0.011, cream,
      { x: dir * (0.214 + j * 0.024), y: 0.50 + j * 0.007, z: 0.331 - j * 0.015, ...bead });
    b.tube([[dir * 0.112, 0.705, 0.302], [dir * 0.15, 0.719, 0.278], [dir * 0.185, 0.704, 0.265]], 0.009, wing, fine);
  }
  b.sphere(0.078, 0xc14b33, { y: 0.487, z: 0.358, sy: 0.49, sz: 0.88, ...detail });
  b.sphere(0.089, gold, { y: 0.526, z: 0.357, sy: 0.51, ...detail, glow: 0.15 });
  b.sphere(0.017, 0xfffad2, { x: 0.028, y: 0.55, z: 0.414, sy: 0.42, ...bead, glow: 0.51 });
  if (florist) {
    for (const dir of [-1, 1]) leaf(b, 0.164 + dir * 0.095, 0.848, 0.14, dir);
    rosette(b, styles[1], 0.142, 0.17, 0.821, 0.18, 0.48, 0.51, 0.3);
    rosette(b, styles[2], 0.074, 0.294, 0.737, 0.158, 0.8, 0.26, 0, true);
    b.sphere(0.079, mantle, { x: -0.093, y: 0.863, sy: 1.39, sz: 0.74, rz: 0.71, ...detail });
  } else {
    b.sphere(0.202, 0xef4836, { x: -0.055, y: 0.842, z: -0.032, sy: 0.56, rz: -0.28, ws: 14, hs: 8 });
    b.cyl(0.021, 0.027, 0.125, 0x7c4226, { x: -0.042, y: 0.968, z: -0.023, rz: -0.28, seg: 7 });
    leaf(b, 0.043, 0.982, -0.012, 1);
    leaf(b, -0.142, 0.972, 0.014, -1);
    b.sphere(0.033, 0xffd790, { x: -0.14, y: 0.908, z: 0.113, sx: 1.52, sy: 0.51, rz: 0.41, glow: 0.42, ...bead });
  }
  body.add(mesh(b));
  const gaze = new GB();
  eyes(gaze, florist ? 0x269aaf : 0xa44e36);
  const blink = mesh(gaze);
  blink.position.y = 0.597;
  body.add(blink);
  const wings = [];
  for (const d of [-1, 1]) {
    const w = new GB();
    w.sphere(0.152, wing, { x: 0.044 * d, y: -0.127, z: -0.018, sx: 0.52, sy: 1.28, sz: 0.99, rx: 0.47, ws: 11, hs: 8 });
    for (let i = 0; i < 3; i++) w.sphere(0.057, i === 1 ? spot : mantle, {
      x: d * (0.097 - 0.011 * i), y: -0.131 - i * 0.037, z: 0.054 - 0.074 * i, sx: 0.43, sy: 1.46, sz: 0.74, rx: 0.48, ...detail });
    const g = mesh(w);
    g.position.set(d * 0.284, 0.368, 0.01);
    body.add(g);
    wings.push(g);
  }

  wings.forEach((w, i) => (w.rotation.z = i ? 0.12 : -0.12));
  const still = stillOf(rig, root.name);   // S-087: from afar, in one piece
  let near = 0, turn = 0, hello = -1;
  function greet() { hello = 0; }
  function animate(t, dt, calm, angle, distance) {
    const phase = florist ? 1.86 : 0;
    const close = 1 - smoothstep(2.2, 5.6, distance);
    if (near < 0.01 && close > 0.15) greet();
    near = damp(near, close, 8, dt);
    turn = damp(turn, clamp(angle, -1.01, 1.01) * near, 7.3, dt);
    const cycle = (t + phase) % 4.17;
    blink.scale.y = 0.072 + 0.928 * smoothstep(0.012, 0.094, Math.min(Math.abs(cycle - 1.61), Math.abs(cycle - 1.88)));
    body.rotation.y = turn + (calm ? 0 : (1 - near) * sin(t * 1.63 + phase) * 0.24);
    if (hello >= 0) { hello += dt; if (hello > 1.07) hello = -1; }
    const wave = !calm && hello >= 0 ? sin(hello * Math.PI / 1.07) : 0;
    const idle = calm ? 0 : sin(t * 3.47 + phase);
    body.rotation.z = (0.043 + near * 0.082) * idle + 0.14 * wave;
    body.rotation.x = 0.041 + near * 0.154 + 0.055 * wave * sin(hello * TAU * 2.2);
    body.scale.y = 1 + 0.023 * idle + 0.08 * wave;
    wings[0].rotation.z = -0.12 + 0.04 * idle - wave * (1.57 + 0.72 * sin(hello * 19));
    wings[1].rotation.z = 0.12 - 0.04 * idle + 0.41 * wave;
  }
  /** d2: the camera's distance squared */
  function seen(d2) { if (still && stillFor(still, rig, d2)) still.rotation.copy(body.rotation); }
  return { root, greet, animate, seen };
}

// A little blushing pear with a green leaf, for Pip's item-get pose.
export function sunpear() {
  const b = new GB();
  b.lathe([[0, -0.116], [0.068, -0.12], [0.112, -0.098], [0.134, -0.044],
    [0.132, 0], [0.106, 0.048], [0.084, 0.087], [0.07, 0.133], [0.04, 0.154], [0, 0.141]],
    gold, { seg: 16, glow: 0.15, colorFn: (x, y) => y < -0.085 ? 0xf56538 : y < 0.032 ? 0xff9c19 : 0xffda39 });
  b.cyl(0.013, 0.015, 0.089, 0x815237, { x: 0.012, y: 0.176, rz: -0.31, seg: 7 });
  b.sphere(0.062, 0x8bd442, { x: -0.056, y: 0.197, rz: 0.36, sx: 1.27, sy: 0.59, sz: 0.38, ws: 10, hs: 6 });
  b.tube([[0, 0.176, 0.011], [-0.067, 0.201, 0.023], [-0.116, 0.218, 0.012]], 0.004, 0x287253, fine);
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3;
    b.sphere(0.026, 0xfffcab, { x: sin(a) * 0.112, y: 0.035, z: cos(a) * 0.112,
      sy: 0.54, sz: 0.32, ry: a, rx: -0.53, order: 'YXZ', glow: 0.6, ...bead });
  }
  return b.build();
}
