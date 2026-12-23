#!/usr/bin/env node
// Headless runner for the in-page test suites (js/debug/tests.js and js/debug/tests/wp1.js … wp9.js; see README
// "Debug and in-page tests"). Serves the repo, boots the game in Chromium (software WebGL) with ?debug=1&nolock=1 and,
// for each suite named on the command line, runs `await G.debug.test.run(name)` in the page. With no names it runs
// every suite G.debug.test.list() reports as not heavy (the same set as run('all')); heavy suites (GPU timing, perf
// sweeps, minute-long statistics) run only when named. `suite:k/n` runs one shard of a suite, balanced by each test's
// measured time (tests/lib/shards.mjs, tests/inpage-times.json; CI splits the slowest suites this way), and `--list` prints
// the tests each argument would run instead of running them. Prints one line per test as it finishes and a summary; exits non-zero on
// any failing test, unknown suite, page error, console error or failed request. Tests in SKIP below are not run (they
// are reported as skipped, never as passed). On failure a screenshot and the JSON results land in test-results/.
// Usage: node tests/inpage.mjs [suite[:k/n] …]   (or `bun run test:inpage …`), e.g. `node tests/inpage.mjs wp3 wp8:1/3`.
// INPAGE_VIEWPORT=<w>x<h> sets the browser viewport (default 1280x720), e.g. `INPAGE_VIEWPORT=390x844 node tests/inpage.mjs
// journal` runs the journal suite on a portrait phone's screen. INPAGE_QUERY=<k=v&…> is appended to the page URL (and to
// the failure artifacts' name), e.g. `INPAGE_QUERY='noassets=all' node tests/inpage.mjs journal` runs it with no art.
// TEST_DPR=0.5 draws the 3D canvas at half its resolution, for software WebGL's sake (tests/lib/browser.mjs; CI's default
// for these suites).
// INPAGE_GPU=1 runs on the machine's GPU instead of software WebGL (local perf checkpoints only, e.g. `INPAGE_GPU=1
// INPAGE_VIEWPORT=1920x1080 node tests/inpage.mjs wp7-sweep`); the boot line logs the WebGL renderer the page got.
// INPAGE_JSON=1 writes the JSON results to test-results/ on a pass too (the log cuts each test's data at 4,000
// characters; a perf sweep's rows need the whole of it). INPAGE_OPTS='<json>' is merged into every suite's run options
// (the tests' t.opts), e.g. `INPAGE_OPTS='{"modes":["tp"]}' node tests/inpage.mjs wp7-sweep`.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { DPR, LAUNCH, closeBrowser, startServer } from './lib/browser.mjs';
import { shards } from './lib/shards.mjs';

const BOOT_TIMEOUT = Number(process.env.SMOKE_BOOT_TIMEOUT || 120_000);
// one suite in software WebGL on a two-core runner takes up to a few minutes; past this the page is taken as stuck
const SUITE_TIMEOUT = Number(process.env.INPAGE_SUITE_TIMEOUT || 20 * 60_000);
// nolock=1: no pointer lock (headless Chromium floods a locked page with mouse moves; see tests/smoke.mjs)
const EXTRA = String(process.env.INPAGE_QUERY || '').trim().replace(/^[?&]+/, '');
const QUERY = '?debug=1&nolock=1' + (EXTRA ? '&' + EXTRA : '');
const OUT = new URL('../test-results/', import.meta.url);
/** { suite: { test name: seconds } } on CI, for the shards */
const TIMES = JSON.parse(await readFile(new URL('./inpage-times.json', import.meta.url), 'utf8'));
const OPTS = process.env.INPAGE_OPTS ? JSON.parse(process.env.INPAGE_OPTS) : {};
/** INPAGE_VIEWPORT ('390x844'; unset or empty: 1280x720) → { width, height }; anything else throws */
function viewport(v = process.env.INPAGE_VIEWPORT) {
  if (!v) return { width: 1280, height: 720 };
  const m = /^(\d{2,5})x(\d{2,5})$/.exec(String(v).trim());
  if (!m) throw new Error(`bad INPAGE_VIEWPORT ${v} (want <width>x<height>, e.g. 390x844)`);
  return { width: Number(m[1]), height: Number(m[2]) };
}

