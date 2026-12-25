// The coverage proof of every overworld but home (S-086b, js/realms/coverage.js; docs/roadmap/bible/atlas-isles.md#coverage-rule): something for Pip in every 40 × 40 m, and a point of interest
// for every 1,250 m² of land. Home was laid out before the rule and is frozen, with no fill pass: it is not held to it (decision 37 there). A new land adds its id to LANDS, and a test here fails
// until it does. Run with `bun test`; it prints the numbers and the map of each land.
import { describe, expect, test } from 'bun:test';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { COVERAGE, FILL_MAX, POI_EVERY, coverage, coverageLine, coverageMap, poiAnchors } from '../js/realms/coverage.js';

/** the lands whose finds are placed, and how many land cells, points of interest and fills each had when its finds step closed (a land that is thinned out shows); Duskwick's eight people came with S-088, the eight stilt lamps with S-091b; Log 10 went into a Hollow with S-093b */
const LANDS = { duskwick: { cells: [62, 78], pois: 106, filled: 4 } };
/** the overworlds that are not held to the rule: home (see above), and Cloudbell, the Starling's room of 96 m in the sky with no finds of its own */
const EXEMPT = ['home', 'cloudbell'];
test('every overworld a player can come to is proved here, or is one of the two that are exempt', () => {
  const lands = Object.keys(REALMS).filter((id) => REALMS[id].kind === 'overworld' && !REALMS[id].debug);
  expect(lands.filter((id) => !EXEMPT.includes(id)).sort()).toEqual(Object.keys(LANDS).sort());
  expect(EXEMPT.filter((id) => !lands.includes(id))).toEqual([]);
});

for (const [id, want] of Object.entries(LANDS)) describe(id, () => {
  const W = generateRealm(id), r = coverage(W);
  console.log(coverageLine(id, r) + '\n' + coverageMap(W, r));
  test(`every land cell has a find, a view or a path to one, or the fill pass's curio; that helped at most ${FILL_MAX * 100} % of them`, () => {
    expect(r.cells.filter((c) => !c.by && !c.filled).map((c) => [c.x, c.z])).toEqual([]);
    expect(r.filled / r.landCells).toBeLessThanOrEqual(FILL_MAX);
    expect([r.landCells >= want.cells[0], r.landCells <= want.cells[1]]).toEqual([true, true]);
    expect(r.filled).toBe(want.filled);
    expect(r.passFind + r.passView + r.passPath + r.filled).toBe(r.landCells);
  });
  test('the fill pass helped only where nothing was, once a cell, on ground one gets to', () => {
    const fills = W.curios.filter((c) => c.fill), cell = (q) => [q.x, q.z].map((v) => Math.floor((v + W.half) / COVERAGE.cell)).join();
    expect(fills).toHaveLength(r.filled);
    expect(new Set(fills.map(cell)).size).toBe(fills.length);
    for (const f of fills) { expect([f.id, r.pois.some((p) => cell(p) === cell(f))]).toEqual([f.id, false]); expect([f.id, [-1.5, 0, 1.5].some((a) => [-1.5, 0, 1.5].some((b) => W.isReached(W.reach, f.x + a, f.z + b, false)))]).toEqual([f.id, true]); }
    const bare = coverage(generateRealm(id, { placeIsleFill: false }));   // (without the pass those cells are bare)
    expect([bare.filled, bare.failing]).toEqual([0, r.filled]);
  });
  test('a point of interest for every 1,250 m² of land', () => {
    expect(r.pois.length).toBeGreaterThanOrEqual(Math.max(64, Math.ceil(r.area / POI_EVERY)));
    expect(r.pois.length).toBe(want.pois);
    expect(new Set(r.pois.map((p) => p.kind + ' ' + p.id)).size).toBe(r.pois.length);
    const n = {}; for (const p of r.pois) n[p.kind] = (n[p.kind] || 0) + 1;
    console.log(`[coverage] ${id}:`, Object.entries(n).map(([k, v]) => `${v} ${k}`).join(', '));
  });
});

