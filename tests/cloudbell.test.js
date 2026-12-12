// The walkable realm, its art and map share the same layout. Sample the
// actual decks (including the approaches where the two surfaces overlap).
import { expect, test } from 'bun:test';
import { generateRealm, REALMS } from '../js/realms/index.js';
import { savedRealm } from '../js/realms/place.js';
import { freshState, loadSave } from '../js/save.js';
import { BEST, COUNT } from '../js/skyride/course.js';
import { BELLS, DOCK, HARP, HOME, PASS, SONG, flag, gardenGoal, pavingDistance, rung } from '../js/cloudbell/gardens.js';

const W = generateRealm('cloudbell');
test('the quay, all instruments and a way home are connected without carving the terrain', () => {
  expect(W.carved).toBe(0);
  expect(W.unreachable).toEqual([]);
  expect(W.spawn).toBe(W.spawns[REALMS.cloudbell.arrive]);
  expect(W.walkable(W.spawn.x, W.spawn.z)).toBe(true);
  expect(W.interact.filter(i => i.kind === 'gardenbell').map(i => i.bell)).toEqual(BELLS);
  expect(W.interact.find(i => i.kind === 'harp')).toMatchObject({ x: HARP.x, z: HARP.z });
  expect(W.portals).toHaveLength(1);
  expect(W.portals[0]).toMatchObject({ ...HOME, how: 'use', to: { realm: 'home', spawn: 'tree' } });
  expect(W.surfaceAt(W.spawn.x, W.spawn.z)).toBe('stone');
  for (const t of W.reachTargets()) expect(W.isReached(W.reach, t.x, t.z, t.adj)).toBe(true);
  for (const p of W.deco) expect(pavingDistance(p.x, p.z)).toBeGreaterThanOrEqual(0.38);
});

test('all bridge decks clear the turf and have continuous two-way walking surfaces', () => {
  expect(W.bridges.map(b => b.id)).toEqual([DOCK, ...BELLS].map(i => i.id));
  for (const b of W.bridges) {
    for (const sign of [1, -1]) {
      let feet = sign > 0 ? HARP.y : b.h1 - 0.045;
      for (let i = -10; i <= Math.ceil(b.len * 10) + 10; i++) {
        const d = sign > 0 ? i / 10 : b.len - i / 10;
        const x = b.ax + d * b.dx, z = b.az + d * b.dz;
        const h = W.ground(x, z);
        expect(W.walkable(x, z)).toBe(true);
        expect(Math.abs(h - feet)).toBeLessThan(0.12);
        expect(W.groundFor(x, z, feet)).toBeCloseTo(h, 5);
        if (d > 0 && d < b.len) {
          expect(W.surfaceAt(x, z)).toBe('wood');
          expect(W.bridgeAt(x, z)).toBeCloseTo(h, 5);
        }
        feet = h;
      }
    }
    // Open sky beside the span is never walkable.
    const x = (b.ax + b.bx) / 2, z = (b.az + b.bz) / 2;
    for (const s of [-1, 1]) expect(W.walkable(x + b.dz * b.w * s, z - b.dx * b.w * s)).toBe(false);
  }
});

test('the compass routes between islands via the centre and accepts bells in any order', () => {
  const S = freshState(7151);
  const pointsAt = (from, to) => expect(gardenGoal(S, from)).toMatchObject({ x: to.x, z: to.z });
  pointsAt(DOCK, HARP);
  pointsAt(HARP, BELLS[0]);
  for (const i of [2, 0, 1]) {
    const bell = BELLS[i], n = rung(S);
    S.flags[flag(bell)] = true;
    expect(rung(S)).toBe(n + 1);
    pointsAt(bell, HARP);
    pointsAt(HARP, BELLS.find(b => !S.flags[flag(b)]) || HARP);
  }
  expect(gardenGoal(S, HARP).text).toBe('Play the star harp');
  S.flags[SONG] = true;
  pointsAt(BELLS[1], HARP);
  pointsAt(HARP, HOME);
  pointsAt(DOCK, HOME);
});

test('the ticket, best lap, bells, Luma and current garden position survive a normal save', () => {
  const S = freshState(7151);
  Object.assign(S, { realm: { id: 'cloudbell', spawn: 'quay' }, px: 0, pz: -29.4 });
  Object.assign(S.flags, { [BEST]: COUNT, [PASS]: true, [SONG]: true });
  for (const b of BELLS) S.flags[flag(b)] = true;
  const restored = loadSave(JSON.parse(JSON.stringify(S)), S.seed);
  expect(restored.flags).toEqual(S.flags);
  expect(savedRealm(restored, REALMS, false)).toMatchObject({ id: 'cloudbell', spawn: 'quay', at: { x: S.px, z: S.pz } });
  expect(restored.seeds).toEqual(freshState(S.seed).seeds);
  expect(restored.ending).toBe(false);
  expect(rung(freshState(S.seed))).toBe(0);
});
