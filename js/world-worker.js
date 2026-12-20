// Home's worldgen off the main thread (Wave 3; main.js homeWorld), the local-dev entry: no build step, so this worker
// loads the worldgen modules itself (realms/index.js and world-post.js with everything they import) as the page starts,
// then answers the page through js/world-worker-core.js (IndexedDB cache, generation, the terrain detail maps). The
// Pages build ships js/world-worker.bundle.js instead (tools/build-pages.mjs bundles js/world-worker-bundle.js).
// Module workers do not read the page's import map: the bare 'three' / 'three/addons/' imports inside the worldgen
// graph are rewritten here to the vendored files (the same targets as index.html's map), each of our modules loaded
// from a blob of its rewritten source. The cache key's tag hashes every worldgen module's source, so editing one never
// reads a stale World.
import { serveWorld } from './world-worker-core.js';

const ROOT = new URL('../', import.meta.url).href;
const THREE_DIR = ROOT + 'vendor/three/build/';
const THREE_URL = THREE_DIR + 'three.module.js', ADDONS = ROOT + 'vendor/three/examples/jsm/';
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

serveWorld({
  ready: graph,
  tag: sourceHash,
  modules: () => graph.then(([realmsUrl, postUrl]) => Promise.all([import(realmsUrl), import(postUrl)])),
});
