// The interior prop kit (S-051; docs/roadmap/bible/dungeons.md#kit, art-audio.md#dungeon-kit): every piece a dungeon
// (and later a Hollow) is dressed with, built in code as a rounded toy-like model and drawn instanced by type, one
// InstancedMesh per piece and material (`int_<name>`), so a whole dungeon draws in a few dozen calls.
//  - PIECES: each piece's size, its code tris budget and whether it can stand between the camera and Pip (occ). The
//    builders are `<name>Parts(P)` (the ART BRIEF's code fallback): P is the dungeon palette's colours.
//  - Materials: four toon programs shared by every dungeon, made per kit (a dungeon changes textures, never programs):
//    `wall` (the wall texture × vertex colour × instance colour, world-space UVs at one repeat per 2 m, occ), `floor`
//    (the terrain chunks: the floor texture × the band colours, js/dungeon-mod.js), `prop` (vertex colours, a glow
//    attribute) and `card` (an alpha-tested painted card: the torch flame strip, the plate decal, the floor cracks).
//    Instanced meshes only (the merged dressing is one instance at the origin), every one with instance colours, so a
//    material only ever draws one sort of mesh. Prop pieces get the scenery's prop outline (one instanced hull each).
//  - S-057: a glowbud door `g` is BUD.petals petals and two roots (pieces of their own, so they can move: poseBud folds the
//    petals out flat on the floor and draws the roots aside); its GLB, when one lands in int_door_glowbud, is one model that
//    sinks into the floor instead. A wall-lantern `l` stands twice, unlit and lit ('lantern_wall:on'); the module shows one.
//    S-062: once its painting is loaded (decal_glowbud_door, a realm's bundle) the door is two painted leaves that swing.
//  - S-062, a dungeon's `dress`: a room's own wall set (faces over its walls, wallMat), roots hanging from the ceilings and
//    swaying (root_curtain), a push-block bound in roots (`piece: 'block:root'`). Its drips are js/dungeon-drips.js.
//  - Models: Assets.makeModel('int_<name>') is tried first (the commented `models` slots in assets/manifest.js); a GLB
//    that lands there replaces the code model with no code change.
//  - layoutDungeon(W): where every piece goes in a compiled dungeon (pure, `bun test` reads it): a wall per wall tile
//    (a quarter-round post at a convex corner), an arch per door tile with its leaf, the entity props on their tiles,
//    torches and lanterns on the wall beside their tile (wallMount), and the static dressing (rubble in some room
//    corners, cracked floor here and there) merged into one mesh per material.
//  - S-054, a home interior (W.furniture: js/realms/recipes/interior.js): its pieces come from js/props-interior-home.js,
//    which adds them here (addPieces); no rubble or cracked floor; a window on every `w` tile, the way out a shut door. Two
//    more cards, made only when a piece has one: `fire` (the flame strip, its glow flickering 0.6-0.9) and `window` (a canvas
//    of the outside, day and night halves: setNight). They draw with the cards' program.
//  - S-060, js/props-dungeon.js adds the dungeons' own pieces the same way (a hidden bridge, a pit-plate, the heartwood, a root lift).
//    An entity's `piece` is drawn in place of its letter's own (a door keeps its arch). Two more materials, made on first use:
//    `pulse` (the prop program, its glow breathing over PULSE_T s) and `lamp` (a lit lantern's glass: LAMP_FOG).
//  - InteriorKit: build(layout) → this.root (a Group of the instanced meshes), slots (entity id → its instances, for
//    S-052's doors, chests and levers), pose(id, pieces, o) (S-052: move / scale / tint them), warm roots, info(),
//    dispose().
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonMat, outlineMat, outlineGeometry } from './toon.js';
import { addPaintedPart, hasPart } from './props.js';
import { perf as TP } from './tune.js';
import { Assets, makeModel } from './assets.js';
import { WINDOW_SKY, windowCard } from './window-card.js';
export { WINDOW_SKY };
import { WALL, DOOR, FLOOR, GAP, TILE, WALL_H } from './realms/dungeon-compile.js';
import { loosePlaces, wallMount, wallFace, propRot } from './realms/recipes/dungeon.js';

/** the kit's own colours (art-audio.md #dungeon-kit, the ART BRIEF): wood, iron, brass and the glow colours */
export const KIT = {
  wood: 0x7a5232, woodDark: 0x5e3e26, iron: 0x5b5e66, brass: 0xc9a24a, paper: 0xa9b8c8, ash: 0x8a8580,
  petal: 0x6f8f3a, vein: 0xffcf7a, crystal: 0x9fdcff, crystalOn: 0xffd36b, spiral: 0xffe9a8, flame: 0xffcf7a, root: 0x6b4a32, lit: 0xffb84a,
};
/** the textures: the wall and floor sets (texture key → its F-flat colour), the cards */
export const KIT_TEX = { wall_stone: '#a8a0ac', wall_brick: '#b97a52', wall_moss: '#7a9a5a', plaster: '#f1e2c4', planks: '#c88a4a',
  floor_earth: '#a8723e',                            // S-056a, Pip's Nook
  wall_rootwood: '#7a5038', wall_glowroot: '#8a5a3c' };   // S-062 (realm 'under_roots': its bundle)
/** S-062: the sets with light of their own: what is lighter than `lum` (luminance, 0.7 in the middle) glows by `k`. The painted
 *  set's veins alone are; a flat colour is not */
export const KIT_GLOW = { wall_glowroot: { lum: [0.62, 0.78], k: 0.3 } };
/** S-062: a painted set's tint (linear light, over 1 is lighter): the warm lamps and the toon ramp turn a brown painting brick
 *  red, and the glowing one was painted dark. A flat colour takes none */
export const KIT_TINT = { wall_rootwood: [1.15, 1.6, 1.5], wall_glowroot: [1.8, 2.5, 2.3] };
export const FLAME = { frames: 6, fps: 10 };
/** a fireplace's fire: its glow's range */
export const FIRE_GLOW = [0.6, 0.9];
/** S-060: the fog's most over a lit lantern's glass (and a flame, S-060b): in a dark room, whose fog closes at 14 m, a lantern Pip has lit stays a light
 *  he can count from its far side (dungeons.md R6), and an unlit one a pale shape */
const LAMP_FOG = '0.250';
/** S-060: a pulsing vein: its glow's range, and how long a breath takes (s) */
export const PULSE_GLOW = [0.12, 0.45], PULSE_T = 2.5;

/** every piece: size (m), the code model's tris budget, occ (it can stand between the camera and Pip) */
export const PIECES = {
  wall: { size: [2, 3.2, 2], tris: 12, occ: true },
  wall_corner: { size: [2, 3.4, 2], tris: 40, occ: true },
  arch: { size: [2, 3.2, 2], tris: 120, occ: true },
  door_leaf: { size: [1.9, 2.5, 0.25], tris: 60, occ: true },
  door_locked: { size: [1.9, 2.5, 0.25], tris: 90, occ: true },
  door_boss: { size: [2.6, 3.0, 0.3], tris: 220, occ: true },
  door_glowbud: { size: [2.0, 2.6, 0.6], tris: 160, occ: true },
  pillar: { size: [0.9, 3.2, 0.9], tris: 64, occ: true },
  stairs: { size: [2, 0.6, 2], tris: 48 },
  torch: { size: [0.3, 2.3, 0.6], tris: 30, card: true },
  lantern_wall: { size: [0.5, 2.6, 0.7], tris: 70 },
  brazier: { size: [0.9, 0.9, 0.9], tris: 80 },
  crate: { size: [1, 1, 1], tris: 24 },
  barrel: { size: [0.7, 1, 0.7], tris: 60 },
  block: { size: [1.9, 1.9, 1.9], tris: 60, occ: true },
  plate: { size: [1.6, 0.1, 1.6], tris: 40 },
  switch: { size: [0.6, 1.3, 0.6], tris: 50 },
  key_small: { size: [0.4, 0.16, 0.06], tris: 40 },
  key_big: { size: [0.8, 0.3, 0.08], tris: 90 },
  chest_small: { size: [1.0, 0.8, 0.7], tris: 90 },
  chest_big: { size: [1.4, 1.05, 0.9], tris: 160 },
  cracked_floor: { size: [1.6, 0, 1.6], tris: 2, card: true },
  rubble: { size: [1.2, 0.5, 1.0], tris: 60 },
  lever: { size: [0.6, 0.2, 0.6], tris: 50 },
  lever_arm: { size: [0.2, 0.9, 0.5], tris: 40 },   // its origin is the pivot, on top of the base (S-053: it swings)
  sign: { size: [0.8, 2.3, 0.5], tris: 30 },
  pedestal_root: { size: [0.8, 0.8, 0.8], tris: 80 },
  stair_warp: { size: [2, 0.1, 2], tris: 30 },
};
/** a piece's variants (another geometry under the same model slot): chest lid icons, the hold plate's square inlay, a
 *  crystal switch that is on (S-053: both stand on the tile, js/dungeon-mod.js shows one) */
const VARIANTS = { 'chest_small:map': 'chest_small', 'chest_small:chime': 'chest_small', 'plate:hold': 'plate', 'switch:on': 'switch', 'lantern_wall:on': 'lantern_wall', 'block:root': 'block' };
/** a painted mesh of js/props.js' kits into a KB, with the zero uv its merge needs; false when the kit is absent */
function fitting(o, name, matrix) {
  if (!addPaintedPart(o.prop, 'int_' + name, matrix)) return false;
  const geo = o.prop.parts.at(-1);
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
  return true;
}
/** what a variant adds over its base piece (drawn over the base's GLB too, when one lands in the slot) */
const OVERLAY = {
  'chest_small:map': (o, P, m) => fitting(o, 'chest_small_map', m) || o.prop.cyl(0.07, 0.07, 0.5, 0xf4e6c6, { seg: 6, rz: Math.PI / 2, y: 0.83, outline: false }),   // a rolled map
  'chest_small:chime': (o, P, m) => fitting(o, 'chest_small_chime', m) || o.prop.ico(0.12, P.accent, { y: 0.86, glow: 0.6, outline: false }),                        // the Chime Stone's star
  'plate:hold': (o, P) => o.wall.quad(0.8, 0.8, P.key, { rx: -Math.PI / 2, y: 0.104, outline: false }),                     // the square inlay
  'switch:on': (o) => o.prop.octa(0.32, KIT.crystalOn, { y: 0.98, sy: 1.4, glow: 0.35 }),                                     // the crystal in gold
  'lantern_wall:on': (o) => o.lamp.painted('int_lantern_wall_on') || o.lamp.ico(0.27, KIT.lit, { y: 1.97, z: 0.5, glow: 0.36, outline: false }),                           // the paper lit from inside, seen from across the dark
  torch: (o) => torchFlame(o),                                                                                                    // its fire (S-063)
  'block:root': (o) => blockBands(o),                                                                                             // two roots round it (S-062)
};

/** pieces other modules add (S-054: js/props-interior-home.js): name → { size, tris, occ, build(P) → parts(), slot (its
 *  manifest models key), overlay(parts, P) (what the game still draws over its GLB), open(slot, k, pos, scale), rise(slot, k, pos): how it moves (S-077) } */
const ADDED = {};
export const addPieces = (o) => Object.assign(ADDED, o);
const pieceDef = (base) => PIECES[base] || ADDED[base];
/** what is still drawn over a GLB in `piece`'s slot: (parts, P) → void, or null */
export const overlayOf = (piece) => OVERLAY[piece] || (ADDED[piece] && ADDED[piece].overlay) || null;

// ---------------------------------------------------------------- geometry
/** a non-indexed geometry's triangles wound the other way (every attribute's 2nd and 3rd corner swapped) */
function flipWinding(g) {
  for (const a of Object.values(g.attributes)) {
    const n = a.itemSize, arr = a.array;
    for (let t = 0; t + 2 < a.count; t += 3) for (let k = 0; k < n; k++) {
      const i = (t + 1) * n + k, j = (t + 2) * n + k, v = arr[i];
      arr[i] = arr[j]; arr[j] = v;
    }
    a.needsUpdate = true;
  }
}
const _c = new THREE.Color(), _c2 = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();
/** hex `a` mixed toward hex `b` by k (in linear light) → a hex */
export function mix(a, b, k) { return _c.setHex(a).lerp(_c2.setHex(b), k).getHex(); }

/** a kit builder: parts with position, normal, colour, glow and uv. UVs are box-projected from the part's position in
 *  the piece (one repeat per 2 m on the face's two axes), so a wall run on the 2 m grid tiles in world space; o.uv
 *  'own' keeps the geometry's own uv (cards) */
