// Under the Roots, the first dungeon (docs/roadmap/bible/dungeons.md#d1; docs/roadmap/steps/M05-M08.md S-059): what Sir Rollo
// rolled smooth beneath the Great Tree, reached by the stair in Pip's Nook. It teaches the grammar of every later one: a
// crystal lights lanterns, lanterns open a bud, a block holds a plate, a key opens a door, a trench is hopped, and the
// Glowbud Lantern waits in the middle (r1-r5, S-059). The second half needs it (r6-r9, S-060): Dimlings in the dark, a pit whose
// bridge grows once four lanterns are lit, the Root Key, Sir Rollo's hall (its boss is S-061a's) and the heartwood, where a root
// lift goes up to the Nook. Hidden (REALMS.under_roots) until Wenna wakes. S-060b adds the cellars; no id here changes.
export default {
  id: 'under_roots', name: 'Under the Roots', sub: 'beneath the Great Tree', kind: 'dungeon', tile: 2,
  size: 112,   // (the bible's: the map alone needs 98)
  palette: { stone: '#5a3d2b', trim: '#8a5a3c', accent: '#ffcf7a', moss: '#6f8f3a', dark: '#1e1610', wall: 'wall_rootwood_hd', floor: 'wall_moss_hd' },
  music: 'under_roots', ambience: 'under_roots',
  light: { ambient: 0.55, torches: true, sun: false, tod: 0.5, fill: '#ffe9c8', fillK: 0.6, dark: 0.34 },   // (fill, dark: the root walls are dark)
  parent: 'home',
  exit: { realm: 'nook', spawn: 'stair' },
  legend: { g: 'glowbud' },
  needsOnEntry: [],
  levels: {
    L1: { at: [0, 0], base: 0, map: [
      '          #####X#####',
      '          #t...@...t#',
      '          #.........#',
      '          #..?......#',
      '          #.........#',
      '          #I.......I#',
      '          #.........#',
      '          #.........#',
      '###############O###############',
      '#t...r...t#t.......t#t...s...c#',
      '#.&.......#.........#.........#',
      '#...b.....#l...2....#.........#',
      '#.........g...2s2...L.........#',
      '#.........#l...2....#_________#',
      '#...P.k...#.........#l.....s..#',
      '#.........#t.......t#...l...l.#',
      '###############g##########D####',
      '#..__l_..l#%.I...I.c#t.......t#',
      '#K.____...#.........#.........#',
      '#..____...#..e...e..#...111...#',
      '#..====...L....k....g...1$1...#',
      '#..____...#.I..e..I.#...111...#',
      '#c.____...#.........#.........#',
      '#..__l_..l#l.......l#t.......t#',
      '##B############################',
      '#t.................t#t.......t#',
      '#...................#.........#',
      '#...................#...111...#',
      '#...................D...1I1...X',
      '#....P.........P....#...111...#',
      '#...................#.........#',
      '#.........M.........#t.......t#',
      '#...................###########',
      '#...................#',
      '#...................#',
      '#...................#',
      '#.........P.........#',
      '#...................#',
      '#...................#',
      '#t.................t#',
      '#####################',
    ] },
  },
  levelsToCome: { LA: "the Lamplighters' cellars arrive in S-060b" },
  rooms: [
    { id: 'r1', name: 'The Root Stair', level: 'L1', box: [10, 0, 11, 9] },
    { id: 'r2', name: 'The Drip Hall', level: 'L1', box: [10, 8, 11, 9] },
    { id: 'r3', name: 'The Rolled Tunnel', level: 'L1', box: [0, 8, 11, 9] },
    { id: 'r4', name: 'The Echo Gallery', level: 'L1', box: [20, 8, 11, 9], echo: [0.25, -8] },
    { id: 'r5', name: 'The Bud Chamber', level: 'L1', box: [20, 16, 11, 9] },
    { id: 'r6', name: 'The Dark Root Run', level: 'L1', box: [10, 16, 11, 9], dark: true },
    { id: 'r7', name: 'The Glow Pit', level: 'L1', box: [0, 16, 11, 9], dark: true },
    { id: 'r8', name: "Sir Rollo's Rolling Hall", level: 'L1', box: [0, 24, 21, 17], ceil: 7 },
    { id: 'r9', name: 'The Heartwood', level: 'L1', box: [20, 24, 11, 9], ceil: 8 },
  ],
  entities: {
    'r1:?1': { say: 'home.ur.sign.1', facing: Math.PI },   // its board toward the way in
    'r2:s1': { lights: ['r2:l1', 'r2:l2'] },
    'r3:g1': { lit: ['r2:l1', 'r2:l2'] },                  // (a door in a wall that runs north-south is its west room's)
    'r3:k1': { when: 'plate:r3:P1' },
    'r4:s1': { lights: ['r4:l1', 'r4:l2'] },
    'r4:s2': { lights: ['r4:l3'] },
    'r5:$1': { facing: Math.PI },                          // toward the door he comes in by
    'r4:D1': { when: 'lit:[r4:l1,r4:l2,r4:l3]' },
    'r2:g1': { lanternOnly: true },                        // the shortcut: r2 and r6
    'r6:g1': { lanternOnly: true },                        // r6 and r5
    'r6:%1': { facing: 0 }, 'r6:c1': { facing: 0 },        // into the room, not at the pillars beside them
    'r6:k1': { when: 'clear' },
    // a pit until all four burn, then root planks from the lit side over (its tiles in the order they rise)
    'r7:bridge': { kind: 'bridge', when: 'lit:[r7:l1,r7:l2,r7:l3,r7:l4]', tiles: [[6, 20], [5, 20], [4, 20], [3, 20]] },
    'r8:P1': { kind: 'pitplate' }, 'r8:P2': { kind: 'pitplate' }, 'r8:P3': { kind: 'pitplate' },   // only Sir Rollo, curled up, presses one
    'r8:D1': { when: 'boss' },
    'r9:I1': { piece: 'heartwood', facing: -Math.PI / 2 },
    'r9:X1': { portal: 'lift', to: { realm: 'nook', spawn: 'lift' }, name: 'Root Lift', verb: 'Use', piece: 'root_lift', done: true },
  },
  chests: { 'r4:c1': { gems: 40 }, 'r5:$1': { item: 'lantern' }, 'r6:c1': { gems: 40 }, 'r7:c1': { gems: 40 } },
  spawns: {
    r2: [{ wave: 1, species: 'bat', n: 2, at: [[12, 10], [18, 10]], alt: 2.6, roost: true }],   // asleep up in the ceiling roots
    r3: [{ wave: 1, species: 'slime', n: 2, at: [[3, 12], [7, 12]] }],
    r6: [{ wave: 1, species: 'dimling', n: 3, at: 'e' }],
    r7: [{ wave: 1, species: 'dimling', n: 2, at: [[4, 19], [4, 21]], alt: 1 }],                // over the pit, clear of every landing
  },
  hints: [
    { id: 'under_roots.1', until: ['r3:g1'] },
    { id: 'under_roots.2', after: ['r3:g1'], until: ['r3:k1', 'r2:L1'] },
    { id: 'under_roots.3', has: 'lantern', until: ['r7:bridge'] },
  ],
  // (r3 is cleared before the block moves: a block keeps still while its room's wave is about, dungeons.md#entities)
  solution: [['hit', 'r2:s1'], ['goto', 'r3:b1'], ['open', 'r3:&1'], ['clear', 'r3'], ['push', 'r3:b1', 'S'], ['push', 'r3:b1', 'S'], ['push', 'r3:b1', 'S'],
    ['take', 'r3:k1'], ['unlock', 'r2:L1'], ['hit', 'r4:s1'], ['hit', 'r4:s2'], ['open', 'r4:c1'], ['open', 'r5:$1'],
    ['kindle', 'r6:g1'], ['clear', 'r6'], ['take', 'r6:k1'], ['open', 'r6:%1'], ['open', 'r6:c1'], ['unlock', 'r7:L1'],
    ['kindle', 'r7:l2'], ['kindle', 'r7:l1'], ['kindle', 'r7:l3'], ['kindle', 'r7:l4'], ['open', 'r7:K1'], ['open', 'r7:c1'], ['unlock', 'r7:B1'],
    ['clear', 'r8'], ['goto', 'r9:I1'], ['goto', 'r9:X1']],
};
