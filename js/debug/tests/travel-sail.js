// Sailing between lands in the page (S-081; part of the `travel` suite, js/debug/tests/travel.js; the rules alone: tests/sail.test.js). The sandbox is the land across the
// sea: G.debug.chart.open puts it on the chart, its bollard on the south beach leads home.
//   home → sandbox → home, twice: Use on the mooring post, the land picked by a click, by the keys and by a pad, "Sail to {land}?" (Not yet, back, a press too soon), the
//     card from its first frame to its last (4 to 6 s and what the work took), its painting, tip and tune, the world held behind it; Pip at the jetty, the land's mark on
//     the chart in the save, the event, Nell by the bollard with her line; no leak, no module error. The tune is measured too: how far its notes are with the audio thread
//     as the swap begins (G.audio.ahead), for the page plays none while it works. Its painting: the small file on a phone and at low quality
//   what holds it up: in the middle of a hop he lands first, and who asked hears of this crossing, not the last; a fight; the land he is in; a land in the fog, all of them
//   a page closed under the card, before the swap and after it: the save is whole either way, and Continue finds him on that jetty
//   what the loading cards show at seven sizes of screen: Nell at the tiller and Pip in the bow, Duskwick's lighthouse, the round door (the playtest of M12)
//   the card and the question at a phone's and a desktop's size are `wenna-layout`'s
import { store } from '../../core.js';
import { SAVE_KEY } from '../../data.js';
import { EV } from '../../events.js';
import { REALMS } from '../../realms/index.js';
import { CROSSING } from '../../realms/manager.js';
import { WAIT } from '../../sail-mod.js';
import { t as text } from '../../text/index.js';

const dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const SWAP = 1.5;   // s of work for a change of lands, at most (charter.md#budgets)
const FLAGS = { nellHome: true, jettyOpen: true, ch7: true };
const said = (ui) => ui.sailEl.querySelector('.ccap').textContent;
const asks = (ui) => (ui.sailTo ? ui.sailEl.querySelector('.sask b').textContent : null);
const errs = (game) => JSON.stringify([...game.modErrs]);
function key(t, code) { for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true })); t.frames(2); }

/** home, the jetty built and Nell on it, the sandbox on the chart → { S, off } */
function ready(t) {
  const { game, D } = t, S = game.S, had = Object.fromEntries(Object.keys(FLAGS).map((k) => [k, S.flags[k]]));
  Object.assign(S.flags, FLAGS); S.travel = {}; delete S.items.chart;
  D.chart.open('sandbox'); D.freezeTime(true); game.spawnT = 1e9; t.frames(2);
  return { S, off() { D.chart.shut(); for (const k in had) if (had[k] === undefined) delete game.S.flags[k]; else game.S.flags[k] = had[k]; if (!had.ch7) delete game.S.quests['mq-ch8']; game.S.travel = {}; D.freezeTime(false); if (t.ui.menu) t.ui.closeMenu(true); } };
}
/** Pip at the bollard (the mooring post) of the land he is in, looking at it → the prompt; Use opens the chart */
function toChart(t) {
  const { game, D } = t, p = game.world.portals.find((q) => q.how === 'sail'), home = game.realms.id === 'home';
  D.teleport(p.x - (home ? 1.3 : 0), p.z - (home ? 0 : 1.2), 0, 0); t.frames(5); D.aimAt(p.x, p.y + p.aim, p.z); t.frames(3);
  const label = game.target && game.target.label;
  t.press('interact'); t.frames(2);
  return label;
}
/** listens to what is handed to the audio thread → { ahead(): how far (s) past the clock the last sound starts, off() } */
function notes() {
  let far = 0, cx = null;
  const P = [AudioScheduledSourceNode, AudioBufferSourceNode].map((C) => C.prototype).filter((p) => Object.hasOwn(p, 'start')), was = P.map((p) => p.start);
  P.forEach((p, i) => { p.start = function (at = 0, ...a) { if (this.context instanceof AudioContext) { cx = this.context; far = Math.max(far, at); } return was[i].call(this, at, ...a); }; });
  return { ahead: () => (cx ? far - cx.currentTime : 0), off() { P.forEach((p, i) => { p.start = was[i]; }); } };
}
/** the page as it is while the card is up, looked at every few ms until the crossing is over → { up, whole, tracks, held, ahead (s of the tune there as the swap begins), ... } */
export async function crossing(t) {
  const { game, ui } = t, C = ui.realmCardEl, A = t.G.audio, o = { up: null, down: null, tracks: new Set(), banners: 0, card: null, ahead: null }, t0 = performance.now();
  const seen = new MutationObserver(() => { const on = C.classList.contains('show'); if (on && o.up === null) o.up = performance.now(); if (!on && o.up !== null && o.down === null) o.down = performance.now(); });
  seen.observe(C, { attributes: true, attributeFilter: ['class'] });
  const banner = ui.showBanner; ui.showBanner = function (...a) { if (game.realms.crossing) o.banners++; return banner.apply(this, a); };
  const heard = notes(), R = game.realms; R.swap = function (...a) { o.ahead = heard.ahead(); return Object.getPrototypeOf(this).swap.apply(this, a); };
  const clock = () => [game.S.playTime, game.S.tod].join();
  let held = null, moved = false;
  try {
    while ((game.realms.busy || game.trans || o.up === null) && performance.now() - t0 < 60000) {
      if (game.realms.crossing) {
        o.tracks.add(A && !A.stub ? A.track() : 'sailing');
        if (held === null) { held = clock(); o.card = { name: C.querySelector('.lt').textContent, tip: C.querySelector('.ltip').textContent, art: C.querySelector('.lbg').style.backgroundImage, tipped: C.classList.contains('tipped') }; }
        t.frames(1); if (clock() !== held) moved = true;                          // (frames go on behind the card; the world does not)
        await t.wait(15);
      } else if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(0);
    }
  } finally { ui.showBanner = banner; delete R.swap; heard.off(); seen.takeRecords(); seen.disconnect(); }
  o.held = held !== null && !moved; o.s = (o.down - o.up) / 1000;
  return o;
}
const mem = (game) => { for (let i = 0; i < 3; i++) game.runFrame(1 / 60, true, true); const m = game.renderer.info.memory; return { geometries: m.geometries, textures: m.textures }; };

