#!/usr/bin/env node
// Headless-browser smoke test: serve the repo, boot the game in Chromium (software WebGL via SwiftShader) and check
// it in three parts, each runnable on its own (CI runs them as parallel jobs):
// - core: start a New Game (checking the completion tracker on the pause menu and the map), then continue a valid, a
//   corrupt and a newer-version save from localStorage, the v6 bloomed fixture and the v7-act1 fixture (migrated to v8,
//   backed up first), and a v8 save from a realm this build lacks (Pip at the Tree in home, the realm kept in the save).
//   The same loads carry stored settings (valid, wrong-typed, not JSON at all) and check that they are applied,
//   repaired and saved. Running from the repo registers no service worker. Last, a load with ?noassets=all (every
//   manifest key absent, so every fallback in js/realms/fallbacks.js is in use) boots, starts a New Game and walks until Pip moves (at most 10 s).
// - keys: rebound keys in play, rebinding in Settings with real key presses, and the bindings across a reload.
// - pad: rebound controller buttons (a stubbed standard pad) in play, in the menus and across a reload.
// keys and pad continue a save built from a booted world: on their own they boot the title once to build it; after
// core they reuse the one core built. No part ever requests sw.js (only the Pages build has one; tests/pwa.mjs).
// Fails on any page error, console error or failed request.
// Usage: node tests/smoke.mjs [core] [keys] [pad]   (or `bun run test:smoke -- <part>`); no part runs all three, in
// that order. On failure a screenshot lands in test-results/smoke-<part>-failure.png.
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { LAUNCH, SAVE_BAK_KEY, SAVE_KEY, SETTINGS_KEY, startServer } from './lib/browser.mjs';
const BOOT_TIMEOUT = Number(process.env.SMOKE_BOOT_TIMEOUT || 120_000);
// Starting a session compiles every shader on its first frame; in software WebGL on a two-core runner that frame
// alone takes around 10 s.
const STEP_TIMEOUT = 60_000;
// nolock=1: the game looks by mouse drag instead of capturing the pointer. Headless Chromium keeps feeding mouse
// moves to a page that holds the pointer lock; at software-WebGL frame rates the page cannot drain them and the
// browser process grows by about 100 MB a second until the runner is out of memory.
const QUERY = '?debug=1&nolock=1';
const PARTS = ['core', 'keys', 'pad'];
const shot = (part) => new URL(`../test-results/smoke-${part}-failure.png`, import.meta.url);

let part = null;                                            // the part running now: it names the log lines and the screenshot
const step = (msg) => console.log(`[smoke${part ? ':' + part : ''}] ${msg}`);

