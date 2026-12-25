// The Moonring Hollow (S-073; docs/roadmap/bible/dungeons.md#h02), a dark puzzle cave behind the stump of a fairy ring in the
// Whispering Woods: a stone, a square plate, and a root bridge that stands only while the stone is on it. The two wall-lanterns
// by the way in are for seeing by; the lever puts the stone back. Over the bridge the heart petal is in a cage of roots (S-093b), which opens once
// the two wall-lanterns beside it are lit. The map is the bible's, copied.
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
      '#l...+...l#',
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
  first: { 'r1:l': [[1, 9], [9, 9]] },   // l1 and l2 are the two by the way in, as before there was a cage: a save from then has them lit, not the two by the petal
  rooms: [{ id: 'r1', name: 'The Moonring Hollow', level: 'L1', box: [0, 0, 11, 11], dark: true }],
  entities: {
    'r1:bridge': { kind: 'bridge', when: 'plate:r1:P1', live: true, tiles: [[5, 4], [5, 3]] },
    'r1:+1': { reliquary: { when: ['lit:[r1:l3,r1:l4]'], say: 'dg.hollow.cage.home_2' } },
  },
  hints: [{ id: 'hollow_home_2', until: ['r1:bridge'] }, { id: 'hollow_home_2.2', after: ['r1:bridge'] }],
  solution: [['push', 'r1:b1', 'E'], ['push', 'r1:b1', 'E'], ['push', 'r1:b1', 'E'], ['push', 'r1:b1', 'E'], ['push', 'r1:b1', 'S'], ['push', 'r1:b1', 'S'],
    ['kindle', 'r1:l3'], ['kindle', 'r1:l4'], ['take', 'r1:+1'], ['goto', 'r1:X1']],
};
