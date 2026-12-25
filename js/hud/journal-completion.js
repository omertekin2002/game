// Hoot's Field Notes, the Completion tab (S-074; docs/roadmap/bible/systems.md#completion): what is left, land by land, from
// js/completion.js completionV2 over js/realms/stats.js. Read-only over the save. Registered with the journal frame
// (js/hud/journal.js registerTab); js/ui.js imports this module.
//  List: the whole percentage (the tracker's), then a group for each land that is out and "Whole game" for the rows of no
//    land. A group's heading shows its share and folds and unfolds with a pick ({ok}, a click, a tap); under it a row for
//    each kind, "Chests 9/14". The land Pip is in and Whole game start unfolded. What is folded is kept in memory, per save
//    object (FOLDS), and never saved. The tab begins on the land Pip is in, its rows in view (begin).
//  A land Pip has not been to says "Not yet visited" and counts all the same.
//  Detail: of a row, its picture, its count and what counts; of a group, its share and, in two columns, how many each row not
//    full yet has still to go.
//  Pictures: icons_collect cells (else the shipped icon the tracker uses), with the cell's glyph as the fallback; a land's
//    roundel is the icons_lands cell of its id (S-080), a dot in its colour until there is one.
//  A full row or group has a ✓ too, so "complete" never rests on colour alone.
import { G } from '../core.js';
import { completionV2, landOf } from '../completion.js';
import { REALMS } from '../realms/index.js';
import { STATS } from '../realms/stats.js';
import { t } from '../text/index.js';
import { esc } from './keys.js';
import { CELL_GLYPH, iconHtml, loadSheet } from './icons.js';
import { registerTab } from './journal.js';
import { uiSfx } from './sound.js';

const cell = (name) => ['icons_collect:' + name, CELL_GLYPH['icons_collect:' + name]];
/** a row's picture and its fallback glyph */
const ICON = {
  chests: cell('chest'), keepsakes: cell('keepsake'), acorns: cell('acorn'), hollows: cell('hollow'), vistas: cell('vista'), regions: cell('region'),
  benches: cell('bench'), toolFinds: cell('gem_bag'), guardians: ['icon_woods', '!'], errands: ['shell_deco', '✿'],
  story: cell('crown_lantern'), hearts: ['heart_container', '♥'], side: ['icons_journal:tab_quests', '✎'], activities: ['icons_journal:tab_completion', '✿'],
  plushies: cell('plushie_shelf'), rematches: ['act_swing', '⚔'], dreams: cell('dream'), bestiary: ['icons_journal:tab_bestiary', '♞'],
  bottles: cell('bottle'), logs: cell('lamp_log'), fish: cell('fish'),
};
/** a land's dot until its roundel is there */
const DOT = { home: '#7fae5a', cloudbell: '#a48ad8' };
const GAME = 'game';   // the group of the rows that belong to no land

const FOLDS = new WeakMap();   // save object → Map(group id → unfolded)
const folds = (S) => { let m = FOLDS.get(S); if (!m) FOLDS.set(S, (m = new Map())); return m; };
/** is group id unfolded for save S: as the player left it, else the land Pip is in and the whole game */
const here = () => landOf(REALMS, (G.world && G.world.realm) || 'home');
const open = (S, id) => folds(S).get(id) ?? (id === GAME || id === here());
/** the heading of group id on J's list into view, and as many of its rows as there is room for */
const show = (J, id) => J.reveal(J.rows.findIndex((x) => x.group.id === id), J.rows.findLastIndex((x) => x.group.id === id));

const groupName = (id) => (id === GAME ? t('ui.comp.game') : REALMS[id].name);
/** a group's share in whole percent: 100 only when it is full */
const share = (g) => (g.full ? 100 : Math.min(99, Math.floor((100 * g.found) / g.total)));
const badge = (id, cls) => (id === GAME ? iconHtml('icons_journal:tab_completion', '✿', cls)
  : `<span class="jcland" style="color:${DOT[id] || '#c98b4b'}">${iconHtml('icons_lands:' + id, '●', cls)}</span>`);
