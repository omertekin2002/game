// The gem ledger (S-078; js/content/economy.js, docs/roadmap/bible/systems.md#economy): what the game pays once against what there
// is to buy once, for what is built and for the whole plan. Nothing here is a total to keep up: a step that adds a chest, a story or a
// shop item changes the tables and this counts again. It prints both ledgers; the per-act check only warns.
// The boss defs come from js/boss/defs.js, which loads the boss modules (Three.js), so the globals they read are stubbed as
// tests/bestiary.test.js does.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';
import { DROPS_PER_HOUR, LAND_ACT, LATE_CHESTS, PLANNED, RULES, SELLERS, byAct, byKind, canHold, shippedSinks, shippedSources, total } from '../js/content/economy.js';
import { CHEST_PRIZES, prizeIn } from '../js/content/prizes.js';
import { tierEffects } from '../js/content/activities.js';
import { HOLLOW_GEMS } from '../js/content/collect.js';
import { BOSS_DEFS } from '../js/boss/rules.js';
import { apply, parse, parseEffect, test as holds } from '../js/cond.js';
import { CFG, ERRANDS, errands, rematch, secrets, shop } from '../js/data.js';
import { QUESTS, addQuests, removeQuests } from '../js/quests.js';
import { STATS } from '../js/realms/stats.js';
import { REALMS } from '../js/realms/index.js';
import { DUNGEON_DATA } from '../js/realms/recipes/dungeon.js';
import { freshState } from '../js/save.js';
import { sketch } from '../js/vistas.js';
import { builtSave, storyEffects } from './lib/built-save.js';
import { model } from '../tools/hours.mjs';

/** the hours of play built so far, and what they drop */
const HOURS_SHIPPED = Math.round(model().total / 6) / 10;
const NAMES = ['location', 'window'];
let before;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  await import('../js/boss/defs.js');
});
afterAll(() => { for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } });

const fresh = () => freshState(CFG.seed), built = () => builtSave(fresh());
const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : Infinity) + ' %';
const list = (rows) => Object.entries(byKind(rows)).map(([k, n]) => `${k} ${n}`).join(' · ');
const roadmap = (file) => readFileSync(new URL('../docs/roadmap/' + file, import.meta.url), 'utf8'), bible = (file) => roadmap('bible/' + file);
/** the rows, cell by cell, of the table whose header line starts with `head` */
const tableOf = (md, head) => {
  const all = md.split('\n'), i = all.findIndex((l) => l.startsWith(head)), out = [];
  if (i < 0) throw new Error('no table ' + head);
  for (let k = i + 2; all[k].startsWith('|'); k++) out.push(all[k].split('|').slice(1, -1).map((c) => c.trim()));
  return out;
};
const num = (s) => +s.replace(/[*,]/g, '');

/** the one-time things on sale that are left out of `sinks`, their stock rule never holding: printed, so that a wrong one is seen */
const waiting = (sinks) => SELLERS.flatMap((s) => s.items().filter((it) => it.once).map((it) => s.id + ':' + it.id)).filter((id) => !sinks.some((r) => r.id === id));
/** the ledger's verdict on what is shipped (R41) → 'fail' | 'warn' | 'ok' */
const verdict = (sources, sinks) => {
  const k = (total(sources) + DROPS_PER_HOUR * HOURS_SHIPPED) / total(sinks);
  return k < RULES.fail ? 'fail' : k < RULES.warn ? 'warn' : 'ok';
};
/** a line for each act that has something in it and whose sources are under RULES.act of what is for sale by its end */
const shortActs = (name, sources, sinks) => byAct(sources, sinks).filter((a) => a.sources < RULES.act * a.sinks && [...sources, ...sinks].some((r) => r.acts[a.act - 1]))
  .map((a) => `economy, ${name}: by the end of act ${a.act} ${a.sources} gems for ${a.sinks} of things to buy (${pct(a.sources, a.sinks)})`);

