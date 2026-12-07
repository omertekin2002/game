// Hoot's Field Notes in-page suite (S-037a; registered by js/debug/tests.js; only loaded with ?debug=1). CI runs it twice:
// at 1280 × 720 and with INPAGE_VIEWPORT=390x844 (a portrait phone, where the card fills the screen).
//   journal  L opens it on Quests and lists Act I ("The Sneeze") with its step text on act1-fresh (and the talk step on a
//            new game); on act1-3carried the seeds step "(2 of 3)" is struck through under the bloom step; pause choice 4
//            opens it and Esc, the journal key and Back return to the pause menu; on a pad the map card's {tabNext} opens
//            it and {tabPrev} on its first tab goes back to the map (also when the map came from the pause menu); Track
//            on Clover's errand sets the flag track = 301 and the objective line shows its obj, pressed again it clears;
//            Show on map drops the map marker on a step's target; hud.audit() is clean with it open (at this viewport);
//            touch: the Notes button sits among the top buttons with the audit clean, and a tap opens it;
//            closing leaves no menu, the world running, and the closing press never swings.
//            S-037b: the Items tab lists the carried seeds, the potion count and the sword level, with ten leaf-outline
//            tool slots; with the Lantern, picking it ({ok}, a click, Equip) sets equip = 1 and the HUD slot shows it; the
//            tab icons are icons_journal cells and the card wears ui_journal_cover, or (?noassets, via INPAGE_QUERY) the
//            glyphs and the CSS spread.
//            S-038a: the Lore tab lists the keepsakes (found: the shipped name and lines word for word in the letter
//            frame, with the landmark; unfound: "Keepsake n · ???"), the myth instalments whose flags are set (.3b when
//            the post-bloom wording was heard), and on act1-bloomed the three handovers under Scenes; Watch again replays
//            each with the save deep-equal and reopens the journal on its row (the same way back, Pause → Map kept); the button is
//            disabled when the world is not calm; hud.audit() flags a .frame-* element under 4.5:1 contrast.
//            S-038b: Ask the Tree on "The Sneeze" (a new game) drops the leaf card (Elder Shellby, his pre line, the nudge "Somebody
//            by the Tree is waiting for you, dear.", the 0.8 s flutter, none under #ui.calm), then Ask again adds the answer
//            naming Elder Shellby; the level survives a redraw and resets when the step changes; on act1-1seed the answer
//            drops no marker, and a planted step's answer drops it on its target; asking leaves the save deep-equal, writes
//            no save and leaves the HUD markers alone; a load (a new save object) starts with every hint unrevealed.
//            S-046: the Bestiary tab lists six creatures and three guardians as ??? (a silhouette card) until seen; a slime 3 m
//            away is seen, a poof counts "Poofed × 1" and shows Clover's crayon; on act1-1seed beating Frostbun counts
//            "Calmed × 1"; the painted card or (?noassets) the cream disc, in its 256 px frame.
import { Assets } from '../../assets.js';
import { EV } from '../../events.js';
import { audit, frameContrast } from '../../hud/hud.js';
import { sheetReady } from '../../hud/icons.js';
import { fmtKeys } from '../../hud/keys.js';
import { forgetAsked } from '../../hud/journal.js';
import { addQuests, removeQuests, start as startQuest } from '../../quests.js';
import { SECRETS } from '../../data.js';
import { t as text } from '../../text/index.js';

/** a save fixture by name (fetched from the served repo) → a fresh copy */
async function fixture(name) {
  return (await fetch(new URL(`../../../tests/fixtures/saves/${name}.json`, import.meta.url))).json();
}
/** Continue `obj` (G.debug.loadSave) and run the session fade-in and its greeting out */
function load(t, obj) {
  const { D, game } = t;
  D.loadSave(obj);
  for (let i = 0; i < 200 && (game.trans || game.ui.dlg); i++) { if (game.ui.dlg) t.dlgDone(); t.frames(3); }
  t.resetPlayer();
  t.frames(2);
}
const J = (ui) => ui.journal;
/** the journal's list rows → [{ title, sec, chips }] and the detail's text */
function read(ui) {
  const L = ui.journalEl.querySelector('.jlist'), D = ui.journalEl.querySelector('.jdbody');
  const rows = [];
  let sec = '';
  for (const e of L.children) {
    if (e.classList.contains('jsec')) sec = e.textContent;
    else if (e.classList.contains('jrow')) rows.push({ title: e.querySelector('.jtt').textContent, sec, chips: [...e.querySelectorAll('.jchip')].map((c) => c.textContent), i: +e.dataset.i });
  }
  return {
    rows, empty: (L.querySelector('.jempty') || {}).textContent || '',
    step: (D.querySelector('.jstep') || {}).textContent || '', past: [...D.querySelectorAll('.jpast li')].map((l) => l.textContent),
    btns: [...D.querySelectorAll('button.btn')].map((b) => (b.querySelector('.jbl') || b).textContent), margin: ui.journalEl.querySelector('.jmargin').textContent,
    tabs: [...ui.journalEl.querySelectorAll('.jtab')].map((b) => b.dataset.t + (b.classList.contains('on') ? '*' : '')),
  };
}
/** the Items tab: the tool tiles, the rows by section with their stat line, and the detail */
function readItems(ui) {
  const L = ui.journalEl.querySelector('.jlist'), D = ui.journalEl.querySelector('.jdbody');
  const rows = [];
  let sec = '';
  for (const e of L.querySelectorAll('.jsec, .jrow.jitem')) {
    if (e.classList.contains('jsec')) sec = e.textContent;
    else rows.push({ name: e.querySelector('.jtt').textContent, stat: (e.querySelector('.jist') || {}).textContent || '', sec, i: +e.dataset.i });
  }
  return {
    tools: [...L.querySelectorAll('.jtools > *')].map((e) => (e.classList.contains('jtool') ? e.dataset.id + (e.classList.contains('eq') ? '*' : '') : (e.querySelector('.jleaf') ? 'leaf' : '?'))),
    secs: [...L.querySelectorAll('.jsec')].map((e) => e.textContent), rows,
    name: (D.querySelector('.jdt') || {}).textContent || '', desc: (D.querySelector('.jdesc') || {}).textContent || '',
    stat: (D.querySelector('.jstat') || {}).textContent || '', hint: (D.querySelector('.jhint') || {}).textContent || '',
    chip: (D.querySelector('.jchip.eqp') || {}).textContent || '', big: !!D.querySelector('.ico.jibig'),
    btns: [...D.querySelectorAll('button.btn')].map((b) => b.textContent), margin: ui.journalEl.querySelector('.jmargin').textContent,
  };
}
/** give the Lantern with nothing equipped (give equips the first tool: undo that) */
function lanternUnequipped(t) {
  const { game, ui, D } = t;
  D.give('lantern');
  delete game.S.flags.equip;
  ui.updateHud(game.S, true);
}
const dropLantern = (t) => { const S = t.game.S; delete S.items.lantern; delete S.flags.equip; t.ui.updateHud(S, true); };
/** is a ui key in the manifest (not dropped by ?noassets, not failed)? */
const art = (key) => !!Assets.url('ui', key);
/** the Lore tab: the rows by section and the detail */
function readLore(ui) {
  const L = ui.journalEl.querySelector('.jlist'), D = ui.journalEl.querySelector('.jdbody');
  const rows = [];
  let sec = '';
  for (const e of L.children) {
    if (e.classList.contains('jsec')) sec = e.textContent;
    else if (e.classList.contains('jrow')) rows.push({ title: e.querySelector('.jtt').textContent, sec, chips: [...e.querySelectorAll('.jchip')].map((c) => c.textContent), i: +e.dataset.i });
  }
  const letter = D.querySelector('.frame-letter'), btn = D.querySelector('button.btn');
  return {
    rows, secs: [...L.querySelectorAll('.jsec')].map((e) => e.textContent), title: (D.querySelector('.jdt') || {}).textContent || '',
    told: (D.querySelector('.jtold') || {}).textContent || '', myth: (D.querySelector('.jmyth') || {}).textContent || '',
    letter: letter ? [...letter.querySelectorAll('p:not(.jlm)')].map((p) => p.textContent) : null, landmark: letter ? (letter.querySelector('.jlm') || {}).textContent || '' : '',
    btn: btn ? (btn.querySelector('.jbl') || btn).textContent : '', disabled: !!(btn && btn.disabled), busy: (D.querySelector('.jbusy') || {}).textContent || '',
    margin: ui.journalEl.querySelector('.jmargin').textContent,
  };
}
/** open the journal on Lore */
function openLore(t) { t.D.press('journal', 0); t.frames(2); J(t.ui).setTab('lore'); t.frames(1); }
/** run frames until cond() (at most max) → frames run, or -1 */
function until(t, cond, max) {
  for (let i = 0; i < max; i++) { if (cond()) return i; t.frames(1); }
  return cond() ? max : -1;
}
/** the Bestiary tab: the counter, the rows by section, and the detail */
function readBest(ui) {
  const L = ui.journalEl.querySelector('.jlist'), D = ui.journalEl.querySelector('.jdbody');
  const rows = [];
  let sec = '';
  for (const e of L.children) {
    if (e.classList.contains('jsec')) sec = e.textContent;
    else if (e.classList.contains('jrow')) rows.push({ title: e.querySelector('.jtt').textContent, key: e.dataset.key, sec, dim: e.classList.contains('dim'), i: +e.dataset.i });
  }
  const card = D.querySelector('.jbcard');
  return {
    count: (L.querySelector('.jbcount') || {}).textContent || '', rows, secs: [...L.querySelectorAll('.jsec')].map((e) => e.textContent),
    title: (D.querySelector('.jdt') || {}).textContent || '', lands: [...D.querySelectorAll('.jblands .jchip')].map((c) => c.textContent),
    hoot: (D.querySelector('.jhoot') || {}).textContent || '', crayon: (D.querySelector('.crayon') || {}).textContent || '',
    counts: (D.querySelector('.jbcounts') || {}).textContent || '', card: card ? card.dataset.card : '', unseen: !!(card && card.classList.contains('unseen')),
    painted: !!(card && card.querySelector('.jbimg')), margin: ui.journalEl.querySelector('.jmargin').textContent,
  };
}
/** open the journal on the Bestiary with the row of key selected */
function openBest(t, key) {
  t.D.press('journal', 0); t.frames(2); J(t.ui).setTab('bestiary'); t.frames(1);
  const i = readBest(t.ui).rows.findIndex((r) => r.key === key);
  if (i >= 0) { J(t.ui).select(i); t.frames(1); }
  return readBest(t.ui);
}
const objLine = (t) => { const ui = t.ui; ui.markersDirty = true; ui.objT = 1; t.frames(2); return ui.objEl.textContent; };

