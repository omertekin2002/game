// A land's finds (S-086a, S-086b; docs/roadmap/bible/atlas-isles.md#passes, #conventions "Anchors"): benches, chests, keepsakes, Hollow doors, the root-gate and the
// tool gates, then its acorns, vistas, bottle, Lamp Logs, named sites and curios, laid on a land its recipe has finished. No Three.js, no DOM: a recipe's postPasses() calls isleFinds(this, <its table>, o).
//  Each pass has a stream of its own, new RNG(seed * 71 + c) with the atlas's c (PASSES), writes its own list only and leaves W.walk, W.reach and
//  what the recipe laid as they were (but for a bush where the root-gate comes to stand, which goes): the land's frozen print (tools/realm-print.mjs: generated with { postPasses: false }) never moves for a find. A
//  pass can be left out by name: generateRealm(id, { placeIsleChests: false }).
//  A row's place is the nearest good 1 m cell to its anchor within `r`: of the five nearest the pass's stream picks one (`exact`: the anchor itself). None good:
//  it throws, so a recipe that moved the ground under a find is noticed (atlas-isles.md). "Good" is postOk's rule (js/world.js: dry, walkable,
//  gentle, off the paths, clear of what stands there, reached from the arrival) but where a row says that it lies elsewhere.
//  The table: js/realms/duskwick/finds.js. What the passes write, beside the lists of ARCHITECTURE 9a.10:
//   W.chests     { id: '<land>:c<n>', x, y, z, rot, kind: 'coins', amount, look: 'lamplighter', solid, gate?, under? }: 30 gems, 0 in a prize chest
//                (js/content/prizes.js). gate: the W.gates record that keeps it; under: it cannot be seen until that one is open (soft earth)
//   W.rocks      { id, kind: 'bank' | 'alcove' | 'heap', tone, x, y, z, rot, solid }: what a door is set in, the alcove behind a star door, a heap round a
//                chest (js/props-finds.js draws them)
//   W.gates      { id, type, x, y, z, rot, chest?, stand?, pole?, solid? } (js/gates.js; js/gates-mod.js runs them). stand: what stands there until the gate's own
//                look is built; pole: where a leaf-flag marks the far side of a leap
//   W.acorns     { id: '<land>:a<n>', x, y, z, rot, bed?, solid }: a Sleeping Acorn (js/acorns-mod.js), where it lies itself; bed: what it lies in (js/props-finds.js BEDS)
//   W.vistas     one of Hoot's easels, as home's (js/world.js placeVistas), its row in js/content/vistas.js; W.bottles, W.logs: letters (js/letters-mod.js), a log with the
//                `gate` it waits behind
//   W.sites      the land's named places, `named: true` beside those a recipe marks for itself; W.curios: what there is to look at or read, `site` when it is a place's
//                own line, `look` when js/props-finds.js draws it, `fill` when it is there for the coverage rule alone (js/realms/coverage.js)
import { RNG, len2, clamp } from '../util.js';
import { shapeDist } from '../world-collide.js';
import { BED_SOLID, BENCH_FRONT, CHEST_SOLID, GATE_SOLID, KIT_SOLID, LOOK_SOLID, PIECE_SOLID, ROCK_SOLID, WALL_NICHE } from '../world-const.js';
import { prizeIn } from '../content/prizes.js';
import { VISTAS, VISTA_SOLID } from '../content/vistas.js';
import { COVERAGE, coverage } from './coverage.js';
import { rootGateYaw } from './dress.js';

/** what a find chest holds (gems), its look and how far it must be from another find (m) */
export const CHEST_GEMS = 30;
const GAP = 2.5, PATH = 2.5;
/** the ground under a bench rises and falls at most this much (its feet go that deep); over the first `far` m of its view, short of the landmark itself, nothing taller
 *  than `tall` stands within `side` of the line, no trunk within `crown` (js/content/benches.js BENCH_VIEW is home's) */
const BENCH = { level: 0.3, far: 15, side: 0.5, crown: 1.5, tall: 1 };
/** how far from a Hollow door Pip comes out: room for the third-person camera between it and his back */
const DOOR_BACK = 2.7;
/** the lists of a land's finds that stand in the way */
const SOLID_LISTS = ['waystones', 'chests', 'rocks', 'portals', 'rootGates', 'gates', 'acorns', 'vistas', 'curios'];
/** every list of finds: they keep their distance from each other */
const FIND_LISTS = ['waystones', 'chests', 'secrets', 'curios', 'gates', 'rootGates', 'rocks', 'acorns', 'vistas', 'bottles', 'logs'];

const r3 = (v) => +v.toFixed(3), r4 = (v) => +v.toFixed(4);
/** the point `d` ahead of (x, z) looking `yaw`, `u` to its left */
const ahead = (x, z, yaw, d, u = 0) => [x + Math.sin(yaw) * d + Math.cos(yaw) * u, z + Math.cos(yaw) * d - Math.sin(yaw) * u];
const toward = (x, z, [tx, tz]) => Math.atan2(tx - x, tz - z);
const copy = (s) => structuredClone(s);

