// The activity courses (S-158a): world.js placeCourses (atlas-home.md #courses, pass row 11), the sled run's geometry
// (js/sled/route.js), the ride itself and its careful bot (js/sled/ride.js), the tiers (js/content/activities.js) and the
// models' budgets. That the pass changes nothing else in the world is tests/world.test.js (POST_PASSES).
import { describe, expect, test } from 'bun:test';
import { CFG } from '../js/data.js';
import { shapeDist } from '../js/world-collide.js';
import { generateRealm } from '../js/realms/index.js';
import { attachPost } from '../js/world-post.js';
import { villagePlan } from '../js/village-layout.js';
import { installBell } from '../js/skyride/course.js';
import { worldAll } from './lib/world-cache.js';
import { CLEAR, GATES, LAST, LEN, NOISE, OPEN, REACH, RUNOUT, freeAt, gateAt, gatesOpen } from '../js/sled/route.js';
import { SLED, advance, careful, carefulSteer, clock, locate, makeRun, newRide, placeAt, slip, timeOf } from '../js/sled/ride.js';
import { SLED_BEST, SLED_TIERS, tiersFor } from '../js/content/activities.js';
import { flagGeo, postBuilt, stripGeo, trayGeo } from '../js/sled/models.js';
import { targetPos, quest } from '../js/quests.js';

const SLOW = 30_000, SWEEP = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 23];
const runOf = (W, c) => makeRun(c.line.map(([x, z]) => ({ x, z })), c.len, (x, z) => W.hAt(x, z));
const PIP = 0.32;   // his collision radius (js/tune.js bodyR)
const tris = (geo) => (geo.index ? geo.index.count : geo.attributes.position.count) / 3;

/** the problems with a world's courses → [] (no run at all is fine: neither row then) */
function courseFaults(W) {
  const bad = [], [c, b] = W.courses, a = W.arenas.peaks, reach = W.postWalkWith(W.postSolids(['reasons', 'thorns']));
  if (!W.courses.length) return bad;
  if (c.id !== 'home:course-sled' || c.kind !== 'sled' || c.surface !== 'sled' || c.width !== 4) bad.push('the run record');
  if (c.len !== LEN || c.len < 120 || c.len > 160 || c.line.length < LEN + RUNOUT - 3) bad.push('length ' + c.len + ' in ' + c.line.length);
  let low = Infinity, up = 0, near = Infinity;
  c.line.forEach(([x, z], i) => {
    if (i && Math.abs(Math.hypot(x - c.line[i - 1][0], z - c.line[i - 1][1]) - 1) > 0.02) bad.push('points not 1 m apart at ' + i);
    const h = W.hAt(x, z);
    up = Math.max(up, h - low); low = Math.min(low, h);
    if (Math.hypot(x - a.x, z - a.z) < a.r + 4.9) bad.push('inside the arena ring at ' + i);
    if (!W.walkable(x, z) || h < 0.25 || !W.isReached(reach, x, z, true) || W.bridgeAt(x, z) !== null) bad.push('not on open ground at ' + i);
    for (const q of W.collidersNear(x, z, 3, (k) => shapeDist(k, x, z) < 3)) near = Math.min(near, shapeDist(q, x, z));
  });
  if (up > NOISE + 0.1) bad.push('climbs ' + up.toFixed(2));
  if (near < 0.8 || near < CLEAR - 0.3) bad.push('a solid ' + near.toFixed(2) + ' m from the line');
  if (W.hAt(...c.line[0]) - W.hAt(...c.line[c.len]) < 7) bad.push('hardly a hill');
  // the snow lies only where Pip rides free: at its very edge he touches nothing, and it never closes
  const shape = runOf(W, c), at = {};
  if (c.sides.length !== c.len + 1 || c.sides.some((q) => q.some((w) => w < 0.3 || w > 2))) bad.push('the strip\'s sides');
  for (let s = 0; s <= c.len; s += 0.5) for (const k of [0, 1]) {
    const w = Math.min(c.sides[Math.floor(s)][k], c.sides[Math.ceil(s)][k]);
    if (w <= 0.3) continue;
    placeAt(shape, s, k ? w : -w, at);
    if (!W.walkable(at.x, at.z) || W.collidersSome(at.x, at.z, 1, (q) => shapeDist(q, at.x, at.z) < PIP - 0.02)) bad.push(`something on the snow at ${s}, ${k ? w : -w}`);
  }
  // and no gate, nor the finish, has a trunk in the middle of it
  for (const s of [...Array.from({ length: GATES }, (_, i) => gateAt(i)), LEN]) if (Math.min(...freeAt(W, shape, s)) < CLEAR - 0.35) bad.push('blocked at ' + s.toFixed(1));
  // eight gates, evenly spaced on the line, facing down it
  const gap = LEN / 9;
  if (c.gates.length !== 8) bad.push('gates ' + c.gates.length);
  const run = runOf(W, c), p = {};
  c.gates.forEach((g, i) => {
    placeAt(run, g.s, 0, p);
    if (Math.abs(g.s - gap * (i + 1)) > 0.01 || Math.hypot(g.x - p.x, g.z - p.z) > 0.01 || Math.abs(g.y - W.hAt(g.x, g.z)) > 0.01) bad.push('gate ' + i);
  });
  // the careful bot goes through all of them in its par
  const bot = careful(run, c.gates);
  if (bot.missed || bot.ms < c.par || bot.ms - c.par > 10) bad.push(`par ${c.par}, the bot ${bot.ms} missing ${bot.missed}`);
  // the posts stand beside the strip, clear of everything
  for (const [q, s] of [[c, 0], [c.finish, c.len]]) {
    const at = locate(run, q.x, q.z, s, 8);
    if (Math.abs(at.d) < 2.4 || Math.abs(at.s - s) > 5 || !W.isReached(reach, q.x, q.z, false) || W.inArena(q.x, q.z, 3)) bad.push('post at ' + JSON.stringify(at));
  }
  if (new Set(c.cells).size !== c.cells.length || c.cells.length < 400) bad.push('cells ' + c.cells.length);
  if (!b) return bad;
  const r = Math.hypot(b.x, b.z), bearing = ((Math.atan2(b.x, -b.z) * 180) / Math.PI + 360) % 360;
  if (b.id !== 'home:sled-board' || r < 14 || r > 17 || Math.abs(bearing - 100) > 35) bad.push(`board at r ${r.toFixed(1)}, ${bearing.toFixed(0)}°`);
  if (Math.abs(b.z - 9) < 1.2 && Math.abs(b.x) < 14) bad.push('board on the test line');
  if (W.collidersNear(b.x, b.z, 3, (k) => shapeDist(k, b.x, b.z) < 3).length || Object.values(W.npcSpots).some((q) => Math.hypot(q.x - b.x, q.z - b.z) < 3)) bad.push('board within 3 m of something');
  if (W.pathDAt(b.x, b.z) < 2.2 || !W.isReached(reach, b.x, b.z, false)) bad.push('board on the path or out of reach');
  return bad;
}

