// Hoot's Field Notes (S-037a; docs/roadmap/bible/systems.md#journal, art-audio.md#ui, charter.md#journal-voice): the
// journal card's frame and its Quests tab. UI builds one Journal over #journal .card and opens it with
// UI.openJournal(tab, from) from play (the `journal` action, L), the pause menu (Field Notes) or the map card ({tabNext}).
//  Frame: .jhead (the title, the tab strip .jtabs), .jbody (.jlist on the left, .jdetail on the right with Hoot's margin
//    note .jmargin at its foot), .cfoot (key hints, Back). Two paper pages over a 2 px gutter (styles.css #journal).
//  Tabs: registerTab({ id, order, label, icon, glyph, render(S, el, journal), select(row, el, S, journal),
//    visible?(S, journal), begin?(journal), pick?(row, S, journal), input?(nav, journal), margin?(row, S) }). begin, when given, runs when
//    the tab is opened, to begin on another row than the first. visible, when given, answers cheaply whether
//    the tab shows for S (the strip is built without rendering every tab); without it the tab renders into a scratch
//    element and shows unless render gives null. render fills the list element and returns the rows (an array; []
//    shows the tab's empty state), or null when the tab has nothing to show yet: then it is hidden. select fills the
//    detail element for one row; the buttons it puts there (button.btn) are the detail's focus stops, and a press runs
//    their click. pick, when given, runs on a pick of a list row (a click or tap, {ok} with the list focused) and returns
//    true when it acted (then {ok} does not move the focus to the buttons). input, when given, sees the menu edges first
//    and returns true to take them. Order: TAB_ORDER (Quests 10, Items 20, Bestiary 30, Lore 40, Map 50, Completion 60);
//    Quests ships here, Items in js/hud/journal-items.js (S-037b), Bestiary in js/hud/journal-best.js (S-046), Lore in
//    js/hud/journal-lore.js (S-038a), Completion in js/hud/journal-completion.js (S-074).
//  Tab icons (S-037b): `icon` is an icons_journal atlas cell ('icons_journal:tab_quests', js/hud/icons.js); `glyph` is
//    its fallback when the sheet is absent (?noassets, a 404).
//  Cover (S-037b): the ui_journal_cover painting is the card's background with the pages inset 64 u (class .jcover, set
//    once the image has loaded); without it the card is the CSS two-page spread with an 18 px leaf-green border. Phones
//    (≤ 640 px) always use the CSS spread.
//  Navigation: up / down move the row; left / right move the focus between the list and the detail's buttons; {ok}
//    picks (the list → the first button; a button → presses it); {back}, Esc, the journal key and pad Start close
//    (UI.menuInput); {tabPrev} / {tabNext} switch tabs, and {tabPrev} on the first tab goes back to the map card when
//    the journal was opened from it. Mouse: hover selects, click picks; touch taps tabs, rows and buttons, and the list
//    scrolls natively. A detail too long for its page with no button on it is scrolled by left / right, and the hints say so; with
//    buttons, right goes on down the page from the last of them, and left comes back up first.
//  More of it (cue): a list or a detail that goes on past its foot has the settings card's "more ▾" chip there (a click or a tap
//    turns the page), and at rest no page ends or begins in the middle of a line: what does not fit whole is left out until it does,
//    and a click there picks nothing (leftOut). The detail's chip stands in the card's foot, where one page lies over the other between
//    the key hints and Back. The row chosen is always whole, on the shortest list without its heading (reveal).
//  Hoot's margin note: the tab's margin(row, S) when it has one to give, else js/hints.js marginNote: hoot.margin.<tab>.<act> or the
//    act's before it; none for a tab that never had one. It stands at the page's foot while the detail fits above it, else it follows the detail's text (fitPage).
//  Ask the Tree (S-038b, js/hints.js): every quest row that is not done has the button. The first press drops a leaf card
//    (.jask: the voice's portrait and name, its `pre` line, the nudge; a 0.8 s flutter-down skipped under #ui.calm) and
//    the button reads Ask again; the second shows the answer too and drops the map marker on the step's target (when it
//    has one). The level lives in ASKED, in memory only, per save object and keyed by <questId>:<step>, and, where a hint
//    source answers instead of the quest (a dungeon's puzzles, js/dungeon-hints.js), by its nudge's text id as well: the next
//    puzzle has not been asked about yet. It survives redraws, resets when the step changes or a new game / a load replaces
//    the save, and is never saved or counted. Asking writes nothing to the save.
//    Once Wenna is awake she answers (S-065): the card wears her frame with a gold leaf for the portrait, and her music plays
//    from the asking until the journal closes (js/wenna-mod.js).
import { G, spriteUrl } from '../core.js';
import { BOSSES, NPCS } from '../data.js';
import { JOURNAL_SECTIONS, doneSteps, journalQuests, setTracked, stepNow, stepPos, stepText, stepVars, tracked } from '../quests.js';
import { HINT_VOICES, askCtx, askHint, hintVoice, marginNote } from '../hints.js';
import { has, t } from '../text/index.js';
import { faceHtml, isFace } from './portraits.js';
import { fmtKeys, deviceKind, esc } from './keys.js';
import { Assets } from '../assets.js';
import { REALMS } from '../realms/index.js';
import { wayTo } from '../realms/route.js';
import { iconHtml, leafHtml, loadSheet } from './icons.js';
import { Nav } from './menus.js';
import { uiSfx } from './sound.js';

