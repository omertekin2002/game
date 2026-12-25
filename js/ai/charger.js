// charger (crab): sidles, raises its claws (the wind-up), then charges in a straight line; a raised claw guards a swing
// from the front (the C chop breaks through). Bible: creatures.md#archetype-table
// S-089, by params the crab leaves off (the Sizzle Beetle): `stripeLock` draws its lane from the start of the wind-up, laid
// over the ground, following Pip until that long before it goes: as long as the run it has (chargeRun: a rock ends it) and
// as wide as its body plus Pip's radius plus PAD, where it hurts. `bonkOpen`: a charge into a rock, a wall, a palm (any
// body collider, asked of the collider hash each step) or a cliff flips it on its back for that long, a gold opening.
// `missCool`: a clean miss leaves it cooling that long. `scuttle`: it walks where it looks instead of sidling.
import { G, sfx } from '../core.js';
import { clamp, dampAngle, rand, angDiff, Ease } from '../util.js';
import { actors as TA } from '../tune.js';
import { STEP } from '../clock.js';
import { walksPast } from '../phys.js';
import { freeAhead } from './walk.js';

/** a scuttling beetle that has bumped wants this much room (m) the way it turns; else one of these ways (rad off where it looked) */
const ROOM = 1.8, SIDES = [2.2, -2.2, 1.6, -1.6, 2.8, -2.8, 1, -1];

const PAD = TA.stripePad;       // 0.15 m: the lane's margin past the contact width (Pinch's rule)
const TOUCH = 0.05;             // Enemy.contact's slack (m)
const SKIM = 0.005;             // it slides along a collider it nears by less than this (m per m of its way): no bonk
const DEEP = -0.4, RISE = 0.2;  // where it may not step: water this deep (W.walkable), or ground this much higher within 1.5 m past it (m): a cliff
const FLIP_T = 0.22, RIGHT_T = 0.25;   // over onto its back, and back onto its feet at the end of the opening (s)
const _near = [];

/** what a step of the charge to (x, z), from (x0, z0), runs into: 'bonk' (a body collider, however lightly: moveCircle stops
 *  at any overlap; or ground too steep to climb), 'edge' (water, a drop, a place it may not go) or null */
function meets(W, e, x0, z0, x, z) {
  const l = Math.hypot(x - x0, z - z0) || 1;
  W.nearColliders(x, z, e.r + 1.5, _near);
  for (const c of _near) {
    if (c.body === false || walksPast(c, e.pos.y)) continue;   // (an arch, a stair's rail overhead)
    const d = W.colliderDist(c, x, z);
    if (d < e.r && d < W.colliderDist(c, x0, z0) - SKIM * l) return 'bonk';
  }
  if (W.walkable(x, z)) return e.canGo(x, z) ? null : 'edge';
  if (W.ground(x, z) < DEEP) return 'edge';
  // too steep: up or down? (W.slopeAt refuses the level ground up to a metre before a sheer face)
  const s = (x - x0) / l, c = (z - z0) / l, y = W.ground(x0, z0) + RISE;
  for (let d = 0.5; d < 2; d += 0.5) if (W.ground(x + s * d, z + c * d) > y) return 'bonk';
  return 'edge';
}
/** how far a charge from where e stands along bearing a gets, by the very steps it will take → { len (m), end: 'bonk' | 'edge' |
 *  null (its whole dur) } */
