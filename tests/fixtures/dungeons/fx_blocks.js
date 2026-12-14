// S-049 solver fixture: passes. Push the block south twice onto the hold plate; the plate holds the door to r2 open.
export default {
  id: 'fx_blocks', name: 'Fixture: blocks', kind: 'dungeon', tile: 2, legend: {}, parent: 'sandbox', door: 'fx',
  levels: { L1: { at: [0, 0], base: 0, map: [
    '####X####',
    '#t..@..t#',
    '#.......#',
    '#..b....#',
    '#.......#',
    '#..P...r#',
    '####D####',
    '#...c...#',
    '#########',
  ] } },
  rooms: [
    { id: 'r1', name: 'Block Room', level: 'L1', box: [0, 0, 9, 7] },
    { id: 'r2', name: 'Chest Room', level: 'L1', box: [0, 6, 9, 3] },
  ],
  entities: { 'r1:D1': { when: 'plate:r1:P1' } },
  chests: { 'r2:c1': { gems: 40 } },
  spawns: {},
  solution: [['push', 'r1:b1', 'S'], ['push', 'r1:b1', 'S'], ['open', 'r2:c1']],
};
