// Boss fights: vine walls, trigger, intro, shockwave rings, defeat, reset (Game mixin). C15 events: BOSS_INTRO,
// BOSS_FIGHT, BOSS_DEFEATED, FIGHT_END (BOSS_HIT: combat.js). Shockwave rings (WP5) advance in the fixed step and are
// drawn on the same radius (fx-ground.js stepRings): the light wall spans exactly the damage band r ± width, and a
// jump clears it (no damage while (player.alt ?? 0) > TUNE.actors.ringJump, C2).
// Rematches (data.js rematch): a beaten boss with a def `rematch` naps again as a rematch Boss, a Catcher in its arena after
// the bloom, any other boss at its after spot once Pip has left its realm after its handover (flag nap:<key>, S-045).
// Walking in never starts one; Use on it does (interact.js wakeRematch → startFight). A win drops no Starseed: the first
// win per boss gives its rematch gems once (S.rematches), then it naps again; getting dizzy resets it like a first fight.
// The handover (S-005; any def's since S-045): a first win over a boss whose def has a `handover` ends with it sitting down
// (bosses.js updateSitting): it stays in game.bosses, sat, and its handover scene gives the reward (cutscenes.js).
// Arenas come from realm anchors (S-044): a boss lives in the loaded realm when its def (js/boss/defs.js) names that realm
// and its arena.anchor is in W.arenas (realmBosses, arenaOf); game.bosses and the vine walls are keyed by boss id.
// A hall (S-061a, js/boss/arena.js): a dungeon room. Its own walls hold Pip and the boss, and vines[id] draws nothing here: while its
// target is up js/dungeon-mod.js seals the hall's doors with its own vines.
import * as THREE from 'three';
import { sfx, music } from './core.js';
import { SEEDS, rematch } from './data.js';
import { HOME_REALM } from './save.js';
import { BOSS_DEFS } from './boss/defs.js';
import { entered, isHall } from './boss/arena.js';
import { Pickup, telegraph, hint } from './entities.js';
import { Boss, RING_HINT } from './bosses.js';
import { GB, toonMat, sharedOutline, meshWithOutline } from './toon.js';
import { len2 } from './util.js';
import { EV } from './events.js';
import { view as TV, actors as TA, hud as TH } from './tune.js';
import { frozenTick } from './debug/debug.js';

/** an arena's vine wall round its own middle: seven wavy tubes, leaves, glowing pink buds, two posts */
function vineShape(a) {
  const b = new GB();
  const half = 0.36;
  for (let k = 0; k < 7; k++) {
    const pts = [];
    for (let s = 0; s <= 8; s++) {
      const t = s / 8;
      const ang = a.entAng - half + t * half * 2;
      const r = a.r + 1.0 + Math.sin(t * Math.PI * 3 + k) * 0.35;
      pts.push([Math.sin(ang) * r, 0.2 + k * 0.42 + Math.sin(t * Math.PI * 4 + k * 1.3) * 0.25, Math.cos(ang) * r]);
    }
    b.tube(pts, 0.12, k % 2 ? 0x5aa83a : 0x6fc04a, { tseg: 28, rs: 6, glow: 0.25 });
  }
  for (let k = 0; k < 18; k++) {
    const t = (k + 0.5) / 18;
    const ang = a.entAng - half + t * half * 2;
    const r = a.r + 1.0;
    const y = 0.3 + (k % 7) * 0.42;
    b.sphere(0.16, 0x9ad04e, { x: Math.sin(ang) * r, y, z: Math.cos(ang) * r, sx: 1.6, sy: 0.4, rz: k, ry: ang, ws: 8, hs: 5, glow: 0.3 });
    if (k % 3 === 0) b.sphere(0.12, 0xffd0f0, { x: Math.sin(ang) * (r + 0.15), y: y + 0.2, z: Math.cos(ang) * (r + 0.15), ws: 8, hs: 6, glow: 0.9, outline: false });
  }
  for (const side of [-1, 1]) {
    const ang = a.entAng + side * half;
    b.cyl(0.25, 0.32, 3.3, 0x4a8a2a, { x: Math.sin(ang) * (a.r + 1), y: 1.6, z: Math.cos(ang) * (a.r + 1), glow: 0.15 });
  }
  return b.build();
}
/** arena → its wall's shape (S-087: the way home from an interior builds the island's three again, and the shape was a third of that swap). The World's
 *  arenas are its keys, so the arrays go with it; dispose() only frees their GPU copies, and a drawn one uploads them again */
