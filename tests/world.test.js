// Unit tests for deterministic island generation (js/world.js). Run with `bun test`.
import { describe, expect, test } from 'bun:test';
import * as THREE from 'three';
import { generateWorld, World } from '../js/world.js';
import { hashKey } from '../js/util.js';
import { CFG, REGION, SECRETS, SIGNS } from '../js/data.js';
import { shapeDist } from '../js/world-collide.js';
import { world as TW } from '../js/tune.js';
import { RigTP } from '../js/view/rig-tp.js';
import { fnv, placementPrint, postpassPrint, POST_PASSES } from './lib/world-print.js';
import { worldAll } from './lib/world-cache.js';
import { LIGHTHOUSE, nightLightModel, spyglassModel, scarfRockModel, snowCradleModel, healMossModel, healSpringModel, MOSS, SPRING, thornRingModel, gemPouchModel, propModel } from '../js/props.js';
import { THORNS, THORN_RING } from '../js/gates.js';
import { HOLLOW_DOORS, HOME_PORTALS, JETTY_PORTAL, PANEL_D, ROOT_DOOR } from '../js/content/portals.js';
import { BENCH_LEVEL, HOME_BENCHES } from '../js/content/benches.js';
import { generateRealm } from '../js/realms/index.js';
import { attachPost, solidShapesOf, syncPost } from '../js/world-post.js';
import { JETTY } from '../js/content/jetty.js';
import { personOf } from '../js/content/folk.js';
import { test as holds } from '../js/cond.js';
import { villagePlan } from '../js/village-layout.js';
import { installBell } from '../js/skyride/course.js';
import PRINTS from './fixtures/world-prints.json';
import POSTPASS from './fixtures/postpass-prints.json';

const SEEDS = [CFG.seed, 1234];
// the seeds of every sweep over many islands: 1–12 and 23 (seed 23's second islet has only a sliver of dry sand clear of
// its palm, chest and bridge). All from the shared cache (tests/lib/world-cache.js)
const SWEEP = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 23];
const SLOW = 30_000; // world gen takes ~0.2-0.3 s locally; leave headroom for slow CI runners
const SWEEP_SLOW = 120_000;


function fingerprint(w) {
  return {
    spawn: { ...w.spawn },
    props: w.props.length,
    deco: w.deco.length,
    chests: w.chests.map((c) => [c.id, c.kind, c.amount, +c.x.toFixed(3), +c.z.toFixed(3)]),
    arenas: Object.fromEntries(Object.entries(w.arenas).map(([k, a]) => [k, [+a.x.toFixed(3), +a.z.toFixed(3)]])),
    heights: fnv(w.H),
    regions: fnv(w.reg),
  };
}

// where Ribbit says a parade lantern is (data.js ERRANDS 'ribbit' hint)
function lanternNear(w, s) {
  const d = (x, z) => Math.hypot(s.x - x, s.z - z);
  if (s.at === 'altar') return d(w.pedestal.x, (w.pedestal.z + w.spawn.z) / 2) <= 6.6;
  if (s.at === 'signpost') return d(w.signpost.x, w.signpost.z) <= 6.1;
  if (s.at === 'shop') return d(w.shop.x, w.shop.z) <= 11.5;
  if (s.at === 'meadow') return Math.min(...w.paths.meadow.map((p) => d(p.x, p.z))) <= 6.5 && Math.hypot(s.x, s.z) > 18;
  return false;
}

// a landmark keepsake's spot is valid (World.placeSecrets): dry, walkable, not steep, off bridges and arenas, clear of
// every solid and collider but its own landmark's, of chests, interactables, NPC spots, shells and lanterns; reachable.
// Returns the list of broken rules (empty when valid)
function secretFaults(w, s, reach) {
  const lm = w.landmarks.find((l) => l.id === s.landmark), bad = [];
  const d = (p) => Math.hypot(p.x - s.x, p.z - s.z);
  if (!(w.hAt(s.x, s.z) > 0.25)) bad.push('wet');
  if (!w.walkable(s.x, s.z) || !(w.slopeAt(s.x, s.z) < 0.7)) bad.push('steep');
  if (w.bridgeAt(s.x, s.z) !== null) bad.push('bridge');
  if (w.inArena(s.x, s.z, 2)) bad.push('arena');
  if (w.props.some((p) => p.solid && !p.removed && p !== lm.prop && d(p) < p.r + 0.5)) bad.push('solid');
  if (w.colliders.some((c) => c.prop !== lm.prop && shapeDist(c, s.x, s.z) < 0.5)) bad.push('collider');
  if (Math.hypot(s.x - lm.x, s.z - lm.z) < lm.prop.r + 0.55) bad.push('inside its landmark');
  if (w.chests.some((c) => d(c) < 2.5)) bad.push('chest');
  if (w.interact.some((it) => d(it) < Math.max(2, (it.r || 0) + 0.5))) bad.push('interactable');
  if (Object.values(w.npcSpots).some((q) => d(q) < 3)) bad.push('npc spot');
  if (w.shells.concat(w.lanterns).some((q) => d(q) < 2)) bad.push('errand item');
  if (!w.isReached(reach, s.x, s.z, false)) bad.push('unreachable');
  return bad;
}
// how far a keepsake is from its landmark's collider ring (m)
const ringGap = (w, s) => { const lm = w.landmarks.find((l) => l.id === s.landmark); return Math.hypot(s.x - lm.x, s.z - lm.z) - lm.prop.r; };
// the Summit Crystal Cairn's needle summit: is any spot of World.placeSecrets' near grid (0.6–3 m outside its ring,
// every 5°) valid (secretFaults) at all?
function cairnNearValid(w, reach) {
  const lm = w.landmarks.find((l) => l.id === 'peaks');
  for (const dd of [0.6, 0.8, 1.0, 1.3, 1.6, 2.0, 2.5, 3.0]) for (let k = 0; k < 72; k++) {
    const a = (k / 72) * Math.PI * 2 - Math.PI, x = +(lm.x + Math.sin(a) * (lm.prop.r + dd)).toFixed(3), z = +(lm.z + Math.cos(a) * (lm.prop.r + dd)).toFixed(3);
    if (!w.isReached(reach, x, z, false) || !w.walkable(x, z)) continue;   // the cheap rules first
    if (!secretFaults(w, { landmark: 'peaks', x, z }, reach).length) return true;
  }
  return false;
}

const world = worldAll;   // one generation per seed per process, shared with the post-pass tests (tests/lib/world-cache.js)

// the Catchers' reasons (World.placeReasons, S-004): ids in order, and the atlas default rule for an item placed on the
// ground (atlas-home.md 1.3): dry, walkable, slope < 0.5, off the path band (night-lights 1.2 m, else 2.2 m), off
// bridges, outside every arena and its 5 m ring, ≥ 1 m from solids and colliders, ≥ 2.5 m from chests, interactables and
// NPC spots, ≥ 2 m from shells, parade lanterns, keepsakes and the other reason items (but the night-lights of the row),
// reachable. Returns the broken rules (empty when valid)
// Entry 9, home:heal-spring (S-011), is appended to the same pass and obeys the same rule
const REASON_IDS = ['home:reason-grumble-2', 'home:reason-grumble-1', 'home:reason-grumble-3', 'home:reason-rings', 'home:reason-pinch-spyglass', 'home:reason-pinch-tally', 'home:reason-frost-scarf', 'home:reason-frost-cradle', 'home:heal-spring'];
/** the warm spring's own rule (atlas-home #healed-states): ≥ 20 m from the Peaks arena centre, within the doubled ring
 *  of near(a.x − 18, a.z + 13, 0, 8) (r1 × 2 + 4 = 20 m) */
function springFaults(w, it) {
  const a = w.arenas.peaks, bad = [];
  if (it.kind !== 'spring') bad.push('kind');
  if (Math.hypot(it.x - a.x, it.z - a.z) < 20) bad.push('arena centre');
  if (Math.hypot(it.x - (a.x - 18), it.z - (a.z + 13)) > 20 + 1e-6) bad.push('anchor');
  return bad;
}
function reasonFaults(w, it, reach) {
  const bad = [], d = (p) => Math.hypot(p.x - it.x, p.z - it.z), { x, z } = it;
  if (!(w.hAt(x, z) > 0.3)) bad.push('wet');
  if (!w.walkable(x, z) || !(w.slopeAt(x, z) < 0.5)) bad.push('steep');
  if (w.pathDAt(x, z) < (it.kind === 'nightlight' ? 1.2 : 2.2)) bad.push('path');
  if (w.bridgeAt(x, z) !== null) bad.push('bridge');
  if (w.inArena(x, z, 5)) bad.push('arena');
  if (w.solidNear(x, z, 1.0)) bad.push('solid');
  if (w.colliders.some((c) => shapeDist(c, x, z) < 1.0)) bad.push('collider');
  if (w.chests.some((c) => d(c) < 2.5)) bad.push('chest');
  if (w.interact.some((q) => d(q) < 2.5)) bad.push('interactable');
  if (Object.values(w.npcSpots).some((q) => d(q) < 2.5)) bad.push('npc spot');
  if (w.shells.concat(w.lanterns, w.secrets).some((q) => d(q) < 2)) bad.push('earlier pass item');
  if (w.reasons.some((q) => q !== it && q.x != null && !(q.kind === 'nightlight' && it.kind === 'nightlight') && d(q) < 2)) bad.push('reason item');
  if (!w.isReached(reach, x, z, false)) bad.push('unreachable');
  return bad;
}
const reachOf = (w) => { const keep = [w.walk, w.reach], R = w.bfs(w.buildWalk()); w.walk = keep[0]; w.reach = keep[1]; return R; };

// the thornvine rings (World.placeThorns, S-013): ids in order, and their rule (atlas-home.md #placeThorns): the default
// rule in the anchor's region; every 1 m cell centre within 2.4 m walkable, reached and clear of solids, colliders (1 m),
// interactables and NPC spots (2.5 m); ≥ 6 m from chests; ≥ 2 m from every shell, parade lantern, keepsake, reason item
// and other ring. Reach: the walk grid with the earlier passes' solids stamped in (World.postWalkWith). Broken rules, or []
const THORN_IDS = THORNS.map((t) => t.id);
const REG_OF = { woods: REGION.WOODS, peaks: REGION.PEAKS, shores: REGION.SHORES, meadow: REGION.MEADOW };
function thornFaults(w, it, reach) {
  const bad = [], d = (p) => Math.hypot(p.x - it.x, p.z - it.z), { x, z } = it;
  if (w.regionAt(x, z) !== REG_OF[it.region]) bad.push('region');
  if (!w.postOk(x, z, reach)) bad.push('default rule');
  if (w.chests.some((c) => d(c) < 6)) bad.push('chest');
  if (w.shells.concat(w.lanterns, w.secrets, w.reasons.filter((q) => q.x != null)).some((q) => d(q) < 2)) bad.push('earlier pass item');
  if (w.thorns.some((q) => q !== it && d(q) < 2)) bad.push('ring');
  const H = w.half;   // half the island grid: cell i's centre is i − H + 0.5
  for (let cj = Math.floor(z + H) - 3; cj <= Math.floor(z + H) + 3; cj++) for (let ci = Math.floor(x + H) - 3; ci <= Math.floor(x + H) + 3; ci++) {
    const cx = ci - H + 0.5, cz = cj - H + 0.5;
    if (Math.hypot(cx - x, cz - z) > THORN_RING.disc) continue;
    if (!w.walkable(cx, cz) || !w.isReached(reach, cx, cz, false) || w.solidNear(cx, cz, 1.0) || w.colliders.some((c) => shapeDist(c, cx, cz) < 1.0)
      || w.interact.some((q) => Math.hypot(q.x - cx, q.z - cz) < 2.5) || Object.values(w.npcSpots).some((q) => Math.hypot(q.x - cx, q.z - cz) < 2.5)) { bad.push('disc'); return bad; }
  }
  return bad;
}

