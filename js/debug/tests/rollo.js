// The `bosses` in-page suite's tests of Sir Rollo (S-061a; js/boss/rollo.js), registered by js/debug/tests/bosses.js. They play in the
// dungeon his def names (BOSS_DEFS['under_roots:rollo'].realm) and take every place from its hall (W.arenas.rollo).
//   the way in        on foot through the boss door: the fight starts two tiles in, vines seal the door, the card, he uncurls
//   roll              the stripe is drawn ≥ 0.55 s before it can hurt and is his contact's width; it is locked before he goes; the
//                     bonk on each of the four walls: gold for 1.2 s; it hurts once in its way, not beside it, nor past its end at a wall
//                     he grazes
//   his walk          to 4.6 m from Pip on the hall's inner side; the rest between moves, shorter below half health
//   pebbles           three circles, none within 1.6 m of Pip; five in phase 2, one on him; they hurt inside a circle only
//   sulk              forced at 75, 50 and 25 %, after an opening, not in it; no attack in it; the sword moves him 3 m (C 5 m) along
//                     the arrow and takes nothing; 12 s and he goes on, and the next sulk says again what to do; his grumble goes along
//                     with him, clear of the boss bar
//   the arrow         drawn at every distance from which the next hit ends in a plate, to the plate's middle, gold, and that plate's ring up
//   a pit-plate       knocked into r8:P2: the plate clicks, the roots hold him, 3.0 s of gold, every hit counts, no shrug
//   after a plate     an attack before the next sulk, and that one 4.4 m or more from every plate, whichever sword
//   dizzy             Pip wakes at the entrance, what he opened is open, the hall is open, Rollo is whole and asleep
//   nothing is left   quit, or get dizzy, in the middle of each move; Continue is at the entrance
//   the handover      three lines, the door seen and heard as it opens, no vines on it, rolloCalm, Talk; the same save when skipped; he
//                     naps once Pip has been away; the win kept when Pip goes in the second he sits down
//   his armour        S-061b: walking and rolling the sword clinks off him (the string still ends in a shrug, and a hint says why);
//                     stamping, getting his breath back and dizzy he feels it
//   Watch again       from the Field Notes: in his dungeon only, from a dark room and from afar in his hall's light
//   Wake              S-061b: walking up to him napping starts nothing, Use does: the Rematch card, 55 HP, both doors sealed, five pebbles
//                     from 75 %, the same three sulks; 60 gems once, calmed × 2 in the Bestiary, no handover; dizzy, a quit in the middle
//                     and a save as he bursts
//   at Miso's         S-061b: his plushie's row, its picture, bought once; nothing of him in the tracker before Wenna wakes
//   his balance       S-061b: rollo-bots.js; one seed here, the bible's table in `bosses-heavy`
//   in budget         his busiest frames ≤ 120 draw calls
//   a GLB             the brief's six nodes are enough for the curl
import { EV } from '../../events.js';
import { BOSS_DEFS } from '../../boss/defs.js';
import { PEBBLES, SULK_GAP } from '../../boss/rollo.js';
import { plateGap } from '../../boss/arena.js';
import { hintReset } from '../../entities.js';
import { entries } from '../../bestiary.js';
import { completion } from '../../completion.js';
import { store } from '../../core.js';
import { SAVE_KEY } from '../../data.js';
import { t as text } from '../../text/index.js';
import { actors as TA, combat as TC } from '../../tune.js';
import { rec, stubHurt } from './wp5.js';
import { ROWS, byState, fightOnce, inBand, kept, median, play, short, tuned } from './rollo-bots.js';

const KEY = 'under_roots:rollo', DEF = () => BOSS_DEFS[KEY], REALM = () => DEF().realm, M = () => DEF().moves;
const until = (t, cond, max) => { for (let i = 0; i < max; i++) { if (cond()) return i; t.frames(1); } return cond() ? max : -1; };
const boss = (t) => t.game.bosses[KEY], hall = (t) => t.game.world.arenas.rollo;
/** the sulk hint's first words as the pill shows them */
const SULK = () => text('home.rollo.hint.sulk').split(/[{.!]/)[0].trim();
const FLAGS = ['handover:' + KEY, 'nap:' + KEY, 'scene:handover-rollo', 'rolloCalm'];
/** the save as if he had never been met, the boss door open */
function unmet(t) {
  const S = t.game.S, id = REALM();
  for (const k of FLAGS) delete S.flags[k];
  delete S.bosses[KEY]; delete S.rematches[KEY];
  S.dungeons[id] = { bigKey: true, open: { 'r7:L1': true, 'r7:B1': true }, rooms: { r7: true, r8: true } };
}
/** into his dungeon, unmet, Pip in the doorway → its World */
async function enter(t) {
  const { game, D } = t;
  if (game.fight) game.endFight(false);
  if (game.realms.id === REALM()) await D.realm('home');
  unmet(t);
  const r = await D.realm(REALM());
  if (!t.ok(r && game.realms.id === REALM() && hall(t) && boss(t), 'in his dungeon, he is there', { r, arenas: Object.keys(game.world.arenas) })) return null;
  game.S.hp = game.S.maxHp; t.clearEnemies(); t.resetPlayer(); D.god(false);
  D.setView('fp'); D.freezeAI(false);
  game.spawnT = 1e9;
  return game.world;
}
/** home again, the save as before he was met */
async function leave(t) {
  const { game, D } = t;
  D.move(0, 0); D.seed(null); D.setView('fp');
  if (game.cutscene) game.dropScenes();
  if (game.fight) game.endFight(false);
  if (game.player.state === 'dizzy') { game.player.state = 'normal'; game.ui.setDizzy(false); }
  if (game.realms.id !== 'home') await D.realm('home');
  for (const k of FLAGS) delete game.S.flags[k];
  delete game.S.bosses[KEY]; delete game.S.dungeons[REALM()];
  game.S.hp = game.S.maxHp;
}
/** a fresh fight past its intro: him at (x, z) off his spot, at rest and uncurled, Pip `d` m from him along yaw `ang` */
function fight(t, d = 5, ang = Math.PI, x = 0, z = 0) {
  const { game, D } = t, a = hall(t);
  if (game.fight) game.endFight(true);
  t.clearEnemies(); t.resetPlayer(); game.S.hp = game.S.maxHp;
  D.teleport(a.x + Math.sin(a.entAng) * 9, a.z + Math.cos(a.entAng) * 9, a.entAng + Math.PI, 0);
  if (!game.fight) game.startFight(KEY);
  until(t, () => game.fight.phase === 'fight', 200);
  t.frames(30);
  const b = boss(t);
  b.clearTells(); b.vel.set(0, 0); b.set('walk', 0); b.cool = 99; b.pos.set(a.x + x, a.h, a.z + z); b.prev.copy(b.pos);
  stand(t, d, ang);
  return b;
}
/** Pip `d` m from him along yaw `ang`, looking at him */
function stand(t, d, ang) {
  const b = boss(t), x = b.pos.x + Math.sin(ang) * d, z = b.pos.z + Math.cos(ang) * d;
  t.D.teleport(x, z, ang + Math.PI, 0); t.D.lookAt(b.pos.x, b.pos.y + 0.6, b.pos.z);
  t.frames(2);
}
/** until Continue has ended: the title gone, the swap into the saved realm over, no fade left. The swap loads in real time
 *  behind the held fade, so it waits in real time (up to 60 s: a CI runner needs a few), not for a number of frames */
async function continued(t) {
  const { game } = t, back = () => game.state === 'play' && !game.trans && !game.realms.busy, t0 = performance.now();
  while (!back() && performance.now() - t0 < 60_000) { t.frames(2); await t.wait(10); }
  return t.ok(back(), 'Continue', { state: game.state, trans: game.trans && game.trans.phase, busy: game.realms.busy });
}
/** Save & Quit, then Continue → once Pip is back in the world (a dungeon's swap waits for its files: real time as well as frames) */
async function quitAndBack(t, atTitle = null) {
  const { game } = t;
  game.saveAndQuit();
  t.ok(until(t, () => game.state === 'title', 120) >= 0, 'to the title');
  if (atTitle) atTitle();
  t.frames(40); game.continueGame();
  return continued(t);
}
/** the names of the sounds played until off() */
function heard(t) {
  const A = t.G.audio, sf = A.sfx, got = [];
  A.sfx = function (n, ...r) { got.push(n); return sf.call(this, n, ...r); };
  return { got, n: (k) => got.filter((q) => q === k).length, off() { A.sfx = sf; } };
}
/** how far over his floor the drawn body is (m): its lowest point, and the lowest within 0.4 m of his middle */
function lowest(b) {
  const out = { all: 9, middle: 9 }, s = Math.sin(b.facing), c = Math.cos(b.facing), v = b.pos.clone();
  b.root.updateMatrixWorld(true);
  b.nodes.loaf.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const P = o.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); const y = v.y - b.arena.h, z = (v.x - b.pos.x) * s + (v.z - b.pos.z) * c; out.all = Math.min(out.all, y); if (Math.abs(z) < 0.4) out.middle = Math.min(out.middle, y); }
  });
  return out;
}
/** the arrow as it is drawn: null when it is not, else { gold, end (its tip), len (m from its first corner to its tip) } */
function arrow(t) {
  const a = boss(t).arrow;
  if (!a || !a.active || !a.m.visible || !a.m.parent) return null;
  const P = a.m.geometry.attributes.position, n = a.m.geometry.drawRange.count, C = a.m.geometry.attributes.color, tip = [P.getX(n - 1), P.getZ(n - 1)], x = (P.getX(n / 2) + P.getX(n / 2 + 1)) / 2, z = (P.getZ(n / 2) + P.getZ(n / 2 + 1)) / 2;
  const is = (hex) => { const c = new t.THREE.Color(hex); return Math.abs(C.getX(n - 1) - c.r) + Math.abs(C.getY(n - 1) - c.g) + Math.abs(C.getZ(n - 1) - c.b) < 0.02; };
  return { gold: is(TA.chance), cream: is(TA.dangerEdge), end: tip, len: Math.hypot(tip[0] - x, tip[1] - z), through: a.m.children[0].material.opacity };
}
const count = (t, kind) => t.G.fx.ground.count(kind);
/** nothing of his on the floor */
const clean = (t) => ['stripe', 'zone', 'arrow', 'band'].map((k) => k + ' ' + count(t, k)).filter((s) => !s.endsWith(' 0')).join();

