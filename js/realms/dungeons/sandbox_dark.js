// The dark test dungeon (S-057; docs/roadmap/steps/M05-M08.md S-057): a hidden debug realm (REALMS.sandbox_dark, recipe
// 'dungeon') for the Glowbud Lantern: two wall-lanterns whose door opens once both are lit, a dark room with a door only
// the Lantern opens, and a dark room with a shy light only lamplight makes solid. Its X leads back to the sandbox's start.
// The step's map has the gem chest straight above the lantern-only door, (7,7) over (7,8): a chest is solid, so nobody
// could reach that door. The chest stands at (11,7) here.
// test_ghost is a debug species (js/ai/test-species.js): the wave spawns only under ?debug=1, as the realm itself.
// The `species` suite plays it as a Dimling (G.debug.dungeon.species, S-058).
export default {
  id: 'sandbox_dark', name: 'Sandbox Dark', sub: 'a test of lanterns', kind: 'dungeon', tile: 2,
  palette: { stone: '#5a3d2b', trim: '#8a5a3c', accent: '#ffcf7a', dark: '#1e1610' },
  music: 'sandbox',
  light: { ambient: 0.55, torches: true, sun: false, tod: 0.5 },
  parent: 'sandbox', door: 'centre',
  exit: { realm: 'sandbox', spawn: 'centre' },
  legend: { g: 'glowbud' },
  needsOnEntry: ['lantern'],
  levels: {
    L1: { at: [0, 0], base: 0, map: [
      '#######X#######',
      '#.....@.......#',
      '#.............#',
      '#l...........l#',
      '#.............#',
      '######g########',
      '#.............#',
      '#..........c..#',
      '#######g#######',
      '#.............#',
      '#.....e.......#',
      '###############',
    ] },
  },
  rooms: [
    { id: 'r1', name: 'The Lantern Hall', level: 'L1', box: [0, 0, 15, 6] },
    { id: 'r2', name: 'The Dark Room', level: 'L1', box: [0, 5, 15, 4], dark: true },
    { id: 'r3', name: 'The Shy Room', level: 'L1', box: [0, 8, 15, 4], dark: true },
  ],
  entities: {
    'r1:@1': { facing: 0 },   // Pip arrives facing south, into the hall
    'r1:g1': { lit: ['r1:l1', 'r1:l2'] },
    'r2:g1': { lanternOnly: true },
  },
  chests: { 'r2:c1': { gems: 40 } },
  spawns: { r3: [{ wave: 1, species: 'test_ghost', n: 1, at: 'e' }] },
  solution: [['kindle', 'r1:l1'], ['kindle', 'r1:l2'], ['open', 'r2:c1'], ['kindle', 'r2:g1'], ['clear', 'r3']],
};
