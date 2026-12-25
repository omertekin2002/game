// Duskwick (S-083, js/realms/recipes/lagoon.js; docs/roadmap/bible/atlas-isles.md#duskwick): the first land beyond home. Its frozen prints,
// its generation time, how much of it can be walked, its regions, the coordinates later steps build on, Wickhaven's decks and the
// Vault Stair; what grows and lies on it (S-084a); its landmarks, houses, lantern strings and the Tower's outer stair (S-084b). Run with `bun test`.
import { inSight } from '../js/scene-spot.js';
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import * as THREE from 'three';
import sharp from 'sharp';
import { PALETTES, REALMS, RECIPES, generateRealm } from '../js/realms/index.js';
import { HOME_LAYERS, fogOf, hexOf } from '../js/realms/palettes.js';
import { DECK_H, LAGOON, LagoonWorld, SCATTER, TOWN, ellipseDist, facingOf, sightlines } from '../js/realms/recipes/lagoon.js';
import { CORAL_TINTS, DUSK, MODELS, RIM, SKINS, SOLID } from '../js/realms/props/duskwick.js';
import { PROP_KIND, installLandModels, installPropModels, landCards, propModel } from '../js/props.js';
import { distToSeg } from '../js/util.js';
import { CHIMNEY, COLUMNS, FAN_CARDS, LONG, MAST, MODELS as BIG, VAULT_DOOR, mothLantern, vaultDoor } from '../js/realms/props/duskwick-landmarks.js';
import { TOWER, TOWER_POSTS, around, towerDecks, towerR } from '../js/realms/props/duskwick-tower.js';
import { DIM, lampsOn, onCord, poleTip } from '../js/realms/lamp-strings.js';
import { ONCE, ONE_OF } from '../js/realms/recipes/lagoon.js';
import { HIGH_ROOM, LOW_ROOM } from '../js/world-collide.js';
import { attachPost } from '../js/world-post.js';
import { portalState } from '../js/portals.js';
import { t as text } from '../js/text/index.js';
import { RAIL, deckStilts, deckTop, onDeck } from '../js/realms/decks.js';
import { realmSave, savedRealm, standable } from '../js/realms/place.js';
import { deckMeshes } from '../js/realms/decks-view.js';
import { groundOcclusion } from '../js/ground-art.js';
import { move as TM } from '../js/tune.js';
import { shapeDist } from '../js/world-collide.js';
import { REALM_SPAWNS } from '../js/data.js';
import { landPrint } from './lib/world-print.js';
import PRINT from './fixtures/realm-prints/duskwick.json';
import ATLAS from '../assets/realms/duskwick/duskwick_card_palmfrond.json';