/** the place of a row: see the header. ok(x, z) → is that spot good */
function spot(W, R, row, ok) {
  const [ax, az] = row.at, pick = R.next(), cells = [];
  if (row.exact) { if (!ok(ax, az)) throw new Error(`${W.realm}: the anchor of ${row.id} (${ax}, ${az}) is no good ground any more`); return { x: ax, z: az }; }
  for (let j = Math.floor(az - row.r); j <= az + row.r; j++) for (let i = Math.floor(ax - row.r); i <= ax + row.r; i++) { const d = len2(i + 0.5 - ax, j + 0.5 - az); if (d <= row.r) cells.push([d, i + 0.5, j + 0.5]); }
  cells.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
  const good = [];
  for (const [, x, z] of cells) if (ok(x, z) && good.push([x, z]) === 5) break;
  if (!good.length) throw new Error(`${W.realm}: no good ground within ${row.r} m of ${row.id}'s anchor (${ax}, ${az})`);
  const [x, z] = good[Math.floor(pick * good.length)];
  return { x, z };
}
/** the ground Pip gets to with every find laid so far in his way */
const reachNow = (W) => W.postWalkWith(solidsNow(W));
/** the solids of the finds laid so far (made once for as many as there are) */
const _made = { W: null, n: -1, list: [] };
function solidsNow(W) {
  const n = SOLID_LISTS.reduce((k, key) => k + (W[key] || []).length, 0);
  if (_made.W !== W || _made.n !== n) Object.assign(_made, { W, n, list: W.postSolids(SOLID_LISTS).filter((c) => !c.s.up) });   // (up: on a high deck, nothing to the ground)
  return _made.list;
}
/** is (x, z) `gap` m from every find laid so far, off its solid, and off every arrival but the one that moves with it (`own`)? */
function apart(W, x, z, gap = GAP, own = '') {
  for (const k of FIND_LISTS) for (const q of W[k] || []) if (len2(q.x - x, q.z - z) < gap) return false;
  for (const p of W.portals) if (len2(p.x - x, p.z - z) < gap) return false;
  for (const id in W.spawns) if (id !== own && len2(W.spawns[id].x - x, W.spawns[id].z - z) < 2) return false;
  return !solidsNow(W).some((c) => Math.abs(c.x - x) < c.r + 1 && Math.abs(c.z - z) < c.r + 1 && shapeDist(c, x, z) < 1);
}
/** is (x, z) `m` from everything solid that a body there would meet (not the lid of rock over a cave, nor a rail of another floor; `bushes`: nor a bush) */
function roomy(W, x, z, m, bushes = false) {
  const y = W.ground(x, z);
  return !W.collidersSome(x, z, m, (c) => c.body !== false && !(bushes && c.kind === 'bush') && !((c.level || c.over) && (c.y0 > y + 1.2 || c.y1 < y + 0.05)) && shapeDist(c, x, z) < m);
}
const stands = (W, reach, x, z, m = 0.4, bushes = false) => W.walkable(x, z) && W.isReached(reach, x, z, bushes) && roomy(W, x, z, m, bushes);
/** the bushes within `r` of one of `spots` ([x, z, r]) make way for what is put there */
function clearBushes(W, spots) {
  const gone = W.props.filter((p) => p.type === 'bush' && !p.removed && spots.some(([x, z, r]) => len2(p.x - x, p.z - z) < p.r + r));
  if (!gone.length) return;
  for (const p of gone) p.removed = true;
  W.colliders = W.colliders.filter((c) => !gone.includes(c.prop));
  W.rehash();
}
const good = (W, reach, x, z) => W.postOk(x, z, reach, PATH) && !(W.tidePools || []).some((p) => len2(p.x - x, p.z - z) < p.r + 1.3) && apart(W, x, z);   // (nor in a pool)
/** the ground's height round (x, z): the lowest and the highest of `n` points `r` m off and the middle */
function lie(W, x, z, r, n = 12) {
  let lo = W.ground(x, z), hi = lo;
  for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, h = W.ground(x + Math.sin(a) * r, z + Math.cos(a) * r); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  return { lo, hi };
}
/** the way from (x, z) to the nearest path */
function pathYaw(W, x, z) {
  let to = null, bd = Infinity;
  for (const id in W.paths) for (const p of W.paths[id]) { const d = len2(p.x - x, p.z - z); if (d < bd) { bd = d; to = p; } }
  return to ? Math.atan2(to.x - x, to.z - z) : 0;
}

/** 1: the benches (W.waystones), each with its back to nothing and its face to its region's landmark, which it can see */
function placeIsleBenches(W, F, R) {
  const reach = reachNow(W), S = KIT_SOLID.bench;
  W.waystones = [];
  for (const row of F.benches) {
    const [sx, sz] = row.sees, box = { shape: 'obb', x: 0, z: 0, hx: S.hx, hz: S.hz, rot: 0, r: len2(S.hx, S.hz) };
    const clear = (x, z, yaw) => {
      const y = W.ground(x, z), end = Math.min(BENCH.far, len2(sx - x, sz - z) - 5);
      for (let t = 1; t <= end; t += 0.5) { const [a, b] = ahead(x, z, yaw, t); if (W.collidersSome(a, b, BENCH.crown, (c) => c.body !== false && c.y1 - y > BENCH.tall && c.y0 - y < 2 && shapeDist(c, a, b) < (/^tree_/.test(c.kind) ? BENCH.crown : BENCH.side))) return false; }
      return true;
    };
    const ok = (x, z) => {
      const yaw = toward(x, z, [sx, sz]);
      Object.assign(box, { x, z, rot: yaw });
      if (row.deck ? W.bridgeAt(x, z) === null || !apart(W, x, z) : !good(W, reach, x, z)) return false;
      const foot = [[S.hz, S.hx], [S.hz, -S.hx], [-S.hz, S.hx], [-S.hz, -S.hx]].map(([d, u]) => ahead(x, z, yaw, d, u)), h = foot.map(([a, b]) => W.ground(a, b));
      if (Math.max(...h) - Math.min(...h) > BENCH.level || foot.some(([a, b]) => (W.bridgeAt(a, b) !== null) !== !!row.deck || !roomy(W, a, b, row.deck ? 0.1 : 0.5))) return false;
      return [BENCH_FRONT, 1.9, 2.6].every((d) => stands(W, reach, ...ahead(x, z, yaw, d), 0.6)) && (row.deck || clear(x, z, yaw));
    };
    const p = spot(W, R, row, ok);
    W.waystones.push({ id: row.id, name: row.name, region: row.region, x: p.x, y: r3(W.ground(p.x, p.z)), z: p.z, facing: r4(toward(p.x, p.z, [sx, sz])), solid: copy(S) });
  }
}

