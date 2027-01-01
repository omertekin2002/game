// Module wp7-perf: rendering core + performance (arch §9.2, RULINGS perf budget).
// - afterCamera: the view's XZ cone (sampled frustum edges + margin) and the sun's light-space box → Scenery.cull (instanced
//   props: distance classes, tree LOD, shadow-only casters), the generic object culler (C10 userData.cull), night-only
//   point lights (two light sets, both compiled at boot), the near-field grass tiles (perf/grass.js); S-087: ink lines whose
//   material has faded them out by their distance are not drawn (cullInk)
// - resolution: DPR cap per quality (auto 1.5, low 1.0, high 2.0) for the canvas; dynamic resolution 0.70–1.0 scales
//   only the main pass, which is drawn into the lower-left part of the canvas and stretched over it (copy + one quad), so
//   a step re-allocates nothing and costs nothing (arch §9.2-7 steps: ±0.05, ≥ 0.5 s apart); driven by a GPU timer around
//   the main pass, or without the extension by the frame interval against the pace the display allows (the decisions:
//   perf/dynres.js); held at 1.0 while G.debug.perf samples, under the manual clock or with settings.dynRes off
// - quality: low = DPR 1.0, no near grass, 1024² shadow map (lo textures: assets.js); auto / high = 2048²
// - shadow cache: in live play the sun's shadow map is drawn again only when something in it changed (the box, the sun
//   past a sub-texel angle, any visible caster inside the box: its matrix, geometry, instances, bones); under the manual
//   clock, forced frames (G.debug.advance, perf.views), G.debug.perf sampling or perf.shadowCache(false) it is drawn
//   every frame as before
// - G.debug.perf.* helpers (perf() itself stays the foundation's sampler)
import * as THREE from 'three';
import { G } from '../core.js';
import { perf as TP } from '../tune.js';
import { setBufferSize, U } from '../toon.js';
import { LAYER_SHADOW } from '../scatter.js';
import { GpuTimer } from '../debug/gpu-timer.js';
import { dynDecide, dynPause, clampDyn, titlePace } from './dynres.js';
import { NearGrass } from './grass.js';

const D2R = Math.PI / 180;
const WARM_LAYER = 30;   // the boot warm-up's shadow-depth casters (warmDepth): seen by the sun's shadow camera only, only then
const INK_LAYER = 29;    // S-087: an ink line past its material's fade waits on this layer (cullInk): the warm-up's camera has every layer on, so it is still warmed
const INK_MARGIN = 1;    // m
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** C10: a tracked object's `visible` becomes "the owner's value and not culled" (the culler only flips e.hid) */
function ownVisible(o, e) {
  e.vis = o.visible;
  Object.defineProperty(o, 'visible', { configurable: true, enumerable: true, get() { return e.vis && !e.hid; }, set(v) { e.vis = !!v; } });
}
/** the culler lets go of an object: not hidden, its own scale back */
function release(o) {
  const e = o.userData._wp7;
  if (!e) return;
  e.hid = false;
  if (e.base) { o.scale.copy(e.base); e.base = null; e.set = null; }
  e.k = 1;
}
const _d = new THREE.Vector3(), _r = new THREE.Vector3(), _q = new THREE.Quaternion(), _b = new THREE.Box3(), _sz = new THREE.Vector2();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _w = new THREE.Vector3(), _vp = new THREE.Vector4(), _sc = new THREE.Vector4();
const SUN_EPS = 4e-4;   // shadow cache: a sun turn below this (rad) moves no shadow edge by half a texel of the 2048² map

const _vpW = new THREE.Vector4();
// the stand-in parent compile() walks for a slice (compileGroup): renderer.compile reads only .children, and a hidden
// group adds no lights of its own (traverseVisible), so a lamp's light in a slice is counted once, from the scene
const _cg = new THREE.Object3D();
_cg.visible = false;
function compileGroup(objs) { _cg.children = objs; return _cg; }
/** the renderer links programs off the main thread (KHR_parallel_shader_compile) */
function parallelCompile(renderer) {
  return typeof renderer.compileAsync === 'function' && !!(renderer.extensions && renderer.extensions.has('KHR_parallel_shader_compile'));
}
/** the geometry's attribute names (a program's defines follow them: uv1, colour, tangents …) */
const _ak = new WeakMap();
function attrKey(g) {
  let k = _ak.get(g);
  if (k === undefined) _ak.set(g, (k = Object.keys(g.attributes).join(',') + '/' + Object.keys(g.morphAttributes || {}).join(',')));
  return k;
}
/** a macrotask boundary (lets frames, input and image-decode callbacks run in between; MessageChannel can starve loads) */
function macrotask() {
  return new Promise((r) => setTimeout(r, 0));
}

/** base pixel ratio for a quality level (RULINGS: auto 1.5, low 1.0, high 2.0), before dynamic resolution */
export function dprFor(quality) {
  const cap = TP.dprCap[quality] ?? TP.dprCap.auto;
  return Math.min(window.devicePixelRatio || 1, cap);
}