export const sailTests = [
  ['sail to the sandbox and home again, twice: the prompt, the chart, the question, the card with its tune, the arrival, Nell, the save; no leak (S-081)', async (t) => {
    const { game, ui, pl, input } = t, D = t.D, { S, off } = ready(t), e0 = errs(game), C = ui.sailChart, was = input.lastDevice, base = [];
    const gl = game.renderer.getContext(), soft = /swiftshader|llvmpipe|software/i.test(gl.getParameter((gl.getExtension('WEBGL_debug_renderer_info') || {}).UNMASKED_RENDERER_WEBGL || gl.RENDERER));
    const btns = () => [...ui.sailEl.querySelectorAll('.sask .btn')], pickAt = (id) => { const n = C.node(id), r = C.cv.getBoundingClientRect(), k = r.width / C.cw; C.cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: r.left + n.x * C.s * k, clientY: r.top + n.y * C.s * k })); t.frames(1); };
    const landed = async (id, how) => {
      const o = await crossing(t), L = game.realms.last, work = L.ms / 1000, ev = t.events(EV.REALM).at(-1);
      t.note(how, { card: +o.s.toFixed(2), work: +work.toFixed(2), gen: L.genMs, warm: L.warmMs, ahead: o.ahead });
      t.ok(o.s >= CROSSING.min - 0.02 && o.s <= CROSSING.max + work, `${how}: the card is up ${o.s.toFixed(2)} s: 4 at least, 6 and the work (${work.toFixed(2)} s) at most`);
      // (a small land; Duskwick's own: `duskwick`, 'there and back'. Where the processor is the GPU, all but the warm-up, which is seconds of drawing there)
      const own = work - (soft ? L.warmMs / 1000 : 0); t.ok(own < SWAP, `${how}: the page works ${own.toFixed(2)} s, under ${SWAP}`, L);
      t.eq([o.card.name, o.card.tip, o.card.tipped].join(' | '), [REALMS[id].name, 'Nell hums. The Dandelion creaks happily.', true].join(' | '), how + ': the land\'s name and the tip');
      const file = ui.cardUrl('sailing') || ui.cardUrl(null); t.ok(!file || o.card.art.includes(file), how + ': its painting', [o.card.art, file]);
      t.eq([...o.tracks].join(), 'sailing', how + ': the shanty, from the first frame of it to the last'); if (t.G.audio && !t.G.audio.stub) t.ok(o.ahead > CROSSING.ahead - 1, how + ': seconds of it are with the audio thread before the page is busy', o.ahead); t.ok(o.held && o.banners === 0, how + ': the world waits behind it', [o.held, o.banners]);
      t.eq([game.realms.id, ev.id, ev.how, ev.spawn].join(), [id, id, 'sail', id === 'home' ? 'jetty_end' : 'jetty'].join(), how + ': there, by sail');
      const sp = game.world.spawns[ev.spawn]; t.ok(dist(pl.pos, sp) < 0.6 && game.world.walkable(pl.pos.x, pl.pos.z, pl.pos.y) && pl.pos.y > 0.3, how + ': on dry ground at the jetty', [pl.pos.toArray(), sp]);
      const saved = store.get(SAVE_KEY); t.ok(S.travel['chart:' + id] === true && saved.travel['chart:' + id] === true && saved.realm.id === id, how + ': marked on the chart, and saved', [saved.realm, saved.travel]);
      t.ok(game.playing && !ui.menu && !game.realms.crossing && !ui.realmCardEl.classList.contains('show'), how + ': free to go'); t.frames(80);
      if (t.G.audio && !t.G.audio.stub) t.eq(t.G.audio.track(), id === 'home' ? 'shores' : 'sandbox', how + ': the place\'s own track after it');
    };
    try {
      if (t.G.audio && !t.G.audio.stub) t.ok(t.G.audio.init(), 'there is sound to listen to');
      for (let round = 0; round < 2; round++) {
        t.eq(toChart(t), 'Sail · the Dandelion', 'the prompt'); t.eq(ui.menu, 'chart', 'Use opens the chart');
        t.eq(C.view.nodes.map((n) => n.id + ' ' + n.state).join(), 'home home,duskwick open,sandbox open', 'Duskwick (S-091) and the sandbox are open');
        if (!round) {
          // the question, and the ways to say no
          pickAt('sandbox'); t.eq(asks(ui), 'Sail to Sandbox?', 'a click on it asks'); t.eq(btns().map((b) => b.textContent + (b.classList.contains('sel') ? '*' : '')).join(), 'Yes*,Not yet', 'Yes and Not yet');
          key(t, 'Enter'); t.ok(ui.menu === 'chart' && !game.realms.busy, 'a second press on its heels says nothing yet');
          await t.wait(270); btns()[1].click(); t.frames(1); t.ok(asks(ui) === null && ui.menu === 'chart' && said(ui) === 'Sandbox', 'Not yet: the chart again', said(ui));
          key(t, 'Enter'); t.eq(asks(ui), 'Sail to Sandbox?', 'Enter on the chosen land asks too'); key(t, 'Escape'); t.ok(asks(ui) === null && ui.menu === 'chart', 'Esc takes the question away, not the chart');
          pickAt('duskwick'); t.eq(asks(ui), 'Sail to Duskwick?', 'so does Duskwick'); ui.closeMenu(true); t.frames(2); await t.wait(130);
          delete S.flags.ch7; toChart(t); t.eq(C.node('duskwick').state, 'fog', 'before chapter 7 is done it is in the fog'); pickAt('duskwick'); t.ok(asks(ui) === null && said(ui) === 'Duskwick · ' + text('ui.chart.fog'), 'one in the fog asks nothing', said(ui));
          pickAt('sandbox'); pickAt('duskwick'); t.eq(asks(ui), null, 'and takes back a question that stood there'); S.flags.ch7 = true;
          pickAt('sandbox'); await t.wait(270); btns()[0].click();
        } else { pickAt('sandbox'); await t.wait(270); key(t, 'ArrowRight'); t.ok(btns()[1].classList.contains('sel'), 'the arrows go between the two'); key(t, 'ArrowLeft'); key(t, 'Enter'); }
        t.eq(ui.menu, null, 'Yes: the chart closes');
        await landed('sandbox', 'out ' + round);
        // Nell
        const W = game.world, n = game.npcs.find((q) => q.id === 'nell'), at = W.spots.find((q) => q.id === 'sandbox:spot-nell');
        t.ok(n && dist(n.pos, at) < 0.05 && n.root.parent === game.scene && game.npcs.length === 1, 'Nell is by the bollard, and nobody else', game.npcs.map((q) => q.id));
        if (!round && n) { D.standAt('nell'); t.frames(10); t.eq(game.target && game.target.label, 'Talk · Nell Pelliwick', 'her prompt'); t.press('interact'); t.frames(2); t.eq(ui.dlg && ui.dlg.lines.join(), 'I\'ll be here, first mate. Back... eventually. You, I mean. Not me.', 'what she says'); t.dlgDone(); t.frames(5); }
        // and home
        t.eq(toChart(t), 'Sail · the Dandelion', 'the bollard\'s prompt'); t.eq(C.ctx.here, 'sandbox', 'he is in the sandbox');
        if (round) {
          const btn = () => ({ pressed: false, value: 0 }), pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, btn), id: 'sail test pad', index: 0, timestamp: 0 }, own = Object.hasOwn(navigator, 'getGamepads'), old = navigator.getGamepads;
          const press = (i) => { pad.buttons[i] = { pressed: true, value: 1 }; t.frames(2); pad.buttons[i] = btn(); t.frames(3); };
          navigator.getGamepads = () => [pad];
          try { t.frames(2); press(14); if (C.sel !== 'home') press(13); t.eq(C.sel, 'home', 'the pad: home chosen'); press(0); t.eq(asks(ui), 'Sail to Starseed Isle?', 'A asks'); press(1); t.ok(asks(ui) === null && ui.menu === 'chart', 'B: not yet'); press(0); await t.wait(270); press(0); } finally { if (own) navigator.getGamepads = old; else delete navigator.getGamepads; input.padPrev = []; input.setDevice('keyboard'); }
        } else { pickAt('home'); t.eq(asks(ui), 'Sail to Starseed Isle?', 'home is always open'); await t.wait(270); key(t, 'Enter'); }
        await landed('home', 'back ' + round); game.spawnT = 1e9; t.clearEnemies();
        t.ok(D.jetty().shown === 'built' && pl.pos.y > 1.2, 'on the end of Nell\'s Jetty', pl.pos.toArray());
        base.push(mem(game));
      }
      const [a, b] = base; t.note('memory', base); t.ok(Math.abs(a.geometries - b.geometries) <= 2 && Math.abs(a.textures - b.textures) <= 2, 'the second round trip leaves nothing behind', base);
      t.eq(errs(game), e0, 'no module error');
    } finally { off(); input.setDevice(was || 'keyboard'); if (game.realms.id !== 'home') await D.realm('home'); }
  }],
  ['the sailing card is the small file on a phone and at low quality, the full one elsewhere (S-081)', async (t) => {
    const A = t.G.assets, was = A.lowRes, own = Object.hasOwn(window, 'matchMedia'), mm = window.matchMedia, got = {};
    if (!A.entry('ui', 'load_sailing')) { t.eq(t.ui.cardUrl('sailing'), null, 'no art, no file'); return; }
    try {
      for (const coarse of [false, true]) for (const low of [false, true]) {
        window.matchMedia = (q) => (q === '(pointer: coarse)' ? { matches: coarse } : mm.call(window, q)); A.lowRes = low;
        got[(coarse ? 'thumb' : 'mouse') + (low ? ' low' : '')] = t.ui.cardUrl('sailing');
      }
    } finally { A.lowRes = was; if (own) window.matchMedia = mm; else delete window.matchMedia; }
    const full = 'assets/ui/load_sailing.webp', lo = 'assets/ui/load_sailing_lo.webp';
    if (innerWidth > innerHeight) t.eq(JSON.stringify(got), JSON.stringify({ mouse: full, 'mouse low': lo, thumb: lo, 'thumb low': lo }), 'which file');
  }],
  ['the loading cards on any screen: Nell and Pip both in the picture, Duskwick with its lighthouse, Under the Roots with its door (playtest of M12)', async (t) => {
    const { ui } = t, C = ui.realmCardEl, B = C.querySelector('.lbg'), A = t.G.assets, file = (u) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = u; }), bad = [], used = [], size = ['innerWidth', 'innerHeight'].map((k) => [k, Object.getOwnPropertyDescriptor(window, k)]);
    // where things are in the wide paintings, of 960 x 540; the upright sailing card has the boat's part of the same painting, 520 px of 1978 down (docs/art/prompts.md#load-sailing-tall-command)
    const SEE = {
      sailing: { 'Nell\'s hat': [104, 235], 'her eye': [172, 190], 'her bill': [240, 200], 'the tiller': [128, 308], 'the masthead': [296, 14], Pip: [445, 248], 'his leaves': [430, 195], 'the bow': [530, 292] },
      duskwick: { 'the top of the lighthouse': [706, 40], 'its foot': [706, 190] }, under_roots: { 'the round door': [625, 275], 'its left side': [590, 275], 'its right side': [662, 275] },
    };
    const tall = ([x, y]) => [((x / 960) * 1600 - 46) / 890, (520 + (y / 540) * 900) / 1978], wide = ([x, y]) => [x / 960, y / 540];
    try {
      for (const [w, h] of [[1280, 720], [1920, 1080], [390, 844], [667, 375], [320, 568], [768, 1024], [1024, 768]]) {
        for (const [k, v] of [['innerWidth', w], ['innerHeight', h]]) Object.defineProperty(window, k, { value: v, configurable: true, writable: true });
        C.style.cssText = `right:auto;bottom:auto;width:${w}px;height:${h}px`;
        for (const [id, marks] of Object.entries(SEE)) {
          const e = A.entry('ui', 'load_' + id); if (!e) continue;
          ui.showRealmCard('Duskwick', id, id === 'sailing' ? text('home.tip.sailing') : ''); await ui.cardArt(id);
          const u = /url\("(.+?)"\)/.exec(B.style.backgroundImage)[1], im = await file(u), s = Math.max(w / im.naturalWidth, h / im.naturalHeight), [px, py] = getComputedStyle(B).backgroundPosition.split(' ').map((v) => parseFloat(v) / 100);
          used.push(`${w}x${h} ${u.split('/').pop()}`);
          const low = C.querySelector('.lt').getBoundingClientRect().top - C.getBoundingClientRect().top;
          for (const [what, p] of Object.entries(marks)) {
            const q = (u === e.tall ? tall : wide)(p), x = q[0] * im.naturalWidth * s + (w - im.naturalWidth * s) * px, y = q[1] * im.naturalHeight * s + (h - im.naturalHeight * s) * py;
            if (!(x > w * 0.02 && x < w * 0.98 && y > 0 && y < h)) bad.push([w, h, id, what, Math.round(x), Math.round(y)]);
            else if (id === 'sailing' && y > low) bad.push([w, h, id, what, 'under the name']);
          }
        }
      }
    } finally { for (const [k, d] of size) Object.defineProperty(window, k, d); C.style.cssText = ''; ui.hideRealmCard(); }
    t.note('files', used); t.eq(JSON.stringify(bad), '[]', 'in the picture'); t.eq([innerWidth, innerHeight].join(), [document.documentElement.clientWidth, document.documentElement.clientHeight].join(), 'the window has its size back');
  }],
  ['what holds a crossing up: he lands from his hop first; a fight says so; the land he is in closes the chart; no hidden land is sailed to (S-081)', async (t) => {
    const { game, ui, pl, D } = t, { S, off } = ready(t), C = ui.sailChart, swaps = () => t.events(EV.REALM).length, over = async () => { for (let i = 0; i < 3000 && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(10); } };
    const go = async () => { C.sel = 'sandbox'; C.draw(); C.pick(); t.frames(1); await t.wait(270); ui.sailAnswer(true); };
    try {
      // the land he is in
      toChart(t); C.sel = 'home'; C.pick(); t.frames(1); t.eq(ui.menu, null, 'picking where he is closes the chart');
      // a fight (no arena is near a jetty, but nothing sails out of one)
      let n = swaps(); toChart(t); ui.feed.clear(); game.fight = { phase: 'fight', id: 'x' };
      try { await go(); } finally { game.fight = null; }
      t.ok(!game.realms.busy && game.sail.want === null && ui.feedEl.textContent.includes(text('ui.travel.no.chased')), 'refused in a fight, with a word', ui.feedEl.textContent);
      // in the air: Use in the middle of a hop opens the chart; Yes, and he comes down before they sail
      toChart(t); ui.closeMenu(true); t.frames(2); await t.wait(130); D.press('jump', 0); t.frames(8); t.ok(!pl.grounded, 'in the air');
      ui.openChart(S, 'home'); t.frames(1); await go();
      t.ok(!game.realms.busy && game.sail.want && game.sail.want.id === 'sandbox', 'not from the middle of a hop', game.realms.busy);
      let f = 0; for (; f < WAIT * 60 && !game.realms.busy; f++) t.frames(1);
      t.ok(game.realms.busy && pl.grounded && game.sail.want === null, `down after ${f} frames, and they sail`); await over(); t.eq(game.realms.id, 'sandbox', 'there');
      // who asked from the air hears of the crossing he asked for, once it is over, not of the one before
      let r = null; await t.wait(130); D.press('jump', 0); t.frames(8); t.ok(!pl.grounded, 'in the air again'); D.chart.sail('home').then((v) => { r = v; }); await t.wait(0);
      t.ok(r === null && game.sail.want && game.sail.want.id === 'home', 'no answer before they sail', r);
      for (f = 0; f < WAIT * 60 && !game.realms.busy; f++) t.frames(1);
      await over(); await t.wait(0); t.eq([game.realms.id, r && r.ok, r && r.id, r && r.prev].join(), 'home,true,home,sandbox', 'and then this crossing\'s'); t.clearEnemies(); game.spawnT = 1e9;
      // what does not end in a moment: given up, with a word
      const no = []; ui.feed.clear(); pl.frozen = true; for (let i = 0; i < 2; i++) D.chart.sail('sandbox').then((v) => no.push(v.ok + ' ' + v.why)); for (let i = 0; i < WAIT * 60 + 5; i++) t.frames(1); pl.frozen = false;
      t.ok(!game.realms.busy && game.sail.want === null && ui.feedEl.textContent.includes(text('ui.travel.no.busy')), 'given up after a while', ui.feedEl.textContent);
      await t.wait(0); t.eq(no.join(), 'false dropped,false beat', 'and whoever asked is told: the first when the second was asked for');
      // every hidden land, on the full chart
      D.chart.shut(); Object.assign(S.flags, { ch8: true, ch13: true, ch14: true, act2done: true, act3done: true }); S.items.chart = 1; n = swaps(); toChart(t);
      for (const q of C.view.nodes) if (q.id !== 'home' && !(REALMS[q.id] && !REALMS[q.id].hidden)) { C.sel = q.id; ui.feed.clear(); C.pick(); t.ok(q.state === 'fog' && ui.sailTo === null && ui.menu === 'chart', q.id + ': fog, and no question', q); if (q.line) t.ok(ui.feedEl.textContent.includes(text(q.line)), q.id + ': why'); }
      t.eq(C.view.nodes.filter((q) => q.state === 'fog').length > 5, true, 'most of them are'); t.eq(swaps(), n, 'nobody sails');
    } finally { for (const k of ['ch8', 'ch13', 'ch14', 'act2done', 'act3done']) delete S.flags[k]; delete S.items.chart; off(); pl.frozen = false; if (game.realms.id !== 'home') await D.realm('home'); }
  }],
  ['the page closed under the sailing card: before the swap he is saved on this jetty, after it on the other, and Continue finds him there (S-081)', async (t) => {
    const { game, D } = t, { S, off } = ready(t), close = () => { window.dispatchEvent(new Event('beforeunload')); return structuredClone(store.get(SAVE_KEY)); };
    try {
      toChart(t); t.ui.closeMenu(true); t.frames(2); const J = game.world.jetty.portal; D.chart.sail('sandbox');
      for (let i = 0; i < 400 && !game.realms.crossing; i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(1); }
      const before = close(); t.ok(before.realm.id === 'home' && dist({ x: before.px, z: before.pz }, J) < 2 && !before.travel['chart:sandbox'], 'before the swap: still on Nell\'s Jetty', [before.realm, before.px, before.pz]);
      for (let i = 0; i < 4000 && game.realms.id !== 'sandbox'; i++) await t.wait(2);
      t.ok(game.realms.crossing, 'the card is still up'); const after = close(), sp = game.world.spawns.jetty;
      t.ok(after.realm.id === 'sandbox' && after.realm.spawn === 'jetty' && dist({ x: after.px, z: after.pz }, sp) < 0.6 && after.travel['chart:sandbox'] === true, 'after it: on the sandbox\'s, marked', [after.realm, after.px, after.pz]);
      for (let i = 0; i < 4000 && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(5); }
      let r = null; t.pl.frozen = true; D.chart.sail('home').then((v) => { r = v; }); D.loadSave(after); await t.wait(0); t.eq(r && r.ok + ' ' + r.why, 'false dropped', 'a session\'s end lets go of one that waits');
      for (let i = 0; i < 4000 && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(5); }
      for (const [s, id, at] of [[after, 'sandbox', sp], [before, 'home', J]]) {
        D.loadSave(s); for (let i = 0; i < 4000 && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(5); }
        t.ok(game.realms.id === id && dist(t.pl.pos, at) < 2 && t.pl.pos.y > 0.3 && !game.realms.crossing, 'Continue: ' + id, [game.realms.id, t.pl.pos.toArray()]);
      }
    } finally { off(); if (game.realms.id !== 'home') await D.realm('home'); void S; }
  }],
];