class KB {
  painted(name, matrix) {
    if (!addPaintedPart(this, name, matrix)) return false;
    this.paintedLamp = name === 'int_lantern_wall' || name === 'int_torch';
    const g = this.parts.at(-1);
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    return true;
  }
  constructor() { this.parts = []; this.ol = []; }
  add(geo, color, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (o.jitter) {
      const pos = g.attributes.position, seed = o.seed ?? 1;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 3.3) * 43758.5453;
        const f = 1 + (h - Math.floor(h) - 0.5) * o.jitter;
        pos.setXYZ(i, x * f, y * f, z * f);
      }
    }
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0, o.order || 'XYZ');
    _q.setFromEuler(_e);
    const s = o.s ?? 1;
    _m.compose(_p.set(o.x || 0, o.y || 0, o.z || 0), _q, _s.set(o.sx ?? s, o.sy ?? s, o.sz ?? s));
    g.applyMatrix4(_m);
    if (_m.determinant() < 0) flipWinding(g);   // a mirror (a negative scale) turns the faces inside out: swap each triangle's 2nd and 3rd corners
    if (o.flat || o.jitter || !g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position, n = pos.count, col = new Float32Array(n * 3), glow = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      _c.setHex(o.colorFn ? o.colorFn(pos.getX(i), pos.getY(i), pos.getZ(i)) : color);
      col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
      glow[i] = o.glowFn ? o.glowFn(pos.getX(i), pos.getY(i), pos.getZ(i)) : (o.glow || 0);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
    if (o.uv !== 'own' || !g.attributes.uv) boxUV(g);
    this.parts.push(g);
    if (o.outline !== false) this.ol.push(g);
    return this;
  }
  box(w, h, d, c, o) { return this.add(new THREE.BoxGeometry(w, h, d), c, o); }
  /** a chamfered box (a w × h × d box with its edges rounded by r over `seg` segments per face) */
  rbox(w, h, d, r, c, o = {}) {
    const seg = o.seg || 2, b = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
    b.deleteAttribute('uv'); b.deleteAttribute('normal');
    const g = mergeVertices(b, 1e-4), pos = g.attributes.position, hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
    b.dispose();
    for (let i = 0; i < pos.count; i++) {
      _a.set(pos.getX(i), pos.getY(i), pos.getZ(i));
      _b.set(Math.max(-hw, Math.min(hw, _a.x)), Math.max(-hh, Math.min(hh, _a.y)), Math.max(-hd, Math.min(hd, _a.z)));
      _n.subVectors(_a, _b);
      const l = _n.length() || 1;
      pos.setXYZ(i, _b.x + (_n.x / l) * r, _b.y + (_n.y / l) * r, _b.z + (_n.z / l) * r);
    }
    g.computeVertexNormals();
    return this.add(g, c, o);
  }
  cyl(rt, rb, h, c, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, o.seg || 8, 1, !!o.open, o.t0 || 0, o.tl ?? Math.PI * 2), c, o); }
  lathe(pts, c, o = {}) { return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), o.seg || 8), c, o); }
  ico(r, c, o = {}) { return this.add(new THREE.IcosahedronGeometry(r, 0), c, { flat: true, ...o }); }
  octa(r, c, o = {}) { return this.add(new THREE.OctahedronGeometry(r, 0), c, { flat: true, ...o }); }
  tetra(r, c, o = {}) { return this.add(new THREE.TetrahedronGeometry(r, 0), c, { flat: true, ...o }); }
  torus(r, t, c, o = {}) { return this.add(new THREE.TorusGeometry(r, t, o.rs || 3, o.ts || 8, o.arc || Math.PI * 2), c, o); }
  disc(r, c, o = {}) { return this.add(new THREE.CircleGeometry(r, o.seg || 6), c, o); }
  quad(w, h, c, o = {}) { return this.add(new THREE.PlaneGeometry(w, h), c, o); }
  /** a flat shape (THREE.Shape in x-y) extruded `depth` along z, centred on z = 0 */
  extrude(shape, depth, c, o = {}) {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: o.curve || 6 });
    g.translate(0, 0, -depth / 2);
    return this.add(g, c, o);
  }
  get empty() { return this.parts.length === 0; }
  /** → { geo, ol } (ol: the smooth outline hull, or null) */
  build(outline = true) {
    if (!this.parts.length) return { geo: null, ol: null };
    const geo = mergeGeometries(this.parts, false);
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    const ol = outline && this.ol.length ? outlineGeometry(this.ol) : null;
    for (const p of this.parts) p.dispose();
    this.parts = []; this.ol = [];
    return { geo, ol };
  }
}

/** box-projected UVs per triangle (its face normal's main axis picks the plane), 2 m per repeat */
function boxUV(g) {
  const p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2);
  for (let i = 0; i + 2 < n; i += 3) {
    _a.set(p.getX(i + 1) - p.getX(i), p.getY(i + 1) - p.getY(i), p.getZ(i + 1) - p.getZ(i));
    _b.set(p.getX(i + 2) - p.getX(i), p.getY(i + 2) - p.getY(i), p.getZ(i + 2) - p.getZ(i));
    _n.crossVectors(_a, _b);
    const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z);
    for (let k = i; k < i + 3; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const [u, v] = ay >= ax && ay >= az ? [x, z] : ax >= az ? [z, y] : [x, y];
      uv[k * 2] = u / TILE; uv[k * 2 + 1] = v / TILE;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** the parts of one piece by material: { wall, prop, card } kit builders (card: the flame; decal and crack are
 *  the plate's and the floor's cards; fire and window a home interior's, S-054; pulse: glowing veins that breathe, lamp: a lit glass the fog hardly dims, S-060; bud the painted glowbud door's, S-062) */
export const parts = () => ({ wall: new KB(), prop: new KB(), flame: new KB(), decal: new KB(), crack: new KB(), fire: new KB(), window: new KB(), pulse: new KB(), lamp: new KB(), bud: new KB() });
const CARDS = ['flame', 'decal', 'crack', 'fire', 'window', 'pulse', 'lamp', 'bud'];
/** the palette's colours (W.palette.colours: stone, trim, accent, dark) as the kit's tints */
export function kitColours(C = {}) {
  const dark = C.dark ?? 0x1a1612, stone = C.stone ?? 0x7d7468, trim = C.trim ?? 0x4f4840, accent = C.accent ?? 0xffd36b;
  return {
    stone, trim, accent, dark,
    body: mix(0xffffff, stone, 0.3),      // the wall texture's tint (the texture carries the colour)
    cap: mix(0xffffff, trim, 0.5),        // the bevelled cap / rings: darker, from the trim
    key: mix(0xffffff, accent, 0.55),     // an inlay
    carved: mix(mix(trim, stone, 0.3), accent, 0.3),   // a keystone, untextured: the trim, a little gilt
    rock: mix(0xd9d2c3, stone, 0.45),     // untextured stone (rubble, stands, pedestals)
  };
}

// ---------------------------------------------------------------- the pieces (the ART BRIEF's code fallbacks)
const SQ2 = Math.SQRT2;
const shellLook = (set) => /^(wall_rootwood|wall_glowroot)$/.test(texSet(set)) ? 'root' : 'stone';

// The last rings fade into the room's own fog colour. Their silhouettes need no ink.
function shadeTop(g, P) {
  const { position, color, glow } = g.attributes;
  _c.setHex(P.dark);
  for (let i = 0; i < position.count; i++) {
    const t = THREE.MathUtils.smoothstep(position.getY(i), 3.03, 3.21);
    if (t) glow.setX(i, Math.max(glow.getX(i), 0.55 * t));
    if (t) color.setXYZ(i, color.getX(i) * (1 - t) + _c.r * t, color.getY(i) * (1 - t) + _c.g * t, color.getZ(i) * (1 - t) + _c.b * t);
  }
}
for (const look of ['root', 'stone']) for (const tile of ['a', 'b', 'c', 'corner']) {
  const name = 'crown_' + look + '_' + tile;
  addPieces({ [name]: { size: [2, 3.4, tile === 'corner' ? 2 : 0.5], tris: 260, occ: true, build() {
    const o = parts();
    if (o.prop.painted(name)) {
      // Weld the small template once, before multiplying it over hundreds of walls.
      const g = o.prop.parts[0];
      o.prop.parts[0] = mergeVertices(g);
      g.dispose();
    }
    return o;
  } } });
}
export function wallParts(P) {
  const o = parts();
  if (P.shell) {
    // A bevel on all four sides opens a V at each internal tile boundary.
    o.wall.cyl(SQ2, SQ2, WALL_H, P.body, { seg: 4, open: true, ry: Math.PI / 4, y: WALL_H / 2, flat: true });
    o.wall.quad(2, 2, P.dark, { rx: -Math.PI / 2, y: WALL_H });
    return o;
  }
  // four sides (no bottom), the bevelled cap (a square frustum) and its flat top. (S-062: flat faces; shaded round, every tile of a
  // long wall had a bright side and a hard edge)
  o.wall.cyl(SQ2, SQ2, 3.0, P.body, { seg: 4, open: true, ry: Math.PI / 4, y: 1.5, flat: true });
  o.wall.cyl(1.245, SQ2, 0.2, P.cap, { seg: 4, open: true, ry: Math.PI / 4, y: 3.1, flat: true });
  o.wall.quad(1.76, 1.76, P.cap, { rx: -Math.PI / 2, y: WALL_H });
  return o;
}
export function wall_cornerParts(P, set = null) {   // (set: its walls' own texture set, S-062)
  const o = parts(), s = new THREE.Shape();
  // a quarter-round post: the (+x, +z) corner rounded (shape y = −z after the turn upright)
  s.moveTo(-1, 1); s.lineTo(-1, -1); s.lineTo(0, -1); s.absarc(0, 0, 1, -Math.PI / 2, 0, false); s.lineTo(1, 1); s.lineTo(-1, 1);
  const h = P.shell ? WALL_H : 3.4;
  o.wall.extrude(s, h, P.body, { rx: -Math.PI / 2, y: h / 2, curve: 5, glow: set ? 1 : 0 });
  return o;
}
export function archParts(P) {
  const o = parts(), s = new THREE.Shape();
  // the infill over a 2 m opening: round-topped (2.6 m at the crown, 1.9 m at the jambs) up to the wall top
  s.moveTo(-1, WALL_H); s.lineTo(-1, 1.9); s.absellipse(0, 1.9, 1, 0.7, Math.PI, 0, true); s.lineTo(1, WALL_H); s.lineTo(-1, WALL_H);
  o.wall.extrude(s, 2, P.body, { curve: 7 });
  if (P.shell && o.prop.painted('arch_' + P.shell)) { shadeTop(o.prop.parts[0], P); return o; }
  for (const z of [-1.04, 1.04]) {
    o.prop.box(0.42, 0.5, 0.1, P.carved, { y: 2.78, z, outline: false });   // the keystone (S-062: plain, or it is one more patch of a painted wall)
    o.prop.disc(0.13, P.accent, { y: 2.8, z: z * 1.03, ry: z < 0 ? Math.PI : 0, glow: 0.25, seg: 5, outline: false });   // its carved spiral
  }
  return o;
}
const plank = (x) => (Math.floor((x + 0.95) / 0.38) % 2 ? KIT.wood : KIT.woodDark);
function leaf(o, w = 1.9, h = 2.5, d = 0.25) {
  o.prop.box(w, h, d, 0, { y: h / 2, colorFn: plank });
  for (const y of [0.6, 1.9]) o.prop.box(w + 0.02, 0.14, d + 0.04, KIT.iron, { y, outline: false });
  return o;
}
// (a leaf is seen from either side: its knob or its lock is on both)
export function door_leafParts() { const o = parts(); if (fitting(o, 'door_leaf')) return o; leaf(o); for (const s of [1, -1]) o.prop.ico(0.08, KIT.brass, { x: 0.62, y: 1.2, z: 0.17 * s }); return o; }
export function door_lockedParts() {
  const o = parts();
  if (fitting(o, 'door_locked')) return o;
  leaf(o);
  for (const s of [1, -1]) {
    o.prop.cyl(0.25, 0.25, 0.06, KIT.brass, { seg: 8, rx: Math.PI / 2, y: 1.3, z: 0.15 * s, glow: 0.1 });   // the keyhole plate
    o.prop.box(0.07, 0.18, 0.04, KIT.iron, { y: 1.27, z: 0.19 * s, outline: false });
  }
  return o;
}
export function door_bossParts(P) {
  const o = parts();
  if (fitting(o, 'door_boss')) return o;
  for (const side of [-1, 1]) {
    // a half-moon leaf: square at the jamb, its top curving down to the meeting edge
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(1.3, 0); s.lineTo(1.3, 1.9); s.absellipse(0, 1.9, 1.3, 1.1, 0, Math.PI / 2, false); s.lineTo(0, 0);
    o.prop.extrude(s, 0.3, 0, { curve: 6, sx: side, colorFn: (x) => plank(x * 0.9) });   // the left leaf mirrored (KB.add keeps its winding)
  }
  o.prop.cyl(0.45, 0.45, 0.12, KIT.brass, { seg: 12, rx: Math.PI / 2, y: 1.5, z: 0.18 });   // the spiral lock
  o.prop.torus(0.27, 0.045, P.accent, { ts: 12, arc: Math.PI * 1.6, y: 1.5, z: 0.25, glow: 0.4, outline: false });
  return o;
}
/** the glowbud door (S-057): a round bud of `petals` petals, `h` tall and `r` m in radius at its widest, held by two roots.
 *  Open (poseBud, k 1): each petal tipped out by `tip` rad and flattened to `flat` of its size on the floor of the doorway */
export const BUD = { petals: 5, h: 2.5, r: 0.74, tip: 1.5, flat: [0.62, 0.36, 0.1] };
/** one petal at bearing `a` round the door's middle (its hinge on the floor), added to builder b: a leaf shape bulging
 *  out, green with a gold vein down its outside and gold within */
function budPetal(b, a) {
  const g = new THREE.SphereGeometry(1, 4, 5), pos = g.attributes.position, step = (Math.PI * 2) / BUD.petals;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), t = (y + 1) / 2;
    pos.setXYZ(i, x * 0.62, t * BUD.h, 0.05 + BUD.r * Math.sin(Math.PI * Math.pow(t, 0.8)) + z * 0.09 - x * x * 0.2);
  }
  g.computeVertexNormals();
  const mid = (x, z) => { const q = Math.atan2(x, z) / step; return Math.abs(q - Math.round(q)) * step < 0.06; };
  const out = (x, y, z) => Math.hypot(x, z) > 0.05 + BUD.r * Math.sin(Math.PI * Math.pow(Math.max(0, y / BUD.h), 0.8));
  b.add(g, 0, { ry: a, colorFn: (x, y, z) => (mid(x, z) ? (out(x, y, z) ? 0xf2b45a : KIT.lit) : KIT.petal), glowFn: (x, y, z) => (mid(x, z) ? 0.35 : 0) });
}
/** the root of one jamb (side ±1), from its foot across the front (or the back) of the bud; its origin is the jamb */
function budRoot(b, x0 = 0, ry = 0) {
  const at = new THREE.CatmullRomCurve3([[0, 0, 0.2], [0.35, 0.9, 0.86], [1.05, 1.55, 0.95], [1.75, 2.45, 0.35]].map((p) => new THREE.Vector3(...p)));
  b.add(new THREE.TubeGeometry(at, 5, 0.09, 4, false), KIT.root, { x: x0, ry });
}
export function door_glowbudParts() {
  const o = parts();
  for (let i = 0; i < BUD.petals; i++) budPetal(o.prop, (i / BUD.petals) * Math.PI * 2);
  budRoot(o.prop, -1); budRoot(o.prop, 1, Math.PI);
  return o;
}
addPieces({
  bud_petal: { size: [1.3, BUD.h, 1.0], tris: 32, occ: true, build: () => { const o = parts(); budPetal(o.prop, 0); return o; } },
  bud_root: { size: [1.8, 2.5, 1.0], tris: 40, occ: true, build: () => { const o = parts(); budRoot(o.prop); return o; } },
});
/** S-059: the edge of a raised floor that takes a hop (2 digits or more): three gnarled roots lying along it, over the heightfield's
 *  slope, which nobody can walk up. Its origin is the middle of the edge on the lower floor, +z toward it; LEDGE_H high */
