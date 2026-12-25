// js/quests.js (S-036): the registry, the adapters (Act I and the two errands) on every save fixture, data quests
// (start, advance, reward once, never back, no fail), the quest: atoms through stepOf, and the objective line's order;
// the journal's Quests sections, done steps and the track flag (S-037a).
import { afterEach, describe, expect, test } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';
import { CFG } from '../js/data.js';
import { freshState, loadSave } from '../js/save.js';
import { QUEST_IDS } from '../js/content/registry.js';
import { apply, test as cond } from '../js/cond.js';
import { askHint } from '../js/hints.js';
import { t } from '../js/text/index.js';
import {
  JOURNAL_SECTIONS, KINDS, N_RANGE, QUESTS, TRACK_FLAG, active, addQuests, advance, byN, doneSteps, hudObjective, journalQuests, objective, quest, questMarker,
  removeQuests, reopen, setTracked, start, stepNow, stepOf, stepText, targetPos, tracked,
} from '../js/quests.js';

const FIXTURES = new URL('./fixtures/saves/', import.meta.url);
const fixture = (name) => loadSave(JSON.parse(readFileSync(new URL(name + '.json', FIXTURES), 'utf8')), CFG.seed);
const save = (patch = {}) => ({ ...freshState(CFG.seed), ...patch });
const ids = (list) => list.map((q) => q.id);
const shells = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => ['shell' + (i + 1), true]));
const lanterns = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => ['lantern' + (i + 1), true]));

/** act1-bloomed with I.6 behind it (S-066): no main quest is active (chapter 7 not started), so the tracked one shows */
const awake = () => { const S = fixture('act1-bloomed'); S.flags.wennaAwake = true; return S; };

const planted = [];
const plant = (...qs) => { addQuests(qs); planted.push(...qs.map((q) => q.id)); };
afterEach(() => { removeQuests(planted.splice(0)); });
const step = (id, p = {}) => ({ id, text: 'qt.mq-act1.talk', done: null, hint: ['ht.mq-act1.talk.n', 'ht.mq-act1.talk.a'], ...p });

describe('the registry', () => {
  test('kinds and number ranges are systems.md#quests', () => {
    expect(KINDS).toEqual(['main', 'side', 'activity', 'errand']);
    expect(N_RANGE).toEqual({ main: [1, 99], side: [101, 153], activity: [201, 212], errand: [301, 302] });
    expect(TRACK_FLAG).toBe('track');
  });
  test('the home table: Act I and the two errands, each an adapter, then the activities (S-158a), by id and n, in QUEST_IDS', () => {
    expect(Object.keys(QUESTS)).toEqual(['mq-act1', 'mq-ch7', 'errand-clover', 'errand-ribbit', 'act-sledding', 'ss-07', 'mq-ch8']);
    expect(quest('mq-act1')).toMatchObject({ n: 1, kind: 'main', realm: 'home', title: 'qt.mq-act1.title', owner: 'shellby', start: null, adapter: 'act1' });
    expect(quest('mq-act1').steps.map((s) => s.id)).toEqual(['talk', 'seeds', 'bloom', 'dusk']);
    expect(quest('mq-ch7')).toMatchObject({ n: 7, kind: 'main', realm: 'home', start: 'flag:wennaAwake', doneWhen: 'flag:ch7', adapter: null });
    expect(quest('errand-clover')).toMatchObject({ n: 301, kind: 'errand', owner: 'clover', adapter: 'errand:clover' });
    expect(quest('errand-ribbit')).toMatchObject({ n: 302, kind: 'errand', owner: 'ribbit', adapter: 'errand:ribbit' });
    expect([byN(1), byN(7), byN(301), byN(302)].map((q) => q.id)).toEqual(['mq-act1', 'mq-ch7', 'errand-clover', 'errand-ribbit']);
    expect(byN(9)).toBe(null);
    expect(quest('nope')).toBe(null);
    expect(quest('act-sledding')).toMatchObject({ n: 206, kind: 'activity', owner: 'frostbun', start: 'ending', adapter: null, reward: [], set: [] });
    for (const q of Object.values(QUESTS)) expect(QUEST_IDS.get(q.id)).toEqual({ steps: q.steps.length, adapter: !['activity', 'side'].includes(q.kind) && !['mq-ch7', 'mq-ch8'].includes(q.id) });
  });
  test('a bad entry, a duplicate id or a duplicate n throws', () => {
    expect(() => addQuests([{ id: 'Bad Id', kind: 'main', n: 40, steps: [step('a')] }])).toThrow('bad entry');
    expect(() => addQuests([{ id: 'mq-x', kind: 'chore', n: 40, steps: [step('a')] }])).toThrow('unknown kind');
    expect(() => addQuests([{ id: 'mq-act1', kind: 'main', n: 40, steps: [step('a')] }])).toThrow('duplicate id');
    expect(() => addQuests([{ id: 'mq-x', kind: 'main', n: 1, steps: [step('a')] }])).toThrow('reuses n 1');
    expect(() => addQuests([{ id: 'mq-x', kind: 'main', n: 40, steps: [] }])).toThrow('needs steps');
    expect(quest('mq-x')).toBe(null);
  });
});

