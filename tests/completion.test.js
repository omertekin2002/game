// Unit tests for the completion tally (js/completion.js). Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { completion, COMPLETION_ROWS } from '../js/completion.js';
import { freshState, loadSave, SAVE_VERSION } from '../js/save.js';
import { BOSSES, CFG, ERRANDS, PLUSHIES, REGIONS, SECRETS, SEED_ORDER } from '../js/data.js';
import { worldAll } from './lib/world-cache.js';

const SLOW = 30_000;

// a save with everything done on world W
function fullSave(W) {
  const S = freshState(W.seed);
  for (const c of W.chests) S.chests[c.id] = true;
  for (const id of Object.keys(BOSSES)) S.bosses[id] = true;
  REGIONS.forEach((_, i) => { S.visited[i] = true; });
  for (const id of SEED_ORDER) S.seeds[id] = 2;
  S.shopHeart = true;
  for (const e of ERRANDS) S.errands[e.id] = 2;
  for (const p of PLUSHIES) S.plushies[p.boss] = true;
  for (const id of Object.keys(BOSSES)) S.rematches[id] = true;
  for (const q of SECRETS) S.secrets[q.id] = true;
  return S;
}

const counts = (c) => Object.fromEntries(COMPLETION_ROWS.map((r) => [r.k, [c[r.k].found, c[r.k].total]]));

test('fresh save on the default seed: nothing found, the documented totals', () => {
  const W = worldAll(CFG.seed);
  const c = completion(W, freshState(W.seed));
  expect(counts(c)).toEqual({ chests: [0, 14], hearts: [0, 5], guardians: [0, 3], regions: [0, 5], seeds: [0, 3], errands: [0, 2], plushies: [0, 3], rematches: [0, 3], secrets: [0, 4] });
  expect(c.pct).toBe(0);
  expect(c.done).toBe(false);
  for (const r of COMPLETION_ROWS) expect(c[r.k].full).toBe(false);
}, SLOW);

test('a partial save counts what is set, and a heart chest counts as a chest and a heart', () => {
  const W = worldAll(CFG.seed);
  const S = freshState(W.seed);
  const heart = W.chests.find((c) => c.kind === 'heart');
  const coins = W.chests.find((c) => c.kind !== 'heart');
  S.chests[heart.id] = true; S.chests[coins.id] = true;
  S.bosses.woods = true;
  S.visited[0] = true; S.visited[3] = true;
  S.seeds.woods = 2; S.seeds.peaks = 1;          // 1 = carried, not home yet
  const c = completion(W, S);
  expect(counts(c)).toEqual({ chests: [2, 14], hearts: [1, 5], guardians: [1, 3], regions: [2, 5], seeds: [1, 3], errands: [0, 2], plushies: [0, 3], rematches: [0, 3], secrets: [0, 4] });
  // distinct things: 14 chests + shop heart + 3 guardians + 5 regions + 3 seeds + 2 errands + 3 plushies + 3 rematches
  // + 4 secrets = 38; found 2 + 1 + 2 + 1 = 6
  expect(c.pct).toBe(Math.floor((100 * 6) / 38));
  expect(c.done).toBe(false);
}, SLOW);

// The four rows that count a set of ids on the save: the ids that count, the value that marks one done (an errand is 2,
// a plushie, rematch or keepsake is true), and the name the row shows. A started errand (1) and an unknown id count nothing.
const ROWS = [
  { k: 'errands', field: 'errands', ids: ERRANDS.map((e) => e.id), done: 2, name: 'Errands', junk: { nobody: 2 } },
  { k: 'plushies', field: 'plushies', ids: PLUSHIES.map((p) => p.boss), done: true, name: 'Plushies', junk: { kraken: true } },
  { k: 'rematches', field: 'rematches', ids: Object.keys(BOSSES), done: true, name: 'Rematches', junk: { kraken: true, constructor: true } },
  { k: 'secrets', field: 'secrets', ids: SECRETS.map((q) => q.id), done: true, name: 'Secrets', junk: { kraken: true, constructor: true } },
];

// Each row counts its ids once. With every other row full, n ids done (the rest at 1) leaves 38 - (N - n) of the 38
// things done, and the row is full, the save done and 100 % only when all N are.
test.each(ROWS)('the $k row: each id counted once; a started or unknown one counts nothing; 100 %% only with all', (row) => {
  const W = worldAll(CFG.seed);
  const N = row.ids.length;
  expect(COMPLETION_ROWS.find((r) => r.k === row.k).name).toBe(row.name);
  for (let n = 0; n <= N; n++) {
    const S = fullSave(W);
    S[row.field] = { ...Object.fromEntries(row.ids.map((id, i) => [id, i < n ? row.done : 1])), ...row.junk };
    const c = completion(W, S);
    expect(c[row.k]).toEqual({ found: n, total: N, full: n === N });
    expect(c.done).toBe(n === N);
    expect(c.pct).toBe(Math.floor((100 * (38 - (N - n))) / 38));
  }
  expect(COMPLETION_ROWS.at(-1).k).toBe('secrets');   // the secrets row is last, after the rematches
}, SLOW);

