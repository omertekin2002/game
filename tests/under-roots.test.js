// Under the Roots (S-059; docs/roadmap/bible/dungeons.md#d1), rooms r1-r5, and what the engine learned for them, for every
// dungeon: a fixed grid, an X with its own way out, signs, waves at given tiles, a room's echo, raised floors that take a hop,
// a pit's true edge, the hints. Run with `bun test`; the in-page `dungeons` suite (js/debug/tests/under-roots.js) plays it.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generateRealm, PALETTES, REALMS } from '../js/realms/index.js';
import { DungeonWorld, DUNGEON_DATA } from '../js/realms/recipes/dungeon.js';
import { compile, solve } from '../js/realms/dungeon-compile.js';
import { mapModel, wavePlan } from '../js/dungeon-puzzle.js';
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
let before = [], moveCircle, layoutDungeon, LEDGE_H, pieceTris;   // (js/core.js, which these load, needs a window)
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  ({ moveCircle } = await import('../js/phys.js'));
  ({ layoutDungeon, LEDGE_H, pieceTris } = await import('../js/props-interior.js'));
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
    expect(rooms).toEqual(['r1', 'r2', 'r4', 'r5']);
    expect(PALETTES.under_roots.colours.dark).toBe(0x1e1610);
    expect(W.regions.map((r) => [r.ambient, r.card])).toEqual(Array(5).fill(['under_roots', false]));
    expect(Object.keys(R.beds)).toEqual(['under_roots']);
  });
  test('the stair in the Nook and the way back up open with the flag, not before', () => {
    const down = generateRealm('nook').portals.find((p) => p.id === 'nook:stair'), up = W.portals[0];
    expect(W.portals).toHaveLength(1);
    expect(up).toMatchObject({ id: 'under_roots:exit', verb: 'Enter', name: "Pip's Nook", to: { realm: 'nook', spawn: 'stair' }, ...at(15, 0) });
    for (const p of [down, up]) expect([{}, { wennaAwake: true }].map((flags) => portalState(p, { flags }))).toEqual(['hidden', 'open']);
  });
  test('the map is the bible\'s first 25 rows without r6 and r7: only their tiles and their two bud doors differ', () => {
    const bible = mapBlocks(readFileSync(join(import.meta.dir, '../docs/roadmap/bible/dungeons.md'), 'utf8')).find((b) => b.id === 'under_roots' && b.level === 'L1').lines, map = DATA.levels.L1.map, diff = [];
    expect(map).toHaveLength(25);
    map.forEach((s, r) => { for (let c = 0; c < 31; c++) if ((s[c] ?? ' ') !== (bible[r][c] ?? ' ')) diff.push([c, r, bible[r][c], s[c]]); });
    expect(diff.filter(([c, r]) => c >= 20 && r < 24)).toEqual([[20, 20, 'g', '#']]);
    expect(diff.filter(([, r]) => r <= 16)).toEqual([[15, 16, 'g', '#']]);
    expect(diff.every(([, , , s]) => s === ' ' || s === '#')).toBe(true);
  });
});

describe('the puzzle', () => {
  test('solves; the step\'s ids stand on its tiles', () => {
    const r = solve(C);
    expect([r.errors, r.warnings, C.warnings]).toEqual([[], [], []]);
    const tiles = { 'r1:?1': [13, 3], 'r1:X1': [15, 0], 'r2:s1': [15, 12], 'r2:l1': [11, 11], 'r2:l2': [11, 13], 'r3:g1': [10, 12], 'r2:L1': [20, 12], 'r3:&1': [2, 10], 'r3:b1': [4, 11], 'r3:P1': [4, 14],
      'r3:k1': [6, 14], 'r3:r1': [5, 9], 'r4:s1': [25, 9], 'r4:s2': [27, 14], 'r4:l1': [21, 14], 'r4:l2': [24, 15], 'r4:l3': [28, 15], 'r4:c1': [29, 9], 'r4:D1': [26, 16], 'r5:$1': [25, 20] };
    expect(Object.fromEntries(Object.keys(tiles).map((k) => [k, [E[k].col, E[k].row]]))).toEqual(tiles);
    expect(E['r2:s1'].y).toBeCloseTo(0.6, 5);   // on the raised root
  });
  test('each link of the chain is needed: without it the Lantern is out of reach', () => {
    const broken = (id, e) => solve(compile({ ...DATA, solution: null, entities: { ...DATA.entities, [id]: e } })).errors.join('\n');
    expect(broken('r2:s1', { lights: ['r2:l1'] })).toContain('needs r3:g1 opened');
    expect(broken('r4:s2', {})).toContain('needs r4:D1 opened');
    expect(broken('r3:k1', { when: 'plate:r3:P1' })).toBe('');
    expect(solve(compile({ ...DATA, solution: DATA.solution.filter(([a]) => a !== 'clear') })).errors[0]).toContain('push r3:b1');   // a block keeps still while the wave is about
  });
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
    expect(wavePlan(C.waves.r3)).toEqual([[{ species: 'slime', ...at(3, 12) }, { species: 'slime', ...at(7, 12) }]]);
    const wave = (species, p) => { try { return compile(tiny(['#####', '#.@.#', '#._.#', '##X##'], { spawns: { r1: [{ wave: 1, species, n: 1, at: [p] }] } })).waves.r1[0].points.length; } catch (e) { return e.message; } };
    expect([wave('slime', [1, 2]), wave('dimling', [2, 2])]).toEqual([1, 1]);
    expect(wave('slime', [2, 2])).toBe('tiny: spawns r1 wave 1 (slime) cannot start at (2,2)');
    expect(wave('dimling', [9, 2])).toContain('cannot start at (9,2)');
  });
  test('a room\'s echo is [s, dB]; anything else is refused', () => {
    expect(C.rooms.map((r) => r.echo ?? null)).toEqual([null, null, null, [0.25, -8], null]);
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
    expect([rooms({ rooms: { r1: true, r2: true } }), rooms({ rooms: { r1: true }, map: true })]).toEqual(['r1,r2', 'r1,r2,r3,r4,r5']);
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
