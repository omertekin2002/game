// The Hollows (S-073; docs/roadmap/bible/dungeons.md#hollows): the two of home as data, proof and realm, the live bridge, the state a
// solved one rests in, their doors' conditions, look and Spiral, and their music. The maps themselves are compared with the bible's in
// tests/dungeon-maps.test.js, the doors' places are in tests/world.test.js. Run with `bun test`.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LOW_H, canPush, compile, solve, replay } from '../js/realms/dungeon-compile.js';
import { bridgeUp, dstate, mapModel, mark, query, restOf, saveBlock, setRest, solvedHollow, toggle } from '../js/dungeon-puzzle.js';
import { dungeonHint } from '../js/dungeon-hints.js';
import { DUNGEON_DATA, wallMount } from '../js/realms/recipes/dungeon.js';
import { STATS } from '../js/realms/stats.js';
import { FALLBACKS } from '../js/realms/fallbacks.js';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { ENTRANCE_KINDS, realmSave } from '../js/realms/place.js';
import { HOLLOW_DOORS, PANEL_D } from '../js/content/portals.js';
import { matchFlag } from '../js/content/flags.js';
import { mark as found } from '../js/content/collect.js';
import { portalState } from '../js/portals.js';
import { freshState, isCollect, normalize } from '../js/save.js';
import { HOLLOW_DOOR, gemBagModel, hollowDoorBuilt } from '../js/props.js';
import { spiralPoints } from '../js/spiral.js';
import { has, t as text } from '../js/text/index.js';
import { dungeonPrint } from './lib/world-print.js';
import PRINT1 from './fixtures/realm-prints/hollow_home_1.json';
import PRINT2 from './fixtures/realm-prints/hollow_home_2.json';
import PRINT3 from './fixtures/realm-prints/hollow_duskwick_1.json';
import PRINT4 from './fixtures/realm-prints/hollow_duskwick_2.json';
import { mapBlocks } from './lib/bible-maps.js';

const ROOT = join(import.meta.dir, '..'), IDS = ['hollow_home_1', 'hollow_home_2'], [H1, H2] = IDS.map((id) => DUNGEON_DATA[id]);
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
/** data `d` with its one level's rows changed */
const remap = (d, fn, more = {}) => ({ ...d, solution: null, ...more, levels: { L1: { ...d.levels.L1, map: d.levels.L1.map.map(fn) } } });

