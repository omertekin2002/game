// The Coral Shelf Hollow (S-093; docs/roadmap/bible/dungeons.md#h04), a puzzle cave behind the Spiral door in the cliff of the Coral
// Steps' third terrace: two stones, two square plates, and a root bridge to a bag of gems that stands only while a stone is on each. It is
// not dark. The lever puts both stones back. The map is the bible's, copied. S-093b adds its second stage.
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
      '#....*....#',
      '#.........#',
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
  },
  hints: [{ id: 'hollow_duskwick_2' }],
  solution: [['push', 'r1:b1', 'E'], ['push', 'r1:b1', 'S'], ['push', 'r1:b1', 'S'], ['push', 'r1:b2', 'W'], ['push', 'r1:b2', 'S'], ['push', 'r1:b2', 'S'],
    ['take', 'r1:*1'], ['goto', 'r1:X1']],
};
