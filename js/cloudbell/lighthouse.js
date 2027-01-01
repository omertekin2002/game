// A little island carried by Luma. A painted saddle and paired chains
// follow her shoulders. They meet at a tuning bell beneath her throat.
import * as THREE from 'three';
import { addPaintedPart } from '../props.js';
import { GB } from '../toon.js';
import { TAU } from '../util.js';
import { C, around, bead, finial, gem, hoop, line, star, trim } from './art.js';
import { skinPoint } from './cetacean.js';

const { sin, cos, PI } = Math;
const roof = 0xb7374a, red = 0xfc6247, sea = 0x137987;

function tower(b) {
  b.lathe([[0, 0], [1.17, 0], [1.14, 0.32], [0.81, 3.43], [1, 3.54], [1.08, 3.71], [0, 3.71]], C.chalk, { seg: 16 });
  b.cyl(1.051, 1.14, 0.72, red, { y: 0.93, ...trim });
  b.cyl(0.89, 0.963, 0.64, red, { y: 2.523, ...trim });
  b.cyl(1.256, 1.12, 0.24, C.brass, { y: 3.63, ...trim });
  const porthole = new GB();
  porthole.sphere(0.245, C.navy, { ...bead, sz: 0.56 });
  porthole.torus(0.22, 0.064, C.brass, { ts: 14, rs: 5 });
  porthole.sphere(0.15, C.honey, { ...bead, z: 0.089, sz: 0.55, glow: 0.96 });
  for (let i = 0; i < 5; i++) {
    b.merge(porthole, around(TAU * i / 5, 1.002, 1.79));
    b.merge(porthole, around(TAU * (i + 0.47) / 5, 0.865, 3.09));
  }
  b.cyl(0.806, 0.84, 1.109, C.honey, { ...trim, y: 4.25, glow: 0.91 });
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10;
    b.cyl(0.057, 0.077, 1.07, C.cocoa, { ...around(a, 0.824, 4.27), ...trim, seg: 6 });
    b.cyl(0.04, 0.044, 0.46, C.jade, { ...around(a, 1.19, 3.97), ...trim, seg: 5 });
  }
  for (const [y, r, t, color] of [[3.72, 1.27, 0.067, C.gold], [4.16, 1.19, 0.051, C.jade],
    [4.82, 1.13, 0.083, C.gold], [5.08, 0.798, 0.07, roof], [5.32, 0.551, 0.06, roof]]) {
    b.torus(r, t, color, { ...hoop, y });
  }
  b.lathe([[0, 4.75], [1.19, 4.81], [0.83, 5.09], [0.47, 5.5], [0.15, 6], [0, 6.18]], red, { seg: 14 });
  finial(b, 0, 6.12, 0, 1.2, C.honey);
  b.cyl(0.042, 0.053, 1.4, C.brass, { ...trim, y: 6.32, seg: 6 });
  const pennant = new THREE.Shape();
  pennant.moveTo(0, 0); pennant.lineTo(1.42, 0.32); pennant.lineTo(0, 0.61); pennant.closePath();
  b.shape(pennant, 0.052, red, { y: 6.37, ry: PI * 0.5, bevel: 0.035, outline: false });
}

function sails() {
  const b = new GB(), sail = new GB();
  sail.box(0.072, 1.34, 0.09, C.brass, { y: 0.68 });
  sail.box(0.277, 0.846, 0.076, C.white, { x: 0.126, y: 0.925, ry: 0.17 });
  sail.box(0.283, 0.194, 0.093, red, { x: 0.127, y: 1.21, ry: 0.17, outline: false });
  for (let i = 0; i < 4; i++) b.merge(sail, { rz: TAU * i / 4 });
  b.sphere(0.21, C.gold, { z: 0.049 });
  b.sphere(0.123, C.honey, { ...bead, z: 0.226, glow: 0.57 });
  return b;
}

function grove(b) {
  b.sphere(1, 0x3d8b62, { sx: 3.09, sy: 0.65, sz: 3.25, y: -0.47, ws: 16, hs: 6 });
  for (let i = 0; i < 35; i++) {
    const a = i * TAU / 35, r = 2.63 + 0.18 * cos(7 * a);
    b.ico(0.46, [0x88bc4f, 0xd7df63, 0x57ae68, 0x31886c][i % 4],
      { ...around(a, r, -0.26), sy: 0.93 + 0.28 * sin(i * 2.3), detail: 0, outline: false });
    if (i % 3 === 0) b.sphere(0.134, i % 2 ? red : C.honey, { ...around(a, r, 0.16), ...bead, glow: 0.24 });
  }
  for (const [x, z, size, bright] of [[-1.64, 0.75, 1.26, true], [0.64, 1.92, 0.81, false], [-1.39, -1.84, 1.3, false], [1.44, -1.81, 0.73, true]]) {
    const tree = new GB();
    tree.cyl(0.089, 0.15, 1.36, C.cocoa, { ...trim, y: 0.56, seg: 8 });
    for (let i = 0; i < 5; i++) {
      tree.sphere(0.64, (bright ? [0xffb281, 0xf05b6c] : [0xe8a8fc, 0xa768cb])[i % 2],
        { ...around(i * 1.9, 0.36, 1.86 - i * 0.159), ...bead, glow: 0.21 });
    }
    b.merge(tree, { x, z, s: size });
  }
}

