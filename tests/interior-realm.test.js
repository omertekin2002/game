// The interior recipe, the test cottage, the house furniture kit and the house doors' portals (S-054;
// docs/roadmap/bible/atlas-home.md#interiors). Run with `bun test`. The in-page `dungeons` suite (js/debug/tests/dungeons.js)
// walks through the doors, looks round the room with both cameras and watches the clock and the windows.
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'bun:test';
import { PALETTES, REALMS, RECIPES, generateRealm } from '../js/realms/index.js';
import { InteriorWorld, INTERIOR_DATA, FURNITURE, HOME_CEIL } from '../js/realms/recipes/interior.js';
import { DungeonWorld, DUNGEON_DATA } from '../js/realms/recipes/dungeon.js';
import { compile, WALL, FLOOR } from '../js/realms/dungeon-compile.js';
import { DUNGEON_IDS } from '../js/content/registry.js';
import { realmSave, savedRealm, standable, walkableNear } from '../js/realms/place.js';
import { DOOR_PORTALS, doorPortal, doorSeen, fillDoorPortals, portalState, unforcePortal, forcePortal } from '../js/portals.js';
import { freshState } from '../js/save.js';
import { DOOR_LINES } from '../js/data.js';
import { shapeDist } from '../js/world-collide.js';
import { dungeonPrint } from './lib/world-print.js';
import { worldAll } from './lib/world-cache.js';
import PRINT from './fixtures/realm-prints/sandbox_cottage.json';

// js/props-interior-home.js loads js/assets.js (js/core.js), which needs a window (as tests/props-interior.test.js does it)
const NAMES = ['window', 'location'];
let before = [], K, H;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  K = await import('../js/props-interior.js');
  H = await import('../js/props-interior-home.js');
});
afterAll(() => {
  for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; }
});

const W = generateRealm('sandbox_cottage'), R = REALMS.sandbox_cottage, C = W.dungeon;
const tile = (col, row) => ({ x: 2 * col + 9 - W.half, z: 2 * row + 9 - W.half });

describe('the test cottage', () => {
  test('a hidden debug interior on the interior recipe, child of the sandbox, its clock running', () => {
    expect(R).toMatchObject({ kind: 'interior', recipe: 'interior', data: 'sandbox_cottage', parent: 'sandbox', hidden: true, debug: true, arrive: 'entry', palette: 'home_interior', music: 'nook' });
    expect(R.tod).toBeUndefined();
    expect(RECIPES.interior).toBe(InteriorWorld);
    expect(W).toBeInstanceOf(DungeonWorld);
    expect(DUNGEON_DATA.sandbox_cottage).toBeUndefined();
    expect(R.size).toBe(compile(INTERIOR_DATA.sandbox_cottage).size);
    expect(DUNGEON_IDS.get('sandbox_cottage')).toEqual({ cols: 7, rows: 6 });
    expect(R.views).toHaveLength(4);
    for (const v of R.views) expect(standable(W, v.x, v.z)).toBe(true);
  });
  test('matches its frozen prints; generation is deterministic, everything reachable', () => {
    expect(dungeonPrint(W)).toEqual(PRINT);
    expect(dungeonPrint(generateRealm('sandbox_cottage'))).toEqual(PRINT);
    expect(W.unreachable).toEqual([]);
    expect(W.carved).toBe(0);
  });
  test('one room, no enemies, no banner, the room bed', () => {
    expect(W.regions).toEqual([{ id: 'r1', name: 'The Test Cottage', sub: '', music: null, ambient: 'nook', enemies: [], max: 0, card: false }]);
    expect(C.waves).toEqual({});
    expect(W.data).toMatchObject({ name: 'A Test Cottage', sub: 'Please wipe your paws' });
  });
  test('Pip arrives at @ facing in; the way out is a door to the house front\'s apron, solid behind its leaf', () => {
    expect(W.spawns.entry).toMatchObject({ ...tile(3, 4), facing: Math.PI });
    expect(W.portals).toHaveLength(1);
    expect(W.portals[0]).toMatchObject({ id: 'sandbox_cottage:exit', ...tile(3, 5), how: 'use', name: 'Sandbox', to: { realm: 'sandbox', spawn: 'cottage' }, door: true, debug: true });
    expect(portalState(W.portals[0], freshState())).toBe('open');
    expect(W.colliders.find((c) => c.kind === 'dexit').body).toBe(true);
    const S = generateRealm('sandbox'), door = S.portals.find((p) => p.id === 'sandbox:cottage'), back = S.spawns[door.back];
    expect(portalState(door, freshState())).toBe('open');
    expect(W.portals[0].to.spawn).toBe(door.back);
    expect(Math.hypot(back.x - door.x, back.z - door.z)).toBeCloseTo(1.5, 9);
    expect(back.facing).toBe(door.facing);
  });
  test('palette home_interior: the atlas\'s colours, fog 6-60 m, far 120, no frozen hour', () => {
    const P = W.palette;
    expect(P).toBe(PALETTES.home_interior);
    expect(P).toMatchObject({ interior: true, far: 120, skyHidden: true, sun: false, music: 'nook' });
    expect(P.fog.all).toEqual([6, 60, 0x2a1e16, 1]);
    expect(P.hemi).toMatchObject({ sky: 0xfff2dc, ground: 0x6e4526, fill: 0xffe9c8 });
    expect(P.tod).toBeUndefined();
  });
  test('a save inside keeps Pip\'s own spot (an interior is no dungeon: no restart at the entrance)', () => {
    expect(realmSave(R, W, 'entry', { x: -10, z: -8 })).toEqual({ realm: { id: 'sandbox_cottage', spawn: 'entry' }, px: -10, pz: -8, own: true });
    const S = { realm: { id: 'sandbox_cottage', spawn: 'entry' }, px: -10, pz: -8, facing: 1, pitch: 0.1 };
    expect(savedRealm(S, REALMS, true)).toEqual({ id: 'sandbox_cottage', spawn: 'entry', at: { x: -10, z: -8, facing: 1, pitch: 0.1 } });
    expect(savedRealm(S, REALMS, false)).toBeNull();   // a debug realm: only a ?debug=1 load Continues in it
  });
});