describe.each(SEEDS)('seed %p', (seed) => {
  test('every reachability target is reachable', () => {
    const w = world(seed);
    expect(w.unreachable.map((t) => t.name)).toEqual([]);
  }, SLOW);

  test('every existing placement matches the fingerprint taken before the rainbow-shell pass', () => {
    // tests/fixtures/world-prints.json: placementPrint of each seed on the code before Clover's errand (issue #32)
    expect(placementPrint(world(seed))).toEqual(PRINTS[seed]);
  }, SLOW);

  test('five rainbow shells on dry Shores sand: flat, clear, outside the arena, reachable, at the spots Clover names', () => {
    const w = world(seed), a = w.arenas.shores;
    expect(w.shells.map((s) => s.id)).toEqual(['shell1', 'shell2', 'shell3', 'shell4', 'shell5']);
    expect(w.shells.map((s) => s.at)).toEqual(['lighthouse', 'islet1', 'islet2', 'cove', 'path']);
    const reach = reachOf(w);
    const lm = w.landmarks.find((l) => l.id === 'shores');
    for (const s of w.shells) {
      const isle = w.islets.find((i) => Math.hypot(s.x - i.x, s.z - i.z) < i.r);
      const at = { id: s.id, shores: w.regionAt(s.x, s.z) === REGION.SHORES || !!isle, sand: w.surfaceAt(s.x, s.z), dry: w.hAt(s.x, s.z) > 0.3 };
      expect(at).toEqual({ id: s.id, shores: true, sand: 'sand', dry: true });
      expect(s.y).toBeCloseTo(w.hAt(s.x, s.z), 5);
      expect(w.slopeAt(s.x, s.z)).toBeLessThan(0.5);
      expect(w.bridgeAt(s.x, s.z)).toBeNull();
      expect(Math.hypot(s.x - a.x, s.z - a.z)).toBeGreaterThan(a.r + 5);   // outside the arena and its stone ring
      expect(w.inArena(s.x, s.z, 5)).toBeNull();
      expect(w.solidNear(s.x, s.z, 1.0)).toBeNull();
      expect(w.colliders.filter((c) => Math.hypot(c.x - s.x, c.z - s.z) < c.r + 1.0)).toEqual([]);
      expect(w.pathDAt(s.x, s.z)).toBeGreaterThanOrEqual(3);
      expect(w.chests.filter((c) => Math.hypot(c.x - s.x, c.z - s.z) < 2.5)).toEqual([]);
      expect({ id: s.id, reached: w.isReached(reach, s.x, s.z, false) }).toEqual({ id: s.id, reached: true });
      for (const t of w.shells) if (t !== s) expect(Math.hypot(t.x - s.x, t.z - s.z)).toBeGreaterThanOrEqual(8);
      // where Clover says they are
      if (s.at === 'lighthouse') expect(Math.hypot(s.x - lm.x, s.z - lm.z)).toBeLessThan(12);
      if (s.at === 'islet1') expect(isle).toBe(w.islets[0]);
      if (s.at === 'islet2') expect(isle).toBe(w.islets[1]);
      if (s.at === 'cove') expect(Math.hypot(s.x - a.x, s.z - a.z)).toBeLessThan(a.r + 16);
      if (s.at === 'path') expect(Math.min(...w.paths.shores.map((p) => Math.hypot(p.x - s.x, p.z - s.z)))).toBeLessThan(7);
    }
  }, SLOW);

  test('four parade lanterns in the village: flat, clear, off the paths, reachable, at the spots Ribbit names', () => {
    const w = world(seed);
    expect(w.lanterns.map((s) => s.id)).toEqual(['lantern1', 'lantern2', 'lantern3', 'lantern4']);
    expect(w.lanterns.map((s) => s.at)).toEqual(['altar', 'signpost', 'shop', 'meadow']);
    const reach = reachOf(w);
    for (const s of w.lanterns) {
      expect(s.kind).toBe('lantern');
      expect(Math.hypot(s.x, s.z)).toBeLessThan(TW.paradeR - 6);   // well inside the village circle Ribbit follows in
      expect(s.y).toBeCloseTo(w.hAt(s.x, s.z), 5);
      expect(w.hAt(s.x, s.z)).toBeGreaterThan(0.6);
      expect(w.slopeAt(s.x, s.z)).toBeLessThan(0.45);
      expect(w.bridgeAt(s.x, s.z)).toBeNull();
      expect(w.pathDAt(s.x, s.z)).toBeGreaterThanOrEqual(2.2);
      expect(w.solidNear(s.x, s.z, 1.2)).toBeNull();
      expect(w.colliders.filter((c) => Math.hypot(c.x - s.x, c.z - s.z) < c.r + 0.9)).toEqual([]);
      expect(w.chests.filter((c) => Math.hypot(c.x - s.x, c.z - s.z) < 2.5)).toEqual([]);
      expect(Object.values(w.npcSpots).filter((q) => Math.hypot(q.x - s.x, q.z - s.z) < 3)).toEqual([]);
      expect({ id: s.id, reached: w.isReached(reach, s.x, s.z, false) }).toEqual({ id: s.id, reached: true });
      for (const t of w.lanterns) if (t !== s) expect(Math.hypot(t.x - s.x, t.z - s.z)).toBeGreaterThanOrEqual(8);
      for (const t of w.shells) expect(t.id).not.toBe(s.id);
      expect(lanternNear(w, s)).toBe(true);
      expect(Math.hypot(s.paper.x - s.x, s.paper.z - s.z)).toBeCloseTo(0.38, 5);   // the hanging paper, out along the arm
      expect(s.paper.y).toBeGreaterThan(s.y + 1);
    }
  }, SLOW);

  test('four landmark keepsakes, one per region landmark, just outside its ring, on valid reachable ground', () => {
    const w = world(seed), reach = reachOf(w);
    expect(w.secrets.map((s) => s.id)).toEqual(SECRETS.map((s) => s.id));
    expect(w.secrets.map((s) => s.landmark)).toEqual(['woods', 'peaks', 'shores', 'meadow']);
    for (const s of w.secrets) {
      expect(s.kind).toBe('secret');
      expect(s.y).toBeCloseTo(w.hAt(s.x, s.z), 5);
      expect({ id: s.id, bad: secretFaults(w, s, reach) }).toEqual({ id: s.id, bad: [] });
      if (s.landmark !== 'peaks') {
        expect(ringGap(w, s)).toBeLessThanOrEqual(3 + 1e-6);
        expect(s.at).toBeLessThan(Math.PI / 2);   // on the half away from the path (the lighthouse: toward the sea)
      }
      for (const t of w.secrets) if (t !== s) expect(Math.hypot(t.x - s.x, t.z - s.z)).toBeGreaterThan(20);
    }
  }, SLOW);

  test('nine reason-pass items (eight reasons, then the warm spring), in order, each obeying its rule', () => {
    const w = world(seed), reach = reachOf(w), R = w.reasons, by = (id) => R.find((r) => r.id === id);
    expect(R.map((r) => r.id)).toEqual(REASON_IDS);
    // the night-lights: 1.2 m apart in a line beside the Woods arena sign, the middle one on the side away from the path
    const [n2, n1, n3] = R.slice(0, 3), d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    expect(R.slice(0, 3).map((r) => r.kind)).toEqual(['nightlight', 'nightlight', 'nightlight']);
    expect(Math.abs(d(n1, n2) - 1.2)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(d(n2, n3) - 1.2)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(d(n1, n3) - 2.4)).toBeLessThanOrEqual(0.1);
    const sign = w.interact.find((it) => it.kind === 'sign' && it.lines === SIGNS.arena_woods);
    expect(d(n2, sign)).toBeGreaterThanOrEqual(1.5);
    expect(d(n2, sign)).toBeLessThanOrEqual(3.5);
    expect(w.pathDAt(n2.x, n2.z)).toBeGreaterThan(w.pathDAt(sign.x, sign.z));
    // the fairy rings: three lists of ≥ 7 glowshrooms, each within 2.2 m of its clearing's ring
    const rings = by('home:reason-rings').rings, cl = w.woodsGaps.clearings;
    expect(rings.length).toBe(3);
    rings.forEach((ids, i) => {
      expect(ids.length).toBeGreaterThanOrEqual(7);
      for (const k of ids) {
        expect(w.deco[k].type).toBe('glowshroom');
        expect(Math.hypot(w.deco[k].x - cl[i].ring.x, w.deco[k].z - cl[i].ring.z)).toBeLessThanOrEqual(2.2);
      }
    });
    // the lighthouse items: on the gallery (r 1.3 m, bearing 200°) and on the door, turned with the landmark
    const lm = w.landmarks.find((l) => l.id === 'shores'), k = lm.height / LIGHTHOUSE.H, spy = by('home:reason-pinch-spyglass'), tally = by('home:reason-pinch-tally');
    expect([spy.attach, tally.attach]).toEqual(['shores', 'shores']);
    expect(Math.hypot(spy.x - lm.x, spy.z - lm.z)).toBeCloseTo(1.3, 2);
    expect(Math.atan2(spy.x - lm.x, spy.z - lm.z)).toBeCloseTo(Math.PI - (200 * Math.PI) / 180, 2);
    expect(spy.y).toBeCloseTo(lm.y - LIGHTHOUSE.sink + LIGHTHOUSE.deck * k, 2);
    expect(spy.s).toBeCloseTo(k, 3);   // scaled with the lighthouse, so the tube clears the gallery rail
    expect(Math.hypot(tally.x - lm.x, tally.z - lm.z)).toBeCloseTo((LIGHTHOUSE.door.z + 0.01) * k, 2);
    expect(Math.atan2(tally.x - lm.x, tally.z - lm.z)).toBeCloseTo(Math.atan2(Math.sin(lm.rot), Math.cos(lm.rot)), 2);
    expect(tally.y).toBeCloseTo(lm.y - LIGHTHOUSE.sink + LIGHTHOUSE.door.y * k, 3);
    // Frostbun's: ≥ 20 m from the Peaks arena centre; the cradle ≥ 2.5 m from the arena sign; the rock is solid
    const a = w.arenas.peaks, ps = w.interact.find((it) => it.kind === 'sign' && it.lines === SIGNS.arena_peaks), scarf = by('home:reason-frost-scarf'), cradle = by('home:reason-frost-cradle');
    expect(d(scarf, a)).toBeGreaterThanOrEqual(20);
    expect(d(cradle, a)).toBeGreaterThanOrEqual(20);
    expect(d(cradle, ps)).toBeGreaterThanOrEqual(2.5);
    expect(scarf.solid).toEqual({ r: 0.5 });
    expect(cradle.solid).toBeUndefined();
    // the warm spring (S-011): entry 9, ≥ 20 m from the arena centre, no solid (Pip walks over it)
    const spring = by('home:heal-spring');
    expect(R.indexOf(spring)).toBe(8);
    expect(springFaults(w, spring)).toEqual([]);
    expect(spring.solid).toBeUndefined();
    // every item on the ground obeys the rule, as stored (rounded to the millimetre, y on the ground)
    for (const it of R) {
      if (it.x == null || it.attach) continue;
      expect({ id: it.id, bad: reasonFaults(w, it, reach) }).toEqual({ id: it.id, bad: [] });
      expect(it.x).toBe(+it.x.toFixed(3));
      expect(it.z).toBe(+it.z.toFixed(3));
      expect(it.y).toBeCloseTo(w.hAt(it.x, it.z), 6);
    }
  }, SLOW);

  test('four thornvine rings, in order, in their regions, with a clear disc and ≥ 6 m from chests', () => {
    const w = world(seed), reach = w.postWalkWith(w.postSolids(['reasons']));
    expect(w.thorns.map((t) => t.id)).toEqual(THORN_IDS);
    for (const it of w.thorns) {
      const T = THORNS.find((t) => t.id === it.id);
      expect({ id: it.id, bad: thornFaults(w, it, reach) }).toEqual({ id: it.id, bad: [] });
      expect(it).toEqual({ id: T.id, region: T.region, kind: 'thornvine', x: it.x, y: w.hAt(it.x, it.z), z: it.z, solid: { r: 1.9, h: 1.1 }, cache: { gems: 15 } });
      expect(it.x).toBe(+it.x.toFixed(3));
      expect(it.z).toBe(+it.z.toFixed(3));
      expect(Math.hypot(it.x - T.anchor[0], it.z - T.anchor[1])).toBeLessThanOrEqual(14 * 2 + 4);   // near(anchor, 0, 14), the ring doubled at most
    }
  }, SLOW);
});

