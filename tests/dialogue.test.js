// The dialogue picker (js/dialogue.js, S-032b; docs/roadmap/bible/systems.md#dialogue). Run with `bun test`.
import { afterEach, describe, expect, test } from 'bun:test';
import { BOSSES, CFG, NPCS, SECRETS } from '../js/data.js';
import { freshState } from '../js/save.js';
import { addText } from '../js/text/index.js';
import { PRI, VARS, VAR_TOKENS, addDialogue, afterTalk, allDialogue, dayIndex, entriesFor, pick, removeDialogue, seenKey, talkLines } from '../js/dialogue.js';
import { TEXT_VARS } from '../js/text/tokens.js';

const save = (patch = {}) => ({ ...freshState(CFG.seed), ...patch });
const withFlags = (flags, patch = {}) => save({ flags, ...patch });
// the test's own lines (unit tests only; the shipped tables hold the real ones)
addText({
  'ui.test.dlg.a': 'Line A.', 'ui.test.dlg.b': 'Line B.', 'ui.test.dlg.c': 'Line C.', 'ui.test.dlg.pre': 'Before.', 'ui.test.dlg.post': 'After.',
  'ui.test.dlg.left': '{left} to go, {n} home.', 'ui.test.dlg.shells': 'Shells {n} of {total}, {left} left.',
});
const ids = (p) => (p ? { main: p.main.id, pre: p.pre ? p.pre.id : null, post: p.post ? p.post.id : null, lines: p.lines } : null);
// the shipped tables (js/content/dialogue/*.js, registered at import) stay; each test removes only its own entries
const SHIPPED = new Set(allDialogue().map((e) => e.id));
const planted = () => allDialogue().filter((e) => !SHIPPED.has(e.id));
afterEach(() => { removeDialogue(...planted().map((e) => e.id)); });

