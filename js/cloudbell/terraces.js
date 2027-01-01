// The islands have proper undersides, with fluted skirts, a brass string
// course and pendants. Floors, paths and cast shadows are painted in metres.
import * as THREE from 'three';
import { addPaintedPart } from '../props.js';
import { Assets } from '../assets.js';
import { GB, toonMat } from '../toon.js';
import { mulberry32, TAU } from '../util.js';
import { DOCK, HARP, ISLANDS, plazaRadius } from './gardens.js';
import { C, around, bead, finial, gem, hoop, line, trim } from './art.js';

const { sin, cos, PI } = Math;
const hex = n => '#' + n.toString(16).padStart(6, '0');

function terraceFloor(art, I, props, rnd) {
  const canvas = document.createElement('canvas'), base = I === HARP ? 1536 : 768;
  const n = Assets.lowRes ? base : Math.ceil((I.r + 0.32) * 100) * 2;
  canvas.width = canvas.height = n;
  const g = canvas.getContext('2d'), r = I.r, radius = r + 0.32, mid = I === HARP, plaza = plazaRadius(I);
  g.translate(n / 2, n / 2); g.scale(n / (2 * radius), n / (2 * radius));
  const stone = ['#e5b582', '#ffdbac', '#ffe6bb', '#ffda9e', '#eebd8a', '#ffd498'];
  const accent = hex(I.color);
  function ring(x, w, hue) {
    g.lineWidth = w; g.strokeStyle = hue;
    g.beginPath(); g.arc(0, 0, x, 0, TAU); g.stroke();
  }
  function disc(x, z, d, hue) {
    g.fillStyle = hue; g.beginPath(); g.arc(x, z, d, 0, TAU); g.fill();
  }
  // Wash across the stone, with a hairline of light just inside the high edge.
  function glaze(hue, x, z, path) {
    g.fillStyle = hue; g.fill(path);
    const wash = g.createLinearGradient(x - 0.31, z - 0.31, x + 0.31, z + 0.31);
    wash.addColorStop(0, '#fff6c936'); wash.addColorStop(1, '#bd5e521a');
    g.fillStyle = wash; g.fill(path);
    g.save(); g.clip(path); g.translate(0.019, 0.019);
    g.lineWidth = 0.022; g.strokeStyle = '#fff6d895'; g.stroke(path);
    g.restore();
  }
  // The lush fringe of turf breaks up into little brush marks at the edge.
  disc(0, 0, radius * 1.05, '#71bd70');
  const grass = ['#badd6c', '#519768', '#85c459', '#468f66', '#b7da59', '#9bce73'];
  for (let i = 0; i < 3600; i++) {
    const a = rnd() * TAU, d = plaza - 0.15 + rnd() * (radius - plaza + 0.4), s = 0.04 + rnd() ** 3 * 0.24;
    g.fillStyle = grass[i % grass.length]; g.globalAlpha = 0.36 + rnd() * 0.4;
    g.beginPath(); g.ellipse(sin(a) * d, cos(a) * d, s, s * 0.49, a + rnd(), 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  // Cream avenues with a border of rectangular tiles.
  for (let i = 0; i < (mid ? 4 : 1); i++) {
    g.save(); g.rotate(mid ? i * PI / 2 : Math.atan2(I.x, -I.z));
    g.fillStyle = '#986458'; g.fillRect(-1.99, 0, 3.98, radius);
    for (let l = 0; l <= radius; l += 0.61) for (let j = 0; j < 6; j++) {
      const edge = j < 1 || j === 5;
      const x = -1.95 + 0.655 * j, path = new Path2D();
      path.roundRect(x, l, 0.625, 0.58, 0.047);
      glaze(edge ? '#327d80' : stone[Math.floor(rnd() * stone.length)], x + 0.31, l + 0.29, path);
    }
    for (const x of [-1.32, 1.32]) {
      g.fillStyle = '#ffdb80'; g.fillRect(x - 0.04, 0, 0.08, radius);
    }
    g.restore();
  }
  // Broken joints between concentric voussoirs, so the circle reads
  // from the bridge and the individual stonework reads at Pip's feet.
  disc(0, 0, plaza, '#a76946');
  for (let i = 0, d = 0.28; d < plaza - 0.25; i++, d += 0.61) {
    const count = Math.max(5, Math.round(d * 6)), step = TAU / count;
    const half = Math.min(0.29, plaza - d), lo = Math.max(0.02, d - half), hi = d + half;
    for (let j = 0; j < count; j++) {
      const a = (j + i * 0.33) * step, b = a + step - 0.034 / d, m = (a + b) / 2;
      const p = new Path2D(), corner = Math.min(0.047, lo * (b - a) / 4);
      // Round the radial ends, preserving the true arcs of both long edges.
      p.arc(0, 0, hi, a + corner / hi, b - corner / hi);
      p.quadraticCurveTo(hi * cos(b), hi * sin(b), (hi - corner) * cos(b), (hi - corner) * sin(b));
      p.lineTo((lo + corner) * cos(b), (lo + corner) * sin(b));
      p.quadraticCurveTo(lo * cos(b), lo * sin(b), lo * cos(b - corner / lo), lo * sin(b - corner / lo));
      p.arc(0, 0, lo, b - corner / lo, a + corner / lo, true);
      p.quadraticCurveTo(lo * cos(a), lo * sin(a), (lo + corner) * cos(a), (lo + corner) * sin(a));
      p.lineTo((hi - corner) * cos(a), (hi - corner) * sin(a));
      p.quadraticCurveTo(hi * cos(a), hi * sin(a), hi * cos(a + corner / hi), hi * sin(a + corner / hi));
      p.closePath();
      glaze(stone[Math.floor(rnd() * stone.length)], d * cos(m), d * sin(m), p);
    }
  }
  ring(plaza - 0.17, 0.4, '#784442'); ring(plaza - 0.17, 0.31, '#22858f');
  ring(plaza - 0.5, 0.08, '#a16342');
  for (const d of [plaza - 0.27, plaza - 0.04]) ring(d, 0.034, '#fff3b5');
  const dial = mid ? 4.36 : 3.16;
  ring(dial, 0.67, '#754041'); ring(dial, 0.58, '#26496a');
  ring(dial, 0.46, '#278481'); ring(dial - 0.24, 0.047, '#ffe88d');
  for (let i = 0; i < 48; i++) {
    g.rotate(TAU / 48); g.fillStyle = i % 3 ? '#ffd186' : '#fff6bf';
    g.fillRect(-0.037, dial - 0.18, 0.074, i % 3 ? 0.14 : 0.37);
    if (i % 3) continue;
    const y = dial - (i % 6 ? 0.65 : 0.34);
    g.beginPath(); g.moveTo(0, 0.86); g.lineTo(-0.32, y * 0.69); g.lineTo(0, y); g.lineTo(0.32, y * 0.69); g.closePath();
    g.strokeStyle = '#955346'; g.lineWidth = 0.035; g.fillStyle = i % 6 ? '#ffbc54' : accent;
    g.fill(); g.stroke();
    disc(0, dial + 0.51, 0.115, '#995443'); disc(0, dial + 0.51, 0.078, '#fff3b8');
  }
  // Small tonal variations in the ceramic glaze and baked occlusion.
  for (let i = 0; i < 5200; i++) {
    const x = (rnd() * 2 - 1) * r, z = (rnd() * 2 - 1) * r;
    const w = 0.08 + rnd() * 0.19;   // retain the old fleck stream
    if (i % 37 || Math.hypot(x, z) > plaza - 0.42) continue;
    g.fillStyle = i % 2 ? '#fff9ce30' : '#bc646323';
    g.beginPath(); g.ellipse(x, z, w, 0.031, -0.38 + 0.19 * sin(i), 0, TAU); g.fill();
  }
  for (const p of props) {
    const x = p.x - I.x, z = p.z - I.z;
    if (Math.hypot(x, z) > r) continue;
    const d = p.r * 2.2, shade = g.createRadialGradient(x, z, 0, x, z, d);
    shade.addColorStop(0, '#47213cbe'); shade.addColorStop(0.43, '#64283e75'); shade.addColorStop(1, '#44245200');
    disc(x, z, d, shade);
  }
  function lay(surface, geometry) {
    const map = art.own(new THREE.CanvasTexture(surface));
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const mat = art.own(toonMat({ map, vc: false, grad: 'terrain', rim: 0 }));
    const mesh = new THREE.Mesh(art.own(geometry.rotateX(-PI / 2)), mat);
    mesh.position.set(I.x, I.y, I.z); mesh.receiveShadow = true;
    art.root.add(mesh);
  }
  if (n === base) return lay(canvas, new THREE.CircleGeometry(radius, 72));
  // Keep only the mosaic at 100 px/m. A matched pair of 72-sided edges
  // meets on the turf, with a small margin beyond the joint for filtering.
  const split = plaza + 0.14, half = Math.ceil((split + 0.09) * n / (2 * radius));
  const inset = document.createElement('canvas'), outer = document.createElement('canvas');
  inset.width = inset.height = 2 * half; outer.width = outer.height = base;
  inset.getContext('2d').drawImage(canvas, half - n / 2, half - n / 2);
  outer.getContext('2d').drawImage(canvas, 0, 0, base, base);
  const center = new THREE.CircleGeometry(split, 72), uv = center.attributes.uv;
  const factor = split * n / (2 * radius * half);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * factor + 0.5, (uv.getY(i) - 0.5) * factor + 0.5);
  lay(inset, center);
  lay(outer, new THREE.RingGeometry(split, radius, 72));
}

function skirt(b, I, rnd, ground) {
  const r = I.r, h = r * 0.86;
  const side = (k, y, height, col) => b.cyl(r + k, r + k - 0.07, height, col, { y, seg: 48, outline: false, open: true });
  // GB.merge only forwards outlines that share the body geometry.
  // Place the painted pieces in world space to keep their separate hulls.
  const turn = ISLANDS.indexOf(I) * 5 * TAU / 14;
  const m = new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(r, r, r)).setPosition(I.x, I.y, I.z);
  const painted = addPaintedPart(ground, 'isle_skirt', m);
  const vines = painted && addPaintedPart(ground, 'isle_vines', m);
  // Side profile doubles back at the keel. Keep the belly visible from
  // below when looking up through the skirts of the higher islands.
  if (!painted) b.lathe([[0, -h], [r * 0.32, -0.68 * h], [r * 0.8, -0.38 * h], [r * 0.98, -1.41], [r + 0.02, -0.37]],
    0, { seg: 24, flat: true, outline: false, colorFn: (x, y, z, nx) => y < -h * 0.6 ? 0x3f3d69 : nx > 0 ? 0x95778b : 0x70587d });
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24, h0 = (0.18 + 0.36 * rnd()) * h;
    if (!painted) b.ico(1, [0x967179, 0x715379, 0x795781, 0xb98279][i % 4], {
      ...around(a, r * 0.81, -h0 * 0.6 - 0.82), sx: r * 0.175, sy: h0 * 0.76, sz: r * 0.17, rx: 0.35, detail: 0, outline: false });
    if (i % 3 === 0) gem(b, 0.61, I.color, { ...around(a, r * 0.86, -2.52), sy: 3.45 });
  }
  side(0.12, -1.24, 0.58, C.sand);
  side(0.17, -1.03, 0.17, C.gold);
  side(0.15, -0.74, 0.48, C.jade);
  side(0.24, -0.48, 0.18, C.honey);
  side(0.32, -0.19, 0.4, 0x579659);
  for (let i = 0; i < 56; i++) {
    const a = i * TAU / 56, s = 0.33 + 0.4 * rnd();
    if (!painted) b.ico(1, [0x7dc454, 0x91ce58, 0x49ab75, 0x88bd55][i % 4],
      { ...around(a, r + 0.09, -0.18), sx: 0.073 * r + 0.26, sy: s * 0.47, sz: s, detail: 0, outline: false });
    if (i % 4 === 0) {
      const h = 1.5 + rnd() * 2.6;
      b.cyl(0.033, 0.022, h, C.brass, { ...around(a, r + 0.25, -0.3 - h / 2), ...trim, seg: 4 });
      gem(b, 0.187, C.honey, { ...around(a, r + 0.25, -0.29 - h), sy: 2.6 });
    } else if (!vines && i % 3 === 0) {
      for (let j = 0; j < 6; j++) {
        b.ico(0.27, j % 2 ? 0x245a58 : 0x63ac58, { ...around(a + cos(j * 3.25) * 0.012, r + 0.43, -0.34 - j * 0.29),
          sx: 0.71, sy: 1.36 - j * 0.09, detail: 0, outline: false });
      }
    }
  }
}