const vineBuilt = new WeakMap();

export const FightMixin = {
  /** the loaded realm's bosses → [[id, arena]]: each BOSS_DEFS entry whose realm is the world's ('home' on the home
   *  island) and whose arena.anchor is in W.arenas, in BOSS_DEFS order */
  realmBosses() {
    const W = this.world, realm = (W && W.realm) || HOME_REALM, out = [];
    for (const id in BOSS_DEFS) {
      const def = BOSS_DEFS[id], a = def.realm === realm && def.arena && W.arenas ? W.arenas[def.arena.anchor] : null;
      if (a) out.push([id, a]);
    }
    return out;
  },
  /** boss `id`'s arena in the loaded world (its def's anchor in W.arenas) → the arena, or null */
  arenaOf(id) {
    const def = BOSS_DEFS[id], W = this.world, realm = (W && W.realm) || HOME_REALM;
    return (def && def.realm === realm && def.arena && W.arenas && W.arenas[def.arena.anchor]) || null;
  },
  /** the vine wall over each boss arena's entrance in this realm (none without), risen while its fight runs */
  buildVineWalls() {
    this.vines = {};
    const mat = (this.vineMat = toonMat({ glow: true, nightGlow: false, glowBase: 1, occ: true }));
    for (const [id, a] of this.realmBosses()) {
      if (isHall(a)) { this.vines[id] = { g: new THREE.Group(), k: 0, target: 0 }; continue; }
      let built = vineBuilt.get(a);
      if (!built) vineBuilt.set(a, (built = vineShape(a)));
      const g = meshWithOutline(built, mat, sharedOutline('propOcc'));
      g.position.set(a.x, a.h, a.z);
      g.visible = false;
      g.scale.set(1, 0.01, 1);
      this.scene.add(g);
      this.vines[id] = { g, k: 0, target: 0 };
    }
  },
  /** S-020: every vine wall out of the scene, its geometries (built per arena) and the shared vine material freed */
  disposeVineWalls() {
    for (const id in this.vines || {}) {
      const g = this.vines[id].g;
      if (g.parent) g.parent.remove(g);
      g.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    if (this.vineMat) this.vineMat.dispose();
    this.vines = {}; this.vineMat = null;
  },
  updateFight(dt) {
    const pl = this.player;
    // trigger (a first fight only: a napping rematch guardian is woken with Use, never by walking in)
    if (!this.fight && pl.state !== 'dizzy') {
      for (const id in this.bosses) {
        const b = this.bosses[id], a = b.arena;
        if (!b.rematch && !b.napping && entered(a, pl.pos.x, pl.pos.z) && b.state === 'sleep') { this.startFight(id); break; }
      }
    }
    if (!this.fight) this.spawnRematches();
    // idle bosses (asleep)
    for (const id in this.bosses) { const b = this.bosses[id]; if (!this.fight || this.fight.boss !== b) b.update(dt); }
    for (const id in this.vines) {
      const v = this.vines[id];
      v.k += (v.target - v.k) * Math.min(1, dt * 4);
      v.g.visible = v.k > 0.02;
      v.g.scale.set(1, Math.max(0.01, v.k), 1);
    }
    const f = this.fight;
    if (!f) return;
    f.t += dt;
    const b = f.boss;
    if (f.phase === 'intro') {
      b.update(dt);
      // walk Pip a few steps into the arena so the vine wall is behind the camera framing (player.js faces the walk). A
      // rematch is woken from right next to the guardian: Pip steps back out to TA.rematchBack m from it, still facing it
      const a = f.arena, dx = a.x - pl.pos.x, dz = a.z - pl.pos.z, d = Math.hypot(dx, dz) || 1e-3;
      if (d > a.r - 6 && f.t < 2.0) pl.autoMove = { x: (dx / d) * 3.4, z: (dz / d) * 3.4 };
      else if (b.rematch && d < TA.rematchBack && f.t < 2.0) pl.autoMove = { x: (-dx / d) * 2.4, z: (-dz / d) * 2.4, face: Math.atan2(dx, dz) };
      else pl.autoMove = null;
      if (!f.shot) { const face = this.bossFace(b); this.view.retarget(face.x, face.y, face.z); } // FP: keep the eye on it
      if (!f.card && f.t >= TH.bossCardDelay) { f.card = 1; this.ui.showBossCard(b.def.name + (b.rematch ? ' · Rematch' : ''), b.def.title, true, 0); }
      if (f.t > 2.4) {
        f.phase = 'fight';
        pl.autoMove = null;
        pl.state = 'normal';
        // control returns already facing the boss: TP blends out of its shot looking at it; FP has been tracking it in
        // the eye, so the hand-back is the same pose (no jump)
        const face = this.bossFace(b);
        if (f.shot) this.view.clearShot(f.shot, { face, speed: TV.introOut });
        else this.view.lookAtPoint(face.x, face.y, face.z, 0.6);
        this.ui.showBossCard('', '', false);
        this.ui.bossBar(b);
        this.events.emit(EV.CUTSCENE_END, { type: 'bossIntro' });
        this.events.emit(EV.BOSS_FIGHT, { id: f.id });
      }
    } else if (f.phase === 'fight') {
      if (this.aiFrozen) frozenTick(b, dt); else b.update(dt);
      // shockwaves: step the radius, then the band test on that same radius (a jump clears it)
      this.fx.ground.stepRings(dt);
      const airborne = (pl.alt ?? 0) > TA.ringJump;
      for (const r of f.rings) {
        if (!r.active) continue;
        const d = len2(pl.pos.x - r.cx, pl.pos.z - r.cz);
        if (Math.abs(d - r.r) < r.width && !pl.invulnerable && !airborne) this.playerHurt(TA.bossDmg.ring, r.cx, r.cz, 8, 'ring');
      }
      // in place: no new array per step
      { const R = f.rings; let j = 0; for (let i = 0; i < R.length; i++) if (R[i].active) R[j++] = R[i]; R.length = j; }
    } else if (f.phase === 'won') {
      f.wonT += dt;
      const v = this.vines[f.id];
      if (f.wonT > 2.5 && v && v.target) { v.target = 0; sfx('door'); }
      if (f.wonT > 3.2) {
        const ret = f.returnAt;
        this.fight = null; this.updateMusic(true);
        if (ret && this.player.state !== 'dizzy') { this.player.place(ret.x, ret.z, ret.facing); this.view.setLook(ret.facing, this.defaultPitch()); this.view.snap(); }
        this.events.emit(EV.FIGHT_END, { id: f.id, reset: false });
      }
    }
  },
  /** (S-061a: one calmed whose def has no rematch sleeps there too, rematch.naps, with nothing to wake it for.)
   *  every boss of this realm that data.js rematch.available says naps (a Catcher after the bloom, any other once it is
   *  napping) is there for a rematch, sleeping at its napSpot (or arena centre) while keeping its configured arena for the
   *  fight. A missing one comes back (a soft poof) once Pip is clear of that spot's middle; `force`: at once and quietly */
  spawnRematches(force = false) {
    const S = this.S, pl = this.player;
    if (!S) return;
    for (const [id, a] of this.realmBosses()) {
      const again = rematch.available(S, id);
      if (this.bosses[id] || !(again || rematch.naps(S, id))) continue;
      const spot = this.napSpot(id, a), at = spot || a;
      if (!force && len2(pl.pos.x - at.x, pl.pos.z - at.z) < 4) continue;
      const b = new Boss(id, a, again ? { rematch: true } : { nap: true });
      if (spot) {
        b.napSpot = spot;
        b.pos.set(spot.x, spot.h, spot.z); b.prev.copy(b.pos); b.root.position.copy(b.pos);
        b.facing = b.prevFacing = spot.facing;
      }
      this.bosses[id] = b;
      if (!force && this.fx) this.fx.poof(at.x, at.h + 0.6, at.z, 0xffffff, 14, 1.6);
    }
  },
  /** where boss `id` naps for its rematch in this realm (S-045): its def's after.anchor (W.arenas, W.spawns or a dotted
   *  W path with x and z) when distinct from its arena `a`, else null (naps at its arena centre; cross-realm is S-105's) */
  napSpot(id, a) {
    const def = BOSS_DEFS[id], anc = def && def.after && def.after.anchor, W = this.world;
    if (!anc || !W) return null;
    if (W.arenas && W.arenas[anc]) {
      const o = W.arenas[anc];
      return o === a ? null : { x: o.x, z: o.z, h: o.h, facing: o.entAng, name: o.name || null };
    }
    const p = (W.spawns && W.spawns[anc]) || String(anc).split('.').reduce((v, k) => (v && typeof v === 'object' ? v[k] : undefined), W);
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return null;
    return { x: p.x, z: p.z, h: W.ground(p.x, p.z), facing: p.facing ?? a.entAng, name: p.name || null };
  },
  /** Use on a napping rematch boss (interact.js): if it naps at a distinct same-realm after spot, move boss and Pip into
   *  its configured arena first, then run the normal fight flow (vines and intro included) */
  wakeRematch(b) {
    if (this.fight || !b || !b.rematch || b.state !== 'sleep' || this.bosses[b.id] !== b) return false;
    let returnAt = null;
    if (b.napSpot) {
      const pl = this.player, a = b.arena, back = Math.min(a.r - 2.5, Math.max(b.r + 3, TA.rematchBack));
      returnAt = { x: pl.pos.x, z: pl.pos.z, facing: pl.facing, toast: b.napSpot.name ? `Pip woke up by the ${b.napSpot.name}.` : `Pip woke up beside ${b.name}.` };
      b.pos.set(a.x, a.h, a.z); b.prev.copy(b.pos); b.root.position.copy(b.pos);
      b.facing = b.prevFacing = a.entAng;
      const px = a.x + Math.sin(a.entAng) * back, pz = a.z + Math.cos(a.entAng) * back;
      const face = Math.atan2(a.x - px, a.z - pz);
      pl.place(px, pz, face);
      this.view.setLook(face, this.defaultPitch());
      this.view.snap();
    }
    this.startFight(b.id);
    if (returnAt && this.fight) this.fight.returnAt = returnAt;
    return true;
  },
  /** where the hand-back look aims: the boss body at ~0.45 of its height (pitch is clamped by the view) */
  bossFace(b) { return { x: b.pos.x, y: b.arena.h + b.height * 0.45, z: b.pos.z }; },
  startFight(id) {
    const b = this.bosses[id];
    const a = b.arena;
    this.fight = { id, arena: a, boss: b, phase: 'intro', t: 0, rings: [], arenaClamp: isHall(a) ? null : { x: a.x, z: a.z, r: a.r - 0.3 } };
    b.wake();
    const pl = this.player;
    pl.state = 'frozen';
    pl.vel.set(0, 0);
    if (this.vines[id]) this.vines[id].target = 1;
    sfx('door');
    music('boss');
    // despawn regular enemies nearby
    for (const e of this.enemies) if (!e.minion) { e.remove(); e.removed = true; }
    this.enemies = this.enemies.filter((e) => !e.removed);
    // FP: the intro plays in the eye (Pip walks in while the view is drawn to the boss and tracks it; look input is
    // locked). TP: a short low 3/4 shot from Pip's side of the arena, handed back facing the boss
    const face = this.bossFace(b);
    if (this.view.mode === 'fp') { this.fight.shot = 0; this.view.faceTo(face.x, face.y, face.z, { dur: 0.6, lock: true, hold: 2.2 }); }
    else {
      const dx = pl.pos.x - b.pos.x, dz = pl.pos.z - b.pos.z, l = Math.hypot(dx, dz) || 1, I = TV.introShot;
      const cpos = new THREE.Vector3(b.pos.x + (dx / l) * I.back + (dz / l) * I.side, a.h + I.h, b.pos.z + (dz / l) * I.back - (dx / l) * I.side);
      this.fight.shot = this.view.setShot({ pos: cpos, look: new THREE.Vector3(b.pos.x, a.h + b.height * I.look, b.pos.z), speed: TV.introIn, fov: I.fov, priority: 2 });
    }
    // r4: the name card runs on the intro's own clock (updateFight: in at TUNE.hud.bossCardDelay, out with the intro), so
    // a pause or a hidden tab holds it with the intro (wall-clock timers showed and hid it behind the pause menu)
    this.fight.card = 0;
    this.ui.notices.hideBanner();
    this.events.emit(EV.BOSS_INTRO, { id, boss: b });
    this.events.emit(EV.CUTSCENE_START, { type: 'bossIntro' });
  },
  addShockwave(x, y, z, o) {
    if (!this.fight) return;
    const r = this.fx.ground.shockwave(x, y, z, o);
    this.fight.rings.push(r);
    this.events.emit(EV.SHOCKWAVE, { x, y, z, ring: r });
    const pl = this.player, d = len2(pl.pos.x - x, pl.pos.z - z);   // C3: the ring itself, for the HUD's chevrons
    telegraph(this.fight.boss, 'ring', x, y, z, Math.max(0, d - r.r - r.width) / r.speed, { ring: r });
    hint('wp5-ring', RING_HINT);   // a no-op after the stomp's crouch showed it (bosses.js); here for any other ring
  },
  onBossDefeated(b) {
    const f = this.fight;
    const S = this.S;
    if (!b.rematch) S.bosses[b.id] = true;
    if (!b.sat) delete this.bosses[b.id];   // a sat Catcher stays on the island until the bloom
    this.events.emit(EV.BOSS_DEFEATED, { id: b.id, rematch: b.rematch });
    if (f) { f.phase = 'won'; f.wonT = 0; }
    this.ui.bossBar(null);
    if (!b.sat) this.whiteFlash = 0.8;
    for (const e of this.enemies) if (e.minion) { this.fx.poof(e.pos.x, e.pos.y, e.pos.z, 0xffffff, 8); e.remove(); e.removed = true; }
    this.enemies = this.enemies.filter((e) => !e.removed);
    for (const p of this.projectiles) p.pop(true);
    this.projectiles = [];
    if (b.rematch) {
      // a rematch: no Starseed; the first win per boss gives its gems once (data.js rematch.win), then it naps again
      // (spawnRematches, once the fight has wound down)
      const gems = (f && f.gems) || rematch.win(S, b.id);   // (f.gems: a save in the middle of the burst has paid them, game.js saveData)
      sfx('fanfare');
      if (gems) this.events.emit(EV.COLLECT, { kind: 'gem', value: gems });   // the feed's "+<gems> gems" line and the gem sound
      this.ui.toast('✿ Rematch won: ' + b.name + '!');
      this.ui.updateHud(S);
    } else if (b.sat) {
      // the handover: no seed pickup; the scene (event:BOSS_DEFEATED, cutscenes.js) gives the Starseed with the shipped item-get
      this.save(true);
      return;
    } else {
      // a Catcher's Starseed (def.reward.seed) drops where it was beaten
      const seed = b.def.reward && b.def.reward.seed;
      if (seed) this.pickups.push(new Pickup('seed', b.pos.x, b.pos.z, { seedId: seed, color: SEEDS[seed].color, vy: 7, spread: 0, y0: 1.2 }));
    }
    this.save(true);
  },
  endFight(reset) {
    const f = this.fight;
    if (!f) return;
    this.player.autoMove = null;          // an intro cut short (Save & Quit, respawn) leaves no walk behind
    if (f.phase === 'intro') {
      if (!f.shot) this.view.setLook(this.view.yaw, this.view.pitch); // FP: drop the intro's locked look assist
      this.events.emit(EV.CUTSCENE_END, { type: 'bossIntro' });
    }
    for (const r of f.rings) this.fx.ground.remove(r);
    if (reset && f.boss && (f.boss.rematch || !this.S.bosses[f.id])) {
      // the boss is back asleep in its arena (or at its nap spot for a rematch)
      f.boss.remove();
      const nb = new Boss(f.id, f.arena, { rematch: f.boss.rematch });
      const spot = f.boss.rematch && f.boss.napSpot;
      if (spot) { nb.napSpot = spot; nb.pos.set(spot.x, spot.h, spot.z); nb.prev.copy(nb.pos); nb.root.position.copy(nb.pos); nb.facing = nb.prevFacing = spot.facing; }
      this.bosses[f.id] = nb;
    }
    for (const e of this.enemies) if (e.minion) { e.remove(); e.removed = true; }
    this.enemies = this.enemies.filter((e) => !e.removed);
    if (this.vines[f.id]) this.vines[f.id].target = 0;
    this.fight = null;
    this.view.clearShot(f.shot);
    this.ui.bossBar(null);
    this.ui.showBossCard('', '', false);
    this.events.emit(EV.FIGHT_END, { id: f.id, reset: !!reset });
  },
};
