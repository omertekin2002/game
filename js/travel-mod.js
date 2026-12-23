// Module travel (S-080; docs/roadmap/bible/systems.md#benches, #travel): Lamplighter benches and fast travel inside a land.
// The rules are js/travel.js; the seated card js/hud/bench-card.js; the map card's Travel button js/ui.js.
//  sit(b): Use on a bench (a W.interact record 'bench', made here from each of W.waystones). Under a short fade Pip is put on
//    the seat, looking the way the bench faces (third person: from in front of him, so he is seen sitting). His hearts fill,
//    the bench is marked and saved, EV.BENCH tells. Then the card opens (ui.menu 'bench': the world waits, as under any menu).
//  However that card closes, Pip gets up (beforeStep, stand) in front of the bench. this.seat = { b, front } from the sit to his being up;
//    a save meanwhile stores `front` (js/game.js saveData), so a Continue never starts inside a bench.
//  go(row): a row of travelMenu. One second of drifting leaves, and Pip stands at its spot; no realm swap (only a row of
//    another land's, after the main ending, is one). Refused as travelBlock says.
//  The bench's own model is S-082a's kit_bench. Until then a plain stone seat stands in for it (standIns), and only the
//    sandbox has benches.
//  G.debug.travel: list(), sit(id), stand(), go(id), state().
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sfx } from './core.js';
import { EV } from './events.js';
import { apply } from './cond.js';
import { t } from './text/index.js';
import { toonMat } from './toon.js';
import { Ease, angDiff, clamp, damp, lerp } from './util.js';
import { BENCH_FRONT, BENCH_TP_PITCH, benchFront, benchKey, benchLabel, benchNum, foundBenches, travelBlock, travelMenu, wakeKey } from './travel.js';
import { BenchCard } from './hud/bench-card.js';

/** fade (s): each half of the fade onto the seat; up (s): getting up; turn (s): third person coming round behind him; eye (m):
 *  the first-person eye sits this much lower; edge (m): Pip sits this far in front of the bench's middle; lift, back (m), lean
 *  (rad): his body on the seat; tpYaw (rad): third person looks back at him from this far off straight ahead */
export const SIT = { fade: 0.22, up: 0.35, turn: 0.7, eye: 0.3, edge: 0.3, lift: 0.17, back: 0.14, lean: -0.1, tpYaw: 0.6 };
/** half its length and depth, and its height (m; atlas-isles.md#kit-bench) */
const BENCH = { hx: 0.9, hz: 0.275, h: 1.35 };
/** the leaf-swirl fade, out and in (s) */
export const TRAVEL_T = 1.0;