describe('the rule itself, on a flat square of land', () => {
  /** 120 × 120 m, all of it reachable, no path but one along x at z = 20 and nothing on it but what `o` says */
  const land = (o = {}) => ({ size: 120, half: 60, reach: new Uint8Array(120 * 120).fill(1), hAt: () => 1, ground(x, z) { return this.hAt(x, z); }, bridgeAt: () => null, pathDAt: (x, z) => Math.abs(z - 20.5), ...o });
  const by = (W) => coverage(W).cells.map((c) => (c.by ? c.by[0] : '#')).join('');
  test('nothing there: nine land cells, all failing; a cell of too little land is none', () => {
    expect([by(land()), coverage(land()).failing, coverage(land()).area]).toEqual(['#########', 9, 14400]);
    const W = land(); for (let k = 0; k < 40 * 40; k++) if (k >= COVERAGE.land - 1) W.reach[Math.floor(k / 40) * 120 + (k % 40)] = 0;
    expect(coverage(W).landCells).toBe(8);
    W.reach[Math.floor(159 / 40) * 120 + 39] = 1;
    expect(coverage(W).landCells).toBe(9);
  });
  test('find: the cell with something in it; the fill\'s own curio counts for its cell alone and never as a find', () => {
    expect(by(land({ secrets: [{ id: 'k1', x: -50, z: -50 }], pathDAt: () => 99 }))).toBe('f########');
    const r = coverage(land({ curios: [{ id: 'a', x: 0, z: 0, fill: true }], pathDAt: () => 99 }));
    expect([r.filled, r.failing, r.passFind, r.pois.length]).toEqual([1, 8, 0, 0]);
  });
  test('view: a high point 2 m over all its neighbours, not one of 1.9; a bench within 60 m of a cell\'s middle with the ground out of the way', () => {
    const hill = (h) => land({ hAt: (x, z) => (Math.hypot(x, z) < 5 ? 1 + h : 1), pathDAt: () => 99 });
    expect([by(hill(2.05)), by(hill(1.9))]).toEqual(['####v####', '#########']);
    // a bench in the north-west corner cell sees its row and column's next cells and the diagonal one; none farther than 60 m
    const seat = { waystones: [{ id: 'b1', x: -40, z: -40 }], pathDAt: () => 99 };
    expect(by(land(seat))).toBe('fv#vv####');
    expect(by(land({ ...seat, hAt: (x) => (x > -26 && x < -22 ? 8 : 1) }))).toBe('f##v#####');   // (a ridge along x = -24, in its own column)
  });
  test('view: what is seen must be ground one gets to; the eye is at the seat\'s own height, up on a ledge or a deck', () => {
    // the next cell to the east begins at x = -20, and a wall at x = -14 to -12 hides all of it but the strip before the wall and the wall's own top
    const seat = (y) => ({ vistas: [{ id: 'v1', x: -40, z: -40, ...(y ? { y } : null) }], pathDAt: () => 99 }), east = (W) => by(W)[1];
    const strip = { hAt: (x) => (x > -14 && x < -12 ? 9 : 1) }, W = land({ ...seat(), ...strip });
    expect(east(W)).toBe('v');
    for (let j = 0; j < 40; j++) for (let i = 40; i < 48; i++) W.reach[j * 120 + i] = 0;
    expect(east(W)).toBe('#');
    // over a ridge of 8 m: not from the ground, but from a ledge 32 m up over the same spot
    const ridge = { hAt: (x) => (x > -26 && x < -22 ? 8 : 1) };
    expect([east(land({ ...seat(), ...ridge })), east(land({ ...seat(32), ...ridge }))]).toEqual(['#', 'v']);
  });
  test('path: along it to something within 80 m, not farther, and only from a cell the path runs through', () => {
    const wide = (x) => { const W = land({ size: 200, half: 100, reach: new Uint8Array(200 * 200).fill(1), chests: [{ id: 'c1', x, z: 32 }], pathDAt: (u, z) => Math.abs(z - 30.5) }); return by(W).match(/.{5}/g); };
    expect(wide(-98)).toEqual(['#####', '#####', '#####', 'fpp##', '#####']);   // (it lies beside the path as far as x = -92; 80 m on is x = -12)
    expect(wide(-70)).toEqual(['#####', '#####', '#####', 'fpp##', '#####']);
    expect(wide(-62)).toEqual(['#####', '#####', '#####', 'fppp#', '#####']);
    const cut = land({ size: 200, half: 100, reach: new Uint8Array(200 * 200).fill(1), chests: [{ id: 'c1', x: -98, z: 32 }], pathDAt: (u, z) => (u > -66 && u < -60 ? 9 : Math.abs(z - 30.5)) });
    expect(by(cut).slice(15, 20)).toBe('f####');   // (a path that breaks off leads nowhere)
  });
  test('what counts: a curio that is a site\'s line or a gate\'s, and the gate beside a chest it keeps, are no second thing', () => {
    const W = land({ sites: { a: { x: 0, z: 0, named: true }, b: { x: 1, z: 1 } }, curios: [{ id: 'x', x: 0, z: 0, site: 'a' }, { id: 'y', x: 0, z: 0, gate: 'g' }, { id: 'z', x: 5, z: 5 }], gates: [{ id: 'g', type: 'soft_earth', x: 0, z: 0 }, { id: 't', type: 'tide_stone', x: 9, z: 9 }],
      portals: [{ id: 'p', x: 0, z: 0, piece: 'kit_hollow_door' }, { id: 'q', x: 0, z: 0 }], npcSpots: { wick: { x: 3, z: 3 } } });
    expect(poiAnchors(W).map((p) => `${p.kind} ${p.id}`)).toEqual(['hollow p', 'door q', 'site a', 'curio z', 'gate t', 'person wick']);
  });
});
