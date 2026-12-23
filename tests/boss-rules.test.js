// S-045: handover, plushie and rematch are boss-def data. A test def `test:dummy` is put into the pure def table
// (js/boss/rules.js BOSS_DEFS, what js/boss/defs.js registerBoss fills) inside each test, without loading Three.js or a
// boss module, and taken out again; the shipped Catcher rules are tests/shop.test.js's and tests/rematch.test.js's.
// Run with `bun test`.
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { CFG, NPCS, PLUSHIES, PLUSH_PRICE, SEED_ORDER, plushieRows, rematch, shop } from '../js/data.js';
import { BOSS_DEFS, handoverScene, handoverSceneId, hpMax, shortKey } from '../js/boss/rules.js';
import { freshState, loadSave, normalize, SAVE_VERSION } from '../js/save.js';
import { test as cond } from '../js/cond.js';
import { sceneSeen } from '../js/scenes.js';
import { completion } from '../js/completion.js';

const KEY = 'test:dummy';
const DUMMY = {
  id: KEY, realm: 'sandbox', name: 'Test Dummy', model: 'boss_shroom', hp: 40,
  handover: { lines: ['home.handover.woods.1', 'home.handover.woods.2', 'home.handover.woods.3'], reward: { item: 'lantern' }, sit: 'dizzy' },
  after: { anchor: 'dummy', talk: ['home.catcher.woods.before.1'] },
  plushie: { name: 'Test Dummy plushie', desc: 'Soft and very patient.', got: 'A Test Dummy plushie! Mrrow~' },
  rematch: { hpK: 1.25, enrage: 0.75, gems: 60, verb: 'Wake' },
};
const add = (def = DUMMY) => { BOSS_DEFS[def.id] = def; return def; };
// every test starts from an empty def table and gives back what it found, in its order: `bun test` runs all files in one
// process in the file system's order, so another file may have loaded the real defs (Sir Rollo's too) before or need them after
let found = [];
const clear = () => { for (const k of Object.keys(BOSS_DEFS)) delete BOSS_DEFS[k]; };
beforeEach(() => { found = Object.entries(BOSS_DEFS); clear(); });
afterEach(() => { clear(); for (const [k, d] of found) BOSS_DEFS[k] = d; });

const ALL = { woods: true, shores: true, peaks: true };
const save = (patch = {}) => ({ ...freshState(CFG.seed), ...patch });
const boughtOut = (patch = {}) => save({ shopHeart: true, swordLevel: 2, maxHp: CFG.startHp + 2, ...patch });
const ids = (S) => shop.items(S).map((it) => it.id);
const BASE = ['potion', 'heart', 'sword'];
const say = (id, S) => NPCS.find((n) => n.id === id).lines(S).join(' ');

test('no def registered: the rows and rematches are exactly the shipped three', () => {
  expect(plushieRows()).toEqual(PLUSHIES);
  expect(PLUSHIES.map((p) => p.key)).toEqual(PLUSHIES.map((p) => p.boss));   // a Catcher's S.plushies key is its boss id
  expect(rematch.total()).toBe(3);
  expect(rematch.hp(KEY)).toBeNull();
  expect(rematch.win(save(), KEY)).toBe(0);
});

test('a def plushie follows the shipped rows at 100 gems and is listed once beaten and bought out', () => {
  add();
  const rows = plushieRows();
  expect(rows.slice(0, 3)).toEqual(PLUSHIES);
  expect(rows[3]).toEqual({ id: 'plush:' + KEY, key: KEY, boss: KEY, name: 'Test Dummy plushie', price: PLUSH_PRICE, icon: 'boss_shroom', desc: DUMMY.plushie.desc, got: DUMMY.plushie.got });
  expect(PLUSH_PRICE).toBe(100);
  expect(ids(boughtOut({ bosses: { [KEY]: true } }))).toEqual([...BASE, 'plush:' + KEY]);
  expect(ids(boughtOut({ bosses: { ...ALL, [KEY]: true } }))).toEqual([...BASE, 'plush_woods', 'plush_shores', 'plush_peaks', 'plush:' + KEY]);
  expect(ids(boughtOut({ bosses: ALL }))).toEqual([...BASE, 'plush_woods', 'plush_shores', 'plush_peaks']);   // not beaten
  expect(ids(save({ bosses: { [KEY]: true } }))).toEqual(BASE);                                                 // not bought out
  expect(ids(boughtOut({ bosses: { [KEY]: 1 } }))).toEqual(BASE);                                               // only a true flag
});

