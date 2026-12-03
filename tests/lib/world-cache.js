// The shared world cache for post-pass tests (docs/roadmap/bible/atlas-home.md #passes rule 9a, S-004; S-016 extends it):
// one generateWorld(seed) per seed per test process, so every post-pass test on seeds 1-40 shares a single generation.
// The worlds are read-only: a test must never change one.
import { generateWorld } from '../../js/world.js';

const all = new Map(), none = new Map();

/** generateWorld(seed) with every post-pass, memoised per process */
export function worldAll(seed) {
  if (!all.has(seed)) all.set(seed, generateWorld(seed));
  return all.get(seed);
}

/** generateWorld(seed, { postPasses: false }): the island before any post-pass ran, memoised per process (S-016) */
export function worldNone(seed) {
  if (!none.has(seed)) none.set(seed, generateWorld(seed, { postPasses: false }));
  return none.get(seed);
}
