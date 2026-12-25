// G.debug API, debug keys, collider gizmos, overlay text (Game mixin) + registerDebug for modules.
import * as THREE from 'three';
import { G, store } from '../core.js';
import { SAVE_KEY, SEED_ORDER } from '../data.js';
import { FOLK } from '../content/folk.js';
import { FLAG_KEY } from '../save.js';
import { DAY_FLAG, dayIndex } from '../sky-home.js';
import { Enemy } from '../entities.js';
import { EV } from '../events.js';
import { TAU, len2, mulberry32, yawOf, wrapAngle, dir3, rightXZ, clamp } from '../util.js';
import { STEP } from '../clock.js';
import { swordTest } from '../combat.js';
import { combat as TC, view as TV } from '../tune.js';
import { heartContainerBuilt } from '../models.js';
import { RigTP } from '../view/rig-tp.js';
import { perfLocations } from '../perf/locations.js';
import { vFovFor } from '../view/view.js';
import { GpuTimer, pct } from './gpu-timer.js';
import { t } from '../text/index.js';
import { pick as pickDialogue } from '../dialogue.js';
import * as items from '../items.js';
import { askCtx, askHint } from '../hints.js';
import { rebuildWorldView } from '../world-view.js';
import { REALMS } from '../realms/index.js';
import { standable } from '../realms/place.js';
import { MARGIN, TILE } from '../realms/dungeon-compile.js';
import { ENEMY } from '../data.js';
export { perfLocations };   // moved to js/perf/locations.js (pure) in S-018; the in-page suites import it from here

const _rand = Math.random;
const r4 = (v) => +(+v).toFixed(4);
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const _hb = {}, _d = new THREE.Vector3();

/** an enemy at world (x, z), spawned already grown (no emerge unless o.emerge) and added to the game → the Enemy (also
 *  G.debug.last), or null for a type ENEMY lacks. o: { alt (flying altitude), face (true: turn toward Pip), facing (rad),
 *  state, st, emerge (true or a kind: run its emerge, C16) } */
export function spawnAt(game, type, x, z, o = {}) {
  if (!Object.hasOwn(ENEMY, type)) return null;
  const p = game.player, e = new Enemy(type, x, z); e.spawnT = 1;
  if (o.alt != null) e.alt = e.altCur = o.alt;
  if (o.face) e.facing = e.prevFacing = yawOf(p.pos.x - e.pos.x, p.pos.z - e.pos.z);
  if (o.facing != null) e.facing = e.prevFacing = o.facing;
  if (o.state) { e.state = o.state; e.st = o.st ?? 99; }
  game.addEnemy(e);
  if (o.emerge) e.emerge(o.emerge === true ? 'spawn' : o.emerge);
  G.debug.last = e;
  return e;
}

/** G.debug.freezeAI: an actor holds still (no AI, no movement) while its timers (spawn, i-frames, flash) still run */
export function frozenTick(o, dt) {
  if (o.dying) return o.update(dt);
  o.prev.copy(o.pos); o.prevFacing = o.facing;
  if (o.spawnT != null) o.spawnT = Math.min(1, o.spawnT + dt * 3);
  o.iframes = Math.max(0, o.iframes - dt);
  o.flash = Math.max(0, o.flash - dt * 7);
  o.squash *= Math.exp(-10 * dt);
}
/** count the shadow pass of every rendered frame (wraps renderer.shadowMap.render): last = { calls, tris } of the last
 *  shadow pass, last.frames = [calls, tris] per pass since the counter started (or was cleared); off() unwraps it. The
 *  WP7 sweep and G.debug.perf.views split the frame with it: main = total − shadow − viewmodel */
export function shadowCounter(game) {
  const sm = game.renderer.shadowMap, info = game.renderer.info, orig = sm.render, last = { calls: 0, tris: 0, frames: [] };
  sm.render = function (...a) { const c0 = info.render.calls, t0 = info.render.triangles; orig.apply(this, a); last.calls = info.render.calls - c0; last.tris = info.render.triangles - t0; last.frames.push([last.calls, last.tris]); };
  return { last, off() { sm.render = orig; } };
}

const TP_TILT = -6 * D2R;   // the WP7 sweep's TP look (D.look(yaw, −6°)): perf.views adds it to a view's pitch in TP
/** G.debug.perf.views(realmId, o) (S-022): enter realm `realmId` if Pip is elsewhere (G.debug.realm), then for each of
 *  REALMS[id].views in both cameras: teleport (x, z, yaw, pitch; TP adds WP7's −6° tilt; a view with a `y`: Pip held with his
 *  eye at that height, S-083), noon (or `o.tod`, S-087; `o.views` instead of the realm's own) with time frozen, AI
 *  frozen, god on, dynamic resolution off, no enemies (cleared, no spawns); `o.settle` (30) frames undrawn and the grass
 *  window filled, then `o.frames` (3) frames drawn; the last one is read with the WP7 sweep's split (shadowCounter;
 *  viewmodel calls from G.debug.vm in FP) →
 *  Promise of [{ view: i, cam, mainCalls, totalCalls, mainTris, totalTris, shadowCalls, shadowTris, vmCalls }].
 *  God, AI, time, spawns, view mode and dynRes are put back after; Pip stays in the realm. Throws when the realm cannot
 *  be entered */
export async function perfViews(game, id = null, o = {}) {
  const D = G.debug, view = game.view, R = Object.hasOwn(REALMS, id ?? game.realms.id) ? REALMS[id ?? game.realms.id] : null;
  if (!R) throw new Error('perf.views: unknown realm ' + id);
  if (game.realms.id !== R.id) {
    const r = await D.realm(R.id);
    if (!r || r.ok === false || game.realms.id !== R.id) throw new Error(`perf.views: cannot enter ${R.id} (${r && r.why})`);
  }
  const was = { god: game.god, ai: game.aiFrozen, todFrozen: game.todFrozen, tod: game.S.tod, mode: view.mode, dynRes: game.settings.get('dynRes'), spawnT: game.spawnT };
  const clear = () => { for (const e of game.enemies) e.remove(); game.enemies = []; for (const p of game.projectiles) p.pop(false); game.projectiles = []; };
  const nFrames = Math.max(1, o.frames ?? 3), nSettle = Math.max(0, o.settle ?? 30), cams = o.cams || ['fp', 'tp'], views = o.views || R.views, rows = [];
  const w7 = game.modules.find((m) => m && m.name === 'wp7-perf'), grass = w7 && w7.grassOn && w7.grass && w7.grass.on ? w7.grass : null;
  const sc = shadowCounter(game), info = game.renderer.info.render, autoReset = game.renderer.info.autoReset;
  try {
    game.renderer.info.autoReset = false;   // one count for the whole frame (the loop resets it before the shadow pass)
    game.spawnT = Infinity;   // no enemy spawns while it measures (js/spawn.js: one try every 1.3 s, frozen AI or not)
    D.god(true); D.freezeAI(true); D.setTime(o.tod ?? 12); D.freezeTime(true); game.settings.set('dynRes', false);
    for (const cam of cams) {
      D.setView(cam);
      views.forEach((v, i) => {
        clear();
        D.teleport(v.x, v.z, v.yaw, (v.pitch || 0) + (cam === 'tp' ? TP_TILT : 0));
        // settle undrawn (the TP arm eases to the pitch's length, the culler repacks), then the grass window filled at
        // once: on a real GPU these take a fraction of a second, in software WebGL the WP7 sweep's real-time settle
        const pl = game.player, hold = () => { if (v.y == null) return; pl.pos.y = v.y - TV.eyeH; pl.prev.y = pl.pos.y; pl.vy = 0; };
        hold(); view.snap();
        for (let k = 0; k < nSettle; k++) { hold(); game.runFrame(STEP, true, false); }
        if (grass) grass.update(game.camera, 0, true);
        clear();
        let sh = [0, 0];
        for (let k = 0; k < nFrames; k++) { sc.last.frames.length = 0; hold(); game.runFrame(STEP, true, true); sh = sc.last.frames.reduce((a, f) => [a[0] + f[0], a[1] + f[1]], [0, 0]); }
        const totalCalls = info.calls, totalTris = info.triangles, vmCalls = cam === 'fp' && typeof D.vm === 'function' ? (D.vm().calls || 0) : 0;
        rows.push({ view: i, cam, eye: +view.simEye().y.toFixed(2), mainCalls: totalCalls - sh[0] - vmCalls, totalCalls, mainTris: totalTris - sh[1], totalTris, shadowCalls: sh[0], shadowTris: sh[1], vmCalls });
      });
    }
  } finally {
    sc.off();
    game.renderer.info.autoReset = autoReset;
    D.setView(was.mode);
    game.settings.set('dynRes', was.dynRes);
    D.god(was.god); D.freezeAI(was.ai); D.freezeTime(was.todFrozen); game.S.tod = was.tod; game.spawnT = was.spawnT;
  }
  return rows;
}

