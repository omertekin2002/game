// Chapter 8 "Duskwick" (S-091; docs/roadmap/bible/story.md#ch8): what Granny Wick says against the bible's words, what watching, skipping and quitting her scene leave in
// the save, the five quest steps in whatever order Pip does them, the way to them by sea, her report, and what the story says while no other isle is there. The
// staging is the in-page suite `duskwick`; the chapter played through is tests/chapter.mjs ch8. Run with `bun test`.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CFG } from '../js/data.js';
import { apply, test as cond } from '../js/cond.js';
import { chartView } from '../js/chart.js';
import { afterTalk, pick, talkLines } from '../js/dialogue.js';
import { count, item, itemText } from '../js/items.js';
import { matchFlag } from '../js/content/flags.js';
import { SceneRun, canStart, getScene, keptOnSkip, whole } from '../js/scenes.js';
import { QUESTS, advance, hudObjective, questMarker, reopen, start, stepOf } from '../js/quests.js';
import { chapterDue, doneToast } from '../js/quests-mod.js';
import { portalState } from '../js/portals.js';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { wayTo } from '../js/realms/route.js';
import { freshState, loadSave } from '../js/save.js';
import { allText, t } from '../js/text/index.js';

// js/hud/nav.js loads js/core.js, which needs a window (as tests/chapter7.test.js does it)
const NAMES = ['window', 'location'];
let before = [], objective;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  ({ objective } = await import('../js/hud/nav.js'));
});
afterAll(() => { for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } });

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
/** a save as chapter 7 leaves it, with chapter 8 at `step` and Wickhaven's stilt lamps lit (what comes before that is tests/lamp-round.test.js's) */
const ch8 = (step = 0, flags = {}, more = {}) => ({ ...freshState(CFG.seed), introDone: true, ending: true, seeds: { woods: 2, peaks: 2, shores: 2 }, flags: { wennaAwake: true, nellHome: true, lanternGot: true, 'seen:home.nell.lantern': true, jettyOpen: true, ch7: true, 'cc.lampRound': true, 'cc.lamps': 8, ...flags }, items: { lantern: 1 }, quests: { 'mq-ch7': 'done', 'mq-ch8': step }, ...more });
const flat = (s) => s.replace(/\*/g, '').replace(/\s+/g, ' ');
const story = flat(read('docs/roadmap/bible/story.md')), chapter = story.slice(story.indexOf('<a id="ch8">'), story.indexOf('<a id="ch9-11">'));
const GRANNY = getScene('ch8-granny'), THIEF = getScene('ch8-thief'), Q = QUESTS['mq-ch8'];
const D = generateRealm('duskwick'), H = generateRealm('home', { seed: CFG.seed });

