// swarm (S-042): one Enemy object is the group. It owns the attack token, counts once against the caps and is one
// bestiary record; its members are child bodies (each its own rig, hurtbox and `memberHp` HP) orbiting a centre (the
// Enemy's pos, no body of its own) that trails Pip at `trail` m. One member at a time darts: the member nearest Pip,
// once a dart can reach him, glows for `dartWind` s (a coral pulse, a stripe to Pip and a rising buzz: module.cue),
// then darts along the stripe at `dartSpeed` for `dartT` s (it hurts only inside the drawn stripe), then rests `rest`
// s where it stopped (a gold opening, hittable) and flies back to its place. A member at 0 HP poofs alone; the group
// poofs (one EV.KILL, game.killEnemy) with its last member. Members never pass through walls (moveCircle with
// colliders). Bible: creatures.md#archetype-table
import { G, sfx } from '../core.js';
import { clamp, dampAngle, rand, TAU, len2 } from '../util.js';
import { actors as TA } from '../tune.js';
import { moveCircle } from '../phys.js';

const PAD = TA.stripePad;   // the stripe's margin past the contact width (Pinch's rule)
const FLY = 6;              // a member's top speed back to its place (m/s)
const CENTRE = 3.5;         // the centre's top speed (m/s)
const _mo = { r: 0.25, custom: null };

