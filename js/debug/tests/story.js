// Story systems in-page suite (registered by js/debug/tests.js; only loaded with ?debug=1): the dialogue tables (S-032b).
//   story   a table entry outranks lines(S): Hoot speaks from the home table (S-033b), and with a planted entry's flag on,
//           Talk shows the entry's line from the text table (in its frame, with its effects after the last box); with
//           the planted entry gone, his table lines again; with his own entries gone too, Talk falls back to lines(S)
//           and G.debug.dialogue.fallbacks() counts it.
//           The scene scripts (S-034): Grumble's handover plays as the script handover-woods (three boxes, the S-005 end
//           state, scene:handover-woods); a replay from the journal changes nothing (the save, Pip's spot, the view
//           mode); a skip at any point leaves the save of the watched scene; a scene waits out a fight; every event
//           name the lint knows has a runtime handler.
// Later story steps add their tests here (systems.md#test-harness: journal, species and the rest get their own suites).
import { NPCS, SAVE_KEY, SEEDS } from '../../data.js';
import { addDialogue, entriesFor, removeDialogue } from '../../dialogue.js';
import { t as text } from '../../text/index.js';
import { SCENE_EVENT_NAMES, addScenes, getScene, removeScenes } from '../../scenes.js';
import { sceneEvent } from '../../cutscenes.js';
import { store } from '../../core.js';
import { yawOf } from '../../util.js';

let fresh = null;
/** the act1-fresh save fixture (fetched once from the served repo) → a fresh copy */
async function freshSave() {
  if (!fresh) fresh = await (await fetch(new URL('../../../tests/fixtures/saves/act1-fresh.json', import.meta.url))).json();
  return structuredClone(fresh);
}
/** Continue `obj` (G.debug.loadSave) and run the session fade-in and its greeting out */
function load(t, obj) {
  const { D, game } = t;
  D.loadSave(obj);
  for (let i = 0; i < 200 && (game.trans || game.ui.dlg); i++) { if (game.ui.dlg) t.dlgDone(); t.frames(3); }
  t.resetPlayer();
  t.frames(2);
}
/** read the open dialogue box with Use presses → its lines */
function readLines(t) {
  const ui = t.game.ui, d = ui.dlg, lines = d ? d.lines.slice() : [];
  for (let i = 0; i < 80 && d && ui.dlg === d; i++) { t.D.press('interact', 0); t.frames(3); }
  return lines;
}

/** run frames until cond() (at most max) → frames run, or -1 */
function until(t, cond, max) {
  for (let i = 0; i < max; i++) { if (cond()) return i; t.frames(1); }
  return cond() ? max : -1;
}
const handing = (c) => !!c && c.type === 'scene' && c.id === 'handover-woods';
/** the part of a save a scene decides (no clocks, position or look) */
const core = (s) => s && JSON.stringify({ seeds: s.seeds, bosses: s.bosses, flags: s.flags, coins: s.coins, hp: s.hp, ending: s.ending, items: s.items, quests: s.quests, v: s.v });
/** from act1-fresh: into Grumble's arena, the fight, killBoss, and on until his handover scene runs */
async function toHandover(t) {
  const { D, game } = t;
  load(t, await freshSave());
  t.ok(D.toBoss('woods') === 'woods', 'toBoss(woods)');
  t.frames(2);
  const a = game.world.arenas.woods;
  D.move(0, 1);
  until(t, () => { const p = game.player.pos; D.look(yawOf(a.x - p.x, a.z - p.z), 0); return !!game.fight; }, 15 * 60);
  D.move(0, 0);
  t.ok(until(t, () => game.fight && game.fight.phase === 'fight', 10 * 60) >= 0, 'the Grumble fight is on');
  t.ok(D.killBoss(), 'killBoss');
  t.ok(until(t, () => handing(game.cutscene), 3 * 60) >= 0, 'the handover-woods scene runs', D.scene.current());
}
/** confirm the open boxes (Use presses) until none is open and none opens for 1.2 s → the boxes' lines */
function confirmAll(t) {
  const ui = t.game.ui, boxes = [];
  for (let k = 0; k < 8; k++) {
    if (until(t, () => !!ui.dlg, 75) < 0) break;
    boxes.push(readLines(t));
  }
  return boxes;
}

