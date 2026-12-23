// The seated card (S-080, js/travel-mod.js): where a Lamplighter bench can take Pip, at the side of the view he is enjoying
// (ui.menu 'bench'; no backdrop). A row travels; Esc / B, the last button or a click beside the card gets up.
// It opens on "Get up", and its buttons sleep for GRACE s: whoever taps Use a few times to sit down is not off to another bench
// before he has read a word ({interact} stands up while sitting, systems.md#benches).
import { MenuList, Nav } from './menus.js';
import { deviceKind, esc, fmtKeys } from './keys.js';
import { iconHtml } from './icons.js';
import { uiSfx } from './sound.js';
import { t } from '../text/index.js';

/** no button of the card answers in its first GRACE seconds */
export const GRACE = 0.25;

export class BenchCard {
  constructor(ui, go) {
    this.ui = ui; this.go = go; this.nav = new Nav(); this.list = null; this.rows = []; this.t = 0;
    const el = (this.el = ui.overlay('benchcard', '<section class="card panel" role="dialog" aria-modal="true"><h2></h2><p class="small bsub"></p><p class="bno"></p><div class="blist"></div><div class="bfoot"></div><div class="small fkeys"></div></section>'));
    ui.root.insertBefore(el, ui.fadeEl);   // (under a fade, as every card)
    const q = (s) => el.querySelector(s);
    this.card = q('.card'); this.name = q('h2'); this.sub = q('.bsub'); this.no = q('.bno'); this.box = q('.blist'); this.foot = q('.bfoot'); this.keys = q('.fkeys');
    // a press and click beside the card, both, once it is open (the touch that sat him down ends on it)
    el.addEventListener('pointerdown', (e) => { this.armed = e.target === el; });
    el.addEventListener('click', (e) => { if (this.armed && e.target === el) this.leave(); this.armed = false; });
  }
  leave() { if (this.ui.menu === 'bench') this.ui.closeMenu(); }
  /** bench b, its rows (travel.js travelMenu) and why none of them may be used now (travelBlock) */
  open(b, rows, why) {
    const others = rows.filter((r) => r.id !== b.id);
    this.rows = rows;
    this.name.textContent = b.name;
    this.sub.textContent = t('ui.travel.rested');
    this.no.textContent = why ? t('ui.travel.no.' + why) : others.length ? '' : t('ui.travel.none');
    let html = '', group = null;
    rows.forEach((r, i) => {
      if (r.group && r.group !== group) html += `<div class="bgroup">${esc(t('ui.travel.' + (group = r.group)))}</div>`;
      const here = r.id === b.id;
      html += `<button class="btn sm brow${here ? ' here' : ''}" data-r="${i}"${here || why ? ' disabled' : ''}>${iconHtml(/^b\d|:b\d/.test(r.id) ? 'icons_hud:marker_bench' : r.id === 'jetty' ? 'icons_hud:marker_jetty' : 'icon_tree', r.id === 'tree' ? '✿' : r.id === 'jetty' ? '≈' : '@', 'bico')}<span>${esc(r.label)}</span>${here ? `<small>${esc(t('ui.travel.here'))}</small>` : ''}</button>`;
    });
    this.box.innerHTML = html;
    this.foot.innerHTML = `<button class="btn sm bup">${esc(t('ui.travel.up'))}</button>`;
    const dev = deviceKind();
    this.keys.innerHTML = dev === 'touch' ? '' : fmtKeys(t(others.length && !why ? 'ui.travel.keys' : 'ui.travel.keys.up'), { html: true });
    this.list = new MenuList([...this.box.querySelectorAll('.brow'), this.foot.firstChild], (i) => {
      if (this.ui.menu !== 'bench' || this.t < GRACE) return;
      if (this.rows[i]) this.go(this.rows[i]); else this.leave();   // (the last button gets up)
    });
    this.list.sel = this.list.btns.length - 1;
    this.list.mark();
    this.armed = false; this.t = 0;
    this.ui.menu = 'bench';
    this.ui.showOverlay(this.el, true);
    this.box.scrollTop = 0;
    uiSfx('uiOpen');
  }
  close() { this.ui.showOverlay(this.el, false); }
  input(input, dt) {
    this.t += dt;
    const o = this.nav.read(input, dt);
    if (o.back || input.menuPressed('pause') || input.menuPressed('map')) { this.leave(); return; }
    if (o.y) { this.list.move(o.y); const b = this.list.btns[this.list.sel]; if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest' }); }
    if (o.ok) this.list.pick();
  }
}
