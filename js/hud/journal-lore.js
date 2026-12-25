// Hoot's Field Notes, the Lore tab (S-038a; docs/roadmap/bible/systems.md#journal, charter.md#always tone rule 8: every
// one-time scene and every piece of lore can be found again). Registered with the journal frame (js/hud/journal.js
// registerTab); js/ui.js imports this module. Read-only over the save: nothing here writes S.
//  Sections: registerLoreSection({ id, order, title, rows(S), detail(row, el, S, journal), margin?(row, S) }). title: a text id, or (S) → one. rows gives the section's
//    rows (objects with at least `title`, a shown string, and optionally `chips` and `dim`); a section with no rows is
//    hidden, and the tab is hidden when every section is. S-038a registers three, S-065 one:
//    The Myth (10): one row per instalment Shellby told (flags inst:1-3), its text under "Elder Shellby told you"; .3b
//      when the post-bloom wording was the one heard (seen:home.shellby.inst3b, js/dialogue.js seenKey), else .3. Then, once Pip has Lamp Log 1
//      (S-091), the whole of it on one page: the eight lines of that log.
//    Wenna said (15, S-065): one row per line she has said at the pedestal (flags seen:wenna.w<n>), in number order; its detail
//      shows the line in her frame (.frame-wenna). A line her stage has moved past is only here (js/content/wenna.js).
//    Keepsakes (20): the four landmark SECRETS (js/data.js) in table order, then those of each other land Pip has been to
//      (js/content/keepsakes.js, S-082b; a found one always). A found one shows its name and, in the letter frame
//      (.frame-letter), its lines word for word with the landmark's or the land's name under them; an unfound one shows
//      "Keepsake {n} · ???" and nothing else.
//    Bottles (30) and Lamp Logs (40), S-075a: the twelve and the thirty numbered slots of js/content/letters.js. A found one
//      names its writer ("?" for the unsigned bottle until the true ending) or its title, and the land it was found in; picking
//      it, or Read again, opens its card (js/hud/letter.js) over the journal. An unfound one shows its number and nothing else.
//      A section waits until a letter of its kind is found, or lies in a land that is out for this save (letterOut; the Lamp Logs: once Duskwick is, S-091).
//    Notes signed M (45), S-090b: the notes of js/content/mote-notes.js that Pip has read, in their own order, each in the letter frame with Hoot's word on it in the
//      margin. The section is called "Mote" once he has said his name (flag:moteNamed), never before.
//      The note of each Deep Hollow (S-093b) is among them, after the others, with its land's name.
//    Hoot's Sketchbook (50), S-076: the views Pip has sketched, in id order, each large with Hoot's caption; then the pages of his
//      prose that ten, twenty and thirty sketches open. His note on each of those is in the margin beside its page, the newest
//      beside the sketches.
//    Scenes (90): every replayable scene the player has seen (js/scenes.js replayable, sceneSeen), in table order, with
//      its realm chip. Its detail has Watch again: the journal closes silently, game.replayScene(id) plays it changing
//      nothing, and on its SCENE_END (watched or skipped) the journal reopens on Lore with that scene's row selected and
//      the same way back (journalFrom, and the map card's mapFromPause). The button is disabled with "Not right now. Somewhere quieter?" unless the world
//      behind the journal is calm (game.replayCalm, the runtime's own replay gate), and with where to go in any realm but the
//      scene's own (game.sceneHere): whoever and whatever it shows is only there.
//  A section may have pick(row, S, journal): a pick of one of its rows (a click or tap, {ok} on the list) → true when it acted.
//  Later steps add Memories, Mote's Letters and Dormy's Stories as sections of their own.
import { G } from '../core.js';
import { REGIONS, SECRETS, secrets } from '../data.js';
import { test } from '../cond.js';
import { wennaHeard, wennaText } from '../content/wenna.js';
import { EV } from '../events.js';
import { allScenes, getScene, replayable, sceneSeen } from '../scenes.js';
import { has, t, txt } from '../text/index.js';
import { KEEPSAKES, keepsakeRealm } from '../content/keepsakes.js';
import { REALMS } from '../realms/index.js';
import { STATS } from '../realms/stats.js';
import { openIds } from '../completion.js';
import { esc } from './keys.js';
import { iconHtml } from './icons.js';
import { REALM_TEXT, registerTab } from './journal.js';
import { foundLetter, hasLetter, letterCount, letterRow, letterRows, letterText, writerOf } from '../content/letters.js';
import { inked } from './letter.js';
import { notesRead } from '../content/mote-notes.js';
import { marginNote, pages, sketches } from '../vistas.js';
import { sketchHtml } from './sketches.js';
import { uiSfx } from './sound.js';

