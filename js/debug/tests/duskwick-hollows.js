// S-093: the in-page tests of Duskwick's two Hollows (js/realms/hollows/hollow_duskwick_*.js) and of their doors on the land: duskHollowTests({ enter, put, settle }) → the test
// list, with the helpers of js/debug/tests/duskwick.js. What every Hollow does is js/debug/tests/hollows.js; the maps and the proof tests/hollows.test.js; budgets, fog and leaks the `realm` suite.
//   hollows_duskwick, the Ember-Sand (S-093b: a Deep Hollow): no prompt without the Lantern; in by Use, its toast, three lanterns on posts kindled on foot, the bridge, the door; the Wax
//                       Cellar's stone, lanterns and bridge, down with the stone until he has been over it; the Reading Nook: Lamp Log 10 off its stone, once, the note in the jar and
//                       its page in the Lore tab, the petal; out by the nook's own door before the Spiral door, whose lamp comes on
//   hollows_duskwick, the Coral Shelf: the stones leaned on, one plate alone is not enough, the lever puts both back, the bridge stands while both are held; the two lights that rise with it,
//                       solid in the Lantern's light only; the cage; the crystal a hop up; 60 gems once; both lamps, both gold Spirals on the map, the Completion page's row 2/2
//   left half-way       a Continue inside each: at its entrance, the lanterns and the stones kept
//   what stands loose   a low wall stops Pip on foot, at a hop and a roll, and the camera sees over it; he walks round a lantern's post; no stone goes on to the roots by the lever and the door
//   the light           the dark one at 0.10 or more at its entrance, the other lighter; the way out on the compass; room behind him as he comes out, wide and on a phone; nothing compiled inside
//   the solver          both solutions by G.debug.dungeon.solve: the game agrees after every step
import { SAVE_KEY } from '../../data.js';
import { store } from '../../core.js';
import { EV } from '../../events.js';
import { STATS } from '../../realms/stats.js';
import { REALMS } from '../../realms/index.js';
import { completionV2 } from '../../completion.js';
import { navMarkers } from '../../hud/nav.js';
import { LOW_H } from '../../realms/dungeon-compile.js';
import { t as text } from '../../text/index.js';
import { at, go, kindle, push, beat, luma, across, swat, caged, roots, unfolds, cageVein } from './hollows.js';

const ID = 'duskwick', H = [ID, 'hollow_duskwick_1', 'hollow_duskwick_2'], NORTH = Math.PI, SOUTH = 0;
const label = (game) => (game.target ? game.target.label : null);
const until = (t, fn, n = 300) => { for (let i = 0; i < n; i++) { if (fn()) return i; t.frames(1); } return fn() ? n : -1; };
const feed = (game) => game.ui.feed.lines.map((l) => l.txt.textContent);
const pz = (game) => game.modules.find((m) => m && m.name === 'dungeon').pz;

