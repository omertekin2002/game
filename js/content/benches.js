// Home's five Lamplighter benches (S-082a; docs/roadmap/bible/atlas-home.md#benches, reconciliation R4). Pure data: js/world.js
// placeBenches() puts each on the island and writes W.waystones in this order. Ids are save-stable (S.travel['bench:home:b1']) and
// append-only. `region` is an id of data.js REGIONS; the seated card and the map show `<Region> · <name>`.
//
// near: what the bench stands by, resolved by placeBenches:
//   [x, z]      that point
//   'hoot'      Professor Hoot's spot + 4 m east
//   'bridge'    the east end of the Peaks bridge + 6 m east
//   'jetty'     Nell's Jetty's root + 3 m north (its atlas anchor while no jetty is placed: JETTY)
//   'windmill'  the Meadow Windmill + (its collider's r + 5) m on bearing 150°
// r: the ring round that point (m); Shellby's Bench keeps to his side of the z = 9 test line. faces: the Great Tree, the nearest bend of the Woods path, the nearest water of the river,
// the jetty's middle, the windmill. open: that view is a wide one, so nothing tall may stand in the middle of it (BENCH_VIEW)
export const HOME_BENCHES = [
  { id: 'b1', name: 'Shellby\'s Bench', region: 'village', near: [-6.5, 9.5], r: [0, 3], faces: 'tree' },
  { id: 'b2', name: 'Woods Bench', region: 'woods', near: 'hoot', r: [2, 6], faces: 'woodspath' },
  { id: 'b3', name: 'Peaks Bench', region: 'peaks', near: 'bridge', r: [2, 8], faces: 'river', open: true },
  { id: 'b4', name: 'Shores Bench', region: 'shores', near: 'jetty', r: [0, 4], faces: 'jetty', open: true },
  { id: 'b5', name: 'Meadow Bench', region: 'meadow', near: 'windmill', r: [0, 5], faces: 'windmill', open: true },
];
/** the atlas's anchor of Nell's Jetty (atlas-home.md#placeJetty): its root lands within 1 m of it on seed 7151, its deck runs due south */
export const JETTY = { x: -14, z: 126 };
/** the ground under a bench rises and falls at most this much (m) */
export const BENCH_LEVEL = 0.18;
/** an `open` view (m): over its first `far` nothing that rises more than `tall` over the bench's foot comes within `side` of the
 *  line of sight, and no trunk within `crown`: a pine beside the line hangs its skirts over it */
export const BENCH_VIEW = { far: 15, side: 0.5, crown: 1.5, tall: 1 };
