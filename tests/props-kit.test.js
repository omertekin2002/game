// The Lamplighter kit's models and records (S-082a; js/props-kit.js, js/kit-mod.js Beacon, js/realms/place.js dressKit): sizes and
// triangle budgets of docs/roadmap/bible/atlas-isles.md#shared, the Spiral's turn, the kindling, a beacon's record made whole.
import { describe, expect, test } from 'bun:test';
import { BEACON, BENCH, JETTY_LAMP, inlayGeo, kitBeacon, kitBench, kitJettyLamp, panesGeo, paneYaw, spiralPoints } from '../js/props-kit.js';
import { propModel, PROP_KIND } from '../js/props.js';
import { dressKit } from '../js/realms/place.js';
import { attachPost } from '../js/world-post.js';
import { generateRealm } from '../js/realms/index.js';

const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const bounds = (g) => { g.computeBoundingBox(); return g.boundingBox; };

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
    // the top of the seat, over its middle
    const p = m.geo.attributes.position; let top = 0;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) < 0.2 && Math.abs(p.getX(i)) > 0.86 && p.getY(i) < 0.46) top = Math.max(top, p.getY(i));
    expect(top).toBeLessThanOrEqual(0.451);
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

describe('the records', () => {
  test('a land lists id, place and way: dressKit adds the rest, and attachPost makes them solid', () => {
    const W = generateRealm('sandbox'), b = W.beacons[0];
    expect(b).toEqual({ id: 'sandbox', kind: 'beacon', x: -9, z: -12, y: W.ground(-9, -12), s: 1, rot: 0, solid: { r: 0.5, h: 1.6 } });
    const c = attachPost(W);
    expect(c.map((q) => [q.kind, q.post, q.shape])).toEqual([['bench', 'b1', 'obb'], ['bench', 'b2', 'obb'], ['beacon', 'sandbox', 'circle']]);
    expect(c[2].y1 - b.y).toBeGreaterThanOrEqual(1.6);
  });
  test('one with a height of its own stands on a landmark: no collider; scale and lamps have theirs', () => {
    const W = { ground: () => 2, beacons: [{ id: 'a', kind: 'beacon', x: 0, z: 0, y: 30, s: 2.4 }, { id: 'b', kind: 'beacon', x: 0, z: 0, s: 2 }, { id: 'c', kind: 'lamp', x: 0, z: 0 }] };
    dressKit(W);
    expect(W.beacons.map((q) => [q.y, q.solid])).toEqual([[30, undefined], [2, { r: 1, h: 3.2 }], [2, { r: 0.14, h: 3.2 }]]);
  });
});