describe('the two Hollows of home', () => {
  test.each(IDS)('%s: a hollow of one dark 11 × 11 room in a 48 m grid, with home as its parent, frozen noon and the Hollows\' track', (id) => {
    const R = REALMS[id], d = DUNGEON_DATA[id], n = +id.at(-1), W = generateRealm(id);
    expect(R).toMatchObject({ id, name: d.name, kind: 'hollow', size: 48, parent: 'home', arrive: 'entry', tod: 0.5, music: 'hollow', hidden: false, recipe: 'dungeon', data: id, palette: id });
    expect([d.kind, d.music, d.needsOnEntry, d.exit]).toEqual(['hollow', 'hollow', ['lantern'], { realm: 'home', spawn: `hollow_${n}` }]);
    expect(d.rooms).toEqual([{ id: 'r1', name: R.name, level: 'L1', box: [0, 0, 11, 11], dark: true }]);
    expect([W.palette.far, W.palette.fog.all.slice(0, 2), W.palette.dark.fog.slice(0, 2)]).toEqual([120, [6, 60], [2, 14]]);
    expect([Object.keys(d.chests || {}), Object.values(W.dungeon.ents).filter((e) => 'kKLB$&%cH'.includes(e.glyph))]).toEqual([[], []]);   // no map, Chime Stone, keys or chests
    expect(dungeonPrint(W)).toEqual(n === 1 ? PRINT1 : PRINT2);
    expect([W.unreachable, W.dungeon.warnings]).toEqual([[], []]);
    expect(R.views).toHaveLength(4);
    for (const v of R.views) expect(W.walkable(v.x, v.z)).toBe(true);
    // Pip comes in 1 m past `@` (entryIn) looking north, and a save inside is one at the entrance
    const e = W.dungeon.ents['r1:@1'];
    expect(W.spawns.entry).toMatchObject({ x: e.x, z: e.z - 1, facing: Math.PI });
    expect(ENTRANCE_KINDS.has(R.kind)).toBe(true);
    expect(realmSave(R, W, 'entry', { x: 0, z: 0 })).toMatchObject({ realm: { id, spawn: 'entry' }, px: e.x, pz: e.z - 1, own: false });
    expect(W.portals.map((p) => [p.id, p.to])).toEqual([[`${id}:exit`, d.exit]]);
  });

  test('the Glow-Ring Hollow: two Dimlings over the tiles the step names, the bridge once all four lanterns are lit; no Lantern, no petal', () => {
    const c = compile(H1), r = solve(c), at = (col, row) => ({ x: 2 * col - 15, z: 2 * row - 15 });
    expect([r.ok, r.errors, r.warnings]).toEqual([true, [], []]);
    expect(c.waves.r1.map((w) => [w.species, w.n, w.points])).toEqual([['dimling', 2, [at(3, 6), at(7, 6)]]]);
    expect(['r1:l1', 'r1:l2', 'r1:l3', 'r1:l4'].map((id) => [c.ents[id].col, c.ents[id].row])).toEqual([[1, 6], [9, 6], [1, 8], [9, 8]]);
    expect([c.ents['r1:bridge'].when, !!c.ents['r1:bridge'].live]).toEqual(['lit:[r1:l1,r1:l2,r1:l3,r1:l4]', false]);
    expect(solve(compile({ ...H1, needsOnEntry: [], solution: null })).errors).toEqual(['hollow_home_1: r1:+1 (5,1) unreachable; needs r1:bridge raised (lit:[r1:l1,r1:l2,r1:l3,r1:l4])']);
    const short = H1.solution.filter(([, e]) => e !== 'r1:l2');   // one lantern short: the petal cannot be taken
    expect(solve(compile({ ...H1, solution: short })).errors).toEqual(['hollow_home_1: solution step 5 (take r1:+1) is not legal here']);
  });

  test('the Moonring Hollow: four pushes east and two south, a live bridge, and a lever that mends every place the stone can get to', () => {
    const c = compile(H2), r = solve(c);
    expect([r.ok, r.errors, r.warnings]).toEqual([true, [], []]);
    expect(H2.solution.slice(0, 6)).toEqual([...Array(4).fill(['push', 'r1:b1', 'E']), ...Array(2).fill(['push', 'r1:b1', 'S'])]);
    expect(c.ents['r1:bridge']).toMatchObject({ when: 'plate:r1:P1', live: true });
    expect([[c.ents['r1:b1'].col, c.ents['r1:b1'].row], [c.ents['r1:P1'].col, c.ents['r1:P1'].row], [c.ents['r1:r1'].col, c.ents['r1:r1'].row]]).toEqual([[3, 6], [7, 8], [9, 5]]);
    expect(r.blocks['r1:b1'].length).toBeGreaterThan(30);   // the search did push it about
    expect(solve(compile(remap(H2, (s) => s.replace('r', '.')))).errors.join()).toContain('can no longer be reached (no reset lever in r1)');
    expect(solve(compile(remap(H2, (s) => s.replace('b', '.')))).errors).toEqual(['hollow_home_2: r1:+1 (5,1) unreachable; needs r1:bridge raised (plate:r1:P1)']);
    // five pushes would be one too many
    expect(solve(compile({ ...H2, solution: [...H2.solution.slice(0, 4), ['push', 'r1:b1', 'E'], ...H2.solution.slice(4)] })).errors[0]).toMatch(/solution step \d+ .* is not legal here/);
  });
});

