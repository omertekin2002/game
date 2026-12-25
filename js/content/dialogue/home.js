// Sprout Village's dialogue (docs/roadmap/bible/systems.md#dialogue): all six villagers, ported word for word from their
// js/data.js NPCS lines(S) (`port: true`; tests/dialogue-port.test.js replays both). Elder Shellby, Mayor Ribbit and
// Miso came in S-033a; Clover, Professor Hoot, Digby, Hoot's star box (S-011b) and the memory lines (S-012) in S-033b.
// js/dialogue.js registers this table at import. The text is js/text/en/home.js.
// Priorities sit in the PLACE band (20-29) and mirror the old `if` order, the first branch highest. Shellby's myth
// instalments (S-008, js/data.js INSTALMENTS) are prepend entries in the COUNT band (60-69): before the bloom the first
// unheard one whose seed count holds, after it the first unheard one, with the post-bloom wording for the third. Their
// `when` carries the inst:N flag, because saves from S-008 hold only inst:N, not seen:<entry id>.
// Nell Pelliwick (js/content/folk.js) and the villagers' words on each beat of Act II (reactions) are S-068a's.
import { atStep } from '../quests/home.js';
const S = (k) => 'home.npc.shellby.' + k, R = (k) => 'home.npc.ribbit.' + k, M = (k) => 'home.npc.miso.' + k;
const C = (k) => 'home.npc.clover.' + k, H = (k) => 'home.npc.hoot.' + k, D = (k) => 'home.npc.digby.' + k;
const N = (k) => 'home.npc.nell.' + k, P = (k) => 'side.ss07.' + k;
const RIBBIT_HINT = 'home.errand.ribbit.hint', CLOVER_HINT = 'home.errand.clover.hint';
/** Digby's four heart chests (js/world.js, S.chests) */
const HEARTS = ['hc_meadow', 'hc_shores', 'hc_peaks', 'hc_woods'];
/** chapter 8 is done and no beacon burns yet */
const CH8 = ['flag:ch8', '!flag:beat:beacon1'];
/** a thornvine ring is still uncut (js/gates.js THORNS, gateFlag) */
const THORN_LEFT = { any: ['!flag:gate:home:thorn-woods', '!flag:gate:home:thorn-peaks', '!flag:gate:home:thorn-shores', '!flag:gate:home:thorn-meadow'] };
/** what a villager still has to point at, that nothing else in the game says: in his everyday lines, and after his line on a story beat (reactions) */
const POINTS = {
  shellby: [
    { t: S('rematch.nap'), when: '!rematches>=3' },
    { t: S('rematch.rollo'), when: ['flag:nap:under_roots:rollo', '!rematch:under_roots:rollo'] },   // (nobody else says that he can be woken)
  ],
  miso: [
    { t: M('plush.first'), when: ['plushStock>=1', '!plushies>=1', '!plushStockNew>=1'] },
    { t: M('plush.any'), when: ['plushStockNew>=1', '!plushies>=1'] },
    { t: M('plush.more'), when: ['plushStock>=1', 'plushies>=1'] },
    { t: M('plush.basket'), when: 'plushiesNew>=1' },
    { t: M('thorn'), when: ['sword>=2', THORN_LEFT] },
  ],
  digby: [
    { t: D('hearts'), when: { any: HEARTS.map((k) => '!chest:' + k) } },
    { t: D('keep'), when: ['!secretsHome>=4', 'seeds>=1'] },
  ],
};