export function chargeRun(W, e, a) {
  const full = e.p.speed * e.p.dur, s = Math.sin(a), c = Math.cos(a), step = e.p.speed * STEP, X = e.pos.x, Z = e.pos.z;
  for (let l = 0; l < full; l += step) {
    const m = Math.min(full, l + step), end = meets(W, e, X + s * l, Z + c * l, X + s * m, Z + c * m);
    if (!end) continue;
    let lo = l, hi = m;         // where on that step, to 3 cm
    for (let i = 0; i < 2; i++) { const h = (lo + hi) / 2; if (meets(W, e, X + s * lo, Z + c * lo, X + s * h, Z + c * h)) hi = h; else lo = h; }
    return { len: lo, end };
  }
  return { len: full, end: null };
}
/** the drawn lane's width, and how far past the end of the run its body still touches Pip (m) */
export const laneWidth = (e) => 2 * (e.r + G.player.r + PAD);
const touchAhead = (e) => e.r + G.player.r + TOUCH;
function dropLane(e) { if (e.lane && G.fx) G.fx.ground.remove(e.lane); e.lane = null; }
/** the lane where it would go now: from its body along a, over the ground */
function layLane(e, a) {
  if (!G.fx) return;
  const W = G.world, len = chargeRun(W, e, a).len + touchAhead(e);
  if (!e.lane || !e.lane.active) { e.lane = G.fx.ground.stripe(e.pos.x, W.ground(e.pos.x, e.pos.z), e.pos.z, a, len, laneWidth(e), { end: true }); e.lane.owner = e; }
  G.fx.ground.layStripe(e.lane, W, e.pos.x, e.pos.z, a, len);
}
/** over on its back, legs waving: free hits */
function flip(e) {
  dropLane(e);
  e.state = 'flip'; e.st = e.p.bonkOpen; e.opening = true;
  e.knock.set(-Math.sin(e.cd) * 3, -Math.cos(e.cd) * 3);   // it bounces off a little
  const x = e.pos.x + Math.sin(e.cd) * e.r, z = e.pos.z + Math.cos(e.cd) * e.r;
  sfx('bonk', { x, y: e.pos.y + 0.4, z });
  if (G.fx) { G.fx.dust(e.pos.x, e.pos.y, e.pos.z, 8); G.fx.sparks(x, e.pos.y + 0.35, z, 6, 0xffe9a8); }
}
/** a miss, or a stop at the water's edge: it sits and steams */
function cooling(e) { dropLane(e); e.state = 'rest'; e.st = e.p.missCool; }
/** a step the world cut short though meets() saw nothing: did it still go its way? (it brushed along a rock's side, not into
 *  another creature) */
function brushed(e) {
  const s = Math.sin(e.cd), c = Math.cos(e.cd), dx = e.pos.x - e.prev.x, dz = e.pos.z - e.prev.z;
  return dx * s + dz * c > 0.005 && Math.abs(dx * c - dz * s) < 0.002;
}

