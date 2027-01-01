// Puddle's Grotto (S-077; docs/roadmap/bible/atlas-home.md#puddles-grotto, ART BRIEF `grotto_kit`): the pieces of
// js/realms/interiors/puddles_grotto.js, built in code and drawn by the interior kit (js/props-interior.js addPieces), its cave the
// dungeons' own walls and arches in blue-grey. Each has a commented `models` slot (int_<name>) in assets/manifest.js.
//   bud_curtain   half of the curtain of sleeping glowbuds in a doorway (`:l`, `:r`; its origin the doorway's middle): strings of closed pale buds
//                 from the arch; poseBud gathers each half at its jamb and lets it shine
//   shy_stone     a stepping stone like a cushion, as wide as its tile, moss at its corners: side by side they leave no water one could stand on. Its
//                 top at the floor's height, a sleepy face carved in it (seen upright from the north)
//   lily_pad      Puddle's pad as it lies where it drifted to: 0.4 m, a notch where he sits, a pink flower
//   mushroom_stool   what he sits on without it, 0.4 m
//   treasure_box  his: a pebble that shines, a beetle wing, a very small spoon
//   bucket_rope   the way up: a bucket on a rope out of the well's shaft, and the daylight that comes down it
//  the dressing, merged: glowcaps (his secret garden, cast.md#puddle), cave_fern, pond_pads (three on the water, one with a bud)
import * as THREE from 'three';
import { addPieces, parts, mix, KIT } from './props-interior.js';

const G = { pad: 0x3f8f5a, padLight: 0x6aae3a, pink: 0xf7b6c8, bud: 0xf6f3d8, vine: 0x5d8a4a, stone: 0x7f92a4, stoneDark: 0x55677a, cap: 0xc9785a, cream: 0xf4e8cf, glow: 0x2fc4ae, line: 0x33404e, warm: 0xffb84a, day: 0xfff4d6 };
const TAU = Math.PI * 2, FLAT = -Math.PI / 2, plain = { outline: false };
/** a deterministic 0-1 of an integer */
const rnd = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** a lily pad of radius r with its notch toward +z (`turn`: rad), its rim a little up */
function pad(b, r, c, o = {}) {
  const g = new THREE.CylinderGeometry(r, r * 0.94, r * 0.09, 14, 1, false, 0.24, TAU - 0.48);
  b.add(g, 0, { ...o, colorFn: (x, y, z) => mix(c, G.padLight, Math.min(1, Math.hypot(x - (o.x || 0), z - (o.z || 0)) / r * 0.55)) });
  for (let i = 0; i < 5; i++) { const a = 0.75 + i * 1.18 + (o.ry || 0); b.box(r * 0.03, r * 0.02, r * 0.7, mix(c, 0xd8f0a0, 0.45), { x: (o.x || 0) + Math.sin(a) * r * 0.45, y: (o.y || 0) + r * 0.05, z: (o.z || 0) + Math.cos(a) * r * 0.45, ry: a, ...plain }); }
}
/** the painted mesh `name` of kit_grotto; its ink goes with it when the dressing is merged (js/props-interior.js merged) */
function painted(b, name, matrix) {
  if (!b.painted(name, matrix)) return false;
  b.parts.at(-1).userData.ink = b.ol.at(-1);
  return true;
}
/** a water lily of radius r at (x, y, z) */
function flower(b, r, x, y, z, o = {}) {
  const k = r * (o.big || 1.25);   // (the painted lily: its petals reach as far out as the shapes below, or further)
  if (painted(b, 'lily_flower', new THREE.Matrix4().makeRotationY(o.turn || 0).scale(new THREE.Vector3(k, k, k)).setPosition(x, y + r * 0.2, z))) return;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.ico(r * 0.62, i % 2 ? G.pink : mix(G.pink, 0xffffff, 0.35), { x: x + Math.sin(a) * r * 0.62, y: y + r * 0.35, z: z + Math.cos(a) * r * 0.62, sx: 0.62, sy: 0.9, sz: 0.5, ry: a, glow: o.glow || 0, outline: o.outline }); }
  b.ico(r * 0.34, 0xf2c94c, { x, y: y + r * 0.42, z, sy: 0.7, glow: 0.15, ...plain });
}

