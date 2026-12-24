// The chapter chain (S-030; docs/roadmap/bible/systems.md#test-harness): tests/fixtures/chapters/ORDER.json lists every
// chapter in play order; each has a well-formed spec (tests/fixtures/chapters/<id>.json) and a start save fixture that
// loads; GROUPS.json puts each in exactly one CI group; and for consecutive chapters, the first one's committed end save
// (tests/fixtures/chapters/<id>-end.json, copied from a passing run's test-results/chapters/) deep-equals the next one's
// start save on flags, items, quests, seeds, collect and realm, so the chapters chain into one game (the sandbox, first in
// the list, is no part of the story and chains to nothing). Also the runner's `expect` comparison (tests/lib/chapters.mjs), which reads a planted wrong
// expect back as one readable line per mismatch. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { CFG } from '../js/data.js';
import { loadSave } from '../js/save.js';
import {
  CHAPTERS, CHAIN_FIELDS, GROUPS, NOT_YET, PLAYTHROUGH, chainDiff, compareExpect, groupChapters, loadSpec, loadStart, readGroups,
  readOrder, same, specProblems,
} from './lib/chapters.mjs';

const order = readOrder(), groups = readGroups();
const endFixture = (id) => `${CHAPTERS}${id}-end.json`;

describe('ORDER.json and GROUPS.json', () => {
  test('ORDER lists unique chapter ids, starting with the sandbox', () => {
    expect(Array.isArray(order) && order.length > 0).toBe(true);
    expect(new Set(order).size).toBe(order.length);
    expect(order[0]).toBe('sandbox');
    expect(order.includes(PLAYTHROUGH)).toBe(false);   // ch0 is tests/playthrough.mjs, not a spec
  });
  test('GROUPS has the six CI groups, each chapter of ORDER in exactly one', () => {
    expect(Object.keys(groups)).toEqual(GROUPS);
    const listed = Object.values(groups).flat();
    expect(listed.slice().sort()).toEqual(order.slice().sort());
    expect(new Set(listed).size).toBe(listed.length);
    expect(groupChapters('act1', groups, order)).toEqual(['sandbox', 'ch7']);
    for (const g of GROUPS.slice(1)) expect(groupChapters(g, groups, order)).toEqual([]);
  });
  test('a group runs its chapters in ORDER sequence; an unknown group or an id ORDER lacks throws', () => {
    expect(groupChapters('act1', { ...groups, act1: ['b', 'a'] }, ['a', 'b'])).toEqual(['a', 'b']);
    expect(() => groupChapters('act9', groups, order)).toThrow('unknown chapter group act9');
    expect(() => groupChapters('act1', { ...groups, act1: ['nope'] }, order)).toThrow('ORDER.json lacks: nope');
  });
});

describe('every chapter in ORDER', () => {
  for (const id of order) {
    test(`${id}: the spec is well formed and its start save loads`, () => {
      const spec = loadSpec(id);
      const raw = loadStart(spec), S = loadSave(structuredClone(raw), CFG.seed);
      expect(S).not.toBe(null);
      expect(S.v).toBe(raw.v);   // committed at the current save version
    });
  }
});

describe('the chain', () => {
  // (the sandbox is no chapter of the story: nothing follows from it)
  const story = order.slice(1), pairs = story.slice(1).map((b, i) => [story[i], b]);
  for (const [a, b] of pairs) {
    test(`${a} → ${b}: ${a}'s end save equals ${b}'s start on ${CHAIN_FIELDS.join(', ')}`, () => {
      expect(existsSync(endFixture(a))).toBe(true);
      const end = JSON.parse(readFileSync(endFixture(a), 'utf8')), start = loadStart(loadSpec(b));
      expect(chainDiff(end, start)).toEqual([]);
    });
  }
  test('chapter 7 starts from what I.6 leaves: act1-bloomed, the scene\'s flags and hour, the quest at its first step', () => {
    const start = loadStart(loadSpec('ch7')), bloomed = JSON.parse(readFileSync(new URL('./fixtures/saves/act1-bloomed.json', import.meta.url), 'utf8'));
    expect(start).toEqual({ ...bloomed, tod: 19.5 / 24, pz: 10.5, quests: { 'mq-ch7': 0 }, flags: { ...bloomed.flags, bloomDusk: true, nellHome: true, wennaAwake: true, 'scene:i6-wenna-wakes': true } });
  });
  test('chainDiff names each field that differs', () => {
    const s = { flags: { a: true }, items: {}, quests: {}, seeds: { woods: 1 }, realm: { id: 'home', spawn: null } };
    expect(chainDiff(s, structuredClone(s))).toEqual([]);
    expect(chainDiff(s, { ...structuredClone(s), seeds: { woods: 2 } })).toEqual(['seeds: end {"woods":1} ≠ start {"woods":2}']);
  });
});

describe('the runner\'s checks', () => {
  const sandbox = loadSpec('sandbox');
  test('specProblems: unknown verbs and expect keys, missing fields and a missing start fixture', () => {
    expect(specProblems(sandbox, 'sandbox')).toEqual([]);
    const bad = { id: 'x', start: 'saves/nope.json', realm: 'home', steps: [{ do: 'dance' }, { do: 'talk' }, { do: 'wait' }, { do: 'give' }], expect: { flgas: {} } };
    expect(specProblems(bad, 'x')).toEqual([
      'x: start fixture tests/fixtures/saves/nope.json does not exist',
      'x: steps[0]: unknown verb dance',
      'x: steps[1] (talk) needs npc',
      'x: steps[2] (wait) needs s ≥ 0',
      'x: unknown expect key flgas',
    ]);
    expect(Object.keys(NOT_YET)).toEqual(['give', 'tool', 'sail']);
  });
  test('compareExpect: a matching end state passes', () => {
    const got = { flags: { 'debug:sandboxVisited': true, 'clock.day': 0 }, realm: { id: 'home', spawn: 'tree' }, seeds: { woods: 0 }, items: {}, quests: {}, lanterns: 0 };
    expect(compareExpect(sandbox.expect, got)).toEqual([]);
  });
  test('compareExpect: a planted wrong expect fails with one readable line per mismatch', () => {
    const got = { flags: { 'debug:sandboxVisited': true }, realm: { id: 'home', spawn: 'tree' }, seeds: { woods: 0 }, items: { chart: 0 }, quests: { 'mq-act1': 1 }, lanterns: 0 };
    const wrong = { flags: { 'debug:sandboxVisited': false, ch8: true }, realm: { id: 'sandbox' }, items: { chart: 1 }, quests: { 'mq-act1': 'done' }, seeds: { woods: 2 }, collect: { log: ['duskwick:1'] }, lanterns: 1 };
    expect(compareExpect(wrong, got)).toEqual([
      'expect.flags["debug:sandboxVisited"]: want false, got true',
      'expect.flags["ch8"]: want true, got undefined',
      'expect.realm["id"]: want "sandbox", got "home"',
      'expect.items["chart"]: want 1, got 0',
      'expect.quests["mq-act1"]: want "done", got 1',
      'expect.seeds["woods"]: want 2, got 0',
      'expect.collect: the save has no collect (undefined)',
      'expect.collect["log"]: want ["duskwick:1"], got undefined',
      'expect.lanterns: want 1, got 0',
    ]);
  });
  test('same: deep equality on JSON data, key order ignored', () => {
    expect(same({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 })).toBe(true);
    expect(same({ a: 1 }, { a: 1, b: undefined })).toBe(false);
    expect(same([1, 2], [2, 1])).toBe(false);
    expect(same(undefined, undefined)).toBe(true);
  });
});
