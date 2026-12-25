// Unit tests for heart petals and the hearts of the whole game (js/content/collect.js, S-072). The collect maps themselves
// (has, count, mark, the key patterns) are in tests/save.test.js. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { HEARTS, HEART_GOAL, PETALS, PETALS_PER_HEART, addHeart, count, givePetal, petalsHeld } from '../js/content/collect.js';
import { CFG, SHOP } from '../js/data.js';
import { KINAKO } from '../js/content/shops/kinako.js';
import { completion } from '../js/completion.js';
import { petalBuilt } from '../js/models.js';
import { compile } from '../js/realms/dungeon-compile.js';
import { REALMS } from '../js/realms/index.js';
import { DUNGEON_DATA } from '../js/realms/recipes/dungeon.js';
import { INTERIOR_DATA } from '../js/realms/recipes/interior.js';
import { freshState, isCollect, loadSave } from '../js/save.js';
import { allText, t } from '../js/text/index.js';
import { worldAll } from './lib/world-cache.js';

const SEED = 7151;

describe('givePetal', () => {
  test('six in a row make exactly one heart: +2 HP and every heart full, on the sixth; the seventh starts again', () => {
    const S = freshState(SEED);
    S.hp = 1;
    const got = PETALS.slice(0, 7).map((k) => { const r = givePetal(S, k); return [r.n, r.heart, S.maxHp, S.hp, petalsHeld(S)]; });
    expect(got).toEqual([[1, false, 6, 1, 1], [2, false, 6, 1, 2], [3, false, 6, 1, 3], [4, false, 6, 1, 4], [5, false, 6, 1, 5], [6, true, 8, 8, 0], [1, false, 8, 8, 1]]);
  });
  test('a petal counts once, and a key the save would drop gives nothing', () => {
    const S = freshState(SEED);
    for (const k of PETALS.slice(0, 5)) givePetal(S, k);
    const before = structuredClone(S);
    for (const k of [PETALS[0], PETALS[4], 'home:p', 'act', 'act_dash', '', null, undefined, '__proto__']) expect([k, givePetal(S, k)]).toEqual([k, null]);
    expect(S).toEqual(before);
    expect([givePetal(S, PETALS[5]).heart, S.maxHp]).toEqual([true, 8]);
    expect(givePetal(S, PETALS[5])).toBe(null);   // the sixth again: no second heart
    expect(S.maxHp).toBe(8);
  });
  test('petals and the hearts they made survive a save and a load, at any count', () => {
    const S = freshState(SEED);
    for (const [i, k] of PETALS.entries()) {
      givePetal(S, k);
      const L = loadSave(JSON.parse(JSON.stringify(S)), SEED);
      expect([i, count(L, 'petal'), L.maxHp, L.hp]).toEqual([i, i + 1, CFG.startHp + 2 * Math.floor((i + 1) / 6), S.hp]);
    }
  });
  test('addHeart stops at the clamp and still fills every heart', () => {
    const S = freshState(SEED);
    Object.assign(S, { maxHp: CFG.maxHp - 2, hp: 3 });
    expect([addHeart(S), S.hp, addHeart(S), S.maxHp]).toEqual([CFG.maxHp, CFG.maxHp, CFG.maxHp, CFG.maxHp]);
    S.hp = 1;
    expect([addHeart(S), S.hp]).toEqual([CFG.maxHp, CFG.maxHp]);
  });
});

