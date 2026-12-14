// The dungeon puzzle rules (S-052, js/dungeon-puzzle.js; docs/roadmap/bible/dungeons.md#entities): doors on their
// conditions (live or for good), locked and boss doors, small keys, plates under Pip and blocks, on the test dungeon's
// compiled entities. Run with `bun test`. The in-page `dungeons` suite plays them in the running game.
import { describe, expect, test } from 'bun:test';
import { compile } from '../js/realms/dungeon-compile.js';
import SANDBOX from '../js/realms/dungeons/sandbox_dungeon.js';
import { dstate, mark, isOpen, forGood, query, doorWants, keyShown, plateDown, circleBox, snapshot, PLATE_HALF, PIP_R,
  wavePlan, doorSealed, canSeal, mapModel, WAVE_SPREAD, MAP_DOOR, MAP_DOOR_PLAIN } from '../js/dungeon-puzzle.js';
import { TILE, MARGIN } from '../js/realms/dungeon-compile.js';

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

// S-052b: a wave room whose `clear` door leads on (the sandbox's r4 has only its way in, sealed with `seal: true`)
const FX_WAVE = {
  id: 'fx_wave', name: 'Fixture: wave', kind: 'dungeon', tile: 2, legend: {}, parent: 'sandbox', door: 'fx',
  levels: { L1: { at: [0, 0], base: 0, map: ['###X###', '#..@..#', '#.....#', '###D###', '#.e.e.#', '#.....#', '###D###', '#..c..#', '#######'] } },
  rooms: [{ id: 'r1', level: 'L1', box: [0, 0, 7, 4] }, { id: 'r2', level: 'L1', box: [0, 3, 7, 4] }, { id: 'r3', level: 'L1', box: [0, 6, 7, 3] }],
  entities: { 'r1:D1': { when: 'always', seal: true }, 'r2:D1': { when: 'clear' } },
  chests: { 'r3:c1': { gems: 40 } },
  spawns: { r2: [{ wave: 1, species: 'slime', n: 3, at: 'e' }, { wave: 2, species: 'mushroom', n: 1, at: 'e' }] },
};
const CW = compile(FX_WAVE);
const besideOf = (c, e) => {
  const T = c.tiles;
  return [...new Set([e.room, ...[e.t - T.w, e.t + 1, e.t + T.w, e.t - 1].map((u) => T.room[u]).filter((r) => r >= 0).map((r) => c.rooms[r].id)])];
};

describe('S-052b waves', () => {
  test('wavePlan: waves in order, n enemies each over the points in turn, a reused point a step around it', () => {
    const P = wavePlan(CW.waves.r2), pts = CW.waves.r2[0].points;
    expect(pts).toHaveLength(2);
    expect(P.map((w) => w.map((x) => x.species))).toEqual([['slime', 'slime', 'slime'], ['mushroom']]);
    expect(P[0].slice(0, 2).map((x) => [x.x, x.z])).toEqual(pts.map((p) => [p.x, p.z]));
    expect(Math.hypot(P[0][2].x - pts[0].x, P[0][2].z - pts[0].z)).toBeCloseTo(WAVE_SPREAD, 6);
    expect(wavePlan([{ wave: 2, species: 'slime', n: 1, points: [{ x: 1, z: 1 }] }, { wave: 1, species: 'bat', n: 1, points: [{ x: 0, z: 0 }] }]).map((w) => w[0].species)).toEqual(['bat', 'slime']);
    expect(wavePlan([{ wave: 1, species: 'slime', n: 2, points: [] }])).toEqual([]);   // nowhere to stand: nothing
    expect(wavePlan(undefined)).toEqual([]);
  });
  test("the sandbox's r4 wave: one slime at r4:e1, and r3:B1 (the way in, seal: true) can be sealed", () => {
    expect(wavePlan(C.waves.r4)).toEqual([[{ species: 'slime', x: E['r4:e1'].x, z: E['r4:e1'].z }]]);
    const B = E['r3:B1'];
    expect(B.seal).toBe(true);
    expect(besideOf(C, B)).toEqual(['r3', 'r4']);
    expect(canSeal(B, C, besideOf(C, B))).toBe(true);
    expect(['r1:L1', 'r1:D1', 'r2:D1'].map((id) => canSeal(E[id], C, besideOf(C, E[id])))).toEqual([false, false, false]);
  });
  test('a live wave seals its clear doors until they open for good, and a seal: true door whatever its state', () => {
    const clr = CW.ents['r2:D1'], way = CW.ents['r1:D1'], live = new Set(['r2']);
    expect([clr, way].map((e) => canSeal(e, CW, besideOf(CW, e)))).toEqual([true, true]);
    expect(doorSealed(clr, null, besideOf(CW, clr), live)).toBe(true);
    expect(doorSealed(way, null, besideOf(CW, way), live)).toBe(true);
    expect(doorSealed(clr, null, besideOf(CW, clr), new Set())).toBe(false);   // no live wave: nothing sealed
    expect(doorSealed(clr, null, besideOf(CW, clr), new Set(['r9']))).toBe(false);   // a wave elsewhere
    const D = { open: { 'r2:D1': true, 'r1:D1': true } };   // a later visit: the clear door opened for good stays open
    expect(doorSealed(clr, D, besideOf(CW, clr), live)).toBe(false);
    expect(doorSealed(way, D, besideOf(CW, way), live)).toBe(true);
  });
  test('the clear door opens (for good) once its wave room is cleared', () => {
    const clr = CW.ents['r2:D1'], S = {};
    const lv = (cleared) => ({ plate: () => false, clear: (r) => r.beside.every((room) => !(CW.waves[room] && CW.waves[room].length) || cleared.has(room)) });
    const rec = { beside: besideOf(CW, clr) };
    expect(doorWants(clr, null, query(null, S, lv(new Set()), rec))).toBe(false);
    expect(doorWants(clr, null, query(null, S, lv(new Set(['r2'])), rec))).toBe(true);
    expect(forGood(clr.when)).toBe(true);
  });
});

