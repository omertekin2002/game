// S-046: the Bestiary's pure rules (js/bestiary.js), its text and card keys, and the save shape it writes (R1). The boss
// defs are registered by js/boss/defs.js, which loads the boss modules (Three.js), so the globals they read are stubbed
// as tests/creatures.test.js does. Run with `bun test`.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ENEMY } from '../js/data.js';
import { BEST_MAX, bestKey, bump, count, entries, markSeen, seen, tally } from '../js/bestiary.js';
import { BOSS_DEFS } from '../js/boss/rules.js';
import { freshState, normalize } from '../js/save.js';
import { has } from '../js/text/index.js';
import { nearestLive } from '../js/bestiary-mod.js';

const ROOT = join(import.meta.dir, '..');
const NAMES = ['location', 'window'];
let before;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  await import('../js/boss/defs.js');
});
afterAll(() => { for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } });

const SPECIES = ['slime', 'mushroom', 'bat', 'bee', 'crab', 'snowpuff', 'dimling', 'sizzle_beetle', 'coco_clonk'];
const GUARDIANS = ['woods', 'peaks', 'shores'], ROLLO = 'under_roots:rollo';   // BOSS_DEFS order (SEED_ORDER), then Sir Rollo (S-061a)

describe('entries()', () => {
  test('nine creatures in ENEMY order, then four guardians in BOSS_DEFS order', () => {
    const E = entries();
    expect(E.map((e) => e.key)).toEqual([...SPECIES, ...GUARDIANS, ROLLO]);
    expect(E.map((e) => e.kind)).toEqual([...SPECIES.map(() => 'enemy'), ...[...GUARDIANS, ROLLO].map(() => 'boss')]);
    expect(E.find((e) => e.key === 'slime')).toEqual({ key: 'slime', kind: 'enemy', name: 'Jelly Slime', card: 'card_slime', lands: ['home'], hoot: 'best.slime.hoot', clover: 'best.slime.clover' });
    expect(E.find((e) => e.key === 'woods')).toEqual({ key: 'woods', kind: 'boss', name: 'Grumble Shroom', card: 'card_boss_shroom', lands: ['home'], hoot: 'best.woods.hoot', clover: 'best.woods.clover' });
    expect(E.filter((e) => e.kind === 'boss').map((e) => e.card)).toEqual(['card_boss_shroom', 'card_boss_frost', 'card_boss_crab', 'card_boss_rollo']);
    expect(E.at(-1)).toEqual({ key: ROLLO, kind: 'boss', name: 'Sir Rollo', card: 'card_boss_rollo', lands: ['under_roots'], hoot: 'best.rollo.hoot', clover: 'best.rollo.clover' });
  });
  test('S-058, S-061a: a save lists the Dimling and Sir Rollo once Wenna is awake, or once Pip has met one; the counter goes with it', () => {
    const keys = (S) => entries(S).map((e) => e.key), S = freshState();
    expect(keys(S)).toEqual([...SPECIES.slice(0, 6), ...GUARDIANS]);
    expect(keys({ ...S, flags: { wennaAwake: 1 } })).toEqual([...SPECIES.slice(0, 7), ...GUARDIANS, ROLLO]);
    markSeen(S, 'dimling');
    expect(keys(S)).toContain('dimling');
    expect(tally(S)).toEqual({ n: 0, total: 10 });
    bump(S, ROLLO);
    expect(keys(S)).toEqual([...SPECIES.slice(0, 7), ...GUARDIANS, ROLLO]);
    expect(tally(S)).toEqual({ n: 1, total: 11 });
  });
  test('S-089: Duskwick\'s two are listed once chapter 8 is done, or one by one as Pip meets them; their page names the land', () => {
    const keys = (S) => entries(S).map((e) => e.key), S = { ...freshState(), flags: { wennaAwake: 1, ch7: 1 } };
    expect(keys(S)).toEqual([...SPECIES.slice(0, 7), ...GUARDIANS, ROLLO]);
    expect(keys({ ...S, flags: { wennaAwake: 1, ch8: 1 } })).toEqual([...SPECIES, ...GUARDIANS, ROLLO]);
    bump(S, 'coco_clonk');
    expect(keys(S)).toEqual([...SPECIES.slice(0, 7), 'coco_clonk', ...GUARDIANS, ROLLO]);
    expect(tally(S)).toEqual({ n: 1, total: 12 });
    expect(entries().find((e) => e.key === 'sizzle_beetle')).toEqual({ key: 'sizzle_beetle', kind: 'enemy', name: 'Sizzle Beetle', card: 'card_sizzle_beetle', lands: ['duskwick'], hoot: 'best.sizzle_beetle.hoot', clover: 'best.sizzle_beetle.clover' });
    for (const l of ['home', 'duskwick']) expect(has('ui.realm.' + l)).toBe(true);
  });
  test('leaves out the debug test species and a boss def without a bestiary page', () => {
    ENEMY.test_kiter = { name: 'Test Kiter', realm: 'debug' };
    BOSS_DEFS['test:dummy'] = { id: 'test:dummy', realm: 'sandbox', name: 'Test Dummy' };
    try {
      const keys = entries().map((e) => e.key);
      expect(keys).not.toContain('test_kiter');
      expect(keys).not.toContain('test:dummy');
      expect(bestKey('test_kiter')).toBe(null);
      expect(bestKey({ id: 'test:dummy' })).toBe(null);
    } finally { delete ENEMY.test_kiter; delete BOSS_DEFS['test:dummy']; }
  });
  test('every entry\'s text exists, and every card is a 384² webp ≤ 40 KB', () => {
    const src = readFileSync(join(ROOT, 'assets', 'manifest.js'), 'utf8');
    for (const e of entries()) {
      expect(has(e.hoot)).toBe(true);
      expect(has(e.clover)).toBe(true);
      // home's and the bosses' are core; a land's creatures are in its bundle, tagged (art-audio.md#cards)
      const land = e.lands[0] === 'home' || e.kind === 'boss' ? null : e.lands[0];
      const m = src.match(new RegExp(`\\b${e.card}: \\{ src: '([^']+)'${land ? `, realm: '${land}'` : ''} \\}`));
      expect(m && m[1]).toBe(land ? `assets/realms/${land}/ui/${e.card}.webp` : `assets/ui/cards/${e.card}.webp`);
      const b = readFileSync(join(ROOT, m[1]));
      expect(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12)).toBe('RIFFWEBP');
      expect(statSync(join(ROOT, m[1])).size).toBeLessThanOrEqual(40 * 1024);
      // VP8 (lossy) frame header: width and height at bytes 26-29 (14 bits each)
      expect(b.toString('latin1', 12, 16)).toBe('VP8 ');
      expect([b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]).toEqual([384, 384]);
    }
  });
});

