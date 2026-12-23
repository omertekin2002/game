// The Lamplighter kit (docs/roadmap/bible/atlas-isles.md#shared): the stone and brass the old order of lamp-keepers left on every
// land. Code-built models in metres, standing on the origin and facing +z; ART BRIEFs in atlas-isles.md, GLB slots in
// assets/manifest.js. Shapes only: props.js makes each a prop type (Scenery draws them, instanced), js/kit-mod.js adds what
// lights up. No assets.js here: the world worker loads this file through props.js.
//  S-082a: kit_bench (with a proxy of its own, `lod`), kit_beacon, kit_jetty_lamp; inlayGeo (the bench's Spiral), panesGeo (a beacon's
//    glass and its core), spiralCanvas (the Spiral drawn, until kit_spiral is painted in).
// The Spiral turns clockwise from its centre as the front shows it, two and a half turns and a short tick outward.
import * as THREE from 'three';
import { GB } from './toon.js';

const TAU = Math.PI * 2;
export const KIT = { stone: 0xd9cdb4, stoneDark: 0xa89a80, moss: 0x7f9a5a, brass: 0xb08a45, brassDark: 0x6e5530, glass: 0x6b6478, lamp: 0xffd27a, core: 0xfff1c4, inlay: 0xc9a24a,
  plank: 0x9b7b56, plankDark: 0x5e4a34 };

/** the bench: length, depth, seat top and height (atlas), the back slab's middle and thickness (z), the Spiral's middle (y), the
 *  round hole it is pierced through (r) and its card's half size (the outer turn lies on the stone round the hole) */
export const BENCH = { w: 1.8, d: 0.55, seat: 0.45, h: 1.35, back: -0.21, thick: 0.12, eye: 0.85, hole: 0.33, card: 0.43 };
/** the beacon at scale 1: height, half its width, the middle of its glass (y), the panes' distance from the axis and radius */
export const BEACON = { h: 1.6, r: 0.5, glass: 0.63, ring: 0.352, pane: 0.128 };
/** the jetty lamp: its post's height, the scale of the beacon on it, the middle of its glass */
export const JETTY_LAMP = { post: 2.6, s: 0.4, glass: 2.6 + 0.4 * 0.63 };

/** a box with its edges cut off at k (44 triangles) */
function chamfer(w, h, d, k) {
  const H = [w / 2, h / 2, d / 2], P = [], S = [-1, 1];
  const v = (ax, s) => s.map((q, i) => q * (i === ax ? H[i] : H[i] - k));   // the corner s, on the face of axis ax
  const face = (...p) => {
    const a = p[0], u = p[1].map((q, i) => q - a[i]), t = p[2].map((q, i) => q - a[i]);
    const n = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]];
    if (n[0] * a[0] + n[1] * a[1] + n[2] * a[2] < 0) p.reverse();
    for (let i = 1; i + 1 < p.length; i++) P.push(...p[0], ...p[i], ...p[i + 1]);
  };
  const at = (ax, s, b, c) => { const o = [0, 0, 0]; o[ax] = s; o[(ax + 1) % 3] = b; o[(ax + 2) % 3] = c; return o; };
  for (let ax = 0; ax < 3; ax++) {
    for (const s of S) face(v(ax, at(ax, s, -1, -1)), v(ax, at(ax, s, 1, -1)), v(ax, at(ax, s, 1, 1)), v(ax, at(ax, s, -1, 1)));
    const A = (ax + 1) % 3, B = (ax + 2) % 3;
    for (const b of S) for (const c of S) face(v(A, at(ax, -1, b, c)), v(A, at(ax, 1, b, c)), v(B, at(ax, 1, b, c)), v(B, at(ax, -1, b, c)));
  }
  for (const x of S) for (const y of S) for (const z of S) face(v(0, [x, y, z]), v(1, [x, y, z]), v(2, [x, y, z]));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  return g;
}
/** limestone: paler where the light falls, its undersides and feet in the shadow tone */
const _a = new THREE.Color(), _b = new THREE.Color();
const stone = (x, y, z, nx, ny) => _a.setHex(KIT.stoneDark).lerp(_b.setHex(KIT.stone), Math.min(1, Math.max(0, 0.35 + 0.45 * ny + 0.55 * Math.min(1, Math.max(0, y) / 0.7)))).getHex();

/** the back slab: shoulders the bench's length and a half-disc over them, pierced where the Spiral goes. seg: steps of its arc;
 *  round: its shoulders are */
