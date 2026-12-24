// A land's finds (S-086a, js/realms/isle-finds.js; docs/roadmap/bible/atlas-isles.md#duskwick-finds): where Duskwick's benches, chests, keepsakes, Hollow doors,
// root-gate and gates came to lie, that nothing else moved for them, what one gets to and with which tool, and what the prize chests hold. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import * as THREE from 'three';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { LAGOON } from '../js/realms/recipes/lagoon.js';
import { duskwickFinds } from '../js/realms/duskwick/finds.js';
import { CHEST_GEMS, PASSES, isleFinds } from '../js/realms/isle-finds.js';
import { attachPost } from '../js/world-post.js';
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
import { GATE_MODELS, KEEP_MODELS, gateModel, prizeBuilt, rockModel } from '../js/props-finds.js';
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
      c8: [150, 70, 8], c9: [-104, -66, 8], c10: [120, 4, 8], k1: [131, -130, 4], k2: [-8, 82, 2], k3: [-156, -15, 4], k4: [142, 44, 4.5], hollow1: [-96, 4, 8], hollow2: [128, 92, 8], rootgate: [52, -112, 6], 'tide-1': [-24, 156, 6], 'star-1': [170, 80, 8] };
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
    const again = generateRealm('duskwick'), list = (w) => JSON.stringify([w.waystones, w.chests.map(({ solid, ...c }) => c), w.secrets, w.curios, w.gates, w.rocks, w.rootGates, w.portals]);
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
    expect(PASSES.map(([name, c]) => [name, c])).toEqual([['placeIsleBenches', 1], ['placeIsleChests', 3], ['placeIsleKeepsakes', 5], ['placeIsleHollowDoors', 15], ['placeIsleRootGate', 17], ['placeIsleGates', 23]]);
    const w = generateRealm('duskwick', { placeIsleKeepsakes: false });
    expect([w.secrets || [], w.waystones, w.chests.map((c) => [c.x, c.z]), w.rootGates]).toEqual([[], W.waystones, W.chests.map((c) => [c.x, c.z]), W.rootGates]);
    const g = generateRealm('duskwick', { placeIsleChests: false });
    expect([g.chests, g.waystones, g.gates.map((q) => q.id)]).toEqual([[], W.waystones, ['tide-1', 'star-1', 'dark-1', 'dark-2']]);
  });
  test('an anchor with no good ground left fails, naming the find', () => {
    const w = generateRealm('duskwick', { postPasses: false });
    const G = { ...F, benches: [], keepsakes: [], hollows: [], gates: [], chests: [{ n: 1, at: [-8, 60], r: 3 }] };   // (the lagoon)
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
  const LATER = ['c5', 'c6', 'c7', 'c8', 'c9', 'c10'];
  test('the ground and the gates agree: what needs no tool can be walked to, what a tool opens cannot', () => {
    expect(walkFaults(graph())).toEqual([]);
    expect(graph().items.filter((i) => i.find)).toHaveLength(10 + 4 + 5 + 1);
  });
  test('with no tool: c1, c4, every bench and keepsake and the root-gate; with the Lantern c2 and c3 as well; c5 to c10 not', () => {
    expect(open(graph())).toEqual(['c2', 'c3', ...LATER]);
    expect(open(graph(), 'lantern')).toEqual(LATER);
  });
  test('each of the others with its own tool alone', () => {
    const by = { tide: ['c5'], hook: ['c6'], glide: ['c7'], dig: ['c8', 'c9'] };
    for (const [tool, got] of Object.entries(by)) { expect(Object.hasOwn(ABILITIES, tool)).toBe(true); expect([tool, open(graph(), 'lantern', tool)]).toEqual([tool, LATER.filter((c) => !got.includes(c))]); }
    const g = graph(); g.items.unshift({ id: 'forge', at: 'duskwick', effects: [], v6: { swordLevel: 3 } });
    expect(open(g, 'lantern')).toEqual(LATER.filter((c) => c !== 'c10'));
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
    const S = freshState(CFG.seed), c0 = S.coins || 0; S.visited['duskwick:wickhaven'] = true;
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
  test('two round doors, hidden until their Hollows are built, each with a bank behind it and room before it', () => {
    const D = W.portals.filter((p) => p.piece === 'kit_hollow_door');
    expect(D.map((p) => [p.id, p.to.realm, `${p.verb} · ${p.name}`, p.back])).toEqual([[id('hollow1'), 'hollow_duskwick_1', 'Enter · Spiral door', 'hollow_1'], [id('hollow2'), 'hollow_duskwick_2', 'Enter · Spiral door', 'hollow_2']]);
    const S = freshState(CFG.seed); give(S, 'lantern');
    for (const p of D) {
      if (!REALMS[p.to.realm]) expect(portalState(p, S)).toBe('hidden');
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
