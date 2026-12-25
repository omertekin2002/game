// The Glowbud Lantern (module lantern; S-057, docs/roadmap/bible/systems.md#tool-lantern): tool 1, a little of the Great
// Tree's light in a bud.
//  - game.lantern: { raised, auto, pulse, on, r }. The tool press toggles `raised`. While it is the equipped tool it raises
//    itself in the dark (a dark dungeon room: game.darkRoom, a land's dark zone: js/dark.js, a `cavern` realm, tod:night) and lowers itself when that ends;
//    a press in between wins until the dark begins or ends. Kindling raises it for KINDLE_T s (`pulse`), equipped or not.
//    `on`: it is up and shining now. Nothing of it is saved: a Continue asks the dark again.
//  - The light: one reserved slot of the sky's 4-light pool (js/sky.js reserveLight): never another light, so no program
//    compiles; while the slot is reserved the pool counts as lit by day too (js/perf/perf.js updateLights). For the ghosts it
//    is the light source `lantern` round Pip (js/lights-mod.js), r 6 m, 9 m with the Bright Wick (S-092). Its strength
//    follows how dark it is (lightK): full in interiors, caverns and at night, LANTERN.day of it under the noon sun.
//  - The look (js/models.js lanternBuilt, or the GLB tool_lantern): in third person a child of Pip's root, on his belt while
//    lowered, held out on his left while raised; in first person the viewmodel's left hand holds it up (setLeftItem).
//  - game.kindle(o): Use on a `kindle` interactable { name, no, fx: { x, y, z }, light() → was it dark? } (a dungeon's
//    wall-lantern or glowbud door today; braziers and beacons later): without the ability its `no` line (S-060b: with `wont`, a text
//    id, that line for everybody: a dry lantern); else o.light(),
//    the Lantern raised, a flower of sparks at o.fx and lantern_pop.
//  - G.debug.lantern(on) → its state; on true / false sets `raised` as a press would.
import { BufferAttribute } from 'three';
import { sfx } from '../core.js';
import { ITEM_MODELS, registerTool } from '../tool-run.js';
import { registerGateOpen } from '../gates-mod.js';
import { has as hasAbility } from '../abilities.js';
import { equipped, has as hasItem } from '../items.js';
import { TOD_EDGES } from '../cond.js';
import { darkAt } from '../dark.js';
import { t as text } from '../text/index.js';
import { lanternBuilt } from '../models.js';
import { makeModel } from '../assets.js';
import { toonMat, meshWithOutline } from '../toon.js';
import { ditherToon } from '../vm/dither.js';
import { SHAPE, particleOpt } from '../fx.js';
import { clamp, damp, lerp, LAYER, setLayer, TAU } from '../util.js';

/** r: the light's reach (m), bright: with the Bright Wick; power, decay: the point light's; day: the part of its power left
 *  by day (at full power it outshone the noon sun close to Pip); hand / belt: where Pip's root carries its foot (m; his left
 *  is +x); up: the light over the hand (m), clear of his face; glow: the bulb lowered, raised */
export const LANTERN = { r: 6, bright: 9, colour: 0xffd98a, power: 8, day: 0.12, decay: 1.2, hand: [0.34, 0.38, 0.17], belt: [0.21, 0.195, -0.04], up: 1.09, glow: [0.2, 1.4] };
/** Kindle raises it this long (s) */
export const KINDLE_T = 1.0;
/** the states in which Pip's hands are busy: it hangs on his belt (its light stays) */
const BUSY = ['dash', 'dizzy', 'sled', 'sit', 'frozen'];
const ID = 'lantern';

/** is it dark where Pip is (the auto-raise rule)? realm: its REALMS entry, hour 0-24 */
export const darkHere = (darkRoom, kind, hour) => !!darkRoom || kind === 'cavern' || hour >= TOD_EDGES.night || hour < TOD_EDGES.dawn;
/** the part of its power the light has: inside: an interior's own light or a dark zone, night: the sky's 0 (day) - 1 (night) */
export const lightK = (inside, kind, night) => (inside || kind === 'cavern' ? 1 : lerp(LANTERN.day, 1, clamp(night || 0, 0, 1)));
/** the raise rule: state { raised, auto }, eq: it is the equipped tool, dark: darkHere → state. The dark beginning or
 *  ending (or the tool changing in it) decides; in between a press does */
export function autoRaise(L, eq, dark) {
  const auto = eq && dark;
  if (auto !== L.auto) { L.auto = auto; L.raised = auto; }
  if (!eq) L.raised = false;
  return L;
}

