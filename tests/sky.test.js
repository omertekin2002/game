// The home sky's rules (js/sky-home.js, S-011b): the day counter and Mote's light on the sky isle. Run with `bun test`.
import { expect, test } from 'bun:test';
import { CFG } from '../js/data.js';
import { freshState } from '../js/save.js';
import { DAY_FLAG, MOTE_LIGHT, dayIndex, moteCrossing, moteLightOn, motePos, rollDay } from '../js/sky-home.js';

const atDay = (n, flags = {}) => { const S = freshState(); S.flags = { [DAY_FLAG]: n, ...flags }; return S; };

test('a New Game starts on day 0, by day, so its first night is day 0', () => {
  const S = freshState();
  expect(dayIndex(S)).toBe(0);
  expect(S.tod * 24).toBeGreaterThan(5);
  expect(S.tod * 24).toBeLessThan(21);
  expect(dayIndex({ flags: { [DAY_FLAG]: 4 } })).toBe(4);
  expect(dayIndex({ flags: {} })).toBe(0);
  expect(dayIndex(null)).toBe(0);
});

test('moteLightOn: at 23:00 over days 0-5, on days 0 and 3 only', () => {
  const on = [0, 1, 2, 3, 4, 5].filter((d) => moteLightOn(atDay(d), 23));
  expect(on).toEqual([0, 3]);
});

test('moteLightOn: only in the night window 21:00 to 04:00', () => {
  const S = atDay(0);
  expect(moteLightOn(S, 12)).toBe(false);
  expect(moteLightOn(S, 20.99)).toBe(false);
  expect(moteLightOn(S, 21)).toBe(true);
  expect(moteLightOn(S, 0)).toBe(true);
  expect(moteLightOn(S, 3.99)).toBe(true);
  expect(moteLightOn(S, 4)).toBe(false);
  expect(moteLightOn(S, 7)).toBe(false);
});

test('moteLightOn: off once Mote is named or after the main ending', () => {
  expect(moteLightOn(atDay(0, { moteNamed: true }), 23)).toBe(false);
  expect(moteLightOn(atDay(3, { mainEnding: true }), 23)).toBe(false);
  expect(moteLightOn(atDay(0, { bloom: true }), 23)).toBe(true);   // the Act I bloom does not hide it
});

test('rollDay: the 05:00 rollover increments clock.day once per day, the whole night keeps one day index', () => {
  const S = freshState();
  let h = S.tod * 24;
  const step = 1 / 60, hours = [];
  // three in-game days at the running clock's own step (CFG.dayLength s per day)
  for (let i = 0; i < Math.round((3 * CFG.dayLength) / step); i++) {
    const h0 = h;
    S.tod = (S.tod + step / CFG.dayLength) % 1;
    h = S.tod * 24;
    if (rollDay(S, h0, h)) hours.push(+h.toFixed(2));
  }
  expect(dayIndex(S)).toBe(3);
  expect(hours.length).toBe(3);
  for (const x of hours) expect(Math.abs(x - 5)).toBeLessThan(0.01);
  // the wrap at 24 is not a new day; 05:00 is
  const T = freshState();
  expect(rollDay(T, 23.99, 0.01)).toBe(0);
  expect(rollDay(T, 4.99, 5.01)).toBe(1);
  expect(rollDay(T, 5, 5.01)).toBe(0);
  expect(rollDay(T, 4.9, 4.99)).toBe(0);
  expect(dayIndex(T)).toBe(1);
  // the night of day 0 (21:00 → 04:00) reads day 0 throughout, then the next night is day 1
  const N = freshState();
  for (const [a, b] of [[20.9, 21.1], [23.9, 0.1], [3.9, 4.1]]) { rollDay(N, a, b); expect(moteLightOn(N, b)).toBe(b >= 21 || b < 4); expect(dayIndex(N)).toBe(0); }
  rollDay(N, 4.9, 5.1);
  expect(dayIndex(N)).toBe(1);
  expect(moteLightOn(N, 23)).toBe(false);
});

test('MOTE_LIGHT: the spec path, one crossing ≈ 22 s, a pause, then back', () => {
  expect(MOTE_LIGHT.waypoints).toEqual([[0.18, 0.62], [0.5, 0.7], [0.82, 0.6]]);
  expect(MOTE_LIGHT.speed).toBe(0.03);
  expect(MOTE_LIGHT.size).toBe(6);
  expect(MOTE_LIGHT.tint).toBe('#fff0b0');
  const T = moteCrossing();
  expect(T).toBeGreaterThan(21);
  expect(T).toBeLessThan(23);
  const at = (t) => motePos(t).map((v) => +v.toFixed(4));
  expect(at(0)).toEqual([0.18, 0.62]);
  expect(at(T)).toEqual([0.82, 0.6]);
  expect(at(T + 30)).toEqual([0.82, 0.6]);                 // the pause at the far end
  expect(at(T + MOTE_LIGHT.pause + T)).toEqual([0.18, 0.62]); // back the other way
  const mid = motePos(T / 2);
  expect(mid[0]).toBeGreaterThan(0.45); expect(mid[0]).toBeLessThan(0.55);
  // it moves while crossing: 1 s apart is a visible step (0.03 card widths)
  const a = motePos(5), b = motePos(6);
  expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeCloseTo(0.03, 3);
  // and it stays on the card's rim, between the waypoints
  for (let t = 0; t < 2 * (T + MOTE_LIGHT.pause); t += 0.5) {
    const [x, y] = motePos(t);
    expect(x).toBeGreaterThanOrEqual(0.18 - 1e-9); expect(x).toBeLessThanOrEqual(0.82 + 1e-9);
    expect(y).toBeGreaterThanOrEqual(0.6 - 1e-9); expect(y).toBeLessThanOrEqual(0.7 + 1e-9);
  }
});
