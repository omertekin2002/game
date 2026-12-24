#!/usr/bin/env node
// Headless-browser smoke test: serve the repo, boot the game in Chromium (software WebGL via SwiftShader) and check
// the core path in three boots: a New Game (with the completion tracker on the pause menu and the map), a continued
// valid v2 save (migrated to v9, its string backed up untouched first, with stored settings applied and saved) and the
// v8 save of the end of chapter 7, continued in Pip's Nook. The v6 bloomed fixture's migration is tests/save.test.js's, a
// bloomed tree after Continue tests/playthrough.mjs's. Running from the repo registers no service worker. Rebound keys and buttons are covered by the
// unit tests (keys.test.js, padbinds.test.js) and the in-page wp6 suite; corrupt and newer-version saves by save.test.js.
// Fails on any page error, console error or failed request.
// Usage: node tests/smoke.mjs   (or `node tests/smoke.mjs core`, or `bun run test:smoke`). On failure a screenshot lands
// in test-results/smoke-core-failure.png.
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { LAUNCH, SAVE_BAK_KEY, SAVE_KEY, SETTINGS_KEY, idle, startServer } from './lib/browser.mjs';
import { same } from './lib/chapters.mjs';
const BOOT_TIMEOUT = Number(process.env.SMOKE_BOOT_TIMEOUT || 120_000);
// Starting a session compiles every shader on its first frame; in software WebGL on a two-core runner that frame
// alone takes around 10 s.
const STEP_TIMEOUT = 60_000;
// nolock=1: the game looks by mouse drag instead of capturing the pointer. Headless Chromium keeps feeding mouse
// moves to a page that holds the pointer lock; at software-WebGL frame rates the page cannot drain them and the
// browser process grows by about 100 MB a second until the runner is out of memory.
// SMOKE_QUERY=<k=v&…> is appended to it: `SMOKE_QUERY='noassets=all' node tests/smoke.mjs` is the same run with no art.
const EXTRA = String(process.env.SMOKE_QUERY || '').trim().replace(/^[?&]+/, '');
const QUERY = '?debug=1&nolock=1' + (EXTRA ? '&' + EXTRA : '');
/** S.collect with nothing found (save v9) */
const NO_FINDS = '{"acorn":{},"bottle":{},"log":{},"petal":{},"vista":{},"fish":{},"hollow":{},"dash":{},"dream":{}}';
const shot = () => new URL('../test-results/smoke-core-failure.png', import.meta.url);

const step = (msg) => console.log(`[smoke] ${msg}`);