test('the errands row: a started errand or its items count nothing; each done one counts once', () => {
  const W = worldAll(CFG.seed);
  const S = freshState(W.seed);
  S.errands.clover = 1; S.errands.ribbit = 1;
  for (let i = 1; i <= 5; i++) S.shells['shell' + i] = true;
  for (let i = 1; i <= 4; i++) S.shells['lantern' + i] = true;   // lit parade lanterns share the errand item flags
  let c = completion(W, S);
  expect(c.errands).toEqual({ found: 0, total: 2, full: false });
  expect(c.pct).toBe(0);
  S.errands.clover = 2;
  c = completion(W, S);
  expect(c.errands).toEqual({ found: 1, total: 2, full: false });
  expect(c.pct).toBe(Math.floor(100 / 38));
  expect(c.done).toBe(false);
  S.errands.ribbit = 2;
  c = completion(W, S);
  expect(c.errands).toEqual({ found: 2, total: 2, full: true });
  expect(c.pct).toBe(Math.floor(200 / 38));
}, SLOW);

test('the shop heart alone counts as one heart container', () => {
  const W = worldAll(CFG.seed);
  const c = completion(W, { ...freshState(W.seed), shopHeart: true });
  expect(c.hearts).toEqual({ found: 1, total: 5, full: false });
  expect(c.chests.found).toBe(0);
}, SLOW);

test('a save round-tripped through JSON and loadSave counts the same (visited keys become strings)', () => {
  const W = worldAll(CFG.seed);
  const S = fullSave(W);
  const back = loadSave(JSON.parse(JSON.stringify(S)), W.seed);
  expect(counts(completion(W, back))).toEqual(counts(completion(W, S)));
  expect(completion(W, back).done).toBe(true);
}, SLOW);

test('stale and unknown keys do not inflate the counts', () => {
  const W = worldAll(CFG.seed);
  const S = loadSave({
    v: SAVE_VERSION, seed: W.seed,
    chests: { not_a_chest: true, hc_nowhere: true, toString: true, __proto__x: true },
    bosses: { kraken: true, constructor: true },
    visited: { village: true, woods: true, 5: true, 99: true, '-1': true, 1.5: true },
    seeds: { woods: 2, moon: 2 },
  }, W.seed);
  expect(counts(completion(W, S))).toEqual({ chests: [0, 14], hearts: [0, 5], guardians: [0, 3], regions: [0, 5], seeds: [1, 3], errands: [0, 2], plushies: [0, 3], rematches: [0, 3], secrets: [0, 4] });
  // inherited object keys are never "set", even on a bare object without normalize()
  const bare = { chests: {}, bosses: {}, visited: {}, seeds: {} };
  expect(counts(completion({ chests: [{ id: 'constructor', kind: 'coins' }] }, bare)).chests).toEqual([0, 1]);
}, SLOW);

test('missing world or save fields count as nothing found', () => {
  expect(counts(completion({ chests: [] }, {}))).toEqual({ chests: [0, 0], hearts: [0, 1], guardians: [0, 3], regions: [0, 5], seeds: [0, 3], errands: [0, 2], plushies: [0, 3], rematches: [0, 3], secrets: [0, 4] });
  expect(completion(undefined, undefined).pct).toBe(0);
});

test('completion() does not change the world or the save', () => {
  const W = worldAll(CFG.seed);
  const S = fullSave(W);
  const before = JSON.stringify(S), ids = W.chests.map((c) => c.id).join();
  completion(W, S);
  expect(JSON.stringify(S)).toBe(before);
  expect(W.chests.map((c) => c.id).join()).toBe(ids);
}, SLOW);

// the seed tests/world.test.js checks is the one that stays here; world.test.js covers the rest
describe.each([CFG.seed])('seed %p', (seed) => {
  test('totals follow the generated world; a full save is 100 % and done', () => {
    const W = worldAll(seed);
    const fresh = completion(W, freshState(seed));
    expect(fresh.chests.total).toBe(W.chests.length);
    expect(fresh.hearts.total).toBe(W.chests.filter((c) => c.kind === 'heart').length + 1);
    expect(fresh.done).toBe(false);
    const full = completion(W, fullSave(W));
    for (const r of COMPLETION_ROWS) expect(full[r.k]).toEqual({ found: fresh[r.k].total, total: fresh[r.k].total, full: true });
    expect(full.pct).toBe(100);
    expect(full.done).toBe(true);
  }, SLOW);
});
