// The scene runner (js/scenes.js, S-034; docs/roadmap/bible/systems.md#scenes): step order, go: true, 'next' numbering,
// skip, replay and the calm gate. The runtime (js/cutscenes.js SceneMixin) is covered in-page by the story suite. Run
// with `bun test`.
import { describe, expect, test } from 'bun:test';
import { CFG, SEED_ORDER } from '../js/data.js';
import { freshState } from '../js/save.js';
import { apply } from '../js/cond.js';
import { PERSIST_EVENTS, SceneRun, addScenes, allScenes, blocks, canStart, firstLineAt, getScene, removeScenes, stepEffects, stepKind } from '../js/scenes.js';

const save = (flags = {}) => ({ ...freshState(CFG.seed), flags: { ...flags } });
const scene = (steps, o = {}) => ({ id: 't.scene', realm: 'home', title: 'Test', start: 'call', when: null, cast: {}, skippable: true, replay: true, steps, after: [], ...o });
/** every step in order (next() until null) → the steps */
const drain = (run) => { const out = []; for (let s; (s = run.next());) out.push(s); return out; };
/** what the runtime runs at once from where the run stands: every step up to and including the first that blocks */
const untilBlock = (run) => { const out = []; for (let s; (s = run.next());) { out.push(s); if (blocks(s)) break; } return out; };
/** the effects a watched run applies on S: each flag step's as it comes, then `after` (not in replay) */
function watch(def, S, o = {}) {
  const run = new SceneRun(def, o);
  for (let s; (s = run.next());) apply(S, run.effects(s, S));
  if (!run.replay) apply(S, def.after);
  return S;
}
const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));

describe('SceneRun', () => {
  test('hands out the steps in order, then null and done', () => {
    const steps = [{ shot: 'wide', at: 'pip', dur: 0.6 }, { say: 'hoot', t: 'a' }, { wait: 1 }, { flag: 'x' }, { emit: 'toast', t: 'b' }, { fade: 'in', dur: 0.2 }, { pose: 'hoot', anim: 'wave' }];
    const run = new SceneRun(scene(steps));
    expect(run.peek()).toBe(steps[0]);
    expect(drain(run)).toEqual(steps);
    expect(run.next()).toBeNull();
    expect(run.done).toBe(true);
    expect(steps.map(stepKind)).toEqual(['shot', 'say', 'wait', 'flag', 'emit', 'fade', 'pose']);
    expect(new SceneRun(scene(steps), { at: 5 }).rest()).toEqual(steps.slice(5));
  });
  test('go: true never blocks; a flag or an emit never does; a line, a wait, a timed shot or fade and a walk do', () => {
    const run = new SceneRun(scene([{ shot: 'wide', at: 'pip', dur: 0.6, go: true }, { flag: 'a' }, { emit: 'sfx.bossSit' }, { wait: 1 }, { say: 'x', t: 'y' }]));
    expect(untilBlock(run).map(stepKind)).toEqual(['shot', 'flag', 'emit', 'wait']);
    expect(untilBlock(run).map(stepKind)).toEqual(['say']);
    expect([{ say: 'x', t: 'y', go: true }, { wait: 2, go: true }, { pose: 'x', move: 'pip', go: true }, { shot: 'pov', dur: 0.4, go: true }].map(blocks)).toEqual([false, false, false, false]);
    expect([{ say: 'x', t: 'y' }, { wait: 2 }, { pose: 'x', move: 'pip' }, { shot: 'pov', dur: 0.4 }, { fade: 'out', dur: 0.4 }].map(blocks)).toEqual([true, true, true, true, true]);
    expect([{ wait: 0 }, { shot: 'two', at: 'pip', dur: 0 }, { shot: 'hold', dur: 2 }, { fade: 'in', dur: 0 }, { pose: 'x', anim: 'wave' }, { flag: 'a' }, { emit: 'face' }].map(blocks)).toEqual([false, false, false, false, false, false, false]);
  });
});

describe('stepEffects', () => {
  test('a name, a { name: value } and true; nothing for other steps or in replay', () => {
    const S = save();
    expect(stepEffects({ flag: 'nellHome' }, S)).toEqual(['set:nellHome']);
    expect(stepEffects({ flag: { starCount: 2, bloom: true } }, S)).toEqual(['set:starCount=2', 'set:bloom']);
    expect(stepEffects({ say: 'x', t: 'y' }, S)).toEqual([]);
    expect(stepEffects({ flag: 'nellHome' }, S, { replay: true })).toEqual([]);
  });
  test("'next' counts the keys already set with the same prefix up to the last ':' (story decision 2)", () => {
    expect(stepEffects({ flag: { 'calm:woods': 'next' } }, save())).toEqual(['set:calm:woods=1']);
    expect(stepEffects({ flag: { 'calm:woods': 'next' } }, save({ 'calm:peaks': 1, 'handover:peaks': true }))).toEqual(['set:calm:woods=2']);
    expect(stepEffects({ flag: { 'calm:woods': 'next' } }, save({ 'calm:peaks': 1, 'calm:shores': 2 }))).toEqual(['set:calm:woods=3']);
    expect(stepEffects({ flag: { 'mem:hoot:2': 'next' } }, save({ 'mem:hoot:1': true, 'mem:clover:1': true }))).toEqual(['set:mem:hoot:2=2']);
  });
  test("'next' numbers all six orders of the three handovers 1, 2, 3", () => {
    expect(perms(SEED_ORDER).length).toBe(6);
    for (const order of perms(SEED_ORDER)) {
      const S = save();
      for (const id of order) watch(getScene('handover-' + id), S);
      expect({ order, calm: SEED_ORDER.map((id) => S.flags['calm:' + id]) }).toEqual({ order, calm: SEED_ORDER.map((id) => order.indexOf(id) + 1) });
      expect(SEED_ORDER.every((id) => S.flags['handover:' + id] === true)).toBe(true);
    }
  });
});