describe('the adapters on every save fixture', () => {
  // the fixture → mq-act1's step, and the active quests
  const ACT1 = {
    'act1-fresh': 1, 'act1-1seed': 1, 'act1-2seed': 1, 'v7-act1': 1,
    'sandbox-start': 1,                 // S-030: the sandbox chapter's start, a copy of act1-fresh
    'act1-3carried': 1,                 // two placed, one still carried: seeds stays active until all three are placed
    'act1-bloomed': 3, 'v6-bloomed': 3,   // S-066: the Tree at dusk, until Wenna wakes
    'ch1-start': 0, 'ch2-start': 1, 'ch3-start': 1, 'ch4-start': 1, 'ch5-start': 1, 'ch6-start': 3,   // S-069: each the end of the chapter before it
    'ch7-start': 'done',                  // S-068a: I.6 is over
    'ch8-start': 'done',                  // S-091: chapter 7 is over
    'v8-ch7': 'done',                   // S-071: the end of chapter 7, with quests of its own in the save
  };
  // what is stored: the quests that are no adapters (Sledding starts with the bloom)
  const STORED = { 'ch6-start': { 'act-sledding': 0 }, 'ch7-start': { 'act-sledding': 0, 'mq-ch7': 0 }, 'ch8-start': { 'act-sledding': 0, 'mq-ch7': 'done', 'mq-ch8': 0 }, 'v8-ch7': { 'act-sledding': 0, 'mq-ch7': 'done' } };
  test('every fixture is listed', () => {
    expect(readdirSync(FIXTURES).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort()).toEqual(Object.keys(ACT1).sort());
  });
  test('every fixture: mq-act1 is at its step, active unless done, and no adapter writes S.quests', () => {
    for (const [name, want] of Object.entries(ACT1)) {
      const S = fixture(name), quests = JSON.parse(readFileSync(new URL(name + '.json', FIXTURES), 'utf8')).quests ?? {};
      expect([name, Object.keys(quests).filter((id) => QUESTS[id]?.adapter)]).toEqual([name, []]);
      expect({ name, step: stepOf(S, 'mq-act1'), active: ids(active(S)).includes('mq-act1'), quests: S.quests })
        .toEqual({ name, step: want, active: want !== 'done', quests: STORED[name] || {} });
    }
  });
  test('a new game: mq-act1 at talk until the intro is done; bloom once all three are placed', () => {
    expect(stepOf(save(), 'mq-act1')).toBe(0);
    expect(stepOf(save({ introDone: true }), 'mq-act1')).toBe(1);
    expect(stepOf(save({ introDone: true, seeds: { woods: 2, peaks: 2, shores: 2 } }), 'mq-act1')).toBe(2);
  });
  test('the errands: not started at 0, then each step, then done (the v6 fixture has both done)', () => {
    const S = awake();
    expect([stepOf(S, 'errand-clover'), stepOf(S, 'errand-ribbit')]).toEqual([undefined, undefined]);
    expect(ids(active(S))).toEqual([]);
    S.errands = { clover: 1, ribbit: 1 };
    S.shells = { ...shells(2), ...lanterns(1) };
    expect([stepOf(S, 'errand-clover'), stepOf(S, 'errand-ribbit')]).toEqual([0, 0]);
    expect(ids(active(S))).toEqual(['errand-clover', 'errand-ribbit']);
    S.shells = { ...shells(5), ...lanterns(4) };
    expect([stepOf(S, 'errand-clover'), stepOf(S, 'errand-ribbit')]).toEqual([1, 1]);
    S.errands = { clover: 2, ribbit: 1 };
    expect([stepOf(S, 'errand-clover'), stepOf(S, 'errand-ribbit')]).toEqual(['done', 1]);
    expect(ids(active(S))).toEqual(['errand-ribbit']);
    const v6 = fixture('v6-bloomed');
    expect([stepOf(v6, 'errand-clover'), stepOf(v6, 'errand-ribbit')]).toEqual(['done', 'done']);
  });
  test('the order of active(): main first, then errands by n', () => {
    const S = fixture('act1-2seed');
    S.errands = { ribbit: 1, clover: 1 };
    expect(ids(active(S))).toEqual(['mq-act1', 'errand-clover', 'errand-ribbit']);
  });
  test('quest: atoms read the derived step (cond.js through stepOf)', () => {
    const S = fixture('act1-2seed');
    expect(['quest:mq-act1>=1', 'quest:mq-act1.active', '!quest:mq-act1>=2', '!quest:mq-act1=done', '!quest:errand-clover.active'].every((a) => cond(S, a))).toBe(true);
    const B = fixture('v6-bloomed');
    expect(['quest:mq-act1.active', 'quest:mq-act1>=3', '!quest:mq-act1=done'].every((a) => cond(B, a))).toBe(true);
    B.flags.wennaAwake = true;
    expect(['quest:mq-act1=done', 'quest:mq-act1>=3', 'quest:errand-clover=done', '!quest:errand-ribbit.active'].every((a) => cond(B, a))).toBe(true);
  });
});

