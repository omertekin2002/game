// Under the Roots (S-059, S-060; docs/roadmap/bible/dungeons.md#d1), its nine rooms, and what the engine learned for them, for every
// dungeon: a fixed grid, an X with its own way out, signs, waves at given tiles, a room's echo, raised floors that take a hop,
// a pit's true edge, a hidden bridge in the world, the hints, the dungeons' own pieces (js/props-dungeon.js). (A hidden bridge and a
// pit-plate for the solver: tests/dungeon-compile.test.js.) Run with `bun test`; the in-page `dungeons` suite
// (js/debug/tests/under-roots.js) plays it.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generateRealm, PALETTES, REALMS } from '../js/realms/index.js';
import { DungeonWorld, DUNGEON_DATA } from '../js/realms/recipes/dungeon.js';
import { compile, solve } from '../js/realms/dungeon-compile.js';
import { bridgeUp, mapModel, plateDown, query, wavePlan } from '../js/dungeon-puzzle.js';
import { dungeonHint } from '../js/dungeon-hints.js';
import { portalState } from '../js/portals.js';
import { has, t as text } from '../js/text/index.js';
import { mapBlocks } from './lib/bible-maps.js';
import { dungeonPrint } from './lib/world-print.js';
import DATA from '../js/realms/dungeons/under_roots.js';
import PRINT from './fixtures/realm-prints/under_roots.json';

const R = REALMS.under_roots, W = generateRealm('under_roots'), C = W.dungeon, E = C.ents;
const at = (col, row, L = W) => ({ x: 2 * col + 9 - L.half, z: 2 * row + 9 - L.half });
const NAMES = ['window', 'location'];
let before = [], moveCircle, layoutDungeon, LEDGE_H, pieceTris, K, DUNGEON_PIECES, PIT_R;   // (js/core.js, which these load, needs a window)
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  ({ moveCircle } = await import('../js/phys.js'));
  K = await import('../js/props-interior.js');
  ({ layoutDungeon, LEDGE_H, pieceTris } = K);
  ({ DUNGEON_PIECES, PIT_R } = await import('../js/props-dungeon.js'));
});
afterAll(() => { for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } });
/** a one-room dungeon of `rows` (and more data) */
const tiny = (rows, o = {}) => ({ id: 'tiny', kind: 'dungeon', parent: 'home', door: 'x', levels: { L1: { at: [0, 0], base: 0, map: rows } },
  rooms: [{ id: 'r1', name: 'r1', level: 'L1', box: [0, 0, rows[0].length, rows.length], ...(o.room || {}) }], ...o });
const build = (data, fn) => {
  DUNGEON_DATA[data.id] = data;
  try { const L = new DungeonWorld({ ...R, id: data.id, data: data.id, palette: 'under_roots', size: compile(data).size }); L.generate(); return fn(L); } finally { delete DUNGEON_DATA[data.id]; }
};

