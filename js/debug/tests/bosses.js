// S-043 in-page suite `bosses` (registered by js/debug/tests.js; only loaded with ?debug=1): the boss framework
// (js/boss/: defs, the move runner, one module per boss). The three Catchers run on it (Grumble S-043, Pinch and Frostbun
// S-044), and a boss lives where its def's arena anchor is, in any realm (S-044). Handover, Talk, nap and Wake are def
// data for any boss (S-045): the sandbox dummy plays them through with no code of its own. Sir Rollo's tests: rollo.js.
// Bible: docs/roadmap/bible/creatures.md#boss-framework
import { EV } from '../../events.js';
import { store } from '../../core.js';
import { BOSS_DEFS, BOSS_MODS, registerBoss, unregisterBoss } from '../../boss/defs.js';
import { SAVE_KEY, rematch } from '../../data.js';
import { t as text } from '../../text/index.js';
import { addScenes, getScene, removeScenes } from '../../scenes.js';
import { combat as TC } from '../../tune.js';
import { Boss } from '../../bosses.js';
import { fight, rec, stubHurt } from './wp5.js';
import { shadowCounter } from '../debug.js';
import rollo, { heavy as rolloHeavy } from './rollo.js';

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

/** run frames until cond() (at most max) → frames run, or -1 */
function until(t, cond, max) {
  for (let i = 0; i < max; i++) { if (cond()) return i; t.frames(1); }
  return cond() ? max : -1;
}
/** confirm the open boxes with Use presses until none opens for 1.2 s → each box's lines */
function confirmAll(t) {
  const ui = t.game.ui, boxes = [];
  for (let k = 0; k < 8; k++) {
    if (until(t, () => !!ui.dlg, 75) < 0) break;
    const d = ui.dlg, lines = d.lines.slice();
    for (let i = 0; i < 80 && ui.dlg === d; i++) { t.D.press('interact', 0); t.frames(3); }
    boxes.push(lines);
  }
  return boxes;
}
/** into the sandbox with W.arenas.dummy (the sandbox has no arena of its own; its entrance faces +x, away from the
 *  walk-in home portal at (0, 8)) and its actors spawned from the save */
async function sandboxArena(t) {
  const { game, D } = t;
  const to = await D.realm('sandbox', 'centre');
  const W = game.world;
  W.arenas.dummy = { x: 0, z: 0, r: 10, h: W.ground(0, 0), entAng: Math.PI / 2, outside: { x: 14, z: 0 } };
  game.spawnWorldActors();
  return to;
}
/** Pip 1 m out from boss b's body on its entrance side, looking at its aim point (as act1's Talk test stands), a few
 *  frames on → the Use prompt's label */
