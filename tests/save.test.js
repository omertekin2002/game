// Save schema: round trip, migration and load-time normalization (js/save.js). Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CFG, SECRETS, SEED_ORDER } from '../js/data.js';
import { count as itemCount } from '../js/items.js';
import { worldAll } from './lib/world-cache.js';
import { COLLECT, FLAG_KEY, ID_RE, MIGRATIONS, SAVE_VERSION, TRAVEL_KEY, freshState, isCollect, isId, loadSave, migrate, normalize, v7Flags, v8Fields, v9Fields } from '../js/save.js';
import { count, has, mark } from '../js/content/collect.js';

const SEED = 7151;
const roundTrip = (s) => JSON.parse(JSON.stringify(s));
const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/saves/${name}.json`, import.meta.url), 'utf8'));
// the flags MIGRATIONS[6] derives: woods and peaks beaten (mid-game), and all three beaten plus the bloom (after the ending)
const MID_FLAGS = { 'calm:woods': 1, 'handover:woods': true, 'calm:peaks': 2, 'handover:peaks': true };
const END_FLAGS = { bloom: true, 'calm:woods': 1, 'handover:woods': true, 'calm:peaks': 2, 'handover:peaks': true, 'calm:shores': 3, 'handover:shores': true };

function midGame() {
  return {
    ...freshState(SEED),
    hp: 7, maxHp: 10, coins: 143, potions: 2, swordLevel: 2,
    seeds: { woods: 2, peaks: 1, shores: 0 },
    chests: { c0: true, c5: true, c11: true },
    bosses: { woods: true, peaks: true },
    shopHeart: true, ending: false, tod: 0.8125,
    visited: { 0: true, 1: true, 2: true },
    introDone: true, controlsSeen: true, playTime: 1834.25,
    px: 12.5, pz: -40.25, facing: -1.25,
    errands: { clover: 1 }, shells: { shell2: true, shell4: true },
    plushies: { woods: true },
    rematches: {},
    secrets: { acorn: true },
    flags: { ...MID_FLAGS, wennaAwake: true, 'planting': 0 },
    // v8: in home, with something in every container (the ids are the bible's examples, unknown to this build)
    realm: { id: 'home', spawn: null },
    items: { hook: 1, bun: 4, potion_belt: 2 },
    quests: { 'ss-07': 'done', 'mq-ch8': 2, first_step: 0 },
    abilities: { glide: true },
    travel: { 'bench:kettle:b2': true, 'gate:home': true, 'chart:duskwick': true },
    bestiary: { slime: 12, bat: 0, 'whistlehollow:mossmantle': 1 },
    // R12 (docs/roadmap/steps/M05-M08.md): the dungeon state's shape, entity ids as the compiler writes them
    dungeons: { under_roots: { keys: 2, bigKey: true, map: true, compass: false, done: false, open: { 'r2:D1': true, 'r1:L1': true }, lit: { 'r7:l1': true },
      blocks: { 'r3:b1': [3, 4], 'r3:b2': [0, 255] }, state: { 'r9:G1': 'EW', 'tide:A': 'high', 'r4:v1': true, n: 2 }, rooms: { r1: true, r2: true } } },
    // v9: something of every kind
    collect: {
      acorn: { 'home:a1': true, 'saltglass:a11': true }, bottle: { 'duskwick:1': true }, log: { 'duskwick:1': true, 'saltglass:30': true },
      petal: { 'hollow_home_1:p1': true, 'hundred_lamps:p1': true, 'act-spore-rally': true }, vista: { 'home:v4': true }, fish: { 'fish:puddle-minnow': 3 },
      hollow: { hollow_home_1: true }, dash: { 'dash:home': 412 }, dream: { dream_grumble: true },
    },
  };
}

const V8_KEYS = Object.keys(v8Fields());
const V9_KEYS = Object.keys(v9Fields());
const without = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

// A v8 save as main wrote it (SAVE_VERSION 8: no collect maps yet)
function v8Save() {
  return { ...without(midGame(), V9_KEYS), v: 8 };
}

// A v7 save as main wrote it (SAVE_VERSION 7: no realm or content containers yet)
function v7Save() {
  return { ...without(v8Save(), V8_KEYS), v: 7 };
}

// A v6 save as main wrote it (SAVE_VERSION 6: no flags yet)
function v6Save() {
  const { flags, ...s } = v7Save();
  return { ...s, v: 6 };
}

// A v2 save as main wrote it (SAVE_VERSION 2: no errands, shells, plushies, rematches, secrets or flags yet): mid-game, and after the ending
function v2Save(ending = false) {
  const { errands, shells, plushies, rematches, secrets, flags, ...s } = v6Save();
  return ending
    ? { ...s, v: 2, ending: true, seeds: { woods: 2, peaks: 2, shores: 2 }, bosses: { woods: true, peaks: true, shores: true }, pitch: 0.2, controlsV: 2 }
    : { ...s, v: 2 };
}

// Every field the game reads has the right type and is in range.
function expectPlayable(s) {
  expect(s.v).toBe(SAVE_VERSION);
  expect(Number.isFinite(s.seed)).toBe(true);
  expect(Number.isInteger(s.maxHp)).toBe(true);
  expect(s.maxHp).toBeGreaterThanOrEqual(CFG.startHp);
  expect(s.maxHp).toBeLessThanOrEqual(CFG.maxHp);
  expect(Number.isInteger(s.hp)).toBe(true);
  expect(s.hp).toBeGreaterThanOrEqual(1);
  expect(s.hp).toBeLessThanOrEqual(s.maxHp);
  expect(Number.isInteger(s.coins)).toBe(true);
  expect(s.coins).toBeGreaterThanOrEqual(0);
  expect(Number.isInteger(s.potions)).toBe(true);
  expect(s.potions).toBeGreaterThanOrEqual(0);
  expect(s.potions).toBeLessThanOrEqual(CFG.potionMax);
  expect([1, 2]).toContain(s.swordLevel);
  for (const k of ['seeds', 'chests', 'bosses', 'visited', 'errands', 'shells', 'plushies', 'rematches', 'secrets', 'flags', ...V8_KEYS, ...V9_KEYS]) {
    expect(s[k] !== null && typeof s[k] === 'object' && !Array.isArray(s[k])).toBe(true);
  }
  for (const id of SEED_ORDER) expect([0, 1, 2]).toContain(s.seeds[id]);
  for (const k of Object.keys(s.errands)) expect([1, 2]).toContain(s.errands[k]);
  for (const k of Object.keys(s.shells)) expect(s.shells[k]).toBe(true);
  for (const m of ['bosses', 'plushies', 'rematches', 'secrets', 'items', 'quests', 'abilities', 'bestiary', 'dungeons']) for (const k of Object.keys(s[m])) expect(isId(k)).toBe(true);
  for (const m of ['bosses', 'plushies', 'rematches', 'secrets', 'abilities', 'travel']) for (const v of Object.values(s[m])) expect(v).toBe(true);
  for (const k of Object.keys(s.visited)) expect(/^[0-4]$/.test(k) || (isId(k) && k.includes(':'))).toBe(true);
  for (const k of Object.keys(s.travel)) expect(TRAVEL_KEY.test(k)).toBe(true);
  for (const v of Object.values(s.items)) expect(Number.isInteger(v) && v >= 1 && v <= 999).toBe(true);
  for (const v of Object.values(s.quests)) expect(v === 'done' || (Number.isInteger(v) && v >= 0 && v <= 63)).toBe(true);
  for (const v of Object.values(s.bestiary)) expect(Number.isInteger(v) && v >= 0 && v <= 9999).toBe(true);
  expect(Object.keys(s.collect)).toEqual(Object.keys(COLLECT));
  for (const [kind, m] of Object.entries(s.collect)) for (const [k, v] of Object.entries(m)) expect([kind, k, v, isCollect(kind, k, v)]).toEqual([kind, k, v, true]);
  expect(isId(s.realm.id)).toBe(true);
  expect(s.realm.spawn === null || (typeof s.realm.spawn === 'string' && s.realm.spawn.length >= 1 && s.realm.spawn.length <= 24)).toBe(true);
  for (const [k, v] of Object.entries(s.flags)) { expect(FLAG_KEY.test(k)).toBe(true); expect(v === true || (typeof v === 'number' && Number.isFinite(v))).toBe(true); }
  for (const k of ['shopHeart', 'ending', 'introDone', 'controlsSeen']) expect(typeof s[k]).toBe('boolean');
  expect(s.tod).toBeGreaterThanOrEqual(0);
  expect(s.tod).toBeLessThan(1);
  expect(Number.isFinite(s.playTime) && s.playTime >= 0).toBe(true);
  for (const k of ['px', 'pz', 'facing']) expect(s[k] === null || Number.isFinite(s[k])).toBe(true);
  expect((s.px === null) === (s.pz === null)).toBe(true);
}

describe('round trip', () => {
  test('a fresh state survives save and load unchanged', () => {
    const s = freshState(SEED);
    expect(loadSave(roundTrip(s), SEED)).toEqual(s);
  });

  test('a save from another island keeps its own seed', () => {
    const s = { ...midGame(), seed: 1234 };
    expect(loadSave(roundTrip(s), SEED).seed).toBe(1234);
  });

  test('unknown extra fields are kept', () => {
    expect(loadSave({ ...freshState(SEED), extra: { a: 1 } }, SEED).extra).toEqual({ a: 1 });
  });

  test('loading does not mutate the raw save', () => {
    const raw = { ...roundTrip(midGame()), hp: 999, chests: null };
    const copy = roundTrip(raw);
    loadSave(raw, SEED);
    expect(raw).toEqual(copy);
  });
});

describe('migrate', () => {
  test('the current version needs no steps', () => {
    expect(SAVE_VERSION).toBe(9);
    expect(Object.keys(MIGRATIONS)).toEqual(['2', '3', '4', '5', '6', '7', '8']);
    expect(migrate(roundTrip(midGame()))).toEqual(midGame());
  });

  test.each([['mid-game', false], ['after the ending', true]])('a v2 save (%s) migrates to v9 with every field kept', (_name, ending) => {
    const v2 = roundTrip(v2Save(ending));
    const flags = ending ? END_FLAGS : MID_FLAGS;
    const m = migrate(v2);
    expect(m).toEqual({ ...v2, v: 9, ...v8Fields(), ...v9Fields(), errands: {}, shells: {}, plushies: {}, rematches: {}, secrets: {}, flags });
    expect(v2.v).toBe(2); // input untouched
    const s = loadSave(roundTrip(v2Save(ending)), SEED);
    expectPlayable(s);
    expect(s).toEqual({ ...v2, v: 9, ...v8Fields(), ...v9Fields(), errands: {}, shells: {}, plushies: {}, rematches: {}, secrets: {}, flags });   // normalize keeps every v2 field as it was
  });

  test('a v3 save migrates to v9 with every field kept and no plushies', () => {
    const { plushies, rematches, secrets, ...base } = v6Save();
    const v3 = roundTrip({ ...base, v: 3 });
    const m = migrate(v3);
    expect(m).toEqual({ ...v3, v: 9, ...v8Fields(), ...v9Fields(), plushies: {}, rematches: {}, secrets: {}, flags: MID_FLAGS });
    expect(v3.v).toBe(3); // input untouched
    const s = loadSave(roundTrip(v3), SEED);
    expectPlayable(s);
    expect(s).toEqual({ ...v3, v: 9, ...v8Fields(), ...v9Fields(), plushies: {}, rematches: {}, secrets: {}, flags: MID_FLAGS });   // normalize keeps every v3 field (errands and shells included)
  });

  test('a v4 save migrates to v9 with every field kept and no rematches', () => {
    const { rematches, secrets, ...base } = v6Save();
    const v4 = roundTrip({ ...base, v: 4 });
    const m = migrate(v4);
    expect(m).toEqual({ ...v4, v: 9, ...v8Fields(), ...v9Fields(), rematches: {}, secrets: {}, flags: MID_FLAGS });
    expect(v4.v).toBe(4); // input untouched
    const s = loadSave(roundTrip(v4), SEED);
    expectPlayable(s);
    expect(s).toEqual({ ...v4, v: 9, ...v8Fields(), ...v9Fields(), rematches: {}, secrets: {}, flags: MID_FLAGS });   // normalize keeps every v4 field (plushies, errands and shells included)
  });

  test('a v5 save migrates to v9 with every field kept and no secrets', () => {
    const { secrets, ...base } = v6Save();
    const v5 = roundTrip({ ...base, v: 5 });
    const m = migrate(v5);
    expect(m).toEqual({ ...v5, v: 9, ...v8Fields(), ...v9Fields(), secrets: {}, flags: MID_FLAGS });
    expect(v5.v).toBe(5); // input untouched
    const s = loadSave(roundTrip(v5), SEED);
    expectPlayable(s);
    expect(s).toEqual({ ...v5, v: 9, ...v8Fields(), ...v9Fields(), secrets: {}, flags: MID_FLAGS });   // normalize keeps every v5 field (rematches, plushies, errands and shells included)
  });

  test('a save that already carries a field its version did not have still starts that field empty', () => {
    const cases = [
      [{ ...roundTrip(midGame()), v: 3, plushies: { woods: true } }, { plushies: {}, rematches: {}, secrets: {} }],
      [{ ...roundTrip(midGame()), v: 4, rematches: { woods: true } }, { rematches: {}, secrets: {} }],
      [{ ...roundTrip(midGame()), v: 5, secrets: { acorn: true } }, { secrets: {} }],
      [{ ...roundTrip(v2Save()), errands: { clover: 2 }, shells: { shell1: true } }, { errands: {}, shells: {}, plushies: {}, rematches: {}, secrets: {} }],
    ];
    for (const [raw, empty] of cases) expect(migrate(raw)).toMatchObject({ v: 9, ...empty, ...v9Fields() });
  });

  test('runs an older-version step and stamps the current version', () => {
    // synthetic v1 layout: gems instead of coins, chests as an array of ids
    const v1 = { v: 1, seed: SEED, hp: 4, gems: 30, chests: ['c1', 'c2'] };
    const calls = [];
    const steps = {
      ...MIGRATIONS,
      1: (s) => {
        calls.push(s.v);
        const { gems, ...rest } = s;
        return { ...rest, coins: gems, chests: Object.fromEntries(s.chests.map((id) => [id, true])) };
      },
    };
    const m = migrate(v1, steps);
    expect(calls).toEqual([1]);
    expect(m.v).toBe(SAVE_VERSION);
    expect(m.errands).toEqual({}); // then the real v2 → v3, v3 → v4, v4 → v5, v5 → v6, v6 → v7, v7 → v8 and v8 → v9 steps
    expect(m.collect).toEqual(v9Fields().collect);
    expect(m.plushies).toEqual({});
    expect(m.rematches).toEqual({});
    expect(m.secrets).toEqual({});
    expect(m.flags).toEqual({});
    expect(m.coins).toBe(30);
    expect(m.chests).toEqual({ c1: true, c2: true });
    expect('gems' in m).toBe(false);
    expect(v1.v).toBe(1); // input untouched

    const s = loadSave(v1, SEED, steps);
    expectPlayable(s);
    expect(s.coins).toBe(30);
    expect(s.hp).toBe(4);
    expect(s.chests).toEqual({ c1: true, c2: true });
  });

  test('an older version with no registered step is unusable', () => {
    expect(migrate({ v: 1, seed: SEED })).toBeNull();
    expect(loadSave({ v: 1, seed: SEED }, SEED)).toBeNull();
  });

  test('a step that throws or returns garbage makes the save unusable', () => {
    expect(migrate({ v: 1, seed: SEED }, { 1: () => { throw new Error('boom'); } })).toBeNull();
    expect(migrate({ v: 1, seed: SEED }, { 1: () => null })).toBeNull();
    expect(migrate({ v: 1, seed: SEED }, { 1: (s) => ({ ...s, seed: undefined }) })).toBeNull();
  });

  test('returns null for every unusable save: not an object, no or a bad v, a newer v, no seed', () => {
    const cases = {
      'null': null,
      'undefined': undefined,
      'a number': 42,
      'a string': 'save',
      'an array': [1, 2],
      'no v': { seed: SEED },
      'a non-integer v': { v: 1.5, seed: SEED },
      'a string v': { v: '2', seed: SEED },
      'v of 0': { v: 0, seed: SEED },
      'a newer v': { ...freshState(SEED), v: SAVE_VERSION + 1 },
      'no seed': { ...freshState(SEED), seed: undefined },
      'a null seed': { ...freshState(SEED), seed: null },
    };
    for (const [name, raw] of Object.entries(cases)) {
      expect(migrate(raw), name).toBeNull();
      expect(loadSave(raw, SEED), name).toBeNull();
    }
  });
});

describe('normalize', () => {
  const base = () => roundTrip(midGame());
  const load = (patch) => {
    const s = loadSave({ ...base(), ...patch }, SEED);
    expectPlayable(s);
    return s;
  };

  test('null, array, string or number in any container or id map becomes an empty object', () => {
    const containers = ['chests', 'bosses', 'visited', 'shells', 'errands', 'plushies', 'rematches', 'secrets', 'flags', 'items', 'quests', 'abilities', 'travel', 'bestiary', 'dungeons'];
    for (const k of containers) for (const bad of [null, [true, true], 'x', 3]) expect(load({ [k]: bad })[k], k).toEqual({});
  });

  test('S-035a: items stay shape-only: a lantern: 3 reads as 1 through js/items.js and keeps 3 on disk; an unknown id stays', () => {
    const raw = { ...freshState(SEED), items: { lantern: 3, spoon_of_tomorrow: 7 } };
    const s = loadSave(roundTrip(raw), SEED);
    expect(s.items).toEqual({ lantern: 3, spoon_of_tomorrow: 7 });
    expect([itemCount(s, 'lantern'), itemCount(s, 'spoon_of_tomorrow')]).toEqual([1, 7]);
    expect(loadSave(roundTrip(s), SEED).items).toEqual({ lantern: 3, spoon_of_tomorrow: 7 });   // saved again: still 3
  });
  test('flag maps keep truthy entries as true and drop falsy ones', () => {
    expect(load({ chests: { c1: true, c2: 1, c3: false, c4: null } }).chests).toEqual({ c1: true, c2: true });
  });

  test('errand states are clamped to 1 / 2 (0 and junk dropped); shells become flags', () => {
    expect(load({ errands: { clover: 7, ribbit: -1, hoot: 'x', digby: 1.4, miso: 1.6, a: 2, b: 0, c: null } }).errands).toEqual({ clover: 2, digby: 1, miso: 2, a: 2 });
    expect(load({ shells: { shell1: 1, shell2: 'yes', shell3: false, shell4: 0 } }).shells).toEqual({ shell1: true, shell2: true });
  });

  test('rematches keep any id, as flags (truthy → true; malformed ids and falsy values dropped)', () => {
    expect(load({ rematches: { woods: 1, shores: 'yes', peaks: false, kraken: true, 'whistlehollow:mossmantle': true, 'Bad Key!': true } }).rematches).toEqual({ woods: true, shores: true, kraken: true, 'whistlehollow:mossmantle': true });
    expect(load({ rematches: { woods: 0, shores: null, peaks: true } }).rematches).toEqual({ peaks: true });
    expect(load({ rematches: undefined }).rematches).toEqual({});
  });

  test('secrets keep any id set to true (malformed ids and non-true values dropped)', () => {
    expect(load({ secrets: { acorn: true, stone: 1, bottle: 'yes', pouch: false, kraken: true, 'pinewhistle:k2': true, 'Acorn': true } }).secrets).toEqual({ acorn: true, kraken: true, 'pinewhistle:k2': true });
    expect(load({ secrets: { acorn: null, pouch: true, bottle: true } }).secrets).toEqual({ bottle: true, pouch: true });
    expect(load({ secrets: undefined }).secrets).toEqual({});
    for (const { id } of SECRETS) expect(isId(id)).toBe(true);   // every shipped keepsake id is an ID_RE id
  });

  test('plushies keep any id set to true (malformed ids and non-true values dropped)', () => {
    expect(load({ plushies: { woods: true, shores: 1, peaks: 'yes', kraken: true, 'plush:mote': true, __proto__x: true, 'a b': true } }).plushies).toEqual({ woods: true, kraken: true, 'plush:mote': true, __proto__x: true });
    expect(load({ plushies: { woods: false, shores: null, peaks: true } }).plushies).toEqual({ peaks: true });
    expect(load({ plushies: undefined }).plushies).toEqual({});
  });

  test('null, array or partial seeds become a full seeds object', () => {
    expect(load({ seeds: null }).seeds).toEqual({ woods: 0, peaks: 0, shores: 0 });
    expect(load({ seeds: [2, 2, 2] }).seeds).toEqual({ woods: 0, peaks: 0, shores: 0 });
    expect(load({ seeds: { woods: 2 } }).seeds).toEqual({ woods: 2, peaks: 0, shores: 0 });
    expect(load({ seeds: { woods: 9, peaks: -1, shores: 'x' } }).seeds).toEqual({ woods: 2, peaks: 0, shores: 0 });
  });

  test('NaN, strings and infinities fall back to defaults', () => {
    const s = load({ hp: NaN, maxHp: 'x', coins: Infinity, potions: '2', swordLevel: NaN, tod: NaN, playTime: -Infinity });
    expect(s.maxHp).toBe(CFG.startHp);
    expect(s.hp).toBe(s.maxHp);
    expect(s.coins).toBe(0);
    expect(s.potions).toBe(0);
    expect(s.swordLevel).toBe(1);
    expect(s.tod).toBe(CFG.startTimeOfDay);
    expect(s.playTime).toBe(0);
  });

  test('NaN from JSON (null) and hp "x" still give a playable state', () => {
    // JSON.stringify turns NaN into null, which is what a corrupt localStorage save looks like
    const s = loadSave(roundTrip({ ...base(), hp: 'x', maxHp: NaN, chests: null }), SEED);
    expectPlayable(s);
    expect(s.chests).toEqual({});
  });

  test('negative numbers are clamped up', () => {
    const s = load({ hp: -5, maxHp: -10, coins: -3, potions: -1, swordLevel: -2, playTime: -9 });
    expect(s).toMatchObject({ hp: 1, maxHp: CFG.startHp, coins: 0, potions: 0, swordLevel: 1, playTime: 0 });
  });

  test('huge numbers are clamped down', () => {
    const s = load({ hp: 1e9, maxHp: 1e9, coins: 1e300, potions: 50, swordLevel: 7 });
    expect(s).toMatchObject({ hp: CFG.maxHp, maxHp: CFG.maxHp, coins: Number.MAX_SAFE_INTEGER, potions: CFG.potionMax, swordLevel: 2 });
  });

  test('hp above maxHp is clamped to maxHp', () => {
    expect(load({ hp: 12, maxHp: 8 })).toMatchObject({ hp: 8, maxHp: 8 });
  });

  test('time of day wraps into [0, 1)', () => {
    expect(load({ tod: 1.25 }).tod).toBeCloseTo(0.25);
    expect(load({ tod: -0.25 }).tod).toBeCloseTo(0.75);
    expect(load({ tod: 1 }).tod).toBe(0);
    expect(load({ tod: -1e-17 }).tod).toBe(0);
    expect(load({ tod: 0.4 }).tod).toBe(0.4);
  });

  test('a half-missing or non-finite position becomes null', () => {
    expect(load({ px: 3, pz: null })).toMatchObject({ px: null, pz: null });
    expect(load({ px: 'a', pz: 4 })).toMatchObject({ px: null, pz: null });
    expect(load({ px: Infinity, pz: 4 })).toMatchObject({ px: null, pz: null });
    expect(load({ facing: 'north' }).facing).toBe(Math.PI);
    expect(load({ facing: null }).facing).toBeNull();
  });

  test('booleans are coerced', () => {
    const s = load({ shopHeart: 1, ending: 'yes', introDone: 0, controlsSeen: null });
    expect(s).toMatchObject({ shopHeart: true, ending: true, introDone: false, controlsSeen: false });
  });

  test('a save with only v and seed is filled from freshState', () => {
    expect(loadSave({ v: SAVE_VERSION, seed: SEED }, SEED)).toEqual(freshState(SEED));
  });

  test('a non-numeric seed falls back to the given seed', () => {
    expect(loadSave({ v: SAVE_VERSION, seed: 'abc' }, SEED).seed).toBe(SEED);
  });

  test('normalize of a non-object returns a fresh state', () => {
    expect(normalize(null, SEED)).toEqual(freshState(SEED));
  });
});

describe('v7: story flags', () => {
  test('a v6 save migrates to v9 with every v6 field deep-equal, plus the flags it earned', () => {
    const v6 = roundTrip(v6Save());
    const m = migrate(v6);
    expect(m).toEqual({ ...v6, v: 9, ...v8Fields(), ...v9Fields(), flags: MID_FLAGS });
    expect(v6.v).toBe(6); // input untouched
    const s = loadSave(roundTrip(v6), SEED);
    expectPlayable(s);
    expect(s).toEqual({ ...v6, v: 9, ...v8Fields(), ...v9Fields(), flags: MID_FLAGS });
    for (const k of Object.keys(v6)) if (k !== 'v') expect(s[k]).toEqual(v6[k]);
  });

  test('a fresh v6 save (nothing beaten, no ending) migrates to empty flags', () => {
    const { flags, ...f } = freshState(SEED);
    expect(migrate({ ...f, v: 6 }).flags).toEqual({});
  });

  test('v7Flags: bloom mirrors ending === true; calm numbers follow SEED_ORDER, whatever order bosses were written in', () => {
    expect(SEED_ORDER).toEqual(['woods', 'peaks', 'shores']);
    expect(v7Flags({ ending: true, bosses: {} })).toEqual({ bloom: true });
    expect(v7Flags({ ending: 1, bosses: null })).toEqual({});
    expect(v7Flags({ bosses: { shores: true, woods: true } })).toEqual({ 'calm:woods': 1, 'handover:woods': true, 'calm:shores': 2, 'handover:shores': true });
    expect(v7Flags({ bosses: { peaks: 1, shores: true } })).toEqual({ 'calm:shores': 1, 'handover:shores': true });   // only true counts
    expect(v7Flags({})).toEqual({});
  });

  test('a v6 save that already carries a flags field gets the derived flags instead', () => {
    expect(migrate({ ...roundTrip(v6Save()), flags: { junk: 5 } }).flags).toEqual(MID_FLAGS);
  });

  test('the v6-bloomed fixture migrates to bloom, three calms in SEED_ORDER order and three handovers', () => {
    const v6 = fixture('v6-bloomed');
    expect(v6.v).toBe(6);
    expect('flags' in v6).toBe(false);
    const s = loadSave(v6, SEED);
    expectPlayable(s);
    expect(s.flags).toEqual({ bloom: true, 'calm:woods': 1, 'calm:peaks': 2, 'calm:shores': 3, 'handover:woods': true, 'handover:peaks': true, 'handover:shores': true });
    for (const k of Object.keys(v6)) if (k !== 'v') expect(s[k]).toEqual(v6[k]);
  });

  test('each Act I fixture is a valid v9 save that loads unchanged', () => {
    for (const name of ['act1-fresh', 'act1-1seed', 'act1-2seed', 'act1-3carried', 'act1-bloomed']) {
      const raw = fixture(name);
      expect(raw.v, name).toBe(9);
      expect(raw.seed, name).toBe(SEED);
      const s = loadSave(roundTrip(raw), SEED);
      expectPlayable(s);
      expect(s, name).toEqual(raw);   // already normalized: nothing is coerced, clamped or dropped
    }
  });

  test('the Act I fixtures: flags match the guardians beaten, and the chain only gains progress', () => {
    const chain = ['act1-fresh', 'act1-1seed', 'act1-2seed', 'act1-3carried', 'act1-bloomed'].map(fixture);
    for (const s of chain) {
      const beaten = SEED_ORDER.filter((id) => s.bosses[id]);
      expect(Object.keys(s.flags).filter((k) => k.startsWith('calm:')).sort()).toEqual(beaten.map((id) => 'calm:' + id).sort());
      for (const id of beaten) expect(s.flags['handover:' + id]).toBe(true);
      expect(s.flags.bloom === true).toBe(s.ending);
    }
    for (let i = 1; i < chain.length; i++) for (const [k, v] of Object.entries(chain[i - 1].flags)) expect(chain[i].flags[k]).toEqual(v);
    expect(chain[4]).toEqual({ ...chain[3], seeds: { woods: 2, peaks: 2, shores: 2 }, ending: true, flags: { ...chain[3].flags, bloom: true } });
  });

  test('the fixtures only name coin chests that exist on seed 7151', () => {
    const ids = new Set(worldAll(SEED).chests.map((c) => c.id));
    for (const name of ['v6-bloomed', 'act1-fresh', 'act1-1seed', 'act1-2seed', 'act1-3carried', 'act1-bloomed']) {
      for (const id of Object.keys(fixture(name).chests)) expect(ids.has(id)).toBe(true);
    }
  });

  test('normalize keeps only valid flags: a FLAG_KEY key with true or a finite number (0 and negatives kept)', () => {
    const s = loadSave({ ...roundTrip(midGame()), flags: {
      'bad key': true, '': true, ['a'.repeat(49)]: true, 'é': true,
      s: 'yes', n: NaN, i: Infinity, o: {}, f: false, nul: null, arr: [1],
      zero: 0, neg: -2, yes: true, wennaAwake: true, 'calm:woods': 1, ['b'.repeat(48)]: 3.5, 'seen:shellby.inst-1_a': true,
    } }, SEED);
    expectPlayable(s);
    expect(s.flags).toEqual({ zero: 0, neg: -2, yes: true, wennaAwake: true, 'calm:woods': 1, ['b'.repeat(48)]: 3.5, 'seen:shellby.inst-1_a': true });
  });

  test('FLAG_KEY allows upper case and :_.- and 1-48 characters', () => {
    for (const k of ['a', 'wennaAwake', 'gate:home:thorn-woods', 'letter.1', 'x_y', 'Z'.repeat(48)]) expect(FLAG_KEY.test(k)).toBe(true);
    for (const k of ['', 'a b', 'é', 'a/b', 'Z'.repeat(49), 'a\n']) expect(FLAG_KEY.test(k)).toBe(false);
  });
});

describe('v8: realm position and content containers', () => {
  const EMPTY = v8Fields();
  // a v8 save holding ids this build has never heard of (a newer build's content)
  const future = () => ({
    ...roundTrip(midGame()),
    realm: { id: 'zz_future_realm', spawn: 'dock' },
    items: { hook: 1, zz_future_item: 2 },
    quests: { 'zz:future_quest': 3 },
    dungeons: { zz_future_dungeon: { keys: 1 } },
  });

  test('freshState carries the realm and the seven containers, empty', () => {
    expect(EMPTY).toEqual({ realm: { id: 'home', spawn: null }, items: {}, quests: {}, abilities: {}, travel: {}, bestiary: {}, dungeons: {} });
    expect(freshState(SEED)).toMatchObject(EMPTY);
  });

  test('a v7 save migrates to v9 with every v7 field (flags included) kept and the containers added', () => {
    const v7 = roundTrip(v7Save());
    expect(v7.flags).toEqual({ ...MID_FLAGS, wennaAwake: true, planting: 0 });
    const m = migrate(v7);
    expect(m).toEqual({ ...v7, v: 9, ...EMPTY, ...v9Fields() });
    expect(v7.v).toBe(7);   // input untouched
    const s = loadSave(roundTrip(v7), SEED);
    expectPlayable(s);
    expect(s).toEqual({ ...v7, v: 9, ...EMPTY, ...v9Fields() });
    for (const k of Object.keys(v7)) if (k !== 'v') expect(s[k]).toEqual(v7[k]);
  });

  test('a v7 save that already carries v8 fields still starts them empty, in home', () => {
    expect(migrate({ ...roundTrip(v7Save()), realm: { id: 'sandbox', spawn: 'x' }, items: { hook: 1 }, dungeons: { d: {} } })).toEqual({ ...roundTrip(v7Save()), v: 9, ...EMPTY, ...v9Fields() });
  });

  test('the v7-act1 fixture is the v7 copy of act1-2seed, and migrates to it', () => {
    const v7 = fixture('v7-act1');
    expect(v7.v).toBe(7);
    for (const k of V8_KEYS) expect(k in v7).toBe(false);
    expect(loadSave(roundTrip(v7), SEED)).toEqual({ ...v7, v: 9, ...EMPTY, ...v9Fields() });
    expect(loadSave(roundTrip(v7), SEED)).toEqual(fixture('act1-2seed'));
  });

  test('a mid-game v8 save with every container filled round-trips losslessly', () => {
    const s = midGame();
    const back = loadSave(roundTrip(s), SEED);
    expectPlayable(back);
    expect(back).toEqual(s);
    expect(loadSave(roundTrip(back), SEED)).toEqual(s);
  });

  test('unknown item, quest, dungeon and realm ids survive loadSave unchanged', () => {
    const s = future();
    const back = loadSave(roundTrip(s), SEED);
    expectPlayable(back);
    expect(back).toEqual(s);
    expect(back.items.zz_future_item).toBe(2);
    expect(back.quests['zz:future_quest']).toBe(3);
    expect(back.dungeons.zz_future_dungeon).toEqual({ keys: 1 });
    expect(back.realm).toEqual({ id: 'zz_future_realm', spawn: 'dock' });
    expect([back.px, back.pz]).toEqual([12.5, -40.25]);   // the spot belongs to that realm and is kept with it
    expect(loadSave(roundTrip(back), SEED)).toEqual(s);
  });

  test('malformed keys are dropped from every id map', () => {
    const bad = { 'Bad Key!': 1, ['a'.repeat(70)]: 1, '': 1, 'a:': 1, ':a': 1, 'é': 1, 'A': 1, ok: 1 };
    const s = loadSave({ ...roundTrip(midGame()), items: bad, quests: bad, bestiary: bad, abilities: { ...bad, ok: true }, bosses: bad, secrets: { ...bad, ok: true } }, SEED);
    expectPlayable(s);
    for (const k of ['items', 'quests', 'bestiary', 'abilities', 'bosses', 'secrets']) expect(Object.keys(s[k])).toEqual(['ok']);
    expect(isId('a'.repeat(64))).toBe(true);
    expect(isId('a'.repeat(65))).toBe(false);
  });

  test('ID_RE: lower-case parts separated by colons; - in any part, . after the first', () => {
    for (const k of ['hook', 'potion_belt', 'mq-act1', 'ss-07', 'zz:future_quest', 'pinewhistle:k2', 'whistlehollow:mossmantle', 'home:thorn-woods', 'a:b.c:d-e', '0']) expect(ID_RE.test(k)).toBe(true);
    for (const k of ['', 'Bad Key!', 'Hook', 'a.b', 'a:', ':a', 'a::b', 'a b', 'é', 'a/b']) expect(ID_RE.test(k)).toBe(false);
  });

  test("a malformed realm lands Pip in home at the Tree (no saved spot); a missing one too", () => {
    for (const realm of [{ id: 'Bad Realm', spawn: 'x' }, { id: '' }, { id: 7 }, { spawn: 'x' }, 'home', null, [], undefined]) {
      const s = loadSave({ ...roundTrip(midGame()), realm }, SEED);
      expectPlayable(s);
      expect(s.realm).toEqual({ id: 'home', spawn: null });
      expect([s.px, s.pz]).toEqual([null, null]);
    }
  });

  test('realm.spawn is a 1-24 character string or null; a bad spawn alone keeps the realm and the spot', () => {
    const spawnOf = (spawn) => loadSave({ ...roundTrip(midGame()), realm: { id: 'sandbox', spawn } }, SEED);
    expect(spawnOf('d'.repeat(24)).realm).toEqual({ id: 'sandbox', spawn: 'd'.repeat(24) });
    for (const bad of ['', 'd'.repeat(25), 3, true, {}]) {
      const s = spawnOf(bad);
      expect(s.realm).toEqual({ id: 'sandbox', spawn: null });
      expect([s.px, s.pz]).toEqual([12.5, -40.25]);
    }
  });

  test('items: integer counts from 1 (0, negatives and fractions dropped; above 999 held at 999)', () => {
    expect(loadSave({ ...roundTrip(midGame()), items: { a: 0, b: -1, c: 1.5, d: '2', e: null, f: true, g: 1, h: 999, i: 1200 } }, SEED).items).toEqual({ g: 1, h: 999, i: 999 });
  });

  test("quests: a step 0-63 or 'done'", () => {
    expect(loadSave({ ...roundTrip(midGame()), quests: { a: -1, b: 99, c: 64, d: 1.5, e: 'DONE', f: true, g: 0, h: 63, i: 'done' } }, SEED).quests).toEqual({ g: 0, h: 63, i: 'done' });
  });

  test('abilities: true only', () => {
    expect(loadSave({ ...roundTrip(midGame()), abilities: { a: 'yes', b: 1, c: false, d: true } }, SEED).abilities).toEqual({ d: true });
  });

  test('travel: bench:<realm>:<id>, gate:<realm>, chart:<realm> keys, true only', () => {
    const travel = { 'bench:': true, 'bench:kettle:b2': true, 'gate:home': true, 'chart:duskwick': true, 'boat:home': true,
      'bench:Kettle:b2': true, 'chart:duskwick:a:b': true, ['bench:' + 'a'.repeat(17)]: true, 'gate:sandbox': 1 };
    expect(loadSave({ ...roundTrip(midGame()), travel }, SEED).travel).toEqual({ 'bench:kettle:b2': true, 'gate:home': true, 'chart:duskwick': true });
    for (const k of ['bench:kettle:b2', 'gate:home', 'chart:a_b', 'bench:' + 'a'.repeat(16) + ':' + 'b'.repeat(16)]) expect(TRAVEL_KEY.test(k)).toBe(true);
    for (const k of ['bench:', 'gate:', 'bench:1:b', 'warp:home', 'gate:home:b2:c']) expect(TRAVEL_KEY.test(k)).toBe(false);
  });

  test('bestiary: integer counts 0-9999 (negatives and fractions dropped; above 9999 held at 9999)', () => {
    expect(loadSave({ ...roundTrip(midGame()), bestiary: { a: -3, b: 1.5, c: '4', d: 0, e: 9999, f: 10000 } }, SEED).bestiary).toEqual({ d: 0, e: 9999, f: 9999 });
  });

  test('dungeons: only well-shaped R12 fields are kept; unknown inner fields dropped; the dungeon id kept', () => {
    const dungeons = {
      zz_future_dungeon: { keys: 1 },
      empty: {},
      junk: 'x', arr: [1], nul: null,
      d: {
        keys: 10, bigKey: 1, map: true, compass: 'yes', done: true, extra: 5,
        // systems v8's flip / stage / plates / levers are not R12 fields: plates are live, a lever is an action
        flip: false, stage: 1, plates: { 'r2:P1': true }, levers: { 'r1:r1': true },
        open: { 'r1:L1': true, 'r3:B1': true, 'r1:D2': 1, 'Bad!': true, 'r1:a b': true }, lit: { 'r7:l1': true, 'r7:l2': false },
        blocks: { 'r2:b1': [3, 4], b2: [300, 1], b3: [1, -1], b4: [1.5, 2], b5: [1, 2, 3], b6: 'x', b7: [255, 0] },
        state: { 'r9:G1': 'EW', 'tide:A': 'high', 'r4:v1': true, n: 2.5, inf: Infinity, nan: NaN, o: {}, a: [1], long: 'x'.repeat(65) },
        rooms: { r1: true, r2: 'yes', r3: false },
      },
      e: { keys: 9, bigKey: false, rooms: [] },
    };
    expect(loadSave({ ...roundTrip(midGame()), dungeons }, SEED).dungeons).toEqual({
      zz_future_dungeon: { keys: 1 },
      empty: {},
      d: {
        map: true, done: true, open: { 'r1:L1': true, 'r3:B1': true }, lit: { 'r7:l1': true },
        blocks: { 'r2:b1': [3, 4], b7: [255, 0] }, state: { 'r9:G1': 'EW', 'tide:A': 'high', 'r4:v1': true, n: 2.5 }, rooms: { r1: true },
      },
      e: { keys: 9, bigKey: false },
    });
  });

  test('dungeons: every R12 field of a valid state survives a save round trip unchanged', () => {
    const d = { keys: 3, bigKey: true, map: true, compass: true, done: false, open: { 'r1:L1': true, 'r3:&1': true }, lit: { 'r7:l1': true },
      blocks: { 'r2:b1': [4, 12] }, state: { 'r9:G1': 'EW', 'tide:A': 'high', 'r4:v1': true }, rooms: { r1: true, r3: true } };
    const s = loadSave({ ...roundTrip(midGame()), dungeons: { sandbox_dungeon: d }, chests: { 'sandbox_dungeon:r2:c1': true } }, SEED);
    expect(s.dungeons.sandbox_dungeon).toEqual(d);
    expect(s.chests['sandbox_dungeon:r2:c1']).toBe(true);
  });

  test('a JSON __proto__ key never reaches a prototype', () => {
    const raw = JSON.parse('{"__proto__": {"keys": 1}, "a": {"keys": 2}}');
    const s = loadSave({ ...roundTrip(midGame()), dungeons: raw, items: JSON.parse('{"__proto__": 3, "b": 1}') }, SEED);
    expect(Object.getPrototypeOf(s.dungeons)).toBe(Object.prototype);
    expect(s.dungeons).toEqual({ a: { keys: 2 } });
    expect(s.items).toEqual({ b: 1 });
  });

  test('visited keeps home\'s "0".."4" and "<realm>:<regionId>"', () => {
    const s = loadSave({ ...roundTrip(midGame()), visited: { 0: true, 4: 1, 5: true, village: true, 'sandbox:sandbox': true, 'duskwick:market-row': true, 'Sandbox:x': true, 'sandbox:': true, 3: false } }, SEED);
    expect(s.visited).toEqual({ 0: true, 4: true, 'sandbox:sandbox': true, 'duskwick:market-row': true });
  });

  test('owed: a chest\'s gems that still lay on the floor at the save are Pip\'s at the next load, once', () => {
    const s = loadSave({ ...roundTrip(midGame()), coins: 30, owed: 40 }, SEED);
    expect([s.coins, 'owed' in s]).toEqual([70, false]);
    expect(loadSave(roundTrip(s), SEED).coins).toBe(70);
    for (const owed of [undefined, null, -5, NaN, 'x', {}]) expect(loadSave({ ...roundTrip(midGame()), coins: 30, owed }, SEED).coins).toBe(30);
  });

  test('js/save.js imports nothing from js/content/ or js/realms/; the registry is pure', () => {
    const src = readFileSync(new URL('../js/save.js', import.meta.url), 'utf8');
    const imports = [...src.matchAll(/^\s*(?:import|export)[^;]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]);
    expect(imports).toEqual(['./data.js']);
    expect(/import\(/.test(src)).toBe(false);
  });
});

describe('v9: the collect maps', () => {
  const KINDS = ['acorn', 'bottle', 'log', 'petal', 'vista', 'fish', 'hollow', 'dash', 'dream'];
  const EMPTY = Object.fromEntries(KINDS.map((k) => [k, {}]));
  const load = (collect, patch = {}) => {
    const s = loadSave({ ...roundTrip(midGame()), ...patch, collect }, SEED);
    expectPlayable(s);
    return s;
  };
  // [kept keys, dropped keys] per kind; the values are the kind's own (`true`, a catch count, a time)
  const KEYS = {
    acorn: [['home:a1', 'saltglass:a11', 'remembered:a4', 'home:a999'], ['home:a', 'home:a1000', 'home:1', 'Home:a1', 'home2:a1', 'a1', 'home:a1:b', 'home:a1\n']],
    bottle: [['home:12', 'glassway:1', 'moonmere:11'], ['home:0', 'home:13', 'home:01', 'home:b1', ':1', '12']],
    log: [['duskwick:1', 'pinewhistle:10', 'saltglass:29', 'saltglass:30'], ['home:0', 'home:31', 'home:07', 'log:1a', 'duskwick:100']],
    petal: [['hollow_home_1:p1', 'hollow_archwater_1:p1', 'snowglobe:p1', 'hundred_lamps:p1', 'act-dash', 'act-fishing', 'act-juggling', 'act-spore-rally', 'act-sling-gallery', 'act-steam-hop'],
      ['act:juggling', 'act-', 'act-Dash', 'hollow_home_1', 'hollow_home_1:1', 'hollow_home_1:p100', 'hollow-home:p1']],
    vista: [['home:v1', 'glassway:v3', 'home:v99'], ['home:v', 'home:v100', 'home:1', 'v1']],
    fish: [['fish:puddle-minnow', 'fish:skyfin'], ['puddle-minnow', 'fish:', 'fish:Puddle', 'fish:minnow2', 'fish:a:b']],
    hollow: [['hollow_home_1', 'hollow_archwater_3'], ['archwater:1', 'hollow_home', 'hollow_home_12', 'hollow__1', 'home_1']],
    dash: [['dash:home', 'dash:driftholm'], ['home', 'dash:', 'dash:home:1', 'act-dash']],
    dream: [['dream_grumble', 'dream_fumarole'], ['grumble', 'dream_', 'dream_a_b', 'dream:grumble']],
  };
  const VALUE = { fish: 3, dash: 412 };
  const valueOf = (kind) => VALUE[kind] ?? true;

  test('freshState has the nine maps, empty and its own', () => {
    expect(freshState(SEED).collect).toEqual(EMPTY);
    expect(Object.keys(COLLECT)).toEqual(KINDS);
    const a = freshState(SEED), b = freshState(SEED);
    mark(a, 'acorn', 'home:a1');
    expect(b.collect).toEqual(EMPTY);   // no two saves share a map
  });

  test('a v8 save migrates to v9 with every v8 field kept and nothing collected', () => {
    const v8 = roundTrip(v8Save()), m = migrate(v8);
    expect(m).toEqual({ ...v8, v: 9, collect: EMPTY });
    expect(v8.v).toBe(8);   // input untouched
    const s = loadSave(roundTrip(v8), SEED);
    expectPlayable(s);
    expect(s).toEqual({ ...v8, v: 9, collect: EMPTY });
  });

  test('a v8 save that already carries a collect field still starts it empty', () => {
    expect(migrate({ ...roundTrip(v8Save()), collect: { acorn: { 'home:a1': true } } }).collect).toEqual(EMPTY);
  });

  test('a mid-game v9 save with something of every kind round-trips losslessly', () => {
    const s = midGame(), back = loadSave(roundTrip(s), SEED);
    expect(Object.values(s.collect).every((m) => Object.keys(m).length > 0)).toBe(true);
    expect(back).toEqual(s);
    expect(loadSave(roundTrip(back), SEED)).toEqual(s);
  });

  for (const [name, save] of [['v2', v2Save], ['v3', v2Save], ['v4', v2Save], ['v5', v2Save], ['v6', v6Save], ['v7', v7Save], ['v8', v8Save], ['v9', midGame]]) {
    test(`the shipped keepsake bottle, opened in a ${name} save, is bottle 12 of the chain; unopened, no key`, () => {
      const n = +name[1], raw = { ...roundTrip(save()), v: n };
      const got = (secrets) => loadSave({ ...raw, secrets, ...(n >= 9 ? { collect: EMPTY } : {}) }, SEED);
      // before v6 there were no keepsakes: a `secrets` field in such a save is junk and is not read
      const s = got({ bottle: true, acorn: true });
      expectPlayable(s);
      expect(s.collect).toEqual(n >= 6 ? { ...EMPTY, bottle: { 'home:12': true } } : EMPTY);
      expect(loadSave(roundTrip(s), SEED)).toEqual(s);   // loaded again: the same, not a second bottle
      for (const secrets of [{ acorn: true }, { bottle: 'yes' }, { bottle: 1 }, {}]) expect(got(secrets).collect).toEqual(EMPTY);
    });
  }

  test('the bottle joins the others found, whenever it was opened', () => {
    const s = load({ bottle: { 'duskwick:1': true } });
    expect(s.collect.bottle).toEqual({ 'duskwick:1': true });
    s.secrets.bottle = true;   // opened in play; the next load adds it
    expect(loadSave(roundTrip(s), SEED).collect.bottle).toEqual({ 'duskwick:1': true, 'home:12': true });
  });

  test.each(KINDS)('%s: its own keys are kept, any other is dropped', (kind) => {
    const [good, bad] = KEYS[kind], v = valueOf(kind);
    const s = load({ [kind]: Object.fromEntries([...good, ...bad, 'x'.repeat(65)].map((k) => [k, v])) });
    expect(s.collect).toEqual({ ...EMPTY, [kind]: Object.fromEntries(good.map((k) => [k, v])) });
    expect(loadSave(roundTrip(s), SEED).collect).toEqual(s.collect);
    for (const k of good) expect([k, isId(k)]).toEqual([k, true]);   // every kept key is an ordinary content id
  });

  test('a key over 64 characters is dropped even when its pattern fits', () => {
    const long = 'act-' + 'a'.repeat(61);
    expect(COLLECT.petal.key.test(long)).toBe(true);
    expect(load({ petal: { [long]: true, [long.slice(0, 64)]: true } }).collect.petal).toEqual({ [long.slice(0, 64)]: true });
  });

  test('values: true, or a whole number in range for fish (1-999) and dash (1-36000); anything else is dropped, not clamped', () => {
    const junk = [false, 0, 'yes', null, {}, [], 'true', NaN];
    for (const kind of KINDS) {
      const [k] = KEYS[kind][0];
      for (const v of [...junk, ...(VALUE[kind] ? [true, -1, 1.5, '3', Infinity] : [1, 2])]) expect([kind, v, load({ [kind]: { [k]: v } }).collect[kind]]).toEqual([kind, v, {}]);
    }
    const fish = (v) => load({ fish: { 'fish:puddle-minnow': v } }).collect.fish, dash = (v) => load({ dash: { 'dash:home': v } }).collect.dash;
    for (const v of [1, 3, 999]) expect(fish(v)).toEqual({ 'fish:puddle-minnow': v });
    expect(fish(1000)).toEqual({});
    for (const v of [1, 36000]) expect(dash(v)).toEqual({ 'dash:home': v });
    expect(dash(36001)).toEqual({});
  });

  test('an unknown kind is dropped; a map or the whole field of the wrong shape becomes empty maps', () => {
    expect(load({ spoon: { 'home:s1': true }, constructor: { x: true }, acorn: { 'home:a1': true } }).collect).toEqual({ ...EMPTY, acorn: { 'home:a1': true } });
    for (const bad of [null, undefined, [], 'x', 7, true]) expect(load(bad).collect).toEqual(EMPTY);
    for (const bad of [null, [true], 'x', 7]) expect(load(Object.fromEntries(KINDS.map((k) => [k, bad]))).collect).toEqual(EMPTY);
    const s = load(JSON.parse('{"__proto__": {"acorn": {"home:a1": true}}, "log": {"__proto__": true, "duskwick:1": true}}'));
    expect(Object.getPrototypeOf(s.collect)).toBe(Object.prototype);
    expect(s.collect).toEqual({ ...EMPTY, log: { 'duskwick:1': true } });
  });

  test('the v8-ch7 fixture (the end of chapter 7, saved in the Nook by the v8 build) migrates with every field kept', () => {
    const v8 = fixture('v8-ch7');
    expect(v8.v).toBe(8);
    expect('collect' in v8).toBe(false);
    expect(v8.realm).toEqual({ id: 'nook', spawn: 'lift' });
    // the migration only adds the empty maps, though this save has the bottle: number 12 is normalize's, on every load
    expect(migrate(roundTrip(v8))).toEqual({ ...v8, v: 9, collect: EMPTY });
    const s = loadSave(roundTrip(v8), SEED);
    expectPlayable(s);
    expect(s).toEqual({ ...v8, v: 9, collect: { ...EMPTY, bottle: { 'home:12': true } } });
    // it is a real end of the chapter: the Lantern owned, Sir Rollo calmed, the dungeon done, the quest done
    expect(s).toMatchObject({ ending: true, items: { lantern: 1 }, abilities: { lantern: true }, bosses: { 'under_roots:rollo': true }, dungeons: { under_roots: { done: true, bigKey: true } },
      quests: { 'mq-ch7': 'done' }, flags: { ch7: true, jettyOpen: true, lanternGot: true, rolloCalm: true }, secrets: { bottle: true } });
    const home = new Set(worldAll(SEED).chests.map((c) => c.id));
    for (const id of Object.keys(v8.chests)) expect([id, home.has(id) || id.startsWith('under_roots:')]).toEqual([id, true]);
  });

  test('the heart cap: 32 HP is kept, 40 held at 32, 22 left as it is; an older save keeps its hearts', () => {
    expect(CFG.maxHp).toBe(32);
    for (const [maxHp, want] of [[32, 32], [40, 32], [28, 28], [22, 22], [20, 20], [6, 6]]) expect(load(EMPTY, { maxHp, hp: maxHp })).toMatchObject({ maxHp: want, hp: want });
    for (const [v, save] of [[2, v2Save], [6, v6Save], [7, v7Save], [8, v8Save]]) expect(loadSave({ ...roundTrip(save()), v, maxHp: 16, hp: 9 }, SEED)).toMatchObject({ v: 9, maxHp: 16, hp: 9 });
  });

  describe('js/content/collect.js', () => {
    test('mark, has and count: once each, only what the save keeps', () => {
      for (const kind of KINDS) {
        const S = freshState(SEED), [good, bad] = KEYS[kind], v = valueOf(kind);
        for (const [i, k] of good.entries()) {
          expect([k, has(S, kind, k), mark(S, kind, k, v), mark(S, kind, k, v), has(S, kind, k), count(S, kind)]).toEqual([k, false, true, false, true, i + 1]);
        }
        const before = roundTrip(S);
        for (const k of [...bad, '', undefined, null, 7, '__proto__', 'constructor']) expect([kind, k, mark(S, kind, k, v), has(S, kind, k)]).toEqual([kind, k, false, false]);
        expect(S).toEqual(before);
        expect(loadSave(roundTrip(S), SEED)).toEqual(S);   // whatever mark wrote, the next load keeps
      }
    });

    test('mark defaults to true, which a kind with a number refuses', () => {
      const S = freshState(SEED);
      expect(mark(S, 'petal', 'act-fishing')).toBe(true);
      expect(S.collect.petal).toEqual({ 'act-fishing': true });
      for (const v of [undefined, 0, 1000, 1.5, '3']) expect(mark(S, 'fish', 'fish:skyfin', v)).toBe(false);
      expect(mark(S, 'log', 'duskwick:1', 5)).toBe(false);
      expect([S.collect.fish, S.collect.log]).toEqual([{}, {}]);
    });

    test('a number only gets better: more of a fish, a faster dash', () => {
      const S = freshState(SEED);
      expect([3, 2, 3, 4].map((n) => mark(S, 'fish', 'fish:skyfin', n))).toEqual([true, false, false, true]);
      expect([412, 500, 412, 398].map((n) => mark(S, 'dash', 'dash:home', n))).toEqual([true, false, false, true]);
      expect([S.collect.fish, S.collect.dash, count(S, 'fish')]).toEqual([{ 'fish:skyfin': 4 }, { 'dash:home': 398 }, 1]);
    });

    test('an unknown kind counts 0 and is never written; a save without the maps gains them at the first mark', () => {
      const S = freshState(SEED);
      for (const kind of ['spoon', 'constructor', '__proto__', undefined]) expect([has(S, kind, 'home:a1'), count(S, kind), mark(S, kind, 'home:a1')]).toEqual([false, 0, false]);
      expect(S.collect).toEqual(EMPTY);
      const old = { v: 8 };
      expect([has(old, 'acorn', 'home:a1'), count(old, 'acorn'), mark(old, 'acorn', 'home:a1'), count(old, 'acorn')]).toEqual([false, 0, true, 1]);
      expect(old.collect).toEqual({ acorn: { 'home:a1': true } });
    });
  });
});
