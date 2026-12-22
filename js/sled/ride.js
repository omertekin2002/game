// The sled ride (S-158a; docs/roadmap/bible/side-content.md#act-sledding). Pure: no Three.js, DOM or storage. A ride lives
// in the run's own coordinates: s, how far down the line (m), and d, how far to its right (m). js/sled/sled.js turns them into
// Pip's place on the ground; world.js placeCourses rides each run once with careful() to find Frostbun's time, its par.
//  makeRun(line, len, hAt) → the run's shape: { len, line, slope, bend } per metre
//  newRide() → { s, d, v, speed, t, boost, next, hits, missed, done }
//  advance(ride, run, gates, dt, steer, boost) → 'gate' | 'miss' | 'finish' | null: one fixed step. steer: -1 (left) … 1
//    (right); boost: a Roll press this step
//  careful(run, gates) → { ms, missed }: the careful bot: down the middle, one push out of each gate
//  timeOf(ride) → its time in ms, missed gates included; clock(ms) → 'm:ss.t'
export const SLED = {
  min: 4, max: 11,        // m/s
  accel: 4,               // m/s² per unit of downhill slope
  steer: 6,               // m/s to either side
  boost: 0.4,             // s a Roll press lasts, at the run's top speed (1.5 × a roll is more than the sled can do)
  slip: 0.3, slipMax: 4.5,   // s, m/s: how far a bend throws the tray outward (speed² × bend × slip)
  half: 2, soft: 3, push: 8, // m: half the strip; past its edge by `soft` the snow pushes Pip back (m/s per m)
  gate: 1.2, near: 0.25,  // m: half a gate, and how close to a pole still counts
  late: 2000,             // ms a missed gate adds
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** the shape of a run: its line [{ x, z }] every 1 m, the finish at `len` m, the ground under it */
export function makeRun(line, len, hAt) {
  const n = line.length, at = (i) => line[clamp(i, 0, n - 1)];
  const slope = [], bend = [];
  for (let i = 0; i < n; i++) {
    const a = at(i - 1), b = at(i + 1), l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    slope.push((hAt(a.x, a.z) - hAt(b.x, b.z)) / l);
    // the turn per metre over 4 m, + to the right
    const p = at(i - 2), q = at(i), r = at(i + 2), ux = q.x - p.x, uz = q.z - p.z, vx = r.x - q.x, vz = r.z - q.z;
    const d = (Math.hypot(ux, uz) + Math.hypot(vx, vz)) / 2 || 1;
    bend.push(i < 2 || i > n - 3 ? 0 : Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz) / d);
  }
  return { len, line, slope, bend };
}
/** a per-metre list of the run, read between its points */
function along(list, s) {
  const i = clamp(Math.floor(s), 0, list.length - 2), u = clamp(s - i, 0, 1);
  return list[i] + (list[i + 1] - list[i]) * u;
}
/** the place at (s, d): out = { x, z, yaw }, yaw the way down there */
export function placeAt(run, s, d, out = {}) {
  const L = run.line, i = clamp(Math.floor(s), 0, L.length - 2), u = clamp(s - i, 0, 1), a = L[i], b = L[i + 1];
  const p = L[Math.max(0, i - 1)], q = L[Math.min(L.length - 1, i + 2)];
  // the heading eases from one point to the next, so nothing turns with a jerk
  const hx = (b.x - p.x) * (1 - u) + (q.x - a.x) * u, hz = (b.z - p.z) * (1 - u) + (q.z - a.z) * u, l = Math.hypot(hx, hz) || 1;
  out.yaw = Math.atan2(hx, hz);
  out.x = a.x + (b.x - a.x) * u - (hz / l) * d;
  out.z = a.z + (b.z - a.z) * u + (hx / l) * d;
  return out;
}
/** (x, z) in the run's coordinates, looking `reach` m either way from s0 → { s, d } */
export function locate(run, x, z, s0, reach = 4, out = {}) {
  const L = run.line, lo = clamp(Math.floor(s0 - reach), 0, L.length - 2), hi = clamp(Math.ceil(s0 + reach), 0, L.length - 2);
  let best = Infinity;
  for (let i = lo; i <= hi; i++) {
    const a = L[i], b = L[i + 1], ex = b.x - a.x, ez = b.z - a.z, l = Math.hypot(ex, ez) || 1;
    const u = clamp(((x - a.x) * ex + (z - a.z) * ez) / (l * l), 0, 1), px = x - a.x - ex * u, pz = z - a.z - ez * u, dd = px * px + pz * pz;
    if (dd >= best) continue;
    best = dd; out.s = i + u; out.d = (pz * ex - px * ez) / l;
  }
  return out;
}

export const newRide = () => ({ s: 0, d: 0, v: SLED.min, speed: SLED.min, t: 0, boost: 0, next: 0, hits: [], missed: 0, done: false });

/** how fast the bend slides the tray sideways at s (m/s, + to the right) */
export function slip(run, s, speed) { return clamp(-speed * speed * along(run.bend, s) * SLED.slip, -SLED.slipMax, SLED.slipMax); }

export function advance(r, run, gates, dt, steer, boost) {
  if (r.done) return null;
  r.t += dt;
  r.boost = boost ? SLED.boost : Math.max(0, r.boost - dt);
  r.v = clamp(r.v + SLED.accel * along(run.slope, r.s) * dt, SLED.min, SLED.max);
  r.speed = r.boost > 0 ? SLED.max : r.v;
  const s0 = r.s, d0 = r.d, over = Math.max(0, Math.abs(r.d) - SLED.half - SLED.soft);
  r.d += (clamp(steer, -1, 1) * SLED.steer + slip(run, r.s, r.speed) - Math.sign(r.d) * over * SLED.push) * dt;
  r.s += r.speed * dt;
  return cross(r, run, gates, s0, d0);
}
/** the gates and the finish between s0 and r.s (one per step at most: they are metres apart) */
export function cross(r, run, gates, s0, d0) {
  const g = gates[r.next];
  if (g && r.s >= g.s) {
    const u = r.s > s0 ? clamp((g.s - s0) / (r.s - s0), 0, 1) : 1, hit = Math.abs(d0 + (r.d - d0) * u) <= SLED.gate + SLED.near;
    r.hits[r.next++] = hit;
    if (!hit) r.missed++;
    return hit ? 'gate' : 'miss';
  }
  if (r.s >= run.len) {
    r.t -= (r.s - run.len) / Math.max(r.speed, 0.1);   // the finish line itself, not the step that crossed it
    r.done = true;
    return 'finish';
  }
  return null;
}
export const timeOf = (r) => Math.round(r.t * 1000) + r.missed * SLED.late;

/** how the careful bot steers: back to the middle, leaning into the bend that would throw it out */
export function carefulSteer(r, run) { return clamp((-3 * r.d - slip(run, r.s, r.speed)) / SLED.steer, -1, 1); }
/** the careful bot's ride, Frostbun's own way down: the middle of every gate and one push out of each */
export function careful(run, gates, dt = 1 / 60) {
  const r = newRide();
  let push = false;
  for (let k = 0; k < 60 * 120 && !r.done; k++) push = advance(r, run, gates, dt, carefulSteer(r, run), push) === 'gate';
  return { ms: timeOf(r), missed: r.missed };
}

/** 'm:ss.t' */
export function clock(ms) {
  const t = Math.floor(Math.max(0, ms) / 100);
  return `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`;
}