function promptAt(t, b) {
  const a = b.arena, d = b.r + 1.0, x = b.pos.x + Math.sin(a.entAng) * d, z = b.pos.z + Math.cos(a.entAng) * d;
  t.D.teleport(x, z, Math.atan2(b.pos.x - x, b.pos.z - z), 0);
  t.D.lookAt(b.pos.x, a.h + TC.aimPts.guardian[0] * b.height, b.pos.z);
  t.frames(3);
  return t.game.target && t.game.target.label;
}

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
    ["Grumble's moves fire by name: the shipped states, telegraph kinds and leads", (t) => {
      const rows = {};
      for (const [name, want] of Object.entries(GRUMBLE_SHIPPED)) {
        const b = still(t, 'woods');   // (a fresh fight each: in the last one's he goes on attacking, and a spore that lands as the move is forced freezes its first frame)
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
        const to = await D.realm('sandbox', 'centre');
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
    ['S-045: a def handover in the sandbox: sit, three lines, reward, [E] Talk until Pip leaves, then [E] Wake and its gems once', async (t) => {
      const { game, D } = t;
      const id = 'sandbox:test_boss', S = () => game.S, LINES = [1, 2, 3].map((n) => 'home.handover.woods.' + n);
      const TALK = ['home.catcher.woods.before.1', 'home.catcher.woods.before.2'];
      const def = {
        ...BOSS_DEFS.woods, id, realm: 'sandbox', name: 'Test Boss', arena: { anchor: 'dummy', r: 10, shape: 'round', seal: 'vines' }, reward: null,
        handover: { lines: LINES, title: 'A Test Boss Sits', reward: { flag: 'test:s045.reward' }, sit: 'dizzy' },
        after: { anchor: 'dummy', talk: TALK },
        plushie: { name: 'Test Boss plushie', desc: 'Soft.', got: 'A Test Boss plushie!' },
        rematch: { hpK: 1.25, enrage: 0.75, gems: 60, verb: 'Wake' },
      };
      let b = null;
      try {
        if (game.fight) game.endFight(true);
        registerBoss(def, BOSS_MODS.woods);
        t.ok(!!getScene('handover-test_boss'), 'registerBoss built and registered handover-test_boss');
        const to = await sandboxArena(t);
        t.ok(to && to.id === 'sandbox', 'in the sandbox', to);
        b = game.bosses[id];
        t.ok(b && !b.rematch && b.state === 'sleep', 'the dummy waits at its anchor for a first fight');
        // the fight, and the last hit: it sits down dizzy instead of bursting, and its handover scene runs
        D.teleport(8, 0, -Math.PI / 2, 0);
        game.startFight(id);
        t.ok(until(t, () => game.fight && game.fight.phase === 'intro', 10) >= 0, 'the fight starts');
        t.ok(D.killBoss(), 'killBoss');
        t.ok(until(t, () => b.sat, 3 * 60) >= 0, 'it sits down (sat), never bursting', { sitting: b.sitting, dead: b.dead });
        t.ok(game.bosses[id] === b, 'and stays in game.bosses');
        t.eq(S().bosses[id], true, 'S.bosses[key]');
        t.ok(until(t, () => game.cutscene && game.cutscene.id === 'handover-test_boss', 6 * 60) >= 0, 'handover-test_boss runs', D.scene.current());
        const boxes = confirmAll(t);
        t.eq(JSON.stringify(boxes.flat()), JSON.stringify(LINES.map((l) => text(l))), 'its three lines, in its boxes', boxes);
        t.ok(until(t, () => !game.cutscene, 6 * 60) >= 0, 'the scene ends');
        t.eq(S().flags['handover:' + id], true, 'handover:<key>');
        t.eq(S().flags['test:s045.reward'], true, 'the reward (a flag) is given');
        t.eq(S().flags['scene:handover-test_boss'], true, 'scene:handover-test_boss');
        t.ok(until(t, () => !game.fight, 5 * 60) >= 0, 'the won fight winds down (3.2 s, as a Catcher\'s)');
        // Talk while it sits, its after.talk lines in turn
        t.ok(b.sat && game.bosses[id] === b, 'still sitting after the scene');
        const tl = promptAt(t, b), pl = game.player;
        t.ok(tl === 'Talk · Test Boss', '[E] Talk · Test Boss: ' + tl, { state: pl.state, playing: game.playing, gs: game.state, menu: game.ui.menu, shop: !!game.ui.shop, trans: game.trans && Object.keys(game.trans), realm: game.realms.id, fight: game.fight && game.fight.phase, cut: !!game.cutscene, dlg: !!game.ui.dlg,
          d: Math.hypot(pl.pos.x - b.pos.x, pl.pos.z - b.pos.z), list: game.interactables().map((c) => c.kind), b: { x: b.pos.x, z: b.pos.z, sat: b.sat, h: b.height } });
        t.press('interact'); t.frames(2);
        t.eq(JSON.stringify(game.ui.dlg && game.ui.dlg.lines), JSON.stringify([text(TALK[0])]), 'Talk: its first after.talk line', game.ui.dlg && game.ui.dlg.lines);
        t.eq(game.ui.dlg && game.ui.dlg.name, 'Test Boss', 'in its name');
        confirmAll(t);
        t.ok(!rematch.available(S(), id), 'no rematch while it sits');
        // Pip leaves the realm: it naps (nap:<key>, persisted by quests-mod on EV.REALM)
        await D.realm('home');
        t.ok(until(t, () => S().flags['nap:' + id] === true, 60) >= 0, 'leaving the sandbox sets nap:<key>', S().flags);
        const stored = store.get(SAVE_KEY);
        t.eq(stored && stored.flags && stored.flags['nap:' + id], true, 'nap:<key> is persisted on leave');
        t.ok(!game.bosses[id], 'the dummy is not at home');
        t.ok(rematch.available(S(), id), 'rematch.available');
        // back: it naps at its after spot for a rematch, [E] Wake
        await sandboxArena(t);
        const r = game.bosses[id];
        t.ok(r && r.rematch && r.state === 'sleep' && !r.sat, 'it naps for a rematch, no longer sitting', r && { rematch: r.rematch, state: r.state, sat: r.sat });
        if (r) {
          t.eq(r.arena, game.world.arenas.dummy, 'at its after spot (after.anchor dummy: its arena)');
          t.eq(promptAt(t, r), 'Wake · Test Boss', '[E] Wake · Test Boss');
          t.frames(6);
          t.eq(game.fight, null, 'standing next to it starts nothing');
          const coins = S().coins || 0;
          t.press('interact'); t.frames(2);
          t.ok(game.fight && game.fight.boss === r, 'Use wakes it: the rematch fight');
          t.eq(r.maxHp, 60, 'round(1.25 × 48) HP');
          t.eq(r.enrageAt, 0.75, 'enraged from 75 %');
          t.ok(D.killBoss(), 'killBoss');
          t.ok(until(t, () => S().rematches[id] === true, 5 * 60) >= 0, 'S.rematches[key]');
          t.eq((S().coins || 0) - coins, 60, 'its 60 gems');
          t.ok(until(t, () => !game.fight, 5 * 60) >= 0, 'the fight winds down');
          t.eq(rematch.win(S(), id), 0, 'a second win pays nothing');
        }
      } finally {
        if (game.fight) game.endFight(false);
        if (game.cutscene) game.dropScenes();
        if (game.bosses[id]) { game.bosses[id].remove(); delete game.bosses[id]; }
        if (game.realms.id !== 'home') await D.realm('home');
        unregisterBoss(id);
        for (const k of ['handover:' + id, 'nap:' + id, 'scene:handover-test_boss', 'test:s045.reward']) delete S().flags[k];
        delete S().bosses[id]; delete S().rematches[id];
      }
    }],
    ['S-045: explicit handover.scene (start: call), distinct same-realm after.anchor rematch in configured arena, and TP camera fence', async (t) => {
      const { game, D } = t;
      const id = 'sandbox:after_boss', scId = 'test.call_handover', S = () => game.S;
      const def = {
        ...BOSS_DEFS.woods, id, realm: 'sandbox', name: 'After Boss', arena: { anchor: 'dummy', r: 10, shape: 'round', seal: 'vines' }, reward: null,
        handover: { scene: scId, reward: { flag: 'test:s045.call' }, sit: 'dizzy' },
        after: { anchor: 'bench', talk: ['home.catcher.woods.before.1'] },
        rematch: { hpK: 1.25, enrage: 0.75, gems: 60, verb: 'Wake' },
      };
      addScenes([{
        id: scId, realm: 'sandbox', title: 'Call Handover', start: 'call', when: 'in:sandbox.sandbox', cast: { b: 'boss:' + id }, skippable: true, replay: true,
        steps: [{ say: 'b', t: 'home.handover.woods.1' }, { flag: 'handover:' + id }, { flag: 'test:s045.call' }], after: [],
      }]);
      const setupSandbox = async () => {
        await D.realm('sandbox', 'centre');
        const W = game.world;
        W.arenas.dummy = { x: 0, z: 0, r: 10, h: W.ground(0, 0), entAng: Math.PI / 2, outside: { x: 14, z: 0 } };
        W.spawns = { ...(W.spawns || {}), bench: { x: -12, z: -12, facing: 0 } };
        game.disposeVineWalls();
        game.buildVineWalls();
        game.spawnWorldActors();
      };
      try {
        if (game.fight) game.endFight(true);
        registerBoss(def, BOSS_MODS.woods);
        await setupSandbox();
        // 1. explicit handover.scene with start:'call' fires on first defeat
        D.teleport(8, 0, -Math.PI / 2, 0);
        game.startFight(id);
        t.ok(until(t, () => game.fight && game.fight.phase === 'intro', 10) >= 0, 'first fight starts');
        // 2. TP camera fence resolves the arena via arenaOf / fight.arena even when boss id !== anchor
        D.view('tp');
        t.frames(20);
        t.ok(game.vines[id] && game.vines[id].k > 0.05, 'vines rose for sandbox boss at anchor dummy', game.vines[id] && game.vines[id].k);
        t.ok(game.view.tp.fence && game.view.tp.fence.x === 0 && game.view.tp.fence.z === 0, 'TP camera fence tracks configured arena', game.view.tp.fence);
        D.view('fp');
        const b1 = game.bosses[id];
        let curAtDefeat = null;
        const offDef = game.events.on(EV.BOSS_DEFEATED, () => { curAtDefeat = game.curRegion; });
        try {
          t.ok(D.killBoss(), 'killBoss (first win)');
          // keep curRegion stale right across BOSS_DEFEATED (past the 0.75 s banner debounce) to prove sceneCtx reads W.regionAt()
          t.ok(until(t, () => b1.deathT >= 0.85, 2 * 60) >= 0, 'sit nears completion');
          game.curRegion = 99; game.pendT = 0;
          t.ok(until(t, () => game.cutscene && game.cutscene.id === scId, 6 * 60) >= 0, 'explicit start:call handover.scene plays on defeat', D.scene.current());
        } finally { offDef(); }
        t.eq(curAtDefeat, 99, 'curRegion was still stale when BOSS_DEFEATED fired');
        confirmAll(t);
        t.ok(until(t, () => !game.cutscene, 6 * 60) >= 0, 'handover finishes');
        t.eq(S().flags['handover:' + id], true, 'handover flag set');
        t.eq(S().flags['test:s045.call'], true, 'call handover reward applied');
        t.ok(until(t, () => !game.fight, 5 * 60) >= 0, 'first fight ends');
        // 3. leave and return: sleeping rematch spawns at distinct after.anchor ('bench'), wakes into configured arena ('dummy')
        await D.realm('home');
        t.ok(until(t, () => S().flags['nap:' + id] === true, 60) >= 0, 'nap flag set on leave');
        await setupSandbox();
        const r = game.bosses[id];
        t.ok(r && r.rematch && r.state === 'sleep', 'rematch boss sleeps');
        t.eq(r.arena, game.world.arenas.dummy, 'rematch boss keeps configured arena');
        t.ok(Math.hypot(r.pos.x + 12, r.pos.z + 12) < 0.1, 'sleeping boss sits at distinct after.anchor bench', { x: r.pos.x, z: r.pos.z });
        // stand next to bench and wake it
        const d = r.r + 1.0;
        D.teleport(r.pos.x, r.pos.z + d, Math.PI, 0);
        D.lookAt(r.pos.x, r.pos.y + TC.aimPts.guardian[0] * r.height, r.pos.z);
        t.frames(3);
        t.eq(game.target && game.target.label, 'Wake · After Boss', 'Wake offered at distinct after.anchor');
        t.press('interact'); t.frames(2);
        t.ok(game.fight && game.fight.arena === game.world.arenas.dummy, 'Wake starts fight in configured arena dummy');
        t.ok(Math.hypot(r.pos.x, r.pos.z) < 0.5, 'boss moved into configured arena for the fight', { x: r.pos.x, z: r.pos.z });
        t.eq(game.vines[id] && game.vines[id].target, 1, 'vines seal the configured arena');
        // getting dizzy returns Pip to the after spot and puts the sleeping boss back there
        game.ui.feed.clear();   // (the test before this one told of its gems a second of real time ago)
        game.playerDown();
        t.ok(until(t, () => !game.fight && game.player.state === 'normal' && !game.trans, 6 * 60) >= 0, 'dizzy respawn finishes');
        t.eq(game.ui.toastEl && game.ui.toastEl.textContent, 'Pip woke up beside After Boss.', 'dizzy toast matches the after-spot respawn');
        t.ok(Math.hypot(game.player.pos.x + 12, game.player.pos.z + 12) < 4, 'Pip returned to after spot after dizzy', { x: game.player.pos.x, z: game.player.pos.z });
        const r2 = game.bosses[id];
        t.ok(r2 && r2.rematch && r2.state === 'sleep' && Math.hypot(r2.pos.x + 12, r2.pos.z + 12) < 0.1, 'boss sleeps back at after spot after dizzy', r2 && { x: r2.pos.x, z: r2.pos.z });
        // wake again and win
        D.teleport(r2.pos.x, r2.pos.z + d, Math.PI, 0);
        D.lookAt(r2.pos.x, r2.pos.y + TC.aimPts.guardian[0] * r2.height, r2.pos.z);
        t.frames(3);
        t.press('interact'); t.frames(2);
        t.ok(game.fight && game.fight.arena === game.world.arenas.dummy, 'second Wake starts fight in configured arena');
        t.ok(D.killBoss(), 'killBoss (rematch)');
        t.ok(until(t, () => S().rematches[id] === true, 5 * 60) >= 0, 'rematch win recorded');
        t.ok(until(t, () => !game.fight, 5 * 60) >= 0, 'rematch ends');
        t.ok(Math.hypot(game.player.pos.x + 12, game.player.pos.z + 12) < 4, 'Pip returned to after spot after rematch win', { x: game.player.pos.x, z: game.player.pos.z });
        t.eq(game.cutscene, null, 'rematch never replays call handover');
      } finally {
        D.view('fp');
        if (game.fight) game.endFight(false);
        if (game.cutscene) game.dropScenes();
        if (game.bosses[id]) { game.bosses[id].remove(); delete game.bosses[id]; }
        if (game.realms.id !== 'home') await D.realm('home');
        unregisterBoss(id);
        removeScenes(scId);
        for (const k of ['handover:' + id, 'nap:' + id, 'scene:' + scId, 'test:s045.call']) delete S().flags[k];
        delete S().bosses[id]; delete S().rematches[id];
      }
    }],
    ...rollo,   // S-061a: Sir Rollo, in his own dungeon
  ], { desc: 'S-043: the boss framework (defs, move runner) with Grumble Shroom ported; S-061a: Sir Rollo', prepare: { view: 'fp', pose: 'meadow', god: false, freeze: false, time: 12 } });

  // the balance rows of the bosses that are no Catchers (theirs: wp5-heavy): 50 whole fights by bots (js/debug/tests/rollo-bots.js), local
  // only. opts { seeds (how many, or a list), react (s), tune { cool, coolP2, n, nP2, timeout } }: other fights than the table's
  suite('bosses-heavy', [...rolloHeavy], { desc: 'S-061b: Sir Rollo against the bible\'s balance targets', heavy: true, prepare: { view: 'fp', pose: 'meadow', god: false, freeze: false, time: 12 } });

  // perf checkpoint 1 (S-047, charter.md#budgets-checkpoints): heavy, local only (`node tests/inpage.mjs bosses-perf`;
  // INPAGE_GPU=1 for the machine's GPU). opts { secs (30), every (15: one drawn frame in `every`), ids, cams }
  suite('bosses-perf', [
    ['three boss fights, 30 s each in both cameras (seed 3, Pip 6 m out): the worst drawn frame\'s calls and tris within budget, and Boss.update CPU per step', (t) => {
      const { game, D } = t, o = t.opts || {};
      const steps = Math.round((o.secs || 30) * 60), every = Math.max(1, o.every || 15), rows = [];
      const info = game.renderer.info, render = info.render, autoReset = info.autoReset, prevDyn = t.settings.get('dynRes');
      const pq = (a, k) => (a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * k))] : null);
      const r3 = (v) => +v.toFixed(3);
      t.settings.set('dynRes', false); D.freezeTime(true);
      info.autoReset = false;   // one count for the whole frame (the loop resets it before the shadow pass), as perf.views
      const sc = shadowCounter(game);
      try {
        for (const cam of o.cams || ['fp', 'tp']) {
          for (const id of o.ids || ['woods', 'peaks', 'shores']) {
            if (game.fight) game.endFight(true);
            t.clearEnemies(); t.resetPlayer(); D.setView(cam);
            D.seed(3);
            const b = fight(t, id, 6);
            b.cool = 1;   // fight() parks the boss (cool 99, for the move tests): here it picks its moves as in play
            // Boss.update's own CPU time, wrapped on this instance only (the shipped code is not instrumented)
            const upd = b.update, ms = [];
            b.update = function (dt) { const t0 = performance.now(); try { return upd.call(this, dt); } finally { ms.push(performance.now() - t0); } };
            const worst = { calls: null, main: null, tris: null }, aim = () => D.lookAt(b.pos.x, b.pos.y + b.height * 0.5, b.pos.z);
            let maxEnemies = 0, fightSteps = 0, moves = 0;
            const offTel = game.events.on(EV.TELEGRAPH, (p) => { if (p && p.source === b) moves++; });
            try {
              for (let i = 0; i < steps && game.fight; i++) {
                aim();   // Pip keeps the boss in view, as a player watching its tells does
                const draw = i % every === every - 1;
                if (draw) sc.last.frames.length = 0;
                t.frames(1, { draw });
                if (game.fight && game.fight.phase === 'fight') fightSteps++;
                maxEnemies = Math.max(maxEnemies, game.enemies.length);
                if (!draw) continue;
                const sh = sc.last.frames.reduce((a, f) => [a[0] + f[0], a[1] + f[1]], [0, 0]), vm = cam === 'fp' && typeof D.vm === 'function' ? (D.vm().calls || 0) : 0;
                const f = { step: i, state: b.state, totalCalls: render.calls, mainCalls: render.calls - sh[0] - vm, totalTris: render.triangles, mainTris: render.triangles - sh[1], shadowCalls: sh[0], vmCalls: vm };
                if (!worst.calls || f.totalCalls > worst.calls.totalCalls) worst.calls = f;
                if (!worst.main || f.mainCalls > worst.main.mainCalls) worst.main = f;   // its own maximum: not always the same frame
                if (!worst.tris || f.totalTris > worst.tris.totalTris) worst.tris = f;
              }
            } finally { delete b.update; offTel(); }   // back to Boss.prototype.update
            const nz = ms.filter((v) => v > 0);
            rows.push({
              cam, id, steps: ms.length, fightSteps, moves, maxEnemies, worstCalls: worst.calls, worstMain: worst.main, worstTris: worst.tris,
              // performance.now() is coarsened in a page that is not cross-origin isolated (Chromium: 0.1 ms steps), so
              // the median of single steps is often 0: the mean over every step is the steadier figure
              updMs: { p50: r3(pq(ms, 0.5) || 0), p95: r3(pq(ms, 0.95) || 0), max: r3(Math.max(0, ...ms)), mean: r3(ms.reduce((a, v) => a + v, 0) / Math.max(1, ms.length)), tick: nz.length ? r3(Math.min(...nz)) : 0 },
            });
            if (game.fight) game.endFight(true);
            t.clearEnemies();
          }
        }
      } finally { sc.off(); info.autoReset = autoReset; t.settings.set('dynRes', prevDyn); D.freezeTime(false); D.seed(null); D.setView('fp'); }
      t.note('rows', rows);
      t.eq(rows.length, (o.cams || ['fp', 'tp']).length * (o.ids || ['woods', 'peaks', 'shores']).length, 'a row per boss per camera');
      for (const r of rows) {
        const where = `${r.cam} ${r.id}`, c = r.worstCalls, m = r.worstMain, w = r.worstTris;
        t.ok(r.fightSteps >= steps * 0.9 && r.steps >= r.fightSteps, `${where}: the fight ran (${r.fightSteps} of ${steps} steps in the fight phase, Boss.update ${r.steps} times)`, r);
        t.ok(r.moves > 0, `${where}: the boss attacked (${r.moves} tells)`, r);
        t.ok(m && m.mainCalls <= 200, `${where}: worst frame main calls ${m && m.mainCalls} ≤ 200`, m);
        t.ok(c && c.totalCalls <= 300, `${where}: worst frame total calls ${c && c.totalCalls} ≤ 300`, c);
        t.ok(w && w.totalTris <= 1.3e6, `${where}: worst frame tris ${w && w.totalTris} ≤ 1.3 M`, w);
      }
    }],
  ], { desc: 'S-047 perf checkpoint 1: the three boss fights\' worst frames and Boss.update CPU; opts { secs, every, ids, cams }', heavy: true, prepare: { view: 'fp', pose: 'spawn', god: true, freeze: false, time: 12 } });
}