describe('pick', () => {
  test('the highest priority that holds wins; a tie goes to table order', () => {
    addDialogue([
      { id: 't.idle', npc: 'tnpc', lines: ['ui.test.dlg.a'], priority: PRI.IDLE },
      { id: 't.side', npc: 'tnpc', when: 'flag:wennaAwake', lines: ['ui.test.dlg.b'], priority: PRI.SIDE },
      { id: 't.place1', npc: 'tnpc', lines: ['ui.test.dlg.c'], priority: PRI.PLACE },
      { id: 't.place2', npc: 'tnpc', lines: ['ui.test.dlg.a'], priority: PRI.PLACE },
      { id: 't.other', npc: 'other', lines: ['ui.test.dlg.b'], priority: PRI.SCENE },
    ]);
    expect(ids(pick('tnpc', save()))).toEqual({ main: 't.place1', pre: null, post: null, lines: ['ui.test.dlg.c'] });
    expect(pick('tnpc', withFlags({ wennaAwake: true })).main.id).toBe('t.side');
    expect(entriesFor('tnpc').map((e) => e.id)).toEqual(['t.idle', 't.side', 't.place1', 't.place2']);
    expect(pick('nobody', save())).toBeNull();
  });
  test('null when no main entry holds, even with a prepend or append entry that does', () => {
    addDialogue([
      { id: 't.main', npc: 'tnpc', when: 'ending', lines: ['ui.test.dlg.a'], priority: 20 },
      { id: 't.pre', npc: 'tnpc', lines: ['ui.test.dlg.pre'], prepend: true, priority: 60 },
    ]);
    expect(pick('tnpc', save())).toBeNull();
    expect(ids(pick('tnpc', save({ ending: true })))).toEqual({ main: 't.main', pre: 't.pre', post: null, lines: ['ui.test.dlg.pre', 'ui.test.dlg.a'] });
  });
  test('once: shown, then seen:<id> blocks it; afterTalk sets it', () => {
    addDialogue([
      { id: 't.beat', npc: 'tnpc', when: 'seeds>=1', lines: ['ui.test.dlg.b'], once: true, priority: PRI.COUNT },
      { id: 't.idle', npc: 'tnpc', lines: ['ui.test.dlg.a'], priority: PRI.IDLE },
    ]);
    const S = save({ seeds: { woods: 2, peaks: 0, shores: 0 } });
    const p = pick('tnpc', S);
    expect(p.main.id).toBe('t.beat');
    expect(seenKey(p.main)).toBe('seen:t.beat');
    expect(afterTalk(p, S)).toEqual([{ ev: 'flag', key: 'seen:t.beat', value: true }]);
    expect(S.flags['seen:t.beat']).toBe(true);
    expect(pick('tnpc', S).main.id).toBe('t.idle');
    expect(afterTalk(pick('tnpc', S), S)).toEqual([]);   // nothing to set, nothing changes
  });
  test('a line with its own when is kept only while it holds', () => {
    addDialogue([{ id: 't.lines', npc: 'tnpc', lines: ['ui.test.dlg.a', { t: 'ui.test.dlg.b', when: 'rematch:woods' }, { t: 'ui.test.dlg.c', when: '!rematch:woods' }], priority: 20 }]);
    expect(pick('tnpc', save()).lines).toEqual(['ui.test.dlg.a', 'ui.test.dlg.c']);
    expect(pick('tnpc', save({ rematches: { woods: true } })).lines).toEqual(['ui.test.dlg.a', 'ui.test.dlg.b']);
  });
  test('prepend and append: at most one each, the highest priority that holds, around the main lines', () => {
    addDialogue([
      { id: 't.main', npc: 'tnpc', lines: ['ui.test.dlg.a', 'ui.test.dlg.b'], priority: 20 },
      { id: 't.mem', npc: 'tnpc', lines: ['ui.test.dlg.pre'], prepend: true, priority: PRI.MEMORY },
      { id: 't.count', npc: 'tnpc', when: 'seeds>=1', lines: ['ui.test.dlg.c'], prepend: true, once: true, priority: PRI.COUNT },
      { id: 't.post1', npc: 'tnpc', lines: ['ui.test.dlg.post'], append: true, priority: 20 },
      { id: 't.post2', npc: 'tnpc', lines: ['ui.test.dlg.c'], append: true, priority: 20 },
    ]);
    expect(ids(pick('tnpc', save()))).toEqual({ main: 't.main', pre: 't.mem', post: 't.post1', lines: ['ui.test.dlg.pre', 'ui.test.dlg.a', 'ui.test.dlg.b', 'ui.test.dlg.post'] });
    const S = save({ seeds: { woods: 2, peaks: 0, shores: 0 } });
    const p = pick('tnpc', S);
    expect(ids(p)).toEqual({ main: 't.main', pre: 't.count', post: 't.post1', lines: ['ui.test.dlg.c', 'ui.test.dlg.a', 'ui.test.dlg.b', 'ui.test.dlg.post'] });
    afterTalk(p, S);   // the count beat is once: the memory line is back in front next time
    expect(pick('tnpc', S).pre.id).toBe('t.mem');
  });
  test('a once prepend or append entry with no line that holds is not picked, and not used up', () => {
    addDialogue([
      { id: 't.main', npc: 'tnpc', lines: ['ui.test.dlg.a'], priority: 20 },
      { id: 't.mem', npc: 'tnpc', lines: ['ui.test.dlg.b'], prepend: true, priority: PRI.MEMORY },
      { id: 't.beat', npc: 'tnpc', lines: [{ t: 'ui.test.dlg.pre', when: 'ending' }], prepend: true, once: true, priority: PRI.COUNT },
      { id: 't.tail', npc: 'tnpc', lines: [{ t: 'ui.test.dlg.post', when: 'ending' }], append: true, once: true, priority: 20 },
    ]);
    const S = save();
    const p = pick('tnpc', S);
    expect(ids(p)).toEqual({ main: 't.main', pre: 't.mem', post: null, lines: ['ui.test.dlg.b', 'ui.test.dlg.a'] });
    expect(afterTalk(p, S)).toEqual([]);
    expect(Object.keys(S.flags)).toEqual([]);
    S.ending = true;
    const q = pick('tnpc', S);
    expect(ids(q)).toEqual({ main: 't.main', pre: 't.beat', post: 't.tail', lines: ['ui.test.dlg.pre', 'ui.test.dlg.a', 'ui.test.dlg.post'] });
    expect(afterTalk(q, S).map((e) => e.key)).toEqual(['seen:t.beat', 'seen:t.tail']);
  });
  test('afterTalk skips an entry that showed no line (a main whose lines all fail their when)', () => {
    addDialogue([
      { id: 't.main', npc: 'tnpc', lines: [{ t: 'ui.test.dlg.a', when: 'ending' }], set: ['set:met:tnpc'], once: true, priority: 20 },
      { id: 't.pre', npc: 'tnpc', lines: ['ui.test.dlg.pre'], set: ['inc:starCount'], prepend: true, priority: 30 },
    ]);
    const S = save(), p = pick('tnpc', S);
    expect(p.lines).toEqual(['ui.test.dlg.pre']);
    expect(afterTalk(p, S)).toEqual([{ ev: 'flag', key: 'starCount', value: 1 }]);
    expect(S.flags).toEqual({ starCount: 1 });
  });
  test('idle: the set is the game day mod the set count, never random', () => {
    addDialogue([{ id: 't.idle', npc: 'tnpc', idle: true, lines: [['ui.test.dlg.a'], ['ui.test.dlg.b', 'ui.test.dlg.c'], [{ t: 'ui.test.dlg.pre', when: 'ending' }, 'ui.test.dlg.post']], priority: PRI.IDLE }]);
    expect(CFG.dayLength).toBe(480);
    const at = (playTime, more) => pick('tnpc', save({ playTime, ...more })).lines;
    expect([0, 479.9, 480, 959, 960, 1440].map((s) => dayIndex(save({ playTime: s })))).toEqual([0, 0, 1, 1, 2, 3]);
    expect(at(0)).toEqual(['ui.test.dlg.a']);
    expect(at(479)).toEqual(['ui.test.dlg.a']);
    expect(at(480)).toEqual(['ui.test.dlg.b', 'ui.test.dlg.c']);
    expect(at(960)).toEqual(['ui.test.dlg.post']);
    expect(at(960, { ending: true })).toEqual(['ui.test.dlg.pre', 'ui.test.dlg.post']);
    expect(at(1440)).toEqual(['ui.test.dlg.a']);
    expect(at(1440)).toEqual(at(1440));
  });
  test('ctx: in: reads the realm and the region (an index or an id), tod: the hour', () => {
    addDialogue([
      { id: 't.idle', npc: 'tnpc', lines: ['ui.test.dlg.a'], priority: PRI.IDLE },
      { id: 't.village', npc: 'tnpc', when: 'in:home.village', lines: ['ui.test.dlg.b'], priority: PRI.PLACE },
      { id: 't.night', npc: 'tnpc', when: 'tod:night', lines: ['ui.test.dlg.c'], priority: PRI.PLACE + 1 },
    ]);
    expect(pick('tnpc', save(), { realm: 'home', region: 0, hour: 12 }).main.id).toBe('t.village');
    expect(pick('tnpc', save(), { realm: 'home', region: 1, hour: 12 }).main.id).toBe('t.idle');
    expect(pick('tnpc', save(), { realm: 'home', region: -1, hour: 12 }).main.id).toBe('t.idle');   // before the first region check
    expect(pick('tnpc', save(), { realm: 'kettle', region: 'village', hour: 12 }).main.id).toBe('t.idle');
    expect(pick('tnpc', save(), { realm: 'home', region: 1, hour: 23 }).main.id).toBe('t.night');
  });
  test('only: port considers port entries alone', () => {
    addDialogue([
      { id: 't.new', npc: 'tnpc', lines: ['ui.test.dlg.a'], priority: PRI.MAIN },
      { id: 't.port', npc: 'tnpc', lines: ['ui.test.dlg.b'], priority: PRI.IDLE, port: true },
    ]);
    expect(pick('tnpc', save()).main.id).toBe('t.new');
    expect(pick('tnpc', save(), { only: 'port' }).main.id).toBe('t.port');
  });
});