describe('its furniture', () => {
  const by = (piece) => W.furniture.filter((f) => f.piece === piece);
  /** the corners of a piece's footprint (its size about its origin; a wall piece's back at its origin) */
  const corners = (f) => {
    const [w, , d] = FURNITURE[f.piece].size, z0 = f.piece === 'home_fireplace' ? 0 : -d / 2, cs = Math.cos(f.rot), sn = Math.sin(f.rot);
    return [[-w / 2, z0], [w / 2, z0], [-w / 2, z0 + d], [w / 2, z0 + d]].map(([x, z]) => [f.x + x * cs + z * sn, f.z - x * sn + z * cs]);
  };
  test('the seven pieces of the step, each with a drawn model of its size', () => {
    expect([...new Set(W.furniture.map((f) => f.piece))].sort()).toEqual(Object.keys(FURNITURE).sort());
    expect(Object.keys(FURNITURE)).toHaveLength(7);
    expect(FURNITURE.home_bed.size).toEqual([1.2, 1.0, 2.2]);
    expect(FURNITURE.home_table.size.filter((v, i) => i !== 1)).toEqual([1.2, 0.8]);
    expect(FURNITURE.home_shelf.size.slice(0, 2)).toEqual([2.0, 1.6]);
    expect(FURNITURE.home_fireplace.size.slice(0, 2)).toEqual([1.6, 1.4]);
  });
  test('nothing stands in a wall: every corner of every piece is inside the room', () => {
    for (const f of W.furniture) for (const [x, z] of corners(f)) {
      const inside = x > -14 - 0.02 && x < -4 + 0.02 && z > -14 - 0.02 && z < -6 + 0.02;
      expect([f.piece, +x.toFixed(2), +z.toFixed(2), inside]).toEqual([f.piece, +x.toFixed(2), +z.toFixed(2), true]);
    }
  });
  test('the bed on (1,1), the table on (4,2), the fireplace on the north wall tile (3,0) looking into the room', () => {
    expect(W.tileAt(by('home_bed')[0].x, by('home_bed')[0].z)).toBe(W.tileAt(tile(1, 1).x, tile(1, 1).z));
    expect(W.tileAt(by('home_table')[0].x, by('home_table')[0].z)).toBe(W.tileAt(tile(4, 2).x, tile(4, 2).z));
    expect(by('home_fireplace')[0]).toMatchObject({ x: -9, z: -14, rot: 0 });
    expect(W.lamps).toHaveLength(1);
    expect(W.lamps[0]).toMatchObject({ x: -9, z: -14 });
    expect([Math.cos(W.lamps[0].rot), -Math.sin(W.lamps[0].rot)].map((v) => +v.toFixed(6) + 0)).toEqual([0, 1]);   // its light falls into the room
  });
  test('each solid piece has a box Pip and the camera meet; the walk gate is the plain floor; no spot to put Pip down is in one; the rug is walked on', () => {
    const boxes = W.colliders.filter((c) => c.kind === 'dprop');
    expect(boxes).toHaveLength(W.furniture.length - 1);
    for (const c of boxes) {
      expect([c.id, c.body !== false, c.camTop === c.y1, W.clearAt(c.x, c.z), standable(W, c.x, c.z)]).toEqual([c.id, true, true, false, false]);
      const p = walkableNear(W, c.x, c.z);
      expect([c.id, W.walkable(p.x, p.z), shapeDist(c, p.x, p.z) >= 0.3]).toEqual([c.id, true, true]);
    }
    // his steps are gated by the compiled floor alone (js/phys.js: the boxes stop him and he slides along them)
    for (let x = -14.75; x < -3; x += 0.5) for (let z = -14.75; z < -3; z += 0.5) expect([x, z, W.walkable(x, z)]).toEqual([x, z, C.cells.walk[W.cellAt(x, z)] === 1]);
    // Pip against a corner of a piece (0.32 m) still stands on a clear spot: a save there Continues there
    for (const c of boxes) {
      const k = 0.32 * Math.SQRT1_2, lx = c.hx + k, lz = c.hz + k, cs = Math.cos(c.rot), sn = Math.sin(c.rot);
      expect([c.id, shapeDist(c, c.x + lx * cs + lz * sn, c.z - lx * sn + lz * cs) >= 0.3]).toEqual([c.id, true]);
    }
    expect(standable(W, by('home_rug')[0].x, by('home_rug')[0].z)).toBe(true);
  });
  test('no two solid pieces overlap', () => {
    const boxes = W.colliders.filter((c) => c.kind === 'dprop');
    const hit = (a, b) => {   // two boxes apart along one of their four axes
      for (const r of [a.rot, a.rot + Math.PI / 2, b.rot, b.rot + Math.PI / 2]) {
        const ax = Math.sin(r), az = Math.cos(r);
        const ext = (c) => Math.abs((Math.cos(c.rot) * ax - Math.sin(c.rot) * az) * c.hx) + Math.abs((Math.sin(c.rot) * ax + Math.cos(c.rot) * az) * c.hz);
        if (Math.abs((a.x - b.x) * ax + (a.z - b.z) * az) >= ext(a) + ext(b) - 1e-9) return false;
      }
      return true;
    };
    for (const a of boxes) for (const b of boxes) if (a !== b) expect([a.id, b.id, hit(a, b)]).toEqual([a.id, b.id, false]);
  });
  test('the walkway stays clear: column 3 from the entry to the hearth, and beside the way out', () => {
    for (let z = tile(3, 4).z; z > -13; z -= 0.25) expect([z, standable(W, -9, z)]).toEqual([z, true]);
    for (const c of [2, 3, 4]) expect(standable(W, tile(c, 4).x, tile(c, 4).z)).toBe(true);
  });
});

