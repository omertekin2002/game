// What the home sky shows, by save state and hour (atlas-home#sky; S-011b). Pure: no three, no DOM, so the rules run
// under `bun test` (tests/sky.test.js). js/sky.js draws what these decide; later atlas-home#sky rows extend this module.
//  - The day counter: S.flags['clock.day'] (a counter flag, save v7: no save bump), +1 each time the running clock
//    passes 05:00 (game.js step). A New Game starts at 0, so its first night is day 0. Debug jumps (G.debug.setTime,
//    the N key) do not count; G.debug.day(n) sets it.
//  - Mote's light: one small light crossing the north-east sky-isle card on one night in three, from the first night,
//    until II.M names Mote (S-128 takes over with its own rule) or the main ending.

export const DAY_FLAG = 'clock.day';
export const DAY_ROLL = 5;   // the hour a new day starts

/** the day index (0 on a New Game) */
export function dayIndex(S) {
  const v = S && S.flags ? S.flags[DAY_FLAG] : 0;
  return Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
}

/** the running clock moved from hour h0 to h1 (0..24, wrapping at 24; a step is always < 24 h): count each 05:00 it
 *  passed (h0 < 5 ≤ h1, across the wrap too) into S.flags['clock.day'] → the days added (0 or 1 in play) */
export function rollDay(S, h0, h1) {
  const dh = (((h1 - h0) % 24) + 24) % 24;
  const n = Math.floor((h0 + dh - DAY_ROLL) / 24) - Math.floor((h0 - DAY_ROLL) / 24);
  if (n > 0 && S && S.flags) S.flags[DAY_FLAG] = dayIndex(S) + n;
  return n;
}

/** night for the light: 21:00 to 04:00 */
export const moteNight = (hour) => hour >= 21 || hour < 4;

/** Mote's light shows now: at night, on one night in three (day 0 included), until Mote is named or the main ending.
 *  The night after midnight belongs to the day that began at 05:00 the morning before, so a whole night shares one
 *  day index (21:00–24:00 and 00:00–04:00 of the same night read the same day) */
export function moteLightOn(S, hour) {
  const F = (S && S.flags) || {};
  if (F.moteNamed || F.mainEnding) return false;
  return moteNight(hour) && dayIndex(S) % 3 === 0;
}

/** the light's path on the sky-isle card: waypoints in card-local units (0..1 across, 0..1 up from the card's bottom
 *  edge, on the island's rim), speed in card widths per second (one crossing ≈ 22 s), a pause at each end, then back;
 *  size: the quad's width (m, at the card's distance); tint: the glow's outer colour */
export const MOTE_LIGHT = { waypoints: [[0.18, 0.62], [0.50, 0.70], [0.82, 0.60]], speed: 0.03, pause: 60, fade: 2, size: 6, tint: '#fff0b0' };

const segLen = (W) => W.slice(1).map((p, i) => Math.hypot(p[0] - W[i][0], p[1] - W[i][1]));
/** seconds for one crossing */
export function moteCrossing(M = MOTE_LIGHT) { return segLen(M.waypoints).reduce((a, b) => a + b, 0) / M.speed; }

/** where the light is `t` seconds after the night window opened → [x, y] in card units. It starts at the first
 *  waypoint, crosses, waits `pause` s at the far end, crosses back, waits, and so on */
export function motePos(t, M = MOTE_LIGHT, out = [0, 0]) {
  const W = M.waypoints, L = segLen(W), total = L.reduce((a, b) => a + b, 0), T = total / M.speed;
  const period = 2 * (T + M.pause), k = ((t % period) + period) % period;
  let f;                                    // 0..1 along the path from the first waypoint
  if (k < T) f = k / T;
  else if (k < T + M.pause) f = 1;
  else if (k < 2 * T + M.pause) f = 1 - (k - T - M.pause) / T;
  else f = 0;
  let d = f * total, i = 0;
  while (i < L.length - 1 && d > L[i]) { d -= L[i]; i++; }
  const u = L[i] > 0 ? Math.min(1, d / L[i]) : 0, A = W[i], B = W[i + 1];
  out[0] = A[0] + (B[0] - A[0]) * u; out[1] = A[1] + (B[1] - A[1]) * u;
  return out;
}

// ---- the shipped home sky (moved here from js/sky.js for S-027, values unchanged; js/sky.js re-exports them)
// hour, sky top, horizon, sun colour, sun intensity, hemi sky, hemi ground, hemi intensity (the fog colour is derived)
export const KEYS = [
  [0.0, 0x1c2a63, 0x3d4c8f, 0x9fb4ff, 0.6, 0x5f70bf, 0x343a5c, 1.3],
  [4.8, 0x1c2a63, 0x3d4c8f, 0x9fb4ff, 0.6, 0x5f70bf, 0x343a5c, 1.3],
  [6.0, 0x7a8fd8, 0xffb7c6, 0xffb48a, 1.4, 0xd6b6dd, 0x7a6670, 1.35],
  [7.6, 0x5aaef2, 0xd4f0fc, 0xfff1dc, 2.6, 0xd8ecff, 0x8a9a6a, 1.45],
  [16.4, 0x5aaef2, 0xd4f0fc, 0xfff1dc, 2.6, 0xd8ecff, 0x8a9a6a, 1.45],
  [16.9, 0x6aa6e6, 0xffe2b0, 0xffd49a, 2.3, 0xf0dcc0, 0x8a8a5a, 1.4],  // golden hour (art §5.5)
  [18.0, 0x7484cc, 0xffc890, 0xffc08a, 1.5, 0xe8ccc0, 0x7a6658, 1.35],
  [19.5, 0x2c3778, 0x6a5aa8, 0xb4a8ff, 0.75, 0x6a6ab8, 0x3a3456, 1.3],
  [24.0, 0x1c2a63, 0x3d4c8f, 0x9fb4ff, 0.6, 0x5f70bf, 0x343a5c, 1.3],
];
// cloud tint by hour (art §5.3), displayed colours
export const CLOUD = [[0, 0x7d89c4], [4.8, 0x7d89c4], [5.6, 0xffdcd4], [6.8, 0xffe4dc], [7.6, 0xffffff], [16.4, 0xffffff], [16.9, 0xfff2e0],
  [17.6, 0xffd8c8], [18.6, 0xffcfc0], [19.8, 0x7d89c4], [24, 0x7d89c4]];
// the water plane's colours (js/terrain.js buildWater; the deep colour is also the far sea, js/sky.js WATER_DEEP)
export const WATER = { deep: 0x1b86c8, shallow: 0x46dcd2, foam: 0xffffff };
