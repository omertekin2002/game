// Hoot's Field Notes in-page suites (S-037a; registered by js/debug/tests.js; only loaded with ?debug=1). CI runs `journal`
// once on desktop, and `journal-layout` (heavy, so run('all') leaves it out) on desktop with art and once on a phone
// with no art (INPAGE_VIEWPORT=390x844 with INPAGE_QUERY='noassets=all').
//   journal  L opens it on Quests and lists Act I with its step (and the talk step on a new game); pause choice 4 opens it
//            and Esc, the journal key and Back return to the pause menu; on a pad the map card's {tabNext} opens it and
//            {tabPrev} on its first tab goes back to the map; {tabNext} moves Quests to Items; Track on Clover's errand sets
//            track = 301 and the objective line follows it; Show on map drops the map marker on a step's target; the Items
//            tab selects a tool and equips it (S-037b); the Lore tab lists the keepsakes found, the myth instalments heard
//            and the three handovers, and Watch again replays each with the save deep-equal (S-038a); Ask the Tree drops the
//            leaf card with a nudge, then the answer, and changes no save and no HUD marker (S-038b); the Bestiary counts
//            sightings and poofs (S-046); a page too long for the book with no button on it is scrolled by left and right, Hoot's note
//            after its text (S-074); closing leaves no menu, the world running, and the closing press never swings.
//   journal-layout  what depends on the viewport or the art: the tab icons from icons_journal (or the glyphs), the HUD audit
//            with the journal open (the card's size, the list over the detail on a phone, the tab strip beside the title), every
//            page of the Completion tab whole, whatever is chosen (S-074; run on a sideways phone too, 667x375), the Bestiary's words beside its card, the sign that a page
//            goes on and its whole lines, Completion on the land Pip is in, that sign clear of the key hints, clicks on what is left out,
//            pictures inside their boxes (the playtest of M12; these at 320x568 and 1920x1080 too),
//            touch: Notes among the top buttons with the audit clean, the letter frame's 4.5:1 contrast and the audit with a
//            keepsake open, and the bestiary's painted card (or the cream disc); the map card's title clear of its ✕ (S-075b);
//            the letter card (S-075a, letters.js).
import { Assets } from '../../assets.js';
import { EV } from '../../events.js';
import { audit, frameContrast } from '../../hud/hud.js';
import { sheetReady } from '../../hud/icons.js';
import { fmtKeys } from '../../hud/keys.js';
import { forgetAsked } from '../../hud/journal.js';
import { addQuests, removeQuests, start as startQuest } from '../../quests.js';
import { SECRETS } from '../../data.js';
import { REALMS } from '../../realms/index.js';
import { STATS } from '../../realms/stats.js';
import { entries as bestiary } from '../../bestiary.js';
import { letterLayoutTests } from './letters.js';
import { HOME_PORTALS } from '../../content/portals.js';
import { t as text } from '../../text/index.js';

