// Pip's Nook (S-056a; docs/roadmap/bible/atlas-home.md#pips-nook): the realm behind the Great Tree's root door, its stair to
// Under the Roots, its furniture and walkway, and the door's own rules and models. Run with `bun test`. The door's place on the
// island is tests/world.test.js; the in-page `dungeons` suite walks through it.
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'bun:test';
import * as THREE from 'three';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { NOOK_FURNITURE, INTERIOR_DATA } from '../js/realms/recipes/interior.js';
import { compile, solve, SOLID, WALL, FLOOR } from '../js/realms/dungeon-compile.js';
import { standable, walkableNear } from '../js/realms/place.js';
import { ROOT_DOOR } from '../js/content/portals.js';
import { FURNISHING_SPOTS, WALKWAY } from '../js/content/nook.js';
import { forcePortal, portalState, unforcePortal } from '../js/portals.js';
import { shapeDist } from '../js/world-collide.js';
import { freshState } from '../js/save.js';
import { has, t as text } from '../js/text/index.js';
import { dungeonPrint } from './lib/world-print.js';
import PRINT from './fixtures/realm-prints/nook.json';

// js/props-interior-home.js loads js/assets.js (js/core.js), which needs a window (as tests/interior-realm.test.js does it)
const NAMES = ['window', 'location'];
let before = [], K, H, P, D;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  K = await import('../js/props-interior.js');
  H = await import('../js/props-interior-home.js');
  P = await import('../js/props.js');
  D = await import('../js/dungeon-mod.js');
});
afterAll(() => {
  for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; }
});
afterEach(() => unforcePortal());

const W = generateRealm('nook'), R = REALMS.nook, C = W.dungeon, DATA = INTERIOR_DATA.nook;
const tile = (col, row) => ({ x: 2 * col + 9 - W.half, z: 2 * row + 9 - W.half });
const awake = () => { const S = freshState(); S.flags.wennaAwake = true; return S; };

describe('the realm', () => {
  test('hidden, a home interior, its clock running, four views on open floor', () => {
    expect(R).toMatchObject({ kind: 'interior', recipe: 'interior', data: 'nook', size: 48, parent: 'home', hidden: true, sub: 'Home sweet roots', palette: 'home_interior', music: 'nook', arrive: 'entry' });
    expect(R.debug).toBeUndefined();
    expect(R.tod).toBeUndefined();
    expect(R.views).toHaveLength(4);
    for (const v of R.views) expect([v, standable(W, v.x, v.z)]).toEqual([v, true]);
    expect([W.data.name, W.data.sub]).toEqual(["Pip's Nook", 'Home sweet roots']);
  });
  test('matches its frozen prints; everything in it is reachable', () => {
    expect(dungeonPrint(W)).toEqual(PRINT);
    expect(dungeonPrint(generateRealm('nook'))).toEqual(PRINT);
    expect(W.unreachable).toEqual([]);
  });
  test('two rooms sharing a wall, no enemies, its own room bed', () => {
    expect(C.rooms.map((r) => [r.id, r.name, r.box])).toEqual([['n1', "Pip's room", [0, 0, 9, 8]], ['n2', 'Keepsake Hollow', [8, 0, 7, 7]]]);
    expect(W.regions.map((r) => [r.max, r.enemies.length, r.ambient, r.card])).toEqual([[0, 0, 'nook_room', false], [0, 0, 'nook_room', false]]);
    expect(R.beds.nook_room.drone).toEqual([55, 0.02, 280]);
  });
  test('the entities on their tiles; the Lookout stair is a wall until S-102', () => {
    expect(Object.values(C.ents).map((e) => [e.id, e.col, e.row, e.kind])).toEqual([
      ['n1:w1', 3, 0, 'window'], ['n1:w2', 5, 0, 'window'], ['n1:D1', 8, 3, 'door'], ['n1:^1', 1, 6, 'stair'], ['n1:@1', 4, 6, 'entry'], ['n1:X1', 4, 7, 'exit']]);
    expect(C.ents['n1:D1'].when).toBe('flag:lanternGot');
    expect(has(C.ents['n1:D1'].say)).toBe(true);   // shut, it says what it waits for
    const u = W.tileAt(tile(7, 6).x, tile(7, 6).z);
    expect(C.tiles.cls[u]).toBe(WALL);
  });
  test('the arrivals: the entry looking in, up from the stair looking east, off the lift looking south', () => {
    expect(W.spawns).toEqual({ entry: { ...tile(4, 6), y: 0, facing: Math.PI, name: 'entrance' }, stair: { ...tile(2, 6), y: 0, facing: Math.PI / 2 }, lift: { ...tile(3, 5), y: 0, facing: 0 } });
    for (const s of Object.values(W.spawns)) expect(standable(W, s.x, s.z)).toBe(true);
  });
});

