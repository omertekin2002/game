// A land's finds (S-086a, S-086b, js/realms/isle-finds.js; docs/roadmap/bible/atlas-isles.md#duskwick-finds): where Duskwick's benches, chests, keepsakes, Hollow doors,
// root-gate and gates came to lie, that nothing else moved for them, what one gets to and with which tool, and what the prize chests hold. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import * as THREE from 'three';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { LAGOON } from '../js/realms/recipes/lagoon.js';
import { duskwickFinds } from '../js/realms/duskwick/finds.js';
import { CHEST_GEMS, PASSES, isleFinds } from '../js/realms/isle-finds.js';
import { attachPost, decoCovered } from '../js/world-post.js';
import { shapeDist } from '../js/world-collide.js';
import { graphFromLand, solve, walkFaults } from '../js/progress-graph.js';
import { ABILITIES } from '../js/abilities.js';
import { GATES } from '../js/gates.js';
import { CHEST_PRIZES, prizeIn, prizeLines } from '../js/content/prizes.js';
import { KEEPSAKES } from '../js/content/keepsakes.js';
import { ITEMS, count, give, item, journalItems } from '../js/items.js';
import { freshState, loadSave } from '../js/save.js';
import { CFG, secrets } from '../js/data.js';
import { portalState } from '../js/portals.js';
import { plaqueOf } from '../js/shelves.js';
import { travelMenu } from '../js/travel.js';
import { has as hasText, t } from '../js/text/index.js';
import { ROCK_SOLID, GATE_SOLID, BENCH_FRONT } from '../js/world-const.js';
import { GATE_MODELS, KEEP_MODELS, LOOK_KEYS, acornModel, bedModel, gateModel, lookModel, prizeBuilt, rockModel } from '../js/props-finds.js';
import { letterRow, letterText } from '../js/content/letters.js';
import { inView, vista } from '../js/vistas.js';
import { BED_SOLID, LOOK_SOLID } from '../js/world-const.js';
import { TOWER, towerR } from '../js/realms/props/duskwick-tower.js';
import { CHEST, chestParts, lamplighterChestParts, secretModel } from '../js/props.js';
import { ROOT_DOOR } from '../js/props-kit.js';
import { STATS } from '../js/realms/stats.js';

const F = duskwickFinds(LAGOON), W = generateRealm('duskwick'), BARE = generateRealm('duskwick', { postPasses: false });
/** the land as it is played: its finds solid */
const P = generateRealm('duskwick'); attachPost(P);
const far = (q, [x, z]) => Math.hypot(q.x - x, q.z - z), id = (n) => 'duskwick:' + n;
const chest = (n) => W.chests.find((c) => c.id === id('c' + n)), gate = (n) => W.gates.find((g) => g.id === n);
const ahead = (q, d, u = 0, yaw = q.rot ?? q.facing) => [q.x + Math.sin(yaw) * d + Math.cos(yaw) * u, q.z + Math.cos(yaw) * d - Math.sin(yaw) * u];
const tris = (b) => (b.geo.index ? b.geo.index.count : b.geo.attributes.position.count) / 3;
const box = (g) => { g.computeBoundingBox(); return g.boundingBox; };

describe('where they lie', () => {
  test('each within its radius of the atlas\'s anchor (atlas-isles.md, steps/M09-M12.md S-086a)', () => {
    const C = W.sites.coralCupboard;
    const want = { b1: [-2, 97, 2], b2: [24, -26, 4], b3: [80, -88, 4], b4: [-108, -44, 4], b5: [126, 30, 4], c1: [-138, -34, 10], c2: [-86, -58, 5], c3: [C.x, C.z, 4], c4: [20, -32, 6], c5: [-46, 112, 6], c6: [160, -98, 3], c7: [98, -176, 4],
      c8: [150, 70, 8], c9: [-104, -66, 8], c10: [120, 4, 8], k1: [131, -130, 4], k2: [-8, 82, 2], k3: [-156, -15, 4], k4: [138.5, 41.5, 2], hollow1: [-96, 4, 8], hollow2: [128, 92, 8], rootgate: [52, -112, 6], 'tide-1': [-24, 156, 6], 'star-1': [170, 80, 8] };
    const at = Object.fromEntries([...W.waystones, ...W.chests, ...W.secrets, ...W.portals.filter((p) => p.piece), ...W.rootGates, ...W.gates].map((q) => [q.id.replace('duskwick:', ''), q]));
    for (const [k, [x, z, r]] of Object.entries(want)) expect([k, at[k] !== undefined, far(at[k], [x, z]) <= r]).toEqual([k, true, true]);
  });
  test('the ids, in order, as the save and the stats have them', () => {
    expect(W.waystones.map((b) => b.id)).toEqual(['b1', 'b2', 'b3', 'b4', 'b5']);
    expect(W.chests.map((c) => c.id)).toEqual(Array.from({ length: 10 }, (_, i) => id('c' + (i + 1))));
    expect(W.secrets.map((k) => k.id)).toEqual(['k1', 'k2', 'k3', 'k4'].map(id));
    expect(W.gates.map((g) => [g.id, g.type])).toEqual([['tide-1', 'tide_stone'], ['hook-1', 'hookbloom'], ['dig-1', 'soft_earth'], ['dig-2', 'soft_earth'], ['thorn-1', 'thornglass'], ['star-1', 'star_door'], ['gap-1', 'gap'], ['dark-1', 'dark_mouth'], ['dark-2', 'dark_mouth']]);
    expect(W.rootGates.map((g) => g.id)).toEqual(['duskwick:rootgate']);
    expect(STATS.duskwick).toMatchObject({ chests: W.chests.map((c) => c.id), keepsakes: W.secrets.map((k) => k.id), benches: W.waystones.map((b) => `bench:duskwick:${b.id}`) });
    expect(STATS.duskwick.chestGems).toEqual(Object.fromEntries([1, 2, 3, 5, 8, 9, 10].map((n) => [id('c' + n), 30])));
  });
  test('the same every time, and nothing of the land moves for them: heights, walk and reach, props, spawns; one bush goes for the root-gate', () => {
    const again = generateRealm('duskwick'), list = (w) => JSON.stringify([w.waystones, w.chests.map(({ solid, ...c }) => c), w.secrets, w.curios, w.gates, w.rocks, w.rootGates, w.portals, w.acorns, w.vistas, w.bottles, w.logs, w.sites]);
    expect(list(again)).toBe(list(W));
    for (const k of ['H', 'reg', 'walk', 'reach', 'splatA', 'splatB']) expect([k, Buffer.compare(Buffer.from(W[k].buffer), Buffer.from(BARE[k].buffer))]).toEqual([k, 0]);
    expect(W.props.length).toBe(BARE.props.length); expect(W.deco.length).toBe(BARE.deco.length);
    const gone = W.props.filter((p, i) => p.removed && !BARE.props[i].removed);
    expect(gone.map((p) => p.type)).toEqual(['bush']);
    expect(far(gone[0], ahead(W.rootGates[0], ROOT_DOOR.face + 1))).toBeLessThan(3);
    expect(W.colliders.some((c) => c.prop === gone[0])).toBe(false);
    expect(W.colliders.length).toBe(BARE.colliders.length - 1);
    for (const s in BARE.spawns) if (s !== 'rootgate') expect([s, W.spawns[s]]).toEqual([s, BARE.spawns[s]]);
  });
  test('a pass on a stream of its own: left out, the others lie where they lay (but what hangs on it)', () => {
    expect(PASSES.map(([name, c]) => [name, c])).toEqual([['placeIsleBenches', 1], ['placeIsleChests', 3], ['placeIsleKeepsakes', 5], ['placeIsleHollowDoors', 15], ['placeIsleRootGate', 17], ['placeIsleGates', 23],
      ['placeIsleAcorns', 7], ['placeIsleVistas', 9], ['placeIsleBottle', 11], ['placeIsleLogs', 13], ['placeIsleSites', 19], ['placeIsleCurios', 21], ['placeIslePeople', 25], ['placeIsleFill', 29], ['placeIsleStories', 7]]);   // (S-086b's after S-086a's: an acorn lies under the root-gate, a log behind the star door)
    const w = generateRealm('duskwick', { placeIsleKeepsakes: false });
    expect([w.secrets || [], w.waystones, w.chests.map((c) => [c.x, c.z]), w.rootGates]).toEqual([[], W.waystones, W.chests.map((c) => [c.x, c.z]), W.rootGates]);
    const v = generateRealm('duskwick', { placeIsleAcorns: false, placeIsleVistas: false });
    expect([v.acorns || [], v.vistas || [], v.bottles, v.logs, v.chests.length]).toEqual([[], [], W.bottles, W.logs, 10]);
    const g = generateRealm('duskwick', { placeIsleChests: false });
    expect([g.chests, g.waystones, g.gates.map((q) => q.id)]).toEqual([[], W.waystones, ['tide-1', 'star-1', 'dark-1', 'dark-2']]);
  });
  test('an anchor with no good ground left fails, naming the find', () => {
    const w = generateRealm('duskwick', { postPasses: false });
    const G = { ...F, benches: [], keepsakes: [], hollows: [], gates: [], acorns: [], vistas: [], chests: [{ n: 1, at: [-8, 60], r: 3 }] };   // (the lagoon)
    expect(() => isleFinds(w, G, { placeIsleRootGate: false })).toThrow("no good ground within 3 m of duskwick:c1's anchor (-8, 60)");
  });
});