/** Tests that cannot pass in headless Chromium's software WebGL: suite → { test name: reason }. Every entry is one
 *  test by its exact name with a one-line reason; no suite is skipped whole. */
export const SKIP = {
};

const T0 = Date.now();
const log = (msg) => console.log(`[inpage] ${((Date.now() - T0) / 1000).toFixed(0).padStart(4)} s  ${msg}`);
const RESULT = '[inpage-result] ';   // the page logs each finished test with this prefix (run's onResult)
const line = (r) => {
  if (r.skipped) return `  skip  ${r.suite} › ${r.name}  (${SKIP[r.suite]?.[r.name] || 'skipped'})`;
  // a passing test's data (budget rows, swap times, memory) is printed too, so the CI log keeps the numbers (S-023)
  if (r.pass) return `  pass  ${r.suite} › ${r.name}  ${r.ms} ms${r.data && Object.keys(r.data).length ? `\n        data: ${JSON.stringify(r.data).slice(0, 4000)}` : ''}`;
  return `  FAIL  ${r.suite} › ${r.name}  ${r.msg}${r.data && Object.keys(r.data).length ? `\n        data: ${JSON.stringify(r.data).slice(0, 600)}` : ''}`;
};
/** 'wp8:1/3' → { name: 'wp8', shard: [1, 3], label: 'wp8 (1/3)' }; 'wp8' → { name: 'wp8', shard: null, label: 'wp8' } */
function parse(arg) {
  const m = /^([\w-]+)(?::(\d+)\/(\d+))?$/.exec(arg);
  if (!m) throw new Error(`bad suite argument: ${arg} (want a name or name:k/n)`);
  const shard = m[2] ? [Number(m[2]), Number(m[3])] : null;
  if (shard && !(shard[1] >= 1 && shard[0] >= 1 && shard[0] <= shard[1])) throw new Error(`bad shard in ${arg}: want 1 ≤ k ≤ n`);
  return { name: m[1], shard, label: shard ? `${m[1]} (${shard[0]}/${shard[1]})` : m[1] };
}

/** the names of the tests `run` runs: all of its suite's, or its shard's */
const testsOf = (run, suites) => {
  const s = suites.find((x) => x.name === run.name);
  if (!s || !run.shard) return null;
  return shards(s.names, TIMES[run.name] || {}, run.shard[1])[run.shard[0] - 1];
};

