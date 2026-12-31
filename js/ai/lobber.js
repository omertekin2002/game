// lobber (snowpuff): floats low, keeps 5-9 m from Pip, lifts a snowball overhead (the wind-up) and lobs it in a flat arc
// at his chest with a landing reticle. Bible: creatures.md#archetype-table
// S-089, by params the snowpuff leaves off: with `keep` it walks the ground instead (the Coco Clonk). It sits under its
// `perch` (a prop kind; without one near, where it is), hops from one to the next to stay keep[0]-keep[1] m from Pip, lobs
// its `shot` from there, and when Pip comes within NEAR m hops back `hopBack` m, once before each throw: close in.
import { G, sfx } from '../core.js';
import { clamp, dampAngle, len2, rand, TAU, Ease } from '../util.js';
import { actors as TA } from '../tune.js';
import { projectileBuilt } from '../models.js';
import { projectileMat, sharedOutline, meshWithOutline } from '../toon.js';
import { freeBearing } from './walk.js';

/** a flat throw at Pip's chest (flight clamp(d / snowK, flight), apex ≲ 1.6 m over the eye) with a landing reticle,
 *  from h m over the body origin (the kiter's lob uses it too, with the TUNE numbers) */
export function throwSnowball(e, d, P = e.p, h = P.hold ?? 1.05) {
  const pl = G.player, g = 9;
  const x0 = e.pos.x, y0 = e.pos.y + e.altCur + h, z0 = e.pos.z;
  const T = clamp(d / P.snowK, P.flight[0], P.flight[1]);
  const yT = pl.pos.y + 0.5, ang = Math.atan2(pl.pos.x - x0, pl.pos.z - z0);
  const vy = (g * T) / 2 + (yT - y0) / T;
  G.game.spawnProjectile(P.shot || 'snowball', x0, y0, z0, ang, d / T, { vy, grav: g, target: { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z, T }, whistle: true });
  sfx('throw', { x: x0, y: y0, z: z0 });
  e.squash = -0.6;
}

const NEAR = 3;                 // Pip this close: a hop back (m)
const HOP_L = 1.7, HOP_T = 0.42, HOP_H = 0.42;   // a travelling hop: its length (m), time (s) and height (m)
const SEAT = 0.35;              // this near its place, it sits (m)
const LOOK = 14;                // it looks for perches this far round itself (m)
const DROP = 2.6;               // out of its palm: from this high (m)
const _near = [];

/** its place under the perch nearest it that is keep[0]-keep[1] m from Pip (not `but`), on Pip's side of the trunk →
 *  { x, z, c: its collider } or null */
function seatIn(e, pl, but = null) {
  const [lo, hi] = e.p.keep;
  let best = null, bd = Infinity;
  if (!e.p.perch) return null;
  for (const c of G.world.nearColliders(e.pos.x, e.pos.z, LOOK, _near)) {
    if (c.kind !== e.p.perch || c === but) continue;
    const dx = pl.pos.x - c.x, dz = pl.pos.z - c.z, l = len2(dx, dz) || 1, off = c.r + e.r + 0.15, x = c.x + (dx / l) * off, z = c.z + (dz / l) * off;
    const d = len2(e.pos.x - x, e.pos.z - z);
    if (l - off < lo || l - off > hi || d >= bd || !G.world.walkable(x, z) || !e.canGo(x, z)) continue;
    bd = d; best = { x, z, c };
  }
  return best;
}
/** a hop of L m in T s toward the free bearing nearest a → false when there is none */
function hopTo(e, a, L, T, back = false) {
  const b = freeBearing(e, a, L, 0.6);
  if (b == null) return false;
  e.state = 'hop'; e.st = e.hopDur = T; e.hopK = 0; e.hopBackward = back;
  e.vel.set(Math.sin(b) * L / T, Math.cos(b) * L / T);
  sfx('boing', { x: e.pos.x, y: e.pos.y + 0.3, z: e.pos.z, vol: back ? 0.9 : 0.5 });
  return true;
}
/** the ground lobber's step (params.keep) */
function hopLobber(e, dt, ctx) {
  const { d, toP, active, ready, pl } = ctx, P = e.p;
  ctx.mx = ctx.mz = 0;
  if (e.state === 'idle') {
    if (!active) {
      if (e.st <= 0) { e.wa = rand(0, TAU); e.st = rand(1.2, 2.6); }      // it sits and looks about
      e.facing = dampAngle(e.facing, e.wa ?? e.facing, 3, dt);
      return;
    }
    e.facing = dampAngle(e.facing, toP, 8, dt);
    if (d < NEAR && !e.backed) {
      e.backed = true; e.seat = null;
      if (hopTo(e, toP + Math.PI, P.hopBack, P.hopBackT, true)) { e.cool = Math.min(e.cool, P.hopBackT + 0.1); return; }
    }
    if (ready && e.cool <= 0 && e.inReach(d) && ctx.token()) return;
    if (e.st > 0) return;
    // where to sit: its own place while Pip has not left it too far behind; now and then another perch
    if (d > P.keep[1] || (e.restless && d > P.keep[0])) { e.seat = seatIn(e, pl, e.restless && e.seat ? e.seat.c : null); e.restless = false; }
    const s = e.seat, sd = s ? len2(s.x - e.pos.x, s.z - e.pos.z) : 0;
    const go = s ? !s.there && sd > SEAT : d > P.keep[1];
    if (!go || !hopTo(e, s ? Math.atan2(s.x - e.pos.x, s.z - e.pos.z) : toP, s ? Math.min(HOP_L, sd) : HOP_L, HOP_T)) { e.st = 0.5; if (go) e.seat = null; }
    else if (s && sd <= HOP_L) s.there = true;      // the last hop: where that lands it (round the trunk, perhaps) will do
  } else if (e.state === 'hop') {
    e.hopK = clamp(1 - e.st / e.hopDur, 0, 1);
    e.hop = Math.sin(e.hopK * Math.PI) * HOP_H;
    if (active) e.facing = dampAngle(e.facing, e.hopBackward ? toP : Math.atan2(e.vel.x, e.vel.y), 10, dt);
    ctx.mx = e.vel.x; ctx.mz = e.vel.y;
    if (e.st <= 0) land(e);
  } else if (e.state === 'windup') {
    if (!e.noticed) { lower(e); return; }      // (he went up a tower's stair, Enemy.aloft)
    e.facing = dampAngle(e.facing, toP, 10, dt);
    if (e.st <= 0) { throwSnowball(e, d); e.state = 'idle'; e.st = 0.35; e.cool = rand(1.8, 2.4); e.backed = false; e.restless = Math.random() < 0.4; }
  }
}
/** a wind-up called off: no throw */
function lower(e) { e.state = 'idle'; e.cool = rand(0.8, 1.2); e.windDur = 0; }
/** the end of a hop, landed or cut short */
function land(e, st = 0.12) {
  e.state = 'idle'; e.st = st; e.hop = 0; e.squash = 0.7;
  if (G.fx) G.fx.dust(e.pos.x, e.pos.y, e.pos.z, 3, G.world.dustColor(e.pos.x, e.pos.z));
}