describe('data quests', () => {
  const REWARD = { id: 'ss-50', n: 150, kind: 'side', title: 'qt.mq-act1.title', start: 'introDone', reward: ['gems:+7'], set: ['set:test:done'] };
  test('start: only when its start holds and it is not started; an adapter never starts', () => {
    plant({ ...REWARD, steps: [step('a', { done: 'flag:test:a' })] });
    const S = save();
    expect(start(S, 'ss-50')).toBe(false);
    S.introDone = true;
    expect(start(S, 'ss-50')).toBe(true);
    expect(S.quests['ss-50']).toBe(0);
    expect(start(S, 'ss-50')).toBe(false);
    expect(start(S, 'mq-act1')).toBe(false);
    expect(start(S, 'nope')).toBe(false);
    expect(S.quests).toEqual({ 'ss-50': 0 });
  });
  test('advance: several steps on one event when they all hold; the reward once; never back; no fail', () => {
    plant({ ...REWARD, steps: [step('a', { done: 'flag:test:a', on: 'TALK_END' }), step('b', { done: 'flag:test:b' }), step('c', { done: 'flag:test:c', on: 'TALK_END' })] });
    const S = save({ introDone: true, coins: 10 });
    expect(advance(S, { type: 'TALK_END' })).toEqual([]);   // not started
    start(S, 'ss-50');
    expect(advance(S, { type: 'TALK_END' })).toEqual([]);   // step a's done does not hold: nothing moves, nothing fails
    expect(S.quests['ss-50']).toBe(0);
    apply(S, ['set:test:a', 'set:test:b', 'set:test:c']);
    expect(advance(S, { type: 'KILL' })).toEqual([]);       // a's `on` is TALK_END
    const r = advance(S, { type: 'TALK_END' });
    expect(r).toEqual([{ type: 'QUEST', id: 'ss-50', step: 'done', done: true, effects: [{ ev: 'gems', n: 7 }, { ev: 'flag', key: 'test:done', value: true }] }]);
    expect(S.quests['ss-50']).toBe('done');
    expect(S.coins).toBe(17);
    expect(advance(S, { type: 'TALK_END' })).toEqual([]);   // done stays done: the reward is applied once
    expect(S.coins).toBe(17);
    expect(cond(S, 'quest:ss-50=done')).toBe(true);
  });
  test('advance stops at a step whose `on` is another event, and goes on with it later', () => {
    plant({ ...REWARD, steps: [step('a', { done: 'flag:test:a' }), step('b', { done: 'flag:test:b', on: 'CHEST_OPEN' }), step('c', { done: 'flag:test:c' })] });
    const S = save({ introDone: true });
    start(S, 'ss-50');
    apply(S, ['set:test:a', 'set:test:b']);
    expect(advance(S, { type: 'TALK_END' })).toEqual([{ type: 'QUEST', id: 'ss-50', step: 1, done: false, effects: [] }]);
    expect(advance(S, { type: 'CHEST_OPEN' })).toEqual([{ type: 'QUEST', id: 'ss-50', step: 2, done: false, effects: [] }]);
    expect(cond(S, 'quest:ss-50>=2')).toBe(true);
    // a condition that later reads false never moves it back
    delete S.flags['test:a'];
    expect(advance(S, { type: 'TALK_END' })).toEqual([]);
    expect(stepOf(S, 'ss-50')).toBe(2);
    expect(S.coins).toBe(0);
  });
  test('adapters are never advanced and never written', () => {
    const S = fixture('act1-2seed');
    expect(advance(S, { type: 'TALK_END' })).toEqual([]);
    expect(S.quests).toEqual({});
  });
  test('stepOf ignores a malformed saved step', () => {
    plant({ ...REWARD, steps: [step('a')] });
    expect(stepOf(save({ quests: { 'ss-50': -1 } }), 'ss-50')).toBe(undefined);
    expect(stepOf(save({ quests: { 'ss-50': 'later' } }), 'ss-50')).toBe(undefined);
    expect(stepOf(save({ quests: { 'ss-50': 2 } }), 'ss-50')).toBe(2);
  });
});

