// Boss bodies and the shared fight flow: Grumble Shroom (woods), Captain Pinch (shores), Frostbun (peaks). GLB model if
// present, else procedural. Every boss has a def in js/boss/defs.js and runs its moves on the move runner
// (js/boss/runner.js) from its module (js/boss/grumble.js, pinch.js, frostbun.js; S-043, S-044).
// WP5 (readable from a 0.88 m eye, no scale-up): every attack starts with EV.TELEGRAPH (C3), a coral body pulse, a
// glint and a whole-body tell (the GLBs have no limbs: lean / rise / swell); openings (stunned, recovering after a big
// attack) pulse gold with sparkles at belly height and set boss.opening. Telegraphs match the damage exactly: the
// shockwave light wall spans its hit band (fight.js) and glows at the Shroom's feet from the crouch, Pinch's charge
// stripe is his contact width and his snap stripe is the snap's whole hit area, Frostbun's slide stripe ends where the
// slide ends (the arena wall stops it), and the full 2.9 m landing disc (rim wall) + sky pillar + whistle shows from
// the crouch. Passive contact shoves (no damage) out to TA.room[id], so the FP eye keeps a sword's length from the body
// and the tells stay in view (also while it dies); only charges and slides hurt on contact, once per rush, bowling Pip
// out of their path. A string of hits worth ≥ TA.shrug.hits damage taken in a row outside an opening is shrugged off (Pip
// shoved out of reach, no damage) and answered with an attack, so the gold openings are where a long string of hits lands. A boss landing on
// Pip moves itself off him; nothing brings the FP eye inside TA.keepOut[id] of its centre.
import * as THREE from 'three';
import { G, sfx } from './core.js';
import { REMATCH } from './data.js';
import { makeModel, Assets } from './assets.js';
import { instRig, bossDef, ROLLO_BALL } from './models.js';
import { telegraph } from './entities.js';
import { clamp, lerp, dampAngle, wrapAngle, rand, TAU, len2, Ease } from './util.js';
import { actors as TA } from './tune.js';
import { STEP } from './clock.js';
import { BOSS_DEFS, BOSS_MODS, startHp } from './boss/defs.js';
import { MoveRunner } from './boss/runner.js';
import { shortKey } from './boss/rules.js';
import { isHall, holdIn, wallAhead } from './boss/arena.js';

const DANGER = new THREE.Color(TA.danger), CHANCE = new THREE.Color(TA.chance), WHITE = new THREE.Color(1, 1, 1);
// wind-up tells per state: lean (+ forward), rise, swell (× TA.lean°, TA.rise m, TA.swell), and the glint points
// (x, z in m in the boss frame, y as a fraction of its height)
const TELL = {
  stompCrouch: [-0.6, -0.6, 1], sporeWind: [-1, 1, 1], summon: [0, 1, 0.5],
  chargeWind: [0.9, -0.5, 0.5], snapWind: [-1, 1, 0.8], bubbleWind: [-0.6, 0.6, 1],
  crouch: [0.3, -1, 1], throwWind: [-1, 1, 0.6], slideWind: [0.9, -0.5, 0.4],
};
// (S-061a: a module may bring its own `tell` { state: [lean, rise, swell] } and `glints`)
const GLINTS = { woods: [[0, 0.95, 0.35]], shores: [[1.05, 0.62, 0.95], [-1.05, 0.62, 0.95]], peaks: [[0.35, 0.97, 0.2], [-0.35, 0.97, 0.2]] };
/** the handover sit: how far the body lowers (m) and tilts back (rad) */
const SIT = { drop: 0.35, lean: 0.12 };
export { RING_HINT } from './boss/grumble.js';

/** a GLB's named objects, for a module that poses its boss (S-061a): name → the first of that name, its place at rest kept as a rig's is */
export function namedNodes(root) {
  const out = {};
  root.traverse((o) => { if (o.name && !out[o.name]) { out[o.name] = o; o.userData.rest = o.position.clone(); } });
  return out;
}
/** a guardian's body: its shipped GLB (makeModel), else the procedural rig (instRig + bossDef) → { group, mats (this
 *  instance's own materials: dispose them with the body; the geometry is the shared template's), nodes, height (its
 *  in-game height, m), glb }. The Boss builds its body here, and so do the bloom watchers (cutscenes.js, S-006) */
