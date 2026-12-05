// charger (crab): sidles, raises its claws (the wind-up), then charges in a straight line; a raised claw guards a swing
// from the front (the C chop breaks through). Bible: creatures.md#archetype-table
import { G, sfx } from '../core.js';
import { dampAngle, rand, angDiff } from '../util.js';
import { actors as TA } from '../tune.js';

export default {
  id: 'charger',
  // windup (s); speed (m/s) and dur (s): the charge; reach: it charges from within this (m); guard: raised claws clink a
  // swing from the front through the wind-up and the charge; waterEmerge: a spawn next to water rises out of it
  defaults: { windup: TA.windup.crab, speed: 7, dur: 0.85, reach: TA.reach.crab, guard: true, alt: 0, waterEmerge: true },
  attack: { wind: 'windup', states: ['windup', 'charge'], kind: 'charge' },
  glint: [0, 0.75, 0.25],
  hurtY: [0, 0.8],
  aura: [1.9, 1.3, 0.5],
  update(e, dt, ctx) {
    const { d, toP, active, ready } = ctx, P = e.p;
    let mx = 0, mz = 0;
    if (e.state === 'idle') {
      e.facing = dampAngle(e.facing, active ? toP : e.facing, 5, dt);
      if (e.st <= 0) { e.side = Math.random() < 0.5 ? -1 : 1; e.st = rand(0.9, 1.5); }
      const sd = e.side || 1;
      const a = e.facing + Math.PI / 2;
      const sp = active ? 2.2 : 1.2;
      mx = Math.sin(a) * sd * sp; mz = Math.cos(a) * sd * sp;
      if (active && d > 3.5) { mx += Math.sin(toP) * 0.8; mz += Math.cos(toP) * 0.8; }
      if (ready && e.inReach(d) && e.cool <= 0) ctx.token();
    } else if (e.state === 'windup') {
      e.facing = dampAngle(e.facing, toP, 10, dt);
      if (e.st <= 0) { e.state = 'charge'; e.st = P.dur; e.cd = e.facing; sfx('scuttle', { x: e.pos.x, y: e.pos.y + 0.3, z: e.pos.z }); }
    } else if (e.state === 'charge') {
      mx = Math.sin(e.cd) * P.speed; mz = Math.cos(e.cd) * P.speed;
      if (Math.random() < 0.4) G.fx.dust(e.pos.x, e.pos.y, e.pos.z, 1, 0xf6e2b0);
      if (e.st <= 0) { e.state = 'rest'; e.st = 0.85; }
    } else if (e.state === 'rest') {
      if (e.st <= 0) { e.state = 'idle'; e.cool = rand(2, 3); }
    }
    ctx.mx = mx; ctx.mz = mz;
  },
  render(e, alpha, time, k) {
    const n = k.n, up = e.state === 'windup' || e.state === 'charge';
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
    // a charge into a wall or a rock ends in a bonk and a longer rest
    onBlocked: (e) => { if (e.state === 'charge') { e.state = 'rest'; e.st = 0.9; G.fx.dust(e.pos.x, e.pos.y, e.pos.z, 4); } },
    hurtsOnContact: (e, s) => s === 'charge',
    guarding: (e, a) => e.p.guard && (e.state === 'charge' || e.state === 'windup') && Math.abs(angDiff(e.facing, a)) < 1.0,
    emergeFx: (e, kind, x, y, z, fx) => { if (kind !== 'ground') return false; fx.dust(x, y, z, 10, 0xf6e2b0); return true; },
  },
};
