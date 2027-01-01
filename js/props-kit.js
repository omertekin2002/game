// The Lamplighter kit (docs/roadmap/bible/atlas-isles.md#shared): the stone and brass the old order of lamp-keepers left on every
// land. Code-built models in metres, standing on the origin and facing +z; ART BRIEFs in atlas-isles.md, GLB slots in
// assets/manifest.js. Shapes only: props.js makes each a prop type (Scenery draws them, instanced), js/kit-mod.js adds what
// lights up. No assets.js here: the world worker loads this file through props.js.
//  S-082a: kit_bench (with a proxy of its own, `lod`), kit_beacon, kit_jetty_lamp; inlayGeo (the bench's Spiral), panesGeo (a beacon's
//    glass and its core), spiralCanvas (the Spiral drawn, until kit_spiral is painted in).
//  S-082b: the ruins (kit_ruin_pillar, _arch, _lampstump, _ring), kit_log_niche with its page kit_log_page, kit_hollow_door, kit_rootgate
//    with its plug of earth kit_rootgate_plug, gate_star_door (a stand-in until S-208 opens them). SPIRALS: where the Spiral lies on
//    each; litGeo: what lights up on a door, a root-gate and the star door.
// The Spiral turns clockwise from its centre as the front shows it, two and a half turns and a short tick outward.
import * as THREE from 'three';
import { GB } from './toon.js';
import { drawSpiral } from './spiral.js';

const TAU = Math.PI * 2;
export const KIT = { stone: 0xd9cdb4, stoneDark: 0xa89a80, moss: 0x7f9a5a, brass: 0xb08a45, brassDark: 0x6e5530, glass: 0x6b6478, lamp: 0xffd27a, core: 0xfff1c4, inlay: 0xc9a24a,
  plank: 0x9b7b56, plankDark: 0x5e4a34,
  bark: 0x8a5a3c, barkDark: 0x5e3c28, rootGlow: 0xffcf7a, earth: 0x7a5a3e, page: 0xefe3c8, ribbon: 0xb55d4c, candle: 0xf4e6c0, night: 0x2a3358, stars: 0xf6f3d8 };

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
/** the bench's: warmer, as its painted model is (the proxy stands in for that one far off) */
const sandstone = (x, y, z, nx, ny) => _a.setHex(0xa47f5c).lerp(_b.setHex(0xe3c698), Math.min(1, Math.max(0, 0.35 + 0.45 * ny + 0.55 * Math.min(1, Math.max(0, y) / 0.7)))).getHex();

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
  const B = BENCH, b = new GB(), p = new GB(), o = { colorFn: sandstone };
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
/** a jetty's round piling with a turn of rope round its head (S-084a; ≤ 40 triangles). `short`: one that stands on the sand. Its origin is the deck's top, 1 m under its own; it goes 5 m down into the bed */
export const POST = { r: 0.15, up: 1.0, down: 5.0, rope: 0.74 };
/** a flat lid on an open `seg`-sided cylinder of radius r, corner on corner with it, in seg - 2 triangles */
const lid = (r, seg) => { const g = new THREE.CircleGeometry(r, seg, -Math.PI / 2); g.setIndex(Array.from({ length: seg - 2 }, (_, i) => [1, i + 2, i + 3]).flat()); return g; };
export function kitJettyPost(short = false) {
  const b = new GB(), P = POST, down = short ? 0.4 : P.down, h = P.up + down;
  b.cyl(P.r * 0.92, P.r, h, 0, { y: P.up - h / 2, seg: 7, open: true, colorFn: (x, y) => (y < -1.1 ? JETTY_KIT.wet : JETTY_KIT.post) });
  b.add(lid(P.r * 0.92, 7), 0x9c7b56, { y: P.up, rx: -Math.PI / 2 });
  // the rope, in the tone of the rails' ropes: a band, darker below, and a lid on it that the post goes through, so that from above no gap shows between the two
  b.cyl(P.r + 0.025, P.r + 0.035, 0.1, 0, { y: P.rope, seg: 7, open: true, outline: false, colorFn: (x, y) => (y > P.rope ? 0xc9b48a : 0x9c8660) });
  b.add(lid(P.r + 0.025, 7), 0xd6c39c, { y: P.rope + 0.05, rx: -Math.PI / 2, outline: false });
  return b;
}
/** the painted jetty lamp's glass (tools/art/lamplighter-kit): six tall bowed panes between its ribs, [distance from the axis, height over its middle] from the foot up */
const LAMP_GLASS = [[0.17, -0.176], [0.189, -0.07], [0.187, 0.06], [0.162, 0.15]];
/** a beacon's glass: eight round panes and, inside, the light itself. `pane`: 0..7 clockwise from the front, 8 the light;
 *  `disc`: 0 at a pane's middle, 1 at its edge. small: the jetty lamp's; painted: its painted one's, whose own glass is milky: these are to be seen only while they
 *  shine (`milk` 1) */
export function panesGeo(small = false, painted = false) {
  const B = BEACON, s = small ? JETTY_LAMP.s : 1, y = small ? JETTY_LAMP.glass : B.glass, pos = [], nor = [], pane = [], disc = [];
  const push = (g, id, m, d) => {
    const q = g.index ? g.toNonIndexed() : g;
    q.applyMatrix4(m);
    const p = q.attributes.position, n = q.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); pane.push(id); disc.push(d(i)); }
    if (q !== g) q.dispose();
    g.dispose();
  };
  const m = new THREE.Matrix4(), size = small ? 0.17 : B.pane, seg = small ? 6 : 10, milky = small && painted;
  if (milky) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) for (const k of [-1, 0]) {
    const at = (c, r) => { const a = -(i / 6) * TAU + c * 0.47, [q, h] = LAMP_GLASS[r]; return [Math.sin(a) * q, y + h, Math.cos(a) * q, c, r]; }, A = at(k, j), C = at(k + 1, j), D = at(k + 1, j + 1), E = at(k, j + 1);
    for (const p of [A, C, D, A, D, E]) { pos.push(p[0], p[1], p[2]); nor.push(p[0] / 0.19, 0, p[2] / 0.19); pane.push((i * 8) / 6); disc.push(p[3] || p[4] % 3 === 0 ? 1 : 0.1); }
  }
  else for (let i = 0; i < 8; i++) {
    const a = paneYaw(i);
    m.makeRotationY(a).setPosition(Math.sin(a) * B.ring * s, y, Math.cos(a) * B.ring * s);
    // (CircleGeometry's triangles are rim, rim, middle)
    push(new THREE.CircleGeometry(size * s, seg), i, m, (k) => (k % 3 === 2 ? 0 : 1));
  }
  if (!milky) push(new THREE.IcosahedronGeometry(0.17 * s, small ? 0 : 1), 8, m.makeTranslation(0, y, 0), () => 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('pane', new THREE.Float32BufferAttribute(pane, 1));
  g.setAttribute('disc', new THREE.Float32BufferAttribute(disc, 1));
  g.setAttribute('milk', new THREE.Float32BufferAttribute(disc.map(() => +milky), 1));
  g.computeBoundingSphere();
  return g;
}

