// The dungeon compiler and solver (S-049; docs/roadmap/bible/dungeons.md#format, #reach, #solver): the four fixtures in
// tests/fixtures/dungeons/ (two pass, two fail with the exact messages), heights for every glyph, door ownership,
// entity numbering, the wall merge, the grid size, the shared rule helpers and each solver rule. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { compile, solve, canPush, now, reachStep, replay, doorOpen, CELL_NONE, CELL_PIT, CELL_DEEP, CELL_WADE, CELL_BRIDGE } from '../js/realms/dungeon-compile.js';
import FX_KEYS from './fixtures/dungeons/fx_keys.js';
import FX_BLOCKS from './fixtures/dungeons/fx_blocks.js';
import FX_SOFTKEY from './fixtures/dungeons/fx_softkey.js';
import FX_CORNER from './fixtures/dungeons/fx_corner.js';
import SANDBOX from '../js/realms/dungeons/sandbox_dungeon.js';
import { pushFrom } from '../js/realms/dungeon-compile.js';
import { blockEnts, blockTiles, saveBlock, pushTarget, doorTakesBlock } from '../js/dungeon-puzzle.js';
import { loadSave, freshState } from '../js/save.js';
import { mulberry32 } from '../js/util.js';
import { mapOf } from './lib/dungeon-fuzz.js';

/** a one-level dungeon from map rows and rooms [id, box, extra] */
const dungeon = (id, map, rooms, more = {}) => ({ id, name: id, kind: 'dungeon', tile: 2, legend: {}, parent: 'sandbox', door: 'fx',
  levels: { L1: { at: [0, 0], base: 0, map } }, rooms: rooms.map(([rid, box, x]) => ({ id: rid, level: 'L1', box, ...x })), ...more });
const tileAt = (c, col, row, at = [0, 0]) => (row + at[1] + 4) * c.tiles.w + col + at[0] + 4;
const yAt = (c, col, row) => Math.round(c.tiles.y[tileAt(c, col, row)] * 100) / 100;

describe('home interiors (S-054): the letters w, u and O', () => {
  const house = (map, more = {}) => dungeon('house', map, [['r1', [0, 0, 7, 5]]], { kind: 'interior', ...more });
  const MAP = ['#w###w#', '#.....#', '#..O..u', '#..@..#', '###X###'];
  test('w: a wall with a window entity; O: a solid tile; u: a wall until its entity has `to`', () => {
    const c = compile(house(MAP)), T = c.tiles;
    expect([T.cls[tileAt(c, 1, 0)], T.cls[tileAt(c, 5, 0)], T.cls[tileAt(c, 6, 2)], T.cls[tileAt(c, 3, 2)]]).toEqual([1, 1, 1, 4]);
    expect(Object.values(c.ents).map((e) => [e.id, e.kind])).toEqual([['r1:w1', 'window'], ['r1:w2', 'window'], ['r1:O1', 'solid'], ['r1:@1', 'entry'], ['r1:X1', 'exit']]);
    expect(yAt(c, 1, 0)).toBe(0);   // (a dungeon's `w` is 0.3 m deep)
    expect(c.exits.map((e) => e.id)).toEqual(['r1:X1']);
    expect(c.warnings).toEqual([]);
    expect(solve(c).errors).toEqual([]);
  });
  test('u with `to` is a way out like X: walkable, an exit, reached', () => {
    const to = { realm: 'home', spawn: 'nook_balcony' }, c = compile(house(MAP, { entities: { 'r1:u1': { to } } }));
    expect(c.tiles.cls[tileAt(c, 6, 2)]).toBe(5);
    expect(c.exits.map((e) => [e.id, e.to])).toEqual([['r1:u1', to], ['r1:X1', { realm: 'sandbox', door: 'fx' }]]);
    expect(solve(c).errors).toEqual([]);
    const shut = compile(house(['#w###w#', '#...#.#', '#..O#.u', '#..@#.#', '###X###'], { rooms: [{ id: 'r1', level: 'L1', box: [0, 0, 5, 5] }, { id: 'r2', level: 'L1', box: [4, 0, 3, 5] }], entities: { 'r2:u1': { to } } }));
    expect(solve(shut).errors).toEqual(['house: r2:u1 (6,2) unreachable; needs a way in']);
  });
  test('an interior has no enemies: spawns, e and M are faults', () => {
    const why = 'house: an interior has no enemies (spawns, e or M)';
    expect(() => compile(house(MAP, { spawns: { r1: [{ wave: 1, species: 'slime', n: 1, at: 'e' }] } }))).toThrow(why);
    for (const g of 'eM') expect(() => compile(house(['#w###w#', `#...${g}.#`, ...MAP.slice(2)]))).toThrow(why);
  });
  test('in a dungeon w is still water, O an arch and u an unknown letter', () => {
    const c = compile(dungeon('d', ['#######', '#.w.O.#', '#.#.#.#', '#.@.#.#', '###X###'], [['r1', [0, 0, 5, 5]], ['r2', [4, 0, 3, 5]]]));
    expect([yAt(c, 2, 1), c.tiles.cls[tileAt(c, 4, 1)], c.ents['r1:O1'].kind]).toEqual([-0.3, 5, 'arch']);
    expect(() => compile(dungeon('d', MAP, [['r1', [0, 0, 7, 5]]]))).toThrow("unknown glyph 'u'");
  });
});

describe('the four fixtures', () => {
  test('fx_keys passes: take the key, unlock r1:L1, open r2:c1', () => {
    const r = solve(compile(FX_KEYS));
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
  });
  test('fx_blocks passes: two pushes south hold r1:P1, which opens r1:D1', () => {
    const r = solve(compile(FX_BLOCKS));
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
  });
  test('fx_softkey fails rule 4 and rule 2', () => {
    const r = solve(compile(FX_SOFTKEY));
    expect(r.ok).toBe(false);
    expect(r.errors).toEqual([
      'fx_softkey: r1:L1 (3,3) needs 1 small key, 0 reachable before it',
      'fx_softkey: r3:c1 (3,7) unreachable; needs r1:L1 opened',
    ]);
  });
  test('fx_corner fails rule 3 only: its solution replays, but a push north traps the block', () => {
    const r = solve(compile(FX_CORNER));
    expect(r.ok).toBe(false);
    expect(r.errors).toEqual(['fx_corner: after r1:b1 pushed N to (2,1), r2:c1 (3,6) can no longer be reached (no reset lever in r1)']);
  });
  test('all four compile and solve in under 2 s', () => {
    const t0 = performance.now();
    for (const d of [FX_KEYS, FX_BLOCKS, FX_SOFTKEY, FX_CORNER]) solve(compile(d));
    expect(performance.now() - t0).toBeLessThan(2000);
  });
});

