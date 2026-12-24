// S-089: how a land's creatures come (js/spawn.js away from home, js/dark.js): each region rolls its own table, nothing in or
// within 12 m of a town, a Coco Clonk at the foot of a palm, Dimlings in the dark cells and only there. On a stand-in land
// laid out as S-083 lays Duskwick out (region ids, `town`, W.dark a byte per W.walk cell, tree_palm props); and, once the
// realm itself is in REALMS, on Duskwick. The real spawner and the real Enemy run, without a scene. Bible:
// docs/roadmap/bible/creatures.md#spawn-tables, #safe-zones. Run with `bun test`.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import { CFG, DARK_SPAWNS, ENEMY, REALM_SPAWNS, REGIONS } from '../js/data.js';
import { combat as TC } from '../js/tune.js';
import { darkAt, darkCells } from '../js/dark.js';
import { RNG } from '../js/util.js';

const NAMES = ['window', 'location'], random = Math.random;
let before = [], G, had, S, RW, REALMS, generateRealm, nearTown, inViewCone;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  ({ G } = await import('../js/core.js'));
  S = await import('../js/spawn.js'); inViewCone = S.inViewCone;
  RW = await import('../js/realms/world-realm.js');
  ({ REALMS, generateRealm } = await import('../js/realms/index.js'));
  ({ nearTown } = await import('../js/ai/burrower.js'));
  had = { game: G.game, world: G.world, scene: G.scene, player: G.player, fx: G.fx, sky: G.sky };
});
// (the same rolls every run)
beforeEach(() => { const r = new RNG(89); Math.random = () => r.next(); });
afterEach(() => { Math.random = random; });
afterAll(() => {
  Object.assign(G, had);
  for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; }
});

/** a flat 200 m land: a town in the middle (r 20), three wild regions round it by bearing, a palm every 14 m, a dark cave 4 × 24 m
 *  in the west (x −72..−68, z −12..12) */