describe('Duskwick\'s two Hollows (S-093)', () => {
  const DUSK = ['hollow_duskwick_1', 'hollow_duskwick_2'], [H3, H4] = DUSK.map((id) => DUNGEON_DATA[id]), at = (col, row) => ({ x: 2 * col - 15, z: 2 * row - 15 });
  test.each(DUSK)('%s: as home\'s, but Duskwick\'s: hidden for as long as their land is, the first dark, the second not', (id) => {
    const R = REALMS[id], d = DUNGEON_DATA[id], n = +id.at(-1), W = generateRealm(id);
    expect(R).toMatchObject({ id, name: d.name, kind: 'hollow', size: 48, parent: 'duskwick', arrive: 'entry', tod: 0.5, music: 'hollow', recipe: 'dungeon', data: id, palette: id });
    expect([R.name, R.hidden, R.hiddenTill]).toEqual([['The Ember-Sand Hollow', 'The Coral Shelf Hollow'][n - 1], REALMS.duskwick.hidden, REALMS.duskwick.hiddenTill]);   // (S-091 opens all three at once)
    expect([d.kind, d.music, d.needsOnEntry, d.exit]).toEqual(['hollow', 'hollow', ['lantern'], { realm: 'duskwick', spawn: `hollow_${n}` }]);
    expect(W.dungeon.rooms.map((r) => [r.id, r.name, r.box, r.dark])).toEqual([['r1', R.name, [0, 0, 11, 11], n === 1]]);
    expect([Object.keys(d.chests || {}), Object.values(W.dungeon.ents).filter((e) => 'kKLB$&%cH'.includes(e.glyph))]).toEqual([[], []]);
    expect(dungeonPrint(W)).toEqual(n === 1 ? PRINT3 : PRINT4);
    expect([W.unreachable, W.dungeon.warnings]).toEqual([[], []]);
    expect(R.views).toHaveLength(4);
    for (const v of R.views) expect(W.walkable(v.x, v.z)).toBe(true);
    const e = W.dungeon.ents['r1:@1'];
    expect(W.spawns.entry).toMatchObject({ x: e.x, z: e.z - 1, facing: Math.PI });
    expect(realmSave(R, W, 'entry', { x: 0, z: 0 })).toMatchObject({ realm: { id, spawn: 'entry' }, own: false });
    expect(W.portals.map((p) => [p.id, p.to, p.name])).toEqual([[`${id}:exit`, d.exit, 'Duskwick']]);
    expect(new Set(Object.values(REALMS).map((r) => r.seed)).size).toBe(Object.keys(REALMS).length);
  });
  test('the Ember-Sand Hollow is room 1 of the bible\'s composite, the petal where its door will be reached from', () => {
    const rows = mapBlocks(readFileSync(join(ROOT, 'docs/roadmap/bible/dungeons.md'), 'utf8')).find((b) => b.id === DUSK[0]).lines.map((s) => s.slice(0, 11));
    expect(rows[1]).toBe('#.........D');
    rows[1] = '#....+....#';
    expect(H3.levels.L1.map).toEqual(rows);
    expect([H3.levels.L1.mapFromBible, H4.levels.L1.mapFromBible]).toEqual([false, undefined]);   // (H04's is the bible's line for line: tests/dungeon-maps.test.js)
  });
  test('the Ember-Sand Hollow: three lanterns raise the bridge, two shy lights at the step\'s tiles; no Lantern, no petal', () => {
    const c = compile(H3), r = solve(c);
    expect([r.ok, r.errors, r.warnings]).toEqual([true, [], []]);
    expect(['r1:l1', 'r1:l2', 'r1:l3'].map((id) => [c.ents[id].col, c.ents[id].row])).toEqual([[2, 5], [8, 5], [2, 8]]);
    expect([c.ents['r1:bridge'].when, !!c.ents['r1:bridge'].live, c.ents['r1:bridge'].tiles.length]).toEqual(['lit:[r1:l1,r1:l2,r1:l3]', false, 2]);
    expect(c.waves.r1.map((w) => [w.species, w.n, w.points])).toEqual([['dimling', 2, [at(8, 8), at(3, 5)]]]);
    expect(solve(compile({ ...H3, needsOnEntry: [], solution: null })).errors).toEqual(['hollow_duskwick_1: r1:+1 (5,1) unreachable; needs r1:bridge raised (lit:[r1:l1,r1:l2,r1:l3])']);
    for (const l of ['r1:l1', 'r1:l2', 'r1:l3']) expect(solve(compile({ ...H3, solution: H3.solution.filter(([, e]) => e !== l) })).errors).toEqual(['hollow_duskwick_1: solution step 4 (take r1:+1) is not legal here']);
    expect(restOf(c)).toEqual({ open: { 'r1:bridge': true }, lit: { 'r1:l1': true, 'r1:l2': true, 'r1:l3': true }, blocks: {}, state: {} });
  });
  test('the Coral Shelf Hollow: both plates or no bridge, and the lever mends every place the two stones can get to; without the roots it could be shut in', () => {
    const c = compile(H4), r = solve(c), at2 = (id) => [c.ents[id].col, c.ents[id].row];
    expect([r.ok, r.errors, r.warnings]).toEqual([true, [], []]);
    expect(['r1:b1', 'r1:b2', 'r1:P1', 'r1:P2', 'r1:r1', 'r1:*1'].map(at2)).toEqual([[2, 6], [8, 6], [3, 8], [7, 8], [1, 9], [5, 1]]);
    expect(H4.solution.slice(0, 6).map((s) => s.join(' '))).toEqual(['push r1:b1 E', 'push r1:b1 S', 'push r1:b1 S', 'push r1:b2 W', 'push r1:b2 S', 'push r1:b2 S']);
    expect(c.ents['r1:bridge']).toMatchObject({ when: 'plates:[r1:P1,r1:P2]', live: true });
    const up = (steps) => { const { trace, bad, M } = replay(c, steps); return [bad, trace.map((t) => +M.view(t.f, t.bl).bridges['r1:bridge']).join('')]; }, six = H4.solution.slice(0, 6);
    expect(up([...six, ['push', 'r1:b2', 'N']])).toEqual([-1, '0000010']);
    expect(up([...six, ['pull', 'r1:r1'], ['take', 'r1:*1']])).toEqual([7, '0000010']);
    // one stone on either plate is not enough
    expect(solve(compile(remap(H4, (s, i) => (i === 6 ? '#.b.......#' : s)))).errors).toEqual(['hollow_duskwick_2: r1:*1 (5,1) unreachable; needs r1:bridge raised (plates:[r1:P1,r1:P2])']);
    expect(Math.min(...Object.values(r.blocks).map((l) => l.length))).toBeGreaterThan(25);   // (the search did push both about)
    const T = c.tiles.w, on = new Set(Object.values(r.blocks).flat()), tile = (col, row) => (row + 4) * T + col + 4;
    for (const [col, row] of H4.rough.r1) expect([col, row, on.has(tile(col, row)), c.tiles.cls[tile(col, row)] === 2]).toEqual([col, row, false, true]);   // (no stone there, and floor for Pip)
    expect(solve(compile({ ...H4, rough: { r1: [[5, 9]] } })).errors.join()).toContain('r1:*1 (5,1) can no longer be reached');
    expect(solve(compile({ ...H4, rough: { r1: [[1, 8], [2, 9]] } })).errors.join()).toContain('r1:*1 (5,1) can no longer be reached');
    expect(solve(compile(remap(H4, (s) => s.replace('r', '.')))).errors.join()).toContain('can no longer be reached (no reset lever in r1)');
    expect(restOf(c)).toEqual({ open: { 'r1:bridge': true }, lit: {}, blocks: { 'r1:b1': [3, 8], 'r1:b2': [7, 8] }, state: {} });
  });
  test('their doors: the Lantern\'s, once the land is out; hints; marks the save keeps; the ledger\'s gems', () => {
    const W = generateRealm('duskwick'), S = freshState(7151);
    for (const n of [1, 2]) {
      const p = W.portals.find((q) => q.id === 'duskwick:hollow' + n), was = REALMS[DUSK[n - 1]].hidden;
      expect([p.to, p.back, p.piece, !!W.spawns[p.back]]).toEqual([{ realm: DUSK[n - 1], spawn: 'entry' }, 'hollow_' + n, 'kit_hollow_door', true]);
      expect(portalState(p, S, { realm: 'duskwick' })).toBe('hidden');
      const L = freshState(7151); L.items.lantern = 1;
      expect(portalState(p, L, { realm: 'duskwick' })).toBe('open');   // (a tester's, while the land is hidden)
      expect(portalState(p, L, { realm: 'home' })).toBe(was ? 'hidden' : 'open');
      REALMS[DUSK[n - 1]].hidden = false;
      try { expect([portalState(p, L), portalState(p, S)]).toEqual(['open', 'hidden']); } finally { REALMS[DUSK[n - 1]].hidden = was; }
      expect(isCollect('hollow', DUSK[n - 1])).toBe(true);
    }
    expect(isCollect('petal', 'hollow_duskwick_1:p1')).toBe(true);
    const say = (realm) => dungeonHint(S, { realm }).map((id) => text(id));
    expect(say(DUSK[0])).toEqual(['Three little lights.', 'Kindle the three lanterns; the bridge rises to the petal.']);
    expect(say(DUSK[1])).toEqual(['Two blocks, two square plates.', 'Push each block one step towards the middle, then twice south onto its square plate.']);
    expect([STATS.duskwick.hollows, STATS.duskwick.petals]).toEqual([DUSK, ['hollow_duskwick_1:p1']]);
  });
});

