// The `dungeons` in-page suite's tests of Under the Roots (S-059; js/realms/dungeons/under_roots.js), registered by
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
import { TILE, MARGIN } from '../../realms/dungeon-compile.js';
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
];
export default tests;
