// The home realm's quests (S-036; docs/roadmap/bible/systems.md#quests, story.md#act-I): Act I and the two shipped errands,
// each a read-only adapter over v6 fields (js/quests.js derives the step from `start` and each step's `done`; nothing is
// written to S.quests). Their text lives in js/text/en/quests.js (qt.*, ht.*); a step's `vars` names js/dialogue.js
// VARS providers. Registered by js/quests.js at import.
//  mq-act1 (R4): steps talk, seeds, bloom, and dusk (S-066: until I.6 has played). The objective line keeps today's rules (legacy) up to the
//    bloom; dusk has a target, so it answers with its own text. A bloom that itself falls at dusk or at night has that evening to itself
//    (js/story-home.js): until it is over the step says tomorrow.
//    seeds stays active until all three Starseeds are placed (seeds>=3), counting placed seeds ({n} of 3); while Pip is
//    carrying a Starseed (carried>=1, or carried>=3), Ask the Tree's hintIf gives pedestal-placement advice instead of
//    pointing at the guardians.
//  mq-ch7 (S-066; steps/M09-M12.md R31): chapter 7 came in four parts (S-067: lantern, rollo, wenna). doneWhen: a save that finished the steps
//    there were gets the new ones (js/quests.js reopen). Its three steps down there move on with any event (no `on`): what each asks for is set by a scene (the
//    Lantern's, Sir Rollo's handover, Wenna's at the bottom), after the ITEM_GET or BOSS_DEFEATED it comes with, and a player may quit between that flag and the scene's end. Their targets are in under_roots: from
//    the island and from the Nook the line points at the way down (js/quests.js stepPos).
//  mq-ch8-tbc (S-068b): no quest but a row of the journal, "Chapter 8 · To be continued ✿", while every land across the sea is behind fog
//    (js/chart.js tbc). placeholder: no steps, never started. S-091 takes it out as chapter 8 comes.
//  ss-07 (S-077): the first side story, in the data shape of side-content.md#data-shape; its text is js/text/en/side-home.js.
//  errand-clover, errand-ribbit: started once S.errands[id] leaves 0; no compass target.
//  act-sledding (S-158a): a data quest that starts by itself once the bloom has played; a step per tier (js/sled/sled.js
//    sets the flags and pays the tiers, js/content/activities.js, so the quest itself rewards nothing).
/** the condition that quest `id` of this table has come to its step `step`, or past it: by the step's name, so steps put in before it later do not move what waits for it */
export const atStep = (id, step) => `quest:${id}>=${QUESTS.find((q) => q.id === id).steps.findIndex((s) => s.id === step)}`;
const hint = (q, s, answer) => [`ht.${q}.${s}.n`, answer || `ht.${q}.${s}.a`];

/** the rest of the evening the Tree bloomed in: bloomDusk waits for the next dusk (js/story-home.js) */
const TONIGHT = ['!flag:bloomDusk', 'tod:dusk|night'];

