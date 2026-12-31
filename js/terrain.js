// Terrain chunks (splat-blended toon shading, HD swap, near detail, cliffs, plaza cobble), the sea / river water
// (fresnel to the sky, sun / moon glints, foam lace, wading ripples), minimap image. WP8.
import * as THREE from 'three';
import { gradientTex, patchDaylight, U } from './toon.js';
import { groundOcclusion, inlay } from './ground-art.js';
import { Assets } from './assets.js';
import { clamp, smoothstep } from './util.js';
import { darkVertex } from './dark.js';
import { grainPixels, noisePixels } from './terrain-noise.js';
import { atmo as TA } from './tune.js';
import { ATMO_GLSL } from './sky.js';
import { G } from './core.js';
import { settings } from './settings.js';
import { TILE, WALL } from './realms/dungeon-compile.js';
import { MAP_ROOM, MAP_WALL, MAP_DOOR_PLAIN, mapModel } from './dungeon-puzzle.js';
import { HOME_LAYERS, PALETTES, waterOf } from './realms/palettes.js';
import { mapColours, slotTint } from './layer-tint.js';

const TCH = 45; // cells per terrain chunk

/** a tileable RGBA DataTexture over `data` (linear, mipmapped, repeat) */
function detailTex(data, size, aniso) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  if (aniso) t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}
/** the shared value-noise texture (terrain-noise.js noisePixels; `data`: the same bytes computed elsewhere) */
export function noiseTexture(size = 128, data = null) { return detailTex(data || noisePixels(size), size, 0); }

let sharedNoise = null;
export function getNoiseTex() { return sharedNoise || (sharedNoise = noiseTexture(128)); }

/** r3 near-ground grain (terrain-noise.js grainPixels; `data`: the same bytes computed elsewhere). anisotropy 2: a 2:1
 *  footprint is enough for a layer gone by 4 m (16 taps on the soft near detail cost ≈ 1 ms) */
export function grainTexture(size = 256, data = null) { return detailTex(data || grainPixels(size), size, 2); }
let sharedGrain = null;
export function getGrainTex() { return sharedGrain || (sharedGrain = grainTexture(256)); }
/** the noise (128²) and grain (256²) bytes computed off the main thread (js/world-worker.js, with home's World): the
 *  shared textures are made from them instead of computing them here. Ignored when a buffer has the wrong size or the
 *  texture already exists */
export function seedNoiseGrain(noise, grain) {
  if (!sharedNoise && noise && noise.byteLength === 128 * 128 * 4) sharedNoise = noiseTexture(128, new Uint8Array(noise));
  if (!sharedGrain && grain && grain.byteLength === 256 * 256 * 4) sharedGrain = grainTexture(256, new Uint8Array(grain));
}

// terrain layers in splat order (splatA: grass forest meadow sand, splatB: snow dirt rock); uv scale per layer. These are
// home's keys and each slot's role; a realm's palette (S-027, W.palette.layers) puts its own keys in the same slots
export const TERRAIN_LAYERS = HOME_LAYERS;
const UNI = { grass: 'tGrass', forest: 'tForest', meadow: 'tMeadow', sand: 'tSand', snow: 'tSnow', dirt: 'tDirt', rock: 'tRock', cliff: 'tCliff', cobble: 'tCobble' };
/** the splat slots' uniform names (tGrass … tRock): bookkeeping on m.userData.uniforms (each slot's texture now, what
 *  the debug / test code reads); the shader samples them through tLayers, slice i = HOME_LAYERS[i] */
const SLOT_UNI = HOME_LAYERS.map((k) => UNI[k]);
/** home's texture for a slot now: the HD file (or its lo) when loaded, else the base art, else a fallback */
function homeTex(k) {
  if (k === 'cliff') return Assets.tex('cliff', 'rock');
  if (k === 'cobble') return Assets.tex('cobble', 'dirt');
  return Assets.tex(k);
}
const hasArt = (k) => !!(Assets.textures[k + '_hd'] || Assets.textures[k]);
/** slot (home key) → the texture key world W's palette puts there: W.palette.layers by slot, W.palette.cliff for the
 *  cliff; the plaza cobble stays home's */
export function layerKeys(W) {
  const P = (W && W.palette) || PALETTES.home, L = Array.isArray(P.layers) ? P.layers : HOME_LAYERS, out = {};
  HOME_LAYERS.forEach((k, i) => { out[k] = typeof L[i] === 'string' && L[i] ? L[i] : k; });
  out.cliff = typeof P.cliff === 'string' && P.cliff ? P.cliff : 'cliff';
  out.cobble = 'cobble';
  return out;
}
/** the texture a terrain slot shows now: the palette's key when its art is resident (its HD, lo or base file), else
 *  home's texture for that slot (S-027 Assets invariant: a missing layer key falls back to the home layer) */
function layerTex(k, keys) {
  const key = keys ? keys[k] : k;
  return key !== k && hasArt(key) ? Assets.tex(key) : homeTex(k);
}

// S-083: the slots a palette's tint colours (uTint's order): the 7 splat slots, then the cliff
const TINTED = [...HOME_LAYERS, 'cliff'];
/** what each slot's texture is multiplied by now (js/layer-tint.js): the palette's tint where home's texture stands in */
function tintsNow(P, keys) { return TINTED.map((k) => (keys[k] !== k && !hasArt(keys[k]) ? slotTint(P, k, homeTex(k)) : [1, 1, 1])); }

/** S-085: how a land's own rock and cliff paintings are laid (palette `ground`: { rock: [uv scale per 7 m, softening], cliff: [how much
 *  of home's drawn stone face is laid over the painting, what its luminance is multiplied by before the ledges and ink lines are
 *  picked out of it] }); home's numbers for home's own textures, which also stand in where a land's are missing */
function groundLook(P, keys) {
  const g = P.ground || {}, own = (k) => keys[k] !== k && hasArt(keys[k]);
  return { rock: (own('rock') && g.rock) || [TA.rockScale, TA.rockSoft], cliff: (own('cliff') && g.cliff) || [TA.cliffSoft, 1] };
}

/** the terrain ramp (gradientTex('terrain'): a linear-filtered, clamped 1 × n strip) as ALU: the same piecewise-linear
 *  curve its fetch gave (texel i at (i + 0.5) / n), so the toon shading needs no dependent gradientMap fetch per light
 *  per pixel (sun + 5 point lights). null (keep three's fetch) for a ramp that is not that kind of strip */
function rampGLSL(tex) {
  const im = tex && tex.image, d = im && im.data, n = im && im.width;
  if (!d || !(n >= 2) || im.height !== 1 || tex.magFilter !== THREE.LinearFilter || tex.wrapS !== THREE.ClampToEdgeWrapping) return null;
  const f = (v) => (v / 255).toPrecision(9);
  let r = f(d[0]);
  for (let i = 1; i < n; i++) r += ` + ${f(d[i * 4] - d[(i - 1) * 4])} * clamp( p - ${i - 1}.0, 0.0, 1.0 )`;
  return `vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
  float p = clamp( ( dot( normal, lightDirection ) * 0.5 + 0.5 ) * ${n}.0 - 0.5, 0.0, ${n - 1}.0 );
  return vec3( ${r} );
}`;
}
/** three's lights_fragment_begin with each point light skipped where it cannot reach: its attenuation is exactly 0 at and
 *  beyond its distance (getDistanceAttenuation), so far from the lamps and Pip a night pixel skips all 5 (the same
 *  picture). The chunk unchanged when its text is not the expected one */
function pointLightsEarlyOut(chunk) {
  const A = 'getPointLightInfo( pointLight, geometryPosition, directLight );', a = chunk.indexOf(A);
  const b = a < 0 ? -1 : chunk.indexOf('RE_Direct(', a), e = b < 0 ? -1 : chunk.indexOf(';', b);
  if (e < 0) return chunk;
  return chunk.slice(0, a) + 'if ( pointLight.distance <= 0.0 || dot( pointLight.position - geometryPosition, pointLight.position - geometryPosition ) < pointLight.distance * pointLight.distance ) {\n\t\t' +
    chunk.slice(a, e + 1) + '\n\t\t}' + chunk.slice(e + 1);
}

// ---------------------------------------------------------------- the splat layers as one sampler2DArray
/** the compressed fast path's layout of 7 slot textures, or null: every slot a (non-array) CompressedTexture with its own
 *  mip chain (KTX2: BC7 / ASTC / ETC2, or RGBA8 where the GPU has none of those) of one format, type and colour space,
 *  square power-of-two levels. The array is as large as the smallest slot (S): a larger slot contributes its chain from
 *  the level that is S wide (base[i]), so a staggered HD arrival (1024² next to 512² lo files) keeps one coherent 512²
 *  array until every slot is 1024², then promotes it at once. levels: the levels every slot has from its base */
function compressedLayout(slots) {
  const t0 = slots[0];
  for (const t of slots) {
    if (!t || !t.isCompressedTexture || t.isCompressedArrayTexture || t.isCompressedCubeTexture) return null;
    if (!Array.isArray(t.mipmaps) || !t.mipmaps.length || !t.mipmaps[0] || !t.mipmaps[0].data) return null;
    if (t.format !== t0.format || t.type !== t0.type || t.colorSpace !== t0.colorSpace) return null;
    const w = t.mipmaps[0].width;
    if (!(w > 0) || w !== t.mipmaps[0].height || (w & (w - 1))) return null;
  }
  const S = Math.min(...slots.map((t) => t.mipmaps[0].width));
  const base = slots.map((t) => Math.log2(t.mipmaps[0].width / S));
  const levels = Math.min(...slots.map((t, i) => t.mipmaps.length - base[i]));
  if (!(levels >= 1)) return null;
  for (let l = 0; l < levels; l++) {
    const m0 = t0.mipmaps[base[0] + l];
    for (let i = 0; i < slots.length; i++) {
      const m = slots[i].mipmaps[base[i] + l];
      if (!m || !m.data || m.width !== m0.width || m.height !== m0.height || m.data.length !== m0.data.length || m.data.constructor !== m0.data.constructor) return null;
    }
  }
  return { S, base, levels, format: t0.format, type: t0.type, colorSpace: t0.colorSpace };
}
const sameLayout = (a, b) => !!a && !!b && a.S === b.S && a.levels === b.levels && a.format === b.format && a.type === b.type && a.colorSpace === b.colorSpace;

/** RGBA8 pixels (S × S, row 0 at v 0) of texture t's picture, or null: an <img> / canvas / bitmap (flipY: its top row at
 *  v 1) or a data / RGBA8 compressed texture (row 0 at v 0) through a canvas, a GPU-compressed one (BC7 / ASTC / ETC2:
 *  no CPU decode) drawn into a render target with the renderer and read back */