describe('the benches', () => {
  test('b1 on Wick Square with its back to the south rail, the others on the ground and off the paths; each looks at its region\'s landmark, with room to stand up', () => {
    const sees = { b1: 'wickhaven', b2: 'towerhead', b3: 'towerhead', b4: 'embersands', b5: 'coralsteps' };
    for (const b of W.waystones) {
      const [lx, lz] = LAGOON.landmarks[sees[b.id]];
      expect([b.id, b.region, W.regions[W.regionAt(b.x, b.z)].id]).toEqual([b.id, sees[b.id], sees[b.id]]);
      expect(b.facing).toBeCloseTo(Math.atan2(lx - b.x, lz - b.z), 3);
      expect([b.id, W.bridgeAt(b.x, b.z) !== null, b.id === 'b1' || W.pathDAt(b.x, b.z) >= 2.5]).toEqual([b.id, b.id === 'b1', true]);
      const s = W.spawns['bench_' + b.id[1]];
      expect(far(s, ahead(b, BENCH_FRONT))).toBeLessThan(0.05);
      expect([b.id, P.walkable(s.x, s.z), P.isReached(P.reach, s.x, s.z, false)]).toEqual([b.id, true, true]);
      expect(P.collidersSome(s.x, s.z, 0.4, (c) => c.body !== false && !c.level && shapeDist(c, s.x, s.z) < 0.4)).toBe(false);
    }
  });
  test('they have their names where another land is loaded, and rows in the seated card', () => {
    expect(REALMS.duskwick.benches).toEqual(Object.fromEntries(W.waystones.map((b) => [b.id, b.name])));
    const S = freshState(CFG.seed);
    for (const b of W.waystones) S.travel['bench:duskwick:' + b.id] = true;
    expect(travelMenu(S, 'duskwick', W).map((r) => r.label)).toEqual(['Wickhaven · Jetty Bench', 'Tower Head · Knoll Bench', 'Tower Head · Tower Bench', 'Ember Sands · Pool Bench', 'Coral Steps · Fan Bench', 'The jetty']);
  });
});

describe('the chests', () => {
  test('30 gems each but in the three that hold a prize; the Lamplighters\' look; one Use record each', () => {
    expect(CHEST_GEMS).toBe(30);
    for (const c of W.chests) {
      expect([c.id, c.kind, c.look, c.amount]).toEqual([c.id, 'coins', 'lamplighter', prizeIn(c.id) ? 0 : 30]);
      expect(W.interact.filter((i) => i.kind === 'chest' && i.chest === c)).toHaveLength(1);
      expect(P.colliders.filter((q) => q.post === c.id).map((q) => [q.kind, q.shape])).toEqual([['chest', 'obb']]);
    }
  });
  test('where the table has them: two in the dark, one on the lagoon\'s bed, two up on their stacks, two under earth, one in the ring of the knoll', () => {
    expect([2, 3].map((n) => W.darkAt(chest(n).x, chest(n).z))).toEqual([true, true]);
    expect(W.chests.filter((c) => W.darkAt(c.x, c.z))).toHaveLength(2);
    expect(chest(5).y).toBeCloseTo(-1, 1);
    for (const b of W.bridges) { const dx = chest(5).x - b.ax, dz = chest(5).z - b.az, a = dx * b.dx + dz * b.dz, u = Math.abs(dx * -b.dz + dz * b.dx); expect(Math.max(-a, a - b.len, u - b.w / 2)).toBeGreaterThan(2.5); }   // out of reach from every plank
    expect([chest(6).y, chest(7).y].map(Math.round)).toEqual([20, 8]);
    expect([8, 9].map((n) => chest(n).under)).toEqual([true, true]);
    expect([chest(4).x, chest(4).z]).toEqual([W.ruins[0].x, W.ruins[0].z]);
    for (const n of [1, 2, 3, 4, 8, 9]) for (const d of [1.1, 1.6]) expect([n, W.walkable(...ahead(chest(n), d))]).toEqual([n, true]);   // room before the lid
  });
});