// the generator's own output and lists: what no post-pass may change (atlas-home.md #passes rule 2)
function sameIsland(w, o) {
  expect(placementPrint(o)).toEqual(placementPrint(w));
  expect(fingerprint(o)).toEqual(fingerprint(w));
  expect(fnv(o.walk)).toBe(fnv(w.walk));
  expect(fnv(o.reach)).toBe(fnv(w.reach));
  expect(o.unreachable).toEqual(w.unreachable);
  expect(o.props.length).toBe(w.props.length);
  expect(o.deco.length).toBe(w.deco.length);
  expect(o.colliders.length).toBe(w.colliders.length);
  expect(o.interact.length).toBe(w.interact.length);
  expect(o.chests).toEqual(w.chests);
  expect(o.reserved).toEqual(w.reserved);
  expect(o.npcSpots).toEqual(w.npcSpots);
}

// each post-pass on and off (generateWorld(seed, { <pass>: false })), on two seeds only (atlas-home.md #passes rule
// 9a, S-016): the pass changes nothing else in the world, and every earlier pass's list (its own RNG stream, or none)
// stays where it was
const PASS_SEEDS = [CFG.seed, 42];
describe.each(PASS_SEEDS)('seed %p, each post-pass on and off', (seed) => {
  test.each(POST_PASSES)('the %s pass changes nothing else in the world', (pass) => {
    const w = world(seed), bare = generateWorld(seed, { [pass]: false });
    expect(bare[pass]).toEqual([]);
    for (const k of POST_PASSES.slice(0, POST_PASSES.indexOf(pass))) expect({ k, list: bare[k] }).toEqual({ k, list: w[k] });
    sameIsland(w, bare);
  }, SLOW);
});

// the post-pass prints and the landmark keepsakes on the SWEEP seeds, each island checked once and read from the shared
// cache. Two checks read it
let sweep = null;
function sweepSeeds() {
  if (sweep) return sweep;
  sweep = { prints: [], keepsakes: [] };
  for (const seed of SWEEP) {
    const w = worldAll(seed);
    const got = postpassPrint(w);
    if (JSON.stringify(got) !== JSON.stringify(POSTPASS[seed])) sweep.prints.push([seed, got, POSTPASS[seed]]);
    sweep.keepsakes.push(...keepsakeFaults(w, seed));
  }
  return sweep;
}

// tests/fixtures/postpass-prints.json (tools/postpass-print.mjs, taken before S-016): each post-pass list hashes to its
// entry. A new pass adds its key in the PR that adds it; an earlier pass's hash never changes
test('post-pass outputs are unchanged on seeds 1–12 and 23', () => {
  expect(Object.keys(POSTPASS).length).toBe(150);
  expect(sweepSeeds().prints).toEqual([]);
}, SWEEP_SLOW);

// S-016: the generation-only arrays are dropped at the end of generate(), and no post-pass reads them: on a fresh world
// (the shared ones are read-only), each pass run again after generate() gives the same list. The portals pass (S-026)
// is run again the same way: the same records and back spawns
describe('generation-only arrays (S-016)', () => {
  let fresh = null;
  const world42 = () => fresh || (fresh = generateWorld(42));
  test('the dropped arrays are null after generate(), the kept ones are not, and every pass laps in genT', () => {
    const w = world42();
    expect({ RW: w.RW, pathH: w.pathH, flatF: w.flatF, trailD: w.trailD, D: w.D, _post: w._post }).toEqual({ RW: null, pathH: null, flatF: null, trailD: null, D: null, _post: null });
    for (const k of ['riverF', 'pathD', 'splatA', 'splatB', 'plazaMask', 'S', 'H', 'reg', 'walk', 'reach']) expect({ k, kept: w[k] instanceof Object }).toEqual({ k, kept: true });
    expect(Object.keys(w.genT)).toEqual(expect.arrayContaining(['postReach', ...POST_PASSES]));
  }, SLOW);
  test('post-passes do not read dropped arrays: each pass run again gives the same list, and so do the portal records', () => {
    const w = world42();
    const first = Object.fromEntries(POST_PASSES.map((k) => [k, w[k]])), walk = w.walk, reach = w.reach;
    const portals = w.portalAnchors, spawns = JSON.stringify(w.spawns);
    w.postReach();
    for (const k of POST_PASSES) {
      w[k === 'waystones' ? 'placeBenches' : 'place' + k[0].toUpperCase() + k.slice(1)]();
      expect(w[k]).not.toBe(first[k]);   // it ran again
      expect({ seed: w.seed, k, list: w[k] }).toEqual({ seed: w.seed, k, list: first[k] });
    }
    w.placePortals();
    expect(w.portalAnchors).not.toBe(portals);
    expect(w.portalAnchors).toEqual(portals);
    expect(JSON.stringify(w.spawns)).toBe(spawns);
    expect([w.walk, w.reach]).toEqual([walk, reach]);
  }, SLOW);
});

// Clover names the spots (data.js ERRANDS hint), so every shell must be at its own on any island, not just the four
// above: the SWEEP seeds
test('on seeds 1–12 and 23 every rainbow shell is at the spot Clover names', () => {
  const off = [];
  for (const seed of SWEEP) {
    const w = worldAll(seed), a = w.arenas.shores, lm = w.landmarks.find((l) => l.id === 'shores');
    if (w.shells.length !== 5) off.push([seed, 'count', w.shells.length]);
    for (const s of w.shells) {
      const isle = s.at.startsWith('islet') ? w.islets[+s.at.slice(5) - 1] : null;
      const near = s.at === 'lighthouse' ? Math.hypot(s.x - lm.x, s.z - lm.z) < 12
        : isle ? Math.hypot(s.x - isle.x, s.z - isle.z) < isle.r
          : s.at === 'cove' ? Math.hypot(s.x - a.x, s.z - a.z) < a.r + 16
            : Math.min(...w.paths.shores.map((p) => Math.hypot(p.x - s.x, p.z - s.z))) < 7;
      if (!near) off.push([seed, s.at, s.x, s.z]);
    }
  }
  expect(off).toEqual([]);
}, SWEEP_SLOW);

// Ribbit names the spots, so every lantern must be at its own on any island: the SWEEP seeds
test('on seeds 1–12 and 23 there are four parade lanterns, each at the spot Ribbit names and reachable', () => {
  const off = [];
  for (const seed of SWEEP) {
    const w = worldAll(seed);
    if (w.lanterns.length !== 4) off.push([seed, 'count', w.lanterns.length]);
    const reach = reachOf(w);
    for (const s of w.lanterns) if (!lanternNear(w, s) || !w.isReached(reach, s.x, s.z, false)) off.push([seed, s.at, s.x, s.z]);
  }
  expect(off).toEqual([]);
}, SWEEP_SLOW);

// every island has its four keepsakes, each on valid reachable ground by its landmark: within 3 m of the ring, on the
// half away from the path for every landmark but the cairn. The cairn's needle summit has no reachable ground within
// 3 m of its ring on most seeds; there the stone is as close as Pip can stand (seeds 1–150: median 7 m, at most 28 m)
function keepsakeFaults(w, seed) {
  const off = [];
  if (w.secrets.map((s) => s.id).join() !== SECRETS.map((s) => s.id).join()) return [[seed, 'ids', w.secrets.map((s) => s.id)]];
  const reach = reachOf(w);
  for (const s of w.secrets) {
    const bad = secretFaults(w, s, reach), gap = ringGap(w, s);
    if (bad.length) off.push([seed, s.id, bad]);
    if (s.landmark === 'peaks') {
      if (gap > 3 + 1e-6 && cairnNearValid(w, reach)) off.push([seed, s.id, 'far although a spot by the ring is valid', gap]);
      if (gap > 40) off.push([seed, s.id, 'too far', gap]);
    } else {
      if (gap > 3 + 1e-6) off.push([seed, s.id, 'far', gap]);
      if (!(s.at < Math.PI / 2)) off.push([seed, s.id, 'on the path side', s.at]);
    }
  }
  return off;
}
test('on seeds 1–12 and 23 every landmark has its keepsake on valid reachable ground by it', () => {
  expect(sweepSeeds().keepsakes).toEqual([]);
}, SWEEP_SLOW);

// every island has the Catchers' reasons and the warm spring: the nine ids in order, every item on the ground valid and
// reachable from the spawn (the SWEEP seeds, from the shared world cache)
test('on seeds 1–12 and 23 every reason item and the warm spring exist, obey their rules and are reachable', () => {
  const off = [];
  for (const seed of SWEEP) {
    const w = worldAll(seed), ids = w.reasons.map((r) => r.id);
    if (ids.join() !== REASON_IDS.join()) { off.push([seed, 'ids', ids]); continue; }
    const reach = reachOf(w);
    for (const it of w.reasons) {
      if (it.kind === 'rings') { if (it.rings.length !== 3 || it.rings.some((r) => r.length < 7)) off.push([seed, it.id, it.rings.map((r) => r.length)]); continue; }
      if (it.attach) continue;
      const bad = reasonFaults(w, it, reach).concat(it.kind === 'spring' ? springFaults(w, it) : []);
      if (bad.length) off.push([seed, it.id, bad]);
    }
    const [n2, n1, n3] = w.reasons, d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    if (Math.abs(d(n1, n2) - 1.2) > 0.05 || Math.abs(d(n2, n3) - 1.2) > 0.05) off.push([seed, 'night-light row', d(n1, n2), d(n2, n3)]);
  }
  expect(off).toEqual([]);
}, SWEEP_SLOW);

// every island has its four thornvine rings, each obeying its rule, and Pip reaches the pouch once its ring is gone: the
// centre cell is reached on the generator's walk grid (the SWEEP seeds, from the shared world cache)
test('on seeds 1–12 and 23 all four thornvine rings exist, obey their rule and have a reachable centre', () => {
  const off = [];
  for (const seed of SWEEP) {
    const w = worldAll(seed), ids = w.thorns.map((t) => t.id);
    if (ids.join() !== THORN_IDS.join()) { off.push([seed, 'ids', ids]); continue; }
    const reach = w.postWalkWith(w.postSolids(['reasons'])), base = reachOf(w);
    for (const it of w.thorns) {
      const bad = thornFaults(w, it, reach);
      if (!w.isReached(base, it.x, it.z, false)) bad.push('centre unreachable');
      if (bad.length) off.push([seed, it.id, bad]);
    }
  }
  expect(off).toEqual([]);
}, SWEEP_SLOW);

// the code-built props within their ART BRIEF budgets and sizes: the reason props (atlas-home.md #placeReasons), the
// healed-state props (#healed-states) and the thornvine ring and pouch (#placeThorns), whose gems total 60 (S-078's ledger)
test('the reason, healed-state and thornvine props stay within their triangle budgets and sizes', () => {
  const tris = (...gs) => gs.reduce((n, g) => n + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);
  // the reason props
  const sc = scarfRockModel(), cr = snowCradleModel();
  const got = { nightlight: tris(nightLightModel(false).geo), nightlightLit: tris(nightLightModel(true).geo), spyglass: tris(spyglassModel().geo), scarf: tris(sc.rock.geo, sc.scarf.geo), cradle: tris(cr.nest.geo, cr.hollow) };
  const cap = { nightlight: 120, nightlightLit: 120, spyglass: 160, scarf: 220, cradle: 200 };
  for (const k in cap) expect({ k, n: got[k], ok: got[k] <= cap[k] }).toEqual({ k, n: got[k], ok: true });
  // heights: the night-light 0.42 m, the spyglass 0.7 m, the cradle 0.25 m
  const top = (g) => { g.computeBoundingBox(); return g.boundingBox.max.y; };
  expect(top(nightLightModel(false).geo)).toBeCloseTo(0.42, 2);
  expect(Math.abs(top(spyglassModel().geo) - 0.7)).toBeLessThan(0.03);
  expect(top(cr.nest.geo)).toBeCloseTo(0.25, 2);
  // the healed-state props: the glow-moss and the warm spring
  const moss = healMossModel(15), spring = healSpringModel();
  expect(tris(moss.built.geo)).toBeLessThanOrEqual(600);
  expect(tris(spring.geo)).toBeLessThanOrEqual(400);
  expect(moss.built.ol).toBeNull();   // no outline: one draw
  expect(moss.patches.length).toBe(MOSS.flare + MOSS.rim);
  expect(moss.patches.filter((p) => p.n[1] < -0.5).length).toBe(MOSS.rim);
  for (const p of moss.patches) { expect(p.s).toBeGreaterThanOrEqual(MOSS.size[0]); expect(p.s).toBeLessThanOrEqual(MOSS.size[1]); }
  expect(healMossModel(15)).toBe(moss);   // cached per height
  spring.geo.computeBoundingBox();
  const b = spring.geo.boundingBox;
  expect(b.max.y).toBeGreaterThanOrEqual(SPRING.y);   // the disc 0.2 m above the ground, the rim stones a little higher
  expect(b.max.y).toBeLessThanOrEqual(0.4);           // the heal_spring slot's height
  expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z)).toBeLessThan(2.1);   // rim stones at 1.4 m, crocuses just outside
  // the thornvine ring (≤ 700 tris inside r 1.9 × 1.1 m) and its pouch parts (≤ 300 tris)
  expect(THORNS.map((t) => t.gems).reduce((a, b) => a + b, 0)).toBe(60);   // economy: +60 gems of fixed sources (S-078's ledger)
  const ring = thornRingModel().geo, p = ring.attributes.position;
  let r = 0;
  for (let i = 0; i < p.count; i++) r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i)));
  ring.computeBoundingBox();
  expect(tris(ring)).toBeLessThanOrEqual(700);
  expect(r).toBeLessThanOrEqual(1.9);
  expect(ring.boundingBox.max.y).toBeCloseTo(1.1, 2);
  expect(thornRingModel()).toBe(thornRingModel());   // one shared geometry for every ring
  const stump = tris(propModel('stump').geo);
  for (const open of [false, true]) {
    const own = tris(gemPouchModel(open).geo) - stump;
    expect({ open, own, ok: own <= 300 }).toEqual({ open, own, ok: true });
  }
});

