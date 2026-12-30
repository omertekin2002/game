// The star harp and its clockwork canopy. Four spanning arches leave the
// approaches from all the bridges open. Each bell wakes a different planet.
import * as THREE from 'three';
import { addPaintedPart } from '../props.js';
import { GB } from '../toon.js';
import { TAU, angDiff } from '../util.js';
import { HARP, BELLS, flag, SONG } from './gardens.js';
import { C, around, bead, gem, hoop, line, rosette, star, trim } from './art.js';

const { cos, sin, PI } = Math;
function pillar() {
  const b = new GB();
  const profile = [[0, 0], [0.94, 0], [0.88, 0.23], [0.78, 0.31], [0.76, 0.86],
    [0.54, 1.18], [0.43, 1.47], [0.38, 4.72], [0.48, 5.16], [0.74, 5.62], [0.77, 5.87], [0, 5.87]];
  b.lathe(profile, C.chalk, { seg: 12 });
  for (const [r, y, h, c] of [[0.9, 0.23, 0.12, C.brass], [0.81, 0.39, 0.13, C.jade], [0.83, 0.82, 0.14, C.gold],
    [0.56, 1.18, 0.13, C.jade], [0.49, 1.42, 0.11, C.gold], [0.472, 4.84, 0.27, C.jade], [0.57, 5.17, 0.16, C.gold],
    [0.84, 5.67, 0.18, C.jade], [0.93, 5.89, 0.26, C.brass]]) {
    b.cyl(r, r + 0.013, h, c, { ...trim, y, seg: 12 });
  }
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    b.cyl(0.037, 0.056, 3.36, C.sand, { ...around(a, 0.398, 3.09), ...trim, seg: 5 });
    gem(b, 0.146, C.mint, { ...around(a, 0.52, 5.34) });
  }
  b.cyl(0.6, 0.68, 0.89, C.jade, { y: 6.35, seg: 8 });
  b.lathe([[0, 6.64], [0.86, 6.82], [0.73, 6.97], [0.52, 7.13], [0.15, 7.67], [0, 7.96]], 0x174972, { seg: 12 });
  b.torus(0.846, 0.063, C.gold, { ...hoop, y: 6.83 });
  b.sphere(0.223, C.honey, { ...bead, y: 7.78, glow: 0.47 });
  b.cone(0.118, 0.7, C.brass, { ...trim, y: 8.14, seg: 7 });
  return b;
}

function arcade(b) {
  const column = pillar(), arch = new GB();
  const edge = 5.85 / Math.SQRT2;
  const path = (height, depth) => Array.from({ length: 19 }, (_, i) => {
    const a = PI * i / 18;
    return [cos(a) * edge, 4.47 + height * sin(a), edge + depth];
  });
  arch.tube(path(3.31, 0), 0.36, C.chalk, { rs: 8, tseg: 26 });
  for (const d of [-1, 1]) {
    arch.tube(path(3.21, d * 0.33), 0.079, C.gold, { ...line, tseg: 26 });
    arch.tube(path(3.51, d * 0.31), 0.096, C.jade, { ...line, tseg: 26 });
    for (let i = 0; i < 3; i++) {
      const a = 0.34 + i * 0.31, x = d * edge * cos(a), y = 4.47 + 3.01 * sin(a), drop = 0.31 + i * 0.21;
      arch.cyl(0.031, 0.031, drop, C.brass, { x, y: y - drop / 2, z: edge, ...trim, seg: 6 });
      gem(arch, 0.18, i % 2 ? C.gold : C.mint, { x, y: y - drop, z: edge });
    }
  }
  arch.torus(0.594, 0.112, C.brass, { y: 7.28, z: edge, rs: 6, ts: 22 });
  arch.cyl(0.561, 0.561, 0.49, C.blue, { y: 7.28, z: edge, rx: PI / 2, seg: 16 });
  for (const d of [-1, 1]) {
    star(arch, 0.435, C.honey, { y: 7.28, z: edge + d * 0.28 });
    arch.torus(0.54, 0.045, C.gold, { y: 7.28, z: edge + d * 0.27, ts: 18, rs: 5, outline: false });
  }
  for (let i = 0; i < 4; i++) {
    const a = TAU * i / 4;
    b.merge(column, around(a + PI / 4, 5.85, 0)); b.merge(arch, { ry: a });
  }
  // Scalloped turquoise ceiling with a gold-edged oculus.
  b.lathe([[1.32, 8.42], [2.4, 8.07], [4.23, 7.53], [4.48, 7.77], [4.08, 7.96], [3.02, 8.26],
    [2.03, 8.48], [1.45, 8.92], [1.32, 8.89], [1.32, 8.42]], C.jade, { seg: 36 });
  for (const [y, r, h] of [[7.69, 4.44, 0.11], [7.95, 4.15, 0.073], [8.23, 3.06, 0.078], [8.45, 2.19, 0.061], [8.88, 1.5, 0.135]]) {
    b.torus(r, h, C.gold, { ...hoop, y, ts: 48 });
  }
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24;
    const seam = [[4.43, 7.79], [3.12, 8.26], [2.13, 8.48], [1.53, 8.9]];
    b.tube(seam.map(([r, y]) => [r * sin(a), y, r * cos(a)]), 0.047, C.mint, { ...line, tseg: 5 });
    b.sphere(0.113, C.honey, { ...around(a, 4.48, 7.79), ...bead, glow: 0.41 });
  }
  // The suspended plumb bob doubles as a beacon when looking up from inside.
  b.torus(1.17, 0.08, C.gold, { ...hoop, y: 8.07 });
  gem(b, 0.64, C.mint, { y: 7.59, sy: 2.54, glow: 0.64 });
  for (let i = 0; i < 12; i++) {
    const a = TAU * i / 12, y = 6.43 + cos(a * 4) * 0.49;
    b.cyl(0.027, 0.026, 8.22 - y, C.brass, { ...around(a, 1.69, (8.22 + y) / 2), ...trim, seg: 4 });
    gem(b, 0.17, C.honey, { ...around(a, 1.69, y), sy: 2.84 });
  }
}

