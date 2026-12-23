// The Starkin, the small lights (S-090; docs/roadmap/bible/cast.md#mote and "Starkin lighting", charter.md#tone-mote): Mote, whom everybody
// calls the Lamp Thief until he says his name. A figure is a js/content/looks.js record of rig 'starkin' built by js/models.js starkinDef
// (or its GLB, manifest npc_<id>); this module lights it, moves it and gives it its sound. It stands in game.starkin and in no list of
// creatures, bosses or villagers, with no collider: nothing can swing at it, lock on to it, bump into it or Talk to it (charter A5).
//  game.addStarkin(id, { x, y, z, yaw, state, lean, slant, pool }) → a Starkin, or null (no such look). A scene's `spawn` with a Starkin's id for its model does
//    it (js/cutscenes.js); remove() takes it out; a session or realm change takes all of them.
//  Starkin: pos (his floor: he hovers over it), yaw, state 'cloaked' (hood up, two glints in its shade) | 'open' | 'bright' (setState),
//    pose('startle'), fly(to, { dur | s }) (straight up it drifts by his `slant`: js/scene-spot.js), flicker(s), cry(s), chest(out), faceTo(x, z)
//  Light: he is made of it and no light of the scene touches him, nor does he bring one: a glow behind him (fx_mote_glow, additive) and a pool of
//    it on the ground stand for his. Materials: the light's and the face's (MeshBasicMaterial, one program), the cloth's toonMat, the two glows'.
//  Sound: moteTinkle (js/audio.js), a music box from where he is, every TINKLE.every s while Pip is within TINKLE.r m, higher the nearer
//    he is; the pool is its twin for the eye. fx: his sparks are particles of the game's pool (js/fx.js), SPARKS alive at most.
//  G.debug.mote: place(state, dist, o) → one in front of Pip, list(), clear().
import * as THREE from 'three';
import { sfx } from './core.js';
import { Assets, makeModel } from './assets.js';
import { NPC_LOOKS } from './content/looks.js';
import { instRig, starkinDef } from './models.js';
import { SHAPE, particleOpt } from './fx.js';
import { U, outlineMat } from './toon.js';
import { perf as TP } from './tune.js';
import { allScenes } from './scenes.js';
import { Ease, TAU, clamp, damp, lerp, rand, smoothstep, wrapAngle, yawOf } from './util.js';

/** his hover: `bob` m from lowest to highest, once in `period` s round the look's `hover` */
export const HOVER = { bob: 0.3, period: 2 };
/** upset, his light goes between lo and hi, `hz` times a second for `s` s. With motion comfort it dims once, slowly */
export const FLICKER = { lo: 0.6, hi: 1, hz: 9, s: 0.8 };
/** the startle: `back` m away from what he looks at in `t` s, the hood dips `dip` rad, all of it over after `s` s */
export const STARTLE = { back: 0.15, t: 0.08, dip: 0.5, s: 0.7 };
/** the music box: every `every` s within `r` m */
export const TINKLE = { every: 0.6, r: 20 };
/** the most of his sparks (tears, the trail of a flight) alive at once */
export const SPARKS = 24;
/** the glow behind him: w m wide, never narrower than `far` × its distance; over `dot` m of distance it comes round to his front (a long way off he is
 *  a light, not a dark dot in a ring). The pool on the ground: r × his height, gone when he is `up` m over it */
const GLOW = { w: 2.1, far: 0.085, back: 0.3, front: 0.7, dot: [12, 30], a: 0.8, day: 0.6 }, POOL = { r: 1, a: 0.42, day: 0.4, up: 3 };
/** what each form shows, and the colour his light is multiplied by: `face` the brightness of the face as the eye sees it, `cloth` the cloak's own glow */
export const STATES = {
  cloaked: { show: ['glints', 'hood', 'brooch'], face: 0.15, cloth: 1 },
  open: { show: ['skull', 'eyes', 'brows', 'mouth', 'cowl', 'brooch'], face: 1, cloth: 1 },
  bright: { show: ['skull', 'eyes', 'mouth', 'cowl', 'pendant'], face: 1, cloth: 0, core: '#ffffff', glow: '#ffe9a8' },
};
const PARTS = ['glints', 'hood', 'skull', 'eyes', 'brows', 'mouth', 'cowl', 'brooch', 'pendant'];

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _c = new THREE.Color();
let quad = null, drawn = null, gold = null;
/** the line round what is light: gold, not ink */
const goldLine = () => gold || (gold = outlineMat({ ...TP.outline.char, color: 0xc98b4b }));
/** the painted glow (fx_mote_glow), else a soft gold round (#fff2c4 to nothing) */
const glowTex = () => Assets.tex('fx_mote_glow', { make() {
  if (drawn) return drawn;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const x = cv.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 60);
  g.addColorStop(0, 'rgba(255,242,196,1)'); g.addColorStop(0.35, 'rgba(255,226,160,0.55)'); g.addColorStop(1, 'rgba(255,207,122,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  drawn = new THREE.CanvasTexture(cv); drawn.colorSpace = THREE.SRGBColorSpace;
  return drawn;
} });
const glowMat = () => new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const lightMat = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

