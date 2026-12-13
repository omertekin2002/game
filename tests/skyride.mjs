// Run with node tests/skyride.mjs. One real WebGL boot, fixed clock. Start
// from a saved game at the bell, then use Playwright's keyboard and pointer.
// The perfect lap uses a scripted stick, with the normal speed limits.
// Garden travel goes through the ticket and portal, never a debug swap.
// Every draw waits for the GPU before the test goes on (gpuDone), and every tap or click waits for the game state it
// needs first (until): software WebGL holds the page still for seconds after a draw, so no step relies on a short timer.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { LAUNCH, SAVE_KEY, STEP_TIMEOUT, startServer, closeBrowser, gpuDone, until } from './lib/browser.mjs';
import { marketBeforeTrip, marketAfterTrip } from './lib/market.mjs';

const server = await startServer();
let browser, page;
const errors = [];
try {
  browser = await chromium.launch(LAUNCH);
  page = await browser.newPage({ viewport: { width: 960, height: 540 }, hasTouch: true });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(server.url + '?debug=1&fixed=1&nolock=1');
  await page.waitForFunction(() => window.G?.game?.state === 'title' && G.ui.titleOn, null, { timeout: 120000 });
  await page.evaluate(async key => {
    const { freshState } = await import('./js/save.js');
    const { BELL } = await import('./js/skyride/course.js');
    const g = G.game;
    G.debug.clock({ manual: true, redraw: false });
    const S = freshState(g.homeSeed);
    Object.assign(S, { introDone: true, controlsSeen: true, controlsV: 2, px: BELL.x, pz: BELL.z + 2.4, coins: 31, waypoint: { x: 27, z: 15 } });
    localStorage.setItem(key, JSON.stringify(S));
    g.continueGame();
  }, SAVE_KEY);
  async function frames(n, draw = false) {
    const out = await page.evaluate(({ n, draw }) => {
      const g = G.game;
      for (let i = 0; i < n; i++) g.runFrame(1 / 60, true, draw && i === n - 1);
      const r = g.skyride, f = r.flight;
      return { flight: !!f, time: f?.time, side: f?.side, up: f?.up, speed: f?.speed, count: f?.score,
        target: g.target?.kind, playing: g.playing, mode: g.view.mode, state: g.state, pos: g.player.pos.toArray(),
        shot: g.view.shotW > 0, sword: g.player.swordPivot.visible, reward: r.nori.reward.visible, menu: g.ui.menu,
        stamp: !document.getElementById('ridehud').hidden, score: g.S.flags['skyride.best'], coins: g.S.coins,
        pass: !!g.S.flags['skyride.pass'], realm: g.world.realm, flags: g.S.flags, concert: g.cloudbell.concert?.time,
        whale: !!g.cloudbell.garden?.whale, credit: !document.getElementById('whale-credit').hidden,
        colliders: g.world.colliders.filter(c => c.kind === 'skybell').length };
    }, { n, draw });
    if (draw) await gpuDone(page);
    return out;
  }
  // the touch Use button, shown in play with this verb (the game sets it each frame from the target or the flight)
  const useShows = (verb) => until(page, (verb) => {
    const t = document.getElementById('touch'), b = t && t.querySelector('.use');
    return !!b && t.style.display !== 'none' && !t.classList.contains('hidden') && !b.classList.contains('off') &&
      b.getAttribute('aria-label') === verb;
  }, verb);
  const tapUse = async (verb) => { await useShows(verb); await page.locator('#touch .use').tap({ timeout: STEP_TIMEOUT }); };
  const key = async (k, n = 1, draw = false) => { await page.keyboard.press(k); return frames(n, draw); };
  const start = await frames(150, true);
  assert.equal(start.target, 'skybell');
  const launch = await key('e', 75, true);
  assert.ok(launch.flight && launch.stamp && launch.shot && !launch.sword);
  await page.keyboard.down('Space');
  await page.keyboard.down('d');
  await page.keyboard.down('w');
  const steering = await frames(184, true);
  assert.ok(steering.speed > 19 && steering.side > 4 && steering.up > 2);
  for (const k of ['Space', 'd', 'w']) await page.keyboard.up(k);
  const paused = await key('p', 2);
  assert.equal(paused.menu, 'pause');
  assert.equal(paused.stamp, false);
  assert.equal((await frames(90)).time, paused.time);
  assert.ok((await key('p', 25)).time > paused.time);
  for (const k of ['v', 'j', 'm', 'l', 'r']) await key(k);
  const landed = await key('e', 60, true);
  assert.ok(landed.playing && landed.sword && !landed.stamp && !landed.shot && !landed.flight);
  assert.deepEqual(landed.pos, start.pos);
  assert.equal(landed.mode, start.mode);
  assert.equal(landed.target, 'skybell');
  assert.equal(landed.score, undefined);
  console.log('PASS keyboard steering, boost, pause, resume, action isolation and early landing');

  // A swap waits for a paint and the asset manifest under the loading card.
  // Let the browser paint while we advance the otherwise manual game clock.
  async function arrive(realm) {
    await page.evaluate(async () => {
      const g = G.game;
      for (let i = 0; i < 250 && (g.realms.busy || g.trans); i++) {
        if (g.trans?.phase === 'hold') await new Promise(r => setTimeout(r, 20));
        else for (let j = 0; j < 10; j++) g.runFrame(1 / 60, true, false);
      }
    });
    const arrived = await frames(75, true);
    assert.equal(arrived.realm, realm);
    assert.ok(arrived.playing);
    assert.equal(arrived.colliders, realm === 'home' ? 1 : 0);
    assert.equal(arrived.coins, 31);
    return arrived;
  }

  const save = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), SAVE_KEY);
  async function quitAndReturn(at = start) {
    await key('p', 2);
    // UI drops ghost clicks on an overlay for its first 350 ms of wall time.
    await until(page, () => G.ui.menu === 'pause' && G.ui.pauseEl.classList.contains('show') && performance.now() - G.ui.pauseEl.shownAt > 350);
    await page.locator('#pause [data-i="6"]').click({ timeout: STEP_TIMEOUT });
    const quit = await frames(80);
    assert.equal(quit.state, 'title');
    assert.ok(!quit.flight && !quit.shot && !quit.stamp && quit.sword);
    const saved = await save();
    assert.equal(saved.realm.id, at.realm);
    assert.equal(saved.px, at.pos[0]);
    assert.equal(saved.pz, at.pos[2]);
    await until(page, () => G.game.state === 'title' && G.ui.titleOn && !G.ui.titleEl.classList.contains('gone') &&
      G.ui.titleEl.querySelector('[data-a="continue"]').style.display !== 'none');
    await page.locator('#title [data-a="continue"]').click({ timeout: STEP_TIMEOUT });
    const back = await arrive(at.realm);
    assert.deepEqual(back.pos, at.pos);
    assert.ok(!back.flight && back.sword);
    assert.equal(back.target, at.target);
    return back;
  }
  await key('e', 625);
  const partial = await quitAndReturn();
  assert.equal(partial.score, undefined);
  assert.equal(partial.pass, false);
  console.log('PASS Save & Quit in flight restores Pip at the bell without awarding a partial lap');

  // Stop at the exact step that judges the last ring, before the glide.
  async function finishLap(steer = false) {
    await page.keyboard.down('Space');
    const result = await page.evaluate(steer => {
      const g = G.game, r = g.skyride, failures = [];
      for (let i = 0; i < 3600 && r.flight && r.flight.next < r.course.gates.length; i++) {
        const f = r.flight, q = r.course.gates[f.next];
        g.input.debugAxis = steer ? { x: q.side - f.side, y: q.up - f.up } : null;
        // Skip most GPU draws, as on a throttled device. Culling must always
        // follow Nori, even with a long gap between render passes.
        g.runFrame(1 / 60, true, i % 600 === 0);
        if (!r.nori.root.visible || r.nori.root.scale.x < 0.99 || g.camera.position.distanceTo(r.nori.root.position) > 20) failures.push(i);
      }
      g.input.debugAxis = null;
      return { failures: failures.slice(0, 5), n: r.flight?.score, next: r.flight?.next, done: r.flight?.done };
    }, steer);
    await gpuDone(page);
    await page.keyboard.up('Space');
    assert.deepEqual(result, { failures: [], n: steer ? 18 : 8, next: 18, done: false });
    const { flags } = await save();
    assert.equal(flags['skyride.best'], result.n);
    assert.equal(flags['skyride.pass'], true);
  }

  await key('e', 46);
  await finishLap();
  const guided = await key('e', 60, true);
  assert.ok(guided.playing && !guided.reward && guided.pass && guided.score === 8);
  assert.equal((await key('e', 2)).menu, 'skyride');
  assert.equal(await page.locator('#sky-ticket .sel').getAttribute('data-trip'), 'gardens');
  assert.ok((await key('Escape', 4)).playing);
  console.log('PASS sightseeing lap, Land immediately after ring 18, ticket and cancel');

  assert.equal((await key('e', 2)).menu, 'skyride');
  await key('ArrowUp', 2);
  assert.ok((await key('Enter', 46)).flight);
  await finishLap(true);
  const best = await quitAndReturn();
  assert.ok(best.reward && best.score === 18 && best.pass);
  console.log('PASS full-boost lap, Save & Quit during glide, score and crown after Continue');

  const market = { page, frames, key, save, quitAndReturn };
  await marketBeforeTrip(market);
  await page.evaluate(([x, , z]) => G.debug.teleport(x, z, Math.PI, 0.14), start.pos);
  assert.equal((await frames(90)).target, 'skybell');

  // Standard controller through the same Gamepad API used on the island.
  const pad = await page.evaluate(() => {
    const g = G.game, input = g.input;
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    const tick = n => { for (let i = 0; i < n; i++) g.runFrame(1 / 60, true, false); };
    const press = k => { buttons[k] = { pressed: true, value: 1 }; tick(2); buttons[k] = { pressed: false, value: 0 }; tick(2); };
    const mock = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], id: 'Ride test', index: 0, timestamp: 0, buttons };
    navigator.getGamepads = () => [mock];
    try {
      tick(2); press(3);
      const menu = g.ui.menu;
      press(12); press(0); tick(46);
      mock.axes[0] = 1; buttons[0] = { pressed: true, value: 1 };
      tick(220);
      const f = g.skyride.flight;
      mock.axes[0] = 0; buttons[0] = { pressed: false, value: 0 };
      tick(2); press(3); tick(55);
      return { menu, steered: f?.side > 4, boosted: f?.speed > 19, landed: g.playing && !g.skyride.flight };
    } finally { delete navigator.getGamepads; input.padPrev = []; input.setDevice('keyboard'); }
  });
  assert.deepEqual(pad, { menu: 'skyride', steered: true, boosted: true, landed: true });
  console.log('PASS gamepad ticket, D-pad, stick, boost and landing');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.touchscreen.tap(188, 390);
  if ((await frames(30)).menu !== 'skyride') {
    await tapUse('Ride');
    await frames(4);
  }
  async function tapTrip(trip) {
    await until(page, () => {
      const o = document.getElementById('sky-ticket');
      return G.ui.menu === 'skyride' && o.classList.contains('show') && performance.now() - o.shownAt > 350;
    });
    await page.locator('#sky-ticket [data-trip="' + trip + '"]').tap({ timeout: STEP_TIMEOUT });
  }
  await tapTrip('circuit');
  assert.ok((await frames(70, true)).flight);
  assert.equal(await page.locator('#touch .jump').getAttribute('aria-label'), 'Hold to boost');
  assert.equal(await page.locator('#touch .use').getAttribute('aria-label'), 'Land');
  await tapUse('Land');
  const again = await frames(60, true);
  assert.ok(again.playing && again.reward && again.score === 18);
  assert.equal(await page.locator('#touch .jump').getAttribute('aria-label'), 'Hop');
  console.log('PASS portrait touch boarding, controls and retained high score');

  await tapUse('Ride');
  await frames(6);
  await tapTrip('gardens');
  const entry = await arrive('cloudbell');
  assert.deepEqual(entry.pos, [0, 8, 29.75]);
  assert.equal(entry.whale, false);
  await page.setViewportSize({ width: 960, height: 540 });
  assert.equal((await key('m', 5, true)).menu, 'map');
  assert.equal(await page.evaluate(() => G.ui.mapEl.querySelector('h2').textContent), 'Cloudbell Gardens');
  await key('Enter', 2);
  await key('Enter', 2);
  assert.deepEqual(await page.evaluate(() => [G.game.S.waypoint, G.game.world.waypoint]), [{ x: 27, z: 15 }, { x: 0, z: 29.8 }]);
  assert.ok((await key('m', 10)).playing);
  console.log('PASS travel to Cloudbell, map and separate markers');

  // Actual player movement across each bridge, with the normal collision,
  // height, target and Use checks. Only reposition between approaches.
  async function approach(x, z, yaw, pitch, distance, target) {
    await page.evaluate(p => G.debug.teleport(...p), [x, z, yaw, pitch]);
    await frames(10);
    await page.keyboard.down('w');
    const walked = await page.evaluate(({ distance, x, z }) => {
      const g = G.game, pos = g.player.pos;
      let minY = pos.y;
      for (let i = 0; i < 490 && Math.hypot(pos.x - x, pos.z - z) < distance; i++) {
        g.runFrame(1 / 60, true, false);
        minY = Math.min(minY, pos.y);
      }
      return { minY, d: Math.hypot(pos.x - x, pos.z - z) };
    }, { distance, x, z });
    await page.keyboard.up('w');
    const stopped = await frames(38, true);
    assert.ok(walked.minY > 7.8 && walked.d >= distance, JSON.stringify({ x, z, walked, pos: stopped.pos }));
    assert.equal(stopped.target, target, JSON.stringify(stopped));
    return stopped;
  }
  const pi = Math.PI;
  await approach(0, 29.75, pi, 0.23, 26.6, 'harp');
  assert.equal((await key('e', 18)).concert, undefined);
  await approach(6, 0, pi / 2, 0.29, 20.95, 'gardenbell');
  const mint = await key('e', 70);
  assert.equal(mint.flags['cloudbell.mint'], true);
  assert.deepEqual((await key('e', 8)).flags, mint.flags);
  const restored = await quitAndReturn(mint);
  assert.ok(restored.flags['cloudbell.mint'] && !restored.whale && restored.reward);
  await approach(0, -6, pi, 0.32, 22.95, 'gardenbell');
  assert.equal((await key('e', 65)).flags['cloudbell.iris'], true);
  await approach(-6, 0, -pi / 2, 0.31, 20.95, 'gardenbell');
  assert.equal((await key('e', 120)).flags['cloudbell.peach'], true);
  console.log('PASS four bridges on foot, early harp, out-of-order and repeated bells, Continue in the gardens');

  await approach(-26.9, 0, pi / 2, 0.23, 23.75, 'harp');
  const song = await key('e', 88, true);
  assert.ok(song.concert > 0 && song.whale && song.shot && song.credit && !song.playing);
  assert.equal((await save()).flags['cloudbell.song'], true);
  const held = await key('p', 2);
  assert.ok(held.menu === 'pause' && !held.credit);
  assert.equal((await frames(90)).concert, held.concert);
  await key('p', 230, true);
  const gift = await frames(360, true);
  assert.ok(gift.playing && gift.whale && !gift.credit && !gift.shot);
  assert.ok((await key('e', 86)).concert > 0);
  const skip = await key('e', 72, true);
  assert.ok(skip.playing && skip.whale && !skip.credit && !skip.shot && skip.reward);
  console.log('PASS Luma, pause, performance, replay and skip');

  await approach(0, 7, 0, 0.1, 23.9, 'portal');
  await key('e', 3);
  const home = await arrive('home');
  assert.ok(home.reward && !home.whale && home.score === 18 && home.flags['cloudbell.song']);
  const saved = await save();
  assert.equal(saved.realm.id, 'home');
  assert.deepEqual(saved.waypoint, { x: 27, z: 15 });
  assert.deepEqual(saved.seeds, { woods: 0, peaks: 0, shores: 0 });
  assert.equal(saved.ending, false);
  console.log('PASS return home, one mooring collider, retained rewards and independent Starseeds');
  await marketAfterTrip(market);
  assert.deepEqual(await page.evaluate(() => [...G.game.modErrs]), []);
  assert.deepEqual(errors, []);
} finally {
  if (browser) await closeBrowser(browser, page);
  server.proc.kill();
}
