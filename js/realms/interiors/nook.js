// Pip's Nook (S-056a; docs/roadmap/bible/atlas-home.md#pips-nook, docs/roadmap/steps/M05-M08.md S-056a): the room in the
// Great Tree's roots behind the root door (js/world.js placeRootDoor), and the Keepsake Hollow beside it. Hidden until
// Wenna wakes (REALMS.nook). Built by the interior recipe; its pieces are js/props-interior-home.js nook_*.
// The map is atlas-home's two rooms in one: n2 shares n1's east wall. Column 4 from the entry to the windows, row 3 from
// there to the doorway and the tiles Pip uses the ways out from stay clear (js/content/nook.js WALKWAY).
import { KEEPSAKE_SHELVES } from '../../content/nook.js';
const SOUTH = 0, NORTH = Math.PI, EAST = Math.PI / 2;
export default {
  id: 'nook', name: "Pip's Nook", sub: 'Home sweet roots', kind: 'interior', tile: 2,
  palette: { wall: 'wall_rootwood', floor: 'floor_earth' },
  // the house itself (js/props-interior.js layoutDungeon): root ribs on the walls, ceiling and doorways, round
  // knot-hole windows (the painting in them: nook_window, by night nook_window_night), the inside of the root door
  shell: { wall: 'nook_wall', ceiling: 'nook_ceiling', window: 'nook_knothole', arch: 'nook_arch', exit: 'nook_exit', card: 'nook_window' },
  ambience: 'nook_room',
  parent: 'home', door: 'nook_door',
  exit: { realm: 'home', spawn: 'nook_door' },
  entryIn: 1,   // m past the `@`: a camera behind him has room
  legend: {},
  levels: {
    L1: { at: [0, 0], base: 0, map: [
      '###w#w#########',
      '#.......#.....#',
      '#.......#.....#',
      '#.......D.....#',
      '#.......#.....#',
      '#.......#.....#',
      '#^..@..u#######',
      '####X####',
    ] },
  },
  rooms: [
    { id: 'n1', name: "Pip's room", level: 'L1', box: [0, 0, 9, 8], ceil: 3 },
    { id: 'n2', name: 'Keepsake Hollow', level: 'L1', box: [8, 0, 7, 7], ceil: 3 },
  ],
  entities: {
    'n1:@1': { facing: NORTH },
    'n1:D1': { when: 'flag:lanternGot', say: 'home.nook.hollow' },   // (R14: opened at the end of ch7; until then it says what it waits for)
    // the stair down into the first dungeon: portal nook:stair, Pip back up on the `stair` spawn
    'n1:^1': { portal: 'stair', to: { realm: 'under_roots', spawn: 'entry' }, name: 'Under the Roots', needs: 'flag:wennaAwake', back: 'stair', facing: EAST },
    // n1:u1 (7,6), the Lookout stair: a plain wall until S-102 gives it `to`
  },
  arrivals: {
    stair: { at: [2, 6], facing: EAST },   // up from Under the Roots
    lift: { at: [3, 5], facing: SOUTH },   // the root lift (S-060)
  },
  furniture: [
    { piece: 'nook_bed', at: [1, 1], off: [-0.33, 0.4], use: { kind: 'bed', say: 'home.nook.bed' } },
    { piece: 'nook_cabinet', at: [4, 0], wall: true },
    { piece: 'nook_desk', at: [6, 1], off: [1, -0.53] },
    { piece: 'nook_hook', at: [8, 4], wall: true, room: 'n1' },
    { piece: 'nook_rail', at: [8, 5], wall: true, room: 'n1' },
    { piece: 'nook_hatstand', at: [7, 5], off: [0.55, 0.55] },
    { piece: 'nook_frame', at: [0, 3], wall: true },
    { piece: 'nook_sconce', at: [0, 4], wall: true },
    { piece: 'nook_sconce', at: [8, 2], off: [0, 0.68], wall: true, room: 'n1' },   // beside the doorway: the tile's middle is furnishing spot f16's
    // the Keepsake Hollow (S-056b): a shelf a land, each plaque answering Use (js/shelves-mod.js), and two sconces
    ...KEEPSAKE_SHELVES.map((s) => ({ piece: 'nook_shelf', at: s.tile, wall: true, room: 'n2', land: s.land, use: { kind: 'plaque' } })),
    { piece: 'nook_sconce', at: [8, 1], wall: true, room: 'n2' },
    { piece: 'nook_sconce', at: [14, 5], wall: true, room: 'n2' },
  ],
};
