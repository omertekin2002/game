// The condition and effect language (js/cond.js, S-025; docs/roadmap/bible/systems.md#conditions). Run with `bun test`.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CFG } from '../js/data.js';
import { freshState } from '../js/save.js';
import { addItems, removeItems } from '../js/items.js';
import { BOSS_DEFS } from '../js/boss/rules.js';
import { TOD_EDGES, act, apply, lanterns, parse, parseEffect, storyAct, test as holds, todBand } from '../js/cond.js';

// a boss beyond the three guardians, with a plushie of its own (plushiesNew, plushStockNew)
beforeAll(() => { BOSS_DEFS['test:plush'] = { id: 'test:plush', name: 'Plush', realm: 'home', plushie: { desc: '', got: '' } }; });
afterAll(() => { delete BOSS_DEFS['test:plush']; });
const save = (patch = {}) => ({ ...freshState(CFG.seed), ...patch });
const withFlags = (flags, patch = {}) => save({ flags, ...patch });
// [condition, save, ctx]: one that holds and one that does not, per atom of the systems table
const ATOMS = {
  'flag:<key>': [['flag:wennaAwake', withFlags({ wennaAwake: true })], ['flag:wennaAwake', save()]],
  'flag:<key> (a number)': [['flag:starCount', withFlags({ starCount: 2 })], ['flag:tide:home', withFlags({ 'tide:home': 0 })]],
  '!flag:<key>': [['!flag:moteNamed', save()], ['!flag:moteNamed', withFlags({ moteNamed: true })]],
  'flag:<key>>=<n>': [['flag:starCount>=2', withFlags({ starCount: 2 })], ['flag:starCount>=3', withFlags({ starCount: 2 })]],
  'flag:<key><=<n>': [['flag:starCount<=0', save()], ['flag:bloom<=0', withFlags({ bloom: true })]],
  'flag:<key>=<n>': [['flag:tide:archwater=1', withFlags({ 'tide:archwater': 1 })], ['flag:tide:archwater=1', withFlags({ 'tide:archwater': 0 })]],
  'flag:<key>=<n> (an unset tide reads its registry value)': [['flag:tide:home=1', save()], ['flag:tide:archwater=1', save()]],
  'flag:<key>=<n> (tide:archwater high after its beacon)': [['flag:tide:archwater=1', withFlags({ 'beacon:archwater': 1 })], ['flag:tide:glassway=0', save()]],
  'flag:<key>=<n> (true counts 1)': [['flag:bloom=1', withFlags({ bloom: true })], ['flag:bloom=1', save()]],
  'item:<id>': [['item:lantern', save({ items: { lantern: 1 } })], ['item:lantern', save()]],
  'item:<id>>=<n>': [['item:spoon>=5', save({ items: { spoon: 5 } })], ['item:spoon>=5', save({ items: { spoon: 4 } })]],
  '!item:<id>': [['!item:chart', save()], ['!item:chart', save({ items: { chart: 1 } })]],
  'ability:<id>': [['ability:glide', save({ abilities: { glide: true } })], ['ability:glide', save()]],
  'quest:<id>>=<n>': [['quest:mq-ch8>=2', save({ quests: { 'mq-ch8': 3 } })], ['quest:mq-ch8>=2', save({ quests: { 'mq-ch8': 1 } })]],
  'quest:<id>>=<n> (done)': [['quest:mq-ch8>=2', save({ quests: { 'mq-ch8': 'done' } })], ['quest:mq-ch8>=0', save()]],
  'quest:<id>=done': [['quest:ss-07=done', save({ quests: { 'ss-07': 'done' } })], ['quest:ss-07=done', save({ quests: { 'ss-07': 4 } })]],
  'quest:<id>.active': [['quest:ss-10.active', save({ quests: { 'ss-10': 0 } })], ['quest:ss-10.active', save({ quests: { 'ss-10': 'done' } })]],
  // S-034: the scene runtime's calm (js/cutscenes.js sceneCtx fills ctx.calm)
  'calm': [['calm', save(), { calm: true }], ['calm', save(), { calm: false }]],
  'seeds>=<n> (placed)': [['seeds>=1', save({ seeds: { woods: 2, peaks: 0, shores: 0 } })], ['seeds>=1', save({ seeds: { woods: 1, peaks: 1, shores: 1 } })]],
  'seedsHome>=<n> (carried or placed)': [['seedsHome>=2', save({ seeds: { woods: 1, peaks: 2, shores: 0 } })], ['seedsHome>=2', save({ seeds: { woods: 1, peaks: 0, shores: 0 } })]],
  'beacons>=<n>': [['beacons>=2', withFlags({ 'beacon:pinewhistle': 1, 'beacon:archwater': 2, 'beat:beacon1': true })], ['beacons>=2', withFlags({ 'beacon:pinewhistle': 1, 'beat:beacon1': true })]],
  'stones>=<n>': [['stones>=1', withFlags({ 'stone:bell': 1 })], ['stones>=1', withFlags({ 'stoneHeld:bell': true })]],
  'lanterns>=<n>': [['lanterns>=8', withFlags({ 'beacon:pinewhistle': 1, 'beacon:archwater': 2, 'beacon:threemills': 3, 'beacon:duskwick': 4, 'stone:bell': 1, 'stone:kettle': 2, 'stone:saltglass': 3, mainEnding: true })], ['lanterns>=1', save()]],
  'boss:<key>': [['boss:whistlehollow:mossmantle', save({ bosses: { 'whistlehollow:mossmantle': true } })], ['boss:woods', save()]],
  'collect:<kind>>=<n>': [['collect:acorn>=1', save({ collect: { acorn: { 'saltglass:a7': true } } })], ['collect:acorn>=1', save()]],
  'secrets>=<n>': [['secrets>=2', save({ secrets: { acorn: true, 'pinewhistle:k2': true } })], ['secrets>=2', save({ secrets: { acorn: true } })]],
  'secretsHome>=<n>': [['secretsHome>=1', save({ secrets: { acorn: true } })], ['secretsHome>=1', save({ secrets: { 'pinewhistle:k2': true } })]],
  'realm:<id>.visited': [['realm:home.visited', save()], ['realm:kettle.visited', save()]],
  'realm:<id>.visited (a visited key, a chart node)': [['realm:kettle.visited', save({ visited: { 'kettle:rim': true } })], ['realm:kettle.visited', save({ visited: { 'saltglass:rim': true } })]],
  'realm:<id>.visited (chart)': [['realm:kettle.visited', save({ travel: { 'chart:kettle': true } })], ['realm:home.visited', save({ realm: { id: 'kettle', spawn: null } })]],
  'realm:home.visited (away, by a visited key or the chart)': [['realm:home.visited', save({ realm: { id: 'kettle', spawn: null }, travel: { 'chart:home': true } })], ['realm:home.visited', save({ realm: { id: 'kettle', spawn: null }, visited: { 'kettle:rim': true } })]],
  'in:<realm>': [['in:home', save()], ['in:kettle', save()]],
  'in:<realm>.<region>': [['in:home.village', save(), { region: 'village' }], ['in:home.village', save(), { region: 'woods' }]],
  'in:<realm>.<region> (region index, ctx.realm)': [['in:home.peaks', save(), { region: 2 }], ['in:home.peaks', save(), { realm: 'kettle', region: 'peaks' }]],
  'met:<npc>': [['met:nell', withFlags({ 'met:nell': true })], ['met:nell', withFlags({ 'met:granny_wick': true })]],
  'tod:<band>': [['tod:day', save({ tod: 0.5 })], ['tod:night', save({ tod: 0.5 })]],
  'tod:<band>|<band>': [['tod:dusk|night', save(), { hour: 23 }], ['tod:dusk|night', save(), { hour: 6 }]],
  'hour>=<h>': [['hour>=21', save(), { hour: 21 }], ['hour>=21', save(), { hour: 20.9 }]],
  'hour<<h>': [['hour<23', save({ tod: 0.5 })], ['hour<23', save(), { hour: 23.5 }]],
  'sword>=<n>': [['sword>=2', save({ swordLevel: 2 })], ['sword>=2', save()]],
  'gems>=<n>': [['gems>=250', save({ coins: 250 })], ['gems>=250', save({ coins: 249 })]],
  'ending': [['ending', save({ ending: true })], ['ending', withFlags({ bloom: true })]],
  'mainEnding': [['mainEnding', withFlags({ mainEnding: true })], ['mainEnding', save({ ending: true })]],
  'trueEnding': [['trueEnding', withFlags({ trueEnding: true })], ['trueEnding', withFlags({ mainEnding: true })]],
  'act>=<n>': [['act>=2', withFlags({ ch7: true })], ['act>=2', withFlags({ lanternGot: true, wennaAwake: true })]],
  // S-032b: the atoms Act I's lines need, over the v6 fields and the shipped helpers
  'carried>=<n> (seeds carried, not placed)': [['carried>=2', save({ seeds: { woods: 1, peaks: 1, shores: 2 } })], ['carried>=1', save({ seeds: { woods: 2, peaks: 2, shores: 0 } })]],
  'introDone': [['introDone', save({ introDone: true })], ['introDone', save()]],
  'chest:<id>': [['chest:hc_meadow', save({ chests: { hc_meadow: true } })], ['chest:hc_meadow', save({ chests: { hc_woods: true } })]],
  'rematch:<id>': [['rematch:peaks', save({ rematches: { peaks: true } })], ['rematch:peaks', save({ rematches: { woods: true } })]],
  'rematches>=<n>': [['rematches>=2', save({ rematches: { peaks: true, shores: true } })], ['rematches>=2', save({ rematches: { peaks: true, nobody: true } })]],
  'errand:<id>=0 (not started)': [['errand:clover=0', save()], ['errand:clover=0', save({ errands: { clover: 1 } })]],
  'errand:<id>=<n>': [['errand:ribbit=2', save({ errands: { ribbit: 2 } })], ['errand:ribbit=1', save({ errands: { ribbit: 2 } })]],
  'errandItems:<id>>=<n>': [['errandItems:clover>=2', save({ shells: { shell1: true, shell5: true } })], ['errandItems:clover>=2', save({ shells: { shell1: true, lantern2: true } })]],
  'errandItems:<id>>=<n> (an unknown errand)': [['errandItems:clover>=0', save()], ['errandItems:nobody>=0', save()]],
  'plushies>=<n>': [['plushies>=1', save({ plushies: { woods: true } })], ['plushies>=1', save({ plushies: { woods: false } })]],
  'plushStock>=<n>': [['plushStock>=1', save({ shopHeart: true, swordLevel: 2, bosses: { woods: true, peaks: true }, plushies: { woods: true } })], ['plushStock>=1', save({ shopHeart: true, swordLevel: 2, bosses: { woods: true }, plushies: { woods: true } })]],
  'plushiesNew>=<n>': [['plushiesNew>=1', save({ plushies: { woods: true, 'test:plush': true } })], ['plushiesNew>=1', save({ plushies: { woods: true, peaks: true } })]],
  'plushStockNew>=<n>': [['plushStockNew>=1', save({ shopHeart: true, swordLevel: 2, bosses: { woods: true, 'test:plush': true } })], ['plushStockNew>=1', save({ shopHeart: true, swordLevel: 2, bosses: { woods: true, peaks: true } })]],
  'rematch:<realm>:<boss>': [['rematch:under_roots:rollo', save({ rematches: { 'under_roots:rollo': true } })], ['rematch:under_roots:rollo', save({ rematches: { rollo: true } })]],
  'shopOut': [['shopOut', save({ shopHeart: true, swordLevel: 2 })], ['shopOut', save({ shopHeart: true })]],
  // the general `!`: before any atom, not only flag: and item:
  '!<atom>': [['!ending', save()], ['!ending', save({ ending: true })]],
  '!<count>>=<n>': [['!seeds>=2', save({ seeds: { woods: 2, peaks: 0, shores: 0 } })], ['!seeds>=1', save({ seeds: { woods: 2, peaks: 0, shores: 0 } })]],
  '!flag:<key>>=<n>': [['!flag:starCount>=3', withFlags({ starCount: 2 })], ['!flag:starCount>=1', withFlags({ starCount: 2 })]],
  '!item:<id>>=<n>': [['!item:spoon>=2', save({ items: { spoon: 1 } })], ['!item:spoon>=2', save({ items: { spoon: 2 } })]],
  '!in:<realm>.<region>': [['!in:home.village', save(), { region: 1 }], ['!in:home.village', save(), { region: 0 }]],
  '!tod:<band>': [['!tod:night', save(), { hour: 12 }], ['!tod:night', save(), { hour: 23 }]],
  '!met:<npc>': [['!met:nell', save()], ['!met:nell', withFlags({ 'met:nell': true })]],
  '!rematch:<id>': [['!rematch:woods', save()], ['!rematch:woods', save({ rematches: { woods: true } })]],
  '!errand:<id>=<n>': [['!errand:clover=2', save({ errands: { clover: 1 } })], ['!errand:clover=2', save({ errands: { clover: 2 } })]],
  '!shopOut': [['!shopOut', save()], ['!shopOut', save({ shopHeart: true, swordLevel: 2 })]],
};

