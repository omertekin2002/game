// Puddle's Grotto and side story 7 in the page (S-077; js/grotto-mod.js, js/realms/interiors/puddles_grotto.js, js/content/grotto.js): part of the `collect`
// suite (js/debug/tests/collect.js; these alone: INPAGE_OPTS='{"only":"Puddle"}'). The `realm` suite has its budgets, fog and leaks.
//   as shipped        before the end of the Lantern's story the well Peeks with its two lines, the frog is there at every hour, nothing hangs in it, no plip
//   the whole story   on foot, by day, from the first Peek to Puddle's croak and back up to his uncle: every prompt, the curtain, the four lanterns, the stones, the pad, his hello, 30 gems;
//                     Hoot's two summaries in the Field Notes
//   by night          the empty pad's line begins it as well; the plip and its ring; once done the frog is home and the water glows gold, as it is drawn
//   the pond          whoever steps in comes out at the north door, unhurt; no hop crosses it; the stones carry him
//   left half-way     Save & Quit with three lanterns lit and the pad in hand: all of it is kept, and Puddle asks for the last light
//   the Dimlings      two, in g2 only; they poof; none ever in the other rooms
//   the solver        plays the map in the game: the two agree
//   how small he is   found by a level look in both cameras; the talk's camera dips to him: his face, and Pip on a wide screen, in the picture; on an upright one Pip is not
//                     drawn, however near he stands
import { SAVE_KEY } from '../../data.js';
import { store } from '../../core.js';
import { TILE, MARGIN } from '../../realms/dungeon-compile.js';
import { hudObjective, stepOf } from '../../quests.js';
import { wayTo } from '../../realms/route.js';
import { t as text } from '../../text/index.js';

