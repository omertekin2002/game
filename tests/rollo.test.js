// Sir Rollo (S-061a; docs/roadmap/bible/creatures.md#boss-rollo): his def, his hall (js/boss/arena.js, js/realms/recipes/dungeon.js
// bossHall), where a knock sends him, where his pebbles land, his code model, and what a calmed boss without a rematch does.
// Run with `bun test`; the in-page `bosses` suite (js/debug/tests/bosses.js) fights him.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import * as THREE from 'three';
import { generateRealm, REALMS } from '../js/realms/index.js';
import { plateDown } from '../js/dungeon-puzzle.js';
import { HALL_IN, alongPath, arrowLine, entered, holdIn, knockPath, offPlates, plateGap, wallAhead } from '../js/boss/arena.js';
import { matchFlag } from '../js/content/flags.js';
import { has, t as text } from '../js/text/index.js';
import { freshState } from '../js/save.js';
import { test as condTest } from '../js/cond.js';
import ROOTS from '../js/realms/dungeons/under_roots.js';

const KEY = 'under_roots:rollo', NAMES = ['window', 'location'];
let before = [], BOSS_DEFS, BOSS_MODS, scenes, data, pebbleSpots, PEBBLES, SULK_GAP, models, namedNodes;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  ({ BOSS_DEFS, BOSS_MODS } = await import('../js/boss/defs.js'));
  ({ pebbleSpots, PEBBLES, SULK_GAP } = await import('../js/boss/rollo.js'));
  scenes = await import('../js/scenes.js');
  data = await import('../js/data.js');
  models = await import('../js/models.js');
  ({ namedNodes } = await import('../js/bosses.js'));
});
afterAll(() => { for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } });

