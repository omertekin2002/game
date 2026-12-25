// The Bottle Chain and the Lamp Logs in the page (S-075a; js/letters-mod.js, js/hud/letter.js, js/hud/journal-lore.js): part of the
// `collect` suite (js/debug/tests/collect.js), its layout tests of `journal-layout`. Bottles and logs are planted in the sandbox with
// G.debug.collect.place (test text where a letter has none yet) and cleared again; the real ones in their land: js/debug/tests/duskwick-finds.js.
import { audit, contrast, frameContrast } from '../../hud/hud.js';
import { SAVE_KEY, SECRETS } from '../../data.js';
import { Assets } from '../../assets.js';
import { store } from '../../core.js';
import { BOTTLES, LOGS, letterIds, letterText } from '../../content/letters.js';
import { addText, dropText, has as hasText } from '../../text/index.js';
import { PAPERS } from '../../hud/letter.js';
import { LETTERS, cueVol } from '../../letters-mod.js';
import { LOG_NICHE } from '../../props-kit.js';
import { addQuests, removeQuests, start as startQuest } from '../../quests.js';

async function fixture(name) { return (await fetch(new URL(`../../../tests/fixtures/saves/${name}.json`, import.meta.url))).json(); }
function load(t, obj) {
  const { D, game } = t;
  D.loadSave(obj);
  for (let i = 0; i < 200 && (game.trans || game.ui.dlg); i++) { if (game.ui.dlg) t.dlgDone(); t.frames(3); }
  t.resetPlayer();
  t.frames(2);
}
const feed = (ui) => ui.feed.lines.filter((l) => !l.out).map((l) => l.e.textContent);
const mod = (game) => game.modules.find((m) => m.name === 'letters');
const drawnOf = (game, o) => mod(game).items.find((it) => it.o === o);
/** what the card shows */
function card(ui) {
  const s = ui.letterEl.querySelector('.lsheet'), q = (c) => (s.querySelector(c) || {}).textContent || '';
  return { cls: s.className, head: q('.ltitle'), body: [...s.querySelectorAll('.ltext p')].map((p) => p.textContent), sign: q('.lsign') };
}
/** the Lore tab: its section names, the rows of `sec`, the detail */
function lore(ui, sec) {
  const L = ui.journalEl.querySelector('.jlist'), D = ui.journalEl.querySelector('.jdbody'), rows = [];
  let at = '';
  for (const e of L.children) {
    if (e.classList.contains('jsec')) at = e.textContent;
    else if (at === sec) rows.push({ title: e.querySelector('.jtt').textContent, dim: e.classList.contains('dim'), chip: (e.querySelector('.jchip') || {}).textContent || '', i: +e.dataset.i });
  }
  return { secs: [...L.querySelectorAll('.jsec')].map((e) => e.textContent), rows, title: (D.querySelector('.jdt') || {}).textContent || '', btn: (D.querySelector('.jbl') || {}).textContent || '' };
}
function openLore(t) { t.D.press('journal', 0); t.frames(2); t.ui.journal.setTab('lore'); t.frames(1); }
/** Pip `d` m in front of (x, z) as seen along yaw, looking at it */
function stand(t, o, d, yaw = 0, y = 0.2) {
  const x = o.x + Math.sin(yaw) * d, z = o.z + Math.cos(yaw) * d;
  t.D.teleport(x, z, yaw + Math.PI, -Math.atan2(t.view.eyeH ?? 1, 4));
  t.frames(1);
  const e = t.view.eye;
  t.D.teleport(x, z, yaw + Math.PI, Math.atan2(o.y + y - e.y, Math.hypot(o.x - e.x, o.z - e.z)));
  t.frames(3);
}
/** the sounds fn() asks for → [{ n, x, z, vol }] */
function heard(t, fn) {
  const A = t.G.audio, was = A.sfx, out = [];
  A.sfx = function (n, o) { out.push({ n, x: o && o.x, z: o && o.z, vol: o && o.vol }); return was.call(this, n, o); };
  try { fn(); } finally { A.sfx = was; }
  return out;
}
/** the particles fn() throws within `r` m of (x, y, z) */
function sparks(game, x, y, z, r, fn) {
  const P = game.fx.add, spawn = P.spawn;
  let n = 0;
  P.spawn = function (q) { const p = spawn.call(this, q); if (p && Math.hypot(p.x - x, p.y - y, p.z - z) < r) n++; return p; };
  try { fn(); } finally { delete P.spawn; }
  return n;
}
const hint = (ui) => ui.letter.foot.textContent;
/** a fresh save in the sandbox */
async function sandbox(t) {
  load(t, await fixture('act1-fresh'));
  const r = await t.D.realm('sandbox', 'centre');
  t.ok(r && r.ok !== false && t.game.realms.id === 'sandbox', 'in the sandbox', r);
  t.clearEnemies(); t.resetPlayer(); t.frames(2);
}
async function done(t) {
  const { game } = t;
  if (t.ui.menu) t.ui.closeMenu(true);
  // a Continue into the sandbox (the last test's) is still on its way: let Pip arrive, or it would swap realms under the next test
  for (let i = 0; i < 20000 && (game.realms.busy || game.trans); i++) if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(0);
  t.D.collect.clear();
  if (t.game.realms.id !== 'home') await t.D.realm('home', 'tree');
  t.frames(2);
}

