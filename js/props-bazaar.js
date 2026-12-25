// Kinako's Floating Bazaar (S-092; docs/roadmap/bible/atlas-isles.md#brief-duskwick-small `duskwick_bazaar_boat`): a round-bellied sailing barge, 12 × 5 m, with a stall amidships. js/bazaar-mod.js moors
// it, rings its bell and moves its flags. In metres, afloat at y 0: the bow at +x, the counter toward +z (the pier), the mast's top 7 m up.
//  bazaarBoat() → { body (a GB's build: one draw call and its ink), sign (the painted board, both faces, with uv), bell (a build, its origin where it hangs: BELL), tris }
//  signPaint() → the board's canvas, or null without a DOM. flagList() → every flag of the bunting and the big one at the masthead; flagGeo(list) → their mesh, waveFlags(geo, list, t, snap) moves it
import * as THREE from 'three';
import { GB } from './toon.js';
import { TAU, clamp, hash2, inSteps, lerp } from './util.js';

/** length, beam, deck height; the stall's ends (x), its roof's profile [z, y] from the back to the front; the mast's place and top; where the bell hangs; the sign's middle and size */
export const BOAT = { len: 12, beam: 5, deck: 0.82, stall: [-3.7, 1.35], roof: [[-1.75, 2.72], [-1.1, 3.06], [-0.2, 3.24], [0.9, 3.08], [2.15, 2.62]], mast: [2.2, 7], bell: [1.72, 2.5, 1.72], sign: [-1.18, 3.95, 5, 1.25] };
const STRIPE = [0xe8c46a, 0xb55d4c], WOOD = 0x9c6a42, WOODD = 0x6f4528, WOODL = 0xc3925c, PLUM = 0x6b4a8c, GOLD = 0xe2a62c, CREAM = 0xfff0d8, TEAL = 0x2f9a92, CORAL = 0xff8f7a, AQUA = 0x7fd3d0;
const c1 = new THREE.Color(), c2 = new THREE.Color();
const mix = (a, b, k) => c1.set(a).lerp(c2.set(b), clamp(k, 0, 1)).getHex();

/** a sheet at(u, v) of nu × nv, seen from the side its u × v faces; back: from the other */
function sheet(nu, nv, at, back = false) {
  const pos = [], idx = [], g = new THREE.BufferGeometry();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = j * (nu + 1) + i, q = p + 1, r = p + nu + 1, s = r + 1; idx.push(...(back ? [p, r, q, q, r, s] : [p, q, r, q, s, r])); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** her sheer: how much higher than amidships her side is at x (−1 stern … 1 bow) */
const sheer = (k) => (k > 0 ? 0.95 : 0.62) * k * k;

function hull(b) {
  const L = BOAT.len / 2, B = BOAT.beam / 2;
  /** a lathe pulled out to a barge: blunt at both ends */
  const part = (pts, color, o = {}) => {
    const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 21), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = p.getY(i), r = Math.hypot(x, z) || 1, a = x / r, k = Math.sign(a) * Math.abs(a) ** 0.92 * r, w = Math.sign(z) * Math.abs(z / r) ** 0.8 * r;
      p.setXYZ(i, k * L, y + sheer(k) * clamp((y + 0.75) / 1.5, 0, 1.15), w * B);
    }
    g.computeVertexNormals();
    b.add(g, color, o);
  };
  part([[0, -0.9], [0.5, -0.86], [0.86, -0.42], [0.985, 0.24]], 0, { colorFn: (x, y) => mix(WOODD, WOOD, (y + 0.5) / 0.7) });
  part([[0.985, 0.24], [1.0, 0.4]], CREAM, { outline: false });
  part([[1.0, 0.4], [1.005, 0.7], [0.985, 0.98]], 0, { colorFn: (x, y) => mix(mix(PLUM, 0x1c1030, 0.25), mix(PLUM, 0xc9a6f0, 0.12), (y - 0.4) / 0.6) });
  part([[0.985, 0.98], [1.03, 1.0], [1.03, 1.09], [0.92, 1.09]], GOLD);
  part([[0.92, 1.09], [0.9, BOAT.deck]], WOOD, { outline: false });
  part([[0.915, BOAT.deck], [0, BOAT.deck + 0.02]], 0, { outline: false, colorFn: (x, y, z) => (Math.floor((z + 40) / 0.42) % 2 ? WOODL : mix(WOODL, WOOD, 0.3)) });
  // round her sides: four gold-rimmed windows on each
  for (const sd of [-1, 1]) for (const x of [-3.2, -1.1, 1.0, 3.1]) {
    const k = x / L, z = B * Math.sqrt(1 - Math.abs(k) ** (2 / 0.92)) ** 0.8, a = Math.atan2(k * 0.55, 1);
    for (const [r, n, c, off, glow] of [[0.175, 9, GOLD, 0.035, 0], [0.12, 8, 0xffd27a, 0.045, 0.8]]) b.add(new THREE.CircleGeometry(r, n), c, { x: x + Math.sin(a) * off, y: 0.7 + sheer(k), z: sd * (z + Math.cos(a) * off), ry: sd > 0 ? a : Math.PI - a, glow, outline: false });
  }
}

