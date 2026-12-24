// The Moonring Hollow (S-073; docs/roadmap/bible/dungeons.md#h02), a dark puzzle cave behind the stump of a fairy ring in the
// Whispering Woods: a stone, a square plate, and a root bridge that stands only while the stone is on it. The two wall-lanterns
// are for seeing by; the lever puts the stone back. The map is the bible's, copied. S-093b adds its second stage.
export default {
  id: 'hollow_home_2', name: 'The Moonring Hollow', kind: 'hollow', tile: 2,
  palette: { stone: '#5a3d2b', trim: '#8a5a3c', accent: '#ffcf7a', dark: '#1e1610', wall: 'wall_rootwood_hd', floor: 'wall_moss_hd' },
  music: 'hollow', ambience: 'dungeon',
  light: { ambient: 0.55, torches: true, sun: false, tod: 0.5, fill: '#ffe9c8', fillK: 0.6, dark: 0.34 },   // (as Under the Roots': the root walls are dark)
  parent: 'home',
  exit: { realm: 'home', spawn: 'hollow_2' },
  entryIn: 1,   // m past the `@`: a camera behind him has room
  needsOnEntry: ['lantern'],
  levels: {
    L1: { at: [0, 0], base: 0, map: [
      '###########',
      '#....+....#',
      '#.........#',
      '#____=____#',
      '#____=____#',
      '#........r#',
      '#..b......#',
      '#.........#',
      '#......P..#',
      '#l...@...l#',
      '#####X#####',
    ] },
  },
  rooms: [{ id: 'r1', name: 'The Moonring Hollow', level: 'L1', box: [0, 0, 11, 11], dark: true }],
  entities: {
    'r1:bridge': { kind: 'bridge', when: 'plate:r1:P1', live: true, tiles: [[5, 4], [5, 3]] },
  },
  hints: [{ id: 'hollow_home_2' }],
  solution: [['push', 'r1:b1', 'E'], ['push', 'r1:b1', 'E'], ['push', 'r1:b1', 'E'], ['push', 'r1:b1', 'E'], ['push', 'r1:b1', 'S'], ['push', 'r1:b1', 'S'],
    ['take', 'r1:+1'], ['goto', 'r1:X1']],
};
