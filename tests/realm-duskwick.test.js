// Duskwick (S-083, js/realms/recipes/lagoon.js; docs/roadmap/bible/atlas-isles.md#duskwick): the first land beyond home. Its frozen prints,
// its generation time, how much of it can be walked, its regions, the coordinates later steps build on, Wickhaven's decks and the
// Vault Stair. Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import { PALETTES, REALMS, RECIPES, generateRealm } from '../js/realms/index.js';
import { HOME_LAYERS, fogOf, hexOf } from '../js/realms/palettes.js';
import { DECK_H, LAGOON, LagoonWorld, TOWN, ellipseDist, facingOf } from '../js/realms/recipes/lagoon.js';
import { deckTop, onDeck } from '../js/realms/decks.js';
import { shapeDist } from '../js/world-collide.js';
import { landPrint } from './lib/world-print.js';
import PRINT from './fixtures/realm-prints/duskwick.json';

const R = REALMS.duskwick, W = generateRealm('duskwick'), { size, half } = W;
const cell = (x, z) => Math.floor(z + half) * size + Math.floor(x + half);
const reached = (x, z) => W.reach[cell(x, z)] === 1;
const region = (x, z) => W.regions[W.regionAt(x, z)].id;
const ray = (deg, rho) => [Math.sin((deg * Math.PI) / 180) * rho, -Math.cos((deg * Math.PI) / 180) * rho];
/** the cells a walker gets to from (x, z) over cells of `walk` that keep(cx, cz) allows */
function flood(walk, x, z, keep = () => true) {
  const seen = new Uint8Array(size * size), q = [cell(x, z)];
  seen[q[0]] = 1;
  for (let h = 0; h < q.length; h++) {
    const i = q[h] % size, j = (q[h] / size) | 0;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = (j + b) * size + i + a;
      if (i + a < 0 || j + b < 0 || i + a >= size || j + b >= size || seen[c] || !walk[c] || !keep(i + a - half + 0.5, j + b - half + 0.5)) continue;
      seen[c] = 1; q.push(c);
    }
  }
  return seen;
}

describe('the registry', () => {
  test('a hidden overworld on the lagoon recipe, the chart\'s from chapter 7 on, with a town dock and no resident parent', () => {
    expect(R).toMatchObject({ id: 'duskwick', name: 'Duskwick', kind: 'overworld', size: 448, seed: 40211, recipe: 'lagoon', palette: 'duskwick', music: 'duskwick',
      hidden: true, open: 'flag:ch7', parent: null, arrive: 'jetty', tod: null, bundle: 'duskwick', enemies: 'duskwick', dash: true, benches: 5, rootgate: true, bollard: { x: -6, z: 140 } });
    expect(R.debug).toBeUndefined();
    expect(R.lit).toBe('flag:beacon:duskwick');   // S-085: dim until the Tower's lamp burns (ch12)
    expect(PALETTES.duskwick.ambience).toEqual({ wickhaven: 'duskwick_town', towerhead: 'duskwick_shore', coralsteps: 'duskwick_shore', embersands: 'duskwick_shore' });
    expect(Object.keys(PALETTES.duskwick.ambience).sort()).toEqual(W.regions.map((r) => r.id).sort());
    expect(RECIPES.lagoon).toBe(LagoonWorld);
    expect(W).toBeInstanceOf(LagoonWorld);
  });
  test('its views are compass bearings in the engine\'s radians, on ground Pip can reach', () => {
    const want = [[-8, 128, 0, 0], [66, -72, 45, 12], [-90, 40, 90, -2], [120, -118, 220, -12]];
    R.views.forEach((v, i) => {
      const [x, z, yaw, pitch] = want[i];
      expect([v.x, v.z]).toEqual([x, z]);
      // looking along the bearing: east is +x, north −z
      expect(Math.sin(v.yaw)).toBeCloseTo(Math.sin((yaw * Math.PI) / 180), 9);
      expect(Math.cos(v.yaw)).toBeCloseTo(-Math.cos((yaw * Math.PI) / 180), 9);
      expect(v.pitch).toBeCloseTo((pitch * Math.PI) / 180, 9);
      expect(reached(x, z)).toBe(true);
    });
    expect(R.views[3].y).toBe(33.5);
  });
  test('its palette: the bible\'s sky, sea and fog, seven layers of its own and a colour for each while their art is missing', () => {
    const P = PALETTES.duskwick;
    expect(W.palette).toBe(P);
    expect(P.swatch).toEqual(['#2b2238', '#f2b45a', '#ff8f7a', '#3fa79a']);
    expect([P.water.deep, P.water.shallow, P.water.foam]).toEqual(['#1f8f95', '#3fa79a', '#fff4e0']);
    expect(P.layers).toEqual(['palmgrass', 'jungle', 'blossom', 'goldsand', 'coral', 'redearth', 'basalt'].map((k) => 'duskwick_' + k));
    expect(fogOf(P, 'wickhaven')).toEqual([30, 230, 0xf6e2c0, 0.12]);
    expect(fogOf(P, 'embersands')).toEqual([34, 250, 0xf2d6b8, 0.18]);
    expect(fogOf(P, 'coralsteps')).toEqual([32, 245, 0xe9f2ee, 0.15]);
    expect(fogOf(P, 'towerhead')).toEqual([36, 262, 0xf4e8d8, 0.12]);
    for (const k of [...HOME_LAYERS, 'cliff']) expect(hexOf(P.tint[k])).not.toBeNull();
    for (const id in PALETTES) if (id !== 'duskwick') expect(PALETTES[id].tint).toBeUndefined();   // no other land's ground changes
  });
});

