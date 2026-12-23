// What Wenna says (S-065; docs/roadmap/bible/story.md#wenna-lines, cast.md#wenna). Pure: no Three.js, DOM or storage, so
// `bun test` covers it. Awake (flag:wennaAwake), the Great Tree answers a Talk at the pedestal (js/interact.js talkWenna)
// with one line for where the story stands, in her own dialogue frame (js/ui.js say, frame 'wenna').
//  WENNA_STAGES: the stages in story order; the current one is the LAST whose `when` holds. S-171, S-260 and S-291 append
//    S4-S14; the lines are the texts home.wenna.w<n> (js/text/en/home.js).
//  wennaPick(S, last) → { line, stage } or null while she sleeps: the stage's first line not heard yet, then its lines in
//    turn by the Talks counted in flag wennaLine. last: the line she said just before (runtime): the turn never gives the
//    same line twice running. A line of an earlier stage is never said again; the Lore tab keeps it (wennaHeard).
//  wennaTold(S, line): one Talk's effects, once its last box closes (inc:wennaLine, set:seen:wenna.<line>).
//  wennaNight(S, hour) → the number of the game night at that hour, null by day: the first Talk of a night opens with
//    home.wenna.night (cast.md: talking at night wakes her).
//  wennaName(S, named) → her name plate: "The Great Tree" until she is awake or a scene has named her (I.6, S-066).
import { apply, test } from '../cond.js';
import { DAY_ROLL, dayIndex } from '../sky-home.js';
import { has, t } from '../text/index.js';

export const WENNA_STAGES = [
  { id: 'S1', when: 'flag:wennaAwake', lines: ['w1', 'w2', 'w3', 'w4'] },
  { id: 'S2', when: 'flag:lanternGot', lines: ['w5', 'w6', 'w7', 'w8'] },
  { id: 'S3', when: 'flag:ch8', lines: ['w9', 'w10', 'w11', 'w12'] },
];
/** her night: from 21:00 to 06:00 */
export const WENNA_NIGHT = { from: 21, to: 6 };

/** a line's text id, and the flag that says it was heard */
export const wennaText = (line) => 'home.wenna.' + line;
export const wennaSeen = (line) => 'seen:wenna.' + line;
const heard = (S, line) => !!(S.flags && S.flags[wennaSeen(line)]);

export function wennaPick(S, last = null) {
  let stage = null;
  if (test(S || {}, 'flag:wennaAwake')) for (const s of WENNA_STAGES) if (test(S, s.when)) stage = s;
  if (!stage) return null;
  const L = stage.lines;
  let line = L.find((l) => !heard(S, l));
  if (!line) {
    const i = Math.max(0, Math.floor(+S.flags.wennaLine || 0)) % L.length;
    line = L[i] === last ? L[(i + 1) % L.length] : L[i];
  }
  return { line, stage: stage.id };
}
/** → the events of js/cond.js apply. Mutates S */
export const wennaTold = (S, line) => apply(S, ['inc:wennaLine', 'set:' + wennaSeen(line)]);
/** every line heard, in number order: ['w1', 'w5', ...] */
export function wennaHeard(S) {
  const n = (l) => +l.slice(1);
  return Object.keys((S && S.flags) || {}).map((k) => /^seen:wenna\.(w\d+)$/.exec(k)).filter((m) => m && S.flags[m[0]] && has(wennaText(m[1])))
    .map((m) => m[1]).sort((a, b) => n(a) - n(b));
}
/** the running clock's day (js/sky-home.js, +1 at 05:00) numbers the night: 05:00 to 06:00 still belongs to the one before */
export function wennaNight(S, hour) {
  if (hour >= WENNA_NIGHT.from || hour < DAY_ROLL) return dayIndex(S);
  return hour < WENNA_NIGHT.to ? dayIndex(S) - 1 : null;
}
export const wennaName = (S, named = false) => t(named || test(S || {}, 'flag:wennaAwake') ? 'home.wenna.name' : 'home.wenna.tree');
