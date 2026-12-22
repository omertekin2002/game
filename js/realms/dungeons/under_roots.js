// Under the Roots, the first dungeon (docs/roadmap/bible/dungeons.md#d1; docs/roadmap/steps/M05-M08.md S-059): what Sir Rollo
// rolled smooth beneath the Great Tree, reached by the stair in Pip's Nook. It teaches the grammar of every later one: a
// crystal lights lanterns, lanterns open a bud, a block holds a plate, a key opens a door, a trench is hopped, and the
// Glowbud Lantern waits in the middle. Hidden (REALMS.under_roots) until Wenna wakes.
// S-059 has r1 to r5: the bible's map cut at row 24, with r6 and r7 left out and the two bud doors to r6, (15,16) and
// (20,20), walls. S-060 puts the rest of the map in and adds its rows below; nothing here moves, entity ids included.
export default {
  id: 'under_roots', name: 'Under the Roots', sub: 'beneath the Great Tree', kind: 'dungeon', tile: 2,
  size: 112,   // (the whole dungeon's: the views and the prints of these rooms stay put as it grows)
  palette: { stone: '#5a3d2b', trim: '#8a5a3c', accent: '#ffcf7a', moss: '#6f8f3a', dark: '#1e1610', wall: 'wall_rootwood_hd', floor: 'wall_moss_hd' },
  music: 'under_roots', ambience: 'under_roots',
  light: { ambient: 0.55, torches: true, sun: false, tod: 0.5, fill: '#ffe9c8', fillK: 0.6 },   // (fill: the root walls are dark)
  parent: 'home',
  exit: { realm: 'nook', spawn: 'stair' },
  legend: { g: 'glowbud' },
  needsOnEntry: [],
  levels: {
    L1: { at: [0, 0], base: 0, mapFromBible: false, reason: 'partial map: r6-r9 arrive in S-060', map: [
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
      '##########################D####',
      '                    #t.......t#',
      '                    #.........#',
      '                    #...111...#',
      '                    #...1$1...#',
      '                    #...111...#',
      '                    #.........#',
      '                    #t.......t#',
      '                    ###########',
    ] },
  },
  levelsToCome: { LA: "the Lamplighters' cellars arrive in S-060b" },
  rooms: [
    { id: 'r1', name: 'The Root Stair', level: 'L1', box: [10, 0, 11, 9] },
    { id: 'r2', name: 'The Drip Hall', level: 'L1', box: [10, 8, 11, 9] },
    { id: 'r3', name: 'The Rolled Tunnel', level: 'L1', box: [0, 8, 11, 9] },
    { id: 'r4', name: 'The Echo Gallery', level: 'L1', box: [20, 8, 11, 9], echo: [0.25, -8] },
    { id: 'r5', name: 'The Bud Chamber', level: 'L1', box: [20, 16, 11, 9] },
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
  },
  chests: { 'r4:c1': { gems: 40 }, 'r5:$1': { item: 'lantern' } },
  spawns: {
    r2: [{ wave: 1, species: 'bat', n: 2, at: [[12, 10], [18, 10]], alt: 2.6, roost: true }],   // asleep up in the ceiling roots
    r3: [{ wave: 1, species: 'slime', n: 2, at: [[3, 12], [7, 12]] }],
  },
  hints: [
    { id: 'under_roots.1', until: ['r3:g1'] },
    { id: 'under_roots.2', after: ['r3:g1'], until: ['r3:k1', 'r2:L1'] },
  ],
  // (r3 is cleared before the block moves: a block keeps still while its room's wave is about, dungeons.md#entities)
  solution: [['hit', 'r2:s1'], ['goto', 'r3:b1'], ['open', 'r3:&1'], ['clear', 'r3'], ['push', 'r3:b1', 'S'], ['push', 'r3:b1', 'S'], ['push', 'r3:b1', 'S'],
    ['take', 'r3:k1'], ['unlock', 'r2:L1'], ['hit', 'r4:s1'], ['hit', 'r4:s2'], ['open', 'r4:c1'], ['open', 'r5:$1']],
};