function land(o = {}) {
  class Land extends RW.RealmWorld {
    static REGIONS = [{ id: 'wickhaven', town: true }, { id: 'towerhead' }, { id: 'coralsteps' }, { id: 'embersands' }]
      .map((r) => ({ name: r.id, sub: '', music: null, ambient: null, enemies: [], max: 0, ...r }));
    terrain() { this.H.fill(2); }
    fillRegions() {
      for (let j = 0; j < this.n; j++) for (let i = 0; i < this.n; i++) {
        const x = i - this.half, z = j - this.half, a = Math.atan2(x, z);
        this.reg[j * this.n + i] = Math.hypot(x, z) < 20 ? 0 : a > Math.PI / 3 ? 1 : a > -Math.PI / 3 ? 2 : 3;
      }
      this.dark = new Uint8Array(this.size * this.size);
      for (let j = -12; j < 12; j++) for (let i = -72; i < -68; i++) this.dark[(j + this.half) * this.size + i + this.half] = 1;
    }
    places() {
      this.spawns = { centre: { x: 0, z: 0, facing: 0 } }; this.spawn = this.spawns.centre;
      if (o.palms !== false) for (let x = -91; x < 98; x += 14) for (let z = -91; z < 98; z += 14) if (!this.dark[Math.floor(z + this.half) * this.size + Math.floor(x + this.half)]) this.addProp('tree_palm', x, z, { s: 1 });
    }
  }
  const W = new Land({ id: 'duskwick', name: 'Land', size: 200, seed: 5, palette: 'sandbox', music: 'x', enemies: 'duskwick', ...o.R });
  W.generate();
  return W;
}
/** Pip at (x, z), looking along yaw, in world W: a game that only spawns */
function play(W, x, z, yaw = 0) {
  const game = { world: W, enemies: [], player: { pos: { x, y: W.ground(x, z), z }, vel: { x: 0, y: 0 }, r: 0.32, state: 'idle' }, view: { yaw, fovH: 100, bodyOut: false }, addEnemy(e) { this.enemies.push(e); } };
  Object.assign(G, { game, world: W, player: game.player, scene: { add() {}, remove() {} }, fx: null, sky: { night: 1 } });
  return game;
}
/** n attempts, the field cleared after each spawn → the enemies that came */
function rolls(game, n) {
  const out = [];
  for (let i = 0; i < n; i++) { const e = S.trySpawnEnemy(game); if (e) out.push(e); game.enemies.length = 0; }
  return out;
}
const region = (W, e) => W.regions[W.regionAt(e.pos.x, e.pos.z)].id;
/** the rules every spawn on a land W keeps, from Pip's place in game → what broke them */
function faults(W, game, L) {
  const p = game.player.pos, bad = [];
  for (const e of L) {
    const { x, z } = e.pos, id = region(W, e), at = `${e.type} at (${x.toFixed(1)}, ${z.toFixed(1)}) in ${id}`, d = Math.hypot(x - p.x, z - p.z);
    if (nearTown(W, x, z, 12)) bad.push(at + ': by a town');
    if (!W.walkable(x, z) || W.hAt(x, z) < 0.3) bad.push(at + ': no ground');
    if (inViewCone(game, x, z) && d < TC.spawnClear) bad.push(at + ': in view, ' + d.toFixed(1) + ' m off');
    if (darkAt(W, x, z) !== (e.type === 'dimling') || e.inDark !== (e.type === 'dimling')) bad.push(at + ': dark ' + darkAt(W, x, z));
    if (e.type !== 'dimling' && !W.regions.find((r) => r.id === id).enemies.some(([t]) => t === e.type)) bad.push(at + ': not in its table');
    if (e.type === 'coco_clonk') {
      const palm = W.colliders.some((c) => c.kind === 'tree_palm' && Math.abs(Math.hypot(c.x - x, c.z - z) - (c.r + e.r + 0.15)) < 0.01);
      if (!palm) bad.push(at + ': no palm');
    }
    if (e.emergeKind !== { sizzle_beetle: 'sand', coco_clonk: 'bush', dimling: 'fade' }[e.type]) bad.push(at + ': emerges ' + e.emergeKind);
  }
  return bad;
}
const count = (L) => L.reduce((n, e) => ({ ...n, [e.type]: (n[e.type] || 0) + 1 }), {});

describe('a land\'s region rows (js/realms/world-realm.js withSpawns)', () => {
  test('REALMS[id].enemies lays the land\'s table over the recipe\'s rows; a town\'s row and the recipe\'s own stay as they are', () => {
    const W = land({ palms: false });
    for (const r of W.regions) expect({ id: r.id, enemies: r.enemies, max: r.max }).toEqual({ id: r.id, ...REALM_SPAWNS.duskwick[r.id] });
    expect(W.constructor.REGIONS.every((r) => r.max === 0 && !r.enemies.length)).toBe(true);
    const plain = land({ palms: false, R: { enemies: undefined } });
    expect(plain.regions).toBe(plain.constructor.REGIONS);
    expect(RW.withSpawns([{ id: 'wickhaven', town: true, enemies: [], max: 0 }], { wickhaven: { enemies: [['slime', 1]], max: 3 } })).toEqual([{ id: 'wickhaven', town: true, enemies: [], max: 0 }]);
  });
});

describe('dark cells (js/dark.js)', () => {
  test('W.dark by cell or by height vertex; none without it', () => {
    const cell = { size: 4, n: 5, half: 2, dark: new Uint8Array(16) }, vert = { size: 4, n: 5, half: 2, dark: new Uint8Array(25) };
    cell.dark[1 * 4 + 2] = 1; vert.dark[1 * 5 + 2] = 1;
    expect([darkAt(cell, 0.1, -0.9), darkAt(cell, 0.9, -0.1), darkAt(cell, -0.1, -0.9), darkAt(cell, 9, 9)]).toEqual([true, true, false, false]);
    expect([darkAt(vert, 0.4, -0.6), darkAt(vert, 0.6, -1)]).toEqual([true, false]);
    expect([darkCells(cell), darkCells(vert)]).toEqual([[{ x: 0.5, z: -0.5 }], [{ x: 0, z: -1 }]]);
    expect([darkAt({ size: 4, half: 2 }, 0, 0), darkCells({}), darkAt(null, 0, 0)]).toEqual([false, [], false]);
  });
});

