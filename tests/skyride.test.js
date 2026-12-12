// Bellwind uses a fixed step. Exercise the actual course on the home map
// and the same input limits as the movement stick (length at most one).
import { expect, test } from 'bun:test';
import { CFG } from '../js/data.js';
import { clamp } from '../js/util.js';
import { STEP } from '../js/clock.js';
import { advance, COUNT, LIMIT, makeCourse, newFlight, RADIUS, steeringCue } from '../js/skyride/course.js';
import { worldAll } from './lib/world-cache.js';

function ride(course, steer, boost) {
  const f = newFlight(), events = [];
  for (let i = 0; !f.done && i < 80 / STEP; i++) {
    const gate = course.gates[f.next];
    const x = steer && gate ? clamp((gate.side - f.side) * 1.4, -1, 1) : 0;
    const y = steer && gate ? clamp((gate.up - f.up) * 1.4, -1, 1) : 0;
    const k = Math.max(1, Math.hypot(x, y));
    const result = advance(f, course, STEP, { x: x / k, y: y / k }, boost);
    if (result) events.push(result.gate.i);
  }
  expect(f.done).toBe(true);
  expect(events).toEqual(course.gates.map(g => g.i));
  expect(f.hits.length).toBe(COUNT);
  expect(f.distance).toBe(course.length);
  return f;
}

test('every chime is reachable even at full boost, coasting home is optional', () => {
  const c = makeCourse(worldAll(CFG.seed));
  const slow = ride(c, true, false), fast = ride(c, true, true), tour = ride(c, false, false);
  expect(fast.time).toBeLessThan(slow.time);
  expect(fast.streak).toBe(COUNT);
  expect(slow.score).toBe(COUNT);
  expect(tour.score).toBeGreaterThan(0);
  expect(tour.score).toBeLessThan(COUNT);
  expect(tour.hits.every((hit, i) => hit === (Math.hypot(c.gates[i].side, c.gates[i].up) <= RADIUS))).toBe(true);
});

test('a glancing hit is judged at the crossing, not at the end of the step', () => {
  const c = makeCourse(worldAll(CFG.seed)), f = newFlight();
  f.distance = c.gates[0].dist - 0.01;
  f.time = 5;
  f.side = RADIUS - 0.03;
  f.vx = 8;
  expect(advance(f, c, STEP, { x: 1, y: 0 }, true).hit).toBe(true);
  expect(f.side).toBeGreaterThan(RADIUS);
  expect(f.score).toBe(1);
});

test('following the on-screen arrow with eight keys and a 300 ms response time clears every ring', () => {
  const c = makeCourse(worldAll(CFG.seed));
  for (const boost of [false, true]) {
    const f = newFlight(), inputs = [];
    for (let i = 0; !f.done && i < 80 / STEP; i++) {
      inputs.push(steeringCue(f, c.gates[f.next]));
      const cue = inputs.length > 18 ? inputs.shift() : null;
      const h = Math.round(cue * 4 / Math.PI) * Math.PI / 4;
      advance(f, c, STEP, cue === null ? { x: 0, y: 0 } : { x: Math.sin(h), y: Math.cos(h) }, boost);
    }
    expect(f.score).toBe(COUNT);
    expect(f.done).toBe(true);
  }
});

for (const seed of [CFG.seed, 42, 1234]) {
  test('course clears the ground, trees and landmarks and returns to the perch on island ' + seed, () => {
    const W = worldAll(seed), c = makeCourse(W);
    const start = c.sample(0, 0, 0, {}), p = {};
    const tall = W.landmarks.filter(o => o.id !== 'great_tree');
    const houses = [...W.houses, W.shop];
    const near = [];
    let clearance = Infinity, canopy = Infinity;
    for (const side of [-LIMIT.side, 0, LIMIT.side]) {
      for (let s = 0; s < c.length; s += 0.75) {
        c.sample(s, side, -LIMIT.up, p);
        clearance = Math.min(clearance, p.y - W.ground(p.x, p.z));
        for (const l of tall) if (Math.hypot(p.x - l.x, p.z - l.z) < 9) clearance = Math.min(clearance, p.y - l.y - l.height);
        for (const h of houses) if (Math.hypot(p.x - h.x, p.z - h.z) < 6.5) clearance = Math.min(clearance, p.y - h.y - 5.6);
        for (const q of W.nearColliders(p.x, p.z, 6, near)) {
          const tree = q.prop;
          if (!q.main || !tree?.type.startsWith('tree_')) continue;
          if (Math.hypot(p.x - tree.x, p.z - tree.z) < 2.5 + tree.s * 2.45) {
            canopy = Math.min(canopy, p.y - tree.y - 6.35 * tree.s * (tree.stretch || 1));
          }
        }
      }
      c.sample(c.length, side, -LIMIT.up, p);
      for (const k of ['x', 'y', 'z']) expect(p[k]).toBeCloseTo(start[k], 5);
    }
    expect(clearance).toBeGreaterThan(2);
    expect(Number.isFinite(canopy)).toBe(true);
    expect(canopy).toBeGreaterThan(2);
  });
}