/** the stall: four posts, the striped awning with its scallops, the counter and the shelf, and what is for sale */
function stall(b) {
  const [x0, x1] = BOAT.stall, D = BOAT.deck, R = BOAT.roof, N = 11, w = (x1 - x0 + 0.7) / N, X = x0 - 0.35, mid = (x0 + x1) / 2;
  for (const x of [x0, x1]) for (const z of [-1.45, 1.75]) b.cyl(0.055, 0.065, (z < 0 ? 2.85 : 2.75) - D, z < 0 ? WOOD : WOODL, { x, y: (D + (z < 0 ? 2.85 : 2.75)) / 2, z, seg: 7 });
  for (let i = 0; i < N; i++) {
    const c = STRIPE[i % 2], a = X + i * w, prof = (v) => { const k = v * (R.length - 1), j = Math.min(R.length - 2, Math.floor(k)); return [lerp(R[j][0], R[j + 1][0], k - j), lerp(R[j][1], R[j + 1][1], k - j)]; };
    b.add(sheet(1, 4, (u, v) => { const [z, y] = prof(1 - v); return [a + u * w, y + 0.03, z]; }), c, {});
    b.add(sheet(1, 4, (u, v) => { const [z, y] = prof(1 - v); return [a + u * w, y, z]; }, true), mix(c, 0x3a1c20, 0.3), { outline: false });
    // a scallop hangs from either edge
    for (const [z, y, s] of [[R.at(-1)[0], R.at(-1)[1] + 0.03, 1], [R[0][0], R[0][1] + 0.03, -1]]) for (const back of [false, true]) {
      const g = new THREE.CircleGeometry(w / 2, 5, Math.PI, Math.PI); g.scale(1, 1.15, 1); if (back) g.rotateY(Math.PI);
      b.add(g, back ? mix(c, 0x3a1c20, 0.3) : c, { x: a + w / 2, y, z: z + (back ? -0.004 : 0.004) * s, ry: s < 0 ? Math.PI : 0, outline: false });
    }
  }
  // the counter, plum cloth with a gold hem; the shelf at the back
  b.box(x1 - x0 - 0.5, 0.86, 0.62, PLUM, { x: mid, y: D + 0.43, z: 1.32 });
  b.box(x1 - x0 - 0.52, 0.07, 0.65, GOLD, { x: mid, y: D + 0.12, z: 1.32, outline: false });
  b.box(x1 - x0 - 0.3, 0.09, 0.84, WOODL, { x: mid, y: D + 0.91, z: 1.34 });
  for (const [k, c] of [[-1.7, GOLD], [-0.55, CORAL], [0.6, AQUA], [1.7, GOLD]]) b.add(new THREE.CircleGeometry(0.15, 10), c, { x: mid + k, y: D + 0.5, z: 1.636, outline: false });
  for (const y of [D + 0.55, D + 1.25]) b.box(x1 - x0 - 0.2, 0.06, 0.46, WOOD, { x: mid, y, z: -1.25 });
  b.box(x1 - x0 - 0.2, 1.75, 0.05, mix(TEAL, 0x14333c, 0.45), { x: mid, y: D + 0.9, z: -1.5, outline: false });
  const T = D + 0.955, jar = (x, y, z, r, h, c, lid) => { b.lathe([[r, 0], [r * 1.12, h * 0.55], [r * 0.66, h]], c, { x, y, z, seg: 7, outline: z > 0 }); b.cone(r * 0.85, h * 0.2, lid, { x, y: y + h * 1.08, z, seg: 6, outline: false }); };
  // on the counter: THE spoon on its cushion; a round plush cat, jars of sweets, a pile of hats
  b.sphere(0.3, CORAL, { x: mid + 0.12, y: T + 0.055, z: 1.4, sy: 0.26, sz: 0.72, ws: 8, hs: 4 });
  b.cyl(0.018, 0.024, 0.3, GOLD, { x: mid + 0.02, y: T + 0.18, z: 1.42, rz: -1.15, seg: 6, outline: false }); b.sphere(0.075, GOLD, { x: mid + 0.24, y: T + 0.25, z: 1.42, sx: 1.3, sy: 0.55, sz: 0.9, rz: 0.4, ws: 7, hs: 4, glow: 0.25 });
  jar(mid - 1.0, T, 1.38, 0.13, 0.34, AQUA, GOLD); jar(mid - 1.36, T, 1.28, 0.11, 0.27, CORAL, CREAM); jar(mid - 0.68, T, 1.26, 0.1, 0.25, 0xffd98a, PLUM);
  for (const [i, c] of [TEAL, 0xb9553f, 0x2b2238].entries()) b.cyl(0.13, 0.15, 0.1, c, { x: mid + 1.05, y: T + 0.06 + i * 0.1, z: 1.36, seg: 8, rz: (i - 1) * 0.08 });
  b.sphere(0.17, 0xf5a050, { x: mid + 1.62, y: T + 0.16, z: 1.34, sy: 0.92, ws: 8, hs: 6 }); for (const s of [-1, 1]) b.cone(0.055, 0.1, 0xf5a050, { x: mid + 1.62 + s * 0.09, y: T + 0.33, z: 1.34, rz: -s * 0.3, seg: 5 });
  for (const s of [-1, 1]) b.sphere(0.018, 0x2a1a12, { x: mid + 1.62 + s * 0.06, y: T + 0.19, z: 1.5, ws: 5, hs: 4, outline: false });
  // on the shelf: whatever the isles had
  for (let i = 0; i < 7; i++) for (const [j, y] of [D + 0.58, D + 1.28].entries()) {
    const x = x0 + 0.42 + i * (x1 - x0 - 0.84) / 6, k = hash2(i, j, 5), c = [CORAL, AQUA, 0xffd98a, 0x9cc46a, 0xc9b6ec, CREAM][Math.floor(hash2(i, j, 9) * 6)], h = 0.2 + 0.2 * hash2(i, j, 2);
    if (k < 0.4) jar(x, y, -1.2, 0.09 + 0.03 * k, h, c, GOLD); else if (k < 0.7) b.box(0.34, h, 0.26, c, { x, y: y + h / 2, z: -1.2, ry: k - 0.5, outline: false }); else b.sphere(0.15, c, { x, y: y + 0.13, z: -1.2, ws: 6, hs: 4, outline: false });
  }
  // a paper lantern at the front corner toward her stern; at the other one hangs the bell
  const lx = x0 - 0.1;
  b.cyl(0.012, 0.012, 0.2, WOODD, { x: lx, y: 2.6, z: 1.86, seg: 4, outline: false }); b.sphere(0.17, 0xffb45a, { x: lx, y: 2.38, z: 1.86, sy: 1.15, ws: 7, hs: 5, glow: 0.9 }); b.cyl(0.07, 0.07, 0.05, WOODD, { x: lx, y: 2.57, z: 1.86, seg: 7, outline: false });
  // the bell's arm
  const [bx, by, bz] = BOAT.bell; b.tube([[x1, by - 0.12, 1.75], [x1 + 0.1, by + 0.07, 1.74], [bx, by + 0.05, bz]], 0.028, WOODD, { tseg: 4, rs: 4 });
}

