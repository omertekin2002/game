// The Hollows in the page (S-073; js/hollow-mod.js, js/realms/hollows/*.js, js/dungeon-mod.js bridges, settle): part of the `collect` suite
// (js/debug/tests/collect.js; these alone: INPAGE_OPTS='{"only":"Hollows"}'). The `realm` suite has their budgets, fog and leaks.
//   the panel         in the fairy ring's stump: not there without the Lantern; its line, its glow, open for good; left half open
//   the Glow-Ring     from its ring on foot: the toast, the four lanterns by Use, the two shy lights, the bridge, the petal, the way back;
//                     solved, it is gold outside and on the map, and rests inside
//   the Moonring      the block leaned on, the live bridge up and down, the lever, the second petal, "Heart petal 2/6"
//   left half-way     Save & Quit with two lanterns lit; dizzy; a block on its plate: what is kept, and what is not
//   no way round      the pit is not crossed without its bridge, nor by a roll and a hop; a bridge that sinks under Pip
//   a gem bag         the prize `*`: 60 gems, once
//   dark, never black the entrances' luminance in both cameras, and no shader compiled inside
import { SAVE_KEY } from '../../data.js';
import { store } from '../../core.js';
import { EV } from '../../events.js';
import { TILE, MARGIN } from '../../realms/dungeon-compile.js';
import { shapeDist } from '../../world-collide.js';
import { t as text } from '../../text/index.js';
import { DOOR } from '../../hollow-mod.js';

const H1 = 'hollow_home_1', H2 = 'hollow_home_2', NORTH = Math.PI, SOUTH = 0;
const mod = (game, name) => game.modules.find((m) => m && m.name === name);
const label = (game) => (game.target ? game.target.label : null);
const feed = (game) => game.ui.feed.lines.map((l) => l.txt.textContent);
const until = (t, cond, max) => { for (let i = 0; i < max; i++) { if (cond()) return i; t.frames(1); } return cond() ? max : -1; };
/** the centre of map tile (col, row) */
const at = (W, col, row) => [col * TILE + 1 + MARGIN - W.half, row * TILE + 1 + MARGIN - W.half];

