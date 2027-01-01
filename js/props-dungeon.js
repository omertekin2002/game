// The dungeons' own pieces (S-060; docs/roadmap/bible/dungeons.md#entities, #d1), added to the interior kit as js/props-interior-home.js
// adds a house's. Code-built, each with a commented `models` slot (int_<name>) in assets/manifest.js:
//   bridge_root, bridge_stub   a hidden bridge: a 2 m tile of root planks along its +z (the tiles of a run join up), and the two
//                 root ends that wait on each bank from the start, +z over the pit: something grows here
//   pitplate      a round grate over a shallow dark pit, flush with the floor: a boss's (S-061a), Pip walks over it
//   heartwood     the glowing knot of Under the Roots' last room: two roots curling up and over into a heart, a third up the
//                 middle, a soft spiral where they meet; its veins are on the kit's `pulse` material (2.5 s)
//   root_lift     the way up: a round woven platform on two roots in a shaft that is lit from above
//   root_stair    the way in, seen from inside: steps up into a lit shaft in the outer half of an X tile (`steps`: a wall to Pip), +z the room
//  S-060b, the shared pieces of the annexes (dungeons.md#depth-common): a hatch is the Nook's stair well (nook_stairwell) under a
//   sealed_hatch  a root lid 2 m square, its origin the hinge at its back edge: js/dungeon-mod.js tips it up when it opens
//   stair_up      the other end: steps up into a shaft lit from above, +z the side they start from
//   oil_pipe      a metre of flat brass pipe along the floor (its +z), from a lantern to what it opens
//  S-067, two roots of Under the Roots a light of Wenna's runs along (ROOTS, js/dungeon-roots.js), part of the dressing (`dress.roots` in the data), so
//   they have no GLB slot: their line is the light's. Both in the frame of the thing they belong to, +x east and +z south whatever way that faces
//   spark_root    comes down out of the dark behind the Lantern's chest and lies over its lid
//   spiral_root   leaves the heartwood's foot along the floor and goes out through a hole in the chamber's east wall, a spiral carved over it
//  S-093, for every dungeon (LOOSE_PIECES):
//   wall_low      a wall tile a metre high that stands in the middle of a room (`low` in the data); `wall_low:E` …, one that goes on on that side (lowPiece)
//   lantern_post  a crooked driftwood post under a wall-lantern whose tile has no wall beside it, in that lantern's own frame (its bracket's foot at z = 0)
//   floor_roots   roots across a floor tile (`rough`): no block slides over them; part of the dressing
//  S-093b, the Hollows' second stage (HOLLOW_PIECES):
//   reliquary     one of the four curved roots of the cage over a prize, a gold bud at its tip: its origin its foot on the pedestal, +z out of the cage; js/dungeon-mod.js
//                 folds all four back (CAGE)
//   page_stone    the standing stone a page of the Lamplighters' Book is pinned to (the page itself is js/letters-mod.js's), its face +z
//   jar_stone     a flat stone, JAR_Y high, for the jam jar with a note in it (js/mote-traces.js)
//   wick_wheel, wick_rim   Under the Roots' flip prop: a post with two oil pipes, and the brass hand wheel on it (its origin its hub)
import * as THREE from 'three';
import { KIT_TEX, KIT_TINT, addPieces, parts, mix, KIT } from './props-interior.js';
import { LOW_H } from './realms/dungeon-compile.js';
import { JAR_Y } from './realms/recipes/dungeon.js';   // (where the recipe puts the jar: the stone is as high)

const R = { bark: 0x5a3d2b, light: 0x8a5a3c, vein: 0xf29a2e, day: 0xffcf7a, moss: 0x6f8f3a, pit: 0x1e1610 };   // (vein: glowing it shows as #ffcf7a)
const plain = { outline: false };

/** a root through `pts`, from radius r0 to r1 */
function limb(b, pts, r0, r1, color, o = {}) {
  const path = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), tseg = o.tseg || 6, rs = o.rs || 5;
  const g = new THREE.TubeGeometry(path, tseg, 1, rs, false), pos = g.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i <= tseg; i++) {
    path.getPointAt(i / tseg, c);
    const r = r0 + (r1 - r0) * (i / tseg);
    for (let k = 0; k <= rs; k++) {
      const v = i * (rs + 1) + k;
      pos.setXYZ(v, c.x + (pos.getX(v) - c.x) * r, c.y + (pos.getY(v) - c.y) * r, c.z + (pos.getZ(v) - c.z) * r);
    }
  }
  b.add(g, color, o);
}

