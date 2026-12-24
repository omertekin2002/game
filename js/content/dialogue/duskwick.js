// Wickhaven's dialogue (S-088; docs/roadmap/bible/cast.md#granny-wick, #flick, #the-wicklings; story.md#ch8, #act-II-reactions). js/dialogue.js registers this table at import; the text is
// js/text/en/cc.js. Everybody has one entry that always holds, so that nobody is ever without a word. The chapter's own scene and Granny Wick's report are S-091's, at priorities 80-100.
const W = (k) => 'cc.npc.' + k;

export default [
  // ---- Granny Wick. The first Talk, whichever it is, is where Pip has met her: Flick looks to that
  ...[
    { id: 'cc.wick.ch8', when: ['flag:ch8', '!flag:beat:beacon1'], priority: 50, lines: [W('wick.ch8')] },
    { id: 'cc.wick.idle', when: null, priority: 20, lines: [W('wick.idle')] },
  ].map((e) => ({ npc: 'wick', set: ['set:met:wick'], ...e })),

  // ---- Flick: her great-grandmother wants to see everybody; after that, may she light it?
  { id: 'cc.flick.hello', npc: 'flick', when: '!met:wick', once: true, priority: 80, set: ['set:met:flick'], lines: [W('flick.hello')] },
  { id: 'cc.flick.idle', npc: 'flick', when: null, idle: true, priority: 10, set: ['set:met:flick'], lines: [[W('flick.idle.1')], [W('flick.idle.2')]] },

  // ---- the Wicklings, drowsy until the Tower burns again
  { id: 'cc.taper.idle', npc: 'wickling_taper', when: null, priority: 10, lines: [W('taper.idle')] },
  { id: 'cc.mallow.idle', npc: 'wickling_mallow', when: null, priority: 10, lines: [W('mallow.idle')] },
  { id: 'cc.dimmity.after', npc: 'wickling_dimmity', when: 'flag:thiefSeen', priority: 21, lines: [W('dimmity.after')] },
  { id: 'cc.dimmity.before', npc: 'wickling_dimmity', when: null, priority: 20, lines: [W('dimmity.before')] },
  // the three without a name take turns: on any day each of them says another line
  ...[1, 2, 3].map((n) => ({ id: `cc.wickling.${n}`, npc: 'wickling_' + n, when: null, idle: true, priority: 10, lines: [0, 1, 2].map((d) => [W(`wickling.idle.${((n - 1 + d) % 3) + 1}`)]) })),
];