describe('the house kit (js/props-interior-home.js)', () => {
  test('every piece within its tris budget (≤ 600), its model inside its stated footprint, standing on the floor', () => {
    const rows = {}, P = K.kitColours();
    for (const [k, d] of Object.entries(H.HOME_PIECES)) {
      rows[k] = K.pieceTris(k);
      expect([k, rows[k] <= d.tris, d.tris <= 600]).toEqual([k, true, true]);
      if (!FURNITURE[k]) continue;
      const o = K.pieceParts(k, P), lo = [9, 9, 9], hi = [-9, -9, -9];
      for (const m of Object.values(o)) for (const g of m.parts) {
        g.computeBoundingBox();
        for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], g.boundingBox.min.getComponent(i)); hi[i] = Math.max(hi[i], g.boundingBox.max.getComponent(i)); }
      }
      expect([k, hi[0] - lo[0] <= d.size[0] + 0.03, hi[2] - lo[2] <= d.size[2] + 0.03, lo[1] >= -0.001 && lo[1] < 0.05]).toEqual([k, true, true, true]);
    }
    console.log('[home kit] tris per piece', rows);
  });
  test('a commented models slot waits for each piece\'s GLB', async () => {
    const src = await Bun.file(new URL('../assets/manifest.js', import.meta.url)).text();
    for (const k of Object.keys(FURNITURE)) expect([k, new RegExp(`^ +// ${k}: \\{ src: `, 'm').test(src)]).toEqual([k, true]);
  });
  test('the layout: plain walls, a ceiling over every floor tile, a window on each w facing in, a leaf in the way out, no rubble', () => {
    const L = K.layoutDungeon(W), n = (p) => L.filter((q) => q.piece === p).length, T = C.tiles;
    expect(n('home_wall')).toBe([...T.cls].filter((c, t) => c === WALL && T.lv[t] >= 0).length);
    expect(n('home_ceiling')).toBe([...T.cls].filter((c) => c === FLOOR).length);
    expect(C.rooms[0].ceil).toBe(HOME_CEIL);
    const win = L.filter((q) => q.piece === 'home_window');
    expect(win.map((q) => [q.id, q.x, q.z, q.rot])).toEqual([['r1:w1', -13, -14, 0], ['r1:w2', -5, -14, 0]]);
    expect(L.filter((q) => q.id === 'r1:X1').map((q) => q.piece)).toEqual(['arch', 'door_leaf']);
    expect(n('rubble') + n('cracked_floor') + n('wall') + n('wall_corner')).toBe(0);
    expect(new Set(L.map((q) => q.piece)).size).toBeLessThanOrEqual(24);
  });
  test('window colours: the atlas\'s day and night gradients', () => {
    expect(K.WINDOW_SKY).toEqual({ day: ['#bfe4f7', '#e8f6d8'], night: ['#1c2a63', '#3d4c8f'] });
    expect(K.FIRE_GLOW).toEqual([0.6, 0.9]);
  });
});

