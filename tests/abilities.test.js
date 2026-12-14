// Abilities (S-048; docs/roadmap/bible/systems.md#abilities): the registry, has() for stored and derived abilities, and
// a tool item's ability applied by items.give / cond give:. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { CFG } from '../js/data.js';
import { freshState } from '../js/save.js';
import { ABILITIES, DERIVED, has, abilityOf, itemOf } from '../js/abilities.js';
import { TOOL_ORDER, give, addItems, removeItems } from '../js/items.js';
import { apply, test as holds } from '../js/cond.js';
import { ABILITY_IDS } from '../js/content/registry.js';

const save = (patch = {}) => ({ ...freshState(CFG.seed), ...patch });

describe('the registry', () => {
  test('ten tool abilities, each from its tool item in systems\' table order, plus derived sword2, sword3 and boat', () => {
    expect(ABILITIES).toEqual({
      lantern: { from: 'lantern' }, glide: { from: 'glider' }, tide: { from: 'tide_bell' }, hook: { from: 'hook' },
      sunglass: { from: 'sunglass' }, dig: { from: 'mitts' }, starsong: { from: 'starsong' }, sling: { from: 'sling' },
      climb: { from: 'gloves' }, cloudstep: { from: 'cloudstep' },
    });
    expect(Object.values(ABILITIES).map((a) => a.from)).toEqual(TOOL_ORDER);
    expect(Object.keys(DERIVED)).toEqual(['sword2', 'sword3', 'boat']);
    expect([...ABILITY_IDS].sort()).toEqual([...Object.keys(ABILITIES), ...Object.keys(DERIVED)].sort());   // the content lint's ids
    expect(ABILITY_IDS.has('debug_float')).toBe(false);   // never in content
  });
  test('abilityOf / itemOf map tool items and abilities both ways; anything else is null', () => {
    expect(TOOL_ORDER.map(abilityOf)).toEqual(Object.keys(ABILITIES));
    expect(Object.keys(ABILITIES).map(itemOf)).toEqual(TOOL_ORDER);
    expect([abilityOf('potion'), abilityOf('sword'), itemOf('sword2'), itemOf('debug_float'), itemOf('nope')]).toEqual([null, null, null, null, null]);
  });
});

describe('has(S, id)', () => {
  test('a stored ability reads S.abilities[id] === true only', () => {
    expect(has(save(), 'glide')).toBe(false);
    expect(has(save({ abilities: { glide: true } }), 'glide')).toBe(true);
    for (const v of [1, 'true', {}, false]) expect(has(save({ abilities: { glide: v } }), 'glide')).toBe(false);
    expect([has(null, 'glide'), has(save(), 42), has({}, 'glide')]).toEqual([false, false, false]);
    expect(has(save({ abilities: { debug_float: true } }), 'debug_float')).toBe(true);   // a debug ability reads the same way
  });
  test('derived abilities compute from the save and ignore S.abilities', () => {
    expect(['sword2', 'sword3', 'boat'].map((id) => has(save(), id))).toEqual([false, false, false]);
    expect(['sword2', 'sword3'].map((id) => has(save({ swordLevel: 2 }), id))).toEqual([true, false]);
    expect(['sword2', 'sword3'].map((id) => has(save({ swordLevel: 3 }), id))).toEqual([true, true]);
    expect(has(save({ abilities: { sword2: true, boat: true } }), 'sword2')).toBe(false);
    expect([has(save({ flags: { ch14: true } }), 'boat'), has(save({ flags: { ch14: 1 } }), 'boat'), has(save({ flags: { ch14: 0 } }), 'boat')]).toEqual([true, true, false]);
  });
  test('the cond atom ability:<id> reads has()', () => {
    expect([holds(save({ swordLevel: 2 }), 'ability:sword2'), holds(save(), '!ability:sword2'), holds(save({ abilities: { hook: true } }), 'ability:hook')]).toEqual([true, true, true]);
  });
});

describe('a tool item applies its ability (items.give, S-035 left it a no-op)', () => {
  test('give of every tool sets the ability whose from is that item, once', () => {
    addItems(TOOL_ORDER.filter((id) => id !== 'lantern').map((id) => ({ id, kind: 'tool' })));
    try {
      const S = save();
      for (const id of TOOL_ORDER) expect(give(S, id).ability).toBe(abilityOf(id));
      expect(S.abilities).toEqual(Object.fromEntries(Object.keys(ABILITIES).map((k) => [k, true])));
      expect(give(S, 'hook').ability).toBeNull();
    } finally { removeItems(TOOL_ORDER.filter((id) => id !== 'lantern')); }
  });
  test('cond give: returns the ability event; a non-tool item gives none', () => {
    const S = save();
    expect(apply(S, 'give:lantern').map((e) => e.ev)).toEqual(['itemGet', 'ability', 'ITEM_BEAT']);
    addItems([{ id: 'test_key', kind: 'key' }]);
    try { expect(give(S, 'test_key')).toEqual({ added: 1, beat: false, ability: null }); } finally { removeItems(['test_key']); }
    expect(Object.keys(S.abilities)).toEqual(['lantern']);
  });
});
