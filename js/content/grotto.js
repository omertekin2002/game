// The well in Sprout Village and Puddle's Grotto under it (S-077; docs/roadmap/bible/side-content.md#ss-07): what the story has come to, from the save.
// Pure: no Three.js, DOM or storage. The cave is js/realms/interiors/puddles_grotto.js, what changes on the screen js/grotto-mod.js.
//  peek(S, ctx) → what a Peek into the well shows: { t (a text id), first, waves, points } or null while the well is as it always was (before the end of
//    the Interlude's Lantern, flag lanternGot: its shipped two lines). first: this Peek begins side story 7. ctx: talkCtx's { hour }.
//  frogAway(S, ctx) → is the lily pad in the well empty? By night, from the Lantern until he has his own pad again
//  WELL_ID, QUEST, PEEKED, DONE: the realm, the quest and its flags
import { test } from '../cond.js';

export const WELL_ID = 'puddles_grotto', QUEST = 'ss-07', PEEKED = 'ss07.peeked', DONE = 'ss07.done';
const NIGHT = 'tod:night';
const on = (S, k) => test(S, 'flag:' + k);

export const frogAway = (S, ctx) => !!S && on(S, 'lanternGot') && !on(S, DONE) && test(S, NIGHT, ctx);
export function peek(S, ctx) {
  if (!S || !on(S, 'lanternGot')) return null;
  if (on(S, DONE)) return { t: 'side.ss07.peek.done', first: false, waves: 2, points: false };
  const first = !on(S, PEEKED);
  return frogAway(S, ctx) ? { t: 'side.ss07.peek.night', first, waves: 0, points: false } : { t: 'side.ss07.peek', first, waves: 1, points: true };
}