const tick = (full) => (full ? '<i class="jctok" aria-hidden="true">✓</i>' : '');

registerTab({
  id: 'completion',
  icon: 'icons_journal:tab_completion',
  glyph: '✿',
  visible: () => true,
  render(S, el) {
    loadSheet('icons_collect');
    const c = completionV2(S, STATS, REALMS), rows = [];
    let html = `<div class="jbcount">${c.done ? '★ ' : ''}${esc(t('ui.comp.total', { n: c.pct }))}</div>`;
    for (const g of [...c.groups, { id: GAME, visited: true, ...c.game }]) {
      const on = open(S, g.id), i = rows.push({ group: g }) - 1;
      html += `<div class="jrow jcgroup${g.full ? ' full' : ''}" data-i="${i}" data-g="${esc(g.id)}" role="button" aria-expanded="${on}">${badge(g.id, 'jcico')}`
        + `<span class="jrt"><span class="jtt">${esc(groupName(g.id))}</span>${g.visited ? '' : `<span class="jist">${esc(t('ui.comp.unvisited'))}</span>`}</span>`
        + `<span class="jcn">${tick(g.full)}${share(g)}%<i class="jcfold" aria-hidden="true">${on ? '▾' : '▸'}</i></span></div>`;
      if (!on) continue;
      for (const r of g.rows) {
        const j = rows.push({ group: g, row: r }) - 1;
        html += `<div class="jrow jcrow${r.full ? ' full' : ''}" data-i="${j}" data-k="${r.k}" role="button">${iconHtml(...ICON[r.k], 'jcico')}`
          + `<span class="jrt"><span class="jtt">${esc(t('ui.comp.' + r.k))}</span></span><span class="jcn">${tick(r.full)}${r.found}/${r.total}</span></div>`;
      }
    }
    el.innerHTML = html;
    return rows;
  },
  select({ group: g, row: r }, el) {
    const name = groupName(g.id);
    if (r) {
      el.innerHTML = `<div class="jcpage"><div class="jitop">${iconHtml(...ICON[r.k], 'jibig jcpic')}<div class="jitxt"><h3 class="jdt">${esc(t('ui.comp.' + r.k))}</h3><span class="jchip realm">${esc(name)}</span>`
        + `<p class="jstat">${tick(r.full)}${esc(t('ui.best.count', { n: r.found, total: r.total }))}</p></div></div><p class="jstep jcsay">${esc(t(`ui.comp.${r.k}.d`))}</p></div>`;
      return;
    }
    const left = g.rows.filter((x) => !x.full).map((x) => `<li>${iconHtml(...ICON[x.k], 'jcico')}<span>${esc(t('ui.comp.' + x.k))}</span><b>${x.total - x.found}</b></li>`).join('');
    el.innerHTML = `<div class="jcpage"><div class="jitop">${badge(g.id, 'jcbig')}<div class="jitxt"><h3 class="jdt">${esc(name)}</h3>${g.visited ? '' : `<span class="jist">${esc(t('ui.comp.unvisited'))}</span>`}`
      + `<p class="jstat">${tick(g.full)}${esc(t(g.full ? 'ui.comp.full' : 'ui.comp.share', { n: share(g) }))}</p></div></div>${left ? `<div><p class="jctogo">${esc(t('ui.comp.togo'))}</p><ul class="jcleft">${left}</ul></div>` : ''}</div>`;
  },
  /** a pick on a group's heading folds or unfolds it; unfolded, as much of it as there is room for is brought into view */
  pick(r, S, J) {
    if (!r || r.row) return false;
    const id = r.group.id, on = !open(S, id);
    folds(S).set(id, on);
    uiSfx('uiMove');
    J.render();
    if (on) show(J, id);
    return true;
  },
  begin(J) {
    const i = J.rows.findIndex((x) => x.group.id === here());
    if (i > 0) { J.select(i); show(J, here()); }
  },
});
