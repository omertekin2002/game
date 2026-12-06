// Text tables and t() (js/text/index.js, S-032a; docs/roadmap/bible/systems.md#dialogue). Run with `bun test`.
// The text rules themselves (7a-7e) are the content lint's, in tests/content.test.js.
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { addText, allText, has, loadText, t } from '../js/text/index.js';
import { KEY_TOKENS, REALM_SHORTS, TEXT_ID, TEXT_PREFIXES, TEXT_VARS } from '../js/text/tokens.js';

// test ids live under `ui.spec.*`, so they cannot collide with a shipped table
addText({
  'ui.spec.plain': 'Hoo! A plain line.',
  'ui.spec.vars': 'Lanterns lit: {lit} of {total}. {n} left, {name}.',
  'ui.spec.keys': 'Press {interact} to talk, {n} times. {jump} hops.',
  'ui.spec.twice': '{n} and {n} again; {boss} waits.',
});

describe('t(id, vars)', () => {
  test('returns the text, and the text unchanged without vars', () => {
    expect(t('ui.spec.plain')).toBe('Hoo! A plain line.');
    expect(t('ui.spec.vars')).toBe('Lanterns lit: {lit} of {total}. {n} left, {name}.');
    expect(t('ui.spec.vars', null)).toBe('Lanterns lit: {lit} of {total}. {n} left, {name}.');
  });
  test('fills each {name} vars has as its own key; numbers become String(n); the rest stay', () => {
    expect(t('ui.spec.vars', { lit: 3, total: 12, n: 0, name: 'Wenna' })).toBe('Lanterns lit: 3 of 12. 0 left, Wenna.');
    expect(t('ui.spec.vars', { lit: 1.5 })).toBe('Lanterns lit: 1.5 of {total}. {n} left, {name}.');
    expect(t('ui.spec.twice', { n: 2, boss: 'Mosmantle' })).toBe('2 and 2 again; Mosmantle waits.');
    const inherited = Object.create({ lit: 9 });   // only own keys fill
    expect(t('ui.spec.vars', inherited)).toBe('Lanterns lit: {lit} of {total}. {n} left, {name}.');
    expect(t('ui.spec.vars', { lit: null, total: undefined })).toBe('Lanterns lit: {lit} of {total}. {n} left, {name}.');
  });
  test('leaves key tokens for fmtKeys, even when vars names one', () => {
    expect(t('ui.spec.keys', { n: 2 })).toBe('Press {interact} to talk, 2 times. {jump} hops.');
    expect(t('ui.spec.keys', { n: 2, interact: 'E', jump: 'Space' })).toBe('Press {interact} to talk, 2 times. {jump} hops.');
  });
  test('a missing id returns the id itself and never throws', () => {
    expect(t('home.nobody.said.this')).toBe('home.nobody.said.this');
    expect(t('home.nobody.said.this', { n: 1 })).toBe('home.nobody.said.this');
    expect(() => t(undefined)).not.toThrow();
    expect(t(undefined)).toBe('undefined');
  });
});