const SECTIONS = [];
/** register (or replace) a Lore section → its id. A section needs an id, rows and detail */
export function registerLoreSection(def) {
  if (!def || typeof def.id !== 'string' || typeof def.rows !== 'function' || typeof def.detail !== 'function') throw new Error('lore: a section needs id, rows and detail');
  const i = SECTIONS.findIndex((x) => x.id === def.id);
  if (i >= 0) SECTIONS.splice(i, 1);
  SECTIONS.push({ order: 99, title: 'ui.lore.' + def.id, ...def });
  SECTIONS.sort((a, b) => a.order - b.order);
  return def.id;
}
/** the registered sections, in order (a copy) */
export const loreSections = () => SECTIONS.slice();
/** the Lore tab's rows on save S, by section → [{ sec, rows }] (sections with no rows left out) */
export function loreRows(S) {
  const out = [];
  for (const d of SECTIONS) {
    let rows = [];
    try { rows = d.rows(S) || []; } catch (e) { rows = []; if (G.ui && G.ui.err) G.ui.err(e); }
    if (rows.length) out.push({ sec: d, rows });
  }
  return out;
}

// ------------------------------------------------------------------ The Myth
/** the instalments (story.md#shellby-instalments): their flag numbers in order */
export const MYTH = [1, 2, 3];
/** Lamp Log 1, "The Song of the Sea-Caught Star": the myth, as the Lamplighters copied it */
const SONG = letterRow('log', 1);
/** the text id of instalment n as the player heard it (.3b when the post-bloom wording played) */
export const mythText = (S, n) => (n === 3 && test(S, 'flag:seen:home.shellby.inst3b') ? 'home.npc.shellby.inst.3b' : 'home.npc.shellby.inst.' + n);
registerLoreSection({
  id: 'myth', order: 10, title: 'ui.lore.myth',
  rows: (S) => [...MYTH.filter((n) => test(S, 'flag:inst:' + n)).map((n) => ({ n, title: t('ui.lore.inst.' + n) })), ...(foundLetter(S, SONG) && hasLetter(SONG) ? [{ song: true, title: letterText(SONG).head }] : [])],
  detail(r, el, S) {
    if (r.song) {
      const T = letterText(SONG);
      el.innerHTML = `<h3 class="jdt">${esc(t('ui.lore.myth'))}</h3><div class="frame-letter jletter jsong">${T.body.map((p) => `<p>${inked(p)}</p>`).join('')}<p class="jlm">${esc(T.sign)}</p></div>`;
      return;
    }
    el.innerHTML = `<h3 class="jdt">${esc(r.title)}</h3><p class="jhint jtold">${esc(t('ui.lore.toldby'))}</p><p class="jstep jmyth">${esc(t(mythText(S, r.n)))}</p>`;
  },
});

// ------------------------------------------------------------------ Wenna said (S-065)
registerLoreSection({
  id: 'wenna', order: 15, title: 'ui.lore.wenna',
  rows: (S) => wennaHeard(S).map((line) => ({ line, title: t(wennaText(line)) })),
  detail(r, el) { el.innerHTML = `<h3 class="jdt">${esc(t('ui.lore.wenna'))}</h3><div class="frame-wenna jwenna"><p>${esc(r.title)}</p></div>`; },
});

// ------------------------------------------------------------------ Keepsakes
/** a landmark's display name (G.world.landmarks by id, else the region name) */
const landmarkName = (id) => (((G.world && G.world.landmarks) || []).find((l) => l.id === id) || REGIONS.find((r) => r.id === id) || {}).name || id;
/** has Pip been to realm `id` (a debug realm is no land of his) */
const beenTo = (S, id) => Object.hasOwn(REALMS, id) && !REALMS[id].debug && test(S, `realm:${id}.visited`);
registerLoreSection({
  id: 'keepsakes', order: 20, title: 'ui.lore.keepsakes',
  rows: (S) => [...SECRETS, ...KEEPSAKES.filter((s) => secrets.got(S, s.id) || beenTo(S, keepsakeRealm(s.id)))].map((s, i) => {
    const found = secrets.got(S, s.id);
    return { id: s.id, n: i + 1, found, dim: !found, title: found ? txt(s.name) : t('ui.lore.unfound', { n: i + 1 }) };
  }),
  detail(r, el) {
    const s = secrets.get(r.id);
    if (!r.found || !s) { el.innerHTML = `<h3 class="jdt">${esc(r.title)}</h3>`; return; }
    const where = s.landmark ? landmarkName(s.landmark) : (REALMS[keepsakeRealm(s.id)] || {}).name || keepsakeRealm(s.id);
    el.innerHTML = `<h3 class="jdt">${esc(txt(s.name))}</h3><div class="frame-letter jletter">${s.lines.map((l) => `<p>${esc(txt(l))}</p>`).join('')}<p class="jlm">${esc(where)}</p></div>`;
  },
});