export default [
  ['Sir Rollo: the way in on foot: his fight starts two tiles in, vines seal the boss door, the card names him, he uncurls', async (t) => {
    const { game, D } = t, W = await enter(t);
    if (!W) return;
    try {
      const a = hall(t), b = boss(t), p = game.player.pos, dn = a.door, door = () => D.dungeon.waves().sealed;
      t.eq([b.state, b.curl, b.dist() > 3].join(), 'sleep,1,true', 'he sleeps on his spot, curled up');
      t.eq([b.pos.x, b.pos.z].join(), [a.x, a.z].join(), 'on his spot');
      D.teleport(dn.x, dn.z, Math.atan2(dn.nx, dn.nz), 0); t.frames(3);
      t.ok(!game.fight && !door().length, 'nothing in the doorway');
      D.move(0, 1);
      t.ok(until(t, () => !!game.fight, 240) >= 0, 'walking in starts it');
      D.move(0, 0);
      const deep = (p.x - dn.x) * dn.nx + (p.z - dn.z) * dn.nz;
      t.ok(deep >= 3.9 && deep < 4.4, `in the middle of the second tile (${deep.toFixed(2)} m past the door's)`);
      t.eq(t.G.audio.track ? t.G.audio.track() : 'boss', 'boss', 'the boss music');
      t.frames(60);
      t.eq(door().join(), dn.id, 'the vines close the way he came');
      const col = W.colliders.concat(W.dynamicColliders || []).find((c) => c.kind === 'ddoor' && c.id === dn.id);
      t.ok(!col || col.active !== false, 'and hold');
      const card = game.ui.bosscard.textContent;
      t.ok(card.includes('Sir Rollo') && card.includes('Tunnel-Flattener of Under the Roots'), 'his card: ' + card);
      { const im = game.ui.bosscard.querySelector('.badge img'), u = t.G.assets.url('ui', 'portrait_rollo'); t.ok(u ? im && im.src.endsWith(u.split('/').pop()) : game.ui.bosscard.querySelector('.badge').textContent === '!', 'with his face on it', im && im.src); }
      const n = until(t, () => game.fight.phase === 'fight', 200);
      t.ok(n > 0 && game.fight.t >= 2.4 && game.fight.t < 2.45, `an intro of 2.4 s (${game.fight.t.toFixed(2)})`);
      t.ok(b.curl === 0 && b.state === 'walk', 'he has uncurled');
      t.ok(b.dist() > 4 && b.dist() < 14, `Pip has walked in toward him (${b.dist().toFixed(1)} m)`);
      // the door holds Pip in
      D.teleport(dn.x, dn.z + dn.nz * 1.6, Math.atan2(-dn.nx, -dn.nz), 0); b.cool = 99; D.move(0, 1); t.frames(60); D.move(0, 0);
      t.ok((p.z - dn.z) * dn.nz + (p.x - dn.x) * dn.nx > 0.5, 'the vines keep him in');
    } finally { await leave(t); }
  }],
  ['Sir Rollo: roll: a stripe as wide as his contact, ≥ 0.55 s before it can hurt, locked 0.4 s before he goes; the bonk, on any wall, is gold for 1.2 s', async (t) => {
    const { game, D } = t;
    if (!await enter(t)) return;
    const R = M().roll, rows = [];
    try {
      const a = hall(t);
      for (const [name, ang, wall] of [['south', 0, (b) => a.z1 - b.pos.z], ['east', Math.PI / 2, (b) => a.x1 - b.pos.x], ['north', Math.PI, (b) => b.pos.z - a.z0], ['west', -Math.PI / 2, (b) => b.pos.x - a.x0]]) {
        // Pip between him and that wall, standing still: he is hit once, and thrown out of the way
        const b = fight(t, 5, ang), H = stubHurt(game), T = rec(game, [EV.TELEGRAPH]), t0 = game.clock.simTime;
        let lockYaw = null, went = null, first = null;
        try {
          t.ok(D.actors.boss('roll'), name + ': he is asked to roll');
          until(t, () => b.state === 'rollWind', 5);
          const s = b.tele;
          t.near(s.m.material.uniforms.uWidth.value, 3.34, 1e-6, name + ': the stripe is 3.34 m wide');
          t.near(s.m.material.uniforms.uLen.value, wall(b) - 0.8 + b.touchR, 0.15, name + ': and runs as far as he touches at the wall');
          until(t, () => b.locked, 60); lockYaw = b.cd;
          const lockT = game.clock.simTime;
          // he steps aside after the lock: the stripe stays
          D.teleport(b.pos.x + Math.sin(ang) * 5 + Math.cos(ang) * 0.6, b.pos.z + Math.cos(ang) * 5 - Math.sin(ang) * 0.6, null, 0);
          until(t, () => b.state === 'roll', 60); went = game.clock.simTime;
          t.near(went - t0, R.wind, 0.06, name + ': he winds up for 0.8 s');
          t.near(went - lockT, R.lock, 0.03, name + ': locked for the last 0.4 s');
          t.eq(b.cd, lockYaw, name + ': he goes where the stripe lay');
          t.ok(count(t, 'stripe') === 0 && b.curl === 1, name + ': a ball now');
          t.ok(until(t, () => b.state !== 'roll', 300) >= 0 && b.state === 'stunned' && b.opening, name + ': he bonks: gold');
          first = H.calls.length ? H.calls[0].t - T.got[0].t : null;
        } finally { H.restore(); T.off(); }
        t.eq(T.got.length && T.got[0].p.kind, 'charge', name + ': its telegraph');
        t.ok(first != null && first >= 0.55, name + `: ${first && first.toFixed(2)} s from the first sign to the hit`);
        t.ok(wall(b) < 1, name + `: at the wall (${wall(b).toFixed(2)} m)`);
        const n = until(t, () => !b.opening, 120);
        t.near(n / 60, R.open, 0.035, name + ': gold for 1.2 s');
        t.ok(b.state === 'recover' && b.curl === 0, name + ': himself again');
        t.ok(wall(b) > 2.2, name + `: come off it far enough for Pip to get behind him (${wall(b).toFixed(2)} m)`);
        rows.push([name, first && +first.toFixed(3), H.calls.length]);
      }
      t.note('rows', rows);
      // beside the stripe nothing happens; in it, one heart's half and no more
      for (const [off, hurt] of [[1.8, 0], [0, 1]]) {
        const b = fight(t, 5, 0), hp = game.S.hp;
        D.actors.boss('roll'); until(t, () => b.locked, 60);
        D.teleport(b.pos.x + Math.sin(b.cd) * 5 + Math.cos(b.cd) * off, b.pos.z + Math.cos(b.cd) * 5 - Math.sin(b.cd) * off, null, 0);
        until(t, () => b.state === 'recover', 400);
        t.eq(hp - game.S.hp, hurt, `${off} m off its middle: ${hurt} HP`);
      }
      // grazing a wall he touches farther along it than his middle ever comes: the stripe says how far
      for (const deg of [10, 20]) for (const [past, hurt] of [[0.15, 0], [-0.25, 1]]) {
        const b = fight(t, 5, 0, 0, 0), hp = game.S.hp, w = Math.PI + (deg * Math.PI) / 180;
        b.pos.set(a.x0 + 2, a.h, a.z1 - 4); b.prev.copy(b.pos);
        const put = (yaw, d) => D.teleport(b.pos.x + Math.sin(yaw) * d, b.pos.z + Math.cos(yaw) * d, null, 0);
        put(w, 5); D.actors.boss('roll'); until(t, () => b.locked, 60);
        t.near(b.tele.len, (b.pos.x - a.x0 - 0.8) / -Math.sin(b.cd) + b.touchR, 0.05, `${deg}° to the wall: the stripe's length`);
        put(b.cd, b.tele.len + past);
        until(t, () => b.state === 'recover', 400);
        t.eq(hp - game.S.hp, hurt, `${deg}° to the wall, ${past} m past the stripe's end: ${hurt} HP`);
      }
      // what he sounds like: winding himself up
      { const b = fight(t, 5, 0), S = heard(t); try { D.actors.boss('roll'); until(t, () => b.state === 'rollWind', 5); t.eq(S.n('rolloCrunch'), 1, 'the crunch as he curls up'); } finally { S.off(); } }
    } finally { await leave(t); }
  }],
  ['Sir Rollo: between moves he trundles to 4.6 m from Pip on the inner side of the hall, and rests 1.6 to 2.6 s, below half health 1.2 to 2.0 s', async (t) => {
    const { D } = t;
    if (!await enter(t)) return;
    try {
      const a = hall(t), p = t.game.player.pos, mx = (a.x0 + a.x1) / 2, mz = (a.z0 + a.z1) / 2;
      for (const [x, z] of [[a.x0 + 2, a.z0 + 9], [a.x1 - 2, a.z1 - 3], [mx, a.z1 - 1.5]]) {
        const b = fight(t, 5, 0);
        D.teleport(x, z, null, 0);
        b.pos.set(x + (x < mx ? -1 : 1), a.h, z + 4); b.clampArena(); b.prev.copy(b.pos);   // (on the wrong side of him)
        t.frames(600);
        const d = b.dist(), c = Math.hypot(mx - p.x, mz - p.z), dot = ((b.pos.x - p.x) * (mx - p.x) + (b.pos.z - p.z) * (mz - p.z)) / (d * c);
        t.ok(b.state === 'walk' && Math.abs(d - 4.6) < 0.35 && dot > 0.98, `Pip at ${(x - a.x0).toFixed(0)}, ${(z - a.z0).toFixed(0)}: ${d.toFixed(2)} m off, on the inner side`, { d, dot });
      }
      const b = fight(t, 5, 0), span = () => { const q = Array.from({ length: 300 }, () => b.runner.coolDown()); return [Math.min(...q), Math.max(...q)]; };
      for (const [hp, lo, hi] of [[44, 1.6, 2.6], [23, 1.6, 2.6], [22, 1.2, 2.0], [3, 1.2, 2.0]]) { b.hp = hp; const [q0, q1] = span(); t.ok(q0 >= lo && q0 < lo + 0.1 && q1 <= hi && q1 > hi - 0.1, `at ${hp} HP he rests ${lo} to ${hi} s`, [q0, q1]); }
    } finally { await leave(t); }
  }],
  ['Sir Rollo: the arrow is there at every distance from which the next hit ends in a plate: gold, on to the plate\'s middle, that plate\'s ring up; cream in the open', async (t) => {
    const { game, D } = t;
    if (!await enter(t)) return;
    try {
      const a = hall(t), P = a.plates.find((q) => q.id === 'r8:P2'), rows = [];
      for (const cam of ['fp', 'tp']) {
        const b = fight(t, 2, 0);
        D.setView(cam, { instant: true }); D.actors.boss('sulk'); t.frames(40);
        for (const d of [0.05, 0.3, 0.8, 1.3, 1.7, 2.0, 2.3, 3.0, 3.8]) {
          b.st = 12; b.pos.set(P.x - d, a.h, P.z); b.prev.copy(b.pos); stand(t, 1.9, -Math.PI / 2); t.frames(20);
          const A = arrow(t), where = `${cam}, ${d} m`, H = b.rings.map((r) => r.m.material.uniforms.uH.value), i = a.plates.indexOf(P);
          if (!t.ok(b.aim && b.aim.plate === P && A, where + ': drawn', { aim: b.aim && b.aim.plate, A })) continue;
          t.ok(A.gold && A.through > 0.9 && Math.hypot(A.end[0] - P.x, A.end[1] - P.z) < 0.25 && A.len >= 1.3, where + ': gold, whole, to the middle of it', A);
          t.ok(b.lined && H.every((h, k) => (k === i ? h > 0.7 : h === 0.5)), where + ': its ring stands up', H);
          rows.push([where, +A.len.toFixed(2)]);
        }
        // (and one hit from the nearest does it)
        b.st = 12; b.pos.set(P.x - 2, a.h, P.z); b.prev.copy(b.pos); stand(t, 1.9, -Math.PI / 2); t.frames(20);
        t.press('attack'); t.ok(until(t, () => b.state === 'plated', 60) >= 0, cam + ': the hit it promised');
        const c = fight(t, 2, 0); D.setView(cam, { instant: true }); D.actors.boss('sulk'); t.frames(40); stand(t, 1.9, 0); t.frames(10);
        const A = arrow(t);
        t.ok(A && A.cream && !A.gold && !c.lined && c.rings.every((r) => r.m.material.uniforms.uH.value === 0.5), cam + ': in the open, cream', A);
        // far off, or not looking his way: none
        stand(t, 8, 0); t.frames(5); t.ok(!arrow(t), cam + ': none from 8 m');
      }
      t.note('rows', rows);
    } finally { await leave(t); }
  }],
  ['Sir Rollo: pebbles: three circles, none within 1.6 m of Pip; five in phase 2, one right on him; only a circle hurts, 1.3 s after it is drawn', async (t) => {
    const { game, D } = t;
    if (!await enter(t)) return;
    try {
      for (let seed = 1; seed <= 6; seed++) for (const two of [false, true]) {
        const b = fight(t, 5, 0.6 * seed), p = game.player.pos;
        D.seed(seed);
        if (two) { b.hp = Math.floor(b.maxHp * 0.5) - 1; b.sulks = 2; }
        const H = stubHurt(game), t0 = game.clock.simTime;
        try {
          D.actors.boss('pebbles'); until(t, () => b.state === 'pebbleWind', 5);
          const q = b.marks.map((m) => ({ d: Math.hypot(m.x - p.x, m.z - p.z), r: m.zone.r })), where = `seed ${seed}, phase ${two ? 2 : 1}`;
          t.eq(q.length, two ? 5 : 3, where + ': circles');
          t.eq(count(t, 'zone'), q.length, where + ': all drawn');
          t.ok(q.every((m) => m.r === 1), where + ': of 1 m');
          t.eq(q.filter((m) => m.d < PEBBLES.clear).length, two ? 1 : 0, where + ': within 1.6 m of him', q);
          if (two) t.ok(q[0].d < 1e-6, where + ': and that one right on him');
          until(t, () => b.state === 'recover', 120);
          t.near(game.clock.simTime - t0, 1.3, 0.05, where + ': they land after 1.0 + 0.3 s');
          t.eq(H.calls.length, two ? 1 : 0, where + ': hurt');
          t.eq(count(t, 'zone'), 0, where + ': the circles are gone');
        } finally { H.restore(); }
        t.near(until(t, () => b.state === 'walk', 90) / 60, 0.8, 0.04, 'then he rests 0.8 s');
      }
      // out of the circle in time: nothing; in it: one
      for (const out of [true, false]) {
        const b = fight(t, 5, 0), hp = game.S.hp;
        b.hp = 20; b.sulks = 2; D.seed(3); D.actors.boss('pebbles'); until(t, () => b.state === 'pebbleFall', 90);
        t.ok(game.projectiles.length === 5 && game.projectiles.every((q) => q.harmless && q.pos.y > 3), 'five pebbles on their way down');
        if (out) { const q = b.marks[0], s = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [q.x + Math.sin(k * 0.785) * 1.3, q.z + Math.cos(k * 0.785) * 1.3]).find(([x, z]) => b.marks.every((m) => Math.hypot(m.x - x, m.z - z) > 1.05)); D.teleport(s[0], s[1], null, 0); }
        until(t, () => b.state === 'recover', 60); t.frames(2);
        t.eq(hp - game.S.hp, out ? 0 : 1, out ? 'a step out of it: nothing' : 'staying: 1 HP');
      }
    } finally { await leave(t); }
  }],
  ['Sir Rollo: he sulks as his HP crosses 75, 50 and 25 %, never inside an opening; no attack in it, the sword takes nothing; after 12 s he goes on', async (t) => {
    const { game, D } = t;
    if (!await enter(t)) return;
    const S = M().sulk;
    try {
      const b = fight(t, 5, 0), T = rec(game, [EV.TELEGRAPH, EV.BOSS_HIT]);
      try {
        const C = game.ui.coach, says = () => (game.ui.coachEl.classList.contains('show') ? game.ui.coachEl.textContent : '');
        C.stop(); C.hint = null; C.hints.length = 0; hintReset('rollo-sulk');
        b.hp = 34; t.frames(5); t.eq(b.state, 'walk', '34 of 44: not yet');
        b.hp = 33; t.frames(2); t.eq(b.state, 'sulk', '33 of 44 (75 %): he curls up');
        t.ok([...document.querySelectorAll('.floater')].some((e) => e.textContent === text('home.rollo.sulk')), 'saying so: ' + text('home.rollo.sulk'));
        t.eq(count(t, 'band'), 3, 'the three plates glow');
        t.frames(2); t.ok(says().includes(SULK()) && C.hint.life === 7000, 'the pill says what to do, for 7 s', says());
        t.frames(30); t.ok(b.curl === 1 && b.ballR === 0.8, 'a ball of 1.6 m');
        b.cool = 0; const n = until(t, () => b.state !== 'sulk', 13 * 60);
        t.near((n + 32) / 60, S.timeout, 0.06, 'for 12 s');
        t.eq(T.got.filter((q) => q.type === EV.TELEGRAPH).length, 0, 'without one attack');
        t.ok(b.state === 'recover' && !clean(t), 'then he uncurls, nothing left on the floor', clean(t));
        t.ok([...document.querySelectorAll('.floater')].some((e) => e.textContent === text('home.rollo.unsulk')), 'grumbling: ' + text('home.rollo.unsulk'));
        C.hint = null; C.hints.length = 0;   // (the first pill's time is up)
        until(t, () => b.curl === 0, 60); b.cool = 99;
        t.eq(b.hp, 33, 'no penalty'); t.frames(60); t.ok(b.state === 'walk', 'and does not sulk again at 75 %');
        // in an opening it waits for the end of it
        b.openFor('stunned', 1.2); b.hp = 21; t.frames(60);
        t.ok(b.state === 'stunned' && b.opening, '50 % crossed in an opening: the opening goes on');
        t.ok(until(t, () => b.state === 'sulk', 30) >= 0, 'he sulks after it');
        t.frames(3); t.ok(says().includes(SULK()), 'and the pill says again what to do', says());
        b.st = 0; until(t, () => b.state === 'walk', 90); b.cool = 99; b.hp = 11; t.frames(2);
        t.eq(b.state, 'sulk', '25 %: the last time');
        b.st = 0; until(t, () => b.state === 'walk', 90); b.cool = 99; b.hp = 3; t.frames(30); t.eq(b.state, 'walk', 'and no more');
      } finally { T.off(); }
    } finally { await leave(t); }
  }],
  ['Sir Rollo: a hit sends the ball 3 m along the swing (the C chop 5 m), where the arrow pointed, off the walls; it costs him nothing and he shrugs nothing off', async (t) => {
    const { game, D } = t;
    if (!await enter(t)) return;
    try {
      const a = hall(t), H = rec(game, [EV.HIT, EV.BOSS_HIT]);
      try {
        for (const cam of ['fp', 'tp']) for (const [name, ang, x, z] of [['in the open', 0.4, 0, 6], ['at a wall', 0, 14, -10.6]]) {
          const where = `${cam}, ${name}`, b = fight(t, 2.0, ang, x, z);
          D.setView(cam, { instant: true }); D.actors.boss('sulk'); t.frames(40); stand(t, 2.0, ang); t.frames(10);
          const p0 = [b.pos.x, b.pos.z], aim = b.aim, hp = b.hp, k = b.knocks || 0, drawn = arrow(t), S = heard(t);
          if (!t.ok(aim && count(t, 'arrow') === 1, where + ': an arrow', { aim, st: b.state })) { S.off(); continue; }
          H.got.length = 0;
          t.press('attack'); t.ok(until(t, () => b.knock, 30) >= 0, where + ': the swing moves him'); S.off();
          t.eq(S.n('rolloCrunch'), 1, where + ': with a crunch');
          const path = b.knock, end = aim.pts[aim.pts.length - 1];
          t.ok(drawn && drawn.cream, where + ': the arrow is on the floor, cream', drawn);
          t.near(path.len, 3, 1e-6, where + ': 3 m');
          t.near(until(t, () => !b.knock, 60) / 60, 0.4, 0.12, where + ': in 0.4 s (and the hit-stop)');
          t.ok(Math.hypot(b.pos.x - end[0], b.pos.z - end[1]) < 0.35, where + `: to where the arrow ended (${Math.hypot(b.pos.x - end[0], b.pos.z - end[1]).toFixed(2)} m off)`, { end, at: [b.pos.x, b.pos.z] });
          if (name === 'in the open') t.near(Math.hypot(b.pos.x - p0[0], b.pos.z - p0[1]), 3, 0.02, where + ': straight');
          else t.ok(aim.pts.length === 3 && b.pos.z >= a.z0 + 0.79, where + ': back off the wall');
          t.eq([b.hp - hp, b.knocks - k, b.combo || 0, b.windHits || 0].join(), '0,1,0,0', where + ': no harm, no shrug to come');
          const hit = H.got.find((q) => q.type === EV.HIT);
          t.ok(hit && hit.p.dmg === 0 && !H.got.some((q) => q.type === EV.BOSS_HIT), where + ': a hit of nothing');
        }
        // his grumble goes along with him, whole, and under the boss bar; from his own eye right in front of him too
        for (const cam of ['fp', 'tp']) {
          const b = fight(t, 1.9, 0.4, 0, 6);
          D.setView(cam, { instant: true }); D.actors.boss('sulk'); t.frames(4, { draw: true });
          const fl = [...document.querySelectorAll('.floater')].find((e) => e.textContent === text('home.rollo.sulk')), bar = () => game.ui.bossbar.getBoundingClientRect(), xs = [], ce = game.ui.coachEl;
          game.ui.coach.stop(); game.ui.coach.hint = null; game.ui.coach.hints.length = 0; game.ui.coach.forget('rollo-sulk'); game.ui.coach.pushHint('rollo-sulk', text('home.rollo.hint.sulk'), 7); t.frames(3);
          for (const a of ce.getAnimations()) a.finish();   // (its rise runs in real time, these frames do not)
          const free = (r) => { const q = ce.getBoundingClientRect(); return !ce.classList.contains('show') || r.bottom <= q.top || r.top >= q.bottom || r.right <= q.left || r.left >= q.right; };
          for (let i = 0; i < 100; i++) {
            if (i === 36) t.press('attack');
            t.frames(1); const r = fl.getBoundingClientRect(), s = game.ui.project(b.root.position.clone().setY(1), game.camera);
            xs.push([fl.isConnected && fl.style.visibility !== 'hidden', r.top >= bar().bottom - 1 && free(r), r.left >= 0 && r.right <= innerWidth, s ? Math.abs((r.left + r.right) / 2 - s.x) < 60 : false]);
          }
          t.ok(b.knocks > 0 && xs.every((q) => q[0] && q[1] && q[2]), cam + ': 1.7 s of it on the screen, clear of the boss bar and the pill', xs.filter((q) => !(q[0] && q[1] && q[2])).length);
          t.ok(xs.every((q) => q[3]), cam + ': over him all the while', xs.filter((q) => !q[3]).length);
          D.setView('fp', { instant: true });
        }
        // the chop: A and B past him, the third as he lies before Pip
        const b = fight(t, 6, 0.4, 0, 6);
        D.actors.boss('sulk'); t.frames(40);
        t.press('attack'); t.frames(17); t.press('attack'); t.frames(10);
        const p = game.player.pos, yaw = game.view.yaw;
        b.pos.set(p.x + Math.sin(yaw) * 2.1, a.h, p.z + Math.cos(yaw) * 2.1); b.prev.copy(b.pos);
        t.frames(2);
        t.near(b.aim ? b.aim.len : 0, 5, 1e-6, 'with the chop next, the arrow is 5 m long');
        const p0 = [b.pos.x, b.pos.z]; H.got.length = 0;
        t.press('attack'); t.ok(until(t, () => b.knock, 40) >= 0, 'the third swing lands');
        t.eq((H.got.find((q) => q.type === EV.HIT) || { p: {} }).p.swing, 'C', 'the chop');
        until(t, () => !b.knock, 60);
        t.near(Math.hypot(b.pos.x - p0[0], b.pos.z - p0[1]), 5, 0.03, 'sends him 5 m');
      } finally { H.off(); }
    } finally { await leave(t); }
  }],
  ['Sir Rollo: knocked into pit-plate r8:P2 he drops in, the plate clicks, and he pops out dizzy: 3.0 s of gold, every hit counts, no shrug', async (t) => {
    const { game, D } = t;
    if (!await enter(t)) return;
    try {
      const a = hall(t), P = a.plates.find((q) => q.id === 'r8:P2'), b = fight(t, 5, 0), T = rec(game, [EV.PUZZLE]);
      try {
        D.actors.boss('sulk'); t.frames(40);
        b.pos.set(P.x - 3.4, a.h, P.z); b.prev.copy(b.pos);
        D.teleport(b.pos.x - 1.9, b.pos.z, Math.PI / 2, 0); D.lookAt(b.pos.x, 0.5, b.pos.z); t.frames(4);
        t.ok(b.aim && b.aim.plate && b.aim.plate.id === 'r8:P2', 'the arrow ends in the plate');
        t.eq(D.dungeon.state().plates['r8:P2'], false, 'the plate is up');
        const S = heard(t), roots = () => b.nodes.roots.visible, C = game.ui.coach;
        C.stop(); C.hints.length = 0; C.hint = null; C.forget('rollo-sulk');   // (the sulk's own is remembered if the pill of the test before had run out, in real time)
        C.pushHint('rollo-sulk', 'x', 7); t.frames(2); t.eq(C.hint && C.hint.k, 'rollo-sulk', 'the pill is up');
        t.press('attack');
        t.ok(until(t, () => b.state === 'plated', 60) >= 0, 'in he goes');
        const hp = b.hp;
        t.ok(until(t, () => D.dungeon.state().plates['r8:P2'], 30) >= 0 && b.lift < -0.3, 'it clicks under him, 0.4 m down');
        t.eq([count(t, 'arrow'), count(t, 'band')].join(), '0,0', 'no more arrow, no more glow');
        S.off(); t.eq(S.n('rolloClunk'), 1, 'with a clunk');
        t.frames(2); t.ok(!C.hint || C.hint.k !== 'rollo-sulk', 'the pill that sent him here is gone', C.hint && C.hint.k);
        t.frames(20, { draw: true }); t.ok(b.state === 'plated' && roots(), 'the roots hold him');
        t.ok(until(t, () => b.state === 'stunned', 90) >= 0 && b.opening, 'out he pops, dizzy: gold');
        t.ok(Math.hypot(b.pos.x - P.x, b.pos.z - P.z) < 0.05, 'on the plate');
        // three seconds of it: Pip swings all the while
        let n = 0, shrugs = 0;
        for (; b.opening && n < 400; n++) {
          const d = b.dist();
          D.lookAt(b.pos.x, 0.6, b.pos.z); D.move(0, d > 2.3 ? 1 : 0);
          if (n % 6 === 0) t.press('attack');
          if (b.shrugT > 0) shrugs++;
          t.frames(1, { draw: n === 24 });
          if (n === 24) t.ok(!roots(), 'they have let him go');
        }
        D.move(0, 0);
        t.ok(n / 60 > 2.95 && n / 60 < 3.9, `gold for 3.0 s, and the hit-stops (${(n / 60).toFixed(2)})`);
        t.ok(hp - b.hp >= 8, `${hp - b.hp} HP of hits, and`); t.eq(shrugs, 0, 'nothing shrugged off');
        t.eq(D.dungeon.state().plates['r8:P2'], false, 'the plate is up again');
        t.eq(T.got.filter((q) => q.p.id === 'r8:P2').map((q) => q.p.on).join(), 'true,false', 'it said so');
        // he uncurls beside Pip without a jolt: neither of them jumps
        b.hp = b.maxHp; b.sulks = 0; b.set('walk', 0); b.cool = 99; D.actors.boss('sulk'); t.frames(40);
        b.pos.set(a.x, a.h, a.z); b.prev.copy(b.pos); stand(t, 1.2, 0); b.st = 0.05;
        let jump = 0;
        for (let i = 0; i < 60; i++) { const q0 = game.player.pos.clone(), b0 = b.pos.clone(); t.frames(1); jump = Math.max(jump, Math.hypot(game.player.pos.x - q0.x, game.player.pos.z - q0.z), Math.hypot(b.pos.x - b0.x, b.pos.z - b0.z)); }
        t.ok(b.state !== 'sulk' && b.dist() > 1.69 && jump < 0.13, `at most ${(jump * 100).toFixed(0)} cm in a step`, { d: b.dist(), jump });
        // and the plain length of it, unhit
        b.hp = b.maxHp; b.sulks = 0; b.set('walk', 0); b.cool = 99; D.actors.boss('sulk'); t.frames(3);
        b.pos.set(P.x - 1.3, a.h, P.z); b.hit(1, b.pos.x - 2, b.pos.z, 1e9, { yaw: Math.PI / 2, kind: 'A' });
        until(t, () => b.opening, 120); stand(t, 6, 0);
        t.near(until(t, () => !b.opening, 240) / 60, 3.0, 0.035, 'left alone: 3.0 s');
      } finally { T.off(); }
    } finally { await leave(t); }
  }],
  ['Sir Rollo: after a plate he makes a move before he sulks again, and never beside a plate: with either sword the last sulk is a puzzle like the first', async (t) => {
    const { game, D } = t;
    if (!await enter(t)) return;
    const pl = game.player, lvl = [game.S.swordLevel, pl.swordLevel, pl.reach], rows = [];
    try {
      const a = hall(t);
      for (let seed = 1; seed <= 6; seed++) {
        const P = a.plates[seed % 3], shiny = seed % 2 === 0, b = fight(t, 5, 0), T = rec(game, [EV.TELEGRAPH]);
        D.seed(seed); D.god(true);
        try {
          D.actors.boss('sulk'); t.frames(40);
          b.pos.set(P.x - 2, a.h, P.z); b.prev.copy(b.pos); b.sulks = 1; b.hp = 33;
          b.hit(1, b.pos.x - 2, b.pos.z, 1e9, { yaw: Math.PI / 2, kind: 'A' });
          t.ok(until(t, () => b.opening, 120) >= 0, seed + ': in a plate, and out of it dizzy');
          b.hp = shiny ? 10 : 21;   // what the gold cost him: past 50 %, with the Shiny Sword past 25 % too
          stand(t, 2.4, seed); until(t, () => !b.opening, 240);
          T.got.length = 0;
          const n = until(t, () => b.state === 'sulk', 25 * 60), gap = plateGap(a, b.pos.x, b.pos.z), moves = T.got.filter((q) => q.p.kind === 'charge' || q.p.kind === 'slam').length;
          t.ok(n >= 0 && moves >= 1, `${seed}: ${moves} move(s), then the next sulk`, { n, moves, st: b.state });
          t.ok(gap >= SULK_GAP - 1e-6, `${seed}: ${gap.toFixed(1)} m from the nearest plate`);
          rows.push([seed, +(n / 60).toFixed(1), moves, +gap.toFixed(1)]);
          t.frames(30);
          for (const w of [0, 1.57, 3.14, 4.71]) if (b.state === 'sulk') { const p0 = b.pos.clone(); b.st = 12; b.hit(1, b.pos.x, b.pos.z, 1e9 + w, { yaw: w, kind: 'A' }); until(t, () => !b.knock, 60); t.eq(b.state, 'sulk', `${seed}: one knock from there, any way: no plate`); b.pos.copy(p0); b.prev.copy(p0); }
        } finally { T.off(); }
      }
      // crossed beside a plate, not after one: he trundles off it at once and then curls up
      const b = fight(t, 5, 0); b.pos.set(a.plates[1].x + 0.6, a.h, a.plates[1].z); b.prev.copy(b.pos); b.cool = 4; b.hp = 33;
      const n = until(t, () => b.state === 'sulk', 300);
      t.ok(n > 30 && n < 240 && plateGap(a, b.pos.x, b.pos.z) >= SULK_GAP, `his first beside a plate: ${(n / 60).toFixed(1)} s to get clear of it`, plateGap(a, b.pos.x, b.pos.z));
      t.note('rows', rows);
    } finally { [game.S.swordLevel, pl.swordLevel, pl.reach] = lvl; D.god(false); await leave(t); }
  }],
  ['Sir Rollo: getting dizzy: Pip wakes at the entrance, what he opened stays open, the hall opens, and Rollo sleeps whole until he walks back in; nothing of any move is left behind', async (t) => {
    const { game, D } = t;
    if (!await enter(t)) return;
    try {
      const a = hall(t), S = game.S, id = REALM();
      S.dungeons[id].lit = { 'r7:l1': true };
      const move = {
        roll: (b) => { D.actors.boss('roll'); until(t, () => b.state === 'rollWind' && b.locked, 90); },
        pebbles: (b) => { D.actors.boss('pebbles'); until(t, () => b.state === 'pebbleFall', 90); },
        sulk: (b) => { D.actors.boss('sulk'); t.frames(40); stand(t, 2, 0); },
        plated: (b) => { D.actors.boss('sulk'); t.frames(3); const P = a.plates[0]; b.pos.set(P.x - 1.3, a.h, P.z); b.hit(1, b.pos.x - 2, b.pos.z, 1e9, { yaw: Math.PI / 2, kind: 'A' }); until(t, () => D.dungeon.state().plates[P.id], 60); },
      };
      for (const [name, go] of Object.entries(move)) {
        const b = fight(t, 5, 0); b.hp = 40;
        go(b);
        t.ok(!!clean(t) || name === 'plated', name + ': under way');
        S.hp = 0; game.playerDown();
        t.ok(until(t, () => !game.fight && game.player.state === 'normal' && !game.trans, 6 * 60) >= 0, name + ': he wakes');
        const e = game.world.spawns.entry, p = game.player.pos, r = boss(t);
        t.ok(Math.hypot(p.x - e.x, p.z - e.z) < 0.6, name + ': at the entrance');
        t.eq(game.ui.toastEl.textContent, text('ui.dizzy.entrance'), name + ': and is told so');
        t.eq(S.hp, S.maxHp, name + ': rested');
        t.eq([r.state, r.hp, r.curl, r.pos.x === a.x && r.pos.z === a.z, r !== b].join(), `sleep,44,1,true,true`, name + ': Rollo asleep on his spot, whole');
        t.eq(clean(t), '', name + ': nothing left on the floor');
        t.eq([S.dungeons[id].bigKey, S.dungeons[id].open['r7:B1'], S.dungeons[id].lit['r7:l1']].join(), 'true,true,true', name + ': the dungeon as he left it');
        t.frames(30);
        t.ok(!D.dungeon.waves().sealed.length && Object.values(D.dungeon.state().plates).every((v) => !v), name + ': the door open, the plates up');
        t.ok(!game.fight, name + ': no fight till he walks in');
      }
      // Save & Quit in the middle of the puzzle, Continue
      const b = fight(t, 2, 0); move.sulk(b);
      await quitAndBack(t, () => { t.ok(!clean(t), 'quit while he sulks: nothing left', clean(t)); t.ok(b.removed, 'his body went'); });
      t.eq(game.realms.id, id, 'Continue: in his dungeon');
      const r = boss(t), e = game.world.spawns.entry, p = game.player.pos;
      t.ok(Math.hypot(p.x - e.x, p.z - e.z) < 0.6, 'at its entrance, as every save in a dungeon', [p.x - e.x, p.z - e.z]);
      t.ok(r && r.state === 'sleep' && r.hp === 44 && !game.fight, 'he is asleep again', r && [r.state, r.hp]);
    } finally { await leave(t); }
  }],
  ['Sir Rollo: the handover: he sits down, three lines, the door to the Heartwood opens, rolloCalm, Talk; skipped, the same save; back from outside, he naps', async (t) => {
    const { game, D } = t, id = REALM(), LINES = [1, 2, 3].map((n) => text('home.handover.rollo.' + n)), saves = [];
    const last = (b) => { b.hp = 1; b.sulks = 3; b.openFor('stunned', 2); stand(t, 2.2, 0); t.press('attack'); return until(t, () => b.dying, 60); };
    const talkTo = (b) => { const x = b.pos.x + Math.sin(b.facing) * 2.0, z = b.pos.z + Math.cos(b.facing) * 2.0; D.teleport(x, z, Math.atan2(b.pos.x - x, b.pos.z - z), 0); D.lookAt(b.pos.x, b.pos.y + TC.aimPts.guardian[0] * b.height, b.pos.z); t.frames(4); return game.target && game.target.label; };
    try {
      for (const skip of [false, true]) {
        if (!await enter(t)) return;
        const b = fight(t, 4, 0), S = game.S, how = skip ? 'skipped' : 'read', D1 = game.world.dungeon.ents['r8:D1'], feed = game.ui.feed, notes = () => feed.lines.map((l) => l.txt.textContent);
        feed.clear();
        t.ok(last(b) >= 0, how + ': the last hit, with the sword');
        t.ok(until(t, () => b.sat, 120) >= 0 && boss(t) === b, how + ': he sits down');
        t.frames(1, { draw: true }); const low = lowest(b);
        t.ok(low.all < 0.02 && low.middle < 0.15, how + ': on the floor, not over it', low);
        t.ok(until(t, () => game.cutscene && game.cutscene.id === 'handover-rollo', 360) >= 0, how + ': his scene');
        if (skip) { t.frames(5); t.ok(D.scene.skip() !== false, 'skipped'); }
        else {
          const said = [];
          for (let k = 0; k < 6 && said.length < 3; k++) {
            if (until(t, () => !!game.ui.dlg, 120) < 0) break;
            const d = game.ui.dlg; said.push(...d.lines);
            t.eq(d.name, 'Sir Rollo', 'he speaks');
            for (let i = 0; i < 120 && game.ui.dlg === d; i++) { D.press('interact', 0); t.frames(3); }
          }
          t.eq(JSON.stringify(said), JSON.stringify(LINES), 'his three lines');
          // the camera goes to the door, and only there does it roll up
          const S1 = heard(t);
          t.ok(until(t, () => S.flags.rolloCalm, 120) >= 0, 'calmed'); t.frames(6, { draw: true });
          const cam = game.camera, v = new t.THREE.Vector3(D1.x, 1.3, D1.z).project(cam), d = Math.hypot(cam.position.x - D1.x, cam.position.z - D1.z);
          S1.off(); t.ok(game.cutscene && d < 9 && v.z < 1 && Math.abs(v.x) < 0.3 && Math.abs(v.y) < 0.4 && S1.n('door_open') === 1, `the door opens before his eyes, ${d.toFixed(1)} m off`, { d, v: [v.x, v.y], heard: S1.got });
        }
        let vines = false; const D1s = () => { vines = vines || D.dungeon.waves().sealed.includes('r8:D1'); return !game.cutscene && !game.fight; };
        t.ok(until(t, () => !game.cutscene, 6 * 60) >= 0, how + ': the scene is over');
        t.frames(40); t.near(Math.cos(game.view.yaw - Math.atan2(D1.x - game.player.pos.x, D1.z - game.player.pos.z)), 1, 0.02, how + ': he looks toward the door');
        t.ok(notes().includes(text('dg.ur.door.r8.open')), how + ': and is told', notes());
        t.ok(until(t, D1s, 6 * 60) >= 0 && !vines, how + ': the fight wound down, never a vine across the way on');
        t.frames(60);
        t.eq([S.bosses[KEY], S.flags.rolloCalm, S.flags['handover:' + KEY], S.dungeons[id].open['r8:D1']].join(), 'true,true,true,true', how + ': calmed, rolloCalm, the door');
        t.ok(D.dungeon.state().doors['r8:D1'] && !D.dungeon.waves().sealed.length, how + ': it stands open, no vines');
        saves.push(JSON.stringify([FLAGS.filter((k) => S.flags[k]), S.bosses[KEY], S.dungeons[id].open]));
        t.eq(talkTo(b), 'Talk · Sir Rollo', how + ': [E] Talk · Sir Rollo');
        t.press('interact'); t.frames(2);
        t.eq(game.ui.dlg && game.ui.dlg.lines.join(), text('home.npc.rollo.after.1'), how + ': what he has to say');
        t.dlgDone(); t.frames(3);
        t.ok(b.awake === 1 || !game.view, how + ': himself again', b.awake);
      }
      t.eq(saves[0], saves[1], 'the same save either way');
      // Pip gone before he had spoken: he still sits there, dizzy, his door shut, and Talk brings his lines
      {
        await D.realm('home'); unmet(t); await D.realm(id); t.resetPlayer();
        const b0 = fight(t, 4, 0); last(b0); until(t, () => !!game.cutscene, 360); t.frames(20);
        await quitAndBack(t);
        t.eq(game.realms.id, id, 'quit in the middle of his scene: back in his dungeon');
        t.ok(game.S.bosses[KEY] && !game.S.flags.rolloCalm, 'beaten, not calmed yet');
        const b = boss(t);
        t.ok(b && b.sat && b.awake === 0 && !D.dungeon.state().doors['r8:D1'], 'he sits, dizzy, his door shut');
        t.eq(talkTo(b), 'Talk · Sir Rollo', 'Talk');
        t.press('interact'); t.ok(until(t, () => game.cutscene && game.cutscene.id === 'handover-rollo', 60) >= 0, 'his scene, from his first line');
        D.scene.skip(); t.frames(60);
        t.ok(game.S.flags.rolloCalm && D.dungeon.state().doors['r8:D1'], 'and the door opens');
      }
      // gone in the very second he sits down (Save & Quit, or the tab closed): the win is his all the same
      for (const n of [1, 30]) {
        await D.realm('home'); unmet(t); await D.realm(id); t.resetPlayer();
        game.S.bestiary[KEY] = 0;
        const b0 = fight(t, 4, 0); last(b0); t.frames(n);
        t.ok(b0.sitting && !b0.sat, `${n} frames into the sit`);
        game.save(true); D.loadSave(store.get(SAVE_KEY));
        await continued(t);
        const b = boss(t);
        t.ok(b && b.sat && game.S.bosses[KEY] && !game.S.flags.rolloCalm && !D.dungeon.state().doors['r8:D1'], `${n}: beaten, his word still to come`, b && [b.state, b.hp]);
        t.eq(game.S.bestiary[KEY], 1, `${n}: calmed × 1 on his page`);
        t.eq(talkTo(b), 'Talk · Sir Rollo', `${n}: Talk`); t.press('interact');
        t.ok(until(t, () => game.cutscene && game.cutscene.id === 'handover-rollo', 60) >= 0, `${n}: brings it`); D.scene.skip(); t.frames(60);
        t.ok(game.S.flags.rolloCalm && D.dungeon.state().doors['r8:D1'], `${n}: and the door opens`);
        t.eq(game.S.bestiary[KEY], 1, `${n}: counted once`);
      }
      // …and a save in that second (the tab hidden) with Pip staying on counts him once, not twice
      {
        await D.realm('home'); unmet(t); await D.realm(id); t.resetPlayer(); game.S.bestiary[KEY] = 0;
        const b = fight(t, 4, 0); last(b); t.frames(20); game.save(true); const then = store.get(SAVE_KEY).bestiary[KEY];
        until(t, () => !!game.cutscene, 360); t.frames(5); D.scene.skip(); t.frames(240);
        t.eq([then, game.S.bestiary[KEY]].join(), '1,1', 'saved as he sits down, played on: calmed × 1');
      }
      // beaten right before a door, he sits down out of its way
      {
        const D1 = game.world.dungeon.ents['r8:D1'];
        await D.realm('home'); unmet(t); await D.realm(id); t.resetPlayer();
        const a = hall(t), b = fight(t, 4, 0); b.hp = 1; b.sulks = 3;
        b.pos.set(a.x1 - 1.2, a.h, D1.z); b.prev.copy(b.pos); b.openFor('stunned', 2); stand(t, 2.2, -Math.PI / 2); t.press('attack');
        until(t, () => b.sat, 180);
        t.ok(Math.hypot(b.pos.x - D1.x, b.pos.z - D1.z) > 3.3, `${Math.hypot(b.pos.x - D1.x, b.pos.z - D1.z).toFixed(2)} m from the door he was beaten at`);
        until(t, () => !!game.cutscene, 360); t.frames(5); D.scene.skip(); t.frames(240);
        // Pip gets by him along the wall, from the north
        const q = game.player.pos;
        D.teleport(a.x1 - 0.4, D1.z - 5, 0, 0); D.move(0, 1); until(t, () => q.z > D1.z - 0.1, 200); D.look(Math.PI / 2, 0); t.frames(90); D.move(0, 0);
        t.ok(q.x > D1.x + 1, 'and Pip walks through it', [q.x, q.z]);
      }
      // through the door: the Heartwood
      t.dlgDone();
      const d = game.world.dungeon.ents['r8:D1'], p = game.player.pos;
      D.teleport(d.x - 3, d.z, Math.PI / 2, 0); D.move(0, 1); t.frames(100); D.move(0, 0);
      t.ok(p.x > d.x + 1, 'Pip walks on into the Heartwood');
      // away and back
      await D.realm('home');
      t.ok(until(t, () => game.S.flags['nap:' + KEY] === true, 60) >= 0, 'leaving sets nap:' + KEY);
      await D.realm(id);
      const r = boss(t), a = hall(t);
      t.ok(r && r.state === 'sleep' && !r.sat && r.rematch, 'he naps in his hall', r && [r.state, r.sat, r.napping]);
      t.ok(r.curl === 0 && r.pos.x === a.x && r.pos.z === a.z, 'on his spot, stretched out, not curled up', [r.curl, r.pos.x - a.x, r.pos.z - a.z]);
      t.ok(D.dungeon.state().doors['r8:D1'], 'his door is still open');
    } finally { await leave(t); }
  }],
  ['Sir Rollo: his scene watched again: from the Field Notes in his dungeon only; from a dark room it plays in the light of his hall, and the door is seen from his side', async (t) => {
    const { game, D } = t, id = REALM(), ui = game.ui, cam = game.camera.position;
    const row = () => { D.press('journal', 0); t.frames(2); ui.journal.setTab('lore'); const i = ui.journal.rows.findIndex((r) => r.id === 'handover-rollo'); if (i >= 0) ui.journal.select(i); t.frames(1); return i; };
    const btn = () => ui.journalEl.querySelector('.jdbody [data-a="replay"]'), why = () => (ui.journalEl.querySelector('.jdbody .jbusy') || {}).textContent || '';
    if (!await enter(t)) return;
    try {
      const S = game.S; S.bosses[KEY] = true; for (const k of FLAGS) if (!k.startsWith('scene:')) S.flags[k] = true; S.dungeons[id].open['r8:D1'] = true;
      await D.realm('home'); t.frames(90);
      t.ok(row() >= 0, 'listed by its handover flag alone (Pip gone as the camera looked at the door)');
      t.ok(btn().disabled && why() === text('ui.lore.away', { name: text('ui.realm.under_roots') }), 'at home: where to watch it', why()); ui.closeMenu(true); t.frames(1);
      await D.realm(id); const a = hall(t), E = game.world.dungeon.ents, d1 = E['r8:D1'];
      for (const [room, dark] of [['r7', true], ['r1', false], ['r8', false]]) {
        D.freezeAI(true); D.dungeon.warp(room); t.frames(5); for (let i = 0; i < 4; i++) { for (const e of game.enemies) { e.hp = 0; e.alive = false; } t.frames(30); }
        t.eq(game.roomDark, dark ? 1 : 0, `${room}: ${dark ? 'dark' : 'light'}`);
        t.ok(row() >= 0 && !btn().disabled, `${room}: offered`); btn().click(); t.frames(1);
        const p0 = game.player.pos.clone(), seen = []; let front = null, lit = 9;
        until(t, () => !!game.cutscene, 30);
        for (let i = 0; i < 1500 && game.cutscene; i++) {
          if (ui.dlg) { if (lit === 9) lit = game.roomDark; if (i % 6 === 0) D.press('interact', 0); }
          if (game.cutscene.stage && game.cutscene.stage.x === d1.x && game.cutscene.stage.z === d1.z) { t.frames(1, { draw: i % 20 === 0 }); front = [cam.x, cam.z]; } else t.frames(1);
          seen.push(game.roomDark);
        }
        t.eq(lit, 0, `${room}: his first line in the light of his hall`);
        t.ok(front && front[0] > a.x0 && front[0] < a.x1 && front[1] > a.z0 && front[1] < a.z1, `${room}: the door from inside his hall`, front);
        t.ok(!game.cutscene && game.player.pos.distanceTo(p0) < 0.01, `${room}: Pip where he stood`); t.frames(60);
        t.eq(game.roomDark, dark ? 1 : 0, `${room}: and the dark is back as it was`); if (ui.menu) ui.closeMenu(true); t.frames(1);
      }
    } finally { D.freezeAI(false); if (ui.menu) ui.closeMenu(true); await leave(t); }
  }],
  ['Sir Rollo: walking and rolling his armour turns the sword: a clink, no HP, the string shrugged off as ever, and a hint; stamping, catching his breath or dizzy he feels it', async (t) => {
    const { game, D } = t;
    if (!await enter(t)) return;
    const R = rec(game, [EV.CLINK, EV.HIT, EV.HINT]), n = (ty) => R.got.filter((q) => q.type === ty && (ty !== EV.HIT || q.p.kind === 'boss')).length;
    try {
      const swing = (b) => { R.got.length = 0; const hp = b.hp; t.resetPlayer(); stand(t, 2.4, 0); t.press('attack'); until(t, () => n(EV.CLINK) + n(EV.HIT) > 0, 20); return [n(EV.CLINK), n(EV.HIT), hp - b.hp].join(); };
      let b = fight(t, 2.4, 0);
      hintReset('rollo-armour'); game.ui.coach.reset && game.ui.coach.reset();
      t.eq(swing(b), '1,0,0', 'walking: a clink, no hit, no HP');
      t.ok(R.got.some((q) => q.type === EV.HINT && q.p.text === text('home.rollo.hint.armour')), 'the first one says what to wait for', R.got.map((q) => [q.type, q.p.id]));
      t.eq(b.flash, 0, 'he does not flash as if it had hurt');
      // the third swing of the string is shrugged off, the chop with it: nothing has cost him anything
      R.got.length = 0; t.resetPlayer(); stand(t, 2.4, 0); b.combo = 0; b.cool = 99;
      let shrugs = 0; const sh = b.shrug; b.shrug = function (...a) { shrugs++; return sh.apply(this, a); };
      for (let i = 0; i < 100 && !shrugs; i++) { D.lookAt(b.pos.x, 0.6, b.pos.z); D.move(0, 1); if (i % 11 === 0) t.press('attack'); t.frames(1); }
      D.move(0, 0); delete b.shrug;
      t.ok(shrugs === 1 && n(EV.CLINK) === 3 && b.hp === 44, `${n(EV.CLINK)} clinks, then he shoves Pip off`, [shrugs, b.hp]);
      t.ok(b.cool <= TA.shrug.rest, 'and his answer comes soon', b.cool);
      for (const [name, set, want] of [['winding up to roll', () => b.runner.mod.moves.roll.start(b, { toP: 0, d: 2.4 }), '1,0,0'], ['rolling', () => { b.cd = Math.PI; b.set('roll', 9); }, '1,0,0'], ['rearing up', () => b.runner.mod.moves.pebbles.start(b), '0,1,1'],
        ['getting his breath back', () => b.set('recover', 2), '0,1,1'], ['dizzy', () => b.openFor('stunned', 2), '0,1,1']]) {
        b = fight(t, 2.4, 0); game.player.iframes = 9; stand(t, 2.4, 0); set();
        R.got.length = 0; const hp = b.hp; t.resetPlayer(); game.player.iframes = 9; t.press('attack'); until(t, () => n(EV.CLINK) + n(EV.HIT) > 0, 20);
        t.eq([n(EV.CLINK), n(EV.HIT), hp - b.hp].join(), want, name);
      }
      // his first roll's own words come while its stripe is there; the armour's come with the next clink; and to whoever got dizzy they come again
      {
        const C = game.ui.coach, says = (k) => (game.ui.coachEl.classList.contains('show') ? game.ui.coachEl.textContent : '').includes(text('home.rollo.hint.' + k).split(/[{.!]/)[0].trim()), hints = () => R.got.filter((q) => q.type === EV.HINT).map((q) => q.p.id);
        const clear = () => { C.stop(); C.hint = null; C.hints.length = 0; R.got.length = 0; };
        b = fight(t, 2.4, 0); clear(); hintReset('rollo-armour'); hintReset('rollo-roll'); swing(b); t.frames(3); t.ok(says('armour'), 'the pill: his armour');
        b = fight(t, 5, 0); clear(); hintReset('rollo-armour'); hintReset('rollo-roll'); game.player.iframes = 99; swing(b); t.frames(2); D.actors.boss('roll'); until(t, () => b.state === 'rollWind', 5); t.frames(3);
        t.ok(says('roll') && b.tele, 'as he winds up for his first roll: how to get out of its way', game.ui.coachEl.textContent);
        until(t, () => b.state === 'walk', 400); b.cool = 99; R.got.length = 0; swing(b); t.ok(hints().includes('rollo-armour'), 'the next clink says it again', hints());
        R.got.length = 0; b.set('walk', 0); swing(b); t.ok(!hints().length, 'and no more in this fight', hints());
        game.S.hp = 0; game.playerDown(); until(t, () => !game.fight && game.player.state === 'normal' && !game.trans, 6 * 60);
        b = fight(t, 2.4, 0); swing(b); t.ok(hints().includes('rollo-armour'), 'dizzy, and back: he is told again', hints());
      }
    } finally { R.off(); await leave(t); }
  }],
  ['Sir Rollo: Wake: from his nap, on Use only: the Rematch card, 55 HP, harder from 75 %, three sulks; 60 gems once and calmed × 2; dizzy, a quit and a save as he bursts lose nothing', async (t) => {
    const { game, D } = t, id = REALM(), feed = () => game.ui.feed.lines.map((l) => l.txt.textContent);
    const wakeAt = (b) => { const x = b.pos.x + Math.sin(b.facing) * 2.2, z = b.pos.z + Math.cos(b.facing) * 2.2; t.resetPlayer(); D.teleport(x, z, b.facing + Math.PI, 0); D.lookAt(b.pos.x, b.pos.y + TC.aimPts.guardian[0] * b.height, b.pos.z); t.frames(4); return game.target && game.target.label; };
    const napping = () => { const b = boss(t); return !!b && b.rematch && b.state === 'sleep' && b.hp === 55 && b.curl === 0; };
    const calm = () => { const S = game.S; S.bosses[KEY] = true; for (const k of FLAGS) S.flags[k] = true; S.dungeons[id].open['r8:D1'] = true; };
    if (!await enter(t)) return;
    const coins0 = game.S.coins, best0 = { ...game.S.bestiary };
    try {
      const S = game.S, a = hall(t);
      await D.realm('home'); unmet(t); calm(); S.bestiary[KEY] = 1; S.coins = 7;
      await D.realm(id); t.resetPlayer();
      let b = boss(t);
      t.ok(napping(), 'he naps, 55 HP', b && [b.state, b.hp, b.rematch]);
      D.teleport(a.x + 6, a.z + 6, -2.4, 0); D.move(0, 1); t.frames(120); D.move(0, 0);
      t.ok(!game.fight && b.state === 'sleep', 'walking up to him, and into him, starts nothing');
      // …and in first person, from whichever side, never puts the eye in him; from the front all of his sleeping face is in the picture
      const rows = [], v = new t.THREE.Vector3();
      for (let k = 0; k < 8; k++) {
        const w = b.facing + (k * Math.PI) / 4; D.teleport(b.pos.x + Math.sin(w) * 4, b.pos.z + Math.cos(w) * 4, w + Math.PI, 0);
        until(t, () => { D.lookAt(b.pos.x, 0.8, b.pos.z); D.move(0, 1); return false; }, 100); D.move(0, 0); t.frames(5, { draw: true });
        rows.push(+b.dist().toFixed(2));
        if (k === 0) {
          let low = 9, high = -9, wide = 0;
          b.nodes.shut.traverse((o) => { if (!o.isMesh) return; const P = o.geometry.attributes.position; o.updateWorldMatrix(true, false); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).project(game.camera); low = Math.min(low, v.y); high = Math.max(high, v.y); wide = Math.max(wide, Math.abs(v.x)); } });
          t.ok(low > -0.7 && high < 0.9 && wide < 0.7, 'his shut eyes well inside the picture, room for his mouth under them', { low, high, wide });
        }
      }
      t.ok(rows.every((d) => d >= DEF().keepOut) && Math.min(...rows) >= 1.95, `${Math.min(...rows)} m at the nearest`, rows);
      t.eq(wakeAt(b), 'Wake · Sir Rollo', '[E] Wake · Sir Rollo');
      t.press('interact'); t.frames(2);
      t.ok(game.fight && game.fight.boss === b, 'Use wakes him');
      t.ok(until(t, () => game.ui.bosscard.classList.contains('show'), 120) >= 0 && game.ui.bosscard.textContent.includes('Sir Rollo · Rematch'), 'the card: Sir Rollo · Rematch', game.ui.bosscard.textContent);
      t.ok(until(t, () => game.fight.phase === 'fight', 200) >= 0, 'the fight begins');
      t.eq(D.dungeon.waves().sealed.sort().join(), 'r7:B1,r8:D1', 'both ways out sealed');
      t.ok(Math.hypot(game.player.pos.x - b.pos.x, game.player.pos.z - b.pos.z) > 3, 'Pip a few steps off');
      // harder from 75 % on, where a first fight is from half
      b.cool = 99; b.hp = 42; t.ok(!b.enraged, '42 HP: calm'); b.hp = 41; b.sulks = 1; t.ok(b.enraged, '41 HP: his second half');
      stand(t, 6, 0); D.actors.boss('pebbles'); b.cool = 0; t.ok(until(t, () => b.state === 'pebbleWind', 60) >= 0 && b.marks.length === 5, 'five pebbles'); until(t, () => b.state === 'walk', 240); b.cool = 99;
      // the three sulks, at 75, 50 and 25 % of 55
      b.sulks = 0; b.owes = false; b.pos.set(a.x, 0, a.z - 4); b.prev.copy(b.pos);
      for (const [over, at] of [[42, 41], [28, 27], [14, 13]]) {
        b.hp = over; t.frames(20); t.ok(b.state !== 'sulk', over + ' HP: no sulk');
        b.hp = at; t.ok(until(t, () => b.state === 'sulk', 20) >= 0, at + ' HP: he sulks'); b.st = 0.01; until(t, () => b.state === 'walk', 120); b.cool = 99; game.player.iframes = 9;
      }
      // dizzy: Pip at the entrance, he naps again, whole; nothing won
      S.hp = 0; game.playerDown();
      t.ok(until(t, () => !game.fight && game.player.state === 'normal' && !game.trans, 6 * 60) >= 0, 'he wakes');
      const e = game.world.spawns.entry;
      t.ok(Math.hypot(game.player.pos.x - e.x, game.player.pos.z - e.z) < 0.6 && napping() && !S.rematches[KEY] && S.coins === 7, 'dizzy: Pip at the entrance, Rollo asleep, whole', [S.coins, S.rematches]);
      t.frames(30); t.ok(!D.dungeon.waves().sealed.length && D.dungeon.state().doors['r8:D1'], 'the doors open, the way on too');
      // Save & Quit in the middle of it
      wakeAt(boss(t)); t.press('interact'); until(t, () => game.fight && game.fight.phase === 'fight', 240); boss(t).hp = 20;
      await quitAndBack(t);
      t.ok(game.realms.id === id && napping() && !game.fight && !game.S.rematches[KEY], 'quit in the middle: he naps again, whole', boss(t) && [boss(t).state, boss(t).hp]);
      // won, by the sword: the gems once, the count, no handover, and he naps again
      for (const [win, gems] of [[1, 60], [2, 0]]) {
        const S = game.S, had = S.coins, H = heard(t); b = boss(t);
        t.eq(wakeAt(b), 'Wake · Sir Rollo', win + ': Wake'); t.press('interact'); until(t, () => game.fight && game.fight.phase === 'fight', 240);
        b.hp = 1; b.sulks = 3; b.openFor('stunned', 2); stand(t, 2.2, 0); game.ui.feed.clear(); t.press('attack');
        t.ok(until(t, () => b.dying, 60) >= 0 && !b.sitting, win + ': the last hit; he does not sit down again');
        let scene = false; t.ok(until(t, () => { scene = scene || !!game.cutscene; return !game.fight; }, 8 * 60) >= 0 && !scene, win + ': no handover again');
        H.off();
        t.eq([S.coins - had, S.rematches[KEY], S.bestiary[KEY]].join(), [gems, true, 1 + win].join(), `${win}: ${gems} gems, calmed × ${1 + win}`);
        t.ok(feed().some((l) => /60 gems/.test(l)) === (win === 1) && feed().includes('✿ Rematch won: Sir Rollo!'), win + ': and Pip is told', feed());
        D.teleport(a.x, a.z - 8, 0, 0); t.ok(until(t, napping, 120) >= 0, win + ': he naps again on his spot');
        t.ok(!D.dungeon.waves().sealed.length, win + ': the hall is open');
      }
      // a save while he bursts (Pip quits, or the tab is closed): won, with its gems, and only once
      {
        const S = game.S; S.coins = 7; delete S.rematches[KEY];
        for (const quit of [false, true]) {
          S.bestiary[KEY] = 1; wakeAt(boss(t)); t.press('interact'); until(t, () => game.fight && game.fight.phase === 'fight', 240);
          b = boss(t); b.hp = 1; b.sulks = 3; b.openFor('stunned', 2); stand(t, 2.2, 0); t.press('attack'); until(t, () => b.dying, 60); t.frames(20);
          game.save(true);
          const now = store.get(SAVE_KEY); t.eq([now.coins, now.rematches[KEY], now.bestiary[KEY]].join(), '67,true,2', 'saved as he bursts: the win, its 60 gems and its place on his page');
          if (quit) { D.loadSave(store.get(SAVE_KEY)); await continued(t); }
          else { game.ui.feed.clear(); until(t, () => !game.fight, 8 * 60); t.ok(feed().some((l) => /60 gems/.test(l)), 'played on: told as ever', feed()); t.eq(S.bestiary[KEY], 2, 'and counted once'); D.teleport(a.x, a.z - 8, 0, 0); until(t, napping, 120); S.coins = 7; delete S.rematches[KEY]; }
        }
        t.eq([game.S.coins, game.S.rematches[KEY], game.S.bestiary[KEY], napping()].join(), '67,true,2,true', 'Continue: won once, and he naps');
      }
    } finally { game.S.coins = coins0; game.S.bestiary = best0; delete game.S.rematches[KEY]; await leave(t); }
  }],
  ['Sir Rollo: at Miso\'s: his plushie is on sale once he is calmed and the shop is bought out: his picture, 100 gems, once; the tracker is silent about him until Wenna wakes', async (t) => {
    const { game, ui } = t, S = game.S, keep = JSON.stringify(S);
    const totals = () => { const c = completion(game.world, S); return [c.plushies.total, c.rematches.total].join(); };
    try {
      for (const k of FLAGS) delete S.flags[k];
      delete S.flags.wennaAwake; delete S.bosses[KEY]; S.plushies = {}; S.rematches = {}; S.bestiary = {};
      S.shopHeart = true; S.swordLevel = 2; S.bosses.woods = S.bosses.shores = S.bosses.peaks = true; S.coins = 130;
      const row = () => [...ui.shopEl.querySelectorAll('.shop-item')].find((e) => e.textContent.includes('Rollo'));
      const open = () => { ui.openShop(S, (it) => game.buy(it), () => {}); t.frames(1); };
      t.eq(totals(), '3,3', 'before Wenna wakes: three plushies, three rematches');
      t.ok(!entries(S).some((e) => e.key === KEY), 'and no page of his');
      open(); t.ok(!row(), 'not calmed: Miso has nothing of his'); ui.closeShop();
      S.bosses[KEY] = true; t.eq(totals(), '4,4', 'calmed: he counts');
      open();
      const el = row(), im = el && el.querySelector('img');
      t.ok(!!el, 'his plushie is on sale');
      t.eq(el.querySelector('.nm').textContent + '|' + el.querySelector('.ds').textContent + '|' + el.querySelector('.pr').textContent, 'Sir Rollo plushie|' + text('home.npc.miso.plush.rollo.desc') + '|100', 'name, words and price');
      if (t.G.assets.url('ui', 'portrait_rollo')) { for (let i = 0; i < 60 && !im.complete; i++) await t.wait(50); t.ok(im.src.includes('portrait_rollo') && im.naturalWidth === 512 && im.getBoundingClientRect().width > 24, 'his picture, his face on a plain ground', [im.src, im.naturalWidth]); }
      else t.eq(el.querySelector('.ifb').textContent, '♡', 'no art: a heart');
      ui.shop.sel = +el.dataset.i; ui.buySelected();
      t.eq([S.coins, S.plushies[KEY], ui.shop.msg].join('|'), '30|true|' + text('home.npc.miso.plush.rollo.got'), 'bought');
      const out = ui.shopEl.querySelector('[data-leave]').getBoundingClientRect(), box = ui.shopEl.getBoundingClientRect();
      if (innerHeight >= 700) t.ok(ui.shopEl.scrollHeight <= ui.shopEl.clientHeight + 1 && out.bottom < box.bottom, 'the whole shop, "Bye, Miso!" too, without scrolling', [ui.shopEl.scrollHeight, ui.shopEl.clientHeight]);
      const msg = ui.shopEl.querySelector('.msg'); t.ok(msg.scrollWidth <= msg.clientWidth + 1 && msg.getBoundingClientRect().height > 0, 'her words fit', [msg.scrollWidth, msg.clientWidth]);
      ui.buySelected(); t.ok(S.coins === 30 && row().textContent.includes('SOLD OUT'), 'once', S.coins);
      // on a phone too low for seven rows her answer is under the list: a buy brings it into sight
      ui.shopEl.style.maxHeight = '320px'; ui.shopEl.scrollTop = 0; ui.shop.sel = 0; ui.buySelected();
      { const m = ui.shopEl.querySelector('.msg').getBoundingClientRect(), p = ui.shopEl.getBoundingClientRect(); t.ok(ui.shopEl.scrollHeight > ui.shopEl.clientHeight + 40 && m.top >= p.top - 1 && m.bottom <= p.bottom + 1, 'what she says is on the screen', [m.top, m.bottom, p.top, p.bottom]); }
    } finally { if (ui.shop) ui.closeShop(); ui.shopEl.style.maxHeight = ''; const was = JSON.parse(keep); for (const k of Object.keys(S)) delete S[k]; Object.assign(S, was); game.player.setSword(S.swordLevel); t.frames(2); }
  }],
  ['Sir Rollo: his balance, one fight each: a careful player wins in 45-90 s and loses three hearts at most; one who never dodges is not dizzy before 15 s, and his swings at the armour cost Rollo nothing', async (t) => {
    if (!await enter(t)) return;
    const back = kept(t);
    try {
      const [c] = await play(t, 'wooden', { seeds: 1 }), [n] = await play(t, 'never', { seeds: 1 });
      t.note('careful', short([c])); t.note('never dodges', short([n]));
      t.ok(inBand(c), 'the careful player', c);
      t.ok(n.end !== 'no fight' && (n.end !== 'dizzy' || n.T >= 15) && n.lost >= 4, 'the other one is hit all the time', n);
      t.ok(!n.dealt.walk && !n.dealt.roll && !n.dealt.rollWind, 'and hits the armour in vain', n.dealt);
    } finally { back(); await leave(t); }
  }],
  ['Sir Rollo: his busiest frames stay within 120 draw calls and 150 k triangles in both cameras', async (t) => {
    const { game, D } = t;
    if (!await enter(t)) return;
    const info = game.renderer.info, auto = info.autoReset, rows = {};
    try {
      info.autoReset = false;
      for (const cam of ['fp', 'tp']) for (const name of ['roll', 'pebbles', 'sulk', 'plated', 'sit']) {
        const b = fight(t, 4, -2.29);
        D.setView(cam, { instant: true });
        if (name === 'pebbles') { b.hp = 20; b.sulks = 2; }
        if (name === 'sit') { game.fight.boss.hp = 0; b.startDying(); t.frames(50); }
        else if (name === 'plated') { D.actors.boss('sulk'); t.frames(3); const P = hall(t).plates[0]; b.pos.set(P.x - 1.3, 0, P.z); b.hit(1, b.pos.x - 2, b.pos.z, 1e9, { yaw: Math.PI / 2, kind: 'A' }); until(t, () => b.clunked, 60); t.frames(20); stand(t, 4, -2.29); }
        else { D.actors.boss(name); t.frames(name === 'pebbles' ? 66 : 40); }
        info.reset(); t.frames(1, { draw: true });
        rows[cam + ' ' + name] = [info.render.calls, info.render.triangles];
        t.ok(info.render.calls <= 120 && info.render.triangles <= 150000, `${cam}, ${name}: ${info.render.calls} calls, ${info.render.triangles} triangles`);
        if (b.dying) { if (game.fight) game.endFight(false); game.dropScenes && game.cutscene && game.dropScenes(); b.remove(); delete game.bosses[KEY]; unmet(t); game.S.dungeons[REALM()].open['r7:B1'] = true; game.spawnWorldActors(); }
      }
    } finally { info.autoReset = auto; t.note('rows', rows); await leave(t); }
  }],
  ['Sir Rollo: a GLB with the six nodes of his brief curls up, uncurls and sits as the rig does', async (t) => {
    const { D } = t;
    if (!await enter(t)) return;
    const six = ['bands', 'head', 'feelerL', 'feelerR', 'plume', 'ball'];
    try {
      const b = fight(t, 4, 0), rig = b.nodes, own = six.filter((k) => k !== 'ball'), shows = () => [own.every((k) => b.nodes[k].visible), own.some((k) => b.nodes[k].visible), b.nodes.ball.visible].join();
      b.nodes = Object.fromEntries(six.map((k) => [k, rig[k]]));
      try {
        t.frames(3, { draw: true }); t.eq(shows(), 'true,true,false', 'on his feet');
        D.actors.boss('sulk'); t.frames(40, { draw: true }); t.eq(shows(), 'false,false,true', 'a ball');
        b.st = 0; until(t, () => b.curl === 0, 90); t.frames(3, { draw: true }); t.eq(shows(), 'true,true,false', 'himself again');
        b.hp = 0; b.startDying(); t.frames(70, { draw: true }); t.ok(b.sat, 'and he sits');
      } finally { b.nodes = rig; for (const k of six) rig[k].visible = true; }
    } finally { await leave(t); }
  }],
];

