// Home's worldgen off the main thread (Wave 3; main.js homeWorld). Started with the page, it loads the worldgen modules
// (realms/index.js and world-post.js with everything they import), then, asked for { seed, cache }:
//  - cache: reads IndexedDB (DB starseed-world-v1, key home:<seed>:<hash of every worldgen module's source>) and, on a
//    hit, posts that World back without generating anything;
//  - otherwise runs generateRealm('home', { seed }) + attachPost, as the main thread would, writes the result to
//    IndexedDB (cache) and posts it.
// The posted World is the structured clone of the generated one (internal references such as c.prop / o.collider
// survive the clone); a cached one hands its big typed arrays over (transferred, not copied). main.js puts the prototypes back (World,
// CellGrid, Noise) and the shared tables decorateHome links (palette, regions). W.rng is a closure, so it stays here.
// Module workers do not read the page's import map: the bare 'three' / 'three/addons/' imports inside the worldgen
// graph are rewritten here to the vendored files (the same targets as index.html's map), each of our modules loaded
// from a blob of its rewritten source. Editing any worldgen module changes the cache key, so a stale World is never read.
// Errors post { error }; main.js then generates on the main thread.

const ROOT = new URL('../', import.meta.url).href;
const THREE_DIR = ROOT + 'vendor/three/build/';
const THREE_URL = THREE_DIR + 'three.module.js', ADDONS = ROOT + 'vendor/three/examples/jsm/';
const DB = 'starseed-world-v1', STORE = 'worlds';
// a static or dynamic import's specifier (tools/build-pages.mjs reads imports with the same pattern)
const RX = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["'])([^"']+)\2/g;

const mods = new Map();   // module URL → Promise of the URL to import it by (a blob of its rewritten source)
const sources = [];       // [URL, source] of every module loaded through a blob: the cache key hashes them

/** where a specifier inside `parent` points, or null (not a module path: left alone) */
function resolveSpec(spec, parent) {
  if (spec === 'three') return THREE_URL;
  if (spec.startsWith('three/addons/')) return ADDONS + spec.slice(13);
  if (spec.startsWith('./') || spec.startsWith('../')) return new URL(spec, parent).href;
  return null;
}

/** the URL to import module `url` by: three's own build as it is (relative imports only), any other module as a blob
 *  of its source with every specifier rewritten to its dependency's URL. `stack`: the modules above it on this path */
function load(url, stack) {
  if (url.startsWith(THREE_DIR)) return Promise.resolve(url);
  // a specifier back up the path: only ever in a comment (BufferGeometryUtils' docs name the file itself)
  if (stack.includes(url)) return Promise.resolve(url);
  let p = mods.get(url);
  if (!p) {
    p = (async () => {
      const res = await fetch(url);
      if (!res.ok) return url;   // (a specifier in a comment that names no file: never imported)
      const src = await res.text();
      sources.push([url, src]);
      const deps = new Map();
      for (const m of src.matchAll(RX)) { const t = resolveSpec(m[3], url); if (t) deps.set(m[3], t); }
      const to = new Map();
      await Promise.all([...deps].map(async ([spec, t]) => { to.set(spec, await load(t, stack.concat(url))); }));
      const out = src.replace(RX, (all, kw, q, spec) => (to.has(spec) ? kw + q + to.get(spec) + q : all));
      return URL.createObjectURL(new Blob([out, '\n//# sourceURL=', url, '\n'], { type: 'text/javascript' }));
    })();
    mods.set(url, p);
  }
  return p;
}

/** two FNV-1a passes over every loaded source (sorted by URL) and their total length → a short hex tag */
function sourceHash() {
  let a = 0x811c9dc5, b = 0x9e3779b9, n = 0;
  for (const [url, src] of sources.slice().sort((x, y) => (x[0] < y[0] ? -1 : 1))) {
    const s = url.slice(ROOT.length) + '\n' + src;
    n += s.length;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 0x01000193);
      b = Math.imul(b ^ c, 0x01000193) ^ (b >>> 15);
    }
  }
  return (a >>> 0).toString(16) + (b >>> 0).toString(16) + n.toString(16);
}

// the graph's sources start loading with the worker, and the database opens alongside (it needs no key); the modules
// are evaluated only on a cache miss (parsing three is a few hundred ms of this thread a hit never waits for)
const graph = Promise.all([
  load(new URL('./realms/index.js', import.meta.url).href, []),
  load(new URL('./world-post.js', import.meta.url).href, []),
]);
graph.catch(() => {});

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

/** the database, opening from the start (null: no IndexedDB here, or it refused) */
const dbP = typeof indexedDB !== 'undefined' ? new Promise((ok) => { try { openDb().then(ok, () => ok(null)); } catch (e) { ok(null); } }) : null;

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

self.onmessage = async (e) => {
  const { seed, cache } = e.data || {};
  let db = null;
  try {
    const [realmsUrl, postUrl] = await graph;
    const key = `home:${seed}:${sourceHash()}`;
    if (cache && dbP) {
      try {
        db = await dbP;
        const hit = db && (await idbGet(db, key));
        if (hit && hit.realm === 'home' && hit.seed === seed && hit.H) {
          self.postMessage({ world: hit, src: 'cache', key }, buffers(hit));
          db.close();
          self.close();
          return;
        }
      } catch (err) { db = null; }   // private mode, quota, a blocked upgrade: generate without the cache
    } else if (dbP) dbP.then((d) => d && d.close());   // ?nocache=1: neither read nor written
    const [{ generateRealm }, { attachPost }] = await Promise.all([import(realmsUrl), import(postUrl)]);
    const w = generateRealm('home', { seed });
    attachPost(w);
    w.rng = null;   // a closure (mulberry32): not cloneable; nothing reads home's W.rng after generate (main.js makes a fresh one)
    // posted first, copied (not transferred: the cache below clones the same World after it, off the page's path)
    self.postMessage({ world: w, src: 'worker', key });
    if (db) { try { await idbPut(db, key, w); } catch (err) { /* not cached: generated again next time */ } }
  } catch (err) {
    self.postMessage({ error: String((err && err.stack) || err) });
  }
  if (db) db.close();
  self.close();
};