describe('the def', () => {
  test('the step\'s numbers, word for word', () => {
    const d = BOSS_DEFS[KEY];
    expect(d).toMatchObject({ id: KEY, name: 'Sir Rollo', title: 'Tunnel-Flattener of Under the Roots', kind: 'puzzle', model: 'boss_rollo', height: 1.3, r: 1.2, keepOut: 1.7, room: 2.6,
      hp: 44, enrageAt: 0.5, cool: [1.6, 2.6], coolP2: [1.2, 2.0], arena: { anchor: 'rollo', shape: 'rect', seal: 'vines' }, sulkAt: [0.75, 0.5, 0.25],
      phases: [{ below: 1, table: [['roll', 45], ['pebbles', 35]] }, { below: 0.5, table: [['roll', 40], ['pebbles', 30]] }],
      moves: { roll: { wind: 0.8, lock: 0.4, speed: 8, open: 1.2, dmg: 1 }, pebbles: { wind: 1, fall: 0.3, r: 1, n: 3, nP2: 5, recover: 0.8, dmg: 1 }, sulk: { timeout: 12, knock: 3, knockC: 5, plateDizzy: 3, dmg: 0 } } });
    // his contact width while he rolls: 2.4 + Pip's 0.64 + 0.3
    expect(2 * (d.r + 0.32 + 0.15)).toBeCloseTo(3.34, 9);
    expect(Object.keys(BOSS_MODS[KEY].states).sort()).toEqual(['pebbleFall', 'pebbleWind', 'plated', 'recover', 'roll', 'rollWind', 'stunned', 'sulk', 'walk']);
    expect(d.realm in REALMS).toBe(true);
  });
  test('his handover: handover-rollo, three lines, the door to the Heartwood and rolloCalm; each text is there', () => {
    const d = BOSS_DEFS[KEY], sc = scenes.getScene('handover-rollo');
    expect(d.handover.reward).toEqual({ open: 'r8:D1', flag: 'rolloCalm' });
    expect(sc).toMatchObject({ title: 'Nobody Said Stop', cast: { rollo: 'boss:' + KEY }, skippable: true, replay: true, when: ['boss:' + KEY, '!flag:handover:' + KEY] });
    expect(sc.steps.filter((s) => s.say).map((s) => text(s.t))).toEqual(['Oh. Ohh. Am I upside down? I\'m upside down.', 'Forty years I\'ve rolled these tunnels flat. Nobody told me to stop, so I didn\'t.',
      'You\'re telling me to stop? Oh, thank goodness. My knees. All fourteen of them.']);
    // his three marks in the save in one go; then the look at the door, which a quit may cut short
    const i = sc.steps.findIndex((s) => s.flag === 'handover:' + KEY);
    expect(sc.steps.slice(i, i + 3)).toEqual([{ flag: 'handover:' + KEY }, { emit: 'open', id: 'r8:D1' }, { flag: 'rolloCalm' }]);
    expect(sc.steps.slice(i + 3).every((s) => s.wait || s.shot)).toBe(true);
    expect(has(ROOTS.entities['r8:D1'].opened)).toBe(true);
    // what he says sitting: until the jetty stands, and from then on (S-067), when it is also the first thing he says as he is woken
    const said = (S, l) => l.filter((q) => condTest(S, q.when)).map((q) => text(q.t)), jetty = 'I\'m rolling Digby\'s tunnels now. He asked nicely. Nobody\'s ever asked nicely.';
    expect([said({ flags: { jettyOpen: true } }, d.after.talk), said({ flags: {} }, d.after.wake), said({ flags: { jettyOpen: true } }, d.after.wake)]).toEqual([[jetty], [], [jetty]]);
    expect(said({ flags: {} }, d.after.talk).join()).toBe('Forty years of rolling, and all anybody had to say was \'stop\'. ...Nobody did, you know. Not once.');
    expect(['sulk', 'unsulk', 'hint.roll', 'hint.pebbles', 'hint.sulk', 'hint.plate'].filter((k) => !has('home.rollo.' + k))).toEqual([]);
    expect(matchFlag('rolloCalm')).toMatchObject({ key: 'rolloCalm', kind: 'story' });
  });
  test('S-061b: his plushie, his rematch and the flag that brings him up at home, word for word', () => {
    const d = BOSS_DEFS[KEY];
    expect(d.plushie).toMatchObject({ key: KEY, name: 'Sir Rollo plushie', price: 100, when: 'boss:' + KEY,
      desc: 'Rolls off the shelf if you look away. Stitched by Miso.', got: 'A Sir Rollo plushie! He\'s curled up. He\'ll uncurl when he trusts you~' });
    expect([d.plushie.desc, d.plushie.got]).toEqual(['desc', 'got'].map((k) => text('home.npc.miso.plush.rollo.' + k)));   // (Miso's lines: the `~` is hers)
    expect(d.rematch).toEqual({ hpK: 1.25, enrage: 0.75, gems: 60, verb: 'Wake' });
    expect(d.from).toBe('wennaAwake');
    expect(matchFlag(d.from)).toMatchObject({ kind: 'story' });
  });
  test('S-061b: his armour is shut while he walks and rolls, never while he is open to the sword or sulks', () => {
    const d = BOSS_DEFS[KEY];
    expect(d.guard).toEqual(['walk', 'rollWind', 'roll']);
    for (const s of d.guard) expect(Object.keys(BOSS_MODS[KEY].states)).toContain(s);
    expect(has('home.rollo.hint.armour')).toBe(true);
  });
});

