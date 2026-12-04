// The realm registry and the sandbox realm (S-018, docs/roadmap/bible/systems.md#realm-registry). Run with `bun test`.
// One home generation (the shared cache's generateWorld(7151)) plus generateRealm('home'), and the 96 m sandbox.
import { describe, expect, test } from 'bun:test';
import { PALETTES, REALMS, RECIPES, RealmWorld, generateRealm } from '../js/realms/index.js';
import { REGIONS } from '../js/data.js';
import { SANDBOX, SandboxWorld } from '../js/realms/recipes/sandbox.js';
import { World } from '../js/world.js';
import { perfLocations } from '../js/perf/locations.js';
import { angDiff, TAU } from '../js/util.js';
import { fnv, placementPrint, realmPrint } from './lib/world-print.js';
import { worldAll } from './lib/world-cache.js';
import { HOME_PORTALS } from '../js/content/portals.js';
import PRINTS from './fixtures/world-prints.json';
import SANDBOX_PRINT from './fixtures/realm-prints/sandbox.json';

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
    expect(REALMS.sandbox).toMatchObject({ kind: 'overworld', size: 96, seed: 9001, recipe: 'sandbox', hidden: true, debug: true, parent: 'home', arrive: 'centre' });
    expect(RECIPES.sandbox).toBe(SandboxWorld);
    expect(RealmWorld.prototype).toBeInstanceOf(World);
  });

  test('an unknown id throws', () => {
    expect(() => generateRealm('nowhere')).toThrow('unknown realm nowhere');
    expect(() => generateRealm('toString')).toThrow('unknown realm toString');   // not an Object.prototype key either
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
    // the Tree first, then the portals' back spawns (S-026 placePortals); W.portals is the pass's records
    expect(Object.keys(W.spawns)).toEqual(['tree', ...HOME_PORTALS.map((r) => r.back)]);
    expect(W.spawns.tree).toEqual({ x: W.spawn.x, z: W.spawn.z, facing: Math.PI });
    expect(W.portals.map((p) => p.id)).toEqual(HOME_PORTALS.map((r) => r.id));
    expect(W.portals).toEqual(plain.portalAnchors);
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
  const W = generateRealm('sandbox'), W2 = generateRealm('sandbox');
  console.log(`[realms] sandbox generated in ${W.genMs.toFixed(1)} ms`, W.genT);

  test('is a RealmWorld with the registry fields', () => {
    expect(W).toBeInstanceOf(SandboxWorld);
    expect(W.realm).toBe('sandbox');
    expect(W.R).toBe(REALMS.sandbox);
    expect(W.size).toBe(96);
    expect(W.n).toBe(97);
    expect(W.seed).toBe(9001);
    expect(W.portals.map((p) => [p.id, p.how, p.x, p.z, p.to, p.needs, p.back])).toEqual([['sandbox:home', 'walk', 0, 8, { realm: 'home', spawn: 'tree' }, null, 'centre']]);
    expect(W.arenas).toEqual({});
    expect(W.chests).toEqual([]);
    expect(W.landmarks).toEqual([]);
    expect(W.spawns[REALMS.sandbox.arrive]).toBe(W.spawn);
  });

  test('S-027: its own palette and its one-region table, region 0 everywhere', () => {
    expect(W.palette).toBe(PALETTES.sandbox);
    expect(W.regions).toEqual([{ id: 'sandbox', name: 'Sandbox', sub: 'Debug only', music: 'sandbox', ambient: 'fluff', enemies: [], max: 0 }]);
    expect(typeof W.fillRegions).toBe('function');
    expect(W.reg.every((r) => r === 0)).toBe(true);
    expect(W.regions[W.regionAt(10, -12)].id).toBe('sandbox');
  });

  test('is deterministic', () => {
    expect(placementPrint(W2)).toEqual(placementPrint(W));
    expect(fnv(W2.H)).toBe(fnv(W.H));
    expect(fnv(W2.reg)).toBe(fnv(W.reg));
    expect(fnv(W2.splatA)).toBe(fnv(W.splatA));
  });

  test('matches its frozen prints (tests/fixtures/realm-prints/sandbox.json)', () => {
    expect(realmPrint(W)).toEqual(SANDBOX_PRINT);
  });

  test('o.seed gives a different island', () => {
    const W3 = generateRealm('sandbox', { seed: 9002 });
    expect(W3.seed).toBe(9002);
    expect(fnv(W3.H)).not.toBe(fnv(W.H));
  });

  test('the island: ~1.2 m land inside r 30, −2 m sea floor beyond r 44', () => {
    for (let a = 0; a < 6.28; a += 0.3) for (const r of [0, 10, 20, 29]) {
      const h = W.hAt(Math.sin(a) * r, Math.cos(a) * r);
      expect(h).toBeGreaterThanOrEqual(1.2 - 0.15 - 1e-4);
      expect(h).toBeLessThanOrEqual(1.2 + 0.15 + 1e-4);
    }
    for (const [x, z] of [[45, 0], [0, -46], [-40, 30], [47, 47]]) expect(W.hAt(x, z)).toBeCloseTo(-2, 5);
    expect(W.reg.every((r) => r === 0)).toBe(true);
    expect(W.carved).toBe(0);   // nothing needed a corridor
  });

  test('12 rocks on the 20 m ring and one sign facing south', () => {
    const rocks = W.props.filter((p) => p.type === 'rock'), signs = W.props.filter((p) => p.type === 'sign');
    expect(W.props).toHaveLength(13);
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
  });

  test('300 grass tufts inside r 28 and 40 flowers inside r 24', () => {
    const grass = W.deco.filter((d) => d.type === 'grass'), flowers = W.deco.filter((d) => d.type === 'flowers');
    expect(grass).toHaveLength(300);
    expect(flowers).toHaveLength(40);
    expect(W.deco).toHaveLength(340);
    for (const d of grass) expect(Math.hypot(d.x, d.z)).toBeLessThan(28);
    for (const d of flowers) expect(Math.hypot(d.x, d.z)).toBeLessThan(24);
  });

  test('splat: grass on the land, sand on the shore and sea floor', () => {
    const k = (x, z) => W.splatK(x, z);
    expect(W.splatA[k(0, 0) * 4]).toBe(1);
    expect(W.splatA[k(0, 0) * 4 + 3]).toBe(0);
    expect(W.splatA[k(46, 0) * 4 + 3]).toBe(1);
    expect(W.surfaceAt(0, 0)).toBe('grass');
    expect(W.surfaceAt(0, 46)).toBe('sand');
    for (let i = 0; i < W.n * W.n; i++) expect(W.splatA[i * 4] + W.splatA[i * 4 + 3]).toBeCloseTo(1, 6);
  });

  test('fully reachable: no unreachable targets, every spawn walkable and reached, every walkable land cell reached', () => {
    expect(W.unreachable).toEqual([]);
    expect(Object.keys(W.spawns)).toEqual(['centre', 'north', 'east']);
    expect(W.spawns.centre).toMatchObject({ x: 0, z: 0, facing: Math.PI });
    expect(W.spawns.north).toMatchObject({ x: 0, z: -24, facing: 0 });
    expect(W.spawns.east).toMatchObject({ x: 24, z: 0, facing: -Math.PI / 2 });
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

  test('generation is fast (spec: < 150 ms on desktop; < 1,000 ms asserted for slow CI runners)', () => {
    expect(W.genMs).toBeLessThan(1000);
    expect(W2.genMs).toBeLessThan(1000);
  });

  test('the generation-only arrays are dropped and home-only fields are safe empties', () => {
    for (const k of ['RW', 'pathH', 'flatF', 'trailD', 'D']) expect(W[k]).toBeNull();
    expect(W.inWoodsGap(0, 0)).toBe(false);
    expect(W.inArena(0, 0)).toBeNull();
    expect(W.regionAt(0, 0)).toBe(0);
    expect(W.colliders.length).toBe(13);
  });
});