describe('what one gets to (the progression solver, js/progress-graph.js graphFromLand)', () => {
  const graph = () => graphFromLand(P), open = (g, ...tools) => { for (const a of tools) g.items.unshift({ id: 'tool:' + a, at: 'duskwick', effects: ['ability:' + a] }); return solve(g).unreached.filter((i) => !/^gate:/.test(i)).map((i) => i.replace(/^\w+:duskwick:/, '')); };
  const LATER = ['c5', 'c6', 'c7', 'c8', 'c9', 'c10'], ACORNS = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'], REST = ACORNS;
  test('the ground and the gates agree: what needs no tool can be walked to, what a tool opens cannot', () => {
    expect(walkFaults(graph())).toEqual([]);
    expect(graph().items.filter((i) => i.find)).toHaveLength(10 + 4 + 5 + 1 + 6 + 2 + 1 + 2);   // (its third Lamp Log lies in the Ember-Sand Hollow: S-093b)
  });
  test('with no tool: c1, c4, every bench and keepsake and the root-gate, both vistas, the bottle, Lamp Logs 4 and 9; with the Lantern c2 and c3 as well; c5 to c10 and the acorns not', () => {
    expect(open(graph())).toEqual(['c2', 'c3', ...LATER, ...REST]);
    expect(open(graph(), 'lantern')).toEqual([...LATER, ...REST]);
  });
  test('each of the others with its own tool alone', () => {
    const by = { tide: ['c5'], hook: ['c6'], glide: ['c7'], dig: ['c8', 'c9'] };
    for (const [tool, got] of Object.entries(by)) { expect(Object.hasOwn(ABILITIES, tool)).toBe(true); expect([tool, open(graph(), 'lantern', tool)]).toEqual([tool, [...LATER.filter((c) => !got.includes(c)), ...REST]]); }
    expect(open(graph(), 'lantern', 'sunglass')).toEqual(LATER);
    expect(open(graph(), 'lantern', 'starsong')).toEqual([...LATER, ...ACORNS]);   // (nothing: S-208 puts something behind the star door)
    const g = graph(); g.items.unshift({ id: 'forge', at: 'duskwick', effects: [], v6: { swordLevel: 3 } });
    expect(open(g, 'lantern')).toEqual([...LATER.filter((c) => c !== 'c10'), ...REST]);
  });
  test('it would notice: a keepsake out in the lagoon, a stack one can walk up to', () => {
    const w = generateRealm('duskwick'); attachPost(w);
    w.secrets[0].x = 0; w.secrets[0].z = 70; Object.assign(w.chests[5], { x: chest(1).x + 1, z: chest(1).z });
    expect(walkFaults(graphFromLand(w))).toEqual(['chest:duskwick:c6: is reached without ability:hook', 'keepsake:duskwick:k1: cannot be walked to']);
    expect(solve(graphFromLand(w)).unreached).toContain('keepsake:duskwick:k1');
  });
  test('a chest\'s gate is over or beside it, and each gate\'s type is one the game knows', () => {
    for (const c of W.chests) if (c.gate) { const g = gate(c.gate); expect([c.id, Object.hasOwn(GATES, g.type)]).toEqual([c.id, true]); }
    for (const [n, g] of [[8, 'dig-1'], [9, 'dig-2'], [10, 'thorn-1']]) expect([gate(g).x, gate(g).z, gate(g).chest]).toEqual([chest(n).x, chest(n).z, chest(n).id]);
    expect(far(gate('hook-1'), [chest(6).x, chest(6).z])).toBeLessThan(6); expect(far(gate('hook-1'), [148, -100])).toBeLessThan(14);   // (the Thistle Hook's reach)
    expect(W.hAt(gate('hook-1').x, gate('hook-1').z)).toBeGreaterThan(19.5);
    const L = W.sites.towerLedge, C = chest(7); expect(far(C, [L.x, L.z]) / 6 * 2).toBeLessThan(L.y - C.y);   // the leap: 6 m on for 2 m down
    expect(far(gate('gap-1').pole, [C.x, C.z])).toBeLessThan(2.5);
    expect(GATES[gate('thorn-1').type].by).toBe('sword'); expect(gate('thorn-1').stand).toBe('coral_heap');
  });
});

describe('the keepsakes', () => {
  test('four of 25 gems, each round the back of its landmark, on ground one gets to; k2 on the planks', () => {
    expect(KEEPSAKES.filter((k) => k.id.startsWith('duskwick:')).map((k) => [k.id, k.gems, k.verb])).toEqual(['k1', 'k2', 'k3', 'k4'].map((k) => [id(k), 25, 'Look']));
    const [k1, k2, , k4] = W.secrets, back = (k, [lx, lz], [fx, fz]) => (k.x - lx) * (lx - fx) + (k.z - lz) * (lz - fz) > 0;
    expect([back(k1, [126, -124], [112, -110]), back(k4, [136, 40], [120, 30])]).toEqual([true, true]);
    expect(k2.y).toBeCloseTo(1.6, 6);
    expect(Math.abs(k4.y - 12)).toBeLessThan(0.3);   // on the Fan's own terrace
  });
  test('found: 25 gems once each, and the shelf in the Nook reads its fifth line after all four', () => {
    const S = freshState(CFG.seed), c0 = S.coins || 0; S.visited['duskwick:wickhaven'] = S.flags['scene:ch7-keepsakes'] = true;   // (the shelves count from that scene on, S-067)
    for (const [i, k] of W.secrets.entries()) { expect(plaqueOf(S, 'duskwick')).toMatchObject({ verb: 'Look', line: `Duskwick · ${i} of 4` }); expect([secrets.find(S, k.id), secrets.find(S, k.id)]).toEqual([25, 0]); }
    expect(S.coins - c0).toBe(100);
    expect(plaqueOf(S, 'duskwick')).toEqual({ verb: 'Read', frame: 'letter', line: 'A wick, a paper lantern, a warm pebble and an empty hook. Duskwick used to light the way for everyone. It still remembers how.' });
    const back = loadSave(JSON.parse(JSON.stringify(S)), CFG.seed);
    expect(back.secrets).toEqual(S.secrets);
  });
  test('each has a model of its own, small enough for its niche', () => {
    for (const k of W.secrets) { const m = secretModel(k.id); expect(KEEP_MODELS[k.id]).toBeDefined(); expect([k.id, tris(m.main) < 900]).toEqual([k.id, true]); const b = box(m.main.geo); expect(b.max.y).toBeLessThan(0.5); expect(b.min.y).toBeGreaterThan(-0.08); }
    expect(new Set(W.secrets.map((k) => secretModel(k.id))).size).toBe(4);
  });
});