function budCurtain(P, half) {
  const o = parts(), b = o.prop, side = half === 'r' ? 1 : -1;
  if (b.painted(half === 'r' ? 'bud_curtain_r' : 'bud_curtain_l')) return o;
  for (let i = 0; i < 4; i++) {
    const x = side * (0.12 + i * 0.235), top = 2.56 - 0.62 * (1 - Math.sqrt(Math.max(0, 1 - x * x))), foot = 0.2 + rnd(i * 7 + side) * 0.28, z = (i % 2 ? 0.07 : -0.07);
    const sway = 0.03 * (i % 2 ? 1 : -1), n = i % 2 ? 4 : 3;
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[x, top, z], [x + sway, (top + foot) / 2, z], [x, foot, z]].map((p) => new THREE.Vector3(...p))), 2, 0.018, 3, false), G.vine, plain);
    for (let k = 0; k < n; k++) {
      const y = top - 0.22 - ((top - foot - 0.22) * k) / (n - 1) + (i % 2 ? 0.1 : 0);
      b.ico(0.1, G.bud, { x: x + sway * 0.6, y, z, sy: 1.5, glow: 0.42 });                                       // a closed bud
      b.cyl(0.02, 0.085, 0.08, G.vine, { seg: 4, x: x + sway * 0.6, y: y + 0.13, z, open: true, ...plain });   // the leaf it hangs from
    }
  }
  return o;
}

function shyStone(P) {
  const o = parts(), b = o.prop, top = (x, y, z) => mix(G.stone, 0xb9c8d4, y > -0.02 ? 0.35 - Math.hypot(x, z) * 0.2 : 0);
  // (a round body pressed toward a square, |x|^8 + |z|^8 = r^8, its sixteen sides gathered at the corners, so that the long ones run straight)
  const ring = [[0.72, -0.62], [0.93, -0.3], [0.97, -0.1], [0.88, 0], [0.001, 0.012]], g = new THREE.LatheGeometry(ring.map((q) => new THREE.Vector2(...q)), 16), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const n = Math.floor(i / ring.length), a = (Math.floor(n / 4) * 90 + [0, 36, 45, 54][n % 4]) * TAU / 360, x = Math.sin(a), z = Math.cos(a), r = ring[i % ring.length][0] / Math.pow(x ** 8 + z ** 8, 1 / 8);
    p.setX(i, x * r); p.setZ(i, z * r);
  }
  g.computeVertexNormals();
  b.add(g, 0, { colorFn: (x, y, z) => (y < -0.28 ? G.stoneDark : top(x, y, z)) });
  // the face: two closed eyes and a small smile, cut in; it looks up at whoever comes from the north
  for (const s of [-1, 1]) {
    b.torus(0.12, 0.022, G.line, { rs: 3, ts: 7, arc: Math.PI, rx: FLAT, rz: Math.PI, x: s * 0.27, y: 0.012, z: 0.02, ...plain });
    b.disc(0.075, 0xd99a9a, { seg: 8, rx: FLAT, x: s * 0.45, y: 0.006, z: -0.16, ...plain });
  }
  b.torus(0.1, 0.02, G.line, { rs: 3, ts: 7, arc: Math.PI, rx: FLAT, rz: 0, x: 0, y: 0.012, z: -0.14, ...plain });
  // moss at the corners: where four stones meet it closes the gap (each a little lower than the next, so that they do not flicker where they overlap)
  for (const [x, z, r, y] of [[-1, 1, 0.25, 0], [1, -1, 0.24, -0.006], [1, 1, 0.22, -0.012], [-1, -1, 0.23, -0.018]]) b.lathe([[r, -0.07], [r * 0.8, -0.02], [0.001, 0.008]], mix(KIT.petal, G.stoneDark, -y * 12), { seg: 8, x: x * 0.88, y, z: z * 0.88, ry: r * 9, ...plain });
  return o;
}

function lilyPad() {
  const o = parts(), b = o.prop;
  pad(b, 0.2, G.pad, { y: 0.03 });
  flower(b, 0.062, -0.1, 0.04, -0.07, { glow: 0.12, big: 1.65 });
  return o;
}

function mushroomStool() {
  const o = parts(), b = o.prop;
  if (b.painted('int_mushroom_stool')) return o;
  b.lathe([[0.1, 0], [0.066, 0.08], [0.055, 0.22], [0.08, 0.32]], G.cream, { seg: 8 });
  b.lathe([[0.001, 0.29], [0.17, 0.28], [0.19, 0.32], [0.15, 0.375], [0.09, 0.4], [0.001, 0.4]], G.cap, { seg: 12 });
  for (const [a, r, s] of [[0.4, 0.15, 0.03], [1.9, 0.16, 0.024], [3.3, 0.145, 0.032], [4.7, 0.16, 0.024], [5.6, 0.14, 0.02]]) b.ico(s, G.cream, { x: Math.sin(a) * r, y: 0.372, z: Math.cos(a) * r, sy: 0.45, ...plain });
  // two little ones at its foot, and his lamp: a glowcap
  for (const [x, y, z, r] of [[-0.24, 0.24, 0.1, 0.07]]) { b.cyl(0.014, 0.022, y, 0xe6f0e0, { seg: 5, x, y: y / 2, z, glow: 0.3, ...plain }); b.lathe([[r, y - r * 0.12], [r * 0.86, y + r * 0.4], [r * 0.4, y + r * 0.72], [0.001, y + r * 0.78]], G.warm, { x, z, seg: 8, glow: 0.6 }); }
  for (const [x, z, h] of [[0.2, 0.1, 0.12], [0.13, 0.2, 0.08]]) { b.cyl(0.02, 0.03, h, G.cream, { seg: 5, x, y: h / 2, z, ...plain }); b.ico(0.055, G.cap, { x, y: h, z, sy: 0.6 }); }
  return o;
}

