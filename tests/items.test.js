// js/items.js (S-035a): the registry, give / take / has / count / owned, equip / equipped and the stack-cap rule.
import { describe, expect, test } from 'bun:test';
import { CFG, SEEDS } from '../js/data.js';
import { freshState } from '../js/save.js';
import { ITEM_IDS } from '../js/content/registry.js';
import { matchFlag } from '../js/content/flags.js';
import { has as hasText, t } from '../js/text/index.js';
import {
  EQUIPPABLE, EQUIP_FLAG, ITEMS, ITEM_SECTIONS, KINDS, TOOL_ORDER, addItems, count, equip, equipped, give, has, item, itemText, journalItems, owned,
  removeItems, sectionOf, take, takeable,
} from '../js/items.js';

const save = (patch = {}) => ({ ...freshState(CFG.seed), ...patch });

describe('the registry', () => {
  test('kinds, the tool order and the equippable tools are systems.md#items-tools', () => {
    expect(KINDS).toEqual(['tool', 'key', 'delivery', 'consumable', 'upgrade', 'furnishing', 'trim', 'view']);
    expect(TOOL_ORDER).toEqual(['lantern', 'glider', 'tide_bell', 'hook', 'sunglass', 'mitts', 'starsong', 'sling', 'gloves', 'cloudstep']);
    expect(EQUIPPABLE).toEqual(['lantern', 'tide_bell', 'hook', 'sunglass', 'mitts', 'starsong', 'sling']);
    expect(EQUIPPABLE.every((id) => TOOL_ORDER.includes(id))).toBe(true);
  });
  test('this step registers the Lantern, the potion, the sword and the three Starseeds', () => {
    expect(Object.keys(ITEMS)).toEqual(['lantern', 'potion', 'sword', 'seed_woods', 'seed_peaks', 'seed_shores']);
    expect(item('lantern')).toMatchObject({ kind: 'tool', icon: 'icons_items:lantern', stack: 1, beat: true, tool: 1 });
    expect(item('potion')).toMatchObject({ kind: 'view', view: 'potions', icon: 'ui_icons:potion', stack: CFG.potionMax });
    expect(item('sword')).toMatchObject({ kind: 'view', view: 'swordLevel', icon: 'ui_icons:sword_shiny' });
    expect(['seed_woods', 'seed_peaks', 'seed_shores'].map((id) => [item(id).icon, item(id).show])).toEqual([
      ['sprites:seed_forest', 'carried:woods'], ['sprites:seed_frost', 'carried:peaks'], ['sprites:seed_sea', 'carried:shores']]);
    expect(TOOL_ORDER.indexOf('lantern') + 1).toBe(item('lantern').tool);
    expect(item('nope')).toBe(null);
    for (const id of Object.keys(ITEMS)) expect(ITEM_IDS.get(id)).toEqual({ stack: ITEMS[id].stack, kind: ITEMS[id].kind });
  });
  test('every name, desc and stat is a text id; the seed names are SEEDS[id].name, the potion and Shiny Sword lines the shop\'s', () => {
    for (const it of Object.values(ITEMS)) for (const part of ['name', 'desc', 'stat']) if (it[part]) expect(hasText(it[part])).toBe(true);
    for (const k of ['woods', 'peaks', 'shores']) expect(t(`item.seed_${k}.name`)).toBe(SEEDS[k].name);
    expect([t('item.lantern.name'), t('item.lantern.stat'), t('item.potion.stat', { n: 2 })]).toEqual(['Glowbud Lantern', 'Light: 6 m', 'Carried: 2']);
    expect(t('item.potion.desc')).toBe('Heals every heart. Carry up to 3.');
    expect(t('item.sword.desc.2')).toBe('Double damage, longer reach, extra sparkly.');
  });
  test('itemText: the sword reads its level-2 ids once it is the Shiny Sword', () => {
    expect(['name', 'desc', 'stat'].map((p) => t(itemText(save(), 'sword', p)))).toEqual(['Pip\'s Sword', 'A little steel sword. Swing, swing, then a big chop.', 'Reach: 1.6 m']);
    expect(['name', 'desc', 'stat'].map((p) => t(itemText(save({ swordLevel: 2 }), 'sword', p)))).toEqual(['Shiny Sword', 'Double damage, longer reach, extra sparkly.', 'Reach: 2.0 m']);
    expect([itemText(save(), 'lantern', 'name'), itemText(save(), 'seed_woods', 'stat'), itemText(save(), 'nope', 'name')]).toEqual(['item.lantern.name', null, null]);
  });
  test('addItems refuses a bad entry, an unknown kind, a duplicate id and a view item with no field', () => {
    expect(() => addItems([{ id: 'Bad Id', kind: 'key' }])).toThrow(/bad entry/);
    expect(() => addItems([{ id: 'test_x', kind: 'gadget' }])).toThrow(/unknown kind/);
    expect(() => addItems([{ id: 'lantern', kind: 'tool' }])).toThrow(/duplicate/);
    expect(() => addItems([{ id: 'test_v', kind: 'view' }])).toThrow(/names no field/);
    expect(item('test_x')).toBe(null);
  });
  test('stack defaults: 1 for a tool or key item, else 999', () => {
    addItems([{ id: 'test_tool', kind: 'tool' }, { id: 'test_key', kind: 'key' }, { id: 'test_bun', kind: 'consumable' }]);
    try {
      expect(['test_tool', 'test_key', 'test_bun'].map((id) => item(id).stack)).toEqual([1, 1, 999]);
      expect(item('test_key').name).toBe('item.test_key.name');
    } finally { removeItems(['test_tool', 'test_key', 'test_bun']); }
    expect(ITEM_IDS.has('test_tool')).toBe(false);
  });
});

