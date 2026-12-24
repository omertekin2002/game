// The `dungeons` in-page suite's tests of Under the Roots (S-059, S-060, S-060b; js/realms/dungeons/under_roots.js), registered by
// js/debug/tests/dungeons.js.
//   rooms 1-5 by real inputs   from `entry` on foot, no warp: the sign, the hop onto the raised root and the crystal, the two
//                     lanterns and the bud, the Jelly Slimes, the map, the block pushed onto its plate, the key, the locked
//                     door, both crystals over the trench (hopped there and back), the gem chest and the Lantern; every sound
//                     echoes in r4 and nowhere else; the hints change as he goes
//   its echo          G.audio renders a sound in r4's echo: a copy 0.25 s later, 8 dB down; none left behind by the title,
//                     home or a dizzy wake-up at the entrance
//   Dozy Bats         asleep on their roosts, head down, until Pip comes near; then they turn over and fly at their height
//   a held block      pushed while the room's wave is about, it stays, and Pip is told why once
//   a block left before the only way in   a quit, and he pushes it in from the doorway (r3, r7)
//   a block on its plate   forward held on: it stays, with the key or the bar; a new push moves it
//   the gem chests    forty gems each, from the edge of the prompt, in both cameras; none in a wall
//                     quit while they fly: they are his on Continue, once
//   down into a cellar   over the shoulder: the camera never within the steps
//   the ways in       over the shoulder: at the Nook's door, at the dungeon's and out by the Great Tree, into and out of Pinch's Lighthouse and
//                     both Hollows there is room between the camera and Pip, and he is in the picture on a wide screen and on a portrait phone
//   the cellars' marks   the Wick Wheel turns, the hatch's lid tips, the map card draws the stairs
//   Ask the Tree      the next puzzle starts unasked, whatever was asked at the last
//   the pause menu    counts the island's finds in the Nook and down here as at home
//   the trench        a hop across from a run, early and late, at every column; a tap says what it lacks; a walk off the edge puts him back
//   the stair         Use on the Nook's open stair and on the way back up; a way out marked `done` (S-060's root lift)
//   rooms 6-9 by real inputs   with the Lantern in hand, on foot from the Bud Chamber: Kindle on the bud, the three Dimlings and the
//                     key they leave, both chests, the locked door, the Glow Pit's Dimlings, its four lanterns (two of them over a
//                     hop and back), the bridge that grows, the boss door shut for the Root Key alone until the block is on its
//                     plate; Sir Rollo wakes, the grates, his last hit, his three lines and his door (S-061a); the heartwood, and the root
//                     lift up to the Nook, which finishes the dungeon; back below he naps
//   the cellars by real inputs   (S-060b) with the Lantern fresh in hand, on foot: the dry lantern and both hatches before, the raised
//                     Lantern opens the one in r4, down, the Dimlings, two lanterns, the bridge, the Wick Wheel and its line; back in r2
//                     the lanterns go out before his eyes and the bud shuts, the crystal lights nothing, Kindle on the bud neither; both
//                     kindled, r3's lantern has oil, its hatch opens, the Oil Cellar's block, lanterns, bridge and the Root Key
//   under_roots_depth   G.debug.dungeon.solve from the annex's stair, then the whole dungeon in three other orders: the game and the
//                     solver the same after every step
//   the flip left behind   hit, and then: quit at once, home and back, dizzy, quit in each room that shows it: always the same dungeon,
//                     each room's change shown once
//   any order         twice 170 random moves the solver allows, five of them a new visit, the game after each as the solver has it, and what the
//                     one offers the other does
//   the stairs        a quit, a dizzy spell and a block on the landing; no second press; the dark is there at once; a hatch to a level still to
//                     come is sealed
//   the dark rooms    r6 from both its buds, r7 from its door and the cellars from their stairs, in both cameras: mean luminance ≥ 0.10
//                     with the Lantern down, more with it up; from r7's door a lit island lantern stands out from an unlit one
//   the bridge        a pit before and as it rises, for whoever is over it too; a quit half way up keeps it; a visit home and back;
//                     no new shader program as it and the rest of r6-r9 first come into view
//   the pit's width   no roll or run with a hop takes him from an island to the west bank; the hop to the island works from both
import { TILE, MARGIN } from '../../realms/dungeon-compile.js';
import { store } from '../../core.js';
import { awake } from './awake.js';
import { SAVE_KEY } from '../../data.js';
import { move as TM } from '../../tune.js';
import { PULSE_GLOW, PULSE_T } from '../../props-interior.js';
import { navMarkers } from '../../hud/nav.js';
import { EV } from '../../events.js';
import { t as text } from '../../text/index.js';
import { forgetAsked } from '../../hud/journal.js';
import { STAIRS } from '../../hud/nav.js';