describe('the doors, the root-gate, the gates', () => {
  test('two round doors, hidden while their Hollows are (S-093), each with a bank behind it and room before it', () => {
    const D = W.portals.filter((p) => p.piece === 'kit_hollow_door');
    expect(D.map((p) => [p.id, p.to.realm, `${p.verb} · ${p.name}`, p.back])).toEqual([[id('hollow1'), 'hollow_duskwick_1', 'Enter · Spiral door', 'hollow_1'], [id('hollow2'), 'hollow_duskwick_2', 'Enter · Spiral door', 'hollow_2']]);
    const S = freshState(CFG.seed); give(S, 'lantern');
    for (const p of D) {
      expect([p.id, portalState(p, S)]).toEqual([p.id, REALMS[p.to.realm].hidden ? 'hidden' : 'open']);
      const s = W.spawns[p.back];
      expect(far(s, ahead(p, 2.7))).toBeLessThan(0.05);
      expect([p.id, P.walkable(s.x, s.z), P.isReached(P.reach, s.x, s.z, false)]).toEqual([p.id, true, true]);
      expect(Math.abs(W.hAt(...ahead(p, 1.5)) - p.y)).toBeLessThan(0.4);
      expect(W.rocks.find((r) => r.id === p.id + ':bank')).toMatchObject({ x: p.x, z: p.z, rot: p.facing });
    }
    expect(W.hAt(...ahead(D[1], -2.6))).toBeGreaterThan(D[1].y + 2.2);   // the riser behind it
  });
  test('the root-gate: on home\'s bearing, its door away from home on level ground, whoever comes out of it before the door; the path goes past, and one walks through under it', () => {
    const G = W.rootGates[0], bearing = ((180 - (G.rot * 180) / Math.PI) % 360 + 360) % 360, s = W.spawns.rootgate;
    expect(bearing).toBeCloseTo(157.5, 1); expect(G.home).toBe(337.5);
    expect(far(s, ahead(G, ROOT_DOOR.face + 2.7))).toBeLessThan(0.05); expect(Math.abs(s.y - G.y)).toBeLessThan(0.3);
    expect(P.isReached(P.reach, s.x, s.z, false)).toBe(true);
    for (const u of [-1.6, -0.8, 0, 0.8, 1.6]) { const [x, z] = ahead(G, 1.5, u); expect([u, P.walkable(x, z), P.collidersSome(x, z, 0.4, (c) => !c.over && shapeDist(c, x, z) < 0.35), W.hAt(x, z) + 1 < G.y + 1.2 + 0.05]).toEqual([u, true, false, true]); }
    for (const p of W.paths.P5) expect(P.colliders.some((c) => c.post === G.id && !c.over && shapeDist(c, p.x, p.z) < 0.32)).toBe(false);
    const look = W.curios.find((c) => c.id === id('rootgate:look'));
    expect([look.verb, t(look.label), t(look.lines[0])]).toEqual(['Look', 'A great root', 'A great root breaks out of the ground here and dives back in. It points north-north-west. There\'s a little door in it, packed shut with earth.']);
    expect(far(look, ahead(G, ROOT_DOOR.face))).toBeLessThan(0.05);
  });
  test('no find stands on a path, in another, or in the way of anyone\'s arrival', () => {
    const solid = attachPost(generateRealm('duskwick')).filter((c) => !c.over && c.body !== false);
    for (const p of W.paths.P1.concat(W.paths.P2, W.paths.P2b, W.paths.P3, W.paths.P4, W.paths.P5)) expect(solid.filter((c) => c.kind !== 'beacon' && shapeDist(c, p.x, p.z) < 0.35).map((c) => c.post)).toEqual([]);
    for (const [k, s] of Object.entries(W.spawns)) expect([k, solid.filter((c) => shapeDist(c, s.x, s.z) < 0.5).map((c) => c.post)]).toEqual([k, []]);
    for (const c of solid) for (const q of solid) if (c.post < q.post && !c.post.startsWith(q.post) && !q.post.startsWith(c.post) && !/dig|heap|thorn|:c\d|knoll|star|hollow/.test(c.post + q.post)) expect([c.post, q.post, Math.hypot(c.x - q.x, c.z - q.z) > c.r + q.r]).toEqual([c.post, q.post, true]);
  });
  test('no chest, mound, gate or acorn lies in a pool or at its edge', () => {
    expect(W.tidePools.length).toBeGreaterThan(5);
    for (const q of [...W.chests, ...W.gates, ...W.waystones, ...W.acorns]) for (const p of W.tidePools) expect([q.id, far(q, [p.x, p.z]) >= p.r + 1.3]).toEqual([q.id, true]);
  });
  test('the rock round a door is solid at its own height only: nothing to whoever is on the terrace over it', () => {
    for (const r of W.rocks.filter((q) => q.kind === 'bank' || q.kind === 'alcove')) {
      const cs = P.colliders.filter((c) => c.post === r.id && !c.over), h = ROCK_SOLID[r.kind].parts.filter((s) => !s.over).map((s) => s.h);
      expect(cs).toHaveLength(3);
      cs.forEach((c, i) => { expect([r.id, c.level]).toEqual([r.id, true]); expect(c.y1).toBeCloseTo(r.y + h[i], 5); expect(c.y0).toBeCloseTo(r.y - 0.6, 5); });
    }
    const r = W.rocks.find((q) => q.id === id('hollow2:bank')), up = [-2.6, -3].map((d) => ahead(r, d));   // (the terrace right above that door)
    for (const [x, z] of up) { const y = P.hAt(x, z); expect(y).toBeGreaterThan(r.y + 2.2); expect(P.colliders.filter((c) => c.post === r.id && c.y1 > y + 0.6)).toEqual([]); }
  });
  test('no grass and no flower grows through a chest, a rock or a gate', () => {
    const hid = decoCovered(W);
    for (const q of [...W.chests, ...W.rocks.filter((r) => r.kind !== 'alcove'), gate('tide-1'), gate('dig-1')]) { const [x, z] = q.kind === 'bank' ? ahead(q, -1.6) : [q.x, q.z]; expect([q.id, hid({ x, z })]).toEqual([q.id, true]); }
    const a = W.rocks.find((r) => r.kind === 'alcove'); expect(hid({ x: ahead(a, -0.95, 1.65)[0], z: ahead(a, -0.95, 1.65)[1] })).toBe(true);
    expect(hid({ x: chest(1).x + 3, z: chest(1).z })).toBe(false);
  });
  test('the star door shuts an alcove 2 m wide and 2.8 m high, with a floor behind it for S-086b\'s log', () => {
    const g = gate('star-1'), A = W.rocks.find((r) => r.id === id('star-1:alcove'));
    expect([A.x, A.z, A.rot]).toEqual([g.x, g.z, g.rot]);
    const hit = (d, u, y) => P.colliders.some((c) => (c.post === g.id || c.post === A.id) && shapeDist(c, ...ahead(g, d, u)) < 0 && y >= c.y0 && y <= c.y1);
    expect([hit(0, 0, 2), hit(-1, 0, 2), hit(-1, 0.9, 2), hit(-1, 1.1, 2), hit(-1, -1.1, 2), hit(-2.2, 0, 2), hit(-1, 0, g.y + 2.9)]).toEqual([true, false, false, true, true, true, true]);
    for (const d of [-0.6, -1.4]) { const [x, z] = ahead(g, d); expect(Math.abs(W.hAt(x, z) - g.y)).toBeLessThan(0.3); expect(P.isReached(P.reach, x, z, false)).toBe(false); }
  });
});

