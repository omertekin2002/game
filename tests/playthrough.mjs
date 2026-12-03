#!/usr/bin/env node
// Headless-browser playthrough: serve the repo, boot the game in Chromium (software WebGL via SwiftShader) with a clean
// localStorage and play it from New Game to the ending, then Continue it after a reload:
//  1. New Game from the title, through Elder Shellby's intro (4 boxes, S-008); no bough blossomed, nothing healed, music
//     layer 0;
//  2. each guardian (woods, shores, peaks): walk into its arena so the fight starts, beat it (G.debug.killBoss); it sits
//     down and its handover cutscene plays (S-005, S-006): Use through its three lines and the item-get (no Starseed
//     drops), handover:<id> is set, it stays sitting on the island, calm:<id> is the order it was calmed in, and a Talk
//     (Use on it) says its first `before` line; after Captain Pinch, Clover's errand: talking to her starts it, Use picks
//     up the five rainbow shells (each saved), talking again gives the reward once and finishes it;
//  3. the pedestal, one visit per seed (M02, S-015): after the woods and shores guardians, Use (the interact press)
//     places that seed, and its bough blossoms (S-009), its region heals (S-011) and the music layer equals the seeds
//     placed (S-010), the others staying in leaf and unhealed; a Talk with Shellby then tells inst:1, then inst:2, and
//     after Frostbun inst:3, before the third seed (S-008); placing the third runs the ending, which shows its card with the three
//     Catchers watching at their plaza marks (S-006), and closing the card takes them away and returns to free roam where Pip can walk; then Mayor Ribbit's parade: talking to him (Use) starts it and
//     shows four unlit lanterns; for each lantern Pip is put about 9 m out and walks to it, and it lights only once
//     Ribbit, following on his own (walking or a catch-up hop, never moved by the test), is close behind; mid-parade
//     Save & Quit → Continue keeps the lit lanterns and sends Ribbit home, and a talk picks the parade up again; with Pip
//     out of the village Ribbit waits at its edge; with all four lit he goes home and a talk finishes it once (+50
//     gems); then Miso's guardian plushies through her real shop (Use on Miso, arrow keys that wrap over the rows on
//     show, E and a mouse click to buy): the heart and sword first if needed, then all three plushies (a sold-out and a
//     not-enough-gems buy refused), each on her counter at once and saved; the pause menu's tracker reads 3/3 guardians,
//     3/3 Starseeds, 2/2 errands and 3/3 plushies; then a guardian rematch (Grumble Shroom napping in his arena again):
//     walking in starts nothing, the "Wake · Grumble Shroom" prompt and Use start a sealed rematch with a "· Rematch" name
//     card and 60 HP; a win gives +40 gems once, drops no Starseed and saves S.rematches; getting dizzy in a second one
//     resets it (napping again, Pip by the Great Tree); a third win gives nothing more; the tracker reads 1/3 rematches;
//     the landmark keepsakes: the acorn before the bloom (after Clover's errand), the other three after the rematch:
//     G.debug.standAt('secret', i), Use shows its lines, +25 gems once, saved; a second Use gives nothing; the twinkle
//     shows only within 6 m, calmer with Motion comfort; the tracker reads 4/4 secrets; no Talk fell back to a lines(S)
//     branch (G.debug.dialogue.fallbacks() === 0, S-033b);
//  At each checkpoint (after the intro, after each handover, after each of the first two placements, after the ending and
//  after the Continue) the objective line and the compass label read today's texts word for word ("Find the Starseeds ·
//  <guardian>", "Bring the Starseed home" / Altar, "<n> to go · <guardian>", "The isle is blooming ✿"): S-036 asks the
//  quests first, and Act I keeps these rules.
//  4. Save & Quit, reload the page, Continue: the bloomed tree, the placed seeds, the finished errands, the plushies
//     on Miso's counter, the rematch flag and the found keepsakes come back, with the three guardians napping again.
// PLAYTHROUGH_SHOTS=1 also saves screenshots of the Wake prompt and the rematch name card to test-results/.
// The simulation is stepped through the real frame loop (game.runFrame with the manual clock) rather than waited for in
// real time, because software WebGL runs at about 1–11 fps. Fails on any page error, console error or failed request.
// Usage: node tests/playthrough.mjs   (or `bun run test:playthrough`). On failure a screenshot lands in test-results/.
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { LAUNCH, SAVE_KEY, startServer } from './lib/browser.mjs';

const BOOT_TIMEOUT = Number(process.env.SMOKE_BOOT_TIMEOUT || 120_000);
// starting a session compiles every shader on its first frame (around 10 s in software WebGL on a two-core runner)
const STEP_TIMEOUT = 60_000;
// nolock=1: look by mouse drag instead of pointer lock (headless Chromium floods a locked page with mouse moves; see
// tests/smoke.mjs)
const QUERY = '?debug=1&nolock=1';
const SHOT = new URL('../test-results/playthrough-failure.png', import.meta.url);
const GUARDIANS = ['woods', 'shores', 'peaks'];
// the bloom watchers' marks (js/cutscenes.js WATCH.marks, story.md #I.5); each stands within 4 m of its mark
const MARKS = { woods: [-9, -2], peaks: [11, 4], shores: [-8, 18] };
const STEP = 1 / 60;                    // one frame = one fixed step (STEP in js/clock.js)
const FPS = 60;
// frames per page.evaluate (one second of game time). Only the last frame of a chunk is drawn: the others run every
// update with draw = false (game.runFrame, as G.debug.advance and the in-page tests use it). A software-WebGL draw costs
// most of a second, and G.debug.advance(1) always draws its one frame.
const CHUNK = 60;

const T0 = Date.now();
const VERBOSE = !!process.env.PLAYTHROUGH_VERBOSE;   // log every wait with its frames and wall time
const step = (msg) => console.log(`[playthrough] ${((Date.now() - T0) / 1000).toFixed(0).padStart(4)} s  ${msg}`);
const fail = (msg) => { throw new Error(msg); };