describe('his hall', () => {
  const W = generateRealm('under_roots'), A = W.arenas.rollo, C = W.dungeon;
  test('he lives in Under the Roots, and nowhere else is there a hall of his', () => {
    expect(BOSS_DEFS[KEY].realm).toBe('under_roots');
    expect(ROOTS.boss).toBe(BOSS_DEFS[KEY].arena.anchor);
    expect(Object.keys(W.arenas)).toEqual(['rollo']);
    expect(ROOTS.entities[BOSS_DEFS[KEY].handover.reward.open]).toMatchObject({ when: 'boss' });
  });
  test('W.arenas.rollo: the floor between the walls, his spot, the way in and the tile before it, three pit-plates', () => {
    const E = C.ents;
    expect(A).toMatchObject({ shape: 'rect', x: E['r8:M1'].x, z: E['r8:M1'].z, h: 0, room: 'r8', r: 15 });
    expect([A.x1 - A.x0, A.z1 - A.z0]).toEqual([38, 30]);
    expect(A.door).toMatchObject({ id: 'r7:B1', x: E['r7:B1'].x, z: E['r7:B1'].z, nx: 0, nz: 1 });
    expect(A.entAng).toBeCloseTo(Math.atan2(A.door.x - A.x, A.door.z - A.z), 9);
    expect(A.outside).toEqual({ x: A.door.x, z: A.door.z - 2 });
    expect(W.walkable(A.outside.x, A.outside.z)).toBe(true);
    expect(A.plates.map((p) => p.id)).toEqual(['r8:P1', 'r8:P2', 'r8:P3']);
    // its bounds are the floor's: walkable just inside, a wall just outside
    for (const [x, z, on] of [[A.x0 + 0.1, A.z, true], [A.x0 - 0.1, A.z, false], [A.x1 - 0.1, A.z, true], [A.x1 + 0.1, A.z, false], [A.x, A.z0 + 0.1, true], [A.x, A.z0 - 0.1, false], [A.x, A.z1 - 0.1, true], [A.x, A.z1 + 0.1, false]]) expect({ x, z, on: W.walkable(x, z) }).toEqual({ x, z, on });
  });
  test('a dungeon with an M but no `boss` name has no arena', () => { expect(generateRealm('sandbox_dungeon').arenas).toEqual({}); });
  test('the fight starts two tiles in, wherever he goes from there; not in the doorway, not in the next room', () => {
    const { x, z } = A.door, at = (dx, dz) => entered(A, x + dx, z + dz);
    expect([at(0, 0), at(0, 2), at(0, HALL_IN - 0.05), at(0, HALL_IN), at(-2, HALL_IN), at(20, 25)]).toEqual([false, false, false, true, true, true]);
    expect(HALL_IN).toBe(4);   // the doorway's half tile, the first tile, and half of the second: the middle of the second
    expect(entered(A, C.ents['r9:I1'].x, C.ents['r9:I1'].z)).toBe(false);
    // a round arena as it always was: 2.5 m inside its ring
    const ring = { x: 10, z: -4, r: 14 };
    expect([entered(ring, 10 + 11.49, -4), entered(ring, 10 + 11.51, -4)]).toEqual([true, false]);
  });
  test('nothing but its boss presses a pit-plate', () => {
    const P = C.ents['r8:P1'];
    expect(P.kind).toBe('pitplate');
    expect(plateDown(P, { x: P.x, y: P.y, z: P.z }, [{ x: P.x, z: P.z }])).toBe(false);
    expect(plateDown({ ...P, kind: 'holdplate' }, null, [{ x: P.x, z: P.z }])).toBe(true);
  });
});