// A pair of wind-shaped trees on each terrace. Instead of leaves, these
// carry little grape-like strings of papery, light-catching blossoms.
function wisteria(b, col, rnd, plants, id, transform) {
  if (addPaintedPart(plants, 'wisteria_' + id, transform)) {
    // Six limbs, each with two dimensions, five heights and three bunch sizes.
    for (let i = 0; i < 60; i++) rnd();
    return;
  }
  b.lathe([[0, -0.1], [0.75, -0.09], [0.47, 0.26], [0.32, 0.9], [0.27, 2.17], [0.19, 3.28], [0, 3.92]], 0x743c4c, { seg: 10 });
  const low = new THREE.Color(col), high = new THREE.Color(0xfff6cd), c = new THREE.Color();
  const tint = (x, y, z, nx, ny) => c.copy(low).lerp(high, 0.09 + 0.6 * Math.max(ny, 0)).multiplyScalar(0.7 + 0.32 * ny);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6, r = 1.2 + rnd() * 0.64, h = 3.39 + 1.78 * rnd();
    const x = sin(a) * r, z = cos(a) * r;
    b.tube([[0, 1.38, 0], [x * 0.29, 2.36, z * 0.34], [x * 0.9, 2.49, z], [x, h, z]], 0.126, 0x884249, { ...line, tseg: 6 });
    b.sphere(1, 0, { x, y: h, z, sx: 1.46, sy: 0.94, sz: 1.39, ws: 9, hs: 6, colorFn: tint });
    for (let j = 0; j < 5; j++) {
      const ph = j * 2.4, xx = x + cos(ph), zz = z + sin(ph), yy = h + rnd() * 0.64 - 0.38;
      b.sphere(0.76, 0, { ...bead, x: xx, z: zz, y: yy, sy: 0.95, colorFn: tint });
      if (j % 2) continue;
      const n = 3 + Math.floor(5 * rnd());
      for (let k = 0; k < n; k++) {
        const t = k / n;
        b.ico((0.24 - 0.13 * t), 0, { x: xx + 0.087 * sin(k * 3), z: zz + 0.072 * cos(k * 3), y: yy - 0.52 - k * 0.251,
          sy: 1.42, detail: 0, outline: false, colorFn: () => c.copy(low).lerp(high, t * 0.86), glow: t * 0.4 });
      }
    }
  }
  b.sphere(1, 0, { y: 4.96, sx: 1.98, sy: 1.29, sz: 2, ws: 12, hs: 7, colorFn: tint });
  for (let i = 0; i < 7; i++) {
    const a = TAU * i / 7;
    b.ico(0.56, i % 2 ? 0x69b651 : 0x297e63, { ...around(a, 0.67, 0.14), sy: 0.73, detail: 0, outline: false });
  }
  for (let i = 0; i < 2; i++) b.torus(0.35 - i * 0.015, 0.043, i ? C.gold : C.ruby, { ...hoop, y: 0.86 + i * 0.12 });
}

