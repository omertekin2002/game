// Miso's shop stock rules (js/data.js `shop`, PLUSHIES) and her plushie lines. Run with `bun test`.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { BOSSES, CFG, MISO_THORN, PLUSHIES, SHOP, shop } from '../js/data.js';
import { THORNS, gateFlag } from '../js/gates.js';
import { freshState } from '../js/save.js';
import { talkLines } from '../js/dialogue.js';
import { t as text } from '../js/text/index.js';
import '../js/cond.js';   // (hands data.js the condition test a row's `when` runs through)

const save = (patch = {}) => ({ ...freshState(CFG.seed), ...patch });
const ALL = { woods: true, shores: true, peaks: true };
// the heart and the sword sold: the shop is bought out
const boughtOut = (patch = {}) => save({ shopHeart: true, swordLevel: 2, maxHp: CFG.startHp + 2, ...patch });
// every thornvine ring cut: Miso's thornvine hint (S-013) is out of the way of her plushie lines
const CUT = Object.fromEntries(THORNS.map((t) => [gateFlag(t.id), true]));
const ids = (S) => shop.items(S).map((it) => it.id);
const BASE = ['potion', 'heart', 'sword'];

test('PLUSHIES: one per guardian in BOSSES order, the guardian sprite as icon, short copy', () => {
  expect(PLUSHIES.map((p) => p.boss)).toEqual(Object.keys(BOSSES));
  expect(new Set([...SHOP, ...PLUSHIES].map((it) => it.id)).size).toBe(SHOP.length + PLUSHIES.length);
  for (const p of PLUSHIES) {
    expect(p.icon).toBe(BOSSES[p.boss].key);
    expect(p.name).toBe(BOSSES[p.boss].name + ' plushie');
    for (const s of [p.desc, p.got]) expect(typeof s === 'string' && s.length > 0 && s.length <= 60).toBe(true);
  }
});

test('before the heart and the sword are both sold the shop lists exactly Potion, Heart Container, Shiny Sword', () => {
  for (const S of [
    save(), save({ bosses: ALL }), save({ bosses: ALL, ending: true, coins: 9999 }),
    save({ bosses: ALL, shopHeart: true }), save({ bosses: ALL, swordLevel: 2 }),
    save({ bosses: ALL, plushies: ALL }),   // even a save that holds plushie flags
  ]) {
    expect(ids(S)).toEqual(BASE);
    expect(shop.items(S).map((it) => it.name)).toEqual(['Potion', 'Heart Container', 'Shiny Sword']);
  }
  expect(shop.boughtOut(save({ shopHeart: true }))).toBe(false);
  expect(shop.boughtOut(save({ swordLevel: 2 }))).toBe(false);
  expect(shop.boughtOut(boughtOut())).toBe(true);
  expect(shop.boughtOut(undefined)).toBe(false);
});

test('once bought out, one plushie row per beaten guardian, after the base rows, in guardian order', () => {
  expect(ids(boughtOut())).toEqual(BASE);                                                     // no guardian beaten yet
  expect(ids(boughtOut({ bosses: { shores: true } }))).toEqual([...BASE, 'plush_shores']);
  expect(ids(boughtOut({ bosses: { peaks: true, woods: true } }))).toEqual([...BASE, 'plush_woods', 'plush_peaks']);
  expect(ids(boughtOut({ bosses: ALL }))).toEqual([...BASE, 'plush_woods', 'plush_shores', 'plush_peaks']);
  expect(ids(boughtOut({ bosses: { kraken: true, woods: 1 } }))).toEqual(BASE);           // only beaten (true) guardian ids
  // a bought plushie stays listed, sold out
  const S = boughtOut({ bosses: ALL, plushies: { shores: true } });
  expect(ids(S)).toHaveLength(6);
  expect(shop.items(S).map((it) => shop.state(it, S))).toEqual(['ok', 'sold', 'sold', 'ok', 'sold', 'ok']);
  // items() never hands out the shared table to be mutated
  shop.items(save()).push({ id: 'x' });
  expect(SHOP).toHaveLength(3);
});