const ID = 'under_roots', ROLLO = 'under_roots:rollo';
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
  delete S.bosses[ROLLO]; for (const k of ['handover:' + ROLLO, 'nap:' + ROLLO, 'scene:handover-rollo', 'rolloCalm']) delete S.flags[k];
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
      t.ok(go(t, 26, 14) && go(t, 27, 14.35, 0.12), 'to the second crystal'); face(t, E['r4:s2']); await swing(t);
      t.ok(lit('r4:l3') && until(t, () => door('r4:D1').k === 1, 90) >= 0, 'the third lantern opens the door');
      t.ok(go(t, 25, 14.4) && over(N, 12) >= 0, 'back over');
      t.ok(go(t, 28, 10) && go(t, 28.2, 9.4, 0.12), 'to the gem chest'); face(t, E['r4:c1'], 0.4);
      const gems = S.coins; t.ok(label(game) === 'Open · Chest', 'its prompt', { at: [p.x, p.y, p.z], tgt: label(game), dlg: !!game.ui.dlg, yaw: game.view.yaw }); t.press('interact'); t.frames(150);
      t.ok(S.chests[ID + ':r4:c1'] === true && S.coins === gems + 40, `its gems, all forty (${S.coins - gems})`);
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

  ['Under the Roots, a block left before the only way in: after Save & Quit and Continue he pushes it in from the doorway, in r3 and in r7, and the wave comes as he steps in', async (t) => {
    const { game, D } = t;
    if (!await enter(t)) return;
    const quit = async () => { game.saveAndQuit(); until(t, () => game.state === 'title', 200); D.loadSave(store.get(SAVE_KEY)); await settle(t); t.dlgDone(); t.frames(3); }, block = (id) => String(D.dungeon.state().blocks[id]);
    const WEST = -Math.PI / 2, gone = () => { for (const e of game.enemies) { e.hp = 0; e.alive = false; } t.frames(3); };
    D.god(true); D.give('lantern');
    for (const id of ['r3:g1', 'r2:g1', 'r7:L1']) D.dungeon.open(id);
    for (const [id, room, pushes, left, door] of [['r3:b1', 'r3', 'SEEEEE', '9,12', [10, 12]], ['r7:b1', 'r7', 'NE', '9,20', [10, 20]]]) {
      D.dungeon.warp(room); t.frames(3); gone(); D.freezeAI(true);
      for (const d of pushes) { D.dungeon.push(id, d); t.frames(25); }
      if (!t.eq(block(id), left, `${id} before the door`)) return;
      await quit();
      t.eq([D.dungeon.info().room, block(id)].join(' '), `r1 ${left}`, 'Continue: at the entrance, the block where he left it');
      D.dungeon.warp(room === 'r3' ? 'r2' : 'r6'); gone();
      D.teleport(...at(game.world, door[0] + 1.2, door[1]), WEST, 0); t.frames(3); D.look(WEST, 0); D.move(0, 1);
      const n = until(t, () => D.dungeon.info().room === room, 400); D.move(0, 0); t.frames(25);
      t.ok(n >= 0 && block(id) === `${left.split(',')[0] - 1},${left.split(',')[1]}`, `one push, and he is in ${room}`, [n, block(id)]);
      t.eq((D.dungeon.waves().live[room] || {}).alive, 2, 'and there they are');
      const was = block(id); D.dungeon.push(id, 'W'); t.frames(25); t.eq(block(id), was, 'with them about it keeps still');
      gone(); t.ok(D.dungeon.push(id, 'W') === true, 'with them gone it moves');
    }
    // a place it cannot be in now (a doorway, another room: a save from before it was bound to its own): back at its start
    for (const cell of [[10, 12], [11, 12], [15, 8]]) { game.S.dungeons[ID].blocks = { 'r3:b1': cell }; t.frames(3); t.eq(block('r3:b1'), '4,11', `saved at ${cell}: at its start`); }
  }],

  ['Under the Roots, a block on its plate: forward held for four seconds leaves it there, with the key it brought or the bar it lifted, in both cameras; let go and push again and it moves on', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    const st = () => D.dungeon.state(), toasts = [], toast = game.ui.toast; game.ui.toast = function (m, ...r) { toasts.push(String(m)); return toast.call(this, m, ...r); };
    const lever = (room) => { const P = mod(game).pz; mod(game).pull(P.levers.find((l) => l.e.room === room)); t.frames(80); };
    D.god(true); D.give('lantern');
    for (const id of ['r3:g1', 'r2:g1', 'r7:L1']) D.dungeon.open(id);
    try {
      for (const [id, room, col, row, yaw, plate, on] of [['r3:b1', 'r3', 4, 9.4, 0, 'r3:P1', '4,14'], ['r7:b1', 'r7', 8, 22.6, Math.PI, 'r7:P1', '8,18']]) for (const view of ['fp', 'tp']) {
        D.setView(view, { instant: true }); D.dungeon.warp(room); t.frames(3); for (const e of game.enemies) { e.hp = 0; e.alive = false; } t.frames(3); lever(room); toasts.length = 0;
        D.teleport(...at(W, col, row), yaw, 0); t.frames(3); D.look(yaw, 0); D.move(0, 1);
        const n = until(t, () => st().plates[plate], 300); t.frames(240);
        t.ok(n >= 0 && st().plates[plate] && String(st().blocks[id]) === on, `${view}, ${id}: four seconds on, it lies on its plate`, st().blocks);
        if (room === 'r3') t.ok(st().keys['r3:k1'], `${view}: and the key is out`);
        else t.eq([st().bars['r7:B1'], toasts.join('|')].join(), `false,${text('dg.ur.barred.up')}`, `${view}: and the bar is up, said once, as this room's own`);
        D.move(0, 0); t.frames(4); D.move(0, 1); t.ok(until(t, () => !st().plates[plate], 120) >= 0, `${view}: a new push takes it off`); D.move(0, 0); t.frames(25);
        if (room === 'r7') t.eq(toasts.at(-1), text('dg.latch.back'), `${view}: and he is told that the bar is down again`);
      }
    } finally { game.ui.toast = toast; D.move(0, 0); D.setView('fp', { instant: true }); D.lantern(false); }
  }],

  ['Under the Roots, the gem chests: opened from as far as the prompt shows, in both cameras, each pays its forty gems to a Pip who walks up to it', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    const E = W.dungeon.ents, S = game.S, p = game.player.pos, paid = {}; let lost = 0;
    D.god(true); D.freezeAI(true); D.dungeon.open('r7:bridge');
    for (const [id, dx, dz] of [['r4:c1', -0.62, 0.78], ['r6:c1', -0.5, 0.86], ['r7:c1', 0.9, -0.44]]) for (const view of ['fp', 'tp']) for (let k = 0; k < 3; k++) {
      const e = E[id]; delete S.chests[ID + ':' + id]; game.pickups.forEach((q) => q.remove()); game.pickups.length = 0;
      D.setView(view, { instant: true }); D.dungeon.warp(e.room); t.frames(3); for (const x of game.enemies) { x.hp = 0; x.alive = false; }
      // from the far edge of the prompt, slantwise, as he would come up to it
      let d = 2.8; const f = Math.hypot(dx, dz); for (; d > 1.2; d -= 0.06) { D.teleport(e.x + (dx / f) * d, e.z + (dz / f) * d, Math.atan2(-dx, -dz), -0.25); t.frames(2); if (label(game) === 'Open · Chest') break; }
      const c0 = S.coins; await t.wait(130); t.press('interact'); t.frames(40);
      for (let i = 0; i < 300; i++) { t.frames(1); for (const q of game.pickups) if (q.alive && !W.walkable(q.pos.x, q.pos.z) && W.tileAt(q.pos.x, q.pos.z) !== e.t && !q.magnet) lost++; }
      D.look(Math.atan2(e.x - p.x, e.z - p.z), -0.2); D.move(0, 1); t.frames(40); D.move(0, 0); t.frames(30);
      (paid[`${view} ${id}`] || (paid[`${view} ${id}`] = [])).push(`${S.coins - c0} from ${d.toFixed(1)}`);
    }
    D.setView('fp', { instant: true });
    t.note('paid', paid);
    t.ok(Object.values(paid).flat().every((x) => x.startsWith('40 ')), 'all forty, every time', paid);
    t.eq(lost, 0, 'and none lies in a wall or over the pit on the way');
  }],

  ['Under the Roots, a gem chest and a quit: forty gems still in the air are owed in the save, and paid once on Continue; picked up, nothing is owed', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    D.god(true); D.freezeAI(true); D.dungeon.warp('r4'); t.frames(3);
    const e = W.dungeon.ents['r4:c1'], c0 = (game.S.coins = 7), saved = () => store.get(SAVE_KEY);
    const open = async () => { D.teleport(e.x + Math.sin(e.facing || 0) * 1.6, e.z + Math.cos(e.facing || 0) * 1.6, (e.facing || 0) + Math.PI, -0.25); t.frames(3); await t.wait(130); t.eq(label(game), 'Open · Chest', 'its prompt'); t.press('interact'); return until(t, () => game.S.chests[ID + ':r4:c1'] === true, 60); };
    t.ok(await open() >= 0, 'its lid is up');
    const now = saved();
    t.eq([now.coins, now.owed, now.chests[ID + ':r4:c1']].join(), `${c0},40,true`, 'saved: open, its gems not lost');
    t.ok(game.S.owed === undefined, 'the save in hand holds no debt');
    D.loadSave(now); await settle(t); t.dlgDone(); t.frames(3);
    t.eq([game.S.coins, game.S.owed].join(), `${c0 + 40},`, 'Continue: paid');
    t.frames(120); game.save(true); t.eq([saved().coins, saved().owed].join(), `${c0 + 40},`, 'once');
    // watched to the end: Pip picks them up
    delete game.S.chests[ID + ':r4:c1']; D.dungeon.warp('r4'); t.frames(3); await open();
    until(t, () => { const q = game.pickups.find((x) => x.alive); if (q) D.teleport(q.pos.x, q.pos.z); return !q; }, 600); game.save(true);
    t.eq([saved().coins, saved().owed].join(), `${c0 + 80},`, 'picked up: nothing owed');
  }],

  ['Under the Roots, the ways in over the shoulder: at the Nook\'s door, at the dungeon\'s and out by the Great Tree, in and out of the lighthouse and the Hollows, the camera has room behind Pip', async (t) => {
    const { game, D, view } = t, p = game.player.pos, cam = game.camera.position, rows = [];
    /** where his middle is across the picture (-1 to 1) on a screen of this shape, the camera settled */
    const across = (w, h) => { view.onResize(w, h); view.snap(); t.frames(60); const x = p.clone().setY(p.y + 0.5).project(game.camera).x; view.onResize(innerWidth, innerHeight); view.snap(); t.frames(1); return +x.toFixed(2); };
    awake(D); D.setView('tp', { instant: true });
    try {
      for (const [realm, spawn] of [['nook', 'entry'], [ID, 'entry'], ['nook', 'stair'], ['nook', 'lift'], ['lighthouse', 'entry'], ['home', 'lighthouse_door'], ['hollow_home_1', 'entry'], ['home', 'hollow_1'], ['hollow_home_2', 'entry'], ['home', 'hollow_2'], ['nook', 'entry'], ['home', 'nook_door']]) {
        await D.realm(realm, spawn); let near = 9;
        for (let i = 0; i < 60; i++) { t.frames(1, { draw: i % 30 === 0 }); near = Math.min(near, Math.hypot(cam.x - p.x, cam.z - p.z)); }
        const fade = view.bodyFade, x = [[1280, 720], [390, 844]].map((s) => across(...s));
        rows.push([realm, spawn, +near.toFixed(2), ...x]);
        t.ok(game.realms.id === realm && near > 1.6 && fade === 1, `${realm}, ${spawn}: ${near.toFixed(2)} m behind him, and he is there, whole`, fade);
        t.ok(x.every((k) => Math.abs(k) <= 0.6), `${realm}, ${spawn}: in the picture on a wide screen and on a portrait phone`, x);
      }
      // out of the root door the camera stands on the apron, not in the Tree's roots
      t.ok(cam.z < game.world.rootDoor.z - 0.3, 'before the door', [cam.x, cam.z]);
    } finally { t.note('rows', rows); D.setView('fp', { instant: true }); awake(D, null); }
  }],

  ['Under the Roots, the cellars\' marks as they are drawn: the Wick Wheel turns with its hit, a hatch\'s lid tips up, the map card has a stair at either end of each', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    const E = W.dungeon.ents, m4 = new t.THREE.Matrix4(), q = new t.THREE.Quaternion(), r0 = new t.THREE.Quaternion(), v = new t.THREE.Vector3(), w = new t.THREE.Vector3();
    /** how far instance `piece` of entity id is turned from where the layout put it (degrees) */
    const turned = (id, piece) => { const s = mod(game).view.kit.slots[id].find((x) => x.piece === piece); s.mesh.getMatrixAt(s.i, m4); m4.decompose(v, q, w); return +((q.angleTo(r0.setFromAxisAngle(new t.THREE.Vector3(0, 1, 0), s.p.rot || 0)) * 180) / Math.PI).toFixed(1); };
    D.give('lantern'); D.god(true); D.freezeAI(true); D.dungeon.warp('r4'); t.frames(3);
    t.eq(turned('r4:^1', 'sealed_hatch'), 0, 'the lid lies shut');
    D.dungeon.open('r4:^1'); until(t, () => mod(game).pz.ways.find((x) => x.e.id === 'r4:^1').k === 1, 90); t.frames(2);
    t.ok(turned('r4:^1', 'sealed_hatch') > 75, `and tips up (${turned('r4:^1', 'sealed_hatch')}°)`);
    D.dungeon.warp('r10'); t.frames(3);
    t.eq(turned('r10:s1', 'wick_rim'), 0, 'the wheel at rest');
    D.dungeon.hit('r10:s1'); let most = 0; const n = until(t, () => { const a = turned('r10:s1', 'wick_rim'); most = Math.max(most, a); return a > 20 && a < 160; }, 120);
    t.ok(n >= 0, 'turning'); t.frames(120); t.ok(turned('r10:s1', 'wick_rim') > 170, `half round and there it stays (${turned('r10:s1', 'wick_rim')}°)`); t.dlgDone(); t.frames(3);
    // the map card: three steps in a colour a pair, at the hatch and at the foot of its steps
    game.S.dungeons[ID].rooms = { r4: true, r10: true }; D.dungeon.warp('r2'); t.frames(3);
    const ui = game.ui, hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    // (drawn as sharp as on a real screen: CI's TEST_DPR=0.5 would blur the steps' thin strokes away)
    const dpr = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
    Object.defineProperty(window, 'devicePixelRatio', { value: Math.max(1, window.devicePixelRatio), configurable: true });
    ui.openMap(game.player.pos, game.view.yaw, game.S); t.frames(1);
    Object.defineProperty(window, 'devicePixelRatio', dpr);
    try {
      const c = ui.mapCard, tiles = c.dmodel.stairs.map((x) => x.id).sort();
      t.eq(tiles.join(), 'r10:^1,r4:^1', 'both ends of the one he has seen');
      const tone = (e) => { const s = c.sc, x0 = Math.floor(((e.x - 0.9) * s + c.cw / 2) * c.d), z0 = Math.floor(((e.z - 0.9) * s + c.cw / 2) * c.d), k = Math.ceil(1.8 * s * c.d), px = c.x.getImageData(x0, z0, k, k).data, C = STAIRS.map(hex); let hits = 0; for (let i = 0; i < px.length; i += 4) if (C.some(([a, b, d]) => Math.abs(px[i] - a) + Math.abs(px[i + 1] - b) + Math.abs(px[i + 2] - d) < 30)) hits++; return hits / (px.length / 4); };
      for (const id of ['r4:^1', 'r10:^1']) t.ok(tone(E[id]) > 0.2, `${id}: drawn on its tile (${tone(E[id]).toFixed(2)} of it)`);
      t.ok(tone({ x: E['r4:^1'].x + 4, z: E['r4:^1'].z }) < 0.02, 'and nowhere beside it');
      const leg = [...ui.mapEl.querySelectorAll('.legend span')].map((x) => x.textContent.replace('★', '').trim());
      t.eq(leg.join(), ['room', 'locked', 'bud', 'boss', 'stairs', 'treasure'].map((k) => text('ui.map.dungeon.' + k)).join(), 'the legend names the buds and the stairs too');
    } finally { ui.closeMenu(true); t.frames(1); }
  }],

  ['Under the Roots, Ask the Tree: asked twice at one puzzle, the next one starts unasked, with the button to ask', async (t) => {
    const { game, D } = t, W = await enter(t), ui = game.ui, card = () => ui.journalEl.querySelector('.jdbody .jask'), btn = () => ui.journalEl.querySelector('.jdbody [data-a="ask"]');
    if (!W) return;
    const open = () => { D.press('journal', 0); t.frames(2); const J = ui.journal, i = J.rows.findIndex((r) => r.step !== 'done'); J.select(i); t.frames(1); return i >= 0; }, says = (id) => !!card() && card().textContent.includes(text(id));
    forgetAsked();
    try {
      t.eq(D.hint(undefined, 1).id, 'ht.under_roots.1.n', 'the first puzzle');
      t.ok(open() && !card() && btn(), 'nothing said unasked');
      btn().click(); t.frames(1); t.ok(says('ht.under_roots.1.n') && !says('ht.under_roots.1.a'), 'asked: the nudge');
      btn().click(); t.frames(1); t.ok(says('ht.under_roots.1.a'), 'asked again: the answer');
      ui.closeMenu(true); t.frames(1); t.ok(open() && says('ht.under_roots.1.a'), 'opened again at the same puzzle: still there'); ui.closeMenu(true); t.frames(1);
      D.dungeon.open('r3:g1'); t.frames(5);
      t.eq(D.hint(undefined, 1).id, 'ht.under_roots.2.n', 'the next puzzle');
      t.ok(open() && !card(), 'nothing given away'); t.eq(btn().querySelector('.jbl').textContent, text('ui.ask.button'), 'Ask the Tree');
      btn().click(); t.frames(1); t.ok(says('ht.under_roots.2.n') && !says('ht.under_roots.2.a'), 'and it starts with the nudge');
    } finally { if (ui.menu) ui.closeMenu(true); forgetAsked(); t.frames(1); }
  }],

  ['Under the Roots, the pause menu: the same chips at home, in the Nook and down here: the island\'s chests, not 0 of 0', async (t) => {
    const { game, D } = t, ui = game.ui, chips = () => { ui.openPause(); t.frames(1); const c = [...ui.pauseEl.querySelectorAll('.ptrack .tchip')].map((e) => e.title); ui.closeMenu(true); t.frames(1); return c; };
    await D.realm('home'); t.frames(60);
    const home = chips(), n = game.world.chests.length;
    t.ok(home.length === 10 && home[0].startsWith('Chests: ') && home[0].includes(` of ${n}`), 'at home', home);
    for (const id of ['nook', ID]) { await D.realm(id); t.frames(3); t.eq(chips().join(' | '), home.join(' | '), id); t.eq(game.world.chests.length, 0, `${id} has none of its own`); }
    await D.realm('home');
  }],

  ['Under the Roots, coming down into a cellar over the shoulder: the camera is never within the steps, as he arrives, steps back or looks about', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    const E = W.dungeon.ents, p = game.player.pos, cam = game.camera.position, bad = [];
    D.give('lantern'); D.god(true); D.freezeAI(true); D.dungeon.open('r4:^1'); D.dungeon.open('r3:^1'); D.setView('tp', { instant: true }); t.frames(3);
    // (the steps are 1.62 m wide in a tile of 2: a camera that brushes the tile's edge is still beside them)
    const look = (what, e) => { if (Math.abs(cam.x - e.x) < 0.9 && Math.abs(cam.z - e.z) < 0.9) bad.push(`${what}: ${(cam.x - e.x).toFixed(2)}, ${cam.y.toFixed(2)}, ${(cam.z - e.z).toFixed(2)}`); };
    try {
      for (const [way, foot] of [['r4:^1', 'r10:^1'], ['r3:^1', 'r11:^1']]) {
        const e = E[foot]; D.teleport(...mod(game).tileXZ(E[way].lands[0]), 0, 0); t.frames(2); D.dungeon.stair(way); until(t, () => !game.trans, 120);
        for (let i = 0; i < 90; i++) { t.frames(1, { draw: i % 30 === 0 }); look(`${foot} on arrival`, e); }
        t.ok(Math.hypot(p.x - e.x, p.z - e.z) > 2.2, `${foot}: a step clear of the stair`, Math.hypot(p.x - e.x, p.z - e.z));
        t.ok(game.view.bodyFade === 1, `${foot}: and he is there to be seen, whole`, game.view.bodyFade);
        const yaw = game.view.yaw; D.move(0, -1); t.frames(30); D.move(0, 0); t.frames(20); look(`${foot} after a step back`, e);
        for (let i = 0; i < 24; i++) { D.look(yaw + (i * Math.PI) / 12, -0.08); t.frames(20); look(`${foot} at ${i * 15}°`, e); }
      }
    } finally { D.setView('fp', { instant: true }); D.lantern(false); }
    t.note('in the steps', bad.slice(0, 8));
    t.eq(bad.length, 0, 'the camera in the steps');
  }],

  ['Under the Roots, the trench: a hop from a run crosses it, late off the edge too; a walk off the edge puts him back unhurt', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    const edge = at(W, 25, 13)[1] - 1, p = game.player.pos, falls = () => D.dungeon.info().falls, toasts = [], toast = game.ui.toast, heard = [], A = t.G.audio, sf = A.sfx;
    const run = (off, held, col = 25) => {
      D.teleport(at(W, col, 12)[0], edge - 3.5, 0, 0); t.frames(35); const f0 = falls(); D.move(0, 1);
      until(t, () => p.z >= edge + off, 120);
      if (held) { t.hold('jump'); t.frames(held); t.release('jump'); }
      until(t, () => falls() > f0 || (game.player.grounded && p.z > edge + 2), 90);
      const over = falls() === f0 && p.z > edge + 2;
      D.move(0, 0); until(t, () => !game.trans && !D.dungeon.info().fading, 200); t.frames(3);
      return over;
    };
    D.dungeon.warp('r4'); t.frames(3);
    game.ui.toast = function (m, ...r) { toasts.push(String(m)); return toast.call(this, m, ...r); };
    A.sfx = function (n, o) { if (n === 'fall_whoops') heard.push(n); return sf.call(this, n, o); };
    try {
      t.eq([-0.35, -0.1, 0.2].map((o) => run(o, 14)).join(), 'true,true,true', 'a full hop 0.35 m before the edge, at it, and 0.2 m past it');
      // wherever along the trench: nothing solid stands where a hop comes down, least of all what he hops over for
      const cols = [22, 23, 24, 25, 26, 26.5, 27, 27.5, 28, 29];
      t.eq(cols.filter((c) => !run(-0.1, 14, c)).join(), '', `and at every column (${cols.join(' ')})`);
      t.eq([0.05, 0.2].map((o) => run(o, 6)).join(), 'true,true', 'a tap just past the edge');
      t.eq(toasts.length + heard.length, 0, 'nothing to say so far');
      t.eq(run(-1.2, 14), false, 'from 1.2 m short it falls in'); t.eq([toasts.splice(0).join('|'), heard.length].join(), `${text('ui.dungeon.whoops')},1`, 'the first fall');
      t.eq([run(-0.3, 6), run(-0.15, 6)].join(), 'false,false', 'a tap before the edge is too short a hop');
      t.eq(toasts.splice(0).join('|'), [0, 0].map(() => text('ui.dungeon.whoops.hop')).join('|'), 'and he is told what it lacks, each time');
      const hp = game.S.hp;
      t.eq(run(1, 0), false, 'a walk falls in as well'); t.eq(toasts.length, 0, 'which needs no advice');
      t.ok(p.z < edge && Math.abs(p.y) < 0.05 && game.S.hp === hp, 'he is back on the near side, unhurt', [p.z, p.y]);
    } finally { game.ui.toast = toast; A.sfx = sf; }
  }],

  ['Under the Roots, the stair: with Wenna awake, down from the Nook and back up by Use; a way out marked `done` finishes the dungeon, unless the swap is refused', async (t) => {
    const { game, D } = t;
    const settle = async () => { for (let i = 0; i < 20000 && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(0); } t.frames(3); };
    awake(D);
    try {
      await D.realm('nook', 'stair'); t.frames(3);
      D.look(-Math.PI / 2, -0.4); t.frames(3);
      t.eq(label(game), 'Enter · Under the Roots', 'the prompt at the open stair');
      t.press('interact'); t.frames(1); await settle();
      const W = game.world, sp = W.spawns.entry, p = game.player.pos;
      t.ok(game.realms.id === ID && Math.hypot(p.x - sp.x, p.z - sp.z) < 0.6, 'down at its entrance', game.realms.id);
      t.eq(game.realms.resident && game.realms.resident.realm, 'home', 'home still waits outside');
      D.teleport(sp.x, sp.z - 1, Math.PI, 0); t.frames(3);
      t.eq(label(game), "Enter · Pip's Nook", 'the way back, a step behind him');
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
    } finally { awake(D, null); if (game.S.dungeons[ID]) delete game.S.dungeons[ID].done; }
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
    D.give('lantern'); awake(D); D.freezeAI(false);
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
      const g0 = S.coins; t.eq(label(game), 'Open · Chest', 'its prompt'); t.press('interact'); t.frames(150);
      t.ok(S.chests[ID + ':r6:c1'] === true && S.coins === g0 + 40, `its gems, all forty (${S.coins - g0})`);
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
          if (row === 23 && p.z < at(W, 0, 22)[1]) t.ok(go(t, 7.1, 18) && go(t, 7.1, 21) && go(t, 7.3, 22.8), `${id}: round the block`);
          if (isle) {
            t.ok(go(t, 8.4, inner, 0.15), `${id}: on the bank`);
            t.ok(hop(t, WEST, () => p.x <= edge + 0.15, () => p.y > -0.05 && p.x < X(5) + 1.3 && p.x > X(5) - 1) >= 0, `${id}: a hop onto its island`, [p.x - X(5), p.y]);
            t.ok(go(t, 5, inner, 0.25), `${id}: under it`);
          } else t.ok((row === 23 || go(t, 8, 20)) && go(t, 8.6, inner), `${id}: under it`);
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
      t.ok(go(t, 7.3, 22.8) && go(t, 7.1, 20) && go(t, 2, 20) && p.y > -0.05 && D.dungeon.info().falls === falls, 'over it to the west bank, and never once in the pit', D.dungeon.info().falls - falls);
      t.ok(go(t, 2, 21) && go(t, 1.9, 22, 0.15), 'to the gems'); face(t, E['r7:c1'], 0.4); const g1 = S.coins; t.press('interact'); t.frames(150);
      t.ok(S.chests[ID + ':r7:c1'] === true && S.coins === g1 + 40, `its gems, all forty (${S.coins - g1})`);
      // the big door has two bars (S-060b): the Root Key, and the block on its plate
      const toDoor = () => { t.ok(go(t, 2, 23), 'to the big door'); D.look(SOUTH, 0); t.frames(3); };
      toDoor(); t.eq(label(game), 'Look · Big door', 'its prompt'); t.press('interact'); t.eq(beat()[0], text('ui.dungeon.needbig'), 'it wants the Root Key');
      D.dungeon.give('bigKey'); await t.wait(130); t.frames(3);
      t.eq(label(game), 'Look · Big door', 'and with it'); t.press('interact'); t.eq(beat()[0], text('dg.ur.barred'), 'a bar still holds it');
      t.ok(!door('r7:B1').open && st().bars['r7:B1'] === true, 'shut');
      const toasts = [], toast = game.ui.toast, clunks = [], A1 = t.G.audio, sf1 = A1.sfx;
      game.ui.toast = function (m, ...r) { toasts.push(String(m)); return toast.call(this, m, ...r); };
      A1.sfx = function (n, o) { if (n === 'latch_clunk') clunks.push(o && Math.hypot(o.x - E['r7:B1'].x, o.z - E['r7:B1'].z) < 0.01); return sf1.call(this, n, o); };
      try {
        t.ok(go(t, 2, 20) && go(t, 7.1, 20) && go(t, 7.1, 22) && go(t, 8, 22.4), 'back over, behind the block'); D.look(N, 0); D.move(0, 1);
        const nb = until(t, () => st().plates['r7:P1'], 600); D.move(0, 0); t.frames(3);
        t.ok(nb >= 0 && st().bars['r7:B1'] === false, `three pushes north, and the bar is up (${nb} frames)`, my().blocks);
      } finally { game.ui.toast = toast; A1.sfx = sf1; }
      t.eq([toasts.filter((m) => m === text('dg.ur.barred.up')).length, clunks.join()].join(), '1,true', 'said once, and heard at the door');
      t.ok(go(t, 7.1, 20) && go(t, 2, 20), 'over once more'); toDoor();
      t.eq(label(game), 'Unlock · Big door', 'its prompt'); t.press('interact');
      t.ok(until(t, () => door('r7:B1').k === 1, 150) >= 0, 'the Root Key opens it');
      // the hall: Sir Rollo, asleep in its middle, wakes as he walks in (S-061a; his fight: rollo.js); its grates are only floor to Pip
      const b = game.bosses[ROLLO];
      t.ok(b && b.state === 'sleep' && !door('r8:D1').open, 'Sir Rollo sleeps, the far door shut');
      D.look(SOUTH, 0); D.move(0, 1);
      t.ok(until(t, () => !!game.fight, 240) >= 0 && game.fight.id === ROLLO, 'into the hall: he wakes'); D.move(0, 0); t.eq(room(), 'r8', "Sir Rollo's hall");
      t.ok(until(t, () => game.fight.phase === 'fight', 240) >= 0 && door('r7:B1').sealed, 'and the vines are across the big door'); b.cool = 99;
      t.ok(go(t, 5, 29), 'onto a grate'); t.frames(10);
      t.ok(p.y > -0.05 && !st().plates['r8:P1'] && !seen.some((q) => q.startsWith('r8:P1')), 'it does not move for him');
      game.dungeonPress('r8:P1', true); t.frames(2); const down = st().plates['r8:P1']; game.dungeonPress('r8:P1', null); t.frames(2);
      t.eq([down, st().plates['r8:P1'], seen.filter((q) => q.startsWith('r8:P1')).join()].join(' '), 'true false r8:P1:true,r8:P1:false', 'its boss can press it, and lets it up');
      // the last of it with the sword while he lies dizzy (his armour and his 44 HP are rollo.js's), his three lines, and the door he opens
      b.hp = 1; b.sulks = 3; b.openFor('stunned', 60);
      for (let k = 0; k < 12 && !b.dying; k++) { until(t, () => { D.look(Math.atan2(b.pos.x - p.x, b.pos.z - p.z), -0.1); D.move(0, b.dist() > 2.3 ? 1 : 0); return b.dying || b.dist() < 2.4; }, 240); D.move(0, 0); await swing(t); }
      t.ok(b.dying && S.dungeons[ID].open['r8:D1'] !== true, 'the last hit; the far door waits for his word');
      const said = [];
      for (let k = 0; k < 6 && until(t, () => !!game.ui.dlg || S.flags.rolloCalm, 300) >= 0 && game.ui.dlg; k++) {
        const d = game.ui.dlg; said.push(...d.lines.map(String));
        for (let i = 0; i < 120 && game.ui.dlg === d; i++) { t.press('interact'); t.frames(3); }
      }
      until(t, () => !game.cutscene && !game.fight, 400);
      t.eq(said.join(' / '), [1, 2, 3].map((n) => text('home.handover.rollo.' + n)).join(' / '), 'what he says');
      t.ok(until(t, () => door('r8:D1').k === 1, 150) >= 0 && S.dungeons[ID].open['r8:D1'] === true && !D.dungeon.waves().sealed.length, 'he opens it');
      t.ok(go(t, 12, 26) && go(t, 19, 26) && go(t, 19, 28) && go(t, 22, 28), 'through it'); t.eq(room(), 'r9', 'the Heartwood');
      t.ok(!go(t, 25, 28, 0.6, 90) && Math.hypot(p.x - E['r9:I1'].x, p.z - E['r9:I1'].z) < 2, 'the heart stands in his way');
      t.ok(go(t, 23, 26) && go(t, 27.5, 26) && go(t, 29, 28, 0.15), 'round it, to the lift'); D.look(EAST, 0); t.frames(3);
      t.eq(label(game), 'Use · Root Lift', 'its prompt');
      t.ok(!my().done, 'not done before'); t.press('interact'); t.frames(1); await settle(t);
      const sp = game.world.spawns.lift;
      t.ok(game.realms.id === 'nook' && Math.hypot(p.x - sp.x, p.z - sp.z) < 0.6, 'up in the Nook', [game.realms.id, p.x, p.z]);
      t.ok(S.dungeons[ID].done === true, 'and the dungeon is done');
      // down again: he naps in his hall, his door open for good
      await D.realm(ID); t.frames(5);
      t.ok(S.flags['nap:' + ROLLO] && game.bosses[ROLLO] && game.bosses[ROLLO].state === 'sleep' && door('r8:D1').open && door('r7:B1').open, 'back below: he naps, both doors open');
    } finally { off(); D.move(0, 0); awake(D, null); if (game.S.dungeons[ID]) delete game.S.dungeons[ID].done; }
  }],

  ['Under the Roots, the dark rooms: at each way in the frame reads with the Lantern down and more with it up, in both cameras; from the pit\'s door a lit lantern stands out from an unlit one', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    D.give('lantern'); D.freezeAI(true);
    const WEST = -Math.PI / 2, ways = [['r6 from the Bud Chamber', 19, 20, WEST], ['r6 from the Drip Hall', 15, 17, 0], ['r7 from its door', 9, 20, WEST], ['r10 from its stair', 35, 7, Math.PI * 0.75], ['r11 from its stair', 45, 7, Math.PI * 0.75]], notes = {};
    const lamp = (id) => { const l = mod(game).pz.lanterns.find((q) => q.e.id === id); return l.glass; };
    try {
      for (const view of ['fp', 'tp']) for (const [what, col, row, yaw] of ways) {
        D.setView(view, { instant: true }); D.teleport(...at(W, col, row), yaw, 0); t.frames(45);
        const v = [false, true].map((up) => { D.lantern(up); t.frames(30); D.atmo.snapFog(); return lumaOf(t).mean; });
        // the charter's other half: the way out is on the compass (in its window, or pinned at its edge)
        const out = navMarkers(game.world, game.S).find((m) => m.id === 'way-out'), badge = [...document.querySelectorAll('#compass .k-exit')].filter((e) => e.style.opacity !== '0').length, E = game.world.dungeon.ents, X = E[{ r10: 'r10:^1', r11: 'r11:^1' }[D.dungeon.info().room] || 'r1:X1'];
        t.ok(out && out.x === X.x && out.z === X.z && badge === 1, `${view}, ${what}: the compass shows the way out`, { out, badge });
        notes[`${view} ${what}`] = v.map((k) => +k.toFixed(3));
        t.ok(game.roomDark === 1 && v[0] >= 0.1, `${view}, ${what}: ${v[0].toFixed(3)} ≥ 0.10 with the Lantern down`);
        t.ok(v[1] > v[0] * 1.2, `${view}, ${what}: ${v[1].toFixed(3)} with it up`);
      }
      D.dungeon.kindle('r7:l1');
      for (const view of ['fp', 'tp']) for (const up of [false, true]) {
        D.setView(view, { instant: true }); D.teleport(...at(W, 9, 18.4), Math.atan2(-4, 1.1), 0.05);   // (past the block by the door, both islands in view)
        D.lantern(up); t.frames(60); D.atmo.snapFog();
        const f = lumaOf(t), lit = f.at(lamp('r7:l1')), dark = f.at(lamp('r7:l3'));
        notes[`${view} lamps ${up ? 'up' : 'down'}`] = [lit, dark].map((k) => k && +k.toFixed(3));
        t.ok(lit != null && dark != null && lit > 0.55 && lit > dark * 2, `${view}, the Lantern ${up ? 'up' : 'down'}: the lit one ${lit && lit.toFixed(2)}, the other ${dark && dark.toFixed(2)}`);
      }
      t.note('luminance [down, up]', notes);
    } finally { D.setView('fp', { instant: true }); D.lantern(false); }
  }],

  ['Under the Roots, the hidden bridge: a pit until it is up, even under him; half way up a quit keeps it; home and back leaves it as the save has it; nothing of the second half compiles a shader', async (t) => {
    const { game, D } = t, W = await enter(t), p = game.player.pos;
    if (!W) return;
    D.give('lantern'); D.freezeAI(true);
    // the planks as they are drawn: [scale, height over the deck], tile after tile
    const planks = () => { const m = new t.THREE.Matrix4(), q = new t.THREE.Vector3(), r = new t.THREE.Quaternion(), s = new t.THREE.Vector3(); return mod(game).view.kit.slots['r7:bridge'].filter((x) => x.piece === 'bridge_root').sort((a, b) => a.p.nth - b.p.nth).map((x) => { x.mesh.getMatrixAt(x.i, m); m.decompose(q, r, s); return [s.x, q.y - x.p.y]; }); };
    const k = () => D.dungeon.state().bridges['r7:bridge'], [bx, bz] = at(W, 4, 20), over = (w = game.world) => [w.hazard(bx, bz), w.walkable(bx, bz), Math.round(w.ground(bx, bz))].join();
    const progs = () => game.renderer.info.programs.map((q) => q.name + '#' + q.id), had = new Set(progs()), look = (col, row, yaw) => { D.teleport(...at(W, col, row), yaw, -0.1); t.frames(4, { draw: true }); };
    const WEST = -Math.PI / 2, EAST = Math.PI / 2, all = ['r7:l1', 'r7:l2', 'r7:l3', 'r7:l4'];
    look(18.5, 20, WEST); look(8.6, 20, WEST); look(3, 26, 0.6);
    // (Sir Rollo wakes: every move of his drawn too, and then he is calmed)
    if (t.ok(until(t, () => game.fight && game.fight.phase === 'fight', 260) >= 0, 'his fight begins')) {
      const b = game.bosses[ROLLO], P = game.world.arenas.rollo.plates[0]; D.freezeAI(false);
      for (const m of ['roll', 'pebbles', 'sulk']) { b.clearTells(); b.set('walk', 0); b.cool = 99; D.actors.boss(m); for (let i = 0; i < 16; i++) t.frames(6, { draw: true }); }
      b.pos.set(P.x - 1.3, b.arena.h, P.z); b.hit(1, b.pos.x - 2, b.pos.z, 1e9, { yaw: Math.PI / 2, kind: 'A' }); for (let i = 0; i < 16; i++) t.frames(6, { draw: true });
      t.ok(b.opening, 'dizzy out of a plate'); D.killBoss(); until(t, () => !!game.cutscene, 400); t.frames(2, { draw: true }); D.scene.skip(); until(t, () => !game.fight && !game.cutscene, 400); D.freezeAI(true);
    }
    look(22, 28, EAST); look(28, 28, EAST); look(22, 12, 2.4); look(8, 12, WEST); look(35, 7, 2.6); look(45, 7, 2.4);
    t.eq(over(), 'true,false,-4', 'a pit');
    t.ok(planks().length === 4 && planks().every(([s]) => s < 0.01), 'and no plank to be seen', planks());
    D.teleport(...at(W, 8, 20), WEST, 0); for (const id of all) D.dungeon.kindle(id);
    until(t, () => k() > 0.4, 60); t.frames(1, { draw: true });
    t.ok(k() < 0.6 && over() === 'true,false,-4', 'and a pit still while it rises', k());
    { const q = planks(); t.ok(q[0][0] > 0.9 && q[0][1] > q[3][1] + 0.5 && q[3][1] < -0.5, 'one plank after the other, from the lit side', q); }
    // the last of it comes up under him, as he falls
    const falls = D.dungeon.info().falls, y0 = p.y;
    p.set(bx, -0.9, bz); game.player.grounded = false;
    let low = y0; until(t, () => { low = Math.min(low, p.y); return k() === 1; }, 60); until(t, () => !game.trans && !D.dungeon.info().fading && game.player.grounded, 240); t.frames(5);
    t.ok(p.y > -0.05 && game.world.walkable(p.x, p.z), 'caught out over it he ends on his feet', { at: p.toArray(), falls: D.dungeon.info().falls - falls, low });
    t.eq(over(), 'false,true,0', 'up: floor to walk on');
    t.ok(planks().every(([s, y]) => Math.abs(s - 1) < 1e-6 && Math.abs(y) < 1e-6), 'and the planks are there to be seen', planks());
    t.frames(2, { draw: true });
    t.eq(progs().filter((q) => !had.has(q)).join(), '', 'no new shader program for any of it');
    // the heartwood's veins breathe over 2.5 s; a vein across a trench runs from rim to rim
    const K = mod(game).view.kit, glow = K.mats.pulse.userData.glowK.value, g = []; for (let i = 0; i < 150 * (PULSE_T / 2.5); i++) { t.frames(1); g.push(glow.x); }
    t.near(Math.min(...g), PULSE_GLOW[0], 0.01, 'the heartwood\'s veins, dimmest'); t.near(Math.max(...g), PULSE_GLOW[1], 0.01, 'and brightest, within a breath');
    const dip = (q) => { const y = q.mesh.geometry.attributes.position; let m = 9; for (let i = 0; i < y.count; i++) m = Math.min(m, y.getY(i)); return m; }, V = mod(game).view.veins;
    t.ok(V.some((q) => q.sw.e.id === 'r4:s1' && q.id === 'r4:l1') && V.every((q) => dip(q) > -0.1), 'no gold vein dips into a pit, the trench\'s neither', V.map((q) => [q.id, +dip(q).toFixed(2)]));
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
      if (how === 'sprint') { pl.startSprint('toggle', { lookYaw: WEST }, { x: -1, z: 0, l: 1 }); t.frames(1); pl.vel.set(-TM.sprint, 0); }
      const fast = [];
      for (let i = 0; i < 70 && !on && falls() === f0; i++) { if (i === k) { D.hold('jump'); fast.push(pl.sprint); } t.frames(1); on = pl.grounded && p.x < edge - gap + 0.1 && p.y > -0.1; }
      D.release(); D.move(0, 0);
      if (how === 'sprint' && fast[0] !== true) over.push(`no sprint at ${d} ${k}`);
      return on;
    };
    const west = X(5) - 1, over = [];
    for (const [d, k] of [[0.02, 3], [0.02, 5], [0.02, 6], [0.1, 4], [0.1, 6], [0.2, 5], [0.2, 6], [0.3, 6], [0.5, 6]]) if (leap(west, 4, 'roll', d, k)) over.push(`roll ${d} ${k}`);
    for (const k of [0, 3, 5, 7, 9]) if (leap(west, 4, 'run', 0.3, k)) over.push(`run ${k}`);
    // (at a sprint he is 0.1 m on each frame: hops from the edge to 0.55 m past it, and coyote time is over)
    for (const k of [2, 3, 4, 5, 6, 7, 8]) if (leap(west, 4, 'sprint', 0.25, k)) over.push(`sprint ${k}`);
    t.eq(over.join(), '', 'none of them reaches the west bank');
    // a miss is a fall, with its sound, however long he was in the air (never the stuck player's rescue)
    const heard = [], A = t.G.audio, sf = A.sfx, stuck = []; const off = game.events.on('unstick', () => stuck.push(1));
    A.sfx = function (n, o) { if (n === 'fall_whoops') heard.push(n); return sf.call(this, n, o); };
    try {
      const f0 = falls();
      for (const [how, d, k] of [['run', 0.3, 3], ['run', 0.3, 6], ['sprint', 0.25, 4]]) leap(west, 4, how, d, k);
      until(t, () => !game.trans && !D.dungeon.info().fading && pl.grounded, 240);
      t.eq([falls() - f0, heard.length, stuck.length].join(), '3,3,0', 'three held hops into the pit: three falls, heard, and nobody stuck');
    } finally { A.sfx = sf; off(); }
    const east = X(7) - 1;
    t.eq([leap(east, 2, 'run', 0.3, 3), leap(east, 2, 'roll', 0.3, 3)].join(), 'true,true', 'onto the island from a run and out of a roll');
  }],
  ['Under the Roots, the cellars by real inputs: from the Lantern\'s chest down the Lantern-lit hatch to the Wick Wheel, back through the hall and the tunnel in their new state, and down the other one to the Root Key', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    const E = W.dungeon.ents, S = game.S, p = game.player.pos, N = Math.PI, SOUTH = 0, EAST = Math.PI / 2, WEST = -Math.PI / 2, my = () => S.dungeons[ID], A = 33;   // (A: the cellars' first column)
    const door = (id) => mod(game).pz.doors.find((d) => d.e.id === id), room = () => D.dungeon.info().room, st = () => D.dungeon.state(), z = (row) => at(W, 0, row)[1];
    const beat = (n = 60) => { until(t, () => !!game.ui.dlg, n); const l = game.ui.dlg ? game.ui.dlg.lines.map(String) : []; t.dlgDone(); t.frames(3); return l; };
    const lamp = (id) => { face(t, mod(game).pz.lanterns.find((l) => l.e.id === id).glass, 0); return label(game); };
    const kindle = async (id) => { await t.wait(130); const l = lamp(id); t.press('interact'); t.frames(2); return l === 'Kindle · Lantern' && st().lanterns[id]; };
    const stair = async (id, want, to) => { await t.wait(130); face(t, E[id], 0.3); t.eq(label(game), want, `${id}: its prompt`); t.press('interact'); until(t, () => !!game.trans, 10); until(t, () => !game.trans, 120); t.frames(3); return t.eq(room(), to, `${id}: into ${to}`); };
    const hint = () => D.hint(undefined, 1).id, bars = () => st().bars['r7:B1'];
    const toasts = [], toast = game.ui.toast, heard = [], G2 = t.G.audio, sf = G2.sfx;
    game.ui.toast = function (m, ...r) { toasts.push(String(m)); return toast.call(this, m, ...r); };
    G2.sfx = function (n, o) { heard.push([n, o && Number.isFinite(o.x) ? Math.round(W.roomAt(o.x, o.z)) : null, room()]); return sf.call(this, n, o); };
    const heardIn = (n, r) => heard.filter((h) => h[0] === n && h[2] === r).length;
    // the way he came: the hall's lanterns lit by the crystal, its bud, the locked door, r4's three lanterns and their door
    S.dungeons[ID] = { open: { 'r3:g1': true, 'r3:k1': true, 'r2:L1': true, 'r4:D1': true }, lit: { 'r2:l1': true, 'r2:l2': true, 'r4:l1': true, 'r4:l2': true, 'r4:l3': true }, state: { 'r2:s1': true, 'r4:s1': true, 'r4:s2': true }, blocks: { 'r3:b1': [4, 14] }, rooms: { r1: true, r2: true, r3: true, r4: true, r5: true } };
    S.chests[ID + ':r5:$1'] = true;
    for (const r of ['r2', 'r3']) mod(game).pz.cleared.add(r);   // (their bats and slimes, too, this visit)
    D.give('lantern'); D.freezeAI(true);   // (the Dimlings wait while he lights up; then they may)
    try {
      // before the wheel: a dry lantern, a shut hatch in the tunnel
      D.teleport(...at(W, 8.6, 13.6), 1, 0); t.frames(3);
      t.eq(lamp('r3:l1'), 'Look · Lantern', 'the tunnel\'s lantern'); t.press('interact'); t.eq(beat()[0], text('dg.dry'), 'it is dry'); t.ok(!st().lanterns['r3:l1'], 'and stays dark');
      await t.wait(130); t.ok(go(t, 4, 12.6) && go(t, 2.9, 12, 0.15), 'to the hatch'); face(t, E['r3:^1'], 0.3);
      t.eq(label(game), 'Look · Root hatch', 'its prompt'); t.press('interact'); t.eq(beat()[0], text('dg.ur.hatch.lamp'), 'what it says');
      // the Echo Gallery: the other hatch leans toward the light
      D.teleport(...at(W, 26, 17.4), N, 0); t.frames(3);
      t.ok(go(t, 26, 14.4), 'out of the chest\'s room', [p.x, p.z, z(14)]);
      await t.wait(130);   // (the hatch's line has only just closed)
      t.ok(hop(t, N, () => p.z < z(13) + 1.35, () => p.y > -0.05 && p.z < z(12) + 1) >= 0, 'over the trench', [p.y, p.z, z(12)]);
      t.eq(hint(), 'ht.under_roots.4.n', 'the hint in this room'); t.ok(!game.lantern.on, 'the Lantern down');
      t.ok(go(t, 23, 10.9, 0.15), 'to the hatch'); face(t, E['r4:^1'], 0.3);
      t.eq(label(game), 'Kindle · Root hatch', 'its prompt'); t.ok(!st().hatches['r4:^1'], 'shut');
      t.press('tool'); t.frames(4);
      t.ok(game.lantern.raised && st().hatches['r4:^1'] && my().open['r4:^1'] === true && store.get(SAVE_KEY).dungeons[ID].open['r4:^1'] === true, 'the Lantern held up opens it, for good');
      t.ok(until(t, () => mod(game).pz.ways.find((w) => w.e.id === 'r4:^1').k === 1, 60) >= 0, 'the lid tips up');
      await stair('r4:^1', 'Enter · The Wick Room', 'r10');
      t.ok(game.roomDark === 1 && Math.hypot(p.x - E['r10:^1'].x, p.z - E['r10:^1'].z) < 2.7, 'at the foot of its steps, in the dark at once', [game.roomDark, p.x - E['r10:^1'].x]);
      t.eq((D.dungeon.waves().live.r10 || {}).alive, 3, 'three Dimlings');
      t.ok(go(t, A + 1.5, 4.3) && await kindle('r10:l1'), 'the first lantern', [label(game), p.toArray()]);
      t.ok(go(t, A + 8.5, 4.3) && await kindle('r10:l2'), 'the second', [label(game), p.toArray()]); t.eq(st().bridges['r10:bridge'], 0, 'no bridge while a Dimling is about');
      D.freezeAI(false);
      for (let k = 0; k < 60 && !D.dungeon.waves().cleared.includes('r10'); k++) {
        const e = game.enemies.filter((x) => x.homeRoom === mod(game).room && x.alive).sort((a, b) => a.dist() - b.dist())[0];
        if (!e) { t.frames(20); continue; }
        until(t, () => { D.look(Math.atan2(e.pos.x - p.x, e.pos.z - p.z), -0.15); const over = W.hazard(p.x + Math.sin(game.view.yaw) * 1.2, p.z + Math.cos(game.view.yaw) * 1.2); D.move(0, e.dist() > 1.3 && !over ? 1 : 0); return !e.alive || e.dist() < 1.5; }, 420);
        D.move(0, 0); await swing(t);
      }
      t.ok(D.dungeon.waves().cleared.includes('r10') && until(t, () => st().bridges['r10:bridge'] === 1, 90) >= 0, 'the last one gone, the bridge grows', D.dungeon.waves());
      D.freezeAI(true);
      t.ok(go(t, A + 5, 5) && go(t, A + 5, 1.72, 0.12) && p.y > -0.05, 'over it to the wheel', [p.x, p.y, p.z]); face(t, E['r10:s1'], 0.7);
      const saves = [], off = game.events.on(EV.SAVE, () => saves.push(JSON.stringify(store.get(SAVE_KEY).dungeons[ID].state)));
      t.eq(label(game), 'Use · Wick Wheel', 'its prompt'); await t.wait(130); t.press('interact'); t.frames(30);
      t.ok(st().flip && saves.some((x) => JSON.parse(x).flip === true), 'Use turns it, saved at once', saves);
      off();
      t.ok(!my().lit['r2:l1'] && !my().lit['r2:l2'] && !my().open['r3:g1'] && my().lit['r4:l1'] && my().open['r2:L1'], 'the hall\'s lanterns and their bud are what it shut, no more', my());
      t.eq(beat(120)[0], text('dg.ur.flip'), 'the line, once it has turned');
      t.eq(hint(), 'ht.under_roots.5.n', 'the hint now');
      await t.wait(130); face(t, E['r10:s1'], 0.7); await swing(t); t.frames(120);
      t.ok(!game.ui.dlg && st().flip && label(game) !== 'Use · Wick Wheel', 'a hit now does nothing, and it offers no more', label(game));
      // back the way he came
      t.ok(go(t, A + 5, 5) && go(t, A + 1.95, 6.9, 0.2), 'back to the steps'); await stair('r10:^1', 'Enter · The Echo Gallery', 'r4');
      t.ok(st().lanterns['r2:l1'] && door('r3:g1').k === 1 && !door('r3:g1').open && door('r3:g1').col.active, 'unseen, the hall still looks as it did; the bud is shut all the same');
      t.eq(toasts.filter((m) => m === text('dg.ur.flip.r2')).length, 0, 'nothing said yet');
      t.ok(go(t, 22, 12) && go(t, 18.4, 12), 'into the hall'); t.eq(room(), 'r2', 'the Drip Hall'); t.frames(3);
      t.ok(!st().lanterns['r2:l1'] && !st().lanterns['r2:l2'] && heardIn('oil_run', 'r2') === 1 && heardIn('creak', 'r2') >= 1, 'its lanterns go out as he comes in', heard.slice(-6));
      t.ok(until(t, () => door('r3:g1').k === 0, 70) >= 0, 'and the bud folds shut before him');
      t.eq(toasts.filter((m) => m === text('dg.ur.flip.r2')).length, 1, 'said once');
      t.ok(go(t, 18, 14.4) && go(t, 12.4, 14.4) && go(t, 11.4, 12.1), 'round the root to the bud'); D.look(WEST, 0); t.frames(3);
      t.eq(label(game), 'Look · Glowbud door', 'its prompt'); t.press('interact'); t.eq(beat()[0], text('ui.gate.glowbud_door.lamps'), 'it waits for its lanterns'); t.ok(!door('r3:g1').open, 'Kindle on the bud does not open it');
      const c0 = my().state['r2:s1']; t.eq(D.dungeon.hit('r2:s1'), !c0, 'the crystal turns'); t.frames(40); D.dungeon.hit('r2:s1'); t.frames(5);
      t.ok(!st().lanterns['r2:l1'] && !st().lanterns['r2:l2'] && toasts.includes(text('dg.ur.crystal')), 'and lights nothing: it says why');
      t.ok(go(t, 11.5, 11.3) && await kindle('r2:l1') && !door('r3:g1').open, 'one lantern, and it is still shut', [label(game), p.toArray()]);
      t.ok(go(t, 11.5, 12.7) && await kindle('r2:l2') && until(t, () => door('r3:g1').k === 1, 90) >= 0 && my().open['r3:g1'] === true, 'both, and it opens for good');
      { const n = toasts.filter((m) => m === text('dg.ur.crystal')).length; t.frames(40); D.dungeon.hit('r2:s1'); t.frames(5); t.eq(toasts.filter((m) => m === text('dg.ur.crystal')).length, n, 'with both alight the crystal has nothing to say'); }
      // the tunnel: oil in its lantern
      t.ok(go(t, 12, 12) && go(t, 8.3, 12), 'through it'); t.eq(room(), 'r3', 'the Rolled Tunnel'); t.frames(3);
      t.ok(heardIn('oil_run', 'r3') === 1 && toasts.filter((m) => m === text('dg.ur.flip.r3')).length === 1, 'the oil comes', heard.slice(-5));
      t.ok(go(t, 8.6, 13.6) && await kindle('r3:l1'), 'its lantern takes the light', [label(game), p.toArray()]);
      t.ok(mod(game).view.veins.some((v) => v.id === 'r3:^1' && v.sw.e.id === 'r3:l1' && v.t > 0) && st().hatches['r3:^1'], 'a gold vein runs to the hatch, and it opens');
      t.ok(go(t, 4, 12.6) && go(t, 2.9, 12, 0.15), 'to it'); await stair('r3:^1', 'Enter · The Oil Cellar', 'r11');
      // the Oil Cellar: three east, one south
      t.ok(go(t, A + 12.2, 5) && go(t, A + 12.9, 5, 0.12), 'behind the block'); D.look(EAST, 0); D.move(0, 1);
      t.ok(until(t, () => String(my().blocks['r11:b1']) === String([A + 17, 5]), 600) >= 0, 'three pushes east', my().blocks); D.move(0, 0); t.frames(25);
      t.ok(go(t, A + 15.8, 4.2) && go(t, A + 17, 3.95, 0.12), 'and round it'); D.look(SOUTH, 0); D.move(0, 1);
      t.ok(until(t, () => st().plates['r11:P1'], 200) >= 0, 'one south, onto the plate', my().blocks); D.move(0, 0); t.frames(10);
      t.eq(st().bridges['r11:bridge'], 0, 'the bridge wants its lanterns too');
      t.ok(go(t, A + 18.5, 4.2) && await kindle('r11:l2') && go(t, A + 11.5, 4.2) && await kindle('r11:l1'), 'both lanterns', [label(game), p.toArray()]);
      t.ok(until(t, () => st().bridges['r11:bridge'] === 1, 90) >= 0, 'and it grows');
      t.ok(go(t, A + 15, 4.4) && go(t, A + 15, 1.9, 0.15) && p.y > -0.05, 'over it'); face(t, E['r11:K1'], 0.4);
      await t.wait(130); t.eq(label(game), 'Open · Chest', 'the big chest'); t.press('interact'); beat();
      t.ok(my().bigKey === true && S.chests[ID + ':r11:K1'] === true, 'the Root Key'); t.ok(hint() !== 'ht.under_roots.5.n', 'its hint is over');
      t.ok(bars() === true, 'the boss door still has its other bar');
      // up again, and by the short way to the second half
      t.ok(go(t, A + 15, 4.6) && go(t, A + 11.95, 6.9, 0.2), 'back to the steps'); await stair('r11:^1', 'Enter · The Rolled Tunnel', 'r3');
      t.ok(go(t, 4, 12.6) && go(t, 8.3, 12) && go(t, 12, 12) && go(t, 12.5, 14.6) && go(t, 15, 14.6), 'through the tunnel and the hall to the south bud'); D.look(SOUTH, 0); t.frames(3);
      t.eq(label(game), 'Kindle · Glowbud door', 'its prompt'); await t.wait(130); t.press('interact');
      t.ok(until(t, () => door('r2:g1').k === 1, 90) >= 0 && go(t, 15, 17.4), 'it opens'); t.eq(room(), 'r6', 'and there is the dark run');
      t.eq([toasts.filter((m) => m === text('dg.ur.flip.r2')).length, toasts.filter((m) => m === text('dg.ur.flip.r3')).length].join(), '1,1', 'each change told once in all of it');
    } finally { game.ui.toast = toast; G2.sfx = sf; D.move(0, 0); D.lantern(false); }
  }],

  ['under_roots_depth: the annex and the whole dungeon by G.debug.dungeon.solve, in four orders: the game and the solver agree after every step; the wheel changes the two rooms, the boss door waits for both its bars', async (t) => {
    const { game, D } = t, sol = (await import('../../realms/dungeons/under_roots.js')).default.solution, i = (e, a) => sol.findIndex(([x, y]) => y === e && (!a || x === a));
    const at0 = {}, watch = (n, [act, ent], v) => { at0[`${act} ${ent}`] = { r2: v.lit['r2:l1'] + ',' + v.lit['r2:l2'], bud: D.dungeon.state().doors['r3:g1'], B: D.dungeon.state().doors['r7:B1'], bar: D.dungeon.state().bars['r7:B1'], key: !!game.S.dungeons[ID].bigKey }; };
    if (game.realms.id === ID) await D.realm('home');
    const r = await D.dungeon.solve(ID, { from: 'annex', step: watch });
    if (!t.ok(r.ok, 'from the hatch to the lift', r.bad)) return;
    t.eq([at0['kindle r10:l2'], at0['hit r10:s1'], at0['kindle r2:l1']].map((x) => `${x.r2} ${x.bud}`).join('; '), 'true,true true; false,false false; true,true true', 'Q: the hall\'s lanterns and its bud, before the wheel, after it, kindled again');
    t.eq(['open r11:K1', 'push r7:b1', 'unlock r7:B1'].map((k) => `${at0[k].key} ${at0[k].bar} ${at0[k].B}`).join('; '), 'true true false; true false false; true false true', 'B: the Root Key alone, the block on its plate, unlocked');
    // early (nothing done that the wheel does not need), late (the Glow Pit first, its block on the plate), the cellars by the bud in r5
    const wheel = i('r10:s1'), up = sol.slice(0, i('r5:$1') + 1), cellars = sol.slice(i('r4:^1'), i('r2:g1')), end = [['unlock', 'r7:B1'], ['clear', 'r8'], ['goto', 'r9:X1']];
    const west = [['kindle', 'r6:g1'], ...sol.slice(i('r6', 'clear'), i('r7:B1'))], quick = sol.slice(0, wheel + 1).filter(([a, e]) => a !== 'goto' && !['r3:&1', 'r4:c1'].includes(e));
    const orders = { early: [...quick, ['warp', 'r10:^1'], ['kindle', 'r2:l1'], ['kindle', 'r2:l2'], ['open', 'r3:&1'], ...sol.slice(i('r3:l1'))], late: [...up, ...west, ...cellars, ...end], 'by the bud in r5': [...up, ...cellars, ...west, ...end] };
    for (const [name, steps] of Object.entries(orders)) { const q = await D.dungeon.solve(ID, { steps }); t.ok(q.ok && q.n === steps.length, `${name}: ${q.n} of ${steps.length} steps`, q.bad); }
  }],

  ['Under the Roots, the flip left behind: after a quit in the same breath, a visit home, a dizzy spell and a quit in each room it is the same dungeon, and each change is shown once, where Pip can see it', async (t) => {
    const { game, D } = t, sol = (await import('../../realms/dungeons/under_roots.js')).default.solution;
    const toasts = [], toast = game.ui.toast; game.ui.toast = function (m, ...r) { toasts.push(String(m)); return toast.call(this, m, ...r); };
    const said = (k) => toasts.filter((m) => m === text(k)).length, S = () => game.S.dungeons[ID], st = () => D.dungeon.state(), door = () => mod(game).pz.doors.find((d) => d.e.id === 'r3:g1');
    const shut = (what) => t.ok(S().state.flip === true && !(S().lit || {})['r2:l1'] && !(S().lit || {})['r2:l2'] && !S().open['r3:g1'] && !door().open && door().col.active, `${what}: the wheel turned, the bud shut`, S());
    const again = async () => { await D.realm('home'); await D.realm(ID); t.frames(3); }, quit = async () => { game.saveAndQuit(); until(t, () => game.state === 'title', 200); D.loadSave(store.get(SAVE_KEY)); await settle(t); t.dlgDone(); t.frames(3); };
    /** at the wheel, all before it done */
    const ready = async () => { const r = await D.dungeon.solve(ID, { to: 'r10:s1', from: 'r10:l2' }); toasts.length = 0; return t.ok(r.ok, 'at the wheel', r.bad); };
    try {
      if (!await ready()) return;
      D.dungeon.hit('r10:s1'); t.frames(1);
      await quit();
      t.eq(D.dungeon.info().room, 'r1', 'quit in the same breath: Continue at the entrance'); shut('after a Continue');
      t.ok(!game.ui.dlg && door().k === 1 && st().lanterns['r2:l1'], 'the hall still to show it');
      t.ok(go(t, 15, 4) && go(t, 15, 9), 'into the hall'); t.frames(80);
      t.ok(said('dg.ur.flip.r2') === 1 && !st().lanterns['r2:l1'] && door().k === 0, 'there it is told and seen');
      await quit(); t.ok(door().k === 0 && !st().lanterns['r2:l1'], 'quit in the hall: dark from the start now'); D.dungeon.warp('r2'); t.frames(5); t.eq(said('dg.ur.flip.r2'), 1, 'and not told again'); shut('after that');
      D.dungeon.kindle('r2:l1'); await quit(); t.ok(S().lit['r2:l1'] && !door().open, 'one of the two kindled, a quit: one still to do');
      D.dungeon.warp('r2'); D.dungeon.kindle('r2:l2'); t.frames(3); t.ok(door().open, 'both: open');
      await again(); t.ok(door().open && door().k === 1 && S().state.flip === true, 'home and back: open still');
      D.dungeon.warp('r3'); t.frames(5); t.eq(said('dg.ur.flip.r3'), 1, 'the tunnel\'s, once'); await quit(); D.dungeon.warp('r3'); t.frames(5); t.eq(said('dg.ur.flip.r3'), 1, 'and never again');
      // dizzy while it still turns; home before he has seen a thing
      if (!await ready()) return;
      D.dungeon.hit('r10:s1'); t.frames(10); game.S.hp = 1; D.god(false); D.down();
      until(t, () => game.player.state !== 'dizzy' && !game.trans, 600); t.frames(60);
      t.ok(D.dungeon.info().room === 'r1' && !game.ui.dlg, 'dizzy: awake at the entrance, no line about pipes'); shut('dizzy');
      D.god(true); await again(); shut('home and back'); t.ok(door().k === 1, 'unseen, it waits'); D.dungeon.warp('r2'); t.frames(70); t.ok(door().k === 0 && said('dg.ur.flip.r2') === 1, 'then shows itself');
      // in the cellars: a quit in each keeps what was done there
      const r = await D.dungeon.solve(ID, { from: 'r3:l1', to: 'r11:K1' });
      t.ok(r.ok, 'to the Oil Cellar\'s bridge', r.bad); const b = JSON.stringify(S().blocks);
      await quit(); t.ok(D.dungeon.info().room === 'r1' && st().bridges['r11:bridge'] === 1 && st().hatches['r3:^1'] && st().hatches['r4:^1'] && JSON.stringify(S().blocks) === b && st().plates['r11:P1'], 'quit in the Oil Cellar: bridge, block and hatches as he left them', st());
      mod(game).pull(mod(game).pz.levers.find((l) => l.e.id === 'r11:r1')); t.frames(60);
      t.ok(!st().plates['r11:P1'] && st().bridges['r11:bridge'] === 1, 'its lever takes the block home; the bridge stays');
    } finally { game.ui.toast = toast; D.god(true); }
  }],

  ['Under the Roots, any order: twice 170 moves picked at random from what the solver allows, with a visit home or a quit now and then, and after each the game is as the solver has it; what the solver does not offer the game refuses', async (t) => {
    const { game, D } = t, { compile, machine } = await import('../../realms/dungeon-compile.js');
    const data = (await import('../../realms/dungeons/under_roots.js')).default, c = compile(data), T = c.tiles, M = machine(c), raised = (s) => M.raise(s.f, s.bl, M.region(s.pos, s.f, s.bl)) || s.f;
    const plate = Object.fromEntries(M.blocks.map((b) => [b.id, Object.values(c.ents).find((e) => e.glyph === 'P' && e.room === b.room).t])), far = (a, b) => Math.abs(T.col[a] - T.col[b]) + Math.abs(T.row[a] - T.row[b]);
    for (const seed of [40308, 5]) {
      let rnd = seed, s = M.start(); const pick = (n) => { rnd = (Math.imul(rnd, 1103515245) + 12345) >>> 0; return (rnd >>> 8) % n; };
      // (four in ten something new, four a block nearer its plate, the rest anything at all: left to chance alone it would push blocks all day)
      const steps = [], states = [], seen = new Set(), offers = [];   // offers: [step, entity, the solver's, the game's]
      for (let k = 0; k < 170; k++) {
        const f = raised(s), ms = M.moves(f, s.bl, M.region(s.pos, f, s.bl)), r = pick(10);
        const fresh = ms.filter((m) => !['push', 'pull', 'warp'].includes(m.act) && !seen.has(m.act + ' ' + m.ent)), near = ms.filter((m) => m.act === 'push' && far(m.to, plate[m.ent]) < far(s.bl[M.blocks.findIndex((b) => b.id === m.ent)], plate[m.ent]));
        const L = r < 4 && fresh.length ? fresh : r < 8 && near.length ? near : ms, m = L[pick(L.length)], step = k % 30 === 29 ? ['visit', k % 60 === 59 ? 'quit' : 'home'] : [m.act, m.ent, m.dir].filter(Boolean);
        steps.push(step); states.push((s = M.step({ ...s, f }, step))); if (step[0] !== 'visit') seen.add(m.act + ' ' + m.ent);
      }
      const r = await D.dungeon.solve(ID, { steps, step: (n) => {
        // every lantern, bud, hatch, stair and lock Pip can get to now: offered by both or by neither
        const x = states[n], f = raised(x), R = M.region(x.pos, f, x.bl), can = new Set(M.moves(f, x.bl, R).map((m) => m.act + ' ' + m.ent)), P = mod(game).pz, my = game.S.dungeons[ID], own = !!game.S.abilities.lantern;
        const near = (e) => (e.lands || [...M.nb4(e.t), ...(T.cls[e.t] === 2 ? [e.t] : [])]).some((u) => R[u] && Math.abs(T.dig[u] - T.dig[e.t]) <= 1);
        const seen1 = (e) => !mod(game).held(my, e, [e.room]);   // (what the flip changed is his to use once he has walked in and seen it)
        for (const k of P.kindles) if (near(c.ents[k.ent.id]) && seen1(k.ent)) offers.push([n, k.ent.id, can.has('kindle ' + k.ent.id), own && !k.off && !k.wont]);
        for (const w of P.ways) if (near(c.ents[w.e.id])) { offers.push([n, w.e.id, can.has('warp ' + w.e.id), w.open]); if (w.kindle) offers.push([n, w.e.id + ' lid', can.has('kindle ' + w.e.id), own && !w.open]); }
        for (const d of P.doors) if ('LB'.includes(d.e.glyph) && !d.open && near(c.ents[d.e.id])) offers.push([n, d.e.id, can.has('unlock ' + d.e.id), d.e.glyph === 'L' ? my.keys > 0 : !!my.bigKey && !d.use.barred]);
      } });
      t.ok(r.ok, `${seed}: ${r.n} moves alike`, r.bad);
      const bad = offers.filter(([, , a, b]) => a !== b), at0 = (e) => steps.findIndex(([, x]) => x === e);
      t.ok(['r10:s1', 'r11:K1', 'r7:B1'].every((e) => at0(e) >= 0) && seen.size > 40, `${seed}: the wheel, the Root Key and the boss door were among them, and ${seen.size} different things`);
      t.ok(offers.length > 1000 && !bad.length, `${seed}: ${offers.length} offers compared`, bad.slice(0, 5));
      t.note(seed, { offers: offers.length, wheel: at0('r10:s1'), key: at0('r11:K1'), boss: at0('r7:B1') });
    }
  }],

  ['Under the Roots, the stairs: one press one trip; a quit or a dizzy spell on the way leaves nothing behind; a block on the landing moves him to the next tile; a hatch whose cellar is not built is sealed', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    const E = W.dungeon.ents, p = game.player.pos, room = () => D.dungeon.info().room, on = (e) => { const [x, z] = mod(game).tileXZ(E[e].lands[0]); D.teleport(x, z, 0, 0); t.frames(2); };
    D.give('lantern'); D.freezeAI(true); D.dungeon.open('r4:^1'); D.dungeon.open('r3:^1'); t.frames(3);
    on('r4:^1'); t.ok(D.dungeon.stair('r4:^1') === true && D.dungeon.stair('r4:^1') === false, 'a second press on the way does nothing');
    until(t, () => !game.trans, 120); t.frames(2);
    t.ok(room() === 'r10' && game.world.tileAt(p.x, p.z) === E['r10:^1'].lands[0] && Math.abs(game.view.yaw - Math.PI * 0.75) < 0.01 && !D.dungeon.info().fading, 'beside the steps, looking into the room', [room(), game.view.yaw]);
    t.eq((D.dungeon.waves().live.r10 || {}).alive, 3, 'its Dimlings are up');
    D.dungeon.stair('r10:^1'); until(t, () => !game.trans, 120); t.frames(30);
    t.ok(room() === 'r4' && game.enemies.filter((e) => e.alive).length === 3 && !game.darkRoom && game.roomDark === 0, 'up again: they stay below, the light is there at once', [room(), game.enemies.length, game.roomDark]);
    // a quit in the fade; dizzy in the fade
    D.dungeon.stair('r4:^1'); t.frames(5); game.saveAndQuit(); until(t, () => game.state === 'title', 200); D.loadSave(store.get(SAVE_KEY)); await settle(t); t.dlgDone(); t.frames(3);
    t.ok(room() === 'r1' && !D.dungeon.info().fading && !game.trans, 'quit on the way down: at the entrance, free to go', D.dungeon.info());
    on('r4:^1'); D.god(false); game.S.hp = 1; D.dungeon.stair('r4:^1'); t.frames(5); D.down(); until(t, () => game.player.state !== 'dizzy' && !game.trans, 600); t.frames(5);
    t.ok(room() === 'r1' && !D.dungeon.info().fading, 'dizzy on the way down: awake at the entrance', D.dungeon.info()); D.god(true);
    // the block stands where he would come out
    const w = game.world.dungeon, edge = MARGIN / TILE, cell = (u) => [(u % w.tiles.w) - edge, Math.floor(u / w.tiles.w) - edge], L = w.ents['r11:^1'].lands;
    (game.S.dungeons[ID].blocks || (game.S.dungeons[ID].blocks = {}))['r11:b1'] = cell(L[0]); t.frames(3);
    on('r3:^1'); D.dungeon.stair('r3:^1'); until(t, () => !game.trans, 120); t.frames(2);
    t.eq(game.world.tileAt(p.x, p.z), L[1], 'the block on the first landing: he comes out on the second');
    // without its cellars (they come in a later step: `levelsToCome`) a hatch is sealed, and the rest of the dungeon stands
    const { DUNGEON_DATA } = await import('../../realms/recipes/dungeon.js'), whole = DUNGEON_DATA[ID], up = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !/^r1[01]\b/.test(k)));
    DUNGEON_DATA[ID] = { ...whole, levels: { L1: whole.levels.L1 }, levelsToCome: { LA: 'later' }, rooms: whole.rooms.filter((r) => r.level === 'L1'), entities: up(whole.entities), spawns: up(whole.spawns), flip: undefined, solution: null };
    try {
      if (!await enter(t)) return;
      D.give('lantern'); D.dungeon.warp('r4'); t.frames(3); const h = game.world.dungeon.ents['r4:^1'];
      t.ok(h.sealed && D.dungeon.state().hatches['r4:^1'] === false, 'a sealed hatch'); D.teleport(...at(game.world, 23, 11), Math.PI, 0); t.frames(3); face(t, h, 0.3);
      t.eq(label(game), 'Look · Root hatch', 'its prompt, Lantern in hand'); await t.wait(130); t.press('interact'); t.frames(3);
      t.eq(game.ui.dlg && String(game.ui.dlg.lines[0]), text('dg.hatch.sealed'), 'what it says'); t.dlgDone();
    } finally { DUNGEON_DATA[ID] = whole; await D.realm('home'); }
  }],
];
export default tests;
