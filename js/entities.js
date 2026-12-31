// Enemies (6 types), projectiles, pickups, blob shadows. The enemy spawner lives in spawn.js.
// WP5 readability rules for a 0.88 m eye (TUNE.actors): every attack is announced with EV.TELEGRAPH (C3) when its
// wind-up starts (t = seconds until it can hit), and an enemy only starts one inside TA.reach[type] (the farthest its
// attack can land on a standing Pip; further out it just closes in, without a token, telegraph or chirp). The wind-ups
// are longer, with a soft coral halo, a body pulse (TA.rimColors), a glint at the business end and an exaggerated
// pose; at most TA.tokens enemies wind up or attack at once (attack tokens); a source off the screen announces
// TA.announce s early and winds up TA.announceAdd longer; enemies pop a '!' with a chirp when they notice Pip; contact
// damage needs a vertical overlap and an attack state (the bee only hurts while diving); spawns in view emerge (C16).
// Every enemy carries hp / maxHp / name (C5). What a species does is its archetype's (js/ai/, S-040): Enemy runs the
// shared rules and asks the module (this.ai) and its params (this.p) for the rest.
import * as THREE from 'three';
import { G, sfx } from './core.js';
import { CFG, ENEMY } from './data.js';
import { EV } from './events.js';
import { instRig, enemyDef, gemBuilt, heartBuilt, seedBuilt, projectileBuilt } from './models.js';
import { makeModel } from './assets.js';
import { toonMat, weldIndexed, projectileMat, sharedOutline, meshWithOutline } from './toon.js';
import { moveCircle } from './phys.js';
import { clamp, lerp, damp, dampAngle, wrapAngle, rand, pick, TAU, len2, angDiff, Ease } from './util.js';
import { actors as TA } from './tune.js';
import { emitter } from './audio-bus.js';
import { darkAt } from './dark.js';
import { DECK_UNDER } from './world-const.js';
import { AI } from './ai/index.js';

const D2R = Math.PI / 180;
const _hb = {};
const RIM = new THREE.Color(TA.rimColor), WHITE = new THREE.Color(1, 1, 1), GOLD = new THREE.Color(TA.chance);
// the wind-up body pulse colour per type: a tint toward coral (or cream) turns the olive slime and the yellow bee
// muddy / grey, so those brighten toward a vivid version of their own hue (the coral halo carries the colour code)
const RIMS = {};
for (const ty in ENEMY) RIMS[ty] = new THREE.Color((TA.rimColors && TA.rimColors[ty]) ?? TA.rimColor);
const _ws = {};
// Enemy.move's moveCircle options (read during the call only) and the projectile trail puff's spawn options: reused
const _mv = { r: 0, flying: false, custom: null, extra: null, arena: null };
const _puff = { x: 0, y: 0, z: 0, life: 0.35, size: 0.22, size1: 0.05, color: 0xffffff, alpha: 0.35, shape: 0 };

/** C3: an attack is coming. t = seconds until it can hit; o adds fields (announce: true for off-view early warnings) */
export function telegraph(source, kind, x, y, z, t, o) {
  const ev = G.events;
  if (!ev) return;
  const p = { kind, x, y, z, t, source };
  if (o) Object.assign(p, o);
  ev.emit(EV.TELEGRAPH, p);
}
/** C18: ask the HUD (WP6) for a hint, once per page load per id; text may hold key tokens (C7); life (s): the HUD's own without it
 *  → is this the first time */
const hinted = new Set();
export function hint(id, text, life) {
  if (hinted.has(id) || !G.events) return false;
  hinted.add(id);
  G.events.emit(EV.HINT, { id, text, life });
  return true;
}
/** let a hint id be asked for, and shown, again: tests, and a puzzle not solved yet (S-061a). off: what shows of it goes, too */
export function hintReset(id, off = false) {
  hinted.delete(id);
  if (off) hintDone(id);
  const ui = G.game && G.game.ui;
  if (ui && ui.coach && ui.coach.forget) ui.coach.forget(id);
}
/** hint id has served: off the screen, and out of the queue (S-061a) */
export function hintDone(id) {
  const ui = G.game && G.game.ui;
  if (ui && ui.coach && ui.coach.drop) ui.coach.drop(id);
}
/** off the screen: behind the camera or past TA.offEdge of the half-width (whatever the FOV, aspect or view mode);
 *  y = the source's body height (default Pip's feet + 0.5). Without a projecting view: further than TA.offView degrees
 *  from the look yaw */
export function offView(x, z, y) {
  const v = G.view, p = G.player && G.player.pos;
  if (!v || !p) return false;
  if (typeof v.worldToScreen === 'function' && v.camera) {
    const s = v.worldToScreen({ x, y: Number.isFinite(y) ? y : p.y + 0.5, z }, _ws);
    if (Number.isFinite(s.ndcX)) return s.behind || Math.abs(s.ndcX) > TA.offEdge;
  }
  return Math.abs(angDiff(v.yaw, Math.atan2(x - p.x, z - p.z))) > TA.offView * D2R;
}
/** over a dungeon's pit or deep water (W.hazard, js/realms/recipes/dungeon.js): a flyer keeps to the height of its rim */
const overPit = (p) => !!(G.world.hazard && G.world.hazard(p.x, p.z));
/** attack tokens: at most TA.tokens living enemies hold one (announce, wind-up or attack) */
function takeToken(e) {
  if (e.token) return true;
  let n = 0;
  for (const o of G.game.enemies) if (o !== e && o.alive && o.token) n++;
  if (n >= TA.tokens) return false;
  return (e.token = true);
}

// ---------------------------------------------------------------- blob shadows (1 draw call)
export class Blobs {
  constructor(scene, max = 96) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 31);
    g.addColorStop(0, 'rgba(40,25,40,0.55)'); g.addColorStop(0.6, 'rgba(40,25,40,0.3)'); g.addColorStop(1, 'rgba(40,25,40,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.max = max; this.n = 0;
    this.m = new THREE.Matrix4();
    scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  add(x, y, z, r) {
    if (this.n >= this.max) return;
    this.m.makeScale(r * 2, 1, r * 2).setPosition(x, y + 0.03, z);
    this.mesh.setMatrixAt(this.n++, this.m);
  }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
}