describe('their models', () => {
  test('the gates\' stand-ins: the briefs\' sizes and budgets, and as wide as their solids', () => {
    const S = { tide_stone: [300, 1.6, 0.42], hookbloom: [700, 6.6, 0.3], soft_earth: [150, 0.45, 0.72] };
    expect(Object.keys(GATE_MODELS).sort()).toEqual(Object.keys(S).sort());
    for (const [type, [most, h, r]] of Object.entries(S)) {
      const m = gateModel(type), b = box(m.geo);
      expect([type, tris(m) <= most, tris(m)]).toEqual([type, true, tris(m)]);
      expect(Math.abs(b.max.y - h)).toBeLessThan(0.35); expect(b.min.y).toBeLessThan(0);
      expect(GATE_SOLID[type].r).toBe(r);
    }
    expect(gateModel('gap')).toBe(null);
  });
  test('the rock: a bank as high as its door behind it and open in front, an alcove free inside, a heap round a chest', () => {
    const pts = (m) => { const p = m.geo.attributes.position; return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]); };
    for (const kind of ['dune', 'riser']) { const b = box(rockModel('bank', kind).geo); expect(b.max.y).toBeGreaterThan(2.7); expect(b.min.y).toBeLessThan(-0.2); expect(pts(rockModel('bank', kind)).filter(([x, y, z]) => z > 0.05 && Math.abs(x) < 1 && y > 0.05)).toEqual([]); }   // (nothing before the door)
    const A = pts(rockModel('alcove', 'coral'));
    expect(A.filter(([x, y, z]) => Math.abs(x) < 0.88 && y > 0.1 && y < 2.7 && z > -1.8 && z < 0.1)).toEqual([]);
    const h = pts(rockModel('heap', 'coral')).filter(([, y]) => y > 0 && y < 1);
    expect(Math.min(...h.map(([x, , z]) => Math.hypot(x, z)))).toBeGreaterThan(0.75);   // (the chest stands in the middle)
    expect(Math.max(...h.map(([x, , z]) => Math.hypot(x, z)))).toBeLessThan(ROCK_SOLID.heap.r + 0.3);
    expect([rockModel('bank', 'dune'), rockModel('alcove', 'coral'), rockModel('heap', 'coral')].every((m) => tris(m) <= 1500)).toBe(true);
  });
  test('the Lamplighters\' chest is the shipped one with brass on it: the same hinge and size, and every triangle of the shipped one still there', () => {
    const a = chestParts(false), b = lamplighterChestParts();
    for (const k of ['body', 'lid']) { expect(tris(b[k])).toBeGreaterThan(tris(a[k])); expect(Math.abs(box(b[k].geo).max.y - box(a[k].geo).max.y)).toBeLessThan(0.02); expect(Math.abs(box(b[k].geo).max.x - box(a[k].geo).max.x)).toBeLessThan(0.08); }
    expect(CHEST.hinge).toEqual([0, 0.56, -0.35]);
    expect(tris(b.body) - tris(a.body)).toBeLessThan(420);
  });
});