describe('the ways out', () => {
  const exit = () => W.portals.find((p) => p.id === 'nook:exit'), stair = () => W.portals.find((p) => p.id === 'nook:stair');
  test('the door leads back to the root door\'s apron', () => {
    expect(W.portals.map((p) => p.id).sort()).toEqual(['nook:exit', 'nook:stair']);
    expect(exit()).toMatchObject({ ...tile(4, 7), how: 'use', name: 'Starseed Isle', to: { realm: 'home', spawn: 'nook_door' }, door: true });
    expect(portalState(exit(), freshState())).toBe('open');
  });
  test('the stair: a use portal beside its well, no door, offered only once Under the Roots may be entered', () => {
    const p = stair();
    expect(p).toMatchObject({ ...tile(1, 6), how: 'use', verb: 'Enter', name: 'Under the Roots', to: { realm: 'under_roots', spawn: 'entry' }, needs: 'flag:wennaAwake', back: 'stair', ent: 'n1:^1' });
    expect(p.door).toBeUndefined();
    expect(portalState(p, freshState())).toBe('hidden');
    const sees = portalState(p, awake());   // (S-059 adds the realm; until then the lid stays on)
    expect(sees).toBe(REALMS.under_roots ? 'open' : 'hidden');
    forcePortal(p.id, { realm: 'nook', spawn: 'entry' });
    expect(portalState(p, freshState())).toBe('open');
  });
  test('its well is a hole Pip never stands in: solid to him, cut out of the floor, all its triangles and no other', () => {
    const { x, z } = tile(1, 6), t = W.tileAt(x, z);
    expect(C.tiles.cls[t]).toBe(SOLID);
    for (const [dx, dz] of [[0, 0], [0.9, 0.9], [-0.9, 0.9], [0.9, -0.9]]) expect(W.walkable(x + dx, z + dz)).toBe(false);
    expect(W.colliders.some((c) => c.kind === 'dsolid')).toBe(false);
    expect(W.holes).toEqual([{ x, z }]);
    // a 4 × 4 m patch of 1 m cells round the well's south-east corner: 8 of its 32 triangles are over it
    const n = 5, xs = [], idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) xs.push([x - 1 + i, z - 1 + j]);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    const pos = { getX: (v) => xs[v][0], getZ: (v) => xs[v][1] }, index = { count: idx.length, getX: (i) => idx[i] };
    const cut = D.cutFloor(index, pos, W.holes);
    expect(cut.count).toBe(idx.length - 8 * 3);
    for (let i = 0; i < cut.count; i += 3) {
      const mid = [0, 1, 2].map((k) => xs[cut.getX(i + k)]).reduce((m, p) => [m[0] + p[0] / 3, m[1] + p[1] / 3], [0, 0]);
      expect(Math.abs(mid[0] - x) < 1 && Math.abs(mid[1] - z) < 1).toBe(false);
    }
    expect(D.cutFloor(index, pos, [{ x: x + 40, z }])).toBeNull();
  });
  test('the compiler: a `^` with `to` is an exit only in a house, and the solver must reach its side', () => {
    expect(solve(compile(DATA)).errors).toEqual([]);
    expect(C.exits.map((e) => e.id)).toEqual(['n1:^1', 'n1:X1']);
    expect(C.warps).toEqual([]);
    const map = DATA.levels.L1.map.slice();
    map[5] = '##......#.....#'; map[6] = '#^#.@..u#######';   // the stair walled in
    const shut = { ...DATA, levels: { L1: { ...DATA.levels.L1, map } } };
    expect(() => compile(shut)).toThrow('belong to no room');
    const inRoom = { ...DATA, levels: { L1: { ...DATA.levels.L1, map: ['###w#w#########', '#.......#.....#', '#.......#.....#', '#.......D.....#', '#____...#.....#', '#____...#.....#', '#^__@..u#######', '####X####'] } } };
    expect(solve(compile(inRoom)).errors.join()).toContain('n1:^1 (1,6) unreachable');
    expect(() => compile({ ...DATA, kind: 'dungeon', furniture: [], levels: { L1: { ...DATA.levels.L1, map: DATA.levels.L1.map.map((r) => r.replace(/[uw]/g, '#')) } } })).toThrow('warp pair undefined is not on the map');
  });
});

