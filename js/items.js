// Items and tools (S-035a; docs/roadmap/bible/systems.md#items-tools). Pure: no Three.js, DOM or storage, so `bun test`
// covers it. One store for every item: the v8 container S.items ({ id: count 1-999 }, js/save.js), read and written only
// through give / take / has / count here (js/cond.js `give:` / `take:` call these too).
//  ITEMS: the registry, id → { id, kind, name, desc, stat, icon, stack, beat, tool, view, key, show, collect }. name / desc / stat
//    are text ids (js/text/en/items.js); `itemText` picks a sword level's `.2` ids. addItems(list) registers more (later
//    steps), and fills js/content/registry.js ITEM_IDS ({ stack, kind }) for the content lint.
//    `collect: [kind, key]`: giving it also marks that collectible as found (a Lamp Log handed over, S-075a).
//  A `view` item mirrors a v6 field (S.potions, S.swordLevel, S.seeds[key]) and is never stored in S.items: give / take
//    refuse it and count reads the field. `show` is a cond condition for owned() (the seeds show only while carried).
//  The stack cap is applied when an item is read or given (count is min(S.items[id], stack)), never by rewriting the save:
//    normalize stays shape-only, and a save entry above the cap (or of an id this build does not know) is kept.
//  Tone rule 7: a tool or key reward is never taken: take works only for `consumable` and `delivery` items.
//  The equipped tool is the rewritable choice flag `equip` = its number (TOOL_ORDER index + 1) (steps R7).
import { CFG } from './data.js';
import { test } from './cond.js';
import { ITEM_IDS } from './content/registry.js';
import { abilityOf } from './abilities.js';
import { mark } from './content/collect.js';
import { PRIZE_ITEMS } from './content/prizes.js';

export const KINDS = ['tool', 'key', 'delivery', 'consumable', 'upgrade', 'furnishing', 'trim', 'sticker', 'view'];
/** systems' tool table: a tool's number is its index + 1 */
export const TOOL_ORDER = ['lantern', 'glider', 'tide_bell', 'hook', 'sunglass', 'mitts', 'starsong', 'sling', 'gloves', 'cloudstep'];
/** the tools the tool action uses (the Glider, Ivy Gloves and Cloudstep are passive) */
export const EQUIPPABLE = ['lantern', 'tide_bell', 'hook', 'sunglass', 'mitts', 'starsong', 'sling'];
/** the flag that holds the equipped tool's number */
export const EQUIP_FLAG = 'equip';
const TAKEABLE = ['consumable', 'delivery'];
const ITEM_MAX = 999;   // the v8 container's count cap (js/save.js normalize)

export const ITEMS = {};

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const txt = (id, part) => `item.${id}.${part}`;

/** register item entries (later steps add theirs) → the number added. A missing name / desc / stat id defaults to
 *  item.<id>.name / .desc / .stat; stack defaults to 1 for a tool or key item, else 999. A bad entry throws */
export function addItems(list) {
  for (const e of list) {
    if (!isObj(e) || typeof e.id !== 'string' || !/^[a-z0-9_-]+(?::[a-z0-9_.-]+)*$/.test(e.id)) throw new Error('items: bad entry ' + JSON.stringify(e));
    if (!KINDS.includes(e.kind)) throw new Error(`items: ${e.id} has an unknown kind ${e.kind}`);
    if (Object.hasOwn(ITEMS, e.id)) throw new Error('items: duplicate id ' + e.id);
    if (e.kind === 'view' && typeof e.view !== 'string') throw new Error(`items: view item ${e.id} names no field`);
    const stack = Number.isInteger(e.stack) && e.stack >= 1 ? Math.min(e.stack, ITEM_MAX) : e.kind === 'tool' || e.kind === 'key' ? 1 : ITEM_MAX;
    const item = Object.freeze({
      name: txt(e.id, 'name'), desc: txt(e.id, 'desc'), stat: null, icon: null, beat: false, tool: null, view: null, key: null, show: null, collect: null,
      ...e, stack,
    });
    ITEMS[e.id] = item;
    ITEM_IDS.set(e.id, { stack, kind: e.kind });
  }
  return list.length;
}

/** unregister item ids (the unit tests' planted items) */
export function removeItems(ids) {
  for (const id of ids) { delete ITEMS[id]; ITEM_IDS.delete(id); }
}

