// What Duskwick's story puts on the finished land (S-091b; docs/roadmap/bible/story.md#set-pieces). Pure data; js/realms/isle-finds.js placeIsleStories lays it, js/lamps-mod.js brings it to life.
//  LAMPS, the eight stilt lamps of the Lamp Round, W.storyMarks `duskwick:lamp-<n>`, in the order of the walk from the jetty: at: where the post stands, on a deck by its rail; near: the
//    step's own point (steps/M09-M12.md S-091b), of which that is the nearest spot by a rail; post: the lamp that stands there already (the jetty's, S-084b) and is this one; wakes: the
//    two moths whose spots (js/realms/duskwick/people.js) are nearest, but for the first lamp, which leaves Taper to the second: five of the eight wake somebody new in the order of the walk, and at the others somebody who is awake is glad.
//  LONG_DOOR: Granny Wick's, at the Long House's round end (js/realms/props/duskwick-landmarks.js): shut until all eight burn.
//  AWAKE: the condition that a moth is awake again: one of its lamps burns, or all of them do (the one far off in the hot pool wakes with the last).
export const LAMPS = [
  { n: 1, at: [-10.3, 97.45], near: [-8, 98], post: 'duskwick:jetty-lamp', wakes: ['dimmity'] },
  { n: 2, at: [-21.6, 92.3], near: [-20, 92], wakes: ['taper', 'dimmity'] },
  { n: 3, at: [-29.6, 88.85], near: [-30, 84], wakes: ['1', 'taper'] },
  { n: 4, at: [-21.55, 78.45], near: [-22, 74], wakes: ['taper', 'dimmity'] },
  { n: 5, at: [-6.85, 72], near: [-6, 72], wakes: ['mallow', 'taper'] },
  { n: 6, at: [5.55, 78.45], near: [8, 78], wakes: ['dimmity', 'taper'] },
  { n: 7, at: [14, 91.05], near: [14, 90], wakes: ['2', 'dimmity'] },
  { n: 8, at: [-36.3, 100.5], near: [-34, 104], wakes: ['1', 'taper'] },
];
export const LONG_DOOR = { x: -34, z: 101.38 };
/** the flag of lamp n */
export const lampFlag = (n) => 'cc.lamp' + n;
/** the condition under which the Wickling `id` (without `wickling_`) is awake */
export const awake = (id) => ({ any: [...LAMPS.filter((l) => l.wakes.includes(id)).map((l) => 'flag:' + lampFlag(l.n)), 'flag:cc.lampRound'] });