describe('test(S, cond): every atom of the systems table holds and fails', () => {
  test('each atom holds for its first case and fails for its second; every failure is listed', () => {
    const failures = [];
    for (const [name, [[yes, S1, c1], [no, S2, c2]]] of Object.entries(ATOMS)) {
      for (const [want, cond, S, ctx] of [[true, yes, S1, c1], [false, no, S2, c2]]) {
        let got;
        try { got = holds(S, cond, ctx); } catch (e) { got = e.message; }
        if (got !== want) failures.push(`${name}: ${cond} → want ${want}, got ${got}`);
      }
    }
    expect(failures).toEqual([]);
  });
});

test('null and [] hold; an array needs all; { any } needs one; they nest', () => {
  const S = withFlags({ wennaAwake: true });
  expect(holds(S, null)).toBe(true);
  expect(holds(S, undefined)).toBe(true);
  expect(holds(S, [])).toBe(true);
  expect(holds(S, ['flag:wennaAwake', '!flag:moteNamed'])).toBe(true);
  expect(holds(S, ['flag:wennaAwake', 'flag:moteNamed'])).toBe(false);
  expect(holds(S, { any: ['flag:moteNamed', 'flag:wennaAwake'] })).toBe(true);
  expect(holds(S, { any: ['flag:moteNamed', 'ending'] })).toBe(false);
  expect(holds(S, { any: [] })).toBe(false);
  expect(holds(S, ['flag:wennaAwake', { any: ['ending', ['sword>=1', 'gems>=0']] }])).toBe(true);
});