test('shop.state and shop.check: ok, sold, full and poor', () => {
  const [potion, heart, sword] = SHOP, [pw, ps] = PLUSHIES;
  let S = save({ coins: 79 });
  expect([potion, heart, sword].map((it) => shop.state(it, S))).toEqual(['ok', 'ok', 'ok']);
  expect(shop.state(pw, S)).toBe('ok');
  expect(shop.check(potion, S)).toBe('ok');
  expect(shop.check(heart, S)).toBe('poor');
  expect(shop.check(pw, S)).toBe('poor');                 // 79 < 80
  expect(shop.check(pw, { ...S, coins: 80 })).toBe('ok');
  expect(shop.check(pw, { ...S, coins: undefined })).toBe('poor');
  S = save({ potions: CFG.potionMax, shopHeart: true, swordLevel: 2, coins: 999, plushies: { woods: true } });
  expect([potion, heart, sword, pw, ps].map((it) => shop.check(it, S))).toEqual(['full', 'sold', 'sold', 'sold', 'ok']);
  expect(shop.check(pw, { ...S, plushies: { woods: 1 } })).toBe('ok');   // only a true flag is bought
});

test('a plushie can be bought once: 80 gems, then sold out (the buy flow as ui.js / interact.js run it)', () => {
  const S = boughtOut({ bosses: ALL, coins: 200 });
  const buy = (it) => {   // ui.buySelected → interact.buy
    const why = shop.check(it, S);
    if (why !== 'ok') return why;
    S.coins -= it.price;
    S.plushies = { ...S.plushies, [it.boss]: true };
    return 'ok';
  };
  const [pw, ps, pp] = PLUSHIES;
  expect(buy(pw)).toBe('ok');
  expect(S.coins).toBe(120);
  expect(buy(pw)).toBe('sold');
  expect(S.coins).toBe(120);
  expect(buy(ps)).toBe('ok');
  expect(buy(pp)).toBe('poor');                           // 40 left
  expect(S.coins).toBe(40);
  expect(shop.plushies(S)).toBe(2);
  expect(shop.inStock(S)).toBe(1);
});

test('shop.plushies counts guardian ids set to true only; inStock counts the unbought rows on show', () => {
  expect(shop.plushies(save())).toBe(0);
  expect(shop.plushies(save({ plushies: { woods: true, kraken: true, peaks: 1 } }))).toBe(1);
  expect(shop.plushies({})).toBe(0);
  expect(shop.inStock(save({ bosses: ALL }))).toBe(0);                        // not bought out
  expect(shop.inStock(boughtOut({ bosses: { woods: true } }))).toBe(1);
  expect(shop.inStock(boughtOut({ bosses: ALL, plushies: { woods: true } }))).toBe(2);
  expect(shop.inStock(boughtOut({ bosses: ALL, plushies: ALL }))).toBe(0);
});

test("Miso's dialogue follows the shop (talkLines): plain until the shop is bought out, then one plushie line per state; her thornvine hint last", () => {
  const say = (S) => (talkLines('miso', S) || []).join(' ');
  expect(say(save())).toContain('Welcome to Miso');
  expect(say(save({ bosses: ALL, shopHeart: true }))).not.toContain('plushie');   // the shop is not bought out yet
  expect(say(boughtOut({ flags: CUT }))).toBe(say(save()));                       // bought out, no guardian beaten
  expect(say(save({ ending: true, bosses: ALL }))).toContain('Business is blooming too!');
  const states = [
    boughtOut({ bosses: { woods: true }, flags: CUT }),                             // in stock
    boughtOut({ bosses: ALL, plushies: { woods: true }, flags: CUT }),              // some bought
    boughtOut({ bosses: { woods: true }, plushies: { woods: true }, flags: CUT }),  // bought the only one in stock
    boughtOut({ bosses: ALL, plushies: ALL, ending: true, flags: CUT }),            // all three bought
  ].map(say);
  expect(new Set(states).size).toBe(4);
  expect(states[0]).toContain('80 gems');
  expect(states[3]).toContain('All three');
  expect(say(boughtOut())).toContain(MISO_THORN.text);                             // the Shiny Sword, a ring still uncut (S-013)
});