describe('Granny Wick\'s scene', () => {
  test('her five lines are the bible\'s, word for word; so is what the chart\'s item-get says', () => {
    const said = GRANNY.steps.filter((s) => s.say);
    expect(said.map((s) => s.say)).toEqual(['wick', 'wick', 'wick', 'wick', 'wick']);
    for (const s of said) expect([t(s.t), chapter.includes(t(s.t))]).toEqual([t(s.t), true]);
    expect(chapter).toContain(t('item.get.chart.1'));
  });
  test('it stands in for a Talk with her at the step `meet`, once, whatever is about; the critters outside the town keep nobody waiting', () => {
    const on = (S, o = {}) => canStart(GRANNY, S, { calm: true, realm: 'duskwick', ...o });
    expect([GRANNY.start, GRANNY.realm, whole(GRANNY), GRANNY.skippable, GRANNY.replay]).toEqual(['talk:wick', 'duskwick', true, true, true]);
    expect([on(ch8(0)), on(ch8(1)), on(ch8(1, { towerKnocked: true })), on(ch8(2)), on(ch8(1, { 'scene:ch8-granny': true })), on(ch8(1, { 'cc.lampRound': false }))]).toEqual([false, true, true, true, false, false]);
  });
  test('Pip stands 2.2 m before her on the deck, on the side she looks to', () => {
    const [, x, z] = /^xyz:(-?[\d.]+),[\d.]+,(-?[\d.]+)$/.exec(GRANNY.steps.find((s) => s.who === 'pip').at).map(Number), w = D.npcSpots.wick, d = Math.hypot(x - w.x, z - w.z);
    expect(d).toBeCloseTo(2.2, 1);
    expect(Math.abs(Math.atan2(Math.sin(Math.atan2(x - w.x, z - w.z) - w.rot), Math.cos(Math.atan2(x - w.x, z - w.z) - w.rot)))).toBeLessThan(0.1);
    expect([D.walkable(x, z), +D.ground(x, z).toFixed(2), +D.ground(w.x, w.z).toFixed(2)]).toEqual([true, 1.6, 1.6]);
    expect(GRANNY.steps.find((s) => s.who === 'wick').at).toBe(`xyz:${w.x},1.6,${w.z}`);
  });
  test('watched to the end or skipped at any step, the save is the same: one chart, the first page of the Book, found and read from then on', () => {
    const run = (cut) => {   // as the runtime does it (js/cutscenes.js): the steps before `cut`, then the skip, then `after`
      const S = ch8(1), r = new SceneRun(GRANNY), give = (s) => { if (s.emit === 'item') apply(S, 'give:' + s.id); };
      for (let i = 0; i < cut; i++) give(r.next());
      r.rest().filter(keptOnSkip).forEach(give);
      apply(S, GRANNY.after);
      return { items: S.items, log: S.collect.log, flags: S.flags };
    };
    const n = GRANNY.steps.length, end = run(n);
    expect([end.items, end.log, end.flags['met:wick']]).toEqual([{ lantern: 1, chart: 1, 'log:1': 1 }, { 'duskwick:1': true }, true]);
    for (let i = 0; i <= n; i++) expect([i, run(i)]).toEqual([i, end]);
  });
  test('the chart: a key item with its own picture, and the World tab is the painted one from then on, the three isles in the fog', () => {
    expect(item('chart')).toMatchObject({ kind: 'key', stack: 1, beat: true, icon: 'icons_items:chart' });
    expect([t(itemText(ch8(), 'chart', 'name')), t(itemText(ch8(), 'chart', 'desc'))]).toEqual(['Lamplighter\'s Chart', 'The Lamplighters\' chart of the Wide Blue. Open the map\'s World tab with {map}.']);
    const S = ch8('done', { ch8: true }), nodes = () => Object.fromEntries(chartView(S, REALMS).nodes.map((n) => [n.id, n.state]));
    expect([chartView(S, REALMS).mode, nodes()]).toEqual(['sketch', { home: 'home', duskwick: 'open' }]);
    apply(S, GRANNY.after);
    const isle = (id) => (REALMS[id] && !REALMS[id].hidden ? 'open' : 'fog');
    expect([chartView(S, REALMS).mode, nodes()]).toEqual(['chart', { home: 'home', duskwick: 'open', pinewhistle: isle('pinewhistle'), archwater: isle('archwater'), threemills: isle('threemills') }]);
    expect(count(S, 'chart')).toBe(1);
  });
});