export const letterTests = [
  ['a bottle: a clink within 15 m once per approach, a glint every 2.5 s, Open · A bottle, the card in its hand, saved, then "(1/2)"; Lore lists it and reads it again', async (t) => {
    const { game, ui, D } = t;
    await sandbox(t);
    try {
      const S = game.S, o = D.collect.place('bottle', 1, -14, 6), clinks = (fn) => heard(t, fn).filter((s) => s.n === 'bottleClink');
      const far = () => D.teleport(6, 6, -Math.PI / 2), near = () => D.teleport(0.5, 6, -Math.PI / 2);
      ui.letter.art = {};
      t.eq(clinks(() => { far(); t.frames(30); }).length, 0, 'silent from 20 m');
      t.eq(Object.keys(ui.letter.art).length, 0, 'and the papers not asked for');
      const c = clinks(() => { near(); t.frames(90); });
      t.ok(c.length === 1 && c[0].x === o.x && c[0].z === o.z, 'one clink at 14.5 m, from the bottle', c);
      t.ok(ui.letter.art.bottle && ui.letter.art.log, 'the letter card\'s papers are on their way before there is a card', ui.letter.art);
      // loud enough at the edge of its reach, and as soft as it was written for a Continue right beside it
      mod(game).onSession();
      const by = clinks(() => { D.teleport(o.x + 1.2, 6, -Math.PI / 2); t.frames(5); });
      t.ok(by.length === 1 && Math.abs(by[0].vol - 1) < 0.01, 'a Continue 1.2 m from it: the clink as soft as it was written', by);
      const loud = [1, 3, 6, 10, 15].map((d) => cueVol('bottle', d) * Math.min(1, 2.5 / d));   // (js/audio.js place: 2.5 m / d)
      t.ok(c[0].vol > 3.5 && loud.every((v) => v > 0.6 && v < 1.01), 'and about as loud from further off', [c[0].vol, loud]);
      near(); t.frames(5);
      t.eq(clinks(() => { D.teleport(-3, 6); t.frames(30); D.teleport(2, 6); t.frames(30); D.teleport(-3, 6); t.frames(30); }).length, 0, 'not again while he is about');
      t.eq(clinks(() => { far(); t.frames(5); near(); t.frames(5); }).length, 1, 'again on the next approach');
      // the glints
      const P = game.fx.add, spawn = P.spawn, at = [], t0 = game.time;
      P.spawn = function (q) { const p = spawn.call(this, q); if (p && Math.hypot(p.x - o.x, p.z - o.z) < 0.3) at.push(game.time - t0); return p; };
      try { t.frames(60 * 11); } finally { delete P.spawn; }
      const times = at.filter((v, i) => !i || v - at[i - 1] > 0.1), gaps = times.slice(1).map((v, i) => v - times[i]);
      t.ok(times.length >= 4 && gaps.every((g) => Math.abs(g - LETTERS.glint) < 0.1), 'it glints every 2.5 s', gaps);
      // Open
      stand(t, o, 1.4);
      t.eq(game.target && game.target.label, 'Open · A bottle', 'the prompt');
      t.ok(drawnOf(game, o).g.visible, 'it lies there');
      D.clearEvents();
      t.press('interact'); t.frames(1);
      t.eq(ui.menu, 'letter', 'Use opened the card');
      const L = letterText(BOTTLES[0]), k = card(ui);
      t.ok(/\bhand_oona\b/.test(k.cls) && /\blpaper\b/.test(k.cls), 'on letter paper, in Oona\'s hand', k.cls);
      t.ok(k.head === L.head && k.body.join() === L.body.join().replace(/\*/g, '') && k.sign === L.sign, 'heading, letter, signature', k);
      t.eq(S.collect.bottle['duskwick:1'], true, 'found');
      t.eq(store.get(SAVE_KEY).collect.bottle['duskwick:1'], true, 'and saved, with the card still up');
      t.ok(game.clock.hold && !feed(ui).some((l) => /letter in a bottle/.test(l)), 'the world waits, and so does the toast', feed(ui));
      await t.wait(130);
      t.frames(20);
      t.press('attack'); t.frames(2);
      t.eq(ui.menu, null, 'a press folds it up');
      t.ok(game.player.state === 'normal' && !t.events('swing').length, 'and swings nothing');
      t.ok(feed(ui).includes('✿ A letter in a bottle! (1/2)'), 'the toast, once it is read', feed(ui));
      t.eq(t.events('collect').filter((p) => p.kind === 'bottle').length, 1, 'one COLLECT for the quests to hear');
      t.frames(2);
      t.ok(!drawnOf(game, o).g.visible && !(game.target && game.target.kind === 'bottle'), 'the bottle is gone', game.target && game.target.label);
      t.eq(clinks(() => { far(); t.frames(5); near(); t.frames(30); }).length, 0, 'and silent');
      D.collect.place('bottle', 2, 40, 6); ui.openLetter('bottle', 2); t.frames(1);   // (one without its text yet: it has a word in italics)
      t.eq(ui.letterEl.querySelector('.ltext em').textContent, 'somewhere', 'the words between asterisks are italic'); ui.closeMenu(true); t.frames(1); await t.wait(130);
      // the Lore tab
      ui.letter.art = {};
      openLore(t);
      t.ok(ui.letter.art.bottle, 'a found letter\'s paper is asked for as the tab lists it', ui.letter.art);
      let r = lore(ui, 'Bottles');
      t.eq(r.secs.join('|'), 'Keepsakes|Bottles', 'a section of its own; no Lamp Logs while none is found and no land that holds one can be reached');
      const F = t.game.S.flags, was = F.ch7;
      try { F.ch7 = true; ui.journal.render(); t.eq(lore(ui, 'Lamp Logs').secs.join('|'), 'Keepsakes|Bottles|Lamp Logs', 'once he can sail to Duskwick (S-091) they are listed, thirty empty slots'); t.eq(lore(ui, 'Lamp Logs').rows.filter((x) => x.dim).length, 30, 'all empty'); } finally { if (was === undefined) delete F.ch7; else F.ch7 = was; }
      ui.journal.render(); r = lore(ui, 'Bottles');
      t.eq(r.rows.length, 12, 'twelve slots');
      t.ok(r.rows[0].title === 'Bottle 1 · Oona' && !r.rows[0].dim && r.rows.slice(1).every((x, i) => x.title === `Bottle ${i + 2} · ?` && x.dim), 'Oona\'s by name, the rest by number', r.rows);
      ui.journal.select(r.rows[1].i); t.frames(1);
      r = lore(ui, 'Bottles');
      t.ok(r.title === 'Bottle 2 · ?' && !r.btn, 'an empty slot shows its number and nothing else', r);
      t.press('interact'); t.frames(1);
      t.eq(ui.menu, 'journal', 'and opens nothing');
      ui.journal.f = -1; ui.journal.select(r.rows[0].i); t.frames(1);
      t.eq(lore(ui, 'Bottles').btn, 'Read again', 'Oona\'s has Read again');
      for (const how of ['the button', 'a pick of the row']) {
        const lines = feed(ui).length;
        if (how === 'the button') ui.journalEl.querySelector('.jdbody [data-a="read"]').click(); else ui.journalEl.querySelector(`.jrow[data-i="${r.rows[0].i}"]`).click();
        t.frames(1);
        t.ok(ui.menu === 'letter' && card(ui).head === L.head, how + ' opens the card', ui.menu);
        t.frames(20); t.press('pause'); t.frames(2);
        t.ok(ui.menu === 'journal' && ui.journalEl.want && lore(ui, 'Bottles').title === 'Bottle 1 · Oona', how + ': and back on its row', [ui.menu, lore(ui, 'Bottles').title]);
        t.eq(feed(ui).length, lines, how + ': no second toast');
      }
      t.press('journal'); t.frames(2);
      t.eq(ui.menu, null, 'the journal closes to play');
      // from the pause menu: the card, the journal, the pause menu, in that order back
      ui.openPause(); ui.onPauseChoice(4); ui.journal.setTab('lore'); t.frames(1);
      ui.journal.select(lore(ui, 'Bottles').rows[0].i); t.frames(1);
      ui.journalEl.querySelector('.jdbody [data-a="read"]').click(); t.frames(1);
      const back = [ui.menu];
      for (let i = 0; i < 2; i++) { ui.closeMenu(); t.frames(1); back.push(ui.menu); }
      t.eq(back.join(), 'letter,journal,pause', 'and back the way it came');
      ui.closeMenu(true); t.frames(1);
    } finally { await done(t); }
  }],
  ['a Lamp Log: three notes within 8 m as its spiral glows up, Read · Lamp Log from the front only, the print, "✿ Lamp Log 4 (1/4)", then a dark, empty niche', async (t) => {
    const { game, ui, D, settings } = t;
    await sandbox(t);
    try {
      const S = game.S, o = D.collect.place('log', 4, -8, 6, Math.PI / 2), it = drawnOf(game, o);
      let c = heard(t, () => { D.teleport(2, 6, -Math.PI / 2); t.frames(30); }).filter((s) => s.n === 'logChime');
      t.eq(c.length, 0, 'silent from 10 m');
      const rest = it.spiral.x, stone = [o.x + LOG_NICHE.spiral[2], o.y + LOG_NICHE.spiral[1], o.z, 0.35];
      let peak = 0;
      const chime = () => { D.teleport(-0.5, 6, -Math.PI / 2); for (let i = 0; i < 120; i++) { t.frames(1); peak = Math.max(peak, it.spiral.x); } };
      let lit = sparks(game, ...stone, () => { c = heard(t, chime).filter((s) => s.n === 'logChime'); });
      t.ok(c.length === 1 && c[0].x === o.x, 'one chime at 7.5 m, from the niche', c);
      t.eq(lit, 4, 'a light and three sparks at its keystone as it plays');
      settings.set('reduceMotion', true);
      try { D.teleport(6, 6, -Math.PI / 2); t.frames(5); lit = sparks(game, ...stone, chime); } finally { settings.set('reduceMotion', false); }
      t.eq(lit, 2, 'one spark with Motion comfort');
      t.near(rest, LETTERS.spiral[0], 0.01, 'the spiral glows faintly while the page waits');
      t.ok(peak > LETTERS.spiral[1] * 0.95 && Math.abs(it.spiral.x - rest) < 0.01, 'and up with the notes, then as before', [peak, it.spiral.x]);
      stand(t, o, 1.3, -Math.PI / 2, 0.28);
      t.ok(!(game.target && game.target.kind === 'log'), 'not from behind the stone', game.target && game.target.label);
      stand(t, o, 1.3, Math.PI / 2, 0.28);
      t.eq(game.target && game.target.label, 'Read · Lamp Log', 'the prompt');
      t.press('interact'); t.frames(1);
      const k = card(ui);
      t.ok(ui.menu === 'letter' && /\blpage\b/.test(k.cls) && !/hand_/.test(k.cls), 'the card is a page of the Book, in print', k.cls);
      t.ok(k.head === 'The Firstlight' && k.sign === '— Keeper Taper', 'its title and its keeper', k);
      t.eq(getComputedStyle(ui.letterEl.querySelector('.lsheet')).color, 'rgb(61, 47, 34)', 'in the Lamplighters\' ink');
      t.frames(20); t.press('interact'); t.frames(2);
      t.ok(ui.menu === null && feed(ui).includes('✿ Lamp Log 4 (1/4)'), 'the toast', feed(ui));
      t.eq(S.collect.log['duskwick:4'], true, 'found');
      t.ok(it.g.visible && !it.page.visible && it.spiral.x === 0, 'the niche stays: its page gone, its spiral dark');
      t.ok(!(game.target && game.target.kind === 'log'), 'and offers nothing more');
      openLore(t);
      const r = lore(ui, 'Lamp Logs');
      t.eq(r.secs.join('|'), 'Keepsakes|Bottles|Lamp Logs', 'the Lore section');
      t.ok(r.rows.length === 30 && r.rows[3].title === 'Lamp Log 4 · The Firstlight' && r.rows.filter((x) => !x.dim).length === 1 && r.rows[29].title === 'Lamp Log 30', 'thirty slots, one title', r.rows);
    } finally { await done(t); }
  }],
  ['the keepsake bottle on the Sunny Shores keeps its lines and its toast, and is Bottle 12 at once, its writer "?" until the true ending', async (t) => {
    const { game, ui, D } = t;
    load(t, await fixture('act1-fresh'));
    const S = game.S, s = SECRETS.find((x) => x.id === 'bottle');
    try {
      D.standAt('secret', 2); t.frames(3);
      t.eq(game.target && game.target.label, 'Open · A bottle', 'its prompt');
      const gems = S.coins;
      t.press('interact'); t.frames(1);
      t.ok(ui.dlg && !ui.menu, 'its lines are in the dialogue box, no card');
      t.eq(JSON.stringify(ui.dlg && ui.dlg.lines), JSON.stringify(s.lines), 'word for word');
      t.dlgDone(); t.frames(2);
      t.eq(S.coins - gems, 25, '25 gems');
      t.ok(feed(ui).includes('Secret found 1/4') && !feed(ui).some((l) => /letter in a bottle/.test(l)), 'its own toast and no second one', feed(ui));
      t.eq(S.collect.bottle['home:12'], true, 'Bottle 12 of the chain at once');
      openLore(t);
      let r = lore(ui, 'Bottles');
      t.ok(r.rows[11].title === 'Bottle 12 · ?' && !r.rows[11].dim && r.rows[11].chip === 'Starseed Isle' && r.rows[10].dim, 'found, unsigned', r.rows[11]);
      ui.journal.select(r.rows[11].i); t.frames(1);
      ui.journalEl.querySelector('.jdbody [data-a="read"]').click(); t.frames(1);
      const k = card(ui);
      t.ok(/\bhand_shellby\b/.test(k.cls) && k.sign === '' && `"${k.body[0]}"` === s.lines[1], 'the same words, on the card, unsigned', k);
      ui.closeMenu(); t.frames(1);
      S.flags.trueEnding = true;
      ui.journal.render(); t.frames(1);
      r = lore(ui, 'Bottles');
      t.eq(r.rows[11].title, 'Bottle 12 · Elder Shellby, aged about ten', 'and after the true ending');
    } finally { if (ui.menu) ui.closeMenu(true); t.frames(1); }
  }],
  ['afloat a bottle bobs 0.08 m at the surface; a quest\'s gift waits for the card; a long page turns down before it folds up; leaving with the card up keeps the find and nothing else', async (t) => {
    const { game, ui, D, settings } = t;
    await sandbox(t);
    try {
      const W = game.world;
      let r = 30;
      while (W.hAt(-r, 0) > -0.35) r += 0.25;
      const o = D.collect.place('bottle', 1, -r, 0), it = drawnOf(game, o), ys = () => { let a = 9, b = -9; for (let i = 0; i < 60 * 4; i++) { t.frames(1); a = Math.min(a, it.g.position.y); b = Math.max(b, it.g.position.y); } return [a, b]; };
      D.teleport(-r + 1.6, 0, -Math.PI / 2); t.frames(2);
      const [a, b] = ys();
      t.near(b - a, LETTERS.bob, 0.005, 'it bobs 0.08 m'); t.near(a + b, 0, 0.01, 'about the water\'s surface');
      settings.set('reduceMotion', true);
      try { const [c, d] = ys(); t.ok(d - c < LETTERS.bob * 0.55, 'half as much with Motion comfort', d - c); } finally { settings.set('reduceMotion', false); }
      stand(t, o, 1.6, Math.PI / 2, 0.35);
      t.eq(game.target && game.target.label, 'Open · A bottle', 'in reach from the shallows');
      const quest = 'test-bottle';
      addQuests([{ id: quest, n: 141, kind: 'side', title: 'qt.mq-act1.title', start: null, steps: [{ id: 's', text: 'qt.mq-act1.talk', on: 'COLLECT', done: 'collect:bottle>=1', hint: ['ht.errand-ribbit.return.n', 'ht.errand-ribbit.return.a'] }], reward: ['give:lantern'], set: [] }]);
      startQuest(game.S, quest);
      t.press('interact'); t.frames(20);
      t.ok(game.S.quests[quest] === 'done' && ui.menu === 'letter' && !ui.dlg, 'a quest that wanted the bottle is done; what it gives waits for the letter', [game.S.quests[quest], ui.menu]);
      // its feed line too: read for longer than a line lives, it is still to be seen as the card closes
      const told = () => feed(ui).filter((l) => /Side story done/.test(l)).length, line = ui.feed.lines.find((l) => /Side story done/.test(l.e.textContent));
      t.eq(told(), 1, 'the quest says so in the feed, under the card');
      if (line) line.life = 300;
      for (let i = 0; i < 6; i++) { await t.wait(100); t.frames(1); }
      t.eq(told(), 1, 'the feed waits while the card is up');
      // a page longer than the card
      const v = ui.letter.view, p = v.querySelector('.ltext');
      t.ok(/close/.test(hint(ui)) && !/read on|scroll/.test(hint(ui)), 'a whole page: the key closes it', hint(ui));
      for (let i = 0; i < 40; i++) p.append(p.firstElementChild.cloneNode(true));
      t.frames(1);
      t.ok(/scroll/.test(hint(ui)) && /E ?read on/.test(hint(ui)) && /Esc ?close/.test(hint(ui)), 'more below: the same key reads on, and Esc closes', hint(ui));
      t.press('interact'); t.frames(1);
      t.ok(ui.menu === 'letter' && v.scrollTop > 0, 'the first press turns down the page', v.scrollTop);
      for (let i = 0; i < 60 && ui.letter.below(); i++) { t.press('interact'); t.frames(1); }
      t.frames(1);
      t.ok(ui.menu === 'letter' && /E ?close/.test(hint(ui)) && !/read on/.test(hint(ui)), 'at its end the key closes, and says so', hint(ui));
      t.press('interact'); t.frames(1);
      t.eq(ui.menu, null, 'the last one folds it up');
      t.ok(told() === 1 && feed(ui).some((l) => /letter in a bottle/.test(l)), 'the quest\'s line and the letter\'s are both there to read', feed(ui));
      for (let i = 0; i < 6; i++) { await t.wait(100); t.frames(1); }
      t.eq(told(), 0, 'and the quest\'s goes in its time');
      t.frames(3);
      t.ok(ui.dlg && /Lantern/.test(ui.dlg.lines[0]), 'then Pip holds up the quest\'s gift', ui.dlg && ui.dlg.lines);
      t.dlgDone(); removeQuests([quest]); delete game.S.quests[quest]; t.frames(3);
      // the game left with a card up (Save & Quit closes it silently), then a Continue
      const q = D.collect.place('log', 4, -8, 6, Math.PI / 2);
      stand(t, q, 1.3, Math.PI / 2, 0.28);
      t.press('interact'); t.frames(5);
      t.eq(ui.menu, 'letter', 'a second card up');
      const saved = structuredClone(store.get(SAVE_KEY));
      ui.closeMenu(true); t.frames(1);
      t.ok(ui.menu === null && !ui.letterEl.want && !feed(ui).some((l) => /Lamp Log 4/.test(l)), 'closed without a word', feed(ui));
      load(t, saved);
      t.ok(game.S.collect.log['duskwick:4'] && game.S.collect.bottle['duskwick:1'], 'both finds are kept');
      t.ok(!feed(ui).some((l) => /Lamp Log 4/.test(l)), 'and no late toast', feed(ui));
    } finally { await done(t); }
  }],
];

