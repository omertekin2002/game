// Completion tally for the pause menu and the map card: chests, heart containers, guardians, regions, Starseeds, errands,
// Miso's guardian plushies, guardian rematches won after the bloom, landmark keepsakes found.
// Pure module (no Three.js, DOM or localStorage) so `bun test` can import it. Totals come from the generated world
// (W.chests) and the content tables in data.js, so every ?seed= island counts its own chests. Only ids that exist in
// this world are counted: a stale or unknown key in the save never inflates a count.
// completionV2 (S-074; docs/roadmap/bible/systems.md#completion) counts the whole game, land by land, for Hoot's Field Notes
// and the one percentage: no World is needed, its totals are js/realms/stats.js, what every realm holds. The nine chips
// beside that percentage are still completion()'s.
import { BOSSES, CFG, ERRANDS, REGIONS, SECRETS, SEED_ORDER, SHOP, errands, plushieRows, rematch, secrets, shop } from './data.js';
import { BOSS_DEFS } from './boss/rules.js';
import { isCollect } from './save.js';
import { HEARTS, PETALS, PETALS_PER_HEART, has as collected } from './content/collect.js';
import { count as calmed, entries } from './bestiary.js';
import { QUESTS, stepOf } from './quests.js';
import { test } from './cond.js';

const has = (o, k) => !!o && typeof o === 'object' && Object.hasOwn(o, k) && !!o[k];
const row = (found, total) => ({ found, total, full: found >= total });

/** the tracker's rows in display order, with the key used in completion()'s result */
export const COMPLETION_ROWS = [
  { k: 'chests', name: 'Chests', icon: 'icon_chest', fb: '▣' },
  { k: 'hearts', name: 'Heart containers', icon: 'heart_container', fb: '♥' },
  { k: 'guardians', name: 'Guardians', icon: 'icon_woods', fb: '!' },
  { k: 'regions', name: 'Regions', icon: 'act_map', fb: '⚑' },
  { k: 'seeds', name: 'Starseeds home', icon: 'seed_forest', fb: '✦' },
  { k: 'errands', name: 'Errands', icon: 'shell_deco', fb: '✿' },
  { k: 'plushies', name: 'Plushies', icon: 'boss_shroom', fb: '♡' },
  { k: 'rematches', name: 'Rematches', icon: 'act_swing', fb: '⚔' },
  { k: 'secrets', name: 'Secrets', icon: 'icon_tree', fb: '❖' },
];

/**
 * Counts and totals for a world W (generateWorld) and a save state S (freshState / normalize).
 * Heart containers are the world's heart chests plus Miso's one shop heart. `pct` is the share of distinct things
 * done (a heart chest counts once), rounded down so 100 only shows when `done`.
 * @returns {{chests: {found: number, total: number, full: boolean}, hearts: object, guardians: object, regions: object,
 *   seeds: object, errands: object, plushies: object, rematches: object, secrets: object, pct: number, done: boolean}}
 */
export function completion(W, S) {
  const chests = (W && W.chests) || [];
  const st = S || {};
  const opened = chests.filter((c) => has(st.chests, c.id));
  const heartChests = chests.filter((c) => c.kind === 'heart');
  const shopHearts = SHOP.some((it) => it.id === 'heart') ? 1 : 0;
  const shopGot = shopHearts && st.shopHeart === true ? 1 : 0;
  const bossIds = Object.keys(BOSSES);
  const out = {
    chests: row(opened.length, chests.length),
    hearts: row(heartChests.filter((c) => has(st.chests, c.id)).length + shopGot, heartChests.length + shopHearts),
    guardians: row(bossIds.filter((id) => has(st.bosses, id)).length, bossIds.length),
    regions: row(REGIONS.filter((_, i) => has(st.visited, String(i))).length, REGIONS.length),
    seeds: row(SEED_ORDER.filter((id) => !!st.seeds && st.seeds[id] === 2).length, SEED_ORDER.length),
    errands: row(errands.done(st), ERRANDS.length),   // an errand counts once, when it is done (not its items)
    plushies: row(shop.plushies(st), plushieRows(st).length), // Miso's plushies bought (plushie keys only; S-045: every boss def's,
    rematches: row(rematch.count(st), rematch.total(st)),     // S-061b: that this save may know of); rematches won (the same bosses)
    secrets: row(secrets.count(st), SECRETS.length),   // landmark keepsakes found (keepsake ids only)
  };
  // distinct things: every chest (heart chests included), the shop heart, guardians, regions, Starseeds, errands, plushies,
  // rematches, keepsakes
  const found = out.chests.found + shopGot + out.guardians.found + out.regions.found + out.seeds.found + out.errands.found + out.plushies.found + out.rematches.found + out.secrets.found;
  const total = out.chests.total + shopHearts + out.guardians.total + out.regions.total + out.seeds.total + out.errands.total + out.plushies.total + out.rematches.total + out.secrets.total;
  out.done = COMPLETION_ROWS.every((r) => out[r.k].full);
  out.pct = out.done ? 100 : total ? Math.min(99, Math.floor((100 * found) / total)) : 0;
  return out;
}

