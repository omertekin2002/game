// Sky layer, fog, lights and shadows (WP8: art §5, §7; arch §9.2-4/5; RULINGS "sky is its own layer behind the world").
// - Sky layer: every sky object writes depth 1 (gl_Position.z = w) and is drawn first / without depth writes, so the world
//   (camera far = TUNE.atmo.far) always covers it. The dome is an output-space gradient (top, horizon, haze band, far sea
//   below the horizon, sun / moon glow) + the `stars` texture at night. The painted sun, moon, cumulus + cirrus clouds,
//   horizon isles and the sky isle are packed into one canvas atlas and drawn in ONE call (SkySprites). In that call too: the
//   lit windows of the horizon isles by night (S-064) and Mote's light on the sky isle (S-011b); js/sky-home.js holds the isles'
//   bearings and decides what shows.
// - Fog: three's fog chunks are replaced once at import (installFog): radial distance; the fog colour is the dome colour
//   in the fragment's own direction (atmoSky, the same function the dome draws), so fogged geometry melts into the sky
//   with no seam; a region tint at mid distance; landmark caps by position (atmoCap cylinders, filled by wp8-atmo
//   from W.greatTree / W.landmarks) and per material (`material.defines.FOG_CAP`, see fogCap). A material without the
//   shared uniforms falls back to scene.fog.color (the horizon colour).
// - Lights: day/night keys, sun / moon arcs (the visible sun sets into the horizon, the light stays ≥ lightMinEl),
//   a forward-shifted shadow box with light-space texel snapping, pooled lamp lights, Pip's night light.
import * as THREE from 'three';
import { G } from './core.js';
import { U } from './toon.js';
import { clamp, lerp, smoothstep, TAU } from './util.js';
import { atmo as TA } from './tune.js';
import { Assets } from './assets.js';
import { settings } from './settings.js';
import { CLOUD, KEYS, MOTE_LIGHT, SKY_HOME, SKY_TABLES, WATER as HOME_WATER, cardState, moteLightOn, motePos, windowAlpha } from './sky-home.js';
import { PALETTES, cloudFrom, skyFrom, waterOf } from './realms/palettes.js';
export { dayIndex } from './sky-home.js';

// the shipped home sky rows (KEYS), cloud tints (CLOUD) and deep-water colour live in js/sky-keys.js (no imports: the realm
// palettes, js/realms/palettes.js, build on them under `bun test` and in the world worker); js/sky-home.js and this file
// re-export them unchanged. A realm's own rows come from its W.palette (S-027: Sky.onWorld)
export { KEYS, CLOUD };
export const WATER_DEEP = new THREE.Color(HOME_WATER.deep);

const _a = new THREE.Color(), _b = new THREE.Color(), _c = new THREE.Color(), _d = new THREE.Color();
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3();
function mixHex(h1, h2, t, out) { _a.setHex(h1); _b.setHex(h2); return out.copy(_a).lerp(_b, t); }
function keyAt(table, h, out) {
  let i = 0;
  while (i < table.length - 2 && h > table[i + 1][0]) i++;
  const A = table[i], B = table[i + 1];
  return mixHex(A[1], B[1], smoothstep(A[0], B[0], h), out);
}

export function nightAmount(h) {
  if (h >= 7.2 && h <= 17.4) return 0;
  if (h > 17.4 && h < 19.8) return smoothstep(17.4, 19.8, h);
  if (h >= 4.6 && h < 7.2) return 1 - smoothstep(4.6, 7.2, h);
  return 1;
}

// sun / moon arcs east → south → west (f 0..1 over their 12 h); elK(el) maps the arc's elevation (rad); el0 / el1 the arc's
// low / high elevation (the moon rides lower than the sun, TUNE.atmo.moonEl, so at eye level it sits in view)
function arcDir(f, out, elK, el0 = 0.62, el1 = 1.05) {
  const az = lerp(1.25, -1.25, f) + 0.25, el = lerp(el0, el1, Math.sin(f * Math.PI));
  const e = elK(el);
  return out.set(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e) * 0.8 + 0.35).normalize();
}
const sunKAt = (h) => smoothstep(5.3, 7.5, h) * (1 - smoothstep(16.0, 18.5, h));
/** the sun light's direction (toward the sun) at a daytime hour, as Sky.update sets `sunDir` (wp8-atmo bakes the woods
 *  light shafts' tilt from it) */
export function sunLightDir(h, out = new THREE.Vector3()) {
  const fd = clamp((h - 6) / 12, 0, 1), k = sunKAt(h);
  arcDir(fd, out, (el) => lerp(-0.1, el, k));
  const visEl = Math.asin(clamp(out.y, -1, 1));
  return arcDir(fd, out, () => Math.max(visEl, TA.lightMinEl));
}

// ---------------------------------------------------------------- colour: linear working → displayed (output) space
const srgb = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const rrt = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
/** what the renderer shows for a linear colour (its ACES tone mapping + sRGB), so the output-space sky matches the
 *  world's look; `out` gets displayed 0..1 values (NOT linear) */
export function displayed(c, out) {
  const r = G.renderer, aces = !r || r.toneMapping === THREE.ACESFilmicToneMapping;
  let R = c.r, Gc = c.g, B = c.b;
  if (aces) {
    const k = (r ? r.toneMappingExposure : 1.08) / 0.6;
    R *= k; Gc *= k; B *= k;
    const i0 = rrt(0.59719 * R + 0.35458 * Gc + 0.04823 * B), i1 = rrt(0.076 * R + 0.90834 * Gc + 0.01566 * B), i2 = rrt(0.0284 * R + 0.13383 * Gc + 0.83777 * B);
    R = 1.60475 * i0 - 0.53108 * i1 - 0.07367 * i2; Gc = -0.10208 * i0 + 1.10813 * i1 - 0.00605 * i2; B = -0.00327 * i0 - 0.07276 * i1 + 1.07602 * i2;
  }
  out.r = srgb(clamp(R, 0, 1)); out.g = srgb(clamp(Gc, 0, 1)); out.b = srgb(clamp(B, 0, 1));
  return out;
}