export default {
  id: 'charger',
  // windup (s); speed (m/s) and dur (s): the charge; reach: it charges from within this (m); guard: raised claws clink a
  // swing from the front through the wind-up and the charge; waterEmerge: a spawn next to water rises out of it; the
  // crab's 0s: bonkOpen (s), stripeLock (s), missCool (s) and scuttle, above; tier: pattern tier (creatures.md#tiers; only
  // 1 is built)
  defaults: { windup: TA.windup.crab, speed: 7, dur: 0.85, reach: TA.reach.crab, guard: true, alt: 0, waterEmerge: true, bonkOpen: 0, stripeLock: 0, missCool: 0, scuttle: false, tier: 1 },
  ranges: { windup: [0.60, 0.90] },
  attack: { wind: 'windup', states: ['windup', 'charge'], kind: 'charge' },
  glint: [0, 0.75, 0.25],
  hurtY: [0, 0.8],
  aura: [1.9, 1.3, 0.5],
  init(e) { e.lane = null; e.wa = e.facing; e.bumpT = 0; },
  update(e, dt, ctx) {
    const { d, toP, active, ready } = ctx, P = e.p;
    let mx = 0, mz = 0;
    if (e.state === 'idle') {
      if (P.scuttle) {
        e.bumpT -= dt;
        // it runs where it looks: round Pip in short arcs, closer from afar, off to get a run-up from close by
        if (e.st <= 0) { e.side = Math.random() < 0.5 ? -1 : 1; e.st = rand(0.7, 1.3); e.wa += rand(-1.2, 1.2); }
        const a = active ? toP + (e.side || 1) * (d > 5 ? 0.5 : d > 3 ? 1.3 : 2.1) : e.wa;
        e.facing = dampAngle(e.facing, a, 6, dt);
        const sp = active ? 2.2 : 1.1;
        mx = Math.sin(e.facing) * sp; mz = Math.cos(e.facing) * sp;
      } else {
        e.facing = dampAngle(e.facing, active ? toP : e.facing, 5, dt);
        if (e.st <= 0) { e.side = Math.random() < 0.5 ? -1 : 1; e.st = rand(0.9, 1.5); }
        const sd = e.side || 1;
        const a = e.facing + Math.PI / 2;
        const sp = active ? 2.2 : 1.2;
        mx = Math.sin(a) * sd * sp; mz = Math.cos(a) * sd * sp;
        if (active && d > 3.5) { mx += Math.sin(toP) * 0.8; mz += Math.cos(toP) * 0.8; }
      }
      if (ready && e.inReach(d) && e.cool <= 0) ctx.token();
    } else if (e.state === 'windup') {
      const locked = P.stripeLock > 0 && e.st <= P.stripeLock;
      if (!locked) e.facing = dampAngle(e.facing, toP, 10, dt);
      if (P.stripeLock > 0) { layLane(e, e.facing); if (e.lane) e.lane.flash = locked ? 1 : 0; }
      if (e.st <= 0) { e.state = 'charge'; e.st = P.dur; e.cd = e.facing; sfx('scuttle', { x: e.pos.x, y: e.pos.y + 0.3, z: e.pos.z }); }
    } else if (e.state === 'charge') {
      mx = Math.sin(e.cd) * P.speed; mz = Math.cos(e.cd) * P.speed;
      if (Math.random() < 0.4) G.fx.dust(e.pos.x, e.pos.y, e.pos.z, 1, 0xf6e2b0);
      if (P.stripeLock > 0) {
        // a hit slows it, but it never leaves the drawn lane, sideways or past its end
        const back = Math.min(0, e.knock.x * Math.sin(e.cd) + e.knock.y * Math.cos(e.cd));
        e.knock.set(Math.sin(e.cd) * back, Math.cos(e.cd) * back);
      }
      const hit = P.bonkOpen > 0 ? meets(G.world, e, e.pos.x, e.pos.z, e.pos.x + mx * dt, e.pos.z + mz * dt) : null;
      if (hit) { mx = mz = 0; if (hit === 'bonk') flip(e); else cooling(e); }
      else if (e.st <= 0) { if (P.missCool > 0) { mx = mz = 0; cooling(e); } else { e.state = 'rest'; e.st = 0.85; } }
    } else if (e.state === 'rest') {
      if (P.missCool > 0 && Math.random() < 0.15) G.fx.dust(e.pos.x, e.pos.y + 0.3, e.pos.z, 1, 0xfff6ea);   // steam
      if (e.st <= 0) { e.state = 'idle'; e.cool = rand(2, 3); }
    } else if (e.state === 'flip') {
      if (e.st <= 0) { e.state = 'idle'; e.st = 0; e.opening = false; e.cool = rand(1.4, 2.2); }
    }
    ctx.mx = mx; ctx.mz = mz;
  },
  render(e, alpha, time, k) {
    const n = k.n, up = e.state === 'windup' || e.state === 'charge';
    if (e.p.scuttle) { poseBeetle(e, time, k); return; }
    if (n.clawL) {
      const open = e.state === 'windup' ? 0.25 * Math.abs(Math.sin(time * 14)) : 0;
      n.clawL.rotation.z = up ? -0.75 - open + Math.sin(time * 30) * 0.05 : Math.sin(time * 4) * 0.15;
      n.clawR.rotation.z = up ? 0.75 + open - Math.sin(time * 30) * 0.05 : -Math.sin(time * 4 + 1) * 0.15;
      n.clawL.rotation.x = up ? -0.6 : 0; n.clawR.rotation.x = up ? -0.6 : 0;
    }
    if (n.legs) n.legs.rotation.z = Math.sin(time * 18) * 0.06;
    if (n.body) n.body.position.y = Math.abs(Math.sin(time * 18)) * 0.03 + (e.state === 'windup' ? 0.06 * k.wind : 0);
  },
  hooks: {
    // a charge into a wall or a rock ends in a bonk and a longer rest (with bonkOpen, update has flipped it already: what is
    // left is another critter in the way, which it only cools from)
    onBlocked: (e) => {
      if (e.state === 'charge') { if (e.p.bonkOpen > 0) { if (!brushed(e)) cooling(e); return; } e.state = 'rest'; e.st = 0.9; G.fx.dust(e.pos.x, e.pos.y, e.pos.z, 4); }
      // (scuttling into something it turns round, once: the turn takes a moment; S-091b: with something else close behind it, too, it takes a way out to the side, or it would go to and fro between the two)
      else if (e.p.scuttle && e.state === 'idle' && e.bumpT <= 0) { e.bumpT = 0.9; e.wa = e.facing + Math.PI + rand(-0.7, 0.7); if (!freeAhead(G.world, e, e.wa, ROOM)) e.wa = SIDES.map((s) => e.facing + s).find((a) => freeAhead(G.world, e, a, ROOM)) ?? e.wa; e.side = -(e.side || 1); e.st = rand(0.9, 1.4); }
    },
    hurtsOnContact: (e, s) => s === 'charge',
    guarding: (e, a) => e.p.guard && (e.state === 'charge' || e.state === 'windup') && Math.abs(angDiff(e.facing, a)) < 1.0,
    emergeFx: (e, kind, x, y, z, fx) => { if (kind !== 'ground') return false; fx.dust(x, y, z, 10, 0xf6e2b0); return true; },
    onWind: (e) => { if (e.p.stripeLock > 0) { dropLane(e); layLane(e, e.facing); } },
    onRemove: dropLane,   // (a poof removes it too)
  },
};

