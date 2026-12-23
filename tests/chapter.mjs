#!/usr/bin/env node
// Chapter playthroughs from save fixtures (S-030; docs/roadmap/bible/systems.md#test-harness). One ever-growing playthrough
// cannot test the whole game in CI, so each chapter is played from its own start save:
//   node tests/chapter.mjs <id>            one chapter (or `bun run test:chapter <id>`)
//   node tests/chapter.mjs --group <g>     every chapter of CI group g (tests/fixtures/chapters/GROUPS.json), in
//                                          ORDER.json sequence; an empty group prints a note and passes
// `ch0` is tests/playthrough.mjs (home Act I, unchanged), run as a child process with its exit code. Any other id reads
// tests/fixtures/chapters/<id>.json ({ id, start, realm, spawn, steps, expect }; tests/lib/chapters.mjs checks it), puts
// its start save into localStorage before any page script runs (as tests/smoke.mjs does), boots ?debug=1&nolock=1&fixed=1,
// Continues from the title (Enter), takes the manual clock without redraws, goes to `realm` / `spawn`, then runs the steps:
//   talk { npc }            stand in front of the NPC (G.debug.standAt), wait until it is the Use target, press interact,
//                           then confirm every dialogue box (interact presses) until none comes back
//   use { id }              a portal id (W.portals): a walk-in one warps Pip onto it, a `use` one aims at it and presses
//                           interact; either waits for the realm swap, but one that sails (S-068b) for the sea chart, and closes it. Otherwise an interactable: a shell / keepsake /
//                           reason / chest id, or <kind>[:<n>] for sign | door | chest | well | pedestal (G.debug.standAt's nth,
//                           nearest the spawn first); it is aimed at, Used, and its dialogue read through
//   warpTo { anchor }       G.debug.warpTo (a spawn, jetty, npc:<id>, arena:<id>, portal:<id>, a reason or thornvine id)
//   realm { id, spawn }     G.debug.realm
//   killBoss { key }        G.debug.killBoss(key) (the fight, the win and, for a first win, the handover skipped)
//   flag { key, value }     G.debug.flags.set
//   wait { s }              s seconds of sim time through G.debug.advance (no draws)
//   scene.skip              waits for a skippable scene (up to 10 s), skips it, reads any dialogue left through
//   assert { cond }         js/cond.js test on the live save; fails when it does not hold
//   give, tool, sail        fail: not supported yet (out of scope for S-030)
// At the end the game saves and the saved state is compared with `expect` (flags, items, quests, seeds, collect, realm,
// lanterns; tests/lib/chapters.mjs compareExpect), one line per mismatch. Fails on any mismatch, failed step,
// game.modErrs entry, page error, console error or failed request; on failure a screenshot and the step log land in
// test-results/chapter-<id>.png / chapter-<id>.json. On success the end save is written to
// test-results/chapters/<id>-end.json (copy it to tests/fixtures/chapters/<id>-end.json to chain the next chapter).
// One browser per run (Machine invariant): the chapters of a group share it, each in a fresh context; ch0's child runs
// only while this run has no browser open.
import { spawnSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { LAUNCH, SAVE_KEY, root, startServer } from './lib/browser.mjs';
import { NOT_YET, PLAYTHROUGH, compareExpect, groupChapters, loadSpec, loadStart } from './lib/chapters.mjs';

const BOOT_TIMEOUT = Number(process.env.SMOKE_BOOT_TIMEOUT || 120_000);
const STEP_TIMEOUT = Number(process.env.CHAPTER_STEP_TIMEOUT || 5 * 60_000);   // one step, wall clock
const QUERY = '?debug=1&nolock=1&fixed=1';
const STEP = 1 / 60;
const OUT = new URL('../test-results/', import.meta.url);

const T0 = Date.now();
const log = (msg) => console.log(`[chapter] ${((Date.now() - T0) / 1000).toFixed(0).padStart(4)} s  ${msg}`);

/** the steps, run in the page. Each returns { ok, msg?, data? }. Everything goes through G.debug and the real frame
 *  loop (game.runFrame) under the manual clock; presses go through the input layer (G.debug.press) */
async function pageStep([s, STEP]) {
  const G = window.G, game = G.game, D = G.debug, ui = G.ui;
  const frame = (n = 1) => { for (let i = 0; i < n; i++) game.runFrame(STEP, true, false); };
  const until = (cond, sec) => { const max = Math.ceil(sec * 60); for (let i = 0; i < max; i++) { if (cond()) return true; frame(1); } return !!cond(); };
  const fail = (msg, data) => ({ ok: false, msg, data });
  const pressUse = (k = 6) => { D.press('interact', 0); frame(k); };
  /** confirm every dialogue box until none opens again within 20 frames → boxes confirmed */
  const readThrough = () => {
    let n = 0;
    for (let i = 0; i < 400; i++) {
      if (ui.dlg) { pressUse(6); n++; continue; }
      if (!until(() => ui.dlg, 20 / 60)) return n;
    }
    throw new Error('dialogue did not end after 400 presses');
  };
  /** the realm swap under way (if any) to its end: frames while it fades, yields while it holds (generation is async) */
  const swapDone = async () => {
    for (let i = 0; game.realms.busy && i < 20000; i++) {
      if (game.trans && game.trans.phase !== 'hold') frame(1);
      else await new Promise((r) => setTimeout(r, 0));
    }
    if (game.realms.busy) throw new Error('the realm swap did not finish');
    frame(2);
  };
  const where = () => ({ realm: game.realms.id, pos: game.player.pos.toArray().map((v) => +v.toFixed(2)) });

  switch (s.do) {
    case 'talk': {
      if (!D.standAt(s.npc)) return fail(`no NPC ${s.npc} to stand at here`, where());
      frame(1);   // the target picked after the teleport, not the one cached from before it
      if (!until(() => game.target && game.target.o && game.target.o.id === s.npc, 2)) return fail(`${s.npc} did not become the Use target`, { target: D.target(), ...where() });
      pressUse(1);
      if (!until(() => ui.dlg, 2)) return fail(`talking to ${s.npc} opened no dialogue`, where());
      return { ok: true, data: { boxes: readThrough() } };
    }
    case 'use': {
      const W = game.world, p = (W.portals || []).find((q) => q.id === s.id);
      if (p) {
        const row = D.portals.list().find((q) => q.id === s.id);
        if (!row || row.state !== 'open') return fail(`portal ${s.id} is ${row ? row.state : 'missing'}`, row);
        if (p.how === 'walk' || p.how === 'climb') D.warp(p.x, p.z);
        else {
          let stood = false;
          for (let k = 0; k < 72 && !stood; k++) {   // (farther out where the thing itself is wide: the stair's well, S-068a)
            const a = (k / 24) * Math.PI * 2, r = [1.2, 1.6, 2][Math.floor(k / 24)], x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
            if (!W.walkable(x, z)) continue;
            D.teleport(x, z, Math.atan2(p.x - x, p.z - z), 0);
            D.aimAt(p.x, (p.y ?? W.ground(p.x, p.z)) + (p.aim ?? 1.1), p.z);
            stood = until(() => game.target && game.target.o === p, 0.5);
          }
          if (!stood) return fail(`portal ${s.id} never became the Use target`, where());
          pressUse(1);
        }
        if (p.how === 'sail') {
          if (!until(() => ui.menu === 'chart', 2)) return fail(`portal ${s.id} opened no chart (menu: ${ui.menu})`, where());
          const nodes = ui.sailChart.view.nodes.map((n) => n.id + ' ' + n.state);
          ui.closeMenu(); frame(2);
          return { ok: true, data: { chart: nodes } };
        }
        const from = game.realms.id;
        if (!until(() => game.realms.busy, 5)) return fail(`portal ${s.id} did not take Pip through (refuse: ${game.realms.refuse()})`, where());
        await swapDone();
        return { ok: true, data: { from, to: game.realms.id } };
      }
      const W2 = game.world, idx = (list) => (list || []).findIndex((q) => q.id === s.id);
      let args = null;
      if (idx(W2.shells) >= 0) args = ['shell', idx(W2.shells)];
      else if (idx(W2.secrets) >= 0) args = ['secret', idx(W2.secrets)];
      else if (idx(W2.reasons) >= 0) args = ['reason', s.id];
      else if ((W2.interact || []).some((q) => q.kind === 'chest' && q.chest.id === s.id)) {   // a chest by its id ('under_roots:r5:$1', S-068a): standAt counts the shut ones from the spawn
        const far = (q) => Math.hypot(q.x - W2.spawn.x, q.z - W2.spawn.z);
        args = ['chest', W2.interact.filter((q) => q.kind === 'chest' && !game.S.chests[q.chest.id]).sort((a, b) => far(a) - far(b)).findIndex((q) => q.chest.id === s.id)];
        if (args[1] < 0) return fail(`use: chest ${s.id} is open already`, where());
      } else { const m = /^(sign|door|chest|well|pedestal)(?::(\d+))?$/.exec(s.id); if (m) args = [m[1], Number(m[2] || 0)]; }
      if (!args) return fail(`use: ${s.id} is no portal or interactable here`, where());
      const st = D.standAt(...args);
      if (!st) return fail(`use: found no spot in front of ${s.id}`, where());
      // the target picked after the teleport must be this very thing (a frame first: the one cached from before the
      // teleport would take the press): an id'd one by its id, a <kind>:<n> by its kind and the point standAt aimed at
      const isIt = (t) => t && (typeof args[1] === 'string' || args[0] === 'shell' || args[0] === 'secret'
        ? t.o && t.o.id === s.id
        : (t.kind === args[0] || (t.kind === 'portal' && t.o && t.o.how === 'use')) && Math.abs(t.x - st.point[0]) < 0.01 && Math.abs(t.z - st.point[2]) < 0.01);
      frame(1);
      if (!until(() => isIt(game.target), 2)) return fail(`use: ${s.id} did not become the Use target`, { target: D.target(), ...where() });
      pressUse(2);
      if (args[0] === 'chest') frame(40);   // (its lid's beat, 0.42 s, comes before what it says: S-068a, the Lantern's)
      const boxes = readThrough();
      if (game.realms.busy) await swapDone();
      return { ok: true, data: { target: s.id, boxes } };
    }
    case 'warpTo': {
      const r = D.warpTo(s.anchor);
      if (!r) return fail(`no anchor ${s.anchor} in ${game.realms.id}`);
      frame(2);
      return { ok: true, data: r };
    }
    case 'realm': {
      const r = await D.realm(s.id, s.spawn ?? null);
      if (!r || r.ok === false || game.realms.id !== s.id) return fail(`could not enter ${s.id}: ${r && r.why}`);
      frame(2);
      return { ok: true, data: { ms: r.ms } };
    }
    case 'killBoss': return D.killBoss(s.key) ? { ok: true, data: where() } : fail(`killBoss(${s.key}) beat no guardian`, { fight: game.fight && game.fight.id });
    case 'flag': {
      const v = D.flags.set(s.key, s.value);
      return v === false ? fail(`flag ${s.key} = ${JSON.stringify(s.value)} was refused`) : { ok: true };
    }
    case 'wait': D.advance(Math.round(s.s * 60), STEP, { render: false }); return { ok: true };
    case 'scene.skip': {
      if (!until(() => game.cutscene && game.cutscene.type === 'scene' && typeof game.skipScene === 'function', 10)) return fail('no skippable scene started within 10 s', { queue: D.scene.queue() });
      const id = game.cutscene.id;
      D.scene.skip();
      frame(2);
      return { ok: true, data: { scene: id, boxes: readThrough() } };
    }
    case 'assert': {
      const { test } = await import('/js/cond.js');
      return test(game.S, s.cond, game.talkCtx()) ? { ok: true } : fail(`assert ${JSON.stringify(s.cond)} does not hold`);
    }
    default: return fail(`unknown verb ${s.do}`);
  }
}

/** the end state `expect` is compared with: the game saves first; items and quests are read for the ids `expect` names */
async function pageEnd([want, SAVE_KEY]) {
  const game = window.G.game;
  game.save(true);
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  const [{ lanterns }, items, { stepOf }] = await Promise.all([import('/js/cond.js'), import('/js/items.js'), import('/js/quests.js')]);
  const S = game.S, ids = (k) => Object.keys((want && want[k]) || {});
  return {
    saved,
    got: {
      flags: saved.flags, seeds: saved.seeds, collect: saved.collect, realm: saved.realm, lanterns: lanterns(S),
      items: Object.fromEntries(ids('items').map((id) => [id, items.count(S, id)])),
      quests: Object.fromEntries(ids('quests').map((id) => [id, stepOf(S, id) ?? null])),
    },
  };
}

/** play chapter `id` in a fresh context of `browser` → true when it passed */
async function playChapter(browser, server, id) {
  const spec = loadSpec(id), start = loadStart(spec);
  const problems = [], steps = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), [SAVE_KEY, JSON.stringify(start)]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.stack || e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console.error: ${m.text()}`); });
  page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()} (${r.failure()?.errorText})`));
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`); });
  const check = (what) => { if (problems.length) throw new Error(`errors ${what}:\n  ${problems.join('\n  ')}`); };
  const modErrs = () => page.evaluate(() => [...window.G.game.modErrs].map(([k, v]) => `${k}: ${v && v.message ? v.message : JSON.stringify(v)}`));
  const waitFor = async (what, fn, timeout) => {
    const s0 = Date.now();
    for (;;) {
      check(`while waiting for ${what}`);
      if (await page.evaluate(fn).catch(() => false)) return Date.now() - s0;
      if (Date.now() - s0 > timeout) throw new Error(`timed out after ${timeout} ms waiting for ${what}`);
      await new Promise((r) => setTimeout(r, 200));
    }
  };
  let ok = false, diff = [];
  const t1 = Date.now();
  try {
    log(`${id}: open ${server.url}${QUERY} with ${spec.start}`);
    await page.goto(`${server.url}${QUERY}`, { waitUntil: 'load', timeout: BOOT_TIMEOUT });
    const ms = await waitFor('boot to the title', () => {
      const G = window.G, loading = document.getElementById('loading');
      return !!(G && G.world && G.game && G.game.state === 'title' && G.debug && (!loading || loading.classList.contains('gone')));
    }, BOOT_TIMEOUT);
    log(`${id}: booted to the title in ${ms} ms`);
    const cont = await page.evaluate(() => { const b = document.querySelector('[data-a="continue"]'); return !!b && b.style.display !== 'none'; });
    if (!cont) throw new Error(`Continue is not offered for ${spec.start}`);
    await page.locator('#game').focus();
    await page.keyboard.press('Enter');
    // ?fixed=1: the manual clock runs no frames on its own, so the title reads the press (and the session starts) in the
    // frames run here
    await waitFor("G.game.state === 'play' after Continue", () => { const g = window.G.game; for (let i = 0; i < 10 && g.state !== 'play'; i++) g.runFrame(1 / 60, true, false); return g.state === 'play'; }, 60_000);
    // the manual clock without redraws (only the frames run here, none drawn but the screenshot's), a fixed seed; then the
    // session's fade in, any swap into the saved realm and any greeting run out
    const settled = await page.evaluate(async (STEP) => {
      const G = window.G, game = G.game, D = G.debug, ui = G.ui;
      D.clock({ manual: true, redraw: false }); D.seed(1);
      for (let i = 0; i < 20000; i++) {
        if (game.trans && game.trans.phase === 'hold') { await new Promise((r) => setTimeout(r, 0)); continue; }
        if (ui.dlg) { D.press('interact', 0); for (let k = 0; k < 6; k++) game.runFrame(STEP, true, false); continue; }
        if (!game.trans && !game.realms.busy && !game.realms.saveHold && !ui.menu && game.playing) return { realm: game.realms.id, frames: i };
        game.runFrame(STEP, true, false);
      }
      return null;
    }, STEP);
    if (!settled) throw new Error('the session did not settle into free play after Continue');
    check('after Continue');
    log(`${id}: continued in ${settled.realm}`);
    // the spec's start place
    const startAt = spec.realm !== settled.realm || spec.spawn
      ? (spec.realm !== settled.realm ? { do: 'realm', id: spec.realm, spawn: spec.spawn ?? null } : { do: 'warpTo', anchor: spec.spawn })
      : null;
    const all = (startAt ? [{ ...startAt, start: true }] : []).concat(spec.steps);
    for (const [i, s] of all.entries()) {
      const label = s.start ? `start: ${s.do} ${s.id || s.anchor}` : `step ${i - (startAt ? 1 : 0) + 1}/${spec.steps.length}: ${JSON.stringify(s)}`;
      if (Object.hasOwn(NOT_YET, s.do)) { steps.push({ step: s, ok: false, msg: NOT_YET[s.do] }); throw new Error(`${label}: ${NOT_YET[s.do]}`); }
      const s1 = Date.now();
      let timer;
      const r = await Promise.race([
        page.evaluate(pageStep, [s, STEP]),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label}: did not finish within ${STEP_TIMEOUT} ms`)), STEP_TIMEOUT); }),
      ]).finally(() => clearTimeout(timer));
      steps.push({ step: s, ...r, ms: Date.now() - s1 });
      if (!r.ok) throw new Error(`${label} failed: ${r.msg}${r.data ? ` ${JSON.stringify(r.data)}` : ''}`);
      check(`in ${label}`);
      const errs = await modErrs();
      if (errs.length) throw new Error(`module errors after ${label}:\n  ${errs.join('\n  ')}`);
      log(`${id}: ${label} ok (${Date.now() - s1} ms)${r.data ? ` ${JSON.stringify(r.data)}` : ''}`);
    }
    const end = await page.evaluate(pageEnd, [spec.expect, SAVE_KEY]);
    check('at the end');
    diff = compareExpect(spec.expect, end.got);
    if (diff.length) throw new Error(`the end state differs from expect:\n  ${diff.join('\n  ')}`);
    const dir = new URL('chapters/', OUT);
    await mkdir(dir, { recursive: true });
    await writeFile(fileURLToPath(new URL(`${id}-end.json`, dir)), JSON.stringify(end.saved, null, 2) + '\n');
    ok = true;
    log(`${id}: PASS in ${((Date.now() - t1) / 1000).toFixed(0)} s (${spec.steps.length} steps, expect holds); end save in test-results/chapters/${id}-end.json`);
  } catch (e) {
    console.error(`[chapter] ${id}: FAIL: ${e.message}`);
    await mkdir(OUT, { recursive: true });
    await writeFile(fileURLToPath(new URL(`chapter-${id}.json`, OUT)), JSON.stringify({ id, error: e.message, diff, steps, problems }, null, 1));
    await page.screenshot({ path: fileURLToPath(new URL(`chapter-${id}.png`, OUT)) }).catch(() => {});
    console.log(`[chapter] the step log and a screenshot in test-results/chapter-${id}.*`);
  } finally {
    await ctx.close();
  }
  return ok;
}

