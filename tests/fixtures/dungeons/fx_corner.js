// S-049 solver fixture: fails rule 3. The block can reach the hold plate (W, then S twice from the corner side), but a
// push north traps it against the wall and r1 has no reset lever.
export default {
  id: 'fx_corner', name: 'Fixture: corner', kind: 'dungeon', tile: 2, legend: {}, parent: 'sandbox', door: 'fx',
  levels: { L1: { at: [0, 0], base: 0, map: [
    '###X###',
    '#..@..#',
    '#.b...#',
    '#.....#',
    '#P....#',
    '###D###',
    '#..c..#',
    '#######',
  ] } },
  rooms: [
    { id: 'r1', name: 'Block Room', level: 'L1', box: [0, 0, 7, 6] },
    { id: 'r2', name: 'Chest Room', level: 'L1', box: [0, 5, 7, 3] },
  ],
  entities: { 'r1:D1': { when: 'plate:r1:P1' } },
  chests: { 'r2:c1': { gems: 40 } },
  spawns: {},
  solution: [['push', 'r1:b1', 'W'], ['push', 'r1:b1', 'S'], ['push', 'r1:b1', 'S'], ['open', 'r2:c1']],
};
