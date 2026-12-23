// The `collect` in-page suite: the collectible kinds in the world and on the screen (registered by js/debug/tests.js; only
// loaded with ?debug=1). CI runs it at 1920x1080 and on a portrait phone, 390x844. The pure rules are tests/collect.test.js.
// S-072, heart petals and up to 14 hearts:
//   rows of hearts     3, 8, 7, 8 and 14 of them: seven to a row (four on a narrow window), the counters under the last row
//   the top row's fit  every screen from 568 px up: hearts, ring and counters clear of the compass and the minimap
//   the audit          14 hearts, and 13 with the petal ring, with the tool slot and a real boss fight's bar
//   the ring           hidden, then one to five petals, right of the last heart in its row
//   a petal in the world   chime and glint once per approach, walked into: the box, the count, the save; gone for good
//   what holds it      a menu, a line, a hop, a wrong height, `off`; a realm swap takes it away
//   six petals         "Heart petal 3/6", the sixth a whole heart, the seventh 1/6 again
//   quit at its box    Continue: his, once, and no box
//   beats in turn      petals from an activity's effects wait for the open line and show one after another
// S-074, the Field Notes' Completion tab (the counting is tests/completion-v2.test.js):
//   keyboard and pad   {tabNext} to it, its groups and rows, {ok} folds a land; nothing is saved
//   touch              taps on the tab, a heading and a row, with nothing in the way; every row has its picture
//   the audit          the tab folded, unfolded and on a row, the strip on the card whichever tab is open
//   the keys           a chest, a pouch, a visit and a dungeon's chest count as the game saves them; the tracker's percentage
import { SAVE_KEY } from '../../data.js';
import { store } from '../../core.js';
import { EV } from '../../events.js';
import { apply } from '../../cond.js';
import { PETALS, count, petalsHeld } from '../../content/collect.js';
import { PETAL } from '../../collect-mod.js';
import { Pickup } from '../../entities.js';
import { audit } from '../../hud/hud.js';
import { hud as TH } from '../../tune.js';
import { t as text } from '../../text/index.js';
import { HEART_COLS, HEART_COLS_NARROW, ringAt, topFit } from '../../ui.js';
import { completionV2 } from '../../completion.js';
import { REALMS } from '../../realms/index.js';
import { STATS } from '../../realms/stats.js';
import { cellStyle, sheetReady } from '../../hud/icons.js';
import { COLLECT_CELLS } from '../../realms/fallbacks.js';
import { Assets } from '../../assets.js';

const FIX = {};
/** a save fixture by name (fetched once from the served repo) → a fresh copy */
async function fixture(name) {
  if (!FIX[name]) FIX[name] = await (await fetch(new URL('../../../tests/fixtures/saves/' + name + '.json', import.meta.url))).json();
  return structuredClone(FIX[name]);
}
/** Continue `obj` and run the session's fade and greeting out */
function load(t, obj) {
  const { D, game } = t;
  D.loadSave(obj);
  for (let i = 0; i < 200 && (game.trans || game.ui.dlg || game.ui.menu); i++) { if (game.ui.dlg) t.dlgDone(); if (game.ui.menu === 'controls') game.ui.closeControls(); t.frames(3); }
  t.clearEnemies(); t.resetPlayer();
  game.ui.coach.stop(); game.ui.coach.hints.length = 0; game.ui.feed.clear(); game.ui.notices.reset();
  t.frames(2);
}
/** a save early on, with three hearts and no petals */
const fresh = async (t) => { load(t, await fixture('act1-fresh')); t.D.setTime(12); t.D.freezeTime(true); t.D.freezeAI(true); return t.game.S; };
const box = (e) => e.getBoundingClientRect();
const inter = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const feedLines = (game) => game.ui.feed.lines.filter((l) => !l.out).map((l) => l.txt.textContent);
/** n hearts (all full) and k petals toward the next */
function hearts(t, n, k = 0) {
  const S = t.game.S;
  S.maxHp = S.hp = n * 2;
  S.collect.petal = Object.fromEntries(PETALS.slice(0, k).map((key) => [key, true]));
  t.frames(2);
  still(t.game.ui);
}
/** the pops of the ring and the hearts, finished (they are drawn bigger meanwhile) */
const still = (ui) => { for (const e of [ui.petalRing, ...ui.hearts.children]) for (const a of e.getAnimations()) if (a.effect.getTiming().iterations !== Infinity) a.finish(); };
/** the hearts on the screen, row by row from the top: how many in each */
function rows(ui) {
  const out = new Map();
  for (const e of ui.hearts.children) { const y = Math.round(box(e).top); out.set(y, (out.get(y) || 0) + 1); }
  return [...out.entries()].sort((a, b) => a[0] - b[0]).map((r) => r[1]);
}
const chunks = (n, c) => Array.from({ length: Math.ceil(n / c) }, (_, i) => Math.min(c, n - i * c));
/** a straight open walk of `len` m on level ground near the plaza → { x, z, yaw } with its unit way dx, dz */
function lane(t, len = 16) {
  const W = t.game.world;
  for (let r = 6; r < 70; r += 4) for (let a = 0; a < 24; a++) {
    const x = Math.sin((a / 24) * Math.PI * 2) * r, z = Math.cos((a / 24) * Math.PI * 2) * r;
    for (let b = 0; b < 12; b++) {
      const yaw = (b / 12) * Math.PI * 2, dx = Math.sin(yaw), dz = Math.cos(yaw);
      let ok = true;
      for (let d = -1; ok && d <= len; d += 0.5) for (const s of [-0.8, 0, 0.8]) {
        const px = x + dx * d + dz * s, pz = z + dz * d - dx * s;
        if (!W.walkable(px, pz) || Math.abs(W.ground(px, pz) - W.ground(x, z)) > 0.5 || W.interact.some((o) => Math.hypot(o.x - px, o.z - pz) < 3)) { ok = false; break; }
      }
      if (ok) return { x, z, yaw, dx, dz };
    }
  }
  return null;
}
/** a petal record `d` m along lane L, in the world's list → the record */
function put(t, L, d, key = PETALS[0], o = {}) {
  const rec = { kind: 'petal', key, x: L.x + L.dx * d, z: L.z + L.dz * d, ...o };
  t.game.world.pickups.push(rec);
  t.frames(2);
  return rec;
}
const petalOf = (game, rec) => game.pickups.find((p) => p.alive && p.rec === rec) || null;
/** stand Pip d m along lane L, looking along it */
const at = (t, L, d) => { t.D.teleport(L.x + L.dx * d, L.z + L.dz * d, L.yaw, 0); t.frames(2); };
/** fn() run, the sounds and the additive sparks it made → { sounds: [{ n, x, z }], sparks: [the particle as spawned] } */
function listen(t, fn) {
  const A = t.G.audio, P = t.game.fx.add, sf = A.sfx, sp = P.spawn, sounds = [], sparks = [];
  A.sfx = function (n, o) { sounds.push({ n, x: o && o.x, z: o && o.z }); return sf.call(this, n, o); };
  P.spawn = function (o) { sparks.push({ x: o.x, y: o.y, z: o.z, color: o.color, size: o.size }); return sp.call(this, o); };
  try { fn(); } finally { A.sfx = sf; P.spawn = sp; }
  return { sounds, sparks };
}
const chimes = (r) => r.sounds.filter((s) => s.n === 'petalChime');
const glints = (r) => r.sparks.filter((s) => s.color === PETAL.color);

