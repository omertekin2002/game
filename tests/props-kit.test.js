// The Lamplighter kit's models and records (S-082a, S-082b; js/props-kit.js, js/kit-mod.js Beacon, js/realms/dress.js dressKit): sizes and
// triangle budgets of docs/roadmap/bible/atlas-isles.md#shared, the Spiral's turn, the kindling, a record made whole and its solids.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import * as THREE from 'three';
import { BEACON, BENCH, JETTY_LAMP, LOG_NICHE, PILLAR_H, RING_TOP, ROOT_DOOR, SPIRALS, gateStarDoor, inlayGeo, kitBeacon, kitBench, kitHollowDoor, kitJettyLamp, kitLogNiche, kitRootgate, kitRootgatePlug,
  kitRuinArch, kitRuinLampstump, kitRuinPillar, kitRuinRing, layOn, litGeo, panesGeo, paneYaw } from '../js/props-kit.js';
import { spiralPoints } from '../js/spiral.js';
import { installPropModels, propModel, PROP_KIND } from '../js/props.js';
import { dressKit, rootGateYaw } from '../js/realms/place.js';
import { attachPost, decoCovered } from '../js/world-post.js';
import { REALMS, generateRealm } from '../js/realms/index.js';
import { RealmWorld } from '../js/realms/world-realm.js';
import { shapeDist } from '../js/world-collide.js';
import { PIECE_SOLID } from '../js/world-const.js';
import { has, txt } from '../js/text/index.js';
import { secrets } from '../js/data.js';
import { secretModel } from '../js/props.js';

// js/phys.js and js/ai/*.js load js/core.js, which needs a window (as tests/dungeon-realm.test.js does it)
const HAD = new Map(['window', 'location'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
let moveCircle, freeAhead, chargeRun;
beforeAll(async () => {
  if (!globalThis.window) globalThis.window = {};
  if (!globalThis.location) globalThis.location = { search: '' };
  ({ moveCircle } = await import('../js/phys.js')); ({ freeAhead } = await import('../js/ai/walk.js')); ({ chargeRun } = await import('../js/ai/charger.js'));
});
afterAll(() => { for (const [k, d] of HAD) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } });

const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const bounds = (g) => { g.computeBoundingBox(); return g.boundingBox; };
/** the highest point of a (non-indexed) model over (x, z): what a ray straight down meets first */
function topAt(g, x, z) {
  const p = g.attributes.position; let top = -Infinity;
  for (let i = 0; i < p.count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2].map((k) => [p.getX(k) - x, p.getZ(k) - z, p.getY(k)]), s = (q, r) => q[0] * r[1] - q[1] * r[0], u = s(b, c), v = s(c, a), w = s(a, b), n = u + v + w;
    if (Math.abs(n) > 1e-12 && [u, v, w].every((q) => q / n >= 0)) top = Math.max(top, (u * a[2] + v * b[2] + w * c[2]) / n);
  }
  return top;
}

