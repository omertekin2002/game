// A land's finds (S-086a; docs/roadmap/bible/atlas-isles.md#passes, #conventions "Anchors"): benches, chests, keepsakes, Hollow doors, the root-gate and the
// tool gates, laid on a land its recipe has finished. No Three.js, no DOM: a recipe's postPasses() calls isleFinds(this, <its table>, o).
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
import { RNG, len2, clamp } from '../util.js';
import { shapeDist } from '../world-collide.js';
import { BENCH_FRONT, CHEST_SOLID, GATE_SOLID, KIT_SOLID, PIECE_SOLID, ROCK_SOLID } from '../world-const.js';
import { prizeIn } from '../content/prizes.js';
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
const SOLID_LISTS = ['waystones', 'chests', 'rocks', 'portals', 'rootGates', 'gates'];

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
  if (_made.W !== W || _made.n !== n) Object.assign(_made, { W, n, list: W.postSolids(SOLID_LISTS) });
  return _made.list;
}
/** is (x, z) `gap` m from every find laid so far, off its solid, and off every arrival but the one that moves with it (`own`)? */
function apart(W, x, z, gap = GAP, own = '') {
  for (const k of ['waystones', 'chests', 'secrets', 'curios', 'gates', 'rootGates', 'rocks']) for (const q of W[k] || []) if (len2(q.x - x, q.z - z) < gap) return false;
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

/** the passes in the order they run: [name (spelt out: the Pages build shortens a function's own), its number c in the stream (atlas-isles.md#passes), itself] */
export const PASSES = [['placeIsleBenches', 1, placeIsleBenches], ['placeIsleChests', 3, placeIsleChests], ['placeIsleKeepsakes', 5, placeIsleKeepsakes],
  ['placeIsleHollowDoors', 15, placeIsleHollowDoors], ['placeIsleRootGate', 17, placeIsleRootGate], ['placeIsleGates', 23, placeIsleGates]];

/** lay finds table F on land W. o.<pass name> === false leaves that pass out */
export function isleFinds(W, F, o = {}) {
  W._post = null;
  W.postReach();   // (the recipe's own walk grid, which every pass stamps the finds so far into)
  for (const [name, c, pass] of PASSES) if (o[name] !== false) pass(W, F, new RNG(W.seed * 71 + c));
  W._post = null;
  Object.assign(_made, { W: null, n: -1, list: [] });   // (no world is kept alive by it)
}