test('buying it: 100 gems once, S.plushies[key] = true, then sold; the tracker counts it, Miso\'s "all three" does not', () => {
  add();
  const S = boughtOut({ bosses: { ...ALL, [KEY]: true }, plushies: { woods: true, shores: true }, coins: 150 });
  const row = shop.items(S).find((it) => it.key === KEY);
  expect(shop.check(row, { ...S, coins: 99 })).toBe('poor');
  expect(shop.check(row, S)).toBe('ok');
  S.coins -= row.price; S.plushies = { ...S.plushies, [row.key]: true };   // interact.js buy
  expect(S.coins).toBe(50);
  expect(shop.state(row, S)).toBe('sold');
  expect(shop.check(row, S)).toBe('sold');
  expect(shop.plushies(S)).toBe(3);             // every plushie bought
  expect(shop.guardianPlushies(S)).toBe(2);     // the guardians' only
  expect(cond(S, 'plushies>=3')).toBe(false);   // home's "all three guardian plushies" keeps its meaning
  expect(say('miso', S)).not.toContain('All three');
  expect(shop.inStock(S)).toBe(1);              // Frostbun's
  const c = completion({ chests: [] }, S);
  expect([c.plushies.found, c.plushies.total]).toEqual([3, 4]);
});

test('a plushie `when` is a condition (cond.js): listed only while it holds', () => {
  add({ ...DUMMY, plushie: { ...DUMMY.plushie, when: 'flag:handover:' + KEY } });
  const S = boughtOut({ bosses: { [KEY]: true } });
  expect(ids(S)).toEqual(BASE);
  S.flags = { ['handover:' + KEY]: true };
  expect(ids(S)).toEqual([...BASE, 'plush:' + KEY]);
});

test('normalize keeps S.plushies, S.rematches and S.bosses under the test key (no version bump)', () => {
  add();
  const raw = { ...freshState(CFG.seed), bosses: { [KEY]: true }, plushies: { [KEY]: true }, rematches: { [KEY]: true }, flags: { ['nap:' + KEY]: true, ['handover:' + KEY]: true } };
  const S = normalize(raw, CFG.seed);
  expect(S.v).toBe(SAVE_VERSION);
  expect(S.plushies[KEY]).toBe(true);
  expect(S.rematches[KEY]).toBe(true);
  expect(S.bosses[KEY]).toBe(true);
  expect(S.flags['nap:' + KEY]).toBe(true);
  expect(loadSave(JSON.parse(JSON.stringify(raw)), CFG.seed).plushies[KEY]).toBe(true);
  // and with no def registered at all: a save never loses a key it does not know (S-024)
  delete BOSS_DEFS[KEY];
  expect(normalize(raw, CFG.seed).plushies[KEY]).toBe(true);
});

test('the rematch: available once napping, round(hpK × hpMax) HP, 60 gems once; it counts toward the tracker only', () => {
  add();
  const S = save({ bosses: { [KEY]: true }, coins: 5 });
  expect(rematch.available(S, KEY)).toBe(false);                     // beaten, not napping yet
  S.flags = { ['nap:' + KEY]: true };
  expect(rematch.available(S, KEY)).toBe(true);                      // no ending needed (that is the Catchers' rule)
  expect(rematch.available({ ...S, bosses: {} }, KEY)).toBe(false);
  expect(rematch.hp(KEY)).toBe(Math.round(1.25 * hpMax(DUMMY)));
  expect(rematch.hp(KEY)).toBe(50);
  expect(rematch.win(S, KEY)).toBe(60);
  expect(S.coins).toBe(65);
  expect(rematch.won(S, KEY)).toBe(true);
  expect(rematch.win(S, KEY)).toBe(0);
  expect(S.coins).toBe(65);
  expect(rematch.count(S)).toBe(1);
  expect(rematch.total()).toBe(4);
  expect(rematch.guardians(S)).toBe(0);
  // Elder Shellby's "every guardian" line still needs the three guardians
  const B = save({ ending: true, bosses: { ...ALL }, rematches: { woods: true, shores: true, [KEY]: true } });
  expect(rematch.count(B)).toBe(3);
  expect(cond(B, 'rematches>=3')).toBe(false);
  expect(say('shellby', B)).toContain('napping in their arenas again');
  const c = completion({ chests: [] }, B);
  expect([c.rematches.found, c.rematches.total]).toEqual([3, 4]);
});

test('S-061b: a def with `from`, a story flag, is in the tracker only once that flag is set or its boss is calmed', () => {
  add({ ...DUMMY, from: 'testAwake' });
  const all = { ending: true, bosses: { ...ALL }, plushies: { ...ALL }, rematches: { ...ALL } }, counts = (S) => { const c = completion({ chests: [] }, S); return [c.plushies.total, c.rematches.total, c.plushies.full, c.rematches.full]; };
  expect(counts(save(all))).toEqual([3, 3, true, true]);                                            // a finished island stays finished
  expect(counts(save({ ...all, flags: { testAwake: true } }))).toEqual([4, 4, false, false]);
  expect(counts(save({ ...all, bosses: { ...ALL, [KEY]: true } }))).toEqual([4, 4, false, false]);
  expect(counts(save({ ...all, bosses: { ...ALL, [KEY]: true }, plushies: { ...ALL, [KEY]: true }, rematches: { ...ALL, [KEY]: true } }))).toEqual([4, 4, true, true]);
  expect([plushieRows().length, rematch.total()]).toEqual([4, 4]);                                  // without a save: every def
});

