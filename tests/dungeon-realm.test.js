// The dungeon recipe and the test dungeon (S-050, ENGINE F22; docs/roadmap/bible/dungeons.md#format, #rules): a compiled
// map becomes a realm Pip can walk in. Run with `bun test`. The in-page `dungeons` suite (js/debug/tests/dungeons.js)
// covers the camera, the light, the dizzy and pit rules in the running game.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { PALETTES, REALMS, RECIPES, generateRealm } from '../js/realms/index.js';
import { DungeonWorld, DUNGEON_DATA, INTERIOR, dungeonPalette, mapSize } from '../js/realms/recipes/dungeon.js';
import { DUNGEON_IDS } from '../js/content/registry.js';
import { compile, solve, GAP, SOLID, STEP, WALL, WALL_H, CELL_PIT } from '../js/realms/dungeon-compile.js';
import { fogOf } from '../js/realms/palettes.js';
import { realmSave, savedRealm, walkableNear } from '../js/realms/place.js';
import { portalState } from '../js/portals.js';
import { t as text } from '../js/text/index.js';
import { view as TV } from '../js/tune.js';
import { dungeonPrint } from './lib/world-print.js';
import PRINT from './fixtures/realm-prints/sandbox_dungeon.json';

const W = generateRealm('sandbox_dungeon'), R = REALMS.sandbox_dungeon, C = W.dungeon;
// js/combat.js, js/phys.js and js/dungeon-mod.js load js/core.js, which needs a window (as tests/creatures.test.js does it)
const NAMES = ['window', 'location'];
let before = [], wakeSpot, standOK, moveCircle, bandColour;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  ({ wakeSpot } = await import('../js/combat.js'));
  ({ standOK, moveCircle } = await import('../js/phys.js'));
  ({ bandColour } = await import('../js/dungeon-mod.js'));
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
  test('an exit past a pit, or on a level only a stair warp reaches, leaves the map as drawn: nothing carved, its floor reached', () => {
    const base = { ...DUNGEON_DATA.sandbox_dungeon, id: 'far_exit', entities: {}, chests: {}, spawns: {}, solution: null };
    const rooms = (...l) => l.map(([id, level, box]) => ({ id, name: id, level, box }));
    const pit = { ...base, levels: { L1: { at: [0, 0], base: 0, map: ['#######', '#..@..#', '#_____#', '#.....#', '###X###'] } }, rooms: rooms(['r1', 'L1', [0, 0, 7, 5]]) };
    const warp = { ...base, levels: { L1: { at: [0, 0], base: 0, map: ['#######', '#@..^.#', '#######'] }, L2: { at: [9, 0], base: 0, map: ['#######', '#^....#', '###X###'] } },
      rooms: rooms(['r1', 'L1', [0, 0, 7, 3]], ['r2', 'L2', [0, 0, 7, 3]]), entities: { 'r1:^1': { pair: 'r2:^1' }, 'r2:^1': { pair: 'r1:^1' } } };
    try {
      for (const data of [pit, warp]) {
        DUNGEON_DATA.far_exit = data;
        const c = compile(data);
        expect(solve(c).errors).toEqual([]);
        const L = new DungeonWorld({ ...R, id: 'far_exit', data: 'far_exit', size: c.size });
        L.generate();
        expect([L.carved, L.unreachable]).toEqual([0, []]);
        c.tiles.cls.forEach((cls, t) => {   // every tile's middle is still at its compiled height
          if (c.tiles.lv[t] >= 0 && cls !== WALL && cls !== GAP) expect(L.hAt((t % c.tiles.w) * 2 + 1 - L.half, Math.floor(t / c.tiles.w) * 2 + 1 - L.half)).toBeCloseTo(c.tiles.y[t], 5);
        });
        const X = L.portals[0], k = Math.floor(X.z + L.half - 1.5) * L.size + Math.floor(X.x + L.half);
        expect(L.reach[k]).toBe(1);   // the floor before the exit: Pip's last safe spot is kept there (js/player.js safety)
      }
    } finally { delete DUNGEON_DATA.far_exit; }
  });
  test('over a pit in a raised level a flyer keeps to that level\'s floor (rimY)', () => {
    const base = { ...DUNGEON_DATA.sandbox_dungeon, id: 'high_pit', entities: {}, chests: {}, spawns: {}, solution: null };
    const data = { ...base, levels: { L1: { at: [0, 0], base: 3, map: ['#######', '#..@..#', '#..__.#', '#.....#', '###X###'] } }, rooms: [{ id: 'r1', name: 'r1', level: 'L1', box: [0, 0, 7, 5] }] };
    DUNGEON_DATA.high_pit = data;
    try {
      const c = compile(data), L = new DungeonWorld({ ...R, id: 'high_pit', data: 'high_pit', size: c.size });
      L.generate();
      let n = 0;
      c.tiles.cls.forEach((cls, t) => {
        if (cls !== GAP) return;
        const x = (t % c.tiles.w) * 2 + 1 - L.half, z = Math.floor(t / c.tiles.w) * 2 + 1 - L.half;
        n++;
        expect([L.hazard(x, z), L.rimY(x, z)]).toEqual([true, 3]);
        expect(L.ground(x, z)).toBeLessThan(0);
      });
      expect(n).toBe(2);
    } finally { delete DUNGEON_DATA.high_pit; }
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
  test('the X has a camera-only stop over its outer half; each solid entity tile a low camera-only box', () => {
    const X = W.portals[0], stop = W.colliders.filter((c) => c.kind === 'dexit');
    expect(stop).toHaveLength(1);
    expect(stop[0]).toMatchObject({ x: X.x, z: X.z - 0.5, hx: 1, hz: 0.5, body: false });
    // a probe from inside the X straight out (north) stops before the room's edge (z −20)
    const o = {}, t = W.probeSegment({ x: X.x, y: 1.5, z: X.z + 1 }, { x: X.x, y: 1.5, z: X.z - 4 }, 0.22, o);
    expect(X.z + 1 - t * 5).toBeGreaterThan(-20);
    const solids = W.colliders.filter((c) => c.kind === 'dsolid');
    expect(solids.length).toBe(C.tiles.cls.filter((k, i) => C.tiles.lv[i] >= 0 && k === 4).length);
    const sw = C.ents['r1:s1'], box = solids.find((c) => c.x === sw.x && c.z === sw.z);
    expect(box).toMatchObject({ hx: 0.7, hz: 0.7, body: false });
    expect(box.camTop).toBeCloseTo(0.8, 6);
  });
  test('a ledge of 2+ digits is a drop or a hop for the player, never a walk up; a 1-digit step still walks', () => {
    // the floor tile south of the entrance raised to 9 (2.7 m) and the one east of it to 1 (0.3 m)
    const data = structuredClone(DUNGEON_DATA.sandbox_dungeon), m = data.levels.L1.map;
    m[2] = m[2].slice(0, 6) + '91' + m[2].slice(8);
    data.id = 'ledge_test';
    data.solution = null;
    DUNGEON_DATA.ledge_test = data;
    try {
      const L = new DungeonWorld({ ...R, id: 'ledge_test', data: 'ledge_test' });
      L.generate();
      const hi = tile(6, 2), step = tile(7, 2), lo = tile(6, 3);
      // the slope cell on the lower tile, next to the high one
      const sx = hi.x, sz = hi.z + 1.5, mid = L.hAt(sx, sz);
      expect(L.hAt(hi.x, hi.z)).toBeCloseTo(2.7, 6);
      expect(mid).toBeGreaterThan(0.35);
      expect(L.walkable(sx, sz)).toBe(true);   // the walk grid is unchanged
      expect(standOK(L, sx, sz, { slide: true, feetY: 0, grounded: true })).toBe(false);   // walking up from the floor
      expect(standOK(L, sx, sz, { slide: true, feetY: mid + 0.5, grounded: false })).toBe(true);   // a hop's end or a drop
      expect(standOK(L, sx, sz, { slide: true, feetY: 2.7, grounded: true })).toBe(true);    // stepping off the top
      expect(standOK(L, sx, sz, {})).toBe(true);   // enemies keep the walk grid (S-052 clamps them to rooms)
      // the 0.3 m step beside it is not a ledge
      expect(L.ledge(step.x, step.z + 1.5, 0)).toBe(false);
      expect(L.ledge(lo.x, lo.z, 0)).toBe(false);
    } finally {
      delete DUNGEON_DATA.ledge_test;
    }
  });
  test('Pip slides past whatever fills a tile, on every open side of every one in every dungeon and house', () => {
    const stuck = [], seen = {};
    for (const [id, Q] of Object.entries(REALMS)) {
      if (Q.recipe !== 'dungeon' && Q.recipe !== 'interior') continue;
      const L = generateRealm(id), T = L.dungeon.tiles, at = (t) => ({ x: (t % T.w) * 2 + 1 - L.half, z: Math.floor(t / T.w) * 2 + 1 - L.half });
      for (let t = 0; t < T.cls.length; t++) {
        if (T.lv[t] < 0 || T.cls[t] !== SOLID) continue;
        // (floor beside it, and on past its corner: no more than a step up or down)
        const c = at(t), floor = (u) => T.room[u] >= 0 && L.walkable(at(u).x, at(u).z) && Math.abs(T.y[u] - T.y[t]) <= 2 * STEP + 0.05;
        for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (const s of [1, -1]) {
          const ax = nz * s, az = nx * s, n = nx + nz * T.w, a = ax + az * T.w;   // out of the side, along it
          if (![t + n, t + n + a, t + a].every(floor)) continue;
          (seen[id] ||= new Set()).add(t);
          for (const deg of [20, 35, 50]) for (const off of [-0.8, 0, 0.8]) {
            const k = (deg * Math.PI) / 180, v = 4 / 60, e = { pos: { x: c.x + nx * 1.05 + ax * off, y: 0, z: c.z + nz * 1.05 + az * off } };
            let past = false;
            for (let i = 0; i < 96 && !past; i++) {
              e.pos.y = L.ground(e.pos.x, e.pos.z);
              moveCircle(L, e, (ax * Math.cos(k) - nx * Math.sin(k)) * v, (az * Math.cos(k) - nz * Math.sin(k)) * v, { r: 0.32, slide: true, grounded: true, step: 0.35, feetY: e.pos.y });
              past = (e.pos.x - c.x) * ax + (e.pos.z - c.z) * az > 1.02;
            }
            if (!past) stuck.push([id, Object.values(L.dungeon.ents).find((q) => q.t === t)?.id, nx, nz, s, deg, off].join(' '));
          }
        }
      }
    }
    expect(stuck).toEqual([]);
    const has = (id, ent) => seen[id].has(generateRealm(id).dungeon.ents[ent].t);
    expect([has('hollow_duskwick_2', 'r1:*1'), has('under_roots', 'r2:s1'), has('hollow_home_1', 'r1:r1')]).toEqual([true, true, true]);   // (the ones that held him)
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
    // only torches: a lantern (`l`) stays out of the pool until it is kindled (S-052)
    const data = structuredClone(DUNGEON_DATA.sandbox_dungeon), m = data.levels.L1.map;
    m[2] = m[2].slice(0, 2) + 'l' + m[2].slice(3);
    data.id = 'lantern_test'; data.solution = null;
    DUNGEON_DATA.lantern_test = data;
    try {
      const L = new DungeonWorld({ ...R, id: 'lantern_test', data: 'lantern_test' });
      L.generate();
      expect(L.dungeon.lamps.some((l) => L.dungeon.ents[l.id].glyph === 'l')).toBe(true);
      expect(L.lamps.map((l) => l.id)).toEqual(['r1:t1', 'r1:t2', 'r1:t3', 'r1:t4', 'r4:t1', 'r4:t2']);
    } finally {
      delete DUNGEON_DATA.lantern_test;
    }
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
  test('a save in the dungeon stores the entrance (realmSave); Continue takes the room camera\'s pitch, not the saved 0', () => {
    expect(realmSave(R, W, 'entry', { x: 3, z: 4 })).toEqual({ realm: { id: 'sandbox_dungeon', spawn: 'entry' }, px: W.spawns.entry.x, pz: W.spawns.entry.z, facing: 0, own: false });
    const S = { realm: { id: 'sandbox_dungeon', spawn: 'entry' }, px: -7, pz: -17, facing: 0, pitch: 0 };
    expect(savedRealm(S, REALMS, true)).toEqual({ id: 'sandbox_dungeon', spawn: 'entry', at: { x: -7, z: -17, facing: 0, pitch: null } });
    expect(savedRealm({ ...S, realm: { id: 'sandbox', spawn: 'centre' }, pitch: 0.1 }, REALMS, true).at.pitch).toBe(0.1);
  });
  test('DUNGEON_IDS knows the dungeon and its map size in tiles', () => {
    expect(DUNGEON_IDS.get('sandbox_dungeon')).toEqual({ cols: 15, rows: 20 });
    expect(mapSize({ levels: { A: { at: [0, 0], map: ['###'] }, B: { at: [4, 2], map: ['##', '##'] } } })).toEqual({ cols: 6, rows: 4 });
  });
  test('the floor bands: trim lifted toward stone a step per digit (the scratch colour is not the output)', () => {
    const P = W.palette;
    const c0 = bandColour(P, 0), c9 = bandColour(P, 2.7), pit = bandColour(P, -4);
    expect(c0.getHex()).not.toBe(c9.getHex());
    expect(c0.getHex()).not.toBe(P.colours.stone);
    expect(pit.getHex()).toBe(P.colours.dark);
  });
});