/** the look of a Starkin by its cast id (or its manifest key: npc_mote), else null */
export function starkinLook(id) {
  const k = String(id || '').replace(/^npc[_:]/, ''), L = Object.hasOwn(NPC_LOOKS, k) ? NPC_LOOKS[k] : null;
  return L && L.rig === 'starkin' ? { id: k, ...L } : null;
}

export class Starkin {
  constructor(game, look, o = {}) {
    this.game = game; this.look = look; this.id = look.id; this.h = look.h;
    this.hittable = false; this.lockable = false;            // charter.md decision 21: Pip never hits Mote
    this.pos = new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0);
    this.prev = this.pos.clone();
    this.off = o.pool ? new THREE.Vector3().subVectors(o.pool, this.pos) : new THREE.Vector3();   // his pool lies under him, or where he leans out from
    this.floorY = this.pos.y + this.off.y; this.slant = o.slant || null;
    this.yaw = this.yaw0 = o.yaw || 0; this.lean = this.leanTo = o.lean || 0; this.lean0 = this.lean;
    this.t = 0; this.startleT = -1; this.flickT = 0; this.cryT = 0; this.sparkT = 0; this.tinkT = 0; this.flight = null; this.gone = false;
    this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; this.root.name = 'starkin ' + this.id;
    this.root.userData.cull = { dist: Infinity };
    const glb = makeModel('npc_' + look.id);
    if (glb) { this.model = glb.group; this.nodes = {}; for (const k of PARTS.concat('body', 'head')) { const n = glb.group.getObjectByName(k); if (n) this.nodes[k] = n; } this.mats = glb.materials; }
    else {
      const R = instRig(starkinDef(look));
      this.model = R.root; this.model.scale.setScalar(look.h); this.nodes = R.nodes; this.cloth = R.mat;
      this.light = lightMat(); this.face = lightMat();
      for (const k of ['skull', 'light', 'wisp', 'jars', 'glints']) if (this.nodes[k]) this.nodes[k].children[0].material = this.light;
      for (const k of ['skull', 'wisp']) this.nodes[k].children[1].material = goldLine();
      this.nodes.face.children[0].material = this.face;
      this.mats = [...R.mats, this.light, this.face];
    }
    this.root.add(this.model);
    quad = quad || new THREE.PlaneGeometry(1, 1);
    this.glow = new THREE.Mesh(quad, glowMat()); this.pool = new THREE.Mesh(quad, glowMat());
    this.pool.rotation.x = -Math.PI / 2; this.glow.renderOrder = this.pool.renderOrder = 4;
    for (const m of [this.glow, this.pool]) { m.userData.cull = { dist: Infinity }; m.name = 'starkin glow'; this.mats.push(m.material); }
    this.setState(o.state || look.state);
    for (const m of [this.root, this.glow, this.pool]) game.scene.add(m);
    this.render(1, game.camera);
  }
  setState(state) {
    const K = STATES[state], pal = this.look.pal;
    if (!K) throw new Error('starkin: no state ' + state);
    this.state = state; this.K = K;
    for (const k of PARTS) if (this.nodes[k]) this.nodes[k].visible = K.show.includes(k);
    if (this.nodes.mouth) this.nodes.mouth.rotation.z = state === 'bright' ? Math.PI : 0;   // the worried arc upside down: a smile
    // his light is painted in its own colours; a state with a core of its own multiplies them
    this.tint = new THREE.Color(1, 1, 1);
    if (K.core) { const a = _c.set(K.core).clone(), b = _c.set(pal.core); this.tint.setRGB(a.r / b.r, a.g / b.g, a.b / b.b); }
    this.halo = new THREE.Color(K.glow || '#ffe6b0');
    if (this.cloth) this.cloth.userData.glowK.value.x = K.cloth;
    this.shine(1);
  }
  /** his light at k (0.6 to 1 while it flickers) */
  shine(k) {
    this.lit = k;
    if (this.light) {
      const dim = _w.set(k ** 0.7, k ** 1.1, k ** 2.2);        // fainter, it is redder, as an ember is
      this.light.color.copy(this.tint); this.light.color.r *= dim.x; this.light.color.g *= dim.y; this.light.color.b *= dim.z;
      const f = (this.K.face * k) ** 2.2;
      if (this.K.face < 1) this.face.color.setRGB(f * 1.25, f * 0.72, f * 2.4); else this.face.color.copy(this.light.color);   // (in the hood's shade: a dark violet)
    }
  }
  flicker(s = FLICKER.s) { this.flickT = s; this.flickS = s; }
  /** he cries sparks for s seconds */
  cry(s = 1.5) { this.cryT = s; }
  faceTo(x, z) { this.yaw = yawOf(x - this.pos.x, z - this.pos.z); }
  pose(anim) {
    if (anim === 'startle') { this.startleT = 0; this.leanTo = 0; this.flicker(); }
  }
  /** along the straight line to `to`: in `dur` s, faster and faster, or at `s` m/s. He trails sparks */
  fly(to, { dur = 0, s = 0 } = {}) {
    const from = this.pos.clone(), end = to.clone(), up = to.y - from.y, k = this.slant;
    if (k && up > 0 && to.x === from.x && to.z === from.z) { end.x += k.x * up; end.z += k.z * up; }
    const t = dur > 0 ? dur : from.distanceTo(end) / Math.max(0.1, s || 1.6);
    this.flight = { from, to: end, t: 0, dur: Math.max(0.05, t), ease: dur > 0, done: false };
  }
  /** his middle in the world (as last drawn) → out */
  chest(out = new THREE.Vector3()) { return out.copy(this.root.position).setY(this.root.position.y + this.h * 0.5); }
  step(dt) {
    this.prev.copy(this.pos); this.yaw0 = this.yaw; this.lean0 = this.lean;
    this.t += dt;
    const f = this.flight;
    if (f && !f.done) {
      f.t += dt;
      const u = clamp(f.t / f.dur, 0, 1);
      this.pos.lerpVectors(f.from, f.to, f.ease ? u * u : u);
      if (u >= 1) f.done = true;
      this.sparkT -= dt;
      if (this.sparkT <= 0) { this.sparkT = 0.04; this.spark(this.pos.x + rand(-0.15, 0.15), this.pos.y + rand(0, 0.3), this.pos.z + rand(-0.15, 0.15), 0.6, rand(0.5, 0.9)); }
    }
    if (!f) this.floorY = this.pos.y + this.off.y;
    if (this.startleT >= 0 && (this.startleT += dt) > STARTLE.s) this.startleT = -1;
    this.lean = damp(this.lean, this.leanTo, 12, dt);
    if (this.flickT > 0) {
      this.flickT = Math.max(0, this.flickT - dt);
      const g = this.flickS - this.flickT, F = FLICKER, calm = this.game.settings.get('reduceMotion');
      const k = calm ? 1 - Math.sin((Math.PI * g) / this.flickS) : 0.5 + 0.5 * Math.cos(TAU * F.hz * g);
      this.shine(this.flickT > 0 ? lerp(F.lo, F.hi, k) : 1);
    }
    if (this.cryT > 0) {
      this.cryT -= dt; this.sparkT -= dt;
      if (this.sparkT <= 0) {
        this.sparkT = 0.09;
        const sd = Math.random() < 0.5 ? -1 : 1, c = Math.cos(this.yaw), s = Math.sin(this.yaw), y = this.root.position.y + this.h * 0.74, a = sd * 0.09 * this.h, b = 0.21 * this.h;
        this.spark(this.pos.x + c * a + s * b, y, this.pos.z - s * a + c * b, -3.2, 0.8, s * 0.35 + c * sd * 0.2, c * 0.35 - s * sd * 0.2);
      }
    }
    // the music box, higher the nearer Pip is
    const P = this.game.player.pos, d = this.pos.distanceTo(P);
    if ((this.tinkT -= dt) <= 0) { this.tinkT = TINKLE.every; if (d < TINKLE.r) { const c = this.chest(_v); sfx('moteTinkle', { x: c.x, y: c.y, z: c.z, k: 1 - d / TINKLE.r }); } }
  }
  /** one spark of his, if fewer than SPARKS live; up: how fast it rises (m/s²), sinking when negative */
  spark(x, y, z, up, life, vx = 0, vz = 0) {
    const A = this.game.fx.add;
    if (A.count('starkin') >= SPARKS) return;
    const o = particleOpt();
    o.x = x; o.y = y; o.z = z; o.vx = vx; o.vy = up < 0 ? 0.5 : -0.4; o.vz = vz; o.grav = -up; o.life = life; o.size = up < 0 ? 0.13 : 0.24; o.size1 = 0.03; o.color = 0xffe9a8; o.shape = SHAPE.STAR; o.vr = 3; o.tag = 'starkin';
    A.spawn(o);
  }
  render(alpha, cam) {
    const r = this.root, L = this.look, n = this.nodes, t = this.t, f = this.flight && !this.flight.done;
    r.position.lerpVectors(this.prev, this.pos, alpha);
    const alt = r.position.y - this.floorY, bob = Math.sin((t / HOVER.period) * TAU);
    r.position.y += L.hover + bob * HOVER.bob * 0.5;
    r.rotation.y = this.yaw0 + wrapAngle(this.yaw - this.yaw0) * alpha;
    // leaning out to look down, he turns about his middle
    const lean = lerp(this.lean0, this.lean, alpha), q = this.startleT, m = this.model;
    let back = 0, dip = 0;
    if (q >= 0) { const k = q < STARTLE.t ? Ease.outCubic(q / STARTLE.t) : 1 - Ease.inOutSine(clamp((q - STARTLE.t) / (STARTLE.s - STARTLE.t), 0, 1)); back = k * STARTLE.back; dip = k * STARTLE.dip; }
    m.rotation.x = lean; m.position.set(0, L.h * 0.5 * (1 - Math.cos(lean)), -L.h * 0.5 * Math.sin(lean) - back);
    const up = f ? clamp(this.flight.t / 0.5, 0, 1) : 0;     // in flight he stretches, and his wisp trails
    if (n.body) { n.body.scale.set(1 - 0.12 * up, 1 + 0.16 * up, 1 - 0.12 * up); n.body.rotation.z = Math.sin(t * 1.3) * 0.035; }
    if (n.wisp) { n.wisp.rotation.set(Math.sin(t * 2.1) * 0.14, 0, Math.sin(t * 2.7) * 0.2 * (1 - up)); n.wisp.scale.y = 1 + 0.9 * up + 0.06 * bob; }
    if (n.jars) n.jars.rotation.set(Math.sin(t * 2.6 + 0.6) * 0.05, Math.sin(t * 1.7) * 0.06, Math.sin(t * 2.2) * 0.05);
    if (n.cloak) { const w = 1 + Math.sin(t * 2.3) * 0.02; n.cloak.scale.set(w, 1, 2 - w); }
    if (n.head) n.head.rotation.set(dip, Math.sin(t * 0.8) * 0.08 * (1 - up), Math.sin(t * 1.1 + 1) * 0.04);
    if (n.glints || n.eyes) { const wink = (t % 3.7) < 0.12 && !f ? 0.12 : 1; for (const e of [n.glints, n.eyes]) if (e) e.scale.y = wink; }
    // the glow: behind him from where it is seen; by day it takes less of it to show
    const night = U.uNight.value;
    const c = this.chest(_v), g = this.glow, d = _w.subVectors(c, cam.position), l = d.length() || 1, w = Math.max(GLOW.w * L.h, GLOW.far * l) * (0.94 + 0.06 * bob);
    g.position.copy(c).addScaledVector(d, lerp(GLOW.back, -GLOW.front, smoothstep(GLOW.dot[0], GLOW.dot[1], l)) / l); g.quaternion.copy(cam.quaternion); g.scale.setScalar(w);
    g.material.color.copy(this.halo).multiplyScalar(GLOW.a * lerp(GLOW.day, 1, night) * this.lit);
    const p = this.pool, a = clamp(1 - alt / POOL.up, 0, 1);
    p.visible = a > 0; p.position.set(r.position.x + this.off.x, this.floorY + 0.04, r.position.z + this.off.z);
    p.scale.setScalar(2 * POOL.r * L.h * (1 - 0.1 * bob)); p.material.color.copy(this.halo).multiplyScalar(POOL.a * lerp(POOL.day, 1, night) * a * this.lit);
  }
  remove() {
    if (this.gone) return;
    this.gone = true;
    for (const m of [this.root, this.glow, this.pool]) this.game.scene.remove(m);
    for (const m of this.mats) m.dispose();
    const A = this.game.starkin, i = A.indexOf(this);
    if (i >= 0) A.splice(i, 1);
  }
}