export default [
  // ---- Elder Shellby
  {
    id: 'home.shellby.bloom', npc: 'shellby', when: 'ending', port: true, priority: 24,
    lines: [S('bloom.1'), S('bloom.2'), { t: S('rematch.all'), when: 'rematches>=3' }, ...POINTS.shellby],
  },
  { id: 'home.shellby.carried', npc: 'shellby', when: 'carried>=1', port: true, priority: 23, lines: [S('carried.1')] },
  { id: 'home.shellby.placed', npc: 'shellby', when: 'seeds>=1', port: true, priority: 22, lines: [S('placed.1'), S('placed.2')], vars: ['seedsLeft'] },
  { id: 'home.shellby.start', npc: 'shellby', when: null, port: true, priority: 21, lines: [S('start.1'), S('start.2'), S('start.3')] },
  // the instalments: one box before his lines, once each (seen:<id>), and marked heard in inst:N as S-008 did
  {
    id: 'home.shellby.inst1', npc: 'shellby', prepend: true, once: true, port: true, priority: 63, set: ['set:inst:1'],
    when: ['!flag:inst:1', { any: ['ending', ['seeds>=1', '!seeds>=2']] }], lines: [S('inst.1')],
  },
  {
    id: 'home.shellby.inst2', npc: 'shellby', prepend: true, once: true, port: true, priority: 62, set: ['set:inst:2'],
    when: ['!flag:inst:2', { any: ['ending', ['seeds>=2', '!seeds>=3']] }], lines: [S('inst.2')],
  },
  {
    id: 'home.shellby.inst3', npc: 'shellby', prepend: true, once: true, port: true, priority: 61, set: ['set:inst:3'],
    when: ['!flag:inst:3', '!ending', '!seeds>=3', 'seedsHome>=3'], lines: [S('inst.3')],
  },
  {
    id: 'home.shellby.inst3b', npc: 'shellby', prepend: true, once: true, port: true, priority: 60, set: ['set:inst:3'],
    when: ['!flag:inst:3', 'ending'], lines: [S('inst.3b')],
  },

  // ---- Mayor Ribbit's call to the beach (S-068b, chapter 7's step `jetty`), and from it on he waits there (js/content/folk.js PLACES). errand: false: this Talk neither
  // begins nor ends his parade, whose own words are for another time
  { id: 'home.ribbit.jetty', npc: 'ribbit', when: [atStep('mq-ch7', 'jetty'), '!flag:jettyOpen'], priority: 80, set: ['set:seen:home.ribbit.jetty'], errand: false, lines: [R('jetty.1')] },
  // ...and there, should Pip get to talk to him before it begins (js/scenes.js shoo: only a critter that is just going for Pip holds it up), what he is waiting for
  { id: 'home.ribbit.jettyWait', npc: 'ribbit', when: [atStep('mq-ch7', 'jetty'), '!flag:jettyOpen', 'in:home.shores'], priority: 82, errand: false, lines: [R('jetty.wait')] },

  // ---- Mayor Ribbit: after the bloom, the parade (ERRANDS 'ribbit'), as it stands before the Talk advances it
  { id: 'home.ribbit.paradeDone', npc: 'ribbit', when: ['ending', 'errand:ribbit=2'], port: true, priority: 27, lines: [R('parade.done.1'), R('parade.done.2')] },
  {
    id: 'home.ribbit.paradeFinish', npc: 'ribbit', when: ['ending', 'errand:ribbit=1', 'errandItems:ribbit>=4'], port: true, priority: 26,
    lines: [R('parade.finish.1'), R('parade.finish.2'), R('parade.finish.3')],
  },
  {
    id: 'home.ribbit.paradeGoing', npc: 'ribbit', when: ['ending', 'errand:ribbit=1'], port: true, priority: 25, vars: ['paradeLit', 'paradeTotal'],
    lines: [
      { t: R('parade.lead'), when: '!errandItems:ribbit>=1' },
      { t: R('parade.one'), when: 'errandItems:ribbit>=3' },
      { t: R('parade.some'), when: ['errandItems:ribbit>=1', '!errandItems:ribbit>=3'] },
      RIBBIT_HINT,
    ],
  },
  { id: 'home.ribbit.paradeOffer', npc: 'ribbit', when: 'ending', port: true, priority: 24, lines: [R('parade.offer.1'), R('parade.offer.2'), RIBBIT_HINT] },
  // before the bloom: by Starseeds found (carried or placed)
  { id: 'home.ribbit.n3', npc: 'ribbit', when: 'seedsHome>=3', port: true, priority: 23, lines: [R('n3.1')] },
  { id: 'home.ribbit.n2', npc: 'ribbit', when: 'seedsHome>=2', port: true, priority: 22, lines: [R('n2.1')] },
  { id: 'home.ribbit.n1', npc: 'ribbit', when: 'seedsHome>=1', port: true, priority: 21, lines: [R('n1.1')] },
  { id: 'home.ribbit.n0', npc: 'ribbit', when: null, port: true, priority: 20, lines: [R('n0.1'), R('n0.2'), R('n0.3'), R('n0.4')] },

  // ---- Miso: her greeting, then plushie news once the shop is bought out (PLUSHIES; S-061b: a new one, of anyone else Pip calmed, at
  // its own price, is news too, and one bought has no place on her counter), then her thornvine hint (S-013)
  {
    id: 'home.miso.talk', npc: 'miso', when: null, port: true, priority: 20,
    lines: [
      { t: M('hello.bloom'), when: 'ending' },
      { t: M('hello'), when: '!ending' },
      { t: M('plush.all'), when: ['plushies>=3', '!plushStock>=1'] },
      { t: M('plush.kept'), when: ['!plushies>=3', '!plushStock>=1', 'plushies>=1'] },
      ...POINTS.miso,
    ],
  },

  // ---- Clover: after Captain Pinch, the rainbow shells (ERRANDS 'clover'), as they stand before the Talk advances them
  {
    id: 'home.clover.shellsDone', npc: 'clover', when: ['boss:shores', 'errand:clover=2'], port: true, priority: 25,
    lines: [C('done.1'), C('done.2'), { t: C('done.bloom'), when: 'ending' }, { t: C('done.rematch'), when: 'rematch:shores' }],
  },
  { id: 'home.clover.shellsFinish', npc: 'clover', when: ['boss:shores', 'errand:clover=1', 'errandItems:clover>=5'], port: true, priority: 24, lines: [C('finish.1'), C('finish.2')] },
  {
    id: 'home.clover.shellsGoing', npc: 'clover', when: ['boss:shores', 'errand:clover=1'], port: true, priority: 23, vars: ['shellsFound', 'shellsTotal'],
    lines: [
      { t: C('going.none'), when: '!errandItems:clover>=1' },
      { t: C('going.one'), when: 'errandItems:clover>=4' },
      { t: C('going.some'), when: ['errandItems:clover>=1', '!errandItems:clover>=4'] },
      CLOVER_HINT,
    ],
  },
  { id: 'home.clover.shellsOffer', npc: 'clover', when: 'boss:shores', port: true, priority: 22, lines: [C('offer.1'), C('offer.2'), C('offer.3'), C('offer.4')] },
  // before Captain Pinch: her Shores tips
  { id: 'home.clover.tips', npc: 'clover', when: null, port: true, priority: 20, lines: [C('tips.1'), C('tips.2'), C('tips.3')] },

  // ---- Professor Hoot: his paper on Grumble Shroom (and its sequel after the rematch), else his Woods tips
  { id: 'home.hoot.sequel', npc: 'hoot', when: 'rematch:woods', port: true, priority: 22, lines: [H('paper.1'), H('paper.2')] },
  { id: 'home.hoot.paper', npc: 'hoot', when: 'boss:woods', port: true, priority: 21, lines: [H('paper.1')] },
  { id: 'home.hoot.tips', npc: 'hoot', when: null, port: true, priority: 20, lines: [H('tips.1'), H('tips.2'), H('tips.3')] },
  // the moving light (S-011b, js/data.js HOOT_STAR): once, at night (19.8 h to 4.6 h, sky.js nightAmount) once a
  // Starseed is home, one box before his lines. A COUNT-band prepend, so it outranks his memory line, which waits for
  // the next Talk. The id keeps S-011b's flag: seen:hoot.star
  {
    id: 'hoot.star', npc: 'hoot', prepend: true, once: true, port: true, priority: 60,
    when: [{ any: ['hour>=19.8', 'hour<4.6'] }, 'seeds>=1'], lines: [H('star.1')],
  },

  // ---- Digby: his hello, Frostbun's tips and rematch, the heart chests and the landmark keepsakes (SECRETS), his digs
  {
    id: 'home.digby.talk', npc: 'digby', when: null, port: true, priority: 20,
    lines: [
      D('hello'),
      { t: D('rematch'), when: 'rematch:peaks' },
      { t: D('frost'), when: '!boss:peaks' },
      { t: D('heartsAll'), when: HEARTS.map((k) => 'chest:' + k) },
      ...POINTS.digby,
      { t: D('keepAll'), when: 'secretsHome>=4' },
      D('chests'),
      D('bushes'),
    ],
  },

  // ---- Nell Pelliwick (S-068a). Her first Talk, whichever it is, is where Pip has met her
  ...[
    // chapter 7's step `nell`: said once, and that is the step
    { id: 'home.nell.lantern', once: true, when: [atStep('mq-ch7', 'nell'), 'item:lantern'], priority: 80, lines: [N('lantern.1'), N('lantern.2')] },
    // the jetty stands: she is on it by day (S-068b); and back from Duskwick (S-091)
    { id: 'home.nell.sail', when: ['flag:jettyOpen', '!flag:ch8'], priority: 50, lines: [N('ready')] },
    { id: 'home.nell.ch8', when: CH8, priority: 50, lines: [N('ch8')] },
    // what she waits for, until then
    { id: 'home.nell.jetty', when: ['flag:seen:home.nell.lantern', '!flag:jettyOpen'], priority: 21, lines: [N('lantern.2')] },
    { id: 'home.nell.home', when: ['flag:nellHome', '!item:lantern'], priority: 20, lines: [N('home.1'), N('home.2')] },
    // with the Lantern in hand, before the Great Tree has sent him to her
    { id: 'home.nell.back', when: null, priority: 10, lines: [N('home.1')] },
  ].map((e) => ({ npc: 'nell', set: ['set:met:nell'], ...e, when: e.when && [...[].concat(e.when), 'in:home'] })),
  // by the bollard of another land, where she waits for him (S-081)
  { id: 'home.nell.away', npc: 'nell', set: ['set:met:nell'], when: '!in:home', priority: 20, lines: [N('away.1')] },

  // ---- Puddle, in his grotto under the well (S-077; side-content.md#ss-07). His first Talk is where Pip has met him, and it begins with
  // his hello, whatever comes after it: the way to him leads past the pad. He takes that once the four lanterns are lit (the quest's step `return`);
  // before that he asks for the light first
  ...[
    { id: 'home.puddle.after', when: 'flag:ss07.done', priority: 48, lines: [P('puddle.4')] },
    { id: 'home.puddle.give', when: [atStep('ss-07', 'return'), 'item:lily_pad'], priority: 46, prompt: { verb: 'Give', name: 'item.lily_pad.name' }, set: ['set:met:puddle', 'set:ss07.done'], lines: [P('puddle.3')] },
    { id: 'home.puddle.pad', when: 'item:lily_pad', priority: 44, lines: [P('puddle.pad')] },
    { id: 'home.puddle.hello', when: '!met:puddle', prepend: true, priority: 42, lines: [P('puddle.1'), { t: P('puddle.2'), when: 'item:lily_pad' }] },   // (without the pad, home.puddle.dark says the second)
    { id: 'home.puddle.dark', when: null, priority: 40, lines: [P('puddle.2')] },
  ].map((e) => ({ npc: 'puddle', set: ['set:met:puddle'], ...e })),
  // his uncle, once, one box before whatever else he has to say (a main entry of the SIDE band would wait behind every beat of Act II)
  { id: 'home.ribbit.puddle', npc: 'ribbit', when: 'flag:ss07.done', prepend: true, once: true, priority: 40, lines: [P('ribbit.1')] },

  // ---- Act II, beat by beat (story.md #act-II-reactions): a villager's top line from its beat until the next
  ...reactions('ch7', ['flag:lanternGot', '!flag:ch8']),
  ...reactions('ch8', CH8),

  // ---- the villagers' Act I memory lines (story.md #memory-lines, S-012): MEMORY-band prepends, one box before the
  // lines, said once and marked in mem:<npc>:1. Act I is !wennaAwake, and a line is offered only once a guardian is
  // beaten. A COUNT-band prepend (Shellby's instalments, Hoot's star) wins the Talk and the memory line waits
  ...[
    ['shellby', ['flag:calm:peaks=1', 'flag:calm:woods=1', 'flag:calm:shores=1']],
    ['ribbit', ['errand:clover=2', 'secrets>=2']],
    ['miso', ['plushies>=1', 'sword>=2']],
    ['clover', ['errand:clover=2', 'boss:shores']],
    ['hoot', ['boss:woods', 'secrets>=2']],
    ['digby', ['secrets>=1', 'boss:peaks']],
  ].map(([npc, facts]) => memoryEntry(npc, facts)),
];

