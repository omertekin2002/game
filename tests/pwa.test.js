// The offline / installable build: when the page registers the service worker (js/pwa.js) and what
// tools/build-pages.mjs refuses to ship (checkPwa: the web manifest and the precache list). Run with `bun test`.
// The browser side (install, offline play, updates) is tests/pwa.mjs.
import { afterAll, describe, expect, test } from 'bun:test';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { cachePrefix, registerServiceWorker, requestBundle, swPlan } from '../js/pwa.js';
import { SW_MARKER, bundleOf, checkPwa, debugOnly } from '../tools/build-pages.mjs';

describe('swPlan', () => {
  test('the build marker registers, nothing else does', () => {
    expect(swPlan({ marker: 'sw.js', search: '' })).toBe('register');
    expect(swPlan({ marker: 'sw.js', search: '?debug=1&seed=7' })).toBe('register');
    expect(swPlan({ marker: null, search: '' })).toBe('none');
    expect(swPlan({ marker: null, search: '?debug=1' })).toBe('none');
  });
  test('?nosw=1 removes, wherever it is in the query', () => {
    expect(swPlan({ marker: 'sw.js', search: '?nosw=1' })).toBe('remove');
    expect(swPlan({ marker: 'sw.js', search: '?debug=1&nosw=1&seed=3' })).toBe('remove');
    expect(swPlan({ marker: 'sw.js', search: '?nosw=10' })).toBe('register');
    expect(swPlan({ marker: 'sw.js', search: '?nosw=0' })).toBe('register');
  });
  test('a page served by a service worker without the marker removes it; no API, nothing', () => {
    expect(swPlan({ marker: null, controlled: true })).toBe('remove');
    expect(swPlan({ marker: 'sw.js', supported: false })).toBe('none');
    expect(swPlan({ marker: null, search: '?nosw=1', supported: false })).toBe('none');
  });
});

// a stand-in for document / location / navigator / caches
function fakes({ marker = null, search = '', controller = null, registerFails = false } = {}) {
  const calls = [];
  const regs = [
    { scope: 'https://x.test/game/', unregister: async () => calls.push(['unregister', 'https://x.test/game/']) },
    { scope: 'https://x.test/other/', unregister: async () => calls.push(['unregister', 'https://x.test/other/']) },
  ];
  const doc = { querySelector: (q) => (q === 'meta[name="starseed-sw"]' && marker ? { content: marker } : null) };
  const loc = { href: `https://x.test/game/${search}`, search };
  const nav = {
    serviceWorker: {
      controller,
      register: async (url, opts) => { calls.push(['register', url, opts]); if (registerFails) throw new Error('nope'); },
      getRegistrations: async () => { calls.push(['getRegistrations']); return regs; },
    },
  };
  const caches = {
    keys: async () => [cachePrefix('https://x.test/game/') + 'aaa', cachePrefix('https://x.test/other/') + 'aaa',
      cachePrefix('https://x.test/game/') + 'bbb', 'someone-elses-cache'],
    delete: async (k) => { calls.push(['delete', k]); return true; },
  };
  return { doc, loc, nav, caches, calls, regs };
}

// a worker an update installed: `go(state)` moves it on and fires its statechange listeners
function newVersion(state = 'installed') {
  const on = new Set();
  return {
    state,
    addEventListener: (type, fn) => { if (type === 'statechange') on.add(fn); },
    removeEventListener: (type, fn) => { if (type === 'statechange') on.delete(fn); },
    go(next) { this.state = next; for (const fn of [...on]) fn(); },
    listeners: () => on.size,
  };
}