function backSlab(seg, round = true) {
  const B = BENCH, s = new THREE.Shape(), r = 0.6, y = B.h - r;
  s.moveTo(-0.88, 0.18); s.lineTo(0.88, 0.18); s.lineTo(0.88, 0.56);
  if (round) s.lineTo(0.8, 0.66);
  s.lineTo(r, y);
  s.absarc(0, y, r, 0, Math.PI, false);
  if (round) s.lineTo(-0.8, 0.66);
  s.lineTo(-0.88, 0.56); s.lineTo(-0.88, 0.18);
  const hole = new THREE.Path(); hole.absarc(0, B.eye, B.hole, 0, TAU, true); s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth: B.thick, bevelEnabled: false, curveSegments: seg }).translate(0, 0, B.back - B.thick / 2);
}
/** an armrest: a moth's folded wings seen from the side, the fore wing over the hind one */
function wing(t) {
  const s = new THREE.Shape();
  [[-0.16, 0.42], [0.22, 0.42], [0.27, 0.5], [0.21, 0.56], [0.3, 0.62], [0.27, 0.71], [0.1, 0.75], [-0.08, 0.7], [-0.16, 0.58]].forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2).rotateY(-Math.PI / 2);
}
/** the bench (≤ 420 triangles with its inlay) and its proxy (≤ 120), which takes over between band[0] and band[1] m; past
 *  ink[1] m it has no ink line: a bench far off is one draw call */
export function kitBench() {
  const B = BENCH, b = new GB(), p = new GB(), o = { colorFn: stone };
  b.add(chamfer(B.w, 0.13, B.d, 0.03), 0, { ...o, y: B.seat - 0.065 });
  for (const x of [-0.6, 0.6]) b.box(0.26, 0.62, 0.42, 0, { ...o, x, y: 0.03, z: -0.02 });   // (their feet go 0.28 m into a slope)
  b.add(backSlab(8), 0, o);
  b.add(new THREE.RingGeometry(B.card + 0.015, B.card + 0.045, 18), KIT.stoneDark, { y: B.eye, z: B.back + B.thick / 2 + 0.004, outline: false });   // a groove round the Spiral
  for (const s of [-1, 1]) b.add(wing(0.08), 0, { ...o, x: s * 0.84 });
  for (const [x, z, r, y] of [[-0.78, 0.2, 0.13, 0.44], [0.7, 0.24, 0.1, 0.44], [0.8, -0.06, 0.09, 0.44]]) {   // moss in the seat's corners
    b.sphere(r, KIT.moss, { x, y, z, sy: 0.36, ws: 6, hs: 2, t1: Math.PI / 2, outline: false });
  }
  p.box(B.w, 0.24, B.d, 0, { ...o, y: B.seat - 0.12 });
  p.add(backSlab(3, false), 0, o);
  for (const s of [-1, 1]) {
    p.box(0.08, 0.3, 0.42, 0, { ...o, x: s * 0.84, y: 0.57, z: 0.05 });
    p.cyl(0.2, 0.2, 0.5, 0, { ...o, x: s * 0.6, y: 0, seg: 4, open: true, ry: Math.PI / 4 });
  }
  const P = p.build();
  return { ...b.build(), lod: { geo: P.geo, hull: P.ol, band: [24, 31], ink: [30, 36] } };
}
/** the bench's Spiral: a card on either face of the slab, the back one as it looks through the stone (4 triangles) */
export function inlayGeo() {
  const B = BENCH, g = new THREE.PlaneGeometry(B.card * 2, B.card * 2).toNonIndexed(), z = B.thick / 2 + 0.008;
  const P = g.attributes.position.array, U = g.attributes.uv.array, pos = [], nor = [], uv = [];
  for (const s of [1, -1]) for (let k = 0; k < 6; k++) {
    const i = s > 0 ? k : 5 - k;
    pos.push(P[i * 3], P[i * 3 + 1] + B.eye, B.back + s * z); nor.push(0, 0, s); uv.push(U[i * 2], U[i * 2 + 1]);
  }
  g.dispose();
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  o.computeBoundingSphere();
  return o;
}

/** where pane i of eight looks (0 the front, on round clockwise as seen from above) */
export const paneYaw = (i) => -(i / 8) * TAU;
/** a flat spiral that stands up, for the caps: `turns` of it, r wide */
const curl = (r, turns, n) => Array.from({ length: n }, (_, i) => { const k = i / (n - 1), a = -Math.PI / 2 + k * turns * TAU, q = r * (1 - 0.86 * k); return [Math.cos(a) * q, Math.sin(a) * q + r, 0]; });
/** the cage into builder b: at y0, scale s; `small`: the jetty lamp's, with less to it */
function cage(b, y0, s, small) {
  const at = (y) => y0 + y * s, D = { colorFn: null }, oct = { seg: 8, ry: Math.PI / 8 }, B = BEACON;
  if (small) b.cyl(0.4 * s, 0.3 * s, 0.26 * s, KIT.brassDark, { ...oct, y: at(0.18) });
  else {
    b.cyl(0.5, 0.52, 0.44, 0, { ...oct, y: at(-0.08), colorFn: stone });   // (0.3 m of it in the ground)
    b.cyl(0.43, 0.46, 0.12, 0, { ...oct, y: at(0.2), colorFn: stone });
    b.cyl(0.41, 0.41, 0.05, KIT.brassDark, { ...oct, y: at(0.285), open: false });
  }
  for (let i = 0; i < 8; i++) {
    const a = paneYaw(i) + Math.PI / 8, c = paneYaw(i);
    b.cyl(0.026 * s, 0.026 * s, 0.66 * s, KIT.brass, { ...D, x: Math.sin(a) * 0.381 * s, z: Math.cos(a) * 0.381 * s, y: at(0.63), seg: small ? 3 : 4, open: true });
    if (small) continue;
    b.add(new THREE.RingGeometry(B.pane, B.pane + 0.03, 10), KIT.brass, { x: Math.sin(c) * (B.ring + 0.006), z: Math.cos(c) * (B.ring + 0.006), y: at(B.glass), ry: c, outline: false });
    for (const y of [0.395, 0.865]) b.add(new THREE.PlaneGeometry(0.028, 0.16), KIT.brass, { x: Math.sin(c) * B.ring, z: Math.cos(c) * B.ring, y: at(y), ry: c, outline: false });
  }
  b.cyl(0.42 * s, 0.42 * s, 0.06 * s, KIT.brassDark, { ...oct, y: at(0.96), open: small });
  b.cone(0.5 * s, 0.36 * s, KIT.brass, { ...oct, y: at(1.17) });
  b.tube(curl(0.13 * s, 1.75, small ? 9 : 15).map(([x, y, z]) => [x, at(1.33) + y, z]), 0.02 * s, KIT.inlay, { tseg: small ? 9 : 20, rs: 3, outline: !small });
}
/** the beacon: an eight-sided brass cage with a pointed cap and a spiral on it, on a limestone plinth (≤ 900 triangles with its
 *  glass, panesGeo) */