function bridgeRoot() {
  const o = parts(), b = o.prop;
  if (b.painted('int_bridge_root')) { b.painted('int_bridge_root_vein'); return o; }
  for (let i = 0; i < 4; i++) b.box(1.56 - (i % 2) * 0.1, 0.1, 0.44, i % 2 ? R.light : mix(R.light, R.bark, 0.45), { y: -0.03, z: -0.75 + i * 0.5, ry: (i % 2 ? 1 : -1) * 0.03 });
  for (const s of [-1, 1]) {
    limb(b, [[s * 0.82, 0.02, -1], [s * 0.88, 0.05, -0.35], [s * 0.78, 0.04, 0.35], [s * 0.82, 0.02, 1]], 0.12, 0.12, R.bark, { tseg: 5 });
    limb(b, [[s * 0.82, 0.13, -1], [s * 0.88, 0.16, -0.35], [s * 0.78, 0.15, 0.35], [s * 0.82, 0.13, 1]], 0.035, 0.035, R.vein, { tseg: 5, rs: 3, glow: 0.3, ...plain });   // the light that raised it
  }
  return o;
}
function bridgeStub() {
  const o = parts(), b = o.prop;
  if (b.painted('int_bridge_stub')) return o;
  for (const s of [-1, 1]) {
    limb(b, [[s * 0.95, -0.08, -0.7], [s * 0.86, 0.08, -0.25], [s * 0.82, 0.06, 0.12], [s * 0.74, 0.26, 0.42], [s * 0.6, 0.3, 0.3]], 0.13, 0.05, R.bark, { tseg: 6 });
    b.ico(0.09, KIT.lit, { x: s * 0.6, y: 0.32, z: 0.28, glow: 0.4, ...plain });   // a bud at its curled end
  }
  return o;
}
/** the radius of a pit-plate (creatures.md#boss-rollo) */
export const PIT_R = 1.2;
function pitplate(P) {
  const o = parts(), b = o.prop;
  if (b.painted('int_pitplate')) return o;
  b.disc(PIT_R - 0.06, R.pit, { seg: 16, rx: -Math.PI / 2, y: 0.014, ...plain });
  for (let i = -2; i <= 2; i++) { const x = i * 0.42, l = 2 * Math.sqrt((PIT_R - 0.1) ** 2 - x * x); b.box(0.09, 0.03, l, KIT.iron, { x, y: 0.03, ...plain }); }
  b.torus(PIT_R - 0.09, 0.1, P.rock, { rs: 4, ts: 16, rx: Math.PI / 2, y: 0.012, sz: 0.45, ...plain });
  return o;
}
/** the ART BRIEF's knot: 2.2 m tall, 1.8 m wide, its face +z. Each side root leaves the floor in the middle, swells out into its
 *  half of the heart and curls over the top, down into the spiral */
