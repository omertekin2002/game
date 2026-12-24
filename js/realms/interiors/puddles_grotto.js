// Puddle's Grotto, under the village well (S-077; docs/roadmap/bible/atlas-home.md#puddles-grotto, side-content.md#ss-07): where the tiny
// frog in the well lives, dark until Pip lights its four lanterns. The well leads down to it (js/content/portals.js home:well) once he has
// peeked in with the Lantern. The realm is a home interior (REALMS.puddles_grotto), but a cave with water, darkness and two Dimlings and no
// house, so the dungeon recipe builds it (`kind: 'cave'`) and its map is in the dungeons' letters: the bible's `t` is the unlit lantern `l`,
// its curtain `D` the glowbud door `g`, the other `D`s are open arches, its pond `~`, its shy stones `S` a hidden bridge `=`; the pad (`i`),
// Puddle (`n`) and his treasure box (`o`) are letters of its own. One level: the bible's three rooms, one tile further east.
const SOUTH = 0, NORTH = Math.PI;
export default {
  id: 'puddles_grotto', name: "Puddle's Grotto", sub: 'Drip, drip, splash', kind: 'cave', tile: 2,
  palette: { stone: '#7a8a9a', trim: '#4a5a6a', accent: '#ffe7a0', dark: '#121a24', wall: 'wall_stone_hd', floor: 'wall_stone_hd', wash: '#a9c2e6', water: '#3fa79a' },
  music: 'hollow', ambience: 'dungeon',
  light: { ambient: 0.62, torches: true, sun: false, tod: 0.5, fill: '#cfe0f0', fillK: 0.35, dark: 0.25 },
  parent: 'home',
  exit: { realm: 'home', spawn: 'well' },
  entryIn: 1,   // m past the `@`: a camera behind him has room
  needsOnEntry: ['lantern'],
  legend: { g: 'glowbud', n: 'npc', i: 'item', o: 'curio' },
  levels: {
    L1: { at: [0, 0], base: 0, map: [
      ' ####### ',
      ' #..X..# ',
      ' #..@..# ',
      ' #l...l# ',
      ' #.....# ',
      ' ###g### ',
      '####O####',
      '#l.....l#',
      '#.......#',
      '#~~===~~#',
      '#~~===~~#',
      '#i......#',
      '#.......#',
      '####O####',
      ' ###O### ',
      ' #.....# ',
      ' #.~n~.# ',
      ' #.~~~.# ',
      ' #..o..# ',
      ' ####### ',
    ] },
  },
  // (bright: lit, a room is dark no more. The last has no lantern of its own: it is the light from the well, once he has his pad again)
  rooms: [
    { id: 'g1', name: 'Bucket Landing', level: 'L1', box: [1, 0, 7, 6], dark: true, bright: 'lit:[g1:l1,g1:l2]' },
    { id: 'g2', name: 'Lily Pond', level: 'L1', box: [0, 6, 9, 8], dark: true, bright: 'lit:[g2:l1,g2:l2]', back: [4, 7], facing: SOUTH },   // (whoever steps in the pond comes out at the north door)
    { id: 'g3', name: "Puddle's Pool", level: 'L1', box: [1, 14, 7, 6], dark: true, bright: 'flag:ss07.done', back: [4, 15], facing: SOUTH },
  ],
  entities: {
    'g1:@1': { facing: SOUTH },
    'g1:X1': { verb: 'Climb', name: 'Bucket rope', piece: 'bucket_rope', arch: false, lamp: { light: 3, halo: 4.6, power: 0.6 } },
    // the sleeping glowbuds: awake once the lit Lantern is near, or their own two lanterns are lit (the Lantern goes down in the light)
    'g1:g1': { near: true, lit: ['g1:l1', 'g1:l2'], piece: ['bud_curtain:l', 'bud_curtain:r'], name: 'side.ss07.curtain' },
    'g2:stones': { kind: 'bridge', when: 'lit:[g2:l1,g2:l2]', piece: 'shy_stone', rise: 0.6 },
    'g2:i1': { item: 'lily_pad', piece: 'lily_pad' },
    'g3:n1': { who: 'puddle', facing: NORTH, piece: 'mushroom_stool', lift: 0.4, r: 0.24, h: 0.42, lamp: { light: 0.7, halo: 0.34, power: 0.4 } },
    'g3:o1': { piece: 'treasure_box', facing: NORTH, off: [0.6, 0.1], r: 0.34, h: 0.45, name: 'home.grotto.box.name', say: 'home.grotto.box' },
  },
  litFlag: 'ss07.lamps',   // the quest's count of the four
  spawns: { g2: [{ wave: 1, species: 'dimling', n: 2, at: [[2, 9], [6, 9]] }] },   // over the pond's north half, the only two (R6)
  dress: {
    drips: true,
    props: [
      { piece: 'glowcaps', room: 'g1', at: [2, 1], off: [-0.45, -0.45] }, { piece: 'glowcaps', room: 'g1', at: [6, 4], off: [0.5, 0.45], rot: 200 },
      { piece: 'cave_fern', room: 'g1', at: [6, 1], off: [0.45, -0.45], rot: 40 }, { piece: 'cave_fern', room: 'g1', at: [2, 4], off: [-0.5, 0.45], rot: 150 },
      { piece: 'pond_pads', room: 'g2', at: [1, 9], y: -0.29 }, { piece: 'pond_pads', room: 'g2', at: [7, 10], y: -0.29, rot: 130 },
      { piece: 'cave_fern', room: 'g2', at: [7, 12], off: [0.5, 0.45], rot: 220 }, { piece: 'glowcaps', room: 'g2', at: [1, 12], off: [-0.5, 0.5], rot: 90 },
      { piece: 'glowcaps', room: 'g2', at: [7, 8], off: [0.55, 0], rot: 270 },
      // his secret garden (cast.md#puddle)
      { piece: 'glowcaps', room: 'g3', at: [2, 15], off: [-0.5, -0.5] }, { piece: 'glowcaps', room: 'g3', at: [6, 15], off: [0.5, -0.5], rot: 100 },
      { piece: 'glowcaps', room: 'g3', at: [2, 18], off: [-0.5, 0.5], rot: 60 }, { piece: 'glowcaps', room: 'g3', at: [6, 18], off: [0.5, 0.5], rot: 300 },
      { piece: 'cave_fern', room: 'g3', at: [2, 17], off: [-0.6, 0.2], rot: 90 }, { piece: 'cave_fern', room: 'g3', at: [6, 16], off: [0.6, 0], rot: 270 },
      { piece: 'pond_pads', room: 'g3', at: [5, 17], off: [0, -0.2], y: -0.29, rot: 40 },
    ],
  },
  solution: [['kindle', 'g1:l1'], ['kindle', 'g1:l2'], ['clear', 'g2'], ['kindle', 'g2:l1'], ['kindle', 'g2:l2'], ['goto', 'g2:i1'], ['goto', 'g3:n1'], ['goto', 'g3:o1'], ['goto', 'g1:X1']],
};
