// burrower (S-041): travels underground as a dirt mound (a drawn hump with a trail and a positional rumble) that cannot be
// targeted or hit; within reach it draws a ring at Pip's feet (the tell; the ring never follows him), locks it `lock` s
// before the pop, pops at the end of the tell (damage inside the ring), then stays up `exposed` s as a gold opening
// (hittable) and dives in `dive` s. It surfaces only on soft ground (a sand splat, W.ground.soft or params.anyGround),
// never on a bridge deck, water or a pit, nor within TOWN_GAP m of a town. Bible: creatures.md#archetype-table
import { G, sfx } from '../core.js';
import { REGION } from '../data.js';
import { damp, dampAngle, rand, TAU } from '../util.js';
import { actors as TA } from '../tune.js';
import { emitter } from '../audio-bus.js';

const SINK = 1.1;        // how deep the body travels under the ground (m): its hurt volume stays below Pip's feet
const TOWN_GAP = 12;     // it never surfaces this close to a town region (m)
const RUMBLE = 14;       // its rumble plays while Pip is within this (m)
const UNDER = new Set(['idle', 'travel', 'announce', 'tell']);

/** a town region at (x, z): its region entry says town: true, or home's Sprout Village */
function townAt(W, x, z) {
  const i = W.regionAt(x, z), R = W.regions && W.regions[i];
  return !!(R && R.town) || ((W.realm || 'home') === 'home' && i === REGION.VILLAGE);
}
/** within d m of a town region: checks every world-grid cell whose [cx - 0.5, cx + 0.5] × [cz - 0.5, cz + 0.5]
 *  bounds intersect the radius-d circle around (x, z) (fast-paths non-home realms with no town region) */
export function nearTown(W, x, z, d = TOWN_GAP) {
  if (townAt(W, x, z)) return true;
  if ((W.realm || 'home') !== 'home' && Array.isArray(W.regions) && !W.regions.some((r) => r && r.town)) return false;
  const d2 = d * d, hasGrid = Number.isFinite(W.size) && Number.isFinite(W.half), half = hasGrid ? W.half : 0;
  const i0 = hasGrid ? Math.max(0, Math.floor(x + half - d - 0.5)) : Math.floor(x - d - 0.5);
  const i1 = hasGrid ? Math.min(W.size, Math.ceil(x + half + d + 0.5)) : Math.ceil(x + d + 0.5);
  const j0 = hasGrid ? Math.max(0, Math.floor(z + half - d - 0.5)) : Math.floor(z - d - 0.5);
  const j1 = hasGrid ? Math.min(W.size, Math.ceil(z + half + d + 0.5)) : Math.ceil(z + d + 0.5);
  for (let j = j0; j <= j1; j++) {
    const cz = j - half, qz = Math.max(0, Math.abs(z - cz) - 0.5), qz2 = qz * qz;
    if (qz2 > d2) continue;
    for (let i = i0; i <= i1; i++) {
      const cx = i - half, qx = Math.max(0, Math.abs(x - cx) - 0.5);
      if (qx * qx + qz2 <= d2 && townAt(W, cx, cz)) return true;
    }
  }
  return false;
}
/** soft ground: a sand splat ≥ 0.5 (the footstep surface's sand test) or W.ground.soft(x, z); any = params.anyGround */
export function softGround(W, x, z, any = false) {
  if (any) return true;
  if (typeof W.ground.soft === 'function' && W.ground.soft(x, z)) return true;
  return !!(W.splatA && W.splatA[W.splatK(x, z) * 4 + 3] >= 0.5);
}
/** where it may surface (P = its params): walkable land above the water line (no pit, no water), off every bridge
 *  deck, TOWN_GAP m from any town, on soft ground */
export function canSurface(W, x, z, P) {
  if (!W.walkable(x, z) || W.hAt(x, z) < 0.05) return false;
  if (W.bridges && W.bridges.length && W.bridgeAt(x, z) !== null) return false;
  if (nearTown(W, x, z)) return false;
  return softGround(W, x, z, !!P.anyGround);
}

/** the ring locks: brighter, a crisp light wall */
function lockRing(e) {
  e.locked = true;
  const u = e.ring && e.ring.active && e.ring.m.material.uniforms;
  if (u) { u.uWallA.value = 0.85; u.uFloorA.value = 0.7; }
}
function dropRing(e) { if (e.ring && G.fx) G.fx.ground.remove(e.ring); e.ring = null; }
function stopRumble(e) { if (e.rumble) { e.rumble.stop(); e.rumble = null; } }
/** the pop: up out of the ground at the ring's centre; Pip inside the ring (and not above it) takes popDmg */
function pop(e, pl) {
  const P = e.p, W = G.world, x = e.ringX, z = e.ringZ, y = W.ground(x, z);
  e.pos.set(x, y, z);
  e.state = 'exposed'; e.st = P.exposed; e.opening = true; e.hop = -0.35;
  dropRing(e); stopRumble(e);
  if (G.fx) { G.fx.dust(x, y, z, 10, 0x8a6440); G.fx.ground.crack(x, y, z, P.ringR * 1.6, 1.0); }
  sfx('emerge_ground', { x, y: y + 0.3, z });
  if (Math.hypot(pl.pos.x - x, pl.pos.z - z) <= P.ringR && pl.pos.y - y < TA.bodyH) G.game.playerHurt(P.popDmg, x, z);
  e.cool = rand(1.6, 2.4);
}