/** frames until a swap (and its fades) are over */
async function settle(t, max = 20000) {
  const { game } = t;
  for (let i = 0; i < max && (game.realms.busy || game.trans); i++) {
    if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await new Promise((r) => setTimeout(r, 0));
  }
  t.frames(2);
}
/** the save act1-bloomed Continued at home, with the Lantern (equipped, lowered) unless told otherwise; noon, first person */
async function start(t, o = {}) {
  const { game, D } = t;
  if (game.realms.id !== 'home') await D.realm('home');
  const S = await (await fetch(new URL('../../../tests/fixtures/saves/act1-bloomed.json', import.meta.url))).json();
  D.loadSave({ ...S, flags: { ...S.flags, ...(o.flags || {}) }, ...(o.more || {}) });
  await settle(t);
  if (game.ui.dlg) t.dlgDone();
  if (o.lantern !== false) D.give('lantern');
  calm(t);
}
/** noon, nobody about, nothing hurts, first person */
function calm(t) { const { D } = t; D.setTime(12); D.freezeTime(true); D.freezeAI(true); D.god(true); D.setView('fp', { instant: true }); t.frames(2); }
async function done(t) { const { game, D } = t; D.move(0, 0); if (game.ui.dlg) t.dlgDone(); if (game.ui.menu) game.ui.closeMenu(true); await settle(t); if (game.realms.id !== 'home') await D.realm('home'); D.setTime(12); D.freezeAI(true); D.god(true); }
/** Pip `k` m before Hollow door n, `side` m to its left, looking at it */
function before(t, n, k, side = 0, pitch = -0.1) {
  const d = t.game.world.hollowDoors[n], s = Math.sin(d.rot), c = Math.cos(d.rot), x = d.x + s * k + c * side, z = d.z + c * k - s * side;
  t.D.teleport(x, z, Math.atan2(d.x - x, d.z - z), pitch);
  t.frames(3);
  return d;
}
/** Pip runs to tile (col, row), looking where he goes → did he get within `near` m of it? */
function go(t, col, row, near = 0.3, max = 420) {
  const { game, D } = t, p = game.player.pos, [x, z] = at(game.world, col, row);
  const n = until(t, () => {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < near || game.ui.dlg) return true;
    D.look(Math.atan2(dx, dz), 0); D.move(0, Math.min(1, 0.35 + d));
    return false;
  }, max);
  D.move(0, 0); t.frames(3);
  return n >= 0;
}
/** Pip turns to wall-lantern e (its glass hangs 1.97 m up), and kindles it with Use → did it light? */
function kindle(t, id) {
  const { game, D } = t, e = game.world.dungeon.ents[id], p = game.player.pos, l = mod(game, 'dungeon').pz.lanterns.find((q) => q.e.id === id).glass;
  D.look(Math.atan2(l.x - p.x, l.z - p.z), Math.atan2(l.y - (p.y + 1), Math.hypot(l.x - p.x, l.z - p.z)));
  t.frames(4);
  if (!t.eq(label(game), 'Kindle · Lantern', `${id}: its prompt`)) return false;
  t.press('interact'); t.frames(3);
  return D.dungeon.state().lanterns[e.id];
}
/** Pip leans on the block toward (dx, dz) from the tile behind it, on foot, until it has slid n tiles → did it? */
function push(t, dx, dz, n) {
  const { game, D } = t, b = mod(game, 'dungeon').pz.blocks[0], x0 = b.x, z0 = b.z, p = game.player.pos;
  // round it, never through it
  const [bx, bz] = [b.x - dx * 2, b.z - dz * 2];
  D.teleport(bx, bz, Math.atan2(dx, dz), 0); t.frames(2);
  D.move(0, 1);
  until(t, () => Math.hypot(b.x - x0, b.z - z0) > TILE * n - 0.05 || Math.hypot(p.x - bx, p.z - bz) > TILE * n + 1.5, 90 * n + 60);
  D.move(0, 0); t.frames(4);
  return Math.abs(b.x - x0 - dx * TILE * n) < 0.01 && Math.abs(b.z - z0 - dz * TILE * n) < 0.01;
}
/** through the item-get's box → its lines */
function beat(t) { const { game } = t; until(t, () => !!game.ui.dlg, 60); const l = game.ui.dlg ? game.ui.dlg.lines.map(String) : null; t.dlgDone(); t.frames(4); return l; }
/** the mean luminance (0-1) of the frame as drawn now */
function luma(t) {
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  c.width = 64; c.height = 36;
  t.frames(1, { draw: true });
  x.drawImage(t.game.renderer.domElement, 0, 0, 64, 36);
  const d = x.getImageData(0, 0, 64, 36).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) n += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
  return n / (64 * 36);
}
/** into Hollow n through its open door, by Use → its World */
async function enter(t, n) {
  const { game, D } = t;
  if (game.realms.id !== 'home') await D.realm('home');
  game.S.flags[`gate:home:hollow${n + 1}`] = true;
  t.frames(2); before(t, n, 1.5);
  t.eq(label(game), 'Enter · Fairy ring', 'the prompt at the open stump');
  t.press('interact'); t.frames(1); await settle(t);
  if (!t.eq(game.realms.id, [H1, H2][n], 'in the Hollow')) throw new Error('not in the Hollow: ' + game.realms.id);
  D.lantern(true); t.frames(2);
  return game.world;
}

