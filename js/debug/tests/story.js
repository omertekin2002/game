// Story systems in-page suite (registered by js/debug/tests.js; only loaded with ?debug=1): the dialogue tables (S-032b).
//   story   a table entry outranks lines(S): Hoot speaks from the home table (S-033b), and with a planted entry's flag on,
//           Talk shows the entry's line from the text table (in its frame, with its effects after the last box); with
//           the planted entry gone, his table lines again; with his own entries gone too, Talk falls back to lines(S)
//           and G.debug.dialogue.fallbacks() counts it.
//           The scene scripts (S-034): a replay from the journal changes nothing (the save, Pip's spot, the view mode);
//           a skip at a scene's start or as the Starseed is held out leaves the save of the watched scene; a scene waits
//           out a fight; BOSS_DEFEATED matches the defeated boss; every event name the lint knows has a runtime handler.
//           (Grumble's handover itself is act1's test.)
//           The items (S-035a): G.debug.give / items / equip on the live save, and a given tool survives a save and
//           Continue.
//           The tool action (S-035b): with no tool a press of `tool` changes nothing; with the Lantern and a planted
//           handler it uses it (EV.TOOL, hold while held, release once), the HUD slot and the touch Tool button show, and
//           the HUD audit stays clean. A give: of a beat item in a scene's `after`, an emit: item, and a skip each show
//           the item-get once.
//           The quests (S-036): the quest hooks (committed COLLECT and CHEST_OPEN, queued ITEM_GET rewards, emit: quest,
//           pre-save starts and the map marker). The tracked errand's objective line is covered by quests.test.js.
//           The Lamp Thief (S-090, duskwick-thief.js): the knock, the glimpse, the figure and his page, in the sandbox.
// Later story steps add their tests here (systems.md#test-harness: journal, species and the rest get their own suites).
import { NPCS, SAVE_KEY, SEEDS } from '../../data.js';
import { addDialogue, entriesFor, removeDialogue } from '../../dialogue.js';
import { t as text } from '../../text/index.js';
import { SCENE_EVENT_NAMES, addScenes, removeScenes } from '../../scenes.js';
import { sceneEvent } from '../../cutscenes.js';
import { store } from '../../core.js';
import { Pickup } from '../../entities.js';
import { yawOf } from '../../util.js';
import { EV } from '../../events.js';
import { audit } from '../../hud/hud.js';
import { registerTool, unregisterTool, TOOL_USE } from '../../tool-run.js';
import { faded, hands, littleTower, over, stageThief, thiefTests } from './duskwick-thief.js';
import { addQuests, removeQuests, start as startQuest } from '../../quests.js';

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
    ['replay changes nothing (S-034)', async (t) => {
      const { game, D, ui } = t;
      for (const mode of ['fp']) {
        await toHandover(t);
        D.scene.skip(); t.dlgDone(); t.frames(30);
        // back in the village (far from Grumble's arena), elevated as on a standable rock, with a gem pickup at Pip's feet
        D.teleport(game.world.spawn.x, game.world.spawn.z);
        D.setView(mode, { instant: true }); t.frames(5);
        const pl = game.player;
        pl.pos.y += 0.5; pl.prev.copy(pl.pos); pl._sim.copy(pl.pos); pl.dashCD = 0.4;
        const gem = new Pickup('gem', pl.pos.x, pl.pos.z, { value: 5, vy: 0, spread: 0 });
        game.pickups.push(gem);
        const saved = JSON.stringify(store.get(SAVE_KEY)), S0 = JSON.stringify(game.S);
        const spot = { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z, facing: pl.facing, yaw: game.view.yaw };
        game.autosaveT = 999;   // an already-due autosave must not fire on the final replay step
        D.clearEvents();
        t.ok(D.scene.replay('handover-woods'), mode + ': G.debug.scene.replay');
        t.ok(handing(game.cutscene) && game.cutscene.run.replay, mode + ': it plays as a replay', D.scene.current());
        // wait for the first dialogue box (two shot) and verify the camera is staged near Grumble, not back in the village
        t.ok(until(t, () => !!ui.dlg, 120) >= 0, mode + ': first box opens');
        t.frames(20);
        const a = game.world.arenas.woods, camD = Math.hypot(game.camera.position.x - a.x, game.camera.position.z - a.z);
        t.ok(camD < 20, mode + ': replay shot staged at Grumble\'s arena, not the village', { camD });
        // count every box that opens while stepping one frame at a time until the replay ends
        const boxes = [];
        let lastDlg = null;
        t.ok(until(t, () => {
          if (ui.dlg && ui.dlg !== lastDlg) { lastDlg = ui.dlg; boxes.push(ui.dlg.lines.slice()); }
          if (ui.dlg) D.press('interact', 0);
          return !game.cutscene;
        }, 300) >= 0 && !ui.dlg, mode + ': over');
        t.eq(boxes.length, 2, mode + ': his lines, no item-get', boxes);
        t.eq(JSON.stringify(boxes.flat()), JSON.stringify([1, 2, 3].map((n) => text('home.handover.woods.' + n))), mode + ': his three lines');
        t.eq(JSON.stringify(store.get(SAVE_KEY)), saved, mode + ': the stored save is the same object');
        t.eq(JSON.stringify(game.S), S0, mode + ': the full live save (playTime and coins included) is unchanged');
        t.ok(gem.alive, mode + ': nearby pickup was not collected during replay');
        gem.remove(); game.pickups = game.pickups.filter((p) => p !== gem);
        t.ok(!t.events('itemGet').length && !t.events('save').length, mode + ': no item-get, no save');
        t.near(pl.pos.x, spot.x, 1e-6, mode + ': Pip back where he stood (x)'); t.near(pl.pos.y, spot.y, 1e-6, mode + ': (y, standable height kept)'); t.near(pl.pos.z, spot.z, 1e-6, mode + ': (z)');
        t.near(pl.dashCD, 0.4, 1e-6, mode + ': combat timers preserved');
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
      // skipped at its start (the hold), and on its last line as the Starseed is held out
      const points = [() => true, () => !!(ui.dlg && game.cutscene && game.cutscene.seed && game.cutscene.seedT > 0.6)];
      for (let i = 0; i < points.length; i++) {
        const mode = i % 2 ? 'tp' : 'fp';
        D.setView(mode, { instant: true });
        await toHandover(t);
        for (let k = 0; k < 600 && handing(game.cutscene) && !points[i](); k++) { if (ui.dlg && i >= 1) readLines(t); else t.frames(1); }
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
    ['a scene\'s first frame is a clean picture (playtest of M12): seen from his own eyes, neither hand, no hint, tool, banner, touch button or old line in it, and in a filmed one no HUD at all; what it says itself shows; the rest is back after it', async (t) => {
      const { game, D, ui } = t, { input } = game, step = (o) => ({ id: 'test.clean', realm: 'home', title: 'Test', start: 'call', when: null, cast: {}, skippable: true, replay: true, after: [], ...o });
      const noTouch = () => { input.setDevice('keyboard'); input.touchVisible = false; input.setTouchVisible(false); input.touchRoot.classList.add('hidden'); };
      load(t, await freshSave()); D.teleport(game.world.spawn.x, game.world.spawn.z, 0, 0); D.setView('fp', { instant: true }); D.give('lantern'); game.S.flags.equip = 1; t.frames(2); if (ui.dlg) t.dlgDone();
      try {
        for (const [name, steps, left, touch] of [
          ['his own eyes', [{ wait: 0.6 }, { emit: 'toast', t: 'cc.lamp.no' }, { wait: 0.6 }], 'hearts,counters,compass'],
          ['filmed', [{ shot: 'wide', at: 'w:pedestal', from: 'xyz:0,9,16', dur: 0.6 }, { emit: 'toast', t: 'cc.lamp.no' }, { wait: 0.6 }], ''],
          ['his own eyes, on a touch screen', [{ wait: 0.6 }, { emit: 'toast', t: 'cc.lamp.no' }, { wait: 0.6 }], 'hearts,counters,compass', true],
        ]) {
          addScenes([step({ steps })]); ui.feed.clear(); ui.notices.hideBanner(); ui.coach.stop(); ui.coach.forget('clean'); ui.coach.drop('clean'); if (touch) input.showTouch(); game.lantern.raised = true; t.frames(40);
          ui.toast('An old line', 30); ui.hint('clean', 'A hint', 30); t.frames(4);
          const all = ['hint', 'crosshair', 'feed: An old line', ...(touch ? ['stick', 'attack', 'dash', 'jump', 'pause', 'map', 'view', 'tool', 'journal'].map((k) => 'touch: ' + k) : [])];
          await faded(t, all); ui.showBanner('A banner', 'x'); all.push('banner'); const was = await faded(t, all);   // (the banner last: it is there for 3 s by the clock, and in software WebGL the rest can take longer)
          t.eq(hands(D), 'right+left', name + ': the blade and the Lantern are up'); t.ok(all.every((k) => was.includes(k)) && (touch || !was.some((k) => k.startsWith('touch'))), name + ': all of it is up', was);
          (game.sceneQueue ||= []).push({ id: 'test.clean', force: true }); t.frames(1); t.ok(game.cutscene, name + ': it begins');   // (in a step of the frame, as in the game: what is asked before the steps saw none)
          const seen = () => over(ui).filter((k) => k !== 'map').join(), first = [hands(D), seen()].join();
          t.eq(first, ',' + left, name + ': its first frame');
          ui.showBanner('Another', 'y'); t.ok(!ui.notices.bannerUp, name + ': no banner comes over it');
          let said = false, bad = 0; for (let i = 0; i < 200 && game.cutscene; i++) { t.frames(1); if (i === 50) await faded(t, ['feed: ' + text('cc.lamp.no')]); if (!game.cutscene) break; const k = over(ui); said ||= k.includes('feed: ' + text('cc.lamp.no')); bad += +(!!hands(D) || k.some((q) => q.startsWith('touch') || ['hint', 'tool', 'banner', 'crosshair', 'feed: An old line'].includes(q))); }
          t.eq([said, bad].join(), 'true,0', name + ': its own line shows, nothing else does');
          for (let i = 0; i < 120 && !ui.notices.bannerUp; i++) t.frames(1); const back = await faded(t, ['banner']); t.frames(60); const now = [...await faded(t, all.filter((k) => k !== 'banner')), ...back]; t.eq(hands(D), 'right+left', name + ': both hands are back'); t.ok(all.every((k) => now.includes(k)), name + ': all of it is back', now); t.eq(ui.banner.querySelector('.t').textContent, 'Another', name + ': the banner that waited');
          removeScenes('test.clean'); if (touch) noTouch();
        }
      } finally { noTouch(); game.lantern.raised = false; game.dropScenes(); game.cutscene = null; removeScenes('test.clean'); delete game.S.flags['scene:test.clean']; ui.notices.hideBanner(); ui.feed.clear(); ui.coach.drop('clean'); }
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
    ['BOSS_DEFEATED matches the defeated boss and NPC pose works (S-034)', async (t) => {
      const { game, D } = t;
      const s = await freshSave();
      s.bosses.woods = true;   // interrupted Grumble handover: beaten, no handover:woods flag
      load(t, s);
      // a rematch defeat queues no handover; beating Pinch queues only handover-shores, never handover-woods
      game.sceneTrigger('event:BOSS_DEFEATED', { id: 'shores', rematch: true });
      t.eq(D.scene.current(), null, 'rematch BOSS_DEFEATED starts no handover');
      t.eq(D.scene.queue().length, 0, 'rematch BOSS_DEFEATED queues nothing');
      game.S.bosses.shores = true;
      game.sceneTrigger('event:BOSS_DEFEATED', { id: 'shores', rematch: false });
      t.eq(D.scene.current() && D.scene.current().id, 'handover-shores', 'only the defeated boss\'s handover starts');
      t.eq(D.scene.queue().length, 0, 'Grumble\'s unfinished handover was not queued');
      D.scene.skip(); t.dlgDone(); t.frames(10);
      // NPC pose step drives NPC.pose transitions (talk -> walk -> idle -> scene end) without leaking state
      const hoot = game.npcs.find((n) => n.id === 'hoot');
      addScenes([{
        id: 'test.pose', realm: 'home', title: 'Pose', start: 'call', when: null, cast: { hoot: 'npc:hoot' }, skippable: true, replay: true,
        steps: [{ pose: 'hoot', anim: 'talk' }, { wait: 0.05 }, { pose: 'hoot', anim: 'walk' }, { wait: 0.05 }, { pose: 'hoot', anim: 'idle' }, { wait: 0.05 }], after: [],
      }]);
      try {
        t.ok(D.scene.play('test.pose'), 'pose scene starts');
        t.ok(hoot.scenePose === 'talk' && hoot.talking, 'NPC talk pose applied');
        t.ok(until(t, () => hoot.scenePose === 'walk', 30) >= 0, 'transitions to walk');
        t.ok(!hoot.talking && hoot.state === 'walk', 'walk clears talking and sets walk state');
        t.ok(until(t, () => hoot.scenePose === 'idle', 30) >= 0, 'idle keeps scenePose held during the scene');
        t.ok(hoot.state === 'idle' && !hoot.talking, 'idle state set');
        t.ok(until(t, () => !game.cutscene, 60) >= 0, 'pose scene finishes');
        t.eq(hoot.scenePose, null, 'NPC pose released on scene end');
      } finally {
        removeScenes('test.pose');
        if (game.S && game.S.flags) delete game.S.flags['scene:test.pose'];
      }
    }],
    ['items: G.debug.give / items / equip, and the item survives a save and Continue (S-035a)', async (t) => {
      const { game, D } = t;
      load(t, await freshSave());
      t.eq(JSON.stringify(D.items()), JSON.stringify(['sword']), 'a fresh save owns the starter sword only');
      t.eq(D.equip(), null, 'no tool equipped');
      t.eq(D.equip('lantern'), false, 'an unowned tool is not equipped');
      t.eq(JSON.stringify(D.give('potion')), JSON.stringify({ added: 0, beat: false, ability: null }), 'a view item is never given');
      t.eq(JSON.stringify(D.give('lantern')), JSON.stringify({ added: 1, beat: true, ability: 'lantern' }), 'the Lantern is given, with its beat and its ability (S-048)');
      t.eq(JSON.stringify(D.give('lantern')), JSON.stringify({ added: 0, beat: false, ability: null }), 'a second one is capped at its stack of 1');
      t.eq(D.equip(), 'lantern', 'the first tool is equipped');
      t.eq(game.S.flags.equip, 1, 'as the flag equip = 1');
      t.eq(JSON.stringify(D.items()), JSON.stringify(['lantern', 'sword']), 'owned lists it first');
      game.save(true);
      t.eq(store.get(SAVE_KEY).items.lantern, 1, 'saved in S.items');
      load(t, structuredClone(store.get(SAVE_KEY)));
      t.eq(D.equip(), 'lantern', 'still equipped after Continue');
      t.eq(JSON.stringify(D.items()), JSON.stringify(['lantern', 'sword']), 'and still owned');
    }],
    ['tool action: no tool does nothing; the Lantern with a test handler emits EV.TOOL, holds and releases; the slot and the touch button show; audit clean (S-035b)', async (t) => {
      const { game, D, ui } = t, input = game.input;
      load(t, await freshSave());
      const seen = [], off = game.events.on(EV.TOOL, (p) => seen.push(p.id));
      const was = input.touchVisible, calls = { use: 0, hold: 0, release: 0 };
      const keep = TOOL_USE.lantern;
      try {
        // no tool: the press does nothing (no event, no toast, no save change)
        const before = core(game.S), feed = ui.feedEl.children.length;
        t.press('tool'); t.frames(3);
        t.eq(seen.length, 0, 'no tool: no EV.TOOL');
        t.ok(core(game.S) === before && ui.feedEl.children.length === feed, 'no tool: the save and the feed are unchanged');
        t.ok(ui.toolEl.classList.contains('hidden'), 'no tool: the HUD slot is hidden');
        input.showTouch(); t.frames(2);
        t.ok(input.toolBtn.classList.contains('hidden'), 'no tool: the touch Tool button is hidden');
        // the Lantern, no handler yet (S-057 brings its own): still nothing
        D.give('lantern'); t.frames(2);
        t.eq(D.equip(), 'lantern', 'the Lantern is equipped');
        t.ok(!input.toolBtn.classList.contains('hidden'), 'touch: the Tool button shows once a tool is equipped');
        input.setDevice('keyboard'); input.touchVisible = false; input.setTouchVisible(false); input.touchRoot.classList.add('hidden'); t.frames(2);
        t.ok(!ui.toolEl.classList.contains('hidden') && ui.toolEl.getBoundingClientRect().width > 8, 'the HUD slot shows', ui.toolEl.getBoundingClientRect().toJSON());
        if (!keep) { t.press('tool'); t.frames(2); t.eq(seen.length, 0, 'a tool with no handler: no EV.TOOL'); }
        registerTool('lantern', { use: () => { calls.use++; }, hold: () => { calls.hold++; }, release: () => { calls.release++; } });
        t.hold('tool'); t.frames(5);
        t.eq(JSON.stringify(seen), JSON.stringify(['lantern']), 'the press emits EV.TOOL { id: lantern }');
        t.ok(calls.use === 1 && calls.hold >= 3 && calls.release === 0, 'use once, then hold each frame while held', calls);
        t.release('tool'); t.frames(2);
        t.eq(calls.release, 1, 'release once when the button comes up');
        t.eq(game.toolHeld, null, 'nothing held after the release');
        // context first: a gate object needing an owned tool leads the pill with {tool}
        game.toolTarget = { verb: 'Light', name: 'Glowbud door', needs: 'lantern', x: game.player.pos.x, y: game.player.pos.y, z: game.player.pos.z + 2, h: 1 };
        t.frames(2);
        t.ok(!ui.promptHidden && ui.promptEl.querySelector('.pk').textContent === 'T' && ui.promptEl.querySelector('.pv').textContent === 'Light', 'the pill reads [T] Light · Glowbud door', ui.promptEl.textContent);
        game.toolTarget = null; t.frames(2);
        // the HUD audit stays clean with the slot shown (and here, the prompt pill)
        D.standAt('sign'); t.frames(4);
        await t.wait(300); await t.nextFrame(); t.settle();
        const a = audit();
        t.ok(!!a.rects.toolslot, 'the slot is in the audit', a.rects);
        t.eq(a.count, 0, 'no forbidden overlaps at ' + innerWidth + '×' + innerHeight + ' with the slot shown', a.list);
      } finally {
        off();
        if (keep) TOOL_USE.lantern = keep; else unregisterTool('lantern');
        game.toolTarget = null;
        if (!was) { input.touchVisible = false; input.touchRoot.classList.add('hidden'); }
        input.setDevice('keyboard'); t.frames(1);
      }
    }],
    ['item-get beats: a give: of the Lantern in a scene\'s after, an emit: item, and a skip each show it once (S-035b)', async (t) => {
      const { game, D, ui } = t;
      load(t, await freshSave());
      const gets = [], lines = [], off = game.events.on(EV.ITEM_GET, (p) => gets.push(p.portrait));
      const scene = (id, steps, after) => ({ id, realm: 'home', title: 'T', start: 'call', when: null, cast: {}, skippable: true, replay: true, steps, after });
      addScenes([
        scene('test.give', [{ wait: 0.05 }], ['give:lantern']),
        scene('test.both', [{ emit: 'item', id: 'lantern' }, { wait: 0.05 }], ['give:lantern']),
        scene('test.skip', [{ wait: 0.3 }, { emit: 'item', id: 'lantern' }, { wait: 0.3 }], ['give:lantern']),
        scene('test.open', [{ emit: 'item', id: 'lantern' }, { wait: 5 }], []),
      ]);
      const run = (id, skip) => {
        delete game.S.items.lantern; delete game.S.flags.equip; gets.length = 0;
        t.ok(D.scene.play(id), id + ' starts');
        t.ok(until(t, () => game.cutscene && game.cutscene.id === id, 60) >= 0, id + ' runs');
        if (skip) { t.frames(2); t.ok(D.scene.skip(), id + ' skipped'); }
      };
      const drain = (id) => {
        for (let i = 0; i < 400 && (game.cutscene || ui.dlg || game.player.state === 'item'); i++) { if (ui.dlg) { lines.push(...ui.dlg.lines); t.dlgDone(); } t.frames(2); }
        t.ok(!game.cutscene && !ui.dlg, id + ' and its item-gets are over');
      };
      try {
        lines.length = 0; run('test.give'); drain('test.give');
        t.eq(gets.length, 1, 'after: give:lantern shows one item-get');
        t.eq(game.S.items.lantern, 1, 'and gives the Lantern');
        t.ok(lines.includes(text('item.get.lantern.1')), 'with its page', lines);
        run('test.both'); drain('test.both');
        t.eq(gets.length, 1, 'an emit: item and a give: of the same item in one scene: one item-get');
        run('test.skip', true); drain('test.skip');
        t.eq(gets.length, 1, 'a skip before the emit: one item-get');
        t.eq(game.S.items.lantern, 1, 'the Lantern is owned after the skip');
        // a skip while the scene's item-get box is open: the beat ends properly, Pip is not left holding it up
        run('test.open');
        t.ok(until(t, () => !!ui.dlg && game.player.state === 'item', 60) >= 0, 'the item-get is open mid-scene');
        t.ok(D.scene.skip(), 'skipped with the beat open');
        t.frames(2);
        t.ok(!game.cutscene && !ui.dlg && game.player.state === 'normal' && !game.heldItem, 'the beat closed with the scene: Pip is back to normal', { state: game.player.state, dlg: !!ui.dlg, held: !!game.heldItem });
        t.ok(!game.beatOn && !(game.beatQ || []).length, 'the beat queue is empty');
        t.eq(gets.length, 1, 'one item-get');
      } finally {
        off();
        removeScenes('test.give', 'test.both', 'test.skip', 'test.open');
        for (const k of ['scene:test.give', 'scene:test.both', 'scene:test.skip', 'scene:test.open']) delete game.S.flags[k];
      }
    }],
    ['quest hooks: committed COLLECT/CHEST_OPEN, queued ITEM_GET rewards, scene emit:quest, pre-save starts and map marker', async (t) => {
      const { game, D, ui } = t;
      load(t, await freshSave());
      const S = game.S, ids = ['test-collect', 'test-chest', 'test-itemget', 'test-emitq', 'test-skiporder', 'test-afterorder', 'test-autosave'];
      const scIds = ['test.emitq.watch', 'test.emitq.skip', 'test.emitq.order', 'test.emitq.after', 'test.emitq.swap'];
      const ch = game.world.chests.find((c) => c.kind !== 'heart' && !S.chests[c.id]);
      const h = ['ht.mq-act1.talk.n', 'ht.mq-act1.talk.a'];
      addQuests([
        { id: 'test-collect', n: 141, kind: 'side', title: 'qt.mq-act1.title', start: null, steps: [{ id: 's', text: 'qt.mq-act1.talk', on: 'COLLECT', done: 'carried:woods', hint: h }], reward: ['give:lantern'], set: [] },
        { id: 'test-chest', n: 142, kind: 'side', title: 'qt.mq-act1.title', start: null, steps: [{ id: 's', text: 'qt.mq-act1.talk', on: 'CHEST_OPEN', done: 'gems>=0', hint: h }], reward: [], set: [] },
        { id: 'test-itemget', n: 143, kind: 'side', title: 'qt.mq-act1.title', start: null, steps: [{ id: 's', text: 'qt.mq-act1.talk', on: 'ITEM_GET', done: null, hint: h }], reward: ['give:lantern'], set: [] },
        { id: 'test-emitq', n: 144, kind: 'side', title: 'qt.mq-act1.title', start: null, steps: [{ id: 'a', text: 'qt.mq-act1.talk', done: 'ending', hint: h }, { id: 'b', text: 'qt.mq-act1.talk', done: 'ending', hint: h }], reward: [], set: [] },
        { id: 'test-skiporder', n: 145, kind: 'side', title: 'qt.mq-act1.title', start: null, steps: [{ id: 'a', text: 'qt.mq-act1.talk', on: 'ITEM_GET', done: 'item:lantern', hint: h }], reward: ['gems:+5'], set: [] },
        { id: 'test-afterorder', n: 146, kind: 'side', title: 'qt.mq-act1.title', start: null, steps: [{ id: 'a', text: 'qt.mq-act1.talk', on: 'SCENE_END', done: null, hint: h }, { id: 'b', text: 'qt.mq-act1.talk', on: 'ITEM_GET', done: 'item:lantern', hint: h }], reward: ['gems:+5'], set: [] },
        { id: 'test-autosave', n: 41, kind: 'main', title: 'qt.mq-act1.title', start: 'flag:test:start', steps: [{ id: 'a', text: 'qt.mq-act1.talk', obj: 'qt.errand-clover.return.obj', short: 'qt.errand-clover.return.short', target: [18, -14], done: 'flag:test:never', hint: h }], reward: [], set: [] },
      ]);
      const sc = (id, steps, after = []) => ({ id, realm: 'home', title: 'T', start: 'call', when: null, cast: {}, skippable: true, replay: true, steps, after });
      addScenes([
        sc('test.emitq.watch', [{ emit: 'quest', id: 'test-emitq', step: 1 }]),
        sc('test.emitq.skip', [{ wait: 0.5 }, { emit: 'quest', id: 'test-emitq', step: 'done' }]),
        sc('test.emitq.order', [{ wait: 0.5 }, { emit: 'item', id: 'seed:peaks' }, { say: 'card', t: 'ui.test.dialogue' }, { emit: 'item', id: 'lantern' }, { emit: 'quest', id: 'test-skiporder', step: 'done' }]),
        sc('test.emitq.after', [{ wait: 0.5 }], ['give:lantern']),
        sc('test.emitq.swap', [{ wait: 0.5 }, { emit: 'item', id: 'lantern' }, { say: 'card', t: 'ui.test.dialogue' }, { emit: 'item', id: 'seed:peaks' }]),
      ]);
      try {
        // S6 + S10: giveSeed commits S.seeds before COLLECT, and a Lantern beat from COLLECT queues behind the Starseed box
        startQuest(S, 'test-collect');
        delete S.items.lantern; delete S.flags.equip;
        let seedAfter = 0;
        game.giveSeed('woods', () => { seedAfter++; });
        t.eq(S.quests['test-collect'], 'done', 'COLLECT fires after S.seeds[id] is recorded');
        let seedDlg = ui.dlg;
        t.ok(seedDlg && /Woods Starseed/.test(seedDlg.lines[0]), 'Starseed item-get stays on screen when COLLECT grants a Lantern beat', seedDlg && seedDlg.lines);
        for (let i = 0; i < 40 && ui.dlg === seedDlg; i++) { D.press('interact', 0); t.frames(3); }
        t.eq(seedAfter, 1, 'Starseed item-get completion callback ran (COLLECT reward path)');
        t.ok(ui.dlg && ui.dlg.lines[0] === text('item.get.lantern.1'), 'COLLECT Lantern reward beat opened right after Starseed', ui.dlg && ui.dlg.lines);
        t.dlgDone(); t.frames(2);
        t.ok(!ui.dlg && !game.beatOn && game.player.state === 'normal', 'COLLECT beat finished cleanly');

        // S5: an ITEM_GET quest reward beat also queues behind the Starseed box without losing its after callback
        startQuest(S, 'test-itemget');
        delete S.items.lantern; delete S.flags.equip;
        seedAfter = 0;
        game.giveSeed('shores', () => { seedAfter++; });
        t.eq(S.quests['test-itemget'], 'done', 'ITEM_GET quest completed and queued its Lantern beat');
        seedDlg = ui.dlg;
        t.ok(seedDlg && /Sea Starseed/.test(seedDlg.lines[0]), 'Starseed item-get stays on screen (not overwritten by ITEM_GET Lantern reward)', seedDlg && seedDlg.lines);
        for (let i = 0; i < 40 && ui.dlg === seedDlg; i++) { D.press('interact', 0); t.frames(3); }
        t.eq(seedAfter, 1, 'Starseed item-get completion callback ran (ITEM_GET reward path)');
        t.ok(ui.dlg && ui.dlg.lines[0] === text('item.get.lantern.1'), 'queued ITEM_GET Lantern reward beat opened right after', ui.dlg && ui.dlg.lines);
        t.dlgDone(); t.frames(2);
        t.ok(!ui.dlg && !game.beatOn && game.player.state === 'normal', 'both item-gets finished cleanly');

        // S6: CHEST_OPEN evaluates quests after S.chests[c.id] is committed, not on the opening lid cue
        startQuest(S, 'test-chest');
        let chestSeenOpen = null;
        const offQ = game.events.on(EV.QUEST, (p) => { if (p.id === 'test-chest') chestSeenOpen = !!S.chests[ch.id]; });
        try {
          game.openChest(ch);
          t.eq(S.quests['test-chest'], 0, 'opening lid cue does not prematurely advance the CHEST_OPEN quest');
          t.ok(until(t, () => S.quests['test-chest'] === 'done', 80) >= 0, 'quest advances once the chest reward commits');
          t.eq(chestSeenOpen, true, 'S.chests[id] was already true when the quest advanced');
        } finally { offQ(); }

        // S7: scene emit: quest works watched, skipped, and preserves step order relative to earlier emit: item on skip
        t.ok(D.scene.play('test.emitq.watch'), 'watched emit:quest scene starts');
        t.ok(until(t, () => !game.cutscene, 80) >= 0, 'watched scene ends');
        t.eq(S.quests['test-emitq'], 1, 'emit:quest set step 1 when watched');
        t.ok(D.scene.play('test.emitq.skip'), 'skipped emit:quest scene starts');
        t.ok(until(t, () => game.cutscene && game.cutscene.id === 'test.emitq.skip', 60) >= 0, 'running');
        t.ok(D.scene.skip(), 'skipped');
        t.eq(S.quests['test-emitq'], 'done', 'emit:quest applied on skip too');
        // S7: Starseed -> say -> Lantern -> emit:quest preserves beat/reward ordering on skip
        delete S.items.lantern; delete S.flags.equip;
        startQuest(S, 'test-skiporder');
        let coinsBefore = S.coins;
        t.ok(D.scene.play('test.emitq.order'), 'ordered seed-say-lantern-quest scene starts');
        t.ok(until(t, () => game.cutscene && game.cutscene.id === 'test.emitq.order', 60) >= 0, 'running');
        t.ok(D.scene.skip(), 'skipped ordered scene');
        t.dlgDone(); t.frames(2);
        t.eq(S.quests['test-skiporder'], 'done', 'skip preserved emit:item before emit:quest');
        t.eq(S.coins, coinsBefore + 5, 'skipped dialogue completed Starseed beat so Lantern ITEM_GET ran before emit:quest');

        // S11: skipping runs `after` beats in endScene after SCENE_END, matching watched execution
        delete S.items.lantern; delete S.flags.equip;
        startQuest(S, 'test-afterorder');
        coinsBefore = S.coins;
        t.ok(D.scene.play('test.emitq.after'), 'after give:lantern scene starts');
        t.ok(until(t, () => game.cutscene && game.cutscene.id === 'test.emitq.after', 60) >= 0, 'running');
        t.ok(D.scene.skip(), 'skipped after scene');
        t.dlgDone(); t.frames(2);
        t.eq(S.quests['test-afterorder'], 'done', 'SCENE_END fired before after: give:lantern ITEM_GET on skip');
        t.eq(S.coins, coinsBefore + 5, 'and granted the two-step quest reward');

        // S12: Lantern -> say -> Starseed on skip completes Lantern ITEM_DONE and leaves beatOn false
        delete S.items.lantern; delete S.flags.equip;
        D.clearEvents();
        t.ok(D.scene.play('test.emitq.swap'), 'lantern-say-seed scene starts');
        t.ok(until(t, () => game.cutscene && game.cutscene.id === 'test.emitq.swap', 60) >= 0, 'running');
        t.ok(D.scene.skip(), 'skipped lantern-say-seed scene');
        t.eq(t.events(EV.ITEM_DONE).filter((p) => p.portrait === 'lantern').length, 1, 'Lantern ITEM_DONE fired at skipped say step');
        t.eq(game.beatOn, false, 'beatOn was cleared before Starseed opened');
        t.dlgDone(); t.frames(2);

        // S8: main quests eligible at save() are serialized into the written snapshot
        S.flags['test:start'] = true;
        game.save(true);
        const saved = store.get(SAVE_KEY);
        t.eq(saved && saved.quests && saved.quests['test-autosave'], 0, 'saved snapshot includes the newly started main quest');

        // S9: placing and removing a waypoint on the open map keeps the tracked quest marker
        // (Act I and chapter 7 behind it, S-066: the main quest with the lowest number comes first)
        S.seeds = { woods: 2, peaks: 2, shores: 2 }; S.ending = true; S.flags.wennaAwake = S.flags.ch7 = true; S.quests['mq-ch7'] = 'done'; S.flags.track = 41;
        ui.openMap(game.player.pos, game.view.yaw, S); t.frames(1);
        t.ok(ui.mapCard.ctx.list.some((m) => m.id === 'quest-test-autosave'), 'quest marker is on the open map');
        ui.mapCard.place(30, 30);
        t.ok(ui.mapCard.ctx.list.some((m) => m.id === 'quest-test-autosave'), 'quest marker survives placing a waypoint');
        ui.mapCard.place(30, 30);
        t.ok(ui.mapCard.ctx.list.some((m) => m.id === 'quest-test-autosave'), 'quest marker survives removing the waypoint');
        ui.closeMenu(true); t.frames(1);
      } finally {
        if (ui.menu) ui.closeMenu(true);
        if (ui.dlg) t.dlgDone();
        removeQuests(ids); removeScenes(...scIds);
        for (const id of ids) delete S.quests[id];
        for (const k of ['test:start', 'scene:test.emitq.watch', 'scene:test.emitq.skip', 'scene:test.emitq.order', 'scene:test.emitq.after', 'scene:test.emitq.swap', 'equip', 'track', 'wennaAwake', 'ch7']) delete S.flags[k];
        delete S.quests['mq-ch7'];
        delete S.items.lantern; delete S.waypoint;
        t.frames(1);
      }
    }],
    ['every scene event the lint knows has a runtime handler (S-034)', (t) => {
      for (const n of [...SCENE_EVENT_NAMES, 'sfx.bossSit']) t.ok(typeof sceneEvent(n) === 'function', 'SCENE_EVENTS handles ' + n);
      t.ok(sceneEvent('fx.nope') === null && sceneEvent('nope') === null, 'an unknown name has none');
    }],
    // S-090: the Lamp Thief, round a stand-in for the Tower in the sandbox (duskwick-thief.js: the land's own suite can run the same list)
    ...thiefTests(async (t) => {
      const back = stageThief('sandbox'), { game, D } = t, r = await D.realm('sandbox', 'centre');
      for (let i = 0; i < 20000 && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(0); }
      if (!t.ok(r && r.id === 'sandbox', 'into the sandbox', r)) { back(); return null; }
      const P = littleTower(t);
      return { ...P, off() { P.off(); back(); } };
    }),
  ], { desc: 'Story systems: the dialogue tables (S-032b, S-033b), the scene scripts (S-034), the items (S-035a), the tool action (S-035b), the quests (S-036), the Lamp Thief (S-090)', prepare: { view: 'fp', pose: 'spawn', god: true } });
}
