#!/usr/bin/env node
// Headless-browser test of the installable, offline-playable Pages build (manifest.webmanifest + the generated sw.js).
// Builds the site into test-results/pwa-site/ with tools/build-pages.mjs (which checks the manifest itself) and serves it
// under /game/ (as GitHub Pages does) from a small static server that records every request and can go down. Then, in
// Chromium:
//  1. an online visit to /game/: the service worker installs and controls the page; Chromium parses the manifest and
//     reports no installability errors;
//     The sandbox's realm bundle (S-029: assets/realms/sandbox/) is not in the cache after the install;
//  2. a realm bundle: online, G.debug.realm('sandbox') loads its texture and makes the worker cache the bundle; then
//     offline (context offline and the server down) a reload, Continue and G.debug.realm('sandbox') load the texture
//     from the cache with no failed request, and the play that follows boots offline with a query string (the cache
//     ignores query strings). So too the first dungeon's (S-062): Pip's Nook asks for it online, offline Under the Roots has
//     its paintings. And the first land's (S-085): online Duskwick has the worker cache its whole bundle, offline it has its
//     painted ground, cards, loading card and map;
//  3. an update: one file changes and the site is re-finished; the next load installs the new version, downloading only
//     the changed file (the cached bundle is copied forward, not downloaded), the old version's cache is deleted, the
//     page that was open keeps working, and the load after serves the new file;
//  4. ?nosw=1 on a page the worker controls: it removes the worker and its caches.
// Fails on any page error, console error, failed same-origin request or HTTP error.
// Usage: node tests/pwa.mjs   (or `bun run test:pwa`). On failure a screenshot lands in test-results/.
import { appendFile, mkdir, readdir, readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { buildPages, SW_FILE } from '../tools/build-pages.mjs';
import { DPR, LAUNCH, closeBrowser, idle } from './lib/browser.mjs';

const OUT_REL = 'test-results/pwa-site';
const OUT = fileURLToPath(new URL(`../${OUT_REL}/`, import.meta.url));
const BASE = '/game/';
const BOOT_TIMEOUT = Number(process.env.SMOKE_BOOT_TIMEOUT || 120_000);
const STEP_TIMEOUT = 60_000;
const SW_TIMEOUT = 120_000;        // the title, then the deferred textures (≤ 10 s), then precaching ~25 MB from localhost
const BUNDLE_FILE = 'assets/realms/sandbox/sandbox_lilac_hd.ktx2';   // the sandbox's bundle (S-029)
const SHOT = new URL('../test-results/pwa-failure.png', import.meta.url);
const step = (msg) => console.log(`[pwa] ${msg}`);
const fail = (msg) => { throw new Error(msg); };

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.ttf': 'font/ttf', '.txt': 'text/plain',
};

// The built site under /game/ (anything else 404s), with the headers GitHub Pages would not change the outcome of.
class Site {
  constructor(dir) { this.dir = dir; this.requests = []; this.server = null; this.port = 0; }
  async start(port = 0) {
    this.server = createServer(async (req, res) => {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      this.requests.push(path);
      try {
        if (!path.startsWith(BASE)) throw new Error('outside the base');
        const rel = path.slice(BASE.length) || 'index.html';
        const file = normalize(join(this.dir, rel.endsWith('/') ? rel + 'index.html' : rel));
        if (!file.startsWith(this.dir)) throw new Error('outside the site');
        if (!(await stat(file)).isFile()) throw new Error('not a file');
        const body = await readFile(file);
        res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'max-age=600' });
        res.end(body);
      } catch {
        res.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found');
      }
    });
    await new Promise((resolve, reject) => { this.server.once('error', reject); this.server.listen(port, '127.0.0.1', resolve); });
    this.port = this.server.address().port;
    return `http://127.0.0.1:${this.port}${BASE}`;
  }
  async stop() {
    if (!this.server) return;
    const s = this.server;
    this.server = null;
    s.closeAllConnections();
    await new Promise((r) => s.close(r));
  }
}

async function build(copy) {
  const r = await buildPages(OUT_REL, { copy });
  if (r.errors.length) fail(`build-pages failed:\n  - ${r.errors.join('\n  - ')}`);
  return r;
}