/** the dart's length (m): dartSpeed × dartT */
export const dartLen = (P) => P.dartSpeed * P.dartT;
/** the dart stripe's half width: the member's contact width (its radius plus Pip's) plus PAD */
const halfW = (m) => m.r + G.player.r + PAD;
/** member i's place on the ring round the centre (ang: the ring's turn) */
function slot(e, i, out) {
  const a = e.orbA + (i / e.members.length) * TAU;
  out.x = e.pos.x + Math.sin(a) * e.p.orbitR; out.z = e.pos.z + Math.cos(a) * e.p.orbitR;
  return out;
}
const _s = { x: 0, z: 0 };
/** fly member m toward (x, z) at most sp m/s, with colliders (a member never passes through a wall) */
function flyTo(e, m, x, z, sp, dt) {
  const dx = x - m.pos.x, dz = z - m.pos.z, d = Math.hypot(dx, dz);
  if (d < 1e-4) return 0;
  const s = Math.min(d, sp * dt);
  _mo.r = _mo.tall = m.r; _mo.custom = e.canGo;   // (its height is its middle's: it fits under what is over that and its radius)
  moveCircle(G.world, m, (dx / d) * s, (dz / d) * s, _mo);
  return d - s;
}
function dropStripe(e) { if (e.stripe && G.fx) G.fx.ground.remove(e.stripe); e.stripe = null; }
/** the alive member nearest Pip that a dart could reach from where it is, orbiting (none: null) */
function pickDarter(e, pl) {
  const L = dartLen(e.p);
  let best = null, bd = Infinity;
  for (const m of e.members) {
    if (!m.alive || m.state !== 'orbit') continue;
    const d = len2(pl.pos.x - m.pos.x, pl.pos.z - m.pos.z);
    if (d <= L && d < bd) { bd = d; best = m; }
  }
  return best;
}
/** the centre trails Pip at `trail` m (back along the line it is on); unnoticed it drifts. Writes ctx.mx / mz */
function steerCentre(e, ctx, dt) {
  const pl = ctx.pl, P = e.p;
  if (ctx.active) {
    const dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z, d = Math.hypot(dx, dz) || 1;
    const tx = pl.pos.x + (dx / d) * P.trail, tz = pl.pos.z + (dz / d) * P.trail, ex = tx - e.pos.x, ez = tz - e.pos.z, el = Math.hypot(ex, ez);
    const sp = Math.min(CENTRE, el * 2);
    if (el > 1e-3) { ctx.mx = (ex / el) * sp; ctx.mz = (ez / el) * sp; }
    e.facing = dampAngle(e.facing, ctx.toP, 4, dt);
  } else {
    // its own wander timer (e.st is the glow's and the announce's)
    e.wt = (e.wt ?? 0) - dt;
    if (e.wt <= 0) { e.wa = rand(0, TAU); e.wt = rand(1.5, 3); }
    ctx.mx = Math.sin(e.wa ?? 0) * 0.8; ctx.mz = Math.cos(e.wa ?? 0) * 0.8;
  }
}
/** every member's step: orbiting ones ride the turning ring, the darter holds / darts / rests / flies home */
function stepMembers(e, dt, ctx) {
  const P = e.p, pl = ctx.pl, W = G.world;
  e.orbA += P.orbitSpeed * dt;
  for (let i = 0; i < e.members.length; i++) {
    const m = e.members[i];
    m.prev.x = m.pos.x; m.prev.y = m.pos.y; m.prev.z = m.pos.z;
    m.iframes = Math.max(0, m.iframes - dt); m.flash = Math.max(0, m.flash - dt * 7);
    if (!m.alive) continue;
    m.st -= dt;
    if (m.state === 'orbit') flyTo(e, m, slot(e, i, _s).x, _s.z, FLY, dt);
    else if (m.state === 'dart') {
      const sp = P.dartSpeed;
      flyTo(e, m, m.pos.x + Math.sin(m.dartA) * sp * dt, m.pos.z + Math.cos(m.dartA) * sp * dt, sp, dt);
      // it hurts only inside the drawn stripe, up to where it has got to (what you see is what hits), not above it
      if (!e.dartHit) {
        const dx = pl.pos.x - m.dartX, dz = pl.pos.z - m.dartZ, s = Math.sin(m.dartA), c = Math.cos(m.dartA);
        const u = dx * s + dz * c, v = dx * c - dz * s, along = Math.hypot(m.pos.x - m.dartX, m.pos.z - m.dartZ) + halfW(m);
        if (Math.abs(v) <= halfW(m) && u >= 0 && u <= Math.min(dartLen(P) + halfW(m), along) && m.pos.y + m.r >= pl.pos.y && m.pos.y - m.r <= pl.pos.y + TA.bodyH) {
          e.dartHit = true;
          G.game.playerHurt(1, m.pos.x, m.pos.z);
        }
      }
      if (m.st <= 0) { m.state = 'rest'; m.st = P.rest; m.opening = true; dropStripe(e); }
    } else if (m.state === 'rest') {
      if (m.st <= 0) { m.state = 'return'; m.opening = false; }
    } else if (m.state === 'return') {
      if (flyTo(e, m, slot(e, i, _s).x, _s.z, FLY * 0.6, dt) < 0.15) m.state = 'orbit';
    }
    // hovering at `alt` over the ground under it, bobbing a little
    m.pos.y = W.ground(m.pos.x, m.pos.z) + P.alt + Math.sin(e.orbA * 3 + i * 1.7) * 0.06;
  }
}
/** the HUD's pips: the members' HP left */
const sumHp = (e) => e.members.reduce((s, m) => s + (m.alive ? Math.max(0, m.hp) : 0), 0);