/** 3: the chests (W.chests and their Use records), each with room before its lid. (None is near another, so one look at what one gets to does for all) */
function placeIsleChests(W, F, R) {
  const reach = reachNow(W);
  for (const c of F.chests) {
    const id = `${W.realm}:c${c.n}`, site = c.site && W.sites[c.site], row = { ...c, id, at: site ? [site.x, site.z] : c.at };
    const yawOf = (x, z) => (row.faces ? toward(x, z, row.faces) : pathYaw(W, x, z)), front = (x, z) => [1.1, 1.6].every((d) => stands(W, reach, ...ahead(x, z, yawOf(x, z), d)));
    const ok = {
      cave: (x, z) => W.darkAt(x, z) && W.isReached(reach, x, z, false) && [0, 1, 2, 3, 4, 5, 6, 7].every((k) => { const [a, b] = ahead(x, z, (k / 4) * Math.PI, 0.9); return W.darkAt(a, b) && W.walkable(a, b) && Math.abs(W.hAt(a, b) - W.hAt(x, z)) < 0.3; }) && apart(W, x, z) && front(x, z),
      // (so far from every plank that nobody opens it from up there)
      wet: (x, z) => { const { lo, hi } = lie(W, x, z, 1); return hi - lo < 0.2 && hi < -0.6 && lo > -1.4 && !W.bridges.some((b) => distDeck(b, x, z) < 3.4) && roomy(W, x, z, 1) && apart(W, x, z); },
      top: (x, z) => { const { lo, hi } = lie(W, x, z, 1); return hi - lo < 0.1 && !W.isReached(reach, x, z, true) && apart(W, x, z); },
      heap: (x, z) => good(W, reach, x, z) && lie(W, x, z, 2.4).hi - lie(W, x, z, 2.4).lo < 0.4 && roomy(W, x, z, ROCK_SOLID.heap.r + 0.9),
      mound: (x, z) => good(W, reach, x, z) && front(x, z) && lie(W, x, z, 0.8).hi - lie(W, x, z, 0.8).lo < 0.35,
      open: (x, z) => (row.exact || good(W, reach, x, z)) && front(x, z) && lie(W, x, z, 0.6).hi - lie(W, x, z, 0.6).lo < 0.3,
    }[row.where || 'open'];
    const p = spot(W, R, row, ok), ch = { id, x: p.x, y: r3(W.hAt(p.x, p.z)), z: p.z, rot: r4(yawOf(p.x, p.z)), kind: 'coins', amount: prizeIn(id) ? 0 : CHEST_GEMS, look: 'lamplighter', solid: copy(CHEST_SOLID) };
    if (row.gate) ch.gate = row.gate;
    if (row.where === 'mound') ch.under = true;
    W.chests.push(ch);
    W.addInteract('chest', ch.x, ch.z, { chest: ch, y: ch.y, r: 1.7, h: 1.2 });
  }
}
/** m from (x, z) to deck b's edge (≤ 0 over it) */
function distDeck(b, x, z) {
  const dx = x - b.ax, dz = z - b.az, t = dx * b.dx + dz * b.dz;
  return Math.max(-t, t - b.len, Math.abs(dx * -b.dz + dz * b.dx) - b.w / 2);
}

/** 5: the keepsakes (W.secrets), each round the back of its landmark */
function placeIsleKeepsakes(W, F, R) {
  const reach = reachNow(W), out = (W.secrets = W.secrets || []);
  for (const k of F.keepsakes) {
    const row = { ...k, id: `${W.realm}:k${k.n}` };
    const ok = (x, z) => {
      if (!stands(W, reach, x, z, 0.5) || (W.bridgeAt(x, z) !== null) !== !!row.deck || !apart(W, x, z) || lie(W, x, z, 0.4, 8).hi - lie(W, x, z, 0.4, 8).lo > 0.3) return false;
      if (!row.behind) return true;
      const [lx, lz, fx, fz] = row.behind;
      return (x - lx) * (lx - fx) + (z - lz) * (lz - fz) > 0;
    };
    const p = spot(W, R, row, ok);
    out.push({ id: row.id, x: p.x, z: p.z, rot: r4(R.range(-Math.PI, Math.PI)) });
  }
}

/** 15: the Hollows' round doors (W.portals with a `piece`), each set in a bank of its own (W.rocks) that grows out of what lies behind it. Drawn and solid from the start;
 *  offered once its Hollow is built (js/portals.js: a realm nobody has is hidden) */
function placeIsleHollowDoors(W, F, R) {
  const reach = reachNow(W);
  for (const h of F.hollows) {
    const id = `${W.realm}:hollow${h.n}`, row = { ...h, id }, D = PIECE_SOLID.kit_hollow_door;
    // down the slope on a riser; in the dunes toward the nearest path, whose walkers it is there for
    const yawOf = (x, z) => (h.bank === 'riser' ? Math.atan2(W.hAt(x - 2.5, z) - W.hAt(x + 2.5, z), W.hAt(x, z - 2.5) - W.hAt(x, z + 2.5)) : pathYaw(W, x, z));
    const ok = (x, z) => {
      if (!good(W, reach, x, z)) return false;
      const yaw = yawOf(x, z), y = W.hAt(x, z), at = (d, u) => W.hAt(...ahead(x, z, yaw, d, u));
      if ([-D.hx, 0, D.hx].some((u) => Math.abs(at(0.3, u) - y) > 0.25)) return false;   // (level under its sill)
      if (![0.9, 1.6, DOOR_BACK, 3.6].every((d) => stands(W, reach, ...ahead(x, z, yaw, d), 0.5))) return false;
      if (h.bank === 'riser') return at(-2.6, 0) > y + 2.2;
      return at(-1.8, 0) > y + 0.1 && roomy(W, ...ahead(x, z, yaw, -1.6), 1.9);
    };
    const p = spot(W, R, row, ok), facing = r4(yawOf(p.x, p.z)), y = r3(W.hAt(p.x, p.z)), [bx, bz] = ahead(p.x, p.z, facing, DOOR_BACK), back = 'hollow_' + h.n;
    W.portals.push({ id, x: p.x, y, z: p.z, r: 1.2, facing, to: { realm: h.to, spawn: 'entry' }, how: 'use', verb: 'Enter', name: 'Spiral door', needs: 'item:lantern', locked: null, bundle: h.to, back, piece: 'kit_hollow_door', solid: copy(D) });
    W.spawns[back] = { x: r3(bx), y: r3(W.ground(bx, bz)), z: r3(bz), facing, name: 'Spiral door' };
    (W.rocks = W.rocks || []).push({ id: id + ':bank', kind: 'bank', tone: h.bank, x: p.x, y, z: p.z, rot: facing, solid: copy(ROCK_SOLID.bank) });
  }
}

/** 17: the root-gate (W.rootGates), sealed, its long axis on home's bearing, with its line to look at (W.curios) at the door. The land's spawn `rootgate` moves with it: whoever
 *  comes out of it stands before the door */