async function main() {
  const v1 = await build(true);
  const bundles = Object.entries(v1.bundles).map(([id, b]) => `${id} ${b.files} file(s) ${(b.bytes / 1000).toFixed(1)} KB`).join(', ');
  step(`built ${OUT_REL}/: ${v1.files} files, sw.js version ${v1.version}, core ${v1.precacheFiles} files ${(v1.precacheBytes / 1e6).toFixed(1)} MB, bundles: ${bundles || 'none'}`);
  if (!v1.bundles.sandbox) fail('the build has no sandbox bundle (assets/realms/sandbox/)');
  const site = new Site(OUT);
  const url = await site.start();
  const origin = new URL(url).origin;
  const PREFIX = `starseed-isle ${url} `;   // cachePrefix(scope) in js/pwa.js, PREFIX in tools/sw-template.js
  const problems = [];
  let browser, page;
  try {
    browser = await chromium.launch(LAUNCH);
    const watch = (p) => {
      p.on('pageerror', (e) => problems.push(`pageerror: ${e.stack || e.message}`));
      p.on('console', (m) => { if (m.type() === 'error') problems.push(`console.error: ${m.text()}`); });
      p.on('requestfailed', (r) => { if (r.url().startsWith(origin)) problems.push(`request failed: ${r.url()} (${r.failure()?.errorText})`); });
      p.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(origin)) problems.push(`HTTP ${r.status()}: ${r.url()}`); });
    };
    const newPage = async () => {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: DPR });
      const p = await ctx.newPage();
      watch(p);
      return p;
    };
    const waitFor = async (what, fn, timeout, arg) => {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        if (problems.length) fail(`errors while waiting for ${what}`);
        if (await page.evaluate(fn, arg).catch(() => false)) return Date.now() - t0;
        await new Promise((r) => setTimeout(r, 250));
      }
      fail(`timed out after ${timeout} ms waiting for ${what}`);
    };
    const open = async (path) => {
      step(`open ${path}`);
      // 'commit': a page still playing in software WebGL can take long to unload on a two-core runner; the boot wait
      // below decides when the new page is ready
      await idle(page);   // a page still drawing in software WebGL is slow to unload: stop its frame loop first
      await page.goto(origin + path, { waitUntil: 'commit', timeout: BOOT_TIMEOUT });
      const ms = await waitFor(`boot to the title (${path})`, () => {
        const G = window.G, loading = document.getElementById('loading');
        return !!(G && G.world && G.game && G.game.state === 'title' && (!loading || loading.classList.contains('gone')));
      }, BOOT_TIMEOUT);
      step(`booted to the title in ${ms} ms`);
    };
    const newGame = async () => {
      await page.locator('#game').focus();
      await page.keyboard.press('Enter');
      await waitFor("G.game.state === 'play' after New Game", () => window.G.game.state === 'play', STEP_TIMEOUT);
      // two rendered frames of play so per-frame errors surface (a frame is the wait: no fixed sleep)
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      if (problems.length) fail('errors during play');
    };
    const ourCaches = () => page.evaluate(async (pre) => (await caches.keys()).filter((k) => k.startsWith(pre)), PREFIX);
    const cacheReady = (version) => waitFor(`the service worker to control the page with cache ${version}`, async ([pre, v]) => {
      const c = navigator.serviceWorker.controller;
      return !!c && /\/sw\.js$/.test(c.scriptURL) && (await caches.keys()).filter((k) => k.startsWith(pre)).join() === pre + v;
    }, SW_TIMEOUT, [PREFIX, version]);

    // 1. online visit: install, control, manifest, installability
    page = await newPage();
    await open(BASE);
    const ms = await cacheReady(v1.version);
    const cached = await page.evaluate(async (name) => (await (await caches.open(name)).keys()).length, PREFIX + v1.version);
    if (cached !== v1.precacheFiles + 1) fail(`the cache holds ${cached} entries, expected ${v1.precacheFiles + 1} (${v1.precacheFiles} core files + the index)`);
    const bundleUrl = url + BUNDLE_FILE;
    const inCache = (version) => page.evaluate(async ([u, name]) => !!(await caches.match(u, { cacheName: name })), [bundleUrl, PREFIX + version]);
    if (await inCache(v1.version)) fail(`${BUNDLE_FILE} is in the cache after the install: the sandbox bundle must wait until it is asked for`);
    // S-087: the in-page tests and the spare art ship, and nobody's first download has them
    const extra = await page.evaluate(async ([us, name]) => (await Promise.all(us.map((u) => caches.match(u, { cacheName: name })))).map(Boolean), [v1.online.map((f) => url + f), PREFIX + v1.version]);
    if (extra.length < 12 || extra.some(Boolean) || !v1.online.some((f) => /^js\/chunk-/.test(f))) fail(`left out of the first download: ${v1.online.filter((f, i) => extra[i]).join(', ') || v1.online.length + ' files'} (expected 12 or more, a chunk among them, none cached)`);
    if (v1.online.some((f) => site.requests.includes(BASE + f))) fail(`the first visit asked for ${v1.online.filter((f) => site.requests.includes(BASE + f)).join(', ')}, which only a failure or a test should`);
    step(`service worker controls the page, ${cached - 1} core files precached (${ms} ms after the title); the sandbox bundle is not`);
    const man = await page.evaluate(async () => {
      const link = document.querySelector('link[rel=manifest]');
      const res = await fetch(link.href);
      return { href: link.href, type: res.headers.get('content-type') };
    });
    const cdp = await page.context().newCDPSession(page);
    const app = await cdp.send('Page.getAppManifest');
    if (app.errors && app.errors.length) fail(`Chromium could not parse the manifest: ${JSON.stringify(app.errors)}`);
    // Chromium's installability check: no errors other than the ones a test browser always reports for itself
    const inst = await cdp.send('Page.getInstallabilityErrors');
    const instErrors = (inst.installabilityErrors || []).map((e) => e.errorId).filter((id) => !['in-incognito'].includes(id));
    if (instErrors.length) fail(`Chromium reports installability errors: ${JSON.stringify(inst.installabilityErrors)}`);
    step(`manifest ${man.href} (${man.type}) parsed, installable (${JSON.stringify(inst.installabilityErrors || [])})`);

    // 2. a realm bundle: cached on entry online, loaded from the cache offline (quality high: the HD policy allows the tile)
    const enterRealm = async (id) => {
      // the session's opening fade first; New Game's intro dialogue (a modal) is closed as the player would skip it: a
      // swap starts only once refuse() has nothing against it. Run under the manual clock without redraws so software
      // WebGL does not spend minutes drawing live 3D frames during five realm swaps (the render path is already exercised
      // by newGame() above and the in-page realm suite).
      await waitFor('a realm swap to be allowed (G.realms.refuse() === null)', () => {
        const G = window.G;
        G.debug.clock({ manual: true, redraw: false });
        for (let i = 0; i < 120 && G.game.trans && G.game.trans.phase !== 'hold'; i++) G.game.runFrame(1 / 60, true, false);
        Object.assign(G.game.S, { introDone: true, controlsSeen: true, controlsV: 2 });
        if (G.ui.dlg) G.ui.closeDialogue();
        if (G.ui.menu) G.ui.closeMenu(true);
        return G.realms.refuse() === null;
      }, STEP_TIMEOUT);
      const r = await page.evaluate((rid) => window.G.debug.realm(rid), id);
      if (!r || r.ok === false || (await page.evaluate(() => window.G.realms.id)) !== id) fail(`G.debug.realm('${id}') did not enter it: ${JSON.stringify(r)}`);
    };
    const lilac = () => page.evaluate(() => { const t = window.G.assets.textures.sandbox_lilac_hd; return !!t && !t.userData.fallback && window.G.assets.has('textures', 'sandbox_lilac_hd'); });
    await open(`${BASE}?debug=1&nolock=1`);
    await page.evaluate(() => window.G.settings.set('quality', 'high'));
    await newGame();
    await enterRealm('sandbox');
    if (!(await lilac())) fail('online: the sandbox entered without its sandbox_lilac_hd texture');
    const cachedMs = await waitFor(`the worker to cache ${BUNDLE_FILE}`, async ([u, name]) => !!(await caches.match(u, { cacheName: name })), STEP_TIMEOUT, [bundleUrl, PREFIX + v1.version]);
    // S-062: the Nook asks for Under the Roots' bundle, whose walls it wears: every file of it is cached before the stair
    const roots = (await readdir(join(OUT, 'assets/realms/under_roots'))).map((f) => `${url}assets/realms/under_roots/${f}`);
    if (roots.length < 8) fail(`the under_roots bundle has ${roots.length} files`);
    await enterRealm('nook');
    await waitFor('the worker to cache the under_roots bundle', async ([us, name]) => (await Promise.all(us.map((u) => caches.match(u, { cacheName: name })))).every(Boolean), STEP_TIMEOUT, [roots, PREFIX + v1.version]);
    // S-085: a land's whole bundle, the paintings the DOM shows too
    const land = (await readdir(join(OUT, 'assets/realms/duskwick'), { recursive: true, withFileTypes: true })).filter((f) => f.isFile()).map((f) => url + relative(OUT, join(f.parentPath, f.name)));   // (its cards for the Bestiary in ui/)
    if (land.length < 28) fail(`the duskwick bundle has ${land.length} files`);
    await enterRealm('duskwick');
    await waitFor('the worker to cache the duskwick bundle', async ([us, name]) => (await Promise.all(us.map((u) => caches.match(u, { cacheName: name })))).every(Boolean), STEP_TIMEOUT, [land, PREFIX + v1.version]);
    step(`online: Duskwick had the worker cache its ${land.length} files`);
    await enterRealm('home');
    await page.evaluate(() => window.G.game.save(true));
    step(`online: G.debug.realm('sandbox') loaded sandbox_lilac_hd and the worker cached the bundle (${cachedMs} ms); the Nook had it cache under_roots' ${roots.length} files`);
    await page.context().setOffline(true);
    await site.stop();
    await open(`${BASE}?debug=1&nolock=1`);
    if (await page.evaluate(() => !!window.G.assets.textures.sandbox_lilac_hd)) fail('sandbox_lilac_hd loaded at home: realm assets must wait for their realm');
    await page.locator('#game').focus();
    await page.keyboard.press('Enter');   // Continue (the save above)
    await waitFor("G.game.state === 'play' after Continue", () => window.G.game.state === 'play', STEP_TIMEOUT);
    await enterRealm('sandbox');
    if (!(await lilac())) fail('offline: the sandbox entered without its sandbox_lilac_hd texture');
    await enterRealm('under_roots');
    const unlit = await page.evaluate(() => { const A = window.G.assets; return ['wall_rootwood_hd', 'wall_glowroot_hd'].filter((k) => !A.textures[k]).concat(['decal_glowbud_door', 'fx_drip', 'nook_window', 'nook_window_night'].filter((k) => !A.billboards[k])); });
    if (unlit.length) fail(`offline: Under the Roots entered without ${unlit.join(', ')}`);
    await enterRealm('duskwick');
    const bare = await page.evaluate(async () => {
      const A = window.G.assets, M = window.ASSET_MANIFEST, mine = (sec) => Object.keys(M[sec]).filter((k) => M[sec][k].realm === 'duskwick');
      const ui = await Promise.all(mine('ui').map(async (k) => { const im = new Image(); im.src = M.ui[k].src; try { await im.decode(); return null; } catch (e) { return k; } }));
      return [...mine('textures').filter((k) => !A.textures[k]), ...mine('billboards').filter((k) => !A.billboards[k]), ...ui.filter(Boolean)];
    });
    if (bare.length) fail(`offline: Duskwick entered without ${bare.join(', ')}`);
    await page.waitForTimeout(1000);
    if (problems.length) fail('errors in the sandbox, Under the Roots or Duskwick offline');
    step('offline: reload, Continue, G.debug.realm(\'sandbox\') loaded sandbox_lilac_hd from the cache, then Under the Roots its paintings and Duskwick its whole bundle, no failed request');
    // the next part starts with no save (Enter is New Game there): clear it from a page that does not save on unload
    await idle(page);
    await page.goto(`${origin}${BASE}manifest.webmanifest`, { waitUntil: 'load', timeout: BOOT_TIMEOUT });
    await page.evaluate(() => localStorage.clear());

    // 3. update: one changed file; the next load installs the new version, the one after serves it
    const mark = `/* pwa-test update ${Date.now()} */`;
    await appendFile(join(OUT, 'styles.css'), `\n${mark}\n`);
    const v2 = await build(false);
    if (v2.version === v1.version) fail('changing styles.css did not change the service worker version');
    step(`rebuilt with a changed styles.css: version ${v2.version}`);
    // Clear the log before the server is back, not after: Chromium's own update check for the open page's worker is
    // not covered by setOffline() and can fetch sw.js (then the changed file, for the install) as soon as the port
    // answers, before this step goes online or navigates. Everything the server sees from here on is the update.
    site.requests = [];
    await site.start(site.port);
    await page.context().setOffline(false);
    await open(`${BASE}?nolock=1`);   // load 1: the browser finds the new sw.js, unless its own update check already did
    await cacheReady(v2.version);
    const fetched = [...new Set(site.requests)].sort();
    const expected = [BASE + 'styles.css', BASE + SW_FILE].sort();
    if (JSON.stringify(fetched) !== JSON.stringify(expected)) fail(`the update downloaded ${JSON.stringify(fetched)}, expected only ${JSON.stringify(expected)}`);
    if (!(await inCache(v2.version))) fail(`${BUNDLE_FILE}, cached under the old version, was not copied forward to the new one`);
    step(`new version active and the old cache deleted; the update downloaded only ${fetched.join(', ')}; the sandbox bundle was copied forward`);
    // the page that was open when the new version took over keeps working
    const ok = await page.evaluate(async () => (await fetch('assets/ui/icon.png')).ok);
    if (!ok) fail('the open page could not fetch a file after the update');
    await newGame();
    step('the page open during the update still starts a New Game');
    await idle(page);
    await page.reload({ waitUntil: 'load', timeout: BOOT_TIMEOUT });   // load 2: the new file
    const css = await page.evaluate(() => fetch('styles.css').then((r) => r.text()));
    if (!css.includes(mark)) fail('the load after the update still serves the old styles.css');
    const sheet = await page.evaluate(async () => {
      const link = document.querySelector('link[rel=stylesheet]');
      return (await caches.match(link.href)) ? 'cached' : 'missing';
    });
    if (sheet !== 'cached') fail('styles.css is not in the new cache');
    if ((await ourCaches()).join() !== PREFIX + v2.version) fail(`caches after the update: ${JSON.stringify(await ourCaches())}`);
    step('the next load serves the new styles.css from the new cache');

    // 4. ?nosw=1 on a page the worker controls: the worker and its caches go
    // The removal runs as soon as main.js loads, not after the title, and takes well under a second. A wait that runs out
    // means something brought the registration or a cache back. One way is now handled (an update that activated after
    // the caches were deleted made its cache again: js/pwa.js removeOurs), but step 4 ships no new sw.js, so the CI
    // timeout of Dec 2026 is not explained by it: the failure says what was left and whether sw.js was fetched meanwhile.
    await idle(page);
    site.requests = [];
    await page.goto(`${origin}${BASE}?nosw=1&nolock=1`, { waitUntil: 'load', timeout: BOOT_TIMEOUT });
    try {
      await waitFor('?nosw=1 to remove the service worker and its caches', async (pre) =>
        (await navigator.serviceWorker.getRegistrations()).length === 0 && !(await caches.keys()).some((k) => k.startsWith(pre)), STEP_TIMEOUT, PREFIX);
    } catch (e) {
      const left = await page.evaluate(async (pre) => ({
        registrations: (await navigator.serviceWorker.getRegistrations()).map((r) => r.scope),
        caches: (await caches.keys()).filter((k) => k.startsWith(pre)),
        controlled: !!navigator.serviceWorker.controller,
      }), PREFIX).catch((err) => `unreadable: ${err.message}`);
      const fetches = site.requests.filter((p) => p === BASE + SW_FILE).length;
      fail(`${e.message}; left: ${JSON.stringify(left)}; ${SW_FILE} fetched ${fetches} time(s) during this step`);
    }
    step('?nosw=1 removed the service worker and its caches');
  } catch (e) {
    for (const p of problems) console.error(`  - ${p}`);
    if (page) {
      await mkdir(new URL('.', SHOT), { recursive: true });
      await page.screenshot({ path: fileURLToPath(SHOT) }).catch(() => {});
      console.error(`[pwa] screenshot: ${fileURLToPath(SHOT)}`);
    }
    throw e;
  } finally {
    if (browser) await closeBrowser(browser, page);
    await site.stop();
  }
  step('PASS');
}

main().catch((e) => {
  console.error(`[pwa] FAIL: ${e.message}`);
  process.exit(1);
});
