// The gem ledger (S-078; docs/roadmap/bible/systems.md#economy): what the game pays out once, and what there is to buy once. Derived
// from the content tables, so a step that adds a chest, a story or a row to a shop changes nothing here; tests/economy.test.js
// holds the balance. Pure: no Three.js, DOM or storage, and nothing in the game imports it. The plushies and rematches of bosses
// other than the three Catchers count once js/boss/defs.js is loaded (js/data.js reads them from there).
//  A row is { id, kind, count, each, total, acts }: `count` things of `each` gems; `acts`: how many of them there are in Act I (the
//    Interlude is in it, as in js/cond.js act()), II, III, IV and after the main ending. The shipped and the planned ledger have the same
//    kinds, and the test fails when more of a kind is built than planned: what is new goes into PLANNED and the bible's table too.
//  shippedSources(stats) → rows, one for each thing; what is built but hidden until its story counts, on both sides.
//  SELLERS: every shop. A step that opens one adds a line: `items()` → rows { id, name, price, desc, when, once, item? }: `when` is the
//    stock rule, a js/cond.js condition (null: always), `once`: one of a kind (what is not is a running cost and no part of the ledger),
//    `item`: the item id that buying it gives, for a stock rule that asks for it (the second potion belt after the first).
//  shippedSinks(S) → rows: the one-time items whose stock rule can hold in the game as built. S: a save in which everything there is has
//    been done (tests/lib/built-save.js); what the shops sell is bought here.
//  PLANNED: the whole game's ledger, from the bible's table (with reconciliation R24 of steps/M09-M12.md: home's tool finds).
//  Village Works (S-157), forging (S-233) and upgrades sold elsewhere have no table yet: their steps give them a line in SELLERS.
import { CFG, ERRANDS, REMATCH, SHOP, plushieRows, rematch, secrets } from '../data.js';
import { BOSS_DEFS } from '../boss/rules.js';
import { landOf } from '../completion.js';
import { parseEffect, test } from '../cond.js';
import { give } from '../items.js';
import { QUESTS } from '../quests.js';
import { REALMS } from '../realms/index.js';
import { STATS } from '../realms/stats.js';
import { freshState, isCollect } from '../save.js';
import { t } from '../text/index.js';
import { tierEffects } from './activities.js';
import { HOLLOW_GEMS } from './collect.js';
import { CHEST_PRIZES } from './prizes.js';
import { KINAKO } from './shops/kinako.js';
import { SKETCH_PAY } from './vistas.js';

/** the ledger's rules: planned sources / sinks at least `planned`; shipped ones (with the drops) fail under `fail` and warn under
 *  `warn` (R41); by the end of an act `act` of what is for sale by then, a warning; no price over `price`; a shop's words, characters */
export const RULES = { planned: 1.05, fail: 0.9, warn: 1.05, act: 0.9, price: 1000, desc: 120 };
/** gems an hour from enemies and cut bushes. The hours are tools/hours.mjs's: what it models for the game as built */
export const DROPS_PER_HOUR = 15;

/** the act in which a land opens (js/cond.js act(): Driftholm is chapter 18, and `act3done` is set at its Spiral Stair) */
export const LAND_ACT = {
  home: 1, cloudbell: 1, duskwick: 2, pinewhistle: 2, archwater: 2, threemills: 2,
  rootdeep: 3, glassway: 3, kettle: 3, saltglass: 3, moonmere: 3, driftholm: 3, starmeadow: 4,
};
/** chests behind a tool of a later act than their land's → that act: on the four isles of Act II what waits for the Digging Paws, the Starsong
 *  or the Starsteel Sword (atlas-isles.md's Gate columns) */
export const LATE_CHESTS = Object.fromEntries(Object.entries({ duskwick: [8, 9, 10], pinewhistle: [12, 13, 14], archwater: [11, 12], threemills: [3, 12, 13, 14] })
  .flatMap(([land, chests]) => chests.map((n) => [`${land}:c${n}`, 3])));
const actOf = (land) => { if (!Object.hasOwn(LAND_ACT, land)) throw new Error(`economy: land ${land} has no act in LAND_ACT`); return LAND_ACT[land]; };

/** a ledger row. acts: the act of its one thing, or how many there are in each act */
function row(kind, id, each, acts) {
  const by = Array.isArray(acts) ? acts : [1, 2, 3, 4, 5].map((a) => (a === acts ? 1 : 0)), count = by.reduce((n, k) => n + k, 0);
  return Object.freeze({ id, kind, count, each, total: count * each, acts: Object.freeze(by) });
}
export const total = (rows) => rows.reduce((n, r) => n + r.total, 0);
/** the rows' gems by kind → { kind: gems } */
export const byKind = (rows) => rows.reduce((o, r) => { o[r.kind] = (o[r.kind] || 0) + r.total; return o; }, {});
/** what there is by the end of each act → [{ act, sources, sinks }] */
export const byAct = (sources, sinks) => [1, 2, 3, 4, 5].map((act) => {
  const sum = (rows) => rows.reduce((n, r) => n + r.each * r.acts.slice(0, act).reduce((a, b) => a + b, 0), 0);
  return { act, sources: sum(sources), sinks: sum(sinks) };
});