// ---------------------------------------------------------------- Completion v2 (S-074)
/** the realm kinds that are lands of their own; the finds of any other kind (a dungeon, a Hollow, a house, a variant) count
 *  for the land they hang from */
const LAND_KINDS = new Set(['overworld', 'cavern', 'sea', 'floating', 'sky']);
const realmAt = (REALMS, id) => (Object.hasOwn(REALMS, id) ? REALMS[id] : null);
/** the realm that realm R is a part of: a variant's is the land it shows in another light, wherever its way in is */
const partOf = (R) => (R.kind === 'variant' && R.variantOf) || R.parent;
/** the land realm `id` belongs to: itself, or up the chain of what it is a part of (an unknown realm: itself) */
export function landOf(REALMS, id) {
  for (let R = realmAt(REALMS, id); R && !LAND_KINDS.has(R.kind) && realmAt(REALMS, partOf(R)); R = realmAt(REALMS, id)) id = partOf(R);
  return id;
}
/** can save S have been in realm `id`: it and its land are not hidden, or their `hiddenTill` holds (as js/portals.js has it), and the sea chart's `open` does
 *  (S-091: Duskwick counts from chapter 7's end on; nothing that cannot be reached yet stands between an island and its 100 %) */
export function reachable(S, REALMS, id) {
  const open = (R) => !!R && (!R.hidden || (R.hiddenTill != null && test(S, R.hiddenTill))) && test(S, R.open ?? null);
  return open(realmAt(REALMS, id)) && open(realmAt(REALMS, landOf(REALMS, id)));
}

/** the realm of a save id: the first of its parts that names one ('under_roots:r4:c1', 'bench:home:b1', 'hollow_home_1'), else its land */
const realmOf = (REALMS, id, land) => id.split(':').find((p) => Object.hasOwn(REALMS, p)) || land;
/** every id of the list `kind` of STATS ('vistas', 'chests' …) in the realms save S can reach, land by land */
export function openIds(S, STATS, REALMS, kind) {
  return Object.keys(STATS).filter((id) => reachable(S, REALMS, id)).flatMap((land) => (STATS[land][kind] || []).filter((id) => reachable(S, REALMS, realmOf(REALMS, id, land))));
}

/** a land's rows in display order: [the row, which is also the list of STATS.<land> it counts; is `id` done in save S]. Home
 *  has two more, the shipped Guardians and Errands */
const LAND_ROWS = [
  ['chests', (S, id) => has(S.chests, id)],
  ['keepsakes', (S, id) => has(S.secrets, id)],
  ['acorns', (S, id) => collected(S, 'acorn', id)],
  ['hollows', (S, id) => collected(S, 'hollow', id)],
  ['vistas', (S, id) => collected(S, 'vista', id)],
  ['regions', (S, id) => has(S.visited, id)],
  ['benches', (S, id) => has(S.travel, id)],
  ['toolFinds', (S, id) => has(S.flags, id)],
];
/** the Story row after the three Starseeds: the flag of each beat and the realm it is earned in. A beat counts once that
 *  realm is out, which for the Tower's beacon and the stones is later than their land */
export const STORY_BEATS = [
  ['beacon:pinewhistle', 'pinewhistle'], ['beacon:archwater', 'archwater'], ['beacon:threemills', 'threemills'], ['beacon:duskwick', 'lamplighters_tower'],
  ['stone:bell', 'sunken_bell'], ['stone:kettle', 'kettles_belly'], ['stone:saltglass', 'buried_academy'], ['mainEnding', 'crown'],
];
/** the shipped keepsake bottle is Bottle 12: one find in two rows, done once it is opened (js/save.js carries it over at the
 *  next load) */
const SHIPPED_BOTTLE = 'home:12';

/**
 * The whole game for save S, from STATS (js/realms/stats.js) and REALMS: a group of rows for each land that is out, in STATS
 * order, then the rows that belong to no land. Only what is in a realm the save can reach counts, and a row of nothing is left
 * out. `visited`: Pip has been there (a land he has not still counts). A group's `found` / `total` are its rows' together, less the
 * hearts he starts with (`given`). `pct` counts each thing once (a heart chest is a chest, the shipped bottle a keepsake, a
 * guardian calmed a guardian), rounded down and at most 99 until every row is full (`done`).
 * @returns {{groups: {id: string, visited: boolean, rows: {k: string, found: number, total: number, full: boolean}[],
 *   found: number, total: number, full: boolean}[], game: {rows: object[], found: number, total: number, full: boolean},
 *   pct: number, done: boolean}}
 */
