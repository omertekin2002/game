// Offline / installable build: registers the service worker (sw.js) that tools/build-pages.mjs writes into _site/.
// Only the Pages build registers it: the build adds <meta name="starseed-sw" content="sw.js"> to _site/index.html, and
// without that marker (running from the repo: `bun run start`, tests/smoke.mjs) nothing is registered and sw.js is never
// requested, so local development never serves stale files. ?nosw=1 skips registration and removes this scope's service
// worker and its caches (the escape hatch for a broken one). Nothing here ever throws or logs a console error.

/** The caches of the service worker registered for `scope` (PREFIX in tools/sw-template.js): one deployment's
 *  caches never touch another's on the same origin. */
export const cachePrefix = (scope) => `starseed-isle ${scope} `;

/** 'register' | 'remove' | 'none' for this page: the build marker's script URL decides, ?nosw=1 or a page that a
 *  service worker controls without the marker (a dev server on an origin where a build once ran) removes it. */
export function swPlan({ marker, search = '', supported = true, controlled = false }) {
  if (!supported) return 'none';
  if (/[?&]nosw=1(?:&|$)/.test(search)) return 'remove';
  if (marker) return 'register';
  return controlled ? 'remove' : 'none';
}

/** resolves once worker `w` is activated or redundant (at once if it already is) */
const settled = (w) => new Promise((resolve) => {
  const check = () => {
    if (w.state !== 'activated' && w.state !== 'redundant') return;
    w.removeEventListener('statechange', check);
    resolve();
  };
  w.addEventListener('statechange', check);
  check();
});

async function deleteCaches(scope) {
  const c = globalThis.caches;
  if (c) for (const name of await c.keys()) if (name.startsWith(cachePrefix(scope))) await c.delete(name);
}

/** unregister this scope's worker and delete its caches. An update under way when the page asks (a new sw.js found on
 *  this or an earlier load) is not stopped: unregister() waits for its install, then the new version still activates
 *  (it calls skipWaiting), and its activate handler opens its cache. Deleted before that, the cache came back, empty,
 *  and outlived the registration, so the caches are deleted again once such a version (installing, waiting or already
 *  activating) has settled; until then the removal has not resolved. */
async function removeOurs(nav, scope) {
  const pending = [];
  for (const reg of await nav.serviceWorker.getRegistrations()) {
    if (reg.scope !== scope) continue;
    await reg.unregister();
    for (const w of [reg.installing, reg.waiting, reg.active]) if (w && w.state !== 'activated' && w.state !== 'redundant') pending.push(settled(w));
  }
  await deleteCaches(scope);
  if (!pending.length) return;
  await Promise.all(pending);
  await deleteCaches(scope);
}

/** Register (once `ready` settles) or remove (at once, even if the boot later fails) the service worker; resolves to
 *  what it did (a removal during an update resolves once the new version has settled: removeOurs). Failures are
 *  swallowed: the game never depends on it. */
export async function registerServiceWorker(ready = Promise.resolve(), doc = document, loc = location, nav = navigator) {
  try {
    const sw = nav.serviceWorker;
    const meta = doc.querySelector('meta[name="starseed-sw"]');
    const plan = swPlan({ marker: meta && meta.content, search: loc.search, supported: !!sw, controlled: !!(sw && sw.controller) });
    if (plan === 'register') { await ready; await sw.register(meta.content, { updateViaCache: 'none' }); }
    else if (plan === 'remove') await removeOurs(nav, new URL('./', loc.href).href);
    return plan;
  } catch (e) {
    return 'failed';
  }
}

/** how long requestBundle waits for the worker's answer before it resolves { ok: false, why: 'timeout' } */
export const BUNDLE_WAIT = 60000;

/** S-029: ask the service worker that controls this page to cache realm `id`'s bundle (BUNDLES in sw.js: the files
 *  under assets/realms/<id>/) → Promise of its answer { cached: id, ok }, or null at once when no worker controls the
 *  page (running from the repo, ?nosw=1, the first visit before it installs). Never rejects, never throws: the realm's
 *  assets still load from the network, and the next request (the next portal seen, the next entry) tries again. */
export function requestBundle(id, nav = globalThis.navigator) {
  try {
    const worker = typeof id === 'string' && id && nav && nav.serviceWorker && nav.serviceWorker.controller;
    if (!worker || typeof MessageChannel !== 'function') return Promise.resolve(null);
    return new Promise((resolve) => {
      const ch = new MessageChannel();
      const timer = setTimeout(() => { ch.port1.close(); resolve({ cached: id, ok: false, why: 'timeout' }); }, BUNDLE_WAIT);
      ch.port1.onmessage = (ev) => { clearTimeout(timer); ch.port1.close(); resolve(ev.data && typeof ev.data === 'object' ? ev.data : { cached: id, ok: false }); };
      try { worker.postMessage({ cache: id }, [ch.port2]); } catch (e) { clearTimeout(timer); ch.port1.close(); resolve(null); }
    });
  } catch (e) {
    return Promise.resolve(null);
  }
}