describe('a knock', () => {
  const A = { shape: 'rect', x0: 0, z0: 0, x1: 20, z1: 10, plates: [{ id: 'p', x: 15, z: 5 }] }, S = 0, E = Math.PI / 2, M = 0.8;
  test('3 m along the swing, 5 m for the chop', () => {
    expect(knockPath(A, 5, 3, E, 3, M, 1.2)).toEqual({ pts: [[5, 3], [8, 3]], len: 3, plate: null });
    expect(knockPath(A, 5, 3, E, 5, M, 1.2).pts.at(-1)[0]).toBeCloseTo(10, 9);
  });
  test('off a wall as a mirror sends it, the whole length kept; out of a corner', () => {
    const p = knockPath(A, 5, 8.2, S, 3, M, 1.2);           // 1 m to the wall's 0.8 m margin, then 2 m back
    expect(p.pts.map((q) => q.map((v) => +v.toFixed(6)))).toEqual([[5, 8.2], [5, 9.2], [5, 7.2]]);
    const d = knockPath(A, 5, 8.2, Math.PI / 4, 3, M, 1.2);
    expect(d.pts).toHaveLength(3);
    expect(d.pts[2][0]).toBeCloseTo(5 + 3 * Math.SQRT1_2, 9);
    expect(d.pts[2][1]).toBeCloseTo(9.2 - (3 * Math.SQRT1_2 - 1), 9);
    const c = knockPath(A, 1.3, 1.3, Math.PI + Math.PI / 4, 3, M, 1.2).pts.at(-1);
    expect(c[0]).toBeCloseTo(c[1], 6);
    expect(c[0]).toBeGreaterThan(1.3);
    // never out of the hall, whatever the way
    for (let i = 0; i < 400; i++) for (const [x, z] of knockPath(A, 0.8 + (i % 19), 0.8 + (i % 8), i * 0.37, i % 2 ? 3 : 5, M, 0.01).pts) expect(x >= 0.8 - 1e-6 && x <= 19.2 + 1e-6 && z >= 0.8 - 1e-6 && z <= 9.2 + 1e-6).toBe(true);
  });
  test('into a pit-plate: it stops where its centre comes within 1.2 m of the plate\'s, and only then', () => {
    const p = knockPath(A, 12, 5, E, 3, M, 1.2);
    expect(p.plate.id).toBe('p');
    expect(p.len).toBeCloseTo(1.8, 9);
    expect(knockPath(A, 12, 6.3, E, 3, M, 1.2).plate).toBeNull();    // it passes 1.3 m off
    expect(knockPath(A, 12, 6.1, E, 5, M, 1.2).plate.id).toBe('p');  // 1.1 m off
    expect(knockPath(A, 11, 5, E, 2.5, M, 1.2).plate).toBeNull();    // short of it
    expect(knockPath(A, 15.5, 5, -E, 3, M, 1.2)).toMatchObject({ len: 0, plate: { id: 'p' } });   // on it already
  });
  test('alongPath follows the turns', () => {
    const pts = [[0, 0], [0, 2], [3, 2]];
    expect(alongPath(pts, 1)).toMatchObject({ x: 0, z: 1, dx: 0, dz: 1 });
    expect(alongPath(pts, 3)).toMatchObject({ x: 1, z: 2, dx: 1, dz: 0 });
    expect(alongPath(pts, 9)).toMatchObject({ x: 3, z: 2 });
  });
  test('holdIn and wallAhead agree: a run to the wall ends where the wall holds him', () => {
    for (let i = 0; i < 100; i++) {
      const a = i * 0.71, d = wallAhead(A, 7, 4, Math.sin(a), Math.cos(a), 1.2), p = { x: 7 + Math.sin(a) * d, z: 4 + Math.cos(a) * d };
      expect(d).toBeGreaterThan(0);
      const q = { x: 7 + Math.sin(a) * (d + 0.01), z: 4 + Math.cos(a) * (d + 0.01) };
      expect(holdIn(A, q, 1.2)).toBeGreaterThan(0);
      const r = { ...p }; holdIn(A, r, 1.2);
      expect(Math.hypot(r.x - p.x, r.z - p.z)).toBeLessThan(1e-9);
    }
  });
});

describe('the arrow', () => {
  const A = { shape: 'rect', x0: 0, z0: 0, x1: 20, z1: 10, plates: [{ id: 'p', x: 15, z: 5 }] }, E = Math.PI / 2, M = 0.8, BARE = 0.92, MIN = 1.4;
  const run = (pts, from) => pts.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0) - from;
  test('into a plate it ends on the plate\'s middle and is never shorter than its head, however near the ball lies', () => {
    for (let d = 0; d <= 4.1; d += 0.05) for (const side of [0, 0.5, -1.1]) {
      const path = knockPath(A, 15 - d, 5 + side, E, 3, M, 1.2);
      if (!path.plate) continue;
      const L = arrowLine(path, E, BARE, MIN);
      expect(L.pts.at(-1)).toEqual([15, 5]);
      expect(run(L.pts, L.from)).toBeGreaterThanOrEqual(MIN - 1e-9);
      expect(L.from).toBeLessThanOrEqual(BARE);
    }
  });
  test('anywhere else it is the path, its first 0.92 m bare', () => {
    const path = knockPath(A, 5, 3, E, 3, M, 1.2);
    expect(arrowLine(path, E, BARE, MIN)).toEqual({ pts: path.pts, from: BARE });
  });
});