export default {
  id: 'burrower',
  // moundSpeed: underground travel (m/s); ringR: the pop's ring (m); tell: the wind-up, ring drawn to the pop (s); lock:
  // the ring locks this long before the pop (s); popDmg; exposed: up and hittable after the pop (s); dive: back down
  // (s); reach: it starts a tell within this (m); anyGround: surfaces on any ground (debug test species); tier: pattern
  // tier (creatures.md#tiers; only 1 is built)
  defaults: { moundSpeed: 3.0, ringR: 1.3, tell: 0.75, lock: 0.25, popDmg: 1, exposed: 1.4, dive: 0.4, reach: 8, anyGround: false, tier: 1 },
  ranges: { tell: [0.70, 0.95] },
  attack: { wind: 'tell', states: ['tell'], kind: 'slam' },
  // the glint and the halo sit at the mound while it travels (the body is SINK m down)
  glint: [0, SINK + 0.3, 0],
  hurtY: [0, 0.8],
  aura: [1.5, 0.9, SINK + 0.2],
  init(e) {
    e.state = 'travel'; e.hop = -SINK; e.root.visible = false;
    e.ring = null; e.mound = null; e.rumble = null; e.locked = false;
    // it never travels under a town's edge
    const go = e.canGo;
    e.canGo = (x, z) => go(x, z) && !townAt(G.world, x, z);
  },
  update(e, dt, ctx) {
    const { pl, d, toP, active, ready } = ctx, P = e.p, W = G.world;
    let mx = 0, mz = 0;
    if (e.state === 'idle') e.state = 'travel';
    const under = UNDER.has(e.state);
    // the drawn mound (with its trail) and the rumble, while it is underground
    if (under && G.fx && !(e.mound && e.mound.active)) e.mound = G.fx.ground.mound(e, { until: () => e.alive && !e.removed && UNDER.has(e.state) });
    if (under && d < RUMBLE) {
      if (!(e.rumble && e.rumble.alive)) e.rumble = emitter('rumble', { x: e.pos.x, y: e.pos.y, z: e.pos.z, dur: 2.2, vol: 0.7 });
      else e.rumble.set(e.pos.x, e.pos.y, e.pos.z);
    } else stopRumble(e);
    if (e.state === 'travel') {
      e.hop = -SINK;
      if (active) {
        // closes in under Pip; within reach on ground it may surface on, the tell (token → ring)
        const sp = d > 1.2 ? P.moundSpeed : 0;
        mx = Math.sin(toP) * sp; mz = Math.cos(toP) * sp;
        e.facing = dampAngle(e.facing, toP, 6, dt);
        if (ready && e.cool <= 0 && e.inReach(d)) {
          if (canSurface(W, pl.pos.x, pl.pos.z, P)) ctx.token();
          else e.cool = 0.4;
        }
      } else {
        e.wa = (e.wa ?? rand(0, TAU)) + rand(-1, 1) * dt;
        mx = Math.sin(e.wa) * 1.2; mz = Math.cos(e.wa) * 1.2;
      }
    } else if (e.state === 'tell') {
      // the ring stays where Pip stood; the mound rushes under it to arrive as the tell ends
      if (!e.ringOk) { dropRing(e); e.state = 'travel'; e.cool = 0.5; }
      else {
        const rx = e.ringX - e.pos.x, rz = e.ringZ - e.pos.z, rd = Math.hypot(rx, rz);
        if (rd > 0.05) { const sp = Math.min(rd / Math.max(e.st, dt), 16); mx = (rx / rd) * sp; mz = (rz / rd) * sp; }
        if (!e.locked && e.st <= P.lock) lockRing(e);
        if (e.st <= 0) pop(e, pl);
      }
    } else if (e.state === 'exposed') {
      e.hop = damp(e.hop, 0, 18, dt);
      e.facing = dampAngle(e.facing, toP, 4, dt);
      if (e.st <= 0) { e.state = 'dive'; e.st = P.dive; e.opening = false; sfx('emerge_ground', { x: e.pos.x, y: e.pos.y + 0.3, z: e.pos.z, vol: 0.6 }); }
    } else if (e.state === 'dive') {
      e.hop = -SINK * (1 - Math.max(0, e.st) / P.dive);
      if (e.st <= 0) { e.state = 'travel'; e.hop = -SINK; e.cool = Math.max(e.cool, rand(1.0, 1.6)); if (G.fx) G.fx.dust(e.pos.x, e.pos.y, e.pos.z, 5, 0x8a6440); }
    }
    ctx.mx = mx; ctx.mz = mz;
  },
  render(e, alpha, time, k) {
    e.root.visible = e.state === 'exposed' || e.state === 'dive';
    k.sy += k.breathe; k.sx -= k.breathe;
    if (e.state === 'exposed') { const t = 1 - Math.max(0, e.st) / e.p.exposed; k.sy += 0.15 * Math.max(0, 1 - t * 4); }
  },
  hooks: {
    windup: (e) => e.p.tell,
    // the ring goes down at Pip's feet when the tell starts (after an off-view announce: then), and never follows him
    onWind: (e) => {
      const pl = G.player, W = G.world;
      e.ringX = pl.pos.x; e.ringZ = pl.pos.z; e.locked = false;
      e.ringOk = canSurface(W, e.ringX, e.ringZ, e.p);
      dropRing(e);
      if (e.ringOk && G.fx) e.ring = G.fx.ground.band(e.ringX, W.ground(e.ringX, e.ringZ), e.ringZ, { r: e.p.ringR - 0.05, w: 0.05, h: TA.ringWall, wallA: 0.5, floorA: 0.45, top: 0.12 });
      if (e.ring) e.ring.owner = e;
    },
    // underground (travelling, telling) it is neither targetable nor hittable; up (exposed) it is
    targetable: (e) => e.state === 'exposed',
    emergeFx: (e, kind, x, y, z, fx) => { fx.dust(x, y, z, 8, 0x8a6440); return true; },
    emergeScale: () => 1,
    onPoof: (e) => { dropRing(e); stopRumble(e); },
  },
};