describe('spawning on a land', () => {
  test('each region rolls its own table: the shares follow the weights, every spawn keeps the rules, day and night', () => {
    const W = land();
    // Pip far from the cave, in the middle of each wild region
    for (const [id, x, z] of [['towerhead', 60, -45], ['coralsteps', 0, 70], ['embersands', -60, -62]]) {
      const game = play(W, x, z, 1), L = rolls(game, 900), n = count(L), T = REALM_SPAWNS.duskwick[id].enemies;
      expect(region(W, { pos: game.player.pos })).toBe(id);
      expect({ id, bad: faults(W, game, L).slice(0, 5) }).toEqual({ id, bad: [] });
      expect(L.length).toBeGreaterThan(400);
      expect(Object.keys(n).filter((t) => t !== 'dimling').sort()).toEqual(['coco_clonk', 'sizzle_beetle']);   // (no home bats at night)
      const own = L.filter((e) => region(W, e) === id), k = count(own), tot = T.reduce((s, t) => s + t[1], 0);
      for (const [t, w] of T) expect({ id, t, share: k[t] / own.length, ok: Math.abs(k[t] / own.length - w / tot) < 0.06 }).toEqual({ id, t, share: k[t] / own.length, ok: true });
    }
  });
  test('from the town nothing comes; at its edge what comes keeps 12 m off; where no palm grows, no monkey', () => {
    const W = land();
    expect(rolls(play(W, 0, 0), 300)).toEqual([]);
    const edge = play(W, 0, 24, Math.PI), L = rolls(edge, 600);
    expect(L.length).toBeGreaterThan(150);
    expect(faults(W, edge, L)).toEqual([]);
    const bare = land({ palms: false }), g2 = play(bare, 0, 70, 1);
    expect(Object.keys(count(rolls(g2, 300)))).toEqual(['sizzle_beetle']);
  });
  test('a region\'s max and CFG.maxEnemies hold; the dark\'s own are counted apart, three at most', () => {
    const W = land(), fill = (game, n = 400) => { for (let i = 0; i < n; i++) S.trySpawnEnemy(game); return count(game.enemies); };
    const ember = play(W, -60, -62, 1);
    const a = fill(ember);
    expect((a.sizzle_beetle || 0) + (a.coco_clonk || 0)).toBe(REALM_SPAWNS.duskwick.embersands.max);
    // by the cave: three Dimlings first, then the region's own up to CFG.maxEnemies in all
    const cave = play(W, -56, 0, Math.PI / 2);
    const b = fill(cave);
    expect(b.dimling).toBe(DARK_SPAWNS.duskwick.max);
    expect(cave.enemies.length).toBe(CFG.maxEnemies);
    // with the dark full, everything else lands outside it
    const dims = cave.enemies.filter((e) => e.inDark), wild = [];
    for (let i = 0; i < 1500; i++) { cave.enemies.length = 0; cave.enemies.push(...dims); const e = S.trySpawnEnemy(cave); if (e) wild.push(e); }
    expect(wild.length).toBeGreaterThan(300);
    expect(faults(W, cave, [...dims, ...wild])).toEqual([]);
  });
  test('a Dimling of the dark stays in it, and nothing of the wild walks into a town', () => {
    const W = land();
    play(W, -56, 0, Math.PI / 2);
    let d = null;
    for (let i = 0; i < 50 && !d; i++) d = S.trySpawnEnemy(G.game);
    expect(d.type).toBe('dimling');
    expect([d.canGo(-70, 0), d.canGo(-66, 0), d.canGo(-70, 13)]).toEqual([true, false, false]);
    G.game.enemies.length = 0;
    G.game.player.pos.x = -60; G.game.player.pos.z = -62;
    let e = null;
    for (let i = 0; i < 50 && !e; i++) { e = S.trySpawnEnemy(G.game); if (e && e.type === 'dimling') e = null; }
    expect([e.canGo(-60, -62), e.canGo(0, 25), e.canGo(0, 10)]).toEqual([true, true, false]);
  });
  test('the realm swap warms one of each creature the land rolls, once, and takes them out again; none for home', async () => {
    const mod = { ...(await import('../js/actors-mod.js')).default, warmed: [] }, W = land(), seen = new Set();
    mod.game = play(W, 0, 0); mod.game.modules = [];
    G.scene = { add: (o) => seen.add(o), remove: (o) => seen.delete(o) };
    const roots = mod.warmRoots();
    expect(mod.warmed.map((e) => e.type).sort()).toEqual(['coco_clonk', 'dimling', 'sizzle_beetle']);
    expect([roots.length, seen.size, mod.game.enemies.length]).toEqual([3, 3, 0]);
    expect(mod.warmRoots()).toEqual([]);
    mod.dropWarm();
    expect([mod.warmed.length, seen.size]).toEqual([0, 0]);
    mod.game = play(generateRealm('home'), 0, 60);
    expect(mod.warmRoots()).toEqual([]);
  });
  test('home is as it was: its own rows, 38 m round the Tree, bats at night, no dark zone', () => {
    const W = generateRealm('home');
    expect(W.regions).toBe(REGIONS);
    const game = play(W, 0, -75, Math.PI), L = rolls(game, 500), n = count(L);
    expect(L.length).toBeGreaterThan(200);
    expect(Object.keys(n).filter((t) => ENEMY[t].realm !== 'home' || t === 'dimling')).toEqual([]);
    expect(n.bat / L.length).toBeGreaterThan(0.3);
    expect(L.every((e) => Math.hypot(e.pos.x, e.pos.z) >= 38 && !e.inDark)).toBe(true);
  });
});

