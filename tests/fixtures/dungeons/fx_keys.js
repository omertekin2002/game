// S-049 solver fixture: passes. A small key in r1 opens the locked door to r2's gem chest.
export default {
  id: 'fx_keys', name: 'Fixture: keys', kind: 'dungeon', tile: 2, legend: {}, parent: 'sandbox', door: 'fx',
  levels: { L1: { at: [0, 0], base: 0, map: [
    '###X###',
    '#..@..#',
    '#.....#',
    '#..k..#',
    '###L###',
    '#.....#',
    '#..c..#',
    '#######',
  ] } },
  rooms: [
    { id: 'r1', name: 'Key Room', level: 'L1', box: [0, 0, 7, 5] },
    { id: 'r2', name: 'Chest Room', level: 'L1', box: [0, 4, 7, 4] },
  ],
  entities: { 'r1:k1': { when: 'always' } },
  chests: { 'r2:c1': { gems: 40 } },
  spawns: {},
  solution: [['take', 'r1:k1'], ['unlock', 'r1:L1'], ['open', 'r2:c1']],
};
