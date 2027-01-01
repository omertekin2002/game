// Villagers: gentle idle/wander, little hop when talked to. WP5 (art §10): they notice Pip — eye contact (head turn,
// or a slow body turn for the GLB villagers) from TUNE.actors.npcLook m, a wave once Pip comes within npcWave m (again
// after he has left the look range), the whole body faces him inside npcWave and while talking, and a wandering villager
// closer than npcBackHop m when a talk starts hops back a little so the FP framing never crops the face. A stay-at-home
// villager (wander 0: Miso behind her shop counter) keeps her spot: the world stages her where its colliders (the counter,
// the shop front) overlap her circle, so she never hops, and anything that moves her walks her straight back.
// Follow mode (an errand with `follow`: Mayor Ribbit's parade, set by interact.js): the villager trails a little behind
// Pip with small hops and stops when he stops; far behind or stuck, he hops to a spot just behind Pip; with Pip out of
// the village circle (TUNE.world.paradeR) he waits at its edge. Leaving it (goHome) walks him back to his spot.
// S-068a: the newcomers (js/content/folk.js) are NPCs like the six; one built from a look record (js/content/looks.js) stands as tall as it says.
// S-077: one of less than half a metre (Puddle, 12 cm) hops as high as he is, and a spot may lift him off the ground (his stool).
// S-088: a moth (js/moth.js) flaps and folds her wings, a drowsy one droops, nods and turns to Pip slowly, with her lids half down (`drowse` 1; 0 wakes her: renderMoth); whoever is
// shorter than Pip looks up at him.
// S-091b: a drowsy moth wakes in the picture (wake: her head comes up, she stretches, a hop and a flutter); any of them can open her wings for a moment (spread); and one with wings that bear
// her flies (`flight`: Flick, ahead of Pip on the Lamp Round; js/lamps-mod.js says where to).
// S-092: Kinako (js/cat.js) keeps his spoon up; his arm never swings down with it.
// A `cue` is a sound of their own and its visual twin (tickCue): Nell's reel clicks, and the tip of her rod twitches with it.
import * as THREE from 'three';
import { G, sfx } from './core.js';
import { Assets, makeModel } from './assets.js';
import { npcDef, stillBuilt, villagerRig } from './models.js';
import { sharedOutline } from './toon.js';
import { glowMat } from './starkin.js';
import { NPC_LOOKS } from './content/looks.js';
import { moveCircle, penetration } from './phys.js';
import { dampAngle, wrapAngle, rand, len2, TAU, angDiff, clamp, damp } from './util.js';
import { actors as TA, world as TW } from './tune.js';
import { settings } from './settings.js';
import { stillFor, stillOf } from './still.js';

const _box = new THREE.Box3(), _gq = new THREE.Quaternion();
/** the light round a moth's lamp (S-088): so many times her height wide; how strong by day and by night */
const LAMP_GLOW = { w: 1.05, day: 0.1, night: 0.62 };
/** past the second distance from the camera (m) a moth is one still shape of two draw calls, nearer than the first her rig again: a town full of them is in one picture (S-088) */
const STILL = [20, 23];
/** how far a drowsy moth's wings hang (rad) */
const DROOP = 0.35;
/** S-091b. A Wickling wakes over `up` s, stretches her wings over `t` s, and flutters; wings opened wide are open for `spread` s: `lift` rad up, and `open` times as large (they unfold) */
const WAKE = { up: 0.7, t: 1.9, spread: 1.2, lift: 0.42, open: 1.5 };
/** S-091b, a flight: the quickest (m/s), how soon she is up to it, how fast she rises and sinks, and her wings' beat (Hz) and swing (rad; less, and slower, with motion comfort) */
const FLIGHT = { v: 8.5, k: 2.6, rise: 4, beat: 11, swing: 0.55 };
let _quad = null;
// catch-up hop: distances behind Pip and turns off straight behind (rad) tried, in order
const CATCH_D = [TA.followCatch, TA.followCatch + 1], CATCH_K = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI];
// moveCircle's options and Pip's collider for a villager's step: reused, no object / array per step (moveCircle reads
// them during the call only)
const _pipC = { x: 0, z: 0, r: 0 }, _pipX = [_pipC], _mv = { r: 0, extra: null };
/** the move options for villager n, with Pip (pl) as the extra collider (or none) */
function mvOpts(n, pl) {
  _mv.r = n.r;
  if (pl) { _pipC.x = pl.pos.x; _pipC.z = pl.pos.z; _pipC.r = pl.r; _mv.extra = _pipX; } else _mv.extra = null;
  return _mv;
}