/** his balance (S-061b): fn(rows of `row`) with Pip in his dungeon, who is put back as he was */
const balance = (row, fn) => async (t) => {
  if (!await enter(t)) return;
  const back = kept(t), untune = tuned(t), o = t.opts || {};
  try { const rows = await play(t, row, o); t.note(row, short(rows)); t.note('dealt, hurt', byState(rows)); await fn(t, rows, (name) => play(t, name, o)); }
  finally { untune(); back(); await leave(t); }
};
/** `bosses-heavy` (creatures.md#balance-targets): local only */
export const heavy = [
  ['Sir Rollo, balance: a careful player with 4 hearts and the wooden sword wins 18 of 20 fights or more in 45-90 s with at most 3 hearts lost', balance('wooden', (t, rows) => {
    t.note('median', median(rows.map((r) => r.T)));
    t.ok(rows.filter(inBand).length >= Math.ceil(0.9 * rows.length), `${rows.filter(inBand).length} of ${rows.length} in the band`, short(rows.filter((r) => !inBand(r))));
    t.eq(JSON.stringify(fightOnce(t, { ...ROWS.wooden, seed: rows[0].seed })), JSON.stringify(rows[0]), 'the first fight again, after all the others: the same');
  })],
  ['Sir Rollo, balance: with the Shiny Sword his median fight is under 60 s', balance('shiny', (t, rows) => {
    const T = rows.map((r) => r.T);
    t.note('median', median(T));
    t.ok(rows.every((r) => r.end === 'win') && median(T) < 60, `median ${median(T)} s`, short(rows));
  })],
  ['Sir Rollo, balance: a player who never dodges wins 5 of 10 at most, and is never dizzy before 15 s', balance('never', (t, rows) => {
    const won = rows.filter((r) => r.end === 'win').length;
    t.ok(won <= rows.length / 2, `${won} of ${rows.length} won`, short(rows));
    t.ok(rows.every((r) => r.end !== 'dizzy' || r.T >= 15), 'dizzy after 15 s at the earliest', short(rows));
  })],
  ['Sir Rollo, balance: a careful player\'s rematch (6 hearts, Shiny Sword) takes at most 1.3 times the first fight', balance('rematch', async (t, rows, first) => {
    const T = median(rows.map((r) => r.T)), F = median((await first('shiny')).map((r) => r.T));
    t.note('median', [T, 'first', F, +(T / F).toFixed(2)]);
    t.ok(rows.every((r) => r.end === 'win') && T <= 1.3 * F, `median ${T} s, the first fight's ${F} s`, short(rows));
  })],
];