export const LEDGE_H = 0.6;
export function ledgeParts(P, edges) {
  const o = parts(), c = mix(P.rock, P.trim, 0.75);
  if (edges) {
    // A straight run is 2 m. A re-entrant corner takes one whole braid around
    // two sides, on a circular arc tangent to both. Carry its ink with it.
    for (const p of edges) {
      _q.setFromAxisAngle(_n.set(0, 1, 0), p.rot);
      _m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(1, p.sy, 1));
      if (!p.skip) {
        o.prop.painted('int_ledge');
        for (const g of [o.prop.parts.at(-1), o.prop.ol.at(-1)]) {
          const { position, normal } = g.attributes;
          for (let i = 0; i < position.count; i++) {
            const x = position.getX(i) / (Math.round(1.45 * 16384) / 16384), z = position.getZ(i);
            if (!p.bend) {
              position.setX(i, x);
              // The last turn at a pit dives under the turf before the lip.
              if (p.dive && x > 0.35) {
                const k = ((x - 0.35) / 0.65) ** 2;
                position.setX(i, x - 0.16 * k);
                position.setY(i, position.getY(i) - 0.67 * k);
              }
              continue;
            }
            const radius = 1.35, reach = 2 - radius, mid = radius - 0.55;
            const arc = mid * Math.PI / 2, d = (x + 1) * (reach + arc / 2) - reach;
            const a = Math.max(0, Math.min(Math.PI / 2, d / mid)), s = Math.sin(a), c = Math.cos(a);
            position.setX(i, 1 - radius + (radius - z) * s + Math.min(0, d));
            position.setZ(i, radius - (radius - z) * c + Math.max(0, d - arc));
            const nx = normal.getX(i), nz = normal.getZ(i);
            normal.setX(i, nx * c - nz * s);
            normal.setZ(i, nx * s + nz * c);
          }
          g.applyMatrix4(_m);
        }
      }
      if (p.corner) o.prop.painted('int_ledge_corner', _m.setPosition(p.x + Math.cos(p.rot), p.y, p.z - Math.sin(p.rot)));
    }
    return o;
  }
  if (o.prop.painted('int_ledge')) return o;
  for (const [y, z, r, w] of [[0.44, 0.17, 0.19, 1], [0.27, 0.46, 0.18, -1], [0.08, 0.74, 0.15, 1]]) {
    const at = new THREE.CatmullRomCurve3([[-1.45, y - 0.16, z - 0.05], [-0.7, y, z + 0.04 * w], [0.1, y + 0.02, z - 0.04 * w], [0.8, y - 0.01, z + 0.03 * w], [1.45, y - 0.16, z - 0.05]].map((p) => new THREE.Vector3(...p)));
    o.prop.add(new THREE.TubeGeometry(at, 6, r, 5, false), c);
  }
  return o;
}
addPieces({ ledge: { size: [2.9, 0.65, 0.9], tris: 180, occ: true, build: ledgeParts } });
/** S-062: the painted glowbud door (decal_glowbud_door, `d` m across): two leaves that fill the doorway, half the painting on each
 *  side of each, hinged `in` m inside the jambs so that they lie along them when open (the door's own side) */
export const BUD_LEAF = { d: 1.98, y: 1.24, thick: 0.16, in: 0.1 };
/** its left leaf, seen from +z: the hinge at x = 0. Turned round it is the right one, and its back shows the half that belongs there */
function budLeaf(P) {
  const o = parts(), B = BUD_LEAF, s = new THREE.Shape(), w = B.d / 2, mid = 1 - B.in, h = B.d * (508 / 503);
  s.moveTo(-B.in + 0.01, 0); s.lineTo(mid, 0); s.lineTo(mid, 2.58); s.absellipse(mid, 1.9, 0.99, 0.68, Math.PI / 2, Math.PI, false); s.lineTo(-B.in + 0.01, 0);
  o.wall.extrude(s, B.thick, P.cap, { curve: 5 });
  for (const side of [1, -1]) {
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, side > 0 ? uv.getX(i) / 2 : 0.5 + uv.getX(i) / 2);
    o.bud.add(g, 0xffffff, { x: mid - w / 2, y: B.y, z: side * (B.thick / 2 + 0.012), ry: side > 0 ? 0 : Math.PI, uv: 'own', glow: 1, outline: false });
  }
  return o;
}
/** S-062: roots hanging from a ceiling: `n` tapering strands 1 to 2.5 m long, the longer ones outside, darker where they come out of
 *  the unlit roof. Its origin is on the ceiling, where it sways from (kit.update) */