export function kitBeacon() { const b = new GB(); cage(b, 0, 1, false); return b.build(); }
/** the jetty's lamp: a 2.6 m post with the beacon at 0.4 scale on it (≤ 300 triangles with its glass) */
export function kitJettyLamp() {
  const b = new GB(), L = JETTY_LAMP;
  b.cyl(0.07, 0.1, L.post + 0.3, KIT.plank, { y: L.post / 2 - 0.15, seg: 6, colorFn: (x, y) => (y < 0.5 ? KIT.plankDark : KIT.plank) });
  cage(b, L.post, L.s, true);
  return b.build();
}
/** a beacon's glass: eight round panes and, inside, the light itself. `pane`: 0..7 clockwise from the front, 8 the light;
 *  `disc`: 0 at a pane's middle, 1 at its edge. small: the jetty lamp's */
export function panesGeo(small = false) {
  const B = BEACON, s = small ? JETTY_LAMP.s : 1, y = small ? JETTY_LAMP.glass : B.glass, pos = [], nor = [], pane = [], disc = [];
  const push = (g, id, m, d) => {
    const q = g.index ? g.toNonIndexed() : g;
    q.applyMatrix4(m);
    const p = q.attributes.position, n = q.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); pane.push(id); disc.push(d(i)); }
    if (q !== g) q.dispose();
    g.dispose();
  };
  const m = new THREE.Matrix4(), size = small ? 0.17 : B.pane, seg = small ? 6 : 10;
  for (let i = 0; i < 8; i++) {
    const a = paneYaw(i);
    m.makeRotationY(a).setPosition(Math.sin(a) * B.ring * s, y, Math.cos(a) * B.ring * s);
    // (CircleGeometry's triangles are rim, rim, middle)
    push(new THREE.CircleGeometry(size * s, seg), i, m, (k) => (k % 3 === 2 ? 0 : 1));
  }
  push(new THREE.IcosahedronGeometry(0.17 * s, small ? 0 : 1), 8, m.makeTranslation(0, y, 0), () => 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('pane', new THREE.Float32BufferAttribute(pane, 1));
  g.setAttribute('disc', new THREE.Float32BufferAttribute(disc, 1));
  g.computeBoundingSphere();
  return g;
}

/** the points of the Spiral, centred on 0: clockwise with y down (a canvas), 2.5 turns out to r, then the tick */
export function spiralPoints(r = 1, n = 90) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const k = i / n, a = Math.PI * 0.5 + k * 2.5 * TAU, q = r * (0.08 + 0.8 * k); pts.push([Math.cos(a) * q, Math.sin(a) * q]); }
  const a = Math.PI * 0.5 + 2.5 * TAU + 0.16;
  pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  return pts;
}
/** the fallback of kit_spiral: a gold line in a groove of pale stone → a canvas, or null without a DOM */
export function spiralCanvas(size = 256) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  if (!x) return null;
  const P = spiralPoints(size * 0.47), k = size / 256;
  x.translate(size / 2, size / 2); x.lineCap = x.lineJoin = 'round';
  for (const [w, col] of [[17, '#a89a80'], [14, '#d9cdb4'], [6, '#c9a24a']]) {
    x.beginPath(); P.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.lineWidth = w * k; x.strokeStyle = col; x.stroke();
  }
  return c;
}
/** the fallback of fx_beacon_glow: a soft round glow → a canvas, or null without a DOM */
export function glowCanvas(size = 128) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  if (!x) return null;
  const h = size / 2, g = x.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, 'rgba(255,241,196,1)'); g.addColorStop(0.3, 'rgba(255,210,122,0.75)'); g.addColorStop(0.65, 'rgba(255,210,122,0.2)'); g.addColorStop(1, 'rgba(255,210,122,0)');
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return c;
}
