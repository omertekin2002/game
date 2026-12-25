// Completion v2 (S-074; js/completion.js completionV2, docs/roadmap/bible/systems.md#completion): the land groups, the whole-game
// rows, what is hidden, and the one percentage. The generated totals themselves are tests/stats.test.js; the shipped tracker
// rows tests/completion.test.js. The boss defs come from js/boss/defs.js, which loads the boss modules (Three.js), so the globals
// they read are stubbed as tests/bestiary.test.js does.
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'bun:test';
import { completionV2, landOf, openIds, STORY_BEATS } from '../js/completion.js';
import { HEARTS, PETALS } from '../js/content/collect.js';
import { readFileSync } from 'node:fs';
import { CFG, ENEMY } from '../js/data.js';
import { BOSS_DEFS } from '../js/boss/rules.js';
import { addQuests, removeQuests } from '../js/quests.js';
import { REALMS } from '../js/realms/index.js';
import { STATS } from '../js/realms/stats.js';
import { freshState, loadSave } from '../js/save.js';
import { finishSave } from './lib/finished-save.js';

const NAMES = ['location', 'window'];
let before;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  await import('../js/boss/defs.js');
});
afterAll(() => { for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } });
afterEach(() => { removeQuests(['ss-99', 'ss-98']); delete BOSS_DEFS[HONK]; delete ENEMY.gull; });   // what a test planted

const fresh = () => freshState(CFG.seed), of = (S, stats = STATS, realms = REALMS) => completionV2(S, stats, realms);
const counts = (g) => Object.fromEntries(g.rows.map((r) => [r.k, [r.found, r.total]]));
const land = (c, id) => c.groups.find((g) => g.id === id), rowOf = (g, k) => g.rows.find((r) => r.k === k);
const EMPTY = { chests: [], chestGems: {}, keepsakes: [], acorns: [], hollows: [], vistas: [], regions: [], benches: [], toolFinds: [], bottles: [], logs: [], petals: [] };
/** a land that is not built yet, with some of everything, its dungeon and its Hollow */
const DUSK = { ...EMPTY, chests: ['duskwick:c1', 'lamplighters_tower:r1:c1'], keepsakes: ['duskwick:k1'], acorns: ['duskwick:a1', 'duskwick:a2'], hollows: ['hollow_duskwick_1'],
  vistas: ['duskwick:v1'], regions: ['duskwick:wickhaven', 'duskwick:reef'], benches: ['bench:duskwick:b1'], bottles: ['duskwick:1'], logs: ['duskwick:4', 'duskwick:9'], petals: ['hollow_duskwick_1:p1'] };
const withDusk = (hidden, tower = hidden) => ({ ...REALMS,
  duskwick: { id: 'duskwick', name: 'Duskwick', kind: 'overworld', parent: null, hidden },
  lamplighters_tower: { id: 'lamplighters_tower', name: 'The Tower', kind: 'dungeon', parent: 'duskwick', hidden: tower },
  hollow_duskwick_1: { id: 'hollow_duskwick_1', name: 'A Hollow', kind: 'hollow', parent: 'duskwick', hidden } });
const STATS2 = { ...STATS, duskwick: DUSK };
const HONK = 'lamplighters_tower:honk';
/** a boss with all a boss can bring, in the Tower */
const plantHonk = () => { BOSS_DEFS[HONK] = { id: HONK, realm: 'lamplighters_tower', name: 'Honk', model: 'boss_crab', bestiary: { card: 'card_honk' }, plushie: { desc: '', got: '' }, rematch: { hpK: 1, enrage: 1, gems: 1 } }; };
/** the totals of the rows `ks` of the whole game */
const totals = (c, ks) => Object.fromEntries(ks.map((k) => [k, (rowOf(c.game, k) || { total: 0 }).total]));