// S-017: the World reads its grid size from the instance (new World(seed, { size }), W.size / W.half / W.n), and every
// spatial hash key goes through util.js hashKey, so a realm of any size (48–640 m) builds, walks and hashes
describe('grid size from the instance (S-017)', () => {
  test('a 64 m flat world walks and hashes', () => {
    class FlatWorld extends World {
      generate() {
        this.H.fill(1.0);
        this.spawn = { x: 0, z: 0 };
        this.props = []; this.deco = []; this.colliders = []; this.interact = []; this.bridges = []; this.houses = [];
        this.buildColliderHash();
      }
    }
    const w = new FlatWorld(1, { size: 64 });
    w.generate();
    expect([w.size, w.half, w.n, w.H.length]).toEqual([64, 32, 65, 65 * 65]);
    const walk = w.buildWalk();
    expect(walk.length).toBe(64 * 64);
    expect(walk.every((v) => v === 1)).toBe(true);
    const reach = w.bfs(walk);
    expect(reach.reduce((s, v) => s + v, 0)).toBe(64 * 64);
    const c = w.addDynamicCollider({ x: -31, z: -31, r: 0.5, kind: 'rock' });
    expect(w.nearColliders(-31, -31, 1, [])).toContain(c);
  });

  test('hash keys do not alias', () => {
    const keys = new Set();
    let pairs = 0;
    for (let a = -1024; a <= 1023; a += 7) for (let b = -1024; b <= 1023; b += 7) { keys.add(hashKey(a, b)); pairs++; }
    expect(keys.size).toBe(pairs);
  });
});

// ---------------------------------------------------------------- the home portals (S-026, atlas-home.md #placePortals)
// placePortals is pass row 3: W.portalAnchors (nine portal records, content/portals.js HOME_PORTALS order) and their
// back spawns in W.spawns; W.portals is assembled from it, the root door's (S-056a), the jetty's (S-068b) and the Hollow doors' (S-073) at the end of generate(). It adds no prop, collider or
// interactable, so it is not in POST_PASSES (tests/fixtures/postpass-prints.json stays as it is)
const PORTAL_IDS = HOME_PORTALS.map((r) => r.id);
/** the reach grid placePortals proves its spots in: the walk grid with the reason and thornvine solids stamped in */
const portalReach = (w) => w.postWalkWith(w.postSolids(['reasons', 'thorns']));
/** where atlas-home's root-gate anchor is: the Meadow Windmill + 7 m on bearing 315° (0 = north = −Z, clockwise) */
const rootgateAnchor = (w) => { const m = w.landmarks.find((l) => l.id === 'meadow'), b = (315 * Math.PI) / 180; return { x: m.x + Math.sin(b) * 7, z: m.z - Math.cos(b) * 7 }; };
/** the problems with world w's portal records → [] when all nine are there, well formed, and each back spawn is
 *  walkable and reached (in W.reach and in the stamped reach) */
function portalFaults(w, reach) {
  const bad = [], ids = w.portals.map((p) => p.id);
  if (ids.join() !== [...PORTAL_IDS, ROOT_DOOR.id, JETTY_PORTAL.id, ...HOLLOW_DOORS.map((d) => d.portal)].join()) return [['ids', ids]];
  const all = [...w.portalAnchors, w.rootDoor.portal, w.jetty.portal, ...w.hollowDoors.map((d) => d.portal)];
  if (w.portals.some((p, i) => p !== all[i])) bad.push('W.portals is not portalAnchors, the root door, the jetty, then the Hollow doors');
  w.portalAnchors.forEach((p, i) => {
    const row = HOME_PORTALS[i], s = w.spawns && w.spawns[row.back];
    if (p.r !== 1.2 || p.how !== 'use' || p.verb !== row.verb || p.name !== row.name || p.needs !== row.needs || p.locked !== null || p.back !== row.back
      || JSON.stringify(p.to) !== JSON.stringify(row.to) || !Number.isFinite(p.facing) || !Number.isFinite(p.y)) bad.push([p.id, 'record', p]);
    if (!s) { bad.push([p.id, 'no back spawn ' + row.back]); return; }
    if (!w.walkable(s.x, s.z) || !w.isReached(w.reach, s.x, s.z, false) || !w.isReached(reach, s.x, s.z, false)) bad.push([p.id, 'back spawn not walkable / reached', s]);
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d < 1.49 || d > 3.01) bad.push([p.id, 'back spawn at ' + d.toFixed(2) + ' m']);
    if (s.facing !== p.facing) bad.push([p.id, 'back spawn facing']);
    // the lighthouse's door is a tall wall: 2.7 m out, so that a third-person camera has room behind Pip
    if (row.backD && Math.abs(d - row.backD) > 0.01) bad.push([p.id, 'back spawn not at ' + row.backD + ' m']);
  });
  // record 9, the root-gate: within near(anchor, 0, 5) (or its doubled ring), on the default rule, back spawn at 1.5 m
  const g = w.portals[8], a = rootgateAnchor(w), s9 = w.spawns[g.back];
  if (Math.hypot(g.x - a.x, g.z - a.z) > 14.01) bad.push(['home:windmill_gate', 'far from its anchor']);
  if (!w.postOk(g.x, g.z, reach)) bad.push(['home:windmill_gate', 'default rule']);
  if (s9 && Math.abs(Math.hypot(s9.x - g.x, s9.z - g.z) - 1.5) > 0.01) bad.push(['home:windmill_gate', 'back spawn not at 1.5 m']);
  return bad;
}

describe.each(PASS_SEEDS)('seed %p, the portals pass on and off', (seed) => {
  test('the portals pass changes nothing else in the world', () => {
    const w = world(seed), bare = generateWorld(seed, { portals: false });
    expect(bare.portalAnchors).toEqual([]);
    expect(bare.portals).toEqual([w.rootDoor.portal, w.jetty.portal, ...w.hollowDoors.map((d) => d.portal)]);   // the root door's own pass, the jetty's, the Hollow doors'
    expect(Object.keys(bare.spawns)).toEqual([ROOT_DOOR.back, ...HOLLOW_DOORS.map((d) => d.back), JETTY_PORTAL.back]);
    for (const k of POST_PASSES) expect({ k, list: bare[k] }).toEqual({ k, list: w[k] });
    expect(postpassPrint(bare)).toEqual(postpassPrint(w));
    sameIsland(w, bare);
  }, SLOW);
});

test('nine portal records in order on 7151, at their anchors, each back spawn walkable and reachable', () => {
  const w = world(CFG.seed), P = Object.fromEntries(w.portals.map((p) => [p.id, p]));
  expect(portalFaults(w, portalReach(w))).toEqual([]);
  const near = (p, x, z, tol = 0.01) => expect({ id: p.id, d: +Math.hypot(p.x - x, p.z - z).toFixed(3) < tol }).toEqual({ id: p.id, d: true });
  // the anchors on 7151 (the step's table): the well, the five house doors, the shop door
  near(P['home:well'], 9, -7.5);
  [[-14.08, -12.32], [13.26, -14.14], [-15.93, 11.51], [21.53, -5.38], [-22.47, -2.70]].forEach(([x, z], i) => near(P['home:cottage' + (i + 1)], x, z, 0.02));
  near(P['home:miso_back'], 14.05, 11.20, 0.02);
  // the lighthouse door through the landmark's transform (LIGHTHOUSE.door, as the Catchers' tally), facing its way
  const lm = w.landmarks.find((l) => l.id === 'shores'), k = lm.height / LIGHTHOUSE.H, d = LIGHTHOUSE.door.z * k;
  near(P['home:lighthouse'], lm.x + Math.sin(lm.rot) * d, lm.z + Math.cos(lm.rot) * d);
  expect(P['home:lighthouse'].facing).toBeCloseTo(lm.rot, 3);
  expect(w.portals.filter((p) => p.door === true).map((p) => p.id)).toEqual(['home:lighthouse', ROOT_DOOR.id]);   // doors with no line of their own
  // the root-gate within 5 m of its anchor, behind the mill: (−113.04, −11.51) on 7151
  const a = rootgateAnchor(w);
  expect([+a.x.toFixed(2), +a.z.toFixed(2)]).toEqual([-113.04, -11.51]);
  expect(Math.hypot(P['home:windmill_gate'].x - a.x, P['home:windmill_gate'].z - a.z)).toBeLessThanOrEqual(5);
  // every back spawn at exactly 1.5 m out on its portal's facing side (the root door's and the lighthouse's 2.7 m), facing out
  for (const p of w.portals.filter((q) => q.how === 'use')) {
    const s = w.spawns[p.back], d = ['home:rootdoor', 'home:lighthouse'].includes(p.id) ? 2.7 : 1.5;
    const off = Math.hypot(p.x + Math.sin(p.facing) * d - s.x, p.z + Math.cos(p.facing) * d - s.z);
    expect({ id: p.id, off: off < 0.01 }).toEqual({ id: p.id, off: true });
  }
  // the doors face out of their houses, the well toward the plaza
  w.houses.forEach((h, i) => expect(P['home:cottage' + (i + 1)].facing).toBeCloseTo(h.rot, 3));
  expect(P['home:miso_back'].facing).toBeCloseTo(w.shop.rot, 3);
  expect(P['home:well'].facing).toBeCloseTo(Math.atan2(-9, 7.5), 3);
  expect(Object.keys(w.genT)).toContain('portals');
}, SLOW);

test('on seeds 1–12 and 23 all nine portal records exist, record 9 obeys its rule, and every back spawn is walkable and reached', () => {
  const off = [];
  for (const seed of SWEEP) {
    const w = worldAll(seed), bad = portalFaults(w, portalReach(w));
    if (bad.length) off.push([seed, bad]);
  }
  expect(off).toEqual([]);
}, SWEEP_SLOW);

