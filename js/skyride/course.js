// The Bellwind circuit. The flight, chime tests and replay all use distance
// along a fixed route, independent of camera settings, frame rate and boost.
// No contact with the gameplay world, so no terrain generation or save changes.
import * as THREE from 'three';
import { clamp, smoothstep, lerp, damp, angDiff } from '../util.js';

export const BELL = { x: 4.08, z: 5.07 };
const PERCH = { x: 4.7, z: 7.5, height: 3.92 };
export const LIMIT = { side: 6.2, up: 3.8 };
export const RADIUS = 3.18;
export const LAUNCH = 1.34;
export const BEST = 'skyride.best';
const RESPONSE = 8;

// The mooring is solid to Pip, the camera and followers. A resident island
// can be revisited or rebuilt without a fresh generation.
export function installBell(W) {
  const prior = W.colliders.find(c => c.kind === 'skybell');
  if (prior) return prior;
  // The parade route changes with the seed. Give its lanterns first pick
  // of the plaza and leave a clear approach from the south.
  const spots = [BELL, { x: 3.13, z: 5.01 }, { x: 5.97, z: 5.45 }, { x: 3.94, z: 7.78 }];
  const site = spots.find(p => W.lanterns.every(l => Math.hypot(p.x - l.x, p.z - l.z) > 1.86)) || BELL;
  const y = W.ground(site.x, site.z);
  return W.addDynamicCollider({
    ...site, y, kind: 'skybell', shape: 'circle', r: 0.67, rEye: 0.762,
    y0: y, y1: y + 2.32, camTop: y + 2.31, fixed: true,
  });
}

// Chime offsets in the moving frame. Two on the home line, then banks, dives
// and climbs. Every ring can be reached at full speed without a perfect line.
const chimes = [
  [0, 0], [1.9, 0.3], [4.6, 0.9], [1, -2.4], [-4.4, -1.5], [-4.1, 1.6],
  [0, 2.4], [4.6, 1.2], [2.4, -2.1], [-3.6, -2], [-4.9, 1.4], [0.5, 2.7],
  [4.9, 0.4], [1.3, -2.6], [-4.7, -1.4], [-2, 2.4], [4.2, 1.3], [0, 0],
];
export const COUNT = chimes.length;

// Lift the route over that seed's actual skyline. Cover the whole swept
// corridor, including the outer wing, at maximum downward steering. A broad
// approach to a high obstacle keeps both pitch and the camera continuous.
function clearSkyline(W, pts, metres) {
  const objects = [];
  for (const p of W.props) {
    if (p.type.startsWith('tree_')) objects.push([p.x, p.z, p.y + p.s * Math.max(7.2, 6.35 * (p.stretch || 1)), 2.65 * p.s]);
  }
  for (const p of W.landmarks) if (p.id !== 'great_tree') objects.push([p.x, p.z, p.y + p.height, 6.8]);
  for (const p of [...W.houses, W.shop]) objects.push([p.x, p.z, p.y + 5.58, 3.5]);
  for (const p of W.village?.props || []) {
    if (p.kind === 'orchard') objects.push([p.x, p.z, p.y + 5.4 * p.s, 2.65 * p.s]);
  }
  const n = pts.length - 1, heights = new Float32Array(n + 1);
  for (let i = 0; i <= n; i += 3) {
    const p = pts[i], k = smoothstep(9, 44, Math.min(i, n - i) * metres);
    const width = LIMIT.side * k + 3.65;
    let h = 0;
    for (const o of objects) {
      if ((p.x - o[0]) ** 2 + (p.z - o[1]) ** 2 <= (width + o[3]) ** 2) h = Math.max(h, o[2]);
    }
    for (let j = 0; j < 9; j++) {
      const a = j * Math.PI * 0.25, r = j === 8 ? 0 : width;
      h = Math.max(h, W.ground(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r) + 2);
    }
    h += LIMIT.up * k + 3.2;
    if (p.y >= h) continue;
    for (let j = Math.max(0, i - 145); j <= Math.min(n, i + 145); j++) {
      const d = Math.abs(i - j) * metres;
      heights[j] = Math.max(heights[j], h - (Math.sqrt(d * d + 100) - 10) * 0.42);
    }
  }
  // Smooth changes in the controlling obstacle over 8 m. The arc starts
  // and ends inside the clear space immediately over the bell.
  for (let j = 0; j <= n; j++) heights[j] = Math.max(heights[j], pts[j].y);
  for (let i = 0; i <= n; i++) {
    let h = 0;
    for (let j = -8; j <= 8; j++) h += heights[clamp(i + j, 0, n)];
    pts[i].y += Math.max(0, h / 17 - pts[i].y) * smoothstep(0, 9, Math.min(i, n - i) * metres);
  }
}