// ---------------------------------------------------------------- S-082b: ruins, the log niche, the doors
/** the snapped pillar's model height: a record's `h` (1.2, 2.2 or 3.2 m) stretches it, so it stays 0.7 m across */
export const PILLAR_H = 2.2;
/** the log niche: its size, and where its page lies (y) and its Spiral is carved (m, S-075a's letters read them too) */
export const LOG_NICHE = { w: 0.45, h: 0.6, d: 0.35, page: 0.137, spiral: [0, 0.505, 0.192] };
/** the Hollow door: the round door's radius, its frame's, the middle of both (y), the door's face and the lamp's glass */
export const HOLLOW_DOOR = { r: 1, frame: 1.3, y: 1.3, face: 0.08, lamp: [0, 2.79, 0.16] };
/** the root-gate, its long axis along z: the door's half width, half height, middle and face (it looks along +z; which way that is on a
 *  land: js/realms/dress.js rootGateDoor) */
export const ROOT_DOOR = { hx: 0.7, hy: 1.1, y: 1.14, face: 5.86 };
/** the star door: width, height, depth */
export const STAR_DOOR = { w: 2, h: 2.8, d: 0.34 };
/** the ruin ring's slab: how far it stands out of the ground (Pip's feet are on the ground: a higher one would hide his boots) */
export const RING_TOP = 0.022;
/** the Spiral on each piece: [x, y, z] of its middle, half its size, and `flat` where it lies on the ground */
export const SPIRALS = {
  kit_ruin_pillar: { at: [0, 1, 0.326], r: 0.155 },          // (at 1 m on every pillar, whatever its height)
  kit_ruin_ring: { at: [0, RING_TOP + 0.012, 0], r: 0.92, flat: true },
  kit_log_niche: { at: LOG_NICHE.spiral, r: 0.062 },
  kit_hollow_door: { at: [0, HOLLOW_DOOR.y, HOLLOW_DOOR.face + 0.012], r: 0.93, far: true },
  kit_rootgate: { at: [0, 1.52, ROOT_DOOR.face + 0.03], r: 0.42, far: true },
};
const mix = (a, b, k) => _a.setHex(a).lerp(_b.setHex(b), Math.min(1, Math.max(0, k))).getHex();
/** a patch of moss, flat on what is under it (18 triangles) */
const moss = (b, x, y, z, r, o = {}) => b.sphere(r, KIT.moss, { x, y, z, sy: 0.36, ws: 6, hs: 2, t1: Math.PI / 2, outline: false, ...o });
/** triangles from flat lists of corners */
function soup(P) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  return g;
}