function harness(b) {
  // The mount is broad underneath the turf, with an inset layer of
  // enamel above a brass edge. It rests on the wider part of the back.
  b.cyl(2.99, 2.24, 0.73, C.cocoa, { y: 2.94, z: 0.42, seg: 24 });
  for (const [r, y, t, color] of [[2.63, 2.86, 0.11, C.brass], [2.79, 3.08, 0.18, sea], [2.94, 3.22, 0.113, C.gold]]) {
    b.torus(r, t, color, { ...hoop, y, z: 0.42 });
  }
  for (const d of [-1, 1]) {
    const chain = (k, arc) => Array.from({ length: 29 }, (_, j) => {
      const u = j / 28;
      return skinPoint(k + arc * sin(u * PI), 0.161 + u * 0.839, d, 0.076);
    });
    const points = chain(5.13, -0.81);
    b.tube(points, 0.138, C.cocoa, { rs: 6, tseg: 33, outline: false });
    for (const k of [5.02, 5.24]) b.tube(chain(k, -0.81), 0.043, C.gold, { ...line, tseg: 32, glow: 0.41 });
    for (let i = 1; i < points.length; i += 2) {
      const [x, y, z] = points[i];
      b.sphere(0.161, i % 4 === 1 ? C.gold : C.mint, { ...bead, x, y, z, glow: 0.39 });
    }
    const [x, y, z] = skinPoint(4.36, 0.435, d, 0.171);
    const jewel = new GB();
    jewel.sphere(0.49, C.jade, { ...bead, sz: 0.41 });
    jewel.torus(0.469, 0.083, C.gold, { ts: 20, rs: 6 });
    star(jewel, 0.357, C.honey, { z: 0.185 });
    b.merge(jewel, { x, y, z, ry: d * 1.24 });
    // A string of small star lanterns steps down to the stern.
    const back = Array.from({ length: 21 }, (_, i) => skinPoint(7.09 + i * 0.134,
      0.253 + i * 0.013 + 0.087 * Math.abs(sin(i * PI / 10)), d, 0.087));
    b.tube(back, 0.038, C.gold, { ...line, tseg: 24 });
    for (let j = 0; j < 3; j++) {
      const [x, y, z] = back[j * 8 + 3], len = 0.76 + j * 0.24;
      b.cyl(0.021, 0.03, len, C.honey, { ...trim, x, y: y - len / 2, z, seg: 5 });
      gem(b, 0.183, j % 2 ? C.honey : C.mint, { x, y: y - len, z, sy: 1.95, glow: 0.79 });
    }
  }
}

export function lighthouse(art, root) {
  const b = new GB(), top = new GB(), garden = new GB();
  harness(b); tower(top);
  if (!addPaintedPart(b, 'grove', new THREE.Matrix4().makeTranslation(0, 3.805, 0.42))) {
    grove(garden);
    b.merge(garden, { y: 3.805, z: 0.42 });
  }
  b.merge(top, { x: -0.36, y: 3.81, z: 0.54, s: 0.9 });
  const angle = 1.23;
  const stand = new THREE.Matrix4().makeRotationY(angle).setPosition(1.46, 3.81, -0.16);
  if (!addPaintedPart(b, 'mill_body', stand)) {
    const mill = new GB();
    mill.cyl(0.49, 0.717, 1.62, C.chalk, { y: 0.75, seg: 10 });
    mill.cone(0.8, 1.31, sea, { y: 2.09, seg: 10 });
    mill.torus(0.79, 0.065, C.gold, { ...hoop, y: 1.48 });
    mill.cyl(0.117, 0.131, 0.62, C.cocoa, { ...trim, y: 1.59, z: 0.54, rx: PI / 2 });
    b.merge(mill, { x: 1.46, y: 3.81, z: -0.16, ry: angle });
  }
  const wheel = art.paint(sails(), false);
  wheel.position.set(1.46 + 0.82 * sin(angle), 5.4, -0.16 + 0.82 * cos(angle));
  wheel.rotation.y = angle;
  const bell = new GB();
  bell.torus(0.24, 0.073, C.brass, { y: -0.267, ts: 14, rs: 6 });
  bell.lathe([[0, -1.39], [0.62, -1.32], [0.39, -1.02], [0.36, -0.69], [0.3, -0.54], [0, -0.42]], C.gold, { seg: 18, glow: 0.39 });
  bell.torus(0.593, 0.071, C.honey, { ...hoop, y: -1.309 });
  bell.torus(0.413, 0.066, red, { ...hoop, y: -1.039 });
  bell.sphere(0.185, C.cocoa, { y: -1.462, ...bead });
  const chime = art.paint(bell, false);
  chime.position.set(0, -3.27, 3.13);
  root.add(art.paint(b, false), wheel, chime);
  return t => {
    wheel.rotation.z = -t * 1.27;
    chime.rotation.x = 0.29 - 0.23 * cos(t * 1.92);
    chime.rotation.z = 0.17 * sin(t * 1.39);
  };
}