describe('the prize chests (CANON §10.4)', () => {
  test('Duskwick\'s three hold the Wickhaven Lantern String, Candle Gold and the "Lit Tower" sticker; each gives its item once', () => {
    const got = W.chests.filter((c) => prizeIn(c.id)).map((c) => [c.id, prizeIn(c.id).item]);
    expect(got).toEqual([[id('c4'), 'nook:lantern-string'], [id('c6'), 'trim_candle'], [id('c7'), 'sticker_duskwick']]);
    const S = freshState(CFG.seed);
    for (const [, it] of got) { expect(give(S, it, 1).added).toBe(1); expect(give(S, it, 1).added).toBe(0); expect(count(S, it)).toBe(1); }
    expect(journalItems(S).keepsakes).toEqual(got.map(([, it]) => it));
    expect(loadSave(JSON.parse(JSON.stringify(S)), CFG.seed).items).toEqual(S.items);   // no save bump: they are items like any other
  });
  test('all 24 are items with a name and a line; what the box says of each', () => {
    for (const p of CHEST_PRIZES) {
      expect(ITEMS[p.item]).toMatchObject({ kind: p.kind, stack: 1 });
      expect([p.item, hasText(item(p.item).name) && t(item(p.item).name), hasText(item(p.item).desc)]).toEqual([p.item, p.name, true]);
      expect(prizeLines(p).every((s) => s.length <= 120)).toBe(true);
    }
    const say = (n) => prizeLines(prizeIn(id(n)));
    expect([say('c4'), say('c6'), say('c7')[0]]).toEqual([['You found Wickhaven Lantern String!', 'Moth-made! Every lantern hand-folded.'], ['You found Candle Gold!', 'A trim for your hood, warm as a candle in a window.'], 'You found a sticker for Hoot\'s Field Notes! "Lit Tower"']);
  });
  test('a trim is held up in its own colour, a sticker as a disc one can read from both sides', () => {
    const c = new THREE.Color(0xf2b45a), g = prizeBuilt('trim', 0xf2b45a).geo.attributes.color;
    expect(Array.from({ length: g.count }, (_, i) => Math.abs(g.getX(i) - c.r) + Math.abs(g.getY(i) - c.g) + Math.abs(g.getZ(i) - c.b) < 0.01).some(Boolean)).toBe(true);
    const n = prizeBuilt('sticker', 0x2b2238).geo.attributes.normal;
    expect([1, -1].map((s) => Array.from({ length: n.count }, (_, i) => n.getZ(i) * s > 0.9).filter(Boolean).length > 30)).toEqual([true, true]);
  });
});

