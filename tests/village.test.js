// The market is fitted on the live island after generation. Don't mutate
// the world cache used for generation fingerprints and quest tests.
import { expect, test } from 'bun:test';
import { CFG } from '../js/data.js';
import { generateRealm } from '../js/realms/index.js';
import { attachPost } from '../js/world-post.js';
import { installBell, LIMIT, makeCourse } from '../js/skyride/course.js';
import { villagePlan } from '../js/village-layout.js';

for (const seed of [CFG.seed, 42, 9099, 78910, 6085913, 6184205]) {
  test('garden walks, both carts and the bell leave the island connected on ' + seed, () => {
    const W = generateRealm('home', { seed });
    attachPost(W);
    const targets = [...W.reachTargets(), ...W.lanterns, ...W.secrets, ...W.shells,
      ...W.interact.map(i => ({ x: i.x, z: i.z, adj: true })), ...Object.values(W.spawns)];
    const before = W.bfs(W.buildWalk());
    const { stalls, props, steps, paved } = villagePlan(W);
    const bell = installBell(W);
    for (const l of W.lanterns) expect(Math.hypot(l.x - bell.x, l.z - bell.z)).toBeGreaterThan(1.86);
    const n = W.colliders.length;
    expect(villagePlan(W)).toBe(W.village);
    expect(installBell(W)).toBe(bell);
    expect(W.colliders).toHaveLength(n);
    const after = W.bfs(W.buildWalk());
    expect(targets.filter(t => W.isReached(before, t.x, t.z, t.adj) && !W.isReached(after, t.x, t.z, t.adj))).toEqual([]);
    expect(stalls.map(p => p.kind)).toEqual(['produce', 'flowers']);
    for (const p of [...stalls, bell]) {
      const x = p.x + 1.85 * Math.sin(p.rot || 0), z = p.z + 1.85 * Math.cos(p.rot || 0);
      expect(W.isReached(after, x, z, false)).toBe(true);
      expect(W.nearColliders(x, z, 1, []).filter(c => W.colliderDist(c, x, z) < CFG.playerR)).toEqual([]);
    }
    for (const p of props) {
      expect(W.nearColliders(p.x, p.z, 1, []).includes(p.c)).toBe(true);
      expect(W.colliderDist(p.c, p.x, p.z)).toBeLessThan(0);
      expect(W.pathDAt(p.x, p.z)).toBeGreaterThan(p.c.r + 1.6);
    }
    expect(new Set(steps.map(p => p.rot)).size).toBe(W.houses.length + 1);
    for (const p of steps) {
      expect(paved(p.x, p.z)).toBe(true);
      expect(W.surfaceAt(p.x, p.z)).toBe('stone');
      expect(W.isReached(after, p.x, p.z, true)).toBe(true);
      for (const c of W.nearColliders(p.x, p.z, 1, [])) {
        if (c.body !== false) expect(W.colliderDist(c, p.x, p.z)).toBeGreaterThan(CFG.playerR);
      }
    }
    // Exercise the lowest, widest approach to the perch over the new orchard.
    const route = makeCourse(W), pt = {};
    let gap = Infinity;
    for (const side of [-LIMIT.side, 0, LIMIT.side]) {
      for (let s = 0; s < 49; s += 0.5) {
        for (const d of [s, route.length - s]) {
          route.sample(d, side, -LIMIT.up, pt);
          for (const p of props) {
            if (p.kind !== 'orchard' || Math.hypot(p.x - pt.x, p.z - pt.z) > 2.5 + p.s * 2.6) continue;
            gap = Math.min(gap, pt.y - p.y - 5.4 * p.s);
          }
        }
      }
    }
    expect(gap).toBeGreaterThan(2);
  });
}

test('no market or earthbound furnishings on the floating islands', () => {
  expect(villagePlan(generateRealm('cloudbell'))).toBeNull();
});