describe('the root door\'s rule', () => {
  const p = { ...ROOT_DOOR, x: 0, z: -8, r: 1.2, how: 'use', locked: null };
  test('nothing before Wenna wakes; then it is offered though the realm stays hidden', () => {
    expect(portalState(p, freshState())).toBe('hidden');
    expect(R.hiddenTill).toBe('flag:wennaAwake');
    expect(portalState(p, awake())).toBe('open');
    expect(portalState({ ...p, needs: null }, freshState())).toBe('hidden');   // hidden is the realm's, not only the door's
    expect(portalState({ ...p, to: { realm: 'sandbox', spawn: 'centre' } }, awake())).toBe('hidden');   // and no other hidden realm opens with it
  });
});

describe('its furniture', () => {
  const by = (piece) => W.furniture.filter((f) => f.piece === piece), solids = W.colliders.filter((c) => c.kind === 'dprop');
  const n1 = { x0: -14, x1: 0, z0: -14, z1: -2 };
  test('the eight pieces of the step where atlas-home puts them, each looking into Pip\'s room', () => {
    const at = (piece, i = 0) => { const f = by(piece)[i]; return [+f.x.toFixed(2), +f.z.toFixed(2), +f.rot.toFixed(3)]; };
    expect([...new Set(W.furniture.map((f) => f.piece))].sort()).toEqual(Object.keys(NOOK_FURNITURE).sort());
    expect(by('nook_sconce')).toHaveLength(2);
    expect(at('nook_cabinet')).toEqual([-7, -14, 0]);                      // north wall (4,0)
    expect(at('nook_hook')).toEqual([0, -7, -1.571]);                      // east wall (8,4), its n1 face
    expect(at('nook_rail')).toEqual([0, -5, -1.571]);
    expect(at('nook_frame')).toEqual([-14, -9, 1.571]);                    // west wall (0,3)
    expect(at('nook_sconce')).toEqual([-14, -7, 1.571]);
    expect(at('nook_sconce', 1)[0]).toBe(0);                               // east wall (8,2)
    expect(W.tileAt(0.5, by('nook_sconce')[1].z)).toBe(W.tileAt(tile(8, 2).x, tile(8, 2).z));
    const tiles = (f) => { const [w, , d] = NOOK_FURNITURE[f.piece].size; return new Set([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => W.tileAt(f.x + a * (w / 2 - 0.05), f.z + b * (d / 2 - 0.05)))); };
    const T = (...a) => new Set(a.map(([c, r]) => W.tileAt(tile(c, r).x, tile(c, r).z)));
    expect(tiles(by('nook_bed')[0])).toEqual(T([1, 1], [1, 2]));
    expect(tiles(by('nook_desk')[0])).toEqual(T([6, 1], [7, 1]));
    expect(tiles(by('nook_hatstand')[0])).toEqual(T([7, 5]));
  });
  test('the sconces are lamps, their light falling into the room', () => {
    expect(W.lamps.map((l) => [l.x, Math.round(Math.cos(l.rot))])).toEqual([[-14, 1], [0, -1]]);
    for (const l of W.lamps) expect(l.light > 1 && l.halo > 1 && l.power > 0).toBe(true);
  });
  test('a sconce stops the camera and nothing else: a box over Pip\'s head round its bud', () => {
    const hung = W.colliders.filter((c) => c.kind === 'dhang');
    expect(hung.map((c) => c.id)).toEqual(by('nook_sconce').map((f) => f.id));
    hung.forEach((c, i) => {
      const f = by('nook_sconce')[i], bud = { x: f.x + Math.sin(f.rot) * 0.27, z: f.z + Math.cos(f.rot) * 0.27 }, mid = { x: f.x + Math.sin(f.rot) * 0.9, z: f.z + Math.cos(f.rot) * 0.9 };
      expect([c.body, c.over, shapeDist(c, bud.x, bud.z) < 0]).toEqual([false, true, true]);
      expect(c.y0).toBeGreaterThan(1.1);
      expect(standable(W, mid.x, mid.z)).toBe(true);
      const a = [bud.x - Math.cos(f.rot) * 1, bud.z + Math.sin(f.rot) * 1], b = [bud.x + Math.cos(f.rot) * 1, bud.z - Math.sin(f.rot) * 1];   // along the wall, past the bud
      expect(W.probeSegment(a[0], 1.7, a[1], b[0], 1.7, b[1], 0.22, { terrain: false, water: false, decks: false })).toBeLessThan(0.45);
    });
  });
  test('no solid piece in a wall or in another; Pip is never put down in one', () => {
    expect(solids).toHaveLength(4);   // the bed, the cabinet, the desk, the hat stand
    for (const c of solids) {
      expect([c.id, c.x - c.hx >= n1.x0 - 0.02 && c.x + c.hx <= n1.x1 + 0.02 && c.z - c.hz >= n1.z0 - 0.02 && c.z + c.hz <= n1.z1 + 0.02]).toEqual([c.id, true]);   // (all four stand square to the room)
      expect(standable(W, c.x, c.z)).toBe(false);
      expect(walkableNear(W, c.x, c.z)).not.toBeNull();
      for (const q of solids) if (q !== c) expect([c.id, q.id, Math.abs(c.x - q.x) >= c.hx + q.hx || Math.abs(c.z - q.z) >= c.hz + q.hz]).toEqual([c.id, q.id, true]);
    }
  });
  test('the bed answers Use with its line', () => {
    expect(W.interact.map((i) => [i.kind, i.say])).toEqual([['bed', 'home.nook.bed']]);
    expect(has('home.nook.bed')).toBe(true);
    expect(text('home.nook.bed')).toBe('Not sleepy. Too much to do.');
  });
  test('the walkway stays clear of every piece and every floor spot', () => {
    for (const [c, r] of WALKWAY) {
      const { x, z } = tile(c, r);
      expect([c, r, C.tiles.cls[W.tileAt(x, z)]]).toEqual([c, r, FLOOR]);
      expect([c, r, solids.filter((s) => shapeDist(s, x, z) < 0.5).map((s) => s.id)]).toEqual([c, r, []]);   // a body and a half round each tile's middle
      expect([c, r, FURNISHING_SPOTS.filter((s) => s.cls === 'F' && s.at[0] === c && s.at[1] === r).map((s) => s.id)]).toEqual([c, r, []]);
    }
    for (let z = tile(4, 6).z; z > tile(4, 1).z; z -= 0.25) expect([z, standable(W, -7, z)]).toEqual([z, true]);
    for (let x = -7; x < tile(9, 3).x; x += 0.25) expect([x, standable(W, x, -9)]).toEqual([x, true]);
  });
  test('the 24 furnishing spots: on floor, wall or ceiling as their class says, none on a fixed piece', () => {
    expect(FURNISHING_SPOTS.map((s) => s.id)).toEqual(Array.from({ length: 24 }, (_, i) => 'f' + String(i + 1).padStart(2, '0')));
    for (const s of FURNISHING_SPOTS) {
      const { x, z } = tile(...s.at), t = W.tileAt(x, z);
      expect([s.id, C.tiles.cls[t]]).toEqual([s.id, s.cls === 'W' ? WALL : FLOOR]);
      if (s.cls !== 'W') expect([s.id, C.rooms[C.tiles.room[t]].id]).toEqual([s.id, s.room]);
      if (s.cls === 'F') expect([s.id, solids.some((c) => shapeDist(c, x, z) < 0.3)]).toEqual([s.id, false]);
      if (s.cls === 'W') expect([s.id, DATA.furniture.filter((f) => f.wall && f.at.join() === s.at.join() && !(f.off && Math.abs(f.off[1]) > 0.5)).length]).toEqual([s.id, 0]);
    }
  });
});