describe('the finds of S-086b', () => {
  const free = (x, z, m = 0.35, y = W.ground(x, z)) => !P.collidersSome(x, z, m, (c) => c.body !== false && !((c.level || c.over) && (c.y0 > y + 1.1 || c.y1 < y + 0.05)) && shapeDist(c, x, z) < m);
  const reached = (x, z) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => Math.hypot(a, b) < 1.5 && P.isReached(P.reach, x + a * 0.8, z + b * 0.8, false)));
  test('each within its radius of the atlas\'s anchor, under the save\'s ids and in the stats', () => {
    const want = { a1: [12, -24, 8], a2: [-124, -46, 6], a3: [-20, 56, 3], a4: [145, 23, 5], a5: [52, -108, 5], a6: [82, -84, 6], v2: [-110, -8, 8] };
    for (const q of [...W.acorns, ...W.vistas]) if (want[q.id.slice(9)]) expect([q.id, far(q, want[q.id.slice(9)]) <= want[q.id.slice(9)][2]]).toEqual([q.id, true]);
    expect(far(W.bottles[0], [-170, 30])).toBeLessThanOrEqual(10);
    const L = Object.fromEntries(W.logs.map((l) => [l.n, l]));
    expect(far(L[4], [122, -127])).toBeLessThanOrEqual(2); expect(far(L[9], [-112, -58])).toBeLessThanOrEqual(6); expect(Object.keys(L)).toEqual(['4', '9']);   // (Log 10 is the Ember-Sand Hollow's: S-093b)
    expect(STATS.duskwick).toMatchObject({ acorns: [1, 2, 3, 4, 5, 6].map((n) => id('a' + n)), vistas: [id('v1'), id('v2')], bottles: ['duskwick:1'], logs: ['duskwick:10', 'duskwick:1', 'duskwick:4', 'duskwick:9'] });   // (Lamp Log 1 is Granny Wick's to give: S-091)
    for (const q of [...W.bottles, ...W.logs]) expect([q.key, letterRow(q.kind, q.n).key, letterText(letterRow(q.kind, q.n)) !== null]).toEqual([q.key, q.key, true]);
  });
  test('the acorns: on ground one gets to, clear of paths, pools and each other; a3 in its box on N2\'s planks, a5 under the root\'s arch, in nobody\'s way through', () => {
    for (const a of W.acorns) {
      const f = [0.6, 1, 1.4].map((d) => ahead(a, d)), side = [-0.8, 0.8].map((u) => ahead(a, 0.85, u));   // (before a3 the house comes near: from a corner of it, then)
      expect([a.id, a.id === id('a3') ? side.some((q) => free(...q, 0.32) && reached(...q)) : f.every(([x, z]) => P.walkable(x, z) && free(x, z, 0.3)) && reached(...f[1])]).toEqual([a.id, true]);
      expect([a.id, a.id === id('a3') || W.pathDAt(a.x, a.z) >= 1.5, W.tidePools.every((p) => far(a, [p.x, p.z]) > p.r + 1)]).toEqual([a.id, true, true]);
      expect([a.id, Math.abs(a.y - W.ground(a.x, a.z) - (a.bed === 'flowers' ? 0.27 : 0)) < 0.05]).toEqual([a.id, true]);
    }
    const [, , a3, a4, a5] = W.acorns, h = W.props.find((p) => p.type === 'duskwick_stilt_house' && p.x === -22);
    for (const [d, u] of [[0.2, 0.6], [0.2, -0.6], [-0.2, 0.6], [-0.2, -0.6]]) expect(W.bridgeAt(...ahead(a3, d, u))).toBeCloseTo(1.6, 6);
    expect([Math.abs(a3.x - h.x) < 4, Math.abs(a3.z - h.z) < 4, W.bridgeAt(...ahead(a3, -0.75))]).toEqual([true, true, null]);   // on that deck, at its edge
    expect(a4.y).toBeCloseTo(9, 0);
    const G = W.rootGates[0], dx = a5.x - G.x, dz = a5.z - G.z, along = dx * Math.sin(G.rot) + dz * Math.cos(G.rot);
    expect([along > 2 && along < 2.9, P.colliders.some((c) => c.post === G.id && c.over && shapeDist(c, a5.x, a5.z) < 0)]).toEqual([true, true]);
    for (const c of P.colliders.filter((q) => /:a\d$/.test(q.post) && q.r === 0.3)) expect([c.post, c.body]).toEqual([c.post, false]);   // (grass keeps off it, Pip does not bump into it)
  });
  test('v1 stands on the Tower\'s ledge at the ledge\'s own height, out of the way of who is on the ground below or on his way along it; a flight of stairs leads there', () => {
    const [v1] = W.vistas, L = W.sites.towerLedge;
    expect([v1.y, far(v1, [L.x, L.z]) < 1.4, W.bridgeAt(v1.x, v1.z, v1.y)]).toEqual([32, true, 32]);
    const c = P.colliders.find((q) => q.post === v1.id);
    expect([c.level, c.y0 > 31, c.y1]).toEqual([true, true, 33.3]);
    expect([P.walkable(v1.x, v1.z), P.isReached(P.reach, v1.x, v1.z, false)]).toEqual([BARE.walkable(v1.x, v1.z), BARE.isReached(BARE.reach, v1.x, v1.z, false)]);
    const walk = W.bridges.find((b) => b.id === 'towerWalk'), end = [walk.bx, walk.bz], lane = [0, 0.25, 0.5, 0.75, 1].map((k) => [end[0] + (L.x - end[0]) * k, end[1] + (L.z - end[1]) * k]);
    for (const [x, z] of lane) expect(shapeDist(c, x, z)).toBeGreaterThan(0.4);
    expect(graphFromLand(P).items.find((i) => i.id === 'vista:duskwick:v1').walk).toBe(true);
    const cut = generateRealm('duskwick'); attachPost(cut); cut.bridges = cut.bridges.filter((b) => b.id !== 'towerF3');   // (a flight gone: it cannot be got to, though the ground under it can)
    expect(graphFromLand(cut).items.find((i) => i.id === 'vista:duskwick:v1').walk).toBe(false);
  });
  test('both easels: their row, the look toward what they name, the sketcher\'s place a step back from the card, the ground out of the way', () => {
    for (const v of W.vistas) {
      expect(vista(v.id)).not.toBeNull();
      expect(Math.cos(v.look.yaw - Math.atan2(v.to[0] - v.x, v.to[2] - v.z))).toBeGreaterThan(0.99999);
      expect(Math.cos(v.rot - v.look.yaw)).toBeCloseTo(-1, 6);
      const [sx, sz] = ahead(v, 1.1);
      expect([v.id, inView(v, sx, sz, v.look.yaw, v.look.pitch), P.walkable(sx, sz, v.y), free(sx, sz, 0.35, v.y)]).toEqual([v.id, true, true, true]);
      const l = far(v, [v.to[0], v.to[2]]), low = []; for (let d = 1; d < l - 8; d++) low.push(v.y + 1.5 + ((v.to[1] - v.y - 1.5) * d) / l - W.hAt(...ahead(v, -d)));
      expect([v.id, Math.min(...low) > 0]).toEqual([v.id, true]);
    }
    expect(W.vistas[1].to[0]).toBeLessThan(-145);   // the middle of the Chimneys
    const mid = LAGOON.chimneys.map((c) => Math.atan2(c.x - W.vistas[1].x, c.z - W.vistas[1].z) - W.vistas[1].look.yaw).map((a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))));
    expect(Math.max(...mid)).toBeLessThan(0.35);   // all three within 20° of the look
  });
  test('the bottle on dry sand, water within 3 m, on foot', () => {
    const b = W.bottles[0]; let near = 9; for (let k = 0; k < 64; k++) for (let d = 0.25; d <= 4; d += 0.25) { const a = (k / 64) * Math.PI * 2; if (W.hAt(b.x + Math.sin(a) * d, b.z + Math.cos(a) * d) < 0) near = Math.min(near, d); }
    expect([b.y > 0, W.surfaceAt(b.x, b.z), near <= 3, reached(b.x, b.z)]).toEqual([true, 'sand', true, true]);
  });
  test('Log 4 in the Tower\'s wall and Log 9 in a bit of wall of its own, 0.6-1.2 m up, each with room to read it; the alcove behind the shut star door stands empty', () => {
    const L = Object.fromEntries(W.logs.map((l) => [l.n, l])), T = LAGOON.landmarks.towerhead;
    expect(Math.hypot(L[4].x - T[0], L[4].z - T[1]) - towerR(1)).toBeCloseTo(0.06, 1); expect(F.logs[0].wall[2]).toBeCloseTo(towerR(1), 1); expect(TOWER.r[0]).toBe(4.5);
    expect(Math.cos(L[4].rot - Math.atan2(L[4].x - T[0], L[4].z - T[1]))).toBeGreaterThan(0.9999);   // it looks straight out of the wall
    for (const n of [4, 9]) {
      const f = ahead(L[n], 1.2), up = L[n].y - W.hAt(...f);
      expect([n, up > 0.5 && up < 1.2, P.walkable(...f, W.hAt(...f)), free(...f), reached(...f)]).toEqual([n, true, true, true, true]);
    }
    const R = W.rocks.find((r) => r.id === id('log-9:wall'));
    expect([far(R, [L[9].x, L[9].z]) < 0.3, R.kind, P.colliders.filter((c) => c.post === R.id).length]).toEqual([true, 'wall', 1]);
    const g = gate('star-1');
    expect([[...W.logs, ...W.acorns, ...W.chests, ...W.secrets, ...W.bottles].some((q) => far(q, [g.x, g.z]) < 4), P.isReached(P.reach, ...ahead(g, -1), false)]).toEqual([false, false]);
  });
  test('the fifteen named sites, each at the atlas\'s place or the recipe\'s, and the lines of the four that have one', () => {
    const N = Object.entries(W.sites).filter(([, s]) => s.named).map(([k]) => k).sort();
    expect(N).toEqual(['blackCove', 'cocoGrove', 'coralCupboard', 'gullStack', 'hotPools', 'knollRing', 'lampHooks', 'lampPool', 'lanternStack', 'mouthRocks', 'reefShelf', 'saddleArch', 'tube', 'vaultDoor', 'wickSquare']);
    for (const k of N) expect([k, Number.isFinite(W.sites[k].y)]).toEqual([k, true]);
    for (const k in BARE.sites) expect([k, W.sites[k].x, W.sites[k].z]).toEqual([k, BARE.sites[k].x, BARE.sites[k].z]);   // (the recipe's own stay where scenes look for them)
    const say = Object.fromEntries(W.curios.filter((c) => c.site).map((c) => [c.site, [c.verb + ' · ' + t(c.label), t(c.lines[0])]]));
    expect(say).toEqual({ hotPools: ['Read · A sign', 'HOT POOLS. Toes first. Then the rest of you. — the Wicklings'], tube: ['Look · A dark tunnel', 'A tunnel of glassy black rock. It\'s warm, and very, very dark.'],
      gullStack: ['Look · Gull Stack', 'A tall rock full of gulls. One of them is sitting on something shiny and pretending it isn\'t.'], vaultDoor: ['Look · A round stone door', 'A round stone door at the foot of the cliff, carved with a hundred little lamps. Every one is dark.'] });
    const gull = W.curios.find((c) => c.site === 'gullStack'), tube = W.curios.find((c) => c.site === 'tube');
    expect([far(gull, [148, -100]) < 4, gull.y]).toEqual([true, 14]); expect(far(tube, [LAGOON.tube.x, LAGOON.tube.z])).toBeLessThan(5.5);
  });
  test('the atlas\'s sixteen curios at their anchors, word for word: six lamp-stands along the Old Shore Walk, three chalk moths, three stashes, two kites, two warm-toe signs', () => {
    const md = require('node:fs').readFileSync(new URL('../docs/roadmap/bible/atlas-isles.md', import.meta.url), 'utf8'), of = (k) => W.curios.filter((c) => new RegExp(`:${k}-\\d$`).test(c.id) && !c.fill);
    expect(['lampstand', 'chalk', 'coconuts', 'kite', 'warmtoes'].map((k) => of(k).length)).toEqual([6, 3, 3, 2, 2]);
    for (const c of W.curios.filter((q) => /^cc\.(site|curio|sign)/.test(q.lines[0]))) expect([c.id, md.includes('"' + t(c.lines[0]) + '"')]).toEqual([c.id, true]);
    const at = { chalk: [[-4, 32], [70, 84], [-100, -40]], warmtoes: [[-64, 22], [-130, -30]], kite: [[-60, -10], [150, 0]], coconuts: LAGOON.stashes };
    for (const k in at) of(k).forEach((c, i) => expect([c.id, far(c, at[k][i]) <= (k === 'kite' ? 12 : 6)]).toEqual([c.id, true]));
    const S = of('lampstand'), gaps = S.slice(1).map((c, i) => far(c, [S[i].x, S[i].z]));
    expect([Math.min(...gaps) > 30, Math.max(...gaps) < 60, far(S[0], [-140, -30]) < 6, far(S[5], [40, -118]) < 6]).toEqual([true, true, true, true]);
    for (const c of S) expect([c.id, Math.min(...W.paths.P5.map((p) => far(c, [p.x, p.z]))) < 6]).toEqual([c.id, true]);
  });
  test('the sign to the Coral Steps is read with them ahead; what a tide pool\'s line names lies in it; no line names a mark the thing does not bear', () => {
    const s = W.curios.find((c) => c.lines[0] === 'cc.sign.coralsteps'), fan = W.landmarks.find((l) => l.id === 'duskwick:coralsteps');
    // (whoever reads it looks against its front: that way lie the Coral Steps, within 25 degrees)
    const a = Math.atan2(fan.x - s.x, fan.z - s.z) - (s.rot + Math.PI); expect(Math.cos(a)).toBeGreaterThan(Math.cos((25 * Math.PI) / 180));
    const pool = (n) => W.curios.find((c) => c.id === 'duskwick:tidepool-' + n);
    expect([1, 2, 3, 4].map((n) => [pool(n).look || null, /crab|shells|starfish/i.test(t(pool(n).lines[0]))])).toEqual([['pool_crab', true], ['pool_shells', true], [null, false], ['pool_star', true]]);
    for (const c of W.curios) if (!c.look && /:(palm|driftwood|gullrock)-/.test(c.id)) expect([c.id, /pencil|scratched|notch|drawn|carved/i.test(t(c.lines[0]))]).toEqual([c.id, false]);
  });
  test('each curio can be walked up to but the Vault\'s door; each kite is tied to a palm of its own', () => {
    for (const c of W.curios) if (c.site !== 'vaultDoor') { const q = c.at || c; let ok = false; for (let k = 0; k < 16 && !ok; k++) for (const d of [0.9, 1.2, 1.5]) { const a = (k / 16) * Math.PI * 2, x = q.x + Math.sin(a) * ((q.r || 0) + d), z = q.z + Math.cos(a) * ((q.r || 0) + d); if (P.isReached(P.reach, x, z, false)) ok = true; } expect([c.id, ok]).toEqual([c.id, true]); }
    const K = W.curios.filter((c) => c.look === 'moth_kite'), palm = (c) => W.props.filter((p) => p.type === 'tree_palm' && !p.removed).sort((a, b) => far(c, [a.x, a.z]) - far(c, [b.x, b.z]))[0];
    expect(new Set(K.map(palm)).size).toBe(K.length);
    for (const c of K) { const p = palm(c); expect([c.id, far(c, [p.x, p.z]) < 0.6, c.rot === +p.rot.toFixed(4)]).toEqual([c.id, true, true]); }
    expect(JSON.parse(JSON.stringify(W.curios))).toEqual(structuredClone(W.curios));   // (plain data: it crosses from the world worker)
  });
  test('their models: the acorn within its brief (0.25 m, ≤ 200 triangles), the beds and the small things as wide as their solids', () => {
    const a = box(acornModel().geo);
    expect([tris(acornModel()) <= 200, a.max.y > 0.24 && a.max.y < 0.28, a.min.y > -0.01, a.max.x < 0.13]).toEqual([true, true, true, true]);
    for (const k of Object.keys(BED_SOLID)) expect([k, tris(bedModel(k)) <= 500]).toEqual([k, true]);
    expect(LOOK_KEYS.slice().sort()).toEqual(Object.keys(LOOK_SOLID).sort());
    for (const k of LOOK_KEYS) { const S = LOOK_SOLID[k], b = box(lookModel(k).geo); expect([k, tris(lookModel(k)) <= 700]).toEqual([k, true]); if (S) expect([k, Math.abs(b.max.x - (S.hx ?? S.r)) < 0.2, b.min.y < 0.01]).toEqual([k, true, true]); }
    const w = box(rockModel('wall', 'dune').geo); expect([w.max.y > 1.2 && w.max.y < 1.5, w.max.z < 0.45, tris(rockModel('wall', 'dune')) <= 900]).toEqual([true, true, true]);
    expect([bedModel('no'), lookModel('no')]).toEqual([null, null]);
  });
  test('no more than 24 instanced types on the land, its finds counted', () => {
    expect(W.scatterTypes.length).toBeLessThanOrEqual(24);
    expect(['kit_bench', 'kit_hollow_door', 'kit_ruin_lampstump', 'sign'].every((k) => W.scatterTypes.includes(k))).toBe(true);
  });
});
