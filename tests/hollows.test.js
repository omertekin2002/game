// The Hollows (S-073; docs/roadmap/bible/dungeons.md#hollows): the two of home as data, proof and realm, the live bridge, the state a
// solved one rests in, their doors' conditions, look and Spiral, and their music. The maps themselves are compared with the bible's in
// tests/dungeon-maps.test.js, the doors' places are in tests/world.test.js. Run with `bun test`.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LOW_H, canPush, compile, doorOpen, solve, replay, waveWhen } from '../js/realms/dungeon-compile.js';
import { blockHeld, bridgeUp, cageOpen, dstate, mapModel, mark, openCage, query, restOf, saveBlock, setRest, solvedHollow, stoneRaises, toggle } from '../js/dungeon-puzzle.js';
import { dungeonHint } from '../js/dungeon-hints.js';
import { DUNGEON_DATA, wallMount } from '../js/realms/recipes/dungeon.js';
import { STATS } from '../js/realms/stats.js';
import { FALLBACKS } from '../js/realms/fallbacks.js';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { ENTRANCE_KINDS, realmSave } from '../js/realms/place.js';
import { HOLLOW_DOORS, PANEL_D } from '../js/content/portals.js';
import { matchFlag } from '../js/content/flags.js';
import { mark as found } from '../js/content/collect.js';
import { HOLLOW_NOTES, moteNote, noteEffects, noteFlag, noteFor, notesRead } from '../js/content/mote-notes.js';
import { letterRow } from '../js/content/letters.js';
import { apply } from '../js/cond.js';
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
    const short = H1.solution.filter(([, e]) => e !== 'r1:l2');   // one lantern short: no way over to the stone
    expect(solve(compile({ ...H1, solution: short })).errors).toEqual(['hollow_home_1: solution step 5 (push r1:b1) is not legal here']);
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
  const DUSK = ['hollow_duskwick_1', 'hollow_duskwick_2'], [H3, H4] = DUSK.map((id) => DUNGEON_DATA[id]), at = (col, row) => ({ x: 2 * col - 30, z: 2 * row - 30 });
  test.each(DUSK)('%s: as home\'s, but Duskwick\'s: out when their land is, the first dark, the second not', (id) => {
    const R = REALMS[id], d = DUNGEON_DATA[id], n = +id.at(-1), W = generateRealm(id);
    expect(R).toMatchObject({ id, name: d.name, kind: 'hollow', size: n === 1 ? 78 : 48, parent: 'duskwick', arrive: 'entry', tod: 0.5, music: 'hollow', recipe: 'dungeon', data: id, palette: id });
    expect([R.name, R.hidden, R.hiddenTill]).toEqual([['The Ember-Sand Hollow', 'The Coral Shelf Hollow'][n - 1], REALMS.duskwick.hidden, REALMS.duskwick.hiddenTill]);   // (S-091 opened all three at once)
    expect([d.kind, d.music, d.needsOnEntry, d.exit]).toEqual(['hollow', 'hollow', ['lantern'], { realm: 'duskwick', spawn: `hollow_${n}` }]);
    expect(W.dungeon.rooms.map((r) => [r.id, r.name, r.box, r.dark])).toEqual([['r1', R.name, [0, 0, 11, 11], n === 1], ...(n === 1 ? [['r2', 'The Wax Cellar', [10, 0, 11, 11], true], ['r3', 'The Reading Nook', [20, 0, 11, 11], false]] : [])]);
    expect([Object.keys(d.chests || {}), Object.values(W.dungeon.ents).filter((e) => 'kKLB$&%cH'.includes(e.glyph))]).toEqual([[], []]);
    expect(dungeonPrint(W)).toEqual(n === 1 ? PRINT3 : PRINT4);
    expect([W.unreachable, W.dungeon.warnings]).toEqual([[], []]);
    expect(R.views).toHaveLength(4);
    for (const v of R.views) expect(W.walkable(v.x, v.z)).toBe(true);
    const e = W.dungeon.ents['r1:@1'];
    expect(W.spawns.entry).toMatchObject({ x: e.x, z: e.z - 1, facing: Math.PI });
    expect(realmSave(R, W, 'entry', { x: 0, z: 0 })).toMatchObject({ realm: { id, spawn: 'entry' }, own: false });
    expect(W.portals.map((p) => [p.id, p.to, p.name])).toEqual([[`${id}:exit`, d.exit, 'Duskwick'], ...(n === 1 ? [[`${id}:r3:X1`, d.exit, 'Duskwick']] : [])]);
    expect(new Set(Object.values(REALMS).map((r) => r.seed)).size).toBe(Object.keys(REALMS).length);
  });
  test('the Ember-Sand Hollow: three lanterns raise the bridge, two shy lights at the step\'s tiles; no Lantern, no way on', () => {
    const c = compile(H3), r = solve(c);
    expect([r.ok, r.errors, r.warnings]).toEqual([true, [], []]);
    expect(['r1:l1', 'r1:l2', 'r1:l3'].map((id) => [c.ents[id].col, c.ents[id].row])).toEqual([[2, 5], [8, 5], [2, 8]]);
    expect([c.ents['r1:bridge'].when, !!c.ents['r1:bridge'].live, c.ents['r1:bridge'].tiles.length]).toEqual(['lit:[r1:l1,r1:l2,r1:l3]', false, 2]);
    expect(c.waves.r1.map((w) => [w.species, w.n, w.points])).toEqual([['dimling', 2, [at(8, 8), at(3, 5)]]]);
    expect(solve(compile({ ...H3, needsOnEntry: [], solution: null })).errors).toEqual(['r3:X1 (25,10)', 'r3:+1 (25,1)', 'r3:?1 (23,3)', 'r3:?2 (27,3)'].slice(0, 2).map((x) => `hollow_duskwick_1: ${x} unreachable; needs r1:bridge raised (lit:[r1:l1,r1:l2,r1:l3])`));
    for (const l of ['r1:l1', 'r1:l2', 'r1:l3']) expect(solve(compile({ ...H3, solution: H3.solution.filter(([, e]) => e !== l) })).errors).toEqual(['hollow_duskwick_1: solution step 4 (clear r2) is not legal here']);
    expect(restOf(c)).toEqual({ open: { 'r1:bridge': true, 'r2:bridge': true }, lit: { 'r1:l1': true, 'r1:l2': true, 'r1:l3': true, 'r2:l1': true, 'r2:l2': true }, blocks: { 'r2:b1': [17, 2] }, state: {} });
  });
  test('the Coral Shelf Hollow: both plates or no bridge, and the lever mends every place the two stones can get to; without the roots it could be shut in', () => {
    const c = compile(H4), r = solve(c), at2 = (id) => [c.ents[id].col, c.ents[id].row];
    expect([r.ok, r.errors, r.warnings]).toEqual([true, [], []]);
    expect(['r1:b1', 'r1:b2', 'r1:P1', 'r1:P2', 'r1:r1', 'r1:*1'].map(at2)).toEqual([[2, 6], [8, 6], [3, 8], [7, 8], [1, 9], [5, 1]]);
    expect(H4.solution.slice(0, 6).map((s) => s.join(' '))).toEqual(['push r1:b1 E', 'push r1:b1 S', 'push r1:b1 S', 'push r1:b2 W', 'push r1:b2 S', 'push r1:b2 S']);
    expect(c.ents['r1:bridge']).toMatchObject({ when: 'plates:[r1:P1,r1:P2]', live: true });
    const up = (steps) => { const { trace, bad, M } = replay(c, steps); return [bad, trace.map((t) => +M.view(t.f, t.bl).bridges['r1:bridge']).join('')]; }, six = H4.solution.slice(0, 6);
    expect(up([...six, ['push', 'r1:b2', 'N']])).toEqual([6, '000001']);   // (S-093b: the shy lights that rise with the bridge hold the stones still)
    expect(up([...six, ['clear', 'r1'], ['push', 'r1:b2', 'N']])).toEqual([-1, '00000110']);
    expect(up([...six, ['pull', 'r1:r1'], ['take', 'r1:*1']])).toEqual([7, '0000010']);
    // one stone on either plate is not enough (its first stage alone, here and for the roots: a third of the states)
    const ONE = { ...H4, spawns: {}, entities: { 'r1:bridge': H4.entities['r1:bridge'] }, solution: null };
    expect(solve(compile(remap(ONE, (s, i) => (i === 6 ? '#.b.......#' : s)))).errors[0]).toBe('hollow_duskwick_2: r1:*1 (5,1) unreachable; needs r1:bridge raised (plates:[r1:P1,r1:P2])');
    expect(Math.min(...Object.values(r.blocks).map((l) => l.length))).toBeGreaterThan(25);   // (the search did push both about)
    const T = c.tiles.w, on = new Set(Object.values(r.blocks).flat()), tile = (col, row) => (row + 4) * T + col + 4;
    for (const [col, row] of H4.rough.r1) expect([col, row, on.has(tile(col, row)), c.tiles.cls[tile(col, row)] === 2]).toEqual([col, row, false, true]);   // (no stone there, and floor for Pip)
    expect(solve(compile({ ...ONE, rough: { r1: [[5, 9]] } })).errors.join()).toContain('r1:*1 (5,1) can no longer be reached');
    expect(solve(compile({ ...ONE, rough: { r1: [[1, 8], [2, 9]] } })).errors.join()).toContain('r1:*1 (5,1) can no longer be reached');
    expect(solve(compile(remap(ONE, (s) => s.replace('r', '.')))).errors.join()).toContain('can no longer be reached (no reset lever in r1)');
    expect(restOf(c)).toEqual({ open: { 'r1:bridge': true }, lit: {}, blocks: { 'r1:b1': [3, 8], 'r1:b2': [7, 8] }, state: { stage: 2, 'r1:s1': true } });
  }, 30000);
  test('their doors: the Lantern\'s, once the land is out; hints; marks the save keeps; the ledger\'s gems', () => {
    const W = generateRealm('duskwick'), S = freshState(7151);
    for (const n of [1, 2]) {
      const p = W.portals.find((q) => q.id === 'duskwick:hollow' + n), was = REALMS[DUSK[n - 1]].hidden;
      expect([p.to, p.back, p.piece, !!W.spawns[p.back]]).toEqual([{ realm: DUSK[n - 1], spawn: 'entry' }, 'hollow_' + n, 'kit_hollow_door', true]);
      expect(portalState(p, S, { realm: 'duskwick' })).toBe('hidden');
      const L = freshState(7151); L.items.lantern = 1;
      expect(portalState(p, L, { realm: 'duskwick' })).toBe('open');
      expect(portalState(p, L, { realm: 'home' })).toBe(was ? 'hidden' : 'open');
      REALMS[DUSK[n - 1]].hidden = false;
      try { expect([portalState(p, L), portalState(p, S)]).toEqual(['open', 'hidden']); } finally { REALMS[DUSK[n - 1]].hidden = was; }
      expect(isCollect('hollow', DUSK[n - 1])).toBe(true);
    }
    expect(isCollect('petal', 'hollow_duskwick_1:p1')).toBe(true);
    const say = (realm) => dungeonHint(S, { realm }).map((id) => text(id));
    expect(say(DUSK[0])).toEqual(['Three little lights.', 'Kindle the three lanterns; the bridge rises to the door.']);
    expect(say(DUSK[1])).toEqual(['Two blocks, two square plates.', 'Push each block one step towards the middle, then twice south onto its square plate.']);
    expect([STATS.duskwick.hollows, STATS.duskwick.petals]).toEqual([DUSK, ['hollow_duskwick_1:p1']]);
  });
});