describe('what stands loose in a room (S-093)', () => {
  let kitColours, layoutDungeon, pieceParts, pieceTris, LOOSE_PIECES, before = [];   // (js/core.js, which the kit loads, needs a window)
  beforeAll(async () => {
    before = ['window', 'location'].map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
    if (!globalThis.location) globalThis.location = { search: '' };
    if (!globalThis.window) globalThis.window = {};
    ({ kitColours, layoutDungeon, pieceParts, pieceTris } = await import('../js/props-interior.js'));
    ({ LOOSE_PIECES } = await import('../js/props-dungeon.js'));
  });
  afterAll(() => { for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } });
  const D = (more = {}, map = ['#########', '#.......#', '#..l....#', '#..##...#', '#..b....#', '#.......#', '#...@...#', '####X####']) => ({ id: 'loose', levels: { L1: { map } }, rooms: [{ id: 'r1', level: 'L1', box: [0, 0, 9, 8] }], needsOnEntry: [], ...more });
  const tile = (c, col, row) => (row + 4) * c.tiles.w + col + 4;
  test('a low wall is 1 m high, a wall to Pip and to the solver, a camera\'s to look over; its foot is where a tall one\'s is', () => {
    const c = compile(D({ low: { r1: [[3, 3], [4, 3]] } })), tall = compile(D());
    const lo = c.walls.filter((w) => w.low);
    expect(lo).toHaveLength(1);
    expect([lo[0].h, lo[0].hx, lo[0].hz]).toEqual([LOW_H, 2, 1]);
    expect(LOW_H).toBeGreaterThan(0.95);   // (his highest hop is 0.85 m: he never gets up on one)
    expect([...c.cells.walk]).toEqual([...tall.cells.walk]); expect([...c.cells.H]).toEqual([...tall.cells.H]);
    expect([tall.low, tall.rough]).toEqual([undefined, undefined]);
    const W = generateRealm('hollow_duskwick_1'), boxes = W.colliders.filter((k) => k.kind === 'dwall'), low = boxes.filter((k) => k.y1 === LOW_H);
    expect([low.length, boxes.length - low.length, low.every((k) => k.camTop === LOW_H), boxes.filter((k) => !low.includes(k)).every((k) => k.y1 === 3.2 && k.camTop > 5)]).toEqual([2, 5, true, true]);
  });
  test('a low wall must be a wall that stands free in its room', () => {
    expect(() => compile(D({ low: { r1: [[3, 4]] } }))).toThrow('loose: low wall r1 (3,4) is no wall');
    expect(() => compile(D({ low: { r1: [[0, 3]] } }))).toThrow('loose: low wall r1 (0,3) does not stand free in that room');
    expect(() => compile(D({ low: { r9: [[3, 3]] } }))).toThrow('loose: low walls name unknown room r9');
  });
  test('a lantern with no wall beside it stands on a post, a body Pip goes round and a tile no block takes; a low wall holds none', () => {
    const c = compile(D({ low: { r1: [[3, 3], [4, 3]] } })), t = tile(c, 3, 2);
    expect([...c.posts]).toEqual([t]);
    expect(compile(D()).posts).toBeUndefined();   // (a tall one does)
    expect(compile(H1).posts).toBeUndefined();   // (home's hang on their walls)
    const m = wallMount(c, c.ents['r1:l1']), e = c.ents['r1:l1'];
    expect([m.x, m.z]).toEqual([e.x, e.z]); expect(Math.hypot(m.dx, m.dz)).toBeCloseTo(1, 9);
    const W = generateRealm('hollow_duskwick_1'), posts = W.colliders.filter((k) => k.kind === 'dpost');
    expect(posts.map((k) => [k.id, k.x, k.z])).toEqual(['r1:l1', 'r1:l2', 'r1:l3'].map((id) => { const q = W.dungeon.ents[id]; return [id, q.x, q.z]; }));
    const L = layoutDungeon(W), of = (p) => L.filter((q) => q.piece === p);
    expect([of('wall_low').length, of('lantern_post').length, of('lantern_wall').length, of('floor_roots').length]).toEqual([4, 3, 3, 0]);
    expect(of('lantern_post').map((q) => [q.x, q.z, q.rot])).toEqual(of('lantern_wall').map((q) => [q.x, q.z, q.rot]));
  });
  test('roots across a floor tile: Pip walks there, no block is pushed there; only floor of the room takes them', () => {
    const rows = ['#########', '#.......#', '#.......#', '#.......#', '#..b....#', '#.......#', '#...@...#', '####X####'], c = compile(D({ rough: { r1: [[4, 4]] } }, rows)), b = tile(c, 3, 4);
    expect([canPush(c, b, 'E'), canPush(c, b, 'W'), canPush(compile(D({}, rows)), b, 'E')]).toEqual([-1, b - 1, b + 1]);
    expect(c.cells.walk[(4 + 4) * 2 * c.size + (4 + 4) * 2]).toBe(1);
    expect(() => compile(D({ rough: { r1: [[3, 4]] } }, rows))).toThrow('loose: rough r1 (3,4) is not plain floor of that room');
    expect(() => compile(D({ rough: { r1: [[0, 4]] } }, rows))).toThrow('is not plain floor of that room');
    expect(layoutDungeon(generateRealm('hollow_duskwick_2')).filter((q) => q.piece === 'floor_roots')).toHaveLength(4);
  });
  test('the three pieces are small, and have a model slot and a fallback each', () => {
    const src = readFileSync(join(ROOT, 'assets/manifest.js'), 'utf8');
    for (const [k, d] of Object.entries(LOOSE_PIECES)) {
      const o = pieceParts(k, kitColours()), b = [o.wall, o.prop].flatMap((q) => q.parts).map((g) => { g.computeBoundingBox(); return g.boundingBox; }), size = ['x', 'y', 'z'].map((a) => Math.max(...b.map((q) => q.max[a])) - Math.min(...b.map((q) => q.min[a])));
      expect([k, pieceTris(k) <= d.tris, size.every((v, i) => v <= d.size[i] + 0.15)]).toEqual([k, true, true]);
      expect([k, new RegExp(`^ +// int_${k}: \\{ src: `, 'm').test(src), FALLBACKS['models.int_' + k] !== undefined]).toEqual([k, true, true]);
    }
  });
});

