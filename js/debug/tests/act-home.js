// The `act-home` in-page suite: the home island's activities (registered by js/debug/tests.js; only loaded with ?debug=1).
// S-158a, Sledding with Frostbun (js/sled/); S-158b adds Spore Rally.
//   hidden before the ending   nothing of the run is drawn, solid, offered or in the journal; the bloom opens all of it
//   the careful bot            Use · Sled run, his line word for word, the tray, 3-2-1; the bot rides the line with the
//                     stick and the Roll button within 0.1 s of the par the world recorded; 80 gems once, the board
//   two missed gates           +4 s on the clock and on the time, drooping flags, the plink's word
//   a faster run               the plaque, Items › Keepsakes, his word; a second one pays nothing
//   keyboard, pad, touch       each steers and boosts
//   the end of a ride          menus hold it; hopping off, falling asleep, a new realm, a debug move and Save & Quit end it;
//                     a save in the middle loads as an ordinary spot, with nothing paid
//   through a house door       (with S-054) from the open run into the test cottage and back out onto the resident island, and a
//                     Continue inside: no run indoors, one run outside, and it still rides
//   nothing spawns, nothing bumps   enemies in the way
//   into the trees             full lock to one side still comes down
//   Motion comfort             no FOV push, less snow; first person sits lower
//   the board and the way back   Read · Sledding Times, Use · Back to the top
//   Frostbun naps on           Wake · Frostbun is there as before, and no ride starts his fight
//   what it costs              the draw calls the open run and the board add, in both cameras
//   dizzy under the fade       Pip's last heart gone between Use and the ride: he wakes by the Tree, no ride
//   the snow                   a ride that keeps to it touches nothing; from afar it fades in
//   the beats, later           quitting between the finish and them: they come after Continue, once
import * as THREE from 'three';
import { BOSSES, SAVE_KEY } from '../../data.js';
import { store } from '../../core.js';
import { EV } from '../../events.js';
import { journalItems } from '../../items.js';
import { t as text } from '../../text/index.js';
import { DOOR_PORTALS, doorSeen, fillDoorPortals } from '../../portals.js';
import { hudObjective, setTracked, stepOf } from '../../quests.js';
import { SLED, carefulSteer, clock, timeOf } from '../../sled/ride.js';

const FIX = {};
/** a save fixture by name (fetched once from the served repo) → a fresh copy */
async function fixture(name) {
  if (!FIX[name]) FIX[name] = await (await fetch(new URL('../../../tests/fixtures/saves/' + name + '.json', import.meta.url))).json();
  return structuredClone(FIX[name]);
}
/** Continue `obj` and run the session's fade and greeting out */
function load(t, obj) {
  const { D, game } = t;
  D.loadSave(obj);
  for (let i = 0; i < 200 && (game.trans || game.ui.dlg || game.ui.menu); i++) { if (game.ui.dlg) t.dlgDone(); if (game.ui.menu === 'controls') game.ui.closeControls(); t.frames(3); }
  t.clearEnemies(); t.resetPlayer();
  t.frames(2);
}
/** a bloomed island, chapter 7 done (S-066: a main quest's line would come before the tracked activity's), nothing of the sledding yet (tray: he has lent it
 *  already) */