function treasureBox(P) {
  const o = parts(), b = o.prop, w = 0.46, d = 0.3, h = 0.2;
  if (b.painted('int_treasure_box')) return o;
  b.box(w, 0.03, d, KIT.woodDark, { y: 0.015 });
  for (const s of [-1, 1]) { b.box(0.03, h, d, KIT.wood, { x: s * (w / 2 - 0.015), y: h / 2 }); b.box(w, h, 0.03, KIT.wood, { y: h / 2, z: s * (d / 2 - 0.015) }); }
  b.box(w + 0.03, 0.04, d + 0.03, KIT.woodDark, { y: h + 0.1, z: -d / 2 - 0.02, rx: -1.15 });   // the lid, open
  b.box(0.06, 0.07, 0.02, KIT.brass, { y: h - 0.04, z: d / 2 + 0.01, ...plain });
  b.box(w - 0.06, 0.02, d - 0.06, 0x6a4a7a, { y: 0.11, ...plain });                              // a bit of cloth
  b.ico(0.06, 0xbff6ff, { x: -0.11, y: 0.165, z: 0.02, sy: 0.75, glow: 0.45, ...plain });         // one shiny pebble
  b.ico(0.075, 0x4f9c8a, { x: 0.05, y: 0.15, z: -0.02, sx: 0.6, sy: 0.16, sz: 1.25, ry: 0.7, glow: 0.12, ...plain });   // a beetle wing
  b.box(0.018, 0.012, 0.13, 0xd8dde2, { x: 0.15, y: 0.175, z: 0.03, rx: 0.25, ry: -0.4, ...plain });   // and a very small spoon
  b.ico(0.028, 0xd8dde2, { x: 0.122, y: 0.195, z: 0.1, sy: 0.4, ...plain });
  return o;
}

function bucketRope() {
  const o = parts(), b = o.prop, lit = (y) => Math.max(0, Math.min(1, (y - 2.2) / 2.6));
  if (b.painted('int_bucket_rope')) { o.lamp.painted('int_bucket_rope_light'); return o; }   // (the daylight in the shaft is a lamp's glass: the dark does not grey it)
  b.cyl(0.03, 0.03, 3.9, 0xd8c49a, { seg: 5, y: 2.95 });
  b.torus(0.05, 0.03, 0xc2a878, { rs: 4, ts: 8, y: 1.24, rx: Math.PI / 2, ...plain });
  b.lathe([[0.001, 0.52], [0.2, 0.52], [0.26, 0.92], [0.22, 0.92], [0.18, 0.6], [0.001, 0.6]], 0x9a6438, { seg: 10 });
  for (const y of [0.6, 0.86]) b.torus(0.225 + (y - 0.6) * 0.12, 0.016, 0x5a3a24, { rs: 3, ts: 12, y, rx: Math.PI / 2, ...plain });
  b.torus(0.24, 0.014, 0x5b5e66, { rs: 3, ts: 8, arc: Math.PI, y: 0.92, ...plain });
  b.lathe([[0.62, 4.98], [0.66, 4.3], [0.72, 4.05]], 0, { seg: 14, colorFn: (x, y) => mix(G.stoneDark, G.day, lit(y) * 0.8), glowFn: (x, y) => 0.5 * lit(y), ...plain });   // the foot of the well's shaft
  b.disc(0.62, G.day, { seg: 16, rx: Math.PI / 2, y: 4.96, glow: 0.8, ...plain });
  for (const [x, z, s] of [[0.42, 0.3, 0.13], [-0.46, 0.16, 0.1], [0.3, -0.4, 0.09]]) b.ico(s, G.stone, { x, y: s * 0.4, z, sy: 0.6, jitter: 0.2, seed: s * 100 });
  return o;
}

