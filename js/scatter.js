// Scenery: instanced props / decoration with distance culling, view-cone packing and tree LOD (WP7, arch §9.2-1/2),
// buildings, Great Tree, bridges and chests. Supports hiding/showing single instances (cut bushes, broken pots, cut grass).
//
// One layer per prop type (not per 40 m chunk any more): an InstancedMesh for the full model (+ its outline hull, with its
// own instance buffer: only the items inside the hull's fade end), for trees and heavy props a fitted-primitive proxy
// (perf/lod.js, ≤ TUNE.perf.lodTris) with its own outline hull (sharing the proxy's instance buffer) and, for shadow
// casters, a shadow-only mesh on LAYER_SHADOW (the sun's shadow camera renders it, the view never does). cull(camera, view) re-packs the
// instance buffers from the CPU-side item list whenever the camera moved / turned enough: only items inside the view's
// XZ cone (+ margin) and inside their class distance are packed, nearest-first for the outline prefix (hulls stop at
// their fade end), trees by distance into the full model (< lodBand[1]) and the proxy (> lodBand[0]), crossfaded in the
// shader with complementary Bayer masks. Deco / small props shrink to nothing over the last `fade` metres (vertex scale
// in the shader, the same XZ distance as the CPU test), so nothing pops. Items behind the view that can still throw a
// shadow into it (inside the sun's light-space box) go to the shadow-only mesh.
// Stable ids: p._inst = { L, k } never changes; hide(p) zeroes the item's current slots at once, show(p) re-packs.
// dispose() (S-019) frees what one build made, recorded as it is made (own()): instance buffers, LOD proxies, hulls and the
// per-build geometries and materials. Shared, cached things stay for the next build: mats() / variants / olMats, the
// props.js model cache (propModel and the *Model() helpers), the GLB geometries makeModel clones, Assets textures.
// Perf: everything derived from a cached model is cached with it for the session (derived()): the welded draw copy of
// each prop model (toon.js weldIndexed: the same triangles, 4-6× fewer vertices), its LOD proxy and the proxy's hull, the
// hull's radial profile and the canopy cut, and the village buildings, chests and the procedural Great Tree (pure
// functions of tune values). A rebuild or a realm swap reuses them (no new geometries, nothing to free). Materials are
// never shared between a plain mesh, an instanced mesh and an instanced mesh with instance colours (three rebuilds a
// material's program state each time a mesh of the other sort draws it: every frame when both are on screen). Static
// objects compose their matrix once (matrixAutoUpdate off); the moving parts (a chest lid, a shell, a lantern's paper,
// the scarf, the spring, a thornvine ring) keep theirs.
import * as THREE from 'three';
import { REGION } from './data.js';
import { CHUNK } from './world-const.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonMat, sharedOutline, outlineMat, meshWithOutline, outlineGeometry, radialProfile, setHullProfile, weldIndexed, GB, U } from './toon.js';
import { makeModel, Assets } from './assets.js';
import { bedModel, gateModel, lookModel, rockModel } from './props-finds.js';
import { hasPart, propModel, skinGeo, landCards, HOME_CARDS, PROP_KIND, houseA, houseB, shopModel, greatTreeParts, bridgeGeo, CHEST, chestParts, lamplighterChestParts, rainbowShellModel, paradeLanternModels, secretModel, SHOP_COUNTER, PLUSHIE_SPOTS, PLUSHIE_SIZE, nightLightModel, spyglassModel, scarfRockModel, snowCradleModel, tallyCanvas, TALLY_SIZE, healSpringModel, SPRING, thornRingModel, gemPouchModel } from './props.js';
import { hash2, Ease } from './util.js';
import { G } from './core.js';
import { GATES } from './gates.js';
import { paintedPart } from './props.js';
import { decoCovered } from './world-post.js';
import { PILLAR_H, layOn } from './props-kit.js';
import { perf as TP, world as TW } from './tune.js';
import { treeProxy } from './grove.js';
import { proxyGeometry } from './perf/lod.js';
import { deckMeshes, latticeGate, poolsGeo } from './realms/decks-view.js';
import { airCards } from './realms/air-cards.js';
import { landmarkParts } from './realms/landmarks-view.js';

/** how far a chest's lid opens (rad) */
const CHEST_LID = 1.9;
/** a mesh of many things merged in world coordinates casts only the shadows that can fall into the sun's shadow box: `balls` ([x, y, z, radius, start,
 *  count]) are the things in it, start and count their part of the index (left out: the whole mesh). three only tests the ball round them all, so the
 *  whole village was drawn into the shadow map for one house at the box's edge */
export function shadowOnlyNear(root, balls) {
  const v = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || !o.castShadow) return;
    let start = 0, count = Infinity;
    o.onBeforeShadow = function (r, ob, cam, sun) {
      const E = Math.max(sun.right, -sun.left, sun.top, -sun.bottom), G = this.geometry;
      ({ start, count } = G.drawRange);
      let a = Infinity, b = 0;
      for (const [x, y, z, d, s = 0, n = Infinity] of balls) {
        v.set(x, y, z).applyMatrix4(sun.matrixWorldInverse);
        if (Math.abs(v.x) < E + d && Math.abs(v.y) < E + d) { a = Math.min(a, s); b = Math.max(b, s + n); }
      }
      G.setDrawRange(b ? a : 0, b ? b - a : 0);
    };
    o.onAfterShadow = function () { this.geometry.setDrawRange(start, count); };
  });
}
export const LAYER_SHADOW = 4;   // WP7: shadow-only casters (enabled on the sun's shadow camera by the perf module)
const TAU_ = Math.PI * 2;
const THORN_GLB = { ring: 'thornvine_ring', pouch: 'home_gem_pouch' };   // S-013 model slots
export const THORN_CULL = { ring: 45, fade: 5, pouch: 25 };               // S-013 cull distances (m)
const REASON_GLB = { nightlight: 'reason_nightlight', spyglass: 'reason_spyglass', scarf: 'reason_scarf', cradle: 'reason_cradle' };   // S-004 model slots
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();

/** S-009: the Great Tree's four seed boughs (atlas-home #great-tree). `bearing` θ in degrees (0 north, 90 east), tree-local
 *  azimuth az = π − θ·π/180 (az 0 = +z, the face); `seed` the Starseed whose placing blossoms it (west: side story 14,
 *  S-291); `tint` the blossom cards' per-instance colour (BOUGH.mix of it over white). The cluster centre sits at radius
 *  BOUGH.r·H + `steps` × 0.5 m: at the atlas's 0.36 H (7.1 m) the GLB tree and wp9's crown lobes hid the north, east
 *  and west clusters from the plaza, so each moved out along its bearing in 0.5 m steps until at least half its cards
 *  were in clear sight from the plaza's FP eye: east 10.1 m and west 9.6 m from (0, 9); the north one sits behind the
 *  trunk and crown from (0, 9) at any radius (none of its cards in sight out to 16 m), so it is judged from its own
 *  side of the plaza, (0, −12), the mirror of (0, 9) about the trunk: 9.1 m (act1 suite) */
export const BOUGHS = [
  { name: 'north', seed: 'woods', bearing: 0, tint: 0xffb0c8, steps: 4, eye: [0, -12] },
  { name: 'east', seed: 'peaks', bearing: 90, tint: 0xdff2ff, steps: 6, eye: [0, 9] },
  { name: 'south', seed: 'shores', bearing: 180, tint: 0xffb2a2, steps: 0, eye: [0, 9] },
  { name: 'west', seed: null, bearing: 270, tint: 0xffe9a8, steps: 5, eye: [0, 9] },
];
/** bough shape (H = the tree's built height): the cluster centre at radius r·H (+ the bough's steps), height y1·H; the
 *  branch, len·H long (3.6 m), runs in to the cluster centre rising from y0·H to y1·H, `tube` m thick at its base and
 *  `taper` of that at the tip, so the puff caps the branch's end (the ART BRIEF's "a stout curving branch ending in a
 *  round puff"); `cards` crossed pairs of `card` m quads per bough in a `ball` m ball; blossoming takes `grow` s.
 *  `cull` m: the boughs are hidden past it (C10; their bounds reach ≈ 14 m round the trunk, so WP7's culler measures to
 *  their nearest point: hidden past ≈ 90 m from the trunk). The village is within 25 m of the Tree and the arenas' WP7
 *  views 102-136 m out, where a 1.4 m cluster is under 1° and FP arena-peaks-W is already at its 200 calls */
export const BOUGH = { r: 0.36, len: 0.18, step: 0.5, y0: 0.58, y1: 0.64, tube: 0.32, taper: 0.6, bark: 0x8a5a32, cards: 14, card: 0.7, ball: 1.4, mix: 0.35, grow: 1.5, petals: 12, cull: 75 };
const boughAz = (b) => Math.PI - (b.bearing * Math.PI) / 180;
/** a canvas texture (null without a DOM: bun tests) */
function canvasCard(draw) {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d');
    if (!x) return null;
    draw(x);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  } catch (e) { return null; }
}
/** F-canvas fallback of tree_blossom_cluster (art-audio #home): three overlapping #f6c6d8 circles with #fff1e6 centres */
function blossomFallback() {
  return canvasCard((x) => {
    for (const [cx, cy] of [[100, 104], [158, 112], [128, 160]]) {
      x.fillStyle = '#f6c6d8'; x.beginPath(); x.arc(cx, cy, 62, 0, TAU_); x.fill();
      x.fillStyle = '#fff1e6'; x.beginPath(); x.arc(cx, cy, 22, 0, TAU_); x.fill();
    }
  });
}
/** fallback of the leaf card (no gt_foliage_card_b): a round tuft of painted leaves */
function leafFallback() {
  return canvasCard((x) => {
    for (let k = 0; k < 22; k++) {
      const a = k * 2.4, r = 20 + (k % 5) * 14;
      x.fillStyle = k % 2 ? '#7cbc48' : '#5e9e36';
      x.beginPath(); x.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 34, 20, a, 0, TAU_); x.fill();
    }
  });
}

/** S-011 healed states (atlas-home #healed-states), the parts Scenery draws: the fairy rings' glow strength (`ring` before
 *  the Woods Starseed, `ringHealed` after, eased over `ringEase` s; one value drives the ring material's day and night
 *  glow terms), their cull (the glowing deco class: dithered out over 50-60 m) and the warm spring's growth (`grow` s)
 *  and cull distance */
export const HEAL_SC = { ring: 0.15, ringHealed: 1.6, ringEase: 3, ringFade: [50, 60], ringCull: 64, grow: 1.5, springCull: 90 };

/** the warm spring's steam: SPRING.steam soft puffs as camera-facing quads in one mesh (one draw). Each rises
 *  SPRING.rise m over its own 2.6-3.6 s loop (phase from hash2), drifts and widens, and fades in and out; greyer at night.
 *  No texture: a round soft falloff in the fragment shader */