function dressBridge(b, br) {
  const n = Math.max(2, Math.round(br.len / 1.8) + 1), yaw = Math.atan2(br.dx, br.dz);
  const deck = t => br.h0 + (br.h1 - br.h0) * t + sin(PI * t) * br.arch;
  const at = (t, s) => [br.ax + br.dx * br.len * t + br.dz * s, deck(t), br.az + br.dz * br.len * t - br.dx * s];
  for (const d of [-1, 1]) {
    const s = d * (br.w / 2 - 0.08);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = at(i / (n - 1), s);
      const end = i === 0 || i === n - 1;
      b.cyl(0.094, 0.12, 0.87, C.jade, { x, y: y + 0.38, z, seg: 7 });
      finial(b, x, y + 0.84, z, end ? 1.44 : 0.75, end ? C.honey : C.chalk);
      if (i === n - 1) continue;
      const path = [];
      for (let j = 0; j <= 4; j++) {
        const p = at((i + j / 4) / (n - 1), s);
        p[1] += 0.61 - 0.32 * sin(j * PI / 4); path.push(p);
      }
      b.tube(path, 0.025, C.gold, { ...line, tseg: 6 });
      const [u, h, w] = path[2];
      gem(b, 0.113, C.mint, { x: u, y: h, z: w, ry: yaw });
    }
    const path = Array.from({ length: n }, (_, i) => {
      const p = at(i / (n - 1), s);
      p[1] -= 0.34; return p;
    });
    b.tube(path, 0.166, C.jade, { ...line, tseg: n * 2 });
  }
}

export function terraces(art, W) {
  const rnd = mulberry32(24561), ground = new GB(), plants = new GB();
  for (const I of ISLANDS) {
    const b = new GB();
    terraceFloor(art, I, W.props, rnd);
    skirt(b, I, rnd, ground);
    ground.merge(b, I);
    if (I === HARP) continue;
    for (const d of [-1, 1]) {
      const tree = new GB(), a = Math.atan2(-I.x, -I.z) + d * 1.98;
      const x = I.x + sin(a) * (I.r - 2), z = I.z + cos(a) * (I.r - 2), s = d > 0 ? 1 : 0.84;
      const m = new THREE.Matrix4().makeRotationY(a).scale(new THREE.Vector3(s, s, s)).setPosition(x, I.y, z);
      wisteria(tree, I === DOCK ? 0xf86380 : I.color, rnd, plants, I === DOCK ? 'pink' : I.id, m);
      plants.merge(tree, { x, y: I.y, z, ry: a, s });
    }
  }
  for (const br of W.bridges) dressBridge(plants, br);
  art.root.add(art.paint(ground, false), art.paint(plants));
}