test('an unknown atom throws `cond: unknown atom <atom>`; parse is exported for the lint', () => {
  for (const bad of ['flag:', 'wennaAwake', 'flag: wennaAwake', 'tod:noon', 'tod:day|', 'hour>21', 'seeds>3', 'quest:ss-07=4',
    'item:Lantern', 'lanterns<=2', 'realm:home', 'in:', 'endings', 'flag:a b',
    // the general `!` (S-032b): one, before a known atom; and the new atoms' shapes
    '!', '!!ending', '!!flag:bloom', 'ending!', '! ending', '!tod:noon', 'errand:clover=3', 'errand:clover', 'errandItems:clover>2',
    'chest:', 'rematch:Woods', 'carried>1', 'shopOut:1', 'introDone=1', 'plushStock<=1']) {
    expect(() => holds(save(), bad)).toThrow(`cond: unknown atom ${bad}`);
    expect(() => parse(bad)).toThrow('cond: unknown atom');
  }
  expect(() => holds(save(), { any: ['ending'], all: [] })).toThrow('cond: unknown atom');
  expect(() => holds(save(), 42)).toThrow('cond: unknown atom 42');
  expect(() => holds(save(), [{ any: ['ending', 'nope'] }])).toThrow('cond: unknown atom nope');   // even when another one holds
  expect(parse('flag:tide:archwater>=1')).toEqual({ atom: 'flag:tide:archwater>=1', kind: 'flag', key: 'tide:archwater', op: '>=', n: 1 });
  expect(parse('met:nell')).toEqual({ atom: 'met:nell', kind: 'flag', key: 'met:nell', neg: false });
  expect(parse('item:pinewhistle:spoon')).toMatchObject({ kind: 'item', id: 'pinewhistle:spoon' });
  // one leading `!` negates any atom: the same parsed form with neg set
  expect(parse('!flag:starCount>=1')).toEqual({ atom: '!flag:starCount>=1', kind: 'flag', key: 'starCount', op: '>=', n: 1, neg: true });
  expect(parse('!flag:moteNamed')).toEqual({ atom: '!flag:moteNamed', kind: 'flag', key: 'moteNamed', neg: true });
  expect(parse('!item:spoon>=2')).toEqual({ atom: '!item:spoon>=2', kind: 'item', id: 'spoon', n: 2, neg: true });
  expect(parse('!errandItems:clover>=3')).toEqual({ atom: '!errandItems:clover>=3', kind: 'errandItems', id: 'clover', n: 3, neg: true });
  expect(parse('errand:ribbit=1')).toEqual({ atom: 'errand:ribbit=1', kind: 'errand', id: 'ribbit', n: 1 });
  expect(['carried>=1', 'rematches>=3', 'plushies>=3', 'plushStock>=1'].map((a) => parse(a).kind)).toEqual(['count', 'count', 'count', 'count']);
  expect(['introDone', 'chest:hc_woods', 'rematch:woods', 'shopOut'].map((a) => parse(a).kind)).toEqual(['introDone', 'chest', 'rematch', 'shopOut']);
});

