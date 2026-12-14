// S-049 solver fixture: fails rule 4 and rule 2. The only key lies behind the first locked door.
export default {
  id: 'fx_softkey', name: 'Fixture: soft key', kind: 'dungeon', tile: 2, legend: {}, parent: 'sandbox', door: 'fx',
  levels: { L1: { at: [0, 0], base: 0, map: [
    '###X###',
    '#..@..#',
    '#.....#',
    '###L###',
    '#..k..#',
    '#.....#',
    '###L###',
    '#..c..#',
    '#######',
  ] } },
  rooms: [
    { id: 'r1', name: 'Entry', level: 'L1', box: [0, 0, 7, 4] },
    { id: 'r2', name: 'Key Room', level: 'L1', box: [0, 3, 7, 4] },
    { id: 'r3', name: 'Chest Room', level: 'L1', box: [0, 6, 7, 3] },
  ],
  entities: {},
  chests: { 'r3:c1': { gems: 40 } },
  spawns: {},
};