// ---------------------------------------------------------------- fog chunks (installed once, before any compile)
// Shared uniforms are plain { elements } objects: UniformsUtils.clone keeps non-three objects by reference, so every
// material (built-in libs, merged ShaderMaterials) reads the same two matrices that Sky.update fills each frame.
//  atmoSkyA: col0 top.rgb + on-flag | col1 horizon.rgb + haze k | col2 haze.rgb + tint k | col3 far sea.rgb + cap fade start
//  atmoSkyB: col0 tint.rgb + cap fade end | col1 visible sun dir + the lowest landmark cap (wp8-atmo) | col2 sun glow.rgb
//  (displayed) | col3 moon dir + glow k
//  atmoCapA / atmoCapB: 8 landmark fog-cap cylinders, one per column: x, z, radius (whole metres) + cap (fraction), y0
//  (world y the cap starts at, so the ground and the sea around a landmark fog as usual); radius 0 = unused slot
export const ATMO = { A: { elements: new Float32Array(16) }, B: { elements: new Float32Array(16) }, CA: { elements: new Float32Array(16) }, CB: { elements: new Float32Array(16) } };
export const ATMO_GLSL = /* glsl */`
#ifndef ATMO_SKY
#define ATMO_SKY
uniform mat4 atmoSkyA; uniform mat4 atmoSkyB;
vec3 atmoSky( vec3 d ) {
  float y = d.y;
  vec3 c = mix( atmoSkyA[1].rgb, atmoSkyA[0].rgb, smoothstep( -0.09, 0.82, y ) );
  c = mix( c, atmoSkyA[2].rgb, exp( -abs( y ) * 14.0 ) * atmoSkyA[1].w );
  c = mix( c, atmoSkyA[3].rgb, 1.0 - smoothstep( -0.06, 0.0, y ) );
  // sun glow s^14 · 0.32 + s^4 · 0.10 and the moon halo m^32 by squaring, not pow (this runs for every fogged fragment)
  float s = max( dot( d, atmoSkyB[1].xyz ), 0.0 ), s2 = s * s, s4 = s2 * s2;
  c += atmoSkyB[2].rgb * ( s4 * s4 * s4 * s2 * 0.32 + s4 * 0.10 );
  if ( atmoSkyB[3].w > 0.0 ) {
    float m = max( dot( d, atmoSkyB[3].xyz ), 0.0 ), m2 = m * m, m4 = m2 * m2, m8 = m4 * m4, m16 = m8 * m8;
    c += vec3( 0.55, 0.64, 0.95 ) * m16 * m16 * atmoSkyB[3].w;
  }
  return c;
}
#endif`;
function installFog() {
  const C = THREE.ShaderChunk;
  if (C.__wp8fog) return;
  C.__wp8fog = true;
  // vFogSky: the dome colour in the vertex's direction (rgb) and 1 when it was taken there (a). A vertex nearer than
  // fogNear (fog 0: its colour is never seen) or a material defining ATMO_FOG_PIXEL (the water: far cells tens of metres
  // wide) leaves a 0, and every fragment of a triangle with such a vertex (a < 1) takes atmoSky itself
  C.fog_pars_vertex = `#ifdef USE_FOG
	varying float vFogDepth;
	varying vec3 vFogDir;
	varying vec4 vFogSky;
	#ifndef FOG_EXP2
		uniform float fogNear;
	#endif
	${ATMO_GLSL}
#endif`;
  // radial distance (planar depth made fog swim at the edges of a 100° view) + the world direction for the colour
  C.fog_vertex = `#ifdef USE_FOG
	vFogDir = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;
	vFogDepth = length( mvPosition.xyz );
	vFogSky = vec4( 0.0 );
	#ifndef ATMO_FOG_PIXEL
		#ifdef FOG_EXP2
			if ( atmoSkyA[0].w > 0.5 ) vFogSky = vec4( atmoSky( normalize( vFogDir ) ), 1.0 );
		#else
			if ( atmoSkyA[0].w > 0.5 && vFogDepth > min( 5.0, fogNear ) ) vFogSky = vec4( atmoSky( normalize( vFogDir ) ), 1.0 );
		#endif
	#endif
#endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	varying vec3 vFogDir;
	varying vec4 vFogSky;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
	${ATMO_GLSL}
	uniform mat4 atmoCapA; uniform mat4 atmoCapB;
	// landmark cylinder (x, z, r + cap, y0) → the fog cap at the world point wp (1 = no cap), soft at its edges
	float atmoCapOf( vec4 c, vec3 wp ) {
		float r = floor( c.z );
		vec2 d = wp.xz - c.xy;
		float d2 = dot( d, d );
		if ( r < 0.5 || d2 > r * r ) return 1.0;     // unused slot / outside: the cheap common case
		float k = ( 1.0 - smoothstep( r - 1.5, r, sqrt( d2 ) ) ) * smoothstep( c.w - 0.5, c.w + 1.0, wp.y );
		return mix( 1.0, fract( c.z ), k );
	}
#endif`;
  C.fog_fragment = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	bool atmoOn = atmoSkyA[0].w > 0.5;
	// A thin layer of coloured air between scenery planes. Keep the ground at Pip's
	// feet clear and the same horizon, including the landmark caps below.
	#ifndef FOG_EXP2
		if ( atmoOn && fogFar > 100.0 ) {
			float air = max( vFogDepth - 5.0, 0.0 );
			fogFactor += ( 1.0 - fogFactor ) * 0.52 * air / ( air + 0.32 * fogFar );
		}
	#endif
	#ifdef FOG_CAP
		fogFactor = min( fogFactor, atmoOn ? max( float( FOG_CAP ), smoothstep( atmoSkyA[3].w, atmoSkyB[0].w, vFogDepth ) ) : float( FOG_CAP ) );
	#endif
	// landmark fog caps by position (the Great Tree, W.landmarks): readable across the island, released into the fog
	// before the far plane cuts them. A fog factor at or below the lowest cap (atmoSkyB[1].w) can never be capped
	if ( atmoOn && atmoCapA[0].z > 0.5 && fogFactor > atmoSkyB[1].w ) {
		vec3 wp = cameraPosition + vFogDir;
		float cap = min( min( min( atmoCapOf( atmoCapA[0], wp ), atmoCapOf( atmoCapA[1], wp ) ), min( atmoCapOf( atmoCapA[2], wp ), atmoCapOf( atmoCapA[3], wp ) ) ),
			min( min( atmoCapOf( atmoCapB[0], wp ), atmoCapOf( atmoCapB[1], wp ) ), min( atmoCapOf( atmoCapB[2], wp ), atmoCapOf( atmoCapB[3], wp ) ) ) );
		fogFactor = min( fogFactor, max( cap, smoothstep( atmoSkyA[3].w, atmoSkyB[0].w, vFogDepth ) ) );
	}
	vec3 fogC = fogColor;
	// (a fog factor under 0.002 shows at most half a step of 255: the fallback colour there)
	if ( atmoOn && fogFactor > 0.002 ) {
		// the dome colour taken per vertex (fog_vertex: on terrain cells ≤ 4 m and props < 1/255 off the per-fragment
		// value), per fragment where a vertex did not take it
		vec3 fogSky = vFogSky.rgb;
		if ( vFogSky.a < 0.999 ) fogSky = atmoSky( normalize( vFogDir ) );
		fogC = mix( fogSky, atmoSkyB[0].rgb, atmoSkyA[2].w * ( 1.0 - fogFactor ) );
		fogC *= mix( vec3(0.79, 0.85, 1.02), vec3(1.0), fogFactor );
	}
	// the last line keeps three's own mix text (fogColor here is a block-local colour shadowing the uniform), so per-material
	// patches that rewrite that call (WP9 capFog caps its factor) still apply; never quote that text in a comment above
	{ vec3 fogColor = fogC; gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor ); }
#endif`;
  const add = (u) => { u.atmoSkyA = { value: ATMO.A }; u.atmoSkyB = { value: ATMO.B }; u.atmoCapA = { value: ATMO.CA }; u.atmoCapB = { value: ATMO.CB }; };
  add(THREE.UniformsLib.fog);
  for (const k in THREE.ShaderLib) { const L = THREE.ShaderLib[k]; if (L && L.uniforms && L.uniforms.fogColor) add(L.uniforms); }
}
// ?atmofog=0 keeps three's own fog chunks (attribution: boot / compile cost of the dome-coloured fog)
if (!(typeof location !== 'undefined' && /[?&]atmofog=0\b/.test(location.search))) installFog();

/** cap the fog factor of an object's own materials (landmarks stay readable across the island; the cap releases near the
 *  far plane, TUNE.atmo.capFade). Materials shared with anything outside `obj` (and ShaderMaterials, whose shared
 *  uniforms a clone would break) are left alone. cap null removes it. → number of materials changed */
export function fogCap(obj, cap, scene = G.scene) {
  if (!obj) return 0;
  const inside = new Set(), outside = new Set();
  obj.traverse((o) => { for (const m of [].concat(o.material || [])) if (m) inside.add(m); });
  if (scene) scene.traverse((o) => { if (!o.material) return; let p = o; while (p && p !== obj) p = p.parent; if (p !== obj) for (const m of [].concat(o.material)) outside.add(m); });
  const v = cap == null ? null : (+cap).toFixed(3);
  let n = 0;
  for (const m of inside) {
    if (outside.has(m) || m.isShaderMaterial || m.fog === false) continue;
    const cur = m.defines && m.defines.FOG_CAP;
    if ((cur ?? null) === v) continue;
    m.defines = m.defines || {};
    if (v == null) delete m.defines.FOG_CAP; else m.defines.FOG_CAP = v;
    m.needsUpdate = true;
    n++;
  }
  return n;
}

// ---------------------------------------------------------------- sky sprites (one atlas, one draw)
// horizon_window: the glow of a lit window (S-064); mote_light: the small glow on the sky isle (S-011b), always drawn here (a
// paler light than a window's, so it has its own cell)
const SPRITE_KEYS = ['sun', 'moon', 'cloud_a', 'cloud_b', 'cloud_c', 'cloud_d', 'cloud_e', 'cloud_f', ...SKY_HOME.cards.map((c) => c.key), 'horizon_home', 'sky_isle', 'horizon_window', 'mote_light'];
/** the deferred sky art (assets/manifest.js deferred: true): the sprites with a file, and the star field */
const SKY_ART = ['stars', ...SPRITE_KEYS.filter((k) => k !== 'mote_light')];
/** the sky isle's card: one, far in the north-east, hazy (art §4.7); aspect: its painting's, for a sky without it */
export const SKY_ISLE = { az: 2.3, R: 900, y: 135, w: 92, aspect: 1 };
export const KIND = { sun: 0, moon: 1, cloud: 2, cirrus: 3, isle: 4, skyIsle: 5, moteLight: 6, window: 7 };
// bound until Sky.upload(renderer) swaps the real textures in (after the title: they stay out of the boot-to-title time)
const EMPTY = (() => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; })();
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

/** procedural stand-ins for missing billboards (clouds: soft puff clusters; sun: rayed disc; moon: crescent; the
 *  sky-isle glow: a radial gradient, white core → MOTE_LIGHT.tint → transparent; a window: SKY_HOME.tint → transparent) */