/** the sheet's corners and its blocks of text, in px */
function rects(ui) {
  const s = ui.letterEl.querySelector('.lsheet'), box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  return { sheet: box(s), text: [...s.children].map(box), view: box(ui.letter.view) };
}
/** the ink against the painting itself, under its `wash` (#rrggbbaa): its darkest patch where text can lie → [ok, what, ratio] */
async function inkOn(url, wash, ink, kind) {
  const im = new Image(), c = document.createElement('canvas'), x = c.getContext('2d'), rgb = (s) => s.match(/\d+/g).slice(0, 3).map(Number);
  im.src = url; await im.decode();
  c.width = 48; c.height = 64; x.drawImage(im, 0, 0, 48, 64);
  const P = x.getImageData(6, 5, 38, 54).data, w = wash && [1, 3, 5, 7].map((i) => parseInt(wash.trim().slice(i, i + 2), 16)), a = w ? w[3] / 255 : 0;
  let worst = 99;
  for (let i = 0; i < P.length; i += 4) worst = Math.min(worst, contrast(rgb(ink), [0, 1, 2].map((k) => (w ? P[i + k] * (1 - a) + w[k] * a : P[i + k]))));
  return [worst >= 4.5, kind + ': 4.5:1 on the darkest patch of the painting too', worst];
}
/** the first page of the Book as the bible has it (its longest), put in the game until its own step ships it → the ids added */
async function firstPage() {
  const T = letterIds(LOGS[0]), md = await (await fetch(new URL('../../../docs/roadmap/bible/lore.md', import.meta.url))).text(), add = {};
  const myth = md.slice(md.indexOf('<a id="myth"></a>')).split('\n').filter((l) => l.startsWith('> ')).slice(0, 8), sign = /\*\*Sign:\*\* (.+)/.exec(md.slice(md.indexOf('<a id="log-1"></a>')));
  for (const [id, s] of [[T.head, LOGS[0].title], ...T.body.map((id, i) => [id, myth[i].slice(2)]), [T.sign, sign[1]]]) if (!hasText(id)) add[id] = s;
  addText(add);
  return Object.keys(add);
}
/** the painted page goes on to the end of a page of any length: how much taller than the painting it is, in rules (a whole number,
 *  or its lines leave the painted ones), and the painting's three pieces in widths of the sheet → [ok, what, data] */