// S-083 to S-086 build Duskwick on their own branch: these run as soon as it is in REALMS
const it = (await import('../js/realms/index.js').catch(() => ({ REALMS: {} }))).REALMS.duskwick ? test : test.skip;
describe('Duskwick itself', () => {
  it('its rows carry the tables, and 400 attempts from the middle of each wild region, the town and both dark places keep the rules', () => {
    const W = generateRealm('duskwick');
    for (const r of W.regions) expect({ id: r.id, enemies: r.enemies, max: r.max }).toEqual({ id: r.id, ...REALM_SPAWNS.duskwick[r.id] });
    const seen = {};
    for (const [x, z] of [[-90, 40], [-100, -30], [126, 30], [90, -90], [18, -28], [-8, 88], [-62, -40], [-86, -58]]) {
      const game = play(W, x, z, 1), L = rolls(game, 400);
      expect({ x, z, bad: faults(W, game, L).slice(0, 5) }).toEqual({ x, z, bad: [] });
      for (const e of L) seen[region(W, e) + ':' + e.type] = (seen[region(W, e) + ':' + e.type] || 0) + 1;
    }
    console.log('[spawn] duskwick', JSON.stringify(seen));
    expect(Object.keys(seen).some((k) => k.startsWith('wickhaven'))).toBe(false);
    // the monkeys need S-084a's palms
    const palms = W.colliders.some((c) => c.kind === 'tree_palm') ? ['embersands:coco_clonk', 'coralsteps:coco_clonk', 'towerhead:coco_clonk'] : [];
    for (const k of ['embersands:sizzle_beetle', 'coralsteps:sizzle_beetle', 'towerhead:sizzle_beetle', ...palms]) expect({ k, n: seen[k] > 0 }).toEqual({ k, n: true });
    expect(Object.keys(seen).some((k) => k.endsWith(':dimling'))).toBe(true);
  }, 30000);   // (it generates the land: 7.5 s on a busy laptop, over the default 5)
});