function slicePixels(t, S, renderer) {
  if (t && t.isCompressedTexture && t.format !== THREE.RGBAFormat) return renderer ? gpuPixels(t, S, renderer) : null;
  let src = null, w = 0, h = 0, bottomUp = false;
  if (t && t.isCompressedTexture) {
    // the smallest level still ≥ S (a plain copy when one is S wide)
    let m = t.mipmaps[0];
    for (const x of t.mipmaps) if (x && x.width >= S) m = x;
    if (!m || !m.data || t.type !== THREE.UnsignedByteType) return null;
    if (m.width === S && m.height === S) return new Uint8Array(m.data.buffer, m.data.byteOffset, S * S * 4).slice();
    src = new ImageData(new Uint8ClampedArray(m.data.buffer, m.data.byteOffset, m.width * m.height * 4).slice(), m.width, m.height);
    w = m.width; h = m.height; bottomUp = true;
  } else if (t && t.image && t.image.data && t.image.width) {
    const im = t.image;
    if (!(im.data instanceof Uint8Array || im.data instanceof Uint8ClampedArray) || im.data.length < im.width * im.height * 4) return null;
    src = new ImageData(new Uint8ClampedArray(im.data.buffer, im.data.byteOffset, im.width * im.height * 4).slice(), im.width, im.height);
    w = im.width; h = im.height; bottomUp = !t.flipY;
  } else if (t && t.image && (t.image.width || t.image.videoWidth)) {
    src = t.image; w = t.image.width || t.image.videoWidth; h = t.image.height || t.image.videoHeight; bottomUp = !t.flipY;
  }
  if (!src || !(w > 0) || !(h > 0)) return null;
  try {
    let draw = src;
    if (src instanceof ImageData) { const c0 = document.createElement('canvas'); c0.width = w; c0.height = h; c0.getContext('2d').putImageData(src, 0, 0); draw = c0; }
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    // the canvas's row 0 must be v 0: a top-down picture (flipY) is drawn upside down, a bottom-up one as it is
    if (!bottomUp) { x.translate(0, S); x.scale(1, -1); }
    x.drawImage(draw, 0, 0, S, S);
    return new Uint8Array(x.getImageData(0, 0, S, S).data.buffer);
  } catch (e) { return null; }
}
/** a GPU-compressed texture's picture at S × S (the level of that footprint, trilinear) as sRGB RGBA8, row 0 at v 0 */
function gpuPixels(t, S, renderer) {
  const rt = new THREE.WebGLRenderTarget(S, S, { depthBuffer: false, generateMipmaps: false });
  const lod = Math.max(0, Math.log2((t.mipmaps[0] && t.mipmaps[0].width ? t.mipmaps[0].width : S) / S));
  const mat = new THREE.ShaderMaterial({
    uniforms: { tSrc: { value: t }, uLod: { value: lod } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    // the texture decodes to linear (an sRGB format); the target is plain RGBA8, so the bytes are encoded back here
    fragmentShader: `uniform sampler2D tSrc; uniform float uLod; varying vec2 vUv;
      void main() { vec3 c = textureLod(tSrc, vUv, uLod).rgb;
        ${t.colorSpace === THREE.SRGBColorSpace ? 'c = mix(c * 12.92, pow(c, vec3(1.0 / 2.4)) * 1.055 - 0.055, step(vec3(0.0031308), c));' : ''}
        gl_FragColor = vec4(c, 1.0); }`,
    depthTest: false, depthWrite: false,
  });
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  scene.add(quad);
  const prev = renderer.getRenderTarget(), out = new Uint8Array(S * S * 4);
  try {
    renderer.setRenderTarget(rt);
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, S, S, out);
  } catch (e) { return null; } finally {
    renderer.setRenderTarget(prev);
    quad.geometry.dispose(); mat.dispose(); rt.dispose();
  }
  return out;
}

/** the 7 splat slot textures as one sampler2DArray (tLayers; slice i = HOME_LAYERS[i]'s slot). update(slots) → the array
 *  for these slot textures, re-made only when they change:
 *  - fast path: every slot a compressed texture of one layout (compressedLayout): a THREE.CompressedArrayTexture of their
 *    own mip levels (GPU-compressed, or RGBA8 transcodes on software WebGL), no decode, no generated mips. A slot
 *    changing within the same layout (a realm's ground in slice 0, an HD file under a 512² array) rewrites only its
 *    slice (addLayerUpdate). A larger layout (the last HD slot arrived) is a new array.
 *  - fallback: any other mix (?noassets, the solid 4 × 4 fallbacks, the procedural rock, a base .png, a palette's .webp):
 *    a THREE.DataArrayTexture of RGBA8 slices at one size (the largest slot's, ≤ 1024²; smaller ones are scaled up),
 *    mipmaps generated at upload. S-085: a slot changing at the same size (a land of .webp paintings changing its quality, one
 *    file at a time) rewrites only its slice here too.
 *  The replaced array is disposed (its slot textures are Assets' and stay). Sampler: sRGB, repeat, trilinear,
 *  Assets.maxAniso (sync() follows a quality change) */
export class LayerArray {
  constructor(renderer = null) { this.renderer = renderer; this.tex = null; this.slots = []; this.layout = null; this.mode = null; }
  update(slots) {
    if (this.tex && slots.length === this.slots.length && slots.every((t, i) => t === this.slots[i])) { this.sync(); return this.tex; }
    const L = compressedLayout(slots);
    if (L && this.mode === 'compressed' && sameLayout(L, this.layout)) {
      const tex = this.tex, r = this.renderer || G.renderer, p = r && r.properties.get(tex);
      // only an array already on the GPU takes per-slice uploads (a first upload of a pending layer update would fill
      // just that slice: before it, the whole array goes up)
      const onGpu = !!(p && p.__webglTexture && p.__version === tex.version);
      for (let i = 0; i < slots.length; i++) {
        if (slots[i] === this.slots[i]) continue;
        for (let l = 0; l < L.levels; l++) { const d = slots[i].mipmaps[L.base[i] + l].data; tex.mipmaps[l].data.set(d, i * d.length); }
        if (onGpu) tex.addLayerUpdate(i);
      }
      if (!onGpu) tex.clearLayerUpdates();
      tex.needsUpdate = true;
      this.slots = slots.slice(); this.layout = L;
      this.sync();
      return tex;
    }
    const old = this.tex;
    this.tex = L ? this.compressed(slots, L) : this.fallback(slots);
    this.slots = slots.slice();
    if (old && old !== this.tex) old.dispose();
    return this.tex;
  }
  compressed(slots, L) {
    const n = slots.length, mipmaps = [];
    for (let l = 0; l < L.levels; l++) {
      const m0 = slots[0].mipmaps[L.base[0] + l], len = m0.data.length, data = new m0.data.constructor(n * len);
      for (let i = 0; i < n; i++) data.set(slots[i].mipmaps[L.base[i] + l].data, i * len);
      mipmaps.push({ width: m0.width, height: m0.height, data });
    }
    const t = new THREE.CompressedArrayTexture(mipmaps, L.S, L.S, n, L.format, L.type);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = L.levels > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.anisotropy = Assets.maxAniso;
    t.needsUpdate = true;
    t.name = 'tLayers';
    this.mode = 'compressed'; this.layout = L;
    return t;
  }
  fallback(slots) {
    const side = (t) => (t && t.isCompressedTexture ? t.mipmaps[0] && t.mipmaps[0].width : t && t.image && (t.image.width || t.image.videoWidth)) || 4;
    const S = Math.min(1024, 2 ** Math.ceil(Math.log2(Math.max(4, ...slots.map(side)))));
    const n = slots.length, kept = this.mode === 'data' && this.slots.length === n && this.tex.image.width === S ? this.tex : null;
    const data = kept ? kept.image.data : new Uint8Array(n * S * S * 4), gp = kept && (this.renderer || G.renderer), p = gp && gp.properties.get(kept);
    const onGpu = !!(p && p.__webglTexture && p.__version === kept.version);   // (as the fast path: else the whole array goes up)
    for (let i = 0; i < n; i++) {
      if (kept && slots[i] === this.slots[i]) continue;
      if (onGpu) kept.addLayerUpdate(i);
      const px = slicePixels(slots[i], S, this.renderer || G.renderer || null);
      if (px) data.set(px, i * S * S * 4);
      else for (let o = i * S * S * 4, e = o + S * S * 4; o < e; o += 4) { data[o] = data[o + 1] = data[o + 2] = 154; data[o + 3] = 255; }   // unreadable: grey
    }
    if (kept) { if (!onGpu) kept.clearLayerUpdates(); kept.needsUpdate = true; this.sync(); return kept; }
    const t = new THREE.DataArrayTexture(data, S, S, n);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = Assets.maxAniso;
    t.needsUpdate = true;
    t.name = 'tLayers';
    this.mode = 'data'; this.layout = null;
    return t;
  }
  /** the array follows Assets.maxAniso (the quality setting) */
  sync() {
    const t = this.tex;
    if (t && t.anisotropy !== Assets.maxAniso) { t.anisotropy = Assets.maxAniso; t.needsUpdate = true; }
  }
  dispose() { if (this.tex) this.tex.dispose(); this.tex = null; this.slots = []; this.layout = null; this.mode = null; }
}

/** debug / tests: a terrain material's splat array (u: its userData.uniforms, or any { tLayers, tGrass … tRock } of
 *  { value }) against the slot textures → { kind: 'compressed' | 'data' | null, size, depth, aniso, compressed: per slot
 *  a CompressedTexture, sizes: per slot its level-0 side, match: per slice, its level-0 bytes are the slot's level of
 *  that size (compressed path; null for the data path, whose slices are resampled) } */
export function layersState(u) {
  const A = u && u.tLayers && u.tLayers.value;
  if (!A) return { kind: null };
  const slots = SLOT_UNI.map((n) => u[n] && u[n].value);
  const side = (t) => (t && t.isCompressedTexture ? t.mipmaps[0].width : t && t.image ? t.image.width : 0);
  const out = { kind: A.isCompressedArrayTexture ? 'compressed' : A.isDataArrayTexture ? 'data' : '?', format: A.format, size: A.image.width, depth: A.image.depth, aniso: A.anisotropy,
    compressed: slots.map((t) => !!(t && t.isCompressedTexture)), sizes: slots.map(side), match: null };
  if (out.kind === 'compressed') {
    const all = A.mipmaps[0].data, len = all.length / A.image.depth;
    out.match = slots.map((t, i) => {
      const lv = t && t.isCompressedTexture && t.mipmaps.find((m) => m.width === A.image.width);
      if (!lv || lv.data.length !== len) return false;
      for (let j = 0, o = i * len; j < len; j++) if (all[o + j] !== lv.data[j]) return false;
      return true;
    });
  }
  return out;
}