describe('a missing id under ?debug', () => {
  let warn, saved;
  beforeEach(() => { saved = globalThis.G; warn = spyOn(console, 'warn').mockImplementation(() => {}); });
  afterEach(() => { warn.mockRestore(); if (saved === undefined) delete globalThis.G; else globalThis.G = saved; });

  test('warns once per missing id when ?debug=1 is on (G.debugAllowed)', () => {
    globalThis.G = { debugAllowed: true };
    t('home.missing.a'); t('home.missing.a'); t('home.missing.a', { n: 1 });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]).toEqual(['[Starseed] missing text id', 'home.missing.a']);
    t('home.missing.b');
    expect(warn).toHaveBeenCalledTimes(2);
    t('ui.spec.plain');   // a known id never warns
    expect(warn).toHaveBeenCalledTimes(2);
  });
  test('stays quiet without ?debug=1, or with no G at all', () => {
    globalThis.G = { debugAllowed: false };
    expect(t('home.missing.quiet')).toBe('home.missing.quiet');
    delete globalThis.G;
    expect(t('home.missing.quiet')).toBe('home.missing.quiet');
    expect(warn).not.toHaveBeenCalled();
    globalThis.G = { debugAllowed: true };   // not warned yet, so it warns now
    t('home.missing.quiet');
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('addText, has, allText, loadText', () => {
  test('addText merges a table; the same id with the same text again is fine', () => {
    expect(has('ui.spec.added')).toBe(false);
    expect(addText({ 'ui.spec.added': 'One.', 'ui.spec.added2': 'Two.' })).toBe(2);
    expect(has('ui.spec.added')).toBe(true);
    expect(addText({ 'ui.spec.added': 'One.' })).toBe(1);
    expect(t('ui.spec.added2')).toBe('Two.');
  });
  test('a duplicate id with different text throws, and the table that tried adds nothing', () => {
    expect(() => addText({ 'ui.spec.fresh': 'New.', 'ui.spec.plain': 'Another plain line.' })).toThrow(/duplicate id ui\.spec\.plain/);
    expect(t('ui.spec.plain')).toBe('Hoo! A plain line.');
    expect(has('ui.spec.fresh')).toBe(false);
  });
  test('a table that is not an object of strings throws', () => {
    for (const bad of [null, 'text', ['a'], { 'ui.spec.num': 3 }]) expect(() => addText(bad)).toThrow(TypeError);
  });
  test('allText is a copy of every id, the core tables included', () => {
    const all = allText();
    expect(all['ui.test.dialogue']).toBe('Hoo! This line came from a table.');
    expect(all['ui.spec.plain']).toBe('Hoo! A plain line.');
    all['ui.spec.plain'] = 'changed';
    expect(t('ui.spec.plain')).toBe('Hoo! A plain line.');
  });
  test('loadText(\'home\') resolves and ui.test.dialogue is there afterwards', async () => {
    expect(await loadText('home')).toBe(112);   // S-033a: Shellby, Ribbit and Miso (43); S-033b: Clover, Hoot, Digby, the star, the memory lines (51); S-034: the handover and Catcher Talk lines (18)
    expect(has('ui.test.dialogue')).toBe(true);
    expect(await loadText('ui')).toBe(54);    // the test line (S-032b); S-037a: the journal's 20 (ui.journal.*, ui.pause.journal, ui.map.tab.map, ui.realm.home, hoot.margin.quests.1); S-037b: the Items tab's 9 (8 ui.journal.*, hoot.margin.items.1); S-038a: the Lore tab's 11 (10 ui.lore.*, hoot.margin.lore.1); S-038b: Ask the Tree's 5 (ui.ask.*); S-046: the Bestiary tab's 8 (7 ui.best.*, hoot.margin.bestiary.1)
    expect(t('ui.test.dialogue')).toBe('Hoo! This line came from a table.');
  });
  test('loadText rejects a missing table and a name that is not a bare table name', async () => {
    await expect(loadText('nowhere')).rejects.toThrow();
    for (const bad of ['../index', 'en/home', 'Home', '', null]) await expect(loadText(bad)).rejects.toThrow(/bad table name/);
  });
});

describe('the token lists (js/text/tokens.js)', () => {
  test('KEY_TOKENS is exactly what js/hud/keys.js formats: its header comment\'s tokens plus its ALIAS', () => {
    const src = readFileSync(new URL('../js/hud/keys.js', import.meta.url), 'utf8');
    const header = src.slice(0, src.indexOf('\nimport '));
    const alias = src.match(/const ALIAS = \{([^}]*)\}/)[1];
    const formatted = new Set([...[...header.matchAll(/\{([a-zA-Z]+)\}/g)].map((m) => m[1]), ...[...alias.matchAll(/(\w+):/g)].map((m) => m[1])]);
    expect([...formatted].sort()).toEqual([...KEY_TOKENS].sort());
    expect(new Set(KEY_TOKENS).size).toBe(KEY_TOKENS.length);
  });
  test('TEXT_VARS never shadow a key token; the prefixes are the 16 realm shorts plus the shared tables', () => {
    expect(TEXT_VARS.filter((v) => KEY_TOKENS.includes(v))).toEqual([]);
    expect(REALM_SHORTS).toHaveLength(16);
    expect(TEXT_PREFIXES).toEqual([...REALM_SHORTS, 'qt', 'ht', 'qj', 'ui', 'hoot', 'lore', 'side', 'item', 'best']);
    expect(new Set(TEXT_PREFIXES).size).toBe(TEXT_PREFIXES.length);
  });
  test('TEXT_ID', () => {
    for (const id of ['ui.test.dialogue', 'cc.wick.chart.1', 'home.npc.hoot.calmed.1', 'qt.mq-ch8', 'a.b.c.d.e.f.g', 'best.Mos_mantle']) expect({ id, ok: TEXT_ID.test(id) }).toEqual({ id, ok: true });
    for (const id of ['ui', 'Ui.test', '1ui.test', 'ui..test', 'ui.test.', 'ui.te st', 'ui.test.dialogue:1', 'a.b.c.d.e.f.g.h', '.ui.test']) expect({ id, ok: TEXT_ID.test(id) }).toEqual({ id, ok: false });
  });
});