/** a fluted limestone pillar, snapped (≤ 260 triangles). Its front is a flat strip for the Spiral: any height keeps that whole */
export function kitRuinPillar() {
  const b = new GB(), front = 0.165, z = 0.322, n = 17, a0 = Math.atan2(front, z), ring = [];
  // the strip's two edges, then eight flutes round the back: ridge, groove, ridge
  for (let i = 0; i < n; i++) { const a = a0 + (i / (n - 1)) * (TAU - 2 * a0), r = i === 0 || i === n - 1 ? Math.hypot(front, z) : i % 2 ? 0.285 : 0.355; ring.push([Math.sin(a) * r, Math.cos(a) * r]); }
  const P = [], at = (i, y, k) => { const [x, q] = ring[(i + n) % n]; return [x * k, y, i % n === 0 || (i + 1) % n === 0 ? q : q * k]; };
  const brk = (i) => { const [x, q] = ring[(i + n) % n]; return PILLAR_H - 0.03 - 0.36 * (z - q) / 0.65 - 0.07 * Math.abs(Math.sin(i * 2.4)) * (q < 0.25 ? 1 : 0) + x * 0.06; };   // snapped: highest over the Spiral
  const rows = [[() => 0.1, 1.02], [() => 1.3, 0.98], [() => 1.33, 0.88], [() => 1.36, 0.98], [brk, 0.96]];   // (two drums, the joint between them)
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) {
    const A = at(i, rows[j][0](i), rows[j][1]), B = at(i + 1, rows[j][0](i + 1), rows[j][1]), C = at(i + 1, rows[j + 1][0](i + 1), rows[j + 1][1]), D = at(i, rows[j + 1][0](i), rows[j + 1][1]);
    P.push(...A, ...B, ...C, ...A, ...C, ...D);
  }
  for (let i = 0; i < n; i++) P.push(...at(i, brk(i), 0.96), ...at(i + 1, brk(i + 1), 0.96), 0.04, PILLAR_H - 0.33, -0.05);
  b.add(soup(P), 0, { colorFn: (x, y, q, nx, ny) => (ny > 0.35 ? mix(KIT.stone, KIT.stoneDark, 0.35) : mix(stone(x, y, q, nx, ny), KIT.stoneDark, Math.hypot(x, q) < 0.3 ? 0.85 : 0)) });
  b.cyl(0.4, 0.45, 0.42, 0, { y: -0.07, seg: 8, ry: Math.PI / 8, colorFn: stone });
  moss(b, -0.27, 0.13, 0.2, 0.15); moss(b, 0.2, PILLAR_H - 0.33, -0.16, 0.13);
  return b.build();
}
/** half of a small arch: a post 2.8 m high and the stub of its curve (≤ 320); 2.2 m wide, the post at x = ARCH_POST */
export const ARCH_POST = -0.82;
export function kitRuinArch() {
  const b = new GB(), s = new THREE.Shape(), c = [1.02, 0.86], ri = 1.56, ro = 1.93, arc = (r, a) => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
  const pts = [[-1.1, -0.3], [-0.54, -0.3], [-0.54, 0.86]];
  for (let i = 1; i <= 7; i++) pts.push(arc(ri, Math.PI - (i / 7) * 1.62));                              // its underside, out to where it broke off
  pts.push([1.02, 2.54], [0.94, 2.64]);
  for (let i = 0; i <= 5; i++) pts.push(arc(ro, 1.53 + (i / 5) * (Math.PI - 0.65 - 1.53)));             // and its back, home to the post
  pts.push([-0.55, 2.7], [-0.68, 2.8], [-0.93, 2.75], [-1.1, 2.58]);
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  b.add(new THREE.ExtrudeGeometry(s, { depth: 0.46, bevelEnabled: false }).translate(0, 0, -0.23), 0, { colorFn: stone });
  b.add(chamfer(0.74, 0.5, 0.64, 0.05), 0, { x: ARCH_POST, y: 0.0, colorFn: stone });
  b.add(chamfer(0.66, 0.13, 0.56, 0.03), 0, { x: ARCH_POST, y: 0.86, colorFn: stone });
  // the joints between its stones
  const joint = (x, y, w, rz = 0) => b.box(w, 0.022, 0.468, KIT.stoneDark, { x, y, rz, outline: false });
  for (const y of [1.36, 2.12]) joint(ARCH_POST, y, 0.566);
  for (const a of [2.15, 1.82]) { const [x, y] = arc((ri + ro) / 2, a); joint(x, y, 0.372, a); }
  moss(b, -0.8, 2.75, 0, 0.17); moss(b, 0.42, 2.66, 0.05, 0.15); moss(b, -0.55, 0.23, 0.24, 0.13);
  return b.build();
}
/** a waist-high square lamp-stand, its brass hook bent over and empty (≤ 180) */
export function kitRuinLampstump() {
  const b = new GB(), o = { colorFn: stone };
  b.add(chamfer(0.52, 0.42, 0.52, 0.04), 0, { ...o, y: -0.03 });
  b.cyl(0.235, 0.275, 0.5, 0, { ...o, y: 0.42, seg: 4, ry: Math.PI / 4, open: true });
  b.add(chamfer(0.46, 0.13, 0.46, 0.03), 0, { ...o, y: 0.73 });
  const hook = 0.98, hs = Math.sin(hook), hc = Math.cos(hook);   // turned to the side: from the front one sees that it is a hook, and empty
  b.tube([[-0.1, 0.76], [-0.1, 0.95], [-0.02, 1.07], [0.13, 1.05], [0.19, 0.93], [0.15, 0.86]].map(([q, y]) => [q * hs, y, q * hc]), 0.026, KIT.brassDark, { tseg: 8, rs: 3 });
  moss(b, -0.17, 0.17, 0.17, 0.12);
  return b.build();
}
const _n = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);
/** the turn that lays something flat, r wide each way, on the slope at (x, z) of world W → out: the ruin ring's (level, a slab so low
 *  would lie half in the ground on the gentlest slope) */
export const layOn = (W, x, z, r, out) => out.setFromUnitVectors(_y, _n.set(W.ground(x - r, z) - W.ground(x + r, z), 2 * r, W.ground(x, z - r) - W.ground(x, z + r)).normalize());
/** an old beacon's base: eight kerb stones that have leaned over, round a cracked slab (≤ 400). Pip walks over it; it is drawn lying on
 *  the slope (layOn) */
export function kitRuinRing() {
  const b = new GB();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2, k = Math.sin(i * 4.7), h = 0.4 + 0.05 * k;
    b.cyl(0.2, 0.245, h, 0, { x: Math.sin(a) * 1.5, z: Math.cos(a) * 1.5, y: h / 2 - 0.21, seg: 4, sx: 1.75, ry: a, rx: 0.2 * k, rz: 0.12 * Math.cos(i * 2.9), order: 'YXZ', colorFn: stone });
  }
  // the slab in three: a crack from its edge to the middle and on, both ways
  const R = 1.18, cut = [0.5, 2.75, 4.5], e = [0.05, -0.04];
  cut.forEach((a, i) => {
    const s = new THREE.Shape(), z = cut[(i + 1) % 3] + (i === 2 ? TAU : 0), g = 0.022;
    s.moveTo(e[0] + Math.cos((a + z) / 2) * 0.03, e[1] + Math.sin((a + z) / 2) * 0.03);
    for (let k = 0; k <= 6; k++) { const q = a + g + (k / 6) * (z - a - 2 * g); s.lineTo(Math.cos(q) * R, Math.sin(q) * R); }
    b.add(new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: false }).rotateX(-Math.PI / 2), 0, { y: RING_TOP - 0.36 + [0, 0.006, -0.012][i], colorFn: (x, y, w, nx, ny) => (ny > 0.5 ? mix(KIT.stone, KIT.stoneDark, 0.18) : KIT.stoneDark) });
  });
  b.add(new THREE.RingGeometry(1.0, 1.05, 24).rotateX(-Math.PI / 2), KIT.stoneDark, { y: RING_TOP + 0.008, outline: false });
  for (const [a, r, q] of [[0.4, 1.32, 0.17], [2.4, 1.3, 0.14], [4.4, 1.36, 0.18]]) moss(b, Math.sin(a) * r, 0.02, Math.cos(a) * r, q);
  return b.build();
}

/** a Lamp Log's niche (≤ 200 with its page): its foot at the origin, its back to the wall, open toward +z → { niche, page }: the
 *  page goes once it is read */