describe('a finished quest a later version gave more steps (S-066)', () => {
  const Q = { id: 'mq-grow', n: 41, kind: 'main', title: 'qt.mq-act1.title', start: null, doneWhen: 'flag:test:whole', set: ['set:test:whole'] };
  const two = [step('a', { done: 'flag:test:a' }), step('b', { done: 'flag:test:b' }), step('c', { done: 'flag:test:c' })];
  test('it goes on at its first step not done, on load and on every advance; its reward and set come at the real end', () => {
    plant({ ...Q, steps: two });
    const S = save({ quests: { 'mq-grow': 'done' }, flags: { 'test:a': true } });
    expect(reopen(S)).toEqual(['mq-grow']);
    expect(S.quests['mq-grow']).toBe(1);
    expect(reopen(S)).toEqual([]);
    S.quests['mq-grow'] = 'done';
    expect(advance(S, { type: 'KILL' })).toEqual([]);
    expect(S.quests['mq-grow']).toBe(1);
    // and moves on in the same advance when that step is done by now
    S.quests['mq-grow'] = 'done'; S.flags['test:b'] = true;
    expect(advance(S, { type: 'KILL' })).toEqual([]);
    expect(S.quests['mq-grow']).toBe(2);
    S.flags['test:c'] = true;
    expect(advance(S, { type: 'KILL' })).toEqual([{ type: 'QUEST', id: 'mq-grow', step: 'done', done: true, effects: [{ ev: 'flag', key: 'test:whole', value: true }] }]);
    expect(reopen(S)).toEqual([]);
  });
  test('done stays done: with every step done, with its doneWhen true, or without one; an adapter and a quest not finished are left alone', () => {
    plant({ ...Q, steps: two }, { ...Q, id: 'mq-plain', n: 42, doneWhen: null, set: [], steps: two });
    const all = { 'test:a': true, 'test:b': true, 'test:c': true };
    for (const [quests, flags] of [[{ 'mq-grow': 'done' }, all], [{ 'mq-grow': 'done' }, { 'test:whole': true }], [{ 'mq-plain': 'done' }, {}], [{ 'mq-grow': 0 }, {}], [{}, {}]]) {
      const S = save({ quests: { ...quests }, flags: { ...flags } });
      expect(reopen(S)).toEqual([]);
      expect(S.quests).toEqual(quests);
    }
  });
  test('chapter 7: into the Nook, then on; a save that finished it when it had fewer steps goes on at the first it has not done', () => {
    const S = awake(), steps = quest('mq-ch7').steps, order = ['nook', 'lantern', 'rollo', 'wenna', 'nell', 'jetty'];   // (steps/M09-M12.md R1, as far as they are built)
    expect(steps.map((s) => s.id)).toEqual(order.filter((id) => steps.some((s) => s.id === id)));
    start(S, 'mq-ch7');
    expect(advance(S, { type: 'REALM' })).toEqual([]);
    S.visited = { 'nook:n1': true };
    expect(advance(S, { type: 'REALM' })).toEqual([{ type: 'QUEST', id: 'mq-ch7', step: 1, done: false, effects: [] }]);
    S.quests['mq-ch7'] = 'done';                                            // S-066's save, done in the Nook
    expect(S.flags.ch7).toBeUndefined();
    expect(reopen(S)).toEqual(['mq-ch7']);
    expect(S.quests['mq-ch7']).toBe(1);
  });
});

