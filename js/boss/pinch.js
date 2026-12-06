// Captain Pinch (shores): the boss module the move runner (runner.js) runs for BOSS_DEFS.shores (defs.js). The states are
// the shipped aiCrab `case` bodies, moved verbatim (`this` → `b`); the moves start their wind-ups exactly as the shipped
// walk did. State names are unchanged (tests and the HUD read boss.state). Bible: docs/roadmap/bible/creatures.md#boss-pinch
// A module's shape: grumble.js.
import { G, sfx } from '../core.js';
import { hint } from '../entities.js';
import { dampAngle, rand, len2 } from '../util.js';
import { actors as TA } from '../tune.js';

/** the snap's weight switches at this distance (m from Pip): 40 nearer, 15 farther (the shipped table) */
export const SNAP_NEAR = 4.5;

export default {
  moves: {
    charge: {
      start(b, { k, toP, d }) {
        const wind = 0.8 / Math.sqrt(k);
        b.cd = toP;
        b.windUp('chargeWind', wind, 'charge', wind + Math.max(0, d - b.touchR) / (13 * Math.sqrt(k)));
        // the stripe is exactly the charge's contact width, from here to where the wall stops him
        b.tele = G.fx.ground.stripe(b.pos.x, b.arena.h, b.pos.z, b.cd, b.runTo(b.cd) + b.touchR, 2 * b.touchR);
        b.locked = false;
        hint('wp5-stripe', 'The glowing stripe is his charge path: step out of it!');
      },
    },
    bubbles: { start(b, { d }) { b.windUp('bubbleWind', TA.bubbleWind, 'shot', TA.bubbleWind + Math.max(0, d - 1.6 - 0.6) / 3.6); } },
    snap: {
      start(b) {
        b.windUp('snapWind', TA.snapWind, 'lunge', TA.snapWind);
        // the snap's whole hit area (the claws lunge TA.snap[2] m/s for TA.snap[3] s): a stripe that ends where it ends
        b.tele = G.fx.ground.stripe(b.pos.x, b.arena.h, b.pos.z, b.facing, b.snapLen(b.facing), 2 * TA.snap[1], { end: true, wall: 0.35 });
        b.locked = false;
        hint('wp5-snap', 'His claws will snap along the glowing stripe: step sideways out of it!');
      },
    },
  },
  predicates: {
    /** the shipped `snap 40 if Pip within 4.5 m else 15` as two rows: the same total and the same single draw */
    snapNear: (b) => b.dist() < SNAP_NEAR,
    snapFar: (b) => !(b.dist() < SNAP_NEAR),
  },
  states: {
    walk(b, dt, ctx) {
      const { k, toP, d } = ctx;
      b.facing = dampAngle(b.facing, toP, 5, dt);
      b.side = b.side || 1;
      if (b.stT > 1.6) { b.side *= -1; b.stT = 0; }
      const a = b.facing + Math.PI / 2 * b.side;
      let vx = Math.sin(a) * 2.6 * k, vz = Math.cos(a) * 2.6 * k;
      const want = 6;
      vx += Math.sin(toP) * (d - want) * 0.6; vz += Math.cos(toP) * (d - want) * 0.6;
      b.vel.set(vx, vz);
      if (b.runner.ready(dt)) b.runner.attack(ctx);
    },
    chargeWind(b, dt, { toP }) {
      b.facing = dampAngle(b.facing, b.cd, 12, dt);
      const lockAt = b.windDur - TA.stripeLock;
      if (b.stT < lockAt) b.cd = dampAngle(b.cd, toP, 3, dt);
      else if (!b.locked) { b.locked = true; sfx('chargeLock', b.at(0.5)); }
      if (b.tele) {
        b.tele.m.rotation.y = b.cd;
        b.tele.m.position.set(b.pos.x, b.arena.h + 0.03, b.pos.z);
        b.tele.m.material.uniforms.uLen.value = b.runTo(b.cd) + b.touchR;
        // the lock flash: alpha ×2 for 0.1 s, 0.4 s before the charge
        b.tele.flash = b.stT >= lockAt && b.stT < lockAt + 0.1 ? 1 : 0;
      }
      if (Math.random() < 0.5) G.fx.dust(b.pos.x - Math.sin(b.cd) * 1.2, b.arena.h, b.pos.z - Math.cos(b.cd) * 1.2, 1, 0xf6e2b0);
      if (b.st <= 0) { G.fx.ground.remove(b.tele); b.tele = null; b.set('charge', 2.2); sfx('whoosh', b.at(0.5)); }
    },
    charge(b, dt, { k }) {
      const sp = 13 * Math.sqrt(k);
      b.vel.set(Math.sin(b.cd) * sp, Math.cos(b.cd) * sp);
      if (Math.random() < 0.7) G.fx.dust(b.pos.x, b.arena.h, b.pos.z, 2, 0xf6e2b0);
      b.onEdge = () => {
        b.vel.set(0, 0);
        b.openFor('stunned', 1.2);
        b.squash = 1; G.cam.shake(1); sfx('bonk', b.at(1));
        G.fx.sparks(b.pos.x + Math.sin(b.cd) * 1.5, b.arena.h + 1, b.pos.z + Math.cos(b.cd) * 1.5, 14);
      };
      if (b.st <= 0) b.set('recover', 0.6);
    },
    stunned(b) {
      b.vel.set(0, 0);
      if (Math.random() < 0.25) G.fx.sparkle(b.pos.x + Math.sin(b.t * 6) * 0.8, b.arena.h + 2.6, b.pos.z + Math.cos(b.t * 6) * 0.8, 0xfff070, 1, 0.1);
      if (b.st <= 0) b.set('recover', 0.4);
    },
    bubbleWind(b, dt, { toP }) {
      b.facing = dampAngle(b.facing, toP, 6, dt);
      if (b.st <= 0) { b.set('bubbles', b.enraged ? TA.bubbleEnraged : 1.2); b.shot = 0; }
    },
    bubbles(b, dt, { toP }) {
      b.facing = dampAngle(b.facing, toP, 6, dt);
      b.vel.set(0, 0);
      if (b.stT > b.shot * 0.18 && b.shot < (b.enraged ? 9 : 6)) {
        const a = toP + rand(-0.35, 0.35);
        G.game.spawnProjectile('bubble', b.pos.x + Math.sin(a) * 1.6, b.arena.h + 1.0, b.pos.z + Math.cos(a) * 1.6, a, 3.6, { life: 4 });
        sfx('bubble', b.at(1));
        b.shot++;
      }
      if (b.st <= 0) b.set('recover', 0.5);
    },
    snapWind(b, dt, { toP }) {
      // aims at Pip, then locks TA.snapLock s before the snap (alpha flash + click), like the charge
      const lockAt = b.windDur - TA.snapLock;
      if (b.stT < lockAt) b.facing = dampAngle(b.facing, toP, 10, dt);
      else if (!b.locked) { b.locked = true; sfx('chargeLock', b.at(0.5)); }
      b.vel.set(0, 0);
      if (b.tele) {
        b.tele.m.rotation.y = b.facing;
        b.tele.m.position.set(b.pos.x, b.arena.h + 0.03, b.pos.z);
        b.tele.m.material.uniforms.uLen.value = b.tele.len = b.snapLen(b.facing);
        b.tele.flash = b.stT >= lockAt && b.stT < lockAt + 0.1 ? 1 : 0;
      }
      if (b.st <= 0) {
        G.fx.ground.remove(b.tele); b.tele = null;
        b.set('snap', TA.snap[3]); b.cd = b.facing; b.snapped = false; b.from = { x: b.pos.x, z: b.pos.z };
        sfx('snap', b.at(1.2));
      }
    },
    snap(b, dt, { k }) {
      const sp = TA.snap[2], fx = Math.sin(b.cd), fz = Math.cos(b.cd);
      b.vel.set(fx * sp, fz * sp);
      // the hit area is exactly the stripe drawn in the wind-up: Pip's centre within snap[1] of the snap line, from
      // the start point out to how far the claws have got (the claws reach snap[0] + snap[1] ahead of the body)
      const pl = G.player, rx = pl.pos.x - b.from.x, rz = pl.pos.z - b.from.z;
      const along = rx * fx + rz * fz, side = Math.abs(rx * fz - rz * fx);
      const reach = len2(b.pos.x - b.from.x, b.pos.z - b.from.z) + TA.snap[0] + TA.snap[1];
      if (!b.snapped && side < TA.snap[1] && along > 0 && along < reach) b.snapped = G.game.playerHurt(TA.bossDmg.snap, b.pos.x, b.pos.z, 9, 'boss');
      if (b.st <= 0) { b.set('recover', 0.6 / k); G.fx.sparks(b.pos.x + fx * TA.snap[0], b.arena.h + 0.8, b.pos.z + fz * TA.snap[0], 6, 0xffffff); }
    },
    recover(b, dt, { k }) {
      b.vel.multiplyScalar(0.8);
      if (b.st <= 0) { b.set('walk', 0); b.cool = rand(...b.runner.cool) / k; }
    },
  },
};