/** the tabs' places in the strip (steps S-037a: later steps register the others) */
export const TAB_ORDER = { quests: 10, items: 20, bestiary: 30, lore: 40, map: 50, completion: 60 };
const TABS = [];
/** what a page shows whole or not at all (cue), beside the lines of its text; and up to what height: a picture or a card taller than that may be cut */
const WHOLE = '.jrow, .jslot, .jsec, .jbcount, .jdt, .jchip, .ico, .jpor, button', TALL = 100;

/** register (or replace) a journal tab → its id. A tab needs an id, render and select */
export function registerTab(def) {
  if (!def || typeof def.id !== 'string' || typeof def.render !== 'function' || typeof def.select !== 'function') throw new Error('journal: a tab needs id, render and select');
  const i = TABS.findIndex((x) => x.id === def.id);
  if (i >= 0) TABS.splice(i, 1);
  TABS.push({ order: TAB_ORDER[def.id] ?? 99, label: 'ui.journal.tab.' + def.id, icon: null, glyph: '', ...def });
  TABS.sort((a, b) => a.order - b.order);
  return def.id;
}
/** the registered tabs, in order (a copy) */
export const journalTabs = () => TABS.slice();

/** a realm's display name for the journal's realm chip (ui.realm.<id>, else the id) */
export const REALM_TEXT = (r) => (has('ui.realm.' + r) ? t('ui.realm.' + r) : r);
/** Wenna's portrait wherever the journal shows a face (S-065): a gold leaf */
const leafPortrait = () => `<span class="jpor">${leafHtml()}</span>`;
/** a quest owner's portrait: the NPC's sprite (data.js NPCS key, else a Catcher's by his cast id, S-158a, else npc_<id>),
 *  else a cream disc with the initial */
function portrait(owner) {
  if (!owner) return '<span class="jpor nop"></span>';
  if (owner === 'wenna') return leafPortrait();
  const face = 'portrait_' + owner;
  if (isFace(face)) return `<span class="jpor">${faceHtml(face)}</span>`;   // S-077: a painted one (js/hud/portraits.js)
  const npc = NPCS.find((n) => n.id === owner) || Object.values(BOSSES).find((b) => b.name.toLowerCase().split(' ').includes(owner)), name = npc ? npc.name : owner;
  const ini = esc((String(name).split(' ').pop() || '?')[0].toUpperCase());
  const u = (npc && spriteUrl(npc.key)) || spriteUrl('npc_' + owner);
  return u ? `<span class="jpor"><img src="${u}" alt="" draggable="false" onerror="this.parentNode.classList.add('nop');this.remove()"><b>${ini}</b></span>`
    : `<span class="jpor nop"><b>${ini}</b></span>`;
}

// ------------------------------------------------------------------ Ask the Tree (S-038b)
/** the hint levels asked per save object (a new game or a load is a new S: its hints start unrevealed), each a Map
 *  '<questId>:<step>' or '<questId>:<step>:<nudge id>' (a hint source's, or that of what is to be done before the step, S-091b) → 1 | 2 (in memory only: never saved or counted) */
