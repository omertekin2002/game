// The `duskwick` suite's tests of chapter 8 (S-091; js/debug/tests/duskwick.js spreads them in): Granny Wick's scene in place of a Talk, in both cameras; skipped or cut off at any
// moment; watched again from elsewhere at an hour she is not at her door; her report and the end of the chapter; where she waits; the horizon from here; the page of the
// Lamplighters' Book in the Items and Lore tabs, and the chart. The glimpse on the stair is duskwick-thief.js's; the whole chapter by inputs, tests/chapter.mjs ch8.
import * as THREE from 'three';
import { store } from '../../core.js';
import { Assets } from '../../assets.js';
import { SAVE_KEY } from '../../data.js';
import { SKY_TABLES } from '../../sky-home.js';
import { t as text } from '../../text/index.js';

const ID = 'ch8-granny', SEEN = 'scene:' + ID, len = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), KEYS = ['flags', 'quests', 'items', 'collect', 'travel', 'ending', 'introDone', 'seeds', 'bestiary'];
const on = (game) => !!game.cutscene && game.cutscene.id === ID;
/** the part of a save the scene decides */
const core = (s) => JSON.stringify([s.flags, s.items, s.quests, s.collect, s.coins]);
const errsOf = (game) => JSON.stringify(Object.fromEntries(game.modErrs));

