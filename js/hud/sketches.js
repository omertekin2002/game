// Hoot's vistas on the screen (S-076; docs/roadmap/bible/atlas-home.md#vistas): a sketch's picture anywhere in the HUD, the card
// that is drawn in the lower right while Pip sketches, and Hoot's Board as a card.
//  sketchHtml(v): the picture of a js/content/vistas.js row: its painting over a cream page with its name on it, which is what
//    shows when the painting is absent. sketchImage(v, cb): the same painting for a canvas (js/vistas-mod.js), null when absent.
//  SketchCard: show(v) (the pencil goes over the paper for DRAW s), hide(). js/vistas-mod.js times it.
//  BoardCard: show(S), top() once it is on the screen, input(input, dt) → true to close. A place for each of BOARD.slots views in id order: a sketched one is
//    pinned up with Hoot's caption under it; one whose easel stands somewhere Pip can go is a pencilled name; the rest are bare
//    cork. A phone has no room for the captions and the names: there the chosen place is shown large beside or under the cork.
import { Assets } from '../assets.js';
import { BOARD, VISTAS } from '../content/vistas.js';
import { REALMS } from '../realms/index.js';
import { STATS } from '../realms/stats.js';
import { openViews, sketched, tally } from '../vistas.js';
import { t } from '../text/index.js';
import { deviceKind, esc, fmtKeys } from './keys.js';
import { iconHtml } from './icons.js';
import { Nav } from './menus.js';
import { uiSfx } from './sound.js';

/** how long the pencil takes (s), as long as its sound (js/audio.js `sketch`), and how long the finished sketch stays */
export const DRAW = 1.2, STAY = 3;

const images = new Map();   // art key → { im, state: 'loading' | 'ok' | 'none', wait: [cb] }
/** view v's painting: cb(the loaded image, or null) at once or when it has landed */
export function sketchImage(v, cb = () => {}) {
  let r = images.get(v.art);
  if (!r) {
    const u = Assets.url('ui', v.art);
    images.set(v.art, (r = { im: null, state: u ? 'loading' : 'none', wait: [] }));
    if (u) {
      const im = new Image(), done = (ok) => { r.state = ok ? 'ok' : 'none'; r.im = ok ? im : null; for (const f of r.wait.splice(0)) f(r.im); };
      im.decoding = 'async';
      im.onload = () => done(true);
      im.onerror = () => { Assets.missing.push('ui.' + v.art + ' (failed)'); done(false); };
      im.src = u;
    }
  }
  if (r.state === 'loading') r.wait.push(cb); else cb(r.im);
}
export function sketchHtml(v) {
  const u = Assets.url('ui', v.art);
  return `<span class="vsk"><b>${esc(t(v.text))}</b>${u ? `<img src="${u}" alt="" draggable="false" onerror="this.remove()">` : ''}</span>`;
}

export class SketchCard {
  constructor(el, root) { this.el = el; this.root = root; el.classList.add('hidden'); }
  show(v) {
    this.el.innerHTML = `<div class="vpic">${sketchHtml(v)}<i class="vpencil"></i></div><b class="vname">${esc(t(v.text))}</b>`;
    this.el.classList.toggle('touch', deviceKind() === 'touch');
    this.el.classList.remove('hidden');
    this.root.classList.add('sketching');   // (on a phone the coach line steps aside for it: styles.css)
  }
  hide() { this.el.classList.add('hidden'); this.el.innerHTML = ''; this.root.classList.remove('sketching'); }
}

export class BoardCard {
  constructor(card, ui) {
    this.card = card; this.ui = ui; this.nav = new Nav(); this.sel = -1; this.named = []; this.up = new Set();
    card.innerHTML = `<div class="bhead"><h2>${esc(t('ui.vista.board'))}</h2><b class="bcount"></b></div><div class="bbody"><div class="bgrid"></div><div class="bside"><div class="blook"></div><p class="bnote"></p></div></div>
      <div class="cfoot"><span class="small fkeys"></span><button class="btn sm" data-close>Back</button></div>`;
    this.grid = card.querySelector('.bgrid');
    this.look = card.querySelector('.blook');
    this.grid.addEventListener('click', (e) => { const b = e.target.closest('.bslot[data-i]'); if (b) { this.pick(+b.dataset.i); uiSfx('uiMove'); } });
    card.querySelector('[data-close]').addEventListener('click', () => ui.closeMenu());
  }
  show(S) {
    const open = new Set(openViews(S, STATS, REALMS)), all = tally(S, STATS, REALMS);
    const cork = Assets.url('textures', 'prop_home_hoots_board');
    this.grid.style.backgroundImage = cork ? `url("${cork}")` : '';
    this.named = []; this.up = new Set();   // the places with something to choose, and of them the ones sketched
    let html = '';
    for (let i = 0; i < BOARD.slots; i++) {
      const v = VISTAS[i], on = !!v && sketched(S, v.id), known = !!v && open.has(v.id);
      if (on) this.up.add(i);
      if (on || known) this.named.push(i);
      html += on ? `<div class="bslot on" data-i="${i}">${sketchHtml(v)}<p>${esc(t(v.text + '.caption'))}</p></div>`
        : known ? `<div class="bslot known" data-i="${i}"><i>${esc(t(v.text))}</i></div>` : '<div class="bslot"></div>';
    }
    this.grid.innerHTML = html;
    const n = this.up.size;
    this.card.querySelector('.bcount').textContent = t('ui.vista.count', { n, total: BOARD.slots });
    const note = !n ? 'home.hoot.board.none' : n === BOARD.slots ? 'home.hoot.board.all' : null;
    this.card.querySelector('.bnote').innerHTML = (note ? `<q>${esc(t(note))}</q> ` : '') + (all.found < all.total ? `<span>${iconHtml('icons_collect:vista', '✐', 'bico')}${esc(t('ui.vista.board.hint'))}</span>` : '');
    this.pick(n ? [...this.up][0] : this.named[0] ?? -1);
    const d = deviceKind();
    this.card.querySelector('.fkeys').innerHTML = fmtKeys(d === 'touch' ? '' : d === 'pad' ? '◂▸ look · {back} back' : '←→ look · {pause} back', { html: true });
  }
  /** from its first row, or from the chosen place's when that is further down (a card that is not on the screen yet cannot scroll) */
  top() { this.grid.scrollTop = 0; this.reveal(); }
  reveal() { const e = this.grid.children[this.sel]; if (e && e.scrollIntoView) e.scrollIntoView({ block: 'nearest' }); }
  /** choose place i: the one shown large on a phone */
  pick(i) {
    this.sel = i;
    this.grid.querySelectorAll('.bslot').forEach((e, k) => e.classList.toggle('sel', k === i));
    const v = i >= 0 ? VISTAS[i] : null;
    this.look.innerHTML = !v ? '' : !this.up.has(i) ? `<span class="vsk vtodo"><b>${esc(t(v.text))}</b></span>` : `${sketchHtml(v)}<b>${esc(t(v.text))}</b><p>${esc(t(v.text + '.caption'))}</p>`;
    this.reveal();
  }
  input(input, dt) {
    const o = this.nav.read(input, dt), n = this.named.length, d = o.x || o.y;
    if (o.back || o.ok || input.menuPressed('pause')) return true;
    if (d && n > 1) { this.pick(this.named[(this.named.indexOf(this.sel) + d + n) % n]); uiSfx('uiMove'); }
    return false;
  }
}