describe('the balance', () => {
  test('(1) the whole game as planned: fixed sources at least 105 % of the one-time sinks', () => {
    const a = total(PLANNED.sources), b = total(PLANNED.sinks);
    console.log(`economy, planned: ${a} / ${b} = ${pct(a, b)}\n  sources: ${list(PLANNED.sources)}\n  sinks: ${list(PLANNED.sinks)}`);
    expect(a / b).toBeGreaterThanOrEqual(RULES.planned);
  });
  test('(2) the game as built: sources and drops fail under 90 % of what can be bought, warn under 105 %', () => {
    const src = shippedSources(), sinks = shippedSinks(built()), a = total(src), d = DROPS_PER_HOUR * HOURS_SHIPPED, b = total(sinks);
    console.log(`economy, shipped: ${a} + ${d} of drops (${HOURS_SHIPPED} h) = ${a + d} / ${b} = ${pct(a + d, b)}\n  sources: ${list(src)}\n  sinks: ${list(sinks)}\n  not in stock yet: ${waiting(sinks).join(', ') || 'nothing'}`);
    const v = verdict(src, sinks);
    if (v === 'warn') console.warn('economy, shipped: under 105 %');
    expect(v).not.toBe('fail');
  });
  test('the verdict itself: 90 % and 105 % are where it turns', () => {
    const of = (n) => [{ total: n, kind: 'x' }], d = DROPS_PER_HOUR * HOURS_SHIPPED;
    expect([890, 900, 1049, 1050].map((n) => verdict(of(n - d), of(1000)))).toEqual(['fail', 'warn', 'warn', 'ok']);
  });
  test('(3) act by act: what can be found by its end against what is for sale by then (a warning)', () => {
    for (const line of [...shortActs('shipped', shippedSources(), shippedSinks(built())), ...shortActs('planned', PLANNED.sources, PLANNED.sinks)]) console.warn(line);
    // the last act has everything in it, and an act never has less than the one before
    const acts = byAct(PLANNED.sources, PLANNED.sinks);
    expect(acts.at(-1)).toEqual({ act: 5, sources: total(PLANNED.sources), sinks: total(PLANNED.sinks) });
    for (const k of ['sources', 'sinks']) expect(acts.map((a) => a[k])).toEqual(acts.map((a) => a[k]).sort((x, y) => x - y));
    const row = (each, act) => ({ each, total: each, acts: [1, 2, 3, 4, 5].map((a) => +(a === act)) });
    expect(shortActs('t', [row(89, 1), row(100, 2)], [row(100, 1), row(50, 2)])).toEqual(['economy, t: by the end of act 1 89 gems for 100 of things to buy (89 %)']);
  });
  test('(4) nothing costs more than 1,000 gems', () => {
    const dear = [...SELLERS.flatMap((s) => s.items().map((it) => [it.id, it.price])), ...PLANNED.sinks.map((r) => [r.id, r.each])].filter(([, p]) => p > RULES.price);
    expect(dear).toEqual([]);
  });
});