function orrery(art, root) {
  const h = 12.21, rings = [];
  const fixed = new GB();
  fixed.torus(3.83, 0.135, C.brass, { ts: 56, rs: 7, y: h });
  fixed.torus(3.82, 0.087, C.gold, { ts: 56, rs: 6, y: h, z: 0.122, outline: false });
  for (let i = 0; i < 36; i++) {
    const a = TAU * i / 36;
    fixed.box(0.067, i % 3 ? 0.2 : 0.5, 0.13, C.honey, { x: -sin(a) * 3.65, y: h + cos(a) * 3.65, rz: a, outline: false, glow: 0.34 });
  }
  fixed.cyl(0.041, 0.1, 1.33, C.gold, { ...trim, y: h + 4.3 });
  star(fixed, 0.6, C.honey, { y: h + 4.96, outline: true });
  fixed.cyl(0.13, 0.22, 3.39, C.brass, { y: h - 2.14, seg: 9 });
  root.add(art.paint(fixed, false));
  // Cast latitude lines and three moving orbital planes.
  for (let i = 0; i < BELLS.length; i++) {
    const b = new GB(), r = 2.02 + i * 0.64;
    b.torus(r, 0.081, i % 2 ? C.brass : C.gold, { ...hoop, ts: 42 });
    b.torus(r - 0.13, 0.027, C.honey, { ...hoop, ts: 42, glow: 0.58 });
    for (let j = 0; j < 12; j++) b.sphere(0.095, C.honey, { ...around(j / 12 * TAU, r, 0), ...bead, glow: 0.69 });
    const pivot = new THREE.Group(), ring = art.paint(b, false);
    const ball = new GB(), hue = BELLS[i].color;
    ball.sphere(0.41, hue, { ws: 16, hs: 9, glow: 0.57 });
    ball.torus(0.58, 0.056, C.honey, { ...hoop, rx: 1.03, glow: 0.47 });
    const planet = art.paint(ball, false);
    planet.position.z = r; ring.add(planet); ring.rotation.x = 0.88 - i * 0.96;
    pivot.position.y = h;
    pivot.add(ring); root.add(pivot);
    rings.push({ pivot, ring, planet });
  }
  const starwheel = new GB();
  starwheel.sphere(1.1, C.coral, { ws: 22, hs: 12, glow: 0.66 });
  star(starwheel, 1.39, C.honey, { z: 0.81, outline: true, glow: 0.8 });
  star(starwheel, 1.39, C.honey, { z: -0.81, outline: true, glow: 0.8 });
  for (let i = 0; i < 10; i++) {
    const a = TAU * i / 10;
    gem(starwheel, 0.16, C.gold, { x: sin(a) * 1.35, y: cos(a) * 1.35, rz: -a, sy: 2.35 });
  }
  const sun = art.paint(starwheel, false); sun.position.y = h; root.add(sun);
  return (t, S) => {
    sun.rotation.y = sin(t * 0.49) * 0.54;
    rings.forEach(({ pivot, ring, planet }, i) => {
      pivot.rotation.y = t * (0.143 + i * 0.083) + i * 2.1;
      ring.rotation.y = t * (0.55 - i * 0.11) + i * 2;
      planet.visible = !!S.flags[flag(BELLS[i])];
    });
  };
}