export const CURTAIN = { n: 8, long: [1, 2.5], hz: 0.3, tilt: 0.045 };
export function root_curtainParts(P) {
  const o = parts(), base = mix(KIT.root, P.trim, 0.5), top = P.dark;
  if (o.prop.painted('int_root_curtain')) return o;
  for (let i = 0; i < CURTAIN.n; i++) {
    const a = i * 2.4, k = (i + 0.5) / CURTAIN.n, r = 0.12 + 0.5 * Math.sqrt(k), L = CURTAIN.long[0] + (CURTAIN.long[1] - CURTAIN.long[0]) * (i / (CURTAIN.n - 1));
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.7, w = L * (0.02 + 0.03 * hash(i * 13));   // (a short one bends as gently as a long one)
    const at = new THREE.CatmullRomCurve3([[x, 0, z], [x + w, -L * 0.3, z - w], [x - w, -L * 0.62, z + w * 0.6], [x + w * 0.7, -L, z]].map((p) => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(at, 6, 1, 4, false), pos = g.attributes.position, R = 0.075 - 0.02 * hash(i * 7);
    for (let j = 0; j <= 6; j++) {   // each ring drawn in round its centre: thick at the root, a point at the tip
      const c = at.getPointAt(j / 6), t = R * (1 - 0.88 * (j / 6));
      for (let q = 0; q <= 4; q++) { const v = j * 5 + q; pos.setXYZ(v, c.x + (pos.getX(v) - c.x) * t, c.y + (pos.getY(v) - c.y) * t, c.z + (pos.getZ(v) - c.z) * t); }
    }
    o.prop.add(g, 0, { colorFn: (px, y) => mix(top, i % 3 ? base : 0x7a5638, Math.min(1, -y / 0.9)), glowFn: (px, y) => 0.6 * Math.max(0, 1 + y / 0.9), outline: false });   // (its top is the void's own colour, and no ink: the cut would show)
  }
  return o;
}
addPieces({
  bud_leaf: { size: [1, 2.6, 0.2], tris: 60, occ: true, build: budLeaf },
  root_curtain: { size: [1.4, CURTAIN.long[1], 1.1], tris: 400, occ: true, build: root_curtainParts },
  /** S-062: the face of a wall toward a room whose walls wear another set (the variant, 'wall_face:wall_glowroot'): over the wall's
   *  own, a hair in front; +z into the room */
  wall_face: { size: [2, 3.2, 0.2], tris: 4, occ: true, build: (P) => {
    const o = parts();
    if (P.shell) {
      o.wall.quad(2, WALL_H, P.body, { y: WALL_H / 2, z: 1.008, glow: 1, outline: false });
      return o;
    }
    o.wall.quad(2, 3, P.body, { y: 1.5, z: 1.008, glow: 1, outline: false });
    o.wall.quad(1.88, 0.235, P.body, { y: 3.1, z: 0.952, rx: -Math.atan2(0.12, 0.2), glow: 1, outline: false });
    return o;
  } },
});
/** the placements of glowbud door placement p: the code bud's petals and roots, the painted door's leaves */
function budPlaces(p) {
  const s = Math.sin(p.rot || 0), c = Math.cos(p.rot || 0);
  return {
    leaves: [-1, 1].map((k) => ({ ...p, piece: 'bud_leaf', side: k, x: p.x + c * k * (1 - BUD_LEAF.in), z: p.z - s * k * (1 - BUD_LEAF.in), rot: (p.rot || 0) + (k > 0 ? Math.PI : 0) })),
    petals: Array.from({ length: BUD.petals }, (_, i) => ({ ...p, piece: 'bud_petal', rot: (p.rot || 0) + (i / BUD.petals) * Math.PI * 2 })),
    roots: [-1, 1].map((k) => ({ ...p, piece: 'bud_root', x: p.x + c * k, z: p.z - s * k, rot: (p.rot || 0) + (k > 0 ? Math.PI : 0) })),
  };
}
export function pillarParts(P) {
  const o = parts();
  if (P.shell && o.prop.painted('pillar_' + P.shell)) { shadeTop(o.prop.parts[0], P); return o; }
  o.wall.lathe([[0.55, 0], [0.45, 0.25], [0.45, 2.95], [0.55, 3.2], [0.001, 3.2]], 0, { seg: 8, colorFn: (x, y) => (y < 0.3 || y > 2.9 ? P.cap : P.body) });
  return o;
}
export function stairsParts(P) {
  const o = parts();
  for (let i = 0; i < 4; i++) o.wall.box(2, 0.15 * (i + 1), 0.5, P.body, { y: 0.075 * (i + 1), z: 0.75 - i * 0.5 });   // four steps up toward −z
  return o;
}
export function torchParts() {
  const o = parts();
  if (o.prop.painted('int_torch')) { torchFlame(o); return o; }
  o.prop.box(0.24, 0.34, 0.05, KIT.iron, { y: 1.55, z: 0.025 });          // the wall plate
  o.prop.box(0.07, 0.07, 0.48, KIT.iron, { y: 1.55, z: 0.27 });           // the bracket
  o.prop.cyl(0.14, 0.05, 0.24, KIT.iron, { seg: 6, open: true, y: 1.72, z: 0.52 });   // the tulip cup
  torchFlame(o);
  return o;
}
function torchFlame(o) { flameCard(o, 0, 2.12, 0.52, 0.4, 0.8); }   // (a frame is 1 : 2; the flame stands on its bottom edge, in the cup)
/** two crossed quads of the flame strip's first frame (the card material animates the frame) */
function flameCard(o, x, y, z, w, h) {
  for (const ry of [Math.PI / 4, -Math.PI / 4]) {
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / FLAME.frames);
    o.flame.add(g, 0xffffff, { x, y, z, ry, uv: 'own', glow: 1, outline: false });
  }
}
export function lantern_wallParts(P, variant = null) {
  const o = parts(), on = variant === 'on';
  if (o.prop.painted('int_lantern_wall')) {
    if (on) {
      // Only the sleeping petals carry glow. Swap them for the lamp glass, keeping the shared silhouette hull.
      const g = o.prop.parts[0], glow = g.attributes.glow, mount = [];
      for (let i = 0; i < glow.count; i += 3) if (!glow.getX(i)) mount.push(i, i + 1, i + 2);
      o.prop.parts[0] = g.setIndex(mount).toNonIndexed();
      OVERLAY['lantern_wall:on'](o);
    }
    return o;
  }
  o.prop.box(0.06, 0.06, 0.46, KIT.brass, { y: 2.3, z: 0.23, rx: -0.12 });   // the bracket, curling up a little
  (on ? o.lamp : o.prop).lathe([[0.001, 0], [0.18, 0.06], [0.24, 0.25], [0.18, 0.44], [0.001, 0.5]], on ? KIT.lit : KIT.paper, { seg: 6, y: 1.72, z: 0.5, glow: on ? 0.36 : 0.16 });   // (unlit: pale enough to find in a dark room)
  o.prop.cyl(0.12, 0.14, 0.06, KIT.brass, { seg: 6, y: 2.24, z: 0.5, outline: false });
  return o;
}
export function brazierParts(P) {
  const o = parts();
  o.prop.lathe([[0.001, 0.62], [0.3, 0.6], [0.45, 0.78], [0.42, 0.9]], KIT.iron, { seg: 8 });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; o.prop.box(0.07, 0.66, 0.07, KIT.iron, { x: Math.sin(a) * 0.28, z: Math.cos(a) * 0.28, y: 0.31, rx: Math.cos(a) * 0.25, rz: -Math.sin(a) * 0.25 }); }
  o.prop.disc(0.36, KIT.ash, { rx: -Math.PI / 2, y: 0.82, seg: 8, outline: false });
  return o;
}
export function crateParts() {
  const o = parts();
  o.prop.box(1, 1, 1, 0, { y: 0.5, colorFn: (x, y) => (Math.floor((y + 0.001) / 0.34) % 2 ? KIT.wood : KIT.woodDark) });
  o.prop.box(1.04, 0.1, 1.04, KIT.woodDark, { y: 0.95, outline: false });
  return o;
}
export function barrelParts() {
  const o = parts();
  o.prop.lathe([[0.3, 0], [0.36, 0.2], [0.37, 0.5], [0.36, 0.8], [0.3, 1]], 0, { seg: 8, colorFn: (x, y) => (Math.abs(y - 0.2) < 0.06 || Math.abs(y - 0.8) < 0.06 ? KIT.iron : KIT.wood) });
  return o;
}
export function blockParts(P, variant) {
  const o = parts();
  if (variant) OVERLAY['block:' + variant](o, P);
  if (o.prop.painted('int_block')) return o;
  o.wall.rbox(1.9, 1.9, 1.9, 0.22, P.body, { y: 0.95 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; o.prop.disc(0.36, KIT.spiral, { seg: 4, ry: a, x: Math.sin(a) * 0.96, z: Math.cos(a) * 0.96, y: 0.95, glow: 0.3, outline: false }); }
  return o;
}
/** S-062: two knotted roots round a push-block, a little out of its faces: one lying over its inlays, one upright beside them (int_block_root) */
function blockBands(o) {
  if (o.prop.painted('int_block_root')) return;
  const band = (flat) => {
    const pts = [], n = 16, R = 0.99;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, k = R / Math.pow(Math.abs(Math.cos(a)) ** 8 + Math.abs(Math.sin(a)) ** 8, 1 / 8), u = Math.cos(a) * k, v = Math.sin(a) * k, w = 0.59 + 0.08 * Math.sin(a * 3);   // (clear of the inlay in the middle of each face)
      pts.push(flat ? new THREE.Vector3(u, 0.95 + w * 0.9, v) : new THREE.Vector3(-w * 0.95, 0.97 + v * 0.96, u));
    }
    o.prop.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 28, 0.085, 4, true), flat ? KIT.root : 0x7a5638);
  };
  band(true); band(false);
}
export function plateParts(P, variant) {
  const o = parts();
  if (!o.prop.painted(variant === 'hold' ? 'int_plate_hold' : 'int_plate')) {
    o.wall.cyl(0.8, 0.8, 0.1, P.rock, { seg: 10, y: 0.05 });
    if (variant === 'hold') OVERLAY['plate:hold'](o, P);
    else o.wall.disc(0.45, P.key, { seg: 6, rx: -Math.PI / 2, y: 0.102, outline: false });
  }
  if (variant !== 'hold') o.decal.add(new THREE.PlaneGeometry(1.5, 1.5), 0xffffff, { rx: -Math.PI / 2, y: 0.105, uv: 'own', outline: false });
  return o;
}
export function switchParts(P, variant) {
  const o = parts();
  if (o.prop.painted(variant === 'on' ? 'int_switch_on' : 'int_switch')) return o;
  o.prop.cyl(0.22, 0.3, 0.6, P.rock, { seg: 6, y: 0.3 });
  if (variant === 'on') OVERLAY['switch:on'](o, P);
  else o.prop.octa(0.3, KIT.crystal, { y: 0.98, sy: 1.4, glow: 0.6 });
  return o;
}
export function key_smallParts() {
  const o = parts();
  if (o.prop.painted('item_key')) return o;
  o.prop.ico(0.09, KIT.brass, { x: -0.13, sz: 0.3, glow: 0.2 });            // the leaf bow
  o.prop.box(0.26, 0.04, 0.04, KIT.brass, { x: 0.06, glow: 0.2 });
  o.prop.box(0.05, 0.09, 0.04, KIT.brass, { x: 0.16, y: -0.05, glow: 0.2 });
  return o;
}
export function key_bigParts(P) {
  const o = parts();
  o.prop.torus(0.14, 0.04, KIT.brass, { ts: 10, x: -0.26, glow: 0.2 });   // the spiral bow
  o.prop.box(0.5, 0.07, 0.07, KIT.brass, { x: 0.1, glow: 0.2 });
  o.prop.box(0.1, 0.16, 0.07, KIT.brass, { x: 0.3, y: -0.09, glow: 0.2 });
  o.prop.box(0.06, 0.3, 0.02, P.accent, { x: -0.1, y: -0.15, rz: 0.3, outline: false });   // the ribbon
  return o;
}
function chest(o, w, h, d, trim, P) {
  o.prop.box(w, h, d, KIT.wood, { y: h / 2 });
  o.prop.cyl(d / 2, d / 2, w, KIT.woodDark, { seg: 6, t0: 0, tl: Math.PI, rz: Math.PI / 2, y: h });   // the domed lid
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) o.prop.box(0.1, h + d / 2 + 0.02, d + 0.04, trim, { x, y: (h + d / 2) / 2, outline: false });
  return o;
}
// The map and chime are authored in the closed chest frame. Move them to the hinge with the lid.
function chestLid(name, P, variant) {
  const o = parts();
  if (fitting(o, name) && variant) OVERLAY['chest_small:' + variant](o, P, new THREE.Matrix4().makeTranslation(0, -0.45, 0.35));
  return o;
}
addPieces({
  chest_small_lid: { build: (P, variant) => chestLid('chest_small_lid', P, variant) },
  chest_big_lid: { build: (P) => chestLid('chest_big_lid', P) },
});
export function chest_smallParts(P, variant) {
  const o = parts();
  if (fitting(o, 'chest_small')) return o;
  chest(o, 1.0, 0.45, 0.7, KIT.brass, P);
  o.prop.ico(0.09, KIT.brass, { y: 0.42, z: 0.37, sz: 0.4 });            // the leaf clasp
  if (variant) OVERLAY['chest_small:' + variant](o, P);
  return o;
}
export function chest_bigParts(P) {
  const o = parts();
  if (fitting(o, 'chest_big')) return o;
  chest(o, 1.4, 0.6, 0.9, 0xe0b84e, P);
  o.prop.box(1.2, 0.05, 0.92, 0xffe9a8, { y: 0.6, glow: 0.8, outline: false });   // the seam glow
  o.prop.disc(0.18, P.accent, { seg: 8, rx: -Math.PI / 2 + 0.6, y: 0.98, z: 0.15, glow: 0.4, outline: false });   // the lid spiral
  return o;
}
export function cracked_floorParts() {
  const o = parts();
  o.crack.add(new THREE.PlaneGeometry(1.6, 1.6), 0xffffff, { rx: -Math.PI / 2, y: 0.02, uv: 'own', outline: false });
  return o;
}
export function rubbleParts(P) {
  const o = parts();
  if (o.prop.painted('int_rubble_a') && o.prop.painted('int_rubble_b')) {   // two heaps, one or the other by how it lies; merged with its own geometry for ink
    const by = new THREE.Color(P.rock), tint = [by.r / 0.429, by.g / 0.376, by.b / 0.309];   // painted among home's roots; elsewhere as much paler or pinker as that place's stone is
    for (const { attributes: { color: c } } of o.prop.parts) for (let i = 0; i < c.count; i++) if (c.getX(i) > c.getY(i)) c.setXYZ(i, ...[c.getX(i), c.getY(i), c.getZ(i)].map((v, k) => Math.min(1, v * tint[k])));   // (not its moss)
    o.prop.ol = o.prop.parts.slice();
    o.prop.pick = (p) => [o.prop.parts[Math.floor((p.rot || 0) * 10) & 1]];
    return o;
  }
  o.prop.ico(0.3, P.rock, { x: -0.25, y: 0.2, jitter: 0.25, seed: 1, sy: 0.7 });
  o.prop.ico(0.22, P.rock, { x: 0.3, y: 0.14, z: 0.15, jitter: 0.3, seed: 2, sy: 0.7 });
  o.prop.ico(0.16, P.rock, { x: 0.05, y: 0.1, z: -0.3, jitter: 0.3, seed: 3, sy: 0.7 });
  return o;
}
export function leverParts(P) {
  const o = parts();
  if (o.prop.painted('int_lever')) return o;
  o.prop.cyl(0.3, 0.3, 0.2, P.rock, { seg: 6, y: 0.1 });
  return o;
}
export function lever_armParts(P) {
  const o = parts();
  if (o.prop.painted('int_lever_arm')) return o;
  o.prop.box(0.08, 0.9, 0.08, KIT.wood, { y: 0.4, rx: 0.45, z: 0.2 });       // the arm (tilted toward +z: at rest)
  o.prop.ico(0.1, P.accent, { y: 0.8, z: 0.39 });
  return o;
}
export function signParts() {
  const o = parts();
  if (o.prop.painted('int_sign')) return o;
  o.prop.box(0.1, 2.3, 0.1, KIT.woodDark, { x: -0.45, y: 1.15 });
  o.prop.box(0.75, 0.08, 0.08, KIT.woodDark, { x: -0.1, y: 2.25 });
  o.prop.box(0.8, 0.5, 0.06, KIT.wood, { x: 0.05, y: 1.85 });
  return o;
}
export function pedestal_rootParts(P) {
  const o = parts();
  if (o.prop.painted('int_pedestal_root')) return o;
  o.prop.lathe([[0.4, 0], [0.34, 0.2], [0.3, 0.6], [0.36, 0.8], [0.001, 0.8]], P.rock, { seg: 6 });
  o.prop.box(0.12, 0.7, 0.12, KIT.root, { x: 0.3, y: 0.3, rz: 0.35 });
  o.prop.box(0.12, 0.6, 0.12, KIT.root, { x: -0.18, z: 0.26, y: 0.25, rx: -0.35, rz: -0.2 });
  return o;
}
export function stair_warpParts(P) {
  const o = parts();
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; o.prop.tetra(0.1, P.accent, { x: Math.sin(a) * 0.85, z: Math.cos(a) * 0.85, y: 0.04, sy: 0.5, glow: 1, outline: false }); }
  return o;
}
const BUILDERS = {
  wall: wallParts, wall_corner: wall_cornerParts, arch: archParts, door_leaf: door_leafParts, door_locked: door_lockedParts,
  door_boss: door_bossParts, door_glowbud: door_glowbudParts, pillar: pillarParts, stairs: stairsParts, torch: torchParts,
  lantern_wall: lantern_wallParts, brazier: brazierParts, crate: crateParts, barrel: barrelParts, block: blockParts,
  plate: plateParts, switch: switchParts, key_small: key_smallParts, key_big: key_bigParts, chest_small: chest_smallParts,
  chest_big: chest_bigParts, cracked_floor: cracked_floorParts, rubble: rubbleParts, lever: leverParts, lever_arm: lever_armParts, sign: signParts,
  pedestal_root: pedestal_rootParts, stair_warp: stair_warpParts,
};
/** a piece's (or variant's, 'chest_small:map') parts for palette colours P (kitColours) */
export function pieceParts(name, P) {
  const [base, variant] = name.split(':');
  const f = BUILDERS[base] || (ADDED[base] && ADDED[base].build);
  if (!f) throw new Error(`no interior piece ${name}`);
  return f(P, variant || null);
}
/** the triangles of a piece's code model (every material) */
export function pieceTris(name, P = kitColours()) {
  const o = pieceParts(name, P);
  let n = 0;
  for (const k in o) for (const g of o[k].parts) n += g.attributes.position.count / 3;
  for (const k in o) for (const g of o[k].parts) g.dispose();
  return n;
}