describe('the realm', () => {
  test('hidden till Wenna wakes, below the Nook; its prints frozen, nothing unreachable or carved, every view on the floor, ≤ 150 ms', () => {
    expect(R).toMatchObject({ kind: 'dungeon', recipe: 'dungeon', data: 'under_roots', parent: 'home', hidden: true, hiddenTill: 'flag:wennaAwake', arrive: 'entry', music: 'under_roots', size: 112 });
    expect(R.debug).toBeUndefined();
    expect(dungeonPrint(W)).toEqual(PRINT);
    expect([W.unreachable, W.carved]).toEqual([[], 0]);
    expect(W.genMs).toBeLessThan(150);
    expect(R.views).toHaveLength(4);
    const rooms = R.views.map((v) => { expect(W.walkable(v.x, v.z)).toBe(true); return C.rooms[W.roomAt(v.x, v.z)].id; });
    expect(rooms).toEqual(['r1', 'r2', 'r5', 'r7']);
    expect(PALETTES.under_roots.colours.dark).toBe(0x1e1610);
    expect(W.regions.map((r) => [r.ambient, r.card])).toEqual(Array(9).fill(['under_roots', false]));
    expect(Object.keys(R.beds)).toEqual(['under_roots']);
  });
  test('the stair in the Nook and the way back up open with the flag, not before', () => {
    const nook = generateRealm('nook'), down = nook.portals.find((p) => p.id === 'nook:stair'), [up, lift] = W.portals;
    expect(W.portals).toHaveLength(2);
    expect(lift).toMatchObject({ id: 'under_roots:lift', verb: 'Use', name: 'Root Lift', to: { realm: 'nook', spawn: 'lift' }, done: true, ...at(30, 28) });
    expect(nook.spawns.lift).toBeDefined();
    expect(up).toMatchObject({ id: 'under_roots:exit', verb: 'Enter', name: "Pip's Nook", to: { realm: 'nook', spawn: 'stair' }, ...at(15, 0) });
    for (const p of [down, up, lift]) expect([{}, { wennaAwake: true }].map((flags) => portalState(p, { flags }))).toEqual(['hidden', 'open']);
  });
  test('the map is the bible\'s L1, every row of it, with no opt-out; only the cellars wait for their step', () => {
    const bible = mapBlocks(readFileSync(join(import.meta.dir, '../docs/roadmap/bible/dungeons.md'), 'utf8')).find((b) => b.id === 'under_roots' && b.level === 'L1').lines, L1 = DATA.levels.L1;
    expect(L1.map).toEqual(bible);
    expect([L1.map.length, 'mapFromBible' in L1, Object.keys(DATA.levelsToCome)]).toEqual([41, false, ['LA']]);
  });
  test('nine rooms; r6 and r7 dark, the hall and the heartwood higher', () => {
    expect(C.rooms.map((r) => [r.id, r.name, r.box.join(), r.dark, r.ceil])).toEqual([['r1', 'The Root Stair', '10,0,11,9', false, 5], ['r2', 'The Drip Hall', '10,8,11,9', false, 5], ['r3', 'The Rolled Tunnel', '0,8,11,9', false, 5],
      ['r4', 'The Echo Gallery', '20,8,11,9', false, 5], ['r5', 'The Bud Chamber', '20,16,11,9', false, 5], ['r6', 'The Dark Root Run', '10,16,11,9', true, 5], ['r7', 'The Glow Pit', '0,16,11,9', true, 5],
      ['r8', "Sir Rollo's Rolling Hall", '0,24,21,17', false, 7], ['r9', 'The Heartwood', '20,24,11,9', false, 8]]);
    expect([W.palette.dark.ambient >= 0.22, W.palette.dark.fog.slice(0, 2)]).toEqual([true, [2, 14]]);
  });
});

