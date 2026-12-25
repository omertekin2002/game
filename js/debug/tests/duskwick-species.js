// S-089: the in-page tests of Duskwick's two creatures, the Sizzle Beetle and the Coco Clonk (js/realms/duskwick/enemies.js,
// js/ai/charger.js, js/ai/lobber.js; docs/roadmap/bible/creatures.md#enemy-sizzle-beetle). duskwickSpecies(arrive) → the
// test list: `arrive(t)` puts Pip on open, level ground with no enemies and no spawns and resolves to where he stands,
// [x, z, yaw], with 14 m free ahead of him. The `species` suite runs them in the sandbox; the land's own suite can run the same
// list in Duskwick.
import { EV } from '../../events.js';
import { CFG, DARK_SPAWNS, ENEMY, REALM_SPAWNS } from '../../data.js';
import { combat as TC } from '../../tune.js';
import { yawOf } from '../../util.js';
import { darkAt } from '../../dark.js';
import { nearTown } from '../../ai/burrower.js';
import { chargeRun, laneWidth } from '../../ai/charger.js';
import { leadRun, rec, stubHurt } from './wp5.js';

const TWO = ['sizzle_beetle', 'coco_clonk'];
const len = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** what the HUD shows over e: null, 'pips', or 'Now!' with them */
function shows(game, e) {
  const P = game.ui.fx.pips.find((p) => p.on && p.who === e), n = P && P.in.querySelector('.now');
  return !P ? null : n.offsetHeight > 6 && n.textContent === 'Now!' ? 'Now!' : 'pips';
}
/** run frames until pred() (at most n) → the frames run, or -1 */
function until(t, pred, n) { for (let i = 1; i <= n; i++) { t.frames(1); if (pred()) return i; } return -1; }
/** solid round props for one test → { add(kind, x, z, r) → the collider, off() } */
function solids(W) {
  const L = [];
  return {
    add(kind, x, z, r) { const c = W.addDynamicCollider({ x, z, r, kind, decl: { h: 2 } }); L.push(c); return c; },
    off() { for (const c of L) { c.active = false; W.colliders.splice(W.colliders.indexOf(c), 1); } W.rehash(); },
  };
}
/** Pip on foot by a rule: think(it) sets this step's walk { mx, mz, ml } → stop() */
function drive(game, think) {
  const mod = game.addModule({ name: 's089-bot', intent(it) { it.mx = it.mz = it.ml = 0; think(it); } });
  return () => game.modules.splice(game.modules.indexOf(mod), 1);
}
const toward = (it, dx, dz) => { const l = Math.hypot(dx, dz); if (l > 1e-3) { it.mx = dx / l; it.mz = dz / l; it.ml = 1; } };

/** the careful bot with the starter sword: it waits for the first tell, gets out of the lane or off the circle, then goes in
 *  → { s: seconds to the poof, dead, tells: attacks it read, hurts } */
function careful(t, type, at, max) {
  const { game, D } = t, pl = game.player, H = stubHurt(game), S = game.S, had = S.swordLevel;
  t.clearEnemies(); t.resetPlayer(); D.teleport(at[0], at[1], at[2], 0);
  S.swordLevel = 1;
  const e = D.actors.spawn(type, at[0] + Math.sin(at[2]) * 6, at[1] + Math.cos(at[2]) * 6, { face: true });
  let tells = 0;
  const charger = type === 'sizzle_beetle';
  const off = game.events.on(EV.TELEGRAPH, (p) => { if (p.source === e && !p.announce) tells++; });
  const stop = drive(game, (it) => {
    const dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z, d = Math.hypot(dx, dz), L = e.lane && e.lane.active ? e.lane : null;
    if (L) {
      // which side of the lane's middle he is on: out by that side, until his whole body is clear
      const a = L.m.rotation.y, v = -dx * Math.cos(a) + dz * Math.sin(a), side = v >= 0 ? 1 : -1;
      if (Math.abs(v) < L.width / 2 + 0.25) { it.mx = Math.cos(a) * side; it.mz = -Math.sin(a) * side; it.ml = 1; }
      return;
    }
    // a coconut in the air: off its line (and so off its circle), whichever side is nearer
    const ball = game.projectiles.find((p) => p.alive && p.target);
    if (ball) {
      const l = Math.hypot(ball.vel.x, ball.vel.z) || 1, vx = ball.vel.x / l, vz = ball.vel.z / l, bx = pl.pos.x - ball.pos.x, bz = pl.pos.z - ball.pos.z, off = bx * vz - bz * vx, side = off >= 0 ? 1 : -1;
      if (Math.abs(off) < 0.8 && bx * vx + bz * vz > -0.6) { it.mx = vz * side; it.mz = -vx * side; it.ml = 1; return; }
    }
    if (tells && !(charger && e.attacking) && d > pl.reach + e.r - 0.25) toward(it, dx, dz);   // (a throw winding up is a chance to close in)
  });
  let n = 0;
  try {
    for (; n < max * 60 && e.alive; n++) {
      D.look(yawOf(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z), -0.2);
      if (tells && len(e.pos, pl.pos) < pl.reach + e.r - 0.1) t.press('attack');
      t.frames(1);
    }
  } finally { stop(); off(); H.restore(); S.swordLevel = had; }
  return { s: +(n / 60).toFixed(1), dead: !e.alive, tells, hurts: H.calls.length };
}

