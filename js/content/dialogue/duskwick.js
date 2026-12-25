// Wickhaven's dialogue (S-088; docs/roadmap/bible/cast.md#granny-wick, #flick, #the-wicklings; story.md#ch8, #act-II-reactions). js/dialogue.js registers this table at import; the text is
// js/text/en/cc.js. Everybody has one entry that always holds, so that nobody is ever without a word. Chapter 8 (S-091): her first
// word at that step is the scene ch8-granny (js/content/scenes/duskwick.js; js/interact.js talkTo starts it in place of a Talk), and what she makes of the glimpse is her report's.
import { atStep } from '../quests/duskwick.js';
import { awake } from '../../realms/duskwick/stories.js';

const W = (k) => 'cc.npc.' + k;
/** the Lamp Round is on (S-091b, js/lamps-mod.js): Flick, ahead of Pip, calls to him with the first of her lines when he has come, and with the second when half of the lamps burn; whoever talks to her after that is cheered on */
const ROUND = [atStep('mq-ch8', 'meet'), '!' + atStep('mq-ch8', 'door'), '!flag:cc.lampRound'];

export default [
  // ---- Granny Wick. The first Talk, whichever it is, is where Pip has met her: Flick looks to that
  ...[
    { id: 'cc.wick.report', when: atStep('mq-ch8', 'report'), once: true, priority: 100, lines: [W('wick.report.1'), W('wick.report.2')] },
    { id: 'cc.wick.ch8', when: ['flag:ch8', '!flag:beat:beacon1'], priority: 50, lines: [W('wick.ch8')] },
    { id: 'cc.wick.idle', when: null, priority: 20, lines: [W('wick.idle')] },
  ].map((e) => ({ npc: 'wick', set: ['set:met:wick'], ...e })),

  // ---- Flick: her great-grandmother wants to see everybody; after that, may she light it?
  { id: 'cc.flick.half', npc: 'flick', when: [...ROUND, 'flag:cc.lamps>=4', 'flag:cc.lamps<=5', '!flag:seen:cc.flick.half'], priority: 92, set: ['set:met:flick', 'set:seen:cc.flick.half'], lines: [W('flick.half')] },
  { id: 'cc.flick.more', npc: 'flick', when: [...ROUND, 'flag:cc.lamps>=4'], priority: 91, set: ['set:met:flick'], lines: [W('flick.more')] },
  { id: 'cc.flick.lamps', npc: 'flick', when: ROUND, priority: 90, set: ['set:met:flick'], lines: [W('flick.lamps')] },
  { id: 'cc.flick.lit', npc: 'flick', when: ['flag:cc.lampRound', '!met:wick', 'met:flick'], priority: 81, lines: [W('flick.lit')] },
  { id: 'cc.flick.hello', npc: 'flick', when: '!met:wick', once: true, priority: 80, set: ['set:met:flick'], lines: [W('flick.hello')] },
  { id: 'cc.flick.idle', npc: 'flick', when: null, idle: true, priority: 10, set: ['set:met:flick'], lines: [[W('flick.idle.1')], [W('flick.idle.2')]] },

  // ---- Kinako, on the bazaar pier (S-092): his hello, then his one line, and the counter opens (js/interact.js talkTo)
  { id: 'cc.kinako.hello', npc: 'kinako', when: null, once: true, priority: 80, set: ['set:met:kinako'], lines: [W('kinako.hello.1'), W('kinako.hello.2')] },
  { id: 'cc.kinako.idle', npc: 'kinako', when: null, priority: 10, lines: [W('kinako.idle')] },

  // ---- the Wicklings, drowsy until a stilt lamp of theirs burns (S-091b; the Tower's great lamp gives them their next word)
  ...['taper', 'mallow', 'dimmity'].map((id) => ({ id: `cc.${id}.awake`, npc: 'wickling_' + id, when: awake(id), priority: 20, lines: [W(id + '.awake')] })),
  { id: 'cc.taper.idle', npc: 'wickling_taper', when: null, priority: 10, lines: [W('taper.idle')] },
  { id: 'cc.mallow.idle', npc: 'wickling_mallow', when: null, priority: 10, lines: [W('mallow.idle')] },
  { id: 'cc.dimmity.told', npc: 'wickling_dimmity', when: ['flag:thiefSeen', awake('dimmity')], priority: 22, lines: [W('dimmity.told')] },
  { id: 'cc.dimmity.after', npc: 'wickling_dimmity', when: 'flag:thiefSeen', priority: 21, lines: [W('dimmity.after')] },
  { id: 'cc.dimmity.before', npc: 'wickling_dimmity', when: null, priority: 20, lines: [W('dimmity.before')] },
  // the three without a name take turns: on any day each of them says another line
  ...[1, 2, 3].map((n) => ({ id: `cc.wickling.${n}.awake`, npc: 'wickling_' + n, when: awake('' + n), idle: true, priority: 11, lines: [0, 1, 2].map((d) => [W(`wickling.awake.${((n - 1 + d) % 3) + 1}`)]) })),
  ...[1, 2, 3].map((n) => ({ id: `cc.wickling.${n}`, npc: 'wickling_' + n, when: null, idle: true, priority: 10, lines: [0, 1, 2].map((d) => [W(`wickling.idle.${((n - 1 + d) % 3) + 1}`)]) })),
];
