// The test dungeon (S-050; docs/roadmap/steps/M05-M08.md S-050): a hidden debug realm (REALMS.sandbox_dungeon, recipe
// 'dungeon') that the dungeon steps fill with the kit (S-051) and the puzzle entities (S-052, S-053). Four rooms: the
// Test Hall (entry and exit), the Block Room, the dark Key Room with its pit, and the Boss Hall (ceiling 7 m). Its X
// leads back to the sandbox's start. Compiled and solved by tests/dungeon-maps.test.js (a sandbox_* id: no bible block).
// Entity ids are the compiler's (rule 5): the boss marker is r4:M1, the torches r1:t1-t4 and r4:t1-t2, the exit r1:X1.
// S-052b: r4's wave (one slime at r4:e1) spawns once per visit and seals the boss door r3:B1 behind Pip until it poofs.
export default {
  id: 'sandbox_dungeon', name: 'Sandbox Dungeon', sub: 'a test of rooms', kind: 'dungeon', tile: 2,
  palette: { stone: '#7d7468', trim: '#4f4840', accent: '#ffd36b', dark: '#1a1612' },
  music: 'sandbox',
  light: { ambient: 0.55, torches: true, sun: false, tod: 0.5 },
  // the sandbox has no dungeon door (it is entered with G.debug.realm / ?realm=): X leads back to its arrival stone
  parent: 'sandbox', door: 'centre',
  exit: { realm: 'sandbox', spawn: 'centre' },
  legend: {},
  levels: {
    L1: { at: [0, 0], base: 0, map: [
      '#######X#######',
      '#t....@......t#',
      '#.............#',
      '#..s.......k..#',
      '#......p......#',
      '#t...........t#',
      '###D######L####',
      '#.....#.......#',
      '#..b..#..&....#',
      '#.....D..__...#',
      '#..P.r#..__.K.#',
      '#.....#.......#',
      '#..c..#..%....#',
      '##########B####',
      '#.............#',
      '#......M......#',
      '#..e..........#',
      '#..........e..#',
      '#t...........t#',
      '###############',
    ] },
  },
  rooms: [
    { id: 'r1', name: 'The Test Hall', level: 'L1', box: [0, 0, 15, 7] },
    { id: 'r2', name: 'The Block Room', level: 'L1', box: [0, 6, 7, 8] },
    { id: 'r3', name: 'The Key Room', level: 'L1', box: [6, 6, 9, 8], dark: true },
    { id: 'r4', name: 'The Boss Hall', level: 'L1', box: [0, 13, 15, 7], ceil: 7 },
  ],
  entities: {
    'r1:@1': { facing: 0 },   // Pip arrives facing south, into the hall
    'r1:D1': { when: 'switch:r1:s1' },
    'r2:D1': { when: 'plate:r2:P1' },
    'r1:k1': { when: 'always' },
    'r3:K1': { name: 'the Root Key' },
    'r3:B1': { seal: true },   // S-052b: the way into r4; its wave seals it with glowing vines until the last poof
  },
  chests: { 'r2:c1': { gems: 40 } },
  spawns: { r4: [{ wave: 1, species: 'slime', n: 1, at: 'e' }] },
  // S-049's `goto` takes an entity id: the block in r2
  solution: [['take', 'r1:k1'], ['unlock', 'r1:L1'], ['open', 'r3:&1'], ['open', 'r3:%1'], ['open', 'r3:K1'], ['hit', 'r1:s1'],
    ['goto', 'r2:b1'], ['push', 'r2:b1', 'S'], ['push', 'r2:b1', 'S'], ['open', 'r2:c1'], ['unlock', 'r3:B1'], ['clear', 'r4']],
};
