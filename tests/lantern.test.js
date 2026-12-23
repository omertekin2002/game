// The Glowbud Lantern's rules (S-057; docs/roadmap/bible/systems.md#tool-lantern, dungeons.md#entities): glowbud doors and
// Kindle for the solver and the game alike, the auto-raise, the code model, the dark test dungeon. Run with `bun test`.
// The in-page `tools` suite (js/debug/tests/tools.js) plays it.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { budWhen, compile, solve } from '../js/realms/dungeon-compile.js';
import { doorTakesBlock, doorWants, query, staysOpen } from '../js/dungeon-puzzle.js';
import { generateRealm, REALMS } from '../js/realms/index.js';
import { dungeonPrint } from './lib/world-print.js';
import DARK from '../js/realms/dungeons/sandbox_dark.js';
import PRINT from './fixtures/realm-prints/sandbox_dark.json';

const NAMES = ['window', 'location'];
let before = [], L, ghostLit, layoutDungeon, lanternBuilt;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  L = await import('../js/tools/lantern.js');
  ghostLit = await import('../js/ai/ghost.js');
  ({ layoutDungeon } = await import('../js/props-interior.js'));
  ({ lanternBuilt } = await import('../js/models.js'));
});
afterAll(() => { for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } });

const GHOSTS = { ghosts: ['test_ghost'] };
/** sandbox_dark with other entities, no solution, the Lantern in the pocket or not */
const dark = (o = {}) => compile({ ...DARK, solution: null, ...o });

describe('glowbud doors: the solver', () => {
  test('sandbox_dark solves with its solution, and only with the Lantern', () => {
    expect(solve(compile(DARK), GHOSTS).errors).toEqual([]);
    expect(solve(dark({ needsOnEntry: [] }), GHOSTS).errors).toEqual(['sandbox_dark: r2:c1 (11,7) unreachable; needs r1:g1 opened (lit:[r1:l1,r1:l2] or the lantern)']);
  });
  test('the lanterns alone open a door with a lit: list, never a lanternOnly one', () => {
    const steps = (...s) => solve(compile({ ...DARK, solution: s }), GHOSTS).errors;
    expect(steps(['kindle', 'r1:l1'], ['kindle', 'r1:l2'], ['open', 'r2:c1'])).toEqual([]);
    expect(steps(['kindle', 'r1:l1'], ['open', 'r2:c1'])).toEqual(['sandbox_dark: solution step 2 (open r2:c1) is not legal here']);   // one of the two
    expect(steps(['kindle', 'r1:g1'], ['open', 'r2:c1'])).toEqual([]);                                                               // Kindle on the bud itself
    expect(steps(['kindle', 'r1:l1'], ['kindle', 'r1:l2'], ['kindle', 'r1:g1'])).toEqual(['sandbox_dark: solution step 3 (kindle r1:g1) is not legal here']);   // open already
    const only = { ...DARK.entities, 'r1:g1': { lit: ['r1:l1', 'r1:l2'], lanternOnly: true } };
    expect(solve(compile({ ...DARK, entities: only, solution: [['kindle', 'r1:l1'], ['kindle', 'r1:l2'], ['open', 'r2:c1']] }), GHOSTS).errors)
      .toEqual(['sandbox_dark: solution step 3 (open r2:c1) is not legal here']);
  });
  test('a switch can light the lanterns of a door for a Pip without the Lantern; a lanternOnly door stays shut to him', () => {
    const map = DARK.levels.L1.map.map((s, r) => (r === 2 ? '#......s......#' : s));
    const o = { levels: { L1: { ...DARK.levels.L1, map } }, needsOnEntry: [], spawns: {} };
    const E = { ...DARK.entities, 'r1:s1': { lights: ['r1:l1', 'r1:l2'] } };
    expect(solve(dark({ ...o, entities: E })).errors).toEqual([]);   // (nothing asks for r3 here)
    expect(solve(dark({ ...o, entities: { ...E, 'r1:g1': { lanternOnly: true } } })).errors).toEqual(['sandbox_dark: r2:c1 (11,7) unreachable; needs r1:g1 opened (the lantern)']);
  });
  test('compile names a bad lit list; the letter still has to be declared', () => {
    const bad = (e) => { try { dark({ entities: { 'r1:g1': e } }); return []; } catch (x) { return x.errors; } };
    expect(bad({ lit: ['r1:l1', 'r1:l9'] })).toEqual(['sandbox_dark: r1:g1 lit names unknown lantern r1:l9']);
    expect(bad({ lit: 'r1:l1' })).toEqual(['sandbox_dark: r1:g1 lit must be a list of lantern ids']);
    expect(bad({ when: 'lit:[r1:l1]' })).toEqual(['sandbox_dark: r1:g1 is a glowbud door: it opens by lit and lanternOnly, not when']);
    expect(() => dark({ legend: {} })).toThrow(/unknown glyph 'g'/);
    expect(compile(DARK).warnings).toEqual([]);
  });
  test('a ghost wave in a dark room is cleared by a torch\'s light too', () => {
    // open arches instead of the buds, and no Lantern
    const map = (r9) => DARK.levels.L1.map.map((s, r) => ({ 5: '######O########', 8: '#######O#######', 9: r9 })[r] || s);
    const errors = (m) => solve(compile({ ...DARK, needsOnEntry: [], levels: { L1: { ...DARK.levels.L1, map: m } }, entities: {}, solution: [['clear', 'r3']] }), GHOSTS).errors.filter((e) => e.includes('solution'));
    expect(errors(map('#t............#'))).toEqual([]);
    expect(errors(map('#.............#'))).toEqual(['sandbox_dark: solution step 1 (clear r3) is not legal here']);
  });
});

