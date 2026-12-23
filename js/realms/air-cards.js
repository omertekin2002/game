// What hangs in a land's air (S-085): painted cards that move by themselves. A recipe lists them (W.air, rows { kind, x, y, z, … }) and
// Scenery.buildAir draws each kind in one call; all their motion is in the vertex shader, on the shared clock, so they cost no work per frame.
//   steam   puffs of the `steam` card that rise from a hot pool or a rock's top, lean, widen and thin out: { r (m: how wide the mouth is),
//           w (m: a puff's width), rise (m) }
//   moth    a fluttering strip of four frames round a spot, out from dusk to dawn: { r (m: how far it strays) }
//   glow    a slow ring of light lying on still water by night: { r (m) }
// The palette names each kind's card (P.air = { kind: billboard key }); landCard(key) is that painting, or a drawing of the same thing while
// it is missing. A card never writes depth and is never culled by distance (a kind's cards are spread over the land).
import * as THREE from 'three';
import { Assets } from '../assets.js';
import { U } from '../toon.js';
import { hash2, TAU } from '../util.js';

/** the kinds: `n` cards a row, `add`: light on top of what is behind it. Their numbers are the shader's */
export const AIR = { steam: { id: 0, n: 3 }, moth: { id: 1, n: 1 }, glow: { id: 2, n: 1, add: true } };

// ------------------------------------------------------------------ the drawings that stand in for a missing painting
const dot = (x, cx, cy, r, c0, c1) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c0); g.addColorStop(1, c1); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
/** a tree of round-capped strokes from (x, y) along `a`, thinner at each fork */
function branch(c, x, y, a, l, w, k) {
  const X = x + Math.cos(a) * l, Y = y - Math.sin(a) * l;
  c.strokeStyle = k > 1 ? '#ff8f7a' : '#ffd0c0'; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke();
  if (k) for (const s of [-0.42, 0.06, 0.5]) branch(c, X, Y, a + s, l * 0.74, w * 0.62, k - 1);
}
/** key → [width, height, draw(2d context)] */
const DRAWN = {
  duskwick_card_steam: [128, 128, (x) => { for (let i = 0; i < 14; i++) { const t = i / 13; dot(x, 64 + Math.sin(t * 6) * 16, 118 - t * 104, 20 - t * 5, `rgba(255,250,244,${0.34 * (1 - t * 0.7)})`, 'rgba(255,250,244,0)'); } }],
  duskwick_card_lagoonglow: [128, 128, (x) => { for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, r = 50 + 6 * Math.sin(i * 2.4); dot(x, 64 + Math.cos(a) * r, 64 + Math.sin(a) * r, i % 5 ? 3 : 7, '#e6fff6', 'rgba(123,224,200,0)'); } }],
  duskwick_card_moth: [256, 64, (x) => {
    [0.9, 0.15, -0.6, -0.1].forEach((up, f) => {
      const cx = f * 64 + 32;
      x.fillStyle = '#ffd98a'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(cx + s * 13, 34 - up * 9, 13, 8, -s * up * 0.7, 0, TAU); x.fill(); }
      x.fillStyle = '#f6efe0'; x.beginPath(); x.arc(cx, 34, 8, 0, TAU); x.fill();
      x.fillStyle = '#3a2a20'; for (const s of [-1, 1]) { x.beginPath(); x.arc(cx + s * 3, 33, 1.4, 0, TAU); x.fill(); }
    });
  }],
  duskwick_card_lantern_string: [256, 64, (x) => {
    const y = (t) => 8 + 4 * 30 * t * (1 - t);
    x.strokeStyle = '#7a5a4e'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= 32; i++) x.lineTo(4 + (i / 32) * 248, y(i / 32)); x.stroke();
    for (let i = 1; i < 8; i++) { x.fillStyle = '#f2b45a'; x.beginPath(); x.arc(4 + (i / 8) * 248, y(i / 8) + 11, 9, 0, TAU); x.fill(); }
  }],
  duskwick_fan_card: [256, 256, (x) => { x.lineCap = 'round'; for (const a of [0.55, 1.05, 1.57, 2.09, 2.59]) branch(x, 128, 236, a, 62, 13, 3); branch(x, 128, 254, 1.57, 20, 22, 0); }],
};
export const DRAWN_KEYS = Object.keys(DRAWN);
/** the painted card `key` → { tex, own: false }, or a drawing of it → { tex, own: true: its user disposes it } */
export function landCard(key) {
  const art = Assets.billboards[key];
  if (art) return { tex: art, own: false };
  const cv = document.createElement('canvas'), D = DRAWN[key];
  cv.width = D ? D[0] : 4; cv.height = D ? D[1] : 4;
  if (D) D[2](cv.getContext('2d'));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, own: true };
}