describe('skip', () => {
  const def = scene([{ flag: 'a' }, { say: 'x', t: 'y' }, { flag: { 'calm:woods': 'next' } }, { emit: 'item', id: 'seed:woods' }, { flag: { 'calm:peaks': 'next' } }], { after: ['set:handover:woods'] });
  test('skipRest returns the unrun flag steps\' effects in order, then after; every step counts as run', () => {
    const run = new SceneRun(def), S = save();
    apply(S, run.effects(run.next(), S));   // the first flag ran
    run.next();                             // the line is showing
    expect(run.rest().map(stepKind)).toEqual(['flag', 'emit', 'flag']);
    expect(run.skipRest(S)).toEqual(['set:calm:woods=1', 'set:calm:peaks=2', 'set:handover:woods']);
    expect(run.done).toBe(true);
    expect(run.next()).toBeNull();
    expect(run.skipRest(S)).toEqual(['set:handover:woods']);
  });
  test('skipping at any point leaves the save of the watched scene', () => {
    const watched = watch(def, save({ 'calm:shores': 1 }));
    for (let k = 0; k <= def.steps.length; k++) {
      const S = save({ 'calm:shores': 1 }), run = new SceneRun(def);
      for (let i = 0; i < k; i++) apply(S, run.effects(run.next(), S));
      apply(S, run.skipRest(S));
      expect({ k, flags: S.flags }).toEqual({ k, flags: watched.flags });
    }
  });
});

describe('replay', () => {
  test('drops flag effects, after and every emit that changes the save (persist: true, the item-get, a quest step, an open)', () => {
    const steps = [{ flag: 'a' }, { emit: 'item', id: 'seed:woods' }, { emit: 'quest', id: 'q', step: 1 }, { emit: 'spawn', actor: 'm', persist: true }, { emit: 'spawn', actor: 'n' }, { say: 'x', t: 'y' }, { emit: 'open', id: 'door1' }];
    const def = scene(steps, { after: ['set:handover:woods'] });
    expect(PERSIST_EVENTS).toEqual(['item', 'quest', 'open']);
    const run = new SceneRun(def, { replay: true });
    expect(run.replay).toBe(true);
    expect(run.steps).toEqual([steps[0], steps[4], steps[5]]);
    expect(run.effects(steps[0], save())).toEqual([]);
    expect(run.skipRest(save())).toEqual([]);
    const S = save({ 'calm:peaks': 1 }), before = structuredClone(S);
    watch(getScene('handover-woods'), S, { replay: true });
    expect(S).toEqual(before);
  });
});

describe('canStart', () => {
  test('never while ctx.calm is false; once it is true, when its when holds', () => {
    const def = getScene('handover-woods'), S = save();
    S.bosses = { woods: true };
    expect(canStart(def, S, { calm: false })).toBe(false);
    expect(canStart(def, S, {})).toBe(false);
    expect(canStart(def, S, { calm: true })).toBe(true);
    S.flags['handover:woods'] = true;
    expect(canStart(def, S, { calm: true })).toBe(false);
    expect(canStart(scene([{ wait: 1 }], { when: ['calm'] }), save(), { calm: true })).toBe(true);
    expect(canStart(scene([{ wait: 1 }], { when: ['calm'] }), save(), { calm: false })).toBe(false);
  });
});

describe('the registry and the handovers', () => {
  test('addScenes, getScene, allScenes, removeScenes; a duplicate id throws', () => {
    const n = allScenes().length;
    expect(addScenes([scene([{ wait: 1 }], { id: 't.reg' })])).toBe(1);
    expect(getScene('t.reg').id).toBe('t.reg');
    expect(allScenes().length).toBe(n + 1);
    expect(() => addScenes([scene([], { id: 't.reg' })])).toThrow('duplicate scene id t.reg');
    expect(() => addScenes([{ id: 'x' }])).toThrow('a steps array');
    expect(removeScenes('t.reg', 'nope')).toBe(1);
    expect(getScene('t.reg')).toBeNull();
  });
  test('the three handovers: their shape, and a Talk resumes them at the two shot before the first line', () => {
    const titles = { woods: 'Grumble Kept It Warm', shores: 'A Light to Come Home By', peaks: 'Keep It Warm' };
    for (const id of SEED_ORDER) {
      const def = getScene('handover-' + id);
      expect({ id, title: def.title, start: def.start, when: def.when, after: def.after, skippable: def.skippable, replay: def.replay })
        .toEqual({ id, title: titles[id], start: 'event:BOSS_DEFEATED', when: ['boss:' + id, '!flag:handover:' + id], after: ['set:handover:' + id], skippable: true, replay: true });
      const at = firstLineAt(def);
      expect(def.steps[at]).toMatchObject({ shot: 'two', at: 'boss:' + id });
      expect(stepKind(def.steps[at + 1])).toBe('say');
      expect(def.steps.at(-1)).toEqual({ emit: 'item', id: 'seed:' + id });
    }
    expect(firstLineAt(scene([{ wait: 1 }]))).toBe(0);
    expect(firstLineAt(scene([{ wait: 1 }, { say: 'x', t: 'y' }]))).toBe(1);
  });
});