describe('glowbud doors: the game asks the same rule', () => {
  const C = compile(DARK), g1 = C.ents['r1:g1'], g2 = C.ents['r2:g1'], q = (D) => query(D, {}, null);
  test('budWhen, doorWants: both lanterns, or opened for good; lanternOnly by its own mark alone', () => {
    expect([budWhen(g1), budWhen(g2), budWhen({})]).toEqual(['lit:[r1:l1,r1:l2]', null, null]);
    const both = { lit: { 'r1:l1': true, 'r1:l2': true } };
    expect([null, { lit: { 'r1:l1': true } }, both, { open: { 'r1:g1': true } }].map((D) => doorWants(g1, D, q(D), true))).toEqual([false, false, true, true]);
    expect([null, both, { open: { 'r2:g1': true } }].map((D) => doorWants(g2, D, q(D), true))).toEqual([false, false, true]);
    expect([staysOpen(g1), staysOpen(g2), staysOpen({ glyph: 'D', when: 'lit:[a]' }), staysOpen({ glyph: 'D', when: 'plate:p' }), staysOpen({ glyph: 'L' })]).toEqual([true, true, true, false, false]);
    expect([doorTakesBlock(g1, both, {}, null, () => false), doorTakesBlock(g2, both, {}, null, () => false)]).toEqual([true, false]);
  });
  test('a torch in a lit: condition burns from the start, as in the solver', () => {
    expect([query(null, {}, null).lit('r1:t1'), query(null, {}, null).lit('r1:l1')]).toEqual([true, false]);
  });
});

describe('the auto-raise', () => {
  test('it is dark in a dark room, a cavern and from 19:48 to 04:36', () => {
    expect([[false, 'dungeon', 12], [true, 'dungeon', 12], [false, 'cavern', 12], [false, 'overworld', 19.7], [false, 'overworld', 19.8], [false, 'overworld', 4.5], [false, 'overworld', 4.6]]
      .map((a) => L.darkHere(...a))).toEqual([false, true, true, false, true, true, false]);
  });
  test('up when the dark begins, down when it ends; a press wins until then; only the equipped tool', () => {
    const s = { raised: false, auto: null }, go = (eq, dark) => L.autoRaise(s, eq, dark).raised;
    expect([go(true, false), go(true, true), go(true, true)]).toEqual([false, true, true]);
    s.raised = false;                                             // a press in the dark
    expect([go(true, true), go(true, false), go(true, true)]).toEqual([false, false, true]);
    expect(go(true, false)).toBe(false);
    s.raised = true;                                              // a press in the light
    expect([go(true, false), go(true, true), go(true, false)]).toEqual([true, true, false]);
    s.raised = true;
    expect([go(false, false), go(false, true), go(true, true)]).toEqual([false, false, true]);   // another tool; equipped in the dark
  });
});

