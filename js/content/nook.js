// Pip's Nook as content (docs/roadmap/bible/atlas-home.md#pips-nook). Pure data over js/realms/interiors/nook.js's map
// (its composite tiles, [column, row]).

/** the 24 furnishing spots of S-302 (js/realms/interiors/nook.js keeps its own pieces off them): cls F a floor tile, R a rug
 *  decal over tiles `at` to `to`, W a wall tile, C a ceiling hang over the tile. n2's are the atlas's own tiles + 8 columns */
export const FURNISHING_SPOTS = [
  { id: 'f01', room: 'n1', cls: 'F', at: [2, 1] }, { id: 'f02', room: 'n1', cls: 'F', at: [3, 1] },
  { id: 'f03', room: 'n1', cls: 'F', at: [5, 1] }, { id: 'f04', room: 'n1', cls: 'F', at: [7, 2] },
  { id: 'f05', room: 'n1', cls: 'F', at: [1, 3] }, { id: 'f06', room: 'n1', cls: 'F', at: [1, 4] },
  { id: 'f07', room: 'n1', cls: 'F', at: [7, 4] }, { id: 'f08', room: 'n1', cls: 'F', at: [1, 5] },
  { id: 'f09', room: 'n1', cls: 'F', at: [2, 5] }, { id: 'f10', room: 'n1', cls: 'F', at: [6, 5] },
  { id: 'f11', room: 'n1', cls: 'R', at: [3, 2], to: [5, 4] }, { id: 'f12', room: 'n1', cls: 'F', at: [5, 5] },
  { id: 'f13', room: 'n1', cls: 'W', at: [0, 2] }, { id: 'f14', room: 'n1', cls: 'W', at: [0, 5] },
  { id: 'f15', room: 'n1', cls: 'W', at: [8, 1] }, { id: 'f16', room: 'n1', cls: 'W', at: [8, 2] },
  { id: 'f17', room: 'n1', cls: 'W', at: [2, 7] }, { id: 'f18', room: 'n1', cls: 'W', at: [6, 7] },
  { id: 'f19', room: 'n1', cls: 'W', at: [1, 0] }, { id: 'f20', room: 'n1', cls: 'C', at: [2, 2] },
  { id: 'f21', room: 'n1', cls: 'C', at: [6, 3] }, { id: 'f22', room: 'n2', cls: 'F', at: [9, 5] },
  { id: 'f23', room: 'n2', cls: 'F', at: [13, 5] }, { id: 'f24', room: 'n2', cls: 'C', at: [11, 3] },
];

/** the Keepsake Hollow's eleven shelves (S-056b), in the order the lands open: the wall tile each hangs on, its four niches'
 *  keepsake ids left to right (S.secrets: home's are the shipped SECRETS in their table order, the others filled as their
 *  lands ship) and the text id of the land's fifth line, read off the plaque once all four are home (js/shelves.js; each
 *  land's atlas step adds its own) */
const shelf = (land, tile, short) => ({ land, tile, ids: [1, 2, 3, 4].map((n) => `${land}:k${n}`), line: short + '.nook.plaque' });
export const KEEPSAKE_SHELVES = [
  { land: 'home', tile: [9, 0], ids: ['acorn', 'stone', 'bottle', 'pouch'], line: 'home.nook.plaque.home' },
  shelf('duskwick', [10, 0], 'cc'), shelf('pinewhistle', [11, 0], 'pw'), shelf('archwater', [12, 0], 'aw'),
  shelf('threemills', [14, 1], 'tm'), shelf('rootdeep', [14, 2], 'rd'), shelf('glassway', [14, 3], 'gw'), shelf('kettle', [14, 4], 'ke'),
  shelf('saltglass', [10, 6], 'sg'), shelf('driftholm', [11, 6], 'dh'), shelf('starmeadow', [12, 6], 'sm'),
];

/** the floor tiles nothing solid may stand on: column 4 from the entry to the windows, row 3 on to the doorway (and the tile
 *  beyond it), and where Pip uses each way out from: beside the stair (1,6), the Lookout stair (7,6) and the door (4,7) */
export const WALKWAY = [
  ...[1, 2, 3, 4, 5, 6].map((r) => [4, r]), [5, 3], [6, 3], [7, 3], [9, 3], [2, 6], [6, 6], [3, 6], [5, 6],
];
