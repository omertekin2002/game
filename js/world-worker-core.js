// What both world-worker entries share (Wave 3; main.js homeWorld): asked for { seed, cache, detail }, the worker
//  - cache: reads IndexedDB (DB starseed-world-v1, key home:<seed>:<tag of the worldgen code>) and, on a hit, posts that
//    World back without generating anything;
//  - otherwise runs generateRealm('home', { seed }) + attachPost, as the main thread would, writes the result to
//    IndexedDB (cache) and posts it;
//  - detail: also posts the terrain's noise (128²) and grain (256²) bytes (js/terrain-noise.js), so the main thread does
//    not compute them (main.js hands them to terrain.js seedNoiseGrain).
// The posted World is the structured clone of the generated one (internal references such as c.prop / o.collider
// survive the clone); a cached one hands its big typed arrays over (transferred, not copied). main.js puts the prototypes
// back (World, CellGrid, Noise: js/world-ask.js hydrateWorld) and the shared tables decorateHome links (palette, regions). W.rng is a closure, so it
// stays here. Errors post { error }; main.js then generates on the main thread.
// The entries differ in how they reach the worldgen code: js/world-worker.js (local dev, no build) loads the module graph
// itself through blobs; the Pages build's js/world-worker.bundle.js (tools/build-pages.mjs) imports a bundled chunk.
// S-087b: asked for { realm }, it makes that land's World the same way and hands it over whole (its typed arrays transferred, never cached); with sample: true only what
// it is made of (js/realms/sample.js). The page's side of all of it is js/world-ask.js.
import { grainPixels, noisePixels } from './terrain-noise.js';
import { sampleOf } from './realms/sample.js';

const DB = 'starseed-world-v1', STORE = 'worlds';

// ------------------------------------------------------------------ IndexedDB (one World kept: the last seed generated)
const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
function openDb() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
    r.onblocked = () => no(new Error('blocked'));
  });
}
const idbGet = (db, key) => req(db.transaction(STORE, 'readonly').objectStore(STORE).get(key));
/** replace the store's content with `rec` under `key` → resolves when committed */
function idbPut(db, key, rec) {
  return new Promise((ok, no) => {
    const tx = db.transaction(STORE, 'readwrite'), st = tx.objectStore(STORE);
    st.clear();
    st.put(rec, key);   // (the value is cloned here, synchronously)
    tx.oncomplete = () => ok();
    tx.onerror = tx.onabort = () => no(tx.error);
  });
}

/** the ArrayBuffers behind the World's typed arrays (top level and one level down), each once */
function buffers(w) {
  const out = new Set();
  const add = (v) => { if (ArrayBuffer.isView(v) && v.buffer.byteLength > 0 && !(typeof SharedArrayBuffer === 'function' && v.buffer instanceof SharedArrayBuffer)) out.add(v.buffer); };
  for (const k in w) {
    const v = w[k];
    if (ArrayBuffer.isView(v)) add(v);
    else if (v && typeof v === 'object' && !Array.isArray(v)) for (const j in v) add(v[j]);
  }
  return [...out];
}

/** the terrain detail bytes (transferred with the message) → [{ noise, grain } | null, transfer list] */
function detailMaps(want) {
  if (!want) return [null, []];
  try {
    const noise = noisePixels(128).buffer, grain = grainPixels(256).buffer;
    return [{ noise, grain }, [noise, grain]];
  } catch (e) { return [null, []]; }   // main.js computes them itself
}

/**
 * Answer the page's one request. ready: a Promise that settles once the worldgen code can be asked for (its sources
 * loaded); tag(): the cache key's code tag (call after ready); modules(): Promise of [realms/index.js, world-post.js].
 * The database opens from the start, alongside whatever `ready` waits for (it needs no key)
 */
export function serveWorld({ ready, tag, modules }) {
  const dbP = typeof indexedDB !== 'undefined' ? new Promise((ok) => { try { openDb().then(ok, () => ok(null)); } catch (e) { ok(null); } }) : null;
  self.onmessage = async (e) => {
    const { seed, cache, detail, realm, sample } = e.data || {};
    let db = null;
    try {
      await ready;
      if (realm) {   // S-087b: a land
        if (dbP) dbP.then((d) => d && d.close());
        const [{ generateRealm }, { attachPost }] = await modules(), w = generateRealm(realm);
        attachPost(w);
        w.rng = null;
        if (sample) self.postMessage({ sample: sampleOf(w) }); else self.postMessage({ world: w }, buffers(w));
        self.close();
        return;
      }
      const key = `home:${seed}:${tag()}`;
      if (cache && dbP) {
        try {
          db = await dbP;
          const hit = db && (await idbGet(db, key));
          if (hit && hit.realm === 'home' && hit.seed === seed && hit.H) {
            const [maps, xfer] = detailMaps(detail);
            self.postMessage({ world: hit, src: 'cache', key, detail: maps }, buffers(hit).concat(xfer));
            db.close();
            self.close();
            return;
          }
        } catch (err) { db = null; }   // private mode, quota, a blocked upgrade: generate without the cache
      } else if (dbP) dbP.then((d) => d && d.close());   // ?nocache=1: neither read nor written
      const [{ generateRealm }, { attachPost }] = await modules();
      const w = generateRealm('home', { seed });
      attachPost(w);
      w.rng = null;   // a closure (mulberry32): not cloneable; nothing reads home's W.rng after generate (main.js makes a fresh one)
      // posted first, copied (not transferred: the cache below clones the same World after it, off the page's path)
      const [maps, xfer] = detailMaps(detail);
      self.postMessage({ world: w, src: 'worker', key, detail: maps }, xfer);
      if (db) { try { await idbPut(db, key, w); } catch (err) { /* not cached: generated again next time */ } }
    } catch (err) {
      self.postMessage({ error: String((err && err.stack) || err) });
    }
    if (db) db.close();
    self.close();
  };
}