function springSteam() {
  const n = SPRING.steam, pos = [], cor = [], seed = [];
  for (let i = 0; i < n; i++) {
    const a = hash2(i, 1, 83) * TAU_, r = Math.sqrt(hash2(i, 2, 83)) * SPRING.r * 0.75;
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      pos.push(Math.sin(a) * r, SPRING.y, Math.cos(a) * r); cor.push(cx, cy); seed.push(hash2(i, 3, 83), 2.6 + hash2(i, 4, 83));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('corner', new THREE.Float32BufferAttribute(cor, 2));
  geo.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 2));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, SPRING.rise / 2, 0), SPRING.r + SPRING.rise);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: U.uTime, uNight: U.uNight, uRise: { value: SPRING.rise } },
    vertexShader: /* glsl */ `
      attribute vec2 corner; attribute vec2 seed; uniform float uTime; uniform float uRise; varying vec2 vC; varying float vA;
      void main() {
        float f = fract(uTime / seed.y + seed.x);
        vec3 c = position * (1.0 + 0.5 * f) + vec3(sin(uTime * 0.7 + seed.x * 6.28) * 0.15 * f, uRise * f, cos(uTime * 0.6 + seed.x * 9.0) * 0.15 * f);
        vec4 mv = modelViewMatrix * vec4(c, 1.0);
        float s = 0.18 + 0.32 * f;
        mv.xy += corner * s;
        vC = corner; vA = sin(3.14159 * f) * 0.4;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uNight; varying vec2 vC; varying float vA;
      void main() { float a = vA * (1.0 - smoothstep(0.2, 1.0, length(vC))); if (a < 0.004) discard; gl_FragColor = vec4(mix(vec3(1.0, 0.99, 0.97), vec3(0.62, 0.68, 0.8), uNight), a); }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.name = 'healSpringSteam';
  m.renderOrder = 3;
  return m;
}

// material kinds: toon options, outline (shared kind name or px options), shadow casting
const OLC = {   // outline configs (the named ones are the shared outline kinds of toon.js)
  tree: { ...TP.outline.tree, occ: true, sway: 0.018, swayBase: 1.6 }, bush: { ...TP.outline.bush, sway: 0.03, swayBase: 0.1 },
  prop: { ...TP.outline.prop }, big: { ...TP.outline.big, occ: true },
};
const KIND = {
  tree: { mat: { grad: 'soft', sway: 0.018, swayBase: 1.6, occ: true, glow: true }, ol: 'tree', cast: true },
  palm: { mat: { grad: 'soft', sway: 0.03, swayBase: 2.6, occ: true, glow: true }, ol: { ...TP.outline.tree, occ: true, sway: 0.03, swayBase: 2.6 }, cast: true },
  bush: { mat: { sway: 0.03, swayBase: 0.1, glow: true }, ol: 'bush', cast: true },
  solid: { mat: { glow: true }, ol: 'prop', cast: true },
  big: { mat: { occ: true, glow: true, nightGlow: true, glowBase: 0.3 }, ol: 'big', cast: true },
  grass: { mat: { sway: 0.11, swayBase: 0, push: true, rim: 0.4 }, ol: null, cast: false },
  deco: { mat: { glow: true }, ol: null, cast: false },
  decoGlow: { mat: { glow: true, nightGlow: true, glowBase: 0.3, nightGlowAmt: 2.2 }, ol: null, cast: false },
  glow: { mat: { glow: true, nightGlow: true, glowBase: 0.25, nightGlowAmt: 1.8 }, ol: 'prop', cast: true },
  canopy: { mat: { sway: 0.01, swayBase: 7, occ: true, glow: true }, ol: { ...TP.outline.big, occ: true, sway: 0.01, swayBase: 7 }, cast: true },
};
/** what is left of a chest's colours in a dark zone (setChestLit 0): about as dark as the basalt round it */
const CHEST_DARK = [0.1, 0.09, 0.13];
let MATS = null;
const olMats = new Map(), variants = new Map();
function olFor(k) { const ol = KIND[k].ol; if (!ol) return null; if (typeof ol === 'string') return sharedOutline(ol); if (!olMats.has(k)) olMats.set(k, outlineMat(ol)); return olMats.get(k); }
function mats() {
  if (MATS) return MATS;
  MATS = {};
  for (const k in KIND) MATS[k] = { m: toonMat(KIND[k].mat), ol: olFor(k), cast: KIND[k].cast };
  return MATS;
}
export function sceneryMats() { return mats(); }
/** a kind's material for instanced meshes, with an instance fade band or LOD crossfade (one program per flag set, a
 *  material per band). `usage` 'inst' (no instance colours) or 'instCol' (instanceColor): a material only ever draws one
 *  sort of mesh, never mats()[kind].m's plain meshes (three switches a material's program state per mesh sort) */
function variant(kind, o, usage = 'inst') {
  const key = kind + '|' + usage + '|' + JSON.stringify(o);
  if (!variants.has(key)) variants.set(key, toonMat({ ...KIND[kind].mat, ...o }));
  return variants.get(key);
}
/** the outline of a layer that crossfades to a proxy: side 0 = the full model's hull, which keeps its width through the
 *  band and dithers out with the model (the proxy's own hull takes over, so the line never thins and thickens again);
 *  side 1 = the proxy's hull, dithered in over the band and drawn to the far plane (px outlines thin with distance).
 *  ink (S-082a): the proxy's own hull fades out over these metres instead. No band: the kind's own outline. One material per layer (type): its radial profile (eye in the crown) is its own
 *  uniform; materials with the same flags share one program */
function olVariant(kind, band, side = 0, range = null, type = '', cut = null, ink = null) {
  const ol = kind === 'deco' ? TP.outline.shell : KIND[kind].ol, cfg = typeof ol === 'string' ? OLC[ol] : ol;
  const key = kind + '|ol' + side + '|' + (band ? band.join(',') : '-') + '|' + range + '|' + type;
  if (!variants.has(key)) variants.set(key, outlineMat({ ...(band ? { ...cfg, far: side ? ink || [1e9, 2e9] : [band[1], band[1] + 1], lodBand: band, lod: side, ...(side && range ? { instFade: range } : {}) } : cfg), ...(cut ? { cut } : {}) }));
  return variants.get(key);
}
/** r3 canopy cutaway parameters of a tree model (toonMat / outlineMat `cut`, model units): [canopy base (lowest leaf
 *  vertex), canopy radius (farthest leaf vertex from the axis), trunk radius the hull keeps (bark inside the canopy band,
 *  ≤ 0.45 m), top]. Leaves and snow are every vertex colour that is not bark (bark: red > 1.2 × green) */
function canopyCut(geo) {
  const p = geo.attributes.position, c = geo.attributes.color;
  if (!p || !c) return null;
  let base = Infinity, R = 0, top = -Infinity;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); top = Math.max(top, y); if (c.getX(i) > c.getY(i) * 1.2) continue; base = Math.min(base, y); R = Math.max(R, Math.hypot(p.getX(i), p.getZ(i))); }
  let keep = 0;
  for (let i = 0; i < p.count; i++) if (c.getX(i) > c.getY(i) * 1.2 && p.getY(i) >= base) keep = Math.max(keep, Math.hypot(p.getX(i), p.getZ(i)));
  return R > 0 && base < top ? [base, R, geo.userData.trunkRadius ?? Math.min(keep + 0.05, 0.45), top] : null;
}
const triCount = (g) => (g.index ? g.index.count / 3 : g.attributes.position.count / 3);

/** perf: what a cached source geometry `src` yields, made once per (src, key) for the session: never own() it (a dispose
 *  would free a shared one). propModel's models live for the session, so these do too */
const derivedCache = new WeakMap();
function derived(src, key, make) {
  let m = derivedCache.get(src);
  if (!m) derivedCache.set(src, (m = new Map()));
  if (!m.has(key)) m.set(key, make());
  return m.get(key);
}
/** a model's LOD proxy at `tris` triangles, welded, with its own outline hull (from the proxy as built) → { pg, hull } | null. skin: the land's
 *  colours a tree's proxy takes too (S-084a; any other is fitted to the model, whose colours it has) */
function proxyOf(geo, tris, type, skin = null) {
  return derived(geo, 'proxy' + tris, () => {
    const raw = skinGeo(treeProxy(type), type, skin) || proxyGeometry(geo, tris);
    return raw ? { pg: weldIndexed(raw), hull: outlineGeometry([raw]) } : null;
  });
}
/** S-084a: a tuft of a land's painted cards (props.js landCards; `atlas`: its atlas JSON) as a geometry like a tuft's: crossed quads, each seen from
 *  both sides, lit like the ground (normals up), darker at the foot. */
function cardTuft(spec, atlas) {
  const pos = [], nor = [], col = [], uv = [], [W, H] = atlas.size;
  for (const [cell, h, x, z, yaw, curve = [[0, 0], [0, 1]], scale = 1, fold = 0] of spec.quads) {
    const c = atlas.cells[cell], [u, v, w, ht] = spec.crop?.[cell] || [0, 0, c.w, c.h];
    const ca = Math.cos(yaw), sa = Math.sin(yaw), last = curve.length - 1;
    // One more vertex on the midrib cups the lower frond. Its edges stay visible even edge-on.
    const sink = spec.crop ? 0.06 : 0;
    for (let j = 0; j < last; j++) {
      // 0/1 are the lower corners, 2/3 the upper, 4 the shared midpoint of row 1.
      const face = fold && j === 0 ? [0, 1, 4, 1, 3, 4, 0, 4, 2]
        : fold && j === 1 ? [0, 4, 2, 4, 3, 2, 4, 1, 3] : [0, 1, 3, 0, 3, 2];
      for (const i of [...face, ...face.slice().reverse()]) {
        const row = i === 4 ? 1 : j + (i >> 1), side = i === 4 ? 0.5 : i & 1;
        const [reach, rise] = curve[row], t = row / last;
        const width = (side - 0.5) * h * w / ht * scale;
        const k = 0.5 + 0.5 * t, out = reach - (i === 4 ? fold : 0);
        pos.push(x + ca * width + sa * out * h, rise * h - 0.02 - sink * (1 - t), z - sa * width + ca * out * h);
        nor.push(0, 1, 0); uv.push((c.x + u + side * w) / W, 1 - (c.y + v + (1 - t) * ht) / H);
        col.push(spec.tint[0] * k, spec.tint[1] * k, spec.tint[2] * k);
      }
    }
  }
  const g = new THREE.BufferGeometry(), n = pos.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.computeBoundingSphere();
  return g;
}
/** a GB build ({ geo, ol }) with its geometry welded for drawing (the source stays as built in .src: props.js and the
 *  tests read it) */
const weldBuilt = (b) => (b && b.geo ? { ...b, geo: weldIndexed(b.geo), src: b.geo } : b);
/** a model made once per `key` for the session (pure functions of props.js and tune values): never own() it */
const modelCache = new Map();
function cached(key, make) {
  if (!modelCache.has(key)) modelCache.set(key, make());
  return modelCache.get(key);
}
/** the procedural Great Tree's parts (props.js greatTreeParts, at TW.treeH): the ?noassets fallback, one tree (not
 *  welded: the weld costs more boot time than its vertices) */
const treeParts = () => cached('greatTree' + TW.treeH, greatTreeParts);
/** static: compose o's matrix (and its subtree's) once and stop doing it every frame; the objects in `moving` (and
 *  nothing above them changes) keep matrixAutoUpdate */
function freeze(o, moving = null) {
  o.traverse((c) => { if (moving && moving.has(c)) return; c.updateMatrix(); c.matrixAutoUpdate = false; });
  return o;
}

const VARIATION = {
  tree_round: 0.12, tree_pine: 0.1, tree_snow: 0.06, tree_palm: 0.08, bush: 0.12, grass: 0.14, tallgrass: 0.12, fern: 0.14, flowers: 0.05,
  rock: 0.08, boulder: 0.08, duskwick_coral_shrub: 0.06, duskwick_coral_small: 0.06, duskwick_driftwood: 0.07, duskwick_hot_pool_rim: 0.05, duskwick_stilt_house: 0.05,
};
/** cull class of a prop type: deco 35 m, glowing deco 60 m, small props 90 m, trees LOD, big / lamps never */
function classOf(kind, radius) {
  if (kind === 'tree' || kind === 'palm') return 'tree';
  if (kind === 'grass' || kind === 'deco') return 'deco';
  if (kind === 'decoGlow') return 'glow';
  if (kind === 'big' || kind === 'glow' || kind === 'canopy') return 'big';
  return radius > 3 ? 'big' : 'small';
}
function classRange(cls) {
  const C = TP.cull;
  if (cls === 'deco') return [C.deco - C.decoFade, C.deco];
  if (cls === 'glow') return [C.glow - C.glowFade, C.glow];
  if (cls === 'small') return [C.small - C.smallFade, C.small];
  return null;   // never culled by distance (trees: LOD)
}
const olFar = (ol) => (ol && ol.userData.far ? ol.userData.far.value.y : 55);

export class Scenery {
  constructor(W, scene) {
    this.W = W;
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'scenery';
    scene.add(this.root);
    this.meshes = [];
    this.layers = [];
    this.chests = new Map();
    this.shells = new Map();         // Clover's rainbow shells (W.shells): hidden until her errand puts them out
    this.lanterns = new Map();       // Ribbit's parade lanterns (W.lanterns): hidden until the parade starts, then unlit / lit
    this.plushies = new Map();       // Miso's guardian plushies on her counter (guardian id → mesh): hidden until bought
    this.secrets = new Map();        // the landmark keepsakes (W.secrets): shown until found (an opened bottle stays)
    this.reasons = new Map();        // the Catchers' reasons by their arenas (W.reasons, S-004): always shown
    this.thorns = new Map();         // the thornvine rings and their gem pouches (W.thorns, S-013): a cut ring withers away
    this.finds = new Map();          // what stands for a land's gates and the rock round its finds (W.gates, W.rocks, S-086a): id → group
    this.kit = new Map();            // the Lamplighter benches and beacons (W.waystones, W.beacons, S-082a): id → its instanced item
    this.cullOff = false;            // G.debug.perf.cull(false): everything packed, full models only (base for A/B)
    this.packs = 0; this.packMs = 0; // stats
    this._v = null; this.dirty = true;
    this._own = new Set();           // S-019: what this build made (geometries, materials, textures, instanced meshes)
  }
  /** S-019: record things this build made, for dispose(); → the first. Never pass a shared or cached one */
  own(...xs) { for (const x of xs) if (x) this._own.add(x); return xs[0]; }
  /** a GB build ({ geo, ol }) made for this build only → it */
  ownBuilt(b) { if (b) this.own(b.geo, b.ol); return b; }
  /** a makeModel result: its toon materials are made per call (its geometries are the asset cache's) → it */
  ownModel(m) { if (m) this.own(...m.materials); return m; }
  /** an Assets.onTex / onModel listener for this build only (off at dispose) → off() */
  listen(off) { this.own({ dispose: off }); return off; }
  /** a deferred texture (assets/manifest.js deferred: true) for material `m`'s map: when `key`'s art lands, it replaces
   *  the fallback this build drew (a texture own()ed here, freed at once); the same material, so the same program */
  lateMap(key, m) {
    if (Assets.billboards[key] || Assets.textures[key]) return;
    this.listen(Assets.onTex((k, t) => {
      if (k !== key || this.disposed || !t || t.userData.fallback || m.map === t) return;
      const old = m.map;
      m.map = t;
      if (old && this._own.has(old)) { this._own.delete(old); old.dispose(); }
    }));
  }
  /** S-019: take the build out of the scene and free every geometry, material, texture and instance buffer it made
   *  (own()); the shared materials and cached models stay for the next build. Clears every map and list and each prop's
   *  p._inst, so nothing reaches a disposed layer. Readers that cached parts of this Scenery are rebuilt in S-020 */
  dispose() {
    if (this.cullOff) this.setBase(false);   // the A/B base writes the shared variants' uniforms: give their values back
    if (this.root.parent) this.root.parent.remove(this.root);
    for (const x of this._own) x.dispose();
    this._own.clear();
    for (const L of this.layers) for (const p of L.items) if (p._inst && p._inst.L === L) p._inst = null;
    this.root.clear();
    this.meshes.length = 0; this.layers.length = 0;
    for (const m of [this.chests, this.shells, this.lanterns, this.plushies, this.secrets, this.reasons, this.thorns, this.finds, this.kit]) m.clear();
    this.greatTree = this.boughs = this.rings = this.spring = this.vaultGate = this.towerGlass = null;
    this._base = null; this._v = null;
    this.disposed = true;
  }
  build() {
    const W = this.W;
    this.buildInstanced(W.props.filter((p) => !p.removed && PROP_KIND[p.type]));
    // S-011: the fairy rings' glowshrooms (W.reasons home:reason-rings) have their own mesh (buildRings); W.deco is unchanged
    const ringIds = new Set(this.ringIds());
    const covered = decoCovered(W);   // (no tuft comes up through the paving, a bench, a beacon's plinth or anything else of the kit)
    // A scattered crystal can pierce the cradle. Leave the world's indices intact.
    const nest = hasPart('snow_cradle') && (W.reasons || []).find((r) => r.kind === 'cradle');
    const inNest = (d) => d.type === 'crystal' && nest && Math.hypot(d.x - nest.x, d.z - nest.z) < 0.95;
    this.buildInstanced(W.deco.filter((d, i) => !ringIds.has(i) && !covered(d) && !inNest(d)));
    this.buildKit();
    this.buildBuildings();
    this.buildGreatTree();
    this.buildBridges();
    this.buildDecks();
    this.buildLandmarks();
    this.buildAir();
    this.buildChests();
    this.buildShells();
    this.buildLanterns();
    this.buildPlushies();
    this.buildSecrets();
    this.buildFinds();
    this.buildReasons();
    this.buildRings();
    this.buildSpring();
    this.buildThorns();
    // static from here on: every matrix composed once. The moving parts keep matrixAutoUpdate: a chest's lid pivot, a
    // shell's spin, a lantern's paper, the swaying scarf, the spring (it grows in), a thornvine ring's group (WP7's scale
    // fade) and the ring (it withers)
    const moving = new Set();
    for (const c of this.chests.values()) moving.add(c.lid);
    for (const sh of this.shells.values()) moving.add(sh.spin);
    for (const L of this.lanterns.values()) moving.add(L.paper);
    for (const R of this.reasons.values()) if (R.sway) moving.add(R.sway);
    for (const T of this.thorns.values()) moving.add(T.group).add(T.ring);
    if (this.spring) moving.add(this.spring.group);
    if (this.greatTree) { moving.add(this.greatTree.group); if (this.greatTree.glb) { moving.add(this.greatTree.glb.a); moving.add(this.greatTree.glb.b); } }
    freeze(this.root, moving);
  }
  /** S-082a, S-082b: the Lamplighter kit (js/props-kit.js) as prop types like any other: the benches of W.waystones, the beacons and
   *  jetty lamps of W.beacons and W.storyMarks, the ruins of W.ruins, a curio's own prop (W.curios), the root-gates of W.rootGates and what seals
   *  them, a portal's `piece` (a Hollow door), the star doors of W.gates. They are lists of their own, not W.props, which the
   *  prints freeze (a recipe may also just addProp a ruin). What lights up on them, and the covers (`<id>:cover`: a root-gate's
   *  earth, a log's page), are js/kit-mod.js's */
  buildKit() {
    const W = this.W, out = [], item = (type, b, rot, s = 1, key = b.id, more = null) => { const p = { type, x: b.x, y: b.y, z: b.z, rot, s, ...more }; this.kit.set(key, p); out.push(p); };
    for (const b of W.waystones || []) item('kit_bench', b, b.facing);
    for (const b of W.beacons || []) item(b.kind === 'lamp' ? 'kit_jetty_lamp' : 'kit_beacon', b, b.rot, b.s);
    for (const b of W.storyMarks || []) if (b.kind === 'lamp' && !b.post) item('kit_jetty_lamp', b, b.rot, b.s);   // (S-091b: Duskwick's stilt lamps)
    for (const b of [...(W.ruins || []), ...(W.curios || [])]) { const type = b.prop ?? b.kind; if (type !== 'curio') item(type, b, b.rot, b.s, b.id, b.h ? { stretch: b.h / PILLAR_H } : null); }
    for (const b of W.rootGates || []) item('kit_rootgate', b, b.rot, b.s);
    for (const b of W.portals || []) if (b.piece) item(b.piece, b, b.facing);
    for (const b of W.gates || []) if (b.type === 'star_door') item('gate_star_door', b, b.rot);
    for (const b of W.ruins || []) if (b.kind === 'kit_log_niche') item('kit_log_page', b, b.rot, b.s, b.id + ':cover');
    for (const b of W.rootGates || []) item('kit_rootgate_plug', b, b.rot, b.s, b.id + ':cover');
    this.buildInstanced(out);
  }
  /** the W.deco indices of the three fairy rings' glowshrooms (W.reasons home:reason-rings, S-004), flat */
  ringIds() {
    const it = (this.W.reasons || []).find((r) => r.id === 'home:reason-rings');
    return it && it.rings ? it.rings.flat() : [];
  }
  /** S-011: the fairy rings' glowshrooms in one InstancedMesh of their own (the glowshroom geometry, each item's own
   *  transform), out of the regular glowshroom layer. Its toon material's glow is one value, ringGlow: day term = night
   *  term = ringGlow (HEAL_SC.ring dark before the Woods Starseed, ringHealed after). Dithered out like the glowing
   *  deco class (50-60 m) and culled by its nearest instance (C10) */
  buildRings() {
    const ids = this.ringIds(), model = propModel('glowshroom');
    if (!ids.length || !model || !model.geo) return;
    const mat = this.own(toonMat({ ...KIND.decoGlow.mat, instFade: HEAL_SC.ringFade }));
    const m = this.own(new THREE.InstancedMesh(weldIndexed(model.geo), mat, ids.length));   // the welded copy: cached with the model
    ids.forEach((i, k) => m.setMatrixAt(k, this.composeFor(this.W.deco[i])));
    m.computeBoundingSphere();
    m.name = 'fairyRings';
    m.castShadow = false; m.receiveShadow = true;
    m.userData.cull = { dist: HEAL_SC.ringCull, fade: 0 };
    this.root.add(m);
    this.rings = { mesh: m, mat, n: ids.length, glow: HEAL_SC.ring, from: HEAL_SC.ring, to: HEAL_SC.ring, t: HEAL_SC.ringEase };
    this.setRingGlow(HEAL_SC.ring, true);
  }
  /** the rings' glow strength: `instant` sets it, otherwise it eases (smoothstep) from the current value over
   *  HEAL_SC.ringEase s. → the target */
  setRingGlow(v, instant = false) {
    const R = this.rings;
    if (!R) return null;
    R.to = v;
    if (instant) { R.glow = R.from = v; R.t = HEAL_SC.ringEase; } else { R.from = R.glow; R.t = 0; }
    R.mat.userData.glowK.value.set(R.glow, R.glow);
    return v;
  }
  /** S-011: the warm spring (W.reasons home:heal-spring) and its steam, hidden until setSpring(true): one merged mesh
   *  (props.js healSpringModel; disc, rim stones, crocuses) level in its snow bank, and 24 steam puffs in
   *  one mesh (camera-facing quads moved in the vertex shader: they rise SPRING.rise m and fade, on U.uTime) */
  buildSpring() {
    const it = (this.W.reasons || []).find((r) => r.id === 'home:heal-spring');
    if (!it || it.x == null) return;
    const W = this.W, g = new THREE.Group();
    g.name = 'healSpring';
    const body = new THREE.Mesh(healSpringModel().geo, this.own(toonMat({ glow: true })));
    body.castShadow = false; body.receiveShadow = true;
    body.name = 'healSpringBody';
    g.add(body);
    const steam = springSteam();
    this.own(steam.geometry, steam.material);
    g.add(steam);
    g.position.set(it.x, it.y - 0.02, it.z);
    g.rotation.y = it.rot || 0;
    if (hasPart('heal_spring')) {
      // Keep the surface just above the high shore. Only the foot of the bank follows
      // the slope, on a disposable copy so returning to the island never stretches it twice.
      let low = Infinity, downhill = 0;
      for (let i = 0; i < 32; i++) {
        const a = i * TAU_ / 32, h = W.hAt(it.x + SPRING.r * Math.sin(a), it.z + SPRING.r * Math.cos(a));
        g.position.y = Math.max(g.position.y, h + 0.05 - SPRING.y);
        if (h < low) { low = h; downhill = a; }
      }
      // The deep courses face local azimuth 5.6. Retain the original turn when
      // they already face downhill, and align them on differently seeded slopes.
      if (Math.cos(downhill - g.rotation.y - 5.6) < 0.94) g.rotation.y = downhill - 5.6;
      const geo = this.own(body.geometry.clone()), p = geo.attributes.position;
      body.geometry = geo;
      for (let i = 0; i < p.count; i++) if (p.getY(i) < -1.79) {
        _p.fromBufferAttribute(p, i).applyQuaternion(g.quaternion).add(g.position);
        p.setY(i, Math.min(-1.8, W.hAt(_p.x, _p.z) - g.position.y - 0.16));
      }
      geo.computeBoundingBox(); geo.computeBoundingSphere();
    } else {
      g.quaternion.premultiply(layOn(W, it.x, it.z, 0.6, _q));
    }
    g.userData.cull = { dist: HEAL_SC.springCull };
    g.userData.warm = true;   // hidden until healed: WP7's boot warm-up still compiles its programs
    g.visible = false;
    this.root.add(g);
    this.spring = { group: g, body, steam, data: it, on: false, t: HEAL_SC.grow };
  }
  /** show (grow in over HEAL_SC.grow s, Ease.outBack; `instant` at once) or hide the warm spring → its state */
  setSpring(on, instant = false) {
    const P = this.spring;
    if (!P) return false;
    P.on = !!on;
    P.t = instant || !on ? HEAL_SC.grow : 0;
    P.group.visible = P.on;
    P.group.scale.setScalar(P.on ? (instant ? 1 : 1e-3) : 1);
    return P.on;
  }
  /** S-013: each W.thorns ring (props.js thornRingModel, one shared geometry, swaying 0.02 m in the wind like a bush) and
   *  the gem pouch on its stump at the centre (gemPouchModel closed and open: one shown). An owner GLB in its slot
   *  (THORN_GLB) replaces a code model. A ring is a knee-high thing: it shrinks away over 40-45 m (THORN_CULL; the Woods
   *  arena view, 50 m from its ring on 7151, is at the 200-call budget without it) and its pouch past 25 m */
  buildThorns() {
    const list = (this.W.thorns || []).filter((it) => it.x != null);
    if (!list.length) return;
    const ringMat = toonMat({ glow: true, sway: 0.02, swayBase: 0.1 }), ringOl = outlineMat({ ...OLC.bush, sway: 0.02, swayBase: 0.1 });
    const mat = toonMat({ glow: true }), ol = mats().solid.ol;
    this.own(ringMat, ringOl, mat);
    const glb = (k) => (Assets.has('models', THORN_GLB[k]) ? this.ownModel(makeModel(THORN_GLB[k], { outline: 'prop' })) : null);
    for (const it of list) {
      const g = new THREE.Group(), rg = glb('ring'), pg = glb('pouch');
      g.name = 'thorn_' + it.id;
      const ring = rg ? rg.group : meshWithOutline(thornRingModel(), ringMat, ringOl, { cast: true });
      ring.name = 'thornRing';
      g.add(ring);
      const pouch = new THREE.Group();
      pouch.name = 'gemPouch';
      const closed = pg ? pg.group : meshWithOutline(gemPouchModel(false), mat, ol, { cast: false });
      const open = pg ? null : meshWithOutline(gemPouchModel(true), mat, ol, { cast: false });
      pouch.add(closed);
      if (open) { open.visible = false; pouch.add(open); }
      pouch.rotation.y = (hash2(Math.round(it.x * 10), Math.round(it.z * 10), 71) - 0.5) * TAU_;
      pouch.userData.cull = { dist: THORN_CULL.pouch };
      g.add(pouch);
      g.position.set(it.x, it.y - 0.02, it.z);
      g.userData.cull = { dist: THORN_CULL.ring, fade: THORN_CULL.fade };
      g.userData.thorn = it.id;
      this.root.add(g);
      this.thorns.set(it.id, { group: g, ring, pouch, closed, open, data: it, cut: false, t: GATES.thornvine.wither, opened: false });
    }
  }
  /** a ring cut: it withers (scale Y 1 → 0 over GATES.thornvine.wither s, easing in), then hides; instant: hidden at once (a
   *  session from a save). cut = false shows it whole again (a new session) */
  witherThorn(id, instant = false, cut = true) {
    const T = this.thorns.get(id);
    if (!T) return;
    T.cut = !!cut;
    T.t = cut && !instant ? 0 : GATES.thornvine.wither;
    T.ring.visible = !cut || !instant;
    T.ring.scale.y = cut && instant ? 1e-3 : 1;
  }
  /** a pouch opened (its flap folded, the gems showing) or closed */
  setPouch(id, open) {
    const T = this.thorns.get(id);
    if (!T) return;
    T.opened = !!open;
    if (T.open) { T.open.visible = T.opened; T.closed.visible = !T.opened; }
  }
  /** G.debug: { id: { cut, ringShown, scaleY, opened } } */
  thornState() {
    const out = {};
    for (const [id, T] of this.thorns) out[id] = { cut: T.cut, ringShown: T.ring.visible, scaleY: +T.ring.scale.y.toFixed(3), opened: T.opened };
    return out;
  }
  buildInstanced(list) {
    const byType = new Map();
    const skin = (this.W.palette && this.W.palette.props) || null;   // S-084a: a land's own colours for the shipped props (js/realms/props/<land>.js)
    for (const p of list) {
      let look = p.type;
      // (a second look is two to four more draw calls: Duskwick has room for them, home's village has not, and a turned bush or stone looks another one)
      if (skin === 'duskwick' && look === 'bush' && hash2(Math.round(p.x * 10), Math.round(p.z * 10), 37) < 0.5) look = 'bush_b';
      if ((look === 'rock' || look === 'boulder') && hasPart(look)) {
        const alt = hash2(Math.round(p.x * 10), Math.round(p.z * 10), 53) < 0.5;
        const region = this.W.regionAt?.(p.x, p.z);
        const suffix = skin === 'duskwick' ? (alt ? '_dusk_b' : '') :
          region === REGION.PEAKS ? '_snow' : region === REGION.SHORES ? '_shore' : '';
        if (suffix && hasPart(look + suffix)) look += suffix;
      }
      // Keep one layer on inland sand. Only the two coasts have room for three.
      if (look === 'shell' && hasPart('shell') && (skin === 'duskwick' || this.W.regionAt?.(p.x, p.z) === REGION.SHORES)) {
        const h = hash2(Math.round(p.x * 10), Math.round(p.z * 10), 53);
        const variant = h < 1 / 3 ? 'shell_b' : h < 2 / 3 ? 'shell_c' : 'shell';
        if (hasPart(variant)) look = variant;
      }
      let a = byType.get(look);
      if (!a) byType.set(look, (a = []));
      a.push(p);
    }
    for (const [look, items] of byType) {
      const type = items[0].type;
      const cards = skin ? landCards(type, skin) : HOME_CARDS[type], atlas = cards && Assets.billboards[cards.key] ? Assets.atlas[cards.key] : null, tufts = !!(atlas && atlas.cells);   // its painted tufts, once their picture is here
      const model = tufts ? cached('cards|' + type + '|' + skin, () => ({ geo: cardTuft(cards, atlas), ol: null })) : propModel(look, skin);
      if (!model || !model.geo) continue;
      const kind = KIND[PROP_KIND[type]] ? PROP_KIND[type] : 'solid';
      const base = mats()[kind];
      const bs = model.geo.boundingSphere || (model.geo.computeBoundingSphere(), model.geo.boundingSphere);
      const n = items.length;
      let smax = 0;
      for (const p of items) smax = Math.max(smax, p.s || 1);
      const cls = classOf(kind, bs.radius * smax);
      const together = model.lod?.together ? model.lod : null;
      const own = together ? null : model.lod || null;   // S-082a: a model that brings its proxy ({ geo, hull, band, ink })
      const range = classRange(cls);
      // LOD: trees always; other classes when the model is heavy ([band start, band end, proxy triangles])
      // (a layer of a few instances, such as the 12 lamps or the one well, keeps its full model: the saving is nil)
      const lodCfg = together ? null : own ? own.band : cls === 'tree' ? [TP.lodBand[0], TP.lodBand[1], TP.lodTris] : TP.lod[cls] && triCount(model.geo) > TP.lodMin && n * triCount(model.geo) > TP.lodMinTotal ? TP.lod[cls] : null;
      // the welded draw copy of the model and its LOD proxy (+ the proxy's hull): cached with the model (derived())
      const geo = weldIndexed(model.geo), px = own ? { pg: weldIndexed(own.geo), hull: own.hull } : lodCfg ? proxyOf(model.plain || model.geo, lodCfg[2], type, skin) : null, pg = px ? px.pg : null;
      const band = pg ? [lodCfg[0], lodCfg[1]] : null;
      const cut = cls === 'tree' ? derived(model.geo, 'cut', () => canopyCut(model.geo)) : null;   // r3: canopy cutaway beside the TP camera (full model only)
      const L = {
        type, look, kind, cls, n, items, cast: base.cast, rad: bs.radius, cy: bs.center.y, cut,
        x: new Float32Array(n), z: new Float32Array(n), y: new Float32Array(n), r: new Float32Array(n),
        M: new Float32Array(n * 16), C: VARIATION[type] ? new Float32Array(n * 3) : null, hidden: new Uint8Array(n),
        slot0: new Int32Array(n).fill(-1), slot1: new Int32Array(n).fill(-1), slotS: new Int32Array(n).fill(-1), slotO: new Int32Array(n).fill(-1),
        range, band, far0: band ? band[1] : range ? range[1] : Infinity, far1: range ? range[1] : Infinity, olR: Infinity,
        m0: null, ol0: null, m1: null, olP: null, ms: null, msProxy: false, chunks: [], n0: 0, n0s: 0, nOl: 0, n1: 0, n1s: 0, ns: 0,
        // cone margin (deg): cheap short-range deco packs a much wider cone, so turning rarely re-packs it
        // Repack the two dense woods layers after 2° of yaw. Keep the full
        // view, fade range, sphere padding and shadow-only slots.
        margin: ((type === 'glowshroom' || type === 'stump') && hasPart(type) ? 4 : cls === 'deco' || cls === 'glow' ? TP.coneMarginDeco : TP.coneMargin) * Math.PI / 180, v: null, dirty: true,
      };
      items.forEach((p, k) => {
        this.composeFor(p);
        _m.toArray(L.M, k * 16);
        const s = p.s || 1;
        const sy = s * (p.stretch || 1);
        L.x[k] = p.x; L.z[k] = p.z; L.y[k] = p.y + L.cy * sy - (cls === 'tree' ? 0.08 : 0);
        L.r[k] = bs.radius * Math.max(s, sy);
        if (L.C) {
          const h = hash2(Math.round(p.x * 10), Math.round(p.z * 10), 7), vari = VARIATION[type];
          const v = 1 + (h - 0.5) * 2 * vari;
          L.C[k * 3] = v * (1 + (h - 0.5) * vari * 0.6); L.C[k * 3 + 1] = v; L.C[k * 3 + 2] = v * (1 - (h - 0.5) * vari * 0.5);
          // Copse-sized patches of honey, pine and blue-green, kept on both LODs.
          if (skin) { /* (home's own greens) */ } else if (type === 'tree_round' || type === 'tree_pine' || type === 'bush') {
            const tint = 0.45 * Math.sin(p.x * 0.21 + p.z * 0.14) + 1.1 * (h - 0.5);
            L.C[k * 3] *= 0.98 + tint * 0.62;
            L.C[k * 3 + 1] *= 0.94 + tint * 0.10;
            L.C[k * 3 + 2] *= 1.13 - tint * 0.47;
          }
          if (p.tint) for (let c = 0; c < 3; c++) L.C[k * 3 + c] *= p.tint[c];   // S-083: a land's own stone (linear r, g, b factors)
        }
        p._inst = { L, k };
      });
      // CPU-side 40 m buckets (the world chunks) with bounding circles, so a pack only visits the chunks in range
      const buckets = new Map(), half = this.W.half, nch = Math.ceil(this.W.size / CHUNK);   // key ci·64 + cj: to a 2,560 m grid
      items.forEach((p, k) => {
        const ci = Math.min(nch - 1, Math.max(0, Math.floor((p.x + half) / CHUNK))), cj = Math.min(nch - 1, Math.max(0, Math.floor((p.z + half) / CHUNK)));
        const key = ci * 64 + cj; let b = buckets.get(key); if (!b) buckets.set(key, (b = [])); b.push(k);
      });
      for (const idx of buckets.values()) {
        let cx = 0, cz = 0;
        for (const k of idx) { cx += L.x[k]; cz += L.z[k]; }
        cx /= idx.length; cz /= idx.length;
        let r = 0;
        for (const k of idx) r = Math.max(r, Math.hypot(L.x[k] - cx, L.z[k] - cz) + L.r[k]);
        L.chunks.push({ x: cx, z: cz, r, idx: Int32Array.from(idx) });
      }
      // meshes: full model (+ hull), tree proxy, shadow-only casters
      // color: instance colours (L.C); the shadow-only mesh has none (the depth pass never reads them)
      const inst = (geo, mat, cast, color = !!L.C) => {
        const m = this.own(new THREE.InstancedMesh(geo, mat, n));
        m.count = 0; m.visible = false; m.frustumCulled = false;
        m.castShadow = cast; m.receiveShadow = true;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        if (color) { m.setColorAt(0, _c.setRGB(1, 1, 1)); m.instanceColor.setUsage(THREE.DynamicDrawUsage); }
        m.userData.scatter = type;
        m.matrixAutoUpdate = false;   // at the origin for good: the instances carry the transforms
        this.root.add(m); this.meshes.push(m);
        return m;
      };
      const fo = range ? { instFade: range } : {}, use = L.C ? 'instCol' : 'inst';
      const near = kind === 'bush' && (!skin || skin === 'duskwick') ? { ...fo, leafPrint: 'bush' } : fo;
      // A forked pine keeps only its central bole. All other trees
      // keep the old full bark mask, including bent palms and coconuts.
      const bodyCut = cut && !model.geo.userData.trunkRadius ? [cut[0], cut[1], cut[1], cut[3]] : cut;
      const mat0 = tufts ? this.own(toonMat({ ...KIND[kind].mat, ...fo, ...(!skin && { grad: 'terrain', rim: 0 }), map: Assets.billboards[cards.key], alphaTest: TP.grass.alphaTest })) : band ? variant(kind, { lod: 0, lodBand: band, ...near, ...(bodyCut ? { cut: bodyCut } : {}) }, use) : variant(kind, near, use);
      L.m0 = inst(geo, mat0, base.cast);
      // Swap the whole house layer with hysteresis. A mixed view keeps the detailed
      // cabins in one draw and one hull, without a second pair for distant cabins.
      if (together) L.swap = { band: together.band, near: geo, ink: model.ol, far: weldIndexed(together.geo), hull: together.hull };
      if (tufts && !skin) {
        // Low quality switches the existing layer back to the code tuft. Keep its slots and cut state.
        L.cards = { geo, mat: mat0, mesh: weldIndexed(propModel(type).geo), plain: variant(kind, fo, use), colors: L.C };
      }
      // draw order (three sorts opaque meshes by renderOrder, then material id, then depth): the trees' full models first
      // (the big near occluders), every outline hull after the terrain (renderOrder 1), so hull and ground fragments
      // behind a body fail the early depth test. Same picture; 0.5-0.7 ms less GPU in the woods at 1080p
      if (cls === 'tree') L.m0.renderOrder = -1;
      if (base.cast) {   // the shadow pass draws only the full models inside the light box (packed first)
        L.m0.onBeforeShadow = function () { this.userData.full = this.count; this.count = L.n0s; };
        L.m0.onAfterShadow = function () { this.count = this.userData.full; };
      }
      if ((base.ol || type === 'shell') && model.ol) {
        // its own material: no hull while the eye is inside this model's radial profile (in a pine tier, a bush, a crown)
        const olm = olVariant(kind, band, 0, null, skin ? look + '@' + skin : look, cut);
        setHullProfile(olm, derived(model.ol, 'prof', () => radialProfile(model.ol)));
        const om = this.own(new THREE.InstancedMesh(model.ol, olm, n));   // own instance buffer: only the items inside the hull's fade end
        om.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        om.count = 0; om.visible = false; om.frustumCulled = false; om.castShadow = false; om.raycast = () => {}; om.userData.scatter = type; om.renderOrder = 2;
        om.matrixAutoUpdate = false;
        this.root.add(om); this.meshes.push(om);
        L.ol0 = om; L.m0.userData.outline = om;
        L.olR = Math.min(L.far0, olFar(olm));
      }
      if (pg) {
        L.m1 = inst(pg, variant(kind, { lod: 1, lodBand: band, ...fo }, use), base.cast);
        L.m1.userData.lod = 1; L.lodTris = triCount(pg);
        // the shadow pass draws only the proxies inside the light box (they are packed first)
        L.m1.onBeforeShadow = function () { this.userData.full = this.count; this.count = L.n1s; };
        L.m1.onAfterShadow = function () { this.count = this.userData.full; };
        if (base.ol && px.hull) {   // the proxy's own outline hull (shares the proxy's instance buffer and count)
          const pm = this.own(new THREE.InstancedMesh(px.hull, own ? olVariant(kind, band, 1, range, type, null, own.ink) : olVariant(kind, band, 1, range), n));   // the hull: cached with the proxy
          pm.instanceMatrix = L.m1.instanceMatrix;
          pm.renderOrder = 2; pm.matrixAutoUpdate = false;
          pm.count = 0; pm.visible = false; pm.frustumCulled = false; pm.castShadow = false; pm.raycast = () => {}; pm.userData.scatter = type;
          this.root.add(pm); this.meshes.push(pm);
          L.olP = pm; L.m1.userData.outline = pm; L.inkR = own ? own.ink[1] : Infinity;
        }
      }
      // shadow-only casters (behind the view, and full models farther than shadowFullR): the proxy where there is one
      // (no instance colours, its own instanced material: drawn by the depth pass only)
      if (base.cast) { L.ms = inst(pg || geo, variant(kind, {}, 'inst'), true, false); L.ms.layers.set(LAYER_SHADOW); L.ms.receiveShadow = false; L.msProxy = !!pg; }
      this.layers.push(L);
    }
  }
  /** Match NearGrass's splat tint once per build, and share its quality setting. */
  setGroundCards(tint) {
    for (const L of this.layers) {
      const c = L.cards;
      if (!c) continue;
      if (tint && !c.tinted) {
        c.tinted = c.colors.slice();
        const W = this.W, A = W.splatK && W.splatA;
        for (let i = 0; i < L.n; i++) {
          const k = A ? W.splatK(L.x[i], L.z[i]) * 4 : 0;
          const f = A?.[k + 1] || 0, m = A?.[k + 2] || 0, g = A?.[k] || (f + m ? 0 : 1);
          for (let j = 0; j < 3; j++) {
            const t = (g * tint.grass[j] + f * tint.forest[j] + m * tint.meadow[j]) / (g + f + m);
            c.tinted[i * 3 + j] *= L.type === 'flowers' ? 0.75 + 0.25 * t : t;
          }
        }
      }
      L.m0.geometry = tint ? c.geo : c.mesh;
      L.m0.material = tint ? c.mat : c.plain;
      L.C = tint ? c.tinted : c.colors;
      L.dirty = true;
    }
  }
  composeFor(p) {
    _e.set(0, p.rot || 0, 0);
    _q.setFromEuler(_e);
    if (p.type === 'kit_ruin_ring') _q.premultiply(layOn(this.W, p.x, p.z, 1, _q2));
    const sink = p.type.startsWith('tree') ? 0.08 : p.type === 'boulder' || p.type === 'rock' ? 0.12 : 0;
    _p.set(p.x, p.y - sink, p.z);
    const s = p.s || 1;
    _s.set(s, s * (p.stretch || 1), s);
    _m.compose(_p, _q, _s);
    return _m;
  }
  /** cut / broken: gone from every mesh it is packed in right now (stable id p._inst) */
  hide(p) {
    const r = p && p._inst;
    if (!r || !r.L) return;
    const L = r.L, k = r.k;
    L.hidden[k] = 1;
    for (const [mesh, slots] of [[L.m0, L.slot0], [L.ol0, L.slotO], [L.m1, L.slot1], [L.ms, L.slotS]]) {
      if (!mesh || slots[k] < 0) continue;
      const a = mesh.instanceMatrix.array, o = slots[k] * 16;
      for (let i = 0; i < 16; i++) a[o + i] = 0;
      mesh.instanceMatrix.addUpdateRange(o, 16); mesh.instanceMatrix.needsUpdate = true;
      slots[k] = -1;
    }
  }
  /** regrown: packed again by the next cull() (show(p, { grow }) keeps the old signature; grow is accepted) */
  show(p) {
    const r = p && p._inst;
    if (!r || !r.L) return;
    r.L.hidden[r.k] = 0;
    r.L.dirty = true;
  }
  /**
   * Re-pack every layer for this camera when needed (WP7 perf module, afterCamera). view = { x, z, fx, fz, cosH, full,
   * box: { tx, ty, tz, ax, ay, az, bx, by, bz, E } | null } (light-space box of the sun's shadow camera) → true when packed
   */
  cull(view, force = false) {
    const t0 = performance.now(), all = force || this.dirty;
    let n = 0;
    for (const L of this.layers) {
      if (!all && !L.dirty && !this.needs(L, view)) continue;
      this.pack(L, view);
      // the view this layer was packed for (one record per layer, rewritten in place: no garbage per pack)
      const o = L.v || (L.v = { x: 0, z: 0, fx: 0, fz: 0, half: 0, full: false, box: null, _box: {} });
      o.x = view.x; o.z = view.z; o.fx = view.fx; o.fz = view.fz; o.half = view.half; o.full = view.full;
      o.box = view.box ? Object.assign(o._box, view.box) : null;
      L.dirty = false; n++;
    }
    this.dirty = false;
    if (n) { this.packs++; this.packMs = performance.now() - t0; this.packLayers = n; }
    return n > 0;
  }
  /** a layer re-packs when the camera moved repackMove, turned (or widened the view) by half its cone margin, or the sun's
   *  shadow box moved (casters) */
  needs(L, v) {
    const o = L.v;
    if (!o || v.full !== o.full) return true;
    const dx = v.x - o.x, dz = v.z - o.z;
    if (dx * dx + dz * dz >= TP.repackMove * TP.repackMove) return true;
    if (L.cast && boxMoved(v.box, o.box)) return true;
    if (v.full || v.half + L.margin >= Math.PI * 0.98) return false;
    return Math.acos(Math.max(-1, Math.min(1, v.fx * o.fx + v.fz * o.fz))) + Math.max(0, v.half - o.half) >= L.margin * 0.5;
  }
  pack(L, v) {
    const off = this.cullOff, near = TP.nearAll, B = v.box, pad = TP.shadowPad, mv = TP.repackMove + 0.5, sfr = L.msProxy && !off ? TP.shadowFullR : Infinity;
    const H = v.half + L.margin, full = v.full || H >= Math.PI * 0.98, cosH = Math.cos(H);
    const lod0 = L.m1 ? L.band[0] - mv : Infinity, far1 = L.far1 + mv;
    const far0 = off ? Infinity : L.far0 + mv, olR = L.olR + mv;
    const tmp = Scenery._tmp || (Scenery._tmp = { a: new Int32Array(1 << 15), b: new Int32Array(1 << 15), c: new Int32Array(1 << 15), d: new Int32Array(1 << 15), e: new Int32Array(1 << 15), o: new Int32Array(1 << 15) });
    if (tmp.a.length < L.n) for (const k in tmp) tmp[k] = new Int32Array(L.n * 2);
    // a: full model in the light box, b: full model, o: outlined (near), c: proxy in the box, d: proxy, e: shadow-only
    let na = 0, nb = 0, nc = 0, nd = 0, ne = 0, no = 0;
    const maxR = Math.max(L.m1 ? far1 : far0, L.ms ? 120 : 0);
    const inBox = (k) => {
      if (!B) { const dx = L.x[k] - v.x, dz = L.z[k] - v.z; return dx * dx + dz * dz < 3600; }
      const dx = L.x[k] - B.tx, dy = L.y[k] - B.ty, dz = L.z[k] - B.tz, e = B.E + L.r[k] + pad;
      return Math.abs(dx * B.ax + dy * B.ay + dz * B.az) <= e && Math.abs(dx * B.bx + dy * B.by + dz * B.bz) <= e;
    };
    L.slot0.fill(-1); L.slot1.fill(-1); L.slotS.fill(-1); L.slotO.fill(-1);
    for (const ch of L.chunks) {
      const cdx = ch.x - v.x, cdz = ch.z - v.z, dc = Math.sqrt(cdx * cdx + cdz * cdz);
      if (dc - ch.r > maxR) continue;
      const chunkCone = off || full || dc < ch.r + near || (ch.x - v.x) * v.fx + (ch.z - v.z) * v.fz >= cosH * dc - ch.r - mv;
      if (!chunkCone && !L.ms) continue;
      for (let j = 0; j < ch.idx.length; j++) {
        const k = ch.idx[j];
        if (L.hidden[k]) continue;
        const dx = L.x[k] - v.x, dz = L.z[k] - v.z, d = Math.sqrt(dx * dx + dz * dz), r = L.r[k];
        // inside the view cone (sphere test, conservative), or close enough to show at the screen edge whatever the yaw
        const cone = off || full || d < near + r || dx * v.fx + dz * v.fz >= cosH * d - r - mv;
        if (cone && d <= far0) {
          // in the light box: the full model casts its own shadow up to shadowFullR, beyond that its proxy (shadow-only) does
          if (L.cast && inBox(k)) { if (d <= sfr) tmp.a[na++] = k; else { tmp.b[nb++] = k; tmp.e[ne++] = k; } } else tmp.b[nb++] = k;
          if (L.ol0 && (off || d <= olR)) tmp.o[no++] = k;
        }
        if (cone && !off && d > lod0 && d <= far1) { if (L.cast && inBox(k)) tmp.c[nc++] = k; else tmp.d[nd++] = k; }
        if (!cone && L.ms && !off && d < 120 && inBox(k)) tmp.e[ne++] = k;
      }
    }
    if (L.swap) {
      const s = L.swap, limit = s.band[L.m0.geometry === s.far ? 0 : 1];
      const far = !off && !L.items.some((_, k) => Math.hypot(L.x[k] - v.x, L.z[k] - v.z) < limit);
      L.m0.geometry = far ? s.far : s.near;
      if (L.ol0) L.ol0.geometry = far ? s.hull : s.ink;
      if (L.ms) L.ms.geometry = s.far;
    }
    L.n0 = na + nb; L.n0s = na; L.nOl = no; L.n1 = nc + nd; L.n1s = nc; L.ns = ne;
    writeMesh(L, L.m0, L.slot0, tmp.a, na, tmp.b, nb);
    if (L.ol0) writeMesh(L, L.ol0, L.slotO, tmp.o, no, null, 0);
    if (L.m1) writeMesh(L, L.m1, L.slot1, tmp.c, nc, tmp.d, nd);
    if (L.olP) { L.olP.count = L.m1.count; L.olP.visible = L.m1.visible && (L.inkR === Infinity || off || inkNear(L, v, tmp, nc, nd, L.inkR + mv)); }
    if (L.ms) writeMesh(L, L.ms, L.slotS, tmp.e, ne, null, 0);
  }
  /** A/B base (G.debug.perf.cull(false)): every item packed as its full model, no instance fade, LOD dither or outline
   *  distance fade, so the culled view can be compared with "everything drawn" (on = true); false restores */
  setBase(on) {
    this.cullOff = !!on; this.dirty = true;
    const BIG = [1e9, 2e9], keep = this._base || (this._base = new Map());
    for (const L of this.layers) {
      const mats = [L.m0, L.ol0, L.m1, L.olP, L.ms].map((m) => m && m.material);
      if (L.cards) mats.push(L.cards.mat, L.cards.plain);   // the quality level swaps the two: both follow
      for (const m of mats) {
        const u = m && m.userData;
        if (!u) continue;
        for (const k of ['lodBand', 'instFade', 'far']) {
          const un = u[k];
          if (!un || !un.value) continue;
          if (!keep.has(un)) keep.set(un, un.value.toArray());
          un.value.fromArray(on ? BIG : keep.get(un));
        }
      }
    }
  }
  /** pack counts for tests / G.debug.perf.state() */
  stats() {
    const out = { packs: this.packs, packMs: +this.packMs.toFixed(3), layers: {} };
    let tris = 0;
    for (const L of this.layers) {
      const t0 = L.m0.geometry.index ? L.m0.geometry.index.count / 3 : L.m0.geometry.attributes.position.count / 3;
      out.layers[L.look] = { cls: L.cls, n: L.n, full: L.n0, outlined: L.nOl, proxy: L.n1, proxyHull: !!L.olP, proxyShadow: L.n1s, shadowOnly: L.ns, lodTris: L.lodTris || null };
      tris += L.n0 * t0;
    }
    out.fullTris = tris;
    return out;
  }
  /** S-087: the cottages and the shop stand still and share one material: one shape, one draw and one ink line for all of them, not two each (and one shadow) */
  buildBuildings() {
    const W = this.W, big = mats().big;
    // the models are cached for the session (pure functions of props.js) and welded for drawing: never own() them (each building is a copy, in its place)
    const model = { house_a: () => cached('houseA', () => weldBuilt(houseA())), house_b: () => cached('houseB', () => weldBuilt(houseB())), shop: () => cached('shop', () => weldBuilt(shopModel())) };
    const all = (W.houses || []).map((h) => [model[h.type === 'house_a' ? 'house_a' : 'house_b'](), h]);
    if (W.shop) all.push([model.shop(), W.shop]);
    if (!all.length) return;
    const put = (k) => mergeGeometries(all.map(([m, at]) => m[k].clone().rotateY(at.rot).translate(at.x, at.y - 0.05, at.z)), false);
    const g = meshWithOutline(this.ownBuilt({ geo: put('geo'), ol: put('ol') }), big.m, big.ol, { receive: true });
    g.name = 'buildings';
    let start = 0;
    shadowOnlyNear(g, all.map(([m, at]) => { const n = m.geo.index ? m.geo.index.count : m.geo.attributes.position.count; start += n; return [at.x, at.y + 2.4, at.z, 5, start - n, n]; }));
    g.userData.cull = { dist: Infinity };   // built in world coordinates (origin at 0, 0): never by distance
    this.root.add(g);
  }
  buildGreatTree() {
    const W = this.W;
    if (!W.greatTree) return;   // another realm (S-021): no Great Tree, no tree, boughs or crown
    const g = new THREE.Group();
    g.position.set(W.greatTree.x, W.greatTree.y - 0.1, W.greatTree.z);
    g.userData.cull = { dist: Infinity };
    this.root.add(g);
    // the art pipeline's GLBs when present (sleepy + bloom); the procedural tree only without them (perf: it was built
    // and hidden under the GLB on every build)
    const sh = W.greatTree.scaleHeight;   // WP9 sets it in world.js (≈ 19.8 m); absent → the manifest height
    const glbA = this.ownModel(makeModel('great_tree', { outline: 'big', occ: true, receive: true, height: sh }));
    if (glbA) {
      const glbB = this.ownModel(makeModel('great_tree_bloom', { outline: 'big', occ: true, receive: true, height: sh && sh * bloomK() }));
      g.add(glbA.group);
      if (glbB) { glbB.group.visible = false; g.add(glbB.group); }
      const h = glbA.height;
      this.greatTree = {
        group: g, canopy: null, bloom: null, sleepy: null, awake: null, height: h, glb: { a: glbA.group, b: glbB ? glbB.group : null },
        branchEnds: [0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2 + 0.5; return [Math.sin(a) * h * 0.33, h * 0.62, Math.cos(a) * h * 0.33]; }),
      };
      this.greatTree.footprint = footprintRadius(glbA.group, h);
      // the bloom model is deferred (loaded after the boot's assets): it joins the tree when it lands
      if (!glbB && Assets.modelPending('great_tree_bloom')) {
        const off = this.listen(Assets.onModel((k) => { if (k === 'great_tree_bloom' && !this.disposed) { off(); this.attachBloom(); } }));
      }
    } else {
      const parts = treeParts();   // cached for the session
      const big = mats().big, can = mats().canopy;
      g.add(meshWithOutline(parts.trunk, big.m, big.ol, { receive: true }));
      const canopy = meshWithOutline(parts.canopy, can.m, can.ol);
      const bloom = meshWithOutline(parts.bloom, can.m, can.ol);
      bloom.visible = false;
      const sleepy = meshWithOutline(parts.sleepy, big.m, null, { cast: false });
      const awake = meshWithOutline(parts.awake, big.m, null, { cast: false });
      awake.visible = false;
      g.add(canopy, bloom, sleepy, awake);
      this.greatTree = { group: g, canopy, bloom, sleepy, awake, branchEnds: parts.branchEnds, height: 14 };
    }
    this.buildBoughs();
  }
  /** S-009: the four seed boughs on the Tree group (they follow the GLB or the procedural tree; no collider): one merged
   *  branch geometry with its outline (2 draws) and two instanced card meshes, leaf and blossom (2 draws). A bough in
   *  leaf shows its leaf cards (scale 1) and hides its blossom cards (scale 0), and the reverse once it has blossomed */
  buildBoughs() {
    const T = this.greatTree, W = this.W;
    if (!T) return;
    // the procedural tree is built at the world's scale height (props.js greatTreeParts), whatever T.height says yet
    const H = T.glb ? T.height : (W.greatTree.scaleHeight || T.height), B = BOUGH;
    const g = new THREE.Group();
    g.name = 'boughs';
    g.userData.cull = { dist: BOUGH.cull, fade: 0 };
    if (hasPart('bough_bloom')) return this.paintedBoughs(T, g, H);
    const gb = new GB();
    const list = BOUGHS.map((b, bi) => {
      const az = boughAz(b), sx = Math.sin(az), sz = Math.cos(az), R = B.r * H + b.steps * B.step, r0 = R - B.len * H;
      const at = (r, y) => new THREE.Vector3(sx * r, y, sz * r);
      // a gentle curve out and up (the mid point sags a little below the straight line), tapered toward the tip
      const mid = at((r0 + R) / 2, ((B.y0 + B.y1) / 2) * H - 0.25);
      mid.x += sz * 0.47; mid.z -= sx * 0.47;
      const curve = new THREE.CatmullRomCurve3([at(r0, B.y0 * H), mid, at(R, B.y1 * H)]);
      const tseg = 8, rs = 6, tube = new THREE.TubeGeometry(curve, tseg, B.tube, rs, false), pos = tube.attributes.position;
      for (let i = 0; i <= tseg; i++) {
        const c = curve.getPointAt(i / tseg), k = 1 - (1 - B.taper) * (i / tseg);
        for (let j = 0; j <= rs; j++) { const v = i * (rs + 1) + j; pos.setXYZ(v, c.x + (pos.getX(v) - c.x) * k, c.y + (pos.getY(v) - c.y) * k, c.z + (pos.getZ(v) - c.z) * k); }
      }
      tube.computeVertexNormals();
      gb.add(tube, B.bark);
      return { ...b, i: bi, az, R, c: at(R, B.y1 * H), on: false, t: B.grow };
    });
    const built = this.ownBuilt(gb.build());
    const bark = mats().big;
    const branch = meshWithOutline(built, bark.m, bark.ol, { cast: false });
    g.add(branch);
    // the cards: a crossed pair of card × card quads (uv: the whole texture, or for the leaf card its leafy top half)
    const card = (v0) => {
      const q1 = new THREE.PlaneGeometry(B.card, B.card), q2 = q1.clone();
      q2.rotateY(Math.PI / 2);
      const geo = this.own(mergeGeometries([q1, q2]));
      q1.dispose(); q2.dispose();
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, v0 + uv.getY(i) * (1 - v0));
      return geo;
    };
    const leafTex = Assets.billboards.gt_foliage_card_b ? Assets.tex('gt_foliage_card_b') : this.own(leafFallback());
    const bloomTex = Assets.billboards.tree_blossom_cluster ? Assets.tex('tree_blossom_cluster') : this.own(blossomFallback());
    const cardMat = (map) => { const m = this.own(toonMat({ map, vc: false, side: THREE.DoubleSide })); m.alphaTest = 0.5; return m; };
    const n = BOUGHS.length * B.cards;
    const leaf = this.own(new THREE.InstancedMesh(card(Assets.billboards.gt_foliage_card_b ? 0.5 : 0), cardMat(leafTex), n));
    const bloom = this.own(new THREE.InstancedMesh(card(0), cardMat(bloomTex), n));
    this.lateMap('tree_blossom_cluster', bloom.material);   // (deferred art: the drawn blossom until it lands)
    leaf.name = 'boughLeaf'; bloom.name = 'boughBlossom';
    // per card: an offset inside the ball and an orientation, from hash2(bough, k, 7…) (no RNG)
    const cards = [];
    for (const b of list) {
      for (let k = 0; k < B.cards; k++) {
        const h = (j) => hash2(b.i, k, 7 + j);
        const u = h(0) * 2 - 1, th = h(1) * TAU_, rr = (B.ball / 2 - B.card * 0.25) * Math.cbrt(h(2)), sq = Math.sqrt(1 - u * u);
        const off = new THREE.Vector3(Math.cos(th) * sq * rr, u * rr, Math.sin(th) * sq * rr);
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((h(3) - 0.5) * 0.9, h(4) * TAU_, (h(5) - 0.5) * 0.9));
        const s = 0.85 + 0.3 * h(6);
        cards.push({ b, slot: b.i * B.cards + k, p: b.c.clone().add(off), q, s });
      }
    }
    const white = new THREE.Color(1, 1, 1);
    for (const c of cards) {
      _m.compose(c.p, c.q, _s.setScalar(c.s));
      leaf.setMatrixAt(c.slot, _m); bloom.setMatrixAt(c.slot, _m);
      leaf.setColorAt(c.slot, _c.setRGB(0.8, 0.98, 0.62));
      bloom.setColorAt(c.slot, _c.copy(white).lerp(new THREE.Color(c.b.tint), B.mix));
    }
    leaf.computeBoundingSphere(); bloom.computeBoundingSphere();   // with every card at full size: culling stays right
    for (const m of [leaf, bloom]) { m.castShadow = false; m.receiveShadow = false; m.instanceColor.needsUpdate = true; }
    g.add(leaf, bloom);
    T.group.add(g);
    this.boughs = { group: g, branch, leaf, bloom, list, cards, H, tris: triCount(built.geo) };
    for (const b of list) this.poseBough(b);
  }
  /** Share the four existing bough draws. The cloud and its ink grow in
   *  the branch buffers, the two instanced meshes carry leaves and flowers. */
  paintedBoughs(T, g, H) {
    const B = BOUGH, wood = weldBuilt(paintedPart('bough_branch')), puff = weldBuilt(paintedPart('bough_bloom'));
    const colours = [
      [0xffc2d6, 0xf58bb0, 0xcf5f8c], [0xeaf7ff, 0xa9d4f7, 0x6fa3dc],
      [0xffd0c0, 0xff9280, 0xd9604f], [0xfff0c0, 0xffd36b, 0xdc9a3a],
    ];
    // The south fork sits higher to clear Wenna, the west just under the hanging leaves.
    const steps = [5, 8, 1, 8], height = [0.586, 0.586, 0.635, 0.566];
    const list = BOUGHS.map((b, i) => {
      const az = boughAz(b), R = B.r * H + steps[i] * B.step;
      const c = new THREE.Vector3(0, H * height[i], R).applyAxisAngle(THREE.Object3D.DEFAULT_UP, az);
      return { ...b, steps: steps[i], i, az, R, c, on: false, t: B.grow };
    });
    const clouds = [], built = {};
    for (const key of ['geo', 'ol']) {
      const base = wood[key], shape = puff[key], count = shape.attributes.position.count;
      // Seat the cut ends inside both canopy states while keeping each tip at c.
      const stems = list.map(({ az, c, i }) => {
        const rootLift = [0.92, 0.38, 0, 0.46][i];
        const stem = base.clone().translate(0, -0.88, -3.6);
        stem.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0, 0, 0, -rootLift / 3.6));
        return stem.rotateY(az).translate(c.x, c.y, c.z);
      });
      const caps = list.map(({ az, c, i }) => {
        const cap = shape.clone().rotateY(az).translate(c.x, c.y, c.z);
        if (key === 'geo') {
          // Only the puff has one of the three north key colours. Leave the
          // little flowers between lobes cream and gold.
          const a = cap.attributes.color, palette = colours[i].map(v => new THREE.Color(v));
          for (let j = 0; j < a.count; j++) {
            const k = colours[0].indexOf(_c.fromBufferAttribute(a, j).getHex());
            if (k >= 0) { const v = palette[k]; a.setXYZ(j, v.r, v.g, v.b); }
          }
        }
        return cap;
      });
      const geo = built[key] = this.own(mergeGeometries([...stems, ...caps]));
      geo.computeBoundingSphere();
      const pos = geo.attributes.position, rest = pos.array.slice(), first = base.attributes.position.count * list.length;
      // Keep the initial bounds through the animation, including the outBack overshoot.
      geo.boundingSphere.radius += 0.25;
      const stemIndices = base.index.count * list.length, block = shape.index.count;
      const capIndices = geo.index.array.slice(stemIndices);
      let mask = -1;
      clouds.push((b, e) => {
        const start = first + count * b.i, c = b.c;
        for (let j = start; j < start + count; j++) {
          const k = j * 3;
          pos.setXYZ(j, c.x + (rest[k] - c.x) * e, c.y + (rest[k + 1] - c.y) * e, c.z + (rest[k + 2] - c.z) * e);
        }
        pos.needsUpdate = true;
        // Pack only active crowns, even if the player places the seeds out of order.
        const active = list.reduce((bits, x) => (x.on || x.t < B.grow) ? bits | (1 << x.i) : bits, 0);
        if (mask === active) return;
        mask = active;
        let end = stemIndices;
        for (const x of list) if (active & (1 << x.i)) {
          geo.index.array.set(capIndices.subarray(block * x.i, block * (x.i + 1)), end);
          end += block;
        }
        geo.index.needsUpdate = true;
        geo.setDrawRange(0, end);
      });
    }
    const big = mats().big, branch = meshWithOutline(built, big.m, big.ol, { cast: false });
    const inst = (name) => {
      const geo = this.own(weldIndexed(paintedPart(name).geo)), mat = variant('big', {}, name === 'bough_leaf' ? 'inst' : 'instCol');
      return this.own(new THREE.InstancedMesh(geo, mat, list.length * B.cards));
    };
    const leaf = inst('bough_leaf'), bloom = inst('bough_flower'), cards = [];
    // Fourteen exposed flower seats, in local space relative to the fork.
    const seats = [
      [-1.29,-.068,-.058,.759, -.55,-.67,.47], [-1.29,-.068,-.058,.759, -.45,.33,.81],
      [-1.29,-.068,-.058,.759, -.57,-.25,-.78], [-.618,.416,-.248,.861, -.23,.91,.32],
      [-.618,.416,-.248,.861, -.04,.05,-.98], [.44,.454,-.16,.911, .49,.46,.74],
      [.44,.454,-.16,.911, .41,.18,-.91], [1.292,-.09,.057,.741, .43,-.79,.44],
      [1.292,-.09,.057,.741, .23,.14,.97], [1.292,-.09,.057,.741, .5,-.18,-.84],
      [-.568,-.246,.39,.863, -.25,.18,.94], [-.568,-.246,.39,.863, .18,-.97,.22],
      [.54,-.258,.44,.83, .21,-.91,.35], [.54,-.258,.44,.83, .65,.18,.74],
    ];
    const up = THREE.Object3D.DEFAULT_UP, forward = new THREE.Vector3(0, 0, 1), white = new THREE.Color(1, 1, 1);
    for (const b of list) {
      for (let k = 0; k < B.cards; k++) {
        const [x, y, z, r, nx, ny, nz] = seats[k], slot = cards.length;
        const n = new THREE.Vector3(nx, ny, nz).normalize(), s = 0.89 + 0.14 * hash2(b.i, k, 7);
        const p = new THREE.Vector3(x, y, z).addScaledVector(n, r * 0.975).applyAxisAngle(up, b.az).add(b.c);
        const q = new THREE.Quaternion().setFromUnitVectors(forward, n.applyAxisAngle(up, b.az));
        const leafQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.48 * Math.sin(1.6 * k) - 0.3, b.az + 2.4 * k, 0, 'YXZ'));
        cards.push({ b, slot, p, q, s, root: b.c, leafQ });
        bloom.setMatrixAt(slot, _m.compose(p, q, _s.setScalar(s)));
        leaf.setMatrixAt(slot, _m.compose(b.c, leafQ, _s));
        bloom.setColorAt(slot, _c.setHex(b.tint).lerp(white, 0.52));
      }
    }
    leaf.computeBoundingSphere(); bloom.computeBoundingSphere();
    bloom.boundingSphere.radius += 0.25;
    g.add(branch, leaf, bloom); T.group.add(g);
    this.boughs = { group: g, branch, leaf, bloom, list, cards, H, tris: triCount(built.geo), cloud: (b, e) => clouds.forEach(f => f(b, e)) };
    for (const b of list) this.poseBough(b);
  }
  /** write one bough's cards for its state: leaf scale 1 − e and blossom scale e (e eased by Ease.outBack while
   *  blossoming); a mesh with nothing to show is hidden (no draw call) */
  poseBough(b) {
    const Bo = this.boughs, B = BOUGH;
    const k = Math.min(1, b.t / B.grow), e = b.on ? Ease.outBack(k) : 1 - k, l = b.on ? 1 - k : k;
    if (Bo.cloud) Bo.cloud(b, e);
    for (const c of Bo.cards) {
      if (c.b !== b) continue;
      const p = Bo.cloud ? _p.lerpVectors(b.c, c.p, e) : c.p;
      _m.compose(p, c.q, _s.setScalar(Math.max(0, e) * c.s)); Bo.bloom.setMatrixAt(c.slot, _m);
      _m.compose(c.root || c.p, c.leafQ || c.q, _s.setScalar(Math.max(0, l) * c.s)); Bo.leaf.setMatrixAt(c.slot, _m);
    }
    Bo.bloom.instanceMatrix.needsUpdate = true; Bo.leaf.instanceMatrix.needsUpdate = true;
    const busy = (x) => x.t < B.grow;
    Bo.bloom.visible = Bo.list.some((x) => x.on || busy(x));
    Bo.leaf.visible = Bo.list.some((x) => !x.on || busy(x));
  }
  /** blossom (on) or return to leaf one bough by name (north, east, south, west): `instant` swaps at once, otherwise
   *  the blossom cards grow 0 → 1 over BOUGH.grow s (Ease.outBack) while the leaf cards shrink, and this.fx (set by the
   *  act1 module) drops BOUGH.petals petals from the cluster. Unknown name → false */
  setBough(name, on, instant = false) {
    const Bo = this.boughs, b = Bo && Bo.list.find((x) => x.name === name);
    if (!b) return false;
    on = !!on;
    if (b.on === on) { if (instant && b.t < BOUGH.grow) { b.t = BOUGH.grow; this.poseBough(b); } return true; }
    b.on = on;
    b.t = instant ? BOUGH.grow : 0;
    this.poseBough(b);
    if (!instant && on && this.fx && this.fx.petals) {
      const p = this.greatTree.group.localToWorld(_p.copy(b.c));
      this.fx.petals(p.x, p.y - 2, p.z, BOUGH.petals, BOUGH.ball / 2);
    }
    return true;
  }
  /** { north, east, south, west }: blossomed (the target state, so a bough growing in counts) */
  boughState() {
    const out = {};
    for (const b of BOUGHS) out[b.name] = false;
    if (this.boughs) for (const b of this.boughs.list) out[b.name] = b.on;
    return out;
  }
  /** the deferred bloom model arrived after buildGreatTree: put it on the tree (shown per the current bloom), then let
   *  the game show the tree seeds as it would have with it from the start */
  attachBloom() {
    const t = this.greatTree, W = this.W;
    if (!t || !t.glb || t.glb.b) return;
    const sh = W.greatTree.scaleHeight;
    const glbB = this.ownModel(makeModel('great_tree_bloom', { outline: 'big', occ: true, receive: true, height: sh && sh * bloomK() }));
    if (!glbB) return;
    glbB.group.visible = false;
    t.group.add(glbB.group);   // (matrixAutoUpdate kept: like the GLBs buildGreatTree adds, it is in the moving set)
    t.glb.b = glbB.group;
    this.setBloom(!!this.bloomOn);
    const g = G.game;
    if (g && g.scenery === this && g.S && g.treeSeeds && g.state === 'play' && !g.cutscene) g.treeSeeds.forEach((x) => (x.visible = !!g.S.ending && g.treeSeedsWanted()));
  }
  setBloom(on) {
    const t = this.greatTree;
    this.bloomOn = !!on;
    if (!t) return;
    if (t.glb) {
      if (t.glb.b) { t.glb.a.visible = !on; t.glb.b.visible = on; }
      else { t.glb.a.visible = true; if (t.bloom) t.bloom.visible = false; }
      return;
    }
    t.canopy.visible = !on; t.bloom.visible = on; t.sleepy.visible = !on; t.awake.visible = on;
  }
  buildBridges() {
    const solid = mats().solid;
    for (const br of this.W.bridges || []) {
      if (br.deck) continue;   // a stilt town's (buildDecks)
      const built = this.ownBuilt(bridgeGeo(br));
      const g = meshWithOutline(built, solid.m, solid.ol, { receive: true });
      g.userData.cull = { dist: Infinity };   // built in world coordinates (origin at 0, 0): never by distance
      this.root.add(g);
    }
  }
  /** S-083: a land's stilt decks (W.bridges with `deck`: one mesh and one outline per group), its still pools above the sea
   *  (W.tidePools) and the lattice gate of a shut stair (W.gates.vaultGate: shown while its collider is active) */
  buildDecks() {
    const W = this.W, solid = mats().solid, far = { dist: Infinity };   // (world coordinates: never culled by distance)
    if ((W.bridges || []).some((b) => b.deck)) for (const { group, built } of deckMeshes(W)) {
      const g = meshWithOutline(this.ownBuilt(weldBuilt(built)), solid.m, solid.ol, { receive: true });
      this.own(built.geo);
      g.name = 'decks-' + group;
      g.userData.cull = far;
      this.root.add(g);
    }
    if ((W.tidePools || []).length) {
      const mat = this.own(toonMat({ rim: 0, transparent: true, opacity: 0.9, depthWrite: false }));
      mat.polygonOffset = true; mat.polygonOffsetFactor = -3; mat.polygonOffsetUnits = -3;
      for (const kind of ['tide', 'hot']) {
        const geo = poolsGeo(W, kind);
        if (!geo) continue;
        const m = new THREE.Mesh(this.own(geo), mat);
        m.name = 'pools-' + kind;
        m.receiveShadow = true; m.renderOrder = 2;
        m.userData.cull = far;
        this.root.add(m);
      }
    }
    const gate = W.gates && W.gates.vaultGate;
    if (gate) {
      const g = (this.vaultGate = meshWithOutline(this.ownBuilt(latticeGate(gate)), solid.m, solid.ol, { receive: true }));
      g.name = 'vaultGate';
      g.position.set(gate.x, gate.y, gate.z);
      g.rotation.y = gate.rot;
      g.visible = gate.collider.active !== false;
      this.root.add(g);
    }
  }
  /** S-084b: what a land's landmarks need that is no prop (js/realms/landmarks-view.js): the lantern strings, the Old Fan's painted cards, the
   *  Tower's glass (this.towerGlass, for S-165), the rock roofs, the Vault door */
  buildLandmarks() {
    const { meshes, built } = landmarkParts(this.W), M = mats();
    for (const { mesh, own } of meshes) {
      this.own(...own);
      mesh.userData.cull = { dist: Infinity };
      if (mesh.name === 'tower-glass') this.towerGlass = mesh;
      this.root.add(mesh);
    }
    for (const { built: b, kind, name, at, cull } of built) {
      const g = meshWithOutline(this.ownBuilt(weldBuilt(b)), M[kind].m, M[kind].ol, { receive: true });
      this.own(b.geo);
      g.name = name;
      g.userData.cull = { dist: cull || Infinity };
      if (at) { g.position.set(at.x, at.y, at.z); g.rotation.y = at.rot; }
      this.root.add(g);
    }
  }
  /** S-085: what hangs in a land's air (W.air): steam, moths, the glow on the lagoon (js/realms/air-cards.js) */
  buildAir() {
    for (const { mesh, own } of airCards(this.W)) { own.forEach((o) => this.own(o)); this.root.add(mesh); }
  }
  /** S-087: a chest is its box and its lid only while the lid moves; shut or open, both are one shape (`still`: one draw and one ink line, not two of each) */
  buildChests() {
    const solid = mats().solid;
    // cached for the session (props.js chestParts is pure) and welded for drawing: never own() them
    const part = (key, make) => cached(key, () => {
      const P = make(), still = [null, null];
      const at = (open) => {
        const lid = (g) => g.clone().rotateX(-open * CHEST_LID).translate(...CHEST.hinge), both = (k) => (P.body[k] && P.lid[k] ? mergeGeometries([P.body[k], lid(P.lid[k])], false) : null);
        return weldBuilt({ geo: both('geo'), ol: both('ol') });
      };
      return { body: weldBuilt(P.body), lid: weldBuilt(P.lid), still: (open) => still[open] || (still[open] = at(open)) };
    });
    const parts = { coins: part('chestfalse', () => chestParts(false)), heart: part('chesttrue', () => chestParts(true)) };
    for (const c of this.W.chests) {
      const p = c.look === 'lamplighter' ? part('chestlamplighter', lamplighterChestParts) : parts[c.kind];
      const g = new THREE.Group();
      g.position.set(c.x, c.y, c.z);
      g.rotation.y = c.rot;
      // S-086a: one in a dark zone has a material of its own, for setChestLit
      const shade = c.gate && (this.W.gates || []).some((q) => q.id === c.gate && q.type === 'dark_mouth') ? this.own(toonMat(KIND.solid.mat)) : null, mat = shade || solid.m;
      if (shade) shade.color.setRGB(...CHEST_DARK);
      const body = meshWithOutline(p.body, mat, solid.ol, { receive: true });
      const lidPivot = new THREE.Group();
      lidPivot.position.fromArray(CHEST.hinge);
      const lid = meshWithOutline(p.lid, mat, solid.ol);
      lidPivot.add(lid);
      const still = meshWithOutline(p.still(0), mat, solid.ol, { receive: true });
      body.userData.warm = lidPivot.userData.warm = true;   // (hidden until a lid moves: the warm-up draws them all the same)
      g.add(body, lidPivot, still);
      if (c.kind === 'heart') g.scale.setScalar(CHEST.heartScale);
      this.root.add(g);
      const ch = { group: g, lid: lidPivot, body, still, part: p, data: c, open: 0, target: 0, shade };
      this.chests.set(c.id, ch);
      this.stillChest(ch);
    }
  }
  /** show chest `ch` as one shape while its lid rests, as box and lid while it moves */
  stillChest(ch) {
    const rests = ch.open === ch.target;
    if (rests) { const q = ch.part.still(ch.open), [m, ol] = ch.still.children; m.geometry = q.geo; if (ol) ol.geometry = q.ol; }
    ch.still.visible = rests; ch.body.visible = ch.lid.visible = !rests;
  }
  /** One small group per rainbow shell, hidden until game.syncErrands shows it. */
  buildShells() {
    const shells = this.W.shells || [];
    if (!shells.length) return;
    const seated = hasPart('rainbow_shell');
    const model = rainbowShellModel(), mat = this.own(toonMat({ glow: true, glowBase: seated ? 0.1 : 0.35, rim: 0.6 })), ol = mats().solid.ol;
    for (const sh of shells) {
      const g = new THREE.Group(), spin = meshWithOutline(model, mat, ol, { cast: false });
      spin.scale.setScalar(2.4);
      g.add(spin);
      g.position.set(sh.x, sh.y + (seated ? -0.025 : 0.1), sh.z);
      g.visible = false;
      this.root.add(g);
      this.shells.set(sh.id, { group: g, spin, seated, data: sh, shown: false, ph: hash2(Math.round(sh.x * 10), Math.round(sh.z * 10), 11) * Math.PI * 2 });
    }
  }
  /** `shown` is the game's wish; group.visible also reads false while the distance culler (perf.js, C10) hides it */
  setShellShown(id, on) {
    const s = this.shells.get(id);
    if (s) { s.shown = !!on; s.group.visible = s.shown; }
  }
  /** one group per parade lantern: the post and its own paper material (tinted and glowing by how lit it is), hidden
   *  until game.syncErrands shows them. Procedural only (paradeLanternModels), so it needs no asset */
  buildLanterns() {
    const list = this.W.lanterns || [];
    if (!list.length) return;
    const m = paradeLanternModels(), postMat = mats().solid.m, ol = mats().solid.ol;
    for (const it of list) {
      const g = new THREE.Group(), mat = this.own(toonMat({ glow: true, glowBase: 0, rim: 0.5 }));
      g.add(meshWithOutline(m.post, postMat, ol, { cast: false }));
      const paper = meshWithOutline(m.paper, mat, ol, { cast: false });
      g.add(paper);
      g.position.set(it.x, it.y, it.z);
      g.rotation.y = it.rot;
      g.visible = false;
      this.root.add(g);
      const L = { group: g, paper, mat, data: it, shown: false, lit: false, glow: 0, ph: hash2(Math.round(it.x * 10), Math.round(it.z * 10), 17) * Math.PI * 2 };
      this.lanterns.set(it.id, L);
      this.tintLantern(L);
    }
  }
  /** Miso's guardian plushies: a soft toy or a small copy of each guardian (one mesh + its outline, no shadow) on the counter,
   *  in a group that shares the shop's transform, at fixed offsets (props.js PLUSHIE_SPOTS: no world RNG, no colliders).
   *  All hidden; game.syncPlushies / a purchase shows the bought ones. Without a guardian model, a small toon blob */
  buildPlushies() {
    const W = this.W;
    if (!W.shop) return;
    const g = new THREE.Group();
    g.name = 'plushies';
    g.position.set(W.shop.x, W.shop.y - 0.05, W.shop.z);
    g.rotation.y = W.shop.rot;
    g.userData.cull = { dist: 60 };
    const keys = { woods: 'boss_shroom', shores: 'boss_crab', peaks: 'boss_frost' }, tint = { woods: 0xb07ad8, shores: 0xff7a5a, peaks: 0xc8ecff };
    const box = new THREE.Box3(), size = new THREE.Vector3();
    const make = (id) => {
      const toy = this.ownBuilt(paintedPart('plush_' + id));
      const m = !toy && this.ownModel(makeModel(keys[id], { outline: 'prop', cast: false, height: 1 }));
      let o;
      if (toy) {
        o = meshWithOutline(toy, mats().solid.m, mats().solid.ol, { cast: false });
      } else if (m) {
        o = m.group;
        box.setFromObject(o); box.getSize(size);   // fit the 1 m model inside the plushie's box, feet on the counter
        o.scale.setScalar(Math.min(PLUSHIE_SIZE.h / Math.max(size.y, 1e-3), PLUSHIE_SIZE.w / Math.max(size.x, size.z, 1e-3)));
      } else {
        const mat = this.own(toonMat({ color: tint[id], rim: 0.6 }));
        o = meshWithOutline(new THREE.SphereGeometry(PLUSHIE_SIZE.w * 0.45, 12, 8), mat, mats().solid.ol, { cast: false });
        this.own(o.userData.mesh.geometry);
        o.position.y = PLUSHIE_SIZE.w * 0.4;
        o = new THREE.Group().add(o);
      }
      const [x, z, ry] = PLUSHIE_SPOTS[id];
      o.position.set(x, SHOP_COUNTER.top, z);
      o.rotation.y = ry;
      return { o, glb: !!toy || !!m };
    };
    for (const id of Object.keys(PLUSHIE_SPOTS)) {
      const { o, glb } = make(id);
      o.visible = false;
      g.add(o);
      this.plushies.set(id, o);
      // the guardians' models are deferred (loaded after the boot's assets): the toon blob stands in until one lands
      if (!glb && Assets.modelPending(keys[id])) {
        const off = this.listen(Assets.onModel((k) => {
          if (k !== keys[id] || this.disposed) return;
          off();
          const was = this.plushies.get(id), n = make(id);
          if (!was || !n.glb) return;
          n.o.visible = was.visible;
          g.remove(was);
          was.traverse((c) => {
            if (!c.isMesh) return;
            for (const x of [c.geometry, c.material]) if (x && this._own.has(x)) { this._own.delete(x); x.dispose(); }
          });
          g.add(n.o);
          this.plushies.set(id, n.o);
        }));
      }
    }
    this.root.add(g);
  }
  /** one group per landmark keepsake (W.secrets), shown from the start; game.syncSecrets hides the found ones (an opened
   *  bottle keeps its body). Procedural only (props.js secretModel), so it needs no asset */
  buildSecrets() {
    const list = this.W.secrets || [];
    if (!list.length) return;
    const mat = this.own(toonMat({ glow: true, glowBase: 0.15, rim: 0.6 })), ol = mats().solid.ol;
    for (const it of list) {
      const m = secretModel(it.id);
      if (!m) continue;
      const g = new THREE.Group();
      g.name = 'secret_' + it.id;
      const body = meshWithOutline(m.main, mat, ol, { cast: false });
      g.add(body);
      const lid = m.lid ? meshWithOutline(m.lid, mat, ol, { cast: false }) : null;
      if (lid) g.add(lid);
      g.position.set(it.x, it.y - 0.02, it.z);
      g.rotation.y = it.rot;
      g.scale.setScalar(1.4);
      this.root.add(g);
      this.secrets.set(it.id, { group: g, lid, body: body.userData.mesh, model: m, data: it, found: false, shown: true });
    }
  }
  /** S-086a: what stands for the gates of tools to come (js/props-finds.js), the leaf-flag at the far side of a leap (`pole`) and the rock of W.rocks, a group
   *  each. Which of them stand, and whether a buried chest is to be seen: js/finds-mod.js (setFind, setChestShown) */
  buildFinds() {
    const solid = mats().solid, put = (id, key, make, q, dist) => {
      const model = make();
      if (!model) return;
      const g = meshWithOutline(cached('find ' + key, () => weldBuilt(model)), solid.m, solid.ol, { receive: true });   // (cached for the session, as the chests': never own() them)
      g.name = 'find_' + id;
      g.position.set(q.x, q.y, q.z); g.rotation.y = q.rot;
      g.userData.cull = { dist };
      this.root.add(g);
      this.finds.set(id, { group: g });
    };
    for (const q of this.W.gates || []) {   // (a gate with no code shape here is drawn with the scenery kit: the star door, above)
      if (!q.stand) put(q.id, q.type, () => { const code = gateModel(q.type); return code && (paintedPart('gate_' + q.type) || code); }, q, q.type === 'hookbloom' ? 260 : 110);
      if (q.pole) put(q.id + ':pole', 'pole', () => propModel('leaf_flag'), q.pole, 160);
    }
    for (const r of this.W.rocks || []) put(r.id, r.kind + ' ' + r.tone, () => propModel('rock_' + r.kind + '_' + r.tone) || rockModel(r.kind, r.tone), r, 200);
    // S-086b: what an acorn lies in, and the small things to look at that are no prop
    for (const a of this.W.acorns || []) if (a.bed) put(a.id + ':bed', 'bed ' + a.bed, () => bedModel(a.bed), a, 60);
    for (const c of this.W.curios || []) if (c.look) put(c.id, 'look ' + c.look, () => paintedPart(c.look) || lookModel(c.look), c, 70);
  }
  /** show / hide one of buildFinds' groups. (group.visible also reads false while the distance culler hides it) */
  setFind(id, on) { const f = this.finds.get(id); if (f) f.group.visible = !!on; }
  /** S-086a: how much of a chest in a dark zone one sees: 0 hardly more than its outline (dark as the rock round it) … 1 its own colours */
  setChestLit(id, k) { const c = this.chests.get(id); if (c && c.shade) c.shade.color.setRGB(...CHEST_DARK.map((v) => v + (1 - v) * k)); }
  setChestShown(id, on) { const c = this.chests.get(id); if (c) c.group.visible = !!on; }
  /** the Catchers' reasons (W.reasons, world.js placeReasons, S-004): one group per placed item, code-built (props.js),
   *  culled beyond 90 m. The fairy rings are data only here (S-011 draws their glow). The tally is a decal quad on the
   *  lighthouse door (the reason_tally webp, else the tallyCanvas fallback); the cradle's hollow wears decal_snow_cradle
   *  when it is loaded. The night-lights stay unlit until side story 11 (S-195) */
  buildReasons() {
    const list = (this.W.reasons || []).filter((it) => it.x != null);
    if (!list.length) return;
    const mat = this.own(toonMat({ glow: true })), ol = mats().solid.ol;
    const flat = (map, color) => this.own(toonMat({ vc: false, map, color, glow: true }));   // a decal / textured disc (no vertex colours)
    for (const it of list) {
      const g = new THREE.Group();
      g.name = 'reason_' + it.id;
      const R = { group: g, data: it };
      // an owner GLB in its manifest slot (reason_<kind>) replaces the code-built model; the scarf sways by its `scarf` node
      const glb = REASON_GLB[it.kind] && Assets.has('models', REASON_GLB[it.kind]) ? this.ownModel(makeModel(REASON_GLB[it.kind], { outline: 'prop' })) : null;
      if (glb) {
        g.add(glb.group);
        const sw = glb.group.getObjectByName('scarf');
        if (sw) { R.sway = sw; R.ph = (it.x * 0.37 + it.z * 0.11) % TAU_; }
      } else if (it.kind === 'nightlight') g.add(meshWithOutline(nightLightModel(false), mat, ol, { cast: false }));
      else if (it.kind === 'spyglass') g.add(meshWithOutline(spyglassModel(), mat, ol, { cast: false }));
      else if (it.kind === 'scarf') {
        const m = scarfRockModel();
        g.add(meshWithOutline(m.rock, mat, ol, { cast: true }));
        const piv = new THREE.Group();
        piv.position.set(...m.pivot);
        const sc = meshWithOutline(m.scarf, mat, ol, { cast: false });
        sc.position.set(-m.pivot[0], -m.pivot[1], -m.pivot[2]);
        piv.add(sc); g.add(piv);
        R.sway = piv; R.ph = (it.x * 0.37 + it.z * 0.11) % TAU_;
      } else if (it.kind === 'cradle') {
        const m = snowCradleModel(), tex = Assets.billboards.decal_snow_cradle || null;
        g.add(meshWithOutline(m.nest, mat, ol, { cast: false }));
        const h = new THREE.Mesh(m.hollow, flat(tex, tex ? 0xffffff : m.hollowColor));
        h.receiveShadow = true;
        g.add(h);
      } else if (it.kind === 'tally') {
        let tex = Assets.billboards.reason_tally || null;
        if (!tex) { tex = this.own(new THREE.CanvasTexture(tallyCanvas())); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
        const m = flat(tex, 0xffffff);
        this.lateMap('reason_tally', m);   // (deferred art: the drawn tally until it lands)
        m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2;
        const q = new THREE.Mesh(this.own(new THREE.PlaneGeometry(TALLY_SIZE.w, TALLY_SIZE.h)), m);
        q.renderOrder = 2;
        g.add(q);
      } else continue;
      g.position.set(it.x, it.kind === 'tally' || it.kind === 'spyglass' ? it.y : it.y - 0.02, it.z);
      g.rotation.y = it.rot || 0;
      if (it.kind === 'cradle') {   // the snow nest lies on its slope (the hollow would sink into the uphill side)
        const W = this.W, e = 0.5, n = _p.set(W.hAt(it.x - e, it.z) - W.hAt(it.x + e, it.z), 2 * e, W.hAt(it.x, it.z - e) - W.hAt(it.x, it.z + e)).normalize();
        g.quaternion.setFromUnitVectors(_s.set(0, 1, 0), n).multiply(_q.setFromAxisAngle(_s.set(0, 1, 0), it.rot || 0));
      }
      if (it.s) g.scale.setScalar(it.s);   // an attached prop scales with its landmark
      g.userData.cull = { dist: 90 };
      g.userData.reason = it.id;
      this.root.add(g);
      this.reasons.set(it.id, R);
    }
  }
  /** a keepsake found (data.js SECRETS): it goes, or for a `keep` one (the bottle) only its lid goes (opened). `shown`
   *  is the game's wish; group.visible also reads false while the distance culler (perf.js, C10) hides it */
  setSecret(id, found, keep = false) {
    const s = this.secrets.get(id);
    if (!s) return;
    s.found = !!found;
    s.shown = !found || !!keep;
    s.group.visible = s.shown;
    if (s.lid) s.lid.visible = !found;
    if (s.model.opened) s.body.geometry = found ? s.model.opened : s.model.main.geo;
  }
  /** show / hide a bought guardian plushie on Miso's counter (guardian id, data.js PLUSHIES `boss`) */
  setPlushie(id, on) {
    const o = this.plushies.get(id);
    if (o) o.visible = !!on;
  }
  /** a lantern's look at glow g (0 unlit cream paper, 1 lit warm and glowing) */
  tintLantern(L) {
    const g = L.glow;
    // pale paper → warm amber, in sRGB (the glow adds the paper's own colour on top of the light: a deep amber keeps it
    // from washing out to white)
    L.mat.color.setRGB(0.93 + 0.07 * g, 0.91 - 0.37 * g, 0.86 - 0.7 * g, THREE.SRGBColorSpace);
    L.mat.userData.glowK.value.x = 0.6 * g;
  }
  /** show / hide a parade lantern and light it: a newly lit one warms up over ≈ 0.8 s (update), `instant` at once */
  setLantern(id, shown, lit, instant = false) {
    const L = this.lanterns.get(id);
    if (!L) return;
    L.shown = !!shown; L.group.visible = L.shown; L.lit = !!lit;
    if (instant || !L.lit) { L.glow = L.lit ? 1 : 0; this.tintLantern(L); }
  }
  /** an errand item's scenery (data.js ERRANDS `item`): shown or hidden, found (a lit lantern) or not */
  setErrandItem(kind, id, shown, found = false, instant = false) {
    if (kind === 'shell') this.setShellShown(id, shown);
    else if (kind === 'lantern') this.setLantern(id, shown, found, instant);
  }
  setChestOpen(id, open, instant) {
    const ch = this.chests.get(id);
    if (!ch) return;
    ch.target = open ? 1 : 0;
    if (instant) { ch.open = ch.target; ch.lid.rotation.x = -ch.open * CHEST_LID; }
    this.stillChest(ch);
  }
  update(dt) {
    const t = (this._t = (this._t || 0) + dt);
    if (this.boughs) for (const b of this.boughs.list) if (b.t < BOUGH.grow) { b.t = Math.min(BOUGH.grow, b.t + dt); this.poseBough(b); }
    const R = this.rings;
    if (R && R.t < HEAL_SC.ringEase) {
      R.t = Math.min(HEAL_SC.ringEase, R.t + dt);
      const k = R.t / HEAL_SC.ringEase;
      R.glow = R.from + (R.to - R.from) * k * k * (3 - 2 * k);
      R.mat.userData.glowK.value.set(R.glow, R.glow);
    }
    const P = this.spring;
    if (P && P.on && P.t < HEAL_SC.grow) { P.t = Math.min(HEAL_SC.grow, P.t + dt); P.group.scale.setScalar(Math.max(1e-3, Ease.outBack(P.t / HEAL_SC.grow))); }
    for (const T of this.thorns.values()) {   // a cut ring withering away
      if (!T.cut || T.t >= GATES.thornvine.wither) continue;
      T.t = Math.min(GATES.thornvine.wither, T.t + dt);
      const k = T.t / GATES.thornvine.wither;
      T.ring.scale.y = Math.max(1e-3, 1 - k * k);
      if (k >= 1) T.ring.visible = false;
    }
    for (const s of this.shells.values()) {
      if (!s.group.visible) continue;
      s.spin.rotation.y = t * 0.9 + s.ph;
      if (!s.seated) s.spin.position.y = 0.05 + Math.sin(t * 2.2 + s.ph) * 0.05;
    }
    // Frostbun's scarf sways in the mountain air: its ends move 0.05 m at 0.4 Hz (held still with Motion comfort)
    for (const R of this.reasons.values()) if (R.sway) R.sway.rotation.x = this.calm ? 0 : Math.sin(t * TAU_ * 0.4 + R.ph) * 0.09;
    for (const L of this.lanterns.values()) {
      if (!L.shown) continue;
      if (L.lit && L.glow < 1) { L.glow = Math.min(1, L.glow + dt * 1.25); this.tintLantern(L); }   // a soft warm-up
      L.paper.rotation.z = this.calm ? 0 : Math.sin(t * 1.3 + L.ph) * 0.03;   // a gentle sway in the breeze (not with Motion comfort)
    }
    for (const ch of this.chests.values()) {
      if (ch.open !== ch.target) {
        const sp = 3.2;
        ch.open = ch.target > ch.open ? Math.min(ch.target, ch.open + dt * sp) : Math.max(ch.target, ch.open - dt * sp);
        const t = ch.open;
        // overshoot wobble
        ch.lid.rotation.x = -(t * CHEST_LID + Math.sin(t * Math.PI) * 0.25);
        if (ch.open === ch.target) this.stillChest(ch);
      }
    }
  }
}

/** is any packed proxy (tmp.c, tmp.d) near enough for its ink? */
function inkNear(L, v, tmp, nc, nd, r) {
  for (const [list, n] of [[tmp.c, nc], [tmp.d, nd]]) for (let j = 0; j < n; j++) if ((L.x[list[j]] - v.x) ** 2 + (L.z[list[j]] - v.z) ** 2 < r * r) return true;
  return false;
}
/** copy the items of two index lists into a mesh's instance buffer (first list first), recording each item's slot */
function writeMesh(L, mesh, slots, a, na, b, nb) {
  const arr = mesh.instanceMatrix.array, M = L.M, C = L.C, carr = C && mesh.instanceColor ? mesh.instanceColor.array : null;
  let s = 0;
  for (let pass = 0; pass < 2; pass++) {
    const list = pass ? b : a, n = pass ? nb : na;
    for (let j = 0; j < n; j++, s++) {
      const k = list[j], o = s * 16, mo = k * 16;
      for (let i = 0; i < 16; i++) arr[o + i] = M[mo + i];
      if (carr) { carr[s * 3] = C[k * 3]; carr[s * 3 + 1] = C[k * 3 + 1]; carr[s * 3 + 2] = C[k * 3 + 2]; }
      slots[k] = s;
    }
  }
  mesh.count = s; mesh.visible = s > 0;
  const im = mesh.instanceMatrix;
  im.clearUpdateRanges(); im.addUpdateRange(0, Math.max(16, s * 16)); im.needsUpdate = true;
  if (carr) { const ic = mesh.instanceColor; ic.clearUpdateRanges(); ic.addUpdateRange(0, Math.max(3, s * 3)); ic.needsUpdate = true; }
}
function boxMoved(a, b) {
  if (!a || !b) return !!a !== !!b;
  const dx = a.tx - b.tx, dz = a.tz - b.tz;
  return dx * dx + dz * dz > 4 || a.ax * b.ax + a.ay * b.ay + a.az * b.az < 0.9995 || a.bx * b.bx + a.by * b.by + a.bz * b.bz < 0.9995 || Math.abs(a.E - b.E) > 0.5;
}

/** bloom / sleepy model height ratio from the manifest (the bloom crown is a little taller) */
function bloomK() { const m = Assets.modelInfo; return m.great_tree_bloom && m.great_tree ? m.great_tree_bloom.height / m.great_tree.height : 1; }
/** radius of a model's footprint near the ground (roots/trunk), in metres */
function footprintRadius(obj, h) {
  obj.updateMatrixWorld(true);
  let r = 0;
  const v = new THREE.Vector3();
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
  obj.traverse((m) => {
    if (!m.isMesh) return;
    const pos = m.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 4000));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
      if (v.y < h * 0.12) r = Math.max(r, Math.hypot(v.x, v.z));
    }
  });
  return r;
}