// ---------------------------------------------------------------- the root door (S-056a, atlas-home.md#pips-nook)
// placeRootDoor is pass row 4: W.rootDoor (one record, its hash in postpass-prints.json), its portal next in W.portals and
// the spawn nook_door before it, 2.7 m out: room for a third-person camera between it and Pip's back (1.5 m, on its apron, where that is no ground)
/** the problems with world w's root door → [] when it stands on the anchor and its apron obeys the pass's ok() */
function rootDoorFaults(w) {
  const D = w.rootDoor, s = w.spawns && w.spawns.nook_door, bad = [];
  if (!D || !s) return ['missing'];
  if (D.id !== 'rootDoor' || !(Math.abs(D.x) <= 0.6) || D.z !== -8 || D.rot !== Math.PI || D.x !== +D.x.toFixed(3) || Math.abs(D.y - w.hAt(D.x, D.z)) > 0.001) bad.push('anchor');
  if (s.x !== D.x || s.z !== -10.7 || s.facing !== Math.PI) bad.push('apron');
  if (!(w.hAt(D.x, -9.5) > 0.3) || !w.walkable(D.x, -9.5) || w.solidNear(D.x, -9.5, 1.0)) bad.push('step');
  if (!(w.hAt(s.x, s.z) > 0.3) || !w.walkable(s.x, s.z) || !(w.slopeAt(s.x, s.z) < 0.5)) bad.push('ground');
  if (w.solidNear(s.x, s.z, 1.0) || w.colliders.some((c) => shapeDist(c, s.x, s.z) < 1.0)) bad.push('collider');
  if (!w.isReached(portalReach(w), s.x, s.z, false)) bad.push('unreachable');
  if (w.portals[PORTAL_IDS.length] !== D.portal) bad.push('portal');
  return bad;
}
describe.each(PASS_SEEDS)('seed %p, the root door pass on and off', (seed) => {
  test('the root door pass changes nothing else in the world', () => {
    const w = world(seed), bare = generateWorld(seed, { placeRootDoor: false });
    expect(bare.rootDoor).toBeNull();
    expect(bare.portals).toEqual([...w.portalAnchors, w.jetty.portal, ...w.hollowDoors.map((d) => d.portal)]);
    expect(Object.keys(bare.spawns)).toEqual([...[...HOME_PORTALS, ...HOLLOW_DOORS].map((r) => r.back), JETTY_PORTAL.back]);
    for (const k of POST_PASSES) expect({ k, list: bare[k] }).toEqual({ k, list: w[k] });
    sameIsland(w, bare);
  }, SLOW);
});
test('the root door on 7151: at the Great Tree\'s north side, facing north, its portal record', () => {
  const w = world(CFG.seed), D = w.rootDoor;
  expect(rootDoorFaults(w)).toEqual([]);
  expect(D.x).toBe(-0.181);   // the stream's first draw, valid as drawn
  expect(D.portal).toEqual({ id: 'home:rootdoor', x: D.x, y: D.y, z: -8, r: 1.2, facing: Math.PI, to: { realm: 'nook', spawn: 'entry' }, how: 'use', verb: 'Enter',
    name: 'Pip\'s Nook', needs: 'flag:wennaAwake', locked: null, bundle: 'nook', back: 'nook_door', door: true });
  expect(Object.keys(w.genT)).toContain('rootDoor');
}, SLOW);
test('on seeds 1–12 and 23 the root door stands within 0.6 m of its anchor, its apron dry, clear and reached', () => {
  expect(SWEEP.map((seed) => [seed, rootDoorFaults(worldAll(seed))]).filter(([, bad]) => bad.length)).toEqual([]);
}, SWEEP_SLOW);

// ---------------------------------------------------------------- Hoot's vistas and his Board (S-076, atlas-home.md#vistas)
// placeVistas is pass row 8: W.vistas (in POST_PASSES) and W.hootsBoard (one record, its own hash in postpass-prints.json)
const VISTA_POSTS = ['home:v1', 'home:v2', 'home:v3'];
/** each post's point and ring, and what it looks at, worked out from the atlas's words rather than the pass's own table */
function vistaAnchors(w) {
  const b = w.bridges.find((q) => q.id === 'peaks'), [ex, ez] = b.ax > b.bx ? [b.ax, b.az] : [b.bx, b.bz], top = (id) => { const l = w.landmarks.find((q) => q.id === id); return [l.x, l.y + l.height, l.z]; };
  return { 'home:v1': { at: [ex + 3, ez], r: [0, 4], top: top('great_tree') }, 'home:v2': { at: [w.islets[0].x, w.islets[0].z], r: [0, 5], top: top('shores') },
    'home:v3': { at: [w.ponds[0].x, w.ponds[0].z + w.ponds[0].r], r: [6, 9], bridge: [(b.ax + b.bx) / 2, (b.az + b.bz) / 2] } };
}
/** does the ground (or a bridge) come between 1.5 m over (x, z) and the point t? */
function hidden(w, x, z, [tx, ty, tz]) {
  const y = w.hAt(x, z) + 1.5, n = Math.ceil(Math.hypot(tx - x, tz - z) * 2);
  for (let i = 1; i < n - 2; i++) { const k = i / n; if (w.ground(x + (tx - x) * k, z + (tz - z) * k) > y + (ty - y) * k + 0.05) return true; }
  return false;
}
const vistaReach = (w) => w.postWalkWith(w.postSolids(['reasons', 'thorns', 'courses']));
const D2R = Math.PI / 180, turnGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** the problems with world w's posts → [] when all three are there, by their points, on their rule, and what they look at is in view */
function vistaFaults(w, reach) {
  if (w.vistas.map((o) => o.id).join() !== VISTA_POSTS.join()) return [['ids', w.vistas.map((o) => o.id)]];
  const bad = [], A = vistaAnchors(w), others = [...w.shells, ...w.lanterns, ...w.secrets, ...w.reasons, ...w.thorns, ...w.courses, ...w.portalAnchors, w.rootDoor, ...w.jetty.items, ...w.spots, ...w.hollowDoors].filter((q) => q.x != null);
  for (const o of w.vistas) {
    const say = (m) => bad.push([o.id, m]), a = A[o.id], d = Math.hypot(o.x - a.at[0], o.z - a.at[1]), yaw = Math.atan2(o.to[0] - o.x, o.to[2] - o.z);
    if (d < a.r[0] - 0.01 || d > a.r[1] + 0.01) say(`${d.toFixed(1)} m from its point`);
    if (!w.postOk(o.x, o.z, reach)) say('default rule');
    if (others.some((q) => Math.hypot(q.x - o.x, q.z - o.z) < 2)) say('on an earlier pass\'s item');
    if (Math.abs(o.y - w.hAt(o.x, o.z)) > 0.001 || JSON.stringify(o.solid) !== '{"r":0.3,"h":1.3}') say('y or solid');
    if (hidden(w, o.x, o.z, o.to)) say('the ground hides the view');
    if (turnGap(o.look.yaw, yaw) > 0.001 || turnGap(o.rot, yaw + Math.PI) > 0.001) say('the card does not face the one who looks at the view');
    if (a.top) { if (Math.hypot(o.to[0] - a.top[0], o.to[1] - a.top[1], o.to[2] - a.top[2]) > 0.01) say('not its landmark\'s top'); }
    else {   // down the river: at the water, 25-45 m from the source, on the side of the pond where the bridge is
      const i = w.river.findIndex((p) => Math.hypot(p.x - o.to[0], p.z - o.to[2]) < 0.01), run = w.river.slice(0, i + 1).reduce((l, p, k, R) => (k ? l + Math.hypot(p.x - R[k - 1].x, p.z - R[k - 1].z) : 0), 0);
      if (i < 0 || run < 25 || run > 46.5) say('not down the river');
      if (turnGap(o.look.yaw, Math.atan2(a.bridge[0] - o.x, a.bridge[1] - o.z)) > 50 * D2R) say('not toward the bridge');
    }
  }
  return bad;
}
/** how far (m) the third person's camera (js/view/rig-tp.js) settles behind Pip, `side` m beside the middle of post o's card and a step back
 *  from it, the look on the view at the default pitch; tan: of half the vertical FOV, on a wide screen or an upright phone's */
const WIDE = [16 / 9, 0.5625], UPRIGHT = [390 / 844, Math.tan(50 * D2R)];
function boomAt(w, o, side, [aspect, tan]) {
  const s = Math.sin(o.look.yaw), c = Math.cos(o.look.yaw), x = o.x - s * 1.1 - c * side, z = o.z - c * 1.1 + s * side, p = -4 * D2R, rig = new RigTP();
  const feet = new THREE.Vector3(x, w.ground(x, z), z), back = new THREE.Vector3(-s * Math.cos(p), -Math.sin(p), -c * Math.cos(p)), right = new THREE.Vector3(-c, 0, s);
  rig.aspect = aspect; rig.narrow = WIDE[1] / tan; rig.snap(feet, 1);
  let cam;
  for (let i = 0; i < 90; i++) cam = rig.update(feet, back, right, 1 / 60, w, 1, tan);
  return Math.hypot(cam.x - x, cam.z - z);
}
/** the trees, bushes and boulders within 1.6 m of the line 3.7 m back from post o, where the camera and what it looks past are */
const atHisBack = (w, o) => w.props.filter((q) => {
  const s = Math.sin(o.look.yaw), c = Math.cos(o.look.yaw), u = -(q.x - o.x) * s - (q.z - o.z) * c;
  return q.solid && !q.removed && /^tree_|^bush$|^boulder$/.test(q.type) && u > 1 && u < 3.7 && Math.abs((q.x - o.x) * c - (q.z - o.z) * s) < 1.6;
}).map((q) => q.type);
/** the problems with Hoot's Board → [] */
function boardFaults(w, reach) {
  const b = w.hootsBoard, bad = [];
  if (!b) return ['missing'];
  const r = Math.hypot(b.x, b.z), box = { shape: 'obb', x: b.x, z: b.z, hx: 1.1, hz: 0.2, rot: b.rot }, at = (d, u) => [b.x + Math.sin(b.rot) * d + Math.cos(b.rot) * u, b.z + Math.cos(b.rot) * d - Math.sin(b.rot) * u];
  if (b.id !== 'home:hoots-board' || JSON.stringify(b.solid) !== '{"hx":1.1,"hz":0.2,"h":2.3}' || Math.abs(b.y - w.hAt(b.x, b.z)) > 0.001) bad.push('record');
  if (r < 13 || r > 17 || turnGap(Math.atan2(b.x, -b.z), 300 * D2R) > 12 * D2R) bad.push(`at ${r.toFixed(1)} m, not at the plaza's edge on bearing 300`);
  if (turnGap(b.rot, Math.atan2(-b.x, -b.z)) > 0.001) bad.push('does not face the plaza');
  if (!w.postOk(b.x, b.z, reach)) bad.push('default rule');
  for (const u of [-1.1, 1.1]) if (w.colliders.some((c) => shapeDist(c, ...at(0, u)) < 0.6)) bad.push('an end by a solid');
  for (const d of [1.2, 1.8]) for (const u of [-0.5, 0, 0.5]) if (!w.isReached(reach, ...at(d, u), false) || w.colliders.some((c) => shapeDist(c, ...at(d, u)) < 0.45)) bad.push('no room to read it');
  if ([...w.shells, ...w.lanterns, ...w.secrets, ...w.reasons, ...w.thorns, ...w.courses, ...w.portalAnchors, w.rootDoor, ...w.spots].some((q) => q.x != null && shapeDist(box, q.x, q.z) < 1.99)) bad.push('on an earlier pass\'s item');
  return bad;
}