/** a light leaves the world point `from` for the sky isle, over the rim of the sky (js/sky.js puts its card there): one bright spark and the
 *  short trail it leaves. Particles of the game's pool, so there is nothing to clear */
const ISLE = { az: 2.3, el: 0.2, D: 200, s: 1.4, k: 3 };   // s: how long it takes, faster and faster (k)
export function skyStreak(game, from) {
  const c = game.camera.position, e = Math.cos(ISLE.el) * ISLE.D, A = game.fx.add;
  const v = _w.set(c.x + Math.sin(ISLE.az) * e, c.y + Math.sin(ISLE.el) * ISLE.D, c.z + Math.cos(ISLE.az) * e).sub(from).multiplyScalar(ISLE.k / (Math.exp(ISLE.k * ISLE.s) - 1));
  for (let i = 0; i < 22; i++) {
    const o = particleOpt(), k = i / 21, q = 1 - 0.3 * k;    // the head first, then its tail: each a little slower and smaller, so it draws out
    o.x = from.x; o.y = from.y; o.z = from.z; o.vx = v.x * q; o.vy = v.y * q; o.vz = v.z * q; o.drag = -ISLE.k;
    o.life = ISLE.s; o.size = lerp(4.5, 1, k); o.size1 = o.size * 1.6; o.color = i ? 0xffc96a : 0xfff4d0; o.alpha = i ? lerp(0.22, 0.08, k) : 0.95; o.shape = SHAPE.SOFT; o.fadeIn = 0.04 + k * 0.12;
    A.spawn(o);
  }
}