describe('the puzzle', () => {
  test('solves; the step\'s ids stand on its tiles', () => {
    const r = solve(C);
    expect([r.errors, r.warnings, C.warnings]).toEqual([[], [], []]);
    const tiles = { 'r1:?1': [13, 3], 'r1:X1': [15, 0], 'r2:s1': [15, 12], 'r2:l1': [11, 11], 'r2:l2': [11, 13], 'r3:g1': [10, 12], 'r2:L1': [20, 12], 'r3:&1': [2, 10], 'r3:b1': [4, 11], 'r3:P1': [4, 14],
      'r3:k1': [6, 14], 'r3:r1': [5, 9], 'r4:s1': [25, 9], 'r4:s2': [27, 14], 'r4:l1': [21, 14], 'r4:l2': [24, 15], 'r4:l3': [28, 15], 'r4:c1': [29, 9], 'r4:D1': [26, 16], 'r5:$1': [25, 20],
      'r2:g1': [15, 16], 'r6:g1': [20, 20], 'r6:%1': [11, 17], 'r6:c1': [19, 17], 'r6:k1': [15, 20], 'r6:l1': [11, 23], 'r6:l2': [19, 23], 'r7:L1': [10, 20], 'r7:l1': [5, 17], 'r7:l2': [9, 17], 'r7:l3': [5, 23], 'r7:l4': [9, 23],
      'r7:K1': [1, 18], 'r7:c1': [1, 22], 'r7:B1': [2, 24], 'r8:P1': [5, 29], 'r8:P2': [15, 29], 'r8:P3': [10, 36], 'r8:M1': [10, 31], 'r8:D1': [20, 28], 'r9:I1': [25, 28], 'r9:X1': [30, 28] };
    expect(Object.fromEntries(Object.keys(tiles).map((k) => [k, [E[k].col, E[k].row]]))).toEqual(tiles);
    expect(E['r2:s1'].y).toBeCloseTo(0.6, 5);   // on the raised root
    expect(E['r7:bridge'].tiles.map((t) => [C.tiles.col[t], C.tiles.row[t]])).toEqual([[6, 20], [5, 20], [4, 20], [3, 20]]);
    expect(E['r9:I1'].y).toBeCloseTo(0.3, 5);   // on its dais
    const chests = Object.values(E).filter((e) => 'c&%K$'.includes(e.glyph));
    expect([chests.filter((e) => e.glyph === 'c').map((e) => e.gems), chests.map((e) => e.glyph).sort().join('')]).toEqual([[40, 40, 40], '$%&Kccc']);
  });
  /** the faults of the dungeon with other entities, without its solution */
  const broken = (ents, o = {}) => solve(compile({ ...DATA, solution: null, ...o, entities: { ...DATA.entities, ...ents } })).errors.join('\n');
  const steps = (solution, o = {}) => solve(compile({ ...DATA, ...o, solution })).errors;
  const till = (id) => DATA.solution.slice(0, DATA.solution.findIndex(([, e]) => e === id));
  test('each link of the chain is needed: without it the Lantern is out of reach', () => {
    expect(broken({ 'r2:s1': { lights: ['r2:l1'] } })).toContain('r3:g1 opened');
    expect(broken({ 'r4:s2': {} })).toContain('r4:D1 opened');
    expect(steps(DATA.solution.filter(([a, e]) => a !== 'clear' || e !== 'r3'))[0]).toContain('push r3:b1');   // a block keeps still while the wave is about
  }, 20000);
  test('the second half needs every lantern of the pit, the Dimlings gone, the Root Key and the boss', () => {
    const skip = (a, e) => steps(DATA.solution.filter((x) => x[0] !== a || x[1] !== e))[0];
    const legal = (n, a, e) => `under_roots: solution step ${n} (${a} ${e}) is not legal here`, nth = (e) => DATA.solution.findIndex((x) => x[1] === e);
    for (const l of ['r7:l1', 'r7:l2', 'r7:l3', 'r7:l4']) expect([l, skip('kindle', l)]).toEqual([l, legal(nth('r7:K1'), 'open', 'r7:K1')]);
    expect(skip('clear', 'r6')).toBe(legal(nth('r6:k1'), 'take', 'r6:k1'));
    expect(skip('open', 'r7:K1')).toBe(legal(nth('r7:B1'), 'unlock', 'r7:B1'));
    expect(skip('clear', 'r8')).toBe(legal(nth('r9:I1'), 'goto', 'r9:I1'));
  }, 30000);
  test('without the Lantern nobody gets past r5, and the bridge is what the west bank waits for', () => {
    const none = broken({}, { chests: { ...DATA.chests, 'r5:$1': { item: 'map' } } });
    for (const e of ['r9:X1', 'r7:B1', 'r6:%1', 'r7:K1']) expect(none).toContain(`${e} (${E[e].col},${E[e].row}) unreachable`);
    const dark = broken({ 'r7:bridge': { ...DATA.entities['r7:bridge'], when: 'plate:r8:P1' } });
    expect(dark).toContain('under_roots: r7:K1 (1,18) unreachable; needs r7:bridge raised (plate:r8:P1)');
    expect(dark).not.toContain('r6:%1');
  }, 20000);
  test('the shortcut: r2:g1 opens from either side with the Lantern, and never by the hall\'s lanterns', () => {
    const got = till('r6:g1');
    expect(steps([...got, ['kindle', 'r2:g1'], ['clear', 'r6'], ['take', 'r6:k1'], ['open', 'r6:%1']])).toEqual([]);   // from r2, r6's east bud still shut
    expect(steps([...got.slice(0, -1), ['kindle', 'r2:g1']])[0]).toContain('kindle r2:g1');                             // not before the Lantern
    const map = DATA.levels.L1.map.map((s, r) => (r === 1 ? s.replace('@', '.') : r === 18 ? `${s.slice(0, 14)}@${s.slice(15)}` : s));   // Pip starts in r6, both its buds shut
    expect(steps([['kindle', 'r2:g1'], ['goto', 'r2:s1'], ['goto', 'r1:X1']], { needsOnEntry: ['lantern'], levels: { L1: { ...DATA.levels.L1, map } } })).toEqual([]);
  }, 20000);
  test('a `$` whose item is a tool gives the solver its ability', () => {
    const map = ['#######', '#@.$..#', '#.....#', '###g###', '#.....#', '###X###'], rooms = [['r1', [0, 0, 7, 4]], ['r2', [0, 3, 7, 3]]].map(([id, box]) => ({ id, name: id, level: 'L1', box }));
    const data = (item) => tiny(map, { legend: { g: 'glowbud' }, rooms, entities: { 'r1:g1': { lanternOnly: true } }, chests: { 'r1:$1': { item } } });
    expect(solve(compile(data('lantern'))).errors).toEqual([]);
    expect(solve(compile(data('map'))).errors[0]).toContain('needs r1:g1 opened (the lantern)');
  });
});

