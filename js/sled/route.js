// Where the sled run goes (S-158a; docs/roadmap/bible/atlas-home.md#courses, `home:course-sled`; world.js placeCourses).
// Pure and without random draws. The run is the smoothest long way down the island's Peaks that Pip can really ride:
//  - it starts on the highest clear ground outside the Peaks arena's mouth (its ring and the 5 m round it stay clear). The
//    atlas started it at the highest reachable cell within 25 m of (125, 0), but there is no ride from there: that ledge
//    is walled in by cliffs, and from the shore below them at most 110 m of beach descends;
//  - every point is dry, walkable, reached from the spawn, off the bridges, CLEAR m from anything solid and clear of what
//    the earlier passes placed, and never climbs more than NOISE m above the lowest point before it;
//  - it is LEN m or a little more, then RUNOUT m to glide to a stop past the finish.
// A search in layers of STEP m: each layer holds the cheapest way to each place and heading (a tight squeeze between trees
// or cliffs, a bump and a turn cost something, a squeeze at a gate or before the finish a lot), so the ride keeps to open
// ground where there is any. sledSides then says how wide the snow may lie: never where Pip would hit something.
import { shapeDist } from '../world-collide.js';
import { clamp, len2, TAU } from '../util.js';
import { SLED, makeRun, placeAt } from './ride.js';

export const LEN = 120, RUNOUT = 6, CLEAR = 1.1, NOISE = 0.6, GATES = 8;
export const OPEN = 1.45, REACH = 1;       // m: what is free to either side of the line within REACH m of a gate and over the last LAST m
export const LAST = 4, BODY = 0.4;         // … ; m: Pip and a hand's breadth, kept between the snow's edge and anything solid
export const gateAt = (i) => (LEN * (i + 1)) / (GATES + 1);
const STEP = 2, HEADS = 32, TURN = 2;      // m per layer; headings; how many of them it may turn per layer (22.5° in 2 m)
const EASY = 2.4, SEP = 7, BUMP = 20;      // m: clearance that costs nothing; how far the run keeps from itself; the price of a bump (per m²)
const TIGHT = 2, SHUT = 40, WIDE = 2;      // the price of a squeeze (per m²), and of one at a gate or the finish (per m under WIDE)
const SOFT = 0.981;                        // how much shorter the line is once its corners are rounded off (to know where the gates will stand)
const CELL = 0.5, KEY = 1.5, BOX = [70, 100, 45];   // m: the clearance grid; places per m a layer tells apart; the grid's reach west / east, north and south of the arena
const RINGS = [0.6, 0.9, 1.2, 1.5, 1.8, 2.1];   // m: where round a point a cliff is looked for
const SIN = Array.from({ length: HEADS }, (_, i) => Math.sin((i / HEADS) * TAU)), COS = Array.from({ length: HEADS }, (_, i) => Math.cos((i / HEADS) * TAU));

/** world W's run as points { x, z } every 1 m (rounded to 0.001 m), or null when the island has none. avoid: earlier
 *  passes' items { x, z, r } to stay clear of; reach: the grid of cells Pip can walk to */