describe('the land groups and the whole-game rows', () => {
  test('a new game: home and Cloudbell, nothing found, the shipped totals', () => {
    const c = of(fresh());
    expect(c.groups.map((g) => [g.id, g.visited])).toEqual([['home', true], ['cloudbell', false]]);
    expect(counts(land(c, 'home'))).toEqual({ chests: [0, 18], keepsakes: [0, 4], hollows: [0, 2], vistas: [0, 3], regions: [0, 5], benches: [0, 5], guardians: [0, 3], errands: [0, 2] });
    expect(counts(land(c, 'cloudbell'))).toEqual({ regions: [0, 1] });
    expect(counts(c.game)).toEqual({ story: [0, 3], hearts: [3, 8], side: [0, 1], activities: [0, 1], plushies: [0, 3], rematches: [0, 3], bestiary: [0, 9], bottles: [0, 1] });
    expect([c.pct, c.done, c.game.full, c.game.found]).toEqual([0, false, false, 0]);   // (the three hearts he starts with are nothing done)
  });
  test('Duskwick (S-091) from the end of chapter 7 on, when Pip can sail there: its group, its bottle and its Lamp Logs; before it everything is as it was', () => {
    const S = fresh(), was = of(S); S.flags.ch7 = true;
    const c = of(S);
    expect(was.groups.map((g) => g.id)).toEqual(['home', 'cloudbell']);
    expect(c.groups.map((g) => [g.id, g.visited])).toEqual([['home', true], ['cloudbell', false], ['duskwick', false]]);
    expect(counts(land(c, 'duskwick'))).toMatchObject({ chests: [0, 10], keepsakes: [0, 4], acorns: [0, 6], hollows: [0, 2], vistas: [0, 2], regions: [0, 4], benches: [0, 5] });
    expect(counts(c.game)).toMatchObject({ bottles: [0, 2], logs: [0, 4] });   // (Lamp Log 1 among them: Granny Wick's, given in a scene)
    const F = finishSave(fresh());
    expect(of(F)).toMatchObject({ pct: 100, done: true });
  });
  test('each find counts in its own row, under the key the game saves', () => {
    const S = fresh();
    Object.assign(S.chests, { hc_meadow: true, 'home:thorn-woods': true }); S.secrets.stone = true; S.visited = { 0: true, 3: true, 'cloudbell:cloudbell': true };
    S.bosses.woods = true; S.errands = { clover: 2, ribbit: 1 }; S.seeds = { woods: 2, peaks: 1, shores: 0 }; S.plushies.woods = true; S.rematches.woods = true;
    S.quests['act-sledding'] = 2; S.bestiary = { slime: 3, bat: 0, woods: 1 }; S.maxHp = 10;
    let c = of(S);
    expect(counts(land(c, 'home'))).toEqual({ chests: [2, 18], keepsakes: [1, 4], hollows: [0, 2], vistas: [0, 3], regions: [2, 5], benches: [0, 5], guardians: [1, 3], errands: [1, 2] });   // a started errand is not one done
    expect(land(c, 'cloudbell')).toMatchObject({ visited: true, full: true, rows: [{ k: 'regions', found: 1, total: 1, full: true }] });
    expect(counts(c.game)).toEqual({ story: [1, 3], hearts: [5, 8], side: [0, 1], activities: [0, 1], plushies: [1, 3], rematches: [1, 3], bestiary: [2, 9], bottles: [0, 1] });   // seen is not poofed, nor a tier the top one
    S.quests['act-sledding'] = 'done';
    c = of(S);
    expect(rowOf(c.game, 'activities').full).toBe(true);
  });
  test('a row of nothing is not shown, and shows once the land has some', () => {
    const shown = of(fresh()).groups.flatMap((g) => g.rows.map((r) => r.k)).concat(of(fresh()).game.rows.map((r) => r.k));
    for (const k of ['acorns', 'toolFinds', 'dreams', 'logs', 'fish']) expect([k, shown.includes(k)]).toEqual([k, false]);
    const stats = { ...STATS, home: { ...STATS.home, acorns: ['home:a1'], vistas: ['home:v1', 'home:v2'], benches: ['bench:home:b1'], toolFinds: ['gate:home:blossom-run'], logs: ['home:14'], fish: ['fish:minnow'] } };
    const S = fresh();
    S.collect.vista['home:v2'] = true; S.travel['bench:home:b1'] = true; S.flags['gate:home:blossom-run'] = true; S.collect.fish['fish:minnow'] = 4;
    const c = of(S, stats);
    expect(counts(land(c, 'home'))).toMatchObject({ acorns: [0, 1], vistas: [1, 2], benches: [1, 1], toolFinds: [1, 1] });
    expect(counts(c.game)).toMatchObject({ logs: [0, 1], fish: [1, 1] });
  });
  test('a side story and a Dream count once they are in the game', () => {
    addQuests([{ id: 'ss-99', n: 152, kind: 'side', steps: [{ id: 'a', text: 'ui.comp.side' }] }, { id: 'ss-98', n: 151, kind: 'side', realm: 'duskwick', steps: [{ id: 'a', text: 'ui.comp.side' }] }]);
    const realms = { ...withDusk(true), dream_grumble: { id: 'dream_grumble', kind: 'dungeon', parent: 'home', hidden: false } }, S = fresh();
    S.quests['ss-99'] = 0;
    expect(counts(of(S, STATS2, realms).game)).toMatchObject({ side: [0, 2], dreams: [0, 1] });   // (Puddle's, S-077, and the planted one: Duskwick's story waits for its land)
    S.quests['ss-99'] = 'done'; S.collect.dream.dream_grumble = true;
    expect(counts(of(S, STATS2, realms).game)).toMatchObject({ side: [1, 2], dreams: [1, 1] });
    expect(rowOf(of(S, STATS2, { ...realms, ...withDusk(false) }).game, 'side')).toMatchObject({ found: 1, total: 3 });
  });
});