// ------------------------------------------------------------------ Bottles, Lamp Logs (S-075a)
/** is there a letter of `kind` for save S to know of: one found, or one that lies in a realm he can get to */
const letterOut = (S, kind) => letterCount(S, kind).n > 0 || openIds(S, STATS, REALMS, kind + 's').length > 0;
/** a letter section: `title(S, row)` names a found one, `name(row)` an empty slot */
function letterSection(id, kind, order, title, name) {
  const read = (r, J) => r.found && hasLetter(r.row) && J.ui.openLetter(kind, r.row.n);
  registerLoreSection({
    id, order,
    rows: (S) => (letterOut(S, kind) ? letterRows(kind).map((row) => {
      const found = foundLetter(S, row);
      return { row, found, dim: !found, title: found ? title(S, row) : name(row), chips: found ? [REALM_TEXT(row.land)] : [] };
    }) : []),
    detail(r, el, S, J) {
      el.innerHTML = `<h3 class="jdt">${esc(r.title)}</h3>` + (r.found && hasLetter(r.row) ? `<div class="jbtns"><button class="btn sm jreplay" data-a="read">${iconHtml('icons_journal:letters', '✉', 'jbico')}<span class="jbl">${esc(t('ui.lore.reread'))}</span></button></div>` : '');
      const b = el.querySelector('[data-a="read"]');
      if (b) b.addEventListener('click', () => read(r, J));
    },
    pick: (r, S, J) => !!read(r, J),
  });
}
letterSection('bottles', 'bottle', 30, (S, r) => t('ui.lore.bottle', { n: r.n, name: writerOf(S, r) }), (r) => t('ui.lore.bottle', { n: r.n, name: '?' }));
letterSection('logs', 'log', 40, (S, r) => t('ui.lore.log.found', { n: r.n, title: r.title }), (r) => t('ui.lore.log', { n: r.n }));

// ------------------------------------------------------------------ Notes signed M (S-090b)
registerLoreSection({
  id: 'notes', order: 45, title: (S) => (test(S, 'flag:moteNamed') ? 'ui.lore.notes.mote' : 'ui.lore.notes'),
  rows: (S) => notesRead(S).map((note) => ({ note, title: t(note.name), chips: [note.land ? REALM_TEXT(note.land) : t('ui.lore.note.n', { n: note.n })] })),
  detail(r, el) { el.innerHTML = `<h3 class="jdt">${esc(r.title)}</h3><div class="frame-letter jletter jnote"><p>${esc(t(r.note.text))}</p></div>`; },
  margin: (r) => (r.note.margin ? t(r.note.margin) : ''),
});

// ------------------------------------------------------------------ Hoot's Sketchbook (S-076)
registerLoreSection({
  id: 'sketchbook', order: 50, title: 'ui.lore.sketchbook',
  rows: (S) => [...sketches(S).map((v) => ({ v, title: t(v.text), chips: [REALM_TEXT(v.id.split(':')[0])] })), ...pages(S).map((page) => ({ page, title: t(page.text + '.name') }))],
  detail(r, el) {
    el.innerHTML = r.page ? `<h3 class="jdt">${esc(r.title)}</h3><div class="frame-letter jletter jpage"><p>${esc(t(r.page.text))}</p></div>`
      : `<div class="jsketch"><h3 class="jdt">${esc(r.title)}</h3><div>${sketchHtml(r.v)}</div><p class="jstep">${esc(t(r.v.text + '.caption'))}</p></div>`;
  },
  margin: (r, S) => { const id = r.page ? r.page.note : marginNote(S); return id ? t(id) : ''; },
});

// ------------------------------------------------------------------ Scenes (replay)
/** a scene's shown title (a text id when one exists, else the shipped string) */
const sceneTitle = (def) => (has(def.title) ? t(def.title) : def.title);
/** the replay started from the journal, waiting for its SCENE_END: { id, from } or null */
let pending = null;
const hooked = new WeakSet();
/** listen once per game for the end of a replay the journal started: reopen the journal on that scene's row */
function hook(game) {
  if (!game || !game.events || hooked.has(game.events)) return;
  hooked.add(game.events);
  game.events.on(EV.SCENE_END, (p) => {
    const w = pending;
    if (!w || !p || !p.replay || p.id !== w.id) return;
    pending = null;
    reopen(game, w);
  });
  // a respawn or a session change drops the queued replay with the queue: nothing to reopen any more
  game.events.on(EV.RESPAWN, () => { pending = null; });
}
/** the journal again on Lore, the scene's row selected, with the way back it was opened with (and the map card's own
 *  way back to the pause menu, which the silent close dropped) */