describe('the sled run on the shipped island', () => {
  const W = () => worldAll(CFG.seed);
  test('120 m down from the arena\'s mouth, eight gates, the board on the plaza, the par', () => {
    const w = W(), [c, b] = w.courses, a = w.arenas.peaks;
    expect(w.courses.map((q) => q.id)).toEqual(['home:course-sled', 'home:sled-board']);
    expect(courseFaults(w)).toEqual([]);
    // (the atlas starts it within 25 m of (125, 0); see its note: nothing there can be ridden, so it is the arena's mouth)
    expect(Math.hypot(c.line[0][0] - a.x, c.line[0][1] - a.z)).toBeLessThanOrEqual(a.r + 8);
    expect(c.par).toBe(14290);
    expect(Math.floor((c.par * 1.4) / 1000)).toBe(20);   // the journal says "in under 20 seconds" (js/text/en/quests.js)
    // every gate can be ridden through from pole to pole, a metre before and behind it, and so can the last 4 m
    const run = runOf(w, c), shut = [];
    for (let s = 0; s <= LEN; s += 0.25) if ((s >= LEN - LAST || c.gates.some((g) => Math.abs(g.s - s) <= REACH)) && Math.min(...freeAt(w, run, s)) < OPEN) shut.push(s);
    expect(shut).toEqual([]);
    expect(gatesOpen(w, run.line)).toBe(true);
    expect(c.solid).toEqual({ r: 0.35, h: 1.2 });
    expect(b.solid).toEqual({ r: 0.5, h: 1.2 });
  }, SLOW);
  test('the posts and the board are solids of their own kind, and leave the island and the village walkable', () => {
    const w = generateRealm('home', { seed: CFG.seed }), before = w.bfs(w.buildWalk()), n = w.colliders.length;
    const added = attachPost(w).filter((c) => c.kind === 'sledpost');
    expect(added.map((c) => c.post)).toEqual(['home:course-sled', 'home:sled-board']);
    expect(w.colliders.length).toBeGreaterThan(n);
    const plan = villagePlan(w), bell = installBell(w), b = w.courses[1];
    for (const q of [...plan.props, bell]) expect({ q: q.kind, near: Math.hypot(q.x - b.x, q.z - b.z) < 2.5 }).toEqual({ q: q.kind, near: false });
    const after = w.bfs(w.buildWalk());
    expect(w.reachTargets().filter((t) => w.isReached(before, t.x, t.z, t.adj) && !w.isReached(after, t.x, t.z, t.adj))).toEqual([]);
  }, SLOW);
  test('the quest points at the start post', () => {
    const w = W(), st = quest('act-sledding').steps[0];
    expect(targetPos(st.target, { W: w })).toEqual({ x: w.courses[0].x, z: w.courses[0].z });
    expect(targetPos({ course: 'home:nope' }, { W: w })).toBe(null);
    expect(targetPos(st.target, {})).toBe(null);
  });
});