const perf = {
  name: 'wp7-perf',
  game: null, dyn: 1, dynHold: false, pass: null, up: null, lightsOn: null, lightsForced: null, lights: [], objs: [], objHidden: 0, inks: new Map(), inkHidden: 0, lastLightScan: -1e9, keep: [], warmed: 0,
  view: { x: 0, z: 0, fx: 0, fz: 1, cosH: -1, half: Math.PI, full: true, rawFull: true, box: null },
  gt: null, frameN: 0, hiWins: 0, loWins: 0, lastDyn: -1e9, loNeed: 0, probe: 0, pace: 0, paceRaf: 0, rafDts: [], timing: true, ctxLost: false, stats: { cullMs: 0, grassMs: 0, objMs: 0 },
  shadowCache: true, _shadowForced: 0, _shValid: false, _shSig: [], _shCur: null, _shTol: null, _shSun: { dx: 0, dy: 0, dz: 0, tx: 0, ty: 0, tz: 0 }, _shCasters: null, _shCastersDirty: true, _shWatched: null, _shDirtyFn: null, shadowSkips: 0, shadowDraws: 0,
  attach(game) {
    this.game = game;
    const sky = game.sky, S = game.settings;
    if (sky && sky.sun && sky.sun.shadow) sky.sun.shadow.camera.layers.enable(LAYER_SHADOW);
    game.camera.far = TP.far; game.camera.updateProjectionMatrix();
    try { this.grass = new NearGrass(game); } catch (e) { this.grass = null; if (G.debugOn) console.warn('[Starseed] near grass off', e); }
    this.scanObjects();
    this.applyQuality(true);
    S.on('quality', () => this.applyQuality());
    S.on('dynRes', (on) => { if (!on) this.setDyn(1); });
    // GPU time of the main pass (dynamic resolution). TIME_ELAPSED queries cannot nest: skipped while G.debug.perf runs
    // its own timer (game.gpuT) and for any other scene (title, viewmodel pass). Below dyn 1 the main pass is drawn scaled
    const r = game.renderer, orig = r.render.bind(r);
    this.gt = new GpuTimer(r.getContext());
    // r4: a lost / restored context — the timer heals itself (gpu-timer.js); dynamic resolution starts over at full size
    // (it held whatever scale it had for the rest of the session: no sample ever arrived again)
    r.domElement.addEventListener('webglcontextlost', () => this.contextLost());
    r.domElement.addEventListener('webglcontextrestored', () => this.contextRestored());
    this.up = this.makeUpscaler();
    r.render = (scene, camera) => {
      const main = scene === game.scene && r.getRenderTarget() === null;
      const on = main && this.timing && this.gt.ok && !game.gpuT && !this.gt.open && (this.frameN++ & 1) === 0;
      if (on) this.gt.begin('f');
      if (main && this.dyn < 1) this.renderScaled(orig, scene, camera); else { orig(scene, camera); if (main) this.pass = null; }
      if (on) this.gt.end('f');
    };
    // shadow-depth programs: three copies every caster's map onto its shared depth material, also without an alpha test
    // (where the depth shader never reads it), and re-picks that material's program only when the instancing flags flip
    // between two casters, so the variant a frame needed depended on the draw order (Pip's body after an instanced layer
    // compiled a "depth + map" program at the first hilltop view). Without an alpha test a depth material now carries no
    // map: the variants are instancing × instance colour × side, all drawn by the boot warm-up (warmDepth)
    // shadow cache (live play only): the shadow pass is skipped while nothing in the sun's box changed (shadowSkip)
    this.wrapShadowMap();
    const rbd = r.renderBufferDirect;
    r.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      if ((material.isMeshDepthMaterial || material.isMeshDistanceMaterial) && (material.map || material.alphaMap) && !(material.alphaTest > 0) && !material.alphaHash) { material.map = null; material.alphaMap = null; }
      return rbd.apply(this, arguments);
    };
    this.onResize();
    game.registerDebug('perf', this.debugApi());
  },
  /** S-020: what WP7 reads from the world: the near grass grows from W, and the object culler and the light list are
   *  scanned again at the next frame (the new Scenery's root, and what the modules after this one build in their own
   *  onWorld) */
  onWorld(W) {
    if (this.grass) this.grass.setWorld(W);
    this.game.scenery?.setGroundCards?.(this.grassOn && this.grass?.cards && this.grass.tint);
    this._objScan = 0;
    this.lastLightScan = -1e9;
    if (this._shCasters) this._shCasters.length = 0;
    this._shCastersDirty = true;
    this._shValid = false;
  },
  onResize() { const r = this.game.renderer; r.getDrawingBufferSize(_sz); setBufferSize(_sz.x, _sz.y); },
  contextLost() { this.ctxLost = true; this._shValid = false; },
  wrapShadowMap() {
    const sm = this.game.renderer.shadowMap;
    if (!sm || sm._wp7Wrapped) return;
    const smRender = sm.render, self = this;
    sm.render = function (lights, scene, camera) {
      if (self.shadowSkip(lights, scene)) { self.shadowSkips++; return; }
      return smRender.apply(this, arguments);
    };
    sm._wp7Wrapped = true;
  },
  contextRestored() {
    this.ctxLost = false; this.setDyn(1); this.pass = null; this._shValid = false; this._shadowForced = 2;
    this.wrapShadowMap();
    // the upscale copy is re-made at the canvas size (a restored context re-uploads a texture at its image size)
    if (this.up && this.up.tex) { this.up.tex.dispose(); this.up.tex = null; }
    this.hiWins = this.loWins = 0; this.lastDyn = -1e9; this.rafDts.length = 0;
    this.loNeed = this.probe = 0;
    if (this.gt) this.gt.samples.f = [];
    this.onResize();
  },
  onTitle() { if (this.grass) this.grass.clear(); this.watchPace(); },
  /** The title draws no 3D, so its frame intervals are the display's own pace (60 Hz, 50 Hz, a 30 fps power-saver cap).
   *  Without the GPU timer, dynamic resolution judges frames against it (perf/dynres.js): a display slower than 60 Hz
   *  must not read as a slow GPU. Sampled until the session starts; the last dynPaceN intervals count. Not inside a
   *  frame: Safari runs an embedded page at 30 fps until its first click, which is the one that starts the session */
  watchPace() {
    if (this.paceRaf || typeof requestAnimationFrame !== 'function' || window.parent !== window) return;
    const dts = [];
    let last = 0;
    const tick = (t) => {
      if (this.game.state !== 'title') { this.paceRaf = 0; this.pace = titlePace(dts, TP) || this.pace; return; }
      if (last) { dts.push(t - last); if (dts.length > TP.dynPaceN) dts.shift(); }
      last = t;
      this.paceRaf = requestAnimationFrame(tick);
    };
    this.paceRaf = requestAnimationFrame(tick);
  },

  // ------------------------------------------------------------------ per frame (render side, after the view)
  afterCamera(alpha, dt) {
    const game = this.game, cam = game.camera;
    const t0 = performance.now();
    // r3 canopy cutaway (toon.js CUTAWAY): on as the render camera leaves the FP eye (TP, the V blend, shots), off at the eye
    const ve = game.view && game.view.eye;
    U.uCutK.value = ve ? smooth(TP.cutaway.on[0], TP.cutaway.on[1], cam.position.distanceTo(ve)) : 0;
    // r4: the view's forward in the ground plane and Pip's depth along it (TP ≈ the arm; a shot: wherever he stands, at
    // least depthMin): trees at or past it keep their crowns. Looking straight down: no depth limit
    if (U.uCutK.value > 0) {
      cam.getWorldDirection(_d);
      const fl = Math.hypot(_d.x, _d.z), P = game.player && game.player.root.position, F = U.uCutFwd.value;
      if (fl < 0.05 || !P) F.set(0, 1, 1e3);
      else { const fx = _d.x / fl, fz = _d.z / fl; F.set(fx, fz, Math.max(TP.cutaway.depthMin, (P.x - cam.position.x) * fx + (P.z - cam.position.z) * fz)); }
    }
    this.computeView(cam);
    if (game.scenery && game.scenery.cull) game.scenery.cull(this.view);
    const t1 = performance.now();
    this.stats.cullMs = t1 - t0;
    this.cullObjects(cam);
    this.cullInk(cam);
    this.updateLights();
    const t2 = performance.now();
    this.stats.objMs = t2 - t1;
    if (this.grass && this.grassOn) this.grass.update(cam, dt, false, this.view);
    this.stats.grassMs = performance.now() - t2;
  },
  /** the sword cuts near grass cards in its hit window (the same 3D swing volume as the cuttables; not while talking) */
  afterStep(dt) {
    const g = this.game, pl = g.player;
    if (this.grass && this.grassOn && pl && pl.attackActive && !g.ui.dlg && g.swingState) this.grass.cut(g, g.swingState(dt, this._sw || (this._sw = {})));
  },
  afterRender(renderer, dt) {
    if (!this.game.gpuT && (this.frameN & 3) === 0) this.gt.poll();
    this.dynamicRes(dt);
  },

  /** XZ cone of everything the camera can see: frustum edge samples (rays steeper than 40° down hit the ground within
   *  nearAll and are skipped), widened by coneMargin; `full` when a kept ray points sideways/back or up through the zenith */
  computeView(cam) {
    const v = this.view, tv = Math.tan((cam.fov * D2R) / 2), th = tv * cam.aspect;
    cam.getWorldDirection(_d);
    const fl = Math.sqrt(_d.x * _d.x + _d.z * _d.z);
    v.x = cam.position.x; v.z = cam.position.z;
    let full = fl < 1e-3, maxA = 0;
    if (!full) {
      v.fx = _d.x / fl; v.fz = _d.z / fl;
      _q.copy(cam.quaternion);
      for (let e = 0; e < 4 && !full; e++) {
        for (let i = 0; i <= 4; i++) {
          const t = -1 + (i / 4) * 2;
          const sx = e === 0 ? -1 : e === 1 ? 1 : t, sy = e === 2 ? -1 : e === 3 ? 1 : t;
          _r.set(sx * th, sy * tv, -1).applyQuaternion(_q);
          const l = _r.length(), h = Math.sqrt(_r.x * _r.x + _r.z * _r.z);
          if (_r.y < -0.643 * l) continue;                 // > 40° down: lands within a few metres (nearAll covers it)
          if (h < 0.05 * l) { full = true; break; }        // straight up
          const c = (_r.x * v.fx + _r.z * v.fz) / h;
          if (c <= 0.05) { full = true; break; }
          maxA = Math.max(maxA, Math.acos(Math.min(1, c)));
        }
      }
    }
    const half = maxA + TP.coneMargin * D2R;
    v.rawFull = full;
    v.full = full || half >= Math.PI * 0.98;
    v.half = maxA; v.cosH = v.full ? -1 : Math.cos(half);
    v.box = this.lightBox(v.box);
    return v;
  },
  /** the sun's orthographic shadow box in light space (camera at sun.position looking at sun.target, up +Y) */
  lightBox(out) {
    const sun = this.game.sky && this.game.sky.sun;
    if (!sun || !sun.castShadow || !sun.target) return null;
    const c = sun.shadow.camera, T = sun.target.position, P = sun.position;
    _z.subVectors(P, T); if (_z.lengthSq() < 1e-6) return null; _z.normalize();
    _x.set(0, 1, 0).cross(_z); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize();
    _y.crossVectors(_z, _x);
    const o = out || {};
    o.tx = T.x; o.ty = T.y; o.tz = T.z; o.ax = _x.x; o.ay = _x.y; o.az = _x.z; o.bx = _y.x; o.by = _y.y; o.bz = _y.z;
    o.E = Math.max(Math.abs(c.left), Math.abs(c.right), Math.abs(c.top), Math.abs(c.bottom));
    return o;
  },

  // ------------------------------------------------------------------ point lights only at night (arch §9.2-6)
  scanLights(force) {
    const now = performance.now();
    if (!force && now - this.lastLightScan < 2000) return;
    this.lastLightScan = now;
    const L = [];
    this.game.scene.traverse((o) => { if ((o.isPointLight || o.isSpotLight) && !o.userData.alwaysOn) L.push(o); });
    if (L.length !== this.lights.length && this.lightsOn !== null) for (const l of L) l.visible = this.lightsOn;
    this.lights = L;
  },
  updateLights() {
    this.scanLights(false);
    if (this.lightsForced !== null) { if (this.lightsOn !== this.lightsForced) this.setLights(this.lightsForced); return; }   // G.debug.perf.lights(on)
    // S-050: an interior (a dungeon) keeps its torches lit at any hour; S-057: so does a light the Lantern holds (the whole
    // pool, the set warmed at boot: one light alone would be a third light count, and every lit program compiled again)
    const W = this.game.world, inside = !!(W && W.palette && W.palette.interior) || !!(this.game.sky && this.game.sky.lightHeld);
    const n = inside ? 1 : this.game.sky ? this.game.sky.night || 0 : 0;
    const on = this.lightsOn ? n > 0.012 : n >= 0.02;
    if (on === this.lightsOn) return;
    this.lightsOn = on;
    for (const l of this.lights) l.visible = on;
  },
  setLights(on) { this.lightsOn = on; for (const l of this.lights) l.visible = on; },

  // ------------------------------------------------------------------ generic object culler (C10)
  /** every Object3D in the scene (any depth) that carries userData.cull = { dist, fade } (dist: Infinity = never), plus the
   *  direct children of scenery.root without it, classified by bounding radius (TUNE.perf.objCull). Instanced meshes manage
   *  themselves (scatter layers, near grass) unless they carry userData.cull. Re-scanned every objScanEvery s */
  scanObjects() {
    const game = this.game, root = game.scenery && game.scenery.root, list = [], lights = [], inks = new Map();
    const add = (o, auto) => {
      const c = o.userData.cull;
      if (!c && (!auto || o.isInstancedMesh || o.isLight || o.isCamera)) return;
      let e = o.userData._wp7;
      if (!e) {
        o.updateWorldMatrix(true, true);
        _b.setFromObject(o);                       // instance-aware for instanced meshes
        const r = _b.isEmpty() ? 0 : _b.getSize(_w).length() / 2, m = o.matrixWorld.elements;
        // spread out (r2): bounds reaching farther than objSpread from the origin (WP9 puts every lamp / edge stone / sign
        // board of the island in one instanced or merged mesh with its origin at the island centre). Measured by its
        // nearest point and only hidden: by the origin, all of them shrank toward the centre and vanished 60–120 m out,
        // also the ones beside Pip
        let spread = null;
        if (!_b.isEmpty()) { _b.getCenter(_w); const dx = _w.x - m[12], dz = _w.z - m[14]; if (r > TP.objSpread || Math.sqrt(dx * dx + dz * dz) > TP.objSpread) spread = { dx, dz, r }; }
        e = o.userData._wp7 = { r, spread, hid: false, k: 1, base: null, set: null, own: false };
      }
      let dist = c && c.dist != null ? +c.dist : Infinity;
      if (!c) for (const [rr, d] of TP.objCull) if (e.r <= rr) { dist = d; break; }
      e.dist = dist;
      // the visible accessor only on what the culler can hide (a never-culled object keeps three's plain property: its
      // `visible` reads stay plain field reads in every traversal)
      if (!e.own && (dist !== Infinity || e.hid)) { ownVisible(o, e); e.own = true; }
      // the scale fade only where the owner asked for it (userData.cull.fade > 0): an auto-classified object (a chest) is
      // only hidden, beyond dist + 3 m, so nothing that measures it (bounding boxes, tests) ever sees a shrunken copy
      e.fade = c && c.fade > 0 && !e.spread ? +c.fade : 0;
      if (dist !== Infinity || e.hid || e.k < 1) list.push(o);
    };
    if (root) for (const o of root.children) add(o, true);
    game.scene.traverse((o) => {
      if ((o.isPointLight || o.isSpotLight) && !o.userData.alwaysOn) lights.push(o);
      if (o !== game.scene && o.parent !== root && o.userData.cull) add(o, false);
      if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.material && o.material.userData && o.material.userData.px > 0 && o.geometry) inks.set(o, this.inks.get(o) || { mask: o.layers.mask, hid: false });
    });
    for (const [o, e] of this.inks) if (e.hid && !inks.has(o)) o.layers.mask = e.mask;
    this.inks = inks;
    // an object that left the scene (or the culler) while culled gets its own visibility and scale back
    const inList = new Set(list);
    for (const o of this.objs) if (!inList.has(o)) release(o);
    this.objs = list;
    const now = performance.now();
    this._objScan = now;
    if (lights.length !== this.lights.length && this.lightsOn !== null) for (const l of lights) l.visible = this.lightsOn;
    this.lights = lights;
    this.lastLightScan = now;
    this._shCastersDirty = true;
  },
  /** per frame: hide what is beyond its dist (+ 3 m without a fade); shrink what is inside its fade band (scale × k, the
   *  owner's own scale kept: a scale the owner changes meanwhile becomes the new base). Hiding never writes the owner's
   *  `visible`: a tracked object's visible reads "owner's value and not culled", so an owner that hides an object while
   *  it is culled keeps it hidden */
  cullObjects(cam) {
    if (performance.now() - (this._objScan || 0) > TP.objScanEvery * 1000) this.scanObjects();
    const off = this.game.scenery && this.game.scenery.cullOff, cx = cam.position.x, cz = cam.position.z;
    let hidden = 0;
    for (const o of this.objs) {
      const e = o.userData._wp7;
      if (!e) continue;
      const m = o.matrixWorld.elements, sp = e.spread;
      let ex = m[12] - cx, ez = m[14] - cz;
      if (sp) { ex += sp.dx; ez += sp.dz; }
      const d = sp ? Math.max(0, Math.sqrt(ex * ex + ez * ez) - sp.r) : Math.sqrt(ex * ex + ez * ez);
      const k = off || e.dist === Infinity ? 1 : e.fade > 0 ? 1 - smooth(e.dist - e.fade, e.dist, d) : d > e.dist ? 0 : 1;
      if (k <= 0.01) { if (!e.hid && d > e.dist + (e.fade > 0 ? 0 : 3)) e.hid = true; }
      else if (e.hid) e.hid = false;
      if (e.fade > 0 && (k < 1 || e.k < 1)) {
        if (e.set && !o.scale.equals(e.set)) e.base = null;          // the owner changed the scale: that is the new base
        if (!e.base) e.base = o.scale.clone();
        if (k >= 1) { o.scale.copy(e.base); e.base = null; e.set = null; }
        else { o.scale.copy(e.base).multiplyScalar(Math.max(k, 1e-3)); (e.set || (e.set = new THREE.Vector3())).copy(o.scale); }
      }
      e.k = k;
      if (e.hid) hidden++;
    }
    this.objHidden = hidden;
  },

  /** S-087: the ink of a single mesh (toon.js outlineMat in its pixel mode) fades to nothing over its material's `far` band,
   *  by view depth: past the band's end every fragment is discarded, so the whole draw is for nothing. Such a line is
   *  taken off the camera's layers while the nearest point of its hull (its bounding sphere, INK_MARGIN m to spare for the
   *  frame its matrix is behind) lies beyond that depth. No pixel changes. Instanced hulls fade by each instance's
   *  distance: their owners cull those (scatter.js, world-mod.js spanCull) */
  cullInk(cam) {
    const off = this.game.scenery && this.game.scenery.cullOff, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
    let n = 0;
    cam.getWorldDirection(_d);
    for (const [o, e] of this.inks) {
      const g = o.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const S = g.boundingSphere, m = o.matrixWorld.elements;
      _w.copy(S.center).applyMatrix4(o.matrixWorld);
      const k = Math.sqrt(Math.max(m[0] * m[0] + m[1] * m[1] + m[2] * m[2], m[4] * m[4] + m[5] * m[5] + m[6] * m[6], m[8] * m[8] + m[9] * m[9] + m[10] * m[10]));
      const near = (_w.x - cx) * _d.x + (_w.y - cy) * _d.y + (_w.z - cz) * _d.z - S.radius * k, hid = !off && near > o.material.userData.far.value.y + INK_MARGIN;
      if (e.hid && o.layers.mask !== 1 << INK_LAYER) { e.mask = o.layers.mask; e.hid = false; }   // its owner moved it to another layer meanwhile
      if (hid !== e.hid) { if (hid) { e.mask = o.layers.mask; o.layers.set(INK_LAYER); } else o.layers.mask = e.mask; e.hid = hid; }
      if (hid) n++;
    }
    this.inkHidden = n;
  },

  // ------------------------------------------------------------------ shadow cache
  /** called by the wrapped renderer.shadowMap.render (matrices are up to date there): true = the shadow map still holds
   *  this frame's shadows (skip the pass). Only in live play (main.js marks its rAF frames game.liveFrame), never under
   *  the manual clock, while G.debug.perf samples (game.gpuT) or after a context loss; anything else draws it every time
   *  and the next live frame draws it again before it may skip. The shadow matrix is only updated by a drawn pass, so a
   *  skipped frame samples the map with the matrix it was drawn with */
  shadowSkip(lights, scene) {
    const game = this.game, r = game.renderer, sm = r.shadowMap;
    if (!sm.enabled || sm.autoUpdate === false || !lights || !lights.length) return false;   // nothing drawn either way (viewmodel pass, shots)
    if (!this.shadowCache || scene !== game.scene || !game.liveFrame || game.clock.manual || game.gpuT || this.ctxLost || sm.needsUpdate || lights.length !== 1) { this._shValid = false; return false; }
    const sun = lights[0], sh = sun.shadow;
    if (!sh || !sh.map || sun !== (game.sky && game.sky.sun) || !sun.target) { this._shValid = false; return false; }
    if (this._shadowForced > 0) { this._shadowForced--; this._shValid = false; }
    // the sun: its box moved by a quarter texel across the light, or it turned past SUN_EPS (along the light the box may
    // slide: the map holds the same depths relative to its own matrix)
    const P = sun.position, T = sun.target.position, S0 = this._shSun;
    let dx = P.x - T.x, dy = P.y - T.y, dz = P.z - T.z;
    const dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    dx /= dl; dy /= dl; dz /= dl;
    const c = sh.camera, E = Math.max(Math.abs(c.left), Math.abs(c.right), Math.abs(c.top), Math.abs(c.bottom)), texel = (2 * E) / Math.max(1, sh.mapSize.x);
    let sunSame = this._shValid;
    if (sunSame) {
      const ox = T.x - S0.tx, oy = T.y - S0.ty, oz = T.z - S0.tz, along = ox * dx + oy * dy + oz * dz;
      const px = ox - along * dx, py = oy - along * dy, pz = oz - along * dz, dot = dx * S0.dx + dy * S0.dy + dz * S0.dz;
      sunSame = px * px + py * py + pz * pz < (texel * 0.25) ** 2 && dot > Math.cos(SUN_EPS);
    }
    // every visible caster the sun's shadow camera draws, inside the box (a light-space square of E + its radius): its
    // matrix, geometry (id, draw range, positions), instances (count, matrix uploads), bones, morphs, material. Measured
    // only when the sun allows a skip; a draw measures (and keeps) it for the frames after
    if (sunSame && !this.shadowSig(sun, T, dx, dy, dz, E, sh.mapSize.x, sm.type, texel)) return true;
    if (!sunSame) this.shadowSig(sun, T, dx, dy, dz, E, sh.mapSize.x, sm.type, texel);   // (not measured above)
    this.shadowKeep();
    S0.dx = dx; S0.dy = dy; S0.dz = dz; S0.tx = T.x; S0.ty = T.y; S0.tz = T.z;
    this._shValid = true; this.shadowDraws++;
    return false;
  },
  /** flat cache of every shadow-casting mesh in `scene` with its ancestor chain (invalidated on any childadded/childremoved,
   *  onWorld, or scanObjects), so shadowSig never walks non-casting scene subtrees on live frames */
  rebuildShadowCasters(scene) {
    const casters = this._shCasters || (this._shCasters = []), watched = this._shWatched || (this._shWatched = new WeakSet());
    const onMut = this._shDirtyFn || (this._shDirtyFn = () => { this._shCastersDirty = true; });
    casters.length = 0;
    const walk = (o, anc) => {
      if (!watched.has(o)) { watched.add(o); o.addEventListener('childadded', onMut); o.addEventListener('childremoved', onMut); }
      if (o.castShadow && (o.isMesh || o.isLine || o.isPoints)) casters.push({ o, anc });
      const ch = o.children;
      if (!ch.length) return;
      const nextAnc = o === scene ? anc : anc.concat(o);
      for (let i = 0; i < ch.length; i++) walk(ch[i], nextAnc);
    };
    walk(scene, []);
    this._shCastersDirty = false;
    return casters;
  },
  /** this frame's caster signature against the one of the last drawn shadow map: true when a value moved past its
   *  tolerance (or the list changed). Ids, versions and counts must match exactly; a caster's matrix (and bones) may
   *  drift by under half a texel at its own size (an idle sway, a breathing NPC: the map would not change by a texel),
   *  measured from the drawn state, so a slow drift still redraws once it adds up. The drawn state is stored only when
   *  the map is drawn (keep = true on the caller's draw) */
  shadowSig(sun, T, lx, ly, lz, E, mapSize, type, texel) {
    const cur = this._shCur || (this._shCur = []), tol = this._shTol || (this._shTol = []), layers = sun.shadow.camera.layers, scene = this.game.scene;
    // light-space axes (the shadow camera looks from the sun at the target, up +Y)
    _x.set(0, 1, 0).cross(_z.set(lx, ly, lz)); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize();
    _y.crossVectors(_z, _x);
    const ax = _x.x, ay = _x.y, az = _x.z, bx = _y.x, by = _y.y, bz = _y.z, half = texel * 0.5;
    let n = 0;
    const put = (v, t) => { cur[n] = v; tol[n] = t; n++; };
    const mat = (e, tr) => { for (let k = 0; k < 11; k++) if (k !== 3 && k !== 7) put(e[k], tr); put(e[12], half); put(e[13], half); put(e[14], half); };
    put(mapSize, 0); put(type, 0);
    const casters = this._shCastersDirty || !this._shCasters ? this.rebuildShadowCasters(scene) : this._shCasters;
    if (scene.visible !== false) {
      for (let ci = 0; ci < casters.length; ci++) {
        const entry = casters[ci], o = entry.o;
        if (o.visible === false || !o.castShadow || !o.layers.test(layers)) continue;
        const anc = entry.anc;
        let vis = true;
        for (let a = 0; a < anc.length; a++) if (anc[a].visible === false) { vis = false; break; }
        if (!vis) continue;
        const m = o.matrixWorld.elements, g = o.geometry;
        let R = 1;
        if (!o.isInstancedMesh && g) {
          if (!g.boundingSphere) g.computeBoundingSphere();
          const bs = g.boundingSphere;
          const s2 = Math.max(m[0] * m[0] + m[1] * m[1] + m[2] * m[2], m[4] * m[4] + m[5] * m[5] + m[6] * m[6], m[8] * m[8] + m[9] * m[9] + m[10] * m[10]);
          R = (bs ? bs.radius + bs.center.length() : 0) * Math.sqrt(s2);
          const ox = m[12] - T.x, oy = m[13] - T.y, oz = m[14] - T.z, lim = E + R + 0.5;
          if (Math.abs(ox * ax + oy * ay + oz * az) > lim || Math.abs(ox * bx + oy * by + oz * bz) > lim) continue;
        }
        put(o.id, 0);
        // a rotation / scale element moved by d shifts the caster's far edge by about d × R; an instanced mesh (whole layers
        // of the island) is exact
        mat(m, o.isInstancedMesh ? 0 : half / Math.max(0.25, R));
        if (g) {
          put(g.id, 0); put(g.drawRange.start, 0); put(g.drawRange.count, 0);
          const pa = g.attributes.position; put(pa ? pa.version : -1, 0);
          if (g.isInstancedBufferGeometry) put(g.instanceCount, 0);
        }
        if (o.isInstancedMesh) { put(o.count, 0); put(o.instanceMatrix.version, 0); }
        const mt = o.material;
        if (mt && !Array.isArray(mt)) { put(mt.id, 0); put(mt.version, 0); put(mt.side, 0); }
        if (o.morphTargetInfluences) for (let k = 0; k < o.morphTargetInfluences.length; k++) put(o.morphTargetInfluences[k], 0.02);
        if (o.isSkinnedMesh && o.skeleton) { const B = o.skeleton.bones; for (let b = 0; b < B.length; b++) mat(B[b].matrixWorld.elements, half / Math.max(0.25, R)); }
      }
    }
    cur.length = n; tol.length = n;
    const sig = this._shSig;
    if (sig.length !== n) return true;
    for (let i = 0; i < n; i++) { const v = cur[i], w = sig[i]; if (v === w) continue; const d = v - w; if (!(d <= tol[i] && -d <= tol[i])) return true; }   // (Infinity = Infinity: a full draw range)
    return false;
  },
  /** the drawn state: this frame's signature becomes the one later frames compare against */
  shadowKeep() { const c = this._shCur, s = this._shSig; s.length = c.length; for (let i = 0; i < c.length; i++) s[i] = c[i]; },

  // ------------------------------------------------------------------ resolution
  applyQuality(first = false) {
    const q = this.game.settings.get('quality'), sky = this.game.sky;
    this.grassOn = q !== 'low';
    if (this.grass) this.grass.setEnabled(this.grassOn);
    this.game.scenery?.setGroundCards?.(this.grassOn && this.grass?.cards && this.grass.tint);
    const sz = q === 'low' ? TP.shadowLow : TP.shadowHigh, sh = sky && sky.sun && sky.sun.shadow;
    if (sh && sh.mapSize.x !== sz) { sh.mapSize.set(sz, sz); if (sh.map) { sh.map.dispose(); sh.map = null; } }
    this._shValid = false;
    if (!first) this.applyDpr();
  },
  /** dynamic resolution scale of the main pass (no canvas work: the next main pass is drawn at that size) */
  setDyn(k) { this.dyn = clampDyn(k, TP); return this.dyn; },
  /** the canvas pixel ratio: the quality's cap (a settings change re-allocates the canvas once; dynamic resolution never does) */
  applyDpr() {
    const game = this.game, r = game.renderer, pr = dprFor(game.settings.get('quality'));
    if (Math.abs(r.getPixelRatio() - pr) < 1e-3) return;
    if (pr < r.getPixelRatio()) this.loNeed = this.probe = 0;   // fewer pixels: what the untimed probes learned is void
    const w = window.innerWidth, h = window.innerHeight;
    r.setPixelRatio(pr); r.setSize(w, h);
    game.view.onResize(w, h);
    game.onResize(w, h);
  },
  /** the quad that stretches the scaled main pass over the canvas (its program is compiled by the boot warm-up) */
  makeUpscaler() {
    const mat = new THREE.ShaderMaterial({
      // uUvScale: the drawn w × h corner of the canvas-sized copy; uUvMax: its last texel centres (no bilinear bleed of
      // the stale rest of the copy along the top / right edge)
      uniforms: { tMain: { value: null }, uUvScale: { value: new THREE.Vector2(1, 1) }, uUvMax: { value: new THREE.Vector2(1, 1) } }, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'uniform vec2 uUvScale; varying vec2 vU; void main() { vU = uv * uUvScale; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      // the copy already holds tone-mapped sRGB output: written back as is
      fragmentShader: 'uniform sampler2D tMain; uniform vec2 uUvMax; varying vec2 vU; void main() { gl_FragColor = texture2D(tMain, min(vU, uUvMax)); }',
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    return { mat, scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), tex: null, W: 0, H: 0 };
  },
  /** main pass at dyn < 1: drawn into the lower-left w × h of the canvas (outline px, particle sizes and the occluder
   *  circle follow that size; scissored, so its clear touches only that corner), copied into the corner of one
   *  canvas-sized texture (allocated once per canvas size: a step allocates nothing) and stretched over the whole canvas
   *  (bilinear); later passes (viewmodel, item-get) draw at full size on top */
  renderScaled(orig, scene, camera) {
    const r = this.game.renderer, up = this.up, pr = r.getPixelRatio();
    r.getDrawingBufferSize(_sz);
    const W = _sz.x, H = _sz.y, w = Math.max(1, Math.round(W * this.dyn)), h = Math.max(1, Math.round(H * this.dyn));
    if (!up.tex || up.W !== W || up.H !== H) {
      if (up.tex) up.tex.dispose();
      up.tex = new THREE.FramebufferTexture(W, H);
      up.tex.minFilter = up.tex.magFilter = THREE.LinearFilter;
      up.tex.generateMipmaps = false;
      up.W = W; up.H = H;
      r.initTexture(up.tex);                   // storage at the full W × H now (the copy below names only the w × h corner)
      up.mat.uniforms.tMain.value = up.tex;
    }
    const vp = r.getViewport(_vp), sc = r.getScissor(_sc), st = r.getScissorTest(), oc = U.uOccC.value, ox = oc.x, oy = oc.y, oR = U.uOccR.value;
    setBufferSize(w, h, h / H);
    oc.set(ox * (w / W), oy * (h / H)); U.uOccR.value = oR * (h / H);
    r.setViewport(0, 0, w / pr, h / pr);
    r.setScissor(0, 0, w / pr, h / pr); r.setScissorTest(true);
    try {
      orig(scene, camera);
      // copyFramebufferToTexture copies image.width × image.height from (0, 0): the image names the w × h corner for the
      // copy only (the storage stays W × H; the texture's version is unchanged, so nothing is re-uploaded)
      const img = up.tex.image;
      img.width = w; img.height = h;
      try { r.copyFramebufferToTexture(up.tex); } finally { img.width = W; img.height = H; }
    } finally {
      r.setViewport(vp); r.setScissor(sc); r.setScissorTest(st); setBufferSize(W, H); oc.set(ox, oy); U.uOccR.value = oR;
    }
    up.mat.uniforms.uUvScale.value.set(w / W, h / H);
    up.mat.uniforms.uUvMax.value.set((w - 0.5) / W, (h - 0.5) / H);
    const ac = r.autoClear;
    r.autoClear = false;
    try { orig(up.scene, up.cam); } finally { r.autoClear = ac; }
    this.pass = [w, h];
  },
  dynamicRes(dt) {
    const game = this.game, S0 = game.settings.get('dynRes') !== false, now = performance.now();
    const on = S0 && !this.dynHold && !this.ctxLost && !game.gpuT && !game.clock.manual && game.inControl;
    if (!on) {
      // (untimed, the on-time count survives a menu or a dialogue: a backed-off probe can need a minute of them)
      this.gt.samples.f = []; this.rafDts.length = 0; this.hiWins = 0; if (this.gt.ok) this.loWins = 0;
      if (game.gpuT || !S0 || game.clock.manual) { this.probe = 0; if (!this.dynHold && this.dyn !== 1) this.setDyn(1); }   // measurements and tests run at full res
      else if (!this.dynHold && !this.ctxLost) { const k = dynPause(this, this.gt.ok, TP); if (k !== this.dyn) this.setDyn(k); }   // only play paused
      return;
    }
    const S = this.gt.ok ? (this.gt.samples.f || (this.gt.samples.f = [])) : this.rafDts;
    if (!this.gt.ok && dt > 0) this.rafDts.push(dt * 1000);
    if (S.length < TP.dynEvery) return;
    // the decision (bands, the untimed pace and its probes): perf/dynres.js, on this module's own fields
    const k = dynDecide(this, S, this.gt.ok, now, TP);
    S.length = 0;
    if (k !== this.dyn) this.setDyn(k);
  },

  // ------------------------------------------------------------------ boot warm-up (main.js renderer setup)
  /** compile every program the first minutes can need and upload every buffer / texture: each mesh is drawn once per
   *  point-light set (day / night) with frustum culling off and every layer on (tree proxies + hulls, near grass, shadow-only
   *  casters, objects behind the boot camera, bosses in their arenas), so the shadow-depth variants of every caster exist
   *  too, plus the dynamic-resolution quad. KHR_parallel_shader_compile is unsupported here: a program compiled later is a
   *  synchronous hitch. Instanced meshes draw one instance and the main view a 16 px corner (programs and uploads do not
   *  depend on either), so the GPU is not left chewing on four full-island frames when the title comes up.
   *  `between(lightsOn)` (async, optional) runs after each light set: main.js moves the loading bar there. `roots` (an
   *  Object3D or a list; default the scene) limits the forcing above to what is new (a realm swap's view, S-021): the
   *  rest of the scene draws as it is, its programs already warm */
  async warmup(renderer, scene, camera, between = null, roots = null, opts = null) {
    const game = this.game;
    // opts.sets: the point-light sets to warm (default both, night first; the boot's pre-title pass warms only the day
    // set, warmLate the rest after the title is up)
    const sets = (opts && opts.sets) || [true, false];
    // KHR_parallel_shader_compile (most desktop GPUs; not SwiftShader / this laptop's ANGLE-Vulkan): at boot (a `between`
    // callback, nothing else drawing) the light sets and the upscaler are compiled at once and awaited while the driver
    // links them in parallel; the draws below then only pick the ready programs. In play (a realm swap, a rebuild:
    // no `between`) it stays synchronous, since the scene is in its warm-up state until the end of this call
    const par = !!between && game.state !== 'play' && parallelCompile(renderer);
    const dw = this.warmDepth();
    try {
      if (par) {
        try {
          const ps = [];
          for (const on of sets) { this.setLights(on); ps.push(renderer.compileAsync(scene, camera)); }
          ps.push(renderer.compileAsync(this.up.scene, this.up.cam));
          await Promise.all(ps);
        } catch (e) { /* the draws below compile */ }
      }
      for (const on of sets) {
        this.drawSet(renderer, scene, camera, on, roots, par ? null : 'compile', dw);
        if (between) await between(on, par);   // par: the compile already yielded to the browser (no extra frame needed)
      }
      if (!par) try { renderer.compile(this.up.scene, this.up.cam); } catch (e) { /* first scaled frame compiles */ }
    } finally {
      dw.dispose();
    }
    this.lightsOn = null;
    this.updateLights();
    this.warmed = renderer.info.programs.length;
  },
  /** one forced draw of the scene with point-light set `on`: every mesh under `roots` (default the scene) drawn once with
   *  frustum culling off and every layer on, instanced meshes at one instance, into a 16 px corner (programs, uploads,
   *  VAOs and the shadow-depth variants of every caster; programs and uploads depend on neither the count nor the size).
   *  `compile` = 'compile' compiles the set first (a synchronous renderer.compile). `dw` (warmDepth) joins the shadow
   *  pass only. Everything is put back before it returns, so a frame may run between two calls */
  drawSet(renderer, scene, camera, on, roots = null, compile = null, dw = null) {
    const game = this.game;
    this.computeView(camera);
    if (game.scenery && game.scenery.cull) game.scenery.cull(this.view, true);
    if (this.grass) this.grass.update(camera, 0, true, this.view);
    this.scanLights(true);
    const counts = new Map(), forced = [], culled = [];
    for (const root of roots ? [].concat(roots) : [scene]) root.traverse((o) => {
      // hidden instanced meshes, the near grass and objects their owner shows later (userData.warm: S-011's healed parts)
      // (S-073: one the culler is hiding is let go for the draw, and gets back its owner's own value, not what the two together read)
      if ((o.isInstancedMesh || o.userData.grass || o.userData.warm) && !o.visible) {
        const e = o.userData._wp7, own = !!e && e.own;
        forced.push([o, own ? e.vis : false, own && e.hid]);
        if (own) e.hid = false;
        o.visible = true;
      }
      if (o.isInstancedMesh) { counts.set(o, o.count); o.count = 1; }
      else if (o.geometry && o.geometry.isInstancedBufferGeometry) { counts.set(o, o.geometry.instanceCount); o.geometry.instanceCount = 1; }
      if ((o.isMesh || o.isPoints || o.isLine) && o.frustumCulled) { culled.push(o); o.frustumCulled = false; }
    });
    const mask = camera.layers.mask, vp = renderer.getViewport(_vpW), pr = renderer.getPixelRatio();
    const sc = game.sky && game.sky.sun && game.sky.sun.shadow ? game.sky.sun.shadow.camera : null;
    camera.layers.enableAll();
    camera.layers.disable(WARM_LAYER);
    renderer.setViewport(0, 0, 16 / pr, 16 / pr);
    if (dw && sc) sc.layers.enable(WARM_LAYER);
    try {
      this.setLights(on);
      if (compile) try { renderer.compile(scene, camera); } catch (e) { /* the draw compiles */ }
      if (dw) scene.add(dw.group);     // after compile(): only the shadow pass draws these (their own materials never compile)
      try { renderer.render(scene, camera); } finally { if (dw) scene.remove(dw.group); }
    } finally {
      camera.layers.mask = mask;
      if (sc) sc.layers.disable(WARM_LAYER);
      renderer.setViewport(vp);
      for (const [o, vis, hid] of forced) { o.visible = vis; if (hid) o.userData._wp7.hid = true; }
      for (const [o, c] of counts) { if (o.isInstancedMesh) o.count = c; else o.geometry.instanceCount = c; }
      for (const o of culled) o.frustumCulled = true;
    }
  },
  /** Wave 3 boot split: the half of the warm-up the title does not need, run after it is up. main.js warms the day set
   *  before the title (warmup(…, { sets: [false] })); this one builds the warm actors (`o.build`: one function per
   *  actor or batch: enemies, bosses, telegraphs, footprints), compiles the night set for the whole scene and the day set
   *  again (only the new actors find no program), draws the night set once (drawSet), then runs `o.teardown` under
   *  keepPrograms and puts the lights back (`o.onDone` after).
   *  The work comes in slices of about `o.budget` ms (default 12) with a macrotask between them, so the title keeps its
   *  frames and input; each compile slice links its programs at once (getUniforms), so a slice costs what it says. With
   *  KHR_parallel_shader_compile a set compiles with compileAsync instead (the driver links off the main thread).
   *  → { busy, finish(), done }: finish() runs whatever is left synchronously (game.startSession calls it, so play never
   *  starts with a cold program); done resolves when everything ran. No warm-up state survives between two slices (each
   *  one sets the light set and layers it needs and puts them back), so the title's frames in between draw as usual */
  warmLate(renderer, scene, camera, o = {}) {
    const self = this, budget = o.budget || 12;
    const ctl = { busy: true, sync: false, slices: 0, ms: 0, done: null, finish: null };
    const par = parallelCompile(renderer);
    function* steps() {
      for (const f of o.build || []) {
        try { f(); } catch (e) { if (G.debugOn) console.warn('[Starseed] late warm-up', e); }
        yield;
      }
      for (const on of [true, false]) {
        // the whole scene both times (only lit materials get a night program of their own: three keys an unlit one without
        // lights; by day only the warm actors are new, the rest finds its program in the cache)
        const objs = self.compileList([scene]);
        if (par && !ctl.sync) {
          self.setLights(on);
          const mask = camera.layers.mask;
          camera.layers.enableAll(); camera.layers.disable(WARM_LAYER);
          let p = null;
          try { p = renderer.compileAsync(compileGroup(objs), camera, scene); } catch (e) { /* the draw compiles */ } finally { camera.layers.mask = mask; _cg.children = []; self.lightsOn = null; self.updateLights(); }
          if (p) yield p.catch(() => {});
        } else {
          for (let i = 0; i < objs.length;) {
            const t0 = performance.now();
            do i = self.compileSlice(renderer, scene, camera, on, objs, i, ctl.sync ? objs.length - i : 1);
            while (i < objs.length && (ctl.sync || performance.now() - t0 < budget));
            yield;
          }
        }
        // one draw (the night set, everything forced): uploads, VAOs and the shadow-depth variants of the new casters (a
        // skinned boss, a see-through slime; three keys those without lights, so one set covers both). The day set needs
        // no draw of its own: compile() picks a program exactly as the draw would
        if (on) {
          try { self.drawSet(renderer, scene, camera, on); } catch (e) { if (G.debugOn) console.warn('[Starseed] late warm-up draw', e); }
          self.lightsOn = null; self.updateLights();
          yield;
        }
      }
      if (o.teardown) self.keepPrograms(o.teardown);
      if (self.grass && (self.game.state === 'title' || self.game.state === 'boot')) self.grass.clear();   // as onTitle left it: the near grass grows in play
      self.lightsOn = null;
      self.updateLights();
      self.warmed = renderer.info.programs.length;
    }
    const it = steps();
    let resolve;
    ctl.done = new Promise((r) => { resolve = r; });
    const end = () => { if (!ctl.busy) return; ctl.busy = false; if (o.onDone) try { o.onDone(ctl); } catch (e) { console.error('[Starseed]', e); } resolve(); };
    // one step; false once the steps ran out
    const step = () => {
      const t0 = performance.now();
      let r;
      try { r = it.next(); } catch (e) { console.error('[Starseed] late warm-up', e); r = { done: true }; }
      ctl.ms += performance.now() - t0; ctl.slices++;
      if (r.done) { end(); return null; }
      return r;
    };
    ctl.finish = () => {
      if (!ctl.busy) return false;
      ctl.sync = true;
      while (step());
      return true;
    };
    if (o.sync) {
      ctl.finish();
      return ctl;
    }
    (async () => {
      if (o.after) try { await o.after; } catch (e) { /* proceed */ }
      if (!ctl.busy || ctl.sync) return;
      await macrotask();
      while (ctl.busy && !ctl.sync) {
        const r = step();
        if (!r) return;
        if (r.value && typeof r.value.then === 'function') await r.value;
        await macrotask();
      }
    })();
    return ctl;
  },
  /** S-087b: a warm-up while the game is being played: a land's models and programs before he sails to it (js/land-ahead.js). One slice a frame, when its owner
   *  calls frame(budget ms), and nothing in between. `steps`: functions (put, own), or generators of them that yield where a frame may end: put(...objs) hands over
   *  stand-ins, own(x) → x what to dispose. Each step's stand-ins compile with both light sets, one new program a frame, and the next waits until the driver has
   *  linked it on its own thread; where it cannot (no KHR_parallel_shader_compile) nothing compiles, since a link would be a hitch, and only the models
   *  are made (`programs` false: the same by the owner's word).
   *  The compiling is against a scene of its own with the lights of each set (compileFor): the one being played never changes its lights. A finished step's stand-ins go
   *  at once, under keepPrograms and without their pictures, so nothing of them stays but the programs. `from`: the step to begin with.
   *  → { at (steps done), busy, frames, ms, worst (the longest slice, ms), waits (for the driver, now), programs, frame(), stop() } */
  warmAhead(renderer, scene, camera, steps, { from = 0, programs = true } = {}) {
    const self = this, par = programs && parallelCompile(renderer), rigs = new Map(), ctl = { at: from, busy: true, frames: 0, ms: 0, worst: 0, waits: false, programs: 0, frame: null, stop: null };
    let holder = null, owned = [], queue = [];
    const flush = () => { for (const f of queue.splice(0)) f(); };
    const own = (x) => { if (x) owned.push(x); return x; }, put = (...objs) => { holder.push(...objs); };
    const drop = () => {
      flush();   // (stopped in the middle of a program: it is made whole, or the swap would find it as it is)
      const L = owned; owned = []; holder = null;
      const n = self.keepPrograms(() => { for (const x of L) x.dispose(); });
      for (const m of n ? self.keep.slice(-n) : []) { m.map = null; for (const u of [m.uniforms, m.userData.uniforms]) for (const k in u || {}) if (u[k].value && u[k].value.isTexture) u[k].value = null; }
    };
    const NEXT = true;   // (yielded: this frame has had its share. Nothing yielded: it may go on while its budget lasts, so a long piece ends the slice it is in)
    function* run() {
      for (; ctl.at < steps.length; ctl.at++) {
        if (steps[ctl.at].veiled && !(ctl.at && steps[ctl.at - 1].veiled)) yield NEXT;   // (the first that waits for a still picture: whoever drives this looks before it is begun, js/land-ahead.js ready())
        holder = [];
        const it = steps[ctl.at](put, own);
        if (it && typeof it.next === 'function') while (!it.next().done) yield;
        yield;
        if (par) for (const on of [true, false]) for (const o of self.compileList(holder)) {
          const had = new Set(renderer.info.programs);
          queue = self.compileFor(renderer, camera, rigs, scene, on, o);
          const fresh = renderer.info.programs.filter((p) => !had.has(p));
          if (!fresh.length) { flush(); yield; continue; }
          ctl.programs += fresh.length;
          while (queue.length) { queue.shift()(); yield NEXT; }   // (each shader, and the link, in a frame of its own: the driver's process has the page's frames to draw between them)
          for (const p of fresh) { ctl.waits = true; do yield NEXT; while (p.isReady && !p.isReady()); ctl.waits = false; p.getUniforms(); p.getAttributes(); }   // (three asks for these at the first use: the wait for the link, had it not ended)
        }
        drop();
        yield;
      }
    }
    const it = run();
    ctl.frame = (budget = 2) => {
      if (!ctl.busy) return false;
      const t0 = performance.now();
      let r;
      try { do r = it.next(); while (!r.done && r.value !== NEXT && performance.now() - t0 < budget); } catch (e) {
        if (G.debugOn) console.warn('[Starseed] warm-up ahead', e);
        ctl.error = e; ctl.at = steps.length; r = { done: true };   // (as without it: the swap makes and compiles the rest)
      }
      const ms = performance.now() - t0;
      ctl.frames++; ctl.ms += ms;
      if (ms > ctl.worst) { ctl.worst = ms; ctl.worstAt = ctl.at; }
      if (r.done) ctl.stop();
      return ctl.busy;
    };
    ctl.stop = () => { if (!ctl.busy) return; ctl.busy = false; drop(); for (const S of rigs.values()) S.traverse((o) => { if (o.isLight && o.dispose) o.dispose(); }); rigs.clear(); };
    return ctl;
  },
  /** compile object `o` under light set `on` without waiting for its programs, and without giving the driver its shaders yet: → what is left to do, in order (every
   *  shader's compile, then the link of each program). Against a scene that has only that set's lights and the real one's fog */
  compileFor(renderer, camera, rigs, scene, on, o) {
    let S = rigs.get(on);
    if (!S) {
      rigs.set(on, (S = new THREE.Scene()));
      const was = this.lights.map((l) => l.visible);
      for (const l of this.lights) l.visible = on;
      scene.traverseVisible((l) => { if (l.isLight) { const q = l.clone(); q.children.length = 0; S.add(q); } });
      this.lights.forEach((l, i) => { l.visible = was[i]; });
    }
    S.fog = scene.fog; S.environment = scene.environment;
    const gl = renderer.getContext(), later = [], hold = (k) => { gl[k] = (x) => { later.push(() => { gl[k](x); gl.flush(); }); }; };
    hold('compileShader'); hold('linkProgram');
    try { renderer.compile(compileGroup([o]), camera, S); } finally { delete gl.compileShader; delete gl.linkProgram; _cg.children = []; }   // (the context's own methods again, its prototype's)
    return later;
  },
  /** the objects under `roots` to compile: the first one of each material × program-relevant shape (instancing, instance
   *  colour, skinning, morphs, geometry attributes); the forced draw after it covers anything this coarser key folds */
  compileList(roots) {
    const seen = new Set(), out = [];
    for (const root of roots) root.traverse((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material || !o.geometry) return;
      const g = o.geometry, ms = Array.isArray(o.material) ? o.material : [o.material];
      const shape = (o.isInstancedMesh ? 'i' : '') + (o.instanceColor ? 'c' : '') + (o.isSkinnedMesh ? 's' : '') + (o.isBatchedMesh ? 'b' : '') + (o.morphTargetInfluences ? 'm' : '') + '|' + attrKey(g);
      let fresh = false;
      for (const m of ms) { const k = m.id + shape; if (!seen.has(k)) { seen.add(k); fresh = true; } }
      if (fresh) out.push(o);
    });
    return out;
  },
  /** compile objs[i .. i + n) with point-light set `on` (the scene's lights) and wait for their programs to link → next i */
  compileSlice(renderer, scene, camera, on, objs, i, n) {
    const mask = camera.layers.mask, j = Math.min(objs.length, i + n);
    this.setLights(on);
    camera.layers.enableAll(); camera.layers.disable(WARM_LAYER);
    try {
      const mats = renderer.compile(compileGroup(objs.slice(i, j)), camera, scene);
      // three links lazily: the first use asks for the uniforms (the stall); asked here, so the slice pays it, not a frame
      for (const m of mats) { const p = renderer.properties.get(m).currentProgram; if (p && p.getUniforms) p.getUniforms(); }
    } catch (e) { /* the draw compiles */ } finally {
      camera.layers.mask = mask; _cg.children = [];
      this.lightsOn = null; this.updateLights();
    }
    return j;
  },
  /** casters that make the shared shadow-depth material pick every program variant it can need in play: three re-picks
   *  it when instancing or the instance colour flips between two casters, taking the side of the caster at hand, so a
   *  run where each of those flips happens once per side (front / back / double) compiles all of them, whatever order
   *  the scene draws its casters in. Tiny, far below the island, on a layer only the sun's shadow camera sees during the
   *  warm-up → { group, dispose() } */
  warmDepth() {
    const group = new THREE.Group(), geo = new THREE.BoxGeometry(0.01, 0.01, 0.01), mats = {}, objs = [];
    group.name = 'wp7-depth-warm';
    const one = (side, inst, color) => {
      const m = mats[side] || (mats[side] = new THREE.MeshBasicMaterial({ side }));
      const o = inst ? new THREE.InstancedMesh(geo, m, 1) : new THREE.Mesh(geo, m);
      if (inst) { o.setMatrixAt(0, new THREE.Matrix4()); if (color) o.setColorAt(0, new THREE.Color(1, 1, 1)); }
      o.castShadow = true; o.frustumCulled = false; o.layers.set(WARM_LAYER); o.position.set(0, -900, 0);
      group.add(o); objs.push(o);
    };
    one(THREE.FrontSide, true, false);
    for (const side of [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide]) { one(side, false, false); one(side, true, true); one(side, true, false); }
    return {
      group,
      dispose() { for (const o of objs) if (o.isInstancedMesh) o.dispose(); geo.dispose(); for (const k in mats) mats[k].dispose(); },
    };
  },
  /** run the owners' own teardown of the boot warm-up objects (Enemy.remove, Boss.remove, GroundFX.remove …: whatever they
   *  add, they clean up) while Material.dispose is held, so the warmed programs stay alive: the materials they would have
   *  disposed are kept here (never drawn again). Without this, the first slime / telegraph of a session recompiles */
  keepPrograms(fn) {
    const proto = THREE.Material.prototype, dispose = proto.dispose, kept = [];
    proto.dispose = function () { kept.push(this); };
    try { fn(); } catch (e) { if (G.debugOn) console.warn('[Starseed] warm-up teardown', e); } finally { proto.dispose = dispose; }
    this.keep.push(...kept);
    return kept.length;
  },

  // ------------------------------------------------------------------ debug
  debugApi() {
    const self = this;
    return {
      /** state snapshot: dpr, dynamic scale, light set, cull / pack stats, object culler, grass */
      state() {
        const g = self.game, sc = g.scenery;
        return {
          dpr: g.renderer.getPixelRatio(), dyn: self.dyn, dynHold: self.dynHold, dynPace: self.pace, dynWait: Math.max(TP.dynLoWins, self.loNeed || 0), pass: self.pass, quality: g.settings.get('quality'), lights: self.lightsOn, lightsForced: self.lightsForced, nLights: self.lights.length,
          view: { full: self.view.full, half: +(self.view.half / D2R).toFixed(1), cone: self.view.full ? 360 : +((Math.acos(self.view.cosH) / D2R) * 2).toFixed(1), box: !!self.view.box },
          cullOff: !!(sc && sc.cullOff), scatter: sc && sc.stats ? sc.stats() : null,
          objs: { tracked: self.objs.length, hidden: self.objHidden }, shadowCache: { on: self.shadowCache, skips: self.shadowSkips, draws: self.shadowDraws },
          grass: self.grass ? self.grass.info() : null, ms: { cull: +self.stats.cullMs.toFixed(3), obj: +self.stats.objMs.toFixed(3), grass: +self.stats.grassMs.toFixed(3) },
          far: g.camera.far, timer: self.gt.ok,
        };
      },
      /** culling / LOD on (default) or off (everything packed, full models: the "base" for A/B screenshots) */
      cull(on = true) { self.game.scenery.setBase(!on); return on; },
      /** dynamic resolution scale of the main pass (0.70–1.0) by hand, held (also under the manual clock) until dyn(null),
       *  which hands it back to the controller */
      dyn(k = null) { if (k == null) { self.dynHold = false; self.lastDyn = -1e9; return self.dyn; } self.dynHold = true; return self.setDyn(k); },
      /** force the point-light set (true night set, false day set) until lights(null) = automatic again */
      lights(on = null) { if (on == null) { self.lightsForced = null; self.lightsOn = null; self.updateLights(); } else { self.lightsForced = !!on; self.setLights(!!on); } return self.lightsOn; },
      grass(on = true) { if (self.grass) self.grass.setEnabled(on && self.game.settings.get('quality') !== 'low'); self.grassOn = !!on; return on; },
      repack() { const sc = self.game.scenery; sc.dirty = true; return true; },
      /** the live-play shadow cache on (default) / off (the shadow map drawn every frame); → { on, skips, draws } */
      shadowCache(on = null) { if (on != null) { self.shadowCache = !!on; self._shValid = false; } return { on: self.shadowCache, skips: self.shadowSkips, draws: self.shadowDraws }; },
    };
  },
};
export default perf;