// ------------------------------------------------------------------ the cards
const VS = /* glsl */`
  attribute vec4 iAt; attribute vec4 iHow;   // iAt: x, y, z, a number of its own (0-1); iHow: r, w, rise, how many puffs before it (0-1)
  uniform float uTime, uNight; uniform int uKind; varying vec2 vUv; varying float vA;
  #include <fog_pars_vertex>
  void main() {
    vec3 c = iAt.xyz; vec2 q = position.xy; float s = iAt.w * 6.2832; vUv = uv; vA = 1.0;
    vec4 mvPosition;
    if (uKind == 0) {
      float per = 3.4 + iAt.w + iHow.z * 0.35, f = fract(uTime / per + iHow.w + iAt.w), wind = 0.35 + 0.25 * sin(uTime * 0.21 + s);
      c += vec3(cos(s * 7.0) * iHow.x * 0.5 + (0.24 * iHow.z + 0.4) * f * f * wind, iHow.z * f, sin(s * 5.0) * iHow.x * 0.5 + 0.12 * iHow.z * f * f);
      if (fract(iAt.w * 13.0 + iHow.w * 1.5) > 0.5) vUv.x = 1.0 - vUv.x;
      vA = smoothstep(0.0, 0.3, f) * (1.0 - smoothstep(0.35, 1.0, f)) * 0.78;
      // upright, turned to the eye, its foot on the point it rises from
      float w = iHow.y * mix(0.7, 1.35, f);
      vec2 d = normalize(cameraPosition.xz - c.xz + 1e-4);
      mvPosition = viewMatrix * vec4(c + vec3(d.y, 0.0, -d.x) * q.x * w + vec3(0.0, (q.y + 0.42) * w, 0.0), 1.0);
      vA *= smoothstep(1.2, 3.5, -mvPosition.z);        // (never a white-out with the eye inside one)
    } else if (uKind == 1) {
      float t = uTime * (0.55 + 0.3 * iAt.w) + s;
      c += vec3(sin(t * 0.61) + 0.35 * sin(t * 1.7 + s), 0.0, cos(t * 0.53 + s) + 0.35 * cos(t * 1.9)) * iHow.x * 0.74;
      c.y += 0.4 * sin(t * 0.8 + s) + 0.12 * sin(t * 5.1);
      vUv.x = (floor(mod(uTime * 8.0 + s, 4.0)) + uv.x) * 0.25;
      vA = step(0.18 + 0.4 * iAt.w, uNight);            // they come out one by one
      mvPosition = viewMatrix * vec4(c, 1.0);
      mvPosition.xy += q * iHow.y * vA;
    } else {
      float t = uTime * 0.05 + iAt.w, f = fract(t), a = s + uTime * 0.03 * (iAt.w > 0.5 ? 1.0 : -1.0), k = iHow.x * mix(0.75, 1.2, f);
      c.xz += vec2(sin(s + floor(t) * 2.4), cos(s * 2.0 + floor(t) * 1.7)) * iHow.x * 0.4;
      vA = smoothstep(0.3, 0.8, uNight) * smoothstep(0.0, 0.3, f) * (1.0 - smoothstep(0.6, 1.0, f));
      mvPosition = viewMatrix * vec4(c + vec3(q.x * cos(a) - q.y * sin(a), 0.0, q.x * sin(a) + q.y * cos(a)) * 2.0 * k, 1.0);
      vA *= 1.0 - smoothstep(60.0, 110.0, -mvPosition.z);
    }
    gl_Position = vA > 0.004 ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);
    #include <fog_vertex>
  }`;
const FS = /* glsl */`
  uniform sampler2D tCard; uniform float uTime, uNight; uniform int uKind; varying vec2 vUv; varying float vA;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    vec4 t = texture2D(tCard, vUv);
    if (uKind == 2) {   // light on top of the water: the painted specks, twinkling, in a soft band of their own teal (they are too fine to see along the water alone)
      vec2 q = vUv - 0.5;
      float an = atan(q.y, q.x), tw = 0.75 + 0.35 * sin(uTime * 1.7 + an * 5.0);
      float band = exp(-pow((length(q) * 2.0 - 0.86) / 0.2, 2.0)) * (0.5 + 0.5 * sin(an * 2.0 + uTime * 0.23)) * tw;   // (broken, so it never reads as a marker)
      gl_FragColor = vec4(t.rgb * t.a * 1.3 * tw + vec3(0.02, 0.21, 0.17) * band, vA);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    }
    float a = uKind == 1 ? smoothstep(0.35, 0.65, t.a) : t.a * vA;
    if (a < 0.01) discard;
    // steam takes the night's blue; a moth is lit by the town's lamps, not by the sky
    vec3 c = t.rgb * (uKind == 0 ? mix(vec3(1.0, 0.985, 0.96), vec3(0.30, 0.31, 0.46), uNight) : vec3(0.92, 0.86, 0.78));
    gl_FragColor = vec4(c, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

/** the meshes of W.air under palette P: [{ mesh, own: [what its owner disposes] }] */
export function airCards(W) {
  const cards = (W.palette && W.palette.air) || {}, out = [];
  for (const kind in AIR) {
    const rows = (W.air || []).filter((a) => a.kind === kind), K = AIR[kind], N = rows.length * K.n;
    if (!N || !cards[kind]) continue;
    const at = new Float32Array(N * 4), how = new Float32Array(N * 4);
    rows.forEach((a, i) => {
      for (let q = 0; q < K.n; q++) { const o = (i * K.n + q) * 4; at.set([a.x, a.y, a.z, hash2(i, 3, 41)], o); how.set([a.r || 0, a.w || 0, a.rise || 0, q / K.n], o); }
    });
    const geo = new THREE.InstancedBufferGeometry(), { tex, own } = landCard(cards[kind]);
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.setAttribute('iAt', new THREE.InstancedBufferAttribute(at, 4));
    geo.setAttribute('iHow', new THREE.InstancedBufferAttribute(how, 4));
    geo.instanceCount = N;
    const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { tCard: { value: null }, uKind: { value: K.id } }]);
    uniforms.tCard.value = tex; uniforms.uTime = U.uTime; uniforms.uNight = U.uNight;
    const mat = new THREE.ShaderMaterial({ name: 'airCard', uniforms, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, blending: K.add ? THREE.AdditiveBlending : THREE.NormalBlending });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'air-' + kind;
    mesh.frustumCulled = false;
    mesh.renderOrder = kind === 'glow' ? 2 : 3;   // over the water (1); steam and moths over the glow and the pools (2)
    mesh.raycast = () => {};
    mesh.userData.cull = { dist: Infinity };
    out.push({ mesh, own: own ? [geo, mat, tex] : [geo, mat] });
  }
  return out;
}
