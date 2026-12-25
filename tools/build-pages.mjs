#!/usr/bin/env node
// Assemble the static site that GitHub Pages serves, then check it.
// Usage: node tools/build-pages.mjs [outDir]   (default _site)
//
// Copies only what the game needs at runtime (see SITE_FILES), bundles the code (bundle(): `bun build`, minified ESM)
// and fails if:
//  - a file referenced by index.html, the import map, styles.css, a JS import or
//    the asset manifest is missing from the site, or
//  - anything uses a root-absolute path ("/assets/..."), which would break when
//    the game is served from a project subpath such as https://<user>.github.io/game/.
// The code ships bundled; local dev (`bun run start`) keeps running the plain modules in js/ with no build step:
//  - js/main.js → js/main.bundle.js plus chunk-<hash>.js files (three.js resolved from vendor/three through jsconfig.json's
//    paths; the debug tests behind ?debug=1 stay a chunk loaded on demand), STARSEED_BUNDLE defined (main.js then starts
//    the bundled worker);
//  - js/world-worker-bundle.js → js/world-worker.bundle.js plus wchunk-<hash>.js (the worldgen code, imported on an
//    IndexedDB cache miss), STARSEED_WORLD_TAG defined as a hash of those chunks (the World cache key's code tag);
//  - js/audio.js (a classic script) minified in place.
// index.html then loads js/main.bundle.js with modulepreload hints for its static chunks, and no import map: neither
// js/'s source modules nor vendor/three/'s JS modules ship (only vendor/three/examples/jsm/libs/basis/ ships for
// KTX2Loader's runtime WASM transcoder).
// Then it makes the site installable and offline-playable: it adds the service-worker marker to index.html (js/pwa.js
// registers sw.js only when it is there), writes sw.js (tools/sw-template.js plus the precache list and a version hashed
// from every file's contents), and fails if the web manifest or a precache entry is missing, invalid or root-absolute.
// S-029 splits the precache: core (PRECACHE, cached at install) is every site file not under assets/realms/; each
// assets/realms/<realmId>/ directory is that realm's bundle (BUNDLES[realmId], cached when the game asks for it). The
// build fails when a file is in neither or in two, when core is over 40.0 MB, or a bundle over 2.5 MB (4.0 MB when it
// holds a .glb): docs/roadmap/bible/art-audio.md#bundles. Sizes are decimal MB (1 MB = 1,000,000 bytes), as printed.
// Not in the first download (S-087): a file whose manifest entry says `precache: false` (a spare that loads only when the
// art in front of it fails, or art no code asks for yet), and the code only js/debug/ asks for (the in-page tests). They
// ship, and the browser fetches them if they are ever wanted; the build prints them, and warns when core is over the
// charter's 30 MB (docs/roadmap/bible/charter.md#budgets-assets).
// The other modules import { buildPages, checkPwa } (tests/pwa.mjs, tests/pwa.test.js).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

// Runtime files only: no tests, tools, docs, CI config or dev dependencies. The code (js/, vendor/three/ JS) ships as
// the bundles bundle() writes; vendor/three/examples/jsm/libs/basis ships as static assets for KTX2Loader's worker.
const SITE_FILES = ['index.html', 'styles.css', 'manifest.webmanifest', 'assets', 'vendor/three/examples/jsm/libs/basis'];
/** the page's entry module (index.html) and its bundle */
const MAIN_SRC = 'js/main.js', MAIN_OUT = 'js/main.bundle.js';
const WORKER_TAG = '__STARSEED_WORLD_TAG__';
export const SW_FILE = 'sw.js';
export const SW_MARKER = `<meta name="starseed-sw" content="${SW_FILE}">`;
const SW_TEMPLATE = join(root, 'tools', 'sw-template.js');
/** the site directory whose subdirectories are realm bundles (assets/realms/<realmId>/…) */
export const BUNDLE_DIR = 'assets/realms/';
/** decimal megabyte: the unit of the limits below (art-audio.md#bundles) and of what the build prints */
export const MB = 1e6;
export const LIMITS = { core: 40.0 * MB, bundle: 2.5 * MB, bundleGlb: 4.0 * MB };
/** the charter's own budget for core (charter.md#budgets-assets): over it the build says so, and passes */
export const CORE_BUDGET = 30.0 * MB;
/** the realm bundle a site path belongs to (assets/realms/<realmId>/<file>), or null (core, or a stray file directly
 *  in assets/realms/, which the check reports) */