describe('compile', () => {
  const HGT = dungeon('hgt', [
    '############',
    '#.123456789#',
    '#_~w=......#',
    '#222.112...#',
    '#2s2.1c2.@.#',
    '#222.122...#',
    '######D#####',
    '#2222222222#',
    '############',
  ], [['r1', [0, 0, 12, 7]], ['r2', [0, 6, 12, 3]]], { chests: { 'r1:c1': { gems: 40 } }, entities: { 'r1:D1': 'always' } });
  test('heights for every glyph: floor, digits, pit, deep water, shallow water, plank, entity tiles and doors', () => {
    const c = compile(HGT);
    expect(yAt(c, 1, 1)).toBe(0);
    expect([2, 3, 4, 5, 6, 7, 8, 9, 10].map((col) => yAt(c, col, 1))).toEqual([0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1, 2.4, 2.7]);
    expect([1, 2, 3, 4].map((col) => yAt(c, col, 2))).toEqual([-4, -4, -0.3, 0]);   // _ ~ w =
    expect(yAt(c, 2, 4)).toBe(0.6);   // a switch ringed by 2s sits on the dais (rule 8)
    expect(yAt(c, 6, 4)).toBe(0.6);   // four 1s and four 2s around the chest: ties go up
    expect(yAt(c, 9, 4)).toBe(0);     // the entry among floor
    expect(yAt(c, 6, 6)).toBe(0.6);   // the door takes the floors it joins (rule 9)
    expect(c.warnings).toEqual([]);
    // the 1 m cells carry the tile heights and walk flags; walls are their top
    const cell = (col, row) => (2 * (row + 4)) * c.cells.n + 2 * (col + 4);
    expect([c.cells.H[cell(3, 1)], c.cells.walk[cell(3, 1)], c.cells.tile[cell(3, 1)]]).toEqual([Math.fround(0.6), 1, tileAt(c, 3, 1)]);
    expect([c.cells.walk[cell(1, 2)], c.cells.walk[cell(3, 2)], c.cells.walk[cell(2, 4)]]).toEqual([0, 1, 0]);   // pit, wade, switch
    expect(c.cells.H[cell(0, 0)]).toBeCloseTo(3.2 + 2.7, 5);
    expect(c.cells.H[0]).toBe(-4);   // the margin is void
    expect(c.cells.n).toBe(48);
  });
  test('the realm is centred on 0: tile (col, row) sits at 2·col + 1 + 8 − size/2', () => {
    const c = compile(HGT), e = c.ents['r1:@1'];
    expect([e.col, e.row, e.x, e.z, e.y]).toEqual([9, 4, 2 * 9 + 1 + 8 - 24, 2 * 4 + 1 + 8 - 24, 0]);
    expect(c.spawns.entry).toEqual({ x: e.x, z: e.z, facing: 0 });
    expect(c.rooms.map((R) => [R.id, R.centre, R.dark, R.ceil])).toEqual([['r1', { x: -4, z: -9 }, false, 5], ['r2', { x: -4, z: -1 }, false, 5]]);
    expect(c.ceilings[0]).toEqual({ room: 'r1', x: -4, z: -9, hx: 12, hz: 7, y: 5 });
    expect(c.walls[0]).toMatchObject({ x: -4, z: -15, hx: 12, hz: 1 });   // the top row, one box
    expect(c.walls[0].h).toBeCloseTo(3.2 + 2.7, 5);                     // 3.2 m over the 9 beside it
  });
  test('door ownership: the room above a horizontal wall, the room left of a vertical one, else the only side', () => {
    expect(Object.keys(compile(FX_KEYS).ents)).toEqual(['r1:X1', 'r1:@1', 'r1:k1', 'r1:L1', 'r2:c1']);
    const c = compile(dungeon('own', ['#######', '#@.L..#', '#####X#'], [['r1', [0, 0, 4, 3]], ['r2', [3, 0, 4, 3]]]));
    expect(Object.keys(c.ents)).toEqual(['r1:@1', 'r1:L1', 'r2:X1']);
    expect(c.exits).toEqual([{ id: 'r2:X1', x: c.ents['r2:X1'].x, z: c.ents['r2:X1'].z, to: { realm: 'sandbox', door: 'fx' } }]);
  });
  test('entity numbering: per room and glyph, in reading order', () => {
    const c = compile(FX_BLOCKS);
    expect(Object.keys(c.ents)).toEqual(['r1:X1', 'r1:t1', 'r1:@1', 'r1:t2', 'r1:b1', 'r1:P1', 'r1:r1', 'r1:D1', 'r2:c1']);
    expect([c.ents['r1:t1'].col, c.ents['r1:t2'].col]).toEqual([1, 7]);
    expect(c.ents['r1:D1']).toMatchObject({ glyph: 'D', kind: 'door', col: 4, row: 6, room: 'r1', when: 'plate:r1:P1' });
    expect(c.ents['r2:c1']).toMatchObject({ kind: 'gems', gems: 40 });
    expect(c.lamps.map((l) => l.id)).toEqual(['r1:t1', 'r1:t2']);
    expect(c.lamps[0].y).toBe(2);
  });
  test('the wall merge: fx_blocks is at most 12 boxes, every wall tile covered once', () => {
    const c = compile(FX_BLOCKS);
    expect(c.walls.length).toBeLessThanOrEqual(12);
    expect(c.walls.reduce((n, w) => n + w.hx * w.hz, 0)).toBe(FX_BLOCKS.levels.L1.map.join('').split('#').length - 1);
    expect(c.walls.every((w) => Math.abs(w.h - 3.2) < 1e-6)).toBe(true);
  });
  test('the grid: extent + 16 m, at least 48; over 192 m fails', () => {
    expect(compile(FX_KEYS).size).toBe(48);
    const wide = (w) => dungeon('wide', ['#'.repeat(w), '#@' + '.'.repeat(w - 3) + '#', '#'.repeat(w)], [['r1', [0, 0, w, 3]]]);
    expect(compile(wide(80)).size).toBe(176);
    expect(() => compile(wide(89))).toThrow('wide: grid 194 m over 192');
  });
  test('faults: a box that does not match its tiles, an unknown glyph, a name not on the map, a bad condition', () => {
    expect(() => compile({ ...FX_KEYS, rooms: [FX_KEYS.rooms[0], { ...FX_KEYS.rooms[1], box: [0, 4, 7, 3] }] }))
      .toThrow('fx_keys: room r2 box [0,4,7,3] does not match its tiles (found [0,4,7,4])');
    expect(() => compile(dungeon('odd', ['#####', '#@Q.#', '#####'], [['r1', [0, 0, 5, 3]]]))).toThrow("odd: unknown glyph 'Q' at (2,1) in L1");
    expect(() => compile({ ...FX_KEYS, chests: { 'r2:c2': {} } })).toThrow('fx_keys: r2:c2 is named in the data but is not on the map');
    expect(() => compile({ ...FX_BLOCKS, entities: { 'r1:D1': 'plate:r1:P2' } })).toThrow('fx_blocks: r1:D1 condition plate:r1:P2 names unknown r1:P2');
    expect(() => compile({ ...FX_KEYS, rooms: [FX_KEYS.rooms[0]] })).toThrow('fx_keys: tiles at (1,5) belong to no room');
    expect(() => compile({ ...FX_KEYS, levels: { L1: { at: [-1, 0], map: FX_KEYS.levels.L1.map } } })).toThrow('fx_keys: level L1 at must be whole tiles ≥ 0');
    expect(() => compile({ ...FX_KEYS, levels: { L1: { at: [0, 0] } } })).toThrow('fx_keys: level L1 has no map rows');
    expect(() => compile({ ...FX_KEYS, rooms: [{ id: 'r1', level: 'L1' }] })).toThrow('fx_keys: room r1 needs a box [col,row,w,h]');
    expect(() => compile({ ...FX_KEYS, solution: ['take r1:k1'] })).toThrow('fx_keys: solution must be a list of [action, entityId, dir?] steps');
  });
  test('cells.kind marks pits, deep water, shallow water and plank decks for the realm builder', () => {
    const c = compile(HGT), cell = (col, row) => (2 * (row + 4)) * c.cells.n + 2 * (col + 4);
    expect([1, 2, 3, 4, 5].map((col) => c.cells.kind[cell(col, 2)])).toEqual([CELL_PIT, CELL_DEEP, CELL_WADE, CELL_BRIDGE, CELL_NONE]);
  });
});

