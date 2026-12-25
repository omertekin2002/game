// The realm registry and the sandbox realm (S-018, docs/roadmap/bible/systems.md#realm-registry). Run with `bun test`.
// One home generation (the shared cache's generateWorld(7151)) plus generateRealm('home'), and the 96 m sandbox.
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { PALETTES, REALMS, RECIPES, RealmWorld, generateRealm } from '../js/realms/index.js';
import { REGIONS } from '../js/data.js';
import { SANDBOX, SandboxWorld, GAP } from '../js/realms/recipes/sandbox.js';
import { World } from '../js/world.js';
import { perfLocations } from '../js/perf/locations.js';
import { angDiff, TAU } from '../js/util.js';
import { fnv, placementPrint, realmPrint } from './lib/world-print.js';
import { worldAll } from './lib/world-cache.js';
import { HOME_BENCHES } from '../js/content/benches.js';
import { HOLLOW_DOORS, HOME_PORTALS, JETTY_PORTAL, ROOT_DOOR } from '../js/content/portals.js';
import PRINTS from './fixtures/world-prints.json';
import SANDBOX_PRINT from './fixtures/realm-prints/sandbox.json';
import GATES_PRINT from './fixtures/realm-prints/sandbox_gates.json';

const SLOW = 30_000;

describe('registry', () => {
  test('every realm entry is well formed and its recipe is registered', () => {
    for (const [id, R] of Object.entries(REALMS)) {
      expect(R.id).toBe(id);
      expect(typeof R.name).toBe('string');
      expect(Number.isInteger(R.size) && Number.isInteger(R.seed)).toBe(true);
      expect(R.views).toHaveLength(4);
      for (const v of R.views) for (const k of ['x', 'z', 'yaw', 'pitch']) expect(Number.isFinite(v[k])).toBe(true);
      if (R.recipe !== 'home') expect(RECIPES[R.recipe].prototype).toBeInstanceOf(RealmWorld);
      if (R.parent !== null) expect(REALMS[R.parent]).toBeDefined();
    }
    expect(REALMS.home).toMatchObject({ kind: 'overworld', size: 360, seed: 7151, recipe: 'home', hidden: false, arrive: 'tree' });
    expect(REALMS.sandbox).toMatchObject({ kind: 'overworld', size: 96, seed: 9001, recipe: 'sandbox', hidden: true, debug: true, parent: 'home', arrive: 'jetty' });
    expect(RECIPES.sandbox).toBe(SandboxWorld);
    expect(RealmWorld.prototype).toBeInstanceOf(World);
  });

  test('an unknown id throws', () => {
    expect(() => generateRealm('nowhere')).toThrow('unknown realm nowhere');
    expect(() => generateRealm('toString')).toThrow('unknown realm toString');   // not an Object.prototype key either
  });

  test('the modules local dev\'s world worker loads import each other in no cycle (js/world-worker.js would wait for ever)', () => {
    const root = resolve(import.meta.dir, '..'), RX = /^\s*(?:(?:import|export)\b[^;'"]*?\bfrom|import)\s*['"](\.[^'"]+)['"]/gm, done = new Set(), cycles = [];
    const walk = (f, path) => {
      if (path.includes(f)) { cycles.push([...path.slice(path.indexOf(f)), f].map((p) => relative(root, p)).join(' > ')); return; }
      if (done.has(f)) return;
      for (const m of readFileSync(f, 'utf8').matchAll(RX)) { const g = resolve(dirname(f), m[1]); if (existsSync(g)) walk(g, [...path, f]); }
      done.add(f);
    };
    for (const f of ['js/realms/index.js', 'js/world-post.js']) walk(resolve(root, f), []);
    expect(done.size).toBeGreaterThan(20);
    expect(cycles).toEqual([]);
  });
});

describe('home', () => {
  test('generateRealm("home") is generateWorld(7151), byte for byte, with the realm fields added', () => {
    const W = generateRealm('home');
    const plain = worldAll(7151);
    expect(placementPrint(W)).toEqual(placementPrint(plain));
    expect(placementPrint(W)).toEqual(PRINTS['7151']);
    expect(fnv(W.H)).toBe(fnv(plain.H));
    expect(fnv(W.reg)).toBe(fnv(plain.reg));
    expect(W.realm).toBe('home');
    // the Tree first, then the portals' back spawns (S-026 placePortals, S-056a placeRootDoor, S-073 placeHollowDoors, S-068b placeJetty), as the passes run, and the benches' (S-082a dressKit);
    // W.portals is the passes' records
    expect(Object.keys(W.spawns)).toEqual(['tree', ...HOME_PORTALS.map((r) => r.back), ROOT_DOOR.back, ...HOLLOW_DOORS.map((r) => r.back), JETTY_PORTAL.back, ...HOME_BENCHES.map((b) => 'bench_' + b.id.slice(1))]);
    expect(W.waystones).toEqual(plain.waystones);
    expect(REALMS.home.benches).toEqual(Object.fromEntries(W.waystones.map((b) => [b.id, b.name])));
    expect(W.spawns.tree).toEqual({ x: W.spawn.x, z: W.spawn.z, facing: Math.PI });
    expect(W.portals.map((p) => p.id)).toEqual([...HOME_PORTALS.map((r) => r.id), ROOT_DOOR.id, JETTY_PORTAL.id, ...HOLLOW_DOORS.map((r) => r.portal)]);
    expect(W.portals).toEqual([...plain.portalAnchors, plain.rootDoor.portal, plain.jetty.portal, ...plain.hollowDoors.map((d) => d.portal)]);
    expect(W.spawns[REALMS.home.arrive]).toBeDefined();
    // S-027: the shipped palette and data.js REGIONS itself (W.reg holds its indices)
    expect(W.palette).toBe(PALETTES.home);
    expect(W.regions).toBe(REGIONS);
  }, SLOW);

  test('home.views are the four WP7 perf views (village, woods, shores, hilltop), looking back along yaw π', () => {
    const want = perfLocations(worldAll(7151)).filter((l) => ['village', 'woods', 'shores', 'hilltop'].includes(l.name));
    expect(REALMS.home.views).toEqual(want.map((l) => ({ x: l.x, z: l.z, yaw: Math.PI, pitch: 0 })));
  }, SLOW);
});

describe('sandbox', () => {
  const W = generateRealm('sandbox');
  console.log(`[realms] sandbox generated in ${W.genMs.toFixed(1)} ms`, W.genT);

  test('is a RealmWorld with the registry fields', () => {
    expect(W).toBeInstanceOf(SandboxWorld);
    expect(W.realm).toBe('sandbox');
    expect(W.R).toBe(REALMS.sandbox);
    expect(W.size).toBe(96);
    expect(W.n).toBe(97);
    expect(W.seed).toBe(9001);
    expect(W.portals.map((p) => [p.id, p.how, p.x, p.z, p.to, p.needs, p.back])).toEqual([
      ['sandbox:home', 'walk', 0, 8, { realm: 'home', spawn: 'tree' }, null, 'centre'],
      ['sandbox:cottage', 'use', 10, 0, { realm: 'sandbox_cottage', spawn: 'entry' }, null, 'cottage'],   // S-054
      ['sandbox:hollow', 'use', 22.5, 11.5, { realm: 'sandbox_dungeon', spawn: 'entry' }, null, 'centre'],   // S-082b: the kit's Hollow door
      ['sandbox:jetty', 'sail', 0, 33.5, null, null, 'jetty'],   // S-081
    ]);
    expect(W.arenas).toEqual({});
    expect(W.chests).toEqual([]);
    expect(W.landmarks).toEqual([]);
    expect([W.spawn, W.spawns[REALMS.sandbox.arrive]]).toEqual([W.spawns.centre, { x: 0, y: W.ground(0, 29), z: 29, facing: Math.PI, name: 'jetty' }]);   // (the frozen print holds the first)
  });

  test('S-027: its own palette and its one-region table, region 0 everywhere', () => {
    expect(W.palette).toBe(PALETTES.sandbox);
    expect(W.regions).toEqual([{ id: 'sandbox', name: 'Sandbox', sub: 'Debug only', music: 'sandbox', ambient: 'fluff', enemies: [], max: 0 }]);
    expect(typeof W.fillRegions).toBe('function');
    expect(W.reg.every((r) => r === 0)).toBe(true);
    expect(W.regions[W.regionAt(10, -12)].id).toBe('sandbox');
  });

  test('matches its frozen prints (tests/fixtures/realm-prints/sandbox.json)', () => {
    expect(realmPrint(W)).toEqual(SANDBOX_PRINT);
  });

  test('layout: ~1.2 m land inside r 30, −2 m sea floor beyond r 44; 12 rocks on the 20 m ring and one sign facing south; 300 grass tufts inside r 28 and 40 flowers inside r 24; grass on the land, sand on the shore and sea floor', () => {
    // the island
    for (let a = 0; a < 6.28; a += 0.3) for (const r of [0, 10, 20, 29]) {
      const h = W.hAt(Math.sin(a) * r, Math.cos(a) * r);
      expect(h).toBeGreaterThanOrEqual(1.2 - 0.15 - 1e-4);
      expect(h).toBeLessThanOrEqual(1.2 + 0.15 + 1e-4);
    }
    for (const [x, z] of [[45, 0], [0, -46], [-40, 30], [47, 47]]) expect(W.hAt(x, z)).toBeCloseTo(-2, 5);
    expect(W.reg.every((r) => r === 0)).toBe(true);
    expect(W.carved).toBe(0);   // nothing needed a corridor
    // the rocks and the sign
    const rocks = W.props.filter((p) => p.type === 'rock'), signs = W.props.filter((p) => p.type === 'sign');
    expect(W.props).toHaveLength(14);
    expect(rocks).toHaveLength(12);
    rocks.forEach((p, k) => {
      expect(Math.hypot(p.x, p.z)).toBeCloseTo(20, 6);
      expect(Math.abs(angDiff(Math.atan2(p.x, p.z), (k / 12) * TAU))).toBeLessThanOrEqual(0.07 + 1e-9);
      expect(p.s).toBeGreaterThanOrEqual(0.9);
      expect(p.s).toBeLessThanOrEqual(1.2);
      expect(p.removed).toBeUndefined();
    });
    expect(signs).toHaveLength(1);
    expect(signs[0]).toMatchObject({ x: 0, z: 6, rot: 0 });
    expect(W.interact).toHaveLength(1);
    expect(W.interact[0]).toMatchObject({ kind: 'sign', x: 0, z: 6, lines: SANDBOX.sign.lines, prop: signs[0] });
    // S-054: the house front, its door face (x 10) toward −x, its box in the way, nothing growing in it
    const front = W.props.filter((p) => p.type === 'house_front'), h = SANDBOX.house;
    expect(front).toHaveLength(1);
    expect(front[0]).toMatchObject({ x: 10.8, z: 0, rot: -Math.PI / 2, solid: true });
    expect(h.x - h.d / 2).toBeCloseTo(SANDBOX.cottage.x, 9);
    expect(W.walkF(10.8, 1.5) >= 0 && W.isReached(W.reach, 10.8, 1.5, false)).toBe(false);
    for (const d of W.deco) expect(Math.abs(d.x - h.x) < h.d / 2 && Math.abs(d.z - h.z) < h.w / 2).toBe(false);
    // the grass and the flowers
    const grass = W.deco.filter((d) => d.type === 'grass'), flowers = W.deco.filter((d) => d.type === 'flowers');
    expect(grass).toHaveLength(300);
    expect(flowers).toHaveLength(40);
    expect(W.deco).toHaveLength(340);
    for (const d of grass) expect(Math.hypot(d.x, d.z)).toBeLessThan(28);
    for (const d of flowers) expect(Math.hypot(d.x, d.z)).toBeLessThan(24);
    // the splat
    const sk = (x, z) => W.splatK(x, z);
    expect(W.splatA[sk(0, 0) * 4]).toBe(1);
    expect(W.splatA[sk(0, 0) * 4 + 3]).toBe(0);
    expect(W.splatA[sk(46, 0) * 4 + 3]).toBe(1);
    expect(W.surfaceAt(0, 0)).toBe('grass');
    expect(W.surfaceAt(0, 46)).toBe('sand');
    for (let i = 0; i < W.n * W.n; i++) expect(W.splatA[i * 4] + W.splatA[i * 4 + 3]).toBeCloseTo(1, 6);
  });

  test('fully reachable: no unreachable targets, every spawn walkable and reached, every walkable land cell reached', () => {
    expect(W.unreachable).toEqual([]);
    expect(Object.keys(W.spawns)).toEqual(['centre', 'north', 'east', 'cottage', 'jetty', 'bench_1', 'bench_2']);
    expect(W.spawns.centre).toMatchObject({ x: 0, z: 0, facing: Math.PI });
    expect(W.spawns.north).toMatchObject({ x: 0, z: -24, facing: 0 });
    expect(W.spawns.east).toMatchObject({ x: 24, z: 0, facing: -Math.PI / 2 });
    expect(W.spawns.cottage).toMatchObject({ x: 8.5, z: 0, facing: -Math.PI / 2 });   // 1.5 m out from the house front's door
    for (const s of Object.values(W.spawns)) {
      expect(W.walkable(s.x, s.z)).toBe(true);
      expect(W.isReached(W.reach, s.x, s.z, false)).toBe(true);
      expect(s.y).toBeCloseTo(W.ground(s.x, s.z), 6);
    }
    const { size, half } = W;
    let land = 0;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const x = i - half + 0.5, z = j - half + 0.5;
      if (!(W.hAt(x, z) > 0.6) || !W.walk[j * size + i]) continue;   // the walk grid: walkable minus collider footprints
      land++;
      if (!W.isReached(W.reach, x, z, false)) throw new Error(`walkable land cell (${x}, ${z}) is not reached`);
    }
    expect(land).toBeGreaterThan(2500);   // ≈ π · 30² minus the rocks and the sign
  });

  test('views stand on reachable land', () => {
    for (const v of REALMS.sandbox.views) expect(W.isReached(W.reach, v.x, v.z, false)).toBe(true);
  });

  test('the generation-only arrays are dropped and home-only fields are safe empties', () => {
    for (const k of ['RW', 'pathH', 'flatF', 'trailD', 'D']) expect(W[k]).toBeNull();
    expect(W.inWoodsGap(0, 0)).toBe(false);
    expect(W.inArena(0, 0)).toBeNull();
    expect(W.regionAt(0, 0)).toBe(0);
    expect(W.colliders.length).toBe(14);
  });
});

