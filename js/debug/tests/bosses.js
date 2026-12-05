// S-043 in-page suite `bosses` (registered by js/debug/tests.js; only loaded with ?debug=1): the boss framework
// (js/boss/: defs, the move runner, one module per boss). Grumble Shroom runs on it; Pinch and Frostbun join in S-044.
// Bible: docs/roadmap/bible/creatures.md#boss-framework
import { EV } from '../../events.js';
import { BOSS_DEFS } from '../../boss/defs.js';
import { MoveRunner } from '../../boss/runner.js';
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