describe('the shared rule helpers', () => {
  const c = compile(dungeon('reach', ['#########', '#.13.._.#', '#@.w=...#', '#########'], [['r1', [0, 0, 9, 4]]]));
  const t = (col, row) => tileAt(c, col, row);
  test('reachStep: walk up 1 digit, hop up 2, never 3, drop any, hop one gap tile', () => {
    expect(reachStep(c, t(1, 1), t(2, 1))).toBe('walk');
    expect(reachStep(c, t(2, 1), t(3, 1))).toBe('hop');
    expect(reachStep(c, t(3, 2), t(3, 1))).toBe(null);   // w (−1) up to 3: four digits
    expect(reachStep(c, t(2, 2), t(2, 1))).toBe('walk');
    expect(reachStep(c, t(3, 1), t(4, 1))).toBe('drop');
    expect(reachStep(c, t(5, 1), t(7, 1))).toBe('gap');
    expect(reachStep(c, t(5, 1), t(6, 1))).toBe(null);   // into the pit
    expect(reachStep(c, t(4, 1), t(6, 1))).toBe(null);   // two tiles away with no gap between
    expect(reachStep(c, t(1, 1), t(1, 0))).toBe(null);   // a wall
  });
  test('canPush: same-height floor only, never onto w or =, and not onto a blocked tile', () => {
    expect(canPush(c, t(6, 2), 'E')).toBe(t(7, 2));
    expect(canPush(c, t(6, 2), 'E', (n) => n === t(7, 2))).toBe(-1);
    expect(canPush(c, t(2, 2), 'E')).toBe(-1);   // onto w
    expect(canPush(c, t(5, 2), 'W')).toBe(-1);   // onto =
    expect(canPush(c, t(2, 2), 'N')).toBe(-1);   // up onto 1
    expect(canPush(c, t(7, 2), 'E')).toBe(-1);   // a wall
  });
  test('doorOpen: every condition kind', () => {
    const q = { plate: (x) => x === 'a', switch: (x) => x === 's', lit: (x) => x !== 'dark', clear: () => true, boss: () => false, flag: (x) => x === 'f' };
    expect([undefined, null, 'always', 'plate:a', 'plate:b', 'plates:[a,b]', 'switch:s', 'lit:[x,y]', 'lit:[x,dark]', 'clear', 'boss', 'flag:f', 'flag:g', 'nope', ['plate:a', 'clear'], ['plate:a', 'boss']]
      .map((w) => doorOpen(w, q))).toEqual([true, true, true, true, false, false, true, true, false, true, false, true, false, false, true, false]);
  });
});

describe('solve: each rule', () => {
  const GHOST = (more = {}, dark = true) => dungeon('fx_ghost', ['###X###', '#..@..#', '#..e..#', '###D###', '#..c..#', '#######'],
    [['r1', [0, 0, 7, 4], { dark }], ['r2', [0, 3, 7, 3]]],
    { entities: { 'r1:D1': { when: 'clear' } }, chests: { 'r2:c1': { gems: 40 } }, spawns: { r1: [{ wave: 1, species: 'hushling', n: 2, at: 'e' }] }, ...more });
  test('a ghost wave in a dark room needs the lantern; a clear door opens once the room is cleared', () => {
    expect(solve(compile(GHOST()), { ghosts: ['hushling'] }).errors).toEqual(['fx_ghost: r2:c1 (3,4) unreachable; needs r1:D1 opened (clear)']);
    expect(solve(compile(GHOST({ needsOnEntry: ['lantern'] })), { ghosts: ['hushling'] }).errors).toEqual([]);
    expect(solve(compile(GHOST({}, false)), { ghosts: ['hushling'] }).errors).toEqual([]);
    expect(solve(compile(GHOST())).errors).toEqual([]);   // hushling is in no table yet: the sword clears it
    // the Dimling (S-058) is in ENEMY: known by itself
    const DIM = { spawns: { r1: [{ wave: 1, species: 'dimling', n: 2, at: 'e' }] } };
    expect(solve(compile(GHOST(DIM))).errors).toEqual(['fx_ghost: r2:c1 (3,4) unreachable; needs r1:D1 opened (clear)']);
    expect(solve(compile(GHOST({ ...DIM, needsOnEntry: ['lantern'] }))).errors).toEqual([]);
    expect(compile(GHOST()).waves.r1[0].points).toHaveLength(1);
  });
  test('a switch door follows its switch; the solution replays hit then open', () => {
    const d = dungeon('fx_switch', ['###X###', '#.s@..#', '###D###', '#..c..#', '#######'], [['r1', [0, 0, 7, 3]], ['r2', [0, 2, 7, 3]]],
      { entities: { 'r1:D1': 'switch:r1:s1' }, chests: { 'r2:c1': {} }, solution: [['hit', 'r1:s1'], ['open', 'r2:c1']] });
    expect(solve(compile(d)).errors).toEqual([]);
    expect(solve(compile({ ...d, solution: [['open', 'r2:c1']] })).errors).toEqual(['fx_switch: solution step 1 (open r2:c1) is not legal here']);
  });
  test('stair warps join levels; a boss door needs the Root Key', () => {
    const d = { ...dungeon('fx_warp', [], []), levels: {
      L1: { at: [0, 0], map: ['#######', '#@.^.K#', '###X###', '#.....#', '#..c..#', '##B####', '#.....#', '#######'] },
      L2: { at: [8, 0], map: ['#####', '#^.$#', '#####'] } },
    rooms: [{ id: 'r1', level: 'L1', box: [0, 0, 7, 3] }, { id: 'r2', level: 'L1', box: [0, 2, 7, 4] }, { id: 'r3', level: 'L1', box: [0, 5, 7, 3] }, { id: 'r4', level: 'L2', box: [0, 0, 5, 3] }],
    entities: { 'r1:^1': { pair: 'r4:^1' }, 'r4:^1': { pair: 'r1:^1' } }, chests: { 'r4:$1': { tool: 'lantern' } },
    solution: [['open', 'r1:K1'], ['warp', 'r1:^1'], ['open', 'r4:$1'], ['warp', 'r4:^1'], ['goto', 'r1:X1'], ['open', 'r2:c1'], ['unlock', 'r2:B1']] };
    expect(solve(compile(d)).errors).toEqual([]);
    expect(compile(d).warps).toEqual([{ id: 'r1:^1', pair: 'r4:^1' }, { id: 'r4:^1', pair: 'r1:^1' }]);
    const noKey = { ...d, levels: { ...d.levels, L1: { ...d.levels.L1, map: d.levels.L1.map.map((s) => s.replace('K', '.')) } }, solution: null };
    expect(solve(compile(noKey)).errors).toEqual([]);   // the boss door is reachable (rule 1); nothing lies behind it
  });
  test('a rule-1 exit behind a locked door with no key, and the state cap', () => {
    const d = dungeon('fx_shut', ['#######', '#.@...#', '###L###', '#.....#', '###X###'], [['r1', [0, 0, 7, 3]], ['r2', [0, 2, 7, 3]]]);
    expect(solve(compile(d)).errors).toEqual(['fx_shut: r2:X1 (3,4) unreachable; needs r1:L1 opened', 'fx_shut: r1:L1 (3,2) needs 1 small key, 0 reachable before it']);
    expect(solve(compile(FX_BLOCKS), { cap: 10 }).errors).toEqual(['fx_blocks: state space over 10']);
  });
  test('a drop Pip cannot climb back from is a soft-lock (rule 3)', () => {
    const d = dungeon('fx_drop', ['###X####', '#@33...#', '#333...#', '#333...#', '########'], [['r1', [0, 0, 8, 5]]]);
    expect(solve(compile(d)).errors).toEqual(['fx_drop: after a drop to (4,1), r1:X1 (3,0) can no longer be reached']);
    const stair = dungeon('fx_stair', ['###X####', '#@32...#', '#333...#', '#333...#', '########'], [['r1', [0, 0, 8, 5]]]);
    expect(solve(compile(stair)).errors).toEqual([]);   // a 2 step back up the floor: a hop
  });
  test('a clear door between two wave rooms opens once the near room is cleared', () => {
    const d = dungeon('fx_twowave', ['###X###', '#..@..#', '#..e..#', '###D###', '#..e..#', '#..c..#', '#######'], [['r1', [0, 0, 7, 4]], ['r2', [0, 3, 7, 4]]],
      { entities: { 'r1:D1': 'clear' }, chests: { 'r2:c1': {} }, spawns: { r1: [{ wave: 1, species: 'slime', n: 1 }], r2: [{ wave: 1, species: 'slime', n: 1 }] } });
    expect(solve(compile(d)).errors).toEqual([]);
  });
  test('props are used from at most one digit away; Pip pushes a block from its own height', () => {
    const high = dungeon('fx_high', ['#########', '#@.33333#', '#..bP33.#', '#..33333#', '#.......#', '####D####', '#...c...#', '#########'], [['r1', [0, 0, 9, 6]], ['r2', [0, 5, 9, 3]]],
      { entities: { 'r1:D1': 'plate:r1:P1' }, chests: { 'r2:c1': {} } });
    expect(solve(compile(high)).errors).toEqual(['fx_high: r2:c1 (4,6) unreachable; needs r1:D1 opened (plate:r1:P1)']);
    const ledge = dungeon('fx_ledge', ['#######', '#@.3c.#', '#.....#', '###X###'], [['r1', [0, 0, 7, 4]]], { chests: { 'r1:c1': {} } });
    expect(solve(compile(ledge)).errors).toEqual([]);   // the chest on the floor is opened from the floor, not the 3
  });
  test('the replay opens a chest from a tile Pip can walk back from', () => {
    // r1:c1 can be opened from the 3 to its west or from the 2 to its east, which Pip reaches only by dropping off the 5
    const d = dungeon('fx_replay', ['#X#######', '#@33452##', '#3333c22#', '#########'], [['r1', [0, 0, 9, 4]]],
      { chests: { 'r1:c1': {} }, solution: [['open', 'r1:c1'], ['goto', 'r1:X1']] });
    const r = solve(compile(d));
    expect(r.errors.filter((e) => e.includes('solution'))).toEqual([]);
    expect(r.errors).toEqual(['fx_replay: after a drop to (6,1), r1:X1 (1,0) can no longer be reached']);
  });
  test('lit doors open by kindling; plates: needs every plate; a p plate shows its key while Pip can stand on it', () => {
    const lit = dungeon('fx_lit', ['###X###', '#l.@.$#', '###D###', '#..c..#', '#######'], [['r1', [0, 0, 7, 3]], ['r2', [0, 2, 7, 3]]],
      { entities: { 'r1:D1': 'lit:[r1:l1]' }, chests: { 'r1:$1': { tool: 'lantern' }, 'r2:c1': {} }, solution: [['open', 'r1:$1'], ['kindle', 'r1:l1'], ['open', 'r2:c1']] });
    expect(solve(compile(lit)).errors).toEqual([]);
    expect(solve(compile({ ...lit, chests: { 'r2:c1': {} }, solution: null })).errors).toEqual(['fx_lit: r2:c1 (3,3) unreachable; needs r1:D1 opened (lit:[r1:l1])']);
    const plates = dungeon('fx_plates', ['###X###', '#P.@.P#', '#.b.b.#', '#.....#', '###D###', '#..c..#', '#######'], [['r1', [0, 0, 7, 5]], ['r2', [0, 4, 7, 3]]],
      { entities: { 'r1:D1': 'plates:[r1:P1,r1:P2]' }, chests: { 'r2:c1': {} }, solution: [['push', 'r1:b1', 'N'], ['push', 'r1:b1', 'W'], ['push', 'r1:b2', 'N'], ['push', 'r1:b2', 'E'], ['open', 'r2:c1']] });
    expect(solve(compile(plates)).errors[0] ?? '').not.toContain('solution');
    const key = dungeon('fx_pkey', ['###X###', '#p.@.k#', '###L###', '#..c..#', '#######'], [['r1', [0, 0, 7, 3]], ['r2', [0, 2, 7, 3]]],
      { entities: { 'r1:k1': 'plate:r1:p1' }, chests: { 'r2:c1': {} }, solution: [['goto', 'r1:p1'], ['take', 'r1:k1'], ['unlock', 'r1:L1'], ['open', 'r2:c1']] });
    expect(solve(compile(key)).errors).toEqual([]);
  });
  test('a reset lever undoes a trap: fx_corner with a lever passes', () => {
    const map = FX_CORNER.levels.L1.map.map((s, r) => (r === 3 ? '#....r#' : s));
    expect(solve(compile({ ...FX_CORNER, levels: { L1: { ...FX_CORNER.levels.L1, map } } })).errors).toEqual([]);
  });
});