// ---------------------------------------------------------------- placement (pure: no Three.js objects)
/** the props each entity glyph stands for: [piece, y over the floor] (the wall-mounted ones are placed by wallMount) */
const GLYPH = {
  X: ['arch'], O: ['arch'], D: ['arch', 'door_leaf'], L: ['arch', 'door_locked'], B: ['arch', 'door_boss'],
  k: ['pedestal_root', ['key_small', 1.05]], '+': ['pedestal_root'], '*': ['pedestal_root'],
  K: ['chest_big'], $: ['chest_big'], H: ['chest_big'], c: ['chest_small'], '&': ['chest_small:map'], '%': ['chest_small:chime'],
  g: ['arch', 'door_glowbud'], p: ['plate'], P: ['plate:hold'], b: ['block'], s: ['switch', 'switch:on'], r: ['lever', ['lever_arm', 0.2]], '^': ['stairs', 'stair_warp'], I: ['pillar'],
  '?': ['sign'], '!': ['brazier'],
};
// Radius includes the hook, flame and ink. A wall can hide the entire lamp only if
// the ray to its centre crosses the wall with a full radius to spare on every side.
const lampBall = new THREE.Sphere(new THREE.Vector3(), 0.9);
function lampInView(p, frustum, eye, walls) {
  const c = lampBall.center.set(p.x + 0.35 * Math.sin(p.rot), p.y + 1.97, p.z + 0.35 * Math.cos(p.rot));
  if (!frustum.intersectsSphere(lampBall)) return false;
  const dx = c.x - eye.x, dz = c.z - eye.z;
  for (const w of walls) {
    if (w.low || eye.y > w.h - 0.2 || c.y + 0.65 > w.h - 0.2 || Math.min(eye.y, c.y - 0.65) < w.h - WALL_H) continue;
    // The ray crossing the inset box implies every point of the fixture is occluded at that fraction.
    const x = w.x - eye.x, z = w.z - eye.z;
    const k = w.hx < w.hz ? x / dx : z / dz;   // parallel rays fail the range check below
    if (k > 0 && k < 1 && Math.abs(x - k * dx) < w.hx - lampBall.radius && Math.abs(z - k * dz) < w.hz - lampBall.radius) return false;
  }
  return true;
}
// Cull the posed bounds, including a margin for the ink. At the wall's centre plane
// every ray to this box must fall in solid stone before it can hide a puzzle piece.
const puzzleBox = new THREE.Box3(), puzzleCentre = new THREE.Vector3(), puzzleSize = new THREE.Vector3();
function puzzleInView(im, i, frustum, eye, walls) {
  im.getMatrixAt(i, _m);
  if (_m.getMaxScaleOnAxis() < 0.005) return false;   // inactive switch or vanished block
  puzzleBox.copy(im.geometry.boundingBox).applyMatrix4(_m);
  return boxInView(frustum, eye, walls);
}
function boxInView(frustum, eye, walls) {
  puzzleBox.expandByScalar(0.055);
  if (!frustum.intersectsBox(puzzleBox)) return false;
  const c = puzzleBox.getCenter(puzzleCentre), r = puzzleBox.getSize(puzzleSize).multiplyScalar(0.5);
  const dx = c.x - eye.x, dz = c.z - eye.z;
  for (const w of walls) {
    if (w.low) continue;
    const x = w.x - eye.x, z = w.z - eye.z;
    const k = w.hx < w.hz ? x / dx : z / dz;
    if (!(k > 0 && k < 1)) continue;
    const y = eye.y + k * (c.y - eye.y);
    if (y - k * r.y < w.h - WALL_H || y + k * r.y > w.h - 0.2) continue;
    if (Math.abs(x - k * dx) + k * r.x < w.hx && Math.abs(z - k * dz) + k * r.z < w.hz) return false;
  }
  return true;
}
const MOUNTED = { t: ['torch'], l: ['lantern_wall', 'lantern_wall:on'] };   // (S-057: a lantern unlit and lit, one shown)
/** a deterministic 0-1 hash of an integer */
const hash = (n) => (((n + 0x9e3779b9) * 2654435761) >>> 0) / 4294967296;
/** snap an angle to the nearest quarter turn */
const quarter = (a) => Math.round(a / (Math.PI / 2)) * (Math.PI / 2);

/** S-060: hidden bridge e's planks (in the order its tiles are listed) and the root ends waiting on the banks it joins */
function bridgeLayout(c, e, out) {
  const T = c.tiles, TW = T.w, half = c.size / 2, own = new Set(e.tiles), floor = (u) => T.lv[u] === T.lv[e.t] && !own.has(u) && (T.cls[u] === FLOOR || T.cls[u] === DOOR);
  e.tiles.forEach((t, nth) => {
    const x = (t % TW) * TILE + 1 - half, z = Math.floor(t / TW) * TILE + 1 - half;
    const alongX = own.has(t - 1) || own.has(t + 1) || (!own.has(t - TW) && !own.has(t + TW) && floor(t - 1) && floor(t + 1));
    out.push({ piece: 'bridge_root', x, y: e.y, z, rot: e.piece ? (hash(t) - 0.5) * 0.05 : alongX ? Math.PI / 2 : 0, id: e.id, nth });
    if (e.piece) { out.at(-1).piece = e.piece; return; }   // (S-077: stones have no root ends on the banks)
    for (const [u, dx, dz] of alongX ? [[t - 1, -1, 0], [t + 1, 1, 0]] : [[t - TW, 0, -1], [t + TW, 0, 1]]) if (floor(u)) out.push({ piece: 'bridge_stub', x: x + dx, y: e.y, z: z + dz, rot: Math.atan2(-dx, -dz), id: e.id });
  });
}

/** S-060b: stair `^` e with a well or steps of its own (kind 'hatch'), and the oil pipe to it: [col, row] corners in its level's tiles (halves too), a metre a piece */
function hatchLayout(e, rot, out) {
  const at = (p) => [e.x + (p[0] - e.col) * TILE, e.z + (p[1] - e.row) * TILE];
  if (e.up) out.push({ piece: 'stair_up', x: e.x, y: e.y, z: e.z, rot, id: e.id });
  else out.push({ piece: 'nook_stairwell', x: e.x, y: e.y, z: e.z, rot, id: e.id }, { piece: 'sealed_hatch', x: e.x - Math.sin(rot), y: e.y, z: e.z - Math.cos(rot), rot, id: e.id });
  if (e.pipe && hasPart('int_oil_pipe')) { pipeLayout(e, e.pipe.map(at), out); return; }
  for (let i = 1; i < (e.pipe || []).length; i++) {
    const [ax, az] = at(e.pipe[i - 1]), [bx, bz] = at(e.pipe[i]), l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l));
    for (let k = 0; k < n; k++) out.push({ piece: 'oil_pipe', x: ax + ((bx - ax) * (k + 0.5)) / n, y: e.y, z: az + ((bz - az) * (k + 0.5)) / n, rot: Math.atan2(bx - ax, bz - az), id: e.id });
  }
}

/** the painted pipe through corners P ([x, z], m): out of the wall, a metre at a time, an elbow at each corner. Part of the dressing: no draw call of its own */
const PIPE_BEND = 0.2;   // from a corner to where its elbow ends (tools/art/cellar/build.py ELBOW)
function pipeLayout(e, P, out) {
  const put = (piece, x, z, rot, sz = 1) => out.push({ piece, x, y: e.y, z, rot, sz, id: e.id, dress: true });
  for (let i = 1; i < P.length; i++) {
    const [ax, az] = P[i - 1], [bx, bz] = P[i], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, rot = Math.atan2(dx, dz);
    const last = i === P.length - 1, run = l - PIPE_BEND - (last ? 0 : PIPE_BEND), n = Math.max(1, Math.round(run));
    for (let k = 0; k < n; k++) { const d = PIPE_BEND + (run * (k + 0.5)) / n; put('oil_pipe', ax + dx * d, az + dz * d, rot, run / n); }
    if (i === 1) put('oil_pipe:riser', ax, az, rot);
    if (last) continue;
    const nx = Math.sign(P[i + 1][0] - bx), nz = Math.sign(P[i + 1][1] - bz);   // (its arms: back the way it came, and on; whichever has the other to its left is the mesh's +z)
    put('oil_pipe:elbow', bx, bz, -dz * nx + dx * nz > 0 ? Math.atan2(-dx, -dz) : Math.atan2(nx, nz));
  }
}

/** S-093: the piece of low wall tile t: `wall_low`, or `wall_low:<sides><corners>`: the sides (NESW) where it goes on, the corners (0-3: NE, SE, SW, NW) it goes round */
function lowPiece(low, t, TW) {
  const d = [-TW, 1, TW, -1], on = d.map((u) => low.has(t + u));
  const more = [...'NESW'].filter((s, i) => on[i]).join('') + d.map((u, i) => (on[i] && on[(i + 1) % 4] && !low.has(t + u + d[(i + 1) % 4]) ? i : '')).join('');
  return more ? 'wall_low:' + more : 'wall_low';
}
/** where the kit goes in dungeon World W → [{ piece, x, y, z, rot, id?, dress? }] (rot: about +y, the piece's +z
 *  turned to face (sin rot, cos rot)). dress: true = static dressing (merged per material) */