describe('hidden until whole', () => {
  test('a hidden land has no group and adds to no row; out, it has both', () => {
    const before = of(fresh()), hid = of(fresh(), STATS2, withDusk(true)), out = of(fresh(), STATS2, withDusk(false));
    expect(hid).toEqual(before);
    expect(counts(land(out, 'duskwick'))).toEqual({ chests: [0, 2], keepsakes: [0, 1], acorns: [0, 2], hollows: [0, 1], vistas: [0, 1], regions: [0, 2], benches: [0, 1] });
    expect(land(out, 'duskwick').visited).toBe(false);
    expect(counts(out.game)).toMatchObject({ bottles: [0, 2], logs: [0, 2] });
    // what a debug visit left in the save does not count while the land is hidden
    const S = fresh(); S.chests['duskwick:c1'] = true; S.collect.bottle['duskwick:1'] = true; S.visited['duskwick:reef'] = true;
    expect(of(S, STATS2, withDusk(true))).toEqual(before);
    expect(land(of(S, STATS2, withDusk(false)), 'duskwick')).toMatchObject({ visited: true, found: 2 });
  });
  test('a hidden dungeon of a land that is out counts nothing; its chests join the land when it opens', () => {
    expect(rowOf(land(of(fresh(), STATS2, withDusk(false, true)), 'duskwick'), 'chests').total).toBe(1);
    expect(rowOf(land(of(fresh(), STATS2, withDusk(false, false)), 'duskwick'), 'chests').total).toBe(2);
    // Under the Roots: its door opens with `hiddenTill`, and from then on Pip can have been in there
    const realms = { ...REALMS, under_roots: { ...REALMS.under_roots, hidden: true, hiddenTill: 'flag:wennaAwake' } }, S = fresh();
    const chests = () => rowOf(land(of(S, STATS, realms), 'home'), 'chests').total, n = chests();
    S.flags.wennaAwake = true;
    expect(chests()).toBe(n + STATS.home.chests.filter((id) => id.startsWith('under_roots:')).length);
    expect(chests()).toBeGreaterThan(n);
  });
  test('a boss, a creature and a Dream wait for their realm: 100 % is never out of reach', () => {
    const KS = ['plushies', 'rematches', 'bestiary', 'dreams'], now = totals(of(fresh()), KS), S = finishSave(fresh());
    plantHonk();
    ENEMY.gull = { name: 'Gull', realm: 'duskwick' };
    const realms = (land, tower) => ({ ...withDusk(land, tower), dream_honk: { id: 'dream_honk', kind: 'dungeon', parent: 'duskwick', hidden: tower } });
    const more = (land, tower) => { const c = totals(of(fresh(), STATS, realms(land, tower)), KS); return KS.map((k) => c[k] - now[k]); };
    expect(more(true, true)).toEqual([0, 0, 0, 0]);
    expect(of(S, STATS, realms(true, true))).toMatchObject({ pct: 100, done: true });
    expect(more(false, true)).toEqual([0, 0, 1, 0]);    // the land is out: its creature; the Tower's boss and the Dream not yet
    expect(more(true, false)).toEqual([0, 0, 0, 0]);    // a dungeon that is out, under a land that is not, is out of reach
    expect(more(false, false)).toEqual([1, 1, 2, 1]);
    expect(of(S, STATS, realms(false, false)).done).toBe(false);
  });
  test('a dungeon that is out counts nothing under a land that is not: its chests, its bottles, its beat of the story', () => {
    const S = fresh(); S.flags['beacon:duskwick'] = 4;
    // (as if the Tower's finds had a list of their own: a list goes by the realm in the id)
    const stats = { ...STATS, home: { ...STATS.home, logs: ['lamplighters_tower:1'] }, duskwick: { ...STATS.duskwick, logs: [] } };
    expect(of(S, stats, withDusk(true, false))).toEqual(of(fresh()));
    expect(rowOf(of(S, stats, withDusk(false, false)).game, 'logs').total).toBe(1);
    expect(openIds(S, STATS2, withDusk(true, false), 'chests')).toEqual(openIds(S, STATS, REALMS, 'chests'));
  });
  test('a beat of the story counts once the realm it is earned in is out', () => {
    const S = fresh(); S.flags['beacon:duskwick'] = 4;
    expect(rowOf(of(S, STATS2, withDusk(false, true)).game, 'story')).toMatchObject({ found: 0, total: 3 });
    expect(rowOf(of(S, STATS2, withDusk(false, false)).game, 'story')).toMatchObject({ found: 1, total: 4 });
    const all = { ...withDusk(false) };
    for (const [, id] of STORY_BEATS) all[id] ||= { id, kind: 'overworld', parent: null, hidden: false };
    expect(rowOf(of(S, STATS2, all).game, 'story').total).toBe(11);   // 3 Starseeds, 4 beacons, 3 stones, the main ending
  });
  test('landOf: a dungeon, a house and a Hollow belong to the land above them', () => {
    const R = { ...withDusk(false), dream_deep: { kind: 'dungeon', parent: 'lamplighters_tower' } };
    expect(['home', 'cloudbell', 'under_roots', 'nook', 'duskwick', 'hollow_duskwick_1', 'dream_deep', 'nowhere'].map((id) => landOf(R, id))).toEqual(['home', 'cloudbell', 'home', 'home', 'duskwick', 'duskwick', 'duskwick', 'nowhere']);
  });
  test('landOf: a variant belongs to the land it shows in another light, not to the one its way in is in', () => {
    // the Remembered Isle as its step has it (steps/M21-M23.md S-188), with a house of its own
    const R = { ...REALMS, rootdeep: { id: 'rootdeep', kind: 'cavern', parent: null, hidden: false }, remembered: { id: 'remembered', kind: 'variant', variantOf: 'home', parent: 'rootdeep', hidden: false },
      old_mill: { kind: 'interior', parent: 'remembered' }, night: { kind: 'variant', variantOf: 'home' } };
    expect(['rootdeep', 'remembered', 'old_mill', 'night'].map((id) => landOf(R, id))).toEqual(['rootdeep', 'home', 'home', 'home']);
    const S = fresh(); S.realm = { id: 'remembered', spawn: null };
    const stats = { ...STATS, home: { ...STATS.home, acorns: ['remembered:a1'] }, rootdeep: EMPTY }, c = of(S, stats, R);
    expect([land(c, 'home').visited, land(c, 'rootdeep').visited, rowOf(land(c, 'home'), 'acorns').total]).toEqual([true, false, 1]);
  });
});

