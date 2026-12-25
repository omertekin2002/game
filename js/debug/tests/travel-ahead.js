// The first voyage to a land finds its shaders ready (S-087b; part of the `travel` suite, js/debug/tests/travel.js; js/land-ahead.js; the sample and the World from the
// worker alone: tests/land-ahead.test.js).
//   the first voyage in a page (the first test of the suite: its page has never been to Duskwick): the warm-up at the jetty, its slices and what they do to the frames, then
//     the crossing within the 1.5 s that `duskwick`'s 'there and back' holds a warm page to, its World from the worker, no program of a material left to compile
//   where it stops: a land in the fog is never asked for (no file, no World); he walks off while its files come and in the middle of the warm-up; Save & Quit; he sails in the
//     middle. Its bundle is given back, nothing of it is in the scene or in memory, and it goes on from where it was
import { Assets } from '../../assets.js';
import { store } from '../../core.js';
import { SAVE_KEY } from '../../data.js';
import { FAR, NEAR } from '../../land-ahead.js';
import { generateRealm } from '../../realms/index.js';
import { CROSSING } from '../../realms/manager.js';
import { crossing } from './travel-sail.js';

const LAND = 'duskwick', FLAGS = { nellHome: true, jettyOpen: true, ch7: true };
const errs = (game) => JSON.stringify([...game.modErrs]);
const files = () => performance.getEntriesByType('resource').filter((e) => e.name.includes('assets/realms/' + LAND + '/')).length;
/** the flags of a save with Duskwick on the chart, and the way back */
function flags(t) {
  const S = t.game.S, had = Object.fromEntries(Object.keys(FLAGS).map((k) => [k, S.flags[k]]));
  Object.assign(S.flags, FLAGS); t.D.freezeTime(true); t.game.spawnT = 1e9;
  return () => { const F = t.game.S.flags; for (const k in had) if (had[k] === undefined) delete F[k]; else F[k] = had[k]; delete t.game.S.quests['mq-ch8']; t.game.S.travel = {}; t.D.freezeTime(false); };
}
const bollard = (t) => t.game.world.portals.find((q) => q.how === 'sail');
const near = (t, d = 1.3) => { const p = bollard(t); t.D.teleport(p.x - (d > 2 ? 0 : d), p.z - (d > 2 ? d : 0), 0, 0); };
/** frames, and time for what comes of itself between them, until ok(state) → the state then */
async function till(t, ok, ms = 60000) { const t0 = performance.now(); let s; for (;;) { t.frames(1); s = t.D.chart.ahead(); if (ok(s) || performance.now() - t0 > ms) return s; await t.wait(4); } }
const mem = (game) => { const m = game.renderer.info.memory; return { geometries: m.geometries, textures: m.textures, children: game.scene.children.length }; };

