// S-067 in the `wenna` in-page suite (js/debug/tests/wenna.js spreads these in, with its helpers): chapter 7 beneath the Great Tree. The dungeon itself on foot is the
// `dungeons` suite's; the whole chapter from save to save is tests/chapter.mjs ch7.
//   the banner           once, 3 s of the game's time, not while a scene plays or a menu is open; taken off by a way into the next realm it comes again there; a region's card waits for it
//   the Nook             his first time in: the bed, the stair, her two lines; cut off by a quit it comes again, seen it never does
//   the Lantern          Use on its chest: the spark on its root, one item-get, her three lines; watched, skipped at any moment or quit and opened again, the save is the same
//   the bottom           as he steps into the Heartwood: where he is put, her five lines, the gold along the root; the goal goes on to Nell; the lift, and the shelves fill
//   the shelves          rings alone before that; one after the other in the scene; a Pip who has found nothing is told what they are for
//   watched again        all four, changing nothing
//   the way there        the goal and the compass from the island, the Nook, the dungeon and back
//   Sir Rollo            woken once the jetty stands: his new line first, once, and then the rematch
import { store } from '../../core.js';
import { EV } from '../../events.js';
import { SAVE_KEY } from '../../data.js';
import { addScenes, getScene, removeScenes } from '../../scenes.js';
import { stepOf, quest as getQuest } from '../../quests.js';
import { t as text } from '../../text/index.js';
import { navMarkers } from '../../hud/nav.js';
import { TILE, MARGIN } from '../../realms/dungeon-compile.js';

const CHEST = 'under_roots:r5:$1', ROLLO = 'under_roots:rollo';
const playing = (t, id) => !!t.game.cutscene && t.game.cutscene.id === id;
const ups = (t) => { const B = t.ui.banner; return B.classList.contains('show') ? B.querySelector('.t').textContent + ' / ' + B.querySelector('.s').textContent : ''; };
const step = (id) => getQuest('mq-ch7').steps.findIndex((s) => s.id === id);
/** a save on chapter 7 with these scenes behind it, Continued at noon where `realm` says */
async function chapter(t, H, { at = 'nook', seen = [], flags = {}, patch = {}, realm = null, spawn = null } = {}) {
  const S = await H.fixture('ch7-start');
  Object.assign(S.flags, Object.fromEntries(seen.map((id) => ['scene:' + id, true])), { 'seen:banner.mq-ch7': true, 'inst:1': true, 'inst:2': true, 'inst:3': true, 'seen:hoot.star': true }, flags);
  H.load(t, { ...S, tod: 0.5, visited: { 0: true, ...(at === 'nook' ? {} : { 'nook:n1': true }) }, quests: { 'mq-ch7': step(at) }, ...patch });
  t.D.freezeTime(true); t.game.spawnT = 1e9;
  if (realm) { await t.D.realm(realm, spawn); await settle(t); }
}
/** what the later scenes find: the Lantern in hand, Sir Rollo calmed and his door open */
const CALM = { flags: { lanternGot: true, rolloCalm: true, ['handover:' + ROLLO]: true, 'scene:handover-rollo': true }, patch: { items: { lantern: 1 }, abilities: { lantern: true }, bosses: { woods: true, peaks: true, shores: true, [ROLLO]: true }, dungeons: { under_roots: { open: { 'r8:D1': true } } } } };
async function settle(t) {
  const { game } = t;
  for (let i = 0; i < 20000 && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(0); }
}
const starts = (t, id, max = 90) => { for (let i = 0; i <= max; i++) { if (playing(t, id)) return i; t.frames(1); } return -1; };
/** the scene with its lines read, until stop() or its end; seen(c) each frame → the lines */
function run(t, id, stop = () => false, seen = null) {
  const said = [];
  for (let i = 0; i < 9000 && (playing(t, id) || t.pl.state === 'item'); i++) {
    if (seen && t.game.cutscene) seen(t.game.cutscene);
    if (t.game.cutscene && stop(t.game.cutscene)) break;
    const d = t.ui.dlg, l = d && d.lines[d.i];
    if (l && said.at(-1) !== l) said.push(String(l));
    if (d && d.t > 0.2) t.press('interact');
    t.frames(1);
  }
  return said;
}
/** what a scene decides of a save (not the regions Pip has been in: they are counted a moment after he comes, whatever is going on) */
const kept = (S) => { const { playTime, tod, visited, ...o } = structuredClone(S); return JSON.stringify({ ...o, flags: Object.fromEntries(Object.entries(o.flags).sort()), px: +o.px.toFixed(2), pz: +o.pz.toFixed(2), facing: 0, pitch: 0 }); };
const saved = () => store.get(SAVE_KEY);
/** what of a scene is still about → [] when nothing is */
function leftovers(t) {
  const { game } = t, out = [], M = game.modules.find((m) => m.name === 'shelves');
  if (M.hand !== null) out.push('its hand on the shelves');
  game.scene.traverse((o) => { if (o.name === 'rootLight' && o.visible) out.push('its light on a root'); });
  if (t.ui.root.classList.contains('in-scene') || (t.ui.fadeEl.classList.contains('lit') && !game.trans)) out.push('a fade, or the hidden HUD');
  if (t.pl.state !== 'normal' || game.sceneQueue.length) out.push('Pip held, or a scene waiting');
  return out;
}
/** Pip on the north side of the Lantern's chest, looking at it → the prompt */
function atChest(t) {
  const c = t.game.world.dungeon.ents['r5:$1'];
  t.D.teleport(c.x, c.z - 1.45, 0, 0); t.D.aimAt(c.x, c.y + 0.5, c.z); t.frames(4);
  return t.game.target ? t.game.target.label : null;
}
/** Use, and the lid's beat → did the scene start? */
function open(t) { t.press('interact'); return starts(t, 'ch7-lantern', 60) >= 0; }
const tile = (W, c, r) => ({ x: c * TILE + 1 + MARGIN - W.half, z: r * TILE + 1 + MARGIN - W.half });
const near = (p, q, d) => Math.hypot(p.x - q.x, p.z - q.z) < d;
/** the drawn size of the keepsakes and of the rings on home's shelf */
function shelf(t) {
  const M = t.game.modules.find((m) => m.name === 'shelves'), K = M.view.kit, m = new t.THREE.Matrix4(), v = new t.THREE.Vector3();
  const size = (id, piece) => { const s = K.slots[id].find((q) => q.piece === piece); s.mesh.getMatrixAt(s.i, m); return +v.setFromMatrixScale(m).x.toFixed(3); };
  return M.view.shelves[0].niches.map((c) => ({ keep: size(c.id, 'keepsake') / c.size, ring: size(c.ring, 'nook_ring') }));
}
const none = (S) => S.every((c) => c.keep < 0.1 && c.ring === 1);
/** the room the camera is in as the frame is drawn, and where point p is in its picture (x, y from -1 to 1; null: behind it) */
function picture(t, p) {
  const W = t.game.world, C = t.game.camera, i = W.roomAt(C.position.x, C.position.z), v = new t.THREE.Vector3(p.x, p.y, p.z);
  C.updateMatrixWorld(); const z = v.clone().applyMatrix4(C.matrixWorldInverse).z; v.project(C);
  return { room: i < 0 ? null : W.dungeon.rooms[i].id, at: z < 0 ? [+v.x.toFixed(2), +v.y.toFixed(2)] : null };
}