describe('what the engine learned', () => {
  test('data.size keeps the grid; one too small for the map, odd or over 192 is refused', () => {
    const rows = ['#####', '#.@.#', '##X##'], size = (s) => { try { return compile(tiny(rows, { size: s })).size; } catch (e) { return e.message; } };
    expect([size(undefined), size(96)]).toEqual([48, 96]);
    for (const s of [24, 51, 194]) expect(size(s)).toContain(`tiny: size ${s} must be an even number of metres from 26`);
  });
  test('an X goes where its entity says, under its own name and verb; the rest by data.exit; every portal has an id of its own', () => {
    const data = tiny(['##X#X##', '#..@..#', '###X###'], { exit: { realm: 'nook', spawn: 'stair' }, entities: { 'r1:X2': { portal: 'lift', to: { realm: 'nook', spawn: 'lift' }, name: 'Root Lift', verb: 'Use', done: true } } });
    build(data, (L) => {
      expect(L.portals.map((p) => [p.id, p.verb, p.name, p.to.spawn, !!p.done])).toEqual([['tiny:exit', 'Enter', "Pip's Nook", 'stair', false], ['tiny:lift', 'Use', 'Root Lift', 'lift', true], ['tiny:r1:X3', 'Enter', "Pip's Nook", 'stair', false]]);
    });
  });
  test('a wave starts at the tiles it names, with its height and its roost; a tile outside its room, or a walker over a pit, is refused', () => {
    expect(wavePlan(C.waves.r2)).toEqual([[{ species: 'bat', alt: 2.6, roost: true, ...at(12, 10) }, { species: 'bat', alt: 2.6, roost: true, ...at(18, 10) }]]);
    // (S-060) the Dimlings: at the dark run's three `e`; in the pit over tiles no hop ever lands on
    expect(wavePlan(C.waves.r6)).toEqual([[{ species: 'dimling', ...at(13, 19) }, { species: 'dimling', ...at(17, 19) }, { species: 'dimling', ...at(15, 21) }]]);
    expect(wavePlan(C.waves.r7)).toEqual([[{ species: 'dimling', alt: 1, ...at(4, 19) }, { species: 'dimling', alt: 1, ...at(4, 21) }]]);
    for (const p of C.waves.r7[0].points) for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) expect([dx, dz, W.hazard(p.x + dx, p.z + dz)]).toEqual([dx, dz, true]);
    expect(wavePlan(C.waves.r3)).toEqual([[{ species: 'slime', ...at(3, 12) }, { species: 'slime', ...at(7, 12) }]]);
    const wave = (species, p) => { try { return compile(tiny(['#####', '#.@.#', '#._.#', '##X##'], { spawns: { r1: [{ wave: 1, species, n: 1, at: [p] }] } })).waves.r1[0].points.length; } catch (e) { return e.message; } };
    expect([wave('slime', [1, 2]), wave('dimling', [2, 2])]).toEqual([1, 1]);
    expect(wave('slime', [2, 2])).toBe('tiny: spawns r1 wave 1 (slime) cannot start at (2,2)');
    expect(wave('dimling', [9, 2])).toContain('cannot start at (9,2)');
  });
  test('a room\'s echo is [s, dB]; anything else is refused', () => {
    expect(C.rooms.map((r) => r.echo ?? null)).toEqual([null, null, null, [0.25, -8], null, null, null, null, null]);
    for (const echo of [[0, -8], [0.25, 3], 0.25]) expect(() => compile(tiny(['#####', '#.@.#', '##X##'], { room: { echo } }))).toThrow('room r1 echo must be');
  });
  test('a sign is solid and faces where it is told; its text is in the table', () => {
    expect(W.walkable(E['r1:?1'].x, E['r1:?1'].z)).toBe(false);
    expect(layoutDungeon(W).find((p) => p.piece === 'sign')).toMatchObject({ ...at(13, 3), rot: Math.PI });
    expect(text(E['r1:?1'].say)).toBe('Lanterns by the Lamplighters. If one goes out, please light it again.');
  });
  test('roots lie along every edge that takes a hop, on its low side, and nowhere else', () => {
    const L = layoutDungeon(W).filter((p) => p.piece === 'ledge');
    expect(L).toHaveLength(12);   // the plus-shaped dais of r2: three open sides on each of its four arms; r5's one-digit dais is a walk
    for (const p of L) {
      expect([p.y, p.sy]).toEqual([0, expect.closeTo(0.6 / LEDGE_H, 5)]);
      expect([W.hAt(p.x - Math.sin(p.rot) * 0.5, p.z - Math.cos(p.rot) * 0.5), W.hAt(p.x + Math.sin(p.rot) * 1.2, p.z + Math.cos(p.rot) * 1.2)].map((h) => +h.toFixed(3))).toEqual([0.6, 0]);
    }
    expect(pieceTris('ledge')).toBeLessThanOrEqual(270);
  });
  test('nobody walks up a two-digit ledge however long he leans on it; with his feet a hop over the floor he is on it', () => {
    const top = at(15, 11), p = { pos: { x: top.x, z: top.z - 3 } }, o = { r: 0.32, slide: true, grounded: true, step: 0.35 };
    const walk = (feet) => { for (let i = 0; i < 300; i++) { moveCircle(W, p, 0, 4.4 / 60, { ...o, feetY: feet ?? W.ground(p.pos.x, p.pos.z) }); if (feet) feet = Math.max(feet, W.ground(p.pos.x, p.pos.z)); } return W.ground(p.pos.x, p.pos.z); };
    expect(walk()).toBeLessThan(0.01);
    expect(walk(0.2)).toBeCloseTo(0.6, 3);
  });
  test('over a pit there is no ground from its very edge; from just under the far rim he still lands, from deeper he does not', () => {
    const g = at(25, 13), rim = (z, feetY) => W.ledge(g.x, z, feetY);
    expect([W.ground(g.x, g.z - 1.05), W.ground(g.x, g.z - 0.95), W.groundFor(g.x, g.z + 0.95, 0), W.ground(g.x, g.z + 1.05)].map((v) => +v.toFixed(3) + 0)).toEqual([0, -4, -4, 0]);
    expect([rim(g.z + 1.1, -0.3), rim(g.z + 1.1, -0.6)]).toEqual([false, true]);
  });
  test('the minimap and the map card show the rooms he has been in, every one with the map', () => {
    const rooms = (D) => mapModel(C, W.half, D, {}, 'under_roots').rooms.map((r) => r.id).join();
    expect([rooms({ rooms: { r1: true, r2: true } }), rooms({ rooms: { r1: true }, map: true })]).toEqual(['r1,r2', 'r1,r2,r3,r4,r5,r6,r7,r8,r9']);
  });
});

