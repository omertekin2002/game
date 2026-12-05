// shield (S-041): turns to face Pip at `turn` °/s behind a guard: a swing within ±guardArc° of its facing clinks (the
// crab's clink path: EV.CLINK, no damage), one from behind always lands, and the C chop breaks the guard from any side
// and staggers it for `stagger` s (a gold opening). Its attack is a short bash: a stripe `bash` m long and as wide as
// the body plus Pip's radius plus PAD (each side) drawn for `bashWind` s, then a `bashT` s lunge that hurts exactly
// inside it. Bible: creatures.md#archetype-table
import { G, sfx } from '../core.js';
import { angDiff, rand, TAU, wrapAngle } from '../util.js';
import { actors as TA } from '../tune.js';

const D2R = Math.PI / 180;
const PAD = TA.stripePad;   // 0.15 m: the stripe's margin past the contact width (Pinch's rule)

/** a turn from a toward b of at most step rad */
const turnTo = (a, b, step) => { const d = angDiff(a, b); return wrapAngle(a + Math.max(-step, Math.min(step, d))); };
/** a lunge stripe `len` m long (the bash; S-042 the mimic's bite): its half width, and how far the body lunges so its
 *  contact reach ends at the stripe's end */
export function lungeShape(e, len) {
  const pr = G.player.r, half = e.r + pr + PAD;
  return { half, lunge: Math.max(0, len - half), reach0: half };
}
/** Pip is inside the drawn stripe (from (x0, z0) along a, len m long, S = lungeShape), up to the body's reach so far
 *  (what you see is what hits), and not above it */
export function inLunge(e, pl, x0, z0, a, len, S) {
  const dx = pl.pos.x - x0, dz = pl.pos.z - z0, s = Math.sin(a), c = Math.cos(a);
  const u = dx * s + dz * c, v = dx * c - dz * s;
  const along = Math.hypot(e.pos.x - x0, e.pos.z - z0) + S.reach0;
  return Math.abs(v) <= S.half && u >= 0 && u <= Math.min(len, along) && pl.pos.y - e.pos.y < TA.bodyH;
}
const bashShape = (e) => lungeShape(e, e.p.bash);
function dropStripe(e) { if (e.stripe && G.fx) G.fx.ground.remove(e.stripe); e.stripe = null; }

export default {
  id: 'shield',
  // turn: how fast it turns to face Pip (°/s); bashWind: the bash's wind-up, stripe drawn (s); bash: the stripe's length
  // (m); bashT: the lunge (s); guardArc: a swing within ± this of its facing clinks (°); stagger: the C chop's opening
  // (s); walk: its approach (m/s); tier: pattern tier (creatures.md#tiers; only 1 is built)
  defaults: { turn: 120, bashWind: 0.65, bash: 1.8, bashT: 0.25, guardArc: 60, stagger: 1.0, walk: 1.5, tier: 1 },
  ranges: { turn: [90, 150] },
  attack: { wind: 'bashWind', states: ['bashWind', 'bash'], kind: 'charge' },
  glint: [0, 0.55, 0.42],
  hurtY: [0, 0.8],
  aura: [1.8, 1.3, 0.45],
  update(e, dt, ctx) {
    const { pl, d, toP, active, ready } = ctx, P = e.p;
    let mx = 0, mz = 0;
    if (e.state === 'idle') {
      if (active) {
        e.facing = turnTo(e.facing, toP, P.turn * D2R * dt);
        // closes in, guard up, until Pip is well inside the bash
        if (d > P.bash * 0.7) { mx = Math.sin(toP) * P.walk; mz = Math.cos(toP) * P.walk; }
        if (ready && e.cool <= 0 && d <= P.bash && Math.abs(angDiff(e.facing, toP)) < 0.35) ctx.token();
      } else {
        if (e.st <= 0) { e.wa = rand(0, TAU); e.st = rand(1.2, 2.2); }
        e.facing = turnTo(e.facing, e.wa ?? e.facing, P.turn * D2R * dt);
        mx = Math.sin(e.facing) * 0.8; mz = Math.cos(e.facing) * 0.8;
      }
    } else if (e.state === 'bashWind') {
      // the stripe is down: the shield holds its line; the stripe locks (flashes) for its last TA.stripeLock s
      if (e.stripe) e.stripe.flash = e.st <= TA.stripeLock ? 1 : 0;
      if (e.st <= 0) {
        e.state = 'bash'; e.st = P.bashT; e.bashHit = false;
        sfx('scuttle', { x: e.pos.x, y: e.pos.y + 0.3, z: e.pos.z });
      }
    } else if (e.state === 'bash') {
      const S = bashShape(e), sp = S.lunge / P.bashT;
      mx = Math.sin(e.bashA) * sp; mz = Math.cos(e.bashA) * sp;
      // Pip hurts only inside the drawn stripe, up to the body's reach so far (what you see is what hits)
      if (!e.bashHit && inLunge(e, pl, e.bashX, e.bashZ, e.bashA, P.bash, S)) {
        e.bashHit = true;
        G.game.playerHurt(1, e.pos.x, e.pos.z);
      }
      if (Math.random() < 0.4 && G.fx) G.fx.dust(e.pos.x, e.pos.y, e.pos.z, 1);
      if (e.st <= 0) { e.state = 'rest'; e.st = 0.6; dropStripe(e); }
    } else if (e.state === 'rest') {
      if (e.st <= 0) { e.state = 'idle'; e.st = 0; e.cool = rand(1.4, 2.2); }
    } else if (e.state === 'stagger') {
      if (e.st <= 0) { e.state = 'idle'; e.st = 0; e.opening = false; e.cool = rand(0.8, 1.2); }
    }
    ctx.mx = mx; ctx.mz = mz;
  },
  render(e, alpha, time, k) {
    k.sy += k.breathe; k.sx -= k.breathe;
    if (e.state === 'bashWind') { k.sy -= 0.12 * k.wind; k.sx += 0.08 * k.wind; }   // hunkers down behind its guard
    if (e.state === 'stagger') e.root.rotation.z = Math.sin(time * 14) * 0.18;     // wobbles, dizzy
    else e.root.rotation.z = 0;
  },
  hooks: {
    windup: (e) => e.p.bashWind,
    // the stripe goes down along its facing as the wind-up starts and does not follow Pip
    onWind: (e) => {
      const S = bashShape(e);
      e.bashA = e.facing; e.bashX = e.pos.x; e.bashZ = e.pos.z;
      dropStripe(e);
      if (G.fx) { e.stripe = G.fx.ground.stripe(e.pos.x, G.world.ground(e.pos.x, e.pos.z), e.pos.z, e.bashA, e.p.bash, S.half * 2, { end: true }); e.stripe.owner = e; }
    },
    // the bash ends at a wall
    onBlocked: (e) => { if (e.state === 'bash') { e.state = 'rest'; e.st = 0.8; dropStripe(e); } },
    // a swing from the front (within ±guardArc° of its facing) clinks; a staggered shield has no guard
    guarding: (e, a) => e.state !== 'stagger' && Math.abs(angDiff(e.facing, a)) <= e.p.guardArc * D2R,
    // the C chop staggers it (gold); any landed hit cancels the bash's wind-up
    onHit: (e, brk) => {
      if (brk) { dropStripe(e); e.state = 'stagger'; e.st = e.p.stagger; e.opening = true; return; }
      if (e.state === 'bashWind') { dropStripe(e); e.state = 'idle'; e.st = 0; e.cool = rand(0.6, 1.0); }
    },
    onPoof: (e) => dropStripe(e),
  },
};
