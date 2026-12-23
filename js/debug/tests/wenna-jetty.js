// S-068b in the `wenna` in-page suite (js/debug/tests/wenna.js spreads these in, with its helpers): Nell's Jetty, Mayor Ribbit's speech and the sea chart.
//   the jetty            nothing before I.6; the old posts, the note and the boat from it on; the deck from jettyOpen, walked on foot from the sand to the T-head in both cameras and never
//                     fallen off or gone under; on the map, saved on, kept over the Nook and another session; the view's draw calls
//   the call             Ribbit's Talk sends Pip to the beach and himself, when nobody looks; his parade is left alone
//   the speech           it starts as Pip steps within 8 m, critters or none having come up there; every beat of it, the world it leaves
//   skipped, cut off     at any moment: the save of the watched one; quitting in the middle saves nothing of it and it starts again
//   watched again        the old posts and then the jetty, from the far side of the island, changing nothing
//   the chart            Sail opens it; home and Duskwick in the fog, which says why; keys, pad, a click and a press beside it
//   to be continued      the objective line, the journal's row and Nell while every land is behind fog; none of it once one is not
import { store } from '../../core.js';
import { SAVE_KEY } from '../../data.js';
import { getScene } from '../../scenes.js';
import { quest as getQuest } from '../../quests.js';
import { REALMS } from '../../realms/index.js';
import { t as text } from '../../text/index.js';
import { audit } from '../../hud/hud.js';
import { spawnAt } from '../debug.js';

const ID = 'ch7-jetty', SEEN = 'scene:' + ID, len = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const key = (t, code) => { for (const k of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(k, { code, key: code, bubbles: true })); t.frames(2); };
const playing = (t) => !!t.game.cutscene && t.game.cutscene.id === ID;
/** a save as chapter 7 comes to its last step: the Lantern shown to Nell; at noon unless told */
async function waiting(t, H, { flags = {}, hour = 12, at = null, patch = {} } = {}) {
  const S = await H.fixture('ch7-start');
  Object.assign(S.flags, { lanternGot: true, rolloCalm: true, 'met:nell': true, 'seen:home.nell.lantern': true, 'inst:1': true, 'inst:2': true, 'inst:3': true, 'seen:hoot.star': true }, flags);
  S.items = { ...S.items, lantern: 1 }; S.abilities = { ...S.abilities, lantern: true };
  S.quests = { ...S.quests, 'mq-ch7': getQuest('mq-ch7').steps.findIndex((s) => s.id === 'jetty') };
  S.visited = { ...S.visited, 0: true, 3: true, 'nook:n1': true };   // (the village and the Shores: no scene's doing)
  if (at) [S.px, S.pz] = at;
  H.load(t, { ...S, tod: hour / 24, ...patch });
  t.D.freezeTime(true); t.game.spawnT = 1e9;
  return t.game.world.jetty;
}
/** the scene with its lines read, until stop() or its end */
function run(t, stop = () => false, seen = null) {
  for (let i = 0; i < 6000 && playing(t); i++) {
    if (seen) seen(t.game.cutscene);
    if (stop(t.game.cutscene)) return true;
    if (t.ui.dlg && t.ui.dlg.t > 0.2) t.press('interact');
    t.frames(1);
  }
  return false;
}
/** Pip steps in from the village's side → the frames until it started, or -1 */
function stepIn(t, J, max = 60) { t.D.teleport(J.x + 1.5, J.z - 7.5, 0, 0); for (let i = 0; i < max; i++) { if (playing(t)) return i; t.frames(1); } return -1; }
/** what the scene decides of a save */
const kept = (S) => { const { playTime, tod, ...o } = structuredClone(S); return JSON.stringify({ ...o, flags: Object.fromEntries(Object.entries(o.flags).sort()), px: +o.px.toFixed(2), pz: +o.pz.toFixed(2), facing: +o.facing.toFixed(2), pitch: 0 }); };
/** what of it is still about → [] when nothing is */
function leftovers(t) {
  const { game } = t, out = [];
  if (game.npcs.some((n) => n.id === 'duck')) out.push('ducks');
  if (game.npcs.some((n) => n.scenePose)) out.push('a pose');
  if (t.D.jetty().hand !== null) out.push('its word on the jetty');
  if (t.ui.root.classList.contains('in-scene') || (t.ui.fadeEl.classList.contains('lit') && !game.trans) || t.ui.fadeEl.style.background) out.push('a fade, or the hidden HUD');
  return out;
}
const npc = (t, id) => t.game.npcs.find((n) => n.id === id);