test('Hoot\'s Board and three vista posts on 7151, and the pass off leaves neither', () => {
  const w = world(CFG.seed), reach = vistaReach(w);
  expect(vistaFaults(w, reach)).toEqual([]);
  expect(boardFaults(w, reach)).toEqual([]);
  expect(w.vistas.map((o) => Math.round(o.look.pitch / D2R))).toEqual([6, 8, -4]);
  // the first two look at things that stand up into the view, within the 15° the prompt allows about its pitch
  for (const o of w.vistas) { const up = Math.atan2(o.to[1] - o.y - 0.88, Math.hypot(o.to[0] - o.x, o.to[2] - o.z)); expect({ id: o.id, up: Math.abs(up - o.look.pitch) < 15 * D2R }).toEqual({ id: o.id, up: true }); }
  expect(Object.keys(w.genT)).toContain('vistas');
  const bare = generateWorld(CFG.seed, { vistas: false });
  expect([bare.vistas, bare.hootsBoard]).toEqual([[], null]);
}, SLOW);
test('on seeds 1–12 and 23 the Board and all three posts exist, obey their rules and have what they look at in view', () => {
  const off = [];
  for (const seed of SWEEP) {
    const w = worldAll(seed), reach = vistaReach(w), bad = [...vistaFaults(w, reach), ...boardFaults(w, reach)];
    // with the easels and the Board solid too: a place to sketch from on the sketcher's side of each, and one to read the Board from
    const after = w.postWalkWith(w.postSolids(['reasons', 'thorns', 'courses', 'vistas', 'hootsBoard'])), at = (o, d, a) => [o.x + Math.sin(o.rot + a) * d, o.z + Math.cos(o.rot + a) * d];
    for (const o of w.vistas) if (![-0.9, -0.5, 0, 0.5, 0.9].some((a) => w.isReached(after, ...at(o, 1.2, a), false) && !hidden(w, ...at(o, 1.2, a), o.to))) bad.push([o.id, 'nowhere to sketch from']);
    if (w.hootsBoard && !w.isReached(after, ...at(w.hootsBoard, 1.5, 0), false)) bad.push('the Board shuts itself in');
    if (bad.length) off.push([seed, bad]);
  }
  expect(off).toEqual([]);
}, SWEEP_SLOW);
test('in third person the camera has room behind who sketches: all of it at the bridge and the islet, most of it among the Woods\' bushes', () => {
  const at = (w, i, side, view) => boomAt(w, w.vistas[i], side, view), w = world(CFG.seed);
  for (const i of [0, 1]) {
    expect({ i, solid: atHisBack(w, w.vistas[i]) }).toEqual({ i, solid: [] });
    for (const side of [-0.5, 0, 0.5]) { expect({ i, side, wide: at(w, i, side, WIDE) > 2.5, upright: at(w, i, side, UPRIGHT) > 1.8 }).toEqual({ i, side, wide: true, upright: true }); }
  }
  expect([at(w, 2, 0, WIDE) > 2, at(w, 2, 0, UPRIGHT) > 1.5]).toEqual([true, true]);
  const off = [];   // (seed 23's pond has bushes all round: 1.8 m there)
  for (const seed of SWEEP) for (const i of [0, 1, 2]) { const q = worldAll(seed); if (at(q, i, 0, WIDE) < (i < 2 ? 2.5 : 1.7) || (i < 2 && atHisBack(q, q.vistas[i]).length)) off.push([seed, i, at(q, i, 0, WIDE), atHisBack(q, q.vistas[i])]); }
  expect(off).toEqual([]);
}, SWEEP_SLOW);
test('the Board and the posts as solids: Pip can stand and look from by every post, everything stays reachable, the market carts stay put', () => {
  const plan = (o) => { const w = generateRealm('home', { seed: CFG.seed, ...o }), before = w.bfs(w.buildWalk()), added = attachPost(w); return { w, before, added, village: villagePlan(w) }; };
  const a = plan(), w = a.w, own = a.added.filter((c) => c.kind === 'easel' || c.kind === 'noticeboard');
  expect(own.map((c) => c.post)).toEqual([...VISTA_POSTS, 'home:hoots-board']);
  const board = own[3];
  for (const [d, u, inside] of [[0, 1.05, true], [0, -1.05, true], [0.17, 0, true], [0.25, 0, false], [0, 1.15, false]]) {
    expect({ d, u, inside: w.colliderDist(board, w.hootsBoard.x + Math.sin(board.rot) * d + Math.cos(board.rot) * u, w.hootsBoard.z + Math.cos(board.rot) * d - Math.sin(board.rot) * u) < 0 }).toEqual({ d, u, inside });
  }
  expect(board.y1).toBeCloseTo(w.hootsBoard.y + 2.3, 5);
  const after = w.bfs(w.buildWalk());
  expect(w.reachTargets().filter((t) => w.isReached(a.before, t.x, t.z, t.adj) && !w.isReached(after, t.x, t.z, t.adj))).toEqual([]);
  for (const o of w.vistas) {   // on the sketcher's side of the easel, a step back from it: room for Pip, on ground he gets to (the walk grid's 1 m cell there may be the easel's own)
    const at = (d) => [o.x + Math.sin(o.rot) * d, o.z + Math.cos(o.rot) * d], [x, z] = at(1.1), room = Math.min(...w.colliders.map((c) => shapeDist(c, x, z)));
    expect({ id: o.id, stand: w.walkable(x, z) && room > 0.45 && [1.1, 1.4].some((d) => w.isReached(after, ...at(d), false)), view: hidden(w, x, z, o.to) }).toEqual({ id: o.id, stand: true, view: false });
  }
  // the village as it was, but for the one flower box whose place the Board takes
  const b = plan({ vistas: false }), row = (p) => [p.kind, +p.x.toFixed(3), +p.z.toFixed(3)].join(' '), now = a.village.props.map(row);
  expect(b.village.props.map(row).filter((p) => !now.includes(p))).toEqual(['box -11.6 -7.7']);
  expect(now.length).toBe(b.village.props.length - 1);
  expect(a.village.stalls.map(row)).toEqual(b.village.stalls.map(row));
}, SLOW);

// ---------------------------------------------------------------- the Hollow doors (S-073, atlas-home.md#hollows)
// placeHollowDoors is pass row 7: W.hollowDoors (two records, their hash in postpass-prints.json; on and off with the other
// passes above), their portals last in W.portals and the spawns hollow_1, hollow_2 on the rings' floors, 1.5 m before the panels
/** the clearing whose ring's stump door d is in, and its trail */
const ringOf = (w, d) => { const G = w.woodsGaps, i = G.clearings.findIndex((c) => Math.abs(Math.hypot(c.ring.x - d.x, c.ring.z - d.z) - PANEL_D) < 0.01); return i < 0 ? null : { i, ...G.clearings[i].ring, trail: G.trails[i] }; };
/** the problems with world w's Hollow doors → [] when both stand in a ring's stump of their own, facing its trail, and Pip can walk to them */
function hollowDoorFaults(w) {
  const bad = [], reach = portalReach(w), rings = [];
  if (w.hollowDoors.map((d) => d.id).join() !== HOLLOW_DOORS.map((d) => d.id).join()) return [['ids', w.hollowDoors.map((d) => d.id)]];
  w.hollowDoors.forEach((d, n) => {
    const row = HOLLOW_DOORS[n], p = d.portal, s = w.spawns[row.back], r = ringOf(w, d);
    if (!r) { bad.push([d.id, 'in no ring']); return; }
    rings.push(r.i);
    if (Math.abs(d.x - r.x - Math.sin(d.rot) * PANEL_D) > 0.002 || Math.abs(d.z - r.z - Math.cos(d.rot) * PANEL_D) > 0.002) bad.push([d.id, 'does not face out of its stump']);
    if (d.x !== +d.x.toFixed(3) || Math.abs(d.y - w.hAt(d.x, d.z)) > 0.001 || w.regionAt(d.x, d.z) !== REGION.WOODS) bad.push([d.id, 'record']);
    // the trail as it leaves the ring's floor: the panel is in one of the two quarters beside it, and looks out between two mushrooms
    const q = r.trail.find((t) => Math.hypot(t.x - r.x, t.z - r.z) >= 5) || r.trail.at(-1), off = Math.abs(((d.rot - Math.atan2(q.x - r.x, q.z - r.z)) * 180 / Math.PI + 540) % 360 - 180);
    if (off < 10 || off > 80) bad.push([d.id, `${off.toFixed(1)}° off the trail`]);
    for (const c of w.deco) {
      const k = (c.x - d.x) * Math.sin(d.rot) + (c.z - d.z) * Math.cos(d.rot), side = Math.abs((c.x - d.x) * Math.cos(d.rot) - (c.z - d.z) * Math.sin(d.rot));
      if (c.type === 'glowshroom' && Math.hypot(c.x - r.x, c.z - r.z) <= 2.2 && k > 0 && side < 0.32) bad.push([d.id, `a mushroom ${side.toFixed(2)} m off its middle`]);
    }
    if (JSON.stringify([p.id, p.to, p.needs, p.verb, p.name, p.back, p.how, p.x, p.y, p.z, p.facing]) !== JSON.stringify([row.portal, row.to, row.needs, 'Enter', 'Fairy ring', row.back, 'use', d.x, d.y, d.z, d.rot])) bad.push([d.id, 'portal', p]);
    if (Math.abs(Math.hypot(s.x - d.x, s.z - d.z) - 1.5) > 0.01 || s.facing !== d.rot) bad.push([d.id, 'back spawn', s]);
    for (const k of [0.8, 1.5]) {   // where Pip stands before it, and the way there
      const x = d.x + Math.sin(d.rot) * k, z = d.z + Math.cos(d.rot) * k;
      if (!(w.hAt(x, z) > 0.3) || !w.walkable(x, z) || !(w.slopeAt(x, z) < 0.55) || !w.isReached(w.reach, x, z, false) || !w.isReached(reach, x, z, false)) bad.push([d.id, `ground at ${k} m`]);
      if (w.colliders.some((c) => c.kind !== 'stump' && shapeDist(c, x, z) < 0.79)) bad.push([d.id, `a collider at ${k} m`]);
      for (const list of ['shells', 'lanterns', 'secrets', 'reasons', 'thorns']) for (const e of w[list]) if (e.x != null && Math.hypot(e.x - x, e.z - z) < 1.49) bad.push([d.id, list]);
    }
  });
  if (new Set(rings).size !== rings.length) bad.push('two doors in one ring');
  return bad;
}
test('the Hollow doors on 7151: in the stumps of the rings the atlas names, the third ring plain', () => {
  const w = world(CFG.seed);
  expect(hollowDoorFaults(w)).toEqual([]);
  expect(w.woodsGaps.clearings).toHaveLength(3);
  const at = w.hollowDoors.map((d) => w.woodsGaps.clearings[ringOf(w, d).i]);
  [[-16.9, -86.7], [23.6, -106.9]].forEach(([x, z], i) => expect(Math.hypot(at[i].x - x, at[i].z - z)).toBeLessThan(0.05));
  const plain = w.woodsGaps.clearings.find((c) => !at.includes(c));
  expect(Math.hypot(plain.x + 36.1, plain.z + 44.8)).toBeLessThan(0.05);
  expect(w.portals.slice(-2)).toEqual(w.hollowDoors.map((d) => d.portal));
  expect(Object.keys(w.genT)).toContain('hollowDoors');
}, SLOW);
test('on seeds 1–12 and 23 both Hollow doors face their ring\'s trail, clear, dry and reached', () => {
  expect(SWEEP.map((seed) => [seed, hollowDoorFaults(worldAll(seed))]).filter(([, bad]) => bad.length)).toEqual([]);
}, SWEEP_SLOW);
test('the pass\'s draw picks the quarter: on seeds 1–12 and 23 each door takes either side of its trail', () => {
  const seen = [new Set(), new Set()];
  for (const seed of SWEEP) worldAll(seed).hollowDoors.forEach((d, i) => { const w = worldAll(seed), r = ringOf(w, d), q = r.trail.find((t) => Math.hypot(t.x - r.x, t.z - r.z) >= 5) || r.trail.at(-1); seen[i].add(Math.sign(Math.sin(d.rot - Math.atan2(q.x - r.x, q.z - r.z)))); });
  expect(seen.map((s) => s.size)).toEqual([2, 2]);
}, SWEEP_SLOW);

// ---------------------------------------------------------------- the newcomers' spots (S-068a, atlas-home.md#spots)
// placeSpots is pass row 6: W.spots, append-only (its hash in postpass-prints.json; on and off with the other POST_PASSES above)
const SPOT_IDS = ['home:spot-nell-door', 'home:spot-nell-jetty'];
/** the problems with world w's spots → [] when the ids are in order, each of the village obeys the plaza-spot rule, near its anchor, facing the plaza, and Nell's on the jetty is beside
 *  its west rope 3 m short of the T-head, leaving Pip room to pass (S-068b) */