export function duskHollowTests({ enter, put, settle }) {
  /** the test with a save that has solved neither, the Lantern in it; everything put back */
  const run = (fn) => async (t) => {
    const { game, D } = t, S = game.S, had = structuredClone({ flags: S.flags, collect: S.collect, items: S.items, abilities: S.abilities, coins: S.coins, dungeons: S.dungeons, travel: S.travel, hp: S.hp, maxHp: S.maxHp });
    try {
      for (const k in S.collect) S.collect[k] = {};
      for (const id of H.slice(1)) if (S.dungeons) delete S.dungeons[id];
      const W = await enter(t);
      if (!W) return;
      D.setTime(12); D.freezeTime(true); D.freezeAI(true); D.god(true); D.setView('fp', { instant: true });
      await fn(t, W);
    } finally {
      D.release(); D.move(0, 0); if (t.ui.dlg) t.ui.closeDialogue(); if (t.ui.menu) t.ui.closeMenu(true);
      await settle(t); game.beatQ = [];
      if (game.realms.id !== ID) await D.realm(ID);
      Object.assign(game.S, had); t.resetPlayer(); D.setView('fp', { instant: true }); t.frames(2);
    }
  };
  const door = (W, n) => W.portals.find((p) => p.id === `${ID}:hollow${n}`), lamp = (t, n) => t.D.kit.state().pieces.find((q) => q.id === `${ID}:hollow${n}`);
  /** Pip `d` m before door n, looking at it → its prompt */
  const before = (t, W, n, d = 1.5) => { const o = door(W, n); put(t, o.x + Math.sin(o.facing) * d, o.z + Math.cos(o.facing) * d, o.x, o.z); t.D.lookAt(o.x, o.y + 1.1, o.z); t.frames(14); return label(t.game); };
  /** the loading card as it was last up: its title and its painting (art-audio.md 11.3: a Hollow has its land's), or the shared one in a build without it */
  const card = (t, title, how) => {
    const M = window.ASSET_MANIFEST.ui, C = t.ui.realmCardEl, bg = C.querySelector('.lbg').style.backgroundImage;
    t.eq(C.querySelector('.lt').textContent, title, how + ': the loading card\'s title');
    t.ok(M.load_duskwick ? /\/load_duskwick(_lo)?\.webp/.test(bg) : M.loading_bg ? /loading_bg/.test(bg) : bg === '', how + ': Duskwick\'s painting on it', bg);
  };
  /** in through door n by Use, the Lantern up → the Hollow's World */
  const goIn = async (t, W, n) => {
    const { game, D } = t;
    t.eq(before(t, W, n), 'Enter · Spiral door', `door ${n}: its prompt`);
    t.press('interact'); t.frames(1); await settle(t); t.frames(3);
    if (!t.eq(game.realms.id, H[n], 'in the Hollow')) throw new Error('not in the Hollow: ' + game.realms.id);
    card(t, REALMS[H[n]].name, 'in at door ' + n);
    D.freezeAI(true); D.god(true); D.lantern(true); t.frames(2);
    return game.world;
  };
  /** out by its way out (in column `col`), on foot, and by Use → on Duskwick, before door n */
  const goOut = async (t, home, n, col = 5) => {
    const { game, D } = t, p = game.player.pos;
    t.ok(go(t, col, 9), 'to the way out'); D.look(SOUTH, 0); t.frames(4);
    t.eq(label(game), 'Enter · Duskwick', 'its prompt');
    t.press('interact'); t.frames(1); await settle(t);
    const s = home.spawns['hollow_' + n];
    t.ok(game.world === home && Math.hypot(p.x - s.x, p.z - s.z) < 0.05, `out before door ${n}, the same land`, [game.realms.id, p.x, p.z]);
    card(t, 'Duskwick', 'out at door ' + n);
    t.clearEnemies(); game.spawnT = 1e9; D.freezeAI(true); t.frames(3);
  };

  return [
    ['hollows_duskwick (S-093, S-093b): the Ember-Sand Hollow end to end on foot: no way in without the Lantern; three lanterns on posts, the bridge, the door; the Wax Cellar; the Reading Nook with its Lamp Log, its note, its petal and its own way out; then the lamp over its door burns', run(async (t, W) => {
      const { game, D } = t, p = game.player.pos, S = game.S;
      delete S.items.lantern; delete S.abilities.lantern; t.frames(2);
      for (const n of [1, 2]) t.eq(before(t, W, n), null, `door ${n}: silent without the Lantern`);
      D.give('lantern');
      t.eq([lamp(t, 1).k, lamp(t, 2).k].join(), '0,0', 'both lamps are dark');
      const V = await goIn(t, W, 1), ds = () => D.dungeon.state(), cell = (c, r) => V.walkable(...at(V, c, r)), e = V.spawns.entry;
      t.ok(Math.hypot(p.x - e.x, p.z - e.z) < 0.05 && Math.abs(Math.abs(game.view.yaw) - NORTH) < 0.1, 'at its entrance, looking in', [p.x, p.z]);
      t.ok(feed(game).includes('✿ The Ember-Sand Hollow'), 'a toast has its name', feed(game));
      t.ok(game.darkRoom && t.G.audio.track() === 'hollow', 'dark, with the Hollows\' music', [game.darkRoom, t.G.audio.track()]);
      const dims = game.enemies.map((q) => [q.type || q.key || q.kind, Math.round(q.pos.x), Math.round(q.pos.z)].join()).sort();
      t.eq(dims.join(' '), [[8, 8], [3, 5]].map(([c, r]) => ['dimling', ...at(V, c, r)].join()).sort().join(' '), 'two shy lights where the step has them');
      t.eq(D.hint(undefined, 1).text, 'Three little lights.', 'Ask the Tree');
      t.ok(D.hollow.state().prize.waits && D.hollow.state().prize.kind === 'petal' && !cell(5, 3) && !cell(5, 4) && !cell(15, 4) && !cell(15, 5), 'the petal waits past two pits');
      const spots = { 'r1:l3': [2.7, 8.2], 'r1:l1': [2.7, 5.4], 'r1:l2': [7.3, 5.4] };
      let lit = 0;
      for (const [id, [c, r]] of Object.entries(spots)) {
        D.setView(lit % 2 ? 'tp' : 'fp', { instant: true });
        if (id === 'r1:l1') t.ok(go(t, 2, 7, 0.5), 'round the low wall');
        t.ok(go(t, c, r, 0.4), `to ${id}`);
        t.ok(ds().bridges['r1:bridge'] === 0 && !cell(5, 4), `with ${lit} lit: no bridge`);
        t.ok(kindle(t, id), `${id} lights`); lit++;
      }
      D.setView('fp', { instant: true });
      t.ok(until(t, () => ds().bridges['r1:bridge'] === 1, 90) > 30 && cell(5, 3) && cell(5, 4), 'the bridge grows, and carries him');
      t.ok(go(t, 5, 5) && go(t, 5, 2) && go(t, 9, 1.2) && go(t, 11.2, 1), 'over it, and through the door into the Wax Cellar');
      t.frames(20);
      t.ok(game.darkRoom && D.dungeon.info().room === 'r2' && D.dungeon.waves().live.r2 && D.dungeon.waves().live.r2.alive === 1, 'dark, with one shy light over the far bank', [D.dungeon.info().room, D.dungeon.waves()]);
      t.eq(D.hint(undefined, 1).text, 'Two lights and a weight.', 'Ask the Tree');
      t.ok(!push(t, 1, 0, 1), 'the stone keeps still while it is about'); t.eq(swat(t), 0, 'swung at in the Lantern\'s light');
      const up = () => ds().bridges['r2:bridge'];
      t.ok(go(t, 11.6, 3, 0.4) && kindle(t, 'r2:l1'), 'the lantern on the left'); t.ok(go(t, 16, 3, 0.5) && go(t, 18.4, 3, 0.4) && kindle(t, 'r2:l2'), 'the one on the right'); t.frames(70);
      t.eq(up(), 0, 'both lit, and no weight: no bridge');
      t.ok(push(t, 1, 0, 4) && ds().plates['r2:P1'] && until(t, () => up() === 1, 90) >= 0 && cell(15, 4) && cell(15, 5), 'the stone on its plate: it grows', ds().blocks);
      t.ok(!((S.dungeons[H[1]] || {}).open || {})['r2:bridge'], 'and is not up for good yet', S.dungeons[H[1]]);
      // the lever, before he has been over: stone and bridge go
      const lever = () => { const L = V.dungeon.ents['r2:r1']; D.look(Math.atan2(L.x - p.x, L.z - p.z), -0.3); t.frames(4); t.eq(label(game), 'Use · Lever', 'the lever\'s prompt'); t.press('interact'); t.frames(80); };
      t.ok(go(t, 18.2, 1, 0.4), 'to the lever'); lever();
      t.ok(ds().blocks['r2:b1'].join() === '13,2' && until(t, () => up() === 0, 90) >= 0 && !cell(15, 4), 'the stone is back, and the bridge down', [ds().blocks, up()]);
      t.ok(push(t, 1, 0, 4) && until(t, () => up() === 1, 90) >= 0, 'once more');
      t.ok(go(t, 15, 3) && go(t, 15, 6.4), 'over it');
      t.ok(S.dungeons[H[1]].open['r2:bridge'] === true, 'now it stays, and the save has it');
      t.ok(go(t, 15, 3) && go(t, 18.2, 1.4, 0.4), 'back to the lever'); lever();
      t.ok(ds().blocks['r2:b1'].join() === '13,2' && up() === 1 && cell(15, 4), 'the stone goes, the bridge stays', [ds().blocks, up()]);
      t.ok(go(t, 15, 1.4, 0.4) && go(t, 15, 3) && go(t, 15, 6.4) && go(t, 18.6, 9) && go(t, 21.4, 9), 'over again, and through the next door');
      // the Reading Nook
      t.frames(50); t.ok(!game.darkRoom && D.dungeon.info().room === 'r3' && game.roomDark < 0.05, 'the Reading Nook is lit', [D.dungeon.info().room, game.roomDark]);
      const read = async () => { await t.wait(130); t.press('interact'); t.frames(2); }, heard = [], A = t.G.audio, play = A.sfx; delete S.collect.log['duskwick:10']; delete S.flags['trace:hollow:duskwick'];
      A.sfx = function (n, ...q) { heard.push(n); return play.call(this, n, ...q); };
      try {
        for (const m of ['tp', 'fp']) { D.setView(m, { instant: true }); t.ok(go(t, 23, 3.9, 0.2), 'to the page on its stone'); const L = V.logs[0]; for (let i = 0; i < 2; i++) { D.aimAt(L.x, L.y + 0.28, L.z); t.frames(10); } t.eq(label(game), 'Read · Lamp Log', m + ': its prompt'); }
        t.eq(heard.filter((n) => n === 'logChime').length, 1, 'three notes as he comes near, once');
      } finally { A.sfx = play; }
      await read();
      t.ok(game.ui.menu === 'letter' && game.ui.letterEl.querySelector('.ltitle').textContent === 'Wickhaven', 'the page about the town'); t.ok(store.get(SAVE_KEY).collect.log['duskwick:10'] === true, 'found and saved with the card up');
      t.frames(20); await read(); t.frames(4);   // (a card just up takes no press)
      t.ok(!game.ui.menu && feed(game).some((l) => /^✿ Lamp Log 10 \(1\/3\)$/.test(l)), 'folded up, it counts once', feed(game)); t.frames(10); t.eq(label(game), null, 'and is not offered again');
      for (const m of ['tp', 'fp']) { D.setView(m, { instant: true }); t.ok(go(t, 27, 3.9, 0.2), 'to the jam jar'); const o = V.storyMarks[0].lamp; for (let i = 0; i < 2; i++) { D.aimAt(o.x, o.y + 0.14, o.z); t.frames(10); } t.eq(label(game), 'Read · Note', m + ': its prompt'); }
      await read();
      t.eq(game.ui.dlg && game.ui.dlg.lines.join(), text('lore.hollow.duskwick'), 'the note'); t.ok(S.flags['trace:hollow:duskwick'] === true && store.get(SAVE_KEY).flags['trace:hollow:duskwick'] === true, 'read and saved with its box up');
      t.dlgDone(); t.frames(4); t.ok(feed(game).includes('✿ New in the Field Notes: A note in a Hollow'), 'the feed', feed(game));
      D.press('journal', 0); t.frames(2); const J = game.ui.journal; J.setTab('lore'); t.frames(1);
      const row = J.rows.findIndex((q) => q.sec === 'notes' && q.note.land); J.select(row); t.frames(1);
      t.eq([J.rows[row].title, game.ui.journalEl.querySelector('.jletter').textContent, game.ui.journalEl.querySelector(`[data-i="${row}"] .jchip`).textContent].join(' | '), `A note in a Hollow | ${text('lore.hollow.duskwick')} | Duskwick`, 'its page in the Lore tab');
      game.ui.closeMenu(true); await t.wait(130); t.frames(2);
      // the petal, and out by the nook's own door
      t.ok(go(t, 25, 2.2, 0.3), 'to the pedestal');
      D.look(NORTH, 0); D.move(0, 1); until(t, () => !!game.ui.dlg, 90); D.move(0, 0);
      t.eq((beat(t) || [])[0], 'You found a heart petal! Six petals make a whole heart.', 'the petal');
      const saved = store.get(SAVE_KEY);
      t.ok(saved.collect.hollow[H[1]] === true && saved.collect.petal[H[1] + ':p1'] === true && !(saved.dungeons || {})[H[1]], 'both marks saved, the puzzle dropped', saved.collect);
      await goOut(t, W, 1, 25);
      t.frames(60, { draw: true });
      t.eq([lamp(t, 1).k, lamp(t, 2).k].join(), '1,0', 'the lamp over its door burns, the other\'s does not');
      const V2 = await goIn(t, W, 1); t.frames(60);
      t.ok(game.enemies.length === 0 && Object.values(ds().lanterns).every(Boolean) && ds().bridges['r1:bridge'] === 1 && up() === 1 && !D.hollow.state().prize.waits && V2.walkable(...at(V2, 5, 4)) && V2.walkable(...at(V2, 15, 4)), 'solved it rests: lit, both bridges up, nobody about, nothing to take', ds());
      t.eq(Object.keys(S.collect.petal).join(), H[1] + ':p1', 'one petal, once');
    })],

    ['hollows_duskwick (S-093, S-093b): the Coral Shelf Hollow end to end on foot: two stones leaned on, a bridge only while both plates are held, the lever; two shy lights that only the Lantern makes solid, the crystal on its root, the cage, 60 gems once; both doors lit, two gold Spirals on the map, 2/2 on the Completion page', run(async (t, W) => {
      const { game, D } = t, S = game.S, ev = [];
      D.give('lantern');
      const V = await goIn(t, W, 2), ds = () => D.dungeon.state(), k = () => ds().bridges['r1:bridge'], cell = (c, r) => V.walkable(...at(V, c, r)), blocks = () => Object.values(ds().blocks).map((b) => b.join()).join(' ');
      t.ok(!game.darkRoom && game.enemies.length === 0 && D.hollow.state().prize.kind === 'gembag', 'not dark, nobody here, a bag on the pedestal', D.hollow.state().prize);
      t.eq(D.hint(undefined, 1).text, 'Two blocks, two square plates.', 'Ask the Tree');
      t.eq(blocks(), '2,6 8,6', 'the stones where the bible has them');
      t.ok(push(t, 1, 0, 1, 0) && push(t, 0, 1, 2, 0), 'the first one: a step east, two south', blocks());
      t.frames(90); t.ok(ds().plates['r1:P1'] && k() === 0 && !cell(5, 4), 'one plate alone: no bridge', ds().plates);
      t.ok(push(t, -1, 0, 1, 1) && push(t, 0, 1, 2, 1), 'the second one: a step west, two south', blocks());
      t.ok(ds().plates['r1:P1'] && ds().plates['r1:P2'] && until(t, () => k() === 1, 90) >= 0 && cell(5, 3) && cell(5, 4), 'both held: the bridge grows');
      t.ok(!((S.dungeons[H[2]] || {}).open || {})['r1:bridge'], 'and is not in the save', S.dungeons[H[2]]);
      // S-093b: two shy lights rise with it, over there; till they are gone the stones keep still, but for the lever
      const dims = () => game.enemies.filter((e) => e.alive && !e.removed), two = dims().map((e) => [Math.round(e.pos.x), Math.round(e.pos.z)].join()).sort().join(' ');
      t.eq(two, [[3, 1], [7, 2]].map(([c, r]) => at(V, c, r).join()).sort().join(' '), 'two shy lights, on the far side'); t.ok(!push(t, 0, 1, 1, 0), 'the stones keep still now');
      // the lever: both stones home, the bridge down
      t.ok(go(t, 5, 6.6, 0.5) && go(t, 2, 7, 0.4) && go(t, 1.1, 8.1, 0.3), 'over the roots to the lever');
      const L = V.dungeon.ents['r1:r1'], p = game.player.pos; D.look(Math.atan2(L.x - p.x, L.z - p.z), -0.3); t.frames(4);
      t.eq(label(game), 'Use · Lever', 'its prompt'); t.press('interact');
      t.ok(until(t, () => blocks() === '2,6 8,6' && k() === 0, 200) >= 0 && !cell(5, 3), 'both stones back, the bridge gone', [blocks(), k()]);
      t.frames(60);
      t.ok(dims().length === 2 && !push(t, 1, 0, 1, 0), 'they are still out, and the stones still');
      // with the Lantern down a swing goes through them, though it is light in here
      const e0 = dims()[0], hp = e0.hp, swing = () => { D.teleport(e0.pos.x, e0.pos.z + 1.1, NORTH, 0); t.frames(2); t.press('attack'); t.frames(40); };
      D.lantern(false); D.freezeAI(false); t.frames(90); D.freezeAI(true); swing(); t.ok(e0.hp === hp && !game.darkRoom, 'the Lantern down: nothing to hit', [e0.hp, hp]);
      D.lantern(true); t.frames(60); swing(); t.ok(e0.hp < hp || !e0.alive, 'up: a hit', [e0.hp, hp]);
      t.eq(swat(t), 0, 'both are gone'); t.frames(5); for (const q of game.pickups) if (q.kind !== 'gembag') q.remove();   // (what they dropped: the bag's sixty are counted below)
      t.eq(ds().cages['r1:*1'], 0, 'the cage wants more');
      t.ok(push(t, 1, 0, 1, 0) && push(t, 0, 1, 2, 0) && push(t, -1, 0, 1, 1) && push(t, 0, 1, 2, 1), 'the stones once more', blocks());
      until(t, () => k() === 1, 90); t.frames(20); t.eq(dims().length, 0, 'and nobody rises again on this visit');
      t.ok(go(t, 5, 7) && go(t, 5, 5) && go(t, 5, 2), 'over the bridge');
      const c = caged(t); t.ok(!c.got && c.prompt === 'Look · Root cage' && c.said === text('dg.hollow.cage.duskwick_2'), 'the bag is in its cage', c);
      t.eq(D.hint(undefined, 1).text, 'Two shy lights, and a crystal in the corner.', 'Ask the Tree');
      // the crystal: its root is a hop up, no walk
      t.ok(go(t, 6.6, 2, 0.3), 'to the root'); D.look(Math.PI / 2, 0); D.move(0, 1); t.frames(50); t.ok(p.y < 0.1, 'walked at: he stays down', p.y);
      await t.wait(130); t.hold('jump'); t.frames(14); t.release('jump'); t.frames(40); D.move(0, 0); t.frames(10); t.ok(p.y > 0.5, 'a hop: he is up', p.y);
      t.ok(go(t, 8.2, 1.4, 0.35), 'to the crystal'); const s1 = V.dungeon.ents['r1:s1']; D.look(Math.atan2(s1.x - p.x, s1.z - p.z), 0); t.frames(3);
      const line = () => cageVein(t, 'r1:s1', 'r1:*1'), shut = roots(t); t.ok((line() || {}).seen === false, 'nothing runs to the cage yet', line());
      t.press('attack'); until(t, () => ds().switches['r1:s1'] === true, 30); unfolds(t, 'r1:*1', shut);
      const v = line(); t.ok(v && v.seen && v.whole && v.gap < 0.6, 'a gold vein from the crystal to its foot', v);
      t.ok(ds().switches['r1:s1'] === true && until(t, () => ds().cages['r1:*1'] === 1, 90) >= 0, 'struck: the cage opens', [ds().switches, ds().cages]);
      t.ok(go(t, 6.5, 2.2, 0.4) && go(t, 5, 2.3), 'down again, to the pedestal');
      const coins = S.coins, off = game.events.on(EV.COLLECT, (q) => ev.push(q));
      D.look(NORTH, 0); D.move(0, 1); t.frames(60); D.move(0, 0); off();
      const saved = store.get(SAVE_KEY);
      t.ok(S.coins === coins + 60 && saved.coins === coins + 60 && saved.collect.hollow[H[2]] === true && !(saved.dungeons || {})[H[2]], 'sixty gems, solved, saved', [coins, S.coins, saved.collect.hollow]);
      t.ok(ev.filter((q) => q.kind === 'gem' && q.value === 60).length === 1 && feed(game).some((l) => /^\+\d+ gems/.test(l)), 'told once', [ev, feed(game)]);
      t.frames(30); t.ok(S.coins === coins + 60 && k() === 1 && go(t, 5, 5), 'no more of them; the bridge stays for the way back');
      S.collect.hollow[H[1]] = true; S.collect.petal[H[1] + ':p1'] = true;
      t.ok(go(t, 5, 7), 'on to the door');
      await goOut(t, W, 2);
      t.frames(60, { draw: true }); t.eq([lamp(t, 1).k, lamp(t, 2).k].join(), '1,1', 'both lamps burn');
      // the map card's gold Spirals: which, and drawn at their doors
      const M = () => game.ui.mapCard, dpr = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
      Object.defineProperty(window, 'devicePixelRatio', { value: Math.max(1, window.devicePixelRatio), configurable: true });
      const gold = () => {
        D.press('map', 0); t.frames(3);
        const m = M(), px = m.cv.width / m.cw, out = [1, 2].map((n) => {
          const q = door(W, n), r = 12 * px, d = m.x.getImageData(Math.round((m.cw / 2 + q.x * m.sc) * px - r), Math.round((m.cw / 2 + q.z * m.sc) * px - r), Math.round(2 * r), Math.round(2 * r)).data;
          let c = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && Math.abs(d[i + 1] - 207) < 20 && Math.abs(d[i + 2] - 74) < 40) c++;
          return +(c / (d.length / 4)).toFixed(3);
        }), ids = m.spirals.join();
        game.ui.closeMenu(true); t.frames(2);
        return [ids, out];
      };
      try {
        const both = gold(); delete S.collect.hollow[H[2]]; const one = gold(); S.collect.hollow[H[2]] = true;
        t.eq(both[0] + ' | ' + one[0], `${ID}:hollow1,${ID}:hollow2 | ${ID}:hollow1`, 'the map card\'s gold Spirals');
        t.ok(both[1].every((v) => v > 0.03) && one[1][0] > 0.03 && one[1][1] < both[1][1] / 2, 'drawn at their doors', [both, one]);
      } finally { Object.defineProperty(window, 'devicePixelRatio', dpr); }
      // the Completion page, with the land out as S-091 will have it
      const was = H.map((id) => REALMS[id].hidden), row = () => { const g = completionV2(S, STATS, REALMS).groups.find((q) => q.id === ID); return g && g.rows.find((q) => q.k === 'hollows'); };
      try {
        for (const id of H) REALMS[id].hidden = false;
        S.flags.ch7 = true;   // (Duskwick's `open`)
        const r = row(); t.ok(r && r.found === 2 && r.total === 2 && r.full, 'Hollows 2/2', r);
        // … as the page draws it
        D.press('journal', 0); t.frames(2); const J = game.ui.journal, el = game.ui.journalEl; J.setTab('completion'); t.frames(1);
        const head = () => el.querySelector(`.jrow[data-g="${ID}"]`); t.ok(!!head(), 'Duskwick is on the Completion page');
        if (head().getAttribute('aria-expanded') !== 'true') { head().click(); t.frames(1); }
        let e = head(); while (e && !(e = e.nextElementSibling, !e || e.dataset.g || e.dataset.k === 'hollows'));
        t.eq(e && e.dataset.k ? [e.querySelector('.jtt').textContent, e.querySelector('.jcn').textContent, e.classList.contains('full')].join(' ') : null, 'Hollows ✓2/2 true', 'its row there');
        game.ui.closeMenu(true); await t.wait(130); t.frames(2);
        delete S.collect.hollow[H[2]]; t.eq(row().found, 1, 'one less, 1'); S.collect.hollow[H[2]] = true;
      } finally { H.forEach((id, i) => { REALMS[id].hidden = was[i]; }); }
    })],

    ['its Hollows (S-093): left half-way: a Continue is at the entrance, two lanterns still lit in the one, one stone on its plate in the other, and no bridge in either', run(async (t, W) => {
      const { game, D } = t, p = game.player.pos;
      D.give('lantern');
      for (const n of [1, 2]) {
        await goIn(t, game.world.realm === ID ? game.world : W, n);
        if (n === 1) for (const l of ['r1:l1', 'r1:l3']) D.dungeon.kindle(l); else for (const d of 'ESS') { D.dungeon.push('r1:b1', d); t.frames(30); }
        go(t, 6, 7, 0.4); t.frames(5); game.save(true);
        game.continueGame(); await settle(t); if (game.ui.dlg) t.dlgDone(); t.frames(3);
        const e = game.world.spawns.entry, s = D.dungeon.state();
        t.ok(game.realms.id === H[n] && Math.hypot(p.x - e.x, p.z - e.z) < 0.1, `${H[n]}: at its entrance`, [game.realms.id, p.x, p.z]);
        if (n === 1) t.eq(Object.keys(s.lanterns).filter((l) => s.lanterns[l]).join(), 'r1:l1,r1:l3', 'the two still burn'); else t.eq(Object.values(s.blocks).map((b) => b.join()).join(' ') + ' ' + s.plates['r1:P1'], '3,8 8,6 true', 'the stone is on its plate');
        t.eq(s.bridges['r1:bridge'], 0, 'no bridge');
        // (a Continue starts in the Hollow: its land is not in memory, and is made as he goes out)
        D.lantern(false); D.look(SOUTH, 0); go(t, 5, 9); D.look(SOUTH, 0); t.frames(4); t.press('interact'); t.frames(1); await settle(t);
        const s2 = game.world.spawns['hollow_' + n];
        t.ok(game.realms.id === ID && Math.hypot(p.x - s2.x, p.z - s2.z) < 0.05, 'and out by its door', [game.realms.id, p.x, p.z]);
        t.clearEnemies(); game.spawnT = 1e9; D.freezeAI(true); D.god(true); D.freezeTime(true);
      }
    })],

    ['its Hollows (S-093): what stands loose: a low wall stops him on foot, at a hop and a roll and hides nothing from the camera behind him; he walks round a lantern\'s post; no stone goes on to the roots by the lever and the door', run(async (t, W) => {
      const { game, D } = t, p = game.player.pos;
      D.give('lantern');
      const V = await goIn(t, W, 1);
      // the low wall (3-4,7), from both sides
      for (const [r0, yaw, far] of [[8.6, NORTH, 6], [5.6, SOUTH, 8]]) for (const how of ['walk', 'hop', 'roll']) {
        const [x, z] = at(V, 3.5, r0), edge = at(V, 0, 7)[1] + (yaw === NORTH ? 1 : -1);
        D.release(); D.teleport(x, z, yaw, 0); t.frames(4); D.move(0, 1);
        let min = 9, top = -9;
        for (let i = 0; i < 100; i++) { if (how === 'hop' && i % 45 === 12) t.press('jump'); if (how === 'roll' && i === 8) t.press('dash'); t.frames(1); min = Math.min(min, (p.z - edge) * (yaw === NORTH ? 1 : -1)); top = Math.max(top, p.y); }
        D.move(0, 0); t.frames(20);
        t.ok(min > 0.2 && Math.abs(p.y) < 0.05, `${how} at it toward row ${far}: he stays on his side`, [min, top, p.y]);
      }
      // with his back to it, in third person: the camera stands back over its top, as in the open (3.2 m high, it would push it on to his back)
      D.setView('tp', { instant: true });
      const room = (c, r) => { D.teleport(...at(V, c, r), NORTH, -0.15); t.frames(60); const q = game.camera.position; return { d: +Math.hypot(q.x - p.x, q.z - p.z).toFixed(2), y: +q.y.toFixed(2), wall: V.colliders.some((k) => k.kind === 'dwall' && k.y1 < LOW_H + 0.01 && Math.abs(q.x - k.x) < k.hx && Math.abs(q.z - k.z) < k.hz) }; };
      const wall = room(3.5, 6.1), open = room(5, 6.1);
      t.ok(wall.wall && wall.y > LOW_H && wall.d > open.d * 0.9 && wall.d > 2, 'the camera behind him rides over it', { wall, open });
      D.setView('fp', { instant: true });
      // the post: walked at from four sides he comes no nearer than its bark, slides on past it, and is never stuck
      const e = V.dungeon.ents['r1:l1'];
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, -1], [0.7, -0.7]]) {
        const off = 0.06, s = Math.hypot(dx, dz), ux = dx / s, uz = dz / s;
        D.teleport(e.x - ux * 1.2 + uz * off, e.z - uz * 1.2 - ux * off, Math.atan2(ux, uz), 0); t.frames(3); D.move(0, 1);
        let near = 9, past = -9;
        for (let i = 0; i < 60; i++) { t.frames(1); near = Math.min(near, Math.hypot(p.x - e.x, p.z - e.z)); past = Math.max(past, (p.x - e.x) * ux + (p.z - e.z) * uz); if (past > 0.7) break; }
        D.move(0, 0); t.frames(3);
        t.ok(near > 0.3 && past > 0.5, `from (${dx}, ${dz}) round the post`, [near, past]);
      }
      // the roots
      await D.realm(ID); const V2 = await goIn(t, game.world, 2), tile = (b) => D.dungeon.state().blocks[b].join(), slides = (b, dirs) => { for (const d of dirs) { D.dungeon.push(b, d); t.frames(30); } return tile(b); };
      t.eq([slides('r1:b1', 'SSS'), slides('r1:b1', 'W')].join(' '), '2,8 2,8', 'south to (2,8), and no farther: neither on to (2,9) nor on to (1,8), beside the lever');
      t.eq([slides('r1:b2', 'SSS'), slides('r1:b2', 'WWW')].join(' '), '8,9 6,9', 'nor on to the tile inside the door');
      t.eq(slides('r1:b2', 'NW'), '6,8', 'nor the next one in');
      // leaned on, not only told: it does not stir
      const [x, z] = at(V2, 3, 8); D.teleport(x, z, -Math.PI / 2, 0); t.frames(2); D.move(0, 1); t.frames(70); D.move(0, 0); t.frames(10);
      t.eq(tile('r1:b1'), '2,8', 'nor for Pip\'s own weight');
    })],

    ['its Hollows (S-093): the light in them: the dark one at 0.10 luminance or more with the Lantern down, the other lighter than that; the way out on the compass; no shader compiled inside; room behind Pip as he comes out, on a wide screen and on a phone', run(async (t, W) => {
      const { game, D } = t, notes = {};
      D.give('lantern');
      for (const n of [1, 2]) {
        const V = await goIn(t, W, n), e = V.spawns.entry, had = new Set(game.renderer.info.programs.map((q) => q.cacheKey)), v = {};
        for (const mode of ['fp', 'tp']) for (const up of [false, true]) { D.setView(mode, { instant: true }); D.teleport(e.x, e.z, NORTH, 0); D.lantern(up); t.frames(40); D.atmo.snapFog(); v[mode + (up ? '+' : '')] = +luma(t).toFixed(3); }
        notes[H[n]] = v;
        t.ok(Math.min(...Object.values(v)) >= 0.1 && Math.max(...Object.values(v)) < 0.6, `${H[n]}: neither black nor washed out`, v);
        const X = V.dungeon.ents['r1:X1'], out = navMarkers(V, game.S).find((m) => m.id === 'way-out');
        t.ok(out && out.x === X.x && out.z === X.z, `${H[n]}: the compass shows the way out`, out);
        // all there is to see: the lanterns lit or a stone on its way, the bridge, the prize near by
        if (n === 1) for (const l of ['r1:l1', 'r1:l2', 'r1:l3']) D.dungeon.kindle(l); else for (const [b, d] of [['r1:b1', 'E'], ['r1:b1', 'S'], ['r1:b1', 'S'], ['r1:b2', 'W'], ['r1:b2', 'S'], ['r1:b2', 'S']]) { D.dungeon.push(b, d); t.frames(24, { draw: true }); }
        t.frames(90, { draw: true }); D.teleport(...at(V, 5, 2.6), NORTH, 0); t.frames(10, { draw: true });
        if (n === 1) {   // (S-093b: the two rooms behind, and what they first show)
          D.teleport(...at(V, 11, 1), 0.6, 0); t.frames(60, { draw: true }); D.atmo.snapFog(); v.r2 = +luma(t).toFixed(3); t.ok(v.r2 >= 0.1, 'the Wax Cellar from its door is not black', v.r2);
          for (const l of ['r2:l1', 'r2:l2']) D.dungeon.kindle(l); D.dungeon.open('r2:bridge'); t.frames(70, { draw: true });
          for (const [c, r, a] of [[21, 9, 2.68], [23, 4.2, NORTH], [27, 4.2, NORTH]]) { D.teleport(...at(V, c, r), a, -0.1); t.frames(60, { draw: true }); }
          D.atmo.snapFog(); v.r3 = +luma(t).toFixed(3);
        } else { for (const e of game.enemies) { e.hp = 0; e.alive = false; } t.frames(4); D.dungeon.hit('r1:s1'); t.frames(70, { draw: true }); }
        t.eq(game.renderer.info.programs.filter((q) => !had.has(q.cacheKey)).map((q) => q.name).join(), '', `${H[n]}: no shader compiled in it`);
        D.setView('tp', { instant: true }); D.teleport(...at(V, 5, 8), SOUTH, 0); t.frames(3);
        await goOut(t, W, n);
        const p = game.player.pos, c = game.camera.position, where = [[1280, 720], [390, 844]].flatMap(([w, h]) => ['right', 'left'].map((s) => across(t, s, w, h)));
        t.ok(Math.hypot(c.x - p.x, c.z - p.z) > 1.2 && where.every((q) => Math.abs(q) <= 0.75), `out of door ${n}: the camera has room behind him, and he is in the picture`, [Math.hypot(c.x - p.x, c.z - p.z), where]);
        D.setView('fp', { instant: true });
      }
      t.ok(notes[H[2]].fp > notes[H[1]].fp, 'the Coral Shelf\'s is the lighter one', notes);
      t.note('luminance at the entrance (+: the Lantern up)', notes);
    })],

    ['its Hollows (S-093): both solutions by G.debug.dungeon.solve: the game and the solver agree after every step, and after the lever too', run(async (t) => {
      const { game, D } = t;
      D.give('lantern');
      for (const id of H.slice(1)) { const r = await D.dungeon.solve(id); t.ok(r.ok && game.S.collect.hollow[id] === true, `${id}: its solution`, r.bad); if (game.ui.dlg) t.dlgDone(); }
      delete game.S.collect.hollow[H[2]];
      const up = game.world.dungeon.solution.slice(0, 6), seen = [];
      const r = await D.dungeon.solve(H[2], { steps: [...up, ['clear', 'r1'], ['push', 'r1:b1', 'N'], ['push', 'r1:b1', 'S'], ['hit', 'r1:s1'], ['pull', 'r1:r1'], ['visit'], ['goto', 'r1:X1']], step: () => seen.push(+(D.dungeon.state().bridges['r1:bridge'] === 1)) });
      t.ok(r.ok, 'up and down again', r.bad); t.eq(seen.join(''), '0000011011000', 'the bridge, step by step');
      const S = game.S; delete S.collect.hollow[H[1]]; delete S.collect.petal[H[1] + ':p1'];
      const cellar = game.realms.id && (await import('../../realms/hollows/hollow_duskwick_1.js')).default.solution.slice(0, 11), seen1 = [];
      const q = await D.dungeon.solve(H[1], { steps: [...cellar, ['pull', 'r2:r1'], ...cellar.slice(5, 9), ['goto', 'r2:D1'], ['pull', 'r2:r1'], ['visit'], ['goto', 'r3:X1']], step: () => seen1.push(+(D.dungeon.state().bridges['r2:bridge'] === 1)) });
      t.ok(q.ok, 'the Wax Cellar: down with the stone, for good once he has been over', q.bad); t.eq(seen1.join(''), '00000000001000011111', 'its bridge, step by step');
    })],
  ];
}