let ASKED = new WeakMap();
let fly = null;   // the key just asked: its card plays the flutter once (a redraw does not replay it)
/** save S's asked levels */
function asked(S) { let m = ASKED.get(S); if (!m) ASKED.set(S, (m = new Map())); return m; }
/** forget every asked level (the in-page tests start clean) */
export function forgetAsked() { ASKED = new WeakMap(); fly = null; }
/** the ctx the journal asks with (what is left is the whole game's, S-074: no World is counted) */
const ctxOf = (S, q, level) => askCtx(S, G.world, q.id, level);
/** the key quest q's asked level at step is kept under: a hint source's hint has its own (see the header) */
function askKey(S, q, step) {
  const h = askHint(S, ctxOf(S, q, 1));
  const st = q.steps[step], own = !st || stepNow(S, st) === st;
  return q.id + ':' + step + (h.source === 'source' || !own ? ':' + h.id : '');
}
/** the asked level of quest q at step in save S (0: not asked) */
export function askedLevel(S, q, step) { return asked(S).get(askKey(S, q, step)) || 0; }
/** the hint voice's portrait (its sprite, else a cream disc with the initial; Wenna's gold leaf) */
function voicePortrait(V) {
  if (V.frame === 'wenna') return leafPortrait();
  const ini = esc((String(V.name).split(' ').pop() || '?')[0].toUpperCase()), u = spriteUrl(V.portrait);
  return u ? `<span class="jpor"><img src="${u}" alt="" draggable="false" onerror="this.parentNode.classList.add('nop');this.remove()"><b>${ini}</b></span>`
    : `<span class="jpor nop"><b>${ini}</b></span>`;
}
/** the leaf card for quest q at step, asked up to `level` */
function askCard(S, q, step, level, key) {
  const a1 = askHint(S, ctxOf(S, q, 1)), V = HINT_VOICES[a1.voice] || HINT_VOICES.shellby;
  const line = (h, icon, glyph, cls) => `<p class="${cls}">${iconHtml('icons_journal:' + icon, glyph, 'jaico')}<span class="jat">${esc(fmtKeys(h.text))}</span></p>`;
  const a2 = level >= 2 ? askHint(S, ctxOf(S, q, 2)) : null;
  return `<div class="jask${fly === key ? ' fly' : ''}${V.frame === 'default' ? '' : ' frame-' + V.frame}"><div class="jasph">${voicePortrait(V)}<b class="jasn">${esc(V.name)}</b></div><p class="jpre">${esc(a1.pre)}</p>${line(a1, 'nudge', '❦', 'jnudge')}${a2 ? line(a2, 'answer', '✔', 'janswer') : ''}</div>`;
}

