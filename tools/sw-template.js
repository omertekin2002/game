// Starseed Isle service worker: the body of _site/sw.js. tools/build-pages.mjs writes `VERSION` (a hash of every site
// file's contents), `PRECACHE` ([relative URL, SRI integrity] for every core file: every site file not under
// assets/realms/, but for the few the build leaves out on purpose, S-087: they come from the network if ever asked for) and `BUNDLES` ({ realmId: [[relative URL, integrity], …] }, the files under assets/realms/<realmId>/,
// S-029) above this code. Only the Pages build has a service worker: running from the repo never registers one
// (js/pwa.js).
//
// install   precache every core file into `starseed-isle <scope> <VERSION>` (the scope keeps two deployments on one origin,
//           such as /game/ and a preview path, from deleting each other's caches). A file whose integrity matches the copy in an older
//           version's cache is copied from there, the rest are fetched (the HTTP cache first, then the network) and
//           checked against their integrity, so a stale CDN or HTTP-cache copy never lands in the new cache. Any
//           failure fails the install and the old version keeps serving; the browser tries again on a later load.
//           Bundle files an older version's cache holds with the same integrity are copied forward (never fetched).
// message   { cache: realmId } (js/pwa.js requestBundle: a portal to that realm first seen, entering it): that realm's
//           bundle files are added to this version's cache, fetched and integrity-checked like core, then the index is
//           rewritten to list them; the answer { cached: realmId, ok } goes to the message's port (or its sender).
// activate  the new version takes over at once (skipWaiting + clients.claim), so a deploy reaches players on their
//           next load at the latest, then the older versions' caches are deleted. An open session keeps working: the
//           new cache is complete before it activates, so its later requests are all answered (from the new version).
//           Before the delete, bundle files cached into an older version after this one installed are copied forward.
// fetch     same-origin GETs inside the scope, cache-first with the query string ignored (?debug=1, ?seed=…), a
//           directory URL served as its index.html; anything not cached (core, or a bundle cached so far) goes to the
//           network.
/* global VERSION, PRECACHE, BUNDLES */
const PREFIX = `starseed-isle ${self.registration.scope} `;   // cachePrefix(scope) in js/pwa.js
const CACHE = PREFIX + VERSION;
const INDEX = 'sw-precache-index.json';   // { url: integrity } of a complete cache (core, written last at install,
                                          // then every bundle file cached since)
const PARALLEL = 6;

const abs = (url) => new URL(url, self.location.href).href;

// url → cache name of an older complete cache holding the same file (same integrity)
async function reusable() {
  const found = new Map();
  for (const name of await caches.keys()) {
    if (!name.startsWith(PREFIX) || name === CACHE) continue;
    try {
      const res = await caches.match(abs(INDEX), { cacheName: name });
      if (!res) continue;
      for (const [url, integrity] of Object.entries(await res.json())) found.set(url + ' ' + integrity, name);
    } catch (e) { /* an unreadable index: nothing to reuse from that cache */ }
  }
  return found;
}

async function fetchChecked(url, integrity) {
  try {
    const res = await fetch(new Request(url, { integrity, credentials: 'same-origin' }));
    if (res.ok) return res;
  } catch (e) { /* integrity mismatch (a stale HTTP-cache copy) or offline: try the network once more */ }
  const res = await fetch(new Request(url, { integrity, cache: 'reload', credentials: 'same-origin' }));
  if (!res.ok) throw new Error(`precache ${url}: HTTP ${res.status}`);
  return res;
}

async function precache() {
  const cache = await caches.open(CACHE);
  const old = await reusable();
  const queue = PRECACHE.slice();
  const index = {};
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const [rel, integrity] = item, url = abs(rel);
      index[rel] = integrity;
      if (await cache.match(url)) continue;                    // an earlier, interrupted install of this version
      const from = old.get(rel + ' ' + integrity);
      const prev = from && (await caches.match(url, { cacheName: from }));
      await cache.put(url, prev || (await fetchChecked(url, integrity)));
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  await cache.put(abs(INDEX), new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json' } }));
  await carryBundles(cache);
}

const bundleList = (id) => (Object.hasOwn(BUNDLES, id) && Array.isArray(BUNDLES[id]) ? BUNDLES[id] : null);

// add entries ({ url: integrity }) to this version's index; serialised, so two bundles finishing together both land
let indexChain = Promise.resolve();
function addToIndex(cache, entries) {
  indexChain = indexChain.then(async () => {
    if (!Object.keys(entries).length) return;
    const res = await cache.match(abs(INDEX));
    const index = res ? await res.json() : {};
    Object.assign(index, entries);
    await cache.put(abs(INDEX), new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json' } }));
  }).catch(() => {});
  return indexChain;
}

// the bundle files an older version's cache holds with this version's integrity: copied into `cache`, no download
async function carryBundles(cache) {
  const old = await reusable(), added = {};
  for (const list of Object.values(BUNDLES)) {
    for (const [rel, integrity] of list) {
      const url = abs(rel), from = old.get(rel + ' ' + integrity);
      if (!from || (await cache.match(url))) continue;
      const prev = await caches.match(url, { cacheName: from });
      if (prev) { await cache.put(url, prev); added[rel] = integrity; }
    }
  }
  await addToIndex(cache, added);
}

// realm id → the promise of its caching in progress (two requests at once share it)
const caching = new Map();
async function cacheBundle(id) {
  const list = bundleList(id);
  if (!list) return { ok: false, why: 'no bundle' };
  const cache = await caches.open(CACHE);
  const added = {};
  try {
    for (const [rel, integrity] of list) {
      const url = abs(rel);
      if (!(await cache.match(url))) await cache.put(url, await fetchChecked(url, integrity));
      added[rel] = integrity;
    }
    return { ok: true, files: list.length };
  } finally {
    await addToIndex(cache, added);   // what landed is listed even when a later file failed (offline)
  }
}

self.addEventListener('message', (event) => {
  const id = event.data && event.data.cache;
  if (typeof id !== 'string' || !id) return;
  const reply = (msg) => {
    const port = event.ports && event.ports[0];
    try { if (port) port.postMessage(msg); else if (event.source) event.source.postMessage(msg); } catch (e) { /* the page is gone */ }
  };
  if (!caching.has(id)) caching.set(id, cacheBundle(id).catch((e) => ({ ok: false, why: String((e && e.message) || e) })).finally(() => caching.delete(id)));
  event.waitUntil(caching.get(id).then((r) => reply({ cached: id, ...r })));
});

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try { await carryBundles(await caches.open(CACHE)); } catch (e) { /* the bundles are cached again when asked for */ }
    for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  const scope = self.registration.scope;
  if (url.origin !== self.location.origin || !url.href.startsWith(scope)) return;
  let key = url.origin + url.pathname;                         // no query string, no hash
  if (key.endsWith('/')) key += 'index.html';
  event.respondWith((async () => {
    // cacheName: never re-creates this version's cache if it was deleted; a miss goes to the network
    const hit = await caches.match(key, { cacheName: CACHE }).catch(() => null);
    return hit || fetch(req);
  })());
});