export const aheadTests = [
  ['the first voyage to Duskwick in a page: made ready at the jetty between the frames, and within the time of a page that knows it (S-087b)', async (t) => {
    const { game, D } = t, off = flags(t), e0 = errs(game), r = game.renderer, gl = r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
    const soft = /swiftshader|llvmpipe|software/i.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), par = !soft && r.extensions.has('KHR_parallel_shader_compile');
    const fresh = !D.chart.ahead().warmed.includes(LAND), kids = game.scene.children.length, moving = [], still = [];
    try {
      t.ok(!Assets.realms.has(LAND), 'nothing of the land is loaded yet');
      // the game as it is played, where there is a GPU to play it on: each frame's own time, with the warm-up and after it
      let s;
      if (soft) { near(t); s = await till(t, (q) => ['ready', 'done', 'off'].includes(q.state)); } else {
        const t1 = performance.now();
        D.clock({ manual: false });
        try {
          const run = (list, ok) => new Promise((done) => { let last = 0; const t0 = performance.now(); requestAnimationFrame(function f(at) { if (last) list.push(at - last); last = at; if (ok() || performance.now() - t0 > 60000) done(); else requestAnimationFrame(f); }); });
          await run([], () => performance.now() - t1 > 2500);   // (the page has only just started)
          near(t);
          await run(moving, () => ['ready', 'done', 'off'].includes((s = D.chart.ahead()).state));
          await run(still, () => still.length >= 150);
        } finally { D.clock({ manual: true, redraw: !!t.opts.redraw }); }
      }
      const home = (() => { const t0 = performance.now(); generateRealm('home', { seed: 7151 }); return performance.now() - t0; })(), k = Math.max(1, home / 500), slow = (L) => L.filter((ms) => ms > 34 * k).length;   // (this machine against the development laptop, as 'there and back' has it)
      t.note('ahead', { fresh, soft, par, home: +home.toFixed(0), ...s, frames: { n: moving.length, slow: slow(moving), max: +Math.max(0, ...moving).toFixed(1) }, after: { n: still.length, slow: slow(still) } });
      t.eq(s.state, 'ready', 'all is made that is made beside a moving picture');
      t.ok(s.at === s.steps - 1 && s.steps > 60, `${s.at} of ${s.steps} steps: the ground waits for the chart or the card`, s);
      if (fresh && par) t.ok(s.programs >= 8, `${s.programs} programs home has not`);
      t.ok(s.worst <= 24 * k, `the longest slice ${s.worst} ms`, s);   // (12 on the laptop, and as much again for what a cold page or another process adds)
      if (!soft) t.ok(slow(moving) <= slow(still) + Math.ceil(moving.length * 0.02), `${slow(moving)} of ${moving.length} frames over ${(34 * k).toFixed(0)} ms with it, ${slow(still)} of ${still.length} without`, moving.map((ms) => Math.round(ms)));
      t.ok(Math.abs(game.scene.children.length - kids) <= 8 && !game.scene.getObjectByName('fan-cards'), 'nothing of it is in the scene');
      // and he sails
      const M = game.realms, left = []; M.warm = function (...a) { const had = new Set(r.info.programs), out = Object.getPrototypeOf(this).warm.apply(this, a); for (const p of r.info.programs) if (!had.has(p)) left.push(p.cacheKey.slice(0, 40)); return out; };
      let sailed = null; D.chart.sail(LAND).then((v) => { sailed = v; });
      const o = await crossing(t).finally(() => { delete M.warm; }), L = M.last, work = L.ms - (soft ? L.warmMs : 0), most = 1500 * k;
      await t.wait(0);
      t.note('voyage', { card: +o.s.toFixed(2), ...L, left, most: +most.toFixed(0) });
      t.ok(sailed && sailed.ok && M.id === LAND, 'there', sailed);
      t.ok(work <= most, `the page works ${work.toFixed(0)} ms of ${most.toFixed(0)}`, L);
      t.ok(o.s >= CROSSING.min - 0.02 && o.s <= CROSSING.max + L.ms / 1000, `the card is up ${o.s.toFixed(2)} s`);
      if (L.off) t.ok(L.genMs < 150 * k, `its World came from the worker: ${L.genMs} ms to take it in`); else t.note('worker', 'none in time');
      if (par) t.ok(left.filter((q) => !q.startsWith('depth')).length === 0, 'no material\'s program was left to the swap', left);
      t.ok(game.world.constructor.name.length > 0 && typeof game.world.ground(0, 0) === 'number' && game.world.walkable(t.pl.pos.x, t.pl.pos.z, t.pl.pos.y), 'a whole World, and Pip stands in it');
      t.ok(D.chart.ahead().id === null && D.chart.ahead().warmed.includes(LAND), 'done with, once a page', D.chart.ahead());
      t.eq(errs(game), e0, 'no module error');
    } finally { if (game.realms.id !== 'home') await D.realm('home'); off(); }
  }],
  ['where the warm-up stops: the fog, a walk away, Save & Quit, a voyage in its middle; the bundle goes back and it goes on from there (S-087b)', async (t) => {
    const { game, D } = t, A = game.sail.ahead, was = { left: A.left, samples: A.samples }, e0 = errs(game), gone = (what) => t.ok(A.job === null && !Assets.realms.has(LAND) && !Object.keys(Assets.textures).some((k) => k.startsWith(LAND)), what + ': stopped, its bundle given back', [D.chart.ahead(), [...Assets.realms]]);
    let off = flags(t);
    try {
      A.left = {}; A.samples = {};
      // in the fog, on the very head of the jetty
      delete game.S.flags.ch7; near(t); let n = files();
      for (let i = 0; i < 40; i++) { t.frames(1); await t.wait(5); }
      gone('before chapter 7'); t.eq(files(), n, 'and not one of its files asked for');
      game.S.flags.ch7 = true;
      // from the beach on, not from the village
      near(t, FAR + 6); t.frames(30); gone('from the village'); near(t, NEAR + 4); t.frames(30); gone('not yet'); near(t, NEAR - 2); t.frames(30); t.eq(D.chart.ahead().id, LAND, 'from the jetty\'s foot on'); near(t, NEAR + 4); t.frames(30); t.eq(D.chart.ahead().id, LAND, 'a few steps back do not stop it');
      // while the files are under way
      near(t); t.frames(20); t.eq(D.chart.ahead().state, 'files', 'its files are coming'); near(t, FAR + 6); t.frames(20); gone('left while they come'); await t.wait(1500); t.frames(5); gone('and once they are here');
      // in the middle
      near(t); let s = await till(t, (q) => q.state === 'warm' && q.at >= 3); t.ok(s.state === 'warm' && s.at >= 3, 'under way', s);
      const a = mem(game), at = s.at; near(t, FAR + 6); t.frames(20); gone('left in the middle');
      t.ok(A.left[LAND] > 0 && A.left[LAND] <= s.steps - at, 'it knows how much is left', A.left); t.eq(Object.keys(game.renderer.getContext()).filter((k) => /compile|link/.test(k)).length, 0, 'the context has its own methods');
      near(t); s = await till(t, (q) => q.state === 'warm'); t.ok(s.at >= at, `it goes on at ${s.at}, not at 0`, [s, at]);
      // to the title and back
      game.saveAndQuit(); for (let i = 0; i < 300 && game.state !== 'title'; i++) t.frames(1);
      gone('at the title'); off(); game.continueGame(); for (let i = 0; i < 300 && (game.trans || game.state !== 'play'); i++) t.frames(1); off = flags(t);
      // the chart stands still: there the rest is made
      near(t); s = await till(t, (q) => q.state === 'ready'); t.eq(s.state, 'ready', 'but for the ground'); for (let i = 0; i < 30; i++) t.frames(1); t.eq(D.chart.ahead().state, 'ready', 'which waits');
      t.ui.openChart(game.S, 'home'); s = await till(t, (q) => q.state === 'done'); t.eq(s.state, 'done', 'for the chart'); t.ui.closeMenu(true); t.frames(10);
      const b = mem(game); t.ok(Math.abs(a.geometries - b.geometries) <= 4 && Math.abs(a.textures - b.textures) <= 4, 'nothing of it in memory', [a, b]);
      near(t, FAR + 6); t.frames(20); gone('all done, and he walks away'); near(t); t.frames(30); t.eq(D.chart.ahead().id, null, 'once a page');
      // and in the middle of it he sails
      A.left = {}; near(t); s = await till(t, (q) => q.state === 'warm' && q.at >= 2); t.ok(s.state === 'warm' && s.at < s.steps - 1, 'in the middle again', s);
      let sailed = null; D.chart.sail(LAND).then((v) => { sailed = v; }); await crossing(t); await t.wait(0);
      t.ok(sailed && sailed.ok && game.realms.id === LAND && A.job === null && Assets.realms.has(LAND), 'he is there, with the land\'s files', [sailed, D.chart.ahead()]);
      t.eq(A.left[LAND], 0, 'and behind the card it was brought to its end'); t.eq(store.get(SAVE_KEY).realm.id, LAND, 'and so is the save'); t.eq(errs(game), e0, 'no module error');
    } finally { A.stop(); Object.assign(A, was); if (t.ui.menu) t.ui.closeMenu(true); if (game.realms.id !== 'home') await D.realm('home'); off(); }
  }],
];