// ------------------------------------------------------------------ the Quests tab
registerTab({
  id: 'quests',
  icon: 'icons_journal:tab_quests',
  glyph: '✎',
  visible: () => true,
  render(S, el) {
    const secs = journalQuests(S), rows = [], tr = tracked(S);
    let html = '';
    for (const sec of JOURNAL_SECTIONS) {
      if (!secs[sec].length) continue;
      html += `<div class="jsec">${esc(t('ui.journal.sec.' + sec))}</div>`;
      for (const r of secs[sec]) {
        const q = r.quest, i = rows.push(r) - 1;
        const chips = (q.kind === 'errand' ? `<span class="jchip errand">${esc(t('ui.journal.errand'))}</span>` : '') + `<span class="jchip realm">${esc(REALM_TEXT(q.realm))}</span>`;
        html += `<div class="jrow${r.step === 'done' ? ' done' : ''}${tr && tr === q.n && r.step !== 'done' ? ' tracked' : ''}" data-i="${i}" role="button">${portrait(q.owner)}<span class="jrt"><span class="jtt">${esc(t(q.title))}</span><span class="jchips">${chips}</span></span><i class="jpin" aria-hidden="true">★</i></div>`;
      }
    }
    el.innerHTML = rows.length ? html : `<div class="jempty">${esc(t('ui.journal.empty.quests'))}</div>`;
    return rows;
  },
  select(r, el, S, J) {
    const q = r.quest, done = r.step === 'done', st = done ? null : stepNow(S, q.steps[r.step]);
    const past = doneSteps(q, r.step, 3).map((s) => `<li>${esc(fmtKeys(t(s.text, stepVars(S, s))))}</li>`).join('');
    // a target belongs to its own realm's map; from another realm it is the way there (S-067: the root door, a stair), or nothing: a village
    // errand is never projected onto another isle's chart
    const sum = q.journal && has(`${q.journal}.${done ? 'done' : 'open'}`) ? t(`${q.journal}.${done ? 'done' : 'open'}`) : '', note = sum ? `<p class="jsum">${esc(sum)}</p>` : '';   // S-077: Hoot's own words on it (side-content.md: <journal>.open, .done)
    const here = G.world?.realm || 'home', where = () => stepPos(q, st, here, { W: G.world, npcs: G.game && G.game.npcs, way: (id) => wayTo(G.world, S, id, G.game && G.game.player.pos) });
    const pos = st && st.target ? where() : null;
    const on = !done && tracked(S) === q.n;
    const key = done ? '' : askKey(S, q, r.step), A = asked(S), lv = A.get(key) || 0, at = q.id + ':' + r.step;
    for (const k of A.keys()) if (k !== at && k.startsWith(q.id + ':') && !k.startsWith(at + ':')) A.delete(k);   // the step moved on: reset
    const card = lv ? askCard(S, q, r.step, lv, key) : '';
    fly = null;
    el.innerHTML = `<h3 class="jdt">${esc(t(q.title))}</h3>${st ? `<p class="jstep">${esc(fmtKeys(t(stepText(S, st, 'text'), stepVars(S, st))))}</p>` : ''}${note}${past ? `<ul class="jpast">${past}</ul>` : ''}
      ${done ? '' : `<div class="jbtns"><button class="btn sm jtrack${on ? ' on' : ''}" data-a="track">${esc(t(on ? 'ui.journal.tracking' : 'ui.journal.track'))}</button>${pos ? `<button class="btn sm" data-a="showmap">${esc(t('ui.journal.showmap'))}</button>` : ''}<button class="btn sm jaskb" data-a="ask">${iconHtml('icons_journal:ask_tree', '✿', 'jbico')}<span class="jbl">${esc(t(lv ? 'ui.ask.again' : 'ui.ask.button'))}</span></button></div>`}${card}`;
    const b = el.querySelector('[data-a="track"]');
    if (b) b.addEventListener('click', () => { setTracked(S, tracked(S) === q.n ? 0 : q.n); uiSfx(tracked(S) ? 'waypoint' : 'uiBack'); J.changed(); });
    const m = el.querySelector('[data-a="showmap"]');
    if (m) m.addEventListener('click', () => { J.ui.setWaypoint(pos.x, pos.z); });
    const a = el.querySelector('[data-a="ask"]');
    if (a) a.addEventListener('click', () => {
      const next = Math.min(2, askedLevel(S, q, r.step) + 1);
      A.set(key, next);
      fly = next > lv ? key : null;
      if (next === 2) {
        const p = askHint(S, ctxOf(S, q, 2)).target ? where() : null;
        if (p) J.ui.setWaypoint(p.x, p.z);
      }
      uiSfx(next > lv ? 'uiOpen' : 'uiMove');
      if (hintVoice(S) === 'wenna' && G.game && G.game.wennaAsked) G.game.wennaAsked();
      J.redetail();
      J.showAsk();
    });
  },
});