function rest(b) {
  const D = BOAT.deck, [mx, top] = BOAT.mast, crate = (x, y, z, s, ry, c = WOODL) => { b.box(s, s * 0.86, s, c, { x, y: y + s * 0.43, z, ry }); for (const k of [-0.3, 0.3]) b.box(s * 1.03, s * 0.1, s * 1.03, mix(c, WOODD, 0.55), { x, y: y + s * (0.43 + k), z, ry, outline: false }); };
  // the mast with its ball, the boom and the striped sail furled along it
  b.cyl(0.075, 0.13, top - 0.12 - D, WOODL, { x: mx, y: (top - 0.12 + D) / 2, z: 0, seg: 8 }); b.sphere(0.13, GOLD, { x: mx, y: top - 0.13, z: 0, ws: 7, hs: 5 });
  const P = [[mx, 4.86, 0], [mx - 1.6, 4.86, 0.02], [mx - 3.4, 5.0, 0], [mx - 5.1, 5.18, 0]], sail = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(sail, 14, 0.17, 6, false), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 7) / 14, c = sail.getPointAt(k), f = 0.55 + 0.45 * Math.sin(Math.PI * k) ** 0.5 + (Math.floor(i / 7) % 2 ? 0.14 : 0); p.setXYZ(i, c.x + (p.getX(i) - c.x) * f, c.y + (p.getY(i) - c.y) * f * 1.15, c.z + (p.getZ(i) - c.z) * f); }
  g.computeVertexNormals(); b.add(g, 0, { colorFn: (x) => (Math.floor((x + 20) / 0.36) % 2 ? STRIPE[0] : 0xfff0d0) });
  b.cyl(0.05, 0.06, 5.5, WOOD, { x: mx - 2.5, y: 4.78, z: 0, rz: Math.PI / 2 - 0.06, seg: 6 });
  for (const s of [-1, 1]) b.tube([[mx, top - 0.35, 0], [mx + 0.2, 1.15, s * 2.28]], 0.017, 0x8a6a4a, { tseg: 1, rs: 3, outline: false });   // the shrouds
  for (const [a, m, z] of [[[mx, top - 0.28, 0], [mx + 1.78, 3.99, 0], [5.75, 2.12, 0]], [[mx - 5.2, 5.12, 0], [mx - 6.6, 3.28, 0], [-5.75 + 0.02, 1.85, 0]]]) b.tube([a, m[0] > z[0] ? m : [Math.max(m[0], -4.4), m[1], 0], z], 0.014, 0x8a6a4a, { tseg: 4, rs: 3, outline: false });   // the cords of the bunting
  // forward: crates, a barrel of brollies, a chest; aft: a barrel, a coil of rope, the tiller
  crate(3.35, D, -0.75, 0.86, 0.12); crate(3.3, D, 0.42, 0.7, -0.2, 0xb27d4c); crate(3.4, D + 0.74, -0.68, 0.56, 0.5, 0xd1a066);
  b.lathe([[0, 0], [0.24, 0], [0.31, 0.32], [0.25, 0.64], [0, 0.6]], WOOD, { x: 4.25, y: D + 0.02, z: 0.1, seg: 8 }); for (const y of [0.16, 0.48]) b.cyl(0.302, 0.302, 0.05, GOLD, { x: 4.25, y: D + y + 0.02, z: 0.1, seg: 8, open: true, outline: false });
  for (const [dx, dz, c, r] of [[-0.06, 0.06, TEAL, 0.24], [0.09, -0.05, CORAL, -0.28]]) { b.cyl(0.014, 0.014, 0.6, WOODD, { x: 4.25 + dx * 2, y: D + 0.85, z: 0.1 + dz, rz: -r, seg: 4, outline: false }); b.cone(0.085, 0.5, c, { x: 4.25 + dx * 3.1, y: D + 1.05, z: 0.1 + dz, rz: -r + Math.PI, seg: 7 }); }
  b.lathe([[0, 0], [0.26, 0], [0.33, 0.35], [0.27, 0.7], [0, 0.7]], WOODL, { x: -4.55, y: D + 0.02, z: -0.75, seg: 7 }); b.cyl(0.322, 0.322, 0.06, GOLD, { x: -4.55, y: D + 0.37, z: -0.75, seg: 7, open: true, outline: false });
  for (const [i, r] of [0.3, 0.26].entries()) b.torus(r, 0.075, 0xd8c08e, { x: -4.5, y: D + 0.08 + i * 0.12, z: 0.7, rx: Math.PI / 2, ts: 8, rs: 4, outline: i === 0 });
  b.tube([[-5.75, 1.0, 0], [-5.5, 1.75, 0], [-4.7, 1.9, 0]], 0.055, WOODD, { tseg: 4, rs: 4 }); b.box(0.5, 1.5, 0.1, WOODD, { x: -6.15, y: 0.35, z: 0 });
  // the cleat her line goes to, on the pier's side
  b.cyl(0.06, 0.06, 0.2, WOODD, { ...CLEAT_AT, seg: 6, outline: false });
}
const CLEAT_AT = { x: 1.9, y: 1.24, z: 2.28 };
export const CLEAT = [CLEAT_AT.x, CLEAT_AT.y, CLEAT_AT.z];

