// Save schema: round trip, migration and load-time normalization (js/save.js). Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CFG, SECRETS, SEED_ORDER } from '../js/data.js';
import { count as itemCount } from '../js/items.js';
import { FLAG_KEY, ID_RE, MIGRATIONS, SAVE_VERSION, TRAVEL_KEY, freshState, isId, loadSave, migrate, normalize, v7Flags, v8Fields } from '../js/save.js';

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
    dungeons: { under_roots: { keys: 2, bigKey: true, map: true, compass: false, flip: false, stage: 1, open: { d1: true }, plates: { p2: true }, levers: {}, blocks: { b1: [3, 4], b2: [0, 255] } } },
  };
}

const V8_KEYS = Object.keys(v8Fields());
const without = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

// A v7 save as main wrote it (SAVE_VERSION 7: no realm or content containers yet)
function v7Save() {
  return { ...without(midGame(), V8_KEYS), v: 7 };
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
  for (const k of ['seeds', 'chests', 'bosses', 'visited', 'errands', 'shells', 'plushies', 'rematches', 'secrets', 'flags', ...V8_KEYS]) {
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

  test('a mid-game state survives save and load unchanged', () => {
    const s = midGame();
    expect(loadSave(roundTrip(s), SEED)).toEqual(s);
  });

  test("a mid-parade save (Ribbit's errand under way, two lanterns lit) keeps its state", () => {
    const s = { ...midGame(), ending: true, errands: { clover: 2, ribbit: 1 }, shells: { shell1: true, shell2: true, shell3: true, shell4: true, shell5: true, lantern1: true, lantern3: true } };
    const back = loadSave(roundTrip(s), SEED);
    expect(back).toEqual(s);
    expect(back.v).toBe(SAVE_VERSION);
  });

  test('a save with all three plushies bought survives save and load unchanged', () => {
    const s = { ...midGame(), ending: true, bosses: { woods: true, peaks: true, shores: true }, plushies: { woods: true, shores: true, peaks: true } };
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
    expect(SAVE_VERSION).toBe(8);
    expect(Object.keys(MIGRATIONS)).toEqual(['2', '3', '4', '5', '6', '7']);
    expect(migrate(roundTrip(midGame()))).toEqual(midGame());
  });

  test.each([['mid-game', false], ['after the ending', true]])('a v2 save (%s) migrates to v8 with every field kept', (_name, ending) => {
    const v2 = roundTrip(v2Save(ending));
    const flags = ending ? END_FLAGS : MID_FLAGS;
    const m = migrate(v2);
    expect(m).toEqual({ ...v2, v: 8, ...v8Fields(), errands: {}, shells: {}, plushies: {}, rematches: {}, secrets: {}, flags });
    expect(v2.v).toBe(2); // input untouched
    const s = loadSave(roundTrip(v2Save(ending)), SEED);
    expectPlayable(s);
    expect(s).toEqual({ ...v2, v: 8, ...v8Fields(), errands: {}, shells: {}, plushies: {}, rematches: {}, secrets: {}, flags });   // normalize keeps every v2 field as it was
  });

  test.each([['mid-game', false], ['after the ending with both errands done', true]])('a v3 save (%s) migrates to v8 with every field kept and no plushies', (_name, ending) => {
    const { plushies, rematches, secrets, ...base } = v6Save();
    const flags = ending ? END_FLAGS : MID_FLAGS;
    const v3 = roundTrip(ending
      ? { ...base, v: 3, ending: true, seeds: { woods: 2, peaks: 2, shores: 2 }, bosses: { woods: true, peaks: true, shores: true }, shopHeart: true, swordLevel: 2, coins: 912, pitch: 0.2, controlsV: 2,
        errands: { clover: 2, ribbit: 2 }, shells: { shell1: true, shell2: true, shell3: true, shell4: true, shell5: true, lantern1: true, lantern2: true, lantern3: true, lantern4: true } }
      : { ...base, v: 3 });
    const m = migrate(v3);
    expect(m).toEqual({ ...v3, v: 8, ...v8Fields(), plushies: {}, rematches: {}, secrets: {}, flags });
    expect(v3.v).toBe(3); // input untouched
    const s = loadSave(roundTrip(v3), SEED);
    expectPlayable(s);
    expect(s).toEqual({ ...v3, v: 8, ...v8Fields(), plushies: {}, rematches: {}, secrets: {}, flags });   // normalize keeps every v3 field (errands and shells included)
  });

  test('a v3 save that already carries a plushies field still starts it empty', () => {
    expect(migrate({ ...roundTrip(midGame()), v: 3, plushies: { woods: true } })).toMatchObject({ v: 8, plushies: {}, rematches: {}, secrets: {} });
  });

  test.each([['mid-game', false], ['after the ending, everything bought and done', true]])('a v4 save (%s) migrates to v8 with every field kept and no rematches', (_name, ending) => {
    const { rematches, secrets, ...base } = v6Save();
    const flags = ending ? END_FLAGS : MID_FLAGS;
    const v4 = roundTrip(ending
      ? { ...base, v: 4, ending: true, seeds: { woods: 2, peaks: 2, shores: 2 }, bosses: { woods: true, peaks: true, shores: true }, shopHeart: true, swordLevel: 2, coins: 17, pitch: 0.2, controlsV: 2,
        errands: { clover: 2, ribbit: 2 }, shells: { shell1: true, shell2: true, shell3: true, shell4: true, shell5: true, lantern1: true, lantern2: true, lantern3: true, lantern4: true },
        plushies: { woods: true, shores: true, peaks: true } }
      : { ...base, v: 4 });
    const m = migrate(v4);
    expect(m).toEqual({ ...v4, v: 8, ...v8Fields(), rematches: {}, secrets: {}, flags });
    expect(v4.v).toBe(4); // input untouched
    const s = loadSave(roundTrip(v4), SEED);
    expectPlayable(s);
    expect(s).toEqual({ ...v4, v: 8, ...v8Fields(), rematches: {}, secrets: {}, flags });   // normalize keeps every v4 field (plushies, errands and shells included)
  });

  test('a v4 save that already carries a rematches field still starts it empty', () => {
    expect(migrate({ ...roundTrip(midGame()), v: 4, rematches: { woods: true } })).toMatchObject({ v: 8, rematches: {}, secrets: {} });
  });

  test.each([['mid-game', false], ['after the ending, every rematch won', true]])('a v5 save (%s) migrates to v8 with every field kept and no secrets', (_name, ending) => {
    const { secrets, ...base } = v6Save();
    const flags = ending ? END_FLAGS : MID_FLAGS;
    const v5 = roundTrip(ending
      ? { ...base, v: 5, ending: true, seeds: { woods: 2, peaks: 2, shores: 2 }, bosses: { woods: true, peaks: true, shores: true }, shopHeart: true, swordLevel: 2, coins: 240, pitch: 0.2, controlsV: 2,
        errands: { clover: 2, ribbit: 2 }, shells: { shell1: true, shell2: true, shell3: true, shell4: true, shell5: true, lantern1: true, lantern2: true, lantern3: true, lantern4: true },
        plushies: { woods: true, shores: true, peaks: true }, rematches: { woods: true, shores: true, peaks: true } }
      : { ...base, v: 5 });
    const m = migrate(v5);
    expect(m).toEqual({ ...v5, v: 8, ...v8Fields(), secrets: {}, flags });
    expect(v5.v).toBe(5); // input untouched
    const s = loadSave(roundTrip(v5), SEED);
    expectPlayable(s);
    expect(s).toEqual({ ...v5, v: 8, ...v8Fields(), secrets: {}, flags });   // normalize keeps every v5 field (rematches, plushies, errands and shells included)
  });

  test('a v5 save that already carries a secrets field still starts it empty', () => {
    expect(migrate({ ...roundTrip(midGame()), v: 5, secrets: { acorn: true } })).toMatchObject({ v: 8, secrets: {} });
  });

  test('a v6 save with every keepsake found round-trips losslessly', () => {
    const s = { ...midGame(), secrets: { acorn: true, stone: true, bottle: true, pouch: true } };
    const back = loadSave(roundTrip(s), SEED);
    expect(back).toEqual(s);
    expect(loadSave(roundTrip(back), SEED)).toEqual(s);
  });

  test('a v5 save with rematches won round-trips losslessly', () => {
    const s = { ...midGame(), ending: true, bosses: { woods: true, peaks: true, shores: true }, seeds: { woods: 2, peaks: 2, shores: 2 }, rematches: { woods: true, peaks: true } };
    const back = loadSave(roundTrip(s), SEED);
    expect(back).toEqual(s);
    expect(loadSave(roundTrip(back), SEED)).toEqual(s);
  });

  test('a migrated v2 save round-trips as v8', () => {
    const s = loadSave(roundTrip(v2Save(true)), SEED);
    expect(loadSave(roundTrip(s), SEED)).toEqual(s);
  });

  test('a v2 save that already carries errand fields still starts them empty', () => {
    expect(migrate({ ...roundTrip(v2Save()), errands: { clover: 2 }, shells: { shell1: true } })).toMatchObject({ v: 8, errands: {}, shells: {}, plushies: {}, rematches: {}, secrets: {} });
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
    expect(m.errands).toEqual({}); // then the real v2 → v3, v3 → v4, v4 → v5, v5 → v6, v6 → v7 and v7 → v8 steps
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

  test.each([
    ['null', null],
    ['undefined', undefined],
    ['a number', 42],
    ['a string', 'save'],
    ['an array', [1, 2]],
    ['no v', { seed: SEED }],
    ['a non-integer v', { v: 1.5, seed: SEED }],
    ['a string v', { v: '2', seed: SEED }],
    ['v of 0', { v: 0, seed: SEED }],
    ['a newer v', { ...freshState(SEED), v: SAVE_VERSION + 1 }],
    ['a v9 save', { ...freshState(SEED), v: 9 }],
    ['no seed', { ...freshState(SEED), seed: undefined }],
    ['a null seed', { ...freshState(SEED), seed: null }],
  ])('returns null for %s', (_name, raw) => {
    expect(migrate(raw)).toBeNull();
    expect(loadSave(raw, SEED)).toBeNull();
  });
});

describe('normalize', () => {
  const base = () => roundTrip(midGame());
  const load = (patch) => {
    const s = loadSave({ ...base(), ...patch }, SEED);
    expectPlayable(s);
    return s;
  };

  test.each(['chests', 'bosses', 'visited', 'shells', 'errands', 'plushies', 'rematches', 'secrets', 'flags', 'items', 'quests', 'abilities', 'travel', 'bestiary', 'dungeons'])('null, array or string %s becomes an empty object', (k) => {
    for (const bad of [null, [true, true], 'x', 3]) expect(load({ [k]: bad })[k]).toEqual({});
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
  test('a v6 save migrates to v8 with every v6 field deep-equal, plus the flags it earned', () => {
    const v6 = roundTrip(v6Save());
    const m = migrate(v6);
    expect(m).toEqual({ ...v6, v: 8, ...v8Fields(), flags: MID_FLAGS });
    expect(v6.v).toBe(6); // input untouched
    const s = loadSave(roundTrip(v6), SEED);
    expectPlayable(s);
    expect(s).toEqual({ ...v6, v: 8, ...v8Fields(), flags: MID_FLAGS });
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

  test.each(['act1-fresh', 'act1-1seed', 'act1-2seed', 'act1-3carried', 'act1-bloomed'])('the %s fixture is a valid v8 save that loads unchanged', (name) => {
    const raw = fixture(name);
    expect(raw.v).toBe(8);
    expect(raw.seed).toBe(SEED);
    const s = loadSave(roundTrip(raw), SEED);
    expectPlayable(s);
    expect(s).toEqual(raw);   // already normalized: nothing is coerced, clamped or dropped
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

  test('the fixtures only name coin chests that exist on seed 7151', async () => {
    const { generateWorld } = await import('../js/world.js');
    const ids = new Set(generateWorld(SEED).chests.map((c) => c.id));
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

  test('a v9 save is newer than this build and is rejected', () => {
    expect(loadSave({ ...freshState(SEED), v: 9 }, SEED)).toBeNull();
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

  test('a v7 save migrates to v8 with every v7 field (flags included) kept and the containers added', () => {
    const v7 = roundTrip(v7Save());
    expect(v7.flags).toEqual({ ...MID_FLAGS, wennaAwake: true, planting: 0 });
    const m = migrate(v7);
    expect(m).toEqual({ ...v7, v: 8, ...EMPTY });
    expect(v7.v).toBe(7);   // input untouched
    const s = loadSave(roundTrip(v7), SEED);
    expectPlayable(s);
    expect(s).toEqual({ ...v7, v: 8, ...EMPTY });
    for (const k of Object.keys(v7)) if (k !== 'v') expect(s[k]).toEqual(v7[k]);
  });

  test('a v7 save that already carries v8 fields still starts them empty, in home', () => {
    expect(migrate({ ...roundTrip(v7Save()), realm: { id: 'sandbox', spawn: 'x' }, items: { hook: 1 }, dungeons: { d: {} } })).toEqual({ ...roundTrip(v7Save()), v: 8, ...EMPTY });
  });

  test.each([2, 3, 4, 5, 6])('a v%i save migrates to v8 with the containers empty and Pip in home', (v) => {
    const s = loadSave({ ...roundTrip(v6Save()), v }, SEED);
    expectPlayable(s);
    expect(s.v).toBe(8);
    expect(s.flags).toEqual(MID_FLAGS);
    for (const k of V8_KEYS) expect(s[k]).toEqual(EMPTY[k]);
    expect([s.px, s.pz]).toEqual([12.5, -40.25]);   // a home position stays where it was
  });

  test('the v7-act1 fixture is the v7 copy of act1-2seed, and migrates to it', () => {
    const v7 = fixture('v7-act1');
    expect(v7.v).toBe(7);
    for (const k of V8_KEYS) expect(k in v7).toBe(false);
    expect(loadSave(roundTrip(v7), SEED)).toEqual({ ...v7, v: 8, ...EMPTY });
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

  test('dungeons: only well-shaped known fields are kept; unknown inner fields dropped; the dungeon id kept', () => {
    const dungeons = {
      zz_future_dungeon: { keys: 1 },
      empty: {},
      junk: 'x', arr: [1], nul: null,
      d: {
        keys: 10, bigKey: 1, map: true, compass: 'yes', flip: false, stage: 3, extra: 5,
        open: { door1: true, door2: 1, 'Bad!': true }, plates: [], levers: { l1: true },
        blocks: { b1: [3, 4], b2: [300, 1], b3: [1, -1], b4: [1.5, 2], b5: [1, 2, 3], b6: 'x', b7: [255, 0] },
      },
      e: { keys: 9, stage: 2, bigKey: false },
    };
    expect(loadSave({ ...roundTrip(midGame()), dungeons }, SEED).dungeons).toEqual({
      zz_future_dungeon: { keys: 1 },
      empty: {},
      d: { map: true, flip: false, open: { door1: true }, levers: { l1: true }, blocks: { b1: [3, 4], b7: [255, 0] } },
      e: { keys: 9, stage: 2, bigKey: false },
    });
  });

  test('a JSON __proto__ key never reaches a prototype', () => {
    const raw = JSON.parse('{"__proto__": {"keys": 1}, "a": {"keys": 2}}');
    const s = loadSave({ ...roundTrip(midGame()), dungeons: raw, items: JSON.parse('{"__proto__": 3, "b": 1}') }, SEED);
    expect(Object.getPrototypeOf(s.dungeons)).toBe(Object.prototype);
    expect(s.dungeons).toEqual({ a: { keys: 2 } });
    expect(s.items).toEqual({ b: 1 });
  });

  test('the guardian, plushie, rematch and keepsake maps keep bare v6 ids and namespaced new ones', () => {
    const s = loadSave({ ...roundTrip(midGame()),
      bosses: { woods: true, 'whistlehollow:mossmantle': true, 'under_roots:rollo': 1, 'x:': true },
      plushies: { woods: true, 'plush:mote': true, 'under_roots:rollo': true },
      rematches: { peaks: true, 'whistlehollow:mossmantle': true },
      secrets: { acorn: true, 'pinewhistle:k2': true },
    }, SEED);
    expectPlayable(s);
    expect(s.bosses).toEqual({ woods: true, 'whistlehollow:mossmantle': true, 'under_roots:rollo': true });
    expect(s.plushies).toEqual({ woods: true, 'plush:mote': true, 'under_roots:rollo': true });
    expect(s.rematches).toEqual({ peaks: true, 'whistlehollow:mossmantle': true });
    expect(s.secrets).toEqual({ acorn: true, 'pinewhistle:k2': true });
    for (const { id } of SECRETS) expect(isId(id)).toBe(true);   // every shipped keepsake id is an ID_RE id
  });

  test('visited keeps home\'s "0".."4" and "<realm>:<regionId>"', () => {
    const s = loadSave({ ...roundTrip(midGame()), visited: { 0: true, 4: 1, 5: true, village: true, 'sandbox:sandbox': true, 'duskwick:market-row': true, 'Sandbox:x': true, 'sandbox:': true, 3: false } }, SEED);
    expect(s.visited).toEqual({ 0: true, 4: true, 'sandbox:sandbox': true, 'duskwick:market-row': true });
  });

  test('js/save.js imports nothing from js/content/ or js/realms/; the registry is pure', () => {
    const src = readFileSync(new URL('../js/save.js', import.meta.url), 'utf8');
    const imports = [...src.matchAll(/^\s*(?:import|export)[^;]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]);
    expect(imports).toEqual(['./data.js']);
    expect(/import\(/.test(src)).toBe(false);
  });

  test('js/content/registry.js: the id sets the content lint validates against, empty until their steps fill them', async () => {
    const R = await import('../js/content/registry.js');
    for (const k of ['ITEM_IDS', 'QUEST_IDS', 'DUNGEON_IDS']) expect(R[k]).toBeInstanceOf(Map);
    for (const k of ['ABILITY_IDS', 'SECRET_IDS', 'BOSS_KEYS', 'PLUSH_IDS']) expect(R[k]).toBeInstanceOf(Set);
    expect(R.TRAVEL_KEY).toBe(TRAVEL_KEY);
  });
});
