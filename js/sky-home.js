// What the home sky shows, by save state and hour (atlas-home#sky; S-011b). Pure: no three, no DOM, so the rules run
// under `bun test` (tests/sky.test.js, tests/sky-home.test.js). js/sky.js draws what these decide; later atlas-home#sky rows
// extend this module.
//  - The day counter: S.flags['clock.day'] (a counter flag, save v7: no save bump), +1 each time the running clock
//    passes 05:00 (game.js step). A New Game starts at 0, so its first night is day 0. Debug jumps (G.debug.setTime,
//    the N key) do not count; G.debug.day(n) sets it.
//  - Mote's light: one small light crossing the north-east sky-isle card on one night in three, from the first night,
//    until II.M names Mote (S-128 takes over with its own rule) or the main ending.
//  - SKY_HOME (S-064): the six isles on the horizon at their true bearings, which two are still in the mist, and the windows
//    that are lit there from dusk to dawn: before Wenna wakes the four near isles' lights burn, from I.6 on only a kindled
//    beacon's (or a set Stair Stone's) do.
//  - SKY_TABLES (S-091): the same for the sky of each isle, by realm: which cards stand where, seen from there. A realm without a row (a house has
//    no sky, the garden isle and the test lands keep home's) shows home's cards with their windows dark.
import { test } from './cond.js';
import { clamp, smoothstep } from './util.js';
export { CLOUD, KEYS, WATER } from './sky-keys.js';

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

// ---------------------------------------------------------------- the isles on the horizon (S-064)
/** a compass bearing (degrees clockwise from north, north = -z) → the sky's az (rad from +z toward +x) */
export const azOf = (deg) => Math.PI - (deg * Math.PI) / 180;
const isle = (key, land, deg, w, windows, lit, fogUntil = null) => ({ key, land, deg, az: azOf(deg), w, windows, lit, fogUntil });
const near = (land) => ({ any: ['!flag:wennaAwake', 'flag:beacon:' + land] });
/** every card stands R m out with its bottom edge at y. `cards`: key (assets/manifest.js billboards), land, deg / az, w (m; the
 *  height follows from the painting), windows: [u, v, size] measured on the painting (u from its left, v from its top,
 *  size × w), lit: when they burn at night, fogUntil: a pale shape in the mist until this holds (both js/cond.js
 *  conditions). haze / hazeFog: how much of the sky's colour a clear and a misty card take; tint: the windows' light;
 *  dusk: the night factor (js/sky.js nightAmount) over which they come on; inFront: how far before their card they hang (m) */
export const SKY_HOME = {
  R: 760, y: 0, haze: 0.5, hazeFog: 0.95, tint: '#ffd98a', dusk: [0.35, 0.65], inFront: 2,
  cards: [
    // Pinewhistle at 330° and not 337.5°: clear of the line from the plaza to the Great Tree (north)
    isle('horizon_isle_a', 'pinewhistle', 330, 190, [[0.52, 0.30, 0.03], [0.55, 0.42, 0.03], [0.50, 0.55, 0.03]], near('pinewhistle')),   // the old pine's knot-holes
    isle('horizon_isle_b', 'archwater', 112.5, 165, [[0.53, 0.36, 0.05]], near('archwater')),                                            // the arch's keystone
    isle('horizon_isle_c', 'duskwick', 157.5, 140, [[0.69, 0.32, 0.04], [0.30, 0.70, 0.02], [0.42, 0.72, 0.02]], near('duskwick')),      // the Tower, then Wickhaven
    isle('horizon_isle_d', 'threemills', 247.5, 190, [[0.37, 0.43, 0.03], [0.49, 0.30, 0.03], [0.63, 0.43, 0.03]], near('threemills')),  // a window a mill
    isle('horizon_isle_e', 'kettle', 67.5, 165, [[0.36, 0.89, 0.06], [0.68, 0.31, 0.04]], 'flag:stone:kettle', 'flag:act2done'),         // the forge, the spout
    isle('horizon_isle_f', 'saltglass', 202.5, 210, [[0.63, 0.57, 0.03]], 'flag:stone:saltglass', 'flag:act2done'),                      // the Academy's bell tower
  ],
};

/** from Duskwick (atlas-isles.md#horizon): home with the Great Tree north-north-west, Archwater and Threemills; Pinewhistle lies behind home. An isle's windows are the
 *  same ones by the same rule from everywhere; the Tree's crown glows once the first lantern hangs in it (S-106) */
const from = (land, deg, w = null) => { const c = SKY_HOME.cards.find((q) => q.land === land); return { ...c, deg, az: azOf(deg), w: w ?? c.w }; };
export const SKY_TABLES = {
  home: SKY_HOME,
  duskwick: { ...SKY_HOME, cards: [isle('horizon_home', 'home', 337.5, 200, [[0.50, 0.22, 0.05]], 'lanterns>=1'), from('archwater', 45), from('threemills', 292.5)] },
};

/** is this card still in the mist for save S, and the haze it takes → { haze, fogged } */
export function cardState(S, card) {
  const fogged = card.fogUntil !== null && !test(S, card.fogUntil);
  return { haze: fogged ? SKY_HOME.hazeFog : SKY_HOME.haze, fogged };
}
/** do this card's windows burn at night for save S? */
export const windowLit = (S, card) => test(S, card.lit);
/** the light (0..1) of this card's windows: night = js/sky.js nightAmount (0 by day, 1 at night); winT[card.key] (0..1), when a
 *  scene has set it, stands in for the save's rule */
export function windowAlpha(S, card, night, winT = {}) {
  const k = smoothstep(SKY_HOME.dusk[0], SKY_HOME.dusk[1], night);
  if (k <= 0) return 0;
  const t = winT[card.key];
  return k * (t != null ? clamp(t, 0, 1) : windowLit(S, card) ? 1 : 0);
}