function glowcaps() {
  const o = parts(), b = o.prop;
  if (painted(b, 'grotto_glowcaps')) return o;
  for (const [x, z, h, r] of [[0, 0, 0.3, 0.12], [0.17, 0.08, 0.19, 0.085], [-0.13, 0.14, 0.15, 0.075], [0.04, -0.17, 0.12, 0.06]]) {
    b.cyl(r * 0.22, r * 0.34, h, 0xe6f0e0, { seg: 5, x, y: h / 2, z, glow: 0.12, ...plain });
    b.lathe([[r, h - r * 0.12], [r * 0.86, h + r * 0.4], [r * 0.4, h + r * 0.72], [0.001, h + r * 0.78]], 0, { x, z, seg: 8, colorFn: (px, y) => mix(G.glow, 0xffffff, Math.max(0, (y - h) / r) * 0.2), glow: 0.5 });
    b.disc(r * 0.94, G.glow, { seg: 8, rx: Math.PI / 2, x, y: h - r * 0.1, z, glow: 0.7, ...plain });
  }
  return o;
}
function caveFern() {
  const o = parts(), b = o.prop;
  if (painted(b, 'cave_fern')) return o;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3, l = 0.34 + rnd(i) * 0.16, c = i % 2 ? 0x5d9a5a : 0x4a8456;
    const g = new THREE.PlaneGeometry(0.13, 1, 2, 4), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const t = p.getY(k) + 0.5, w = Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) * (0.55 + 0.45 * (Math.round(t * 4) % 2)); p.setXYZ(k, p.getX(k) * w, Math.sin(t * 2.1) * l * 0.95, t * l - Math.abs(p.getX(k)) * 0.35); }
    g.computeVertexNormals();
    b.add(g, c, { ry: a, ...plain });
    const back = g.clone(); back.scale(-1, 1, 1);   // (its other side)
    b.add(back, mix(c, 0x20402a, 0.25), { ry: a, ...plain });
  }
  return o;
}
function pondPads() {
  const o = parts(), b = o.prop;
  pad(b, 0.52, G.pad, { x: -0.2, z: 0.15, y: 0, ry: 0.8 }); pad(b, 0.34, mix(G.pad, G.padLight, 0.5), { x: 0.48, z: -0.3, y: 0, ry: 2.6 }); pad(b, 0.24, G.padLight, { x: 0.42, z: 0.5, y: 0, ry: 4.4 });
  flower(b, 0.13, -0.32, 0.03, 0.02);
  return o;
}

const _a = new THREE.Color(), _b = new THREE.Color();
/** the curtain opened by e (0-1): each half's strings gather at the jamb on their side, a little higher, and shine */
function gather(sl, e, pos, scale) {
  const p = sl.p, side = sl.piece.endsWith(':r') ? 1 : -1, kx = 1 - 0.76 * e;
  pos.x += Math.cos(p.rot || 0) * side * (1 - kx); pos.z -= Math.sin(p.rot || 0) * side * (1 - kx); pos.y += 0.15 * e;
  scale.set(kx, 1 - 0.06 * e, 1);
  if (sl.mesh.instanceColor) { sl.mesh.setColorAt(sl.i, _a.setHex(0x8f948c).lerp(_b.setHex(0xffffff), e)); sl.mesh.instanceColor.needsUpdate = true; }
}
/** how far a shy stone is down while it hides (m), and it risen by k (0-1): up through the water with a little too much swing */
export const STONE_DOWN = 0.95;
function rise(sl, k, pos) { pos.set(sl.p.x, sl.p.y - STONE_DOWN * (1 - k - Math.sin(k * Math.PI) * 0.12), sl.p.z); }

export const GROTTO_PIECES = {
  bud_curtain: { size: [2, 2.6, 0.4], tris: 900, occ: true, build: budCurtain, open: gather },
  shy_stone: { size: [2.26, 0.65, 2.26], tris: 410, occ: false, build: shyStone, rise },
  lily_pad: { size: [0.4, 0.12, 0.4], tris: 320, occ: false, build: lilyPad },
  mushroom_stool: { size: [0.55, 0.42, 0.55], tris: 420, occ: false, build: mushroomStool },
  treasure_box: { size: [0.5, 0.42, 0.5], tris: 220, occ: false, build: treasureBox },
  bucket_rope: { size: [1.5, 5, 1.5], tris: 560, occ: true, build: bucketRope },
};
/** … and its dressing, merged with it: no draw call of their own, no GLB slot */
export const GROTTO_DRESS = {
  glowcaps: { size: [0.5, 0.42, 0.5], tris: 310, occ: false, build: glowcaps },
  cave_fern: { size: [1, 0.5, 1], tris: 200, occ: false, build: caveFern },
  pond_pads: { size: [1.6, 0.2, 1.6], tris: 490, occ: false, build: pondPads },
};
addPieces(GROTTO_PIECES);
addPieces(GROTTO_DRESS);