describe('what is to be done before a step (S-091b)', () => {
  const HINT = (k) => ['ht.mq-ch8.' + k + '.n', 'ht.mq-ch8.' + k + '.a'];
  const before = [{ id: 'one', until: 'flag:test:one', text: 'qt.mq-ch8.arrive', obj: 'qt.mq-ch8.arrive.obj', short: 'qt.mq-ch8.arrive.short', target: [1, 2], hint: HINT('arrive'), minutes: 5 },
    { id: 'two', until: 'flag:test:two', text: 'qt.ch8.lamps', obj: 'qt.ch8.lamps.obj', short: 'qt.ch8.lamps.short', vars: ['stiltLamps'], hint: HINT('door'), minutes: 5 }];
  const Q = { id: 'mq-set', n: 43, kind: 'main', realm: 'home', title: 'qt.mq-act1.title', start: null, steps: [
    step('meet', { obj: 'qt.mq-ch8.report.obj', short: 'qt.mq-ch8.report.short', target: [7, 8], done: 'flag:test:met', hint: HINT('report'), before }), step('after', { obj: 'qt.mq-ch8.stair.obj', done: 'flag:test:after' })] };
  const shown = (S) => { const o = hudObjective(S, 'home', {}), h = [1, 2].map((level) => askHint(S, { questId: 'mq-set', level }).id); return [o.text, o.short, o.x, o.z, ...h]; };
  test('two entries show in their order, wherever the step is shown, then its own text; one without a target points where the step does', () => {
    plant(Q);
    const S = awake(); S.quests = { 'mq-set': 0 }; S.flags['cc.lamps'] = 3;
    expect(shown(S)).toEqual(['Sail to Duskwick', 'Duskwick', 1, 2, ...HINT('arrive')]);
    expect(stepNow(S, QUESTS['mq-set'].steps[0]).id).toBe('one');
    S.flags['test:one'] = true;
    expect(shown(S)).toEqual(['Relight the stilt lamps (3/8)', 'Stilt lamp', 7, 8, ...HINT('door')]);
    // in whatever order they are done: the first that is not
    delete S.flags['test:one']; S.flags['test:two'] = true;
    expect(shown(S)[0]).toBe('Sail to Duskwick');
    S.flags['test:one'] = true;
    expect(shown(S)).toEqual(['Tell Granny Wick what you saw', 'Granny Wick', 7, 8, ...HINT('report')]);
    expect(stepNow(S, QUESTS['mq-set'].steps[0])).toBe(QUESTS['mq-set'].steps[0]);
  });
  test('the step\'s own `done` alone ends it, and no saved number moves: a save already past it never sees them', () => {
    plant(Q);
    const S = awake(), T = awake(); S.quests = { 'mq-set': 0 }; S.flags['test:met'] = true; T.quests = { 'mq-set': 1 };
    expect(advance(S, { type: 'TALK_END' }).map((r) => r.step)).toEqual([1]);
    expect(hudObjective(S, 'home', {}).text).toBe('Climb the Tower\'s outside stair');
    expect(hudObjective(T, 'home', {}).text).toBe('Climb the Tower\'s outside stair');
    expect(doneSteps(QUESTS['mq-set'], 1, 3).map((s) => s.id)).toEqual(['meet']);
    expect(QUEST_IDS.get('mq-set')).toEqual({ steps: 2, adapter: false });
  });
});

