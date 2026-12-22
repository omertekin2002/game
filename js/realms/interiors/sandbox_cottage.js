// The test cottage (S-054; docs/roadmap/steps/M05-M08.md S-054, the map is docs/roadmap/bible/atlas-home.md's cottage
// template): a hidden debug realm (REALMS.sandbox_cottage, recipe 'interior'), one room behind the sandbox's house front.
// Compiled by tests/dungeon-maps.test.js (a sandbox_* id: no bible block).
// furniture: at [col, row] (tile), off [x, z] (m from the tile's centre), rot (degrees: 0 looks south, 90 east), wall
// (on that wall tile's inner face). Column 3 from the door to the fireplace and the tiles beside X stay clear.
export default {
  id: 'sandbox_cottage', name: 'A Test Cottage', sub: 'Please wipe your paws', kind: 'interior', tile: 2,
  palette: { wall: 'plaster', floor: 'planks' },
  parent: 'sandbox', door: 'cottage',
  exit: { realm: 'sandbox', spawn: 'cottage' },
  legend: {},
  levels: {
    L1: { at: [0, 0], base: 0, map: [
      '#w###w#',
      '#.....#',
      '#.....#',
      '#.....#',
      '#..@..#',
      '###X###',
    ] },
  },
  rooms: [{ id: 'r1', name: 'The Test Cottage', level: 'L1', box: [0, 0, 7, 6], ceil: 3 }],
  entities: {},
  furniture: [
    { piece: 'home_bed', at: [1, 1], off: [-0.33, 0.15] },
    { piece: 'home_table', at: [4, 2], off: [0.35, 0] },
    { piece: 'home_chair', at: [4, 2], off: [-0.6, 0], rot: 90 },
    { piece: 'home_chair', at: [5, 2], off: [-0.7, 0], rot: -90 },
    { piece: 'home_shelf', at: [0, 3], off: [0.2, 0], wall: true },
    { piece: 'home_rug', at: [3, 1], off: [0, 1.4] },
    { piece: 'home_fireplace', at: [3, 0], wall: true },
    { piece: 'home_armchair', at: [2, 2], off: [0.05, 0.1], rot: 150 },
  ],
};
