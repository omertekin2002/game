// shooter (mushroom): wanders, then puffs a slow poppable spore at Pip from up to `range` m. Bible: creatures.md#archetype-table
import { G, sfx } from '../core.js';
import { dampAngle, rand, TAU, Ease } from '../util.js';
import { actors as TA } from '../tune.js';

export default {
  id: 'shooter',
  // windup: the puff's wind-up (s); range: it shoots from within this (m); shotSpeed: the spore (m/s); poppable: a
  // swing pops the spore
  defaults: { windup: TA.windup.mushroom, range: TA.reach.mushroom, shotSpeed: 3.2, poppable: true, alt: 0, bushy: true },
  attack: { wind: 'puff', states: ['puff'], kind: 'shot' },
  glint: [0, 0.95, 0.05],
  hurtY: [0, 0.8],
  aura: [1.6, 1.5, 0.52],
  update(e, dt, ctx) {
    const { d, toP, active, ready } = ctx, P = e.p;
    let mx = 0, mz = 0;
    if (e.state === 'idle' || e.state === 'walk') {
      if (e.st <= 0) {
        if (e.state === 'idle') { e.state = 'walk'; e.st = rand(1.0, 1.8); e.wdir = active ? toP + rand(-1, 1) : rand(0, TAU); }
        else { e.state = 'idle'; e.st = rand(0.6, 1.2); }
      }
      if (e.state === 'walk') { mx = Math.sin(e.wdir) * 1.2; mz = Math.cos(e.wdir) * 1.2; e.facing = dampAngle(e.facing, e.wdir, 8, dt); }
      else if (active) e.facing = dampAngle(e.facing, toP, 6, dt);
      if (ready && e.inReach(d) && e.cool <= 0) ctx.token();
    } else if (e.state === 'puff') {
      e.facing = dampAngle(e.facing, toP, 10, dt);
      if (e.st <= 0) {
        G.game.spawnProjectile('spore', e.pos.x + Math.sin(e.facing) * 0.4, e.pos.y + 0.55, e.pos.z + Math.cos(e.facing) * 0.4, toP, P.shotSpeed, { poppable: P.poppable });
        sfx('shoot', { x: e.pos.x, y: e.pos.y + 0.6, z: e.pos.z });
        e.squash = -0.8;
        e.state = 'idle'; e.st = 0.6; e.cool = 2.5;
      }
    }
    ctx.mx = mx; ctx.mz = mz;
  },
  render(e, alpha, time, k) {
    const n = k.n, walk = e.state === 'walk';
    if (n.legL) { n.legL.rotation.x = walk ? Math.sin(time * 12) * 0.6 : 0; n.legR.rotation.x = walk ? -Math.sin(time * 12) * 0.6 : 0; }
    if (n.body) n.body.rotation.z = walk ? Math.sin(time * 12) * 0.08 : 0;
    // the cap inflates to ×1.4 through the wind-up, then the puff squashes it
    if (n.cap) n.cap.scale.setScalar(e.state === 'puff' ? 1 + 0.4 * Ease.outCubic(k.wind) + Math.sin(time * 40) * 0.03 * k.wind : 1 + k.breathe + Math.max(0, -e.squash) * 0.3);
  },
  hooks: {
    // out of the ground: a few sparkles, and it sprouts (scales up) instead of rising
    emergeFx: (e, kind, x, y, z, fx) => { if (kind !== 'ground') return false; for (let i = 0; i < 3; i++) fx.sparkle(x, y + 0.4, z, 0xfff4a0, 1, 0.3); return true; },
    emergeScale: (e, kind, t) => (kind === 'sky' || kind === 'water' ? null : Ease.outBack(t)),
  },
};