describe('S-053: the game pushes blocks where the solver says they can go', () => {
  /** 1,000 seeded sequences of pushes played with the game's own bookkeeping (js/dungeon-puzzle.js on a save entry), every
   *  lock, switch and wave already done, Pip walking only where the reach rules and the doors let him → every tile each
   *  block stood on. Each sequence ends with the save written and loaded: the blocks must come back where they were */
  function play(data, len) {
    const c = compile(data), T = c.tiles, W = T.w, list = blockEnts(c), E = Object.values(c.ents), rnd = mulberry32(7);
    const D0 = { open: Object.fromEntries(E.filter((e) => 'LB'.includes(e.glyph)).map((e) => [e.id, true])), state: Object.fromEntries(E.filter((e) => e.glyph === 's').map((e) => [e.id, true])) };
    const doorAt = new Map(E.map((e) => [e.t, e])), cleared = new Set(c.rooms.map((r) => r.id)), entry = E.find((e) => e.glyph === '@').t;
    const seen = Object.fromEntries(list.map((e) => [e.id, new Set([e.t])])), memo = new Map();
    let pushes = 0;
    /** the pushes open to Pip at `pos` with the blocks on bl: [{ i, dir, to, pos }] */
    const options = (bl, pos, D) => {
      const pass = (t) => doorTakesBlock(doorAt.get(t), D, {}, { clear: () => true }, (pid) => bl.includes(c.ents[pid].t));
      const R = new Set([pos]), stack = [pos];
      while (stack.length) {
        const a = stack.pop();
        for (const d of [-W, 1, W, -1, -2 * W, 2, 2 * W, -2]) {
          const b = a + d;
          if (b < 0 || b >= T.g.length || R.has(b) || !reachStep(c, a, b) || bl.includes(b) || (T.cls[b] === 5 && !pass(b))) continue;
          R.add(b); stack.push(b);
        }
      }
      const out = [];
      bl.forEach((t, i) => { for (const dir of 'NESW') {
        const from = pushFrom(c, t, dir);
        if (!R.has(from)) continue;
        const to = pushTarget(c, list, bl, i, dir, { pass, cleared, done: true });
        if (to >= 0) out.push({ i, dir, to, pos: from });
      } });
      return out;
    };
    for (let n = 0; n < 1000; n++) {
      const S = freshState(1);
      S.dungeons = { [c.id]: structuredClone(D0) };
      let pos = entry, last = null;
      for (let k = 0; k < len; k++) {
        const D = S.dungeons[c.id], bl = blockTiles(c, D, list), key = bl.join() + '|' + pos;
        const ms = memo.get(key) || memo.set(key, options(bl, pos, D)).get(key);
        if (!ms.length) break;
        // three times in four he keeps pushing the same way when he can, so a sequence crosses a room
        const on = last && rnd() < 0.75 ? ms.find((x) => x.i === last.i && x.dir === last.dir) : null;
        const m = (last = on || ms[Math.floor(rnd() * ms.length)]);
        saveBlock(S, c.id, c, list[m.i].id, m.to);
        seen[list[m.i].id].add(m.to);
        pos = m.pos; pushes++;
      }
      const back = loadSave(JSON.parse(JSON.stringify(S)), 1);
      expect(blockTiles(c, back.dungeons[c.id], list)).toEqual(blockTiles(c, S.dungeons[c.id], list));
    }
    return { pushes, c, seen: Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, [...v].sort((a, b) => a - b)])) };
  }
  for (const [data, len] of [[FX_BLOCKS, 40], [FX_CORNER, 40], [SANDBOX, 60]]) {
    test(`${data.id}: 1,000 random push sequences reach exactly the solver's block tiles`, () => {
      const r = play(data, len), solved = solve(r.c).blocks;
      console.log(`[agree] ${data.id}: ${r.pushes} pushes, block tiles`, Object.fromEntries(Object.entries(solved).map(([k, v]) => [k, v.length])));
      expect(r.pushes).toBeGreaterThan(1000);
      expect(r.seen).toEqual(solved);
    });
  }
});