function drawFallback(x, k, X, Y, w, h) {
  x.save();
  if (k.startsWith('cloud')) {
    const r = rng(k.charCodeAt(6) * 977), n = k === 'cloud_e' ? 9 : 7;
    for (let i = 0; i < n; i++) {
      const cx = X + w * (0.14 + 0.72 * (i / (n - 1))) + (r() - 0.5) * w * 0.06;
      const rad = (k === 'cloud_e' ? h * 0.32 : h * (0.26 + 0.2 * Math.sin((i / (n - 1)) * Math.PI))) * (0.85 + r() * 0.3);
      const cy = Y + h * (k === 'cloud_e' ? 0.5 : 0.92) - rad * (k === 'cloud_e' ? 0.2 : 0.95);
      const g = x.createRadialGradient(cx, cy - rad * 0.25, rad * 0.1, cx, cy, rad);
      g.addColorStop(0, 'rgba(255,253,248,1)'); g.addColorStop(0.7, 'rgba(250,240,240,0.95)'); g.addColorStop(1, 'rgba(240,230,240,0)');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, TAU); x.fill();
    }
  } else if (k === 'sun') {
    const cx = X + w / 2, cy = Y + h / 2, R = w * 0.3;
    x.fillStyle = '#ffc24a';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; x.beginPath(); x.moveTo(cx + Math.cos(a - 0.12) * R, cy + Math.sin(a - 0.12) * R); x.lineTo(cx + Math.cos(a) * R * 1.55, cy + Math.sin(a) * R * 1.55); x.lineTo(cx + Math.cos(a + 0.12) * R, cy + Math.sin(a + 0.12) * R); x.fill(); }
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, '#fffbe0'); g.addColorStop(0.8, '#ffd560'); g.addColorStop(1, '#f5b830');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.fill();
  } else if (k === 'moon') {
    const cx = X + w / 2, cy = Y + h / 2, R = w * 0.38;
    x.fillStyle = '#fff6dc'; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.fill();
    x.globalCompositeOperation = 'destination-out';
    x.beginPath(); x.arc(cx + R * 0.55, cy - R * 0.1, R * 0.92, 0, TAU); x.fill();
  } else if (k === 'mote_light' || k === 'horizon_window') {
    const mote = k === 'mote_light', cx = X + w / 2, cy = Y + h / 2, R = Math.min(w, h) / 2;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, R), c = parseInt((mote ? MOTE_LIGHT : SKY_HOME).tint.slice(1), 16);
    const t = (a) => 'rgba(' + (c >> 16) + ',' + ((c >> 8) & 255) + ',' + (c & 255) + ',' + a + ')';
    if (mote) { g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,1)'); g.addColorStop(0.42, t(0.75)); } else g.addColorStop(0, t(1));
    g.addColorStop(1, t(0));
    x.fillStyle = g; x.fillRect(X, Y, w, h);
  }
  x.restore();
}