describe('the models', () => {
  test('the bench: 1.8 m long, its seat 0.45 m up, 1.35 m tall, at most 420 triangles with its Spiral; its proxy at most 120', () => {
    const m = kitBench(), b = bounds(m.geo), l = bounds(m.lod.geo);
    expect(tris(m.geo) + tris(inlayGeo())).toBeLessThanOrEqual(420);
    expect(tris(m.lod.geo)).toBeLessThanOrEqual(120);
    expect(b.max.x - b.min.x).toBeCloseTo(1.8, 1);
    expect(b.max.y).toBeCloseTo(1.35, 2);
    expect(l.max.y).toBeCloseTo(b.max.y, 2);                 // the proxy keeps the outline
    expect(l.max.x - l.min.x).toBeCloseTo(b.max.x - b.min.x, 1);
    expect([BENCH.w, BENCH.d, BENCH.seat, BENCH.h]).toEqual([1.8, 0.55, 0.45, 1.35]);
    // the top of the seat, where he sits and toward both ends; the proxy's is as high
    for (const g of [m.geo, m.lod.geo]) for (const x of [0, -0.5, 0.5]) expect(topAt(g, x, 0.1)).toBeCloseTo(BENCH.seat, 2);
  });
  test('its back is pierced: nothing of the stone lies where the Spiral shows the sky', () => {
    for (const g of [kitBench().geo, kitBench().lod.geo]) {
      const p = g.attributes.position, at = (i) => [p.getX(i), p.getY(i) - BENCH.eye, p.getZ(i)];
      let over = 0;
      for (let i = 0; i < p.count; i += 3) {   // does a triangle of the slab's faces hold the eye of the Spiral?
        const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
        if (a[2] > -0.1 && b[2] > -0.1 && c[2] > -0.1) continue;
        const s = (q, r) => q[0] * r[1] - q[1] * r[0], u = [s(a, b), s(b, c), s(c, a)];
        if ((u.every((q) => q > 1e-9) || u.every((q) => q < -1e-9))) over++;
      }
      expect(over).toBe(0);
    }
  });
  test('the beacon: 1.6 m tall, 1 m across, at most 900 triangles with its glass; the jetty lamp: a 2.6 m post with it at 0.4, at most 300', () => {
    const B = bounds(kitBeacon().geo), L = bounds(kitJettyLamp().geo);
    expect(tris(kitBeacon().geo) + tris(panesGeo())).toBeLessThanOrEqual(900);
    expect(B.max.y).toBeCloseTo(BEACON.h, 1);
    expect(B.max.x - B.min.x).toBeGreaterThan(0.9); expect(B.max.x - B.min.x).toBeLessThanOrEqual(1.05);
    expect(tris(kitJettyLamp().geo) + tris(panesGeo(true))).toBeLessThanOrEqual(300);
    expect(L.max.y).toBeCloseTo(JETTY_LAMP.post + 0.4 * 1.6, 1);
  });
  test('its panes go round clockwise from the front, as seen from above', () => {
    expect(paneYaw(0)).toBeCloseTo(0, 9);
    const g = panesGeo(), P = g.attributes.position, id = g.attributes.pane, mid = Array.from({ length: 9 }, () => [0, 0, 0]);
    for (let i = 0; i < P.count; i++) { const m = mid[id.getX(i)]; m[0] += P.getX(i); m[1] += P.getZ(i); m[2]++; }
    // from above with north (-z) up and east (+x) right, clockwise from the south (+z) goes west (-x)
    expect(mid[2][0] / mid[2][2]).toBeLessThan(-0.3);
    expect(mid[4][1] / mid[4][2]).toBeLessThan(-0.3);
    expect(mid[6][0] / mid[6][2]).toBeGreaterThan(0.3);
    expect(Math.hypot(mid[8][0], mid[8][1]) / mid[8][2]).toBeLessThan(0.01);   // the light in the middle
  });
  test('the drawn Spiral: two and a half turns, clockwise from its centre, and a tick outward', () => {
    const P = spiralPoints(1), n = P.length;
    let turn = 0;
    for (let i = 1; i < n - 1; i++) turn += Math.atan2(P[i - 1][0] * P[i][1] - P[i - 1][1] * P[i][0], P[i - 1][0] * P[i][0] + P[i - 1][1] * P[i][1]);
    expect(turn / (2 * Math.PI)).toBeCloseTo(2.5, 2);        // (y down, as a canvas has it: a growing angle is clockwise)
    const r = P.map(([x, y]) => Math.hypot(x, y));
    for (let i = 1; i < n; i++) expect(r[i]).toBeGreaterThan(r[i - 1]);
    expect(r[n - 1] - r[n - 2]).toBeGreaterThan(5 * (r[n - 2] - r[n - 3]));
  });
  test('all three are prop types, the bench with the proxy it brings', () => {
    for (const k of ['kit_bench', 'kit_beacon', 'kit_jetty_lamp']) { expect(propModel(k).geo).toBeDefined(); expect(PROP_KIND[k]).toBeDefined(); }
    expect(propModel('kit_bench').lod.band).toEqual([24, 31]);
  });
});