export default function register(suite) {
  suite('journal', [
    ['L opens Hoot\'s Field Notes on Quests: Act I with its step on act1-fresh and a new game', async (t) => {
      const { game, ui, D } = t;
      load(t, await fixture('act1-fresh'));
      D.press('journal', 0); t.frames(2);
      t.eq(ui.menu, 'journal', 'L opened the journal');
      t.ok(game.clock.hold, 'the world pauses like under any menu');
      t.eq(ui.journalEl.querySelector('h2').textContent, 'Hoot\'s Field Notes', 'the title');
      let r = read(ui);
      t.eq(r.tabs.join(), 'quests*,items,bestiary,lore', 'Quests (on), then Items, Bestiary (its ??? entries) and Lore (its keepsake slots)');
      t.eq(JSON.stringify(r.rows.map((x) => [x.title, x.sec, x.chips.join('+')])), JSON.stringify([['The Sneeze', 'Main', 'Starseed Isle']]), 'Act I under Main with its realm chip', r.rows);
      t.eq(r.step, 'Bring the three Starseeds home to the pedestal (0 of 3).', 'act1-fresh (intro done): the seeds step');
      t.eq(r.margin, 'Every quest ends somewhere. I have checked most of them.', 'Hoot\'s margin note for act 1');
      t.eq(r.btns.join(), 'Track,Ask the Tree', 'Track and Ask the Tree, and no Show on map for a step with no target');
      ui.closeMenu(true); t.frames(1);
      game.S.introDone = false;                   // a new game before Shellby's talk
      try {
        D.press('journal', 0); t.frames(2);
        r = read(ui);
        t.eq(r.step, 'Elder Shellby has news about the Great Tree.', 'a new game: the talk step');
        t.eq(r.past.length, 0, 'nothing done yet');
      } finally { game.S.introDone = true; ui.closeMenu(true); t.frames(1); }
    }],
    ['act1-2seed and act1-3carried: the seeds step stays active until all three are placed; done steps are struck through', async (t) => {
      const { game, ui, D } = t;
      load(t, await fixture('act1-2seed'));
      D.press('journal', 0); t.frames(2);
      t.eq(read(ui).step, 'Bring the three Starseeds home to the pedestal (2 of 3).', 'act1-2seed: two placed');
      ui.closeMenu(true); t.frames(1);
      load(t, await fixture('act1-3carried'));
      D.press('journal', 0); t.frames(2);
      let r = read(ui);
      t.eq(r.step, 'Bring the three Starseeds home to the pedestal (2 of 3).', 'act1-3carried (two placed, one carried): seeds stays active');
      t.eq(JSON.stringify(r.past), JSON.stringify(['Elder Shellby has news about the Great Tree.']), 'only the finished talk step is crossed out', r.past);
      const li = ui.journalEl.querySelector('.jpast li'), cs = li && getComputedStyle(li);
      t.ok(cs && /line-through/.test(cs.textDecorationLine || cs.textDecoration) && Math.abs(parseFloat(cs.opacity) - 0.6) < 0.01, 'struck through at 60 %', cs && [cs.textDecorationLine, cs.opacity]);
      ui.closeMenu(true); t.frames(1);
      game.S.seeds.shores = 2;
      D.press('journal', 0); t.frames(2);
      r = read(ui);
      t.eq(r.step, 'Watch the Great Tree bloom.', 'all three placed: the bloom step');
      t.eq(JSON.stringify(r.past), JSON.stringify(['Elder Shellby has news about the Great Tree.', 'Bring the three Starseeds home to the pedestal (3 of 3).']), 'seeds crossed out only at 3 of 3', r.past);
      ui.closeMenu(true); t.frames(1);
    }],
    ['pause choice 4 opens it; Esc, L and Back each return to the pause menu', async (t) => {
      const { ui, D } = t;
      load(t, await fixture('act1-fresh'));
      ui.openPause(); t.frames(1);
      const labels = [...ui.pauseEl.querySelectorAll('.menu button')].map((b) => b.textContent);
      t.eq(labels.join('|'), 'Resume|Settings|Controls|Map|Field Notes|Chat log|Save & Quit', 'Field Notes sits between Map and Chat log');
      for (const close of ['pause', 'journal', 'back']) {
        ui.onPauseChoice(4); t.frames(1);
        t.eq(ui.menu, 'journal', 'pause choice 4 opened the journal (' + close + ')');
        t.ok(!ui.pauseEl.classList.contains('show') || !ui.pauseEl.want, 'the pause card steps aside');
        if (close === 'back') ui.journalEl.querySelector('[data-close]').click(); else D.press(close, 0);
        t.frames(2);
        t.eq(ui.menu, 'pause', close + ' went back to the pause menu');
      }
      ui.closeMenu(true); t.frames(1);
    }],
    ['on a pad the map card\'s {tabNext} opens it and {tabPrev} on its first tab returns to the map', async (t) => {
      const { game, ui, D, input } = t;
      load(t, await fixture('act1-fresh'));
      input.setDevice('pad');
      try {
        ui.openMap(game.player.pos, game.view.yaw, game.S); t.frames(1);
        t.ok(/RB\s*Field Notes/.test(ui.mapEl.querySelector('.mhint').textContent), 'the map hint names {tabNext} Field Notes on a pad', ui.mapEl.querySelector('.mhint').textContent);
        t.eq([...ui.mapEl.querySelectorAll('.mtab')].map((b) => b.textContent).join(' · '), 'Map · Field Notes', 'the map header\'s tab strip');
        D.press('view', 0); t.frames(2);               // RB: {tabNext}
        t.eq(ui.menu, 'journal', '{tabNext} opened the journal');
        t.eq(ui.journalFrom, 'map', 'from the map');
        t.ok(/LB/.test(ui.journalEl.querySelector('.fkeys').textContent), 'pad key hints', ui.journalEl.querySelector('.fkeys').textContent);
        D.press('potion', 0); t.frames(2);             // LB: {tabPrev} on the first tab
        t.eq(ui.menu, 'map', '{tabPrev} went back to the map card');
        t.ok(ui.mapEl.want, 'the map card shows again');
        ui.closeMenu(true); t.frames(1);
        // the map from the pause menu: journal → back to the map → back to the pause menu
        ui.openPause(); ui.onPauseChoice(3); t.frames(1);
        D.press('view', 0); t.frames(2);
        t.eq(ui.menu, 'journal', 'from a map opened in the pause menu');
        D.press('dash', 0); t.frames(2);               // B: {back}
        t.eq(ui.menu, 'map', '{back} returns to the map');
        D.press('dash', 0); t.frames(2);
        t.eq(ui.menu, 'pause', 'and the map still returns to the pause menu');
        ui.closeMenu(true); t.frames(1);
        // a click on the strip's Field Notes tab opens it too
        ui.openMap(game.player.pos, game.view.yaw, game.S); t.frames(1);
        ui.mapEl.querySelector('[data-mt="journal"]').click(); t.frames(1);
        t.eq(ui.menu, 'journal', 'the Field Notes tab opened it');
        ui.closeMenu(true); t.frames(1);
      } finally { input.setDevice('keyboard'); if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],
    ['Track on Clover\'s errand sets track = 301 and the objective line shows its obj; again clears it', async (t) => {
      const { game, ui, D } = t;
      load(t, await fixture('act1-bloomed'));
      const S = game.S;
      S.errands = { ...S.errands, clover: 1 };
      game.syncErrands();
      t.frames(1);
      t.eq(objLine(t), 'The isle is blooming ✿', 'nothing tracked: today\'s line');
      D.press('journal', 0); t.frames(2);
      let r = read(ui);
      const row = r.rows.find((x) => x.title === 'Rainbow shells');
      t.ok(row && row.sec === 'Side' && row.chips.includes('Errand') && row.chips.includes('Starseed Isle'), 'the errand sits in Side with its Errand chip', r.rows);
      t.ok(r.rows.some((x) => x.title === 'The Sneeze' && x.sec === 'Done'), 'Act I under Done', r.rows);
      ui.journalEl.querySelector(`.jrow[data-i="${row.i}"]`).click(); t.frames(1);   // a click picks the row
      t.eq(J(ui).sel, row.i, 'the clicked row is selected');
      r = read(ui);
      t.eq(r.step, 'Find the five rainbow shells on the Sunny Shores (0 of 5).', 'its step text');
      D.press('right', 0); t.frames(1);              // focus → Track
      D.press('interact', 0); t.frames(1);           // {ok} presses it
      t.eq(S.flags.track, 301, 'track = 301');
      t.eq(read(ui).btns[0], 'Tracking', 'the button reads Tracking');
      t.ok(ui.journalEl.querySelector('.jrow.tracked .jtt') && ui.journalEl.querySelector('.jrow.tracked .jtt').textContent === 'Rainbow shells', 'the row is pinned');
      D.press('journal', 0); t.frames(2);
      t.eq(ui.menu, null, 'closed');
      t.eq(objLine(t), text('qt.errand-clover.find.obj', { n: 0 }), 'the objective line shows the errand\'s obj');
      D.press('journal', 0); t.frames(2);
      const i = read(ui).rows.find((x) => x.title === 'Rainbow shells').i;
      J(ui).f = -1; J(ui).select(i);
      ui.journalEl.querySelector('.jdbody [data-a="track"]').click(); t.frames(1);
      t.eq(S.flags.track, 0, 'pressed again: track = 0');
      t.eq(read(ui).btns[0], 'Track', 'and it reads Track');
      ui.closeMenu(true); t.frames(1);
      t.eq(objLine(t), 'The isle is blooming ✿', 'untracked: today\'s line again');
    }],
    ['Show on map drops the map marker on a step\'s target (the map card\'s waypoint code)', async (t) => {
      const { game, ui, D } = t;
      load(t, await fixture('act1-bloomed'));
      const S = game.S, id = 'test-journal';
      addQuests([{ id, n: 153, kind: 'side', title: 'qt.errand-ribbit.title', start: null, steps: [{ id: 'go', text: 'qt.errand-ribbit.return', target: [20, -30], done: null }] }]);
      try {
        delete S.waypoint;
        t.ok(startQuest(S, id), 'a planted side quest with a target starts');
        D.press('journal', 0); t.frames(2);
        const row = read(ui).rows.find((x) => x.title === 'Bloom parade');
        t.ok(row && row.sec === 'Side', 'listed under Side', read(ui).rows);
        J(ui).select(row.i); t.frames(1);
        t.eq(read(ui).btns.join(), 'Track,Show on map,Ask the Tree', 'Show on map for a step with a target');
        ui.journalEl.querySelector('.jdbody [data-a="showmap"]').click(); t.frames(1);
        t.ok(S.waypoint && S.waypoint.x === 20 && S.waypoint.z === -30, 'the marker sits on the target', S.waypoint);
        ui.journalEl.querySelector('.jdbody [data-a="showmap"]').click(); t.frames(1);
        t.ok(S.waypoint && S.waypoint.x === 20, 'again: it stays (no toggle off)', S.waypoint);
        t.eq(ui.menu, 'journal', 'the journal stays open');
      } finally { ui.closeMenu(true); removeQuests([id]); delete S.quests[id]; delete S.waypoint; t.frames(1); }
    }],
    ['items tab lists potions, sword, carried seeds', async (t) => {
      const { ui, D } = t;
      load(t, await fixture('act1-3carried'));
      D.press('journal', 0); t.frames(2);
      D.press('view', 0); t.frames(2);              // {tabNext}
      t.eq(J(ui).tab, 'items', '{tabNext} moves to Items');
      let r = readItems(ui);
      t.eq(r.tools.join(), Array(10).fill('leaf').join(), 'ten empty tool slots, each a leaf outline', r.tools);
      t.eq(r.secs.join('|'), 'Tools|Key items|Consumables|Upgrades', 'the sections (no Keepsakes worn yet)');
      t.eq(JSON.stringify(r.rows.map((x) => [x.sec, x.name, x.stat])), JSON.stringify([['Key items', 'Sea Starseed', ''], ['Consumables', 'Potion', 'Carried: 0'], ['Upgrades', 'Shiny Sword', 'Reach: 2.0 m']]),
        'the carried Sea Starseed (the two placed seeds are not listed), the potion count and the sword level', r.rows);
      t.eq(r.margin, 'A satchel holds everything. Probably. I have not checked the bottom.', 'Hoot\'s margin note');
      t.eq([r.name, r.desc, r.big].join('|'), 'Sea Starseed|Bring it to the pedestal by the Great Tree.|true', 'the first row\'s detail: a big icon, name and desc');
      const leaf = ui.journalEl.querySelector('.jleaf'), ls = getComputedStyle(leaf);
      t.ok(leaf.offsetWidth === 48 && leaf.offsetHeight === 48 && ls.borderTopStyle === 'dashed' && ls.borderTopColor === 'rgb(200, 184, 144)', 'a 48 px dashed #c8b890 leaf outline', [leaf.offsetWidth, ls.borderTopStyle, ls.borderTopColor]);
      J(ui).select(r.rows.find((x) => x.name === 'Potion').i); t.frames(1);
      r = readItems(ui);
      t.eq([r.name, r.stat, r.hint, r.btns.join()].join('|'), 'Potion|Carried: 0||', 'the potion\'s detail: its stat line, no tool hint, no buttons');
      const ic = ui.journalEl.querySelector('.jdbody .jibig');   // layout size (the card may still be scaling in)
      if (innerWidth > 640) t.ok(ic.offsetWidth === 128 && ic.offsetHeight === 128, 'the detail icon is 128 px', [ic.offsetWidth, ic.offsetHeight]);
      ui.closeMenu(true); t.frames(1);
      load(t, await fixture('act1-fresh'));
      D.press('journal', 0); t.frames(2); J(ui).setTab('items'); t.frames(1);
      r = readItems(ui);
      t.eq(JSON.stringify(r.rows.map((x) => [x.name, x.stat])), JSON.stringify([['Potion', 'Carried: 0'], ['Pip\'s Sword', 'Reach: 1.6 m']]), 'act1-fresh: no seed carried, the level-1 sword', r.rows);
      t.eq(r.secs.join('|'), 'Tools|Consumables|Upgrades', 'and no Key items section');
      ui.closeMenu(true); t.frames(1);
    }],
    ['selecting a tool equips it', async (t) => {
      const { game, ui, D } = t;
      load(t, await fixture('act1-fresh'));
      const S = game.S;
      try {
        lanternUnequipped(t);
        t.ok(ui.toolEl.classList.contains('hidden'), 'nothing equipped: the HUD tool slot is hidden');
        D.press('journal', 0); t.frames(2); J(ui).setTab('items'); t.frames(1);
        let r = readItems(ui);
        t.eq(r.tools.join(), ['lantern', ...Array(9).fill('leaf')].join(), 'the Lantern in tool slot 1, nine leaf outlines', r.tools);
        t.eq(ui.journalEl.querySelector('.jtool .jtn').textContent, 'Glowbud Lantern', 'its tile shows its name');
        t.eq(J(ui).sel, 0, 'the Lantern is the first row');
        t.eq([r.name, r.stat, r.hint, r.chip, r.btns.join()].join('|'), 'Glowbud Lantern|Light: 6 m|Press T to use it.||Equip', 'its detail: stat, the tool hint, Equip');
        D.press('interact', 0); t.frames(1);         // {ok} on the list picks it
        t.eq(S.flags.equip, 1, 'equip = 1');
        r = readItems(ui);
        t.eq([r.tools[0], r.chip, r.btns.join()].join('|'), 'lantern*|Equipped|', 'the Equipped chip replaces Equip');
        t.ok(!ui.toolEl.classList.contains('hidden') && ui.toolEl.title === 'Glowbud Lantern', 'the HUD slot shows the Lantern at once', [ui.toolEl.className, ui.toolEl.title]);
        t.eq(ui.menu, 'journal', 'the journal stays open');
        // a click on the tile does the same
        ui.closeMenu(true); t.frames(1);
        delete S.flags.equip; ui.updateHud(S, true);
        D.press('journal', 0); t.frames(2); J(ui).setTab('items'); t.frames(1);
        ui.journalEl.querySelector('.jtool').click(); t.frames(1);
        t.eq(S.flags.equip, 1, 'a click on the tile equips it');
        ui.closeMenu(true); t.frames(1);
        // and the Equip button
        delete S.flags.equip; ui.updateHud(S, true);
        D.press('journal', 0); t.frames(2); J(ui).setTab('items'); t.frames(1);
        ui.journalEl.querySelector('.jdbody [data-a="equip"]').click(); t.frames(1);
        t.eq(S.flags.equip, 1, 'Equip equips it');
        t.ok(!ui.toolEl.classList.contains('hidden'), 'and the HUD slot shows it');
      } finally { if (ui.menu) ui.closeMenu(true); dropLantern(t); t.frames(1); }
    }],
    ['tab icons from icons_journal (glyphs without it); the painted cover (the CSS spread without it)', async (t) => {
      const { ui, D } = t;
      load(t, await fixture('act1-fresh'));
      const icons = art('icons_journal'), cover = art('ui_journal_cover');
      t.note('art', { icons, cover, noassets: Assets.noassets });
      if (icons) t.eq(await sheetReady('icons_journal'), 'ok', 'the icon sheet loaded');
      if (cover) for (let i = 0; i < 100 && J(ui).cover === 'loading'; i++) await t.wait(50);
      D.press('journal', 0); t.frames(2);
      const tabs = [...ui.journalEl.querySelectorAll('.jtab')].map((b) => {
        const ico = b.querySelector('.ico.jtico'), cell = ico && ico.querySelector('.icell');
        return { t: b.dataset.t, img: !!cell && !ico.classList.contains('noimg'), glyph: ico ? ico.querySelector('.ifb').textContent : '', shown: ico ? getComputedStyle(ico.querySelector('.ifb')).display !== 'none' : false, bg: cell ? cell.style.backgroundImage : '' };
      });
      t.eq(tabs.map((x) => x.t + ':' + x.glyph).join(), 'quests:✎,items:▣,bestiary:♞,lore:❦', 'each tab has its icon box with its fallback glyph', tabs);
      if (icons) {
        t.ok(tabs.every((x) => x.img && !x.shown && /icons_journal\.webp/.test(x.bg)), 'the icons_journal cells show; the glyphs hide', tabs);
        const pos = ui.journalEl.querySelector('.jtab[data-t="items"] .icell').style.backgroundPosition;
        t.eq(pos, '20% 0%', 'tab_items is the second cell of the 6-wide sheet', pos);
      } else t.ok(tabs.every((x) => !x.img && x.shown), 'without the sheet the glyphs show', tabs);
      const card = ui.journalEl.querySelector('.card'), cs = getComputedStyle(card);
      if (cover && innerWidth > 640) {
        t.ok(card.classList.contains('jcover') && /ui_journal_cover\.webp/.test(cs.backgroundImage), 'the cover painting is the card\'s background', cs.backgroundImage);
        t.eq(cs.borderTopWidth, '0px', 'and the CSS border steps aside');
      } else if (innerWidth > 640) {
        t.ok(!card.classList.contains('jcover') && cs.backgroundImage === 'none', 'no cover: the CSS spread', cs.backgroundImage);
        t.ok(cs.borderTopWidth === '18px' && cs.borderTopColor === 'rgb(138, 168, 60)' && cs.borderTopLeftRadius === '14px', 'an 18 px #8aa83c border, radius 14', [cs.borderTopWidth, cs.borderTopColor, cs.borderTopLeftRadius]);
        t.eq(cs.backgroundColor, 'rgb(253, 246, 227)', 'cream pages');
      } else t.ok(cs.backgroundImage === 'none' && cs.borderTopWidth === '0px', 'a phone: the full-screen CSS spread', [cs.backgroundImage, cs.borderTopWidth]);
      ui.closeMenu(true); t.frames(1);
    }],
    ['hud.audit() is clean with the journal open (this viewport); the card keeps its size', async (t) => {
      const { ui, D } = t;
      load(t, await fixture('act1-3carried'));
      const out = [];
      const A = async (name) => { await t.wait(380); await t.nextFrame(); t.settle(); const a = audit(); out.push([name, a.count, a.list]); };
      D.press('journal', 0); t.frames(2); await A('journal-play');
      J(ui).setTab('items'); t.frames(1); await A('journal-items');
      J(ui).setTab('bestiary'); t.frames(1); await A('journal-bestiary');
      J(ui).setTab('quests'); t.frames(1);
      const r = ui.journalEl.querySelector('.card').getBoundingClientRect(), W = innerWidth, H = innerHeight;
      t.note('card', [Math.round(r.width), Math.round(r.height), W, H, ui.u]);
      if (W <= 640) t.ok(Math.abs(r.width - W) <= 1 && Math.abs(r.height - H) <= 1, 'a phone: the card fills the screen', [r.width, r.height, W, H]);
      else t.ok(Math.abs(r.width - Math.min(1000 * ui.u, W - 24)) <= 2, 'the card is 1000 u wide (1120 px at 1080p)', [r.width, ui.u]);
      const L = ui.journalEl.querySelector('.jlist').getBoundingClientRect(), Dt = ui.journalEl.querySelector('.jdetail').getBoundingClientRect();
      if (W <= 640) t.ok(L.bottom <= Dt.top + 1 && L.height <= H * 0.4 + 1, 'the list sits over the detail, at most 40 % high', [L.top, L.bottom, Dt.top, H]);
      else t.ok(L.right <= Dt.left + 1, 'the list page left of the detail page', [L.right, Dt.left]);
      if (W > 640) {   // S-046: four tabs still sit beside the title (a wrapped strip steals the detail page's height)
        const h2 = ui.journalEl.querySelector('.jhead h2').getBoundingClientRect(), tb = ui.journalEl.querySelector('.jtabs').getBoundingClientRect();
        t.ok(tb.left >= h2.right && tb.top < h2.bottom, 'the tab strip shares the title\'s line', [h2.right, h2.bottom, tb.left, tb.top]);
      }
      ui.closeMenu(true); t.frames(1);
      ui.openPause(); ui.onPauseChoice(4); t.frames(1); await A('journal-pause');
      ui.closeMenu(true); t.frames(1);
      const total = out.reduce((s, x) => s + x[1], 0);
      if (total) t.note('list', out.filter((x) => x[1]));
      t.eq(total, 0, 'forbidden overlaps');
    }],
    ['touch: Notes sits in the top buttons, the HUD audit stays clean with the touch controls, and a tap opens it', async (t) => {
      const { ui, input } = t;
      load(t, await fixture('act1-fresh'));
      const was = input.touchVisible;
      try {
        input.showTouch(); t.frames(2);
        const b = input.touchRoot.querySelector('.tb.jnl');
        t.ok(b && b.dataset.a === 'journal' && b.parentNode.classList.contains('tops'), 'the Notes button, among the small top buttons');
        t.eq(b.textContent.trim(), 'Notes', 'labelled Notes (no icon until S-037b)');
        await t.wait(380); await t.nextFrame(); t.settle();
        const a = audit();
        t.ok(a.rects['touch.journal'], 'shown in play', Object.keys(a.rects));
        t.eq(a.count, 0, 'no forbidden overlaps with the touch controls up');
        if (a.count) t.note('list', a.list);
        b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7 }));
        b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7 }));
        t.frames(2);
        t.eq(ui.menu, 'journal', 'a tap on Notes opened the journal');
        t.eq(input.touchRoot.style.display, 'none', 'the touch controls hide under it');
        ui.journalEl.querySelector('[data-close]').click(); t.frames(2);
        t.eq(ui.menu, null, 'Back closes it to play');
      } finally { if (ui.menu) ui.closeMenu(true); if (!was) { input.touchVisible = false; input.touchRoot.classList.add('hidden'); } input.setDevice('keyboard'); t.frames(1); }
    }],
    ['lore lists keepsakes found', async (t) => {
      const { game, ui } = t;
      load(t, await fixture('act1-fresh'));
      const S = game.S;
      S.secrets = { acorn: true, bottle: true };
      try {
        openLore(t);
        let r = readLore(ui);
        t.eq(r.secs.join('|'), 'Keepsakes', 'act1-fresh: no myth heard, no scene seen, only the keepsakes');
        t.eq(JSON.stringify(r.rows.map((x) => x.title)), JSON.stringify(['Glowing acorn', 'Keepsake 2 · ???', 'Message in a bottle', 'Keepsake 4 · ???']), 'found ones by their shipped name, the others by slot', r.rows);
        t.eq(r.margin, 'History is just yesterday with better handwriting.', 'Hoot\'s margin note');
        for (const [i, s] of [[0, SECRETS[0]], [2, SECRETS[2]]]) {
          J(ui).select(i); t.frames(1);
          r = readLore(ui);
          t.eq(r.title, s.name, s.id + ': its name');
          t.eq(JSON.stringify(r.letter), JSON.stringify(s.lines), s.id + ': its shipped lines, word for word', r.letter);
          t.eq(r.landmark, { woods: 'Grumble\'s Crown', shores: 'Pinch\'s Lighthouse' }[s.landmark], s.id + ': the landmark under them');
        }
        const el = ui.journalEl.querySelector('.jdbody .frame-letter'), cs = getComputedStyle(el);
        t.ok(cs.backgroundColor === 'rgb(243, 231, 201)' && cs.color === 'rgb(61, 47, 34)' && cs.paddingTop === '32px' && cs.borderTopStyle === 'none', 'the letter frame: aged paper, brown ink, 32 px margins, no border', [cs.backgroundColor, cs.color, cs.paddingTop, cs.borderTopStyle]);
        J(ui).select(1); t.frames(1);
        r = readLore(ui);
        t.ok(r.title === 'Keepsake 2 · ???' && r.letter === null, 'an unfound keepsake shows its slot and nothing else', r);
        J(ui).select(0); t.frames(1);
        await t.wait(380); await t.nextFrame(); t.settle();   // the card has scaled in (the audit sees only shown elements)
        const fc = frameContrast();
        t.ok(fc.length === 1 && fc[0][1] >= 4.5, 'the letter frame passes the 4.5:1 contrast check', fc);
        const a = audit();
        t.eq(a.count, 0, 'hud.audit() is clean with a keepsake open', a.list);
        ui.closeMenu(true); t.frames(1);
        // ui.say with frame: 'letter' wears it too, and the audit checks its contrast; a planted pale frame fails it
        ui.say(['A test letter.'], { frame: 'letter' }); t.frames(2);
        await t.wait(380); await t.nextFrame(); t.settle();   // the box has faded in
        t.ok(ui.dlgEl.classList.contains('frame-letter') && getComputedStyle(ui.dlgEl).backgroundColor === 'rgb(243, 231, 201)', 'the dialogue box in the letter frame');
        t.ok(frameContrast().some(([n, k]) => n === 'dialogue.frame-letter' && k >= 4.5), 'its contrast is checked and passes', frameContrast());
        t.dlgDone(); t.frames(1);
        const bad = document.createElement('div');
        bad.className = 'frame-test'; bad.textContent = 'pale'; bad.style.cssText = 'position:fixed;left:10px;top:10px;width:80px;height:20px;background:#fff;color:#ccc;z-index:99';
        document.body.appendChild(bad);
        try {
          const b = audit().list.find((x) => x[1] === 'contrast');
          t.ok(b && b[0] === 'frame-test.frame-test' && b[2] < 4.5, 'a .frame-* under 4.5:1 is an audit finding', b);
        } finally { bad.remove(); }
      } finally { if (ui.menu) ui.closeMenu(true); S.secrets = {}; t.frames(1); }
    }],
    ['myth lists heard instalments', async (t) => {
      const { game, ui } = t;
      load(t, await fixture('act1-fresh'));
      const S = game.S, keys = ['inst:1', 'inst:3', 'seen:home.shellby.inst3b'];
      try {
        S.flags['inst:1'] = true; S.flags['inst:3'] = true;
        openLore(t);
        let r = readLore(ui);
        t.eq(r.secs.join('|'), 'The Myth|Keepsakes', 'The Myth first, then the keepsakes');
        t.eq(JSON.stringify(r.rows.filter((x) => x.sec === 'The Myth').map((x) => x.title)), JSON.stringify([`The sky she came from`, 'Someone very small']), 'exactly the instalments whose flags are set', r.rows);
        t.eq([r.title, r.told, r.myth].join('|'), [`The sky she came from`, 'Elder Shellby told you', text('home.npc.shellby.inst.1')].join('|'), 'the first: its title, "Elder Shellby told you" and its text');
        J(ui).select(1); t.frames(1);
        t.eq(readLore(ui).myth, text('home.npc.shellby.inst.3'), 'the third, as told before the bloom');
        S.flags['seen:home.shellby.inst3b'] = true;
        J(ui).render(); J(ui).select(1); t.frames(1);
        t.eq(readLore(ui).myth, text('home.npc.shellby.inst.3b'), 'the post-bloom wording when that one played');
        ui.closeMenu(true); t.frames(1);
        delete S.flags['inst:1']; delete S.flags['inst:3'];
        openLore(t);
        t.ok(!readLore(ui).secs.includes('The Myth'), 'no instalment heard: no Myth section');
      } finally { if (ui.menu) ui.closeMenu(true); for (const k of keys) delete S.flags[k]; t.frames(1); }
    }],
    ['lore replays a handover with no save change', async (t) => {
      const { game, ui, D } = t;
      load(t, await fixture('act1-bloomed'));
      const S = game.S, titles = ['Grumble Kept It Warm', 'A Light to Come Home By', 'Keep It Warm'];
      openLore(t);
      let r = readLore(ui);
      const scenes = r.rows.filter((x) => x.sec === 'Scenes');
      t.eq(JSON.stringify(scenes.map((x) => [x.title, x.chips.join()])), JSON.stringify(titles.map((x) => [x, 'Starseed Isle'])), 'every handover seen (handover:* on this pre-S-034 fixture), with its realm chip', r.rows);
      // not calm (Pip is not in control): the button is disabled with Hoot's line
      const st = game.player.state;
      game.player.state = 'dizzy';
      try {
        J(ui).select(scenes[0].i); t.frames(1);
        r = readLore(ui);
        t.ok(r.disabled && r.busy === 'Not right now. Somewhere quieter?', 'busy: disabled, with the reason', r);
        ui.journalEl.querySelector('.jdbody [data-a="replay"]').click(); t.frames(1);
        t.eq(ui.menu, 'journal', 'a press on the disabled button does nothing');
      } finally { game.player.state = st; }
      ui.closeMenu(true); t.frames(1);
      for (const [k, title] of titles.entries()) {
        const from = ['play', 'pause', 'map'][k];
        if (from === 'pause') { ui.openPause(); ui.onPauseChoice(4); t.frames(1); J(ui).setTab('lore'); t.frames(1); }
        else if (from === 'map') { ui.openPause(); ui.onPauseChoice(3); t.frames(1); ui.openJournal('lore', 'map'); t.frames(1); }   // Pause → Map → Field Notes
        else openLore(t);
        const row = readLore(ui).rows.find((x) => x.title === title);
        J(ui).select(row.i); t.frames(1);
        r = readLore(ui);
        t.ok(r.btn === 'Watch again' && !r.disabled && !r.busy, title + ': Watch again, enabled', r);
        game.autosaveT = 999;
        const S0 = JSON.stringify(S), id = J(ui).rows[row.i].id;
        D.clearEvents();
        ui.journalEl.querySelector('.jdbody [data-a="replay"]').click();
        t.eq(ui.menu, null, title + ': the journal closed');
        t.ok(until(t, () => !!(game.cutscene && game.cutscene.type === 'scene'), 30) >= 0 && game.cutscene.id === id && game.cutscene.run.replay, title + ': it plays as a replay', D.scene.current());
        let boxes = 0, last = null;
        t.ok(until(t, () => {
          if (ui.dlg && ui.dlg !== last) { last = ui.dlg; boxes++; }
          if (ui.dlg) D.press('interact', 0);
          return !game.cutscene;
        }, 600) >= 0, title + ': over');
        t.frames(1);
        t.eq(boxes, 2, title + ': its lines, no item-get');
        t.eq(JSON.stringify(S), S0, title + ': the save is deep-equal');
        t.eq(t.events('save').length, 0, title + ': no save written');
        t.eq(ui.menu, 'journal', title + ': the journal reopened');
        t.eq(J(ui).tab, 'lore', title + ': on Lore');
        t.eq(readLore(ui).title, title, title + ': with its row selected');
        t.eq(ui.journalFrom, from, title + ': the same way back (' + from + ')');
        if (from === 'map') {
          ui.closeMenu(); t.frames(1);
          t.eq(ui.menu, 'map', title + ': Back goes to the map card');
          ui.closeMenu(); t.frames(1);
          t.eq(ui.menu, 'pause', title + ': and the map still returns to the pause menu');
        }
        ui.closeMenu(true); t.frames(1);
      }
      // a replay that is not the journal's (G.debug.scene.replay) does not open it, and SCENE_END from a replay never advances quests
      const qid = 'test-replay-quest';
      addQuests([{ id: qid, n: 151, kind: 'side', title: 'qt.errand-ribbit.title', start: null, steps: [{ id: 's', text: 'qt.errand-ribbit.return', on: 'SCENE_END', done: null, hint: ['ht.errand-ribbit.return.n', 'ht.errand-ribbit.return.a'] }], reward: ['gems:+5'], set: [] }]);
      try {
        t.ok(startQuest(S, qid), 'a planted quest listening on SCENE_END starts');
        const coins0 = S.coins;
        game.autosaveT = 0;
        D.clearEvents();
        t.ok(D.scene.replay('handover-woods'), 'a debug replay');
        until(t, () => { if (ui.dlg) D.press('interact', 0); return !game.cutscene && !ui.dlg; }, 600);
        t.frames(2);
        t.eq(ui.menu, null, 'the journal stays closed after a replay it did not start');
        t.eq(S.quests[qid], 0, 'a replay SCENE_END does not advance the quest');
        t.eq(S.coins, coins0, 'and grants no reward');
        t.eq(t.events('save').length, 0, 'and writes no save');
      } finally { removeQuests([qid]); delete S.quests[qid]; }
    }],
    ['ask twice: nudge then answer', async (t) => {
      const { game, ui, D } = t;
      load(t, await fixture('act1-fresh'));
      const S = game.S, card = () => ui.journalEl.querySelector('.jdbody .jask');
      const readAsk = () => { const c = card(); return c ? { name: c.querySelector('.jasn').textContent, pre: c.querySelector('.jpre').textContent, nudge: (c.querySelector('.jnudge .jat') || {}).textContent || '', answer: (c.querySelector('.janswer .jat') || {}).textContent || '', por: !!c.querySelector('.jpor') } : null; };
      const askBtn = () => ui.journalEl.querySelector('.jdbody [data-a="ask"]');
      forgetAsked();
      S.introDone = false;                         // a new game: the talk step of The Sneeze
      try {
        delete S.waypoint;
        D.press('journal', 0); t.frames(2);
        let r = read(ui);
        t.eq(r.rows[J(ui).sel].title, 'The Sneeze', 'The Sneeze is selected');
        t.eq(r.btns.join(), 'Track,Ask the Tree', 'Ask the Tree sits after Track');
        t.ok(!card(), 'no leaf card before asking');
        const ico = askBtn().querySelector('.ico.jbico');
        t.ok(ico && ico.querySelector('.ifb'), 'the button carries the ask_tree icon box (a glyph without the sheet)');
        D.press('right', 0); t.frames(1); D.press('right', 0); t.frames(1);   // focus → Ask the Tree
        t.eq(J(ui).btns[J(ui).f], askBtn(), 'the button is a focus stop');
        D.press('interact', 0); t.frames(1);       // {ok} presses it
        let a = readAsk();
        t.eq(JSON.stringify(a), JSON.stringify({ name: 'Elder Shellby', pre: 'Hmm, let me think, dear...', nudge: 'Somebody by the Tree is waiting for you, dear.', answer: '', por: true }), 'the leaf card: Shellby, his pre line and the nudge', a);
        t.eq(getComputedStyle(card().querySelector('.jpre')).fontStyle, 'italic', 'the pre line is italic');
        t.eq(read(ui).btns[1], 'Ask again', 'the button reads Ask again');
        { const body = ui.journalEl.querySelector('.jdbody').getBoundingClientRect(), c = card().getBoundingClientRect();
          t.ok(c.top < body.bottom - 20 && c.bottom <= body.bottom + 1, 'the card is scrolled into the detail pane\'s view', [body.top, body.bottom, c.top, c.bottom]); }
        t.eq(J(ui).btns[J(ui).f], askBtn(), 'the focus stays on it');
        const cs = getComputedStyle(card());
        if (ui.reduced) t.eq(cs.animationName, 'none', 'motion comfort: no flutter');
        else t.ok(cs.animationName === 'jleaf' && cs.animationDuration === '0.8s', 'the 0.8 s flutter-down', [cs.animationName, cs.animationDuration]);
        t.eq(JSON.stringify(D.hint('mq-act1', 1)), JSON.stringify({ voice: 'shellby', pre: 'Hmm, let me think, dear...', text: 'Somebody by the Tree is waiting for you, dear.', id: 'ht.mq-act1.talk.n', level: 1, target: null, source: 'quest' }), 'G.debug.hint gives the same nudge');
        // a redraw (Track) keeps the card, without replaying the flutter
        ui.journalEl.querySelector('.jdbody [data-a="track"]').click(); t.frames(1);
        t.ok(card() && !card().classList.contains('fly'), 'Track redraws: the card stays, the flutter does not replay');
        ui.journalEl.querySelector('.jdbody [data-a="track"]').click(); t.frames(1);
        askBtn().click(); t.frames(1);
        a = readAsk();
        t.eq(a.nudge, 'Somebody by the Tree is waiting for you, dear.', 'the nudge stays');
        t.eq(a.answer, fmtKeys(text('ht.mq-act1.talk.a')), 'the answer, its key token as the device\'s key', a);
        t.ok(/Elder Shellby/.test(a.answer), 'the answer names Elder Shellby');
        t.ok(!S.waypoint, 'no target: no marker');
        t.eq(D.hint('mq-act1', 2).id, 'ht.mq-act1.talk.a', 'G.debug.hint level 2 is the answer');
        // calm (motion comfort) skips the flutter
        ui.root.classList.add('calm');
        try {
          forgetAsked(); J(ui).select(J(ui).sel); askBtn().click(); t.frames(1);
          t.eq(getComputedStyle(card()).animationName, 'none', 'under #ui.calm the leaf card does not flutter');
        } finally { ui.root.classList.toggle('calm', !!ui.reduced); }
        ui.closeMenu(true); t.frames(1);
        // the step changes: the level resets
        S.introDone = true;
        D.press('journal', 0); t.frames(2);
        t.eq(read(ui).step, 'Bring the three Starseeds home to the pedestal (0 of 3).', 'now on the seeds step');
        t.ok(!card() && read(ui).btns[1] === 'Ask the Tree', 'a new step: no card, Ask the Tree again');
        ui.closeMenu(true); t.frames(1);
        // act1-1seed: the seeds step has no target, so the answer drops no marker
        load(t, await fixture('act1-1seed'));
        delete game.S.waypoint;
        D.press('journal', 0); t.frames(2);
        askBtn().click(); t.frames(1); askBtn().click(); t.frames(1);
        a = readAsk();
        t.eq(a.answer, fmtKeys(text('ht.mq-act1.seeds.a')), 'act1-1seed: the seeds answer', a);
        t.ok(!game.S.waypoint, 'and no marker');
        t.eq(ui.menu, 'journal', 'the journal stays open');
      } finally { if (ui.menu) ui.closeMenu(true); game.S.introDone = true; forgetAsked(); t.frames(1); }
      // a planted step with a target: the answer drops the marker on it
      load(t, await fixture('act1-bloomed'));
      const S2 = game.S, id = 'test-ask';
      addQuests([{ id, n: 152, kind: 'side', title: 'qt.errand-ribbit.title', start: null, steps: [{ id: 'go', text: 'qt.errand-ribbit.return', target: [24, -18], done: null, hint: ['ht.errand-ribbit.return.n', 'ht.errand-ribbit.return.a'] }] }]);
      try {
        delete S2.waypoint;
        t.ok(startQuest(S2, id), 'a planted side quest with a target starts');
        D.press('journal', 0); t.frames(2);
        J(ui).select(read(ui).rows.find((x) => x.title === 'Bloom parade' && x.sec === 'Side').i); t.frames(1);
        askBtn().click(); t.frames(1);
        t.ok(!S2.waypoint, 'the nudge drops no marker');
        askBtn().click(); t.frames(1);
        t.ok(S2.waypoint && S2.waypoint.x === 24 && S2.waypoint.z === -18, 'the answer drops the marker on the target', S2.waypoint);
        t.eq(readAsk().answer, text('ht.errand-ribbit.return.a'), 'with the answer');
        // switching tabs resets the detail pane's scroll to the top (so Ask the Tree never leaves Items scrolled past its title)
        J(ui).detEl.scrollTop = 60;
        J(ui).setTab('items'); t.frames(1);
        t.eq(J(ui).detEl.scrollTop, 0, 'switching tabs resets detail scrollTop to 0');
      } finally { if (ui.menu) ui.closeMenu(true); removeQuests([id]); delete S2.quests[id]; delete S2.waypoint; forgetAsked(); t.frames(1); }
    }],
    ['ask changes no save', async (t) => {
      const { game, ui, D } = t;
      load(t, await fixture('act1-bloomed'));
      const S = game.S;
      S.errands = { ...S.errands, clover: 1 };
      game.syncErrands();
      t.frames(1);
      forgetAsked();
      try {
        D.press('journal', 0); t.frames(2);
        game.autosaveT = 999;
        const S0 = JSON.stringify(S), rows = read(ui).rows.filter((x) => x.sec !== 'Done');
        t.ok(rows.length >= 1, 'a quest to ask about', rows);
        D.clearEvents();
        for (const row of rows) {
          J(ui).select(row.i); t.frames(1);
          for (let k = 0; k < 3; k++) {
            ui.markersDirty = false;
            ui.journalEl.querySelector('.jdbody [data-a="ask"]').click();
            t.eq(ui.markersDirty, false, row.title + ': asking leaves the HUD markers alone');
            t.frames(1);
          }
          t.ok(!!ui.journalEl.querySelector('.jdbody .jask .janswer'), row.title + ': the answer shows');
        }
        J(ui).select(read(ui).rows.find((x) => x.sec === 'Done').i); t.frames(1);
        t.ok(!ui.journalEl.querySelector('.jdbody [data-a="ask"]'), 'the done row\'s detail has no Ask the Tree');
        t.eq(JSON.stringify(S), S0, 'the save is deep-equal before and after');
        t.eq(t.events('save').length, 0, 'no save written');
        J(ui).select(rows[0].i); t.frames(1);
        await t.wait(380); await t.nextFrame(); t.settle();
        const au = audit();
        t.eq(au.count, 0, 'hud.audit() is clean with the leaf card open', au);
        // a new session (a load replaces the save object) starts with every hint unrevealed, without a page reload
        ui.closeMenu(true); t.frames(1);
        load(t, await fixture('act1-bloomed'));
        t.ok(game.S !== S, 'the load made a new save object');
        game.S.errands = { ...game.S.errands, clover: 1 };
        game.syncErrands(); t.frames(1);
        D.press('journal', 0); t.frames(2);
        J(ui).select(read(ui).rows.find((x) => x.title === 'Rainbow shells').i); t.frames(1);
        t.ok(!ui.journalEl.querySelector('.jdbody .jask') && read(ui).btns.includes('Ask the Tree'), 'after a load: no card, Ask the Tree', read(ui).btns);
      } finally { if (ui.menu) ui.closeMenu(true); forgetAsked(); t.frames(1); }
    }],
    ['bestiary counts a poof', async (t) => {
      const { game, ui, D } = t;
      load(t, await fixture('act1-fresh'));
      const S = game.S;
      S.bestiary = {};
      try {
        let r = openBest(t, 'slime');
        t.eq(r.count, '0 of 9', 'nothing poofed yet: the counter');
        t.eq(r.secs.join('|'), 'Creatures|Guardians', 'two sections');
        t.eq(r.rows.map((x) => x.key).join(), 'slime,mushroom,bat,bee,crab,snowpuff,woods,peaks,shores', 'six creatures, then three guardians', r.rows);
        t.ok(r.rows.every((x) => x.title === '???' && x.dim), 'every entry is ??? until seen', r.rows);
        t.ok(r.title === '???' && r.unseen && !r.hoot && !r.crayon && !r.counts, 'an unseen entry: the card as a silhouette and ??? only', r);
        const art = ui.journalEl.querySelector('.jbcard .jbart'), f = art && getComputedStyle(art).filter;
        t.ok(/brightness\(0\)/.test(f) && /opacity\(0\.25\)/.test(f), 'the silhouette filter', f);
        t.ok(!ui.journalEl.querySelector('.jbcard .jbimg'), 'unseen: omits the opaque painting so the sprite silhouettes');
        const ufb = ui.journalEl.querySelector('.jbcard .jbfb');
        t.eq(ufb && getComputedStyle(ufb).backgroundColor, 'rgba(0, 0, 0, 0)', 'unseen: transparent disc behind the sprite silhouette');
        t.eq(r.margin, 'Nobody here is scary. I checked under the beds.', 'Hoot\'s margin note');
        ui.closeMenu(true); t.frames(1);
        // the 6 m approach marks it seen (checked every 0.5 s)
        t.clearEnemies(); t.resetPlayer();
        D.spawn('slime', 3, 0, { face: true }); const e = D.last; D.freezeAI(true);
        t.frames(40);
        t.eq(JSON.stringify(S.bestiary), JSON.stringify({ slime: 0 }), 'a slime 3 m away is seen (0 poofs)', S.bestiary);
        r = openBest(t, 'slime');
        t.ok(r.title === 'Jelly Slime' && !r.unseen && r.hoot === 'The Jelly Slime is a pudding that escaped. Note: do not eat.', 'seen: the name and Hoot\'s note', r);
        t.eq(r.lands.join(), 'Starseed Isle', 'its land chip');
        t.ok(!r.crayon && r.counts === 'Seen', 'no crayon and no poof count before the first poof', r);
        ui.closeMenu(true); t.frames(1);
        // poof it: one EV.KILL
        D.freezeAI(false);
        e.hp = 0; game.killEnemy(e); t.frames(2);
        t.eq(S.bestiary.slime, 1, 'one poof counted');
        r = openBest(t, 'slime');
        t.eq(r.counts, 'Seen · Poofed × 1', 'Poofed × 1');
        t.eq(r.crayon, 'It crouches before it hops. Step aside!', 'Clover\'s crayon after the first poof');
        const cr = getComputedStyle(ui.journalEl.querySelector('.jdbody .crayon'));
        t.ok(cr.color === 'rgb(194, 86, 63)' && cr.fontWeight === '600' && /Fredoka/.test(cr.fontFamily) && cr.transform !== 'none', 'the crayon style', [cr.color, cr.fontWeight, cr.fontFamily, cr.transform]);
        t.eq(r.count, '1 of 9', 'the counter');
        t.eq(r.rows.find((x) => x.key === 'slime').title, 'Jelly Slime', 'the row shows its name');
        // the painted card, or (?noassets) the cream disc
        const card = ui.journalEl.querySelector('.jdbody .jbcard'), img = card.querySelector('.jbimg');
        if (Assets.url('ui', 'card_slime')) {
          for (let i = 0; i < 60 && img && !img.complete; i++) await t.wait(50);
          t.ok(img && img.naturalWidth === 384 && /card_slime\.webp/.test(img.src), 'the painted card', img && [img.src, img.naturalWidth]);
        } else {
          const fb = card.querySelector('.jbfb'), cs = getComputedStyle(fb);
          t.ok(!img && card.classList.contains('fb') && cs.backgroundColor === 'rgb(244, 233, 196)' && cs.borderTopLeftRadius === '50%', 'no art: the cream disc', [cs.backgroundColor, cs.borderTopLeftRadius]);
        }
        const cs = getComputedStyle(card);
        t.ok(cs.borderTopWidth === '3px' && cs.borderTopColor === 'rgb(90, 62, 43)' && cs.backgroundColor === 'rgb(253, 246, 227)', 'the frame: cream mat, 3 px #5a3e2b border', [cs.borderTopWidth, cs.borderTopColor, cs.backgroundColor]);
        if (innerWidth > 640) t.eq(card.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), 256, 'the card at 256 px');
        ui.closeMenu(true); t.frames(1);
      } finally { if (ui.menu) ui.closeMenu(true); D.freezeAI(false); t.clearEnemies(); S.bestiary = {}; t.frames(1); }
    }],
    ['a guardian counts as calmed', async (t) => {
      const { game, ui, D } = t;
      load(t, await fixture('act1-1seed'));
      const S = game.S;
      t.eq(JSON.stringify(S.bestiary), '{}', 'act1-1seed: nothing in the Bestiary yet');
      try {
        t.ok(D.killBoss('peaks'), 'Frostbun beaten through his fight (the intro, the win, the handover)');
        t.eq(S.bestiary.peaks, 1, 'calmed once (seen at the intro)', S.bestiary);
        const r = openBest(t, 'peaks');
        t.ok(r.title === 'Frostbun' && r.counts === 'Seen · Calmed × 1', 'Calmed × 1', r);
        t.eq(r.hoot, 'Frostbun. Largest bun on record. Do not attempt to measure.', 'Hoot\'s note');
        t.eq(r.crayon, 'Run out of the circle when the whistle starts.', 'Clover\'s crayon after the first calm');
        t.eq(r.card, 'card_boss_frost', 'his card');
        t.eq(r.count, '1 of 9', 'the counter');
        t.eq(r.rows.find((x) => x.key === 'woods').title, '???', 'Grumble Shroom, beaten before the Bestiary, waits to be met again');
      } finally { if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],
    ['closing: no menu, the world runs again, and the closing press never swings', async (t) => {
      const { game, ui, D } = t;
      load(t, await fixture('act1-fresh'));
      D.press('journal', 0); t.frames(2);
      t.eq(ui.menu, 'journal', 'open');
      D.clearEvents();
      D.press('journal', 0); t.frames(1);
      t.eq(ui.menu, null, 'the journal key closed it');
      t.ok(!game.clock.hold && game.playing, 'the world runs again', { hold: game.clock.hold, playing: game.playing });
      t.ok(performance.now() - game.modalClosedAt < 120, 'modalClosedAt was stamped');
      D.press('attack', 0); t.frames(3);
      t.eq(t.events(EV.SWING).length, 0, 'a press right after closing does not swing');
      t.eq(ui.menu, null, 'and the journal key press did not open it again');
    }],
  ], { desc: 'Hoot\'s Field Notes (S-037a): open and close paths on every device, the Quests tab, Track and Show on map, the HUD audit', prepare: { view: 'fp', pose: 'spawn', god: true } });
}
