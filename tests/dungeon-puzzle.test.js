// The dungeon puzzle rules (S-052, js/dungeon-puzzle.js; docs/roadmap/bible/dungeons.md#entities): doors on their
// conditions (live or for good), locked and boss doors, small keys, plates under Pip and blocks, on the test dungeon's
// compiled entities. Run with `bun test`. The in-page `dungeons` suite plays them in the running game.
import { describe, expect, test } from 'bun:test';
import { compile } from '../js/realms/dungeon-compile.js';
import SANDBOX from '../js/realms/dungeons/sandbox_dungeon.js';
import { dstate, mark, isOpen, forGood, query, doorWants, keyShown, plateDown, circleBox, snapshot, PLATE_HALF, PIP_R } from '../js/dungeon-puzzle.js';

const C = compile(SANDBOX), E = C.ents, ID = 'sandbox_dungeon';
const live = (down = [], cleared = true) => ({ plate: (id) => down.includes(id), clear: () => cleared });

describe('the test dungeon names the entities S-052 plays', () => {
  test('its doors, key, chests and plates', () => {
    expect(E['r1:k1'].glyph).toBe('k');
    expect(E['r1:L1'].glyph).toBe('L');
    expect(E['r3:B1'].glyph).toBe('B');
    expect(E['r2:D1'].when).toBe('plate:r2:P1');
    expect(E['r2:P1'].glyph).toBe('P');
    expect(E['r1:p1'].glyph).toBe('p');
    expect(E['r1:D1'].when).toBe('switch:r1:s1');
    expect(['r3:&1', 'r3:%1', 'r3:K1', 'r2:c1'].map((id) => E[id].glyph)).toEqual(['&', '%', 'K', 'c']);
    expect(E['r2:c1'].gems).toBe(40);
  });
});

describe('dstate and mark', () => {
  test('a dungeon never touched stores nothing; a mark makes a sparse entry', () => {
    const S = { dungeons: {} };
    expect(dstate(S, ID)).toBe(null);
    expect(S.dungeons).toEqual({});
    expect(mark(S, ID, 'open', 'r1:L1')).toBe(true);
    expect(mark(S, ID, 'open', 'r1:L1')).toBe(false);
    expect(mark(S, ID, 'rooms', 'r1')).toBe(true);
    expect(S.dungeons[ID]).toEqual({ open: { 'r1:L1': true }, rooms: { r1: true } });
    expect(isOpen(S.dungeons[ID], 'r1:L1')).toBe(true);
    expect(isOpen(S.dungeons[ID], 'r3:B1')).toBe(false);
    expect(isOpen(null, 'r1:L1')).toBe(false);
  });
  test('a save with no dungeons container gets one only on a write', () => {
    const S = {};
    expect(dstate(S, ID)).toBe(null);
    expect(S.dungeons).toBe(undefined);
    expect(dstate(S, ID, true)).toEqual({});
    expect(S.dungeons).toEqual({ [ID]: {} });
  });
});

describe('doors', () => {
  test('forGood: clear, lit, boss and flag doors stay open; plate, plates, switch and always doors follow live', () => {
    expect(['clear', 'lit:[r1:l1]', 'boss', 'flag:bloom', ['flag:a', 'boss']].map(forGood)).toEqual([true, true, true, true, true]);
    expect(['plate:r2:P1', 'plates:[a,b]', 'switch:r1:s1', 'always', null, ['plate:a', 'flag:b']].map(forGood)).toEqual([false, false, false, false, false, false]);
  });
  test('a plate door follows its plate', () => {
    const S = {}, d = E['r2:D1'];
    expect(doorWants(d, null, query(null, S, live([]), d))).toBe(false);
    expect(doorWants(d, null, query(null, S, live(['r2:P1']), d))).toBe(true);
    expect(doorWants(d, null, query(null, S, live([]), d))).toBe(false);
  });
  test('a switch door reads the switch from the save (S-053), and a door opened for good stays open', () => {
    const S = {}, d = E['r1:D1'];
    expect(doorWants(d, null, query(null, S, live(), d))).toBe(false);
    expect(doorWants(d, { state: { 'r1:s1': true } }, query({ state: { 'r1:s1': true } }, S, live(), d))).toBe(true);
    expect(doorWants(d, { open: { 'r1:D1': true } }, query(null, S, live(), d))).toBe(true);
  });
  test('locked and boss doors open only once unlocked, whatever their condition', () => {
    for (const id of ['r1:L1', 'r3:B1']) {
      const e = E[id];
      expect(doorWants(e, { keys: 3, bigKey: true }, query(null, {}, live(), e), true)).toBe(false);
      expect(doorWants(e, { open: { [id]: true } }, query(null, {}, live(), e))).toBe(true);
    }
  });
  test('an always door opens on approach; flag, lit, boss and clear doors on their state', () => {
    const e = { id: 'r9:D1', glyph: 'D' };
    expect(doorWants(e, null, query(null, {}, live()), false)).toBe(false);
    expect(doorWants(e, null, query(null, {}, live()), true)).toBe(true);
    expect(doorWants({ ...e, when: 'always' }, null, query(null, {}, live()), true)).toBe(true);
    const f = { ...e, when: 'flag:bloom' };
    expect(doorWants(f, null, query(null, { flags: {} }, live()))).toBe(false);
    expect(doorWants(f, null, query(null, { flags: { bloom: true } }, live()))).toBe(true);
    const l = { ...e, when: 'lit:[r7:l1,r7:l2]' };
    expect(doorWants(l, { lit: { 'r7:l1': true } }, query({ lit: { 'r7:l1': true } }, {}, live()))).toBe(false);
    expect(doorWants(l, null, query({ lit: { 'r7:l1': true, 'r7:l2': true } }, {}, live()))).toBe(true);
    const b = { ...e, when: 'boss' };
    expect(doorWants(b, null, query({ done: false }, {}, live()))).toBe(false);
    expect(doorWants(b, null, query({ done: true }, {}, live()))).toBe(true);
    const c = { ...e, when: 'clear' };
    expect(doorWants(c, null, query(null, {}, live([], false)))).toBe(false);
    expect(doorWants(c, null, query(null, {}, live([], true)))).toBe(true);
  });
});