export function kitLogNiche() {
  const N = LOG_NICHE, b = new GB(), p = new GB(), w = N.w / 2, y0 = N.h - w, s = new THREE.Shape(), hole = new THREE.Path(), back = new THREE.Shape();
  const arch = (q, r, lo) => { q.moveTo(-r, lo); q.lineTo(r, lo); q.lineTo(r, y0); for (let i = 1; i <= 6; i++) q.lineTo(Math.cos((i / 6) * Math.PI) * r, y0 + Math.sin((i / 6) * Math.PI) * r); };
  arch(s, w, 0); arch(hole, w - 0.075, 0.09); arch(back, w - 0.075, 0.09);
  s.holes.push(hole);
  b.add(new THREE.ExtrudeGeometry(s, { depth: N.d, bevelEnabled: false }).translate(0, 0, -N.d / 2), 0, { colorFn: (x, y, z, nx, ny, nz) => (nz > 0.5 ? KIT.stone : mix(KIT.stoneDark, KIT.stone, 0.4 + 0.5 * ny)) });
  b.add(new THREE.ShapeGeometry(back).translate(0, 0, -N.d / 2 + 0.03), mix(KIT.stoneDark, KIT.glass, 0.45), { outline: false });
  b.box(0.15, 0.15, 0.06, mix(KIT.stoneDark, KIT.barkDark, 0.3), { y: N.spiral[1], z: N.d / 2 - 0.018 });   // (darker, so that the light in its Spiral shows)
  b.cyl(0.026, 0.032, 0.075, KIT.candle, { x: 0.085, y: 0.127, z: 0.03, seg: 5, outline: false });
  p.cyl(0.038, 0.038, 0.2, KIT.page, { x: -0.03, y: N.page, z: 0.05, rz: Math.PI / 2, ry: 0.22, seg: 7 });
  p.cyl(0.041, 0.041, 0.028, KIT.ribbon, { x: -0.03, y: N.page, z: 0.05, rz: Math.PI / 2, ry: 0.22, seg: 7, open: true, outline: false });
  return { niche: b.build(), page: p.build() };
}

/** a Hollow's round stone door in its frame, a brass moth to knock with and a small lamp over it (≤ 500, a proxy ≤ 120) */
export function kitHollowDoor() {
  const b = new GB(), q = new GB(), D = HOLLOW_DOOR, y = D.y;
  const blocks = (n) => (x, h, z, nx, ny) => mix(stone(x, h, z, nx, ny), KIT.stoneDark, 0.32 * (0.5 + 0.5 * Math.sin(Math.round((Math.atan2(x, h - y) / TAU) * n) * 2.7)));
  const frame = (seg) => { const s = new THREE.Shape(), h = new THREE.Path(); s.absarc(0, 0, D.frame, 0, TAU, false); h.absarc(0, 0, D.r + 0.01, 0, TAU, true); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: 0.44, bevelEnabled: false, curveSegments: seg }).translate(0, y, -0.24); };
  b.add(frame(11), 0, { colorFn: blocks(9) });   // (22 steps: three doubles an arc's)
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + 0.143; b.add(new THREE.PlaneGeometry(D.frame - D.r - 0.03, 0.024), KIT.stoneDark, { x: Math.cos(a) * 1.15, y: y + Math.sin(a) * 1.15, z: 0.205, rz: a, outline: false }); }   // the joints
  const face = (g) => { for (const [z, ry, seg] of [[D.face, 0, 18], [-0.16, Math.PI, 10]]) g.add(new THREE.CircleGeometry(D.r + 0.02, seg), 0, { y, z, ry, colorFn: (x, h) => mix(KIT.stone, KIT.stoneDark, 0.1 + 0.25 * Math.hypot(x, h - y)) }); };
  face(b);
  b.add(new THREE.RingGeometry(D.r - 0.045, D.r, 18), KIT.stoneDark, { y, z: D.face + 0.006, outline: false });
  b.box(2.1, 0.5, 0.66, 0, { y: 0, colorFn: stone });
  // the moth: two wings folded over its body, the ring it holds
  for (const s of [-1, 1]) {
    const w = new THREE.Shape();
    [[0.015, 0.09], [0.17, 0.13], [0.19, 0.03], [0.12, -0.03], [0.13, -0.12], [0.02, -0.07]].forEach(([x, h], i) => (i ? w.lineTo(x, h) : w.moveTo(x, h)));
    b.add(new THREE.ShapeGeometry(w), KIT.brass, { x: s * 0.012, y: 0.7, z: D.face + 0.05, sx: s, ry: s * 0.25, outline: false });
    if (s < 0) { const g = b.parts.at(-1), p = g.attributes.position, nr = g.attributes.normal; for (let i = 0; i < p.count; i += 3) for (const at of [p, nr, g.attributes.color]) { const t = [at.getX(i), at.getY(i), at.getZ(i)]; at.setXYZ(i, at.getX(i + 1), at.getY(i + 1), at.getZ(i + 1)); at.setXYZ(i + 1, ...t); } for (let i = 0; i < nr.count; i++) nr.setXYZ(i, 0, 0, 1); }   // (mirrored: its front is its front again)
  }
  b.cyl(0.03, 0.02, 0.2, KIT.brassDark, { y: 0.7, z: D.face + 0.06, seg: 5, outline: false });
  b.torus(0.075, 0.016, KIT.brass, { y: 0.55, z: D.face + 0.06, rs: 3, ts: 8, outline: false });
  // its lamp: a bracket on the frame, the glass, a cap
  const [lx, ly, lz] = D.lamp;
  b.box(0.1, 0.1, 0.34, KIT.brassDark, { x: lx, y: 2.6, z: 0.04 });
  b.ico(0.085, KIT.glass, { x: lx, y: ly, z: lz, detail: 0, outline: false });
  b.cyl(0.075, 0.095, 0.07, KIT.brassDark, { x: lx, y: ly - 0.12, z: lz, seg: 6 });
  b.cone(0.135, 0.12, KIT.brass, { x: lx, y: ly + 0.13, z: lz, seg: 6 });
  moss(b, -0.86, 0.24, 0.24, 0.15); moss(b, 0.55, 2.47, 0.02, 0.17);
  q.cyl(D.frame, D.frame, 0.42, 0, { y, z: -0.02, rx: Math.PI / 2, seg: 14, colorFn: stone });
  q.add(new THREE.RingGeometry(D.r - 0.03, D.r + 0.03, 14), KIT.stoneDark, { y, z: 0.2, outline: false });
  q.box(0.17, 0.32, 0.17, KIT.brass, { x: lx, y: ly, z: lz });
  const P = q.build();
  return { ...b.build(), lod: { geo: P.geo, hull: P.ol, band: [40, 50], ink: [50, 60] } };
}

