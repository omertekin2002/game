// Pinch's Lighthouse inside (S-075b; docs/roadmap/bible/atlas-home.md#lighthouse): the realm behind the lighthouse door, its two
// rooms and the stair between them, the bottle shelf's slots, the great lamp's rule and the pieces' budgets. Run with `bun test`.
// The door's place on the island is tests/world.test.js; the in-page `collect` suite walks through it.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { INTERIOR_DATA, LIGHTHOUSE_FURNITURE, STAIRS } from '../js/realms/recipes/interior.js';
import { compile, replay, solve, stairFoot, FLOOR, WALL } from '../js/realms/dungeon-compile.js';
import { standable } from '../js/realms/place.js';
import { HOME_PORTALS } from '../js/content/portals.js';
import { BOTTLES } from '../js/content/letters.js';
import { BOTTLE_SHELF, BOTTLE_SLOTS, lampLevel } from '../js/content/lighthouse.js';
import { shapeDist } from '../js/world-collide.js';
import { view as TV } from '../js/tune.js';
import { dir3, rightXZ } from '../js/util.js';
import { has, t as text } from '../js/text/index.js';
import { dungeonPrint } from './lib/world-print.js';
import PRINT from './fixtures/realm-prints/lighthouse.json';

// the prop modules load js/assets.js (js/core.js), which needs a window (as tests/nook.test.js does it)
const NAMES = ['window', 'location'];
let before = [], K, L, RigTP, vFovFor, chainBottleModel;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  K = await import('../js/props-interior.js');
  L = await import('../js/props-interior-lighthouse.js');
  ({ chainBottleModel } = await import('../js/props.js'));
  ({ RigTP } = await import('../js/view/rig-tp.js'));
  ({ vFovFor } = await import('../js/view/view.js'));
});
afterAll(() => { for (const [n, d] of before) if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; });

const R = REALMS.lighthouse, DATA = INTERIOR_DATA.lighthouse, W = generateRealm('lighthouse'), C = W.dungeon;
/** the centre of tile (c, r) of the whole grid (l2's own column + 9) */
const tile = (c, r) => ({ x: 2 * c - 15, z: 2 * r - 15 });
const at = (e) => [e.x, e.z], foot = (id) => { const t = stairFoot(C, C.ents[id]); return { x: (t % C.tiles.w) * 2 + 1 - W.half, z: Math.floor(t / C.tiles.w) * 2 + 1 - W.half }; };
const solids = W.colliders.filter((c) => c.kind === 'dprop');