function reopen(game, w) {
  const ui = game.ui;
  if (!ui || game.state !== 'play' || ui.menu) return;
  if (w.from === 'map') ui.mapFromPause = !!w.mapFromPause;
  ui.openJournal('lore', w.from);
  const J = ui.journal;
  if (!J || J.tab !== 'lore') return;
  const i = J.rows.findIndex((r) => r.sec === 'scenes' && r.id === w.id);
  if (i >= 0) { J.f = -1; J.select(i); }
}
/** Watch again on scene `id`: close the journal silently and replay it → true when it started (or queued) */
export function watchAgain(id, J) {
  const game = G.game, ui = J && J.ui;
  if (!game || !ui || !game.replayCalm || !game.replayCalm()) return false;
  hook(game);
  const w = { id, from: ui.journalFrom || 'play', mapFromPause: !!ui.mapFromPause };
  ui.closeMenu(true);
  pending = w;
  if (game.replayScene(id)) { uiSfx('uiSelect'); return true; }
  pending = null;
  reopen(game, w);
  return false;
}
registerLoreSection({
  id: 'scenes', order: 90, title: 'ui.lore.scenes',
  rows: (S) => allScenes().filter((d) => replayable(d) && sceneSeen(d, S)).map((d) => ({ id: d.id, realm: d.realm || 'home', title: sceneTitle(d), chips: [REALM_TEXT(d.realm)] })),
  detail(r, el, S, J) {
    const game = G.game, here = !!(game && game.sceneHere && game.sceneHere(getScene(r.id))), calm = here && !!(game.replayCalm && game.replayCalm());   // (only in the scene's own realm)
    el.innerHTML = `<h3 class="jdt">${esc(r.title)}</h3><div class="jbtns"><button class="btn sm jreplay" data-a="replay"${calm ? '' : ' disabled'}>${iconHtml('icons_journal:replay', '↺', 'jbico')}<span class="jbl">${esc(t('ui.lore.replay'))}</span></button></div>`
      + (calm ? '' : `<p class="jhint jbusy">${esc(here ? t('ui.lore.busy') : t('ui.lore.away', { name: REALM_TEXT(r.realm) }))}</p>`);
    const b = el.querySelector('[data-a="replay"]');
    b.addEventListener('click', () => { if (!watchAgain(r.id, J)) uiSfx('uiBack'); });
  },
});

// ------------------------------------------------------------------ the tab
registerTab({
  id: 'lore',
  icon: 'icons_journal:tab_lore',
  glyph: '❦',
  visible: (S) => loreRows(S).length > 0,
  render(S, el, J) {
    const secs = loreRows(S), rows = [];
    if (!secs.length) { el.innerHTML = ''; return null; }
    let html = '';
    for (const { sec, rows: list } of secs) {
      html += `<div class="jsec">${esc(t(typeof sec.title === 'function' ? sec.title(S) : sec.title))}</div>`;
      for (const r of list) {
        const i = rows.push({ ...r, sec: sec.id }) - 1;
        const chips = (r.chips || []).map((c) => `<span class="jchip realm">${esc(c)}</span>`).join('');
        html += `<div class="jrow jlore${r.dim ? ' dim' : ''}" data-i="${i}" data-sec="${esc(sec.id)}" role="button"><span class="jrt"><span class="jtt">${esc(r.title)}</span>${chips ? `<span class="jchips">${chips}</span>` : ''}</span></div>`;
      }
    }
    el.innerHTML = html;
    if (J && rows.some((r) => r.row && r.found)) J.ui.letter.warm();   // a letter to read again: its paper, before it is opened
    return rows;
  },
  select(r, el, S, J) {
    const d = SECTIONS.find((x) => x.id === r.sec);
    if (d) d.detail(r, el, S, J);
  },
  margin(r, S) { const d = SECTIONS.find((x) => x.id === r.sec); return d && d.margin ? d.margin(r, S) : ''; },
  pick(r, S, J) {
    const d = r && SECTIONS.find((x) => x.id === r.sec);
    return !!(d && d.pick && d.pick(r, S, J));
  },
});