export function duskwickSpecies(arrive) {
  // (a suite may freeze the creatures between its tests)
  const enter = async (t) => { const at = await arrive(t); t.D.freezeAI(false); return at; };
  return [
  ['duskwick creatures: the tell comes ≥ 0.55 s before the first damage, in view and behind, drawn from its start; every hit is half a heart', async (t) => {
    const { game, D } = t, at = await enter(t), rows = {}, F = game.fx.ground;
    if (!at) return;
    for (const ty of TWO) for (const rel of [0, 180]) {
      t.clearEnemies(); t.resetPlayer(); D.teleport(...at, 0); t.frames(1);
      // what is on the ground when the wind-up starts (the beetle's lane) and when the coconut flies (its circle)
      const marks = [], off = game.events.on(EV.TELEGRAPH, (p) => { if (!p.announce) marks.push(p.source.lane && p.source.lane.active ? 'lane' : 'none'); });
      let circle = 0, r;
      const SP = game.spawnProjectile;
      game.spawnProjectile = function (...a) { SP.apply(this, a); if (this.projectiles[this.projectiles.length - 1].reticle) circle++; };
      try { r = leadRun(t, ty, rel, 7, ty === 'coco_clonk' ? 7 : 5); } finally { off(); delete game.spawnProjectile; }
      rows[ty + '@' + rel] = { first: r.first == null ? null : +r.first.toFixed(3), worst: +r.worst.toFixed(3), tel: r.tel, hits: r.hits };
      t.ok(r.hits > 0, ty + '@' + rel + ': the attack connects (else the check proves nothing)', rows);
      t.ok(r.first >= 0.55 - 1e-6 && r.worst >= 0.55 - 1e-6, ty + '@' + rel + ': tell → damage ≥ 0.55 s', rows);
      if (ty === 'sizzle_beetle') t.ok(marks.length > 0 && marks.every((m) => m === 'lane'), rel + ': its lane is drawn as each wind-up starts', marks);
      else t.ok(circle > 0, rel + ': each coconut has its circle', circle);
    }
    t.note('lead', rows);
    // half a heart each, on Pip himself
    for (const ty of TWO) {
      t.clearEnemies(); t.resetPlayer(); D.teleport(...at, 0);
      const S = game.S, had = [S.hp, S.maxHp], god = game.god;
      S.maxHp = 8; S.hp = 8; D.god(false);
      const R = rec(game, [EV.HURT]);
      D.actors.spawn(ty, at[0] + Math.sin(at[2]) * 5, at[1] + Math.cos(at[2]) * 5, { face: true });
      let n;
      try { n = until(t, () => R.got.length > 0, 9 * 60); t.eq(8 - S.hp, 1, ty + ': one hit takes 1 HP'); t.eq(R.got[0] && R.got[0].p.dmg, 1, ty + ': EV.HURT says 1'); } finally { R.off(); D.god(god); [S.hp, S.maxHp] = had; }
      t.ok(n > 0, ty + ' hits a Pip who stands still');
    }
    t.clearEnemies(); t.resetPlayer();
    t.frames(2);
    t.eq(F.count('stripe') + F.count('band'), 0, 'nothing drawn is left behind');
  }],

  ['sizzle beetle: its lane follows Pip, locks 0.25 s before it goes, ends at the rock, and is where it hurts', async (t) => {
    const { game, D } = t, at = await enter(t);
    if (!at) return;
    const W = game.world, pl = game.player, S = solids(W), H = stubHurt(game), P = ENEMY.sizzle_beetle.params;
    const sx = Math.sin(at[2]), sz = Math.cos(at[2]);
    try {
      const go = (dist) => {
        t.clearEnemies(); t.resetPlayer(); D.teleport(...at, 0); t.frames(1); H.calls.length = 0;   // (a frame: "off view" is asked of the camera as last drawn)
        const e = D.actors.spawn('sizzle_beetle', at[0] + sx * dist, at[1] + sz * dist, { face: true });
        e.noticed = true; e.noticeT = 0; e.cool = 0; e.st = 9; e.side = 1;
        t.ok(until(t, () => e.state === 'windup', 30) > 0, 'it winds up from ' + dist + ' m', { state: e.state });
        return e;
      };
      let e = go(5);
      t.near(e.windDur, 0.65, 1e-9, 'wind-up');
      t.ok(e.lane && e.lane.active, 'the lane is there on its first step');
      t.near(e.lane.width, laneWidth(e), 1e-9, 'as wide as it can touch, and 0.15 m');
      // Pip walks across: it follows until the last 0.25 s
      const stop = drive(game, (it) => { it.mx = sz; it.mz = -sx; it.ml = 1; });
      const bearings = [];
      try { for (let i = 0; i < 60 && e.state === 'windup'; i++) { bearings.push([e.st, e.lane.m.rotation.y, e.lane.flash]); t.frames(1); } } finally { stop(); }
      const free = bearings.filter(([s]) => s > P.stripeLock), lock = bearings.filter(([s]) => s <= P.stripeLock);
      t.ok(Math.abs(free[free.length - 1][1] - free[0][1]) > 0.1 && free.every((q) => !q[2]), 'it turns with him', { from: free[0][1], to: free[free.length - 1][1] });
      t.ok(lock.length >= 14 && lock.every((q) => q[1] === lock[0][1] && q[2] === 1), 'then locks, bright, for 0.25 s', { n: lock.length });
      t.near(e.cd, lock[0][1], 1e-9, 'and goes the way it shows');
      const x0 = e.lane.m.position.x, z0 = e.lane.m.position.z, a = e.lane.m.rotation.y, L = e.lane.len;
      let far = 0, wide = 0;
      for (let i = 0; i < 90 && e.state === 'charge'; i++) { t.frames(1); const dx = e.pos.x - x0, dz = e.pos.z - z0; far = Math.max(far, dx * Math.sin(a) + dz * Math.cos(a)); wide = Math.max(wide, Math.abs(dx * Math.cos(a) - dz * Math.sin(a))); }
      t.near(far, P.speed * P.dur, 0.2, 'it runs speed × dur');
      t.near(far + e.r + pl.r + 0.05, L, 0.2, 'to the end of the lane, touch and all');
      t.ok(wide < 0.05, 'straight along it', wide);
      t.eq(H.calls.length, 0, 'Pip, out of the lane, is not touched');
      t.eq(e.state, 'rest', 'a miss: it cools'); t.ok(!e.opening && !e.lane, 'no opening, no lane left');
      const n = until(t, () => e.state !== 'rest', 120);
      t.near(n / 60, 0.6, 1.5 / 60, 'for 0.6 s');
      // a rock behind Pip: he steps out, it does not
      const rock = S.add('rock', at[0] - sx * 1.6, at[1] - sz * 1.6, 0.6);
      e = go(3.6);
      t.frames(1);
      const R = chargeRun(W, e, e.facing);
      t.eq(R.end, 'bonk', 'the run ends at the rock');
      t.near(e.lane.len, R.len + e.r + pl.r + 0.05, 0.05, 'and so does its lane');
      D.god(true); D.teleport(at[0] + sz * 3, at[1] - sx * 3, at[2], 0);
      e.facing = e.prevFacing = Math.atan2(rock.x - e.pos.x, rock.z - e.pos.z); e.st = Math.min(e.st, P.stripeLock);   // (locked on the rock)
      const Q = t.G.audio, orig = Q && Q.sfx, heard = [];
      if (orig) Q.sfx = function (s, o) { heard.push(s); return orig.call(this, s, o); };
      let k;
      try { k = until(t, () => e.state === 'flip', 120); } finally { if (orig) Q.sfx = orig; }
      t.ok(k > 0, 'it charges into the rock and flips', { state: e.state });
      if (orig) t.ok(heard.includes('bonk'), 'with a bonk', heard);
      t.ok(e.opening && !e.attacking && !e.lane, 'a gold opening, its attack over');
      D.look(yawOf(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z) + 0.3, -0.2);   // (in view, not aimed at)
      t.frames(20);
      t.eq(shows(game, e), 'Now!', 'the HUD says "Now!" over its hearts');
      t.ok(Math.abs(Math.abs(e.nodes.body.rotation.z) - Math.PI) < 0.5 && e.nodes.body.position.y > 0.4, 'on its back', { roll: e.nodes.body.rotation.z, y: e.nodes.body.position.y });
      const m = 20 + until(t, () => e.state !== 'flip', 120);
      t.near(m / 60, 1.2, 1.5 / 60, 'for 1.2 s');
      t.ok(!e.opening, 'then the opening closes');
      t.frames(2);
      t.ok(shows(game, e) !== 'Now!', 'and the "Now!" goes');
      t.near(Math.sin(e.nodes.body.rotation.z), 0, 1e-6, 'and it is back on its feet');
      t.eq(H.calls.length, 0, 'nobody was hurt');
      // hit from the side in mid-charge: slower, but still in its lane and not past its end
      e = go(5);
      t.ok(until(t, () => e.state === 'charge', 60) > 0, 'off it goes');
      { const M = e.lane.m, bx = M.position.x, bz = M.position.z, b = M.rotation.y, end = e.lane.len - e.r - pl.r - 0.05, off = () => [(e.pos.x - bx) * Math.sin(b) + (e.pos.z - bz) * Math.cos(b), Math.abs((e.pos.x - bx) * Math.cos(b) - (e.pos.z - bz) * Math.sin(b))];
        t.frames(8);
        t.eq(e.hit(1, e.pos.x + Math.cos(b), e.pos.z - Math.sin(b)), 'hit', 'a hit from the side'); t.eq(e.state, 'charge', 'does not stop it');
        let way = 0, side = 0;
        for (let i = 0; i < 90 && e.state === 'charge'; i++) { t.frames(1); const [f, s] = off(); way = Math.max(way, f); side = Math.max(side, s); }
        t.ok(side < 0.05, 'nor push it out of the lane', side); t.ok(way > 2 && way < end + 0.05, 'nor past its end', { way, end }); }
      // a beetle poofed in its wind-up takes the lane along
      e = go(5);
      t.eq(game.fx.ground.count('stripe'), 1, 'one lane');
      e.hp = 0; e.alive = false; t.frames(2);
      t.eq(game.fx.ground.count('stripe'), 0, 'gone with it');
      // Pip, who stays in the lane, is hurt once by the whole charge
      H.restore(); D.god(false);
      const V = game.S, had = [V.hp, V.maxHp], Rh = rec(game, [EV.HURT]);
      V.maxHp = V.hp = 8;
      try { e = go(4.5); t.ok(until(t, () => e.state !== 'windup' && e.state !== 'charge', 120) > 0, 'the charge ends'); t.frames(30); t.eq(Rh.got.length, 1, 'in the lane he is hurt once'); t.eq(V.hp, 7, 'half a heart'); } finally { Rh.off(); [V.hp, V.maxHp] = had; }
    } finally { S.off(); H.restore(); D.god(false); t.clearEnemies(); }
  }],

  ['coco clonk: under its palm 8-12 m off it lobs a coconut that cracks in two; closer than 3 m it hops back 2 m once, then throws', async (t) => {
    const { game, D } = t, at = await enter(t);
    if (!at) return;
    const W = game.world, pl = game.player, S = solids(W), H = stubHurt(game), P = ENEMY.coco_clonk.params;
    const sx = Math.sin(at[2]), sz = Math.cos(at[2]), spot = (d, side = 0) => [at[0] + sx * d + sz * side, at[1] + sz * d - sx * side];
    try {
      // a palm 9 m off, the monkey 4 m to its side and 13.5 m from Pip: it hops to the foot of the palm and sits
      const palm = S.add('tree_palm', ...spot(9.6), 0.42);
      D.teleport(...at, 0);
      let e = D.actors.spawn('coco_clonk', ...spot(12.4, 5), { face: true });
      e.cool = 99; e.noticed = true;
      let air = 0;
      t.ok(until(t, () => { air = Math.max(air, e.hop); return Math.abs(len(e.pos, palm) - (palm.r + e.r + 0.15)) < 0.4 && e.state === 'idle'; }, 6 * 60) > 0, 'it hops to the palm', { d: len(e.pos, palm), pip: len(e.pos, pl.pos) });
      t.ok(air > 0.3, 'in hops', air);
      t.frames(40);   // (one more small hop to the foot of it)
      const d0 = len(e.pos, pl.pos), x0 = e.pos.x, z0 = e.pos.z;
      t.ok(d0 >= 8 - 0.4 && d0 <= 12, 'on Pip\'s side of it, 8-12 m from him', d0);
      t.frames(60);
      t.ok(Math.hypot(e.pos.x - x0, e.pos.z - z0) < 0.4, 'and sits there');
      // the throw
      e.cool = 0;
      t.ok(until(t, () => e.state === 'windup', 30) > 0, 'it lifts a coconut');
      t.near(e.windDur, 0.6, 1e-9, 'for 0.60 s');
      t.frames(30);
      t.ok(e.heldBall && e.heldBall.visible && e.heldBall.scale.x > 0.9 && e.nodes.armL.rotation.z > 1.8, 'over its head in both paws', { s: e.heldBall && e.heldBall.scale.x, arm: e.nodes.armL.rotation.z });
      t.ok(until(t, () => game.projectiles.length > 0, 30) > 0, 'and lobs it');
      const b = game.projectiles[0], d1 = len(e.pos, pl.pos), T = Math.min(1.1, Math.max(0.45, d1 / 8));
      t.eq(b.kind, 'coconut', 'a coconut');
      t.near(b.target.T, T, 0.03, 'its flight: clamp(d / 8, 0.45, 1.1) s');
      t.ok(b.reticle && b.reticle.active && Math.hypot(b.target.x - pl.pos.x, b.target.z - pl.pos.z) < 0.02, 'a circle at Pip\'s feet');
      const r0 = b.reticle.m.material.uniforms.uR.value;
      t.frames(20);
      t.ok(b.reticle.m.material.uniforms.uR.value < r0 - 0.1, 'that shrinks', { r0, r: b.reticle.m.material.uniforms.uR.value });
      // off the circle: nothing; it cracks into two halves, which hurt nobody and are gone in 1.5 s
      D.teleport(...spot(0, 1.8), at[2], 0);
      const n0 = game.fx.lingers.length;
      t.ok(until(t, () => !b.alive, 120) > 0, 'it lands');
      t.eq(game.fx.lingers.length, n0 + 1, 'and cracks');
      const halves = game.fx.lingers[game.fx.lingers.length - 1].root;
      t.eq(halves.children.length, 2, 'into two');
      t.ok(Math.hypot(b.pos.x - b.target.x, b.pos.z - b.target.z) < 0.9, 'right by the circle', { x: b.pos.x - b.target.x, z: b.pos.z - b.target.z });
      D.teleport(b.pos.x, b.pos.z, at[2], 0); t.frames(60);
      t.eq(H.calls.length, 0, 'stepping off is enough, and the halves are harmless');
      t.frames(40);
      t.ok(!halves.parent, 'the halves are gone');
      // Pip within 3 m: 2 m back in 0.5 s, then the throw; only once before each
      t.clearEnemies(); D.teleport(...at, 0);
      e = D.actors.spawn('coco_clonk', ...spot(2.4), { face: true });
      e.noticed = true; e.noticeT = 0; e.cool = 5;
      const p0 = { x: e.pos.x, z: e.pos.z };
      t.ok(until(t, () => e.state === 'hop', 10) > 0, 'it hops back at once');
      const n = until(t, () => e.state !== 'hop', 60);
      t.near(n / 60, P.hopBackT, 2 / 60, 'in 0.5 s');
      t.near(len(e.pos, p0), P.hopBack, 0.15, '2 m');
      t.near(len(e.pos, pl.pos), 4.4, 0.2, 'away from him');
      t.ok(until(t, () => e.state === 'windup', 60) > 0, 'and winds up its next throw');
      // he follows: no second hop until it has thrown; a hit calls the throw off
      D.teleport(e.pos.x - sx * 1.2, e.pos.z - sz * 1.2, at[2], 0);
      let hops = 0;
      for (let i = 0; i < 20; i++) { t.frames(1); if (e.state === 'hop') hops++; }
      t.eq(hops, 0, 'caught before its throw it stays');
      e.iframes = 0;
      t.eq(e.hit(1, pl.pos.x, pl.pos.z), 'hit', 'no guard'); t.eq(e.state, 'idle', 'the hit calls the throw off');
      t.frames(3);
      t.eq(game.projectiles.length, 0, 'nothing thrown');
      // backed against a rock it has nowhere to hop: it stays and throws
      t.clearEnemies(); D.teleport(...at, 0);
      for (const s of [-1.5, 0, 1.5]) S.add('rock', ...spot(4.1, s), 0.9);
      e = D.actors.spawn('coco_clonk', ...spot(2.5), { face: true });
      e.noticed = true; e.noticeT = 0; e.cool = 0.4;
      t.ok(until(t, () => e.state === 'windup', 60) > 0 && len(e.pos, pl.pos) < 3, 'cornered it throws from there', { state: e.state, d: len(e.pos, pl.pos) });
    } finally { S.off(); H.restore(); t.clearEnemies(); }
  }],

  ['coco clonk: in first person a coconut that hits Pip cracks low before him, never across his view', async (t) => {
    const { game, D } = t, at = await enter(t);
    if (!at) return;
    const S = game.S, had = [S.hp, S.maxHp], god = game.god, mode = game.view.mode, cam = game.camera, v = cam.position.clone(), rows = [];
    const R = rec(game, [EV.HURT]);
    S.maxHp = S.hp = 8; D.god(false); D.setView('fp'); t.frames(30);
    try {
      for (const dist of [4, 7]) {
        t.clearEnemies(); t.resetPlayer(); D.teleport(at[0], at[1], at[2], 0); game.fx.clearLingers(); t.frames(1); R.got.length = 0; S.hp = 8;
        const e = D.actors.spawn('coco_clonk', at[0] + Math.sin(at[2]) * dist, at[1] + Math.cos(at[2]) * dist, { face: true });
        e.noticed = true; e.noticeT = 0; e.cool = 0; e.backed = true;
        t.ok(until(t, () => R.got.length > 0, 300) > 0 && game.fx.lingers.length === 1, dist + ' m: it hits him and cracks', { hurts: R.got.length, cracked: game.fx.lingers.length });
        const halves = game.fx.lingers[game.fx.lingers.length - 1].root.children, r = 0.17, k = cam.projectionMatrix.elements[5];
        let top = -9, big = 0;
        for (let i = 0; i < 12; i++) {
          t.frames(1); cam.updateMatrixWorld();
          for (const m of halves) { v.copy(m.position).applyMatrix4(cam.matrixWorldInverse); const z = -v.z; if (z < 0.05) continue; big = Math.max(big, r * k / z); top = Math.max(top, (v.y + r) * k / z); }
        }
        rows.push({ dist, top: +top.toFixed(2), big: +big.toFixed(2) });
        t.ok(top < -0.15, dist + ' m: the halves stay under the middle of the view (−1 its foot, 1 its top)', rows);
        t.ok(big < 0.45, dist + ' m: neither is as high as half the view', rows);
      }
    } finally { t.note('halves', rows); R.off(); D.god(god); D.setView(mode); [S.hp, S.maxHp] = had; t.clearEnemies(); }
  }],

  ['duskwick creatures: they poof in their own colour, count in the Bestiary, dig out of the sand and drop from a palm harmlessly', async (t) => {
    const { game, D } = t, at = await enter(t);
    if (!at) return;
    const S = game.S, had = S.bestiary, H = stubHurt(game);
    S.bestiary = {};
    try {
      for (const ty of TWO) {
        t.clearEnemies(); D.teleport(...at, 0);
        const x = at[0] + Math.sin(at[2]) * 1.2, z = at[1] + Math.cos(at[2]) * 1.2;
        const e = D.actors.spawn(ty, x, z, { face: true, emerge: true });
        t.eq(e.emergeKind, ty === 'sizzle_beetle' ? 'sand' : 'bush', ty + ': how it comes');
        t.frames(1);
        const y0 = e.root.position.y - e.pos.y;
        if (ty === 'sizzle_beetle') t.ok(y0 < -0.6, 'from under the sand', y0); else t.ok(y0 > 2.2, 'from up in its palm', y0);
        t.frames(38);
        t.ok(e.emerging && H.calls.length === 0, ty + ': harmless on the way');
        t.frames(6);
        t.ok(!e.emerging && Math.abs(e.root.position.y - e.pos.y) < 0.1, ty + ': there', e.root.position.y - e.pos.y);
        D.freezeAI(true);
        const poofs = [], fxp = game.fx.poof, R = rec(game, [EV.KILL]);
        game.fx.poof = function (...a) { poofs.push(a[3]); return fxp.apply(this, a); };
        try {
          let hits = 0;
          while (e.alive && hits < 9) { e.iframes = 0; t.eq(e.hit(1, game.player.pos.x, game.player.pos.z), ++hits === ENEMY[ty].hp ? 'dead' : 'hit', ty + ': hit ' + hits); }
          t.eq(hits, ENEMY[ty].hp, ty + ': HP');
          t.frames(2);
        } finally { delete game.fx.poof; R.off(); D.freezeAI(false); }
        t.ok(poofs.includes(ENEMY[ty].poof), ty + ': its colour', poofs);
        t.eq(R.got.filter((q) => q.p.target === e).length, 1, ty + ': one EV.KILL');
        t.eq(S.bestiary[ty], 1, ty + ': one in the Bestiary');
        t.ok(e.removed && !game.enemies.includes(e) && !e.root.parent, ty + ': gone');
      }
    } finally { S.bestiary = had; H.restore(); t.clearEnemies(); }
  }],

  ['duskwick creatures: a careful Pip with the starter sword poofs a beetle in ≤ 12 s and a monkey in ≤ 10 s; six together never wind up more than two at once', async (t) => {
    const { game, D } = t, at = await enter(t), rows = {};
    if (!at) return;
    for (const [ty, max] of [['sizzle_beetle', 12], ['coco_clonk', 10]]) {
      rows[ty] = [0, 1, 2].map(() => careful(t, ty, at, 20));
      t.ok(rows[ty].every((r) => r.dead && r.s <= max), `${ty}: ≤ ${max} s each time`, rows[ty]);
      t.ok(rows[ty].every((r) => r.tells > 0 && r.hurts === 0), ty + ': reading each tell keeps him whole', rows[ty]);
    }
    t.note('careful bot', rows);
    t.clearEnemies(); t.resetPlayer(); D.teleport(...at, 0);
    const H = stubHurt(game);
    let worst = 0, starts = 0, last = new Set();
    try {
      for (let i = 0; i < 6; i++) { const a = at[2] + (i - 2.5) * 0.5; D.actors.spawn(TWO[i % 2], at[0] + Math.sin(a) * 6, at[1] + Math.cos(a) * 6, { face: true }); }
      for (let i = 0; i < 12 * 60; i++) {
        t.frames(1);
        const busy = new Set(game.enemies.filter((e) => e.attacking));
        worst = Math.max(worst, busy.size, D.actors.tokens().tokens);
        for (const e of busy) if (!last.has(e)) starts++;
        last = busy;
      }
    } finally { H.restore(); t.clearEnemies(); }
    t.note('six for 12 s', { worst, starts, hits: H.calls.length });
    t.ok(starts >= 6, 'they do attack', starts);
    t.eq(worst, 2, 'two at most');
  }],
  ];
}