const seed = (id, key) => ({
  id, kind: 'view', name: txt(id, 'name'), desc: txt(id, 'desc'), stat: null, icon: 'sprites:' + key,
  view: 'seeds', key: id.slice(5), stack: 1, show: 'carried:' + id.slice(5),
});
addItems([
  { id: 'lantern', kind: 'tool', stat: txt('lantern', 'stat'), icon: 'icons_items:lantern', stack: 1, beat: true, tool: 1 },
  { id: 'potion', kind: 'view', stat: txt('potion', 'stat'), icon: 'ui_icons:potion', view: 'potions', stack: CFG.potionMax },
  // two levels: itemText gives level 2 its `.2` ids
  { id: 'sword', kind: 'view', stat: txt('sword', 'stat'), icon: 'ui_icons:sword_shiny', view: 'swordLevel', stack: 2 },
  seed('seed_woods', 'seed_forest'), seed('seed_peaks', 'seed_frost'), seed('seed_shores', 'seed_sea'),
  { id: 'tea_tray', kind: 'key' },   // S-158a: Frostbun's, for the sled run; kept
  { id: 'chart', kind: 'key', icon: 'icons_items:chart', beat: true },   // S-091: the Lamplighter's Chart (js/chart.js: the World tab is the painted one with it)
  // S-075a: the pages Granny Wick hands over (S-091): Lamp Logs 1 and 2, found as they are given
  { id: 'log:1', kind: 'key', beat: true, name: 'item.log_1.name', desc: 'item.log_1.desc', icon: 'icons_collect:lamp_log', collect: ['log', 'duskwick:1'] },
  { id: 'log:2', kind: 'key', name: 'item.log_2.name', desc: 'item.log_2.desc', icon: 'icons_collect:lamp_log', collect: ['log', 'duskwick:2'] },
  { id: 'lily_pad', kind: 'delivery', stack: 1 },   // S-077: Puddle's, until he has it back
  // S-092: what Kinako sells for good (js/content/shops/kinako.js): the Lantern reads the wick (js/tools/lantern.js), the Glider will read the fluff (S-102), the Sling the quick-draw (S-227)
  { id: 'kinako_heart', kind: 'upgrade', stack: 1, icon: 'sprites:heart_container' },
  ...['bright_wick', 'swift_fluff', 'quick_draw'].map((id) => ({ id, kind: 'upgrade', stack: 1, icon: 'icons_items:' + id })),
  { id: 'nook_gift_sled_plaque', kind: 'furnishing', stack: 1, beat: true, gift: true },   // S-158a: for the Nook's trophy stand (S-302a)
  ...PRIZE_ITEMS,   // S-086a: what the lands' prize chests hold (js/content/prizes.js)
]);

/** the registry entry of id, or null */
export const item = (id) => (typeof id === 'string' && Object.hasOwn(ITEMS, id) ? ITEMS[id] : null);

/** the text id of an item's 'name' | 'desc' | 'stat' for save S (the sword at level 2 reads the `.2` ids, the Lantern's stat with the Bright Wick in it) → the text
 *  id, or null when the item has none */
export function itemText(S, id, part) {
  const it = item(id), base = it && it[part];
  if (!base) return null;
  return (id === 'sword' && count(S, 'sword') >= 2) || (id === 'lantern' && part === 'stat' && has(S, 'bright_wick')) ? base + '.2' : base;
}

/** a v6 field's count for a view item */
function viewCount(S, it) {
  const v = S && S[it.view];
  if (it.view === 'seeds') return isObj(v) && v[it.key] === 1 ? 1 : 0;   // carried (1), not placed (2)
  return Number.isInteger(v) && v > 0 ? Math.min(v, it.stack) : 0;
}

/** how many of id Pip has: a view item reads its field; a known item is capped at its stack; an unknown id reads the
 *  save as it is */
export function count(S, id) {
  const it = item(id);
  if (it && it.kind === 'view') return viewCount(S, it);
  const raw = S && isObj(S.items) ? S.items[id] : undefined;
  const n = Number.isInteger(raw) && raw >= 1 ? raw : 0;
  return it ? Math.min(n, it.stack) : n;
}
export const has = (S, id) => count(S, id) > 0;

/** add n of id (capped at its stack) → { added, beat, ability }. A view item is never stored (0 added). beat: the item's
 *  beat is on and something was added. The first equippable tool given is equipped. A tool also applies its ability
 *  (js/abilities.js: the ABILITIES entry whose `from` is id) → ability: that id when it was newly set, else null */
