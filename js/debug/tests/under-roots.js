// The `dungeons` in-page suite's tests of Under the Roots (S-059, S-060; js/realms/dungeons/under_roots.js), registered by
// js/debug/tests/dungeons.js.
//   rooms 1-5 by real inputs   from `entry` on foot, no warp: the sign, the hop onto the raised root and the crystal, the two
//                     lanterns and the bud, the Jelly Slimes, the map, the block pushed onto its plate, the key, the locked
//                     door, both crystals over the trench (hopped there and back), the gem chest and the Lantern; every sound
//                     echoes in r4 and nowhere else; the hints change as he goes
//   its echo          G.audio renders a sound in r4's echo: a copy 0.25 s later, 8 dB down; none left behind by the title,
//                     home or a dizzy wake-up at the entrance
//   Dozy Bats         asleep on their roosts, head down, until Pip comes near; then they turn over and fly at their height
//   a held block      pushed while the room's wave is about, it stays, and Pip is told why once
//   the trench        a hop across from a run, early and late; a walk off the edge puts him back
//   the stair         Use on the Nook's open stair and on the way back up; a way out marked `done` (S-060's root lift)
//   rooms 6-9 by real inputs   with the Lantern in hand, on foot from the Bud Chamber: Kindle on the bud, the three Dimlings and the
//                     key they leave, both chests, the locked door, the Glow Pit's Dimlings, its four lanterns (two of them over a
//                     hop and back), the bridge that grows, the Root Key, the boss door, the grates; r8:D1 opened for the boss
//                     (S-061a), the heartwood, and the root lift up to the Nook, which finishes the dungeon
//   the dark rooms    r6 from both its buds and r7 from its door, in both cameras: mean luminance ≥ 0.10 with the Lantern down,
//                     more with it up; from r7's door a lit island lantern stands out from an unlit one
//   the bridge        a pit before and as it rises, for whoever is over it too; a quit half way up keeps it; a visit home and back;
//                     no new shader program as it and the rest of r6-r9 first come into view
//   the pit's width   no roll or run with a hop takes him from an island to the west bank; the hop to the island works from both
import { TILE, MARGIN } from '../../realms/dungeon-compile.js';
import { store } from '../../core.js';
import { SAVE_KEY } from '../../data.js';
import { EV } from '../../events.js';
import { t as text } from '../../text/index.js';

const ID = 'under_roots';
const mod = (game) => game.modules.find((m) => m && m.name === 'dungeon');
const until = (t, cond, max) => { for (let i = 0; i < max; i++) { if (cond()) return i; t.frames(1); } return cond() ? max : -1; };
/** the centre of map tile (col, row) in world metres */
const at = (W, col, row) => [col * TILE + 1 + MARGIN - W.half, row * TILE + 1 + MARGIN - W.half];
/** a first visit: nothing of it in the save, Pip at its entrance by day with his sword only → its World, or null */
async function enter(t) {
  const { game, D } = t, S = game.S;
  if (game.realms.id === ID) await D.realm('home');
  delete S.dungeons[ID];
  for (const k of Object.keys(S.chests)) if (k.startsWith(ID + ':')) delete S.chests[k];
  delete S.items.lantern; delete S.flags.equip; delete S.abilities.lantern;
  const r = await D.realm(ID);
  if (!t.ok(r && r.ok !== false && game.realms.id === ID, `entered ${ID}`, r)) return null;
  t.frames(2);
  return game.world;
}
/** Pip runs to tile (col, row), looking where he goes → did he get there (within `near` m)? A solid corner in the way is the
 *  route's to avoid: he never warps */
function go(t, col, row, near = 0.3, max = 420) {
  const { game, D } = t, p = game.player.pos, [x, z] = at(game.world, col, row);
  const n = until(t, () => {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < near || game.ui.dlg) return true;   // (a dialogue on the way: a key picked up)
    D.look(Math.atan2(dx, dz), 0); D.move(0, Math.min(1, 0.35 + d));
    return false;
  }, max);
  D.move(0, 0); t.frames(3);
  return n >= 0;
}
/** Pip turns to look at entity e, a little down or up as its height asks */
function face(t, e, up = 0.6) {
  const { game, D } = t, p = game.player.pos;
  D.look(Math.atan2(e.x - p.x, e.z - p.z), Math.atan2(e.y + up - (p.y + 1), Math.hypot(e.x - p.x, e.z - p.z)));
  t.frames(3);
}
/** forward along `yaw`, and a hop once `ready()` holds → ≥ 0 when `done()` holds as he lands, else -1 */
function hop(t, yaw, ready, done, max = 240) {
  const { game, D } = t;
  D.look(yaw, 0); D.move(0, 1);
  if (until(t, ready, max) < 0) { D.move(0, 0); return -1; }
  t.hold('jump'); t.frames(14); t.release('jump');   // (held to its top: a tap is a lower hop)
  const n = until(t, () => game.player.grounded, 90);
  D.move(0, 0); t.frames(3);
  return done() ? n : -1;
}
/** one swing, to its end (a press within 120 ms of a dialogue closing never swings) */
async function swing(t) { await t.wait(130); t.press('attack'); t.frames(30); }
const label = (game) => (game.target ? game.target.label : null);
/** the realm swap (and a dialogue it opens) is over */
async function settle(t, max = 20000) {
  const { game } = t;
  for (let i = 0; i < max && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(0); }
  t.frames(3);
}
/** the frame as drawn now: { mean: its mean luminance (0-1), at(o): the luminance round world point o (a 5 × 5 px patch), or null
 *  when it is off the screen } */