describe('S-052b the map card in a dungeon (mapModel)', () => {
  const half = C.size / 2;
  const tile = (col, row) => [col * TILE + 1 + MARGIN - half, row * TILE + 1 + MARGIN - half];
  test('no map: only the rooms visited, their walls and doors in the plain colour; no marks', () => {
    const M = mapModel(C, half, { rooms: { r1: true } }, {}, ID);
    expect(M.rooms.map((r) => r.id)).toEqual(['r1']);
    expect(M.rooms[0].cells).toHaveLength(C.rooms[0].cells.length);
    expect(M.rooms[0].cells).toContainEqual(tile(6, 1));   // the entry '@' (6, 1)
    expect(M.doors.map((d) => d.id).sort()).toEqual(['r1:D1', 'r1:L1', 'r1:X1']);
    expect(M.doors.every((d) => d.colour === MAP_DOOR_PLAIN)).toBe(true);
    expect(M.walls.length).toBeGreaterThan(20);
    expect([M.stars, M.gold, M.spiral, M.map, M.compass]).toEqual([[], [], null, false, false]);
    expect(mapModel(C, half, null, {}, ID).rooms).toEqual([]);
  });
  test('with the map: every room, doors coloured by kind', () => {
    const M = mapModel(C, half, { map: true, rooms: { r1: true } }, {}, ID);
    expect(M.rooms.map((r) => r.id)).toEqual(['r1', 'r2', 'r3', 'r4']);
    const col = Object.fromEntries(M.doors.map((d) => [d.id, d.colour]));
    expect(col['r1:L1']).toBe(MAP_DOOR.L);
    expect(col['r3:B1']).toBe(MAP_DOOR.B);
    expect(col['r1:D1']).toBe(MAP_DOOR_PLAIN);
    expect(M.doors.find((d) => d.id === 'r3:B1')).toMatchObject({ x: tile(10, 13)[0], z: tile(10, 13)[1] });
    expect(MAP_DOOR.g).toBe('#ffcf7a');   // glowbud doors (S-057) take theirs
  });
  test('with the Chime Stone: unopened chests as stars, the Root Key chest a gold dot, the boss room a spiral', () => {
    const M = mapModel(C, half, { compass: true, rooms: { r3: true } }, { [ID + ':r3:&1']: true }, ID);
    expect(M.stars.map((s) => s.id).sort()).toEqual(['r2:c1', 'r3:%1']);   // the map chest is open
    expect(M.gold).toEqual([{ id: 'r3:K1', x: E['r3:K1'].x, z: E['r3:K1'].z }]);
    const r4 = C.rooms.find((r) => r.id === 'r4');
    expect(M.spiral).toEqual({ x: r4.centre.x, z: r4.centre.z });   // r4 holds the boss marker M
    expect(M.rooms.map((r) => r.id)).toEqual(['r3']);   // the Chime Stone alone shows no new rooms
    const all = mapModel(C, half, { compass: true }, { [ID + ':r3:K1']: true, [ID + ':r3:&1']: true, [ID + ':r3:%1']: true, [ID + ':r2:c1']: true }, ID);
    expect([all.stars, all.gold]).toEqual([[], []]);
  });
});