describe('the shops', () => {
  test('(5) every item has a price, a stock condition and a description of at most 120 characters', () => {
    const atoms = (c) => (c === null ? [] : Array.isArray(c) ? c.flatMap(atoms) : typeof c === 'object' ? c.any.flatMap(atoms) : [c]);
    for (const s of SELLERS) for (const it of s.items()) {
      const at = [s.id, it.id];
      expect([...at, Number.isInteger(it.price) && it.price > 0]).toEqual([...at, true]);
      expect([...at, Object.hasOwn(it, 'when') && it.when !== undefined, typeof it.once]).toEqual([...at, true, 'boolean']);
      for (const a of atoms(it.when)) expect(() => parse(a)).not.toThrow();
      expect([...at, typeof it.desc === 'string' && it.desc.length > 0 && it.desc.length <= RULES.desc]).toEqual([...at, true]);
    }
  });
  test('Miso: the ledger\'s stock rules are the ones her shop goes by (js/data.js shop.items)', () => {
    const rows = SELLERS.find((s) => s.id === 'miso').items(), on = (S) => rows.filter((it) => holds(S, it.when)).map((it) => it.id);
    const out = { shopHeart: true, swordLevel: 2 }, all = { ...Object.fromEntries(rematch.keys().map((k) => [k, true])) };
    const saves = [{}, { bosses: all }, { ...out }, { ...out, bosses: { woods: true } }, { ...out, bosses: { 'under_roots:rollo': true } }, { ...out, bosses: all }].map((p) => ({ ...fresh(), ...p }));
    for (const S of saves) expect(on(S)).toEqual(shop.items(S).map((it) => it.id));
    expect(on(saves.at(-1)).length).toBeGreaterThan(on(saves[0]).length + 3);
  });
  test('what cannot be in stock yet is no sink: a tool no realm gives, a flag nothing sets; what can be is', () => {
    const S = built(), sells = (when, once = true) => shippedSinks(S, [{ id: 'x', land: 'duskwick', items: () => [{ id: 'a', price: 40, when, once, kind: 'upgrades' }] }]);
    for (const when of ['ability:glide', 'item:sling', 'flag:mainEnding', 'boss:sky:nobody', ['item:lantern', 'ability:sling'], 'collect:acorn>=25']) expect([when, sells(when)]).toEqual([when, []]);
    for (const when of [null, 'item:lantern', 'ability:lantern', 'shopOut', 'ending', 'boss:under_roots:rollo', '!item:lantern']) expect([when, total(sells(when)), sells(when)[0].acts]).toEqual([when, 40, [0, 1, 0, 0, 0]]);
    expect(sells(null, false)).toEqual([]);   // a potion is a running cost
    expect(canHold(S, null)).toBe(true);
  });
  test('what waits for something a shop sells is in stock once that can be bought (S-304\'s second potion belt)', () => {
    const S = { ...built(), flags: { ...built().flags, ch8: true, act2done: true } }, had = JSON.stringify(S);
    const belt = (id, price, when, item = 'potion_belt') => ({ id, price, when, item, once: true, kind: 'upgrades' });
    const rows = [belt('belt2', 600, ['flag:act2done', 'item:potion_belt>=1']), belt('belt1', 300, 'flag:ch8')], ids = (...items) => shippedSinks(S, items.map((L, i) => ({ id: 's' + i, land: 'home', items: () => L }))).map((r) => r.id);
    expect(ids(rows)).toEqual(['s0:belt2', 's0:belt1']);
    expect(ids([rows[0]], [rows[1]])).toEqual(['s0:belt2', 's1:belt1']);   // (from another shop too)
    expect(ids([belt('third', 90, 'item:potion_belt>=2', 'x'), ...rows])).toEqual(['s0:third', 's0:belt2', 's0:belt1']);
    expect(ids([rows[0]])).toEqual([]);   // nobody sells the first
    expect(ids([rows[0], belt('belt1', 300, 'flag:mainEnding')])).toEqual([]);   // nobody can buy it yet
    expect(ids([belt('a', 10, 'item:thing_b', 'thing_a'), belt('b', 10, 'item:thing_a', 'thing_b')])).toEqual([]);   // each waits for the other
    expect(JSON.stringify(S)).toBe(had);
  });
  test('the ledger of today has every one-time thing Miso sells, once, and what Kinako has in stock (S-092): his heart and, for whoever has the Lantern, the wick', () => {
    const S = { ...built(), plushies: {} };
    expect(shippedSinks(built()).map((r) => r.id)).toEqual(shop.items(S).filter((it) => it.id !== 'potion').map((it) => 'miso:' + it.id).concat(['kinako:kinako_heart', 'kinako:bright_wick']));
    const sells = shippedSinks(built()).filter((r) => r.id.startsWith('kinako:')), plan = PLANNED.sinks.filter((r) => /^kinako:/.test(r.id)), rows = SELLERS.find((s) => s.id === 'kinako').items();
    expect([total(sells), sells.map((r) => r.acts.indexOf(1) + 1)]).toEqual([700, [2, 2]]);
    // the plan has all four at these prices; the other two wait for their tools
    expect(rows.filter((r) => r.once).map((r) => ['kinako:' + r.id, r.price])).toEqual(plan.map((r) => [r.id, r.each]));
    expect(waiting(sells).filter((id) => id.startsWith('kinako:'))).toEqual(['kinako:swift_fluff', 'kinako:quick_draw']);
  });
});