export function layoutDungeon(W) {
  const c = W.dungeon, T = c.tiles, TW = T.w, half = W.half, out = [];
  const cx = (t) => (t % TW) * TILE + 1 - half, cz = (t) => Math.floor(t / TW) * TILE + 1 - half;
  const dress = c.dress || { walls: {}, curtains: [] }, posts = new Set();   // (S-062)
  const isWall = (t) => T.lv[t] >= 0 && T.cls[t] === WALL;
  const open = (t) => T.lv[t] >= 0 && T.cls[t] !== WALL && T.cls[t] !== 0;   // floor, gap, solid, door: not wall, not void
  const ent = new Map(Object.values(c.ents).map((e) => [e.t, e])), home = !!W.furniture;
  const shell = { wall: 'home_wall', ceiling: 'home_ceiling', window: 'home_window', arch: 'arch', exit: 'door_leaf', ...((W.data && W.data.shell) || {}) };   // (a home's own: Pip's Nook)
  // Pinch's painted panels have one dressed face. The bare kit still uses its four-sided walls and house beams.
  const tower = shell.ceiling === 'lh_beams' && hasPart('lh_beams');
  if (!tower && shell.ceiling === 'lh_beams') shell.ceiling = 'home_ceiling';
  const crowns = !home && hasPart('crown_root_a');
  const faces = [[TW, 0, 1], [1, 1, 0], [-TW, 0, -1], [-1, -1, 0]];
  const lookAt = (u) => shellLook(dress.walls[c.rooms[T.room[u]]?.id] || W.data?.palette?.wall || W.data?.wall);
  // walls: one per wall tile; a quarter-round post where two open sides meet at a convex corner
  for (let t = 0; t < T.cls.length; t++) {
    if (!isWall(t)) continue;
    const x = cx(t), z = cz(t), k = W.cellAt(x, z), y = c.cells.H[k] - WALL_H;
    const N = open(t - TW), S = open(t + TW), E = open(t + 1), Wt = open(t - 1);
    // A jamb needs the full wall face behind it, even where an exit has floor on only one side.
    const jamb = crowns && [t - TW, t + TW, t - 1, t + 1].some((u) => T.cls[u] === DOOR);
    const corner = !jamb && [[E, S, t + TW + 1, 0], [E, N, t - TW + 1, Math.PI / 2], [Wt, N, t - TW - 1, Math.PI], [Wt, S, t + TW - 1, -Math.PI / 2]]
      .find(([a, b, d]) => a && b && open(d) && !(N && S) && !(E && Wt));
    if (tower) {
      const rot = S ? 0 : N ? Math.PI : E ? Math.PI / 2 : -Math.PI / 2;
      out.push({ piece: shell.wall, x, y, z, rot });
      // The outer beams meet the diagonal panels below.
      const side = E ? 1 : -1;
      if (!N && !S && (E || Wt) && open(t - TW + side) && open(t + TW + side)) {
        out.push({ piece: 'lh_beams_corner', x: x + side, y, z, rot });
      }
      continue;
    }
    if (home) { out.push({ piece: shell.wall, x, y, z, rot: 0 }); continue; }
    if (c.low?.has(t)) { posts.add(t); out.push({ piece: lowPiece(c.low, t, TW), x, y, z }); continue; }   // S-093
    if (crowns) {
      // A free-standing wall can face two rooms. Omit buried faces and the sides inside a door jamb.
      for (const [d, dx, dz] of faces) {
        const u = t + d;
        if (!open(u) || T.cls[u] === DOOR) continue;
        const tile = corner ? 'corner' : 'abc'[Math.floor(hash(t * 17 + d) * 3)];
        out.push({ piece: 'crown_' + lookAt(u) + '_' + tile, dress: true, y,
          x: corner ? x : x + dx, z: corner ? z : z + dz, rot: corner ? corner[3] : Math.atan2(dx, dz) });
        if (corner) break;
      }
    }
    if (corner) posts.add(t);
    out.push(corner ? { piece: 'wall_corner', x, y, z, rot: corner[3] } : { piece: 'wall', x, y, z, rot: 0 });
  }
  // S-062: the faces toward a room whose walls wear another set (a round post is all of that room's), and the roots hanging from the ceilings
  c.rooms.forEach((R) => {
    const set = dress.walls[R.id] && (Object.hasOwn(KIT_TEX, texSet(dress.walls[R.id])) ? texSet(dress.walls[R.id]) : 'wall_stone');
    if (set) for (const p of out) if (p.piece === 'wall_corner') { const t = W.tileAt(p.x, p.z); if ([t - TW, t + TW, t - 1, t + 1].some((u) => c.rooms[T.room[u]] === R)) p.piece += ':' + set; }
    if (set) for (const t of R.cells) for (const [u, rot] of [[t - TW, 0], [t + TW, Math.PI], [t - 1, Math.PI / 2], [t + 1, -Math.PI / 2]]) {
      if (isWall(u) && !posts.has(u)) out.push({ piece: 'wall_face:' + set, x: cx(u), y: c.cells.H[W.cellAt(cx(u), cz(u))] - WALL_H, z: cz(u), rot });
    }
  });
  dress.curtains.forEach((q, i) => out.push({ piece: 'root_curtain', x: q.x, y: q.y, z: q.z, rot: hash(i * 31) * 6, id: 'curtain:' + i, room: q.room }));
  for (const q of dress.props || []) out.push({ piece: q.piece, x: q.x, y: q.y, z: q.z, rot: q.rot, dress: true });   // S-077
  for (const q of dress.roots || []) {
    // The hanging tip rides on the Lantern chest's crown. Give it the chest's id so it can rise with the lid.
    const chest = Assets.gltf.kit_chests_doors && q.piece === 'spark_root' && Object.values(c.ents).find((e) => e.x === q.x && e.z === q.z && e.y === q.y);
    out.push({ piece: q.piece, x: q.x, y: q.y, z: q.z, rot: 0, ...(chest ? { id: chest.id } : { dress: true }) });
  }
  // entities: doors (an arch and its leaf), the props on their tiles, torches and lanterns on the wall beside them
  for (const e of Object.values(c.ents)) {
    const t = e.t, x = e.x, z = e.z, y = e.y, room = c.rooms.find((r) => r.id === e.room);
    if (MOUNTED[e.glyph]) {
      const m = wallMount(c, e);
      for (const piece of MOUNTED[e.glyph]) out.push({ piece, x: m.x, y, z: m.z, rot: Math.atan2(m.dx, m.dz), id: e.id });
      continue;
    }
    if (e.kind === 'window') {
      const f = wallFace(c, t);
      out.push({ piece: shell.window, x: f.x, y, z: f.z, rot: Math.atan2(f.dx, f.dz), id: e.id });
      continue;
    }
    if (e.kind === 'stair') {   // S-056a: a stair out of the house, and the lid js/dungeon-mod.js takes off it
      for (const piece of ['nook_stairwell', 'nook_lid']) out.push({ piece, x, y, z, rot: e.facing ?? 0, id: e.id });
      continue;
    }
    if (e.kind === 'bridge') { bridgeLayout(c, e, out); continue; }
    if (e.kind === 'hatch') { hatchLayout(e, propRot(c, e), out); continue; }
    let list = e.kind === 'solid' ? [e.piece || 'crate'] : e.kind === 'pitplate' ? ['pitplate'] : GLYPH[e.glyph] || (T.cls[t] === DOOR ? ['arch'] : e.piece ? [] : null);
    if (list && e.piece && e.kind !== 'solid') list = [...list.filter((p) => p === 'arch' && e.arch !== false), ...(Array.isArray(e.piece) ? e.piece : [e.piece])];   // S-060: its own look (S-060b: or several, [name, y] one off the floor)
    if (!list) continue;
    let rot = 0;
    if (T.cls[t] === DOOR) {
      // the passage runs along z when the wall runs along x (walls east and west); the leaf faces its own room
      const alongZ = isWall(t - 1) || isWall(t + 1);
      const d = room ? (alongZ ? room.centre.z - z : room.centre.x - x) : 1;
      rot = alongZ ? (d < 0 ? Math.PI : 0) : (d < 0 ? -Math.PI / 2 : Math.PI / 2);
    } else rot = propRot(c, e);
    for (const p of list) {
      let [piece, dy] = Array.isArray(p) ? p : [p, 0];
      if (home && piece === 'arch') piece = shell.arch;
      if (crowns && piece === 'arch') {
        for (const side of [rot, rot + Math.PI]) {
          const dx = Math.round(Math.sin(side)), dz = Math.round(Math.cos(side)), u = t + dx + dz * TW;
          if (T.cls[u] === DOOR || !open(u)) continue;
          out.push({ piece: 'crown_' + lookAt(u) + '_c', keystone: true, x: x + dx, y, z: z + dz, rot: side, dress: true });
        }
      }
      out.push({ piece, x, y: y + dy, z, rot, id: e.id });
      if (Assets.gltf.kit_chests_doors && (piece === 'chest_big' || piece === 'chest_small' || piece.startsWith('chest_small:'))) {
        const big = piece === 'chest_big', back = big ? 0.45 : 0.35;
        out.push({ piece: piece.replace(/^chest_(small|big)/, '$&_lid'), x: x - Math.sin(rot) * back,
          y: y + dy + (big ? 0.6 : 0.45), z: z - Math.cos(rot) * back, rot, id: e.id });
      }
    }
    // a home's way out is a shut door, a little outside the middle of its tile (the recipe's box behind it is solid)
    if (home && (e.glyph === 'X' || e.kind === 'deck')) out.push({ piece: shell.exit, x: x - Math.sin(rot) * 0.15, y, z: z - Math.cos(rot) * 0.15, rot, id: e.id });
  }
  if (home) {
    for (const r of c.rooms) for (const t of r.cells) out.push({ piece: shell.ceiling, x: cx(t), y: T.y[t], z: cz(t), rot: 0 });
    // At each chamfer the beam runs east-west through the midpoint, one metre in along each axis.
    if (tower) for (const f of W.furniture) if (f.piece === 'lh_corner') {
      const side = Math.sign(Math.sin(f.rot));
      out.push({ piece: 'lh_beams_corner', x: f.x + side, y: f.y, z: f.z + Math.sign(Math.cos(f.rot)), rot: side * Math.PI / 2 });
    }
    return out.concat(W.furniture);
  }
  // a raised floor's edges (S-059): a rise of 2 digits or more is a hop, never a walk
  for (let t = 0; t < T.cls.length; t++) {
    if (T.room[t] < 0 || T.cls[t] === GAP) continue;
    for (const [u, dx, dz] of [[t - TW, 0, -1], [t + TW, 0, 1], [t - 1, -1, 0], [t + 1, 1, 0]]) {
      if (T.room[u] !== T.room[t] || T.cls[u] === GAP || T.dig[t] - T.dig[u] < 2) continue;
      // The +x end owns the outside bend when the next side drops to the same floor.
      const along = dz - dx * TW;
      const same = (v, h) => T.room[v] === T.room[t] && T.cls[v] !== GAP && T.dig[v] === T.dig[h];
      const corner = same(t + along, u);
      const bend = same(t + along, t) && same(u + along, t);
      const skip = same(t - along, t) && same(u - along, t);
      const dive = T.cls[t + along] === GAP;
      out.push({ piece: 'ledge', x: cx(t) + dx, y: T.y[u], z: cz(t) + dz, rot: Math.atan2(dx, dz), sy: ((T.y[t] - T.y[u]) / LEDGE_H), corner, bend, skip, dive });
    }
  }
  out.push(...loosePlaces(c));   // S-093
  // the static dressing: rubble in some room corners (plain floor between two walls), cracked floor on a few tiles
  for (let t = 0; t < T.cls.length; t++) {
    if (T.lv[t] < 0 || T.cls[t] !== FLOOR || ent.has(t) || T.room[t] < 0 || c.rough?.has(t)) continue;
    const g = String.fromCharCode(T.g[t]);
    if (g !== '.' && !(g >= '1' && g <= '9')) continue;
    const N = isWall(t - TW), S = isWall(t + TW), E = isWall(t + 1), Wt = isWall(t - 1), h = hash(t);
    const near = [t - TW, t + TW, t - 1, t + 1].some((u) => T.cls[u] === DOOR || ent.has(u));
    if ((N || S) && (E || Wt) && !near) {
      if (h < 0.6) {
        const x = cx(t) + (E ? 0.45 : -0.45), z = cz(t) + (S ? 0.45 : -0.45), q = { piece: 'rubble', x, y: T.y[t], z, rot: h * 20, dress: true };
        const by = W.hAt ? [W.hAt(x - 0.3, z) - W.hAt(x + 0.3, z), W.hAt(x, z - 0.3) - W.hAt(x, z + 0.3)] : [0, 0];
        if (by[0] || by[1]) { q.y = W.hAt(x, z); q.up = new THREE.Vector3(by[0], 0.6, by[1]).normalize(); }   // where the floor climbs it lies along the slope, not under it
        out.push(q);
      }
    } else if (!near && hash(t * 7 + 3) < 0.05) out.push({ piece: 'cracked_floor', x: cx(t), y: T.y[t], z: cz(t), rot: quarter(h * 8), dress: true });
  }
  return out;
}

// ---------------------------------------------------------------- the kit (materials, instanced meshes)
/** the flame strip's F-canvas fallback: six frames of two layered teardrops (#f2b45a under #ffe9a8), each a little
 *  taller or leaning, 64 × 128 per frame */
function flameStrip() {
  const fw = 64, fh = 128, cv = document.createElement('canvas');
  cv.width = fw * FLAME.frames; cv.height = fh;
  const x = cv.getContext('2d');
  const drop = (cxp, base, w, h, lean, col) => {
    x.fillStyle = col;
    x.beginPath();
    x.moveTo(cxp + lean, base - h);
    x.bezierCurveTo(cxp + w * 0.9, base - h * 0.45, cxp + w, base, cxp, base);
    x.bezierCurveTo(cxp - w, base, cxp - w * 0.9, base - h * 0.45, cxp + lean, base - h);
    x.fill();
  };
  for (let f = 0; f < FLAME.frames; f++) {
    const k = Math.sin((f / FLAME.frames) * Math.PI * 2), c0 = f * fw + fw / 2;
    drop(c0, fh - 8, 26, 100 + k * 8, k * 5, '#f2b45a');
    drop(c0, fh - 12, 15, 62 + k * 6, k * 3, '#ffe9a8');
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.fallback = true;
  return t;
}

/** a piece's GLB (Assets.makeModel('int_<name>'), the owner's art) as [{ geo, mat }] in the piece's frame (out.mats: the
 *  toon materials makeModel made for it, the kit's to free), or null */
function modelParts(name, occ) {
  let m = null;
  try { m = makeModel((ADDED[name] && ADDED[name].slot) || 'int_' + name, { occ }); } catch (e) { m = null; }
  if (!m) return null;
  m.group.updateMatrixWorld(true);
  const out = [];
  m.group.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || !o.material || !o.material.isMeshToonMaterial) return;
    const g = o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    out.push({ geo: g, mat: o.material });
  });
  if (!out.length) { for (const mat of m.materials || []) mat.dispose(); return null; }
  out.mats = m.materials || [];
  return out;
}
/** a wall / floor set's key from a manifest key or a palette field ('wall_moss_hd', 'wall_moss_hd_lo' → 'wall_moss') */
export function texSet(k) { return String(k ?? '').replace(/_lo$/, '').replace(/_hd$/, ''); }

/** instance slot sl at _p, _q, _s; its mesh's culling sphere (and its hull's) is measured again */
function place(sl) {
  sl.mesh.setMatrixAt(sl.i, _m.compose(_p, _q, _s));
  sl.mesh.instanceMatrix.needsUpdate = true;
  for (const m of [sl.mesh, sl.mesh.userData.hull]) if (m) m.boundingSphere = null;
}