test('on seeds 1-12 and 23 an island has a run that obeys the rules, or neither row', () => {
  const off = [];
  let runs = 0;
  for (const seed of SWEEP) {
    const w = worldAll(seed), bad = courseFaults(w);
    if (w.courses.length) runs++;
    if (bad.length) off.push([seed, bad]);
  }
  expect(off).toEqual([]);
  expect(runs).toBeGreaterThan(0);
}, 120_000);

describe('the ride (js/sled/ride.js)', () => {
  // a straight 60 m hill of 1 in 5, and a bend to the right on the flat
  const hill = makeRun(Array.from({ length: 67 }, (_, i) => ({ x: 0, z: i })), 60, (x, z) => 20 - z / 5);
  const bend = makeRun(Array.from({ length: 41 }, (_, i) => ({ x: -10 + 10 * Math.cos(i / 10), z: 10 * Math.sin(i / 10) })), 34, () => 1);
  const step = 1 / 60;
  test('speed: 4 m/s at the push-off, 4 m/s² × slope, 11 at most; a boost is the top speed for 0.4 s and presses chain', () => {
    const r = newRide();
    for (let k = 0; k < 60; k++) advance(r, hill, [], step, 0, false);
    expect(r.v).toBeCloseTo(4 + 0.8, 1);
    advance(r, hill, [], step, 0, true);
    expect(r.speed).toBe(SLED.max);
    let k = 0;
    while (r.boost > 0) { advance(r, hill, [], step, 0, false); k++; }
    expect(k * step).toBeCloseTo(SLED.boost, 1);
    expect(r.speed).toBe(r.v);
    const steep = makeRun(hill.line, 60, (x, z) => 200 - z * 3), q = newRide();
    for (let i = 0; i < 90; i++) advance(q, steep, [], step, 0, false);
    expect(q.v).toBe(SLED.max);
    const up = makeRun(hill.line, 60, (x, z) => z), u = newRide();
    for (let i = 0; i < 90; i++) advance(u, up, [], step, 0, false);
    expect(u.v).toBe(SLED.min);
  });
  test('steering: 6 m/s to either side, a soft wall 3 m past the strip\'s edge, and a bend slides the tray outward', () => {
    const r = newRide();
    for (let k = 0; k < 30; k++) advance(r, hill, [], step, 1, false);
    expect(r.d).toBeCloseTo(3, 1);
    for (let k = 0; k < 300; k++) advance(r, hill, [], step, 1, false);
    expect(r.d).toBeGreaterThan(5); expect(r.d).toBeLessThan(6);
    expect(slip(bend, 15, 8)).toBeLessThan(-1);        // turning right (+Z ahead, right is -X): thrown left
    expect(Math.abs(slip(bend, 15, 11))).toBeLessThan(SLED.steer);   // never more than Pip can hold
    expect(Math.abs(carefulSteer({ d: 0, s: 15, speed: 8 }, bend))).toBeGreaterThan(0.2);
  });
  test('gates: between the poles counts, past them adds 2 s; the finish is timed at the line', () => {
    const gates = [{ s: 10 }, { s: 20 }, { s: 30 }], ride = (at) => {
      const r = newRide(), ev = [];
      for (let k = 0; k < 3000 && !r.done; k++) { r.d = at(r); const e = advance(r, hill, gates, step, 0, false); if (e) ev.push(e); }
      return { r, ev };
    };
    const ok = ride(() => 1.3), miss = ride((r) => (r.s < 15 ? 1.6 : r.s < 25 ? -1.6 : 0));
    expect(ok.ev).toEqual(['gate', 'gate', 'gate', 'finish']);
    expect(miss.ev).toEqual(['miss', 'miss', 'gate', 'finish']);
    expect(miss.r.hits).toEqual([false, false, true]);
    expect(timeOf(miss.r) - timeOf(ok.r)).toBe(2 * SLED.late);
    expect(advance(ok.r, hill, gates, step, 0, false)).toBe(null);   // over is over
    // the same ride at 30 steps a second takes the same time, give or take the coarser steps
    expect(Math.abs(careful(hill, gates, 1 / 30).ms - careful(hill, gates).ms)).toBeLessThan(60);
  });
  test('places: placeAt and locate undo each other; + is right of the way down', () => {
    const p = {}, q = {};
    for (const s of [3, 12.4, 27.9]) for (const d of [-3, 0, 2]) {
      placeAt(bend, s, d, p);
      locate(bend, p.x, p.z, s, 4, q);
      expect(q.s).toBeCloseTo(s, 0); expect(q.d).toBeCloseTo(d, 1);
    }
    placeAt(hill, 10, 1, p);
    expect([p.x, p.z, p.yaw]).toEqual([-1, 10, 0]);   // facing +Z, right is -X (util.js rightXZ)
  });
  test('a player with slow hands reaches every tier on the shipped run', () => {
    const w = worldAll(CFG.seed), c = w.courses[0], run = runOf(w, c);
    // steers full left or right (keys), 0.2 s late, and boosts when he remembers to
    const player = (lag, every) => {
      const r = newRide(), q = [];
      for (let k = 0; k < 60 * 90 && !r.done; k++) {
        const w0 = r.d + slip(run, r.s, r.speed) * 0.3;
        q.push(w0 > 0.4 ? -1 : w0 < -0.4 ? 1 : 0);
        advance(r, run, c.gates, step, q.length > lag ? q[q.length - 1 - lag] : 0, every > 0 && k % every === 0);
      }
      return timeOf(r);
    };
    expect(player(12, 0)).toBeLessThan(c.par * 1.4);
    expect(player(12, 60)).toBeLessThan(c.par * 1.15);
    expect(player(12, 40)).toBeLessThan(c.par);
  });
  test('the clock', () => {
    expect([0, 999, 14024, 61050, 600000, -5].map(clock)).toEqual(['0:00.0', '0:00.9', '0:14.0', '1:01.0', '10:00.0', '0:00.0']);
  });
});

