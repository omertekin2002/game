// kiter (S-041): keeps its distance inside `band`: closer than band[0] it retreats at `retreat` m/s (slower than Pip
// runs) along walkable ground, never off a ledge, into water or an arena, nor through a collider; further than band[1]
// it closes in. From inside its band it throws after a `throwWind` s tell: a straight shot (the shipped spore, its glint
// at the wind-up) at `shotSpeed`, or with `lob` the lobber's snowball and landing reticle. Cornered: while its retreat
// has been blocked (a wall, cliff, water or arena edge) for `cornerT` s it sits dizzy for `dizzy` s, a gold opening.
// Bible: creatures.md#archetype-table
import { G, sfx } from '../core.js';
import { dampAngle, rand, TAU } from '../util.js';
import { actors as TA } from '../tune.js';
import { throwSnowball } from './lobber.js';
import { goesUnder } from '../phys.js';

const LEDGE = 0.6;              // a retreat step never drops (or climbs) more than this (m)
const FAN = [0, 0.5, -0.5, 1.05, -1.05];   // retreat bearings tried, off straight away from Pip (rad; ±60°)
const STUCK = 0.35;             // a retreat that makes less than this share of its speed counts as blocked
const _near = [];

/** a free step for it toward bearing a: walkable land above the water line, no ledge, no arena (e.canGo), clear of
 *  every body collider it cannot walk under */
export function freeAhead(W, e, a, L = e.r + 0.5) {
  const x = e.pos.x + Math.sin(a) * L, z = e.pos.z + Math.cos(a) * L;
  if (!W.walkable(x, z) || W.hAt(x, z) < 0.05 || !e.canGo(x, z)) return false;
  if (Math.abs(W.ground(x, z) - e.pos.y) > LEDGE) return false;
  W.nearColliders(x, z, e.r + 1.5, _near);
  for (const c of _near) if (c.body !== false && !goesUnder(c, e.pos.y) && W.colliderDist(c, x, z) < e.r) return false;
  return true;
}
function shoot(e, d, toP) {
  const P = e.p;
  if (P.lob) throwSnowball(e, d, { snowK: TA.snowK, flight: TA.snowT }, 0.8);
  else {
    G.game.spawnProjectile('spore', e.pos.x + Math.sin(e.facing) * 0.4, e.pos.y + 0.55, e.pos.z + Math.cos(e.facing) * 0.4, toP, P.shotSpeed, { poppable: true });
    sfx('shoot', { x: e.pos.x, y: e.pos.y + 0.6, z: e.pos.z });
  }
  e.squash = -0.6;
}

export default {
  id: 'kiter',
  // band: the distance it keeps (m); retreat: its back-off speed (m/s); throwWind: the throw's wind-up (s); shotSpeed:
  // the straight shot (m/s); lob: lob a snowball with a reticle instead; volley: shots per throw (only 1 is built; tiers
  // add more); cornerT: blocked this long while retreating → dizzy (s); dizzy: the cornered opening (s); range: it
  // throws from within this (m); tier: pattern tier (creatures.md#tiers; only 1 is built)
  defaults: { band: [6, 10], retreat: 3.2, throwWind: 0.60, shotSpeed: 9, lob: false, volley: 1, cornerT: 0.5, dizzy: 1.6, range: 12, tier: 1 },
  ranges: { retreat: [2.6, 3.6] },
  attack: { wind: 'throw', states: ['throw'], kind: 'shot' },
  glint: [0, 0.75, 0.3],
  hurtY: [0, 0.8],
  aura: [1.6, 1.3, 0.45],
  init(e) { e.cornerT = 0; e.backA = null; e.lx = e.pos.x; e.lz = e.pos.z; },
  update(e, dt, ctx) {
    const { d, toP, active, ready } = ctx, P = e.p, W = G.world;
    let mx = 0, mz = 0;
    // cornered: did last step's retreat get anywhere along its bearing?
    if (e.backA != null) {
      const moved = (e.pos.x - e.lx) * Math.sin(e.backA) + (e.pos.z - e.lz) * Math.cos(e.backA);
      e.cornerT = moved < STUCK * P.retreat * dt ? e.cornerT + dt : 0;
    } else e.cornerT = 0;
    e.backA = null; e.lx = e.pos.x; e.lz = e.pos.z;
    if (e.state === 'idle') {
      if (active) {
        e.facing = dampAngle(e.facing, toP, 8, dt);
        if (d < P.band[0]) {
          // back off: straight away from Pip, else the nearest free bearing within ±60°; none free → it stays (blocked)
          const away = toP + Math.PI;
          let a = null;
          for (const off of FAN) if (freeAhead(W, e, away + off)) { a = away + off; break; }
          e.backA = a ?? away;
          if (a != null) { mx = Math.sin(a) * P.retreat; mz = Math.cos(a) * P.retreat; }
          if (e.cornerT >= P.cornerT) {
            e.state = 'dizzy'; e.st = P.dizzy; e.opening = true; e.cornerT = 0; e.backA = null; mx = mz = 0;
            sfx('bonk', { x: e.pos.x, y: e.pos.y + 0.6, z: e.pos.z });
            if (G.fx) G.fx.dust(e.pos.x, e.pos.y, e.pos.z, 5);
          }
        } else if (d > P.band[1]) {
          if (freeAhead(W, e, toP)) { mx = Math.sin(toP) * 2.0; mz = Math.cos(toP) * 2.0; }
        } else {
          // inside its band: a slow sidestep, and a throw when it may
          if (e.st <= 0) { e.side = Math.random() < 0.5 ? -1 : 1; e.st = rand(1.0, 1.8); }
          const a = toP + (Math.PI / 2) * (e.side || 1);
          if (freeAhead(W, e, a)) { mx = Math.sin(a) * 0.9; mz = Math.cos(a) * 0.9; }
          if (ready && e.cool <= 0 && e.inReach(d)) ctx.token();
        }
      } else {
        e.wa = (e.wa ?? rand(0, TAU)) + rand(-1, 1) * dt;
        if (freeAhead(W, e, e.wa)) { mx = Math.sin(e.wa) * 0.9; mz = Math.cos(e.wa) * 0.9; e.facing = dampAngle(e.facing, e.wa, 4, dt); }
        else e.wa += Math.PI / 2;
      }
    } else if (e.state === 'throw') {
      e.facing = dampAngle(e.facing, toP, 10, dt);
      if (e.st <= 0) { shoot(e, d, toP); e.state = 'idle'; e.st = 0; e.cool = rand(1.6, 2.4); }
    } else if (e.state === 'dizzy') {
      if (e.st <= 0) { e.state = 'idle'; e.st = 0; e.opening = false; e.cool = Math.max(e.cool, 0.6); }
    }
    ctx.mx = mx; ctx.mz = mz;
  },
  render(e, alpha, time, k) {
    k.sy += k.breathe; k.sx -= k.breathe;
    if (e.state === 'throw') { k.sy += 0.12 * k.wind; k.sx -= 0.06 * k.wind; }     // rears up to throw
    e.root.rotation.z = e.state === 'dizzy' ? Math.sin(time * 12) * 0.2 : 0;       // wobbles, dizzy
  },
  hooks: {
    windup: (e) => e.p.throwWind,
    // a hit cancels the throw's wind-up
    onHit: (e) => { if (e.state === 'throw') { e.state = 'idle'; e.st = 0; e.cool = rand(0.8, 1.2); } },
  },
};