describe('talkLines and VARS', () => {
  test('talkLines resolves the picked ids through t() with each entry\'s vars', () => {
    addDialogue([
      { id: 't.seeds', npc: 'tnpc', lines: ['ui.test.dlg.left'], vars: ['seedsLeft', 'seedsPlaced'], priority: 20 },
      { id: 't.shells', npc: 'tnpc', lines: ['ui.test.dlg.shells'], vars: ['shellsFound', 'shellsTotal', 'seedsLeft'], append: true, priority: 20 },
    ]);
    const S = save({ seeds: { woods: 2, peaks: 1, shores: 0 }, shells: { shell1: true, shell3: true } });
    expect(talkLines('tnpc', S)).toEqual(['2 to go, 1 home.', 'Shells 2 of 5, 2 left.']);
    expect(talkLines('nobody', S)).toBeNull();
  });
  test('each provider reads the shipped helpers; each fills a TEXT_VARS name', () => {
    const S = save({ seeds: { woods: 2, peaks: 2, shores: 1 }, shells: { shell2: true, lantern1: true, lantern4: true, lantern2: true } });
    expect(Object.fromEntries(Object.entries(VARS).map(([k, f]) => [k, f(S)]))).toEqual({ seedsLeft: 1, seedsPlaced: 2, paradeLit: 3, paradeTotal: 4, shellsFound: 1, shellsTotal: 5, grottoLamps: 0, stiltLamps: 0 });
    expect(Object.fromEntries(Object.entries(VARS).map(([k, f]) => [k, f(save())]))).toEqual({ seedsLeft: 3, seedsPlaced: 0, paradeLit: 0, paradeTotal: 4, shellsFound: 0, shellsTotal: 5, grottoLamps: 0, stiltLamps: 0 });
    expect(Object.keys(VAR_TOKENS).sort()).toEqual(Object.keys(VARS).sort());
    expect(Object.values(VAR_TOKENS).filter((v) => !TEXT_VARS.includes(v))).toEqual([]);
  });
});