/** the live spawner on the world's own regions, dark cells and palms: from each of `spots` ([x, z, yaw]) secs attempts, one a
 *  second of play → { seen: { 'region:species': how many came }, bad: [what broke a rule] } */
export async function spawnRules(t, { secs = 40, spots }) {
  const { game, D } = t, W = game.world, seen = {}, bad = [], T = DARK_SPAWNS[W.realm];
  D.freezeAI(false);
  for (const [x, z, yaw] of spots) {
    t.clearEnemies(); t.resetPlayer(); D.teleport(x, z, yaw, 0);
    for (let i = 0; i < secs; i++) {
      game.spawnT = 0; t.frames(1); game.spawnT = 1e9;      // one attempt, then a second of their life
      for (let k = 0; k < 6; k++) {
        t.frames(10);
        for (const e of game.enemies) {
          if (!Number.isFinite(e.pos.x + e.pos.z + e.facing)) { bad.push(e.type + ' lost its way'); continue; }
          const R = W.regions[W.regionAt(e.pos.x, e.pos.z)], dk = darkAt(W, e.pos.x, e.pos.z);
          if (R.town) bad.push(e.type + ' in ' + R.id);
          if ((e.type === 'dimling') !== !!e.inDark || (e.inDark && !dk)) bad.push(e.type + ' dark ' + dk);
          if (!e.s089) { e.s089 = true; seen[R.id + ':' + e.type] = (seen[R.id + ':' + e.type] || 0) + 1; if (nearTown(W, e.pos.x, e.pos.z, TC.townGap - 0.6)) bad.push(e.type + ' came by a town'); }
        }
      }
      // one that has not seen Pip wanders about: two seconds on one spot is a beetle that is stuck
      for (const e of game.enemies) {
        const w = e.s089at, moved = w ? Math.hypot(e.pos.x - w[0], e.pos.z - w[1]) : 9;
        e.s089still = moved < 0.2 && !e.noticed && e.type === 'sizzle_beetle' ? (e.s089still || 0) + 1 : 0;
        if (e.s089still === 2) bad.push(`${e.type} stands still at ${e.pos.x.toFixed(1)}, ${e.pos.z.toFixed(1)}, facing ${e.facing.toFixed(2)}`);
        e.s089at = e.emerging ? null : [e.pos.x, e.pos.z];
      }
      const live = game.enemies.filter((e) => !e.inDark).length, R0 = W.regions[W.regionAt(x, z)];
      if (live > R0.max || game.enemies.length > CFG.maxEnemies || game.enemies.filter((e) => e.inDark).length > (T ? T.max : 0)) bad.push('too many: ' + live);
      if (i % 8 === 7) t.clearEnemies();
    }
  }
  return { seen, bad: [...new Set(bad)] };
}
/** the sandbox made into a little Duskwick for a test: a town round its middle, Ember Sands south and Coral Steps north of it,
 *  palms and a dark corner → { spots, off() } */