export default function register(suite) {
  suite('story', [
    ['a table entry outranks lines(S) (S-032b)', async (t) => {
      const { game, D, ui } = t;
      // a fresh save at noon: no star box (night only) and no memory line (no Catcher calmed) ahead of the lines
      load(t, await freshSave());
      const hoot = NPCS.find((n) => n.id === 'hoot'), shipped = hoot.lines(game.S), dlgEl = document.getElementById('dialogue');
      const talk = () => {
        D.standAt('hoot'); t.frames(3);
        t.eq(game.target && game.target.label, 'Talk · Professor Hoot', 'the prompt');
        t.press('interact'); t.frames(2);
        t.ok(ui.dlg && ui.dlg.name === 'Professor Hoot', 'his dialogue box');
        const frame = [...dlgEl.classList].filter((c) => c.startsWith('frame-'));
        const lines = readLines(t);
        t.frames(10);
        return { lines, frame };
      };
      const entry = { id: 'test.hoot', npc: 'hoot', when: 'flag:test:dlg', lines: ['ui.test.dialogue'], frame: 'mote', set: ['set:test:dlg.after'], priority: 100 };
      t.eq(text('ui.test.dialogue'), 'Hoo! This line came from a table.', 'the test line is in the ui table');
      t.eq(hoot.talk, 'home', 'Hoot speaks from the home table (S-033b)');
      const own = entriesFor('hoot'), fb0 = D.dialogue.fallbacks();
      D.freezeTime(true); D.setTime(12);
      try {
        addDialogue([entry]);
        t.eq(JSON.stringify(D.dialogue.pick('hoot')), JSON.stringify({ main: 'home.hoot.tips', pre: null, post: null, lines: ['home.npc.hoot.tips.1', 'home.npc.hoot.tips.2', 'home.npc.hoot.tips.3'] }), 'flag off: his own catch-all entry');
        const off = talk();
        t.eq(JSON.stringify(off.lines), JSON.stringify(shipped), 'flag off: the table says his shipped lines, word for word');
        t.eq(off.frame.length, 0, 'in the default frame');
        D.flags.set('test:dlg', true);
        t.eq(JSON.stringify(D.dialogue.pick('hoot')), JSON.stringify({ main: 'test.hoot', pre: null, post: null, lines: ['ui.test.dialogue'] }), 'G.debug.dialogue.pick names the entry');
        const on = talk();
        t.eq(JSON.stringify(on.lines), JSON.stringify(['Hoo! This line came from a table.']), 'the box shows the table line');
        t.eq(JSON.stringify(on.frame), JSON.stringify(['frame-mote']), 'in the entry\'s frame');
        t.eq(D.flags.get('test:dlg.after'), true, 'its effect ran after the last box');
        removeDialogue('test.hoot');
        const back = talk();
        t.eq(JSON.stringify(back.lines), JSON.stringify(hoot.lines(game.S)), 'planted entry removed: his table lines again');
        t.eq(back.frame.length, 0, 'the frame does not carry over');
        t.eq(D.dialogue.fallbacks(), fb0, 'no Talk so far fell back to lines(S)');
        // his own entries gone: no entry holds, so the Talk falls back to lines(S) and the debug counter counts it
        removeDialogue(...own.map((e) => e.id));
        t.eq(JSON.stringify(D.dialogue.pick('hoot')), JSON.stringify({ main: null, pre: null, post: null, lines: [] }), 'no entry: nothing picked');
        const fell = talk();
        t.eq(JSON.stringify(fell.lines), JSON.stringify(hoot.lines(game.S)), 'the fallback shows his shipped lines');
        t.eq(D.dialogue.fallbacks(), fb0 + 1, 'G.debug.dialogue.fallbacks() counted it');
      } finally {
        removeDialogue('test.hoot');
        if (!entriesFor('hoot').length) addDialogue(own);   // Hoot's home entries back, in their order
        D.flags.set('test:dlg', null); D.flags.set('test:dlg.after', null);
        D.freezeTime(false);
      }
    }],
    ['handover runs as a script (S-034)', async (t) => {
      const { game, D } = t, S = () => game.S;
      await toHandover(t);
      t.eq(JSON.stringify(D.scene.current()), JSON.stringify({ id: 'handover-woods', replay: false, step: D.scene.current().step, steps: getScene('handover-woods').steps.length }), 'G.debug.scene.current()');
      t.ok(t.events('cutsceneStart').some((p) => p.type === 'scene' && p.id === 'handover-woods'), 'CUTSCENE_START { type: scene, id }');
      const boxes = confirmAll(t);
      t.eq(boxes.length, 3, 'three boxes: lines 1-2, line 3, the item-get', boxes);
      t.eq(JSON.stringify(boxes.slice(0, 2).flat()), JSON.stringify([1, 2, 3].map((n) => text('home.handover.woods.' + n))), 'his three lines, from the text table');
      t.eq(boxes[2] && boxes[2][0], 'You got the ' + SEEDS.woods.name + '!', 'the shipped item-get');
      t.ok(!game.cutscene && game.player.state === 'normal', 'control back');
      t.eq(S().seeds.woods, 1, 'S.seeds.woods');
      t.eq(S().flags['calm:woods'], 1, 'calm:woods = 1');
      t.eq(S().flags['handover:woods'], true, 'handover:woods');
      t.eq(S().flags['scene:handover-woods'], true, 'scene:handover-woods');
      const end = t.events('sceneEnd').find((p) => p.id === 'handover-woods');
      t.ok(end && !end.skipped && !end.replay, 'SCENE_END { skipped: false, replay: false }', end);
      t.eq(store.get(SAVE_KEY).flags['scene:handover-woods'], true, 'saved');
    }],
    ['replay changes nothing (S-034)', async (t) => {
      const { game, D, ui } = t;
      for (const mode of ['fp', 'tp']) {
        await toHandover(t);
        D.scene.skip(); t.dlgDone(); t.frames(30);
        D.setView(mode, { instant: true }); t.frames(5);
        const saved = JSON.stringify(store.get(SAVE_KEY)), S0 = core(game.S), pl = game.player;
        const spot = { x: pl.pos.x, z: pl.pos.z, facing: pl.facing, yaw: game.view.yaw };
        D.clearEvents();
        t.ok(D.scene.replay('handover-woods'), mode + ': G.debug.scene.replay');
        t.ok(handing(game.cutscene) && game.cutscene.run.replay, mode + ': it plays as a replay', D.scene.current());
        const boxes = confirmAll(t);
        t.eq(boxes.length, 2, mode + ': his lines, no item-get', boxes);
        t.ok(until(t, () => !game.cutscene, 60) >= 0 && !ui.dlg, mode + ': over');
        t.eq(JSON.stringify(store.get(SAVE_KEY)), saved, mode + ': the stored save is the same object');
        t.eq(core(game.S), S0, mode + ': the live save too');
        t.ok(!t.events('itemGet').length && !t.events('save').length, mode + ': no item-get, no save');
        t.near(pl.pos.x, spot.x, 1e-6, mode + ': Pip back where he stood (x)'); t.near(pl.pos.z, spot.z, 1e-6, mode + ': (z)');
        t.near(game.view.yaw, spot.yaw, 1e-6, mode + ': looking where he looked');
        t.eq(game.view.mode, mode, mode + ': the view mode is what it was');
        const end = t.events('sceneEnd').filter((p) => p.id === 'handover-woods').pop();
        t.ok(end && end.replay, 'SCENE_END { replay: true }', end);
      }
      D.setView('fp', { instant: true });
    }],
    ['skip mid-scene equals watched (S-034)', async (t) => {
      const { game, D, ui } = t;
      await toHandover(t);
      confirmAll(t);
      const watched = core(game.S);
      // skipped: at its start (the hold), on its first box, while the Starseed rises, on the last line
      const points = [() => true, () => !!ui.dlg, () => !!(game.cutscene && game.cutscene.seed), () => !!(ui.dlg && game.cutscene && game.cutscene.seed && game.cutscene.seedT > 0.6)];
      for (let i = 0; i < points.length; i++) {
        const mode = i % 2 ? 'tp' : 'fp';
        D.setView(mode, { instant: true });
        await toHandover(t);
        for (let k = 0; k < 600 && handing(game.cutscene) && !points[i](); k++) { if (ui.dlg && i >= 2) readLines(t); else t.frames(1); }
        t.ok(handing(game.cutscene), 'point ' + i + ': still in the scene', D.scene.current());
        t.ok(D.scene.skip(), 'point ' + i + ': skipped');
        t.ok(ui.dlg && ui.dlg.lines[0] === 'You got the ' + SEEDS.woods.name + '!', 'point ' + i + ': the item-get still shows');
        t.dlgDone(); t.frames(40);
        t.eq(core(game.S), watched, 'point ' + i + ': the save of the watched scene');
        t.eq(core(store.get(SAVE_KEY)), watched, 'point ' + i + ': stored');
        t.ok(game.view.mode === mode && game.view.shotW < 0.01 && game.player.state === 'normal', 'point ' + i + ': view mode kept, no shot left, control back', { mode: game.view.mode, shotW: game.view.shotW });
        const end = t.events('sceneEnd').filter((p) => p.id === 'handover-woods').pop();
        t.ok(end && end.skipped, 'SCENE_END { skipped: true }', end);
      }
      D.setView('fp', { instant: true });
    }],
    ['a scene waits during a fight (S-034)', async (t) => {
      const { game, D } = t;
      load(t, await freshSave());
      addScenes([{ id: 'test.wait', realm: 'home', title: 'Test', start: 'call', when: null, cast: {}, skippable: true, replay: true, steps: [{ wait: 0.2 }], after: [] }]);
      try {
        t.ok(D.toBoss('woods') === 'woods', 'toBoss(woods)');
        t.frames(2);
        const a = game.world.arenas.woods;
        D.move(0, 1);
        until(t, () => { const p = game.player.pos; D.look(yawOf(a.x - p.x, a.z - p.z), 0); return !!game.fight; }, 15 * 60);
        D.move(0, 0);
        t.ok(until(t, () => game.fight && game.fight.phase === 'fight', 10 * 60) >= 0, 'the fight is on');
        t.ok(D.scene.play('test.wait'), 'queued');
        t.frames(60);
        t.ok(!game.cutscene && D.scene.queue().some((q) => q.id === 'test.wait'), 'it waits in the queue while the fight is on', D.scene.queue());
        game.endFight(true);
        D.teleport(game.world.spawn.x, game.world.spawn.z);   // out of the arena (walking in would start the fight again)
        t.ok(until(t, () => game.cutscene && game.cutscene.id === 'test.wait', 30) >= 0, 'it starts after endFight', { queue: D.scene.queue(), fight: !!game.fight });
        t.ok(until(t, () => !game.cutscene, 60) >= 0 && game.S.flags['scene:test.wait'] === true, 'it ran to its end');
        t.eq(D.scene.queue().length, 0, 'the queue is empty');
      } finally {
        removeScenes('test.wait');
        if (game.S && game.S.flags) delete game.S.flags['scene:test.wait'];
      }
    }],
    ['every scene event the lint knows has a runtime handler (S-034)', (t) => {
      for (const n of [...SCENE_EVENT_NAMES, 'sfx.bossSit']) t.ok(typeof sceneEvent(n) === 'function', 'SCENE_EVENTS handles ' + n);
      t.ok(sceneEvent('fx.nope') === null && sceneEvent('nope') === null, 'an unknown name has none');
    }],
  ], { desc: 'Story systems: the dialogue tables (S-032b, S-033b), the scene scripts (S-034)', prepare: { view: 'fp', pose: 'spawn', god: true } });
}