/** the Starkin a scene of realm `id` brings (js/scenes.js `spawn` steps) */
const cast = (id) => [...new Set(allScenes().filter((d) => d.realm === id).flatMap((d) => d.steps.filter((x) => x.emit === 'spawn' && starkinLook(x.model)).map((x) => starkinLook(x.model).id)))];

export default {
  name: 'starkin',
  attach(game) {
    this.game = game; this.warm = [];
    game.starkin = [];
    game.addStarkin = (id, o) => {
      const look = starkinLook(id);
      if (!look) return null;
      const m = new Starkin(game, look, o);
      game.starkin.push(m);
      return m;
    };
    if (game.registerDebug) game.registerDebug('mote', {
      /** one `dist` m in front of Pip on the ground there, looking at him → the Starkin */
      place(state = 'cloaked', dist = 3, o = {}) {
        const P = game.player.pos, a = game.view.yaw, x = P.x + Math.sin(a) * dist, z = P.z + Math.cos(a) * dist;
        return game.addStarkin(o.id || 'mote', { x, y: game.world.ground(x, z), z, yaw: a + Math.PI, state, ...o });
      },
      list: () => game.starkin.map((m) => ({ id: m.id, state: m.state, pos: m.pos.toArray(), lit: m.lit, flying: !!(m.flight && !m.flight.done) })),
      clear() { for (const m of [...game.starkin]) m.remove(); },
    });
  },
  clear() { for (const m of [...this.game.starkin, ...this.warm]) m.remove(); this.warm = []; },
  onSession() { this.clear(); },
  onWorld() { this.clear(); },
  /** a realm whose scenes bring a Starkin: one stand-in for the swap's warm-up, so his first sight builds and compiles nothing. The next step takes it out */
  warmRoots() {
    const W = this.game.world;
    for (const id of cast(W.realm || 'home')) { const m = new Starkin(this.game, starkinLook(id), { ...W.spawn, y: W.ground(W.spawn.x, W.spawn.z), yaw: 0 }); this.warm.push(m); }
    return this.warm.flatMap((m) => [m.root, m.glow, m.pool]);
  },
  afterStep(dt) {
    if (this.warm.length) {
      const A = this.warm, perf = (this.game.modules || []).find((m) => m && m.name === 'wp7-perf'), drop = () => { for (const m of A) m.remove(); };
      this.warm = [];
      if (perf && perf.keepPrograms) perf.keepPrograms(drop); else drop();
    }
    for (const m of this.game.starkin) m.step(dt);
  },
  afterCamera(alpha) { for (const m of this.game.starkin) m.render(alpha, this.game.camera); },
};