describe('house doors (js/portals.js DOOR_PORTALS)', () => {
  const home = worldAll(7151);
  afterEach(() => { unforcePortal(); fillDoorPortals(null); });
  test('each of home\'s five house doors knows its DOOR_LINES index; the shop\'s door has none', () => {
    const doors = home.interact.filter((i) => i.kind === 'door');
    expect(doors.map((d) => d.n)).toEqual([0, 1, 2, 3, 4, undefined]);
    for (const d of doors.slice(0, 5)) expect(d.lines).toEqual([DOOR_LINES[d.n]]);
  });
  test('filled from the world\'s records that name a door; another world\'s doors replace them', () => {
    fillDoorPortals(home);
    expect(Object.entries(DOOR_PORTALS).map(([n, p]) => [n, p.id])).toEqual([0, 1, 2, 3, 4].map((n) => [String(n), `home:cottage${n + 1}`]));
    for (const [n, p] of Object.entries(DOOR_PORTALS)) {
      const d = home.interact.find((i) => i.kind === 'door' && i.n === +n);
      expect([p.x, p.z]).toEqual([d.x, d.z]);
    }
    fillDoorPortals(generateRealm('sandbox'));   // (its house front is a door, but no house door of home's)
    expect(DOOR_PORTALS).toEqual({});
  });
  test('no home door has an open portal today, whatever Pip has done; one with its realm built and its need met has', () => {
    const S = freshState(), doors = home.interact.filter((i) => i.kind === 'door');
    fillDoorPortals(home);
    Object.assign(S.flags, { 'met:dormy': true, 'met:nell': true, 'met:hazel': true, 'met:mochi': true, 'met:primrose': true });
    expect(doors.map((d) => doorPortal(d, S))).toEqual(doors.map(() => null));
    forcePortal('home:cottage1', { realm: 'sandbox_cottage', spawn: 'entry' });
    expect(doors.map((d) => doorPortal(d, S)?.id ?? null)).toEqual(['home:cottage1', null, null, null, null, null]);
    expect(doorSeen(0)).toBe('seen:door:0');
  });
});