/** a root along `pts` ([x, y, z, radius]): `seg` steps, `sides` round, a little knotted. out: three points under it a step, for its glow */
function rootTube(pts, seg, sides, knots = 0.07, out = null) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))), P = [], rows = [], n = pts.length - 1, side = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3(), t = new THREE.Vector3(), o = new THREE.Vector3();
  for (let j = 0; j <= seg; j++) {
    const k = j / seg, i = Math.min(n - 1, Math.floor(k * n)), f = k * n - i, r = pts[i][3] + (pts[i + 1][3] - pts[i][3]) * f * f * (3 - 2 * f);
    c.getPoint(k, o); c.getTangent(k, t);
    side.addScaledVector(t, -side.dot(t)).normalize(); up.crossVectors(side, t).normalize();   // (carried along, so it never flips)
    const row = [];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU, q = r * (1 + knots * Math.sin(j * 1.9 + s * 2.6) + knots * 0.6 * Math.cos(s * 3.1));
      row.push([o.x + (side.x * Math.sin(a) + up.x * Math.cos(a)) * q, o.y + (side.y * Math.sin(a) + up.y * Math.cos(a)) * q, o.z + (side.z * Math.sin(a) + up.z * Math.cos(a)) * q]);
    }
    rows.push(row);
    if (out) { const d = up.y > 0 ? -1 : 1, q = r * (1 + knots * 1.6) + 0.012; for (const w of [-0.6, 0, 0.6]) { const u = Math.cos(w) * d * q, v = Math.sin(w) * q; out.push([o.x + up.x * u + side.x * v, o.y + up.y * u + side.y * v, o.z + up.z * u + side.z * v]); } }
  }
  for (let j = 0; j < seg; j++) for (let s = 0; s < sides; s++) { const s2 = (s + 1) % sides, A = rows[j][s], B = rows[j][s2], C = rows[j + 1][s2], D = rows[j + 1][s]; P.push(...A, ...B, ...C, ...A, ...C, ...D); }
  return soup(P);
}
/** the great root's line: out of the ground at -z, up over 2.8 m, down into the knot with the door (+z) */
const ROOT = [[0, -1.0, -5.55, 0.86], [0, 0.35, -5.2, 0.8], [0.05, 1.5, -4.35, 0.72], [0.1, 2.02, -3.0, 0.68], [0.05, 2.08, -0.9, 0.69], [-0.05, 2.08, 1.3, 0.7], [-0.03, 1.95, 3.0, 0.74], [0, 1.5, 4.1, 0.86], [0, 0.7, 4.6, 0.92], [0, -0.5, 4.75, 0.88]];
const bark = (x, y, z, nx, ny) => mix(KIT.barkDark, KIT.bark, 0.55 + 0.35 * ny + 0.3 * Math.sin(x * 9 + z * 2.3 + y * 7) + 0.18 * Math.min(1, y));
/** the root-gate's root and door (≤ 1,400 with its plug, a proxy ≤ 180): 12 m long, 2.8 m high, the arch free to walk under */
export function kitRootgate() {
  const b = new GB(), q = new GB(), D = ROOT_DOOR, o = { colorFn: bark };
  b.add(rootTube(ROOT, 20, 9), 0, o);
  // the knot it dives into, flat in front where the door is
  const knot = new THREE.SphereGeometry(1, 12, 7), p = knot.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.06 * Math.sin(x * 7 + y * 5) * Math.cos(z * 6); p.setXYZ(i, x * 1.16 * k, 1.12 + y * 1.6 * k, Math.min(D.face - 0.03, 4.95 + z * 1.12 * k)); }
  knot.computeVertexNormals();
  b.add(knot, 0, o);
  // roots of its own, down into the grass on both sides
  for (const r of [[[0.5, 2.5, 4.3, 0.2], [1.05, 1.9, 4.7, 0.24], [1.3, 0.7, 4.9, 0.21], [1.62, -0.25, 5.15, 0.16]], [[-0.4, 2.55, 4.4, 0.2], [-1.0, 1.7, 5.0, 0.25], [-1.12, 0.6, 5.45, 0.2], [-1.4, -0.25, 5.9, 0.15]],
    [[0.35, 1.7, -4.2, 0.2], [0.75, 0.9, -4.75, 0.22], [0.9, 0.1, -4.9, 0.17], [1.1, -0.3, -4.95, 0.12]], [[-0.45, 2.15, -3.1, 0.16], [-0.6, 2.5, -1.4, 0.2], [-0.2, 2.72, 0.5, 0.18], [0.45, 2.5, 2.4, 0.14]]]) b.add(rootTube(r, 6, 5, 0.05), 0, o);
  // the door: an oval lip of roots, bark boards, the grooves between them
  b.add(new THREE.TorusGeometry(1, 0.13, 5, 16), 0, { y: D.y, z: D.face, sx: D.hx + 0.1, sy: D.hy + 0.1, sz: 1, ...o });
  b.add(new THREE.CircleGeometry(1, 16), 0, { y: D.y, z: D.face + 0.015, sx: D.hx + 0.04, sy: D.hy + 0.04, colorFn: (x) => mix(KIT.bark, KIT.barkDark, 0.15 + 0.3 * Math.abs(Math.sin(x * 9))) });
  for (const x of [-0.42, -0.14, 0.14, 0.42]) b.add(new THREE.PlaneGeometry(0.022, 2 * D.hy * Math.sqrt(1 - (x / D.hx) ** 2) - 0.06), KIT.barkDark, { x, y: D.y, z: D.face + 0.022, outline: false });
  for (const [x, y, z, r] of [[0.1, 2.72, 0.2, 0.42], [0.2, 2.62, -2.9, 0.34], [-0.35, 2.62, 4.6, 0.36], [0.62, 1.05, -5.05, 0.26]]) moss(b, x, y, z, r, { sy: 0.24 });
  q.add(rootTube(ROOT, 9, 5, 0.03), 0, o);
  q.add(new THREE.SphereGeometry(1, 7, 4), 0, { y: 1.12, z: 4.85, sx: 1.2, sy: 1.6, sz: 1.02, ...o });
  q.add(new THREE.CircleGeometry(1, 10), 0, { y: D.y, z: D.face + 0.015, sx: D.hx + 0.1, sy: D.hy + 0.1, colorFn: () => mix(KIT.bark, KIT.barkDark, 0.4) });
  const Q = q.build();
  return { ...b.build(), lod: { geo: Q.geo, hull: Q.ol, band: [44, 54], ink: [60, 75] } };
}
/** what seals it: earth packed against the door, with stones in it; the Spiral looks out over the top */
export function kitRootgatePlug() {
  const b = new GB(), D = ROOT_DOOR, heap = new THREE.SphereGeometry(1, 10, 4, 0, TAU, 0, Math.PI / 2), p = heap.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * 1.0, y * (1.02 + 0.1 * Math.sin(x * 5 + 1)) - 0.12, z * 0.62); }
  heap.computeVertexNormals();
  b.add(heap, 0, { z: D.face + 0.05, colorFn: (x, y, z, nx, ny) => mix(KIT.earth, KIT.barkDark, 0.35 - 0.4 * ny + 0.25 * Math.sin(x * 11 + y * 13)) });
  for (const [x, y, z, r] of [[-0.42, 0.42, 0.42, 0.15], [0.3, 0.62, 0.36, 0.12], [0.55, 0.2, 0.42, 0.17], [-0.1, 0.24, 0.58, 0.13], [-0.68, 0.12, 0.3, 0.12], [0.06, 0.78, 0.2, 0.09]]) b.ico(r, KIT.stoneDark, { x, y, z: D.face + z, detail: 0, sy: 0.8, ry: x * 9 });
  return b.build();
}

