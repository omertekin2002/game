// Home's worldgen off the main thread (Wave 3; main.js homeWorld), the Pages build's entry: tools/build-pages.mjs bundles
// this file into js/world-worker.bundle.js, with the worldgen code (realms/index.js, world-post.js and everything they
// import, three included) split into a chunk this worker imports only on a cache miss (parsing it is a few hundred ms
// a cache hit never waits for). No blob loader and no source fetches: the build replaces STARSEED_WORLD_TAG with a hash
// of the bundled worldgen chunks, so a deploy that changes worldgen never reads a stale World from IndexedDB. Local dev
// runs js/world-worker.js instead (it is never loaded unbundled: the identifier is only defined by the build).
/* global STARSEED_WORLD_TAG */
import { serveWorld } from './world-worker-core.js';

serveWorld({
  ready: Promise.resolve(),
  tag: () => STARSEED_WORLD_TAG,
  modules: () => Promise.all([import('./realms/index.js'), import('./world-post.js')]),
});
