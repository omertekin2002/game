// The chapter chain (S-030; docs/roadmap/bible/systems.md#test-harness): tests/fixtures/chapters/ORDER.json lists every
// chapter in play order; each has a well-formed spec (tests/fixtures/chapters/<id>.json) and a start save fixture that
// loads; GROUPS.json puts each in exactly one CI group; and for consecutive chapters, the first one's committed end save
// (tests/fixtures/chapters/<id>-end.json, written by node tests/chapter.mjs --record) deep-equals the next one's
// start save on flags, items, quests, seeds, collect and realm, so the chapters chain into one game, from New Game on (`story: false`, the
// sandbox and the order runs of S-069, is no part of it and chains to nothing). The runner holds each play to the whole committed end save (saveDiff). Also the runner's `expect` comparison (tests/lib/chapters.mjs), which reads a planted wrong
// expect back as one readable line per mismatch. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CFG, SEED_ORDER } from '../js/data.js';
import { freshState, loadSave } from '../js/save.js';
import {
  CHAIN_FIELDS, GROUPS, NOT_YET, PLAYTHROUGH, PLAY_FIELDS, chainDiff, compareExpect, groupChapters, loadEnd, loadSpec, loadStart, playsOf, readGroups,
  readOrder, same, saveDiff, shardOf, specProblems, storyOrder,
} from './lib/chapters.mjs';