export function heartwoodParts() {
  const o = parts(), b = o.prop, bark = (x, y, z) => mix(R.bark, R.light, Math.max(0, Math.min(1, 0.15 + y * 0.28 + Math.max(0, z) * 0.7)));
  if (b.painted('int_heartwood')) { o.pulse.painted('int_heartwood_veins'); return o; }
  for (const s of [-1, 1]) {
    limb(b, [[s * 0.1, 0.12, 0.04 * s], [s * 0.34, 0.5, 0], [s * 0.64, 1.14, -0.02], [s * 0.62, 1.76, -0.02], [s * 0.28, 2.03, 0.08], [s * 0.1, 1.62, 0.3], [s * 0.1, 1.28, 0.34]], 0.3, 0.15, 0, { colorFn: bark });
    limb(o.pulse, [[s * 0.22, 0.3, 0.29], [s * 0.6, 1.04, 0.25], [s * 0.68, 1.68, 0.2], [s * 0.4, 2.05, 0.2]], 0.03, 0.022, R.vein, { tseg: 4, rs: 3, glow: 1 });
    b.ico(0.2, R.moss, { x: s * 0.45, y: 2.08, z: 0.02, sy: 0.62, sx: 1.35, ...plain });   // a cap of moss on each half
  }
  limb(b, [[0, 0, -0.06], [-0.07, 0.6, 0.04], [0.05, 1.15, 0.08], [0, 1.6, -0.05]], 0.3, 0.34, 0, { tseg: 4, rs: 3, colorFn: bark });
  const curl = [];
  for (let i = 0; i <= 7; i++) { const a = i * 1.1, r = 0.3 - i * 0.034; curl.push([Math.cos(a) * r, 1.05 + Math.sin(a) * r, 0.42 + i * 0.012]); }
  limb(o.pulse, curl, 0.045, 0.02, R.vein, { tseg: 7, rs: 3, glow: 1 });   // the soft spiral where they meet
  for (let i = 0; i < 7; i++) { const a = i / 3 - 1; b.cyl(0.045, 0, 0.26 + (i % 3) * 0.1, R.light, { seg: 3, open: true, x: a * 0.72, y: 0.78 - (i % 3) * 0.05 + a * a * 0.1, z: 0.24 - Math.abs(a) * 0.1, ...plain }); }
  return o;
}
function rootLift() {
  const o = parts(), b = o.prop;
  if (b.painted('int_root_lift')) { b.painted('int_root_lift_light'); return o; }
  const lit = (y) => Math.max(0, Math.min(1, (y - 0.6) / 2.4));
  b.quad(2, 3.2, 0, { y: 1.6, z: -0.94, colorFn: (x, y) => mix(R.pit, R.day, lit(y) * 0.6), glowFn: (x, y) => 0.55 * lit(y), ...plain });   // the shaft's back, its light from above
  b.cyl(0.86, 0.8, 0.12, R.light, { seg: 12, y: 0.06, z: -0.1 });
  b.torus(0.6, 0.05, R.bark, { rs: 3, ts: 12, rx: Math.PI / 2, y: 0.12, z: -0.1, ...plain });
  for (const s of [-1, 1]) limb(b, [[s * 0.72, 0.05, -0.3], [s * 0.78, 1, -0.42], [s * 0.68, 2, -0.38], [s * 0.74, 3.2, -0.5]], 0.09, 0.07, R.bark, { tseg: 6 });
  b.box(1.4, 0.07, 0.07, R.light, { y: 1.05, z: -0.42 });   // a rail to hold
  b.ico(0.13, KIT.lit, { x: 0, y: 2.35, z: -0.4, sy: 1.3, glow: 0.4, ...plain });   // a bud for a lamp, on its stalk
  b.box(0.03, 0.75, 0.03, R.bark, { y: 2.85, z: -0.4, ...plain });
  return o;
}
function rootStair() {
  const o = parts(), b = o.prop;
  if (b.painted('int_root_stair')) { b.painted('int_root_stair_light'); return o; }
  const n = 4, lit = (y) => Math.max(0, Math.min(1, (y - 0.5) / 2.3));
  for (let i = 0; i < n; i++) b.box(1.9, 0.27 * (i + 1), 0.24, mix(i % 2 ? R.light : mix(R.light, R.bark, 0.4), R.day, 0.12 + i * 0.12), { y: 0.135 * (i + 1), z: -0.12 - i * 0.24, glow: 0.05 * i });
  b.quad(2, 3.2, 0, { y: 1.6, z: -0.97, colorFn: (x, y) => mix(R.pit, R.day, lit(y) * 0.75), glowFn: (x, y) => 0.6 * lit(y), ...plain });   // the shaft, its light from above
  limb(b, [[-0.94, 0, 0.02], [-0.9, 1.05, -0.3], [-0.86, 1.9, -0.86]], 0.1, 0.07, R.bark, { tseg: 4, rs: 4 });   // a root for a rail, each side
  limb(b, [[0.94, 0, 0.02], [0.9, 1.05, -0.3], [0.86, 1.9, -0.86]], 0.1, 0.07, R.bark, { tseg: 4, rs: 4 });
  return o;
}

