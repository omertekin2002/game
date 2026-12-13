// The dungeon recipe and the test dungeon (S-050, ENGINE F22; docs/roadmap/bible/dungeons.md#format, #rules): a compiled
// map becomes a realm Pip can walk in. Run with `bun test`. The in-page `dungeons` suite (js/debug/tests/dungeons.js)
// covers the camera, the light, the dizzy and pit rules in the running game.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { PALETTES, REALMS, RECIPES, generateRealm } from '../js/realms/index.js';
import { DungeonWorld, DUNGEON_DATA, INTERIOR, dungeonPalette } from '../js/realms/recipes/dungeon.js';
import { compile, WALL_H, CELL_PIT } from '../js/realms/dungeon-compile.js';
import { fogOf } from '../js/realms/palettes.js';
import { realmSave, walkableNear } from '../js/realms/place.js';
import { portalState } from '../js/portals.js';
import { t as text } from '../js/text/index.js';
import { view as TV } from '../js/tune.js';
import { dungeonPrint } from './lib/world-print.js';
import PRINT from './fixtures/realm-prints/sandbox_dungeon.json';

const W = generateRealm('sandbox_dungeon'), R = REALMS.sandbox_dungeon, C = W.dungeon;
// js/combat.js and js/phys.js load js/core.js, which needs a window (as tests/creatures.test.js does it)
const NAMES = ['window', 'location'];
let before = [], wakeSpot, standOK;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  ({ wakeSpot } = await import('../js/combat.js'));
  ({ standOK } = await import('../js/phys.js'));
});
afterAll(() => {
  for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; }
});
/** a tile's world centre (col, row) of level L1 at [0, 0] */
const tile = (col, row) => ({ x: 2 * col + 1 + 8 - W.half, z: 2 * row + 1 + 8 - W.half });

describe('the registry entry', () => {
  test('a hidden debug dungeon on the dungeon recipe, child of the sandbox, arriving at its entrance', () => {
    expect(R).toMatchObject({ kind: 'dungeon', recipe: 'dungeon', data: 'sandbox_dungeon', parent: 'sandbox', hidden: true, debug: true, arrive: 'entry' });
    expect(RECIPES.dungeon).toBe(DungeonWorld);
    expect(DUNGEON_DATA[R.data].id).toBe('sandbox_dungeon');
    expect(R.size).toBe(compile(DUNGEON_DATA[R.data]).size);
    expect(R.views).toHaveLength(4);
    for (const v of R.views) expect(W.walkable(v.x, v.z)).toBe(true);
  });
  test('the entrance view stands on tile (6,1) looking south', () => {
    expect(R.views[0]).toEqual({ ...tile(6, 1), yaw: 0, pitch: 0 });
  });
});

describe('generation', () => {
  test('a DungeonWorld of the compiled grid, generated in ≤ 150 ms (the compile included)', () => {
    expect(W).toBeInstanceOf(DungeonWorld);
    expect([W.realm, W.size, C.size]).toEqual(['sandbox_dungeon', 56, 56]);
    expect(W.genMs).toBeLessThan(150);
    expect(W.genT.compile).toBeGreaterThan(0);
    console.log('[dungeon] sandbox_dungeon generated in', W.genMs.toFixed(1), 'ms', W.genT);
  });
  test('matches its frozen prints (tests/fixtures/realm-prints/sandbox_dungeon.json), and generation is deterministic', () => {
    expect(dungeonPrint(W)).toEqual(PRINT);
    expect(dungeonPrint(generateRealm('sandbox_dungeon'))).toEqual(PRINT);
  });
  test('nothing unreachable and nothing carved', () => {
    expect(W.unreachable).toEqual([]);
    expect(W.carved).toBe(0);
  });
  test('floors are flat per tile at the compiled height; pits drop inside their own tiles', () => {
    for (const [col, row] of [[6, 1], [1, 1], [13, 5], [3, 9], [12, 11], [7, 18], [13, 14]]) {
      const p = tile(col, row);
      for (const [dx, dz] of [[0, 0], [-0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]]) expect(W.hAt(p.x + dx, p.z + dz)).toBeCloseTo(0, 6);
    }
    const pit = tile(9, 9);
    expect(W.hAt(pit.x + 1, pit.z + 1)).toBeCloseTo(-4, 6);   // the pit block's middle
    expect(W.cellKind(pit.x, pit.z)).toBe(CELL_PIT);
    expect(W.walkable(pit.x, pit.z)).toBe(false);
    // R4: the player's walker (slide) may step off the edge into the pit; enemies (no slide) never do
    expect(W.hazard(pit.x, pit.z)).toBe(true);
    expect(W.hazard(tile(8, 9).x, tile(8, 9).z)).toBe(false);
    expect(standOK(W, pit.x, pit.z, { slide: true })).toBe(true);
    expect(standOK(W, pit.x, pit.z, {})).toBe(false);
    expect(W.dry).toBe(true);   // no sea: the player falls into the pit instead of wading at −0.25 (player.js groundAt)
    // the floor right beside the pit is flat and walkable (no slope strip round it)
    const by = tile(8, 9);
    expect(W.hAt(by.x + 0.9, by.z)).toBeCloseTo(0, 6);
    expect(W.walkable(by.x + 0.9, by.z)).toBe(true);
  });
  test('walkable is the compiled walk grid: floor and doors, not walls, solid entity tiles or the void', () => {
    expect(W.walkable(tile(7, 0).x, tile(7, 0).z)).toBe(true);    // X (a door)
    expect(W.walkable(tile(3, 6).x, tile(3, 6).z)).toBe(true);    // D
    expect(W.walkable(tile(0, 3).x, tile(0, 3).z)).toBe(false);   // #
    expect(W.walkable(tile(3, 3).x, tile(3, 3).z)).toBe(false);   // s (a switch: solid)
    expect(W.walkable(tile(3, 12).x, tile(3, 12).z)).toBe(false); // c (a chest: solid)
    expect(W.walkable(-27.5, -27.5)).toBe(false);                 // the margin
  });
});

