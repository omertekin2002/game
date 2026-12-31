// Module kit (S-082a; docs/roadmap/bible/atlas-isles.md#shared): what glows on the Lamplighter kit. The stone and brass themselves
// are prop types (js/props-kit.js, drawn by Scenery.buildKit); this adds the benches' Spirals and the beacons' glass and light.
//  W.waystones: a bench's gold Spiral. Dull until Pip has found the bench (S.travel['bench:<realm>:b<n>']), then lamplit (INLAY.lit) with
//    a small glow. The first Sit (EV.BENCH, first) fills it from the centre outward over INLAY.fill s, once the player can see
//    it: in first person he sits with his back to it, so it waits until he looks round; under the seated card it waits too.
//  W.beacons: [{ id, kind: 'beacon' | 'lamp', x, z, y?, rot?, s?, lit?, needs? }], beacons and jetty lamps. y: where it stands when that is
//    not the ground; lit: true, false (default) or 'night' (a lamp that comes on at dusk); needs: a condition (js/cond.js) without
//    which it is neither drawn nor solid. A land's step drives one through
//    game.kit.beacon(id).setLit(on, animate): animate lights the panes one by one, clockwise, over KINDLE.panes s, then the glow
//    blooms over KINDLE.bloom s, in the world's time: it waits under a menu. Nothing here is saved: the step that owns a beacon sets it from its flag (its record's `lit` is
//    how a new world or session starts it).
//    S-091b: Duskwick's stilt lamps (W.storyMarks of kind 'lamp', and the jetty's) are lamps like these; js/lamps-mod.js drives them (Beacon.drive: { lit 0..1, glow, swell, warm: how amber its glow is, 0..1 }), and their light is the
//    sky's own lamps' (W.lamps), not this one.
//  One pooled light at most (sky.reserveLight): the nearest lit one's, while Pip is within LIGHT.near m of it and it is dark enough to
//    show (from dusk on, or indoors): held by day too it would keep all four lights of the pool in every shader for nothing.
//  bindSpiral(m): the Spiral on a material's map: the painted kit_spiral once it has landed, the drawn one until then (or `drawn()`: a door in bark has its own, S-073).
//  S-082b, the rest of the kit (js/scatter.js buildKit draws it from W.ruins, W.rootGates, W.portals and W.gates; a recipe's own
//    W.props count too): the Spiral on each piece that has one (js/props-kit.js SPIRALS), and what each shows of its state:
//    a root-gate: game.kit.rootGate(id).setOpen(on, animate): the plug of earth goes, its Spiral fills, its door and the strip under
//      the root glow. Its record's `open` is how a new world or session starts it: the step that opens them (S-182) sets it from the save;
//    a log niche: game.kit.niche(id).setRead(on): the page is gone and the Spiral, faintly lit while it waits, goes dull (`read`);
//    a Hollow door: the lamp over it burns once its Hollow is cleared: S.collect.hollow[<the portal's realm>], read from the save;
//    a star door: its moon and stars are dull by day, by night they shine and twinkle. Shut for good until S-208.
//  Eight instanced meshes made once for the session, so a realm swap builds, frees and compiles nothing.
//  G.debug.kit: beacon(on, animate = true, id?) (the realm's first one without an id), open(on, animate = true, id?) (a root-gate),
//    read(on, id?) (a log niche), state().
import * as THREE from 'three';
import { Assets } from './assets.js';
import { EV } from './events.js';
import { test as condTest } from './cond.js';
import { STARLIGHT } from './gates.js';
import { benchKey, benchNum } from './travel.js';
import { BEACON, BENCH, HOLLOW_DOOR, JETTY_LAMP, KIT, LOG_NICHE, ROOT_DOOR, SPIRALS, STAR_DOOR, glowCanvas, inlayGeo, layOn, litGeo, panesGeo, spiralCanvas } from './props-kit.js';
import { hasPart } from './props.js';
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
/** S-082b. ease (s): each piece's change; spiral: how strongly its Spiral is lit (an unread log's, an open root-gate's); far (m): over
 *  these the Spiral of a piece goes, a door's farther off; seen (m): what shines on one is drawn this near; glow: a piece's sprite,
 *  [m across, strength by day, by night, its middle] */