export const bazaarBoat = inSteps(function* () {   // (S-087b: in pieces, js/bazaar-mod.js standIns)
  const b = new GB();
  for (const part of [hull, stall, rest]) { part(b); yield; }
  const [sx, sy, sw, sh] = BOAT.sign;
  b.box(sw + 0.18, sh + 0.16, 0.12, WOODD, { x: sx, y: sy, z: 0 });
  for (const x of [-1.9, 1.9]) b.cyl(0.05, 0.05, 0.5, WOODD, { x: sx + x, y: 3.3, z: 0, seg: 6, outline: false });
  const pos = [], uv = [];
  for (const s of [1, -1]) { const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [[sx + s * u * sw / 2, sy + v * sh / 2, s * 0.066], [(u + 1) / 2, (v + 1) / 2]]); for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...c[k][0]); uv.push(...c[k][1]); } }
  const sign = new THREE.BufferGeometry(); sign.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sign.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sign.computeVertexNormals(); sign.computeBoundingSphere();
  const q = new GB(), brass = { colorFn: (x, y, z, nx, ny) => mix(0xa86a1c, 0xffd66a, ny * 0.35 + 0.55 + nx * 0.2) };
  q.lathe([[0.0, -0.02], [0.075, -0.05], [0.1, -0.16], [0.125, -0.27], [0.18, -0.34], [0.165, -0.35], [0, -0.28]], 0, { seg: 9, ...brass }); q.torus(0.035, 0.012, 0xa86a1c, { y: 0.0, ts: 6, rs: 3, outline: false }); q.sphere(0.045, WOODD, { y: -0.37, ws: 7, hs: 5, outline: false }); q.tube([[0, -0.4, 0], [0.01, -0.55, 0], [0, -0.7, 0]], 0.012, 0xb9553f, { tseg: 3, rs: 4, outline: false });
  yield;
  const body = yield* b.buildSteps(), bell = q.build(), flags = flagList();
  return { body, sign, bell, tris: (body.geo.attributes.position.count + sign.attributes.position.count + bell.geo.attributes.position.count) / 3 + flagTris(flags) };
});