describe('the quest', () => {
  test('its row: number 8, by itself as chapter 7 ends, five steps, and the flag ch8', () => {
    expect(Q).toMatchObject({ n: 8, kind: 'main', realm: 'duskwick', owner: 'wick', start: 'flag:ch7', reward: [], set: ['set:ch8'] });
    expect([t(Q.title), Q.steps.map((s) => s.id)]).toEqual(['Duskwick', ['arrive', 'meet', 'door', 'stair', 'report']]);
    const S = ch8(); S.quests = { 'mq-ch7': 'done' };
    expect([start({ ...S, flags: {} }, 'mq-ch8'), start(S, 'mq-ch8'), start(S, 'mq-ch8'), S.quests['mq-ch8']]).toEqual([false, true, false, 0]);
    expect([chapterDue(S).id, chapterDue(ch8(0, { 'seen:banner.mq-ch8': true })), doneToast(Q)]).toEqual(['mq-ch8', null, '✿ Duskwick']);
    expect([matchFlag('ch8').key, reopen(ch8('done'))]).toEqual(['ch8', []]);
  });
  test('its words are the bible\'s and the step\'s, nudges and answers too; the answer to her door is R14\'s and the stair\'s R40\'s', () => {
    const spec = flat(read('docs/roadmap/steps/M09-M12.md')), table = spec.slice(spec.indexOf('Quest `mq-ch8`'), spec.indexOf('Scene `ch8-granny` (start')), raw = (id) => allText()[id] ?? '';
    for (const s of Q.steps) for (const id of [s.text, ...s.hint]) expect([id, raw(id).length > 5, chapter.includes(raw(id)), table.includes(raw(id))]).toEqual([id, true, true, true]);
    expect([t('ht.mq-ch8.meet.a'), t('ht.mq-ch8.stair.a')]).toEqual(['Granny Wick lives in the Long House at the south-west corner of Wick Square. She stands at its door by day.', 'Follow the wooden stair that zig-zags up the Tower\'s west side.']);
  });
  test('the answer to "Sail to Duskwick" sends Pip to what opens the chart at any hour: the mooring post, not Nell, who has gone home by evening', () => {
    expect(allText()['ht.mq-ch8.arrive.a']).toMatch(/\{interact\} at the mooring post/);
    expect(allText()['ht.mq-ch8.arrive.a']).not.toMatch(/Nell/);
    expect(H.jetty.portal).toMatchObject({ how: 'sail', verb: 'Sail' });
    expect(portalState(H.jetty.portal, ch8(0))).toBe('open');
  });
  /** what each deed sets, and the event it comes with */
  const DEEDS = { sail: ['REALM', (S) => { S.travel['chart:duskwick'] = true; }], granny: ['SCENE_END', (S) => { apply(S, GRANNY.after); S.flags['scene:ch8-granny'] = true; }],
    knock: ['TALK_END', (S) => apply(S, 'set:towerKnocked')], thief: ['SCENE_END', (S) => { apply(S, THIEF.after); S.flags['scene:ch8-thief'] = true; }],
    report: ['TALK_END', (S) => afterTalk(pick('wick', S, { realm: 'duskwick', hour: 12 }), S)] };
  const play = (...order) => { const S = ch8(), at = []; for (const k of order) { const [type, fn] = DEEDS[k]; fn(S); advance(S, { type }); at.push(stepOf(S, 'mq-ch8')); } return [S, at]; };
  test('in its order: a step a deed, and ch8 at the end', () => {
    const [S, at] = play('sail', 'granny', 'knock', 'thief', 'report');
    expect([at, S.flags.ch8, S.flags['seen:cc.wick.report']]).toEqual([[1, 2, 3, 4, 'done'], true, true]);
  });
  test('the Tower first: knocking and the glimpse count, and what he has done already is not asked for again', () => {
    expect(play('sail', 'knock', 'thief', 'granny', 'report')[1]).toEqual([1, 1, 1, 4, 'done']);
    expect(play('sail', 'knock', 'granny', 'thief', 'report')[1]).toEqual([1, 1, 3, 4, 'done']);
    // a word with her before he has seen it is no report
    const [S] = play('sail', 'granny', 'knock');
    expect(pick('wick', S, { realm: 'duskwick', hour: 12 }).main.id).not.toBe('cc.wick.report');
  });
  test('the line and the compass: the jetty while he is on the other isle, then her, the Tower\'s door, the top of the fourth flight, and her again', () => {
    const wick = { id: 'wick', pos: { x: -34, z: 99.5 } };
    const at = (W, S) => { const o = hudObjective(S, W.realm, { W, npcs: W === D ? [wick] : [], way: (r) => wayTo(W, S, r, { x: 0, z: 0 }) }); return [o.text, o.short, o.x, o.z, !!o.way]; };
    const door = D.interact.find((i) => i.set && i.set.includes('set:towerKnocked'));
    const up = hudObjective(ch8(3), 'duskwick', { W: D, npcs: [] });
    expect([up.y, questMarker(up).y]).toEqual([D.sites.towerF4.y, D.sites.towerF4.y]);   // (up there: at the stair's foot he is not a metre away; the metres on the screen: js/debug/tests/duskwick-ch8.js)
    const jetty = H.portals.find((p) => p.id === 'home:jetty') || H.jetty.portal, bollard = D.portals.find((p) => p.how === 'sail');
    const W = { ...H, realm: 'home', portals: [...H.portals.filter((p) => p !== jetty), jetty] };
    expect(at(W, ch8(0))).toEqual(['Sail to Duskwick', 'Duskwick', jetty.x, jetty.z, true]);
    expect(at(W, ch8(4))).toEqual(['Tell Granny Wick what you saw', 'Granny Wick', jetty.x, jetty.z, true]);
    expect([1, 2, 3, 4].map((i) => at(D, ch8(i)))).toEqual([['Find out why the town is sleepy', 'The Long House', -34, 99.5, false], ['Visit the Lamplighters\' Tower', 'The Tower', door.x, door.z, false],
      ['Climb the Tower\'s outside stair', 'The stair', D.sites.towerF4.x, D.sites.towerF4.z, false], ['Tell Granny Wick what you saw', 'Granny Wick', -34, 99.5, false]]);
    expect(wayTo(D, ch8(1), 'home')).toEqual({ x: bollard.x, z: bollard.z });
  });
});