async function main() {
  const problems = [];
  const server = await startServer();
  let browser, page;
  try {
    browser = await chromium.launch(LAUNCH);
    const fail = (msg) => { throw new Error(msg); };
    // Open the game in a fresh context (its own localStorage). `save` and `settings`, if given, are written to
    // localStorage before any page script runs, so the game boots with exactly those (`settings` may be raw text).
    // `query`: the URL's query string (QUERY plus anything a load adds).
    const openGame = async (save, settings, query = QUERY) => {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      if (save !== undefined) {
        await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), [SAVE_KEY, JSON.stringify(save)]);
      }
      if (settings !== undefined) {
        await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), [SETTINGS_KEY, typeof settings === 'string' ? settings : JSON.stringify(settings)]);
      }
      if (page) { await idle(page); await page.context().close(); }
      page = await ctx.newPage();
      page.on('pageerror', (e) => problems.push(`pageerror: ${e.stack || e.message}`));
      page.on('console', (m) => { if (m.type() === 'error') problems.push(`console.error: ${m.text()}`); });
      page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()} (${r.failure()?.errorText})`));
      page.on('response', (r) => { if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`); });
      page.on('request', (r) => { if (/\/sw\.js(?:[?#]|$)/.test(r.url())) problems.push(`requested the service worker: ${r.url()}`); });
      step(`open ${server.url}${query}${save !== undefined ? ' with a save in localStorage' : ''}`);
      await page.goto(`${server.url}${query}`, { waitUntil: 'load' });
      const ms = await waitFor('boot (G.world, loading screen gone, title shown)', () => {
        const G = window.G;
        const loading = document.getElementById('loading');
        return !!(G && G.world && G.game && G.game.state === 'title' && (!loading || loading.classList.contains('gone')));
      }, BOOT_TIMEOUT);
      step(`booted to title in ${ms} ms`);
      await page.locator('#game').focus();
    };
    // Errors are recorded asynchronously; poll them alongside each wait so a broken boot fails fast.
    const waitFor = async (what, fn, timeout, arg) => {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        if (problems.length) fail(`errors while waiting for ${what}`);
        if (await page.evaluate(fn, arg).catch(() => false)) return Date.now() - t0;
        await new Promise((r) => setTimeout(r, 200));
      }
      fail(`timed out after ${timeout} ms waiting for ${what}`);
    };
    // the settings in effect, what the game made of two of them, and what is in storage right now
    const settingsNow = () => page.evaluate((key) => {
      const G = window.G, S = G.settings;
      let stored = null;
      try { stored = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { /* unreadable text: null */ }
      return { all: S.all(), shadowMap: G.sky.sun.shadow.mapSize.x, calm: document.getElementById('ui').classList.contains('calm'), stored };
    }, SETTINGS_KEY);
    const continueVisible = () => page.evaluate(() => {
      const b = document.querySelector('[data-a="continue"]');
      return !!b && b.style.display !== 'none';
    });

    // shared by the checks
    const closeMenus = () => page.evaluate(() => { window.G.ui.closeMenu(true); return window.G.ui.menu; });
    // the valid v2 save core continues: one chest open, one boss beaten and its seed placed, a saved position next to
    // the spawn, all from the world on the page now.
    let save = null;
    const makeSave = async () => {
      save = await page.evaluate(() => {
        const W = window.G.world;
        let px = W.spawn.x, pz = W.spawn.z;
        for (const [dx, dz] of [[2, 2], [-2, 2], [2, -2], [-2, -2], [3, 0], [0, 3]]) {
          if (W.walkable(W.spawn.x + dx, W.spawn.z + dz) && !W.inArena(W.spawn.x + dx, W.spawn.z + dz, 1)) { px = W.spawn.x + dx; pz = W.spawn.z + dz; break; }
        }
        return {
          v: 2, seed: W.seed, hp: 5, maxHp: 8, coins: 42, potions: 1, swordLevel: 1,
          seeds: { woods: 2, peaks: 0, shores: 0 }, chests: { [W.chests[0].id]: true }, bosses: { woods: true },
          shopHeart: false, ending: false, tod: 0.45, visited: { village: true, woods: true },
          introDone: true, controlsSeen: true, controlsV: 2, playTime: 321.5, px, pz, facing: 0.5,
        };
      });
    };

    const core = async () => {
      // 1. New Game with no save
      await openGame();
      if (await continueVisible()) fail('Continue is shown with no save');
      await page.keyboard.press('Enter');
      await waitFor("G.game.state === 'play' after Enter on the title", () => window.G.game.state === 'play', STEP_TIMEOUT);
      step('new game started');

      // let a second of gameplay frames run so per-frame errors surface
      await page.waitForTimeout(1000);
      const info = await page.evaluate(() => window.G.debug && window.G.debug.info());
      if (!info) fail('G.debug.info() is unavailable (is ?debug=1 honoured?)');
      step(`debug info: ${JSON.stringify(info)}`);
      if (info.unreachable !== 0) fail(`world reports ${info.unreachable} unreachable targets`);
      if (problems.length) fail('errors during gameplay');

      // 1b. The completion tracker on the pause menu and the map card: a fresh game shows nothing found, a chest, a
      // guardian and a region set through G.game.S show on the next opening, and a finished save marks every chip.
      const tally = (sel) => page.evaluate((q) => {
        const chips = [...document.querySelectorAll(q + ' .tchip')];
        return Object.fromEntries(chips.map((c) => [c.dataset.k, { text: c.querySelector('b').textContent.trim(), full: c.classList.contains('full'), tick: !!c.querySelector('.tok') }]));
      }, sel);
      const openPause = () => page.evaluate(() => { window.G.ui.openPause(); return window.G.ui.menu; });
      const pauseToMap = () => page.evaluate(() => { window.G.ui.onPauseChoice(3); return window.G.ui.menu; });
      const regionsSeen = () => page.evaluate(() => [0, 1, 2, 3, 4].filter((i) => window.G.game.S.visited[i]).length);
      const nChests = await page.evaluate(() => window.G.world.chests.length);
      if (await openPause() !== 'pause') fail('the pause menu did not open');
      let t = await tally('#pause .ptrack');
      const r0 = await regionsSeen();
      const want0 = { chests: `0/${nChests}`, hearts: '0/5', guardians: '0/3', regions: `${r0}/5`, seeds: '0/3', errands: '0/2', plushies: '0/3', rematches: '0/3', secrets: '0/4' };
      for (const [k, v] of Object.entries(want0)) if (!t[k] || t[k].text !== v || t[k].full) fail(`pause tracker ${k} on a new game: ${JSON.stringify(t[k])}, expected ${v}`);
      await closeMenus();
      const had3 = await page.evaluate(() => {
        const g = window.G.game, W = window.G.world, had = !!g.S.visited[3];
        g.S.chests[W.chests.find((c) => c.kind !== 'heart').id] = true;
        g.S.bosses.woods = true;
        g.S.visited[3] = true;
        return had;
      });
      const r1 = await regionsSeen();
      if (r1 !== r0 + (had3 ? 0 : 1)) fail(`setting a visited region did not take: ${r0} → ${r1}`);
      const want1 = { chests: `1/${nChests}`, guardians: '1/3', regions: `${r1}/5` };
      if (await openPause() !== 'pause') fail('the pause menu did not reopen');
      t = await tally('#pause .ptrack');
      for (const [k, v] of Object.entries(want1)) if (!t[k] || t[k].text !== v) fail(`pause tracker ${k} after setting flags: ${JSON.stringify(t[k])}, expected ${v}`);
      if (await pauseToMap() !== 'map') fail('Map from the pause menu did not open the map card');
      t = await tally('#mapview .mtrack');
      for (const [k, v] of Object.entries(want1)) if (!t[k] || t[k].text !== v) fail(`map tracker ${k} after setting flags: ${JSON.stringify(t[k])}, expected ${v}`);
      await closeMenus();
      await page.evaluate(() => {
        const S = window.G.game.S, W = window.G.world;
        for (const c of W.chests) S.chests[c.id] = true;
        for (const id of ['woods', 'peaks', 'shores']) { S.bosses[id] = true; S.seeds[id] = 2; }
        for (let i = 0; i < 5; i++) S.visited[i] = true;
        S.shopHeart = true;
      });
      // errands, plushies, rematches and secrets done in one go: the total is complete only with all of them
      await page.evaluate(() => {
        const S = window.G.game.S;
        S.errands = { clover: 2, ribbit: 2 };
        S.plushies = { woods: true, shores: true, peaks: true };
        S.rematches = { woods: true, shores: true, peaks: true };
        S.secrets = { acorn: true, stone: true, bottle: true, pouch: true };
      });
      await openPause();
      t = await tally('#pause .ptrack');
      if (!t.secrets || t.secrets.text !== '4/4') fail(`pause tracker secrets on a finished save: ${JSON.stringify(t.secrets)}`);
      if (!t.errands || t.errands.text !== '2/2') fail(`pause tracker errands on a finished save: ${JSON.stringify(t.errands)}`);
      if (!t.plushies || t.plushies.text !== '3/3') fail(`pause tracker plushies on a finished save: ${JSON.stringify(t.plushies)}`);
      if (!t.rematches || t.rematches.text !== '3/3') fail(`pause tracker rematches on a finished save: ${JSON.stringify(t.rematches)}`);
      for (const [k, v] of Object.entries(t)) if (k !== 'pct' && (!v.full || !v.tick)) fail(`pause tracker ${k} not marked complete: ${JSON.stringify(v)}`);
      // the percentage is the whole game's (S-074): short of 100 with the nine rows alone, ★ 100% with everything
      // js/realms/stats.js lists, which grows with the content (tests/lib/finished-save.js)
      if (!t.pct || t.pct.full || !/^\d\d%$/.test(t.pct.text)) fail(`pause tracker total with the nine rows alone: ${JSON.stringify(t.pct)}`);
      const nine = t.pct.text;
      await closeMenus();
      await page.evaluate(async () => { (await import('/tests/lib/finished-save.js')).finishSave(window.G.game.S); });
      await openPause();
      t = await tally('#pause .ptrack');
      for (const [k, v] of Object.entries(t)) if (!v.full || (k !== 'pct' && !v.tick)) fail(`pause tracker ${k} not marked complete: ${JSON.stringify(v)}`);
      if (!t.pct || t.pct.text !== '★ 100%') fail(`pause tracker total on a finished save: ${JSON.stringify(t.pct)}`);
      await closeMenus();
      if (problems.length) fail('errors with the completion tracker');
      step(`completion tracker on the pause menu and the map: 0/${nChests} → 1/${nChests} chests, 1/3 guardians, ${r1}/5 regions, ✓ on every chip at ${nine}, ★ 100% with every find in the game`);

      // 2. Continue a valid v2 save (one chest open, one boss beaten and its seed placed, a saved position).
      // controlsV is the controls-card version the player has seen (CONTROLS_V in js/game.js); a save without it
      // predates the first-person controls and gets the card once more, which clears controlsSeen.
      await makeSave();
      // ... with settings the player changed earlier, one of them from a newer build
      const chosen = { v: 1, quality: 'low', reduceMotion: true, sens: 2, invertX: true, musicVol: 0.4, someFutureSetting: 'kept' };
      await openGame(save, chosen);
      if (!(await continueVisible())) fail('Continue is hidden for a valid v2 save');
      await page.keyboard.press('Enter');
      await waitFor("G.game.state === 'play' after Continue", () => window.G.game.state === 'play', STEP_TIMEOUT);
      await page.waitForTimeout(1000);
      const resumed = await page.evaluate(() => {
        const { S, player, bosses } = window.G.game;
        return { S, pos: { x: player.pos.x, z: player.pos.z }, liveBosses: Object.keys(bosses).sort(), sat: Object.keys(bosses).filter((id) => bosses[id].sat) };
      });
      for (const k of ['seed', 'maxHp', 'coins', 'potions', 'swordLevel', 'seeds', 'chests', 'bosses', 'introDone', 'controlsSeen']) {
        if (JSON.stringify(resumed.S[k]) !== JSON.stringify(save[k])) fail(`continued save differs in ${k}: ${JSON.stringify(resumed.S[k])} vs ${JSON.stringify(save[k])}`);
      }
      if (Math.hypot(resumed.pos.x - save.px, resumed.pos.z - save.pz) > 0.5) fail(`resumed at ${JSON.stringify(resumed.pos)}, saved at ${save.px}, ${save.pz}`);
      // the beaten Grumble Shroom sits in his arena after his handover until the bloom (S-005); the other two sleep
      if (resumed.liveBosses.length !== 3 || resumed.sat.join() !== 'woods') fail(`unexpected live bosses after continue: ${resumed.liveBosses} (sat: ${resumed.sat})`);
      // migrated to v9 on load (MIGRATIONS[2]–[8] in js/save.js): no errand started, no rainbow shell out, no plushie, no
      // rematch won, no keepsake found (all four still in the world); the Woods guardian beaten gives calm:woods and its handover;
      // nothing collected
      const v7flags = JSON.stringify({ 'calm:woods': 1, 'handover:woods': true });
      if (resumed.S.v !== 9 || JSON.stringify(resumed.S.collect) !== NO_FINDS || JSON.stringify(resumed.S.realm) !== '{"id":"home","spawn":null}' || JSON.stringify(resumed.S.items) !== '{}' || JSON.stringify(resumed.S.errands) !== '{}' || JSON.stringify(resumed.S.shells) !== '{}' || JSON.stringify(resumed.S.plushies) !== '{}' || JSON.stringify(resumed.S.rematches) !== '{}' || JSON.stringify(resumed.S.secrets) !== '{}' || JSON.stringify(resumed.S.flags) !== v7flags) fail(`the v2 save was not migrated to v9: ${JSON.stringify({ v: resumed.S.v, collect: resumed.S.collect, realm: resumed.S.realm, items: resumed.S.items, errands: resumed.S.errands, shells: resumed.S.shells, plushies: resumed.S.plushies, rematches: resumed.S.rematches, secrets: resumed.S.secrets, flags: resumed.S.flags })}`);
      // the backup is the old save's string untouched (read raw: the bloomed v6 fixture's migration is save.test.js's)
      if (await page.evaluate((k) => localStorage.getItem(k), SAVE_BAK_KEY) !== JSON.stringify(save)) fail('Continue of the v2 save did not back its string up untouched first');
      if (await page.evaluate(() => [...window.G.game.scenery.secrets.values()].filter((o) => o.shown).length) !== 4) fail('the four landmark keepsakes are not in the world after continuing a save without any found');
      if (await page.evaluate(() => [...window.G.game.scenery.plushies.values()].some((o) => o.visible))) fail('plushies on Miso\'s counter after continuing a save without any');
      if (problems.length) fail('errors after continuing a valid save');
      step('valid v2 save continued (migrated to v9, backed up) with the same chests, bosses, seeds and position');

      // 2b. The stored settings are in effect (Low: the small shadow map; motion comfort: the calm HUD), and a change
      // made now is written back next to the ones that were there, the unknown key included.
      const kept = await settingsNow();
      for (const k of ['quality', 'reduceMotion', 'sens', 'invertX', 'musicVol']) {
        if (kept.all[k] !== chosen[k]) fail(`stored setting ${k} not in effect: ${JSON.stringify(kept.all[k])} vs ${JSON.stringify(chosen[k])}`);
      }
      if (kept.shadowMap !== 1024) fail(`graphics quality Low not applied: shadow map ${kept.shadowMap}`);
      if (!kept.calm) fail('motion comfort not applied to the HUD');
      // ... and two of them do what they say: motion comfort caps a full-screen flash at 20 %, and with left / right
      // inverted a mouse move to the right turns the view to the left (yaw grows). Both are read without waiting on a frame.
      // (the look is not free until the opening fade is over, which takes a few seconds at software-WebGL frame rates)
      await waitFor('the view to take look input after Continue', () => window.G.game.view.lookAllowed === true, STEP_TIMEOUT);
      const effect = await page.evaluate(() => {
        const G = window.G, g = G.game, v = g.view;
        g.redFlash = 1; g.whiteFlash = 1;
        G.ui.frame(g, 0);
        const flash = { hurt: G.ui.vigA, white: G.ui.flA };
        g.redFlash = 0; g.whiteFlash = 0;
        const y0 = v.yaw;
        G.debug.lookDelta(40, 0);
        v.applyLook(g.input, 1 / 60);
        return { flash, turn: Math.atan2(Math.sin(v.yaw - y0), Math.cos(v.yaw - y0)), lookAllowed: v.lookAllowed };
      });
      if (!(effect.flash.hurt > 0.1 && effect.flash.hurt <= 0.2 && effect.flash.white > 0.1 && effect.flash.white <= 0.2)) fail(`motion comfort did not cap the flashes at 0.2: ${JSON.stringify(effect.flash)}`);
      if (!(effect.turn > 0.05)) fail(`inverted left / right did not turn the view the other way: ${JSON.stringify(effect)}`);
      await page.evaluate(() => { window.G.settings.set('hudScale', 1.1); window.G.settings.set('quality', 'high'); });
      // the write is debounced (250 ms), and a software-rendered frame can hold the timer up
      await waitFor('the changed settings to reach localStorage', () => {
        try { return JSON.parse(localStorage.getItem('starseed-isle-settings-v1')).hudScale === 1.1; } catch (e) { return false; }
      }, STEP_TIMEOUT);
      const changed = await settingsNow();
      const want = { ...chosen, hudScale: 1.1, quality: 'high' };
      if (JSON.stringify(Object.entries(changed.stored).sort()) !== JSON.stringify(Object.entries(want).sort())) fail(`settings not saved as expected: ${JSON.stringify(changed.stored)}`);
      if (changed.shadowMap !== 2048) fail(`graphics quality High not applied live: shadow map ${changed.shadowMap}`);
      if (problems.length) fail('errors after changing settings');
      step('stored settings applied (flash cap and inverted look included), changed live and saved');

      // 3. Continue the v8 save of the end of chapter 7 (S-071): Pip stands in his Nook with the Lantern, Under the Roots
      // behind him and the shipped bottle found. v9 keeps every field and makes that bottle number 12 of the chain.
      const ch7 = JSON.parse(await readFile(new URL('./fixtures/saves/v8-ch7.json', import.meta.url), 'utf8'));
      await openGame(ch7);
      if (!(await continueVisible())) fail('Continue is hidden for the v8 save');
      await page.keyboard.press('Enter');
      await waitFor('the Nook after Continue of the v8 save', () => {
        const g = window.G.game;
        return g.state === 'play' && g.realms.id === 'nook' && !g.realms.busy && !g.trans;
      }, STEP_TIMEOUT);
      await page.waitForTimeout(1000);
      const nook = await page.evaluate(() => {
        const g = window.G.game;
        g.save(true);   // what the next Continue reads
        return { S: g.S, saved: JSON.parse(localStorage.getItem('starseed-isle-save-v2')), at: { x: g.player.pos.x, z: g.player.pos.z }, room: g.world.roomAt(g.player.pos.x, g.player.pos.z), modErrs: [...g.modErrs.keys()] };
      });
      const wantFinds = JSON.stringify({ ...JSON.parse(NO_FINDS), bottle: { 'home:12': true } });
      for (const [what, S] of [['in play', nook.S], ['saved again', nook.saved]]) {
        if (S.v !== 9 || JSON.stringify(S.collect) !== wantFinds) fail(`the v8 save was not migrated to v9 (${what}): ${JSON.stringify({ v: S.v, collect: S.collect })}`);
        for (const k of ['seed', 'hp', 'maxHp', 'coins', 'potions', 'swordLevel', 'seeds', 'chests', 'bosses', 'errands', 'shells', 'secrets', 'realm', 'items', 'abilities', 'dungeons']) {
          if (!same(S[k], ch7[k])) fail(`the continued v8 save differs in ${k} (${what}): ${JSON.stringify(S[k])} vs ${JSON.stringify(ch7[k])}`);
        }
        for (const [k, v] of Object.entries(ch7.flags)) if (S.flags[k] !== v) fail(`the continued v8 save lost flag ${k} (${what}): ${JSON.stringify(S.flags[k])}`);
        for (const [k, v] of Object.entries(ch7.quests)) if (S.quests[k] !== v) fail(`the continued v8 save lost quest ${k} (${what}): ${JSON.stringify(S.quests[k])}`);
      }
      if (nook.room < 0 || Math.hypot(nook.at.x - ch7.px, nook.at.z - ch7.pz) > 0.5) fail(`Pip is not where he stood in the Nook: ${JSON.stringify({ at: nook.at, room: nook.room })}, saved at ${ch7.px}, ${ch7.pz}`);
      if (nook.modErrs.length) fail(`module errors in the Nook: ${nook.modErrs.join(', ')}`);
      if (await page.evaluate((k) => localStorage.getItem(k), SAVE_BAK_KEY) !== JSON.stringify(ch7)) fail('Continue of the v8 save did not back its string up untouched first');
      if (problems.length) fail('errors after continuing the v8 save');
      step("v8 save of chapter 7's end continued in Pip's Nook (migrated to v9, backed up), the shipped bottle number 12 of the chain");
    };

    await core();
  } catch (e) {
    for (const p of problems) console.error(`  - ${p}`);
    if (page) {
      const url = shot(), file = fileURLToPath(url);
      await mkdir(new URL('.', url), { recursive: true });
      await page.screenshot({ path: file }).catch(() => {});
      console.error(`[smoke] screenshot: ${file}`);
    }
    throw e;
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.proc.kill();
  }
  step('PASS');
}

const asked = process.argv.slice(2);
const unknown = asked.filter((a) => a !== 'core');
if (unknown.length) {
  console.error(`[smoke] unknown part${unknown.length > 1 ? 's' : ''}: ${unknown.join(' ')}`);
  console.error('usage: node tests/smoke.mjs   (or node tests/smoke.mjs core)');
  process.exit(1);
}
main().catch((e) => {
  console.error(`[smoke] FAIL: ${e.message}`);
  process.exit(1);
});