describe('hidden bridges and pit-plates (S-060)', () => {
  // @ and a crystal on this side, the chest and the way out over a pit two tiles wide
  const MAP = ['########', '#l.__..#', '#s.==.c#', '#@.__..#', '#####X##'], BRIDGE = { kind: 'bridge', when: 'lit:[r1:l1]', tiles: [[3, 2], [4, 2]] };
  const fx = (ents = {}, more = {}) => dungeon('fx_bridge', MAP, [['r1', [0, 0, 8, 5]]], { entities: { 'r1:s1': { lights: ['r1:l1'] }, 'r1:bridge': BRIDGE, ...ents }, ...more });
  const why = (d) => { try { compile(d); return ''; } catch (e) { return e.message; } };
  test('its tiles are a pit in the compiled map; the solver raises it when its condition holds', () => {
    const c = compile(fx()), pit = tileAt(c, 3, 1);
    expect(c.ents['r1:bridge'].tiles).toEqual([tileAt(c, 3, 2), tileAt(c, 4, 2)]);
    for (const t of c.ents['r1:bridge'].tiles) expect([c.tiles.cls[t], c.tiles.y[t]]).toEqual([c.tiles.cls[pit], -4]);
    const k = (col, row) => c.cells.kind[((row + 4) * 2) * c.size + (col + 4) * 2];
    expect([k(3, 2), k(4, 2), k(3, 1)]).toEqual([CELL_PIT, CELL_PIT, CELL_PIT]);
    const r = solve(c);
    expect([r.errors, r.warnings, c.warnings]).toEqual([[], [], []]);
    const go = (solution) => solve(compile(fx({}, { solution }))).errors;
    expect(go([['hit', 'r1:s1'], ['open', 'r1:c1'], ['goto', 'r1:X1']])).toEqual([]);
    expect(go([['open', 'r1:c1']])).toEqual(['fx_bridge: solution step 1 (open r1:c1) is not legal here']);
  });
  test('without its lantern everything beyond is out of reach, and the message names the bridge', () => {
    const e = solve(compile(fx({ 'r1:s1': {} }))).errors;
    expect(e).toEqual(['fx_bridge: r1:X1 (5,4) unreachable; needs r1:bridge raised (lit:[r1:l1])', 'fx_bridge: r1:c1 (6,2) unreachable; needs r1:bridge raised (lit:[r1:l1])']);
  });
  test('one tile of it is still a gap to hop, up or not; a tile left out of it stays a deck', () => {
    const one = dungeon('fx_hop', ['#######', '#@.=.c#', '####X##'], [['r1', [0, 0, 7, 3]]], { entities: { 'r1:bridge': { kind: 'bridge', when: 'flag:never' } } });
    expect(solve(compile(one), { flags: [] }).errors).toEqual([]);
    const rest = compile(fx({ 'r1:bridge': { ...BRIDGE, tiles: [[3, 2]] } }));
    expect(rest.cells.kind[((2 + 4) * 2) * rest.size + (4 + 4) * 2]).toBe(CELL_BRIDGE);
    expect(solve(rest).errors).toEqual([]);   // (a hop over the one sunk tile onto the deck)
  });
  test('once raised it stays: a plate in its condition need not be held on', () => {
    // he steps off the plate to cross, so a live door in the bridge's place would never let him over
    const d = (when) => dungeon('fx_live', ['#########', '#@p.==.c#', '######X##'], [['r1', [0, 0, 9, 3]]], { entities: { 'r1:bridge': { kind: 'bridge', when } } });
    expect(solve(compile(d('plate:r1:p1'))).errors).toEqual([]);
    // Pip weighs down one plate, not two at once; with a block on the other he can
    const two = (rows, when) => solve(compile(dungeon('fx_two', ['#########', ...rows, '######X##'], [['r1', [0, 0, 9, 5]]], { entities: { 'r1:bridge': { kind: 'bridge', when } } }))).errors.filter((m) => m.includes('unreachable'));
    expect(two(['#@p.__.c#', '#...==..#', '#.p.__..#'], 'plates:[r1:p1,r1:p2]')).toContain('fx_two: r1:c1 (7,1) unreachable; needs r1:bridge raised (plates:[r1:p1,r1:p2])');
    expect(two(['#@p.__.c#', '#...==..#', '#.bP__..#'], 'plates:[r1:p1,r1:P1]')).toEqual([]);
  });
  test('faults: no condition, no tile, a tile that is no free =, no such room', () => {
    expect(why(fx({ 'r1:bridge': { ...BRIDGE, when: undefined } }))).toContain('r1:bridge is a hidden bridge: it needs the condition that raises it');
    expect(why(fx({ 'r1:bridge': { ...BRIDGE, tiles: [] } }))).toContain('r1:bridge has no = tiles in r1');
    expect(why(fx({ 'r1:bridge': { ...BRIDGE, tiles: [[3, 1]] } }))).toContain('r1:bridge tile (3,1) is not a free = of r1');
    expect(why(fx({ 'r1:other': BRIDGE }))).toContain('r1:other tile (3,2) is not a free = of r1');
    expect(why(fx({ 'r9:bridge': BRIDGE }))).toContain('r9:bridge names no room');
    expect(why(fx({ 'r1:bridge': { ...BRIDGE, when: 'lit:[r1:l9]' } }))).toContain('r1:l9');
  });
  test('a pit-plate: a P no block holds for the solver; only a P may be one', () => {
    const d = (kind) => dungeon('fx_pit', ['#######', '#@....#', '#.bP..#', '#.....#', '###D###', '#....c#', '###X###'], [['r1', [0, 0, 7, 5]], ['r2', [0, 4, 7, 3]]], { entities: { 'r1:D1': { when: 'plate:r1:P1' }, ...(kind ? { 'r1:P1': { kind } } : {}) } });
    expect(solve(compile(d())).errors.filter((e) => e.includes('unreachable'))).toEqual([]);
    expect(solve(compile(d('pitplate'))).errors).toContain('fx_pit: r2:c1 (5,5) unreachable; needs r1:D1 opened (plate:r1:P1)');
    expect(why(fx({ 'r1:s1': { kind: 'pitplate', lights: ['r1:l1'] } }))).toContain('r1:s1 is a pitplate but no P');
  });
});