export default {
  id: 'lobber',
  // windup (s); range: it throws from within this (m); snowK and flight: the flight time clamp(d / snowK, flight) (s);
  // volley: balls per throw (only 1 is built; tiers add more); alt: its float height (m); groundMove: it floats but
  // moves like a walker (ledges, water); groundHit: a sword counts it as a ground critter; shot: what it throws; hold: how
  // high it lifts it (m); keep, perch, hopBack (m) in hopBackT (s): above; tier: pattern tier (only 1 is built)
  defaults: { windup: TA.windup.snowpuff, range: TA.reach.snowpuff, snowK: TA.snowK, flight: TA.snowT, volley: 1, alt: 0.35, groundMove: true, groundHit: true, shot: 'snowball', hold: 1.05, keep: null, perch: null, hopBack: 0, hopBackT: 0.5, tier: 1 },
  ranges: { volley: [1, 3] },
  attack: { wind: 'windup', states: ['windup'], kind: 'shot' },
  glint: [0, 1.15, 0],
  hurtY: [-0.14, 0.94],
  aura: [1.65, 1.65, 0.47],
  init(e) { e.seat = null; e.backed = false; e.restless = false; },
  update(e, dt, ctx) {
    if (e.p.keep) { hopLobber(e, dt, ctx); return; }
    const { d, toP, active, ready } = ctx, P = e.p;
    let mx = 0, mz = 0;
    e.ph += dt;
    e.alt = P.alt + Math.sin(e.ph * 2.2) * 0.12;
    if (e.state === 'idle') {
      if (active) {
        e.facing = dampAngle(e.facing, toP, 6, dt);
        let sp = 0;
        const a = toP;
        if (d < 5) { sp = -2.2; } else if (d > 9) sp = 1.8;
        mx = Math.sin(a) * sp + Math.sin(a + Math.PI / 2) * Math.sin(e.ph) * 1.2;
        mz = Math.cos(a) * sp + Math.cos(a + Math.PI / 2) * Math.sin(e.ph) * 1.2;
        if (ready && e.cool <= 0 && e.inReach(d)) ctx.token();
      } else {
        e.wa = (e.wa ?? rand(0, TAU)) + rand(-1, 1) * dt;
        mx = Math.sin(e.wa) * 0.9; mz = Math.cos(e.wa) * 0.9;
      }
    } else if (e.state === 'windup') {
      e.facing = dampAngle(e.facing, toP, 10, dt);
      if (e.st <= 0) { throwSnowball(e, d); e.state = 'idle'; e.cool = rand(1.8, 2.4); }
    }
    ctx.mx = mx; ctx.mz = mz;
  },
  render(e, alpha, time, k) {
    const n = k.n;
    if (n.top) n.top.rotation.y = time * 2;
    if (e.p.keep) poseMonkey(e, time, k);
    else { k.sy += k.breathe + 0.12 * k.wind; k.sx += k.breathe - 0.05 * k.wind; }
    // lifts a snowball (its shot) overhead through the wind-up
    if (e.state === 'windup' || e.heldBall) {
      if (!e.heldBall) {
        e.heldBall = meshWithOutline(projectileBuilt(e.p.shot), projectileMat(), sharedOutline('char'), { cast: false });
        e.heldBall.position.set(0, e.p.hold, 0);
        e.root.add(e.heldBall);
      }
      const s = e.state === 'windup' ? Ease.outBack(Math.min(1, k.wind * 1.6)) : 0;
      e.heldBall.visible = s > 0.01;
      const size = Math.max(0.001, s);
      if (e.p.keep) { e.heldBall.position.set(0, e.p.hold, 0).applyQuaternion(k.n.body.quaternion); e.heldBall.quaternion.copy(k.n.body.quaternion); }   // it sways with the arms that hold it
      e.heldBall.scale.set(size / k.sx, size / k.sy, size / k.sx);
    }
  },
  hooks: {
    // a hit cancels the throw's wind-up
    onHit: (e) => {
      if (e.state === 'windup') lower(e);
      else if (e.state === 'hop') land(e, 0.4);
    },
    // a hop into something ends there
    onBlocked: (e) => { if (e.state === 'hop' && e.hopK > 0.15) { land(e, 0.3); e.seat = null; } },
    // from the sky: a ring of snow puffs spiralling in, and it pops to size instead of dropping at full size
    emergeFx: (e, kind, x, y, z, fx) => {
      if (kind === 'bush' && e.p.perch) { fx.leaves(x, y + DROP + 0.4, z, 8, [0x3fa79a, 0x5fbfae, 0x2f8a7e]); return true; }
      if (kind !== 'sky') return false;
      for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; fx.norm.spawn({ x: x + Math.sin(a) * 1.1, y: y + 0.4 + (i % 5) * 0.12, z: z + Math.cos(a) * 1.1, vx: -Math.sin(a) * 1.4 + Math.cos(a) * 1.6, vy: 0.2, vz: -Math.cos(a) * 1.4 - Math.sin(a) * 1.6, drag: 1.5, life: 0.7, size: 0.13, color: 0xffffff, shape: 3 }); }
      return true;
    },
    emergeScale: (e, kind, t) => (kind === 'sky' ? Ease.outBack(t) : null),
    // out of its palm: a drop, and one small bounce
    emergeY: (e, kind, t) => (kind !== 'bush' || !e.p.perch ? null : t < 0.62 ? DROP * (1 - (t / 0.62) ** 2) : 0.16 * Math.sin(Math.PI * (t - 0.62) / 0.38)),
  },
};