describe('regions, colliders, spawns, portals, lamps', () => {
  test('one region per room, no name card, no region enemies', () => {
    expect(W.regions.map((r) => [r.id, r.name, r.max, r.enemies.length, r.card])).toEqual([
      ['r1', 'The Test Hall', 0, 0, false], ['r2', 'The Block Room', 0, 0, false], ['r3', 'The Key Room', 0, 0, false], ['r4', 'The Boss Hall', 0, 0, false],
    ]);
    for (const [i, r] of C.rooms.entries()) {
      const p = walkableNear(W, r.centre.x, r.centre.z);
      expect(W.regionAt(p.x, p.z)).toBe(i);
      expect(W.roomAt(p.x, p.z)).toBe(i);
    }
    expect(C.rooms.find((r) => r.id === 'r3').dark).toBe(true);
  });
  test('walls are boxes up to 3.2 m over the floor (the camera stops at them up to the highest ceiling); ceilings are overhead boxes the body never meets', () => {
    const walls = W.colliders.filter((c) => c.kind === 'dwall'), ceil = W.colliders.filter((c) => c.kind === 'dceil');
    expect(walls).toHaveLength(C.walls.length);
    for (const c of walls) {
      expect(c.shape).toBe('obb');
      expect(c.y1).toBeCloseTo(WALL_H, 6);
      expect(c.camTop).toBeGreaterThanOrEqual(8);
      expect(c.body).toBeUndefined();
    }
    expect(ceil.map((c) => [c.room, c.y0])).toEqual([['r1', 5], ['r2', 5], ['r3', 5], ['r4', 7]]);
    for (const c of ceil) expect([c.over, c.body, c.shape]).toEqual([true, false, 'obb']);
    // the spring arm stops under a ceiling: a probe from 1.2 m straight up stops ≥ 0.15 m under it
    const p = tile(6, 3), o = {};
    W.probeSegment({ x: p.x, y: 1.2, z: p.z }, { x: p.x, y: 9, z: p.z }, 0.22, o);
    expect(o.kind).toBe('collider');
    expect(1.2 + o.t * (9 - 1.2)).toBeLessThanOrEqual(5 - 0.15);
    // and at a wall: a probe toward the west wall stops in front of it
    const q = tile(1, 3);
    expect(W.probeSegment({ x: q.x, y: 1.5, z: q.z }, { x: q.x - 4, y: 1.5, z: q.z }, 0.22)).toBeLessThan(1);
  });
  test('the entrance spawn at @ facing south; the exit is a use portal back to the sandbox, open even though the sandbox is hidden', () => {
    expect(W.spawns.entry).toMatchObject({ ...tile(6, 1), facing: 0 });
    expect(W.spawn).toBe(W.spawns.entry);
    expect(W.portals).toHaveLength(1);
    const p = W.portals[0];
    expect(p).toMatchObject({ id: 'sandbox_dungeon:exit', ...tile(7, 0), how: 'use', verb: 'Enter', name: 'Sandbox', to: { realm: 'sandbox', spawn: 'centre' }, debug: true });
    expect(p.facing).toBeCloseTo(Math.PI, 9);   // out of the hall (north)
    expect(portalState(p, { flags: {} })).toBe('open');
    expect(portalState({ ...p, debug: false }, { flags: {} })).toBe('hidden');   // the hidden-until-whole rule otherwise
  });
  test('the torches are lamp records (the 4-light pool), each pointing into its room', () => {
    expect(W.lamps.map((l) => l.id)).toEqual(['r1:t1', 'r1:t2', 'r1:t3', 'r1:t4', 'r4:t1', 'r4:t2']);
    for (const l of W.lamps) {
      const room = C.rooms.find((r) => r.id === C.ents[l.id].room), into = Math.cos(l.rot) * (room.centre.x - l.x) - Math.sin(l.rot) * (room.centre.z - l.z);
      expect(into).toBeGreaterThan(0);
      expect(l.y).toBe(0);
    }
  });
  test('W.dungeon is the compiled object; the waves wait for dungeon-mod (S-052)', () => {
    expect(Object.keys(C.ents)).toContain('r4:M1');
    expect(C.waves.r4[0]).toMatchObject({ wave: 1, species: 'slime', n: 1 });
    expect(C.waves.r4[0].points).toEqual([tile(3, 16), tile(11, 17)]);
  });
});