export function littleDuskwick(t) {
  const W = t.game.world, S = solids(W), had = { regions: W.regions, reg: W.reg.slice(), dark: W.dark };
  const T = REALM_SPAWNS.duskwick, row = (id, o) => ({ id, name: id, sub: '', music: 'sandbox', ambient: 'fluff', ...T[id], ...o });
  W.regions = [row('wickhaven', { town: true }), row('embersands'), row('coralsteps')];
  for (let j = 0; j < W.n; j++) for (let i = 0; i < W.n; i++) W.reg[j * W.n + i] = Math.hypot(i - W.half, j - W.half) < 5 ? 0 : j > W.half ? 1 : 2;
  W.dark = new Uint8Array(W.size * W.size);
  for (let j = -4; j < 4; j++) for (let i = -27; i < -22; i++) W.dark[(j + W.half) * W.size + i + W.half] = 1;
  DARK_SPAWNS[W.realm] = DARK_SPAWNS.duskwick;
  for (const [x, z] of [[-12, 20], [2, 24], [14, 17], [-10, -20], [3, -24], [15, -16]]) S.add('tree_palm', x, z, 0.42);
  return { spots: [[2, 22, 0], [2, -21, Math.PI], [0, 0, 0], [-12, 3, 1]], off() { S.off(); W.regions = had.regions; W.reg.set(had.reg); delete DARK_SPAWNS[W.realm]; if (had.dark === undefined) delete W.dark; else W.dark = had.dark; } };
}