async function main() {
  const asked = process.argv.slice(2).filter((a) => a !== '--list'), listOnly = process.argv.includes('--list');
  const problems = [];
  const server = await startServer();
  let browser, page, failed = false;
  const report = { suites: [], pass: 0, fail: 0, skip: 0, problems };
  const vp = viewport();
  const tag = (asked.length ? asked.join('-').replace(/[^\w-]/g, '_') : 'all') + (process.env.INPAGE_VIEWPORT ? '-' + vp.width + 'x' + vp.height : '') + (EXTRA ? '-' + EXTRA.replace(/[^\w-]/g, '_') : '');
  try {
    browser = await chromium.launch(LAUNCH);
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: DPR });
    log(`viewport ${vp.width}x${vp.height}${DPR === 1 ? '' : ` at ${DPR} device pixels per CSS pixel`}`);
    page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.stack || e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') problems.push(`console.error: ${m.text()}`);
      else if (m.type() === 'log' && m.text().startsWith(RESULT)) { try { console.log(line(JSON.parse(m.text().slice(RESULT.length)))); } catch (e) { /* ignore */ } }
    });
    page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()} (${r.failure()?.errorText})`));
    page.on('response', (r) => { if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`); });

    log(`open ${server.url}${QUERY}`);
    await page.goto(`${server.url}${QUERY}`, { waitUntil: 'load', timeout: BOOT_TIMEOUT });
    const s0 = Date.now();
    for (;;) {
      if (problems.length) throw new Error(`errors while booting:\n  ${problems.join('\n  ')}`);
      const ready = await page.evaluate(() => {
        const G = window.G, loading = document.getElementById('loading');
        return !!(G && G.world && G.game && G.game.state === 'title' && G.debug && G.debug.test && (!loading || loading.classList.contains('gone')));
      }).catch(() => false);
      if (ready) break;
      if (Date.now() - s0 > BOOT_TIMEOUT) throw new Error(`timed out after ${BOOT_TIMEOUT} ms waiting for boot (G.debug.test ready, title shown)`);
      await new Promise((r) => setTimeout(r, 200));
    }
    const gl = await page.evaluate(() => {
      const c = window.G.game.renderer.getContext(), e = c.getExtension('WEBGL_debug_renderer_info');
      return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER);
    }).catch(() => '?');
    log(`booted to the title in ${Date.now() - s0} ms (WebGL: ${gl})`);

    const all = await page.evaluate(() => window.G.debug.test.list());
    const runs = asked.length ? asked.map(parse) : all.filter((s) => !s.heavy).map((s) => parse(s.name));
    // every SKIP entry names a real suite and test (a renamed test must not leave a stale entry behind)
    for (const [n, tests] of Object.entries(SKIP)) {
      const s = all.find((x) => x.name === n);
      if (!s) throw new Error(`SKIP names an unknown suite: ${n}`);
      const gone = Object.keys(tests).filter((tn) => !s.names.includes(tn));
      if (gone.length) throw new Error(`SKIP names tests ${n} does not have: ${gone.join(' | ')}`);
    }
    log(`suites: ${runs.map((r) => r.label).join(', ')}`);

    if (listOnly) {
      for (const r of runs) for (const n of testsOf(r, all) || all.find((s) => s.name === r.name)?.names || [`(no such suite)`]) console.log(`  test  ${r.name} › ${n}`);
      return;
    }
    const fails = [];
    for (const { name, shard, label } of runs) {
      const tests = testsOf({ name, shard }, all);
      const skip = Object.keys(SKIP[name] || {});
      const s1 = Date.now();
      log(`${label}: running`);
      let timer;
      const res = await Promise.race([
        page.evaluate(([name, skip, tests, RESULT, OPTS]) => window.G.debug.test.run(name, {
          ...OPTS, skip, tests,
          onResult: (r) => console.log(RESULT + JSON.stringify({ suite: r.suite, name: r.name, pass: r.pass, skipped: !!r.skipped, msg: r.msg, ms: r.ms, data: r.data })),
        }), [name, skip, tests, RESULT, OPTS]),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label}: did not finish within ${SUITE_TIMEOUT} ms`)), SUITE_TIMEOUT); }),
      ]).finally(() => clearTimeout(timer));
      const skipped = res.results.filter((r) => r.skipped).length;
      if (res.fail) failed = true;
      fails.push(...res.results.filter((r) => !r.pass && !r.skipped));
      report.pass += res.pass; report.fail += res.fail; report.skip += skipped;
      report.suites.push({ ...res, shard });
      log(`${label}: ${res.pass} passed, ${res.fail} failed, ${skipped} skipped of ${res.results.length} in ${((Date.now() - s1) / 1000).toFixed(0)} s`);
    }
    if (fails.length) console.log(`failures:\n${fails.map(line).join('\n')}`);
    if (problems.length) { failed = true; console.log(`page errors:\n  ${problems.join('\n  ')}`); }
  } catch (e) {
    failed = true;
    console.error(`[inpage] ${e.message}`);
  } finally {
    const total = report.pass + report.fail + report.skip;
    log(`total: ${report.pass} passed, ${report.fail} failed, ${report.skip} skipped of ${total}${problems.length ? `; ${problems.length} page error(s)` : ''}`);
    if (failed || process.env.INPAGE_JSON === '1') {
      await mkdir(OUT, { recursive: true });
      await writeFile(fileURLToPath(new URL(`inpage-${tag}.json`, OUT)), JSON.stringify(report, null, 1));
    }
    if (failed) {
      if (page) await page.screenshot({ path: fileURLToPath(new URL(`inpage-${tag}.png`, OUT)) }).catch(() => {});
      console.log(`[inpage] results and a screenshot in test-results/inpage-${tag}.*`);
    }
    if (browser) await closeBrowser(browser, page);
    server.proc.kill();
  }
  process.exit(failed ? 1 : 0);
}

main();
