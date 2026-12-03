// The home realm's quests (S-036; docs/roadmap/bible/systems.md#quests, story.md#act-I): Act I and the two shipped errands,
// each a read-only adapter over v6 fields (js/quests.js derives the step from `start` and each step's `done`; nothing is
// written to S.quests). Their text lives in js/text/en/quests.js (qt.*, ht.*); a step's `vars` names js/dialogue.js
// VARS providers. Registered by js/quests.js at import.
//  mq-act1 (R4): steps talk, seeds, bloom; `dusk` arrives with S-066. The objective line keeps today's rules (legacy).
//    seeds → bloom turns on seedsHome>=3 (all three carried or placed), not seeds>=3 (placed): S.ending is set only once
//    the ending cutscene ends, so the bloom step's hints ("You're holding all three") must start when the last seed is
//    picked up. The journal's {n} still counts placed seeds (seedsPlaced).
//  errand-clover, errand-ribbit: started once S.errands[id] leaves 0; no compass target.
const hint = (q, s, answer) => [`ht.${q}.${s}.n`, answer || `ht.${q}.${s}.a`];

export default [
  {
    id: 'mq-act1', n: 1, kind: 'main', realm: 'home', title: 'qt.mq-act1.title', owner: 'shellby', start: null, adapter: 'act1',
    steps: [
      { id: 'talk', text: 'qt.mq-act1.talk', obj: 'qt.mq-act1.talk.obj', target: null, done: 'introDone', hint: hint('mq-act1', 'talk') },
      { id: 'seeds', text: 'qt.mq-act1.seeds', vars: ['seedsPlaced'], target: null, done: 'seedsHome>=3', hint: hint('mq-act1', 'seeds') },
      { id: 'bloom', text: 'qt.mq-act1.bloom', target: null, done: 'ending', hint: hint('mq-act1', 'bloom') },
    ],
    reward: [], set: [], journal: null,
  },
  {
    id: 'errand-clover', n: 301, kind: 'errand', realm: 'home', title: 'qt.errand-clover.title', owner: 'clover', start: '!errand:clover=0',
    adapter: 'errand:clover',
    steps: [
      { id: 'find', text: 'qt.errand-clover.find', obj: 'qt.errand-clover.find.obj', short: 'qt.errand-clover.find.short', vars: ['shellsFound'],
        target: null, done: 'errandItems:clover>=5', hint: hint('errand-clover', 'find', 'home.errand.clover.hint') },
      { id: 'return', text: 'qt.errand-clover.return', obj: 'qt.errand-clover.return.obj', short: 'qt.errand-clover.return.short',
        target: null, done: 'errand:clover=2', hint: hint('errand-clover', 'return') },
    ],
    reward: [], set: [], journal: null,
  },
  {
    id: 'errand-ribbit', n: 302, kind: 'errand', realm: 'home', title: 'qt.errand-ribbit.title', owner: 'ribbit', start: '!errand:ribbit=0',
    adapter: 'errand:ribbit',
    steps: [
      { id: 'lead', text: 'qt.errand-ribbit.lead', obj: 'qt.errand-ribbit.lead.obj', short: 'qt.errand-ribbit.lead.short', vars: ['paradeLit'],
        target: null, done: 'errandItems:ribbit>=4', hint: hint('errand-ribbit', 'lead', 'home.errand.ribbit.hint') },
      { id: 'return', text: 'qt.errand-ribbit.return', obj: 'qt.errand-ribbit.return.obj', short: 'qt.errand-ribbit.return.short',
        target: null, done: 'errand:ribbit=2', hint: hint('errand-ribbit', 'return') },
    ],
    reward: [], set: [], journal: null,
  },
];