export const hollowTests = [
  ['Hollows: the panel in a fairy ring\'s stump: nothing there without the Lantern; shut, it asks for a light; its Spiral glows for the lit Lantern within 6 m, the panel sinks within 3 m in 0.8 s and stays open; the third ring is plain', async (t) => {
    const { game, D } = t, p = game.player.pos;
    await start(t, { lantern: false });
    const W = game.world, col = W.hollowDoors[0]._col, st = (n = 0) => D.hollow.state().doors[n];
    try {
      before(t, 0, 1.4); t.frames(30);
      t.ok(!st().shown && !col.active && label(game) == null, 'without the Lantern: a plain stump', [st(), label(game)]);
      D.give('lantern'); D.lantern(false);
      before(t, 0, 1.4); t.frames(60);
      t.ok(st().shown && col.active && !st().open && st().glow < 0.01, 'with it on his belt: the panel, shut and dull', st());
      for (const mode of ['tp', 'fp']) { D.setView(mode, { instant: true }); before(t, 0, 1.4, 0, -0.25); t.frames(20); t.eq(label(game), 'Look · Spiral panel', mode + ': its prompt'); }
      t.press('interact'); t.eq((beat(t) || [])[0], text('home.hollow.shut'), 'what it says');
      t.ok(!st().open, 'and no more');
      // a body: walked at from every side, Pip stays out of it, and slides on along it
      for (const [k, side] of [[2, 0], [0.2, 2], [0.2, -2], [1.4, 1.2]]) {
        before(t, 0, k, side); D.move(0, 1);
        let near = 9;
        for (let i = 0; i < 70; i++) { t.frames(1); near = Math.min(near, shapeDist(col, p.x, p.z)); }
        D.move(0, 0);
        t.ok(near > 0.25, `from (${k}, ${side}) he stops ${near.toFixed(2)} m out of it`);
      }
      // the light
      const heard = [], A = t.G.audio, play = A.sfx;
      A.sfx = function (n, ...r) { heard.push(n); return play.call(this, n, ...r); };
      try {
        before(t, 0, DOOR.glow + 0.4); D.lantern(true); t.frames(60);
        t.ok(st().glow < 0.01 && !heard.includes('cairnHum'), 'lit, a step too far away: dull', st());
        before(t, 0, DOOR.glow - 0.3); t.frames(60);
        t.ok(st().glow > 0.95 && !st().open && st().k === 0, 'within 6 m the Spiral glows; the panel stays', st());
        t.eq(heard.filter((n) => n === 'cairnHum').length, 1, 'with one hum');
        D.lantern(false); t.frames(90);
        t.ok(st().glow < 0.05, 'the Lantern lowered: dull again', st());
        before(t, 0, DOOR.open - 0.3); t.frames(60);
        t.ok(!st().open && st().k === 0, 'near, but with no light: shut');
        D.lantern(true); heard.length = 0;
        const n = until(t, () => st().open, 120);
        t.near(n / 60, DOOR.t, 0.05, 'the panel is down after 0.8 s');
        t.eq(heard.filter((x) => x === 'door_open').length, 1, 'heard once');
      } finally { A.sfx = play; }
      t.eq(store.get(SAVE_KEY).flags['gate:home:hollow1'], true, 'saved');
      before(t, 0, 1.5); D.lantern(false); t.frames(20);
      for (const mode of ['tp', 'fp']) { D.setView(mode, { instant: true }); before(t, 0, 1.5); t.frames(20); t.eq(label(game), 'Enter · Fairy ring', mode + ': the way in'); }
      t.ok(st().open && st().k === 1 && !st(1).open, 'open without a light from now on; the other ring\'s is not', [st(), st(1)]);
      // left half-way: nothing of it is in the save, and it is shut again
      const S = structuredClone(store.get(SAVE_KEY));
      before(t, 1, DOOR.open - 0.2); D.lantern(true); t.frames(20);
      t.ok(st(1).k > 0.2 && st(1).k < 1 && !store.get(SAVE_KEY).flags['gate:home:hollow2'], 'the second panel on its way: not saved yet', st(1));
      D.loadSave(S); await settle(t); if (game.ui.dlg) t.dlgDone(); calm(t); D.lantern(false); t.frames(2);
      t.ok(st(1).k === 0 && !st(1).open && st().k === 1, 'that save read again: shut, and the first open', [st(), st(1)]);
      before(t, 1, DOOR.open - 0.2); D.lantern(true);
      t.ok(until(t, () => st(1).open, 120) >= 0, 'it opens the next time');
      // the third ring
      const plain = W.woodsGaps.clearings.find((c) => !W.hollowDoors.some((d) => Math.hypot(d.x - c.ring.x, d.z - c.ring.z) < 2)).ring;
      D.teleport(plain.x, plain.z + 1.6, NORTH, -0.2); D.lantern(true); t.frames(60);
      t.ok(label(game) == null && !game.world.hollowDoors.some((d) => Math.hypot(d.x - plain.x, d.z - plain.z) < 20), 'the third ring has none');
    } finally { await done(t); }
  }],

  ['Hollows: the Glow-Ring Hollow on foot: its name in a toast, two shy lights, four lanterns kindled by Use, the bridge grows in 1 s, the petal; collect.hollow and collect.petal set and the puzzle dropped; out to hollow_1; solved it is gold outside and on the map, and rests inside', async (t) => {
    const { game, D } = t, p = game.player.pos, cards = [], banner = game.ui.showBanner;
    await start(t);
    game.ui.showBanner = function (...a) { cards.push(a[0]); return banner.apply(this, a); };
    try {
      const home = game.world, W = await enter(t, 0), S = () => game.S, ds = () => D.dungeon.state(), cell = (c, r) => W.walkable(...at(W, c, r));
      const e = W.spawns.entry;
      t.ok(Math.hypot(p.x - e.x, p.z - e.z) < 0.05 && Math.abs(Math.abs(game.view.yaw) - NORTH) < 0.1, 'at its entrance, looking in', [p.x, p.z]);
      t.ok(feed(game).includes('✿ The Glow-Ring Hollow') && !cards.includes('The Glow-Ring Hollow'), 'a toast has its name, no name card', [feed(game), cards]);
      t.ok(t.G.audio.track() === 'hollow', 'its own music', t.G.audio.track());
      t.ok(game.darkRoom && !(S().dungeons && S().dungeons[H1]), 'dark, and nothing of it saved yet');
      t.eq(D.dungeon.waves().live.r1 && D.dungeon.waves().live.r1.alive, 2, 'two shy lights');
      const dims = game.enemies.filter((x) => x.homeRoom === 0);
      t.eq(dims.map((x) => x.key || x.type || x.kind).join(), 'dimling,dimling', 'Dimlings');
      t.eq(JSON.stringify(dims.map((x) => [x.pos.x, x.pos.z].map(Math.round)).sort((a, b) => a[0] - b[0])), JSON.stringify([at(W, 3, 6), at(W, 7, 6)]), 'over their tiles');
      t.eq(D.hint(undefined, 1).text, 'Light the four lanterns.', 'Ask the Tree');
      t.ok(D.hollow.state().prize.waits && !cell(5, 3) && !cell(5, 4), 'the petal waits past the pit');
      // the four lanterns, by Use, in both cameras
      const spots = { 'r1:l3': [1.4, 8], 'r1:l1': [1.4, 6], 'r1:l2': [8.6, 6], 'r1:l4': [8.6, 8] };
      let lit = 0;
      for (const [id, [c, r]] of Object.entries(spots)) {
        D.setView(lit % 2 ? 'tp' : 'fp', { instant: true });
        t.ok(go(t, c, r, 0.4), `to ${id}`);
        t.ok(ds().bridges['r1:bridge'] === 0 && !cell(5, 4), `with ${lit} lit: no bridge`);
        t.ok(kindle(t, id), `${id} lights`); lit++;
      }
      D.setView('fp', { instant: true });
      t.ok(S().dungeons[H1].open['r1:bridge'] && !cell(5, 4), 'the bridge has begun to grow, and does not carry him yet');
      const n = until(t, () => ds().bridges['r1:bridge'] === 1, 90);
      t.ok(n > 40 && n < 62, `it grows in a second (${n} frames more)`);
      t.ok(cell(5, 3) && cell(5, 4), 'and carries him');
      // across, on his feet, to the pedestal
      t.ok(go(t, 5, 5) && go(t, 5, 2), 'over the bridge'); t.ok(Math.abs(p.y) < 0.05, 'dry-shod', p.y);
      D.look(NORTH, 0); D.move(0, 1); until(t, () => !!game.ui.dlg, 90); D.move(0, 0);
      t.eq((beat(t) || [])[0], 'You found a heart petal! Six petals make a whole heart.', 'the petal, walked up to');
      t.ok(S().collect.hollow[H1] === true && S().collect.petal[H1 + ':p1'] === true, 'both marks', S().collect);
      t.ok(!S().dungeons[H1], 'and the puzzle is dropped from the save', S().dungeons);
      const saved = store.get(SAVE_KEY);
      t.ok(saved.collect.hollow[H1] && saved.collect.petal[H1 + ':p1'] && !saved.dungeons[H1], 'saved so');
      t.ok(feed(game).some((l) => l.includes('Heart petal 1/6')), 'its count', feed(game));
      t.frames(60);
      t.ok(cell(5, 3) && ds().bridges['r1:bridge'] === 1 && Object.values(ds().lanterns).every(Boolean), 'the way back is still there, and the light');
      t.ok(!D.hollow.state().prize.waits && game.pickups.length === 0, 'nothing on the pedestal');
      t.ok(go(t, 5, 5) && go(t, 5, 9), 'and he walks it');
      D.look(SOUTH, 0); t.frames(4);
      t.eq(label(game), 'Enter · Starseed Isle', 'the way out');
      t.press('interact'); t.frames(1); await settle(t);
      const s = home.spawns.hollow_1;
      t.ok(game.world === home && Math.hypot(p.x - s.x, p.z - s.z) < 0.05, 'on the ring\'s floor, the same home', [p.x, p.z]);
      t.frames(5);
      const d = D.hollow.state().doors;
      t.ok(d[0].solved && d[0].back === 'gold' && !d[1].solved && d[1].back === 'dull', 'its Spiral is gold, the other\'s is not', d);
      D.press('map', 0); t.frames(3);
      t.eq(JSON.stringify(game.ui.mapCard.spirals), '["home:hollow1"]', 'and one gold Spiral on the map');
      game.ui.closeMenu(true); t.frames(2);
      // back in: it rests
      await enter(t, 0); t.frames(90);
      t.ok(game.enemies.length === 0 && Object.values(ds().lanterns).every(Boolean) && ds().bridges['r1:bridge'] === 1 && !D.hollow.state().prize.waits, 'solved: lit, the bridge up, nobody about, nothing to take', [ds(), game.enemies.length]);
      t.ok(!S().dungeons[H1], 'and still nothing of it in the save');
      t.ok(go(t, 5, 5) && go(t, 5, 2), 'Pip may walk over all the same');
      t.eq(Object.keys(S().collect.petal).length, 1, 'one petal, once');
    } finally { game.ui.showBanner = banner; await done(t); }
  }],

  ['Hollows: the Moonring Hollow on foot: the block leaned east four times and south twice onto the square plate; the bridge stands only while it is there; the lever; the second petal reads 2/6; solved it rests with the stone on its plate', async (t) => {
    const { game, D } = t, p = game.player.pos;
    await start(t, { more: { collect: { petal: { [H1 + ':p1']: true }, hollow: { [H1]: true } } } });
    try {
      const W = await enter(t, 1), S = () => game.S, ds = () => D.dungeon.state(), k = () => ds().bridges['r1:bridge'], cell = (c, r) => W.walkable(...at(W, c, r));
      const heard = [], A = t.G.audio, play = A.sfx, saves = [], save = game.save, veins = () => mod(game, 'dungeon').view.veins.filter((v) => v.t > 0).length;
      t.eq(D.hint(undefined, 1).text, 'The square plate wants the stone.', 'Ask the Tree');
      t.ok(game.enemies.length === 0 && k() === 0, 'nobody here, no bridge');
      A.sfx = function (n, ...r) { heard.push(n); return play.call(this, n, ...r); };
      try {
        // Pip on the plate himself: a hold plate takes no notice
        const [px, pz] = at(W, 7, 8); D.teleport(px, pz, NORTH, 0); t.frames(20);
        t.ok(!ds().plates['r1:P1'] && k() === 0, 'Pip\'s own weight does nothing');
        t.ok(push(t, 1, 0, 4), 'leaned on, it goes four tiles east', ds().blocks);
        t.eq(ds().blocks['r1:b1'].join(), '7,6', 'where the bible has it');
        t.ok(push(t, 0, 1, 1) && k() === 0, 'one south: not yet');
        t.ok(push(t, 0, 1, 1), 'two');
        t.ok(ds().plates['r1:P1'] && until(t, () => k() === 1, 90) >= 0 && cell(5, 3) && cell(5, 4), 'on the plate: the bridge grows');
        t.ok(heard.includes('bridge_rise'), 'heard');
        t.ok(S().dungeons[H2].blocks['r1:b1'].join() === '7,8' && !(S().dungeons[H2].open || {})['r1:bridge'], 'the save has the stone, not the bridge', S().dungeons[H2]);
        // the lever: the stone goes home, the bridge down
        t.ok(go(t, 8, 5, 0.35), 'to the lever');
        const r = W.dungeon.ents['r1:r1']; D.look(Math.atan2(r.x - p.x, r.z - p.z), -0.3); t.frames(4);
        t.eq(label(game), 'Use · Lever', 'its prompt');
        heard.length = 0; t.press('interact'); t.frames(4);
        t.ok(!ds().plates['r1:P1'] || k() < 1 || until(t, () => k() < 1, 60) >= 0, 'pulled');
        until(t, () => k() === 0, 120);
        t.ok(k() === 0 && !cell(5, 3) && heard.includes('creak'), 'the bridge sinks, and is a pit again', k());
        t.frames(60);
        t.eq(ds().blocks['r1:b1'].join(), '3,6', 'the stone is back');
        // and once more
        t.ok(push(t, 1, 0, 4) && push(t, 0, 1, 2), 'pushed there again');
        t.ok(veins() === 1, 'a gold vein runs from the plate to the bridge', veins());
        until(t, () => k() === 1, 90);
      } finally { A.sfx = play; }
      t.ok(go(t, 5, 6) && go(t, 5, 5) && go(t, 5, 2), 'over the bridge');
      D.look(NORTH, 0); D.move(0, 1); until(t, () => !!game.ui.dlg, 90); D.move(0, 0);
      beat(t);
      t.ok(feed(game).some((l) => l.includes('Heart petal 2/6')), 'the second petal: 2/6', feed(game));
      t.ok(S().collect.hollow[H2] && S().collect.petal[H2 + ':p1'] && !S().dungeons[H2], 'solved, and dropped');
      const b = mod(game, 'dungeon').pz.blocks[0];
      t.frames(60);
      t.ok(k() === 1 && ds().blocks['r1:b1'].join() === '7,8' && !b.mode, 'the stone does not stir and the bridge stands', ds().blocks);
      t.ok(go(t, 5, 5), 'back over it');
      // it rests: he may play with the stone, the bridge stays, and none of it is saved
      t.ok(push(t, -1, 0, 1) && until(t, () => k() < 1, 90) < 0, 'the stone may be pushed away now: the bridge stays up');
      game.save = function (...a) { saves.push(a); return save.apply(this, a); }; game.save(true); game.save = save;
      t.ok(!store.get(SAVE_KEY).dungeons[H2] && !S().dungeons[H2], 'nothing of that is saved');
      await D.realm('home'); await enter(t, 1); t.frames(30);
      t.ok(ds().blocks['r1:b1'].join() === '7,8' && k() === 1 && Object.values(ds().lanterns).every(Boolean), 'the next time: the stone on its plate, the bridge up, the lanterns lit', ds());
    } finally { await done(t); }
  }],

  ['Hollows: left half-way: two lanterns lit, a Continue is at the entrance with both and without the bridge; dizzy keeps them; the stone on its plate brings the bridge back at once', async (t) => {
    const { game, D } = t, p = game.player.pos;
    await start(t);
    const quit = async () => {
      game.saveAndQuit();
      for (let i = 0; i < 200 && game.state === 'play'; i++) t.frames(1);
      const S = structuredClone(store.get(SAVE_KEY));
      D.loadSave(S); await settle(t); if (game.ui.dlg) t.dlgDone(); calm(t); D.lantern(true); t.frames(3);
      return S;
    };
    const entrance = () => { const e = game.world.spawns.entry; return Math.hypot(p.x - e.x, p.z - e.z) < 0.1; };
    try {
      await enter(t, 0);
      D.dungeon.kindle('r1:l1'); D.dungeon.kindle('r1:l4'); go(t, 5, 6); t.frames(5);
      const S = await quit();
      t.ok(S.realm.id === H1 && S.dungeons[H1].lit['r1:l1'] && S.dungeons[H1].lit['r1:l4'] && !S.collect.hollow[H1], 'saved: two lanterns', S.dungeons);
      t.ok(game.realms.id === H1 && entrance(), 'Continue: in the Hollow, at its entrance', [game.realms.id, p.x, p.z]);
      const l = D.dungeon.state().lanterns;
      t.ok(l['r1:l1'] && l['r1:l4'] && !l['r1:l2'] && D.dungeon.state().bridges['r1:bridge'] === 0, 'the two still burn, no bridge', l);
      // dizzy
      D.god(false); go(t, 5, 6); D.down();
      t.ok(until(t, () => game.player.state !== 'dizzy' && !game.trans, 600) >= 0, 'he comes round'); t.frames(5);
      t.ok(entrance() && game.player.hp !== 0 && D.dungeon.state().lanterns['r1:l1'], 'at the entrance, the lanterns kept', [p.x, p.z]);
      D.god(true);
      for (const id of ['r1:l2', 'r1:l3']) D.dungeon.kindle(id);
      t.frames(10); // the bridge half up
      const k0 = D.dungeon.state().bridges['r1:bridge'];
      await quit();
      t.ok(k0 > 0 && k0 < 1 && D.dungeon.state().bridges['r1:bridge'] === 1, 'left while the bridge grows: it is up', k0);
      // the stone
      await D.realm('home');
      await enter(t, 1);
      for (const d of 'EEEESS') { D.dungeon.push('r1:b1', d); t.frames(30); }
      t.ok(until(t, () => D.dungeon.state().bridges['r1:bridge'] === 1, 90) >= 0, 'the stone on its plate');
      await quit();
      t.ok(entrance() && D.dungeon.state().blocks['r1:b1'].join() === '7,8' && D.dungeon.state().bridges['r1:bridge'] === 1, 'Continue: there still, and the bridge with it', D.dungeon.state().blocks);
      await D.realm('home'); await enter(t, 1);
      t.eq(D.dungeon.state().bridges['r1:bridge'], 1, 'and after a walk outside');
    } finally { await done(t); }
  }],

  ['Hollows: no way round: without its bridge the pit is not crossed, hopped at from a run or a roll; a bridge that sinks under Pip puts him back on the bank', async (t) => {
    const { game, D } = t, p = game.player.pos;
    await start(t);
    try {
      const W = await enter(t, 1), far = at(W, 5, 2)[1] + 1;
      const back = () => { until(t, () => !game.trans && game.player.grounded, 200); t.frames(5); };
      for (const [how, col] of [['run', 5], ['run', 2], ['roll', 5], ['roll', 8]]) for (const lead of [0.05, 0.3]) {
        const [x, z] = at(W, col, 7); D.teleport(x, z, NORTH, 0); t.frames(3);
        const edge = at(W, col, 5)[1] - 1;
        D.move(0, 1);
        if (how === 'roll') { until(t, () => p.z < edge + 2.2, 120); t.press('dash'); }
        until(t, () => p.z < edge + lead, 120);
        t.hold('jump'); t.frames(14); t.release('jump');
        let low = 9; until(t, () => { low = Math.min(low, p.z); return !!game.trans; }, 90);
        D.move(0, 0); back();
        t.ok(low > far + 0.05 && p.z > edge - 0.1, `${how} at column ${col}, hop ${lead} m before the edge: he falls short and is back (z ${low.toFixed(2)} of ${far.toFixed(2)})`, [p.x, p.z]);
      }
      // on the bridge as its plate comes up (nobody can do that in play: the stone and the lever are on this side)
      D.dungeon.press('r1:P1', true); until(t, () => D.dungeon.state().bridges['r1:bridge'] === 1, 90);
      t.ok(go(t, 5, 5) && go(t, 5, 4, 0.2), 'out on the bridge'); t.frames(40);
      D.dungeon.press('r1:P1', false); t.frames(10);
      t.ok(until(t, () => !!game.trans, 120) >= 0, 'it goes from under him'); back();
      t.ok(W.walkable(p.x, p.z) && Math.abs(p.y) < 0.05 && p.z > at(W, 5, 5)[1] - 1, 'and he is back on the bank, not on the bridge that is gone', [p.x, p.y, p.z]);
      D.dungeon.press('r1:P1', null);
    } finally { D.move(0, 0); D.dungeon.press('r1:P1', null); await done(t); }
  }],

  ['Hollows: dark, and never black: both entrances with the Lantern down at 0.10 luminance or more, lighter with it up, lighter still with the wall-lanterns lit, in both cameras; nothing seen there compiles a shader', async (t) => {
    const { game, D } = t, notes = {};
    await start(t);
    try {
      for (const n of [0, 1]) {
        const W = await enter(t, n), e = W.spawns.entry, had = new Set(game.renderer.info.programs.map((q) => q.cacheKey));
        const view = (mode, up) => { D.setView(mode, { instant: true }); D.teleport(e.x, e.z, NORTH, 0); D.lantern(up); t.frames(40); D.atmo.snapFog(); return luma(t); };
        const v = {};
        for (const mode of ['fp', 'tp']) v[mode] = [view(mode, false), view(mode, true)];
        for (const l of Object.keys(D.dungeon.state().lanterns)) D.dungeon.kindle(l);
        until(t, () => game.lantern.pulse === 0, 90);
        if (n) { D.dungeon.push('r1:b1', 'E'); t.frames(4, { draw: true }); }
        for (const mode of ['fp', 'tp']) v[mode].push(view(mode, true));
        for (const mode of ['fp', 'tp']) {
          const [down, up, lamps] = v[mode]; notes[W.realm + ' ' + mode] = v[mode].map((k) => +k.toFixed(3));
          t.ok(game.roomDark === 1 && down >= 0.1 && down < 0.4, `${W.realm} ${mode}: ${down.toFixed(3)} with no light of his own`);
          t.ok(up > down * 1.05 && lamps > up, `${W.realm} ${mode}: ${up.toFixed(3)} with the Lantern, ${lamps.toFixed(3)} with the wall-lanterns too`);
        }
        const fresh = game.renderer.info.programs.filter((q) => !had.has(q.cacheKey)).map((q) => q.name);
        t.eq(fresh.join(), '', `${W.realm}: no shader compiled in it`);
      }
      t.note('luminance: Lantern down, up, wall-lanterns lit', notes);
    } finally { await done(t); }
  }],

  ['Hollows: a gem bag on the pedestal: 60 gems and "+60 gems", the Hollow solved and saved, once', async (t) => {
    const { game, D } = t;
    await start(t);
    try {
      await enter(t, 0);
      const S = game.S, gems = S.coins, ev = [];
      // no Hollow of home has one (H04 is the first): this one's petal is taken away for it
      const bag = () => { const V = game.world; if (V.pickups) V.pickups.length = 0; V.dungeon.ents['r1:+1'].kind = 'gembag'; mod(game, 'hollow').onWorld(V); };
      bag(); t.frames(3);
      t.eq(D.hollow.state().prize.kind, 'gembag', 'a bag');
      t.ok(game.pickups.length === 1 && game.pickups[0].kind === 'gembag', 'on the pedestal', game.pickups.map((q) => q.kind));
      D.dungeon.open('r1:bridge'); until(t, () => D.dungeon.state().bridges['r1:bridge'] === 1, 90);
      t.ok(go(t, 5, 5) && go(t, 5, 2), 'over the bridge');
      const off = game.events.on(EV.COLLECT, (q) => ev.push(q));
      D.look(NORTH, 0); D.move(0, 1); t.frames(60); D.move(0, 0); off();
      t.eq(S.coins, gems + 60, 'sixty gems');
      t.ok(S.collect.hollow[H1] && !Object.keys(S.collect.petal).length && !S.dungeons[H1], 'solved, no petal', S.collect);
      t.ok(ev.filter((q) => q.kind === 'gem' && q.value === 60).length === 1 && feed(game).some((l) => /60 gems/.test(l)), 'told once', [ev, feed(game)]);
      t.eq(store.get(SAVE_KEY).coins, gems + 60, 'saved');
      t.frames(30);
      t.ok(game.pickups.length === 0 && S.coins === gems + 60, 'gone from the pedestal');
      // the save read back: nothing more to take
      D.loadSave(structuredClone(S)); await settle(t); calm(t); bag(); t.frames(10);
      t.ok(!D.hollow.state().prize.waits && game.pickups.length === 0, 'nor after a Continue');
    } finally { await done(t); }
  }],
];