/** the board: his own hand, in a hurry → a canvas */
export function signPaint() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const x = c.getContext('2d'); if (!x) return null;
  x.fillStyle = '#fff0d8'; x.fillRect(0, 0, 1024, 256);
  x.strokeStyle = 'rgba(160,110,60,0.22)'; x.lineWidth = 3; for (const y of [66, 130, 194]) { x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(300, y + 5, 700, y - 6, 1024, y + 2); x.stroke(); }   // the boards
  x.strokeStyle = '#b9553f'; x.lineWidth = 9; x.lineJoin = 'round'; x.beginPath(); x.moveTo(16, 18); x.bezierCurveTo(350, 11, 700, 22, 1009, 15); x.bezierCurveTo(1004, 90, 1013, 170, 1007, 240); x.bezierCurveTo(700, 246, 300, 236, 17, 241); x.bezierCurveTo(21, 170, 12, 90, 16, 18); x.stroke();
  const font = (n) => `700 ${n}px 'Fredoka', 'Nunito', ui-rounded, system-ui, sans-serif`;
  /** each letter a little off the line, as a paw paints */
  const line = (s, y, size, cols, seed) => {
    x.font = font(size); x.textAlign = 'left'; x.textBaseline = 'middle';
    let at = 512 - [...s].reduce((n, ch) => n + x.measureText(ch).width, 0) / 2;
    [...s].forEach((ch, i) => { const w = x.measureText(ch).width, k = hash2(i, seed, 3) - 0.5; x.save(); x.translate(at + w / 2, y + k * 9); x.rotate(k * 0.14); x.lineWidth = 7; x.strokeStyle = 'rgba(255,248,230,0.9)'; x.strokeText(ch, -w / 2, 0); x.fillStyle = cols(i, s); x.fillText(ch, -w / 2, 0); x.restore(); at += w; });
  };
  line('Kinako\'s Floating Bazaar', 94, 78, (i, s) => (i < s.indexOf('Floating') ? '#6b4a8c' : i < s.indexOf('Bazaar') ? '#24857e' : '#6b4a8c'), 1);
  line('— limited edition!! —', 186, 60, (i, s) => (s[i] === '—' ? '#e2a62c' : '#c8452f'), 7);
  for (const [px, py] of [[74, 190], [950, 190]]) { x.fillStyle = '#e2a62c'; x.beginPath(); for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 12 : 27; x[i ? 'lineTo' : 'moveTo'](px + Math.cos(a) * r, py + Math.sin(a) * r); } x.fill(); }
  return c;
}

