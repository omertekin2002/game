// Particles (two pooled Points systems: normal + additive), glows, halos. Slash trail → fx-trail.js, ground rings → fx-ground.js.
// WP7 (art §8, arch §9.2-9): the painted 16-cell `fx_atlas` (cells by name from its JSON; the procedural 2×2 canvas atlas
// stays for SOFT / DOT and replaces every painted cell when the art is missing), near fade (alpha → 0 under ~0.35 m view
// depth), screen-size cap (≤ 0.16 × buffer height within 2 m, ≤ 0.25 beyond), halos faded under 3 m and capped at 1.6 m.
import * as THREE from 'three';
import { U } from './toon.js';
import { rand, TAU, clamp, pick } from './util.js';
import { GroundFX } from './fx-ground.js';
import { Assets } from './assets.js';
import { perf as TP } from './tune.js';
export { GroundFX } from './fx-ground.js';
export { SlashTrail } from './fx-trail.js';

function atlasTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  // 0: soft circle
  let g = x.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  // 1: star (4-point sparkle + glow)
  g = x.createRadialGradient(96, 32, 0, 96, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.3, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(64, 0, 64, 64);
  x.fillStyle = '#fff';
  x.beginPath();
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * TAU - Math.PI / 2, r = i % 2 ? 6 : 29;
    const px = 96 + Math.cos(a) * r, py = 32 + Math.sin(a) * r;
    if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
  }
  x.fill();
  // 2: leaf / petal
  x.save(); x.translate(32, 96); x.rotate(0.6);
  x.beginPath(); x.ellipse(0, 0, 26, 13, 0, 0, TAU); x.fillStyle = '#fff'; x.fill();
  x.restore();
  // 3: hard dot (snow, fluff) with soft rim
  g = x.createRadialGradient(96, 96, 0, 96, 96, 28);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.6, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.beginPath(); x.arc(96, 96, 28, 0, TAU); x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 0–3: procedural cells (SOFT glow, STAR sparkle, LEAF ellipse, DOT); 4–19: the painted fx_atlas cells by name
export const SHAPE = {
  SOFT: 0, STAR: 1, LEAF: 2, DOT: 3,
  PUFF: 4, SPARKLE: 5, STAR5: 6, PETAL: 7, LEAFP: 8, SNOW: 9, DROP: 10, IMPACT: 11, SMOKE: 12, HEART: 13, ALERT: 14, CHIPS: 15,
  SHARD: 16, CLIP: 17, RING: 18, STREAK: 19,
};
const FX_CELLS = ['soft_puff', 'sparkle_4', 'star_5', 'petal', 'leaf', 'snowflake', 'droplet', 'impact', 'smoke_curl', 'heart', 'alert', 'sand_chips', 'shard', 'grass_clipping', 'ring', 'speed_streak'];
// without the painted atlas each painted cell falls back to the closest procedural one
const FALLBACK = [0, 1, 1, 2, 2, 3, 3, 1, 0, 0, 0, 3, 3, 2, 0, 0];
/** the fx_atlas texture + cell rects (u0, v0, u1, v1, flipY) or null */
function paintedAtlas() {
  const tex = Assets.textures.fx_atlas, at = (tex && tex.userData.atlas) || Assets.atlas.fx_atlas;
  if (!tex || !at || !at.cells || !at.size) return null;
  const [W, H] = at.size, inset = 1.5;
  const rects = FX_CELLS.map((n) => { const c = at.cells[n]; return c ? new THREE.Vector4((c.x + inset) / W, 1 - (c.y + c.h - inset) / H, (c.x + c.w - inset) / W, 1 - (c.y + inset) / H) : null; });
  if (rects.some((r) => !r)) return null;
  return { tex, rects };
}