/** a free spot round (x, z), `dist` m out (the nearest one to the `front` bearing first), facing (x, z) → { x, z, yaw }
 *  or null */
function spotRound(W, x, z, dist, front = 0) {
  for (let k = 0; k < 24; k++) {
    const a = front + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (TAU / 24), px = x + Math.sin(a) * dist, pz = z + Math.cos(a) * dist;
    if (standable(W, px, pz)) return { x: px, z: pz, yaw: yawOf(x - px, z - pz) };
  }
  return null;
}

/** where an anchor id puts Pip in the active realm (S-030, G.debug.warpTo) → { x, z, yaw } or null:
 *    <spawn>       W.spawns[id] (the realm's arrive spawn is W.spawn when the world lists none by that name)
 *    jetty         the root of Nell's Jetty (W.jetty, S-068b), facing out to sea
 *    npc:<id>      in front of the NPC's spot (W.npcSpots; a newcomer's in W.spots, js/content/folk.js), facing it
 *    arena:<id>    outside the guardian arena's entrance (W.arenas[id].outside, as G.debug.toBoss), facing its middle
 *    portal:<id>   the portal's `back` spawn (where Pip lands coming back through it)
 *    tile:<col>,<row>  the middle of that tile of a dungeon's or a house's map (S-067)
 *    site:<name>   a named spot of the land (W.sites), on its own floor (S-091: the top of a stair)
 *    <reason id> / <thornvine id>  beside that W.reasons / W.thorns entry, facing it */
export function anchorSpot(W, id, realm = null) {
  if (typeof id !== 'string' || !id) return null;
  const S = W.spawns || {}, sp = (s) => (s ? { x: s.x, z: s.z, yaw: s.facing ?? null } : null);
  if (Object.hasOwn(S, id)) return sp(S[id]);
  if (id.startsWith('site:')) { const q = (W.sites || {})[id.slice(5)]; return q ? { x: q.x, z: q.z, y: q.y, yaw: null } : null; }
  if (realm && Object.hasOwn(REALMS, realm) && REALMS[realm].arrive === id && W.spawn) return sp(W.spawn);
  if (id === 'jetty') return W.jetty ? { x: W.jetty.x, z: W.jetty.z, yaw: 0 } : null;
  const m = /^(npc|arena|portal):(.+)$/.exec(id);
  if (m && m[1] === 'npc') {
    const n = FOLK.find((q) => q.id === m[2]), s = (n && (W.spots || []).find((q) => q.id === n.spot || q.id === (W.realm || 'home') + ':spot-' + n.id)) || (W.npcSpots && W.npcSpots[m[2]]);
    return s ? spotRound(W, s.x, s.z, STAND.npc, s.rot ?? 0) : null;
  }
  const q = /^tile:(\d+),(\d+)$/.exec(id);
  if (q) { const x = q[1] * TILE + TILE / 2 + MARGIN - W.half, z = q[2] * TILE + TILE / 2 + MARGIN - W.half; return W.dungeon && W.walkable(x, z) ? { x, z, yaw: null } : null; }
  if (m && m[1] === 'arena') {
    const a = W.arenas && W.arenas[m[2]], o = a && a.outside;
    return o ? { x: o.x, z: o.z, yaw: yawOf(a.x - o.x, a.z - o.z) } : null;
  }
  if (m && m[1] === 'portal') {
    const p = (W.portals || []).find((q) => q.id === m[2]);
    return p && p.back && Object.hasOwn(S, p.back) ? sp(S[p.back]) : null;
  }
  const r = (W.reasons || []).find((q) => q.id === id && q.x != null);
  if (r) return spotRound(W, r.x, r.z, STAND.reason, r.rot || 0);
  const th = (W.thorns || []).find((q) => q.id === id);
  if (th) return spotRound(W, th.x, th.z, ((th.solid && th.solid.r) || 1.5) + 1.5);
  return null;
}

function warpAnchor(game, id) {
  const s = anchorSpot(game.world, id, game.realms ? game.realms.id : null);
  if (!s) return null;
  G.debug.teleport(s.x, s.z, s.yaw, 0);
  if (Number.isFinite(s.y)) { const p = game.player; p.pos.y = s.y; p.prev.copy(p.pos); p._sim.copy(p.pos); game.view.snap(); }
  return { x: r4(s.x), z: r4(s.z), anchor: id };
}

/** G.debug.killBoss(key) with no fight running (S-030): see the G.debug member */
function killBossAt(game, key) {
  const a = game.arenaOf(key), b = game.bosses[key], ui = game.ui;
  if (!a || !b || b.sat || b.dying || b.state !== 'sleep' || game.cutscene || ui.dlg || ui.menu || ui.shop) return false;
  const first = !b.rematch, d = Math.max(1, a.r - 3.2), x = a.x + Math.sin(a.entAng) * d, z = a.z + Math.cos(a.entAng) * d;
  G.debug.teleport(x, z, yawOf(a.x - x, a.z - z), game.defaultPitch());
  game.startFight(key);
  if (!G.debug.killBoss()) return false;
  const run = (max, done) => { for (let i = 0; i < max && !done(); i++) game.runFrame(STEP, true, false); return done(); };
  if (first) {
    // the sit (1.0 s), then the handover scene: skipped (the skip leaves the Starseed's item-get box open)
    if (run(10 * 60, () => game.cutscene && game.cutscene.type === 'scene')) G.debug.scene.skip();
  }
  // through to free play: a box the win left open is confirmed with Use presses, as the chapter runner's readThrough does
  const free = () => !game.fight && !game.cutscene && !ui.dlg && !game.trans;
  for (let i = 0; i < 10 * 60 && !free(); i++) {
    if (ui.dlg && i % 6 === 0) G.debug.press('interact', 0);
    game.runFrame(STEP, true, false);
  }
  return free();
}

