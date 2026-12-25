// The realm swap's pure parts (S-021, js/realms/place.js): where Pip lands, which realm a save or ?realm= asks for, and
// what a save stores of the realm Pip is in. The swap itself runs in the page: js/debug/tests/realm.js. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { walkableNear, savedRealm, bootRealm, realmSave, cardOf } from '../js/realms/place.js';
import { freshState } from '../js/save.js';

/** a World stand-in: walkable inside the disc of radius r around (cx, cz) */
const disc = (cx, cz, r) => ({ walkable: (x, z) => Math.hypot(x - cx, z - cz) <= r });

describe('walkableNear', () => {
  test('a walkable spot is kept as it is', () => {
    expect(walkableNear(disc(0, 0, 5), 1, 2)).toEqual({ x: 1, z: 2 });
  });
  test('an unwalkable spot moves to the nearest walkable point within 6 m', () => {
    const W = disc(10, 0, 2), p = walkableNear(W, 5, 0);
    expect(p).not.toBeNull();
    expect(W.walkable(p.x, p.z)).toBe(true);
    expect(Math.hypot(p.x - 5, p.z)).toBeLessThanOrEqual(3.5);   // the disc's edge is 3 m away; rings every 0.5 m
  });
  test('nothing walkable within 6 m → null (the caller keeps the spawn)', () => {
    expect(walkableNear(disc(20, 0, 1), 0, 0)).toBeNull();
    expect(walkableNear(disc(20, 0, 1), 0, 0, 20)).not.toBeNull();
  });
});

describe('savedRealm (Continue)', () => {
  const S = (realm, px = 3, pz = -20) => ({ ...freshState(7151), realm, px, pz, facing: 0.5, pitch: 0.1 });
  test('home, no realm, or an id this build lacks → null (Pip plays at home; the id stays in the save)', () => {
    expect(savedRealm(S({ id: 'home', spawn: null }), REALMS, true)).toBeNull();
    expect(savedRealm({ ...S(null), realm: undefined }, REALMS, true)).toBeNull();
    expect(savedRealm(S({ id: 'cc', spawn: 'dock' }), REALMS, true)).toBeNull();
    expect(savedRealm(S({ id: 'toString', spawn: null }), REALMS, true)).toBeNull();
  });
  test('a debug realm Continues there only on a debug load (hidden until whole)', () => {
    expect(savedRealm(S({ id: 'sandbox', spawn: 'north' }), REALMS, false)).toBeNull();
    expect(savedRealm(S({ id: 'sandbox', spawn: 'north' }), REALMS, true)).toEqual({ id: 'sandbox', spawn: 'north', at: { x: 3, z: -20, facing: 0.5, pitch: 0.1 } });
  });
  test('a realm still hidden for the save (a tester\'s ?realm=under_roots) is no place to Continue in without ?debug=1: its ways out are hidden too', () => {
    for (const id of ['under_roots', 'nook']) {
      const asleep = S({ id, spawn: 'entry' }), awake = { ...S({ id, spawn: 'entry' }), flags: { wennaAwake: true } };
      expect(savedRealm(asleep, REALMS, false)).toBeNull();
      expect(savedRealm(asleep, REALMS, true)).toMatchObject({ id, spawn: 'entry' });
      expect(savedRealm(awake, REALMS, false)).toMatchObject({ id, spawn: 'entry' });
    }
  });
  test('no spawn → the realm\'s arrive; no usable spot → at null (the spawn)', () => {
    expect(savedRealm(S({ id: 'sandbox', spawn: null }, null, null), REALMS, true)).toEqual({ id: 'sandbox', spawn: 'jetty', at: null });
    expect(savedRealm(S({ id: 'sandbox', spawn: 'east' }, 'x', 2), REALMS, true).at).toBeNull();
  });
});

describe('bootRealm (?realm=)', () => {
  test('a known realm, with or without a spawn', () => {
    expect(bootRealm('?debug=1&realm=sandbox', REALMS)).toEqual({ id: 'sandbox', spawn: null });
    expect(bootRealm('?realm=sandbox&spawn=north&debug=1', REALMS)).toEqual({ id: 'sandbox', spawn: 'north' });
  });
  test('absent or unknown → null', () => {
    expect(bootRealm('?debug=1', REALMS)).toBeNull();
    expect(bootRealm('?realm=nowhere', REALMS)).toBeNull();
    expect(bootRealm('', REALMS)).toBeNull();
  });
});

