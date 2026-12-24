// The rules of the Lamplighter benches and fast travel (S-080, js/travel.js), and where Pip wakes (js/combat.js wakeSpot). Sitting
// and travelling themselves run in the page: js/debug/tests/travel.js. Run with `bun test`.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { freshState, loadSave } from '../js/save.js';
import { matchFlag } from '../js/content/flags.js';
import { BENCH_FRONT, CHASE, TRAVEL_KINDS, benchFront, benchKey, benchLabel, canTravel, foundBenches, travelBlock, travelMenu, wakeBench, wakeKey } from '../js/travel.js';
import { t } from '../js/text/index.js';
import { actors as TA } from '../js/tune.js';

const W = generateRealm('sandbox');
const save = (o = {}) => ({ ...freshState(7151), ...o });
const both = { 'bench:sandbox:b1': true, 'bench:sandbox:b2': true };

describe('the sandbox\'s benches', () => {
  test('two of them, on reached ground clear of every collider, and so is the spot in front of each', () => {
    expect(W.waystones.map((b) => [b.id, b.name, b.region])).toEqual([['b1', 'West Bench', 'sandbox'], ['b2', 'East Bench', 'sandbox']]);
    for (const b of W.waystones) {
      for (const c of W.colliders) if (c.shape === 'circle') expect(Math.hypot(c.x - b.x, c.z - b.z)).toBeGreaterThan(c.r + 0.9);
      const f = benchFront(W, b);
      expect(Math.hypot(f.x - b.x, f.z - b.z)).toBeCloseTo(BENCH_FRONT, 6);
      expect(f.facing).toBe(b.facing);
      expect(W.isReached(W.reach, f.x, f.z, false)).toBe(true);
    }
  });
  test('they face each other; the gap layout has none', () => {
    expect(benchFront(W, W.waystones[0]).x).toBeGreaterThan(W.waystones[0].x);
    expect(benchFront(W, W.waystones[1]).x).toBeLessThan(W.waystones[1].x);
    expect(generateRealm('sandbox_gates').waystones).toBeUndefined();
  });
});

describe('keys', () => {
  test('benchKey is a travel key the save keeps, wakeKey a flag it keeps, both registered', () => {
    expect(benchKey('sandbox', 2)).toBe('bench:sandbox:b2');
    expect(wakeKey('sandbox')).toBe('wake:sandbox');
    expect(matchFlag('wake:sandbox')).toMatchObject({ kind: 'choice', rewritable: true });
    const S = loadSave(save({ travel: { ...both }, flags: { 'wake:sandbox': 2 } }), 7151);
    expect(S.travel).toEqual(both);
    expect(S.flags['wake:sandbox']).toBe(2);
    for (const id of Object.keys(REALMS)) if (TRAVEL_KINDS.has(REALMS[id].kind) && !REALMS[id].debug) expect(loadSave(save({ travel: { [benchKey(id, 1)]: true } }), 7151).travel).toEqual({ [benchKey(id, 1)]: true });
  });
  test('foundBenches: only the ones sat on, in id order whatever the list\'s, none for a land without any', () => {
    const w = { waystones: [{ id: 'b10' }, { id: 'b2' }, { id: 'b1' }] }, T = { 'bench:x:b10': true, 'bench:x:b2': true, 'bench:y:b1': true };
    expect(foundBenches({ travel: T }, 'x', w).map((b) => b.id)).toEqual(['b2', 'b10']);
    expect(foundBenches({ travel: T }, 'x', {})).toEqual([]);
    expect(foundBenches(null, 'x', w)).toEqual([]);
  });
});