// natural standing distance from each kind of interactable's aim point (debug standAt)
const STAND = { npc: 1.3, sign: 1.4, door: 1.1, chest: 1.3, pedestal: 2.1, well: 2.2, shell: 1.1, secret: 1.1, reason: 1.2 };

/** expose a namespace of debug helpers as G.debug[ns] (modules call this from attach). An existing namespace is never
 *  lost: an object merges its members into it (registerDebug('cam', {…}) keeps G.debug.cam() callable and adds cam.*);
 *  a function takes the old members over and replaces it (warned under ?debug=1 when it replaces a function) */
export function registerDebug(ns, obj) {
  G.debug = G.debug || {};
  const cur = G.debug[ns], merge = cur && cur !== obj && (typeof cur === 'object' || typeof cur === 'function');
  if (merge && obj && typeof obj === 'object') return Object.assign(cur, obj);
  if (merge && typeof obj === 'function') {
    for (const k of Object.keys(cur)) if (!(k in obj)) obj[k] = cur[k];
    if (typeof cur === 'function' && G.debugOn) console.warn('[Starseed] registerDebug replaces the function G.debug.' + ns);
  }
  G.debug[ns] = obj;
  return obj;
}

// event payloads hold live objects (enemies, NPCs, meshes): keep primitives, name the rest
function flat(p) {
  const o = {};
  for (const k in p) {
    const v = p[k];
    if (v == null || typeof v !== 'object') o[k] = v;
    else o[k] = v.id ?? v.type ?? v.kind ?? v.name ?? (v.constructor && v.constructor.name) ?? 'object';
  }
  return o;
}