describe('seen, count, markSeen, bump (R1: { <key>: n })', () => {
  test('markSeen sets 0 once and keeps a count; seen is the key being present', () => {
    const S = freshState();
    expect(seen(S, 'slime')).toBe(false);
    expect(count(S, 'slime')).toBe(0);
    expect(markSeen(S, 'slime')).toBe(true);
    expect(S.bestiary).toEqual({ slime: 0 });
    expect(seen(S, 'slime')).toBe(true);
    expect(markSeen(S, 'slime')).toBe(false);
    expect(bump(S, 'slime')).toBe(1);
    expect(markSeen(S, 'slime')).toBe(false);
    expect(count(S, 'slime')).toBe(1);
  });
  test('bump counts from absent (and marks seen) and caps at 9999', () => {
    const S = { bestiary: {} };
    expect(bump(S, 'woods')).toBe(1);
    expect(seen(S, 'woods')).toBe(true);
    S.bestiary.woods = BEST_MAX - 1;
    expect(bump(S, 'woods')).toBe(BEST_MAX);
    expect(bump(S, 'woods')).toBe(BEST_MAX);
    expect(S.bestiary.woods).toBe(9999);
    const T = {};
    expect(bump(T, 'bat')).toBe(1);
    expect(T.bestiary).toEqual({ bat: 1 });
  });
  test('tally counts entries poofed or calmed at least once, of the nine of Act I', () => {
    const S = freshState();
    markSeen(S, 'bee'); bump(S, 'slime'); bump(S, 'shores');
    expect(tally(S)).toEqual({ n: 2, total: 9 });
  });
  test('what it writes stays inside v8\'s normalize: integers 0-9999 kept, the rest dropped', () => {
    const S = freshState();
    markSeen(S, 'bat'); bump(S, 'crab'); bump(S, 'woods');
    S.bestiary.peaks = BEST_MAX;
    const N = normalize(JSON.parse(JSON.stringify(S)));
    expect(N.bestiary).toEqual({ bat: 0, crab: 1, woods: 1, peaks: 9999 });
    const bad = normalize({ ...JSON.parse(JSON.stringify(S)), bestiary: { slime: 12000, bee: -1, bat: 1.5, crab: 'x', mushroom: 3 } });
    expect(bad.bestiary).toEqual({ slime: 9999, mushroom: 3 });
  });
  test('bestKey: an enemy by its type, a boss by its def id, nothing else', () => {
    expect(bestKey({ type: 'crab' })).toBe('crab');
    expect(bestKey({ id: 'shores' })).toBe('shores');
    expect(bestKey('peaks')).toBe('peaks');
    expect(bestKey('nope')).toBe(null);
    expect(bestKey({ id: 'shellby' })).toBe(null);
    expect(bestKey(null)).toBe(null);
  });
});

describe('the recording module\'s approach check', () => {
  const at = (x, z, o = {}) => ({ type: 'slime', hp: 2, pos: { x, z }, ...o });
  test('nearestLive: the nearest live enemy within 6 m, skipping poofed ones', () => {
    const far = at(7, 0), near = at(3, 0), nearer = at(0, 2, { removed: true }), dead = at(1, 0, { hp: 0 });
    expect(nearestLive([far], 0, 0)).toBe(null);
    expect(nearestLive([far, near, nearer, dead], 0, 0)).toBe(near);
    expect(nearestLive([at(6, 0)], 0, 0)).not.toBe(null);
    expect(nearestLive([], 0, 0)).toBe(null);
  });
});