/** the beetle's poses, on its body node (so a GLB takes them too): the patter of its two sets of legs; the wind-up, back
 *  legs dug in and its front up so the hot belly shows; the charge, nose down; the flip, legs waving */
function poseBeetle(e, time, k) {
  const n = k.n, b = n.body, st = e.state, w = k.wind, calm = !!(G.settings && G.settings.get('reduceMotion'));
  const run = st === 'charge' ? 1 : st === 'idle' && !e.emerging ? 0.6 : 0;
  const pat = Math.sin(time * (st === 'charge' ? 42 : 20) + e.ph);
  let pitch = 0, roll = 0, y = Math.abs(pat) * 0.02 * run, z = 0, legs = pat * 0.42 * run, glow = 0.85 + 0.15 * Math.sin(time * 3 + e.ph);
  if (st === 'windup') {
    const up = Ease.outBack(Math.min(1, w * 2.2));
    pitch = -0.42 * up; z = -0.07 * up; y = 0.05 * up;
    roll = calm ? 0 : Math.sin(time * 46) * 0.035 * w;
    legs = pat * 0.12 * w;
    glow = 1.1 + 0.9 * w + (calm ? 0 : 0.3 * Math.sin(time * 22) * w);   // it glows brighter and brighter, pulsing (Motion comfort: no pulse)
  } else if (st === 'charge') { pitch = 0.1; glow = 1.9; } else if (st === 'rest') glow = 0.7 + 0.5 * clamp(e.st / (e.p.missCool || 1), 0, 1);
  else if (st === 'flip') {
    const t = e.p.bonkOpen - e.st, over = Ease.outCubic(clamp(t / FLIP_T, 0, 1)), back = clamp((RIGHT_T - e.st) / RIGHT_T, 0, 1);
    const lie = over * (1 - back);
    roll = Math.PI * over + Math.PI * Ease.inOutCubic(back) + Math.sin(time * 9) * 0.16 * lie;   // rocks on its dome
    y = 0.55 * lie + 0.35 * Math.sin(Math.PI * clamp(t / FLIP_T, 0, 1)) + 0.3 * Math.sin(Math.PI * back);
    legs = Math.sin(time * 17 + e.ph) * 0.6;
    glow = 1.1;
  }
  if (st === 'announce') glow = 1.6;
  if (b) { b.position.set(0, y, z); b.rotation.set(pitch, 0, roll); }
  if (n.legsA) { n.legsA.rotation.x = legs; n.legsB.rotation.x = -legs; }
  if (n.head) { n.head.rotation.x = st === 'flip' ? -0.25 : Math.sin(time * 2.2 + e.ph) * 0.05; n.head.rotation.z = st === 'flip' ? Math.sin(time * 11) * 0.2 : 0; }
  if (n.belly) { const m = e.bellyMat || (e.bellyMat = n.belly.children.find((c) => c.isMesh).material); m.userData.glowK.value.x = glow; }
  k.sy += k.breathe * 0.6; k.sx -= k.breathe * 0.4;
}