describe('off a plate', () => {
  const W = generateRealm('under_roots'), A = W.arenas.rollo;
  test('from anywhere in his hall there is a spot near by where no plain knock ends in a plate, and the way to it does not lead past Pip', () => {
    expect(SULK_GAP).toBeGreaterThanOrEqual(1.2 + 3);
    for (let i = 0; i < 300; i++) {
      const x = A.x0 + 1.2 + (i * 7.31) % 35.6, z = A.z0 + 1.2 + (i * 3.77) % 27.6, pip = { x: x + 2 * Math.sin(i), z: z + 2 * Math.cos(i) }, q = offPlates(A, x, z, SULK_GAP + 0.1, 1.2, pip);
      expect(q).not.toBeNull();
      expect(plateGap(A, q[0], q[1])).toBeGreaterThanOrEqual(SULK_GAP);
      expect(Math.hypot(q[0] - x, q[1] - z)).toBeLessThan(2 * SULK_GAP);
      if (plateGap(A, x, z) >= SULK_GAP + 0.1) expect(q).toEqual([x, z]);
      else if (Math.hypot(q[0] - x, q[1] - z) > 0.6) { const a = Math.atan2(q[0] - x, q[1] - z) - i; expect(Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))).toBeGreaterThan(0.79); }
      for (let k = 0; k < 16; k++) expect(knockPath(A, q[0], q[1], (k / 16) * 2 * Math.PI, 3, 0.8, 1.2).plate).toBeNull();
    }
  });
  test('a hall without plates: where he is', () => { expect(offPlates({ x0: 0, z0: 0, x1: 9, z1: 9 }, 4, 4, 4, 1)).toEqual([4, 4]); });
});

describe('the pebbles', () => {
  const A = { shape: 'rect', x0: 0, z0: 0, x1: 38, z1: 30 };
  test('three, 2 to 7 m from Pip, none within 1.6 m of him; five in phase 2, one of them right on him; all on the floor, apart', () => {
    const spots = [[19, 15], [1.2, 1.2], [37, 29], [1, 15]];
    for (let i = 0; i < 200; i++) {
      const p = { x: spots[i % 4][0], z: spots[i % 4][1] }, b = { x: p.x + 3, z: p.z };
      const one = pebbleSpots(A, p, b, 3, false), two = pebbleSpots(A, p, b, 5, true), d = (q) => Math.hypot(q.x - p.x, q.z - p.z);
      expect([one.length, two.length]).toEqual([3, 5]);
      for (const q of one) { expect(d(q)).toBeGreaterThanOrEqual(PEBBLES.near - 1e-9); expect(d(q)).toBeLessThanOrEqual(PEBBLES.far + 1e-9); expect(d(q)).toBeGreaterThan(PEBBLES.clear); }
      expect(two.filter((q) => d(q) < 1e-9)).toHaveLength(1);
      expect(two.filter((q) => d(q) < PEBBLES.clear)).toHaveLength(1);
      for (const q of [...one, ...two]) if (d(q) > 1e-9) expect(q.x >= 1 && q.x <= 37 && q.z >= 1 && q.z <= 29).toBe(true);
    }
  });
});