describe('every heart of the game', () => {
  test('the sources add up to HEART_GOAL, 14 hearts (28 HP), under the clamp', () => {
    const sum = HEARTS.reduce((n, h) => n + h.hearts, 0);
    expect([sum, HEART_GOAL, sum * 2]).toEqual([14, 14, 28]);
    expect(HEARTS.map((h) => h.hearts)).toEqual([3, 1, 1, 1, 1, 1, 1, 1, 4]);
    expect(CFG.maxHp).toBeGreaterThanOrEqual(HEART_GOAL * 2);
    expect(new Set(HEARTS.map((h) => h.id)).size).toBe(HEARTS.length);
  });
  test('24 petals, each with a key the save keeps, in whole hearts', () => {
    expect([PETALS.length, new Set(PETALS).size, PETALS.length % PETALS_PER_HEART]).toEqual([24, 24, 0]);
    expect(PETALS.filter((k) => !isCollect('petal', k))).toEqual([]);
    expect([PETALS.filter((k) => k.startsWith('hollow_')).length, PETALS.filter((k) => k.startsWith('act-')).length]).toEqual([16, 6]);
  });
  test('taking every one of them ends at exactly 28 HP', () => {
    const S = freshState(SEED);
    for (const h of HEARTS) if (h.id !== 'start' && h.id !== 'petals') addHeart(S);
    for (const k of PETALS) givePetal(S, k);
    expect([S.maxHp, S.hp, petalsHeld(S)]).toEqual([28, 28, 0]);
  });
  test('what is in the game today is what the table says: the island\'s chests, Miso\'s shelf, Pip\'s start', () => {
    const W = worldAll(SEED), now = HEARTS.filter((h) => !h.step);
    expect(W.chests.filter((c) => c.kind === 'heart').map((c) => c.id).sort()).toEqual(now.filter((h) => h.chest).map((h) => h.id).sort());
    expect(SHOP.filter((r) => r.id === 'heart').length).toBe(now.filter((h) => h.shop === 'miso').length);
    expect(now.find((h) => h.id === 'start').hearts).toBe(freshState(SEED).maxHp / 2);
    // the tracker's Heart containers row counts the chests and the shop's: a petal is not one of its rows
    const S = freshState(SEED);
    PETALS.forEach((k) => givePetal(S, k));
    expect(completion(W, S).hearts).toMatchObject({ found: 0, total: now.filter((h) => h.chest || (h.shop && !h.land)).length });
    // S-092: and what Kinako sells is one row of his, a whole heart of S.items' own
    expect(KINAKO.filter((r) => r.heart).map((r) => r.id)).toEqual(now.filter((h) => h.shop === 'kinako').map((h) => h.id));
  }, 30_000);
  test('no realm but a debug one holds a heart chest or a petal pedestal the tables lack', () => {
    const chests = new Set(HEARTS.filter((h) => h.chest).map((h) => h.id)), odd = [];
    for (const [id, R] of Object.entries(REALMS)) {
      const data = !R.debug && (DUNGEON_DATA[R.data] || INTERIOR_DATA[R.data]);
      if (!data) continue;
      const glyphs = Object.values(compile(data).ents).map((e) => e.glyph);
      const petals = glyphs.filter((g) => g === '+').length, hearts = glyphs.filter((g) => g === 'H').length;
      if (petals > PETALS.filter((k) => k.startsWith(id + ':')).length) odd.push([id, 'petal']);
      if (hearts > (chests.has(id) ? 1 : 0)) odd.push([id, 'heart chest']);
    }
    expect(odd).toEqual([]);
  });
});

test('the item-get says how many petals make a heart, and the count line fills in', () => {
  const WORDS = { 4: 'Four', 6: 'Six' };
  expect(t('ui.petal.get')).toBe(`You found a heart petal! ${WORDS[PETALS_PER_HEART]} petals make a whole heart.`);
  expect(t('ui.petal.count', { n: 3, total: PETALS_PER_HEART })).toBe('Heart petal 3/6');
  expect(allText()['ui.petal.heart']).toBe('✿ Your max hearts grew by one!');
});

test('the petal model: a closed heart 0.3 m across, at most 40 triangles', () => {
  const g = petalBuilt().geo, p = g.attributes.position, v = [];
  for (let i = 0; i < p.count; i++) v.push([p.getX(i), p.getY(i), p.getZ(i)].map((q) => q.toFixed(5).replace('-0.00000', '0.00000')).join());
  expect(p.count / 3).toBeLessThanOrEqual(40);
  const size = g.boundingBox.max.clone().sub(g.boundingBox.min);
  expect([size.x, size.y].every((s) => s > 0.26 && s < 0.32)).toBe(true);
  // closed, every face outward: each directed edge has its opposite
  const edges = new Map();
  for (let t = 0; t < v.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const k = v[t + a] + '>' + v[t + b]; edges.set(k, (edges.get(k) || 0) + 1); }
  expect([...edges].filter(([k, n]) => n !== 1 || edges.get(k.split('>').reverse().join('>')) !== 1)).toEqual([]);
  let vol = 0;
  for (let t = 0; t < p.count; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => [p.getX(t + k), p.getY(t + k), p.getZ(t + k)]); vol += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  expect(vol).toBeGreaterThan(0);
});
