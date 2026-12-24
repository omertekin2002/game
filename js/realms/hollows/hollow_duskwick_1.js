// The Ember-Sand Hollow (S-093; docs/roadmap/bible/dungeons.md#h03), a dark puzzle cave behind the Spiral door in a bank of the Ember
// Sands' black dunes: three lanterns on posts of driftwood, low walls to go round, two shy lights, and a root bridge that grows to the
// heart petal once all three are lit. The map is the bible's, copied: room 1 of its composite, with the petal where the door to room 2
// will be. S-093b makes a Deep Hollow of it.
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
    L1: { at: [0, 0], base: 0, mapFromBible: false, reason: 'room 1 of the bible\'s composite alone, the petal at (5,1) and a wall at (10,1): the two rooms behind it are S-093b\'s', map: [
      '###########',
      '#....+....#',
      '#.........#',
      '#____=____#',
      '#____=____#',
      '#.l.....l.#',
      '#.........#',
      '#..##.##..#',
      '#.l.....e.#',
      '#....@....#',
      '#####X#####',
    ] },
  },
  low: { r1: [[3, 7], [4, 7], [6, 7], [7, 7]] },   // (from the way in one sees the far lanterns over them)
  rooms: [{ id: 'r1', name: 'The Ember-Sand Hollow', level: 'L1', box: [0, 0, 11, 11], dark: true }],
  entities: {
    'r1:bridge': { kind: 'bridge', when: 'lit:[r1:l1,r1:l2,r1:l3]', tiles: [[5, 4], [5, 3]] },
  },
  spawns: { r1: [{ wave: 1, species: 'dimling', n: 2, at: [[8, 8], [3, 5]] }] },   // (one by the way in, one beside the lantern at (2,5))
  hints: [{ id: 'hollow_duskwick_1' }],
  solution: [['clear', 'r1'], ['kindle', 'r1:l3'], ['kindle', 'r1:l1'], ['kindle', 'r1:l2'], ['take', 'r1:+1'], ['goto', 'r1:X1']],
};
