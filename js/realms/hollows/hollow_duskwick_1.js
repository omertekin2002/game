// The Ember-Sand Hollow (S-093, S-093b; docs/roadmap/bible/dungeons.md#h03), the first Deep Hollow: three rooms in a row behind the Spiral door in a bank of the Ember
// Sands' black dunes. Room 1: three lanterns on posts of driftwood, low walls to go round, two shy lights, and a root bridge that grows once all three are lit, to the
// door on. Room 2, the Wax Cellar: a stone, its square plate, two wall-lanterns and a shy light; the bridge stands while the stone is on the plate and both are lit, and
// for good once Pip has been over it. Room 3, the Reading Nook, is lit: the heart petal, a page of the Lamplighters' Book pinned to a stone, a jam jar with a note in it,
// and a way out of its own to the same door. The map is the bible's, copied.
export default {
  id: 'hollow_duskwick_1', name: 'The Ember-Sand Hollow', kind: 'hollow', tile: 2,
  palette: { stone: '#8a6a58', trim: '#b08a70', accent: '#ffcf7a', dark: '#1e1412', wall: 'wall_rootwood_hd', floor: 'duskwick_goldsand_hd' },   // (the Great Tree's roots, and the dunes' own sand between them)
  music: 'hollow', ambience: 'dungeon',
  light: { ambient: 0.55, torches: true, sun: false, tod: 0.5, fill: '#ffe0c0', fillK: 0.6, dark: 0.34 },   // (as home's Hollows')
  parent: 'duskwick',
  exit: { realm: 'duskwick', spawn: 'hollow_1' },
  entryIn: 1,   // m past the `@`: a camera behind him has room
  needsOnEntry: ['lantern'],
  levels: {
    L1: { at: [0, 0], base: 0, map: [
      '###############################',
      '#.........D........r#t...+...t#',
      '#.........#..b...P..#.........#',
      '#____=____#l.......l#..?...?..#',
      '#____=____#____=____#.........#',
      '#.l.....l.#____=____#.........#',
      '#.........#.........#.........#',
      '#..##.##..#..e......#.........#',
      '#.l.....e.#.........#.........#',
      '#....@....#.........D.........#',
      '#####X###################X#####',
    ] },
  },
  low: { r1: [[3, 7], [4, 7], [6, 7], [7, 7]] },   // (from the way in one sees the far lanterns over them)
  rooms: [
    { id: 'r1', name: 'The Ember-Sand Hollow', level: 'L1', box: [0, 0, 11, 11], dark: true },
    { id: 'r2', name: 'The Wax Cellar', level: 'L1', box: [10, 0, 11, 11], dark: true },
    { id: 'r3', name: 'The Reading Nook', level: 'L1', box: [20, 0, 11, 11] },
  ],
  entities: {
    'r1:bridge': { kind: 'bridge', when: 'lit:[r1:l1,r1:l2,r1:l3]', tiles: [[5, 4], [5, 3]] },
    'r1:D1': { when: 'always' },
    'r2:b1': { stays: true },
    'r2:bridge': { kind: 'bridge', when: ['plate:r2:P1', 'lit:[r2:l1,r2:l2]'], live: true, stays: 'across', tiles: [[15, 4], [15, 5]] },
    'r2:D1': { when: 'always' },
    'r3:?1': { log: 10, piece: 'page_stone', facing: 0 },   // Lamp Log 10, "Wickhaven", the highest number of Duskwick's
    'r3:?2': { trace: 'hollow_duskwick_1:mote-trace', piece: 'jar_stone', facing: 0 },   // js/content/mote-notes.js
  },
  spawns: {
    r1: [{ wave: 1, species: 'dimling', n: 2, at: [[8, 8], [3, 5]] }],   // (one by the way in, one beside the lantern at (2,5))
    r2: [{ wave: 1, species: 'dimling', n: 1, at: 'e' }],
  },
  dress: { props: [{ piece: 'home_rug', room: 'r3', at: [25, 5] }] },
  hints: [{ id: 'hollow_duskwick_1', until: ['r1:bridge'] }, { id: 'hollow_duskwick_1.2', after: ['r1:bridge'], until: ['r2:bridge'] }],
  solution: [['clear', 'r1'], ['kindle', 'r1:l3'], ['kindle', 'r1:l1'], ['kindle', 'r1:l2'],
    ['clear', 'r2'], ['push', 'r2:b1', 'E'], ['push', 'r2:b1', 'E'], ['push', 'r2:b1', 'E'], ['push', 'r2:b1', 'E'], ['kindle', 'r2:l2'], ['kindle', 'r2:l1'],
    ['goto', 'r3:?1'], ['goto', 'r3:?2'], ['take', 'r3:+1'], ['goto', 'r3:X1']],
};
