// The `duskwick` suite's tests of Wickhaven's people (S-088; js/debug/tests/duskwick.js spreads them in): all eight at their places, looked at, talked to in both cameras, their faces and
// lines; Granny Wick's hour at the Tower; their sounds with what is seen of each; the drowsy ones and what wakes them; the doors of the stilt houses; the square with everybody on it.
import { store } from '../../core.js';
import { Assets } from '../../assets.js';
import { SAVE_KEY } from '../../data.js';
import { FOLK } from '../../content/folk.js';
import { NPC_LOOKS } from '../../content/looks.js';
import { REALMS } from '../../realms/index.js';
import { t as text } from '../../text/index.js';

const MOTHS = FOLK.filter((n) => n.realm === 'duskwick' && n.id !== 'kinako'), len = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), errsOf = (game) => JSON.stringify(Object.fromEntries(game.modErrs));

export function peopleTests({ enter, put, settle }) {
  /** Pip in Duskwick at noon, everybody at home, none of the flags their lines ask for; back as it was afterwards */
  const visit = async (t, fn) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    const S = game.S, had = { ...S.flags }, mode = game.view.mode, e0 = errsOf(game);
    for (const k of ['met:wick', 'met:flick', 'seen:cc.flick.hello', 'ch8', 'thiefSeen', 'act2done', 'beat:beacon1']) delete S.flags[k];
    D.setTime(12); D.freezeTime(true); game.syncFolk(true);
    try { await fn(W, (id) => game.npcs.find((n) => n.id === id), S); t.eq(errsOf(game), e0, 'no module error'); } finally { if (t.ui.dlg) t.dlgDone(); S.flags = had; D.freezeTime(false); D.setView(mode, { instant: true }); }
  };
  /** the names of the sounds asked for while fn runs */
  const hearing = async (t, fn) => { const A = t.G.audio, sfx = A.sfx, heard = []; A.sfx = function (k, o) { heard.push(k); return sfx.call(this, k, o); }; try { await fn(heard); } finally { A.sfx = sfx; } };
  /** Pip `d` m before somebody, turned to him */
  const before = (t, n, d) => { const a = n.homeRot; put(t, n.home.x + Math.sin(a) * d, n.home.z + Math.cos(a) * d, n.home.x, n.home.z); };

  return [
    ['Wickhaven\'s people (S-088): all eight at their places, drawn, facing as they should; each offers a Talk in both cameras and says her line, with her name and, where one is painted, her face', async (t) => visit(t, async (W, npc, S) => {
      const { game, D, ui } = t;
      t.eq(game.npcs.map((n) => n.id).sort().join(), ['nell', 'kinako', ...MOTHS.map((n) => n.id)].sort().join(), 'the eight, Nell, and Kinako at his pier (js/debug/tests/duskwick-bazaar.js)');
      const lines = { wick: 'wick.idle', flick: 'flick.hello', wickling_taper: 'taper.idle', wickling_mallow: 'mallow.idle', wickling_dimmity: 'dimmity.before' };
      for (const def of [...MOTHS].sort((a, b) => (b.id === 'flick') - (a.id === 'flick'))) {   // (Flick first: her hello is for whoever has not met Granny Wick)
        const n = npc(def.id), s = W.npcSpots[def.id], y = W.ground(s.x, s.z) + (s.lift || 0);
        if (!def.wander) { t.near(len(n.pos, s), 0, 0.02, def.id + ': at her spot'); t.near(wrap(n.facing - s.rot), 0, 0.02, def.id + ': facing as the land says'); }
        else t.ok(len(n.pos, s) < def.wander + 0.6, def.id + ': by her spot', n.pos.toArray());
        t.near(n.pos.y, y, 0.02, def.id + ': on the planks, or in her pool');
        t.eq(n.height, NPC_LOOKS[def.id].h, def.id + ': as tall as her card says');
        const said = [];
        for (const mode of ['fp', 'tp']) {
          n.resetHome();   // (Flick wanders)
          D.setView(mode, { instant: true });
          t.ok(!!D.standAt(def.id), `${def.id}, ${mode}: standAt`); t.frames(6); await t.wait(130);
          t.eq(game.target && game.target.label, 'Talk · ' + def.name, `${def.id}, ${mode}: the prompt`);
          t.press('interact'); t.frames(30, { draw: true });
          if (!t.ok(!!ui.dlg, `${def.id}, ${mode}: talking`)) continue;
          said.push(ui.dlg.lines.join('|'));
          t.eq(ui.dlgEl.querySelector('.name').textContent, def.name, `${def.id}, ${mode}: her name`);
          const P = ui.dlgEl.querySelector('.portrait'), face = getComputedStyle(P).display === 'none' || ui.dlgEl.classList.contains('noportrait') ? 'hidden' : P.querySelector('.pface') ? 'painted' : 'disc';
          t.eq(face, mode === 'fp' || !def.portrait ? 'hidden' : Assets.url('ui', def.portrait) ? 'painted' : 'disc', `${def.id}, ${mode}: her portrait`);
          // she is in the picture, over the box, and in first person not cut by its edges
          const q = n.root.position.clone(); q.y += n.height * 0.75; q.project(game.camera);
          t.ok(Math.abs(q.x) < 0.8 && q.y > -0.35 && q.y < 0.9 && q.z < 1, `${def.id}, ${mode}: her face in the picture`, q.toArray());
          t.dlgDone(); t.frames(3);
          if (!def.wander) t.near(len(n.pos, s), 0, 0.05, `${def.id}, ${mode}: she stays put`);
        }
        const want = lines[def.id] ? 'cc.npc.' + lines[def.id] : null;
        t.eq(said[0], want ? text(want) : text(`cc.npc.wickling.idle.${[1, 2, 3].find((k) => text('cc.npc.wickling.idle.' + k) === said[0])}`), def.id + ': her line');
      }
      t.ok(S.flags['met:wick'] && S.flags['met:flick'] && S.flags['seen:cc.flick.hello'], 'Pip has met both', Object.keys(S.flags).filter((k) => /^(met|seen:cc)/.test(k)));
      t.eq(store.get(SAVE_KEY).flags['met:wick'], true, 'saved');
      npc('flick').resetHome(); D.setView('fp', { instant: true }); D.standAt('flick'); t.frames(4); await t.wait(130); t.press('interact'); t.frames(3);
      t.ok(ui.dlg && /^Can I light it\?/.test(ui.dlg.lines[0]), 'and Flick wants to light something', ui.dlg && ui.dlg.lines); t.dlgDone();
      // Pip, eye to eye with her, can lean on nobody's lamp: walked straight at, all of her is past the near fade of his eye
      for (const id of ['wick', 'wickling_taper']) { const n = npc(id); before(t, n, 2.2); t.move(0, 1); t.frames(70); t.move(0, 0); t.frames(10); t.ok(len(t.pl.pos, n.pos) >= n.berth + t.pl.r - 0.03, id + ': he stops before her', len(t.pl.pos, n.pos)); }
    })],

    ['Granny Wick at dusk (S-088): from 18:00 to 21:00 at the Tower\'s foot, facing it, there again at her door by night; never while Pip looks at her', async (t) => visit(t, async (W, npc, S) => {
      const { game, D } = t, n = npc('wick'), door = W.npcSpots.wick, foot = W.spots.find((s) => s.id === 'duskwick:spot-wick-tower');
      S.flags.ch8 = true;   // (in chapter 8 she waits for Pip at her door: duskwick-ch8.js, S-091)
      put(t, -8, 60, -8, 40);
      for (const [h, at, what] of [[17.8, door, 'her door'], [18.05, foot, 'the Tower'], [20.9, foot, 'the Tower still'], [21.05, door, 'home again'], [9, door, 'and by morning']]) {
        D.setTime(h); t.frames(40);
        t.near(len(n.pos, at), 0, 0.02, `${h}: ${what}`); t.near(wrap(n.facing - at.rot), 0, 0.02, `${h}: facing it`); t.near(n.pos.y, W.ground(at.x, at.z), 0.02, `${h}: on its ground`);
      }
      // looked at, she stays till he turns away
      D.setTime(17.8); t.frames(20); put(t, door.x + 6, door.z - 2.4, door.x, door.z); t.frames(10);
      D.setTime(18.3); t.frames(60); t.near(len(n.pos, door), 0, 0.02, 'he is looking: she is still there');
      D.look(game.view.yaw + Math.PI, 0); t.frames(60); t.near(len(n.pos, foot), 0, 0.02, 'he has turned round: gone');
      // and at the Tower she can be talked to
      D.standAt('wick'); t.frames(6); t.eq(game.target && game.target.label, 'Talk · Granny Wick', 'at the Tower too');
      // come into the land in the evening: she is there from the first frame
      await D.realm('home'); D.setTime(19); await enter(t); t.near(len(game.npcs.find((q) => q.id === 'wick').pos, foot), 0, 0.02, 'whoever lands at seven in the evening finds her there');
      // the way out of the Tower ends where she stands then: he is not caught in her
      await enter(t, 'tower'); const p = t.pl.pos, x0 = p.x, z0 = p.z, she = game.npcs.find((q) => q.id === 'wick');
      t.near(len(she.pos, foot), 0, 0.02, 'she is there'); t.ok(len(p, she.pos) >= she.berth + t.pl.r && len(p, she.pos) < 2, 'he comes out beside her, not in her', len(p, she.pos)); t.frames(20); D.look(0.6, 0); t.move(0, 1); t.frames(90); t.move(0, 0); t.frames(5);
      t.ok(Math.hypot(p.x - x0, p.z - z0) > 2.5, 'and he walks away', [x0, z0, p.x, p.z]);
    })],

    ['Save & Quit right on her place (S-088): Continue finds Granny Wick there at her hour and Pip beside her on the same floor, at the Tower and on the planks at her door; one who only stood close to her has not moved', async (t) => {
      const { game, D } = t, W = await enter(t);
      if (!W) return;
      const had = { ...game.S.flags }, door = W.npcSpots.wick, foot = W.spots.find((s) => s.id === 'duskwick:spot-wick-tower'), wick = () => game.npcs.find((n) => n.id === 'wick'), p = () => t.pl.pos;
      const again = async () => { game.saveAndQuit(); for (let i = 0; i < 200 && game.state !== 'title'; i++) t.frames(1); game.continueGame(); await settle(t); t.clearEnemies(); game.spawnT = 1e9; t.frames(3); };
      try {
        game.S.flags.ch8 = true; D.freezeTime(true);
        for (const [what, at, from, h0, h] of [['the Tower', foot, door, 12, 18.1], ['her door', door, foot, 20.9, 21.1]]) for (const off of [0, 0.4]) {
          D.setTime(h0); game.syncFolk(true); put(t, at.x + off, at.z, at.x + off + 1, at.z - 5); const y = p().y, yaw = game.view.yaw;
          D.setTime(h); t.frames(40); t.near(len(wick().pos, from), 0, 0.02, `${what}, ${off}: he is on her place, so she waits where she was`);
          await again();
          t.eq(game.realms.id, 'duskwick', `${what}, ${off}: Continue in Duskwick`); t.near(len(wick().pos, at), 0, 0.02, `${what}, ${off}: she is there now`);
          const d = len(p(), wick().pos); t.ok(d >= wick().berth + t.pl.r && d < 2, `${what}, ${off}: and he beside her`, d);
          t.near(p().y, y, 0.3, `${what}, ${off}: on the same floor`); t.ok(Math.abs(wrap(game.view.yaw - yaw)) < 0.01, `${what}, ${off}: looking as he did`, [yaw, game.view.yaw]);
          const q = p().clone(); t.frames(30); t.ok(len(q, p()) < 0.02 && t.pl.grounded && !t.pl.stuck, `${what}, ${off}: standing still, on free ground`, [q.toArray(), p().toArray()]);
        }
        // he had walked up to her: a touch is no reason to move him
        const n = wick(), a = n.homeRot, d = n.berth + t.pl.r + 0.01; put(t, n.home.x + Math.sin(a) * d, n.home.z + Math.cos(a) * d, n.home.x, n.home.z); const q = p().clone();
        await again(); t.ok(len(q, p()) < 0.02, 'right before her: he is where he was', [q.toArray(), p().toArray()]);
      } finally { if (t.ui.dlg) t.dlgDone(); game.S.flags = had; D.freezeTime(false); D.setTime(12); game.syncFolk(true); }
    }],

    ['the first-person Talk with the small (S-088): to Flick and a Wickling Pip bends down and leans in, the more the smaller she is, to Granny Wick he does not; and he is upright again after it', async (t) => visit(t, async (W, npc) => {
      const { game, D, ui } = t, eye = () => game.camera.position;
      D.setView('fp', { instant: true });
      const flick = npc('flick'); flick.def = { ...flick.def, wander: 0 };   // (she keeps still for this)
      for (const [id, dip, lean] of [['flick', 0.3, true], ['wickling_mallow', 0.1, true], ['wick', 0, false]]) {
        const n = npc(id); n.resetHome(); before(t, n, 1.6); D.aimAt(n.pos.x, n.pos.y + n.height * 0.7, n.pos.z); t.frames(60, { draw: true }); await t.wait(130);
        const y0 = eye().y, d0 = len(eye(), n.pos);
        t.press('interact'); t.frames(90, { draw: true });
        if (!t.ok(ui.dlg, id + ': talking')) continue;
        t.near(y0 - eye().y, dip, 0.05, `${id}, ${n.height} m: his eye goes down`);
        const near = d0 - len(eye(), n.pos); t.ok(lean ? near > 0.15 : near < 0.05, `${id}: ${lean ? 'and nearer' : 'and no nearer'}`, near);
        if (id === 'flick') t.near(near, 0.6, 0.1, 'to a metre from her');
        t.dlgDone(); t.frames(120, { draw: true }); t.near(eye().y, y0, 0.05, id + ': upright again'); t.near(len(eye(), n.pos), d0, 0.05, id + ': and back where he stood');
      }
    })],

    ['their sounds and what is seen of each (S-088): the match every 30 s within 12 m, her lamp up and her candle out and in; Flick\'s buzz within 6 m, her lantern flickers; dust off a Wickling\'s wing; none in a Talk', async (t) => visit(t, async (W, npc) => {
      const { game, D } = t;
      await hearing(t, async (heard) => {
        const count = (k) => heard.filter((q) => q === k).length, glow = (n) => n.nodes.lamp.children[0].material.userData.glowK.value.x;
        const w = npc('wick');
        // 13 m along the plank toward the square, then nearer
        w.cueWait = 0; w.cueT = 1e3; put(t, w.home.x + 13, w.home.z - 4.2, w.home.x, w.home.z); t.frames(60); t.eq(count('candleFwup'), 0, 'over 12 m off: nothing');
        put(t, w.home.x + 8.6, w.home.z - 1.3, w.home.x, w.home.z); t.eq(count('candleFwup'), 1, 'nearer, on the plank to her house: at once');
        const lit = [], flame = []; for (let i = 0; i < 90; i++) { t.frames(1); lit.push(glow(w)); flame.push(w.nodes.flame.scale.y); }
        t.near(Math.max(...lit), 1.4, 0.02, 'her pole\'s lamp comes up by 0.4'); t.near(lit.at(-1), 1, 0.001, 'and is as it was');
        t.ok(flame[0] < 0.05 && Math.max(...flame.slice(5, 30)) > 1.3 && Math.abs(flame.at(-1) - 1) < 0.1, 'the candle is out for a moment, flares up and burns on', flame.filter((_, i) => i % 6 === 0).map((v) => +v.toFixed(2)));
        t.frames(28 * 60); t.eq(count('candleFwup'), 1, 'not again within 30 s'); t.frames(60); t.eq(count('candleFwup'), 2, 'then again');
        // the soft round of light about the lamp: faint by day, strong by night, and up with the match
        t.frames(90); const day = w.halo.material.opacity;   // (the last match has burnt down)
        t.ok(w.halo.visible && w.halo.parent === w.root && day > 0.03, 'by day a faint glow round it', day);
        w.cueWait = 0; const round = []; for (let i = 0; i < 90; i++) { t.frames(1); round.push(w.halo.material.opacity); } t.ok(Math.max(...round) > day * 1.4, 'which swells with the match', [day, Math.max(...round)]); t.near(round.at(-1), day, 0.005, 'and sinks again');
        D.setTime(22); t.frames(30); t.ok(w.halo.material.opacity > 0.4 && w.halo.material.opacity > day * 3, 'strong at ten in the evening', w.halo.material.opacity);
        const f = npc('flick'); f.def = { ...f.def, wander: 0 }; f.resetHome();   // (she keeps still from here on: a stroll toward him, and she buzzes)
        const paper = npc('flick').halo; put(t, npc('flick').home.x + 5, npc('flick').home.z + 5); t.frames(4); t.ok(paper.visible && paper.material.opacity > 0.25, 'and round Flick\'s lantern', paper.material.opacity);
        D.setTime(12); t.frames(30);
        f.cueWait = 0; put(t, f.home.x + 5.2, f.home.z + 4.2, f.home.x, f.home.z); t.frames(60); t.eq(count('wingBuzz'), 0, 'Flick, 6.7 m off: nothing');
        put(t, f.home.x + 3.6, f.home.z + 3.4, f.home.x, f.home.z); t.eq(count('wingBuzz'), 1, '5 m: a buzz');
        const k = []; for (let i = 0; i < 50; i++) { t.frames(1); k.push(glow(f)); }
        t.ok(Math.min(...k) < 0.75 && k.filter((v, i) => i && (v - k[i - 1]) * ((k[i + 1] ?? v) - v) < 0).length >= 4 && k.at(-1) === 1, 'her paper lantern flickers with it', k.map((v) => +v.toFixed(2)));
        const d = npc('wickling_dimmity'), sparkle = game.fx.sparkle, dust = []; game.fx.sparkle = function (x, y, z, ...q) { dust.push({ x, z }); return sparkle.call(this, x, y, z, ...q); };
        d.cueWait = 0; put(t, d.home.x - 3, d.home.z + 1.5, d.home.x, d.home.z);
        delete game.fx.sparkle; t.ok(count('ambMoth') >= 1, 'Dimmity: her wing stirs'); t.ok(dust.filter((q) => len(q, d.pos) < 0.6).length === 2, 'and there is dust on either side of her', dust);
        const a = []; for (let i = 0; i < 60; i++) { t.frames(1); a.push(d.nodes.armL.rotation.z); } t.ok(Math.max(...a) - Math.min(...a) > 0.25, 'and is seen to', [Math.min(...a), Math.max(...a)]);
        D.standAt('wick'); w.cueWait = 0.05; t.frames(1); await t.wait(130); t.press('interact'); t.frames(2); t.ok(!!t.ui.dlg, 'talking'); const c = count('candleFwup'); t.frames(120); t.eq(count('candleFwup'), c, 'not while she speaks'); t.dlgDone();
      });
    })],

    ['drowsy and awake (S-088): lids half down, wings drooping 20 degrees, a sway of two seconds; no hello from the drowsy; Flick\'s wings go three times a second; one who is woken opens her eyes', async (t) => visit(t, async (W, npc) => {
      const { game, D } = t, DEG = 180 / Math.PI;
      put(t, -8, 97, -8, 88); t.frames(30);
      const track = (n, frames) => { const out = { l: [], sway: [] }; for (let i = 0; i < frames; i++) { t.frames(1); out.l.push(n.nodes.armL.rotation.z * DEG); out.sway.push(n.nodes.body.rotation.z); } return out; };
      /** how many times a second a list of one number a frame goes up through its mean */
      const hz = (v) => { const m = v.reduce((a, b) => a + b, 0) / v.length; return v.filter((x, i) => i && v[i - 1] < m && x >= m).length / (v.length / 60); };
      for (const id of ['wickling_taper', 'wickling_dimmity', 'wickling_1']) {
        const n = npc(id); before(t, n, 14); n.cueWait = 1e3; t.frames(80);
        t.ok(n.root.visible && n.nodes.lids.visible, id + ': her lids are down');
        const q = track(n, 240), mean = q.l.reduce((a, b) => a + b, 0) / q.l.length;
        t.near(mean, -20, 2, id + ': her wings droop'); t.near(hz(q.sway), 0.5, 0.26, id + ': she sways once in two seconds');
      }
      const n = npc('wickling_taper'); before(t, n, 2.2); n.waved = false; t.frames(60); t.ok(n.waveT === 0 && !n.waved, 'near her: no wave');
      n.drowse = 0; before(t, n, 14); t.frames(90);
      t.ok(!n.nodes.lids.visible, 'woken: her eyes are open'); const up = track(n, 200).l; t.ok(up.reduce((a, b) => a + b, 0) / up.length > -4, 'and her wings up');
      before(t, n, 2.2); t.frames(40); t.ok(n.waved, 'and she waves'); n.drowse = 1;
      const f = npc('flick'); f.resetHome(); before(t, f, 7); f.cueWait = 1e3; t.frames(80); const q = track(f, 240);
      t.near(hz(q.l), 3, 0.3, 'Flick: three times a second'); t.ok(!f.nodes.lids && Math.max(...q.l) - Math.min(...q.l) > 15, 'wide awake');
      // she looks up at him: from close by, the cap's peak does not hide her face
      f.resetHome(); before(t, f, 1.3); t.frames(60); t.ok(f.nodes.head.rotation.x < -0.15, 'near him her head is back', f.nodes.head.rotation.x);
      t.ok(D && game.playing, 'and the game goes on');
    })],

    ['the town with everybody in it (S-088): from its ends and its square at most 200 draw calls in the main pass and 300 in all; beyond 23 m a moth is one still shape that stands as she does, her rig again within 20 m', async (t) => visit(t, async (W, npc) => {
      const { game, D } = t, R = REALMS.duskwick, views = R.views, f = (deg) => Math.PI - (deg * Math.PI) / 180;
      try {
        R.views = [[-8, 97, 0], [-21, 79, 135], [5, 79, 225], [-8, 56, 180], [-21, 97, 60], [30, 89, 270]].map(([x, z, deg]) => ({ x, z, yaw: f(deg), pitch: 0 }));
        const rows = await D.perf.views('duskwick');
        t.note('rows', rows.map((r) => [r.view, r.cam, r.mainCalls, r.totalCalls, r.totalTris].join(' ')));
        for (const r of rows) t.ok(r.mainCalls <= 200 && r.totalCalls <= 300 && r.totalTris <= 1.3e6, `view ${r.view}, ${r.cam}: ${r.mainCalls} and ${r.totalCalls} calls`, r);
      } finally { R.views = views; }
      const n = npc('wickling_taper'), at = (d) => { before(t, n, d); t.frames(4, { draw: true }); return [n.still.visible, n.rig.visible]; }, box = (o) => { n.root.updateMatrixWorld(true); return new t.THREE.Box3().setFromObject(o, true); };
      n.cueWait = 1e3; D.setView('fp', { instant: true });
      const from = (d) => { t.D.teleport(n.pos.x + d * 0.6, n.pos.z + d * 0.8, 0, 0); game.view.snap(); t.frames(3); return [n.still.visible, n.rig.visible].join(); };
      t.eq(at(4).join(), 'false,true', 'near: her rig');
      t.eq([from(19), from(22), from(24), from(22), from(19)].join(' '), 'false,true false,true true,false true,false false,true', 'one or the other, with room between the two');
      const a = box(n.still), b = box(n.rig); t.ok(a.max.distanceTo(b.max) < 0.12 && a.min.distanceTo(b.min) < 0.12, 'the same moth, her wings hanging as they do', [a, b]);
      from(24); const sleepy = n.still.geometry; n.drowse = 0; t.frames(2); t.ok(n.still.geometry !== sleepy, 'and another shape once she is awake'); n.drowse = 1;
    })],

    ['the doors of the stilt houses (S-088): Knock at each of the eight from its plank, in both cameras; its line, and the other one once Act Two is over', async (t) => visit(t, async (W, npc, S) => {
      const { game, D, ui } = t, doors = W.interact.filter((i) => i.house && i.house !== 'Long');   // (the Long House's: duskwick-lamps.js)
      t.eq(doors.length, 8, 'eight');
      for (const [i, d] of doors.entries()) {
        const h = W.props.filter((p) => p.type === 'duskwick_stilt_house').sort((a, b) => len(a, d) - len(b, d))[0], a = Math.atan2(d.x - h.x, d.z - h.z);
        D.setView(i % 2 ? 'tp' : 'fp', { instant: true });
        const said = [];
        for (const over of [false, true]) {
          if (over) S.flags.act2done = true; else delete S.flags.act2done;
          put(t, d.x + Math.sin(a) * 1.0, d.z + Math.cos(a) * 1.0, h.x, h.z); t.frames(12); await t.wait(130);
          t.eq(game.target && game.target.label, 'Knock · Door', `${d.house}: the prompt`);
          t.press('interact'); t.frames(4); said.push(ui.dlg && ui.dlg.lines.join()); t.dlgDone(); t.frames(3);
        }
        const k = `cc.door.${d.house.toLowerCase()}.`;
        t.eq(said.join(' | '), text(k + '1') + ' | ' + text(k + '2'), d.house + ': its two lines');
      }
      t.ok(game.world === W, 'and nobody lets him in');
    })],
  ];
}
