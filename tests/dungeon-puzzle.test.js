// The dungeon puzzle rules (S-052, js/dungeon-puzzle.js; docs/roadmap/bible/dungeons.md#entities): doors on their
// conditions (live or for good), locked and boss doors, small keys, plates under Pip and blocks, on the test dungeon's
// compiled entities. Run with `bun test`. The in-page `dungeons` suite plays them in the running game.
import { describe, expect, test } from 'bun:test';
import { compile, solve } from '../js/realms/dungeon-compile.js';
import { generateRealm } from '../js/realms/index.js';
import SANDBOX from '../js/realms/dungeons/sandbox_dungeon.js';
import { dstate, mark, isOpen, forGood, query, doorWants, keyShown, plateDown, circleBox, snapshot, PLATE_HALF, PIP_R,
  toggle, blockEnts, blockTiles, cellOf, tileOf, saveBlock, dropBlocks, blockHeld, pushTarget, doorTakesBlock, leanDir, BLOCK_HALF,
  wavePlan, doorSealed, canSeal, clearMet, mapModel, barred, WAVE_SPREAD, MAP_DOOR, MAP_DOOR_PLAIN } from '../js/dungeon-puzzle.js';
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
    const lv = (cleared) => ({ plate: () => false, clear: (r) => clearMet(CW, r.beside, cleared) });
    const rec = { beside: besideOf(CW, clr) };
    expect(doorWants(clr, null, query(null, S, lv(new Set()), rec))).toBe(false);
    expect(doorWants(clr, null, query(null, S, lv(new Set(['r2'])), rec))).toBe(true);
    expect(forGood(clr.when)).toBe(true);
  });
  test('a clear door between the boss room and a wave room opens from either side, as the solver proves it', () => {
    const c = { waves: { r2: [{ wave: 1 }] }, ents: { 'r1:M1': { glyph: 'M', room: 'r1' } } }, at = (l, done) => clearMet(c, ['r1', 'r2'], new Set(l), done);
    expect([at([], false), at([], true), at(['r2'], false)]).toEqual([false, true, true]);
    expect([clearMet(c, ['r1'], new Set(), false), clearMet(c, ['r1'], new Set(), true)]).toEqual([false, true]);   // the boss's own door
  });
  test('a clear door between two wave rooms opens once the near one is cleared, as the solver proves it', () => {
    const c = compile({ ...FX_WAVE, id: 'fx_waves', spawns: { ...FX_WAVE.spawns, r3: [{ wave: 1, species: 'slime', n: 1, at: 'c' }] } }), door = c.ents['r2:D1'];
    expect(solve(c).errors).toEqual([]);   // r3:c1 lies behind it
    expect(besideOf(c, door)).toEqual(['r2', 'r3']);
    expect([[], ['r2'], ['r3'], ['r2', 'r3']].map((l) => clearMet(c, besideOf(c, door), new Set(l)))).toEqual([false, true, true, true]);
    expect([clearMet(c, ['r1'], new Set()), clearMet(c, [], new Set())]).toEqual([true, true]);   // no waves beside it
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
  test('a lock that is open for good has the plain colour, so the one that is left stands out; the boss door marks him, open or not', () => {
    const at = (open) => Object.fromEntries(mapModel(C, half, { map: true, open }, {}, ID).doors.map((d) => [d.id, d.colour]));
    expect([at({})['r1:L1'], at({ 'r1:L1': true })['r1:L1']]).toEqual([MAP_DOOR.L, MAP_DOOR_PLAIN]);
    expect(at({ 'r3:B1': true })['r3:B1']).toBe(MAP_DOOR.B);
    // a bud is drawn round while it is shut (its yellow is near a lock's)
    const U = generateRealm('under_roots').dungeon, buds = (open) => mapModel(U, U.size / 2, { map: true, open }, {}, 'under_roots').doors.filter((d) => d.bud).map((d) => [d.id, d.colour]);
    expect(buds({}).sort()).toEqual([['r2:g1', MAP_DOOR.g], ['r3:g1', MAP_DOOR.g], ['r6:g1', MAP_DOOR.g]]);
    expect(buds({ 'r3:g1': true }).map(([id]) => id).sort()).toEqual(['r2:g1', 'r6:g1']);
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

describe('S-053: switches and push-blocks', () => {
  const B = blockEnts(C), b1 = E['r2:b1'], w = C.tiles.w, shut = { pass: () => false, cleared: new Set() };
  const at = (col, row) => tileOf(C, [col, row]);
  test('a switch flips between true and false in state', () => {
    const S = {};
    expect([toggle(S, ID, 'r1:s1'), toggle(S, ID, 'r1:s1'), toggle(S, ID, 'r1:s1')]).toEqual([true, false, true]);
    expect(S.dungeons[ID]).toEqual({ state: { 'r1:s1': true } });
  });
  test('cells: a tile and its [col, row] on the map, both ways; off the grid is −1', () => {
    expect(cellOf(C, b1.t)).toEqual([b1.col, b1.row]);
    expect(at(b1.col, b1.row)).toBe(b1.t);
    expect([tileOf(C, [255, 255]), tileOf(C, [-9, 0])]).toEqual([-1, -1]);
  });
  test('saved tiles come back; dropBlocks forgets them and leaves no empty record', () => {
    const S = {}, t = b1.t + w;
    expect(blockTiles(C, null)).toEqual([b1.t]);
    expect(saveBlock(S, ID, C, 'r2:b1', t)).toEqual([b1.col, b1.row + 1]);
    expect(blockTiles(C, S.dungeons[ID])).toEqual([t]);
    dropBlocks(S, ID, ['r2:b1']);
    expect(S.dungeons[ID]).toEqual({});
    expect(() => dropBlocks({}, ID, ['r2:b1'])).not.toThrow();
  });
  test('a saved tile no block can rest on starts the blocks over: a wall, a pit, a chest, off the map, a shared tile', () => {
    const cell = (col, row) => ({ blocks: { 'r2:b1': [col, row] } });
    for (const c of [cell(0, 0), cell(9, 9), cell(3, 12), cell(200, 200)]) expect(blockTiles(C, c)).toEqual([b1.t]);
    const two = [b1, { ...b1, id: 'r2:b2', t: b1.t + 1 }];
    expect(blockTiles(C, { blocks: { 'r2:b2': [b1.col, b1.row + 1], 'r2:b1': [b1.col, b1.row + 1] } }, two)).toEqual([b1.t, b1.t + 1]);
  });
  test('pushTarget: one tile over open floor; never into a wall, a chest, a shut door or another block', () => {
    const go = (t, dir, o = shut, more = []) => pushTarget(C, [b1, ...more.map(() => b1)], [t, ...more], 0, dir, o);
    expect(go(b1.t, 'S')).toBe(b1.t + w);
    expect(go(b1.t, 'S', shut, [b1.t + w])).toBe(-1);
    expect(go(at(3, 7), 'N')).toBe(-1);                                     // r1:D1, shut
    expect(go(at(3, 7), 'N', { ...shut, pass: () => true })).toBe(at(3, 6));   // open
    expect(go(at(1, 8), 'W')).toBe(-1);
    expect(go(at(3, 11), 'S')).toBe(-1);                                    // onto the chest r2:c1
  });
  test('a block is held while its room\'s wave is not cleared, and in a boss room until the dungeon is done', () => {
    const c = { ...C, waves: { r2: [{ wave: 1, species: 'slime', n: 1 }] } };
    const none = { cleared: new Set() }, done = { cleared: new Set(['r2']) }, live = { cleared: new Set(), live: new Set(['r2']) }, D1 = E['r2:D1'].t;
    const inside = b1.t - 1, outside = E['r1:D1'].t;                        // (where he stands to push it: in r2, or in its doorway)
    expect([none, done].map((o) => blockHeld(c, b1, b1.t, inside, o))).toEqual([true, false]);
    expect(blockHeld(c, b1, D1, inside, none)).toBe(true);                   // in a doorway: its own room's rule
    expect(pushTarget(c, [b1], [b1.t], 0, 'S', { ...shut, cleared: new Set() })).toBe(-1);
    // from the doorway, before that wave has seen him, it moves: a block left there on an earlier visit is no wall
    expect([none, live, done].map((o) => blockHeld(c, b1, b1.t, outside, o))).toEqual([false, true, false]);
    expect(blockHeld(c, b1, D1, outside, none)).toBe(false);
    const r4 = at(5, 15);
    expect([blockHeld(C, b1, r4, r4 + 1, { cleared: new Set(['r4']) }), blockHeld(C, b1, r4, r4 + 1, { cleared: new Set(['r4']), done: true })]).toEqual([true, false]);
  });
  test('a saved block that stays is never put into a doorway, nor into another room', () => {
    const c = { ...C, ents: { ...C.ents, 'r2:b1': { ...b1, stays: true } } };
    for (const t of [E['r1:D1'].t, E['r1:D1'].t - w]) {
      const D = { blocks: { 'r2:b1': cellOf(C, t) } };
      expect([blockTiles(C, D), blockTiles(c, D)]).toEqual([[t], [b1.t]]);
    }
    expect(blockTiles(c, { blocks: { 'r2:b1': [b1.col, b1.row + 1] } })).toEqual([b1.t + w]);
  });
  test('the boss door\'s bar after the flip is the one `then` gives it', () => {
    const e = { id: 'r1:B1', when: 'plate:a', after: { id: 'r1:B1', when: 'plate:b' } }, q = { plate: (x) => x === 'b' };
    expect([barred(e, { state: {} }, q), barred(e, { state: { flip: true } }, q)]).toEqual([true, false]);
  });
  test('a door takes a block when it is open for the solver: Pip\'s weight on a plate does not count', () => {
    const d = { id: 'x', glyph: 'D', when: 'plate:r1:p1' }, pipOnIt = live(['r1:p1']);
    expect(doorTakesBlock(d, null, {}, pipOnIt, () => false)).toBe(false);
    expect(doorTakesBlock(d, null, {}, pipOnIt, () => true)).toBe(true);
    expect(doorTakesBlock(E['r1:D1'], { state: { 'r1:s1': true } }, {}, live(), () => false)).toBe(true);
    expect(doorTakesBlock(E['r1:L1'], null, {}, live(), () => true)).toBe(false);
    expect(doorTakesBlock(E['r1:L1'], { open: { 'r1:L1': true } }, {}, live(), () => false)).toBe(true);
    expect(doorTakesBlock(E['r1:X1'], null, {}, live(), () => false)).toBe(true);
  });
  test('leanDir: touching a face and within 30° of straight at it', () => {
    const r = PIP_R, d = BLOCK_HALF + r, ang = (deg) => [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
    expect(leanDir(0, -d, r, 0, 1, 0, 0)).toBe('S');
    expect(leanDir(0, d, r, 0, -1, 0, 0)).toBe('N');
    expect(leanDir(-d, 0.5, r, 1, 0, 0, 0)).toBe('E');
    expect(leanDir(d, 0, r, -0.4, 0, 0, 0)).toBe('W');                       // a half-tilted stick
    expect([leanDir(0, -d, r, ...ang(29), 0, 0), leanDir(0, -d, r, ...ang(31), 0, 0)]).toEqual(['S', null]);
    expect(leanDir(0, -d - 0.1, r, 0, 1, 0, 0)).toBe(null);                  // not touching
    expect(leanDir(0, -d, r, 0, -1, 0, 0)).toBe(null);                       // walking away
    expect(leanDir(-d, -d, r, 0.7, 0.7, 0, 0)).toBe(null);                   // a corner
    expect(leanDir(0, -d, r, 0, 0, 0, 0)).toBe(null);
  });
});
