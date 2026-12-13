// The interior prop kit (S-051, js/props-interior.js; docs/roadmap/bible/dungeons.md#kit): every piece builds within
// its tris budget, and layoutDungeon places the kit in the test dungeon (walls, arches and leaves, the entity props,
// wall torches, the dressing). Run with `bun test`. The in-page `dungeons` suite measures the draw calls, triangles
// and programs in the running game.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { generateRealm } from '../js/realms/index.js';
import { wallMount } from '../js/realms/recipes/dungeon.js';
import { WALL, DOOR, TILE } from '../js/realms/dungeon-compile.js';

// js/props-interior.js loads js/assets.js (js/core.js), which needs a window (as tests/dungeon-realm.test.js does it)
const NAMES = ['window', 'location'];
let before = [], K;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  K = await import('../js/props-interior.js');
});
afterAll(() => {
  for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; }
});

const W = generateRealm('sandbox_dungeon'), C = W.dungeon, T = C.tiles;
const centre = (t) => [(t % T.w) * TILE + 1 - W.half, Math.floor(t / T.w) * TILE + 1 - W.half];

describe('the pieces', () => {
  test('every piece of the bible\'s table, each with a builder, a size and a tris budget', () => {
    expect(Object.keys(K.PIECES).sort()).toEqual(['arch', 'barrel', 'block', 'brazier', 'chest_big', 'chest_small', 'cracked_floor', 'crate',
      'door_boss', 'door_glowbud', 'door_leaf', 'door_locked', 'key_big', 'key_small', 'lantern_wall', 'lever', 'pedestal_root', 'pillar',
      'plate', 'rubble', 'sign', 'stair_warp', 'stairs', 'switch', 'torch', 'wall', 'wall_corner']);
    for (const [k, d] of Object.entries(K.PIECES)) expect([k, d.size.length, d.tris > 0]).toEqual([k, 3, true]);
  });
  test('each code model stays within 1.5 × its tris budget (variants too); the walls and the doorways are low-poly', () => {
    const over = [], rows = {};
    for (const k of [...Object.keys(K.PIECES), 'chest_small:map', 'chest_small:chime', 'plate:hold']) {
      const n = K.pieceTris(k), budget = K.PIECES[k.split(':')[0]].tris;
      rows[k] = n;
      if (!(n > 0 && n <= budget * 1.5)) over.push(`${k}: ${n} tris > 1.5 × ${budget}`);
    }
    console.log('[kit] tris per piece', rows);
    expect(over).toEqual([]);
    expect(rows.wall).toBeLessThanOrEqual(18);
  });
  test('the stone pieces draw with the wall material (textured, world-space UVs); the torch has its flame card', () => {
    const P = K.kitColours();
    const wall = K.wallParts(P);
    expect(wall.wall.parts.length).toBeGreaterThan(0);
    expect(wall.prop.empty).toBe(true);
    // box-projected UVs: one repeat per 2 m, so a 2 m side spans exactly 0 → 1 on its face
    const uv = wall.wall.parts[0].attributes.uv;
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < uv.count; i++) { lo = Math.min(lo, uv.getX(i)); hi = Math.max(hi, uv.getX(i)); }
    expect(hi - lo).toBeCloseTo(1, 5);
    const torch = K.torchParts(P);
    expect(torch.flame.parts.length).toBe(2);
    expect(torch.prop.empty).toBe(false);
    for (const k of ['arch', 'pillar', 'stairs', 'block', 'plate', 'wall_corner']) expect([k, K.pieceParts(k, P).wall.empty]).toEqual([k, false]);
  });
  test('the palette tints the pieces: another stone colour, other wall colours', () => {
    const a = K.kitColours({ stone: 0x7d7468, trim: 0x4f4840, accent: 0xffd36b }), b = K.kitColours({ stone: 0x5a7d68, trim: 0x2f4840, accent: 0x9fdcff });
    expect(a.body).not.toBe(b.body);
    expect(a.cap).not.toBe(b.cap);
    expect(a.key).not.toBe(b.key);
  });
});