export const rootsTests = (H) => [
  ['chapter 7 is announced once: "Chapter 7 / Under the Roots" for three seconds, never over a scene or a menu; cut short it comes again, and a region\'s card waits for it (S-067)', async (t) => {
    const { game, D, ui } = t, F = D.flags, CARD = 'Chapter 7 / Under the Roots';
    await chapter(t, H, { flags: { 'seen:banner.mq-ch7': false } });
    delete game.S.flags['seen:banner.mq-ch7']; ui.notices.hideBanner(); game.quests.banner = null;
    ui.openPause(); t.frames(40); t.eq(ups(t), '', 'not behind the pause menu'); ui.closeMenu(true);
    let n = 0; while (n < 60 && ups(t) !== CARD) { t.frames(1); n++; }
    t.ok(n < 40, 'then at once', [n, ups(t)]);
    let up = 0; while (up < 400 && ups(t) === CARD) { t.frames(1); up++; if (up === 60) ui.showBanner('Sprout Village', 'x'); if (up === 90) t.eq(F.get('seen:banner.mq-ch7'), undefined, 'not marked while it stands'); }
    t.ok(Math.abs(up - 180) <= 2, 'for three seconds', up); t.eq(ups(t), 'Sprout Village / x', 'the region\'s card that came meanwhile, after it');
    t.ok(F.get('seen:banner.mq-ch7') === true && saved().flags['seen:banner.mq-ch7'] === true, 'marked and saved');
    ui.notices.hideBanner(); t.frames(200); t.ok(ups(t) !== CARD, 'never again');
    // through the root door while it stands: it comes back on the other side, after his first scene there
    F.set('seen:banner.mq-ch7', null); n = 0; while (n < 60 && ups(t) !== CARD) { t.frames(1); n++; }
    t.eq(ups(t), CARD, 'up again'); await D.realm('nook'); await settle(t);
    t.ok(starts(t, 'ch7-nook') >= 0 && ups(t) !== CARD, 'in the Nook the scene goes first', ups(t));
    let over = false; run(t, 'ch7-nook', () => false, () => { over = over || ups(t) === CARD; }); t.ok(!over, 'and nothing lies over it');
    ui.notices.hideBanner(); n = 0; while (n < 120 && ups(t) !== CARD) { t.frames(1); n++; }
    t.eq(ups(t), CARD, 'then the chapter\'s name'); t.frames(190); t.eq(F.get('seen:banner.mq-ch7'), true, 'and that was it');
    await H.goRealm(t, 'home');
    // a region's card that is up already is read first
    await chapter(t, H, { flags: { 'seen:banner.mq-ch7': false } }); const due = () => { delete game.S.flags['seen:banner.mq-ch7']; ui.notices.hideBanner(); game.quests.banner = null; t.frames(1); };
    due(); ui.showBanner('Sprout Village', 'x'); n = 0; while (n < 400 && ups(t) !== CARD) { t.frames(1); n++; }
    t.ok(n > 200 && n < 270, 'after a region\'s card, once that has stood its time', n);
    // with a critter after him it does not even try: up and off again, it held the room at the top of the screen for a card nobody saw
    due(); D.freezeAI(true); const foe = D.spawn('bat', 6, 10) && D.last; foe.noticed = true;
    let tries = 0; const O = ui.showBanner; ui.showBanner = function (...a) { tries++; return O.apply(this, a); }; const N = ui.notices, O2 = N.showBanner; N.showBanner = function (...a) { tries++; return O2.apply(this, a); };
    try { t.frames(150); } finally { ui.showBanner = O; delete N.showBanner; }
    t.eq([tries, ups(t), F.get('seen:banner.mq-ch7')].join(), '0,,', 'a critter that has noticed him 6 m off: not once in 150 frames');
    foe.noticed = false; n = 0; while (n < 60 && ups(t) !== CARD) { t.frames(1); n++; } t.eq(ups(t), CARD, 'it lets him be: there it is'); D.freezeAI(false); t.clearEnemies(); ui.notices.hideBanner();
    D.freezeTime(false);
  }],
  ['the Nook, the first time: the bed, the stair, Wenna\'s two lines; the picture is Pip\'s eye in both cameras; a quit in the middle and it comes again, seen it does not (S-067)', async (t) => {
    const { game, D } = t, L = [1, 2].map((k) => text('home.scene.ch7nook.0' + k));
    for (const mode of ['fp', 'tp']) {
      await chapter(t, H, { at: 'nook' }); D.setView(mode, { instant: true });
      await D.realm('nook'); await settle(t);
      t.ok(starts(t, 'ch7-nook') >= 0, mode + ': it starts as he comes in');
      const p0 = t.pl.pos.clone(), looks = [], W = game.world, E = W.dungeon.ents['n1:^1'], bed = tile(W, 1, 1.5);
      const said = run(t, 'ch7-nook', () => false, () => { const d = t.ui.dlg; if (d && d.t > 0.15) { const l = d.lines[d.i], q = l === L[0] ? bed : E, a = Math.atan2(q.x - t.pl.pos.x, q.z - t.pl.pos.z) - game.view.yaw; looks.push([l === L[0] ? 0 : 1, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))]); } });
      t.eq(said.join('|'), L.join('|'), mode + ': what she says');
      t.ok([0, 1].every((k) => Math.min(...looks.filter((q) => q[0] === k).map((q) => q[1])) < 0.05), mode + ': the bed, then the stair, in the middle of the picture', looks.slice(0, 4));
      t.frames(40);
      t.ok(game.view.mode === mode && near(t.pl.pos, p0, 0.01) && !leftovers(t).length, mode + ': then his own view again, where he stood', [game.view.mode, leftovers(t)]);
      t.ok(saved().flags['scene:ch7-nook'] === true && stepOf(game.S, 'mq-ch7') === step('lantern'), mode + ': saved, and the goal is the stair', game.S.quests);
      await H.goRealm(t, 'home'); await D.realm('nook'); await settle(t); t.ok(starts(t, 'ch7-nook', 60) < 0, mode + ': not a second time');
      await H.goRealm(t, 'home');
    }
    // cut off
    await chapter(t, H, { at: 'nook' }); D.setView('fp', { instant: true }); await D.realm('nook'); await settle(t); starts(t, 'ch7-nook');
    run(t, 'ch7-nook', (c) => c.run.i >= 4); const mid = kept(saved()); game.save(true); window.dispatchEvent(new Event('beforeunload'));
    t.ok(kept(saved()) === mid && saved().flags['scene:ch7-nook'] === undefined && saved().realm.id === 'nook', 'quit in the middle: nothing of it is saved');
    D.loadSave(saved()); await settle(t); t.ok(starts(t, 'ch7-nook', 200) >= 0, 'Continued there, it is before him again');
    D.scene.skip(); t.frames(5); t.eq([game.S.flags['scene:ch7-nook'], leftovers(t).join()].join(), 'true,', 'skipped: seen');
    await H.goRealm(t, 'home'); D.freezeTime(false);
  }],
  ['the Glowbud Lantern from its chest: the spark on the root, one item-get, one Lantern; watched, skipped at every beat, or quit and opened again, the same save (S-067)', async (t) => {
    const { game, D } = t, F = D.flags, L = [1, 2, 3].map((k) => text('dg.ur.scene.lantern.0' + k)), GOT = text('item.get.lantern.1'), start = (more) => chapter(t, H, { at: 'lantern', seen: ['ch7-nook'], realm: 'under_roots', ...more });
    await start(); t.eq(atChest(t), 'Open · Chest', 'the prompt');
    let lit = 0, shut = 0; const ahead = [];
    t.ok(open(t), 'the lid, and the scene');
    const before = kept(saved()); t.ok(!saved().chests[CHEST], 'saved as it begins, the chest shut');
    const said = run(t, 'ch7-lantern', () => false, (c) => {
      const o = game.scene.getObjectByName('rootLight'), M = game.modules.find((m) => m.name === 'dungeon').view.roots.list[0];
      if (o && M.mesh.visible) lit++;
      if (M.glow && M.dur > 0) { const e = game.camera.position, g = M.glow, q = M.path.getPoint(M.u); ahead.push(q.distanceTo(e) - Math.hypot(g.x - e.x, g.y - e.y, g.z - e.z)); }
      if (kept(saved()) !== before) shut++;
      if (c.run.i === 9 && !game.S.flags.lanternGot) game.save(true);
    });
    t.eq(said.join('|'), [L[0], L[1], GOT, L[2]].join('|'), 'what is said, and the item-get between');
    t.ok(lit > 60 && lit < 80, 'the light runs down the root for 1.2 s', lit); t.eq(shut, 0, 'nothing is saved before its end');
    t.ok(ahead.length > 30 && Math.min(...ahead) > 0.2, 'the glow at its head is on this side of the root, which would cut it in half', [ahead.length, Math.min(...ahead)]);
    t.frames(30);
    const want = kept(saved()), S = game.S;
    t.ok(S.items.lantern === 1 && S.abilities.lantern && S.chests[CHEST] === true && S.flags.lanternGot && S.flags['scene:ch7-lantern'] && F.get('equip') === 1, 'one Lantern, in his hand; the chest open', [S.items, S.chests, S.flags.equip]);
    t.ok(stepOf(S, 'mq-ch7') === step('rollo') && !leftovers(t).length, 'the goal goes on to the rumbling', [S.quests, leftovers(t)]);
    t.ok(atChest(t) !== 'Open · Chest', 'and it is not offered again');
    // skipped at every beat of it, a line or the item-get open or not
    const gets = [], off = game.events.on(EV.ITEM_GET, (p) => gets.push(p.portrait));
    const n = getScene('ch7-lantern').steps.length;
    for (let cut = 1; cut <= n; cut += 2) {
      await start(); atChest(t); gets.length = 0; open(t); run(t, 'ch7-lantern', (c) => c.run.i >= cut);
      if (playing(t, 'ch7-lantern')) D.scene.skip();
      const more = []; for (let i = 0; i < 400 && (t.ui.dlg || t.pl.state === 'item'); i++) { if (t.ui.dlg) { more.push(t.ui.dlg.lines[t.ui.dlg.i]); t.dlgDone(); } t.frames(2); }
      t.frames(5); game.save(true);
      t.eq(kept(saved()), want, `skipped at step ${cut}: the same save`); t.eq(gets.join(), 'lantern', '… one item-get'); if (cut < 8) t.eq(more.join('|'), GOT, '… and he is told what he has got'); t.ok(!leftovers(t).length && !game.heldItem, `… and nothing left of it`, leftovers(t));
    }
    // skipped as a player does it, Use held: whenever he does, the scene ends with the item-get before him, Pip holding it up, until he has read it
    for (const [mode, name, from] of [['fp', 'from her first line', () => !!t.ui.dlg], ['tp', 'from her first line', () => !!t.ui.dlg], ['fp', 'in the spark', (c) => c.run.i >= 7], ['fp', 'half a second before the item-get', (c) => c.run.i >= 7 && c.block && c.block.t < 0.5]]) {
      await start(); D.setView(mode, { instant: true }); atChest(t); gets.length = 0; open(t); run(t, 'ch7-lantern', from);
      t.hold('interact'); t.frames(90); t.release('interact'); t.frames(30);
      t.ok(t.ui.dlg && t.ui.dlg.lines[0] === GOT && t.pl.state === 'item' && !!game.heldItem && gets.join() === 'lantern', `Use held ${name} (${mode}): the item-get is up`, [t.ui.dlg && t.ui.dlg.lines, t.pl.state, gets, !!game.cutscene]);
      t.eq(game.view.mode, mode, '… in his own view'); t.dlgDone(); t.frames(5); if (playing(t, 'ch7-lantern')) D.scene.skip(); t.dlgDone(); t.frames(5); game.save(true);
      t.eq([kept(saved()) === want, gets.length, leftovers(t).join(), !!game.heldItem].join(), 'true,1,,false', '… read, it is over: the same save, once');
    }
    off(); D.setView('fp', { instant: true });
    // quit with it half done: shut again on Continue, and it plays as before
    for (const cut of [2, 7, 9]) {
      await start(); atChest(t); open(t); run(t, 'ch7-lantern', (c) => c.run.i >= cut); t.frames(2); window.dispatchEvent(new Event('beforeunload'));
      const q = saved(); t.ok(!q.chests[CHEST] && !q.items.lantern && !q.flags.lanternGot, `quit at step ${cut}: neither opened nor given`, [q.chests, q.items]);
      D.loadSave(q); await settle(t); t.frames(5); const l = atChest(t); t.ok(l === 'Open · Chest', '… it is shut on Continue', [l, game.realms.id, t.pl.state, t.pl.frozen, t.pl.pos.toArray(), !!t.ui.dlg, t.ui.menu, !!game.trans, !!game.cutscene, game.S.chests, game.playing]); t.ok(open(t), '… and opens'); run(t, 'ch7-lantern'); t.frames(5); game.save(true); t.eq(kept(saved()), want, '… the same save');
    }
    // another scene on the stage as the lid is up: it falls shut, and the next Use gives the Lantern as ever
    addScenes([{ id: 'test.stage', realm: 'under_roots', title: 'T', start: 'call', when: null, cast: {}, skippable: true, replay: true, steps: [{ wait: 1 }], after: [] }]);
    try {
      await start(); atChest(t); const q = kept(saved()), lid = () => game.modules.find((m) => m.name === 'dungeon').pz.chests.find((c) => c.id === CHEST).posed;
      t.press('interact'); t.frames(5); t.ok(lid(), 'the lid goes up'); t.ok(D.scene.play('test.stage') && playing(t, 'test.stage'), 'another scene begins under it'); t.frames(50);
      t.ok(playing(t, 'test.stage') && !lid() && !game.S.chests[CHEST] && !game.S.items.lantern && kept(saved()) === q, 'the lid is shut again, nothing given or saved', [lid(), game.S.chests, game.S.items]);
      for (let i = 0; i < 120 && game.cutscene; i++) t.frames(1); delete game.S.flags['scene:test.stage']; t.frames(3);
      t.eq(atChest(t), 'Open · Chest', 'it is offered again'); t.ok(open(t), '… and opens'); run(t, 'ch7-lantern'); t.frames(5); game.save(true); t.eq(kept(saved()), want, '… the same save');
    } finally { removeScenes('test.stage'); }
    // a bat beside him does not keep the Lantern from him
    await start(); atChest(t); D.freezeAI(true); D.spawn && D.spawn('bat', 1); t.ok(open(t), 'with a Dozy Bat about, all the same'); D.scene.skip(); t.dlgDone(); D.freezeAI(false); t.clearEnemies();
    await H.goRealm(t, 'home'); D.freezeTime(false);
  }],
  ['the Heartwood: on foot through Sir Rollo\'s door, her five lines, the gold along the root; the goal is Nell; up the lift, and the keepsakes come home to their shelf (S-067)', async (t) => {
    const { game, D, ui } = t, L = [1, 2, 3, 4, 5].map((k) => text('dg.ur.scene.bottom.0' + k)), toasts = [], toast = ui.toast;
    ui.toast = function (m, ...r) { toasts.push(String(m)); return toast.call(this, m, ...r); };
    try {
      for (const found of [['acorn', 'bottle'], []]) {
        await chapter(t, H, { at: 'wenna', seen: ['ch7-nook', 'ch7-lantern'], flags: CALM.flags, patch: { ...CALM.patch, secrets: Object.fromEntries(found.map((k) => [k, true])) }, realm: 'nook' });
        t.ok(none(shelf(t)), 'before it the shelves hold nothing but rings', shelf(t)); t.eq(ui.obj && ui.obj.short, 'Great Tree', 'the goal');
        await D.realm('under_roots'); await settle(t);
        const W = game.world, E = W.dungeon.ents, d = E['r8:D1'];
        D.teleport(d.x - 3, d.z, Math.PI / 2, 0); D.move(0, 1); const n = starts(t, 'ch7-wenna-bottom', 200); D.move(0, 0);
        t.ok(n > 5, 'as he steps in', n);
        let glow = 0, put = null, when = null;
        const said = run(t, 'ch7-wenna-bottom', () => false, (c) => { const m = game.modules.find((q) => q.name === 'dungeon').view.roots.list[1]; if (m.mesh.visible) { glow++; when = when || (ui.dlg && ui.dlg.lines[ui.dlg.i]); } if (c.run.i === 6 && !put) put = t.pl.pos.clone(); });
        t.eq(said.join('|'), L.join('|'), 'what she says'); t.ok(put && near(put, tile(W, 22.6, 28), 0.6), 'he stands before the heart\'s face', put);
        t.ok(glow > 20 && when !== L[0], 'the gold runs out with "Every isle out there has a beacon"', [glow, when]);
        t.frames(60); t.ok(!leftovers(t).length && stepOf(game.S, 'mq-ch7') === step('nell') && saved().quests['mq-ch7'] === step('nell'), 'the goal goes on to Nell', [leftovers(t), game.S.quests]);
        const X = E['r9:X1']; t.ok(ui.obj && ui.obj.short === 'Nell' && near(ui.obj, X, 0.1), 'and the compass points at the lift', ui.obj);
        D.teleport(X.x - 1.7, X.z, Math.PI / 2, 0); t.frames(4); t.eq(game.target && game.target.label, 'Use · Root Lift', 'the lift');
        toasts.length = 0; t.press('interact'); t.frames(1); await settle(t);
        t.ok(game.realms.id === 'nook' && game.S.dungeons.under_roots.done === true, 'up in the Nook, the dungeon done');
        t.ok(starts(t, 'ch7-keepsakes') >= 0, 'and there the shelf'); const grown = [];
        run(t, 'ch7-keepsakes', () => false, (c) => { if (c.run.i >= 4) { const k = shelf(t).filter((q) => q.keep > 0.5).length; if (grown.at(-1) !== k) grown.push(k); } });
        t.eq(grown.join(), found.map((_, i) => i).concat(found.length).join(), 'one after the other', grown);
        t.eq(toasts.filter((m) => /Nook/.test(m)).join(), text(found.length ? 'home.toast.keepsakes' : 'home.toast.keepsakes.none'), 'and the toast');
        t.frames(60); const s = shelf(t); t.eq(s.map((q) => +(q.keep > 0.95)).join(), found.length ? '1,0,1,0' : '0,0,0,0', 'they stand there', s); t.ok(!leftovers(t).length, 'nothing left of the scene', leftovers(t));
        const Q = game.world.spawns.lift; t.ok(near(t.pl.pos, Q, 0.8), 'Pip where the lift let him out', t.pl.pos.toArray());
        D.loadSave(saved()); await settle(t); t.ok(starts(t, 'ch7-keepsakes', 60) < 0 && shelf(t).filter((q) => q.keep > 0.95).length === found.length, 'on Continue they are there at once');
      }
    } finally { ui.toast = toast; }
    // r6's Dimlings are up, and cannot come out of r6: they keep nobody waiting. One that can get to him does
    await chapter(t, H, { at: 'wenna', seen: ['ch7-nook', 'ch7-lantern'], ...CALM, realm: 'under_roots' }); D.freezeAI(true);
    D.dungeon.warp('r6'); for (let i = 0; i < 200 && !game.enemies.filter((e) => e.alive).length; i++) t.frames(1);
    { const k = game.world.dungeon.ents['r9:I1'], p = tile(game.world, 21.3, 28), foes = () => game.enemies.filter((e) => e.alive && e.homeRoom != null && e.dist() < 24).length;
      D.spawn('bat', 3); const bat = D.last; bat.pos.x = k.x; bat.pos.z = k.z - 5; D.teleport(p.x, p.z, Math.PI / 2, 0); t.ok(foes() > 1, 'the wave of r6 within 24 m, behind its walls', game.enemies.map((e) => [e.type, e.homeRoom, +e.dist().toFixed(1)]));
      t.eq(starts(t, 'ch7-wenna-bottom', 60), -1, 'a bat in the Heartwood: not yet'); bat.remove(); bat.removed = true; const n = starts(t, 'ch7-wenna-bottom', 60);
      t.ok(n >= 0 && n < 5 && foes() > 1, 'without it at once, whoever is about in r6', [n, foes()]); D.scene.skip(); D.freezeAI(false); t.clearEnemies(); }
    // cut off or skipped: the bottom's and the shelf's
    for (const how of ['skip', 'quit']) {
      await chapter(t, H, { at: 'wenna', seen: ['ch7-nook', 'ch7-lantern'], ...CALM, realm: 'under_roots' });
      const k = game.world.dungeon.ents['r9:I1']; D.teleport(k.x - 5, k.z, Math.PI / 2, 0); t.ok(starts(t, 'ch7-wenna-bottom') >= 0, how + ': it starts'); run(t, 'ch7-wenna-bottom', (c) => c.run.i >= 8);
      if (how === 'skip') { D.scene.skip(); t.frames(10); t.ok(saved().flags['scene:ch7-wenna-bottom'] && saved().quests['mq-ch7'] === step('nell') && !leftovers(t).length, 'skipped: as watched', [saved().quests, leftovers(t)]); } else {
        game.save(true); t.eq([saved().flags['scene:ch7-wenna-bottom'], saved().quests['mq-ch7']].join(), ',' + step('wenna'), 'quit: it never was'); D.loadSave(saved()); await settle(t); D.teleport(k.x - 5, k.z, Math.PI / 2, 0); t.ok(starts(t, 'ch7-wenna-bottom') >= 0, 'and is there again'); D.scene.skip();
      }
    }
    await D.realm('nook', 'lift'); await settle(t); starts(t, 'ch7-keepsakes'); D.scene.skip(); t.frames(5); t.ok(game.S.flags['scene:ch7-keepsakes'] && !leftovers(t).length, 'the shelf\'s, skipped', leftovers(t));
    await H.goRealm(t, 'home'); D.freezeTime(false);
  }],
  ['chapter 7\'s scenes watched again: each in its own realm, changing nothing, the shelves filled and left as they were (S-067)', async (t) => {
    const { game, D } = t, all = ['ch7-nook', 'ch7-lantern', 'ch7-wenna-bottom', 'ch7-keepsakes'];
    await chapter(t, H, { at: 'nell', seen: all, ...CALM, patch: { ...CALM.patch, chests: { [CHEST]: true }, secrets: { stone: true }, visited: { 0: true, 'nook:n1': true, 'nook:n2': true, 'under_roots:r1': true, 'under_roots:r5': true, 'under_roots:r9': true }, dungeons: { under_roots: { open: { 'r8:D1': true }, rooms: { r1: true, r5: true, r9: true } } } } });
    for (const realm of ['nook', 'under_roots']) {
      await D.realm(realm); await settle(t); t.frames(30);
      for (const id of all) {
        const def = getScene(id);
        if (def.realm !== realm) { t.ok(!D.scene.replay(id), id + ': not from here'); continue; }
        const SEE = { 'ch7-nook': ['n1', tile(game.world, 1, 1.5), game.world.dungeon.ents['n1:^1']], 'ch7-lantern': ['r5', game.world.dungeon.ents['r5:$1']] }[id], seen = [];
        if (id === 'ch7-nook') { D.teleport(...Object.values(tile(game.world, 11, 3)), 0, 0); t.frames(90); game.save(true); }   // (from the Hollow beside it)
        if (SEE) t.ok(game.world.roomAt(t.pl.pos.x, t.pl.pos.z) !== game.world.dungeon.rooms.findIndex((r) => r.id === SEE[0]), id + ': asked for in another room');
        const was = kept(game.S), p = t.pl.pos.clone(), shelfWas = realm === 'nook' ? JSON.stringify(shelf(t)) : ''; let filled = 0, bare = 0;
        t.ok(D.scene.replay(id) && starts(t, id, 30) >= 0, id + ': plays');
        const said = run(t, id, () => false, (c) => { if (SEE && t.ui.dlg && t.ui.dlg.t > 0.1) seen.push(SEE.slice(1).map((q) => picture(t, { x: q.x, y: (q.y || 0) + 0.6, z: q.z }))); if (id === 'ch7-keepsakes') { const k = shelf(t)[1].keep; if (c.run.i === 4) bare += k < 0.1; if (k > 0.95) filled++; } });
        t.eq(said.length, def.steps.filter((s) => s.say).length, id + ': all its lines, and no item-get', said); t.frames(10);
        t.ok(kept(game.S) === was && near(t.pl.pos, p, 0.01) && !leftovers(t).length, id + ': the save, Pip and the room as before', [leftovers(t), t.pl.pos.toArray(), p.toArray(), kept(game.S) === was]);
        if (SEE) t.ok(seen.length > 3 && seen.every((s) => s.every((q) => q.room === SEE[0])) && SEE.slice(1).every((_, k) => seen.some((s) => s[k].at && s[k].at.every((v) => Math.abs(v) < 0.6))), id + ': the picture is of the room it is played in, and what she speaks of is in it', seen.slice(0, 3));
        if (id === 'ch7-keepsakes') t.ok(bare > 0 && filled > 0 && JSON.stringify(shelf(t)) === shelfWas, 'the shelf: empty, then filled', [bare, filled]);
      }
    }
    await H.goRealm(t, 'home'); D.freezeTime(false);
  }],
  ['chapter 7\'s goals from where Pip is: the root door on the island, the stair in the Nook, the thing itself down there, the way out when Nell is next (S-067)', async (t) => {
    const { game, D, ui } = t, goal = () => { ui.markersDirty = true; ui.objT = 1; t.frames(3); return [ui.objText.textContent.split('\u00a0')[0], ui.obj && ui.obj.short]; }, P = (id) => game.world.portals.find((p) => p.id === id);
    const pill = () => { const e = ui.root.querySelectorAll('.cmk.obj .dist'); return e.length === 1 ? e[0].textContent : e.length + ' badges'; };   // the objective's distance on the compass
    const seen = ['ch7-nook', 'ch7-lantern', 'ch7-wenna-bottom', 'ch7-keepsakes'], O = (id) => [text(`qt.mq-ch7.${id}.obj`), text(`qt.mq-ch7.${id}.short`)].join('|');
    await chapter(t, H, { at: 'lantern', seen });
    t.eq(goal().join('|'), O('lantern'), 'on the island'); t.ok(!/\d/.test(ui.objText.textContent), 'no distance: it would be the door\'s', ui.objText.textContent); t.ok(near(ui.obj, P('home:rootdoor'), 0.01), 'at the root door', ui.obj); t.eq(pill(), '', 'nor on the compass');
    // the journal's marker goes there too
    ui.openJournal('quests', 'play'); t.frames(1); ui.journal.select(ui.journal.rows.findIndex((r) => r.quest.id === 'mq-ch7')); const map = ui.journalEl.querySelector('[data-a="showmap"]'), mark = () => navMarkers(game.world, game.S).find((m) => m.kind === 'waypoint');
    t.ok(!!map && !mark(), 'the journal can show it on the map'); map.click(); t.frames(1); t.ok(mark() && near(mark(), P('home:rootdoor'), 0.5), 'its marker is on the root door', mark()); game.S.waypoint = null; ui.closeMenu(true); t.frames(1);
    await D.realm('nook'); await settle(t); t.eq(goal().join('|'), O('lantern'), 'in the Nook'); t.ok(near(ui.obj, P('nook:stair'), 0.01), 'at the stair');
    await D.realm('under_roots'); await settle(t); t.eq(goal().join('|'), O('lantern'), 'down there'); t.eq(ui.obj.x, undefined, 'nowhere in particular: he has to find it');
    const E = game.world.dungeon.ents;
    for (const [id, e] of [['rollo', 'r8:M1'], ['wenna', 'r9:I1']]) { D.quest.set('mq-ch7', step(id)); t.eq(goal().join('|'), O(id), id); t.ok(near(ui.obj, E[e], 0.01), id + ': the compass to it', ui.obj); t.ok(/^\d+\u00a0m$/.test(pill()) && ui.objText.textContent.endsWith(pill()), id + ': here, and so many metres off', pill()); }
    D.quest.set('mq-ch7', step('nell')); goal(); t.ok(near(ui.obj, E['r1:X1'], 0.6), 'Nell, from the entrance: the stair up', ui.obj); t.eq(pill(), '', 'the way there, no distance');
    await D.realm('nook'); await settle(t); goal(); t.ok(ui.obj.short === 'Nell' && near(ui.obj, P('nook:exit'), 0.01), 'from the Nook: the way out', ui.obj); t.eq(pill(), '', 'and its few metres are not hers');
    await H.goRealm(t, 'home'); D.freezeTime(false);
  }],
  ['Sir Rollo, once the jetty stands: woken in his hall he says what Digby asked of him, once, and then the rematch begins (S-067)', async (t) => {
    const { game, D } = t, LINE = 'home.npc.rollo.after.2', b = () => game.bosses[ROLLO];
    const go = async (flags) => { await chapter(t, H, { at: 'nell', seen: ['ch7-nook', 'ch7-lantern', 'ch7-wenna-bottom', 'ch7-keepsakes'], ...CALM, flags: { ...CALM.flags, ['nap:' + ROLLO]: true, ...flags }, realm: 'under_roots' }); D.teleport(b().pos.x, b().pos.z - 2.8, 0, 0); D.aimAt(b().pos.x, b().pos.y + 0.6, b().pos.z); t.frames(5); };
    await go({}); t.eq(game.target && game.target.label, 'Wake · Sir Rollo', 'he naps'); t.press('interact'); t.frames(2); t.ok(!!game.fight && !t.ui.dlg, 'before the jetty: the rematch at once'); game.endFight(true); game.fight = null;
    await go({ jettyOpen: true }); t.press('interact'); t.frames(2); t.ok(t.ui.dlg && t.ui.dlg.lines[0] === text(LINE) && !game.fight, 'with it: his line', t.ui.dlg && t.ui.dlg.lines); t.dlgDone(); t.frames(3);
    t.ok(!!game.fight && D.flags.get('seen:' + LINE) === true, 'then the rematch'); game.endFight(true); game.fight = null;
    await go({ jettyOpen: true, ['seen:' + LINE]: true }); t.press('interact'); t.frames(2); t.ok(!!game.fight && !t.ui.dlg, 'the next time: at once'); game.endFight(true); game.fight = null;
    await H.goRealm(t, 'home'); D.freezeTime(false);
  }],
];