test('lanterns = beacons + stones + (mainEnding ? 1 : 0)', () => {
  expect(lanterns(save())).toBe(0);
  expect(lanterns(withFlags({ 'beacon:archwater': 1, 'beacon:duskwick': 4 }))).toBe(2);
  expect(lanterns(withFlags({ 'beacon:archwater': 1, 'stone:bell': 1, 'stone:kettle': 2 }))).toBe(3);
  expect(lanterns(withFlags({ 'beacon:archwater': 1, mainEnding: true, 'beat:beacon1': true, 'stoneHeld:bell': true }))).toBe(2);
  expect(holds(withFlags({ 'stone:bell': 1, mainEnding: true }), 'lanterns>=2')).toBe(true);
});

test('act (systems) and storyAct (story.md#flags) derive the act from the milestones', () => {
  const steps = [[{}, 1, 1], [{ wennaAwake: true }, 1, 1], [{ lanternGot: true }, 1, 2], [{ ch7: true }, 2, 2], [{ act2done: true }, 3, 3],
    [{ act3done: true }, 4, 4], [{ mainEnding: true }, 5, 5]];
  let F = {};
  for (const [add, sys, st] of steps) {
    F = { ...F, ...add };
    expect([act(withFlags(F)), storyAct(withFlags(F))]).toEqual([sys, st]);
  }
  expect(act(withFlags({ act2done: true }))).toBe(3);   // each milestone alone
  expect(storyAct(withFlags({ lanternGot: true }))).toBe(2);
  expect(holds(withFlags({ act3done: true }), 'act>=4')).toBe(true);
  expect(holds(withFlags({ act3done: true }), 'act>=5')).toBe(false);
});