test('the tiers: under 1.4, 1.15 and 1.0 of his time, each once', () => {
  const S = { flags: {} }, ids = (ms) => tiersFor(S, ms, 10000).map((t) => t.id);
  expect([14000, 13999, 11500, 11499, 10000, 9999].map(ids)).toEqual([[], ['t1'], ['t1'], ['t1', 't2'], ['t1', 't2'], ['t1', 't2', 't3']]);
  S.flags['act.sled.t1'] = true;
  expect(ids(9999)).toEqual(['t2', 't3']);
  expect(SLED_TIERS.flatMap((t) => t.effects).filter((e) => e.startsWith('gems:'))).toEqual(['gems:+80']);
  expect(SLED_BEST).toBe('act.sled.best');
});

test('the models keep their budgets: the tray ≤ 32 triangles, a flag ≤ 16, the posts and the strip light', () => {
  expect(tris(trayGeo())).toBeLessThanOrEqual(32);
  expect(tris(flagGeo())).toBeLessThanOrEqual(16);
  const w = worldAll(CFG.seed), c = w.courses[0], o = { x: 0, y: 0, z: 0 };
  for (const k of ['start', 'finish']) expect(tris(postBuilt(k, k === 'start' ? c : c.finish, o).geo)).toBeLessThanOrEqual(420);
  const strip = stripGeo(runOf(w, c), 0, c.len, (x, z) => w.hAt(x, z), o, c.sides);
  expect(tris(strip)).toBeLessThan(6000);
  expect([...strip.attributes.position.array].every(Number.isFinite)).toBe(true);
  // what is drawn of it keeps to the course's sides (0.35 m of soft edge past them)
  const P = strip.attributes.position, A = strip.attributes.color, run = runOf(w, c), q = {}, off = [];
  for (let i = 0; i < P.count; i++) {
    locate(run, P.getX(i), P.getZ(i), Math.floor(i / 11) / 2 - 1, 5, q);
    const m = Math.round(q.s), side = q.d < 0 ? 0 : 1, lim = Math.max(...c.sides.slice(Math.max(0, m - 2), m + 3).map((v) => v[side]));
    if (Math.floor(i / 11) > 4 && m < c.len - 1 && A.getW(i) > 0 && Math.abs(q.d) > lim + 0.05) off.push([m, +q.d.toFixed(2), lim]);
  }
  expect(off).toEqual([]);
});