function placeIsleRootGate(W, F, R) {
  const G = F.rootGate, id = W.realm + ':rootgate', reach = reachNow(W), S = PIECE_SOLID.kit_rootgate, out = W.spawns.rootgate, face = 5.86;   // (props-kit.js ROOT_DOOR.face, which brings Three.js)
  const rot = rootGateYaw(G.home, out && Math.cos(out.facing - rootGateYaw(G.home)) < 0 ? 'away' : 'home');
  const level = (x, z) => W.hAt(...ahead(x, z, rot, face + 0.3));   // it stands level with the ground before its door
  const ok = (x, z) => {
    const y = level(x, z), at = (d, u) => W.hAt(...ahead(x, z, rot, d, u));
    if ([[face, -0.7], [face, 0.7], [face + 1.2, 0]].some(([d, u]) => Math.abs(at(d, u) - y) > 0.2)) return false;                        // its sill lies on the ground
    if ([[-5.2, -0.6], [-5.2, 0.6], [4, -1.2], [4, 1.2]].some(([d, u]) => at(d, u) < y - 0.45 || at(d, u) > y + 0.7)) return false;        // both ends go into it
    if (![[4.5, 1.5], [-4.95, 1.3]].every(([d, r]) => { const [a, b] = ahead(x, z, rot, d); return roomy(W, a, b, r + 0.9, true) && W.pathDAt(a, b) > r + 0.4 && apart(W, a, b, r + 1, 'rootgate'); })) return false;
    // one can walk through under the arch, over a metre of it at least
    if (![1, 2].every((d) => [-1.6, -0.8, 0, 0.8, 1.6].every((u) => at(d, u) < y + 0.2 && stands(W, reach, ...ahead(x, z, rot, d, u))))) return false;
    return [1.7, DOOR_BACK, 3.6].every((d) => stands(W, reach, ...ahead(x, z, rot, face + d), 0.5, true));                                 // and room before the earth
  };
  const p = spot(W, R, { ...G, id }, ok), y = r3(level(p.x, p.z)), [lx, lz] = ahead(p.x, p.z, rot, face), [sx, sz] = ahead(p.x, p.z, rot, face + DOOR_BACK);
  clearBushes(W, [[4.5, 2.3], [-4.95, 2.1], [face + 1, 1.4], [face + 2, 1.4], [face + 3, 1.2]].map(([d, r]) => [...ahead(p.x, p.z, rot, d), r]));
  (W.rootGates = W.rootGates || []).push({ id, x: p.x, y, z: p.z, home: G.home, rot: r4(rot), solid: copy(S) });
  (W.curios = W.curios || []).push({ id: id + ':look', kind: 'curio', prop: null, verb: 'Look', label: G.label, lines: [G.line], x: r3(lx), y, z: r3(lz), rot: r4(rot), aim: 1.1, solid: null });
  if (out) Object.assign(out, { x: r3(sx), y: r3(W.ground(sx, sz)), z: r3(sz) });
}

/** 23: what the tools will open (W.gates), each beside or over the chest it keeps, with what stands there today */
function placeIsleGates(W, F, R) {
  const chest = (n) => W.chests.find((c) => c.id === `${W.realm}:c${n}`), rocks = (W.rocks = W.rocks || []), reach = reachNow(W);
  for (const g of F.gates) {
    const ch = g.chest ? chest(g.chest) : null, put = (x, z, rot, o = {}) => { const q = { id: g.id, type: g.type, x: r3(x), y: r3(o.y ?? W.ground(x, z)), z: r3(z), rot: r4(rot), ...(ch ? { chest: ch.id } : null), ...o }; W.gates.push(q); return q; };
    if (g.chest && !ch) continue;   // (its chest was left out)
    const row = { ...g, id: W.realm + ':' + g.id };
    if (g.type === 'tide_stone') {
      const p = spot(W, R, row, (x, z) => good(W, reach, x, z));
      put(p.x, p.z, pathlessYaw(W, p.x, p.z), { solid: copy(GATE_SOLID.tide_stone) });
    } else if (g.type === 'hookbloom') {   // on the edge of the stack that looks where one hooks it from, clear of the chest
      const yaw = toward(g.on.x, g.on.z, g.toward), [x, z] = ahead(g.on.x, g.on.z, yaw, g.on.r - 1.7);
      put(x, z, yaw, { solid: copy(GATE_SOLID.hookbloom) });
    } else if (g.type === 'soft_earth') put(ch.x, ch.z, ch.rot, { y: ch.y, solid: copy(GATE_SOLID.soft_earth) });
    else if (g.stand === 'coral_heap') {
      put(ch.x, ch.z, ch.rot, { y: ch.y, stand: g.stand });
      rocks.push({ id: W.realm + ':heap-' + g.id, kind: 'heap', tone: 'coral', gate: g.id, x: ch.x, y: ch.y, z: ch.z, rot: ch.rot, solid: copy(ROCK_SOLID.heap) });
      (W.curios = W.curios || []).push({ id: W.realm + ':heap-' + g.id + ':look', kind: 'curio', prop: null, verb: 'Look', label: g.label, lines: [g.line], gate: g.id, x: ch.x, y: ch.y, z: ch.z, rot: ch.rot, aim: 0.9, solid: null, at: { x: ch.x, z: ch.z, r: ROCK_SOLID.heap.r } });
    } else if (g.type === 'star_door') {   // an alcove of rock against the riser behind it, shut by the door
      const yawOf = (x, z) => Math.atan2(x, z), yaw = (x, z) => { const a = yawOf(x, z), [hx, hz] = ahead(x, z, a, -4); return W.hAt(hx, hz) > W.hAt(x, z) + 1 ? a : null; };
      const p = spot(W, R, row, (x, z) => {
        const a = yaw(x, z), y = W.hAt(x, z);
        if (a === null || !good(W, reach, x, z)) return false;
        if ([[0, -1], [0, 1], [-1, 0], [-1.6, 0], [-1.6, 0.7], [-1.6, -0.7]].some(([d, u]) => Math.abs(W.hAt(...ahead(x, z, a, d, u)) - y) > 0.3)) return false;   // a level floor behind it
        if (W.hAt(...ahead(x, z, a, -3.6)) < y + 0.8) return false;   // its back in the riser
        return [1.2, 2, 2.8].every((d) => stands(W, reach, ...ahead(x, z, a, d), 0.5)) && W.collidersSome(...ahead(x, z, a, -1.3), 2.4, (c) => shapeDist(c, ...ahead(x, z, a, -1.3)) < 2.4) === false;
      }), a = yaw(p.x, p.z), y = r3(W.hAt(p.x, p.z));
      put(p.x, p.z, a, { y, solid: copy(PIECE_SOLID.gate_star_door) });
      rocks.push({ id: row.id + ':alcove', kind: 'alcove', tone: 'coral', x: p.x, y, z: p.z, rot: r4(a), solid: copy(ROCK_SOLID.alcove) });
    } else if (g.type === 'gap') {   // the leap itself, in mid air; a leaf-flag beside the chest marks its far side
      const yaw = toward(ch.x, ch.z, g.from), [fx, fz] = ahead(ch.x, ch.z, yaw, 0.4, 1.8);
      put((ch.x + g.from[0]) / 2, (ch.z + g.from[1]) / 2, yaw + Math.PI, { y: ch.y, pole: { x: r3(fx), y: r3(W.hAt(fx, fz)), z: r3(fz), rot: r4(yaw) } });
    } else { const s = W.sites[g.site]; put(s.x, s.z, 0); }   // a dark mouth: the rock is the recipe's own
  }
}
/** a standing stone's front looks where most of the land is: at the middle of the isle */
const pathlessYaw = (W, x, z) => toward(x, z, [0, clamp(z, -40, 90)]);