describe('the second stage (S-093b)', () => {
  const HOLLOWS = Object.entries(DUNGEON_DATA).filter(([, d]) => d.kind === 'hollow'), prizeOf = (c) => Object.values(c.ents).find((e) => '+*'.includes(e.glyph));
  test('every Hollow there is has one: a reliquary over its prize, or two rooms more; and the solver has stage 1, stage 2, the prize, in that order and no other', () => {
    expect(HOLLOWS.map(([id]) => id)).toEqual([...IDS, 'hollow_duskwick_1', 'hollow_duskwick_2']);
    for (const [id, d] of HOLLOWS) {
      const c = compile(d), prize = prizeOf(c), { trace, bad, M } = replay(c, d.solution), n = d.solution.findIndex(([, e]) => e === prize.id), first = (fn) => trace.findIndex((t) => fn(M.view(M.risen(t.f, t.bl, t.pos), t.bl)));   // (the step that brings it about)
      expect([id, bad, !!prize.reliquary, c.rooms.length]).toEqual([id, -1, id !== 'hollow_duskwick_1', id === 'hollow_duskwick_1' ? 3 : 1]);
      const [one, two] = prize.reliquary ? [first((v) => v.bridges['r1:bridge']), first((v) => v.open[prize.id])] : [first((v) => v.bridges['r1:bridge']), first((v) => v.bridges['r2:bridge'])];
      expect([id, one > 0, two > one, n > two]).toEqual([id, true, true, true]);
      // no prize with the second stage left out, whichever step of it
      for (let k = one + 1; k <= two; k++) {
        const steps = d.solution.filter((_, i) => i !== k).slice(0, n), r = replay(c, steps);
        expect([id, d.solution[k].join(' '), r.bad >= 0]).toEqual([id, d.solution[k].join(' '), true]);
      }
    }
  });
  test('home\'s two: the stone past the bridge, the two lanterns past the bridge; without its lever the Glow-Ring could be lost', () => {
    const c1 = compile(H1), c2 = compile(H2), at2 = (c, ...ids) => ids.map((id) => [c.ents[id].col, c.ents[id].row]);
    expect(at2(c1, 'r1:b1', 'r1:P1', 'r1:+1')).toEqual([[3, 2], [7, 2], [5, 1]]);
    expect(c1.ents['r1:+1'].reliquary.when).toEqual(['plate:r1:P1']);
    expect(H1.solution.filter(([a]) => a === 'push')).toEqual(Array(4).fill(['push', 'r1:b1', 'E']));
    expect(at2(c2, 'r1:l1', 'r1:l2', 'r1:l3', 'r1:l4')).toEqual([[1, 9], [9, 9], [1, 1], [9, 1]]);   // (l1 and l2 where they were before the cage: `first`)
    expect(c2.ents['r1:+1'].reliquary.when).toEqual(['lit:[r1:l3,r1:l4]']);
    expect(solve(compile(remap(H1, (s) => s.replace('r', '.')))).errors.join()).toContain('(no reset lever in r1)');
    expect(solve(compile({ ...H2, needsOnEntry: [], solution: null })).errors).toEqual(['hollow_home_2: r1:+1 (5,1) unreachable; needs its reliquary opened (lit:[r1:l3,r1:l4])']);
  });
  test('a save from before the Moonring\'s cage, both lanterns by the way in lit and the stone on its plate: the bridge stands, the cage is shut, and the two by the petal open it', () => {
    const id = 'hollow_home_2', c = compile(H2), S = normalize({ ...freshState(7151), dungeons: { [id]: { lit: { 'r1:l1': true, 'r1:l2': true }, blocks: { 'r1:b1': [7, 8] } } } }, 7151), D = () => dstate(S, id);
    const opens = () => doorOpen(c.ents['r1:+1'].reliquary.when, query(D(), S, {}, null));
    expect([stoneRaises(c, c.ents['r1:bridge'], D()), opens(), cageOpen(D())]).toEqual([true, false, false]);
    expect(['r1:l1', 'r1:l2'].map((l) => c.ents[l].row)).toEqual([9, 9]);
    mark(S, id, 'lit', 'r1:l3'); expect(opens()).toBe(false);
    mark(S, id, 'lit', 'r1:l4'); expect(opens()).toBe(true);
  });
  test('`first`: tiles that keep their numbers, the room\'s others counted on from there in reading order; one that is not that letter is refused', () => {
    const cells = (first) => { const c = compile({ ...H2, first, entities: { ...H2.entities, 'r1:+1': {} }, solution: null }); return ['r1:l1', 'r1:l2', 'r1:l3', 'r1:l4'].map((l) => `${c.ents[l].id} ${c.ents[l].col},${c.ents[l].row}`).join(' | '); };
    expect(cells(undefined)).toBe('r1:l1 1,1 | r1:l2 9,1 | r1:l3 1,9 | r1:l4 9,9');
    expect(cells({ 'r1:l': [[9, 9]] })).toBe('r1:l1 9,9 | r1:l2 1,1 | r1:l3 9,1 | r1:l4 1,9');
    expect(() => compile({ ...H2, first: { 'r1:l': [[1, 9], [2, 9]] } })).toThrow('hollow_home_2: first r1:l (2,9) is no such tile');
    expect(() => compile({ ...H2, first: { 'r1:t': [[1, 9]] } })).toThrow('first r1:t (1,9) is no such tile');
  });
  test('the Coral Shelf\'s: the wave waits for the bridge and holds the stones only from then on; its lights want a lamp though the room is lit; the crystal is a hop up; on a new visit all of it waits again', () => {
    const H4 = DUNGEON_DATA.hollow_duskwick_2, c = compile(H4), six = H4.solution.slice(0, 6), g = c.tiles, s = c.ents['r1:s1'];
    expect([[s.col, s.row], g.dig[s.t], g.dig[s.t - 1], g.dig[s.t - 2]]).toEqual([[9, 1], 2, 2, 0]);
    expect(waveWhen(c, 'r1')).toBe(c.ents['r1:bridge'].when);
    expect(c.waves.r1.map((w) => [w.species, w.n, w.lamp, w.points.map((p) => p.z < -9)])).toEqual([['dimling', 2, true, [true, true]]]);   // (rows 1 and 2)
    const bad = (...steps) => replay(c, steps).bad;
    expect(bad(['clear', 'r1'])).toBe(0);
    expect(bad(...six, ['clear', 'r1'])).toBe(-1);
    expect(bad(...six, ['pull', 'r1:r1'], ['push', 'r1:b1', 'E'])).toBe(7);   // (they are out: the stones keep still)
    expect(bad(...six, ['pull', 'r1:r1'], ['clear', 'r1'], ['push', 'r1:b1', 'E'])).toBe(-1);
    expect(bad(...six, ['clear', 'r1'], ['pull', 'r1:r1'], ['visit'], ['push', 'r1:b1', 'E'])).toBe(-1);
    expect(bad(...six, ['clear', 'r1'], ['visit'], ['push', 'r1:b1', 'N'])).toBe(8);
    expect(bad(...six, ['hit', 'r1:s1'], ['take', 'r1:*1'])).toBe(7); expect(bad(...six, ['clear', 'r1'], ['take', 'r1:*1'])).toBe(7);
    // the Lantern alone does it: with none they are not to be cleared, bright as the room is
    expect(solve(compile({ ...H4, needsOnEntry: [], solution: null })).errors).toEqual(['hollow_duskwick_2: r1:*1 (5,1) unreachable; needs its reliquary opened (clear + switch:r1:s1)']);
    expect(solve(compile({ ...H4, needsOnEntry: [], solution: null, spawns: { r1: [{ ...H4.spawns.r1[0], lamp: false }] } })).errors).toEqual([]);
    // and the game's own rule for the stones
    const held = (o) => blockHeld(c, c.ents['r1:b1'], c.ents['r1:b1'].t, c.ents['r1:b1'].t - 1, { cleared: new Set(), ...o });
    expect([held({ live: new Set() }), held({ live: new Set(['r1']) })]).toEqual([false, true]);
  }, 30000);
  test('the Wax Cellar: the bridge wants the stone and both lanterns at once, falls with the stone till Pip has been over, and stands for good after; the lever mends the stone, which never leaves the room', () => {
    const H3 = DUNGEON_DATA.hollow_duskwick_1, c = compile(H3), over = H3.solution.slice(0, 11), b = c.ents['r2:bridge'];
    expect([c.ents['r2:b1'], c.ents['r2:P1'], c.ents['r2:l1'], c.ents['r2:l2'], c.ents['r2:e1'], c.ents['r2:D1'], c.ents['r1:D1']].map((e) => [e.col, e.row])).toEqual([[13, 2], [17, 2], [11, 3], [19, 3], [13, 7], [20, 9], [10, 1]]);
    expect([b.live, b.stays, b.tiles.map((t) => [c.tiles.col[t], c.tiles.row[t]])]).toEqual([true, 'across', [[15, 4], [15, 5]]]);
    const last = (steps, k = 'r2:bridge') => { const { trace, bad, M } = replay(c, steps); return [bad, M.view(trace.at(-1).f, trace.at(-1).bl).bridges[k]]; };
    expect(last(over)).toEqual([-1, true]);
    expect(last(over.filter(([, e]) => e !== 'r2:l1'))).toEqual([-1, false]);
    expect(last([...over, ['pull', 'r2:r1']])).toEqual([-1, false]);
    expect(last([...over, ['goto', 'r2:D1'], ['pull', 'r2:r1']])).toEqual([-1, true]);
    expect(last([...over, ['goto', 'r3:X1'], ['pull', 'r2:r1'], ['visit'], ['goto', 'r3:+1']])).toEqual([-1, true]);
    expect(last([...over, ['pull', 'r2:r1'], ['goto', 'r3:+1']])[0]).toBe(12);
    // the far bank and all behind it, nothing of the near one
    const T = c.tiles, tile = (col, row) => (row + 4) * T.w + col + 4;
    expect([[15, 6], [11, 9], [20, 9], [23, 5], [15, 3], [11, 1], [5, 9]].map(([x, y]) => b.beyond.has(tile(x, y)))).toEqual([true, true, true, true, false, false, false]);
    expect(solve(c).blocks['r2:b1'].every((t) => T.room[t] === 1)).toBe(true);
    const noLever = { ...H3, solution: null, levels: { L1: { ...H3.levels.L1, map: H3.levels.L1.map.map((s) => s.replace('r#', '.#')) } } };
    expect(solve(compile(noLever)).errors.join()).toContain('(no reset lever in r2)');
    // the room beyond is lit, and has what the step puts there
    const W = generateRealm(H3.id), at = (col, row) => [2 * col - 30, 2 * row - 30];
    expect(W.logs.map((l) => [l.kind, l.n, l.key, l.pinned, l.x, +(l.z - at(23, 3)[1]).toFixed(2)])).toEqual([['log', 10, letterRow('log', 10).key, true, at(23, 3)[0], 0.16]]);
    expect(W.storyMarks.map((r) => [r.id, r.kind, r.scorch, r.lamp.x, r.lamp.z, r.lamp.y > 0.3])).toEqual([['hollow_duskwick_1:mote-trace', 'mote-trace', false, ...at(27, 3), true]]);
    expect(noteFor(freshState(1), W.storyMarks[0].id)).toBe(HOLLOW_NOTES[0]);
    expect(STATS.duskwick.logs).toContain('duskwick:10'); expect(STATS.duskwick.logs).toHaveLength(4);
  });
  test('the compiler says what is wrong with one', () => {
    const e = (more, spawns = {}) => () => compile({ ...H1, solution: null, spawns, entities: { ...H1.entities, ...more } });
    expect(e({ 'r1:P1': { reliquary: { when: 'clear' } } })).toThrow('r1:P1 is no prize');
    expect(e({ 'r1:+1': { reliquary: {} } })).toThrow('reliquary that nothing opens');
    expect(e({ 'r1:+1': { reliquary: { when: ['lit:[r1:l9]'] } } })).toThrow('r1:+1 reliquary condition lit:[r1:l9] names unknown r1:l9');
    expect(e({}, { r1: [{ species: 'dimling', n: 1, at: [[3, 6]], when: 'plate:r1:P9' }] })).toThrow('spawns r1 condition plate:r1:P9 names unknown r1:P9');
    expect(e({}, { r1: [{ species: 'dimling', n: 1, at: [[3, 6]], when: 'plate:r1:P1' }, { wave: 2, species: 'dimling', n: 1, at: [[3, 6]], when: 'flag:x' }] })).toThrow('wait for more than one thing');
    expect(e({ 'r1:bridge': { ...H1.entities['r1:bridge'], stays: 'across' } })).toThrow('only a live bridge may');
    expect(e({ 'r1:b1': { log: 10 } })).toThrow('no Lamp Log on a ?');
  });
  test('its save: one number that the save keeps while the prize waits, and nothing after; a stone on its plate tells the hints of a live bridge', () => {
    const S = freshState(7151), id = 'hollow_home_2', c = compile(H2), say = () => (dungeonHint(S, { realm: id }) || []).map((x) => text(x))[0];
    expect([cageOpen(dstate(S, id)), say()]).toEqual([false, 'The square plate wants the stone.']);
    saveBlock(S, id, c, 'r1:b1', c.ents['r1:P1'].t);
    expect(say()).toBe('Two more lanterns, right beside the petal.');
    expect([openCage(S, id), openCage(S, id), S.dungeons[id].state, cageOpen(dstate(S, id))]).toEqual([true, false, { stage: 2 }, true]);
    expect(normalize(structuredClone(S), 7151).dungeons[id].state).toEqual({ stage: 2 });
    const D = freshState(7151), H3 = 'hollow_duskwick_1', hint = () => (dungeonHint(D, { realm: H3 }) || []).map((x) => text(x));
    for (const l of ['r1:l1', 'r1:l2', 'r1:l3']) { expect(hint()[0]).toBe('Three little lights.'); mark(D, H3, 'lit', l); }
    mark(D, H3, 'open', 'r1:bridge');
    expect(hint()).toEqual(['Two lights and a weight.', 'In the Wax Cellar, push the block onto the square plate and kindle both lanterns; the bridge rises.']);
    const c3 = compile(DUNGEON_DATA[H3]); saveBlock(D, H3, c3, 'r2:b1', c3.ents['r2:P1'].t); mark(D, H3, 'lit', 'r2:l1'); expect(hint()).toHaveLength(2);
    mark(D, H3, 'lit', 'r2:l2'); expect(hint()).toEqual([]);   // (nothing is left to find out)
    for (const [, d] of HOLLOWS) for (const h of d.hints) for (const k of ['n', 'a']) expect([h.id, has(`ht.${h.id}.${k}`)]).toEqual([h.id, true]);
    for (const [, d] of HOLLOWS) for (const e of Object.values(d.entities)) if (e.reliquary) expect([e.reliquary.say, has(e.reliquary.say)]).toEqual([e.reliquary.say, true]);
    // what a shut cage says is one text for every state it is shut in: how many are left to do, or that a thing is still unlit, may be over by then
    for (const [, d] of HOLLOWS) for (const e of Object.values(d.entities)) if (e.reliquary) expect(text(e.reliquary.say).replace(/^Four roots, [^.]*\./, '')).not.toMatch(/\b(one|two|three|four|both|unlit|dark|still|yet|left|more)\b/i);
  });
  test('the note is the bible\'s, never says his name, and is a page of the Field Notes under its own flag', () => {
    const n = HOLLOW_NOTES[0], S = freshState(7151), s = text(n.text), bible = readFileSync(join(ROOT, 'docs/roadmap/bible/dungeons.md'), 'utf8');
    expect([bible.includes(`"${s}"`), s.length <= 220, /mote|thief/i.test(s), text(n.name), text(n.label)]).toEqual([true, true, false, 'A note in a Hollow', 'Note']);
    expect([noteFlag(n), matchFlag(noteFlag(n)).pattern, notesRead(S)]).toEqual(['trace:hollow:duskwick', 'trace:hollow:*', []]);
    expect(apply(S, noteEffects(n))).toEqual([{ ev: 'flag', key: 'trace:hollow:duskwick', value: true }, { ev: 'journal', id: n.id }]);
    expect([notesRead(S), moteNote(n.id)]).toEqual([[n], n]);
    S.flags['seen:mote-note-1'] = true; expect(notesRead(S).map((q) => q.id)).toEqual(['mote-note-1', n.id]);
    expect(normalize(structuredClone(S), 7151).flags['trace:hollow:duskwick']).toBe(true);
  });
});