describe('give / take / has / count', () => {
  test('give caps at the stack and returns { added, beat }; the beat plays only for a new item', () => {
    const S = save();
    expect(give(S, 'lantern')).toEqual({ added: 1, beat: true });
    expect(give(S, 'lantern', 3)).toEqual({ added: 0, beat: false });
    expect([S.items.lantern, count(S, 'lantern'), has(S, 'lantern')]).toEqual([1, 1, true]);
    addItems([{ id: 'test_bun', kind: 'consumable', stack: 5 }]);
    try {
      expect(give(S, 'test_bun', 3)).toEqual({ added: 3, beat: false });
      expect(give(S, 'test_bun', 4)).toEqual({ added: 2, beat: false });
      expect(count(S, 'test_bun')).toBe(5);
    } finally { removeItems(['test_bun']); }
  });
  test('give refuses a view item and a bad count; an unknown id is stored with the save\'s 999 cap', () => {
    const S = save({ potions: 1 });
    expect([give(S, 'potion'), give(S, 'sword'), give(S, 'seed_woods'), give(S, 'lantern', 0), give(S, 'lantern', 1.5)]).toEqual(Array(5).fill({ added: 0, beat: false }));
    expect([S.items, S.potions, S.swordLevel, S.seeds.woods]).toEqual([{}, 1, 1, 0]);
    expect(give(S, 'spoon', 1200)).toEqual({ added: 999, beat: false });
    expect(count(S, 'spoon')).toBe(999);
  });
  test('take works only for consumable and delivery items (tone rule 7) and returns the number taken', () => {
    addItems([{ id: 'test_bun', kind: 'consumable', stack: 9 }, { id: 'test_parcel', kind: 'delivery' }, { id: 'test_key', kind: 'key' }, { id: 'test_trim', kind: 'trim' }]);
    try {
      const S = save({ potions: 2, items: { lantern: 1, test_bun: 4, test_parcel: 1, test_key: 1, test_trim: 1, spoon: 2 } });
      expect(['test_bun', 'test_parcel', 'test_key', 'test_trim', 'lantern', 'potion', 'spoon'].map(takeable)).toEqual([true, true, false, false, false, false, false]);
      expect([take(S, 'test_bun', 3), take(S, 'test_bun', 3), take(S, 'test_bun')]).toEqual([3, 1, 0]);
      expect(take(S, 'test_parcel')).toBe(1);
      expect([take(S, 'lantern'), take(S, 'test_key'), take(S, 'test_trim'), take(S, 'potion'), take(S, 'spoon'), take(S, 'test_bun', -1)]).toEqual([0, 0, 0, 0, 0, 0]);
      expect([S.items, S.potions]).toEqual([{ lantern: 1, test_key: 1, test_trim: 1, spoon: 2 }, 2]);   // 0 is no entry
    } finally { removeItems(['test_bun', 'test_parcel', 'test_key', 'test_trim']); }
  });
  test('count of a view item reads its v6 field: potions, the sword level, a carried (not placed) Starseed', () => {
    const S = save({ potions: 2, swordLevel: 2, seeds: { woods: 1, peaks: 2, shores: 0 } });
    expect(['potion', 'sword', 'seed_woods', 'seed_peaks', 'seed_shores'].map((id) => count(S, id))).toEqual([2, 2, 1, 0, 0]);
    expect(['potion', 'seed_peaks'].map((id) => has(S, id))).toEqual([true, false]);
    expect(count({ potions: 7 }, 'potion')).toBe(CFG.potionMax);
    expect([count({}, 'potion'), count({}, 'lantern'), count({ items: { lantern: 'x' } }, 'lantern')]).toEqual([0, 0, 0]);
  });
  test('the stack cap is applied when read, never by rewriting the save', () => {
    const S = save({ items: { lantern: 3 } });
    expect([count(S, 'lantern'), has(S, 'lantern'), S.items.lantern]).toEqual([1, true, 3]);
    expect(give(S, 'lantern')).toEqual({ added: 0, beat: false });
    expect(S.items.lantern).toBe(3);
  });
  test('owned: stored items with a count, then view items with a count whose show condition holds, in registry order', () => {
    expect(owned(save())).toEqual(['sword']);   // the starter sword; no potions, nothing carried
    const S = save({ potions: 1, seeds: { woods: 2, peaks: 1, shores: 1 }, items: { lantern: 1, spoon: 3 } });
    expect(owned(S)).toEqual(['lantern', 'potion', 'sword', 'seed_peaks', 'seed_shores']);   // unknown ids are kept, not listed
  });
});