// ---------------------------------------------------------------- S-086b
/** is the ground within r m of (x, z) level to `m`? */
const level = (W, x, z, r, m) => { const { lo, hi } = lie(W, x, z, r, 8); return hi - lo < m; };

/** 7: the Sleeping Acorns (W.acorns). Each lies on open ground, by day and night the same, with room to stand before it; `bed`: with something at its back or under it */
function placeIsleAcorns(W, F, R) {
  const reach = reachNow(W);
  W.acorns = [];
  for (const a of F.acorns) {
    const id = `${W.realm}:a${a.n}`, G = a.under === 'rootGate' ? (W.rootGates || [])[0] : null, bed = a.bed ? BED_SOLID[a.bed] : null;
    let x, z, rot;
    if (G) { [x, z] = ahead(G.x, G.z, G.rot, 2.5, -0.15); rot = G.rot + Math.PI; R.next(); }   // under the arch, against the thick end of the root (a gate that has moved takes it along)
    else {
      const yawOf = (u, v) => (a.faces ? toward(u, v, a.faces) : pathYaw(W, u, v));
      const p = spot(W, R, { ...a, id }, (u, v) => {
        if (a.deck ? W.bridgeAt(u, v) === null || !stands(W, reach, u, v, 0.3) || !apart(W, u, v) : !good(W, reach, u, v) || !level(W, u, v, 0.5, 0.35)) return false;
        const yaw = yawOf(u, v);
        // (a box on a deck: whole on the planks, the rope at its back)
        if (a.deck) return [[0, -0.7], [0, 0.7]].every(([d, k]) => W.bridgeAt(...ahead(u, v, yaw, d, k)) !== null) && W.bridgeAt(...ahead(u, v, yaw, -0.7)) === null && [-0.7, 0, 0.7].some((k) => stands(W, reach, ...ahead(u, v, yaw, 0.9, k), 0.3));
        return stands(W, reach, ...ahead(u, v, yaw, 0.95), 0.5) && (!bed || (roomy(W, ...ahead(u, v, yaw, -0.6), 0.9) && level(W, ...ahead(u, v, yaw, -0.6), 0.4, 0.3)));
      });
      x = p.x; z = p.z; rot = yawOf(x, z);
    }
    W.acorns.push({ id, x: r3(x), y: r3((a.deck ? W.ground(x, z) : lie(W, x, z, 0.08, 8).hi) + (bed ? bed.y || 0 : 0)), z: r3(z), rot: r4(rot), ...(a.bed ? { bed: a.bed } : null), solid: copy(bed ? bed.solid : ACORN_SOLID) });
  }
}
/** no grass grows through an acorn; nobody bumps into it */
const ACORN_SOLID = { r: 0.3, h: 0.25, body: false };

/** 9: Hoot's easels (W.vistas), each with its card toward who sketches, a step back from it, and what he sees past it: nothing tall in the first 16 m of it, the ground under
 *  the line to it, room behind him for the third person's camera (as at home, js/world.js placeVistas). `site`: on a landmark's own ledge, `off` m ahead and to the left of it */
function placeIsleVistas(W, F, R) {
  const reach = reachNow(W), D2R = Math.PI / 180;
  W.vistas = [];
  for (const v of F.vistas) {
    const id = `${W.realm}:v${v.n}`, row = VISTAS.find((q) => q.id === id), [tx, ty, tz] = v.sees, site = v.site && W.sites[v.site];
    let x, y, z;
    if (site) { [x, z] = ahead(site.x, site.z, toward(site.x, site.z, [tx, tz]), ...v.off); y = site.y; R.next(); }
    else {
      const over = (u, h, w) => { const l = len2(tx - u, tz - w); for (let d = 1; d < l - 1; d++) if (W.hAt(u + ((tx - u) * d) / l, w + ((tz - w) * d) / l) > h + ((ty - h) * d) / l) return false; return true; };
      ({ x, z } = spot(W, R, { ...v, id }, (u, w) => {
        const yaw = toward(u, w, [tx, tz]), h = W.hAt(u, w), [sx, sz] = ahead(u, w, yaw, -1.1);
        if (!good(W, reach, u, w) || !stands(W, reach, sx, sz, 0.4) || !over(u, h + 1.5, w)) return false;
        if (v.crest && h < lie(W, u, w, 5).hi - 0.45) return false;   // (on top of its dune)
        for (let d = 1; d <= 16; d += 0.5) { const [a, b] = ahead(u, w, yaw, d); if (W.collidersSome(a, b, 2.4, (c) => c.body !== false && c.y1 - h > 1 && shapeDist(c, a, b) < (/^tree_/.test(c.kind) ? 2 : 0.8))) return false; }
        return [0, -0.7, 0.7].every((k) => [0.4, 1, 1.6, 2.2, 2.6].every((d) => { const [a, b] = ahead(sx, sz, yaw, -d, k); return roomy(W, a, b, 0.4) && W.ground(a, b) < W.hAt(sx, sz) + 0.6 + d * 0.35; }));
      }));
      y = r3(W.hAt(x, z));
    }
    const yaw = toward(x, z, [tx, tz]);
    W.vistas.push({ id, x: r3(x), y, z: r3(z), rot: r4(yaw + (yaw > 0 ? -Math.PI : Math.PI)), look: { yaw: r4(yaw), pitch: r4(row.pitch * D2R) }, to: [tx, ty, tz], solid: { ...VISTA_SOLID.post, ...(site ? { level: true, up: true } : null) } });
  }
}