/** a save fixture by name (fetched from the served repo) → a fresh copy */
async function fixture(name) {
  return (await fetch(new URL(`../../../tests/fixtures/saves/${name}.json`, import.meta.url))).json();
}
/** act1-bloomed with I.6 and chapter 7 behind it (S-066): every main quest done, none active */
async function quiet() {
  const f = await fixture('act1-bloomed');
  return { ...f, flags: { ...f.flags, bloomDusk: true, nellHome: true, wennaAwake: true, ch7: true, ch8: true }, quests: { 'mq-ch7': 'done', 'mq-ch8': 'done' } };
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
/** page el (the list or the detail) as it is seen at rest → { foot, head: where it is cut (its mask), more: is there something under the foot, sign: is the
 *  chip that says so up, cut: what is cut in two at either end, seen(e): is all of e to be seen } */
function pageOf(ui, el) {
  const r = el.getBoundingClientRect(), k = r.height / el.offsetHeight, px = (v) => parseFloat(el.style.getPropertyValue(v)) || 0, masked = /gradient/.test(getComputedStyle(el).maskImage), R = document.createRange(), rects = [];
  const foot = r.bottom - (masked ? px('--dn') * k : 0), head = r.top + (masked ? px('--up') * k : 0), w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) if (n.data.trim() && n.parentNode.offsetWidth) { R.selectNodeContents(n); for (const q of R.getClientRects()) if (q.width > 1) rects.push([n.data.trim().slice(0, 24), q]); }
  for (const e of el.querySelectorAll('.jrow, .jslot, .jsec, button.btn')) rects.push([e.className, e.getBoundingClientRect()]);
  const chip = ui.journalEl.querySelector(`.jmore[data-for="${el.classList.contains('jlist') ? 'jlist' : 'jdbody'}"]`);
  return {
    foot, head, more: rects.some(([, q]) => q.bottom > r.bottom + 2 * k), sign: !!chip && chip.classList.contains('on') && getComputedStyle(chip).pointerEvents === 'auto', chip,
    cut: rects.filter(([, q]) => (q.top < foot - 2 * k && q.bottom > foot + 2 * k) || (q.top < head - 2 * k && q.bottom > head + 2 * k)).map(([n, q]) => [n, Math.round(q.top), Math.round(q.bottom), Math.round(head), Math.round(foot)]),
    seen: (e) => { const q = e.getBoundingClientRect(); return q.height > 0 && q.top >= head - 1 && q.bottom <= foot + 1 && q.left >= r.left - 1 && q.right <= r.right + 1; },
  };
}
/** until page el lies still and its ends are settled (journal.js cue): the scroll event comes with the next frame drawn, whenever that is */
async function rest(t, el) {
  for (let i = 0; i < 1000 && (el.classList.contains('moving') || el.at !== el.scrollTop); i++) await t.wait(10);
  t.ok(!el.classList.contains('moving') && el.at === el.scrollTop, 'the page comes to rest', [el.className, el.at, el.scrollTop]);
}
/** press and let go button i of a pad (14, 15: the D-pad's left and right) */
function dpad(t, i) {
  const own = Object.hasOwn(navigator, 'getGamepads'), old = navigator.getGamepads, set = (on) => { navigator.getGamepads = () => [{ connected: true, id: 'test pad', index: 0, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, k) => ({ pressed: on && k === i, touched: false, value: on && k === i ? 1 : 0 })) }]; };
  try { set(true); t.frames(1); set(false); t.frames(1); } finally { if (own) navigator.getGamepads = old; else delete navigator.getGamepads; t.input.padPrev = []; }
}
/** a save with something on every page of the notes: every creature met and poofed, the Lamp Thief, the tool, the chart, a Lamp Log, the myth */
async function full(t) {
  load(t, { ...(await fixture('ch8-start')), realm: { id: 'home', spawn: null }, px: null, pz: null });
  const S = t.game.S;
  Object.assign(S.items, { lantern: 1, chart: 1, 'log:1': 1 }); Object.assign(S.flags, { thiefSeen: true, 'inst:1': true, 'inst:2': true, 'inst:3': true });
  for (const k of ['sizzle_beetle', 'coco_clonk', 'under_roots:rollo', ...bestiary(S).map((e) => e.key)]) S.bestiary[k] = 2;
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
      t.eq(r.tabs.join(), 'quests*,items,bestiary,lore,completion', 'Quests (on), then Items, Bestiary (its ??? entries), Lore (its keepsake slots) and Completion');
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
      load(t, await quiet());   // (an active main quest's line comes before the tracked one's)
      const S = game.S;
      S.errands = { ...S.errands, clover: 1 };
      game.syncErrands();
      t.frames(1);
      t.eq(objLine(t), 'To be continued ✿', 'nothing tracked: today\'s line');   // (chapter 8 done, the three isles behind fog: S-091)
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
      t.eq(objLine(t), 'To be continued ✿', 'untracked: today\'s line again');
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
    ['{tabNext} on the Quests tab opens Items', async (t) => {
      const { ui, D } = t;
      load(t, await fixture('act1-fresh'));
      D.press('journal', 0); t.frames(2);
      D.press('view', 0); t.frames(2);              // {tabNext}
      t.eq(J(ui).tab, 'items', '{tabNext} moves to Items');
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
    ['lore lists keepsakes found', async (t) => {
      const { game, ui } = t;
      load(t, await fixture('act1-fresh'));
      const S = game.S;
      S.secrets = { acorn: true, bottle: true };
      try {
        openLore(t);
        let r = readLore(ui);
        t.eq(r.secs.join('|'), 'Keepsakes|Bottles', 'act1-fresh: no myth heard, no scene seen, only the keepsakes and the bottles');
        t.eq(JSON.stringify(r.rows.filter((x) => x.sec === 'Keepsakes').map((x) => x.title)), JSON.stringify(['Glowing acorn', 'Keepsake 2 · ???', 'Message in a bottle', 'Keepsake 4 · ???']), 'found ones by their shipped name, the others by slot', r.rows);
        t.eq(r.margin, 'History is just yesterday with better handwriting.', 'Hoot\'s margin note');
        for (const [i, s] of [[0, SECRETS[0]], [2, SECRETS[2]]]) {
          J(ui).select(i); t.frames(1);
          r = readLore(ui);
          t.eq(r.title, s.name, s.id + ': its name');
          t.eq(JSON.stringify(r.letter), JSON.stringify(s.lines), s.id + ': its shipped lines, word for word', r.letter);
          t.eq(r.landmark, { woods: 'Grumble\'s Crown', shores: 'Pinch\'s Lighthouse' }[s.landmark], s.id + ': the landmark under them');
        }
        J(ui).select(1); t.frames(1);
        r = readLore(ui);
        t.ok(r.title === 'Keepsake 2 · ???' && r.letter === null, 'an unfound keepsake shows its slot and nothing else', r);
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
        t.eq(r.secs.join('|'), 'The Myth|Keepsakes|Bottles', 'The Myth first, then the keepsakes and the bottles');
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
        t.eq(read(ui).btns[1], 'Ask again', 'the button reads Ask again');
        { const body = ui.journalEl.querySelector('.jdbody').getBoundingClientRect(), c = card().getBoundingClientRect();
          t.ok(c.top < body.bottom - 20 && c.bottom <= body.bottom + 1, 'the card is scrolled into the detail pane\'s view', [body.top, body.bottom, c.top, c.bottom]); }
        t.eq(J(ui).btns[J(ui).f], askBtn(), 'the focus stays on it');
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
      load(t, await quiet());
      const S = game.S;
      S.errands = { ...S.errands, clover: 1 };
      game.syncErrands();
      t.frames(1);
      forgetAsked();
      try {
        D.press('journal', 0); t.frames(2);
        game.autosaveT = 999;
        const S0 = JSON.stringify(S), row = read(ui).rows.find((x) => x.sec !== 'Done' && x.title !== 'Chapter 8');   // (that one only says what is to come: S-068b)
        t.ok(!!row, 'a quest to ask about');
        D.clearEvents();
        J(ui).select(row.i); t.frames(1);
        for (let k = 0; k < 2; k++) {                 // the nudge, then the answer
          ui.markersDirty = false;
          ui.journalEl.querySelector('.jdbody [data-a="ask"]').click();
          t.eq(ui.markersDirty, false, row.title + ': asking leaves the HUD markers alone');
          t.frames(1);
        }
        t.ok(!!ui.journalEl.querySelector('.jdbody .jask .janswer'), row.title + ': the answer shows');
        J(ui).select(read(ui).rows.find((x) => x.sec === 'Done').i); t.frames(1);
        t.ok(!ui.journalEl.querySelector('.jdbody [data-a="ask"]'), 'the done row\'s detail has no Ask the Tree');
        t.eq(JSON.stringify(S), S0, 'the save is deep-equal before and after');
        t.eq(t.events('save').length, 0, 'no save written');
        J(ui).select(row.i); t.frames(1);
        await t.nextFrame(); t.settle();
        const au = audit();
        t.eq(au.count, 0, 'hud.audit() is clean with the leaf card open', au);
        // a new session (a load replaces the save object) starts with every hint unrevealed, without a page reload
        ui.closeMenu(true); t.frames(1);
        load(t, await quiet());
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
        t.ok(!ui.journalEl.querySelector('.jbcard .jbimg'), 'unseen: omits the opaque painting so the sprite silhouettes');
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
        t.eq(r.count, '1 of 9', 'the counter');
        t.eq(r.rows.find((x) => x.key === 'slime').title, 'Jelly Slime', 'the row shows its name');
        ui.closeMenu(true); t.frames(1);
      } finally { if (ui.menu) ui.closeMenu(true); D.freezeAI(false); t.clearEnemies(); S.bestiary = {}; t.frames(1); }
    }],
    ['the Dimling (S-058): no page before it is seen or Wenna is awake; its texts and card after', async (t) => {
      const { game, ui, D } = t;
      load(t, await fixture('act1-fresh'));
      const S = game.S, keys = (r) => r.rows.map((x) => x.key), awake = S.flags.wennaAwake;
      S.bestiary = {};
      try {
        let r = openBest(t, 'slime');
        t.ok(!keys(r).includes('dimling') && !keys(r).includes('under_roots:rollo') && r.count === '0 of 9', 'in Act I the book does not hint at it, nor at Sir Rollo', r.count);
        ui.closeMenu(true); t.frames(1);
        S.flags.wennaAwake = 1;
        r = openBest(t, 'dimling');
        t.ok(keys(r)[6] === 'dimling' && r.count === '0 of 11' && r.title === '???' && r.unseen, 'once Wenna is awake: ???, after the six', r);
        t.ok(keys(r).at(-1) === 'under_roots:rollo' && !/Rollo/.test(ui.journalEl.textContent), 'and one more guardian, unnamed (S-061a)', keys(r));
        ui.closeMenu(true); t.frames(1);
        delete S.flags.wennaAwake;
        // met before that all the same
        t.clearEnemies(); t.resetPlayer();
        D.spawn('dimling', 3, 0, { face: true }); const e = D.last; D.freezeAI(true);
        t.frames(40);
        t.eq(S.bestiary.dimling, 0, 'one 3 m away is seen');
        r = openBest(t, 'dimling');
        t.ok(r.title === 'Dimling' && r.hoot === 'Dimlings are made of the dark, and they are afraid of the dark. I have not worked out how.' && !r.crayon && r.counts === 'Seen', 'seen: its page, Hoot\'s note, no crayon yet', r);
        t.eq(r.card, 'card_dimling', 'its card');
        ui.closeMenu(true); t.frames(1);
        D.freezeAI(false); e.hp = 0; e.alive = false; t.frames(2);
        r = openBest(t, 'dimling');
        t.ok(r.crayon === 'Hold up the Lantern. Then you can bonk them.' && r.counts === 'Seen · Poofed × 1' && r.count === '1 of 10', 'poofed: Clover\'s crayon and the count', r);
        t.ok(!/ghost|spirit/i.test(ui.journalEl.textContent), 'and nobody calls it a ghost');
      } finally { if (ui.menu) ui.closeMenu(true); D.freezeAI(false); t.clearEnemies(); S.bestiary = {}; if (awake) S.flags.wennaAwake = awake; else delete S.flags.wennaAwake; t.frames(1); }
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
    ['a page too long for the book: Hoot\'s note follows its text, and with nothing to press left and right scroll it (S-074)', async (t) => {
      const { game, ui, D } = t;
      load(t, await fixture('act1-fresh'));
      const S = game.S, j = J(ui), C = j.card, note = () => (j.marginEl.parentNode === j.detEl ? 'after the text' : 'at the foot'), foot = () => j.footEl.textContent;
      S.bestiary = { slime: 1 };
      try {
        C.style.maxHeight = 'none'; C.style.height = '1000px';
        openBest(t, 'slime'); j.fitTabs();
        t.ok(note() === 'at the foot' && !j.long && /buttons/.test(foot()), 'a tall book: the page fits over the note', [note(), foot()]);
        D.press('right', 0); t.frames(1);
        t.eq(j.detEl.scrollTop, 0, 'and right does nothing');
        C.style.height = '380px'; j.fitTabs();
        const last = () => j.detEl.getBoundingClientRect().bottom - j.marginEl.getBoundingClientRect().bottom;
        t.ok(note() === 'after the text' && last() < -20, 'a short one: the note is under the text, out of sight', last());
        t.ok(/scroll/.test(foot()) && !/buttons/.test(foot()), 'and the hints say how to get there', foot());
        for (let i = 0; i < 12; i++) { D.press('right', 0); t.frames(1); }
        t.ok(last() >= -1, 'right, to its end', last());
        for (let i = 0; i < 12; i++) { D.press('left', 0); t.frames(1); }
        t.eq(j.detEl.scrollTop, 0, 'left, back to the top');
        D.press('right', 0); t.frames(1); D.press('down', 0); t.frames(1);
        t.eq(j.detEl.scrollTop, 0, 'the next row starts at its top');
        j.setTab('quests'); t.frames(1);
        t.ok(/buttons/.test(foot()), 'a page with buttons: left and right are theirs', foot());
        D.press('right', 0); t.frames(1);
        t.ok(j.f === 0 && pageOf(ui, j.detEl).seen(j.btns[0]), 'right goes to the first, which is brought up whole', [j.f, j.detEl.scrollTop]);
      } finally { C.style.height = C.style.maxHeight = ''; if (ui.menu) ui.closeMenu(true); S.bestiary = {}; t.frames(1); }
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
  ], { desc: 'Hoot\'s Field Notes (S-037a): open and close paths on every device, the Quests tab, Track and Show on map, the Items tab routing', prepare: { view: 'fp', pose: 'spawn', god: true } });

  suite('journal-layout', [
    ['tab icons from icons_journal (glyphs without it); the painted cover class follows the art', async (t) => {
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
      t.eq(tabs.map((x) => x.t + ':' + x.glyph).join(), 'quests:✎,items:▣,bestiary:♞,lore:❦,completion:✿', 'each tab has its icon box with its fallback glyph', tabs);
      if (icons) t.ok(tabs.every((x) => x.img && !x.shown && /icons_journal\.webp/.test(x.bg)), 'the icons_journal cells show; the glyphs hide', tabs);
      else t.ok(tabs.every((x) => !x.img && x.shown), 'without the sheet the glyphs show', tabs);
      if (innerWidth > 640) t.eq(ui.journalEl.querySelector('.card').classList.contains('jcover'), !!cover, 'the painted cover class follows the art');
      ui.closeMenu(true); t.frames(1);
    }],
    ['the tab strip is fitted again when the painted cover arrives under an open card (S-074)', async (t) => {
      const { ui, D } = t, j = J(ui), C = j.card, tight = () => j.tabsEl.classList.contains('jtight');
      load(t, await fixture('act1-fresh'));
      if (!art('ui_journal_cover') || innerWidth <= 640) { t.ok(j.cover === 'none' || innerWidth <= 640, 'no painted pages to fit here'); return; }
      const ready = async () => { for (let i = 0; i < 100 && j.cover === 'loading'; i++) await t.wait(50); };
      try {
        D.press('journal', 0); t.frames(2); await ready();
        // a card whose tabs fit on the plain page and not inside the painted one, whose margins are wider
        let w = 0;
        for (let x = 600; x < 1250 && !w; x += 10) {
          C.style.width = x + 'px';
          C.classList.remove('jcover'); j.fitTabs(); const plain = tight();
          C.classList.add('jcover'); j.fitTabs(); if (!plain && tight()) w = x;
        }
        t.ok(w > 0, 'there is such a width', w);
        C.style.width = w + 'px'; C.classList.remove('jcover'); j.fitTabs();
        t.ok(!tight(), 'before the painting: every tab has its name');
        j.cover = 'idle'; j.loadCover(); await ready();
        t.ok(C.classList.contains('jcover') && tight(), 'with it: only the open one');
        const h2 = C.querySelector('h2').getBoundingClientRect(), tb = j.tabsEl.getBoundingClientRect();
        t.ok(tb.left >= h2.right && tb.top < h2.bottom, 'and the strip is still beside the title', [h2.right, h2.bottom, tb.left, tb.top]);
      } finally { C.style.width = ''; ui.closeMenu(true); t.frames(1); }
    }],
    ['hud.audit() is clean with the journal open (this viewport); the card keeps its size', async (t) => {
      const { ui, D } = t;
      load(t, await fixture('act1-3carried'));
      const out = [];
      const A = async (name) => { await t.nextFrame(); t.settle(); const a = audit(); out.push([name, a.count, a.list]); };
      D.press('journal', 0); t.frames(2); await A('journal-play');
      J(ui).setTab('items'); t.frames(1); await A('journal-items');
      J(ui).setTab('bestiary'); t.frames(1); await A('journal-bestiary');
      J(ui).setTab('completion'); t.frames(1); await A('journal-completion');
      J(ui).setTab('quests'); t.frames(1);
      const r = ui.journalEl.querySelector('.card').getBoundingClientRect(), W = innerWidth, H = innerHeight;
      t.note('card', [Math.round(r.width), Math.round(r.height), W, H, ui.u]);
      if (W <= 640) t.ok(Math.abs(r.width - W) <= 1 && Math.abs(r.height - H) <= 1, 'a phone: the card fills the screen', [r.width, r.height, W, H]);
      else t.ok(Math.abs(r.width - Math.min(1000 * ui.u, W - 24)) <= 2, 'the card is 1000 u wide (1120 px at 1080p)', [r.width, ui.u]);
      const L = ui.journalEl.querySelector('.jlist').getBoundingClientRect(), Dt = ui.journalEl.querySelector('.jdetail').getBoundingClientRect();
      if (W <= 640) t.ok(L.bottom <= Dt.top + 1 && L.height <= H * 0.4 + 1, 'the list sits over the detail, at most 40 % high', [L.top, L.bottom, Dt.top, H]);
      else t.ok(L.right <= Dt.left + 1, 'the list page left of the detail page', [L.right, Dt.left]);
      // S-046, S-074: the tabs sit beside the title (a wrapped strip steals the detail page's height), on an upright phone under it;
      // whichever is open, the strip stays on the card, and the open tab has its name. The narrowest upright phone too
      const strip = ui.journalEl.querySelector('.jtabs'), C = ui.journalEl.querySelector('.card');
      try {
        for (const width of W <= 640 && H > W ? ['', '320px'] : ['']) {
          C.style.width = width; J(ui).fitTabs();
          const head = strip.parentNode.getBoundingClientRect();
          for (const { id } of J(ui).tabs) {
            J(ui).setTab(id); t.frames(1);
            const d = id + (width && ' at ' + width), h2 = ui.journalEl.querySelector('.jhead h2').getBoundingClientRect(), tb = strip.getBoundingClientRect(), on = strip.querySelector('.jtab.on > span:not(.ico)');
            if (W > 640 || W > H) t.ok(tb.left >= h2.right && tb.top < h2.bottom, d + ': the tab strip shares the title\'s line', [h2.right, h2.bottom, tb.left, tb.top]);
            t.ok(tb.left >= head.left - 0.5 && tb.right <= head.right + 0.5, d + ': the strip is on the card', [head.left, head.right, tb.left, tb.right]);
            t.ok(on && on.offsetWidth > 20 && on.getBoundingClientRect().right < tb.right, d + ': the open tab shows its name', on && on.offsetWidth);
          }
        }
      } finally { C.style.width = ''; J(ui).fitTabs(); }
      J(ui).setTab('quests'); t.frames(1);
      ui.closeMenu(true); t.frames(1);
      ui.openPause(); ui.onPauseChoice(4); t.frames(1); await A('journal-pause');
      ui.closeMenu(true); t.frames(1);
      const total = out.reduce((s, x) => s + x[1], 0);
      if (total) t.note('list', out.filter((x) => x[1]));
      t.eq(total, 0, 'forbidden overlaps');
    }],
    ['the Completion pages: whatever is chosen, its text and what is to go stand whole on the page, and no name is cut (S-074)', async (t) => {
      const { game, ui } = t, j = J(ui), D = j.detEl, q = (e) => e.getBoundingClientRect(), cut = (e) => e.scrollWidth > e.clientWidth + 1;
      const low = (e) => { const R = document.createRange(); R.selectNodeContents(e); return Math.max(...[...R.getClientRects()].map((r) => r.bottom)); };
      /** every page of the save in play → what is wrong; `room`: each has to fit (else one that scrolls will do) */
      const look = (what, room = true) => {
        const out = [];
        if (ui.menu) ui.closeMenu(true);
        t.D.press('journal', 0); t.frames(2); j.setTab('completion');
        for (const h of j.listEl.querySelectorAll('.jcgroup[aria-expanded="false"]')) j.listEl.querySelector(`[data-g="${h.dataset.g}"]`).click();
        for (const e of j.listEl.querySelectorAll('.jtt')) if (cut(e) || q(e).right > q(e.closest('.jrow').querySelector('.jcn')).left + 0.5) out.push([what, 'the list', e.textContent]);
        for (let i = 0; i < j.rows.length; i++) {
          j.select(i);
          const r = j.rows[i], name = r.row ? r.row.k : r.group.id, text = [...D.querySelectorAll('.jdt, .jstat, .jstep, .jcleft li > span:not(.ico)')], over = Math.max(...text.map(low)) - q(D).bottom;
          if (text.length < 2 || !!r.row !== !!D.querySelector('.jstep') || (!r.row && !r.group.full) !== !!D.querySelector('.jcleft li')) out.push([what, name, 'is not all there']);
          if (over > 1 && (room || !j.long)) out.push([what, name, 'runs off the page', Math.round(over)]);
          for (const e of text) if (cut(e)) out.push([what, name, 'cut', e.textContent]);
          for (const e of D.querySelectorAll('.ico')) if (!q(e).width || (e.classList.contains('noimg') && !e.querySelector('.ifb').textContent)) out.push([what, name, 'no picture']);
        }
        return out;
      };
      const home = STATS.home, was = { ...home };
      try {
        load(t, await fixture('act1-fresh'));
        t.eq(JSON.stringify(look('a new game')), '[]', 'a new game, where every row has something to go');
        t.ok(j.rows.length > 12, 'all of it was looked at', j.rows.length);
        load(t, { ...(await fixture('v8-ch7')), realm: { id: 'home', spawn: null }, px: null, pz: null });
        (await import(new URL('../../../tests/lib/finished-save.js', import.meta.url).href)).finishSave(game.S);
        t.eq(JSON.stringify(look('all found')), '[]', 'a finished one, with a tick in every heading');
        t.ok(j.rows.every((r) => (r.row || r.group).full), 'it is finished');
        // the kinds of find that later steps bring: each row has its picture, its name and its text; a page may have to scroll
        load(t, await fixture('act1-fresh'));
        Object.assign(home, { acorns: ['home:a1'], hollows: ['hollow_home_1'], benches: ['bench:home:b1'], toolFinds: ['gate:home:test'], logs: ['home:14'], fish: ['fish:minnow'] });
        REALMS.dream_test = { id: 'dream_test', name: 'Test Dream', kind: 'dungeon', parent: 'home', hidden: false };
        addQuests([{ id: 'ss-99', n: 152, kind: 'side', title: 'qt.errand-ribbit.title', steps: [{ id: 'a', text: 'ui.comp.side' }] }]);
        t.eq(JSON.stringify(look('everything', false)), '[]', 'with a find of every kind');
        t.eq(['home', 'game'].map((id) => j.rows.filter((r) => r.row && r.group.id === id).length).join(), '10,11', 'every row there will be');
      } finally {
        for (const k of Object.keys(home)) if (!Object.hasOwn(was, k)) delete home[k];
        Object.assign(home, was); delete REALMS.dream_test; removeQuests(['ss-99']);
        if (ui.menu) ui.closeMenu(true); t.frames(1);
      }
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
        await t.nextFrame(); t.settle();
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
    ['lore: the letter frame passes the 4.5:1 contrast check, the audit is clean with a keepsake open, and a pale frame fails it', async (t) => {
      const { game, ui } = t;
      load(t, await fixture('act1-fresh'));
      const S = game.S;
      S.secrets = { acorn: true, bottle: true };
      try {
        openLore(t);
        J(ui).select(0); t.frames(1);
        await t.nextFrame(); t.settle();                // the card has scaled in (the audit sees only shown elements)
        const fc = frameContrast();
        t.ok(fc.length === 1 && fc[0][1] >= 4.5, 'the letter frame passes the 4.5:1 contrast check', fc);
        t.eq(audit().count, 0, 'hud.audit() is clean with a keepsake open', audit().list);
        ui.closeMenu(true); t.frames(1);
        // ui.say with frame: 'letter' wears it too, and the audit checks its contrast; a planted pale frame fails it
        ui.say(['A test letter.'], { frame: 'letter' }); t.frames(2);
        await t.nextFrame(); t.settle();                // the box has faded in
        t.ok(ui.dlgEl.classList.contains('frame-letter'), 'the dialogue box in the letter frame');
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
    ['bestiary: a poofed creature wears its painted card, or (?noassets) the cream disc', async (t) => {
      const { game, ui } = t;
      load(t, await fixture('act1-fresh'));
      const S = game.S;
      S.bestiary = { slime: 1, dimling: 1 };
      try {
        openBest(t, 'slime');
        const card = ui.journalEl.querySelector('.jdbody .jbcard'), img = card && card.querySelector('.jbimg');
        if (Assets.url('ui', 'card_slime')) {
          for (let i = 0; i < 60 && img && !img.complete; i++) await t.wait(50);
          t.ok(img && img.naturalWidth === 384 && /card_slime\.webp/.test(img.src), 'the painted card', img && [img.src, img.naturalWidth]);
        } else t.ok(!img && !!card && card.classList.contains('fb') && !!card.querySelector('.jbfb'), 'no art: the cream disc');
        // the Dimling has no sprite: its disc holds a drawing (S-058)
        ui.closeMenu(true); t.frames(1);
        openBest(t, 'dimling');
        const c2 = ui.journalEl.querySelector('.jdbody .jbcard'), i2 = c2 && c2.querySelector('.jbimg'), svg = c2 && c2.querySelector('.jbfb svg');
        t.ok(!!svg && svg.getBoundingClientRect().height > 60 && !c2.querySelector('.jbfb.noimg'), 'the Dimling: a drawn teardrop on the disc', svg && svg.getBoundingClientRect().height);
        if (Assets.url('ui', 'card_dimling')) {
          for (let i = 0; i < 60 && i2 && !i2.complete; i++) await t.wait(50);
          t.ok(i2 && i2.naturalWidth === 384 && /card_dimling\.webp/.test(i2.src), 'under its painted card', i2 && [i2.src, i2.naturalWidth]);
        } else t.ok(!i2, 'no art: the drawing alone');
        // Sir Rollo, a guardian without a sprite either (S-061a): his page
        ui.closeMenu(true); S.bestiary['under_roots:rollo'] = 1; t.frames(1);
        openBest(t, 'under_roots:rollo');
        const pg = ui.journalEl.querySelector('.jdbody'), i3 = pg.querySelector('.jbimg');
        t.ok(pg.querySelectorAll('.jbfb svg circle').length === 3 && ['Sir Rollo', 'Under the Roots', text('best.rollo.hoot'), text('best.rollo.clover'), text('ui.best.calmed', { n: 1 })].every((s) => pg.textContent.includes(s)), 'Sir Rollo: his land, both notes, calmed once', pg.textContent);
        if (Assets.url('ui', 'card_boss_rollo')) {
          for (let i = 0; i < 60 && i3 && !i3.complete; i++) await t.wait(50);
          t.ok(i3 && i3.naturalWidth === 384 && /card_boss_rollo\.webp/.test(i3.src), 'under his painted card', i3 && [i3.src, i3.naturalWidth]);
        } else t.ok(!i3, 'no art: the drawing alone');
      } finally { if (ui.menu) ui.closeMenu(true); S.bestiary = {}; t.frames(1); }
    }],
    ['the Bestiary: whoever is chosen, the card, the name, the counts and the start of Hoot\'s note are on the page at once (playtest of M12)', async (t) => {
      const { ui } = t, j = J(ui), D = j.detEl, bad = [], sizes = new Set();
      try {
        await full(t);
        openBest(t, 'slime'); await t.nextFrame(); t.settle(); j.fitTabs();
        t.ok(j.rows.length >= 14 && j.rows.every((r) => r.known) && j.rows.at(-1).kind === 'friend', 'every creature, guardian and friend there is', j.rows.map((r) => r.key));
        for (let i = 0; i < j.rows.length; i++) {
          j.select(i); t.frames(1);
          const P = pageOf(ui, D), key = j.rows[i].key, card = D.querySelector('.jbcard'), note = D.querySelector('.jhoot'), R = document.createRange();
          for (const q of ['.jbcard', '.jdt', '.jblands', ...(j.rows[i].kind === 'friend' ? [] : ['.jbcounts'])]) if (!P.seen(D.querySelector(q))) bad.push([key, q]);
          R.selectNodeContents(note); const line = R.getClientRects()[0];
          if (!line || line.bottom > P.foot + 1) bad.push([key, 'not a line of the note']);
          if (D.scrollWidth > D.clientWidth + 1 && !D.querySelector('.crayon')) bad.push([key, 'wider than the page']);
          sizes.add(card.offsetWidth);
        }
        t.eq(JSON.stringify(bad), '[]', 'nothing of it is under the fold');
        const c = [...sizes]; t.note('card', c);
        t.ok(c.length === 1 && c[0] >= 72 && c[0] <= 256, 'the card is no thumbnail', c);
      } finally { if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],
    ['a page that goes on says so, on every tab, and at rest no line of it is cut in two; the chip turns the page (playtest of M12)', async (t) => {
      const { ui } = t, j = J(ui), bad = [], signs = { jlist: 0, jdbody: 0 }, A = [];
      const look = (what) => { for (const el of [j.listEl, j.detEl]) { const P = pageOf(ui, el), n = el.classList[0]; if (P.more !== P.sign) bad.push([what, n, P.more ? 'goes on and does not say so' : 'says it goes on']); if (P.cut.length) bad.push([what, n, 'cut', P.cut]); if (P.sign) signs[n]++; } };
      try {
        await full(t);
        t.D.press('journal', 0); t.frames(2); await t.nextFrame(); t.settle(); j.fitTabs();
        for (const { id } of j.tabs) {
          j.setTab(id); t.frames(1); look(id);
          for (let i = 0; i < j.rows.length; i++) { t.D.press('down', 0); t.frames(1); look(`${id} ${j.sel}`); if (j.sel && !pageOf(ui, j.listEl).seen(j.listEl.querySelector('.jrow.sel'))) bad.push([id, j.sel, 'the row chosen is not whole']); }
          t.eq(j.sel, id === 'completion' ? j.sel : 0, id + ': round to the first');
        }
        t.eq(JSON.stringify(bad.slice(0, 6)), '[]', 'every page, whatever is chosen');
        t.ok(signs.jlist > 5, 'some of the lists do go on here', signs); if (innerHeight < 800) t.ok(signs.jdbody > 0, 'and some of the pages', signs);
        // a finger or the wheel leaves a list anywhere; it settles once it rests
        j.setTab('bestiary'); t.frames(1);
        const L = j.listEl, max = L.scrollHeight - L.clientHeight; t.ok(max > 60, 'a list to scroll', max);
        for (const y of [7, 19, 33, 51, max - 9]) { L.scrollTop = y; await rest(t, L); look('left at ' + y); A.push(L.scrollTop); }
        // the chip, page by page, to the end
        L.scrollTop = 0; await rest(t, L);
        const rows = [...L.querySelectorAll('.jrow')], met = new Set(); let turns = 0;
        for (; turns < 30; turns++) {
          const P = pageOf(ui, L), q = P.chip.getBoundingClientRect(); for (const e of rows) if (P.seen(e)) met.add(e);
          if (!P.sign) break;
          t.ok(document.elementFromPoint((q.left + q.right) / 2, (q.top + q.bottom) / 2) === P.chip, 'nothing lies over the chip');
          const at = L.scrollTop, end = new Promise((r) => L.addEventListener('scrollend', r, { once: true })); P.chip.click();
          await Promise.race([end, t.wait(10000)]); await rest(t, L); look('turned ' + turns);
          if (L.scrollTop <= at) { bad.push(['the chip does not turn the page', at]); break; }
        }
        t.ok(turns >= 1 && met.size === rows.length, 'by the chip alone every row comes by', [turns, met.size, rows.length]);
        t.eq(JSON.stringify(bad.slice(0, 6)), '[]', 'wherever it is left', A);
        t.eq(audit().count, 0, 'hud.audit()');
      } finally { if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],
    ['a page with buttons that goes on: right goes down it from the last button, left comes back; a tool\'s name is whole on its tile (playtest of M12)', async (t) => {
      const { ui, D, input } = t, j = J(ui), d = j.detEl;
      try {
        await full(t); forgetAsked();
        D.press('journal', 0); t.frames(2); await t.nextFrame(); t.settle(); j.fitTabs();
        if (innerWidth > 640) { j.card.style.maxHeight = 'none'; j.card.style.height = '420px'; } j.fitTabs();
        const n = j.btns.length, end = () => d.scrollHeight - d.clientHeight - d.scrollTop, last = () => j.btns[n - 1];
        for (const dev of ['keyboard', 'pad']) {
          input.setDevice(dev); const press = (x) => { if (dev === 'pad') dpad(t, x > 0 ? 15 : 14); else { D.press(x > 0 ? 'right' : 'left', 0); t.frames(1); } };
          for (let i = 0; i < n; i++) { press(1); t.ok(j.f === i && pageOf(ui, d).seen(j.btns[i]), `${dev}: button ${i} is chosen and whole`, [j.f, d.scrollTop]); }
          if (dev === 'keyboard') { D.press('interact', 0); t.frames(1); D.press('interact', 0); t.frames(1); t.ok(d.querySelector('.janswer') && last().classList.contains('sel'), 'the Tree has answered'); await Promise.all(d.querySelector('.jask').getAnimations().map((a) => a.finished)); await t.nextFrame(); await rest(t, d); const P = pageOf(ui, d); t.ok(P.seen(d.querySelector('.janswer .jat')) && P.more === P.sign, 'and once the card is down the answer is there to read', [P.cut, d.scrollTop, P.foot]); }
          for (let i = 0; i < 12; i++) press(1);
          t.ok(d.scrollTop > 0 && end() <= 1 && j.f === n - 1, dev + ': right, on to the foot of the page', [d.scrollTop, end(), j.f]);
          for (let i = 0; i < 12 && j.f === n - 1; i++) press(-1);
          t.ok(j.f === n - 2 && pageOf(ui, d).seen(j.btns[n - 2]), dev + ': left, back up and to the button before', [j.f, d.scrollTop]);
          for (let i = 0; i < 6 && j.f >= 0; i++) press(-1);
          t.eq([j.f, d.scrollTop].join(), '-1,0', dev + ': and to the list, the page at its top');
        }
        input.setDevice('keyboard'); j.card.style.height = j.card.style.maxHeight = ''; j.setTab('items'); t.frames(1);
        const name = j.listEl.querySelector('.jtool .jtn'), R = document.createRange(); R.selectNodeContents(name);
        const b = name.closest('.jtool').getBoundingClientRect(), q = [...R.getClientRects()];
        t.ok(name.scrollWidth <= name.clientWidth + 1 && name.scrollHeight <= name.clientHeight + 1 && q.every((x) => x.left >= b.left && x.right <= b.right && x.bottom <= b.bottom), 'Glowbud Lantern, all of it', [name.scrollWidth, name.clientWidth, name.scrollHeight, name.clientHeight]);
      } finally { j.card.style.height = j.card.style.maxHeight = ''; input.setDevice('keyboard'); forgetAsked(); if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],
    ['the sign under the right page has a place of its own, whatever the hints beside it: pad, keyboard, touch (playtest of M12)', async (t) => {
      const { ui, input } = t, j = J(ui), bad = [], R = document.createRange(); let on = 0;
      const chip = ui.journalEl.querySelector('.jmore[data-for="jdbody"]'), back = ui.journalEl.querySelector('.cfoot [data-close]');
      const over = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      try {
        await full(t);
        for (const dev of ['pad', 'keyboard', 'touch']) {
          input.setDevice(dev); ui.openJournal('quests', 'play'); t.frames(2); await t.nextFrame(); t.settle(); j.fitTabs();
          t.eq(!!j.footEl.textContent, dev !== 'touch', dev + ': the hints');
          for (const { id } of j.tabs) {
            j.setTab(id); t.frames(1); R.selectNodeContents(j.footEl);
            const q = chip.getBoundingClientRect(), c = j.card.getBoundingClientRect(), d = j.detEl.getBoundingClientRect(), hints = [...R.getClientRects()], up = chip.classList.contains('on');
            if (hints.some((h) => over(q, h))) bad.push([dev, id, 'on the hints']);
            if (over(q, back.getBoundingClientRect())) bad.push([dev, id, 'on Back']);
            if (q.width < 30 || q.left < d.left || q.right > d.right || q.bottom > c.bottom || q.top < d.bottom - 1) bad.push([dev, id, 'not under its page', [q.left, q.top, q.right, q.bottom].map(Math.round)]);
            if (up) { on++; if (document.elementFromPoint((q.left + q.right) / 2, (q.top + q.bottom) / 2) !== chip) bad.push([dev, id, 'something lies over it']); }
          }
          ui.closeMenu(true); t.frames(1);
        }
        t.eq(JSON.stringify(bad.slice(0, 6)), '[]', 'on every tab');
        if (innerHeight < 600) t.ok(on > 0, 'and some of the pages do go on here', on);
      } finally { input.setDevice('keyboard'); if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],
    ['what is left out at the foot or the head of a page is blank paper: a click there picks nothing; the row chosen is whole on the shortest list (playtest of M12)', async (t) => {
      const { ui } = t, j = J(ui), L = j.listEl; let under = 0, picked = 0;
      const click = (x, y) => { const e = document.elementFromPoint(x, y); if (!e) return null; e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, detail: 1, clientX: x, clientY: y })); return e.closest('.jrow'); };
      const is = () => [j.sel, Math.round(L.scrollTop), j.detEl.querySelector('.jdt').textContent, L.querySelectorAll('.jrow').length].join('|');
      try {
        await full(t);
        ui.openJournal('quests', 'play'); t.frames(2); await t.nextFrame(); t.settle(); j.fitTabs();
        for (const { id } of j.tabs) {
          j.setTab(id); t.frames(1);
          for (const y of [null, 33]) {   // as it opens, and left somewhere: something above it too
            if (y) { L.scrollTop = y; await rest(t, L); }
            const r = L.getBoundingClientRect(), x = r.left + 30, was = is();
            for (const at of [...(L.dn > 2 ? [r.bottom - 2, r.bottom - L.dn / 2, r.bottom - L.dn + 1] : []), ...(L.up > 2 ? [r.top + 1, r.top + L.up / 2] : [])]) {
              const row = click(x, at); if (row) under++;
              t.eq(is(), was, `${id}: a click on the blank strip at ${Math.round(at - r.top)} of ${Math.round(r.height)}`);
            }
          }
          const P = pageOf(ui, L), e = [...L.querySelectorAll('.jrow:not(.sel)')].find((q) => P.seen(q));
          if (e) { const q = e.getBoundingClientRect(), i = +e.dataset.i; t.ok(click(q.left + 20, (q.top + q.bottom) / 2) === e && (picked++, j.sel === i), id + ': a row that shows is picked', [j.sel, i]); }
        }
        t.ok(under > 2 && picked > 2, 'there were rows under the strips', [under, picked]);
        // a list with room for a row and the sign, and none for a heading: a small phone held sideways (568 x 320)
        for (const { id } of j.tabs) {
          j.setTab(id); L.style.maxHeight = Math.ceil(Math.max(...[...L.querySelectorAll('.jrow')].map((q) => q.offsetHeight)) + 26) + 'px'; j.setTab(id); t.frames(1);
          const row = () => L.querySelector('.jrow.sel');
          t.ok(pageOf(ui, L).seen(row()), id + ': the row it opens on is whole', [L.clientHeight, L.scrollTop, L.dn, L.up]);
          t.D.press('down', 0); t.frames(1); t.D.press('up', 0); t.frames(1);
          t.ok(pageOf(ui, L).seen(row()), id + ': down and back up, too', [L.scrollTop, L.dn, L.up]);
          L.style.maxHeight = ''; j.fitTabs();
        }
        // turned with the notes open
        j.setTab('bestiary'); L.style.maxHeight = '62px'; j.fitTabs(); t.ok(pageOf(ui, L).seen(L.querySelector('.jrow.sel')), 'a list that has become short: the row chosen is brought up', [L.scrollTop, L.dn, L.up]);
      } finally { L.style.maxHeight = ''; if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],
    ['a thing\'s picture stays inside its box, in the list and on its page: the tall ones too, the potion and the sword (playtest of M12)', async (t) => {
      const { ui } = t, j = J(ui), bad = [], names = []; let n = 0;
      try {
        await full(t); t.game.S.potions = 2;
        ui.openJournal('items', 'play'); t.frames(2); await t.nextFrame(); t.settle(); j.fitTabs();
        for (let i = 0; i < j.rows.length; i++) {
          j.select(i); t.frames(1); names.push(j.detEl.querySelector('.jdt').textContent);
          const pics = [...j.card.querySelectorAll('.jlist .ico > *, .jdbody .ico > *')].filter((e) => e.offsetWidth);
          await Promise.all(pics.filter((e) => e.tagName === 'IMG').map((e) => e.decode().catch(() => {})));
          for (const e of pics) { const a = e.getBoundingClientRect(), b = e.parentNode.getBoundingClientRect(); n++; if (a.top < b.top - 1 || a.bottom > b.bottom + 1 || a.left < b.left - 1 || a.right > b.right + 1) bad.push([names.at(-1), e.parentNode.className, [a.width, a.height, b.width, b.height].map(Math.round)]); }
        }
        t.ok(names.includes('Potion') && names.some((x) => /Sword/.test(x)) && n > names.length, 'the potion, the sword and the rest', names);
        t.eq(JSON.stringify(bad.slice(0, 6)), '[]', 'none hangs out of it');
      } finally { if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],
    ['Completion begins on the land Pip is in: chosen, its page beside it, its rows in view (playtest of M12)', async (t) => {
      const { game, ui } = t, j = J(ui), W = game.world, was = W.realm;
      try {
        await full(t);
        const look = (id, name) => {
          const P = pageOf(ui, j.listEl), sel = j.listEl.querySelector('.jrow.sel'), rows = [...j.listEl.querySelectorAll('.jrow')], i = rows.indexOf(sel);
          t.eq([sel.dataset.g, sel.querySelector('.jtt').textContent, j.detEl.querySelector('.jdt').textContent].join('|'), [id, name, name].join('|'), id + ': the row chosen and the page are of the same land');
          t.ok(P.seen(sel) && rows.slice(i + 1, i + 3).every((e) => e.dataset.k && P.seen(e)), id + ': its heading and the first of its rows are there to see', rows.map((e) => [e.dataset.g || e.dataset.k, P.seen(e)]));
        };
        t.D.press('journal', 0); t.frames(2); await t.nextFrame(); t.settle(); j.fitTabs(); j.setTab('completion'); look('home', 'Starseed Isle'); t.eq(j.listEl.scrollTop, 0, 'home: from the top');
        // (in Duskwick, and in a Hollow of it; the world stands still under the card and draws no frame meanwhile)
        for (const id of ['duskwick', 'hollow_duskwick_1']) {
          load(t, JSON.parse(JSON.stringify(game.S))); const w = game.world, at = w.realm;
          try { w.realm = id; ui.openJournal('completion', 'play'); look('duskwick', 'Duskwick'); j.setTab('items'); j.setTab('completion'); look('duskwick', 'Duskwick'); } finally { w.realm = at; }
          ui.closeMenu(true); t.frames(1);
        }
      } finally { W.realm = was; if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],
    ['the map card: every realm\'s name, and every name on a door that leads to one, fits its title clear of the ✕ (S-075b)', async (t) => {
      const { game, ui } = t;
      load(t, await fixture('act1-fresh'));
      try {
        ui.openMap(game.player.pos, game.view.yaw, game.S); t.frames(2);
        await t.nextFrame(); t.settle();
        const h2 = ui.mapEl.querySelector('.mhead h2'), x = ui.mapEl.querySelector('.mhead .x').getBoundingClientRect(), card = ui.mapEl.querySelector('.card').getBoundingClientRect(), R = document.createRange(), near = [];
        for (const name of new Set([...Object.values(REALMS), ...HOME_PORTALS].map((r) => r.name))) {
          h2.textContent = name; R.selectNodeContents(h2);
          const q = R.getBoundingClientRect(), free = Math.max(x.left - q.right, q.top - x.bottom);
          near.push([name, Math.round(free)]);
          t.ok(free >= 4 && q.left >= card.left + 4, `${name}: clear of the ✕, on the card`, [q.left, q.right, x.left, card.left]);
        }
        t.note('closest', near.sort((a, b) => a[1] - b[1]).slice(0, 3));
      } finally { if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],
    ...letterLayoutTests,   // S-075a: the letter card
  ], { desc: 'Hoot\'s Field Notes layout: the tab icons, the HUD audit with the journal open, touch Notes, the letter frame contrast and the painted bestiary card (run on a phone and with ?noassets)', heavy: true, prepare: { view: 'fp', pose: 'spawn', god: true } });
}