export const DebugMixin = {
  setupDebug() {
    const game = this, view = this.view, input = this.input;
    this.debugGizmo = null;
    G.debug = {
      /** optional yaw/pitch: also set the look (and the body facing) */
      teleport(x, z, yaw = null, pitch = 0) { const p = game.player; const y = game.world.ground(x, z); p.pos.set(x, y, z); p.prev.copy(p.pos); if (yaw != null) { p.turnTo(yaw); view.setLook(yaw, pitch); } view.snap(); game.clock.resetPhase(); return [x, y, z]; },
      giveSeeds() { for (const id of SEED_ORDER) { if (!game.S.seeds[id]) game.S.seeds[id] = 1; game.S.bosses[id] = true; if (game.bosses[id]) { game.bosses[id].remove(); delete game.bosses[id]; } } game.pickups.filter((p) => p.kind === 'seed').forEach((p) => p.remove()); game.ui.updateHud(game.S, true); game.ui.toast('Got all seeds (debug)'); },
      /** add n gems (the G key's +100 as a call) → the new total */
      gems(n = 100) { game.S.coins = Math.max(0, (game.S.coins || 0) + Math.floor(n)); game.ui.updateHud(game.S); return game.S.coins; },
      /** S-035a: give n of an item through js/items.js give (stack cap, view items refused, the first tool equipped) →
       *  { added, beat }; no item-get beat plays */
      give(id, n = 1) { const r = items.give(game.S, id, n); game.ui.updateHud(game.S); return r; },
      /** the owned item ids (js/items.js owned: the journal's list) */
      items() { return items.owned(game.S); },
      /** equip an owned equippable tool → true, or false; with no id → the equipped tool's id or null */
      equip(id) { return id === undefined ? items.equipped(game.S) : items.equip(game.S, id); },
      setTime(h) { game.S.tod = (((h % 24) + 24) % 24) / 24; return h; },
      /** S-030 (systems.md#test-harness): alias of setTime */
      tod(h) { return G.debug.setTime(h); },
      /** S-030: alias of teleport */
      warp(x, z, yaw = null, pitch = 0) { return G.debug.teleport(x, z, yaw, pitch); },
      /** S-030: put Pip at an anchor of the active realm (warpAnchor below) → { x, z, anchor } or null when it names
       *  nothing here */
      warpTo(anchorId) { return warpAnchor(game, anchorId); },
      /** with a fight running: beat its boss (with `key`, only when the fight is that guardian's). With none and a `key`
       *  (S-030): put Pip inside that guardian's arena, start its fight and beat it, then, for a first win, run the frames
       *  up to its handover and skip the scene, through to free play again (any dialogue confirmed). → true when a boss
       *  was beaten (with no fight running: and play is free again) */
      killBoss(key = null) {
        const f = game.fight;
        if (f && key && f.id !== key) return false;
        if (!f && key) return killBossAt(game, key);
        if (f && f.boss && !f.boss.dying) { if (f.phase === 'intro') { f.phase = 'fight'; game.player.autoMove = null; const face = game.bossFace(f.boss); if (f.shot) view.clearShot(f.shot, { face }); else view.lookAtPoint(face.x, face.y, face.z, 0.6); game.player.state = 'normal'; game.events.emit(EV.CUTSCENE_END, { type: 'bossIntro' }); game.events.emit(EV.BOSS_FIGHT, { id: f.id }); } f.boss.hp = 0; f.boss.startDying(); return true; } return false; },
      /** teleport outside a boss arena (id 'woods' | 'peaks' | 'shores', else the nearest unbeaten one) → id */
      toBoss(id = null) { return game.debugToBoss(id); },
      /** relDeg given: deterministic, relative to the view yaw (0 = straight ahead, + = left); else a random bearing
       *  (old behaviour). o: { alt (flying altitude), face (true: turn toward Pip), state, st } → returns the type; the
       *  enemy is G.debug.last */
      spawn(type, dist = 4, relDeg = null, o = {}) {
        if (typeof o === 'number') o = { alt: o };   // arch §13 form: spawn(type, dist, relDeg, alt)
        const p = game.player; const a = relDeg == null ? Math.random() * TAU : view.yaw + relDeg * D2R;
        spawnAt(game, type, p.pos.x + Math.sin(a) * dist, p.pos.z + Math.cos(a) * dist, o); return type;
      },
      /** enemies hold still (timers still run); also the fight boss once the fight has started */
      freezeAI(on = true) { game.aiFrozen = !!on; return game.aiFrozen; },
      /** the time of day holds still (perf sweeps, screenshots: lighting and point lights depend on it); setTime still
       *  sets it */
      freezeTime(on = true) { game.todFrozen = !!on; return game.todFrozen; },
      /** no damage to Pip */
      god(on = true) { game.god = !!on; return game.god; },
      /** damage from a fake source 1.5 m away at relDeg from the view yaw (+ = left); returns whether it landed */
      hurt(dmg = 1, relDeg = 0) { const p = game.player.pos, a = view.yaw + relDeg * D2R; return game.playerHurt(dmg, p.x + Math.sin(a) * 1.5, p.z + Math.cos(a) * 1.5); },
      down() { game.playerDown(); return true; },
      enemies() { return game.enemies.map((e) => { const h = e.hurtbox({}); return { type: e.type, hp: e.hp, alive: e.alive, state: e.state, pos: e.pos.toArray().map(r4), alt: r4(e.altCur), y0: r4(h.y0), y1: r4(h.y1), d: r4(len2(e.pos.x - game.player.pos.x, e.pos.z - game.player.pos.z)) }; }); },
      /** the sword aim and what a full swing would hit now: { aim, interact, inCone: [{ type, dist, angH, angV, hit,
       *  hitA, hitC }] }; hit = the next swing of the chain (A, or B / C while the chain is live) */
      aim() {
        const s = game.swingState(STEP, {}), out = [], pl = game.player;
        const next = pl.state === 'attack' || pl.chainT <= TC.chainGap ? (pl.combo === 'A' ? 'B' : pl.combo === 'B' ? 'C' : 'A') : 'A';
        const test = (hb, kind) => { const w = kind === 'C' ? TC.sweepC : TC.sweepAB; return swordTest(hb, { ...s, kind, t0: w[0], t1: w[1] }); };
        const add = (o, type) => {
          const hb = o.hurtbox(_hb), dx = hb.x - s.ex, dz = hb.z - s.ez, d = Math.hypot(dx, dz);
          if (d > 8) return;
          out.push({ type, dist: r4(d), angH: +(wrapAngle(yawOf(dx, dz) - s.yaw) * R2D).toFixed(2), angV: +((Math.atan2((hb.y0 + hb.y1) / 2 - s.ey, d) - s.pitch) * R2D).toFixed(2), y0: r4(hb.y0), y1: r4(hb.y1), hit: test(hb, next), hitA: test(hb, 'A'), hitC: test(hb, 'C') });
        };
        for (const e of game.enemies) if (e.alive) add(e, e.type);
        if (game.fight && game.fight.boss) add(game.fight.boss, 'boss:' + game.fight.id);
        for (const p of game.projectiles) if (p.alive) add(p, 'projectile:' + p.kind);
        const t = game.target;
        return { aim: { yaw: r4(s.yaw), pitch: r4(s.pitch), origin: [r4(s.ex), r4(s.ey), r4(s.ez)], reach: s.reach, combo: pl.combo, next }, interact: t ? t.label : null, inCone: out };
      },
      /** current interaction target (label data + angle in degrees + distance) */
      target() { const t = game.target; return t ? { label: t.label, verb: t.verb, name: t.name, kind: t.kind, ang: t.ang == null ? null : +(t.ang * R2D).toFixed(2), dist: r4(t.dist), point: [r4(t.px), r4(t.py), r4(t.pz)] } : null; },
      /** aim the crosshair at a world point: FP from the eye; TP so the camera ray through the screen centre hits it */
      aimAt(x, y, z) {
        if (view.mode !== 'tp') return view.lookAtPoint(x, y, z);
        // r4: iterate from the real camera, not the nominal boom and shoulder (with a shortened or slid arm the crosshair
        // missed the point): each candidate look runs the live TP rig to where it settles for it (its slide, side leg,
        // pull-ins and feet drop; the frames that follow would take it there anyway), then aims from that camera
        const pl = game.player, feet = pl.root ? pl.root.position : pl.pos, W = game.world, side = view.shoulderSide();
        const tanHalf = Math.tan((vFovFor(game.settings.get('fovTP'), game.camera.aspect) * Math.PI) / 360);
        const settle = (yaw, pitch) => {
          const L = view.setLook(yaw, pitch), back = dir3(L.yaw, L.pitch, _d).multiplyScalar(-1), right = rightXZ(L.yaw);
          let c = null;
          for (let i = 0; i < 45; i++) c = view.tp.update(feet, back, right, STEP, W, side, tanHalf);
          return c;
        };
        // the crosshair ray's miss (m) for a look whose rig has settled at c; the best look found is kept: where a slide flips
        // shoulders with the aim (a trunk beside the boom) no look hits exactly, and the iteration then goes back and forth
        const missOf = (c, yaw, pitch) => { dir3(yaw, pitch, _d); const vx = x - c.x, vy = y - c.y, vz = z - c.z, k = vx * _d.x + vy * _d.y + vz * _d.z; return Math.hypot(vx - _d.x * k, vy - _d.y * k, vz - _d.z * k); };
        let yaw = yawOf(x - feet.x, z - feet.z), pitch = 0, best = null;
        for (let i = 0; i < 12; i++) {
          const c = settle(yaw, pitch), m = missOf(c, view.yaw, view.pitch);
          if (!best || m < best.m) best = { yaw: view.yaw, pitch: view.pitch, m };
          if (m < 0.002) break;
          yaw = yawOf(x - c.x, z - c.z); pitch = clamp(Math.atan2(y - c.y, Math.hypot(x - c.x, z - c.z)), TV.pitchTPDown * D2R, TV.pitchTPUp * D2R);
        }
        yaw = best.yaw; pitch = best.pitch;
        settle(yaw, pitch);
        return view.setLook(yaw, pitch);
      },
      /** stand at a natural spot in front of an interactable and aim at it: kind 'npc' (id), 'sign' | 'door' | 'chest' |
       *  'well' | 'pedestal' (index n among that kind, nearest first from the spawn), 'shell' (Clover's rainbow shell n in
       *  W.shells order, picked up or not), 'secret' (landmark keepsake n in W.secrets order, found or not; from the side
       *  away from its landmark), 'reason' (a Catcher's reason item by id, or n among the placed W.reasons); returns
       *  { x, z, kind, point } */
      standAt(kind, n = 0, o = {}) {
        const W = game.world;
        let pt = null, front = null;
        if (kind === 'npc' || game.npcs.some((q) => q.id === kind)) {
          const npc = game.npcs.find((q) => q.id === (kind === 'npc' ? n : kind)) || game.npcs[n | 0];
          pt = { x: npc.pos.x, y: npc.pos.y + TC.aimPts.npc[0] * npc.height, z: npc.pos.z }; front = npc.facing; kind = 'npc';
        } else if (kind === 'shell') {
          const it = (W.shells || [])[n | 0];
          if (!it) return null;
          pt = { x: it.x, y: it.y + (TC.aimPts.shell || [0.25])[0], z: it.z };
          front = yawOf(W.spawn.x - it.x, W.spawn.z - it.z);
        } else if (kind === 'reason') {
          const it = typeof n === 'string' ? (W.reasons || []).find((q) => q.id === n) : (W.reasons || []).filter((q) => q.x != null)[n | 0];
          if (!it || it.x == null) return null;
          pt = { x: it.x, y: it.kind === 'tally' ? it.y : it.y + 0.3, z: it.z };
          front = it.rot || 0;   // the night-lights face the path, the tally out from the door
        } else if (kind === 'secret') {
          const it = (W.secrets || [])[n | 0];
          if (!it) return null;
          pt = { x: it.x, y: it.y + (TC.aimPts.secret || [0.25])[0], z: it.z };
          front = it.rot;   // out from the landmark
        } else {
          const its = W.interact.filter((it) => it.kind === kind && !(it.kind === 'chest' && game.S.chests[it.chest.id])).sort((a, b) => len2(a.x - W.spawn.x, a.z - W.spawn.z) - len2(b.x - W.spawn.x, b.z - W.spawn.z));
          const it = its[n | 0];
          if (!it) return null;
          pt = { x: it.x, y: it.y + (TC.aimPts[kind] || [0.8])[0], z: it.z };
          if (kind === 'sign' && it.prop) front = it.prop.rot;
          else if (kind === 'chest') front = it.chest.rot;   // chests open from the front (the lid hinges at the back)
          else if (it.front != null) front = it.front;
          else if (kind === 'door') { const h = W.houses.concat(W.shop ? [W.shop] : []).sort((a, b) => len2(a.x - it.x, a.z - it.z) - len2(b.x - it.x, b.z - it.z))[0]; front = h ? yawOf(it.x - h.x, it.z - h.z) : yawOf(W.spawn.x - it.x, W.spawn.z - it.z); }
          else front = yawOf(W.spawn.x - it.x, W.spawn.z - it.z);
        }
        const dist = o.dist ?? STAND[kind] ?? 1.3;
        for (let k = 0; k < 24; k++) {
          const a = front + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (TAU / 24);
          const x = pt.x + Math.sin(a) * dist, z = pt.z + Math.cos(a) * dist;
          if (!standable(W, x, z)) continue;
          const yaw = yawOf(pt.x - x, pt.z - z);
          G.debug.teleport(x, z, yaw, 0);
          G.debug.aimAt(pt.x, pt.y, pt.z);
          return { x: r4(x), z: r4(z), kind, point: [r4(pt.x), r4(pt.y), r4(pt.z)] };
        }
        return null;
      },
      /** named poses for screenshots/tests: { x, z, yaw, pitch } */
      pose(name) {
        const W = game.world, P = { spawn: [W.spawn.x, W.spawn.z, Math.PI, 0], 'plaza-N': [W.spawn.x, W.spawn.z, Math.PI, 0.05], 'plaza-S': [W.spawn.x, W.spawn.z, 0, 0], tree: [W.spawn.x, W.spawn.z + 4, Math.PI, 0.35] };
        for (const l of perfLocations(W)) if (!P[l.name]) P[l.name] = [l.x, l.z, l.yaw ?? Math.PI, 0];
        const q = P[name];
        if (!q) return Object.keys(P);
        G.debug.teleport(q[0], q[1], q[2], q[3]);
        return { x: q[0], z: q[1], yaw: q[2], pitch: q[3] };
      },
      info() {
        const pl = game.player, v = view, c = game.camera.position;
        return { pos: pl.pos.toArray().map((x) => +x.toFixed(2)), region: game.regions[game.curRegion] && game.regions[game.curRegion].id, calls: game.renderer.info.render.calls, tris: game.renderer.info.render.triangles, fps: Math.round(game.fps || 0), enemies: game.enemies.length, unreachable: game.world.unreachable.length, hitStopT: +game.clock.hitStopT.toFixed(4), alpha: +game.clock.alpha.toFixed(3), fight: game.fight ? game.fight.phase : null, modal: game.modal,
          view: v.mode, yaw: r4(v.yaw), pitch: r4(v.pitch), facing: r4(pl.facing), fovH: +v.fovH.toFixed(2), fovV: +v.fovV.toFixed(2), eye: v.eye.toArray().map(r4), camPos: [r4(c.x), r4(c.y), r4(c.z)], armLen: +v.armLen.toFixed(3), shotW: +v.shotW.toFixed(3),
          pointerLocked: !!(game.lock && game.lock.locked), lockOn: v.lockTarget ? (v.lockTarget.id || v.lockTarget.type || true) : null, grounded: pl.grounded, vy: pl.vy, target: game.target ? game.target.label : null };
      },
      player() { const p = game.player; return { pos: p.pos.toArray().map(r4), vel: [r4(p.vel.x), r4(p.vel.y)], facing: r4(p.facing), state: p.state, grounded: p.grounded, vy: p.vy, attackT: r4(p.attackT), swingId: p.swingId, walkPhase: r4(p.walkPhase), hurtDir: { ...p.hurtDir }, blinkOff: p.blinkOff, mode: p.mode }; },
      /** feel §15 aliases. manual(on): the rAF loop runs no frames (it only redraws); step()/advance() run them */
      manual(on = true) { return G.debug.clock({ manual: on }); },
      inject(o = {}) {
        if (o.look) G.debug.lookDelta(o.look[0], o.look[1] || 0);
        for (const a of o.hold || []) input.debugHold(a);
        for (const a of o.release || []) input.debugRelease(a);
        for (const a of o.press || []) input.debugPress(a);
        if (o.pad) G.debug.pad(o.pad.rx ?? null, o.pad.ry ?? 0);
        if (o.touch) { input.touchLook.x += o.touch.lookDx || 0; input.touchLook.y += o.touch.lookDy || 0; }
        return o.frames ? G.debug.advance(o.frames) : null;
      },
      /** world() → the World; world.rebuild(o) (S-019) disposes the terrain, water and Scenery and builds them again from
       *  the same World (no regeneration), then game.setWorld rebuilds the core's world-bound state and (o.modules, the
       *  default; S-020) every module's onWorld → { geometries, textures, ms } (renderer.info.memory after the warm-up) */
      world: Object.assign(() => game.world, { rebuild: (o = {}) => rebuildWorldView(game, o) }),
      /** realm(id, spawn) (S-021): the realm swap to realm `id` at spawn `spawn` (its arrive by default; hidden realms
       *  included) → Promise of game.realms.last ({ id, prev, ms, genMs, buildMs }) once Pip is there and the fade is in,
       *  or { ok: false, why } when the swap cannot start. Under the manual clock it runs the frames the fades need */
      async realm(id, spawn = null) {
        let done = false;
        const p = game.realms.enter(id, spawn, 'debug').finally(() => { done = true; });
        if (game.clock.manual) {
          await Promise.resolve();
          // only count ticked fade frames against the cap (waiting on rAF/assets during `hold` yields at 16 ms so it
          // neither starves rAF on slow software WebGL nor exhausts the loop before fadeIn starts)
          const t0 = performance.now();
          for (let frames = 0; !done && frames < 2000 && performance.now() - t0 < 600_000;) {
            if (game.trans && game.trans.phase !== 'hold') { game.runFrame(1 / 60, true, false); frames++; }
            else await new Promise((r) => setTimeout(r, 16));
          }
        }
        const r = await p;
        return r.ok ? game.realms.last : r;
      },
      game: () => game,
      /** clock control: { manual, redraw, timeScale } → clock state (manual holds the whole rAF frame, not just the steps;
       *  redraw: false also stops its redraw, so only the frames a test runs with draw = true reach the GPU) */
      clock(o = {}) { const c = game.clock; if ('manual' in o) c.manual = !!o.manual; if ('redraw' in o) c.redraw = !!o.redraw; if (o.timeScale != null) c.timeScale = Math.max(0, +o.timeScale || 0); return c.info(); },
      /** one input/frame pass (injected look and presses apply), then n fixed steps (frozen ticks while a hit-stop
       *  runs) + one render, synchronously; use with clock({ manual: true }) */
      step(n = 1) {
        n = Math.max(0, n | 0);
        const fdt = Math.min(game.clock.MAX_DT, Math.max(1, n) * STEP);
        input.update(fdt); game.frame(fdt, fdt);
        const r = game.clock.advance(n);
        return { ...r, pos: game.player.pos.toArray().map((v) => +v.toFixed(4)) };
      },
      /** n whole rAF-equivalent frames of `dt` (number or array) through the real loop body (snap → input → frame →
       *  steps → render), even with the manual clock; returns one record per frame. { render: false } skips the GPU
       *  draw of all but the last frame (hundreds of synchronous draws stall the page's rAF until the GPU catches up) */
      advance(n = 1, dt = STEP, o = {}) {
        const out = [];
        for (let i = 0; i < n; i++) {
          const d = Array.isArray(dt) ? dt[i % dt.length] : dt;
          game.runFrame(d, true, o.render !== false || i === n - 1);
          const c = game.clock, e = view.eye, p = game.camera.position;
          out.push({ steps: c.steps, alpha: r4(c.alpha), hitStopT: r4(c.hitStopT), eye: [r4(e.x), r4(e.y), r4(e.z)], cam: [r4(p.x), r4(p.y), r4(p.z)], yaw: +view.yaw.toFixed(6), pitch: +view.pitch.toFixed(6), fovV: +view.fovV.toFixed(3), blend: +view.blend.toFixed(3), shotW: +view.shotW.toFixed(3), body: view.bodyVisible, facing: +game.player.facing.toFixed(6), pState: game.player.state });
        }
        return out;
      },
      // ---- view / look (arch §13; feel §15 names are aliases)
      setView(mode, o = {}) { view.setMode(mode, { instant: o.instant !== false }); game.settings.set('view', view.mode); return view.mode; },
      view(mode, o) { return mode ? G.debug.setView(mode, o) : view.mode; },
      look(yaw, pitch = 0) { return view.setLook(yaw, pitch); },
      /** mouse counts through the real path (outlier filter, sensitivity, invert); split into ≤ 250-count events unless single */
      lookDelta(dx, dy = 0, o = {}) {
        if (o.single) return input.addMouse(dx, dy);
        const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 250));
        for (let i = 0; i < n; i++) input.addMouse(dx / n, dy / n);
        return true;
      },
      lookAt(x, y, z) { return view.lookAtPoint(x, y, z); },
      /** set the current mode's horizontal FOV setting (16:9 degrees); returns the live values */
      fov(h) { if (h != null) game.settings.set(view.mode === 'tp' ? 'fovTP' : 'fovFP', h); return { h: +view.fovH.toFixed(3), v: +view.fovV.toFixed(3), px: +view.px.toFixed(2), setting: game.settings.get(view.mode === 'tp' ? 'fovTP' : 'fovFP') }; },
      press(a, ms = 80) { input.debugPress(a, ms); return a; },
      hold(a, ms = 0) { input.debugHold(a, ms); return a; },
      release(a) { input.debugRelease(a); return a || null; },
      move(x, y, ms = 0) { input.debugAxis = x || y ? { x, y } : null; if (ms > 0) setTimeout(() => { input.debugAxis = null; }, ms); return input.debugAxis; },
      /** raw right-stick override { rx, ry } (null clears) */
      pad(rx, ry) { input.debugStick = rx == null ? null : { rx, ry }; return input.debugStick; },
      /** seeds Math.random (mulberry32) for deterministic AI in tests; seed(null) restores it */
      seed(n) { Math.random = n == null ? _rand : mulberry32(n >>> 0); return n ?? null; },
      cam() { return { ...view.info(), lock: game.lock ? game.lock.info() : null, device: input.lastDevice }; },
      lock() { return game.lock ? game.lock.info() : { supported: false }; },
      /** last n events: payload fields flattened in, but n / type / t (sim time) always win; the whole payload is also under data */
      events(n = 64) { return game.events.log.slice(-n).map((r) => { const d = flat(r.payload); return { ...d, n: r.n, type: r.type, t: +r.t.toFixed(4), data: d }; }); },
      clearEvents() { game.events.clearLog(); },
      settings(patch) { if (patch) for (const k in patch) game.settings.set(k, patch[k]); return game.settings.all(); },
      /** feel §15 alias: trauma shake (legacy 0.15..1.2 scale) */
      shake(a = 0.5, src = null) { view.shake(a, src); return view.shk.trauma; },
      /** start a cinematic: 'place' (pedestal; gives one seed if none is carried), 'ending', 'bossIntro' (id: woods |
       *  peaks | shores, else the nearest unbeaten boss; Pip is put just inside the ring and the next step starts it),
       *  'itemGet' (feel alias: a heart-container presentation) → true when started */
      cutscene(name, id = null) {
        const W = game.world, S = game.S;
        if (game.state !== 'play') return false;
        if (name === 'place') {
          if (!SEED_ORDER.some((k) => S.seeds[k] === 1)) {
            const k = SEED_ORDER.find((q) => S.seeds[q] !== 2);
            if (!k) return false;
            // the seed's boss counts as beaten: it leaves the island like giveSeeds' (an awake boss left in game.bosses
            // would keep running its AI with no fight)
            if (game.fight && game.fight.id === k) game.endFight(true);
            if (game.bosses[k]) { game.bosses[k].remove(); delete game.bosses[k]; }
            S.seeds[k] = 1; S.bosses[k] = true;
          }
          G.debug.teleport(W.pedestal.x, W.pedestal.z + 2.2, Math.PI, -0.2);
          game.usePedestal(); return !!game.cutscene;
        }
        if (name === 'ending') { game.startEnding(); return true; }
        if (name === 'itemGet') { game.itemGet(heartContainerBuilt(), 'heart_container', ['A debug Heart Container!']); return true; }
        if (name === 'bossIntro') {
          const bid = game.debugToBoss(id);
          if (!bid) return false;
          const a = W.arenas[bid], d = a.r - 3.2, x = a.x + Math.sin(a.entAng) * d, z = a.z + Math.cos(a.entAng) * d;
          G.debug.teleport(x, z, yawOf(a.x - x, a.z - z), game.defaultPitch());
          return true;
        }
        return false;
      },
      /** hide / show every HUD element (golden screenshots); the dialogue box and menus stay */
      hud(on = true) {
        const ui = game.ui;
        for (const e of [ui.hud, ui.promptEl, ui.crossEl, ui.floatRoot, ui.toastEl, ui.banner, ui.bossbar, ui.bosscard, ui.debugEl, ui.veilEl, input.touchRoot]) if (e) e.style.visibility = on ? '' : 'hidden';
        game.hudOff = !on;
        return !!on;
      },
      /** TP spring arm as a pure query at (x, z) with look (yaw, pitch): a scratch rig settles for 30 frames →
       *  { cam: [x, y, z], armLen, hit (anything shortened it), collide (a collider did) } */
      armProbe(x, z, yaw, pitch = (TV.tpPitch * Math.PI) / 180) {
        const W = game.world, rig = new RigTP(), feet = { x, y: W.ground(x, z), z }, side = view.shoulderSide();
        const back = dir3(yaw, pitch, _d).clone().multiplyScalar(-1), right = rightXZ(yaw);
        const tanHalf = Math.tan((vFovFor(game.settings.get('fovTP'), game.camera.aspect) * Math.PI) / 360);
        rig.boom = view.tp.boom; rig.snap(feet, side);
        let c = null;
        for (let i = 0; i < 30; i++) c = rig.update(feet, back, right, STEP, W, side, tanHalf);
        return { cam: [r4(c.x), r4(c.y), r4(c.z)], armLen: r4(rig.arm), hit: rig.hit, collide: rig.collide };
      },
      /** frame cost over ms of real frames (async): rAF fps, CPU frame ms (game.frameMs), GPU ms per pass from the timer
       *  query when available (main = shadow + world pass; vm = viewmodel pass), draw calls / triangles of the whole
       *  frame (all passes), DPR, the time of day it was sampled at (hours; counts depend on it: pin it with setTime +
       *  freezeTime) → { fps, cpuMs: {p50, p90}, gpuMain: {p50, p90, n} | null, gpuVm, calls, tris, dpr, tod } */
      async perf(o = {}) {
        const ms = o.ms ?? 2000, r = game.renderer;
        const gt = (game.gpuT = new GpuTimer(r.getContext()));
        const smp = game.perfSampler || (game.perfSampler = game.addModule({ name: 'debug-perf', active: null, afterRender(rr) { const a = this.active; if (!a) return; if (game.gpuT) game.gpuT.poll(); a.calls.push(rr.info.render.calls); a.tris.push(rr.info.render.triangles); a.cpu.push(game.frameMs || 0); } }));
        const rec = (smp.active = { calls: [], tris: [], cpu: [] });
        const raf = () => new Promise((res) => requestAnimationFrame(res));
        const t0 = performance.now();
        let n = 0;
        while (performance.now() - t0 < ms) { await raf(); n++; }
        const el = performance.now() - t0;
        smp.active = null;
        for (let i = 0; i < 8 && gt.pending.length; i++) { await raf(); gt.poll(); }
        game.gpuT = null; gt.dispose();
        const med = (a) => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0);
        return {
          fps: +((n * 1000) / el).toFixed(1), frames: n, cpuMs: pct(rec.cpu), gpuMain: pct(gt.samples.main), gpuVm: pct(gt.samples.vm), gpuTimer: gt.ok, gpuDropped: gt.dropped,
          calls: med(rec.calls), tris: med(rec.tris), dpr: r.getPixelRatio(), size: [r.domElement.width, r.domElement.height], view: view.mode,
          tod: game.S ? +(game.S.tod * 24).toFixed(2) : null,
        };
      },
      /** in-page test suites (js/debug/tests.js, loaded on first use, only with ?debug=1): run(name | 'all') → Promise of
       *  { suite, pass, fail, ms, results: [{ name, pass, msg, data }] }; list() → [{ name, desc, tests, heavy, names }] */
      test: {
        async run(name = 'all', o = {}) {
          if (!G.debugAllowed) return { suite: name, pass: 0, fail: 1, results: [{ name: 'load', pass: false, msg: 'in-page tests need ?debug=1' }] };
          const T = await import('./tests.js');
          return T.run(name, o);
        },
        async list() { if (!G.debugAllowed) return []; const T = await import('./tests.js'); return T.list(); },
      },
      /** store a save object and Continue it (migrate + normalize; an older one leaves its backup), from the title or in
       *  play → the loaded S.v */
      loadSave(obj) { game.resetEntities(); store.set(SAVE_KEY, obj); game.continueGame(); return game.S.v; },
      /** the story flags (S.flags, save v7): get(k) → value or undefined; set(k, v) → the new value, false for a key that
       *  fails FLAG_KEY or a value that is not true / a finite number; v === null deletes the key (debug only: no game
       *  effect clears a flag); all() → a copy of the map */
      flags: {
        get(k) { const F = game.S && game.S.flags; return F && Object.hasOwn(F, k) ? F[k] : undefined; },
        set(k, v) {
          const F = game.S && game.S.flags;
          if (!F || typeof k !== 'string' || !FLAG_KEY.test(k)) return false;
          if (v === null) { delete F[k]; return undefined; }
          if (v !== true && !(typeof v === 'number' && Number.isFinite(v))) return false;
          F[k] = v;
          return v;
        },
        all() { return { ...((game.S && game.S.flags) || {}) }; },
      },
      /** a line from the text tables (S-032a): t(id, vars) → the text with vars filled in, or the id when it is missing */
      text(id, vars) { return t(id, vars); },
      /** Ask the Tree (S-038b): js/hints.js askHint for quest questId at level 1 (the nudge) or 2 (the answer), with the
       *  journal's context → { voice, pre, text, id, level, target, source }; it changes nothing */
      hint(questId, level = 1) { return askHint(game.S, askCtx(game.S, game.world, questId, level)); },
      /** the dialogue tables (S-032b): pick(npcId) → the entry ids js/dialogue.js picks for the current save and place,
       *  { main, pre, post, lines } (main null and lines [] when no entry holds); fallbacks() → how many Talks this page
       *  by an NPC with `talk` found no entry and fell back to its lines(S) (S-033b: 0 in normal play) */
      dialogue: {
        pick(npcId) {
          const p = game.S ? pickDialogue(npcId, game.S, game.talkCtx()) : null, id = (e) => (e ? e.id : null);
          return p ? { main: id(p.main), pre: id(p.pre), post: id(p.post), lines: p.lines.slice() } : { main: null, pre: null, post: null, lines: [] };
        },
        fallbacks() { return game.dlgFallbacks || 0; },
      },
      /** the home sky (S-011b): moteLight(true | false) forces Mote's light on the sky isle on / off, null hands it back to
       *  the rule (sky-home.js moteLightOn), no argument reads it → { force, on, alpha, t, x, y }. The horizon (S-064): cards()
       *  → [{ key, az, w, haze, windows: [alpha, ...] }] as drawn; win(key, t) gives an isle's windows a light of 0..1 (× the
       *  night), as a scene does, null hands them back to the save's rule */
      sky: {
        moteLight(v) { const M = game.sky.mote; if (v !== undefined) M.force = v === null ? null : !!v; return { ...M }; },
        cards() {
          const P = game.sky.sprites, { a0, a1, a3 } = P.mesh.geometry.attributes, r = (v) => +v.toFixed(4);
          return P.cards.map((q) => ({ key: q.card.key, az: r(a0.getX(q.i * 4)), w: r(a1.getX(q.i * 4)), haze: r(a1.getW(q.i * 4)), windows: q.win.map((i) => r(a3.getX(i * 4))) }));
        },
        win(key, t) { return { ...game.sky.setWin(key, t) }; },
      },
      /** the day counter S.flags['clock.day'] (S-011b; +1 at each 05:00 of the running clock, setTime jumps do not
       *  count): day(n) sets it (a whole number ≥ 0) → the day; day() reads it */
      day(n) {
        if (n !== undefined && game.S && game.S.flags) game.S.flags[DAY_FLAG] = Math.max(0, Math.floor(+n || 0));
        return dayIndex(game.S);
      },
      /** scenes (S-034): skip() calls game.skipScene (registered by a cutscene that can be skipped) → true, else false;
       *  play(id) queues scene id (it starts once the world is calm) and replay(id) plays it from the journal, changing
       *  nothing → true when started or queued; queue() → the waiting scenes [{ id, replay, force }]; current() → the
       *  running scene { id, replay, step (steps run), steps } or null */
      scene: {
        skip() { if (typeof game.skipScene !== 'function') return false; game.skipScene(); return true; },
        play(id) { return game.playScene(id); },
        replay(id) { return game.replayScene(id); },
        queue() { return (game.sceneQueue || []).map((q) => ({ id: q.id, replay: q.replay, force: q.force })); },
        current() { const c = game.cutscene; return c && c.type === 'scene' ? { id: c.id, replay: c.run.replay, step: c.run.i, steps: c.run.steps.length } : null; },
      },
    };
    /** perf.views(realmId, o) (S-022): the per-view draw calls / triangles of a realm in both cameras (perfViews above) */
    G.debug.perf.views = (id, o) => perfViews(game, id, o);
    /** actors.spawn(type, x, z, o) (S-041, systems.md#test-harness): an enemy at world (x, z) (none given: 4 m ahead of the
     *  view), beside the relative G.debug.spawn → the Enemy (spawnAt above) or null. module wp5-actors adds the rest of
     *  G.debug.actors */
    registerDebug('actors', {
      spawn(type, x = null, z = null, o = {}) {
        const p = game.player.pos;
        if (x == null || z == null) { x = p.x + Math.sin(view.yaw) * 4; z = p.z + Math.cos(view.yaw) * 4; }
        return spawnAt(game, type, x, z, o);
      },
    });
    /** testSpecies (S-041): with ?debug=1 only, the debug test species (js/ai/test-species.js) are put into ENEMY →
     *  Promise of their ids; a player build never loads them */
    if (G.debugAllowed) G.debug.testSpecies = import('../ai/test-species.js').then((m) => m.installTestSpecies());
    this.gpuT = null;
  },
  registerDebug(ns, obj) { return registerDebug(ns, obj); },
  debugToBoss(want = null) {
    const pl = this.player;
    let best = null, bd = Infinity;
    for (const id of SEED_ORDER) {
      if (this.S.bosses[id] || (want && id !== want)) continue;
      const a = this.world.arenas[id];
      const d = len2(a.x - pl.pos.x, a.z - pl.pos.z);
      if (d < bd) { bd = d; best = a; }
    }
    if (!best) { this.ui.toast('All bosses beaten!'); return null; }
    G.debug.teleport(best.outside.x, best.outside.z);
    const yaw = Math.atan2(best.x - best.outside.x, best.z - best.outside.z);
    this.player.turnTo(yaw);
    this.view.setLook(yaw, this.defaultPitch());
    this.view.snap();
    return best.id;
  },
  debugKeys(input) {
    if (!G.debugAllowed) return;     // a player build (no ?debug=1): ` and the cheat keys are ordinary keys that do nothing
    if (input.keyPressed('Backquote')) { G.debugOn = !G.debugOn; if (!G.debugOn) { this.ui.setDebug(null); this.setGizmos(false); } }
    if (!G.debugOn || this.state !== 'play' || !this.playing) return;
    const tp = { Digit1: 'village', Digit2: 'woods', Digit3: 'peaks', Digit4: 'shores', Digit5: 'meadow' };
    for (const k in tp) if (input.keyPressed(k)) {
      const id = tp[k];
      const W = this.world;
      let p = W.spawn;
      if (id !== 'village') { const pts = W.paths[id]; p = pts[Math.round(pts.length * (id === 'meadow' ? 0.85 : 0.55))]; }
      G.debug.teleport(p.x, p.z);
      this.ui.toast('Teleport: ' + id);
    }
    if (input.keyPressed('KeyG')) { this.S.coins += 100; this.ui.toast('+100 gems (debug)'); }
    if (input.keyPressed('KeyH')) { this.S.hp = this.S.maxHp; this.ui.toast('Healed (debug)'); }
    if (input.keyPressed('KeyB')) this.debugToBoss();
    if (input.keyPressed('KeyN')) { this.S.tod = (this.S.tod + 0.125) % 1; this.ui.toast('Time ' + (this.S.tod * 24).toFixed(1) + 'h'); }
    if (input.keyPressed('KeyC')) this.setGizmos(!this.gizmosOn);
  },
  setGizmos(on) {
    this.gizmosOn = on;
    if (this.debugGizmo) { this.scene.remove(this.debugGizmo); this.debugGizmo.geometry.dispose(); this.debugGizmo = null; }
  },
  rebuildGizmos() {
    if (this.debugGizmo) { this.scene.remove(this.debugGizmo); this.debugGizmo.geometry.dispose(); }
    const pl = this.player.pos;
    const pts = [];
    const circle = (x, z, r, y) => { const n = 16; for (let i = 0; i < n; i++) { const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU; pts.push(x + Math.sin(a0) * r, y, z + Math.cos(a0) * r, x + Math.sin(a1) * r, y, z + Math.cos(a1) * r); } };
    const list = [];
    this.world.nearColliders(pl.x, pl.z, 22, list);
    for (const c of list) circle(c.x, c.z, c.r, this.world.ground(c.x, c.z) + 0.15);
    for (const id in this.world.arenas) { const a = this.world.arenas[id]; if (len2(a.x - pl.x, a.z - pl.z) < 60) circle(a.x, a.z, a.r, a.h + 0.2); }
    circle(pl.x, pl.z, this.player.r, pl.y + 0.15);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.debugGizmo = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xff2060, depthTest: false }));
    this.debugGizmo.renderOrder = 99;
    this.scene.add(this.debugGizmo);
  },
  updateDebug(dt) {
    if (!G.debugOn) return;
    if (this.gizmosOn) { this._gzT = (this._gzT || 0) - dt; if (this._gzT <= 0) { this._gzT = 0.4; this.rebuildGizmos(); } }
    const info = this.renderer.info;
    const pl = this.player.pos;
    const R = this.regions[this.curRegion];
    this.ui.setDebug([
      `FPS ${Math.round(this.fps || 0)}  frame ${(this.frameMs || 0).toFixed(1)}ms  calls ${info.render.calls}  tris ${(info.render.triangles / 1000).toFixed(0)}k  geo ${info.memory.geometries} tex ${info.memory.textures}  long ${this.clock.longFrames}`,
      `${R ? R.name : '-'}  pos ${pl.x.toFixed(1)}, ${pl.y.toFixed(1)}, ${pl.z.toFixed(1)}  slope ${this.world.slopeAt(pl.x, pl.z).toFixed(2)}  tod ${(this.S.tod * 24).toFixed(1)}h`,
      `view ${this.view.mode}${this.view.blend > 0 && this.view.blend < 1 ? '~' : ''}  yaw ${(this.view.yaw * 57.2958).toFixed(1)}°  pitch ${(this.view.pitch * 57.2958).toFixed(1)}°  fov ${this.view.fovH.toFixed(0)}/${this.view.fovV.toFixed(0)}  arm ${this.view.armLen.toFixed(2)}  shot ${this.view.shotW.toFixed(2)}  lock ${this.lock ? (this.lock.locked ? 'on' : this.lock.supported ? 'off' : 'n/a') : '-'}  grounded ${this.player.grounded} vy ${this.player.vy.toFixed(1)}`,
      `enemies ${this.enemies.length}  proj ${this.projectiles.length}  pickups ${this.pickups.length}  particles ${this.fx.norm.list.length}+${this.fx.add.list.length}  unreachable ${this.world.unreachable.length}  carved ${this.world.carved}`,
      `keys: 1-5 teleport  G +100 gems  H heal  B boss  N +3h  C colliders  \` hide`,
    ].join('\n'));
  },
};