/** 11: the bottle (W.bottles), washed up on the sand within 3 m of the water, its neck toward the sea */
function placeIsleBottle(W, F, R) {
  const reach = reachNow(W), b = F.bottle, key = `${W.realm}:${b.n}`;
  const wet = (x, z) => { let to = null, bd = 3.01; for (let k = 0; k < 24; k++) for (let d = 0.5; d <= 3; d += 0.5) { const [u, v] = ahead(x, z, (k / 24) * Math.PI * 2, d); if (d < bd && W.hAt(u, v) < 0) { bd = d; to = [u, v]; } } return to; };
  const p = spot(W, R, { ...b, id: key }, (x, z) => W.hAt(x, z) > 0.05 && W.surfaceAt(x, z) === 'sand' && !!wet(x, z) && stands(W, reach, x, z, 1) && W.slopeAt(x, z) < 0.5 && W.pathDAt(x, z) >= PATH && apart(W, x, z));
  W.bottles = [{ kind: 'bottle', n: b.n, key, x: p.x, y: r3(W.hAt(p.x, p.z)), z: p.z, rot: r4(toward(p.x, p.z, wet(p.x, p.z)) - Math.PI / 2) }];   // (js/props.js: its neck is at +x)
}

/** 13: the Lamp Logs' niches (W.logs), each in something solid: `wall` a round tower's, [x, z, radius]; `stone` a bit of old terrace wall of its own (W.rocks); `gate` the back
 *  of the alcove that star door shuts */
function placeIsleLogs(W, F, R) {
  const reach = reachNow(W);
  W.logs = [];
  for (const l of F.logs) {
    const key = `${W.realm}:${l.n}`, row = { ...l, id: 'log ' + key }, out = (x, y, z, rot, o = null) => W.logs.push({ kind: 'log', n: l.n, key, x: r3(x), y: r3(y), z: r3(z), rot: r4(rot), ...o });
    if (l.gate) {
      const g = (W.gates || []).find((q) => q.id === l.gate);
      R.next();
      if (g) { const [x, z] = ahead(g.x, g.z, g.rot, -1.83); out(x, g.y + 0.75, z, g.rot, { gate: g.id }); }
    } else if (l.wall) {
      const [cx, cz, r] = l.wall, on = (x, z) => ahead(cx, cz, toward(cx, cz, [x, z]), r + 0.06);
      const p = spot(W, R, row, (x, z) => { const a = toward(cx, cz, [x, z]), [u, v] = on(x, z); return len2(u - x, v - z) < 0.75 && [1.05, 1.5].some((d) => W.isReached(reach, ...ahead(u, v, a, d), false)) && [0.75, 1.1, 1.5].every((d) => W.walkable(...ahead(u, v, a, d), W.hAt(u, v))); }), a = toward(cx, cz, [p.x, p.z]), [x, z] = on(p.x, p.z);
      out(x, W.hAt(...ahead(x, z, a, 0.8)) + 0.78, z, a);
    } else {
      const p = spot(W, R, row, (x, z) => { const a = pathYaw(W, x, z); return good(W, reach, x, z) && level(W, x, z, 1, 0.45) && [-0.8, 0.8].every((u) => roomy(W, ...ahead(x, z, a, 0, u), 0.7)) && [1, 1.6, 2.2].every((d) => stands(W, reach, ...ahead(x, z, a, d), 0.5)); }), a = pathYaw(W, p.x, p.z), y = W.hAt(p.x, p.z), [x, z] = ahead(p.x, p.z, a, WALL_NICHE.z);
      (W.rocks = W.rocks || []).push({ id: `${W.realm}:log-${l.n}:wall`, kind: 'wall', tone: l.stone, x: p.x, y: r3(y), z: p.z, rot: r4(a), solid: copy(ROCK_SOLID.wall) });
      out(x, y + WALL_NICHE.y, z, a);
    }
  }
}

/** a curio's record at (x, z) */
function curio(W, id, T, x, z, rot, o = {}) {
  const solid = o.solid !== undefined ? o.solid : T.look ? copy(LOOK_SOLID[T.look]) : T.prop ? copy(PIECE_SOLID[T.prop]) : null;
  const q = { id: `${W.realm}:${id}`, kind: 'curio', prop: T.prop || null, ...(T.look ? { look: T.look } : null), verb: T.verb, label: T.label, lines: [T.line], x: r3(x), y: r3(o.y ?? W.ground(x, z)), z: r3(z), rot: r4(rot), ...o, solid };
  if (T.aim) q.aim = T.aim;
  (W.curios = W.curios || []).push(q);
  return q;
}
/** 19: the named sites (W.sites), each where the atlas has it or where the recipe marked it, and the line of those that say something. `look`: how its line is offered: at a post
 *  (`prop`), at the thing itself (`on`), at a rock face beside its mouth (`rock`), or at the brink before it (`brink`) */