export function makeCourse(W) {
  const y = W.greatTree.y + PERCH.height, { x, z } = PERCH;
  const curve = new THREE.CatmullRomCurve3([
    [x, y, z], [4.6, 10.9, 20], [1, 19.4, 42], [-0.5, 25, 66], [-3, 21.8, 95],
    [-8, 19.7, 118], [-26, 21.2, 133], [-54, 24, 126], [-80, 21.5, 102],
    [-97, 17.9, 72], [-117, 24.9, 40], [-127, 26, 9], [-120, 20.6, -22],
    [-97, 18.8, -48], [-66, 19.9, -68], [-38, 23, -94], [-24, 27.5, -121],
    [-1, 29, -144], [28, 30.4, -145], [54, 35, -124], [69, 39, -98],
    [86, 45.6, -79], [109, 47, -71], [130, 41, -52], [130, 36, -20],
    [109, 32, 8], [83, 27, 28], [54, 26, 34], [30, 19, 26], [14, 11.1, 16], [x, y, z],
  ].map(a => new THREE.Vector3(...a)));
  curve.arcLengthDivisions = 1500;
  const length = curve.getLength(), n = Math.ceil(length * 2);
  // Pre-sample the arc once. Neighbouring tangents give a stable horizon
  // and a natural inside bank for the ray in the turns.
  const pts = curve.getSpacedPoints(n);
  clearSkyline(W, pts, length / n);
  for (let i = 0; i <= n; i++) {
    const a = pts[Math.max(i - 7, 0)], b = pts[Math.min(n, i + 7)];
    pts[i].yaw = Math.atan2(b.x - a.x, b.z - a.z);
    pts[i].pitch = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));
  }
  for (let i = 0; i <= n; i++) {
    const a = pts[Math.max(i - 11, 0)], b = pts[Math.min(n, i + 11)];
    pts[i].bank = -clamp(angDiff(a.yaw, b.yaw) * 0.89, -0.52, 0.52);
  }
  function sample(distance, side, up, out) {
    const f = clamp(distance / length, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
    const a = pts[i], b = pts[i + 1], yaw = a.yaw + angDiff(a.yaw, b.yaw) * t;
    const freedom = smoothstep(9, 44, Math.min(distance, length - distance));
    out.x = lerp(a.x, b.x, t) - Math.cos(yaw) * side * freedom;
    out.y = lerp(a.y, b.y, t) + up * freedom;
    out.z = lerp(a.z, b.z, t) + Math.sin(yaw) * side * freedom;
    out.yaw = yaw; out.bank = lerp(a.bank, b.bank, t);
    out.pitch = lerp(a.pitch, b.pitch, t);
    return out;
  }
  const gates = chimes.map(([side, up], i) => {
    const dist = lerp(51, length - 52, i / (COUNT - 1));
    return sample(dist, side, up, { side, up, i, dist });
  });
  return { length, gates, sample };
}

export function newFlight() {
  return { time: 0, distance: 0, side: 0, up: 0, speed: 0, boost: 0, vx: 0, vy: 0,
    next: 0, score: 0, streak: 0, hits: [], done: false };
}

// The camera looks around corners, so screen position alone can suggest
// the wrong input. Point in stick space. Allow for how far the ray will
// coast after release. Once the flight will clear the rim, ring the bell.
export function steeringCue(f, gate) {
  if (!gate) return null;
  const time = (gate.dist - f.distance) / Math.max(1, f.speed);
  const coast = (1 - Math.exp(-RESPONSE * time)) / RESPONSE;
  const dx = gate.side - clamp(f.side + f.vx * coast, -LIMIT.side, LIMIT.side);
  const dy = gate.up - clamp(f.up + f.vy * coast, -LIMIT.up, LIMIT.up);
  return Math.hypot(dx, dy) > RADIUS - 0.24 ? Math.atan2(dx, dy) : null;
}

/** Fixed-step dynamics. Stick release coasts to a halt and holds the lane.
 * Test the exact gate crossing along the segment, even at maximum speed. */
export function advance(f, course, dt, stick, boost) {
  if (f.done) return;
  f.time += dt;
  if (f.time < LAUNCH) return;
  const remain = course.length - f.distance;
  const cruise = smoothstep(1.5, 3.4, f.time) * smoothstep(1, 46, remain);
  f.boost = damp(f.boost, boost ? cruise : 0, 5, dt);
  f.speed = (6.3 + 7.4 * cruise + f.boost * 7.5) * smoothstep(LAUNCH, 2.32, f.time);
  f.vx = damp(f.vx, stick.x * 8.8, RESPONSE, dt);
  f.vy = damp(f.vy, stick.y * 6.8, RESPONSE, dt);
  const ds = dt * f.speed, g = course.gates[f.next];
  const u = f.side, v = f.up;
  f.side = clamp(u + f.vx * dt, -LIMIT.side, LIMIT.side);
  f.up = clamp(v + f.vy * dt, -LIMIT.up, LIMIT.up);
  const from = f.distance;
  f.distance = Math.min(course.length, from + ds);
  f.done = f.distance === course.length;
  if (g && f.distance >= g.dist) {
    const t = (g.dist - from) / ds;
    const hit = Math.hypot(lerp(u, f.side, t) - g.side, lerp(v, f.up, t) - g.up) <= RADIUS;
    f.hits.push(hit);
    f.next++;
    if (hit) { f.score++; f.streak++; }
    else f.streak = 0;
    return { gate: g, hit };
  }
}