export const jettyTests = (H) => [
  ['Nell\'s Jetty: nothing of it before I.6, the old posts, her note and the Dandelion from then on, the deck from jettyOpen: on foot from the sand to the T-head, and never off it (S-068b)', async (t) => {
    const { game, D, view, ui } = t, F = D.flags, W = game.world, J = W.jetty;
    H.load(t, await H.fixture('act1-bloomed')); D.freezeTime(true); D.setTime(12); game.spawnT = 1e9;
    D.teleport(J.x - 6, J.z - 9, 0.4, 0); t.frames(4);
    t.eq(D.jetty().shown + D.jetty().draws, '0', 'the bloomed island: nothing drawn'); t.eq(D.jetty().decks, 0, 'no deck'); t.ok(!W.walkable(J.x, J.z + 20), 'deep water');
    const bare = H.mainCalls(game);
    // what is left of the old one
    F.set('wennaAwake', true); t.frames(4);
    t.eq(D.jetty().shown, 'old', 'I.6: the old posts'); t.near(D.jetty().boat[0], 3, 1e-6, 'her boat by them'); t.eq(D.jetty().decks, 0, 'and no deck'); t.note('calls', [bare, H.mainCalls(game)]);
    const post = (want, what) => {
      D.teleport(J.x, J.z - 2.2, 0, 0); D.aimAt(J.x, J.y + 0.75, J.z - 0.6); t.frames(3); t.eq(game.target && game.target.label, 'Read · Mooring post', what + ': the prompt');
      t.press('interact'); t.frames(2); t.eq(ui.dlg && ui.dlg.lines.join(), text(want), what); t.dlgDone(); t.frames(2);
    };
    post('home.jetty.post.1', 'her note'); F.set('lanternGot', true); post('home.jetty.post.2', 'the new note, with the Lantern');
    const ys = []; for (let i = 0; i < 150; i++) { t.frames(1); ys.push(D.jetty().boat[1]); }
    t.ok(Math.max(...ys) > 0.1 && Math.min(...ys) < -0.1 && Math.max(...ys.map(Math.abs)) <= 0.12001, 'she bobs 0.12 m', [Math.min(...ys), Math.max(...ys)]);
    // Pip cannot stand in her: wading at her stern from the beach
    for (const dx of [2, 3, 4]) { D.teleport(J.x + dx, J.z + 1.5, 0, 0); t.move(0, 1); t.frames(150); t.move(0, 0); const p = t.pl.pos; t.ok(Math.abs(p.x - J.x - 3) > 0.9 || p.z < J.z + 7 - 2.4, 'not into her stern', [p.x - J.x, p.z - J.z]); }
    // the jetty itself
    F.set('jettyOpen', true); t.frames(4);
    t.eq(D.jetty().shown + ' ' + D.jetty().decks, 'built 3', 'jettyOpen: the ramp, the deck and the T-head'); t.near(D.jetty().boat[2], 24, 1e-6, 'the boat at the T-head');
    D.teleport(J.x, J.z - 2.2, 0, 0); D.aimAt(J.x, J.y + 0.75, J.z - 0.6); t.frames(3); t.ok(!game.target, 'the old note is gone', game.target && game.target.label);
    for (const mode of ['fp', 'tp']) {
      D.setView(mode, { instant: true }); D.teleport(J.x + 0.3, J.z - 5, 0, 0); let low = 9, air = 0;
      t.move(0, 1);
      for (let i = 0; i < 900 && t.pl.pos.z < J.z + 25.4; i++) { t.frames(1); if (t.pl.pos.z > J.z + 0.5) low = Math.min(low, t.pl.pos.y); if (!t.pl.grounded) air++; }
      t.move(0, 0); t.frames(10);
      t.ok(t.pl.pos.z > J.z + 25.3 && low > 1.29 && air === 0, mode + ': from the sand to the T-head\'s end, past Nell, on the deck', [t.pl.pos.x - J.x, t.pl.pos.z - J.z, low, air]);
      D.aimAt(J.portal.x, J.portal.y + J.portal.aim, J.portal.z); t.frames(3);
      if (mode === 'fp') { D.teleport(J.x + 0.7, J.z + 24.7, 0, 0); D.aimAt(J.portal.x, J.portal.y + J.portal.aim, J.portal.z); t.frames(3); t.eq(game.target && game.target.label, 'Sail · the Dandelion', 'the prompt on the mooring post'); }
      // nowhere off it: pushed, rolled and hopped against every side
      for (const [x, z] of [[0, 4], [0, 12], [0, 24]]) for (const yaw of [Math.PI / 2, -Math.PI / 2, 0]) for (const how of ['walk', 'dash', 'jump']) {
        if (z !== 24 && yaw === 0) continue;
        D.teleport(J.x + x, J.z + z, yaw, 0); t.move(0, 1); t.frames(20); if (how !== 'walk') t.press(how); t.frames(50); t.move(0, 0); t.frames(20);
        t.ok(t.pl.pos.y > 1.2 && t.pl.state !== 'dizzy', `${mode}: ${how} at ${z} m, ${yaw.toFixed(1)}: still on it`, t.pl.pos.toArray());
      }
    }
    D.setView('fp', { instant: true });
    // not under it either: wading in from both sides, and at its mouth
    for (const [x, z, yaw] of [[-4, 4, Math.PI / 2], [4.6, 2, -Math.PI / 2], [-3, 0.6, 2.2], [-4, 5.5, Math.PI / 2]]) { D.teleport(J.x + x, J.z + z, yaw, 0); t.move(0, 1); t.frames(140); t.move(0, 0); const p = t.pl.pos; t.ok(Math.abs(p.x - J.x) > 1.1 || p.y > 1.2 || p.z < J.z, 'not under it', [p.x - J.x, p.y, p.z - J.z]); }
    // on the map, in the save, and the view from the beach
    D.teleport(J.x, J.z + 20, 0, 0); t.frames(3); ui.ensureMap(); { const c = ui.mapImg, x = c.getContext('2d'), q = x.getImageData(Math.round(J.x + W.half), Math.round(J.z + 10 + W.half), 1, 1).data; t.ok(q[0] > 150 && q[2] < 90, 'the deck is on the map', [...q]); }
    game.save(true); const S = structuredClone(store.get(SAVE_KEY));
    H.load(t, S); t.ok(Math.abs(t.pl.pos.y - 1.3) < 0.01 && len(t.pl.pos, { x: J.x, z: J.z + 20 }) < 0.1, 'Continue on the deck: there he stands', t.pl.pos.toArray());
    if (await H.goRealm(t, 'nook')) { t.eq(D.jetty().shown + D.jetty().draws, '0', 'not in the Nook'); }
    const r = await D.realm('home', 'jetty_end'); for (let i = 0; i < 20000 && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(0); }
    t.ok(r && t.pl.pos.y > 1.29 && len(t.pl.pos, J.head) < 0.1 && D.jetty().shown === 'built', 'home by the spawn jetty_end: on the T-head', [t.pl.pos.toArray(), D.jetty()]);
    D.freezeTime(true); const views = {};
    for (const [name, x, z, yaw] of [['along it', 0, -6, 0], ['from the beach', -14, -4, 1.1], ['back at the island', 0, 25, Math.PI]]) { D.teleport(J.x + x, J.z + z, yaw, 0); t.frames(30); views[name] = H.mainCalls(game); }
    t.note('main-pass calls', views); t.ok(Object.values(views).every((n) => n <= 200), 'at most 200 main-pass draw calls', views);
    H.load(t, await H.fixture('act1-bloomed')); t.eq(D.jetty().shown + D.jetty().decks, '0', 'a session from before it: gone'); D.freezeTime(false);
  }],
  ['Mayor Ribbit\'s call: his Talk sends Pip to the beach; he goes there himself once nobody is looking, and his parade is left as it was (S-068b)', async (t) => {
    const { game, D, ui } = t, F = D.flags;
    for (const parade of [0, 1]) {
      const J = await waiting(t, H, { patch: { errands: { clover: 0, ribbit: parade } } }), r = npc(t, 'ribbit'), home = { ...game.world.npcSpots.ribbit };
      t.frames(30); t.eq(ui.objText.textContent.split('\u00a0')[0], text('qt.mq-ch7.jetty.obj'), 'the objective line'); t.ok(ui.obj && ui.obj.short === 'The beach' && len(ui.obj, J) < 0.01, 'the compass, to the old posts', ui.obj);
      F.set('seen:home.ribbit.ch7.first', true); F.set('seen:mem', null);
      D.standAt('ribbit'); t.frames(3); t.press('interact'); t.frames(2);
      t.eq(ui.dlg && ui.dlg.lines.at(-1), text('home.npc.ribbit.jetty.1'), 'his call'); t.dlgDone(); t.frames(2);
      t.eq(game.S.errands.ribbit || 0, parade, 'the parade neither begins nor ends'); t.ok(!r.follow, 'nor does he follow');
      t.frames(60); t.ok(len(r.pos, home) < 1.5, 'while Pip looks at him he stays', r.pos.toArray());
      { const a = Math.atan2(r.pos.x, r.pos.z); D.teleport(r.pos.x + Math.sin(a + Math.PI) * 6, r.pos.z + Math.cos(a + Math.PI) * 6, a + Math.PI, 0); t.frames(30); }
      t.ok(len(r.pos, J.stage.ribbit) < 0.01, 'and is gone once he looks away: on the beach', r.pos.toArray());
      game.save(true); H.load(t, structuredClone(store.get(SAVE_KEY))); t.frames(2); t.ok(len(npc(t, 'ribbit').home, J.stage.ribbit) < 0.01 && len(npc(t, 'ribbit').pos, J.stage.ribbit) < 3, 'there after Continue too, pacing up and down', npc(t, 'ribbit').pos.toArray());
    }
    D.freezeTime(false);
  }],
  ['the speech on the beach: it starts as Pip comes within 8 m of the old posts, though critters live there; its lines, the jetty behind the white, the ducks, and the world after it (S-068b)', async (t) => {
    const { game, D, ui } = t, F = D.flags;
    await t.G.assets.loadDeferred();
    // on foot from the lighthouse path with the critters of the Shores about: none comes up on the beach, and it starts
    let J = await waiting(t, H, { flags: { 'seen:home.ribbit.jetty': true } });
    D.seed(3); D.teleport(J.x + 14, J.z - 44, 0, 0); D.god(true); game.spawnT = 0; let started = -1, near = 0;
    for (let i = 0; i < 60 * 60 && started < 0; i++) {
      const a = Math.atan2(J.x - t.pl.pos.x, J.z - t.pl.pos.z); t.view.setLook(a, 0); t.move(0, len(t.pl.pos, J) > 5 ? 1 : 0); t.frames(1);
      near = Math.max(near, game.enemies.filter((e) => e.alive && len(e.pos, J) < 24).length);
      if (playing(t)) started = i;
    }
    t.move(0, 0); t.ok(started > 0, 'he walks there and it starts by itself', { started, near, pos: t.pl.pos.toArray(), enemies: game.enemies.map((e) => [e.type, +len(e.pos, t.pl.pos).toFixed(1)]) }); t.note('frames, critters within 24 m of the beach', [started, near]);
    // an enemy beside him: it waits; away from the beach or a step early: not at all
    J = await waiting(t, H); t.clearEnemies(); D.freezeAI(true); spawnAt(game, 'slime', J.x + 4, J.z - 14); t.ok(stepIn(t, J, 90) < 0, 'not with a slime beside him'); t.clearEnemies(); t.frames(2); t.ok(playing(t), 'then at once'); D.scene.skip(); D.freezeAI(false);
    J = await waiting(t, H); D.teleport(J.x + 2, J.z - 8.4, 0, 0); t.frames(60); t.ok(!playing(t), '8.6 m off: not yet');
    D.quest.set('mq-ch7', getQuest('mq-ch7').steps.length - 2); t.ok(stepIn(t, J, 60) < 0, 'nor before Nell has asked for it');
    // watched
    J = await waiting(t, H, { flags: { 'seen:home.ribbit.jetty': true } }); t.ok(stepIn(t, J) >= 0, 'it starts');
    const lines = [], shown = [], hops = new Set(); let crowd = null, deckAt = null, pinch = null, white = 0, disk = JSON.stringify(store.get(SAVE_KEY));
    await H.hearing(t, async (heard) => {
      run(t, () => false, (c) => {
        const s = D.jetty().shown; if (shown.at(-1) !== s) { shown.push(s); if (s === 'built') deckAt = { fade: c.fadeA, bg: ui.fadeEl.style.background }; }
        if (ui.dlg) { const l = ui.dlg.lines[ui.dlg.i]; if (lines.at(-1)?.[1] !== l) lines.push([ui.dlgEl.querySelector('.name').textContent, l]); }
        if (!crowd && lines.length === 1) { crowd = game.npcs.map((n) => [n.id, +(n.pos.x - J.x).toFixed(2), +(n.pos.z - J.z).toFixed(2)]).filter(([, x, z]) => Math.abs(x) < 9 && Math.abs(z) < 9); pinch = c.actors.pinch && c.actors.pinch.root.position.toArray(); game.save(true); window.dispatchEvent(new Event('beforeunload')); t.eq(JSON.stringify(store.get(SAVE_KEY)), disk, 'nothing is saved in the middle of it'); }
        for (const [k, a] of Object.entries(c.actors)) if (a.npc && a.npc.hop > 0.02) hops.add(k);
        if (ui.fadeEl.style.background) white = Math.max(white, c.fadeA);
      });
      const n = (k) => heard.filter((q) => q === k).length; t.eq([n('croak'), n('duckRipple')].join(), '1,1', 'one croak, one ripple of quacks'); t.eq(n('hello'), 0, 'nobody waves hello in the middle of it');
    });
    t.eq(JSON.stringify(lines), JSON.stringify([1, 2, 3, 4].map((k) => [k < 4 ? 'Mayor Ribbit' : 'Nell Pelliwick', text('home.scene.jetty.0' + k)])), 'the four lines, by whom they are said');
    t.eq(shown.join(), 'old,built', 'the old posts, then the jetty'); t.ok(deckAt && deckAt.bg && deckAt.fade > 0.98 && white > 0.99, 'which came behind the white', deckAt);
    t.eq(JSON.stringify(crowd.sort()), JSON.stringify([['clover', 0, -5], ['duck', -2, -6.5], ['duck', -4, -6], ['duck', 0, -7], ['duck', 2, -6.5], ['duck', 4, -6], ['nell', 2, -3], ['ribbit', -2, -3]]), 'Ribbit, Nell, Clover and the five ducks on the sand');
    t.ok(pinch && len({ x: pinch[0], z: pinch[2] }, game.world.landmarks.find((l) => l.id === 'shores')) < 3 && pinch[1] > 13, 'Captain Pinch on his gallery', pinch); t.eq(hops.size, 5, 'every duck hops with its quack');
    const S = game.S; t.ok(S.flags.jettyOpen === true && S.flags.ch7 === true && S.quests['mq-ch7'] === 'done' && S.flags[SEEN] === true, 'jettyOpen, ch7, the chapter done', [S.flags, S.quests]);
    t.eq(kept(store.get(SAVE_KEY)), kept(game.saveData()), 'saved'); t.eq(leftovers(t).join(), '', 'nothing of it left');
    t.frames(60); t.ok(t.pl.state === 'normal' && t.view.shotW === 0 && Math.abs(Math.atan2(Math.sin(t.view.yaw - Math.atan2(J.head.x - t.pl.pos.x, J.head.z - t.pl.pos.z)), Math.cos(t.view.yaw - Math.atan2(J.head.x - t.pl.pos.x, J.head.z - t.pl.pos.z)))) < 0.03, 'Pip free to go, looking at the jetty', [t.pl.state, t.view.shotW, t.view.yaw]);
    const W = game.world, back = (id, r) => len(npc(t, id).home, W.npcSpots[id]) < 0.01 && len(npc(t, id).pos, W.npcSpots[id]) < r;   // (home again, and free to wander there: npcs.js wander + 0.5)
    t.ok(back('ribbit', 2.8) && back('clover', 2.6) && len(npc(t, 'nell').pos, W.spots[1]) < 0.05 && npc(t, 'nell').pos.y > 1.29, 'Ribbit and Clover in the village, Nell on the jetty', game.npcs.map((n) => [n.id, ...n.pos.toArray()]));
    // her day: at six in the evening she goes to her door, but not under his eyes
    D.teleport(J.x, J.z + 15, 0, 0); D.setTime(18.2); t.frames(60); t.ok(len(npc(t, 'nell').pos, W.spots[1]) < 1, '18:12, looking at her: she stays'); t.view.setLook(Math.PI, 0); t.frames(40); t.ok(len(npc(t, 'nell').pos, W.spots[0]) < 0.05, 'and then is at her door', npc(t, 'nell').pos.toArray());
    D.teleport(J.x, J.z - 20, Math.PI, 0); D.setTime(6); t.frames(40); t.ok(len(npc(t, 'nell').pos, W.spots[1]) < 0.05, 'at six in the morning on the jetty again');
    // the scene by night puts her back at her door
    J = await waiting(t, H, { hour: 21 }); stepIn(t, J); D.scene.skip(); t.frames(2); t.ok(len(npc(t, 'nell').pos, W.spots[0]) < 0.05, 'by night: home to her door');
    D.freezeTime(false);
  }],
  ['the speech skipped or cut off at any moment comes to the save of the watched one; quitting in the middle saves nothing of it, and it starts again (S-068b)', async (t) => {
    const { game, D, ui } = t, flagAt = getScene(ID).steps.findIndex((s) => s.flag) + 1;
    let J = await waiting(t, H); stepIn(t, J); run(t); t.frames(2);
    const watched = kept(game.saveData()), step = (n) => (c) => c.run.i >= n, last = getScene(ID).steps.findLastIndex((s) => s.emit === 'despawn') + 1;
    for (const [what, at] of [['at once', step(0)], ['the first line', () => !!ui.dlg], ['the white', (c) => !!ui.fadeEl.style.background && c.fadeA > 0.3], ['just built', step(flagAt + 1)], ['the ducks in the air', () => game.npcs.some((n) => n.id === 'duck' && n.hop > 0.05)], ['her line', (c) => ui.dlg && c.run.i > flagAt + 10], ['all sent back', step(last)]]) {
      J = await waiting(t, H); t.ok(stepIn(t, J) >= 0 && run(t, at), what + ': reached');
      D.scene.skip(); t.ok(!playing(t) && !ui.dlg, what + ': skipped'); t.frames(1);
      t.eq(kept(game.saveData()), watched, what + ': the save of the watched one'); t.frames(40); t.eq(leftovers(t).join(), '', what + ': nothing left'); t.eq(D.jetty().shown + D.jetty().decks, 'built3', what + ': the jetty stands');
      if (!['the first line', 'just built', 'her line'].includes(what)) continue;
      J = await waiting(t, H); stepIn(t, J); run(t, at); game.saveAndQuit(); for (let i = 0; i < 200 && game.state === 'play'; i++) t.frames(1);
      const S = store.get(SAVE_KEY); t.ok(!S.flags.jettyOpen && !S.flags.ch7 && !S.flags[SEEN] && S.quests['mq-ch7'] !== 'done', what + ': quit: as if it had not begun', [S.flags, S.quests]); t.eq(leftovers(t).join(), '', what + ': quit: nothing left');
      game.continueGame(); for (let i = 0; i < 400 && !playing(t); i++) t.frames(1); t.ok(playing(t), what + ': Continue: it starts again'); D.scene.skip(); t.frames(1);
      { const a = JSON.parse(kept(game.saveData())), b = JSON.parse(watched); t.eq(JSON.stringify([a.flags, a.quests, a.px, a.pz]), JSON.stringify([b.flags, b.quests, b.px, b.pz]), what + ': and comes to the same'); }
    }
    t.frames(60); t.ok(stepIn(t, J, 90) < 0, 'it does not play twice'); D.freezeTime(false);
  }],
  ['the speech watched again from the Lore tab, from the village: the old posts, then the jetty; nothing changes, and everybody is back where he stood (S-068b)', async (t) => {
    const { game, ui, D } = t; let J = await waiting(t, H); stepIn(t, J); D.scene.skip(); t.frames(60);
    D.teleport(6, 20, 2, 0); t.frames(40); game.save(true);
    const at = [t.pl.pos.x, t.pl.pos.z, t.view.yaw].map((v) => +v.toFixed(3)), S0 = JSON.stringify({ ...game.S, playTime: 0 }), where = () => game.npcs.filter((n) => !n.def.wander).map((n) => [n.id, +n.pos.x.toFixed(1), +n.pos.z.toFixed(1)]).sort().join(), n0 = where(), shown = [];
    const go = () => { ui.openJournal('lore', 'play'); t.frames(2); ui.journal.select(ui.journal.rows.findIndex((r) => r.sec === 'scenes' && r.id === ID)); t.frames(1); return ui.journalEl.querySelector('.jdbody [data-a="replay"]'); };
    for (const how of ['watched', 'skipped']) {
      shown.length = 0; const b = go(); t.ok(b && !b.disabled, 'listed: Watch again'); b.click(); t.frames(1); t.ok(playing(t), how + ': it plays');
      run(t, (c) => how === 'skipped' && c.run.i > 18, () => { const s = D.jetty().shown; if (shown.at(-1) !== s) shown.push(s); }); if (how === 'skipped') D.scene.skip();
      t.eq(shown.join(), how === 'watched' ? 'built,old,built' : 'built,old', how + ': as it was then'); ui.closeMenu(true); t.frames(3);
      t.eq([t.pl.pos.x, t.pl.pos.z, t.view.yaw].map((v) => +v.toFixed(3)).join(), at.join(), how + ': Pip is where he was'); t.eq(where(), n0, how + ': and everybody else'); t.eq(D.jetty().shown + D.jetty().decks, 'built3', how + ': the jetty stands');
      t.eq(JSON.stringify({ ...game.S, playTime: 0 }), S0, how + ': the save is untouched'); t.eq(leftovers(t).join(), '', how + ': nothing left');
    }
    D.freezeTime(false);
  }],
  ['Sail · the Dandelion opens the sea chart: home and Duskwick in the fog, which says why; keys, the pad, a click on a land, and four ways to close it (S-068b)', async (t) => {
    const { game, ui, D, input } = t, F = D.flags, J = await waiting(t, H, { flags: { jettyOpen: true, ch7: true }, patch: { quests: { 'mq-ch7': 'done' } } }), C = ui.sailChart, FOG = text('ui.chart.fog'), line = () => ui.sailEl.querySelector('.ccap').textContent;
    const fog = () => ui.feedEl.textContent.split(FOG).length - 1, open = () => { D.teleport(J.x + 0.7, J.z + 24.7, 0, 0); D.aimAt(J.portal.x, J.portal.y + J.portal.aim, J.portal.z); t.frames(3); t.press('interact'); t.frames(2); return ui.menu; };
    t.eq(open(), 'chart', 'Use on the mooring post'); t.eq(ui.sailEl.querySelector('h2').textContent, 'The Wide Blue', 'a sketch'); t.eq(C.view.nodes.map((n) => n.id + ' ' + n.state).join(), 'home home,duskwick fog', 'home, and Duskwick in the fog'); t.eq(line(), 'Nell knows the way to Duskwick.', 'its caption');
    const pt = game.S.playTime; t.frames(20); t.eq(game.S.playTime, pt, 'the world waits');
    ui.feed.clear(); key(t, 'ArrowDown'); t.eq(C.sel, 'duskwick', 'down: Duskwick'); t.eq(line(), 'Duskwick · ' + FOG, 'and why nobody sails there'); t.eq(fog(), 0, 'only looked at'); key(t, 'Enter'); t.eq(fog(), 1, 'Enter: the toast'); t.eq(ui.menu, 'chart', 'and the chart stays'); t.eq(game.realms.id, 'home', 'nobody sails');
    key(t, 'ArrowUp'); t.eq(C.sel, 'home', 'up: home'); t.eq(line(), 'Starseed Isle · Pip is here', 'where he is'); ui.feed.clear(); key(t, 'Enter'); t.eq(fog(), 0, 'no fog there');
    key(t, 'Escape'); t.eq(ui.menu, null, 'Esc closes it'); t.frames(4); t.ok(game.playing, 'and he is back on the T-head'); t.eq(C.ctx, null, 'the closed chart keeps no save');
    // a pad
    const btn = () => ({ pressed: false, value: 0 }), pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, btn), id: 'jetty test pad', index: 0, timestamp: 0 }, own = Object.hasOwn(navigator, 'getGamepads'), old = navigator.getGamepads;
    const press = (i) => { pad.buttons[i] = { pressed: true, value: 1 }; t.frames(2); pad.buttons[i] = btn(); t.frames(3); };
    navigator.getGamepads = () => [pad];
    try { t.frames(2); t.eq(open(), 'chart', 'pad: open'); press(13); t.eq(C.sel, 'duskwick', 'D-pad down'); ui.feed.clear(); press(0); t.eq(fog(), 1, 'A: the toast'); press(1); t.eq(ui.menu, null, 'B closes it'); } finally { if (own) navigator.getGamepads = old; else delete navigator.getGamepads; input.padPrev = []; input.setDevice('keyboard'); t.frames(2); }
    // the mouse, or a finger: a land; the card; beside it; the cross
    t.eq(open(), 'chart', 'open'); await t.nextFrame(); const d = C.node('duskwick'), r = C.cv.getBoundingClientRect(), k = r.width / C.cw; ui.feed.clear();
    C.cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: r.left + d.x * C.s * k + 5, clientY: r.top + d.y * C.s * k - 5 })); t.frames(1); t.ok(C.sel === 'duskwick' && fog() === 1, 'a tap on Duskwick: the toast', [C.sel, fog()]);
    const tap = (el) => { ui.sailEl.shownAt = 0; el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); el.dispatchEvent(new MouseEvent('click', { bubbles: true })); t.frames(1); };
    tap(ui.sailEl.querySelector('.card')); t.eq(ui.menu, 'chart', 'a tap on the card keeps it'); tap(ui.sailEl); t.eq(ui.menu, null, 'one beside it closes it');
    t.eq(open(), 'chart', 'open'); ui.sailEl.querySelector('.card').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); ui.sailEl.dispatchEvent(new MouseEvent('click', { bubbles: true })); t.frames(1); t.eq(ui.menu, 'chart', 'a press that only ends beside it does not'); tap(ui.sailEl.querySelector('[data-close]')); t.eq(ui.menu, null, 'the cross');
    // with the Lamplighter's Chart, and a land that is there
    game.S.items.chart = 1; F.set('ch8', true); t.eq(open(), 'chart', 'open'); t.eq(C.view.mode + ' ' + C.view.nodes.length + ' ' + C.view.nodes.filter((n) => n.state === 'fog').length, 'chart 5 4', 'the chart: every listed land, all behind fog'); ui.closeMenu(); t.frames(2);
    const was = REALMS.duskwick; REALMS.duskwick = { id: 'duskwick', kind: 'overworld', hidden: false }; try { open(); t.eq(C.node('duskwick').state, 'open', 'a land that is there is clear'); ui.closeMenu(true); t.frames(2); } finally { if (was) REALMS.duskwick = was; else delete REALMS.duskwick; }
    delete game.S.items.chart; D.freezeTime(false);
  }],
  ['to be continued: with chapter 7 done and every land behind fog the objective line, a greyed Chapter 8 and Nell say so; with Duskwick there none of them does (S-068b)', async (t) => {
    const { game, ui, D } = t; await waiting(t, H, { flags: { jettyOpen: true, ch7: true }, patch: { quests: { 'mq-ch7': 'done' } } });
    const obj = () => { ui.markersDirty = true; t.frames(40); return ui.objText.textContent; }, talk = () => { D.standAt('nell'); t.frames(3); t.press('interact'); t.frames(2); const l = ui.dlg && ui.dlg.lines.join(); t.dlgDone(); t.frames(2); return l; };
    const rows = () => { ui.openJournal('quests', 'play'); t.frames(2); const e = [...ui.journalEl.querySelectorAll('.jrow.tbc')].map((r) => r.textContent), i = ui.journal.rows.findIndex((r) => r.step === 'tbc'); if (i >= 0) ui.journal.select(i); const d = i >= 0 ? ui.journalEl.querySelector('.jdbody') : null, out = [e.join(), d ? d.querySelector('.jstep').textContent + d.querySelectorAll('button').length : '']; ui.closeMenu(true); t.frames(1); return out.join('|'); };
    t.eq(obj(), 'To be continued ✿', 'the objective line'); t.eq(rows(), 'Chapter 8To be continued ✿|To be continued ✿0', 'the journal: a row with nothing to press'); t.eq(talk(), text('home.npc.nell.fog'), 'Nell');
    t.eq(D.quest.set('mq-ch8-tbc', 0), false, 'it is no quest'); game.save(true); t.eq(store.get(SAVE_KEY).quests['mq-ch8-tbc'], undefined, 'and never in a save');
    const was = REALMS.duskwick; REALMS.duskwick = { id: 'duskwick', kind: 'overworld', hidden: false };
    try { t.eq(obj(), 'The isle is blooming ✿', 'Duskwick there: the shipped line'); t.eq(rows(), '|', 'no row'); t.eq(talk(), text('home.npc.nell.ready'), 'Nell is ready'); } finally { if (was) REALMS.duskwick = was; else delete REALMS.duskwick; }
    D.flags.set('ch7', null); t.eq(obj(), 'The isle is blooming ✿', 'nor before the chapter is done'); D.freezeTime(false);
  }],
];