describe('layoutDungeon (sandbox_dungeon)', () => {
  const L = () => K.layoutDungeon(W);
  test('deterministic', () => {
    expect(JSON.stringify(L())).toBe(JSON.stringify(K.layoutDungeon(generateRealm('sandbox_dungeon'))));
  });
  test('a wall or a corner post on every wall tile, at the foot of the wall', () => {
    const walls = L().filter((p) => p.piece === 'wall' || p.piece === 'wall_corner');
    const tiles = [];
    for (let t = 0; t < T.cls.length; t++) if (T.lv[t] >= 0 && T.cls[t] === WALL) tiles.push(t);
    expect(walls.length).toBe(tiles.length);
    for (const p of walls) {
      const t = W.tileAt(p.x, p.z);
      expect(T.cls[t]).toBe(WALL);
      expect(p.y).toBeCloseTo(T.y[t] - 0 * 1, 5);   // a flat dungeon: every wall stands on the floor (y 0)
    }
    expect(walls.some((p) => p.piece === 'wall_corner')).toBe(true);
  });
  test('an arch on every door tile (X, D, L, B), with its leaf on D, L and B, facing its own room', () => {
    const lay = L(), doors = Object.values(C.ents).filter((e) => T.cls[e.t] === DOOR);
    expect(doors.map((e) => e.glyph).sort().join('')).toBe('BDDLX');
    for (const e of doors) {
      const here = lay.filter((p) => p.id === e.id).map((p) => p.piece);
      const leaf = { X: [], D: ['door_leaf'], L: ['door_locked'], B: ['door_boss'] }[e.glyph];
      expect([e.id, ...here]).toEqual([e.id, 'arch', ...leaf]);
      const p = lay.find((q) => q.id === e.id), room = C.rooms.find((r) => r.id === e.room);
      const face = Math.sin(p.rot) * (room.centre.x - e.x) + Math.cos(p.rot) * (room.centre.z - e.z);
      expect([e.id, face > 0]).toEqual([e.id, true]);
    }
  });
  test('every entity prop on its tile: chests, the key on its root pedestal, plates, the block, the switch, the lever', () => {
    const lay = L(), at = (id) => lay.filter((p) => p.id === id).map((p) => p.piece);
    expect(at('r1:s1')).toEqual(['switch']);
    expect(at('r1:k1')).toEqual(['pedestal_root', 'key_small']);
    expect(lay.find((p) => p.piece === 'key_small').y).toBeCloseTo(1.05, 5);
    expect(at('r1:p1')).toEqual(['plate']);
    expect(at('r2:P1')).toEqual(['plate:hold']);
    expect(at('r2:b1')).toEqual(['block']);
    expect(at('r2:r1')).toEqual(['lever']);
    expect(at('r2:c1')).toEqual(['chest_small']);
    expect(at('r3:&1')).toEqual(['chest_small:map']);
    expect(at('r3:%1')).toEqual(['chest_small:chime']);
    expect(at('r3:K1')).toEqual(['chest_big']);
    for (const id of ['@1', 'M1', 'e1']) expect(at('r1:' + id).concat(at('r4:' + id))).toEqual([]);   // markers draw nothing
    for (const p of lay.filter((q) => q.id && !/^(arch|door_|torch|lantern)/.test(q.piece))) {
      const e = C.ents[p.id];
      expect([p.id, p.x, p.z]).toEqual([p.id, e.x, e.z]);
    }
  });
  test('torches hang on the face of a wall beside their tile, facing into the room; the lamp records sit there too', () => {
    const lay = L(), torches = lay.filter((p) => p.piece === 'torch');
    expect(torches.map((p) => p.id).sort()).toEqual(['r1:t1', 'r1:t2', 'r1:t3', 'r1:t4', 'r4:t1', 'r4:t2']);
    for (const p of torches) {
      const e = C.ents[p.id], dx = Math.sin(p.rot), dz = Math.cos(p.rot);
      expect(Math.hypot(p.x - e.x, p.z - e.z)).toBeCloseTo(1, 5);              // 1 m from the tile's centre: the wall face
      expect(T.cls[W.tileAt(p.x - dx * 0.5, p.z - dz * 0.5)]).toBe(WALL);    // behind it, the wall
      expect(W.walkable(p.x + dx * 0.5, p.z + dz * 0.5)).toBe(true);          // in front, the room
      const lamp = W.lamps.find((l) => l.id === p.id);
      expect([lamp.x, lamp.z]).toEqual([p.x, p.z]);
      expect(Math.cos(lamp.rot)).toBeCloseTo(dx, 5);
      expect(-Math.sin(lamp.rot)).toBeCloseTo(dz, 5);
    }
  });
  test('wallMount: the wall face that looks most toward the room; a tile with no wall beside it faces the room\'s centre', () => {
    const t1 = C.ents['r1:t1'];   // the hall's north-west corner: walls north and west, the hall lies east
    expect(wallMount(C, t1)).toEqual({ x: t1.x - 1, z: t1.z, dx: 1, dz: 0 });
    const s1 = C.ents['r1:s1'], m = wallMount(C, s1), room = C.rooms.find((r) => r.id === 'r1');
    expect([m.x, m.z]).toEqual([s1.x, s1.z]);
    expect(m.dx * (room.centre.x - s1.x) + m.dz * (room.centre.z - s1.z)).toBeGreaterThan(0);
  });
  test('the dressing: rubble only in room corners and cracked floor only on plain floor, never on or beside an entity or a door', () => {
    const lay = L(), dress = lay.filter((p) => p.dress), ents = new Set(Object.values(C.ents).map((e) => e.t));
    expect(dress.length).toBeGreaterThan(0);
    expect(new Set(dress.map((p) => p.piece))).toEqual(new Set(['rubble', 'cracked_floor']));
    for (const p of dress) {
      const t = W.tileAt(p.x, p.z), [x, z] = centre(t);
      expect(ents.has(t)).toBe(false);
      for (const u of [t - T.w, t + T.w, t - 1, t + 1]) expect([p.piece, T.cls[u] === DOOR || ents.has(u)]).toEqual([p.piece, false]);
      if (p.piece === 'rubble') {
        const walls = [t - T.w, t + T.w, t - 1, t + 1].filter((u) => T.cls[u] === WALL).length;
        expect(walls).toBeGreaterThanOrEqual(2);
        expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThan(0.5);   // pushed into the corner
      }
    }
  });
});