// ---------------------------------------------------------------- the game as it is
/** the gems effects pay */
const gemsOf = (effects) => [].concat(effects ?? []).map(parseEffect).reduce((n, p) => n + (p.kind === 'gems' && p.n > 0 ? p.n : 0), 0);
const VISTA_GEMS = gemsOf(SKETCH_PAY);
/** a Dream's first clear (S-295; systems.md#economy) */
const DREAM_GEMS = 60;
/** a keepsake of another land than home (systems.md#economy) pays what home's do */
const KEEPSAKE = { gems: 25 };

/** which kind of container a chest id is: one of home's caches (thornvine and what is behind the tools), a dungeon's, or a land's chest */
function chestKind(land, id) {
  const at = id.includes(':') ? id.split(':')[0] : null;
  if (at === null) return 'chests';   // home's ten of v6
  if (at !== land && REALMS[at] && REALMS[at].kind === 'dungeon') return 'dungeons';
  return land === 'home' ? 'caches' : 'chests';
}

/** every gem the game pays once → rows */
export function shippedSources(stats = STATS) {
  const out = [], add = (kind, id, gems, act) => { if (gems > 0) out.push(row(kind, id, gems, act)); };
  for (const [land, L] of Object.entries(stats)) {
    const act = actOf(land), petals = new Set(L.petals.map((key) => key.split(':')[0]));
    for (const [id, gems] of Object.entries(L.chestGems)) add(chestKind(land, id), id, gems, LATE_CHESTS[id] ?? act);
    for (const id of L.keepsakes) add('keepsakes', id, (secrets.get(id) || KEEPSAKE).gems, act);
    for (const id of L.vistas) add('activities', 'vista:' + id, VISTA_GEMS, act);
    for (const id of L.hollows) if (!petals.has(id)) add('hollows', id, HOLLOW_GEMS, act);   // (a Hollow has a petal or a bag of gems)
  }
  for (const e of ERRANDS) add('errands', 'errand:' + e.id, (e.reward && e.reward.gems) || 0, 1);
  for (const q of Object.values(QUESTS)) add('side', q.id, gemsOf([...q.reward, ...q.set]), actOf(landOf(REALMS, q.realm)));
  for (const [effect, where] of tierEffects()) add('activities', where, gemsOf(effect), 1);
  for (const key of rematch.keys()) {
    const def = BOSS_DEFS[key];
    add('rematches', 'rematch:' + key, ((def && def.rematch) || REMATCH).gems, actOf(landOf(REALMS, (def && def.realm) || 'home')));
  }
  for (const id of Object.keys(REALMS)) if (isCollect('dream', id)) add('dreams', id, DREAM_GEMS, 5);
  return out;
}

/** Miso's rows as js/data.js `shop` sells them: the heart and the sword from the start, a plushie once both are sold and its boss is
 *  calmed (or its own `when` holds) */
const misoItems = () => [
  ...SHOP.map((it) => ({ ...it, when: null, once: it.id !== 'potion', kind: 'upgrades' })),
  ...plushieRows().map((p) => ({ ...p, when: ['shopOut', p.when ?? 'boss:' + p.boss], once: true, kind: 'plushies' })),
];
export const SELLERS = [
  { id: 'miso', land: 'home', items: misoItems },
  { id: 'kinako', land: 'duskwick', items: () => KINAKO.map((r) => ({ ...r, name: t(r.name), desc: t(r.desc) })) },
];

/** can condition `when` hold in the game as built: it does when everything there is has been done (save S), or at the very start */
export const canHold = (S, when) => test(S, when) || test(freshState(CFG.seed), when);
/** every one-time thing on sale whose stock rule can hold → rows. What is for sale can be bought, and may be what another row waits for: S goes
 *  round the shops until nothing new is in stock */
export function shippedSinks(S, sellers = SELLERS) {
  const all = sellers.flatMap((s) => s.items().map((it) => ({ s, it }))), sold = new Set(), has = structuredClone(S);
  for (let more = true; more;) {
    const next = all.filter((r) => !sold.has(r) && canHold(has, r.it.when));
    for (const r of next) { sold.add(r); if (r.it.item) give(has, r.it.item); }
    more = next.length > 0;
  }
  return all.filter((r) => r.it.once && sold.has(r)).map(({ s, it }) => row(it.kind, s.id + ':' + it.id, it.price, it.act ?? actOf(s.land)));
}

