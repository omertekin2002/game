// The `duskwick` suite's tests of the Lamp Round (S-091b; js/debug/tests/duskwick.js spreads them in): every stilt lamp by a real Use in both cameras, what it does to the picture, the moths and the save; Flick
// ahead of him and what she calls; the scene at the end watched, skipped, cut off and watched again; the evening on the walk, and a save that was past Granny Wick already. Pure: tests/lamp-round.test.js; the
// whole of it in the chapter, tests/chapter.mjs ch8.
import { store } from '../../core.js';
import { SAVE_KEY } from '../../data.js';
import { LAMP, burnAt } from '../../lamp-round.js';
import { EYES } from '../../lamps-mod.js';
import { LAMPS, lampFlag } from '../../realms/duskwick/stories.js';
import { t as text } from '../../text/index.js';
import { shapeDist } from '../../world-collide.js';
import { over } from './duskwick-thief.js';

const ID = 'ch8-lampround', SEEN = 'scene:' + ID, len = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), KEYS = ['flags', 'quests', 'items', 'abilities', 'collect', 'travel', 'ending', 'introDone', 'seeds', 'bestiary'];
const errsOf = (game) => JSON.stringify(Object.fromEntries(game.modErrs)), core = (s) => JSON.stringify([s.flags, s.items, s.quests, s.collect, s.coins]);
const on = (game) => !!game.cutscene && game.cutscene.id === ID;