/** ch0: tests/playthrough.mjs as it is → passed */
function playthrough() {
  log(`${PLAYTHROUGH}: tests/playthrough.mjs`);
  const r = spawnSync(process.execPath, ['tests/playthrough.mjs'], { cwd: root, stdio: 'inherit' });
  log(`${PLAYTHROUGH}: ${r.status === 0 ? 'PASS' : `FAIL (exit ${r.status ?? r.signal})`}`);
  return r.status === 0;
}

async function main() {
  const args = process.argv.slice(2);
  let ids;
  if (args[0] === '--group') {
    if (args.length !== 2) throw new Error('usage: node tests/chapter.mjs --group <group>');
    ids = groupChapters(args[1]);
    if (!ids.length) { log(`group ${args[1]}: no chapters yet (tests/fixtures/chapters/GROUPS.json); nothing to run`); return 0; }
    log(`group ${args[1]}: ${ids.join(', ')}`);
  } else {
    if (args.length !== 1 || args[0].startsWith('-')) throw new Error('usage: node tests/chapter.mjs <id> | --group <group>');
    ids = args;
  }
  for (const id of ids) if (id !== PLAYTHROUGH) loadSpec(id);   // every spec well formed before anything runs
  const results = [];
  let server = null, browser = null;
  try {
    for (const id of ids) {
      if (id === PLAYTHROUGH) {
        if (browser) { await browser.close(); browser = null; }   // one browser at a time: the child launches its own
        results.push([id, playthrough()]);
        continue;
      }
      if (!server) server = await startServer();
      // imported here, not at the top: an empty group's CI job runs without the dependencies installed
      if (!browser) browser = await (await import('playwright')).chromium.launch(LAUNCH);
      results.push([id, await playChapter(browser, server, id)]);
    }
  } finally {
    if (browser) await browser.close();
    if (server) server.proc.kill();
  }
  const failed = results.filter(([, ok]) => !ok).map(([id]) => id);
  log(`${results.length - failed.length} of ${results.length} chapter(s) passed${failed.length ? `; failed: ${failed.join(', ')}` : ''}`);
  return failed.length ? 1 : 0;
}

main().then((code) => process.exit(code), (e) => { console.error(`[chapter] ${e.message}`); process.exit(1); });