describe('the hidden bridge and the pit-plates in the world (S-060)', () => {
  const e = E['r7:bridge'], [lx, lz] = [at(4, 20).x, at(4, 20).z];
  const look = (L) => { const r = []; for (let c = 2; c <= 7; c++) { const p = at(c, 20); r.push([L.hazard(p.x, p.z), L.walkable(p.x, p.z), +L.ground(p.x, p.z).toFixed(3) + 0]); } return r; };
  const PIT = [[false, true, 0], ...Array(4).fill([true, false, -4]), [false, true, 0]], DECK = Array(6).fill([false, true, 0]);
  test('a pit until it is raised: then floor for Pip and everyone, level from bank to bank; the rows beside it stay pits', () => {
    const L = generateRealm('under_roots'), half = L.half, bits = () => JSON.stringify([[...L.H], [...L.ledgeCells], [...(L.slope || [])], [...L.dungeon.cells.H], [...L.dungeon.cells.kind], [...L.dungeon.cells.walk], [...L.dungeon.tiles.cls], [...L.dungeon.tiles.y]].map((a) => Bun.hash(JSON.stringify(a)).toString()));
    const before = bits();
    expect(look(L)).toEqual(PIT);
    L.setBridge(e, true);
    expect(look(L)).toEqual(DECK);
    for (const r of [19, 21]) expect([r, L.hazard(lx, at(4, r).z), L.ground(lx, at(4, r).z)]).toEqual([r, true, -4]);
    const p = { pos: { ...at(8, 20) } }, end = at(2, 20).x;
    for (let i = 0; i < 200 && p.pos.x > end; i++) moveCircle(L, p, -4.4 / 60, 0, { r: 0.32, slide: true, grounded: true, step: 0.35, feetY: L.ground(p.pos.x, p.pos.z) });
    expect(p.pos.x).toBeLessThanOrEqual(end + 0.01);
    L.setBridge(e, true);
    expect(look(L)).toEqual(DECK);
    L.setBridge(e, false);
    expect([look(L), bits() === before]).toEqual([PIT, true]);   // put away with the view, not a bit left behind
    expect(half).toBe(56);
  });
  test('it rises when all four burn, or once it has; a live condition need not hold on', () => {
    const lit = (n) => ({ lit: Object.fromEntries(['r7:l1', 'r7:l2', 'r7:l3', 'r7:l4'].slice(0, n).map((k) => [k, true])) }), up = (D, live) => bridgeUp(e, D, query(D, {}, live || null));
    expect([null, lit(3), lit(4), { open: { 'r7:bridge': true } }].map((D) => up(D))).toEqual([false, false, true, true]);
    expect(bridgeUp({ id: 'a', when: 'plate:p' }, { open: { a: true } }, { plate: () => false })).toBe(true);
  });
  test('a pit-plate stays up under Pip and under a block: its boss alone presses it', () => {
    for (const id of ['r8:P1', 'r8:P2', 'r8:P3']) {
      const q = E[id], on = { x: q.x, y: q.y, z: q.z };
      expect([q.kind, W.walkable(q.x, q.z), plateDown(q, on, [on])]).toEqual(['pitplate', true, false]);
      expect(plateDown({ ...q, kind: 'plate' }, on, [on])).toBe(true);
    }
  });
});