// ---- the Completion tab
/** the end of chapter 7, standing on the plaza: some of everything found */
const ch7 = async (t) => { load(t, { ...(await fixture('v8-ch7')), realm: { id: 'home', spawn: null }, px: null, pz: null }); return t.game.S; };
const tally = (S) => completionV2(S, STATS, REALMS);
/** the list as the player reads it → { total, groups: [{ id, title, share, sub, open, rows: { Chests: '8/19' } }] } */
function readTab(ui) {
  const L = ui.journalEl.querySelector('.jlist'), groups = [], tx = (e, s) => (e.querySelector(s) || { textContent: '' }).textContent;
  for (const e of L.querySelectorAll('.jrow')) {
    if (e.dataset.g) groups.push({ id: e.dataset.g, title: tx(e, '.jtt'), share: tx(e, '.jcn').replace(/[▾▸]/, ''), sub: tx(e, '.jist'), open: e.getAttribute('aria-expanded') === 'true', rows: {} });
    else groups[groups.length - 1].rows[tx(e, '.jtt')] = tx(e, '.jcn');
  }
  return { total: tx(L, '.jbcount'), groups };
}
/** open the Field Notes on Completion */
function openTab(t) { t.D.press('journal', 0); t.frames(2); t.game.ui.journal.setTab('completion'); t.frames(1); return readTab(t.game.ui); }
/** unfold every group */
const openRows = (ui, J) => { J.setTab('completion'); for (const g of readTab(ui).groups) if (!g.open) heading(ui, g.id).click(); };
const heading = (ui, id) => ui.journalEl.querySelector(`.jrow[data-g="${id}"]`);
const pct = (ui) => { ui.closeMenu(true); ui.openPause(); const e = ui.pauseEl.querySelector('.tchip[data-k="pct"] b').textContent; ui.closeMenu(true); return e; };