export function bossBody(id, outline = 'prop') {
  const def = BOSS_DEFS[id];
  const glb = makeModel(def.model, { outline });
  if (glb) return { group: glb.group, mats: glb.materials, nodes: BOSS_MODS[id] && BOSS_MODS[id].pose ? namedNodes(glb.group) : {}, height: glb.height, glb: true };
  const r = instRig(bossDef(shortKey(id)), { outline });
  return { group: r.root, mats: r.mats, nodes: r.nodes, height: def.height, glb: false };
}

export class Boss {
  /** `opts.rematch`: a guardian rematch after the bloom (fight.js): napping until Pip wakes it with Use, hpK × its
   *  hpMax (def.rematch, else data.js REMATCH), enraged from def.rematch.enrage (else REMATCH.enrage) of its HP; same moves and wind-ups. Its
   *  first-fight HP is hp(def, S) (HP by count, js/boss/defs.js). `opts.sat`: a Catcher already sitting after
   *  its handover (S-005; Continue before the bloom): state 'sat', no tells, never attacks, its collider kept. `opts.nap` (S-061a):
   *  a calmed boss asleep in its hall, without a rematch to wake it for.
   *  S-061a, what a module (js/boss/<name>.js) may add beside its moves and states: init(b); step(b, dt), every step whatever the
   *  state; pose(b, alpha, time), after the body is posed (b.nodes: the rig's, or a GLB's by name); onHit(b, h) → 'knock' (moved, not
   *  hurt), null (nothing happens) or undefined (the common rule); clear(b), what it drew goes; rush, the states that hurt on
   *  contact; sit { drop, lean }, headAt(b); tell, glints */
  constructor(id, arena, opts = {}) {
    this.id = id;
    const def = (this.def = BOSS_DEFS[id]);
    if (!def) throw new Error(`Boss ${id}: no def in js/boss/defs.js`);
    this.name = def.name;
    this.arena = arena;
    this.rematch = !!opts.rematch;
    this.enrageAt = this.rematch ? (def.rematch ? def.rematch.enrage : REMATCH.enrage) : def.enrageAt ?? 0.5;
    this.maxHp = startHp(def, G.game && G.game.S, this.rematch);
    this.hp = this.maxHp;
    this.r = def.r;
    // the move runner runs its moves and states from its module
    const mod = (this.mod = BOSS_MODS[id]);
    this.runner = new MoveRunner(this, def, mod);
    this.pos = new THREE.Vector3(arena.x, arena.h, arena.z);
    this.prev = this.pos.clone();
    this.vel = new THREE.Vector2();
    this.facing = arena.entAng; // look toward the entrance
    this.prevFacing = this.facing;
    this.state = 'sleep'; this.st = 0; this.t = 0;
    this.iframes = 0; this.flash = 0; this.squash = 0; this.lift = 0;
    this.cool = 2.0; this.dead = false; this.dying = false;
    this.opening = false;         // a stunned / recovering boss: hits are free (HUD "Now!" tag, gold pulse)
    this.lined = false;           // a puzzle's next hit does it (S-061a): the same gold pulse
    this.echo = 0;
    this.hits = [];
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';   // lean / roll in the boss's own frame after the facing yaw
    const body = bossBody(id, 'prop');
    this.root.add(body.group); this.bodyGroup = body.group; this.mats = body.mats; this.nodes = body.nodes; this.height = body.height; this.glb = body.glb;
    // the guardians' models are deferred (assets/manifest.js: loaded right after the boot's assets): a boss made before
    // its model landed (a very quick Play) wears the procedural rig until then, and its model after
    if (!body.glb && Assets.modelPending(def.model)) {
      this.offModel = Assets.onModel((k) => { if (k === def.model) this.wearModel(); });
    }
    // the handover sit (S-005): sitting = lowering into the pose (updateSitting), sat = sitting down for good (until the
    // bloom: talks, never fights); sitK 0 → 1 is how far into the pose. A sat boss keeps dying = true (never dead): every
    // fight path (sword, lock-on, aim assist, lunge) already leaves a dying boss alone
    this.sitting = false; this.sat = false; this.sitK = 0; this.prevSitK = 0;
    if (opts.sat && !this.rematch) { this.sat = true; this.dying = true; this.state = 'sat'; this.sitK = this.prevSitK = 1; }
    this.root.position.copy(this.pos);
    this.napping = !!opts.nap;
    /** S-061a: > 0 while it is curled into a ball of this radius (m): its hurt volume, its body and its room are the ball's.
     *  ballK: how far its room has closed in on the ball (0-1; its module eases it, so that nobody is shoved in one step) */
    this.ballR = 0; this.ballK = 0;
    /** how far off a hall's walls its centre stays (m); null: its radius */
    this.wallR = null;
    if (mod.init) mod.init(this);
    G.scene.add(this.root);
  }
  /** sim-space hurt volume: vertical cylinder { x, z, r, y0, y1 } from the floor + lift up the model height */
  hurtbox(out = {}) {
    out.x = this.pos.x; out.z = this.pos.z; out.r = this.ballR || this.r; out.y0 = this.pos.y; out.y1 = this.pos.y + (this.ballR ? 2 * this.ballR : this.height);
    return out;
  }
  /** blob shadow on the arena floor, shrinking as the boss lifts off (render; arch §8.2 extension point) */
  blob(out) { if (!this.root.visible) return null; out.x = this.root.position.x; out.y = this.pos.y - this.lift; out.z = this.root.position.z; out.r = this.r * (1.1 - Math.min(0.5, this.lift * 0.08)); return out; }
  /** the shipped death: flickering and popping until it bursts (not the handover sit) */
  get bursting() { return this.dying && !this.sitting && !this.sat; }
  get enraged() { return this.hp <= this.maxHp * this.enrageAt; }
  /** in a wind-up or an attack (not walking, recovering or stunned) */
  get busy() { return !(this.state === 'walk' || this.state === 'recover' || this.state === 'stunned' || this.state === 'intro' || this.state === 'sleep'); }
  get speedK() { return this.enraged ? 1.4 : 1; }
  /** the contact width every telegraph matches: centre distance at which a charge / slide touches Pip */
  get touchR() { return this.r + (G.player ? G.player.r : 0.32) + TA.stripePad; }
  /** personal space: passive contact keeps Pip's centre this far from the boss's (within wooden-sword reach) */
  get room() { return this.ballR ? this.keepOut : this.ballK > 0 ? Math.min(this.keepOut + 0.9, this.def.room) : (TA.room && TA.room[this.id]) || this.def.room || this.r + 1.2; }
  /** the closest Pip's centre (the FP eye) ever gets to the boss's: its body's reach at eye height + the near plane */
  get keepOut() {
    const own = (TA.keepOut && TA.keepOut[this.id]) || this.def.keepOut || this.r * 0.85 + 0.34;
    return this.ballK > 0 ? lerp(own, ROLLO_BALL + 0.34, this.ballK) : own;
  }
  /** the radius of its body collider for Pip (game.dynamicColliders), so the collider stops his centre at keepOut */
  get colliderR() { return this.keepOut - (G.player ? G.player.r : 0.32); }
  /** … and while it sleeps or sits (nothing shoves Pip off it then): its body, never inside keepOut, and as far off as its def's `restOut`
   *  asks, from where the eye sees all of its face */
  get restR() { return Math.max(this.r, Math.max(this.keepOut, this.def.restOut || 0) - (G.player ? G.player.r : 0.32)); }
  dist() { const p = G.player.pos; return len2(p.x - this.pos.x, p.z - this.pos.z); }
  dirTo() { const p = G.player.pos; return Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  clampArena(margin = 1.2) {
    if (isHall(this.arena)) return holdIn(this.arena, this.pos, this.wallR ?? this.r) !== 0;
    const a = this.arena, dx = this.pos.x - a.x, dz = this.pos.z - a.z, d = len2(dx, dz);
    const lim = a.r - this.r - margin + 1.2;
    if (d > lim) { this.pos.x = a.x + (dx / d) * lim; this.pos.z = a.z + (dz / d) * lim; return true; }
    return false;
  }
  /** distance along yaw `ang` from the boss centre to where clampArena stops it */
  runTo(ang) {
    if (isHall(this.arena)) return wallAhead(this.arena, this.pos.x, this.pos.z, Math.sin(ang), Math.cos(ang), this.wallR ?? this.r);
    const a = this.arena, lim = a.r - this.r, px = this.pos.x - a.x, pz = this.pos.z - a.z, dx = Math.sin(ang), dz = Math.cos(ang);
    const b = px * dx + pz * dz, c = px * px + pz * pz - lim * lim, disc = b * b - c;
    return disc > 0 ? Math.max(0, -b + Math.sqrt(disc)) : 0;
  }
  /** the farthest a rush of `sp` m/s lasting `T` s carries the centre along yaw `ang` while it can still hurt (the
   *  wall stops it; the last step's move is after the last hit test) */
  rushTo(ang, sp, T) { return Math.min(sp * STEP * Math.max(0, Math.ceil(T / STEP - 1e-6) - 1), this.runTo(ang)); }
  /** Pinch's snap along yaw `ang`: how far ahead of his centre the hit area (and its stripe) reaches */
  snapLen(ang) { return this.rushTo(ang, TA.snap[2], TA.snap[3]) + TA.snap[0] + TA.snap[1]; }
  /** Frostbun's slide along yaw `ang`: its stripe length (the path to the wall or to the slide's end, + touchR) */
  slideLen(ang) { return this.rushTo(ang, TA.slide[0] * Math.sqrt(this.speedK), TA.slide[1]) + this.touchR; }
  edgeDist() { const a = this.arena; return a.r - len2(this.pos.x - a.x, this.pos.z - a.z); }
  set(state, st) { this.state = state; this.st = st; this.stT = 0; this.windDur = st; this.rushHurt = false; this.windHits = 0; if (state === 'walk') this.walkAt = this.t; }
  wake() { this.set('intro', 2.0); }
  /** C3 + the tell: the wind-up begins (t = seconds until it can hit) */
  windUp(state, dur, kind, t) {
    this.set(state, dur);
    this.lastAtk = state;
    this.vel.set(0, 0);
    const h = this.height, s = Math.sin(this.facing), c = Math.cos(this.facing);
    for (const g of GLINTS[this.id] || this.mod.glints || []) if (G.fx) G.fx.ground.glint(this.pos.x + g[0] * c + g[2] * s, this.pos.y + g[1] * h, this.pos.z - g[0] * s + g[2] * c, { size: 0.9, life: 0.28 });
    telegraph(this, kind, this.pos.x, this.pos.y + h * 0.6, this.pos.z, t);
  }
  /** a hit-free window after a big attack: gold pulse + sparkles (boss.opening) */
  openFor(state, st) { this.set(state, st); this.opening = true; }

  update(dt) {
    this.prev.copy(this.pos);
    this.prevFacing = this.facing;
    this.t += dt;
    this.st -= dt; this.stT = (this.stT || 0) + dt;
    this.iframes = Math.max(0, this.iframes - dt);
    this.flash = Math.max(0, this.flash - dt * 6);
    this.squash *= Math.exp(-7 * dt);
    this.prevSitK = this.sitK;
    if (this.mod.step) this.mod.step(this, dt);
    if (this.sat) return;
    if (this.dying) return this.updateDying(dt);
    if (this.state === 'sleep') return;
    if (this.state === 'intro') {
      this.facing = dampAngle(this.facing, this.dirTo(), 5, dt);
      if (this.stT > 0.6 && this.stT < 0.65 + dt) { this.squash = -0.8; sfx('stomp', this.at(0)); G.cam.shake(0.6); }
      if (this.st <= 0) this.set('walk', 0.5);
      return;
    }
    if (G.player.state === 'dizzy') { this.vel.multiplyScalar(0.9); return; }
    // the module's every-step work, whatever the state (the Shroom's enraged echo ring and its stomp's glow)
    this.runner.always(dt);
    if (this.state !== 'recover' && this.state !== 'stunned') this.opening = false;
    // a string of hits outside an opening, while it is free to act: shrug Pip off and answer with an attack
    if (this.combo >= TA.shrug.hits && (this.state === 'walk' || (this.state === 'recover' && !this.opening))) this.shrug();
    // hits while it winds up or attacks: it shoves Pip off (no damage) and goes on with the attack, so the tell is read from
    // outside sword reach (a Pip who swung through every tell and volley used to land a third of all his hits there)
    else if (TA.shrug.wind && this.windHits >= TA.shrug.wind && this.busy && !(this.shrugT > 0)) this.shrug(true);
    this.runner.tick(dt);
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.y * dt;
    const hitEdge = this.clampArena();
    if (hitEdge && this.onEdge) this.onEdge();
    this.pos.y = this.arena.h + this.lift;
    // contact: charges and slides hurt; otherwise the boss keeps Pip at arm's (sword's) length (shoved, no damage)
    const pl = G.player;
    const d = this.dist();
    const rush = this.state === 'charge' || this.state === 'slide' || (!!this.mod.rush && this.mod.rush.includes(this.state));
    this.shrugT = Math.max(0, (this.shrugT || 0) - dt);
    // (the Shroom's stomp hop keeps its room too: walking under it would bury the landing in the FP view)
    if ((this.lift < 1.2 || this.state === 'stompAir') && !this.dying) {
      if (rush) { if (d < this.touchR) this.rushHit(pl, d); }
      else if (this.shrugT > 0) this.shove(pl, d, TA.shrug.v);
      else if (d < this.room) this.shove(pl, d);
    }
    // (not during a rush: stepping the boss back off Pip every step pinned him in front of it for the whole rush)
    // (nor a ball: Pip walking into it would push it along)
    if (this.lift < 1 && !rush && !this.ballR) this.separate(pl, d);
    // an opening's gold sparkles at belly height: TA.sparkleHz per second of sim time (not per rendered frame)
    if (this.opening && G.fx) {
      this.sparkT = (this.sparkT || 0) + dt * TA.sparkleHz;
      for (; this.sparkT >= 1; this.sparkT--) {
        const s = Math.sin(this.facing), c = Math.cos(this.facing), a = rand(-0.8, 0.8);
        G.fx.sparkle(this.pos.x + s * this.r * 0.9 + c * a, this.arena.h + rand(0.8, 1.4), this.pos.z + c * this.r * 0.9 - s * a, TA.chance, 1, 0.15);
      }
    } else this.sparkT = 0.5;
  }
  /** passive contact: push Pip out toward this.room (a velocity, so the FP eye glides); `v` given: at least that fast
   *  wherever he is (the shrug) */
  shove(pl, d, v = 0) {
    if (pl.state === 'dizzy' || pl.frozen) return;
    const dx = pl.pos.x - this.pos.x, dz = pl.pos.z - this.pos.z, l = d || 1;
    if (!v) v = TA.shove * clamp((this.room - d) / 0.5, 0.35, 1);
    const out = (pl.vel.x * dx + pl.vel.y * dz) / l;
    if (out < v) { pl.vel.x += (dx / l) * (v - out); pl.vel.y += (dz / l) * (v - out); }
  }
  /** a charge / slide reaching Pip: it hurts once per rush (each step of a rush used to hurt again as soon as the 1 s
   *  i-frames ran out, while separate() kept the boss parked in front of him: one Pinch charge took 6 HP), and it bowls
   *  him sideways out of its path, so the rush carries on past him to the wall (its bonk and opening) */
  rushHit(pl, d) {
    const fx = Math.sin(this.cd), fz = Math.cos(this.cd), dx = pl.pos.x - this.pos.x, dz = pl.pos.z - this.pos.z;
    const side = dx * fz - dz * fx >= 0 ? 1 : -1, sx = fz * side, sz = -fx * side;   // out of the path, on his side
    if (!this.rushHurt) {
      // knocked mostly sideways (a glancing blow): the hurt comes from his front-side, the knock goes out of the path
      const kx = sx + fx * 0.5, kz = sz + fz * 0.5, kl = Math.sqrt(kx * kx + kz * kz);
      this.rushHurt = G.game.playerHurt(TA.bossDmg.rush, pl.pos.x - kx / kl, pl.pos.z - kz / kl, 9, 'boss');
    }
    if (pl.state === 'dizzy' || pl.frozen) return;
    const v = TA.shove * 1.4, out = pl.vel.x * sx + pl.vel.y * sz;
    if (out < v) { pl.vel.x += sx * (v - out); pl.vel.y += sz * (v - out); }
  }
  /** damage worth ≥ TA.shrug.hits taken in a row outside an opening (wooden sword A 1, B 1, C 2: the third hit; Shiny 2, 2,
   *  3: the second): a no-damage huff that shoves Pip out of sword reach, and its next attack comes TA.shrug.cool s later
   *  (so the tells start while Pip has the whole boss in view) */
  shrug(wind = false) {
    this.combo = 0;
    this.shrugT = TA.shrug.t;
    if (wind) { this.windHits = 0; if (G.fx) G.fx.dust(this.pos.x, this.arena.h, this.pos.z, 8, this.id === 'peaks' ? 0xeef6ff : 0xe8d8b8); return; }
    this.squash = -0.7;
    // a shrug that ends a recover starts the walk the recover would have (with a fresh cool: the spent one, ≤ 0, made the
    // next attack start the same step, so a Pip who swung through a snap met the next snap 1.05 s after the first)
    if (this.state === 'recover') { this.set('walk', 0); this.cool = this.runner.coolDown(); }
    // …and its answer never comes sooner than TA.shrug.rest after that walk began
    this.cool = Math.min(this.cool, Math.max(TA.shrug.cool, TA.shrug.rest - (this.t - (this.walkAt ?? -9))));
    sfx('hup', this.at(this.height * 0.6));
    if (G.fx) G.fx.dust(this.pos.x, this.arena.h, this.pos.z, 12, this.id === 'peaks' ? 0xeef6ff : 0xe8d8b8);
  }
  /** Pip inside the boss's keep-out (it just landed on him): the boss steps off him instead of the collider snapping
   *  Pip's eye sideways */
  separate(pl, d) {
    const need = this.keepOut + 0.02;
    if (d >= need) return;
    const a = d > 1e-3 ? Math.atan2(this.pos.x - pl.pos.x, this.pos.z - pl.pos.z) : this.facing + Math.PI;
    this.pos.x = pl.pos.x + Math.sin(a) * need; this.pos.z = pl.pos.z + Math.cos(a) * need;
    if (this.clampArena()) { // against the wall: Pip gets the rest as a push instead
      const dd = this.dist();
      if (dd < need) { const b = a + Math.PI; pl.vel.x = Math.sin(b) * TA.shove; pl.vel.y = Math.cos(b) * TA.shove; }
    }
    this.prev.x = lerp(this.prev.x, this.pos.x, 0.5); this.prev.z = lerp(this.prev.z, this.pos.z, 0.5);
  }
  at(dy = 1) { return { x: this.pos.x, y: this.pos.y + dy, z: this.pos.z }; }
  /** seconds until a ring of `speed` from the boss reaches Pip's side of its band */
  ringEta(speed) { return Math.max(0, this.dist() - 0.8 - 0.55) / speed; }
  ring(speed, shake) {
    G.game.addShockwave(this.pos.x, this.arena.h, this.pos.z, { speed, max: this.arena.r + 1 });
    G.cam.shake(shake);
    sfx('stomp', this.at(0));
  }
  /** returns 'hit' | 'dead' | null; swing: the sword's swingId (i-frames only guard against the swing that caused them). how:
   *  { yaw, kind }, the swing's way and whether it is the C chop; 'knock' (S-061a): it was moved, not hurt; 'clink' (S-061b): it is on
   *  its guard (def.guard: the states in which its armour turns the sword), no HP, and the string counts for the shrug as ever */
  hit(dmg, fx, fz, swing = null, how = null) {
    if ((this.iframes > 0 && (swing == null || swing === this.iframeSwing)) || this.dying || this.state === 'sleep' || this.state === 'intro') return null;
    if (this.lift > 1.6) return null;
    if (this.mod.onHit) { const r = this.mod.onHit(this, { dmg, fx, fz, ...how }); if (r !== undefined) return r; }
    this.iframeSwing = swing;
    const guard = !this.opening && !!this.def.guard && this.def.guard.includes(this.state);
    if (!guard) this.hp = Math.max(0, this.hp - dmg);
    this.iframes = 0.15;
    // damage taken in a row outside an opening (a gap over TA.shrug.gap s starts a new string); an opening's hits are
    // free. Damage, not hits: the Shiny Sword (2 per hit) is shrugged off after two swings, so it pays off in openings
    // and cannot simply out-mash the shove (with hit counting a masher won every fight in 13-17 s)
    this.combo = this.opening ? 0 : (this.t - (this.comboT ?? -9) < TA.shrug.gap ? this.combo || 0 : 0) + Math.max(1, dmg);
    this.comboT = this.t;
    if (this.busy) this.windHits = (this.windHits || 0) + 1;
    if (guard) return 'clink';
    this.flash = 1;
    const a = Math.atan2(this.pos.x - fx, this.pos.z - fz);
    if (this.state === 'walk' || this.state === 'stunned' || this.state === 'recover') { this.pos.x += Math.sin(a) * 0.15; this.pos.z += Math.cos(a) * 0.15; }
    this.squash = Math.max(this.squash, 0.35);
    if (this.hp <= 0) { this.startDying(); return 'dead'; }
    return 'hit';
  }
  startDying() {
    this.dying = true;
    this.deathT = 0;
    this.vel.set(0, 0);
    this.lift = 0; this.ballR = 0; this.ballK = 0; this.wallR = null;
    this.opening = false;
    this.clearTells();
    // a first win over a boss with a handover (its def's, S-045; the Catchers' since S-005): it sits down instead of bursting
    if (!this.rematch && this.def.handover) this.sitting = true;
  }
  clearTells() {
    for (const t of [this.tele, this.shadow, this.pre]) if (t) G.fx.ground.remove(t);
    this.tele = this.shadow = this.pre = null;
    if (this.whistle) { this.whistle.stop(); this.whistle = null; }
    if (this.mod.clear) this.mod.clear(this);
  }
  updateDying(dt) {
    if (this.sitting) return this.updateSitting(dt);
    this.deathT += dt;
    const k = this.deathT;
    // the body stays solid while it bursts: the same no-damage personal space (and game.dynamicColliders keeps its
    // collider until it is gone), so a Pip still holding forward after the last hit never walks inside it
    const pl = G.player, d = this.dist();
    if (d < this.room && !this.dead) this.shove(pl, d);
    this.flash = Math.floor(k * 10) % 2 ? 0.9 : 0.1;
    if (Math.floor(k / 0.3) !== Math.floor((k - dt) / 0.3)) {
      G.fx.burst(this.pos.x + rand(-1, 1), this.arena.h + rand(0.8, 2.6), this.pos.z + rand(-1, 1), [0xfff4a0, 0xffc8e0, 0xc8f0ff][Math.floor(k * 3) % 3], 14, 5);
      G.cam.shake(0.5);
      sfx('bossPop', this.at(1.5));
    }
    if (k > 2.2 && !this.dead) {
      this.dead = true;
      G.fx.burst(this.pos.x, this.arena.h + 1.5, this.pos.z, 0xfff4a0, 40, 9);
      G.fx.poof(this.pos.x, this.arena.h + 0.5, this.pos.z, 0xffffff, 30, 2.4);
      G.cam.shake(1.2);
      sfx('bossDie', this.at(1.5));
      G.scene.remove(this.root);
      G.game.onBossDefeated(this);
    }
  }
  /** the handover sit (S-005): over 1.0 s the body lowers 0.35 m and tilts back 0.12 rad (render) while five dizzy stars
   *  circle 0.4 m over its head; a soft thump and a "phew" (bossSit), no burst, no pops, a light shake. At 1.0 s it is
   *  sat and the fight is won (fight.js onBossDefeated starts the handover); the root stays */
  updateSitting(dt) {
    const k0 = this.deathT, k = (this.deathT += dt);
    const pl = G.player, d = this.dist();
    if (d < this.room) this.shove(pl, d);    // the body stays solid while it sits down, as it does while dying
    this.flash = 0;
    if (k0 === 0) { sfx('bossSit', this.at(1.5)); G.cam.shake(0.25); this.squash = -0.4; }
    this.sitK = clamp(k / 1.0, 0, 1);
    // five stars on a 0.9 m circle (radius 0.45 m) over the head, turning once a second, every 0.08 s of the sit
    if (G.fx && Math.floor(k / 0.08) !== Math.floor(k0 / 0.08) && k <= 1.0) {
      const h = this.mod.headAt ? this.mod.headAt(this) : null;
      const x = h ? h.x : this.pos.x, z = h ? h.z : this.pos.z, y = h ? h.y : this.arena.h + this.height - 0.35 * this.sitK + 0.4;
      for (let i = 0; i < 5; i++) {
        const a = k * TAU + (i / 5) * TAU;
        G.fx.sparkle(x + Math.sin(a) * 0.45, y, z + Math.cos(a) * 0.45, 0xfff4a0, 1, 0.02);
      }
    }
    if (k >= 1.0) {
      this.sitting = false;
      this.sat = true;
      this.set('sat', 0);
      this.sitK = this.prevSitK = 1;
      G.game.onBossDefeated(this);
    }
  }
  render(alpha, time) {
    const p = this.root.position;
    p.lerpVectors(this.prev, this.pos, alpha);
    this.root.rotation.y = this.prevFacing + wrapAngle(this.facing - this.prevFacing) * alpha;
    let sx = 1, sy = 1;
    const sq = this.squash;
    sy -= sq * 0.22; sx += sq * 0.15;
    const n = this.nodes;
    const walking = this.state === 'walk' && this.vel.lengthSq() > 0.1;
    const ph = time * (this.id === 'shores' ? 10 : 6);
    this.root.rotation.z = 0; this.root.rotation.x = 0;
    if (this.state === 'sleep') { sy += Math.sin(time * 1.5) * 0.03; this.root.rotation.z = Math.sin(time * 0.8) * 0.03; }
    // the handover sit: lowered and tilted back (eased in while it sits down), then a slow breathing bob (0.4 Hz)
    const sit = lerp(this.prevSitK, this.sitK, clamp(alpha, 0, 1));
    if (sit > 0) {
      const e = Ease.outCubic(sit), S = this.mod.sit || SIT;
      p.y -= S.drop * e;
      this.root.rotation.x = -S.lean * e;
      if (this.state === 'sat') sy *= 1 + Math.sin(time * 0.4 * TAU) * 0.015;
    }
    if (walking && this.id !== 'shores') this.root.rotation.z = Math.sin(ph) * 0.07;
    // the whole-body tell: lean / rise / swell through the wind-up (eased), shaking a little as it peaks. With Pip
    // close the forward lean, the swell and the crouch's widening shrink (TA.tellNear) so the body never closes in
    // on the FP eye during a tell
    const tell = TELL[this.state] || (this.mod.tell && this.mod.tell[this.state]);
    let wind = 0;
    if (tell && !this.dying) {
      wind = Ease.outCubic(clamp((this.stT || 0) / Math.max(0.05, this.windDur || 0.5), 0, 1));
      const far = G.player ? clamp((this.dist() - this.room) / TA.tellNear[0], 0, 1) : 1, near = lerp(TA.tellNear[1], 1, far);
      this.root.rotation.x = (tell[0] * (tell[0] > 0 ? near : 1) * TA.lean * Math.PI / 180) * wind;
      p.y += tell[1] * TA.rise * wind;
      sx *= 1 + tell[2] * TA.swell * near * wind;
      if (sq > 0) sx -= sq * 0.15 * (1 - near);
      this.root.rotation.z += Math.sin(time * 38) * 0.015 * wind;
    }
    if (this.state === 'slide') { this.root.rotation.x = 1.2; p.y -= 0.6; }
    if (this.state === 'stunned') this.root.rotation.z = Math.sin(time * 12) * 0.12;
    if (this.bursting) { this.root.rotation.z = Math.sin(time * 30) * 0.08; sy *= 1 + Math.sin(time * 20) * 0.05; }
    if (n.legL) { n.legL.rotation.x = walking ? Math.sin(ph) * 0.5 : 0; n.legR.rotation.x = walking ? -Math.sin(ph) * 0.5 : 0; }
    if (this.id === 'shores' && n.legL) { n.legL.rotation.z = Math.sin(ph) * 0.12; n.legR.rotation.z = -Math.sin(ph) * 0.12; n.legL.rotation.x = 0; n.legR.rotation.x = 0; }
    if (n.armL) {
      const raise = this.state === 'chargeWind' || this.state === 'charge' || this.state === 'snapWind' || this.state === 'intro' || this.state === 'crouch' || this.state === 'stompCrouch';
      n.armL.rotation.z = raise ? -0.5 : Math.sin(time * 2) * 0.08;
      n.armR.rotation.z = raise ? 0.5 : -Math.sin(time * 2) * 0.08;
      n.armL.rotation.x = this.state === 'snap' ? -0.8 : walking ? Math.sin(ph) * 0.3 : 0;
      n.armR.rotation.x = this.state === 'snap' ? -0.8 : walking ? -Math.sin(ph) * 0.3 : 0;
    }
    if (n.head) n.head.rotation.x = this.state === 'sleep' ? 0.15 : 0;
    this.root.scale.set(sx, sy, sx);
    if (this.mod.pose) this.mod.pose(this, alpha, time);
    // flash: white hit > coral wind-up pulse > gold opening pulse (3 Hz) with sparkles at belly height. Motion comfort
    // holds the wind-up rim steady at about its mean and the dying flicker (5 Hz) at dieCalm (WCAG 2.3.1)
    const calm = !!(G.settings && G.settings.get('reduceMotion'));
    let f = (calm && this.bursting ? TA.dieCalm : this.flash) * 0.85, c = WHITE;
    const rim = wind > 0 ? TA.rimFlash * (calm ? TA.rimCalm : 0.6 + 0.4 * Math.sin(time * TA.rimHz * TAU)) : 0;
    const gold = (this.opening || this.lined) && !this.dying ? (this.opening ? 0.3 : 0.16) * (0.5 + 0.5 * Math.sin(time * 3 * TAU)) : 0;
    if (rim > f) { f = rim; c = DANGER; }
    if (gold > f) { f = gold; c = CHANCE; }
    for (const m of this.mats) {
      if (m.userData.flash) m.userData.flash.value = f;
      if (m.userData.flashColor) m.userData.flashColor.value.copy(c);
    }
  }
  /** its deferred model arrived: the body becomes it (the rig's materials freed; same root, state and transform) */
  wearModel() {
    if (this.offModel) { this.offModel(); this.offModel = null; }
    if (this.removed || this.glb) return;
    const body = bossBody(this.id, 'prop');
    if (!body.glb) { for (const m of body.mats) m.dispose(); return; }
    if (this.bodyGroup) this.root.remove(this.bodyGroup);
    for (const m of this.mats || []) m.dispose();
    this.root.add(body.group); this.bodyGroup = body.group; this.mats = body.mats; this.nodes = body.nodes; this.height = body.height; this.glb = true;
  }
  remove() {
    if (this.offModel) { this.offModel(); this.offModel = null; }
    this.removed = true;
    G.scene.remove(this.root); this.clearTells(); for (const m of this.mats || []) m.dispose(); this.mats = [];
  }
}