test('a painted model in a slot takes the shape\'s place and keeps its proxy; without one the slot is code-built again', () => {
  const g = new THREE.BoxGeometry(1.8, 1.35, 0.55).translate(0, 0.675, 0), n = g.attributes.position.count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  for (const k of ['_glow', '_ink']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n).fill(k === '_ink' ? 1 : 0), 1));
  const glb = (name) => { const scene = new THREE.Group(), m = new THREE.Mesh(g); m.name = name; scene.add(m); return { scene }; };
  try {
    installPropModels({ kit_bench: glb('kit_bench'), kit_hollow_door: glb('kit_hollow_door'), kit_beacon: glb('kit_beacon') });
    for (const [k, own] of [['kit_bench', kitBench()], ['kit_hollow_door', kitHollowDoor()]]) {
      const m = propModel(k);
      expect(tris(m.geo)).toBe(12);
      expect([m.lod.band, m.lod.ink]).toEqual([own.lod.band, own.lod.ink]);
      expect(tris(m.lod.geo)).toBe(tris(own.lod.geo));
    }
    expect(propModel('kit_beacon').lod).toBeUndefined();   // (it brings none)
  } finally { installPropModels({}); }
  expect(tris(propModel('kit_bench').geo)).toBe(tris(kitBench().geo));
});

describe('the records', () => {
  test('a land lists id, place and way: dressKit adds the rest, and attachPost makes them solid', () => {
    const W = generateRealm('sandbox'), b = W.beacons[0];
    expect(b).toEqual({ id: 'sandbox', kind: 'beacon', x: -9, z: -12, y: W.ground(-9, -12), s: 1, rot: 0, solid: { r: 0.5, h: 1.6 } });
    const c = attachPost(W);
    expect(c.filter((q) => q.kind !== 'ruin').map((q) => [q.kind, q.post, q.shape])).toEqual([['bench', 'b1', 'obb'], ['bench', 'b2', 'obb'], ['beacon', 'sandbox', 'circle'], ['jetty', 'sandbox:boat', 'obb']]);   // (S-081: the boat's)
    expect(c[2].y1 - b.y).toBeGreaterThanOrEqual(1.6);
  });
  test('decoCovered: a tuft under a bench, a beacon or a pillar, or on the paving, is not there; one beside it, or under the arch of a root-gate, is', () => {
    const W = { ground: () => 0, walkable: () => true, waystones: [{ id: 'b1', x: 0, z: 0, facing: Math.PI / 2 }], beacons: [{ id: 'a', kind: 'beacon', x: 10, z: 0 }], ruins: [{ id: 'p', kind: 'kit_ruin_pillar', x: 20, z: 0 }], rootGates: [{ id: 'g', x: 40, z: 0, home: 0 }], spawns: {} };
    dressKit(W);
    const on = decoCovered(W), at = (x, z) => on({ x, z });
    expect([at(0.7, 0), at(0, 0.9), at(10.4, 0), at(20, 0.4)]).toEqual([true, true, true, true]);
    expect([at(1.3, 0), at(11, 0), at(21, 0), at(40, 0)]).toEqual([false, false, false, false]);
    W.village = { paved: (x, z, pad) => pad > 0 && x > 100 };
    expect([decoCovered(W)({ x: 101, z: 0 }), decoCovered(W)({ x: 99, z: 0 })]).toEqual([true, false]);
  });
  test('one with a height of its own stands on a landmark: no collider; scale and lamps have theirs', () => {
    const W = { ground: () => 2, beacons: [{ id: 'a', kind: 'beacon', x: 0, z: 0, y: 30, s: 2.4 }, { id: 'b', kind: 'beacon', x: 0, z: 0, s: 2 }, { id: 'c', kind: 'lamp', x: 0, z: 0 }] };
    dressKit(W);
    expect(W.beacons.map((q) => [q.y, q.solid])).toEqual([[30, undefined], [2, { r: 1, h: 3.2 }], [2, { r: 0.14, h: 3.2 }]]);
  });
});