describe('the light\'s strength', () => {
  test('full inside, in a cavern and at night; a part by day, between them at dusk', () => {
    expect([L.lightK(true, 'dungeon', 0), L.lightK(null, 'cavern', 0), L.lightK(null, 'overworld', 1)]).toEqual([1, 1, 1]);
    expect(L.lightK(null, 'overworld', 0)).toBe(L.LANTERN.day);
    expect(L.LANTERN.day).toBeGreaterThan(0);
    expect(L.LANTERN.day).toBeLessThanOrEqual(0.25);
    const dusk = L.lightK(null, undefined, 0.5);
    expect(dusk > L.LANTERN.day && dusk < 1).toBe(true);
  });
});

describe('the look', () => {
  test('the code model: 0.25 m tall on its foot, ≤ 300 tris, only the bulb glows', () => {
    const { geo, ol } = lanternBuilt();
    geo.computeBoundingBox();
    const b = geo.boundingBox;
    expect([b.min.y, b.max.y].map((v) => Math.abs(+v.toFixed(2)))).toEqual([0, 0.25]);
    expect(b.max.x - b.min.x).toBeLessThanOrEqual(0.19);
    expect(geo.attributes.position.count / 3).toBeLessThanOrEqual(300);
    expect(ol.index.count).toBeGreaterThan(0);
    const gl = geo.attributes.glow, y = geo.attributes.position;
    for (let i = 0; i < gl.count; i++) if (gl.getX(i) > 0) expect(y.getY(i)).toBeGreaterThan(0.09);
    expect(lanternBuilt(2).geo).not.toBe(geo);
  });
  test('a GLB in its slot: the node `bulb` glows, also when its vertices are interleaved, as a loaded GLB\'s are (S-063)', async () => {
    const THREE = await import('three'), { Assets } = await import('../js/assets.js'), had = [Assets.gltf.tool_lantern, Assets.modelInfo.tool_lantern];
    const buf = new THREE.InterleavedBuffer(new Float32Array([0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1]), 6), geo = new THREE.BufferGeometry(), scene = new THREE.Group();
    geo.setAttribute('position', new THREE.InterleavedBufferAttribute(buf, 3, 0)); geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(buf, 3, 3));
    for (const name of ['twig', 'bulb']) { const m = new THREE.Mesh(geo.clone(), new THREE.MeshStandardMaterial()); m.name = name; scene.add(m); }
    Assets.gltf.tool_lantern = { scene }; Assets.modelInfo.tool_lantern = { height: 0.25 };
    try {
      for (const fp of [false, true]) {
        const m = L.default.model(fp), at = (n) => m.group.getObjectByName(n).geometry.attributes.glow;
        expect([m.glow.length, at('bulb').getX(2), !!at('twig')]).toEqual([1, 1, false]);
      }
    } finally { [Assets.gltf.tool_lantern, Assets.modelInfo.tool_lantern] = had; }
  });
  test('sandbox_dark: hidden, its prints frozen, every view on the floor; a lantern stands lit and unlit, a bud in each arch', () => {
    const W = generateRealm('sandbox_dark'), R = REALMS.sandbox_dark, lay = layoutDungeon(W), at = (id) => lay.filter((p) => p.id === id).map((p) => p.piece);
    expect(R).toMatchObject({ kind: 'dungeon', recipe: 'dungeon', data: 'sandbox_dark', parent: 'sandbox', hidden: true, debug: true, arrive: 'entry' });
    expect(dungeonPrint(W)).toEqual(PRINT);
    expect([W.unreachable, W.carved]).toEqual([[], 0]);
    for (const v of R.views) expect(W.walkable(v.x, v.z)).toBe(true);
    expect(W.lamps).toEqual([]);   // no torch: a lantern joins once lit (js/dungeon-mod.js)
    expect([at('r1:l1'), at('r1:g1'), at('r2:g1')]).toEqual([['lantern_wall', 'lantern_wall:on'], ['arch', 'door_glowbud'], ['arch', 'door_glowbud']]);
  });
  test('a ghost is lit by a light source or by a room that is not dark', async () => {
    const { G } = await import('../js/core.js'), was = G.game;
    try {
      G.game = { litAt: (x) => x < 1, roomLit: (x, z) => z > 5 };
      expect([ghostLit.litAt(0, 0), ghostLit.litAt(2, 0), ghostLit.litAt(2, 6)]).toEqual([true, false, true]);
    } finally { G.game = was; }
  });
});
