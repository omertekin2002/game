// Story systems in-page suite (registered by js/debug/tests.js; only loaded with ?debug=1): the dialogue tables (S-032b).
//   story   a table entry outranks lines(S): Hoot speaks from the home table (S-033b), and with a planted entry's flag on,
//           Talk shows the entry's line from the text table (in its frame, with its effects after the last box); with
//           the planted entry gone, his table lines again; with his own entries gone too, Talk falls back to lines(S)
//           and G.debug.dialogue.fallbacks() counts it.
// Later story steps add their tests here (systems.md#test-harness: journal, species and the rest get their own suites).
import { NPCS } from '../../data.js';
import { addDialogue, entriesFor, removeDialogue } from '../../dialogue.js';
import { t as text } from '../../text/index.js';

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
  ], { desc: 'Story systems: the dialogue tables (S-032b, S-033b)', prepare: { view: 'fp', pose: 'spawn', god: true } });
}