describe('a live bridge', () => {
  // two pits in a row, a plate for each and one block for both
  const D = (live) => ({ id: 'two_pits', levels: { L1: { map: ['#######', '#..+..#', '#__=__#', '#__=__#', '#.....#', '#__=__#', '#__=__#', '#.....#', '#.b.P.#', '#...P.#', '#r....#', '#..@..#', '###X###'] } },
    rooms: [{ id: 'r1', level: 'L1', box: [0, 0, 7, 13] }], needsOnEntry: [],
    entities: { 'r1:near': { kind: 'bridge', when: 'plate:r1:P1', live, tiles: [[3, 6], [3, 5]] }, 'r1:far': { kind: 'bridge', when: 'plate:r1:P2', live, tiles: [[3, 3], [3, 2]] } } });
  test('stands for the solver only while its plate is held: one block raises two bridges that stay, never two live ones', () => {
    expect(solve(compile(D(false))).errors).toEqual([]);
    expect(solve(compile(D(true))).errors.join()).toContain('r1:+1 (3,1) unreachable; needs r1:far raised (plate:r1:P2)');
  });
  test('move by move (S-060b\'s machine, which G.debug.dungeon.solve compares with the game): up from the push that puts the stone on the plate to the one that takes it off', () => {
    const c = compile(H2), on = H2.solution.slice(0, 6), seen = (steps) => { const { trace, bad, M } = replay(c, steps); return [bad, trace.map((t) => +M.view(t.f, t.bl).bridges['r1:bridge']).join('')]; };
    expect(seen([...on, ['push', 'r1:b1', 'N']])).toEqual([-1, '0000010']);
    expect(seen([...on, ['pull', 'r1:r1'], ['goto', 'r1:X1']])).toEqual([-1, '00000100']);
    expect(seen([...on, ['pull', 'r1:r1'], ['take', 'r1:+1']])).toEqual([7, '0000010']);
  });
  test('may wait only for what can stop holding', () => {
    const d = D(true), bad = (when) => () => compile({ ...d, entities: { ...d.entities, 'r1:far': { ...d.entities['r1:far'], when } } });
    expect(bad('clear')).toThrow('two_pits: r1:far is a live bridge: its when may only name plates and switches');
    expect(bad(['plate:r1:P2', 'flag:x'])).toThrow('is a live bridge');
    expect(bad(['plate:r1:P2', 'plate:r1:P1'])).not.toThrow();
  });
  test('in the game: up with its plate, down without; marked open (a solved Hollow) it stays', () => {
    const e = compile(H2).ents['r1:bridge'], q = (D0, down) => query(D0, freshState(1), { plate: () => down }, null);
    expect([bridgeUp(e, null, q(null, true)), bridgeUp(e, null, q(null, false)), bridgeUp(e, { open: { 'r1:bridge': true } }, q(null, false))]).toEqual([true, false, true]);
  });
});