// spawn options: every field Particles.spawn reads. particleOpt() hands out one shared record with all of them unset
// (spawn copies what it needs at once), so the hot spawners build no object per particle
const OPT_KEYS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'life', 'size', 'size1', 'color', 'alpha', 'fadeIn', 'shape', 'rot', 'vr', 'grav', 'drag', 'sway', 'floor', 'flutter', 'wander', 'tag'];
const _opt = {};
/** the shared spawn-option record, every field reset to undefined (= "not given"); fill it and pass it to spawn() */
export function particleOpt() { for (let i = 0; i < OPT_KEYS.length; i++) _opt[OPT_KEYS[i]] = undefined; return _opt; }
// authored sRGB hex → linear rgb, cached (a handful of colours, three pow() per spawn otherwise)
const LIN = new Map();
function linear(c) {
  let v = LIN.get(c);
  if (!v) {
    if (LIN.size > 512) LIN.clear();
    v = [(((c >> 16) & 255) / 255) ** 2.2, (((c >> 8) & 255) / 255) ** 2.2, ((c & 255) / 255) ** 2.2];
    LIN.set(c, v);
  }
  return v;
}
const ATTRS = ['position', 'pcolor', 'psize', 'pshape', 'prot'];
const PETALS = [0xffc2d9, 0xffd9e6, 0xff9fc2, 0xffffff], POOF_STARS = [0xffd460, 0xffe9a8, 0xffc8e0];
const PUFF_TURN = 0.44;   // how far a puff may lie over: its shade stays at the lower right
const SPLASH = [0xe8fbff, 0xb8ecff], SNOW = [0xffffff, 0xe8f4ff, 0xd8ecff];
const LEAVES = [0x8bd65d, 0xa6e07a, 0x6cc04a], CLIPS = [0x8cc63a, 0xb9f07a, 0x9ad04e], SHARDS = [0xc87848, 0xa85a30, 0xe8a878];

