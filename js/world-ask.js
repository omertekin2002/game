// The page's side of the world worker (js/world-worker-core.js): a World generated off the main thread and made whole again. Home's at the boot (js/main.js homeWorld),
// and since S-087b a land's: the whole of it under the sailing card (js/realms/manager.js), or only a sample of what it is made of, for the warm-up at the jetty
// (js/land-ahead.js). One request, one answer, one worker: it closes itself once it has answered.
import { World } from './world.js';
import { CellGrid } from './world-collide.js';
import { Noise, RNG } from './util.js';
import { PALETTES, REALMS, RECIPES } from './realms/index.js';
import { paletteOf } from './realms/palettes.js';
import { REGIONS } from './data.js';

/**
 * ask a worker of its own for `msg` ({ seed, cache, detail }: home; { realm }: that land's World; { realm, sample: true }: js/realms/sample.js sampleOf it).
 * → { done: Promise of read(answer) or null (no worker, an error, nothing within `limit` ms: whoever asked does it himself), stop() (the worker gone, done null) }.
 * read(d, t0) runs in the message's own task, t0 its start; what it throws counts as an error. warn(why): told of a failure, not of stop()
 */
export function askWorker(msg, { read = (d) => d, limit = 30000, warn = null } = {}) {
  let wk = null, timer = 0, settled = false, out;
  const done = new Promise((r) => { out = r; });
  const end = (v) => { if (settled) return; settled = true; clearTimeout(timer); out(v); };
  const stop = () => { if (settled) return; try { if (wk) wk.terminate(); } catch (e) { /* gone */ } end(null); };
  const fail = (why) => { if (settled) return; if (warn) warn(why); stop(); };
  if (typeof Worker !== 'function' || (typeof location !== 'undefined' && /[?&]noworker=1/.test(location.search))) { end(null); return { done, stop }; }
  // the Pages build (tools/build-pages.mjs) bundles the worker and defines STARSEED_BUNDLE; local dev runs the source
  const file = typeof STARSEED_BUNDLE !== 'undefined' ? './world-worker.bundle.js' : './world-worker.js';
  try { wk = new Worker(new URL(file, import.meta.url), { type: 'module' }); } catch (e) { fail(e); return { done, stop }; }
  timer = setTimeout(() => fail(`no answer after ${limit / 1000} s`), limit);
  // (after home's World arrives the worker may still be writing it to IndexedDB: it closes itself when done)
  wk.onmessage = (e) => {
    if (settled) return;
    const t0 = performance.now();   // (the message is put together again as its data is first read)
    try { const d = e.data || {}; if (d.error) throw new Error(d.error); end(read(d, t0)); } catch (err) { fail(err); }
  };
  wk.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); fail((e && e.message) || 'worker error'); };
  wk.onmessageerror = () => fail('message could not be read');
  wk.postMessage(msg);
  return { done, stop };
}

/** a structured-clone World (worker / IndexedDB) made whole again: the class prototypes come back (World or the land's recipe, the collider
 *  hash and placement grids, the noise) and the tables the page shares (home's palette and regions; a land's palette and registry row); the object
 *  graph inside (c.prop, o.collider, the hash's cells) survived the clone as it was. W.rng (a closure) is a fresh one:
 *  nothing reads it after generate → World */
export function hydrateWorld(w, src) {
  if (!w || !(w.H instanceof Float32Array) || !Array.isArray(w.props) || !Array.isArray(w.deco) || !Array.isArray(w.colliders) ||
    !w.cHash || !Array.isArray(w.cHash.cells) || !w._postAttached) throw new Error('incomplete World from the worker');
  const R = Object.hasOwn(REALMS, w.realm) ? REALMS[w.realm] : null, home = w.realm === 'home', C = R && !home ? RECIPES[R.recipe] : World;
  if (!R || !C) throw new Error('no such World: ' + w.realm);
  Object.setPrototypeOf(w, C.prototype);
  for (const k of ['cHash', '_ph']) if (w[k] && typeof w[k] === 'object') Object.setPrototypeOf(w[k], CellGrid.prototype);
  if (w.noise && typeof w.noise === 'object') Object.setPrototypeOf(w.noise, Noise.prototype);
  w.rng = new RNG(w.seed * 7 + 3);
  if (home) { w.palette = PALETTES.home; w.regions = REGIONS; } else { w.R = R; w.palette = paletteOf(R.palette); }
  w._src = src;
  return w;
}

/** land `id`'s World from a worker → { done: Promise of the World or null, stop() }. W._took: the ms the page itself spent on taking it in */
export function askLand(id, limit) {
  return askWorker({ realm: id }, { limit, read(d, t0) {
    const W = hydrateWorld(d.world, 'worker');
    if (W.realm !== id) throw new Error('another land: ' + W.realm);
    W._took = performance.now() - t0;
    return W;
  } });
}