const ID = 'puddles_grotto', NORTH = Math.PI, SOUTH = 0, LAMPS = ['g1:l1', 'g1:l2', 'g2:l1', 'g2:l2'];
const mod = (game, name) => game.modules.find((m) => m && m.name === name);
const label = (game) => (game.target ? game.target.label : null);
const feed = (game) => game.ui.feed.lines.map((l) => l.txt.textContent);
/** run fn with every sound noted: fn(sounds) */
async function hearing(t, fn) {
  const A = t.G.audio, sfx = A.sfx, heard = [];
  A.sfx = function (n, o) { heard.push(n); return sfx.call(this, n, o); };
  try { await fn(heard); } finally { A.sfx = sfx; }
}
/** the Field Notes opened on side story 7 → Hoot's summary as it stands there, or null */
function summary(t) {
  const { game } = t;
  t.press('journal'); t.frames(3);
  const row = [...game.ui.journalEl.querySelectorAll('.jlist .jrow')].find((r) => r.querySelector('.jtt').textContent === 'Puddle\'s Grotto');
  if (row) { row.click(); t.frames(2); }
  const s = row && game.ui.journalEl.querySelector('.jdbody .jsum'), out = s ? s.textContent : null;
  game.ui.closeMenu(true); t.frames(2);
  return out;
}
/** the colour of the picture as drawn now at each world point ([r, g, b], 0-255, the mean of 3 × 3 px) */
function colours(t, points) {
  const el = t.game.renderer.domElement, c = document.createElement('canvas');
  t.frames(1, { draw: true });
  c.width = el.width; c.height = el.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(el, 0, 0);
  return points.map(([px, py, pz]) => {
    const v = new t.THREE.Vector3(px, py, pz).project(t.game.camera), d = x.getImageData(Math.round(((v.x + 1) / 2) * c.width) - 1, Math.round(((1 - v.y) / 2) * c.height) - 1, 3, 3).data;
    return [0, 1, 2].map((k) => { let n = 0; for (let i = k; i < d.length; i += 4) n += d[i]; return Math.round(n / 9); });
  });
}
const until = (t, cond, max) => { for (let i = 0; i < max; i++) { if (cond()) return i; t.frames(1); } return cond() ? max : -1; };
const at = (W, col, row) => [col * TILE + 1 + MARGIN - W.half, row * TILE + 1 + MARGIN - W.half];
const room = (game) => { const p = game.player.pos, i = game.world.roomAt(p.x, p.z); return i < 0 ? null : game.world.dungeon.rooms[i].id; };
async function settle(t, max = 20000) {
  const { game } = t;
  for (let i = 0; i < max && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await new Promise((r) => setTimeout(r, 0)); }
  t.frames(2);
}
function calm(t, hour = 12) { const { D } = t; D.setTime(hour); D.freezeTime(true); D.freezeAI(true); D.god(true); D.setView('fp', { instant: true }); t.frames(2); }
/** act1-bloomed at home; after: with chapters 7 and 8 behind it and the Lantern in his paws */
async function start(t, { after = true, flags = {}, hour = 12 } = {}) {
  const { game, D } = t;
  if (game.realms.id !== 'home') await D.realm('home');
  const S = await (await fetch(new URL('../../../tests/fixtures/saves/act1-bloomed.json', import.meta.url))).json();
  const story = after ? { bloomDusk: true, nellHome: true, wennaAwake: true, 'scene:i6-wenna-wakes': true, 'scene:handover-rollo': true, rolloCalm: true, 'scene:ch7-wenna-bottom': true, 'scene:ch7-nook': true, 'scene:ch7-lantern': true, 'scene:ch7-keepsakes': true, 'scene:ch7-jetty': true, lanternGot: true, jettyOpen: true, ch7: true, 'seen:banner.mq-ch7': true, ch8: true, 'seen:banner.mq-ch8': true } : {};
  D.loadSave({ ...S, flags: { ...S.flags, ...story, ...flags }, quests: { ...S.quests, ...(after ? { 'mq-ch7': 'done', 'mq-ch8': 'done' } : {}) } });
  await settle(t);
  if (game.ui.dlg) t.dlgDone();
  if (after) D.give('lantern');
  calm(t, hour);
}
async function done(t) {
  const { game, D } = t;
  D.move(0, 0);
  if (game.ui.dlg) t.dlgDone();
  if (game.ui.menu) game.ui.closeMenu(true);
  await settle(t);
  if (game.realms.id !== 'home') await D.realm('home');
  D.setTime(12); D.freezeAI(true); D.god(true); D.setView('fp', { instant: true });
}
/** Pip `k` m from the well, looking at it (pitch: down into it) */
function atWell(t, pitch = -0.15, k = 1.9) { const w = t.game.world.interact.find((o) => o.kind === 'well'), a = 0.9; t.D.teleport(w.x - Math.sin(a) * k, w.z - Math.cos(a) * k, a, pitch); t.frames(4); return w; }
/** the lines of the box that Use opens now, read to the end */
function use(t, want) {
  const { game } = t;
  t.eq(label(game), want, 'the prompt');
  t.press('interact'); t.frames(3);
  const l = game.ui.dlg ? game.ui.dlg.lines.map(String) : null;
  t.dlgDone(); t.frames(3);
  return l;
}
/** Pip runs to tile (col, row) of the map, looking where he goes → did he get within `near` m of it? */
function go(t, col, row, near = 0.35, max = 480) {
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
/** Pip turns to thing `id` of the map, m over its tile, and uses it → the lines */
function useAt(t, id, m, want) {
  const { game, D } = t, e = game.world.dungeon.ents[id], p = game.player.pos, l = mod(game, 'dungeon').pz.lanterns.find((q) => q.e.id === id), a = l ? l.glass : { x: e.x, y: e.y + m, z: e.z };
  D.look(Math.atan2(a.x - p.x, a.z - p.z), Math.atan2(a.y - (p.y + 0.95), Math.hypot(a.x - p.x, a.z - p.z)));
  t.frames(4);
  return use(t, want);
}
/** on foot to 1.2 m from lantern id's glass, toward the middle of its room, and Kindle → is it lit? */
function kindle(t, id) {
  const { game, D } = t, W = game.world, e = W.dungeon.ents[id], l = mod(game, 'dungeon').pz.lanterns.find((q) => q.e.id === id).glass, c = W.dungeon.rooms.find((r) => r.id === e.room).centre, d = Math.hypot(c.x - l.x, c.z - l.z);
  go(t, ...[l.x + ((c.x - l.x) / d) * 1.2, l.z + ((c.z - l.z) / d) * 1.2].map((v) => (v - 1 - MARGIN + W.half) / TILE));
  useAt(t, id, 0, 'Kindle · Lantern');
  return D.dungeon.state().lanterns[id];
}
const objective = (t) => { const g = t.game; return hudObjective(g.S, g.realms.id, { W: g.world, npcs: g.npcs, way: (id) => wayTo(g.world, g.S, id, g.player.pos) }); };
/** Puddle's Grotto by its door, the story as far as `save` says */
async function down(t, more = {}) {
  const { game, D } = t;
  Object.assign(game.S.flags, { 'ss07.peeked': true }, more.flags || {}); game.S.quests['ss-07'] = more.step ?? 1;
  if (more.lit) game.S.dungeons[ID] = { open: { 'g1:g1': true }, lit: Object.fromEntries(more.lit.map((l) => [l, true])) };
  await D.realm(ID); await settle(t); calm(t);
}

export const grottoTests = [
  ['Puddle: before the Lantern the well is as it always was, by day and by night (S-077)', async (t) => {
    const { game, D } = t;
    // (Wenna is awake: before that, a night by the well may begin her own scene, I.6)
    await start(t, { after: false, flags: { bloomDusk: true, nellHome: true, wennaAwake: true, 'scene:i6-wenna-wakes': true } });
    try {
      for (const [hour, view] of [[12, 'fp'], [23, 'fp'], [12, 'tp']]) {
        calm(t, hour); D.setView(view, { instant: true });
        const w = atWell(t), f = mod(game, 'wp9-world').frog;
        t.eq(JSON.stringify(use(t, 'Peek · Well')), JSON.stringify(w.lines), `${view} at ${hour}: its two lines`);
        t.ok(f.who.visible && !D.grotto().home.rope && !D.grotto().home.gold, 'the frog at home, no rope, no gold', D.grotto());
      }
      await hearing(t, async (heard) => {
        let rings = 0;
        for (let i = 0; i < 1500; i++) { t.frames(1); if (D.grotto().home.ring) rings++; }
        t.ok(rings === 0 && !heard.includes('plip'), '25 s beside it: no plip, no ring', [rings, heard]);
      });
      t.ok(stepOf(game.S, 'ss-07') === undefined && game.S.flags['ss07.peeked'] === undefined, 'and no story begun');
    } finally { await done(t); }
  }],
  ['Puddle: his whole story on foot by day: the Peek, the rope, four lanterns, the stones, the pad, the croak; 30 gems once, and light (S-077)', async (t) => {
    const { game, D } = t;
    await start(t);
    try {
      const S = game.S, coins = S.coins, petals = JSON.stringify(S.collect.petal), D2 = () => S.dungeons[ID] || {};
      atWell(t, -0.4);
      t.eq(String(use(t, 'Peek · Well')), 'Puddle waves. Then he points down, very seriously.', 'the first Peek');
      t.ok(stepOf(S, 'ss-07') === 1 && S.flags.track === 107 && S.flags['ss07.peeked'] === true, 'the story has begun, and is the one on the line', S.quests);
      t.ok(feed(game).some((l) => l.includes('New in the Field Notes: Puddle\'s Grotto')), 'the feed says so', feed(game));
      t.ok(store.get(SAVE_KEY).quests['ss-07'] === 1, 'and the save');
      t.eq(objective(t).text, 'Light Puddle\'s grotto (0/4)', 'the objective');
      t.eq(summary(t), text('side.ss07.open'), 'the Field Notes have Hoot\'s paper on the wave');
      t.ok(D.grotto().home.rope, 'the bucket rope hangs in the well');
      atWell(t, -0.75, 1.6);
      t.eq(label(game), 'Peek · Well', 'who looks down into it can still Peek');
      atWell(t, -0.1);
      t.eq(label(game), 'Enter · The well', 'else it is the way down');
      t.press('interact'); t.frames(1); await settle(t);
      if (!t.eq(game.realms.id, ID, 'down in the grotto')) return;
      calm(t);
      t.ok(game.darkRoom && game.lantern.on, 'it is dark, and the Lantern is up by itself');
      // the curtain: shut from afar, open for good once the light is near
      const door = () => D.dungeon.state().doors['g1:g1'];
      t.eq(door(), false, 'the glowbuds sleep');
      go(t, 4, 3, 0.5); t.eq(door(), false, '4 m off: still');
      go(t, 4, 4, 0.8); t.ok(until(t, door, 60) >= 0 && D2().open['g1:g1'] === true, 'the Lantern 3 m off: awake, for good', D2());
      // the four lanterns: the count, the light that stays
      t.ok(kindle(t, 'g1:l1') && S.flags['ss07.lamps'] === 1 && objective(t).text.includes('(1/4)'), 'one', S.flags['ss07.lamps']);
      t.ok(game.darkRoom, 'one is not enough');
      t.ok(kindle(t, 'g1:l2') && S.flags['ss07.lamps'] === 2, 'two');
      t.frames(60);
      t.ok(!game.darkRoom && game.roomDark === 0 && !game.lantern.on, 'the landing is dark no more, and the Lantern goes down');
      go(t, 4, 4); go(t, 4, 7, 0.5);
      t.ok(room(game) === 'g2' && game.darkRoom && game.lantern.on, 'by the pond it is dark again');
      t.ok(until(t, () => game.enemies.filter((e) => e.type === 'dimling' && e.alive).length === 2, 60) >= 0 && game.enemies.length === 2, 'two Dimlings over the pond', game.enemies.map((e) => e.type));
      t.ok(kindle(t, 'g2:l1') && S.flags['ss07.lamps'] === 3 && D.dungeon.state().bridges['g2:stones'] === 0, 'three: the stones are too shy yet');
      t.ok(kindle(t, 'g2:l2'), 'four');
      const up = until(t, () => D.dungeon.state().bridges['g2:stones'] === 1, 90);
      t.ok(up >= 0 && up <= 40, `the shy stones are up within 0.6 s of it (${up} steps)`);
      t.ok(stepOf(S, 'ss-07') === 2 && S.flags['ss07.lamps'] === 4, 'the grotto is lit: on to the pad', S.quests['ss-07']);
      // over the stones to the pad
      const dry = mod(game, 'dungeon').falls;
      go(t, 4, 8); t.ok(go(t, 4, 11, 0.5) && room(game) === 'g2' && mod(game, 'dungeon').falls === dry, 'over the stones, dry');
      go(t, 1.7, 11);
      const got = useAt(t, 'g2:i1', 0.1, 'Pick up · Lily pad');
      t.ok(got && got[0] === 'You found Puddle\'s lily pad!' && S.items.lily_pad === 1 && D2().open['g2:i1'] === true && stepOf(S, 'ss-07') === 3, 'his lily pad', [got, S.items, S.quests['ss-07']]);
      t.frames(20); D.look(-Math.PI / 2, -0.6); t.frames(3);
      t.eq(label(game), null, 'and there is only one');
      // Puddle
      go(t, 4, 12); go(t, 4, 15, 0.4);
      const said = useAt(t, 'g3:n1', 0.45, 'Give · Lily pad');
      t.eq(JSON.stringify(said), JSON.stringify(['puddle.1', 'puddle.2', 'puddle.3'].map((k) => text('side.ss07.' + k))), 'they have not met: he says hello first, then he has his pad, and croaks');
      t.ok(stepOf(S, 'ss-07') === 'done' && S.coins === coins + 30 && !S.items.lily_pad && S.flags['ss07.done'] === true, 'done: 30 gems, and he has his pad', [S.coins - coins, S.items]);
      t.ok(feed(game).some((l) => l.includes('Side story done: Puddle\'s Grotto')) && feed(game).some((l) => l.includes('+30 gems')), 'the feed says both', feed(game));
      t.ok(store.get(SAVE_KEY).quests['ss-07'] === 'done' && store.get(SAVE_KEY).coins === coins + 30, 'and the save');
      t.eq(JSON.stringify(S.collect.petal), petals, 'no heart petal anywhere (R6)');
      // the mark, within 10 s
      const lit = until(t, () => D.grotto().cave.shaft === 1, 600);
      t.ok(lit >= 0 && D.grotto().cave.pad && !game.darkRoom, `a shaft of light over him on his pad, after ${(lit / 60).toFixed(1)} s, and the pool is dark no more`, D.grotto());
      t.ok(LAMPS.every((l) => D.dungeon.state().lanterns[l]), 'the four lanterns lit');
      t.eq(String(useAt(t, 'g3:n1', 0.45, 'Talk · Puddle')), text('side.ss07.puddle.4'), 'what he says from now on');
      t.eq(S.coins, coins + 30, 'and pays no more');
      t.eq(summary(t), text('side.ss07.done'), 'and Hoot\'s paper is on the croak now');
      go(t, 2, 15); go(t, 2, 18); go(t, 3.4, 18, 0.3);
      t.eq(String(useAt(t, 'g3:o1', 0.2, 'Look · Puddle\'s treasure box')), text('home.grotto.box'), 'his treasures');
      // up the rope
      D.teleport(...at(game.world, 4, 2), NORTH, 0); t.frames(4);
      t.eq(label(game), 'Climb · Bucket rope', 'the way up');
      t.press('interact'); t.frames(1); await settle(t);
      if (!t.eq(game.realms.id, 'home', 'up again')) return;
      const p = game.player.pos, w = game.world.spawns.well;
      t.ok(Math.hypot(p.x - w.x, p.z - w.z) < 0.5, 'by the well', [p.x, p.z]);
      calm(t); atWell(t, -0.75, 1.6);
      t.eq(String(use(t, 'Peek · Well')), text('side.ss07.peek.done'), 'he waves twice');
      t.ok(mod(game, 'wp9-world').frog.waveT > 0, 'and does');
      // his uncle, once
      const r = game.npcs.find((n) => n.id === 'ribbit'), news = text('side.ss07.ribbit.1'), heard = [];
      for (let i = 0; i < 3; i++) { D.teleport(r.pos.x + Math.sin(r.facing) * 1.5, r.pos.z + Math.cos(r.facing) * 1.5, r.facing + Math.PI, 0); t.frames(5); heard.push(...(use(t, 'Talk · Mayor Ribbit') || [])); await t.wait(130); }
      t.ok(heard.filter((l) => l === news).length === 1 && heard.length > 3, 'Mayor Ribbit has heard, and says so once', heard);
      // down again: as he left it
      await D.realm(ID); await settle(t); t.frames(3);
      t.ok(!game.darkRoom && D.grotto().cave.shaft === 1 && D.grotto().cave.pad && D.dungeon.state().bridges['g2:stones'] === 1, 'and on the next visit it is all there from the start', D.grotto());
    } finally { await done(t); }
  }],
  ['Puddle: by night the pad in the well is empty; a plip and its ring say where to look; once he has his own the water glows gold (S-077)', async (t) => {
    const { game, D } = t;
    await start(t, { hour: 22 });
    try {
      const S = game.S, f = mod(game, 'wp9-world').frog;
      atWell(t, -0.4);
      t.ok(!f.who.visible && !f.arm.visible && f.g.visible && D.grotto().home.away, 'nobody on the lily pad');
      await hearing(t, async (heard) => {
        const plips = () => heard.filter((k) => k === 'plip').length;
        const rings = until(t, () => D.grotto().home.ring, 400);
        t.ok(rings >= 0 && plips() === 1, `a ring opens on the water with the plip (after ${rings} steps)`, heard);
        until(t, () => !D.grotto().home.ring, 200);
        const next = until(t, () => D.grotto().home.ring || plips() > 1, 1500);
        t.ok(next > 1000 && next < 1200 && D.grotto().home.ring && plips() === 2, `and again every 20 s, both (${next} steps after it had gone)`, heard);
      });
      t.eq(String(use(t, 'Peek · Well')), 'The lily pad is empty. A tiny light glows far below.', 'the Peek by night');
      t.ok(stepOf(S, 'ss-07') === 1 && D.grotto().home.rope, 'begins the story as well: the rope is there');
      t.ok(!D.grotto().home.gold, 'no gold yet');
      D.setTime(12); t.frames(3);
      t.ok(f.who.visible, 'by day he is up here');
      S.flags['ss07.done'] = true; S.quests['ss-07'] = 'done';
      D.setTime(22); t.frames(5);
      t.ok(f.who.visible && D.grotto().home.gold > 0.5, 'done: he is there by night too, and the water glows', D.grotto());
      // … and is gold in the picture: more red than green, and little blue (over blue water a thin gold is a pale green)
      const w = game.world.interact.find((o) => o.kind === 'well'), y = mod(game, 'grotto').home.y, drawn = {};
      for (const hour of [22, 0.5]) for (const view of ['fp', 'tp']) for (const up of [true, false]) {
        const a = 2.6, [sx, sz] = [Math.sin(a), Math.cos(a)];
        D.setTime(hour); D.setView(view, { instant: true }); D.teleport(w.x - sx * 1.7, w.z - sz * 1.7, a, view === 'tp' ? -0.75 : -0.55); D.lantern(up); t.frames(60);
        // (four spots on the water behind the frog and beside him, as he looks at it: [further off, to the side])
        const key = `${view} at ${hour}, the Lantern ${up ? 'up' : 'down'}`, c = (drawn[key] = colours(t, [[0.5, -0.4], [0.5, 0.4], [0.3, 0.4], [0.65, 0.2]].map(([f, s]) => [w.x + sx * f - sz * s, y, w.z + sz * f + sx * s])));
        t.ok(c.every(([r, g, b]) => r > g + 10 && g > b + 40), key + ': gold', c);
      }
      t.note('the water', drawn);
      D.lantern(false); D.setView('fp', { instant: true });
      D.setTime(12); t.frames(5);
      t.eq(D.grotto().home.gold, 0, 'by day it does not');
    } finally { await done(t); }
  }],
  ['Puddle: the pond: in with a splash, out at the north door, unhurt; no hop crosses it; the solver and the game agree (S-077)', async (t) => {
    const { game, D } = t;
    await start(t);
    try {
      await down(t, { lit: ['g1:l1', 'g1:l2'] });
      const M = mod(game, 'dungeon'), hp = game.S.hp, W = game.world, door = W.dungeon.rooms[1].back, p = game.player.pos;
      for (const col of [2, 4]) for (const hop of [false, true]) {
        const falls = M.falls;
        D.god(false);
        D.teleport(...at(W, col, 8), SOUTH, 0); t.frames(3);
        const edge = at(W, col, 9)[1] - 1;
        D.move(0, 1); if (hop) { until(t, () => p.z > edge - 0.15, 120); t.hold('jump'); t.frames(14); t.release('jump'); }
        const n = until(t, () => M.falls > falls, 120);
        D.move(0, 0);
        t.ok(n >= 0, `column ${col}, ${hop ? 'running with a hop' : 'walking'}: into the water`);
        until(t, () => !game.trans && !M.fading, 200); t.frames(3);
        t.ok(Math.hypot(p.x - door.x, p.z - door.z) < 0.1 && game.S.hp === hp && Math.abs(p.y) < 0.05, 'out at the north door, unhurt', [p.x, p.y, p.z, game.S.hp]);
        t.ok(Math.abs(game.view.yaw) < 0.05, 'looking at the pond', game.view.yaw);
      }
      D.god(true);
      const r = await D.dungeon.solve(ID);
      t.ok(r.ok, 'the solver\'s own way through, played: both see the same after every step', r.bad);
      t.note('steps', r.n);
    } finally { t.D.god(true); await done(t); }
  }],
  ['Puddle: Save & Quit with three lanterns lit and the pad in hand: all of it is kept, and he asks for the last light first (S-077)', async (t) => {
    const { game, D } = t;
    await start(t);
    try {
      await down(t, { lit: ['g1:l1', 'g2:l1', 'g2:l2'], flags: { 'ss07.lamps': 3 } });
      D.teleport(...at(game.world, 2, 11), -Math.PI / 2, -0.4); t.frames(6);
      useAt(t, 'g2:i1', 0.1, 'Pick up · Lily pad');
      t.eq(stepOf(game.S, 'ss-07'), 1, 'the pad found, the light still to come');
      game.saveAndQuit(); until(t, () => game.state === 'title', 400);
      D.loadSave(store.get(SAVE_KEY)); await settle(t); calm(t);
      const S = game.S;
      t.ok(game.realms.id === ID && S.items.lily_pad === 1 && S.flags['ss07.lamps'] === 3 && D.dungeon.state().bridges['g2:stones'] === 1, 'Continue: still down there, the pad, three lanterns, the stones up', [game.realms.id, S.items, S.flags['ss07.lamps']]);
      D.teleport(...at(game.world, 4, 15), SOUTH, -0.2); t.frames(5);
      t.eq(JSON.stringify(useAt(t, 'g3:n1', 0.45, 'Talk · Puddle')), JSON.stringify(['puddle.1', 'puddle.2', 'puddle.pad'].map((k) => text('side.ss07.' + k))), 'his hello, and he would like some light first');
      t.ok(S.items.lily_pad === 1 && !S.flags['ss07.done'], 'and Pip keeps the pad till then');
      D.teleport(...at(game.world, 5, 3), 0, 0); t.frames(3);
      t.ok(kindle(t, 'g1:l2') && stepOf(S, 'ss-07') === 3, 'the last one: now he can have it', S.quests['ss-07']);
      D.teleport(...at(game.world, 4, 15), SOUTH, -0.2); t.frames(5);
      t.eq(String(useAt(t, 'g3:n1', 0.45, 'Give · Lily pad')), text('side.ss07.puddle.3'), 'no second hello');
      t.eq(stepOf(S, 'ss-07'), 'done', 'done');
    } finally { await done(t); }
  }],
  ['Puddle: two Dimlings in the pond\'s room and nobody anywhere else; lit, they poof (S-077)', async (t) => {
    const { game, D } = t;
    await start(t);
    try {
      await down(t, { lit: ['g1:l1', 'g1:l2'] });
      const seen = {};
      const watch = (col, row, id, n) => { D.teleport(...at(game.world, col, row), SOUTH, 0); D.freezeAI(false); for (let i = 0; i < n; i++) { t.frames(1); for (const e of game.enemies) if (e.alive) (seen[id] = seen[id] || new Set()).add(e.type); } D.freezeAI(true); t.eq(room(game), id, 'in ' + id); };
      watch(4, 3, 'g1', 600); watch(4, 15, 'g3', 600);
      t.eq(JSON.stringify(seen), '{}', 'ten seconds in each of his rooms: nobody');
      watch(4, 7, 'g2', 60);
      t.ok(game.enemies.length === 2 && [...seen.g2].join() === 'dimling', 'by the pond the two', game.enemies.map((e) => e.type));
      const W = game.world;
      t.ok(game.enemies.every((e) => W.dungeon.rooms[W.roomAt(e.pos.x, e.pos.z)]?.id === 'g2'), 'and they keep to it');
      for (const e of [...game.enemies]) { D.light(e.pos.x, e.pos.z, 3); t.frames(2); t.eq(e.hit(99, game.player.pos.x, game.player.pos.z), 'dead', 'in the light a hit counts'); t.frames(2); }
      D.light.clear();
      t.ok(until(t, () => D.dungeon.waves().cleared.includes('g2'), 200) >= 0, 'lit, they poof, and the pond is quiet', D.dungeon.waves());
      watch(4, 12, 'g2', 300);
      t.eq(game.enemies.filter((e) => e.alive).length, 0, 'for the rest of the visit');
    } finally { t.D.light.clear(); await done(t); }
  }],
  ['Puddle: a frog of 12 cm is found by a level look, and the camera of a talk dips to him, on a phone too (S-077)', async (t) => {
    const { game, D, view } = t;
    await start(t);
    try {
      await down(t, { lit: LAMPS, flags: { 'ss07.lamps': 4 } });
      const who = game.npcs.find((n) => n.id === 'puddle');
      if (!t.ok(!!who && who.height === 0.12, 'he is there, 12 cm tall', who && who.height)) return;
      t.near(who.pos.y + who.height, 0.5, 0.05, 'his face half a metre up, on his stool');
      const spot = (v) => { const q = v.clone().project(game.camera); return [+q.x.toFixed(2), +q.y.toFixed(2)]; }, V = who.pos.clone();
      for (const mode of ['fp', 'tp']) for (const [w, h] of [[1280, 720], [390, 844]]) for (const near of [false, true]) {
        D.setView(mode, { instant: true }); view.onResize(w, h);
        const n = `${mode} ${w}x${h}${near ? ', right up to him' : ''}`, p = game.player.pos;
        D.teleport(...at(game.world, 4, 15), SOUTH, mode === 'fp' ? 0 : -0.12); t.frames(5);
        if (near) { D.move(0, 1); t.frames(90); D.move(0, 0); t.frames(10); const d = Math.hypot(who.pos.x - p.x, who.pos.z - p.z); t.ok(d < 0.8, n + ': as near as he gets on foot', d); }
        t.eq(label(game), 'Talk · Puddle', n + ': a level look finds him');
        t.press('interact'); t.frames(90);
        const face = spot(V.copy(who.pos).setY(who.pos.y + 0.1)), top = spot(V.copy(who.pos).setY(who.pos.y + who.height)), foot = spot(V.copy(who.pos)), tall = (top[1] - foot[1]) / 2;
        t.ok(Math.abs(face[0]) < 0.8 && face[1] > -0.35 && face[1] < 0.75, n + ': his face in the picture, over the box', face);
        t.ok(tall > (mode === 'fp' ? 0.055 : 0.025), `${n}: large enough to see (${(tall * 100).toFixed(1)} % of the height)`);
        if (mode === 'tp' && w > h) { const pip = spot(V.copy(p).setY(p.y + 0.8)); t.ok(view.bodyVisible && Math.abs(pip[0]) < 0.95 && Math.abs(pip[1]) < 0.95, n + ': Pip too', pip); }
        if (mode === 'tp' && w < h) {   // (an upright phone's picture is Puddle's alone: Pip may stand right before the camera)
          t.ok(!view.bodyVisible, n + ': and nothing of Pip before him', view.bodyFade);
          view.onResize(h, w); t.frames(3); t.ok(view.bodyVisible, n + ': the phone turned on its side: Pip is there');
          view.onResize(w, h); t.frames(3); t.ok(!view.bodyVisible, n + ': and back');
        }
        t.dlgDone(); t.frames(60);
        const eye = view.bodyOut ? null : game.camera.position.y - game.player.pos.y;
        if (eye !== null) t.ok(eye > 0.85, n + ': and up again after it', eye);
        else t.ok(view.bodyVisible && view.bodyFade > 0.9, n + ': and Pip is there again after it', view.bodyFade);
      }
    } finally { view.onResize(innerWidth, innerHeight); await done(t); }
  }],
];