describe('hearts', () => {
  test('maxHp against the hearts there are: those Pip starts with, the chests, the shop, one for each six petals', () => {
    const at = (maxHp, stats = STATS, realms = REALMS) => { const S = fresh(); S.maxHp = maxHp; return rowOf(of(S, stats, realms).game, 'hearts'); };
    const now = HEARTS.filter((h) => !h.step && h.id !== 'petals' && !h.land).reduce((n, h) => n + h.hearts, 0);
    // S-092: Kinako's joins them with his land, from chapter 7 on
    { const S = fresh(); S.flags.ch7 = true; expect(rowOf(of(S).game, 'hearts').total - rowOf(of(fresh()).game, 'hearts').total).toBe(1); }
    expect(at(CFG.startHp)).toMatchObject({ found: 3, total: now, full: false });
    expect(at(now * 2 - 2)).toMatchObject({ found: now - 1, full: false });
    expect(at(now * 2)).toMatchObject({ found: now, full: true });
    const petals = (n) => ({ ...STATS, home: { ...STATS.home, petals: PETALS.filter((k) => k.includes(':')).slice(0, n) } });
    // petals in a hidden Hollow count nothing; five make no heart, six do
    const realms = (hidden) => ({ ...REALMS, ...Object.fromEntries(PETALS.filter((k) => k.includes(':')).map((k) => k.split(':')[0]).map((id) => [id, { id, kind: 'hollow', parent: 'home', hidden }])) });
    expect([5, 6, 11, 12].map((n) => at(6, petals(n), realms(true)).total - now)).toEqual([0, 0, 0, 0]);
    expect([5, 6, 11, 12].map((n) => at(6, petals(n), realms(false)).total - now)).toEqual([0, 1, 1, 2]);
  });
});