describe('the light profile', () => {
  test('W.palette: interior, far 120, fog 6-60 m in the dark tint, no sky, no sun, ambient 0.55 at a frozen noon', () => {
    const P = W.palette;
    expect(P).toBe(PALETTES.sandbox_dungeon);
    expect(P).toMatchObject({ interior: true, far: 120, skyHidden: true, sun: false, ambient: 0.55, tod: 0.5 });
    expect(P.fog.all).toEqual([6, 60, 0x1a1612, 1]);
    expect(P.dark).toEqual({ ambient: 0.22, fog: [2, 14, 0x1a1612, 1] });
    expect(P.colours).toEqual({ stone: 0x7d7468, trim: 0x4f4840, accent: 0xffd36b, dark: 0x1a1612 });
    // a room's own hemisphere: warm light over the stone's bounce, full at ambient 1 (sky.js scales it by ambientK)
    expect(P.hemi).toEqual({ sky: INTERIOR.hemi.sky, ground: 0x7d7468, full: INTERIOR.hemi.full });
    expect(R.tod).toBe(0.5);
  });
  test('fogOf reads the `all` row for every room; a palette without one is unchanged', () => {
    for (const r of W.regions) expect(fogOf(W.palette, r.id)).toBe(W.palette.fog.all);
    expect(fogOf(PALETTES.sandbox, 'sandbox')).toBe(PALETTES.sandbox.fog.sandbox);
    expect(fogOf(PALETTES.home, 'woods')).toBe(PALETTES.home.fog.woods);
  });
  test('dark rooms run at ambient 0.22 (R10), not the bible R6\'s 0.08', () => {
    expect(INTERIOR.dark.ambient).toBe(0.22);
    expect(dungeonPalette({ id: 'x' })).toMatchObject({ ambient: 0.55, tod: 0.5, sun: false });
  });
  test('the room camera tunables', () => {
    expect(TV.interior).toEqual({ boom: 1.9, boomMin: 1.4, boomMax: 2.8, pitch: -12, lockRange: 12, canopyCutaway: false });
  });
});

describe('dungeon rules', () => {
  test('R3: dizzy wakes Pip at the entrance with the entrance line', () => {
    expect(wakeSpot(W)).toEqual({ ...tile(6, 1), facing: 0, spawn: 'entry', toast: 'Pip woke up at the entrance.' });
    expect(text('ui.dizzy.entrance')).toBe('Pip woke up at the entrance.');
    expect(text('ui.dungeon.whoops')).toBe('Whoops! Pip climbed back out.');
  });
  test('a save in the dungeon stores the entrance (realmSave)', () => {
    expect(realmSave(R, W, 'entry', { x: 3, z: 4 })).toEqual({ realm: { id: 'sandbox_dungeon', spawn: 'entry' }, px: W.spawns.entry.x, pz: W.spawns.entry.z, facing: 0, own: false });
  });
});
