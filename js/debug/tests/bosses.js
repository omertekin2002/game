// S-043 in-page suite `bosses` (registered by js/debug/tests.js; only loaded with ?debug=1): the boss framework
// (js/boss/: defs, the move runner, one module per boss). The three Catchers run on it (Grumble S-043, Pinch and Frostbun
// S-044), and a boss lives where its def's arena anchor is, in any realm (S-044).
// Bible: docs/roadmap/bible/creatures.md#boss-framework
import { EV } from '../../events.js';
import { BOSS_DEFS, BOSS_MODS } from '../../boss/defs.js';
import { MoveRunner } from '../../boss/runner.js';
import { Boss } from '../../bosses.js';
import { fight, rec, stubHurt } from './wp5.js';

// What each Grumble move does when forced with G.debug.actors.boss(name) from fight(t, 'woods', 6), recorded on the
// stack before S-043 (the aiShroom state machine, cba103f): its state sequence and its EV.TELEGRAPH kinds and leads (s)
// in order. The shipped numbers: the stomp's slam 0.55 + 0.5 + ringEta(6.5) and then its ring's own telegraph as it
// leaves (fight.js), the spores 0.55 + max(0, d − 2.0) / 4.2, the summon 0.9 + 0.6
export const GRUMBLE_SHIPPED = {
  stomp: { states: ['stompCrouch', 'stompAir', 'recover', 'walk'], tels: [['slam', 1.757179], ['ring', 0.707179]] },
  spores: { states: ['sporeWind', 'recover', 'walk'], tels: [['shot', 1.489683]] },
  summon: { states: ['summon', 'recover', 'walk'], tels: [['summon', 1.5]] },
};

// What each Pinch and Frostbun move does when forced from a still Pip 6 m out (still() below), recorded on the stack
// before S-044 (the aiCrab / aiFrost state machines, 02bb439): the charge 0.8 + (d − touchR) / 13 and its wall bonk,
// the bubbles TA.bubbleWind + max(0, d − 2.2) / 3.6, the snap TA.snapWind, the leap 0.45 + 1.15, the throw
// TA.throwWind + clamp(d / 8, 0.45, 1.1), the slide TA.slideWind + (d − touchR) / 10
export const CATCHERS_SHIPPED = {
  shores: {
    charge: { states: ['chargeWind', 'charge', 'stunned', 'recover', 'walk'], tels: [['charge', 1.105288]] },
    bubbles: { states: ['bubbleWind', 'bubbles', 'recover', 'walk'], tels: [['shot', 1.652429]] },
    snap: { states: ['snapWind', 'snap', 'recover', 'walk'], tels: [['lunge', 0.75]] },
  },
  peaks: {
    leap: { states: ['crouch', 'air', 'recover', 'walk'], tels: [['leap', 1.6]] },
    throw: { states: ['throwWind', 'recover', 'walk'], tels: [['shot', 1.34375]] },
    slide: { states: ['slideWind', 'slide', 'recover', 'walk'], tels: [['charge', 1.013]] },
  },
};

/** force move `name`, step until the boss is back to 'walk' (at most n frames) → { ok, states, tels } */
function runMove(t, b, name, n = 300) {
  const { game, D } = t;
  const R = rec(game, [EV.TELEGRAPH]), H = stubHurt(game), states = [];
  let ok = false;
  try {
    ok = D.actors.boss(name);
    for (let i = 0; i < n; i++) {
      t.frames(1);
      if (states[states.length - 1] !== b.state) states.push(b.state);
      if (states.length > 1 && b.state === 'walk') break;
    }
  } finally { R.off(); H.restore(); }
  return { ok, states, tels: R.got.filter((q) => q.p.source === b).map((q) => ({ kind: q.p.kind, lead: q.p.t })) };
}

/** a fresh fight with `id`, Pip standing still exactly 6 m out on the entrance side (a rush before leaves him moving) */
function still(t, id) {
  if (t.game.fight) t.game.endFight(true);
  t.clearEnemies(); t.resetPlayer();
  const b = fight(t, id, 6), a = b.arena, pl = t.game.player;
  pl.vel.set(0, 0);
  const px = a.x + Math.sin(a.entAng) * 6, pz = a.z + Math.cos(a.entAng) * 6;
  t.D.teleport(px, pz, Math.atan2(a.x - px, a.z - pz), 0);
  return b;
}