/** `wenna-layout`: the chart at this viewport */
export const jettyLayout = (H) => [
  ['the sea chart at this viewport: hud.audit() is clean, the whole of it on the screen, its names apart (S-068b)', async (t) => {
    const { ui, input } = t, phone = innerWidth <= 600 || innerHeight <= 500, was = input.lastDevice; await waiting(t, H, { flags: { jettyOpen: true, ch7: true }, patch: { quests: { 'mq-ch7': 'done' } } });
    if (phone) input.setDevice('touch');
    try {
      for (const full of [false, true]) {
        if (full) { Object.assign(t.game.S.flags, { ch8: true, ch13: true, ch14: true }); t.game.S.items.chart = 1; }
        ui.openChart(t.game.S, 'home'); if (!full) { ui.sailChart.sel = 'duskwick'; ui.sailChart.pick(); } t.frames(2); await t.nextFrame(); t.settle();
        const a = audit(), what = full ? 'the chart' : 'the sketch'; t.eq(a.count, 0, what + ': hud.audit()'); if (a.count) t.note(what, a.list);
        for (const e of ui.sailEl.querySelectorAll('h2, .cchart, .ccap, .mhint, [data-close]')) { const r = e.getBoundingClientRect(); t.ok(r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, `${what}: ${e.className || e.tagName} on the screen`, [r.left, r.top, r.right, r.bottom, innerWidth, innerHeight]); }
        const x = ui.sailEl.querySelector('[data-close]').getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(ui.sailEl.querySelector('h2')); const q = g.getBoundingClientRect(); t.ok(q.right <= x.left || q.top >= x.bottom, what + ': the title clear of the cross', [q.right, x.left]); if (phone) t.ok(x.height >= 39, 'the cross big enough for a thumb', x.height);
        const L = ui.sailChart.labels; t.near(ui.sailChart.cw / ui.sailChart.ch, 1.6, 0.01, what + ': 16 : 10'); t.ok(L.length >= (full ? 6 : 2) && L.every((p, i) => L.every((o, j) => j <= i || Math.abs(p.x - o.x) >= p.w + o.w || Math.abs(p.y - o.y) >= p.h + o.h)), what + ': its names stand apart', L.map((o) => o.id));
        ui.closeMenu(true); t.frames(1);
      }
      ui.openJournal('quests', 'play'); t.frames(2); await t.nextFrame(); t.settle(); t.eq(audit().count, 0, 'the journal with Chapter 8 waiting: hud.audit()');
    } finally { if (ui.menu) ui.closeMenu(true); input.setDevice(was || 'keyboard'); delete t.game.S.items.chart; t.D.freezeTime(false); t.frames(1); }
  }],
];