/** the six villagers' lines on a beat (home.npc.<id>.<beat>), while `when` holds: priority 50, over their everyday lines, but for what they still
 *  have to point at (POINTS), which comes after it. Mayor Ribbit's parade and Clover's shells start and end with a Talk, so until such an errand is
 *  done its own lines still have to be said: there the beat's line is one box before them, once */
function reactions(beat, when) {
  return ['shellby', 'ribbit', 'miso', 'clover', 'hoot', 'digby'].flatMap((npc) => {
    const e = { id: `home.${npc}.${beat}`, npc, when, priority: 50, lines: [`home.npc.${npc}.${beat}`, ...(POINTS[npc] || [])] }, errand = npc === 'ribbit' || npc === 'clover';
    return errand ? [{ ...e, when: [...when, `errand:${npc}=2`] }, { ...e, id: e.id + '.first', when: [...when, `!errand:${npc}=2`], prepend: true, once: true }] : [e];
  });
}

/** a villager's Act I memory line: one row per fact in S-012's order, then the default row. Each row's `when` also says
 *  no earlier fact holds, so exactly one row is said (the first fact that holds, as MEMORY_LINES picks) */
function memoryEntry(npc, facts) {
  const rows = [...facts, null].map((f, i) => ({
    t: `home.npc.${npc}.mem.1.${i + 1}`,
    when: [...facts.slice(0, i).map((x) => '!' + x), ...(f ? [f] : [])],
  }));
  return {
    id: `home.${npc}.mem1`, npc, prepend: true, port: true, priority: 30,
    when: ['!flag:wennaAwake', { any: ['boss:woods', 'boss:peaks', 'boss:shores'] }, `!flag:mem:${npc}:1`],
    set: [`set:mem:${npc}:1`], lines: rows,
  };
}
