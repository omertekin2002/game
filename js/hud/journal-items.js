// Hoot's Field Notes, the Items tab (S-037b; docs/roadmap/bible/systems.md#journal and #items-tools): "what do I have?"
// over js/items.js. Registered with the journal frame (js/hud/journal.js registerTab); js/ui.js imports this module.
//  Sections, in this order: Tools (the 10 slots of TOOL_ORDER as tiles: an owned tool shows its icon and name, an unowned
//    slot a dashed leaf outline and no name), Key items (kind key and delivery, plus view items whose `show` holds: the
//    carried Starseeds), Consumables (the potion view, always listed with its count; later buns), Upgrades (the sword
//    view), Keepsakes (kinds trim, S-303, and sticker, an earned gift, S-158a, and a furnishing from a prize chest, S-086a; the section shows only once one is owned).
//  Rows: the owned tools and every listed item; empty tool slots are not rows. Detail: a 128 px icon, the name, the desc,
//    the stat line (its {n} is the count), and for an equippable tool the hint "Press {tool} to use it." with the
//    Equipped chip or an Equip button; for a page of the Lamplighters' Book (an item that `collect`s a letter, S-091) a Read button, which opens its card over the journal
//    as the Lore tab does (a pick of its row reads it too). Picking an owned equippable tool (Enter / {interact} on it, a click or tap on its
//    tile, or Equip) equips it (items.equip) and the HUD tool slot updates at once.
//  Icons: the item's `icon` ('sheet:cell', js/hud/icons.js); the section's glyph when it is absent.
import * as items from '../items.js';
import { hasLetter, letterRows } from '../content/letters.js';
import { t } from '../text/index.js';
import { fmtKeys, esc } from './keys.js';
import { iconHtml } from './icons.js';
import { registerTab } from './journal.js';
import { uiSfx } from './sound.js';

const GLYPH = { tools: '✦', key: '❖', consumables: '♥', upgrades: '⚔', keepsakes: '✿' };
const { ITEM_SECTIONS, journalItems: itemsTab } = items;

const name = (S, id) => t(items.itemText(S, id, 'name') || 'item.' + id + '.name');
const stat = (S, id) => { const s = items.itemText(S, id, 'stat'); return s ? t(s, { n: items.count(S, id) }) : ''; };
/** the icon: the first sword has its own (items.js knows the Shiny one's) */
const icon = (S, id) => (id === 'sword' && items.count(S, id) < 2 ? 'sword_steel' : items.item(id).icon);
const equippable = (S, id) => items.EQUIPPABLE.includes(id) && items.has(S, id);

/** equip row's tool when it can be (an owned equippable tool, not equipped yet) → true when it changed */
function equipRow(r, S, J) {
  if (!r || r.sec !== 'tools' || !equippable(S, r.id) || items.equipped(S) === r.id) return false;
  if (!items.equip(S, r.id)) return false;
  uiSfx('uiSelect');
  if (J.ui && J.ui.updateHud) J.ui.updateHud(S, true);   // the HUD tool slot shows it at once
  J.changed();
  return true;
}

/** the letter an item is the page of (js/content/letters.js), or null */
function letterOf(id) {
  const c = items.item(id)?.collect, r = c ? letterRows(c[0]).find((q) => q.key === c[1]) : null;
  return r && hasLetter(r) ? r : null;
}

registerTab({
  id: 'items',
  icon: 'icons_journal:tab_items',
  glyph: '▣',
  visible: () => true,
  render(S, el) {
    const L = itemsTab(S), rows = [], eq = items.equipped(S);
    let html = `<div class="jsec">${esc(t('ui.journal.sec.tools'))}</div><div class="jtools">`;
    for (const id of L.tools) {
      if (!id) { html += '<div class="jslot"><span class="jleaf" aria-hidden="true"></span></div>'; continue; }
      const i = rows.push({ id, sec: 'tools' }) - 1;
      html += `<div class="jrow jtool${id === eq ? ' eq' : ''}" data-i="${i}" data-id="${esc(id)}" role="button">${iconHtml(items.item(id).icon, GLYPH.tools, 'jtic')}<span class="jtn">${esc(name(S, id))}</span></div>`;
    }
    html += '</div>';
    for (const sec of ITEM_SECTIONS.slice(1)) {
      if (!L[sec].length) continue;
      html += `<div class="jsec">${esc(t('ui.journal.sec.' + sec))}</div>`;
      for (const id of L[sec]) {
        const i = rows.push({ id, sec }) - 1, st = stat(S, id);
        html += `<div class="jrow jitem" data-i="${i}" data-id="${esc(id)}" role="button">${iconHtml(icon(S, id), GLYPH[sec], 'jiic')}<span class="jrt"><span class="jtt">${esc(name(S, id))}</span>${st ? `<span class="jist">${esc(st)}</span>` : ''}</span></div>`;
      }
    }
    el.innerHTML = html;
    return rows;
  },
  select(r, el, S, J) {
    const it = items.item(r.id);
    if (!it) return;
    const desc = items.itemText(S, r.id, 'desc'), st = stat(S, r.id), tool = r.sec === 'tools' && items.EQUIPPABLE.includes(r.id), on = items.equipped(S) === r.id, page = letterOf(r.id);
    el.innerHTML = `<div class="jitop">${iconHtml(icon(S, r.id), GLYPH[r.sec] || '✦', 'jibig')}<div class="jitxt"><h3 class="jdt">${esc(name(S, r.id))}</h3>${on ? `<span class="jchip eqp">${esc(t('ui.journal.equipped'))}</span>` : ''}</div></div>`
      + `${desc ? `<p class="jstep jdesc">${esc(fmtKeys(t(desc)))}</p>` : ''}${st ? `<p class="jstat">${esc(st)}</p>` : ''}`
      + `${tool ? `<p class="jhint">${esc(fmtKeys(t('ui.journal.tooluse')))}</p>` : ''}`
      + `${tool && !on ? `<div class="jbtns"><button class="btn sm" data-a="equip">${esc(t('ui.journal.equip'))}</button></div>` : ''}`
      + `${page ? `<div class="jbtns"><button class="btn sm jreplay" data-a="read">${iconHtml('icons_journal:letters', '✉', 'jbico')}<span class="jbl">${esc(t('ui.lore.reread'))}</span></button></div>` : ''}`;
    const b = el.querySelector('[data-a="equip"]');
    if (b) b.addEventListener('click', () => { J.f = -1; equipRow(r, S, J); });
    const a = el.querySelector('[data-a="read"]');
    if (a) a.addEventListener('click', () => J.ui.openLetter(page.kind, page.n));
    if (page && J.ui.letter) J.ui.letter.warm();
  },
  /** a pick on the list (a click, {ok}): an owned equippable tool is equipped, a page is read */
  pick(r, S, J) { const page = letterOf(r.id); return page ? !!J.ui.openLetter(page.kind, page.n) : equipRow(r, S, J); },
});