/** the monkey's poses: arms up with the coconut and a wobble that grows (the wind-up), the throw's follow-through, a tuck
 *  in the air (a hop leans the way it goes), and a sway and a scratch of its belly while it sits */
function poseMonkey(e, time, k) {
  const n = k.n, b = n.body, w = k.wind, st = e.state, t = time + e.ph;
  let pitch = 0, roll = Math.sin(t * 1.7) * 0.03, arms = 0, out = 0.12 + Math.sin(t * 2.1) * 0.05, y = 0;
  const thrown = st === 'idle' ? clamp(1 - (e.windDur ? (e.windT - e.windDur) / 0.28 : 1), 0, 1) : 0;   // just after a throw
  if (st === 'windup') {
    arms = Ease.outBack(Math.min(1, w * 2.4)); out = 0.12;
    roll = Math.sin(time * 19) * 0.16 * Math.min(1, 0.35 + w); pitch = -0.14 * w;
    k.sy += 0.08 * w; k.sx -= 0.04 * w;
  } else if (st === 'hop') { arms = 0.35; out = 0.9; pitch = (e.hopBackward ? -0.22 : 0.22) * Math.sin(Math.PI * e.hopK); k.sy += 0.14 * Math.sin(Math.PI * e.hopK); k.sx -= 0.06; }
  else if (thrown > 0) { arms = 0.62 * thrown; pitch = 0.3 * thrown; }
  if (st === 'announce') { arms = 0.3; y = Math.abs(Math.sin(time * 14)) * 0.05; }
  if (b) { b.position.y = y; b.rotation.set(pitch, 0, roll); }
  if (n.armL) {
    // from hanging at its sides (0) up over its head (1), stretching to reach round the coconut
    n.armL.rotation.set(-0.25 * (1 - arms), 0, out + arms * 3.05); n.armR.rotation.set(-0.25 * (1 - arms), 0, -out - arms * 3.05);
    n.armL.scale.y = n.armR.scale.y = 1 + 0.4 * arms;
  }
  if (n.hat) n.hat.rotation.z = st === 'windup' ? Math.sin(time * 19 + 0.8) * 0.1 : Math.sin(t * 2.3) * 0.03;
  if (n.tail) n.tail.rotation.y = Math.sin(t * 2.6) * 0.35;
  k.sy += k.breathe * 0.7; k.sx -= k.breathe * 0.5;
}