const QUESTS = [
  {
    id: 'mq-act1', n: 1, kind: 'main', realm: 'home', title: 'qt.mq-act1.title', owner: 'shellby', start: null, adapter: 'act1',
    steps: [
      { id: 'talk', text: 'qt.mq-act1.talk', obj: 'qt.mq-act1.talk.obj', target: null, done: 'introDone', hint: hint('mq-act1', 'talk') },
      { id: 'seeds', text: 'qt.mq-act1.seeds', vars: ['seedsPlaced'], target: null, done: 'seeds>=3', hint: hint('mq-act1', 'seeds'),
        hintIf: [['carried>=3', hint('mq-act1', 'bloom')], ['carried>=1', ['ht.mq-act1.carry.n', 'ht.mq-act1.bloom.a']]] },
      { id: 'bloom', text: 'qt.mq-act1.bloom', target: null, done: 'ending', hint: hint('mq-act1', 'bloom') },
      { id: 'dusk', text: 'qt.mq-act1.dusk', obj: 'qt.mq-act1.dusk.obj', short: 'qt.mq-act1.dusk.short', target: { anchor: 'pedestal' }, done: 'flag:wennaAwake',
        on: 'SCENE_END', hint: hint('mq-act1', 'dusk'), textIf: [[TONIGHT, { text: 'qt.mq-act1.dusk.wait', obj: 'qt.mq-act1.dusk.wait.obj' }]], hintIf: [[TONIGHT, hint('mq-act1', 'dusk.wait')]] },
    ],
    reward: [], set: [], journal: null,
  },
  {
    id: 'mq-ch7', n: 7, kind: 'main', realm: 'home', title: 'qt.mq-ch7.title', owner: 'wenna', start: 'flag:wennaAwake', doneWhen: 'flag:ch7',
    steps: [
      { id: 'nook', text: 'qt.mq-ch7.nook', obj: 'qt.mq-ch7.nook.obj', short: 'qt.mq-ch7.nook.short', target: { anchor: 'rootDoor' }, done: 'realm:nook.visited',
        on: 'REALM', hint: hint('mq-ch7', 'nook') },
      { id: 'lantern', text: 'qt.mq-ch7.lantern', obj: 'qt.mq-ch7.lantern.obj', short: 'qt.mq-ch7.lantern.short', target: { realm: 'under_roots' }, done: 'flag:lanternGot',
        hint: hint('mq-ch7', 'lantern') },   // (js/content/scenes/under_roots.js ch7-lantern)
      { id: 'rollo', text: 'qt.mq-ch7.rollo', obj: 'qt.mq-ch7.rollo.obj', short: 'qt.mq-ch7.rollo.short', target: { realm: 'under_roots', ent: 'r8:M1' }, done: 'flag:rolloCalm',
        hint: hint('mq-ch7', 'rollo') },   // (js/boss/rollo.js handover)
      { id: 'wenna', text: 'qt.mq-ch7.wenna', obj: 'qt.mq-ch7.wenna.obj', short: 'qt.mq-ch7.wenna.short', target: { realm: 'under_roots', ent: 'r9:I1' }, done: 'flag:scene:ch7-wenna-bottom',
        hint: hint('mq-ch7', 'wenna') },   // (js/content/scenes/under_roots.js)
      { id: 'nell', text: 'qt.mq-ch7.nell', obj: 'qt.mq-ch7.nell.obj', short: 'qt.mq-ch7.nell.short', target: { npc: 'nell' }, done: 'flag:seen:home.nell.lantern',
        on: 'TALK_END', hint: hint('mq-ch7', 'nell') },   // (js/content/dialogue/home.js)
      { id: 'jetty', text: 'qt.mq-ch7.jetty', obj: 'qt.mq-ch7.jetty.obj', short: 'qt.mq-ch7.jetty.short', target: { anchor: 'jetty' }, done: 'flag:jettyOpen',
        on: 'SCENE_END', hint: hint('mq-ch7', 'jetty') },   // (js/content/scenes/home.js ch7-jetty)
    ],
    reward: [], set: ['set:ch7'], journal: null,
  },
  { id: 'mq-ch8-tbc', n: 8, kind: 'main', realm: 'home', title: 'qt.mq-ch8-tbc.title', placeholder: true, steps: [] },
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
  {
    id: 'act-sledding', n: 206, kind: 'activity', realm: 'home', title: 'qt.act-sledding.title', owner: 'frostbun', start: 'ending',
    steps: ['ride', 'board', 'proud'].map((id, i) => ({
      id, text: `qt.act-sledding.${id}`, obj: `qt.act-sledding.${id}.obj`, short: 'qt.act-sledding.short', target: { course: 'home:course-sled' },
      done: 'flag:act.sled.t' + (i + 1), hint: hint('act-sledding', id),
    })),
    reward: [], set: [], journal: null,
  },
  // side story 7 (S-077; js/content/grotto.js): begun by the first Peek into the well with the Lantern (js/interact.js peekWell). `pad` and `return` move
  // on with any event: the pad can be found before the last lantern is lit, and `light` ends with a lantern. Puddle takes it at the step `return` only.
  {
    id: 'ss-07', n: 107, kind: 'side', realm: 'home', title: 'side.ss07.title', owner: 'puddle', start: 'flag:lanternGot',
    steps: [
      { id: 'peek', text: 'side.ss07.s1', obj: 'side.ss07.s1.obj', short: 'side.ss07.s1.short', target: { spawn: 'well' }, done: 'flag:ss07.peeked', on: 'TALK_END', hint: hint('ss-07', 'peek') },
      { id: 'light', text: 'side.ss07.s2', obj: 'side.ss07.s2.obj', short: 'side.ss07.s2.short', vars: ['grottoLamps'], target: { realm: 'puddles_grotto' }, done: 'flag:ss07.lamps>=4', on: 'PUZZLE',
        hint: hint('ss-07', 'light') },
      { id: 'pad', text: 'side.ss07.s3', obj: 'side.ss07.s3.obj', short: 'side.ss07.s3.short', target: { realm: 'puddles_grotto', ent: 'g2:i1' }, done: 'item:lily_pad', hint: hint('ss-07', 'pad') },
      { id: 'return', text: 'side.ss07.s4', obj: 'side.ss07.s4.obj', short: 'side.ss07.s4.short', target: { realm: 'puddles_grotto', npc: 'puddle' }, done: 'flag:ss07.done', on: 'TALK_END',
        hint: hint('ss-07', 'return') },
    ],
    reward: ['gems:+30', 'take:lily_pad', 'set:ss07.done'], set: [], journal: 'side.ss07', minutes: 20,
  },
];
export default QUESTS;
