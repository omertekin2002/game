// Frostbun (peaks): the boss module the move runner (runner.js) runs for BOSS_DEFS.peaks (defs.js). The states are the
// shipped aiFrost `case` bodies, moved verbatim (`this` → `b`); the moves start their wind-ups exactly as the shipped walk
// did. State names are unchanged (tests and the HUD read boss.state). Bible: docs/roadmap/bible/creatures.md#boss-frostbun
// A module's shape: grumble.js.
import { G, sfx } from '../core.js';
import { hint } from '../entities.js';
import { emitter } from '../audio-bus.js';
import { clamp, lerp, dampAngle, rand, TAU, len2, Ease } from '../util.js';
import { actors as TA } from '../tune.js';

/** the leap's time in the air (s): shorter when enraged */
const airT = (k) => 1.15 / Math.sqrt(k);

/** the landing disc: follows the target, fill = progress to the landing */
function zoneAt(b, fill) {
  if (!b.shadow) return;
  G.fx.ground.moveZone(b.shadow, b.to.x, b.arena.h, b.to.z);
  b.shadow.fill = fill;
}

export default {
  moves: {
    leap: {
      start(b, { k }) {
        b.windUp('crouch', 0.45, 'leap', 0.45 + airT(k));
        // the full 2.9 m danger disc + sky pillar from the crouch, on Pip; it tracks him until 30 % into the air
        const pl = G.player.pos;
        b.to = { x: pl.x, z: pl.z };
        b.shadow = G.fx.ground.zone(pl.x, b.arena.h, pl.z, TA.frostDisc);
        hint('wp5-leap', 'Something big is coming down! Run out of the glowing circle!');
      },
    },
    throw: { start(b, { d }) { b.windUp('throwWind', TA.throwWind, 'shot', TA.throwWind + clamp(d / 8, 0.45, 1.1)); } },
    slide: {
      start(b, { k, toP, d }) {
        b.cd = toP;
        b.windUp('slideWind', TA.slideWind, 'charge', TA.slideWind + Math.max(0, d - b.touchR) / (10 * Math.sqrt(k)));
        // the slide stops at the arena wall (a bonk), so the stripe is its whole path
        b.tele = G.fx.ground.stripe(b.pos.x, b.arena.h, b.pos.z, b.cd, b.slideLen(b.cd), 2 * b.touchR, { wall: 0.3, end: true });
      },
    },
  },
  predicates: {},
  states: {
    walk(b, dt, ctx) {
      const { k, toP, d } = ctx;
      b.facing = dampAngle(b.facing, toP, 4, dt);
      const sp = d > b.room + TA.roomWalk ? 1.5 * k : 0;
      b.vel.set(Math.sin(b.facing) * sp, Math.cos(b.facing) * sp);
      b.lift = Math.abs(Math.sin(b.t * 5)) * 0.25;
      if (b.runner.ready(dt)) { b.lift = 0; b.runner.attack(ctx); }
    },
    crouch(b, dt, { k }) {
      const air = airT(k);
      b.squash = Math.min(1, b.squash + dt * 5);
      const pl = G.player.pos;
      b.to.x = lerp(b.to.x, pl.x, Math.min(1, dt * 6)); b.to.z = lerp(b.to.z, pl.z, Math.min(1, dt * 6));
      zoneAt(b, b.stT / (0.45 + air) * 0.999);
      if (b.st <= 0) {
        b.set('air', air);
        b.from = { x: b.pos.x, z: b.pos.z }; b.body = null;
        sfx('hup', b.at(1.5));
        b.whistle = emitter('leapWhistle', { x: b.pos.x, y: b.pos.y + 2, z: b.pos.z, dur: air });
      }
    },
    air(b, dt, { k }) {
      const air = airT(k);
      const kk = clamp(b.stT / air, 0, 1), pl = G.player;
      if (kk < 0.3) { b.to.x = lerp(b.to.x, pl.pos.x, dt * 4); b.to.z = lerp(b.to.z, pl.pos.z, dt * 4); }
      // the body lands beside Pip when he stands near the disc centre (never around the FP eye); the disc and its
      // damage stay centred on b.to
      const need = b.keepOut + 0.1, dx = b.to.x - pl.pos.x, dz = b.to.z - pl.pos.z, dl = Math.hypot(dx, dz);
      let bx = b.to.x, bz = b.to.z;
      if (dl < need) { const a = dl > 1e-3 ? Math.atan2(dx, dz) : Math.atan2(b.from.x - pl.pos.x, b.from.z - pl.pos.z); bx = pl.pos.x + Math.sin(a) * need; bz = pl.pos.z + Math.cos(a) * need; }
      b.body = b.body || { x: bx, z: bz };
      b.body.x = lerp(b.body.x, bx, Math.min(1, dt * 10)); b.body.z = lerp(b.body.z, bz, Math.min(1, dt * 10));
      b.vel.set(0, 0);
      b.pos.x = lerp(b.from.x, b.body.x, Ease.inOutSine(kk));
      b.pos.z = lerp(b.from.z, b.body.z, Ease.inOutSine(kk));
      b.lift = Math.sin(kk * Math.PI) * 6.5;
      zoneAt(b, (0.45 + b.stT) / (0.45 + air));
      if (b.whistle) b.whistle.set(b.pos.x, b.arena.h + b.lift + 1.5, b.pos.z);
      if (Math.random() < 0.6) G.fx.sparkle(b.to.x + rand(-1, 1), b.arena.h + rand(0.3, 5), b.to.z + rand(-1, 1), 0xe8f6ff, 1, 0.2);
      if (b.st <= 0) {
        b.lift = 0; b.squash = 1.3;
        G.fx.ground.remove(b.shadow); b.shadow = null;
        if (b.whistle) { b.whistle.stop(); b.whistle = null; }
        G.cam.shake(1.1); sfx('stomp', b.at(0)); sfx('snow', b.at(0.3));
        G.fx.snowBurst(b.pos.x, b.arena.h, b.pos.z, 30, 1.6);
        G.fx.ground.crack(b.pos.x, b.arena.h, b.pos.z, 2.5);
        // the disc is the damage: inside it (centred on b.to) a landing hurts, unless Pip is in the air (C2) and
        // clear of the body itself
        const dd = len2(pl.pos.x - b.to.x, pl.pos.z - b.to.z), db = len2(pl.pos.x - b.pos.x, pl.pos.z - b.pos.z);
        if (dd < TA.frostDisc && (db < b.r + pl.r || (pl.alt ?? 0) <= TA.ringJump)) G.game.playerHurt(TA.bossDmg.leap, b.pos.x, b.pos.z, 10, 'boss');
        b.body = null;
        if (b.enraged) {
          for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; G.game.spawnProjectile('snowball', b.pos.x, b.arena.h + 1.2, b.pos.z, a, 5, { vy: 4, grav: 9 }); }
        }
        b.openFor('recover', 0.9 / k);
      }
    },
    throwWind(b, dt, { k, toP, d }) {
      b.facing = dampAngle(b.facing, toP, 8, dt);
      b.squash = -Math.sin((b.stT / TA.throwWind) * Math.PI) * 0.4;
      if (b.st <= 0) {
        // a fan of flat throws at Pip's chest height; the middle one (aimed at Pip) gets the landing reticle and the
        // whistle, the others read by their ground shadows
        const n = b.enraged ? 7 : 5, g = 9, pl = G.player;
        const T = clamp(d / TA.snowK, TA.snowT[0], TA.snowT[1]);
        for (let i = 0; i < n; i++) {
          const a = toP + (i - (n - 1) / 2) * 0.22;
          const x0 = b.pos.x + Math.sin(a) * 1.2, y0 = b.arena.h + 2.2, z0 = b.pos.z + Math.cos(a) * 1.2;
          const tx = b.pos.x + Math.sin(a) * d, tz = b.pos.z + Math.cos(a) * d, dd = len2(tx - x0, tz - z0);
          const vy = (g * T) / 2 + (pl.pos.y + 0.5 - y0) / T;
          G.game.spawnProjectile('snowball', x0, y0, z0, Math.atan2(tx - x0, tz - z0), dd / T, { vy, grav: g, scale: 1.4, r: 0.3, target: i === (n - 1) / 2 ? { x: tx, y: G.world.ground(tx, tz), z: tz, T } : null, whistle: i === (n - 1) / 2 });
        }
        sfx('throw', b.at(2.2));
        b.set('recover', 0.6 / k);
      }
    },
    slideWind(b, dt, { toP }) {
      b.facing = dampAngle(b.facing, b.cd, 10, dt);
      b.squash = Math.min(0.8, b.squash + dt * 4);
      if (b.stT < b.windDur - TA.stripeLock) b.cd = dampAngle(b.cd, toP, 3, dt);
      if (b.tele) { b.tele.m.rotation.y = b.cd; b.tele.m.material.uniforms.uLen.value = b.tele.len = b.slideLen(b.cd); }
      if (b.st <= 0) { G.fx.ground.remove(b.tele); b.tele = null; b.set('slide', TA.slide[1]); sfx('slide', b.at(0.5)); }
    },
    slide(b, dt, { k }) {
      const sp = TA.slide[0] * Math.sqrt(k);
      b.vel.set(Math.sin(b.cd) * sp, Math.cos(b.cd) * sp);
      b.facing = b.cd;
      if (Math.random() < 0.8) G.fx.snowBurst(b.pos.x, b.arena.h, b.pos.z, 2, 0.5);
      b.onEdge = () => {
        // bonk: the arena wall ends the slide (the old bounce went on along a path no stripe showed)
        b.vel.set(0, 0);
        b.squash = 1; G.cam.shake(0.5); G.fx.snowBurst(b.pos.x, b.arena.h, b.pos.z, 14, 1); sfx('bonk', b.at(1));
        b.openFor('recover', TA.slide[2]);
      };
      if (b.st <= 0) b.openFor('recover', 0.7);
    },
    recover(b, dt, { k }) {
      b.vel.multiplyScalar(0.85);
      if (b.st <= 0) { b.set('walk', 0); b.cool = rand(...b.runner.cool) / k; }
    },
  },
};