export function lampTests({ enter, put }) {
  /** Pip in Duskwick at `hour`, chapter 8 at `step`, the lamps `lit` burning; the save as it was afterwards */
  const visit = async (t, fn, { step = 1, hour = 18.6, lit = [], flags = {} } = {}) => {
    const W = await enter(t), { game, D } = t;
    if (!W) return;
    const L = game.stiltLamps, had = structuredClone(Object.fromEntries(KEYS.map((k) => [k, game.S[k]]))), mode = game.view.mode, e0 = errsOf(game);
    const start = (n = lit, q = step) => {
      Object.assign(game.S, structuredClone(had), { ending: true, introDone: true, seeds: { woods: 2, peaks: 2, shores: 2 }, quests: { 'act-sledding': 0, 'mq-ch7': 'done', 'mq-ch8': q }, items: { lantern: 1 }, abilities: { lantern: true }, travel: { 'chart:duskwick': true },
        flags: { wennaAwake: true, lanternGot: true, 'scene:i6-wenna-wakes': true, nellHome: true, jettyOpen: true, ch7: true, bloomDusk: true, equip: 1, 'seen:banner.mq-ch7': true, 'seen:banner.mq-ch8': true, 'met:flick': true, 'seen:cc.flick.half': true, ...Object.fromEntries(n.map((k) => [lampFlag(k), true])), ...(n.length ? { 'cc.lamps': n.length } : null), ...flags } });
      D.setTime(hour); D.freezeTime(true); D.freezeAI(true); t.clearEnemies(); game.spawnT = 1e9; game.ui.feed.clear(); L.onSession(); game.syncFolk(true); game.lantern.raised = false; game.ui.markersDirty = true;
    };
    start();
    try { await fn(W, L, (id) => game.npcs.find((n) => n.id === id), start); t.eq(errsOf(game), e0, 'no module error'); } finally {
      game.dropScenes(); game.cutscene = null; D.release(); if (t.ui.menu) t.ui.closeMenu(true); if (t.ui.dlg) t.dlgDone();
      Object.assign(game.S, had); D.freezeTime(false); D.freezeAI(false); D.setView(mode, { instant: true }); L.onSession(); for (const n of game.npcs) if (n.flight) n.resetHome(); game.syncFolk(true); t.resetPlayer(); t.frames(2);
    }
  };
  /** Pip on the planks about 1.7 m from lamp l, looking up at it */
  const at = (t, W, l) => {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2, x = l.x + Math.sin(a) * 1.7, z = l.z + Math.cos(a) * 1.7;
      if (!W.walkable(x, z) || W.bridgeAt(x, z) === null || W.collidersSome(x, z, 0.5, (c) => (c.kind === 'rail' || c.kind === 'pot') && shapeDist(c, x, z) < 0.5)) continue;
      put(t, x, z, l.x, l.z); t.D.aimAt(l.x, l.y + 2, l.z); t.frames(4); return true;
    }
    return false;
  };
  /** the names of the sounds asked for while fn runs, each with its own number */
  const hearing = async (t, fn) => { const A = t.G.audio, sfx = A.sfx, heard = []; A.sfx = function (k, o) { heard.push(k + (o && o.n ? o.n : '')); return sfx.call(this, k, o); }; try { await fn(heard); } finally { A.sfx = sfx; } return heard; };
  const said = (t) => t.ui.dlg && t.ui.dlg.lines.join('|');
  /** the scene to its end, read in passing; each(i): a frame of it */
  const play = (t, each = () => {}) => { const { game, ui, D } = t; let i = 0; const lines = []; for (; i < 3000 && (on(game) || ui.dlg); i++) { if (ui.dlg) { if (lines.at(-1) !== said(t)) lines.push(said(t)); if (i % 20 === 0) D.press('interact', 0); } t.frames(1); each(i); } return [i, lines]; };

  /** the picture as it is against the picture after off(), which on() undoes: share: of its pixels changed; more: by how much [red, green, blue] were brighter there (0-255) */
  const against = (t, off, on) => {
    const { game } = t, gl = game.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = () => { game.renderer.render(game.scene, game.camera); const b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
    t.frames(1, { draw: true }); const a = px(); off(); const b = px(); on();
    let n = 0; const more = [0, 0, 0]; for (let i = 0; i < a.length; i += 4) { const d = [0, 1, 2].map((k) => a[i + k] - b[i + k]); if (Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) > 12) { n++; d.forEach((v, k) => (more[k] += v)); } }
    return { share: +(n / (w * h)).toFixed(4), more: more.map((v) => Math.round(v / Math.max(1, n))) };
  };
  /** what the journal says of the step */
  const page = (t) => { const { ui } = t; ui.openJournal('quests', 'play'); t.frames(1); ui.journal.select(ui.journal.rows.findIndex((r) => r.quest && r.quest.id === 'mq-ch8')); t.frames(1); const out = ui.journal.detEl.textContent; ui.closeMenu(true); t.frames(2); return out; };

  return [
    ['the Lamp Round (S-091b): with the Lantern down a lamp says what it wants, with it up Use kindles it, each of the eight, in both cameras: its glass, its glow, the light on the planks, a note higher each time, the count; for good, and saved', async (t) => visit(t, async (W, L, npc) => {
      const { game, ui, D } = t, S = game.S, B = (l) => game.kit.beacon(l.n === 1 ? 'duskwick:jetty-lamp' : l.id);
      t.eq(L.list.map((l) => l.n).join(), '1,2,3,4,5,6,7,8', 'eight'); t.frames(2); t.ok(L.list.every((l) => B(l).lit === 0 && !W.lamps.includes(l.lamp)), 'all cold, the jetty\'s too at dusk');
      t.ok(page(t).includes('Relight Wickhaven\'s stilt lamps (0/8).'), 'the journal says so', page(t).slice(0, 200)); t.ok(!page(t).includes(text('qt.mq-ch8.meet')), 'in place of the step\'s own words');
      const posts = [], M = new t.THREE.Matrix4();
      for (const [i, l] of L.list.entries()) {
        const mode = i % 2 ? 'tp' : 'fp', name = `lamp ${l.n}, ${mode}: `;
        D.setView(mode, { instant: true }); game.lantern.raised = false;
        if (!t.ok(at(t, W, l), name + 'a place before it')) continue;
        t.eq(game.target && game.target.label, 'Look · Lamp', name + 'the Lantern is down');
        // its post is in the picture: one of the drawn ones
        t.frames(1, { draw: true }); game.scene.traverse((o) => { if (!o.isInstancedMesh || o.userData.scatter !== 'kit_jetty_lamp' || !o.visible || !o.layers.test(game.camera.layers)) return; for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, M); if (Math.hypot(M.elements[12] - l.x, M.elements[14] - l.z) < 0.05 && !posts.includes(l.n)) posts.push(l.n); } });
        if (i < 2) { await t.wait(130); t.press('interact'); t.frames(3); t.eq(said(t), 'The lamp wants a flame.', name + 'what it wants'); if (!i) { const C = ui.coach; t.ok([C.hint, ...C.hints].some((h) => h && h.k === 'lamp') || C.seen.has('lamp'), name + 'and a hint names the key', C.hints.map((h) => h.k)); } t.dlgDone(); t.frames(3); t.ok(!S.flags[lampFlag(l.n)], name + 'and stays cold'); }
        t.press('tool'); t.frames(4); t.eq(game.target && game.target.label, 'Kindle · Lamp', name + 'the Lantern is up'); t.ok(![ui.coach.hint, ...ui.coach.hints].some((h) => h && h.k === 'lamp'), name + 'and the hint, which would put it down again, is gone'); await t.wait(130);
        const heard = await hearing(t, () => { t.press('interact'); t.frames(3); });
        t.ok(heard.includes('lampNote' + (i + 1)) && heard.includes('lantern_pop'), name + 'its note', heard);
        t.eq([S.flags[lampFlag(l.n)], S.flags['cc.lamps'], store.get(SAVE_KEY).flags['cc.lamps']].join(), `true,${i + 1},${i + 1}`, name + 'counted, and saved');
        t.ok(L.list[i].k > 0 && L.list[i].k < 0.3, name + 'the flame has only begun', L.list[i].k); t.frames(40); t.ok(L.list[i].k === 1, name + 'and has taken');
        if (i === 7) { t.ok(!game.target || game.target.o !== l.use, name + 'nothing more to do there'); break; }
        t.frames(70, { draw: true });
        t.ok(B(l).lit === 8 && B(l).glow > 0.6 && W.lamps.includes(l.lamp) && l.lamp.power > 0.5 && L.pools.how[i] > 0.7 && L.pools.mesh.visible, name + 'glass, glow, light and planks', [B(l).lit, B(l).glow, l.lamp.power, L.pools.how[i]]);
        t.ok(!game.target || game.target.o !== l.use, name + 'nothing more to do there');
        t.eq(ui.objText.textContent.split('\u00a0·')[0], `Relight the stilt lamps (${i + 1}/8)`, name + 'the line');
        const near = L.list.filter((q) => !q.lit).sort((a, b) => len(a, game.player.pos) - len(b, game.player.pos))[0]; t.ok(ui.obj && Math.abs(ui.obj.x - near.x) < 0.01 && Math.abs(ui.obj.z - near.z) < 0.01, name + 'the compass at the nearest dark one', [ui.obj, near.id]);
      }
      t.eq(posts.join(), '1,2,3,4,5,6,7,8', 'eight posts drawn'); t.eq(LAMPS.filter((l) => S.flags[lampFlag(l.n)]).length, 8, 'all eight');
      let k = 0; for (; k < 400 && !on(game); k++) t.frames(1); t.ok(on(game), 'and the scene begins by itself', k);
    })],
    ['the Lamp Round: what a lit lamp gives by night (S-091b): light on the planks about it, a glass whose glow is amber, a light of its own colour and reach', async (t) => visit(t, async (W, L) => {
      const { game, D } = t, l = L.list[1]; D.setView('fp', { instant: true }); game.lantern.raised = false; at(t, W, l); const p = game.player.pos, G2 = game.kit.glows;
      D.aimAt(l.x + (p.x - l.x) * 0.45, l.y, l.z + (p.z - l.z) * 0.45); t.frames(60);
      const pool = against(t, () => { L.pools.mesh.visible = false; }, () => { L.pools.mesh.visible = true; }); t.note('pool', pool);
      t.ok(pool.share > 0.1 && pool.more[0] > 12 && pool.more[0] + pool.more[1] > pool.more[2] * 2.2, 'the planks are lit, and warmly', pool);
      const own = game.sky.lampLights.find((q) => q.intensity > 0.3 && Math.hypot(q.position.x - l.x, q.position.z - l.z) < 1); t.eq(own && [own.color.getHex(), own.distance].join(), [LAMP.color, LAMP.reach].join(), 'its light'); t.eq(own && own.decay, l.lamp.decay, 'and how it falls off');
      D.aimAt(l.x, l.y + 2.6, l.z); t.frames(4); const glow = against(t, () => { G2.visible = false; }, () => { G2.visible = true; }); t.note('glow', glow);
      t.ok(glow.share > 0.01 && glow.more[0] > glow.more[2] * 3, 'its glow is amber', glow);
    }, { lit: [2], hour: 22 })],
    ['the Lamp Round: where the player sees it (S-091b): the flame, then the first moth who still sleeps, near enough to make out, and she wakes in the picture; his look is his own again after it, as level as it was; not while he walks or looks about, nor with motion comfort: then she waits until he sees her', async (t) => visit(t, async (W, L, npc, start) => {
      const { game, D } = t, V = game.view, p = game.player.pos, set = game.settings, was = { reduceMotion: set.get('reduceMotion'), dialogueLookAt: set.get('dialogueLookAt') }, M = (id) => npc('wickling_' + id);
      /** lamp n alone is lit, from before it with a level look; each(i) a frame */
      const kindle = (n, mode, each = () => {}) => { start(LAMPS.map((l) => l.n).filter((k) => k < n)); game.ui.notices.hideBanner(); const l = L.list[n - 1]; D.setView(mode, { instant: true }); if (!t.ok(at(t, W, l), n + ': a place')) return null; game.lantern.raised = true; D.look(V.yaw, 0); t.frames(3); const f0 = V.fovV; game.kindle(l.use); const o = { up: 0, seen: 0, of: 0, tall: 0, first: null, f0 }, q = M(LAMPS[n - 1].wakes[0]); for (let i = 0; i < 300; i++) { each(i); t.frames(1); o.up = Math.max(o.up, V.pitch); if (q.wakeT > 0 && q.wakeT < 1.9) { o.first ??= i; o.of++; const s = V.worldToScreen({ x: q.pos.x, y: q.pos.y + q.height / 2, z: q.pos.z }, {}); o.seen += +(s.onScreen && !s.behind); const a = V.worldToScreen({ x: q.pos.x, y: q.pos.y, z: q.pos.z }, {}).ndcY, b = V.worldToScreen({ x: q.pos.x, y: q.pos.y + q.height, z: q.pos.z }, {}).ndcY; o.tall = Math.max(o.tall, (b - a) / 2); } } return o; };
      try {
        for (const [n, mode] of [[1, 'fp'], [2, 'tp'], [3, 'fp'], [5, 'tp'], [7, 'fp'], [7, 'tp']]) {
          const r = kindle(n, mode), name = `lamp ${n}, ${mode}: `; if (!r) continue;
          t.ok(r.of > 100 && r.seen === r.of && r.first > 50, name + 'she wakes after the flame, in the picture from first to last', r); t.ok(r.tall > 0.08, name + 'and not as a speck', r.tall);
          if (mode === 'fp') t.ok(r.up > 0.4, name + 'he looked up at the flame', r.up);
          t.ok(Math.abs(V.pitch) < 0.09 && !V.assist && !L.eyes && Math.abs(V.fovV - r.f0) < 0.01, name + 'his look is his own, and level', [V.pitch, !!V.assist, V.fovV, r.f0]);
        }
        // he walks on: the look comes down again and nobody has it
        let r = kindle(3, 'fp', (i) => { if (i === 20) D.move(0, -1); if (i === 60) D.move(0, 0); }); t.ok(!L.eyes && Math.abs(V.pitch) < 0.05, 'he walks: down again', V.pitch);
        // he looks about himself: where he looks it stays
        r = kindle(3, 'fp', (i) => { if (i > 15 && i < 40) D.lookDelta(40, 0); }); t.ok(!L.eyes && !V.assist && M('1').drowse === 1, 'he looks away: she sleeps on', [M('1').drowse, r.first]);
        D.lookAt(M('1').pos.x, M('1').pos.y + 0.5, M('1').pos.z); t.frames(60); t.ok(M('1').wakeT < 2 || M('1').drowse === 0, 'until he sees her', M('1').drowse);
        for (const k of ['reduceMotion', 'dialogueLookAt']) {
          set.set('reduceMotion', k === 'reduceMotion'); set.set('dialogueLookAt', k !== 'dialogueLookAt'); let still = true, y0 = null; r = kindle(5, 'fp', () => { y0 ??= V.yaw; still &&= Math.abs(V.pitch) < 0.001 && Math.abs(V.yaw - y0) < 0.001; }); t.ok(still, k + ': the look keeps still'); t.eq(M('mallow').drowse, 1, k + ': she waits');
          t.frames(Math.ceil((EYES.limit + 1) * 60) - 300); t.eq(M('mallow').drowse, 0, k + ': but not for ever');
        }
      } finally { D.move(0, 0); for (const k in was) set.set(k, was[k]); }
    })],
    ['the Lamp Round: the two moths by a lamp wake as it catches: heads up, a stretch, a hop and a word of their own; the others sleep on, and after a Continue they are as they were (S-091b)', async (t) => visit(t, async (W, L, npc) => {
      const { game, D } = t, S = game.S, ids = ['taper', 'mallow', 'dimmity', '1', '2', '3'], state = () => ids.map((id) => (npc('wickling_' + id).drowse > 0.5 ? 'z' : 'A')).join(''), l = L.list[4], T = npc('wickling_mallow');   // (the north walk's lamp: Taper and Mallow)
      t.frames(3); t.eq(state(), 'zzzzzz', 'all asleep'); D.setView('fp', { instant: true }); game.lantern.raised = true; at(t, W, l); await t.wait(130);
      const wing = () => T.nodes.armL.scale.x, rest = wing(); t.press('interact'); let top = 0, hop = 0, lids = 0;
      const heard = await hearing(t, () => { for (let i = 0; i < 300; i++) { t.frames(1, { draw: i % 4 === 0 }); const n = T; top = Math.max(top, wing()); hop = Math.max(hop, n.hop); lids += +(!n.nodes.lids.visible); } });
      t.eq(state(), 'zAzzzz', 'the first of the two by it is awake; the other, behind him, waits for his eyes'); t.ok(rest === 1 && top > 1.45 && wing() === 1, 'she stretched her wings, and folded them', [rest, top, wing()]); t.ok(hop > 0.1, 'and hopped', hop); t.ok(lids > 20, 'her eyes are open'); t.ok(heard.includes('hello') && heard.includes('wingBuzz'), 'and she said so', heard);
      const B = npc('wickling_taper').pos; D.lookAt(B.x, B.y + 0.5, B.z); t.frames(130); t.eq(state(), 'AAzzzz', 'he looks to her: the two by it are awake');
      D.standAt('wickling_taper'); t.frames(6); await t.wait(130); t.press('interact'); t.frames(4); t.eq(said(t), text('cc.npc.taper.awake'), 'she has something else to say'); t.dlgDone(); t.frames(3);
      t.eq(T.wakeT, Infinity, 'and it is over'); D.loadSave(structuredClone(store.get(SAVE_KEY))); for (let k = 0; k < 20000 && (game.realms.busy || game.trans); k++) { if (!game.trans || game.trans.phase !== 'hold') t.frames(1); else await t.wait(0); } t.frames(4);
      t.eq([state(), S === game.S, L.list.map((q) => +q.lit).join('')].join(), 'AAzzzz,false,00001000', 'Continue: the same two, the same lamp');
    })],
    ['the Lamp Round: Flick flies ahead of him to the next dark lamp, never in his way; she calls when he has come, and when half of them burn; and flies home when it is done (S-091b)', async (t) => visit(t, async (W, L, npc, start) => {
      const { game, D } = t, S = game.S, F = npc('flick'), p = game.player.pos; delete S.flags['met:flick']; delete S.flags['seen:cc.flick.half'];
      D.setView('tp', { instant: true }); put(t, -8, 120, -8, 90); let i = 0; for (; i < 60; i++) t.frames(1); game.ui.notices.hideBanner(); for (; i < 600 && !t.ui.dlg; i++) t.frames(1);
      t.eq(said(t), text('cc.npc.flick.lamps'), 'she comes to him, and asks'); t.ok(i > 40 && len(F.pos, p) < 4.6 && F.pos.y > 1.8, 'on the wing', [i, len(F.pos, p), F.pos.y]); t.dlgDone(); t.frames(10); t.ok(S.flags['met:flick'], 'they have met');
      // along the jetty: ahead of him, on the way to the lamp, and he walks through where she was
      const gaps = []; D.move(0, 1); for (let k = 0; k < 150; k++) { D.look(Math.atan2(L.next.x - p.x, L.next.z - p.z), 0); t.frames(1); if (k > 40) gaps.push([len(F.pos, p), len(F.pos, L.next) < len(p, L.next)]); } D.move(0, 0);
      t.ok(gaps.every(([d, a]) => a && d > 1 && d < 5), 'ahead of him all the way', gaps.filter(([d, a]) => !a || d <= 1 || d >= 5).slice(0, 3)); t.ok(p.z < 117, 'and he gets along', p.z); t.ok(!game.dynamicColliders(game.player).some((c) => Math.hypot(c.x - F.pos.x, c.z - F.pos.z) < 0.01), 'no body in his way'); t.ok(!t.ui.dlg, 'she says it once');
      at(t, W, L.next); t.frames(100); t.ok(len(F.pos, L.next) < 1.2 && F.pos.y > 3, 'by the lamp she waits beside its glass', [len(F.pos, L.next), F.pos.y]);
      game.lantern.raised = true; t.frames(2); for (const l of L.list.slice(0, 4)) game.kindle(l.use); t.eq(S.flags['cc.lamps'], 4, 'four'); for (i = 0; i < 700 && !t.ui.dlg; i++) t.frames(1); t.eq(said(t), text('cc.npc.flick.half'), 'half way: she says so', i); t.dlgDone(); t.frames(200); t.ok(!t.ui.dlg, 'once');
      start([1, 2, 3, 4, 5, 6]); delete S.flags['seen:cc.flick.half']; at(t, W, L.list[6]); t.frames(300); t.ok(!t.ui.dlg && len(F.pos, p) < 4.4, 'at the seventh lamp it is not half way any more', [said(t), len(F.pos, p)]);
      start([1, 2, 3, 4, 5, 6, 7, 8]); S.flags['cc.lampRound'] = true; t.frames(1); for (i = 0; i < 900 && F.flight; i++) t.frames(1); t.ok(!F.flight && len(F.pos, F.home) < 0.3 && Math.abs(F.pos.y - W.ground(F.pos.x, F.pos.z)) < 0.02, 'home, on her feet', [i, F.pos.toArray()]);
      D.standAt('flick'); t.frames(6); await t.wait(130); t.press('interact'); t.frames(4); t.eq(said(t), text('cc.npc.flick.lit'), 'and where he is wanted'); t.dlgDone();
    })],
    ['the Lamp Round: a dark lamp he looks at comes before Flick, who hovers beside it: from every side, in both cameras, with the Lantern up and down; nor does she call to him meanwhile (playtest of M12)', async (t) => visit(t, async (W, L, npc, start) => {
      const { game, D } = t, S = game.S, F = npc('flick'), p = game.player.pos, bad = [], n = { fp: 0, tp: 0, near: 0, her: 0 };
      for (const cam of ['fp', 'tp']) for (const l of L.list) {
        start(LAMPS.map((q) => q.n).filter((k) => k !== l.n).slice(0, 5)); D.setView(cam, { instant: true });
        for (let k = 0; k < 8; k++) for (const d of [1.1, 1.8]) {
          const a = (k / 8) * Math.PI * 2, x = l.x + Math.sin(a) * d, z = l.z + Math.cos(a) * d;
          if (!W.walkable(x, z) || W.bridgeAt(x, z) === null || W.collidersSome(x, z, 0.4, (c) => c.kind !== 'lamp' && c.y1 > l.y + 0.3 && shapeDist(c, x, z) < 0.4)) continue;
          put(t, x, z, l.x, l.z); L.next = l; t.frames(2); if (L.next !== l) continue;
          for (let i = 0; i < 150 && len(F.pos, F.flight || F.pos) > 0.05; i++) t.frames(1);
          game.lantern.raised = k % 2 === 0;
          for (const [up, to] of [[1.2, 0], [2.8, 0], [2.4, 0.45]]) {   // (his look on the post, on the glass, and beside it on her side, as high as she is, where she is nearer to the crosshair)
            const q = to / Math.max(0.1, len(F.pos, l)); D.aimAt(l.x + (F.pos.x - l.x) * q, l.y + up, l.z + (F.pos.z - l.z) * q); game._tgt = null; t.frames(3); n[cam]++; if (len(F.pos, p) < 2.5) n.near++;
            if (!(game.target && game.target.o === l.use)) bad.push([l.n, cam, k * 45, d, up, to, game.target && game.target.label]);
          }
          D.lookAt(F.pos.x, F.pos.y + F.height * 0.62, F.pos.z); game._tgt = null; t.frames(3); if (cam === 'fp' && game.target && game.target.o === F) n.her++;
        }
      }
      t.ok(n.fp > 100 && n.tp > 100 && n.near > 150, 'tried often enough, with her in his reach', n); t.ok(n.her > 20, 'who looks right at her still talks to her', n); t.eq(JSON.stringify(bad.slice(0, 8)), '[]', 'the lamp, each time');
      // four burn: she would call now, but not while he has a dark one before him
      start([1, 2, 3, 4]); D.setView('fp', { instant: true }); const l = L.list[4]; at(t, W, l); game.lantern.raised = true; for (let i = 0; i < 900 && len(F.pos, l) > 1.1; i++) t.frames(1); t.ok(len(F.pos, l) < 1.1, 'she is by it'); game.ui.notices.hideBanner(); D.aimAt(l.x, l.y + 2, l.z); t.frames(2); delete S.flags['seen:cc.flick.half'];
      let held = 0; for (let i = 0; i < 300; i++) { D.aimAt(l.x, l.y + 2, l.z); t.frames(1); held += +(!!game.target && game.target.o === l.use); if (t.ui.dlg) break; }
      t.eq([said(t), held > 290].join(), ',true', 'he looks at the lamp: not a word'); await t.wait(130); t.press('interact'); t.frames(3); t.ok(S.flags[lampFlag(5)] === true && !t.ui.dlg, 'and Use kindles it');
      t.frames(200); let i = 0; for (; i < 500 && !t.ui.dlg; i++) t.frames(1); t.eq(said(t), text('cc.npc.flick.half'), 'then she calls', i); t.dlgDone();
    })],
    ['the Lamp Round: the scene\'s first frame is a clean picture, by the last lamp and after a Continue: no hand, no hint, no banner, nothing old in the feed; the banner comes when play is calm again (playtest of M12)', async (t) => visit(t, async (W, L, npc, start) => {
      const { game, ui, D } = t, begin = () => { for (let i = 0; i < 300 && !on(game); i++) t.frames(1); return on(game); }, hand = () => { const v = D.vm(); return v.visible && v.tip[1] > -1; };
      const clean = (name) => { const seen = new Set(); let hands = 0, n = 0; seen.first = [over(ui).join(), hand()].join(); play(t, () => { if (!on(game)) return; n++; over(ui).forEach((k) => seen.add(k)); hands += +hand(); }); t.eq(seen.first, ',false', name + ': the first frame'); t.eq([[...seen].join(), hands].join(), ',0', name + ': and every one after it'); t.ok(n > 600, name + ': all of it', n); };
      for (const cam of ['fp', 'tp']) {
        start([1, 2, 3, 4, 5, 6, 7]); D.setView(cam, { instant: true }); at(t, W, L.list[7]); game.lantern.raised = true; t.frames(30); ui.hint('test', 'A hint of before'); ui.notices.hideBanner(); ui.showBanner('Wickhaven Stilts', 'moths and lamplight'); t.frames(3); await t.wait(500);   // (it fades in)
        t.ok(cam === 'tp' || hand(), cam + ': the blade is up'); t.ok(over(ui).includes('banner'), cam + ': a banner');
        game.kindle(L.list[7].use); if (t.ok(begin(), cam + ': it begins')) clean(cam);
        let i = 0; for (; i < 200 && !ui.notices.bannerUp; i++) t.frames(1); t.ok(ui.notices.bannerUp && ui.banner.textContent.includes('Wickhaven'), cam + ': the banner is back', i); ui.notices.hideBanner(); ui.coach.drop('test'); ui.coach.forget('test');
      }
      // Continue with all eight lit: it begins under the land's own card
      start([1, 2, 3, 4, 5, 6, 7, 8]); put(t, -8, 76, -8, 90); const cut = structuredClone(game.S); cut.quests['mq-ch8'] = 1; D.setView('fp', { instant: true });
      D.loadSave(cut); for (let k = 0; k < 20000 && !on(game); k++) { if (!game.trans || game.trans.phase !== 'hold') t.frames(1); else await t.wait(0); if (k % 200 === 0) { t.clearEnemies(); game.spawnT = 1e9; } }
      if (t.ok(on(game), 'Continue: it begins')) clean('Continue');
      ui.notices.hideBanner();
    }, { lit: [1, 2, 3, 4, 5, 6, 7] })],
    ['the Lamp Round: its scene: the eight burn up one after the other, every moth opens her wings, the round door swings open and Granny Wick is before it; then she has her first word (S-091b)', async (t) => visit(t, async (W, L, npc, start) => {
      const { game, ui, D } = t, S = game.S, wick = npc('wick'), moths = game.npcs.filter((n) => /^wickling_/.test(n.id) && n.id !== 'wickling_3'), inside = W.spots.find((q) => q.id === 'duskwick:spot-wick-inside');
      D.setView('fp', { instant: true }); put(t, -8, 76, -8, 90); t.near(len(wick.pos, inside), 0, 0.05, 'she is indoors'); t.eq([L.doorK, L.use.off, L.solids.some((c) => c.active)].join(), '0,false,false', 'the door is shut');
      put(t, -33, 99.6, -34, 101.4); t.D.aimAt(-34, 2.8, 101.4); t.frames(6); t.eq(game.target && game.target.label, 'Knock · Long House', 'a knock');
      start([1, 2, 3, 4, 5, 6, 7, 8]);   // (the eighth only now: the scene is asked for twice a second, and could begin before the knock was looked at)
      let i = 0; for (; i < 200 && !on(game); i++) t.frames(1); t.ok(on(game), 'it begins', i);
      const flash = new Map(), wide = new Map(); let open = 0, shutAtFirst = null, out = null, high = 0, seen = 0, air = 0; const fog = game.sky.fogFar;
      const heard = await hearing(t, () => { const [n, lines] = play(t, (k) => {
        if (k % 3 === 0) t.frames(0, { draw: true });
        for (const l of L.list) if (!flash.has(l.n) && L.pulseT < 9 && l.drive.glow > 1.35) flash.set(l.n, L.pulseT);
        for (const m of moths) if (!wide.has(m.id) && m.spreadT > 0.2 && m.spreadT < 1) wide.set(m.id, true);
        if (shutAtFirst === null && L.doorSet === false) shutAtFirst = L.doorK; high = Math.max(high, game.camera.position.y); if (game.camera.position.y > 15) air = Math.max(air, game.sky.fogFar); open = Math.max(open, L.doorK); if (ui.dlg) seen = L.doorK;
      }); t.ok(n > 800 && n < 1500, 'about 18 s', n / 60); t.eq(lines.join(), text('cc.scene.lampround.1'), 'her line'); });
      t.eq([...flash.keys()].join(), '1,2,3,4,5,6,7,8', 'in the order of the walk'); t.ok([...flash.values()].every((v, k, a) => !k || v > a[k - 1] + 0.15), 'one after the other', [...flash.values()]);
      t.eq(wide.size, moths.length, 'all of them on the decks'); t.ok(high > 15, 'over the square', high); t.note('fog', [fog, air]); t.ok(air > fog * 1.3, 'and the air clears up there', [fog, air]); t.eq([shutAtFirst, open, seen].join(), '0,1,1', 'shut, then open as she speaks'); t.ok(heard.includes('doorOld') && ['lampNote1', 'lampNote8'].every((k) => heard.includes(k)), 'heard', heard.filter((k) => /lamp|door/.test(k)));
      t.eq([S.flags['cc.lampRound'], S.flags[SEEN], store.get(SAVE_KEY).flags['cc.lampRound']].join(), 'true,true,true', 'done, and saved'); t.near(len(wick.pos, W.npcSpots.wick), 0, 0.05, 'she stands before her door', wick.pos.toArray());
      t.frames(40); t.eq([L.doorK, L.use.off, game.player.state, game.view.mode].join(), '1,true,normal,fp', 'it stays open, and he is free'); t.eq(ui.objText.textContent.split('\u00a0·')[0], text('qt.mq-ch8.meet.obj'), 'the step is itself again'); t.ok(page(t).includes(text('qt.mq-ch8.meet')) && !page(t).includes('stilt lamps ('), 'in the journal too');
      // the leaf stands in the way now, for him and the camera, and so does the corner behind it; the way in is free
      t.eq(L.solids.map((c) => c.active).join(), 'true,true', 'solid'); D.setView('tp', { instant: true }); let into = 0; for (const [x, z] of [[-31.7, 99.7], [-32.4, 99.6], [-31, 99.6]]) { put(t, x, z, x, z + 4); D.move(0, 1); for (let k = 0; k < 120; k++) { t.frames(1); for (const c of L.solids) if (shapeDist(c, game.player.pos.x, game.player.pos.z) < 0) into++; } D.move(0, 0); }
      t.eq(into, 0, 'he stops before it'); put(t, -34, 99.9 - 1.2, -34, 101); wick.pos.x += 3; D.move(0, 1); t.frames(60); D.move(0, 0); t.ok(game.player.pos.z > 100.3, 'the way in is free', game.player.pos.z); wick.resetHome(); D.setView('fp', { instant: true });
      put(t, wick.pos.x + Math.sin(wick.facing) * 1.6, wick.pos.z + Math.cos(wick.facing) * 1.6, wick.pos.x, wick.pos.z); D.aimAt(wick.pos.x, wick.pos.y + 0.7, wick.pos.z); t.frames(4); await t.wait(130); t.press('interact'); t.frames(1); t.eq(game.cutscene && game.cutscene.id, 'ch8-granny', 'and she has her first word');
    }, { lit: [1, 2, 3, 4, 5, 6, 7] })],
    ['the Lamp Round: the scene skipped at any moment leaves the save of the watched one; cut off by quitting it comes again; watched again it changes nothing (S-091b)', async (t) => visit(t, async (W, L, npc, start) => {
      const { game, ui, D } = t, begin = () => { for (let i = 0; i < 300 && !on(game); i++) t.frames(1); return on(game); }, put0 = () => put(t, -8, 76, -8, 90);
      put0(); t.ok(begin(), 'watched'); play(t); t.frames(5); const want = core(game.S);
      for (const k of [2, 100, 300, 620, 900]) {
        start(); put0(); t.ok(begin(), k + ': it begins'); for (let i = 0; i < k && on(game); i++) t.frames(1); t.ok(on(game), k + ': still on'); D.hold('interact'); t.frames(54); D.release('interact'); t.frames(3); t.ok(!on(game), k + ': skipped');
        t.eq(core(game.S), want, k + ': the save of the watched one'); t.eq(core(store.get(SAVE_KEY)), want, k + ': stored'); t.eq(getComputedStyle(ui.fadeEl).opacity, '0', k + ': the picture is clear'); t.frames(110);
        t.eq([L.doorK, len(npc('wick').pos, W.npcSpots.wick) < 0.05].join(), '1,true', k + ': the door is open, she is before it');
      }
      // with motion comfort the view over the square stands still from the first
      const calm = game.settings.get('reduceMotion'); game.settings.set('reduceMotion', true); try { start(); put0(); t.ok(begin(), 'motion comfort: it begins'); const c = game.camera.position; let last = null, moved = 0, up = 0; play(t, () => { if (c.y > 11) { if (last !== null) moved = Math.max(moved, Math.abs(c.y - last)); last = c.y; up++; } }); t.ok(up > 200 && moved < 0.002, 'motion comfort: no crane', [up, moved]); t.frames(5); t.eq(core(game.S), want, 'and the same save'); } finally { game.settings.set('reduceMotion', calm); }
      start(); put0(); game.save(true); t.ok(begin(), 'again'); t.frames(500); window.dispatchEvent(new Event('beforeunload')); const cut = structuredClone(store.get(SAVE_KEY)); t.eq([cut.flags['cc.lampRound'], cut.flags['cc.lamps']].join(), ',8', 'cut off: nothing of it is saved');
      ui.closeDialogue(); D.loadSave(cut); for (let k = 0; k < 20000 && (game.realms.busy || game.trans); k++) { if (!game.trans || game.trans.phase !== 'hold') t.frames(1); else await t.wait(0); }
      t.clearEnemies(); game.spawnT = 1e9; D.setTime(18.6); D.freezeTime(true); t.ok(begin(), 'Continue: it comes again'); play(t); t.frames(5); t.eq(game.S.flags['cc.lampRound'], true, 'and ends');
      // from the Lore tab, by day, with Granny Wick at her door
      D.setTime(12); game.S.quests['mq-ch8'] = 2; put(t, 30, 89.5, 40, 89.5); t.frames(30); game.save(true); const kept = JSON.stringify({ ...game.S, playTime: 0 }), was = [game.player.pos.x, game.player.pos.z].map((v) => +v.toFixed(2)).join(), stood = npc('wick').pos.clone();
      ui.openJournal('lore', 'play'); t.frames(2); const J = ui.journal; J.select(J.rows.findIndex((r) => r.id === ID)); t.frames(1); const b = J.detEl.querySelector('[data-a="replay"]'); t.ok(b && !b.disabled, 'offered'); b.click(); t.frames(1); t.ok(on(game) && game.cutscene.run.replay, 'it plays');
      let shut = 0; const [, lines] = play(t, () => { shut = Math.max(shut, +(L.doorSet === false)); }); t.eq([lines.join(), shut].join(), text('cc.scene.lampround.1') + ',1', 'the same scene, the door shut at first'); if (ui.menu) ui.closeMenu(true); t.frames(4);
      t.eq([[game.player.pos.x, game.player.pos.z].map((v) => +v.toFixed(2)).join(), len(npc('wick').pos, stood) < 0.05, L.doorK].join(), [was, true, 1].join(), 'everybody where he was, the door open'); t.eq(JSON.stringify({ ...game.S, playTime: 0 }), kept, 'the save untouched');
    }, { lit: [1, 2, 3, 4, 5, 6, 7, 8] })],
    ['the lamps of Wickhaven from then on (S-091b): low by day, from 17:24 up one by one with their tune; a save past Granny Wick has them all, silently; none anywhere else; the town within its budget with all eight lit', async (t) => visit(t, async (W, L, npc) => {
      const { game, ui, D } = t, S = game.S;
      t.frames(3); t.eq([S.flags['cc.lampRound'], S.flags['cc.lamps'], L.list.every((l) => l.lit && l.k === 1), L.doorK, !!game.cutscene, ui.feedEl.textContent.includes('Stilt lamps')].join(), 'true,8,true,1,false,false', 'a save at the Tower: the town is lit, and nobody says a word'); t.eq(['taper', 'mallow', 'dimmity', '1', '2', '3'].filter((id) => npc('wickling_' + id).drowse > 0).length, 0, 'everybody is awake');
      t.ok(!ui.objText.textContent.includes('stilt lamps'), 'the line is the step\'s own', ui.objText.textContent);
      put(t, -8, 100, -8, 90); t.frames(90); t.ok(L.list.every((l) => Math.abs(l.level - LAMP.low) < 0.01), 'low at noon');
      const heard = await hearing(t, () => { for (let h = 17.38; h < 17.75; h += 0.005) { D.setTime(h); t.frames(3); const up = L.list.filter((l) => burnAt(h, l.n) === 1).length; if (Math.abs(h - 17.5) < 0.003) t.ok(up > 1 && up < 8 && L.list.filter((l) => l.level > LAMP.low + 0.02).length <= up, 'half past five: some of them', up); } });
      t.eq(heard.filter((k) => /^lampNote/.test(k)).join(), [1, 2, 3, 4, 5, 6, 7, 8].map((n) => 'lampNote' + n).join(), 'the tune of the evening'); t.frames(80); t.ok(L.list.every((l) => l.level === 1), 'all up'); D.setTime(8); t.frames(120); t.ok(L.list.every((l) => l.level < LAMP.low + 0.01), 'and low again by morning');
      // the budget, at night, from the places where most is seen
      const { REALMS } = await import('../../realms/index.js'), R = REALMS.duskwick, views = R.views, f = (deg) => Math.PI - (deg * Math.PI) / 180; D.setTime(22);
      try { R.views = [[-8, 97, 0], [-21, 79, 135], [5, 79, 225], [-8, 56, 180], [-21, 97, 60], [30, 89, 270], [-8, 128, 0]].map(([x, z, deg]) => ({ x, z, yaw: f(deg), pitch: 0 })); const rows = await D.perf.views('duskwick'); t.note('rows', rows.map((r) => [r.view, r.cam, r.mainCalls, r.totalCalls, r.totalTris].join(' '))); for (const r of rows) t.ok(r.mainCalls <= 200 && r.totalCalls <= 300, `view ${r.view}, ${r.cam}: ${r.mainCalls} and ${r.totalCalls} calls`, r); } finally { R.views = views; }
      const lights = []; game.scene.traverse((o) => { if (o.isPointLight) lights.push(o); }); t.eq(lights.length, 5, 'and no light more than there was');
      await D.realm('home'); t.frames(3); t.eq([L.list.length, L.group, L.pools, game.scene.getObjectByName('lamp pools') ?? null, game.scene.getObjectByName('long house door') ?? null].join(), '0,,,,', 'at home nothing of it'); t.ok(!game.world.lamps.some((l) => l.bare), 'nor of its lights');
    }, { step: 3, hour: 12 })],
    ['G.debug.duskwick (S-091b): lightAll kindles what is dark by real Uses, unlightAll makes it all cold again', async (t) => visit(t, async (W, L, npc) => {
      const { game, D } = t, S = game.S; D.setView('fp', { instant: true });
      const r = await D.duskwick.lightAll(); t.eq(JSON.stringify(r), JSON.stringify({ ok: true, lit: [1, 2, 4, 5, 6, 7, 8], lamps: 8 }), 'the seven that were dark, in order'); for (let i = 0; i < 300 && !on(game); i++) t.frames(1); t.ok(on(game), 'its scene'); D.scene.skip(); t.frames(4); t.ok(S.flags['cc.lampRound'], 'over');
      S.quests['mq-ch8'] = 2; D.duskwick.unlightAll(); t.frames(3); t.eq([S.flags['cc.lamps'], S.quests['mq-ch8'], L.list.some((l) => l.lit), npc('wickling_taper').drowse, L.doorK].join(), ',1,false,1,0', 'all as he found it'); t.eq(D.duskwick.lamps().map((l) => l.lit).join(), Array(8).fill(false).join(), 'and lamps() says so');
    }, { lit: [3] })],
  ];
}