test('the Catchers keep the shipped rematch rule with a def registered: after the ending only', () => {
  add();
  const S = save({ bosses: { ...ALL }, flags: { 'nap:woods': true } });
  for (const id of SEED_ORDER) expect(rematch.available(S, id)).toBe(false);
  S.ending = true;
  for (const id of SEED_ORDER) expect(rematch.available(S, id)).toBe(true);
  expect(Object.fromEntries(SEED_ORDER.map((id) => [id, rematch.hp(id)]))).toEqual({ woods: 60, peaks: 63, shores: 60 });
});

test('napOnLeave: leaving its realm after its handover sets nap:<key>; sits until then', () => {
  add();
  const S = save({ bosses: { [KEY]: true } });
  expect(rematch.sits(S, KEY)).toBe(true);
  expect(rematch.napOnLeave(S, 'sandbox')).toEqual([]);              // handover not played yet
  S.flags['handover:' + KEY] = true;
  expect(rematch.napOnLeave(S, 'home')).toEqual([]);                 // another realm
  expect(rematch.napOnLeave(S, 'sandbox')).toEqual([KEY]);
  expect(S.flags['nap:' + KEY]).toBe(true);
  expect(rematch.sits(S, KEY)).toBe(false);
  expect(rematch.napOnLeave(S, 'sandbox')).toEqual([]);              // once
  // a Catcher never naps this way, and a def without a handover naps once it is beaten
  const T = save({ bosses: { woods: true, [KEY]: true }, flags: { 'handover:woods': true } });
  add({ ...DUMMY, handover: undefined });
  expect(rematch.napOnLeave(T, 'home')).toEqual([]);
  expect(rematch.napOnLeave(T, 'sandbox')).toEqual([KEY]);
  expect(rematch.sits(save({ bosses: { woods: true } }), 'woods')).toBe(true);
  expect(rematch.sits(save({ bosses: { woods: true }, ending: true }), 'woods')).toBe(false);
});

test('handoverScene: the story-format steps for a def with three lines, keyed by the short key', () => {
  expect(shortKey(KEY)).toBe('dummy');
  expect(shortKey('woods')).toBe('woods');
  expect(handoverSceneId(DUMMY)).toBe('handover-dummy');
  expect(handoverSceneId({ id: 'woods', handover: { scene: 'handover-woods' } })).toBe('handover-woods');
  const s = handoverScene({ ...DUMMY, handover: { ...DUMMY.handover, title: 'A Dummy Says Hi' } });
  expect(s).toMatchObject({ id: 'handover-dummy', realm: 'sandbox', title: 'A Dummy Says Hi', start: 'event:BOSS_DEFEATED', when: ['boss:' + KEY, '!flag:handover:' + KEY], cast: { dummy: 'boss:' + KEY } });
  expect(s.steps.map((st) => Object.keys(st)[0] + ':' + (st.shot || st.anim || st.emit || st.wait || st.t || st.flag || ''))).toEqual([
    'shot:wide', 'pose:sitDizzy', 'emit:fx.dizzyStars', 'emit:sfx.bossSit', 'wait:1', 'shot:two',
    'say:home.handover.woods.1', 'say:home.handover.woods.2', 'pose:holdOut', 'say:home.handover.woods.3', 'shot:pov',
    'flag:handover:' + KEY, 'emit:item',
  ]);
  expect(s.steps[0]).toEqual({ shot: 'wide', at: 'boss:' + KEY, dur: 0.6, go: true });
  // Pip gone after its flag, before its end: the Field Notes list it all the same (nothing plays it again)
  expect([sceneSeen(s, {}), sceneSeen(s, { flags: { ['handover:' + KEY]: true } }), sceneSeen(s, { flags: { 'scene:handover-dummy': true } })]).toEqual([false, true, true]);
  expect(s.steps[5]).toMatchObject({ shot: 'two', at: 'boss:' + KEY, from: 'pip' });
  expect(s.steps.at(-1)).toEqual({ emit: 'item', id: 'lantern' });
  // the rewards: a Starseed's item-get, a dungeon entity opened, a flag
  const scene = (reward) => handoverScene({ ...DUMMY, handover: { ...DUMMY.handover, reward } }), last = (reward) => scene(reward).steps.at(-1);
  expect(last({ seed: 'woods' })).toEqual({ emit: 'item', id: 'seed:woods' });
  expect(last({ flag: 'beacon:pinewhistle' })).toEqual({ flag: 'beacon:pinewhistle' });
  // what it opens is looked at as it opens, and faced at the end (S-061a); all the save gets comes in one go, after the camera is there
  const o = scene({ open: 'door_boss', flag: 'calm' }), at = 'w:dungeon.ents.door_boss';
  expect(o.steps.slice(-7)).toEqual([{ say: 'dummy', t: 'home.handover.woods.3' }, { shot: 'front', at, dur: 0.6 }, { flag: 'handover:' + KEY }, { emit: 'open', id: 'door_boss' }, { flag: 'calm' }, { wait: 1.4 }, { shot: 'pov', dur: 0.4, go: true }]);
  expect([o.endFace, scene({ flag: 'calm' }).endFace]).toEqual([at, undefined]);
  expect(handoverScene({ ...DUMMY, name: 'Dum' }).title).toBe('Dum');
  expect(() => handoverScene({ ...DUMMY, handover: { lines: ['a'] } })).toThrow();
});