const R = REALMS.duskwick, W = generateRealm('duskwick'), { size, half } = W;
const cell = (x, z) => Math.floor(z + half) * size + Math.floor(x + half);
const reached = (x, z) => W.reach[cell(x, z)] === 1;
const region = (x, z) => W.regions[W.regionAt(x, z)].id;
const ray = (deg, rho) => [Math.sin((deg * Math.PI) / 180) * rho, -Math.cos((deg * Math.PI) / 180) * rho];
// js/phys.js and js/ambient.js load js/core.js, which needs a window (as tests/dungeon-realm.test.js does it)
const NAMES = ['window', 'location'];
let before = [], moveCircle, headroom, penetration, petalsFall, rockRoofs, chargeRun;
beforeAll(async () => {
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  if (!globalThis.location) globalThis.location = { search: '' };
  if (!globalThis.window) globalThis.window = {};
  ({ moveCircle, headroom, penetration } = await import('../js/phys.js'));
  ({ chargeRun } = await import('../js/ai/charger.js'));
  ({ petalsFall } = await import('../js/ambient.js'));
  ({ rockRoofs } = await import('../js/realms/landmarks-view.js'));
});
afterAll(() => { for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; } });
/** Pip's feet on the move, as js/player.js moves them (js/phys.js, the ground under him), from (x, z) at height y → { p, go(dx, dz, metres a second) → how far that step got } */
function feet(x, z, y = W.hAt(x, z)) {
  const p = { x, y, z }, o = { r: 0.32, extra: null, arena: null, grounded: true, step: 0.35, slide: true, on: null };
  return { p, go(dx, dz, v = 2.7) {
    const l = Math.hypot(dx, dz) || 1, x0 = p.x, z0 = p.z;
    o.feetY = p.y;
    moveCircle(W, { pos: p }, ((dx / l) * v) / 60, ((dz / l) * v) / 60, o);
    p.y = W.groundFor(p.x, p.z, p.y, false);
    return Math.hypot(p.x - x0, p.z - z0);
  } };
}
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
  test('an overworld on the lagoon recipe, out since S-091, the chart\'s from chapter 7 on, with a town dock and no resident parent', () => {
    expect(R).toMatchObject({ id: 'duskwick', name: 'Duskwick', kind: 'overworld', size: 448, seed: 40211, recipe: 'lagoon', palette: 'duskwick', music: 'duskwick',
      hidden: false, open: 'flag:ch7', parent: null, arrive: 'jetty', tod: null, bundle: 'duskwick', enemies: 'duskwick', dash: true, benches: { b1: 'Jetty Bench', b2: 'Knoll Bench', b3: 'Tower Bench', b4: 'Pool Bench', b5: 'Fan Bench' }, rootgate: true, bollard: { x: -6, z: 140 } });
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
    // (the recipe's own: what the finds passes put on it afterwards, S-086a, is in no print)
    const bare = (o = {}) => landPrint(generateRealm('duskwick', { postPasses: false, ...o }));
    expect(bare()).toEqual(PRINT);
    expect(bare()).toEqual(PRINT);
    expect(landPrint(W).H).toBe(PRINT.H); expect(landPrint(W).walk).toBe(PRINT.walk); expect(landPrint(W).reach).toBe(PRINT.reach);
    expect(bare({ seed: 40212 }).H).not.toBe(PRINT.H);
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
    const places = { gullStack: [160, -98, 8], lanternStack: [98, -176, 9], vault: [141, -137, 17] };   // (the Chimneys are solid, tops and all: S-084b)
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
    expect(Object.entries(generateRealm('duskwick', { postPasses: false }).spawns).map(([id, s]) => [id, s.x, s.z])).toEqual([['jetty', -8, 128], ['tower', 124, -104], ['rootgate', 52, -104], ['vault', 146, -134], ['library', -34, 99.5]]);
    // (as the recipe leaves them; the root-gate's then goes before the door of that: S-086a)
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

  test('regions: the lagoon and its shores are Wickhaven, the rest by bearing; four cards, one town, and each wild one its own spawn table (S-089)', () => {
    expect(W.regions.map((r) => [r.id, r.name, r.sub])).toEqual([
      ['wickhaven', 'Wickhaven', 'Stilts, moths and lamplight'], ['towerhead', 'Tower Head', 'The last light'],
      ['coralsteps', 'Coral Steps', 'Mind the coral'], ['embersands', 'Ember Sands', 'Black sand, warm toes'],
    ]);
    expect(W.regions.map((r) => [r.town === true, r.max, r.enemies.length])).toEqual([[true, 0, 0], [false, 5, 2], [false, 5, 2], [false, 6, 2]]);
    for (const r of W.regions) expect({ enemies: r.enemies, max: r.max }).toEqual(REALM_SPAWNS.duskwick[r.id]);
    for (const [x, z, id] of [[-8, 88, 'wickhaven'], [112, -112, 'towerhead'], [126, 30, 'coralsteps'], [-118, -52, 'embersands'], [-60, -140, 'towerhead']]) expect(region(x, z)).toBe(id);
    for (const [x, z] of [[-8, 160], [-30, 160], [14, 160], ...TOWN.heads]) expect(region(x, z)).toBe('wickhaven');
    // along each path the regions come in this order and no other: no card on the way that does not belong there (P1 over the knoll crossed a wedge of Coral Steps)
    const along = (id) => W.paths[id].map((p) => region(p.x, p.z)).filter((r, i, a) => r !== a[i - 1]);
    expect(Object.fromEntries(Object.keys(W.paths).map((id) => [id, along(id)]))).toEqual({
      P1: ['wickhaven', 'towerhead'], P2: ['wickhaven', 'embersands'], P2b: ['wickhaven', 'embersands'], P3: ['wickhaven', 'coralsteps'], P4: ['towerhead'], P5: ['embersands', 'towerhead'],
    });
    for (let a = 0; a < 360; a += 10) for (const rho of [2, 20, 50]) { const [x, z] = ray(a, rho); expect(['towerhead', 'wickhaven']).toContain(region(x, z)); }   // the middle is the knoll's
    // every deck of the town is in it
    for (const b of W.bridges) if (!['vault', 'tower'].includes(b.deck.group)) for (const t of [0, 0.5, 1]) expect([b.id, region(b.ax + (b.bx - b.ax) * t, b.az + (b.bz - b.az) * t)]).toEqual([b.id, 'wickhaven']);
  });

  test('the headland, the knoll, the saddle and the stacks', () => {
    for (let a = 0; a < 360; a += 15) for (const r of [0, 2, 4, 6]) {   // the Tower's level disc, and a way round its foot
      const [dx, dz] = ray(a, r);
      expect(W.hAt(126 + dx, -124 + dz)).toBeCloseTo(14, 1);
      if (r < 6 || (a > 210 && a < 330)) expect([a, r, r < 6 ? reached(126 + dx, -124 + dz) : false]).toEqual([a, r, false]); else expect([a, reached(126 + dx, -124 + dz)]).toEqual([a, true]);   // (its stair stands to the west)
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
    // and an even slope inland, ≤ 0.7 the whole way down, away from the paths cut across it; ≤ 0.76 where the saddle's shoulder runs into it
    const S = LAGOON.saddle.crest;
    let n = 0;
    for (let b = 135; b <= 315; b += 3) for (let r = 42; r <= 62; r += 0.5) {
      const [dx, dz] = ray(b, r), x = 112 + dx, z = -112 + dz;
      if (W.pathDAt(x, z) < 6) continue;
      const by = Math.min(...S.slice(1).map((q, i) => distToSeg(x, z, S[i][0], S[i][1], q[0], q[1]))) < 32;
      expect([b, r, W.slopeAt(x, z) <= (by ? 0.76 : 0.7)]).toEqual([b, r, true]);
      if (!by) n++;
    }
    expect(n).toBeGreaterThan(1000);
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
      // its water lies whole: no bank of a path, no neighbour's rim comes up through it
      const pool = hot.find((p) => p.x === x && p.z === z);
      for (let a = 0; a < 360; a += 10) for (let d = 0; d <= pool.r; d += 0.25) { const [dx, dz] = ray(a, d); expect([x, z, a, d, W.hAt(x + dx, z + dz) - pool.y < 0.05]).toEqual([x, z, a, d, true]); }
      expect(W.surfaceAt(x, z, W.hAt(x, z))).toBe('water');
    }
    // the Tube: shut the mouth and nothing inside is reached
    const T = LAGOON.tube, L = Math.hypot(T.bx - T.x, T.bz - T.z), ux = (T.bx - T.x) / L, uz = (T.bz - T.z) / L;
    expect(L).toBeCloseTo(30, 9);
    for (const s of [2, 10, 20, 30]) { const x = T.x + ux * s, z = T.z + uz * s; expect([s, reached(x, z), W.darkAt(x, z), Math.abs(W.hAt(x, z) - 1.2) < 0.1]).toEqual([s, true, true, true]); }
    for (const s of [8, 16]) for (const side of [-1, 1]) expect(W.hAt(T.x + ux * s + uz * 4 * side, T.z + uz * s - ux * 4 * side)).toBeCloseTo(1.2 + T.h, 0);
    const shut = flood(W.walk, -8, 128, (x, z) => Math.hypot(x - T.x - ux * 2, z - T.z - uz * 2) > 4);
    expect([shut[cell(-64, 28)], shut[cell(T.bx, T.bz)]]).toEqual([1, 0]);
    expect(W.darkAt(-64, 28)).toBe(false);
    // dark from wall to wall, and nowhere outside the ridge
    for (let s = 0.75; s < L; s += 0.25) for (let lat = -1.95; lat <= 1.95; lat += 0.3) expect([s, lat, W.darkAt(T.x + ux * s + uz * lat, T.z + uz * s - ux * lat)]).toEqual([s, lat, true]);
    for (let a = 0; a < 360; a += 10) for (let r = 0; r < 5; r += 0.45) { const [dx, dz] = ray(a, r); expect([a, r, W.darkAt(T.bx + dx, T.bz + dz)]).toEqual([a, r, true]); }
    for (let i = 0; i < size * size; i++) if (W.dark[i]) { const x = (i % size) - half + 0.5, z = ((i / size) | 0) - half + 0.5; expect(Math.min(distToSeg(x, z, T.x, T.z, T.bx, T.bz), Math.hypot(x - T.bx, z - T.bz) - 3, Math.hypot(x - W.sites.coralCupboard.x, z - W.sites.coralCupboard.z) - 3.5)).toBeLessThan(4); }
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
    for (let t = 0.2; t <= 3.8; t += 0.4) for (let lat = -1.9; lat <= 1.9; lat += 0.38) expect([t, lat, W.darkAt(C.x - ox * (t - 0.6) - oz * lat, C.z - oz * (t - 0.6) + ox * lat)]).toEqual([t, lat, true]);   // all its 4 x 4 m
    // how wide the ramps came out, over which the whole climb can be walked: 3 m cuts with eased sides, and twice that where P3 runs down them (atlas-isles.md, decision 31)
    const width = (a, d) => {
      const r0 = W.shoreAt(a), [ux, uz] = ray(a, 1), ok = (l) => { for (let q = d - 3; q < d + 9; q += 0.2) if (W.slopeAt(ux * (r0 - q) - uz * l, uz * (r0 - q) + ux * l) >= 0.84) return false; return true; };
      let lo = 0, hi = 0;
      while (lo > -9 && ok(lo - 0.1)) lo -= 0.1;
      while (hi < 9 && ok(hi + 0.1)) hi += 0.1;
      return hi - lo;
    };
    for (const [a, risers, lo, hi] of [[85, 4, 3, 5.2], [120, 4, 5.5, 7], [160, 1, 3, 4.6]]) for (const d of S.d.slice(0, risers)) { const w = width(a, d); expect([a, d, w >= lo && w <= hi]).toEqual([a, d, true]); }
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

test('what the ground sounds and dusts like: bare basalt is stone, coral rubble is sand, planks are wood to feet on them only', () => {
  const T = LAGOON.tube, at = (x, z) => W.surfaceAt(x, z, W.hAt(x, z));
  for (const s of [0.2, 0.5, 0.8, 1]) { const x = T.x + (T.bx - T.x) * s, z = T.z + (T.bz - T.z) * s; expect([at(x, z), W.dustColor(x, z)]).toEqual(['stone', 0xb9adc6]); }
  let rock = 0, dark = 0;
  for (let i = 0; i < size * size; i++) if (W.walk[i] && W.dark[i]) { const x = (i % size) - half + 0.5, z = ((i / size) | 0) - half + 0.5; dark++; expect([x, z, at(x, z), W.dustColor(x, z)]).toEqual([x, z, 'stone', 0xb9adc6]); }   // (the Cupboard's floor too, though the reef's sand runs in there: js/terrain.js draws it as rock)
  expect(dark).toBeGreaterThan(100);
  for (let i = 0; i < size * size; i++) if (W.walk[i]) {
    const x = (i % size) - half + 0.5, z = ((i / size) | 0) - half + 0.5;
    if (W.splatB[W.splatK(x, z) * 4 + 2] > 0.6 && W.bridgeAt(x, z) === null) { rock++; expect(['stone', 'water']).toContain(at(x, z)); }
  }
  expect(rock).toBeGreaterThan(2000);
  expect([at(...ray(100, W.shoreAt(100) - 8)), at(0, -60), W.surfaceAt(-8, 88), W.surfaceAt(-8, 88, 1.6), W.surfaceAt(-8, 38, -0.3)]).toEqual(['sand', 'grass', 'wood', 'wood', 'sand']);
});

test('the bloom\'s petals fall where they did when it shipped, and on no land across the sea', () => {
  for (const id in REALMS) expect([id, petalsFall(id, 0)]).toEqual([id, id === 'home' || id === 'cloudbell']);
  for (const reg of [1, 2, 3]) expect([petalsFall('home', reg), petalsFall('duskwick', reg)]).toEqual([false, false]);
});

describe('Wickhaven', () => {
  const deck = (id) => W.bridges.find((b) => b.id === id), town = W.bridges.filter((b) => !['vault', 'tower'].includes(b.deck.group));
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
    for (const [id, x, z, px, pz] of TOWN.houses) { const l = Math.hypot(px - x, pz - z), at = (d) => cell(x + ((px - x) * d) / l, z + ((pz - z) * d) / l); expect([id, seen[at(3.4)], W.walk[at(0)]]).toEqual([id, 1, 0]); }   // to its doorstep; the house itself is solid
    for (const [x, z] of [[-34, 100.4], [-34, 116], [-40.4, 108], [-27.6, 108], [20, 111], [-8, 31], [-83, 92], [67, 88], [-8, 139]]) expect([x, z, seen[cell(x, z)]]).toEqual([x, z, 1]);
  });
  test('rope rails wherever a step off the edge leads into the lagoon, and none across a way on', () => {
    const rails = W.colliders.filter((c) => c.kind === 'rail' && !['vault', 'tower'].includes(c.bridge.deck.group));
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
    expect(bollard.map((c) => [c.x, c.z])).toEqual([[R.bollard.x, R.bollard.z], TOWN.mooring.bollard]);   // the Dandelion's, and the empty mooring on the bazaar pier
    expect(onDeck(deck('pier'), ...TOWN.mooring.bollard, 0.3)).toBe(true);
    expect(onDeck(deck('jettyHead'), R.bollard.x, R.bollard.z, 0.3)).toBe(true);
  });
  test('no way off the open end of the jetty or the pier, and none in under the town: over deep water the planks are ground only to feet on them', () => {
    const at = (p) => [p.x, p.y, p.z].map((v) => +v.toFixed(2));
    for (const [x, z] of [[-8, 139], [19.4, 110.6]]) for (const [dx, dz] of [[0, 1], [1, 1], [-1, 1], [0.3, 1], [-0.3, 1], [1, 0.3], [-1, 0.3]]) {
      const q = feet(x, z, DECK_H);
      for (let i = 0; i < 300; i++) q.go(dx, dz, 5.8);
      expect([x, dx, dz, q.p.y, W.bridgeAt(q.p.x, q.p.z), at(q.p)]).toEqual([x, dx, dz, DECK_H, DECK_H, at(q.p)]);
    }
    // the berth before it is too deep to stand in; the rim goes on round it
    for (let x = -11; x <= -5; x += 0.5) for (let z = 140.6; z < 142.6; z += 0.4) expect([x, z, W.walkable(x, z)]).toEqual([x, z, false]);
    for (let x = -30; x <= 14; x += 1) expect([x, reached(x, 145.5)]).toEqual([x, true]);
    // wading north from before the jetty (what let him in under the whole town)
    for (const x of [-12, -10, -8, -6, -4]) {
      const q = feet(x, 145);
      for (let i = 0; i < 900; i++) { q.go(0, -1); expect(W.bridgeAt(q.p.x, q.p.z)).toBeNull(); }
    }
    // the question asked of every spot: with his feet on the bed, a deck over deep water is no ground
    for (const b of town) for (let t = 0.5; t < b.len; t += 1) { const x = b.ax + b.dx * t, z = b.az + b.dz * t, h = W.hAt(x, z); expect(W.walkable(x, z, DECK_H)).toBe(true); expect(W.walkable(x, z)).toBe(true); if (h < -0.4 || (DECK_H - h < LOW_ROOM && DECK_H - h > 0.3)) expect([b.id, t, W.walkable(x, z, h)]).toEqual([b.id, t, false]); }
  });
  test('he wades the rim all the way round, in under the three boardwalks and out again, with room for his head and stilts to go round', () => {
    const L = LAGOON.lagoon, on = (a) => [L.x + Math.sin(a) * L.rx * 0.91, L.z + Math.cos(a) * L.rz * 0.91];
    for (const dir of [1, -1]) {
      let a = dir * 0.35, n = 0, high = -9, step = 0;
      const q = feet(...on(a)), under = new Set();
      for (; Math.abs(a) < 2 * Math.PI - 0.35 && n < 12000; n++) {
        const [x, z] = on(a);
        if (Math.hypot(x - q.p.x, z - q.p.z) < 0.5) { a += dir * 0.005; continue; }
        const s = q.go(x - q.p.x, z - q.p.z);
        step = Math.max(step, s); high = Math.max(high, q.p.y);
        for (const b of town) if (onDeck(b, q.p.x, q.p.z)) under.add(b.id);
      }
      expect(Math.abs(a)).toBeGreaterThan(2 * Math.PI - 0.36);   // all round
      expect(['north', 'west', 'east'].filter((id) => under.has(id))).toEqual(['north', 'west', 'east']);
      expect(high).toBeLessThan(0);         // never up on the planks
      expect(step).toBeLessThan(0.05);      // and never shoved
    }
    // toward a landing the planks come down to meet the bank: he stops where his head would touch, and is not pushed out through the ropes
    for (const [x, z, dx, dz] of [[-8, 40, 0, -1], [-76, 91.8, -1, 0], [60, 88, 1, 0]]) {
      const q = feet(x, z);
      for (let i = 0; i < 900; i++) expect(q.go(dx, dz)).toBeLessThan(0.05);
      expect([onDeck(deck(x === -8 ? 'north' : x < 0 ? 'west' : 'east'), q.p.x, q.p.z), q.p.y < 0.15]).toEqual([true, true]);
      expect(penetration(W, q.p.x, q.p.z, 0.32, q.p.y)).toBeLessThan(0.01);
      expect(headroom(W, q.p.x, q.p.z, 0.32, q.p.y)).toBeLessThan(DECK_H - 1.2);   // a hop there stops under the beams
    }
    // the stilts are where the picture has them, solid to who is below and to nobody above
    const stilts = W.colliders.filter((c) => c.kind === 'stilt'), S = deckStilts(W), s = stilts.find((c) => Math.abs(c.x + 9.3) < 0.1 && c.z > 34 && c.z < 45);
    expect(stilts).toHaveLength(S.length + W.props.filter((p) => p.type === 'kit_jetty_post').length);
    expect(S.length).toBeGreaterThan(150);
    expect(penetration(W, s.x, s.z, 0.32, W.hAt(s.x, s.z))).toBeGreaterThan(0.3);
    expect(stilts.every((c) => c.below && c.camTop < c.y0) && S.every((q) => q.top < deckTop(q.deck, q.x, q.z))).toBe(true);
    expect([penetration(W, s.x + 0.35, s.z, 0.32, DECK_H), penetration(W, s.x + 0.35, s.z, 0.32, W.hAt(s.x, s.z)) > 0.05]).toEqual([0, true]);
    for (const id of ['cloudbell', 'sandbox']) expect(generateRealm(id).decks).toBeUndefined();   // a world without decks asks every question as it did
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

describe('what grows and lies on it (S-084a)', () => {
  const up = W.props.filter((p) => !p.removed), of = (t) => up.filter((p) => p.type === t), dist = (p, x, z) => Math.hypot(p.x - x, p.z - z);
  const TYPE = { palm: 'tree_palm', rock: 'rock', bush: 'bush', shrub: 'duskwick_coral_shrub', fan: 'duskwick_coral_small', driftwood: 'duskwick_driftwood', grass: 'grass', flowers: 'flowers', shell: 'shell' };
  const LINES = sightlines(), deckAt = (x, z, pad) => W.bridges.some((b) => distToSeg(x, z, b.ax, b.az, b.bx, b.bz) < b.w / 2 + pad);

  test('fifteen types strewn over it, each with a model; the shipped ones keep their type and wear this land\'s colours', () => {
    const types = [...new Set([...W.props, ...W.deco].map((p) => p.type))].filter((t) => !Object.hasOwn(BIG, t)).sort();
    expect(types).toEqual(['boulder', 'bush', 'duskwick_coconut_pile', 'duskwick_coral_shrub', 'duskwick_coral_small', 'duskwick_driftwood', 'duskwick_hot_pool_rim', 'duskwick_lamp_hook_post',
      'flowers', 'grass', 'kit_jetty_post', 'pot', 'rock', 'shell', 'tree_palm']);
    expect(types.every((t) => W.scatterTypes.includes(t))).toBe(true);
    expect(W.palette.props).toBe('duskwick');
    for (const id in PALETTES) if (id !== 'duskwick') expect(PALETTES[id].props).toBeUndefined();   // no other land's rocks and palms change
    const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
    const LIMIT = { duskwick_coral_shrub: 220, duskwick_coral_small: 140, duskwick_driftwood: 120, duskwick_coconut_pile: 200, duskwick_hot_pool_rim: 300, duskwick_lamp_hook_post: 120, kit_jetty_post: 40 };
    for (const t in LIMIT) { const m = propModel(t); expect([t, tris(m.geo) <= LIMIT[t], PROP_KIND[t]]).toEqual([t, true, 'solid']); expect(m.ol).not.toBeNull(); }
    expect(Object.keys(MODELS).every((t) => types.includes(t))).toBe(true);
    const size = (t) => { const g = propModel(t).geo; g.computeBoundingBox(); return g.boundingBox; };
    expect(size('duskwick_coral_shrub').max.y).toBeCloseTo(1, 1);
    expect(size('duskwick_coral_small').max.y).toBeCloseTo(0.8, 1);
    expect(size('duskwick_lamp_hook_post').max.y).toBeCloseTo(1.45, 1);
    expect(size('duskwick_driftwood').max.x - size('duskwick_driftwood').min.x).toBeCloseTo(3, 0);
    // the coral brings its own proxy, for 38-48 m
    const lod = propModel('duskwick_coral_shrub').lod;
    expect(lod.band).toEqual([38, 48]);
    expect(tris(lod.geo)).toBeLessThan(80);
  });

  test('a painted model in a slot takes the place of the code\'s, once its land\'s bundle is there', () => {
    const slot = 'duskwick_coconut_pile', code = propModel(slot).geo, g = new THREE.BoxGeometry(1, 1, 1), n = g.attributes.position.count, one = (k, size) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * size).fill(1), size));
    one('color', 3); one('_glow', 1); one('_ink', 1);
    const mesh = new THREE.Mesh(g), scene = new THREE.Group();
    mesh.name = slot; scene.add(mesh);
    try {
      installLandModels({ [slot]: { scene } }, 'sandbox');   // another land's bundle
      expect(propModel(slot).geo).toBe(code);
      installLandModels({ [slot]: { scene } }, 'duskwick');
      const painted = propModel(slot);
      expect(painted.geo.attributes.position.count).toBe(36);
      expect(painted.ol).not.toBeNull();
      installLandModels({ [slot]: { scene } }, 'duskwick');   // a second visit makes nothing new
      expect(propModel(slot)).toBe(painted);
      installLandModels({}, 'duskwick');
      expect(propModel(slot)).toBe(painted);
    } finally { installPropModels({}); }
    expect(propModel(slot).geo.attributes.position.count).toBe(code.attributes.position.count);
  });

  test('its colours: brown trunks and teal leaves, black stone, coral blossoms on the bush; home\'s models are not touched', () => {
    const mean = (g, keep) => { const c = g.attributes.color, a = [0, 0, 0]; let n = 0; for (let i = 0; i < c.count; i++) { const v = [c.getX(i), c.getY(i), c.getZ(i)]; if (keep(v, i)) { v.forEach((q, k) => { a[k] += q; }); n++; } } return a.map((q) => q / n); };
    const lin = (hex) => [16, 8, 0].map((s) => { const v = ((hex >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    const near = (a, b, tol) => a.every((v, i) => Math.abs(v - b[i]) < tol), bark = (v) => v[0] > v[1] * 1.2;
    const home = JSON.stringify([...propModel('tree_palm').geo.attributes.color.array.slice(0, 900)]);
    const palm = propModel('tree_palm', 'duskwick').geo;
    expect(near(mean(palm, bark), lin(DUSK.trunk), 0.07)).toBe(true);
    expect(near(mean(palm, (v) => !bark(v)), lin(DUSK.leaf), 0.13)).toBe(true);
    expect(palm.attributes.position).toBe(propModel('tree_palm').geo.attributes.position);   // the same shape, shared
    expect(near(mean(propModel('rock', 'duskwick').geo, () => true), lin(DUSK.basalt), 0.08)).toBe(true);
    const bush = propModel('bush', 'duskwick').geo.attributes.color, coral = lin(DUSK.coral);
    let blossom = 0;
    for (let i = 0; i < bush.count; i++) if (bush.getX(i) > 0.9 && bush.getY(i) < 0.62 && bush.getZ(i) > 0.15) blossom++;
    expect(blossom).toBeGreaterThan(100);
    expect(coral[0]).toBeCloseTo(1, 6);
    expect(JSON.stringify([...propModel('tree_palm').geo.attributes.color.array.slice(0, 900)])).toBe(home);
    expect(propModel('tree_palm').geo).not.toBe(palm);
    expect(propModel('tree_round', 'duskwick')).toBe(propModel('tree_round'));   // a type this land has no colours for
    expect(Object.keys(SKINS).sort()).toEqual(['boulder', 'bush', 'flowers', 'grass', 'rock', 'tree_palm']);
    // the tufts become the land's painted cards once they are here, from cells the atlas has
    for (const t of ['grass', 'flowers']) for (const [cell] of landCards(t, 'duskwick').quads) expect(ATLAS.cells[cell]).toBeDefined();
    expect(landCards('grass', 'home') || landCards('grass', null)).toBeNull();
    // the coral's three tones
    const tones = new Set([...of(TYPE.shrub), ...of(TYPE.fan)].map((p) => p.tint));
    expect(tones.size).toBe(3);
    CORAL_TINTS.forEach((t, i) => expect(near(t.map((v, k) => v * coral[k]), lin([DUSK.coral, DUSK.peach, DUSK.rose][i]), 0.002)).toBe(true));
  });

  test('as many of each for 100 m² of free ground as the table says, region by region', () => {
    // the free ground, counted again from what the land shows: dry, reached, off the paths, 2 m clear of the decks, out of the kept discs and the sightlines
    const free = {}, T = LAGOON.tube, ramps = LAGOON.steps.ramps.map((a) => [ray(a, W.shoreAt(a)), ray(a, W.shoreAt(a) - 62)]);
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const x = i - half + 0.5, z = j - half + 0.5;
      if (!W.walk[j * size + i] && !(W.walkable(x, z) && W.solidNear(x, z, 0.3)) || W.hAt(x, z) <= 0.1 || W.pathDAt(x, z) < 2.4 || W.darkAt(x, z)) continue;
      if (!W.reach[j * size + i] && !W.solidNear(x, z, 0.3)) continue;
      if (deckAt(x, z, 1.9) || W.reserved.some((c) => dist(c, x, z) < c.r) || LINES.some((l) => distToSeg(x, z, l.x, l.z, l.tx, l.tz) < 3.75)) continue;
      if (W.tidePools.some((p) => dist(p, x, z) < p.r + 1) || distToSeg(x, z, T.x, T.z, T.bx, T.bz) < 9 || ramps.some(([a, b]) => distToSeg(x, z, ...a, ...b) < 2.7)) continue;
      const id = region(x, z);
      free[id] = (free[id] || 0) + 1;
    }
    expect(Object.keys(W.freeGround).sort()).toEqual(Object.keys(SCATTER).sort());
    for (const id in SCATTER) expect([id, Math.abs(free[id] / W.freeGround[id] - 1) < 0.03]).toEqual([id, true]);
    expect(SCATTER).toEqual({
      wickhaven: { palm: 0.6, shrub: 0.2, bush: 0.4, rock: 0.1, driftwood: 0.1, grass: 6, flowers: 3, shell: 0.5 },
      embersands: { palm: 0.3, bush: 0.1, rock: 0.4, driftwood: 0.15, grass: 3, flowers: 1, shell: 0.3 },
      coralsteps: { palm: 0.15, shrub: 0.8, fan: 0.6, bush: 0.4, rock: 0.2, driftwood: 0.05, grass: 4, flowers: 2, shell: 0.4 },
      towerhead: { palm: 0.25, bush: 0.3, rock: 0.5, grass: 6, flowers: 3 },
    });
    const n = {};
    for (const p of [...up.filter((q) => !q.grove), ...W.deco]) { const k = region(p.x, p.z) + ' ' + p.type; n[k] = (n[k] || 0) + 1; }
    for (const id in SCATTER) for (const kind in TYPE) {
      const want = ((SCATTER[id][kind] || 0) * W.freeGround[id]) / 100, got = n[id + ' ' + TYPE[kind]] || 0;
      expect([id, kind, got, Math.abs(got - want) <= 3 + want * 0.04]).toEqual([id, kind, got, true]);
    }
    expect(W.props.filter((p) => p.removed).length).toBeLessThan(6);   // taken away again: they shut a spot off
  });

  test('none on a path, a deck, in the lagoon, on ground kept for what comes, or in water; coral by the sea, logs and shells on the beaches', () => {
    const kinds = Object.values(TYPE), all = [...up.filter((p) => kinds.includes(p.type) && !p.grove), ...W.deco];
    expect(all.length).toBeGreaterThan(5000);
    for (const p of all) {
      const at = `${p.type} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`, L = LAGOON.lagoon;
      if (W.pathDAt(p.x, p.z) < 2.4) throw new Error(at + ' on a path');
      if (deckAt(p.x, p.z, 1)) throw new Error(at + ' at a deck');
      if (ellipseDist(p.x - L.x, p.z - L.z, L.rx, L.rz) < 0 || W.hAt(p.x, p.z) < 0) throw new Error(at + ' in the water');
      for (const c of W.reserved) if (dist(p, c.x, c.z) < c.r) throw new Error(`${at} on kept ground (${c.x}, ${c.z}) r ${c.r}`);
      if (W.tidePools.some((q) => dist(p, q.x, q.z) < q.r)) throw new Error(at + ' in a pool');
    }
    for (const [x, z, r] of LAGOON.keep) expect([x, z, W.reserved.some((c) => c.x === x && c.z === z && c.r === r)]).toEqual([x, z, true]);
    const shore = (p) => Math.min(W.inland(p.x, p.z), ellipseDist(p.x - LAGOON.lagoon.x, p.z - LAGOON.lagoon.z, LAGOON.lagoon.rx, LAGOON.lagoon.rz));
    for (const p of [...of(TYPE.shrub), ...of(TYPE.fan)]) expect([p.x, p.z, W.inland(p.x, p.z) < 68 || shore(p) < 15]).toEqual([p.x, p.z, true]);
    for (const p of of(TYPE.driftwood)) {
      expect(shore(p)).toBeLessThan(9);
      expect(p.y).toBeLessThan(1.8);
      // it lies along the water's edge: its two ends are about as far from it
      const c = Math.cos(p.rot) * 1.2, s = -Math.sin(p.rot) * 1.2;
      expect(Math.abs(shore({ x: p.x + c, z: p.z + s }) - shore({ x: p.x - c, z: p.z - s }))).toBeLessThan(1.1);
    }
    for (const p of W.deco) if (p.type === 'shell') expect(shore(p)).toBeLessThan(10);
    // flowers on green ground, no tuft on bare rock
    const all4 = (t, f) => W.deco.filter((p) => p.type === t).every((p) => f(W.splatK(p.x, p.z) * 4));
    expect(all4('flowers', (k) => W.splatA[k] + W.splatA[k + 1] + W.splatA[k + 2] > 0.5)).toBe(true);
    expect(all4('grass', (k) => W.splatB[k + 2] < 0.35)).toBe(true);
  });

  test('from every entry point and bench the landmark\'s top is in sight: the land does not hide it, and nothing stands within 3 m of the line', () => {
    const top = { wickhaven: [-8, 86, 17.6], towerhead: [126, -124, 42], coralsteps: [136, 40, 27], embersands: [-152, -22, 18] };
    expect(LINES.map((l) => [l.x, l.z, l.tx, l.tz, l.top])).toEqual([
      [-8, 128, ...top.wickhaven], [44, -40, ...top.towerhead], [64, 36, ...top.coralsteps], [-64, 28, ...top.embersands],
      [-2, 97, ...top.wickhaven], [24, -26, ...top.towerhead], [80, -88, ...top.towerhead], [-108, -44, ...top.embersands], [126, 30, ...top.coralsteps],
      [-8, 128, ...top.towerhead],
    ]);
    const chimney = LAGOON.chimneys[0];
    for (const l of LINES) {
      const y = W.ground(l.x, l.z) + 1.5, L = Math.hypot(l.tx - l.x, l.tz - l.z), own = l.tx === chimney.x ? chimney.r + 1.5 : 0.5;   // (the Chimney is terrain: the ray ends on it)
      for (let s = 0.25; s < L - own; s += 0.25) {
        const t = s / L, x = l.x + (l.tx - l.x) * t, z = l.z + (l.tz - l.z) * t;
        if (W.ground(x, z) >= y + (l.top - y) * t) throw new Error(`${l.id}: the ground hides it at (${x.toFixed(1)}, ${z.toFixed(1)})`);
      }
      const inWay = up.filter((p) => p.type !== 'kit_jetty_post' && !ONCE.includes(p.type) && !(p.type === 'duskwick_chimney' && Math.hypot(p.x - l.tx, p.z - l.tz) < 25) && distToSeg(p.x, p.z, l.x, l.z, l.tx, l.tz) < 3);   // (a landmark may stand before its own top)
      expect([l.id, inWay.map((p) => p.type)]).toEqual([l.id, []]);
      for (const p of of('tree_palm')) expect([l.id, distToSeg(p.x, p.z, l.x, l.z, l.tx, l.tz) > 4.5]).toEqual([l.id, true]);   // nor does a crown reach in
      for (const d of W.deco) if (distToSeg(d.x, d.z, l.x, l.z, l.tx, l.tz) < 3) throw new Error(`${l.id}: ${d.type} in it`);
    }
    // (the jetty's pilings stand beside the first of them, lower than anyone's eye on the planks)
    for (const p of of('kit_jetty_post')) expect(p.y + 1.0).toBeLessThan(DECK_H + 1.5);
  });

  test('what has a place of its own: the Coco Grove, the Lamp Hooks, the pools\' stones, the coconuts, the pots and the pilings', () => {
    const G = LAGOON.grove, grove = up.filter((p) => p.grove);
    expect([G.x, G.z, G.r, grove.length]).toEqual([-90, 40, 9, 14]);
    const round = grove.map((p) => { const d = dist(p, G.x, G.z); expect(d).toBeGreaterThan(7.5); expect(d).toBeLessThan(11.6); expect(W.pathDAt(p.x, p.z)).toBeGreaterThanOrEqual(2.4); return Math.atan2(p.x - G.x, p.z - G.z); }).sort((a, b) => a - b);
    round.forEach((a, i) => expect(((round[(i + 1) % 14] - a + Math.PI * 4) % (Math.PI * 2)) * (180 / Math.PI)).toBeLessThan(48));   // a ring, with no side open
    expect(grove.filter((p) => Math.abs(dist(p, G.x, G.z) - 9) < 0.01).length).toBeGreaterThanOrEqual(11);   // only those the path runs through step aside

    const hooks = of('duskwick_lamp_hook_post').sort((a, b) => a.z - b.z);
    expect(hooks.length).toBeGreaterThanOrEqual(17);
    expect(hooks[0].z).toBeLessThan(21);
    expect(hooks[hooks.length - 1].z).toBeGreaterThan(58);
    let gaps = 0;
    hooks.forEach((p, i) => {
      expect(p.y).toBeCloseTo(12, 0);
      const ox = Math.sin(p.rot), oz = Math.cos(p.rot);   // its hook hangs out over the drop
      expect([p.z, W.hAt(p.x + ox * 2.8, p.z + oz * 2.8) < 10.5]).toEqual([p.z, true]);
      if (!i) return;
      const d = dist(p, hooks[i - 1].x, hooks[i - 1].z);
      if (d > 2.2) { gaps++; expect(d).toBeLessThan(13); expect(distToSeg(136, 40, p.x, p.z, hooks[i - 1].x, hooks[i - 1].z)).toBeLessThan(4); } else expect(d).toBeGreaterThanOrEqual(2);
    });
    expect(gaps).toBe(1);   // where the Old Fan stands

    const rims = of('duskwick_hot_pool_rim');
    expect(rims.map((p) => [p.x, p.z, p.s * RIM.r, p.y])).toEqual(LAGOON.pools);
    for (const p of rims) {
      // twelve stones to hop on to, and a way in that is clear to the water
      expect(W.colliders.filter((c) => c.prop === p).length).toBe(12);
      expect(W.colliders.filter((c) => c.prop === p).every((c) => c.stand)).toBe(true);
      for (let d = 0; d < RIM.r * p.s + 2; d += 0.25) { const x = p.x + Math.sin(p.rot) * d, z = p.z + Math.cos(p.rot) * d; expect([p.x, d, W.colliders.some((c) => c.prop === p && shapeDist(c, x, z) < 0.45)]).toEqual([p.x, d, false]); }
      expect(reached(p.x, p.z)).toBe(true);
    }
    const piles = of('duskwick_coconut_pile');
    expect(piles).toHaveLength(3);
    for (const [i, [x, z]] of [[-84, 46], [-98, 30], [70, -130]].entries()) { expect(dist(piles[i], x, z)).toBeLessThanOrEqual(12); expect(W.slopeAt(piles[i].x, piles[i].z)).toBeLessThan(0.2); }
    expect(of('pot')).toHaveLength(13);
    for (const p of of('pot')) { expect(p.breakable).toBe(true); expect(W.bridges.some((b) => onDeck(b, p.x, p.z, 0.25))).toBe(true); }
    for (const [id, x, z] of TOWN.houses) {   // clear of the 6 m house that comes, and of its plank
      const p = of('pot').filter((q) => dist(q, x, z) < 5.6);
      expect([id, p.length, Math.max(Math.abs(p[0].x - x), Math.abs(p[0].z - z)) > 3.35]).toEqual([id, 1, true]);
    }
    const posts = of('kit_jetty_post');
    expect(posts.length).toBeGreaterThan(28);
    for (const p of posts) { expect([p.y, p.solid]).toEqual([DECK_H, false]); expect(W.colliders.some((c) => c.kind === 'rail' && shapeDist(c, p.x, p.z) < 0.02)).toBe(true); }
  });

  test('solid as it looks: palms, stones, coral and logs stop a walker, a bush and a pot do until they are cut', () => {
    for (const t of ['tree_palm', 'rock', ...Object.keys(SOLID)]) for (const p of of(t)) expect([t, W.colliders.some((c) => c.prop === p)]).toEqual([t, true]);
    for (const p of of('bush')) expect(p.cuttable).toBe(true);
    for (const t of ['duskwick_driftwood', 'duskwick_hot_pool_rim', 'rock']) { const low = W.colliders.filter((c) => c.kind === t && c.stand); expect([t, low.length > 0]).toEqual([t, true]); for (const c of low) expect(c.y1 - c.y0).toBeLessThanOrEqual(0.75 + 1e-9); }
  });

  /** a model's highest surface over (x, z), at scale 1, or -Infinity where there is none */
  const surface = (type) => {
    const a = propModel(type).geo.attributes.position, T = [];
    for (let i = 0; i < a.count; i += 3) T.push([0, 1, 2].map((k) => [a.getX(i + k), a.getY(i + k), a.getZ(i + k)]));
    return (x, z) => T.reduce((m, [p, q, r]) => {
      const d = (q[0] - p[0]) * (r[2] - p[2]) - (r[0] - p[0]) * (q[2] - p[2]);
      if (Math.abs(d) < 1e-9) return m;
      const u = ((x - p[0]) * (r[2] - p[2]) - (r[0] - p[0]) * (z - p[2])) / d, v = ((q[0] - p[0]) * (z - p[2]) - (x - p[0]) * (q[2] - p[2])) / d;
      return u >= 0 && v >= 0 && u + v <= 1 ? Math.max(m, p[1] + (q[1] - p[1]) * u + (r[1] - p[1]) * v) : m;
    }, -Infinity);
  };
  test('a log holds Pip up from end to end, at the height of the wood, and not beside it', () => {
    const top = surface('duskwick_driftwood'), hold = SOLID.duskwick_driftwood;
    for (let u = -1.4; u <= 1.41; u += 0.1) expect([+u.toFixed(1), Math.abs(Math.min(0.42, Math.max(...[-0.08, 0, 0.08].map((v) => top(u, v)))) - hold.h) < 0.07]).toEqual([+u.toFixed(1), true]);   // (its stubs stand higher)
    for (const p of of('duskwick_driftwood')) {
      const s = p.s, cs = Math.cos(p.rot), sn = Math.sin(p.rot), c = W.colliders.find((q) => q.prop === p), at = (u, v) => { const st = W.standTop(p.x + (u * cs + v * sn) * s, p.z + (-u * sn + v * cs) * s, c.y1 + 0.1); return st && st.c === c ? st.y : null; };
      expect(c.y1).toBeCloseTo(p.y + hold.h * s, 6);
      for (let u = -1.6; u <= 1.61; u += 0.1) for (let v = -0.7; v <= 0.71; v += 0.1) {
        const y = at(u, v), off = Math.hypot(Math.max(0, Math.abs(u) - hold.hx), Math.max(0, Math.abs(v) - hold.hz)) * s;   // m beside the box
        if (Math.abs(off - TM.ledge) > 0.02) expect([p.x, +u.toFixed(1), +v.toFixed(1), y]).toEqual([p.x, +u.toFixed(1), +v.toFixed(1), off < TM.ledge ? c.y1 : null]);
      }
    }
  });

  test('a rock on a slope is set into it: its downhill side hangs no higher over the ground than it would on the flat', () => {
    const a = propModel('rock').geo.attributes.position;
    let steep = 0;
    for (const p of of('rock')) {
      const cs = Math.cos(p.rot), sn = Math.sin(p.rot), gx = W.hAt(p.x + 0.5, p.z) - W.hAt(p.x - 0.5, p.z), gz = W.hAt(p.x, p.z + 0.5) - W.hAt(p.x, p.z - 0.5), l = Math.hypot(gx, gz);
      if (l < 0.02) continue;
      let air = Infinity, flat = Infinity, top = -Infinity;
      for (let i = 0; i < a.count; i++) {
        const dx = (a.getX(i) * cs + a.getZ(i) * sn) * p.s, dz = (-a.getX(i) * sn + a.getZ(i) * cs) * p.s, up = a.getY(i) * p.s - 0.12, h = p.y + up - W.hAt(p.x + dx, p.z + dz);   // (0.12: Scenery sinks a rock so far)
        top = Math.max(top, h);
        if (-(dx * gx + dz * gz) / l < 0.35 * p.s) continue;
        air = Math.min(air, h); flat = Math.min(flat, up);
      }
      if (l > 0.3) steep++;
      expect([p.x, p.z, air - flat < 0.13, top > 0.25]).toEqual([p.x, p.z, true, true]);   // (nor is it buried)
    }
    expect(steep).toBeGreaterThan(20);
  });

  test('a piling: its rope lies against the wood, and the thin post and the stilt of the deck are gone where it stands', () => {
    const top = surface('kit_jetty_post');
    for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, y = top(Math.sin(a) * 0.148, Math.cos(a) * 0.148); expect([k, y > 0.7 && y < 0.85]).toEqual([k, true]); }   // no gap to look down into
    const posts = of('kit_jetty_post'), heads = [], feet = [];
    for (const { built } of deckMeshes(W)) { const P = built.geo.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (Math.abs(y - DECK_H - 0.98) < 0.01) heads.push([P.getX(i), P.getZ(i)]); else if (y < -0.6) feet.push([P.getX(i), P.getZ(i)]); } }
    const near = (L, x, z) => L.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.24);   // (house E1's own rail ends 0.34 m from a piling of the pier)
    for (const p of posts) expect([p.x, p.z, near(heads, p.x, p.z), near(feet, p.x, p.z)]).toEqual([p.x, p.z, false, false]);
    // (the same look finds the thin posts and the stilts where no piling stands: the two halfway between, the boardwalks')
    const alone = W.bridges.filter((b) => ['north', 'west', 'east'].includes(b.id)).flatMap((b) => b.deck.rails).filter((r) => r.y0 === r.y1 && Math.abs(r.y0 - DECK_H) < 0.01);
    expect(alone.length).toBeGreaterThan(4);
    for (const r of alone) expect([r.ax, r.az, near(heads, r.ax, r.az)]).toEqual([r.ax, r.az, true]);
    expect(feet.length).toBeGreaterThan(100);
  });

  test('the ground under it: a contact shadow by each solid thing, no wood\'s shade, bare rock in every hot pool', () => {
    const tex = groundOcclusion(W), side = tex.image.width, D = tex.image.data, at = (x, z, ch = 0) => D[(Math.floor(((z + half) / size) * side) * side + Math.floor(((x + half) / size) * side)) * 2 + ch];
    for (const t of ['duskwick_coral_shrub', 'duskwick_coral_small', 'duskwick_coconut_pile', 'duskwick_lamp_hook_post', 'duskwick_driftwood', 'rock']) for (const p of of(t)) { const u = t === 'duskwick_driftwood' ? 1.1 * p.s : 0, x = p.x + Math.cos(p.rot) * u, z = p.z - Math.sin(p.rot) * u; expect([t, p.x, p.z, at(x, z) > 100]).toEqual([t, p.x, p.z, true]); }
    expect(at(20, 125)).toBe(0);   // (the open lagoon: no mark)
    expect(D.some((v, i) => i % 2 === 1 && v > 0)).toBe(false);   // (Tower Head has the index of home's Woods)
    for (const [x, z] of LAGOON.pools) expect([x, z, W.splatB[W.splatK(x, z) * 4 + 2] > 0.95]).toEqual([x, z, true]);
  });
});

describe('the landmarks (S-084b)', () => {
  const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3, box = (g) => { g.computeBoundingBox(); return g.boundingBox; };
  const of = (t) => W.props.filter((p) => p.type === t), deck = (id) => W.bridges.find((b) => b.id === id), H = Object.fromEntries(Object.keys(BIG).map((k) => [k, propModel(k, 'duskwick')]));

  /** the triangles of a geometry as an upright test: over (x, z) → the heights at which it is met, one a triangle */
  const upright = (g) => {
    const P = g.attributes.position, idx = g.index, n = (idx ? idx.count : P.count) / 3, T = [];
    for (let i = 0; i < n; i++) { const [a, b, c] = [0, 1, 2].map((k) => { const q = idx ? idx.getX(i * 3 + k) : i * 3 + k; return [P.getX(q), P.getY(q), P.getZ(q)]; }), d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) > 1e-9) T.push([a, b, c, d, Math.min(a[0], b[0], c[0]), Math.max(a[0], b[0], c[0]), Math.min(a[2], b[2], c[2]), Math.max(a[2], b[2], c[2])]); }
    return (x, z) => { const out = []; for (const [a, b, c, d, x0, x1, z0, z1] of T) { if (x < x0 || x > x1 || z < z0 || z > z1) continue; const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) out.push(u * a[1] + v * b[1] + (1 - u - v) * c[1]); } return out; };
  };
  /** the middle of Pip at (x, z) and two rings round it, out to 0.3 m */
  const body = (x, z) => [[0, 1], [0.15, 8], [0.3, 16]].flatMap(([r, n]) => Array.from({ length: n }, (_, i) => [x + Math.sin((i / n) * 2 * Math.PI) * r, z + Math.cos((i / n) * 2 * Math.PI) * r]));
  /** Pip sent at (x, z) with the stick from `R` m off on bearing k of n → where he ends, or null (no ground to start on) */
  const sent = (x, z, R, k, n, steps = 300) => {
    const a = (k / n) * 2 * Math.PI, x0 = x + Math.sin(a) * R, z0 = z + Math.cos(a) * R, h = W.hAt(x0, z0);
    if (h < 0 || !W.walkable(x0, z0) || penetration(W, x0, z0, 0.32, h, true, null, true) > 0) return null;
    const f = feet(x0, z0);
    for (let i = 0; i < steps; i++) f.go(x - f.p.x, z - f.p.z);
    return f.p;
  };

  test('the models: their sizes and triangle budgets, each with an ink line', () => {
    for (const [type, most] of [['duskwick_tower', 7000], ['duskwick_wick_mast', 1800], ['duskwick_chimney', 900], ['duskwick_old_fan', 2400], ['duskwick_stilt_house', 1600], ['duskwick_long_house', 3200]]) {
      expect([type, tris(H[type].geo) <= most, tris(H[type].ol) > 100, PROP_KIND[type]]).toEqual([type, true, true, 'big']);
      for (const k of ['position', 'normal', 'color', 'glow']) expect(H[type].geo.attributes[k].count).toBe(H[type].geo.attributes.position.count);
      for (const v of H[type].geo.attributes.position.array) if (!Number.isFinite(v)) throw new Error(type + ': a corner is nowhere');
    }
    expect(tris(H.duskwick_tower.lod.geo)).toBeLessThanOrEqual(600);
    expect(H.duskwick_tower.lod.band[1]).toBeGreaterThan(120);
    expect(tris(mothLantern())).toBeLessThanOrEqual(60);
    expect(tris(vaultDoor().geo)).toBeLessThanOrEqual(800);
    const T = box(H.duskwick_tower.geo), P = box(H.duskwick_tower.lod.geo);
    expect(T.max.y).toBeCloseTo(28, 0); expect(P.max.y).toBeCloseTo(T.max.y, 0);   // the proxy keeps the outline
    for (const a of ['x', 'z']) for (const e of ['min', 'max']) expect(Math.abs(P[e][a] - T[e][a])).toBeLessThan(0.6);
    expect([towerR(0), towerR(28)]).toEqual([4.5, 3]);
    expect(box(H.duskwick_wick_mast.geo).max.y).toBeCloseTo(16, 0);
    const C = box(H.duskwick_chimney.geo);
    expect(C.max.y).toBeGreaterThan(18); expect(C.max.y).toBeLessThan(21);
    expect(TOWER.cap - TOWER.room).toBeCloseTo(3.5, 9);   // the lamp room, floor to cap
    // a chimney's wall meets the gold band over it along the whole of the band's lower edge: no slot to look in through
    const N = H.duskwick_chimney.geo.attributes, gold = new THREE.Color(0xc58d3c).toArray(), at = (i) => [N.position.getX(i), N.position.getY(i), N.position.getZ(i)].map((v) => v.toFixed(3)).join(), low = (i) => [N.color.getX(i), N.color.getY(i), N.color.getZ(i)].every((v, k) => Math.abs(v - gold[k]) < 1e-4);
    const lines = new Set(), bands = [];
    for (let i = 0; i < N.position.count; i += 3) { const g = [0, 1, 2].filter((k) => low(i + k)); if (g.length === 2) bands.push([at(i + g[0]), at(i + g[1])]); else for (let k = 0; k < 3; k++) lines.add([at(i + k), at(i + (k + 1) % 3)].sort().join(' ')); }
    expect(bands.length).toBeGreaterThan(40);
    expect(bands.filter((e) => !lines.has(e.sort().join(' ')))).toEqual([]);
    const S = box(H.duskwick_stilt_house.geo), L = box(H.duskwick_long_house.geo), M = box(mothLantern());
    expect(S.max.y).toBeCloseTo(6.5, 0); expect(S.max.x - S.min.x).toBeLessThan(7.4);
    expect(L.max.y).toBeGreaterThan(8.6); expect(L.max.y).toBeLessThan(9.7);
    expect([L.max.x - L.min.x, L.max.z - L.min.z].map((v) => Math.round(v))).toEqual([11, 15]);   // (10 × 14 m and its eaves)
    expect(M.max.y - M.min.y).toBeGreaterThan(0.33); expect(M.max.y - M.min.y).toBeLessThan(0.45); expect(M.max.y).toBeLessThan(0.1);   // it hangs from its origin
  });

  test('twenty-three instanced types, the kit\'s with them, and what stands but once: four landmarks, six pieces of the kit; at most 24 a land', () => {
    expect(W.scatterTypes).toEqual(['boulder', 'bush', 'duskwick_chimney', 'duskwick_coconut_pile', 'duskwick_coral_shrub', 'duskwick_coral_small', 'duskwick_driftwood', 'duskwick_hot_pool_rim', 'duskwick_lamp_hook_post', 'duskwick_moth_lantern',
      'duskwick_stilt_house', 'flowers', 'grass', 'kit_bench', 'kit_hollow_door', 'kit_jetty_lamp', 'kit_jetty_post', 'kit_ruin_lampstump', 'pot', 'rock', 'shell', 'sign', 'tree_palm']);
    expect(W.scatterTypes).toHaveLength(23);
    for (const t of ONCE) expect([t, of(t).length]).toEqual([t, 1]);
    // (the rule, systems.md #brief-gates: a type of which a land has one is not counted, so each of these must stand but once)
    const kit = [...W.ruins.map((r) => r.kind), ...W.beacons.filter((b) => b.kind !== 'lamp').map(() => 'kit_beacon'), ...W.rootGates.flatMap(() => ['kit_rootgate', 'kit_rootgate_plug']), ...W.gates.filter((g) => g.type === 'star_door').map(() => 'gate_star_door')];
    expect(kit.sort()).toEqual(ONE_OF.slice().sort());
    const drawn = new Set([...W.props, ...W.deco].map((p) => p.type).concat(W.ruins.map((r) => r.kind), 'kit_beacon', 'kit_jetty_lamp', 'duskwick_moth_lantern', 'kit_bench', 'kit_rootgate', 'kit_rootgate_plug', W.portals.flatMap((p) => p.piece || []), W.curios.flatMap((c) => c.prop || []), W.gates.flatMap((g) => (g.type === 'star_door' ? 'gate_star_door' : []))));
    expect([...drawn].sort()).toEqual([...W.scatterTypes, ...ONCE, ...ONE_OF].sort());
  });

  test('the Old Fan is 15 m tall and 13 m wide, as painted', async () => {
    const { data, info } = await sharp(new URL('../assets/realms/duskwick/duskwick_fan_card.webp', import.meta.url).pathname).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), n = info.width, lo = [], hi = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (data[(y * n + x) * 4 + 3] > 0.4 * 255) { lo[y] = Math.min(lo[y] ?? n, x); hi[y] = Math.max(hi[y] ?? 0, x + 1); }   // (what the alpha test keeps)
    let left = 9, right = -9, crown = 0;
    for (const [cx, cy, s, a] of FAN_CARDS) for (let y = 0; y < n; y++) if (hi[y]) for (const x of [lo[y], hi[y]]) {
      const u = (x / n - 0.5) * s, v = (1 - y / n - 0.02) * s, px = cx + u * Math.cos(a) - v * Math.sin(a), py = cy + u * Math.sin(a) + v * Math.cos(a);
      left = Math.min(left, px); right = Math.max(right, px); crown = Math.max(crown, py);
    }
    expect(Math.abs(crown - 15)).toBeLessThan(0.5); expect(Math.abs(right - left - 13)).toBeLessThan(0.5); expect(Math.abs(right + left)).toBeLessThan(0.5);
  });

  test('each has a badge on the map card but those the painted map shows', async () => {
    expect(W.landmarks.filter((l) => !l.drawn).map((l) => l.region)).toEqual(['wickhaven']);
    // the painting itself: where a landmark is drawn there is ink and colour; Wick Square is bare planks
    const { data, info } = await sharp(new URL('../assets/realms/duskwick/map_duskwick.webp', import.meta.url).pathname).removeAlpha().raw().toBuffer({ resolveWithObject: true }), k = info.width / size;
    const busy = (l) => { const v = []; for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const o = (Math.round((l.z + half) * k) + j) * info.width + Math.round((l.x + half) * k) + i; v.push(data[o * 3] + data[o * 3 + 1] + data[o * 3 + 2]); } const m = v.reduce((a, b) => a + b) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); };
    for (const l of W.landmarks) expect([l.region, busy(l) > 45]).toEqual([l.region, l.drawn]);
  });

  test('where they stand: the Tower on its headland, the mast on the square, the Fan on the top terrace, a house on every deck with its door to its plank', () => {
    expect(ONCE.map((t) => { const p = of(t)[0]; return [p.x, p.z, +p.y.toFixed(1)]; })).toEqual([[126, -124, 14], [-8, 86, 1.6], [136, 40, 12], [-34, 108, 1.6]]);
    expect(of('duskwick_old_fan')[0].rot).toBeCloseTo(facingOf(135), 9);   // broadside to the south-east
    expect(W.fan).toMatchObject({ x: 136, z: 40, rot: facingOf(135) });
    expect(FAN_CARDS).toHaveLength(6);
    const houses = of('duskwick_stilt_house');
    expect(houses.map((p) => [p.x, p.z])).toEqual(TOWN.houses.map((h) => [h[1], h[2]]));
    houses.forEach((p, i) => { const [, x, z, px, pz] = TOWN.houses[i], l = Math.hypot(px - x, pz - z); expect(p.y).toBe(DECK_H); expect((Math.sin(p.rot) * (px - x) + Math.cos(p.rot) * (pz - z)) / l).toBeCloseTo(1, 9); });
    // Pip gets all the way round each of them on its deck
    for (const p of [...houses, of('duskwick_long_house')[0]]) {
      const D = deck(p.type === 'duskwick_long_house' ? 'longHouse' : TOWN.houses.find((h) => h[1] === p.x && h[2] === p.z)[0]), seen = flood(W.walk, ...(() => { const s = Math.sin(p.rot), c = Math.cos(p.rot), d = p.type === 'duskwick_long_house' ? 7.5 : 3.4; return [p.x + s * d, p.z + c * d]; })(), (x, z) => onDeck(D, x, z, 0.1));
      const back = p.type === 'duskwick_long_house' ? 7.6 : 3.4;
      expect([p.x, p.z, seen[cell(p.x - Math.sin(p.rot) * back, p.z - Math.cos(p.rot) * back)]]).toEqual([p.x, p.z, 1]);
    }
    // the Long House's round window looks to the Tower
    const L = of('duskwick_long_house')[0], a = L.rot + LONG.window.turn, to = Math.atan2(126 - L.x, -124 - L.z);
    expect(Math.cos(a - to)).toBeGreaterThan(0.99);
    expect(W.landmarks.map((l) => [l.region, l.name])).toEqual([['towerhead', "The Lamplighters' Tower"], ['wickhaven', 'The Wick Mast'], ['embersands', 'The Three Chimneys'], ['coralsteps', 'The Old Fan']]);
    // from the jetty, third person's camera behind him, the Tower's fog cap still holds: it is let go farther off, and before the far plane (300 m)
    const T = W.landmarks[0], J = W.spawns.jetty, fade = PALETTES.duskwick.capFade;
    expect(fade[0]).toBeGreaterThan(Math.hypot(T.x - J.x, T.z - J.z, T.y + T.height - 3) - 0.1); expect(fade[1]).toBeLessThan(300);
    expect(T.fogCap).toBeLessThan(0.3);
    for (const id in PALETTES) if (id !== 'duskwick') expect(PALETTES[id].capFade).toBeUndefined();
  });

  test('the Chimneys\' columns hide the ground\'s own stacks, all three, and no one climbs them', () => {
    const G = H.duskwick_chimney.geo.attributes.position, up = [];   // the highest corner of the model by 0.7 m squares, at scale 1
    for (let i = 0; i < G.count; i += 3) { const xs = [0, 1, 2].map((k) => G.getX(i + k)), zs = [0, 1, 2].map((k) => G.getZ(i + k)), y = Math.min(...[0, 1, 2].map((k) => G.getY(i + k))); up.push([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), y, xs, zs]); }
    const inTri = (x, z, [xs, zs]) => { let s = 0; for (let k = 0; k < 3; k++) { const j = (k + 1) % 3, c = (xs[j] - xs[k]) * (z - zs[k]) - (zs[j] - zs[k]) * (x - xs[k]); if (Math.abs(c) < 1e-9) continue; if (s && Math.sign(c) !== s) return false; s = Math.sign(c); } return true; };
    const topAt = (x, z) => up.reduce((m, t) => (x >= t[0] && x <= t[1] && z >= t[2] && z <= t[3] && t[4] > m && inTri(x, z, [t[5], t[6]]) ? t[4] : m), -9);
    const all = of('duskwick_chimney');
    expect(all).toHaveLength(3);
    all.forEach((p, i) => {
      const c = LAGOON.chimneys[i], cs = Math.cos(p.rot), sn = Math.sin(p.rot);
      expect(CHIMNEY.h * p.s * p.stretch).toBeCloseTo(c.h, 9);
      let bare = 0, n = 0;
      for (let a = 0; a < 360; a += 12) for (let r = 2.8 * p.s; r < c.r + 0.8; r += 0.45) {
        const [dx, dz] = ray(a, r), lx = (dx * cs - dz * sn) / p.s, lz = (dx * sn + dz * cs) / p.s;
        n++; if (topAt(lx, lz) * p.s * p.stretch < W.hAt(c.x + dx, c.z + dz) - 0.35) bare++;
      }
      expect([c.x, bare / n < 0.03]).toEqual([c.x, true]);
      for (let a = 0; a < 360; a += 15) { const [dx, dz] = ray(a, c.r); expect(W.walk[cell(c.x + dx, c.z + dz)]).toBe(0); }
    });
  });

  test('the Chimneys are as solid as they are drawn: from every side he stops before the columns, and he gets round them and in between', () => {
    const high = upright(H.duskwick_chimney.geo), over = (p, x, z) => { const c = Math.cos(p.rot), n = Math.sin(p.rot), dx = (x - p.x) / p.s, dz = (z - p.z) / p.s; return Math.max(-9, ...high(dx * c - dz * n, dx * n + dz * c)) * p.s * p.stretch; };
    const all = of('duskwick_chimney');
    for (const p of all) {
      const inside = [];
      let n = 0;
      for (let k = 0; k < 48; k++) {
        const q = sent(p.x, p.z, 12.5, k, 48);
        if (!q || Math.hypot(q.x - p.x, q.z - p.z) > 10.5) continue;   // (no ground there, or the next stack in the way)
        n++;
        if (body(q.x, q.z).some(([x, z]) => over(p, x, z) > q.y + 0.35)) inside.push([k, +q.x.toFixed(1), +q.z.toFixed(1)]);
      }
      expect(n).toBeGreaterThan(20);
      expect([p.x, inside]).toEqual([p.x, []]);
      // wherever he can stand no column goes up through him, and nothing the land strews lies in one
      const within = (x, z) => Math.hypot(x - p.x, z - p.z) < 10;
      for (let x = Math.ceil(p.x - 10); x < p.x + 10; x += 0.5) for (let z = Math.ceil(p.z - 10); z < p.z + 10; z += 0.5) if (within(x, z) && reached(x, z) && penetration(W, x, z, 0.32, W.hAt(x, z), true, null, true) === 0 && over(p, x, z) > W.hAt(x, z) + 0.35) throw new Error(`rock through him at (${x}, ${z})`);
      for (const q of [...W.props, ...W.deco]) if (q !== p && !q.removed && within(q.x, q.z)) expect([q.type, q.x, q.z, over(p, q.x, q.z) > W.hAt(q.x, q.z)]).toEqual([q.type, q.x, q.z, false]);
      // right round it both ways with the stick held a little into the rock: he slides, and never catches in a corner
      for (const s of [1, -1]) {
        const k0 = [...Array(48).keys()].find((k) => { const a = (k / 48) * 2 * Math.PI, x = p.x + Math.sin(a) * 10 * p.s, z = p.z + Math.cos(a) * 10 * p.s; return W.walkable(x, z) && penetration(W, x, z, 0.32, W.hAt(x, z), true, null, true) <= 0; }), a0 = (k0 / 48) * 2 * Math.PI, f = feet(p.x + Math.sin(a0) * 10 * p.s, p.z + Math.cos(a0) * 10 * p.s);
        let turned = 0, last = a0;
        for (let i = 0; i < 4000 && Math.abs(turned) < 2 * Math.PI; i++) {
          const b = last + s * (Math.PI / 2 + 0.35);
          f.go(Math.sin(b), Math.cos(b));
          const now = Math.atan2(f.p.x - p.x, f.p.z - p.z), d = Math.atan2(Math.sin(now - last), Math.cos(now - last));
          turned += d; last += d;
        }
        expect([p.x, s, Math.abs(turned) >= 2 * Math.PI]).toEqual([p.x, s, true]);
      }
    }
    // the keepsake's place between the first two (atlas-isles.md: keep-pebble) can be walked to from the land and from the shore
    for (const [x, z] of [[-143, -12.5], [-168, -18]]) { const f = feet(x, z); for (let i = 0; i < 700 && Math.hypot(-156 - f.p.x, -15 - f.p.z) > 0.4; i++) f.go(-156 - f.p.x, -15 - f.p.z); expect([x, Math.hypot(-156 - f.p.x, -15 - f.p.z) < 0.5]).toEqual([x, true]); }
    // the vents are as high as the atlas has them; the ragged tops round them stand higher (bible decision 35)
    expect(all.map((p) => +(Math.max(...COLUMNS.map((c) => c[3] + CHIMNEY.lean * c[2])) * p.s * p.stretch).toFixed(0))).toEqual([21, 16, 13]);
  });

  test('the outer stair: six flights of 3 m on two lines, F4\'s top at h 26, the window ledge at h 32, and one way up through all of it', () => {
    const F = [1, 2, 3, 4, 5, 6].map((k) => deck('towerF' + k)), L = [1, 2, 3, 4, 5].map((k) => deck('towerL' + k)), ledge = deck('towerLedge'), walk = deck('towerWalk'), sill = deck('towerSill');
    expect(F.map((b) => [b.ax, b.az, b.bx, b.bz, b.h0, b.h1, b.w])).toEqual([0, 1, 2, 3, 4, 5].map((k) => { const x = k % 2 ? 118.6 : 120, up = k % 2 === 0; return [x, up ? -120.5 : -127.5, x, up ? -127.5 : -120.5, 14 + 3 * k, 17 + 3 * k, 1.2]; }));
    expect(L.map((b) => [+b.len.toFixed(6), b.w, b.h0, b.h1])).toEqual([17, 20, 23, 26, 29].map((h) => [2.6, 1.6, h, h]));
    expect([walk.h0, walk.w, ledge.h0, ledge.h1, ledge.w, +ledge.len.toFixed(6), sill.h0]).toEqual([32, 1.2, 32, 32, 3, 2.4, 32]);
    // the ledge: 6.2 m from the Tower's middle on bearing 225
    const [dx, dz] = ray(225, 6.2);
    expect([(ledge.ax + ledge.bx) / 2, (ledge.az + ledge.bz) / 2].map((v) => +v.toFixed(3))).toEqual([126 + dx, -124 + dz].map((v) => +v.toFixed(3)));
    expect([W.sites.towerF4, W.sites.towerLedge].map((s) => [+s.x.toFixed(1), +s.z.toFixed(1), s.y])).toEqual([[118.6, -120.5, 26], [121.6, -119.6, 32]]);
    // the glimpse (S-090): he hovers 0.8 m off the ledge's edge, and from the place he is seen from no plank, post or wall is before him, nor on his way 60 m up; from where the scene can find Pip there is, always
    const { towerPerch: P, towerView: E, towerF4: T4 } = W.sites, rise = [0.1, 0.7, 1.3, 2, 3, 5, 8, 13, 20, 40, 60], clear = (e) => rise.every((q) => inSight(W, e, { x: P.x, y: P.y + q, z: P.z }));
    expect([P.y, +(Math.hypot(P.x - 126, P.z + 124) - 7.4).toFixed(2), clear(E)]).toEqual([32, 0.8, true]);
    for (let z = -2; z <= 0.8; z += 0.2) expect([z, clear({ x: T4.x, y: T4.y + Math.min(0, (z * 3) / 7) + 0.88, z: T4.z + z })]).toEqual([z, false]);
    // F1's foot is 1.8 m from the door
    const door = W.interact.find((i) => i.kind === 'door');
    expect(Math.hypot(door.x - F[0].ax, door.z - F[0].az)).toBeCloseTo(1.8, 1);
    // each deck joins the next at one height, and nothing else at that height: a walker's line through all of them never leaves the planks
    const way = [[120, -120.4], [120, -128.3], [118.6, -128.3], [118.6, -119.7], [120, -119.7], [120, -128.3], [118.6, -128.3], [118.6, -119.7], [120, -119.7], [120, -128.3], [118.6, -128.3], [118.6, -119.9], [120.6, -119.9], [121.6, -119.6], [122.9, -120.9]];
    let y = 14, x = way[0][0], z = way[0][1];
    for (const [tx, tz] of way.slice(1)) for (let n = Math.ceil(Math.hypot(tx - x, tz - z) / 0.05), i = 1, sx = x, sz = z; i <= n; i++) {
      x = sx + ((tx - sx) * i) / n; z = sz + ((tz - sz) * i) / n;
      const o = {}, g = W.groundFor(x, z, y, true, o);
      if (Math.abs(g - y) > 0.12) throw new Error(`a step of ${(g - y).toFixed(2)} m at (${x.toFixed(2)}, ${z.toFixed(2)}, h ${y.toFixed(1)})`);
      if (g > 14.05) expect([+x.toFixed(2), +z.toFixed(2), o.on]).toEqual([+x.toFixed(2), +z.toFixed(2), 'deck']);
      // no rail, post or wall stands on the line at his height
      for (const c of W.nearColliders(x, z, 1, [])) if (!(g >= c.y1 - 0.05 || g + 1 <= c.y0) && shapeDist(c, x, z) < 0.35) throw new Error(`${c.kind} on the way at (${x.toFixed(2)}, ${z.toFixed(2)}, h ${g.toFixed(1)})`);
      y = g;
    }
    expect(y).toBe(32);
    expect(towerDecks()).toHaveLength(F.length + L.length + 3);
  });

  test('the ropes: along a flight and at its foot too high to hop over on the way down, on the ledge as high as they are drawn, for the camera everywhere', () => {
    for (const b of W.highDecks) {
      const rope = W.colliders.filter((c) => c.kind === 'rail' && c.bridge === b), foot = b.h0 !== b.h1 || /^towerL\d/.test(b.id);
      expect(rope.length).toBeGreaterThan(0);
      for (const c of rope) { const top = Math.max(deckTop(b, c.x - Math.sin(c.rot) * c.hz, c.z - Math.cos(c.rot) * c.hz), deckTop(b, c.x + Math.sin(c.rot) * c.hz, c.z + Math.cos(c.rot) * c.hz)); expect([b.id, +(c.y1 - top).toFixed(1), +(c.camTop - top).toFixed(1)]).toEqual([b.id, foot ? RAIL.hop : 0.9, 0.9]); }
    }
    expect(RAIL.hop).toBeGreaterThan(0.85 + 0.9);   // a hop, and what the planks fall away under it at a sprint
    for (const c of W.colliders) if (c.kind === 'rail' && c.bridge && !c.bridge.high) expect(c.y1).toBe(c.camTop);
  });

  test('Save & Quit and Continue: he is found on the floor he was on, up on the stair and under a boardwalk; an older save as before', () => {
    const spots = [[120, -122, 14.7], [120, -124, 21.5], [120, -124, 27.5], [118.6, -124, 24.5], [119.3, -128.3, 17], [119.3, -119.7, 26], [119.5, -119.9, 32], [121.6, -119.6, 32], [122.7, -120.7, 32], [-8, 39, -0.25], [-8, 39, DECK_H], [118.6, -124, 14], [-64, 28, W.hAt(-64, 28)]];
    for (const [x, z, y] of spots) {
      const h = Math.max(-0.25, W.groundFor(x, z, y)), o = realmSave(R, W, 'jetty', { x, y: h, z });
      const { at } = savedRealm({ facing: 1, pitch: 0, px: o.px, pz: o.pz, py: o.py, realm: o.realm }, REALMS);   // (a player's load: the land is out since S-091)
      expect([x, z, y, standable(W, at.x, at.z, at.y), Math.abs(W.groundFor(at.x, at.z, at.y, false) - h) < 0.06]).toEqual([x, z, y, true, true]);
    }
    const old = savedRealm({ px: 121.6, pz: -119.6, facing: 1, pitch: 0, realm: { id: 'duskwick', spawn: 'jetty' } }, REALMS).at;
    expect(old).toEqual({ x: 121.6, z: -119.6, facing: 1, pitch: 0 });
    expect(standable(W, old.x, old.z, old.y ?? null)).toBe(true);
    for (const py of ['x', null, NaN, {}]) expect(savedRealm({ px: 1, pz: 2, py, realm: { id: 'duskwick', spawn: 'jetty' } }, REALMS).at.y).toBeUndefined();
    expect(realmSave(REALMS.sandbox, generateRealm('sandbox'), 'centre', { x: 1, y: 2, z: 3 }).py).toBeUndefined();   // a land without decks saves what it did
  });

  test('a Sizzle Beetle at the Tower\'s foot: its drawn lane is as long as the run it gets, and no rail of the stair overhead flips it (S-089)', () => {
    let runs = 0, under = 0;
    for (let x = 108; x <= 138; x += 1.5) for (let z = -137; z <= -107; z += 1.5) {
      if (!W.walkable(x, z) || W.colliders.some((c) => c.body !== false && !c.level && shapeDist(c, x, z) < 0.5)) continue;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2, e = { r: 0.46, p: { speed: 7.5, dur: 0.8 }, pos: { x, y: W.ground(x, z), z }, canGo: () => true }, { len, end } = chargeRun(W, e, a);
        const pos = { x, y: e.pos.y, z }, o = { r: 0.46 };
        let far = 0;
        for (let i = 0; i < 48; i++) { moveCircle(W, { pos }, (Math.sin(a) * 7.5) / 60, (Math.cos(a) * 7.5) / 60, o); pos.y = W.ground(pos.x, pos.z); const d = (pos.x - x) * Math.sin(a) + (pos.z - z) * Math.cos(a); if (d < far + 0.12) break; far = d; }
        runs++;
        if (W.colliders.some((c) => c.level && c.y0 > e.pos.y + 1 && [1, 2, 3, 4, 5].some((q) => q < len && shapeDist(c, x + Math.sin(a) * q, z + Math.cos(a) * q) < 0.46))) under++;
        // (it stops short where the body only slides on: at a rock it skims; never because of what is over its head)
        if (end === 'bonk') { const px = x + Math.sin(a) * (len + 0.13), pz = z + Math.cos(a) * (len + 0.13); expect([x, z, k, far - len > 0.5 && !W.colliders.some((c) => c.body !== false && !(c.level && c.y0 > e.pos.y + 1) && shapeDist(c, px, pz) < 0.47) && W.walkable(px, pz)]).toEqual([x, z, k, false]); }
      }
    }
    expect([runs > 500, under > 20]).toEqual([true, true]);
  });

  test('high decks: only feet at their own height know them; the ground beneath is ground, and closed where there is no room for a head', () => {
    expect(W.highDecks.map((b) => b.id)).toEqual(W.bridges.filter((b) => b.deck.group === 'tower').map((b) => b.id));
    // over one spot of line A: F1 (h 15.5), F3 (21.5), F5 (27.5)
    expect([14, 15.4, 18, 21.3, 26, 40].map((y) => +W.groundFor(120, -124, y).toFixed(2))).toEqual([14, 15.5, 15.5, 21.5, 21.5, 27.5]);
    expect([W.bridgeAt(120, -124), +W.ground(120, -124).toFixed(1), W.surfaceAt(120, -124) === 'wood', W.surfaceAt(120, -124, 21.5)]).toEqual([null, 14, false, 'wood']);
    // under F1 one stands only where it is HIGH_ROOM over the ground; on it anywhere
    for (let z = -120.75; z > -127.4; z -= 0.5) { const top = 14 + (3 * (-120.5 - z)) / 7; expect([z, W.walkable(120, z)]).toEqual([z, top - W.hAt(120, z) >= HIGH_ROOM]); expect(W.walkable(120, z, top)).toBe(true); }
    expect(W.walkF(120, -121.5)).toBeLessThan(0);
    expect([W.walkable(118.6, -124), W.walkable(121.6, -119.6)]).toEqual([true, true]);   // under F2, under the ledge
    expect(reached(121.5, -118.5)).toBe(true);   // the door, though the ledge's rails hang over it
    // the grid says the same as the question
    for (let j = -132; j < -116; j++) for (let i = 114; i < 134; i++) if (W.walk[cell(i, j)]) expect([i, j, W.walkable(i + 0.5, j + 0.5)]).toEqual([i, j, true]);
    // a camera's arm stops at the planks from below, and at the floor from above
    const probe = (a, b) => { const o = { colliders: false }; const k = W.probeSegment(120, a, -124, 120, b, -124, 0.1, o); return [+(a + (b - a) * k).toFixed(1), o.kind]; };
    expect(probe(16.6, 24)).toEqual([21.1, 'deck']);
    expect(probe(20, 14)).toEqual([15.8, 'deck']);
    // home, the garden isle and the sandbox have none: every question about them is the shipped one
    for (const id of ['cloudbell', 'sandbox']) expect(generateRealm(id).highDecks).toBeUndefined();
  });

  test('the Tower\'s wall narrows with it, storey by storey, and its posts stand clear of the stair', () => {
    const wall = W.colliders.filter((c) => c.kind === 'tower' && c.x === 126 && c.z === -124).sort((a, b) => a.y0 - b.y0);
    expect(wall).toHaveLength(4);
    wall.forEach((c, i) => { expect(c.level).toBe(true); expect(c.r).toBeGreaterThanOrEqual(towerR(Math.max(0, c.y0 - 14))); expect(c.r).toBeLessThan(towerR(Math.max(0, c.y0 - 14)) + 0.5); if (i) expect(c.y0).toBe(wall[i - 1].y1); });
    expect(wall[3].y1).toBe(42);
    for (const [x, z, top] of TOWER_POSTS) for (const b of W.highDecks) {   // no post goes up through a deck
      const px = 126 + x, pz = -124 + z;
      if (14 + top > b.h0 + 0.1 && onDeck(b, px, pz, 0.02)) throw new Error(`a post through ${b.id} at (${px}, ${pz})`);
    }
    const [bx, bz] = around(TOWER.porch.r);
    expect(W.colliders.some((c) => c.kind === 'tower' && c.shape === 'obb' && shapeDist(c, 126 + bx, -124 + bz) < 0.02 && shapeDist(c, 126 + bx, -124 + bz) > -0.02)).toBe(true);
  });

  test('the locked door, its line, and the two ways in that wait for the realms behind them', () => {
    const door = W.interact.filter((i) => i.kind === 'door');
    expect(door.filter((i) => !i.house)).toHaveLength(1);   // (the eight stilt houses' are S-088's: tests/wickhaven.test.js)
    expect(door[0]).toMatchObject({ x: 121, z: -119, y: 14, name: 'Tower Door', say: 'cc.tower.door' });
    expect(text('cc.tower.door')).toBe('Locked. From the inside. Something in there is ticking.');
    expect(W.portals.filter((p) => !p.piece && p.to).map((p) => [p.id, p.x, p.z, p.to.realm, p.needs, p.back, p.verb + ' · ' + p.name])).toEqual([
      ['duskwick:tower', 121, -119, 'lamplighters_tower', 'flag:towerOpen', 'tower', "Enter · The Lamplighters' Tower"], ['duskwick:library', -34, 101, 'wick_library', 'flag:ch8', 'library', "Enter · Granny Wick's Library"]]);
    const S = { flags: { towerOpen: true, ch8: true } };
    for (const p of W.portals.filter((q) => q.to)) { expect([p.id, REALMS[p.to.realm] === undefined, portalState(p, S)]).toEqual([p.id, !p.piece, 'hidden']);   // (the Hollows are out, S-093: their doors wait for the Lantern, which this save has not got)
      expect(W.spawns[p.back]).toBeDefined(); expect(reached(W.spawns[p.back].x, W.spawns[p.back].z)).toBe(true); }
    for (const p of W.portals.filter((q) => q.piece)) expect([p.id, portalState(p, { flags: {}, items: { lantern: 1 } })]).toEqual([p.id, 'open']);
    expect(W.portals[0].facing).toBeCloseTo(facingOf(225), 9);
  });

  test('the lanterns: eight strings from the mast\'s top to the square\'s rail, one every 8 m along each walk, one by each door; one in three burns while the Tower is dark', () => {
    const S = W.lampStrings, M = TOWN.mast, square = deck('square'), strings = S.cords.slice(0, 8), n = S.lamps.length;
    for (const c of strings) {
      expect(Math.hypot(c.a[0] - M.x, c.a[2] - M.z)).toBeCloseTo(MAST.tie.r, 6);
      expect(c.a[1]).toBeCloseTo(DECK_H + MAST.tie.y, 6);
      expect(Math.min(...square.deck.rails.map((r) => distToSeg(c.b[0], c.b[2], r.ax, r.az, r.bx, r.bz)))).toBeLessThan(0.02);   // tied to a rail post
    }
    expect(new Set(strings.map((c) => c.b.join())).size).toBe(8);
    const on = (id) => S.poles.filter((p) => onDeck(deck(id), p.x, p.z));
    for (const id of Object.keys(TOWN.walks)) {
      const P = on(id), b = deck(id);
      expect([id, Math.abs(P.length - b.len / 8) <= 1]).toEqual([id, true]);
      for (let i = 1; i < P.length; i++) { const along = (p) => (p.x - b.ax) * b.dx + (p.z - b.az) * b.dz, d = along(P[i]) - along(P[i - 1]); expect(d).toBeGreaterThan(4.9); expect(d).toBeLessThan(11.1); }
      for (const p of P) { expect(b.deck.rails.some((r) => distToSeg(p.x, p.z, r.ax, r.az, r.bx, r.bz) < 0.05)).toBe(true); const [x, y, z] = poleTip(p); expect(onDeck(b, x, z, 0.5)).toBe(true); expect(y - DECK_H).toBeGreaterThan(2.2); }   // on the rail line; its lantern over the planks, over his head
    }
    expect(n).toBe(S.poles.length + 8 + LONG.lamps.length + 1 + strings.reduce((k, c, i) => k + lampsOn(c, 1.9, i).length, 0));
    const lit = S.lamps.filter((l) => l.dim).length;
    expect(DIM).toBe(3);
    expect(lit / n).toBeGreaterThan(0.26); expect(lit / n).toBeLessThan(0.4);
    strings.forEach((c, i) => { const row = lampsOn(c, 1.9, i); for (let k = 0; k + 2 < row.length; k += 3) expect(row.slice(k, k + 3).filter((l) => l.dim)).toHaveLength(1); });   // one of each three neighbours
    const top = S.lamps[n - 1];
    expect([top.s, top.dim, top.order]).toEqual([3, false, 0]);   // the great one: dark until the beacon, then the first of all
    for (const l of S.lamps) { expect(l.order).toBeGreaterThanOrEqual(0); expect(l.order).toBeLessThanOrEqual(0.9); expect(W.ground(l.x, l.z)).toBeLessThan(l.y - 0.3 * l.s); }
    expect(onCord(strings[0], 0.5)[1]).toBeCloseTo((strings[0].a[1] + strings[0].b[1]) / 2 - strings[0].sag, 9);
    // the same every time, whatever draws from the land's streams
    expect(JSON.stringify(generateRealm('duskwick').lampStrings)).toBe(JSON.stringify(S));
  });

  test('roofs and ruins: rock over the Tube and the Cupboard high enough to walk under, the ring, the arch, the lamps and the Vault door', () => {
    const T = LAGOON.tube, C = W.sites.coralCupboard;
    expect(W.rockRoofs).toHaveLength(2);
    expect([W.rockRoofs[0].bx, W.rockRoofs[0].bz, W.rockRoofs[0].half, W.rockRoofs[0].room]).toEqual([T.bx, T.bz, T.lane / 2, T.room]);
    expect(W.rockRoofs[0].under - 1.2).toBeGreaterThan(3.2);
    expect(W.rockRoofs[1].under - C.y).toBeGreaterThan(2.2);
    for (const c of W.colliders.filter((q) => q.kind === 'roof')) { expect(c.level).toBe(true); expect(c.y0 - W.hAt(c.x, c.z)).toBeGreaterThan(HIGH_ROOM); }   // nothing under them is closed
    for (const [x, z] of [[T.x, T.z], [T.bx, T.bz], [C.x, C.z]]) expect([x, z, reached(x, z)]).toEqual([x, z, true]);
    expect(W.ruins.map((r) => [r.id, r.kind, r.x, r.z])).toEqual([['duskwick:knoll-ring', 'kit_ruin_ring', 20, -32], ['duskwick:saddle-arch', 'kit_ruin_arch', 84, -86]]);
    for (const a of [0, 60, 120, 180, 240, 300]) { const [dx, dz] = ray(a, 1.7); expect(Math.abs(W.hAt(20 + dx, -32 + dz) - W.ruins[0].y)).toBeLessThan(0.12); }   // the ring lies level
    expect(W.beacons.map((b) => [b.id, b.kind, b.s, b.lit ?? false])).toEqual([['duskwick:beacon', 'beacon', 2.4, false], ['duskwick:jetty-lamp', 'lamp', 1, 'night']]);
    expect(W.beacons[0].y).toBeCloseTo(14 + TOWER.room, 9);
    expect(onDeck(deck('square'), W.beacons[1].x, W.beacons[1].z, 0.3) && !onDeck(deck('jetty'), W.beacons[1].x, W.beacons[1].z, -0.5)).toBe(true);   // at the square's end of the jetty, not on the way
    const V = W.vaultDoor;
    expect(Math.hypot(V.x - 146, V.z + 140)).toBeLessThan(12);
    expect(W.hAt(V.x, V.z + 1.6)).toBeGreaterThan(V.y + 6);   // rock behind it, the ledge before it
    expect(W.hAt(V.x, V.z - 1)).toBeCloseTo(1.2, 1);
    expect(VAULT_DOOR.lamps).toBe(100);
    // none of these solids shuts Pip out: with all that stands there after the world is made, the ruins and the lamp too
    const w = generateRealm('duskwick'); attachPost(w);
    const again = w.bfs(w.buildWalk());
    let lost = 0; for (let i = 0; i < again.length; i++) if (W.reach[i] && !again[i] && w.walk[i]) lost++;
    expect(lost).toBe(2);   // (the two cells inside the alcove behind the star door, which is to shut Pip out: S-086a)
  });

  test('the lids are as solid as they are drawn: from every side he stops before the rock, and inside nothing shoves him', () => {
    const lids = W.rockRoofs.map((r) => ({ r, met: upright(rockRoofs([r])) }));
    for (const { r, met } of lids) {
      const L = Math.hypot(r.bx - r.ax, r.bz - r.az), ux = (r.bx - r.ax) / L, uz = (r.bz - r.az) / L, half = Math.max(r.half, r.room || 0), on = (s, t) => [r.ax + ux * s + uz * t, r.az + uz * s - ux * t], rock = [];
      let n = 0;
      for (const [s, t] of [[L / 2, 0], [L, 0], [L * 0.4, half], [L, -half * 0.75]]) for (let k = 0; k < 24; k++) {
        const [x, z] = on(s, t), q = sent(x, z, half + 6.5, k, 24, 220);
        if (!q) continue;
        n++;
        for (const [bx, bz] of body(q.x, q.z)) { const Y = met(bx, bz); if (Y.length && Math.max(...Y) > q.y + 0.35 && Math.min(...Y) < q.y + 0.95) { rock.push([+q.x.toFixed(1), +q.y.toFixed(1), +q.z.toFixed(1)]); break; } }
      }
      expect(n).toBeGreaterThan(30);
      expect([r.seed, rock]).toEqual([r.seed, []]);
      // in by the mouth to the far end; standing or in a hop, no part of the lid pushes him anywhere
      const f = feet(...on(-2.5, 0)), end = r.room ? L : L - 0.4;
      for (let i = 0; i < 1500 && Math.hypot(on(end, 0)[0] - f.p.x, on(end, 0)[1] - f.p.z) > 0.4; i++) f.go(on(end, 0)[0] - f.p.x, on(end, 0)[1] - f.p.z);
      expect([r.seed, Math.hypot(on(end, 0)[0] - f.p.x, on(end, 0)[1] - f.p.z) < 0.5]).toEqual([r.seed, true]);
      const roofs = W.colliders.filter((c) => c.kind === 'roof');
      for (let s = -1; s < L + half; s += 0.4) for (let t = -half - 2; t <= half + 2; t += 0.4) {
        const [x, z] = on(s, t), h = W.hAt(x, z);
        if (!met(x, z).length || h > r.under - 1 || !W.walkable(x, z) || penetration(W, x, z, 0.32, h, true, null, true) > 0) continue;
        if (Math.min(...met(x, z)) < h + 2.05) continue;   // (at the lid's very edge it may)
        for (const c of roofs) expect([+s.toFixed(1), +t.toFixed(1), shapeDist(c, x, z) < 0.32 && c.y0 < h + 1.85]).toEqual([+s.toFixed(1), +t.toFixed(1), false]);
      }
    }
  });

  test('its painted models take a code model\'s place by slot name (assets/manifest.js: prop_duskwick_tower …)', () => {
    const geo = new THREE.BoxGeometry(1, 1, 1), n = geo.attributes.position.count;
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); geo.setAttribute('_glow', new THREE.BufferAttribute(new Float32Array(n), 1)); geo.setAttribute('_ink', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
    const mesh = new THREE.Mesh(geo); mesh.name = 'prop_duskwick_wick_mast';
    try {
      installLandModels({ prop_duskwick_wick_mast: { scene: new THREE.Group().add(mesh) } }, 'duskwick');
      expect(tris(propModel('duskwick_wick_mast', 'duskwick').geo)).toBe(12);
    } finally { installPropModels({}); }
    expect(tris(propModel('duskwick_wick_mast', 'duskwick').geo)).toBeGreaterThan(1000);
  });
});