describe('travelMenu', () => {
  const JETTY = { id: 'jetty', label: 'The jetty', x: 0, z: 29, facing: Math.PI };
  test('nothing found: only the sandbox\'s jetty', () => expect(travelMenu(save(), 'sandbox', W)).toEqual([JETTY]));
  test('the found benches by region and name, in order, each with the spot in front of it', () => {
    const rows = travelMenu(save({ travel: { ...both } }), 'sandbox', W);
    expect(rows.map((r) => [r.id, r.label])).toEqual([['b1', 'Sandbox · West Bench'], ['b2', 'Sandbox · East Bench'], ['jetty', 'The jetty']]);
    expect(rows[0]).toEqual({ id: 'b1', label: 'Sandbox · West Bench', ...benchFront(W, W.waystones[0]) });
    expect(travelMenu(save({ travel: { 'bench:sandbox:b2': true } }), 'sandbox', W).map((r) => r.id)).toEqual(['b2', 'jetty']);
  });
  const open = (o) => ({ walkable: () => true, regions: [{ id: 'village', name: 'Sprout Village' }], waystones: [], spawns: {}, ...o });
  test('home adds the Great Tree last, any other land its jetty', () => {
    const home = open({ waystones: [{ id: 'b1', name: 'Shellby\'s Bench', region: 'village', x: 5, z: 5, facing: 0 }], spawns: { tree: { x: 0, z: 13, facing: Math.PI } } });
    expect(travelMenu(save({ travel: { 'bench:home:b1': true } }), 'home', home)).toEqual([
      { id: 'b1', label: 'Sprout Village · Shellby\'s Bench', x: 5, z: 5 + BENCH_FRONT, facing: 0 }, { id: 'tree', label: 'The Great Tree', x: 0, z: 13, facing: Math.PI }]);
    expect(travelMenu(save(), 'duskwick', open({ spawns: { jetty: { x: 1, z: 2, facing: 0.5 }, tree: { x: 0, z: 0 } } }))).toEqual([{ id: 'jetty', label: 'The jetty', x: 1, z: 2, facing: 0.5 }]);
  });
  test('a region by its index too, and a bench with neither by its name alone', () => {
    const w = open();
    expect(benchLabel(w, { name: 'A', region: 0 })).toBe('Sprout Village · A');
    expect(benchLabel(w, { name: 'A', region: 'nowhere' })).toBe('A');
  });
  describe('after the main ending', () => {
    const put = (id, o) => { REALMS[id] = { id, name: id, kind: 'overworld', hidden: false, ...o }; };
    beforeAll(() => { put('test_a', { name: 'Test Land', benches: { b2: 'Pool Bench' } }); put('test_hid', { hidden: true }); put('test_den', { kind: 'dungeon' }); });
    afterAll(() => { for (const id of ['test_a', 'test_hid', 'test_den']) delete REALMS[id]; });
    const travel = { ...both, 'bench:test_a:b10': true, 'bench:test_a:b2': true, 'bench:test_hid:b1': true, 'bench:test_den:b1': true, 'bench:gone:b1': true, 'gate:test_a': true };
    test('every found bench of the other open lands follows, as a realm swap to its spawn', () => {
      expect(travelMenu(save({ travel }), 'sandbox', W).some((r) => r.group)).toBe(false);
      const far = travelMenu(save({ travel, flags: { mainEnding: true } }), 'sandbox', W).slice(3);
      expect(far).toEqual([{ id: 'test_a:b2', group: 'other', realm: 'test_a', spawn: 'bench_2', label: 'Test Land · Pool Bench' },
        { id: 'test_a:b10', group: 'other', realm: 'test_a', spawn: 'bench_10', label: 'Test Land · Bench 10' }]);
    });
  });
});

