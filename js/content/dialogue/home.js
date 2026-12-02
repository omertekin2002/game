// Sprout Village's dialogue (S-033a; docs/roadmap/bible/systems.md#dialogue): Elder Shellby, Mayor Ribbit and Miso,
// ported word for word from their js/data.js NPCS lines(S) (`port: true`; tests/dialogue-port.test.js replays both).
// js/dialogue.js registers this table at import. The text is js/text/en/home.js.
// Priorities sit in the PLACE band (20-29) and mirror the old `if` order, the first branch highest. Shellby's myth
// instalments (S-008, js/data.js INSTALMENTS) are prepend entries in the COUNT band (60-69): before the bloom the first
// unheard one whose seed count holds, after it the first unheard one, with the post-bloom wording for the third. Their
// `when` carries the inst:N flag, because saves from S-008 hold only inst:N, not seen:<entry id>.
const S = (k) => 'home.npc.shellby.' + k, R = (k) => 'home.npc.ribbit.' + k, M = (k) => 'home.npc.miso.' + k;
const RIBBIT_HINT = 'home.errand.ribbit.hint';
/** a thornvine ring is still uncut (js/gates.js THORNS, gateFlag) */
const THORN_LEFT = { any: ['!flag:gate:home:thorn-woods', '!flag:gate:home:thorn-peaks', '!flag:gate:home:thorn-shores', '!flag:gate:home:thorn-meadow'] };

export default [
  // ---- Elder Shellby
  {
    id: 'home.shellby.bloom', npc: 'shellby', when: 'ending', port: true, priority: 24,
    lines: [S('bloom.1'), S('bloom.2'), { t: S('rematch.all'), when: 'rematches>=3' }, { t: S('rematch.nap'), when: '!rematches>=3' }],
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

  // ---- Miso: her greeting, then plushie news once the shop is bought out (PLUSHIES), then her thornvine hint (S-013)
  {
    id: 'home.miso.talk', npc: 'miso', when: null, port: true, priority: 20,
    lines: [
      { t: M('hello.bloom'), when: 'ending' },
      { t: M('hello'), when: '!ending' },
      { t: M('plush.all'), when: 'plushies>=3' },
      { t: M('plush.first'), when: ['!plushies>=3', 'plushStock>=1', '!plushies>=1'] },
      { t: M('plush.more'), when: ['!plushies>=3', 'plushStock>=1', 'plushies>=1'] },
      { t: M('plush.kept'), when: ['!plushies>=3', '!plushStock>=1', 'plushies>=1'] },
      { t: M('thorn'), when: ['sword>=2', THORN_LEFT] },
    ],
  },
];