describe('the objective line', () => {
  test('Act I fixtures: the HUD keeps its own rules (legacy); after the bloom the Tree at dusk, then chapter 7; nothing left and nothing tracked: null', () => {
    for (const name of ['act1-fresh', 'act1-1seed', 'act1-2seed', 'act1-3carried', 'v7-act1']) {
      expect(objective(fixture(name), 'home')).toEqual({ legacy: true, id: 'mq-act1', step: stepOf(fixture(name), 'mq-act1') });
      expect(hudObjective(fixture(name), 'home')).toBe('legacy');
    }
    expect(objective(save(), 'home')).toMatchObject({ legacy: true, step: 0 });
    const W = { pedestal: { x: 0, z: 7.3 }, rootDoor: { x: -0.2, z: -8 } };
    const S = fixture('act1-bloomed');
    expect(hudObjective(S, 'home', { W })).toEqual({ id: 'quest-mq-act1', quest: 'mq-act1', text: 'Visit the Great Tree at dusk', short: 'Great Tree', x: 0, z: 7.3 });
    expect(hudObjective(S, 'sandbox', { W })).toBe(null);
    // S-066: a bloom at dusk or at night has that evening to itself (bloomDusk not come: js/story-home.js); until the next day the step says tomorrow
    const says = (hour, bloomDusk) => { const q = { ...S, tod: hour / 24, flags: { ...S.flags, ...(bloomDusk ? { bloomDusk } : {}) } }; return [hudObjective(q, 'home', { W }).text, t(stepText(q, quest('mq-act1').steps[3], 'text'))]; };
    const at = ['Visit the Great Tree at dusk', 'Visit the Great Tree at dusk.'], wait = ['Visit the Tree tomorrow at dusk', 'Visit the Great Tree tomorrow at dusk.'];
    expect([12, 17.39, 5, 7.2].map((h) => says(h))).toEqual([at, at, at, at]);
    expect([17.4, 19, 23, 4.5].map((h) => says(h))).toEqual([wait, wait, wait, wait]);
    expect([17.4, 23].map((h) => says(h, true))).toEqual([at, at]);
    S.flags.wennaAwake = true;
    expect(objective(S, 'home')).toBe(null);
    expect(hudObjective(S, 'home')).toBe(null);
    expect(start(S, 'mq-ch7')).toBe(true);
    expect(hudObjective(S, 'home', { W })).toEqual({ id: 'quest-mq-ch7', quest: 'mq-ch7', text: 'Go through the root door', short: 'Under the Roots', x: -0.2, z: -8 });
  });
  test('track 301 after the bloom with two shells found: "Rainbow shells · 2 of 5", no compass target', () => {
    const S = awake();
    S.flags[TRACK_FLAG] = 301;
    expect(hudObjective(S, 'home')).toBe(null);          // tracked but not started
    S.errands = { clover: 1 };
    S.shells = shells(2);
    const o = hudObjective(S, 'home');
    expect(o).toEqual({ id: 'quest-errand-clover', quest: 'errand-clover', text: 'Rainbow shells · 2 of 5', short: 'Shells' });
    expect(questMarker(o)).toBe(null);
    S.shells = shells(5);
    expect(hudObjective(S, 'home')).toMatchObject({ text: 'Bring the shells to Clover', short: 'Clover' });
    S.errands = { clover: 2 };
    expect(hudObjective(S, 'home')).toBe(null);          // done: today's rules again
  });
  test('track 302: the parade counts lit lanterns', () => {
    const S = awake();
    S.flags[TRACK_FLAG] = 302;
    S.errands = { ribbit: 1 };
    S.shells = lanterns(3);
    expect(hudObjective(S, 'home')).toMatchObject({ text: 'Parade lanterns · 3 of 4', short: 'Lanterns' });
    S.shells = lanterns(4);
    expect(hudObjective(S, 'home')).toMatchObject({ text: 'Tell Mayor Ribbit', short: 'Ribbit' });
  });
  test('the active main quest comes before the tracked one; Act I before the bloom outranks a tracked errand', () => {
    const S = fixture('act1-2seed');
    S.flags[TRACK_FLAG] = 301;
    S.errands = { clover: 1 };
    expect(hudObjective(S, 'home')).toBe('legacy');
  });
  test('a data main quest: its target in this realm (or reachable) answers first, with a marker; elsewhere the tracked one', () => {
    plant({ id: 'mq-test', n: 40, kind: 'main', realm: 'home', title: 'qt.mq-act1.title', start: 'ending', steps: [
      step('meet', { obj: 'qt.errand-clover.return.obj', short: 'qt.errand-clover.return.short', target: { npc: 'clover' } }),
    ] });
    const S = awake();
    S.flags[TRACK_FLAG] = 301;
    S.errands = { clover: 1 };
    S.shells = shells(2);
    expect(hudObjective(S, 'home').id).toBe('quest-errand-clover');   // not started yet
    expect(start(S, 'mq-test')).toBe(true);
    const npcs = [{ id: 'clover', pos: { x: 12, y: 0, z: -40 } }];
    const o = hudObjective(S, 'home', { npcs });
    expect(o).toEqual({ id: 'quest-mq-test', quest: 'mq-test', text: 'Bring the shells to Clover', short: 'Clover', x: 12, z: -40 });
    expect(questMarker(o)).toEqual({ id: 'quest-mq-test', kind: 'quest', icon: 'icon_waypoint', x: 12, z: -40, name: 'Clover' });
    expect(hudObjective(S, 'home', {})).toMatchObject({ id: 'quest-mq-test' });   // no live NPC: the text, no marker
    expect(hudObjective(S, 'home', {}).x).toBe(undefined);
    // in another realm the home quest gives way to the tracked one, unless home can be reached from there
    expect(hudObjective(S, 'duskwick', { npcs }).id).toBe('quest-errand-clover');
    expect(hudObjective(S, 'duskwick', { npcs, reachable: (r) => r === 'home' }).id).toBe('quest-mq-test');
  });
  test('targetPos: an npc, a spawn, a literal, and nothing for a realm or a missing one', () => {
    const ctx = { npcs: [{ id: 'clover', pos: { x: 1, z: 2 } }], W: { spawns: { jetty: { x: 5, y: 1, z: 6 } } } };
    expect(targetPos({ npc: 'clover' }, ctx)).toEqual({ x: 1, z: 2 });
    expect(targetPos({ npc: 'nell' }, ctx)).toBe(null);
    expect(targetPos({ spawn: 'jetty' }, ctx)).toEqual({ x: 5, z: 6 });
    expect(targetPos({ spawn: 'jetty' }, {})).toBe(null);
    expect(targetPos({ anchor: 'rootDoor' }, { W: { rootDoor: { id: 'rootDoor', x: 7, y: 2, z: -8 } } })).toEqual({ x: 7, z: -8 });
    expect(targetPos({ anchor: 'rootDoor' }, ctx)).toBe(null);
    expect(targetPos([3, -4], ctx)).toEqual({ x: 3, z: -4 });
    expect(targetPos({ realm: 'duskwick' }, ctx)).toBe(null);
    expect(targetPos(null, ctx)).toBe(null);
  });
  test('questMarker: only for a quest objective with a position', () => {
    expect(questMarker({ id: 'arena-woods', x: 1, z: 2, text: 'x' })).toBe(null);
    expect(questMarker({ id: 'quest-a', x: NaN, z: 2, text: 'x' })).toBe(null);
    expect(questMarker({ id: 'quest-a', x: 1, z: 2, text: 'Go', short: '' })).toEqual({ id: 'quest-a', kind: 'quest', icon: 'icon_waypoint', x: 1, z: 2, name: 'Go' });
    expect(questMarker(null)).toBe(null);
  });
});

