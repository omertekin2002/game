// S-090b: the in-page tests of Mote's traces (js/mote-traces.js, js/content/mote-notes.js): traceTests({ enter, settle }) → the test list, with the helpers of js/debug/tests/duskwick.js. No land has
// one yet (S-106a, S-127a and S-148a bring a row each): a test puts one by the beacon ring on Candle Knoll and takes it away again. Which note when, for every save, and the words: tests/mote-notes.test.js.
//   mote-trace    in both cameras: `Read · A note` by a real Use → note 1, saved while its box is still up, a word in the feed after it, not twice; with a beacon lit note 2; then the empty jar, whose
//                 paper is gone; the spiral's own line; the Lore tab's two notes with Hoot's margins, under "Mote" once he is named; and all of it after a Continue
//   its look      lamp and scorch each on the picture, one draw each, nothing compiled by the paper's going, no light, no shadow; the wick cold at night; the glint while a note waits; he walks straight through; none left behind; a GLB in its slot
import { SAVE_KEY } from '../../data.js';
import { store } from '../../core.js';
import { t as text } from '../../text/index.js';
import { GLINT } from '../../mote-traces.js';
import { sharedOutline } from '../../toon.js';
import { filled } from './glb-slots.js';

const AT = [24.6, -31], ID = 'duskwick:mote-trace', D2R = Math.PI / 180;
const label = (game) => (game.target ? game.target.label : null);
const feed = (game) => game.ui.feed.lines.map((l) => l.txt.textContent);