export default {
  name: 'travel',
  attach(game) {
    this.game = game;
    game.travel = this;
    this.seat = null; this.going = null; this.turn = null; this.low = 0; this.stones = null;
    game.view.addPoseMod((M) => { M.eye.y -= SIT.eye * this.low; });
    game.view.addLookMod((L, view) => this.swing(L, view));
    this.card = game.ui.benchCard = new BenchCard(game.ui, (row) => this.go(row));
    if (game.registerDebug) {
      const at = (id) => (game.world.waystones || []).find((b) => b.id === id);
      game.registerDebug('travel', {
        list: () => (game.world.waystones || []).map((b) => ({ id: b.id, label: benchLabel(game.world, b), found: foundBenches(game.S, game.realms.id, game.world).includes(b), front: benchFront(game.world, b) })),
        sit: (id) => this.sit(at(id)),
        stand: () => { if (game.ui.menu === 'bench') game.ui.closeMenu(true); return this.stand(); },
        go: (id) => { const r = this.menu().find((q) => q.id === id); return !!r && this.go(r); },
        state: () => ({ seat: this.seat && this.seat.b.id, going: this.going && this.going.id, low: +this.low.toFixed(3), block: travelBlock(game) }),
      });
    }
    this.onWorld(game.world);
  },

  // ---------------------------------------------------------------- the world
  onWorld(W) {
    this.reset();
    if (this.stones) { this.stones.removeFromParent(); this.stones.geometry.dispose(); this.stones.material.dispose(); this.stones.dispose(); this.stones = null; }
    const list = (W && W.waystones) || [];
    if (!list.length) return;
    // (a World kept as the resident parent already has its records)
    for (const b of list) if (!W.interact.some((it) => it.bench === b)) W.addInteract('bench', b.x, b.z, { bench: b, r: 1.6, h: 1.5 });
    this.standIns(W, list.filter((b) => !b.prop));   // S-082a: a bench with its own prop needs none
  },
  /** a plain limestone seat with a back per bench: one instanced mesh, and the box kit_bench will have */
  standIns(W, list) {
    if (!list.length) return;
    const parts = [new THREE.BoxGeometry(1.8, 0.45, 0.55).translate(0, 0.225, 0), new THREE.BoxGeometry(1.8, 0.3, 0.13).translate(0, 0.6, -0.21),
      new THREE.CylinderGeometry(0.62, 0.62, 0.13, 16, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, 0.73, -0.21)];
    const geo = mergeGeometries(parts, false), m = (this.stones = new THREE.InstancedMesh(geo, toonMat({ color: 0xd9cdb4, vc: false }), list.length));
    for (const p of parts) p.dispose();
    list.forEach((b, i) => m.setMatrixAt(i, new THREE.Matrix4().makeRotationY(b.facing).setPosition(b.x, W.ground(b.x, b.z) - 0.03, b.z)));
    m.computeBoundingSphere();
    for (const b of list) {
      const y = W.ground(b.x, b.z), r = Math.hypot(BENCH.hx, BENCH.hz);
      if (!W.colliders.some((c) => c.kind === 'bench' && c.id === b.id)) W.addDynamicCollider({ kind: 'bench', id: b.id, shape: 'obb', x: b.x, z: b.z, hx: BENCH.hx, hz: BENCH.hz, rot: b.facing, r, y0: y - 0.1, y1: y + BENCH.h, camTop: y + BENCH.h, rEye: r, fixed: true });
    }
    m.name = 'benches'; m.castShadow = m.receiveShadow = true;
    m.userData.warm = true;
    this.game.scene.add(m);
    this.game._sceneDirty = true;
  },
  /** nobody sits and nobody travels (a new world, a new session, the title) */
  reset() {
    this.seat = this.going = this.turn = null; this.low = 0;
    if (this.game.ui.menu === 'bench') this.game.ui.closeMenu(true);
    if (this.game.player.state === 'sit') { this.game.player.state = 'normal'; this.game.player.glide = null; }
    this.game.player.swordPivot.visible = true;
    this.game.ui.setLeaves(false);
  },
  onSession() { this.reset(); },
  onTitle() { this.reset(); },

  // ---------------------------------------------------------------- the bench
  ready() { const g = this.game, pl = g.player; return g.playing && !this.seat && !this.going && !g.fight && !pl.frozen && pl.grounded && pl.state === 'normal'; },
  /** the world runs on under a fade: has Pip kept his last heart, and is he still here? */
  awake(W) { const g = this.game; return g.world === W && g.state === 'play' && g.player.state !== 'dizzy' && g.S.hp > 0; },
  menu() { const g = this.game; return travelMenu(g.S, g.realms.id, g.world); },
  sit(b) {
    const g = this.game, W = g.world, pl = g.player;
    if (!b || !this.ready()) return false;
    g.events.emit(EV.INTERACT, { kind: 'bench', target: b });
    g.clearPresses(); g.releaseLock();
    g.fadeOutIn(SIT.fade, () => {
      if (!this.awake(W)) return;
      this.seat = { b, front: benchFront(W, b), up: false };
      this.low = 1;
      pl.sit(b.x + Math.sin(b.facing) * SIT.edge, b.z + Math.cos(b.facing) * SIT.edge, b.facing);
      this.look(b.facing + (g.view.mode === 'tp' ? Math.PI - SIT.tpYaw : 0));
      this.rest(b);
    }, () => { if (this.seat) this.card.open(b, this.menu(), travelBlock(g)); });
    return true;
  },
  look(yaw) { const g = this.game; g.view.setLook(yaw, g.defaultPitch()); g.view.snap(); g.clock.resetPhase(); },
  /** the bench Pip stands right in front of, his back to it (where every trip, every get-up and a dizzy wake leave him), or null */
  behind() {
    const W = this.game.world, p = this.game.player.pos;
    return (!this.seat && ((W && W.waystones) || []).find((b) => Math.hypot(p.x - b.x - Math.sin(b.facing) * BENCH_FRONT, p.z - b.z - Math.cos(b.facing) * BENCH_FRONT) < 0.6)) || null;
  },
  /** full hearts (the potions stay as they are), the bench marked, this land's wake spot, and the save */
  rest(b) {
    const g = this.game, S = g.S, realm = g.realms.id, first = apply(S, 'travel:' + benchKey(realm, benchNum(b.id)), g.talkCtx()).length > 0;
    S.hp = S.maxHp;
    if (realm !== 'home') S.flags[wakeKey(realm)] = benchNum(b.id);
    g.save(true);
    g.ui.updateHud(S);
    sfx(first ? 'sparkle' : 'heart');
    if (first) g.ui.toast('✿ ' + t('ui.travel.found', { name: b.name }));
    g.events.emit(EV.BENCH, { id: b.id, realm, first });
  },
  /** up from the bench: a short step to the spot in front of it */
  stand() {
    const s = this.seat;
    if (!s || s.up) return false;
    s.up = true;
    const v = this.game.view;
    this.game.player.rise(s.front.x, s.front.z, SIT.up);
    if (v.mode === 'tp') this.turn = { t: 0, yaw: v.yaw, pitch: v.pitch, to: s.b.facing };
    return true;
  },
  /** third person, as he gets up: from in front of him round to behind, looking down first so the camera passes over the bench.
   *  The player's own look ends it */
  swing(L, v) {
    const q = this.turn;
    if (!q) return;
    if (L.mouse > 2 || L.touch > 2 || L.pad > 0.3 || v.mode !== 'tp') { this.turn = null; return; }
    q.t += L.dt;
    const k = (sec) => Ease.inOutSine(clamp(q.t / sec, 0, 1));
    L.dyaw = angDiff(v.yaw, q.yaw + angDiff(q.yaw, q.to) * k(SIT.turn));
    L.dpitch = lerp(q.pitch, BENCH_TP_PITCH, k(SIT.turn / 2)) - v.pitch;
    if (q.t >= SIT.turn) this.turn = null;
  },
  /** each step (none run while the card is open): no card, no fade and no trip, so whatever closed the card, up he gets */
  beforeStep() {
    if (!this.seat) return;
    if (this.game.player.state !== 'sit') this.seat = null;   // he is up, or something else has him now
    else if (!this.game.trans && !this.going) this.stand();
  },

  // ---------------------------------------------------------------- fast travel
  /** take Pip to row (travelMenu) → did he go? */
  go(row) {
    const g = this.game, W = g.world, pl = g.player;
    if (this.going || travelBlock(g)) return false;
    this.going = row;
    g.ui.closeMenu(true);                 // the bench's card or the map
    g.clearPresses(); g.releaseLock();
    sfx('whoosh');
    if (row.realm) { g.realms.enter(row.realm, row.spawn, 'bench').then((r) => { if (!r.ok) this.going = null; }); return true; }
    g.ui.setLeaves(true);
    g.fadeOutIn(TRAVEL_T / 2, () => {
      if (!this.awake(W)) return;
      this.seat = null; this.low = 0;
      pl.place(row.x, row.z, row.facing);
      this.look(row.facing);
      g.realms.sinceArrive = 0;           // a walk-in portal beside the spot waits, as on any arrival
      g.save(true);
    }, () => { this.going = null; g.ui.setLeaves(false); });
    return true;
  },

  // ---------------------------------------------------------------- what it looks like
  beforeCamera(alpha, dt) {
    const pl = this.game.player, was = this.low, sat = !!this.seat && !this.seat.up;
    this.low = sat ? 1 : damp(was, 0, 9, dt);
    if (this.low < 0.004) this.low = 0;
    if (!this.low) { if (was) pl.swordPivot.visible = true; return; }
    // on the seat: his legs in front of it, leaning back, hands in his lap
    const k = this.low;
    pl.inner.position.y += SIT.lift * k; pl.inner.position.z -= SIT.back * k;
    pl.inner.rotation.x += SIT.lean * k;
    pl.arm.rotation.x += (-0.75 - pl.arm.rotation.x) * k;
    pl.swordPivot.visible = k < 0.5;
    if (pl.rig) { pl.rig.legL.rotation.x = pl.rig.legR.rotation.x = -1.35 * k; pl.rig.armL.rotation.x = -0.75 * k; }
  },
};