// ------------------------------------------------------------------ the bunting
/** the big flag at the masthead: its length, height, pieces along it */
const BIG = { l: 2.3, h: 1.05, n: 8 };
/** → [{ p: [x, y, z] (where its upper edge hangs), dir: [x, z] (along its line), w, h, c, i }] of the two strings, from the masthead to the bow and from the boom's end to the stern, clear of the board; the masthead's own is the last, { big } */
export function flagList() {
  const [mx, top] = BOAT.mast, out = [], cols = [...STRIPE, TEAL, CREAM, PLUM, CORAL];
  for (const [a, b, n, sag] of [[[mx, top - 0.28, 0], [5.75, 2.12, 0], 9, 0.42], [[mx - 5.2, 5.12, 0], [-5.75, 1.85, 0], 6, 0.2]]) for (let i = 0; i < n; i++) {
    const k = (i + 0.7) / (n + 0.4), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    out.push({ p: [lerp(a[0], b[0], k), lerp(a[1], b[1], k) - sag * Math.sin(Math.PI * k), 0], dir: [(b[0] - a[0]) / l, (b[1] - a[1]) / l - sag * Math.PI * Math.cos(Math.PI * k) / l], w: 0.42, h: 0.46, c: cols[out.length % cols.length], i: out.length });
  }
  return [...out, { big: true, p: [mx, top - 0.34, 0] }];
}
const flagTris = (L) => (L.length - 1) * 2 + BIG.n * 4;
/** seen from both sides (the material's); three corners and a fold to each small flag, the big one in rows of three */
export function flagGeo(L) {
  const pos = [], col = [], idx = [], put = (c) => { c1.set(c); pos.push(0, 0, 0); col.push(c1.r, c1.g, c1.b); };
  for (const f of L) {
    const o = pos.length / 3;
    if (f.big) {
      for (let j = 0; j < BIG.n; j++) { const c = STRIPE[(j >> 1) % 2]; for (let k = 0; k < 6; k++) put(c); const q = o + j * 6; idx.push(q, q + 1, q + 4, q, q + 4, q + 3, q + 1, q + 2, q + 5, q + 1, q + 5, q + 4); }
    } else { for (let k = 0; k < 4; k++) put(f.c); idx.push(o, o + 3, o + 1, o + 1, o + 3, o + 2); }   // (left, middle, right of its edge, and the tip)
  }
  const g = new THREE.BufferGeometry(), n = pos.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * 3).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4.4, 0), 7.5);
  waveFlags(g, L, 0, 0);
  return g;
}
/** the flags at t s; snap (0-1): how hard the wind cracks them, with the bell. calm: half as far, at half the pace */
export function waveFlags(g, L, t, snap = 0, calm = false) {
  const p = g.attributes.position, T = t * (calm ? 2.2 : 4.6), A = (calm ? 0.5 : 1) * (0.6 + 1.1 * snap);
  let o = 0;
  for (const f of L) {
    const [x, y, z] = f.p;
    if (f.big) {
      const at = (s, v) => { const u = s * BIG.l, a = A * 0.2 * s ** 0.7; return [x - 0.06 - u * (1 - 0.05 * snap), y - v * BIG.h * (1 - 0.34 * s) - 0.3 * s * (1 - snap * 0.6) + a * 0.35 * Math.sin(T * 1.7 - s * 6 + 1) - 0.17 * BIG.h * s, z + a * 1.6 * Math.sin(T * 1.55 - s * 7.5 + v * 0.8)]; };
      for (let j = 0; j < BIG.n; j++) for (const s of [j, j + 1]) for (const v of [0, 0.5, 1]) p.setXYZ(o++, ...at(s / BIG.n, v));
    } else {
      const s = A * 0.36 * Math.sin(T + f.i * 0.9) + A * 0.18 * Math.sin(T * 2.3 + f.i * 2.1), [dx, dy] = f.dir;
      p.setXYZ(o++, x - dx * f.w / 2, y - dy * f.w / 2, z); p.setXYZ(o++, x, y - 0.01, z + s * 0.03); p.setXYZ(o++, x + dx * f.w / 2, y + dy * f.w / 2, z); p.setXYZ(o++, x + 0.04 * Math.sin(T * 0.8 + f.i), y - f.h * Math.cos(s), z + f.h * Math.sin(s));
    }
  }
  p.needsUpdate = true;
}
