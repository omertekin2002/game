// Grumble Shroom (woods): the boss module the move runner (runner.js) runs for BOSS_DEFS.woods (defs.js). The states are
// the shipped aiShroom `case` bodies, moved verbatim (`this` → `b`); the moves start their wind-ups exactly as the shipped
// walk did. State names are unchanged (tests and the HUD read boss.state). Bible: docs/roadmap/bible/creatures.md#boss-grumble
//
// A boss module is { moves: { name: { start(b, ctx) } }, states: { state: (b, dt, ctx) }, predicates: { name: (b) → bool },
//   always?(b, dt) }. ctx is the runner's { k (b.speedK), toP (yaw to Pip), d (m to Pip) } for the step; `always` runs
//   every step before the shrug checks, whatever the state (Boss.update)
import { G, sfx } from '../core.js';
import { Enemy, telegraph, hint } from '../entities.js';
import { clamp, dampAngle, rand } from '../util.js';
import { actors as TA } from '../tune.js';

/** the ring hint (C18): at the stomp's crouch, so it reads before the first ring arrives (fight.js keeps it as a fallback) */
export const RING_HINT = 'A glowing ring! Hop over it with {jump} or roll through it with {dash}.';

export default {
  moves: {
    stomp: {
      start(b) {
        const sp6 = 6.5 * (b.enraged ? 1.2 : 1);
        b.windUp('stompCrouch', 0.55, 'slam', 0.55 + 0.5 + b.ringEta(sp6));
        // the ring's first light wall glows at its feet from the crouch: seen from right beside the body too
        b.pre = G.fx.ground.band(b.pos.x, b.arena.h, b.pos.z, { r: b.r + TA.preRing[0], w: TA.preRing[1], h: TA.preRing[2], wallA: 0.6, floorA: 0.5, top: 0.12 });
        hint('wp5-ring', RING_HINT);   // read during the crouch, not 0.2 s before the first ring arrives
      },
    },
    spores: { start(b, { d }) { b.windUp('sporeWind', 0.55, 'shot', 0.55 + Math.max(0, d - 1.4 - 0.6) / 4.2); } },
    summon: { start(b) { b.windUp('summon', 0.9, 'summon', 0.9 + 0.6); } },
  },
  predicates: {
    /** summon only while fewer than TA.minions minions are about */
    minionsBelow: () => G.game.enemies.filter((e) => e.minion && e.alive).length < TA.minions,
  },
  states: {
    walk(b, dt, ctx) {
      const { k, toP, d } = ctx;
      b.facing = dampAngle(b.facing, toP, 4, dt);
      const sp = d > b.room + TA.roomWalk ? 1.6 * k : 0;   // walks up to just outside its personal space
      b.vel.set(Math.sin(b.facing) * sp, Math.cos(b.facing) * sp);
      if (b.runner.ready(dt)) b.runner.attack(ctx);
    },
    stompCrouch(b, dt, { toP }) {
      b.squash = Math.min(1, b.squash + dt * 4);
      b.facing = dampAngle(b.facing, toP, 6, dt);
      if (b.st <= 0) b.set('stompAir', 0.5);
    },
    stompAir(b, dt, { k }) {
      const kk = 1 - b.st / 0.5;
      b.lift = Math.sin(kk * Math.PI) * 2.2;
      if (b.st <= 0) {
        b.lift = 0; b.squash = 1.2;
        G.fx.dust(b.pos.x, b.pos.y, b.pos.z, 16, 0xd8c8a8);
        G.fx.ground.crack(b.pos.x, b.arena.h, b.pos.z, 2.5);
        b.ring(6.5 * (b.enraged ? 1.2 : 1), 0.9);
        if (b.pre) { b.pre.manual = false; b.pre.fade = 0.15; b.pre.life = 0; b.pre = null; }   // the ring takes over
        b.openFor('recover', 0.8 / k);
        b.echo = b.enraged ? 0.6 : 0;
      }
    },
    sporeWind(b, dt, { k, toP }) {
      b.facing = dampAngle(b.facing, toP, 8, dt);
      b.squash = -Math.sin((b.stT / 0.55) * Math.PI) * 0.5;
      if (b.st <= 0) {
        const n = b.enraged ? 7 : 5;
        for (let i = 0; i < n; i++) {
          const a = b.facing + (i - (n - 1) / 2) * 0.24;
          G.game.spawnProjectile('spore', b.pos.x + Math.sin(a) * 1.4, b.arena.h + 1.2, b.pos.z + Math.cos(a) * 1.4, a, 4.2, { scale: 1.3, r: 0.3 });
        }
        sfx('shoot', b.at(1.4));
        b.set('recover', 0.7 / k);
      }
    },
    summon(b) {
      b.squash = Math.sin(b.stT * 10) * 0.2;
      if (b.st <= 0) {
        for (let i = 0; i < 2; i++) {
          const a = b.facing + (i ? 1.4 : -1.4);
          const x = b.pos.x + Math.sin(a) * 2.6, z = b.pos.z + Math.cos(a) * 2.6;
          const e = new Enemy('mushroom', x, z, { minion: true });
          if (TA.minionHp) e.hp = e.maxHp = TA.minionHp;
          G.game.addEnemy(e);
          e.emerge('ground');
          G.fx.poof(x, b.arena.h, z, 0xe0c0ff, 10);
        }
        sfx('summon', b.at(1));
        b.set('recover', 0.6);
      }
    },
    recover(b, dt, { k }) {
      b.vel.multiplyScalar(0.8);
      if (b.st <= 0) { b.set('walk', 0); b.cool = rand(...b.runner.cool) / k; }
    },
  },
  /** the enraged echo ring, counted whatever the state (the old echo only ran down in 'recover' and fired during the next
   *  attack), with its own little hop tell TA.echoWarn s before; and the stomp's glow at its feet, brightening through
   *  the crouch and the hop and pulsing faster near the landing */
  always(b, dt) {
    if (b.echo > 0) {
      const was = b.echo;
      b.echo -= dt;
      if (was > TA.echoWarn && b.echo <= TA.echoWarn) { b.squash = 0.7; telegraph(b, 'ring', b.pos.x, b.pos.y + 0.5, b.pos.z, TA.echoWarn + b.ringEta(6.5)); }
      if (b.echo <= 0) { b.squash = -0.5; b.ring(6.5, 0.4); }
    }
    if (b.pre && b.pre.active && b.pre.manual) {
      const k = b.state === 'stompCrouch' ? 0.5 * clamp(b.stT / Math.max(0.05, b.windDur), 0, 1) : b.state === 'stompAir' ? 0.5 + 0.5 * clamp(b.stT / 0.5, 0, 1) : 1;
      b.pre.m.material.uniforms.uA.value = (0.45 + 0.55 * k) * (0.8 + 0.2 * Math.sin(b.t * (10 + 14 * k)));
    }
  },
};