describe('generation', () => {
  test('the same every time, as frozen (tests/fixtures/realm-prints/duskwick.json)', () => {
    expect(landPrint(W)).toEqual(PRINT);
    expect(landPrint(generateRealm('duskwick'))).toEqual(PRINT);
    expect(landPrint(generateRealm('duskwick', { seed: 40212 })).H).not.toBe(PRINT.H);
  });
  test('within the 1.2 s budget', () => {
    const ms = [W, generateRealm('duskwick'), generateRealm('duskwick')].map((w) => w.genMs);
    console.log(`[duskwick] genMs ${ms.map((v) => v.toFixed(0)).join(' / ')}`, W.genT);
    expect(Math.min(...ms)).toBeLessThanOrEqual(1200);
  });
});

describe('the ground', () => {
  test('74,000-86,000 m² to walk, all of it in one piece: no corridor carved, nothing cut off but the tops of the stacks and the vault', () => {
    let land = 0;
    const cut = new Map();
    const places = { gullStack: [160, -98, 8], lanternStack: [98, -176, 9], chimney1: [-152, -22, 8], chimney2: [-160, -8, 7], chimney3: [-145, -2, 7], vault: [141, -137, 17] };
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const x = i - half + 0.5, z = j - half + 0.5, h = W.hAt(x, z), c = j * size + i;
      if (h < -0.4) continue;
      if (W.reach[c]) { land++; continue; }
      if (!W.walk[c]) continue;
      const at = Object.keys(places).find((k) => Math.hypot(places[k][0] - x, places[k][1] - z) < places[k][2]) || (h < -0.3 ? 'waterline' : `(${x}, ${z})`);
      cut.set(at, (cut.get(at) || 0) + 1);
    }
    console.log(`[duskwick] reachable land ${land} m²`, Object.fromEntries(cut));
    expect(land).toBeGreaterThanOrEqual(74000);
    expect(land).toBeLessThanOrEqual(86000);
    expect([...cut.keys()].filter((k) => k !== 'waterline').sort()).toEqual(Object.keys(places).sort());
    expect(cut.get('waterline') || 0).toBeLessThan(5);
    expect(W.unreachable).toEqual([]);
    expect(W.carved).toBe(0);
  });

  test('the spawns and each region\'s entry point can be reached; the vault only once its gate is open', () => {
    for (const id of ['jetty', 'tower', 'rootgate']) expect([id, reached(W.spawns[id].x, W.spawns[id].z)]).toEqual([id, true]);
    for (const [id, [x, z]] of Object.entries(LAGOON.entries)) expect([id, reached(x, z), region(x, z)]).toEqual([id, true, id]);
    expect(Object.entries(W.spawns).map(([id, s]) => [id, s.x, s.z])).toEqual([['jetty', -8, 128], ['tower', 124, -104], ['rootgate', 52, -104], ['vault', 146, -134]]);
    expect(W.spawns.jetty.facing).toBeCloseTo(Math.PI, 9);
    for (const [id, deg] of [['tower', 225], ['rootgate', 157], ['vault', 200]]) expect(W.spawns[id].facing).toBeCloseTo(facingOf(deg), 9);
    for (const s of Object.values(W.spawns)) expect(W.walkable(s.x, s.z)).toBe(true);
    const V = W.spawns.vault, gate = W.gates.vaultGate;
    expect(gate).toMatchObject({ id: 'vaultGate', flag: 'mainEnding' });
    expect(gate.collider.active).toBe(true);
    expect([reached(V.x, V.z), reached(146, -140)]).toEqual([false, false]);
    const w = generateRealm('duskwick');   // (a world of its own: this one is opened)
    w.gates.vaultGate.collider.active = false;
    const open = w.bfs(w.buildWalk());
    expect([open[cell(V.x, V.z)], open[cell(146, -140)]]).toEqual([1, 1]);
  });

  test('regions: the lagoon and its shores are Wickhaven, the rest by bearing; four cards, one town, no enemies yet', () => {
    expect(W.regions.map((r) => [r.id, r.name, r.sub])).toEqual([
      ['wickhaven', 'Wickhaven', 'Stilts, moths and lamplight'], ['towerhead', 'Tower Head', 'The last light'],
      ['coralsteps', 'Coral Steps', 'Mind the coral'], ['embersands', 'Ember Sands', 'Black sand, warm toes'],
    ]);
    expect(W.regions.map((r) => [r.town === true, r.max, r.enemies.length])).toEqual([[true, 0, 0], [false, 0, 0], [false, 0, 0], [false, 0, 0]]);
    for (const [x, z, id] of [[-8, 88, 'wickhaven'], [112, -112, 'towerhead'], [126, 30, 'coralsteps'], [-118, -52, 'embersands'], [-60, -140, 'towerhead']]) expect(region(x, z)).toBe(id);
    for (const [x, z] of [[-8, 160], [-30, 160], [14, 160], ...TOWN.heads]) expect(region(x, z)).toBe('wickhaven');
    // every deck of the town is in it
    for (const b of W.bridges) if (b.deck.group !== 'vault') for (const t of [0, 0.5, 1]) expect([b.id, region(b.ax + (b.bx - b.ax) * t, b.az + (b.bz - b.az) * t)]).toEqual([b.id, 'wickhaven']);
  });

  test('the headland, the knoll, the saddle and the stacks', () => {
    for (let a = 0; a < 360; a += 15) for (const r of [0, 2, 4, 6]) {   // the Tower's clear disc
      const [dx, dz] = ray(a, r);
      expect(W.hAt(126 + dx, -124 + dz)).toBeCloseTo(14, 1);
      expect(reached(126 + dx, -124 + dz)).toBe(true);
    }
    expect(W.hAt(18, -28)).toBeGreaterThan(15.5);
    expect(W.hAt(18, -28)).toBeLessThan(19);
    expect(Math.abs(W.hAt(66, -72) - 6)).toBeLessThan(1);   // the saddle's low point, lower than both its ends
    expect(W.hAt(52, -44)).toBeGreaterThan(W.hAt(66, -72));
    expect(W.hAt(92, -94)).toBeCloseTo(14, 0);
    // cliffs all along the seaward arc: no way up or down on foot (round bearing 30 they stand further in, behind the Vault Stair)
    for (let b = -14; b <= 104; b += 2) {
      let steep = 0;
      for (let r = b > 14 && b < 52 ? 18 : 40; r < 56; r += 0.5) { const [dx, dz] = ray((b + 360) % 360, r); steep = Math.max(steep, W.slopeAt(112 + dx, -112 + dz)); }
      expect([b, steep >= 1.1]).toEqual([b, true]);
    }
    // and an even slope inland (≤ 0.84: walkable), away from the paths cut across it
    for (let b = 140; b <= 320; b += 10) { const [dx, dz] = ray(b, 52); if (W.pathDAt(112 + dx, -112 + dz) > 6 && !(Math.hypot(dx + 20, dz - 18) < 40)) expect([b, W.slopeAt(112 + dx, -112 + dz) < 0.84]).toEqual([b, true]); }
    for (const s of [...LAGOON.stacks, ...LAGOON.chimneys]) {
      expect(W.hAt(s.x, s.z)).toBeCloseTo(s.h, 3);
      for (let a = 0; a < 360; a += 30) { const [dx, dz] = ray(a, s.r + 0.3); expect(W.slopeAt(s.x + dx, s.z + dz)).toBeGreaterThan(1.5); }
    }
  });

  test('the lagoon: a wading rim, the flats, the Deep Lamp Pool, and a mouth out to sea', () => {
    const L = LAGOON.lagoon;
    for (let a = 0; a < 360; a += 10) for (const [e, h] of [[0.9, -0.3], [0.6, -1.0], [0.2, -2.4]]) {
      const x = L.x + Math.sin((a * Math.PI) / 180) * L.rx * e, z = L.z - Math.cos((a * Math.PI) / 180) * L.rz * e;
      if (z > 138) continue;   // the mouth's own depth
      expect([a, e, +W.hAt(x, z).toFixed(1)]).toEqual([a, e, h]);
      if (e === 0.9 && W.bridgeAt(x, z) === null && !W.nearColliders(x, z, 0.8, []).length) expect([a, reached(x, z)]).toEqual([a, true]);   // (0.4 m under the surface is as deep as Pip wades)
      if (e === 0.6 && W.bridgeAt(x, z) === null) expect(W.walkable(x, z)).toBe(false);
    }
    for (const z of [156, 164, 172, 180]) for (const x of [-16, -8, 0]) expect(W.hAt(x, z)).toBeCloseTo(-2.6, 1);
    const rocks = W.props.filter((p) => p.type === 'boulder');   // the Mouth Rocks
    expect(rocks).toHaveLength(16);
    for (const p of rocks) {
      expect(Math.min(Math.abs(p.x + 24), Math.abs(p.x - 8))).toBeLessThanOrEqual(0.4);
      expect(p.s * 1.29).toBeGreaterThanOrEqual(1.2 - 1e-9);
      expect(p.s * 1.29).toBeLessThanOrEqual(2.0 + 1e-9);
      expect(p.y + 1.63 * p.s).toBeGreaterThan(0.6);   // each stands clear of the sea
    }
    expect(ellipseDist(74, 0, 74, 58)).toBeCloseTo(0, 6);
    expect(ellipseDist(0, 68, 74, 58)).toBeCloseTo(10, 6);
    expect(ellipseDist(0, 0, 74, 58)).toBeCloseTo(-58, 1);
  });

  test('Ember Sands: dunes of black sand, six terraced hot pools, and the Tube, dark, with one way in', () => {
    let lo = 99, hi = 0;
    for (let a = 226; a < 290; a += 1) for (let d = 14; d < 38; d += 2) { const [x, z] = ray(a, W.shoreAt(a) - d); const h = W.hAt(x, z); if (h < 5) { lo = Math.min(lo, h); hi = Math.max(hi, h); } }
    expect(lo).toBeGreaterThan(0.4);
    expect(lo).toBeLessThan(1.2);
    expect(hi).toBeGreaterThan(3);
    const sand = [...Array(90)].map((_, i) => ray(200 + i, W.shoreAt(200 + i) - 24)).filter(([x, z]) => W.surfaceAt(x, z) === 'sand');
    expect(sand.length).toBeGreaterThan(60);   // the rest: the paths, and rock round the pools and the stacks
    const hot = W.tidePools.filter((p) => p.kind === 'hot');
    expect(LAGOON.pools.map((p) => p[2]).sort()).toEqual([3, 3.5, 4, 4, 4.5, 5]);
    expect(hot).toHaveLength(6);
    for (const [x, z, r, rim] of LAGOON.pools) {
      expect(Math.hypot(x + 118, z + 52)).toBeLessThanOrEqual(18);
      expect(rim >= 2 && rim <= 3.5).toBe(true);
      expect(W.hAt(x, z)).toBeCloseTo(rim - 0.3, 1);
      expect(reached(x, z)).toBe(true);   // toes first
      expect(W.pathDAt(x, z)).toBeGreaterThan(3);
    }
    // the Tube: shut the mouth and nothing inside is reached
    const T = LAGOON.tube, L = Math.hypot(T.bx - T.x, T.bz - T.z), ux = (T.bx - T.x) / L, uz = (T.bz - T.z) / L;
    expect(L).toBeCloseTo(30, 9);
    for (const s of [2, 10, 20, 30]) { const x = T.x + ux * s, z = T.z + uz * s; expect([s, reached(x, z), W.darkAt(x, z), Math.abs(W.hAt(x, z) - 1.2) < 0.1]).toEqual([s, true, true, true]); }
    for (const s of [8, 16]) for (const side of [-1, 1]) expect(W.hAt(T.x + ux * s + uz * 4 * side, T.z + uz * s - ux * 4 * side)).toBeCloseTo(1.2 + T.h, 0);
    const shut = flood(W.walk, -8, 128, (x, z) => Math.hypot(x - T.x - ux * 2, z - T.z - uz * 2) > 4);
    expect([shut[cell(-64, 28)], shut[cell(T.bx, T.bz)]]).toEqual([1, 0]);
    expect(W.darkAt(-64, 28)).toBe(false);
  });

  test('Coral Steps: the reef, four terraces with cliffs between them, three ramps up, the Old Fan\'s ground and the Coral Cupboard', () => {
    const S = LAGOON.steps, h = (a, d) => W.hAt(...ray(a, W.shoreAt(a) - d));
    expect(W.hAt(160, 90)).toBeGreaterThanOrEqual(0.4);
    expect(W.hAt(160, 90)).toBeLessThanOrEqual(1.0);
    for (let a = 0; a < 360; a += 30) { const [dx, dz] = ray(a, 2.5); expect(W.hAt(136 + dx, 40 + dz)).toBeCloseTo(12, 1); }
    for (const a of [95, 100, 105, 110]) {
      for (const [d, y] of [[21, 3], [33, 6], [45, 9], [56, 12]]) expect([a, d, +h(a, d).toFixed(0)]).toEqual([a, d, y]);
      for (let d = 5; d < 11; d += 1) { expect(h(a, d)).toBeGreaterThanOrEqual(0.39); expect(h(a, d)).toBeLessThanOrEqual(1.01); }
      for (const d of S.d) { let top = 0; for (let q = d - 2; q < d + 4; q += 0.25) top = Math.max(top, W.slopeAt(...ray(a, W.shoreAt(a) - q))); expect([a, d, top >= 1.1]).toEqual([a, d, true]); }
    }
    // each ramp is a walk from the reef to the top of what stands there; between the ramps there is none
    const near = (a, w) => (x, z) => Math.abs((((Math.atan2(x, -z) * 180) / Math.PI - a + 540) % 360) - 180) < w && Math.hypot(x, z) > 60;
    for (const [a, top] of [[85, 56], [120, 56], [160, 20]]) {
      const seen = flood(W.walk, ...ray(a, W.shoreAt(a) - 8), near(a, 2.5));
      expect([a, seen[cell(...ray(a, W.shoreAt(a) - top))]]).toEqual([a, 1]);
    }
    for (const a of [100, 135]) expect([a, flood(W.walk, ...ray(a, W.shoreAt(a) - 8), near(a, 10))[cell(...ray(a, W.shoreAt(a) - 20))]]).toEqual([a, 0]);
    const C = W.sites.coralCupboard, [ox, oz] = ray(LAGOON.cupboard.at, 1);
    for (const [d, dark] of [[2.5, false], [0, true], [-2.6, true]]) expect([d, reached(C.x + ox * d, C.z + oz * d), W.darkAt(C.x + ox * d, C.z + oz * d)]).toEqual([d, true, dark]);
    expect(W.hAt(C.x - ox * 6.5, C.z - oz * 6.5)).toBeGreaterThan(2.7);   // rock behind it
    const tide = W.tidePools.filter((p) => p.kind === 'tide');
    expect(tide).toHaveLength(22);
    for (const p of tide) { expect(region(p.x, p.z)).toBe('coralsteps'); expect(p.y).toBeGreaterThanOrEqual(0.4); expect(p.y).toBeLessThanOrEqual(1.05); expect(reached(p.x, p.z)).toBe(true); }
  });

  test('the paths: dry and walkable from end to end, as the atlas draws them', () => {
    const ends = { P1: [-8, 30, 121, -119], P2: [-8, 30, -140, -14], P2b: [-84, 92, -64, 28], P3: [68, 88, 160, 90], P4: [40, -20, 18, -28], P5: [-140, -14, 66, -72] };
    expect(Object.keys(W.paths)).toEqual(Object.keys(ends));
    for (const [id, [ax, az, bx, bz]] of Object.entries(ends)) {
      const P = W.paths[id], a = P[0], b = P[P.length - 1];
      expect([id, a.x, a.z, b.x, b.z]).toEqual([id, ax, az, bx, bz]);
      for (const p of P) {
        expect(W.ground(p.x, p.z)).toBeGreaterThanOrEqual(0.2);
        if (!W.walkable(p.x, p.z) || !W.isReached(W.reach, p.x, p.z, false)) throw new Error(`${id} is broken at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
      }
    }
    for (let k = 0; k < W.pathD.length; k++) if (W.pathD[k] <= 1.2 && W.H[k] < 0.2) throw new Error(`a path cell at h ${W.H[k]}`);
    // red earth underfoot on the paths; the Old Shore Walk is half grown over
    const dirt = (id) => { const P = W.paths[id]; return P.reduce((s, p) => s + W.splatB[W.splatK(p.x, p.z) * 4 + 1], 0) / P.length; };
    for (const id of ['P1', 'P2', 'P2b', 'P3', 'P4']) expect(dirt(id)).toBeGreaterThan(0.85);
    expect(dirt('P5')).toBeGreaterThan(0.25);
    expect(dirt('P5')).toBeLessThan(0.65);
  });
});

test('S-085: what hangs in the air: steam over each hot pool and off each Chimney\'s top, moths over the planks, light on open water', () => {
  const of = (k) => W.air.filter((a) => a.kind === k), pools = W.tidePools.filter((p) => p.kind === 'hot');
  expect(of('steam')).toHaveLength(9);
  for (const p of pools) expect(of('steam').filter((a) => a.x === p.x && a.z === p.z && Math.abs(a.y - p.y) < 0.2 && a.r <= p.r)).toHaveLength(1);
  for (const c of LAGOON.chimneys) expect(of('steam').filter((a) => a.x === c.x && a.z === c.z && Math.abs(a.y - c.h) < 0.5)).toHaveLength(1);
  expect(of('moth')).toHaveLength(12);
  for (const m of of('moth')) { expect(W.bridgeAt(m.x, m.z)).toBe(DECK_H); expect(region(m.x, m.z)).toBe('wickhaven'); expect(m.y - DECK_H).toBeGreaterThan(1.5); }
  expect(of('glow')).toHaveLength(18);
  for (const g of of('glow')) {
    let deck = Infinity;
    for (let a = 0; a < 360; a += 20) for (let r = 0; r < 14; r += 0.5) { const [dx, dz] = ray(a, r); if (W.bridgeAt(g.x + dx, g.z + dz) !== null) deck = Math.min(deck, r); }
    expect([g.x, g.z, W.hAt(g.x, g.z) < -0.25, deck >= 3 && deck <= 11]).toEqual([g.x, g.z, true, true]);   // on the water, and near enough to a walk to be seen
  }
  // every kind has its card, and nothing else of the land moved for them (the frozen print above)
  for (const k of new Set(W.air.map((a) => a.kind))) expect(PALETTES.duskwick.air[k]).toMatch(/^duskwick_card_/);
});

describe('Wickhaven', () => {
  const deck = (id) => W.bridges.find((b) => b.id === id), town = W.bridges.filter((b) => b.deck.group !== 'vault');
  test('the decks of the atlas at h 1.6, dry at any tide', () => {
    const S = deck('square');
    expect([S.len, S.w, (S.ax + S.bx) / 2, (S.az + S.bz) / 2]).toEqual([28, 20, -8, 88]);
    for (const b of town) expect([b.id, b.h0, b.h1, b.arch]).toEqual([b.id, DECK_H, DECK_H, 0]);
    expect(W.ground(-8, 88)).toBeCloseTo(1.6, 9);
    for (const [x, z] of [[-8, 31], [-83, 91.9], [67, 88], [-8, 139], [-6, 140], [20, 111.5]]) expect([x, z, W.bridgeAt(x, z)]).toEqual([x, z, 1.6]);
    for (const id of ['north', 'west', 'east', 'jetty', 'pier']) expect(deck(id).w).toBe(3);
    // the Long House fits its deck with a walk round it, its door on the north side
    for (const [x, z] of [[-39, 101], [-29, 101], [-39, 115], [-29, 115], [-34, 99.5]]) expect(onDeck(deck('longHouse'), x, z, 1.5)).toBe(true);
    expect(TOWN.houses.map((h) => h.slice(0, 3))).toEqual([['W1', -36, 80], ['W2', -52, 102], ['W3', -66, 80], ['N1', 6, 60], ['N2', -22, 52], ['E1', 22, 102], ['E2', 38, 78], ['E3', 52, 104]]);
    for (const [id] of TOWN.houses) { expect([deck(id).len, deck(id).w]).toEqual([8, 8]); expect(deck(id + 'plank').len).toBeLessThanOrEqual(11); }
    // where a house, the mast and the Long House will stand is kept clear
    for (const [, x, z] of TOWN.houses) expect(W.reserved.some((c) => c.x === x && c.z === z && c.r >= 4)).toBe(true);
    for (const p of [TOWN.mast, TOWN.longHouse]) expect(W.reserved.some((c) => c.x === p.x && c.z === p.z && c.r === p.r)).toBe(true);
  });
  test('on planks alone from the jetty to every house, the Long House, the bazaar pier and the three shores', () => {
    const seen = flood(W.walk, -8, 128, (x, z) => W.bridgeAt(x, z) !== null);
    for (const [id, x, z] of TOWN.houses) expect([id, seen[cell(x, z)]]).toEqual([id, 1]);
    for (const [x, z] of [[-34, 101], [-34, 115], [20, 111], [-8, 31], [-83, 92], [67, 88], [-8, 139]]) expect([x, z, seen[cell(x, z)]]).toEqual([x, z, 1]);
  });
  test('rope rails wherever a step off the edge leads into the lagoon, and none across a way on', () => {
    const rails = W.colliders.filter((c) => c.kind === 'rail' && c.bridge.deck.group !== 'vault');
    expect(rails.length).toBeGreaterThan(60);
    // no rail stands on the way: the centre lines of the boardwalks and planks are clear, body and all
    for (const b of town) if (b.w < 7) for (let t = 0; t <= b.len; t += 0.25) {
      const x = b.ax + b.dx * t, z = b.az + b.dz * t;
      for (const c of rails) if (shapeDist(c, x, z) < 0.5 && !(b.id === 'jettyHead' || (b.id === 'pier' && t < 1.6) || (b.id === 'pierLink' && t > b.len - 1))) throw new Error(`a rail across ${b.id} at (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
    // every edge is railed, open to another deck or the shore, or one of the two mooring ends
    for (const b of town) for (const [u, v, nx, nz] of [[0, 1, -b.dx, -b.dz], [1, 1, b.dx, b.dz], [2, 0, b.dz, -b.dx], [3, 0, -b.dz, b.dx]]) {
      const L = v ? b.w : b.len;
      for (let q = 0.5; q < L - 0.4; q += 0.5) {
        const along = u === 0 ? 0 : u === 1 ? b.len : q, across = v ? q - b.w / 2 : u === 2 ? b.w / 2 : -b.w / 2;
        const x = b.ax + b.dx * along + b.dz * across, z = b.az + b.dz * along - b.dx * across, ox = x + nx * 0.4, oz = z + nz * 0.4;
        if (town.some((d) => d !== b && (onDeck(d, ox, oz) || onDeck(d, x - nx * 0.1, z - nz * 0.1))) || W.hAt(ox, oz) > DECK_H - 0.36) continue;
        if (u === 1 && (b.id === 'jettyHead' || b.id === 'pier')) continue;
        if (!rails.some((c) => shapeDist(c, x, z) < 0.35)) throw new Error(`no rail on ${b.id} at (${x.toFixed(1)}, ${z.toFixed(1)})`);
      }
    }
    // the boardwalks land level with the shore: no step to climb
    for (const [id, x, z] of [['north', -8, 29.4], ['west', -84.6, 92], ['east', 68.6, 88]]) expect([id, Math.abs(W.hAt(x, z) - DECK_H) < 0.15]).toEqual([id, true]);
    const bollard = W.colliders.filter((c) => c.kind === 'bollard');
    expect(bollard.map((c) => [c.x, c.z])).toEqual([[R.bollard.x, R.bollard.z]]);
    expect(onDeck(deck('jettyHead'), R.bollard.x, R.bollard.z, 0.3)).toBe(true);
  });
});

describe('the Vault Stair', () => {
  test('six flights 1.6 m wide, each about 2.1 m down, zig-zag from the plateau to the ledge, clear of the rock under them', () => {
    const F = [1, 2, 3, 4, 5, 6].map((k) => W.bridges.find((b) => b.id === 'vault' + k));
    F.forEach((b, k) => {
      expect(b.w).toBe(1.6);
      expect(b.h0 - b.h1).toBeCloseTo(12.8 / 6, 9);
      if (k) { expect(b.h0).toBeCloseTo(F[k - 1].h1, 9); expect(b.dx * F[k - 1].dx + b.dz * F[k - 1].dz).toBeCloseTo(-1, 9); }   // back the other way
      for (let t = 0; t <= 1; t += 0.1) for (const s of [-0.7, 0, 0.7]) {
        const x = b.ax + b.dx * b.len * t + b.dz * s, z = b.az + b.dz * b.len * t - b.dx * s;
        expect(W.hAt(x, z)).toBeLessThan(deckTop(b, x, z) + 0.02);
      }
    });
    expect(F[0].h0).toBe(14);
    expect(F[5].h1).toBeCloseTo(1.2, 9);
    expect(Math.hypot(F[5].bx - 146, F[5].bz + 140)).toBeLessThan(9);   // on the ledge, a few steps from the Vault door
    for (let a = 0; a < 360; a += 30) { const [dx, dz] = ray(a, 5); expect(W.hAt(146 + dx, -140 + dz)).toBeCloseTo(1.2, 1); }
    // the gate fills its landing: nobody slips past between it and the rails
    const g = W.gates.vaultGate.collider, top = W.bridges.find((b) => b.id === 'vaultTop');
    expect(onDeck(top, g.x, g.z, 0.9)).toBe(true);
    expect(g.hz * 2).toBeGreaterThan(top.w - 0.1);
  });
});