describe('a solved Hollow', () => {
  const solved = (id) => { const S = freshState(7151); S.dungeons = { [id]: { lit: { 'r1:l1': true } } }; found(S, 'hollow', id); return S; };
  test('restOf: every bridge up and lantern lit, the blocks and switches where its solution leaves them', () => {
    expect(restOf(compile(H1))).toEqual({ open: { 'r1:bridge': true }, lit: { 'r1:l1': true, 'r1:l2': true, 'r1:l3': true, 'r1:l4': true }, blocks: {}, state: {} });
    expect(restOf(compile(H2))).toEqual({ open: { 'r1:bridge': true }, lit: { 'r1:l1': true, 'r1:l2': true }, blocks: { 'r1:b1': [7, 8] }, state: {} });
    // a lever on the way puts the stone back first; a switch hit twice is off
    const steps = [['push', 'r1:b1', 'E'], ['pull', 'r1:r1'], ['push', 'r1:b1', 'S']], c = compile({ ...H2, solution: steps });
    expect(restOf(c).blocks).toEqual({ 'r1:b1': [3, 7] });
    expect(restOf({ ...c, solution: [['hit', 'r1:s1'], ['hit', 'r1:s2'], ['hit', 'r1:s1']] }).state).toEqual({ 'r1:s1': false, 'r1:s2': true });
  });
  test('dstate answers with what it rests in, and nothing marked there reaches the save; before that, with the save', () => {
    const c = compile(H2), S = freshState(7151);
    setRest('hollow_home_2', restOf(c));
    saveBlock(S, 'hollow_home_2', c, 'r1:b1', c.ents['r1:b1'].t);
    expect(solvedHollow(S, 'hollow_home_2')).toBe(false);
    expect(dstate(S, 'hollow_home_2')).toBe(S.dungeons.hollow_home_2);
    expect(dstate(S, 'hollow_home_2').blocks).toEqual({ 'r1:b1': [3, 6] });
    const T = solved('hollow_home_2'), was = structuredClone(T);
    expect(dstate(T, 'hollow_home_2').blocks).toEqual({ 'r1:b1': [7, 8] });
    mark(T, 'hollow_home_2', 'lit', 'r1:l9'); toggle(T, 'hollow_home_2', 'r1:s1'); saveBlock(T, 'hollow_home_2', c, 'r1:b1', c.ents['r1:b1'].t);
    expect(T).toEqual(was);
    expect(dstate(T, 'hollow_home_2').blocks).toEqual({ 'r1:b1': [3, 6] });   // (for as long as he stays)
    // another dungeon is as it was
    expect(dstate({ ...T, dungeons: { under_roots: { keys: 1 } } }, 'under_roots')).toEqual({ keys: 1 });
  });
  test('the marks are ones the save keeps', () => {
    for (const id of IDS) expect([isCollect('hollow', id), isCollect('petal', id + ':p1')]).toEqual([true, true]);
    const S = solved('hollow_home_1'); found(S, 'petal', 'hollow_home_1:p1');
    expect(normalize(structuredClone(S), 7151).collect).toMatchObject({ hollow: { hollow_home_1: true }, petal: { 'hollow_home_1:p1': true } });
  });
  test('its map card shows its one room from the start, though it keeps no list of rooms', () => {
    const c = compile(H1), M = mapModel(c, c.size / 2, null, {}, H1.id);
    expect([M.rooms.map((r) => r.id), M.doors.map((d) => d.id), M.stars, M.spiral]).toEqual([['r1'], ['r1:X1'], [], null]);
    expect(mapModel({ ...c, kind: 'dungeon' }, c.size / 2, null, {}, H1.id).rooms).toEqual([]);
  });
  test('Ask the Tree has the step\'s pair for each, until it is solved', () => {
    const say = (S, realm) => (dungeonHint(S, { realm }) || []).map((id) => text(id));
    const S = freshState(7151);
    expect(say(S, 'hollow_home_1')).toEqual(['Light the four lanterns.', 'Kindle all four lanterns with the Glowbud Lantern; the root bridge grows to the petal.']);
    expect(say(S, 'hollow_home_2')).toEqual(['The square plate wants the stone.', 'Push the block four times east and twice south onto the square plate; walk the bridge to the petal.']);
    mark(S, 'hollow_home_1', 'open', 'r1:bridge');
    expect(say(S, 'hollow_home_1')).toHaveLength(2);   // (the bridge is up, the petal is still to fetch)
    expect([say(solved('hollow_home_1'), 'hollow_home_1'), say(solved('hollow_home_1'), 'hollow_home_2').length]).toEqual([[], 2]);
  });
});