describe('the dungeons\' own pieces (js/props-dungeon.js)', () => {
  const box = (k) => { const o = K.pieceParts(k, K.kitColours()), lo = [9, 9, 9], hi = [-9, -9, -9]; for (const m in o) for (const g of o[m].parts) { g.computeBoundingBox(); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], g.boundingBox.min.getComponent(i)); hi[i] = Math.max(hi[i], g.boundingBox.max.getComponent(i)); } g.dispose(); } return { lo, hi }; };
  test('each within its tris budget and its size, with a model slot waiting', async () => {
    const src = await Bun.file(new URL('../assets/manifest.js', import.meta.url)).text();
    expect(Object.keys(DUNGEON_PIECES).sort()).toEqual(['bridge_root', 'bridge_stub', 'heartwood', 'pitplate', 'root_lift']);
    for (const [k, d] of Object.entries(DUNGEON_PIECES)) {
      const { lo, hi } = box(k);
      expect([k, pieceTris(k) > 0 && pieceTris(k) <= d.tris, hi[0] - lo[0] <= d.size[0] + 0.1, hi[1] <= d.size[1] + 0.1, hi[2] - lo[2] <= d.size[2] + 0.1]).toEqual([k, true, true, true, true]);
      expect([k, new RegExp(`^ +// int_${k}: \\{ src: `, 'm').test(src)]).toEqual([k, true]);
    }
  });
  test('the heartwood: at most 300 triangles, 2.2 m of heart over 1.8 m, its veins on the pulse', () => {
    const { lo, hi } = box('heartwood'), o = K.pieceParts('heartwood', K.kitColours());
    expect(pieceTris('heartwood')).toBeLessThanOrEqual(300);
    expect([hi[1], hi[0] - lo[0]].map((v, i) => Math.abs(v - [2.2, 1.8][i]) < 0.1)).toEqual([true, true]);
    expect([o.pulse.parts.length, K.PULSE_T]).toEqual([3, 2.5]);
    for (const m in o) for (const g of o[m].parts) g.dispose();
  });
  test('where they stand: planks over the pit and a root end on each bank, three grates, the heart facing the door, the lift under its arch', () => {
    const L = layoutDungeon(W), of = (p) => L.filter((q) => q.piece === p), xz = (q) => [q.x, q.z];
    expect(of('bridge_root').sort((a, b) => a.nth - b.nth).map(xz)).toEqual([6, 5, 4, 3].map((c) => xz(at(c, 20))));
    expect(of('bridge_stub').map((q) => [q.x, q.z, +q.rot.toFixed(3)])).toEqual([[at(6, 20).x + 1, at(6, 20).z, -1.571], [at(3, 20).x - 1, at(3, 20).z, 1.571]]);
    expect(of('pitplate').map((q) => q.id)).toEqual(['r8:P1', 'r8:P2', 'r8:P3']);
    expect(of('plate:hold').map((q) => q.id)).toEqual(['r3:P1']);
    expect(PIT_R).toBe(1.2);   // (creatures.md#boss-rollo)
    expect(of('heartwood').map((q) => [q.id, q.y > 0.2, +q.rot.toFixed(3)])).toEqual([['r9:I1', true, -1.571]]);
    expect(of('pillar').some((q) => q.id === 'r9:I1')).toBe(false);
    expect(L.filter((q) => q.id === 'r9:X1').map((q) => q.piece)).toEqual(['arch', 'root_lift']);
  });
  test('a lit lantern\'s glass is on the lamp material, which the dark hardly dims; an unlit one\'s is not', () => {
    const lamp = (k) => { const o = K.pieceParts(k, K.kitColours()), n = o.lamp.parts.length; for (const m in o) for (const g of o[m].parts) g.dispose(); return n; };
    expect([lamp('lantern_wall:on'), lamp('lantern_wall')]).toEqual([1, 0]);
  });
});