/** the moon and the seven stars of the star door, flat, at z: [geometry, phase (0: the moon)] */
function skyMarks(z) {
  const out = [], m = new THREE.Shape();
  m.absarc(0, 0, 0.36, 0.95, TAU - 0.95 + 0.0, false); m.absarc(0.2, 0, 0.292, TAU - 1.62, 1.62, true);
  out.push([new THREE.ShapeGeometry(m, 7).rotateZ(0.5).translate(-0.05, 1.98, z), 0]);
  [[0.55, 2.4, 0.13], [-0.6, 2.42, 0.1], [0.62, 1.62, 0.11], [-0.62, 1.42, 0.12], [0.2, 1.16, 0.1], [-0.3, 0.82, 0.13], [0.52, 0.62, 0.1]].forEach(([x, y, r], i) => {
    const s = new THREE.Shape();
    for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + (k / 10) * TAU, q = k % 2 ? r * 0.45 : r; if (k) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
    out.push([new THREE.ShapeGeometry(s).translate(x, y, z), (i + 1) / 8]);
  });
  return out;
}
/** the same on the painted door (tools/art/lamplighter-kit): the moon and the stars stand out of its boards, their tips round; a hair over the painted ones */
function plumpMarks() {
  const out = [], z = 0.087, push = (P, h, mid, k, phase) => {   // from its outline up to a shoulder, k of the way in, and over it
    const T = [], S = P.map((p, i) => { const m = mid(i, p); return [p[0] + (m[0] - p[0]) * k, p[1] + (m[1] - p[1]) * k]; });
    P.forEach((p, i) => { const j = (i + 1) % P.length, [a, b, c, d] = [[...p, z], [...P[j], z], [...S[j], z + h * 0.75], [...S[i], z + h * 0.75]], e = [...mid(i, p), z + h], f = [...mid(j, P[j]), z + h]; T.push(...a, ...b, ...c, ...a, ...c, ...d, ...d, ...c, ...f, ...d, ...f, ...e); });
    out.push([soup(T), phase]);
  };
  const n = 12, P = [], C = [], turn = ([x, y]) => [-0.05 + x * Math.cos(0.5) - y * Math.sin(0.5), 1.93 + x * Math.sin(0.5) + y * Math.cos(0.5)], a0 = 0.98, lo = -Math.atan2(Math.sin(a0) * 0.3096, Math.cos(a0) * 0.3348 - 0.185);
  const outer = (k) => { const a = a0 + (TAU - 2 * a0) * k; return turn([Math.cos(a) * 0.36, Math.sin(a) * 0.36]); }, inner = (k) => { const a = -lo + (TAU + 2 * lo) * k; return turn([0.185 + Math.cos(a) * 0.27, Math.sin(a) * 0.27]); };
  for (let i = 0; i <= n; i++) P.push(outer(i / n));
  for (let i = n; i >= 0; i--) P.push(inner(i / n));
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[P.length - 1 - i]; C.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); }
  push(P, 0.052, (i) => C[i], 0.6, 0);
  [[0.42, 2.27, 0.118], [-0.42, 2.29, 0.1], [0.6, 1.62, 0.11], [-0.6, 1.42, 0.12], [0.2, 1.16, 0.1], [-0.3, 0.82, 0.13], [0.52, 0.62, 0.1]].forEach(([x, y, r], i) => {
    const S = Array.from({ length: 20 }, (_, k) => { const [a, q] = [[-0.225, 0.9], [0, 1], [0.225, 0.9], [Math.PI / 5, 0.56]][k % 4], b = (Math.floor(k / 4) / 5) * TAU + a + 0.12 * Math.sin(i * 2.1); return [x + Math.sin(b) * q * r, y + Math.cos(b) * q * r]; });
    push(S.reverse(), 0.04, () => [x, y], 0.17, (i + 1) / 8);
  });
  return out;
}
/** the star door, shut (S-208 opens it): dark stone, a crescent moon and seven stars, dull until night (≤ 400, a proxy ≤ 180) */
export function gateStarDoor() {
  const b = new GB(), q = new GB(), S = STAR_DOOR, dull = mix(KIT.night, KIT.stars, 0.6);
  const slate = (x, y, z, nx, ny) => mix(KIT.night, 0x7382b8, 0.34 + 0.3 * ny + 0.22 * Math.min(1, Math.max(0, y) / S.h));   // (it mostly stands in its own shade)
  b.add(chamfer(S.w, S.h + 0.3, S.d, 0.06), 0, { y: S.h / 2 - 0.15, colorFn: slate });
  const f = S.d / 2, edge = mix(KIT.night, 0x7382b8, 0.95);
  for (const [w, h, x, y] of [[S.w - 0.16, 0.09, 0, S.h - 0.15], [S.w - 0.16, 0.09, 0, 0.2], [0.09, S.h - 0.44, 0.875, S.h / 2 + 0.025], [0.09, S.h - 0.44, -0.875, S.h / 2 + 0.025]]) b.box(w, h, 0.05, edge, { x, y, z: f + 0.01, outline: false });
  for (const [g] of skyMarks(f + 0.012)) b.add(g, dull, { outline: false });
  q.box(S.w, S.h + 0.3, S.d, 0, { y: S.h / 2 - 0.15, colorFn: slate });
  skyMarks(f + 0.012).forEach(([g], i) => { if (!i) q.add(g, dull, { outline: false }); else { g.computeBoundingSphere(); const c = g.boundingSphere.center; q.add(new THREE.CircleGeometry(0.1, 4), dull, { x: c.x, y: c.y, z: c.z, outline: false }); g.dispose(); } });
  const Q = q.build();
  return { ...b.build(), lod: { geo: Q.geo, hull: Q.ol, band: [40, 50], ink: [50, 60] } };
}

