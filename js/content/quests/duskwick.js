// Duskwick's quests (S-091; docs/roadmap/bible/story.md#ch8, steps/M09-M12.md R1). Registered by js/quests.js at import; the text is js/text/en/quests.js.
//  mq-ch8: chapter 8. It starts by itself as chapter 7 ends (flag ch7), in an older save as it goes on. No step names an event (`on`): Pip may knock at the
//    Tower, or have been up its stair, before he has met Granny Wick, and what he has done already must not be asked of him again, nor wait for an event that is over.
//    Before `meet` comes the Lamp Round (S-091b: the step's `before`, js/quests.js): Wickhaven's eight stilt lamps, each pointed at while it is the nearest that is cold (W.lampNext, js/lamps-mod.js).
//    Its `minutes` are what it takes at the playtime model's own rates, not the 15-25 of the plan (story.md decision 40): the 160 m from lamp to lamp, and seven talks: Flick's two, and one with each moth who wakes.
//    From the other isle the line points at the way there, the jetty (js/realms/route.js).
import { hint, stepAt } from '../quest-steps.js';

const step = (id, target, done, more = null) => ({ id, text: `qt.mq-ch8.${id}`, obj: `qt.mq-ch8.${id}.obj`, short: `qt.mq-ch8.${id}.short`, target, done, hint: hint('mq-ch8', id), ...more });
const ROUND = { id: 'lampround', until: 'flag:cc.lampRound', minutes: 8, text: 'qt.ch8.lamps', obj: 'qt.ch8.lamps.obj', short: 'qt.ch8.lamps.short', vars: ['stiltLamps'], target: { anchor: 'lampNext' }, hint: ['ht.ch8.lamps.n', 'ht.ch8.lamps.a'] };

const QUESTS = [
  {
    id: 'mq-ch8', n: 8, kind: 'main', realm: 'duskwick', title: 'qt.mq-ch8.title', owner: 'wick', start: 'flag:ch7',
    steps: [
      step('arrive', { realm: 'duskwick' }, 'realm:duskwick.visited'),
      step('meet', { npc: 'wick' }, 'flag:scene:ch8-granny', { before: [ROUND] }),     // (js/content/scenes/duskwick.js)
      step('door', [121, -119], 'flag:towerKnocked'),   // the Tower's door (js/realms/duskwick/tower.js)
      step('stair', { site: 'towerF4' }, 'flag:thiefSeen'),       // (the scene ch8-thief)
      step('report', { npc: 'wick' }, 'flag:seen:cc.wick.report'),   // (js/content/dialogue/duskwick.js)
    ],
    reward: [], set: ['set:ch8'], journal: null,
  },
];
export default QUESTS;
/** the condition that quest `id` of this table has come to its step `step`, or past it */
export const atStep = (id, name) => stepAt(QUESTS, id, name);