describe('registerServiceWorker', () => {
  const realCaches = Object.getOwnPropertyDescriptor(globalThis, 'caches');
  afterAll(() => {
    if (realCaches) Object.defineProperty(globalThis, 'caches', realCaches);
    else delete globalThis.caches;
  });

  test('without the marker (running from the repo) it touches nothing', async () => {
    const f = fakes();
    expect(await registerServiceWorker(Promise.resolve(), f.doc, f.loc, f.nav)).toBe('none');
    expect(f.calls).toEqual([]);
  });

  test('with the marker it registers sw.js, only once `ready` settles', async () => {
    const f = fakes({ marker: 'sw.js', search: '?seed=7' });
    let go;
    const done = registerServiceWorker(new Promise((r) => { go = r; }), f.doc, f.loc, f.nav);
    await new Promise((r) => setTimeout(r, 10));
    expect(f.calls).toEqual([]);
    go();
    expect(await done).toBe('register');
    expect(f.calls).toEqual([['register', 'sw.js', { updateViaCache: 'none' }]]);
  });

  test("?nosw=1 unregisters this scope only and deletes only this scope's caches, without waiting", async () => {
    const f = fakes({ marker: 'sw.js', search: '?nosw=1' });
    globalThis.caches = f.caches;
    expect(await registerServiceWorker(new Promise(() => {}), f.doc, f.loc, f.nav)).toBe('remove');
    expect(f.calls).toEqual([
      ['getRegistrations'], ['unregister', 'https://x.test/game/'],
      ['delete', cachePrefix('https://x.test/game/') + 'aaa'], ['delete', cachePrefix('https://x.test/game/') + 'bbb'],
    ]);
  });

  test('?nosw=1 during an update deletes the caches again once the new version has activated', async () => {
    // unregister() waits for the update's install; the new version still activates afterwards and its activate handler
    // opens (so makes again) its cache, as tools/sw-template.js does
    const f = fakes({ marker: 'sw.js', search: '?nosw=1' });
    const ours = cachePrefix('https://x.test/game/');
    let names = [ours + 'old', 'someone-elses-cache'];
    globalThis.caches = { keys: async () => names.slice(), delete: async (k) => { f.calls.push(['delete', k]); names = names.filter((n) => n !== k); return true; } };
    const w = newVersion('installed');
    f.regs[0].unregister = async () => { f.calls.push(['unregister', f.regs[0].scope]); f.regs[0].waiting = w; };
    let result = null;
    const done = registerServiceWorker(new Promise(() => {}), f.doc, f.loc, f.nav).then((r) => { result = r; });
    for (let i = 0; i < 20 && names.includes(ours + 'old'); i++) await new Promise((r) => setTimeout(r, 0));
    expect(names).toEqual(['someone-elses-cache']);
    expect(result).toBe(null);                     // still waiting for the new version
    w.go('activating');
    names.push(ours + 'new');                      // its activate handler: caches.open(CACHE)
    w.go('activated');
    await done;
    expect(result).toBe('remove');
    expect(names).toEqual(['someone-elses-cache']);
    expect(f.calls).toEqual([['getRegistrations'], ['unregister', 'https://x.test/game/'], ['delete', ours + 'old'], ['delete', ours + 'new']]);
    expect(w.listeners()).toBe(0);
  });

  test('?nosw=1: a new version that turns redundant, or has already activated, is not waited for again', async () => {
    const f = fakes({ marker: 'sw.js', search: '?nosw=1' });
    globalThis.caches = f.caches;
    const w = newVersion('installing'), live = newVersion('activated');
    f.regs[0].unregister = async () => { f.calls.push(['unregister', f.regs[0].scope]); f.regs[0].installing = w; f.regs[0].waiting = live; };
    const done = registerServiceWorker(new Promise(() => {}), f.doc, f.loc, f.nav);
    await new Promise((r) => setTimeout(r, 0));
    w.go('redundant');
    expect(await done).toBe('remove');
    // deleted once, then once more after the redundant one settled
    expect(f.calls.filter((c) => c[0] === 'delete').length).toBe(4);
    expect(live.listeners()).toBe(0);
  });

  test('?nosw=1: a new version already activating when unregister() resolves is waited for too', async () => {
    const f = fakes({ marker: 'sw.js', search: '?nosw=1' });
    const ours = cachePrefix('https://x.test/game/');
    let names = [ours + 'old'];
    globalThis.caches = { keys: async () => names.slice(), delete: async (k) => { f.calls.push(['delete', k]); names = names.filter((n) => n !== k); return true; } };
    const w = newVersion('activating');
    f.regs[0].unregister = async () => { f.calls.push(['unregister', f.regs[0].scope]); f.regs[0].active = w; };
    let result = null;
    const done = registerServiceWorker(new Promise(() => {}), f.doc, f.loc, f.nav).then((r) => { result = r; });
    for (let i = 0; i < 20 && names.length; i++) await new Promise((r) => setTimeout(r, 0));
    expect(result).toBe(null);
    names.push(ours + 'new');                      // its activate handler, still running
    w.go('activated');
    await done;
    expect(result).toBe('remove');
    expect(names).toEqual([]);
    expect(f.calls.filter((c) => c[0] === 'delete')).toEqual([['delete', ours + 'old'], ['delete', ours + 'new']]);
  });

  test('a failing registration resolves quietly', async () => {
    const f = fakes({ marker: 'sw.js', registerFails: true });
    expect(await registerServiceWorker(Promise.resolve(), f.doc, f.loc, f.nav)).toBe('failed');
  });

  test('no service worker API: nothing happens', async () => {
    const f = fakes({ marker: 'sw.js' });
    expect(await registerServiceWorker(Promise.resolve(), f.doc, f.loc, {})).toBe('none');
  });
});

