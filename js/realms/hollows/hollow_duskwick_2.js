// The Coral Shelf Hollow (S-093; docs/roadmap/bible/dungeons.md#h04), a puzzle cave behind the Spiral door in the cliff of the Coral
// Steps' third terrace: two stones, two square plates, and a root bridge that stands only while a stone is on each. It is
// not dark. The lever puts both stones back. Over the bridge a bag of gems is in a cage of roots (S-093b): as the bridge comes up two shy lights rise beside it, solid in
// lamplight only, and the cage opens once they are gone and the crystal on the root in the corner is lit. The map is the bible's, copied.
export default {
  id: 'hollow_duskwick_2', name: 'The Coral Shelf Hollow', kind: 'hollow', tile: 2,
  palette: { stone: '#8a7078', trim: '#a88a88', accent: '#ffcf7a', dark: '#241a22', wall: 'duskwick_basalt_hd', floor: 'duskwick_coral_hd' },   // (the terrace's black rock over the reef's pale coral sand)
  music: 'hollow', ambience: 'dungeon',
  light: { ambient: 0.55, torches: true, sun: false, tod: 0.5, fill: '#ffe9d8', fillK: 0.6 },
  parent: 'duskwick',
  exit: { realm: 'duskwick', spawn: 'hollow_2' },
  entryIn: 1,   // m past the `@`: a camera behind him has room
  needsOnEntry: ['lantern'],
  levels: {
    L1: { at: [0, 0], base: 0, map: [
      '###########',
      '#....*..2s#',
      '#.......22#',
      '#____=____#',
      '#____=____#',
      '#.........#',
      '#.b.....b.#',
      '#.........#',
      '#..P...P..#',
      '#r...@....#',
      '#####X#####',
    ] },
  },
  rough: { r1: [[1, 8], [2, 9], [5, 8], [5, 9]] },   // roots round the lever and inside the door: without them the two stones could shut either in, for good
  rooms: [{ id: 'r1', name: 'The Coral Shelf Hollow', level: 'L1', box: [0, 0, 11, 11] }],
  entities: {
    'r1:bridge': { kind: 'bridge', when: 'plates:[r1:P1,r1:P2]', live: true, tiles: [[5, 4], [5, 3]] },
    'r1:*1': { reliquary: { when: ['clear', 'switch:r1:s1'], say: 'dg.hollow.cage.duskwick_2' } },
  },
  spawns: { r1: [{ wave: 1, species: 'dimling', n: 2, at: [[3, 1], [7, 2]], when: 'plates:[r1:P1,r1:P2]', lamp: true }] },
  hints: [{ id: 'hollow_duskwick_2', until: ['r1:bridge'] }, { id: 'hollow_duskwick_2.2', after: ['r1:bridge'] }],
  solution: [['push', 'r1:b1', 'E'], ['push', 'r1:b1', 'S'], ['push', 'r1:b1', 'S'], ['push', 'r1:b2', 'W'], ['push', 'r1:b2', 'S'], ['push', 'r1:b2', 'S'],
    ['clear', 'r1'], ['hit', 'r1:s1'], ['take', 'r1:*1'], ['goto', 'r1:X1']],
};