test('her report: the bible\'s two boxes, once, over everything else; then her line of the chapter', () => {
  const S = ch8(4, { 'met:wick': true, 'scene:ch8-granny': true, towerKnocked: true, thiefSeen: true }), at = { realm: 'duskwick', hour: 12 }, p = pick('wick', S, at);
  expect(p.main).toMatchObject({ id: 'cc.wick.report', priority: 100, once: true });
  const said = talkLines('wick', S, at);
  expect(said).toHaveLength(2);
  for (const l of said) expect([l, chapter.includes(l)]).toEqual([l, true]);
  afterTalk(p, S); advance(S, { type: 'TALK_END' });
  expect([S.flags.ch8, talkLines('wick', S, at)]).toEqual([true, ['Sit down, dear, sit. Mind the moth on the chair; that\'s Flick\'s cousin.']]);
});

test('the village on the beat: seven new lines, the bible\'s, until the first beacon', () => {
  const table = story.slice(story.indexOf('<a id="act-II-reactions">'), story.indexOf('<a id="act-III">'));
  const S = ch8('done', { ch8: true }, { errands: { ribbit: 2, clover: 2 } }), top = (id, s = S) => pick(id, s, { realm: 'home', hour: 12 }).main.id;
  for (const id of ['shellby', 'ribbit', 'miso', 'clover', 'hoot', 'digby', 'nell']) {
    expect([id, top(id), table.includes(t(`home.npc.${id}.ch8`))]).toEqual([id, `home.${id}.ch8`, true]);
    expect(top(id, { ...S, flags: { ...S.flags, 'beat:beacon1': true } })).not.toBe(`home.${id}.ch8`);
  }
});

test('after the chapter the line waits for an isle, and "Relight a beacon" leads to the jetty once there is one', () => {
  const W = { ...H, realm: 'home', portals: [{ id: 'home:jetty', how: 'sail', to: null, needs: 'flag:jettyOpen', x: -12, z: 152 }] }, S = ch8('done', { ch8: true }, { items: { chart: 1 } }), was = REALMS.threemills;
  const there = ['pinewhistle', 'archwater', 'threemills'].filter((id) => REALMS[id] && !REALMS[id].hidden);
  if (!there.length) expect([objective(W, S, { x: 0, z: 0 }), objective(D, S, { x: 0, z: 0 })]).toEqual([null, null]);   // (js/ui.js says "To be continued")
  REALMS.threemills = { id: 'threemills', name: 'Threemills', kind: 'overworld', hidden: false, parent: null };
  try {
    const line = { id: 'quest-beacons', text: 'Relight a beacon', short: 'The jetty', way: true };
    expect(objective(W, S, { x: 0, z: 0 })).toEqual({ ...line, x: -12, z: 152 });
    expect(objective(D, S, { x: 0, z: 0 })).toEqual({ ...line, x: -6, z: 140 });
    expect(objective(W, ch8('done', { ch8: true, 'beacon:pinewhistle': 1, 'beacon:archwater': 2, 'beacon:threemills': 3 }), { x: 0, z: 0 })).toBeNull();
  } finally { if (was) REALMS.threemills = was; else delete REALMS.threemills; }
});

test('an older save that had finished chapter 7 goes on with chapter 8', () => {
  const S = loadSave(JSON.parse(read('tests/fixtures/saves/v8-ch7.json')), CFG.seed);
  expect([S.flags.ch7, start(S, 'mq-ch8'), cond(S, 'quest:mq-ch8>=0')]).toEqual([true, true, true]);
});