describe('sandbox_gates (S-048: the sandbox recipe\'s gap layout)', () => {
  const W = generateRealm('sandbox_gates');

  test('a hidden debug realm on the sandbox recipe with layout gap', () => {
    expect(REALMS.sandbox_gates).toMatchObject({ kind: 'overworld', size: 64, recipe: 'sandbox', layout: 'gap', hidden: true, debug: true, parent: 'home', arrive: 'ground' });
    expect(W).toBeInstanceOf(SandboxWorld);
    expect([W.realm, W.size, W.airOver]).toEqual(['sandbox_gates', 64, true]);
    expect(generateRealm('sandbox').airOver).toBeUndefined();   // the shipped sandbox keeps the plain walk gate
  });

  test('matches its frozen prints (tests/fixtures/realm-prints/sandbox_gates.json)', () => {
    expect(realmPrint(W)).toEqual(GATES_PRINT);
  });

  test('layout: flat ground at h 1, platform A at h 4 and B at h 2 joined by nothing, one gap gate between them, a leaf-flag post on B', () => {
    for (const [x, z] of [[0, 0], [0, 10], [-15, 8], [15, -8], [0, -20]]) expect(W.hAt(x, z)).toBeCloseTo(GAP.ground, 6);
    for (let x = -11.5; x <= -4.5; x += 0.5) for (let z = -3.5; z <= 3.5; z += 0.5) {
      expect(W.hAt(x, z)).toBeCloseTo(4, 6);
      if (Math.abs(x + 8) <= 3 && Math.abs(z) <= 3) expect(W.walkable(x, z)).toBe(true);   // the top, short of its rim
    }
    for (let x = 4.5; x <= 11.5; x += 0.5) for (let z = -3.5; z <= 3.5; z += 0.5) expect(W.hAt(x, z)).toBeCloseTo(2, 6);
    for (let x = -2.5; x <= 2.5; x += 0.5) expect(W.hAt(x, 0)).toBeCloseTo(1, 6);   // the gap itself: ground
    expect(W.walkable(-3.5, 0)).toBe(false);   // A's east face is a cliff (no ramp: nothing carved up to it)
    expect(W.carved).toBe(0);
    expect(W.gates).toEqual([{ id: 'gap-ab', type: 'gap', x: 0, z: 0, rot: Math.PI / 2 }]);
    expect(W.props.map((p) => [p.type, p.x, p.z, p.y])).toEqual([['leaf_flag', 10, 2.5, 2]]);
    expect([W.deco, W.interact, W.chests, W.portals, W.colliders]).toEqual([[], [], [], [], []]);
  });

  test('spawns: the ground (reached, the arrival), A and B; A is not reached on foot', () => {
    expect(Object.keys(W.spawns)).toEqual(['ground', 'a', 'b']);
    expect(W.spawn).toBe(W.spawns.ground);
    expect(W.spawns.a.y).toBeCloseTo(4, 6);
    expect(W.spawns.b.y).toBeCloseTo(2, 6);
    expect(W.unreachable).toEqual([]);
    expect([W.isReached(W.reach, 0, 10, false), W.isReached(W.reach, -8, 0, false)]).toEqual([true, false]);
    for (const v of REALMS.sandbox_gates.views) expect(W.walkable(v.x, v.z)).toBe(true);
  });
});