/** what shines on a piece while it is lit, over the piece itself: kit_hollow_door its lamp's glass, kit_rootgate the light through
 *  the seams of its door and along the root's underside, gate_star_door its moon and stars. Attributes `color` (rgb, strength), and
 *  `phase` (> 0: twinkles). painted: over its painted model */
export function litGeo(kind, painted = false) {
  const pos = [], col = [], ph = [];
  const push = (g, colorAt, phase = 0, alpha = () => 1) => {
    const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); _a.setHex(colorAt(p.getX(i), p.getY(i), p.getZ(i), i)); col.push(_a.r, _a.g, _a.b, alpha(i)); ph.push(phase); }
    if (q !== g) q.dispose();
    g.dispose();
  };
  if (kind === 'kit_hollow_door') push((painted ? new THREE.SphereGeometry(0.1165, 12, 6) : new THREE.IcosahedronGeometry(0.094, 0)).translate(...HOLLOW_DOOR.lamp), (x, y) => mix(KIT.lamp, KIT.core, 0.5 + (y - HOLLOW_DOOR.lamp[1]) * 6));
  else if (kind === 'gate_star_door') for (const [g, phase] of painted ? plumpMarks() : skyMarks(STAR_DOOR.d / 2 + 0.022)) push(g, painted ? (x, y, z) => mix(0xf0d890, KIT.stars, (z - 0.087) / 0.03) : () => KIT.stars, phase);
  else if (kind === 'kit_rootgate') {
    const D = ROOT_DOOR, under = [], P = [];
    const amber = () => KIT.rootGlow, z = D.face + 0.028, hy = (x) => 2 * D.hy * Math.sqrt(1 - (x / D.hx) ** 2);
    push(new THREE.CircleGeometry(1, 16).scale(D.hx + 0.03, D.hy + 0.03, 1).translate(0, D.y, z - 0.004), amber, 0, () => 0.34);   // faintly through the bark
    push(new THREE.RingGeometry(0.93, 1.0, 16).scale(D.hx + 0.03, D.hy + 0.03, 1).translate(0, D.y, z), () => mix(KIT.rootGlow, KIT.core, 0.35));
    for (const x of [-0.42, -0.14, 0.14, 0.42]) push(new THREE.PlaneGeometry(0.034, hy(x) - 0.06).translate(x, D.y, z), () => mix(KIT.rootGlow, KIT.core, 0.35));
    rootTube(ROOT, 20, 9, 0.07, under).dispose();
    const side = [];
    for (let i = 9; i + 5 < under.length - 9; i += 3) for (const k of [0, 1]) { P.push(...under[i + k], ...under[i + k + 1], ...under[i + k + 4], ...under[i + k], ...under[i + k + 4], ...under[i + k + 3]); side.push(k, 1 - k, 1 - k, k, 1 - k, k); }
    push(soup(P), amber, 0, (i) => 0.85 * side[i]);   // (bright in the middle, gone at its edges)
  } else return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setAttribute('phase', new THREE.Float32BufferAttribute(ph, 1));
  g.computeBoundingSphere();
  return g;
}

/** the fallback of kit_spiral: a gold line in a groove of pale stone → a canvas, or null without a DOM */
export function spiralCanvas(size = 256) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  if (!x) return null;
  drawSpiral(x, size / 2, size / 2, size * 0.47, [[17, '#a89a80'], [14, '#d9cdb4'], [6, '#c9a24a']].map(([w, col]) => [(w * size) / 256, col]));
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