describe('what stands loose in a room (S-093)', () => {
  let kitColours, layoutDungeon, pieceParts, pieceTris, LOOSE_PIECES, HOLLOW_PIECES, before = [];   // (js/core.js, which the kit loads, needs a window)
  beforeAll(async () => {
    before = ['window', 'location'].map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
    if (!globalThis.location) globalThis.location = { search: '' };
    if (!globalThis.window) globalThis.window = {};
    ({ kitColours, layoutDungeon, pieceParts, pieceTris } = await import('../js/props-interior.js'));
    ({ LOOSE_PIECES, HOLLOW_PIECES } = await import('../js/props-dungeon.js'));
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
    expect([low.length, boxes.length - low.length, low.every((k) => k.camTop === LOW_H), boxes.filter((k) => !low.includes(k)).every((k) => k.y1 === 3.2 && k.camTop > 5)]).toEqual([2, 9, true, true]);
  });
  test('low walls side by side are one wall: its top runs flat over every joint, bevelled round the outside only, with no hole and no face inside (in a row, round a corner, at a crossing, two by two)', () => {
    const O = '#########', E = '#.......#', plan = (rows) => [O, E, ...rows.map((q) => `#.${q}`.padEnd(8, '.') + '#'), ...Array(5 - rows.length).fill(E), '####X####'].map((q, j) => (j === 6 ? '#...@...#' : q));
    const shapes = { one: ['#'], row: ['##'], three: ['###'], column: ['#', '#', '#'], corner: ['##', '#.'], hook: ['..#', '###'], crossing: ['.#.', '###', '.#.'], tee: ['###', '.#.'], block: ['##', '##'], six: ['###', '###'], horseshoe: ['###', '#.#', '#.#'] };
    for (const [name, rows] of Object.entries(shapes)) {
      const map = plan(rows), low = rows.flatMap((q, j) => [...q].flatMap((g, i) => (g === '#' ? [[i + 2, j + 2]] : [])));
      const c = compile({ ...D({ low: { r1: low } }, map) }), L = layoutDungeon({ dungeon: c, half: c.size / 2, cellAt: (x, z) => Math.floor(z + c.size / 2) * c.size + Math.floor(x + c.size / 2), interact: [] }).filter((q) => q.piece.startsWith('wall_low'));
      expect([name, L.length]).toEqual([name, low.length]);
      const edges = new Map(), T = [], key = (v) => v.map((n) => Math.round(n * 1000)).join();
      for (const q of L) for (const g of pieceParts(q.piece, kitColours()).wall.parts) {
        const a = g.attributes.position;
        for (let i = 0; i < a.count; i += 3) {
          const t = [0, 1, 2].map((k) => [a.getX(i + k) + q.x, a.getY(i + k), a.getZ(i + k) + q.z]); T.push(t);
          t.forEach((v, k) => { const e = key(v) + '|' + key(t[(k + 1) % 3]); edges.set(e, (edges.get(e) || 0) + 1); });
        }
      }
      // closed but for its foot on the floor, every face turned one way: each edge is met once more, the other way round
      const loose = [...edges].filter(([e, n]) => { const [a, b] = e.split('|'); return n !== 1 || (!edges.has(b + '|' + a) && !(a.split(',')[1] === '0' && b.split(',')[1] === '0')); });
      expect([name, loose]).toEqual([name, []]);
      const up = T.filter((t) => t.every((v) => Math.abs(v[1] - LOW_H) < 1e-6)).map(([a, b, d]) => (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]));
      expect([name, up.length > 0 && up.every((n) => n > 0)]).toEqual([name, true]);   // (its top looks up, so all the rest looks out)
      /** the wall's height over (x, z) */
      const high = (x, z) => Math.max(...T.map(([a, b, d]) => {
        const k = (b[2] - d[2]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[2] - d[2]); if (Math.abs(k) < 1e-9) return -1;
        const u = ((b[2] - d[2]) * (x - d[0]) + (d[0] - b[0]) * (z - d[2])) / k, v = ((d[2] - a[2]) * (x - d[0]) + (a[0] - d[0]) * (z - d[2])) / k, w = 1 - u - v;
        return Math.min(u, v, w) < -1e-6 ? -1 : u * a[1] + v * b[1] + w * d[1];
      }));
      const is = new Set(L.map((q) => q.x + ',' + q.z)), at = (x, z) => is.has(x + ',' + z);
      for (const q of L) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const s of [-0.8, 0, 0.8]) {
        const y = high(q.x + dx * 0.97 + dz * s, q.z + dz * 0.97 + dx * s);
        if (at(q.x + 2 * dx, q.z + 2 * dz)) expect([name, q.piece, dx, dz, s, +y.toFixed(3)]).toEqual([name, q.piece, dx, dz, s, LOW_H]);
        else expect([name, q.piece, dx, dz, s, y > LOW_H - 0.16 && y < LOW_H - 0.05]).toEqual([name, q.piece, dx, dz, s, true]);
      }
    }
    // the Ember-Sand Hollow's two are a pair each
    expect(layoutDungeon(generateRealm('hollow_duskwick_1')).filter((q) => q.piece.startsWith('wall_low')).map((q) => q.piece).join()).toBe('wall_low:E,wall_low:W,wall_low:E,wall_low:W');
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
    expect([L.filter((q) => q.piece.split(':')[0] === 'wall_low').length, of('lantern_post').length, of('lantern_wall').length, of('floor_roots').length]).toEqual([4, 3, 5, 0]);   // (the Wax Cellar's two hang on its walls)
    expect(of('lantern_post').map((q) => [q.x, q.z, q.rot])).toEqual(of('lantern_wall').filter((q) => q.id.startsWith('r1')).map((q) => [q.x, q.z, q.rot]));
  });
  test('roots across a floor tile: Pip walks there, no block is pushed there; only floor of the room takes them', () => {
    const rows = ['#########', '#.......#', '#.......#', '#.......#', '#..b....#', '#.......#', '#...@...#', '####X####'], c = compile(D({ rough: { r1: [[4, 4]] } }, rows)), b = tile(c, 3, 4);
    expect([canPush(c, b, 'E'), canPush(c, b, 'W'), canPush(compile(D({}, rows)), b, 'E')]).toEqual([-1, b - 1, b + 1]);
    expect(c.cells.walk[(4 + 4) * 2 * c.size + (4 + 4) * 2]).toBe(1);
    expect(() => compile(D({ rough: { r1: [[3, 4]] } }, rows))).toThrow('loose: rough r1 (3,4) is not plain floor of that room');
    expect(() => compile(D({ rough: { r1: [[0, 4]] } }, rows))).toThrow('is not plain floor of that room');
    expect(layoutDungeon(generateRealm('hollow_duskwick_2')).filter((q) => q.piece === 'floor_roots')).toHaveLength(4);
  });
  test('S-093b: four roots round a prize between the sides he comes from, 120 triangles together; a stone as high as the jar on it', () => {
    const L = layoutDungeon(generateRealm('hollow_home_1')).filter((q) => q.piece === 'reliquary'), e = compile(H1).ents['r1:+1'];
    expect(L).toHaveLength(4); expect(4 * pieceTris('reliquary')).toBeLessThanOrEqual(120);
    for (const q of L) expect([q.id, Math.abs(Math.sin(2 * Math.atan2(q.x - e.x, q.z - e.z))) > 0.99]).toEqual(['r1:+1', true]);
    const top = Math.max(...pieceParts('jar_stone', kitColours()).prop.parts.map((g) => { g.computeBoundingBox(); return g.boundingBox.max.y; }));
    expect(Math.abs(top - generateRealm('hollow_duskwick_1').storyMarks[0].y)).toBeLessThan(0.06);
    expect(layoutDungeon(generateRealm('hollow_duskwick_1')).filter((q) => /stone$/.test(q.piece) || q.piece === 'reliquary').map((q) => q.piece)).toEqual(['page_stone', 'jar_stone']);
  });
  test('the six pieces are small, and have a model slot and a fallback each', () => {
    const src = readFileSync(join(ROOT, 'assets/manifest.js'), 'utf8');
    for (const [k, d] of Object.entries({ ...LOOSE_PIECES, ...HOLLOW_PIECES })) {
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
    expect(restOf(compile(H1))).toEqual({ open: { 'r1:bridge': true }, lit: { 'r1:l1': true, 'r1:l2': true, 'r1:l3': true, 'r1:l4': true }, blocks: { 'r1:b1': [7, 2] }, state: { stage: 2 } });
    expect(restOf(compile(H2))).toEqual({ open: { 'r1:bridge': true }, lit: { 'r1:l1': true, 'r1:l2': true, 'r1:l3': true, 'r1:l4': true }, blocks: { 'r1:b1': [7, 8] }, state: { stage: 2 } });
    // a lever on the way puts the stone back first; a switch hit twice is off
    const steps = [['push', 'r1:b1', 'E'], ['pull', 'r1:r1'], ['push', 'r1:b1', 'S']], c = compile({ ...H2, solution: steps });
    expect(restOf(c).blocks).toEqual({ 'r1:b1': [3, 7] });
    expect(restOf({ ...c, solution: [['hit', 'r1:s1'], ['hit', 'r1:s2'], ['hit', 'r1:s1']] }).state).toMatchObject({ 'r1:s1': false, 'r1:s2': true });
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

test('the ways out say where they lead, all in one way: `Enter` and the name of what is outside, home\'s and Duskwick\'s alike (playtest of M12)', () => {
  const said = (id) => generateRealm(id).portals.filter((p) => p.id === id + ':exit' || (p.to.realm === REALMS[id].parent && !p.to.debug && p.to.spawn === DUNGEON_DATA[id].exit.spawn)).map((p) => `${p.verb} · ${p.name}`);
  for (const id of ['lighthouse', 'nook', 'hollow_home_1', 'hollow_home_2']) expect([id, said(id)]).toEqual([id, ['Enter · ' + REALMS.home.name]]);
  expect(said('hollow_duskwick_1')).toEqual(['Enter · ' + REALMS.duskwick.name, 'Enter · ' + REALMS.duskwick.name]);   // (it has two)
  expect(said('hollow_duskwick_2')).toEqual(['Enter · ' + REALMS.duskwick.name]);
  expect([REALMS.home.name, REALMS.duskwick.name]).toEqual(['Starseed Isle', 'Duskwick']);
});
