// The Glow-Ring Hollow (S-073; docs/roadmap/bible/dungeons.md#h01), a dark puzzle cave behind the stump of a fairy ring in the
// Whispering Woods: four wall-lanterns, two shy lights, and a root bridge that grows to the heart petal once all four are lit.
// The map is the bible's, copied. S-093b adds its second stage.
export default {
  id: 'hollow_home_1', name: 'The Glow-Ring Hollow', kind: 'hollow', tile: 2,
  palette: { stone: '#5a3d2b', trim: '#8a5a3c', accent: '#ffcf7a', dark: '#1e1610', wall: 'wall_rootwood_hd', floor: 'wall_moss_hd' },
  music: 'hollow', ambience: 'dungeon',
  light: { ambient: 0.55, torches: true, sun: false, tod: 0.5, fill: '#ffe9c8', fillK: 0.6, dark: 0.34 },   // (as Under the Roots': the root walls are dark)
  parent: 'home',
  exit: { realm: 'home', spawn: 'hollow_1' },
  entryIn: 1,   // m past the `@`: a camera behind him has room
  needsOnEntry: ['lantern'],
  levels: {
    L1: { at: [0, 0], base: 0, map: [
      '###########',
      '#....+....#',
      '#.........#',
      '#____=____#',
      '#____=____#',
      '#.........#',
      '#l.......l#',
      '#.........#',
      '#l.......l#',
      '#....@....#',
      '#####X#####',
    ] },
  },
  rooms: [{ id: 'r1', name: 'The Glow-Ring Hollow', level: 'L1', box: [0, 0, 11, 11], dark: true }],
  entities: {
    'r1:bridge': { kind: 'bridge', when: 'lit:[r1:l1,r1:l2,r1:l3,r1:l4]', tiles: [[5, 4], [5, 3]] },
  },
  spawns: { r1: [{ wave: 1, species: 'dimling', n: 2, at: [[3, 6], [7, 6]] }] },
  hints: [{ id: 'hollow_home_1' }],
  solution: [['clear', 'r1'], ['kindle', 'r1:l3'], ['kindle', 'r1:l1'], ['kindle', 'r1:l2'], ['kindle', 'r1:l4'], ['take', 'r1:+1'], ['goto', 'r1:X1']],
};
