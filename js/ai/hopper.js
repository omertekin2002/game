// hopper (slime): hops after Pip; within an attack hop of him it crouches (the wind-up), then hops at him. The hop only
// hurts once it has been airborne harmGate s, which is the telegraph's lead. Bible: creatures.md#archetype-table
import { G, sfx } from '../core.js';
import { clamp, dampAngle, rand, TAU } from '../util.js';
import { actors as TA } from '../tune.js';

export default {
  id: 'hopper',
  // crouch: the attack's wind-up (s); harmGate: airborne this long before the hop hurts; hopSpeed (m/s) and hopT (s):
  // the attack hop; reach: the attack starts within this (m); rest: the pause after a hop while Pip is noticed (s)
  defaults: { crouch: TA.windup.slime, harmGate: TA.slimeHopGate, hopSpeed: 4.4, hopT: 0.46, reach: TA.reach.slime, rest: [0.35, 0.7], alt: 0, bushy: true },
  attack: { wind: 'crouch', states: ['crouch', 'hop'], kind: 'lunge' },
  glint: [0, 0.78, 0.1],
  hurtY: [0, 0.74],
  aura: [1.75, 1.3, 0.48],
  update(e, dt, ctx) {
    const { d, toP, active, ready } = ctx, P = e.p;
    let mx = 0, mz = 0;
    if (e.state === 'idle') {
      e.facing = dampAngle(e.facing, active ? toP : e.facing, 6, dt);
      if (e.st <= 0) {
        // within an attack hop of Pip: attack (token → telegraph → crouch); out of reach: a plain approach hop (no
        // token, telegraph or chirp, like the old slime); not noticed / dizzy: wander
        const hop = (side, near) => { e.state = 'crouch'; e.st = 0.3; e.hopAttack = false; e.hopSide = side; e.hopNear = near; };
        if (ready && e.inReach(d)) { if (!ctx.token() && Math.random() < 0.5) hop(true, false); }
        else hop(false, ready);
      }
    } else if (e.state === 'crouch') {
      e.squash = Math.min(1, e.squash + dt * (e.hopAttack ? 4 : 6));
      if (e.hopAttack || e.hopNear) e.facing = dampAngle(e.facing, toP, 10, dt);
      if (e.st <= 0) {
        e.state = 'hop'; e.st = P.hopT; e.hopT = 0;
        // an attack hop goes at Pip; an approach hop lands about 1.7 m short of him; a tokenless slime in reach hops
        // sideways around him; an idle one wanders
        const a = e.hopAttack ? toP + rand(-0.2, 0.2) : e.hopSide ? toP + (Math.random() < 0.5 ? 1.4 : -1.4) : e.hopNear ? toP + rand(-0.3, 0.3) : rand(0, TAU);
        const sp = e.hopAttack ? P.hopSpeed : e.hopNear ? clamp((d - 1.7) / P.hopT, 1.8, P.hopSpeed) : 1.8;
        e.vel.set(Math.sin(a) * sp, Math.cos(a) * sp);
        if (e.hopAttack || e.hopNear) e.facing = a;
        sfx('boing', { x: e.pos.x, y: e.pos.y + 0.3, z: e.pos.z, vol: e.hopAttack ? 1 : 0.6 });
      }
    } else if (e.state === 'hop') {
      e.hopT += dt;
      e.hop = Math.sin((e.hopT / P.hopT) * Math.PI) * 0.6;
      mx = e.vel.x; mz = e.vel.y;
      if (e.st <= 0) { e.state = 'idle'; e.st = active ? rand(P.rest[0], P.rest[1]) : rand(0.8, 1.6); e.hop = 0; e.squash = 1; e.hopAttack = e.hopNear = false; G.fx.dust(e.pos.x, e.pos.y, e.pos.z, 3, 0xd8f0b0); }
    }
    ctx.mx = mx; ctx.mz = mz;
  },
  render(e, alpha, time, k) {
    if (e.state === 'hop') { k.sy += 0.22 * Math.sin((e.hopT / e.p.hopT) * Math.PI); k.sx -= 0.1; }
    if (k.wind) { const sh = Math.sin(time * 60) * 0.03 * k.wind; k.sx += sh; }
    k.sy += k.breathe; k.sx -= k.breathe;
  },
  hooks: {
    windup: (e) => e.p.crouch,
    // a crouch / hop is an attack only when it took a token (an approach hop is neither)
    armed: (e) => e.hopAttack,
    onAttackStart: (e) => { e.hopAttack = true; },
    lead: (e) => e.p.harmGate,
    hurtsOnContact: (e, s) => s === 'hop' && e.hopAttack && e.hopT >= e.p.harmGate,
    // a hit cancels the hop or the crouch (its wind-up)
    onHit: (e) => { if (e.state === 'hop' || e.state === 'crouch') { e.state = 'idle'; e.st = 0.5; e.hop = 0; e.hopAttack = e.hopNear = false; } },
  },
};