describe('S-082b: the ruins, the log niche and the doors', () => {
  const size = (g) => { const b = bounds(g); return [b.max.x - b.min.x, b.max.y, b.max.z - b.min.z]; };
  /** the lowest point of a model over the strip |x| < w at z (its triangles sampled) */
  function under(geo, w, z0, z1) {
    const p = geo.attributes.position;
    let lo = Infinity;
    for (let f = 0; f < p.count; f += 3) for (let a = 0; a <= 8; a++) for (let b = 0; b <= 8 - a; b++) {
      const k = [a / 8, b / 8, 1 - (a + b) / 8], at = (q) => k.reduce((s, v, i) => s + v * p[q](f + i), 0), x = at('getX'), z = at('getZ');
      if (Math.abs(x) < w && z > z0 && z < z1) lo = Math.min(lo, at('getY'));
    }
    return lo;
  }
  const N = kitLogNiche();
  test('each within its triangles, with its Spiral, what covers it and what shines on it; none broken', () => {
    const all = [
      ['pillar', 260, kitRuinPillar().geo], ['arch', 320, kitRuinArch().geo], ['lamp-stand', 180, kitRuinLampstump().geo], ['ring', 400, kitRuinRing().geo], ['niche', 200, N.niche, N.page],
      ['Hollow door', 500, kitHollowDoor().geo, litGeo('kit_hollow_door')], ['root-gate', 1400, kitRootgate().geo, kitRootgatePlug().geo, litGeo('kit_rootgate')], ['star door', 400, gateStarDoor().geo, litGeo('gate_star_door')],
    ];
    for (const [name, max, ...g] of all) {
      const geos = g.map((q) => q.geo || q), n = geos.reduce((s, q) => s + tris(q), 0) + 2;   // (+ 2: the Spiral's card)
      expect([name, n <= max, n]).toEqual([name, true, n]);
      for (const q of geos) for (const at of ['position', 'color']) expect(q.attributes[at].array.every(Number.isFinite)).toBe(true);
    }
    // a gate taller than 2 m brings a proxy of at most 180 (systems.md #brief-gates)
    for (const m of [kitHollowDoor(), kitRootgate(), gateStarDoor()]) { expect(tris(m.lod.geo)).toBeLessThanOrEqual(180); expect(size(m.lod.geo)[1]).toBeCloseTo(size(m.geo)[1], 0); }
  });
  test('their sizes', () => {
    const [px, py] = size(kitRuinPillar().geo), arch = size(kitRuinArch().geo), stump = size(kitRuinLampstump().geo), ring = size(kitRuinRing().geo), niche = size(N.niche.geo);
    expect(py).toBeCloseTo(PILLAR_H, 1); expect(px).toBeLessThan(0.95);
    expect(arch[0]).toBeCloseTo(2.25, 1); expect(arch[1]).toBeCloseTo(2.8, 1);
    expect(stump[1]).toBeCloseTo(1.1, 1); expect(stump[0]).toBeLessThan(0.6);
    expect(ring[0]).toBeCloseTo(3.4, 1); expect(ring[1]).toBeLessThan(0.3);   // (Pip walks over it)
    expect(niche).toEqual([expect.closeTo(0.45, 2), expect.closeTo(0.6, 2), expect.closeTo(0.36, 1)]);
    const door = bounds(kitHollowDoor().geo); expect(door.max.x - door.min.x).toBeCloseTo(2.6, 2);
    const root = bounds(kitRootgate().geo), star = size(gateStarDoor().geo);
    expect(root.max.z - root.min.z).toBeGreaterThan(11.8); expect(root.max.z - root.min.z).toBeLessThan(12.5); expect(root.max.y).toBeCloseTo(2.8, 0);
    expect([ROOT_DOOR.hx * 2, ROOT_DOOR.hy * 2]).toEqual([1.4, 2.2]);
    expect(star[0]).toBeCloseTo(2, 1); expect(star[1]).toBeCloseTo(2.8, 2);
  });
  test('the pillar at 1.2, 2.2 and 3.2 m: the Spiral at 1 m lies whole on its flat front, below the break', () => {
    const p = kitRuinPillar().geo.attributes.position, S = SPIRALS.kit_ruin_pillar;
    let top = -Infinity, front = -Infinity;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 0.17 && p.getZ(i) > 0.3) { top = Math.max(top, p.getY(i)); }
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.3) front = Math.max(front, p.getZ(i));
    expect(S.at[1]).toBe(1);
    for (const h of [1.2, 2.2, 3.2]) expect(top * h / PILLAR_H).toBeGreaterThan(1 + S.r - 0.03);
    expect(S.at[2]).toBeGreaterThan(front - 1e-6); expect(S.at[2] - front).toBeLessThan(0.02);   // on the stone, not in it or off it
  });
  test('the root-gate can be walked under: over a metre clear between its two solid ends, and the solids hold all that hangs lower', () => {
    const g = kitRootgate().geo, [knot, home, over] = PIECE_SOLID.kit_rootgate.parts, a = home.z + home.r, b = knot.z - knot.r;
    expect(b - a).toBeGreaterThan(6);
    expect(under(g, 0.7, a + 0.3, b - 0.3)).toBeGreaterThan(1.0);
    expect(under(g, 0.6, -2.4, 2.2)).toBeGreaterThan(over.over);
  });
  test('all are prop types; the page and the earth are types of their own', () => {
    for (const k of ['kit_ruin_pillar', 'kit_ruin_arch', 'kit_ruin_lampstump', 'kit_ruin_ring', 'kit_log_niche', 'kit_log_page', 'kit_hollow_door', 'kit_rootgate', 'kit_rootgate_plug', 'gate_star_door']) {
      expect(propModel(k).geo).toBeDefined(); expect(PROP_KIND[k]).toBeDefined();
    }
    expect(tris(N.page.geo)).toBeGreaterThan(20); expect(bounds(N.page.geo).min.y).toBeGreaterThan(0.08);
    expect(bounds(N.page.geo).max.x).toBeLessThan(LOG_NICHE.w / 2 - 0.07);
  });
  test('the sandbox has one of each, made whole; each stops Pip where its model stands, and nothing is cut off', () => {
    const W = generateRealm('sandbox'), c = attachPost(W).filter((q) => q.kind === 'ruin'), of = (id) => c.filter((q) => q.post === id);
    expect(W.ruins.map((r) => r.kind).sort()).toEqual(['kit_log_niche', 'kit_ruin_arch', 'kit_ruin_pillar', 'kit_ruin_pillar', 'kit_ruin_pillar', 'kit_ruin_ring']);
    expect(W.ruins.filter((r) => r.h).map((r) => +(of(r.id)[0].y1 - r.y).toFixed(1))).toEqual([3.2, 2.2, 1.2].map((h) => expect.closeTo(h, 0)));
    expect(W.portals.filter((p) => p.piece).map((p) => p.piece)).toEqual(['kit_hollow_door']);
    expect(W.gates.map((g) => g.type)).toEqual(['star_door']);
    expect(of('ring')[0].body).toBe(false);
    const arch = W.ruins.find((r) => r.id === 'arch'), post = of('arch');
    expect(post.length).toBe(1);   // the post alone: under the stub Pip walks
    expect(shapeDist(post[0], arch.x + 0.9 * Math.cos(arch.rot), arch.z - 0.9 * Math.sin(arch.rot))).toBeGreaterThan(1);
    // the root-gate: two ends, a ceiling and its earth; its door in the end the record names, away from home's bearing here
    const G = W.rootGates[0], r = of(G.id), out = [Math.sin(G.rot), Math.cos(G.rot)];
    expect(r.map((q) => [q.shape, !!q.over])).toEqual([['circle', false], ['circle', false], ['obb', true], ['circle', false]]);
    expect(r.map((q) => !!q.cover)).toEqual([false, false, false, true]);
    expect(r[2].y0 - G.y).toBeCloseTo(1.2, 9);
    expect((r[0].x - G.x) * out[0] + (r[0].z - G.z) * out[1]).toBeCloseTo(4.5, 6);
    expect(shapeDist(r[0], G.x, G.z)).toBeGreaterThan(2.5); expect(shapeDist(r[1], G.x, G.z)).toBeGreaterThan(2.5);
    // with all of them in the way every spawn, portal and find is still reached
    const D = W.bfs(W.buildWalk());
    for (const t of [...Object.values(W.spawns), ...W.portals, ...W.secrets, ...W.curios, ...W.rootGates]) expect(W.isReached(D, t.x, t.z, true)).toBe(true);
  });
  test('the root-gate points at home and its door looks where Pip does as he comes out, on all four isles', () => {
    const bearing = (yaw) => ((180 - (yaw * 180) / Math.PI) % 360 + 360) % 360, off = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
    const doorOf = (home, facing, more = {}) => { const W = { ground: () => 0, spawns: facing == null ? {} : { rootgate: { x: 0, z: 0, facing: Math.PI - (facing * Math.PI) / 180 } }, rootGates: [{ id: 'g', x: 0, z: 0, home, ...more }] }; dressKit(W); return bearing(W.rootGates[0].rot); };
    // atlas-isles.md: home's bearing (#horizon), the way the spawn `rootgate` faces (each isle's card)
    for (const [isle, home, facing] of [['duskwick', 337.5, 157], ['pinewhistle', 157.5, 157], ['archwater', 292.5, 292], ['threemills', 67.5, 67]]) {
      const d = doorOf(home, facing);
      expect([isle, off(d, facing) < 1]).toEqual([isle, true]);
      expect(Math.min(off(d, home), off(d, home + 180))).toBeCloseTo(0, 6);   // along the line home either way
    }
    // what the record says wins; without a spawn the door is in the end toward home
    expect([doorOf(337.5, 157, { door: 'home' }), doorOf(67.5, 67, { door: 'away' }), doorOf(67.5, null)].map((q) => +q.toFixed(3))).toEqual([337.5, 247.5, 67.5]);
    expect([rootGateYaw(180), rootGateYaw(0, 'away')].map((q) => Math.abs(q))).toEqual([0, 0]);   // (yaw 0 looks south, +z)
  });
  test('the ruin ring lies in the ground: its slab a little over it, on a slope too, its Spiral on it; no grass grows up to the kerb\'s outer edge', () => {
    const g = kitRuinRing().geo, p = g.attributes.position, q = new THREE.Quaternion(), v = new THREE.Vector3();
    let top = -Infinity, reach = 0;
    for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); if (r < 1.19) top = Math.max(top, p.getY(i)); if (p.getY(i) > 0) reach = Math.max(reach, r); }
    expect(RING_TOP).toBeGreaterThan(0.01); expect(top).toBeGreaterThan(RING_TOP); expect(top).toBeLessThan(0.035);   // (boots show down to their soles)
    expect(SPIRALS.kit_ruin_ring.at[1]).toBeGreaterThan(top); expect(SPIRALS.kit_ruin_ring.at[1]).toBeLessThan(0.04);
    expect(reach).toBeGreaterThan(1.6); expect(PIECE_SOLID.kit_ruin_ring.r).toBeGreaterThanOrEqual(reach);
    // on a slope of 1 in 5 its plane is the ground's
    layOn({ ground: (x, z) => 0.2 * x - 0.1 * z }, 3, 4, 1, q);
    for (const [x, z] of [[1, 0], [0, 1], [-0.7, 0.7]]) { v.set(x, 0, z).applyQuaternion(q); expect(v.y).toBeCloseTo(0.2 * v.x - 0.1 * v.z, 6); }
    const W = { ground: () => 0, spawns: {}, ruins: [{ id: 'r', kind: 'kit_ruin_ring', x: 0, z: 0 }] };
    dressKit(W); expect([1.0, 1.55, 1.7, 2.0].map((x) => decoCovered(W)({ x, z: 0 }))).toEqual([true, true, true, false]);
  });
  test('the lamp-stand\'s empty hook reads as a hook from its front and from its side', () => {
    const p = kitRuinLampstump().geo.attributes.position, w = { x: [9, -9], z: [9, -9] };
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.85) for (const [k, q] of [['x', p.getX(i)], ['z', p.getZ(i)]]) { w[k][0] = Math.min(w[k][0], q); w[k][1] = Math.max(w[k][1], q); }
    expect(w.x[1] - w.x[0]).toBeGreaterThan(0.25); expect(w.z[1] - w.z[0]).toBeGreaterThan(0.18);
  });
  test('a curio of several solids is looked at where its stone is: the ruined arch at its post', () => {
    const W = { ground: () => 0, spawns: {}, curios: [{ id: 'a', prop: 'kit_ruin_arch', x: 10, z: 5, rot: Math.PI / 2 }, { id: 's', prop: 'kit_ruin_lampstump', x: 0, z: 0 }] };
    dressKit(W);
    expect([W.curios[0].at.x, W.curios[0].at.z, W.curios[0].at.r]).toEqual([expect.closeTo(10, 9), expect.closeTo(5.82, 9), 0.44]);
    expect(W.curios[1].at).toBeUndefined();
  });
  test('the arch of the root-gate is a wall to nobody: a walker that tells no feet (a creature) goes under it, and round its two ends', () => {
    const W = generateRealm('sandbox'); attachPost(W);
    const G = W.rootGates[0], side = [Math.cos(G.rot), -Math.sin(G.rot)], out = [Math.sin(G.rot), Math.cos(G.rot)];
    /** walk from 3 m on one side toward the other, `along` m from the middle toward the door → how far across it got */
    const cross = (along, o) => {
      const x = G.x + side[0] * 3 + out[0] * along, z = G.z + side[1] * 3 + out[1] * along, e = { pos: { x, y: W.ground(x, z), z } };
      for (let i = 0; i < 120; i++) { moveCircle(W, e, -side[0] * 0.05, -side[1] * 0.05, o); e.pos.y = W.ground(e.pos.x, e.pos.z); }
      return (e.pos.x - G.x) * side[0] + (e.pos.z - G.z) * side[1];
    };
    for (const r of [0.36, 0.42, 0.48]) for (const along of [-2, 0, 2]) expect(cross(along, { r })).toBeLessThan(-2.5);
    expect(cross(0, { r: 0.4, flying: true, collideProps: true })).toBeLessThan(-2.5);   // (a Dimling: a flyer that collides)
    expect(cross(4.5, { r: 0.42 })).toBeGreaterThan(1.8);    // the knot stops it
    expect(cross(0, { r: 0.42, tall: 1.6 })).toBeGreaterThan(1);   // and the arch one that is taller than it
    const e = { r: 0.42, pos: { x: G.x + side[0] * 1.3, y: W.ground(G.x, G.z), z: G.z + side[1] * 1.3 }, canGo: () => true };
    expect(freeAhead(W, e, Math.atan2(-side[0], -side[1]))).toBe(true);   // the kiter's retreat sees no wall there either
    // …nor does a Sizzle Beetle's charge, which flips it on whatever it runs into (S-089): right through, all of its 6 m
    const b = { ...e, r: 0.46, p: { speed: 7.5, dur: 0.8 }, pos: { x: G.x + side[0] * 3, y: W.ground(G.x + side[0] * 3, G.z + side[1] * 3), z: G.z + side[1] * 3 } };
    expect(chargeRun(W, b, Math.atan2(-side[0], -side[1]))).toEqual({ len: 6, end: null });
  });
  test('the earth before a sealed root-gate stops him before he stands in it; with it gone he gets to the door', () => {
    const W = generateRealm('sandbox'); attachPost(W);
    const G = W.rootGates[0], out = [Math.sin(G.rot), Math.cos(G.rot)], r = 0.35, c = W.colliders.find((q) => q.post === G.id && q.cover);
    /** walk at the door from 9 m out, `side` m off its middle → how far out he ends */
    const walk = (side) => {
      const x = G.x + out[0] * 9 + out[1] * side, z = G.z + out[1] * 9 - out[0] * side, e = { pos: { x, y: W.ground(x, z), z } };
      for (let i = 0; i < 120; i++) { moveCircle(W, e, -out[0] * 0.05, -out[1] * 0.05, { r, slide: true, feetY: e.pos.y, grounded: true, step: 0.35 }); e.pos.y = W.ground(e.pos.x, e.pos.z); }
      return (e.pos.x - G.x) * out[0] + (e.pos.z - G.z) * out[1];
    };
    const p = kitRootgatePlug().geo.attributes.position, knot = PIECE_SOLID.kit_rootgate.parts[0], cover = PIECE_SOLID.kit_rootgate.parts.at(-1);
    let in_ = 0, reach = 0;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.05) { const x = p.getX(i), z = p.getZ(i); reach = Math.max(reach, z); in_ = Math.max(in_, Math.min(Math.hypot(x, z - knot.z) - knot.r, Math.hypot(x, z - cover.z) - cover.r)); }
    expect(in_).toBeLessThan(0.25);   // none of it comes near his middle (r 0.35)
    expect(walk(0)).toBeGreaterThan(reach + 0.25);
    c.active = false;
    expect(walk(0)).toBeLessThan(ROOT_DOOR.face + 0.55);
  });
  test('a record keeps what it says of itself: its height above the ground, `solid: null`, a size', () => {
    const W = { ground: () => 2, ruins: [{ id: 'a', kind: 'kit_ruin_pillar', x: 0, z: 0, h: 1.2 }, { id: 'n', kind: 'kit_log_niche', x: 0, z: 0, y: 2.8, solid: null }], curios: [{ id: 'c', prop: 'sign', x: 0, z: 0, s: 2 }, { id: 'd', prop: null, x: 1, z: 1 }] };
    dressKit(W);
    expect(W.ruins.map((r) => [r.y, r.rot, r.solid])).toEqual([[2, 0, { r: 0.45, h: 1.2 }], [2.8, 0, null]]);
    expect(W.curios.map((r) => [r.kind, r.y, r.solid])).toEqual([['curio', 2, { hx: 1, hz: 0.2, h: 2.6 }], ['curio', 2, undefined]]);
  });
  test('a recipe may place a ruin as a prop: solid by its own shape, the pillar as high as it is stretched', () => {
    class T extends RealmWorld {
      terrain() { this.H.fill(1); }
      places() {
        this.spawn = this.spawns.a = { x: 0, z: 0, facing: 0 };
        this.addProp('kit_ruin_arch', 8, 0, { rot: Math.PI / 2 }); this.addProp('kit_ruin_pillar', -8, 0, { rot: 0, extra: { stretch: 1.2 / PILLAR_H } }); this.addProp('kit_ruin_ring', 0, 8, { rot: 0 });
      }
    }
    const W = new T({ ...REALMS.sandbox, layout: undefined }, {});
    W.generate();
    const c = W.colliders.map((q) => [q.kind, +q.x.toFixed(2), +q.z.toFixed(2), +(q.y1 - q.y0).toFixed(2)]);
    expect(c).toEqual([['kit_ruin_arch', 8, 0.82, 2.8], ['kit_ruin_pillar', -8, 0, 1.2]]);
    expect(W.unreachable).toEqual([]);
  });
});

describe('S-082b: what every land may bring', () => {
  test('each realm\'s curios say Look or Read and one or two lines there are; its keepsakes are in the table and have a model', () => {
    let curios = 0, keeps = 0;
    for (const id of Object.keys(REALMS)) {
      const W = generateRealm(id);
      for (const c of W.curios || []) {
        curios++;
        expect(['Look', 'Read']).toContain(c.verb);
        expect(c.lines.length === 1 || c.lines.length === 2).toBe(true);
        for (const s of [c.label, ...c.lines]) { expect(has(s)).toBe(true); expect(txt(s)).not.toBe(s); }
        if (c.prop) expect(propModel(c.prop)).toBeTruthy();
      }
      for (const k of W.secrets || []) { keeps++; expect(secrets.get(k.id)).toBeTruthy(); expect(secretModel(k.id).main.geo).toBeDefined(); expect(id === 'home' || k.id.startsWith(id + ':')).toBe(true); }
    }
    expect([curios >= 1, keeps >= 5]).toEqual([true, true]);
  }, 30000);   // (it generates every realm there is)
});