/** blank (S-087b, groundStandIns): the same program with none of W's pictures behind it */
function terrainMaterial(W, blank = false) {
  const m = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: gradientTex('terrain') });
  const uniforms = { tNoise: { value: getNoiseTex() }, tGrain: { value: getGrainTex() } };
  uniforms.tOcclusion = { value: blank ? null : groundOcclusion(W) };
  uniforms.uInvSize = { value: 1 / W.size };
  uniforms.tInlay = { value: blank ? null : inlay(W) };
  uniforms.uAltar = { value: new THREE.Vector2(W.pedestal?.x ?? 0, W.pedestal?.z ?? 0) };
  const keys = layerKeys(W);
  for (const k in UNI) uniforms[UNI[k]] = { value: layerTex(k, keys) };
  // the 7 slots in one sampler2DArray (13 → 7 terrain texture units: tLayers, tCliff, tCobble, tNoise, tGrain,
  // tOcclusion, tInlay)
  const layers = blank ? null : new LayerArray(G.renderer || null);
  uniforms.tLayers = { value: layers && layers.update(SLOT_UNI.map((u) => uniforms[u].value)) };
  m.userData.layers = layers;
  const pz = W.plaza || { x: 0, z: 0, r: 11 };
  // x, z, radius, cobble on (only in a world with a plaza, and once the cobble art is resident: a flat colour disc would read as a hole)
  uniforms.uPlaza = { value: new THREE.Vector4(pz.x, pz.z, pz.r, W.plaza && hasArt('cobble') ? 1 : 0) };
  uniforms.uDetail = { value: new THREE.Vector4(TA.detailNear, TA.detailFar, TA.detailAmt, TA.plazaEdge) };
  // cliffs: normal y full / start, vertical period (m), horizontal stretch; snow on them from / full at these heights (m)
  uniforms.uCliff = { value: new THREE.Vector4(TA.cliffNy[1], TA.cliffNy[0], TA.cliffPeriod, TA.cliffStretch) };
  const P = W.palette || PALETTES.home, bare = P.cliffSnow === false;   // (a palm isle's high cliffs carry no snow)
  const look = groundLook(P, keys);
  uniforms.uCliffSnow = { value: new THREE.Vector3(bare ? 1e4 : TA.cliffSnow[0], bare ? 1e4 + 1 : TA.cliffSnow[1], look.cliff[0]) };
  // S-083: a palette with a tint compiles its own program; every other terrain keeps home's. S-085: that program also takes the cliff's
  // luminance gain and leaves home's frost off a cliff that slot 4 (snow at home) lies on
  const tinted = !!P.tint;
  if (tinted) { uniforms.uTint = { value: tintsNow(P, keys).map((c) => new THREE.Vector3(...c)) }; uniforms.uCliffLum = { value: look.cliff[1] }; }
  uniforms.uRock = { value: new THREE.Vector2(...look.rock) };
  // steep faces: rock / snow side-projected from normal y sideNy[0] (none) to sideNy[1] (full); near-detail gain on them
  uniforms.uSide = { value: new THREE.Vector4(TA.sideNy[0], TA.sideNy[1], TA.detailSteep, TA.sideFar) };
  // r3 near-ground grain: full within near, gone by far (m from the camera), amount (0 = off: quality low / phones),
  // metres per tile of the boot-generated grain texture
  uniforms.uGrain = { value: new THREE.Vector4(TA.grain.near, TA.grain.far, TA.grain.amt, TA.grain.tile) };
  m.userData.uniforms = uniforms;
  m.userData.layerKeys = keys;
  m.userData.palette = P;
  m.userData.paved = !!W.plaza;
  const ramp = rampGLSL(m.gradientMap);
  // the shader's uniforms: every one but the slot bookkeeping (tGrass … tRock: sampled through tLayers)
  const bound = Object.fromEntries(Object.entries(uniforms).filter(([k]) => !SLOT_UNI.includes(k)));
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, bound, { uNight: U.uNight });
    if (ramp) sh.fragmentShader = sh.fragmentShader.replace('#include <gradientmap_pars_fragment>', ramp);
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', () => pointLightsEarlyOut(THREE.ShaderChunk.lights_fragment_begin));
    sh.vertexShader = `
      attribute vec4 splatA; attribute vec4 splatB; uniform sampler2D tNoise;
      varying vec4 vSplatA; varying vec4 vSplatB; varying vec3 vWPos; varying vec3 vWNorm; varying vec4 vNz2;
    ` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vSplatA = splatA; vSplatB = splatB; vWPos = (modelMatrix * vec4(position, 1.0)).xyz; vWNorm = normal;
      // the macro noise (≈ 140 m period, its finest octave ≈ 9 m) per vertex (1–4 m grid): one fetch per vertex, not per pixel
      vNz2 = textureLod(tNoise, vWPos.xz * 0.0071 + 0.31, 0.0);`);
    sh.fragmentShader = `
      // the 7 splat layers, slice i = HOME_LAYERS[i] (grass forest meadow sand snow dirt rock)
      uniform highp sampler2DArray tLayers;
      uniform sampler2D tNoise, tCliff, tCobble, tGrain;
      uniform sampler2D tOcclusion, tInlay; uniform float uInvSize; uniform vec2 uAltar;
      uniform vec4 uPlaza, uDetail, uCliff; uniform vec3 uCliffSnow; uniform vec4 uSide; uniform vec2 uRock; uniform vec4 uGrain; uniform float uNight;
      varying vec4 vSplatA; varying vec4 vSplatB; varying vec3 vWPos; varying vec3 vWNorm; varying vec4 vNz2;
      const vec3 LUM = vec3(0.299, 0.587, 0.114);
      ${tinted ? 'uniform vec3 uTint[8]; uniform float uCliffLum;\n      #define TINT(i, c) ((c) * uTint[i])' : '#define TINT(i, c) (c)'}
      float crownShade = 0.;
      // Rotate each sector back to the north one on the atlas. Rotate
      // the gradients as well so mip selection is continuous at the seams.
      vec4 mosaic(vec2 p, vec4 grad) {
        vec2 q = p - uAltar;
        vec2 k = vec2(1., .75);
        if (dot(q, q) < 9.61) {
          k /= 6.4;
          return textureGrad(tInlay, vec2(.5,.375) + k*q, k*grad.xy, k*grad.zw);
        }
        q = (p - uPlaza.xy) / uPlaza.z;
        float d2 = dot(q, q);
        if (d2 < .424 || d2 > .611) return vec4(0.);
        float angle = floor(atan(q.x, -q.y) * 2.54647909 + .5) * .39269908;
        float c = cos(angle), s = sin(angle);
        mat2 rot = mat2(c, -s, s, c);
        vec2 uv = vec2(.5,.875) + k * (rot*q + vec2(0.,.71)) / .49;
        k /= .49 * uPlaza.z;
        return textureGrad(tInlay, uv, k*(rot*grad.xy), k*(rot*grad.zw));
      }
      vec3 dirtTone(vec3 dc) { return mix(vec3(dot(dc, vec3(0.3, 0.55, 0.15))), dc, 0.72) * vec3(1.08, 1.04, 1.0); }
      // rock_hd is stacked stones: bigger (uRock.x) and softened toward its own mean (uRock.y) it reads as ledges, not paving
      vec3 rockTone(vec3 rc) { float m = dot(rc, LUM); return mix(rc, vec3(m) * vec3(1.05, 1.0, 0.94), uRock.y); }
      // each layer's uv scale (per 7 m tile): grass 1, forest 1.1, meadow 1, sand 0.9, snow 0.8, dirt 1.2, rock uRock.x
      float layerK(int i) { return i == 1 ? 1.1 : i == 3 ? 0.9 : i == 4 ? 0.8 : i == 5 ? 1.2 : i == 6 ? uRock.x : 1.0; }
      // one layer by index at an explicit mip level (lod: log2 of the uv footprint; the near-detail resample of the
      // dominant layer: one plain trilinear fetch, valid in any branch, no 16-tap anisotropic filter, no gradients)
      vec3 layerLod(int i, vec2 uv, float lod) {
        float k = layerK(i);
        vec3 c = textureLod(tLayers, vec3(uv * k, float(i)), lod + log2(float(textureSize(tLayers, 0).x) * k)).rgb;
        return TINT(i, (i == 5 ? dirtTone(c) : i == 6 ? rockTone(c) : c));
      }
      // the mip level of a 2:1-anisotropy fetch from uv gradients (dx.xy, dy.zw): the larger axis halved
      float lodOfGrad(vec4 g) { float a = dot(g.xy, g.xy), b = dot(g.zw, g.zw); return 0.5 * log2(max(max(a, b) * 0.25, min(a, b)) + 1e-12); }
      // a ground layer on a steep face: top-down (w.x) blended into the two side projections (w.y on z/y, w.z on x/y, the
      // cliff layer's axis weights), with explicit gradients (textureGrad: valid inside the per-layer branches)
      vec3 projTexLayer(int layer, float k, vec2 tu, vec2 ua, vec2 ub, vec4 gT, vec4 gA, vec4 gB, vec3 w) {
        vec3 c = vec3(0.0); float n = 0.0, z = float(layer);
        if (w.x > 0.03) { c += textureGrad(tLayers, vec3(tu * k, z), gT.xy * k, gT.zw * k).rgb * w.x; n += w.x; }
        if (w.y > 0.03) { c += textureGrad(tLayers, vec3(ua * k, z), gA.xy * k, gA.zw * k).rgb * w.y; n += w.y; }
        if (w.z > 0.03) { c += textureGrad(tLayers, vec3(ub * k, z), gB.xy * k, gB.zw * k).rgb * w.z; n += w.z; }
        return c / max(n, 1e-4);
      }
      // the near-detail sample of rock (i 6) / snow (i 4) with the same projection weights, at an explicit mip level
      vec3 projLod(int i, vec2 tu, vec2 ua, vec2 ub, vec3 lod, vec3 w) {
        vec3 c = vec3(0.0); float n = 0.0;
        if (w.x > 0.03) { c += layerLod(i, tu, lod.x) * w.x; n += w.x; }
        if (w.y > 0.03) { c += layerLod(i, ua, lod.y) * w.y; n += w.y; }
        if (w.z > 0.03) { c += layerLod(i, ub, lod.z) * w.z; n += w.z; }
        return c / max(n, 1e-4);
      }
    ` + sh.fragmentShader.replace('#include <map_fragment>', /* glsl */`
      {
        vec2 tuv = vWPos.xz / 7.0;
        // the near detail's mip level (uv footprint of the 4x layer, log2), from the gradients here in uniform control
        // flow: the larger axis halved (an anisotropy of 2:1 in one fetch, a bit soft at grazing angles; the full 16-tap
        // anisotropic filter on this soft overlay cost ≈ 1 ms in the village at 1080p)
        vec4 gT = vec4(dFdx(tuv), dFdy(tuv));
        // steep faces (r2): rock and snow are projected from the side there, blended in from normal y uSide.x (≈ 31°) to
        // uSide.y (≈ 52°). Top-down they stretched 1.7–2.2× down the fall line on the peaks' 50–60° faces right at Pip's
        // feet (the smoothed slope field there reads only ≈ 30°), a brown / white smear in both views. Only within uSide.w m
        // (beyond, the stretch is lost in the mips and steep rock gets the cliff layer), one side axis on most faces
        // (a sharp axis blend): ≤ 2 fetches per layer where it applies
        float eyeD = length(vWPos - cameraPosition);
        float sk = (1.0 - smoothstep(uSide.y, uSide.x, vWNorm.y)) * (1.0 - smoothstep(uSide.w * 0.6, uSide.w, eyeD));
        vec2 sua = vWPos.zy / 7.0, sub = vWPos.xy / 7.0;
        vec4 gA = vec4(dFdx(sua), dFdy(sua)), gB = vec4(dFdx(sub), dFdy(sub));
        // the side axes' weights: |n.xz|^4 (the cliff's blend) and ^8 (the sharp one), by squaring, not pow;
        // skipped on flat terrain where neither side projection nor cliffs apply
        vec2 an = vec2(0.0);
        vec3 sw = vec3(1.0, 0.0, 0.0);
        if (sk > 0.03 || vWNorm.y < uCliff.y) {
          an = abs(vWNorm.xz) + 1e-3;
          an *= an; an *= an;
          if (sk > 0.03) {
            vec2 sa8 = an * an;
            sa8 /= sa8.x + sa8.y;
            sw = vec3(1.0 - sk, sk * sa8.x, sk * sa8.y);
          }
          an /= an.x + an.y;
        }
        vec4 nz = texture2D(tNoise, vWPos.xz * 0.031);
        vec4 nz2 = vNz2;
        vec4 wa = vSplatA * (0.25 + nz * 1.5);
        vec4 wb = vec4(vSplatB.xyz, 0.) * (0.25 + nz.wzyx * 1.5);
        wa = wa * wa * wa; wb = wb * wb * wb;
        float ws = dot(wa, vec4(1.0)) + dot(wb, vec4(1.0)) + 1e-4;
        wa /= ws; wb /= ws;
        // drop faint layers continuously (≤ 3 fetches in practice: arch "top-3 splat weights") and renormalise
        wa = max(wa - 0.05, 0.0); wb = max(wb - 0.05, 0.0);
        ws = dot(wa, vec4(1.0)) + dot(wb, vec4(1.0)) + 1e-4;
        wa /= ws; wb /= ws;
        // and once more for what is left under 0.025 (still continuous: a layer fades to exactly 0, then is not fetched),
        // so a blend edge that kept a faint third layer fetches two
        wa = max(wa - 0.025, 0.0); wb = max(wb - 0.025, 0.0);
        ws = dot(wa, vec4(1.0)) + dot(wb, vec4(1.0)) + 1e-4;
        wa /= ws; wb /= ws;
        // village plaza first (cobble_hd on the dirt inside a noisy disc around W.plaza): where it covers the ground
        // fully, the ground layers, the near detail and the cliff are not fetched at all
        float pk = 0.0;
        if (uPlaza.w > 0.5) {
          float pd = length(vWPos.xz - uPlaza.xy) + (nz.y - 0.5) * 2.0 * uDetail.w;
          pk = (1.0 - smoothstep(uPlaza.z - 0.4, uPlaza.z + 0.4, pd)) * smoothstep(0.12, 0.5, wb.y + wa.w);
        }
        vec3 c = vec3(0.0);
        if (pk < 0.995) {
          float top = wa.x; int ti = 0;
          if (wa.y > top) { top = wa.y; ti = 1; } if (wa.z > top) { top = wa.z; ti = 2; } if (wa.w > top) { top = wa.w; ti = 3; }
          if (wb.x > top) { top = wb.x; ti = 4; } if (wb.y > top) { top = wb.y; ti = 5; } if (wb.z > top) { top = wb.z; ti = 6; }
          // the splat sum; ct keeps the dominant layer's sample (the near detail's coarse reference, never fetched twice)
          vec3 s, ct = vec3(0.0);
          if (wa.x > 0.0) { s = TINT(0, texture(tLayers, vec3(tuv, 0.0)).rgb); c += s * wa.x; if (ti == 0) ct = s; }
          if (wa.y > 0.0) { s = TINT(1, texture(tLayers, vec3(tuv * 1.1, 1.0)).rgb); c += s * wa.y; if (ti == 1) ct = s; }
          if (wa.z > 0.0) { s = TINT(2, texture(tLayers, vec3(tuv, 2.0)).rgb); c += s * wa.z; if (ti == 2) ct = s; }
          if (wa.w > 0.0) { s = TINT(3, texture(tLayers, vec3(tuv * 0.9, 3.0)).rgb); c += s * wa.w; if (ti == 3) ct = s; }
          if (wb.x > 0.0) { s = TINT(4, (sk > 0.03 ? projTexLayer(4, 0.8, tuv, sua, sub, gT, gA, gB, sw) : texture(tLayers, vec3(tuv * 0.8, 4.0)).rgb)); c += s * wb.x; if (ti == 4) ct = s; }
          if (wb.y > 0.0) {
            s = TINT(5, dirtTone(texture(tLayers, vec3(tuv * 1.2, 5.0)).rgb));
            // Two soft footworn ruts in the sunlit centre, darker soil at the verges.
            float pathD = vSplatB.w + (nz.r - .5) * .55;
            float worn = 1. - smoothstep(.18, 1.81, pathD);
            float verge = smoothstep(.85, 1.7, pathD) * (1. - smoothstep(1.94, 2.94, pathD));
            float track = 1. - smoothstep(.02,.42,abs(pathD - .59));
            c += wb.y * s * (1. + vec3(.16,.2,.22)*worn + .124*track - vec3(.28,.31,.23)*verge);
            if (ti == 5) ct = s;
          }
          if (wb.z > 0.0) { s = TINT(6, rockTone(sk > 0.03 ? projTexLayer(6, uRock.x, tuv, sua, sub, gT, gA, gB, sw) : texture(tLayers, vec3(tuv * uRock.x, 6.0)).rgb)); c += s * wb.z; if (ti == 6) ct = s; }
          // Side projection for rock shelves and snow. The two value
          // breaks follow the painted stone, with cool ink under each lip.
          float ck = (1.0 - smoothstep(uCliff.x, uCliff.y, vWNorm.y)) * smoothstep(0.16, 0.58, wb.z);
          if (ck > 0.0) {
            vec2 sc = vec2(1.0 / (uCliff.z * uCliff.w), 1.0 / uCliff.z), off = vec2(nz2.x * 0.38, nz2.y * 0.46);
            vec2 ua = vWPos.zy * sc + off, ub = vWPos.xy * sc + off;
            vec3 cl = textureGrad(tCliff, ua, 7.*gA.xy*sc, 7.*gA.zw*sc).rgb * an.x
                    + textureGrad(tCliff, ub, 7.*gB.xy*sc, 7.*gB.zw*sc).rgb * an.y;
            float cm = dot(cl, LUM)${tinted ? ' * uCliffLum' : ''};
            float chisel = 1. - smoothstep(14., 38., eyeD);
            float aa = mix(.086,.018,chisel) + min(.072, (length(gA) + length(gB)) * .69);
            float ridge = cm + .114 * (nz.y-.5) + .19*(vWNorm.y-.52);
            vec3 face = mix(vec3(.107,.103,.186), vec3(.303,.275,.334), smoothstep(.212-aa,.212+aa,ridge));
            face = mix(face,vec3(.584,.49,.444),smoothstep(.407-aa,.407+aa,ridge));
            cl = mix(cl * vec3(.96,.926,1.08), face, uCliffSnow.z);
            float ink = 1. - smoothstep(.115-aa,.121+aa,ridge);
            cl *= 1. - .57 * ink * chisel;
            cl = TINT(7, cl);
            float cap = smoothstep(uCliffSnow.x, uCliffSnow.y, vWPos.y + (nz.z - .5)*4.);
            float sn = smoothstep(.465-aa,.465+aa, ridge + .083*cap + .12*(nz.w-.5)) * cap;
            cl = mix(cl,vec3(.84,.933,1.), ${tinted ? 'sn*.96' : 'max(sn*.96,wb.x*.45)'});
            c = mix(c, cl, ck);
          }
          // near-detail layer: the dominant layer again at 4x frequency, as a luminance contrast around its own mean,
          // fading out by uDetail.y m (fixes the soft first metres at eye level). After the cliff layer (r2: the cliff
          // used to replace it, so the stretched, softened strata stood unrelieved at the feet); on rock / snow with
          // their projection and uSide.z × the gain (their art is soft and large-scale: stones ≈ 1.5 m, snow drifts)
          float dk = (1.0 - smoothstep(uDetail.x, uDetail.y, eyeD)) * uDetail.z * (1.0 - pk);
          bool steep = ti == 4 || ti == 6;
          if (steep) dk *= uSide.z;
          if (dk > 0.004) {
            float dLod = lodOfGrad(gT * 4.0);
            vec3 fine = steep && sk > 0.03
              ? projLod(ti, tuv * 4.0 + 0.37, sua * 4.0 + 0.37, sub * 4.0 + 0.37, vec3(dLod, lodOfGrad(gA * 4.0), lodOfGrad(gB * 4.0)), sw)
              : layerLod(ti, tuv * 4.0 + 0.37, dLod);
            c *= 1.0 + clamp(dot(fine - ct, LUM) * 1.6, -0.45, 0.45) * min(dk, 1.0);
          }
        }
        if (pk > 0.0) {
          vec3 stone = texture2D(tCobble, vWPos.xz / 4.4).rgb;
          vec4 inlay = mosaic(vWPos.xz, gT * 7.0);
          vec3 tile = mix(stone * vec3(0.54, 0.54, 0.56), inlay.rgb * (0.62 + 0.5 * stone.r), inlay.a);
          c = mix(c, tile, pk);
        }
        // r3 near-ground grain (RULINGS r3): within uGrain.y m of the camera the ground gets the boot-generated grain
        // texture, two fetches at unrelated scales and rotations (no visible repeat), as a luminance change of the colour
        // already there (so it takes the surface's tint): fine grain on soil / sand / rock / forest floor, pebbles on dirt
        // and rock (in patches, by the other fetch's mottle), a twinkling sparkle on snow and a little on sand (its phase
        // follows the view direction). Steep faces take the side projection's axis (no stretch down the fall line)
        if (eyeD < uGrain.y && uGrain.z > 0.0) {
          float gk = (1.0 - smoothstep(uGrain.x, uGrain.y, eyeD)) * uGrain.z;
          vec2 gp = sk > 0.5 ? (sw.y > sw.z ? vWPos.zy : vWPos.xy) : vWPos.xz;
          vec4 g1 = texture2D(tGrain, gp / uGrain.w), g2 = texture2D(tGrain, mat2(0.8, -0.6, 0.6, 0.8) * gp / (uGrain.w * 1.618) + 0.37);
          float wGr = 0.35 * (wa.x + wa.z) + 0.6 * wa.y + wa.w + 0.6 * wb.x + wb.y + 0.85 * wb.z + 0.5 * pk;
          float wPb = (0.12 * (wa.x + wa.z) + 0.3 * wa.y + 0.35 * wa.w + wb.y + 0.75 * wb.z) * (1.0 - pk) * smoothstep(0.38, 0.62, g2.a);
          float grain = (g1.r - 0.5) * 0.55 + (g2.r - 0.5) * 0.45;
          c *= 1.0 + gk * (grain * 0.42 * wGr + (g1.g - 0.5) * 0.9 * wPb);
          float wSp = (wb.x + 0.3 * wa.w) * g1.b;
          if (wSp > 0.01) {
            float tw = fract(g1.a * 5.0 + dot(vWPos - cameraPosition, vec3(9.1, 5.3, 7.7)) / eyeD);
            c += gk * wSp * smoothstep(0.55, 0.8, tw) * 0.9 * (1.0 - 0.75 * uNight);
          }
        }
        // macro variation so tiling does not read
        c *= 0.69 + 0.56 * nz2.x;
        // Cool occlusion around the roots, grounded even beyond the shadow map.
        vec2 occ = texture2D(tOcclusion, vWPos.xz * uInvSize + 0.5).rg;
        c *= mix(vec3(1.0), vec3(0.24, 0.27, 0.43), occ.r);
        if (occ.g > .004) {
          // Stable pools of sunlight on the path. Use explicit gradients
          // at the perimeter and lose the small holes in distant mip levels.
          vec2 spots = textureGrad(tNoise, vWPos.xz * .202, gT.xy*1.414, gT.zw*1.414).rg;
          float shafts = smoothstep(.52,.687,.54*spots.r + .22*spots.g + .24*nz.z);
          crownShade = occ.g * (1. - shafts * (1. - smoothstep(16.,41.,eyeD)));
        }
        c *= mix(vec3(1.0), vec3(0.78, 0.91, 1.04), wa.x + wa.y + wa.z);
        // wet sand darkening just above the waterline
        c *= mix(0.78, 1.0, smoothstep(0.05, 0.55, vWPos.y));
        diffuseColor.rgb *= c;
      }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight -= crownShade * (1. - .8*uNight) * (
        reflectedLight.directDiffuse * vec3(.66,.55,.31) + reflectedLight.indirectDiffuse * vec3(.24,.16,.01));
      #include <opaque_fragment>
    `);
    patchDaylight(sh);
  };
  m.customProgramCacheKey = () => 'terrainSplat9' + (ramp ? 'r' : '') + (tinted ? 't' : '');
  return m;
}

/** swap terrain slots to newly arrived files (deferred HD, a quality raise replacing a lo); → off(). A splat slot's
 *  texture goes into its slice of tLayers (LayerArray.update: one slice rewritten, or a new array once every slot is HD) */
export function watchTerrainTextures(mat) {
  const u = mat.userData.uniforms, keys = mat.userData.layerKeys || null, layers = mat.userData.layers || null;
  const offQ = settings.on('quality', () => { if (layers) layers.sync(); });   // Assets' listener set the new maxAniso first
  const offT = Assets.onTex((key) => {
    const base = key.replace(/_hd$/, '');
    const touch = base === 'rock' ? ['rock', 'cliff'] : base === 'dirt' ? ['dirt', 'cobble'] : [base];
    // a palette's own key arriving (S-027) touches the slots it fills
    if (keys) for (const k in keys) if (keys[k] === base && !touch.includes(k)) touch.push(k);
    for (const k of touch) if (UNI[k] && u[UNI[k]]) u[UNI[k]].value = layerTex(k, keys);
    if (base === 'cobble' && mat.userData.paved) u.uPlaza.value.w = 1;
    if (u.uTint) {   // (its own art arrived, or home's changed)
      tintsNow(mat.userData.palette, keys).forEach((c, i) => u.uTint.value[i].set(...c));
      const look = groundLook(mat.userData.palette, keys);
      u.uRock.value.set(...look.rock); u.uCliffSnow.value.z = look.cliff[0]; u.uCliffLum.value = look.cliff[1];
    }
    const ups = [];
    if (layers && touch.some((k) => SLOT_UNI.includes(UNI[k]))) ups.push(u.tLayers.value = layers.update(SLOT_UNI.map((n) => u[n].value)));
    for (const k of touch) if (UNI[k] && !SLOT_UNI.includes(UNI[k])) ups.push(u[UNI[k]].value);
    // upload now (they arrive while the title is up): the first play frame does not pay for the HD textures
    for (const t of ups) { try { if (G.renderer && t && !(t.userData && t.userData.fallback)) G.renderer.initTexture(t); } catch (e) { /* uploads on first use */ } }
  });
  return () => { offT(); if (typeof offQ === 'function') offQ(); };
}

/** distance LOD of the terrain chunks (m from the camera to a chunk's bounding box): full 1 m grid nearer than `near`,
 *  a 2 m grid to `mid`, a 4 m grid beyond; `hyst` m more before a chunk coarsens again (no flicker on a band edge). Every
 *  LOD keeps the full-resolution chunk border, so neighbours of any two LODs share every edge vertex: no cracks. The
 *  near-detail, grain, side-projection and cliff bands (≤ TUNE.atmo.sideFar 32 m) all lie inside `near` */
export const TERRAIN_LOD = { near: 55, mid: 125, hyst: 5 };

/** a chunk's triangle list at grid stride s over its (TCH + 1)² vertices. s 1: every cell (alternate diagonals). s > 1:
 *  the coarse cells (lines every s, plus the last line) inside, and around the border the coarse cells fanned from their
 *  inner corner to every vertex of the chunk edge they touch */
function chunkIndex(s) {
  const per = TCH + 1, idx = [], at = (i, j) => j * per + i;
  if (s === 1) {
    for (let j = 0; j < TCH; j++) for (let i = 0; i < TCH; i++) {
      const a = at(i, j), b = a + 1, c = a + per, d = c + 1;
      // alternate diagonal for smoother look
      if ((i + j) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b);
    }
    return idx;
  }
  const L = [];
  for (let i = 0; i < TCH; i += s) L.push(i);
  L.push(TCH);
  const m = L.length - 1;
  for (let cj = 0; cj < m; cj++) for (let ci = 0; ci < m; ci++) {
    const x0 = L[ci], x1 = L[ci + 1], z0 = L[cj], z1 = L[cj + 1];
    const eL = ci === 0, eR = ci === m - 1, eB = cj === 0, eT = cj === m - 1;   // edges on the chunk border
    if (!(eL || eR || eB || eT)) {
      const a = at(x0, z0), b = at(x1, z0), c = at(x0, z1), d = at(x1, z1);
      if ((ci + cj) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b);
      continue;
    }
    // the cell's outline in the grid's winding (x0,z0) → (x0,z1) → (x1,z1) → (x1,z0), every vertex on a border edge
    const P = [], corner = [];
    const edge = (xa, za, xb, zb, sub) => {
      corner.push(P.length);
      const n = sub ? Math.abs(xb - xa) + Math.abs(zb - za) : 1;
      for (let k = 0; k < n; k++) P.push([xa + ((xb - xa) * k) / n, za + ((zb - za) * k) / n]);
    };
    edge(x0, z0, x0, z1, eL); edge(x0, z1, x1, z1, eT); edge(x1, z1, x1, z0, eR); edge(x1, z0, x0, z0, eB);
    // fan from the corner whose two edges are both coarse (left+bottom, left+top, top+right, right+bottom)
    const sub = [eL, eT, eR, eB], pick = [0, 1, 2, 3].find((k) => !sub[k] && !sub[(k + 3) % 4]) ?? 0, p0 = corner[pick], N = P.length;
    for (let k = 1; k < N - 1; k++) {
      const A = P[p0], B = P[(p0 + k) % N], C = P[(p0 + k + 1) % N];
      if ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) === 0) continue;   // collinear: no area
      idx.push(at(A[0], A[1]), at(B[0], B[1]), at(C[0], C[1]));
    }
  }
  return idx;
}
// the three LOD index lists, shared by every chunk of every terrain build (the chunk layout never changes); kept for the
// session (≈ 33 KB), never freed with a terrain (dispose() detaches them first)
let lodIdx = null;
export function lodIndices() {
  return lodIdx || (lodIdx = [1, 2, 4].map((s) => new THREE.BufferAttribute(new Uint16Array(chunkIndex(s)), 1)));
}

/** S-087: far ground is drawn four chunks at a time. A block is the 2 × 2 chunks of one square (what of them is built), with the vertices the two coarse lists use and no others; while all of
 *  its chunks are at LOD 1 or 2 it stands for them: one draw for up to four, the same triangles where all four are at one LOD, the finer ones where they differ */
let blockLists = null;
/** → { keep: the chunk vertices the LOD 1 list uses (LOD 2's are among them), index: { [chunks in the block]: [LOD 1's list, LOD 2's] } }; shared and kept like the LOD lists */
function blockIndices() {
  if (blockLists) return blockLists;
  const [, a, b] = lodIndices(), keep = [...new Set(a.array)].sort((p, q) => p - q), at = new Map(keep.map((v, i) => [v, i])), index = {};
  for (let k = 2; k <= 4; k++) index[k] = [a, b].map((l) => {
    const out = new Uint16Array(l.count * k);
    for (let c = 0; c < k; c++) for (let i = 0; i < l.count; i++) out[c * l.count + i] = at.get(l.array[i]) + c * keep.length;
    return new THREE.BufferAttribute(out, 1);
  });
  return (blockLists = { keep, index });
}
/** the block over `chunks` (2 to 4 of a terrain's) → { mesh, chunks, on, lod } */
function blockOf(chunks, mat) {
  const { keep, index } = blockIndices(), g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'splatA', 'splatB']) {
    const size = chunks[0].mesh.geometry.attributes[name].itemSize, out = new Float32Array(chunks.length * keep.length * size);
    chunks.forEach((c, k) => { const from = c.mesh.geometry.attributes[name].array; keep.forEach((v, i) => { for (let q = 0; q < size; q++) out[(k * keep.length + i) * size + q] = from[v * size + q]; }); });
    g.setAttribute(name, new THREE.BufferAttribute(out, size));
  }
  g.setIndex(index[chunks.length][0]);
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.visible = false;   // (as the chunks are, below)
  mesh.matrixAutoUpdate = false;
  return { mesh, chunks, on: false, lod: 1 };
}

/** the terrain chunks of W in one group added to `scene` → { group, material, chunks, blocks, updateLod(camera, snap), dispose() }.
 *  chunks: per chunk { mesh, box, center, radius, lod }; updateLod (wp8-atmo, each frame after the camera) picks each chunk's
 *  index list by its distance (TERRAIN_LOD; snap: no hysteresis), every chunk at LOD 0 until then, and shows a block in
 *  its chunks' place where it can (blockOf; none in a dungeon, whose floor js/dungeon-mod.js makes of the chunks). dispose() (S-019) removes
 *  the group and frees what this build made: every chunk and block geometry, the terrain material, its splat array (tLayers) and its
 *  texture listener. The textures the material samples otherwise are shared (Assets' splat art, the boot noise and
 *  grain) and stay, as do the LOD lists */
export function buildTerrain(W, scene) {
  const { size, half, n } = W;
  const mat = terrainMaterial(W);
  const offTex = watchTerrainTextures(mat);
  const group = new THREE.Group();
  group.name = 'terrain';
  const per = TCH + 1;
  const LOD = lodIndices();
  const H = W.H, chunks = [];
  for (let cj = 0; cj < size; cj += TCH) {
    for (let ci = 0; ci < size; ci += TCH) {
      let maxH = -99;
      for (let j = cj; j <= cj + TCH; j++) for (let i = ci; i <= ci + TCH; i++) maxH = Math.max(maxH, H[Math.min(j, size) * n + Math.min(i, size)]);
      if (maxH < -4.5) continue;
      const pos = new Float32Array(per * per * 3), nor = new Float32Array(per * per * 3);
      const sa = new Float32Array(per * per * 4), sb = new Float32Array(per * per * 4);
      for (let j = 0; j < per; j++) for (let i = 0; i < per; i++) {
        const gi = Math.min(ci + i, size), gj = Math.min(cj + j, size);
        const k = gj * n + gi, v = j * per + i;
        pos[v * 3] = gi - half; pos[v * 3 + 1] = H[k]; pos[v * 3 + 2] = gj - half;
        const hl = H[gj * n + Math.max(0, gi - 1)], hr = H[gj * n + Math.min(size, gi + 1)];
        const hd = H[Math.max(0, gj - 1) * n + gi], hu = H[Math.min(size, gj + 1) * n + gi];
        let nx = (hl - hr) * 0.5, ny = 1, nz = (hd - hu) * 0.5;
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
        nor[v * 3] = nx / l; nor[v * 3 + 1] = ny / l; nor[v * 3 + 2] = nz / l;
        for (let c = 0; c < 4; c++) { sa[v * 4 + c] = W.splatA[k * 4 + c]; sb[v * 4 + c] = W.splatB[k * 4 + c]; }
        if (W.dark && darkVertex(W, gi, gj)) { sa.fill(0, v * 4, v * 4 + 4); sb[v * 4] = 0; sb[v * 4 + 2] = 1 - sb[v * 4 + 1]; }   // (S-086a: no pale sand in a place the game calls dark)
        sb[v * 4 + 3] = Math.min(W.pathD[k], 3.5); // fourth slot is free, interpolate distance to the trail
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('splatA', new THREE.BufferAttribute(sa, 4));
      g.setAttribute('splatB', new THREE.BufferAttribute(sb, 4));
      g.setIndex(LOD[0]);
      g.computeBoundingSphere();
      g.computeBoundingBox();
      const mesh = new THREE.Mesh(g, mat);
      mesh.receiveShadow = true;
      // r3: drawn after the props, Pip, enemies, grass cards and tree bodies (renderOrder 0 / −1), before the scatter outline
      // hulls (2) and the sky dome (1e6), so the early depth test rejects the splat shader wherever something opaque
      // already covers the ground (opaque and depth-tested: the picture is the same). TP arena-woods facing S during the
      // fight: −1.3 … −1.8 ms GPU at 1080p
      mesh.renderOrder = 1;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
      chunks.push({ mesh, box: g.boundingBox, center: g.boundingSphere.center, radius: g.boundingSphere.radius, lod: 0, at: (ci / TCH >> 1) + ',' + (cj / TCH >> 1) });
    }
  }
  const blocks = W.dungeon ? [] : [...new Set(chunks.map((c) => c.at))].map((at) => chunks.filter((c) => c.at === at)).filter((l) => l.length > 1).map((l) => blockOf(l, mat));
  for (const b of blocks) group.add(b.mesh);
  group.userData.chunks = chunks.length;
  scene.add(group);
  return {
    group, material: mat, chunks, blocks,
    /** each chunk's LOD for the camera `cam` (an Object3D or a Vector3); snap: by the bands alone (a teleport, a cut).
     *  lodOff (G.debug.atmo.features({ terrainLod: false })): every chunk at full resolution. → triangles drawn if all shown */
    updateLod(cam, snap = false) {
      const p = cam && cam.isObject3D ? cam.position : cam, off = this.lodOff || !p, T = TERRAIN_LOD;
      let tris = 0;
      for (const c of chunks) {
        let L = 0;
        if (!off) {
          const b = c.box, dx = Math.max(b.min.x - p.x, 0, p.x - b.max.x), dy = Math.max(b.min.y - p.y, 0, p.y - b.max.y), dz = Math.max(b.min.z - p.z, 0, p.z - b.max.z);
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz), cur = snap ? 2 : c.lod;
          L = d < T.near + (cur === 0 ? T.hyst : 0) ? 0 : d < T.mid + (cur <= 1 ? T.hyst : 0) ? 1 : 2;
        }
        if (L !== c.lod) { c.lod = L; c.mesh.geometry.setIndex(LOD[L]); }
        tris += LOD[L].count / 3;
      }
      for (const b of blocks) {
        const lod = Math.min(...b.chunks.map((c) => c.lod)), on = lod > 0;
        if (on !== b.on) { b.on = b.mesh.visible = on; for (const c of b.chunks) c.mesh.visible = !on; }
        if (on && lod !== b.lod) { b.lod = lod; b.mesh.geometry.setIndex(blockIndices().index[b.chunks.length][lod - 1]); }
        if (on) for (const c of b.chunks) tris += (LOD[lod].count - LOD[c.lod].count) / 3;
      }
      return tris;
    },
    dispose() {
      offTex();
      if (group.parent) group.parent.remove(group);
      // the LOD lists are shared with every other terrain build (a resident home terrain): detach them so a geometry's
      // dispose never deletes their GPU buffers
      for (const m of group.children) { m.geometry.index = null; m.geometry.dispose(); }
      group.clear();
      mat.userData.uniforms.tOcclusion.value.dispose();
      mat.userData.uniforms.tInlay.value.dispose();
      if (mat.userData.layers) mat.userData.layers.dispose();   // the splat array is this build's (its slots stay)
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------- water
export const HMIN = -6, HMAX = 3;
export function heightTexture(W) {
  const { n } = W;
  const data = new Uint8Array(n * n);
  for (let k = 0; k < n * n; k++) data[k] = clamp(((W.H[k] - HMIN) / (HMAX - HMIN)) * 255, 0, 255);
  const t = new THREE.DataTexture(data, n, n, THREE.RedFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

/** the water plane (y 0, side × side m around the origin, the triangles of three's rotated PlaneGeometry): the grid lines
 *  of the old uniform plane (side / round(side / 10) m apart) within ±inner m, so the island's water and its shore are
 *  the same mesh as before, then N cells a side growing geometrically to the edge (the open sea past 30 m off the coast,
 *  where swell and ripples are fog and fresnel anyway). Home: 60 × 60 cells, 7 200 triangles (the old plane: 20 000) */
export function waterGeometry(side, inner, N = 9) {
  const seg = Math.round(side / 10), step = side / seg, h = side / 2;
  const kA = Math.min(Math.ceil((h - Math.min(inner, h)) / step), Math.floor(seg / 2));
  const lines = [];
  if (kA > 0) {
    // outer: N cells over D m, the first one next to the lattice ≈ 1.2 × step, ratio r solved so they sum to D
    const D = kA * step, c0 = Math.min(step * 1.2, D / N);
    let lo = 1, hi = 3;
    for (let i = 0; i < 60; i++) { const r = (lo + hi) / 2, sum = Math.abs(r - 1) < 1e-9 ? c0 * N : (c0 * (r ** N - 1)) / (r - 1); if (sum > D) hi = r; else lo = r; }
    const r = (lo + hi) / 2, edge = -h + D, out = [];
    for (let k = 0, x = edge; k < N; k++) { x -= c0 * r ** k; out.push(x); }
    out[N - 1] = -h;
    for (let k = N - 1; k >= 0; k--) lines.push(out[k]);
  }
  for (let k = kA; k <= seg - kA; k++) lines.push(-h + k * step);
  if (kA > 0) for (let k = lines.length - 2 - (seg - 2 * kA); k >= 0; k--) lines.push(-lines[k]);
  const L = lines.length, pos = new Float32Array(L * L * 3), idx = [];
  for (let iy = 0; iy < L; iy++) for (let ix = 0; ix < L; ix++) { const v = (iy * L + ix) * 3; pos[v] = lines[ix]; pos[v + 2] = lines[iy]; }
  for (let iy = 0; iy < L - 1; iy++) for (let ix = 0; ix < L - 1; ix++) {
    const a = iy * L + ix, b = a + L, c = b + 1, d = a + 1;
    idx.push(a, b, d, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(L * L > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
  geo.computeBoundingSphere();
  return geo;
}

/** how much of the bed the water covers where it is clear (uClear): over a chest that lies there (S-086a) */
const CLEAR_WATER = 0.34;
/** the water's material for W and what it samples → { mat, uniforms, height, clones }; blank (S-087b): the same program without W's height map */
function waterMaterial(W, blank = false) {
  const foam = Assets.textures.fx_foam || null, height = blank ? null : heightTexture(W), C = waterOf(W && W.palette);   // S-027: the palette's colours
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    tWater: { value: Assets.tex('water') },
    tHeight: { value: height },
    tNoise: { value: getNoiseTex() },
    tFoam: { value: foam },
    uHasFoam: { value: foam ? 1 : 0 },
    uShallow: { value: new THREE.Color(C.shallow) },
    uDeep: { value: new THREE.Color(C.deep) },
    uFoam: { value: new THREE.Color(C.foam) },
    uLight: { value: new THREE.Color(1, 1, 1) },
    uSunCol: { value: new THREE.Color(1, 0.95, 0.85) },
    uSunVis: { value: new THREE.Vector3(0, 1, 0) }, uSunGlint: { value: new THREE.Color(0, 0, 0) },
    uMoonVis: { value: new THREE.Vector3(0, -1, 0) }, uMoonGlint: { value: new THREE.Color(0, 0, 0) },
    uFres: { value: new THREE.Vector4(TA.fresnelMax, TA.glint, TA.glintPow, TA.foamTile) },
    uRip: { value: Array.from({ length: TA.ripples }, () => new THREE.Vector4(0, 0, -99, 0)) },
    uRipK: { value: new THREE.Vector2(TA.rippleLife, TA.rippleSpeed) },
    uClear: { value: new THREE.Vector4() },   // S-086a: x, z of what is to be seen on the bed, how deep it lies, the radius of the clear water round it (0: none). js/finds-mod.js
    uRipCount: { value: 0 },   // ripples that may still show (wp8-atmo): 0 skips the ring loop
    uHalf: { value: W.half },
    uSize: { value: W.size },
  }]);
  uniforms.uTime = U.uTime;
  uniforms.uNight = U.uNight;
  // merge() cloned the textures: the clones are this build's (they share the GPU upload of their source, which a clone's
  // dispose only releases); the listener below may later put the shared Assets texture itself in tWater, never disposed
  const clones = ['tWater', 'tHeight', 'tNoise', 'tFoam'].map((k) => uniforms[k].value).filter(Boolean);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    // the fog's dome colour per fragment (sky.js fog chunks): far sea cells are tens of metres wide, and the sun glow
    // across one would show as facets if taken per vertex
    defines: { ATMO_FOG_PIXEL: '' },
    transparent: true,
    fog: true,
    depthWrite: true,
    vertexShader: /* glsl */`
      #include <common>
      #include <fog_pars_vertex>
      uniform float uTime;
      varying vec3 vW;
      void main() {
        vec3 w = (modelMatrix * vec4(position, 1.0)).xyz;
        w.y += 0.06 * sin(w.x * 0.21 + uTime * 1.1) + 0.05 * sin(w.z * 0.17 - uTime * 0.9) + 0.025 * sin((w.x + w.z) * 0.5 + uTime * 2.0);
        vW = w;
        vec4 mvPosition = viewMatrix * vec4(w, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      ${ATMO_GLSL}
      #include <fog_pars_fragment>
      uniform sampler2D tWater, tHeight, tNoise, tFoam;
      uniform vec3 uShallow, uDeep, uFoam, uLight, uSunCol, uSunVis, uSunGlint, uMoonVis, uMoonGlint;
      uniform vec4 uFres; uniform vec4 uRip[${TA.ripples}]; uniform vec2 uRipK;
      uniform float uTime, uNight, uHalf, uSize, uHasFoam, uRipCount;
      uniform vec4 uClear;
      varying vec3 vW;
      // a fetch with its gradients (dx, dy: per-pixel uv steps) given, the anisotropy held to WATER_ANISO:1 by widening the
      // minor axis to the major / WATER_ANISO (what the sampler itself does past its own limit). The water art's and the
      // lace's 16× anisotropic filter was ≈ 1.5–2 ms of the sea drawn alone at 1080p, nearly all of it where the sea is
      // seen edge-on toward the horizon (ripples smoothed out and the sky reflection on top there). Explicit gradients
      // (taken once, before any branch) keep the shore-only fetches valid inside their branches
      #define WATER_ANISO 2.0
      vec4 texAniso(sampler2D t, vec2 uv, vec2 dx, vec2 dy) {
        float lx = dot(dx, dx), ly = dot(dy, dy), k = 1.0 / (WATER_ANISO * WATER_ANISO);
        if (lx * k > ly) dy *= sqrt(lx * k / max(ly, 1e-20));
        else if (ly * k > lx) dx *= sqrt(ly * k / max(lx, 1e-20));
        return textureGrad(t, uv, dx, dy);
      }
      // Wave crests: shallow arcs of foam, one to a cell of open water, each there for 3 s of its cell's 5 and then
      // somewhere else in it. They all lie within 12 degrees of square to one wind. p is in metres: x along the crests,
      // y to their crisp back edge; the soft front edge is broken by the ripples (grain), which the caller has fetched.
      // Most of the sea leaves at one of the early returns: a sleeping cell, or water off the ends of its crest.
      float whitecaps(vec2 world, float footprint, float dist, float grain, float wind) {
        const vec2 cell = vec2(3.0, 2.0);
        vec2 p = mat2(0.1940, 0.4065, -0.2710, 0.2910) * world;
        p.x += 0.37 * floor(p.y);
        vec2 id = floor(p);
        vec3 r = fract(id.xyx * vec3(0.1031, 0.1030, 0.0973));
        r += dot(r, r.yzx + 33.33);
        r = fract((r.xxy + r.yzz) * r.zyx);
        float k = uTime * 0.2 + r.z, age = fract(k);
        if (age > 0.6) return 0.0;
        // most of them where the wind lies on the water (0 to 1), fewer close by, and fewer again far off, as from Nori's back
        float some = clamp(wind * (6.0 + 5.0 * clamp((dist - 11.0) * 0.125, 0.0, 1.0) - 7.0 * clamp((dist - 24.0) * 0.06, 0.0, 1.0)) - 10.0 * fract(r.z * 7.0), 0.0, 1.0);
        if (some == 0.0) return 0.0;
        vec2 s = fract(r.xy + (k - age) * vec2(0.618, 0.414));
        vec2 q = (p - id - 0.5) * cell - (s - 0.5) * vec2(1.3, 0.7);
        // seen from its end a crest is a short fat sliver: it lies across the way he looks, or it is not there
        some *= 1.0 - smoothstep(0.6, 0.78, abs(dot(world - cameraPosition.xz, vec2(0.582, -0.813))) / dist);
        if (some == 0.0) return 0.0;
        float half_ = 0.5 + 0.3 * s.y, u = q.x / half_, body = 1.0 - u * u;
        if (body < 0.0) return 0.0;
        // the lean, the bow (tips to the front) and a slow slip forward
        q.y += q.x * (r.x - 0.5) * 0.4 + half_ * (0.14 + 0.1 * r.y) * u * u + 0.85 * age - 0.25;
        float life = 6.667 * age * (1.0 - 1.6667 * age);
        float thick = 0.12 * body * (0.7 + 0.3 * life), aa = max(footprint * 0.5, 0.012), near = clamp(2.2 - 0.18 * dist, 0.0, 1.0);
        // the front edge: broken by the ripples, more so close by, with a few bays bitten into it towards the tips
        float front = (grain - 0.5) * (1.0 + 1.6 * near) - near * 0.75 * smoothstep(0.2, 0.5, abs(u)) * smoothstep(0.1, 0.9, sin(u * 15.0 + r.x * 40.0));
        float foam = clamp(1.0 - q.y / aa, 0.0, 1.0) * smoothstep(-thick - aa, -0.25 * thick, q.y + front * thick);
        // what is thinner than a pixel is fainter instead
        return foam * life * some * clamp(2.0 * body - 0.1, 0.0, 1.0) * thick / (thick + 0.2 * aa + 1e-4) * (1.0 - smoothstep(0.22, 0.62, footprint));
      }
      void main() {
        // world-xz steps across this pixel, taken before any branch or early return (every fetch's gradients scale them)
        vec2 wdx = dFdx(vW.xz), wdy = dFdy(vW.xz);
        #ifdef USE_FOG
        // far sea melted into the horizon (the fog factor, landmark caps included, ≥ 0.996: the water's own colour shows
        // under 1/255 of the fogged result): the fog colour alone, with none of the fetches, reflection or glints below
        #ifdef FOG_EXP2
          float wFog0 = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
        #else
          float wFog0 = smoothstep( fogNear, fogFar, vFogDepth );
        #endif
        if ( wFog0 >= 0.996 ) {
          gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
          #include <fog_fragment>
          if ( fogFactor >= 0.996 ) { gl_FragColor.rgb /= fogFactor; return; }
        }
        #endif
        vec2 huv = (vW.xz + uHalf + 0.5) / (uSize + 1.0);
        float th = -6.0;
        if (huv.x > 0.0 && huv.x < 1.0 && huv.y > 0.0 && huv.y < 1.0) {
          th = textureLod(tHeight, huv, 0.0).r * ${(HMAX - HMIN).toFixed(1)} + ${HMIN.toFixed(1)};
          // Offshore the seabed meets the open ocean gradually, so the
          // square edge of the height field is invisible from the air.
          float margin = uHalf - max(abs(vW.x), abs(vW.z));
          th = mix(-6.0, th, smoothstep(0.0, 12.0, margin));
        }
        float depth = max(0.0, vW.y - th);
        vec2 uv1 = vW.xz / 9.0 + vec2(uTime * 0.021, uTime * 0.013);
        vec2 uv2 = vW.xz / 13.5 + vec2(-uTime * 0.016, uTime * 0.022);
        vec3 t1 = texAniso(tWater, uv1, wdx / 9.0, wdy / 9.0).rgb, t2 = texAniso(tWater, uv2, wdx / 13.5, wdy / 13.5).rgb;
        float lum = dot(t1 + t2, vec3(0.15, 0.25, 0.1));
        float d01 = smoothstep(0.0, 4.5, depth);
        vec3 col = mix(uShallow, uDeep, d01);
        col *= 0.78 + 0.45 * lum;
        // Broad turquoise currents and fine, broken strokes of light.
        // Long stretches of open water between the breaking waves.
        vec2 eddy = textureGrad(tNoise, vW.xz * 0.006 + uTime * vec2(-0.002, 0.001),
          wdx * 0.006, wdy * 0.006).ba;
        float shoal = smoothstep(0.35, 0.81, eddy.x) * (1.0 - smoothstep(0.4, 0.78, eddy.y));
        col *= mix(vec3(0.66, 0.83, 0.96), vec3(1.09, 1.16, 1.04), eddy.y);
        col = mix(col, uShallow, shoal * 0.38 * d01);
        float footprint = max(length(wdx), length(wdy));
        float camDist = length(cameraPosition - vW);
        if (footprint < 0.62 && depth > 0.4 && eddy.y > 0.36) {
          float crest = whitecaps(vW.xz, footprint, camDist, t1.g, smoothstep(0.36, 0.6, eddy.y)) * smoothstep(0.4, 1.8, depth);
          col = mix(col, vec3(1.0, 0.97, 0.89), crest * (0.8 - 0.35 * uNight));
        }
        float hl = max(lum - 0.6, 0.0) * 2.4;
        col += vec3(0.9, 1.0, 1.0) * (hl * hl) * (1.0 - d01 * 0.6);
        // shoreline foam band: soft edge + rolling lines, laced with fx_foam where the art is present. Deeper than 0.6 m
        // both are exactly 0 (the edge ends by 0.21 m, the lines by 0.6 m), so open water skips the noise and lace fetches
        float foam = 0.0;
        if (depth < 0.6) {
          float nzv = textureGrad(tNoise, vW.xz * 0.09 + uTime * 0.01, wdx * 0.09, wdy * 0.09).r;
          float edge = 1.0 - smoothstep(0.02, 0.1 + 0.06 * sin(uTime * 1.4 + vW.x * 0.3 + vW.z * 0.2) + 0.05 * nzv, depth);
          float lines = smoothstep(0.77, 0.95, sin(depth * 10.0 - uTime * 1.67 + nzv * 4.0)) * (1.0 - smoothstep(0.21, 0.6, depth));
          float band = clamp(edge + lines * 0.75, 0.0, 1.0);
          foam = band * smoothstep(0.25, 0.55, nzv + 0.35);
          if (uHasFoam > 0.5) {
            // the lace only inside the shore band, gone within a few dm of depth: open shallows show the water art,
            // never a sheet of lace holes. Where near × band < 0.004 the lace cannot reach 1/255: not fetched
            float near = 1.0 - smoothstep(0.04, 0.3, depth);
            float lace = 0.0;
            if (near * band >= 0.004) {
              float f1 = 1.0 / uFres.w, f2 = f1 / 1.37;
              lace = max(texAniso(tFoam, vW.xz * f1 + vec2(uTime * 0.012, 0.0), wdx * f1, wdy * f1).a, texAniso(tFoam, vW.xz * f2 + vec2(0.31, -uTime * 0.009), wdx * f2, wdy * f2).a);
            }
            foam = clamp(max(foam * 0.85, lace * near * band), 0.0, 1.0);
          }
        }
        col = mix(col, uFoam, foam * 0.92);
        col *= uLight;
        // body → displayed values (the sky reflection, glints and fog all work in output space, like the dome)
        vec3 body = col;
        #ifdef TONE_MAPPING
          body = toneMapping(body);
        #endif
        body = linearToOutputTexel(vec4(body, 1.0)).rgb;
        // surface normal: the vertex swell + the water art as small ripples (smoothed out with distance, as the waves
        // average out: far water mirrors the sky right at the horizon instead of sparkling higher-up blue)
        float rk = 0.16 * (1.0 - smoothstep(25.0, 140.0, camDist));
        float ca = cos(vW.x * 0.21 + uTime * 1.1), cb = cos(vW.z * 0.17 - uTime * 0.9), cc = cos((vW.x + vW.z) * 0.5 + uTime * 2.0);
        vec3 N = normalize(vec3(-(0.0126 * ca + 0.0125 * cc) + (t1.g - t2.g) * rk, 1.0, -(0.0085 * cb + 0.0125 * cc) + (t2.b - t1.r) * rk));
        vec3 V = (cameraPosition - vW) / camDist;
        // fresnel, capped near the eye (the water stays water-coloured underfoot) but free toward the horizon, where the
        // sea mirrors the haze: distance compresses into the last few pixel rows there, so this, not the fog, makes the
        // sea meet the sky without a line. (1 − n·v)^5 by squaring
        float fv = 1.0 - max(dot(N, V), 0.0), fv2 = fv * fv;
        float F = min(0.02 + 0.98 * fv2 * fv2 * fv, mix(uFres.x, 0.97, smoothstep(20.0, 140.0, camDist))) * (1.0 - foam);
        // (R is unit length: the reflection of unit vectors, its y mirrored up)
        vec3 R = reflect(-V, N); R.y = abs(R.y);
        vec3 c = mix(body, atmoSky(R), F);
        // sun / moon glint: the tight reflection (art: exponent 220) plus a wider path under it that only the sparkles
        // of the water art pick up; soft-clamped into what is left below white, so a low sun lays a sparkling path,
        // never a white wash. Fades before the far-plane cut. Only where it can show: r^(0.3 · exponent) stays under
        // 2^-20 for r below exp2(-66.7 / exponent) (≈ 0.81 at 220), and both powers share one log2
        float gk = uFres.y * (1.0 - foam) * (1.0 - smoothstep(170.0, 290.0, camDist));
        vec3 g = vec3(0.0);
        if (gk > 0.0) {
          float gMin = exp2(-66.7 / uFres.z), rs = dot(R, uSunVis), rm = dot(R, uMoonVis);
          float spk = smoothstep(0.42, 0.75, t1.g * t2.g * 1.25);
          if (rs > gMin && uSunGlint != vec3(0.0)) { float l = log2(rs); g += uSunGlint * (exp2(l * uFres.z) * 0.8 + exp2(l * uFres.z * 0.3) * spk * 0.6); }
          if (rm > gMin && uMoonGlint != vec3(0.0)) { float l = log2(rm); g += uMoonGlint * (exp2(l * uFres.z) * 0.8 + exp2(l * uFres.z * 0.3) * spk * 0.55) * 0.8; }
          g *= gk;
        }
        c += (1.0 - exp(-g)) * max(1.0 - c, 0.0) * 0.86;
        // wading ripples: expanding rings at Pip's steps (uRip: x, z, start time, strength)
        float rip = 0.0;
        if (uRipCount > 0.5) for (int i = 0; i < ${TA.ripples}; i++) {
          vec4 r = uRip[i];
          float age = uTime - r.z;
          if (age < 0.0 || age > uRipK.x) continue;
          float rad = 0.18 + age * uRipK.y, d = length(vW.xz - r.xy);
          rip += (1.0 - smoothstep(0.0, 0.05 + age * 0.05, abs(d - rad))) * (1.0 - age / uRipK.x) * r.w;
        }
        c = mix(c, vec3(1.0), clamp(rip, 0.0, 1.0) * 0.6);
        // transparency follows the view path through the water, not the vertical depth: at grazing angles over a drop-off
        // the ray would otherwise see past the sea floor (deep chunks are not built) and a chunk outline showed through
        float path = depth / max(V.y, 0.12);
        float alpha = mix(0.58, 1.0, smoothstep(0.0, 2.6, path));
        // clear water over a chest on the bed: asked where this line of sight comes to its depth, so the patch lies on it from every side
        if (uClear.w > 0.0) alpha = mix(alpha, ${CLEAR_WATER.toFixed(2)}, 1.0 - smoothstep(uClear.w * 0.35, uClear.w, length(vW.xz - V.xz * (uClear.z / max(V.y, 0.12)) - uClear.xy)));
        alpha = max(max(alpha, foam), max(F * 1.2, rip * 0.7));
        gl_FragColor = vec4(c, alpha);
        #include <fog_fragment>
      }`,
  });
  return { mat, uniforms, height, clones };
}
/** S-087b: the ground and the water of a land in palette P, a triangle each, for a warm-up that wants their programs (js/land-ahead.js) → { objs, own: what to dispose } */
export function groundStandIns(P) {
  const W = { palette: P, size: 1, half: 0.5 }, w = waterMaterial(W, true), ground = new THREE.BufferGeometry(), sea = new THREE.BufferGeometry(), at = (n) => new THREE.BufferAttribute(new Float32Array(3 * n), n);
  for (const [k, n] of [['position', 3], ['normal', 3], ['splatA', 4], ['splatB', 4]]) ground.setAttribute(k, at(n));
  sea.setAttribute('position', at(3));
  const objs = [new THREE.Mesh(ground, terrainMaterial(W, true)), new THREE.Mesh(sea, w.mat)];
  objs[0].receiveShadow = true;
  return { objs, own: [ground, sea, objs[0].material, w.mat, ...w.clones] };
}

/** the sea / river surface of W added to `scene` (named 'water': atmo.js finds it by name) → { mesh, material,
 *  dispose() }. dispose() (S-019) removes the mesh and frees its water geometry, its material, the height texture made
 *  from W, the texture clones its uniforms hold and its water-art listener (the shared water, foam and noise textures stay) */
export function buildWater(W, scene) {
  const { mat, uniforms, height, clones } = waterMaterial(W);
  // ±500 m at home (±(size / 2 + 300) m in a larger realm): the far plane (TUNE.atmo.far) clips the rest, the dome's
  // far-sea band continues it. The old 10 m lattice over the island and 30 m of sea around it, then cells growing out
  const side = Math.max(1000, W.size + 600);
  const geo = waterGeometry(side, W.size / 2 + 30);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  mesh.name = 'water';
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  scene.add(mesh);
  // the water art may arrive later (deferred water_hd, the deferred fx_foam lace): keep the slots current (uniforms
  // only: the same program)
  const offTex = Assets.onTex((key, tex) => {
    if (key === 'fx_foam') {
      if (tex && !tex.userData.fallback) { uniforms.tFoam.value = tex; uniforms.uHasFoam.value = 1; try { if (G.renderer) G.renderer.initTexture(tex); } catch (e) { /* uploads on first use */ } }
      return;
    }
    if (key !== 'water_hd' && key !== 'water') return;
    const t = (uniforms.tWater.value = Assets.tex('water'));
    try { if (G.renderer && !t.userData.fallback) G.renderer.initTexture(t); } catch (e) { /* uploads on first use */ }
  });
  return {
    mesh, material: mat,
    dispose() {
      offTex();
      if (mesh.parent) mesh.parent.remove(mesh);
      geo.dispose();
      for (const t of clones) t.dispose();
      height.dispose();
      mat.dispose();
    },
  };
}

// ---------------------------------------------------------------- minimap image
const LAYER_COL = [[140, 207, 99], [86, 146, 72], [169, 218, 120], [241, 219, 162], [238, 245, 251], [196, 147, 93], [163, 158, 152]];
/** a house's rooms on the minimap: floors and walls in the map card's colours, not water (its floor is at 0 m) */
function drawHouse(x, W) {
  const T = W.dungeon.tiles;
  for (let t = 0; t < T.cls.length; t++) {
    if (T.lv[t] < 0) continue;
    x.fillStyle = T.cls[t] === WALL ? MAP_WALL : MAP_ROOM;
    x.fillRect((t % T.w) * TILE, Math.floor(t / T.w) * TILE, TILE, TILE);
  }
}
/** S-059: a dungeon's on the same ground: the rooms the map card draws (js/dungeon-puzzle.js mapModel: those visited, all of them
 *  with the map), from its save entry D. js/dungeon-mod.js calls it again whenever they change */
export function drawRooms(canvas, W, D) {
  const x = canvas.getContext('2d'), M = mapModel(W.dungeon, W.half, D), box = (cx, cz, r) => x.fillRect(cx - r + W.half, cz - r + W.half, 2 * r, 2 * r);
  x.clearRect(0, 0, canvas.width, canvas.height);
  x.fillStyle = '#8a6244';
  for (const [cx, cz] of M.walls) box(cx, cz, 1);
  x.fillStyle = '#fff3d6';
  for (const R of M.rooms) for (const [cx, cz] of R.cells) box(cx, cz, 1);
  for (const d of M.doors) { x.fillStyle = d.colour === MAP_DOOR_PLAIN ? '#fff3d6' : d.colour; box(d.x, d.z, 1); }
}
export function buildMapCanvas(W) {
  const { size, half, n } = W;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  if (W.dungeon) { if (W.R && W.R.kind === 'interior') drawHouse(x, W); return c; }   // (a dungeon's: drawRooms)
  const img = x.createImageData(size, size);
  const d = img.data, H = W.H, SA = W.splatA, SB = W.splatB, [C0, C1, C2, C3, C4, C5, C6] = mapColours(W.palette) || LAYER_COL;
  // the cells inside a bridge's box (a metre of margin): bridgeAt is asked only there (it is null everywhere else)
  let cand = null;
  if (Array.isArray(W.bridges)) {
    cand = new Uint8Array(size * size);
    for (const B of W.bridges) {
      const m = B.w / 2 + 1, i0 = Math.floor(Math.min(B.ax, B.bx) - m + half), i1 = Math.ceil(Math.max(B.ax, B.bx) + m + half);
      const j0 = Math.floor(Math.min(B.az, B.bz) - m + half), j1 = Math.ceil(Math.max(B.az, B.bz) + m + half);
      if (![i0, i1, j0, j1].every(Number.isFinite)) { cand = null; break; }
      for (let j = Math.max(0, j0); j <= Math.min(size - 1, j1); j++) cand.fill(1, j * size + Math.max(0, i0), j * size + Math.min(size - 1, i1) + 1);
    }
  }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const k = j * n + i, o = (j * size + i) * 4;
    const h = H[k];
    let r = 0, g = 0, b = 0;
    if (h < 0.05) {
      const t = smoothstep(0, 4, -h);
      r = 120 - 70 * t; g = 214 - 60 * t; b = 222 - 20 * t;
      if (h > -0.35) { r = 190; g = 236; b = 236; }
    } else {
      // the 7 splat weights in layer order (no per-pixel array; the same sums in the same order)
      const k4 = k * 4, w0 = SA[k4], w1 = SA[k4 + 1], w2 = SA[k4 + 2], w3 = SA[k4 + 3], w4 = SB[k4], w5 = SB[k4 + 1], w6 = SB[k4 + 2];
      r = 0 + C0[0] * w0 + C1[0] * w1 + C2[0] * w2 + C3[0] * w3 + C4[0] * w4 + C5[0] * w5 + C6[0] * w6;
      g = 0 + C0[1] * w0 + C1[1] * w1 + C2[1] * w2 + C3[1] * w3 + C4[1] * w4 + C5[1] * w5 + C6[1] * w6;
      b = 0 + C0[2] * w0 + C1[2] * w1 + C2[2] * w2 + C3[2] * w3 + C4[2] * w4 + C5[2] * w5 + C6[2] * w6;
      const s = 0 + w0 + w1 + w2 + w3 + w4 + w5 + w6;
      r /= s || 1; g /= s || 1; b /= s || 1;
      // hillshade
      const hl = H[k - 1] ?? h, hu = H[k - n] ?? h;
      const sh = clamp(1 + (hl - h) * 0.25 + (hu - h) * 0.25, 0.7, 1.25);
      const alt = 1 + Math.min(h, 20) * 0.006;
      r *= sh * alt; g *= sh * alt; b *= sh * alt;
    }
    if ((!cand || cand[j * size + i]) && W.bridgeAt(i - half, j - half) !== null) { r = 170; g = 120; b = 70; }
    d[o] = clamp(r, 0, 255); d[o + 1] = clamp(g, 0, 255); d[o + 2] = clamp(b, 0, 255); d[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  // trees & features
  for (const p of W.props) {
    if (p.removed) continue;
    const px = p.x + half, pz = p.z + half;
    if (p.type.startsWith('tree')) { x.fillStyle = p.type === 'tree_snow' ? 'rgba(70,110,90,0.7)' : 'rgba(40,95,45,0.55)'; x.beginPath(); x.arc(px, pz, 1.6, 0, Math.PI * 2); x.fill(); }
    else if (p.type === 'boulder' || p.type === 'rock') { x.fillStyle = 'rgba(110,100,95,0.6)'; x.fillRect(px - 1, pz - 1, 2, 2); }
  }
  for (const h of W.houses) { x.fillStyle = h.type === 'house_a' ? '#d8604a' : '#5a78b8'; x.fillRect(h.x + half - 2.5, h.z + half - 2.5, 5, 5); }
  if (W.shop) { x.fillStyle = '#e08a3a'; x.fillRect(W.shop.x + half - 2.5, W.shop.z + half - 2.5, 5, 5); }
  return c;
}