export class NPC {
  constructor(def, spot) {
    this.def = def;
    this.id = def.id;
    this.name = def.name;
    this.key = def.key;
    this.home = { x: spot.x, z: spot.z };
    this.homeRot = spot.rot ?? 0;           // a stay-at-home villager (wander 0) turns back to this after a chat
    this.lift = spot.lift || 0;             // m over the ground: what he sits on
    this.pos = new THREE.Vector3(spot.x, G.world.ground(spot.x, spot.z) + this.lift, spot.z);
    this.prev = this.pos.clone();
    this.facing = spot.rot ?? 0;
    this.prevFacing = this.facing;
    this.r = def.r ?? 0.38;
    this.berth = def.berth ?? this.r;       // what Pip's body keeps out of (game.dynamicColliders): Nell's bill reaches far past her body
    this.state = 'idle'; this.st = rand(1, 3);
    this.talking = false;
    this.scenePose = null;                  // scene script pose (S-034, cutscenes.js scenePose)
    this.hop = 0; this.hopV = 0;
    this.ph = rand(0, TAU);
    this.look = 0; this.lookYaw = 0;      // eye contact: 0..1 and the head's turn relative to the body (rad)
    this.waveT = 0; this.waved = false;   // wave: time left (s); waved once until Pip leaves the look range
    this.backHop = null;
    this.follow = false;                    // follow mode (Ribbit's parade): trails Pip (followUpdate)
    this.homing = false;                    // walking back to his spot after the parade (homeUpdate)
    this.followT = 0; this.stuckT = 0;      // follow: time to the next little hop; time spent blocked (s)
    this.catchT = 0;                        // follow: time before the next catch-up attempt (s)
    this.catchUps = 0;                      // follow: catch-up hops so far (tests read it)
    this.cueWait = 0; this.cueT = 1e3;      // the cue: time to the next, time since the last (s)
    const look = Object.hasOwn(NPC_LOOKS, def.id) ? NPC_LOOKS[def.id] : null;
    this.wings = !!look && look.rig === 'bird';
    this.tiny = !!look && look.h < 0.5;
    this.shows = !!look && look.acc.includes('spoon');   // S-092: Kinako's right arm is built raised: he holds what he sells up to the light
    this.moth = !!look && look.rig === 'moth' ? look : null;
    this.drowse = this.moth && look.drowsy ? 1 : 0;   // S-088: 1 drowsy, 0 awake; whoever wakes a Wickling sets it (S-091b, S-165)
    this.wakeT = this.spreadT = Infinity;             // S-091b: s since she began to wake; since her wings began to open (under 0: not yet)
    this.flight = null;                               // S-091b: where she flies to, { x, y, z, face? }: her feet at y
    this.root = new THREE.Group();
    const glb = makeModel(def.model || def.key, this.tiny ? { outline: 'tiny' } : {});
    if (glb) { this.root.add(glb.group); this.nodes = {}; this.mats = glb.materials; this.glbGroup = glb.group; }
    else {
      const r = villagerRig(def, Assets.gltf['kit_' + def.key]?.scene);
      this.root.add(r.root);
      this.nodes = r.nodes;
      this.mats = r.mats;
      this.painted = !!r.painted;
      if (this.moth) {
        this.rig = r.root;
        this.still = new THREE.Mesh(undefined, r.mats[0]); this.still.add(new THREE.Mesh(undefined, sharedOutline('char')));
        this.dozes();
        this.still.castShadow = true; this.still.visible = false; this.still.children[0].raycast = () => {};
        this.root.add(this.still);
      } else {
        this.parts = r.root;
        this.afar = stillOf(r.root, 'npc:' + def.id, r.stillPaint);   // S-087: what he is from afar, in one piece (or null)
      }
    }
    if (!glb && !look) this.root.scale.setScalar(def.id === 'shellby' ? 1.1 : 1.05);   // (a look record's rig has its height built in)
    if (this.moth && this.nodes.lamp) {   // no light of the scene's pool: a soft round of it, which the night lets one see
      this.halo = new THREE.Mesh(_quad || (_quad = new THREE.PlaneGeometry(1, 1)), glowMat());
      this.halo.material.color.set(look.pal.lamp); this.halo.renderOrder = 4; this.halo.name = 'lamp glow';
      this.halo.scale.setScalar(look.h * LAMP_GLOW.w);
      this.mats.push(this.halo.material);
      this.root.add(this.halo);
    }
    G.scene.add(this.root);
    if (this.halo) this.hangHalo();
    // model height (once): hurtbox top and the face point the crosshair aims at
    this.root.position.copy(this.pos);
    this.root.updateMatrixWorld(true);
    const h = _box.setFromObject(this.root).max.y - this.pos.y;
    this.height = this.tiny || this.moth ? look.h : h > 0.5 && h < 3 ? h : 1.2;
  }
  /** S-020: out of the scene, its own materials freed (the rig's and the GLB's geometries are shared caches) */
  dispose() {
    if (this.root.parent) this.root.parent.remove(this.root);
    for (const m of this.mats || []) m.dispose();
  }
  hurtbox(out = {}) {
    out.x = this.pos.x; out.z = this.pos.z; out.r = this.r; out.y0 = this.pos.y; out.y1 = this.pos.y + this.height;
    return out;
  }
  /** blob shadow (render; arch §8.2 extension point) */
  blob(out) { out.x = this.root.position.x; out.y = this.pos.y - this.lift; out.z = this.root.position.z; out.r = Math.max(this.tiny ? 0.3 : 0.45, this.r); return out; }
  talkStart() {
    this.talking = true;
    this.hopV = this.tiny ? 1.1 : 2.6;
    this.waveT = 0;
    // too close for a face-to-face framing: hop back a little (away from Pip). Not a stay-at-home villager: her counter
    // keeps Pip at a speaking distance, and a hop through the colliders that overlap her spot would eject her from it
    const pl = G.player;
    if (pl && this.def.wander) {
      const dx = this.pos.x - pl.pos.x, dz = this.pos.z - pl.pos.z, d = Math.hypot(dx, dz);
      if (d < TA.npcBackHop) this.backHop = { x: d > 1e-3 ? dx / d : Math.sin(this.facing), z: d > 1e-3 ? dz / d : Math.cos(this.facing), left: TA.npcBackHop + 0.25 - d };
    }
  }
  talkEnd() { this.talking = false; this.st = rand(1.5, 3); this.state = 'idle'; this.backHop = null; }
  /** start / stop following Pip (an errand with `follow`) */
  setFollow(on) { this.follow = !!on; if (on) this.homing = false; this.stuckT = 0; this.followT = 0; }
  /** stop following and walk back to his spot */
  goHome() { this.follow = false; this.homing = true; this.stuckT = 0; }
  /** S-091b: she wakes, seen to: `wait` s from now (one that is awake already is only glad) */
  wake(wait = 0) { if (this.moth) this.wakeT = -wait; }
  /** S-091b: she opens her wings wide, `wait` s from now */
  spread(wait = 0) { if (this.moth) this.spreadT = -wait; }
  /** S-091b: awake or drowsy from now on, with nothing to be seen of the change */
  setDrowsy(on) { this.drowse = on && this.moth && this.moth.drowsy ? 1 : 0; this.wakeT = Infinity; }
  /** S-091b, each step: she wakes by and by; at the top of her stretch a hop, some dust off her wings and her own word for it */
  tickWake(dt) {
    this.spreadT += dt;
    if (this.wakeT === Infinity) return;
    const was = this.wakeT, t = (this.wakeT += dt);
    if (t < 0) return;
    if (this.drowse > 0) this.drowse = Math.max(0, Math.min(this.drowse, 1 - t / WAKE.up));
    if (was < WAKE.up && t >= WAKE.up) {
      this.bounce(2.8);
      const at = { x: this.pos.x, y: this.pos.y + this.height * 0.8, z: this.pos.z };
      sfx('hello', { ...at, vol: 0.8 }); sfx('wingBuzz', at);
      if (G.fx) G.fx.sparkle(at.x, at.y, at.z, 0xffe6b0, 7, 0.35);
      this.waved = true; this.waveT = 1.3;
    }
    if (t >= WAKE.t) this.wakeT = Infinity;
  }
  /** S-091b: a step of her flight: straight to where she is wanted, the slower the nearer, over water and ropes alike; there she looks to Pip (or to `face`) */
  flyUpdate(dt, pl) {
    const f = this.flight, dx = f.x - this.pos.x, dz = f.z - this.pos.z, d = len2(dx, dz), hold = this.talking;
    const v = hold ? 0 : Math.min(FLIGHT.v, d * FLIGHT.k), to = f.face || pl.pos;
    if (d > 1e-3) { this.pos.x += (dx / d) * Math.min(d, v * dt); this.pos.z += (dz / d) * Math.min(d, v * dt); }
    this.pos.y += clamp((hold ? this.pos.y : f.y) - this.pos.y, -FLIGHT.rise * dt, FLIGHT.rise * dt);
    this.lift = Math.max(0, this.pos.y - Math.max(0, G.world.ground(this.pos.x, this.pos.z)));   // (her shadow, on the planks or the water under her)
    this.facing = dampAngle(this.facing, v > 1.2 ? Math.atan2(dx, dz) : Math.atan2(to.x - this.pos.x, to.z - this.pos.z), 7, dt);
    this.state = 'idle';
  }
  /** back on his spot at once, not following (a new session: Continue puts him home) */
  resetHome() {
    if (this.flight) { this.flight = null; this.lift = 0; }
    this.follow = false; this.homing = false; this.backHop = null; this.talking = false; this.scenePose = null; this.stuckT = 0;
    this.pos.set(this.home.x, G.world.ground(this.home.x, this.home.z) + this.lift, this.home.z);
    this.prev.copy(this.pos);
    this.facing = this.prevFacing = this.homeRot;
    this.hop = 0; this.hopV = 0; this.state = 'idle'; this.st = rand(1, 3);
  }
  /** he lives at another spot from now on, and is there (S-068b, js/game.js syncFolk) */
  moveTo(spot) { this.lift = spot.lift || 0; this.home.x = spot.x; this.home.z = spot.z; this.homeRot = spot.rot ?? this.homeRot; this.resetHome(); }
  /** a scene script's pose step (S-034, cutscenes.js scenePose): hold a pose until pose(null) / scene end */
  pose(anim) {
    this.scenePose = anim || null;
    this.talking = anim === 'talk';
    this.state = anim === 'walk' ? 'walk' : 'idle';
    this.waveT = anim === 'wave' ? 1.3 : 0;
    if (anim === 'wave') this.waved = true;
    else if (anim === 'hop' || anim === 'startle' || anim === 'cheer') this.bounce(2.6);
  }
  /** a small hop up (only from the ground) */
  bounce(v) { if (this.hop === 0 && this.hopV <= 0) this.hopV = this.tiny ? v * 0.4 : v; }
  /** a step toward (tx, tz), stopping `stop` m short of it, at TA.followK × the distance left up to TA.followSpeed m/s
   *  (at least 1.4 m/s); counts time spent blocked */
  stepToward(dt, tx, tz, stop, pl) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z, dist = Math.sqrt(dx * dx + dz * dz);
    if (dist <= stop) { this.stuckT = Math.max(0, this.stuckT - dt * 2); return false; }
    const a = Math.atan2(dx, dz), sp = Math.min(TA.followSpeed, Math.max(1.4, (dist - stop) * TA.followK)), s = Math.min(dist - stop, sp * dt);
    const x0 = this.pos.x, z0 = this.pos.z;
    this.facing = dampAngle(this.facing, a, 8, dt);
    moveCircle(G.world, this, Math.sin(a) * s, Math.cos(a) * s, mvOpts(this, pl));
    this.pos.y = G.world.ground(this.pos.x, this.pos.z);
    const mx = this.pos.x - x0, mz = this.pos.z - z0, moved = Math.sqrt(mx * mx + mz * mz);
    this.stuckT = moved < s * 0.3 ? this.stuckT + dt : Math.max(0, this.stuckT - dt * 2);
    // blocked for a while (a wall, the shore) with no hop that gets him out: he stands and waits instead of walking and
    // hopping on the spot; he keeps trying the step, so he moves on as soon as the way opens
    if (this.stuckT > TA.followStuck) { this.state = 'idle'; return true; }
    this.state = 'walk';
    this.followT -= dt;
    if (this.followT <= 0) { this.bounce(2.2); this.followT = TA.followHop; }
    return true;
  }
  /** a clear spot just behind Pip (inside the village circle), or null */
  spotBehind(pl) {
    const W = G.world, back = pl.facing + Math.PI;
    for (const d of CATCH_D) for (const k of CATCH_K) {
      const a = back + k, x = pl.pos.x + Math.sin(a) * d, z = pl.pos.z + Math.cos(a) * d;
      if (Math.hypot(x, z) > TW.paradeR || !W.walkable(x, z) || penetration(W, x, z, this.r) > 0.01) continue;
      if (Math.abs(W.ground(x, z) - pl.pos.y) > 1.2) continue;   // not up on a ledge or down a bank
      return { x, z };
    }
    return null;
  }
  /** follow mode: trail Pip (or wait at the village edge while he is out of it); far behind or stuck, hop up behind him */
  followUpdate(dt, pl) {
    const R = TW.paradeR, pr = Math.sqrt(pl.pos.x * pl.pos.x + pl.pos.z * pl.pos.z), out = pr > R;
    const dP = len2(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z), toP = Math.atan2(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z);
    this.catchT = Math.max(0, (this.catchT || 0) - dt);
    if (!out && this.catchT <= 0 && (dP > TA.followFar || this.stuckT > TA.followStuck)) {
      this.catchT = 0.25;   // no clear spot (Pip on a ledge, in the water): try again in a moment, not every step
      const q = this.spotBehind(pl);
      if (q) {
        this.pos.set(q.x, G.world.ground(q.x, q.z), q.z);
        this.prev.copy(this.pos);   // a hop, not a slide across the village
        this.facing = this.prevFacing = Math.atan2(pl.pos.x - q.x, pl.pos.z - q.z);
        this.stuckT = 0; this.hop = 0; this.hopV = 0; this.bounce(3.2); this.catchUps++;
        this.state = 'idle';
        return;
      }
    }
    // Pip walks back into him: he steps aside (backs away from Pip) rather than stand in the way of a narrow spot
    if (!out && dP < TA.followGap - 0.8 && !this.backHop) {
      const ax = dP > 1e-3 ? (this.pos.x - pl.pos.x) / dP : Math.sin(this.facing), az = dP > 1e-3 ? (this.pos.z - pl.pos.z) / dP : Math.cos(this.facing);
      const s = Math.min(TA.followGap - dP, 2.6 * dt);
      moveCircle(G.world, this, ax * s, az * s, mvOpts(this, pl));
      this.pos.y = G.world.ground(this.pos.x, this.pos.z);
      this.state = 'walk';
      this.facing = dampAngle(this.facing, toP, 6, dt);
      return;
    }
    // the target: Pip, or the edge of the village circle on his side while he is out of it
    const k = out ? (R - 2) / pr : 1;
    const moving = this.stepToward(dt, pl.pos.x * k, pl.pos.z * k, out ? 0.4 : TA.followGap, pl);
    if (!moving || (!out && dP < TA.followStop)) {
      if (!moving) this.state = 'idle';
      this.facing = dampAngle(this.facing, toP, 6, dt);
    }
  }
  /** after the parade: walk home; blocked for a while (in view or not), hop there instead */
  homeUpdate(dt, pl) {
    const away = len2(this.home.x - this.pos.x, this.home.z - this.pos.z);
    if (away < 0.6 || this.stuckT > TA.followStuck * 2) {
      if (away >= 0.6) { this.pos.set(this.home.x, G.world.ground(this.home.x, this.home.z), this.home.z); this.prev.copy(this.pos); this.bounce(3.2); }
      this.homing = false; this.stuckT = 0; this.state = 'idle'; this.st = rand(1.5, 3);
      return false;
    }
    this.stepToward(dt, this.home.x, this.home.z, 0.4, pl);
    return true;
  }
  /** her cue (js/content/folk.js): with Pip near, free to play and not in a talk with her, the sound at her and her part's kicks (render) */
  tickCue(dt, d) {
    const c = this.def.cue;
    this.cueWait = Math.max(0, this.cueWait - dt); this.cueT += dt;
    if (!c || this.cueWait > 0 || d > c.r || this.talking || !G.game || !G.game.playing) return;
    this.cueWait = c.every; this.cueT = 0;
    if (c.glints && G.fx) {   // (dust off her wings)
      const s = this.moth ? this.moth.h * 0.55 : 0.4, a = this.facing;
      for (const sd of [-1, 1]) G.fx.sparkle(this.pos.x + Math.cos(a) * s * sd, this.pos.y + s, this.pos.z - Math.sin(a) * s * sd, 0xffe6b0, Math.ceil(c.glints / 2), 0.16);
    }
    sfx(c.sfx, { x: this.pos.x, y: this.pos.y + this.height * 0.8, z: this.pos.z });
  }
  update(dt) {
    this.prev.copy(this.pos);
    this.prevFacing = this.facing;
    this.st -= dt;
    this.hopV -= 14 * dt;
    this.hop = Math.max(0, this.hop + this.hopV * dt);
    if (this.hop === 0 && this.hopV < 0) this.hopV = 0;
    this.waveT = Math.max(0, this.waveT - dt);
    if (this.moth) this.tickWake(dt);
    if (this.scenePose) return;   // scene script directs pose and facing until clearSceneParts
    const pl = G.player;
    const d = len2(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z), toP = Math.atan2(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z);
    this.tickCue(dt, d);
    // eye contact within npcLook: the head turns to Pip (clamped ±60°), the rest of the turn is the body's job
    const sees = this.talking || d < TA.npcLook;
    this.look = damp(this.look, sees ? 1 : 0, 6, dt);
    this.lookYaw = clamp(angDiff(this.facing, toP), -1.05, 1.05);
    if (d > TA.npcLook + 0.5) this.waved = false;
    if (!this.talking && !this.waved && !this.follow && !(this.drowse > 0.5) && d < TA.npcWave) {   // no hello every time a follower catches up
      this.waved = true; this.waveT = 1.3;
      sfx('hello', { x: this.pos.x, y: this.pos.y + this.height * 0.8, z: this.pos.z, vol: 0.7 });
    }
    if (this.flight) { this.backHop = null; this.flyUpdate(dt, pl); return; }
    if (this.backHop) {
      const s = Math.min(this.backHop.left, dt * 2.2);
      if (s > 0) moveCircle(G.world, this, this.backHop.x * s, this.backHop.z * s, mvOpts(this, pl));
      this.backHop.left -= s;
      this.pos.y = G.world.ground(this.pos.x, this.pos.z);
      if (this.backHop.left <= 0) this.backHop = null;
    }
    // follow mode (the parade) and the walk home after it: their own movement, the talk turns him to Pip as usual
    if (!this.talking && !this.backHop) {
      if (this.follow) { this.followUpdate(dt, pl); return; }
      if (this.homing && this.homeUpdate(dt, pl)) return;
    }
    // a stay-at-home villager (wander 0, a shopkeeper) something moved shuffles back to her spot as soon as the talk is
    // over (still facing Pip while he is close), straight back: her spot overlaps the counter's and the shop's colliders,
    // so a collider-resolved walk could never reach it (the old "stuck: this is home now" stranded her). Only Pip, standing
    // in the way, makes her wait
    const wander = this.def.wander || 0;
    let homing = false;
    if (!wander && !this.talking && !this.backHop) {
      const away = len2(this.home.x - this.pos.x, this.home.z - this.pos.z);
      if (away > 0.02) {
        const a = Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z), s = Math.min(away, TA.npcHome * dt);
        const nx = this.pos.x + Math.sin(a) * s, nz = this.pos.z + Math.cos(a) * s;
        if (len2(pl.pos.x - nx, pl.pos.z - nz) >= this.berth + pl.r) { this.pos.x = nx; this.pos.z = nz; }
        this.pos.y = G.world.ground(this.pos.x, this.pos.z) + this.lift;
        homing = true;
        if (d >= TA.npcWave) { this.state = 'walk'; this.facing = dampAngle(this.facing, a, 6, dt); return; }
      }
    }
    if (this.talking || d < TA.npcWave) {
      this.facing = dampAngle(this.facing, toP, this.drowse > 0.5 ? 3 : 8, dt);
      this.state = homing ? 'walk' : 'idle';
      return;
    }
    // the GLB villagers have no head node: inside the look range their whole body turns slowly instead
    if (this.glbGroup && sees) this.facing = dampAngle(this.facing, toP, 2.2, dt);
    if (!wander) {
      this.state = 'idle';
      if (!(this.glbGroup && sees)) this.facing = dampAngle(this.facing, this.homeRot ?? this.facing, 2, dt);
      return;
    }
    if (sees && this.state === 'walk') { this.state = 'idle'; this.st = rand(1.5, 3); }   // stop to look at Pip
    if (this.state === 'idle' && this.st <= 0 && !sees) {
      this.state = 'walk';
      this.st = rand(1.0, 2.2);
      const toHome = Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z);
      const away = len2(this.home.x - this.pos.x, this.home.z - this.pos.z);
      this.dir = away > wander * 0.6 ? toHome + rand(-0.5, 0.5) : rand(0, TAU);
    } else if (this.state === 'walk') {
      const sp = 0.9;
      this.facing = dampAngle(this.facing, this.dir, 6, dt);
      moveCircle(G.world, this, Math.sin(this.dir) * sp * dt, Math.cos(this.dir) * sp * dt, mvOpts(this, pl));
      if (len2(this.home.x - this.pos.x, this.home.z - this.pos.z) > wander + 0.5) this.dir = Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z);
      this.pos.y = G.world.ground(this.pos.x, this.pos.z);
      if (this.st <= 0) { this.state = 'idle'; this.st = rand(2, 5); }
    }
  }
  render(alpha, time) {
    const p = this.root.position;
    p.lerpVectors(this.prev, this.pos, alpha);
    // nobody is drawn past TA.npcFar m of the camera, where he is a few pixels (S-068b: from the end of Nell's Jetty the whole village lies behind the Shores). Asked here, by where he is this
    // frame: a scene may just have brought him from afar
    const C = G.camera ? G.camera.position : p;
    this.root.visible = (p.x - C.x) ** 2 + (p.z - C.z) ** 2 < TA.npcFar * TA.npcFar;
    if (!this.root.visible) return;
    p.y += this.hop;
    this.root.rotation.y = this.prevFacing + wrapAngle(this.facing - this.prevFacing) * alpha;
    if (this.still) {
      const far = (p.x - C.x) ** 2 + (p.z - C.z) ** 2 > STILL[this.still.visible ? 0 : 1] ** 2 && !(this.wakeT < WAKE.t || this.spreadT < WAKE.spread || this.flight);   // (one that stirs is her whole self)
      this.still.visible = far; this.rig.visible = !far;
      if (far) { this.dozes(); this.still.rotation.z = this.drowse * 0.045 * Math.sin(time * Math.PI + this.ph); if (this.halo) this.shine(1); return; }
    }
    const n = this.nodes;
    const walking = this.state === 'walk';
    const ph = time * 9 + this.ph;
    const wave = this.waveT > 0 ? Math.sin(Math.min(1, this.waveT / 0.25) * Math.PI / 2) * Math.min(1, (1.3 - this.waveT) / 0.2 + 0.01) : 0;
    if (this.glbGroup) {
      const g = this.glbGroup;
      g.rotation.z = walking ? Math.sin(ph) * 0.07 : Math.sin(time * 1.2 + this.ph) * 0.025 + wave * Math.sin(time * 14) * 0.08;
      g.rotation.x = this.scenePose === 'lookUp' ? -0.15 : this.talking ? Math.sin(time * 8) * 0.04 : 0;
      g.position.y = walking ? Math.abs(Math.sin(ph)) * 0.05 : wave * Math.abs(Math.sin(time * 9)) * 0.06;
      g.scale.set(1 - Math.sin(time * 2.4 + this.ph) * 0.01, 1 + Math.sin(time * 2.4 + this.ph) * 0.02, 1);
    }
    if (n.body) {
      n.body.rotation.z = walking ? Math.sin(ph) * 0.08 : Math.sin(time * 1.2 + this.ph) * 0.03;
      n.body.position.y = walking ? Math.abs(Math.sin(ph)) * 0.04 : 0;
      n.body.scale.y = 1 + Math.sin(time * 2.4 + this.ph) * 0.02;
    }
    if (this.afar && stillFor(this.afar, this.parts, (p.x - C.x) ** 2 + (p.z - C.z) ** 2, !this.scenePose && !this.talking)) {
      if (n.body) { this.afar.rotation.z = n.body.rotation.z; this.afar.position.y = n.body.position.y; this.afar.scale.y = n.body.scale.y; }
      return;
    }
    // eye contact: the head turns toward Pip (and tilts a little while listening)
    if (n.head) n.head.rotation.set(this.scenePose === 'lookUp' ? -0.35 : this.talking ? Math.sin(time * 8) * 0.06 : 0, this.lookYaw * this.look, this.talking ? Math.sin(time * 3) * 0.08 : Math.sin(time * 0.9 + this.ph) * 0.05 + wave * 0.12);
    // a pelican's pouch wobbles as she talks
    if (n.pouch) n.pouch.scale.set(1, 1 + (this.talking ? 0.09 * Math.sin(time * 13) : 0.02 * Math.sin(time * 2.4 + this.ph)), 1);
    const cue = this.def.cue;
    if (this.moth && n.armL) { this.renderMoth(n, time, walking, wave); return; }
    if (cue && n[cue.part]) n[cue.part].rotation.z = -cue.deg * Math.PI / 180 * Math.exp(-(this.cueT - Math.min(cue.kicks - 1, Math.floor(this.cueT / cue.gap)) * cue.gap) / 0.06);
    if (n.armL) {
      // A held book or spade has a longer lever than an empty paw.
      const holding = this.painted && (this.id === 'digby' || this.id === 'hoot');
      n.armL.rotation.x = walking ? -Math.sin(ph) * (holding ? 0.16 : 0.5) : 0;
      n.armR.rotation.x = walking ? Math.sin(ph) * 0.5 : 0;
      // Gesture away from the satchel or cape. Keep a held prop near the chest.
      const gesture = holding ? -0.12 : this.painted || this.wings ? 0.28 : -0.4;
      n.armL.rotation.z = this.talking ? gesture * (1 + Math.abs(Math.sin(time * 6))) : 0;
      // The painted sleeves already flare out. Keep the wave beside the cheek.
      if (this.painted) n.armR.rotation.x += wave * 0.32;
      if (this.shows) {   // (every few seconds, and as he talks of it, a little higher, and it turns to the light; a hello shakes it)
        const up = this.talking ? 0.5 + 0.5 * Math.sin(time * 5) : Math.max(0, Math.sin(time * 1.1 + this.ph)) ** 3;
        n.armR.rotation.set(-0.1 * up, 0.25 * up, -0.16 * up - wave * (0.14 + 0.16 * Math.sin(time * 13)));
        return;
      }
      n.armR.rotation.z = wave > 0 ? -wave * ((this.painted ? 1.64 : this.wings ? 1.9 : 2.3) + Math.sin(time * 14) * 0.35) : 0;
    }
  }
  /** a moth's wings, lids, lamp and candle (S-088): the body and the head have moved already */
  renderMoth(n, time, walking, wave) {
    const L = this.moth, k = this.drowse, cue = this.def.cue || {}, t = this.cueT, sway = Math.sin(time * Math.PI + this.ph), still = settings.get('reduceMotion');
    // up at Pip, who is taller than most of them: the shorter she is and the nearer he, the more; a drowsy one's head sinks, and comes up a little for him
    const pl = G.player, d = Math.max(0.6, len2(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z)), up = clamp(Math.atan2(pl.pos.y + 0.8 - this.pos.y - L.h * 0.78, d) * 0.8, -0.2, 0.5) * this.look;
    n.head.rotation.x += k * (0.14 + 0.05 * sway) * (1 - 0.6 * this.look) - up;
    n.head.rotation.z += k * 0.07 * Math.sin(time * Math.PI + this.ph - 0.6);
    if (n.body) n.body.rotation.z += k * 0.045 * sway;
    if (n.lids) n.lids.visible = k > 0.5;
    // the wings: up from their rest, both alike; the right one waves
    let a = 0.04 * Math.sin(time * 1.6 + this.ph) - k * DROOP;
    const up1 = (s, T) => (s > 0 && s < T ? Math.sin(Math.min(1, s / (T * 0.3)) * Math.PI / 2) * clamp((T - s) / (T * 0.35), 0, 1) : 0);   // up quickly, held, and down
    const waking = this.wakeT > 0 && this.wakeT < WAKE.t, wide = Math.max(up1(this.spreadT, WAKE.spread), up1(this.wakeT, WAKE.t));
    if (waking) n.head.rotation.x -= 0.35 * Math.sin(Math.min(1, this.wakeT / WAKE.t) * Math.PI);   // (she looks up first)
    if (waking && this.wakeT > WAKE.up && !still) a += 0.2 * Math.sin(time * 46);
    if (this.spreadT < WAKE.spread) n.head.rotation.x -= 0.25 * wide;
    a += (WAKE.lift + k * DROOP) * wide;
    n.armL.scale.setScalar(1 + (WAKE.open - 1) * wide); n.armR.scale.copy(n.armL.scale);
    if (this.flight) a += 0.25 + (still ? 0.12 : FLIGHT.swing) * Math.sin(time * TAU * (still ? 2 : FLIGHT.beat));
    if (cue.stir && t < 1) a += cue.stir * Math.sin(Math.min(1, t / 0.9) * Math.PI) * (L.flutter && !still ? Math.sin(time * 40) : 1);
    if (L.flutter) a += (still ? 0.06 : 0.2) * Math.sin(time * TAU * L.flutter);
    if (walking) a += 0.18 * Math.abs(Math.sin(time * 9 + this.ph));
    if (this.talking) a += (L.wings === 'cloak' ? 0.07 : 0.16) * Math.abs(Math.sin(time * 5));
    n.armL.rotation.z = a;
    n.armR.rotation.z = -a - wave * ((L.wings === 'cloak' ? 0.55 : 0.7) + Math.sin(time * 12) * 0.18);
    if (!n.lamp) return;
    // what hangs from the hook swings a little; her lamp brightens as the candle is relit, a paper lantern flickers
    n.lamp.rotation.z = 0.05 * Math.sin(time * 1.9 + this.ph) + 0.1 * wave * Math.sin(time * 9);
    const mat = this.lampMat || (this.lampMat = n.lamp.children[0].material);
    const lit = 1 + (cue.glow && t < cue.for + 0.4 ? cue.glow * Math.min(1, t / 0.1) * clamp((cue.for + 0.4 - t) / 0.4, 0, 1) : 0) - (cue.flicker && t < cue.flicker ? 0.35 * (still ? Math.sin(t / cue.flicker * Math.PI) : 0.5 + 0.5 * Math.sin(time * 38)) : 0);
    mat.userData.glowK.value.x = lit;
    this.hangHalo(); this.shine(lit);
    if (n.flame) { const f = cue.glow && t < 0.45 ? (t < 0.1 ? 0 : 1.7 * Math.sin((t - 0.1) / 0.35 * Math.PI * 0.8)) : 1 + 0.08 * Math.sin(time * 11 + this.ph); n.flame.scale.set(0.6 + 0.4 * f, Math.max(0.001, f), 0.6 + 0.4 * f); }
  }
  /** her far shape as she is now, drowsy or awake */
  dozes() {
    const q = stillBuilt(npcDef(this.id), this.drowse > 0.5 ? DROOP : 0);
    this.still.geometry = q.geo; this.still.children[0].geometry = q.ol;
  }
  /** the light round a moth's lamp: where the lamp swings to */
  hangHalo() {
    this.root.updateWorldMatrix(true, true);
    this.root.worldToLocal(this.nodes.lamp.getWorldPosition(this.halo.position)); this.halo.position.y -= this.moth.h * 0.12;
  }
  /** and how bright it is: its face to the camera, `lit` times its light */
  shine(lit) {
    const h = this.halo, night = G.sky ? G.sky.night : 0;
    h.material.opacity = (LAMP_GLOW.day + (LAMP_GLOW.night - LAMP_GLOW.day) * night) * (1 + (lit - 1) * 1.5);
    if (G.camera) h.quaternion.copy(this.root.quaternion).invert().multiply(_gq.copy(G.camera.quaternion));
  }
}