/** the tip of a hatch's lid (rad) and the height of the wheel's hub (m) */
export const LID_TIP = -1.45, HUB_Y = 0.7;
function sealedHatch() {
  const o = parts(), b = o.prop, C = 0x6f5a44;
  if (b.painted('int_sealed_hatch')) return o;
  for (let i = 0; i < 3; i++) b.box(0.62, 0.1, 1.96, i % 2 ? C : mix(C, R.bark, 0.35), { x: (i - 1) * 0.65, y: 0.07, z: 1 });
  limb(b, [[-0.98, 0.1, 0.5], [-0.2, 0.17, 0.85], [0.35, 0.16, 1.15], [0.98, 0.1, 1.5]], 0.09, 0.07, R.light, { tseg: 4, rs: 3, ...plain });   // the root that holds it shut
  return o;
}
function stairUp() {
  const o = parts(), b = o.prop;
  if (b.painted('int_stair_up')) { b.painted('int_stair_up_light'); return o; }
  const n = 6, run = 1.9 / n, lit = (y) => Math.max(0, Math.min(1, (y - 1.3) / 1.9));
  for (let i = 0; i < n; i++) b.box(1.62, 0.26 * (i + 1), run, mix(i % 2 ? R.light : mix(R.light, R.bark, 0.4), R.day, i * 0.035), { y: 0.13 * (i + 1), z: 0.95 - run * (i + 0.5) });
  b.quad(1.7, 1.7, 0, { y: 2.35, z: -0.96, colorFn: (x, y) => mix(R.pit, R.day, lit(y) * 0.7), glowFn: (x, y) => 0.6 * lit(y), ...plain });   // the shaft it climbs into
  for (const s of [-1, 1]) limb(b, [[s * 0.92, 0, 0.9], [s * 0.94, 0.9, 0.1], [s * 0.9, 1.9, -0.7], [s * 0.6, 3.1, -0.86]], 0.1, 0.08, R.bark, { tseg: 5, rs: 4 });
  limb(b, [[-0.6, 3.05, -0.86], [0, 3.2, -0.82], [0.6, 3.05, -0.86]], 0.09, 0.09, R.bark, { tseg: 3, rs: 4 });
  return o;
}
/** v: 'elbow' round a corner (from its +z arm to its +x one), 'riser' out of the wall at -x and down it (painted only) */
function oilPipe(P, v) {
  const o = parts(), b = o.prop;
  if (b.painted('int_oil_pipe' + (v ? '_' + v : ''))) return o;
  b.box(0.11, 0.035, 1, KIT.brass, { y: 0.018, ...plain });
  b.box(0.17, 0.05, 0.08, mix(KIT.brass, R.bark, 0.5), { y: 0.025, z: -0.46, ...plain });
  return o;
}
function wickWheel() {
  const o = parts(), b = o.prop;
  if (b.painted('int_wick_wheel')) return o;
  b.cyl(0.08, 0.13, HUB_Y - 0.04, R.bark, { seg: 4, open: true, y: (HUB_Y - 0.04) / 2, z: -0.1 });
  for (const s of [-1, 1]) limb(b, [[s * 0.06, HUB_Y - 0.06, -0.12], [s * 0.42, 0.5, -0.3], [s * 0.72, 0.62, -0.62], [s * 0.62, 1.15, -0.98]], 0.075, 0.075, KIT.brass, { tseg: 4, rs: 3 });   // two oil pipes, curling away into the wall
  return o;
}
function wickRim() {
  const o = parts(), b = o.prop;
  if (b.painted('int_wick_rim')) return o;
  b.torus(0.45, 0.055, KIT.brass, { rs: 3, ts: 10 });
  for (const a of [0, Math.PI / 2]) b.box(0.86, 0.07, 0.05, R.light, { rz: a + 0.4 });
  b.octa(0.11, R.day, { z: 0.05, glow: 0.35, ...plain });
  return o;
}

/** S-067: the roots a light runs along. pts: the root's line (m, in the piece's frame); r: how thick it is at its ends; light: the glow's
 *  radius, `over`: where it lies against the root's middle; tail: how much of the root it covers; head: its spark (m); lands: it stops there with a glow */