export default function register(suite) {
  suite('bosses', [
    ["Grumble runs on the move runner (BOSS_DEFS.woods, js/boss/grumble.js)", (t) => {
      const b = fight(t, 'woods', 6);
      t.ok(b.runner instanceof MoveRunner, 'the woods boss has a MoveRunner');
      t.eq(b.def, BOSS_DEFS.woods, 'its def is BOSS_DEFS.woods');
      t.eq(typeof b.aiShroom, 'undefined', 'aiShroom is gone');
      t.eq(b.r, 1.35, 'body radius');
      t.eq(b.maxHp, 48, 'HP');
      t.eq(b.enrageAt, 0.5, 'enrages at half HP in a first fight');
    }],
    ["Grumble's moves fire by name: the shipped states, telegraph kinds and leads", (t) => {
      const rows = {};
      for (const [name, want] of Object.entries(GRUMBLE_SHIPPED)) {
        t.clearEnemies(); t.resetPlayer();
        const b = fight(t, 'woods', 6);
        const r = runMove(t, b, name);
        rows[name] = { states: r.states, tels: r.tels.map((q) => ({ kind: q.kind, lead: +q.lead.toFixed(6) })) };
        t.ok(r.ok, name + ': G.debug.actors.boss queues it', r.ok);
        t.eq(r.states.join(' > '), want.states.join(' > '), name + ': state sequence');
        t.eq(r.tels.length, want.tels.length, name + ': telegraph count');
        want.tels.forEach(([kind, lead], i) => {
          const q = r.tels[i] || {};
          t.eq(q.kind, kind, name + ': telegraph ' + i + ' kind');
          t.near(q.lead, lead, 1e-4, name + ': telegraph ' + i + ' lead');
        });
        if (name === 'summon') t.eq(t.game.enemies.filter((e) => e.minion && e.alive).length, 2, 'summon: two Shroomlets');
      }
      t.note('moves', rows);
      t.clearEnemies();
    }],
    ['Pinch and Frostbun run on the move runner (BOSS_DEFS.shores, .peaks; js/boss/pinch.js, frostbun.js)', (t) => {
      for (const [id, r, hp] of [['shores', 1.55, 48], ['peaks', 1.35, 50]]) {
        const b = still(t, id);
        t.ok(b.runner instanceof MoveRunner && b.runner.mod === BOSS_MODS[id], id + ': a MoveRunner on its module');
        t.eq(b.def, BOSS_DEFS[id], id + ': its def');
        t.eq(typeof b.aiCrab + typeof b.aiFrost + typeof b.pickAttack, 'undefinedundefinedundefined', id + ': aiCrab, aiFrost and pickAttack are gone');
        t.eq(b.r, r, id + ': body radius');
        t.eq(b.maxHp, hp, id + ': HP');
        t.eq(b.arena, t.game.world.arenas[BOSS_DEFS[id].arena.anchor], id + ': its arena is its anchor in W.arenas');
      }
      t.game.endFight(true);
    }],
    ["Pinch's and Frostbun's moves fire by name: the shipped states, telegraph kinds and leads", (t) => {
      const rows = {};
      for (const [id, moves] of Object.entries(CATCHERS_SHIPPED)) {
        for (const [name, want] of Object.entries(moves)) {
          const b = still(t, id);
          const r = runMove(t, b, name);
          const key = id + '.' + name;
          rows[key] = { states: r.states, tels: r.tels.map((q) => ({ kind: q.kind, lead: +q.lead.toFixed(6) })) };
          t.ok(r.ok, key + ': G.debug.actors.boss queues it', r.ok);
          t.eq(r.states.join(' > '), want.states.join(' > '), key + ': state sequence');
          t.eq(r.tels.length, want.tels.length, key + ': telegraph count');
          want.tels.forEach(([kind, lead], i) => {
            const q = r.tels[i] || {};
            t.eq(q.kind, kind, key + ': telegraph ' + i + ' kind');
            t.near(q.lead, lead, 1e-4, key + ': telegraph ' + i + ' lead');
          });
        }
      }
      t.note('moves', rows);
      t.eq(t.D.actors.boss('stomp'), false, "'stomp' is not Frostbun's");
      t.game.endFight(true);
      t.clearEnemies();
    }],
    ['arenas come from W.arenas: a boss registered for the sandbox spawns at its anchor there, and leaving disposes it', async (t) => {
      const { game, D } = t;
      const id = 'sandbox:test_boss', def = { ...BOSS_DEFS.woods, id, realm: 'sandbox', name: 'Test Boss', arena: { anchor: 'dummy', r: 10, shape: 'round', seal: 'vines' }, reward: null };
      let b = null, disposed = 0, nMats = 0;
      try {
        if (game.fight) game.endFight(true);
        BOSS_DEFS[id] = def; BOSS_MODS[id] = BOSS_MODS.woods;
        // home: the Catchers come from their defs' anchors; the sandbox boss is not home's
        t.eq(game.realmBosses().map(([k]) => k).join(','), 'woods,peaks,shores', "home's bosses: the Catchers, by their anchors");
        t.eq(game.arenaOf(id), null, 'no arena for the sandbox boss at home');
        const to = await D.realm('sandbox');
        t.ok(to && to.id === 'sandbox', 'in the sandbox', to);
        const W = game.world;
        t.eq(game.realmBosses().length, 0, 'the sandbox has no arena yet: no boss');
        W.arenas.dummy = { x: 0, z: 0, r: 10, h: W.ground(0, 0), entAng: 0, outside: { x: 0, z: 14 } };
        game.spawnWorldActors();
        b = game.bosses[id];
        t.ok(b instanceof Boss, 'a Boss is created at the sandbox anchor', Object.keys(game.bosses));
        t.eq(Object.keys(game.bosses).join(','), id, 'and only it (no Catcher in the sandbox)');
        if (b) {
          t.eq(b.arena, W.arenas.dummy, 'its arena is W.arenas.dummy');
          t.eq([b.pos.x, b.pos.z].join(','), '0,0', 'at the anchor');
          t.eq(b.state, 'sleep', 'asleep until Pip walks in');
          t.ok(b.root.parent === game.scene, 'in the scene');
          nMats = b.mats.length;
          for (const m of b.mats) m.addEventListener('dispose', () => disposed++);
        }
        // Pip outside its ring (he arrives at the sandbox centre, inside it): a few steps of updateFight with a boss whose
        // arena has no vine wall, no fight started
        D.teleport(0, 14, Math.PI, 0);
        t.frames(3);
        t.eq(game.fight, null, 'no fight while Pip is outside');
        await D.realm('home');
        t.ok(!game.bosses[id], 'leaving the sandbox drops it from game.bosses');
        t.ok(b && !b.root.parent, 'its body is out of the scene');
        t.ok(nMats > 0 && disposed === nMats, `its ${nMats} materials are disposed`, { disposed, nMats });
        t.eq(Object.keys(game.bosses).filter((k) => BOSS_DEFS[k].realm === 'home').length, Object.keys(game.bosses).length, 'back home: only home bosses');
      } finally {
        if (game.fight) game.endFight(false);
        if (game.bosses[id]) { game.bosses[id].remove(); delete game.bosses[id]; }
        if (game.realms.id !== 'home') await D.realm('home');
        delete BOSS_DEFS[id]; delete BOSS_MODS[id];
      }
    }],
    ['a move outside the table is refused; a forced summon fires even with a minion about (weight 0)', (t) => {
      const { game, D } = t;
      const b = fight(t, 'woods', 6);
      t.eq(D.actors.boss('charge'), false, "'charge' is not Grumble's");
      t.eq(b.forceAtk ?? null, null, 'nothing queued');
      const r = runMove(t, b, 'summon');
      t.eq(r.states[0], 'summon', 'first summon');
      t.ok(game.enemies.filter((e) => e.minion && e.alive).length >= 1, 'a minion is about');
      b.set('walk', 0); b.cool = 99;
      const r2 = runMove(t, b, 'summon');
      t.eq(r2.states[0], 'summon', 'forced summon with minions about', r2.states);
      t.clearEnemies();
    }],
    ['enrage at half HP: 23 of 48 is enraged (speedK 1.4), 25 is not', (t) => {
      const b = fight(t, 'woods', 6);
      b.hp = 25;
      t.eq(b.enraged, false, '25 HP: calm');
      t.eq(b.speedK, 1, 'calm speedK');
      b.hp = 23;
      t.eq(b.enraged, true, '23 HP: enraged');
      t.eq(b.speedK, 1.4, 'enraged speedK');
    }],
  ], { desc: 'S-043: the boss framework (defs, move runner) with Grumble Shroom ported', prepare: { view: 'fp', pose: 'meadow', god: false, freeze: false, time: 12 } });
}
