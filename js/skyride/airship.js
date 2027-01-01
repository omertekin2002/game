// A koi airship moored in the breeze off the western headland. Its envelope,
// fins, rigging and cabin form a single mesh. Only the stern screw turns.
import * as THREE from 'three';
import { GB, meshWithOutline, sharedOutline, toonMat, weldIndexed } from '../toon.js';
import { addPaintedPart, starShape } from '../props.js';
import { TAU } from '../util.js';

const cream = 0xffe6a7, white = 0xfff7da, coral = 0xef4e32, red = 0xb62635;
const teal = 0x1d8a86, navy = 0x17395a, ink = 0x21213d, gold = 0xffb83b, wood = 0x773b31;
const thin = { outline: false, rs: 5, tseg: 9 };
const bead = { outline: false, ws: 8, hs: 6 };
const hoop = { outline: false, rs: 5, ts: 32 };

// A fluted silk envelope, drawn from stern to nose along +Z. Two bands
// wrap all the way around. The fabric panels meet at a darker seam.
function envelope(b) {
  if (addPaintedPart(b, 'koi_body')) return;
  const profile = [[0, -9.6], [0.89, -9.35], [1.78, -8.52], [2.55, -7.38], [3.15, -6.21],
    [3.65, -5], [4.02, -3.6], [4.36, -2], [4.62, -0.46], [4.71, 1.3], [4.6, 3],
    [4.32, 4.62], [3.83, 6], [3.17, 7.47], [2.11, 8.72], [1.1, 9.32], [0, 9.55]];
  const shape = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), 64);
  const p = shape.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = Math.floor(i / profile.length) % 4 === 0 ? 0.97 : 1;
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  shape.computeVertexNormals();
  const c = new THREE.Color();
  b.add(shape, 0, { rx: Math.PI / 2, colorFn: (x, y, z) => {
    const hem = -1.76 + 0.41 * Math.sin(z * 0.78);
    const panel = Math.atan2(x, y) * 16;
    const paint = y < hem || z > 9.3 ? white : z < -7.3 || (z > -4 && z < -1.8) ? cream :
      z < -5 || z > 4.6 ? coral : 0xff7628;
    return c.setHex(paint).multiplyScalar((0.92 - 0.065 * Math.cos(panel)) * (1 + 0.048 * y));
  } });
  for (const [r, z] of [profile[5], profile[11]]) {
    b.torus(r, 0.17, red, { z, ...hoop });
    b.torus(r + 0.14, 0.07, gold, { z, ...hoop, glow: 0.15 });
  }
  // Porthole eyes set in enamel, two little patches of blush and a smile.
  for (const d of [-1, 1]) {
    const ry = d * 1.055;
    const pos = (r, y) => ({ x: d * (3.29 + 0.85 * r), y, z: 7.17 + r * 0.51, ry });
    b.sphere(1.09, red, { ...pos(0, 0.28), sz: 0.38, ws: 14, hs: 9 });
    b.sphere(0.95, cream, { ...pos(0.15, 0.28), sz: 0.35, ws: 14, hs: 9, outline: false });
    b.sphere(0.765, ink, { ...pos(0.38, 0.29), sz: 0.41, ws: 14, hs: 8 });
    b.sphere(0.26, white, { ...pos(0.67, 0.54), z: 7.59, ...bead, glow: 0.81 });
    b.sphere(0.125, 0x8fe8ee, { ...pos(0.67, -0.05), ...bead, glow: 0.66 });
    b.sphere(0.73, 0xff946f, { x: 3.47 * d, y: -0.96, z: 6.65, ry, sy: 0.39, sz: 0.35, ...bead });
    b.torus(1.03, 0.12, red, { x: 4.65 * d, y: 0.9, z: 1.77, ry: d * 1.57, ...hoop });
    b.shape(starShape(0.94, 0.495), 0.16, cream, { x: 4.71 * d, y: 0.9, z: 1.77, ry: d * 1.57, bevel: 0.06, glow: 0.4 });
  }
  b.tube([[-1.1, -0.33, 9.37], [-0.55, -0.62, 9.46], [0, -0.71, 9.51], [0.55, -0.62, 9.46],
    [1.1, -0.33, 9.37]], 0.091, wood, thin);
}