// The jetty kit's other pieces (S-068b; docs/roadmap/bible/atlas-isles.md#kit-jetty): the planks of a jetty on round pilings (kitJettyPost, above), code-built in metres. js/jetty-mod.js puts
// Nell's Jetty together from them. Each function returns its GB (js/toon.js): `.build()` makes a mesh's geometry and ink of it, `.merge` puts it into a bigger one. ART BRIEF `home_jetty` in atlas-home.md#placeJetty.
//  Origins: a plank piece and a post stand with the deck's top at y 0 (a post goes on down to the sea bed), a bollard and the crate on it. The deck runs along z.
/** the kit's colours: sun-bleached planks and what shows between them, pilings (dark where they are wet), rope, iron, the crate, its nets and floats */
export const JETTY_KIT = { plank: 0xc8a878, gap: 0x5e4a34, post: 0x8a6a48, wet: 0x5f4a35, rope: 0xe8dcc0, iron: 0x4a4a52, crate: 0xa87a48, net: 0x7f9f94, float: 0xe07a4a, paper: 0xfff6e2 };
const K = JETTY_KIT;
/** a plank piece: length (four planks of 0.45 m), width; POST, a piling: above */
export const PLANK = { len: 1.8, w: 2.4, h: 0.09 };

/** four planks over a dark board, which shows in the gaps: that is all the seams they have (56 triangles). No ink: a line round every plank runs together into one black slab from
 *  8 m on, looking along the deck. The deck's own is deckInk. The board has no face at an end where the next piece's goes on: `end` 1 or -1 closes it at
 *  +z or -z, where a deck ends in the open (2 more) */
export function kitJettyPlank(end = 0) {
  const b = new GB(), n = 4, step = PLANK.len / n, tone = [K.plank, 0xd2b486, 0xbd9c6c, 0xccac7e];
  const board = new THREE.BoxGeometry(PLANK.w - 0.16, 0.05, PLANK.len), I = [...board.index.array];   // (its faces: ±x, ±y, +z, -z)
  board.setIndex([...I.slice(0, 24), ...(end > 0 ? I.slice(24, 30) : end < 0 ? I.slice(30, 36) : [])]);
  b.add(board, K.gap, { y: -0.115, outline: false });
  for (let i = 0; i < n; i++) b.box(PLANK.w + (i % 2 ? 0.04 : -0.03), PLANK.h, step - 0.05, tone[i], { y: -PLANK.h / 2, z: (i + 0.5) * step - PLANK.len / 2, outline: false });
  return b;
}
/** a deck's ink: a hull round its outer edge alone, for a GB's `ol`. rows: [{ z, y (the planks' top), w }] from its north end to its south end; two at one z are a step in its width.
 *  A row every few metres: the line's width is worked out at each corner (js/toon.js outlineMat) */
export function deckInk(rows) {
  const pos = [], idx = [], quad = (a, b, c, d) => idx.push(a, b, c, a, c, d), last = (rows.length - 1) * 4;
  for (const { z, y, w } of rows) { const x = (w / PLANK.w) * (PLANK.w / 2 + 0.02); pos.push(-x, y, z, x, y, z, x, y - PLANK.h, z, -x, y - PLANK.h, z); }   // (as wide as the widest planks)
  for (let a = 0; a < last; a += 4) for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; quad(a + k, a + 4 + k, a + 4 + j, a + j); }
  quad(0, 1, 2, 3); quad(last, last + 3, last + 2, last + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx);
  return g;
}
/** an iron bollard, 0.5 m, with a coil of rope round it (≤ 80 triangles) */
export function kitBollard() {
  const b = new GB();
  b.lathe([[0.17, 0], [0.12, 0.12], [0.12, 0.34], [0.21, 0.42], [0, 0.5]], K.iron, { seg: 7 });
  b.cyl(0.19, 0.23, 0.12, K.rope, { y: 0.07, seg: 7, open: true, outline: false });
  return b;
}
/** a crate with a heap of net and two floats in it, 0.62 m high (≤ 130 triangles) */
export function netCrate() {
  const b = new GB();
  b.box(0.8, 0.4, 0.62, K.crate, { y: 0.2 });
  for (const y of [0.1, 0.32]) b.box(0.84, 0.07, 0.66, 0x8f6538, { y, outline: false });
  b.sphere(0.36, K.net, { y: 0.4, sy: 0.55, sz: 0.76, ws: 7, hs: 3, t1: Math.PI / 2 });
  b.ico(0.1, K.float, { x: 0.2, y: 0.55, z: 0.08, detail: 0, outline: false });
  b.ico(0.085, K.paper, { x: -0.16, y: 0.58, z: -0.05, detail: 0, outline: false });
  return b;
}
/** ropes hung from point to point ([a, b, sag]), each 24 triangles: no ink */
export function ropes(list) {
  const b = new GB(), n = 4;
  for (const [p, q, sag] of list) {
    const pts = Array.from({ length: n + 1 }, (_, i) => { const k = i / n; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k - sag * 4 * k * (1 - k), p[2] + (q[2] - p[2]) * k]; });
    b.tube(pts, 0.026, K.rope, { tseg: n, rs: 3, outline: false });
  }
  return b;
}
/** the note Nell left: a leaf of paper pinned to a post, three lines on it, facing -z (north, where one comes from); its top y m up */
export function pinnedNote(y) {
  const b = new GB();
  b.box(0.3, 0.36, 0.015, K.paper, { y: y - 0.18, z: -POST.r - 0.015, rz: 0.06, glow: 0.3 });   // (the post's own shade is on this side of it)
  for (let i = 0; i < 3; i++) b.box(0.2 - i * 0.04, 0.018, 0.006, K.gap, { x: 0.012 * i, y: y - 0.1 - i * 0.075, z: -POST.r - 0.026, rz: 0.06, outline: false });
  b.ico(0.024, K.float, { y: y - 0.03, z: -POST.r - 0.03, detail: 0, outline: false });
  return b;
}
/** the lantern hook on the mooring post, out over the water toward (dx, dz) */
export function lampHook(dx, dz) {
  const b = new GB(), P = POST, at = (o, y) => [dx * o, y, dz * o];
  b.tube([at(0, P.up - 0.05), at(0.06, P.up + 0.24), at(0.24, P.up + 0.34), at(0.38, P.up + 0.24), at(0.36, P.up + 0.13)], 0.022, K.iron, { tseg: 7, rs: 4 });
  return b;
}
/** how many triangles a geometry draws */
export const triangles = (geo) => (geo ? (geo.index ? geo.index.count : geo.attributes.position.count) / 3 : 0);