describe('the journal (S-037a)', () => {
  const rows = (sec) => sec.map((r) => [r.quest.id, r.step]);
  test('sections: Act I in Main on every Act I fixture, started errands in Side, finished quests in Done', () => {
    expect(JOURNAL_SECTIONS).toEqual(['main', 'side', 'activities', 'done']);
    expect(rows(journalQuests(save()).main)).toEqual([['mq-act1', 0]]);          // a new game, before Shellby's talk
    expect(rows(journalQuests(fixture('act1-fresh')).main)).toEqual([['mq-act1', 1]]);
    expect(rows(journalQuests(fixture('act1-2seed')).main)).toEqual([['mq-act1', 1]]);
    expect(rows(journalQuests(fixture('act1-3carried')).main)).toEqual([['mq-act1', 1]]);
    expect(rows(journalQuests({ ...fixture('act1-3carried'), seeds: { woods: 2, peaks: 2, shores: 2 } }).main)).toEqual([['mq-act1', 2]]);
    expect(rows(journalQuests(fixture('act1-bloomed')).main)).toEqual([['mq-act1', 3]]);
    const B = journalQuests(awake());
    expect([B.main, B.side, B.activities]).toEqual([[], [], []]);
    expect(rows(B.done)).toEqual([['mq-act1', 'done']]);
    const S = fixture('act1-2seed');
    S.errands = { ribbit: 1, clover: 2 };
    S.shells = shells(5);
    const J = journalQuests(S);
    expect(rows(J.side)).toEqual([['errand-ribbit', 0]]);
    expect(rows(J.done)).toEqual([['errand-clover', 'done']]);
    expect(rows(journalQuests(fixture('v6-bloomed')).done)).toEqual([['errand-clover', 'done'], ['errand-ribbit', 'done']]);
  });
  test('a side quest and an activity land in their own sections', () => {
    plant({ id: 'ss-51', n: 151, kind: 'side', start: null, steps: [step('a')] }, { id: 'ac-1', n: 201, kind: 'activity', start: null, steps: [step('a')] });
    const S = save();
    start(S, 'ss-51'); start(S, 'ac-1');
    const J = journalQuests(S);
    expect(rows(J.side)).toEqual([['ss-51', 0]]);
    expect(rows(J.activities)).toEqual([['ac-1', 0]]);
  });
  test('doneSteps: the last k steps behind the current one, all of them for a done quest', () => {
    const q = quest('mq-act1');
    expect(doneSteps(q, 0)).toEqual([]);
    expect(doneSteps(q, 2).map((s) => s.id)).toEqual(['talk', 'seeds']);
    expect(doneSteps(q, 'done').map((s) => s.id)).toEqual(['seeds', 'bloom', 'dusk']);
    expect(doneSteps(q, 'done', 9).map((s) => s.id)).toEqual(['talk', 'seeds', 'bloom', 'dusk']);
    expect(doneSteps(q, 'done', 2).map((s) => s.id)).toEqual(['bloom', 'dusk']);
    expect(doneSteps(null, 1)).toEqual([]);
  });
  test('tracked / setTracked: the track flag, 0 clears it, and the objective line follows it', () => {
    const S = awake();
    S.errands = { clover: 1 };
    expect(tracked(S)).toBe(0);
    expect(setTracked(S, 301)).toBe(301);
    expect(tracked(S)).toBe(301);
    expect(hudObjective(S, 'home')).toMatchObject({ id: 'quest-errand-clover', text: 'Rainbow shells · 0 of 5' });
    expect(setTracked(S, 0)).toBe(0);
    expect(hudObjective(S, 'home')).toBe(null);
    expect(setTracked(S, -3)).toBe(0);
    expect(setTracked({}, 302)).toBe(302);
  });
});