// Sir Rollo's row (S-061b), with every boss def registered as the game has them (js/boss/defs.js reads window and location)
describe('Sir Rollo\'s plushie', () => {
  const KEY = 'under_roots:rollo', NAMES = ['window', 'location'];
  let before = [];
  beforeAll(async () => {
    before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
    if (!globalThis.location) globalThis.location = { search: '' };
    if (!globalThis.window) globalThis.window = {};
    await import('../js/boss/defs.js');
  });
  afterAll(() => { for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } });
  const row = (S) => shop.items(S).find((it) => it.key === KEY);

  test('in stock once he is calmed and the shop is bought out, after the guardians\', and not before either', () => {
    expect(row(save({ bosses: { ...ALL, [KEY]: true } }))).toBeUndefined();                          // not bought out
    expect(row(boughtOut({ bosses: ALL }))).toBeUndefined();                                         // not calmed
    expect(row(boughtOut({ bosses: ALL, flags: { wennaAwake: true } }))).toBeUndefined();
    expect(ids(boughtOut({ bosses: { ...ALL, [KEY]: true } }))).toEqual([...BASE, 'plush_woods', 'plush_shores', 'plush_peaks', 'plush:' + KEY]);
    expect(row(boughtOut({ bosses: { [KEY]: true } }))).toMatchObject({ name: 'Sir Rollo plushie', price: 100, boss: KEY, desc: 'Rolls off the shelf if you look away. Stitched by Miso.' });
  });
  test('100 gems, once; it counts as a plushie, not among Miso\'s three guardians', () => {
    const S = boughtOut({ bosses: { ...ALL, [KEY]: true }, coins: 99 }), it = row(S);
    expect(shop.check(it, S)).toBe('poor');
    S.coins = 130;
    expect(shop.check(it, S)).toBe('ok');
    S.coins -= it.price; S.plushies = { ...S.plushies, [it.key]: true };   // interact.js buy
    expect(S.plushies).toEqual({ [KEY]: true });
    expect([shop.check(it, S), shop.plushies(S), shop.guardianPlushies(S)]).toEqual(['sold', 1, 0]);
  });
  test('Miso says that she has a new one, names no price that is not his, and says where a bought one is', () => {
    const said = (plushies, bosses = { ...ALL, [KEY]: true }) => talkLines('miso', boughtOut({ bosses, plushies, flags: { ...CUT, 'mem:miso:1': true } })).slice(1);
    const T = (k) => text('home.npc.miso.plush.' + k);
    expect(said(ALL)).toEqual([T('more')]);                                   // the three bought, his on sale
    expect(said({ ...ALL, [KEY]: true })).toEqual([T('all'), T('basket')]);     // nothing on sale any more
    expect(said({})).toEqual([T('any')]);                                      // none bought: his costs 100, theirs 80
    expect(T('any')).not.toMatch(/\d/);
    expect(said({ [KEY]: true })).toEqual([T('first'), T('basket')]);           // his alone: the others are 80 each
    expect(said({ [KEY]: true, woods: true })).toEqual([T('more'), T('basket')]);
    expect(said({}, ALL)).toEqual([T('first')]);                               // before he is calmed, as ever
    expect(said(ALL, ALL)).toEqual([T('all')]);
  });
  test('Elder Shellby says that he can be woken, once he naps, until he has been', () => {
    const line = text('home.npc.shellby.rematch.rollo'), has = (o) => talkLines('shellby', save({ ending: true, bosses: { ...ALL, [KEY]: true }, ...o })).includes(line), nap = { flags: { ['nap:' + KEY]: true } };
    expect([has({}), has(nap), has({ ...nap, rematches: ALL }), has({ ...nap, rematches: { [KEY]: true } })]).toEqual([false, true, true, false]);
  });
  test('and so they do after their line on the Lantern, which outranks their everyday ones: by then he has always been calmed', () => {
    const flags = { ...CUT, 'mem:miso:1': true, lanternGot: true, ['nap:' + KEY]: true }, bosses = { ...ALL, [KEY]: true }, N = (id, k) => text(`home.npc.${id}.${k}`);
    expect(talkLines('miso', boughtOut({ bosses, plushies: ALL, flags }))).toEqual([N('miso', 'ch7'), N('miso', 'plush.more')]);
    expect(talkLines('miso', boughtOut({ bosses, plushies: { ...ALL, [KEY]: true }, flags }))).toEqual([N('miso', 'ch7'), N('miso', 'plush.basket')]);
    const shellby = (rematches) => talkLines('shellby', save({ ending: true, bosses, rematches, flags: { ...flags, 'inst:1': true, 'inst:2': true, 'inst:3': true, 'mem:shellby:1': true } }));
    expect(shellby({})).toEqual([N('shellby', 'ch7'), N('shellby', 'rematch.nap'), N('shellby', 'rematch.rollo')]);
    expect(shellby({ ...ALL, [KEY]: true })).toEqual([N('shellby', 'ch7')]);
  });
});

test('the Heart Container is on her shelf whatever hearts the petals gave (S-072): sold once, never full', () => {
  const heart = SHOP.find((it) => it.id === 'heart');
  for (const maxHp of [CFG.startHp, 14, 26]) {
    expect(shop.state(heart, save({ maxHp, hp: maxHp, coins: 500 }))).toBe('ok');
    expect(shop.state(heart, save({ maxHp, hp: maxHp, coins: 500, shopHeart: true }))).toBe('sold');
  }
});