export function buildSkyAtlas() {
  const items = SPRITE_KEYS.map((k) => {
    const t = Assets.billboards[k], im = t && t.image, ok = !!(im && im.width > 0 && im.height > 0);
    // source widths sized to their largest on-screen size at 1080p (isles ≤ 280 px, the sky isle ≤ 120 px), so the
    // whole atlas packs into 2048 × 1024 (half the upload of a 2048² sheet)
    const maxW = k === 'horizon_window' || k === 'mote_light' ? 64 : k === 'sun' || k === 'moon' || k === 'sky_isle' ? 256 : k === 'horizon_home' ? 368 : k.startsWith('horizon_isle') ? 448 : 512;   // (S-091: home from afar a little smaller, or the sheet would be 2048²)
    let w = maxW, h = k === 'cloud_e' ? 128 : k === 'cloud_d' ? 448 : k.startsWith('cloud') ? 256 : maxW;
    if (ok) { const s = Math.min(1, maxW / im.width); w = Math.round(im.width * s); h = Math.round(im.height * s); }
    const draw = ok || !k.startsWith('horizon_isle') && k !== 'horizon_home' && k !== 'sky_isle';   // no stand-in for the painted isles
    return { k, im: ok ? im : null, w, h, ok, draw };
  });
  // first-fit shelf packing into a 2048-wide canvas, tallest first (8 px gutters so mip levels never bleed between cells); a
  // small one goes into the space under a shorter one on its shelf first (S-064: with six isles the sheet would be 2048² otherwise)
  const W = 2048, P = 8, order = items.filter((i) => i.draw).sort((a, b) => b.h - a.h || b.w - a.w), shelves = [], gaps = [];
  for (const it of order) {
    const gap = gaps.find((q) => it.w <= q.w && it.h <= q.h);
    if (gap) { it.x = gap.x; it.y = gap.y; gap.y += it.h + P; gap.h -= it.h + P; continue; }
    let sh = shelves.find((q) => q.x + it.w <= W && it.h <= q.h);
    if (!sh) { const l = shelves[shelves.length - 1]; shelves.push((sh = { x: 0, y: l ? l.y + l.h + P : 0, h: it.h })); }
    it.x = sh.x; it.y = sh.y; sh.x += it.w + P;
    gaps.push({ x: it.x, y: it.y + it.h + P, w: it.w, h: sh.h - it.h - P });
  }
  const last = shelves[shelves.length - 1];
  let H = 64;
  while (last && H < last.y + last.h) H *= 2;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const cx = cv.getContext('2d');
  const cells = {};
  for (const it of items) {
    if (!it.draw) { cells[it.k] = null; continue; }
    try { if (it.im) cx.drawImage(it.im, it.x, it.y, it.w, it.h); else drawFallback(cx, it.k, it.x, it.y, it.w, it.h); }
    catch (e) { drawFallback(cx, it.k, it.x, it.y, it.w, it.h); }
    cells[it.k] = { u0: it.x / W, v0: 1 - (it.y + it.h) / H, u1: (it.x + it.w) / W, v1: 1 - it.y / H, aspect: it.h / it.w, art: it.ok };
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;     // displayed values: the sky layer works in output space
  tex.premultiplyAlpha = true;             // premultiplied mips (no dark fringes) + one blend mode for normal and additive
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return { tex, cells, size: [W, H] };
}

const SPRITE_VS = /* glsl */`
  ${ATMO_GLSL}
  uniform float uTime, uCamY, uPeaksAz, uMoonRot, uSkyR;
  uniform vec3 uSunVis, uMoonVis;
  uniform vec4 uSunCol, uMoonCol, uCloudCol, uIsleCol, uWinCol;
  uniform vec2 uSunMoonW;
  uniform vec4 uMote;   // Mote's light: x, y on the sky-isle card (m from its bottom centre along right / up), alpha
  attribute vec2 corner; attribute vec4 a0; attribute vec4 a1; attribute vec4 a2; attribute vec2 a3;
  varying vec2 vUv; varying vec4 vTint; varying vec3 vHaze; varying float vHazeK; varying vec3 vDir; varying float vClip; varying float vAdd;
  void main() {
    float kind = a1.z, w = a1.x, h = a1.y, R = a0.y;
    vec3 dir, right, up, p;
    vec2 cn = corner;
    if ( kind < 1.5 ) {
      dir = kind < 0.5 ? uSunVis : uMoonVis;
      w = kind < 0.5 ? uSunMoonW.x : uSunMoonW.y; h = w; R = uSkyR;
      right = normalize( vec3( -dir.z, 0.0, dir.x ) + vec3( 1e-4, 0.0, 0.0 ) );
      up = normalize( cross( right, dir ) );
      float r = kind < 0.5 ? 0.0 : uMoonRot, cs = cos( r ), sn = sin( r );
      cn = vec2( cs * corner.x - sn * corner.y, sn * corner.x + cs * corner.y );
      p = dir * R + right * cn.x * 0.5 * w + up * cn.y * 0.5 * h;
      vClip = 0.0;
    } else {
      float az = a0.x + uTime * a0.w;
      float da = abs( atan( sin( az - uPeaksAz ), cos( az - uPeaksAz ) ) );
      float pk = kind < 2.5 ? 1.0 - smoothstep( 0.35, 0.95, da ) : 0.0;   // cumulus over the peaks: bigger, higher
      w *= 1.0 + 0.25 * pk; h *= 1.0 + 0.25 * pk;
      // These distant clouds drift much less than the nearby islets on a
      // climb. Let their painted bases stay clear of the horizon clip.
      float lift = kind < 3.5 ? min( uCamY, 14.0 ) : uCamY;
      vec3 base = vec3( sin( az ) * R, a0.z + 30.0 * pk - lift, cos( az ) * R );
      dir = normalize( base );
      right = vec3( -cos( az ), 0.0, sin( az ) );
      up = vec3( 0.0, 1.0, 0.0 );
      p = base + right * corner.x * 0.5 * w * a3.y + up * ( corner.y * 0.5 + 0.5 ) * h;
      // Mote's light: centred on its point of the sky-isle card (same az / R / y as the isle; geometry stays static)
      if ( kind > 5.5 ) p = base + right * ( uMote.x + corner.x * 0.5 * w ) + up * ( uMote.y + corner.y * 0.5 * h );
      if ( kind > 6.5 ) p = base + right * corner.x * 0.5 * w + up * corner.y * 0.5 * h;   // a lit window: centred on its point
      vClip = kind > 6.5 ? -1.0 : kind > 3.5 && kind < 4.5 ? ( a0.z - uCamY ) / R - 0.002 : 0.0;   // (a window is on its card, never below it)
    }
    vUv = vec2( mix( a2.x, a2.z, corner.x * 0.5 + 0.5 ), mix( a2.y, a2.w, corner.y * 0.5 + 0.5 ) );
    vec4 tint = kind < 0.5 ? uSunCol : kind < 1.5 ? uMoonCol : kind < 3.5 ? uCloudCol : kind < 5.5 ? uIsleCol : kind < 6.5 ? vec4( 1.0, 1.0, 1.0, uMote.z ) : uWinCol;
    vTint = vec4( tint.rgb, tint.a * a3.x );
    vAdd = kind > 5.5 ? 1.0 : 0.0;   // additive (premultiplied blend with alpha 0)
    vDir = p;
    vec3 nd = normalize( p );
    vHaze = atmoSky( nd );
    vHazeK = a1.w * ( 0.45 + 0.55 * ( 1.0 - smoothstep( 0.0, 0.3, nd.y ) ) );
    vec4 cp = projectionMatrix * viewMatrix * vec4( cameraPosition + p, 1.0 );
    cp.z = cp.w;                      // sky layer: depth 1, behind everything the world draws
    gl_Position = cp;
  }`;
const SPRITE_FS = /* glsl */`
  uniform sampler2D tAtlas;
  varying vec2 vUv; varying vec4 vTint; varying vec3 vHaze; varying float vHazeK; varying vec3 vDir; varying float vClip; varying float vAdd;
  void main() {
    vec4 t = texture2D( tAtlas, vUv );               // premultiplied, displayed values
    float y = normalize( vDir ).y;
    float k = vTint.a * smoothstep( vClip - 0.0015, vClip + 0.0015, y );   // never below the sea horizon
    float a = t.a * k;
    vec3 c = t.rgb * vTint.rgb * k;
    c = mix( c, vHaze * a, vHazeK );
    if ( a < 0.002 ) discard;
    gl_FragColor = vec4( c, a * ( 1.0 - vAdd ) );
  }`;

/** which sky sprites have their painted art now ('1' per SPRITE_KEYS entry with a decoded image) */
const artSig = () => SPRITE_KEYS.map((k) => { const t = Assets.billboards[k], im = t && t.image; return im && im.width > 0 && im.height > 0 ? 1 : 0; }).join('');

class SkySprites {
  constructor(scene, sky) {
    this.table = SKY_HOME;
    const geo = this.layout();
    this.u = {
      tAtlas: { value: EMPTY }, uTime: U.uTime, uCamY: { value: 0 }, uPeaksAz: { value: 2.0 }, uMoonRot: { value: 0 }, uSkyR: { value: TA.skyR },
      uSunVis: { value: new THREE.Vector3(0, 1, 0) }, uMoonVis: { value: new THREE.Vector3(0, -1, 0) },
      uSunCol: { value: new THREE.Vector4(1, 1, 1, 1) }, uMoonCol: { value: new THREE.Vector4(1, 1, 1, 0) },
      uCloudCol: { value: new THREE.Vector4(1, 1, 1, 1) }, uIsleCol: { value: new THREE.Vector4(1, 1, 1, 1) },
      uWinCol: { value: new THREE.Vector4(...[16, 8, 0].map((s) => ((parseInt(SKY_HOME.tint.slice(1), 16) >> s) & 255) / 255), 1) },   // displayed values
      uSunMoonW: { value: new THREE.Vector2(TA.sunSize, TA.moonSize) },
      uMote: { value: new THREE.Vector4(0, 0, 0, 0) },
      atmoSkyA: { value: ATMO.A }, atmoSkyB: { value: ATMO.B },
    };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.u, vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, transparent: true, depthWrite: false, depthTest: true, fog: false, toneMapped: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.name = 'skySprites';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -9;
    this.mesh.userData.cull = { dist: Infinity };
    this.mesh.matrixAutoUpdate = false;   // at the origin: the vertex shader places every quad around the camera
    scene.add(this.mesh);
  }
  /** the painted art changed since the atlas was built (deferred sky art landed after the boot) */
  get stale() { return artSig() !== this.sig; }
  /** the atlas and the quads again from the art there is now (same material and uniforms: no new program); the old
   *  atlas texture and geometry are freed (the empty texture is bound until the caller binds the new one) → the new
   *  atlas texture */
  rebuild() {
    const oldTex = this.atlas.tex, oldGeo = this.mesh.geometry;
    this.mesh.geometry = this.layout();
    oldGeo.dispose();
    if (this.u.tAtlas.value === oldTex) this.u.tAtlas.value = EMPTY;   // (the caller uploads and binds the new one)
    oldTex.dispose();
    return this.atlas.tex;
  }
  /** the atlas (this.atlas), the quad list (this.list, this.isle) and the horizon's quads (this.cards) from the art there is now
   *  → their geometry */
  layout() {
    this.sig = artSig();
    this.atlas = buildSkyAtlas();
    return this.quads();
  }
  /** S-091: the horizon as it is from another land (js/sky-home.js SKY_TABLES): the quads again over the same atlas */
  setTable(T) {
    if (T === this.table) return;
    this.table = T;
    const old = this.mesh.geometry;
    this.mesh.geometry = this.quads();
    old.dispose();
  }
  /** the quad list over the atlas there is, and their geometry */
  quads() {
    const C = this.atlas.cells, r = rng(20261115), list = [];
    const add = (key, kind, o) => { const cell = C[key]; if (!cell) return; list.push({ key, kind, cell, ...o }); };
    add('sun', KIND.sun, {});
    add('moon', KIND.moon, {});
    // cirrus (behind the cumulus): 6 × cloud_e, high and wide (art §5.3)
    for (let i = 0; i < TA.cirrus; i++) {
      const w = 300 + r() * 120;
      add('cloud_e', KIND.cirrus, { az: (i / TA.cirrus) * TAU + r() * 0.6, R: 800, y: 160 + r() * 80, w, alpha: 0.7, drift: 0.0005, haze: 0.22, flip: r() < 0.5 ? -1 : 1 });
    }
    const isle = { az: SKY_ISLE.az, R: SKY_ISLE.R, y: SKY_ISLE.y, w: SKY_ISLE.w, alpha: 0.9, drift: 0, haze: 0.42, flip: 1 };
    add('sky_isle', KIND.skyIsle, isle);
    // Mote's light (S-011b): one quad on the sky-isle card, right after it (nearer clouds still cover it), only when the
    // painted isle exists. Placed by uMote each frame (Sky.updateMote); no r() call, so the cloud layout is unchanged
    this.isle = list.length && list[list.length - 1].key === 'sky_isle' ? { ...isle, h: isle.w * C.sky_isle.aspect } : null;
    if (this.isle) add('mote_light', KIND.moteLight, { az: isle.az, R: isle.R, y: isle.y, w: MOTE_LIGHT.size, alpha: 1, drift: 0, haze: 0, flip: 1 });
    // horizon isles (S-064): each painted card at its true bearing, then its windows on its plane (setHome lights them)
    const H = this.table;
    this.cards = [];
    for (const card of H.cards) {
      if (!C[card.key]) continue;
      this.cards.push({ card, i: list.length, win: [], haze: H.haze, alpha: 0 });
      add(card.key, KIND.isle, { az: card.az, R: H.R, y: H.y, w: card.w, alpha: 1, drift: 0, haze: H.haze, flip: 1 });
    }
    for (const q of this.cards) {
      for (const [u, v, size] of q.card.windows) {
        q.win.push(list.length);
        add('horizon_window', KIND.window, { az: q.card.az - ((u - 0.5) * q.card.w) / H.R, R: H.R - H.inFront, y: H.y + (1 - v) * q.card.w * C[q.card.key].aspect, w: size * q.card.w, alpha: 0, drift: 0, haze: 0, flip: 1 });
      }
    }
    for (let i = 0; i < 12; i++) r();   // the numbers the random isles took until S-064: the clouds keep their places
    // Two overlapping heights of cumulus. Leave windows between banks to see the sky isle.
    const cu = ['cloud_a', 'cloud_b', 'cloud_c', 'cloud_d', 'cloud_f'];
    for (let i = 0; i < TA.clouds; i++) {
      const key = cu[(i * 3 + 1) % 5];
      const w = key === 'cloud_d' ? 155 + r() * 60 : 205 + r() * 175;
      add(key, KIND.cloud, { az: (i / TA.clouds) * TAU + r() * 0.25, R: 520 + r() * 160, y: (i % 3 ? 20 : 94) + r() * 55, w, alpha: 1, drift: 0.0008 + r() * 0.0007, haze: 0.12, flip: r() < 0.5 ? -1 : 1 });
    }
    this.list = list;
    const n = list.length, geo = new THREE.BufferGeometry();
    const corner = new Float32Array(n * 8), a0 = new Float32Array(n * 16), a1 = new Float32Array(n * 16), a2 = new Float32Array(n * 16), a3 = new Float32Array(n * 8);
    const idx = [];
    list.forEach((s, i) => {
      const c = s.cell, h = (s.w || 1) * c.aspect;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([cx, cy], j) => {
        const v = i * 4 + j;
        corner.set([cx, cy], v * 2);
        a0.set([s.az || 0, s.R || 650, s.y || 0, s.drift || 0], v * 4);
        a1.set([s.w || 1, h, s.kind, s.haze || 0], v * 4);
        a2.set([c.u0, c.v0, c.u1, c.v1], v * 4);
        a3.set([s.alpha ?? 1, s.flip || 1], v * 2);
      });
      const b = i * 4;
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    geo.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 12), 3));
    geo.setAttribute('a0', new THREE.BufferAttribute(a0, 4));
    geo.setAttribute('a1', new THREE.BufferAttribute(a1, 4));
    geo.setAttribute('a2', new THREE.BufferAttribute(a2, 4));
    geo.setAttribute('a3', new THREE.BufferAttribute(a3, 2));
    geo.setIndex(idx);
    return geo;
  }
  count(kind) { return this.list.filter((s) => s.kind === kind).length; }
  /** S-064: the horizon for save S at night factor `night` (0..1): each card's haze and the light of its windows
   *  (js/sky-home.js; winT = a scene's own light by card key). The buffers are written only when a value has moved by more than
   *  0.004, or has come to 0 or 1 */
  setHome(S, night, winT) {
    const { a1, a3 } = this.mesh.geometry.attributes;
    for (const q of this.cards) {
      const haze = cardState(S, q.card).haze, alpha = windowAlpha(S, q.card, night, winT);
      if (Math.abs(haze - q.haze) > 0.004) {
        q.haze = haze;
        for (let j = 0; j < 4; j++) a1.setW(q.i * 4 + j, haze);
        a1.needsUpdate = true;
      }
      if (alpha !== q.alpha && (Math.abs(alpha - q.alpha) > 0.004 || alpha === 0 || alpha === 1)) {
        q.alpha = alpha;
        for (const i of q.win) for (let j = 0; j < 4; j++) a3.setX(i * 4 + j, alpha);
        a3.needsUpdate = true;
      }
    }
  }
}
/** a pool light as the lamps use it: colour, distance, decay */
const LAMP = [0xffc27a, 10, 2];
const _mp = [0, 0];