// ------------------------------------------------------------------ the frame
export class Journal {
  constructor(card, ui) {
    this.card = card; this.ui = ui; this.nav = new Nav();
    this.tabsEl = card.querySelector('.jtabs'); this.listEl = card.querySelector('.jlist');
    this.detEl = card.querySelector('.jdbody'); this.marginEl = card.querySelector('.jmargin'); this.footEl = card.querySelector('.fkeys');
    this.chips = new Map([[this.listEl, card.querySelector('.jmore[data-for="jlist"]')], [this.detEl, card.querySelector('.jmore[data-for="jdbody"]')]]);
    card.querySelector('h2').textContent = t('ui.journal.title');
    this.tab = 'quests'; this.sel = 0; this.f = -1; this.rows = []; this.btns = []; this.open = false; this.from = 'play'; this.long = false; this.stop = 0;
    this.tabsEl.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b && b.dataset.t !== this.tab) { this.setTab(b.dataset.t); uiSfx('uiTab'); } });
    // hover selects only when the pointer really moved (rows re-rendered under a resting cursor get synthetic events)
    this.listEl.addEventListener('mousemove', (e) => {
      if (e.clientX === this.mx && e.clientY === this.my) return;
      if (this.leftOut(this.listEl, e.clientY)) return;   // (on the way to the chip, over a row that does not show)
      this.mx = e.clientX; this.my = e.clientY;
      const r = e.target.closest('.jrow');
      if (r && +r.dataset.i !== this.sel) { this.f = -1; this.select(+r.dataset.i); }
    });
    this.listEl.addEventListener('click', (e) => {
      const r = e.target.closest('.jrow');
      if (!r) return;
      this.f = -1; this.select(+r.dataset.i);
      const d = this.def;
      if (!(d && d.pick && d.pick(this.rows[this.sel], this.S, this))) uiSfx('uiMove');
    });
    this.detEl.addEventListener('mousemove', (e) => { if (this.leftOut(this.detEl, e.clientY)) return; const b = e.target.closest('button.btn'); const i = b ? this.btns.indexOf(b) : -1; if (i >= 0 && i !== this.f) { this.f = i; this.mark(); } });
    this.detEl.addEventListener('animationend', () => this.showAsk());   // (the leaf card has come down: where it is only now can be seen)
    for (const [el, chip] of this.chips) {
      // a click or a tap on what is left out of the page, which looks like blank paper, picks nothing (one made by a script or a screen reader has no `detail`, and no place)
      el.addEventListener('click', (e) => { if (e.detail && this.leftOut(el, e.clientY)) e.stopPropagation(); }, true);
      // under way both ends are soft; the lines are settled once it rests
      el.addEventListener('scroll', () => { if (el.scrollTop === el.at) return; this.cue(el, true); clearTimeout(el.rest); el.rest = setTimeout(() => this.cue(el), 140); }, { passive: true });
      chip.addEventListener('click', () => el.scrollBy({ top: Math.max(40, (el.clientHeight - el.dn) * 0.9), behavior: this.ui.reduced ? 'auto' : 'smooth' }));
    }
    card.querySelector('[data-close]').addEventListener('click', () => this.ui.closeMenu());
    loadSheet('icons_journal');   // the tab icons are ready by the first open
    this._cover = 'idle';         // the cover painting loads on first use (loadCover), not at boot
  }
  /** the ui_journal_cover painting's state: 'idle' (not asked for yet) | 'loading' | 'ok' | 'none'. Reading it asks for
   *  the painting (so whoever waits on it, the journal suite, gets it loading) */
  get cover() { if (this._cover === 'idle') this.loadCover(); return this._cover; }
  set cover(v) { this._cover = v; }
  /** load the ui_journal_cover painting once, on the journal's first open (or a menu that leads to it: UI warms it);
   *  once it arrives the card wears it (.jcover). Not at boot: the decoded painting is ~6 MiB nobody may ever open */
  loadCover() {
    if (this._cover !== 'idle') return;
    const u = Assets.url('ui', 'ui_journal_cover');
    this._cover = u ? 'loading' : 'none';
    if (!u) return;
    const im = new Image();
    im.onload = () => { this._cover = 'ok'; this.card.style.setProperty('--jcover', `url("${u}")`); this.card.classList.add('jcover'); this.fitTabs(); };
    im.onerror = () => { this._cover = 'none'; Assets.missing.push('ui.ui_journal_cover (failed)'); };
    im.src = u;
  }
  /** the tabs with something to show for save S: a tab's visible(S) when it has one, else it renders into a scratch
   *  element and is hidden when render gives null */
  visibleTabs(S) {
    let scratch = null;
    return TABS.filter((d) => {
      try {
        if (typeof d.visible === 'function') return !!d.visible(S, this);
        return d.render(S, scratch || (scratch = document.createElement('div')), this) != null;
      } catch (e) { return false; }
    });
  }
  /** open on tab (falls back to the first shown tab); from: 'play' | 'pause' | 'map' */
  show(tab, S, from = 'play') {
    this.loadCover();
    this.open = true; this.S = S; this.from = from; this.mx = this.my = null; this.fresh = true;
    this.tabs = this.visibleTabs(S);
    this.tabsEl.innerHTML = this.tabs.map((d) => `<button class="jtab" data-t="${esc(d.id)}" title="${esc(t(d.label))}">${d.icon ? iconHtml(d.icon, d.glyph || '', 'jtico') : ''}<span>${esc(t(d.label))}</span></button>`).join('');
    this.setTab(this.tabs.some((d) => d.id === tab) ? tab : (this.tabs[0] ? this.tabs[0].id : tab));
    this.foot();
  }
  hide() { this.open = false; }
  /** the tab strip in the room there is: beside the title, or across the card under it on an upright phone. When the labels do
   *  not fit only the open tab keeps its own and the others are their icons (.jtight); then the tabs stand closer (.jclose), and
   *  last the open one is its icon too (.jbare). Measured with the longest name open, so the strip is the same on every tab */
  fitTabs() {
    const el = this.tabsEl, head = el.parentNode, h2 = head.querySelector('h2'), tabs = [...el.children];
    const steps = ['jtight', 'jclose', 'jbare'], beside = innerWidth > 640 || innerWidth > innerHeight;
    el.classList.remove(...steps);
    if (!this.open || !el.offsetWidth) return;
    const name = (b) => b.lastElementChild.offsetWidth, long = tabs.reduce((a, b) => (name(b) > name(a) ? b : a));
    const show = (on) => tabs.forEach((b) => b.classList.toggle('on', on(b)));
    show((b) => b === long);
    for (const c of steps) {
      if (el.offsetWidth <= head.clientWidth && !(beside && el.offsetTop >= h2.offsetTop + h2.offsetHeight)) break;
      el.classList.add(c);
    }
    show((b) => b.dataset.t === this.tab);
    this.fitPage();
    if (this.fresh) { this.fresh = false; this.begin(); } else this.reveal(this.sel);   // (now that there is something to measure; and a phone that was turned has another list)
  }
  /** the detail in the room there is: Hoot's note stands at the page's foot, unless the text then runs under it: it follows
   *  the text instead. `long`: the page still does not fit and has nothing to press, so left / right scroll it (input) */
  fitPage() {
    const d = this.detEl, over = () => d.scrollHeight > d.clientHeight + 1, was = this.long;
    if (d.nextSibling !== this.marginEl) d.after(this.marginEl);
    if (over()) d.append(this.marginEl);
    this.long = !this.btns.length && over();
    if (was !== this.long) this.foot();
    this.cue();
  }
  /** the sign that a page goes on, and where it is cut, as it lies now: `dn` and `up` px at its foot and head are left out. moving: it is being scrolled */
  cue(el = null, moving = false) {
    if (!el) { for (const e of this.chips.keys()) this.cue(e); return; }
    if (!this.open || !el.offsetHeight) return;
    const chip = this.chips.get(el), r = el.getBoundingClientRect(), k = r.height / el.offsetHeight || 1;   // (k: the card grows as it opens)
    const dn = el.scrollHeight - el.clientHeight - el.scrollTop > 2 + parseFloat(getComputedStyle(el).paddingBottom), up = el.scrollTop > 2;
    let foot = dn && el === this.listEl ? r.bottom - (chip.offsetHeight + 4) * k : r.bottom, head = r.top, soft = moving;   // (the detail's chip is beside Back, under the page)
    el.classList.toggle('more-dn', dn); el.classList.toggle('more-up', up); el.classList.toggle('moving', moving);
    chip.classList.toggle('on', dn); this.listEl.parentNode.classList.toggle('up-' + chip.dataset.for, up);
    if (!moving && (dn || up)) {
      const L = this.lines(el).filter((q) => q.height <= TALL * k && q.bottom > r.top && q.top < r.bottom), least = 28 * k, ask = el.querySelector('.jask, .frame-letter, .jwenna');
      const cut = (y) => L.filter((q) => q.top < y - k && q.bottom > y + k);
      for (let c, y = foot; dn && (c = cut(y)).length;) { y = Math.min(...c.map((q) => q.top)); if (y < r.top + least) break; foot = y; }   // (something is left of the shortest page)
      if (ask) { const q = ask.getBoundingClientRect(); soft = q.top < foot - k && q.bottom > foot + k; }   // (paper that goes on is not cut off sharp)
      for (let c, y = head; up && (c = cut(y)).length;) { y = Math.max(...c.map((q) => q.bottom)); if (y > foot - least) break; head = y; }
    }
    el.dn = (r.bottom - foot) / k; el.up = (head - r.top) / k; el.at = moving ? null : el.scrollTop;
    el.classList.toggle('soft', soft); el.style.setProperty('--dn', el.dn.toFixed(1) + 'px'); el.style.setProperty('--up', el.up.toFixed(1) + 'px');
  }
  /** is height y of the screen in what is left out at either end of page el (cue)? It looks like blank paper */
  leftOut(el, y) { const r = el.getBoundingClientRect(); return y > r.bottom - (el.dn || 0) || y < r.top + (el.up || 0); }
  /** the Tree's card on a short page (the painted cover) is below the fold: bring it up, then the answer when there is one */
  showAsk() {
    const D = this.detEl;
    for (const e of [D.querySelector('.jask'), D.querySelector('.jask .janswer')]) if (e) e.scrollIntoView({ block: 'nearest' });
    this.stop = Math.min(this.stop, D.scrollTop); this.cue(D);
  }
  /** the boxes on page el that are not to be cut: its rows, headings, pictures and buttons, and every line of its text */
  lines(el) {
    const out = [...el.querySelectorAll(WHOLE)].map((e) => e.getBoundingClientRect()), w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), R = document.createRange();
    if (el === this.detEl) for (let n; (n = w.nextNode());) if (n.data.trim()) { R.selectNodeContents(n); out.push(...R.getClientRects()); }
    return out;
  }
  /** bring the list's rows from i to j into view, as many as there is room for, i above all: it is whole wherever it can be */
  reveal(i, j = i) {
    const L = this.listEl, was = L.scrollTop, row = (n) => L.querySelector(`.jrow[data-i="${n}"]`), e = row(i);
    for (const n of j === i ? [i] : [j, i]) { const q = row(n); if (q) q.scrollIntoView({ block: 'nearest' }); }
    if (!i && !j) L.scrollTop = 0;   // (the first row's heading with it)
    this.cue(L);
    if (e && L.offsetHeight && L.classList.contains('more-dn')) {   // but on a phone held sideways the headings may leave it no room above the chip: up past them, then
      const r = L.getBoundingClientRect(), q = e.getBoundingClientRect(), k = r.height / L.offsetHeight || 1;
      const over = Math.min((q.bottom - r.bottom) / k + this.chips.get(L).offsetHeight + 4, (q.top - r.top) / k);
      if (over > 0.5) { L.scrollTop += Math.ceil(over); this.cue(L); }
    }
    if (i === j && L.scrollTop > was && L.up > 0) { L.scrollTop += L.up; this.cue(L); }   // down the list: a whole row at its head too
  }
  get def() { return TABS.find((d) => d.id === this.tab) || null; }
  setTab(id) {
    this.tab = id; this.sel = 0; this.f = -1;
    this.tabsEl.querySelectorAll('.jtab').forEach((b) => b.classList.toggle('on', b.dataset.t === id));
    this.listEl.scrollTop = 0; this.detEl.scrollTop = 0;
    this.render();
    this.begin();
  }
  /** a tab just opened begins on its first row, or where it says (begin) */
  begin() { const d = this.def; this.reveal(this.sel); if (d && d.begin) d.begin(this); this.cue(); }
  /** re-render the list and the selected row's detail (after Track: the pin moves) */
  render() {
    const d = this.def, S = this.S;
    this.rows = d ? d.render(S, this.listEl, this) || [] : [];
    this.select(Math.min(this.sel, Math.max(0, this.rows.length - 1)));
    this.card.classList.toggle('jnone', !this.rows.length);
  }
  /** a detail button changed the save (Track): redraw, keep the row and the focus, refresh the HUD's way-finding */
  changed() { const f = this.f; this.render(); this.f = Math.min(f, this.btns.length - 1); this.mark(); this.ui.markersDirty = true; }
  /** redraw only the selected row's detail, keeping the focused button (Ask the Tree: nothing in the save changed) */
  redetail() { const f = this.f; this.select(this.sel); this.f = Math.min(f, this.btns.length - 1); this.mark(); }
  select(i) {
    const moved = i !== this.sel;
    this.sel = i;
    const d = this.def, r = this.rows[i];
    this.detEl.after(this.marginEl);
    this.detEl.innerHTML = '';
    if (moved) this.detEl.scrollTop = 0;
    if (d && r) d.select(r, this.detEl, this.S, this);
    this.marginEl.textContent = (d && r && d.margin && d.margin(r, this.S)) || marginNote(this.S, this.tab);
    this.btns = [...this.detEl.querySelectorAll('button.btn')];
    if (this.f >= this.btns.length) this.f = this.btns.length - 1;
    this.mark();
    this.fitPage();
    this.reveal(i);
  }
  mark() {
    this.listEl.querySelectorAll('.jrow').forEach((e) => { e.classList.toggle('sel', +e.dataset.i === this.sel); e.classList.toggle('foc', +e.dataset.i === this.sel && this.f < 0); });
    this.btns.forEach((b, i) => b.classList.toggle('sel', i === this.f));
  }
  foot() {
    const dev = deviceKind(), side = this.long ? 'scroll' : 'buttons';
    this.footEl.innerHTML = fmtKeys(dev === 'touch' ? '' : dev === 'pad' ? `↑↓ choose · ◂▸ ${side} · {ok} pick · {tabPrev} {tabNext} tabs · {back} close`
      : `↑↓ choose · ←→ ${side} · {ok} pick · {tabPrev} {tabNext} tabs · {journal} close`, { html: true });
  }
  /** one frame of menu input → 'close' (back, the journal key: UI closes it), 'map' ({tabPrev} on the first tab, opened
   *  from the map card) or null */
  input(input, dt) {
    const o = this.nav.read(input, dt);
    if (o.back || input.menuPressed('journal')) return 'close';
    const d = this.def;
    if (d && d.input && d.input(o, this)) return null;
    const ti = this.tabs.findIndex((x) => x.id === this.tab);
    if (o.prev) {
      if (ti > 0) { this.setTab(this.tabs[ti - 1].id); uiSfx('uiTab'); } else if (this.from === 'map') return 'map';
      return null;
    }
    if (o.next) { if (ti >= 0 && ti < this.tabs.length - 1) { this.setTab(this.tabs[ti + 1].id); uiSfx('uiTab'); } return null; }
    if (o.y && this.rows.length) { const n = this.rows.length; this.select((((this.sel + o.y) % n) + n) % n); uiSfx('uiMove'); }
    if (o.x) {
      const f = Math.max(-1, Math.min(this.btns.length - 1, this.f + o.x));
      // with buttons: right from the last of them goes on down the page, and left comes back up to it (`stop`: where the page lay) first
      const D = this.detEl, at = D.scrollTop, on = this.f >= 0 && this.f === this.btns.length - 1;
      if (this.long || (on && (o.x > 0 || at > this.stop + 1))) { D.scrollTop = Math.max(this.long || o.x > 0 ? 0 : this.stop, at + o.x * 60); this.cue(D); }
      else if (f !== this.f) {
        this.f = f; this.mark(); uiSfx('uiMove');
        if (f < 0) D.scrollTop = 0; else this.btns[f].scrollIntoView({ block: 'nearest' });
        this.stop = D.scrollTop; this.cue(D);
      }
    }
    if (o.ok) {
      if (this.f < 0) {
        if (d && d.pick && d.pick(this.rows[this.sel], this.S, this)) return null;
        if (this.btns.length) { this.f = 0; this.mark(); uiSfx('uiMove'); this.btns[0].scrollIntoView({ block: 'nearest' }); this.stop = this.detEl.scrollTop; this.cue(this.detEl); }
      } else if (this.btns[this.f]) this.btns[this.f].click();
    }
    return null;
  }
}