async function main(parts) {
  const problems = [];
  const server = await startServer();
  let browser, page, titleAt = 0;
  try {
    browser = await chromium.launch(LAUNCH);
    const fail = (msg) => { throw new Error(msg); };
    // Open the game in a fresh context (its own localStorage). `save` and `settings`, if given, are written to
    // localStorage before any page script runs, so the game boots with exactly those (`settings` may be raw text).
    // `pad`: navigator.getGamepads returns one standard-mapping pad, window.__pad, with no button down. `query`: the URL's
    // query string (QUERY plus anything a load adds).
    const openGame = async (save, settings, pad, query = QUERY) => {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      if (pad) {
        await ctx.addInitScript(() => {
          window.__pad = { connected: true, mapping: 'standard', id: 'smoke test pad', index: 0, timestamp: 0, axes: [0, 0, 0, 0],
            buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
          navigator.getGamepads = () => [window.__pad];
        });
      }
      if (save !== undefined) {
        await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), [SAVE_KEY, JSON.stringify(save)]);
      }
      if (settings !== undefined) {
        await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), [SETTINGS_KEY, typeof settings === 'string' ? settings : JSON.stringify(settings)]);
      }
      if (page) await page.context().close();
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
      titleAt = Date.now();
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

    // shared by the parts
    const closeMenus = () => page.evaluate(() => { window.G.ui.closeMenu(true); return window.G.ui.menu; });
    const free = () => { const G = window.G; return G.game.playing && !G.ui.menu && !G.ui.dlg && G.game.player.grounded; };
    // the save keys and pad continue (and core, as its valid v2 save): one chest open, one boss beaten and its seed
    // placed, a saved position next to the spawn, all from the world on the page now. It is built once per run.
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
      // everything but the errands: their chip and the total are not complete yet; with Clover's done, still not
      await openPause();
      t = await tally('#pause .ptrack');
      if (!t.errands || t.errands.text !== '0/2' || t.errands.full || t.errands.tick || !t.pct || t.pct.full) fail(`pause tracker without the errands: ${JSON.stringify({ errands: t.errands, pct: t.pct })}`);
      await closeMenus();
      await page.evaluate(() => { window.G.game.S.errands.clover = 2; });
      await openPause();
      t = await tally('#pause .ptrack');
      if (!t.errands || t.errands.text !== '1/2' || t.errands.full || t.errands.tick || !t.pct || t.pct.full) fail(`pause tracker with one errand done: ${JSON.stringify({ errands: t.errands, pct: t.pct })}`);
      await closeMenus();
      await page.evaluate(() => { window.G.game.S.errands.ribbit = 2; });
      // both errands done but no plushie bought yet: the Plushies chip and the total are still not complete
      await openPause();
      t = await tally('#pause .ptrack');
      if (!t.plushies || t.plushies.text !== '0/3' || t.plushies.full || t.plushies.tick || !t.pct || t.pct.full) fail(`pause tracker without the plushies: ${JSON.stringify({ plushies: t.plushies, pct: t.pct })}`);
      await closeMenus();
      await page.evaluate(() => { window.G.game.S.plushies = { woods: true, shores: true, peaks: true }; });
      // every plushie bought but no rematch won yet: the Rematches chip and the total are still not complete
      await openPause();
      t = await tally('#pause .ptrack');
      if (!t.rematches || t.rematches.text !== '0/3' || t.rematches.full || t.rematches.tick || !t.pct || t.pct.full) fail(`pause tracker without the rematches: ${JSON.stringify({ rematches: t.rematches, pct: t.pct })}`);
      await closeMenus();
      await page.evaluate(() => { window.G.game.S.rematches = { woods: true, shores: true, peaks: true }; });
      // every rematch won but no landmark keepsake found yet: the Secrets chip and the total are still not complete
      await openPause();
      t = await tally('#pause .ptrack');
      if (!t.secrets || t.secrets.text !== '0/4' || t.secrets.full || t.secrets.tick || !t.pct || t.pct.full) fail(`pause tracker without the secrets: ${JSON.stringify({ secrets: t.secrets, pct: t.pct })}`);
      await closeMenus();
      await page.evaluate(() => { window.G.game.S.secrets = { acorn: true, stone: true, bottle: true, pouch: true }; });
      await openPause();
      t = await tally('#pause .ptrack');
      if (!t.secrets || t.secrets.text !== '4/4') fail(`pause tracker secrets on a finished save: ${JSON.stringify(t.secrets)}`);
      if (!t.errands || t.errands.text !== '2/2') fail(`pause tracker errands on a finished save: ${JSON.stringify(t.errands)}`);
      if (!t.plushies || t.plushies.text !== '3/3') fail(`pause tracker plushies on a finished save: ${JSON.stringify(t.plushies)}`);
      if (!t.rematches || t.rematches.text !== '3/3') fail(`pause tracker rematches on a finished save: ${JSON.stringify(t.rematches)}`);
      for (const [k, v] of Object.entries(t)) if (!v.full || (k !== 'pct' && !v.tick)) fail(`pause tracker ${k} not marked complete: ${JSON.stringify(v)}`);
      if (!t.pct || t.pct.text !== '★ 100%') fail(`pause tracker total on a finished save: ${JSON.stringify(t.pct)}`);
      await closeMenus();
      if (problems.length) fail('errors with the completion tracker');
      step(`completion tracker on the pause menu and the map: 0/${nChests} → 1/${nChests} chests, 1/3 guardians, ${r1}/5 regions, errands 0/2 → 1/2 → 2/2, plushies 0/3 → 3/3, rematches 0/3 → 3/3, secrets 0/4 → 4/4, ✓ and ★ 100% when finished`);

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
      // migrated to v8 on load (MIGRATIONS[2]–[7] in js/save.js): no errand started, no rainbow shell out, no plushie, no
      // rematch won, no keepsake found (all four still in the world); the Woods guardian beaten gives calm:woods and its handover
      const v7flags = JSON.stringify({ 'calm:woods': 1, 'handover:woods': true });
      if (resumed.S.v !== 8 || JSON.stringify(resumed.S.realm) !== '{"id":"home","spawn":null}' || JSON.stringify(resumed.S.items) !== '{}' || JSON.stringify(resumed.S.errands) !== '{}' || JSON.stringify(resumed.S.shells) !== '{}' || JSON.stringify(resumed.S.plushies) !== '{}' || JSON.stringify(resumed.S.rematches) !== '{}' || JSON.stringify(resumed.S.secrets) !== '{}' || JSON.stringify(resumed.S.flags) !== v7flags) fail(`the v2 save was not migrated to v8: ${JSON.stringify({ v: resumed.S.v, realm: resumed.S.realm, items: resumed.S.items, errands: resumed.S.errands, shells: resumed.S.shells, plushies: resumed.S.plushies, rematches: resumed.S.rematches, secrets: resumed.S.secrets, flags: resumed.S.flags })}`);
      if (JSON.parse(await page.evaluate((k) => localStorage.getItem(k), SAVE_BAK_KEY) || 'null')?.v !== 2) fail('Continue of the v2 save did not back it up first');
      if (await page.evaluate(() => [...window.G.game.scenery.secrets.values()].filter((o) => o.shown).length) !== 4) fail('the four landmark keepsakes are not in the world after continuing a save without any found');
      if (await page.evaluate(() => [...window.G.game.scenery.plushies.values()].some((o) => o.visible))) fail('plushies on Miso\'s counter after continuing a save without any');
      if (problems.length) fail('errors after continuing a valid save');
      step('valid v2 save continued (migrated to v8, backed up) with the same chests, bosses, seeds and position');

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

      // 3. Continue a corrupt save: it must still start a playable session. The stored settings are wrong-typed too.
      await openGame({ ...save, chests: null, hp: 'x', bosses: [1], seeds: null, coins: -5, px: 'nope' },
        { quality: 'ultra', sens: 'fast', fovFP: 9999, invertY: 'maybe', musicVol: -3, view: 7 });
      if (!(await continueVisible())) fail('Continue is hidden for a corrupt but recoverable save');
      await page.keyboard.press('Enter');
      await waitFor("G.game.state === 'play' after Continue on a corrupt save", () => window.G.game.state === 'play', STEP_TIMEOUT);
      await page.waitForTimeout(1000);
      const fixed = await page.evaluate(() => window.G.game.S);
      if (!(Number.isFinite(fixed.hp) && fixed.hp >= 1 && fixed.coins === 0 && JSON.stringify(fixed.chests) === '{}')) fail(`corrupt save not normalized: ${JSON.stringify(fixed)}`);
      const repaired = (await settingsNow()).all;
      if (!(repaired.quality === 'auto' && repaired.sens === 1 && repaired.fovFP === 115 && repaired.invertY === false && repaired.musicVol === 0 && repaired.view === 'fp')) {
        fail(`wrong-typed settings not repaired: ${JSON.stringify(repaired)}`);
      }
      if (problems.length) fail('errors after continuing a corrupt save');
      step('corrupt save and wrong-typed settings continued without errors');

      // 4. A save from a newer version is not offered as Continue. Settings that are not JSON at all give the defaults.
      await openGame({ ...save, v: 99 }, '{not json');
      if (await continueVisible()) fail('Continue is shown for a save from a newer version');
      const fresh = (await settingsNow()).all;
      if (!(fresh.quality === 'auto' && fresh.sens === 1 && fresh.invertX === false)) fail(`unreadable settings did not give the defaults: ${JSON.stringify(fresh)}`);
      if (problems.length) fail('errors with a newer-version save');
      step('newer-version save ignored, unreadable settings replaced by the defaults');

      // 4b. The v6 bloomed fixture: Continue migrates it to v8 (S.flags, the bloom kept) and first backs up the v6 string.
      const v6Bloomed = JSON.parse(readFileSync(new URL('./fixtures/saves/v6-bloomed.json', import.meta.url), 'utf8'));
      await openGame(v6Bloomed);
      if (!(await continueVisible())) fail('Continue is hidden for the v6 bloomed fixture');
      await page.keyboard.press('Enter');
      await waitFor("G.game.state === 'play' after Continue on the v6 bloomed fixture", () => window.G.game.state === 'play', STEP_TIMEOUT);
      const bloomed = await page.evaluate((k) => {
        const g = window.G.game, T = g.scenery.greatTree;
        // the bloomed tree: the blossom model when the tree is the GLB pair, else the built canopy's bloom group
        const bloom = T.glb ? (T.glb.b ? T.glb.b.visible && !T.glb.a.visible : null) : T.bloom.visible && !T.canopy.visible;
        return { v: g.S.v, flags: g.S.flags, ending: g.S.ending, bloom, treeSeeds: g.treeSeedsWanted() ? g.treeSeeds.every((m) => m.visible) : null, bak: localStorage.getItem(k) };
      }, SAVE_BAK_KEY);
      if (bloomed.v !== 8 || bloomed.flags.bloom !== true || bloomed.ending !== true) fail(`the v6 bloomed fixture did not migrate to v8 with the bloom flag: ${JSON.stringify(bloomed)}`);
      if (bloomed.bloom === false || (bloomed.bloom === null && bloomed.treeSeeds !== true)) fail(`the Great Tree is not bloomed after continuing the v6 bloomed fixture: ${JSON.stringify(bloomed)}`);
      let bak = null;
      try { bak = JSON.parse(bloomed.bak); } catch (e) { /* reported below */ }
      if (!bak || bak.v !== 6 || bloomed.bak !== JSON.stringify(v6Bloomed)) fail(`the v6 save was not backed up untouched: ${bloomed.bak}`);
      if (problems.length) fail('errors after continuing the v6 bloomed fixture');
      step('v6 bloomed fixture continued: v8, flags.bloom, the tree in bloom, the v6 string backed up');

      // 4c. The v7-act1 fixture (a v7 copy of act1-2seed): Continue migrates it to v8 and first backs up the v7 string.
      const v7Act1 = JSON.parse(readFileSync(new URL('./fixtures/saves/v7-act1.json', import.meta.url), 'utf8'));
      await openGame(v7Act1);
      if (!(await continueVisible())) fail('Continue is hidden for the v7-act1 fixture');
      await page.keyboard.press('Enter');
      await waitFor("G.game.state === 'play' after Continue on the v7-act1 fixture", () => window.G.game.state === 'play', STEP_TIMEOUT);
      const act1 = await page.evaluate((k) => {
        const g = window.G.game;
        return { v: g.S.v, realm: g.S.realm, items: g.S.items, flags: g.S.flags, px: g.S.px, pz: g.S.pz, bak: localStorage.getItem(k) };
      }, SAVE_BAK_KEY);
      if (act1.v !== 8 || JSON.stringify(act1.realm) !== '{"id":"home","spawn":null}' || JSON.stringify(act1.items) !== '{}') fail(`the v7-act1 fixture did not migrate to v8 in home: ${JSON.stringify(act1)}`);
      if (JSON.stringify(act1.flags) !== JSON.stringify(v7Act1.flags)) fail(`the v7-act1 fixture lost its flags: ${JSON.stringify(act1.flags)}`);
      let bak7 = null;
      try { bak7 = JSON.parse(act1.bak); } catch (e) { /* reported below */ }
      if (!bak7 || bak7.v !== 7 || act1.bak !== JSON.stringify(v7Act1)) fail(`the v7 save was not backed up untouched: ${act1.bak}`);
      if (problems.length) fail('errors after continuing the v7-act1 fixture');
      step('v7-act1 fixture continued: v8, in home, flags kept, the v7 string backed up');

      // 4d. A v8 save from a realm this build lacks, with unknown content ids: Continue starts Pip at the Tree in home,
      // and saving keeps the realm, its spot and the unknown ids.
      const future = { ...JSON.parse(readFileSync(new URL('./fixtures/saves/act1-2seed.json', import.meta.url), 'utf8')),
        realm: { id: 'zz_future_realm', spawn: 'dock' }, px: 40, pz: -60,
        items: { zz_future_item: 2 }, quests: { 'zz:future_quest': 3 }, dungeons: { zz_future_dungeon: { keys: 1 } } };
      await openGame(future);
      if (!(await continueVisible())) fail('Continue is hidden for a save from an unknown realm');
      await page.keyboard.press('Enter');
      await waitFor("G.game.state === 'play' after Continue on a save from an unknown realm", () => window.G.game.state === 'play', STEP_TIMEOUT);
      const away = await page.evaluate((k) => {
        const g = window.G.game, W = g.world, p = g.player.pos;
        const atTree = Math.hypot(p.x - W.spawn.x, p.z - W.spawn.z);
        g.save(true);
        const stored = JSON.parse(localStorage.getItem(k));
        return { atTree, S: { realm: g.S.realm, items: g.S.items, quests: g.S.quests, dungeons: g.S.dungeons }, stored: { v: stored.v, realm: stored.realm, px: stored.px, pz: stored.pz, items: stored.items, quests: stored.quests, dungeons: stored.dungeons } };
      }, SAVE_KEY);
      if (!(away.atTree < 1.5)) fail(`Continue in an unknown realm did not start at the Tree: ${JSON.stringify(away)}`);
      const futureKept = { v: 8, realm: future.realm, px: 40, pz: -60, items: future.items, quests: future.quests, dungeons: future.dungeons };
      if (JSON.stringify(away.stored) !== JSON.stringify(futureKept)) fail(`saving rewrote the unknown realm or ids: ${JSON.stringify(away.stored)}`);
      if (problems.length) fail('errors after continuing a save from an unknown realm');
      step('unknown-realm save continued at the Tree in home; the realm, its spot and the unknown ids kept on save');

      // no service worker from the repo: the Pages build would have registered one by 10 s after the title (js/pwa.js)
      await page.waitForTimeout(Math.max(0, 11_000 - (Date.now() - titleAt)));
      const sw = await page.evaluate(async () => ({
        regs: (await navigator.serviceWorker.getRegistrations()).length,
        controlled: !!navigator.serviceWorker.controller,
      }));
      if (sw.regs || sw.controlled || page.context().serviceWorkers().length) fail(`a service worker is registered when running from the repo: ${JSON.stringify(sw)}`);
      if (problems.length) fail('errors while checking for a service worker');
      step('no service worker registered and sw.js never requested');

      // Last, ?noassets=all (S-029b): no manifest file at all, so home runs on its fallbacks. Boot, start a New Game and walk
      // forward for 2 s with no page error, console error or failed request.
      await openGame(undefined, undefined, false, `${QUERY}&noassets=all`);
      const bare = await page.evaluate(() => {
        const M = window.ASSET_MANIFEST, A = window.G.assets;
        return { left: Object.values(M).reduce((n, S) => n + Object.keys(S || {}).length, 0), hidden: A.missing.filter((m) => / \(noassets\)$/.test(m)).length };
      });
      if (bare.left !== 0 || bare.hidden === 0) fail(`?noassets=all left manifest keys in place: ${JSON.stringify(bare)}`);
      await page.keyboard.press('Enter');
      await waitFor("G.game.state === 'play' after Enter on the title (noassets=all)", () => window.G.game.state === 'play', STEP_TIMEOUT);
      // Shellby's intro: page through it with Use (E), as a player does
      await waitFor("Shellby's intro dialogue (noassets=all)", () => !!window.G.ui.dlg, STEP_TIMEOUT);
      for (let t0 = Date.now(); await page.evaluate(() => !!window.G.ui.dlg);) {
        if (Date.now() - t0 > STEP_TIMEOUT) fail('the intro dialogue did not end with ?noassets=all');
        if (problems.length) fail('errors during the intro with ?noassets=all');
        await page.keyboard.press('KeyE');
        await page.waitForTimeout(400);
      }
      await waitFor('free play after the intro (noassets=all)', free, STEP_TIMEOUT);
      const from = await page.evaluate(() => { const p = window.G.game.player.pos; return { x: p.x, z: p.z }; });
      // hold W until Pip has moved, for at most 10 s: software WebGL draws a frame or two a second and the clock clamps
      // each frame's dt, so it is a short walk, and on a slow runner a fixed 2 s could pass without one frame (FPS 0)
      const walkedFrom = () => page.evaluate((a) => { const p = window.G.game.player.pos; return Math.hypot(p.x - a.x, p.z - a.z); }, from);
      const w0 = Date.now();
      let walked = 0;
      await page.keyboard.down('KeyW');
      while (!(walked > 0.05) && Date.now() - w0 < 10_000) { await page.waitForTimeout(250); walked = await walkedFrom(); }
      await page.keyboard.up('KeyW');
      const walkS = ((Date.now() - w0) / 1000).toFixed(1);
      if (!(walked > 0.05)) fail(`Pip did not walk with ?noassets=all (moved ${walked.toFixed(2)} m in ${walkS} s)`);
      if (problems.length) fail('errors while playing with ?noassets=all');
      step(`?noassets=all (${bare.hidden} keys hidden): booted, started a New Game and walked ${walked.toFixed(2)} m in ${walkS} s`);
    };

    const keys = async () => {
      if (!save) { await openGame(); await makeSave(); }
      // 5. Rebound keys. Continue with Hop stored on O: the controls card shows O, O hops and Space no longer does.
      await openGame(save, { v: 1, keys: { jump: 'KeyO' } });
      await page.keyboard.press('Enter');
      await waitFor("G.game.state === 'play' after Continue with rebound keys", () => window.G.game.state === 'play', STEP_TIMEOUT);
      await waitFor('the view to take look input (play is live)', () => window.G.game.view.lookAllowed === true, STEP_TIMEOUT);
      const card = await page.evaluate(() => {
        const ui = window.G.ui;
        ui.openControls(true); ui.controlsCard.setDev('kbm');
        const rows = Object.fromEntries([...ui.controlsCard.grid.querySelectorAll('.crow')].map((r) => [r.querySelector('.k').textContent, r.querySelector('.v').textContent]));
        ui.closeMenu(true);
        return rows;
      });
      if (card.Hop !== 'O') fail(`the controls card does not show Hop on O: ${JSON.stringify(card)}`);
      // count hops (EV.JUMP) and input frames: a software-rendered frame can take a second, so a check waits for frames
      await page.evaluate(() => {
        const I = window.G.input, up = I.update.bind(I);
        window.__jumps = 0; window.__frames = 0;
        window.G.events.on('jump', () => { window.__jumps++; });
        I.update = (dt) => { up(dt); window.__frames++; };
      });
      await waitFor('free play (no menu, no dialogue, Pip on the ground)', free, STEP_TIMEOUT);
      await page.waitForTimeout(500);                         // the 120 ms guard after a closed card, at slow frame rates
      const hops = async (key) => {
        await waitFor('free play before a hop', free, STEP_TIMEOUT);
        const [before, f0] = await page.evaluate(() => [window.__jumps, window.__frames]);
        await page.keyboard.press(key);
        await waitFor('six frames after the key press', (f) => window.__frames >= f + 6, STEP_TIMEOUT, f0);
        return (await page.evaluate(() => window.__jumps)) - before;
      };
      if ((await hops('KeyO')) < 1) fail('O (Hop rebound to O) did not hop');
      if ((await hops('Space')) !== 0) fail('Space still hops after Hop moved to O');
      if (problems.length) fail('errors with rebound keys in play');
      step('stored binding in effect: the controls card shows O, O hops, Space does not');

      // ... rebind with real key presses in Settings → Controls: keys move to the Map row, Enter waits, Esc cancels, P is
      // refused, E (Use's key) swaps Map and Use; then the bindings are saved and come back on the next load
      await page.evaluate(() => { const ui = window.G.ui; ui.openPause(); ui.onPauseChoice(1); ui.settingsCard.setTab('controls'); });
      const focused = () => page.evaluate(() => { const r = document.querySelector('#ui .srow.foc'); return r ? r.dataset.a || r.dataset.k : null; });
      for (let f = await focused(), guard = 0; f !== 'map'; f = await focused()) {
        if (++guard > 40) fail('could not reach the Map key row with the arrow keys');
        await page.keyboard.press('ArrowDown');
        await waitFor('the settings focus to move down', (w) => { const r = document.querySelector('#ui .srow.foc'); return (r ? r.dataset.a || r.dataset.k : null) !== w; }, STEP_TIMEOUT, f);
      }
      const keyRow = () => page.evaluate(() => {
        const r = document.querySelector('#ui .srow[data-k="keys"][data-a="map"]');
        return { key: r.querySelector('kbd').textContent, waiting: r.classList.contains('waiting'), note: r.querySelector('.snote').textContent, keys: window.G.settings.get('keys'), menu: window.G.ui.menu };
      });
      const waitRow = (what, fn) => waitFor(what, fn, STEP_TIMEOUT);
      await page.keyboard.press('Enter');
      await waitRow('the Map row to wait for a key', () => document.querySelector('#ui .srow[data-k="keys"][data-a="map"]').classList.contains('waiting'));
      await page.keyboard.press('Escape');
      let row = await keyRow();
      if (row.waiting || row.key !== 'M' || row.menu !== 'settings' || JSON.stringify(row.keys) !== '{"jump":"KeyO"}') fail(`Esc did not just cancel the rebind: ${JSON.stringify(row)}`);
      await page.keyboard.press('Enter');
      await waitRow('the Map row to wait for a key again', () => document.querySelector('#ui .srow[data-k="keys"][data-a="map"]').classList.contains('waiting'));
      await page.keyboard.press('KeyP');
      row = await keyRow();
      if (!row.waiting || !/stay as they are/.test(row.note) || JSON.stringify(row.keys) !== '{"jump":"KeyO"}') fail(`P (pause) was not refused: ${JSON.stringify(row)}`);
      await page.keyboard.press('KeyE');
      row = await keyRow();
      const swapped = { jump: 'KeyO', interact: 'KeyM', map: 'KeyE' };
      if (row.waiting || row.key !== 'E' || !/Swapped with Use/.test(row.note) || JSON.stringify(row.keys) !== JSON.stringify(swapped)) fail(`E did not swap Map and Use: ${JSON.stringify(row)}`);
      await waitFor('the new bindings to reach localStorage', (k) => {
        try { const v = JSON.parse(localStorage.getItem(k)).keys; return !!v && v.map === 'KeyE'; } catch (e) { return false; }
      }, STEP_TIMEOUT, SETTINGS_KEY);
      const written = (await settingsNow()).stored;
      if (JSON.stringify(written.keys) !== JSON.stringify(swapped)) fail(`rebound keys not saved: ${JSON.stringify(written)}`);
      step('rebound Map to E in Settings with real key presses (Esc cancels, P refused, Use swapped onto M) and saved');

      // the next load with what was saved: the bindings are back, E opens the map, the Controls tab's Reset restores all
      await openGame(save, written);
      if (JSON.stringify(await page.evaluate(() => window.G.settings.get('keys'))) !== JSON.stringify(swapped)) fail('rebound keys did not survive a reload');
      await page.keyboard.press('Enter');
      await waitFor("G.game.state === 'play' after the reload", () => window.G.game.state === 'play', STEP_TIMEOUT);
      await waitFor('the view to take look input after the reload', () => window.G.game.view.lookAllowed === true, STEP_TIMEOUT);
      await waitFor('free play after the reload', () => { const G = window.G; return G.game.playing && !G.ui.menu && !G.ui.dlg; }, STEP_TIMEOUT);
      await page.waitForTimeout(500);
      await page.keyboard.press('KeyE');
      await waitFor('E (Map rebound to E) to open the map', () => window.G.ui.menu === 'map', STEP_TIMEOUT);
      await page.keyboard.press('Escape');
      await waitFor('the map to close', () => !window.G.ui.menu, STEP_TIMEOUT);
      const reset = await page.evaluate(() => {
        const ui = window.G.ui;
        ui.openPause(); ui.onPauseChoice(1); ui.settingsCard.setTab('controls'); ui.settingsCard.resetTab();
        const keys = window.G.settings.get('keys'), map = document.querySelector('#ui .srow[data-k="keys"][data-a="map"] kbd').textContent;
        ui.closeSettings(true);
        return { keys, map };
      });
      if (JSON.stringify(reset.keys) !== '{}' || reset.map !== 'M') fail(`Reset on the Controls tab did not restore the default keys: ${JSON.stringify(reset)}`);
      if (problems.length) fail('errors after rebinding');
      step('rebound keys came back after a reload, worked in play, and Reset restored the defaults');
    };

    const pad = async () => {
      if (!save) { await openGame(); await makeSave(); }
      // 6. Rebound controller buttons with a stubbed standard pad. Continue with Hop on Y and Use on A: the controls card
      // and the key tokens show Y for Hop, Y hops in play and A only uses. A still confirms (dialogue, pause menu), B still
      // goes back, LB / RB still switch tabs and the D-pad still moves the selection. Then rebind with real pad presses in
      // Settings → Controls → Buttons (B and Start cancel the wait, X swaps Hop and Swing), reload, and Reset.
      const remapped = { jump: 3, interact: 0 };
      await openGame(save, { v: 1, pad: remapped }, true);
      await page.keyboard.press('Enter');
      await waitFor("G.game.state === 'play' after Continue with rebound buttons", () => window.G.game.state === 'play', STEP_TIMEOUT);
      await waitFor('the view to take look input (play is live)', () => window.G.game.view.lookAllowed === true, STEP_TIMEOUT);
      await page.evaluate(() => {
        const G = window.G, I = G.input, up = I.update.bind(I);
        window.__jumps = 0; window.__frames = 0; window.__edges = []; window.__medges = [];
        G.events.on('jump', () => { window.__jumps++; });
        I.update = (dt) => { up(dt); window.__frames++; window.__edges.push(...I.actPressed); window.__medges.push(...I.mPressed); };
      });
      const padPress = async (i) => {
        const f0 = await page.evaluate((b) => { window.__pad.buttons[b] = { pressed: true, value: 1 }; return window.__frames; }, i);
        await waitFor(`pad button ${i} held for two frames`, (f) => window.__frames >= f + 2, STEP_TIMEOUT, f0);
        const f1 = await page.evaluate((b) => { window.__pad.buttons[b] = { pressed: false, value: 0 }; return window.__frames; }, i);
        await waitFor(`pad button ${i} released for two frames`, (f) => window.__frames >= f + 2, STEP_TIMEOUT, f1);
      };
      const edgesOf = async (i) => {
        await page.evaluate(() => { window.__edges = []; window.__medges = []; });
        await padPress(i);
        return page.evaluate(() => ({ game: [...new Set(window.__edges)], menu: [...new Set(window.__medges)] }));
      };
      const padCard = await page.evaluate(() => {
        const G = window.G, ui = G.ui;
        ui.openControls(true); ui.controlsCard.setDev('pad');
        const rows = Object.fromEntries([...ui.controlsCard.grid.querySelectorAll('.crow')].map((r) => [r.querySelector('.k').textContent, r.querySelector('.v').textContent]));
        ui.closeMenu(true);
        return rows;
      });
      if (padCard.Hop !== 'Y' || !/^A/.test(padCard['Talk, read, open (look at it first)'])) fail(`the controls card does not show Hop on Y and Use on A: ${JSON.stringify(padCard)}`);
      const advance = async () => {                           // A confirms in dialogue: page through whatever is open
        for (let n = 0; await page.evaluate(() => !!window.G.ui.dlg); n++) {
          if (n > 12) fail('A did not get through the dialogue');
          await padPress(0);
        }
      };
      await waitFor('free play (no menu, no dialogue, Pip on the ground)', free, STEP_TIMEOUT);
      await page.waitForTimeout(500);
      const j0 = await page.evaluate(() => window.__jumps);
      let e = await edgesOf(3);
      if (!e.game.includes('jump') || e.game.includes('interact')) fail(`Y (Hop rebound to Y) did not give a jump edge: ${JSON.stringify(e)}`);
      if (!e.menu.includes('interact')) fail(`Y is not Use for the menus any more: ${JSON.stringify(e)}`);
      await waitFor('Y to hop', (n) => window.__jumps > n, STEP_TIMEOUT, j0);
      // hints, prompts and toasts format {tokens} with the bound buttons (the module the game uses: same URL, same instance)
      const tokens = await page.evaluate(async () => (await import('/js/hud/keys.js')).fmtKeys('{hop} {use} {swing} {roll}', { device: 'pad' }));
      if (tokens !== 'Y A X B') fail(`pad key tokens do not show the bound buttons: ${tokens}`);
      await page.evaluate(() => window.G.ui.say(['Smoke test line one.', 'Smoke test line two.'], { name: 'Smoke' }));
      await advance();
      await waitFor('free play before A', free, STEP_TIMEOUT);
      await page.waitForTimeout(500);
      const j1 = await page.evaluate(() => window.__jumps);
      e = await edgesOf(0);
      if (e.game.includes('jump') || !e.game.includes('interact') || !e.menu.includes('jump')) fail(`A (Use) still hops, or is not Use: ${JSON.stringify(e)}`);
      await advance();                                        // A used something next to Pip: page through it
      await page.waitForTimeout(300);
      if ((await page.evaluate(() => window.__jumps)) !== j1) fail('A still hops after Hop moved to Y');
      if (problems.length) fail('errors with rebound buttons in play');
      step('stored buttons in effect: the controls card shows Y for Hop, Y hops, A uses and still pages through dialogue');

      // View remapped onto A (live, no reload): paging through dialogue with A does not flip the view; A in play does
      await page.evaluate(() => window.G.settings.set('pad', { jump: 3, interact: 7, view: 0 }));
      if (JSON.stringify(await page.evaluate(() => window.G.settings.get('pad'))) !== '{"jump":3,"interact":7,"view":0}') fail('the live View-on-A binding did not take');
      const mode = () => page.evaluate(() => window.G.game.view.mode);
      const m0 = await mode();
      await page.evaluate(() => window.G.ui.say(['Smoke test line three.', 'Smoke test line four.'], { name: 'Smoke' }));
      await advance();
      if ((await mode()) !== m0) fail('paging through dialogue with A also toggled the view (View remapped onto A)');
      await waitFor('free play before A as View', free, STEP_TIMEOUT);
      await page.waitForTimeout(500);
      await padPress(0);
      await waitFor('A (View remapped onto A) to switch the view in play', (m) => window.G.game.view.mode !== m, STEP_TIMEOUT, m0);
      await page.evaluate((p) => window.G.settings.set('pad', p), remapped);
      await page.evaluate((m) => { const v = window.G.game.view; if (v.mode !== m) v.toggleMode(); }, m0);
      await advance();
      if (problems.length) fail('errors with View remapped onto A');
      step('View remapped onto A live: A pages through dialogue without switching the view, and switches it in play');

      // the menus keep the standard layout: Start pauses, D-pad ↓ + A opens Settings, RB / LB switch tabs
      await padPress(9);
      await waitFor('Start to pause', () => window.G.ui.menu === 'pause', STEP_TIMEOUT);
      await padPress(13); await padPress(0);
      await waitFor('D-pad ↓, A to open Settings', () => window.G.ui.menu === 'settings', STEP_TIMEOUT);
      const tab = () => page.evaluate(() => window.G.ui.settingsCard.tab);
      const tab0 = await tab();
      await padPress(5);
      const tab1 = await tab();
      await padPress(4);
      if (tab1 === tab0 || (await tab()) !== tab0) fail(`RB / LB did not switch the Settings tabs: ${tab0} → ${tab1} → ${await tab()}`);
      await page.evaluate(() => { const c = window.G.ui.settingsCard; c.setTab('controls'); c.f = -1; c.mark(); });
      const padRow = () => page.evaluate(() => {
        const r = document.querySelector('#ui .srow[data-k="pad"][data-a="jump"]'), k = r.querySelector('kbd');
        return { key: k.textContent, cls: k.className, waiting: r.classList.contains('waiting'), note: r.querySelector('.snote').textContent, pad: window.G.settings.get('pad'), menu: window.G.ui.menu };
      });
      const padFocus = () => page.evaluate(() => { const r = document.querySelector('#ui .srow.foc'); return r ? r.dataset.k + ':' + r.dataset.a : null; });
      for (let guard = 0; (await padFocus()) !== 'pad:jump'; guard++) {
        if (guard > 14) fail(`the D-pad did not reach the Hop button row: ${await padFocus()}`);
        await padPress(13);
      }
      let pr = await padRow();
      if (pr.key !== 'Y' || pr.cls !== 'kp y') fail(`the Hop button row does not show a yellow Y: ${JSON.stringify(pr)}`);
      await padPress(0);
      if (!(await padRow()).waiting) fail('A on the Hop button row did not wait for a button');
      await padPress(1);
      pr = await padRow();
      if (pr.waiting || pr.menu !== 'settings' || JSON.stringify(pr.pad) !== JSON.stringify(remapped)) fail(`B did not just cancel the wait: ${JSON.stringify(pr)}`);
      await padPress(0); await padPress(9);
      pr = await padRow();
      if (pr.waiting || pr.menu !== 'settings' || JSON.stringify(pr.pad) !== JSON.stringify(remapped)) fail(`Start did not just cancel the wait: ${JSON.stringify(pr)}`);
      await padPress(0); await padPress(2);
      pr = await padRow();
      const padSwapped = { jump: 2, attack: 3, interact: 0 };
      if (pr.waiting || pr.key !== 'X' || pr.cls !== 'kp x' || !/Swapped with Swing, now on Y/.test(pr.note) || JSON.stringify(pr.pad) !== JSON.stringify(padSwapped)) fail(`X did not swap Hop and Swing: ${JSON.stringify(pr)}`);
      // Roll moved off B onto RT (B is nobody's now): waiting on the Hop row, B binds instead of cancelling
      await page.evaluate((p) => window.G.settings.set('pad', p), { ...padSwapped, dash: 7 });
      await padPress(0);
      pr = await padRow();
      if (!pr.waiting || !/Start cancels/.test(pr.note) || /B or Start/.test(pr.note)) fail(`the wait does not say B is free to bind: ${JSON.stringify(pr)}`);
      await padPress(1);
      pr = await padRow();
      if (pr.waiting || pr.key !== 'B' || pr.pad.jump !== 1 || pr.pad.dash !== 7 || pr.menu !== 'settings') fail(`a free B did not bind to Hop: ${JSON.stringify(pr)}`);
      await page.evaluate((p) => window.G.settings.set('pad', p), padSwapped);
      await padPress(1);
      await waitFor('B to go back to the pause menu', () => window.G.ui.menu === 'pause', STEP_TIMEOUT);
      await closeMenus();
      await waitFor('the new buttons to reach localStorage', (k) => {
        try { const v = JSON.parse(localStorage.getItem(k)).pad; return !!v && v.jump === 2; } catch (err) { return false; }
      }, STEP_TIMEOUT, SETTINGS_KEY);
      const writtenPad = (await settingsNow()).stored;
      if (JSON.stringify(writtenPad.pad) !== JSON.stringify(padSwapped)) fail(`rebound buttons not saved: ${JSON.stringify(writtenPad)}`);
      if (problems.length) fail('errors while rebinding buttons');
      step('menus kept A / B / LB / RB / D-pad; rebound Hop to X with real pad presses (B and Start cancel, Swing swapped onto Y; a free B binds) and saved');

      await openGame(save, writtenPad, true);
      // (menu hints name the menus' own buttons, which stay A / B / LB / RB)
      const back = await page.evaluate(async () => ({ pad: window.G.settings.get('pad'), tokens: (await import('/js/hud/keys.js')).fmtKeys('{hop} {swing} {use} · {ok} {back} {tabPrev} {tabNext}', { device: 'pad' }) }));
      if (JSON.stringify(back.pad) !== JSON.stringify(padSwapped) || back.tokens !== 'X Y A · A B LB RB') fail(`rebound buttons did not survive a reload: ${JSON.stringify(back)}`);
      await page.keyboard.press('Enter');
      await waitFor("G.game.state === 'play' after the reload with rebound buttons", () => window.G.game.state === 'play', STEP_TIMEOUT);
      const padReset = await page.evaluate(() => {
        const ui = window.G.ui;
        ui.openPause(); ui.onPauseChoice(1); ui.settingsCard.setTab('controls'); ui.settingsCard.resetTab();
        const pad = window.G.settings.get('pad'), jump = document.querySelector('#ui .srow[data-k="pad"][data-a="jump"] kbd').textContent;
        ui.closeSettings(true);
        return { pad, jump };
      });
      if (JSON.stringify(padReset.pad) !== '{}' || padReset.jump !== 'A') fail(`Reset on the Controls tab did not restore the default buttons: ${JSON.stringify(padReset)}`);
      if (problems.length) fail('errors after rebinding buttons');
      step('rebound buttons came back after a reload, and Reset restored the defaults');
    };

    const run = { core, keys, pad };
    for (const p of parts) { part = p; await run[p](); }
  } catch (e) {
    for (const p of problems) console.error(`  - ${p}`);
    if (page) {
      const url = shot(part || parts[0]), file = fileURLToPath(url);
      await mkdir(new URL('.', url), { recursive: true });
      await page.screenshot({ path: file }).catch(() => {});
      console.error(`[smoke:${part || parts[0]}] screenshot: ${file}`);
    }
    throw e;
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.proc.kill();
  }
  part = null;
  step('PASS');
}

const asked = process.argv.slice(2);
const unknown = asked.filter((a) => !PARTS.includes(a));
if (unknown.length) {
  console.error(`[smoke] unknown part${unknown.length > 1 ? 's' : ''}: ${unknown.join(' ')}`);
  console.error(`usage: node tests/smoke.mjs [${PARTS.join('] [')}]   (no part: all three, in that order)`);
  process.exit(1);
}
main(asked.length ? PARTS.filter((p) => asked.includes(p)) : PARTS).catch((e) => {
  console.error(`[smoke${part ? ':' + part : ''}] FAIL: ${e.message}`);
  process.exit(1);
});