function lumaOf(t) {
  const { game } = t, el = game.renderer.domElement, c = document.createElement('canvas');
  t.frames(1, { draw: true });
  c.width = 64; c.height = 36;
  const read = (x, w, h) => { const d = x.getImageData(0, 0, w, h).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; return n / (d.length / 4); };
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(el, 0, 0, 64, 36);
  const mean = read(x, 64, 36), full = document.createElement('canvas');
  full.width = el.width; full.height = el.height;
  const f = full.getContext('2d', { willReadFrequently: true });
  f.drawImage(el, 0, 0);
  return { mean, at: (o) => {
    const v = new t.THREE.Vector3(o.x, o.y, o.z).project(game.camera), px = Math.round(((v.x + 1) / 2) * el.width), py = Math.round(((1 - v.y) / 2) * el.height);
    if (v.z > 1 || px < 3 || py < 3 || px > el.width - 3 || py > el.height - 3) return null;
    const d = f.getImageData(px - 2, py - 2, 5, 5).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) n += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    return n / 25;
  } };
}

const tests = [
  ['Under the Roots, rooms 1-5 by real inputs: from the entrance to the Glowbud Lantern on foot; the echo is on in r4 only', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    const E = W.dungeon.ents, P = mod(game).pz, S = game.S, p = game.player.pos, N = Math.PI, SOUTH = 0, EAST = Math.PI / 2, WEST = -Math.PI / 2;
    const door = (id) => P.doors.find((d) => d.e.id === id), lit = (id) => D.dungeon.state().lanterns[id], room = () => D.dungeon.info().room;
    const hint = (l = 1) => D.hint(undefined, l), z = (row) => at(W, 0, row)[1];
    const beat = () => { until(t, () => !!game.ui.dlg, 60); const l = game.ui.dlg ? game.ui.dlg.lines.map(String) : null; t.dlgDone(); t.frames(3); return l; };
    const A = t.G.audio, seen = {}, frames = t.frames;
    t.frames = (n = 1, o) => { for (let i = 0; i < n; i++) { frames(1, o); const r = room(); (seen[r] || (seen[r] = new Set())).add(JSON.stringify(A.info().echo)); } };
    D.freezeAI(false);
    try {
      t.eq(room(), 'r1', 'he arrives in the Root Stair');
      if (A.beds.includes(ID)) { until(t, () => A.info().bed === ID, 120); t.eq(`${A.info().bed} ${A.track()}`, `${ID} ${ID}`, 'its bed and its track'); }
      const mini = (col, row) => game.ui.minimap.mapImg.getContext('2d').getImageData(...at(W, col, row).map((v) => Math.floor(v + W.half)), 1, 1).data[3];
      t.eq([mini(15, 4), mini(15, 13)].join(), '255,0', 'the minimap: this room, not the next');
      t.eq(hint().id, 'ht.under_roots.1.n', 'the first hint');
      // the sign
      t.ok(go(t, 13, 2), 'to the sign'); D.look(SOUTH, 0); t.frames(3);
      t.eq(label(game), 'Read · Sign', 'its prompt');
      t.press('interact'); t.eq((beat() || [])[0], text('home.ur.sign.1'), 'what it says');
      // the Drip Hall: onto the raised root, and the crystal
      t.ok(go(t, 15, 4) && go(t, 15, 9), 'through the arch'); t.eq(room(), 'r2', 'the Drip Hall');
      t.eq([mini(15, 10), mini(5, 12)].join(), '255,0', 'the minimap: now this one too');
      D.look(SOUTH, 0); D.move(0, 1); t.frames(90); D.move(0, 0);
      t.ok(p.y < 0.05 && p.z < z(10) + 0.2, `walking does not take him up the root (z ${p.z.toFixed(2)})`);
      await t.wait(130);   // (the sign's dialogue: a press within 120 ms of its end is dropped, and a fast page is here before that)
      t.ok(hop(t, SOUTH, () => true, () => p.y > 0.55) >= 0, `a hop does (y ${p.y.toFixed(2)})`);
      t.ok(go(t, 15, 11.1, 0.2), 'before the crystal'); face(t, E['r2:s1']);
      t.ok(!lit('r2:l1') && !lit('r2:l2') && !door('r3:g1').open, 'both lanterns dark, the bud shut');
      await swing(t);
      t.ok(lit('r2:l1') && lit('r2:l2'), 'the crystal lights both lanterns');
      t.ok(until(t, () => door('r3:g1').k === 1, 90) >= 0, 'and the bud opens');
      t.eq(hint().id, 'ht.under_roots.2.n', 'the second hint');
      // the Rolled Tunnel
      t.ok(go(t, 12.4, 11) && go(t, 12, 12) && go(t, 8, 12), 'through the bud'); t.eq(room(), 'r3', 'the Rolled Tunnel');
      t.eq(D.dungeon.waves().live.r3 && D.dungeon.waves().live.r3.alive, 2, 'two Jelly Slimes');
      for (let k = 0; k < 40 && !D.dungeon.waves().cleared.includes('r3'); k++) {
        const e = game.enemies.filter((x) => x.homeRoom === mod(game).room && x.alive).sort((a, b) => a.dist() - b.dist())[0];
        if (!e) { t.frames(20); continue; }
        until(t, () => { D.look(Math.atan2(e.pos.x - p.x, e.pos.z - p.z), -0.25); D.move(0, e.dist() > 1.3 ? 1 : 0); return !e.alive || e.dist() < 1.4; }, 240);
        D.move(0, 0); await swing(t);
      }
      t.ok(D.dungeon.waves().cleared.includes('r3'), 'poofed with the sword');
      t.ok(go(t, 3, 11) && go(t, 3, 10), 'to the map chest'); face(t, E['r3:&1'], 0.4);
      t.eq(label(game), 'Open · Chest', 'its prompt'); t.press('interact');
      t.ok((beat() || []).includes(text('ui.dungeon.get.map.1')) && S.dungeons[ID].map === true, 'the dungeon map');
      t.eq(mini(25, 20), 255, 'every room on the minimap');
      t.ok(go(t, 4, 9.4), 'behind the block'); D.look(SOUTH, 0); D.move(0, 1);
      const n = until(t, () => D.dungeon.state().plates['r3:P1'], 600); D.move(0, 0); t.frames(3);
      t.ok(n >= 0, `walking south pushes it onto the plate in three (${n} frames)`, S.dungeons[ID].blocks);
      t.ok(go(t, 5, 12.6) && go(t, 6, 14), 'to the key');
      const got = beat();
      t.ok((got || []).includes(text('ui.dungeon.get.key.1')) && S.dungeons[ID].keys === 1, 'a small key', { got, at: [p.x, p.z], S: S.dungeons[ID] });
      t.ok(hint().id !== 'ht.under_roots.2.n', 'and the plate\'s hint is over');
      // the locked door
      t.ok(go(t, 8, 12) && go(t, 12, 12) && go(t, 12.5, 14.4) && go(t, 18, 14.4) && go(t, 19, 12), 'round the root to the locked door'); D.look(EAST, 0); t.frames(3);
      t.eq(label(game), 'Unlock · Door', 'its prompt'); t.press('interact');
      t.ok(until(t, () => door('r2:L1').k === 1, 90) >= 0 && S.dungeons[ID].keys === 0, 'the key opens it');
      // the Echo Gallery: a crystal on each side of the trench
      t.ok(go(t, 22, 12) && go(t, 25, 10.1) && go(t, 25, 9.7, 0.12), 'to the first crystal'); t.eq(room(), 'r4', 'the Echo Gallery'); face(t, E['r4:s1']);
      await swing(t);
      t.ok(lit('r4:l1') && lit('r4:l2') && !lit('r4:l3') && !door('r4:D1').open, 'it lights two of three; the door waits');
      const falls = D.dungeon.info().falls, over = (yaw, to) => hop(t, yaw, () => Math.abs(p.z - (yaw === SOUTH ? z(13) - 1 : z(13) + 1)) < 0.35, () => p.y > -0.05 && Math.abs(p.z - z(to)) < 2);
      t.ok(go(t, 25, 11) && over(SOUTH, 14) >= 0, 'over the trench');
      t.ok(go(t, 25.5, 14) && go(t, 26.35, 14, 0.12), 'to the second crystal'); face(t, E['r4:s2']); await swing(t);
      t.ok(lit('r4:l3') && until(t, () => door('r4:D1').k === 1, 90) >= 0, 'the third lantern opens the door');
      t.ok(go(t, 25, 14.4) && over(N, 12) >= 0, 'back over');
      t.ok(go(t, 28, 10) && go(t, 28.2, 9.4, 0.12), 'to the gem chest'); face(t, E['r4:c1'], 0.4);
      const gems = S.coins; t.ok(label(game) === 'Open · Chest', 'its prompt', { at: [p.x, p.y, p.z], tgt: label(game), dlg: !!game.ui.dlg, yaw: game.view.yaw }); t.press('interact'); t.frames(120); go(t, 28.2, 11); go(t, 27.4, 10); t.frames(60);
      t.ok(S.chests[ID + ':r4:c1'] === true && S.coins > gems, `its gems (${S.coins - gems})`);
      t.ok(go(t, 26, 11) && over(SOUTH, 14) >= 0 && D.dungeon.info().falls === falls, 'over again, and never once in it');
      t.ok(go(t, 26, 17), 'through the door'); t.eq(room(), 'r5', 'the Bud Chamber');
      t.ok(go(t, 25, 18) && go(t, 25, 19.2, 0.15), 'to the chest'); face(t, E['r5:$1'], 0.4);
      t.eq(label(game), 'Open · Chest', 'its prompt'); t.press('interact');
      const said = beat();
      t.ok((said || []).some((l) => l.includes('You got the Glowbud Lantern!')), 'the item-get', said);
      t.ok(S.items.lantern >= 1 && S.abilities.lantern === true && game.S.chests[ID + ':r5:$1'] === true, 'the Lantern is his', S.items);
      t.eq(D.dungeon.info().room, 'r5', 'still in r5');
    } finally { t.frames = frames; D.move(0, 0); }
    const echoes = Object.fromEntries(Object.keys(seen).sort().map((r) => [r, [...seen[r]].join(' ')]));
    t.eq(JSON.stringify(echoes), JSON.stringify({ r1: 'null', r2: 'null', r3: 'null', r4: '[0.25,-8]', r5: 'null' }), 'the echo, room by room');
  }],

  ['Under the Roots, the echo: a sound in r4 comes back once, 0.25 s later and about 8 dB quieter; the title, home and waking up dizzy leave none behind', async (t) => {
    const { game, D } = t, W = await enter(t), A = t.G.audio;
    if (!W) return;
    const render = (echo, win) => A.render('uiTick', { at: 0.2 }, { sec: 0.7, echo, win }), E = [0.25, -8];   // (played 0.2 s in: the graph's compressor settles first)
    const [dry, first, back, none] = await Promise.all([render(null, [0.2, 0.4]), render(E, [0.2, 0.4]), render(E, [0.45, 0.65]), render(null, [0.45, 0.65])]);
    if (t.ok(dry && back, 'rendered')) {
      t.note('dB', { dry: dry.peakDb, first: first.peakDb, back: back.peakDb, none: none.peakDb });
      t.near(first.peakDb, dry.peakDb, 0.5, 'the sound itself as ever');
      t.near(back.peakDb - first.peakDb, -8, 1, 'its copy');
      t.ok(none.peakDb < back.peakDb - 40, 'and none without the echo');
    }
    const echo = () => JSON.stringify(A.info().echo), on = '[0.25,-8]';
    const inR4 = () => { D.dungeon.warp('r4'); t.frames(3); t.eq(echo(), on, 'on in r4'); };
    inR4();
    game.S.hp = 1; D.god(false); D.down();
    until(t, () => game.player.state !== 'dizzy' && !game.trans, 600); t.frames(3);
    t.ok(D.dungeon.info().room === 'r1' && echo() === 'null', 'awake at the entrance, none');
    inR4();
    await D.realm('home'); t.frames(3);
    t.eq(echo(), 'null', 'none at home');
    await D.realm(ID); inR4();
    game.saveAndQuit();
    until(t, () => game.state === 'title', 200);
    t.eq(echo(), 'null', 'none at the title');
  }],

  ['Under the Roots, the Dozy Bats: asleep on their roosts until Pip comes near or hits one, then awake and flying', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    const [x, z] = at(W, 15, 9), W1 = [at(W, 12, 10), at(W, 18, 10)];
    D.teleport(x, z, 0, 0); D.freezeAI(false); t.frames(120);
    const B = game.enemies.filter((e) => e.type === 'bat').sort((a, b) => a.pos.x - b.pos.x);
    if (!t.eq(B.length, 2, 'two of them')) return;
    t.frames(1, { draw: true });
    B.forEach((e, i) => {
      t.ok(Math.hypot(e.pos.x - W1[i][0], e.pos.z - W1[i][1]) < 0.01 && Math.abs(e.altCur - 2.6) < 0.01, `bat ${i + 1} hangs at its tile, 2.6 m up`, [e.pos.x, e.altCur, e.pos.z]);
      t.ok(!e.noticed && Math.abs(e.root.rotation.z - Math.PI) < 0.01, 'asleep, head down');
    });
    t.ok(go(t, 12.4, 11), 'near the first'); t.frames(60);
    t.ok(B[0].noticed && B[0].roost == null && Math.abs(B[0].root.rotation.z) < 0.01 && B[0].altCur < 2.3, 'it wakes, turns over and flies lower', [B[0].noticed, B[0].altCur]);
    t.ok(!B[1].noticed && B[1].roost === 2.6, 'the other sleeps on');
    B[1].hit(0, x, z); t.frames(40);
    t.ok(B[1].noticed && B[1].roost == null, 'a hit wakes it');
  }],

  ['Under the Roots, a held block: with the Jelly Slimes about it stays put, and Pip is told why, once; with them gone it moves', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    D.dungeon.open('r3:g1'); D.dungeon.warp('r3'); t.frames(3);
    const toasts = [], toast = game.ui.toast, line = text('ui.dungeon.blockbusy'), block = () => JSON.stringify(D.dungeon.state().blocks['r3:b1']);
    const push = () => { const [x, z] = at(W, 4, 10); D.teleport(x, z + 0.4, 0, 0); t.frames(2); D.move(0, 1); t.frames(90); D.move(0, 0); t.frames(3); };
    game.ui.toast = function (m, ...r) { toasts.push(String(m)); return toast.call(this, m, ...r); };
    try {
      t.eq((D.dungeon.waves().live.r3 || {}).alive, 2, 'the wave is live');
      push(); push();
      t.eq(block(), '[4,11]', 'the block stays');
      t.eq(toasts.filter((m) => m === line).length, 1, 'said once');
      for (const e of game.enemies) { e.hp = 0; e.alive = false; }
      t.frames(3); push();
      t.ok(block() !== '[4,11]', 'and now it slides', block());
    } finally { game.ui.toast = toast; }
  }],

  ['Under the Roots, the trench: a hop from a run crosses it, late off the edge too; a walk off the edge puts him back unhurt', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    const [x] = at(W, 25, 12), edge = at(W, 25, 13)[1] - 1, p = game.player.pos, falls = () => D.dungeon.info().falls;
    const run = (off, held) => {
      D.teleport(x, edge - 3.5, 0, 0); t.frames(35); const f0 = falls(); D.move(0, 1);
      until(t, () => p.z >= edge + off, 120);
      if (held) { t.hold('jump'); t.frames(held); t.release('jump'); }
      until(t, () => falls() > f0 || (game.player.grounded && p.z > edge + 2), 90);
      const over = falls() === f0 && p.z > edge + 2;
      D.move(0, 0); until(t, () => !game.trans && !D.dungeon.info().fading, 200); t.frames(3);
      return over;
    };
    D.dungeon.warp('r4'); t.frames(3);
    t.eq([-0.35, -0.1, 0.2].map((o) => run(o, 14)).join(), 'true,true,true', 'a full hop 0.35 m before the edge, at it, and 0.2 m past it');
    t.eq([0.05, 0.2].map((o) => run(o, 6)).join(), 'true,true', 'a tap just past the edge');
    t.eq(run(-1.2, 14), false, 'from 1.2 m short it falls in');
    const hp = game.S.hp;
    t.eq(run(1, 0), false, 'and so does a walk');
    t.ok(p.z < edge && Math.abs(p.y) < 0.05 && game.S.hp === hp, 'he is back on the near side, unhurt', [p.z, p.y]);
  }],

  ['Under the Roots, the stair: with Wenna awake, down from the Nook and back up by Use; a way out marked `done` finishes the dungeon, unless the swap is refused', async (t) => {
    const { game, D } = t;
    const settle = async () => { for (let i = 0; i < 20000 && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(0); } t.frames(3); };
    D.flags.set('wennaAwake', true);
    try {
      await D.realm('nook', 'stair'); t.frames(3);
      D.look(-Math.PI / 2, -0.4); t.frames(3);
      t.eq(label(game), 'Enter · Under the Roots', 'the prompt at the open stair');
      t.press('interact'); t.frames(1); await settle();
      const W = game.world, sp = W.spawns.entry, p = game.player.pos;
      t.ok(game.realms.id === ID && Math.hypot(p.x - sp.x, p.z - sp.z) < 0.6, 'down at its entrance', game.realms.id);
      t.eq(game.realms.resident && game.realms.resident.realm, 'home', 'home still waits outside');
      D.look(Math.PI, 0); t.frames(3);
      t.eq(label(game), "Enter · Pip's Nook", 'the way back');
      const X = W.portals[0], done = () => !!(game.S.dungeons[ID] && game.S.dungeons[ID].done);
      delete game.S.dungeons[ID].done;
      X.done = true;
      t.press('jump'); t.frames(4);
      game.usePortal(X); t.frames(1);
      t.ok(!game.realms.busy && !done(), 'in mid-air: no swap, nothing finished');
      until(t, () => game.player.grounded, 60);
      t.press('interact'); t.frames(1);
      t.ok(game.realms.busy && done(), 'through it: finished as the swap begins');
      await settle();
      const s = game.world.spawns.stair;
      t.ok(game.realms.id === 'nook' && Math.hypot(p.x - s.x, p.z - s.z) < 0.1, 'up beside the well');
    } finally { D.flags.set('wennaAwake', null); if (game.S.dungeons[ID]) delete game.S.dungeons[ID].done; }
  }],

  ['Under the Roots, rooms 6-9 by real inputs: with the Lantern from the Bud Chamber to the root lift on foot; the lift finishes the dungeon', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    const E = W.dungeon.ents, S = game.S, p = game.player.pos, N = Math.PI, SOUTH = 0, EAST = Math.PI / 2, WEST = -Math.PI / 2, my = () => S.dungeons[ID];
    const door = (id) => mod(game).pz.doors.find((d) => d.e.id === id), room = () => D.dungeon.info().room, st = () => D.dungeon.state(), X = (c) => at(W, c, 0)[0];
    const beat = () => { until(t, () => !!game.ui.dlg, 60); const l = game.ui.dlg ? game.ui.dlg.lines.map(String) : []; t.dlgDone(); t.frames(3); return l; };
    const seen = [], off = game.events.on(EV.PUZZLE, (e) => seen.push(`${e.id}:${e.on}`));
    /** Pip hunts what is left of his room's wave: the sword, the raised Lantern to see by */
    const hunt = async (id) => {
      for (let k = 0; k < 60 && !D.dungeon.waves().cleared.includes(id); k++) {
        const e = game.enemies.filter((x) => x.homeRoom === mod(game).room && x.alive).sort((a, b) => a.dist() - b.dist())[0];
        if (!e) { t.frames(20); continue; }
        until(t, () => { D.look(Math.atan2(e.pos.x - p.x, e.pos.z - p.z), -0.15); const over = W.hazard(p.x + Math.sin(game.view.yaw) * 1.2, p.z + Math.cos(game.view.yaw) * 1.2); D.move(0, e.dist() > 1.3 && !over ? 1 : 0); return !e.alive || e.dist() < 1.5; }, 420);
        D.move(0, 0); await swing(t);
      }
      return D.dungeon.waves().cleared.includes(id);
    };
    const kindle = (id) => { face(t, mod(game).pz.lanterns.find((l) => l.e.id === id).glass, 0); return label(game); };
    D.give('lantern'); D.flags.set('wennaAwake', true); D.freezeAI(false);
    for (const id of ['r3:g1', 'r2:L1', 'r4:D1']) D.dungeon.open(id);   // (the way he came)
    try {
      D.teleport(...at(W, 22.5, 20), WEST, 0); t.frames(3);
      // the dark run
      t.ok(go(t, 21.3, 20), 'before the bud'); D.look(WEST, 0); t.frames(3);
      t.eq(label(game), 'Kindle · Glowbud door', 'its prompt'); t.press('interact');
      t.ok(until(t, () => door('r6:g1').k === 1, 90) >= 0 && my().open['r6:g1'] === true, 'the bud opens for good');
      t.ok(!game.lantern.raised, 'the Lantern down in the light');
      t.ok(go(t, 18.6, 20), 'into the dark'); t.eq(room(), 'r6', 'the Dark Root Run'); t.frames(40);
      t.ok(game.lantern.on && game.roomDark === 1, 'the Lantern goes up by itself');
      t.eq((D.dungeon.waves().live.r6 || {}).alive, 3, 'three Dimlings');
      t.ok(!st().keys['r6:k1'] && !my().keys, 'no key yet');
      const heardKey = [], A0 = t.G.audio, sf0 = A0.sfx;
      A0.sfx = function (n, o) { if (n === 'sparkle' && o && Math.hypot(o.x - E['r6:k1'].x, o.z - E['r6:k1'].z) < 0.01) heardKey.push(n); return sf0.call(this, n, o); };
      try {
        t.ok(await hunt('r6'), 'poofed with the sword', D.dungeon.waves());
        t.ok(until(t, () => st().keys['r6:k1'] || my().keys > 0, 60) >= 0, 'and the key is there');
      } finally { A0.sfx = sf0; }
      t.eq(heardKey.length, 1, 'it chimes as it comes out');
      if (!my().keys) t.ok(go(t, 15, 19) && go(t, 15, 20), 'to it');
      t.ok(beat().includes(text('ui.dungeon.get.key.1')) && my().keys === 1, 'a small key');
      t.ok(go(t, 15, 19) && go(t, 11, 19) && go(t, 11, 17.9, 0.12), 'to the first chest'); face(t, E['r6:%1'], 0.4);
      t.eq(label(game), 'Open · Chest', 'its prompt'); t.press('interact'); beat();
      t.ok(my().compass === true, 'the Chime Stone');
      t.ok(go(t, 12, 19) && go(t, 19, 19) && go(t, 19, 17.9, 0.12), 'to the second'); face(t, E['r6:c1'], 0.4);
      const g0 = S.coins; t.eq(label(game), 'Open · Chest', 'its prompt'); t.press('interact'); t.frames(120); go(t, 18, 19); go(t, 19, 19.4); t.frames(60);
      t.ok(S.chests[ID + ':r6:c1'] === true && S.coins > g0, `its gems (${S.coins - g0})`);
      t.ok(go(t, 11, 19) && go(t, 11, 20), 'to the locked door'); D.look(WEST, 0); t.frames(3);
      t.eq(label(game), 'Unlock · Door', 'its prompt'); t.press('interact');
      t.ok(until(t, () => door('r7:L1').k === 1, 90) >= 0 && my().keys === 0, 'the key opens it');
      // the Glow Pit
      t.ok(go(t, 8.6, 20), 'through it'); t.eq(room(), 'r7', 'the Glow Pit'); t.frames(40);
      t.eq((D.dungeon.waves().live.r7 || {}).alive, 2, 'two Dimlings');
      t.eq(D.hint(undefined, 1).id, 'ht.under_roots.3.n', 'the third hint');
      t.ok(await hunt('r7'), 'they come over the pit to him, and poof', D.dungeon.waves());
      const falls = D.dungeon.info().falls, edge = X(7) - 1;
      const lamps = [['r7:l2', 9, 17], ['r7:l1', 5, 17], ['r7:l3', 5, 23], ['r7:l4', 9, 23]], heard = [], A = t.G.audio, sf = A.sfx;
      A.sfx = function (n, o) { heard.push(n); return sf.call(this, n, o); };
      try {
        for (const [i, [id, col, row]] of lamps.entries()) {
          const isle = col === 5, inner = row === 17 ? row + 0.2 : row - 0.2;
          if (isle) {
            t.ok(go(t, 8.4, inner, 0.15), `${id}: on the bank`);
            t.ok(hop(t, WEST, () => p.x <= edge + 0.15, () => p.y > -0.05 && p.x < X(5) + 1.3 && p.x > X(5) - 1) >= 0, `${id}: a hop onto its island`, [p.x - X(5), p.y]);
            t.ok(go(t, 5, inner, 0.25), `${id}: under it`);
          } else t.ok(go(t, 8, 20) && go(t, 8.6, inner), `${id}: under it`);
          t.eq(kindle(id), 'Kindle · Lantern', `${id}: its prompt`);
          t.eq(st().bridges['r7:bridge'], 0, `${i} lit: no bridge yet`);
          t.press('interact'); t.frames(2);
          t.ok(st().lanterns[id] && mod(game).view.veins.some((v) => v.id === 'r7:bridge' && v.sw.e.id === id && v.t > 0), `${id}: lit, a gold vein runs to where the bridge will be`);
          if (isle) t.ok(hop(t, EAST, () => p.x >= X(5) + 0.85, () => p.y > -0.05 && p.x > edge - 0.3) >= 0, `${id}: a hop back`, [p.x - edge, p.y]);
        }
        const k0 = st().bridges['r7:bridge'];
        t.ok(k0 > 0 && k0 < 0.2 && my().open['r7:bridge'] === true && store.get(SAVE_KEY).dungeons[ID].open['r7:bridge'] === true, 'the fourth: the bridge begins to grow, saved at once', k0);
        const nTo = until(t, () => st().bridges['r7:bridge'] === 1, 90);
        t.ok(nTo > 50 && nTo < 62, `in a second (${nTo} frames)`);
        t.eq(heard.filter((n) => n === 'bridge_rise').length, 1, 'with its sound, once');
      } finally { A.sfx = sf; }
      t.ok(D.hint(undefined, 1).id !== 'ht.under_roots.3.n', 'the hint is over');
      t.ok(go(t, 8, 20) && go(t, 2, 20) && p.y > -0.05 && D.dungeon.info().falls === falls, 'over it to the west bank, and never once in the pit', D.dungeon.info().falls - falls);
      t.ok(go(t, 2, 18) && go(t, 1.9, 18, 0.15), 'to the big chest'); face(t, E['r7:K1'], 0.4);
      t.eq(label(game), 'Open · Chest', 'its prompt'); t.press('interact'); beat();
      t.ok(my().bigKey === true, 'the Root Key');
      t.ok(go(t, 2, 21) && go(t, 1.9, 22, 0.15), 'to the gems'); face(t, E['r7:c1'], 0.4); const g1 = S.coins; t.press('interact'); t.frames(120); go(t, 2, 21); go(t, 2, 22.4); t.frames(60);
      t.ok(S.chests[ID + ':r7:c1'] === true && S.coins > g1, `its gems (${S.coins - g1})`);
      t.ok(go(t, 2, 23), 'to the big door'); D.look(SOUTH, 0); t.frames(3);
      t.eq(label(game), 'Unlock · Big door', 'its prompt'); t.press('interact');
      t.ok(until(t, () => door('r7:B1').k === 1, 150) >= 0, 'the Root Key opens it');
      // the hall: its grates are only floor to him
      t.ok(go(t, 2, 26) && go(t, 5, 29), 'into the hall and onto a grate'); t.eq(room(), 'r8', "Sir Rollo's hall"); t.frames(10);
      t.ok(p.y > -0.05 && !st().plates['r8:P1'] && !seen.some((q) => q.startsWith('r8:P1')), 'it does not move for him');
      game.dungeonPress('r8:P1', true); t.frames(2); const down = st().plates['r8:P1']; game.dungeonPress('r8:P1', null); t.frames(2);
      t.eq([down, st().plates['r8:P1'], seen.filter((q) => q.startsWith('r8:P1')).join()].join(' '), 'true false r8:P1:true,r8:P1:false', 'its boss can press it, and lets it up');
      t.ok(!door('r8:D1').open, 'the far door waits for him');
      D.dungeon.open('r8:D1');   // (S-061a's to do)
      t.ok(until(t, () => door('r8:D1').k === 1, 90) >= 0 && go(t, 19, 28) && go(t, 22, 28), 'through it'); t.eq(room(), 'r9', 'the Heartwood');
      t.ok(!go(t, 25, 28, 0.6, 90) && Math.hypot(p.x - E['r9:I1'].x, p.z - E['r9:I1'].z) < 2, 'the heart stands in his way');
      t.ok(go(t, 23, 26) && go(t, 27.5, 26) && go(t, 29, 28, 0.15), 'round it, to the lift'); D.look(EAST, 0); t.frames(3);
      t.eq(label(game), 'Use · Root Lift', 'its prompt');
      t.ok(!my().done, 'not done before'); t.press('interact'); t.frames(1); await settle(t);
      const sp = game.world.spawns.lift;
      t.ok(game.realms.id === 'nook' && Math.hypot(p.x - sp.x, p.z - sp.z) < 0.6, 'up in the Nook', [game.realms.id, p.x, p.z]);
      t.ok(S.dungeons[ID].done === true, 'and the dungeon is done');
    } finally { off(); D.move(0, 0); D.flags.set('wennaAwake', null); if (game.S.dungeons[ID]) delete game.S.dungeons[ID].done; }
  }],

  ['Under the Roots, the dark rooms: at each way in the frame reads with the Lantern down and more with it up, in both cameras; from the pit\'s door a lit lantern stands out from an unlit one', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    D.give('lantern'); D.freezeAI(true);
    const WEST = -Math.PI / 2, ways = [['r6 from the Bud Chamber', 19, 20, WEST], ['r6 from the Drip Hall', 15, 17, 0], ['r7 from its door', 9, 20, WEST]], notes = {};
    const lamp = (id) => { const l = mod(game).pz.lanterns.find((q) => q.e.id === id); return l.glass; };
    try {
      for (const view of ['fp', 'tp']) for (const [what, col, row, yaw] of ways) {
        D.setView(view, { instant: true }); D.teleport(...at(W, col, row), yaw, 0); t.frames(45);
        const v = [false, true].map((up) => { D.lantern(up); t.frames(30); D.atmo.snapFog(); return lumaOf(t).mean; });
        notes[`${view} ${what}`] = v.map((k) => +k.toFixed(3));
        t.ok(game.roomDark === 1 && v[0] >= 0.1, `${view}, ${what}: ${v[0].toFixed(3)} ≥ 0.10 with the Lantern down`);
        t.ok(v[1] > v[0] * 1.2, `${view}, ${what}: ${v[1].toFixed(3)} with it up`);
      }
      D.dungeon.kindle('r7:l1');
      for (const view of ['fp', 'tp']) for (const up of [false, true]) {
        D.setView(view, { instant: true }); D.teleport(...at(W, 9, 20), WEST, 0.05); D.lantern(up); t.frames(60); D.atmo.snapFog();
        const f = lumaOf(t), lit = f.at(lamp('r7:l1')), dark = f.at(lamp('r7:l3'));
        notes[`${view} lamps ${up ? 'up' : 'down'}`] = [lit, dark].map((k) => k && +k.toFixed(3));
        t.ok(lit != null && dark != null && lit > 0.55 && lit > dark * 2, `${view}, the Lantern ${up ? 'up' : 'down'}: the lit one ${lit && lit.toFixed(2)}, the other ${dark && dark.toFixed(2)}`);
      }
      t.note('luminance [down, up]', notes);
    } finally { D.setView('fp', { instant: true }); D.lantern(false); }
  }],

  ['Under the Roots, the hidden bridge: a pit until it is up, even under him; half way up a quit keeps it; home and back leaves it as the save has it; nothing of r6-r9 compiles a shader', async (t) => {
    const { game, D } = t, W = await enter(t), p = game.player.pos;
    if (!W) return;
    D.give('lantern'); D.freezeAI(true);
    const k = () => D.dungeon.state().bridges['r7:bridge'], [bx, bz] = at(W, 4, 20), over = (w = game.world) => [w.hazard(bx, bz), w.walkable(bx, bz), Math.round(w.ground(bx, bz))].join();
    const progs = () => game.renderer.info.programs.map((q) => q.name + '#' + q.id), had = new Set(progs()), look = (col, row, yaw) => { D.teleport(...at(W, col, row), yaw, -0.1); t.frames(4, { draw: true }); };
    const WEST = -Math.PI / 2, EAST = Math.PI / 2, all = ['r7:l1', 'r7:l2', 'r7:l3', 'r7:l4'];
    look(18.5, 20, WEST); look(8.6, 20, WEST); look(3, 26, 0.6); look(22, 28, EAST); look(28, 28, EAST);
    t.eq(over(), 'true,false,-4', 'a pit');
    D.teleport(...at(W, 8, 20), WEST, 0); for (const id of all) D.dungeon.kindle(id);
    until(t, () => k() > 0.4, 60); t.frames(1, { draw: true });
    t.ok(k() < 0.6 && over() === 'true,false,-4', 'and a pit still while it rises', k());
    // the last of it comes up under him, as he falls
    const falls = D.dungeon.info().falls, y0 = p.y;
    p.set(bx, -0.9, bz); game.player.grounded = false;
    let low = y0; until(t, () => { low = Math.min(low, p.y); return k() === 1; }, 60); until(t, () => !game.trans && !D.dungeon.info().fading && game.player.grounded, 240); t.frames(5);
    t.ok(p.y > -0.05 && game.world.walkable(p.x, p.z), 'caught out over it he ends on his feet', { at: p.toArray(), falls: D.dungeon.info().falls - falls, low });
    t.eq(over(), 'false,true,0', 'up: floor to walk on');
    t.frames(2, { draw: true });
    t.eq(progs().filter((q) => !had.has(q)).join(), '', 'no new shader program for any of it');
    // out and in again: the World is kept, its bridge comes back up at once
    await D.realm('home'); await settle(t);
    t.eq(over(W), 'true,false,-4', 'put away with the view');
    await D.realm(ID); await settle(t); t.frames(1);
    t.eq([k(), over()].join(), '1,false,true,0', 'back: up at once');
    // a new start of the same, and a quit half way up
    delete game.S.dungeons[ID].open['r7:bridge']; delete game.S.dungeons[ID].lit; t.frames(3);
    t.eq([k(), over()].join(), '0,true,false,-4', 'without its lanterns and its mark, a pit again');
    D.dungeon.warp('r7'); t.frames(3); for (const id of all) D.dungeon.kindle(id);
    until(t, () => k() > 0.3, 60);
    D.loadSave(store.get(SAVE_KEY)); await settle(t); t.frames(2);
    t.ok(game.realms.id === ID && k() === 1 && over() === 'false,true,0', 'Continue: it stands', [game.realms.id, k(), over()]);
  }],

  ['Under the Roots, the pit\'s width: no roll, sprint or run with a hop clears its last two tiles from an island; the hop over one tile onto it does, run or rolled', async (t) => {
    const { game, D } = t, W = await enter(t), pl = game.player, p = pl.pos, WEST = -Math.PI / 2;
    if (!W) return;
    D.freezeAI(true); D.dungeon.warp('r7'); t.frames(3);
    const X = (c) => at(W, c, 0)[0], z = at(W, 0, 17)[1] + 0.4, falls = () => D.dungeon.info().falls;
    /** from `d` m before `edge` westward: how ('roll' | 'run'), a held hop `k` frames on → on floor again past the gap? */
    const leap = (edge, gap, how, d, k) => {
      D.release(); D.move(0, 0); until(t, () => !game.trans && !D.dungeon.info().fading && pl.grounded, 240); t.frames(25);
      D.teleport(edge + d, z, WEST, 0); t.frames(2); pl.dashCD = 0; pl.vel.set(how === 'run' ? -5.8 : 0, 0);
      const f0 = falls(); let on = false;
      D.move(0, 1); if (how === 'roll') D.hold('dash');
      for (let i = 0; i < 70 && !on && falls() === f0; i++) { if (i === k) D.hold('jump'); t.frames(1); on = pl.grounded && p.x < edge - gap + 0.1 && p.y > -0.1; }
      D.release(); D.move(0, 0);
      return on;
    };
    const west = X(5) - 1, over = [];
    for (const [d, k] of [[0.02, 3], [0.02, 5], [0.02, 6], [0.1, 4], [0.1, 6], [0.2, 5], [0.2, 6], [0.3, 6], [0.5, 6]]) if (leap(west, 4, 'roll', d, k)) over.push(`roll ${d} ${k}`);
    for (const k of [0, 3, 5, 7, 9]) if (leap(west, 4, 'run', 0.3, k)) over.push(`run ${k}`);
    t.eq(over.join(), '', 'none of them reaches the west bank');
    const east = X(7) - 1;
    t.eq([leap(east, 2, 'run', 0.3, 3), leap(east, 2, 'roll', 0.3, 3)].join(), 'true,true', 'onto the island from a run and out of a roll');
  }],
];
export default tests;