export function completionV2(S, STATS, REALMS) {
  const st = S || {}, things = new Map(), known = new Map();
  const out = (id) => { if (!known.has(id)) known.set(id, reachable(st, REALMS, id)); return known.get(id); };
  const lands = Object.keys(STATS).filter(out);
  const ids = (land, kind) => (STATS[land][kind] || []).filter((id) => out(realmOf(REALMS, id, land)));
  const thing = (key, done) => things.set(key, done || things.get(key) === true);
  const count = (k, list, done, key = (id) => k + ':' + id) => {
    let n = 0;
    for (const id of list) { const ok = !!done(id); if (ok) n++; thing(key(id), ok); }
    return { k, ...row(n, list.length) };
  };
  const group = (rows) => {
    const shown = rows.filter((r) => r.total > 0), sum = (f) => shown.reduce((n, r) => n + r[f] - (r.given || 0), 0);
    return { rows: shown, found: sum('found'), total: sum('total'), full: shown.every((r) => r.full) };
  };

  const groups = lands.map((id) => {
    const rows = LAND_ROWS.map(([k, done]) => count(k, ids(id, k), (x) => done(st, x)));
    if (id === 'home') {
      rows.push(count('guardians', Object.keys(BOSSES), (b) => has(st.bosses, b), (b) => 'boss:' + b));
      rows.push(count('errands', ERRANDS.map((e) => e.id), (e) => !!st.errands && st.errands[e] === 2));
    }
    const visited = landOf(REALMS, (st.realm && st.realm.id) || 'home') === id || (STATS[id].regions || []).some((r) => has(st.visited, r));
    return { id, visited, ...group(rows) };
  });

  const all = (kind) => lands.flatMap((land) => ids(land, kind));
  const quests = (kind) => Object.values(QUESTS).filter((q) => q.kind === kind && out(q.realm)).map((q) => q.id);
  const bossOut = (key) => out((Object.hasOwn(BOSS_DEFS, key) && BOSS_DEFS[key].realm) || 'home');
  const questDone = (id) => stepOf(st, id) === 'done';
  const pages = entries(st).filter((e) => out(e.lands[0]));
  const page = new Map(pages.map((e) => [e.key, e]));
  const game = group([
    count('story', [...SEED_ORDER, ...STORY_BEATS.filter(([, realm]) => out(realm)).map(([flag]) => flag)],
      (id) => (SEED_ORDER.includes(id) ? !!st.seeds && st.seeds[id] === 2 : has(st.flags, id))),
    hearts(st, all('chests'), all('petals').concat(quests('activity').filter((id) => PETALS.includes(id))).length, out, thing),
    count('side', quests('side'), questDone),
    count('activities', quests('activity'), questDone),   // an activity's quest has a step for each tier: done is the top one
    count('plushies', plushieRows().filter((p) => bossOut(p.boss || p.key)).map((p) => p.key), (key) => has(st.plushies, key)),
    count('rematches', rematch.keys().filter(bossOut), (key) => rematch.won(st, key)),
    count('dreams', Object.keys(REALMS).filter((id) => isCollect('dream', id) && out(id)), (id) => collected(st, 'dream', id)),
    // (a guardian calmed before the Bestiary shipped is in S.bosses alone: his page waits to be met again, but this is done)
    count('bestiary', [...page.keys()], (key) => calmed(st, key) > 0 || (page.get(key).kind === 'boss' && has(st.bosses, key)), (key) => (page.get(key).kind === 'boss' ? 'boss:' : 'page:') + key),
    count('bottles', all('bottles'), (id) => collected(st, 'bottle', id) || (id === SHIPPED_BOTTLE && has(st.secrets, 'bottle')), (id) => (id === SHIPPED_BOTTLE ? 'keepsakes:bottle' : 'bottles:' + id)),
    count('logs', all('logs'), (id) => collected(st, 'log', id)),
    count('fish', all('fish'), (id) => collected(st, 'fish', id)),
  ]);

  const done = game.full && groups.every((g) => g.full), total = things.size;
  let found = 0;
  for (const ok of things.values()) if (ok) found++;
  return { groups, game, done, pct: done ? 100 : total ? Math.min(99, Math.floor((100 * found) / total)) : 0 };
}

/** the Hearts row: how many whole hearts Pip has, of what the game holds now: the ones he starts with, the heart chests, the
 *  shops' and one for each six petals there are. The starting hearts and the chests' are no further things to do */
function hearts(S, chests, petals, out, thing) {
  const there = HEARTS.filter((h) => h.id !== 'petals' && !h.step && (h.chest ? chests.includes(h.id) || out(h.id) : !h.shop || out(h.land || 'home')));
  const sum = (list) => list.reduce((n, h) => n + h.hearts, 0);
  const total = sum(there) + Math.floor(petals / PETALS_PER_HEART), have = Math.floor((S.maxHp || CFG.startHp) / 2);
  const given = there.filter((h) => h.id === 'start' || chests.includes(h.id)), extra = total - sum(given);
  const got = have - sum(given.filter((h) => h.id === 'start' || has(S.chests, h.id)));
  for (let i = 0; i < extra; i++) thing('hearts:' + i, i < got);
  return { k: 'hearts', ...row(Math.min(have, total), total), given: CFG.startHp / 2 };
}
