// turret (S-042): never moves (no walk, no knockback, no bump); turns toward Pip at `turn` °/s. Within `range` and lined
// up it draws an aim stripe along its facing for `aim` s, tracking Pip at `turn` °/s until the last `lock` s when the
// bearing locks (stripe brighter), then fires `burst` straight shots (the shipped spore, poppable) at `shot` m/s along it,
// BURST_GAP s apart, then reloads for `reload` s as a gold opening. Always hittable. Placed only (atlas or dungeon
// anchors; js/data.js PLACED_ARCHETYPES): spawn tables never roll it. It notices Pip out to `range`, and a shot flies only as
// far as its stripe is drawn (shotReach). Bible: creatures.md#archetype-table
import { G, sfx } from '../core.js';
import { angDiff, wrapAngle } from '../util.js';
import { actors as TA } from '../tune.js';

const D2R = Math.PI / 180;
const PAD = TA.stripePad;   // 0.15 m: the stripe's margin past the contact width (Pinch's rule)
const SHOT_R = 0.24;        // the spore's radius (entities.js Projectile): the stripe covers the shot's whole contact width
const SHOT_Y = 0.55;        // the shot's height over the ground: inside a standing Pip's body
const BURST_GAP = 0.25;     // between the shots of a burst (s)
const LINED = 1 * D2R;      // it starts an aim only this close to facing Pip (its stripe runs through him)

/** a turn from a toward b of at most step rad */
const turnTo = (a, b, step) => { const d = angDiff(a, b); return wrapAngle(a + Math.max(-step, Math.min(step, d))); };
/** the aim stripe's width: the shot's contact width (its radius plus Pip's, both sides) plus PAD each side */
export const stripeWidth = () => 2 * (SHOT_R + G.player.r + PAD);
function dropStripe(e) { if (e.stripe && G.fx) G.fx.ground.remove(e.stripe); e.stripe = null; }
/** how far the shot flies (m): from its muzzle until its contact width (its radius plus Pip's) meets the stripe's end */
export const shotReach = (e) => Math.max(0, e.p.range - (e.r + 0.1) - SHOT_R - G.player.r);
function fire(e) {
  const P = e.p, a = e.aimA, x = e.aimX + Math.sin(a) * (e.r + 0.1), z = e.aimZ + Math.cos(a) * (e.r + 0.1);
  G.game.spawnProjectile('spore', x, G.world.ground(x, z) + SHOT_Y, z, a, P.shot, { poppable: true, r: SHOT_R, life: shotReach(e) / P.shot });
  sfx('shoot', { x: e.pos.x, y: e.pos.y + 0.6, z: e.pos.z });
  e.squash = -0.6;
}

export default {
  id: 'turret',
  placed: true,
  // turn: how fast it turns toward Pip (°/s); aim: the wind-up, stripe drawn (s); lock: the stripe locks this long before
  // the shot (s); shot: the shot's speed (m/s); burst: shots per aim; reload: the gold opening after a burst (s); range:
  // it aims within this, and the stripe is this long (m); tier: pattern tier (creatures.md#tiers; only 1 is built)
  defaults: { turn: 90, aim: 0.80, lock: 0.30, shot: 10, burst: 1, reload: 1.2, range: 14, tier: 1 },
  ranges: { aim: [0.70, 1.00] },
  attack: { wind: 'aim', states: ['aim', 'fire'], kind: 'shot' },
  glint: [0, 0.6, 0.42],
  hurtY: [0, 0.8],
  aura: [1.7, 1.3, 0.45],
  init(e) { e.stripe = null; e.shots = 0; },
  update(e, dt, ctx) {
    const { d, toP, active, ready } = ctx, P = e.p;
    if (e.state === 'idle') {
      if (active) {
        e.facing = turnTo(e.facing, toP, P.turn * D2R * dt);
        if (ready && e.cool <= 0 && e.inReach(d) && Math.abs(angDiff(e.facing, toP)) < LINED) ctx.token();
      }
    } else if (e.state === 'aim') {
      // turns toward Pip at `turn` °/s with the stripe until the last `lock` s, then locks its bearing and flashes
      if (e.st > P.lock) {
        e.facing = turnTo(e.facing, toP, P.turn * D2R * dt);
        e.aimA = e.facing;
        if (e.stripe) { e.stripe.m.rotation.y = e.aimA; e.stripe.flash = 0; }
      } else if (e.stripe) e.stripe.flash = 1;
      if (e.st <= 0) { e.state = 'fire'; e.st = 0; e.shots = 0; }
    }
    if (e.state === 'fire' && e.st <= 0) {
      fire(e);
      e.shots++;
      e.st = BURST_GAP;
      if (e.shots >= P.burst) { dropStripe(e); e.state = 'reload'; e.st = P.reload; e.opening = true; }
    } else if (e.state === 'reload') {
      if (e.st <= 0) { e.state = 'idle'; e.st = 0; e.opening = false; e.cool = 0.3; }
    }
    ctx.mx = 0; ctx.mz = 0;
  },
  render(e, alpha, time, k) {
    k.sy += k.breathe * 0.5; k.sx -= k.breathe * 0.5;
    if (e.state === 'aim') { k.sy -= 0.1 * k.wind; k.sx += 0.06 * k.wind; }   // hunkers down to aim
  },
  hooks: {
    windup: (e) => e.p.aim,
    anchored: () => true,
    // it notices Pip as far out as it aims (the shared TA.notice is shorter than `range`)
    noticeRange: (e) => Math.max(e.p.range, 0),
    // the stripe goes down along its facing as the aim starts; aim tracks until `lock` s before firing
    onWind: (e) => {
      e.aimA = e.facing; e.aimX = e.pos.x; e.aimZ = e.pos.z;
      dropStripe(e);
      if (G.fx) { e.stripe = G.fx.ground.stripe(e.pos.x, G.world.ground(e.pos.x, e.pos.z), e.pos.z, e.aimA, e.p.range, stripeWidth(), { end: true }); e.stripe.owner = e; }
    },
    onPoof: (e) => dropStripe(e),
    onRemove: (e) => dropStripe(e),
  },
};
