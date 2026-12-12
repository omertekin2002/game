import { expect, test } from 'bun:test';
import { freshState, loadSave } from '../js/save.js';
import { dayIndex, rollDay } from '../js/sky-home.js';
import { SONG } from '../js/cloudbell/gardens.js';
import { LAST_FRUIT, takePear } from '../js/market/produce.js';
import { GARLAND, canWear, worn } from '../js/market/flowers.js';

const resume = S => loadSave(JSON.parse(JSON.stringify(S)), S.seed);

test('Fig keeps a pear for an injured visitor and restores at most one heart', () => {
  const S = freshState(7151);
  expect(takePear(S)).toBe('full');
  expect(S.flags[LAST_FRUIT]).toBeUndefined();
  S.hp--;
  expect(takePear(S)).toBe('snack');
  expect(S.hp).toBe(S.maxHp);
  S.hp -= 3;
  expect(takePear(S)).toBe('tomorrow');
  expect(S.hp).toBe(S.maxHp - 3);
  expect(S.coins).toBe(0);
});

test('a day-zero pear stays eaten through Continue and midnight, then comes back at dawn', () => {
  const S = freshState(7151);
  S.hp = 1;
  expect(takePear(S)).toBe('snack');
  const next = resume(S);
  expect(next.hp).toBe(3);
  expect(next.flags[LAST_FRUIT]).toBe(0);
  rollDay(next, 23.9, 0.1);
  rollDay(next, 0.1, 4.99);
  expect(takePear(next)).toBe('tomorrow');
  rollDay(next, 4.99, 5.01);
  expect(dayIndex(next)).toBe(1);
  expect(takePear(next)).toBe('snack');
  expect(next.hp).toBe(5);
  expect(takePear(resume(next))).toBe('tomorrow');
});

test('crowns persist on a save, with starlight reserved for the star harp', () => {
  const S = freshState(7151);
  expect(worn(S)).toBe(0);
  for (const id of [1, 2, 3, 0]) {
    expect(canWear(S, id)).toBe(true);
    S.flags[GARLAND] = id;
    expect(worn(resume(S))).toBe(id);
  }
  S.flags[GARLAND] = 4;
  S.flags['skyride.pass'] = true;
  S.flags['skyride.best'] = 18;
  expect(canWear(S, 4)).toBe(false);
  expect(worn(resume(S))).toBe(0);
  S.flags[SONG] = true;
  expect(canWear(S, 4)).toBe(true);
  expect(worn(resume(S))).toBe(4);
  expect(worn(freshState(S.seed))).toBe(0);
});

test('out-of-range and unrecognised crown data keep Pip’s sprout', () => {
  const S = freshState(7151);
  expect(worn(null)).toBe(0);
  expect(worn({})).toBe(0);
  for (const id of [-1, 1.5, 5, 99, Infinity, NaN, true, '1', null, undefined]) {
    S.flags[GARLAND] = id;
    expect(canWear(S, id)).toBe(false);
    expect(worn(S)).toBe(0);
    expect(worn(resume(S))).toBe(0);
  }
});