describe('cardOf: whose loading painting a swap shows (art-audio.md 11.3)', () => {
  const M = () => { const w = {}; new Function('window', readFileSync(join(import.meta.dir, '../assets/manifest.js'), 'utf8'))(w); return w.ASSET_MANIFEST.ui; };
  test('a realm its own; a dungeon or Hollow without one its land\'s; nobody else borrows (null: the shared one); a crossing the Dandelion\'s', () => {
    const ui = M(), has = (k) => !!ui['load_' + k], of = (id, how) => cardOf(id, REALMS, has, how);
    expect(['duskwick', 'under_roots', 'hollow_duskwick_1', 'hollow_duskwick_2'].map((id) => of(id))).toEqual(['duskwick', 'under_roots', 'duskwick', 'duskwick']);
    expect(['home', 'hollow_home_1', 'hollow_home_2', 'nook', 'lighthouse', 'puddles_grotto', 'sandbox', 'sandbox_dungeon'].map((id) => of(id))).toEqual(Array(8).fill(null));
    expect(of('duskwick', 'sail')).toBe('sailing');
    for (const [id, R] of Object.entries(REALMS)) {
      const want = has(id) ? id : (R.kind === 'hollow' || R.kind === 'dungeon') && has(R.parent) ? R.parent : null;
      expect([id, of(id)]).toEqual([id, want]);
    }
    // an interior on a land with a card shows the shared one; no art at all: nobody has one
    expect(cardOf('in', { in: { kind: 'interior', parent: 'duskwick' } }, has)).toBeNull();
    expect(cardOf('hollow_duskwick_1', REALMS, () => false)).toBeNull();
  });
});

describe('realmSave (game.saveData)', () => {
  const W = generateRealm('sandbox'), pos = { x: 3, z: -20 };
  test('home stores spawn null and Pip\'s spot', () => {
    expect(realmSave(REALMS.home, null, 'tree', pos)).toEqual({ realm: { id: 'home', spawn: null }, px: 3, pz: -20, own: true });
  });
  test('another realm stores the spawn Pip last arrived at (else its arrive) and his spot', () => {
    expect(realmSave(REALMS.sandbox, W, 'north', pos)).toEqual({ realm: { id: 'sandbox', spawn: 'north' }, px: 3, pz: -20, own: true });
    expect(realmSave(REALMS.sandbox, W, null, pos).realm.spawn).toBe('jetty');
    expect(realmSave(REALMS.sandbox, W, 'nowhere', pos).realm.spawn).toBe('jetty');
    expect(realmSave(REALMS.sandbox, W, 'constructor', pos).realm.spawn).toBe('jetty');
  });
  test('a dungeon or Hollow stores its entrance spawn and that spot', () => {
    const R = { ...REALMS.sandbox, kind: 'dungeon', arrive: 'east' };
    expect(realmSave(R, W, 'north', pos)).toEqual({ realm: { id: 'sandbox', spawn: 'east' }, px: 24, pz: 0, facing: -Math.PI / 2, own: false });
  });
});

describe('the sandbox for the swap', () => {
  const W = generateRealm('sandbox');
  test('its spawns are named (the dizzy toast)', () => {
    expect(Object.fromEntries(Object.entries(W.spawns).map(([k, s]) => [k, s.name]))).toEqual({ centre: 'centre stone', north: 'north stone', east: 'east stone', cottage: 'cottage door', jetty: 'jetty', bench_1: 'West Bench', bench_2: 'East Bench' });
  });
  test('its way home is a walk-in portal record (S-026), on walkable reached ground, with no interactable', () => {
    expect(W.interact.some((it) => /portal/.test(it.kind))).toBe(false);
    const p = W.portals.find((q) => q.id === 'sandbox:home');
    expect(p).toMatchObject({ x: 0, z: 8, r: 1.2, how: 'walk', to: { realm: 'home', spawn: 'tree' }, needs: null, locked: null, back: 'centre' });
    expect(W.walkable(0, 8)).toBe(true);
    expect(W.isReached(W.reach, 0, 8, false)).toBe(true);
    expect(p.y).toBe(W.ground(0, 8));
  });
});