describe('Ask the Tree inside', () => {
  const ask = (D, o = {}) => dungeonHint({ dungeons: { under_roots: D }, chests: {}, abilities: {}, ...o }, { realm: 'under_roots' });
  test('the crystal until the bud opens, then the plate until the key is taken or the door is open, then the quest\'s own', () => {
    const one = ['ht.under_roots.1.n', 'ht.under_roots.1.a'], two = ['ht.under_roots.2.n', 'ht.under_roots.2.a'];
    expect(dungeonHint({}, { realm: 'under_roots' })).toEqual(one);
    expect(ask({ lit: { 'r2:l1': true } })).toEqual(one);
    expect(ask({ open: { 'r3:g1': true } })).toEqual(two);
    expect(ask({ open: { 'r3:g1': true, 'r3:k1': true } })).toBeNull();
    expect(ask({ open: { 'r3:g1': true, 'r2:L1': true } })).toBeNull();
    for (const id of [...one, ...two]) expect([id, has(id)]).toEqual([id, true]);
  });
  test('the pit\'s hint from the Lantern on, until the bridge is up', () => {
    const three = ['ht.under_roots.3.n', 'ht.under_roots.3.a'], D = { open: { 'r3:g1': true, 'r3:k1': true } }, has1 = { abilities: { lantern: true } };
    expect([ask(D), ask(D, has1), ask({ open: { ...D.open, 'r7:bridge': true } }, has1)]).toEqual([null, three, null]);
    expect(three.map((k) => text(k))).toEqual(['Four lanterns in the Glow Pit, and two of them are on little islands.', 'Hop over the one-tile gaps to both islands and Kindle every lantern in the Glow Pit. A bridge grows across.']);
  });
  test('nowhere else; `has` waits for its ability', () => {
    for (const realm of ['home', 'nook', 'sandbox_dungeon', undefined]) expect(dungeonHint({}, { realm })).toBeNull();
    DUNGEON_DATA.tiny = { hints: [{ id: 'x.1', has: 'lantern', until: ['r1:c1'] }] };
    try {
      const S = (o) => dungeonHint({ abilities: { lantern: true }, chests: {}, ...o }, { realm: 'tiny' });
      expect([S({ abilities: {} }), S({}), S({ chests: { 'tiny:r1:c1': true } })]).toEqual([null, ['ht.x.1.n', 'ht.x.1.a'], null]);
    } finally { delete DUNGEON_DATA.tiny; }
  });
  test('every dungeon\'s hints name entities it has and texts that exist', () => {
    for (const [id, d] of Object.entries(DUNGEON_DATA)) for (const h of d.hints || []) {
      const ents = compile(d).ents;
      for (const e of [...(h.after || []), ...(h.until || [])]) expect([id, e, e in ents]).toEqual([id, e, true]);
      for (const k of ['n', 'a']) expect([h.id, has(`ht.${h.id}.${k}`)]).toEqual([h.id, true]);
    }
  });
});
