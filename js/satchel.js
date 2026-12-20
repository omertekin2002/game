// Pip's field bag. The rolled chart rides beneath his hood. Three little
// enamel pins remember the Starseeds he has found, even after planting.
import * as THREE from 'three';
import { GB, meshWithOutline } from './toon.js';
import { SEEDS, SEED_ORDER } from './data.js';
import { starShape, paintedPart } from './props.js';

const PI = Math.PI;
const hide = 0x8b4332, flap = 0xcb6635, seam = 0xffc275, ink = 0x592e34;
const brass = 0xfdb541, paper = 0xffedbd, blue = 0x1e777d;
const pin = { ws: 8, hs: 5, outline: false };

let built;
function sew() {
  const b = new GB();
  b.rbox(0.236, 0.164, 0.128, hide, { radius: 0.038 });
  b.rbox(0.216, 0.128, 0.058, blue, { y: -0.013, z: -0.052, radius: 0.023, outline: false });
  b.rbox(0.238, 0.089, 0.067, flap, { y: 0.034, z: -0.063, radius: 0.033 });
  const line = { rs: 4, tseg: 10, outline: false };
  b.tube([[-0.113, 0.027, -0.081], [-0.072, 0.007, -0.095], [0, -0.003, -0.095],
    [0.072, 0.007, -0.095], [0.113, 0.027, -0.081]], 0.0042, seam, line);
  // Shoulder loops, buckled straps and chart seals.
  for (const d of [-1, 1]) {
    const x = d * 0.081;
    b.tube([[d * 0.142, 0.098, 0.163], [d * 0.126, 0.109, 0.088],
      [d * 0.111, 0.072, 0.01], [d * 0.095, 0.045, -0.012]], 0.016, hide, line);
    b.box(0.023, 0.132, 0.012, ink, { x, y: -0.001, z: -0.09, outline: false });
    b.box(0.033, 0.024, 0.017, brass, { x, y: -0.014, z: -0.092, outline: false, glow: 0.12 });
    b.box(0.02, 0.012, 0.01, hide, { x, y: -0.013, z: -0.098, outline: false });
    b.sphere(0.0055, brass, { x, y: -0.05, z: -0.096, ...pin });
    for (let j = 0; j < 2; j++) {
      b.box(0.013, 0.0036, 0.0045, seam, { x: d * (0.042 + j * 0.019), y: 0.054, z: -0.095, outline: false });
    }
  }
  b.shape(starShape(0.032, 0.017), 0.012, brass, { y: 0.027, z: -0.101, glow: 0.38, bevel: 0.002, outline: false });
  b.sphere(0.008, paper, { y: 0.026, z: -0.108, ...pin, glow: 0.21 });
  const roll = { y: 0.084, z: -0.046, rz: PI / 2, seg: 12 };
  b.cyl(0.032, 0.032, 0.262, paper, roll);
  for (const d of [-1, 1]) {
    b.cyl(0.036, 0.036, 0.022, hide, { ...roll, x: d * 0.084, outline: false });
    b.cyl(0.033, 0.033, 0.008, brass, { ...roll, x: d * 0.115, outline: false });
    b.cyl(0.018, 0.018, 0.01, 0xa45639, { ...roll, x: d * 0.13, outline: false });
    b.cyl(0.013, 0.013, 0.009, paper, { ...roll, x: d * 0.132, outline: false });
  }
  const pins = [];
  for (let i = 0; i < 3; i++) {
    // A teal oval with a coloured bead once its Starseed is safe.
    const p = { x: (1 - i) * 0.039, y: -0.039, z: -0.082, sy: 1.16, sz: 0.52, ...pin };
    b.sphere(0.017, brass, p);
    b.sphere(0.0136, blue, { ...p, z: -0.089 });
    pins.push(b.parts.at(-1));
  }
  let i = 0;
  const ranges = [];
  for (const g of b.parts) {
    const n = g.attributes.position.count;
    if (pins.includes(g)) ranges.push([i, i + n]);
    i += n;
  }
  const { geo, ol } = b.build();
  let prev = 0;
  const c = new THREE.Color();
  function update(S) {
    if (!S) return;
    const mask = (S.seeds.woods ? 1 : 0) | (S.seeds.peaks ? 2 : 0) | (S.seeds.shores ? 4 : 0);
    if (mask === prev) return;
    prev = mask;
    const { color, glow } = geo.attributes;
    for (let j = 0; j < 3; j++) {
      const on = S.seeds[SEED_ORDER[j]] > 0;
      c.set(on ? SEEDS[SEED_ORDER[j]].color : blue);
      for (let k = ranges[j][0]; k < ranges[j][1]; k++) {
        color.setXYZ(k, c.r, c.g, c.b); glow.setX(k, on ? 0.92 : 0);
      }
    }
    color.needsUpdate = glow.needsUpdate = true;
  }
  return { geo, ol, update };
}

// Same bag in the mirror, on foot and aboard Nori. The cloth follows the
// torso, the same ink, fade and scene layer as the rest of Pip.
export function satchel(parent, glb, mat, inkMat) {
  built ||= sew();
  // The tailoring is fitted to hero.glb. Share its transform and dither
  // in both the game and Tansy's fitting mirror.
  const suit = glb && paintedPart('tailoring');
  if (suit) {
    const trim = meshWithOutline(suit, mat, null, { cast: false });
    trim.name = 'Pip’s embroidery';
    parent.add(trim);
  }
  const bag = meshWithOutline(built, mat, inkMat, { cast: false });
  bag.name = 'Pip’s field bag';
  bag.position.set(0, glb ? 0.251 : 0.086, glb ? -0.177 : -0.224);
  bag.rotation.x = 0.084;
  parent.add(bag);
  return built.update;
}
