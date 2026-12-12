// Garden meshes belong to the current Scenery. Returning home releases the
// whole build, including the animated parts, buffers and canvas textures.
import * as THREE from 'three';
import { GB, meshWithOutline, sharedOutline, toonMat, weldIndexed } from '../toon.js';
import { starShape } from '../props.js';
import { TAU } from '../util.js';

export const C = {
  chalk: 0xfff2ca, sand: 0xd79565, white: 0xfff9e0, cocoa: 0x813f40,
  gold: 0xffbd37, brass: 0xbc6432, honey: 0xffe27a, navy: 0x24305f, ink: 0x38294c,
  jade: 0x117878, blue: 0x234795, mint: 0x48dde0, ruby: 0xf15448, coral: 0xff8658,
};
export const bead = { ws: 8, hs: 5, outline: false };
export const line = { rs: 5, tseg: 10, outline: false };
export const hoop = { rx: Math.PI / 2, rs: 5, ts: 24, outline: false };
export const trim = { seg: 16, outline: false };
export const around = (a, r, y) => ({ x: Math.sin(a) * r, y, z: Math.cos(a) * r, ry: a, order: 'YXZ' });
export function star(b, r, col, o) {
  b.shape(starShape(r, r * 0.49), r * 0.21, col, { bevel: r * 0.07, glow: 0.43, outline: false, ...o });
}
export function gem(b, r, col, o) {
  b.add(new THREE.OctahedronGeometry(r), col, { glow: 0.31, sy: 1.65, outline: false, ...o });
}

export function workshop(scenery) {
  const mat = scenery.own(toonMat({ grad: 'soft', glow: true, glowBase: 0.52, nightGlow: true, nightGlowAmt: 1.34 }));
  const root = new THREE.Group();
  root.name = 'Cloudbell Gardens';
  root.userData.cull = { dist: Infinity };
  scenery.root.add(root);
  function paint(b, cast = true, material = mat) {
    const { geo, ol } = b.build();
    const obj = meshWithOutline({ geo: scenery.own(weldIndexed(geo)), ol: scenery.own(ol) },
      material, sharedOutline('prop'), { cast, receive: true });
    return obj;
  }
  return { root, paint, mat, own: (...a) => scenery.own(...a) };
}

// A closed, curved petal. The centre vein rises before the sides, and the
// coloured underside curls back underneath. Its pivot is at the calyx.
export function petal(length, width, color) {
  const v = [], ix = [];
  for (let j = 0; j <= 8; j++) {
    const t = j / 8, w = (0.02 + Math.sin(t * Math.PI * 0.96) ** 0.8) * width;
    const z = t * length, h = length * (0.57 * t * t - 0.28 * t);
    v.push(-w, h, z, 0, h + w * 0.36, z, w, h, z, 0, h - w * 0.095, z);
    if (j) for (let k = 0; k < 4; k++) {
      const i = (j - 1) * 4 + k, n = (j - 1) * 4 + (k + 1) % 4;
      ix.push(i, i + 4, n, n, i + 4, n + 4);
    }
  }
  const g = new THREE.BufferGeometry(), c = new THREE.Color(), a = new THREE.Color(color), light = new THREE.Color(C.white);
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(ix); g.computeVertexNormals();
  const b = new GB();
  b.add(g, 0, { outline: false, glow: 0.22, colorFn: (x, y, z, nx, ny) => {
    const u = z / length;
    return c.copy(a).lerp(light, u ** 3 * 0.78).multiplyScalar((0.52 + u * 0.65) * (ny < 0 ? 0.69 : 1));
  } });
  return b;
}

// Brass finials with little hanging four-sided crystal drops.
export function finial(b, x, y, z, s, color) {
  b.cyl(s * 0.155, s * 0.11, 0.19 * s, C.brass, { x, y, z, seg: 7, outline: false });
  b.sphere(s * 0.168, color, { ...bead, x, y: y + 0.18 * s, z, glow: 0.68 });
  b.cone(s * 0.13, s * 0.23, C.gold, { x, y: y + 0.37 * s, z, seg: 7, outline: false });
}

export function rosette(b, radius, n, y, hue) {
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n;
    gem(b, 0.12, i % 2 ? hue : C.gold, { ...around(a, radius, y), sy: 1.5, sz: 0.45 });
  }
}