describe('stairs, hatches, the flip and blocks that stay (S-060b)', () => {
  const why = (d) => { try { compile(d); return ''; } catch (e) { return e.message; } };
  // the annex (L2) holds the chest; its stair comes up beside r1's hatch
  const two = (hatch, more = {}) => ({ ...dungeon('fx_hatch', [], []), legend: { g: 'glowbud' }, levels: { L1: { at: [0, 0], map: ['#######', '#@l.^.#', '#.....#', '###X###'] }, L2: { at: [9, 0], map: ['######', '#^..c#', '######'] } },
    rooms: [{ id: 'r1', level: 'L1', box: [0, 0, 7, 4] }, { id: 'r2', level: 'L2', box: [0, 0, 6, 3] }], needsOnEntry: ['lantern'], entities: { 'r1:^1': { pair: 'r2:^1', ...hatch }, 'r2:^1': { pair: 'r1:^1', up: true } }, ...more });
  test('a hatch and a flight of steps are solid, used from beside; Pip comes out on the side it opens to, or the next with no block on it', () => {
    const c = compile(two({ lanternOnly: true, facing: Math.PI / 2 })), h = c.ents['r1:^1'], u = c.ents['r2:^1'];
    expect([h.kind, c.tiles.cls[h.t], u.kind, c.tiles.cls[u.t]]).toEqual(['hatch', 4, 'hatch', 4]);
    expect(h.lands).toEqual([tileAt(c, 5, 1), tileAt(c, 4, 2), tileAt(c, 3, 1)]);   // east first, then either side, never the wall
    expect(u.lands).toEqual([tileAt(c, 2, 1, [9, 0])]);
    expect(solve(c).errors).toEqual([]);
    const plain = compile({ ...two({}), entities: { 'r1:^1': { pair: 'r2:^1' }, 'r2:^1': { pair: 'r1:^1' } } });
    expect([plain.ents['r1:^1'].kind, plain.tiles.cls[plain.ents['r1:^1'].t], plain.ents['r1:^1'].lands]).toEqual(['warp', 2, [plain.ents['r1:^1'].t]]);
  });
  test('Lantern light opens one, a condition the other; until then what lies below is out of reach, and the message names the lid', () => {
    const go = (d, solution) => solve(compile({ ...d, solution })).errors;
    expect(go(two({ lanternOnly: true }), [['kindle', 'r1:^1'], ['warp', 'r1:^1'], ['open', 'r2:c1'], ['warp', 'r2:^1'], ['goto', 'r1:X1']])).toEqual([]);
    expect(go(two({ lanternOnly: true }), [['warp', 'r1:^1']])).toEqual(['fx_hatch: solution step 1 (warp r1:^1) is not legal here']);
    expect(solve(compile(two({ lanternOnly: true }, { needsOnEntry: [] }))).errors).toEqual(['fx_hatch: r2:c1 (4,1) unreachable; needs r1:^1 opened (the lantern)']);
    expect(go(two({ when: 'lit:[r1:l1]' }), [['kindle', 'r1:l1'], ['warp', 'r1:^1'], ['open', 'r2:c1']])).toEqual([]);
    expect(solve(compile(two({ when: 'lit:[r1:l1]' }, { needsOnEntry: [] }))).errors).toEqual(['fx_hatch: r2:c1 (4,1) unreachable; needs r1:^1 opened (lit:[r1:l1])']);
  });
  test('a lantern that is dry nobody kindles', () => {
    const d = two({ when: 'lit:[r1:l1]' });
    expect(solve(compile({ ...d, entities: { ...d.entities, 'r1:l1': { dry: true } } })).errors).toEqual(['fx_hatch: r2:c1 (4,1) unreachable; needs r1:^1 opened (lit:[r1:l1])']);
  });
  test('a hatch to a room still to come is sealed: it compiles, leads nowhere and is no error; a pair that is simply missing is', () => {
    const d = two({ pair: 'r9:^1' }), rest = { ...d, levels: { L1: d.levels.L1 }, rooms: d.rooms.slice(0, 1), entities: { 'r1:^1': { pair: 'r9:^1' } } };
    const c = compile({ ...rest, levelsToCome: { LA: 'later' } });
    expect([c.ents['r1:^1'].sealed, c.ents['r1:^1'].kind, c.warps, solve(c).errors]).toEqual([true, 'hatch', [], []]);
    expect(why(rest)).toBe('fx_hatch: r1:^1 warp pair r9:^1 is not on the map');
    expect(why({ ...rest, entities: { 'r1:^1': { pair: 'r1:^9' } }, levelsToCome: { LA: 'later' } })).toContain('warp pair r1:^9 is not on the map');
  });
  test('a boss door\'s second bar: the Root Key alone does not open it, the block on the plate does the rest', () => {
    const d = (o) => dungeon('fx_bar', ['#######', '#@.bP.#', '#K...r#', '###B###', '#c....#', '###X###'], [['r1', [0, 0, 7, 4]], ['r2', [0, 3, 7, 3]]], { entities: { 'r1:B1': { when: 'plate:r1:P1' } }, ...o });
    expect(solve(compile(d({ solution: [['open', 'r1:K1'], ['push', 'r1:b1', 'E'], ['unlock', 'r1:B1'], ['open', 'r2:c1']] }))).errors).toEqual([]);
    for (const [solution, n, what] of [[[['open', 'r1:K1'], ['unlock', 'r1:B1']], 2, 'unlock r1:B1'], [[['push', 'r1:b1', 'E'], ['unlock', 'r1:B1']], 2, 'unlock r1:B1']]) expect(solve(compile(d({ solution }))).errors).toEqual([`fx_bar: solution step ${n} (${what}) is not legal here`]);
  });

  // the crystal lights the lantern that opens the bud to the wheel and the chest; the wheel puts it out
  const FLIP = (o = {}, ents = {}) => dungeon('fx_flip', ['#########', '#@.l.#..#', '#.s..g.s#', '#....#.c#', '###X#####'], [['r1', [0, 0, 6, 5]], ['r2', [5, 0, 4, 5]]], { legend: { g: 'glowbud' },
    entities: { 'r1:s1': { lights: ['r1:l1'] }, 'r1:g1': { lit: ['r1:l1'] }, 'r2:s1': { flip: 'fx.wheel' }, ...ents }, flip: { shut: ['r1:l1', 'r1:g1'] }, ...o });
  test('the flip shuts what it names once, the entities it changes are as `then` says, and the condition `flip` holds from it on', () => {
    const c = compile(FLIP({ flip: { shut: ['r1:l1', 'r1:g1'], then: { 'r1:l1': { dry: true } }, cues: { r1: 'x' } } }));
    expect(c.flip).toEqual({ ent: 'r2:s1', flag: 'fx.wheel', shut: ['r1:l1', 'r1:g1'], then: { 'r1:l1': { dry: true } }, cues: { r1: 'x' } });
    expect([now(c.ents['r1:l1'], false).dry, now(c.ents['r1:l1'], true).dry, now(c.ents['r1:s1'], true) === c.ents['r1:s1']]).toEqual([undefined, true, true]);
    const steps = [['hit', 'r1:s1'], ['goto', 'r2:c1'], ['hit', 'r2:s1']], { trace, bad, M } = replay(c, steps), v = trace.map((t) => M.view(t.f, t.bl));
    expect([bad, v.map((x) => [x.lit['r1:l1'], x.doors['r1:g1'], x.flip])]).toEqual([-1, [[true, true, false], [true, true, false], [false, false, true]]]);
    expect(replay(c, [...steps, ['hit', 'r2:s1']]).bad).toBe(3);   // it turns once
    expect([doorOpen('flip', { flip: () => true }), doorOpen('flip', { flip: () => false }), doorOpen('flip', {})]).toEqual([true, false, false]);
  });
  test('a flip that shuts Pip in is a soft-lock, whenever he hits it; one he can undo is not', () => {
    expect(solve(compile(FLIP())).errors).toEqual(['fx_flip: after r2:s1 hit, r1:X1 (3,4) can no longer be reached']);   // the crystal is on the other side
    expect(solve(compile(FLIP({ needsOnEntry: ['lantern'] }))).errors).toEqual([]);   // he kindles the bud from where he stands
    expect(solve(compile(FLIP({ needsOnEntry: ['lantern'], flip: { shut: ['r1:l1', 'r1:g1'], then: { 'r1:g1': { lampsOnly: true } } } }))).errors[0]).toContain('after r2:s1 hit');
  });
  test('early: what he left behind when he flipped as soon as he could must still be there for him after', () => {
    // a chest behind a crystal's door that the flip shuts for good: he who opened it first never notices
    const d = (solution) => dungeon('fx_early', ['#######', '#@l.s.#', '#.s...#', '###g###', '#..c..#', '###X###'], [['r1', [0, 0, 7, 4]], ['r2', [0, 3, 7, 3]]], { legend: { g: 'glowbud' }, solution,
      entities: { 'r1:s1': { flip: 'fx.wheel' }, 'r1:s2': { lights: ['r1:l1'] }, 'r1:g1': { lit: ['r1:l1'] }, 'r2:X1': {} }, flip: { shut: ['r1:l1', 'r1:g1'], then: { 'r1:s2': { lights: [] } } } });
    expect(solve(compile(d([['hit', 'r1:s2'], ['open', 'r2:c1'], ['hit', 'r1:s1']]))).errors.join()).toMatch(/fx_early: after r1:s1 hit, r2:(X1|c1) .* can no longer be reached/);
  });
  test('faults: a second flip, a flip on no switch, unknown names, a door left out that listens to a lantern it puts out', () => {
    expect(why(FLIP({}, { 'r1:s1': { flip: 'two' } }))).toContain('fx_flip: r2:s1 is a second flip (one a dungeon)');
    expect(why(FLIP({}, { 'r2:s1': {}, 'r1:l1': { flip: 'fx' } }))).toContain('r1:l1 has a flip but is no switch s');
    expect(why(FLIP({}, { 'r2:s1': {} }))).toBe('fx_flip: no switch has a flip');
    expect(why(FLIP({ flip: { shut: ['r1:l1'] } }))).toBe('fx_flip: the flip puts out r1:l1, which r1:g1 listens to: name it in shut too');
    expect(why(FLIP({ flip: { shut: ['r1:l9'], then: { 'r1:s9': {} }, cues: { r9: 'x' } } }))).toBe("fx_flip: the flip shuts r1:l9, which is no lantern, door, hatch, switch or bridge\nfx_flip: the flip changes unknown r1:s9\nfx_flip: the flip's cue names unknown room r9");
    expect(why(FLIP({ flip: { shut: ['r1:l1', 'r1:g1'], then: { 'r1:g1': { lit: ['r1:l7'] }, 'r1:s1': { lights: ['r1:l1'] } } } }))).toBe('fx_flip: after the flip r1:g1 names unknown r1:l7');
    expect(why(FLIP({}, { 'r1:g1': { lampsOnly: true } }))).toContain('r1:g1 opens by its lanterns only (lampsOnly), but its lit list names none');
  });

  test('a block that stays never enters a doorway; one with a lever in its room is searched by itself, to the same end as in full', () => {
    // two rooms with a block, a plate and a lever each: together 9 × 9 places and more
    const d = (stays) => dungeon('fx_stay', ['#########', '#@..#...#', '#.b.O.b.#', '#..P#P..#', '#r..#..r#', '##X###D##', '#####..c#', '#########'],
      [['r1', [0, 0, 5, 6]], ['r2', [4, 0, 5, 6]], ['r3', [4, 5, 5, 3]]], { entities: { 'r1:b1': { stays }, 'r2:b1': { stays }, 'r2:D1': { when: ['plate:r1:P1', 'plate:r2:P1'] } } });
    const c = compile(d(true)), loose = compile(d(undefined)), door = c.ents['r1:O1'].t;
    const quick = solve(c), full = solve(c, { exact: true }), out = solve(loose);
    expect([quick.errors, full.errors]).toEqual([[], []]);
    expect(quick.blocks).toEqual(full.blocks);
    expect(quick.states * 4).toBeLessThan(full.states);
    expect([quick.blocks['r1:b1'].includes(door), out.blocks['r1:b1'].includes(door)]).toEqual([false, true]);
    // where a block does shut Pip off from something its place counts, though its room has a lever: here he cannot get to it any more
    const cut = compile(dungeon('fx_cut', ['##########', '#@.....###', '#..b.#.r.#', '#....#...#', '######X###'], [['r1', [0, 0, 10, 5]]], { entities: { 'r1:b1': { stays: true } } }));
    for (const o of [{}, { exact: true }]) expect(solve(cut, o).errors).toEqual(['fx_cut: after r1:b1 pushed E to (4,1), r1:X1 (6,4) can no longer be reached']);
    // and here the block lies where the ledge he comes round to is jumped down from
    const ledge = compile({ ...dungeon('fx_ledge', [], []), levels: { L1: { at: [0, 0], map: ['##########', '#333..b.@#', '#^3##....#', '#####^..r#', '######X###'] }, L2: { at: [12, 0], map: ['#####', '#^.^#', '#####'] } },
      rooms: [{ id: 'r1', level: 'L1', box: [0, 0, 10, 5] }, { id: 'r2', level: 'L2', box: [0, 0, 5, 3] }], entities: { 'r1:b1': { stays: true }, 'r1:^2': { pair: 'r2:^1' }, 'r2:^1': { pair: 'r1:^2' }, 'r2:^2': { pair: 'r1:^1' }, 'r1:^1': { pair: 'r2:^2', when: 'flag:never' } } });
    for (const o of [{}, { exact: true }]) expect(solve(ledge, { flags: [], ...o }).errors).toEqual(['fx_ledge: after r2:^2 taken, r1:X1 (6,4) can no longer be reached']);
    // without its lever a corner is for ever, and still found
    const lost = { ...d(true), levels: { L1: { at: [0, 0], base: 0, map: d(true).levels.L1.map.map((s) => s.replace('#r', '#.')) } } };
    expect(solve(compile(lost)).errors.join()).toContain('(no reset lever in r1)');
  });
  test('a hatch comes out only where he can step up from it: not onto a ledge two digits higher, nor off one', () => {
    const c = compile(dungeon('fx_step', ['#######', '#@.2..#', '#..^2.#', '#.....#', '#..^..#', '##X####'], [['r1', [0, 0, 7, 6]]], { entities: { 'r1:^1': { pair: 'r1:^2', up: true }, 'r1:^2': { pair: 'r1:^1' } } }));
    expect(c.ents['r1:^1'].lands.map((t) => [c.tiles.col[t], c.tiles.row[t]]).sort()).toEqual([[2, 2], [3, 3]]);
  });
});