export default function register(suite) {
  suite('collect', [
    ['rows of hearts: 3, 8, 7, 8 and 14 of them, seven to a row, the counters under the last', async (t) => {
      const { ui } = t.game, desk = ui.lay === 'desk';
      await fresh(t);
      if (!desk || innerWidth >= 1280) t.eq(topFit(ui.lay, innerWidth, ui.u, 14, true).cols, HEART_COLS, `seven to a row at ${innerWidth}×${innerHeight}`);
      for (const n of [3, 8, 7, 8, 14]) {
        hearts(t, n);
        const got = rows(ui), want = chunks(n, ui.fit.cols), last = Math.max(...[...ui.hearts.children].map((e) => box(e).bottom));
        t.eq(JSON.stringify(got), JSON.stringify(want), n + ' hearts, row by row');
        t.ok(box(ui.counters).top >= last - 0.5, n + ' hearts: the counters start under them', { last, counters: box(ui.counters).top });
        t.eq(ui.hearts.children.length, n, n + ' hearts on the screen');
        if (n === 14 && ui.fit.cols === HEART_COLS) {
          const e = ui.hearts.children, a = box(e[0]), b = box(e[7]);
          t.near(b.left, a.left, 0.5, 'the 8th heart starts the second row, under the first');
        }
      }
    }],

    ['the top row fits from a small sideways phone to a wide desktop: hearts, petal ring and counters clear of the compass and the minimap', (t) => {
      const bad = [];
      for (const [w, h] of [[640, 800], [700, 600], [800, 600], [820, 1180], [1024, 768], [1280, 720], [1920, 1080], [2560, 1080]]) {
        const u = Math.min(TH.uMax, Math.max(TH.uMin, Math.min(w / 1920, h / 1080) * TH.uK));
        for (const n of [3, 4, 7, 8, 11, 13, 14]) for (const ring of [false, true]) {
          const f = topFit('desk', w, u, n, true, 1, 160 * u, ring), two = n > f.cols, last = ringAt(n, f.cols)[0];
          const right = 24 * u + Math.max(Math.min(n, f.cols) * 39 * u - 3 * u, ring ? last * 39 * u + 32 * u : 0, two ? 0 : 160 * u);
          if (!(right + 4 <= w / 2 - f.cw / 2 && w / 2 + f.cw / 2 + 4 <= w - (24 + TH.miniSize) * u && f.cw >= 200 * u - 0.01)) bad.push(['desk', w, h, n, ring, f.cols, Math.round(right), Math.round(w / 2 - f.cw / 2)]);
          if (![HEART_COLS, HEART_COLS_NARROW].includes(f.cols)) bad.push(['cols', w, n, f.cols]);
        }
      }
      // a sideways phone, with and without a notch (59 px), the counters 130 px wide
      for (const [w, notch] of [[568, 0], [667, 0], [740, 0], [844, 47], [932, 59]]) for (const n of [3, 7, 8, 13, 14]) for (const ring of [false, true]) {
        const f = topFit('land', w, 1, n, true, 1, 130, ring, 16 + notch), last = ringAt(n, f.cols)[0];
        const right = 16 + notch + Math.max(Math.min(n, f.cols) * 20 - 2, ring ? last * 20 + 16 : 0, n > f.cols ? 0 : 130), low = 16 + notch + Math.max(130, Math.min(n, f.cols) * 20 - 2);
        if (!(right + 2 <= w / 2 - f.cw / 2 && low + 2 <= w / 2 - f.bw / 2 && f.cols === HEART_COLS)) bad.push(['land', w, n, ring, f.cols, right, Math.round(w / 2 - f.cw / 2), Math.round(w / 2 - f.bw / 2)]);
      }
      t.eq(bad.length, 0, 'fits: ' + JSON.stringify(bad));
    }],

    ['14 hearts and a boss bar: no forbidden overlap at this viewport, nor with the petal ring and the tool slot', async (t) => {
      const { game, D } = t, { ui } = game, out = [];
      const A = async (name) => { await t.wait(380); await t.nextFrame(); t.settle(); const a = audit(); out.push([name, a.count, a.list]); return a; };
      await fresh(t);
      const I = game.input, was = I.touchVisible;
      if (ui.lay !== 'desk') I.showTouch();   // a phone's buttons share the top row
      D.give('lantern'); D.gems(1230); D.pose('plaza-S'); D.god(true); D.freezeAI(false);
      hearts(t, 14); let a = await A('14 hearts');
      t.ok(a.rects.hearts && a.rects.counters && !a.rects.petalring && a.rects.toolslot, 'the hearts, the counters and the tool slot are up, no ring', a.rects);
      hearts(t, 7, 5); a = await A('7 hearts, 5 petals');
      t.ok(!!a.rects.petalring, 'the ring is up beside a full row', a.rects);
      D.cutscene('bossIntro', 'woods'); t.frames(170);
      hearts(t, 14); a = await A('14 hearts, boss');
      t.ok(!!game.fight && !!a.rects.bossbar && a.rects.bossbar[2] > 150, 'a fight, its bar on the screen', { fight: game.fight && game.fight.phase, bar: a.rects.bossbar });
      hearts(t, 13, 5); await A('13 hearts, 5 petals, boss');
      hearts(t, 7, 5); await A('7 hearts, 5 petals, boss');
      ui.feed.push(text('ui.petal.count', { n: 5, total: 6 }), { kind: 'gain' }); t.frames(1); await A('with a line in the feed');
      game.endFight(true); D.pose('spawn');
      if (!was && I.touchRoot) { I.touchVisible = false; I.touchRoot.classList.add('hidden'); I.setDevice('keyboard'); }
      t.frames(2);
      t.note('states', out.map((r) => r[0] + ': ' + r[1]).join(', '));
      t.eq(out.reduce((s, r) => s + r[1], 0), 0, 'forbidden overlaps: ' + JSON.stringify(out.filter((r) => r[1])));
    }],

    ['the petal ring: hidden with none, one to five petals, right of the last heart in its row', async (t) => {
      const { ui } = t.game, R = ui.petalRing;
      await fresh(t);
      for (const n of [3, 7, 8, 13]) for (let k = 0; k <= 5; k++) {
        hearts(t, n, k);
        const on = [...R.children].map((e) => getComputedStyle(e).backgroundColor === 'rgb(255, 159, 192)'), shown = getComputedStyle(R).display !== 'none';
        t.eq(shown, k > 0, `${n} hearts, ${k} petals: ${k ? 'shown' : 'hidden'}`);
        t.eq(JSON.stringify(on), JSON.stringify([0, 1, 2, 3, 4, 5].map((i) => i < k)), `${k} petals filled, in order`);
        if (!k) continue;
        const h = box(ui.hearts.lastElementChild), r = box(R), mid = (q) => (q.top + q.bottom) / 2;
        t.ok(r.left >= h.right - 0.5 && r.left - h.right < h.width * 0.5 && Math.abs(mid(r) - mid(h)) < h.height * 0.15, `${n} hearts: beside the last one, in its row`, { ring: [r.left, r.top, r.width], heart: [h.left, h.top, h.width] });
        t.ok(r.width >= 12 && [...ui.hearts.children].every((e) => inter(box(e), r) < 1), 'big enough to count, over no heart', r.width);
      }
      // a new petal pops it; the same count again does not
      hearts(t, 3, 1);
      t.game.S.collect.petal[PETALS[1]] = true; t.frames(1);
      const pop = R.getAnimations();
      t.ok(pop.length === 1 && pop[0].effect.getKeyframes()[0].transform === 'scale(1.4)' && pop[0].effect.getTiming().duration === 350, 'pops from 1.4 in 0.35 s', pop.length);
      for (const a of pop) a.finish();
      t.frames(10);
      t.eq(R.getAnimations().length, 0, 'once');
    }],

    ['a petal in the world: it chimes and glints once per approach; walked into, one box, the count, the save, and it is gone', async (t) => {
      const { game, D } = t, { ui, player: pl } = game;
      const S = await fresh(t), L = lane(t);
      t.ok(!!L, 'an open lane');
      if (!L) return;
      at(t, L, 0);
      const rec = put(t, L, 12), p = petalOf(game, rec);
      t.ok(!!p && p.root.parent === game.scene, 'drawn');
      if (!p) return;
      const y0 = game.world.ground(rec.x, rec.z), ys = [], rot = [];
      for (let i = 0; i < 240; i++) { t.frames(1); if (i % 5 === 0) { p.render(1, game.time); ys.push(p.root.position.y - y0); rot.push(p.root.rotation.y); } }
      t.near(Math.min(...ys), PETAL.up - PETAL.bob, 0.02, 'bobs down to 0.5 m'); t.near(Math.max(...ys), PETAL.up + PETAL.bob, 0.02, 'and up to 0.7 m');
      t.near((rot[rot.length - 1] - rot[0]) / ((rot.length - 1) * 5 / 60), Math.PI / 3, 0.02, '60° a second');
      let r = listen(t, () => t.frames(60));
      t.ok(!chimes(r).length && !glints(r).length, '12 m off: nothing yet', r.sounds);
      r = listen(t, () => { at(t, L, 4.5); t.frames(240); });
      t.eq(chimes(r).length, 1, '7.5 m off: one chime while he stays 4 s');
      t.ok(chimes(r).length && Math.hypot(chimes(r)[0].x - rec.x, chimes(r)[0].z - rec.z) < 0.01, 'from the petal');
      t.ok(glints(r).length === 2 && Math.hypot(glints(r)[0].x - rec.x, glints(r)[0].z - rec.z) < 0.5, 'a pink glint with it, and one more 2.4 s later', glints(r));
      r = listen(t, () => { at(t, L, 3.5); at(t, L, 5); t.frames(5); });
      t.eq(chimes(r).length, 0, 'a step back to 8.5 m is no new approach');
      r = listen(t, () => { at(t, L, 2); at(t, L, 5); t.frames(5); });
      t.eq(chimes(r).length, 1, 'gone 10 m off and back: it chimes again');
      // on foot into it
      const log = [], off = [EV.ITEM_GET, EV.COLLECT].map((k) => game.events.on(k, (q) => log.push([k, q.kind, q.key])));
      let d = 0;
      try {
        at(t, L, 10); t.move(0, 1);
        for (let i = 0; i < 90 && !ui.dlg; i++) { d = Math.hypot(pl.pos.x - rec.x, pl.pos.z - rec.z); t.frames(1); }
        t.move(0, 0);
      } finally { off.forEach((f) => f && f()); }
      t.ok(d < PETAL.r + 0.12 && d > PETAL.r - 0.25, 'taken as he comes within 0.8 m', d);
      t.ok(ui.dlg && ui.dlg.lines.length === 1 && ui.dlg.lines[0] === 'You found a heart petal! Six petals make a whole heart.' && pl.state === 'item', 'held up, one box', ui.dlg && ui.dlg.lines);
      t.eq(JSON.stringify(log.map((q) => q[0])), JSON.stringify([EV.ITEM_GET, EV.COLLECT]), 'one item-get, then one collect event', log);
      t.ok(log[1] && log[1][1] === 'petal' && log[1][2] === rec.key, 'the event names the petal', log);
      t.ok(!petalOf(game, rec) && !p.root.parent, 'not in the world any more');
      t.ok(store.get(SAVE_KEY).collect.petal[rec.key] === true, 'saved before the box closes');
      t.eq(feedLines(game).filter((l) => /petal/.test(l)).length, 0, 'the count waits for the box');
      t.ok(t.dlgDone() && pl.state === 'normal', 'the box closes');
      t.frames(2);
      t.ok(feedLines(game).includes('Heart petal 1/6'), 'then the count', feedLines(game));
      t.ok(petalsHeld(S) === 1 && ui.petalRing.querySelectorAll('.on').length === 1 && S.maxHp === 6, 'one petal in the ring, no heart', { held: petalsHeld(S), maxHp: S.maxHp });
      at(t, L, 0); at(t, L, 12); t.frames(30);
      t.ok(!ui.dlg && !petalOf(game, rec) && count(S, 'petal') === 1, 'nothing more there');
      load(t, store.get(SAVE_KEY)); at(t, L, 12); t.frames(10);
      t.ok(!ui.dlg && !petalOf(game, rec), 'nor after Continue');
      game.world.pickups.length = 0;
    }],

    ['a menu, a line, a hop, another height or `off` hold it; a petal in a raised spot has a wider reach; a realm swap takes it away', async (t) => {
      const { game, D } = t, { ui, player: pl } = game, W = game.world;
      const S = await fresh(t), L = lane(t), none = (why) => t.ok(pl.state !== 'item' && count(S, 'petal') === 0, why, { state: pl.state, petals: count(S, 'petal') });
      if (!t.ok(!!L, 'an open lane')) return;
      try {
        at(t, L, 0);
        const rec = put(t, L, 8, PETALS[0], { off: true });
        t.ok(!petalOf(game, rec), 'off: not there'); at(t, L, 8); none('nor to be had');
        at(t, L, 0); rec.off = false; t.frames(2);
        const p = petalOf(game, rec);
        t.ok(!!p, 'there once it is on');
        ui.say(['A line.'], {}); D.teleport(rec.x, rec.z, L.yaw, 0); t.frames(20); t.ok(ui.dlg && ui.dlg.lines[0] === 'A line.', 'the line is still up'); none('under a line of dialogue');
        at(t, L, 0); t.dlgDone(); t.frames(2);
        ui.openPause(); D.teleport(rec.x, rec.z, L.yaw, 0); t.frames(20); none('under the pause menu');
        at(t, L, 0); ui.closeMenu(true); t.frames(2);
        // over it in the air: a hop that comes down beyond it takes nothing (a modal just closed eats a hop for 120 ms)
        await t.wait(130);
        at(t, L, 6.6); t.move(0, 1); t.frames(4); t.press('jump');
        let over = false;
        for (let i = 0; i < 40; i++) { t.frames(1); if (Math.hypot(pl.pos.x - rec.x, pl.pos.z - rec.z) < PETAL.r) { over = over || !pl.grounded; if (!pl.grounded) none('in the air over it'); } else if (over) break; }
        t.move(0, 0); t.ok(over, 'he did fly over it');
        if (pl.state === 'item') t.dlgDone();
        load(t, await fixture('act1-fresh'));
        // out of reach above him, then beside a pedestal
        const S2 = game.S, y = W.ground(L.x + L.dx * 8, L.z + L.dz * 8);
        W.pickups.length = 0;
        const high = put(t, L, 8, PETALS[1], { y: y + 3 });
        t.near(petalOf(game, high).pos.y - y, 3 + PETAL.up, PETAL.bob + 0.01, 'it floats over what the record says');
        at(t, L, 8); t.frames(10); t.eq(count(S2, 'petal'), 0, 'three metres over his head: not his');
        W.pickups.length = 0; at(t, L, 0);
        const wide = put(t, L, 8, PETALS[1], { y: y + 0.8, r: 1.3 });
        at(t, L, 8 - 1.35); t.frames(5); t.eq(count(S2, 'petal'), 0, '1.35 m from one with r 1.3: no');
        at(t, L, 8 - 1.2); t.frames(5); t.ok(count(S2, 'petal') === 1 && !petalOf(game, wide), '1.2 m: yes');
        t.dlgDone();
        // a swap: gone from the scene, and back with the world
        W.pickups.length = 0; at(t, L, 0);
        const here = put(t, L, 8, PETALS[2]), root = petalOf(game, here).root;
        await D.realm('sandbox');
        t.ok(!root.parent && !game.pickups.some((q) => q.kind === 'petal'), 'left behind in a realm swap');
        await D.realm('home'); t.frames(2);
        const again = game.world.pickups.includes(here) ? petalOf(game, here) : null;
        t.ok(game.world !== W || (!!again && again.root.parent === game.scene), 'and there when he is back on the same island');
      } finally { W.pickups.length = 0; game.world.pickups.length = 0; t.move(0, 0); if (ui.menu) ui.closeMenu(true); }
    }],

    ['six petals make one whole heart: "Heart petal 3/6" after the third, a heart at the sixth, "Heart petal 1/6" at the seventh', async (t) => {
      const { game, D } = t, { ui } = game, S = await fresh(t), lines = [], ring = [];
      S.hp = 2; t.frames(2);
      const n0 = ui.hearts.children.length;
      for (let i = 0; i < 7; i++) {
        ui.feed.clear();
        const r = D.collect.petal(PETALS[i]);
        t.ok(!!r && !!ui.dlg && ui.dlg.lines[0] === text('ui.petal.get'), 'petal ' + (i + 1) + ': held up');
        t.dlgDone(); t.frames(2);
        lines.push(feedLines(game).join('|'));
        ring.push(getComputedStyle(ui.petalRing).display === 'none' ? 0 : ui.petalRing.querySelectorAll('.on').length);
        if (i === 4) t.ok(S.maxHp === 6 && S.hp === 2, 'five: no heart, nothing healed', { hp: S.hp, maxHp: S.maxHp });
        if (i === 5) t.ok(S.maxHp === 8 && S.hp === 8 && ui.hearts.children.length === n0 + 1 && !ui.hearts.querySelector('.empty, .half'), 'the sixth: one heart more, all of them full', { hp: S.hp, maxHp: S.maxHp, hearts: ui.hearts.children.length });
      }
      t.eq(JSON.stringify(lines), JSON.stringify(['Heart petal 1/6', 'Heart petal 2/6', 'Heart petal 3/6', 'Heart petal 4/6', 'Heart petal 5/6', '✿ Your max hearts grew by one!', 'Heart petal 1/6']), 'the lines');
      t.eq(JSON.stringify(ring), JSON.stringify([1, 2, 3, 4, 5, 0, 1]), 'the ring');
      ui.feed.clear();
      t.ok(D.collect.petal(PETALS[2]) === null && !ui.dlg && S.maxHp === 8 && count(S, 'petal') === 7, 'one he has: nothing happens');
    }],

    ['quit with the box of the sixth still up: Continue finds the heart there, once, and no box', async (t) => {
      const { game, D } = t, { ui } = game, S = await fresh(t);
      hearts(t, 3, 5);
      D.collect.petal(PETALS[5]);
      t.ok(!!ui.dlg && game.player.state === 'item', 'the box is up');
      const kept = store.get(SAVE_KEY);
      t.ok(kept.maxHp === 8 && kept.hp === 8 && Object.keys(kept.collect.petal).length === 6, 'already in the save', { maxHp: kept.maxHp, petals: kept.collect.petal });
      load(t, kept);   // (the page closed here, and opened again)
      const S2 = game.S;
      t.ok(S2 !== S && !ui.dlg && game.player.state === 'normal' && !game.heldItem && !(game.beatQ || []).length, 'no box, nothing held up');
      t.ok(S2.maxHp === 8 && count(S2, 'petal') === 6 && ui.hearts.children.length === 4 && getComputedStyle(ui.petalRing).display === 'none', 'four hearts, an empty ring', { maxHp: S2.maxHp });
      t.eq(D.collect.petal(PETALS[5]), null, 'and that petal is spent');
    }],

    ['petals from effects wait for the open line and show one at a time, each with its own count; a scene shows one once', async (t) => {
      const { game } = t, { ui } = game, S = await fresh(t), said = [];
      ui.say(['Ten hits! Have a petal.'], {});
      const evs = apply(S, ['collect:petal:act-spore-rally', 'collect:petal:act-dash']);
      t.eq(game.itemBeats(evs), 2, 'two beats queued');
      t.frames(2);
      t.ok(ui.dlg && ui.dlg.lines[0] === 'Ten hits! Have a petal.', 'the line stays up', ui.dlg && ui.dlg.lines);
      ui.feed.clear();
      for (let i = 0, d = null; i < 200 && (ui.dlg || i < 5); i++) { if (ui.dlg && ui.dlg !== d) { d = ui.dlg; said.push(d.lines[0], feedLines(game).length); } t.press('interact'); t.frames(2); }
      t.eq(JSON.stringify(said), JSON.stringify(['Ten hits! Have a petal.', 0, text('ui.petal.get'), 0, text('ui.petal.get'), 1]), 'the line, then a box for each');
      t.eq(JSON.stringify(feedLines(game)), JSON.stringify(['Heart petal 1/6', 'Heart petal 2/6']), 'each count its own');
      t.ok(!game.beatOn && game.player.state === 'normal', 'and done');
      const c = {}, one = apply(S, 'collect:petal:act-fishing');
      t.eq(game.sceneBeats(c, one), 1, 'a scene shows it'); t.dlgDone(); t.frames(2);
      t.eq(game.sceneBeats(c, one), 0, 'and not again');
    }],

    ['a petal\'s first sight compiles no shader once a gem has been seen', async (t) => {
      const { game } = t, L = (await fresh(t), lane(t)), info = game.renderer.info;
      if (!t.ok(!!L, 'an open lane')) return;
      const gem = new Pickup('gem', L.x + L.dx * 5, L.z + L.dz * 5, { vy: 0, spread: 0 });
      game.pickups.push(gem);
      at(t, L, 0); t.frames(2, { draw: true }); t.frames(1, { draw: true });
      const before = info.programs.length;
      put(t, L, 5); t.frames(1, { draw: true }); t.frames(1, { draw: true });
      t.ok(petalOf(game, game.world.pickups[0]).root.children[0].geometry.attributes.position.count / 3 <= 40, 'at most 40 triangles');
      t.eq(info.programs.length, before, 'programs');
      gem.remove(); game.world.pickups.length = 0; t.frames(2);
    }],

    ['the Completion tab by keyboard and pad: a group for each land, the whole game last; {ok} folds a land, and nothing is saved', async (t) => {
      const { game, D } = t, { ui, input } = game, S = await ch7(t), J = ui.journal;
      try {
        D.press('journal', 0); t.frames(2);
        const before = JSON.stringify(S);   // (the world stands still under the card, so nothing else writes either)
        D.clearEvents();
        for (let i = 0; i < 9 && J.tab !== 'completion'; i++) { D.press('view', 0); t.frames(2); }   // {tabNext}, to the last tab
        t.eq(J.tab, 'completion', '{tabNext} comes to it');
        D.press('view', 0); t.frames(2); t.eq(J.tab, 'completion', 'and it is the last');
        let r = readTab(ui);
        t.eq(r.total, `${tally(S).pct}% of everything`, 'the whole percentage');
        t.eq(r.groups.map((g) => [g.id, g.title, g.sub, g.open].join('|')).join(' '), 'home|Starseed Isle||true cloudbell|Cloudbell Gardens|Not yet visited|false game|Whole game||true', 'home unfolded, the gardens he has not seen folded, the whole game');
        t.eq(JSON.stringify(r.groups[0].rows), JSON.stringify({ Chests: '8/19', Keepsakes: '2/4', Regions: '✓5/5', Guardians: '✓3/3', Errands: '1/2' }), 'home, row by row');
        t.eq(JSON.stringify(r.groups[2].rows), JSON.stringify({ Story: '✓3/3', Hearts: '6/8', Activities: '0/1', Plushies: '0/3', Rematches: '0/3', Bestiary: '✓10/10', Bottles: '✓1/1' }), 'and the whole game');
        t.eq(ui.journalEl.querySelector('.jmargin').textContent, text('hoot.margin.completion.1').slice(0, S.flags.ch7 ? 0 : undefined), 'Hoot has a word in the margin');
        t.eq(J.sel, 0, 'on the first heading');
        const left = [...ui.journalEl.querySelectorAll('.jcleft li')].map((e) => e.textContent.replace(/^[^A-Za-z]+/, ''));
        t.eq(left.join('|'), 'Chests11 to go|Keepsakes2 to go|Errands1 to go', 'whose page says what is left', left);
        D.press('interact', 0); t.frames(1);
        r = readTab(ui);
        t.ok(!r.groups[0].open && !Object.keys(r.groups[0].rows).length && J.sel === 0, '{ok} on the heading folds it', r.groups[0]);
        D.press('down', 0); t.frames(1);
        t.eq(J.rows[J.sel].group.id, 'cloudbell', 'down: the next heading');
        input.setDevice('pad');
        D.press('jump', 0); t.frames(1);                                                             // A
        r = readTab(ui);
        t.ok(r.groups[1].open && r.groups[1].rows.Regions === '0/1', 'A unfolds it: one region to walk into', r.groups[1]);
        D.press('navDown', 0); t.frames(1);
        t.ok(J.rows[J.sel].row && J.rows[J.sel].row.k === 'regions', 'the D-pad goes on to its row');
        t.eq(ui.journalEl.querySelector('.jdbody .jstep').textContent, text('ui.comp.regions.d'), 'which says what counts');
        t.eq([ui.journalEl.querySelector('.jdbody .jstat').textContent, ui.journalEl.querySelector('.jdbody .jchip').textContent].join('|'), '0 of 1|Cloudbell Gardens', 'and how many, and where');
        const n = J.rows.length;
        D.press('jump', 0); t.frames(1); t.ok(J.rows.length === n && ui.menu === 'journal', 'A on a row does nothing');
        D.press('navUp', 0); t.frames(1); D.press('navUp', 0); t.frames(1); D.press('navUp', 0); t.frames(1);
        t.ok(J.rows[J.sel].row && J.rows[J.sel].row.k === 'bottles', 'up from the first heading: the last row', J.rows[J.sel]);
        D.press('potion', 0); t.frames(2); t.eq(J.tab, 'lore', 'LB goes back a tab');
        t.ok(JSON.stringify(S) === before && !t.events('save').length, 'the save is as it was, and nothing was saved', t.events('save').length);
        D.press('dash', 0); t.frames(2); t.eq(ui.menu, null, 'B closes');
        input.setDevice('keyboard');
        r = openTab(t);
        t.eq(r.groups.map((g) => g.open).join(), 'false,true,true', 'what he folded stays folded');
        ui.closeMenu(true); t.frames(1);
        load(t, JSON.parse(before));
        t.eq(openTab(t).groups.map((g) => g.open).join(), 'true,false,true', 'after a load everything is as at first');
      } finally { input.setDevice('keyboard'); if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],

    ['the Completion tab by touch: a tap on the tab, a heading and a row, each with nothing over it; every row has its picture', async (t) => {
      const { game, D } = t, { ui, input } = game, was = input.touchVisible, J = ui.journal;
      await ch7(t);
      /** a finger on the middle of e: what is there gets the click */
      const tap = (e) => { e.scrollIntoView({ block: 'nearest' }); const b = box(e), hit = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2); t.ok(hit && e.contains(hit), 'the finger lands on it', [e.className, hit && hit.className]); if (hit) hit.click(); t.frames(1); };
      try {
        input.showTouch(); input.setDevice('touch'); t.frames(2);
        D.press('journal', 0); t.frames(2); await t.wait(400); await t.nextFrame(); t.settle();
        tap(ui.journalEl.querySelector('.jtab[data-t="completion"]'));
        t.eq(J.tab, 'completion', 'the tab');
        tap(heading(ui, 'home'));
        t.ok(!readTab(ui).groups[0].open, 'a tap on a heading folds it');
        tap(heading(ui, 'cloudbell'));
        t.ok(readTab(ui).groups[1].open && J.rows[J.sel].group.id === 'cloudbell', 'and one on another unfolds that one, selected');
        tap(heading(ui, 'home'));
        for (const k of ['chests', 'bottles']) {
          tap(ui.journalEl.querySelector(`.jrow[data-k="${k}"]`));
          t.eq(ui.journalEl.querySelector('.jdbody .jdt').textContent, text('ui.comp.' + k), k + ': its page');
        }
        const icons = !!Assets.url('ui', 'icons_collect');
        if (icons) {
          t.eq(await sheetReady('icons_collect'), 'ok', 'the sheet of pictures loaded');
          t.eq(COLLECT_CELLS.filter(([c]) => !cellStyle('icons_collect', c)).length, 0, 'every cell is on it');
        }
        const bare = [...ui.journalEl.querySelectorAll('.jcrow')].filter((e) => { const i = e.querySelector('.ico'); return i.classList.contains('noimg') ? !box(i.querySelector('.ifb')).width : !i.querySelector('.icell, img'); }).map((e) => e.dataset.k);
        t.eq(bare.length, 0, 'every row has a picture, or its glyph', bare);
        if (icons) t.ok(ui.journalEl.querySelector('.jrow[data-k="chests"] .icell').style.backgroundImage.includes('icons_collect'), 'the chests\' is the painted one');
        const dot = heading(ui, 'home').querySelector('.jcland .ico');
        t.ok(!dot.classList.contains('noimg') || (box(dot.querySelector('.ifb')).width >= 12 && getComputedStyle(dot.querySelector('.ifb')).backgroundColor === 'rgb(127, 174, 90)'), 'a land has its roundel, or a dot in its colour');
      } finally { if (ui.menu) ui.closeMenu(true); if (!was) { input.touchVisible = false; input.touchRoot.classList.add('hidden'); } input.setDevice('keyboard'); t.frames(1); }
    }],

    ['the Completion tab at this viewport: the audit is clean folded, unfolded and on a row, and the tab strip stays on the card', async (t) => {
      const { ui } = t.game, J = ui.journal, out = [];
      await ch7(t);
      const A = async (name) => { await t.wait(300); await t.nextFrame(); t.settle(); const a = audit(); if (a.count) out.push([name, a.list]); };
      try {
        openTab(t); await A('unfolded');
        t.ok(audit().rects.journal, 'the card is up');
        J.select(J.rows.findIndex((r) => r.row && r.row.k === 'bestiary')); t.frames(1); await A('a row');
        for (const id of ['home', 'game']) heading(ui, id).click();
        t.frames(1); await A('folded');
        const strip = ui.journalEl.querySelector('.jtabs'), head = box(strip.parentNode);
        for (const b of strip.querySelectorAll('.jtab')) {
          J.setTab(b.dataset.t); t.frames(1);
          const s = box(strip);
          if (s.left < head.left - 0.5 || s.right > head.right + 0.5) out.push([b.dataset.t, s.left, s.right, head.right]);
        }
        t.eq(out.length, 0, 'clean: ' + JSON.stringify(out));
        // nothing on the list is cut off or runs under its count
        openRows(ui, J); t.frames(1);
        const L = box(J.listEl), over = [...J.listEl.querySelectorAll('.jrow')].filter((e) => { const n = e.querySelector('.jtt'), c = box(e.querySelector('.jcn')); return n.scrollWidth > n.clientWidth + 1 || c.right > L.right + 0.5 || box(n).right > c.left + 0.5; }).map((e) => e.textContent);
        t.eq(over.length, 0, 'every name and count has room', over);
      } finally { if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],

    ['the Completion tab counts what the game saves: a chest, a thornvine pouch, a visit to the gardens, a dungeon\'s chest; the tracker has its percentage', async (t) => {
      const { game, D } = t, { ui } = game, S = await fresh(t), row = (id, k) => { const g = [...tally(S).groups].find((x) => x.id === id), r = g.rows.find((x) => x.k === k); return r.found + '/' + r.total; };
      const open = (c) => { D.teleport(c.x, c.z + 1.4, Math.PI, 0); t.frames(2); game.openChest(c); for (let i = 0; i < 90 && (game.player.frozen || ui.dlg || i < 40); i++) { if (ui.dlg) t.dlgDone(); t.frames(1); } };
      const all = STATS.home.chests.length, under = STATS.home.chests.filter((id) => id.startsWith('under_roots:')).length;
      t.eq(row('home', 'chests'), '0/' + (all - under), 'nothing open yet, and nothing said of a place he cannot get into');
      open(game.world.chests.find((c) => c.kind === 'coins'));
      t.eq(row('home', 'chests'), '1/' + (all - under), 'a chest');
      const T = game.world.thorns[0];
      S.flags['gate:' + T.id] = true;   // cut
      game.openPouch(T); t.frames(5);
      t.eq(row('home', 'chests'), '2/' + (all - under), 'a pouch in the thornvine');
      const p1 = tally(S).pct;
      t.eq(pct(ui), p1 + '%', 'the pause menu says the same percentage');
      try {
        await D.realm('cloudbell'); t.frames(40);
        t.ok(S.visited['cloudbell:cloudbell'] === true && row('cloudbell', 'regions') === '1/1', 'a visit to Cloudbell Gardens', S.visited);
        t.ok(tally(S).pct > p1 && pct(ui) === tally(S).pct + '%', 'the percentage grows, and is the same from another land', [p1, tally(S).pct]);
        const g = openTab(t).groups;
        t.eq(g.map((x) => [x.id, x.sub, x.open].join('|')).join(' '), 'home||false cloudbell||true game||true', 'there, the gardens are the page that is open'); ui.closeMenu(true);
        S.flags.wennaAwake = true;
        await D.realm('under_roots', 'entry'); t.frames(10); t.clearEnemies();
        t.eq(row('home', 'chests'), '2/' + all, 'Under the Roots is open to him: its chests are home\'s');
        const c = game.world._puzzle.chests.find((x) => STATS.home.chests.includes(x.id));
        if (t.ok(!!c, 'the chest is there under the id on the page')) { open(c); t.eq(row('home', 'chests'), '3/' + all, 'and counts once it is open'); }
      } finally { if (ui.menu) ui.closeMenu(true); await D.realm('home'); t.frames(5); }
    }],
  ], { desc: 'the collectible kinds: heart petals and rows of hearts (S-072), the Completion tab (S-074)', prepare: { view: 'fp', pose: 'spawn', god: true, freeze: true, time: 12 } });
}