describe('afterTalk and the table', () => {
  test('afterTalk runs pre, main and post in order: each entry\'s effects, then its seen flag when it is once', () => {
    addDialogue([
      { id: 't.main', npc: 'tnpc', lines: ['ui.test.dlg.a'], set: ['set:met:tnpc'], priority: 20 },
      { id: 't.pre', npc: 'tnpc', lines: ['ui.test.dlg.pre'], set: ['inc:starCount'], once: true, prepend: true, priority: 60 },
    ]);
    const S = save();
    expect(afterTalk(pick('tnpc', S), S)).toEqual([
      { ev: 'flag', key: 'starCount', value: 1 }, { ev: 'flag', key: 'seen:t.pre', value: true }, { ev: 'flag', key: 'met:tnpc', value: true }]);
    expect(afterTalk(null, S)).toEqual([]);
  });
  test('addDialogue refuses a duplicate id or an entry without id and npc; removeDialogue takes entries out', () => {
    addDialogue([{ id: 't.a', npc: 'tnpc', lines: ['ui.test.dlg.a'], priority: 10 }]);
    expect(() => addDialogue([{ id: 't.a', npc: 'x', lines: [], priority: 10 }])).toThrow('dialogue: duplicate entry id t.a');
    expect(() => addDialogue([{ npc: 'x' }])).toThrow('dialogue: an entry needs an id and an npc');
    expect(() => addDialogue({ id: 't.b' })).toThrow('addDialogue takes an array');
    expect(planted().map((e) => e.id)).toEqual(['t.a']);
    expect(removeDialogue('t.a', 't.none')).toBe(1);
    expect(pick('tnpc', save())).toBeNull();
  });
});

// The ported villagers (S-033, moved here from dialogue-port.test.js): Hoot's star box and the six talk from the home table
const ctx = (hour) => ({ only: 'port', hour });
const PORTED = ['shellby', 'ribbit', 'miso', 'clover', 'hoot', 'digby'];

describe('S-033: the ported villagers', () => {
  test('Hoot at night shows the star first, then the memory line on the next Talk', () => {
    const S = save({ seeds: { woods: 2, peaks: 0, shores: 0 }, bosses: { woods: true }, flags: { 'calm:woods': 1 } });
    const p1 = pick('hoot', S, ctx(22));
    expect([p1.pre.id, p1.main.id]).toEqual(['hoot.star', 'home.hoot.paper']);
    expect(afterTalk(p1, S)).toEqual([{ ev: 'flag', key: 'seen:hoot.star', value: true }]);
    const p2 = pick('hoot', S, ctx(22));
    expect([p2.pre.id, p2.lines[0]]).toEqual(['home.hoot.mem1', 'home.npc.hoot.mem.1.1']);
    expect(afterTalk(p2, S)).toEqual([{ ev: 'flag', key: 'mem:hoot:1', value: true }]);
    expect(pick('hoot', S, ctx(22)).pre).toBeNull();
  });

  test('all six villagers talk from the home table, and each has a catch-all entry (no lines(S) fallback in play)', () => {
    expect(NPCS.map((n) => [n.id, n.talk])).toEqual(PORTED.map((id) => [id, 'home']));
    for (const id of PORTED) {
      const mains = entriesFor(id).filter((e) => !e.prepend && !e.append);
      expect({ id, catchAll: mains.some((e) => e.when == null) }).toEqual({ id, catchAll: true });
    }
    expect(Object.keys(BOSSES).length).toBe(3);   // the bloom entry's rematches>=3 is "every guardian"
    expect(SECRETS.length).toBe(4);                // Digby's keepAll is secrets>=4 (every keepsake)
  });
});