describe('a new visit: Save & Quit and Continue, or home and back (rule 3)', () => {
  const both = (d) => { const c = compile(d), a = solve(c), b = solve(c, { exact: true }); expect(a.errors).toEqual(b.errors); return a; };
  const wave = { spawns: { r2: [{ wave: 1, species: 'slime', n: 1, at: 'e' }] } };
  test('a block left before the way in, with nothing but a wall behind it, shuts its lever in: refused, though he can pull it while he is there', () => {
    const d = (row) => dungeon('fx_lockout', ['##########', row, '#...#.b.r#', '#...#....#', '########X#'], [['r1', [0, 0, 5, 5]], ['r2', [4, 0, 6, 5]]], { entities: { 'r2:b1': { stays: true } } });
    expect(both(d('#@..O.####')).errors).toEqual(['fx_lockout: after r2:b1 pushed N to (5,1) and a new visit, r2:X1 (8,4) can no longer be reached']);
    expect(both(d('#@..O...##')).errors).toEqual([]);   // with room behind it he pushes it in from the doorway
  });
  test('the idle player: a chest he has not opened yet is lost with it (the usual search has him open it as he passes)', () => {
    const c = compile(dungeon('fx_idle', ['##########', '#@..O.####', '#...#.b.r#', '#...#...c#', '#X########'], [['r1', [0, 0, 5, 5]], ['r2', [4, 0, 6, 5]]], { entities: { 'r2:b1': { stays: true } } }));
    expect(solve(c).errors).toEqual([]);
    for (const o of [{}, { exact: true }]) expect(solve(c, { idle: true, ...o }).errors).toEqual(['fx_idle: after r2:b1 pushed N to (5,1) and a new visit, r2:c1 (8,3) can no longer be reached']);
  });
  test('so too in a room whose wave is about again: from the doorway he pushes the block, once inside it keeps still until the room is cleared', () => {
    const d = dungeon('fx_back', ['##########', '#@..O...r#', '#...#.b..#', '#...#.e.c#', '#X########'], [['r1', [0, 0, 5, 5]], ['r2', [4, 0, 6, 5]]], { ...wave, entities: { 'r2:b1': { stays: true } } });
    expect(both(d).errors).toEqual([]);
    const c = compile(d), at = (steps) => replay(c, steps).bad, left = [['clear', 'r2'], ['push', 'r2:b1', 'N'], ['push', 'r2:b1', 'W'], ['visit']];
    expect(at([['push', 'r2:b1', 'N']])).toBe(0);                          // the wave
    expect(at([...left, ['push', 'r2:b1', 'E']])).toBe(-1);                // before the door: in with it
    expect(at([...left, ['push', 'r2:b1', 'E'], ['push', 'r2:b1', 'E']])).toBe(5);   // he stands inside now, among them
    expect(at([...left, ['push', 'r2:b1', 'E'], ['clear', 'r2'], ['push', 'r2:b1', 'E']])).toBe(-1);
  });
  test('it brings back the waves, never a door one of them opened, and no way out of a dead end', () => {
    const d = dungeon('fx_visit', ['#########', '#@.D..X.#', '#.e#...c#', '#########'].map((s) => s.replace('X', '.')), [['r1', [0, 0, 4, 4]], ['r2', [3, 0, 6, 4]]], { spawns: { r1: wave.spawns.r2 }, entities: { 'r1:D1': { when: 'clear' } } });
    const c = compile({ ...d, levels: { L1: { at: [0, 0], map: ['#########', '#@.D....#', '#.e#...c#', '#X#######'] } } });
    const { trace, bad, M } = replay(c, [['clear', 'r1'], ['goto', 'r2:c1'], ['visit']]), v = M.view(trace[2].f, trace[2].bl);
    expect([bad, v.cleared, v.doors['r1:D1'], trace[2].pos === M.entry]).toEqual([-1, [], true, true]);
    // (down off the ledge and no way up again: a Continue would take him back to the entrance, but that is no answer)
    expect(both(dungeon('fx_dead', ['#######', '#@33..#', '#33##.#', '#X#####'], [['r1', [0, 0, 7, 4]]])).errors).toEqual(['fx_dead: after a drop to (4,1), r1:X1 (1,3) can no longer be reached']);
  });
});