// The fins fan out from a wooden spar. Their raised centre seams catch
// sunlight even when the airship is a small silhouette from the beach.
function fins(b) {
  if (addPaintedPart(b, 'koi_fins')) return;
  for (const d of [-1, 1]) {
    // Forked tail with pleated orange lobes and a cream edge.
    for (let i = 0; i < 3; i++) {
      const rx = d * (0.84 - i * 0.31), length = 3.98 - i * 0.6;
      b.sphere(1, [red, coral, 0xff993c][i], { x: 0, y: d * (1.98 - 0.57 * i),
        z: -10.48 - i * 0.15, rx, sx: 0.41, sy: 1.17, sz: length, ws: 10, hs: 6 });
    }
    b.tube([[0, 0, -8.56], [0, d * 2.62, -9.3], [0, d * 4.21, -11.42], [0, d * 4.76, -13.1]],
      0.145, gold, thin);
    for (let i = 0; i < 3; i++) {
      const ry = d * (0.91 - 0.27 * i);
      b.sphere(1, [red, coral, gold][i], { x: d * (5.59 - 0.38 * i), y: -0.56 + 0.04 * i,
        z: -1.66 - i * 0.88, ry, rz: d * 0.26, sx: 0.98, sy: 0.35, sz: 3.43 - i * 0.27, ws: 10, hs: 6 });
    }
  }
  b.sphere(1, red, { y: 4.6, z: -0.9, sy: 1.33, sx: 0.52, sz: 3.2, rx: 0.46, ws: 12, hs: 6 });
  b.sphere(1, coral, { y: 4.04, z: -3.18, sy: 1.18, sx: 0.49, sz: 2.42, rx: 0.43, ws: 12, hs: 6 });
}

function cabin(b) {
  if (addPaintedPart(b, 'koi_gondola')) return;
  // Cables fan in to a timber rail, with golden joints on the corners.
  for (const d of [-1, 1]) {
    for (const [r, z, end] of [[3.65, -5, -2.78], [4.32, 4.62, 2.76]]) {
      const pad = r * 0.87;
      b.tube([[pad * d, -r * 0.488, z], [2.43 * d, -4.84, z * 0.78], [1.4 * d, -6.6, end]], 0.07, wood, thin);
      b.sphere(0.31, gold, { x: pad * d, y: -r * 0.488, z, ...bead });
      b.sphere(0.23, gold, { x: 1.4 * d, y: -6.6, z: end, ...bead });
    }
    for (const z of [-2.65, -1.32, 0, 1.32, 2.65]) {
      b.cyl(0.074, 0.074, 1.22, wood, { x: d * 1.37, y: -6.23, z, seg: 5, outline: false });
    }
    b.box(0.2, 0.21, 6.44, gold, { x: d * 1.4, y: -6.78 });
  }
  b.box(2.66, 1.51, 5.29, 0xffc56a, { y: -6.28, glow: 0.61 });
  b.sphere(1, teal, { y: -5.62, sx: 1.95, sy: 0.62, sz: 4.07, ws: 14, hs: 6 });
  b.sphere(1, 0, { y: -6.91, sx: 1.74, sy: 1.44, sz: 4.52, ws: 16, hs: 8,
    colorFn: (x, y) => y > -6.86 ? wood : y > -7.37 ? teal : navy });
  for (let i = -1; i <= 1; i++) {
    b.cyl(0.068, 0.068, 1.32, wood, { x: 0.91 * i, y: -6.23, z: 2.7, seg: 6, outline: false });
  }
  b.sphere(0.42, gold, { y: -6.85, z: 4.43, glow: 0.42, ...bead });
  b.cyl(0.24, 0.27, 1.65, wood, { y: -7.06, z: -4, rx: Math.PI / 2, seg: 8 });
  for (const d of [-1, 1]) for (let i = -1; i <= 1; i++) {
    const x = d * (1.55 - 0.21 * Math.abs(i));
    b.torus(0.24, 0.069, gold, { x, z: 2 * i, y: -7.46, ry: d * 1.57, ts: 10, rs: 4, outline: false });
    b.sphere(0.21, 0xffe577, { x, z: 2 * i, y: -7.46, glow: 0.93, ...bead });
  }
}

export function createAirship() {
  const root = new THREE.Group(), b = new GB(), screw = new GB();
  root.name = 'Koi airship'; root.userData.cull = { dist: 230, fade: 35 };
  envelope(b); fins(b); cabin(b);
  const mat = toonMat({ glow: true, glowBase: 0.35, nightGlow: true, nightGlowAmt: 1.28 });
  const { geo, ol } = b.build();
  root.add(meshWithOutline({ geo: weldIndexed(geo), ol }, mat, sharedOutline('big'), { cast: false }));
  screw.sphere(0.36, gold, { ...bead });
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * TAU;
    screw.sphere(1, 0xf18b32, { x: -Math.sin(a) * 0.91, y: Math.cos(a) * 0.91,
      rz: a, sy: 0.94, sx: 0.33, sz: 0.11, ...bead });
  }
  const prop = new THREE.Mesh(screw.build().geo, mat);
  prop.position.set(0, -7.06, -4.81); root.add(prop);
  function update(t, calm) {
    const a = t * 0.063;
    root.position.set(-150 + Math.cos(a) * 4, 15.8 + Math.sin(a * 2) * 1.58, 60 + Math.sin(a) * 7);
    root.rotation.set(0.041 * Math.cos(a * 3), 2.07 + Math.cos(a) * 0.18, 0.062 * Math.sin(a * 3.5), 'YXZ');
    root.updateWorldMatrix(false, false);
    prop.rotation.z = calm ? 0 : t * 4.7;
  }
  update(0, false);
  return { root, update };
}
