// lobber (snowpuff): floats low, keeps 5-9 m from Pip, lifts a snowball overhead (the wind-up) and lobs it in a flat arc
// at his chest with a landing reticle. Bible: creatures.md#archetype-table
import { G, sfx } from '../core.js';
import { clamp, dampAngle, rand, TAU, Ease } from '../util.js';
import { actors as TA } from '../tune.js';
import { projectileBuilt } from '../models.js';
import { projectileMat, sharedOutline, meshWithOutline } from '../toon.js';

/** a flat throw at Pip's chest (flight clamp(d / snowK, flight), apex ≲ 1.6 m over the eye) with a landing reticle,
 *  from h m over the body origin (the kiter's lob uses it too, with the TUNE numbers) */
export function throwSnowball(e, d, P = e.p, h = 1.05) {
  const pl = G.player, g = 9;
  const x0 = e.pos.x, y0 = e.pos.y + e.altCur + h, z0 = e.pos.z;
  const T = clamp(d / P.snowK, P.flight[0], P.flight[1]);
  const yT = pl.pos.y + 0.5, ang = Math.atan2(pl.pos.x - x0, pl.pos.z - z0);
  const vy = (g * T) / 2 + (yT - y0) / T;
  G.game.spawnProjectile('snowball', x0, y0, z0, ang, d / T, { vy, grav: g, target: { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z, T }, whistle: true });
  sfx('throw', { x: x0, y: y0, z: z0 });
  e.squash = -0.6;
}

export default {
  id: 'lobber',
  // windup (s); range: it throws from within this (m); snowK and flight: the flight time clamp(d / snowK, flight) (s);
  // volley: balls per throw (only 1 is built; tiers add more); alt: its float height (m); groundMove: it floats but
  // moves like a walker (ledges, water); groundHit: a sword counts it as a ground critter
  defaults: { windup: TA.windup.snowpuff, range: TA.reach.snowpuff, snowK: TA.snowK, flight: TA.snowT, volley: 1, alt: 0.35, groundMove: true, groundHit: true },
  attack: { wind: 'windup', states: ['windup'], kind: 'shot' },
  glint: [0, 1.15, 0],
  hurtY: [-0.14, 0.94],
  aura: [1.65, 1.65, 0.47],
  update(e, dt, ctx) {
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
    k.sy += k.breathe + 0.12 * k.wind; k.sx += k.breathe - 0.05 * k.wind;
    // lifts a snowball overhead through the wind-up
    if (e.state === 'windup' || e.heldBall) {
      if (!e.heldBall) {
        e.heldBall = meshWithOutline(projectileBuilt('snowball'), projectileMat(), sharedOutline('char'), { cast: false });
        e.heldBall.position.set(0, 1.05, 0);
        e.root.add(e.heldBall);
      }
      const s = e.state === 'windup' ? Ease.outBack(Math.min(1, k.wind * 1.6)) : 0;
      e.heldBall.visible = s > 0.01;
      e.heldBall.scale.setScalar(Math.max(0.001, s));
    }
  },
  hooks: {
    // a hit cancels the throw's wind-up
    onHit: (e) => { if (e.state === 'windup') { e.state = 'idle'; e.cool = rand(0.8, 1.2); } },
    // from the sky: a ring of snow puffs spiralling in, and it pops to size instead of dropping at full size
    emergeFx: (e, kind, x, y, z, fx) => {
      if (kind !== 'sky') return false;
      for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; fx.norm.spawn({ x: x + Math.sin(a) * 1.1, y: y + 0.4 + (i % 5) * 0.12, z: z + Math.cos(a) * 1.1, vx: -Math.sin(a) * 1.4 + Math.cos(a) * 1.6, vy: 0.2, vz: -Math.cos(a) * 1.4 - Math.sin(a) * 1.6, drag: 1.5, life: 0.7, size: 0.13, color: 0xffffff, shape: 3 }); }
      return true;
    },
    emergeScale: (e, kind, t) => (kind === 'sky' ? Ease.outBack(t) : null),
  },
};
