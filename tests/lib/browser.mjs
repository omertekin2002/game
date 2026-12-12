// Shared pieces of the headless-browser tests that run the game from the repo (tests/smoke.mjs, tests/playthrough.mjs, tests/opening.mjs):
// a static server (tools/serve.mjs) on a free port and the Chromium launch options for software WebGL.
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

export const SAVE_KEY = 'starseed-isle-save-v2'; // SAVE_KEY in js/data.js
export const SAVE_BAK_KEY = 'starseed-isle-save-v2-bak'; // SAVE_BAK_KEY in js/data.js
export const SETTINGS_KEY = 'starseed-isle-settings-v1'; // SETTINGS_KEY in js/settings.js

/** the repo root (where tools/serve.mjs serves from) */
export const root = fileURLToPath(new URL('../..', import.meta.url));

/** headless Chromium with software WebGL (SwiftShader), as on a GPU-less CI runner. INPAGE_GPU=1 asks for the machine's
 *  GPU instead (ANGLE on its OpenGL driver), for the local perf checkpoints' GPU times (S-047); CI never sets it. The
 *  page's WebGL renderer string says which one it got (tests/inpage.mjs logs it) */
export const GPU = process.env.INPAGE_GPU === '1';
export const LAUNCH = {
  headless: true,
  args: GPU ? ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
};

/** stop the game's frame loop drawing (the manual clock with no redraw) before a page is closed or navigated away from:
 *  a page still drawing in software WebGL took 10–37 s to close or unload on a two-core runner (CI logs, Dec 2026) */
export const idle = (page) => page.evaluate(() => {
  const c = window.G && window.G.game && window.G.game.clock;
  if (c) { c.manual = true; c.redraw = false; }
}).catch(() => {});

/** idle the page, then close the browser, waiting at most `ms` (Playwright kills a browser still open when node exits) */
export async function closeBrowser(browser, page, ms = 5000) {
  if (page) await idle(page);
  let timer;
  await Promise.race([browser.close().catch(() => {}), new Promise((r) => { timer = setTimeout(r, ms); })]);
  clearTimeout(timer);
}

export const freePort = () => new Promise((resolve, reject) => {
  const srv = createServer();
  srv.unref();
  srv.on('error', reject);
  srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
});

/** tools/serve.mjs on a free port → { proc, url } (kill proc when done) */
export async function startServer() {
  const port = await freePort();
  const proc = spawn(process.execPath, ['tools/serve.mjs', String(port)], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve, reject) => {
    reject = ((r) => (e) => { proc.kill(); r(e); })(reject);
    const timer = setTimeout(() => reject(new Error('static server did not start within 10 s')), 10_000);
    proc.once('exit', (code) => { clearTimeout(timer); reject(new Error(`static server exited early (code ${code})`)); });
    proc.stdout.on('data', (d) => { if (String(d).includes('http://')) { clearTimeout(timer); resolve(); } });
  });
  return { proc, url: `http://127.0.0.1:${port}/` };
}