describe('travelBlock / canTravel', () => {
  /** a game with nothing going on, changed by o; enemies: [metres off, has it noticed Pip?, more] each */
  const game = (o = {}, ...enemies) => ({ state: 'play', world: { realm: 'sandbox' }, fight: null, cutscene: null, trans: null, skyScene: null, ...o, ui: { dlg: null, shop: null, menu: null, ...o.ui },
    player: { state: 'normal', grounded: true, frozen: false, glide: null, pos: { x: 3, z: 4 }, ...o.player }, enemies: enemies.map(([d, noticed = false, more], i) => ({ alive: true, noticed, pos: { x: 3 + Math.sin(i) * d, z: 4 + Math.cos(i) * d }, ...more })) });
  const ROWS = [
    ['free', {}, null], ['the map open', { ui: { menu: 'map' } }, null], ['on a bench', { ui: { menu: 'bench' }, player: { state: 'sit' } }, null],
    ['a fight won and winding down', { fight: { phase: 'won' } }, null],
    ['a boss fight', { fight: { phase: 'fight' } }, 'chased'], ['a boss intro', { fight: { phase: 'intro' } }, 'chased'],
    ['a scene', { cutscene: { type: 'scene' } }, 'busy'], ['a dialogue', { ui: { dlg: {} } }, 'busy'], ['the shop', { ui: { shop: {} } }, 'busy'],
    ['another menu', { ui: { menu: 'pause' } }, 'busy'], ['a fade', { trans: {} }, 'busy'], ['the sky ray', { skyScene: {} }, 'busy'], ['the title', { state: 'title' }, 'busy'],
    ['mid-hop', { player: { grounded: false } }, 'air'], ['dizzy', { player: { state: 'dizzy' } }, 'busy'], ['sledding', { player: { state: 'sled' } }, 'busy'],
    ['frozen', { player: { frozen: true } }, 'busy'], ['getting up', { player: { state: 'sit', glide: {} } }, 'busy'],
    ...['under_roots', 'nook', 'sandbox_dungeon', 'sandbox_cottage'].map((realm) => ['in ' + realm, { world: { realm } }, 'indoors']),
    ['at home', { world: {} }, null], ['an unknown realm', { world: { realm: 'nowhere' } }, 'indoors'],
  ];
  for (const [name, o, why] of ROWS) test(`${name}: ${why || 'he can'}`, () => { expect(travelBlock(game(o))).toBe(why); expect(canTravel(game(o))).toBe(why === null); });
  test('chased: a creature that has noticed Pip, or any right beside him, the map open or not; not one that minds its own business farther off', () => {
    const why = (...e) => { const a = travelBlock(game({}, ...e)); expect(travelBlock(game({ ui: { menu: 'map' } }, ...e))).toBe(a); expect(travelBlock(game({ ui: { menu: 'bench' }, player: { state: 'sit' } }, ...e))).toBe(a); return a; };
    expect([why([4]), why([9.9]), why([12, true]), why([23, true]), why([18], [20], [14, true])]).toEqual(Array(5).fill('chased'));
    expect([why([10.5]), why([15], [16], [18], [21], [24]), why([25, true])]).toEqual([null, null, null]);
    expect([why([5, true, { alive: false }]), why([5, true, { removed: true }])]).toEqual([null, null]);
    const mimic = { ai: { hooks: { anchored: () => true } } };
    expect([why([5, false, { roost: 3 }]), why([5, false, mimic]), why([5, true, mimic])]).toEqual([null, null, 'chased']);   // (asleep, or in disguise)
    expect(CHASE.seen).toBeGreaterThan(TA.forget);   // (it gives up beyond that: js/entities.js)
  });
  test('every kind of realm is decided, and each reason has its line', () => {
    expect([...TRAVEL_KINDS].sort()).toEqual(['cavern', 'floating', 'overworld', 'sea', 'sky']);
    expect(t('ui.travel.no.chased')).toBe('Not while something\'s chasing you.');
    expect(t('ui.travel.no.indoors')).toBe('Not from in here.');
    for (const k of ['air', 'busy']) expect(t('ui.travel.no.' + k)).not.toBe('ui.travel.no.' + k);
  });
});

describe('waking up', () => {
  // js/combat.js loads js/core.js, which needs a window (as in tests/dungeon-realm.test.js)
  const NAMES = ['window', 'location'];
  let before = [], wakeSpot;
  beforeAll(async () => {
    before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
    if (!globalThis.location) globalThis.location = { search: '' };
    if (!globalThis.window) globalThis.window = {};
    ({ wakeSpot } = await import('../js/combat.js'));
  });
  afterAll(() => { for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } });
  test('in front of the last bench of this land; before one, or with a bench it lacks, at the arrival spawn', () => {
    const b2 = benchFront(W, W.waystones[1]), at = (flags) => wakeSpot(W, save({ flags }));
    expect(at({ 'wake:sandbox': 2 })).toEqual({ ...b2, spawn: 'bench_2', toast: 'Pip woke up by the bench.' });
    expect(at({})).toMatchObject({ x: 0, z: 29, spawn: 'jetty', toast: 'Pip woke up on the jetty.' });
    expect(at({ 'wake:other': 2 }).x).toBe(0);
    expect(at({ 'wake:sandbox': 9 }).x).toBe(0);
    expect(wakeSpot(W).x).toBe(0);
  });
  test('a land he arrives in by boat: on the jetty', () => {
    REALMS.test_isle = { id: 'test_isle', name: 'Test Isle', kind: 'overworld', arrive: 'jetty' };
    try { expect(wakeSpot({ realm: 'test_isle', spawns: { jetty: { x: 3, z: 4, facing: 1, name: 'jetty' } } }, save())).toEqual({ x: 3, z: 4, facing: 1, spawn: 'jetty', toast: 'Pip woke up on the jetty.' }); } finally { delete REALMS.test_isle; }
  });
  test('home always wakes him by the Great Tree, whatever the save says', () => {
    const home = { realm: 'home', spawn: { x: 0, z: 13 }, waystones: [{ id: 'b1', x: 5, z: 5, facing: 0 }] }, S = save({ flags: { 'wake:home': 1 } });
    expect(wakeBench(S, home)).toBeNull();
    expect(wakeSpot(home, S)).toEqual({ x: 0, z: 13, facing: Math.PI, spawn: null, toast: 'Pip woke up by the Great Tree.' });
  });
});