async function main() {
  const problems = [];
  const server = await startServer();
  let browser, page;
  try {
    browser = await chromium.launch(LAUNCH);
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.stack || e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') problems.push(`console.error: ${m.text()}`); });
    page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()} (${r.failure()?.errorText})`));
    page.on('response', (r) => { if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`); });

    // Errors are recorded asynchronously; check them alongside each wait so a broken step fails fast.
    const waitFor = async (what, fn, timeout = STEP_TIMEOUT, arg) => {
      const s = Date.now();
      while (Date.now() - s < timeout) {
        if (problems.length) fail(`errors while waiting for ${what}`);
        if (await page.evaluate(fn, arg).catch(() => false)) return Date.now() - s;
        await new Promise((r) => setTimeout(r, 200));
      }
      fail(`timed out after ${timeout} ms waiting for ${what}`);
    };
    // Run frames through the real loop (manual clock) until cond holds; cond is the body of a function of (G, game, S),
    // checked after each frame. `each` (optional, same form) runs before every chunk, e.g. to steer. → frames run
    const framesUntil = async (what, cond, maxSec, each = null) => {
      const max = Math.ceil(maxSec * FPS), w0 = Date.now();
      let n = 0, evals = 0;
      while (n < max) {
        if (problems.length) fail(`errors while waiting for ${what}`);
        const r = await page.evaluate(([cond, each, chunk, STEP]) => {
          const G = window.G, game = G.game;
          const ok = new Function('G', 'game', 'S', `return !!(${cond});`);
          if (each) new Function('G', 'game', 'S', each)(G, game, game.S);
          for (let i = 0; i < chunk; i++) {
            const draw = i === chunk - 1;
            game.runFrame(STEP, true, draw);
            if (draw) window.__gpuSync();
            if (ok(G, game, game.S)) return { done: true, n: i + 1 };
          }
          return { done: false, n: chunk };
        }, [cond, each, Math.min(CHUNK, max - n), STEP]);
        n += r.n; evals++;
        if (r.done) { if (VERBOSE) step(`  ${what}: ${n} frames, ${evals} chunks, ${Date.now() - w0} ms`); return n; }
      }
      fail(`${what}: not within ${maxSec} s of game time (${n} frames)`);
    };
    const frames = (n) => page.evaluate(([k, STEP]) => { for (let i = 0; i < k; i++) window.G.game.runFrame(STEP, true, i === k - 1); window.__gpuSync(); }, [n, STEP]);
    // Wait for the GPU to finish what was drawn (a one-pixel read back): software WebGL draws slower than the test runs
    // frames, and a queue of draws left behind is paid when the page is torn down (a reload waited minutes for it on CI)
    const installGpuSync = () => page.evaluate(() => {
      const px = new Uint8Array(4);
      window.__gpuSync = () => { const gl = window.G.game.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    });
    // a Use press (the interact action, as E / Enter / pad Y give it), then k frames with no draw
    const pressUse = (k) => page.evaluate(([k, STEP]) => { window.G.debug.press('interact', 0); for (let i = 0; i < k; i++) window.G.game.runFrame(STEP, true, false); }, [k, STEP]);
    // read a dialogue through with Use presses (the first press shows the whole line, the next one moves on) → the
    // number of boxes shown (distinct box indexes seen before the dialogue closed)
    const readDialogue = async (what) => {
      const w0 = Date.now(), seen = new Set();
      for (let i = 0; i < 80; i++) {
        const at = await page.evaluate(() => (window.G.ui.dlg ? window.G.ui.dlg.i : null));
        if (at === null) { if (VERBOSE) step(`  ${what}: ${i} presses, ${Date.now() - w0} ms`); return seen.size; }
        seen.add(at);
        await pressUse(6);
        if (problems.length) fail(`errors during ${what}`);
      }
      fail(`${what} did not end after 80 presses`);
    };
    const state = () => page.evaluate(() => {
      const G = window.G, g = G.game, S = g.S;
      return { state: g.state, playing: g.playing, pState: g.player.state, cutscene: g.cutscene ? g.cutscene.type : null, menu: G.ui.menu, dlg: !!G.ui.dlg, fight: g.fight ? g.fight.phase : null, seeds: { ...S.seeds }, bosses: { ...S.bosses }, ending: S.ending };
    });
    const boot = async (what) => {
      const ms = await waitFor(`boot (${what})`, () => {
        const G = window.G, loading = document.getElementById('loading');
        return !!(G && G.world && G.game && G.game.state === 'title' && (!loading || loading.classList.contains('gone')));
      }, BOOT_TIMEOUT);
      step(`booted to the title in ${ms} ms (${what})`);
      await page.locator('#game').focus();
    };
    const continueVisible = () => page.evaluate(() => {
      const b = document.querySelector('[data-a="continue"]');
      return !!b && b.style.display !== 'none';
    });

    // talk to Clover: stand in front of her, wait until she is the Use target, Use, read her lines through
    const talkToClover = async (what) => {
      if (!(await page.evaluate(() => window.G.debug.standAt('clover')))) fail(`G.debug.standAt('clover') found no spot (${what})`);
      await framesUntil(`Clover to be the Use target (${what})`, "game.target && game.target.o && game.target.o.id === 'clover'", 2);
      await pressUse(1);
      await framesUntil(`Clover's dialogue (${what})`, 'G.ui.dlg', 2);
      await readDialogue(`Clover's lines (${what})`);
      await frames(2);
    };
    const errandState = () => page.evaluate((k) => {
      const g = window.G.game, saved = JSON.parse(localStorage.getItem(k) || 'null');
      return {
        errand: g.S.errands.clover || 0, shells: Object.keys(g.S.shells).sort(), coins: g.S.coins, world: g.world.shells.length,
        shown: [...g.scenery.shells.values()].filter((q) => q.shown).map((q) => q.data.id),
        saved: saved && { errand: (saved.errands || {}).clover || 0, shells: Object.keys(saved.shells || {}).sort(), coins: saved.coins, v: saved.v },
      };
    }, SAVE_KEY);
    // Clover's errand, right after Captain Pinch: start it, pick up the five shells, finish it once
    const cloverErrand = async () => {
      let e = await errandState();
      if (e.errand !== 0 || e.shown.length) fail(`the errand started before Clover asked: ${JSON.stringify(e)}`);
      if (e.world !== 5) fail(`the island has ${e.world} rainbow shells, expected 5`);
      await talkToClover('start');
      e = await errandState();
      if (e.errand !== 1 || e.shown.length !== 5 || !e.saved || e.saved.errand !== 1) fail(`talking to Clover did not start the errand: ${JSON.stringify(e)}`);
      for (let i = 0; i < 5; i++) {
        if (!(await page.evaluate((i) => window.G.debug.standAt('shell', i), i))) fail(`G.debug.standAt('shell', ${i}) found no spot`);
        await framesUntil(`rainbow shell ${i + 1} to be the Use target`, `game.target && game.target.kind === 'shell' && game.target.o.id === 'shell${i + 1}'`, 2);
        await pressUse(2);
        e = await errandState();
        if (e.shells.length !== i + 1 || e.shown.includes('shell' + (i + 1)) || !e.saved || e.saved.shells.length !== i + 1) fail(`Use did not pick up and save rainbow shell ${i + 1}: ${JSON.stringify(e)}`);
      }
      await talkToClover('progress');   // a talk with every shell found finishes it
      const c0 = e.coins;
      e = await errandState();
      if (e.errand !== 2 || e.coins !== c0 + 50 || e.saved.errand !== 2 || e.saved.coins !== e.coins) fail(`returning the shells did not finish the errand once with its reward: ${JSON.stringify({ c0, ...e })}`);
      await talkToClover('after');
      const e2 = await errandState();
      if (e2.errand !== 2 || e2.coins !== e.coins) fail(`a second talk changed the errand or the gems: ${JSON.stringify(e2)}`);
      step(`Clover's errand: started, 5 rainbow shells picked up and saved, finished once (+50 gems, ${e.coins} total)`);
    };

    // talk to a villager by id through real Use input: stand in front of him, wait until he is the target, Use, read
    // his lines through
    const talkToNpc = async (id, what) => {
      if (!(await page.evaluate((id) => window.G.debug.standAt(id), id))) fail(`G.debug.standAt('${id}') found no spot (${what})`);
      await framesUntil(`${id} to be the Use target (${what})`, `game.target && game.target.o && game.target.o.id === '${id}'`, 2);
      await pressUse(1);
      await framesUntil(`${id}'s dialogue (${what})`, 'G.ui.dlg', 2);
      await readDialogue(`${id}'s lines (${what})`);
      await frames(2);
    };
    const paradeState = () => page.evaluate((k) => {
      const g = window.G.game, S = g.S, saved = JSON.parse(localStorage.getItem(k) || 'null');
      const r = g.npcs.find((n) => n.id === 'ribbit'), p = g.player.pos, L = [...g.scenery.lanterns.values()];
      const lit = (o) => Object.keys((o && o.shells) || {}).filter((q) => q.startsWith('lantern')).sort();
      return {
        errand: S.errands.ribbit || 0, lit: lit(S), coins: S.coins, world: g.world.lanterns.length,
        shown: L.filter((q) => q.shown).map((q) => q.data.id), litShown: L.filter((q) => q.shown && q.lit).map((q) => q.data.id),
        follow: r.follow, homing: r.homing, catchUps: r.catchUps, rib: [r.pos.x, r.pos.z], pip: [p.x, p.z],
        gap: Math.hypot(r.pos.x - p.x, r.pos.z - p.z), home: Math.hypot(r.pos.x - r.home.x, r.pos.z - r.home.z), ribR: Math.hypot(r.pos.x, r.pos.z),
        saved: saved && { errand: (saved.errands || {}).ribbit || 0, lit: lit(saved), coins: saved.coins },
      };
    }, SAVE_KEY);
    // a spot about 9 m from lantern i with a clear, walkable straight line to it that passes no other lantern (inside
    // the village circle) → { x, z, yaw } facing the lantern
    const lanternApproach = (i) => page.evaluate(async (i) => {
      const { penetration } = await import('/js/phys.js'), { world: TW } = await import('/js/tune.js');
      const W = window.G.world, it = W.lanterns[i];
      const clear = (x, z) => W.walkable(x, z) && penetration(W, x, z, 0.5) <= 0 && Math.hypot(x, z) < TW.paradeR - 2
        && W.lanterns.every((q) => q === it || Math.hypot(q.x - x, q.z - z) > 3.5);
      for (const d of [9, 8, 10, 7]) for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2, x0 = it.x + Math.sin(a) * d, z0 = it.z + Math.cos(a) * d;
        let ok = true;
        for (let t = 0; t <= d - 0.8 && ok; t += 0.4) ok = clear(x0 + ((it.x - x0) * t) / d, z0 + ((it.z - z0) * t) / d);
        if (ok) return { x: x0, z: z0, yaw: Math.atan2(it.x - x0, it.z - z0) };
      }
      return null;
    }, i);
    // walk Pip to lantern i from its approach spot (steering at it every chunk); it must light only with Ribbit close
    // behind, having moved there himself (walking with Pip or a catch-up hop) → { before, after, frames }
    const walkToLantern = async (i) => {
      const ap = await lanternApproach(i);
      if (!ap) fail(`no clear approach to parade lantern ${i + 1}`);
      await page.evaluate(([x, z, yaw]) => window.G.debug.teleport(x, z, yaw, 0), [ap.x, ap.z, ap.yaw]);
      const before = await paradeState();
      if (before.lit.includes('lantern' + (i + 1))) fail(`parade lantern ${i + 1} lit before Pip got there: ${JSON.stringify(before)}`);
      await page.evaluate(() => window.G.debug.move(0, 1));
      const n = await framesUntil(`parade lantern ${i + 1} to light`, `S.shells['lantern${i + 1}'] === true`, 25,
        `{ const q = G.world.lanterns[${i}], p = game.player.pos; G.debug.look(Math.atan2(q.x - p.x, q.z - p.z), 0); G.debug.move(0, Math.hypot(q.x - p.x, q.z - p.z) > 0.8 ? 1 : 0); }`);
      await page.evaluate(() => window.G.debug.move(0, 0));
      const after = await paradeState();
      const it = await page.evaluate((i) => { const q = window.G.world.lanterns[i]; return [q.x, q.z]; }, i);
      const pipToLantern = Math.hypot(after.pip[0] - it[0], after.pip[1] - it[1]);
      const ribMoved = Math.hypot(after.rib[0] - before.rib[0], after.rib[1] - before.rib[1]);
      if (pipToLantern > 2.6) fail(`parade lantern ${i + 1} lit with Pip ${pipToLantern.toFixed(2)} m away`);
      if (after.gap > 6.05) fail(`parade lantern ${i + 1} lit with Ribbit ${after.gap.toFixed(2)} m behind`);
      if (!(ribMoved > 3) && after.catchUps === before.catchUps) fail(`Ribbit did not follow to lantern ${i + 1} (moved ${ribMoved.toFixed(2)} m, no catch-up hop)`);
      if (!after.litShown.includes('lantern' + (i + 1)) || !after.saved || !after.saved.lit.includes('lantern' + (i + 1))) fail(`parade lantern ${i + 1} not shown lit and saved at once: ${JSON.stringify(after)}`);
      return { before, after, frames: n, ribMoved };
    };
    // Mayor Ribbit's parade, after the bloom
    const ribbitParade = async () => {
      let e = await paradeState();
      if (e.errand !== 0 || e.shown.length || e.follow) fail(`the parade started before Ribbit asked: ${JSON.stringify(e)}`);
      if (e.world !== 4) fail(`the village has ${e.world} parade lanterns, expected 4`);
      await talkToNpc('ribbit', 'start');
      e = await paradeState();
      if (e.errand !== 1 || e.shown.length !== 4 || e.litShown.length || !e.follow || !e.saved || e.saved.errand !== 1) fail(`talking to Ribbit did not start the parade: ${JSON.stringify(e)}`);
      step('Ribbit\'s parade: started by a talk, four unlit lanterns shown, Ribbit following');
      for (let i = 0; i < 4; i++) {
        if (i === 2) {
          // mid-parade Save & Quit → Continue: the two lit lanterns stay lit, Ribbit is home and not following
          await page.evaluate(() => { window.G.ui.openPause(); window.G.ui.onPauseChoice(5); });
          await framesUntil('the title after Save & Quit (mid-parade)', "game.state === 'title'", 5);
          if (!(await continueVisible())) fail('Continue is hidden after Save & Quit mid-parade');
          await page.locator('[data-a="continue"]').click();
          await waitFor("G.game.state === 'play' after Continue (mid-parade)", () => window.G.game.state === 'play');
          await framesUntil('the session fade-in after Continue (mid-parade)', '!game.trans', 5);
          await frames(30);
          e = await paradeState();
          if (e.errand !== 1 || e.lit.join() !== 'lantern1,lantern2' || e.litShown.join() !== 'lantern1,lantern2' || e.shown.length !== 4 || e.follow || e.home > 0.7) fail(`Continue mid-parade did not keep the lit lanterns and send Ribbit home: ${JSON.stringify(e)}`);
          // without Ribbit (home, not following) Pip standing right at a lantern does not light it
          await page.evaluate(() => { const q = window.G.world.lanterns[2]; window.G.debug.teleport(q.x + 1, q.z); });
          await frames(90);
          e = await paradeState();
          if (e.lit.includes('lantern3') || e.follow) fail(`a lantern lit without Ribbit following: ${JSON.stringify(e)}`);
          await talkToNpc('ribbit', 'resume');
          e = await paradeState();
          if (e.errand !== 1 || !e.follow || e.lit.length !== 2) fail(`a talk did not pick the parade up again after Continue: ${JSON.stringify(e)}`);
          // Pip leaves the village: Ribbit waits at its edge
          await page.evaluate(() => { const W = window.G.world, p = W.pathAtDist('meadow', 75); window.G.debug.teleport(p.x, p.z); });
          await frames(240);
          e = await paradeState();
          const edge = await page.evaluate(async () => (await import('/js/tune.js')).world.paradeR);
          if (!e.follow || e.ribR > edge + 0.5 || e.gap < 10 || e.lit.length !== 2) fail(`with Pip out of the village Ribbit did not wait at its edge: ${JSON.stringify(e)}`);
          step(`mid-parade Save & Quit → Continue kept 2 lit lanterns, Ribbit went home and followed again after a talk; with Pip out of the village he waited at its edge (${e.ribR.toFixed(1)} m from the plaza, ${e.gap.toFixed(1)} m from Pip)`);
        }
        const w = await walkToLantern(i);
        if (i === 0) {
          // Pip stops: Ribbit stops too, close behind, standing (no walking or hopping on the spot)
          await frames(90);
          const still = await page.evaluate((n) => {
            const g = window.G.game, r = g.npcs.find((q) => q.id === 'ribbit'), p0 = r.pos.clone();
            let hop = 0, walk = 0;
            for (let k = 0; k < n; k++) { g.runFrame(1 / 60, true, false); hop = Math.max(hop, r.hop); if (r.state === 'walk') walk++; }
            return { moved: r.pos.distanceTo(p0), hop, walk, gap: Math.hypot(r.pos.x - g.player.pos.x, r.pos.z - g.player.pos.z), follow: r.follow };
          }, 60);
          if (!still.follow || still.moved > 0.05 || still.hop > 0.01 || still.walk || still.gap > 6) fail(`Ribbit did not stop when Pip stopped: ${JSON.stringify(still)}`);
          // a talk while he follows keeps the parade going
          await talkToNpc('ribbit', 'mid-parade');
          const t = await paradeState();
          if (t.errand !== 1 || !t.follow || t.lit.join() !== 'lantern1') fail(`a talk mid-parade changed it: ${JSON.stringify(t)}`);
          step(`Pip stopped and Ribbit stood ${still.gap.toFixed(1)} m behind him; a talk mid-parade kept him following`);
        }
        step(`parade lantern ${i + 1} (${await page.evaluate((i) => window.G.world.lanterns[i].at, i)}) lit after ${w.frames} frames: Ribbit ${w.after.gap.toFixed(1)} m behind, moved ${w.ribMoved.toFixed(1)} m${w.after.catchUps > w.before.catchUps ? ' (a catch-up hop)' : ''}`);
      }
      e = await paradeState();
      if (e.follow || e.lit.length !== 4 || e.litShown.length !== 4) fail(`all four lit but the parade did not end: ${JSON.stringify(e)}`);
      await framesUntil('Ribbit to hop home after the parade', "!game.npcs.find((n) => n.id === 'ribbit').homing", 30);
      const c0 = e.coins;
      await talkToNpc('ribbit', 'finish');
      e = await paradeState();
      if (e.errand !== 2 || e.coins !== c0 + 50 || e.saved.errand !== 2 || e.saved.coins !== e.coins || e.follow) fail(`the parade did not finish once with its reward: ${JSON.stringify({ c0, ...e })}`);
      await talkToNpc('ribbit', 'after');
      const e2 = await paradeState();
      if (e2.errand !== 2 || e2.coins !== e.coins || e2.follow || e2.litShown.length !== 4) fail(`a second talk changed the parade or the gems: ${JSON.stringify(e2)}`);
      step(`Ribbit's parade: 4 lanterns lit and saved, finished once (+50 gems, ${e.coins} total), lanterns stay lit`);
    };

    // Miso's guardian plushies, after the bloom, through the real shop UI: Use on Miso opens it after her lines, arrow keys
    // choose (wrapping over the rows on show), E buys, a mouse click buys too; Esc leaves (and saves)
    const shopState = () => page.evaluate((k) => {
      const G = window.G, g = G.game, S = g.S, saved = JSON.parse(localStorage.getItem(k) || 'null');
      const rows = [...document.querySelectorAll('#shop .shop-item')];
      return {
        open: !!G.ui.shop, sel: G.ui.shop ? G.ui.shop.sel : null, msg: G.ui.shop ? G.ui.shop.msg : null, coins: S.coins,
        rows: rows.map((r) => ({ name: r.querySelector('.nm').textContent, price: r.querySelector('.pr').textContent.trim(), sel: r.classList.contains('sel') })),
        heart: S.shopHeart, sword: S.swordLevel, plushies: Object.keys(S.plushies || {}).filter((q) => S.plushies[q] === true).sort(),
        shown: [...g.scenery.plushies.entries()].filter(([, o]) => o.visible).map(([q]) => q).sort(),
        saved: saved && { v: saved.v, plushies: Object.keys(saved.plushies || {}).sort(), coins: saved.coins },
      };
    }, SAVE_KEY);
    // a real key press, then a few frames (no draw) so the game reads it
    const shopKey = async (code) => {
      await page.keyboard.press(code);
      await page.evaluate((STEP) => { for (let i = 0; i < 3; i++) window.G.game.runFrame(STEP, true, false); }, STEP);
      if (problems.length) fail(`errors after pressing ${code} in the shop`);
      return shopState();
    };
    const shopSel = async (want) => {
      for (let guard = 0; ; guard++) {
        const st = await shopState();
        if (st.sel === want) return st;
        if (guard > 12) fail(`could not reach shop row ${want} with the arrow keys: ${JSON.stringify(st)}`);
        await shopKey('ArrowDown');
      }
    };
    const PLUSH = ['Grumble Shroom plushie', 'Captain Pinch plushie', 'Frostbun plushie'];
    const misoPlushies = async () => {
      await talkToNpc('miso', 'open the shop');
      let e = await shopState();
      if (!e.open) fail(`Miso's shop did not open after her lines: ${JSON.stringify(e)}`);
      const bought = e.heart && e.sword === 2;
      if (!bought && e.rows.map((r) => r.name).join() !== 'Potion,Heart Container,Shiny Sword') fail(`before the heart and sword are sold the shop shows ${JSON.stringify(e.rows)}`);
      if (e.plushies.length || e.shown.length) fail(`plushies before any were bought: ${JSON.stringify(e)}`);
      // gems for everything left, minus one: the last plushie is refused first
      const need = (e.heart ? 0 : 120) + (e.sword === 2 ? 0 : 150) + 240;
      await page.evaluate((n) => window.G.debug.gems(n), need - 1 - e.coins);
      if (!e.heart) { await shopSel(1); e = await shopKey('KeyE'); if (!e.heart || e.rows[1].price !== 'SOLD OUT') fail(`E did not buy the Heart Container: ${JSON.stringify(e)}`); }
      if (e.sword !== 2) { await shopSel(2); e = await shopKey('KeyE'); if (e.sword !== 2 || e.rows[2].price !== 'SOLD OUT') fail(`E did not buy the Shiny Sword: ${JSON.stringify(e)}`); }
      e = await shopState();
      if (e.rows.length !== 6 || e.rows.slice(3).map((r) => r.name).join() !== PLUSH.join() || e.rows.slice(3).some((r) => r.price !== '80')) fail(`with the shop bought out and three guardians beaten, the plushie rows are wrong: ${JSON.stringify(e.rows)}`);
      if (e.coins !== 239) fail(`gems before the plushies: ${e.coins}, expected 239`);
      // ↑ wraps from the first row to the last plushie, ↓ from it back to the first
      await shopSel(0);
      e = await shopKey('ArrowUp');
      if (e.sel !== 5 || !e.rows[5].sel) fail(`↑ on the first row did not wrap to the last plushie: ${JSON.stringify(e)}`);
      e = await shopKey('ArrowDown');
      if (e.sel !== 0) fail(`↓ on the last row did not wrap to the first: ${JSON.stringify(e)}`);
      // E buys the Grumble Shroom plushie once; a second E is refused with the sold-out line
      await shopSel(3);
      e = await shopKey('KeyE');
      if (e.coins !== 159 || e.plushies.join() !== 'woods' || e.rows[3].price !== 'SOLD OUT' || e.shown.join() !== 'woods') fail(`E did not buy the Grumble Shroom plushie (on the counter at once): ${JSON.stringify(e)}`);
      e = await shopKey('KeyE');
      if (e.coins !== 159 || !/^Sold out!/.test(e.msg)) fail(`a second buy of the same plushie was not refused: ${JSON.stringify(e)}`);
      await shopSel(4);
      e = await shopKey('KeyE');
      if (e.coins !== 79 || e.plushies.join() !== 'shores,woods' || e.shown.join() !== 'shores,woods') fail(`E did not buy the Captain Pinch plushie: ${JSON.stringify(e)}`);
      // a mouse click (a tap's path) on the Frostbun row: 79 gems are not enough, then with 80 it is bought
      const clickRow = async (i) => { await page.click(`#shop .shop-item[data-i="${i}"]`); await page.evaluate((STEP) => { for (let k = 0; k < 3; k++) window.G.game.runFrame(STEP, true, false); }, STEP); return shopState(); };
      e = await clickRow(5);
      if (e.coins !== 79 || e.plushies.length !== 2 || !/^Not enough gems/.test(e.msg)) fail(`a click with too few gems was not refused: ${JSON.stringify(e)}`);
      await page.evaluate(() => window.G.debug.gems(1));
      e = await clickRow(5);
      if (e.coins !== 0 || e.plushies.join() !== 'peaks,shores,woods' || e.shown.join() !== 'peaks,shores,woods' || e.rows.slice(3).some((r) => r.price !== 'SOLD OUT')) fail(`a click did not buy the Frostbun plushie: ${JSON.stringify(e)}`);
      e = await shopKey('Escape');
      if (e.open || !e.saved || e.saved.v !== 8 || e.saved.plushies.join() !== 'peaks,shores,woods' || e.saved.coins !== 0) fail(`leaving the shop did not save the plushies: ${JSON.stringify(e)}`);
      await frames(2);
      // Miso is still the Use target with three plushies on her counter, and she talks about them
      await talkToNpc('miso', 'after the plushies');
      e = await shopState();
      const said = await page.evaluate(() => window.G.game.npcs.find((n) => n.id === 'miso').def.lines(window.G.game.S).join(' '));
      if (!e.open || !said.includes('All three guardian plushies')) fail(`Miso after all three plushies: ${JSON.stringify({ e, said })}`);
      await shopKey('Escape');
      step(`Miso's plushies: shop bought out, 6 rows (↑↓ wrap), 3 plushies bought (2 with E, 1 by click; sold-out and not-enough-gems refused), on her counter at once and saved`);
    };

    // Guardian rematches, after the bloom: each guardian naps in its arena again. Walking in starts nothing; aiming at it
    // shows "Wake · <name>" and Use (the real interact press) starts a sealed rematch with its intro and a "· Rematch" name
    // card. Here Grumble Shroom: a win (killBoss) gives +40 gems once, drops no Starseed and sets S.rematches; getting
    // dizzy in a second rematch resets it (napping again, Pip by the Great Tree); a third win gives nothing more
    const RID = 'woods', RNAME = 'Grumble Shroom';
    const rematchState = () => page.evaluate(([k, id]) => {
      const G = window.G, g = G.game, S = g.S, b = g.bosses[id], a = g.world.arenas[id], p = g.player.pos, saved = JSON.parse(localStorage.getItem(k) || 'null');
      return {
        napping: Object.keys(g.bosses).filter((q) => g.bosses[q].rematch && g.bosses[q].state === 'sleep').sort(),
        boss: b ? { rematch: b.rematch, state: b.state, hp: b.hp, maxHp: b.maxHp } : null,
        fight: g.fight ? { id: g.fight.id, phase: g.fight.phase, rematch: g.fight.boss.rematch, hp: g.fight.boss.hp, maxHp: g.fight.boss.maxHp } : null,
        coins: S.coins, seeds: { ...S.seeds }, bosses: { ...S.bosses }, rematches: { ...(S.rematches || {}) },
        seedPickups: g.pickups.filter((q) => q.kind === 'seed').length, pState: g.player.state, hp: S.hp, maxHp: S.maxHp,
        toArena: Math.hypot(p.x - a.x, p.z - a.z), toSpawn: Math.hypot(p.x - g.world.spawn.x, p.z - g.world.spawn.z),
        vines: g.vines[id].target, card: document.querySelector('#bosscard .bt')?.textContent || null,
        target: g.target ? { kind: g.target.kind, label: g.target.label } : null,
        prompt: G.ui.promptEl.classList.contains('hidden') ? null : { verb: G.ui.promptEl.querySelector('.pv').textContent, name: G.ui.promptEl.querySelector('.pn').textContent, key: G.ui.promptEl.querySelector('.pk').textContent.trim() },
        saved: saved && { v: saved.v, rematches: saved.rematches, coins: saved.coins },
      };
    }, [SAVE_KEY, RID]);
    const shoot = async (name) => {
      if (!process.env.PLAYTHROUGH_SHOTS) return;
      await mkdir(new URL('../test-results/', import.meta.url), { recursive: true });
      await page.screenshot({ path: fileURLToPath(new URL(`../test-results/${name}.png`, import.meta.url)) });
      step(`  screenshot test-results/${name}.png`);
    };
    // walk in through the arena's entrance up to the napping guardian (no fight may start), aim at it, Use: the rematch
    const wakeGuardian = async (what) => {
      await page.evaluate((id) => { const G = window.G, a = G.world.arenas[id]; G.debug.teleport(a.outside.x, a.outside.z, Math.atan2(a.x - a.outside.x, a.z - a.outside.z), 0); }, RID);
      await frames(2);
      let e = await rematchState();
      if (!e.boss || !e.boss.rematch || e.boss.state !== 'sleep') fail(`${RNAME} is not napping for a rematch (${what}): ${JSON.stringify(e)}`);
      if (e.boss.maxHp !== 60 || e.boss.hp !== 60) fail(`the napping ${RNAME} does not have the rematch HP (${what}): ${JSON.stringify(e.boss)}`);
      await page.evaluate(() => window.G.debug.move(0, 1));
      await framesUntil(`Pip to walk up to the napping ${RNAME} (${what})`, `game.fight || Math.hypot(game.player.pos.x - G.world.arenas['${RID}'].x, game.player.pos.z - G.world.arenas['${RID}'].z) < 2.3`, 15,
        `{ const a = G.world.arenas['${RID}']; const p = game.player.pos; G.debug.look(Math.atan2(a.x - p.x, a.z - p.z), 0); }`);
      await frames(30);   // keep walking into its body for half a second
      await page.evaluate(() => window.G.debug.move(0, 0));
      e = await rematchState();
      if (e.fight || e.vines || e.boss.state !== 'sleep') fail(`walking into the arena started the rematch (${what}): ${JSON.stringify(e)}`);
      await page.evaluate((id) => { const G = window.G, b = G.game.bosses[id]; G.debug.aimAt(b.pos.x, b.arena.h + b.height * 0.4, b.pos.z); }, RID);
      await framesUntil(`the napping ${RNAME} to be the Use target (${what})`, `game.target && game.target.kind === 'guardian' && game.target.o === game.bosses['${RID}']`, 2);
      await frames(1);
      e = await rematchState();
      if (!e.target || e.target.label !== `Wake · ${RNAME}`) fail(`the Use target on the napping guardian is not "Wake · ${RNAME}" (${what}): ${JSON.stringify(e.target)}`);
      if (!e.prompt || e.prompt.verb !== 'Wake' || e.prompt.name !== RNAME || !e.prompt.key) fail(`the prompt does not read "[key] Wake · ${RNAME}" (${what}): ${JSON.stringify(e.prompt)}`);
      if (what === 'first') await shoot('rematch-wake-prompt');
      await pressUse(1);
      e = await rematchState();
      if (!e.fight || e.fight.phase !== 'intro' || !e.fight.rematch || e.fight.maxHp !== 60 || e.vines !== 1) fail(`Use did not start a sealed rematch with its intro (${what}): ${JSON.stringify(e)}`);
      await framesUntil(`the "${RNAME} · Rematch" name card (${what})`, `(document.querySelector('#bosscard .bt') || {}).textContent === '${RNAME} · Rematch' && document.querySelector('#bosscard').classList.contains('show')`, 3);
      if (what === 'first' && process.env.PLAYTHROUGH_SHOTS) { await frames(40); await page.waitForTimeout(800); await frames(1); await shoot('rematch-name-card'); }   // the card's fade-in is a wall-clock CSS transition
      await framesUntil(`the rematch intro to hand over to the fight (${what})`, "game.fight && game.fight.phase === 'fight'", 10);
      return e;
    };
    // win a rematch with G.debug.killBoss → the state once the fight wound down and Pip walked clear of the arena middle
    const winRematch = async (what) => {
      if (!(await page.evaluate(() => window.G.debug.killBoss()))) fail(`G.debug.killBoss() found no rematch to win (${what})`);
      await framesUntil(`the rematch to wind down (${what})`, '!game.fight', 10);
      const won = await rematchState();
      if (won.napping.includes(RID) && won.toArena < 4) fail(`${RNAME} napped again on top of Pip (${what}): ${JSON.stringify(won)}`);
      // back out of the arena's middle: the guardian naps again (a soft poof) once Pip is clear of it
      await page.evaluate(() => window.G.debug.move(0, -1));
      await framesUntil(`${RNAME} to nap again (${what})`, `game.bosses['${RID}'] && game.bosses['${RID}'].rematch && game.bosses['${RID}'].state === 'sleep'`, 5);
      await page.evaluate(() => window.G.debug.move(0, 0));
      return { won, after: await rematchState() };
    };
    const guardianRematch = async () => {
      let e = await rematchState();
      if (e.napping.join() !== 'peaks,shores,woods') fail(`after the bloom, the three guardians are not napping in their arenas: ${JSON.stringify(e.napping)}`);
      if (JSON.stringify(e.rematches) !== '{}') fail(`rematches won before any: ${JSON.stringify(e.rematches)}`);
      const c0 = e.coins, seeds0 = JSON.stringify(e.seeds), bosses0 = JSON.stringify(e.bosses);
      // 1: the first win → +40 gems once, no Starseed, S.rematches set and saved
      await wakeGuardian('first');
      let r = await winRematch('first');
      e = r.won;
      if (e.coins !== c0 + 40 || e.rematches[RID] !== true || JSON.stringify(e.seeds) !== seeds0 || JSON.stringify(e.bosses) !== bosses0 || e.seedPickups) fail(`the first rematch win is wrong (expected +40 gems, no Starseed, S.rematches.${RID}): ${JSON.stringify({ c0, ...e })}`);
      if (!e.saved || e.saved.v !== 8 || !e.saved.rematches || e.saved.rematches[RID] !== true || e.saved.coins !== e.coins) fail(`the rematch win was not saved: ${JSON.stringify(e.saved)}`);
      step(`rematch 1: walking into ${RNAME}'s arena started nothing; "Wake · ${RNAME}" + Use started a sealed rematch (60 HP, "· Rematch" card); won: +40 gems (${e.coins}), no Starseed, saved; napping again`);
      // 2: dizzy in a rematch → it resets: the guardian naps again, Pip wakes by the Great Tree, nothing gained
      await wakeGuardian('dizzy');
      await page.evaluate(() => { const g = window.G.game; g.fight.boss.hp = 30; g.playerDown(); });
      await framesUntil('Pip to wake up after getting dizzy in the rematch', "!game.fight && game.player.state === 'normal' && !game.trans", 10);
      await frames(2);
      e = await rematchState();
      if (e.fight || !e.boss || !e.boss.rematch || e.boss.state !== 'sleep' || e.boss.hp !== 60 || e.vines) fail(`getting dizzy did not reset the rematch: ${JSON.stringify(e)}`);
      if (!(e.toSpawn < 6) || e.hp !== e.maxHp || e.coins !== c0 + 40) fail(`after getting dizzy Pip is not back by the Great Tree with full hearts (and no gems gained): ${JSON.stringify(e)}`);
      step(`rematch 2: dizzy → reset: ${RNAME} napping again at full HP, Pip by the Great Tree (${e.toSpawn.toFixed(1)} m from the spawn)`);
      // 3: a repeat win gives nothing more
      await wakeGuardian('repeat');
      r = await winRematch('repeat');
      if (r.won.coins !== c0 + 40 || JSON.stringify(r.won.rematches) !== JSON.stringify({ [RID]: true }) || r.won.seedPickups || JSON.stringify(r.won.seeds) !== seeds0) fail(`a repeat rematch win changed the reward or the seeds: ${JSON.stringify(r.won)}`);
      if (r.after.napping.join() !== 'peaks,shores,woods') fail(`not every guardian is napping after the rematches: ${JSON.stringify(r.after.napping)}`);
      step(`rematch 3: a repeat win gave nothing more (${r.won.coins} gems); all three guardians napping`);
    };

    // the landmark keepsakes (W.secrets, data.js SECRETS): stand by each, aim at it until it is the Use target ("Look ·
    // Something glowing"), Use: its lines show like a sign, +25 gems the first time, saved at once, and it is gone (the
    // bottle stays, opened). A second Use and a direct repeat give nothing. The first call also checks the twinkle: only
    // within TUNE.combat.secretFx m, and calmer with Motion comfort
    const secretState = () => page.evaluate((k) => {
      const g = window.G.game, saved = JSON.parse(localStorage.getItem(k) || 'null');
      return {
        coins: g.S.coins, found: Object.keys(g.S.secrets || {}).sort(), world: g.world.secrets.map((q) => q.id),
        shown: [...g.scenery.secrets.values()].filter((q) => q.shown).map((q) => q.data.id),
        lids: [...g.scenery.secrets.values()].filter((q) => q.lid && q.lid.visible).map((q) => q.data.id),
        saved: saved && { v: saved.v, found: Object.keys(saved.secrets || {}).sort(), coins: saved.coins },
      };
    }, SAVE_KEY);
    const secretTwinkles = () => page.evaluate(() => {
      const g = window.G.game, it = g.world.secrets[0], fx = g.fx, real = fx.sparkle, rnd = Math.random, calm0 = Object.hasOwn(g, 'calmFx');
      let n = 0;
      const count = (calm, x, z) => {
        n = 0; g.calmFx = () => calm; g.player.pos.x = x; g.player.pos.z = z;
        for (let i = 0; i < 40; i++) { g._secretT = 0; g.tickSecretFx(0.5); }
        return n;
      };
      const p0 = g.player.pos.clone();
      fx.sparkle = (...a) => { n++; }; Math.random = () => 0.5;
      try {
        return { near: count(false, it.x + 3, it.z), calmNear: count(true, it.x + 3, it.z), far: count(false, it.x + 12, it.z), edge: count(false, it.x + 6.5, it.z) };
      } finally { fx.sparkle = real; Math.random = rnd; if (!calm0) delete g.calmFx; g.player.pos.copy(p0); }
    });
    const landmarkSecrets = async (list, what) => {
      let e = await secretState();
      if (e.world.join() !== 'acorn,stone,bottle,pouch') fail(`the island's keepsakes are ${JSON.stringify(e.world)}`);
      if (what === 'before the bloom') {
        if (e.found.length || e.shown.length !== 4 || e.lids.join() !== 'bottle') fail(`keepsakes before any was found: ${JSON.stringify(e)}`);
        const tw = await secretTwinkles();
        if (!(tw.near > 0) || tw.far !== 0 || tw.edge !== 0 || !(tw.calmNear < tw.near)) fail(`the keepsake twinkle is not near-only and calmer with Motion comfort: ${JSON.stringify(tw)}`);
        step(`keepsake twinkle: ${tw.near} motes from 3 m, ${tw.calmNear} with Motion comfort, none from 6.5 m or 12 m`);
      }
      for (const i of list) {
        const id = e.world[i], c0 = e.coins;
        if (!(await page.evaluate((i) => window.G.debug.standAt('secret', i), i))) fail(`G.debug.standAt('secret', ${i}) found no spot`);
        await framesUntil(`keepsake ${id} to be the Use target (${what})`, `game.target && game.target.kind === 'secret' && game.target.o.id === '${id}'`, 2);
        const label = await page.evaluate(() => window.G.game.target.label);
        await pressUse(2);
        const dlg = await page.evaluate(() => window.G.ui.dlg && { name: window.G.ui.dlg.name, lines: window.G.ui.dlg.lines.length });
        e = await secretState();
        if (!dlg || !dlg.name || !(dlg.lines >= 1)) fail(`Use on keepsake ${id} showed no lines: ${JSON.stringify(dlg)}`);
        if (e.coins !== c0 + 25 || !e.found.includes(id) || !e.saved || !e.saved.found.includes(id) || e.saved.coins !== e.coins || e.saved.v !== 8) fail(`Use on keepsake ${id} did not give 25 gems and save: ${JSON.stringify({ c0, ...e })}`);
        if (id === 'bottle' ? !e.shown.includes(id) || e.lids.includes(id) : e.shown.includes(id)) fail(`keepsake ${id} not gone (or the bottle not opened) once found: ${JSON.stringify(e)}`);
        await readDialogue(`keepsake ${id}'s lines`);
        await frames(4);
        // found: no longer offered; another Use there and a direct repeat give nothing
        const again = await page.evaluate((id) => {
          const g = window.G.game;
          return { target: g.target ? g.target.kind : null, offered: g.interactables([]).some((c) => c.kind === 'secret' && c.o.id === id), repeat: g.findSecret(g.world.secrets.find((q) => q.id === id)) };
        }, id);
        await readDialogue(`keepsake ${id}'s lines again`);
        if (!again.target) await pressUse(2);   // a real Use where it lay (only with nothing else under the crosshair)
        const e2 = await secretState();
        if (again.target === 'secret' || again.offered || again.repeat !== false || (await page.evaluate(() => !!window.G.ui.dlg)) || e2.coins !== e.coins || e2.found.join() !== e.found.join()) fail(`a found keepsake ${id} gave more: ${JSON.stringify({ again, before: e.coins, after: e2.coins })}`);
        step(`keepsake ${id} (${what}): "${label}", ${dlg.lines} lines as "${dlg.name}", +25 gems once (${e.coins} total), saved, ${id === 'bottle' ? 'left opened' : 'gone'}`);
        e = e2;
      }
    };

    // ---- Act I deepened (M02, S-015): the beats the full run must show, checked where the script meets them
    // the boughs (S-009), the healed regions (S-011) and the music layer (S-010) for `n` seeds placed: each placed seed's
    // bough blossomed (scatter.js BOUGHS maps seed → bough; the Meadow bough has none) and its region healed, the others
    // in leaf and unhealed, and the layer level equal to the seeds placed. The fairy rings ease to their healed glow over
    // 3 s, so that one is waited for
    const act1State = () => page.evaluate(async () => {
      const G = window.G, S = G.game.S, { BOUGHS } = await import('/js/scatter.js');
      return { seeds: { ...S.seeds }, boughs: G.debug.tree.boughs(), heal: G.debug.heal(), layer: G.audio.layer(), seedOf: Object.fromEntries(BOUGHS.map((b) => [b.name, b.seed])) };
    });
    const RING_DIM = 0.15, RING_HEALED = 1.6;   // the fairy rings' glow before and after the Woods seed (act1-mod.js)
    const checkAct1 = async (n) => {
      let a = await act1State();
      const placed = (id) => a.seeds[id] === 2;
      if (GUARDIANS.filter(placed).length !== n) fail(`expected ${n} Starseeds placed: ${JSON.stringify(a.seeds)}`);
      if (placed('woods')) {
        await framesUntil('the fairy rings to reach their healed glow', `G.debug.heal().woods.ringGlow >= ${RING_HEALED} - 0.01`, 5);
        a = await act1State();
      }
      for (const b in a.seedOf) {
        const want = !!(a.seedOf[b] && placed(a.seedOf[b]));
        if (a.boughs[b] !== want) fail(`with ${n} seeds placed the ${b} bough (${a.seedOf[b] || 'no seed'}) is ${a.boughs[b] ? 'blossomed' : 'in leaf'}: ${JSON.stringify(a)}`);
      }
      const h = a.heal;
      const glowOk = placed('woods') ? h.woods.ringGlow >= RING_HEALED - 0.01 : Math.abs(h.woods.ringGlow - RING_DIM) < 0.01;
      if (!glowOk || h.woods.moss !== placed('woods') || h.shores.dayLamp !== placed('shores') || h.peaks.spring !== placed('peaks')) fail(`with ${n} seeds placed the healed states are wrong: ${JSON.stringify({ seeds: a.seeds, heal: h })}`);
      if (a.layer !== n) fail(`with ${n} seeds placed the music layer is ${a.layer}`);
      return a;
    };
    // a sitting Catcher right after its handover (S-005): stand by it, aim at it until it is the Use target, Use → its
    // first `before` line (the line's turn is a runtime counter, so the first Talk of a session says before[0])
    const talkToCatcher = async (id) => {
      await page.evaluate((id) => {
        const G = window.G, b = G.game.bosses[id], a = b.arena, ang = Math.atan2(a.outside.x - b.pos.x, a.outside.z - b.pos.z), d = b.r + 1.0;
        G.debug.teleport(b.pos.x + Math.sin(ang) * d, b.pos.z + Math.cos(ang) * d, ang + Math.PI, 0);
        G.debug.aimAt(b.pos.x, a.h + b.height * 0.4, b.pos.z);
      }, id);
      await framesUntil(`the sitting ${id} guardian to be the Use target`, `game.target && game.target.kind === 'guardian' && game.target.o === game.bosses['${id}']`, 2);
      await pressUse(1);
      await framesUntil(`the ${id} guardian's Talk`, 'G.ui.dlg', 2);
      const said = await page.evaluate(async (id) => {
        const { CATCHER_TALK, BOSSES } = await import('/js/data.js'), d = window.G.ui.dlg;
        return { name: d.name, lines: d.lines.slice(), want: CATCHER_TALK[id].before[0].text, wantName: BOSSES[id].name };
      }, id);
      await readDialogue(`the ${id} guardian's Talk`);
      await frames(2);
      if (said.name !== said.wantName || said.lines.length !== 1 || said.lines[0] !== said.want) fail(`a Talk with the sitting ${id} guardian did not say its before line: ${JSON.stringify(said)}`);
      return said.lines[0];
    };
    // Shellby's myth instalments (S-008): a Talk tells inst:n as the first box, once, and flags it in S.flags (saved)
    const talkToShellby = async (n) => {
      if (!(await page.evaluate(() => window.G.debug.standAt('shellby')))) fail(`G.debug.standAt('shellby') found no spot (inst:${n})`);
      // he may step back from Pip (who just stood at the pedestal beside him), so the aim follows his face
      await framesUntil(`Shellby to be the Use target (inst:${n})`, "game.target && game.target.o && game.target.o.id === 'shellby'", 3,
        "{ const n = game.npcs.find((q) => q.id === 'shellby'); G.debug.aimAt(n.pos.x, n.pos.y + 0.62 * (n.height || 1.2), n.pos.z); }");
      await pressUse(1);
      await framesUntil(`Shellby's dialogue (inst:${n})`, 'G.ui.dlg', 2);
      const first = await page.evaluate(() => window.G.ui.dlg.lines[0]);
      await readDialogue(`Shellby's lines (inst:${n})`);
      await frames(2);
      const r = await page.evaluate(async ([n, k]) => {
        const { INSTALMENTS } = await import('/js/data.js'), S = window.G.game.S, saved = JSON.parse(localStorage.getItem(k) || 'null');
        const heard = (f) => INSTALMENTS.map((e) => !!(f && f[e.key]));
        return { want: INSTALMENTS[n - 1].text, heard: heard(S.flags), saved: saved && heard(saved.flags) };
      }, [n, SAVE_KEY]);
      const want = [1, 2, 3].map((k) => k <= n);
      if (first !== r.want || JSON.stringify(r.heard) !== JSON.stringify(want) || JSON.stringify(r.saved) !== JSON.stringify(want)) fail(`a Talk with Shellby did not tell inst:${n} once: ${JSON.stringify({ first, ...r })}`);
      step(`Shellby told inst:${n} ("${first.slice(0, 40)}…"); inst:1-${n} flagged and saved`);
    };
    // Use at the pedestal places every carried seed (`ids`); the Place beat ends in free play, or, with the last seed,
    // starts the ending
    const placeAtPedestal = async (ids, last) => {
      if (!(await page.evaluate(() => window.G.debug.standAt('pedestal')))) fail('G.debug.standAt(\'pedestal\') found no spot');
      await framesUntil('the pedestal to be the Use target', "game.target && game.target.o && game.target.o.kind === 'pedestal'", 2);
      await pressUse(1);
      if ((await state()).cutscene !== 'place') fail(`Use at the pedestal did not start the placing: ${JSON.stringify(await state())}`);
      if (last) await framesUntil('the Starseeds to be placed and the ending to start', "game.cutscene && game.cutscene.type === 'ending'", 30);
      else {
        // the Place beat ends on the Tree's line ("The Great Tree rustles happily…"): read it through, then free play
        await framesUntil(`the ${ids.join(', ')} Starseed to be placed`, '!game.cutscene && (G.ui.dlg || game.playing)', 30);
        await readDialogue(`the Place beat's line (${ids.join(', ')})`);
        await framesUntil(`free play after placing the ${ids.join(', ')} Starseed`, "!game.cutscene && !G.ui.dlg && game.playing && game.player.state === 'normal'", 5);
      }
      const st = await state();
      if (!ids.every((id) => st.seeds[id] === 2)) fail(`Use at the pedestal did not place ${ids.join(', ')}: ${JSON.stringify(st.seeds)}`);
      const n = GUARDIANS.filter((id) => st.seeds[id] === 2).length;
      const a = await checkAct1(n);
      step(`Use at the pedestal placed the ${ids.join(', ')} Starseed (${n} home${last ? '; the ending started' : ''}): boughs ${Object.keys(a.boughs).filter((b) => a.boughs[b]).join(', ')} blossomed, healed ${GUARDIANS.filter((id) => st.seeds[id] === 2).join(', ')}, music layer ${a.layer}`);
    };

    // S-036: the objective line and the compass label at a checkpoint must read today's texts word for word. `want` is a
    // list of [text, short] pairs (any one may match; a text of a line with a distance is followed by "\u00a0· N\u00a0m"),
    // or null for the bloomed isle ("The isle is blooming ✿", no objective) → the line shown
    const NAMES = { woods: 'Grumble Shroom', peaks: 'Frostbun', shores: 'Captain Pinch' };
    const toGo = (pre, ids) => ids.flatMap((id) => [[pre + NAMES[id], NAMES[id]], ...(id === 'peaks' ? [[pre + 'Bridge to Frostbun', 'Bridge']] : [])]);
    const checkObjective = async (where, want) => {
      await page.evaluate(() => { const ui = window.G.ui; ui.markersDirty = true; ui.objT = 1; });
      await frames(2);
      const o = await page.evaluate(() => { const ui = window.G.ui; return { line: ui.objText.textContent, id: ui.obj ? ui.obj.id : null, short: ui.obj ? ui.obj.short : null }; });
      const ok = want === null ? o.line === 'The isle is blooming ✿' && o.id === null
        : want.some(([text, short]) => o.short === short && new RegExp('^' + text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\u00a0· \\d+\u00a0m$').test(o.line));
      if (!ok) fail(`the objective line ${where} is not today's: ${JSON.stringify(o)}, want ${JSON.stringify(want)}`);
      return o.line.replace(/\u00a0/g, ' ');
    };
    const objLines = [];

    // ---- 1. New Game from a clean localStorage, through Shellby's intro
    step(`open ${server.url}${QUERY}`);
    await page.goto(`${server.url}${QUERY}`, { waitUntil: 'load', timeout: BOOT_TIMEOUT });
    await boot('clean localStorage');
    if (await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY) !== null) fail('localStorage already holds a save');
    if (await continueVisible()) fail('Continue is shown with no save');
    await page.keyboard.press('Enter');
    await waitFor("G.game.state === 'play' after New Game", () => window.G.game.state === 'play');
    // from here the test runs every frame: the manual clock, without its redraws, so only the frames the test draws reach
    // the GPU (a software-WebGL draw costs a fraction of a second; redraws at 60 Hz queue minutes of them); a fixed seed
    // for the AI and effects; Pip takes no damage, and other enemies hold still (the guardians are beaten with killBoss)
    await installGpuSync();
    await page.evaluate(() => { const D = window.G.debug; D.clock({ manual: true, redraw: false }); D.seed(29); D.god(true); D.freezeAI(true); });
    await framesUntil("Shellby's intro dialogue", 'G.ui.dlg && !game.trans', 10);
    const introLines = await page.evaluate(() => window.G.ui.dlg.lines.length);
    const introBoxes = await readDialogue("Shellby's intro");
    // S-008: the intro has a fourth box (story.md #I.1)
    if (introBoxes !== 4 || introLines !== 4) fail(`Shellby's intro showed ${introBoxes} boxes (${introLines} lines), expected 4`);
    let s = await state();
    if (!s.playing) fail(`not in free play after the intro: ${JSON.stringify(s)}`);
    if (!(await page.evaluate(() => window.G.game.S.introDone))) fail('the intro is not recorded as done');
    await checkAct1(0);
    objLines.push('intro: ' + await checkObjective('after the intro', toGo('Find the Starseeds · ', GUARDIANS)));
    step(`new game started and Shellby's intro read through (${introBoxes} boxes); no bough blossomed, nothing healed, music layer 0`);
    { const e = await paradeState(); if (e.world !== 4 || e.shown.length || e.errand !== 0) fail(`parade lanterns before the bloom: ${JSON.stringify(e)}`); }

    // ---- 2. The three guardians
    for (const id of GUARDIANS) {
      const got = await page.evaluate((id) => window.G.debug.toBoss(id), id);
      if (got !== id) fail(`G.debug.toBoss('${id}') returned ${got}`);
      await frames(2);
      // walk in through the arena's entrance (toBoss leaves Pip outside it, facing the middle) until the fight starts
      await page.evaluate(() => window.G.debug.move(0, 1));
      const walk = await framesUntil(`the ${id} fight to start`, 'game.fight', 15, `{ const a = G.world.arenas['${id}']; const p = game.player.pos; G.debug.look(Math.atan2(a.x - p.x, a.z - p.z), 0); }`);
      await page.evaluate(() => window.G.debug.move(0, 0));
      if ((await state()).fight !== 'intro') fail(`the ${id} fight did not open with its intro`);
      await framesUntil(`the ${id} intro to hand over to the fight`, "game.fight && game.fight.phase === 'fight'", 10);
      if (!(await page.evaluate(() => window.G.debug.killBoss()))) fail(`G.debug.killBoss() found no ${id} boss to beat`);
      await framesUntil(`the ${id} guardian to be beaten`, `S.bosses['${id}'] === true`, 20);
      // the handover (S-005, S-006): no Starseed drops; the cutscene's three lines, then the shipped item-get
      if ((await state()).cutscene !== 'scene' || await page.evaluate(() => window.G.game.cutscene.id) !== 'handover-' + id) fail(`the ${id} win did not start the handover: ${JSON.stringify(await state())}`);
      if (await page.evaluate((id) => window.G.game.pickups.some((q) => q.kind === 'seed' && q.seedId === id), id)) fail(`a ${id} Starseed dropped at the handover`);
      const lines = [];
      for (let k = 0; k < 2; k++) {
        await framesUntil(`the ${id} handover line box ${k + 1}`, 'G.ui.dlg && game.cutscene', 5);
        lines.push(...await page.evaluate(() => window.G.ui.dlg.lines));
        const box = await page.evaluate(() => { window.__box = window.G.ui.dlg; return true; });
        for (let i = 0; i < 40 && box && await page.evaluate(() => window.G.ui.dlg === window.__box); i++) await pressUse(6);
      }
      if (lines.length !== 3) fail(`the ${id} handover showed ${lines.length} lines: ${JSON.stringify(lines)}`);
      await framesUntil(`the ${id} item-get dialogue`, 'G.ui.dlg && !game.cutscene', 3);
      await readDialogue(`the ${id} item-get`);
      await framesUntil(`the ${id} fight to wind down`, '!game.fight', 10);
      const g = await page.evaluate((id) => { const b = window.G.game.bosses[id]; return b ? { sat: b.sat, state: b.state } : null; }, id);
      if (!g || !g.sat || g.state !== 'sat') fail(`the ${id} guardian is not sitting on the island after the handover: ${JSON.stringify(g)}`);
      s = await state();
      if (s.bosses[id] !== true || s.seeds[id] !== 1) fail(`${id} after the handover: ${JSON.stringify(s)}`);
      if (!s.playing) fail(`not back in free play after the ${id} handover: ${JSON.stringify(s)}`);
      // calm:<id> is the order the Catchers were calmed in (woods 1, shores 2, peaks 3 in this script's order)
      const calm = await page.evaluate((id) => window.G.game.S.flags['calm:' + id], id);
      if (calm !== GUARDIANS.indexOf(id) + 1) fail(`calm:${id} is ${calm}, expected ${GUARDIANS.indexOf(id) + 1}`);
      // the handover played and is flagged (S-005); the sitting guardian says its `before` line on Talk
      const handover = await page.evaluate((id) => window.G.game.S.flags['handover:' + id], id);
      if (handover !== true) fail(`handover:${id} is ${handover} after the handover`);
      objLines.push(`${id} handover: ` + await checkObjective(`after the ${id} handover`, [['Bring the Starseed home', 'Altar']]));
      const before = await talkToCatcher(id);
      step(`${id}: walked into the arena (${walk} frames), beaten; sat down, handed the Starseed over in ${lines.length} lines and the item-get (handover:${id}), stays sitting (calm:${id} = ${calm}); Talk: "${before}"`);
      if (id === 'shores') { await cloverErrand(); await landmarkSecrets([0], 'before the bloom'); }
      // ---- 3. The pedestal, one visit per seed: each placement blossoms its bough, heals its region and adds a music
      // layer; Shellby tells inst:1 and inst:2 after the first two, inst:3 before the third (S-008). The third starts the
      // ending
      const n = GUARDIANS.indexOf(id) + 1;
      if (n < 3) {
        await placeAtPedestal([id], false);
        objLines.push(`${n} placed: ` + await checkObjective(`after placing ${n} Starseed${n > 1 ? 's' : ''}`, toGo(`${3 - n} to go · `, GUARDIANS.slice(n))));
        await talkToShellby(n);
      }
      else { await talkToShellby(3); await placeAtPedestal([id], true); }
    }
    s = await state();
    if (!GUARDIANS.every((id) => s.seeds[id] === 2)) fail(`not every Starseed is placed: ${JSON.stringify(s.seeds)}`);
    await framesUntil('the ending card', "G.ui.menu === 'ending'", 30);
    await waitFor('the ending card to show', () => window.G.ui.endingEl.classList.contains('show'));
    // the bloom watchers (S-006): the three Catchers stand at their plaza marks, facing the Tree; the real ones stay sat
    const watch = await page.evaluate(() => {
      const g = window.G.game, ws = g.watchers || [];
      window.__ws = ws.map((w) => w.root);   // to check they are gone after the card
      return { ws: ws.map((w) => ({ id: w.id, x: w.root.position.x, z: w.root.position.z, inScene: w.root.parent === g.scene })), sat: Object.keys(g.bosses).filter((q) => g.bosses[q].sat).sort() };
    });
    if (watch.ws.length !== 3 || watch.ws.map((w) => w.id).sort().join() !== 'peaks,shores,woods') fail(`the bloom watchers are not the three Catchers: ${JSON.stringify(watch)}`);
    for (const w of watch.ws) {
      const d = Math.hypot(w.x - MARKS[w.id][0], w.z - MARKS[w.id][1]);
      if (!w.inScene || !(d <= 4)) fail(`the ${w.id} watcher is not at its mark (${d.toFixed(2)} m off): ${JSON.stringify(w)}`);
    }
    if (watch.sat.join() !== 'peaks,shores,woods') fail(`the real Catchers left their arenas during the ending: ${JSON.stringify(watch.sat)}`);
    // the card ignores presses for its first 1.5 s of wall-clock time, then any button closes it: its opening time is
    // moved back instead of waiting that out
    await page.evaluate(() => { window.G.ui.endingT -= 1600; });
    await pressUse(1);
    s = await state();
    if (s.menu === 'ending') fail('a press did not close the ending card');
    if (s.ending !== true) fail('S.ending is not set after the ending');
    const left = await page.evaluate(() => { const g = window.G.game, rs = window.__ws || []; delete window.__ws; return { watchers: !!g.watchers, inScene: rs.filter((r) => !!r.parent).length, had: rs.length }; });
    if (left.watchers || left.inScene || left.had !== 3) fail(`the bloom watchers are still there after the card closed: ${JSON.stringify(left)}`);
    await framesUntil('free roam after the ending', 'game.playing && game.player.state === \'normal\'', 10);
    await frames(90);                   // the eyelid blink back to the altar
    const p0 = await page.evaluate(() => window.G.game.player.pos.toArray());
    await page.evaluate(() => window.G.debug.move(0, -1));
    await frames(45);
    await page.evaluate(() => window.G.debug.move(0, 0));
    const p1 = await page.evaluate(() => window.G.game.player.pos.toArray());
    const moved = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
    s = await state();
    if (s.state !== 'play' || !s.playing) fail(`not in free roam after the ending: ${JSON.stringify(s)}`);
    if (!(moved > 0.5)) fail(`Pip did not move after the ending (${moved.toFixed(2)} m)`);
    await checkObjective('after the ending', null);
    step(`objective line at each checkpoint: ${objLines.join(' | ')} | bloomed: The isle is blooming ✿`);
    step(`ending card shown (the three Catchers watching at their marks: ${watch.ws.map((w) => `${w.id} ${Math.hypot(w.x - MARKS[w.id][0], w.z - MARKS[w.id][1]).toFixed(2)} m off`).join(', ')}) and closed (the watchers gone); free roam, Pip walked ${moved.toFixed(2)} m`);
    await ribbitParade();
    await misoPlushies();
    await guardianRematch();
    await landmarkSecrets([1, 2, 3], 'after the bloom');

    // the completion tracker on the pause menu
    const tally = await page.evaluate(() => {
      window.G.ui.openPause();
      const chips = [...document.querySelectorAll('#pause .ptrack .tchip')];
      return Object.fromEntries(chips.map((c) => [c.dataset.k, { text: c.querySelector('b').textContent.trim(), full: c.classList.contains('full') }]));
    });
    for (const k of ['guardians', 'seeds']) if (!tally[k] || tally[k].text !== '3/3' || !tally[k].full) fail(`pause tracker ${k}: ${JSON.stringify(tally[k])}, expected 3/3`);
    if (!tally.errands || tally.errands.text !== '2/2' || !tally.errands.full) fail(`pause tracker errands: ${JSON.stringify(tally.errands)}, expected 2/2`);
    if (!tally.plushies || tally.plushies.text !== '3/3' || !tally.plushies.full) fail(`pause tracker plushies: ${JSON.stringify(tally.plushies)}, expected 3/3`);
    if (!tally.rematches || tally.rematches.text !== '1/3' || tally.rematches.full) fail(`pause tracker rematches: ${JSON.stringify(tally.rematches)}, expected 1/3`);
    if (!tally.secrets || tally.secrets.text !== '4/4' || !tally.secrets.full) fail(`pause tracker secrets: ${JSON.stringify(tally.secrets)}, expected 4/4`);
    step(`pause tracker: guardians ${tally.guardians.text}, Starseeds ${tally.seeds.text}, errands ${tally.errands.text}, plushies ${tally.plushies.text}, rematches ${tally.rematches.text}, secrets ${tally.secrets.text}`);

    // S-033b: every villager spoke from the dialogue tables; no Talk fell back to a lines(S) branch (before the reload
    // resets the page's counter)
    const fallbacks = await page.evaluate(() => window.G.debug.dialogue.fallbacks());
    if (fallbacks !== 0) fail(`${fallbacks} Talk(s) fell back to lines(S): G.debug.dialogue.fallbacks() should stay 0`);
    step('G.debug.dialogue.fallbacks() === 0: every Talk came from the dialogue tables');

    // ---- 4. Save & Quit (from the pause menu), reload, Continue: the bloom comes back
    await page.evaluate(() => window.G.ui.onPauseChoice(5));
    await framesUntil('the title after Save & Quit', "game.state === 'title'", 5);
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), SAVE_KEY);
    if (!saved || saved.ending !== true || !GUARDIANS.every((id) => saved.seeds[id] === 2 && saved.bosses[id] === true)) fail(`the save does not hold the finished game: ${JSON.stringify(saved && { ending: saved.ending, seeds: saved.seeds, bosses: saved.bosses })}`);
    step('saved and quit to the title');
    const r0 = Date.now();
    await page.reload({ waitUntil: 'load', timeout: BOOT_TIMEOUT });
    step(`reloaded the page in ${Date.now() - r0} ms`);
    await boot('after the reload');
    if (!(await continueVisible())) fail('Continue is hidden after the reload');
    await page.keyboard.press('Enter');
    await waitFor("G.game.state === 'play' after Continue", () => window.G.game.state === 'play');
    await installGpuSync();
    await page.evaluate(() => window.G.debug.clock({ manual: true, redraw: false }));
    await framesUntil('the session fade-in after Continue', '!game.trans', 5);
    await frames(30);
    const back = await page.evaluate(() => {
      const g = window.G.game, S = g.S, T = g.scenery.greatTree;
      // the bloomed tree: the blossom model when the tree is the GLB pair, else the built canopy's bloom group
      const bloom = T.glb ? (T.glb.b ? T.glb.b.visible && !T.glb.a.visible : null) : T.bloom.visible && !T.canopy.visible;
      return {
        ending: S.ending, flags: S.flags, seeds: S.seeds, bosses: S.bosses, bloom, liveBosses: Object.keys(g.bosses), errands: S.errands, shells: S.shells, rematches: S.rematches,
        napping: Object.keys(g.bosses).filter((q) => g.bosses[q].rematch && g.bosses[q].state === 'sleep').sort(), fight: !!g.fight,
        shellsShown: [...g.scenery.shells.values()].filter((q) => q.shown).length,
        lanternsLit: [...g.scenery.lanterns.values()].filter((q) => q.shown && q.lit && q.glow === 1).length, ribbitFollows: g.npcs.find((n) => n.id === 'ribbit').follow,
        plushies: S.plushies, plushiesShown: [...g.scenery.plushies.entries()].filter(([, o]) => o.visible).map(([q]) => q).sort(), v: S.v,
        secrets: S.secrets, secretsShown: [...g.scenery.secrets.values()].filter((q) => q.shown).map((q) => q.data.id), secretLids: [...g.scenery.secrets.values()].filter((q) => q.lid && q.lid.visible).length,
        pedSeeds: g.pedSeeds.map((m) => m.visible), treeSeeds: g.treeSeedsWanted() ? g.treeSeeds.every((m) => m.visible) : null,
      };
    });
    if (back.ending !== true) fail('S.ending is not restored by Continue');
    if (back.flags.bloom !== true) fail(`the bloom flag (set by the ending) is not restored by Continue: ${JSON.stringify(back.flags)}`);
    if (!GUARDIANS.every((id) => back.seeds[id] === 2 && back.bosses[id] === true)) fail(`seeds or guardians not restored: ${JSON.stringify(back)}`);
    // the guardians are back only as napping rematch guardians (nothing awake, no fight)
    if (back.liveBosses.length !== 3 || back.napping.join() !== 'peaks,shores,woods' || back.fight) fail(`after Continue the guardians are not all napping for a rematch: ${JSON.stringify({ live: back.liveBosses, napping: back.napping, fight: back.fight })}`);
    if (JSON.stringify(back.rematches) !== JSON.stringify({ [RID]: true })) fail(`the rematch flag is not restored after Continue: ${JSON.stringify(back.rematches)}`);
    if (back.bloom === false) fail(`the Great Tree is not bloomed after Continue: ${JSON.stringify(back)}`);
    if (back.bloom === null && back.treeSeeds !== true) fail(`no bloom shown after Continue: ${JSON.stringify(back)}`);
    if (!back.pedSeeds.every(Boolean)) fail(`pedestal seeds not shown after Continue: ${JSON.stringify(back.pedSeeds)}`);
    if (back.errands.clover !== 2 || Object.keys(back.shells).filter((k) => k.startsWith('shell')).length !== 5 || back.shellsShown !== 0) fail(`Clover's errand not restored: ${JSON.stringify({ errands: back.errands, shells: back.shells, shown: back.shellsShown })}`);
    if (back.errands.ribbit !== 2 || ['lantern1', 'lantern2', 'lantern3', 'lantern4'].some((k) => back.shells[k] !== true) || back.lanternsLit !== 4 || back.ribbitFollows) fail(`Ribbit's parade not restored: ${JSON.stringify({ errands: back.errands, shells: back.shells, lit: back.lanternsLit, follows: back.ribbitFollows })}`);
    if (JSON.stringify(back.plushies) !== JSON.stringify({ woods: true, shores: true, peaks: true }) || back.plushiesShown.join() !== 'peaks,shores,woods' || back.v !== 8) fail(`Miso's plushies not restored: ${JSON.stringify({ plushies: back.plushies, shown: back.plushiesShown, v: back.v })}`);
    if (JSON.stringify(back.secrets) !== JSON.stringify({ acorn: true, stone: true, bottle: true, pouch: true }) || back.secretsShown.join() !== 'bottle' || back.secretLids !== 0) fail(`the keepsakes are not restored after Continue: ${JSON.stringify({ secrets: back.secrets, shown: back.secretsShown, lids: back.secretLids })}`);
    await checkObjective('after the Continue', null);
    if (problems.length) fail('errors after Continue');
    step(`Continue restored the ending: bloomed tree, ${back.pedSeeds.length} seeds on the pedestal, the guardians napping for rematches (${RNAME}'s won), Clover's errand done, Ribbit's parade done with 4 lanterns lit, 3 plushies on Miso's counter, 4 keepsakes found (the bottle left opened)`);
  } catch (e) {
    for (const p of problems) console.error(`  - ${p}`);
    if (page) {
      await mkdir(new URL('.', SHOT), { recursive: true });
      await page.screenshot({ path: fileURLToPath(SHOT) }).catch(() => {});
      console.error(`[playthrough] screenshot: ${fileURLToPath(SHOT)}`);
    }
    throw e;
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.proc.kill();
  }
  step('PASS');
}

main().catch((e) => {
  console.error(`[playthrough] FAIL: ${e.message}`);
  process.exit(1);
});