function pageArt(sheet, name) {
  const w = sheet.getBoundingClientRect().width, H = sheet.getBoundingClientRect().height / w, more = (H - 4 / 3) / (44 / 768), px = (at, k) => parseFloat(getComputedStyle(sheet, at)[k]) / w;
  const down = px('::before', 'top'), end = px('::after', 'top'), len = px('::after', 'height'), corner = (4 / 3) * 0.92;   // (where the painting's lower corner begins)
  const ok = Math.abs(more - Math.round(more)) < 0.06 && down <= corner && end <= corner + (7 * 44) / 768 && Math.abs(end + len - H) < 0.01 && len >= 4 / 3 - corner;
  return [ok, name + ': the painting goes on to its end, the lower corner there, every line on a rule', { H, more, down, end, len }];
}
export const letterLayoutTests = [
  ['the letter card: a letter and the log pages, the longest too, fit the screen, the text stays on the sheet, the hand slants and the print stands, the ink passes 4.5:1 on its paper, the audit is clean; painted, or (?noassets) plain', async (t) => {
    const { game, ui, D } = t;
    load(t, await fixture('act1-fresh'));
    D.collect.place('log', 4, 0, 0);   // (for its test text)
    const added = await firstPage();
    try {
      for (const [kind, n] of [['bottle', 12], ['bottle', 1], ['log', 4], ['log', 1]]) {
        t.ok(ui.openLetter(kind, n), kind + ' ' + n + ' opens');
        for (let i = 0; i < 80 && ui.letter.art[kind] === 'loading'; i++) await t.wait(50);
        t.frames(2); await t.nextFrame(); t.settle();
        const sheet = ui.letterEl.querySelector('.lsheet'), art = !!Assets.url('ui', PAPERS[kind]), R = rects(ui), [l, tp, r, b] = R.sheet;
        t.eq(sheet.classList.contains('painted'), art, kind + ': ' + (art ? 'on the painting' : 'on plain paper'));
        const long = kind === 'log' && n === 1, slant = n === 12 ? -4 : 0, name = kind + ' ' + n;
        t.ok(l >= 0 && r <= innerWidth && (long ? (b - tp) / (r - l) > 1.4 : ui.lay === 'land' || Math.abs((b - tp) / (r - l) - 4 / 3) < 0.02), name + (long ? ': a page longer than 3:4, as wide as the screen has room for' : ': a 3:4 sheet, inside the screen'), R);
        if (!long && ui.lay !== 'land') t.ok(tp >= R.view[1] - 1 && b <= R.view[3] + 1 && R.view[1] >= 0 && R.view[3] <= innerHeight && ui.letter.below() === 0, name + ': the whole sheet shows at once', R);
        if (kind === 'log' && art) t.ok(...pageArt(sheet, name));
        const cs = getComputedStyle(sheet.querySelector('.ltext')), m = new DOMMatrix(cs.transform);
        t.near(Math.atan2(m.b, m.a) * 180 / Math.PI, slant, 0.05, name + (slant ? ': Shellby\'s hand climbs 4 degrees' : kind === 'bottle' ? ': Oona\'s is upright' : ': the print stands straight'));
        t.eq(cs.fontStyle, 'normal', name + ': upright letters');
        t.ok(R.text.length >= 2 && R.text.every((q) => q[0] >= l + 6 && q[2] <= r - 6 && q[1] >= tp && q[3] <= b), kind + ': every line on it', R);
        t.ok(parseFloat(getComputedStyle(sheet.querySelector('.ltext')).fontSize) >= 13, kind + ': large enough to read', getComputedStyle(sheet.querySelector('.ltext')).fontSize);
        const shut = ui.letterEl.querySelector('[data-close]'), sq = shut.getBoundingClientRect(), hit = document.elementFromPoint((sq.left + sq.right) / 2, (sq.top + sq.bottom) / 2);
        t.ok(hit === shut, name + ': Close answers a tap before the page has been scrolled (playtest of M12)', hit && hit.className);
        const c = frameContrast().find(([f]) => /lsheet/.test(f));
        t.ok(c && c[1] >= 4.5, kind + ': its contrast is checked and passes', frameContrast());
        if (art) t.ok(...await inkOn(Assets.url('ui', PAPERS[kind]), kind === 'bottle' ? sheet.style.getPropertyValue('--wash') : null, getComputedStyle(sheet).color, kind));
        t.eq(audit().count, 0, kind + ': hud.audit() is clean', audit().list);
        sheet.style.color = '#c8b890';
        t.ok(audit().list.some((x) => x[1] === 'contrast'), kind + ': pale ink would not pass', audit().list);
        ui.closeMenu(true); t.frames(1); t.settle();
      }
    } finally { if (ui.menu) ui.closeMenu(true); D.collect.clear(); dropText(added); t.frames(1); }
  }],
];
