// Module kit (S-082a; docs/roadmap/bible/atlas-isles.md#shared): what glows on the Lamplighter kit. The stone and brass themselves
// are prop types (js/props-kit.js, drawn by Scenery.buildKit); this adds the benches' Spirals and the beacons' glass and light.
//  W.waystones: a bench's gold Spiral. Dull until Pip has found the bench (S.travel['bench:<realm>:b<n>']), then lamplit (INLAY.lit) with
//    a small glow. The first Sit (EV.BENCH, first) fills it from the centre outward over INLAY.fill s, once the player can see
//    it: in first person he sits with his back to it, so it waits until he looks round.
//  W.beacons: [{ id, kind: 'beacon' | 'lamp', x, z, y?, rot?, s?, lit?, needs? }], beacons and jetty lamps. y: where it stands when that is
//    not the ground; lit: true, false (default) or 'night' (a lamp that comes on at dusk); needs: a condition (js/cond.js) without
//    which it is neither drawn nor solid. A land's step drives one through
//    game.kit.beacon(id).setLit(on, animate): animate lights the panes one by one, clockwise, over KINDLE.panes s, then the glow
//    blooms over KINDLE.bloom s. Nothing here is saved: the step that owns a beacon sets it from its flag (its record's `lit` is
//    how a new world or session starts it).
//  One pooled light at most (sky.reserveLight): the nearest lit one's, while Pip is within LIGHT.near m of it and it is dark enough to
//    show (from dusk on, or indoors): held by day too it would keep all four lights of the pool in every shader for nothing.
//  bindSpiral(m): the Spiral on a material's map: the painted kit_spiral once it has landed, the drawn one until then (S-073's doors).
//  Three instanced meshes made once for the session, so a realm swap builds, frees and compiles nothing.
//  G.debug.kit: beacon(on, animate = true, id?) (the realm's first one without an id), state().
import * as THREE from 'three';
import { Assets } from './assets.js';
import { EV } from './events.js';
import { test as condTest } from './cond.js';
import { benchKey, benchNum } from './travel.js';
import { BEACON, BENCH, JETTY_LAMP, KIT, glowCanvas, inlayGeo, panesGeo, spiralCanvas } from './props-kit.js';
import { toonMat, U } from './toon.js';
import { TAU, clamp, lerp, smoothstep } from './util.js';

/** lit: the found Spiral's emissive strength; fill (s): the first Sit's; wait (s): once it is seen; see (m): how near that is;
 *  glow (m): its sprite across; far (m): over these the Spiral goes, as
 *  the bench's proxy (js/props-kit.js) takes over */
export const INLAY = { lit: 1.4, fill: 0.8, wait: 0.25, see: 14, glow: 0.6, far: [30, 36] };
/** s: the panes one by one, the bloom, and going out */
export const KINDLE = { panes: 1.2, bloom: 0.6, out: 0.4 };
/** the lit beacon's sprite (m across at scale 1), its breathing (± and s) and the part of it left by day */
export const GLOW = { size: 6, breath: 0.08, period: 3, day: 0.2 };
/** the pooled light: near (m, + 2 before it is let go), power, reach (m at scale 1), dusk: the night (0-1) from which it is held */
export const LIGHT = { near: 40, power: 4, reach: 15, decay: 1.3, dusk: 0.03 };
const CAP = 16, ID = 'kit';

