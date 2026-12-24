// text ids: home.*, ui.*
// A deliberately bad text table: tests/content.test.js lints it and expects each row below to break the rule its id
// names (7a-7e). Never imported by the game.
export default {
  'home.ok.line': 'A fine line with {interact} and {n}.',
  'home.ok.line': 'The same id twice in one table: only the source shows it.',
  'Home.7a.case': 'An id that does not match TEXT_ID.',
  'zz.7a.prefix': 'An id whose first segment is no TEXT_PREFIXES entry.',
  'lore.7a.header': 'An id whose prefix this table\'s header does not list.',
  'home.7b.long': 'This line runs long. '.repeat(11) + 'Over.',
  'home.7b.tokens': 'x'.repeat(180) + ' {interact} {jump} {dash} {map} {n}',
  'home.7c.token': 'Press {intreact} to talk.',
  'home.7c.brace': 'A stray { brace.',
  'home.7d.from': 'It came from \'the woods\', they say.',
  'home.7d.import': 'An import "thing" for the build regex.',
  'home.7d.ellipsis': 'Wait for it…',
  'home.7e.tilde': 'Hoo~ only Miso purrs like that.',
  'home.7e.bang': 'Limited edition!! Only Kinako says it.',
  'home.7e.reef': 'I will mend that net. ...Eventually.',
  'home.7e.tiny': '(tiny voice) Only Puddle is this small.',
  'home.7e.croak': 'Ribbit! Only the Mayor says it.',
  'home.npc.puddle.loud': 'Hello from the well.',
  'home.npc.pip.hello': 'Pip never speaks.',
  'home.npc.miso.ok': 'Mrrow~ this one is fine.',
  'home.npc.kinako.ok': 'Limited edition!! This one too.',
  'home.npc.nell.ok': 'Back in two mackerels. ...Eventually.',
};