export function sledRoute(W, reach, avoid = []) {
  const a = W.arenas && W.arenas.peaks;
  if (!a) return null;
  // how far the nearest solid is, up to EASY m, on a grid of CELL m over the Peaks (0 where the run may not go): every
  // collider stamps the cells round it, then the ground's own rules close the rest as the search first asks for them
  const gx = Math.floor(a.x - BOX[0]), gz = Math.floor(a.z - BOX[1]), nx = BOX[0] * 1.5 / CELL, nz = (BOX[1] + BOX[2]) / CELL;
  const grid = new Float32Array(nx * nz).fill(EASY), seen = new Uint8Array(nx * nz);
  for (const c of W.colliders) {
    const e = (c.shape === 'obb' || c.hx ? Math.hypot(c.hx || 0, c.hz || 0) : c.r || 0) + EASY;
    const i0 = Math.max(0, Math.ceil((c.x - e - gx) / CELL)), i1 = Math.min(nx - 1, Math.floor((c.x + e - gx) / CELL));
    const j0 = Math.max(0, Math.ceil((c.z - e - gz) / CELL)), j1 = Math.min(nz - 1, Math.floor((c.z + e - gz) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = shapeDist(c, gx + i * CELL, gz + j * CELL), k = j * nx + i;
      if (d < grid[k]) grid[k] = d;
    }
  }
  // walkable at the point and just round it: a sliver of cliff no wider than a step would stop the tray dead
  const even = (x, z) => W.walkable(x, z) && W.walkable(x - 0.3, z) && W.walkable(x + 0.3, z) && W.walkable(x, z - 0.3) && W.walkable(x, z + 0.3);
  const room = (x, z) => {
    const i = Math.round((x - gx) / CELL), j = Math.round((z - gz) / CELL);
    if (i < 0 || j < 0 || i >= nx || j >= nz) return 0;
    const k = j * nx + i;
    if (!seen[k]) {
      seen[k] = 1;
      const px = gx + i * CELL, pz = gz + j * CELL;
      if (grid[k] < CLEAR || !(W.hAt(px, pz) > 0.3 && even(px, pz) && W.isReached(reach, px, pz, false) && len2(px - a.x, pz - a.z) > a.r + 5
        && W.bridgeAt(px, pz) === null && !avoid.some((q) => len2(q.x - px, q.z - pz) < q.r))) grid[k] = 0;
      else {   // a cliff or the water's edge is as much in the way as a tree (but only a price, not a bar)
        const cliff = RINGS.find((r) => { for (let q = 0; q < HEADS; q += 4) if (!W.walkable(px + SIN[q] * r, pz + COS[q] * r)) return true; return false; });
        if (cliff) grid[k] = Math.min(grid[k], cliff - 0.15);
      }
    }
    return grid[k];
  };
  // the starts: the arena's mouth, 0.2-3 m outside its margin and up to 20° to either side of the way in
  const starts = [];
  let top = -Infinity;
  for (let r = a.r + 5.2; r <= a.r + 8; r += 0.7) for (let b = -0.35; b <= 0.351; b += 0.07) {
    const x = a.x + Math.sin(a.entAng + b) * r, z = a.z + Math.cos(a.entAng + b) * r;
    if (!room(x, z)) continue;
    const h = W.hAt(x, z);
    top = Math.max(top, h);
    starts.push({ x, z, h });
  }
  // a layer keeps one way per place (KEY per m) and heading: the cheaper one. Ground kept in hand counts a little too: it
  // is ground still to ride. slot / mark: where in `next` that way is, and the layer it was written for
  const kx = Math.ceil(nx * CELL * KEY) + 1, kz = Math.ceil(nz * CELL * KEY) + 1;
  const slot = new Int32Array(kx * kz * HEADS), mark = new Uint8Array(kx * kz * HEADS);
  let layer = [], next = [], turn = 1;
  const gates = Array.from({ length: GATES }, (_, i) => gateAt(i));
  const offer = (x, z, hd, low, cost, from) => {
    const k = (Math.round((z - gz) * KEY) * kx + Math.round((x - gx) * KEY)) * HEADS + hd, rank = cost - low * 1.5;
    const o = mark[k] === turn ? next[slot[k]] : null;
    if ((o && o.rank <= rank) || crosses(from, x, z)) return;
    if (!o) { mark[k] = turn; slot[k] = next.length; }
    next[slot[k]] = { x, z, hd, low, cost, rank, from };
  };
  for (const s of starts) for (let hd = 0; hd < HEADS; hd++) {
    if (SIN[hd] * Math.sin(a.entAng) + COS[hd] * Math.cos(a.entAng) > 0.5) offer(s.x, s.z, hd, s.h, (top - s.h) * 2, null);   // away from the arena
  }
  const shut = (s) => (s > LEN - LAST && s < LEN + 1) || gates.some((g) => Math.abs(g - s) < REACH);
  for (let k = 0; k < (LEN + 2 + RUNOUT) / STEP; k++) {
    [layer, next] = [next, []];
    turn++;
    const keep = [2, 1.5, 1, 0.5].map((u) => shut((k * STEP + u) * SOFT));   // are the step's end, …, its first quarter at a gate?
    for (const s of layer) for (let t = -TURN; t <= TURN; t++) {
      const hd = (s.hd + t + HEADS) % HEADS, x = s.x + SIN[hd] * STEP, z = s.z + COS[hd] * STEP;
      const m0 = room(x, z), m1 = m0 && room((x + s.x) / 2, (z + s.z) / 2);
      const m2 = m1 && room(x * 0.75 + s.x * 0.25, z * 0.75 + s.z * 0.25), m3 = m2 && room(x * 0.25 + s.x * 0.75, z * 0.25 + s.z * 0.75);
      if (!m3) continue;
      const h = W.hAt(x, z), up = Math.max(0, h - s.low), tight = EASY - Math.min(m0, m1);
      const at = (on, m) => (on && m < WIDE ? (WIDE - m + 0.2) * SHUT : 0);
      if (up > NOISE) continue;
      offer(x, z, hd, Math.min(s.low, h), s.cost + tight * tight * TIGHT + at(keep[0], m0) + at(keep[1], m2) + at(keep[2], m1) + at(keep[3], m3) + up * up * BUMP + Math.abs(t) * 0.12, s);
    }
    if (!next.length) return null;
  }
  // the cheapest few, until one is good as it will be stored; with no line whose gates are all open, one that can be ridden
  next.sort((p, q) => p.cost - q.cost);
  let spare = null;
  for (const end of next.slice(0, 4)) {
    const pts = [];
    for (let s = end; s; s = s.from) pts.push({ x: s.x, z: s.z });
    const line = resample(soften(pts.reverse()));
    if (line.length <= LEN + 2 || !rideable(W, line)) continue;
    if (gatesOpen(W, line)) return line;
    spare = spare || line;
  }
  return spare;
}
/** the free ground to the left and right of the line at s, up to `max` m: out to the first solid or cliff */
export function freeAt(W, run, s, max = SLED.half + BODY) {
  const p = {};
  return [-1, 1].map((side) => {
    for (let d = 0.1; d < max; d += 0.1) {
      placeAt(run, s, side * d, p);
      if (!W.walkable(p.x, p.z) || W.collidersSome(p.x, p.z, 0.5, (c) => shapeDist(c, p.x, p.z) < 0.05)) return d - 0.1;
    }
    return max;
  });
}
/** can every gate be ridden through from pole to pole, and the last metres before the finish? */
export function gatesOpen(W, line) {
  const run = makeRun(line, LEN, () => 0), open = (a, b) => { for (let s = a; s <= b; s += 0.25) if (Math.min(...freeAt(W, run, s, OPEN + 0.2)) < OPEN) return false; return true; };
  return open(LEN - LAST, LEN) && Array.from({ length: GATES }, (_, i) => gateAt(i)).every((s) => open(s - REACH, s + REACH));
}
/** how far the snow reaches to the left and right of the line at each metre 0 … LEN, [[left, right]] (m): SLED.half, less
 *  where that would take Pip into something, narrowing over a few metres. On the snow nothing is in the way */
export function sledSides(W, run) {
  const free = Array.from({ length: LEN * 2 + 1 }, (_, i) => freeAt(W, run, i / 2)), out = [];
  for (let s = 0; s <= LEN; s++) {
    out.push([0, 1].map((k) => {
      let w = SLED.half;
      for (let i = Math.max(0, s * 2 - 12); i <= Math.min(LEN * 2, s * 2 + 12); i++) w = Math.min(w, free[i][k] - BODY + Math.max(0, Math.abs(i / 2 - s) - 1) * 0.35);
      return +clamp(w, 0.3, SLED.half).toFixed(2);
    }));
  }
  return out;
}
/** rounding the corners off may not have brought the line up against something: checked every 0.25 m, as it is stored */
function rideable(W, line) {
  let low = Infinity;
  for (let i = 0; i < line.length - 1; i++) for (let u = 0; u < 1; u += 0.25) {
    const x = line[i].x + (line[i + 1].x - line[i].x) * u, z = line[i].z + (line[i + 1].z - line[i].z) * u, h = W.hAt(x, z);
    low = Math.min(low, h);
    if (!W.walkable(x, z) || h > low + NOISE + 0.1 || W.collidersNear(x, z, 0.8, (c) => shapeDist(c, x, z) < 0.8).length) return false;
  }
  return true;
}

/** would the run come back to itself here? */
function crosses(s, x, z) {
  let n = 0;
  for (let q = s; q; q = q.from) if (++n > 6 && (q.x - x) ** 2 + (q.z - z) ** 2 < SEP * SEP) return true;
  return false;
}
/** round the corners off (the ends stay) */
const soften = (p) => p.map((q, i) => (i && i < p.length - 1 ? { x: (p[i - 1].x + 2 * q.x + p[i + 1].x) / 4, z: (p[i - 1].z + 2 * q.z + p[i + 1].z) / 4 } : q));
/** the same line as points 1 m apart */
function resample(p) {
  const out = [], r3 = (v) => +v.toFixed(3);
  let i = 0, from = 0;
  for (let s = 0; ; s++) {
    let l = len2(p[i + 1].x - p[i].x, p[i + 1].z - p[i].z);
    while (s > from + l) {
      from += l;
      if (++i >= p.length - 1) return out;
      l = len2(p[i + 1].x - p[i].x, p[i + 1].z - p[i].z);
    }
    const u = (s - from) / l;
    out.push({ x: r3(p[i].x + (p[i + 1].x - p[i].x) * u), z: r3(p[i].z + (p[i + 1].z - p[i].z) * u) });
  }
}