export class InteriorKit {
  /** P: the dungeon palette (W.palette: its colours); o: { wall, floor } texture sets (KIT_TEX keys, default
   *  wall_stone), card: the billboard key of a house's painted window (windowCard) */
  constructor(Pal, o = {}) {
    this.P = kitColours(Pal && Pal.colours);
    this.wallKey = Object.hasOwn(KIT_TEX, texSet(o.wall)) ? texSet(o.wall) : 'wall_stone';
    this.floorKey = Object.hasOwn(KIT_TEX, texSet(o.floor)) ? texSet(o.floor) : this.wallKey;
    this.windowKey = o.card || null;
    this.wash = o.wash ? _c.set(o.wash).toArray() : [1, 1, 1];   // S-077: over every wall and the floor
    const floorTex = this.tex(this.floorKey);
    const flame = this.card('card_fx_torchflame', flameStrip);
    flame.repeat.set(1, 1);
    this.mats = {
      wall: this.wear(toonMat({ map: this.tex(this.wallKey), glow: true, occ: true }), this.wallKey),
      floor: this.washed(toonMat({ map: floorTex, nearFade: false })),
      prop: toonMat({ glow: true }),
      propOcc: toonMat({ glow: true, occ: true }),
      flame: toonMat({ map: flame, vc: false, glow: true, ...(hasPart('int_torch') ? { glowBase: 0.2, color: 0xff904c } : { glowBase: 0.45 }), side: THREE.DoubleSide, rim: 0 }),
      decal: Assets.has('billboards', 'decal_plate') ? toonMat({ map: this.card('decal_plate'), vc: false, side: THREE.DoubleSide, rim: 0 }) : null,
      bud: Assets.has('billboards', 'decal_glowbud_door') ? toonMat({ map: this.card('decal_glowbud_door'), vc: false, glow: true, glowBase: 0.4, glowLum: [0.74, 0.86], side: THREE.DoubleSide, rim: 0, occ: true }) : null,
      crack: Assets.has('billboards', 'fx_crack') ? toonMat({ map: this.card('fx_crack'), vc: false, side: THREE.DoubleSide, rim: 0 }) : null,
      ol: outlineMat({ ...TP.outline.prop }),
      olDress: outlineMat({ ...TP.outline.prop, far: [1e6, 2e6] }),   // the merged dressing's hull: one instance at the world's middle, whose distance is not the pieces' own (fog takes what is far)
      olOcc: outlineMat({ ...TP.outline.prop, occ: true }),   // the hull of a piece that dithers away in front of Pip (a uniform: the same program)
    };
    for (const k of ['flame', 'decal', 'crack', 'bud']) if (this.mats[k]) { this.mats[k].alphaTest = 0.4; this.mats[k].userData.card = true; }
    this.mats.flame.defines = { ...this.mats.flame.defines, FOG_CAP: LAMP_FOG };   // S-060b: a torch, too, is seen from across a dark room (R6)
    for (const [k, m] of Object.entries(this.mats)) if (m) m.name = 'int_' + k;
    this.flameTex = flame;
    this.root = new THREE.Group();
    this.root.name = 'interiorKit';
    this.meshes = [];           // every InstancedMesh (body and hull)
    this.geos = [];             // the geometries the kit made (freed with it)
    this.slots = {};            // entity id → [{ piece, mesh, i }] (S-052 moves the instances: doors, lids, levers)
    this.lampBatches = [];
    this.counts = {};           // piece → instances placed
    this.models = [];           // pieces drawn from a GLB
    this.glbMats = new Set();   // the toon materials makeModel made for them
    this.t = 0;
    this.curtains = [];         // S-062: the hanging roots { id, room, k: how much of them shows } (update)
    // a deferred texture (an _hd file arriving after the title, a quality change) takes its slot: the map changes, the
    // program does not
    this.offTex = Assets.onTex((key) => {
      const base = String(key).replace(/_hd$/, '').replace(/_lo$/, '');
      if (base === this.wallKey) this.wear(this.mats.wall, base);
      if (this.mats['wall:' + base]) this.wear(this.mats['wall:' + base], base);
      if (base === this.floorKey) this.mats.floor.map = this.tex(this.floorKey);
      if (this.windowTex && this.windowKey && base.replace(/_night$/, '') === this.windowKey) {   // the painted window, over its canvas
        const old = this.windowTex, on = this.night;
        this.mats.window.map = this.windowTex = windowCard(this.windowKey);
        old.dispose(); this.night = null; this.setNight(!!on);
      }
    });
  }
  /** S-062: wall material `m` wears texture set `set` (its painting, tinted: KIT_TINT; or its flat colour) → m */
  wear(m, set) {
    m.map = this.tex(set);
    m.color.setRGB(...((!m.map.userData.fallback && KIT_TINT[set]) || [1, 1, 1]));
    return this.washed(m);
  }
  washed(m) { m.color.r *= this.wash[0]; m.color.g *= this.wash[1]; m.color.b *= this.wash[2]; return m; }
  /** the wall material piece `piece` wears: the dungeon's own; S-062: a room's own set (`wall_face:<set>`, `wall_corner:<set>`), and the kit's stone
   *  for a plate among root walls, whose painting would make it a patch of wall on the floor */
  wallOf(piece) {
    const [base, set] = piece.split(':');
    if (set && (base === 'wall_face' || base === 'wall_corner')) return this.wallMat(set);
    return this.wallMat(base === 'plate' && KIT_TINT[this.wallKey] ? 'wall_stone' : this.wallKey);
  }
  /** S-062: the wall material of another texture set (a room's own walls): the wall's program, its light parts glowing (KIT_GLOW) */
  wallMat(set) {
    if (set === this.wallKey) return this.mats.wall;
    const k = 'wall:' + set, G = KIT_GLOW[set];
    if (!this.mats[k]) {
      this.mats[k] = this.wear(toonMat({ map: this.tex(set), glow: true, occ: true, ...(G ? { glowBase: G.k, glowLum: G.lum } : {}) }), set);
      this.mats[k].name = 'int_' + k;
    }
    return this.mats[k];
  }
  /** card material k: made on first use (`fire`, `window`, `pulse`, `lamp`: a kit whose pieces have none never makes them) */
  cardMat(k) {
    if ((k === 'pulse' || k === 'lamp') && !this.mats[k]) {
      const m = (this.mats[k] = toonMat({ glow: true, occ: true, glowBase: k === 'pulse' ? PULSE_GLOW[1] : 1 }));
      if (k === 'lamp') m.defines = { ...m.defines, FOG_CAP: LAMP_FOG };   // (js/sky.js's fog: a program of its own, warmed with the realm)
      m.name = 'int_' + k;
    }
    if (this.mats[k] || (k !== 'fire' && k !== 'window')) return this.mats[k];
    const map = k === 'fire' ? this.flameTex : windowCard(this.windowKey);
    const m = (this.mats[k] = toonMat({ map, color: k === 'fire' ? 0xffa860 : 0xffffff, vc: false, glow: true, glowBase: k === 'fire' ? FIRE_GLOW[0] : 0.7, side: THREE.DoubleSide, rim: 0 }));
    m.alphaTest = 0.4;
    m.userData.card = true;
    m.name = 'int_' + k;
    if (k === 'window') { this.windowTex = map; this.night = null; }
    return m;
  }
  /** the window cards show the day or the night half */
  setNight(on) {
    if (!this.windowTex || this.night === on) return;
    this.night = on;
    this.windowTex.offset.x = on ? 0.5 : 0;
    const [day, dark] = this.windowTex.userData.painted ? [0.05, 0.3] : [0.7, 0.45];   // (a painting has its own light: less glow, or it washes out)
    this.mats.window.userData.glowK.value.x = on ? dark : day;
  }
  /** a wall / floor set's texture (its _hd file, else its F-flat colour) */
  tex(key) {
    const t = Assets.tex(key + '_hd', { color: KIT_TEX[key] });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  /** a billboard card's texture, cloned (its own repeat / offset; the image is shared), or make() */
  card(key, make = null) {
    const src = Assets.billboards[key];
    if (src) { const t = src.clone(); t.needsUpdate = true; return t; }
    return make ? make() : null;
  }

  /** the instanced meshes for `layout` (layoutDungeon) under this.root → this.root */
  build(layout) {
    const byPiece = new Map(), dress = new Map();
    if (layout.some((p) => p.piece.startsWith('crown_'))) this.P.shell = shellLook(this.wallKey);
    for (const p of layout) {
      const m = p.dress ? dress : byPiece;
      // Only the painted lids differ. The three bodies can share an instance batch.
      const key = Assets.gltf.kit_chests_doors && p.piece.startsWith('chest_small:') ? 'chest_small' : p.piece;
      if (!m.has(key)) m.set(key, []);
      m.get(key).push(p);
      this.counts[p.piece] = (this.counts[p.piece] || 0) + 1;
    }
    if (byPiece.has('nook_wall') && hasPart('nook_rib_a') && hasPart('nook_rib_b')) {
      ADDED.nook_wall.ribs(byPiece);
    }
    for (const [piece, list] of byPiece) {
      if (piece === 'ledge' && hasPart('int_ledge') && hasPart('int_ledge_corner')) {
        this.draw(piece, ledgeParts(this.P, list), [{ piece, x: 0, y: 0, z: 0, id: 'root:ledge' }], true);
        continue;
      }
      const glb = piece === 'door_glowbud' ? modelParts(piece, true) : undefined;
      if (glb !== null) { this.instance(piece, list, glb); if (piece === 'root_curtain') this.curtains = list.map((p) => ({ id: p.id, room: p.room, k: 0 })); continue; }
      const P = list.map(budPlaces);   // S-057: the code bud, in pieces that can move; S-062: the painted door once its art is there
      if (this.mats.bud) { this.instance('bud_leaf', P.flatMap((x) => x.leaves), null); continue; }
      this.instance('bud_petal', P.flatMap((x) => x.petals), null);
      this.instance('bud_root', P.flatMap((x) => x.roots), null);
    }
    // a dressing piece with a GLB in its slot is instanced with it (its own materials can't join the merged mesh)
    for (const [piece, list] of [...dress]) {
      const base = piece.split(':')[0], glb = modelParts(base, !!pieceDef(base).occ);
      if (glb) { this.instance(piece, list, glb); dress.delete(piece); }
    }
    if (dress.size) this.merged(dress);
    this.root.updateMatrixWorld(true);
    return this.root;
  }
  /** one piece's placements: an InstancedMesh per material (and a hull for the outlined prop parts). A GLB in the base
   *  piece's slot (glb: modelParts' result, looked up when undefined) replaces the code model; a variant draws its
   *  overlay (OVERLAY) over it */
  instance(piece, list, glb = undefined) {
    const base = piece.split(':')[0], occ = !!pieceDef(base).occ;
    if (glb === undefined) glb = modelParts(base, occ);
    if (glb) {
      if (!this.models.includes(base)) this.models.push(base);
      for (const mat of glb.mats) this.glbMats.add(mat);
      for (const { geo, mat } of glb) this.mesh(piece, geo, mat, list, null);
      const over = overlayOf(piece);
      if (over) { const o = parts(); over(o, this.P); this.draw(piece, o, list, occ); }
      return;
    }
    this.draw(piece, pieceParts(piece, this.P), list, occ);
  }
  /** a piece's code parts (by material) as instanced meshes at list's placements */
  draw(piece, o, list, occ) {
    for (const k of ['wall', 'prop', ...CARDS]) {
      if (o[k].empty) continue;
      const mat = k === 'prop' ? (occ ? this.mats.propOcc : this.mats.prop) : k === 'wall' ? this.wallOf(piece) : this.cardMat(k);
      if (!mat) { o[k].build(false); continue; }
      const { geo, ol } = o[k].build(k === 'prop' || k === 'lamp');
      const im = this.mesh(piece + (k === 'prop' || k === 'wall' ? '' : '_' + k), geo, mat, list, ol, occ ? this.mats.olOcc : this.mats.ol);
      // The dungeon spans many rooms. Keep one draw per material, with its visible lamps first.
      const structure = this.P.shell && /^(arch|pillar|root_stair|root_lift|stair_up)$/.test(piece);
      const puzzle = structure || piece.startsWith('nook_wall:rib_') || /^(nook_stairwell|nook_lid|sealed_hatch|wick_wheel|wick_rim|pitplate|sign|heartwood|spark_root|root_curtain|bridge_root|bridge_stub|pedestal_root|ledge|block|lever|lever_arm|plate|switch|chest_(small|big)(_lid)?|door_(locked|leaf|boss))(:|$)/.test(piece);
      if ((puzzle || (o.prop.paintedLamp && list.length > 1)) && list.every((p) => p.id)) {
        if (puzzle) { geo.computeBoundingBox(); im.frustumCulled = false; if (im.userData.hull) im.userData.hull.frustumCulled = false; }
        this.lampBatches.push({ im, puzzle, slots: list.map((p) => this.slots[p.id].find((s) => s.mesh === im && s.p === p)) });
      }
    }
  }
  /** an InstancedMesh of geo / mat at each placement (+ its outline hull, olMat, sharing the matrices) */
  mesh(name, geo, mat, list, olGeo, olMat = this.mats.ol) {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => {
      _q.setFromAxisAngle(_n.set(0, 1, 0), p.rot || 0);
      _m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(1, p.sy || 1, 1));
      im.setMatrixAt(i, _m);
      im.setColorAt(i, _c.setHex(0xffffff));
      if (p.id) (this.slots[p.id] || (this.slots[p.id] = [])).push({ piece: p.piece, mesh: im, i, p });
    });
    this.finish(im, 'int_' + name.replace(':', '_'));
    this.geos.push(geo);
    if (olGeo) {
      const om = new THREE.InstancedMesh(olGeo, olMat, list.length);
      om.instanceMatrix = im.instanceMatrix;
      om.raycast = () => {};
      this.finish(om, im.name + '_ol');
      im.userData.hull = om;
      this.geos.push(olGeo);
    }
    return im;
  }
  finish(im, name) {
    im.name = name;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    im.castShadow = false; im.receiveShadow = true;
    im.matrixAutoUpdate = false;
    im.userData.cull = { dist: Infinity };   // world-space instances at the origin: never culled by the origin's distance
    this.root.add(im);
    this.meshes.push(im);
  }
  /** the static dressing: every placement baked into one geometry per material, drawn as one instance at the origin
   *  (the instanced materials and programs; no extra program for a plain mesh) */
  merged(dress) {
    const acc = { prop: [], crack: [], wall: [] }, ol = [];
    const crowns = [], spans = [];
    let first = 0;
    // Keep static roots last so a wall can hide them with a shorter draw range.
    const roots = (piece) => (piece === 'spiral_root' && hasPart(piece)) || (piece === 'floor_roots' && hasPart('int_floor_roots'));
    let cut;
    for (const [piece, list] of [...dress].sort(([a], [b]) => roots(a) - roots(b))) {
      if (!cut && roots(piece)) {
        const count = (a) => a.reduce((n, g) => n + (g.index || g.attributes.position).count, 0);
        cut = { geo: count(acc.prop), hull: count(ol), bounds: new THREE.Box3() };
      }
      const o = pieceParts(piece, this.P), base = piece.split(':')[0];
      for (const k of Object.keys(acc)) {
        if (o[k].empty) continue;
        for (const p of list) for (const g0 of o[k].pick?.(p) || o[k].parts) {
          const g = g0.clone();
          const crown = piece.startsWith('crown_');
          if (p.keystone) {
            // The crown curves up and back around the raised spiral. Keep the end rings fixed.
            const a = g.attributes.position;
            for (let i = 0; i < a.count; i++) {
              const t = 1 - THREE.MathUtils.smoothstep(Math.abs(a.getX(i)), 0.21, 0.73);
              a.setY(i, a.getY(i) + 0.065 * t);
              a.setZ(i, a.getZ(i) - 0.143 * t);
            }
          }
          if (crown) shadeTop(g, this.P);
          _q.setFromAxisAngle(_n.set(0, 1, 0), p.rot || 0);
          if (p.up) _q.premultiply(_q2.setFromUnitVectors(_n, p.up));
          g.applyMatrix4(_m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(1, 1, p.sz || 1)));
          if (crown) {
            g.computeBoundingBox();
            const count = g.index.count;
            spans.push({ first, count, bounds: g.boundingBox, p, dx: Math.sin(p.rot), dz: Math.cos(p.rot) });
            crowns.push(g);
            first += count;
            continue;
          }
          acc[k].push(g);
          if (k === 'prop' && o.prop.ol.includes(g0)) ol.push(g);
          else if (k === 'prop' && base === 'oil_pipe' && o.prop.ol.length) ol.push(o.prop.ol[0].clone().applyMatrix4(_m));
          else if (k === 'prop' && g0.userData.ink) ol.push(g0.userData.ink.clone().applyMatrix4(_m));   // (a painted piece that brings its own ink: js/props-grotto.js)
          if (cut && k === 'prop') {
            // Each painted root has one body and its own selective ink hull.
            if (o.prop.ol.length) ol.push(o.prop.ol[0].clone().applyMatrix4(_m));
            g.computeBoundingBox();
            cut.bounds.union(g.boundingBox);
          }
        }
        for (const g0 of o[k].parts) g0.dispose();
      }
    }
    const one = [{ x: 0, y: 0, z: 0, rot: 0 }];
    if (crowns.length) {
      // One static vertex buffer. Only the index list changes when the visible set changes.
      const geo = mergeGeometries(crowns, false);
      for (const g of crowns) g.dispose();
      const indices = geo.index.array.slice();
      geo.index.setUsage(THREE.DynamicDrawUsage);
      for (const s of spans) s.indices = indices.subarray(s.first, s.first + s.count);
      geo.setDrawRange(0, 0);
      this.crowns = { geo, spans };
      this.mesh('crowns', geo, this.mats.propOcc, one, null);
    }
    for (const [k, list] of Object.entries(acc)) {
      if (!list.length || !this.mats[k]) { for (const g of list) g.dispose(); continue; }
      const geo = mergeGeometries(list, false);
      const hull = k === 'prop' && ol.length ? outlineGeometry(ol) : null;
      for (const g of list) g.dispose();
      this.mesh('dressing_' + k, geo, this.mats[k], one, hull, this.mats.olDress);
      if (k === 'prop' && cut) this.rootDress = { cut, geo, hull };
    }
  }

  /** S-052 (js/dungeon-mod.js): entity id's instances of the pieces named in `pieces` (base names: 'door_leaf' also
   *  moves a variant's; a variant's own name, 'switch:on', moves only it) posed from their placement: lifted o.dy m,
   *  scaled o.s (o.sy more in y), instance colour o.color (a hex; omitted: unchanged); S-053: moved o.dx, o.dz m over the
   *  floor, tipped o.rx rad about the piece's own x axis; S-060b: turned o.rz about its own z → the instances moved */
  pose(id, pieces, o = {}) {
    const list = this.slots[id];
    if (!list) return 0;
    let n = 0;
    const s = o.s ?? 1;
    for (const sl of list) {
      if (!pieces.includes(sl.piece) && !pieces.includes(sl.piece.split(':')[0])) continue;
      const p = sl.p;
      _q.setFromAxisAngle(_n.set(0, 1, 0), p.rot || 0);
      if (o.rx) _q.multiply(_q2.setFromAxisAngle(_n.set(1, 0, 0), o.rx));
      if (o.rz) _q.multiply(_q2.setFromAxisAngle(_n.set(0, 0, 1), o.rz));
      _m.compose(_p.set(p.x + (o.dx || 0), p.y + (o.dy || 0), p.z + (o.dz || 0)), _q, _s.set(s, s * (o.sy ?? 1), s));
      sl.mesh.setMatrixAt(sl.i, _m);
      sl.mesh.instanceMatrix.needsUpdate = true;
      if (o.dx != null) {   // it left its place: the culling sphere (all instances, made at build) is measured again on the next draw
        sl.mesh.boundingSphere = null;
        if (sl.mesh.userData.hull) sl.mesh.userData.hull.boundingSphere = null;
      }
      if (o.color != null && sl.mesh.instanceColor) { sl.mesh.setColorAt(sl.i, _c.setHex(o.color)); sl.mesh.instanceColor.needsUpdate = true; }
      n++;
    }
    return n;
  }
  /** S-057: glowbud door id opened by k (0 shut … 1 open): the petals fold out onto the floor round the middle of the
   *  doorway while the roots draw back into the jambs; S-062: the painted door's two leaves swing toward its own room and lie
   *  along the jambs; a GLB bud (one model) sinks away. → the instances moved */
  poseBud(id, k) {
    const list = this.slots[id] || [], e = k * k * (3 - 2 * k), mix1 = (b) => 1 + (b - 1) * e;
    let n = 0;
    for (const sl of list) {
      const p = sl.p;
      _q.setFromAxisAngle(_n.set(0, 1, 0), p.rot || 0);
      _p.set(p.x, p.y, p.z);
      if (sl.piece === 'bud_petal') {
        _q.multiply(_q2.setFromAxisAngle(_n.set(1, 0, 0), BUD.tip * e));
        _p.y += 0.03 * e;
        _s.set(mix1(BUD.flat[0]), mix1(BUD.flat[1]), mix1(BUD.flat[2]));
      } else if (sl.piece === 'bud_leaf') {
        _q.multiply(_q2.setFromAxisAngle(_n.set(0, 1, 0), p.side * e * Math.PI / 2));
        _s.set(1, 1, 1);
      } else if (pieceDef(sl.piece.split(':')[0])?.open) pieceDef(sl.piece.split(':')[0]).open(sl, e, _p, _s);   // S-077: a piece's own way to open
      else if (sl.piece === 'bud_root') _s.set(mix1(0.12), 1, mix1(0.7));
      else if (sl.piece === 'door_glowbud') _s.set(1, Math.max(0.03, 1 - e), 1);
      else continue;
      place(sl);
      n++;
    }
    return n;
  }
  /** S-060: hidden bridge id risen by k (0 under the pit's rim, unseen … 1 its deck): tile after tile, in the order it is listed */
  poseBridge(id, k) {
    const own = (this.slots[id] || []).filter((s) => s.p.nth != null && s.piece !== 'bridge_root'), list = (this.slots[id] || []).filter((s) => s.piece === 'bridge_root'), n = Math.max(0, ...list.map((s) => s.p.nth || 0)) + 1;
    for (const sl of list) {
      const p = sl.p, u = Math.max(0, Math.min(1, k * 2 - (p.nth || 0) / n)), e = 1 - (1 - u) ** 3;
      _q.setFromAxisAngle(_n.set(0, 1, 0), p.rot || 0).multiply(_q2.setFromAxisAngle(_n.set(1, 0, 0), (1 - e) * 0.5));
      const s = u > 0 ? 0.4 + 0.6 * e : 0.001;
      _p.set(p.x, p.y - 2.2 * (1 - e), p.z); _s.set(s, s, s);
      place(sl);
    }
    for (const sl of own) { _q.setFromAxisAngle(_n.set(0, 1, 0), sl.p.rot || 0); _s.set(1, 1, 1); pieceDef(sl.piece).rise(sl, k, _p); place(sl); }
    return list.length + own.length;
  }
  /** per frame: the torch flames' strip frame (all torches flicker together; uv offset only, no new program);
   *  room: the id of the room Pip is in */
  update(dt, room = null) {
    this.t += dt;
    const f = Math.floor(this.t * FLAME.fps) % FLAME.frames;
    this.flameTex.offset.x = f / FLAME.frames;
    if (this.mats.pulse) this.mats.pulse.userData.glowK.value.x = PULSE_GLOW[0] + (PULSE_GLOW[1] - PULSE_GLOW[0]) * (0.5 + 0.5 * Math.sin((this.t / PULSE_T) * Math.PI * 2));
    // the hanging roots of Pip's room sway; the other rooms' would stand over the walls (nothing closes a room above 3.2 m)
    this.curtains.forEach((q, i) => {
      const on = q.room === room, was = q.k;
      q.k = on ? Math.min(1, q.k + dt * 4) : 0;
      if (q.k || was || q.k0 == null) this.pose(q.id, ['root_curtain'], { s: Math.max(0.001, q.k), rx: CURTAIN.tilt * Math.sin(this.t * CURTAIN.hz * Math.PI * 2 + i * 1.9) });
      q.k0 = true;
    });
    if (this.mats.fire) {
      const t = this.t, k = 0.5 + 0.3 * Math.sin(t * 7.3) + 0.2 * Math.sin(t * 17.1 + 1.3);
      this.mats.fire.userData.glowK.value.x = FIRE_GLOW[0] + (FIRE_GLOW[1] - FIRE_GLOW[0]) * k;
    }
  }
  /** Compact the lamp instances in place. Keep the hidden slots addressable for Kindle and the Wick Wheel. */
  cullLamps(frustum, eye, walls) {
    if (this.crowns) {
      const { geo, spans } = this.crowns;
      let n = 0, changed = false;
      for (const s of spans) {
        if (!s.p.piece.endsWith('_corner') && (eye.x - s.p.x) * s.dx + (eye.z - s.p.z) * s.dz < -0.05 && eye.y < s.p.y + WALL_H) continue;
        puzzleBox.copy(s.bounds);
        if (!boxInView(frustum, eye, walls)) continue;
        if (geo.index.array[n] !== s.indices[0] || n >= geo.drawRange.count) {
          geo.index.array.set(s.indices, n);
          changed = true;
        }
        n += s.count;
      }
      if (changed) {
        geo.index.clearUpdateRanges();
        geo.index.addUpdateRange(0, n);
        geo.index.needsUpdate = true;
      }
      geo.setDrawRange(0, n);
    }
    if (this.rootDress) {
      const { cut, geo, hull } = this.rootDress;
      puzzleBox.copy(cut.bounds);
      const show = boxInView(frustum, eye, walls);
      geo.setDrawRange(0, show ? Infinity : cut.geo);
      if (hull) hull.setDrawRange(0, show ? Infinity : cut.hull);
    }
    for (const { im, slots, puzzle } of this.lampBatches) {
      const a = im.instanceMatrix, c = im.instanceColor;
      let n = 0;
      for (let i = 0; i < slots.length; i++) {
        const sl = slots[i];
        // The Y scale stays on the diagonal for these upright fixtures. The inactive variant is scaled to 0.001.
        if (puzzle ? !puzzleInView(im, i, frustum, eye, walls)
                   : a.array[a.itemSize * i + 5] < 0.01 || !lampInView(sl.p, frustum, eye, walls)) continue;
        if (i !== n) {
          const other = slots[n];
          im.getMatrixAt(i, _m); im.getColorAt(i, _c);
          a.copyAt(i, a, n); c.copyAt(i, c, n);
          im.setMatrixAt(n, _m); im.setColorAt(n, _c);
          slots[n] = sl; sl.i = n;
          slots[i] = other; other.i = i;
          a.needsUpdate = c.needsUpdate = true;
        }
        n++;
      }
      im.count = n;
      if (im.userData.hull) im.userData.hull.count = n;
    }
  }
  /** the materials the kit draws with (the four programs: wall, floor, prop / propOcc, the cards; and the hull) */
  materials() { return Object.values(this.mats).filter(Boolean); }
  info() {
    let tris = 0, calls = 0;
    for (const im of this.meshes) {
      const g = im.geometry, n = g.index ? g.index.count : g.attributes.position.count;
      // The crown index buffer is capacity. Only its populated prefix contains triangles for this frame.
      tris += ((g === this.crowns?.geo ? g.drawRange.count : n) / 3) * im.count; calls++;
    }
    return { pieces: { ...this.counts }, meshes: this.meshes.length, calls, tris, models: this.models.slice(), wall: this.wallKey, floor: this.floorKey,
      flame: !this.flameTex.userData.fallback, bud: !!this.mats.bud, decal: !!this.mats.decal, crack: !!this.mats.crack };
  }
  dispose() {
    if (this.offTex) this.offTex();
    this.offTex = null;
    if (this.root.parent) this.root.parent.remove(this.root);
    for (const im of this.meshes) im.dispose();
    for (const g of this.geos) g.dispose();
    for (const m of this.materials()) m.dispose();
    for (const m of this.glbMats) m.dispose();   // (their textures are the assets' own: kept)
    this.glbMats.clear();
    for (const k of ['flame', 'decal', 'crack', 'bud']) { const m = this.mats[k]; if (m && m.map && !m.map.userData.fallback) m.map.dispose(); }
    if (this.flameTex.userData.fallback) this.flameTex.dispose();
    if (this.windowTex) this.windowTex.dispose();
    this.windowTex = null;
    this.meshes = []; this.geos = []; this.slots = {};
  }
}