describe('checkPwa (tools/build-pages.mjs)', () => {
  const dirs = [];
  afterAll(async () => { for (const d of dirs) await rm(d, { recursive: true, force: true }); });
  const INTEGRITY = 'sha256-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
  const MANIFEST = {
    name: 'Starseed Isle', short_name: 'Starseed', start_url: './', scope: './', display: 'fullscreen',
    background_color: '#fff6e2', theme_color: '#7cc35a',
    icons: [
      { src: 'icons/a-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icons/a-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icons/m-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  // a tiny built site: index.html (marker + manifest link), the manifest, three icons, sw.js; returns it and its
  // precache list (every file but sw.js)
  async function site({ manifest = MANIFEST, html = null, extra = {} } = {}) {
    const d = await mkdtemp(join(tmpdir(), 'pwa-site-'));
    dirs.push(d);
    await mkdir(join(d, 'icons'));
    const files = {
      'index.html': html ?? `<html><head><link rel="manifest" href="app.webmanifest">\n${SW_MARKER}\n</head></html>`,
      'app.webmanifest': typeof manifest === 'string' ? manifest : JSON.stringify(manifest),
      'icons/a-192.png': 'x', 'icons/a-512.png': 'x', 'icons/m-512.png': 'x', 'sw.js': '//', ...extra,
    };
    for (const [p, body] of Object.entries(files)) { await mkdir(dirname(join(d, p)), { recursive: true }); await writeFile(join(d, p), body); }
    return [d, Object.keys(files).filter((p) => p !== 'sw.js').map((p) => [p, INTEGRITY])];
  }

  test('a complete site passes', async () => {
    const [d, pre] = await site({ extra: { 'a b.txt': 'spaces are URL-encoded' } });
    expect(await checkPwa(d, pre.map(([p, i]) => [encodeURI(p), i]))).toEqual([]);
  });

  test('a missing or root-absolute manifest icon fails', async () => {
    const icons = [...MANIFEST.icons, { src: 'icons/gone.png', sizes: '96x96' }];
    let [d, pre] = await site({ manifest: { ...MANIFEST, icons } });
    expect((await checkPwa(d, pre)).join('\n')).toMatch(/icon 3 src "icons\/gone\.png" is missing/);
    [d, pre] = await site({ manifest: { ...MANIFEST, icons: MANIFEST.icons.map((i, n) => (n ? i : { ...i, src: '/icons/a-192.png' })) } });
    expect((await checkPwa(d, pre)).join('\n')).toMatch(/icon 0 src "\/icons\/a-192\.png" must be a relative path/);
  });

  test('a manifest without the required members, sizes or a maskable icon fails', async () => {
    const { theme_color, ...noTheme } = MANIFEST;
    let [d, pre] = await site({ manifest: { ...noTheme, display: 'browser', start_url: '/game/', icons: MANIFEST.icons.slice(0, 1) } });
    const msg = (await checkPwa(d, pre)).join('\n');
    expect(msg).toMatch(/"theme_color" is missing/);
    expect(msg).toMatch(/display "browser" is not installable/);
    expect(msg).toMatch(/start_url "\/game\/" must be a relative path/);
    expect(msg).toMatch(/no 512x512 icon/);
    expect(msg).toMatch(/no maskable icon/);
    [d, pre] = await site({ manifest: '{ not json' });
    expect((await checkPwa(d, pre)).join('\n')).toMatch(/is not valid JSON/);
  });

  test('index.html must link the manifest and carry the marker', async () => {
    const [d, pre] = await site({ html: '<html><head></head></html>' });
    const msg = (await checkPwa(d, pre)).join('\n');
    expect(msg).toMatch(/no <link rel="manifest"/);
    expect(msg).toMatch(/service-worker marker/);
  });

  test('a missing, root-absolute or unchecked precache entry fails, and so does an unlisted file', async () => {
    const [d, pre] = await site();
    let msg = (await checkPwa(d, [...pre, ['assets/gone.png', INTEGRITY]])).join('\n');
    expect(msg).toMatch(/precache entry "assets\/gone\.png" is missing/);
    msg = (await checkPwa(d, [...pre.slice(1), ['/index.html', INTEGRITY]])).join('\n');
    expect(msg).toMatch(/precache entry "\/index\.html" must be a relative path/);
    expect(msg).toMatch(/site file index\.html is not precached/);
    msg = (await checkPwa(d, [...pre, ['../outside.txt', INTEGRITY]])).join('\n');
    expect(msg).toMatch(/points outside the site/);
    msg = (await checkPwa(d, pre.map(([p], n) => [p, n ? INTEGRITY : 'md5-x']))).join('\n');
    expect(msg).toMatch(/has no sha256 integrity/);
    expect((await checkPwa(d, [])).join('\n')).toMatch(/precache list is empty/);
  });
  // S-029: core and the realm bundles
  const core = (pre) => pre.filter(([p]) => !p.startsWith('assets/realms/'));
  const MB = 1e6;

  test('every site file is in core or in exactly one bundle', async () => {
    const [d, pre] = await site({ extra: { 'assets/realms/sandbox/a.webp': 'a', 'assets/realms/sandbox/b.webp': 'b', 'assets/realms/grotto/c.webp': 'c' } });
    const bundles = { sandbox: [['assets/realms/sandbox/a.webp', INTEGRITY], ['assets/realms/sandbox/b.webp', INTEGRITY]], grotto: [['assets/realms/grotto/c.webp', INTEGRITY]] };
    expect(await checkPwa(d, core(pre), bundles)).toEqual([]);
    // a bundle file left out of every list, or listed in core instead
    let msg = (await checkPwa(d, core(pre), { ...bundles, grotto: undefined })).join('\n');
    expect(msg).toMatch(/bundle "grotto" is empty/);
    expect(msg).toMatch(/site file assets\/realms\/grotto\/c\.webp is not precached \(core\) nor in a bundle/);
    msg = (await checkPwa(d, [...core(pre), ['assets/realms/grotto/c.webp', INTEGRITY]], { sandbox: bundles.sandbox })).join('\n');
    expect(msg).toMatch(/precache entry "assets\/realms\/grotto\/c\.webp" is under assets\/realms\/: it belongs in its realm's bundle/);
    // in two lists
    msg = (await checkPwa(d, [...core(pre), ['assets/realms/sandbox/a.webp', INTEGRITY]], bundles)).join('\n');
    expect(msg).toMatch(/site file assets\/realms\/sandbox\/a\.webp is listed 2 times \(core, bundle sandbox\)/);
    msg = (await checkPwa(d, core(pre), { ...bundles, grotto: [...bundles.grotto, ['assets/realms/sandbox/b.webp', INTEGRITY]] })).join('\n');
    expect(msg).toMatch(/assets\/realms\/sandbox\/b\.webp" is not under assets\/realms\/grotto\//);
    expect(msg).toMatch(/site file assets\/realms\/sandbox\/b\.webp is listed 2 times \(bundle sandbox, bundle grotto\)/);
    // a core file in a bundle
    msg = (await checkPwa(d, core(pre).slice(1), { ...bundles, sandbox: [...bundles.sandbox, ['index.html', INTEGRITY]] })).join('\n');
    expect(msg).toMatch(/bundle "sandbox" entry "index\.html" is not under assets\/realms\/sandbox\//);
  });

  test('S-087: a file left out of the first download on purpose passes, unless a list names it too or it is a realm\'s', async () => {
    const [d, pre] = await site({ extra: { 'js/chunk-tests.js': 't', 'assets/spare.png': 's', 'assets/realms/sandbox/a.webp': 'a' } });
    const bundles = { sandbox: [['assets/realms/sandbox/a.webp', INTEGRITY]] }, left = ['js/chunk-tests.js', 'assets/spare.png'], lean = core(pre).filter(([p]) => !left.includes(p));
    expect(await checkPwa(d, lean, bundles, left)).toEqual([]);
    expect((await checkPwa(d, lean, bundles)).join('\n')).toMatch(/site file js\/chunk-tests\.js is not precached/);   // (nobody said so)
    expect((await checkPwa(d, core(pre), bundles, left)).join('\n')).toMatch(/assets\/spare\.png is left out of the first download, but it is listed \(core\)/);
    expect((await checkPwa(d, lean, {}, [...left, 'assets/realms/sandbox/a.webp'])).join('\n')).toMatch(/sandbox\/a\.webp is left out of the first download, but it is under assets\/realms\//);
  });

  test('S-087: debugOnly names the chunks that only js/debug/ leads to, and none that the game asks for too', () => {
    const o = (entryPoint, ...imports) => ({ entryPoint, imports: imports.map(([path, kind]) => ({ path, kind })) });
    const outputs = {
      './main.bundle.js': o('js/main.js', ['./chunk-a.js', 'import-statement'], ['./chunk-ticket.js', 'dynamic-import']),
      './chunk-a.js': o(undefined, ['./chunk-tests.js', 'dynamic-import'], ['./chunk-solve.js', 'dynamic-import']),
      './chunk-ticket.js': o('js/skyride/ticket.js', ['./chunk-shared.js', 'import-statement']),
      './chunk-tests.js': o('js/debug/tests.js', ['./chunk-a.js', 'import-statement'], ['./chunk-shared.js', 'import-statement'], ['./chunk-own.js', 'dynamic-import']),
      './chunk-solve.js': o('js/debug/dungeon-solve.js'), './chunk-own.js': o('js/debug/tests/own.js'), './chunk-shared.js': o(undefined),
    };
    expect(debugOnly({ outputs })).toEqual(['js/chunk-own.js', 'js/chunk-solve.js', 'js/chunk-tests.js']);
  });

  test('a file directly in assets/realms/ belongs to no bundle', async () => {
    expect(bundleOf('assets/realms/sandbox/sandbox_lilac_hd.webp')).toBe('sandbox');
    expect(bundleOf('assets/realms/grotto/models/x.glb')).toBe('grotto');
    expect(bundleOf('assets/realms/stray.webp')).toBe(null);
    expect(bundleOf('assets/textures/grass_hd.jpg')).toBe(null);
    const [d, pre] = await site({ extra: { 'assets/realms/stray.webp': 'x' } });
    expect((await checkPwa(d, core(pre), {})).join('\n')).toMatch(/site file assets\/realms\/stray\.webp is not precached \(core\) nor in a bundle \(a bundle file goes in assets\/realms\/<realmId>\/\)/);
  });

  test('bundle entries need a sha256 integrity and a present, relative path', async () => {
    const [d, pre] = await site({ extra: { 'assets/realms/sandbox/a.webp': 'a' } });
    let msg = (await checkPwa(d, core(pre), { sandbox: [['assets/realms/sandbox/a.webp', 'md5-x']] })).join('\n');
    expect(msg).toMatch(/bundle "sandbox" entry "assets\/realms\/sandbox\/a\.webp" has no sha256 integrity/);
    msg = (await checkPwa(d, core(pre), { sandbox: [['assets/realms/sandbox/a.webp']] })).join('\n');
    expect(msg).toMatch(/has no sha256 integrity/);
    msg = (await checkPwa(d, core(pre), { sandbox: [['assets/realms/sandbox/a.webp', INTEGRITY], ['assets/realms/sandbox/gone.webp', INTEGRITY], ['/assets/realms/sandbox/a.webp', INTEGRITY]] })).join('\n');
    expect(msg).toMatch(/bundle "sandbox" entry "assets\/realms\/sandbox\/gone\.webp" is missing/);
    expect(msg).toMatch(/bundle "sandbox" entry "\/assets\/realms\/sandbox\/a\.webp" must be a relative path/);
    expect((await checkPwa(d, core(pre), [])).join('\n')).toMatch(/BUNDLES is not an object/);
  });

  test('a bundle over 2.5 MB fails (4.0 MB when it holds a .glb), and so does a core over 40.0 MB', async () => {
    const big = Buffer.alloc(2.6 * MB);
    let [d, pre] = await site({ extra: { 'assets/realms/sandbox/big.webp': big } });
    const one = (f) => ({ sandbox: [[`assets/realms/sandbox/${f}`, INTEGRITY]] });
    expect((await checkPwa(d, core(pre), one('big.webp'))).join('\n')).toMatch(/bundle "sandbox" is 2\.6 MB, over the 2\.5 MB limit/);
    [d, pre] = await site({ extra: { 'assets/realms/sandbox/big.glb': big } });
    expect(await checkPwa(d, core(pre), one('big.glb'))).toEqual([]);
    [d, pre] = await site({ extra: { 'assets/realms/sandbox/big.glb': Buffer.alloc(4.1 * MB) } });
    expect((await checkPwa(d, core(pre), one('big.glb'))).join('\n')).toMatch(/bundle "sandbox" is 4\.1 MB, over the 4\.0 MB limit for a bundle with a \.glb/);
    [d, pre] = await site({ extra: { 'assets/big.bin': Buffer.alloc(41 * MB) } });
    expect((await checkPwa(d, pre)).join('\n')).toMatch(/the core precache is 41\.0 MB, over the 40\.0 MB limit/);
    [d, pre] = await site({ extra: { 'assets/big.bin': Buffer.alloc(39 * MB) } });
    expect(await checkPwa(d, pre)).toEqual([]);
  });
});

describe('requestBundle (S-029)', () => {
  // a stand-in worker that answers on the message's port like tools/sw-template.js does
  const worker = (answer) => ({
    posted: [],
    postMessage(msg, ports) { this.posted.push(msg); if (answer) setTimeout(() => ports[0].postMessage(answer(msg)), 0); },
  });

  test('posts { cache: id } to the controlling worker and resolves its answer', async () => {
    const w = worker((m) => ({ cached: m.cache, ok: true, files: 1 }));
    expect(await requestBundle('sandbox', { serviceWorker: { controller: w } })).toEqual({ cached: 'sandbox', ok: true, files: 1 });
    expect(w.posted).toEqual([{ cache: 'sandbox' }]);
  });

  test('no worker, no API or no id: null at once, nothing posted', async () => {
    expect(await requestBundle('sandbox', { serviceWorker: { controller: null } })).toBe(null);
    expect(await requestBundle('sandbox', {})).toBe(null);
    expect(await requestBundle('sandbox', undefined)).toBe(null);
    const w = worker(() => ({}));
    expect(await requestBundle('', { serviceWorker: { controller: w } })).toBe(null);
    expect(w.posted).toEqual([]);
  });

  test('a worker that throws on postMessage resolves null', async () => {
    const w = { postMessage() { throw new Error('gone'); } };
    expect(await requestBundle('sandbox', { serviceWorker: { controller: w } })).toBe(null);
  });
});