async function bloomed(t, tray = true) {
  const S = await fixture('act1-bloomed');
  Object.assign(S.flags, { bloomDusk: true, nellHome: true, wennaAwake: true, ch7: true, ch8: true }); S.quests = { ...S.quests, 'mq-ch7': 'done', 'mq-ch8': 'done' };
  if (tray) S.items = { ...(S.items || {}), tea_tray: 1 };
  load(t, S);
  t.D.setTime(12); t.D.freezeTime(true);
  return t.game.sled;
}
/** frames until a realm swap and its fades are over; under the manual clock a held fade waits on real time */
async function settleSwap(t, max = 20000) {
  const { game } = t;
  for (let i = 0; i < max && (game.realms.busy || game.trans); i++) {
    if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await new Promise((r) => setTimeout(r, 0));
  }
}
const until = (t, cond, max) => { for (let i = 0; i < max; i++) { if (cond()) return i; t.frames(1); } return cond() ? max : -1; };
/** stand Pip at spot `id` of the run (run, again, board), looking at it → its prompt */
function standAt(t, id) {
  const { game, D } = t, W = game.world, s = game.sled.spots.find((q) => q.id === id);
  if (!s) return null;
  for (let k = 0; k < 24; k++) {
    const a = (id === 'board' ? game.sled.boardAt.rot : 0) + (k / 24) * Math.PI * 2, x = s.x + Math.sin(a) * 1.6, z = s.z + Math.cos(a) * 1.6;
    if (!W.walkable(x, z)) continue;
    D.teleport(x, z, Math.atan2(s.x - x, s.z - z), -0.05);
    t.frames(3);
    if (game.target && game.target.o === s) return game.target.label;
  }
  return game.target ? game.target.label : null;
}
/** on the tray at the top, past the 3-2-1 */
function go(t) {
  const M = t.game.sled, L = M.course.line[0];
  t.D.teleport(L[0], L[1], 0, 0); t.frames(2);
  t.D.sled.start();
  return until(t, () => M.run && M.run.phase === 'ride', 400) >= 0;
}
/** ride on to the finish (or `stop(run)`): steer(r) → -1..1 through the stick, boost(r, k) → a Roll press → the frames */
function ride(t, steer, boost, stop, max = 60 * 90) {
  const M = t.game.sled;
  let k = 0;
  for (; k < max && M.run && M.run.phase !== 'out' && !(stop && stop(M.run)); k++) {
    t.D.move(steer(M.run.r), 0);
    if (boost && boost(M.run.r, k)) t.press('dash');
    t.frames(1);
  }
  t.D.move(0, 0);
  return k;
}
/** the careful bot, as js/sled/ride.js careful() rides: the middle, one push as each gate goes by */
function careful(t, stop) {
  let last = 0;
  return ride(t, (r) => carefulSteer(r, t.game.sled.shape), (r) => { const g = r.next > last && r.hits[r.next - 1]; last = r.next; return g; }, stop);
}
/** a quick rider: the same line, pushing off again as soon as the last push fades */
const quick = (t, stop) => ride(t, (r) => carefulSteer(r, t.game.sled.shape), (r) => r.boost <= 0, stop);
/** press through every box that is up (one opening the next) → their lines */
function boxes(t) {
  const { ui } = t.game, lines = [];
  for (let i = 0, d = null; i < 300 && ui.dlg; i++) { if (ui.dlg !== d) { d = ui.dlg; lines.push(...d.lines); } t.press('interact'); t.frames(2); }
  return lines;
}
/** past the finish: the glide, then every box and item it opened → the boxes' lines */
function after(t) {
  const { game } = t, lines = [];
  for (let i = 0; i < 400; i++) {
    lines.push(...boxes(t));
    t.frames(2);
    if (!game.sled.run && !game.ui.dlg && game.player.state === 'normal' && i > 60) break;
  }
  return lines;
}
/** Pip is an ordinary Pip again, with nothing of the ride left on him or the screen */
function clean(t, why) {
  const { game } = t, M = game.sled;
  t.ok(!M.run && game.player.state !== 'sled' && !M.tray.visible && game.player.swordPivot.visible && !game.ui.root.classList.contains('sledding') && M.hud.root.hidden, why + ': nothing of the ride is left',
    { run: !!M.run, state: game.player.state, tray: M.tray.visible, cls: game.ui.root.className });
}
const act = (S) => Object.fromEntries(Object.entries(S.flags).filter(([k]) => k.startsWith('act.')));