export function bundleOf(path) {
  const m = /^assets\/realms\/([^/]+)\/./.exec(path);
  return m ? m[1] : null;
}

let out = null;   // the site being built or checked (set by buildPages)
let errors = [];
let debugChunks = [];   // the chunks only js/debug/'s own imports lead to (set by bundle)
const fail = (msg) => errors.push(msg);

async function exists(p) {
  try { await stat(p); return true; } catch { return false; }
}

async function walk(dir) {
  const files = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) files.push(...(await walk(p)));
    else files.push(p);
  }
  return files;
}

const isRemote = (u) => /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(u);
const isRootAbsolute = (u) => u.startsWith('/') && !u.startsWith('//');

// Resolve a relative URL found in `fromFile` (a site path) and check it exists in the site.
async function checkRef(fromFile, url, what) {
  if (!url || isRemote(url) || url.startsWith('#')) return;
  const where = `${relative(out, fromFile)}: ${what} "${url}"`;
  if (isRootAbsolute(url)) { fail(`${where} is root-absolute; use a relative path so the game works from a subpath`); return; }
  const clean = url.split(/[?#]/)[0];
  const target = posix.normalize(posix.join(posix.dirname(relative(out, fromFile).split(sep).join('/')), clean));
  if (target.startsWith('..')) { fail(`${where} points outside the site`); return; }
  if (!(await exists(join(out, target)))) fail(`${where} is missing from the site (${target})`);
}

async function build() {
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  for (const f of SITE_FILES) {
    const from = join(root, f);
    if (!(await exists(from))) { fail(`${f} is listed in SITE_FILES but does not exist`); continue; }
    await mkdir(dirname(join(out, f)), { recursive: true });
    await cp(from, join(out, f), { recursive: true });
  }
  await bundle();
}

/** run `bun build` with args (cwd: the repo, so jsconfig.json's paths resolve 'three') → true when it succeeded */
function bun(args) {
  const r = spawnSync(process.env.BUN || 'bun', ['build', ...args], { cwd: root, encoding: 'utf8' });
  if (r.error) { fail(`bun build could not run (${r.error.message}): the Pages build bundles with Bun (https://bun.sh)`); return false; }
  if (r.status !== 0) { fail(`bun build ${args[0]} failed:\n${(r.stderr || r.stdout || '').trim()}`); return false; }
  return true;
}
const COMMON = ['--minify', '--target=browser', '--format=esm', '--splitting'];

/** the bundles (see the header): the page's code, the world worker's, the audio script; then index.html points at them */
async function bundle() {
  const js = join(out, 'js');
  await mkdir(js, { recursive: true });
  const meta = join(out, 'bundle-meta.json');
  if (!bun([MAIN_SRC, '--outdir', js, ...COMMON, '--entry-naming=[name].bundle.[ext]', '--chunk-naming=chunk-[hash].[ext]',
    '--define', 'STARSEED_BUNDLE=true', `--metafile=${meta}`])) return;
  debugChunks = debugOnly(JSON.parse(await readFile(meta, 'utf8')));
  await rm(meta);
  if (!debugChunks.length) fail('bundle: no chunk of js/debug/ found in the metafile: the in-page tests would be in the first download');
  // the worker: its own chunks (never shared with the page's: a chunk runs every module in it, and the page's touch the DOM)
  if (!bun(['js/world-worker-bundle.js', '--outdir', js, ...COMMON, '--entry-naming=world-worker.bundle.[ext]',
    '--chunk-naming=wchunk-[hash].[ext]', '--define', `STARSEED_WORLD_TAG=${JSON.stringify(WORKER_TAG)}`])) return;
  const wfile = join(js, 'world-worker.bundle.js');
  const wsrc = await readFile(wfile, 'utf8');
  if (!wsrc.includes(WORKER_TAG)) fail('js/world-worker.bundle.js does not carry the worldgen tag placeholder');
  // the tag: the worldgen chunks' contents (any change to the worldgen code, three included, changes it)
  const h = createHash('sha256');
  for (const f of (await readdir(js)).filter((f) => /^wchunk-.*\.js$/.test(f)).sort()) h.update(f + '\n').update(await readFile(join(js, f)));
  await writeFile(wfile, wsrc.split(WORKER_TAG).join('b' + h.digest('hex').slice(0, 16)));
  if (!bun(['js/audio.js', '--outfile', join(js, 'audio.js'), '--minify', '--target=browser', '--format=iife'])) return;
  // the asset manifest (a classic script too): without its comments, two thirds of it
  if (!bun(['assets/manifest.js', '--outfile', join(out, 'assets', 'manifest.js'), '--minify', '--target=browser', '--format=iife'])) return;
  // index.html: the bundle instead of js/main.js, no import map (nothing bare is left to map), its static chunks preloaded
  const indexPath = join(out, 'index.html');
  let html = await readFile(indexPath, 'utf8');
  const main = await readFile(join(out, MAIN_OUT), 'utf8');
  const chunks = [...new Set([...main.matchAll(/\bfrom\s*["']\.\/(chunk-[\w-]+\.js)["']/g)].map((m) => m[1]))];
  const preload = [MAIN_OUT, ...chunks.map((c) => 'js/' + c)].map((h) => `<link rel="modulepreload" href="${h}">`).join('\n  ');
  const before = html;
  html = html.replace(/\s*<script\s+type=["']importmap["']\s*>[\s\S]*?<\/script>/, '');
  html = html.replace(/<link rel="modulepreload" href="js\/main\.js">/, preload);
  html = html.replace(/\s*<link rel="modulepreload" href="vendor\/[^"]+">/g, '');
  html = html.replace(/<script type="module" src="js\/main\.js"><\/script>/, `<script type="module" src="${MAIN_OUT}"></script>`);
  if (html === before || !html.includes(`src="${MAIN_OUT}"`) || /importmap|vendor\/three/.test(html)) fail('index.html: could not point it at the bundle (its <script> / modulepreload / import map lines changed?)');
  await writeFile(indexPath, html);
}

/** bun's metafile of the page's bundle → the site paths of the chunks that only a dynamic import of a js/debug/ module
 *  leads to (`await import('./tests.js')` behind ?debug=1): no player's page ever asks for them */
export function debugOnly(meta) {
  const outs = Object.fromEntries(Object.entries(meta.outputs).map(([k, o]) => [posix.basename(k), o])), seen = new Set();
  const walkTo = (name) => {
    const o = outs[name];
    if (!o || seen.has(name) || /^(?:\.\/)?js\/debug\//.test(o.entryPoint || '')) return;
    seen.add(name);
    for (const i of o.imports || []) walkTo(posix.basename(i.path));
  };
  walkTo(posix.basename(MAIN_OUT));
  return Object.keys(outs).filter((n) => !seen.has(n)).map((n) => 'js/' + n).sort();
}

/** a file bundle() wrote (js/main.bundle.js, js/world-worker.bundle.js, js/chunk-*.js, js/wchunk-*.js) */
const isBundleOutput = (f) => /^js\/(?:[\w-]+\.bundle|w?chunk-[\w-]+)\.js$/.test(relative(out, f).split(sep).join('/'));

async function check() {
  const indexPath = join(out, 'index.html');
  const html = await readFile(indexPath, 'utf8');

  // <script src>, <link href>, <img src> …
  for (const m of html.matchAll(/\s(?:src|href)\s*=\s*["']([^"']+)["']/g)) await checkRef(indexPath, m[1], 'attribute');

  // Import map targets; remember them to resolve bare specifiers in JS.
  const importMap = {};
  const im = html.match(/<script\s+type=["']importmap["']\s*>([\s\S]*?)<\/script>/);
  if (im) Object.assign(importMap, JSON.parse(im[1]).imports || {});
  for (const [key, url] of Object.entries(importMap)) await checkRef(indexPath, url, `import map entry "${key}"`);

  // CSS url(...)
  for (const f of (await walk(out)).filter((p) => extname(p) === '.css')) {
    const css = await readFile(f, 'utf8');
    for (const m of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) await checkRef(f, m[1], 'url()');
  }

  // Our own JS (vendored three.js is checked through the imports that reach it).
  const ownJs = (await walk(join(out, 'js'))).filter((p) => extname(p) === '.js');
  ownJs.push(join(out, 'assets', 'manifest.js'));
  for (const f of ownJs) {
    const src = await readFile(f, 'utf8');
    for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["']([^"']+)["']/g)) {
      const spec = m[1];
      const mapped = Object.keys(importMap)
        .filter((k) => spec === k || (k.endsWith('/') && spec.startsWith(k)))
        .sort((a, b) => b.length - a.length)[0];
      if (mapped !== undefined) await checkRef(indexPath, importMap[mapped] + spec.slice(mapped.length), `import "${spec}" in ${relative(out, f)}`);
      else if (spec.startsWith('.') || spec.startsWith('/')) await checkRef(f, spec, 'import');
      // (bun resolved every bare import of a bundle or failed: in its output this pattern also meets text, e.g. a
      // minified string such as 'came from', so only its relative imports are checked)
      else if (!isBundleOutput(f)) fail(`${relative(out, f)}: bare import "${spec}" is not in the import map`);
    }
    // String literals like '/assets/…' or `/js/…` that would load from the domain root.
    for (const m of src.matchAll(/["'`]\/(?:assets|js|vendor|styles\.css)\b[^"'`]*["'`]/g)) {
      fail(`${relative(out, f)}: root-absolute path ${m[0]}; use a relative path so the game works from a subpath`);
    }
  }

  // Every file in the asset manifest must ship (paths are relative to index.html).
  const sandbox = { window: {} };
  vm.runInNewContext(await readFile(join(out, 'assets', 'manifest.js'), 'utf8'), sandbox);
  const manifest = sandbox.window.ASSET_MANIFEST;
  if (!manifest) fail('assets/manifest.js did not define window.ASSET_MANIFEST');
  for (const [group, entries] of Object.entries(manifest || {})) {
    for (const [key, v] of Object.entries(entries || {})) {
      const url = typeof v === 'string' ? v : v && v.src;
      if (url) await checkRef(indexPath, url, `manifest ${group}.${key}`);
    }
  }
}

// ---------------------------------------------------------------- offline / installable (PWA)

const toUrlPath = (file, base) => relative(base, file).split(sep).join('/');
const sriOf = (buf) => 'sha256-' + createHash('sha256').update(buf).digest('base64');

/** the core files of the site that the first download leaves out: the debug chunks and every file of a manifest entry
 *  tagged `precache: false` */
async function onlineFiles() {
  const sandbox = { window: {} }, files = new Set(debugChunks);
  vm.runInNewContext(await readFile(join(out, 'assets', 'manifest.js'), 'utf8'), sandbox);
  for (const entries of Object.values(sandbox.window.ASSET_MANIFEST || {})) for (const e of Object.values(entries || {})) {
    if (e && e.precache === false) for (const f of [e.src, e.lo, e.tall, e.atlas, e.loAtlas]) if (f) files.add(posix.normalize(f));
  }
  return files;
}

/** Add the marker to index.html, then write sw.js: PRECACHE (core: every file not under assets/realms/, but for
 *  onlineFiles) and BUNDLES (each assets/realms/<realmId>/ directory's files). */
async function writeServiceWorker() {
  const indexPath = join(out, 'index.html');
  const html = await readFile(indexPath, 'utf8');
  if (!html.includes(SW_MARKER)) {
    if (!html.includes('</head>')) fail('index.html has no </head> to add the service-worker marker to');
    else await writeFile(indexPath, html.replace('</head>', `  ${SW_MARKER}\n</head>`));
  }
  const files = (await walk(out)).map((f) => toUrlPath(f, out)).filter((p) => p !== SW_FILE).sort();
  const precache = [], bundles = {}, online = await onlineFiles();
  for (const p of files) {
    if (online.has(p)) continue;
    const buf = await readFile(join(out, p)), e = [encodeURI(p), sriOf(buf)];
    if (!p.startsWith(BUNDLE_DIR)) precache.push(e);
    else if (bundleOf(p)) (bundles[bundleOf(p)] ||= []).push(e);   // a stray file in assets/realms/ itself: checkPwa reports it
  }
  // the version covers core and every bundle (a site without bundles hashes as before S-029)
  const lines = precache.map(([u, i]) => `${u} ${i}\n`).join('') +
    Object.entries(bundles).map(([id, list]) => list.map(([u, i]) => `${id} ${u} ${i}\n`).join('')).join('');
  const version = createHash('sha256').update(lines).digest('hex').slice(0, 16);
  const list = (l) => JSON.stringify(l, null, 0).replace(/\],\[/g, '],\n  [');
  const body = await readFile(SW_TEMPLATE, 'utf8');
  const head = `// Generated by tools/build-pages.mjs from tools/sw-template.js; do not edit.\n` +
    `const VERSION = ${JSON.stringify(version)};\nconst PRECACHE = ${list(precache)};\n` +
    `const BUNDLES = {${Object.entries(bundles).map(([id, l]) => `\n  ${JSON.stringify(id)}: ${list(l)}`).join(',')}${Object.keys(bundles).length ? '\n' : ''}};\n`;
  await writeFile(join(out, SW_FILE), head + body);
  const sizes = await listSizes(out, precache, bundles);
  const left = [...online].filter((p) => files.includes(p)).sort();
  return { precache, bundles, version, bytes: sizes.core, bundleBytes: sizes.bundles, online: left, onlineBytes: await bytesOf(out, left.map((p) => [encodeURI(p)])) };
}

/** the bytes of the files a list names (missing ones count 0: checkPwa reports them) */
async function bytesOf(site, list) {
  let n = 0;
  for (const [url] of list || []) {
    try { n += (await stat(join(site, posix.normalize(decodeURI(String(url).split(/[?#]/)[0]))))).size; } catch { /* missing */ }
  }
  return n;
}
/** { core: bytes, bundles: { realmId: bytes } } */
async function listSizes(site, precache, bundles) {
  const out = { core: await bytesOf(site, precache), bundles: {} };
  for (const [id, list] of Object.entries(bundles || {})) out.bundles[id] = await bytesOf(site, list);
  return out;
}
const mb = (n) => (n / MB).toFixed(1);

const isPlainRel = (u) => typeof u === 'string' && u !== '' && !isRemote(u) && !u.startsWith('/') && !u.startsWith('#');

/**
 * Check the installable / offline parts of a built site: the web manifest that index.html links (valid JSON, the
 * required members, 192 and 512 icons with one maskable, every path relative and present) and the service worker's
 * lists (every entry relative, inside the site, present and with a sha256 integrity; core entries outside
 * assets/realms/, bundle entries inside their realm's directory; every site file but sw.js in core or in exactly one
 * bundle, or left out on purpose (`online`); core ≤ 40.0 MB, each bundle ≤ 2.5 MB or ≤ 4.0 MB with a .glb). Returns the problems.
 * @param {string} site absolute path of the built site
 * @param {Array<[string, string]>} precache [relative URL, integrity] core entries as written into sw.js
 * @param {Record<string, Array<[string, string]>>} bundles realm id → its bundle's entries (BUNDLES in sw.js)
 * @param {string[]} online site paths that are left out of the first download on purpose: in no list, and not under assets/realms/
 */
export async function checkPwa(site, precache, bundles = {}, online = []) {
  const problems = [];
  const bad = (m) => problems.push(m);
  const present = async (url, what) => {
    if (!isPlainRel(url)) { bad(`${what} "${url}" must be a relative path inside the site (the game is served from a subpath)`); return false; }
    const target = posix.normalize(decodeURI(url.split(/[?#]/)[0]) || '.');
    if (target.startsWith('..')) { bad(`${what} "${url}" points outside the site`); return false; }
    if (!(await exists(join(site, target)))) { bad(`${what} "${url}" is missing from the site`); return false; }
    return true;
  };

  const html = await readFile(join(site, 'index.html'), 'utf8').catch(() => '');
  if (!html.includes(SW_MARKER)) bad(`index.html lacks the service-worker marker ${SW_MARKER}`);
  const link = html.match(/<link\b[^>]*\brel=["']manifest["'][^>]*>/);
  const href = link && (link[0].match(/\bhref=["']([^"']+)["']/) || [])[1];
  if (!href) bad('index.html has no <link rel="manifest" href="…">');
  else if (await present(href, 'manifest link')) {
    let m = null;
    try { m = JSON.parse(await readFile(join(site, decodeURI(href)), 'utf8')); } catch (e) { bad(`${href} is not valid JSON (${e.message})`); }
    if (m) {
      for (const k of ['name', 'short_name', 'start_url', 'scope', 'display', 'background_color', 'theme_color']) {
        if (typeof m[k] !== 'string' || !m[k]) bad(`${href}: "${k}" is missing`);
      }
      if (m.display && !['fullscreen', 'standalone', 'minimal-ui'].includes(m.display)) bad(`${href}: display "${m.display}" is not installable`);
      const base = posix.dirname(href);
      for (const k of ['start_url', 'scope', 'id']) {
        if (m[k] === undefined) continue;
        if (!isPlainRel(m[k])) bad(`${href}: ${k} "${m[k]}" must be a relative path`);
        else await present(posix.join(base, m[k]), `${href}: ${k}`);
      }
      const icons = Array.isArray(m.icons) ? m.icons : [];
      if (!icons.length) bad(`${href}: no icons`);
      const sizes = new Set(icons.flatMap((i) => String(i.sizes || '').split(/\s+/)));
      for (const sz of ['192x192', '512x512']) if (!sizes.has(sz)) bad(`${href}: no ${sz} icon`);
      if (!icons.some((i) => String(i.purpose || '').split(/\s+/).includes('maskable'))) bad(`${href}: no maskable icon`);
      for (const [n, i] of icons.entries()) {
        if (!isPlainRel(i.src)) bad(`${href}: icon ${n} src "${i.src}" must be a relative path`);
        else await present(posix.join(base, i.src), `${href}: icon ${n} src`);
      }
    }
  }

  if (!Array.isArray(precache) || !precache.length) bad(`${SW_FILE}: the precache list is empty`);
  const listed = new Map();   // site path → the lists naming it ('core', 'bundle <id>')
  const take = async (list, where, what) => {
    for (const entry of list) {
      const [url, integrity] = Array.isArray(entry) ? entry : [];
      if (!/^sha256-[A-Za-z0-9+/]+=*$/.test(integrity || '')) bad(`${SW_FILE}: ${what} "${url}" has no sha256 integrity`);
      if (!(await present(url, `${SW_FILE}: ${what}`))) continue;
      const f = posix.normalize(decodeURI(url));
      if (where === 'core' && f.startsWith(BUNDLE_DIR)) bad(`${SW_FILE}: precache entry "${url}" is under ${BUNDLE_DIR}: it belongs in its realm's bundle`);
      if (where !== 'core' && bundleOf(f) !== where.slice(7)) bad(`${SW_FILE}: ${what} "${url}" is not under ${BUNDLE_DIR}${where.slice(7)}/`);
      listed.set(f, [...(listed.get(f) || []), where]);
    }
  };
  await take(precache || [], 'core', 'precache entry');
  if (!bundles || typeof bundles !== 'object' || Array.isArray(bundles)) bad(`${SW_FILE}: BUNDLES is not an object`);
  else {
    for (const [id, list] of Object.entries(bundles)) {
      if (!Array.isArray(list) || !list.length) { bad(`${SW_FILE}: bundle "${id}" is empty`); continue; }
      await take(list, 'bundle ' + id, `bundle "${id}" entry`);
    }
  }
  for (const f of (await walk(site)).map((p) => toUrlPath(p, site))) {
    if (f === SW_FILE) continue;
    const at = listed.get(f) || [];
    if (online.includes(f)) {
      if (at.length || f.startsWith(BUNDLE_DIR)) bad(`${SW_FILE}: ${f} is left out of the first download, but it is ${at.length ? `listed (${at.join(', ')})` : `under ${BUNDLE_DIR}`}`);
      continue;
    }
    if (!at.length) bad(`${SW_FILE}: site file ${f} is not precached (core) nor in a bundle${f.startsWith(BUNDLE_DIR) && !bundleOf(f) ? ` (a bundle file goes in ${BUNDLE_DIR}<realmId>/)` : ''}`);
    else if (at.length > 1) bad(`${SW_FILE}: site file ${f} is listed ${at.length} times (${at.join(', ')}); it belongs in core or in exactly one bundle`);
  }
  const sizes = await listSizes(site, precache, bundles && typeof bundles === 'object' ? bundles : {});
  if (sizes.core > LIMITS.core) bad(`${SW_FILE}: the core precache is ${mb(sizes.core)} MB, over the ${mb(LIMITS.core)} MB limit (art-audio.md#bundles)`);
  for (const [id, n] of Object.entries(sizes.bundles)) {
    const glb = (bundles[id] || []).some(([u]) => /\.glb$/i.test(String(u)));
    const cap = glb ? LIMITS.bundleGlb : LIMITS.bundle;
    if (n > cap) bad(`${SW_FILE}: bundle "${id}" is ${mb(n)} MB, over the ${mb(cap)} MB limit${glb ? ' for a bundle with a .glb' : ''} (art-audio.md#bundles)`);
  }
  return problems;
}

/**
 * Build (copy, unless `copy` is false: re-finish a site already in `outDir`) and check the site.
 * @returns {Promise<{ errors: string[], files: number, bytes: number, precacheBytes: number, online: string[], version: string }>}
 */
export async function buildPages(outDir = '_site', { copy = true } = {}) {
  out = resolve(root, outDir);
  if (out === root || !out.startsWith(root + sep)) throw new Error(`refusing to build into ${out}`);
  errors = [];
  if (copy) await build();
  await check();
  const sw = await writeServiceWorker();
  errors.push(...(await checkPwa(out, sw.precache, sw.bundles, sw.online)));
  const files = await walk(out);
  const bytes = (await Promise.all(files.map((f) => stat(f)))).reduce((n, st) => n + st.size, 0);
  const bundles = Object.fromEntries(Object.entries(sw.bundles).map(([id, l]) => [id, { files: l.length, bytes: sw.bundleBytes[id] }]));
  return { errors, files: files.length, bytes, precacheFiles: sw.precache.length, precacheBytes: sw.bytes, online: sw.online, onlineBytes: sw.onlineBytes, bundles, version: sw.version, out };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const r = await buildPages(process.argv[2] || '_site');
  if (r.errors.length) {
    console.error(`build-pages: ${r.errors.length} problem(s):\n  - ${r.errors.join('\n  - ')}`);
    process.exit(1);
  }
  console.log(`build-pages: ${relative(root, r.out)}/ ready, ${r.files} files, ${mb(r.bytes)} MB`);
  console.log(`build-pages: ${SW_FILE} version ${r.version} precaches core: ${r.precacheFiles} files, ${mb(r.precacheBytes)} MB (limit ${mb(LIMITS.core)} MB)`);
  if (r.precacheBytes > CORE_BUDGET) console.warn(`build-pages: WARNING core is over the charter's ${mb(CORE_BUDGET)} MB (docs/roadmap/bible/charter.md#budgets-assets)`);
  console.log(`build-pages: not in the first download: ${r.online.length} files, ${mb(r.onlineBytes)} MB (the in-page tests, the art tagged precache: false)`);
  for (const [id, b] of Object.entries(r.bundles)) {
    console.log(`build-pages: bundle ${id}: ${b.files} file${b.files === 1 ? '' : 's'}, ${(b.bytes / 1000).toFixed(1)} KB (limit ${mb(LIMITS.bundle)} MB, ${mb(LIMITS.bundleGlb)} MB with a .glb)`);
  }
}
