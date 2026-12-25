// The letter card (S-075a; docs/roadmap/bible/systems.md#dialogue frame `letter`, lore.md#rules 4 and 6): one sheet of paper
// in the middle of the screen, a bottle's letter in its writer's hand or a page of the Lamplighters' Book in their print.
// UI builds one LetterCard over #lettercard .card and opens it with ui.openLetter(kind, n, { onClose }) from play (a bottle
// opened, a log read: js/letters-mod.js) or from the journal's Lore tab (Read again): the world pauses like under any menu.
//  - The sheet is 3:4 and everything on it is measured in its width (--lw, styles.css), so it reads the same at every size;
//    a long page (or a phone held sideways) scrolls. {ok} turns the page down to its end, then folds it up; {back} at once.
//    The key hints say which it will do. The pickup feed waits while a card is up (js/ui.js frame): nobody reads it then.
//  - The papers are the paintings ui_letter_paper (cut out along its torn edge, tinted toward the row's `paper`) and
//    ui_logpage. warm() asks for them, once: as Pip comes near a letter (js/letters-mod.js) or the bottle shelf
//    (js/lighthouse-mod.js), as the Lore tab lists a found one (js/hud/journal-lore.js), and at the latest as a card opens.
//    Until they are here, or without them, the sheets are plain CSS.
//  - *words* between asterisks are italic (lore.md#rules 1). data-paper is the colour the ink is read on (hud.audit()).
import { Assets } from '../assets.js';
import { letterRow, letterText } from '../content/letters.js';
import { t } from '../text/index.js';
import { deviceKind, esc, fmtKeys } from './keys.js';
import { uiSfx } from './sound.js';

/** kind → its painting (manifest `ui` key) */
export const PAPERS = { bottle: 'ui_letter_paper', log: 'ui_logpage' };
/** the log page's own colour (its painting's, and the plain page's) */
const PAGE = '#efe6d0';
/** a press this soon after it opens is the one that opened it (s) */
const HOLD = 0.25;
const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
/** text as it is written on paper: escaped, *these words* leaning */
export const inked = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');

export class LetterCard {
  constructor(card, ui) {
    this.card = card; this.ui = ui; this.t = 0; this.row = null;
    this.art = {};   // kind → 'loading' | 'ok' | 'none'
    this.said = '';   // what the key hints say now: device, scrolls, more below
    this.view = card.querySelector('.lview'); this.foot = card.querySelector('.fkeys');
    card.querySelector('[data-close]').addEventListener('click', () => ui.closeMenu());
  }
  /** ask for the two paintings (once); a sheet already open wears its own as it lands */
  warm() {
    for (const kind of Object.keys(PAPERS)) {
      if (this.art[kind]) continue;
      const u = Assets.url('ui', PAPERS[kind]);
      this.art[kind] = u ? 'loading' : 'none';
      if (!u) continue;
      const im = new Image();
      im.onload = () => { this.art[kind] = 'ok'; this.card.style.setProperty('--art-' + kind, `url("${u}")`); this.paint(); };
      im.onerror = () => { this.art[kind] = 'none'; Assets.missing.push(`ui.${PAPERS[kind]} (failed)`); };
      im.src = u;
    }
  }
  paint() { const e = this.view.firstElementChild; if (e && this.row) e.classList.toggle('painted', this.art[this.row.kind] === 'ok'); }
  /** put letter n of `kind` on the card → false when there is no such letter in the game */
  show(kind, n) {
    const r = letterRow(kind, n), T = letterText(r);
    if (!T) return false;
    this.warm();
    this.row = r; this.t = 0; this.said = '';
    const paper = kind === 'bottle' ? r.paper : PAGE;
    this.view.innerHTML = `<article class="lsheet frame-letter ${kind === 'bottle' ? 'lpaper hand_' + r.hand : 'lpage'}" style="--paper:${paper};--wash:${paper}99" data-paper="${rgb(paper)}">`
      + `<h3 class="ltitle">${inked(T.head)}</h3><div class="ltext">${T.body.map((p) => `<p>${inked(p)}</p>`).join('')}</div>${T.sign ? `<p class="lsign">${inked(T.sign)}</p>` : ''}</article>`;
    this.view.scrollTop = 0;
    this.paint();
    return true;
  }
  /** how much of the page is still below (px): 0 when all of it shows */
  below() { const v = this.view, d = v.scrollHeight - v.clientHeight - v.scrollTop; return d > 2 ? d : 0; }
  /** the key hints, once the card is laid out and whenever they change (the page's end reached, another device): with more of
   *  the page below, {ok} reads on and only {back} closes */
  hints() {
    const dev = deviceKind(), long = this.view.scrollHeight - this.view.clientHeight > 2, more = this.below() > 0, said = dev + long + more;
    if (said === this.said) return;
    this.said = said;
    const close = t('ui.letter.close').toLowerCase();
    this.foot.innerHTML = fmtKeys(dev === 'touch' ? '' : (long ? '↑↓ scroll · ' : '') + (more ? `{ok} ${t('ui.letter.more')} · {back} ${close}` : (dev === 'pad' ? '{back} ' : '{interact} ') + close), { html: true });
  }
  scroll(k) { this.view.scrollTop += k * this.view.clientHeight; uiSfx('uiMove'); }
  /** one frame of menu input → true: close it */
  input(input, dt) {
    this.t += dt;
    this.hints();
    const nav = input.menuNav();
    if (nav) this.scroll(nav * 0.3);
    if (this.t < HOLD) return false;
    if (input.cancel()) return true;
    if (!(input.menuPressed('interact') || input.menuPressed('jump') || (input.menuPressed('attack') && input.lastDevice !== 'mouse'))) return false;
    if (this.below()) { this.scroll(0.8); return false; }
    return true;
  }
}
