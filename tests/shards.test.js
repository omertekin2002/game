// The in-page shards (tests/lib/shards.mjs, `suite:k/n` in tests/inpage.mjs): together they run every test exactly once,
// whatever the times file says, and CI's matrix asks for every shard of each suite it splits.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { UNKNOWN, shards } from './lib/shards.mjs';

const TIMES = JSON.parse(readFileSync(new URL('./inpage-times.json', import.meta.url), 'utf8'));
const CI = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
const total = (names, times) => names.reduce((s, n) => s + (times[n] ?? UNKNOWN), 0);

describe('in-page shards', () => {
  test('every test in exactly one shard, in the suite\'s order, with known, stale, zero and missing times', () => {
    const names = Array.from({ length: 41 }, (_, i) => 'test ' + i);
    const times = Object.fromEntries(names.filter((_, i) => i % 3).map((n, i) => [n, (i * 7) % 50]));
    times['a test since renamed'] = 400;
    for (let n = 1; n <= 45; n++) {
      const s = shards(names, times, n);
      expect(s.length).toBe(n);
      expect(s.flat().sort()).toEqual([...names].sort());
      for (const x of s) expect(x).toEqual(names.filter((q) => x.includes(q)));
    }
  });
  test('balanced: no shard is over an even share by more than its slowest test', () => {
    for (const [suite, times] of Object.entries(TIMES)) {
      const names = Object.keys(times);
      for (const n of [2, 3, 4, 6]) {
        const s = shards(names, times, n), even = total(names, times) / n;
        for (const x of s) expect([suite, n, total(x, times) <= even + Math.max(...Object.values(times))]).toEqual([suite, n, true]);
      }
    }
  });
  test('two tests of one name are refused: a shard is a list of names', () => {
    expect(() => shards(['a', 'b', 'a'], {}, 2)).toThrow('two tests share a name: a');
  });
  test('ci.yml runs each shard of a split suite once', () => {
    const got = {};
    for (const [, suite, k, n] of CI.replace(/^\s*#.*$/gm, '').matchAll(/([\w-]+):(\d+)\/(\d+)/g)) ((got[suite] ||= {})[n] ||= []).push(+k);
    expect(Object.keys(got).length).toBeGreaterThan(0);
    for (const [suite, by] of Object.entries(got)) {
      expect([suite, Object.keys(by).length]).toEqual([suite, 1]);
      for (const [n, ks] of Object.entries(by)) expect([suite, ks.sort((a, b) => a - b)]).toEqual([suite, Array.from({ length: +n }, (_, i) => i + 1)]);
    }
  });
});
