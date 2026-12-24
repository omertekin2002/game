// I.6 "Wenna Wakes" (S-066; docs/roadmap/bible/story.md#I.6): the first dusk (js/story-home.js), the scene script against the bible's block and
// the runner's rules, and what watching, skipping and quitting leave in the save. The staging is the in-page suite `wenna`. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CFG } from '../js/data.js';
import { apply, test as cond } from '../js/cond.js';
import { loadSave } from '../js/save.js';
import { handoverScene } from '../js/boss/rules.js';
import { PERSIST_EVENTS, SceneRun, staged, canStart, getScene, isSceneEvent, keptOnSkip, sceneHour, stepKind, whole } from '../js/scenes.js';
import { SKY_HOME } from '../js/sky-home.js';
import { bloomDuskDue } from '../js/story-home.js';
import '../js/quests.js';   // the quest: conditions read a step through it
import { t } from '../js/text/index.js';

const bloomed = (flags = {}) => {
  const S = loadSave(JSON.parse(readFileSync(new URL('./fixtures/saves/act1-bloomed.json', import.meta.url), 'utf8')), CFG.seed);
  Object.assign(S.flags, flags);
  return S;
};
const I6 = getScene('i6-wenna-wakes');

describe('bloomDuskDue: the first dusk after the bloom', () => {
  test('at dusk and at night, never by day or at dawn', () => {
    const S = bloomed(), due = (h) => bloomDuskDue(S, h);
    expect([17.4, 18.5, 19.79, 19.8, 22, 0, 3, 4.59].map(due)).toEqual(Array(8).fill(true));
    expect([4.6, 6, 7.2, 9.6, 12, 17.39].map(due)).toEqual(Array(6).fill(false));
  });
  test('only for a bloomed save, once', () => {
    expect(bloomDuskDue(null, 22)).toBe(false);
    expect(bloomDuskDue({ ...bloomed(), ending: false }, 22)).toBe(false);
    expect(bloomDuskDue(bloomed({ bloomDusk: true }), 22)).toBe(false);
  });
});

describe('the scene script', () => {
  test('its steps, lines and texts are the bible\'s block, word for word', () => {
    const md = readFileSync(new URL('../docs/roadmap/bible/story.md', import.meta.url), 'utf8');
    const from = md.indexOf('steps: [', md.indexOf('**Scene `i6-wenna-wakes`**')), block = md.slice(from + 7, md.indexOf('\n],\nafter:', from) + 2);
    const steps = new Function('return ' + block)();
    expect(steps.length).toBeGreaterThan(50);
    expect(I6.steps).toEqual(steps.map(({ text, ...s }) => s));
    const texts = steps.filter((s) => s.text);
    expect(texts.length).toBe(9);   // eight lines and the toast
    for (const s of texts) expect([s.t, t(s.t)]).toEqual([s.t, s.text]);
    expect(steps.filter((s) => s.say).map((s) => s.t)).toEqual(Array.from({ length: 8 }, (_, i) => `home.scene.i6.0${i + 1}`));
  });
  test('its frame: it starts by itself at dusk or at night in the village, can be skipped and watched again', () => {
    const { steps, ...def } = I6;
    expect(def).toEqual({ id: 'i6-wenna-wakes', realm: 'home', title: 'Wenna Wakes', start: 'auto', when: ['flag:bloomDusk', '!flag:wennaAwake', 'tod:dusk|night', 'in:home.village', 'calm'],
      hour: 19.5, cast: { wenna: 'w:greatTree.face', shellby: 'npc:shellby' }, skippable: true, replay: true, endFace: 'w:rootDoor', after: ['set:wennaAwake', 'quest:mq-ch7.start'] });
    const S = bloomed({ bloomDusk: true }), at = (o) => canStart(I6, S, { realm: 'home', region: 'village', hour: 18.5, calm: true, ...o });
    expect(at()).toBe(true);
    expect([at({ hour: 12 }), at({ region: 'shores' }), at({ realm: 'nook' }), at({ calm: false })]).toEqual([false, false, false, false]);
    expect(canStart(I6, bloomed(), { realm: 'home', region: 'village', hour: 18.5, calm: true })).toBe(false);
    expect(canStart(I6, bloomed({ bloomDusk: true, wennaAwake: true }), { realm: 'home', region: 'village', hour: 18.5, calm: true })).toBe(false);
  });
  test('every event it names is one the runtime knows; the isles go dark in the order Threemills, Pinewhistle, Archwater, Duskwick, each before the next', () => {
    const emits = I6.steps.filter((s) => stepKind(s) === 'emit');
    expect(emits.filter((s) => !isSceneEvent(s.emit))).toEqual([]);
    const outs = I6.steps.map((s, i) => [s, i]).filter(([s]) => s.emit === 'sky.windowsOut');
    expect(outs.map(([s]) => s.isle)).toEqual(['threemills', 'pinewhistle', 'archwater', 'duskwick']);
    expect(outs.every(([s]) => SKY_HOME.cards.some((c) => c.land === s.isle))).toBe(true);
    // at least 0.8 s of blocking steps between one isle's lights and the next's (js/cutscenes.js FLY.out)
    for (let k = 1; k < outs.length; k++) expect(I6.steps.slice(outs[k - 1][1], outs[k][1]).reduce((n, s) => n + (s.go ? 0 : s.dur || s.wait || 0), 0)).toBeGreaterThanOrEqual(0.8);
    expect(I6.steps.filter((s) => s.emit === 'sky.streak').map((s) => [s.from, s.to, !!s.bright])).toEqual([['sky:isle_d', 'sky:skyIsle', false], ['sky:isle_a', 'sky:skyIsle', false], ['sky:isle_b', 'sky:skyIsle', false], ['sky:isle_c', 'sky:skyIsle', true]]);
  });
  test('it plays at 19:30 when the clock is earlier, else at the clock\'s own hour', () => {
    expect([4.6, 12, 17.4, 19.4].map((h) => sceneHour(I6, h))).toEqual([19.5, 19.5, 19.5, 19.5]);
    expect([19.5, 22, 0, 4.5].map((h) => sceneHour(I6, h))).toEqual([null, null, null, null]);
    expect(sceneHour(getScene('handover-woods'), 12)).toBeNull();
  });
  test('it is all or nothing and staged at home; a Catcher\'s handover is neither', () => {
    expect([whole(I6), staged(I6)]).toEqual([true, true]);
    for (const id of ['woods', 'peaks', 'shores']) expect([whole(getScene('handover-' + id)), staged(getScene('handover-' + id))]).toEqual([false, false]);
    // Sir Rollo's looks at a door of his hall (a w: anchor), and yet takes Pip where he stands: the HUD stays, and a replay from afar sets up its own view
    const R = handoverScene({ id: 'under_roots:rollo', realm: 'under_roots', handover: { lines: ['a', 'b', 'c'], reward: { open: 'r8:D1' } } });
    expect([R.steps.some((x) => x.at === 'w:dungeon.ents.r8:D1'), whole(R), staged(R)]).toEqual([true, false, false]);
  });
});