describe('his model', () => {
  test('at most 4,000 triangles; 2.4 m long, his dome 1.3 m high, on the floor; the ball 1.6 m; the brief\'s nodes', () => {
    const def = models.bossDef('rollo'), box = {};
    let tris = 0;
    for (const p of def.parts) { const g = p.built.geo; tris += g.attributes.position.count / 3; g.computeBoundingBox(); box[p.name] = g.boundingBox; }
    expect(tris).toBeLessThanOrEqual(4000);
    expect(def.parts.map((p) => p.name)).toEqual(expect.arrayContaining(['bands', 'head', 'feelerL', 'feelerR', 'plume', 'ball']));
    const own = def.parts.filter((p) => !['ball', 'roots', 'plume', 'feelerL', 'feelerR'].includes(p.name)).map((p) => box[p.name]);
    const z0 = Math.min(...own.map((b) => b.min.z)), z1 = Math.max(...own.map((b) => b.max.z)), y0 = Math.min(...own.map((b) => b.min.y)), y1 = Math.max(...own.map((b) => b.max.y));
    expect(z1 - z0).toBeGreaterThan(2.3); expect(z1 - z0).toBeLessThan(2.55);
    expect(Math.abs(y0)).toBeLessThan(0.03); expect(y1).toBeGreaterThan(1.25); expect(y1).toBeLessThan(1.45);
    expect(box.plume.max.y).toBeGreaterThan(1.8);
    expect(models.ROLLO_BALL).toBe(0.8);
    expect(box.ball.min.y).toBeGreaterThan(-0.06);
  });
  test('a GLB\'s nodes are found by the brief\'s names, the first of each, with their place at rest', () => {
    const six = ['bands', 'head', 'feelerL', 'feelerR', 'plume', 'ball'], root = new THREE.Group(), wrap = new THREE.Group();
    root.add(wrap);
    six.forEach((name, i) => { const o = new THREE.Mesh(); o.name = name; o.position.set(0, i, 0.1 * i); wrap.add(o); });
    const twin = new THREE.Mesh(); twin.name = 'ball'; root.add(twin);
    const n = namedNodes(root);
    expect(Object.keys(n)).toEqual(six);
    expect([n.ball === wrap.children[5], n.ball.userData.rest.toArray()]).toEqual([true, [0, 5, 0.5]]);
    expect(typeof BOSS_MODS[KEY].pose).toBe('function');
    for (const id of ['woods', 'peaks', 'shores']) expect(BOSS_MODS[id].pose).toBeUndefined();   // (their GLBs are posed as a whole, as ever)
  });
  test('the Catchers and unknown keys keep their rigs', () => {
    expect(models.bossDef('woods').parts.map((p) => p.name)).toContain('armL');
    expect(models.bossDef('test_boss').parts).toHaveLength(models.bossDef('peaks').parts.length);
  });
});

describe('once calmed (S-045)', () => {
  const S = (o = {}) => ({ ...freshState(1), bosses: { [KEY]: true }, ...o });
  test('he sits until Pip leaves his dungeon, then naps there; with no rematch in his def nothing wakes him', () => {
    const { rematch } = data, d = BOSS_DEFS[KEY], s = S({ flags: { ['handover:' + KEY]: true } });
    expect([rematch.sits(s, KEY), rematch.naps(s, KEY)]).toEqual([true, false]);
    expect(rematch.napOnLeave(s, 'home')).toEqual([]);
    expect(rematch.napOnLeave(s, d.realm)).toEqual([KEY]);
    expect(s.flags['nap:' + KEY]).toBe(true);
    expect([rematch.sits(s, KEY), rematch.naps(s, KEY), rematch.available(s, KEY)]).toEqual([false, true, !!d.rematch]);
  });
  test('leaving before the handover was read changes nothing: Talk still plays it', () => {
    const { rematch } = data, s = S({ flags: {} });
    expect(rematch.napOnLeave(s, BOSS_DEFS[KEY].realm)).toEqual([]);
    expect(rematch.sits(s, KEY)).toBe(true);
  });
  test('the Catchers never nap this way, nor a boss still to be met', () => {
    const { rematch } = data;
    expect(rematch.naps({ ...freshState(1), bosses: { woods: true }, flags: { 'nap:woods': true } }, 'woods')).toBe(false);
    expect(rematch.naps({ ...freshState(1), flags: { ['nap:' + KEY]: true } }, KEY)).toBe(false);
  });
});