test('a prop straight behind a one-tile gap is a warning: he would hop into its side (Under the Roots\' second crystal was)', () => {
  const at = (row) => compile(dungeon('fx_land', ['#######', '#..@..#', '#_____#', row, '#.....#', '###X###'], [['r1', [0, 0, 7, 6]]])).warnings;
  expect(at('#...s.#')).toEqual(['fx_land: r1:s1 stands where the hop over (4,2) comes down']);
  expect(at('#.....#')).toEqual([]);
});

describe('the reduced search says what the full one does', () => {
  const both = (d, o = {}) => { const c = compile(d), a = solve(c, o), b = solve(c, { exact: true, ...o }); expect([a.errors, a.blocks]).toEqual([b.errors, b.blocks]); return a.errors; };
  const S = { entities: { 'r1:b1': { stays: true } } };
  test('the lever is pulled from every side of it: from one of them the block it brings back shuts him in', () => {
    expect(both(dungeon('fx_shutin', ['########', '#.....##', '###r#.##', '##..b.##', '#####..#', '#####@.#', '######X#'], [['r1', [0, 0, 8, 7]]], S))).toEqual(['fx_shutin: after r1:r1 pulled, r1:X1 (6,6) can no longer be reached']);
  });
  test('and only from a tile within a digit of it', () => {
    // the lever's one other neighbour is a ledge: with the block below it he never gets at it again
    expect(both(dungeon('fx_high', ['########X###', '#r2..2DP...#', '#....@#..#r#', '#..b.P#....#', '#.##..#1b###', '############'], [['r1', [0, 0, 7, 6]], ['r2', [6, 0, 6, 6]]],
      { entities: { 'r1:D1': { when: 'plate:r1:P1' }, 'r1:b1': { stays: true }, 'r2:b1': { stays: true } } }))).toEqual(['fx_high: after r1:b1 pushed W to (1,2), r2:X1 (8,0) can no longer be reached']);
  });
  test('a block whose own start is in the way is pushed aside', () => {
    expect(both(dungeon('fx_aside', ['#######', '#@...r#', '#.....#', '#.b...#', '##X####'], [['r1', [0, 0, 7, 5]]], S))).toEqual([]);
  });
  test('a shut door between two halves of the same room is no way round a block', () => {
    expect(both(dungeon('fx_halves', ['#########', '#@b..1..#', '#...#..r#', '#...D.s.#', '#####X###'], [['r1', [0, 0, 9, 5]]], { entities: { 'r1:b1': { stays: true }, 'r1:D1': { when: 'switch:r1:s1' } } })))
      .toEqual(['fx_halves: after r1:b1 pushed E to (3,1), r1:X1 (5,4) can no longer be reached']);
  });
  test('a door reached by a hop counts as a way into the room, and so does the next of two side by side', () => {
    // (6,1) is a pit: the arch (5,1) is reached from (7,1) alone, over it
    expect(both(dungeon('fx_hopdoor', ['######X####', '#...O_...##', '#@..#l.b.##', '##_##._...#', '#...#...r##', '###########'], [['r1', [0, 0, 5, 6]], ['r2', [4, 0, 7, 6]]], { entities: { 'r2:b1': { stays: true } } })).at(-1)).toMatch(/ and a new visit, r2:X1 .* can no longer be reached$/);
    expect(both({ ...dungeon('fx_doors', ['############', '#1.21L11.1P#', '#1.12O...s.#', '#c#1k#2b.1r#', '###.@#2...##', '#######X####'], [['r1', [0, 0, 6, 6]], ['r2', [5, 0, 7, 6]]], { spawns: { r2: [{ wave: 1, species: 'slime', n: 1, at: [[8, 1]] }] }, entities: { 'r2:b1': { stays: true }, 'r1:k1': { when: 'plate:r2:P1' } } }) }).at(-1)).toBe('fx_doors: after r2:b1 pushed W to (6,2) and a new visit, r2:X1 (7,5) can no longer be reached');
  });
  test('a doorway that shuts with him in it: he may leave it either way, not both', () => {
    const d = dungeon('fx_shutdoor', ['###############', '####...D..r####', '###..#s##..####', '###.######.b..#', '#..@#########.#', '##X############'], [['r1', [0, 0, 8, 6]], ['r2', [7, 0, 8, 6]]], { entities: { 'r1:D1': { when: 'switch:r1:s1' } } });
    expect(both(d)).toEqual(['fx_shutdoor: after r2:b1 pushed E to (12,3), r1:X1 (2,5) can no longer be reached']);
  });
  test('250 random maps: never does it pass what the full search refuses, and it finds the blocks on the same tiles', () => {
    let n = 0, fewer = 0, ok = 0;
    for (let seed = 1; n < 250; seed++) {
      let c;
      try { c = compile(mapOf(seed)); } catch (e) { continue; }   // (a room cut in two)
      if (!c.stays.length) continue;
      const a = solve(c, { cap: 1200 }), b = solve(c, { exact: true, cap: 1200 });
      if (b.states < 6 || b.states > 1200) continue;
      n++;
      if (a.states < b.states) fewer++;
      if (b.ok) ok++;
      if (a.ok && !b.ok) throw new Error(`seed ${seed}: ${b.errors}\n${mapOf(seed).levels.L1.map.join('\n')}`);
      if (a.ok) expect([seed, a.blocks]).toEqual([seed, b.blocks]);
    }
    expect([fewer > 100, ok > 60]).toEqual([true, true]);
  }, 30000);
});
