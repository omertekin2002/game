// Hoot's Field Notes, the Bestiary tab (S-046, ENGINE F26; docs/roadmap/bible/creatures.md#bestiary, art-audio.md#cards):
// a naturalist's notebook of everything Pip has met, in Hoot's words (kind and often wrong) with Clover's crayon tip (the
// real one). Read-only over the save: js/bestiary-mod.js records, js/bestiary.js holds the rules. Registered with the
// journal frame (js/hud/journal.js registerTab); js/ui.js imports this module.
//  List: the header counter "{n} of {total}" (entries poofed or calmed at least once), then Creatures and Guardians in
//    entries() order. An unseen entry reads "???".
//  Detail: the painted card (card_<id>, 256 px in a CSS frame: cream mat, 3 px #5a3e2b rounded border); unseen, the card
//    is a silhouette (filter: brightness(0) opacity(.25)) and "???" with nothing else. Seen: the name, the land chips,
//    Hoot's note, Clover's crayon (only after the first poof or calm: steps/M05-M08.md R18) and the counts ("Seen",
//    "Poofed × n" for a creature, "Calmed × n" for a guardian).
//  Card fallback (F-canvas; ?noassets, a 404): a #f4e9c4 cream disc (home has no land swatch: js/realms/palettes.js) with
//    the creature's shipped sprite (sprites.<id>, a boss its def's model sprite), or its initial ("?" unseen) without one.
import { spriteUrl } from '../core.js';
import { Assets } from '../assets.js';
import { BOSS_DEFS } from '../boss/rules.js';
import { count, entries, seen, tally } from '../bestiary.js';
import { has, t } from '../text/index.js';
import { esc } from './keys.js';
import { REALM_TEXT, registerTab } from './journal.js';

const SECS = [['enemy', 'ui.best.creatures'], ['boss', 'ui.best.guardians']];

/** the sprite the fallback card shows: a creature's own, a boss's model sprite */
const spriteKey = (e) => (e.kind === 'boss' ? (BOSS_DEFS[e.key] && BOSS_DEFS[e.key].model) || e.key : e.key);

/** the card's art (the painting once seen, else the transparent sprite silhouette or initial; without art, the cream disc) for entry e; known: seen */
export function cardHtml(e, known) {
  const ini = esc(known ? (String(e.name).trim()[0] || '?').toUpperCase() : '?'), su = spriteUrl(spriteKey(e));
  const fb = `<span class="jbfb${su ? '' : ' noimg'}">${su ? `<img src="${esc(su)}" alt="" draggable="false" onerror="this.parentNode.classList.add('noimg');this.remove()">` : ''}<b>${ini}</b></span>`;
  const u = known ? Assets.url('ui', e.card) : null;
  // the painting sits over the disc once seen (opaque webps cannot silhouette); a failed load removes it and the disc shows
  const img = u ? `<img class="jbimg" src="${esc(u)}" alt="" draggable="false" onerror="this.parentNode.classList.add('fb');this.remove()">` : '';
  return `<div class="jbcard${known ? '' : ' unseen'}${u ? '' : ' fb'}" data-card="${esc(e.card)}"><div class="jbart">${fb}${img}</div></div>`;
}

const text = (id) => (id && has(id) ? t(id) : '');

registerTab({
  id: 'bestiary',
  icon: 'icons_journal:tab_bestiary',
  glyph: '♞',
  visible: () => true,
  render(S, el) {
    const E = entries(), rows = [], { n, total } = tally(S);
    let html = `<div class="jbcount">${esc(t('ui.best.count', { n, total }))}</div>`;
    for (const [kind, title] of SECS) {
      const list = E.filter((e) => e.kind === kind);
      if (!list.length) continue;
      html += `<div class="jsec">${esc(t(title))}</div>`;
      for (const e of list) {
        const known = seen(S, e.key), i = rows.push({ ...e, known }) - 1;
        html += `<div class="jrow jbest${known ? '' : ' dim'}" data-i="${i}" data-key="${esc(e.key)}" role="button"><span class="jrt"><span class="jtt">${esc(known ? e.name : t('ui.best.unknown'))}</span></span></div>`;
      }
    }
    el.innerHTML = html;
    return rows;
  },
  select(r, el, S) {
    const known = seen(S, r.key), n = count(S, r.key);
    if (!known) { el.innerHTML = `${cardHtml(r, false)}<h3 class="jdt">${esc(t('ui.best.unknown'))}</h3>`; return; }
    const chips = r.lands.map((l) => `<span class="jchip realm">${esc(REALM_TEXT(l))}</span>`).join('');
    const hoot = text(r.hoot), clover = n > 0 ? text(r.clover) : '';
    const counts = [t('ui.best.seen')].concat(n > 0 ? [t(r.kind === 'boss' ? 'ui.best.calmed' : 'ui.best.poofed', { n })] : []);
    el.innerHTML = `${cardHtml(r, true)}<h3 class="jdt">${esc(r.name)}</h3><div class="jchips jblands">${chips}</div>`
      + (hoot ? `<p class="jstep jhoot">${esc(hoot)}</p>` : '')
      + (clover ? `<p class="crayon jclover">${esc(clover)}</p>` : '')
      + `<p class="jstat jbcounts">${counts.map(esc).join(' · ')}</p>`;
  },
});