export default function register(suite) {
  suite('act-home', [
    ['hidden before the ending: nothing of the run is drawn, solid, offered or listed; the bloom opens it', async (t) => {
      const { game } = t, S = await fixture('act1-2seed');
      load(t, S);
      const M = game.sled, c = M.course;
      t.ok(!!c && !!M.boardAt, 'the island has a run and a board');
      const posts = game.world.colliders.filter((q) => q.kind === 'sledpost');
      const st = () => ({ drawn: M.group.visible, solid: posts.map((q) => q.active), spots: M.spots.length, quest: stepOf(game.S, 'act-sledding') ?? null, strip: M.onStrip(c.line[30][0], c.line[30][1]) });
      t.eq(JSON.stringify(st()), JSON.stringify({ drawn: false, solid: [false, false], spots: 0, quest: null, strip: false }), 'two seeds in');
      t.D.teleport(c.x + 1.2, c.z, -Math.PI / 2, 0); t.frames(3);
      t.ok(!game.interactables([]).some((q) => q.kind === 'sled'), 'nothing to Use at the post');
      t.D.sled.start(); t.frames(40);
      t.ok(!M.run && game.player.state === 'normal', 'the ride cannot start');
      game.S.ending = true; t.frames(2); game.save(true);
      t.eq(JSON.stringify(st()), JSON.stringify({ drawn: true, solid: [true, true], spots: 3, quest: 0, strip: true }), 'bloomed');
      const tuft = M.tufts.length, cut = M.tufts.filter((d) => d.sledCut).length;
      t.ok(tuft > 20 && cut === tuft, `no tuft grows through the snow (${cut} of ${tuft})`);
      game.S.ending = false; t.frames(2);
      t.ok(!M.group.visible && M.tufts.every((d) => !d.cut), 'and they are back without it');
      const mown = M.tufts.find((d) => d.cutKind === 'grass');   // one Pip cuts just before the run opens
      game.cutObject(mown);
      t.ok(mown.cut && game.regrow.some((q) => q.o === mown), 'a tuft he cut is to grow back');
      game.S.ending = true; t.frames(2);
      for (const q of game.regrow) q.t = 0;
      t.D.teleport(0, 13, 0, 0); t.frames(20);
      t.ok(mown.cut && M.tufts.every((d) => d.cut), 'but not through the snow');
      t.eq(game.surfaceAt({ x: c.line[30][0], z: c.line[30][1] }), 'snow', 'the strip sounds like snow');
    }],
    ['the careful bot rides the line: his words, the tray, 3-2-1, its time is the par, 80 gems once', async (t) => {
      const { game, D } = t, M = await bloomed(t, false), par = M.course.par, S = game.S, coins = S.coins;
      setTracked(S, 206);
      const obj = hudObjective(S, 'home', { W: game.world, npcs: game.npcs });
      t.ok(obj && obj.text === 'Sled run in under 20 seconds' && obj.x === M.course.x && obj.z === M.course.z, 'tracked, the objective points at the start post', obj);
      t.eq(standAt(t, 'run'), 'Use · Sled run', 'the prompt');
      game.interact(game.target); t.frames(2);
      const d = game.ui.dlg;
      t.ok(d && d.name === BOSSES.peaks.name && d.lines.join('|') === "Tray. Hill. Down. ...That's all of it.", 'he mumbles from his nap', d && d.lines);
      D.clearEvents();
      const said = boxes(t);
      t.ok(S.items.tea_tray === 1 && t.events(EV.ITEM_GET).length === 1 && said.includes('You got the Tea Tray!'), 'Pip holds the tray up', said);
      t.ok(until(t, () => M.run && M.run.phase === 'count', 60) >= 0, 'on the tray');
      t.frames(20);
      t.eq(game.player.state, 'sled', 'the state');
      const shows = (el) => getComputedStyle(el).visibility;
      t.eq([shows(game.ui.feedEl), shows(game.ui.hud.querySelector('#tl'))].join(), 'visible,hidden', 'the adventure HUD steps aside, all but the feed');
      t.ok(M.run.r.t === 0 && /^[321]$/.test(M.hud.root.querySelector('.sled-call').textContent), 'counting down, the clock at rest', M.hud.root.querySelector('.sled-call').textContent);
      t.ok(!M.hud.root.querySelector('.sled-aside').classList.contains('show'), 'he does not say it twice');
      t.press('interact'); t.frames(2);
      t.ok(M.run && M.run.phase === 'count' && game.player.state === 'sled', 'a press too many does not throw Pip off in the 3-2-1');
      t.ok(until(t, () => M.run && M.run.phase === 'ride', 200) >= 0, 'off');
      careful(t);
      const r = M.run.r, ms = timeOf(r);
      t.note('par', par); t.note('bot', ms);
      t.eq(r.missed, 0, 'every gate');
      t.ok(Math.abs(ms - par) <= 100, `the bot's ${ms} ms is the recorded par ${par} ms`, { ms, par });
      const lines = after(t);
      clean(t, 'finished');
      t.eq(S.flags['act.sled.best'], ms, 'the best time');
      t.eq(S.coins - coins, 80, '80 gems');
      t.ok(S.flags['act.sled.t1'] === true && S.flags['act.sled.t2'] === true && !S.flags['act.sled.t3'], 'the first two tiers', act(S));
      t.eq(lines.length, 0, 'no word from him for his own time');
      t.eq(stepOf(S, 'act-sledding'), 2, 'the journal is at his time');
      const saved = store.get(SAVE_KEY);
      t.ok(saved.flags['act.sled.t1'] === true && saved.coins === S.coins, 'saved');
      M.begin(); t.ok(until(t, () => M.run && M.run.n === 3, 200) >= 0, 'again');
      const words = M.hud.root.querySelector('.sled-aside');
      t.ok(words.classList.contains('show') && words.textContent === d.lines[0] && M.hud.root.querySelector('.sled-call').textContent === '1', 'his words stay up under the 3-2-1', words.textContent);
      t.ok(until(t, () => M.run && M.run.phase === 'ride', 200) >= 0, 'off again');
      careful(t); after(t);
      t.eq(S.coins - coins, 80, 'the gems pay once');
      t.eq(S.flags['act.sled.best'], ms, 'the same ride keeps the best');
    }],
    ['a run missing two gates shows +4 s', async (t) => {
      const { game } = t, M = await bloomed(t);
      t.ok(go(t), 'riding');
      ride(t, (r) => Math.max(-1, Math.min(1, (r.next < 2 ? -2 - r.d : -r.d) * 3 + carefulSteer({ ...r, d: 0 }, M.shape))), null, (R) => R.r.next >= 2);
      let r = M.run.r;
      t.eq(r.missed, 2, 'two gates missed');
      const box = M.hud.root.querySelector('.sled-call');
      t.ok(box.textContent === '+2 seconds' && box.classList.contains('late') && box.classList.contains('show'), 'the word for it', box.textContent);
      t.frames(30);
      r = M.run.r;
      t.eq(M.hud.root.querySelector('.sled-clock b').textContent, clock(Math.round(r.t * 1000) + 4000), 'the clock shows them');
      t.ok(M.droop[0] === 1 && M.droop[1] > 0.5 && M.droop[2] === 0, 'their flags droop', [...M.droop]);
      careful(t);
      const ms = timeOf(M.run.r), rode = M.run.r.t * 1000;
      t.near(ms - rode, 4000, 1, 'the time has 4 s more than the ride');
      t.eq(M.run.r.missed, 2, 'the rest were good');
      t.frames(80);
      t.ok(/2 gates missed: \+4 seconds/.test(game.ui.banner.textContent), 'the card says so', game.ui.banner.textContent);
      t.ok(game.ui.banner.textContent.includes(ms < M.course.par * 1.4 ? 'Under 0:16.4 goes up on the board.' : 'Under 0:20.0 wins a prize.'), 'and what to beat next', [ms, game.ui.banner.textContent]);
      t.ok(/back to the top/.test(game.ui.feedEl.textContent), 'the feed names the way back up', game.ui.feedEl.textContent);
      t.eq(game.S.flags['act.sled.best'], ms, 'the best holds them too');
      t.ok(go(t) && [...M.droop].every((v) => v === 0), 'the flags are up again for the next ride');
      M.stop();
    }],
    ['a faster run than his: the plaque, Items › Keepsakes, his word, once', async (t) => {
      const { game } = t, M = await bloomed(t), S = game.S;
      t.ok(go(t), 'riding');
      quick(t);
      const ms = timeOf(M.run.r);
      t.note('quick', ms);
      t.ok(ms < M.course.par, `${ms} ms beats ${M.course.par} ms`);
      const lines = after(t);
      t.ok(S.flags['act.sled.t3'] === true && S.items.nook_gift_sled_plaque === 1, 'the plaque', act(S));
      t.eq(lines[lines.length - 1], 'Fast. Faster than me. Brrr-rrr... proud.', 'his word, last');
      t.ok(lines.includes('You got the Sled Plaque!'), 'held up first', lines);
      t.eq(journalItems(S).keepsakes.join(), 'nook_gift_sled_plaque', 'under Keepsakes');
      t.ok(journalItems(S).key.includes('tea_tray'), 'the tray is a key item');
      t.eq(stepOf(S, 'act-sledding'), 'done', 'the journal is done');
      const before = JSON.stringify([S.coins, S.items]);
      t.ok(go(t), 'again'); quick(t);
      t.eq(after(t).length, 0, 'nothing more to say');
      t.eq(JSON.stringify([S.coins, S.items]), before, 'nothing paid twice');
    }],
    ['the keyboard, a gamepad and touch each steer and boost', async (t) => {
      const { game, input } = t, M = await bloomed(t);
      const side = (f) => { if (!go(t)) return null; const d0 = M.run.r.d; f(); const o = { d: M.run.r.d - d0, boost: M.run.r.boost > 0, speed: M.run.r.speed }; return o; };
      const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
      const check = (who, o, dir) => t.ok(o && o.d * dir > 0.6 && o.boost && o.speed === SLED.max, who + ': steers ' + (dir > 0 ? 'right' : 'left') + ' and boosts', o);
      check('keyboard', side(() => { key('keydown', 'KeyW'); key('keydown', 'KeyD'); t.frames(16); key('keydown', 'ShiftLeft'); t.frames(4); key('keyup', 'ShiftLeft'); key('keyup', 'KeyD'); key('keyup', 'KeyW'); }), 1);
      M.stop();
      const btn = () => ({ pressed: false, value: 0 }), pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, btn), id: 'act-home pad', index: 0, timestamp: 0 };
      const own = Object.prototype.hasOwnProperty.call(navigator, 'getGamepads'), old = navigator.getGamepads;
      const at = input.padMap ? input.padMap.dash : null;
      try {
        navigator.getGamepads = () => [pad];
        const o = side(() => {
          pad.axes[0] = -1; t.frames(16);
          for (const i of at != null ? [].concat(at) : [1]) pad.buttons[i] = { pressed: true, value: 1 };
          t.frames(3);
        });
        check('gamepad', o, -1);
      } finally { if (own) navigator.getGamepads = old; else delete navigator.getGamepads; input.padPrev = []; t.frames(2); }
      M.stop();
      const was = input.touchVisible;
      input.showTouch(); t.frames(2);
      try {
        const zone = input.touchRoot.querySelector('.mzone'), roll = input.touchRoot.querySelector('.tb.roll'), use = input.touchRoot.querySelector('.tb.use');
        const pe = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 11, pointerType: 'touch', clientX: x, clientY: y }));
        const o = side(() => {
          const b = zone.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
          t.eq(roll.querySelector('.tl').textContent + '|' + use.textContent, 'Boost|Off', 'the buttons say what they do');
          pe(zone, 'pointerdown', x, y); pe(zone, 'pointermove', x + 90, y); t.frames(16);
          pe(roll, 'pointerdown', 0, 0); t.frames(3); pe(roll, 'pointerup', 0, 0);
          pe(zone, 'pointerup', x + 90, y);
        });
        check('touch', o, 1);
        t.frames(1);
        t.press('interact'); t.frames(2);
        t.eq(roll.querySelector('.tl').textContent, 'Roll', 'Roll again, off the tray');
      } finally { M.stop(); if (!was) { input.touchVisible = false; input.touchRoot.classList.add('hidden'); } input.setDevice('keyboard'); t.frames(1); }
      void game;
    }],
    ['dizzy under the fade: Pip\'s last heart gone between Use and the ride, he wakes by the Tree as ever', async (t) => {
      const { game, D, pl, ui } = t, M = await bloomed(t), c = M.course;
      D.god(false);
      for (const [what, how] of [['the start post', () => M.begin()], ['the finish post', () => M.backUp()]]) {
        t.resetPlayer(); D.teleport(c.x + 1.2, c.z + 0.4, 0, 0); t.frames(3);
        game.S.hp = 1; pl.iframes = 0;
        how(); t.frames(5);
        t.ok(!!game.trans && game.playerHurt(1, pl.pos.x + 1, pl.pos.z) && pl.state === 'dizzy', what + ': bonked as the screen darkens');
        t.frames(40);
        t.ok(!M.run && pl.state === 'dizzy' && pl.pos.x > 60, what + ': no ride, no lift', { run: !!M.run, state: pl.state });
        t.ok(until(t, () => pl.state === 'normal' && !game.trans, 400) >= 0, 'he wakes');
        t.near(Math.hypot(pl.pos.x - game.world.spawn.x, pl.pos.z - game.world.spawn.z), 0, 3, 'by the Great Tree');
        t.ok(game.S.hp === game.S.maxHp && pl.iframes < 2 && !ui.dizzyEl.classList.contains('show'), 'with all his hearts, and nothing left of it', { hp: game.S.hp, iframes: pl.iframes });
      }
    }],
    ['the beats of a tier wait for a player who quits before them, and come once', async (t) => {
      const { game } = t, M = await bloomed(t), quit = () => { game.saveAndQuit(); until(t, () => game.state === 'title', 200); game.continueGame(); };
      const listen = (n = 240) => { const l = []; for (let i = 0; i < n; i++) { l.push(...boxes(t)); t.frames(2); } return l; };
      t.ok(go(t), 'riding'); quick(t);
      t.frames(10);
      t.ok(M.run && M.run.phase === 'out', 'gliding past the finish');
      quit();
      const S = game.S, coins = S.coins;
      t.ok(S.flags['act.sled.t3'] === true && S.items.nook_gift_sled_plaque === 1 && !S.flags['act.sled.told'], 'the tiers are in the save, their beats to come', act(S));
      let said = listen();
      t.ok(said.includes('You got the Sled Plaque!') && said.includes('Fast. Faster than me. Brrr-rrr... proud.'), 'he holds the plaque up, and Frostbun\'s word', said);
      t.eq(game.S.flags['act.sled.told'], 3, 'told');
      t.eq(game.S.coins, coins, 'nothing is paid again');
      quit(); said = listen();
      t.ok(!said.includes('You got the Sled Plaque!') && !said.some((l) => /proud/.test(l)), 'not a second time', said);
    }],
    ['the snow: a ride that keeps to it touches nothing, and from afar it fades in', async (t) => {
      const { game, D } = t, M = await bloomed(t), c = M.course;
      const width = (s, k) => { const i = Math.max(0, Math.min(c.len - 3, Math.floor(s))); return Math.min(...[0, 1, 2, 3].map((j) => c.sides[i + j][k])); };
      for (const k of [0, 1]) {
        t.ok(go(t), 'riding');
        let bonks = 0;
        ride(t, (r) => Math.max(-1, Math.min(1, ((k ? 1 : -1) * Math.min(c.gates.some((g) => Math.abs(g.s - r.s) < 5) ? 1.2 : 2, Math.max(0, width(r.s, k) - 0.15)) - r.d) * 2 + carefulSteer({ ...r, d: 0 }, M.shape))), null, (R) => { if (R.bonkT > 0) bonks++; return false; });
        t.eq(bonks, 0, `along its ${k ? 'right' : 'left'} edge`); t.eq(M.run.r.missed, 0, 'through every gate');
        t.note(k ? 'right' : 'left', timeOf(M.run.r));
        after(t);
      }
      // walking up to it: nothing at 41 m, then a little more with every step, all of it by 28 m
      const h = M.halves[0], cam = game.camera, dist = () => Math.min(...h.pts.map((p) => Math.hypot(p.x - cam.position.x, p.z - cam.position.z)));
      const x0 = 22, z0 = 7, to = h.pts.reduce((a, p) => (Math.hypot(p.x - x0, p.z - z0) < Math.hypot(a.x - x0, a.z - z0) ? p : a)), yaw = Math.atan2(to.x - x0, to.z - z0);
      const seen = [];
      D.setView('fp');
      for (let i = 0; i < 96; i++) {
        D.teleport(x0 + Math.sin(yaw) * i * 0.25, z0 + Math.cos(yaw) * i * 0.25, yaw, 0); t.frames(2);
        seen.push([+dist().toFixed(2), h.hub.visible ? +h.strip.material.opacity.toFixed(3) : 0]);
      }
      t.note('seen', seen.filter((_, i) => i % 8 === 0));
      t.ok(seen[0][0] > 40 && seen[0][1] === 0, 'not there from beyond 40 m', seen[0]);
      const jump = Math.max(...seen.slice(1).map((q, i) => Math.abs(q[1] - seen[i][1])));
      t.ok(jump < 0.08, 'no step of 25 cm shows more than a little of it', jump);
      t.ok(seen.some((q) => q[1] === 1) && seen[seen.length - 1][1] === 1, 'all there, up close', seen[seen.length - 1]);
    }],
    ['the end of a ride: menus hold it, everything else ends it, and only the finish pays', async (t) => {
      const { game, D, ui, pl } = t, M = await bloomed(t), before = JSON.stringify([game.S.coins, act(game.S)]);
      const mid = () => { t.ok(go(t), 'riding'); careful(t, (R) => R.r.s > 40); return M.run; };
      // pause, map and journal: the clock and the tray stand still, then the ride goes on
      let R = mid();
      for (const [what, open] of [['pause', () => t.press('pause')], ['map', () => t.press('map')], ['journal', () => t.press('journal')]]) {
        open(); t.frames(2);
        const a = [R.r.s, R.r.t];
        t.ok(!!ui.menu, what + ' opens');
        t.frames(60);
        t.ok(M.run === R && R.r.s === a[0] && R.r.t === a[1] && M.hud.root.hidden, what + ': the ride waits', [a, R.r.s, R.r.t]);
        ui.closeMenu(true); t.frames(10);
        t.ok(M.run === R && R.r.s > a[0], what + ' closed: on it goes');
      }
      // Use hops off
      t.press('interact'); t.frames(2); clean(t, 'hop off');
      const p = pl.pos.clone(); t.move(0, 1); t.frames(40); t.move(0, 0);
      t.ok(pl.pos.distanceTo(p) > 1, 'and walks away');
      // Pip gets dizzy (nothing on the run can do it: this is the debug way), and wakes by the Tree
      mid(); D.down(); t.frames(3); clean(t, 'dizzy');
      t.ok(until(t, () => pl.state === 'normal' && !game.trans, 400) >= 0, 'he wakes');
      t.near(Math.hypot(pl.pos.x - game.world.spawn.x, pl.pos.z - game.world.spawn.z), 0, 3, 'by the Great Tree');
      // put somewhere else
      mid(); pl.place(0, 13, 0); t.frames(3); clean(t, 'moved');
      // another realm, and home again
      mid();
      const r = await D.realm('sandbox', 'centre'); t.frames(5);
      t.ok(r && r.ok !== false && game.realms.id === 'sandbox', 'in the sandbox', r);
      clean(t, 'a new realm');
      t.ok(!M.course && !M.spots.length, 'which has no run');
      const b = await D.realm('home'); t.frames(5);
      t.ok(b && b.ok !== false && M.course && M.open && M.spots.length === 3, 'home: the run is there again');
      // a save half-way down: an ordinary spot to Continue from
      mid(); game.save(true);
      const S = store.get(SAVE_KEY), at = [pl.pos.x, pl.pos.z];
      load(t, S);
      clean(t, 'Continue');
      t.near(Math.hypot(pl.pos.x - at[0], pl.pos.z - at[1]), 0, 0.5, 'where he was');
      // Save & Quit
      mid(); game.saveAndQuit();
      t.ok(until(t, () => game.state === 'title', 200) >= 0, 'the title'); clean(t, 'Save & Quit');
      game.continueGame(); for (let i = 0; i < 60 && (game.trans || ui.dlg); i++) { t.dlgDone(); t.frames(4); }
      t.eq(JSON.stringify([game.S.coins, act(game.S)]), before, 'nothing was paid or timed');
      t.ok(go(t), 'and the run still runs'); M.stop();
    }],
    ['through a house door and back: no run indoors, and outside the one run is open again and still rides', async (t) => {
      const { game, D } = t, M = await bloomed(t), W = game.world, own = DOOR_PORTALS[0];
      const door = W.interact.find((i) => i.kind === 'door' && i.n === 0), out = W.spawns.cottage_1;
      const runs = () => game.scene.children.filter((q) => q.children.some((h) => h.name === 'sled run 1')).length;
      const through = async () => { t.press('interact'); t.frames(1); await settleSwap(t); t.frames(3); };
      const indoors = (why, step) => {
        t.eq(game.realms.id, 'sandbox_cottage', why);
        t.ok(!M.course && !M.open && !M.spots.length && runs() === 0 && !M.onStrip(0, 0), 'no run in a house', { open: M.open, spots: M.spots.length, runs: runs() });
        t.eq(stepOf(game.S, 'act-sledding'), step, why + ': its quest stands where it did');
      };
      const leave = async () => {
        const X = game.world.portals.find((q) => q.id === 'sandbox_cottage:exit');
        D.teleport(X.x, X.z - 1.6, 0, 0); t.frames(3);
        await through();
      };
      try {
        DOOR_PORTALS[0] = { ...own, id: 'test:door', name: 'A Test Cottage', to: { realm: 'sandbox_cottage', spawn: 'entry' }, needs: 'flag:test:door', debug: true };
        game.S.flags['test:door'] = game.S.flags[doorSeen(0)] = true;
        t.ok(go(t), 'riding'); careful(t, (R) => R.r.s > 40); M.stop(); t.frames(3);
        D.teleport(out.x, out.z, Math.atan2(door.x - out.x, door.z - out.z), 0); t.frames(3);
        t.eq(game.target && game.target.label, 'Enter · A Test Cottage', 'the door');
        await through(); indoors('inside', 0); clean(t, 'indoors');
        t.ok(game.realms.resident === W, 'the island waits outside');
        await leave();
        t.ok(game.world === W, 'the same island');
        t.ok(M.open && M.spots.length === 3 && runs() === 1 && M.group.visible, 'its one run is open', { open: M.open, runs: runs() });
        t.ok(M.solids.length === 2 && M.solids.every((c) => c.active) && M.tufts.length > 20 && M.tufts.every((d) => d.cut && d.sledCut), 'its posts solid, its snow clear');
        t.ok(go(t), 'and it rides');
        const r = M.run.r; careful(t);
        t.near(timeOf(r), M.course.par, 100, 'as fast as ever'); after(t); clean(t, 'down');
        // a save made indoors: Continue starts in the house, with the island not there at all
        const step = stepOf(game.S, 'act-sledding');
        t.ok(step > 0, 'the ride moved its quest on', step);
        await D.realm('sandbox_cottage'); t.frames(3); game.save(true);
        const S = store.get(SAVE_KEY);
        D.loadSave(S); await settleSwap(t); t.dlgDone(); t.frames(3); indoors('Continue', step);
        const b = await D.realm('home'); t.frames(5);
        t.ok(b && b.ok !== false && M.open && runs() === 1 && M.spots.length === 3, 'and home has the run', b);
      } finally {
        delete game.S.flags['test:door']; delete game.S.flags[doorSeen(0)];
        if (game.realms.id !== 'home') await D.realm('home');
        fillDoorPortals(game.world);
      }
    }],
    ['nothing spawns while Pip rides, and critters in the way cannot bump him', async (t) => {
      const { game, D } = t, M = await bloomed(t);
      D.god(false); D.freezeAI(false);
      const hp = game.S.hp;
      t.ok(go(t), 'riding');
      const L = M.course.line;
      for (const s of [30, 50, 70]) { D.spawn('slime', 5, 0); const e = D.last; e.pos.set(L[s][0], game.world.ground(L[s][0], L[s][1]), L[s][1]); e.prev.copy(e.pos); }
      const mine = game.enemies.slice();
      careful(t);
      t.eq(M.run.r.missed, 0, 'the line is still free');
      t.ok(game.enemies.every((e) => mine.includes(e)), 'nothing new came', game.enemies.length);
      t.eq(game.S.hp, hp, 'not a scratch');
      after(t);
      const n = game.enemies.length;
      D.pose('peaks'); t.clearEnemies(); t.frames(60 * 8);
      t.ok(game.enemies.length > 0, 'after the ride they come again', { n });
    }],
    ['full lock into the trees, either way, still comes down', async (t) => {
      const M = await bloomed(t);
      for (const side of [1, -1]) {
        t.ok(go(t), 'riding');
        let far = 0;
        const k = ride(t, () => side, null, (R) => { far = Math.max(far, Math.abs(R.r.d)); return false; });
        t.ok(M.run && M.run.phase === 'out', `${side > 0 ? 'right' : 'left'}: down in ${(k / 60).toFixed(1)} s, never more than ${far.toFixed(1)} m off the line`, { k, far });
        t.ok(k < 60 * 60 && far < 7, 'in good time, held by the soft wall', { k, far });
        after(t); clean(t, 'down');
      }
      // hands off: no gate is a must
      t.ok(go(t), 'riding'); const k = ride(t, () => 0);
      t.ok(M.run && M.run.phase === 'out', `hands off: down in ${(k / 60).toFixed(1)} s, ${M.run && M.run.r.missed} gates missed`);
      after(t);
    }],
    ['Motion comfort: no FOV push, less snow; first person sits 0.3 m lower and looks down the run', async (t) => {
      const { game, D, view } = t, M = await bloomed(t);
      const R3 = game.renderer, gl = R3.getContext(), w = gl.drawingBufferWidth, h = Math.floor(gl.drawingBufferHeight * 0.3);
      const sc = new THREE.Vector4(), size = R3.getSize(new THREE.Vector2());
      // only the strip that is read is drawn, with the frame's own shadows: 32 whole frames took ten minutes in software WebGL
      const pixels = () => {
        const b = new Uint8Array(w * h * 4), auto = R3.shadowMap.autoUpdate, on = R3.getScissorTest();
        R3.getScissor(sc); R3.shadowMap.autoUpdate = false; R3.setScissorTest(true); R3.setScissor(0, 0, size.x, size.y * 0.3 + 1);
        R3.render(game.scene, game.camera); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b);
        R3.setScissor(sc); R3.setScissorTest(on); R3.shadowMap.autoUpdate = auto;
        return b;
      };
      const rim = () => {
        t.frames(1, { draw: true });
        const a = pixels(); M.tray.visible = false; const b = pixels(); M.tray.visible = true;
        let n = 0;
        for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++;
        return +(n / (w * h)).toFixed(3);
      };
      const run = (calm) => {
        t.settings.set('reduceMotion', calm);
        D.setView('fp');
        const L = M.course.line[0];
        D.teleport(L[0], L[1], 0, 0); t.frames(2); D.sled.start();
        t.ok(until(t, () => M.run && !game.trans, 60) >= 0, 'on the tray'); t.frames(20);
        const eye = view.eye.y - game.player.root.position.y;   // sitting still (the eye glides after the feet on a slope)
        until(t, () => M.run && M.run.phase === 'ride', 200); t.frames(30);
        const fov = game.camera.fov;
        t.press('dash'); t.frames(18);
        const o = { eye, push: game.camera.fov - fov, rim: [] };
        let off = 0;
        // the tray's rim is really on the screen: how much of its lowest 30 % the tray changes, on humps and flats too
        for (const s of [20, 32, 48, 60, 72, 88, 92, 104]) { careful(t, (R) => R.r.s >= s); o.rim.push([s, rim()]); }
        M.stop(); t.frames(30); go(t);
        careful(t, (R) => { const y = Math.abs(((view.yaw - game.player.ride.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (R.r.s > 20) off = Math.max(off, y); return R.r.s > 90; });
        M.stop(); t.frames(90);
        return { ...o, off, back: view.eye.y - game.player.root.position.y };
      };
      const a = run(false), b = run(true);
      t.note('normal', a); t.note('calm', b);
      t.ok(a.push > 1.5, 'a boost opens the view', a); t.ok(Math.abs(b.push) < 0.05, 'not with Motion comfort', b);
      for (const o of [a, b]) { t.ok(o.rim.every((q) => q[1] > 0.12), 'the tray\'s rim shows all the way down', o.rim); t.near(o.back - o.eye, 0.3, 0.06, 'the eye is lower on the tray'); t.ok(o.off < 0.75, 'the view follows the run', o.off); }
    }],
    ['the board reads his time, then Pip\'s; the finish post takes Pip back to the top', async (t) => {
      const { game } = t, M = await bloomed(t), par = clock(M.course.par);
      t.eq(standAt(t, 'board'), 'Read · Sledding Times', 'the prompt');
      const read = () => { game.interact(game.target); t.frames(1); const l = game.ui.dlg ? game.ui.dlg.lines.slice() : []; t.dlgDone(); t.frames(3); return l; };
      let l = read();
      t.eq(l[0], `Frostbun: ${par}. ` + text('ui.sled.board.none'), 'only his');
      t.eq(l[1], text('ui.sled.board.where'), 'and where the run is');
      t.ok(game.world.pathDAt(M.boardAt.x, M.boardAt.z) > 2 && Math.hypot(M.boardAt.x, M.boardAt.z) < 17.01, 'on the plaza, off the path');
      t.ok(go(t), 'riding'); careful(t); after(t);
      standAt(t, 'board'); l = read();
      t.eq(l[0], `Frostbun: ${par}. Pip: ${clock(game.S.flags['act.sled.best'])}.`, 'Pip\'s under it');
      t.eq(standAt(t, 'again'), 'Use · Back to the top', 'the finish post');
      game.interact(game.target);
      t.ok(until(t, () => !game.trans && Math.hypot(game.player.pos.x - M.course.x, game.player.pos.z - M.course.z) < 1.8, 90) >= 0, 'at the top again, by the start post');
      t.frames(3);
      t.eq(game.target && game.target.label, 'Use · Sled run', 'facing the start post');
    }],
    ['Frostbun naps on: Wake · Frostbun as before, and no ride starts his fight', async (t) => {
      const { game } = t, M = await bloomed(t), b = game.bosses.peaks;
      const st = () => b && [b.state, b.rematch, +b.pos.x.toFixed(2), +b.pos.z.toFixed(2)].join();
      const s0 = st();
      t.ok(b && b.state === 'sleep' && b.rematch, 'napping in his arena', s0);
      t.ok(go(t), 'riding'); careful(t);
      t.ok(!game.fight, 'no fight on the way'); after(t);
      t.eq(st(), s0, 'he has not moved');
      t.D.teleport(b.pos.x, b.pos.z + b.r + 1.4, Math.PI, 0); t.frames(4);
      t.eq(game.target && game.target.label, 'Wake · Frostbun', 'he can still be woken');
      t.ok(!game.S.rematches || !game.S.rematches.peaks || game.S.rematches.peaks === true, 'the rematch record is as it was');
    }],
    ['what it costs: the open run and the board add at most 6 draw calls to a view, only the board on the plaza, in both cameras', async (t) => {
      const { game, D } = t, M = await bloomed(t), R = game.renderer, W = game.world, rows = [];
      const I = R.info, sm = R.shadowMap;
      // the main pass and the hands: the shadow pass is left out (nothing of the run casts, and it differs from frame to frame)
      const count = () => {
        const was = I.autoReset, draw = sm.render, sh = { calls: 0, tris: 0 };
        I.autoReset = false; I.reset();
        sm.render = function (...a) { const c = I.render.calls, n = I.render.triangles; draw.apply(this, a); sh.calls += I.render.calls - c; sh.tris += I.render.triangles - n; };
        t.frames(1, { draw: true });
        sm.render = draw; I.autoReset = was;
        return { calls: I.render.calls - sh.calls, tris: I.render.triangles - sh.tris };
      };
      const c = M.course, b = M.boardAt, at = (p, q, back = 0) => { const a = Math.atan2(q[0] - p[0], q[1] - p[1]); return [p[0] - Math.sin(a) * back, p[1] - Math.cos(a) * back, a]; };
      const views = [['start', at(c.line[0], c.line[20])], ['gate 3', at(c.line[34], c.line[44])], ['finish', at(c.line[100], c.line[120])], ['board', at([0, 9.5], [b.x, b.z])], ['arena', [W.arenas.peaks.x, W.arenas.peaks.z, -Math.PI / 2]]];
      const most = { board: 2, arena: 4 };   // (the arena's view west is at the 200-call target without the run: docs/roadmap/progress.md)
      for (const mode of ['fp', 'tp']) for (const [name, [x, z, yaw]] of views) {
        D.setView(mode); D.teleport(x, z, yaw, -0.08); t.frames(8); t.clearEnemies();
        M.group.visible = true; t.frames(3); const on = count();
        M.group.visible = false; t.frames(3); const off = count();
        M.group.visible = true;
        rows.push([mode, name, on.calls, on.calls - off.calls, on.tris - off.tris]);
        t.ok(on.calls - off.calls <= (most[name] || 6), `${mode} ${name}: ${on.calls - off.calls} more calls`, rows[rows.length - 1]);
      }
      t.note('rows', rows);
    }],
  ], { desc: 'S-158a Sledding with Frostbun: hidden before the ending, the careful bot against the par, missed gates, the tiers, every input device, every way a ride can end, the board', prepare: { view: 'fp', pose: 'spawn', god: true } });
}