const canvasTex = (c) => { if (!c) return null; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
let spiralFb = null;
const spiral = () => Assets.billboards.kit_spiral || spiralFb || (spiralFb = canvasTex(spiralCanvas()));
/** put the Spiral on material m's map (see the header) → off(), for a material that is disposed */
export function bindSpiral(m) {
  m.map = spiral();
  return Assets.onTex((k, t) => { if (k === 'kit_spiral' && t) m.map = t; });
}

/** the Spirals: a toon card whose gold lights up from the middle out (aFill 0..1) */
function inlayMat() {
  const m = toonMat({ vc: false, map: spiral(), rim: 0.3 });
  bindSpiral(m);
  m.alphaTest = 0.35;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (sh, r) {
    prev.call(this, sh, r);
    const c = new THREE.Color(KIT.lamp);
    sh.uniforms.uInlay = { value: c.setRGB(c.r ** 1.6, c.g ** 1.6, c.b ** 1.6).multiplyScalar(INLAY.lit) };   // (deeper than it looks: the tone mapping pales it to the lamp's own gold)
    sh.vertexShader = 'attribute float aFill; varying float vFill;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFill = aFill;');
    sh.fragmentShader = 'uniform vec3 uInlay; varying float vFill;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
      if (vFill > 0.0) {
        float iR = length(vMapUv - 0.5) * 2.0, iF = vFill * 1.15;
        float iGold = smoothstep(0.30, 0.50, diffuseColor.r - diffuseColor.b);
        float iOn = 1.0 - smoothstep(iF - 0.15, iF, iR);
        float iEdge = iOn * smoothstep(iF - 0.4, iF - 0.1, iR) * step(vFill, 0.999);   // brightest where the light has just come
        diffuseColor.rgb *= 1.0 - 0.8 * iGold * iOn;   // (lit by the sun as well it would only be white)
        totalEmissiveRadiance += uInlay * iGold * iOn * (1.0 + 0.8 * iEdge);
      }`);
  };
  m.customProgramCacheKey = function () { return key.call(this) + '|spiral'; };
  return m;
}
/** the panes and the light inside (panesGeo): smoky lilac glass until aLit (0..8, how many are lit) has passed them */
function paneMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uGlass: { value: new THREE.Color(KIT.glass) }, uLamp: { value: new THREE.Color(KIT.lamp) }, uCore: { value: new THREE.Color(KIT.core) }, uNight: { value: 0 } }]),
    vertexShader: /* glsl */`
      #include <common>
      #include <fog_pars_vertex>
      attribute float pane; attribute float disc; attribute float aLit;
      varying float vOn; varying float vDisc; varying float vRim; varying float vLight;
      void main() {
        float inner = step(7.5, pane);
        vOn = mix(clamp(aLit - pane, 0.0, 1.0), aLit / 8.0, inner);
        vLight = inner; vDisc = disc;
        vec3 p = position;
        if (inner > 0.5 && aLit < 0.01) p = vec3(0.0);   // no light inside a dark one
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
        vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal);
        vRim = 1.0 - abs(dot(n, normalize(mvPosition.xyz)));
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 uGlass, uLamp, uCore; uniform float uNight;
      varying float vOn; varying float vDisc; varying float vRim; varying float vLight;
      void main() {
        float day = mix(1.0, 0.3, uNight);
        vec3 dark = uGlass * day * (0.85 + 0.55 * vRim * vRim + 0.25 * (1.0 - vDisc));
        vec3 lit = mix(uLamp, uCore, max(vLight, 1.0 - vDisc));
        gl_FragColor = vec4(dark, 1.0);
        #include <tonemapping_fragment>
        gl_FragColor = vec4(mix(gl_FragColor.rgb, lit, vOn), mix(0.55, 0.96, max(vOn, vLight)));   // (the kit's own lamp colours: through the tone mapping, at 2.2, they came out white)
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
/** round glows that face the camera, one a slot: aGlow = (strength, the height it stands on: it fades out above the ground
 *  instead of being cut off by it) */
function glowMat() {
  const map = { value: Assets.billboards.fx_beacon_glow || canvasTex(glowCanvas()) };
  Assets.onTex((k, t) => { if (k === 'fx_beacon_glow' && t) map.value = t; });
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { map },
    vertexShader: /* glsl */`
      attribute vec2 aGlow; varying vec2 vUv; varying float vA; varying float vUp;
      void main() {
        vec3 c = instanceMatrix[3].xyz; float s = instanceMatrix[0][0];
        vec4 mv = viewMatrix * vec4(c, 1.0);
        vec2 q = position.xy * s;
        mv.xy += q; mv.z += 0.1 * s;   // a little before the thing it lies round
        vUv = uv;
        vUp = (c.y + viewMatrix[1][0] * q.x + viewMatrix[1][1] * q.y - aGlow.y) / (0.16 * s) + 0.3;
        vA = aGlow.x * smoothstep(0.15 * s, 0.6 * s, -mv.z) * (1.0 - 0.7 * smoothstep(120.0, 280.0, -mv.z));   // no fog bank round the eye
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; varying vec2 vUv; varying float vA; varying float vUp;
      void main() {
        vec4 t = texture2D(map, vUv);
        float a = t.a * vA * smoothstep(0.0, 1.0, vUp);
        if (a < 0.004) discard;
        gl_FragColor = vec4(t.rgb, a);
        #include <colorspace_fragment>
      }`,
  });
}

/** one of W.beacons at runtime */
export class Beacon {
  constructor(rec) { this.rec = rec; this.id = rec.id; this.small = rec.kind === 'lamp'; this.reset(); }
  reset() { this.on = this.rec.lit === true; this.lit = this.on ? 8 : 0; this.glow = this.on ? 1 : 0; this.t = Infinity; }
  /** light it or put it out; animate: with the kindling (or a short fade) → is it lit? */
  setLit(on, animate = false) {
    on = !!on;
    if (on !== this.on) { this.on = on; this.t = on ? 0 : (1 - this.lit / 8) * KINDLE.out; }   // (put out half-way, it goes from there)
    if (!animate) { this.lit = on ? 8 : 0; this.glow = on ? 1 : 0; this.t = Infinity; }
    return on;
  }
  update(dt, night) {
    if (this.rec.lit === 'night' && this.t === Infinity) {   // (setLit(true) keeps it on by day too, setLit(false) hands it back to the dusk)
      const k = this.on ? 1 : smoothstep(0.2, 0.6, night);
      this.lit = 8 * k; this.glow = k;
      return;
    }
    if (this.t === Infinity) return;
    this.t += dt;
    const { panes, bloom, out } = KINDLE;
    if (this.on) {
      this.lit = Math.max(this.lit, 8 * clamp(this.t / panes, 0, 1));
      this.glow = Math.max(this.glow, smoothstep(0, 1, clamp((this.t - panes) / bloom, 0, 1)));
      if (this.t >= panes + bloom) this.t = Infinity;
    } else {
      const k = 1 - clamp(this.t / out, 0, 1);
      this.lit = Math.min(this.lit, 8 * k); this.glow = Math.min(this.glow, k);
      if (k <= 0) this.t = Infinity;
    }
  }
}

const NOCTX = {};   // (no object a frame)
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _ball = new THREE.Sphere();

export default {
  name: 'kit',
  attach(game) {
    this.game = game;
    game.kit = this;
    this.benches = []; this.beacons = []; this.light = null; this.t = 0;
    const root = (this.root = new THREE.Group());
    root.name = 'kit';
    /** an instanced mesh of CAP slots with one number (or two) of its own per slot */
    const mesh = (geo, mat, attr, size, order) => {
      geo.setAttribute(attr, new THREE.InstancedBufferAttribute(new Float32Array(CAP * size), size).setUsage(THREE.DynamicDrawUsage));
      const m = new THREE.InstancedMesh(geo, mat, CAP);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.count = 0; m.visible = m.frustumCulled = m.castShadow = false; m.receiveShadow = attr === 'aFill'; m.renderOrder = order;
      m.raycast = () => {};
      m.userData.attr = geo.attributes[attr];
      root.add(m);
      return m;
    };
    const pane = paneMat();
    this.inlay = mesh(inlayGeo(), inlayMat(), 'aFill', 1, 0);
    this.panes = [false, true].map((small) => mesh(panesGeo(small), pane, 'aLit', 1, 4));
    this.glows = mesh(new THREE.PlaneGeometry(1, 1), glowMat(), 'aGlow', 2, 6);
    this.all = root.children.slice();
    game.scene.add(root);
    game.events.on(EV.BENCH, (e) => { const b = e && e.first && this.benches.find((q) => q.b.id === e.id); if (b) { b.fill = 0; b.t = 0; } });
    if (game.registerDebug) {
      game.registerDebug('kit', {
        beacon: (on, animate = true, id = null) => { const b = this.beacon(id); return b ? b.setLit(on, animate) : null; },
        state: () => ({ benches: this.benches.map((b) => ({ id: b.b.id, fill: +b.fill.toFixed(3) })), beacons: this.beacons.map((b) => ({ id: b.id, on: b.on, lit: +b.lit.toFixed(2), glow: +b.glow.toFixed(3) })),
          drawn: [this.inlay.count, this.panes[0].count + this.panes[1].count, this.glows.count], light: this.light ? +this.light.intensity.toFixed(2) : null }),
      });
    }
    this.onWorld(game.world);
  },
  onWorld(W) {
    const realm = (W && W.realm) || 'home';
    this.giveBack();
    this.benches = ((W && W.waystones) || []).map((b) => ({ b, key: benchKey(realm, benchNum(b.id)), fill: 0, t: null }));
    this.beacons = ((W && W.beacons) || []).map((r) => new Beacon(r));
    for (const b of this.beacons) { b.foot = W.ground(b.rec.x, b.rec.z); b.col = W.colliders.find((c) => c.kind === 'beacon' && c.post === b.id) || null; }
  },
  onSession() { this.reset(); },
  onTitle() { this.reset(); },
  /** a new session or the title: every Spiral as the save has it, every beacon as its record, no light held */
  reset() {
    this.giveBack();
    for (const b of this.benches) { b.fill = 0; b.t = null; }
    for (const b of this.beacons) b.reset();
  },
  giveBack() { if (this.light) { this.game.sky.releaseLight(ID); this.light = null; } },
  /** the beacon `id` of this realm (its first one without an id), or null */
  beacon(id = null) { return (id == null ? this.beacons[0] : this.beacons.find((b) => b.id === id)) || null; },

  /** a beacon with a `needs`: there or not → is it? */
  stand(b, on) {
    if (b.up !== on) {
      b.up = on;
      if (b.col) b.col.active = on;
      const p = this.game.scenery.kit.get(b.id);
      if (p) this.game.scenery[on ? 'show' : 'hide'](p);
    }
    return on;
  },
  /** slot n of mesh m: at (x, y, z), turned by yaw, scale s; its own numbers a (and b) */
  put(m, x, y, z, yaw, s, a, b = null) {
    const n = m.count;
    if (n >= CAP) return;
    m.setMatrixAt(n, _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(_up, yaw), _s.setScalar(s)));
    if (b === null) m.userData.attr.setX(n, a); else m.userData.attr.setXY(n, a, b);
    m.count = n + 1;
  },
  sees(x, y, z, r) { _ball.center.set(x, y, z); _ball.radius = r; return this.game.frustum.intersectsSphere(_ball); },

  /** each frame, the camera placed: what can be seen of them is packed into the meshes */
  afterCamera(alpha, dt) {
    const g = this.game, S = g.S, e = g.camera.position, v = g.camera.matrixWorld.elements, night = U.uNight.value, all = this.all;
    if (!this.benches.length && !this.beacons.length) { for (const m of all) m.visible = false; return; }
    this.t += dt;
    for (const m of all) m.count = 0;
    for (const q of this.benches) {
      const b = q.b, x = b.x + Math.sin(b.facing) * BENCH.back, z = b.z + Math.cos(b.facing) * BENCH.back, y = b.y + BENCH.eye, d = Math.hypot(x - e.x, z - e.z);
      const near = 1 - smoothstep(INLAY.far[0], INLAY.far[1], Math.hypot(b.x - e.x, b.z - e.z)), seen = near > 0.01 && this.sees(x, y, z, 0.7);
      if (!(S && S.travel && S.travel[q.key] === true)) { q.fill = 0; q.t = null; } else if (q.t === null) q.fill = 1;
      else {   // just found: it fills once the player looks at it
        const ahead = -((x - e.x) * v[8] + (y - e.y) * v[9] + (z - e.z) * v[10]);   // (seated, he has the slab at his back)
        if (seen && ahead > 0.4 && d < INLAY.see && !(g.trans && g.trans.phase !== 'in')) q.t += dt;
        q.fill = clamp((q.t - INLAY.wait) / INLAY.fill, 0, 1);
        if (q.fill >= 1) q.t = null;
      }
      if (!seen) continue;
      this.put(this.inlay, b.x, b.y, b.z, b.facing, near, q.fill);
      if (q.fill > 0) this.put(this.glows, x, y, z, 0, INLAY.glow * (1 + 0.6 * night), q.fill * lerp(0.2, 0.4, night) * near, y - 9);
    }
    const pip = g.player.pos;
    let best = null, bd = LIGHT.near + (this.light ? 2 : 0);
    for (const b of this.beacons) {
      if (b.rec.needs && this.stand(b, !!S && condTest(S, b.rec.needs, NOCTX)) === false) continue;
      b.update(dt, night);
      const r = b.rec, s = r.s, k = s * (b.small ? JETTY_LAMP.s : 1), y = r.y + (b.small ? JETTY_LAMP.glass : BEACON.glass) * s;
      const breath = 1 + GLOW.breath * Math.sin((this.t / GLOW.period) * TAU);
      if (this.sees(r.x, y, r.z, 0.7 * s)) this.put(this.panes[b.small ? 1 : 0], r.x, r.y, r.z, r.rot, s, b.lit);
      if (b.glow > 0.004 && this.sees(r.x, y, r.z, GLOW.size * k * 0.5)) this.put(this.glows, r.x, y, r.z, 0, GLOW.size * k * breath, b.glow * breath * lerp(GLOW.day, 0.55, night), b.foot);
      const pd = Math.hypot(pip.x - r.x, pip.z - r.z);
      if (b.lit > 0.01 && pd < bd) { best = b; bd = pd; }
      b.shine = (0.35 * (b.lit / 8) + 0.65 * b.glow) * breath; b.k = k; b.top = y;
    }
    for (const m of all) if ((m.visible = m.count > 0)) { m.instanceMatrix.needsUpdate = true; m.userData.attr.needsUpdate = true; }
    const inside = !!(g.world.palette && g.world.palette.interior), dark = inside ? 1 : night;
    if (!best || g.state !== 'play' || dark < LIGHT.dusk) { this.giveBack(); return; }
    const L = this.light || (this.light = g.sky.reserveLight(ID));
    if (!L) return;   // (every light of the pool is held)
    L.color.setHex(KIT.lamp);
    L.position.set(best.rec.x, best.top, best.rec.z);
    L.distance = LIGHT.reach * Math.max(0.55, best.k); L.decay = LIGHT.decay;
    L.intensity = LIGHT.power * Math.max(0.5, best.k) * best.shine * dark;
  },
};
