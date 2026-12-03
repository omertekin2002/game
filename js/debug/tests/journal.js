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
import { EV } from '../../events.js';
import { audit } from '../../hud/hud.js';
import { addQuests, removeQuests, start as startQuest } from '../../quests.js';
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
    btns: [...D.querySelectorAll('button.btn')].map((b) => b.textContent), margin: ui.journalEl.querySelector('.jmargin').textContent,
    tabs: [...ui.journalEl.querySelectorAll('.jtab')].map((b) => b.dataset.t + (b.classList.contains('on') ? '*' : '')),
  };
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
      t.eq(r.tabs.join(), 'quests*', 'one tab, Quests, on');
      t.eq(JSON.stringify(r.rows.map((x) => [x.title, x.sec, x.chips.join('+')])), JSON.stringify([['The Sneeze', 'Main', 'Starseed Isle']]), 'Act I under Main with its realm chip', r.rows);
      t.eq(r.step, 'Bring the three Starseeds home to the pedestal (0 of 3).', 'act1-fresh (intro done): the seeds step');
      t.eq(r.margin, 'Every quest ends somewhere. I have checked most of them.', 'Hoot\'s margin note for act 1');
      t.eq(r.btns.join(), 'Track', 'Track, and no Show on map for a step with no target');
      ui.closeMenu(true); t.frames(1);
      game.S.introDone = false;                   // a new game before Shellby's talk
      try {
        D.press('journal', 0); t.frames(2);
        r = read(ui);
        t.eq(r.step, 'Elder Shellby has news about the Great Tree.', 'a new game: the talk step');
        t.eq(r.past.length, 0, 'nothing done yet');
      } finally { game.S.introDone = true; ui.closeMenu(true); t.frames(1); }
    }],
    ['act1-2seed and act1-3carried: the seeds step counts placed seeds; done steps are struck through', async (t) => {
      const { ui, D } = t;
      load(t, await fixture('act1-2seed'));
      D.press('journal', 0); t.frames(2);
      t.eq(read(ui).step, 'Bring the three Starseeds home to the pedestal (2 of 3).', 'act1-2seed: two placed');
      ui.closeMenu(true); t.frames(1);
      load(t, await fixture('act1-3carried'));
      D.press('journal', 0); t.frames(2);
      const r = read(ui);
      t.eq(r.step, 'Watch the Great Tree bloom.', 'act1-3carried (all three home): the bloom step');
      t.eq(JSON.stringify(r.past), JSON.stringify(['Elder Shellby has news about the Great Tree.', 'Bring the three Starseeds home to the pedestal (2 of 3).']), 'the done steps under it', r.past);
      const li = ui.journalEl.querySelector('.jpast li'), cs = li && getComputedStyle(li);
      t.ok(cs && /line-through/.test(cs.textDecorationLine || cs.textDecoration) && Math.abs(parseFloat(cs.opacity) - 0.6) < 0.01, 'struck through at 60 %', cs && [cs.textDecorationLine, cs.opacity]);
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
        t.eq(read(ui).btns.join(), 'Track,Show on map', 'Show on map for a step with a target');
        ui.journalEl.querySelector('.jdbody [data-a="showmap"]').click(); t.frames(1);
        t.ok(S.waypoint && S.waypoint.x === 20 && S.waypoint.z === -30, 'the marker sits on the target', S.waypoint);
        ui.journalEl.querySelector('.jdbody [data-a="showmap"]').click(); t.frames(1);
        t.ok(S.waypoint && S.waypoint.x === 20, 'again: it stays (no toggle off)', S.waypoint);
        t.eq(ui.menu, 'journal', 'the journal stays open');
      } finally { ui.closeMenu(true); removeQuests([id]); delete S.quests[id]; delete S.waypoint; t.frames(1); }
    }],
    ['hud.audit() is clean with the journal open (this viewport); the card keeps its size', async (t) => {
      const { ui, D } = t;
      load(t, await fixture('act1-3carried'));
      const out = [];
      const A = async (name) => { await t.wait(380); await t.nextFrame(); t.settle(); const a = audit(); out.push([name, a.count, a.list]); };
      D.press('journal', 0); t.frames(2); await A('journal-play');
      const r = ui.journalEl.querySelector('.card').getBoundingClientRect(), W = innerWidth, H = innerHeight;
      t.note('card', [Math.round(r.width), Math.round(r.height), W, H, ui.u]);
      if (W <= 640) t.ok(Math.abs(r.width - W) <= 1 && Math.abs(r.height - H) <= 1, 'a phone: the card fills the screen', [r.width, r.height, W, H]);
      else t.ok(Math.abs(r.width - Math.min(1000 * ui.u, W - 24)) <= 2, 'the card is 1000 u wide (1120 px at 1080p)', [r.width, ui.u]);
      const L = ui.journalEl.querySelector('.jlist').getBoundingClientRect(), Dt = ui.journalEl.querySelector('.jdetail').getBoundingClientRect();
      if (W <= 640) t.ok(L.bottom <= Dt.top + 1 && L.height <= H * 0.4 + 1, 'the list sits over the detail, at most 40 % high', [L.top, L.bottom, Dt.top, H]);
      else t.ok(L.right <= Dt.left + 1, 'the list page left of the detail page', [L.right, Dt.left]);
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