export function chapterTests({ enter, put }) {
  /** Pip in Duskwick at `hour`, chapter 8 at `step`; the save as it was afterwards */
  const visit = async (t, step, fn, { hour = 12, flags = {}, items = {} } = {}) => {
    const W = await enter(t), { game, D } = t;
    if (!W) return;
    const had = structuredClone(Object.fromEntries(KEYS.map((k) => [k, game.S[k]]))), mode = game.view.mode, e0 = errsOf(game);
    const start = () => {
      Object.assign(game.S, structuredClone(had), { ending: true, introDone: true, seeds: { woods: 2, peaks: 2, shores: 2 },
        flags: { wennaAwake: true, lanternGot: true, 'scene:i6-wenna-wakes': true, nellHome: true, jettyOpen: true, ch7: true, 'seen:banner.mq-ch7': true, 'seen:banner.mq-ch8': true,
          ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => ['cc.lamp' + n, true])), 'cc.lamps': 8, 'cc.lampRound': true, ...flags },   // (the Lamp Round behind him: duskwick-lamps.js, S-091b)
        quests: { 'act-sledding': 0, 'mq-ch7': 'done', 'mq-ch8': step }, items: { lantern: 1, ...items }, collect: { ...structuredClone(had.collect), log: {} }, travel: { 'chart:duskwick': true } });
      if (items['log:1']) game.S.collect.log['duskwick:1'] = true;
      D.setTime(hour); D.freezeTime(true); D.freezeAI(true); t.clearEnemies(); game.syncFolk(true); game.ui.markersDirty = true;
    };
    start();
    try { await fn(W, (id) => game.npcs.find((n) => n.id === id), start); t.eq(errsOf(game), e0, 'no module error'); } finally {
      game.dropScenes(); game.cutscene = null; D.release(); if (t.ui.menu) t.ui.closeMenu(true); if (t.ui.dlg) t.dlgDone();
      Object.assign(game.S, had); D.freezeTime(false); D.freezeAI(false); D.setView(mode, { instant: true }); game.syncFolk(true); t.resetPlayer(); t.frames(2);
    }
  };
  /** Use on Granny Wick from 1.6 m before her → did her scene begin? */
  const talk = async (t, n) => { put(t, n.pos.x + Math.sin(n.facing) * 1.6, n.pos.z + Math.cos(n.facing) * 1.6, n.pos.x, n.pos.z); t.D.aimAt(n.pos.x, n.pos.y + n.height * 0.7, n.pos.z); t.frames(4); await t.wait(130); t.press('interact'); t.frames(1); return on(t.game); };
  /** what is on until free play: the boxes read in passing → their lines; each(line) as a box has been up for a moment */
  const readOut = (t, each = () => {}) => {
    const { game, ui, D } = t, said = [];
    for (let i = 0, up = 0; i < 4000 && (game.cutscene || ui.dlg || game.player.state === 'item' || i < 5); i++) {
      const d = ui.dlg, l = d && d.lines[d.i];
      if (d && said.at(-1) !== l) { said.push(l); up = 0; }
      if (d && ++up === 40) { t.frames(1, { draw: true }); each(l); }
      if (d && up > 40 && up % 6 === 0) D.press('interact', 0);
      t.frames(1);
    }
    t.frames(4);
    return said;
  };
  const LINES = [1, 2, 3, 4, 5].map((k) => text('cc.scene.granny.0' + k));
  const inPicture = (game, p) => { const q = p.clone().project(game.camera); return Math.abs(q.x) < 0.9 && q.y > -0.95 && q.y < 0.95 && q.z < 1; };

  return [
    ['chapter 8 (S-091): Use on Granny Wick begins her scene in both cameras: her five lines with both of them in the picture, the chart and the first page held up one after the other, then the Tower to go to', async (t) => visit(t, 1, async (W, npc, start) => {
      const { game, ui, D } = t, S = game.S, wick = npc('wick'), home = W.npcSpots.wick;
      for (const mode of ['fp', 'tp']) {
        start(); D.setView(mode, { instant: true }); t.ok(await talk(t, wick), mode + ': it begins'); t.eq(ui.dlg, null, mode + ': no word of an ordinary Talk first');
        const seen = [], held = [];
        const said = readOut(t, (l) => {
          if (LINES.includes(l)) seen.push([inPicture(game, wick.root.position.clone().setY(wick.pos.y + wick.height * 0.8)), inPicture(game, game.player.root.position.clone().setY(game.player.pos.y + 0.9)), +len(game.player.pos, wick.pos).toFixed(1), ui.dlgEl.querySelector('.name').textContent]);
          else held.push([game.player.state, !!game.heldItem]);
        });
        t.eq(said.join('|'), [...LINES, D.text('item.get.chart.1'), D.text('item.get.log_1.1')].join('|'), mode + ': her lines, then the two item-gets');
        t.ok(seen.length === 5 && seen.every((q) => q[0] && q[1] && q[2] === 2.2 && q[3] === 'Granny Wick'), mode + ': she and Pip in the picture, 2.2 m apart', seen);
        t.eq(JSON.stringify(held), '[["item",true],["item",true]]', mode + ': he holds each up');
        t.eq([S.items.chart, S.items['log:1'], S.collect.log['duskwick:1'], S.quests['mq-ch8'], S.flags['met:wick'], S.flags[SEEN]].join(), '1,1,true,2,true,true', mode + ': what he has, and the next step');
        t.eq([game.player.state, game.view.mode, game.heldItem ?? null].join(), ['normal', mode, null].join(), mode + ': control is his again');
        t.ok(len(wick.pos, home) < 0.02 && Math.abs(wick.facing - home.rot) < 0.02, mode + ': she stands as she did', [wick.pos.toArray(), wick.facing]);
        t.frames(60); t.eq(ui.objText.textContent.split('\u00a0·')[0], text('qt.mq-ch8.door.obj'), mode + ': the line');
        t.eq(core(store.get(SAVE_KEY)), core(S), mode + ': saved'); t.ok(!(await talk(t, wick)) && ui.dlg.lines[0] === text('cc.npc.wick.idle'), mode + ': the next Talk is a Talk'); t.dlgDone(); t.frames(4);
      }
    })],
    ['chapter 8: skipped at any moment Granny Wick\'s scene leaves the save of the watched one, with both item-gets still to be read; cut off by quitting it never happened, and begins again (S-091)', async (t) => visit(t, 1, async (W, npc, start) => {
      const { game, ui, D } = t, two = [D.text('item.get.chart.1'), D.text('item.get.log_1.1')];
      t.ok(await talk(t, npc('wick')), 'watched'); readOut(t); const want = core(game.S);
      for (const at of [1, 12, 40, 120, 400]) {
        start(); t.ok(await talk(t, npc('wick')), at + ': it begins'); t.frames(at); t.ok(on(game), at + ': still on');
        D.hold('interact'); t.frames(52); D.release('interact'); t.frames(2); t.ok(!on(game), at + ': skipped');
        t.eq(readOut(t).join('|'), two.join('|'), at + ': the two things he was given are shown, once each'); t.eq(core(game.S), want, at + ': the save of the watched one'); t.eq(core(store.get(SAVE_KEY)), want, at + ': stored');
        t.eq(getComputedStyle(ui.fadeEl).opacity, '0', at + ': the picture is clear'); t.ok(len(game.player.pos, npc('wick').pos) > 1 && W.walkable(game.player.pos.x, game.player.pos.z), at + ': on the deck');
      }
      start(); game.save(true); const before = core(game.S);
      t.ok(await talk(t, npc('wick')), 'again'); let i = 0; for (; i < 3000 && !game.S.items.chart; i++) { if (ui.dlg && i % 6 === 0) D.press('interact', 0); t.frames(1); }
      t.ok(on(game) && game.S.items.chart === 1, 'in the middle: the chart is in his hands', i); game.save(true); window.dispatchEvent(new Event('beforeunload'));
      const cut = structuredClone(store.get(SAVE_KEY)); t.eq(core(cut), before, 'and nothing of it is saved');
      ui.closeDialogue(); D.loadSave(cut);   // (the page he closed takes its open box with it)
      for (let k = 0; k < 20000 && (game.realms.busy || game.trans); k++) { if (!game.trans || game.trans.phase !== 'hold') t.frames(1); else await t.wait(0); }
      t.clearEnemies(); game.spawnT = 1e9; t.frames(120); t.eq([game.realms.id, game.S.quests['mq-ch8'], game.S.items.chart, !!game.cutscene].join(), 'duskwick,1,,false', 'Continue: she has it still to say');
      D.setTime(12); D.freezeTime(true); game.syncFolk(true); t.ok(await talk(t, npc('wick')), 'it begins again', { target: game.target && game.target.label, pos: game.player.pos.toArray(), wick: npc('wick').pos.toArray(), state: [game.state, game.player.state, game.playing, ui.menu, ui.dlg && ui.dlg.lines], hour: game.S.tod * 24, view: game.view.mode }); t.eq(readOut(t).length, 7, 'from its beginning'); t.eq(core(game.S), want, 'and comes to the same end');
    })],
    ['chapter 8: Watch again shows Granny Wick at her door even while she is at the Tower\'s foot; nothing is given twice, and everybody is back where he was (S-091)', async (t) => visit(t, 'done', async (W, npc) => {
      const { game, ui, D } = t, S = game.S, wick = npc('wick'), dusk = W.spots.find((s) => s.id === 'duskwick:spot-wick-tower');
      t.near(len(wick.pos, dusk), 0, 0.05, 'at 19:00 she is at the Tower\'s foot'); put(t, -8, 90, -8, 60); t.frames(20); game.save(true);
      const open = () => { ui.openJournal('lore', 'play'); t.frames(2); const J = ui.journal; J.select(J.rows.findIndex((r) => r.id === ID)); t.frames(1); return J.detEl.querySelector('[data-a="replay"]'); };
      const at = [game.player.pos.x, game.player.pos.z, game.view.yaw].map((v) => +v.toFixed(3)).join(), kept = JSON.stringify({ ...S, playTime: 0 }), b = open();
      t.eq(ui.journalEl.querySelector('.jrow.sel .jtt').textContent, 'The Last Lamplighter', 'its row'); t.ok(b && !b.disabled, 'offered'); b.click(); t.frames(1); t.ok(on(game) && game.cutscene.run.replay, 'it plays');
      let near = 0, both = 0; const said = readOut(t, () => { near = Math.max(near, len(wick.pos, W.npcSpots.wick)); both += +(inPicture(game, wick.root.position.clone().setY(wick.pos.y + 0.8)) && inPicture(game, game.player.root.position.clone().setY(game.player.pos.y + 0.9))); });
      t.eq(said.join('|'), LINES.join('|'), 'her lines, and no item-get'); t.ok(near < 0.05 && both === 5, 'at her door, with Pip before her', [near, both]); if (ui.menu) ui.closeMenu(true); t.frames(3);
      t.near(len(wick.pos, dusk), 0, 0.05, 'she is at the Tower again'); t.eq([game.player.pos.x, game.player.pos.z, game.view.yaw].map((v) => +v.toFixed(3)).join(), at, 'and Pip where he stood'); t.eq(JSON.stringify({ ...S, playTime: 0 }), kept, 'the save is untouched');
    }, { hour: 19, flags: { ch8: true, [SEEN]: true, 'met:wick': true }, items: { chart: 1, 'log:1': 1 } })],
    ['chapter 8: she waits at her door whenever the quest sends Pip to her; his report ends the chapter, and the line says that the story goes on (S-091)', async (t) => visit(t, 4, async (W, npc) => {
      const { game, ui, D } = t, S = game.S, wick = npc('wick'), door = W.npcSpots.wick, dusk = W.spots.find((s) => s.id === 'duskwick:spot-wick-tower'), where = (step) => { S.quests['mq-ch8'] = step; game.syncFolk(true); return len(wick.pos, door) < 0.05 ? 'door' : len(wick.pos, dusk) < 0.05 ? 'tower' : '?'; };
      t.eq([0, 1, 2, 3, 4].map(where).join(), 'door,door,tower,tower,door', '19:00, step by step'); t.frames(40);
      t.ok(ui.obj && Math.abs(ui.obj.x - door.x) < 0.05 && Math.abs(ui.obj.z - door.z) < 0.05, 'the compass at her', ui.obj); ui.feed.clear();
      t.ok(!(await talk(t, wick)), 'a Talk'); t.eq(ui.dlg.lines.join('|'), [1, 2].map((k) => text('cc.npc.wick.report.' + k)).join('|'), 'what she makes of it'); t.dlgDone(); t.frames(60);
      t.eq([S.flags.ch8, S.quests['mq-ch8'], store.get(SAVE_KEY).flags.ch8].join(), 'true,done,true', 'the chapter is done, and saved'); t.ok(ui.feedEl.textContent.includes('✿ Duskwick'), 'the feed says so', ui.feedEl.textContent);
      t.eq(ui.objText.textContent, 'To be continued ✿', 'the line, while no other isle is there'); t.eq(ui.obj, null, 'and no point on the compass');
      t.ok(!(await talk(t, wick)) && ui.dlg.lines[0] === text('cc.npc.wick.ch8'), 'and from now on she tells him to sit down'); t.dlgDone();
    }, { hour: 19, flags: { 'met:wick': true, [SEEN]: true, towerKnocked: true, thiefSeen: true, 'scene:ch8-thief': true }, items: { chart: 1, 'log:1': 1 } })],
    ['chapter 8: at the foot of the Tower\'s stair the line and the compass count the metres up to its fourth flight, not only those along the ground (S-091)', async (t) => visit(t, 3, async (W) => {
      const { game, ui, D } = t, at = W.sites.towerF4, p = game.player.pos;
      put(t, at.x - 6, at.z, at.x, at.z); game.ui.markersDirty = true; t.frames(40, { draw: true });
      const flat = Math.round(len(p, at)), all = Math.round(Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z)), pill = ui.compassEl.querySelector('.cmk.obj');
      t.ok(at.y - p.y > 10 && all > flat + 5, 'he is far below it', { flat, all });
      t.eq(ui.objText.textContent, text('qt.mq-ch8.stair.obj') + '\u00a0· ' + all + '\u00a0m', 'the line'); t.eq(pill && pill.lastChild.textContent, all + '\u00a0m', 'the pill on the compass');
      D.teleport(at.x, at.z, 0, 0); p.y = at.y; game.player.prev.copy(p); game.player.resync(); t.frames(40, { draw: true }); t.ok(/· [01]\u00a0m$/.test(ui.objText.textContent), 'up there he has arrived', ui.objText.textContent);
    }, { flags: { 'met:wick': true, [SEEN]: true, towerKnocked: true, 'scene:ch8-thief': true }, items: { chart: 1, 'log:1': 1 } })],
    ['the horizon from Duskwick (S-091): the Great Tree\'s isle north-north-west, Archwater and Threemills, dark at night until their beacons burn, over the one sheet the home sky has', async (t) => visit(t, 'done', async () => {
      const { game, D } = t, F = game.S.flags, P = game.sky.sprites, T = SKY_TABLES.duskwick, there = T.cards.filter((c) => Assets.billboards[c.key]), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      t.frames(3, { draw: true }); const cards = () => D.sky.cards();
      t.eq(cards().map((c) => c.key).join(), there.map((c) => c.key).join(), 'the three cards'); if (there.length < 3) { t.note('skipped', 'no paintings'); return; }
      for (const [i, c] of cards().entries()) { t.near(wrap(c.az - T.cards[i].az), 0, 1e-3, c.key + ': its bearing'); t.near(c.w, T.cards[i].w, 1e-3, c.key + ': its width'); }
      t.eq(P.atlas.size.join(), '2048,1024', 'the sheet is no bigger than it was');
      const lit = () => { D.setTime(23); t.frames(2); return cards().map((c) => +c.windows.every((w) => w === 1)).join(''); };
      t.eq(lit(), '000', 'at night all three are dark'); F['beacon:archwater'] = 1; t.eq(lit(), '110', 'Archwater\'s beacon: its window, and the first lantern in the Tree\'s crown'); F['beacon:threemills'] = 2; t.eq(lit(), '111', 'and Threemills\'');
      D.setTime(12); t.frames(2); t.ok(cards().every((c) => c.windows.every((w) => w === 0)), 'none by day');
      // Pip looks over the sea at home: its card is on the screen, the crown over the horizon
      const c = T.cards[0], at = new THREE.Vector3(Math.sin(c.az) * 100, 5, Math.cos(c.az) * 100).add(game.camera.position); D.setView('fp', { instant: true }); D.aimAt(at.x, at.y, at.z); t.frames(3, { draw: true }); t.ok(inPicture(game, at), 'the way home, by eye');
      delete F['beacon:archwater']; delete F['beacon:threemills']; await D.realm('home'); t.frames(3); t.eq(cards().length, SKY_TABLES.home.cards.filter((q) => Assets.billboards[q.key]).length, 'and at home the six are back');
    }, { flags: { ch8: true } })],
    ['the first page of the Lamplighters\' Book: Read in the Items tab opens it over the journal, the Lore tab has the myth on one page; the chart is a key item, and the map\'s World tab is the painted one (S-091)', async (t) => visit(t, 'done', async () => {
      const { game, ui, D } = t, S = game.S, J = ui.journal, myth = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => text('lore.myth.' + k).replace(/\*/g, ''));
      const tab = (id, find) => { ui.openJournal(id, 'play'); t.frames(2); const i = J.rows.findIndex(find); if (i >= 0) J.select(i); t.frames(1); return i; };
      t.ok(tab('items', (r) => r.id === 'chart') >= 0 && J.detEl.querySelector('h3').textContent === 'Lamplighter\'s Chart', 'the chart'); t.eq(J.detEl.querySelector('[data-a="read"]'), null, 'is nothing to read'); t.ok(!/[{}]/.test(J.detEl.textContent), 'its key is written out', J.detEl.textContent);
      tab('items', (r) => r.id === 'log:1'); const b = J.detEl.querySelector('[data-a="read"]'); t.ok(b, 'Read again on the page'); b.click(); t.frames(3);
      const L = ui.letterEl; t.eq([ui.menu, L.querySelector('.ltitle').textContent].join(), 'letter,The Song of the Sea-Caught Star', 'it opens'); t.eq([...L.querySelectorAll('.ltext p')].map((p) => p.textContent).join('|'), myth.join('|'), 'the eight lines'); t.eq(L.querySelector('.lsign').textContent, '— copied from the old song by Keeper Taper', 'signed');
      ui.closeMenu(); t.frames(3); t.eq([ui.menu, J.tab].join(), 'journal,items', 'and folds up over the journal');
      const i = tab('lore', (r) => r.song); t.ok(i >= 0 && J.rows[i].sec === 'myth', 'The Myth has a page more'); t.eq([...J.detEl.querySelectorAll('.jsong p:not(.jlm)')].map((p) => p.textContent).join('|'), myth.join('|'), 'with the same eight lines'); t.eq(J.detEl.querySelector('h3').textContent, 'The Myth', 'under its heading');
      t.ok(J.rows.some((r) => r.sec === 'logs' && r.row.n === 1 && r.found), 'and Lamp Log 1 is among the found ones'); ui.closeMenu(true); t.frames(2);
      delete S.collect.log['duskwick:1']; t.eq(tab('lore', (r) => r.song), -1, 'without the page there is none'); S.collect.log['duskwick:1'] = true; ui.closeMenu(true);
      D.chart.shut(); ui.openChart(S, 'duskwick'); t.frames(1); t.eq([ui.sailChart.view.mode, ...ui.sailChart.view.nodes.map((n) => n.id + ' ' + n.state)].join(), 'chart,home home,duskwick open,pinewhistle fog,archwater fog,threemills fog', 'the chart at the bollard'); ui.closeMenu(true); t.frames(2);
    }, { flags: { ch8: true }, items: { chart: 1, 'log:1': 1 } })],
  ];
}