function spotFaults(w) {
  const bad = [], reach = w.postWalkWith(w.postSolids(['reasons', 'thorns', 'courses'])), base = reachOf(w);
  if (w.spots.map((s) => s.id).join() !== SPOT_IDS.join()) return [['ids', w.spots.map((s) => s.id)]];
  const j = w.spots[1], J = w.jetty;
  if (Math.abs(j.z - J.z - 19) > 0.002 || Math.abs(j.x - J.x + 0.62) > 0.002 || j.y !== 1.3 || Math.abs(j.rot - Math.PI) > 1e-3) bad.push([j.id, 'place', j]);
  for (const s of w.spots.slice(0, 1)) {
    const d = (p) => Math.hypot(p.x - s.x, p.z - s.z), no = (what) => bad.push([s.id, what]);
    if (!w.postOk(s.x, s.z, reach)) no('default rule');
    if (Math.abs(s.z - 9) < 1.2 && Math.abs(s.x) < 14) no('on the test line');
    if (Object.values(w.npcSpots).concat(w.spots.filter((q) => q !== s)).some((q) => d(q) < 3)) no('another spot');
    if (w.shells.concat(w.lanterns, w.secrets, w.reasons.filter((q) => q.x != null), w.thorns, w.courses).some((q) => d(q) < 2)) no('earlier pass item');
    if (Object.values(w.spawns).some((q) => d(q) < 0.95)) no('where a door lets Pip out');
    if (!w.isReached(base, s.x, s.z, false)) no('unreachable');
    if (Math.abs(s.y - w.hAt(s.x, s.z)) > 0.002) no('height');
    if (Math.abs(Math.sin(s.rot) * s.z - Math.cos(s.rot) * s.x) > 0.01 || Math.sin(s.rot) * s.x + Math.cos(s.rot) * s.z > 0) no('not facing the plaza');
  }
  const h = w.houses[1], door = w.interact.filter((it) => it.kind === 'door')[1], n = w.spots[0];
  const gap = Math.hypot(n.x - (door.x + Math.sin(h.rot) * 2), n.z - (door.z + Math.cos(h.rot) * 2));
  if (gap > 3 + 1e-3) bad.push([n.id, 'far from her door', gap]);
  if ((n.x - door.x) * Math.sin(h.rot) + (n.z - door.z) * Math.cos(h.rot) <= 0) bad.push([n.id, 'behind her door']);
  return bad;
}
test('on seeds 1–12, 23 and 7151 Nell has her spot by the second cottage\'s door: clear, reached, facing the plaza', () => {
  expect([...SWEEP, CFG.seed].map((seed) => [seed, spotFaults(worldAll(seed))]).filter(([, bad]) => bad.length)).toEqual([]);
}, SWEEP_SLOW);
test('the village furniture, the bell and the garden walks leave Nell room on 7151', () => {
  const w = generateRealm('home', { seed: CFG.seed });
  attachPost(w);
  const s = w.spots[0], plan = villagePlan(w), bell = installBell(w);
  for (const q of [...plan.props, bell]) expect({ q: q.kind, near: Math.hypot(q.x - s.x, q.z - s.z) < 1.5 }).toEqual({ q: q.kind, near: false });
  // down the middle of every garden walk Pip passes her without being pushed off it
  const berth = personOf('nell').berth + CFG.playerR;
  expect(plan.steps.length).toBeGreaterThan(20);
  expect(plan.steps.filter((q) => Math.hypot(q.x - s.x, q.z - s.z) < berth)).toEqual([]);
  expect(plan.paved(s.x, s.z)).toBe(false);
  expect(w.colliders.some((c) => c.active !== false && shapeDist(c, s.x, s.z) < 1)).toBe(false);
}, SLOW);

// ---------------------------------------------------------------- Nell's Jetty (S-068b, atlas-home.md#placeJetty)
// placeJetty is pass row 5: W.jetty (one record, its hash in postpass-prints.json), its portal after the root door's in W.portals and the spawn jetty_end on its T-head. Its decks and solids stay off the world's
// lists until attachPost, and off W.bridges until their condition holds (world-post.js syncPost)
const JETTY_IDS = ['ramp', 'deck', 'head', ...Array.from({ length: 19 }, (_, i) => 'pile-' + (i + 1)), 'note', 'mooring', 'bollard-1', 'bollard-2', 'crate'].map((k) => 'home:jetty-' + k);
/** the problems with world w's jetty → [] when its parts are there in order and its root obeys the pass's rule */
function jettyFaults(w) {
  const J = w.jetty, bad = [], reach = w.postWalkWith(w.postSolids(['reasons', 'thorns', 'courses'])), L = w.landmarks.find((l) => l.id === 'shores');
  if (!J) return ['missing'];
  if (J.items.map((i) => i.id).join() !== JETTY_IDS.join()) bad.push(['ids', J.items.map((i) => i.id)]);
  const run = (q) => Math.hypot(q.x - J.x, q.z - Math.min(Math.max(q.z, J.z), J.z + 26));
  if (Math.hypot(J.x - JETTY.at[0], J.z - JETTY.at[1]) > 16.01) bad.push('far from its anchor');
  if (!w.postOk(J.x, J.z, reach)) bad.push('default rule');
  for (const [what, list, m] of [['chest', w.chests, 2.5], ['interactable', w.interact, 2.5], ['villager', Object.values(w.npcSpots), 2.5], ['lighthouse', [L], 6 + L.prop.r],
    ['earlier pass', [w.shells, w.lanterns, w.secrets, w.reasons.filter((q) => q.x != null), w.thorns, w.courses].flat(), 2.5]]) if (list.some((q) => run(q) < m)) bad.push(what);
  for (let k = 0; k <= 26; k++) {
    if (w.bridgeAt(J.x, J.z + k) !== null || w.inArena(J.x, J.z + k, 5)) bad.push(['bridge or arena', k]);
    if (w.colliders.some((c) => shapeDist(c, J.x, J.z + k) < 2)) bad.push(['collider', k]);
    if (w.hAt(J.x, J.z + k) > 1.2) bad.push(['sand over the deck', k]);
    if (k >= 20 && w.hAt(J.x, J.z + k) > -1.2) bad.push(['shallow', k, w.hAt(J.x, J.z + k)]);
  }
  for (const [k, s] of Object.entries(J.stage)) if (k !== 'pinch' && k !== 'cam' && !(w.walkable(s.x, s.z) && w.hAt(s.x, s.z) > 0.3 && w.isReached(reach, s.x, s.z, false))) bad.push(['stage', k]);
  const old = J.items.filter((i) => i.old);
  if (old.map((i) => [+(i.x - J.x).toFixed(2), +(i.z - J.z).toFixed(2)].join()).join(' ') !== '1.3,3 1.3,6 1.3,9') bad.push(['the old posts', old]);
  return bad;
}
/** a world of its own with the jetty's parts switched for these flags */
const withFlags = (w, flags) => { syncPost(w, (when) => holds({ flags }, when)); return w; };
describe.each(PASS_SEEDS)('seed %p, the jetty pass on and off', (seed) => {
  test('the jetty pass changes nothing else in the world', () => {
    const w = world(seed), bare = generateWorld(seed, { jetty: false });
    expect(bare.jetty).toBeNull();
    expect(bare.portals).toEqual([...w.portalAnchors, w.rootDoor.portal, ...w.hollowDoors.map((d) => d.portal)]);
    expect(Object.keys(bare.spawns)).toEqual([...HOME_PORTALS, ROOT_DOOR, ...HOLLOW_DOORS].map((r) => r.back));
    for (const k of POST_PASSES) if (k !== 'spots' && k !== 'waystones') expect({ k, list: bare[k] }).toEqual({ k, list: w[k] });
    expect(bare.spots).toEqual(w.spots.slice(0, 1));   // (her place on it is the jetty's)
    expect(bare.waystones.slice(0, 3)).toEqual(w.waystones.slice(0, 3));   // (the Shores Bench stands by its root, and the Meadow's takes the numbers after)
    expect(bare.waystones.map((b) => b.id)).toEqual(['b1', 'b2', 'b3', 'b4', 'b5']);
    expect(bare.beacons).toEqual([]);
    sameIsland(w, bare);
  }, SLOW);
});
test('the jetty on 7151: within 1 m of (-14, 126), its last 6 m over deep water, bow and post where the atlas has them', () => {
  const w = world(CFG.seed), J = w.jetty, at = (o) => [+(o.x - J.x).toFixed(3), +(o.z - J.z).toFixed(3)];
  expect(jettyFaults(w)).toEqual([]);
  expect([J.x, J.z]).toEqual([-13.215, 125.876]);   // the stream's first draw, valid as drawn
  const decks = Object.fromEntries(J.items.filter((i) => i.deck).map((i) => [i.id.slice(11), i.deck]));
  expect(decks.deck).toEqual({ ax: J.x, az: J.z, bx: J.x, bz: +(J.z + 22).toFixed(3), w: 2.4, h0: 1.3, h1: 1.3, rails: true });
  expect(decks.head).toMatchObject({ az: decks.deck.bz, bz: +(J.z + 26).toFixed(3), w: 4, h0: 1.3, h1: 1.3 });
  expect(decks.ramp).toMatchObject({ bz: J.z, h1: 1.3 });
  expect(decks.ramp.h0 - w.hAt(J.x, J.z - 3)).toBeCloseTo(0.05, 3);
  expect([at(J.items.find((i) => i.kind === 'note')), at(J.items.find((i) => i.kind === 'mooring')), at(J.head), ...J.boat.map(at)]).toEqual([[0, -0.6], [2, 26], [0, 24], [3, 7], [3.4, 24]]);
  expect(J.boat.map((b) => [b.rot, !!b.solid])).toEqual([[0, true], [0, false]]);
  expect(J.portal).toMatchObject({ id: 'home:jetty', how: 'sail', verb: 'Sail', name: 'the Dandelion', needs: 'flag:jettyOpen', to: null, back: 'jetty_end', x: +(J.x + 2).toFixed(3), y: 1.3 });
  expect(w.spawns.jetty_end).toEqual({ x: J.x, z: J.head.z, facing: Math.PI });
  // Captain Pinch, on the railing of his lighthouse's gallery, on the jetty's side
  const L = w.landmarks.find((l) => l.id === 'shores'), P = J.stage.pinch;
  expect(P.y - L.y).toBeCloseTo(((LIGHTHOUSE.deck + 0.53) / LIGHTHOUSE.H) * L.height, 2);
  expect(Math.hypot(P.x - L.x, P.z - L.z)).toBeCloseTo((1.45 / LIGHTHOUSE.H) * L.height, 2);
  expect(Math.hypot(P.x - J.x, P.z - J.z)).toBeLessThan(Math.hypot(L.x - J.x, L.z - J.z) - 1.5);
  expect(Object.keys(w.genT)).toContain('jetty');
}, SLOW);
test('the jetty\'s lamp (S-082a) stands beside the ramp\'s foot: dry, off the planks, the posts, the bench and the speech\'s marks, solid only as a beacon is', () => {
  for (const seed of [...SWEEP, CFG.seed]) {
    const w = worldAll(seed), J = w.jetty, [L, ...more] = w.beacons, at = (q) => Math.hypot(q.x - L.x, q.z - L.z);
    expect({ seed, more, id: L.id, kind: L.kind, lit: L.lit, needs: L.needs, solid: L.solid }).toEqual({ seed, more: [], id: 'home:jetty-lamp', kind: 'lamp', lit: 'night', needs: 'flag:jettyOpen', solid: { r: 0.14, h: 3.2 } });
    expect([seed, +Math.abs(L.x - J.x).toFixed(3), +(L.z - J.z).toFixed(3)]).toEqual([seed, 1.7, -0.4]);
    expect([seed, w.walkable(L.x, L.z) && w.hAt(L.x, L.z) > 0.3, L.y - w.hAt(L.x, L.z) < 0.002]).toEqual([seed, true, true]);
    expect([seed, Math.min(...J.items.filter((i) => i.solid).map(at)) > 0.5, Math.min(...Object.values(J.stage).map(at)) > 1, Math.min(...w.waystones.map((b) => shapeDist(boxOf(b), L.x, L.z))) > 1]).toEqual([seed, true, true, true]);
  }
  const w = generateRealm('home', { seed: CFG.seed }), c = attachPost(w).filter((q) => q.kind === 'beacon');
  expect(c.map((q) => [q.post, +(q.y1 - w.beacons[0].y).toFixed(1)])).toEqual([['home:jetty-lamp', 3.2]]);
}, SWEEP_SLOW);
test('on seeds 1–12, 23 and 7151 the jetty obeys its rule', () => {
  expect([...SWEEP, CFG.seed].map((seed) => [seed, jettyFaults(worldAll(seed))]).filter(([, bad]) => bad.length)).toEqual([]);
}, SWEEP_SLOW);
test('its decks and solids come and go: nothing before I.6, three posts, the note and her boat from it on, the whole jetty from the speech on, walkable from the sand to the T-head', () => {
  for (const seed of [CFG.seed, 1, 6, 10]) {
    const w = generateRealm('home', { seed }), ground = w.colliders.length, J = w.jetty, B = w.bridges.length;
    const added = attachPost(w).filter((c) => c.kind === 'jetty' || c.kind === 'rail'), on = () => w.colliders.filter((c) => added.includes(c) && c.active).map((c) => c.post || 'rail');
    expect(w.colliders.length).toBeGreaterThan(ground);
    const sea = { x: J.head.x, z: J.head.z };
    expect({ seed, on: on(), decks: w.bridges.length - B, sea: w.walkable(sea.x, sea.z) }).toEqual({ seed, on: [], decks: 0, sea: false });   // as attachPost leaves it
    const reachable = (x, z) => { const keep = [w.walk, w.reach], r = w.isReached(w.bfs(w.buildWalk()), x, z, false); w.walk = keep[0]; w.reach = keep[1]; return r; };
    withFlags(w, { wennaAwake: true });
    const old = J.items.filter((i) => i.old && i.solid).map((i) => i.id);
    expect({ seed, on: on().sort(), decks: w.bridges.length - B }).toEqual({ seed, on: [...old, 'home:jetty-note', undefined].map((x) => x || 'rail').sort(), decks: 0 });   // (her boat has no id: listed as 'rail')
    expect(reachable(J.x, J.z - 1.6)).toBe(true);                       // up to the note
    withFlags(w, { wennaAwake: true, jettyOpen: true });
    expect(w.bridges.slice(B).map((b) => b.id)).toEqual(['home:jetty-ramp', 'home:jetty-deck', 'home:jetty-head']);
    expect(on()).not.toContain('home:jetty-note');
    for (let k = -2.9; k <= 25.9; k += 0.1) expect({ seed, k, y: w.walkable(J.x, J.z + k) && (k > 0.01 ? w.ground(J.x, J.z + k) === J.head.y : w.ground(J.x, J.z + k) >= w.hAt(J.x, J.z + k)) }).toEqual({ seed, k, y: true });   // level from the root on, never under the sand on the ramp
    const e = w.spawns.jetty_end, M = J.portal;
    expect({ seed, end: reachable(e.x, e.z), post: reachable(M.x - 1.1, M.z - 0.9), y: w.ground(e.x, e.z) }).toEqual({ seed, end: true, post: true, y: 1.3 });
    // there is room for Pip beside Nell, and at every step from the sand up
    const pip = CFG.playerR, nell = w.spots[1], pass = nell.x + 0.55 + pip + 0.02;
    expect(w.colliders.some((c) => c.active && added.includes(c) && shapeDist(c, pass, nell.z) < pip)).toBe(false);
    for (let k = -3.1; k < 26; k += 0.05) expect(w.ground(J.x, J.z + k + 0.05) - w.ground(J.x, J.z + k)).toBeLessThan(0.2);
    withFlags(w, {});
    expect({ seed, on: on(), decks: w.bridges.length - B }).toEqual({ seed, on: [], decks: 0 });
    expect(syncPost(w, () => false)).toBe(false);
  }
}, SWEEP_SLOW);