describe('the percentage', () => {
  test('a finished save is 100 % and done, before and after a load; one row short is 99 at most', () => {
    const S = finishSave(fresh()), c = of(S);
    for (const g of [...c.groups, c.game]) for (const r of g.rows) expect([g.id, r.k, r.found, r.full]).toEqual([g.id, r.k, r.total, true]);
    expect([c.pct, c.done]).toEqual([100, true]);
    expect(of(loadSave(JSON.parse(JSON.stringify(S)), CFG.seed))).toEqual(c);
  });
  test('each thing left out takes its row and the 100 % away', () => {
    const less = [];
    const drop = (what, k, fn) => less.push([what, k, fn]);
    for (const id of STATS.home.chests.filter((x) => !x.startsWith('under_roots'))) drop(id, 'chests', (S) => { delete S.chests[id]; });
    for (const id of STATS.home.keepsakes) drop(id, 'keepsakes', (S) => { delete S.secrets[id]; });
    for (const id of STATS.home.benches) drop(id, 'benches', (S) => { delete S.travel[id]; });
    for (const id of [...STATS.home.regions, ...STATS.cloudbell.regions]) drop(id, 'regions', (S) => { delete S.visited[id]; });
    for (const id of ['woods', 'peaks', 'shores']) {
      drop(id, 'guardians', (S) => { delete S.bosses[id]; }); drop(id, 'story', (S) => { S.seeds[id] = 1; });
      drop(id, 'plushies', (S) => { delete S.plushies[id]; }); drop(id, 'rematches', (S) => { delete S.rematches[id]; });
    }
    for (const id of Object.keys(ENEMY).filter((k) => ENEMY[k].realm === 'home' && !ENEMY[k].from)) drop(id, 'bestiary', (S) => { S.bestiary[id] = 0; });
    drop('clover', 'errands', (S) => { S.errands.clover = 1; }); drop('heart', 'hearts', (S) => { S.maxHp -= 2; });
    drop('act-sledding', 'activities', (S) => { S.quests['act-sledding'] = 2; });
    expect(new Set(less.map((x) => x[1])).size).toBeGreaterThanOrEqual(10);
    for (const [what, k, fn] of less) {
      const S = finishSave(fresh());
      fn(S);
      const c = of(S), short = [...c.groups, c.game].flatMap((g) => g.rows).filter((r) => !r.full).map((r) => r.k);
      expect([what, short, c.done, c.pct < 100]).toEqual([what, [k], false, true]);
    }
  });
  test('it caps at 99 until every row is full, however little is missing', () => {
    const many = Array.from({ length: 400 }, (_, i) => 'home:a' + (i + 1)), stats = { ...STATS, home: { ...STATS.home, acorns: many } };
    const S = finishSave(fresh(), stats);
    expect(of(S, stats).pct).toBe(100);
    delete S.collect.acorn['home:a7'];
    expect([of(S, stats).pct, of(S, stats).done]).toEqual([99, false]);
  });
  test('each thing once: a heart chest, the shipped bottle and a calmed guardian fill two rows and count as one', () => {
    // 18 chests, 4 keepsakes, 5 + 1 regions, 3 guardians, 2 errands, 3 Starseeds, Miso's heart, 1 activity, 3 plushies, 3 rematches, 6 creatures,
    // 3 vistas (S-076), 2 Hollows (S-073), 5 benches (S-082a), 1 side story (S-077)
    const N = 18 + 4 + 6 + 3 + 2 + 3 + 1 + 1 + 3 + 3 + 6 + 3 + 2 + 5 + 1;
    const pct = (fn) => { const S = fresh(); fn(S); return of(S).pct; }, one = (n) => Math.floor((100 * n) / N);
    for (let n = 1; n <= 18; n++) expect(pct((S) => { for (const id of STATS.home.chests.slice(0, n)) S.chests[id] = true; S.maxHp += 2 * Math.min(4, n); })).toBe(one(n));
    expect(pct((S) => { S.secrets.bottle = true; S.collect.bottle['home:12'] = true; })).toBe(one(1));
    expect(pct((S) => { S.bosses.woods = true; S.bestiary.woods = 1; })).toBe(one(1));
    expect(pct((S) => { S.maxHp += 2; })).toBe(one(1));   // Miso's heart: no chest opened for it
  });
  test('guardians calmed before the Bestiary shipped are done in both rows: a finished v6 save can come to 100 %', () => {
    const v6 = JSON.parse(readFileSync(new URL('./fixtures/saves/v6-bloomed.json', import.meta.url), 'utf8')), S = loadSave(v6, CFG.seed);
    expect([Object.keys(S.bosses).sort(), S.bestiary]).toEqual([['peaks', 'shores', 'woods'], {}]);
    let c = of(S);
    expect([rowOf(land(c, 'home'), 'guardians'), rowOf(c.game, 'bestiary')]).toMatchObject([{ found: 3, total: 3 }, { found: 3, total: 9 }]);
    // all that is new since then done, and no guardian met a second time but for his rematch
    const F = finishSave(fresh());
    for (const k of ['chests', 'secrets', 'visited', 'travel', 'flags', 'collect', 'errands', 'quests', 'plushies', 'rematches', 'seeds', 'maxHp']) S[k] = F[k];
    for (const e of Object.keys(F.bestiary)) if (!S.bosses[e]) S.bestiary[e] = 1;
    c = of(S);
    expect([rowOf(c.game, 'bestiary').full, c.pct, c.done]).toEqual([true, 100, true]);
    // seen again and not calmed again: still done. One never calmed, only seen, is not
    S.bestiary.woods = 0;
    expect(of(S).done).toBe(true);
    for (const id of ['woods', 'peaks', 'shores']) {
      const T = structuredClone(S); delete T.bosses[id]; T.bestiary[id] = 0;
      expect([rowOf(land(of(T), 'home'), 'guardians').found, rowOf(of(T).game, 'bestiary').found, of(T).done]).toEqual([2, 8, false]);
    }
  });
  test('the keepsake bottle is Bottle 12 the moment it is opened, before the next load marks it', () => {
    const S = fresh(); S.secrets.bottle = true;
    const c = of(S);
    expect([rowOf(c.game, 'bottles').full, rowOf(land(c, 'home'), 'keepsakes').found]).toEqual([true, 1]);
  });
});

test('unknown, stale and inherited keys count nothing; missing fields are nothing found; the save is not changed', () => {
  const S = fresh();
  Object.assign(S.chests, { nowhere: true, 'home:thorn-moon': true }); S.visited = { 9: true, 'cloudbell:attic': true }; S.bosses.kraken = true; S.collect.bottle['home:11'] = true; S.rematches.kraken = true; S.plushies['plush:kraken'] = true;
  expect(of(S)).toEqual(of(fresh()));
  const bare = of({}, { home: { ...EMPTY, chests: ['constructor'], regions: ['toString'] } });
  expect([bare.pct, land(bare, 'home').found]).toEqual([0, 0]);
  expect(of(undefined).pct).toBe(0);
  const F = finishSave(fresh()), text = JSON.stringify(F);
  of(F);
  expect(JSON.stringify(F)).toBe(text);
});
