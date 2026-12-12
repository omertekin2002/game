// Worn on the rim of Pip's hood, mirrored on a small wrist corsage in
// first person. The fitting mirror and the game reuse the same four meshes.
import * as THREE from 'three';
import { GB, meshWithOutline } from '../toon.js';
import { TAU } from '../util.js';
import { starShape } from '../props.js';
import { SONG } from '../cloudbell/gardens.js';

export const GARLAND = 'market.garland';
export const styles = [
  { name: 'Just my sprout', ink: 0x549449, light: 0xaacf40 },
  { name: 'Peach blossom', ink: 0xff5761, light: 0xffb18e, small: 0xfff4d2, heart: 0xffbd37, petals: 5 },
  { name: 'Honey daisies', ink: 0xffaa21, light: 0xffe04c, small: 0xfff6da, heart: 0x9e462b, petals: 9 },
  { name: 'Iris bells', ink: 0x6851d5, light: 0xc9baff, small: 0x8dfff4, heart: 0xffec7c, petals: 6 },
  { name: 'Luma’s starlight', ink: 0x3a3caa, light: 0x7a93ff, small: 0x71f6f5, heart: 0xffd55b, petals: 5, star: true },
];
export const canWear = (S, id) => Number.isInteger(id) && id >= 0 && id < styles.length && (!styles[id].star || S?.flags?.[SONG] === true);
export const worn = S => canWear(S, S?.flags?.[GARLAND]) ? S.flags[GARLAND] : 0;

const { sin, cos, PI } = Math;
const small = { ws: 8, hs: 5, outline: false };

// Each flower sits in its own plane. The tips turn up, with a deeper
// colour at the base. A lip underneath keeps it solid when seen edge-on.
export function rosette(b, paint, r, x, y, z, a, tilt = 0.33, turn = 0, accent = false) {
  const n = accent ? 5 : paint.petals, v = [], colors = [];
  const ink = new THREE.Color(accent ? paint.small : paint.ink);
  const tip = new THREE.Color(accent ? paint.small : paint.light);
  const shadow = ink.clone().multiplyScalar(0.59);
  const add = (p, c) => { v.push(...p); colors.push(c.r, c.g, c.b); };
  for (let j = 0; j < n; j++) {
    const t = TAU * j / n;
    const pt = (d, da, h) => [d * sin(t + da / n), d * cos(t + da / n), h];
    const rim = [pt(0.15, 0, 0), pt(0.55, -3.22, 0.098), pt(0.9, -2.03, 0.21),
      pt(1, 0, 0.24), pt(0.9, 2.03, 0.21), pt(0.55, 3.22, 0.098)];
    for (let k = 0; k < rim.length; k++) {
      const next = (k + 1) % rim.length;
      add(pt(0.63, 0, 0.24), ink);
      add(rim[next], next ? tip : ink); add(rim[k], k ? tip : ink);
      add(pt(0.54, 0, -0.06), shadow);
      add(rim[k], ink); add(rim[next], ink);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  const opts = { x, y, z, ry: a, rx: -tilt, rz: turn, order: 'YXZ', outline: false };
  b.add(g, 0, { ...opts, s: r, glow: paint.star ? 0.44 : 0.19 });
  g.attributes.color.array.set(colors);
  const d = r * 0.23;
  const centre = { ...opts, x: x + sin(a) * cos(tilt) * d, y: y + sin(tilt) * d, z: z + cos(a) * cos(tilt) * d };
  if (paint.star && !accent) b.shape(starShape(0.71 * r, 0.35 * r), 0.09 * r, paint.heart, { ...centre, bevel: 0, glow: 0.72 });
  else b.sphere(r * (accent ? 0.33 : 0.385), accent ? 0xffba20 : paint.heart, { ...small, ...centre, sz: 0.59, glow: 0.28 });
}

function garland(style, glb) {
  const b = new GB(), y = glb ? 0.817 : 0.381, z = glb ? -0.04 : -0.028;
  const rx = glb ? 0.244 : 0.184, rz = glb ? 0.204 : 0.17;
  const vine = style.star ? 0x314886 : 0x247555;
  const leaf = style.star ? 0x2ec0bb : 0x84cc3a;
  for (let j = 0; j < 2; j++) {
    const ring = [];
    for (let i = 0; i <= 36; i++) {
      const a = i * TAU / 36;
      ring.push([sin(a) * rx, y + 0.012 * sin(a * 6 + PI * j) - 0.015 * cos(a), z + cos(a) * rz]);
    }
    b.tube(ring, j ? 0.009 : 0.014, j ? leaf : vine, { rs: 5, tseg: 60, outline: false });
  }
  for (let j = 0; j < 12; j++) {
    const a = TAU * j / 12, accent = j % 2;
    const x = sin(a) * (rx + 0.011), v = z + cos(a) * (rz + 0.011), h = y - 0.015 * cos(a);
    b.ico(1, j % 3 ? leaf : vine, { x, y: h + (accent ? 0.021 : -0.013), z: v, ry: a, rz: (accent ? 1 : -1) * 0.49,
      order: 'YXZ', sx: 0.088, sy: 0.028, sz: 0.021, detail: 0, outline: false });
    rosette(b, style, (accent ? 0.042 : 0.072) * (glb ? 1 : 0.84),
      x + sin(a) * 0.014, h + 0.004, v + cos(a) * 0.014, a, 0.44, a * 2.6, !!accent);
    if (accent) b.sphere(0.015, 0xffe6a0, { ...small, x: x + sin(a) * 0.013, y: h - 0.052, z: v + cos(a) * 0.013, glow: 0.48 });
  }
  return b.build();
}

function corsage(style) {
  const b = new GB();
  const a = -0.46;
  b.torus(0.0415, 0.0048, style.ink, { y: 0.017, ts: 16, rs: 4, rx: PI / 2, outline: false, glow: 0.15 });
  for (const d of [-1, 1]) {
    const t = a + d * 0.37;
    b.ico(1, style.star ? 0x30cec2 : 0x88c446, { x: 0.044 * sin(t), y: 0.017, z: 0.044 * cos(t), ry: t,
      rz: d * 0.6, order: 'YXZ', sx: 0.011, sy: 0.005, sz: 0.004, detail: 0, outline: false });
  }
  rosette(b, style, 0.0172, 0.046 * sin(a), 0.017, 0.046 * cos(a), a, -0.08);
  return b.build();
}

const cache = new Map();
// Swap only when the worn style changes. The two fitting-room rigs have
// different head pivots but share their respective geometry with gameplay.
export function flowerSlot(parent, mat, glb, wrist = false) {
  let id = 0, item = null;
  return next => {
    if (id === next) return;
    id = next;
    item?.removeFromParent();
    item = null;
    if (!id) return;
    const key = (wrist ? 'w' : glb ? 'g' : 'p') + id;
    if (!cache.has(key)) cache.set(key, wrist ? corsage(styles[id]) : garland(styles[id], glb));
    item = meshWithOutline(cache.get(key), mat, null, { cast: false });
    item.name = wrist ? 'Flower bracelet' : 'Flower crown';
    item.traverse(o => { o.layers.mask = parent.layers.mask; });
    parent.add(item);
  };
}
