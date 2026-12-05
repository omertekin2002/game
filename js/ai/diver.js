// diver (bee): zig-zags after Pip, rears back to aim (the wind-up), then dives in a straight line. Bible: creatures.md#archetype-table
import { sfx } from '../core.js';
import { dampAngle, rand, TAU, Ease } from '../util.js';
import { actors as TA } from '../tune.js';

export default {
  id: 'diver',
  // aim: the wind-up (s); diveSpeed (m/s) and diveT (s): the dive; reach: it dives from within this (m); alt: its
  // flying height (m); spawnEmerge: a spawn drops in from the sky
  defaults: { aim: TA.windup.bee, diveSpeed: 9, diveT: 0.45, reach: TA.reach.bee, alt: 1.0, spawnEmerge: 'sky', bushy: true },
  attack: { wind: 'aim', states: ['aim', 'dive'], kind: 'lunge' },
  glint: [0, -0.2, -0.22],
  hurtY: [-0.25, 0.4],
  aura: [1.4, 1.2, 0.06],
  update(e, dt, ctx) {
    const { d, toP, active, ready } = ctx, P = e.p;
    let mx = 0, mz = 0;
    e.ph += dt;
    if (e.state === 'idle') {
      const base = active ? toP : (e.wa = (e.wa ?? rand(0, TAU)) + rand(-1, 1) * dt);
      const zig = Math.sin(e.ph * 4) * 1.1;
      const a = base + zig;
      const sp = active ? (d > 3 ? 2.6 : 0.6) : 1.2;
      mx = Math.sin(a) * sp; mz = Math.cos(a) * sp;
      e.facing = dampAngle(e.facing, active ? toP : base, 6, dt);
      e.alt = P.alt + Math.sin(e.ph * 5) * 0.12;
      if (ready && e.inReach(d) && e.cool <= 0) ctx.token();
    } else if (e.state === 'aim') {
      e.facing = dampAngle(e.facing, toP, 14, dt); e.dv = e.facing;
      e.alt = 1.3;
      if (e.st <= 0) { e.state = 'dive'; e.st = P.diveT; sfx('zip', { x: e.pos.x, y: e.pos.y + 1.2, z: e.pos.z }); }
    } else if (e.state === 'dive') {
      mx = Math.sin(e.dv) * P.diveSpeed; mz = Math.cos(e.dv) * P.diveSpeed; e.alt = 0.5;
      if (e.st <= 0) { e.state = 'recover'; e.st = 0.7; }
    } else if (e.state === 'recover') {
      e.alt = P.alt;
      if (e.st <= 0) { e.state = 'idle'; e.cool = rand(2.6, 3.6); }
    }
    ctx.mx = mx; ctx.mz = mz;
  },
  render(e, alpha, time, k) {
    const n = k.n, f = e.state === 'aim' ? 70 : 40;
    if (n.wingL) { n.wingL.rotation.z = Math.sin(time * f) * 0.7; n.wingR.rotation.z = -Math.sin(time * f) * 0.7; }
    if (n.body) {
      // rears back (nose up, stinger tucked forward) through the aim, dives nose-first
      n.body.rotation.x = e.state === 'dive' ? 0.7 : e.state === 'aim' ? -0.9 * Ease.outCubic(k.wind) : 0;
      n.body.position.x = e.state === 'aim' ? Math.sin(time * 60) * 0.03 : 0;
    }
  },
  hooks: {
    windup: (e) => e.p.aim,
    hurtsOnContact: (e, s) => s === 'dive',
    // a hit breaks off the attack
    onHit: (e) => { e.state = 'recover'; e.st = 0.5; e.sw = e.dv = e.facing; },
  },
};