describe('the sources are what the game pays', () => {
  const sum = (...kinds) => total(shippedSources().filter((r) => kinds.includes(r.kind)));
  test('errands, keepsakes, sketches, activity tiers, rematches and quests: played by their own rules on one save', () => {
    const S = fresh(), paid = (fn) => { const had = S.coins; fn(); return S.coins - had; };
    Object.assign(S, { ending: true, bosses: { woods: true, shores: true, peaks: true } });
    expect(paid(() => { for (const e of ERRANDS) { errands.talk(S, e); for (const k of errands.items(e)) errands.pick(S, e, k); errands.talk(S, e); errands.talk(S, e); } })).toBe(sum('errands'));
    expect(paid(() => { for (let k = 0; k < 2; k++) for (const id of STATS.home.keepsakes) secrets.find(S, id); })).toBe(total(shippedSources().filter((r) => STATS.home.keepsakes.includes(r.id))));
    expect(paid(() => { for (let k = 0; k < 2; k++) for (const id of Object.values(STATS).flatMap((L) => L.vistas)) sketch(S, id); for (const [e] of tierEffects()) apply(S, e); })).toBe(sum('activities'));
    expect(paid(() => { for (let k = 0; k < 2; k++) for (const id of rematch.keys()) rematch.win(S, id); })).toBe(sum('rematches'));
    expect(paid(() => { for (const q of Object.values(QUESTS)) apply(S, [...q.reward, ...q.set]); })).toBe(sum('side'));
    for (const k of ['errands', 'keepsakes', 'activities', 'rematches']) expect([k, sum(k) > 0]).toEqual([k, true]);
  });
  test('every boss module that names a rematch is in it (the defs are loaded)', () => {
    const ids = Object.keys(BOSS_DEFS).filter((id) => BOSS_DEFS[id].rematch);
    expect(ids).toContain('under_roots:rollo');
    expect(shippedSources().filter((r) => r.kind === 'rematches').map((r) => r.id).sort()).toEqual(ids.map((id) => 'rematch:' + id).sort());
  });
  test('every chest with gems counts once, by where it is: the island\'s, its caches, a dungeon\'s', () => {
    const rows = shippedSources(), gems = Object.assign({}, ...Object.values(STATS).map((L) => L.chestGems));
    expect(Object.fromEntries(rows.filter((r) => ['chests', 'caches', 'dungeons'].includes(r.kind)).map((r) => [r.id, r.total]))).toEqual(gems);
    const kind = (id) => rows.find((r) => r.id === id).kind;
    expect([kind('coin_0'), kind('home:thorn-woods'), kind('under_roots:r4:c1')]).toEqual(['chests', 'caches', 'dungeons']);
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
  });
  test('a planted land counts of itself: its chests, keepsakes, views and the Hollow with no petal; a land without an act throws', () => {
    const L = { chests: ['duskwick:c1', 'duskwick:c4'], chestGems: { 'duskwick:c1': 30, 'duskwick:c4': 0 }, keepsakes: ['duskwick:k1'], vistas: ['duskwick:v1'], hollows: ['hollow_duskwick_1', 'hollow_duskwick_2'], petals: ['hollow_duskwick_1:p1'] };
    expect(shippedSources({ duskwick: L }).filter((r) => r.id.includes('duskwick')).map((r) => [r.kind, r.id, r.total, r.acts.indexOf(1) + 1])).toEqual([
      ['chests', 'duskwick:c1', 30, 2], ['keepsakes', 'duskwick:k1', 25, 2], ['activities', 'vista:duskwick:v1', 5, 2], ['hollows', 'hollow_duskwick_2', HOLLOW_GEMS, 2]]);
    expect(() => shippedSources({ atlantis: L })).toThrow('land atlantis has no act');
    for (const land of Object.keys(STATS)) expect(Object.hasOwn(LAND_ACT, land)).toBe(true);
  });
  test('a Hollow is counted as its map has it: a petal, or a bag of gems', () => {
    const bags = Object.values(STATS).flatMap((L) => L.hollows).filter((id) => JSON.stringify(DUNGEON_DATA[id].levels).includes('*'));
    expect(shippedSources().filter((r) => r.kind === 'hollows').map((r) => r.id)).toEqual(bags);
  });
  test('a quest\'s gems count with no edit here', () => {
    addQuests([{ id: 'ss-98', n: 150, kind: 'side', steps: [{ id: 'a' }], reward: ['gems:+30'], set: ['gems:+5'] }]);
    try { expect(shippedSources().filter((r) => r.kind === 'side').find((r) => r.id === 'ss-98')).toMatchObject({ total: 35 }); } finally { removeQuests(['ss-98']); }
  });
  test('no table pays or takes gems where the ledger does not look (a dialogue line, a scene, a quest that charges)', () => {
    const counted = (e, where) => (where.startsWith('quest') || where.startsWith('activity') || where.startsWith('vista')) && parseEffect(e).n > 0;
    expect(storyEffects().filter(([e, where]) => parseEffect(e).kind === 'gems' && !counted(e, where))).toEqual([]);
  });
});