// ---------------------------------------------------------------- the Lamplighter benches (S-082a, atlas-home.md#benches)
/** each bench's point and ring (HOME_BENCHES), worked out here from the atlas's words rather than the pass's own table */
function benchAnchors(w) {
  const b = w.bridges.find((q) => q.id === 'peaks'), h = w.npcSpots.hoot, m = w.landmarks.find((l) => l.id === 'meadow'), a = (150 * Math.PI) / 180, d = m.prop.r + 5;
  const east = Math.max(b.ax, b.bx), ez = b.ax > b.bx ? b.az : b.bz;
  return { b1: [-6.5, 9.5, 0, 3], b2: [h.x + 4, h.z, 2, 6], b3: [east + 6, ez, 2, 8], b4: [w.jetty.x, w.jetty.z - 3, 0, 4], b5: [m.x + Math.sin(a) * d, m.z - Math.cos(a) * d, 0, 5] };
}
/** what a bench must look at → [x, z] */
function benchView(w, b) {
  const near = (pts) => pts.reduce((q, p) => (Math.hypot(p.x - b.x, p.z - b.z) < Math.hypot(q.x - b.x, q.z - b.z) ? p : q));
  const lm = (id) => w.landmarks.find((l) => l.id === id);
  return { b1: () => lm('great_tree'), b2: () => near(w.paths.woods), b3: () => near(w.river), b4: () => ({ x: w.jetty.x, z: w.jetty.z + 12 }), b5: () => lm('meadow') }[b.id]();
}
const boxOf = (b) => ({ shape: 'obb', x: b.x, z: b.z, hx: 0.9, hz: 0.275, rot: b.facing });
const spotAt = (b, d, u = 0) => [b.x + Math.sin(b.facing) * d + Math.cos(b.facing) * u, b.z + Math.cos(b.facing) * d - Math.sin(b.facing) * u];
/** the problems with world w's benches → [] */
function benchFaults(w, reach) {
  const bad = [], A = benchAnchors(w), L = w.waystones;
  if (L.map((b) => b.id).join() !== 'b1,b2,b3,b4,b5') return [['ids', L.map((b) => b.id)]];
  const others = [...w.shells, ...w.lanterns, ...w.secrets, ...w.reasons, ...w.thorns, ...w.courses, ...w.vistas, w.hootsBoard, ...w.portalAnchors, w.rootDoor, ...w.hollowDoors, ...w.spots, ...w.jetty.items, ...Object.values(w.jetty.stage), ...w.beacons].filter((q) => q.x != null);
  for (const [i, b] of L.entries()) {
    const say = (m) => bad.push([b.id, m]), R = HOME_BENCHES[i], [ax, az, r0, r1] = A[b.id], d = Math.hypot(b.x - ax, b.z - az), v = benchView(w, b), box = boxOf(b);
    if (b.name !== R.name || b.region !== R.region || w.regionAt(b.x, b.z) !== REGION[R.region.toUpperCase()]) say('record');
    if (d < r0 - 0.01 || d > r1 * 2 + 4.01) say(`${d.toFixed(1)} m from its point`);
    if (Math.abs(b.y - w.hAt(b.x, b.z)) > 0.001 || JSON.stringify(b.solid) !== '{"hx":0.9,"hz":0.275,"h":1.35}') say('y or solid');
    if (!w.postOk(b.x, b.z, reach)) say('default rule');
    if (Math.abs(Math.sin((b.facing - Math.atan2(v.x - b.x, v.z - b.z)) / 2)) > 0.001) say('does not face its view');
    if (others.some((q) => Math.hypot(q.x - b.x, q.z - b.z) < 2)) say('on an earlier pass\'s item');
    // the ground under it is level, its ends have room, and the way out in front of it is open
    const h = [[0.275, 0.9], [0.275, -0.9], [-0.275, 0.9], [-0.275, -0.9]].map(([f, u]) => w.hAt(...spotAt(b, f, u)));
    if (Math.max(...h) - Math.min(...h) > BENCH_LEVEL) say('tilted');
    if (w.collidersNear(b.x, b.z, 3, () => true).some((c) => shapeDist(c, ...spotAt(b, 0, 0.9)) < 1 || shapeDist(c, ...spotAt(b, 0, -0.9)) < 1)) say('an end by a solid');
    for (const f of [1.2, 1.9, 2.6]) {
      const [x, z] = spotAt(b, f);
      if (!w.walkable(x, z) || w.hAt(x, z) < 0.3 || !w.isReached(reach, x, z, false) || w.colliders.some((c) => shapeDist(c, x, z) < 0.6)) say(`shut in ${f} m ahead`);
    }
    // the wide views (the river, the sea, the windmill): 15 m of the line of sight, or as far as what it looks at, with nothing tall in
    // its middle and no trunk so near that its crown hangs over it
    if (['b3', 'b4', 'b5'].includes(b.id)) for (let f = 0.5; f <= Math.min(15, Math.hypot(v.x - b.x, v.z - b.z) - (b.id === 'b5' ? v.prop.r + 0.5 : 0)); f += 0.25) {
      const [x, z] = spotAt(b, f), c = w.collidersNear(x, z, 1.5, (q) => q.y1 > b.y + 1.01 && shapeDist(q, x, z) < (q.kind.startsWith('tree_') ? 1.4 : 0.45))[0];
      if (c) { say(`a ${c.kind} in its view, ${f} m ahead`); break; }
      if (w.vistas.some((o) => Math.hypot(o.x - x, o.z - z) < 0.75)) { say(`an easel in its view, ${f} m ahead`); break; }
    }
    // nor does it stand in a vista's view (S-076), or in the way of the sketcher and the camera behind him
    for (const o of w.vistas) for (let f = -3.6; f <= 16; f += 0.2) if (shapeDist(box, o.x + Math.sin(o.look.yaw) * f, o.z + Math.cos(o.look.yaw) * f) < (f < 0 ? 1.7 : 0.7)) { say(`in the view of ${o.id}, ${f.toFixed(1)} m ahead`); break; }
    // the way up on to the jetty is free (S-068b)
    for (let k = 0; k <= 3; k += 0.1) if (shapeDist(box, w.jetty.x, w.jetty.z - k) < 2.15) { say('by the jetty\'s ramp'); break; }
    if (b.id === 'b1') for (let x = -13.8; x <= 13.8; x += 0.1) if (shapeDist(box, x, 9) < 1.19 || b.z > 9) { say('by the z = 9 test line, or not on Shellby\'s side of it'); break; }
    for (const c of w.courses) if ((c.line || []).some(([x, z]) => shapeDist(box, x, z) < 2.9)) say('on the sled run');
  }
  return bad;
}
/** the reach grid with every solid of the passes stamped in, the benches' own too */
const benchReach = (w, own = false) => w.postWalkWith(w.postSolids(['reasons', 'thorns', 'courses', 'vistas', 'hootsBoard', 'beacons', ...(own ? ['waystones'] : [])]).concat(w.jetty.items.flatMap(solidShapesOf)));

test('five benches on 7151, each by its point, in its region, facing its view, the first ring kept', () => {
  const w = world(CFG.seed), A = benchAnchors(w);
  expect(benchFaults(w, benchReach(w))).toEqual([]);
  expect(w.waystones.map((b) => b.name)).toEqual(['Shellby\'s Bench', 'Woods Bench', 'Peaks Bench', 'Shores Bench', 'Meadow Bench']);
  for (const b of w.waystones) expect({ id: b.id, near: Math.hypot(b.x - A[b.id][0], b.z - A[b.id][1]) <= A[b.id][3] }).toEqual({ id: b.id, near: true });
  expect(Object.keys(w.genT)).toContain('waystones');
}, SLOW);
test('on seeds 1–12 and 23 all five benches obey their rules, and Pip can stand up from every one', () => {
  const off = [];
  for (const seed of SWEEP) {
    const w = worldAll(seed), bad = benchFaults(w, benchReach(w)), after = benchReach(w, true);
    for (const b of w.waystones) if (!w.isReached(after, ...spotAt(b, 1.2), false)) bad.push([b.id, 'shut in by the benches themselves']);
    if (bad.length) off.push([seed, bad]);
  }
  expect(off).toEqual([]);
}, SWEEP_SLOW);
test('the benches as solids: a box each, turned with it; everything stays reachable, the village keeps every prop it had', () => {
  const w = generateRealm('home', { seed: CFG.seed }), before = w.bfs(w.buildWalk()), added = attachPost(w).filter((c) => c.kind === 'bench');
  expect(added.map((c) => c.post)).toEqual(['b1', 'b2', 'b3', 'b4', 'b5']);
  for (const [i, c] of added.entries()) {
    const b = w.waystones[i];
    for (const [f, u, inside] of [[0, 0.85, true], [0, -0.85, true], [0.23, 0, true], [0.33, 0, false], [0, 0.95, false], [0.6, 0.6, false]]) {
      expect({ id: b.id, f, u, inside: w.colliderDist(c, ...spotAt(b, f, u)) < 0 }).toEqual({ id: b.id, f, u, inside });
    }
    expect(c.y1).toBeCloseTo(b.y + 1.35, 5);
    expect(c.y0).toBeLessThanOrEqual(b.y);
    // its arrival spawn is where he stands up
    const s = w.spawns['bench_' + b.id.slice(1)], [x, z] = spotAt(b, 1.2);
    expect(Math.hypot(s.x - x, s.z - z)).toBeLessThan(0.001);
    expect([s.facing, s.name]).toEqual([b.facing, b.name]);
  }
  expect(attachPost(w)).toEqual([]);   // once only
  const after = w.bfs(w.buildWalk());
  expect(w.reachTargets().filter((t) => w.isReached(before, t.x, t.z, t.adj) && !w.isReached(after, t.x, t.z, t.adj))).toEqual([]);
  const plain = generateRealm('home', { seed: CFG.seed, waystones: false });
  attachPost(plain);
  const props = (q) => villagePlan(q).props.map((p) => [p.kind, p.x, p.z]);
  expect(props(w)).toEqual(props(plain));
}, SLOW);
