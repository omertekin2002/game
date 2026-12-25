// The Lamp Round's rules (S-091b; docs/roadmap/bible/story.md#set-pieces). Pure: no Three.js, DOM or storage, so `bun test` covers it. What is seen and heard of them: js/lamps-mod.js.
//  S.flags: cc.lamp<n> (n 1-8: that lamp burns), cc.lamps (how many do), cc.lampRound (the scene at the end has played, or the save was past Granny Wick before there was a round).
import { apply, test } from './cond.js';
import { atStep } from './content/quests/duskwick.js';
import { LAMPS, lampFlag } from './realms/duskwick/stories.js';
import { len2 } from './util.js';

/** take: a flame takes over (s); low: how it burns by day, of its evening's 1; eve, morn: the hours it burns up and sinks, `each` h a lamp after the one before; ease: how fast it changes (s); flare: how
 *  long a fresh flame is brighter (s); color, reach, power: its light on the planks (m); pulse: one's own swell in the scene (s), `gap` s after the one before; hear: how near he hears the evening come (m) */
export const LAMP = { take: 0.6, low: 0.42, eve: 17.4, morn: 7.2, each: 0.035, ease: 0.9, flare: 1.4, color: 0xffb765, reach: 9, power: 0.85, pulse: 1.1, gap: 0.34, hear: 45 };
export const ALL = LAMPS.length, ROUND = 'cc.lampRound';
/** the conditions that chapter 8 has come to Granny Wick, and that it is past her first word */
export const MEET = atStep('mq-ch8', 'meet'), PAST = atStep('mq-ch8', 'door');
export const flag = (S, k) => !!(S && S.flags && S.flags[k]);

/** how many of the eight burn in save S */
export const lampsLit = (S) => LAMPS.reduce((n, l) => n + flag(S, lampFlag(l.n)), 0);
/** lamp n burns from now on (effects on save S) → how many do, or 0 when it did already */
export function lightLamp(S, n) {
  if (flag(S, lampFlag(n))) return 0;
  apply(S, 'set:' + lampFlag(n));
  const k = lampsLit(S);
  apply(S, 'set:cc.lamps=' + k);
  return k;
}
/** a save that is past the step `meet` without the round (it was played before there was one): the town is lit, silently → did it change? */
export function settle(S) {
  if (!S || flag(S, ROUND) || !test(S, PAST)) return false;
  for (const l of LAMPS) apply(S, 'set:' + lampFlag(l.n));
  apply(S, ['set:cc.lamps=' + ALL, 'set:' + ROUND]);
  return true;
}
/** is the round on in save S: Pip has come, and the scene at its end has not played? */
export const roundOn = (S) => !!S && test(S, [MEET, '!' + PAST, '!flag:' + ROUND]);
/** the lamp to go to from (x, z): the nearest of `cold`; `was`, the last answer, keeps it while another is not 2 m nearer */
export function nextLamp(cold, x, z, was = null) {
  const d = (q) => len2(q.x - x, q.z - z), best = cold.reduce((a, b) => (a && d(a) <= d(b) ? a : b), null);
  return was && cold.includes(was) && d(was) < d(best) + 2 ? was : best;
}
/** how high lamp n burns at hour h: 1 from its turn in the evening until its turn in the morning, LAMP.low by day */
export const burnAt = (h, n) => (h >= LAMP.eve + (n - 1) * LAMP.each || h < LAMP.morn + (n - 1) * LAMP.each ? 1 : LAMP.low);