// ---------------------------------------------------------------- enemies
/** a group member's / focus body's hurt volume: a ball of radius o.r round o.pos (S-042) */
function partBox(o, out) {
  out.x = o.pos.x; out.z = o.pos.z; out.r = o.r; out.y0 = o.pos.y - o.r; out.y1 = o.pos.y + o.r;
  return out;
}
// per archetype (js/ai/): the hurt volume [y0, y1] above the body origin (feet + altitude + hop), measured from the
// procedural models (mod.hurtY); the wind-up state, the attack states that follow it (both hold a token) and the
// TELEGRAPH kind (mod.attack); the business end (body-local, before facing) where the wind-up glint flashes (mod.glint);
// the wind-up halo's width, height (m) and centre height over the body origin (mod.aura: elliptical, so a ground enemy's
// halo ends at its feet instead of sinking into the ground)
const _ctx = { game: null, pl: null, d: 0, toP: 0, active: false, ready: false, mx: 0, mz: 0, e: null, token: () => _ctx.e.tryAttack() };
const _k = { n: null, wind: 0, breathe: 0, sx: 1, sy: 1 };
const EMERGE_KINDS = new Set(['ground', 'sky', 'water', 'bush', 'fade', 'sand']);

export class Enemy {
  constructor(type, x, z, o = {}) {
    this.type = type;
    this.def = ENEMY[type];
    this.ai = AI[this.def.archetype];
    this.p = { ...this.ai.defaults, ...this.def.params };
    this.shape = this.def.body ? { hurtY: this.ai.hurtY, glint: this.ai.glint, aura: this.ai.aura, ...this.def.body } : this.ai;   // S-089
    this.hp = this.def.hp;
    this.maxHp = this.def.hp;                 // C5: the HUD's pips
    this.name = this.def.name || type;        // C5: the HUD's display name
    this.r = this.def.r;
    this.pos = new THREE.Vector3(x, this.def.flying && overPit({ x, z }) ? G.world.rimY(x, z) : G.world.ground(x, z), z);
    this.prev = this.pos.clone();
    this.vel = new THREE.Vector2();
    this.knock = new THREE.Vector2();
    this.facing = rand(0, TAU);
    this.prevFacing = this.facing;
    this.state = 'idle'; this.st = rand(0.3, 1.2);
    this.alt = this.def.flying ? this.p.alt : 0;
    this.altCur = this.alt;
    this.iframes = 0; this.flash = 0; this.alive = true; this.minion = !!o.minion;
    this.child = !!o.child;                   // a splitter's child: outside the region's max (spawn.js), never splits
    this.opening = false;                     // a gold opening (dizzy, staggered, exposed): free hits, gold pulse
    this.emergeDur = o.emerge ?? TA.emerge;   // C16: how long its emerge runs (harmless throughout)
    this.cool = rand(1, 2.5);
    this.ph = rand(0, TAU);
    this.hop = 0; this.squash = 0;
    this.spawnT = 0;
    this.lastSwing = -1;
    this.token = false; this.noticed = false; this.forgetT = 0; this.noticeT = 0;
    this.inDark = false;                      // S-089: it came from a dark zone's table (spawn.js) and keeps to it
    this.homeRoom = null;                     // S-052b: a dungeon wave's room index (canGo keeps it there)
    this.windT = 0; this.windDur = 0; this.emergeT = null;
    const model = this.def.model || type, glb = makeModel(model);
    this.root = new THREE.Group();
    if (glb) { this.root.add(glb.group); this.mats = glb.materials; this.nodes = { body: glb.group }; this.glb = true; }
    else {
      const r = instRig(enemyDef(model));
      this.root.add(r.root);
      this.nodes = r.nodes;
      this.mats = r.mats;
    }
    this.root.scale.setScalar(0.01);
    this.ai.init(this);
    G.scene.add(this.root);
  }
  get y() { return this.pos.y; }
  /** a rig of model (enemyDef: a group's member, a mimic's leftover chest) → { root, nodes, mats } (instRig) */
  makeRig(model) { return instRig(enemyDef(model)); }
  /** sim-space hurt volume: vertical cylinder { x, z, r, y0, y1 } (arch §8.2 extension point). A group (S-042) answers
   *  with its focus member's (hooks.focus) */
  hurtbox(out = {}) {
    const f = this.ai.hooks.focus(this);
    if (f) return partBox(f, out);
    const b = this.shape.hurtY, y = this.pos.y + this.altCur + (this.hop || 0);
    out.x = this.pos.x; out.z = this.pos.z; out.r = this.r; out.y0 = y + b[0]; out.y1 = y + b[1];
    return out;
  }
  /** a group member's hurt volume (S-042): a ball of radius m.r round m.pos */
  partHurtbox(m, out = {}) { return partBox(m, out); }
  /** C16: the spawner calls it for spawns that could be in view: 'ground' | 'sky' | 'water' | 'bush' | 'fade' (S-058: it
   *  stays in place while its archetype fades it in) | 'sand' (S-089: it digs itself out) ('spawn' or anything else → the
   *  type's own way, ENEMY[type].emerge).
   *  emergeDur s (TA.emerge), harmless while it runs */
  emerge(kind = 'spawn') {
    if (!EMERGE_KINDS.has(kind)) kind = this.def.emerge || 'ground';
    this.emergeKind = kind; this.emergeT = 0; this.spawnT = 1;
    const x = this.pos.x, y = this.pos.y, z = this.pos.z, fx = G.fx;
    if (!fx) return this;
    if (this.ai.hooks.emergeFx(this, kind, x, y, z, fx)) { /* the archetype drew its own */ }
    else if (kind === 'ground') { const b = fx.ground.band(x, y, z, { r: 0.42, w: 0.14, h: 0.01, wallA: 0, floorA: 0.55, color: 0x8cc63a, edge: 0xd8f0b0 }); b.fade = 1.1; b.manual = false; }
    else if (kind === 'sky') fx.leaves(x, y + this.alt + 2.8, z, 4);
    else if (kind === 'bush') fx.leaves(x, y + 0.4, z, 8);
    else if (kind === 'water') fx.splash(x, Math.max(0, y), z, 10);
    else if (kind === 'sand') fx.dust(x, y, z, 12, G.world.dustColor(x, z));
    sfx('emerge_' + kind, { x, y: y + 0.3, z });
    return this;
  }
  get emerging() { return this.emergeT != null && this.emergeT < this.emergeDur; }
  /** lock-on, the crosshair, magnetism and the sword may pick it (an underground burrower: no) */
  get targetable() { return !!this.ai.hooks.targetable(this); }
  /** the sword may land on it (S-042: an unlit ghost: no, the swing whiffs; lock-on still keeps it) */
  get hittable() { return !!this.ai.hooks.hittable(this); }
  /** in a wind-up or an attack (what attack tokens limit; the announce beat holds a token but is neither) */
  get attacking() { return this.token && this.state !== 'announce' && this.ai.attack.states.includes(this.state) && !!this.ai.hooks.armed(this); }
  /** blob shadow (render): { x, y, z, r } into out, or null for none (arch §8.2 extension point; game.render adds it) */
  blob(out) {
    if ((this.emerging && this.emergeKind !== 'sky') || !this.root.visible) return null;
    if (this.def.flying && overPit(this.pos)) return null;   // nothing under it to fall on
    out.x = this.root.position.x; out.y = this.pos.y; out.z = this.root.position.z; out.r = this.r * (this.def.flying ? 0.8 : 1.05);
    return out;
  }
  dist() { const p = G.player.pos; return len2(p.x - this.pos.x, p.z - this.pos.z); }
  dirTo() { const p = G.player.pos; return Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  /** where it may walk: home keeps it 36 m from the origin (Sprout Village); a realm's safe places are its town
   *  regions (S-041: the sandbox island is only 30 m across; S-089: `town` in its region table); a dungeon wave's enemy
   *  (S-052b, js/dungeon-mod.js: homeRoom, the room's index) only its own room's tiles (R5: enemies never leave their
   *  room; doors and walls belong to none) */
  canGo = (x, z) => {
    if (this.inDark && !darkAt(G.world, x, z)) return false;   // S-089: a dark zone's own never leave it
    // S-058: a flyer that keeps to rooms (params.solid) goes where a walker could, and over pits and deep water
    if (this.p.solid && !G.world.walkable(x, z) && !(G.world.hazard && G.world.hazard(x, z))) return false;
    if (this.minion) return true;
    if (this.homeRoom != null) return !!G.world.roomAt && G.world.roomAt(x, z) === this.homeRoom;
    if ((G.world.realm || 'home') === 'home') { if (len2(x, z) < 36) return false; }
    else { const R = G.world.regions && G.world.regions[G.world.regionAt(x, z)]; if (R && R.town) return false; }   // S-089
    return !G.world.inArena(x, z, 3);
  };
  move(dx, dz) {
    const o = _mv, g = G.game;
    o.extra = g.enemyColliders(this);
    o.r = this.r; o.flying = this.def.flying && !this.p.groundMove; o.collideProps = !!this.p.solid; o.custom = this.canGo;
    o.arena = this.minion && g.fight ? g.fight.arenaClamp : null;
    const res = moveCircle(G.world, this, dx, dz, o);
    o.custom = null; o.extra = null; o.arena = null;   // no refs held between calls
    return res;
  }
  /** first sight of Pip: '!' pop + a positional chirp + a short head-turn pause */
  notice() {
    this.noticed = true; this.forgetT = 0; this.noticeT = 0.35;
    this.cool = Math.max(this.cool, 0.6);
    const f = this.ai.hooks.focus(this);   // a group: over its member nearest Pip (S-042)
    if (f) {
      if (G.fx) G.fx.ground.alert(f, f.r);
      sfx('alert', { x: f.pos.x, y: f.pos.y + f.r, z: f.pos.z });
      return;
    }
    const top = this.shape.hurtY[1] + this.alt;
    if (G.fx) G.fx.ground.alert(this, top);
    sfx('alert', { x: this.pos.x, y: this.pos.y + top, z: this.pos.z });
  }
  /** cooldown is up and Pip in range: token → (off-view: announce) → wind-up. false = refused, retry soon */
  tryAttack() {
    if (!takeToken(this)) { this.cool = rand(TA.tokenRetry[0], TA.tokenRetry[1]); this.st = Math.max(this.st, 0.2); return false; }
    const A = this.ai.attack, off = this.offView();
    const wind = this.ai.hooks.windup(this) + (off ? TA.announceAdd : 0);
    this.ai.hooks.onAttackStart(this);
    if (off) {
      this.pend = wind; this.state = 'announce'; this.st = TA.announce;
      const p = this.glintPos();
      telegraph(this, A.kind, p.x, p.y, p.z, TA.announce + wind + this.lead(), { announce: true, offView: true });
    } else this.beginWind(wind, false);
    return true;
  }
  /** seconds between the end of the wind-up and the first moment the attack can hurt */
  lead() { return this.ai.hooks.lead(this); }
  /** Pip can still reach this attack: the AI starts a token / telegraph / wind-up only inside params.reach (a shot's:
   *  params.range) */
  inReach(d) { return d < (this.p.reach ?? this.p.range ?? 6); }
  /** S-084b: Pip up on a high deck (a tower's stair, its ledge) too far over or under it. Measured to the planks, not to his
   *  feet, so that a hop up there changes nothing. A hillside is no deck: up and down a slope they meet as they always did */
  aloft(pl) {
    const W = G.world, p = pl.pos;
    if (!W.highDecks) return false;
    const d = W.bridgeAt(p.x, p.z, p.y);
    return d !== null && d > W.ground(p.x, p.z) && Math.abs(d - this.pos.y) > TA.aloft - (this.noticed ? 0 : TA.aloftSlack);
  }
  /** off the screen (offView), judged at the middle of its body */
  offView() {
    const f = this.ai.hooks.focus(this);   // a group: its darter (S-042)
    if (f) return offView(f.pos.x, f.pos.z, f.pos.y);
    const b = this.shape.hurtY;
    return offView(this.pos.x, this.pos.z, this.pos.y + this.altCur + (b[0] + b[1]) / 2);
  }
  beginWind(wind, off) {
    const A = this.ai.attack;
    this.state = A.wind; this.st = wind; this.windDur = wind; this.windT = 0;
    this.ai.hooks.onWind(this);
    const p = this.glintPos(), au = this.shape.aura;
    if (G.fx) {
      G.fx.ground.glint(p.x, p.y, p.z);
      G.fx.ground.aura(this.ai.hooks.focus(this) || this, { size: au[0], sizeY: au[1], h: au[2], dur: wind + 0.05, until: () => this.alive && this.state === A.wind });
    }
    telegraph(this, A.kind, p.x, p.y, p.z, wind + this.lead(), off ? { offView: true } : undefined);
  }
  glintPos(out = {}) {
    const f = this.ai.hooks.focus(this);
    if (f) { out.x = f.pos.x; out.y = f.pos.y; out.z = f.pos.z; return out; }
    const g = this.shape.glint, s = Math.sin(this.facing), c = Math.cos(this.facing);
    out.x = this.pos.x + g[0] * c + g[2] * s; out.y = this.pos.y + this.altCur + (this.hop || 0) + g[1]; out.z = this.pos.z - g[0] * s + g[2] * c;
    return out;
  }
  update(dt) {
    this.prev.copy(this.pos);
    this.prevFacing = this.facing;
    this.spawnT = Math.min(1, this.spawnT + dt * 3);
    this.iframes = Math.max(0, this.iframes - dt);
    this.flash = Math.max(0, this.flash - dt * 7);
    this.squash *= Math.exp(-10 * dt);
    if (this.opening && G.fx) {                               // an opening's gold sparkles (TA.sparkleHz per second)
      this.sparkT = (this.sparkT || 0) + dt * TA.sparkleHz;
      for (; this.sparkT >= 1; this.sparkT--) G.fx.sparkle(this.pos.x + rand(-1, 1) * this.r, this.pos.y + this.altCur + (this.hop || 0) + rand(0.3, 0.8), this.pos.z + rand(-1, 1) * this.r, TA.chance, 1, 0.15);
    }
    if (this.emerging) { this.emergeT += dt; return; }       // C16: harmless and still while emerging
    this.st -= dt;
    this.cool -= dt;
    this.windT += dt;
    this.noticeT = Math.max(0, this.noticeT - dt);
    const pl = G.player;
    const d = this.dist();
    const toP = this.dirTo();
    if (this.aloft(pl)) {
      this.noticed = false; this.forgetT = 0;
      if (this.state === 'announce') { this.state = 'idle'; this.st = 0.4; }   // (called off, as by a hit; a beetle's charge runs on, a monkey lowers its coconut)
    } else if (!this.noticed) { if (d < (this.ai.hooks.noticeRange(this) ?? TA.notice) && pl.state !== 'dizzy') this.notice(); }
    else if (d > TA.forget) { this.forgetT += dt; if (this.forgetT > TA.forgetT) { this.noticed = false; this.forgetT = 0; } }
    else this.forgetT = 0;
    const active = this.noticed && pl.state !== 'dizzy';
    const ready = active && this.noticeT <= 0;
    let mx = 0, mz = 0;
    const W = G.world;
    const c = _ctx;
    c.game = G.game; c.pl = pl; c.d = d; c.toP = toP; c.active = active; c.ready = ready; c.mx = 0; c.mz = 0; c.e = this;
    if (this.state === 'announce') {
      // the off-view early warning: hold still facing Pip, then the (longer) wind-up (a group's members keep moving, its darter holding)
      this.facing = dampAngle(this.facing, toP, 8, dt);
      this.ai.hooks.whileAnnounce(this, dt, c);
      if (this.st <= 0) this.beginWind(this.pend, true);
    } else this.ai.update(this, dt, c);
    mx = c.mx; mz = c.mz; c.e = null;
    if (this.token && !this.holdsToken()) this.token = false;
    let blocked = false;
    if (this.ai.hooks.anchored(this)) this.knock.set(0, 0);   // a turret, a disguised mimic: never moves
    else {
      // knockback
      if (this.knock.lengthSq() > 0.01) { mx += this.knock.x; mz += this.knock.y; this.knock.multiplyScalar(Math.exp(-8 * dt)); }
      blocked = this.move(mx * dt, mz * dt);
    }
    if (blocked) this.ai.hooks.onBlocked(this);
    const gy = W.ground(this.pos.x, this.pos.z);
    this.pos.y = Math.max(gy, this.def.flying ? (overPit(this.pos) ? W.rimY(this.pos.x, this.pos.z) : -0.2) : gy);
    this.altCur = damp(this.altCur, this.alt, this.state === 'swoop' || this.state === 'dive' ? 8 : 4, dt);
    this.contact(pl, d);
  }
  holdsToken() { return this.state === 'announce' || (this.ai.attack.states.includes(this.state) && !!this.ai.hooks.armed(this)); }
  /** contact: Pip's body [feet, feet + TA.bodyH] overlapping this hurtbox. Only attacks hurt (a slime's attack hop once
   *  it has been airborne TA.slimeHopGate s, a swooping bat, a diving bee, a charging crab); anything else bumps */
  contact(pl, d) {
    if (d >= this.r + pl.r + 0.05 || this.spawnT <= 0.5) return;
    if (this.ai.hooks.parts(this)) return;    // a group has no body of its own: its members' own rules hurt (swarm.js)
    const hb = this.hurtbox(_hb);
    if (hb.y1 < pl.pos.y || hb.y0 > pl.pos.y + TA.bodyH) return;
    const s = this.state;
    const hurts = TA.passiveContact || this.ai.hooks.hurtsOnContact(this, s);
    if (hurts) { G.game.playerHurt(1, this.pos.x, this.pos.z); return; }
    // a bump: the enemy hops back a little (Pip's FP eye never jolts)
    const a = Math.atan2(this.pos.x - pl.pos.x, this.pos.z - pl.pos.z);
    if (this.knock.lengthSq() < 4) this.knock.set(Math.sin(a) * 2.6, Math.cos(a) * 2.6);
  }
  /** returns 'hit' | 'clink' | 'dead' | null (null also while it is not targetable); breakGuard (the C chop) goes
   *  through a raised crab claw or a shield's guard. swing: the
   *  sword's swingId — i-frames only guard against the swing that caused them (each swing hits a target once anyway),
   *  so a chained swing that crosses the target sooner than 0.25 s after the last one still lands */
  hit(dmg, fx, fz, knock = 6.5, breakGuard = false, swing = null, part = null) {
    if (!this.alive || !this.targetable || !this.hittable) return null;
    if (this.emerging && this.emergeT < this.emergeDur * 0.5) return null;   // still underground / not there yet
    // S-042 a group: the hit goes to one member (part, else the one nearest the source), each with its own i-frames
    const parts = this.ai.hooks.parts(this);
    if (parts) {
      let m = part;
      if (!m) { let bd = Infinity; for (const q of parts) { const qx = q.pos.x - fx, qz = q.pos.z - fz, dd = q.alive ? Math.sqrt(qx * qx + qz * qz) : Infinity; if (dd < bd) { bd = dd; m = q; } } }
      if (!m || !m.alive) return null;
      if (!this.noticed) { this.noticed = true; this.noticeT = 0; }
      const res = this.ai.hooks.hitPart(this, m, dmg, fx, fz, knock, breakGuard, swing);
      if (this.token && !this.holdsToken()) this.token = false;
      if (res === 'dead') { this.alive = false; this.token = false; }
      return res;
    }
    if (this.iframes > 0 && (swing == null || swing === this.iframeSwing)) return null;
    this.iframeSwing = swing;
    const a = Math.atan2(fx - this.pos.x, fz - this.pos.z);
    if (!breakGuard && this.ai.hooks.guarding(this, a)) {
      this.iframes = 0.2;
      this.knock.set(-Math.sin(a) * 2, -Math.cos(a) * 2);
      return 'clink';
    }
    this.hp -= dmg;
    this.iframes = 0.25;
    this.flash = 1;
    this.squash = 0.8;
    this.knock.set(-Math.sin(a) * knock, -Math.cos(a) * knock);
    if (!this.noticed) { this.noticed = true; this.noticeT = 0; }
    // flinch: a hit cancels a slime's hop or crouch (its wind-up), a bat's / bee's attack and a snowpuff's throw wind-up
    this.ai.hooks.onHit(this, breakGuard);
    if (this.state === 'announce') { this.state = 'idle'; this.st = 0.4; }
    if (this.token && !this.holdsToken()) this.token = false;
    if (this.hp <= 0) { this.alive = false; this.token = false; return 'dead'; }
    return 'hit';
  }
  render(alpha, time) {
    const p = this.root.position;
    p.lerpVectors(this.prev, this.pos, alpha);
    p.y += this.altCur + (this.hop || 0);
    this.root.rotation.y = this.prevFacing + wrapAngle(this.facing - this.prevFacing) * alpha;
    this.root.rotation.x = 0;
    let sp = Ease.outBack(Math.min(1, this.spawnT));
    const sq = this.squash, k = _k;
    k.sx = 1 + sq * 0.2; k.sy = 1 - sq * 0.3;
    k.n = this.nodes;
    k.breathe = Math.sin(time * 3 + this.ph) * 0.03;
    // wind-up progress (0 → 1) and the exaggerated poses (art §9.1)
    const wind = k.wind = this.attacking && this.state === this.ai.attack.wind ? clamp(this.windT / Math.max(0.05, this.windDur), 0, 1) : 0;
    const ann = this.state === 'announce';
    this.ai.render(this, alpha, time, k);
    let sx = k.sx, sy = k.sy;
    k.n = null;
    // C16 emerge: rise out of the ground / drop from the sky / sprout
    if (this.emerging) {
      const e = clamp(this.emergeT / this.emergeDur, 0, 1), k = this.emergeKind;
      const es = this.ai.hooks.emergeScale(this, k, e), ey = this.ai.hooks.emergeY(this, k, e);
      if (ey != null) { p.y += ey; sp = es ?? 1; }
      else if (k === 'sky') { p.y += (1 - Ease.outCubic(e)) * 3.2; sp = es ?? 1; this.root.rotation.y += (1 - e) * 6; }
      else if (k === 'water') p.y -= (1 - Ease.outCubic(e)) * 0.9;
      else if (es != null) sp = es;
      else if (k === 'fade') sp = 1;
      else { p.y -= (1 - Ease.outBack(e)) * 0.85; sx += Math.sin(e * Math.PI) * 0.15; }
    }
    this.root.scale.set(sx * sp, sy * sp, sx * sp);
    // flash: white on a hit; a pulse through the wind-up (and the off-view announce beat), toward light coral or, for
    // green / yellow / orange bodies, cream (TA.rimColors). Motion comfort holds it steady at about the pulse's mean
    const calm = !!(G.settings && G.settings.get('reduceMotion'));
    // an opening (e.opening) pulses gold the same way instead (the wind-up's coral wins if both run)
    const pulse = TA.rimFlash * (calm ? TA.rimCalm : 0.55 + 0.45 * Math.sin(time * TA.rimHz * TAU));
    const rim = wind > 0 || ann ? pulse : 0, gold = !rim && this.opening ? pulse : 0;
    const hitF = this.flash * 0.9, useHit = hitF >= rim + gold;
    for (const m of this.mats) {
      m.userData.flash.value = useHit ? hitF : rim + gold;
      if (m.userData.flashColor) m.userData.flashColor.value.copy(useHit ? WHITE : gold ? GOLD : RIMS[this.type] || RIM);
    }
  }
  remove() {
    this.removed = true;                      // its ground telegraphs (an owner's band, a mound) go with it
    G.scene.remove(this.root);
    for (const m of this.mats) m.dispose();
    this.ai.hooks.onRemove(this);             // what the archetype added itself (a swarm's members)
  }
}

// ---------------------------------------------------------------- projectiles
const TRAIL = { spore: 0xe0b8ff, bubble: 0xc8f0ff, snowball: 0xffffff, pebble: 0xd8c0a0, coconut: 0xf6e6cc };
// Every live projectile of a kind is one instance of a shared InstancedMesh and its outline hull (S-047, charter.md
// #budgets-over step 2): a Pinch volley of 6-9 bubbles at a mesh and a hull each took the fight's worst frame to 205 main
// calls; now a kind costs 2 calls whatever its count. Built once per scene, kept (count 0 draws nothing); main.js's
// warm-up shows one of each kind (warmProjectiles) so their instanced programs compile before play
const PROJ_MAX = 48;
const projBatches = new Map();
function projBatch(kind) {
  let B = projBatches.get(kind);
  if (B && B.scene === G.scene) return B;
  const built = projectileBuilt(kind);
  const inst = (geo, mat) => {
    const m = new THREE.InstancedMesh(geo, mat, PROJ_MAX);
    m.count = 0; m.frustumCulled = false; m.castShadow = false; m.matrixAutoUpdate = false; m.raycast = () => {};
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    G.scene.add(m);
    return m;
  };
  B = { scene: G.scene, drawRadius: built.drawRadius, mesh: inst(built.drawRadius ? weldIndexed(built.geo) : built.geo, projectileMat()), ol: built.ol ? inst(built.ol, sharedOutline('char')) : null, items: [] };
  projBatches.set(kind, B);
  return B;
}
/** one projectile of each kind at (x, y, z) for the boot warm-up → the list (pop(false) each to clear it) */
export function warmProjectiles(x, y, z) { return ['spore', 'bubble', 'snowball'].map((k) => new Projectile(k, x, y, z, 0, 0, { life: 1e9 })); }

/** S-089 a coconut that landed (or was swatted): it cracks into two harmless halves, white side up, that hop apart, rock on
 *  the ground and shrink away (fx.linger: gone with the session or the realm). a: which way it flew */
const HALVES_T = 1.5, HALF_R = 0.17;
const CRACK_BACK = 0.75, CRACK_Y = 0.15;   // on Pip in first person: this far back along its way and this high over his feet (m), not in his eyes
function crackCoconut(p, a) {
  // (they float in the shallows)
  const root = new THREE.Group(), W = G.world, y1 = Math.max(W.ground(p.x, p.z), p.y - 3, W.dungeon ? -Infinity : -0.1), hop = Math.max(0, p.y - y1), S = [];
  for (const sd of [-1, 1]) {
    const m = meshWithOutline(projectileBuilt('coconut_half'), projectileMat(), sharedOutline('char'), { cast: false });
    root.add(m); S.push([m, a + sd * (Math.PI / 2 - 0.35), sd]);
  }
  G.fx.dust(p.x, p.y - 0.1, p.z, 3, 0xf6ead6);
  G.fx.linger(root, HALVES_T, (k) => {
    const t = k * HALVES_T, u = Math.min(1, t / 0.32), out = 0.12 + 0.4 * Ease.outQuad(u), s = k > 0.8 ? (1 - k) / 0.2 : 1;
    for (const [m, b, sd] of S) {
      const x = p.x + Math.sin(b) * out, z = p.z + Math.cos(b) * out;
      m.position.set(x, Math.max(y1, W.ground(x, z)) + HALF_R * s + hop * (1 - u * u) + 0.22 * Math.sin(Math.PI * u), z);
      m.rotation.set(0, b, sd * (Math.exp(-3.2 * t) * Math.cos(t * 13) * 0.7 + (1 - u) * 1.6), 'YXZ');
      m.scale.setScalar(Math.max(0.001, s));
    }
  });
}

export class Projectile {
  constructor(kind, x, y, z, ang, speed, o = {}) {
    this.kind = kind;
    this.pos = new THREE.Vector3(x, y, z);
    this.prev = this.pos.clone();
    this.vel = new THREE.Vector3(Math.sin(ang) * speed, o.vy || 0, Math.cos(ang) * speed);
    this.grav = o.grav || 0;
    this.r = o.r ?? (kind === 'bubble' ? 0.3 : 0.24);
    this.life = o.life ?? (kind === 'snowball' || kind === 'coconut' ? 4 : 5);
    this.dmg = o.dmg ?? 1;
    this.poppable = o.poppable ?? true;    // snowballs too: at eye level they come straight at the face
    this.harmless = !!o.harmless;          // S-061a: only to be seen; whoever threw it says whom it hurts
    this.alive = true;
    this.yaw = ang;
    this.t = 0; this.trailT = 0;
    this.scale = o.scale ?? 1;
    // root: the transform only (blob, render); the batch draws it (projBatch)
    this.root = new THREE.Object3D();
    this.root.position.copy(this.pos);
    this.batch = projBatch(kind);
    // Only the drawing grows with a larger hit radius. The lobber's held ball keeps its native size.
    this.drawScale = this.scale * (this.batch.drawRadius ? this.r / this.batch.drawRadius : 1);
    this.root.scale.setScalar(this.drawScale);
    if (this.batch.items.length >= PROJ_MAX) this.batch.items[0].pop(false);   // never more than the buffer holds
    this.slot = this.batch.items.length;
    this.batch.items.push(this);
    this.place();
    // a lobbed ball's landing reticle: a coral ring + 0.4 m light band shrinking 1.0 → 0.3 m over the flight
    this.target = o.target || null;
    if (this.target && G.fx) this.reticle = G.fx.ground.band(this.target.x, this.target.y, this.target.z, { r: TA.reticle[0], w: 0.025, h: TA.reticleH, wallA: 0.32, floorA: 0.55, top: 0.14 });
    if (o.whistle) this.voice = emitter('whistle', { x, y, z, dur: this.target ? this.target.T : 0.9 });
  }
  hurtbox(out = {}) {
    const r = this.r * this.scale;
    out.x = this.pos.x; out.z = this.pos.z; out.r = r; out.y0 = this.pos.y - r; out.y1 = this.pos.y + r;
    return out;
  }
  /** blob shadow on the ground under it, so its height reads at eye level (art §9.1) */
  blob(out) {
    const p = this.root.position, g = Math.max(G.world.ground(p.x, p.z), -0.25), h = Math.max(0, p.y - g);
    out.x = p.x; out.y = g; out.z = p.z; out.r = this.r * this.scale * clamp(1.25 - h * 0.12, 0.6, 1.25);
    return out;
  }
  update(dt) {
    this.prev.copy(this.pos);
    this.t += dt;
    this.vel.y -= this.grav * dt;
    if (this.kind === 'bubble') { this.vel.x += Math.sin(this.t * 5) * dt * 1.2; this.vel.z += Math.cos(this.t * 4.3) * dt * 1.2; }
    this.pos.addScaledVector(this.vel, dt);
    const W = G.world;
    const g = W.ground(this.pos.x, this.pos.z);
    if (this.t > this.life) return this.pop(false);
    if (W.highDecks) {
      // S-084b: the planks of a high deck stop it, from above and from below (W.ground knows only the ground under them)
      const lo = Math.min(this.pos.y, this.prev.y) - 0.1, hi = Math.max(this.pos.y, this.prev.y) + DECK_UNDER, d = W.bridgeAt(this.pos.x, this.pos.z, hi, 0);
      if (d !== null && d > lo && d > g) return this.pop(true);
    }
    if (this.grav > 0 && this.pos.y < g + 0.1) return this.pop(true);
    if (this.grav === 0) {
      if (this.pos.y < g + 0.15) this.pos.y = g + 0.15;
      if (W.slopeAt(this.pos.x, this.pos.z) > 1.1 && this.t > 0.2) return this.pop(true);
    }
    if (this.reticle && this.reticle.active) {
      const k = clamp(this.t / Math.max(0.2, this.target.T), 0, 1);
      this.reticle.m.material.uniforms.uR.value = lerp(TA.reticle[0], TA.reticle[1], k);
      this.reticle.m.material.uniforms.uA.value = 0.6 + 0.4 * k;
      if (this.t > this.target.T + 0.35) G.fx.ground.remove(this.reticle);
    }
    if (this.voice) this.voice.set(this.pos.x, this.pos.y, this.pos.z);
    // a soft trail: 3 puffs per 0.1 s in the projectile's colour
    this.trailT -= dt;
    if (this.trailT <= 0 && G.fx) {
      this.trailT = 0.033;
      const q = _puff;
      q.x = this.pos.x; q.y = this.pos.y; q.z = this.pos.z; q.size = 0.22 * this.scale; q.color = TRAIL[this.kind] || 0xffffff;
      G.fx.norm.spawn(q);
    }
    // contact: horizontal reach + vertical overlap with Pip's body (a jump clears ground-skimming shots)
    if (this.harmless) return;
    const pl = G.player, r = this.r * this.scale;
    if (len2(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z) < r + pl.r && this.pos.y + r >= pl.pos.y && this.pos.y - r <= pl.pos.y + TA.bodyH) {
      if (G.game.playerHurt(this.dmg, this.pos.x - this.vel.x, this.pos.z - this.vel.z, undefined, 'projectile')) return this.pop(true, pl);
    }
  }
  /** on: Pip, when it goes off on him */
  pop(fx = true, on = null) {
    if (!this.alive) return;
    this.alive = false;
    if (this.reticle) G.fx.ground.remove(this.reticle);
    if (this.voice) { this.voice.stop(); this.voice = null; }
    if (fx) {
      const p = { x: this.pos.x, y: this.pos.y, z: this.pos.z };
      if (this.kind === 'snowball') { G.fx.snowBurst(p.x, p.y, p.z, 10, 0.7); sfx('snow', p); }
      else if (this.kind === 'bubble') { G.fx.splash(p.x, p.y, p.z, 8); sfx('bubble', p); }
      else if (this.kind === 'pebble') G.fx.shards(p.x, p.y, p.z, 5, [0x8a7258, 0xb8a184, 0x6f5a44]);
      else if (this.kind === 'coconut') {
        const a = Math.atan2(this.vel.x, this.vel.z);
        if (on && G.view && G.view.mode === 'fp') { p.x -= Math.sin(a) * CRACK_BACK; p.z -= Math.cos(a) * CRACK_BACK; p.y = Math.min(p.y, on.pos.y + CRACK_Y); }
        crackCoconut(p, a); sfx('coconutCrack', p);
      }
      else { G.fx.poof(p.x, p.y, p.z, 0xe0b8ff, 6, 0.6); sfx('pop', p); }
    }
    // out of the batch: the last instance takes this slot
    const B = this.batch, last = B.items.pop();
    if (last !== this) { B.items[this.slot] = last; last.slot = this.slot; last.place(); }
    B.mesh.count = B.items.length; if (B.ol) B.ol.count = B.items.length;
  }
  /** write root's transform into the batch at this.slot */
  place() {
    const B = this.batch;
    this.root.updateMatrix();
    B.mesh.setMatrixAt(this.slot, this.root.matrix); B.mesh.instanceMatrix.needsUpdate = true;
    if (B.ol) { B.ol.setMatrixAt(this.slot, this.root.matrix); B.ol.instanceMatrix.needsUpdate = true; }
    B.mesh.count = B.items.length; if (B.ol) B.ol.count = B.items.length;
  }
  render(alpha, time) {
    this.root.position.lerpVectors(this.prev, this.pos, alpha);
    // a coconut leaves the monkey's hands with its face to Pip and turns slowly, so that he sees it come
    this.root.rotation.y = this.kind === 'coconut' ? this.yaw + (time - (this.t0 ??= time)) * 0.7 : time * 3;
    const w = this.kind === 'bubble' ? 1 + Math.sin(time * 9 + this.t) * (this.batch.drawRadius ? 0.035 : 0.08) : 1;
    this.root.scale.set(this.drawScale * w, this.drawScale / w, this.drawScale * w);
    if (this.alive) this.place();
  }
}

// ---------------------------------------------------------------- pickups
let pickMat = null;
export class Pickup {
  constructor(kind, x, z, o = {}) {
    this.kind = kind; // 'gem' | 'heart' | 'seed'
    this.value = o.value || 1;
    this.owed = !!o.owed;     // a chest's: a save counts it as Pip's already (game.js saveData)
    this.seedId = o.seedId;
    const y = G.world.ground(x, z);
    this.pos = new THREE.Vector3(x, y + (o.y0 ?? 0.3), z);
    this.prev = this.pos.clone();
    this.ground = y;
    let a = rand(0, TAU), s = o.spread ?? rand(1, 2.6), vy = o.vy ?? rand(4, 6);
    // r4 first person (TUNE.actors.drops): away from Pip and low, never up through the eye line in front of the lens
    const pl = G.player, D = TA.drops;
    if (kind !== 'seed' && pl && G.view && G.view.mode === 'fp') {
      const dx = x - pl.pos.x, dz = z - pl.pos.z;
      if (dx * dx + dz * dz > 1e-6) a = Math.atan2(dx, dz) + rand(-1, 1) * D.awayDeg * Math.PI / 180;
      if (o.spread == null) s = rand(D.speed[0], D.speed[1]);
      if (o.vy == null) vy = Math.min(vy, D.vyMax);
    }
    if (o.dir != null) {   // S-060: out of a dungeon chest's front, toward Pip: in first person low and short, down before his feet
      a = o.dir + rand(-0.7, 0.7);
      if (G.view && G.view.mode === 'fp') { s = rand(1, 1.6); vy = rand(2.5, D.vyMax); }
    }
    this.vel = new THREE.Vector3(Math.sin(a) * s, vy, Math.cos(a) * s);
    // S-060: in a dungeon it stays where Pip can go: off the floor (or the prop's own tile it came out of) it does not fly
    const W = G.world;
    this.from = W.dungeon ? (W.walkable(x, z) ? -1 : W.tileAt(x, z)) : null;
    this.t = 0;
    this.life = kind === 'seed' ? Infinity : CFG.pickupLife;
    this.alive = true;
    this.landed = false;
    this.r = kind === 'seed' ? 0.7 : 0.35;
    pickMat = pickMat || toonMat({ glow: true, rim: 1.5 });
    let built;
    if (kind === 'gem') built = gemBuilt();
    else if (kind === 'heart') built = heartBuilt();
    else built = seedBuilt(o.color ?? 0xffffff);
    this.root = meshWithOutline(built, pickMat, sharedOutline('char'), { cast: true });
    if (kind === 'seed') this.root.scale.setScalar(1.6);
    this.root.position.copy(this.pos);
    G.scene.add(this.root);
    this.magnet = false;
  }
  update(dt) {
    this.prev.copy(this.pos);
    this.t += dt;
    if (this.t > this.life) { this.remove(); return; }
    const pl = G.player;
    const d = len2(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z);
    if (this.kind !== 'seed' && this.t > 0.35 && d < CFG.pickupMagnet) this.magnet = true;
    if (this.magnet) {
      // r4: first person pulls to the feet, height first (under the crosshair before it is close); TP to his chest
      const fp = !!(G.view && G.view.blend < 0.5), D = TA.drops, k = Math.min(1, dt * 12), ky = fp ? Math.min(1, dt * 12 * D.magnetYK) : k;
      this.pos.x += (pl.pos.x - this.pos.x) * k;
      this.pos.z += (pl.pos.z - this.pos.z) * k;
      this.pos.y += (pl.pos.y + (fp ? D.magnetY : 0.5) - this.pos.y) * ky;
    } else if (!this.landed) {
      this.vel.y -= 18 * dt;
      if (this.from != null) {
        const W = G.world, p = this.pos, v = this.vel, ok = (x, z) => W.walkable(x, z) || W.tileAt(x, z) === this.from;
        if (!ok(p.x + v.x * dt, p.z)) { v.x *= -0.3; if (!ok(p.x + v.x * dt, p.z)) v.x = 0; }
        if (!ok(p.x + v.x * dt, p.z + v.z * dt)) { v.z *= -0.3; if (!ok(p.x + v.x * dt, p.z + v.z * dt)) v.z = 0; }
        if (this.from >= 0 && W.tileAt(p.x, p.z) !== this.from) this.from = -1;   // (out of it, and not back in)
      }
      this.pos.addScaledVector(this.vel, dt);
      const g = Math.max(G.world.ground(this.pos.x, this.pos.z), 0);
      this.ground = g;
      if (this.pos.y < g + 0.3) {
        this.pos.y = g + 0.3;
        if (this.vel.y < -2) { this.vel.y *= -0.45; this.vel.x *= 0.6; this.vel.z *= 0.6; sfx('tink', { x: this.pos.x, y: this.pos.y, z: this.pos.z, vol: 0.5 }); }
        else { this.landed = true; }
      }
    }
    const reach = this.kind === 'seed' ? 1.2 : 0.7;
    if (d < reach && this.t > (this.kind === 'seed' ? 1.2 : 0.25)) { G.game.collect(this); this.remove(); }
  }
  remove() { if (!this.alive) return; this.alive = false; G.scene.remove(this.root); }
  /** blob shadow on the landing ground (seeds glow instead: none) */
  blob(out) {
    if (this.kind === 'seed') return null;
    out.x = this.root.position.x; out.y = this.ground ?? this.pos.y; out.z = this.root.position.z; out.r = 0.18;
    return out;
  }
  render(alpha, time) {
    const p = this.root.position;
    p.lerpVectors(this.prev, this.pos, alpha);
    if (this.landed || this.kind === 'seed') p.y += Math.sin(time * 3 + this.pos.x) * 0.08 + (this.kind === 'seed' ? 0.8 : 0.05);
    this.root.rotation.set(this.kind === 'gem' ? 0 : -0.55, time * (this.kind === 'seed' ? 1.2 : 2.5), 0, 'YXZ');
    const left = this.life - this.t;
    this.root.visible = !(left < 3 && Math.floor(time * 10) % 2 === 0);
    if (this.kind === 'seed' && Math.random() < 0.3) G.fx.sparkle(p.x, p.y, p.z, 0xfff4b0, 1, 0.7);
  }
}