describe('the plan', () => {
  test('is the bible\'s table (systems.md#economy): both totals, and row for row what its lines add up to', () => {
    const md = bible('systems.md'), src = tableOf(md, '| Fixed sources | Count'), sinks = tableOf(md, '| One-time sinks | Seller');
    const of = (rows, k) => num(rows.at(-1).at(k));
    expect([total(PLANNED.sources), total(PLANNED.sinks)]).toEqual([of(src, 2), of(sinks, 3)]);
    expect(src.slice(0, -1).reduce((n, r) => n + num(r[2]), 0)).toBe(of(src, 2));
    expect(sinks.slice(0, -1).reduce((n, r) => n + num(r[3]), 0)).toBe(of(sinks, 3));
    const line = (head) => num(src.find((r) => r[0].startsWith(head))[2]), K = byKind(PLANNED.sources);
    expect({ side: K.side, activities: K.activities, dungeons: K.dungeons, hollows: K.hollows, dreams: K.dreams, chests: K.chests, keepsakes: K.keepsakes, caches: K.caches }).toEqual({
      side: line('Side stories'), activities: line('Activity tiers'), dungeons: line('Dungeon chests'), hollows: line('Hollow gem bags'), dreams: line('Dream first'),
      chests: 150 + line('New overworld'), keepsakes: 100 + line('New keepsakes'), caches: line('Home thornvine') + line('Home tool finds') });
  });
  // the act a step is played in: its milestone's in INDEX.md (a step cut in parts since: its first part's)
  const stepAct = (() => {
    const ACT = { I: 1, Interlude: 1, II: 2, III: 3, IV: 4, post: 5 }, md = roadmap('INDEX.md'), of = {}, ms = {};
    let at = null;
    for (const l of md.split('\n')) {
      const m = /^\| \[(M\d\d)\]\(#m\d\d\) \| (\w+) \|/.exec(l), h = /^## (M\d\d) /.exec(l), s = /^\| \d+ \| \[(S-\d+[a-z]?)\]/.exec(l);
      if (m) ms[m[1]] = ACT[m[2]]; else if (h) at = h[1]; else if (s) of[s[1]] = ms[at];
    }
    return (step) => of[step] ?? of[step + 'a'];
  })();
  /** 'The Rootdeep' | 'Kettle Isle' | 'Starseed Isle' … → the realm id */
  const landId = (name) => (name === 'Starseed Isle' ? 'home' : name.toLowerCase().replace(/^the /, '').split(' ')[0]);
  const spread = (list) => [1, 2, 3, 4, 5].map((a) => list.reduce((n, [act, k]) => n + (act === a ? k : 0), 0));
  const actsOf = (id) => PLANNED.sources.concat(PLANNED.sinks).find((r) => r.id === id).acts;
  test('a land opens in the act whose milestone unhides it', () => {
    const realms = tableOf(bible('systems.md'), '| id | Name | kind | Grid'), by = Object.fromEntries(realms.map((r) => [r[0].replaceAll('`', ''), stepAct(r[9])]));
    const lands = Object.keys(LAND_ACT).filter((l) => !['home', 'cloudbell'].includes(l));
    expect(Object.fromEntries(lands.map((l) => [l, LAND_ACT[l]]))).toEqual(Object.fromEntries(lands.map((l) => [l, by[l]])));
    expect([LAND_ACT.driftholm, LAND_ACT.starmeadow]).toEqual([3, 4]);
  });
  test('what a land has counts in its act: keepsakes, vistas, courses, chests, Kinako\'s pieces, its own stories', () => {
    const lands = tableOf(bible('systems.md'), '| Land | Acorns | Keepsakes').filter((r) => LAND_ACT[landId(r[0])]), away = lands.filter((r) => landId(r[0]) !== 'home');
    expect(away).toHaveLength(11);
    const count = (k) => spread(away.map((r) => [LAND_ACT[landId(r[0])], parseInt(r[k], 10)]));
    expect(actsOf('new keepsakes')).toEqual(count(2));
    expect(actsOf('vistas')).toEqual(count(4).map((n, i) => n + [3, 0, 1, 0, 0][i]));   // home's: three open, the Crown Balcony's behind the Ivy Gloves
    const side = bible('side-content.md');
    expect(actsOf('dash')).toEqual(spread(tableOf(side, '| Course | Land').map((r) => [LAND_ACT[landId(r[1])], 1])));
    expect(actsOf('kinako furnishings')).toEqual(spread(tableOf(side, '| # | Id | Name | Seller').map((r) => /^Kinako \((\w+)\)$/.exec(r[3])).filter(Boolean).map((m) => [LAND_ACT[landId(m[1])], 1])));
    // a story that stays on one land ends in the land's act, or in the one its unlock or its last step waits for (ss-39's star splinter)
    const own = tableOf(side, '| Id | Title | Owner').filter((r) => r[3] !== 'home' && LAND_ACT[landId(r[3])] && !/[,→(]/.test(r[3]));
    expect(own.length).toBeGreaterThan(20);
    for (const r of own) {
      const id = r[0].match(/ss-\d+/)[0], told = side.split(`#### ${id} `)[1].split('\n#### ')[0], waits = r[4] + told.match(/^\d\. .* after `flag:\w+`/gm);
      const act = Math.max(LAND_ACT[landId(r[3])], /mainEnding/.test(waits) ? 5 : /act2done/.test(waits) ? 3 : 1);
      expect([id, actsOf(id).indexOf(1) + 1]).toEqual([id, act]);
    }
  });
  test('a dungeon\'s chests, and what its tool opens on home, count in the act its steps are played in', () => {
    const rows = tableOf(bible('dungeons.md'), '| Dungeon | Realm id').filter((r) => /^[do]\d/.test(r[0]));
    expect(rows).toHaveLength(15);
    expect(actsOf('dungeon chests')).toEqual(spread(rows.map((r) => [stepAct(r[8].split(',')[0]), +r[4]])));
    const tool = (name) => stepAct(rows.find((r) => r[7].startsWith(name))[8].split(',')[0]), home = { glider: 'Leaf Glider', 'storm cave': 'Tide Bell', 'tide caches': 'Tide Bell', 'first ledge': 'Thistle Hook',
      'gull\'s nest': 'Thistle Hook', 'dig spots': 'Digging Paws', 'dig spot 3': 'Digging Paws', 'star doors': 'Starsong', 'bell hollow': 'Ember Sling', ivy: 'Ivy Gloves', 'sky nook': 'Cloudstep' };
    for (const [id, name] of Object.entries(home)) expect([id, actsOf(id).findIndex((n) => n > 0) + 1]).toEqual([id, tool(name)]);   // (home's finds open with a dungeon's tool)
  });
  test('a chest of Act II behind a tool of Act III counts in Act III, planned and built', () => {
    const md = bible('atlas-isles.md').split(/^## /m), late = [];
    for (const land of ['Duskwick', 'Pinewhistle', 'Archwater', 'Threemills']) {
      const rows = md.find((s) => s.startsWith(land + '\n')).split('\n').map((l) => l.split('|').map((c) => c.trim())).filter((c) => /^`chest-\d+`$/.test(c[1]));
      expect([land, rows.length]).toEqual([land, PLANNED.sources.find((r) => r.kind === 'chests' && r.id === land.toLowerCase()).count + 3]);
      for (const c of rows) if (/Digging Paws|Starsong|Starsteel/.test(c[4])) late.push(`${land.toLowerCase()}:c${c[1].match(/\d+/)[0]}`);
    }
    expect(late).toHaveLength(12);
    expect(LATE_CHESTS).toEqual(Object.fromEntries(late.map((id) => [id, 3])));
    expect(late.filter((id) => prizeIn(id))).toEqual([]);
    expect(['duskwick', 'pinewhistle', 'archwater', 'threemills'].map(actsOf)).toEqual([[0, 4, 3, 0, 0], [0, 8, 3, 0, 0], [0, 7, 2, 0, 0], [0, 7, 4, 0, 0]]);
    const L = { chests: [], chestGems: { 'duskwick:c1': 30, 'duskwick:c8': 30 }, keepsakes: [], vistas: [], hollows: [], petals: [] };
    expect(shippedSources({ duskwick: L }).filter((r) => r.kind === 'chests').map((r) => r.acts.indexOf(1) + 1)).toEqual([2, 3]);
  });
  test('every row adds up: count × each', () => {
    for (const r of [...PLANNED.sources, ...PLANNED.sinks]) expect([r.id, r.total, r.acts.reduce((a, b) => a + b, 0)]).toEqual([r.id, r.count * r.each, r.count]);
    expect(PLANNED.sources.find((r) => r.id === 'new rematches').count).toBe(11);
    expect(PLANNED.sinks.filter((r) => r.kind === 'furnishings').reduce((n, r) => n + r.count, 0)).toBe(16);
  });
  test('the 53 side stories pay what side-content.md says', () => {
    const rows = tableOf(bible('side-content.md'), '| Id | Title | Owner').filter((r) => r[0].startsWith('['));
    expect(PLANNED.sources.filter((r) => r.kind === 'side').map((r) => [r.id, r.total])).toEqual(rows.map((r) => [r[0].match(/ss-\d+/)[0], parseInt(r[5], 10)]));
    expect(rows).toHaveLength(53);
  });
  test('nothing is built that the plan does not have: no kind of source or sink is past its planned total', () => {
    for (const [now, plan] of [[shippedSources(), PLANNED.sources], [shippedSinks(built()), PLANNED.sinks]]) {
      const P = byKind(plan);
      for (const [k, n] of Object.entries(byKind(now))) expect([k, n <= (P[k] || 0) || `${n} gems built, ${P[k] || 0} planned`]).toEqual([k, true]);
    }
  });
  test('what home sells and pays is in the plan at today\'s prices', () => {
    const now = [...shippedSinks(built()), ...shippedSources()], sum = (f) => total(now.filter(f)), plan = (id) => [...PLANNED.sources, ...PLANNED.sinks].find((r) => r.id === id);
    for (const id of ['miso:heart', 'miso:sword']) expect([id, plan(id).total]).toEqual([id, sum((r) => r.id === id)]);
    expect(plan('guardian plushies').total).toBe(sum((r) => /^miso:plush_/.test(r.id)));
    expect(new Set(now.filter((r) => r.id.startsWith('miso:plush:')).map((r) => r.each))).toEqual(new Set([plan('new plushies').each]));
    expect([plan('home').total, plan('thornvine').total, plan('errands').total, plan('guardians').total, plan('home keepsakes').total]).toEqual([
      sum((r) => /^coin_/.test(r.id)), sum((r) => /^home:thorn-/.test(r.id)), sum((r) => r.kind === 'errands'), sum((r) => /^rematch:[a-z]+$/.test(r.id)), sum((r) => STATS.home.keepsakes.includes(r.id))]);
    expect(plan('sledding').total).toBe(sum((r) => r.id.startsWith('activity sled')));
    expect(plan('vistas').each).toBe(now.find((r) => r.id === 'vista:home:v1').each);
  });
});

describe('(1b) the prize chests', () => {
  const LANDS = ['duskwick', 'pinewhistle', 'archwater', 'threemills', 'rootdeep', 'glassway', 'kettle', 'saltglass'];
  test('24, three to each land of Acts II and III but Moonmere and Driftholm: a furnishing, a trim, a sticker; no chest and no item twice', () => {
    expect(CHEST_PRIZES).toHaveLength(24);
    expect(Object.keys(LAND_ACT).filter((l) => !['moonmere', 'driftholm'].includes(l) && [2, 3].includes(LAND_ACT[l]))).toEqual(LANDS);
    for (const land of LANDS) expect([land, CHEST_PRIZES.filter((p) => p.chest.startsWith(land + ':c')).map((p) => p.kind).sort()]).toEqual([land, ['furnishing', 'sticker', 'trim']]);
    for (const k of ['chest', 'item', 'name']) expect([k, new Set(CHEST_PRIZES.map((p) => p[k])).size]).toEqual([k, 24]);
    for (const p of CHEST_PRIZES) expect([p.chest, /^[a-z]+:c[1-9]\d?$/.test(p.chest), prizeIn(p.chest)]).toEqual([p.chest, true, p]);
    expect([prizeIn('coin_0'), prizeIn('duskwick:c1'), prizeIn('constructor')]).toEqual([null, null, null]);
  });
  test('are the bible\'s: the chests, items and names of systems.md\'s table, the furnishings #13-#20 of side-content.md', () => {
    // a cell: `chest-4` Name | `c10` Name (`trim_ember`, …) | `c05` "Name"
    const cell = (c) => { const m = c.match(/^`(?:chest-|c)0*(\d+)` "?([^"(]+?)"?(?: \(.*)?$/); return [+m[1], m[2]]; };
    const rows = tableOf(bible('systems.md'), '| Land | Furnishing'), mine = (land, kind) => { const p = CHEST_PRIZES.find((x) => x.kind === kind && x.chest.startsWith(land + ':')); return [+p.chest.split(':c')[1], p.name]; };
    expect(rows).toHaveLength(8);
    rows.forEach((r, i) => expect([LANDS[i], ...['furnishing', 'trim', 'sticker'].map((k) => mine(LANDS[i], k))]).toEqual([LANDS[i], ...r.slice(1).map(cell)]));
    const F = tableOf(bible('side-content.md'), '| # | Id | Name | Seller').filter((r) => +r[0] >= 13 && +r[0] <= 20);
    expect(CHEST_PRIZES.filter((p) => p.kind === 'furnishing').map((p) => [p.item, p.name])).toEqual(F.map((r) => [r[1].replaceAll('`', ''), r[2]]));
    const trims = tableOf(bible('art-audio.md'), '| Trim id | Name');
    expect(CHEST_PRIZES.filter((p) => p.kind === 'trim').map((p) => [p.item, p.name])).toEqual(trims.slice(0, 8).map((r) => [r[0].replaceAll('`', ''), r[1]]));
  });
  test('their words: at most 120 characters, and neither Kinako\'s "!!" nor Miso\'s "~"', () => {
    for (const p of CHEST_PRIZES) for (const s of [p.name, p.line]) expect([p.chest, s.length > 0 && s.length <= 120 && !/!!|~|…|\{/.test(s)]).toEqual([p.chest, true]);
  });
  test('the 30 gems of each are out of the planned gem chests: 96 of the 120', () => {
    const chests = PLANNED.sources.filter((r) => r.kind === 'chests' && r.id !== 'home');
    expect([chests.reduce((n, r) => n + r.count, 0), total(chests)]).toEqual([96, 2880]);
  });
  test('a land that is built has its three, and they pay no gems (from S-086a on)', () => {
    for (const p of CHEST_PRIZES) {
      const L = STATS[p.chest.split(':')[0]];
      if (!L || !L.chests.length) continue;
      expect([p.chest, L.chests.includes(p.chest), L.chestGems[p.chest] || 0]).toEqual([p.chest, true, 0]);
    }
  });
});