export const PIECE = {
  ease: { kit_rootgate: 0.8, kit_hollow_door: 0.6, kit_log_niche: 0.4 },
  spiral: { kit_rootgate: 1.4, kit_log_niche: 0.6 },
  far: [30, 36], farDoor: [70, 80], seen: 120,
  glow: { kit_log_niche: [0.5, 0.2, 0.17, LOG_NICHE.spiral], kit_hollow_door: [1.5, 0.25, 0.6, HOLLOW_DOOR.lamp], kit_rootgate: [4.2, 0.1, 0.34, [0, ROOT_DOOR.y, ROOT_DOOR.face + 0.2]], gate_star_door: [3.6, 0, 0.16, [0, 1.7, STAR_DOOR.d / 2 + 0.1]] },
};
const LIT = ['kit_hollow_door', 'kit_rootgate', 'gate_star_door'];
const CAP = 16, CARDS = 40, GLOWS = 28, ID = 'kit';

const canvasTex = (c) => { if (!c) return null; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
let spiralFb = null;
const spiral = () => Assets.billboards.kit_spiral || spiralFb || (spiralFb = canvasTex(spiralCanvas()));
/** put the Spiral on material m's map (see the header), `drawn()` until the painted one lands → off(), for a material that is disposed */
export function bindSpiral(m, drawn = null) {
  m.map = Assets.billboards.kit_spiral || (drawn || spiral)();
  return Assets.onTex((k, t) => { if (k === 'kit_spiral' && t) m.map = t; });
}

/** the Spirals: a toon card whose gold lights up from the middle out (aFill: how far, 0..1, and how strongly) */
function inlayMat() {
  const m = toonMat({ vc: false, map: spiral(), rim: 0.3 });
  bindSpiral(m);
  m.alphaTest = 0.35;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (sh, r) {
    prev.call(this, sh, r);
    const c = new THREE.Color(KIT.lamp);
    sh.uniforms.uInlay = { value: c.setRGB(c.r ** 1.6, c.g ** 1.6, c.b ** 1.6) };   // (deeper than it looks: the tone mapping pales it to the lamp's own gold)
    sh.vertexShader = 'attribute vec2 aFill; varying vec2 vFill;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFill = aFill;');
    sh.fragmentShader = 'uniform vec3 uInlay; varying vec2 vFill;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
      if (vFill.x > 0.0) {
        float iR = length(vMapUv - 0.5) * 2.0, iF = vFill.x * 1.15;
        float iGold = smoothstep(0.30, 0.50, diffuseColor.r - diffuseColor.b);
        float iOn = 1.0 - smoothstep(iF - 0.15, iF, iR);
        float iEdge = iOn * smoothstep(iF - 0.4, iF - 0.1, iR) * step(vFill.x, 0.999);   // brightest where the light has just come
        diffuseColor.rgb *= 1.0 - 0.8 * iGold * iOn * min(1.0, vFill.y);   // (lit by the sun as well it would only be white)
        totalEmissiveRadiance += uInlay * vFill.y * iGold * iOn * (1.0 + 0.8 * iEdge);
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
      attribute float pane; attribute float disc; attribute float milk; attribute float aLit;
      varying float vMilk; varying float vOn; varying float vDisc; varying float vRim; varying float vLight;
      void main() {
        float inner = step(7.5, pane);
        vOn = mix(clamp(aLit - pane, 0.0, 1.0), aLit / 8.0, inner);
        vLight = inner; vDisc = disc; vMilk = milk;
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
      varying float vMilk; varying float vOn; varying float vDisc; varying float vRim; varying float vLight;
      void main() {
        float day = mix(1.0, 0.3, uNight);
        vec3 dark = uGlass * day * (0.85 + 0.55 * vRim * vRim + 0.25 * (1.0 - vDisc));
        vec3 lit = mix(uLamp, uCore, max(vLight, 1.0 - vDisc));
        gl_FragColor = vec4(dark, 1.0);
        #include <tonemapping_fragment>
        gl_FragColor = vec4(mix(gl_FragColor.rgb, lit, vOn), mix(0.55 * (1.0 - vMilk), 0.96, max(vOn, vLight)));   // (the kit's own lamp colours: through the tone mapping, at 2.2, they came out white)
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
/** what shines on a piece (litGeo), in its own colours, aOn strong; the star door's stars (phase > 0) twinkle, each in its own time */
function litMat() {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: /* glsl */`
      #include <common>
      #include <fog_pars_vertex>
      attribute vec4 color; attribute float phase; attribute float aOn;
      uniform float uTime;
      varying vec4 vLit;
      void main() {
        float t = phase > 0.0 ? 0.72 + 0.28 * sin(uTime * (1.3 + phase) + phase * 40.0) * sin(uTime * 0.7 + phase * 17.0) : 1.0;
        vLit = vec4(color.rgb, color.a * aOn * t);
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <fog_pars_fragment>
      varying vec4 vLit;
      void main() {
        gl_FragColor = vLit;
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  m.uniforms.uTime = U.uTime;   // (the shared one, not a copy)
  return m;
}
/** round glows that face the camera, one a slot: aGlow = (strength, the height of the ground under it, how amber: it fades to nothing there,
 *  instead of being cut off by it in a line) */
function glowMat() {
  const map = { value: Assets.billboards.fx_beacon_glow || canvasTex(glowCanvas()) };
  Assets.onTex((k, t) => { if (k === 'fx_beacon_glow' && t) map.value = t; });
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { map },
    vertexShader: /* glsl */`
      attribute vec3 aGlow; varying vec2 vUv; varying float vA; varying float vUp; varying float vWarm;
      void main() {
        vec3 c = instanceMatrix[3].xyz; float s = instanceMatrix[0][0];
        vec4 mv = viewMatrix * vec4(c, 1.0);
        vec2 q = position.xy * s;
        mv.xy += q; mv.z += 0.1 * s;   // a little before the thing it lies round
        vUv = uv; vWarm = aGlow.z;
        vUp = (c.y + viewMatrix[1][0] * q.x + viewMatrix[1][1] * q.y + viewMatrix[1][2] * 0.1 * s - aGlow.y) / (0.12 * s);   // (how high this corner really is)
        vA = aGlow.x * smoothstep(0.15 * s, 0.6 * s, -mv.z) * (1.0 - 0.7 * smoothstep(120.0, 280.0, -mv.z));   // no fog bank round the eye
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; varying vec2 vUv; varying float vA; varying float vUp; varying float vWarm;
      void main() {
        vec4 t = texture2D(map, vUv);
        float a = t.a * vA * smoothstep(0.0, 1.0, vUp);
        if (a < 0.004) discard;
        gl_FragColor = vec4(t.rgb * mix(vec3(1.0), vec3(1.0, 0.6, 0.24), vWarm), a);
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
    if (this.drive) { this.lit = 8 * this.drive.lit; this.glow = this.drive.glow; return; }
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

/** a piece of S-082b at runtime: on (open, read, cleared) and k, 0..1, on its way there */
export class Piece {
  constructor(kind, rec, W) {
    this.kind = kind; this.rec = rec; this.id = rec.id;
    const s = this.s = rec.s ?? 1, S = SPIRALS[kind], yaw = (this.yaw = rec.facing ?? rec.rot ?? 0);
    this.spiral = null; this.col = null; this.card = this.halo = -1;   // (the slots of its Spiral and its glow in what was drawn last)
    if (S) {   // its Spiral's place in the world
      const q = new THREE.Quaternion().setFromAxisAngle(_up, yaw), at = new THREE.Vector3(...S.at).multiplyScalar(s).applyQuaternion(q);
      if (S.flat) {   // on the slab, which lies on the slope (js/scatter.js composeFor)
        const lie = layOn(W, rec.x, rec.z, 1, new THREE.Quaternion());
        at.applyQuaternion(lie); q.premultiply(lie).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
      }
      this.spiral = { x: rec.x + at.x, y: rec.y + at.y, z: rec.z + at.z, q, d: S.r * 2 * s, far: S.far ? PIECE.farDoor : PIECE.far };
    }
    this.reset();
  }
  reset() { this.on = this.kind === 'kit_rootgate' ? this.rec.open === true : this.kind === 'kit_log_niche' && this.rec.read === true; this.k = this.on ? 1 : 0; this.lamp = null; }
  set(on, animate = false) { this.on = !!on; if (!animate) this.k = this.on ? 1 : 0; return this.on; }
  /** a root-gate opened or sealed */
  setOpen(on, animate = false) { return this.set(on, animate); }
  /** a log read or waiting */
  setRead(on, animate = false) { return this.set(on, animate); }
  update(dt) { const to = this.on ? 1 : 0, step = dt / PIECE.ease[this.kind]; this.k = this.k < to ? Math.min(to, this.k + step) : Math.max(to, this.k - step); }
}
/** has Pip cleared the Hollow behind portal p (S.collect.hollow, save v9; its key is the Hollow's realm)? */
export const hollowCleared = (S, p) => { const H = S && S.collect && S.collect.hollow; return !!(H && p.to && H[p.to.realm] === true); };

const NOCTX = {};   // (no object a frame)
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _ball = new THREE.Sphere();

export default {
  name: 'kit',
  attach(game) {
    this.game = game;
    game.kit = this;
    this.benches = []; this.beacons = []; this.pieces = []; this.light = null; this.t = 0;
    const root = (this.root = new THREE.Group());
    root.name = 'kit';
    /** an instanced mesh of `cap` slots with one number (or two) of its own per slot */
    const mesh = (geo, mat, attr, size, order, cap = CAP) => {
      geo.setAttribute(attr, new THREE.InstancedBufferAttribute(new Float32Array(cap * size), size).setUsage(THREE.DynamicDrawUsage));
      const m = new THREE.InstancedMesh(geo, mat, cap);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.count = 0; m.visible = m.frustumCulled = m.castShadow = false; m.receiveShadow = attr === 'aFill'; m.renderOrder = order;
      m.raycast = () => {};
      m.userData.attr = geo.attributes[attr];
      root.add(m);
      return m;
    };
    const pane = paneMat(), gold = inlayMat(), lit = litMat();
    this.inlay = mesh(inlayGeo(), gold, 'aFill', 2, 0);
    this.panes = [false, true].map((small) => mesh(panesGeo(small, hasPart('kit_jetty_lamp')), pane, 'aLit', 1, 4));
    this.glows = mesh(new THREE.PlaneGeometry(1, 1), glowMat(), 'aGlow', 3, 6, GLOWS);
    this.cards = mesh(new THREE.PlaneGeometry(1, 1), gold, 'aFill', 2, 0, CARDS);
    this.lit = Object.fromEntries(LIT.map((k) => [k, mesh(litGeo(k, hasPart(k)), lit, 'aOn', 1, 5)]));
    this.all = root.children.slice();
    game.scene.add(root);
    game.events.on(EV.BENCH, (e) => { const b = e && e.first && this.benches.find((q) => q.b.id === e.id); if (b) { b.fill = 0; b.t = 0; } });
    if (game.registerDebug) {
      const num = (m, k, n) => (k < 0 ? null : Array.from({ length: n }, (_, i) => +m.userData.attr.getComponent(k, i).toFixed(3)));   // slot k's own numbers, as the shader gets them
      game.registerDebug('kit', {
        beacon: (on, animate = true, id = null) => { const b = this.beacon(id); return b ? b.setLit(on, animate) : null; },
        open: (on, animate = true, id = null) => { const q = this.rootGate(id); return q ? q.setOpen(on, animate) : null; },
        read: (on, id = null) => { const q = this.niche(id); return q ? q.setRead(on) : null; },
        state: () => ({ pieces: this.pieces.map((q) => ({ id: q.id, kind: q.kind, on: q.on, k: +q.k.toFixed(3), cover: q.cover ?? null, spiral: num(this.cards, q.card, 2), glow: num(this.glows, q.halo, 1) })), cards: this.cards.count, lit: LIT.map((k) => this.lit[k].count),
          benches: this.benches.map((b) => ({ id: b.b.id, fill: +b.fill.toFixed(3) })), beacons: this.beacons.map((b) => ({ id: b.id, on: b.on, lit: +b.lit.toFixed(2), glow: +b.glow.toFixed(3) })),
          drawn: [this.inlay.count, this.panes[0].count + this.panes[1].count, this.glows.count], light: this.light ? +this.light.intensity.toFixed(2) : null }),
      });
    }
    this.onWorld(game.world);
  },
  onWorld(W) {
    const realm = (W && W.realm) || 'home';
    this.giveBack();
    this.benches = ((W && W.waystones) || []).map((b) => ({ b, key: benchKey(realm, benchNum(b.id)), fill: 0, t: null }));
    this.beacons = [...((W && W.beacons) || []), ...((W && W.storyMarks) || []).filter((m) => m.kind === 'lamp' && !m.post)].map((r) => new Beacon(r));
    for (const b of this.beacons) { b.foot = W.ground(b.rec.x, b.rec.z); b.col = W.colliders.find((c) => c.kind === 'beacon' && c.post === b.id) || null; }
    const list = (k) => (W && W[k]) || [], add = (kind, r) => this.pieces.push(new Piece(kind, r, W));
    this.pieces = [];
    for (const r of list('ruins')) if (SPIRALS[r.kind]) add(r.kind, r);
    for (const r of list('curios')) if (SPIRALS[r.prop]) add(r.prop, r);
    for (const p of list('props')) if (SPIRALS[p.type] && !p.removed) add(p.type, p);
    for (const r of list('rootGates')) { add('kit_rootgate', r); this.pieces.at(-1).col = W.colliders.find((c) => c.cover && c.post === r.id) || null; }
    for (const p of list('portals')) if (SPIRALS[p.piece]) add(p.piece, p);
    for (const g of list('gates')) if (g.type === 'star_door') add('gate_star_door', g);
  },
  onSession() { this.reset(); },
  onTitle() { this.reset(); },
  /** a new session or the title: every Spiral as the save has it, every beacon as its record, no light held */
  reset() {
    this.giveBack();
    for (const b of this.benches) { b.fill = 0; b.t = null; }
    for (const b of this.beacons) b.reset();
    for (const q of this.pieces) q.reset();
  },
  giveBack() { if (this.light) { this.game.sky.releaseLight(ID); this.light = null; } },
  /** the beacon `id` of this realm (its first one without an id), or null */
  beacon(id = null) { return (id == null ? this.beacons[0] : this.beacons.find((b) => b.id === id)) || null; },
  /** the root-gate `id`, the log niche `id` of this realm (its first one without an id), or null */
  rootGate(id = null) { return this.piece('kit_rootgate', id); },
  niche(id = null) { return this.piece('kit_log_niche', id); },
  piece(kind, id = null) { return this.pieces.find((q) => q.kind === kind && (id == null || q.id === id)) || null; },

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
  put(m, x, y, z, yaw, s, a, b = null, c = 0) {
    const n = m.count;
    if (n >= m.instanceMatrix.count) return;
    m.setMatrixAt(n, _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(_up, yaw), _s.setScalar(s)));
    if (b === null) m.userData.attr.setX(n, a); else if (m.userData.attr.itemSize > 2) m.userData.attr.setXYZ(n, a, b, c); else m.userData.attr.setXY(n, a, b);
    m.count = n + 1;
  },
  /** what covers piece q (`<id>:cover`: a root-gate's earth, which is solid, a log's page): there or gone */
  setCover(q, on) {
    if (q.cover === on) return;
    q.cover = on;
    const p = this.game.scenery.kit.get(q.id + ':cover');
    if (p) this.game.scenery[on ? 'show' : 'hide'](p);
    if (q.col) q.col.active = on;
  },
  /** the pieces of S-082b that can be seen: their Spirals, and what shines on them */
  drawPieces(S, e, dt, night) {
    for (const q of this.pieces) {
      const r = q.rec, K = q.kind, d = Math.hypot(r.x - e.x, r.z - e.z);
      q.card = q.halo = -1;
      if (K === 'gate_star_door') q.k = smoothstep(STARLIGHT[0], STARLIGHT[1], night);
      else if (PIECE.ease[K]) {
        if (K === 'kit_hollow_door') { const on = hollowCleared(S, r); if (q.lamp == null) q.set(on); else q.on = on; q.lamp = on; }   // (lit at once in a new world, later as he clears it)
        q.update(dt);
        if (K !== 'kit_hollow_door') this.setCover(q, !q.on);
      }
      const P = q.spiral, near = P ? 1 - smoothstep(P.far[0], P.far[1], d) : 0;
      if (near > 0.01 && this.cards.count < CARDS && this.sees(P.x, P.y, P.z, P.d)) {
        const n = (q.card = this.cards.count++), str = K === 'kit_rootgate' ? PIECE.spiral[K] : K === 'kit_log_niche' ? PIECE.spiral[K] * (1 - q.k) : 0;
        this.cards.setMatrixAt(n, _m.compose(_p.set(P.x, P.y, P.z), P.q, _s.setScalar(P.d * near)));
        this.cards.userData.attr.setXY(n, K === 'kit_rootgate' ? q.k : str > 0 ? 1 : 0, str);
      }
      const L = this.lit[K], G = PIECE.glow[K], w = K === 'kit_log_niche' ? (1 - q.k) * near : q.k;   // (a log shines while it waits)
      if (!G || w < 0.01 || d > PIECE.seen || !this.sees(r.x, r.y + 1.5 * q.s, r.z, (K === 'kit_rootgate' ? 7 : 2.5) * q.s)) continue;
      const breath = K === 'gate_star_door' ? 1 : 1 + 0.06 * Math.sin((this.t / GLOW.period) * TAU);
      if (L) this.put(L, r.x, r.y, r.z, q.yaw, q.s, Math.min(1, q.k * (K === 'kit_rootgate' ? 0.9 : 1) * breath));
      const cs = Math.cos(q.yaw), sn = Math.sin(q.yaw), [x, y, z] = G[3], a = w * breath * lerp(G[1], G[2], night);
      if (a > 0.01 && this.glows.count < GLOWS) q.halo = this.glows.count;
      if (a > 0.01) this.put(this.glows, r.x + (x * cs + z * sn) * q.s, r.y + y * q.s, r.z + (z * cs - x * sn) * q.s, 0, G[0] * q.s, a, r.y);
    }
  },
  sees(x, y, z, r) { _ball.center.set(x, y, z); _ball.radius = r; return this.game.frustum.intersectsSphere(_ball); },

  /** does the seated card lie over the point (x, y, z)? (on a portrait phone it takes the foot of the screen) */
  behindCard(x, y, z) {
    const { ui, camera } = this.game;
    if (ui.menu !== 'bench') return false;
    const r = ui.benchCard.card.getBoundingClientRect(), u = (_p.set(x, y, z).project(camera).x * 0.5 + 0.5) * innerWidth, v = (0.5 - _p.y * 0.5) * innerHeight;
    return u > r.left && u < r.right && v > r.top && v < r.bottom;
  },

  /** each frame, the camera placed: what can be seen of them is packed into the meshes */
  afterCamera(alpha, dt) {
    const g = this.game, S = g.S, e = g.camera.position, v = g.camera.matrixWorld.elements, night = U.uNight.value, all = this.all;
    if (!this.benches.length && !this.beacons.length && !this.pieces.length) { for (const m of all) m.visible = false; return; }
    // the beacons, the doors and the breathing wait with the world; a bench's fill does not: it plays behind the bench's own card
    const wdt = g.clock.hold || g.ui.menu || g.ui.shop ? 0 : dt;
    this.t += wdt;
    for (const m of all) m.count = 0;
    for (const q of this.benches) {
      const b = q.b, x = b.x + Math.sin(b.facing) * BENCH.back, z = b.z + Math.cos(b.facing) * BENCH.back, y = b.y + BENCH.eye, d = Math.hypot(x - e.x, z - e.z);
      const near = 1 - smoothstep(INLAY.far[0], INLAY.far[1], Math.hypot(b.x - e.x, b.z - e.z)), seen = near > 0.01 && this.sees(x, y, z, 0.7);
      if (!(S && S.travel && S.travel[q.key] === true)) { q.fill = 0; q.t = null; } else if (q.t === null) q.fill = 1;
      else {   // just found: it fills once the player looks at it
        const ahead = -((x - e.x) * v[8] + (y - e.y) * v[9] + (z - e.z) * v[10]);   // (seated, he has the slab at his back)
        if (seen && ahead > 0.4 && d < INLAY.see && !(g.trans && g.trans.phase !== 'in') && !this.behindCard(x, y, z)) q.t += dt;
        q.fill = clamp((q.t - INLAY.wait) / INLAY.fill, 0, 1);
        if (q.fill >= 1) q.t = null;
      }
      if (!seen) continue;
      const k = 1 - near;   // (it shrinks into its own middle, up in the hole, not down to the bench's foot)
      this.put(this.inlay, b.x + (x - b.x) * k, b.y + BENCH.eye * k, b.z + (z - b.z) * k, b.facing, near, q.fill, INLAY.lit);
      if (q.fill > 0) this.put(this.glows, x, y, z, 0, INLAY.glow * (1 + 0.6 * night), q.fill * lerp(0.2, 0.4, night) * near, y - 9);
    }
    if (this.pieces.length) this.drawPieces(S, e, wdt, night);
    const pip = g.player.pos;
    let best = null, bd = LIGHT.near + (this.light ? 2 : 0);
    for (const b of this.beacons) {
      if (b.rec.needs && this.stand(b, !!S && condTest(S, b.rec.needs, NOCTX) && !(g.jetty && g.jetty.without(b.id))) === false) continue;
      b.update(wdt, night);
      const r = b.rec, s = r.s, k = s * (b.small ? JETTY_LAMP.s : 1), y = r.y + (b.small ? JETTY_LAMP.glass : BEACON.glass) * s;
      const breath = 1 + GLOW.breath * Math.sin((this.t / GLOW.period) * TAU);
      if (this.sees(r.x, y, r.z, 0.7 * s)) this.put(this.panes[b.small ? 1 : 0], r.x, r.y, r.z, r.rot, s, b.lit);
      if (b.glow > 0.004 && this.sees(r.x, y, r.z, GLOW.size * k * 0.5)) this.put(this.glows, r.x, y, r.z, 0, GLOW.size * k * breath * (b.drive ? b.drive.swell : 1), b.glow * breath * lerp(GLOW.day, 0.55, night), b.foot, b.drive ? b.drive.warm : 0);
      const pd = Math.hypot(pip.x - r.x, pip.z - r.z);
      if (b.lit > 0.01 && pd < bd && !b.drive) { best = b; bd = pd; }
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