function placeIsleSites(W, F, R) {
  const reach = reachNow(W);
  for (const s of F.sites) {
    const q = (W.sites[s.id] ||= { x: s.at[0], z: s.at[1] });
    q.y ??= W.ground(q.x, q.z); q.named = true;
    const L = s.look;
    if (!L) { R.next(); continue; }
    const id = 'site-' + s.id, row = { id: `${W.realm}:${id}`, at: L.at || s.at, r: L.r };
    if (L.on) { const o = W[L.on]; curio(W, id, L, o.x, o.z, o.rot || 0, { site: s.id, y: r3(o.y) }); R.next(); continue; }
    if (L.rock) {   // where the rock begins beside the mouth, off the way in
      const up = (x, z) => { let best = null, h = W.hAt(x, z) + 1.6; for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, v = W.hAt(...ahead(x, z, a, 1.3)); if (v > h) { h = v; best = a; } } return best; };
      const p = spot(W, R, row, (x, z) => stands(W, reach, x, z, 0.4) && up(x, z) !== null && !W.darkAt(x, z) && apart(W, x, z)), a = up(p.x, p.z), [x, z] = ahead(p.x, p.z, a, 0.75);
      curio(W, id, L, x, z, a + Math.PI, { site: s.id, y: r3(W.hAt(p.x, p.z)) });
      continue;
    }
    const yawOf = (x, z) => (L.brink ? toward(x, z, s.at) : pathYaw(W, x, z));
    const p = spot(W, R, row, (x, z) => (L.brink ? stands(W, reach, x, z, 0.5) && apart(W, x, z) && W.hAt(...ahead(x, z, yawOf(x, z), 1.6)) < W.hAt(x, z) - 1.5 : good(W, reach, x, z) && level(W, x, z, 0.5, 0.3) && stands(W, reach, ...ahead(x, z, yawOf(x, z), 1.1), 0.5)));
    const yaw = yawOf(p.x, p.z), [x, z] = L.brink ? ahead(p.x, p.z, yaw, 0.7) : [p.x, p.z];
    curio(W, id, L, x, z, L.brink ? yaw + Math.PI : yaw, { site: s.id, y: r3(W.hAt(p.x, p.z)) });
  }
}

/** a palm by (x, z), at most `r` m off, to hang a kite in: → { x, z, y, rot } where its string is tied to the trunk (js/grove.js treePalm: how it leans), or null. No two in one palm */
function palmBy(W, x, z, r, ok = () => true) {
  let best = null, bd = r;
  for (const p of W.props) if (p.type === 'tree_palm' && !p.removed && !(W.curios || []).some((c) => c.palm === p)) { const d = len2(p.x - x, p.z - z); if (d < bd && ok(p)) { bd = d; best = p; } }
  if (!best) return null;
  const s = best.s || 1, lx = 0.92 * s * Math.sin((KITE_TIED / (4.76 * s * (best.stretch || 1))) * 1.6);
  return { palm: best, x: best.x + lx * Math.cos(best.rot), z: best.z - lx * Math.sin(best.rot), y: best.y, rot: best.rot };
}
/** how high up the trunk the kite's string is tied (m): js/props-finds.js draws it so */
const KITE_TIED = 1.5;
/** hang curio T, a kite, in the palm q = palmBy() gave */
function hang(W, id, T, q, o = {}) {
  const c = curio(W, id, T, q.x, q.z, q.rot, { y: r3(q.y), at: { x: r3(q.x), z: r3(q.z), r: 0.36 }, solid: null, ...o });
  Object.defineProperty(c, 'palm', { value: q.palm, enumerable: false });   // (for this pass alone: a record crosses from the worker as plain data)
}

/** 21: the curios of the land's table (W.curios), and those it has beyond the atlas's so that no corner of it is bare (F.more). `along`: stands beside a path at even distances between
 *  its two points; `props`: at props the recipe laid, `pools`: at its tide pools; `palm`: hung in the nearest palm; else on open ground, turned to the nearest path (`faces`: to that point). `line`: one for all, or
 *  a list, one each, and `faces` and `looks` (what lies there to be seen, js/props-finds.js) with it */
function placeIsleCurios(W, F, R) {
  const reach = reachNow(W);
  for (const row of [...F.curios, ...(F.more || [])]) {
    let T = row;
    const front = (x, z, yaw) => stands(W, reach, ...ahead(x, z, yaw, 1.1), 0.5);
    const lay = (id, at, r, faces) => {
      const yawOf = (x, z) => (faces ? toward(x, z, faces) : pathYaw(W, x, z)), p = spot(W, R, { id: `${W.realm}:${id}`, at, r }, (x, z) => good(W, reach, x, z) && level(W, x, z, 0.5, 0.3) && front(x, z, yawOf(x, z)));
      curio(W, id, T, p.x, p.z, yawOf(p.x, p.z));
    };
    let at = T.at || [];
    if (T.along) {
      const P = W.paths[T.along.path], near = ([x, z]) => P.reduce((b, p, i) => (len2(p.x - x, p.z - z) < len2(P[b].x - x, P[b].z - z) ? i : b), 0), a = near(T.along.from), b = near(T.along.to);
      at = Array.from({ length: T.along.n }, (_, i) => { const p = P[Math.round(a + ((b - a) * i) / (T.along.n - 1))]; return [p.x, p.z]; });
    }
    at.forEach((q, i) => {
      const id = `${T.id}-${i + 1}`;
      if (Array.isArray(row.line)) T = { ...row, line: row.line[i], look: row.looks ? row.looks[i] : row.look };
      if (T.pools) { const p = (W.tidePools || []).find((o) => len2(o.x - q[0], o.z - q[1]) < 1); if (!p) throw new Error(`${W.realm}: no tide pool at ${q}`); curio(W, id, T, p.x, p.z, pathYaw(W, p.x, p.z), { y: r3(p.y ?? W.hAt(p.x, p.z)), at: { x: p.x, z: p.z, r: p.r * 0.8 }, solid: null }); R.next(); }
      else if (T.props) { const p = W.props.find((o) => o.type === T.props && !o.removed && len2(o.x - q[0], o.z - q[1]) < 1); if (!p) throw new Error(`${W.realm}: no ${T.props} at ${q}`); const c = W.colliders.find((o) => o.prop === p); curio(W, id, T, p.x, p.z, p.rot, { y: r3(p.y), at: { x: p.x, z: p.z, r: c ? c.r : 0.6 }, solid: null }); R.next(); }
      else if (T.palm) { const p = palmBy(W, q[0], q[1], T.r, (o) => [0, 1, 2, 3].some((k) => stands(W, reach, ...ahead(o.x, o.z, (k / 2) * Math.PI, 1.2), 0.4))); if (!p) throw new Error(`${W.realm}: no palm within ${T.r} m of ${W.realm}:${id}'s anchor (${q})`); hang(W, id, T, p); R.next(); }
      else lay(id, q, T.r, T.faces && T.faces[i]);
    });
  }
}

