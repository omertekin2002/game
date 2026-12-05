// swooper (bat): flutters high and circles Pip, rises (the wind-up), then swoops through him. Bible: creatures.md#archetype-table
import { sfx } from '../core.js';
import { dampAngle, rand, TAU, len2 } from '../util.js';
import { actors as TA } from '../tune.js';

export default {
  id: 'swooper',
  // rise: the wind-up (s); swoopSpeed (m/s) and swoopT (s): the swoop; reach: it swoops from within this (m); alt: its
  // flying height (m); spawnEmerge: a spawn drops in from the sky
  defaults: { rise: TA.windup.bat, swoopSpeed: 8.5, swoopT: 0.55, reach: TA.reach.bat, alt: 1.5, spawnEmerge: 'sky' },
  attack: { wind: 'rise', states: ['rise', 'swoop'], kind: 'lunge' },
  glint: [0, 0.05, 0.24],
  hurtY: [-0.3, 0.38],
  aura: [1.6, 1.25, 0.04],
  update(e, dt, ctx) {
    const { pl, d, toP, active, ready } = ctx, P = e.p;
    let mx = 0, mz = 0;
    e.ph += dt;
    if (e.state === 'idle') {
      if (active) {
        e.orbitA = (e.orbitA ?? toP + Math.PI) + dt * 0.9;
        const tx = pl.pos.x + Math.sin(e.orbitA) * 4, tz = pl.pos.z + Math.cos(e.orbitA) * 4;
        const a = Math.atan2(tx - e.pos.x, tz - e.pos.z), l = len2(tx - e.pos.x, tz - e.pos.z);
        const sp = Math.min(3.6, l * 2);
        mx = Math.sin(a) * sp; mz = Math.cos(a) * sp;
        e.facing = dampAngle(e.facing, toP, 6, dt);
        if (ready && e.cool <= 0 && e.inReach(d)) {
          // prefer to swoop from inside the view: wait for the orbit to bring it round, then announce anyway
          e.waitT = (e.waitT || 0) + dt;
          if (!e.offView() || e.waitT > TA.batWait) ctx.token();
        }
      } else {
        e.wa = (e.wa ?? rand(0, TAU)) + rand(-1, 1) * dt;
        mx = Math.sin(e.wa) * 1.4; mz = Math.cos(e.wa) * 1.4;
        e.facing = dampAngle(e.facing, e.wa, 4, dt);
      }
      e.alt = P.alt + Math.sin(e.ph * 3) * 0.25;
    } else if (e.state === 'rise') {
      e.alt = 2.1; e.facing = dampAngle(e.facing, toP, 12, dt);
      if (e.st <= 0) { e.state = 'swoop'; e.st = P.swoopT; e.sw = toP; sfx('swoop', { x: e.pos.x, y: e.pos.y + 2, z: e.pos.z }); }
    } else if (e.state === 'swoop') {
      mx = Math.sin(e.sw) * P.swoopSpeed; mz = Math.cos(e.sw) * P.swoopSpeed; e.alt = 0.55;
      if (e.st <= 0) { e.state = 'recover'; e.st = 0.6; }
    } else if (e.state === 'recover') {
      e.alt = P.alt; mx = Math.sin(e.sw) * 1.5; mz = Math.cos(e.sw) * 1.5;
      if (e.st <= 0) { e.state = 'idle'; e.cool = rand(2.5, 3.5); }
    }
    ctx.mx = mx; ctx.mz = mz;
  },
  render(e, alpha, time, k) {
    const n = k.n, folded = e.state === 'rise';
    const f = e.state === 'swoop' ? 22 : 14;
    if (n.wingL) {
      // wings fold back during the rise (a dart-shaped silhouette), flap hard in the swoop
      n.wingL.rotation.z = folded ? 1.25 + Math.sin(time * 30) * 0.08 : Math.sin(time * f + e.ph) * 0.9;
      n.wingR.rotation.z = folded ? -1.25 - Math.sin(time * 30) * 0.08 : -Math.sin(time * f + e.ph) * 0.9;
    }
    if (n.body) n.body.rotation.x = e.state === 'swoop' ? 0.6 : folded ? -0.35 * k.wind : 0.1;
  },
  hooks: {
    windup: (e) => e.p.rise,
    onWind: (e) => { e.waitT = 0; },
    hurtsOnContact: (e, s) => s === 'swoop',
    // a hit breaks off the attack
    onHit: (e) => { e.state = 'recover'; e.st = 0.5; e.sw = e.dv = e.facing; },
  },
};
