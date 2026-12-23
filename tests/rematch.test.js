// Guardian rematches after the bloom: the pure rules in js/data.js (REMATCH, rematch) and the villager lines that point
// at them. The fight itself runs in the browser (js/fight.js; tests/playthrough.mjs and the wp5 in-page suites). Run with
// `bun test`.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { BOSSES, CFG, SEED_ORDER, rematch } from '../js/data.js';
import { completion } from '../js/completion.js';
import { talkLines } from '../js/dialogue.js';
import { freshState } from '../js/save.js';

const IDS = Object.keys(BOSSES);
/** a finished game: every guardian beaten, every Starseed home, the tree bloomed */
function bloomed() {
  const S = freshState(CFG.seed);
  for (const id of SEED_ORDER) { S.bosses[id] = true; S.seeds[id] = 2; }
  S.ending = true;
  return S;
}

test('a rematch is available only after the ending, for a beaten guardian id', () => {
  const S = bloomed();
  for (const id of IDS) expect(rematch.available(S, id)).toBe(true);
  expect(rematch.available({ ...S, ending: false }, 'woods')).toBe(false);          // before the bloom: never
  expect(rematch.available(freshState(CFG.seed), 'woods')).toBe(false);
  expect(rematch.available({ ...S, bosses: { shores: true, peaks: true } }, 'woods')).toBe(false);
  expect(rematch.available({ ...S, bosses: { woods: 1 } }, 'woods')).toBe(false);  // flags are true, not truthy junk
  for (const bad of ['kraken', 'constructor', 'toString']) expect(rematch.available(S, bad)).toBe(false);
  expect(rematch.available(null, 'woods')).toBe(false);
  expect(rematch.available(undefined, 'woods')).toBe(false);
});

test('the first win per guardian gives 40 gems once and sets the flag; a repeat win changes nothing', () => {
  const S = bloomed();
  S.coins = 12;
  const seeds = { ...S.seeds }, bosses = { ...S.bosses };
  expect(rematch.win(S, 'woods')).toBe(40);
  expect(S.coins).toBe(52);
  expect(S.rematches).toEqual({ woods: true });
  expect(rematch.won(S, 'woods')).toBe(true);
  expect(rematch.count(S)).toBe(1);
  expect(rematch.win(S, 'woods')).toBe(0);
  expect(S.coins).toBe(52);
  expect(S.rematches).toEqual({ woods: true });
  expect(rematch.win(S, 'peaks')).toBe(40);
  expect(rematch.win(S, 'shores')).toBe(40);
  expect(S.coins).toBe(132);
  expect(rematch.count(S)).toBe(3);
  // a rematch win never touches the Starseeds or the guardians beaten
  expect(S.seeds).toEqual(seeds);
  expect(S.bosses).toEqual(bosses);
});

test('rematch.win ignores unknown ids, and a missing rematches field or gem count starts from empty', () => {
  const S = bloomed();
  delete S.rematches; delete S.coins;
  expect(rematch.win(S, 'kraken')).toBe(0);
  expect(S.rematches).toBeUndefined();
  expect(rematch.win(S, 'shores')).toBe(40);
  expect(S.coins).toBe(40);
  expect(S.rematches).toEqual({ shores: true });
});

test('rematch.count counts guardian ids set to true only', () => {
  expect(rematch.count({ rematches: { woods: true, shores: 1, kraken: true, constructor: true } })).toBe(1);
  expect(rematch.count({ rematches: null })).toBe(0);
  expect(rematch.count({})).toBe(0);
  expect(rematch.count(undefined)).toBe(0);
});

test('the rematch state reaches dialogue through talkLines: Shellby names the arenas until all three are won, a win changes its tip-giver, and no rematch is mentioned before the bloom', () => {
  const S = bloomed();
  S.errands = { clover: 2 };
  const say = (id, rematches = {}) => (talkLines(id, { ...S, rematches }) || []).join(' ');
  expect(say('shellby')).toContain('napping in their arenas again');
  expect(say('shellby', { woods: true, shores: true })).toContain('napping in their arenas again');
  expect(say('shellby', { woods: true, shores: true, peaks: true })).toContain('every guardian');
  expect(say('hoot')).not.toBe(say('hoot', { woods: true }));
  expect(say('digby')).not.toBe(say('digby', { peaks: true }));
  expect(say('clover')).not.toBe(say('clover', { shores: true }));
  const before = { ...freshState(CFG.seed), bosses: { woods: true, shores: true, peaks: true } };
  for (const id of ['shellby', 'hoot', 'digby', 'clover']) expect((talkLines(id, before) || []).join(' ').toLowerCase()).not.toContain('rematch');
});

// Sir Rollo's (S-061b), with every boss def registered as the game has them (js/boss/defs.js reads window and location)
describe('Sir Rollo\'s rematch', () => {
  const KEY = 'under_roots:rollo', NAMES = ['window', 'location'];
  let before = [], startHp, DEF;
  beforeAll(async () => {
    before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
    if (!globalThis.location) globalThis.location = { search: '' };
    if (!globalThis.window) globalThis.window = {};
    const defs = await import('../js/boss/defs.js');
    startHp = defs.startHp; DEF = defs.BOSS_DEFS[KEY];
  });
  afterAll(() => { for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } });

  test('55 HP; from his nap on, before the bloom or after it', () => {
    expect([rematch.hp(KEY), startHp(DEF, {}, true), startHp(DEF, {})]).toEqual([55, 55, 44]);
    const S = { ...freshState(CFG.seed), bosses: { [KEY]: true } };
    expect(rematch.available(S, KEY)).toBe(false);
    S.flags['nap:' + KEY] = true;
    expect(rematch.available(S, KEY)).toBe(true);
    expect(rematch.available({ ...S, ending: true }, KEY)).toBe(true);
    expect(rematch.available({ ...S, bosses: {} }, KEY)).toBe(false);
  });
  test('60 gems for the first win, once; the guardians\' three stay three', () => {
    const S = bloomed();
    S.coins = 5; S.bosses[KEY] = true;
    expect([rematch.win(S, KEY), S.coins, rematch.win(S, KEY), S.coins]).toEqual([60, 65, 0, 65]);
    expect(S.rematches).toEqual({ [KEY]: true });
    expect([rematch.count(S), rematch.guardians(S)]).toEqual([1, 0]);
  });
  test('hidden until Wenna wakes: a finished save is not short of a plushie or a rematch it has never heard of', () => {
    const S = bloomed(), full = Object.fromEntries(IDS.map((id) => [id, true]));
    S.plushies = { ...full }; S.rematches = { ...full };
    const totals = () => { const c = completion({ chests: [] }, S); return [c.plushies.total, c.rematches.total]; };
    expect(totals()).toEqual([3, 3]);
    S.flags.wennaAwake = true;
    expect(totals()).toEqual([4, 4]);
  });
});