const order = readOrder(), groups = readGroups();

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
    expect(groupChapters('act1', groups, order)).toEqual(['sandbox', 'act1-orders', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7']);
    expect(groupChapters('act2a', groups, order)).toEqual(['ch8']);
    for (const g of GROUPS.slice(2)) expect(groupChapters(g, groups, order)).toEqual([]);
  });
  test('a group runs its chapters in ORDER sequence; an unknown group or an id ORDER lacks throws', () => {
    expect(groupChapters('act1', { ...groups, act1: ['b', 'a'] }, ['a', 'b'])).toEqual(['a', 'b']);
    expect(() => groupChapters('act9', groups, order)).toThrow('unknown chapter group act9');
    expect(() => groupChapters('act1', { ...groups, act1: ['nope'] }, order)).toThrow('ORDER.json lacks: nope');
  });
  test('ci.yml plays every chapter of every group that has any, each once', () => {
    const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
    const played = [...ci.matchAll(/tests\/chapter\.mjs --group (\w+)(?: --shard (\d+\/\d+))?/g)].flatMap(([, g, k]) => shardOf(groupChapters(g, groups, order), k));
    expect(played.sort()).toEqual(order.slice().sort());
    expect([shardOf(['a', 'b', 'c'], '1/2'), shardOf(['a', 'b', 'c'], '2/2'), shardOf(['a', 'b'])]).toEqual([['a', 'c'], ['b'], ['a', 'b']]);
    for (const bad of ['0/2', '3/2', '2', 'x']) expect(() => shardOf(['a'], bad)).toThrow('bad shard');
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
  // (the sandbox and the order runs are no chapters of the story: nothing follows from them)
  const story = storyOrder(order), pairs = story.slice(1).map((b, i) => [story[i], b]);
  test('it runs from New Game to chapter 7, and leaves out only the sandbox and the order runs', () => {
    expect(story.slice(0, 7)).toEqual(['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7']);
    expect(order.filter((id) => !story.includes(id))).toEqual(['sandbox', 'act1-orders']);
    expect(loadSpec('ch1').new).toBe(true);
    expect(loadStart(loadSpec('ch1'))).toEqual(JSON.parse(JSON.stringify(freshState(CFG.seed))));
  });
  for (const [a, b] of pairs) {
    test(`${a} → ${b}: ${a}'s end save equals ${b}'s start on ${CHAIN_FIELDS.join(', ')}`, () => {
      const end = loadEnd(a), spec = loadSpec(b), start = loadStart(spec);
      expect(end).not.toBe(null);
      expect(chainDiff(end, start)).toEqual([]);
      expect(start).toEqual({ ...end, ...spec.startWith });   // the whole save, but for what the spec says is its own (chapter 6: the hour)
    });
  }
  test('chapter 7 starts from what I.6 leaves: the bloom\'s flags, Act I\'s scenes and instalments, the scene\'s flags and hour, the quest at its first step', () => {
    const start = loadStart(loadSpec('ch7')), bloomed = JSON.parse(readFileSync(new URL('./fixtures/saves/act1-bloomed.json', import.meta.url), 'utf8'));
    const heard = [1, 2, 3].flatMap((n) => ['inst:' + n, 'seen:home.shellby.inst' + n]), given = SEED_ORDER.map((id) => 'scene:handover-' + id);
    const flags = { ...bloomed.flags, ...Object.fromEntries([...heard, ...given, 'bloomDusk', 'nellHome', 'wennaAwake', 'scene:i6-wenna-wakes'].map((k) => [k, true])) };
    expect(start).toMatchObject({ seeds: bloomed.seeds, bosses: bloomed.bosses, ending: true, introDone: true, realm: { id: 'home', spawn: null }, items: {}, dungeons: {} });
    expect([start.flags, start.quests, Math.floor(start.tod * 48) / 2]).toEqual([flags, { 'act-sledding': 0, 'mq-ch7': 0 }, 19.5]);
  });
  test('a fixture that is broken fails, the field named: one flag too many in chapter 3\'s start, and a value of each other field', () => {
    const end = loadEnd('ch2'), start = loadStart(loadSpec('ch3')), broken = (f, v) => chainDiff(end, { ...start, [f]: { ...start[f], ...v } });
    const lines = broken('flags', { jettyOpen: true });
    expect(lines.length).toBe(1);
    expect(lines[0]).toStartWith('flags: end {');
    expect(lines[0].split('≠')[1]).toContain('"jettyOpen":true');
    expect([['items', { lantern: 1 }], ['quests', { 'mq-ch7': 0 }], ['seeds', { woods: 1 }], ['collect', { log: ['x'] }], ['realm', { id: 'nook' }]].map(([f, v]) => broken(f, v).map((l) => l.split(':')[0]))).toEqual([['items'], ['quests'], ['seeds'], ['collect'], ['realm']]);
  });
  test('chainDiff names each field that differs', () => {
    const s = { flags: { a: true }, items: {}, quests: {}, seeds: { woods: 1 }, realm: { id: 'home', spawn: null } };
    expect(chainDiff(s, structuredClone(s))).toEqual([]);
    expect(chainDiff(s, { ...structuredClone(s), seeds: { woods: 2 } })).toEqual(['seeds: end {"woods":1} ≠ start {"woods":2}']);
  });
  test('saveDiff, the runner\'s own check, holds a play to the whole save: only the place, the look and the clocks may differ', () => {
    const end = loadEnd('ch2'), moved = { ...end, px: 1, pz: 2, facing: 3, pitch: 0.1, playTime: 99, tod: 0.9 };
    expect(saveDiff(moved, end, PLAY_FIELDS)).toEqual([]);
    expect(saveDiff(moved, end).map((l) => l.split(':')[0]).sort()).toEqual(PLAY_FIELDS.slice().sort());   // (New Game is held to those too)
    // every other field of a save, changed or gone, and one the committed save has not got
    const held = Object.keys(freshState(CFG.seed)).filter((f) => !PLAY_FIELDS.includes(f)), { bestiary, ...less } = end;
    for (const f of held) expect(saveDiff({ ...end, [f]: 'x' }, end, PLAY_FIELDS).map((l) => l.split(':')[0])).toEqual([f]);
    expect(saveDiff({ ...end, coins: 50 }, end, PLAY_FIELDS)).toEqual(['coins: played 50 ≠ committed 0']);
    expect(saveDiff(less, end, PLAY_FIELDS)).toEqual(['bestiary: played undefined ≠ committed {"woods":1}']);
    expect(saveDiff({ ...end, owed: 40 }, end, PLAY_FIELDS)).toEqual(['owed: played 40 ≠ committed undefined']);
  });
});