export function give(S, id, n = 1) {
  const it = item(id);
  if ((it && it.kind === 'view') || !Number.isInteger(n) || n < 1 || typeof id !== 'string') return { added: 0, beat: false, ability: null };
  const I = S.items = isObj(S.items) ? S.items : {};
  const had = Number.isInteger(I[id]) && I[id] >= 1 ? I[id] : 0;   // as stored: a save above the cap keeps its entry
  const cap = it ? it.stack : ITEM_MAX;
  const now = Math.max(had, Math.min(cap, had + n));
  if (now >= 1) I[id] = now;
  if (it && it.collect) mark(S, it.collect[0], it.collect[1]);
  const added = now - had;
  let ability = null;
  if (it && it.kind === 'tool' && now >= 1) {
    if (added > 0 && equipped(S) === null) equip(S, id);
    const ab = abilityOf(id);   // S-048: ability:<the ability whose from is this item>
    if (ab) {
      const A = S.abilities = isObj(S.abilities) ? S.abilities : {};
      if (A[ab] !== true) { A[ab] = true; ability = ab; }
    }
  }
  return { added, beat: added > 0 && !!(it && it.beat), ability };
}

/** can id be taken? Only consumable and delivery items: a tool or key reward is never taken (tone rule 7) */
export const takeable = (id) => { const it = item(id); return !!it && TAKEABLE.includes(it.kind); };

/** remove up to n of id → the number taken (0 for anything takeable() refuses) */
export function take(S, id, n = 1) {
  if (!takeable(id) || !Number.isInteger(n) || n < 1) return 0;
  const I = S.items = isObj(S.items) ? S.items : {};
  const had = count(S, id), now = Math.max(0, had - n);
  if (now >= 1) I[id] = now; else delete I[id];
  return had - now;
}

/** the ids Pip has, in registry order (the journal's list): stored items with a count, view items with a count whose
 *  `show` condition holds */
export function owned(S) {
  return Object.keys(ITEMS).filter((id) => has(S, id) && (!ITEMS[id].show || test(S, ITEMS[id].show)));
}

/** the journal's Items tab sections, in order (S-037b, js/hud/journal-items.js) */
export const ITEM_SECTIONS = ['tools', 'key', 'consumables', 'upgrades', 'keepsakes'];
const VIEW_SECTION = { potions: 'consumables', swordLevel: 'upgrades', seeds: 'key' };
/** the Items tab section of a registry entry, or null (not listed there: furnishings, but an earned gift is, under
 *  Keepsakes, until the Nook shows it: S-158a, S-302a) */
export function sectionOf(it) {
  if (!it) return null;
  switch (it.kind) {
    case 'tool': return 'tools';
    case 'key': case 'delivery': return 'key';
    case 'consumable': return 'consumables';
    case 'upgrade': return 'upgrades';
    case 'trim': case 'sticker': return 'keepsakes';
    case 'furnishing': return it.gift ? 'keepsakes' : null;
    case 'view': return VIEW_SECTION[it.view] || 'key';
    default: return null;
  }
}
/** what the journal's Items tab lists for save S → { tools: [the 10 TOOL_ORDER slots: an owned tool's id, else null],
 *  key, consumables, upgrades, keepsakes: [ids in registry order] }. Owned items (owned(): stored ones, view items whose
 *  `show` holds) are listed; a view item with no `show` (the potion, the sword) always is, with its count */
export function journalItems(S) {
  const own = new Set(owned(S));
  const out = { tools: TOOL_ORDER.map((id) => (item(id) && own.has(id) ? id : null)), key: [], consumables: [], upgrades: [], keepsakes: [] };
  for (const id of Object.keys(ITEMS)) {
    const it = ITEMS[id], sec = sectionOf(it);
    if (!sec || sec === 'tools') continue;
    if (own.has(id) || (it.kind === 'view' && !it.show)) out[sec].push(id);
  }
  return out;
}

/** equip an owned equippable tool: sets the flag `equip` to its number → true, or false (nothing changes) */
export function equip(S, id) {
  if (!EQUIPPABLE.includes(id) || !has(S, id)) return false;
  S.flags = isObj(S.flags) ? S.flags : {};
  S.flags[EQUIP_FLAG] = TOOL_ORDER.indexOf(id) + 1;
  return true;
}

/** the equipped tool's id, or null (no flag, or a tool that is not owned or not equippable) */
export function equipped(S) {
  const n = S && isObj(S.flags) ? S.flags[EQUIP_FLAG] : undefined, id = Number.isInteger(n) ? TOOL_ORDER[n - 1] : undefined;
  return id && EQUIPPABLE.includes(id) && has(S, id) ? id : null;
}
