// The home island recipe's grid dimensions: only the default size. A World reads its own grid from the instance
// (W.size, W.half, W.n; new World(seed, { size })), so code that works on a world reads those, never these.
export const SIZE = 360, HALF = 180, N = SIZE + 1;
export const CHUNK = 40;
export const NCH = Math.ceil(SIZE / CHUNK);
/** the Lamplighter kit's solids (S-082a; docs/roadmap/bible/atlas-isles.md#shared): the `solid` a record of W.waystones or
 *  W.beacons carries, which world-post.js attachPost makes a collider. Half length, half depth and height of a bench; a
 *  beacon's plinth and height at scale 1; a jetty lamp's post */
export const KIT_SOLID = { bench: { hx: 0.9, hz: 0.275, h: 1.35 }, beacon: { r: 0.5, h: 1.6 }, lamp: { r: 0.14, h: 3.2 } };
/** Pip arrives, and stands up, this far (m) in front of a bench */
export const BENCH_FRONT = 1.2;
