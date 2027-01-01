// Worn on the rim of Pip's hood, mirrored on a small wrist corsage in
// first person. The fitting mirror and the game reuse the same four meshes.
import * as THREE from 'three';
import { GB, meshWithOutline } from '../toon.js';
import { TAU } from '../util.js';
import { addPaintedPart, starShape } from '../props.js';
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

const blooms = ['', 'bloom_peach', 'bloom_daisy', 'bloom_iris', 'bloom_star'];
function place(x, y, z, a, tilt, turn, r = 1) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-tilt, a, turn, 'YXZ'));
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(r, r, r));
}

// GB stores separate corners on the skin and shared vertices on the hull.
export function flipFaces(g) {
  if (g.index) {
    const idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
  } else {
    for (const attr of Object.values(g.attributes)) {
      const v = attr.array, n = attr.itemSize;
      for (let i = 0; i < v.length; i += 3 * n) {
        for (let j = i; j < i + n; j++) [v[j], v[j + n]] = [v[j + n], v[j]];
      }
    }
  }
}

// Fold the inverted hull into the same draw as the flowers. The small
// world-space offset keeps the line fine when the whole wreath fits in 150px.
export function boundFlowers(b) {
  for (const hull of b.ol) {
    const { position, normal } = hull.attributes;
    const v = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(normal, i).multiplyScalar(.0021);
      position.setXYZ(i, position.getX(i) + v.x, position.getY(i) + v.y, position.getZ(i) + v.z);
    }
    flipFaces(hull);
    b.add(hull, 0x3a2a20, { outline: false });
  }
  b.ol.length = 0;
  return b.build();
}

// Only the face of the wrist flower is visible. Keep its forward-facing
// triangles in local space, before tilting the pad onto the bracelet.
function frontSkin(g) {
  const p = g.attributes.position;
  const attrs = Object.values(g.attributes);
  let end = 0;
  for (let i = 0; i < p.count; i += 3) {
    const x = p.getX(i), y = p.getY(i);
    if ((p.getX(i + 1) - x) * (p.getY(i + 2) - y) <= (p.getY(i + 1) - y) * (p.getX(i + 2) - x)) continue;
    for (const a of attrs) {
      for (let j = 0; j < 3; j++) a.copyAt(end + j, a, i + j);
    }
    end += 3;
  }
  for (const [name, a] of Object.entries(g.attributes)) {
    g.setAttribute(name, new THREE.BufferAttribute(a.array.subarray(0, end * a.itemSize), a.itemSize));
  }
}

// Each flower sits in its own plane. The tips turn up, with a deeper
// colour at the base. A lip underneath keeps it solid when seen edge-on.
export function rosette(b, paint, r, x, y, z, a, tilt = 0.33, turn = 0, accent = false) {
  const name = accent ? 'bloom_small' : blooms[styles.indexOf(paint)];
  const wrist = r < .02;
  const transform = place(x, y, z, a, tilt, turn, r);
  if (addPaintedPart(b, name, wrist ? null : transform)) {
    if (wrist) {
      b.ol.pop();
      const g = b.parts.at(-1);
      frontSkin(g);
      // The vertical sides of the daisy button are edge-on in this LOD.
      // Lower its lid onto the cushion and sink the pad into the band.
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        if (name === 'bloom_daisy' && p.getZ(i) > .25) p.setZ(i, p.getZ(i) - .125);
      }
      g.translate(0, 0, -.106).applyMatrix4(transform);
    }
    if (accent) {
      // Keep the pollen gold while tinting the cream felt per style.
      const { color, glow } = b.parts.at(-1).attributes, dye = new THREE.Color(paint.small);
      const ivory = new THREE.Color(styles[1].small);
      for (let i = 0; i < color.count; i++) {
        if (color.getZ(i) < .24) continue;
        color.setXYZ(i, color.getX(i) * dye.r, color.getY(i) * dye.g / ivory.g, color.getZ(i) * dye.b / ivory.b);
        if (paint.star) glow.setX(i, .22);
      }
    }
    return;
  }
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
  // Half-ring stations in the hood frame, mirrored at the centre seams.
  // Drop below the ears and sweep forward round their broad bases.
  const stations = [
    [0, y + .006, z + rz], [.094, .811, .138], [.169, .785, .111], [.218, .757, .096], [.256, .753, .091],
    [rx + .028, .75, .051], [.257, .754, -.012], [.232, .754, -.051], [.214, .765, -.092],
    [.163, .791, -.152], [.096, .813, -.21], [.05, .834, -.236], [0, .843, z - rz - .006],
  ];
  const route = stations.concat(stations.slice(1, -1).reverse().map(([x, h, v]) => [-x, h, v]));
  const path = new THREE.CatmullRomCurve3(route.map(p => new THREE.Vector3(...p)), true);
  const at = t => {
    const a = TAU * t;
    return glb ? path.getPointAt(t) : new THREE.Vector3(sin(a) * rx, y - .015 * cos(a), z + cos(a) * rz);
  };
  const ring = Array.from({ length: 73 }, (_, i) => at(i / 72).toArray());
  b.tube(ring, .013, vine, { rs: 7, tseg: 84, outline: false });
  const positions = [0, .07, .143, .237, .31, .374, .436, .5];
  const angles = [0, .44, .46, 1.69, 2.12, 2.47, 2.75, PI];
  for (let j = 0; j < 14; j++) {
    const index = Math.min(j, 14 - j), side = j <= 7 ? 1 : -1;
    const t = side > 0 ? positions[index] : 1 - positions[index], accent = !!(j % 2);
    const a = glb ? side * angles[index] : TAU * t;
    const p = at(t), h = p.y + (accent ? .029 : .002);
    const leafOffset = index === 3 ? .004 : accent ? -.004 : .006;
    const m = place(p.x + sin(a) * leafOffset, h, p.z + cos(a) * leafOffset,
      index === 2 ? a * .55 : a, index === 3 ? .2 : .59, side * (accent ? .84 : -1.32), accent ? .99 : .88);
    if (addPaintedPart(b, 'garland_leaf', m)) {
      if (style.star) {
        const c = b.parts.at(-1).attributes.color;
        for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * .15, c.getY(i), c.getY(i) * .95);
      }
    } else {
      b.ico(1, j % 3 ? leaf : vine, { x: p.x, y: h, z: p.z, ry: a, rz: (accent ? 1 : -1) * .49,
        order: 'YXZ', sx: .088, sy: .028, sz: .021, detail: 0, outline: false });
    }
    // A short calyx seats even the backward-tilted heads into the braid.
    const seat = accent ? .016 : .009, reach = accent ? .03 : .016;
    b.sphere(accent ? .021 : .018, vine, { ...small, ws: 7, hs: 4, x: p.x + sin(a) * seat,
      y: p.y + seat, z: p.z + cos(a) * seat });
    rosette(b, style, (accent ? .039 : .082) * (glb ? 1 : .84),
      p.x + sin(a) * reach, p.y + (accent ? .024 : .013), p.z + cos(a) * reach, a, index === 2 ? .44 : .57, side * .13, accent);
  }
  return boundFlowers(b);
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