function lyre(art, root) {
  const b = new GB(), strings = new GB();
  b.lathe([[0, 0], [1.56, 0], [1.54, 0.18], [1.27, 0.36], [1.14, 0.84], [1.35, 1.04], [1.3, 1.15], [0, 1.15]], C.chalk, { seg: 24 });
  b.cyl(1.23, 1.29, 0.44, C.blue, { y: 0.59, seg: 24 });
  rosette(b, 1.28, 24, 0.59, C.mint);
  for (const [r, y, hue] of [[1.49, 0.18, C.brass], [1.29, 0.38, C.gold], [1.24, 0.79, C.honey], [1.34, 1.09, C.gold]]) {
    b.torus(r, 0.052, hue, { ...hoop, y });
  }
  b.cyl(1.3, 1.32, 0.057, C.jade, { y: 1.16, seg: 32 });
  b.torus(1.13, 0.025, C.honey, { ...hoop, y: 1.19, glow: 0.6 });
  root.add(art.paint(b));
  const bow = new GB(), painted = addPaintedPart(bow, 'harp_bow');
  if (!painted) {
    for (const d of [-1, 1]) {
      const arch = [[0, 1.29], [0.59, 1.47], [0.94, 2.06], [0.86, 2.61], [0.98, 3.1], [1.24, 3.35], [1.32, 3.05], [1.18, 2.96]];
      bow.tube(arch.map(([x, y]) => [d * x, y, 0]), 0.125, C.gold, { rs: 8, tseg: 23 });
      bow.tube(arch.slice(0, 6).map(([x, y]) => [d * x, y, 0.112]), 0.04, C.honey, { ...line, tseg: 18 });
      bow.sphere(0.149, C.mint, { x: 1.18 * d, y: 2.96, ...bead, glow: 0.53 });
      gem(bow, 0.189, C.ruby, { x: d * 0.94, y: 2.11, z: 0.086 });
      for (let i = 0; i < 3; i++) bow.sphere(1, i % 2 ? C.honey : C.chalk, {
        ...bead, x: d * (1.18 - 0.046 * i), y: 2.48 - i * 0.145, rz: d * (0.76 - i * 0.17), sx: 0.43 - 0.053 * i, sy: 0.098, sz: 0.075 });
    }
    bow.tube([[-0.91, 2.83, 0], [0, 3.04, 0], [0.91, 2.83, 0]], 0.087, C.brass, line);
    bow.sphere(1, C.cocoa, { ...bead, y: 1.39, sx: 0.72, sy: 0.24, sz: 0.38, ws: 14 });
    star(bow, 0.274, C.honey, { y: 1.41, z: 0.367 });
    star(bow, 0.24, C.honey, { y: 3.17, z: 0.07 });
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.214, top = 3.04 - x * x * 0.33, base = 1.49 + 0.29 * x * x;
    strings.cyl(0.022, 0.024, top - base, i % 2 ? C.honey : C.mint, { x, y: (base + top) / 2, ...trim, seg: 5, glow: 1 });
    if (!painted) strings.sphere(0.067, C.honey, { x, y: top, z: 0.079, ...bead });
  }
  const harp = art.paint(bow), wires = art.paint(strings, false);
  harp.add(wires); root.add(harp);
  return (t, S, pl, dt) => {
    const turn = Math.atan2(pl.x, pl.z);
    harp.rotation.y += angDiff(harp.rotation.y, turn) * (1 - Math.exp(-dt * 4));
    wires.scale.z = S.flags[SONG] ? 1 + sin(t * 4) * 0.24 : 1;
  };
}

export function observatory(art) {
  const root = new THREE.Group(), b = new GB();
  root.position.set(HARP.x, HARP.y, HARP.z);
  arcade(b);
  root.add(art.paint(b)); art.root.add(root);
  const spin = orrery(art, root), face = lyre(art, root);
  return (t, S, pl, dt) => { spin(t, S); face(t, S, pl, dt); };
}
