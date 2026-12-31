// Pinch's Lighthouse inside (S-075b; docs/roadmap/bible/atlas-home.md#lighthouse, docs/roadmap/steps/M09-M12.md S-075b): the
// Keeper's Room behind the striped tower's door and, up its spiral stair, the Lamp Room with the great lamp and the shelf of
// the Bottle Chain. Its door on the Sunny Shores (HOME_PORTALS home:lighthouse) opens with `lanternGot`. Built by the interior
// recipe; its pieces are js/props-interior-lighthouse.js lh_*, what changes in them js/lighthouse-mod.js.
// The two rooms are two levels: only the stair (a pair of `^`) joins them. l2's `u` is a plain wall until S-102 gives it
// somewhere to go (Pinch's Lookout). Column 3 from the door north, and the tile in front of each `^`, stay clear.
import { BOTTLE_SLOTS } from '../../content/lighthouse.js';
const SOUTH = 0, NORTH = Math.PI, WEST = -Math.PI / 2;
/** a chamfer in each corner of a room of five by five tiles whose first floor tile is (c, r): the tower is round */
const round = (c, r) => [[c, r, 45], [c + 4, r, -45], [c + 4, r + 4, -135], [c, r + 4, 135]].map(([x, z, rot]) => ({
  piece: 'lh_corner', at: [x, z], off: [x === c ? -1 : 1, z === r ? -1 : 1], rot }));
export default {
  id: 'lighthouse', name: "Pinch's Lighthouse", sub: 'Mind the stairs', kind: 'interior', tile: 2,
  palette: { wall: 'plaster', floor: 'planks' },
  shell: { wall: 'lh_wall', ceiling: 'lh_beams', card: 'lh_window', window: 'lh_porthole', arch: 'lh_arch', exit: 'lh_door' },
  parent: 'home', door: 'lighthouse_door',
  exit: { realm: 'home', spawn: 'lighthouse_door' },
  entryIn: 1,   // m past the `@`: a camera behind him has room
  legend: {},
  levels: {
    L1: { at: [0, 0], base: 0, map: [
      '###w###',
      '#.....#',
      '#...^.#',
      '#.....#',
      '#.....#',
      '#..@..#',
      '###X###',
    ] },
    L2: { at: [9, 0], base: 3.2, map: [
      '#######',
      '#.....#',
      '#.....#',
      'u..O..#',
      '#.....#',
      '#.^...#',
      '#######',
    ] },
  },
  rooms: [
    { id: 'l1', name: "Keeper's Room", level: 'L1', box: [0, 0, 7, 7], ceil: 3 },
    { id: 'l2', name: 'Lamp Room', level: 'L2', box: [0, 0, 7, 7], ceil: 3 },
  ],
  entities: {
    'l1:@1': { facing: NORTH },
    // the stair: facing is the side it is climbed from and where Pip steps off at that end; look (else facing) the way he then
    // looks: below across the room, because with the spiral right behind him the third-person camera slides off to its side
    'l1:^1': { pair: 'l2:^1', facing: SOUTH, look: WEST, piece: 'lh_stair' },
    'l2:^1': { pair: 'l1:^1', facing: NORTH, piece: 'lh_well' },
    'l2:O1': { piece: 'lh_lamp', lamp: { light: 2.1, halo: 0.74, power: 1.6 } },
  },
  // (at: tiles of the whole grid, so l2's are its own + 9 columns)
  furniture: [
    { piece: 'lh_hammock', at: [1, 3], off: [-0.1, -0.4], use: { kind: 'look', name: 'home.lh.hammock.name', say: 'home.lh.hammock', tall: [0.3, 0.9, 0.9] } },
    { piece: 'lh_ship', at: [6, 4], wall: true, use: { kind: 'look', name: 'home.lh.ship.name', say: 'home.lh.ship', tall: [0.95, 1.35, 0.45] } },
    { piece: 'lh_lantern', at: [0, 4], wall: true, off: [0, 0.35] },
    { piece: 'lh_rope', at: [5, 5], off: [-0.75, 0.2] },
    { piece: 'home_table', at: [1, 4], off: [-0.2, 0.55], rot: 90 },
    { piece: 'home_chair', at: [1, 4], off: [0.62, 0.5], rot: -80 },
    { piece: 'home_rug', at: [3, 3], rot: 90 },
    ...round(1, 1),
    { piece: 'lh_shelf', at: [12, 0], wall: true, use: BOTTLE_SLOTS.map((s) => ({ kind: 'shelfbottle', n: s.n, at: [s.x, s.y] })) },
    { piece: 'lh_porthole', at: [11, 0], wall: true },
    { piece: 'lh_porthole', at: [13, 0], wall: true },
    { piece: 'lh_rope', at: [14, 5], off: [-0.7, -0.2] },
    ...round(10, 1),
  ],
};