// ---------------------------------------------------------------- the whole game as planned
/** new overworld gem chests by land; a prize chest (CHEST_PRIZES) is one of them without its 30 gems */
const NEW_CHESTS = { duskwick: 10, pinewhistle: 14, archwater: 12, threemills: 14, rootdeep: 12, glassway: 12, kettle: 12, saltglass: 16, driftholm: 8, starmeadow: 10 };
const prizesIn = (land) => CHEST_PRIZES.filter((p) => p.chest.startsWith(land + ':')).length;
const inAct = (act, count) => [1, 2, 3, 4, 5].map((a) => (a === act ? count : 0));
/** a land's gem chests by act: its own act's, and those behind a later tool */
const chestActs = (land, n) => {
  const late = Object.keys(LATE_CHESTS).filter((id) => id.startsWith(land + ':')), by = inAct(LAND_ACT[land], n - prizesIn(land) - late.length);
  for (const id of late) by[LATE_CHESTS[id] - 1]++;
  return by;
};
/** side-content.md#index: the gems of ss-01 ... ss-53, and the act each one can be finished in */
const SIDE = [
  [35, 3], [35, 2], [40, 3], [35, 2], [60, 4], [25, 1], [30, 1], [30, 2], [40, 3], [20, 3], [40, 3], [40, 3], [35, 3], [40, 5],   // home
  [35, 3], [45, 3], [35, 2], [40, 3],   // Duskwick
  [35, 2], [30, 2], [30, 2], [35, 2], [35, 2], [35, 2], [30, 2], [35, 2], [35, 2], [30, 2], [30, 2], [30, 2],   // Pinewhistle, Archwater, Threemills
  [35, 3], [35, 3], [30, 3], [55, 3], [35, 3], [40, 3], [35, 3], [0, 3], [40, 5], [35, 3], [30, 3], [35, 3], [35, 3], [35, 3],   // Act III
  [30, 3], [35, 3], [30, 3], [35, 5], [40, 3], [40, 5], [40, 5], [40, 5], [40, 5],   // Driftholm, Moonmere, across the lands, after the ending
];

export const PLANNED = {
  sources: [
    row('chests', 'home', 15, inAct(1, 10)),   // 10-20 gems each, 150 in all on the shipped island
    ...Object.entries(NEW_CHESTS).map(([land, n]) => row('chests', land, 30, chestActs(land, n))),
    row('caches', 'thornvine', 15, inAct(1, 4)),
    // R24: what home's tools open (atlas-home.md#finds)
    row('caches', 'glider', 20, inAct(2, 3)), row('caches', 'storm cave', 30, 2), row('caches', 'tide caches', 25, inAct(2, 2)),
    row('caches', 'first ledge', 20, 2), row('caches', 'gull\'s nest', 25, 2), row('caches', 'dig spots', 25, inAct(3, 2)), row('caches', 'dig spot 3', 20, 3),
    row('caches', 'star doors', 30, inAct(3, 3)), row('caches', 'bell hollow', 60, 3), row('caches', 'thornglass', 30, inAct(3, 2)),
    row('caches', 'ivy', 25, inAct(3, 2)), row('caches', 'sky nook', 40, 3),
    row('dungeons', 'dungeon chests', 40, [3, 16, 25, 3, 1]),   // d1; d2-d5; d6-d10 and o1-o3; d11; o4
    row('keepsakes', 'home keepsakes', 25, inAct(1, 4)), row('keepsakes', 'new keepsakes', 25, [0, 16, 20, 4, 0]),
    row('errands', 'errands', 50, inAct(1, 2)),
    ...SIDE.map(([gems, act], i) => row('side', 'ss-' + String(i + 1).padStart(2, '0'), gems, act)),
    row('activities', 'dash', 35, [1, 4, 5, 0, 0]), row('activities', 'vistas', 5, [3, 11, 14, 2, 0]), row('activities', 'regatta', 40, 1),
    row('activities', 'spore rally', 80, 1), row('activities', 'sledding', 80, 1), row('activities', 'juggling', 80, 2),
    row('activities', 'harvest cut', 120, 2), row('activities', 'bell duel', 100, 3),
    row('rematches', 'guardians', 40, inAct(1, 3)), row('rematches', 'new rematches', 60, [1, 4, 6, 0, 0]),
    row('hollows', 'gem bags', 60, [0, 4, 4, 0, 0]),
    row('dreams', 'dreams', 60, inAct(5, 10)),
  ],
  sinks: [
    row('upgrades', 'miso:heart', 120, 1), row('upgrades', 'miso:sword', 150, 1), row('plushies', 'guardian plushies', 80, inAct(1, 3)),
    row('plushies', 'new plushies', 100, [1, 4, 4, 0, 4]),
    row('furnishings', 'miso furnishings', 80, [8, 0, 2, 1, 1]), row('furnishings', 'kinako furnishings', 80, [0, 1, 2, 1, 0]),
    row('works', 'village works', 250, [1, 4, 3, 0, 0]),
    row('upgrades', 'dandelion', 200, inAct(3, 3)), row('upgrades', 'belt 4', 300, 2), row('upgrades', 'belt 5', 600, 3),
    row('upgrades', 'kinako:kinako_heart', 300, 2), row('upgrades', 'kinako:bright_wick', 400, 2), row('upgrades', 'kinako:swift_fluff', 400, 2),
    row('upgrades', 'kinako:quick_draw', 300, 3), row('upgrades', 'starsteel', 600, 3),
    row('upgrades', 'hanky', 1000, 5),
  ],
};