describe('the models', () => {
  test('every Nook piece within its tris budget (≤ 600) and its stated size, a commented slot for each and for the root door', async () => {
    const rows = {}, src = await Bun.file(new URL('../assets/manifest.js', import.meta.url)).text();
    for (const [k, d] of Object.entries(H.HOME_PIECES)) {
      if (!k.startsWith('nook_')) continue;
      rows[k] = K.pieceTris(k);
      expect([k, rows[k] <= d.tris && d.tris <= 600]).toEqual([k, true]);
      if (!NOOK_FURNITURE[k]) continue;
      const lo = [9, 9, 9], hi = [-9, -9, -9];
      for (const m of Object.values(K.pieceParts(k, K.kitColours()))) for (const g of m.parts) {
        g.computeBoundingBox();
        for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], g.boundingBox.min.getComponent(i)); hi[i] = Math.max(hi[i], g.boundingBox.max.getComponent(i)); }
      }
      for (let i = 0; i < 3; i++) expect([k, i, hi[i] - lo[i] <= d.size[i] + 0.05]).toEqual([k, i, true]);
    }
    for (const k of [...Object.keys(NOOK_FURNITURE), 'root_door']) expect([k, new RegExp(`^ +// ${k}: \\{ src: `, 'm').test(src)]).toEqual([k, true]);
    console.log('[nook kit] tris per piece', rows);
  });
  test('the well fills the hole cut for it: no void at its rim from above or across it, and no light under its roots', () => {
    const at = (piece) => { const g = new THREE.Group(); for (const m of Object.values(K.pieceParts(piece, K.kitColours()))) for (const p of m.parts) g.add(new THREE.Mesh(p)); g.updateMatrixWorld(true); return g; };   // (front faces only, as drawn)
    const well = at('nook_stairwell'), shut = new THREE.Group().add(at('nook_stairwell'), at('nook_lid')), ray = new THREE.Raycaster(), E = 1;   // E: half the tile cutFloor takes out
    const hit = (g, from, to) => { const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a); ray.set(a, d.clone().normalize()); const h = ray.intersectObject(g, true)[0]; return h ? h.point : null; };
    const miss = [];
    for (let s = -0.95; s <= 0.96; s += 0.19) for (const d of [0.9, 0.94, 0.96, 0.98, 0.995]) for (const [side, x, z] of [['open side', s, d], ['back', s, -d], ['left', -d, s], ['right', d, s]]) {
      if (!hit(well, [x, 1.2, z], [x, 0, z])) miss.push(['well', side, +s.toFixed(2), d]);
      const h = hit(shut, [x, 1.2, z], [x, 0, z]);   // the lid on: nothing of the well shows but its roots
      if (!h || h.y < 0) miss.push(['lid on', side, +s.toFixed(2), d]);
    }
    // from over the back wall down to the open side: the edge under the floor there is closed, too
    for (let s = -0.8; s <= 0.81; s += 0.2) for (const y of [-0.01, -0.05, -0.1, -0.13]) if (!hit(well, [s, 1.3, -1], [s, y, E])) miss.push(['under the floor', +s.toFixed(1), y]);
    // along the floor from outside, a finger's width up: the roots lie on it
    for (let s = -0.8; s <= 0.81; s += 0.1) for (const [side, from, to] of [['back', [s, 0.012, -1.4], [s, 0.012, 0]], ['left', [-1.4, 0.012, s], [0, 0.012, s]], ['right', [1.4, 0.012, s], [0, 0.012, s]]]) {
      const h = hit(well, from, to);
      if (!h || Math.max(Math.abs(h.x), Math.abs(h.z)) < E - 0.1) miss.push(['under the root', side, +s.toFixed(1)]);
    }
    expect(miss).toEqual([]);
  });
  test('the root door: ≤ 500 tris, a 1.1 × 1.6 m leaf hinged at its side, an arch 2.6 m tall', () => {
    const m = P.rootDoorBuilt(), tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
    expect(tris(m.frame.geo) + tris(m.leaf.geo)).toBeLessThanOrEqual(500);
    m.frame.geo.computeBoundingBox(); m.leaf.geo.computeBoundingBox();
    const F = m.frame.geo.boundingBox, L = m.leaf.geo.boundingBox;
    expect(Math.abs(F.max.y - 2.6)).toBeLessThan(0.15);
    expect([L.min.x, L.max.x, L.max.y].map((v) => +v.toFixed(1))).toEqual([0, 1.1, 1.6]);
    expect(m.hinge[0]).toBeCloseTo(-0.55, 6);
  });
  test('the layout: the Nook\'s own walls, ceiling, windows, doorways and door; the well and its lid; ≤ 24 piece types', () => {
    const L = K.layoutDungeon(W), n = (p) => L.filter((q) => q.piece === p).length;
    expect([n('home_wall'), n('home_ceiling'), n('home_window'), n('arch'), n('rubble')]).toEqual([0, 0, 0, 0, 0]);
    expect([n('nook_wall'), n('nook_knothole'), n('nook_arch'), n('nook_exit'), n('door_leaf')]).toEqual([[...C.tiles.cls].filter((c, t) => c === WALL && C.tiles.lv[t] >= 0).length, 2, 2, 1, 1]);
    expect(L.filter((q) => q.id === 'n1:^1').map((q) => [q.piece, +q.rot.toFixed(3)])).toEqual([['nook_stairwell', 1.571], ['nook_lid', 1.571]]);   // open toward the room
    expect(new Set(L.map((q) => q.piece)).size).toBeLessThanOrEqual(24);
  });
});