describe('small keys', () => {
  test('shown while its condition holds and until it is taken', () => {
    const k = E['r1:k1'];
    expect(keyShown(k, null, query(null, {}, live()))).toBe(true);
    expect(keyShown(k, { open: { 'r1:k1': true } }, query(null, {}, live()))).toBe(false);
    const pk = { id: 'r2:k1', glyph: 'k', when: 'plate:r2:p1' };
    expect(keyShown(pk, null, query(null, {}, live([])))).toBe(false);
    expect(keyShown(pk, null, query(null, {}, live(['r2:p1'])))).toBe(true);
    const ck = { id: 'r4:k1', glyph: 'k', when: 'clear' };
    expect(keyShown(ck, null, query(null, {}, live([], false)))).toBe(false);
    expect(keyShown(ck, null, query(null, {}, live([], true)))).toBe(true);
  });
});

describe('plates', () => {
  const p = E['r1:p1'], P = E['r2:P1'];
  test('a plate is down while Pip (r 0.32 m) overlaps its tile centre ± 0.8 m', () => {
    expect(plateDown(p, { x: p.x, y: p.y, z: p.z })).toBe(true);
    expect(plateDown(p, { x: p.x + PLATE_HALF + PIP_R - 0.01, y: p.y, z: p.z })).toBe(true);
    expect(plateDown(p, { x: p.x + PLATE_HALF + PIP_R + 0.01, y: p.y, z: p.z })).toBe(false);
    // a corner: the circle reaches the square's corner only within r
    const k = (PLATE_HALF + 0.2);
    expect(plateDown(p, { x: p.x + k, y: p.y, z: p.z + k })).toBe(true);
    const far = PLATE_HALF + PIP_R * 0.75;
    expect(plateDown(p, { x: p.x + far, y: p.y, z: p.z + far })).toBe(false);
    expect(plateDown(p, null)).toBe(false);
    expect(plateDown(p, { x: p.x, y: p.y + 1, z: p.z })).toBe(false);   // hopping over it
  });
  test('a hold plate ignores Pip; a block on either plate holds it down', () => {
    expect(plateDown(P, { x: P.x, y: P.y, z: P.z })).toBe(false);
    expect(plateDown(P, null, [{ x: P.x, z: P.z }])).toBe(true);
    expect(plateDown(p, null, [{ x: p.x + 0.5, z: p.z }])).toBe(true);
    expect(plateDown(P, null, [{ x: P.x + 2, z: P.z }])).toBe(false);
  });
  test('circleBox', () => {
    expect(circleBox(0, 0, 0.5, 1, 0, 0.6)).toBe(true);
    expect(circleBox(0, 0, 0.3, 1, 0, 0.6)).toBe(false);
  });
});

describe('snapshot', () => {
  test("the save's entry, the dungeon's own opened chests and the live state", () => {
    const S = { dungeons: { [ID]: { keys: 1, open: { 'r1:L1': true } } }, chests: { [ID + ':r2:c1']: true, 'other:r1:c1': true, c3: true } };
    const s = snapshot(S, ID, { doors: { 'r1:L1': true }, plates: { 'r1:p1': false } });
    expect(s).toEqual({ id: ID, save: { keys: 1, open: { 'r1:L1': true } }, chests: { 'r2:c1': true }, doors: { 'r1:L1': true }, plates: { 'r1:p1': false }, keys: {} });
    s.save.keys = 5;
    expect(S.dungeons[ID].keys).toBe(1);   // a copy
  });
});