export function traceTests({ enter, settle }) {
  /** the test on the knoll with one trace there, no note read and no beacon lit; everything put back */
  const run = (fn) => async (t) => {
    const { game, D } = t, had = structuredClone(game.S.flags);
    try {
      for (const k of Object.keys(game.S.flags)) if (/^(beacon:|seen:mote-note|moteNamed)/.test(k)) delete game.S.flags[k];
      const W = await enter(t);
      if (!W) return;
      D.setTime(12); D.freezeTime(true); D.freezeAI(true);
      await fn(t, W, D.mote.trace(...AT));
    } finally {
      D.mote.untrace(); D.release(); D.move(0, 0); game.settings.set('reduceMotion', false);
      if (t.ui.dlg) t.ui.closeDialogue(); if (t.ui.menu) t.ui.closeMenu(true);
      game.S.flags = had; t.resetPlayer(); D.setView('fp', { instant: true }); D.freezeTime(false); t.frames(2);
    }
  };
  /** Pip `d` m from (x, z) on the trace's `side` (rad from the way its lamp stands), the crosshair on it → the prompt */
  const stand = (t, r, x, y, z, d = 1.3, side = 0) => {
    const a = r.rot + side, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
    t.D.teleport(px, pz, Math.atan2(x - px, z - pz), 0); t.frames(4); t.D.aimAt(x, y, z); t.frames(12); t.D.aimAt(x, y, z); t.frames(4);
    return label(t.game);
  };
  const lamp = (t, r, side = 0) => stand(t, r, r.lamp.x, r.lamp.y + 0.14, r.lamp.z, 1.3, side);
  /** Use → what the box says, and how it looks */
  const use = async (t) => { await t.wait(130); t.press('interact'); t.frames(2); return t.ui.dlg ? t.ui.dlg.lines.join('|') + ' / ' + t.ui.dlg.frame : null; };
  const one = (t) => t.D.mote.traces().find((q) => q.id === ID);

  return [
    ['mote-trace (S-090b): a scrap lamp on Candle Knoll: note 1, with a beacon lit note 2, then an empty jar; both in the Lore tab with Hoot\'s word on each, still there after a Continue', run(async (t, W, r) => {
      const { game, D, ui } = t, NOTE = 'Read · A note', EMPTY = 'Look · A jam jar', said = (n) => text('mote.note.' + n) + ' / letter';
      t.eq(JSON.stringify([one(t).note, one(t).read]), '["mote-note-1",false]', 'G.debug.mote.traces: note 1 waits');
      for (const mode of ['fp', 'tp']) for (const side of [0, 120, 240]) { D.setView(mode, { instant: true }); t.eq(lamp(t, r, side * D2R), NOTE, `${mode}, from ${side}°: its prompt`); }
      D.setView('fp', { instant: true }); lamp(t, r);
      const news = () => feed(game).filter((l) => l === '✿ New in the Field Notes: A note signed M').length;   // (by its words: lines of the test before may still go meanwhile)
      t.eq(news(), 0, 'nothing of it in the feed yet');
      t.eq(await use(t), said(1), 'the first note, on paper');
      t.ok(game.S.flags['seen:mote-note-1'] === true && (store.get(SAVE_KEY).flags || {})['seen:mote-note-1'] === true, 'read and saved with its box still up');
      t.dlgDone(); t.frames(4);
      t.eq(news(), 1, 'the feed');
      t.eq(lamp(t, r), NOTE, 'it can be read again'); t.eq(await use(t), said(1), 'the same one: no beacon burns');
      t.dlgDone(); t.frames(4); t.eq(news(), 1, 'and no second word in the feed');
      D.flags.set('beacon:pinewhistle', 1); D.setView('tp', { instant: true });
      t.eq(lamp(t, r), NOTE, 'with one beacon lit'); t.eq(await use(t), said(2), 'the second note'); t.dlgDone(); t.frames(4);
      t.eq(lamp(t, r), NOTE, 'its paper stays until the next beacon');
      D.flags.set('beacon:archwater', 2); t.frames(20);
      t.eq(label(game), EMPTY, 'with two lit the prompt turns under his eyes');
      t.eq(await use(t), text('mote.lamp.empty') + ' / default', 'the empty jar'); t.dlgDone(); t.frames(4);
      t.eq(one(t).note, null, 'none left');
      // the spiral, looked at where the lamp is not
      for (const mode of ['fp', 'tp']) { D.setView(mode, { instant: true }); t.eq(stand(t, r, r.x - (r.lamp.x - r.x) * 0.4, r.y, r.z - (r.lamp.z - r.z) * 0.4, 1.2, 0.6 * Math.PI), 'Look · A toasted spiral', mode + ': the spiral\'s prompt'); }
      t.eq(await use(t), 'A toasted spiral. Someone warm sat here, and not long ago. / default', 'its line'); t.dlgDone(); t.frames(4);
      // the Lore tab
      const lore = () => { D.press('journal', 0); t.frames(2); const J = ui.journal; J.setTab('lore'); t.frames(1); return J; }, head = () => [...ui.journalEl.querySelectorAll('.jsec')].map((e) => e.textContent);
      const look = (when, title, other) => {
        const J = lore(), rows = J.rows.map((q, i) => ({ ...q, i })).filter((q) => q.sec === 'notes');
        t.ok(head().includes(title) && !head().includes(other), `${when}: under "${title}"`, head());
        t.eq(rows.map((q) => q.note.n).join(), '1,2', when + ': two entries');
        for (const q of rows) {
          J.select(q.i); t.frames(1);
          t.eq(ui.journalEl.querySelector('.jdbody').textContent + ' // ' + ui.journalEl.querySelector('.jmargin').textContent, `A note signed M${text('mote.note.' + q.note.n)} // ${text(`mote.note.${q.note.n}.hoot`)}`, `${when}: note ${q.note.n}, Hoot beside it`);
        }
        ui.closeMenu(true); t.frames(2);
      };
      look('before he is named', 'Notes signed M', 'Mote');
      D.flags.set('moteNamed', true); look('after', 'Mote', 'Notes signed M'); D.flags.set('moteNamed', null);
      game.save(true); const kept = structuredClone(store.get(SAVE_KEY).flags || {});
      t.ok(kept['seen:mote-note-1'] && kept['seen:mote-note-2'] && !kept['seen:mote-note-3'], 'both in the save, and no third');
      game.continueGame(); await settle(t); if (ui.dlg) t.dlgDone();
      t.eq(game.realms.id, 'duskwick', 'a Continue is in Duskwick'); if (!one(t)) D.mote.trace(...AT);   // (a land made afresh has no trace of a test's)
      t.frames(20);
      t.eq(one(t).note, null, 'after a Continue the jar is still empty'); look('after a Continue', 'Notes signed M', 'Mote');
      t.eq(JSON.stringify([...game.modErrs]), '[]', 'no module error');
    })],

    ['mote-trace, its look (S-090b): lamp and scorch on the picture in one draw each, nothing compiled as the paper goes, no light and no shadow, cold by night; it glints while a note waits; he walks through it', run(async (t, W, r) => {
      const { game, D } = t, M = game.moteTraces, it = M.items[0], gl = game.renderer.getContext(), info = game.renderer.info;
      t.eq(M.items.length + ' ' + M.root.children.length, '1 2', 'one trace, two meshes');
      const lights = () => { let n = 0; game.scene.traverse((o) => { if (o.isLight) n++; }); return n; }, L0 = lights();
      const read = () => { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
      const shot = (o, on) => { const was = o.visible; o.visible = on; info.reset(); game.renderer.render(game.scene, game.camera); const calls = info.render.calls, px = read(); o.visible = was; return { calls, px }; };
      /** o on the picture: the pixels it changes (‰), the draws it costs, how much brighter it makes them (0-255) */
      const seen = (o) => {
        const a = shot(o, true), b = shot(o, false); let n = 0, up = 0;
        for (let i = 0; i < a.px.length; i += 4) { const d = [0, 1, 2].map((k) => a.px[i + k] - b.px[i + k]); if (Math.max(...d.map(Math.abs)) > 6) { n++; up += (d[0] + d[1] + d[2]) / 3; } }
        return { px: (4000 * n) / a.px.length, calls: a.calls - b.calls, up: up / Math.max(1, n) };
      };
      const auto = info.autoReset; info.autoReset = false;
      try {
        const rows = {};
        for (const mode of ['fp', 'tp']) {
          D.setView(mode, { instant: true }); lamp(t, r, 100 * D2R); t.frames(3, { draw: true });
          rows[mode] = { lamp: seen(it.lamp), scorch: seen(it.scorch) };
          for (const k of ['lamp', 'scorch']) t.ok(rows[mode][k].px > (mode === 'fp' ? 2 : 0.12) && rows[mode][k].calls === 1, `${mode}: the ${k} is there, in one draw`, rows[mode][k]);
          t.ok(rows[mode].scorch.up < -4, mode + ': the scorch is darker than the ground', rows[mode].scorch.up);
        }
        D.setView('fp', { instant: true }); D.setTime(23); lamp(t, r, 100 * D2R); t.frames(3, { draw: true });
        const night = seen(it.lamp); rows.night = night;
        t.ok(night.up < 60, 'by night the lamp gives no light of its own', night);
        t.note('seen', rows); D.setTime(12);
        // the paper goes: another geometry, the same material and program
        const progs = () => info.programs.map((p) => p.cacheKey).sort().join(), P0 = progs(), full = it.lamp.geometry;
        D.flags.set('seen:mote-note-1', true); D.flags.set('seen:mote-note-2', true); D.flags.set('beacon:pinewhistle', 1); D.flags.set('beacon:archwater', 2); t.frames(20, { draw: true });
        t.ok(it.lamp.geometry !== full && progs() === P0, 'the jar is empty, nothing compiled');
        t.ok(lights() === L0 && !it.lamp.castShadow && !it.scorch.castShadow, 'no light, no shadow');
      } finally { info.autoReset = auto; }
      // the glint: while a note waits and he is near, less with Motion comfort, none once it is read
      const glow = game.fx.glow, spark = game.fx.sparkle, at = (x, z) => Math.hypot(x - r.lamp.x, z - r.lamp.z) < 0.5; let glows = 0, sparks = 0;
      game.fx.glow = function (x, y, z, ...a) { if (at(x, z)) glows++; return glow.call(this, x, y, z, ...a); };
      game.fx.sparkle = function (x, y, z, ...a) { if (at(x, z)) sparks++; return spark.call(this, x, y, z, ...a); };
      try {
        const count = () => { glows = sparks = 0; t.frames(Math.round(GLINT.every * 60 * 3)); return glows + ' ' + sparks; };
        t.eq(count(), '0 0', 'an empty jar does not glint');
        for (const k of ['seen:mote-note-1', 'seen:mote-note-2', 'beacon:pinewhistle', 'beacon:archwater']) D.flags.set(k, null);
        t.frames(20); t.eq(count(), '3 3', 'one with a note does, every 2.5 s');
        game.settings.set('reduceMotion', true); t.eq(count(), '3 0', 'with Motion comfort without the spark'); game.settings.set('reduceMotion', false);
        D.flags.set('seen:mote-note-1', true); t.eq(count(), '0 0', 'and not once it is read');
      } finally { game.fx.glow = glow; game.fx.sparkle = spark; }
      // over it on foot
      const a = r.rot, from = [r.x + Math.sin(a) * 2.2, r.z + Math.cos(a) * 2.2]; D.teleport(...from, a + Math.PI, 0); t.frames(4);
      D.move(0, 1); let n = 0; const p = game.player.pos; for (; n < 120 && (p.x - r.x) * Math.sin(a) + (p.z - r.z) * Math.cos(a) > -1.4; n++) t.frames(1); D.move(0, 0);
      t.ok(n < 75, 'he walks straight over the lamp and the spiral', n);
      D.mote.untrace(); D.mote.trace(...AT); t.frames(2, { draw: true });
      const mem = info.memory.geometries, kids = M.root.children.length;
      for (let i = 0; i < 3; i++) { D.mote.untrace(); D.mote.trace(...AT); t.frames(2, { draw: true }); }
      t.eq(`${info.memory.geometries - mem} ${M.root.children.length - kids} ${W.storyMarks.length}`, '0 0 1', 'put there again three times: nothing left behind');
      // a model in its slot: its `note` is the paper, and it has no ink
      for (const k of ['seen:mote-note-1', 'beacon:pinewhistle', 'beacon:archwater']) D.flags.set(k, null);
      await filled(t, { prop_scrap_lamp: [1, { jar: [[0.14, 0.2, 0.14, 0, 0.1, 0]], note: [[0.05, 0.08, 0.01, 0, 0.06, 0]] }] }, async () => {
        D.mote.untrace(); D.mote.trace(...AT); t.frames(2, { draw: true });
        const L = M.items[0].lamp, paper = L.getObjectByName('note'); let inked = 0; L.traverse((o) => { if (o.material === sharedOutline('prop') && o.visible) inked++; });
        t.eq(`${!!paper} ${paper && paper.visible} ${inked}`, 'true true 0', 'a GLB jar with its paper, no ink');
        for (const k of ['seen:mote-note-1', 'seen:mote-note-2']) D.flags.set(k, true); D.flags.set('beacon:pinewhistle', 1); D.flags.set('beacon:archwater', 2); t.frames(20);
        t.eq(paper.visible, false, 'and without it once there is none to read'); D.mote.untrace();
      });
      D.mote.trace(...AT); D.mote.untrace(); t.eq(`${W.storyMarks.length} ${M.items.length} ${M.spots.length} ${M.root.children.length}`, '0 0 0 0', 'and gone');
    })],
  ];
}