const mod = {
  name: 'lantern',
  attach(game) {
    this.game = game;
    this.k = 0;            // how far it is up in the picture (0 on the belt … 1 held out) and
    this.lit = 0;          // how bright its light is, 0-1
    this.light = null;     // the reserved pool light
    this.src = null; this.srcW = null;
    this.body = null;
    const L = (game.lantern = { raised: false, auto: null, pulse: 0, r: LANTERN.r, get on() { return this.raised || this.pulse > 0; } });
    this.L = L;
    ITEM_MODELS.lantern = () => lanternBuilt(2.4);
    registerTool(ID, { use: () => this.toggle() });
    // a glowbud door outside a dungeon (a W.gates record; none is placed yet): its colliders name it (`gate`)
    registerGateOpen('glowbud_door', (g2, g) => {
      const W = g2.world;
      for (const c of W.colliders || []) if (c.gate === g.id) c.active = false;
      this.pop(g.x, W.ground(g.x, g.z) + 1.2, g.z);
    });
    game.kindle = (o) => this.kindle(o);
    if (game.player && game.player.root) this.body = this.buildBody(game.player);   // now, so the boot's warm-up compiles it
    game.registerDebug('lantern', (on = null) => {
      if (on != null && game.S && !!on !== L.on) this.toggle();
      return this.info();
    });
  },
  onSession() { this.reset(); },
  onTitle() { this.reset(); if (this.body) this.body.group.visible = false; },
  onWorld() { this.dropSource(); },
  /** everything of the last session gone at once: lowered, the light given back */
  reset() {
    const L = this.L;
    L.raised = false; L.auto = null; L.pulse = 0;
    this.k = this.lit = 0;
    this.giveBack();
    this.dropSource();
    this.hold(false);
  },
  dropSource() { if (this.src) this.src.on = false; this.src = null; this.srcW = null; },
  giveBack() { if (this.light) { this.game.sky.releaseLight(ID); this.light = null; } },
  /** the first-person hand: the viewmodel's left slot (made on first use) */
  hold(on) {
    const vm = this.game.modules.find((m) => m && m.name === 'wp2-viewmodel');
    if (!vm || !vm.setLeftItem) return;
    if (on && !this.fp) { const glb = this.model(true); this.fp = glb ? glb.group : lanternBuilt(1, LANTERN.glow[1]); vm.setLeftItem(this.fp); }
    vm.leftUp = on;
  },
  toggle() {
    const L = this.L;
    L.raised = !L.on; L.pulse = 0;
    sfx(L.raised ? 'lanternOn' : 'lanternOff');
  },
  /** up for KINDLE_T s, a flower of sparks at (x, y, z) and its chime; soft (S-091b, one of many small lamps): fewer, and quieter */
  pop(x, y, z, soft = false) {
    const g = this.game;
    this.L.pulse = Math.max(this.L.pulse, KINDLE_T);
    sfx('lantern_pop', { x, y, z, vol: soft ? 0.6 : 1 });
    // five petals of sparks opening toward Pip (0.5 s)
    const p = g.player.pos, a0 = Math.atan2(p.x - x, p.z - z), c = Math.cos(a0), s = Math.sin(a0);
    for (let i = 0, n = soft ? 10 : 20; i < n; i++) {
      const a = (i / n) * TAU, v = 1.1 + 0.9 * Math.abs(Math.cos(a * 2.5)), u = Math.sin(a) * v, o = particleOpt();
      o.x = x + s * 0.15; o.y = y; o.z = z + c * 0.15; o.vx = c * u; o.vy = Math.cos(a) * v; o.vz = -s * u; o.drag = 2.5;
      o.life = 0.5; o.size = 0.2; o.size1 = 0.06; o.color = i % 2 ? 0xffd98a : 0xfff4c8; o.shape = SHAPE.STAR; o.vr = 3;
      g.fx.add.spawn(o);
    }
    g.fx.glow(x, y, z, LANTERN.colour, soft ? 0.9 : 1.3, 0.5);
  },
  kindle(o) {
    const g = this.game;
    if (!o) return false;
    if (o.wont || !hasAbility(g.S, ID)) { sfx('talk'); g.ui.say([text(o.wont || o.no)], {}); return false; }
    if (!o.light || !o.light()) return false;
    this.pop(o.fx.x, o.fx.y, o.fx.z, o.soft === true);
    return true;
  },
  afterStep(dt) {
    const g = this.game, S = g.S, L = this.L, W = g.world;
    if (!S || !W) return;
    if (L.pulse > 0) L.pulse = Math.max(0, L.pulse - dt);
    const was = L.on, first = L.auto === null;
    const p = g.player.pos;
    this.zone = darkAt(W, p.x, p.z);   // (a land's own dark places: Duskwick's Tube and Cupboard, S-086a)
    autoRaise(L, equipped(S) === ID, darkHere(g.darkRoom || this.zone, W.R && W.R.kind, (g.realmTod ?? S.tod) * 24));
    if (!first && was !== L.on && L.pulse === 0) sfx(L.on ? 'lanternOn' : 'lanternOff');
    L.r = hasItem(S, 'bright_wick') ? LANTERN.bright : LANTERN.r;
    // the light on the ghosts: round Pip, in this world's list
    if (L.on && (!this.src || this.srcW !== W)) { this.dropSource(); this.src = g.addLightSource({ id: ID, x: p.x, z: p.z, r: L.r }); this.srcW = W; }
    const s = this.src;
    if (s) { s.x = p.x; s.z = p.z; s.r = L.r; s.on = L.on; }
  },
  /** the GLB with its bulb's glow wired, or null (the code model). fp: for the viewmodel, whose things are never dithered
   *  away near the camera */
  model(fp = false) {
    const m = makeModel('tool_lantern', { cast: false });
    if (!m) return null;
    if (fp) m.group.traverse((o) => {
      const a = o.isMesh && o.material;
      if (a && a.isMeshToonMaterial) o.material = toonMat({ map: a.map, color: a.color, vc: a.vertexColors, nearFade: false });
    });
    const glow = [];
    const bulb = m.group.getObjectByName('bulb');
    if (bulb) bulb.traverse((o) => {
      if (!o.isMesh || !o.material.userData.glowK) return;
      const n = o.geometry.attributes.position.count;
      if (!o.geometry.attributes.glow) o.geometry.setAttribute('glow', new BufferAttribute(new Float32Array(n).fill(1), 1));   // (a GLB's own attributes are interleaved)
      o.material.userData.gates.uGlowOn.value = 1;
      o.material.userData.glowK.value.x = LANTERN.glow[1];
      glow.push(o.material.userData.glowK.value);
    });
    return { group: m.group, mats: m.materials, glow };
  },
  /** the third-person model on Pip's root, dithered away with his body when the camera comes close */
  buildBody(pl) {
    let b = this.model();
    if (!b) {
      const mat = toonMat({ glow: true, glowBase: LANTERN.glow[0] });
      b = { group: meshWithOutline(lanternBuilt(1), mat, pl.olMat, { cast: false }), mats: [mat], glow: [mat.userData.glowK.value] };
    } else b.group.traverse((o) => { if (o.isMesh && o.material && o.material.isShaderMaterial) o.material = pl.olMat; });
    for (const m of b.mats) ditherToon(m, pl.fadeU, pl.rimU);
    b.group.name = 'lanternHeld';
    b.group.visible = false;
    b.group.userData.warm = true;
    setLayer(b.group, LAYER.BODY);
    pl.root.add(b.group);
    return b;
  },
  afterCamera(alpha, dt) {
    const g = this.game, S = g.S, L = this.L, pl = g.player;
    if (!S || g.state !== 'play' || !pl.root) return;
    const on = L.on, up = on && !BUSY.includes(pl.state) && !g.skyScene;
    this.k = damp(this.k, up ? 1 : 0, 14, dt);
    this.lit = on ? Math.min(1, this.lit + dt / 0.2) : Math.max(0, this.lit - dt / 0.25);
    // third person: from his belt to his left hand held out, bobbing with his stride
    if (!this.body) this.body = this.buildBody(pl);
    const G3 = this.body.group, k = this.k, H = LANTERN.hand, B = LANTERN.belt;
    G3.visible = (equipped(S) === ID || on || k > 0.05) && pl.state !== 'item';
    const run = clamp(pl.vel.length() / 4.4, 0, 1), seat = g.travel ? g.travel.shift : null, ph = pl.stride ? pl.stride.at(alpha) : 0, sw = Math.sin(ph) * run;
    G3.position.set(lerp(B[0], H[0], k), lerp(B[1], H[1], k) + (Math.abs(sw) * 0.045 + Math.sin(g.time * 2.1) * 0.008) * k, lerp(B[2], H[2], k));
    if (seat) { G3.position.y += seat.y; G3.position.z += seat.z; }   // (up on a bench with him, S-080)
    G3.rotation.set(0.25 * k + sw * 0.16, 0, -0.6 * k + 0.1 * sw);
    for (const v of this.body.glow) v.x = lerp(LANTERN.glow[0], LANTERN.glow[1], this.lit);
    this.hold(up);
    // the reserved light, over his left hand
    if (this.lit <= 0) { this.giveBack(); return; }
    const P = this.light || (this.light = g.sky.reserveLight(ID));
    if (!P) return;
    const r = pl.root.position, f = pl.root.rotation.y, c = Math.cos(f), s = Math.sin(f);
    P.color.setHex(LANTERN.colour); P.distance = L.r; P.decay = LANTERN.decay;
    P.position.set(r.x + H[0] * c + H[2] * s, r.y + H[1] + LANTERN.up, r.z - H[0] * s + H[2] * c);
    const R = g.world && g.world.R;
    P.intensity = LANTERN.power * lightK(g.sky.interior || this.zone, R && R.kind, g.sky.night) * this.lit * (0.97 + 0.03 * Math.sin(g.time * 3.1));
  },
  info() {
    const g = this.game, L = this.L, P = this.light, m = this.body && this.body.group;
    return { raised: L.raised, on: L.on, auto: L.auto, pulse: +L.pulse.toFixed(3), r: L.r, k: +this.k.toFixed(3),
      light: P ? { x: P.position.x, y: P.position.y, z: P.position.z, i: +P.intensity.toFixed(3), r: P.distance } : null,
      source: this.src && this.srcW === g.world ? { ...this.src } : null, held: m && m.visible ? m.position.toArray() : null };
  },
};
export default mod;