// ---------------------------------------------------------------- dome
const DOME_VS = /* glsl */`varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const DOME_FS = /* glsl */`
  ${ATMO_GLSL}
  uniform sampler2D tStars; uniform float uStars, uTime, uStarTile, uHasStars, uCurtain;
  varying vec3 vDir;
  float h21( vec2 p ) { return fract( sin( dot( p, vec2( 41.3, 289.1 ) ) ) * 43758.5453 ); }
  // A continuous curtain above the northern horizon, in sky directions. No UV
  // seam at north, and the folds sway far more slowly than the little stars.
  vec3 aurora( vec3 d ) {
    float x = d.x * 3.1 - d.z * 0.45, t = uCurtain;
    float fold = sin(x * 2.1 + t) + 0.42 * sin(x * 5.2 - t) + 0.22 * sin(x * 9.0 + t);
    float h = d.y - 0.38 - 0.095 * fold;
    float fringe = 0.72 + 0.18 * sin(x * 44.0 + fold * 8.0) + 0.10 * sin(x * 91.0 - t);
    float body = smoothstep(-0.055, 0.012, h) * (1.0 - smoothstep(0.0, 0.36, h));
    float hem = 1.0 - smoothstep(0.0, 0.055, abs(h));
    vec3 silk = mix(vec3(0.08, 0.90, 0.78), vec3(0.78, 0.36, 0.87), smoothstep(-0.02, 0.26, h + 0.08 * sin(x + t)));
    return silk * (body * fringe * 0.33 + hem * 0.18) * smoothstep(-0.45, 0.94, -d.z + d.x * 0.28);
  }
  void main() {
    vec3 d = normalize( vDir );
    vec3 c = atmoSky( d );
    // stars only while uStars is up (a uniform branch: by day no star fetch and no star math at all), only above the
    // horizon, and the procedural layer's shape only in its 1.5 % of lit cells; the twinkle only where a star shows
    if ( uStars > 0.01 ) {
      if ( d.y > 0.02 ) {
        // stereographic projection from the zenith: conformal (round stars), no bunching at the pole
        vec2 sp = d.xz / ( 1.0 + d.y );
        vec3 st = vec3( 0.0 );
        if ( uHasStars > 0.5 ) { vec4 s = texture2D( tStars, sp * uStarTile + vec2( 0.37, 0.11 ) ); st += s.rgb * s.a * 1.35; }
        vec2 g = sp * 70.0, id = floor( g );
        float r = h21( id );
        if ( r >= 0.985 ) {
          vec2 f = fract( g ) - 0.5;
          float off = h21( id + 5.3 ) - 0.5;
          st += vec3( 1.0, 0.95, 0.86 ) * smoothstep( 0.16, 0.02, length( f - vec2( off, -off ) * 0.6 ) ) * ( 0.45 + 0.55 * fract( r * 91.0 ) );
        }
        if ( st.r + st.g + st.b > 0.0 ) {
          float tw = 0.78 + 0.22 * sin( uCurtain * 16.0 + h21( floor( sp * 48.0 ) ) * 60.0 );
          c += st * tw * uStars * smoothstep( 0.03, 0.25, d.y );
        }
        if ( d.z < 0.73 && d.y > 0.12 ) c += aurora(d) * uStars;
      }
    }
    // dither: no banding in the wide gradient (interleaved gradient noise, ±0.5 / 255: no sin per pixel)
    c += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5 ) / 255.0;
    gl_FragColor = vec4( c, 1.0 );
  }`;

// ---------------------------------------------------------------- Sky
export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.skyTop = new THREE.Color(); this.horizon = new THREE.Color(); this.fogColor = new THREE.Color();
    this.night = 0;
    this.sunVis = new THREE.Vector3(0, 1, 0); this.moonVis = new THREE.Vector3(0, -1, 0);
    this.sunK = 1; this.moonK = 0;
    // fog targets (wp8-atmo blends them per region / time; Sky.update applies them)
    this.fogNear = 30; this.fogFar = 230; this.fogTint = new THREE.Color(1, 1, 1); this.fogTintK = 0;
    this.aerial = 0;
    this.capOut = 0;                     // S-086b: how much farther out (m) the caps let go while the far plane is out (js/atmo.js, a palette's `aloft`)
    this.out = { top: new THREE.Color(), hor: new THREE.Color(), haze: new THREE.Color(), sea: new THREE.Color(), tint: new THREE.Color(), glow: new THREE.Color(), cloud: new THREE.Color(), isle: new THREE.Color() };
    this.waterLight = new THREE.Color(1, 1, 1);
    // the world's palette (S-027): its sky rows, cloud tints, deep-water colour and fixed sky hour; home's until onWorld
    this.keys = KEYS; this.cloudRows = CLOUD; this.waterDeep = WATER_DEEP.clone(); this.skyFixed = null;
    this.palette = PALETTES.home;
    // S-050 an interior palette (W.palette.interior: a dungeon): no dome, sprites, sun or shadow box; the sky colours (the
    // fog's far colour) and the clear colour are its dark tint; its own hemisphere (palette.hemi) × ambientK (wp8-atmo blends it toward a dark
    // room's); the lamps (its torches) burn at any hour. null outdoors
    this.interior = null; this.ambientK = 1; this.bg0 = null;

    // dome (its own layer: depth 1, no depth writes, drawn first)
    const stars = Assets.textures.stars || null;
    this.late = [];          // [uniform, texture, flag uniform]: uploaded by upload() once the title is up
    this.bound = false;      // upload() ran: later art (refreshArt) is uploaded and bound at once
    this.starsTex = stars;
    this.domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { tStars: { value: EMPTY }, uHasStars: { value: 0 }, uStarTile: { value: TA.starTile }, uStars: { value: 0 }, uTime: U.uTime, uCurtain: { value: 0 }, atmoSkyA: { value: ATMO.A }, atmoSkyB: { value: ATMO.B } },
      vertexShader: DOME_VS, fragmentShader: DOME_FS,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), this.domeMat);
    this.dome.name = 'skyDome';
    this.dome.frustumCulled = false;
    // drawn last of the opaque world (depth test at depth 1): only the pixels where the sky shows are shaded (drawn first,
    // it shaded the whole 1080p screen under the world: ≈ 0.4 ms)
    this.dome.renderOrder = 1e6;
    this.dome.userData.cull = { dist: Infinity };
    this.dome.matrixAutoUpdate = false;   // follows the camera: update() sets its matrix
    scene.add(this.dome);
    this.sprites = new SkySprites(scene, this);
    if (stars) this.late.push([this.domeMat.uniforms.tStars, stars, this.domeMat.uniforms.uHasStars]);
    this.late.push([this.sprites.u.tAtlas, this.sprites.atlas.tex, null]);

    // lights
    this.hemi = new THREE.HemisphereLight(0xd8ecff, 0x8a9a6a, 1.4);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
    this.sun.castShadow = true;
    const sh = this.sun.shadow;
    this.shadowExtent = TA.shadowE;
    this.shadowAhead = TA.shadowAhead;   // m along the view (0 + E 22 = the foundation's box around Pip: G.debug.atmo.features)
    this.atmoOn = true;                  // false: fog falls back to scene.fog.color (attribution / debug)
    sh.camera.near = 1; sh.camera.far = TA.shadowFar;   // before setShadowQuality's updateProjectionMatrix
    this.setShadowQuality(settings.get('quality'));
    settings.on('quality', (q) => this.setShadowQuality(q));
    sh.bias = -0.0005;
    sh.normalBias = 0.04;
    sh.radius = 2.5;
    scene.add(this.sun);
    scene.add(this.sun.target);
    this.sunDir = new THREE.Vector3(0.4, 0.8, 0.45).normalize();   // the light's direction (viewmodel copies it)
    this.shadowCenter = new THREE.Vector3();

    // point light pool: lamps + Pip glow (constant count → no shader recompiles)
    this.lampLights = [];
    for (let i = 0; i < 4; i++) {
      const l = new THREE.PointLight(LAMP[0], 0, LAMP[1], LAMP[2]);
      l.castShadow = false;
      scene.add(l);
      this.lampLights.push(l);
    }
    this.lampHeld = [null, null, null, null];   // S-057: who holds each slot (reserveLight), null: the lamps' own
    this.lightHeld = false;   // any slot held: the pool then stays on by day too (js/perf/perf.js updateLights)
    this.pipLight = new THREE.PointLight(0xfff0d0, 0, TA.pipRange, TA.pipDecay);
    scene.add(this.pipLight);

    scene.fog = new THREE.Fog(0xcfe9f5, this.fogNear, this.fogFar);
    ATMO.A.elements[3] = 1;
    // Mote's light (S-011b): force (G.debug.sky.moteLight: true / false / null = the rule), on (the rule's answer),
    // alpha (fades toward on over MOTE_LIGHT.fade s), t (s since it began to show: the crossing starts at the first
    // waypoint each night), x / y (card units)
    this.mote = { force: null, on: false, alpha: 0, t: 0, x: MOTE_LIGHT.waypoints[0][0], y: MOTE_LIGHT.waypoints[0][1] };
    // the horizon (S-064): home, has the world a sky table (S-091; only such a sky lights the windows); winT, the light (0..1) a scene gives an
    // isle's windows, by card key (setWin). Never saved; a new session or world starts without any
    this.home = true; this.winT = {};
  }
  /** S-064: a scene's own light for the windows of the isle `key` (js/sky-home.js card key): t 0..1 (× the night), null hands
   *  them back to the save's rule → winT */
  setWin(key, t) {
    if (t == null) delete this.winT[key]; else this.winT[key] = clamp(t, 0, 1);
    return this.winT;
  }
  /** S-066: a point of a painted card in the sky → { az, R, y (m over the sea) } or null: ref 'isle_a' … 'isle_f' or 'skyIsle' (its middle), or with
   *  `window` an isle's first window. The cards keep their bearing and stand R m from the camera, wherever it is (js/scene-fx.js skyDir) */
  cardAt(ref, window = false) {
    const C = this.sprites.atlas.cells;
    if (ref === 'skyIsle') return { az: SKY_ISLE.az, R: SKY_ISLE.R, y: SKY_ISLE.y + (SKY_ISLE.w * (C.sky_isle ? C.sky_isle.aspect : SKY_ISLE.aspect)) / 2 };
    const H = this.sprites.table, c = H.cards.find((q) => q.key === 'horizon_' + ref);
    if (!c) return null;
    const h = c.w * (C[c.key] ? C[c.key].aspect : 0.3), [u, v] = window ? c.windows[0] : [0.5, 0.5];
    return { az: c.az - ((u - 0.5) * c.w) / H.R, R: H.R, y: H.y + (1 - v) * h };
  }
  /** S-057: take one light of the lamp pool for `id` (the Lantern): the lamp assignment leaves it to its holder, who sets
   *  its colour, distance, decay, position and intensity. The farthest slot first, so lampLights[0] stays the nearest
   *  lamp (the viewmodel copies it) → the PointLight (the same one while it is held), or null when all are taken */
  reserveLight(id) {
    const H = this.lampHeld;
    let k = H.indexOf(id);
    if (k < 0) k = H.lastIndexOf(null);
    if (k < 0) return null;
    H[k] = id; this.lightHeld = true;
    return this.lampLights[k];
  }
  /** give `id`'s light back to the lamps, dark and as they use it → was one held? */
  releaseLight(id) {
    const k = this.lampHeld.indexOf(id), L = this.lampLights[k];
    if (k < 0) return false;
    this.lampHeld[k] = null; this.lightHeld = this.lampHeld.some((x) => x !== null);
    L.color.setHex(LAMP[0]); L.intensity = 0; L.distance = LAMP[1]; L.decay = LAMP[2];
    return true;
  }
  /** Mote's light for this frame: S the save, h the hour, dt the frame's game seconds (0 while the world is paused:
   *  the light holds still with it). Sets the sprite quad's uniform; hidden (alpha 0, discarded) when off */
  updateMote(S, h, dt) {
    const M = this.mote, isle = this.sprites.isle, u = this.sprites.u.uMote.value;
    M.on = M.force != null ? M.force : moteLightOn(S, h);
    const step = dt > 0 ? Math.min(dt, 0.1) / MOTE_LIGHT.fade : 0;
    M.alpha = M.on ? Math.min(1, M.alpha + step) : Math.max(0, M.alpha - step);
    if (M.alpha <= 0) M.t = 0; else M.t += Math.max(0, dt);
    motePos(M.t, MOTE_LIGHT, _mp);
    M.x = _mp[0]; M.y = _mp[1];
    if (!isle) { u.set(0, 0, 0, 0); return M; }
    // card-local → metres from the card's bottom centre (flip 1: x 0 is the image's left edge as seen from the island)
    u.set((M.x - 0.5) * isle.w * isle.flip, M.y * isle.h, M.alpha, 0);
    return M;
  }
  /** upload the sky textures held back at boot (the star field, the 2048 × 1024 sprite atlas: ≈ 70–150 ms here) and
   *  bind them; wp8-atmo calls it once the title is up (and before the first play frame at the latest). → done */
  upload(renderer) {
    this.renderer = renderer;
    this.bound = true;
    this.refreshArt();
    // the sky art is deferred (assets/manifest.js: loaded after the title): once every key has landed or failed, the
    // atlas is built again with it (and the star field bound)
    const keys = SKY_ART.filter((k) => Assets.entry(k === 'stars' ? 'textures' : 'billboards', k) && !(Assets.textures[k] || Assets.billboards[k]));
    if (keys.length && Assets.loadDeferred) Assets.loadDeferred(keys).then(() => this.refreshArt(), () => this.refreshArt());
    return true;
  }
  /** take the sky art that arrived since the boot: the star field, and the sprite atlas built again if a painted sprite
   *  is new (SkySprites.rebuild: the same material). Uploaded and bound at once after upload(), else held for it */
  refreshArt() {
    const st = Assets.textures.stars || null, du = this.domeMat.uniforms;
    if (st && st !== this.starsTex) {
      this.starsTex = st;
      this.late = this.late.filter(([u]) => u !== du.tStars);
      this.late.push([du.tStars, st, du.uHasStars]);
    }
    if (this.sprites.stale) {
      const su = this.sprites.u.tAtlas, tex = this.sprites.rebuild();
      this.late = this.late.filter(([u]) => u !== su);
      this.late.push([su, tex, null]);
    }
    if (!this.bound) return;
    const renderer = this.renderer;
    for (const [u, tex, flag] of this.late) { try { if (renderer) renderer.initTexture(tex); } catch (e) { /* bound below: uploads on first use */ } u.value = tex; if (flag) flag.value = 1; }
    this.late.length = 0;
  }
  get uploaded() { return this.late.length === 0; }
  /** one 2048² map (1024² on quality low, RULINGS); box half-size E */
  setShadowQuality(q) {
    const sh = this.sun.shadow, size = q === 'low' ? TA.shadowMapLow : TA.shadowMap, E = this.shadowExtent;
    sh.camera.left = -E; sh.camera.right = E; sh.camera.top = E; sh.camera.bottom = -E;
    sh.camera.updateProjectionMatrix();
    if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); if (sh.map) { sh.map.dispose(); sh.map = null; } }
  }
  /** S-027: take world W's palette (W.palette, home's when it has none): the sky rows (skyFrom over KEYS), the cloud
   *  tints (cloudFrom over CLOUD), the far sea's deep-water colour and skyFixed (an hour the sky shows whatever the clock
   *  says). wp8-atmo's onWorld calls it on every world (boot and each realm swap) → the palette */
  onWorld(W) {
    const P = (W && W.palette) || PALETTES.home;
    this.palette = P;
    const T = SKY_TABLES[(W && W.realm) || 'home'] || null;
    this.home = !!T; this.winT = {};
    this.sprites.setTable(T || SKY_HOME);
    this.keys = P.sky === KEYS || P.sky == null ? KEYS : skyFrom(KEYS, P.sky);
    this.cloudRows = P.cloud === CLOUD || P.cloud == null ? CLOUD : cloudFrom(CLOUD, P.cloud);
    this.waterDeep.setHex(waterOf(P).deep);
    this.seaDusk = P.seaDusk || 0;   // S-083: how much of its own colour the far sea keeps under a low sun
    this.capFade = P.capFade || TA.capFade;   // S-084b: where the landmarks' fog caps are let go
    this.skyFixed = Number.isFinite(P.skyFixed) ? P.skyFixed : null;
    const inside = P.interior ? P : null;
    if (inside !== this.interior) {
      this.interior = inside;
      this.dome.visible = !inside && P.skyHidden !== true;
      this.sun.castShadow = !inside || P.sun === true;   // no shadow-map pass indoors
      const sc = this.scene;
      if (inside) {
        if (this.bg0 === null) this.bg0 = sc.background && sc.background.isColor ? sc.background.clone() : sc.background || null;
        sc.background = new THREE.Color(P.colours && P.colours.dark != null ? P.colours.dark : 0x000000);
      } else if (this.bg0 !== null) { sc.background = this.bg0; this.bg0 = null; }
    }
    this.ambientK = inside ? inside.ambient ?? 1 : 1;
    return P;
  }
  /** h: hour 0..24 (the palette's skyFixed instead, when it has one); focus: Pip (render feet); shadowFocus { x, z, fx,
   *  fz }: the eye and the view forward (view.shadowFocus) */
  update(h, focus, camera, lamps, dt, time, shadowFocus = null) {
    if (this.skyFixed != null) h = this.skyFixed;
    const K = this.keys;
    let i = 0;
    while (i < K.length - 2 && h > K[i + 1][0]) i++;
    const A = K[i], B = K[i + 1];
    const t = smoothstep(A[0], B[0], h);
    mixHex(A[1], B[1], t, this.skyTop);
    mixHex(A[2], B[2], t, this.horizon);
    mixHex(A[3], B[3], t, this.sun.color);
    let sunI = lerp(A[4], B[4], t);
    mixHex(A[5], B[5], t, this.hemi.color);
    mixHex(A[6], B[6], t, this.hemi.groundColor);
    this.hemi.intensity = lerp(A[7], B[7], t);
    const n = (this.night = nightAmount(h));
    U.uNight.value = n;
    this.hemi.groundColor.lerp(_c.setHex(0xb194a5), 0.42 * (1 - n));
    this.hemi.intensity *= 1 + 0.46 * n;
    if (!settings.get('reduceMotion')) this.domeMat.uniforms.uCurtain.value = time * 0.105;

    // sun by day, moon by night: arcs east → south → west; the painted disc sets into the horizon while the light
    // keeps ≥ lightMinEl (toon shading stays readable); the light swaps arcs at 6 h / 18 h while it is dimmed
    // (arcDir: the moon rides lower than the sun, TUNE.atmo.moonEl, so at eye level it sits in view over the horizon)
    const arc = arcDir;
    const fd = clamp((h - 6) / 12, 0, 1);
    const fn = h >= 18 ? (h - 18) / 12 : h < 6 ? (h + 6) / 12 : h >= 12 ? 0 : 1;
    this.sunK = sunKAt(h);
    this.moonK = h >= 12 ? smoothstep(17.8, 20.2, h) : 1 - smoothstep(3.8, 6.2, h);
    arc(fd, this.sunVis, (el) => lerp(-0.1, el, this.sunK));
    arc(fn, this.moonVis, (el) => lerp(-0.1, el, this.moonK), TA.moonEl[0], TA.moonEl[1]);
    const isDay = h >= 6 && h < 18;
    const visEl = Math.asin(clamp((isDay ? this.sunVis : this.moonVis).y, -1, 1));
    arc(isDay ? fd : fn, this.sunDir, () => Math.max(visEl, TA.lightMinEl));
    const swap = Math.min(smoothstep(0, 0.7, Math.abs(h - 6)), smoothstep(0, 0.7, Math.abs(h - 18)));
    this.sun.intensity = sunI * (0.06 + 0.94 * swap);
    const IN = this.interior;
    if (IN) {
      // a room's own hemisphere (W.palette.hemi: warm light over the stone's bounce, not the outdoor sky), × ambientK
      const L = IN.hemi;
      if (L) { this.hemi.color.setHex(L.sky); this.hemi.groundColor.setHex(L.ground); this.hemi.intensity = L.full; }
      if (L && L.fill != null) { _c.setHex(L.fill); this.hemi.color.lerp(_c, L.fillK); this.hemi.groundColor.lerp(_c, L.fillK); }   // S-054: a home interior's ambient colour, mixed into both ends
      if (L && L.night != null) this.hemi.intensity *= lerp(1, L.night, n);
      this.hemi.intensity *= this.ambientK;
      if (IN.sun !== true) this.sun.intensity = 0;
    }
    U.uCloudShade.value.set(this.sunDir.x, this.sunDir.z, time * 0.095, (1 - n) * this.sunK);

    // ---- output-space sky (dome, fog colour, sprites, water reflections all read these)
    const O = this.out;
    displayed(this.skyTop, O.top);
    // Keep the rich pigment at the zenith instead of letting ACES wash it towards white.
    O.top.lerp(_c.copy(this.skyTop).convertLinearToSRGB(), 0.83 * (1 - n));
    // stars only on a darkened sky (r2): night × how far the zenith has dimmed into mid blue. By night alone they showed
    // on the pale, sunlit sky of 5.5–6.5 h and 18–18.5 h (night 0.16–0.72 while the zenith was still light blue)
    this.domeMat.uniforms.uStars.value = n * (1 - smoothstep(TA.starsLum[0], TA.starsLum[1], 0.2126 * O.top.r + 0.7152 * O.top.g + 0.0722 * O.top.b));
    displayed(this.horizon, O.hor);
    O.hor.lerp(_c.copy(this.horizon).convertLinearToSRGB(), 0.52 * (1 - n));
    displayed(_c.copy(this.horizon).lerp(_d.setRGB(1, 1, 1), 0.25 * (1 - n)), O.haze);
    // far sea: the lit deep-water colour toward the horizon (the water fades into exactly this, no hard line)
    this.waterLight.copy(this.hemi.color).multiplyScalar(0.55).add(_c.copy(this.sun.color).multiplyScalar(0.45 * Math.min(1, this.sun.intensity / 2.6)));
    displayed(_c.copy(this.waterDeep).multiply(this.waterLight).lerp(this.horizon, 0.29 + 0.26 * n), O.sea);
    O.sea.lerp(_c.copy(this.waterDeep).convertLinearToSRGB(), (1 - n) * (0.27 * this.sunK + (this.seaDusk || 0) * (1 - this.sunK)));
    displayed(this.fogTint, O.tint);
    displayed(_c.copy(this.sun.color).multiplyScalar(0.55 + 0.25 * (1 - this.sunK)), O.glow);
    O.glow.multiplyScalar(smoothstep(-0.12, 0.05, this.sunVis.y) * (1 - n * 0.7));
    const a = ATMO.A.elements, b = ATMO.B.elements;
    a[0] = O.top.r; a[1] = O.top.g; a[2] = O.top.b; a[3] = this.atmoOn ? 1 : 0;
    a[4] = O.hor.r; a[5] = O.hor.g; a[6] = O.hor.b; a[7] = lerp(TA.hazeK, TA.hazeNightK, n);
    a[8] = O.haze.r; a[9] = O.haze.g; a[10] = O.haze.b; a[11] = this.fogTintK;
    a[12] = O.sea.r; a[13] = O.sea.g; a[14] = O.sea.b; a[15] = lerp((this.capFade || TA.capFade)[0] + this.capOut, this.fogNear, this.aerial);
    b[0] = O.tint.r; b[1] = O.tint.g; b[2] = O.tint.b; b[3] = lerp((this.capFade || TA.capFade)[1] + this.capOut, this.fogFar, this.aerial);
    b[4] = this.sunVis.x; b[5] = this.sunVis.y; b[6] = this.sunVis.z;   // b[7]: the lowest cap (wp8-atmo applyCaps)
    b[8] = O.glow.r; b[9] = O.glow.g; b[10] = O.glow.b; b[11] = 0;
    b[12] = this.moonVis.x; b[13] = this.moonVis.y; b[14] = this.moonVis.z; b[15] = 0.35 * this.moonK * n;
    // S-050: indoors every sky colour the fog reads (top, horizon, haze, far sea, tint) is the dark tint, as the clear colour
    // shows it (never tone-mapped: `displayed` crushed it, and a far wall stood black before a lighter nothing, S-060)
    if (IN) {
      O.hor.setHex(IN.colours && IN.colours.dark != null ? IN.colours.dark : 0x000000).convertLinearToSRGB();
      O.top.copy(O.hor); O.haze.copy(O.hor); O.sea.copy(O.hor); O.glow.setRGB(0, 0, 0);
      a[0] = a[4] = a[8] = a[12] = O.hor.r; a[1] = a[5] = a[9] = a[13] = O.hor.g; a[2] = a[6] = a[10] = a[14] = O.hor.b;
      b[8] = b[9] = b[10] = 0;
      this.domeMat.uniforms.uStars.value = 0;
    }
    // fallback fog colour (materials without the shared uniforms): the horizon as displayed
    this.fogColor.setRGB(O.hor.r, O.hor.g, O.hor.b, THREE.SRGBColorSpace);
    const F = this.scene.fog;
    F.color.copy(this.fogColor); F.near = this.fogNear; F.far = this.fogFar;

    // ---- sprites
    const su = this.sprites.u;
    keyAt(this.cloudRows, h, O.cloud);
    su.uCloudCol.value.set(O.cloud.r, O.cloud.g, O.cloud.b, 1 - 0.3 * n);   // moonlit, a little thinner at night (stars barely through)
    if (n < 0.5) O.isle.setRGB(1, 1, 1).lerp(O.hor, 0.45); else O.isle.setHex(0x4a5694).lerp(O.hor, 0.5).multiplyScalar(0.8);
    if (n > 0 && n < 1) { _c.setRGB(1, 1, 1).lerp(O.hor, 0.45); _d.setHex(0x4a5694).lerp(O.hor, 0.5).multiplyScalar(0.8); O.isle.copy(_c).lerp(_d, n); }
    su.uIsleCol.value.set(O.isle.r, O.isle.g, O.isle.b, 1);
    const dusk = 1 - this.sunK;
    _c.setRGB(1, 1, 1).lerp(_d.setHex(0xffb48a), dusk * 0.85);
    su.uSunCol.value.set(_c.r, _c.g, _c.b, smoothstep(-0.1, 0.0, this.sunVis.y) * (1 - n * 0.8));
    su.uMoonCol.value.set(0.94, 0.95, 1.0, smoothstep(-0.1, 0.0, this.moonVis.y) * smoothstep(0.15, 0.6, n));
    su.uSunMoonW.value.set(lerp(TA.sunSize, TA.sunDusk, dusk), TA.moonSize);
    su.uSunVis.value.copy(this.sunVis); su.uMoonVis.value.copy(this.moonVis);
    su.uCamY.value = camera.position.y;
    if (!IN) this.sprites.setHome(G.game && G.game.S, this.home ? n : 0, this.winT);   // (a realm without a table of its own: home's isles, no windows)
    // the moon's lit limb (the image's left side) turns toward the sun below the horizon (skipped by day while invisible)
    if (this.moonK > 0 && n > 0.15) {
      _v.set(-this.moonVis.z, 0, this.moonVis.x).normalize();                     // billboard right
      _w.crossVectors(_v, this.moonVis).normalize();                              // billboard up
      arc(fd, _x, () => -0.6);                                                     // where the sun is (under the world)
      su.uMoonRot.value = Math.atan2(_x.dot(_w), _x.dot(_v)) - Math.PI;
    }
    this.dome.position.copy(camera.position);
    this.dome.updateMatrix();

    // ---- shadows: box centred ahead of the eye, snapped to whole texels in light space (no shimmer when walking or
    // turning). Light-space basis = the shadow camera's own (lookAt from the light with world up)
    const sh = this.sun.shadow, E = this.shadowExtent, texel = (2 * E) / sh.mapSize.x;
    const sf = shadowFocus;
    const ah = this.shadowAhead, cx = sf && ah ? sf.x + sf.fx * ah : focus.x, cz = sf && ah ? sf.z + sf.fz * ah : focus.z;
    const cy = focus.y;
    _w.copy(this.sunDir);                                               // light-space z (toward the light)
    _v.crossVectors(_y.set(0, 1, 0), _w).normalize();                    // light-space x
    _x.crossVectors(_w, _v);                                             // light-space y
    const px = Math.round((cx * _v.x + cy * _v.y + cz * _v.z) / texel) * texel;
    const py = Math.round((cx * _x.x + cy * _x.y + cz * _x.z) / texel) * texel;
    const pz = cx * _w.x + cy * _w.y + cz * _w.z;
    const tgt = this.sun.target.position;
    tgt.set(_v.x * px + _x.x * py + _w.x * pz, _v.y * px + _x.y * py + _w.y * pz, _v.z * px + _x.z * py + _w.z * pz);
    this.shadowCenter.copy(tgt);
    this.sun.position.copy(tgt).addScaledVector(this.sunDir, TA.shadowDist);
    this.sun.target.updateMatrixWorld();

    // ---- lamps (skipped by day while off; top-K insertion at night instead of sorting all lamps every frame). A world
    // without lamps runs it too: it puts out the pool lights the last world's lamps left on
    if (lamps) {
      const on = IN ? 1 : n;   // S-050: torches indoors burn at any hour
      const N = this.lampLights.length, held = this.lampHeld;   // S-057: a reserved light is its holder's
      let K = 0;
      for (let k = 0; k < N; k++) if (held[k] === null) K++;
      if (on < 0.02) {
        for (let k = 0; k < N; k++) if (held[k] === null) this.lampLights[k].intensity = 0;
      } else {
        const top = this._lampTop || (this._lampTop = new Array(N));
        const topD = this._lampTopD || (this._lampTopD = new Float64Array(N));
        let found = 0;
        const fx = focus.x, fz = focus.z;
        for (let j = 0; j < lamps.length; j++) {
          const l = lamps[j], dx = l.x - fx, dz = l.z - fz, d = dx * dx + dz * dz;
          if (d > 1600) continue;
          if (found < K || d < topD[K - 1]) {
            let pos = found < K ? found++ : K - 1;
            while (pos > 0 && d < topD[pos - 1]) { top[pos] = top[pos - 1]; topD[pos] = topD[pos - 1]; pos--; }
            top[pos] = l; topD[pos] = d;
          }
        }
        for (let j = 0, k = 0; j < N; j++) {
          if (held[j] !== null) continue;
          const L = this.lampLights[j];
          if (k >= found) { L.intensity = 0; continue; }
          const l = top[k++];
          const out = l.out ?? 1.1;
          L.position.set(l.x + Math.cos(l.rot) * out, l.y + (l.light ?? 1.7), l.z - Math.sin(l.rot) * out);
          L.color.setHex(l.color ?? LAMP[0]); L.distance = l.reach ?? LAMP[1]; L.decay = l.decay ?? LAMP[2];   // (S-091b: a lamp may have its own)
          L.intensity = on * 6 * (l.power ?? 1) * (0.92 + 0.08 * Math.sin(time * 9 + j));
        }
      }
    }
    // ---- Pip's night light: over Pip (0.72 m over the FP eye) in both views, at the foundation's strength. Placed ahead of
    // the eye it painted a hot spot on every door / sign / chest at interaction distance, and WP2's viewmodel copies this
    // light's intensity and direction for the hands / sword (ARCHITECTURE §13), so its contract stays unchanged
    this.pipLight.position.set(focus.x, focus.y + TA.pipUp, focus.z);
    this.pipLight.intensity = n * TA.pipI * (IN && IN.hemi && IN.hemi.night != null ? 0.4 : 1);   // S-054: a lit room at night needs little of it
  }
}