describe('the realm', () => {
  test('its registry entry: an interior of home\'s, not hidden (its door waits for lanternGot), four views on its floor', () => {
    expect(R).toMatchObject({ kind: 'interior', recipe: 'interior', data: 'lighthouse', parent: 'home', hidden: false, arrive: 'entry', palette: 'home_interior', music: 'nook', size: 48 });
    expect([DATA.name, DATA.sub]).toEqual(['Pinch\'s Lighthouse', 'Mind the stairs']);
    expect(HOME_PORTALS[6]).toMatchObject({ id: 'home:lighthouse', verb: 'Enter', name: R.name, to: { realm: 'lighthouse', spawn: 'entry' }, needs: 'flag:lanternGot', back: 'lighthouse_door' });
    expect(R.views).toHaveLength(4);
    for (const v of R.views) expect([v.x, v.z, standable(W, v.x, v.z)]).toEqual([v.x, v.z, true]);
    expect(new Set(R.views.map((v) => C.rooms[W.roomAt(v.x, v.z)].id))).toEqual(new Set(['l1', 'l2']));
  });
  test('its prints are the frozen ones, nothing unreachable, nothing carved; it compiles and solves with no warning', () => {
    expect(dungeonPrint(W)).toEqual(PRINT);
    expect(W.unreachable).toEqual([]);
    expect(W.carved).toBe(0);
    const s = solve(compile(DATA));
    expect([s.errors, s.warnings, C.warnings]).toEqual([[], [], []]);
  });
  test('both rooms are the atlas\'s drawing, line for line; the Lookout\'s door is a wall until S-102', () => {
    const md = readFileSync(join(import.meta.dir, '../docs/roadmap/bible/atlas-home.md'), 'utf8');
    const rows = /```\nl1 Keeper's Room +l2 Lamp Room\n([^`]+)```/.exec(md)[1].trimEnd().split('\n');
    expect(DATA.levels.L1.map).toEqual(rows.map((r) => r.slice(0, 7)));
    expect(DATA.levels.L2.map).toEqual(rows.map((r) => r.slice(21)));
    expect(C.tiles.cls[W.tileAt(tile(9, 3).x, tile(9, 3).z)]).toBe(WALL);
    expect(C.rooms.map((r) => [r.id, r.name])).toEqual([['l1', 'Keeper\'s Room'], ['l2', 'Lamp Room']]);
    expect(Object.values(C.ents).map((e) => [e.id, e.kind])).toEqual([['l1:w1', 'window'], ['l1:^1', 'warp'], ['l1:@1', 'entry'], ['l1:X1', 'exit'], ['l2:O1', 'solid'], ['l2:^1', 'warp']]);
  });
  test('the way out leads to the lighthouse door on the sand', () => {
    expect(W.portals).toHaveLength(1);
    expect(W.portals[0]).toMatchObject({ id: 'lighthouse:exit', ...tile(3, 6), how: 'use', verb: 'Enter', name: 'Starseed Isle', to: { realm: 'home', spawn: 'lighthouse_door' }, door: true });
    expect(W.spawns).toEqual({ entry: { x: tile(3, 5).x, z: tile(3, 5).z - 1, y: 0, facing: Math.PI, name: 'entrance' } });   // (1 m past the `@`: entryIn)
  });
});

describe('the stair', () => {
  test('two rooms at different heights joined by nothing but a pair of ^, each climbed from the tile it opens to', () => {
    expect(C.warps).toEqual([{ id: 'l1:^1', pair: 'l2:^1' }, { id: 'l2:^1', pair: 'l1:^1' }]);
    expect([at(C.ents['l1:^1']), at(C.ents['l2:^1'])]).toEqual([Object.values(tile(4, 2)), Object.values(tile(11, 5))]);
    expect([foot('l1:^1'), foot('l2:^1')]).toEqual([tile(4, 3), tile(11, 4)]);   // south of the spiral; north of the well, looking at the shelf
    expect(W.ground(tile(11, 4).x, tile(11, 4).z) - W.ground(tile(4, 3).x, tile(4, 3).z)).toBeCloseTo(3.2, 5);
    for (const id of ['l1:^1', 'l2:^1']) expect([id, standable(W, foot(id).x, foot(id).z), standable(W, C.ents[id].x, C.ents[id].z)]).toEqual([id, true, false]);
    expect(W.holes).toEqual([tile(11, 5)]);   // only the well is cut out of the floor
  });
  /** where Pip's middle is across the picture (-1 to 1), standing at (x, y, z) and looking along yaw, once the third-person
   *  camera has settled: the game's own rig, on a screen of this aspect, over this shoulder (1 right, -1 left, 0 centre) */
  const across = (x, y, z, yaw, aspect, side) => {
    const rig = new RigTP(), D = Math.PI / 180, pitch = TV.interior.pitch * D, feet = new THREE.Vector3(x, y, z), v = vFovFor(90, aspect), tan = Math.tan((v * D) / 2);
    const cam = new THREE.PerspectiveCamera(v, aspect, 0.05, 100), back = dir3(yaw, pitch, new THREE.Vector3()).negate(), right = rightXZ(yaw);
    rig.aspect = aspect; rig.narrow = Math.tan((vFovFor(90, 16 / 9) * D) / 2) / tan;
    rig.setProfile(W); rig.snap(feet, side);
    for (let i = 0; i < 90; i++) cam.position.copy(rig.update(feet, back, right, 1 / 60, W, side, tan));
    cam.quaternion.setFromEuler(new THREE.Euler(pitch, yaw + Math.PI, 0, 'YXZ')); cam.updateMatrixWorld(true);
    return feet.setY(y + 0.5).project(cam).x;
  };
  test('stepping off at either end he is in the third-person picture, on a wide screen and on a phone, over either shoulder', () => {
    for (const id of ['l1:^1', 'l2:^1']) for (const aspect of [16 / 9, 390 / 844, 360 / 640]) for (const side of [1, -1, 0]) {
      const e = C.ents[id], f = foot(id), x = across(f.x, e.y, f.z, e.look ?? e.facing, aspect, side);
      expect([id, aspect, side, +x.toFixed(2), Math.abs(x) <= 0.6]).toEqual([id, aspect, side, +x.toFixed(2), true]);
    }
    const f = foot('l1:^1');   // (the look the lower stair needs: with the spiral right behind him he leaves the picture)
    expect(across(f.x, 0, f.z, C.ents['l1:^1'].facing, 390 / 844, 1)).toBeLessThan(-1);
  });
  /** the realm built from other data */
  const built = (data) => { const was = INTERIOR_DATA.lighthouse; INTERIOR_DATA.lighthouse = data; try { return generateRealm('lighthouse'); } finally { INTERIOR_DATA.lighthouse = was; } };
  const ents = (more) => ({ ...DATA, entities: { ...DATA.entities, ...more } });
  test('its foot: the floor on its facing side, else its own tile; a stair must have both a foot and a piece', () => {
    const e = C.ents['l1:^1'], w = C.ents['l2:^1'];
    expect([stairFoot(C, { ...e, facing: undefined }), stairFoot(C, { ...e, facing: Math.PI / 2 }), stairFoot(C, { ...w, facing: 0 })]).toEqual([e.t, e.t + 1, w.t]);   // (the last looks at a wall)
    expect(() => built(ents({ 'l2:^1': { ...DATA.entities['l2:^1'], facing: 0 } }))).toThrow('l2:^1 opens onto no floor');
    expect(() => built(ents({ 'l1:^1': { pair: 'l2:^1', facing: 0 } }))).toThrow('l1:^1 needs a facing and a piece');
  });
  test('to the dungeons\' rules it is a stair like any other: taken from its foot, out on the other\'s; with a `when` it is no hatch, only shut until that holds', () => {
    const e = C.ents['l1:^1'], w = C.ents['l2:^1'], up = [['warp', 'l1:^1'], ['goto', 'l2:O1'], ['warp', 'l2:^1']];
    expect([e.lands, w.lands]).toEqual([[stairFoot(C, e)], [stairFoot(C, w)]]);
    expect(replay(C, up)).toMatchObject({ bad: -1, trace: [{ pos: stairFoot(C, w) }, {}, { pos: stairFoot(C, e) }] });
    const shut = built(ents({ 'l1:^1': { ...DATA.entities['l1:^1'], when: 'flag:x' } })).dungeon;
    expect([shut.ents['l1:^1'].kind, shut.tiles.cls[shut.ents['l1:^1'].t], replay(shut, up, { flags: [] }).bad, replay(shut, up, { flags: ['x'] }).bad]).toEqual(['warp', FLOOR, 0, -1]);
  });
  test('the Lamp Room is reached by it alone: with the spiral walled in, its shelf is out of reach', () => {
    const E = DATA.entities, shut = built({ ...DATA, furniture: DATA.furniture.filter((f) => f.piece === 'lh_shelf'),
      levels: { ...DATA.levels, L1: { ...DATA.levels.L1, map: ['#######', '#..####', '#..#^##', '#..#.##', '#..####', '#..@..#', '###X###'] } },
      rooms: [DATA.rooms[0], { id: 'sh', name: 'Shut in', level: 'L1', box: [3, 1, 3, 4], ceil: 3 }, DATA.rooms[1]],
      entities: { 'l1:@1': E['l1:@1'], 'sh:^1': E['l1:^1'], 'l2:^1': { ...E['l2:^1'], pair: 'sh:^1' }, 'l2:O1': E['l2:O1'] } });
    expect(shut.unreachable.map((q) => q.name)).toEqual(BOTTLE_SLOTS.map(() => 'shelfbottle'));
  });
  test('its pieces: the spiral below, the well above, each opening the way Pip steps off', () => {
    const Y = K.layoutDungeon(W), of = (id) => Y.filter((q) => q.id === id).map((q) => [q.piece, +q.rot.toFixed(3)]);
    expect(of('l1:^1')).toEqual([['lh_stair', 0]]);
    expect(of('l2:^1')).toEqual([['lh_well', 3.142]]);
    for (const p of ['lh_stair', 'lh_well']) expect([p, !!STAIRS[p], STAIRS[p].half <= 1]).toEqual([p, true, true]);
  });
});

describe('the bottle shelf', () => {
  const shelf = W.furniture.find((f) => f.piece === 'lh_shelf'), uses = W.interact.filter((o) => o.kind === 'shelfbottle');
  test('twelve slots in two rows of six: Bottle n in row n <= 6 ? 0 : 1, column (n - 1) % 6, one for each bottle of the chain', () => {
    expect(BOTTLE_SLOTS.map((s) => s.n)).toEqual(BOTTLES.map((b) => b.n));
    for (const s of BOTTLE_SLOTS) {
      expect([s.n, s.y]).toEqual([s.n, BOTTLE_SHELF.rows[s.n <= 6 ? 0 : 1]]);
      expect([s.n, s.x]).toEqual([s.n, BOTTLE_SLOTS[(s.n - 1) % 6].x]);
    }
    expect(BOTTLE_SHELF.rows[0]).toBeGreaterThan(BOTTLE_SHELF.rows[1] + BOTTLE_SHELF.niche.h);   // the first six on top
    for (let i = 1; i < 6; i++) expect(BOTTLE_SLOTS[i].x - BOTTLE_SLOTS[i - 1].x).toBeCloseTo(BOTTLE_SHELF.pitch, 4);
    expect(BOTTLE_SHELF.pitch).toBeGreaterThan(BOTTLE_SHELF.niche.w);
    expect(BOTTLE_SLOTS[5].x + BOTTLE_SHELF.niche.w / 2).toBeLessThan(BOTTLE_SHELF.w / 2);
  });
  test('it hangs on the Lamp Room\'s north wall looking south, a Use record at each niche, left to right as Pip reads them', () => {
    expect([shelf.x, shelf.z, shelf.rot]).toEqual([tile(12, 0).x, -14, 0]);
    expect(uses.map((o) => o.n)).toEqual(BOTTLE_SLOTS.map((s) => s.n));
    uses.forEach((o, i) => {
      expect([o.n, +(o.x - shelf.x).toFixed(3), +(o.y - shelf.y).toFixed(3)]).toEqual([o.n, BOTTLE_SLOTS[i].x === 0 ? 0 : +BOTTLE_SLOTS[i].x.toFixed(3), BOTTLE_SLOTS[i].y]);
      expect(o.z).toBeCloseTo(-14 + BOTTLE_SHELF.d, 6);
      expect([o.n, standable(W, o.x, o.z + 1)]).toEqual([o.n, true]);   // Pip can stand before each
    });
  });
});

describe('the great lamp', () => {
  test('burns as it is seen from outside: with the night, and all day while it waits for Nell', () => {
    expect([lampLevel(0, false), lampLevel(0.25, false), lampLevel(1, false)]).toEqual([0, 0, 1]);
    expect(lampLevel(0.5, false)).toBeCloseTo(0.5, 6);
    expect([lampLevel(0, true), lampLevel(1, true)]).toEqual([1, 1]);
  });
  test('two lamps in the house: Pinch\'s lantern below, the great lamp in the middle of the room above, solid', () => {
    expect(W.lamps.map((l) => l.id)).toEqual([W.furniture.findIndex((f) => f.piece === 'lh_lantern')].map((i) => `furn:${i}`).concat('l2:O1'));
    const l = W.lamps[1];
    expect([l.x, l.z]).toEqual(Object.values(tile(12, 3)));
    expect([Math.round(Math.cos(l.rot)), -Math.round(Math.sin(l.rot))]).toEqual([0, -1]);   // its light falls on the shelf's side
    expect([l.haloOut, +(l.halo - L.GLASS.y).toFixed(3)]).toEqual([0, 0]);   // and its halo is round the glass
    expect(l.power).toBeGreaterThan(1);
    expect(W.walkable(l.x, l.z)).toBe(false);
    expect(W.colliders.some((c) => c.kind === 'dsolid' && c.x === l.x && c.z === l.z && c.body !== false)).toBe(true);
    expect(K.layoutDungeon(W).filter((q) => q.id === 'l2:O1').map((q) => q.piece)).toEqual(['lh_lamp']);
  });
});

describe('the furniture', () => {
  test('Pinch\'s hammock and the ship in its bottle answer Look with the step\'s own words', () => {
    const look = W.interact.filter((o) => o.kind === 'look');
    expect(look.map((o) => [text(o.name), text(o.say)])).toEqual([
      ['Hammock', 'A hammock with a crab-shaped dent in it. Pinch naps here between shifts.'],
      ['Ship in a bottle', 'A tiny ship in a bottle. The ship has a tiny crab on it. Of course it does.'],
    ]);
    for (const o of look) expect([o.name, has(o.name), C.rooms[W.roomAt(o.x, o.z)].id]).toEqual([o.name, true, 'l1']);
  });
  test('no piece stands in another; the way from the door to the window, to the stair and round the lamp is free', () => {
    const corner = (c) => W.furniture[+c.id.slice(5)]?.piece === 'lh_corner';
    for (const a of solids) for (const b of solids) {
      if (a === b || corner(a) || corner(b)) continue;
      expect([a.id, b.id, Math.hypot(a.x - b.x, a.z - b.z) > 0.6]).toEqual([a.id, b.id, true]);
      expect([a.id, b.id, shapeDist(a, b.x, b.z) > 0]).toEqual([a.id, b.id, true]);
    }
    for (let z = tile(3, 5).z; z >= tile(3, 1).z; z -= 0.25) expect([z, standable(W, -9, z)]).toEqual([z, true]);
    for (const [c, r] of [[4, 3], [3, 3], [5, 3], [11, 4], [10, 3], [12, 1], [11, 1], [13, 1], [14, 3], [12, 5]]) expect([c, r, C.tiles.cls[W.tileAt(tile(c, r).x, tile(c, r).z)], standable(W, tile(c, r).x, tile(c, r).z)]).toEqual([c, r, FLOOR, true]);
  });
  test('the corners are cut across: each chamfer\'s face runs from wall to wall, 2 m from the corner', () => {
    const cut = W.furniture.filter((f) => f.piece === 'lh_corner');
    expect(cut).toHaveLength(8);
    const mid = { l1: tile(3, 3), l2: tile(12, 3) };
    for (const f of cut) {
      const m = f.x < 0 ? mid.l1 : mid.l2, sx = Math.sign(m.x - f.x), sz = Math.sign(m.z - f.z);
      expect([Math.abs(m.x - f.x), Math.abs(m.z - f.z)]).toEqual([5, 5]);
      expect([Math.sign(Math.sin(f.rot)), Math.sign(Math.cos(f.rot))]).toEqual([sx, sz]);   // it looks at the middle of the room
      const c = solids.find((q) => q.id === f.id);
      expect(Math.abs(shapeDist(c, f.x + sx, f.z + sz))).toBeLessThan(0.05);   // (its face passes 1 m, 1 m out of the corner)
    }
  });
});

describe('the models', () => {
  test('each piece within its tris budget (≤ 600) and its stated size, the whole set with the glass and the bottle ≤ 4,500, the lamp 1.6 m tall, a commented slot for every one', async () => {
    const src = await Bun.file(new URL('../assets/manifest.js', import.meta.url)).text(), rows = {}, P = K.kitColours();
    for (const [k, d] of Object.entries(L.LIGHTHOUSE_PIECES)) {
      rows[k] = K.pieceTris(k);
      expect([k, rows[k] <= d.tris && d.tris <= 600, rows[k]]).toEqual([k, true, rows[k]]);
      const lo = [9, 9, 9], hi = [-9, -9, -9];
      for (const m of Object.values(K.pieceParts(k, P))) for (const g of m.parts) {
        g.computeBoundingBox();
        for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], g.boundingBox.min.getComponent(i)); hi[i] = Math.max(hi[i], g.boundingBox.max.getComponent(i)); }
      }
      for (let i = 0; i < 3; i++) expect([k, i, +(hi[i] - lo[i]).toFixed(2), hi[i] - lo[i] <= d.size[i] + 0.05]).toEqual([k, i, +(hi[i] - lo[i]).toFixed(2), true]);
      if (k === 'lh_lamp') expect([lo[1], hi[1]].map((v) => +v.toFixed(2) + 0)).toEqual([0, 1.6]);   // (the ART BRIEF's)
      if (LIGHTHOUSE_FURNITURE[k] || STAIRS[k] || k === 'lh_lamp') expect([k, new RegExp(`^ +// ${k}: \\{ src: `, 'm').test(src)]).toEqual([k, true]);
    }
    const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3, B = chainBottleModel(true);
    rows.glass = tris(L.lampGlass().geo);
    rows.bottle = tris(B.main.geo) + tris(B.lid.geo);   // (one model for all twelve)
    const sum = Object.values(rows).reduce((a, b) => a + b, 0);
    console.log('[lighthouse kit] tris per piece', rows, sum);
    expect(sum).toBeLessThanOrEqual(4500);
  });
  test('the crab-shaped dent is seen from above: every piece of it faces up out of the cloth', () => {
    const n = K.pieceParts('lh_hammock', K.kitColours()).prop.parts.at(-1).attributes.normal;
    expect(n.count).toBeGreaterThan(100);
    for (let i = 0; i < n.count; i++) expect(n.getY(i)).toBeGreaterThan(0.7);
  });
  test('the layout: the tower\'s own walls, porthole, arch and door in both rooms, each ceiling over its own floor; ≤ 24 piece types', () => {
    const Y = K.layoutDungeon(W), n = (p) => Y.filter((q) => q.piece === p);
    expect([n('home_wall').length, n('home_window').length, n('arch').length, n('door_leaf').length, n('crate').length]).toEqual([0, 0, 0, 0, 0]);
    expect([n('lh_wall').length, n('lh_porthole').length, n('lh_arch').length, n('lh_door').length]).toEqual([[...C.tiles.cls].filter((c, t) => c === WALL && C.tiles.lv[t] >= 0).length, 3, 1, 1]);   // (two of the portholes are furniture, beside the shelf)
    const top = n('home_ceiling');
    expect(top).toHaveLength(50);
    for (const q of top) expect([q.x, q.z, +q.y.toFixed(3)]).toEqual([q.x, q.z, q.x < 0 ? 0 : 3.2]);
    expect(new Set(Y.map((q) => q.piece)).size).toBeLessThanOrEqual(24);
  });
});