describe('the doors in the fairy rings', () => {
  test('offered with the Lantern and an open panel, to the Hollow whose way out leads back', () => {
    HOLLOW_DOORS.forEach((D, i) => {
      const S = freshState(7151), flag = `gate:home:hollow${i + 1}`, p = { ...D, id: D.portal };
      expect([D.portal, D.to, D.verb, D.name, D.back]).toEqual([`home:fairyring${i + 1}`, { realm: IDS[i], spawn: 'entry' }, 'Enter', 'Fairy ring', `hollow_${i + 1}`]);
      expect(DUNGEON_DATA[D.to.realm].exit).toEqual({ realm: 'home', spawn: D.back });
      expect(matchFlag(flag)).toMatchObject({ pattern: 'gate:*:*' });
      const st = () => portalState(p, S);
      expect(st()).toBe('hidden');
      S.flags[flag] = true;
      expect(st()).toBe('hidden');
      S.items.lantern = 1;
      expect(st()).toBe('open');
      delete S.flags[flag];
      expect(st()).toBe('hidden');
    });
  });
  test('the model: a 0.9 × 1.1 m panel that sinks out of sight, in a hood on the stump, at most 300 triangles with its two Spirals', () => {
    const m = hollowDoorBuilt(), H = HOLLOW_DOOR;
    for (const q of [m.frame, m.panel]) { q.geo.computeBoundingBox(); expect(q.ol).toBeTruthy(); }
    expect(tris(m.frame.geo) + tris(m.panel.geo) + 4).toBeLessThanOrEqual(300);
    const P = m.panel.geo.boundingBox, F = m.frame.geo.boundingBox;
    expect([P.max.x - P.min.x, P.max.y - P.min.y].map((v) => +v.toFixed(2))).toEqual([0.9, 1.1]);
    expect(P.max.y - H.sink).toBeLessThan(-0.1);
    expect(-F.min.z).toBeGreaterThan(PANEL_D - 0.3);   // (into the stump, whose bark is 0.48 m from its middle at the top)
    expect(-F.min.z).toBeLessThanOrEqual(PANEL_D);
    for (const [y, z, half] of [H.spiral, H.back]) expect([half <= 0.4, y - half > 0.2, y + half < H.h, z > -0.4]).toEqual([true, true, true, true]);
    expect(tris(gemBagModel().geo)).toBeLessThanOrEqual(300);
  });
  test('the Spiral: clockwise from its middle, two and a half turns, a tick outward at the end', () => {
    const P = spiralPoints(1, 90);
    let turned = 0;
    for (let i = 2; i < P.length - 1; i++) { const [a, b] = [P[i - 1], P[i]], d = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]); expect(d).toBeGreaterThan(0); turned += d; }   // (y down: a positive turn is clockwise)
    expect(turned / (2 * Math.PI)).toBeCloseTo(2.5, 1);
    const r = P.map(([x, y]) => Math.hypot(x, y));
    expect(r.slice(1).every((v, i) => v > r[i])).toBe(true);
    expect(r.at(-1)).toBeCloseTo(1, 9);   // (not toBe(1): the last bit of a cosine depends on the processor)
    expect(r.at(-1) - r.at(-2)).toBeGreaterThan(0.1);
  });
  test('its texts are in the game', () => {
    for (const id of ['home.hollow.name', 'home.hollow.shut', 'ui.hollow.toast']) expect([id, has(id)]).toEqual([id, true]);
    expect(text('ui.hollow.toast', { name: REALMS.hollow_home_1.name })).toBe('✿ The Glow-Ring Hollow');
  });
});

test('the track `hollow` is the bible\'s, note for note', () => {
  const block = (file, open) => { const s = readFileSync(join(ROOT, file), 'utf8'), i = s.search(open); expect(i).toBeGreaterThan(0); return Function(`return ({${s.slice(i, s.indexOf('sparkle: false', i))}sparkle: false}})`)(); };   // eslint-disable-line no-new-func
  const mine = block('js/audio.js', /\bhollow: \{/), bible = block('docs/roadmap/bible/art-audio.md', /^hollow: \{/m);
  expect(mine.hollow.bpm).toBe(90);
  expect(mine).toEqual(bible);
});