export const ROOTS = {
  spark_root: { pts: [[0.8, 4, 1.4], [0.7, 3.2, 1.28], [0.42, 2.6, 1.02], [0.02, 2.1, 0.86], [-0.22, 1.66, 0.7], [-0.12, 1.3, 0.46], [0, 1.08, 0.16]], r: [0.17, 0.06], light: 0.04, over: [0, 0.03, -0.12], tail: 0.35, head: 0.5, lands: true },
  spiral_root: { pts: [[0.3, 0.12, -0.25], [1.5, 0.05, -0.95], [2.85, 0.07, -1.6], [3.5, -0.2, -1.95], [5.4, -0.25, -2.7], [7.4, -0.2, -3.6], [8.5, -0.02, -3.98], [9.1, 0.26, -4]], r: [0.2, 0.14], light: 0.07, over: [0, 0.13, 0], tail: 0.45, head: 0.8 },
};
function sparkRoot(P) {
  // (its upper end is the void's own colour, and no ink: nothing closes a room above its walls, and the cut would show; as the hanging roots', props-interior.js)
  const o = parts(), Q = ROOTS.spark_root, up = (y) => Math.max(0, Math.min(1, (y - 2.2) / 1.5)), look = { colorFn: (x, y) => mix(R.light, P.dark, up(y)), glowFn: (x, y) => 0.6 * up(y), ...plain };
  if (o.prop.painted('spark_root')) return o;
  limb(o.prop, Q.pts, Q.r[0], Q.r[1], 0, { tseg: 12, ...look });
  limb(o.prop, [[1.02, 4, 1.5], [0.86, 3, 1.4], [0.75, 1.9, 1.22], [0.5, 1.45, 1.0], [0.56, 1.2, 0.86]], 0.08, 0.02, 0, { tseg: 7, rs: 4, ...look });
  return o;
}
function spiralRoot() {
  const o = parts(), b = o.prop, Q = ROOTS.spiral_root, [ex, , ez] = Q.pts.at(-1), wall = ex - 0.13;
  if (b.painted('spiral_root')) return o;
  limb(b, Q.pts, Q.r[0], Q.r[1], R.light, { tseg: 14 });
  b.disc(0.5, R.pit, { seg: 14, ry: -Math.PI / 2, x: wall, y: 0.22, z: ez, ...plain });   // out into the dark
  b.torus(0.5, 0.1, R.bark, { rs: 4, ts: 14, ry: Math.PI / 2, x: wall, y: 0.22, z: ez });
  const curl = [];
  for (let i = 0; i <= 12; i++) { const a = i * 0.95, r = 0.36 - i * 0.026; curl.push([wall - 0.02, 1.32 + Math.sin(a) * r, ez + Math.cos(a) * r]); }
  limb(b, curl, 0.05, 0.03, R.day, { tseg: 18, rs: 4, glow: 0.35, ...plain });   // the spiral
  return o;
}

/** … as pieces of the dressing: merged with it, so no draw call of their own */
export const ROOT_PIECES = {
  spark_root: { size: [1.5, 4.2, 1.7], tris: 180, occ: false, build: sparkRoot },
  spiral_root: { size: [9.4, 2.1, 4.8], tris: 480, occ: false, build: spiralRoot },
};

export const DUNGEON_PIECES = {
  bridge_root: { size: [2, 0.3, 2], tris: 220, occ: false, build: bridgeRoot },
  bridge_stub: { size: [2.2, 0.6, 1.2], tris: 170, occ: false, build: bridgeStub },
  pitplate: { size: [2.4, 0.06, 2.4], tris: 220, occ: false, build: pitplate },
  heartwood: { size: [1.8, 2.2, 1], tris: 300, occ: true, build: heartwoodParts },
  root_lift: { size: [2, 3.2, 2], tris: 290, occ: true, build: rootLift },
  root_stair: { size: [2.1, 3.2, 1.2], tris: 130, occ: true, build: rootStair },
  sealed_hatch: { size: [2, 0.3, 2], tris: 60, occ: true, build: sealedHatch },
  stair_up: { size: [2.1, 3.3, 2], tris: 200, occ: true, build: stairUp },
  oil_pipe: { size: [0.17, 0.05, 1], tris: 24, occ: false, build: oilPipe },
  wick_wheel: { size: [1.6, 1.25, 1.1], tris: 60, occ: false, build: wickWheel },   // (with its rim at most 150)
  wick_rim: { size: [1.02, 1.02, 0.25], tris: 92, occ: false, build: wickRim },
};
/** the four sides of a tile (x, z), going round it clockwise from above, and their letters */
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]], SIDE = 'NESW';
/** S-093: a low wall's tile. `more`: the sides (of NESW) where the wall goes on, and the corners (0-3: NE, SE, SW, NW) it goes round on the inside (js/props-interior.js
 *  lowPiece). The cap is bevelled round the wall's outside only: at a joint its top runs flat to the tile's edge, with no face between the two tiles */