class Particles {
  setPainted(p) { this.painted = true; this.mat.uniforms.tPaint.value = p.tex; this.mat.uniforms.uRects.value = p.rects; }
  constructor(scene, max, additive, atlas, painted) {
    this.painted = !!painted;
    this.max = max;
    this.list = [];
    this.free = [];
    // live particles per tag, kept in O(1) by spawn / death; _n is the list length they describe, so an outside reset of
    // the pool (tests: free.push(...list); list.length = 0) is noticed and the counts rebuilt
    this._tagCounts = new Map();
    this._n = 0;
    this._lastN = 0;   // particles drawn last frame: an empty pool twice running uploads nothing
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    this.shape = new Float32Array(max);
    this.rot = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('psize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('pshape', new THREE.BufferAttribute(this.shape, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('prot', new THREE.BufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.geo = g;
    this.uScale = { value: 800 };
    const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { tAtlas: { value: atlas } }]);
    uniforms.uScale = this.uScale;
    Object.assign(uniforms, {
      tPaint: { value: painted ? painted.tex : atlas }, uRects: { value: painted ? painted.rects : FX_CELLS.map(() => new THREE.Vector4()) },
      uRes: U.uRes, uPassK: U.uPassK, uNearP: { value: new THREE.Vector2(...TP.pNear) }, uCap: { value: new THREE.Vector2(TP.pCapNear, TP.pCapFar) },
    });
    this.mat = new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, fog: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `
        #include <common>
        #include <fog_pars_vertex>
        attribute vec4 pcolor; attribute float psize; attribute float pshape; attribute float prot;
        uniform float uScale; uniform vec2 uRes; uniform float uPassK; uniform vec2 uNearP; uniform vec2 uCap;
        uniform vec4 uRects[16];
        varying vec4 vC; varying float vShape; varying vec2 vCS; varying vec4 vRect;
        void main(){
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float dz = -mvPosition.z;
          // WP7: never bigger than a slice of the screen (smaller still right at the eye), faded out right at the eye
          gl_PointSize = min(psize * uScale * uPassK / max(0.05, dz), mix(uCap.x, uCap.y, smoothstep(1.0, 2.0, dz)) * uRes.y);   // uPassK: the scaled main pass
          vC = pcolor; vC.a *= smoothstep(uNearP.x, uNearP.y, dz); vShape = pshape;
          // per point, not per pixel: the sprite's rotation and its atlas rect (procedural cell: its quadrant origin in xy)
          vCS = vec2(cos(prot), sin(prot));
          vRect = pshape < 3.5 ? vec4(mod(pshape, 2.0), floor(pshape / 2.0), 0.0, 0.0) : uRects[int(max(pshape - 3.5, 0.0))];
          if (vC.a < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);   // invisible: clipped, no pixel shaded at all
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <common>
        #include <fog_pars_fragment>
        uniform sampler2D tAtlas; uniform sampler2D tPaint;
        varying vec4 vC; varying float vShape; varying vec2 vCS; varying vec4 vRect;
        void main(){
          if (vC.a < 0.004) discard;
          vec2 p = gl_PointCoord - 0.5;
          p = vec2(vCS.x * p.x - vCS.y * p.y, vCS.y * p.x + vCS.x * p.y) + 0.5;
          if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) discard;
          vec4 t;
          if (vShape < 3.5) {
            t = vec4(1.0, 1.0, 1.0, texture2D(tAtlas, vec2((vRect.x + p.x) * 0.5, 1.0 - (vRect.y + p.y) * 0.5)).a);
          } else {
            t = texture2D(tPaint, mix(vRect.xw, vRect.zy, p));
          }
          float a = t.a * vC.a;
          if (a < 0.01) discard;
          vec3 c = vC.rgb * t.rgb;
          if (abs(vShape - 6.0) < 0.5) {   // the star: its white middle is the tint, its dark rim the tint grown deep (cream to honey)
            vec3 u = vC.rgb / max(1e-3, max(vC.r, max(vC.g, vC.b)));
            c = vC.rgb * mix(0.1 + 0.9 * u * u, vec3(1.0), t.r);
          }
          gl_FragColor = vec4(c, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 6 : 5;
    scene.add(this.points);
  }
  /** the tag counts describe the list as this pool left it; rebuilt when something outside changed its length */
  _sync() {
    const L = this.list;
    if (L.length === this._n) return;
    const T = this._tagCounts;
    T.clear();
    for (let i = 0; i < L.length; i++) { const tg = L[i].tag; if (tg) T.set(tg, (T.get(tg) || 0) + 1); }
    this._n = L.length;
  }
  spawn(o) {
    if (this.list.length >= this.max) return null;
    this._sync();
    const p = this.free.pop() || {};
    p.x = o.x; p.y = o.y; p.z = o.z;
    p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0;
    p.life = o.life || 1; p.t = 0;
    p.s0 = o.size ?? 0.3; p.s1 = o.size1 ?? p.s0;
    // colours authored in sRGB → convert to linear working space
    const lin = linear(o.color ?? 0xffffff);
    p.r = lin[0]; p.g = lin[1]; p.b = lin[2];
    p.a = o.alpha ?? 1;
    p.fadeIn = o.fadeIn ?? 0.05;
    const sh = o.shape ?? 0;
    p.shape = sh >= 4 && !this.painted ? FALLBACK[sh - 4] : sh === SHAPE.STAR && this.painted ? SHAPE.SPARKLE : sh;
    p.rot = o.rot ?? rand(0, TAU); p.vr = o.vr ?? 0;
    p.grav = o.grav ?? 0; p.drag = o.drag ?? 0;
    p.sway = o.sway ?? 0; p.ph = rand(0, TAU);
    p.floor = o.floor ?? -999;
    p.flutter = o.flutter ?? 0;
    p.wander = o.wander ?? 0;
    const tg = (p.tag = o.tag || null);
    if (tg) this._tagCounts.set(tg, (this._tagCounts.get(tg) || 0) + 1);
    this.list.push(p);
    this._n++;
    return p;
  }
  update(dt) {
    const L = this.list, T = this._tagCounts;
    if (L.length === 0 && this._lastN === 0) { this._n = 0; T.clear(); return; }   // idle: nothing to move or upload
    this._sync();
    let n = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      p.t += dt;
      if (p.t >= p.life) { if (p.tag) T.set(p.tag, T.get(p.tag) - 1); this.free.push(p); continue; }
      if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d; }
      p.vy -= p.grav * dt;
      if (p.wander) { p.vx += Math.sin(p.t * 1.7 + p.ph) * p.wander * dt; p.vz += Math.cos(p.t * 1.3 + p.ph * 2) * p.wander * dt; p.vy += Math.sin(p.t * 2.3 + p.ph) * p.wander * 0.5 * dt; }
      p.x += (p.vx + (p.sway ? Math.sin(p.t * 2.2 + p.ph) * p.sway : 0)) * dt;
      p.y += p.vy * dt;
      p.z += (p.vz + (p.sway ? Math.cos(p.t * 1.7 + p.ph) * p.sway * 0.6 : 0)) * dt;
      if (p.y < p.floor) { p.y = p.floor; p.vy = 0; p.vx *= 0.5; p.vz *= 0.5; }
      p.rot += p.vr * dt;
      L[n++] = p;
    }
    L.length = n;
    this._n = n;
    const pos = this.pos, col = this.col, size = this.size, shape = this.shape, rot = this.rot;
    for (let i = 0; i < n; i++) {
      const p = L[i];
      const k = p.t / p.life, i3 = i * 3, i4 = i * 4;
      pos[i3] = p.x; pos[i3 + 1] = p.y; pos[i3 + 2] = p.z;
      const fin = p.fadeIn > 0 ? Math.min(1, p.t / p.fadeIn) : 1;
      const fout = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
      col[i4] = p.r; col[i4 + 1] = p.g; col[i4 + 2] = p.b; col[i4 + 3] = p.a * fin * fout;
      let s = p.s0 + (p.s1 - p.s0) * k;
      if (p.flutter) s *= 0.65 + 0.35 * Math.abs(Math.sin(p.t * p.flutter + p.ph));
      size[i] = s;
      shape[i] = p.shape;
      rot[i] = p.rot;
    }
    const g = this.geo;
    g.setDrawRange(0, n);
    this._lastN = n;
    if (n === 0) return;   // the draw range alone hides the last ones: nothing to upload
    for (let j = 0; j < ATTRS.length; j++) {
      const a = g.attributes[ATTRS[j]];
      a.needsUpdate = true;
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
    }
  }
  /** spawn, k times as bright: the tone mapping shows a plain white at 90% */
  bright(o, k) { const p = this.spawn(o); if (p) { p.r *= k; p.g *= k; p.b *= k; } return p; }
  /** live particles carrying tag: O(1) (per-tag counters) */
  count(tag) {
    if (this.list.length === 0) return 0;
    this._sync();
    return this._tagCounts.get(tag) || 0;
  }
}


// ---------------------------------------------------------------- facade
export class FX {
  constructor(scene) {
    this.atlas = atlasTexture();
    this.painted = paintedAtlas();   // WP7: null → every painted cell falls back to its procedural neighbour
    this.norm = new Particles(scene, 2600, false, this.atlas, this.painted);
    this.add = new Particles(scene, 2200, true, this.atlas, this.painted);
    // a later fx_atlas (quality raised: the full file replaces the lo one; or the art arrived late) is swapped in
    if (Assets.onTex) Assets.onTex((key) => { if (key !== 'fx_atlas') return; const p = paintedAtlas(); if (p) { this.painted = p; this.norm.setPainted(p); this.add.setPainted(p); } });
    this.ground = new GroundFX(scene);
    this.scene = scene; this.lingers = [];
  }
  setScale(px) { this.norm.uScale.value = px; this.add.uScale.value = px; }
  update(dt) {
    this.norm.update(dt); this.add.update(dt); this.ground.update(dt);
    const L = this.lingers;
    for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; if (q.t >= q.dur) this.dropLinger(i); else q.step(q.t / q.dur); }
  }
  /** what is left of an actor that has gone (S-058: a Dimling's poof): its root stays in the scene for dur s, step(k), k
   *  0 → 1, posing it each frame; then it is taken out and end() frees it. clearLingers(): all of them at once */
  linger(root, dur, step, end) { this.scene.add(root); this.lingers.push({ root, dur, step, end, t: 0 }); step(0); }
  dropLinger(i) { const [q] = this.lingers.splice(i, 1); this.scene.remove(q.root); if (q.end) q.end(); }
  clearLingers() { while (this.lingers.length) this.dropLinger(0); }
  // every spawner fills the one shared option record (particleOpt) in the order the old literals did: same rand() calls
  dust(x, y, z, n = 4, color = 0xe8d6b8) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), s = rand(0.4, 1.4), c = Math.cos(a), sn = Math.sin(a), o = particleOpt();
      o.x = x + c * 0.15; o.y = y + 0.08; o.z = z + sn * 0.15; o.vx = c * s; o.vy = rand(0.4, 1.1); o.vz = sn * s; o.drag = 4;
      o.life = rand(0.35, 0.6); o.size = rand(0.16, 0.26); o.size1 = rand(0.34, 0.5); o.color = color; o.alpha = 0.75; o.shape = SHAPE.PUFF; o.rot = rand(-PUFF_TURN, PUFF_TURN); o.vr = rand(-0.4, 0.4);
      this.norm.spawn(o);
    }
  }
  sparks(x, y, z, n = 8, color = 0xfff4b0) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), e = rand(-0.3, 1.2), s = rand(3, 6.5), ce = Math.cos(e), o = particleOpt();
      o.x = x; o.y = y; o.z = z; o.vx = Math.cos(a) * ce * s; o.vy = Math.sin(e) * s; o.vz = Math.sin(a) * ce * s; o.drag = 7;
      o.life = rand(0.2, 0.38); o.size = rand(0.3, 0.5); o.size1 = 0.05; o.color = color; o.shape = SHAPE.STAR; o.vr = rand(-8, 8);
      this.add.spawn(o);
    }
    let o = particleOpt();
    o.x = x; o.y = y; o.z = z; o.life = 0.12; o.size = 0.9; o.size1 = 0.3; o.color = 0xffffff; o.alpha = 0.6; o.shape = SHAPE.SOFT;
    this.add.spawn(o);
    o = particleOpt();
    o.x = x; o.y = y; o.z = z; o.life = 0.14; o.size = 0.42; o.size1 = 0.3; o.color = 0xfff3d8; o.alpha = 0.95; o.shape = SHAPE.IMPACT; o.rot = rand(-0.4, 0.4); o.fadeIn = 0;
    this.norm.spawn(o);
  }
  poof(x, y, z, color = 0xffffff, n = 12, scale = 1) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), s = rand(1, 3) * scale, o = particleOpt();
      o.x = x; o.y = y + rand(-0.1, 0.3) * scale; o.z = z; o.vx = Math.cos(a) * s; o.vy = rand(0.5, 2.2) * scale; o.vz = Math.sin(a) * s; o.drag = 4.5;
      o.life = rand(0.45, 0.8); o.size = rand(0.26, 0.42) * scale; o.size1 = rand(0.5, 0.72) * scale; o.color = color; o.alpha = 0.88; o.shape = SHAPE.PUFF; o.rot = rand(-PUFF_TURN, PUFF_TURN); o.vr = rand(-0.4, 0.4);
      this.norm.bright(o, 1.3 + 0.08 * (i * 3 % 5));   // (each its own tone, so that one shows before the other)
    }
    for (let i = 0; i < Math.ceil(n / 2); i++) {
      const a = rand(0, TAU), s = rand(2, 5) * scale, o = particleOpt();
      o.x = x; o.y = y + 0.3; o.z = z; o.vx = Math.cos(a) * s; o.vy = rand(1, 4); o.vz = Math.sin(a) * s; o.drag = 3; o.grav = 4;
      o.life = rand(0.5, 0.8); o.size = rand(0.2, 0.32); o.size1 = 0.05; o.color = pick(POOF_STARS); o.shape = SHAPE.STAR5; o.vr = rand(-6, 6);
      this.norm.bright(o, 1.5);
    }
  }
  leaves(x, y, z, n = 6, colors = LEAVES) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), s = rand(1, 3), o = particleOpt();
      o.x = x; o.y = y + rand(0, 0.4); o.z = z; o.vx = Math.cos(a) * s; o.vy = rand(1.5, 3.5); o.vz = Math.sin(a) * s; o.drag = 2.5; o.grav = 6;
      o.life = rand(0.8, 1.3); o.size = rand(0.16, 0.24); o.color = pick(colors); o.shape = SHAPE.LEAFP; o.vr = rand(-10, 10); o.sway = 0.8;
      this.norm.spawn(o);
    }
  }
  /** WP7: grass clippings (art §8 grass cut: arc up ≈ 1.5 m/s, gravity 6) */
  clippings(x, y, z, n = 4, colors = CLIPS) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), s = rand(0.4, 1.2), c = Math.cos(a), sn = Math.sin(a), o = particleOpt();
      o.x = x + c * 0.08; o.y = y; o.z = z + sn * 0.08; o.vx = c * s; o.vy = rand(1.1, 1.9); o.vz = sn * s; o.grav = 6; o.drag = 1.5;
      o.life = rand(0.5, 0.8); o.size = rand(0.1, 0.16); o.color = pick(colors); o.shape = SHAPE.CLIP; o.vr = rand(-12, 12);
      this.norm.spawn(o);
    }
  }
  shards(x, y, z, n = 8, colors = SHARDS) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), s = rand(1.5, 3.5), o = particleOpt();
      o.x = x; o.y = y + 0.3; o.z = z; o.vx = Math.cos(a) * s; o.vy = rand(2, 4.5); o.vz = Math.sin(a) * s; o.grav = 14; o.drag = 1;
      o.life = rand(0.6, 0.9); o.size = rand(0.14, 0.22); o.color = pick(colors); o.shape = SHAPE.SHARD; o.vr = rand(-9, 9); o.floor = y + 0.05;
      this.norm.spawn(o);
    }
  }
  splash(x, y, z, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), s = rand(0.6, 1.8), o = particleOpt();
      o.x = x; o.y = y + 0.05; o.z = z; o.vx = Math.cos(a) * s; o.vy = rand(1.5, 3.2); o.vz = Math.sin(a) * s; o.grav = 12;
      o.life = rand(0.35, 0.6); o.size = rand(0.1, 0.18); o.color = pick(SPLASH); o.shape = SHAPE.DROP;
      this.norm.spawn(o);
    }
  }
  snowBurst(x, y, z, n = 18, scale = 1) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), s = rand(2, 6) * scale, o = particleOpt();
      o.x = x; o.y = y + 0.2; o.z = z; o.vx = Math.cos(a) * s; o.vy = rand(1.5, 5); o.vz = Math.sin(a) * s; o.grav = 9; o.drag = 2;
      o.life = rand(0.5, 1.0); o.size = rand(0.15, 0.32) * scale; o.color = pick(SNOW); o.shape = SHAPE.SNOW; o.vr = rand(-4, 4); o.floor = y + 0.05;
      this.norm.spawn(o);
    }
    this.poof(x, y, z, 0xf4faff, 8, scale);
  }
  sparkle(x, y, z, color = 0xfff4a0, n = 1, spread = 0.4) {
    for (let i = 0; i < n; i++) {
      const o = particleOpt();
      o.x = x + rand(-spread, spread); o.y = y + rand(-spread, spread); o.z = z + rand(-spread, spread); o.vy = rand(0.2, 0.8);
      o.life = rand(0.4, 0.8); o.size = rand(0.2, 0.35); o.size1 = 0.02; o.color = color; o.shape = SHAPE.STAR; o.vr = rand(-4, 4); o.fadeIn = 0.1;
      this.add.spawn(o);
    }
  }
  /** S-072: one star that flashes up where it stands and turns as it shrinks away: what a chime at (x, y, z) looks like */
  glint(x, y, z, color, size = 0.8, life = 0.7) {
    const o = particleOpt();
    o.x = x; o.y = y; o.z = z; o.life = life; o.size = size; o.size1 = 0.05; o.color = color; o.shape = SHAPE.SPARKLE; o.vr = 1.5; o.fadeIn = 0.25;
    return this.add.spawn(o);
  }
  /** stars thrown out in a ring: few and small enough that each is seen, laid over what is behind them (not added to it), so
   *  that they keep their colour before a bright sky */
  burst(x, y, z, color = 0xfff4a0, n = 24, speed = 6) {
    n = Math.ceil(n * 0.55);
    if (color === 0xfff4a0) color = 0xffd460;   // (the pale yellow is for light that adds up; laid over, gold is honey)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.1, 0.1), e = rand(-0.2, 0.9), ce = Math.cos(e), s = speed * rand(0.8, 1.15), o = particleOpt();
      o.x = x; o.y = y; o.z = z; o.vx = Math.cos(a) * ce * s; o.vy = Math.sin(e) * s; o.vz = Math.sin(a) * ce * s; o.drag = 2.5;
      o.life = rand(0.6, 1.1); o.size = rand(0.24, 0.38); o.size1 = 0.08; o.color = color; o.shape = SHAPE.STAR5; o.vr = rand(-3, 3);
      this.norm.bright(o, 1.5);
    }
    const o = particleOpt();
    o.x = x; o.y = y; o.z = z; o.life = 0.25; o.size = 1.8; o.size1 = 0.8; o.color = color; o.alpha = 0.28; o.shape = SHAPE.SOFT;
    this.add.spawn(o);
  }
  petals(x, y, z, n = 1, spread = 8) {
    for (let i = 0; i < n; i++) {
      const o = particleOpt();
      o.x = x + rand(-spread, spread); o.y = y + rand(0, 4); o.z = z + rand(-spread, spread); o.vx = rand(0.3, 1.2); o.vy = rand(-0.9, -0.4); o.vz = rand(-0.3, 0.6);
      o.life = rand(4, 6); o.size = rand(0.14, 0.22); o.color = pick(PETALS); o.shape = SHAPE.PETAL; o.vr = rand(-3, 3); o.sway = 0.9; o.fadeIn = 0.4;
      this.norm.spawn(o);
    }
  }
  glow(x, y, z, color, size = 1, life = 0.1) {
    const o = particleOpt();
    o.x = x; o.y = y; o.z = z; o.life = life; o.size = size; o.color = color; o.alpha = 0.8; o.shape = SHAPE.SOFT; o.fadeIn = 0;
    return this.add.spawn(o);   // (the live particle, or null when the pool is full: a caller may move it while it lives)
  }
}

// ---------------------------------------------------------------- static halos (lamps / glowing things), 1 draw call
export class Halos {
  constructor(scene, atlas, pts) {
    const n = pts.length;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3), size = new Float32Array(n), col = new Float32Array(n * 3);
    pts.forEach((p, i) => { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; size[i] = p.size; const c = new THREE.Color(p.color); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('hsize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('hcol', new THREE.BufferAttribute(col, 3));
    this.uScale = { value: 800 };
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { tAtlas: { value: atlas }, uScale: this.uScale, uNight: U.uNight, uTime: U.uTime, uHalo: { value: new THREE.Vector3(TP.haloNear[0], TP.haloNear[1], TP.haloMax) }, uRes: U.uRes, uPassK: U.uPassK },
      // WP7: a halo never exceeds haloMax metres and fades out under 3 m view depth (a lantern beside the eye is no fog bank)
      vertexShader: `attribute float hsize; attribute vec3 hcol; uniform float uScale, uNight, uTime, uPassK; uniform vec3 uHalo; uniform vec2 uRes; varying vec3 vC; varying float vA;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
          float fl = 0.92 + 0.08 * sin(uTime * 7.0 + position.x * 3.0), dz = -mv.z;
          gl_PointSize = min(min(hsize, uHalo.z) * fl * uScale * uPassK / max(0.1, dz), 0.3 * uRes.y); vC = hcol; vA = uNight * fl * smoothstep(uHalo.x, uHalo.y, dz); }`,
      fragmentShader: `uniform sampler2D tAtlas; varying vec3 vC; varying float vA;
        void main(){ vec2 uv = vec2(gl_PointCoord.x * 0.5, 1.0 - gl_PointCoord.y * 0.5); float a = texture2D(tAtlas, uv).a * vA * 0.55; if (a < 0.005) discard; gl_FragColor = vec4(vC, a);
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    scene.add(this.points);
  }
  /** S-020: out of the scene, its geometry and material freed (the atlas is shared) */
  dispose() {
    if (this.points.parent) this.points.parent.remove(this.points);
    this.points.geometry.dispose();
    this.mat.dispose();
  }
}