describe('Act I in any order (S-069)', () => {
  const beaten = (play) => play.steps.filter((s) => s.do === 'killBoss').map((s) => s.key);
  test('chapters 2-4 and the two order runs: each Catcher is once the first, once the second and once the third', () => {
    const canon = ['ch2', 'ch3', 'ch4'].flatMap((id) => beaten(loadSpec(id))), runs = playsOf(loadSpec('act1-orders'));
    expect(canon).toEqual(['woods', 'peaks', 'shores']);
    expect(runs.map((r) => [r.id, beaten(r)])).toEqual([['act1-orders-peaks-shores-woods', ['peaks', 'shores', 'woods']], ['act1-orders-shores-woods-peaks', ['shores', 'woods', 'peaks']]]);
    for (const n of [0, 1, 2]) expect([canon, ...runs.map(beaten)].map((o) => o[n]).sort()).toEqual(SEED_ORDER.slice().sort());
  });
  test('each order run begins where chapter 2 does and asks for the same after its n-th Starseed: calm n, instalment n, n boughs, music layer n, and the card at the end', () => {
    const BOUGH = { woods: 'north', peaks: 'east', shores: 'south' }, spec = loadSpec('act1-orders');
    expect(spec.start).toBe(loadSpec('ch2').start);
    for (const r of playsOf(spec)) {
      const order = beaten(r), of = (verb) => r.steps.filter((s) => s.do === verb);
      expect(of('see').map((s) => [s.boughs, s.layer])).toEqual([1, 2, 3].map((n) => [order.slice(0, n).map((id) => BOUGH[id]), n]));
      expect(of('talk').map((s) => [s.npc, s.says])).toEqual([1, 2, 3].map((n) => ['shellby', 'home.npc.shellby.inst.' + n]));
      expect(of('card').map((s) => s.es)).toEqual(['End of Act One · The Sneeze']);
      expect(r.expect.flags).toMatchObject(Object.fromEntries(order.map((id, i) => ['calm:' + id, i + 1])));
    }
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
    expect(Object.keys(NOT_YET)).toEqual(['give', 'tool']);
  });
  test('specProblems: a talk\'s boxes, a card, what is seen, and runs in place of steps (S-069)', () => {
    const start = 'saves/sandbox-start.json', steps = [{ do: 'talk', npc: 'shellby', boxes: 0 }, { do: 'card' }, { do: 'see' }, { do: 'see', windows: { duskwick: 1 } }];
    expect(specProblems({ id: 'x', start, realm: 'home', steps, expect: {} }, 'x')).toEqual([
      'x: steps[0] (talk): boxes must be a whole number > 0',
      'x: steps[1] (card) needs es',
      'x: steps[2] (see) needs boughs, layer or windows',
      'x: steps[3] (see): windows needs an object and an hour',
    ]);
    const run = { id: 'a', steps: [{ do: 'wait', s: 1 }], expect: {} };
    expect(specProblems({ id: 'x', start, realm: 'home', runs: [run, { ...run, id: 'b' }] }, 'x')).toEqual([]);
    expect(specProblems({ id: 'x', start, realm: 'home', steps: [], runs: [run, { id: 'a', steps: [{ do: 'dance' }] }] }, 'x')).toEqual([
      'x: runs have their own steps and expect',
      'x: runs[1] needs an id of its own',
      'x/a: steps[0]: unknown verb dance',
      'x/a: expect must be an object',
    ]);
    expect(specProblems({ id: 'x', start, realm: 'home', runs: [] }, 'x')).toEqual(['x: runs must be a list of plays']);
    expect(playsOf({ id: 'x', start, realm: 'home', runs: [run] })).toEqual([{ id: 'x-a', start, realm: 'home', steps: run.steps, expect: {} }]);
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