function wallLow(P, more = '') {
  const o = parts(), cap = 0.16, bevel = 0.12, on = SIDES.map((q, i) => (more || '').includes(SIDE[i])), body = [], top = [], ring = [];
  const at = (i, a, b, y) => { const [p, q] = [SIDES[i], SIDES[(i + 1) % 4]]; return [p[0] * a + q[0] * b, y, p[1] * a + q[1] * b]; };   // near corner i: a m out along side i, b along the next
  const face = (list, a, b, c, d) => list.push(...a, ...b, ...c, ...(d ? [...a, ...c, ...d] : []));
  const rim = SIDES.map((q, i) => { const j = (i + 1) % 4, a = 1 - bevel; return (more || '').includes(i) ? [at(i, 1, a, LOW_H), at(i, a, 1, LOW_H)] : [at(i, on[i] ? 1 : a, on[j] ? 1 : a, LOW_H)]; });
  for (let i = 0; i < 4; i++) {
    const h = (i + 3) % 4, foot = (k, y) => at(k, 1, 1, y), y = LOW_H - cap;
    if (!on[i]) { face(body, foot(i, 0), foot(h, 0), foot(h, y), foot(i, y)); face(top, foot(i, y), foot(h, y), rim[h].at(-1), rim[i][0]); }
    if (rim[i].length > 1) face(top, foot(i, y), rim[i][0], rim[i][1]);
    ring.push(...rim[i]);
  }
  for (let k = ring.length - 1; k > 1; k--) face(top, ring[0], ring[k], ring[k - 1]);
  for (const [list, c] of [[body, P.body], [top, P.cap]]) if (list.length) o.wall.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(list, 3)), c);
  return o;
}
function lanternPost() {
  const o = parts(), b = o.prop;
  if (b.painted('int_lantern_post')) return o;
  limb(b, [[0.02, -0.05, 0.02], [-0.04, 0.7, 0.03], [0.03, 1.5, -0.03], [0, 2.36, 0]], 0.12, 0.07, R.bark, { tseg: 5 });
  b.ico(0.1, R.light, { y: 2.38, sy: 0.7 });
  for (let i = 0; i < 3; i++) { const a = 0.5 + (i * Math.PI * 2) / 3, s = Math.sin(a), c = Math.cos(a); limb(b, [[s * 0.04, 0.3, c * 0.04], [s * 0.16, 0.1, c * 0.16], [s * 0.36, -0.03, c * 0.36]], 0.08, 0.04, R.bark, { tseg: 2, rs: 4 }); }
  b.torus(0.1, 0.03, KIT.brass, { rs: 3, ts: 8, rx: Math.PI / 2, y: 2.22, ...plain });   // what holds the bracket
  return o;
}
function floorRoots() {
  const o = parts(), b = o.prop;
  if (b.painted('int_floor_roots')) return o;
  limb(b, [[-1, -0.14, -0.62], [-0.55, 0.07, -0.38], [0.2, 0.1, -0.5], [1, -0.14, -0.18]], 0.1, 0.07, R.bark, { tseg: 6 });
  limb(b, [[-1, -0.14, 0.3], [-0.4, 0.09, 0.02], [0.45, 0.09, 0.3], [1, -0.14, 0.1]], 0.11, 0.08, R.light, { tseg: 6 });
  limb(b, [[-0.62, -0.12, 1], [-0.4, 0.07, 0.6], [0.3, 0.09, 0.7], [0.8, -0.12, 1]], 0.09, 0.06, R.bark, { tseg: 5 });
  limb(b, [[-0.5, 0.05, -0.36], [-0.32, 0.09, 0], [-0.28, 0.09, 0.4], [-0.36, 0.05, 0.62]], 0.06, 0.06, R.light, { tseg: 4, rs: 4 });
  return o;
}
/** S-093b: how far a root of the reliquary folds back (rad), and what is left of its size then (where they stand: js/realms/recipes/dungeon.js CAGE_AT) */
export const CAGE = { tip: 2.25, open: 0.6, sink: -0.28 };   // (sink: m the painted roots slide down the stump, to lie near the floor)
function reliquaryRoot() {
  const o = parts(), b = o.prop, C = 0x6f5a44, E = 0x8a5a3c;
  if (b.painted('int_reliquary')) return o;
  limb(b, [[0, 0, -0.02], [0, 0.34, 0.2], [0, 0.72, 0.1], [0, 0.97, -0.19]], 0.085, 0.05, 0, { tseg: 3, rs: 3, colorFn: (x, y) => mix(E, C, Math.min(1, y)), glowFn: () => 0.14 });
  b.octa(0.085, 0x5c4210, { y: 0.95, z: -0.2, sy: 1.3, glow: 2.4, ...plain });   // (a dark colour that glows: gold in any light. 0xffe9a8 itself comes out white beside the prize's light and the Lantern)
  return o;
}
function pageStone(P) {
  const o = parts(), b = o.prop, C = mix(P.rock, R.bark, 0.4), dark = mix(P.rock, R.bark, 0.65);
  if (b.painted('int_page_stone')) return o;
  b.box(1.04, 1.36, 0.32, C, { y: 0.68 }).box(0.8, 0.18, 0.3, C, { x: 0.04, y: 1.42, rz: -0.05 });
  b.ico(0.3, dark, { x: -0.58, y: 0.1, z: 0.1, sy: 0.6 }).ico(0.24, dark, { x: 0.6, y: 0.08, z: -0.05, sy: 0.7 });
  b.ico(0.22, R.moss, { x: 0.24, y: 1.5, sy: 0.32, ...plain }).ico(0.13, R.moss, { x: -0.45, y: 1.36, z: 0.04, sy: 0.4, ...plain });
  return o;
}
function jarStone(P) {
  const o = parts(), b = o.prop, C = mix(P.rock, R.bark, 0.4), dark = mix(P.rock, R.bark, 0.65);
  if (b.painted('int_jar_stone')) return o;
  b.cyl(0.46, 0.6, JAR_Y, C, { seg: 7, y: JAR_Y / 2, flat: true });
  b.ico(0.2, dark, { x: 0.58, y: 0.07, z: 0.24, sy: 0.7 }).ico(0.15, dark, { x: -0.55, y: 0.05, z: 0.3, sy: 0.7 });
  b.ico(0.16, R.moss, { x: -0.26, y: JAR_Y - 0.01, z: -0.16, sy: 0.3, ...plain });
  return o;
}
export const HOLLOW_PIECES = {
  reliquary: { size: [0.2, 1.08, 0.6], tris: 30, occ: false, build: reliquaryRoot },   // (four of them: the bible's 120)
  page_stone: { size: [1.7, 1.6, 0.7], tris: 120, occ: true, build: pageStone },
  jar_stone: { size: [1.5, 0.5, 1.2], tris: 90, occ: false, build: jarStone },
};
export const LOOSE_PIECES = {
  wall_low: { size: [2, LOW_H, 2], tris: 20, occ: false, build: wallLow },
  lantern_post: { size: [0.72, 2.45, 0.72], tris: 180, occ: false, build: lanternPost },
  floor_roots: { size: [2, 0.4, 2], tris: 210, occ: false, build: floorRoots },   // (half of its height under the floor)
};
Object.assign(KIT_TEX, { duskwick_basalt: '#5a4a5a', duskwick_goldsand: '#7a5a48', duskwick_coral: '#e8c8b0' });   // S-093: Duskwick's Hollows wear their land's own ground (its bundle)
KIT_TINT.duskwick_basalt = [1.5, 1.4, 1.45];   // (black rock by the light of a cave: lighter, and its plates are of the kit's stone)
addPieces(DUNGEON_PIECES);
addPieces(ROOT_PIECES);
addPieces(LOOSE_PIECES);
addPieces(HOLLOW_PIECES);
