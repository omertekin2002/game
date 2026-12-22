// ghost (S-042): drifts toward Pip at `drift` m/s; within `reach` (3 m) it swells and brightens for `bumpWind` s with a
// rising glass chime (module.cue: the chime starts with the wind-up while the swell eases in, so the sound comes before
// the shape, creatures.md#telegraphs), then bumps `bump` m in `bumpT` s. Unlit it is drawn at `alphaUnlit` opacity
// without its ink outline and hooks.hittable is false: swings pass through with a soft whiff and no hit-stop
// (combat.js swordEnemy); lock-on still keeps it, so the player sees what to light. Lit (game.litAt, js/lights-mod.js)
// it is opaque and hittable. The first time light touches it, it flinches back `shyBack` m in `shyT` s with a squeak
// (once per ghost). It walks with colliders (moveCircle), so it never passes through walls. Unlit ghosts still telegraph
// and still bump. Bible: creatures.md#archetype-table
import { G, sfx } from '../core.js';
import { dampAngle, rand, TAU, Ease } from '../util.js';

const FLOAT = 0.3;   // it floats this high over the ground (m)

/** inside a light source (game.litAt; none registered: unlit), or in a dungeon room that is not dark (S-057, game.roomLit,
 *  js/dungeon-mod.js: the solver lets Pip clear a ghost wave there without the Lantern) */
export const litAt = (x, z) => { const g = G.game; return !!g && ((typeof g.litAt === 'function' && g.litAt(x, z)) || (typeof g.roomLit === 'function' && g.roomLit(x, z))); };

export default {
  id: 'ghost',
  cue: 'ghostChime',
  // drift: its approach (m/s); alphaUnlit: its opacity outside light; bumpWind: the swell, the wind-up (s); bump (m) in
  // bumpT (s): the bump; shyBack (m) in shyT (s): the first-light flinch; reach: it swells within this (m); rest: after a
  // bump (s); tier: pattern tier (creatures.md#tiers; only 1 is built)
  defaults: { drift: 1.2, alphaUnlit: 0.25, bumpWind: 0.65, bump: 3, bumpT: 0.3, shyBack: 1.0, shyT: 0.4, reach: 3, rest: 0.6, tier: 1 },
  ranges: { bumpWind: [0.60, 0.80] },
  attack: { wind: 'swell', states: ['swell', 'bump'], kind: 'lunge' },
  // it floats FLOAT m up (render): the glint, hurt volume and halo ride with it
  glint: [0, 0.75 + FLOAT, 0.3],
  hurtY: [FLOAT, 0.8 + FLOAT],
  // a small halo: its see-through body does not hide the halo's middle the way an opaque body does
  aura: [1.1, 1.1, 0.4 + FLOAT],
  init(e) {
    e.lit = false; e.shied = false; e.shies = 0;
    // see-through: every body material blends (opacity set per frame); the ink hulls show only in light
    for (const m of e.mats) { m.transparent = true; m.depthWrite = false; m.needsUpdate = true; }
    e.hulls = [];
    // drawn after the wind-up halo (renderOrder 1), so the halo glows behind it, not over it
    e.root.traverse((o) => { if (o.isMesh) { o.renderOrder = 2; if (!e.mats.includes(o.material)) e.hulls.push(o); } });
  },
  update(e, dt, ctx) {
    const { d, toP, active, ready } = ctx, P = e.p;
    let mx = 0, mz = 0;
    // light: the first touch makes it flinch back (once); an attack in progress is called off
    const lit = litAt(e.pos.x, e.pos.z);
    if (lit && !e.lit && !e.shied) {
      e.shied = true; e.shies++;
      e.state = 'shy'; e.st = P.shyT; e.shyA = toP + Math.PI;
      sfx('squeak', { x: e.pos.x, y: e.pos.y + 0.6, z: e.pos.z });
    }
    e.lit = lit;
    if (e.state === 'idle') {
      if (active) {
        e.facing = dampAngle(e.facing, toP, 4, dt);
        if (d > 1.2) { mx = Math.sin(toP) * P.drift; mz = Math.cos(toP) * P.drift; }
        if (ready && e.cool <= 0 && e.inReach(d)) ctx.token();
      } else {
        if (e.st <= 0) { e.wa = rand(0, TAU); e.st = rand(1.5, 3); }
        mx = Math.sin(e.wa ?? 0) * P.drift * 0.4; mz = Math.cos(e.wa ?? 0) * P.drift * 0.4;
        e.facing = dampAngle(e.facing, e.wa ?? e.facing, 2, dt);
      }
    } else if (e.state === 'swell') {
      e.facing = dampAngle(e.facing, toP, 8, dt);
      if (e.st <= 0) { e.state = 'bump'; e.st = P.bumpT; e.bumpA = toP; }
    } else if (e.state === 'bump') {
      const sp = P.bump / P.bumpT;
      mx = Math.sin(e.bumpA) * sp; mz = Math.cos(e.bumpA) * sp;
      if (e.st <= 0) { e.state = 'rest'; e.st = P.rest; }
    } else if (e.state === 'rest') {
      if (e.st <= 0) { e.state = 'idle'; e.st = 0; e.cool = rand(1.2, 1.8); }
    } else if (e.state === 'shy') {
      const sp = P.shyBack / P.shyT;
      mx = Math.sin(e.shyA) * sp; mz = Math.cos(e.shyA) * sp;
      if (e.st <= 0) { e.state = 'idle'; e.st = 0; e.cool = Math.max(e.cool, 0.8); }
    }
    ctx.mx = mx; ctx.mz = mz;
  },
  render(e, alpha, time, k) {
    // it floats, bobbing; the swell eases in (slow first, after the chime has started) to ×1.3 and brightens
    e.root.position.y += FLOAT + Math.sin(time * 2.2 + e.ph) * 0.06;
    const sw = e.state === 'swell' ? Ease.inCubic(k.wind) : 0;
    k.sx += 0.3 * sw + k.breathe; k.sy += 0.3 * sw - k.breathe;
    if (e.state === 'shy') { k.sx -= 0.15; k.sy += 0.1; }
    const lit = litAt(e.pos.x, e.pos.z), a = lit ? 1 : Math.min(1, e.p.alphaUnlit + 0.35 * sw);
    for (const m of e.mats) m.opacity = a;
    for (const h of e.hulls) h.visible = lit;
  },
  hooks: {
    windup: (e) => e.p.bumpWind,
    // only inside light: unlit, a swing passes through it (combat.js plays the whiff)
    hittable: (e) => litAt(e.pos.x, e.pos.z),
    hurtsOnContact: (e, s) => s === 'bump',
    // the bump ends at a wall
    onBlocked: (e) => { if (e.state === 'bump') { e.state = 'rest'; e.st = e.p.rest; } },
    // a landed hit calls off the swell
    onHit: (e) => { if (e.state === 'swell' || e.state === 'bump') { e.state = 'rest'; e.st = 0.4; } },
    emergeScale: (e, kind, t) => (kind === 'sky' || kind === 'water' ? null : Ease.outCubic(t)),
    emergeFx: (e, kind, x, y, z, fx) => { for (let i = 0; i < 4; i++) fx.sparkle(x, y + 0.5, z, 0xe8f0ff, 1, 0.3); return true; },
  },
};