/** 7 of the stories' own stream, new RNG(seed * 73 + 7), after every find: what a chapter or a side story puts there (S-091b; F.stories, js/realms/duskwick/stories.js) → W.storyMarks, append-only.
 *  A stilt lamp stands on the very spot of its row, by the rail of a deck, cold; what offers Kindle on it is a W.interact record of its own. `post`: a lamp of W.beacons that stands there already. And
 *  the Long House's door, to knock at while it is shut. The pass draws nothing from its stream */
function placeIsleStories(W, F) {
  const out = (W.storyMarks = W.storyMarks || []), S = F.stories;
  if (!S) return;
  for (const l of S.lamps) {
    const id = `${W.realm}:lamp-${l.n}`, [x, z] = l.at, y = W.bridgeAt(x, z), post = l.post ? (W.beacons || []).find((b) => b.id === l.post) : null;
    if (y === null || (l.post ? !post || len2(post.x - x, post.z - z) > 0.01 : W.collidersSome(x, z, 0.3, (c) => c.body !== false && !c.bridge && shapeDist(c, x, z) < 0.3 && c.y1 > y + 0.05 && c.kind !== 'rail'))) throw new Error(`${W.realm}: no room for ${id} at (${x}, ${z}) any more`);
    out.push({ id, kind: 'lamp', n: l.n, x, y: r3(y), z, rot: 0, s: 1, ...(post ? { post: post.id } : { solid: copy(KIT_SOLID.lamp) }) });
    W.addInteract('kindle', x, z, { y: r3(y), r: 1.9, h: 3.3, tall: [0.7, 3.1, 0.42], lamp: id, name: 'cc.lamp.name', no: 'cc.lamp.no' });
  }
  const D = S.longDoor;
  if (D) W.addInteract('door', D.x, D.z, { house: 'Long', name: 'Long House', say: 'cc.door.long', front: Math.PI, r: 1.7, h: 2.6 });
}

/** 29, last of all: one curio of the land's fill pool for every land cell that still has nothing in it (js/realms/coverage.js), at its most central good spot: a kite where a palm stands
 *  by, else one of the others in turn */
function placeIsleFill(W, F, R) {
  const reach = reachNow(W), pool = F.fill.map((id) => F.curios.find((c) => c.id === id)), kite = pool.find((T) => T.palm), rest = pool.filter((T) => !T.palm);
  let n = 0;
  for (const c of coverage(W).cells) {
    if (c.by) continue;
    const id = 'fill-' + ++n, pick = R.next(), q = kite && pick < 0.5 ? palmBy(W, c.x, c.z, 9) : null, h = COVERAGE.cell / 2;
    if (q) { hang(W, id, kite, q, { fill: true }); continue; }
    const spots = [];
    for (let j = -h; j < h; j++) for (let i = -h; i < h; i++) spots.push([len2(i + 0.5, j + 0.5), c.x + i + 0.5, c.z + j + 0.5]);
    const p = spots.sort((a, b) => a[0] - b[0]).find(([, x, z]) => good(W, reach, x, z) && level(W, x, z, 0.5, 0.3));
    if (p) { const T = rest[n % rest.length]; curio(W, id, T, p[1], p[2], pathYaw(W, p[1], p[2]), { fill: true }); }
  }
}

/** 25, which draws nothing: who lives there (S-088), each on the very spot of the land's table F.people (js/realms/duskwick/people.js): W.npcSpots[id] = { x, z, rot, lift? }, their other places in
 *  W.spots, and the houses' doors in W.interact (`say` before act2done, `later` what it says from then on) */
function placeIslePeople(W, F) {
  const P = F.people, reach = reachNow(W), at = (id, row) => {
    const [x, z] = row.at;
    if (!row.inside && !stands(W, reach, x, z)) throw new Error(`${W.realm}: ${id} cannot stand at (${x}, ${z}) any more`);
    return { x: r3(x), z: r3(z), rot: r4(toward(x, z, row.faces)), ...(row.lift ? { lift: row.lift } : null) };
  };
  if (!P) return;
  for (const id in P.spots) W.npcSpots[id] = at(id, P.spots[id]);
  for (const id in P.also) (W.spots = W.spots || []).push({ id: `${W.realm}:spot-${id}`, ...at(id, P.also[id]) });   // (`inside`: behind a wall, where nobody gets to: heard, not seen)
  for (const d of P.doors) {
    const yaw = toward(d.x, d.z, d.toward), [x, z] = ahead(d.x, d.z, yaw, d.out), say = `cc.door.${d.id.toLowerCase()}.`;
    W.addInteract('door', r3(x), r3(z), { house: d.id, say: say + '1', later: { when: 'flag:act2done', say: say + '2' }, r: 1.5, h: 2.2 });
  }
}

/** the passes in the order they run: [name (spelt out: the Pages build shortens a function's own), its number c in the stream (atlas-isles.md#passes), itself]. S-086b's come after S-086a's, whatever
 *  their number: an acorn lies under the root-gate, a log behind the star door, and nothing that stood already has to move for them. A fourth field: the stream's factor, where it is not the finds' 71 */
export const PASSES = [['placeIsleBenches', 1, placeIsleBenches], ['placeIsleChests', 3, placeIsleChests], ['placeIsleKeepsakes', 5, placeIsleKeepsakes],
  ['placeIsleHollowDoors', 15, placeIsleHollowDoors], ['placeIsleRootGate', 17, placeIsleRootGate], ['placeIsleGates', 23, placeIsleGates],
  ['placeIsleAcorns', 7, placeIsleAcorns], ['placeIsleVistas', 9, placeIsleVistas], ['placeIsleBottle', 11, placeIsleBottle], ['placeIsleLogs', 13, placeIsleLogs], ['placeIsleSites', 19, placeIsleSites], ['placeIsleCurios', 21, placeIsleCurios], ['placeIslePeople', 25, placeIslePeople], ['placeIsleFill', 29, placeIsleFill],
  ['placeIsleStories', 7, placeIsleStories, 73]];

/** lay finds table F on land W. o.<pass name> === false leaves that pass out */
export function isleFinds(W, F, o = {}) {
  W._post = null;
  W.postReach();   // (the recipe's own walk grid, which every pass stamps the finds so far into)
  for (const [name, c, pass, k = 71] of PASSES) if (o[name] !== false) pass(W, F, new RNG(W.seed * k + c));
  W._post = null;
  Object.assign(_made, { W: null, n: -1, list: [] });   // (no world is kept alive by it)
}