describe('equip / equipped (the choice flag `equip`, steps R7)', () => {
  test('the flag is registered as a rewritable choice', () => {
    expect(EQUIP_FLAG).toBe('equip');
    expect(matchFlag('equip')).toMatchObject({ key: 'equip', kind: 'choice', rewritable: true });
  });
  test('equip sets the tool number for an owned equippable tool, and returns false otherwise', () => {
    const S = save();
    expect([equip(S, 'lantern'), equipped(S), S.flags.equip]).toEqual([false, null, undefined]);   // not owned
    S.items.lantern = 1;
    expect([equip(S, 'lantern'), equipped(S), S.flags.equip]).toEqual([true, 'lantern', 1]);
    S.items.glider = 1;
    expect([equip(S, 'glider'), equip(S, 'potion'), equip(S, 'spoon'), S.flags.equip]).toEqual([false, false, false, 1]);   // passive, view, unknown
  });
  test('equipped reads null for no flag, a bad number, a passive tool or a tool not owned', () => {
    expect([{}, { flags: {} }, { flags: { equip: 0 } }, { flags: { equip: 11 } }, { flags: { equip: 'x' } }, { flags: { equip: 1 } },
      { flags: { equip: 2 }, items: { glider: 1 } }].map(equipped)).toEqual(Array(7).fill(null));
    expect(equipped({ flags: { equip: 1 }, items: { lantern: 1 } })).toBe('lantern');
  });
  test('the first equippable tool given is equipped; a later one is not', () => {
    addItems([{ id: 'hook', kind: 'tool', tool: 4 }, { id: 'glider', kind: 'tool', tool: 2 }]);
    try {
      const S = save();
      give(S, 'glider');   // passive: never equipped
      expect(equipped(S)).toBe(null);
      give(S, 'hook');
      expect([equipped(S), S.flags.equip]).toEqual(['hook', 4]);
      give(S, 'lantern');
      expect(equipped(S)).toBe('hook');
      expect(equip(S, 'lantern')).toBe(true);
      expect(equipped(S)).toBe('lantern');
    } finally { removeItems(['hook', 'glider']); }
  });
});

describe('the journal\'s Items tab (S-037b)', () => {
  test('sections: view items go where their field belongs; a furnishing is not listed', () => {
    expect(ITEM_SECTIONS).toEqual(['tools', 'key', 'consumables', 'upgrades', 'keepsakes']);
    expect(['lantern', 'potion', 'sword', 'seed_woods'].map((id) => sectionOf(item(id)))).toEqual(['tools', 'consumables', 'upgrades', 'key']);
    expect(['key', 'delivery', 'consumable', 'upgrade', 'trim', 'furnishing'].map((kind) => sectionOf({ kind }))).toEqual(['key', 'key', 'consumables', 'upgrades', 'keepsakes', null]);
    expect(sectionOf(null)).toBe(null);
  });
  test('a fresh save: ten empty tool slots, the potion (0 carried) and the sword; no seed', () => {
    const L = journalItems(save({ potions: 0 }));
    expect(L.tools).toEqual(Array(10).fill(null));
    expect(L).toMatchObject({ key: [], consumables: ['potion'], upgrades: ['sword'], keepsakes: [] });
    expect(t(itemText(save({ potions: 0 }), 'potion', 'stat'), { n: count(save({ potions: 0 }), 'potion') })).toBe('Carried: 0');
  });
  test('carried Starseeds are key items (placed ones are not); the Lantern fills tool slot 1', () => {
    const S = save({ potions: 2, swordLevel: 2, seeds: { woods: 2, peaks: 1, shores: 1 } });
    give(S, 'lantern');
    const L = journalItems(S);
    expect(L.tools[0]).toBe('lantern');
    expect(L.tools.slice(1)).toEqual(Array(9).fill(null));
    expect(L.key).toEqual(['seed_peaks', 'seed_shores']);
    expect([count(S, 'potion'), t(itemText(S, 'sword', 'name'))]).toEqual([2, 'Shiny Sword']);
  });
  test('stored key, delivery, consumable, upgrade and trim items are listed once owned, in registry order', () => {
    const ids = ['t-key', 't-parcel', 't-bun', 't-boots', 't-trim', 't-chair'];
    addItems([{ id: 't-key', kind: 'key' }, { id: 't-parcel', kind: 'delivery' }, { id: 't-bun', kind: 'consumable' },
      { id: 't-boots', kind: 'upgrade' }, { id: 't-trim', kind: 'trim' }, { id: 't-chair', kind: 'furnishing' }]);
    try {
      const S = save();
      expect(journalItems(S)).toMatchObject({ key: [], keepsakes: [] });
      for (const id of ids) give(S, id);
      expect(journalItems(S)).toMatchObject({ key: ['t-key', 't-parcel'], consumables: ['potion', 't-bun'], upgrades: ['sword', 't-boots'], keepsakes: ['t-trim'] });
    } finally { removeItems(ids); }
  });
});