describe('what it leaves in the save', () => {
  /** the scene watched for k steps, then skipped → the save */
  const play = (k) => {
    const S = bloomed({ bloomDusk: true }), run = new SceneRun(I6);
    for (let i = 0; i < k; i++) apply(S, run.effects(run.next(), S));
    if (k < I6.steps.length) apply(S, run.skipRest(S)); else apply(S, I6.after);
    apply(S, 'set:scene:' + I6.id);
    return S;
  };
  test('a skip sets nellHome, then after, in that order', () => {
    expect(new SceneRun(I6).skipRest(bloomed())).toEqual(['set:nellHome', 'set:wennaAwake', 'quest:mq-ch7.start']);
    const late = new SceneRun(I6, { at: I6.steps.findIndex((s) => s.flag) + 1 });
    expect(late.skipRest(bloomed({ nellHome: true }))).toEqual(['set:wennaAwake', 'quest:mq-ch7.start']);
  });
  test('watched, or skipped at any step: the same save, with Act I done and chapter 7 begun', () => {
    const watched = play(I6.steps.length);
    expect(watched.flags).toEqual({ ...bloomed().flags, bloomDusk: true, nellHome: true, wennaAwake: true, 'scene:i6-wenna-wakes': true });
    expect(watched.quests).toEqual({ 'mq-ch7': 0 });
    expect(cond(watched, ['quest:mq-act1=done', 'quest:mq-ch7.active'])).toBe(true);
    for (let k = 0; k < I6.steps.length; k++) expect(play(k)).toEqual(watched);
  });
  test('a skip still puts Pip where the scene does; a replay changes nothing', () => {
    expect(I6.steps.filter(keptOnSkip)).toEqual([{ emit: 'warp', who: 'pip', at: 'xyz:0,0,10.5', face: 'w:greatTree.face' }]);
    expect(PERSIST_EVENTS.every((e) => keptOnSkip({ emit: e }))).toBe(true);
    const run = new SceneRun(I6, { replay: true });
    expect([run.skipRest(bloomed()), I6.steps.flatMap((s) => run.effects(s, bloomed()))]).toEqual([[], []]);
  });
});