test('tod bands at 06:00, 12:00, 18:00 and 23:00, edged where js/sky.js nightAmount turns', () => {
  expect([6, 12, 18, 23].map(todBand)).toEqual(['dawn', 'day', 'dusk', 'night']);
  expect([4.59, 4.6, 7.19, 7.2, 17.39, 17.4, 19.79, 19.8, 0].map(todBand)).toEqual(['night', 'dawn', 'dawn', 'day', 'day', 'dusk', 'dusk', 'night', 'night']);
  expect(holds(save({ tod: 0.75 }), 'tod:dusk')).toBe(true);     // the hour defaults to S.tod * 24 (18:00)
  expect(holds(save({ tod: 0.75 }), 'tod:dusk', { hour: 12 })).toBe(false);
  // the same numbers as nightAmount's (js/sky.js imports three, so its source is read)
  const src = readFileSync(new URL('../js/sky.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('export function nightAmount'), src.indexOf('\n}', src.indexOf('export function nightAmount')));
  expect([...new Set(body.match(/\d+\.\d+/g).map(Number))].sort((a, b) => a - b)).toEqual(Object.values(TOD_EDGES).sort((a, b) => a - b));
});

// ---------------------------------------------------------------- apply
describe('apply(S, effects): each effect does its thing and returns its event', () => {
  test('set:<key> / set:<key>=<n>', () => {
    const S = save();
    expect(apply(S, ['set:wennaAwake', 'set:planting=2'])).toEqual([{ ev: 'flag', key: 'wennaAwake', value: true }, { ev: 'flag', key: 'planting', value: 2 }]);
    expect(S.flags).toEqual({ wennaAwake: true, planting: 2 });
    expect(apply(S, ['set:wennaAwake', 'set:planting=3'])).toEqual([]);   // set once: no change, no event
    expect(S.flags).toEqual({ wennaAwake: true, planting: 2 });   // a choice is picked once
  });
  test('set:<key>=<n> rewrites only a rewritable flag, and a counter only rises', () => {
    const S = withFlags({ track: 4, crownShow: 3 });
    apply(S, ['set:track=0', 'set:crownShow=2']);
    expect(S.flags).toEqual({ track: 0, crownShow: 3 });
    apply(S, ['set:crownShow=5']);
    expect(S.flags.crownShow).toBe(5);
  });
  test('inc:<key>', () => {
    const S = withFlags({ starCount: 2 });
    expect(apply(S, ['inc:starCount', 'inc:wennaLine'])).toEqual([{ ev: 'flag', key: 'starCount', value: 3 }, { ev: 'flag', key: 'wennaLine', value: 1 }]);
    expect(S.flags).toEqual({ starCount: 3, wennaLine: 1 });
  });
  test('toggle:<key>: 0 ↔ 1, from the registry\'s absent value', () => {
    const S = save();
    apply(S, ['toggle:tide:glassway', 'toggle:tide:archwater']);   // absent: glassway high, archwater low before its beacon
    expect(S.flags).toEqual({ 'tide:glassway': 0, 'tide:archwater': 1 });
    apply(S, ['toggle:tide:glassway', 'toggle:tide:archwater']);
    expect(S.flags).toEqual({ 'tide:glassway': 1, 'tide:archwater': 0 });
    const B = withFlags({ 'beacon:archwater': 2 });
    expect(apply(B, 'toggle:tide:archwater')).toEqual([{ ev: 'flag', key: 'tide:archwater', value: 0 }]);   // high after it
    // conditions read the same value the toggle flips
    const T = save();
    expect(holds(T, 'flag:tide:home')).toBe(true);
    apply(T, 'toggle:tide:home');
    expect([holds(T, 'flag:tide:home'), holds(T, 'flag:tide:home=0')]).toEqual([false, true]);
  });
  test('give:<item> / give:<item>*<n>, capped at its stack (js/items.js give)', () => {
    addItems([{ id: 'test_bun', kind: 'consumable', stack: 3 }]);
    try {
      const S = save();
      expect(apply(S, ['give:test_bun', 'give:test_bun*5'])).toEqual([{ ev: 'itemGet', id: 'test_bun', n: 1 }, { ev: 'itemGet', id: 'test_bun', n: 2 }]);
      expect(S.items.test_bun).toBe(3);
      expect(apply(S, 'give:test_bun')).toEqual([{ ev: 'itemGet', id: 'test_bun', n: 0 }]);
      expect(S.items.test_bun).toBe(3);
      apply(S, 'give:spoon*1200');   // an unregistered item: the save's 999 cap
      expect(S.items.spoon).toBe(999);
    } finally { removeItems(['test_bun']); }
  });
  test('give: of a beat item also pushes ITEM_BEAT, once; the first tool is equipped and its ability applied (S-048)', () => {
    const S = save();
    expect(holds(S, 'ability:lantern')).toBe(false);
    expect(apply(S, 'give:lantern')).toEqual([{ ev: 'itemGet', id: 'lantern', n: 1 }, { ev: 'ability', id: 'lantern' }, { ev: 'ITEM_BEAT', id: 'lantern' }]);
    expect(apply(S, 'give:lantern')).toEqual([{ ev: 'itemGet', id: 'lantern', n: 0 }]);   // already owned: no beat, no new ability
    expect([S.items.lantern, S.flags.equip, holds(S, 'item:lantern'), S.abilities.lantern, holds(S, 'ability:lantern')]).toEqual([1, 1, true, true, true]);
  });
  test('ability: atoms of the derived abilities compute (S-048): sword2 / sword3 from the sword level, boat from flag ch14', () => {
    expect(['ability:sword2', 'ability:sword3', 'ability:boat'].map((a) => holds(save(), a))).toEqual([false, false, false]);
    expect(['ability:sword2', 'ability:sword3'].map((a) => holds(save({ swordLevel: 2 }), a))).toEqual([true, false]);
    expect(['ability:sword2', 'ability:sword3'].map((a) => holds(save({ swordLevel: 3 }), a))).toEqual([true, true]);
    expect(holds(save({ abilities: { sword2: true } }), 'ability:sword2')).toBe(false);   // derived: a stored value is ignored
    expect(holds(save({ flags: { ch14: true } }), 'ability:boat')).toBe(true);
  });
  test('give: of a view item stores nothing: potions and the sword stay in their v6 fields', () => {
    const S = save({ potions: 2 });
    expect(apply(S, ['give:potion', 'give:sword'])).toEqual([{ ev: 'itemGet', id: 'potion', n: 0 }, { ev: 'itemGet', id: 'sword', n: 0 }]);
    expect([S.items, S.potions, holds(S, 'item:potion>=2'), holds(S, 'item:potion>=3')]).toEqual([{}, 2, true, false]);
  });
  test('take:<item> / take:<item>*<n>; only consumable and delivery items, never a tool, key, view or unknown item', () => {
    addItems([{ id: 'test_tool', kind: 'tool' }, { id: 'test_key', kind: 'key' }, { id: 'bun', kind: 'consumable', stack: 9 }, { id: 'test_parcel', kind: 'delivery' }]);
    try {
      const S = save({ potions: 2, items: { bun: 3, test_tool: 1, test_key: 1, test_parcel: 1, spoon: 4 } });
      expect(apply(S, ['take:bun*2'])).toEqual([{ ev: 'itemTake', id: 'bun', n: 2 }]);
      expect(apply(S, ['take:bun*5'])).toEqual([{ ev: 'itemTake', id: 'bun', n: 1 }]);
      expect(S.items).toEqual({ test_tool: 1, test_key: 1, test_parcel: 1, spoon: 4 });   // a count of 0 is no entry (the v8 container holds 1-999)
      expect(apply(S, ['take:test_tool', 'take:test_key', 'take:potion', 'take:spoon', 'take:bun', 'take:test_parcel']))
        .toEqual([{ ev: 'itemTake', id: 'bun', n: 0 }, { ev: 'itemTake', id: 'test_parcel', n: 1 }]);
      expect([S.items, S.potions]).toEqual([{ test_tool: 1, test_key: 1, spoon: 4 }, 2]);
    } finally { removeItems(['test_tool', 'test_key', 'bun', 'test_parcel']); }
  });
  test('carried:<seed>: that one Starseed is carried, not placed', () => {
    const S = save({ seeds: { woods: 1, peaks: 2, shores: 0 } });
    expect(['carried:woods', 'carried:peaks', 'carried:shores', '!carried:shores'].map((c) => holds(S, c))).toEqual([true, false, false, true]);
    expect(parse('carried:woods')).toEqual({ atom: 'carried:woods', kind: 'carriedSeed', id: 'woods' });
    expect(parse('carried>=1').kind).toBe('count');   // the count atom stays
  });
  test('gems:+<n> / gems:-<n>', () => {
    const S = save({ coins: 10 });
    expect(apply(S, ['gems:+25', 'gems:-30'])).toEqual([{ ev: 'gems', n: 25 }, { ev: 'gems', n: -30 }]);
    expect(S.coins).toBe(5);
    expect(apply(S, 'gems:-9')).toEqual([{ ev: 'gems', n: -5 }]);   // never below 0
    expect(S.coins).toBe(0);
  });
  test('heart: maxHp += 2, hp = maxHp, capped at CFG.maxHp', () => {
    const S = save({ hp: 3, maxHp: 6 });
    expect(apply(S, 'heart')).toEqual([{ ev: 'heart', maxHp: 8 }]);
    expect([S.hp, S.maxHp]).toEqual([8, 8]);
    const full = save({ hp: 1, maxHp: CFG.maxHp });
    apply(full, 'heart');
    expect([full.hp, full.maxHp]).toEqual([CFG.maxHp, CFG.maxHp]);
  });
  test('ability:<id>', () => {
    const S = save();
    expect(apply(S, ['ability:glide', 'ability:glide'])).toEqual([{ ev: 'ability', id: 'glide' }]);
    expect(S.abilities).toEqual({ glide: true });
  });
  test('quest:<id>.start / .next / .done', () => {
    const S = save();
    expect(apply(S, ['quest:ss-07.start', 'quest:ss-07.start', 'quest:ss-07.next', 'quest:ss-07.next'])).toEqual([
      { ev: 'quest', id: 'ss-07', step: 0 }, { ev: 'quest', id: 'ss-07', step: 1 }, { ev: 'quest', id: 'ss-07', step: 2 }]);
    expect(apply(S, ['quest:ss-07.done', 'quest:ss-07.next', 'quest:ss-07.start'])).toEqual([{ ev: 'quest', id: 'ss-07', step: 'done' }]);
    expect(S.quests).toEqual({ 'ss-07': 'done' });   // done stays done
    apply(S, 'quest:mq-ch8.next');
    expect(S.quests['mq-ch8']).toBe(1);
  });
  test('collect:<kind>:<key> marks it once (save v9): a second time does and says nothing', () => {
    const S = save(), none = structuredClone(S.collect);
    expect(apply(S, ['collect:acorn:saltglass:a7', 'collect:acorn:saltglass:a7', 'collect:petal:act-spore-rally', 'collect:dream:dream_grumble'])).toEqual([
      { ev: 'collect', kind: 'acorn', key: 'saltglass:a7' }, { ev: 'collect', kind: 'petal', key: 'act-spore-rally', n: 1, heart: false }, { ev: 'collect', kind: 'dream', key: 'dream_grumble' }]);
    expect(S.collect).toEqual({ ...none, acorn: { 'saltglass:a7': true }, petal: { 'act-spore-rally': true }, dream: { dream_grumble: true } });
    expect([holds(S, 'collect:acorn>=1'), holds(S, 'collect:acorn>=2'), holds(S, 'collect:vista>=1')]).toEqual([true, false, false]);
  });
  test('collect:petal: every sixth one is a heart as well (S-072), a repeated one never', () => {
    const S = save({ hp: 3, maxHp: 10 }), six = ['act-dash', 'act-fishing', 'act-dash', 'act-juggling', 'snowglobe:p1', 'act-steam-hop', 'act-steam-hop', 'hundred_lamps:p1'];
    const evs = apply(S, six.map((k) => 'collect:petal:' + k));
    expect(evs.map((e) => e.n)).toEqual([1, 2, 3, 4, 5, 6, undefined]);
    expect(evs.slice(-2)).toEqual([{ ev: 'collect', kind: 'petal', key: 'hundred_lamps:p1', n: 6, heart: true }, { ev: 'heart', maxHp: 12 }]);
    expect([S.hp, S.maxHp]).toEqual([12, 12]);
    expect(apply(S, 'collect:petal:hundred_lamps:p1')).toEqual([]);   // the sixth again: no second heart
    expect(S.maxHp).toBe(12);
  });
  test('collect: an unknown kind, a key its map would not keep, or a kind that takes a number is an unknown effect', () => {
    for (const e of ['collect:spoon:home:s1', 'collect:acorn:home:1', 'collect:hollow:archwater:1', 'collect:petal:act:juggling', 'collect:fish:fish:skyfin', 'collect:dash:dash:home', 'collect:acorn']) {
      expect(() => apply(save(), e)).toThrow('cond: unknown effect ' + e);
    }
    for (const a of ['collect:spoon>=1', 'collect:acorn', 'collect:>=1', 'collect:constructor>=1']) expect(() => holds(save(), a)).toThrow('cond: unknown atom ' + a);
  });
  test('travel:<key>', () => {
    const S = save();
    expect(apply(S, ['travel:bench:kettle:b2', 'travel:bench:kettle:b2'])).toEqual([{ ev: 'travel', key: 'bench:kettle:b2' }]);
    expect(S.travel).toEqual({ 'bench:kettle:b2': true });
    expect(() => apply(S, 'travel:bench')).toThrow('cond: unknown effect travel:bench');
  });
  test('scene:<id>, toast:<textId> and journal:<page> only emit', () => {
    const S = save(), snap = JSON.stringify(S);
    expect(apply(S, ['scene:i6-wenna-wakes', 'toast:home.toast.lantern'])).toEqual([{ ev: 'scene', id: 'i6-wenna-wakes' }, { ev: 'toast', id: 'home.toast.lantern' }]);
    expect(apply(S, 'journal:thief')).toEqual([{ ev: 'journal', id: 'thief' }]);
    expect(JSON.stringify(S)).toBe(snap);
  });
});

test('an unknown effect throws `cond: unknown effect <effect>`; parseEffect is exported for the lint', () => {
  for (const bad of ['clear:wennaAwake', 'unset:bloom', 'set:', 'give:Spoon', 'give:spoon*', 'gems:5', 'heart:2', 'quest:ss-07.undo', 'travel:nowhere:x', 'scene:', 'take:']) {
    expect(() => apply(save(), [bad])).toThrow(`cond: unknown effect ${bad}`);
  }
  expect(parseEffect('give:pinewhistle:spoon*3')).toEqual({ effect: 'give:pinewhistle:spoon*3', kind: 'give', id: 'pinewhistle:spoon', n: 3 });
  expect(parseEffect('set:tide:archwater=1')).toEqual({ effect: 'set:tide:archwater=1', kind: 'set', key: 'tide:archwater', n: 1 });
  expect(apply(save(), null)).toEqual([]);
});

test('apply never removes a flag, whatever it is given (Tone: nothing earned is taken back)', () => {
  const F = { wennaAwake: true, 'gate:home:thorn-woods': true, 'seen:hoot.star': true, 'calm:woods': 1, starCount: 4, 'beacon:archwater': 2, planting: 3 };
  const S = withFlags({ ...F });
  apply(S, ['set:wennaAwake=0', 'set:gate:home:thorn-woods=0', 'set:seen:hoot.star=0', 'set:calm:woods=0', 'set:starCount=1', 'set:beacon:archwater=0',
    'set:planting=1', 'set:wennaAwake', 'set:starCount', 'take:gate*1', 'gems:-0', 'quest:a.done', 'inc:starCount']);
  for (const [k, v] of Object.entries(F)) expect(S.flags[k]).toBe(k === 'starCount' ? 5 : v);
});