export default {
  id: 'swarm',
  cue: 'swarmBuzz',
  // members: how many; orbitR: the ring round the centre (m); trail: the centre keeps this far from Pip (m); dartWind:
  // the glow, the wind-up (s); dartSpeed (m/s) and dartT (s): the dart; memberHp: each member's HP; oneToken: the group
  // holds one attack token (the only rule built: one Enemy, one token); rest: a darter rests where it stopped (s);
  // orbitSpeed: the ring's turn (rad/s); alt: the members' height over the ground (m); memberR: their radius (m);
  // memberScale: their rig's scale; tier: pattern tier (creatures.md#tiers; only 1 is built)
  defaults: { members: 4, orbitR: 2.5, trail: 5, dartWind: 0.60, dartSpeed: 7, dartT: 0.4, memberHp: 1, oneToken: true, rest: 0.6, orbitSpeed: 1.1, alt: 0.6, memberR: 0.25, memberScale: 0.55, tier: 1 },
  ranges: { members: [3, 6] },
  attack: { wind: 'glow', states: ['glow', 'dart'], kind: 'lunge' },
  glint: [0, 0.6, 0],
  hurtY: [0.35, 0.85],
  aura: [0.9, 0.9, 0],
  init(e) {
    const P = e.p, n = clamp(Math.round(P.members), 1, 8);
    e.group = true; e.root.visible = false;   // the centre has no body
    e.orbA = rand(0, TAU); e.members = []; e.darter = null; e.stripe = null; e.darts = 0;
    for (let i = 0; i < n; i++) {
      const rig = e.makeRig(e.def.memberModel || e.def.model || e.type);
      rig.root.scale.setScalar(P.memberScale);
      const a = e.orbA + (i / n) * TAU, x = e.pos.x + Math.sin(a) * P.orbitR, z = e.pos.z + Math.cos(a) * P.orbitR;
      const y = G.world.ground(x, z) + P.alt;
      const m = { i, pos: { x, y, z }, prev: { x, y, z }, r: P.memberR, hp: P.memberHp, alive: true, state: 'orbit', st: 0, iframes: 0, flash: 0, opening: false, lastSwing: -1, root: rig.root, nodes: rig.nodes, mats: rig.mats, ph: rand(0, TAU) };
      rig.root.position.set(x, y, z);
      G.scene.add(rig.root);
      e.members.push(m);
    }
    e.hp = e.maxHp = sumHp(e);
  },
  update(e, dt, ctx) {
    const P = e.p, pl = ctx.pl;
    steerCentre(e, ctx, dt);
    stepMembers(e, dt, ctx);
    const m = e.darter;
    if (e.state === 'idle') {
      // an off-view announce that was called off (a hit): the held darter goes back to its place
      if (e.darter) { if (e.darter.state === 'hold') e.darter.state = 'return'; e.darter = null; }
      // one dart at a time, from the member nearest Pip once a dart can reach him (the token: ctx.token()). The darter
      // holds its place from now on, through an off-view announce too, so the dart still reaches where it aimed
      if (ctx.ready && e.cool <= 0) {
        const c = pickDarter(e, pl);
        if (c) { e.darter = c; c.state = 'hold'; if (!ctx.token()) { c.state = 'orbit'; e.darter = null; } }
      }
    } else if (e.state === 'glow') {
      if (!m || !m.alive) { e.state = 'idle'; e.darter = null; dropStripe(e); e.cool = 0.5; }
      else if (e.stripe) e.stripe.flash = e.st <= TA.stripeLock ? 1 : 0;
      if (m && m.alive && e.st <= 0) {
        e.state = 'dart'; e.st = P.dartT; e.dartHit = false; e.darts++;
        m.state = 'dart'; m.st = P.dartT;
        sfx('zip', { x: m.pos.x, y: m.pos.y, z: m.pos.z });
      }
    } else if (e.state === 'dart') {
      if (!m || m.state !== 'dart') { e.state = 'idle'; e.st = 0; e.darter = null; e.cool = rand(0.9, 1.4); }
    }
  },
  render(e, alpha, time, k) {
    const P = e.p, pl = G.player, calm = !!(G.settings && G.settings.get('reduceMotion'));
    const pulse = TA.rimFlash * (calm ? TA.rimCalm : 0.55 + 0.45 * Math.sin(time * TA.rimHz * TAU));
    const grow = e.emerging ? clamp(e.emergeT / e.emergeDur, 0, 1) : Math.min(1, e.spawnT);
    for (const m of e.members) {
      if (!m.alive) continue;
      const r = m.root;
      r.position.set(m.prev.x + (m.pos.x - m.prev.x) * alpha, m.prev.y + (m.pos.y - m.prev.y) * alpha, m.prev.z + (m.pos.z - m.prev.z) * alpha);
      r.rotation.y = m.state === 'orbit' || m.state === 'hold' || m.dartA == null ? Math.atan2(pl.pos.x - m.pos.x, pl.pos.z - m.pos.z) : m.dartA;
      const glow = e.state === 'glow' && m === e.darter, sq = glow ? 1 + 0.12 * Math.sin(time * 40) : 1 + Math.sin(time * 9 + m.ph) * 0.04;
      r.scale.set(P.memberScale * grow * sq, P.memberScale * grow / sq, P.memberScale * grow * sq);
      // white on a hit, a coral pulse while it glows (its wind-up), gold while it rests (its opening)
      const hitF = m.flash * 0.9, rim = glow ? pulse : 0, gold = !rim && m.opening ? pulse : 0, useHit = hitF >= rim + gold;
      for (const mt of m.mats) {
        mt.userData.flash.value = useHit ? hitF : rim + gold;
        if (mt.userData.flashColor) mt.userData.flashColor.value.setHex(useHit ? 0xffffff : gold ? TA.chance : TA.rimColor);
      }
    }
  },
  hooks: {
    windup: (e) => e.p.dartWind,
    // the darter (or the member nearest Pip) stands for the group: lock-on, magnetism, the glint and the halo
    focus: (e) => {
      if (e.darter && e.darter.alive) return e.darter;
      const pl = G.player;
      let best = null, bd = Infinity;
      if (!e.members || !pl) return null;
      for (const m of e.members) { if (!m.alive) continue; const d = len2(pl.pos.x - m.pos.x, pl.pos.z - m.pos.z); if (d < bd) { bd = d; best = m; } }
      return best;
    },
    parts: (e) => e.members || null,
    // the glow: the darter holds still, a stripe from it to Pip (it never follows him)
    onWind: (e) => {
      const m = e.darter, pl = G.player;
      if (!m) return;
      m.state = 'glow';
      m.dartA = Math.atan2(pl.pos.x - m.pos.x, pl.pos.z - m.pos.z); m.dartX = m.pos.x; m.dartZ = m.pos.z;
      dropStripe(e);
      if (G.fx) { e.stripe = G.fx.ground.stripe(m.pos.x, G.world.ground(m.pos.x, m.pos.z), m.pos.z, m.dartA, dartLen(e.p) + halfW(m), halfW(m) * 2, { end: true }); e.stripe.owner = e; }
    },
    whileAnnounce: (e, dt, ctx) => { steerCentre(e, ctx, dt); stepMembers(e, dt, ctx); },
    // a hit on one member: its own i-frames and HP; at 0 it poofs alone, and with the last one the group goes
    hitPart: (e, m, dmg, fx, fz, knock, brk, swing) => {
      if (m.iframes > 0 && (swing == null || swing === m.iframeSwing)) return null;
      m.iframeSwing = swing; m.iframes = 0.25; m.flash = 1; m.hp -= dmg;
      // knocked back a little (with colliders)
      const a = Math.atan2(m.pos.x - fx, m.pos.z - fz);
      flyTo(e, m, m.pos.x + Math.sin(a) * 0.5, m.pos.z + Math.cos(a) * 0.5, 50, 1);
      if (m === e.darter && e.state === 'glow') { m.state = 'return'; e.state = 'idle'; e.darter = null; dropStripe(e); e.cool = rand(0.6, 1.0); }
      if (m.hp > 0) { e.hp = sumHp(e); return 'hit'; }
      m.alive = false; m.state = 'gone'; m.opening = false;
      G.scene.remove(m.root);
      for (const mt of m.mats) mt.dispose();
      if (m === e.darter) { e.darter = null; dropStripe(e); if (e.state !== 'idle') { e.state = 'idle'; e.st = 0; e.cool = rand(0.6, 1.0); } }
      e.hp = sumHp(e);
      if (e.members.some((q) => q.alive)) {
        if (G.fx) G.fx.poof(m.pos.x, m.pos.y, m.pos.z, e.def.poof ?? 0xffffff, 6, 0.6);
        sfx('pop', { x: m.pos.x, y: m.pos.y, z: m.pos.z });
        return 'hit';
      }
      // the last member: the group's poof happens where it was (game.killEnemy reads pos and hop)
      e.pos.set(m.pos.x, G.world.ground(m.pos.x, m.pos.z), m.pos.z);
      e.hop = m.pos.y - e.pos.y - 0.2;
      return 'dead';
    },
    onPoof: (e) => dropStripe(e),
    onRemove: (e) => {
      dropStripe(e);
      for (const m of e.members || []) if (m.alive) { G.scene.remove(m.root); for (const mt of m.mats) mt.dispose(); }
    },
  },
};
