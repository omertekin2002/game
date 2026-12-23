// Wenna's lines at the pedestal (js/content/wenna.js, S-065): the stage, the pick, what a Talk writes, her night line, her name
// plate. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CFG } from '../js/data.js';
import { WENNA_STAGES, wennaHeard, wennaName, wennaNight, wennaPick, wennaSeen, wennaText, wennaTold } from '../js/content/wenna.js';
import { rollDay } from '../js/sky-home.js';
import { loadSave } from '../js/save.js';
import { has, t } from '../js/text/index.js';

const bloomed = (...flags) => {
  const S = loadSave(JSON.parse(readFileSync(new URL('./fixtures/saves/act1-bloomed.json', import.meta.url), 'utf8')), CFG.seed);
  for (const f of flags) S.flags[f] = true;
  return S;
};
/** n Talks as js/interact.js talkWenna has them → the lines said */
const talk = (S, n, last = null) => Array.from({ length: n }, () => { const p = wennaPick(S, last); wennaTold(S, p.line); return (last = p.line); });

describe('the pick', () => {
  test('asleep she says nothing, whatever else is set', () => {
    for (const S of [null, {}, bloomed(), bloomed('lanternGot', 'ch8')]) expect(wennaPick(S)).toBeNull();
  });
  test('each stage starts with its own first line; the last stage that holds is the current one', () => {
    expect(wennaPick(bloomed('wennaAwake'))).toEqual({ line: 'w1', stage: 'S1' });
    expect(wennaPick(bloomed('wennaAwake', 'lanternGot'))).toEqual({ line: 'w5', stage: 'S2' });
    expect(wennaPick(bloomed('wennaAwake', 'lanternGot', 'ch8'))).toEqual({ line: 'w9', stage: 'S3' });
  });
  test('the stage\'s lines in order, then in turn', () => {
    const S = bloomed('wennaAwake');
    expect(talk(S, 10)).toEqual(['w1', 'w2', 'w3', 'w4', 'w1', 'w2', 'w3', 'w4', 'w1', 'w2']);
    expect(S.flags.wennaLine).toBe(10);
    S.flags.lanternGot = true;
    expect(talk(S, 5, 'w2')).toEqual(['w5', 'w6', 'w7', 'w8', 'w7']);   // Talk 15 of the game: the turn is the count's
    S.flags.ch8 = true;
    expect(talk(S, 4)).toEqual(['w9', 'w10', 'w11', 'w12']);
  });
  test('the first line not heard yet comes first, also one heard out of order', () => {
    const S = bloomed('wennaAwake', wennaSeen('w1'), wennaSeen('w3'));
    expect(talk(S, 2)).toEqual(['w2', 'w4']);
  });
  test('a line of an earlier stage is never said once a later one holds, heard or not', () => {
    const S = bloomed('wennaAwake');
    talk(S, 2);
    S.flags.lanternGot = true;
    expect(new Set(talk(S, 40))).toEqual(new Set(['w5', 'w6', 'w7', 'w8']));
    expect(S.flags[wennaSeen('w3')]).toBeUndefined();
  });
  test('a spoiled count in the save still gives a line', () => {
    for (const n of [1.5, -3, 1e9]) {
      const S = bloomed('wennaAwake', ...WENNA_STAGES[0].lines.map(wennaSeen));
      S.flags.wennaLine = n;
      expect(WENNA_STAGES[0].lines).toContain(wennaPick(S).line);
    }
  });
  test('never the same line twice running, wherever the count stands when a stage begins', () => {
    for (let n = 0; n < 8; n++) {
      const S = bloomed('wennaAwake'), a = talk(S, n);
      S.flags.lanternGot = true;
      const all = [...a, ...talk(S, 24, a.at(-1))];
      expect(all.filter((l, i) => l === all[i - 1])).toEqual([]);
      expect(new Set(all.slice(n + 4, n + 8)).size).toBe(4);   // and the turn still takes in every line
    }
  });
});

describe('what a Talk writes', () => {
  test('the count and the line\'s flag, both of which the save keeps', () => {
    const S = bloomed('wennaAwake');
    expect(wennaTold(S, 'w1')).toEqual([{ ev: 'flag', key: 'wennaLine', value: 1 }, { ev: 'flag', key: 'seen:wenna.w1', value: true }]);
    const back = loadSave(JSON.parse(JSON.stringify(S)), CFG.seed);
    expect([back.flags.wennaLine, back.flags['seen:wenna.w1'], wennaPick(back).line]).toEqual([1, true, 'w2']);
  });
  test('the lines heard, in number order (not the order they were heard, nor the alphabet\'s)', () => {
    expect(wennaHeard(bloomed('wennaAwake'))).toEqual([]);
    expect(wennaHeard(bloomed(...['w10', 'w2', 'w9', 'w1', 'w12'].map(wennaSeen), 'seen:hoot.star', 'seen:wenna.w99'))).toEqual(['w1', 'w2', 'w9', 'w10', 'w12']);
  });
});

describe('her night', () => {
  test('from 21:00 to 06:00, one number a night, over midnight and the 05:00 day roll', () => {
    const S = bloomed('wennaAwake'), at = {};
    S.flags['clock.day'] = 7;
    for (let h = 12; h < 60; h += 0.25) { at[h] = wennaNight(S, h % 24); rollDay(S, h % 24, (h + 0.25) % 24); }
    const nights = Object.entries(at).filter(([, n]) => n !== null).sort((a, b) => a[0] - b[0]);
    expect([nights[0][0], nights.at(-1)[0]]).toEqual(['21', '53.75']);
    for (const [h, n] of nights) expect([h, n]).toEqual([h, h < 30 ? 7 : 8]);
    expect([at[20.75], at[29.75], at[30], at[44.75], at[45]]).toEqual([null, 7, null, null, 8]);
  });
});

describe('her name and her words', () => {
  test('"The Great Tree" until she is awake or a scene names her, then "Wenna"', () => {
    expect([wennaName(null), wennaName(bloomed()), wennaName(bloomed(), true), wennaName(bloomed('wennaAwake'))]).toEqual(['The Great Tree', 'The Great Tree', 'Wenna', 'Wenna']);
  });
  test('w1 to w12 (and on, as the later stages come), each once, word for word as story.md has them', () => {
    const lines = WENNA_STAGES.flatMap((s) => s.lines);
    expect(lines.length).toBeGreaterThanOrEqual(12);
    expect(lines).toEqual(lines.map((_, i) => 'w' + (i + 1)));
    const story = readFileSync(new URL('../docs/roadmap/bible/story.md', import.meta.url), 'utf8');
    const rows = Object.fromEntries([...story.matchAll(/^\|[^|]*\|[^|]*\| (w\d+) \| (.+) \|$/gm)].map((m) => [m[1], m[2]]));
    for (const l of lines) expect([l, has(wennaText(l)), t(wennaText(l))]).toEqual([l, true, rows[l]]);
  });
});
