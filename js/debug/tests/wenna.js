// The `wenna` in-page suite: the Interlude's second half, from the horizon to Nell's Jetty (registered by js/debug/tests.js; only
// loaded with ?debug=1). Later steps of M09 add theirs.
//   S-064, the isles on the horizon (js/sky-home.js SKY_HOME, js/sky.js SkySprites):
//   at their bearings    six painted cards where the table says, every window's light on its painted spot (read back from the
//                     picture), a card without its painting is not drawn, nor are its windows
//   the lights           on from dusk to dawn, dark for good from wennaAwake, each back with its beacon; a scene's own light, which
//                     a new session and another realm end; nothing is written while nothing changes
//   the mist             Kettle Isle and Saltglass Flats until act2done, and their stones' windows
//   one draw             all of it in the sky-sprite call there was
//   S-065, Wenna's voice (js/content/wenna.js, js/wenna-mod.js, js/interact.js talkWenna):
//   at the pedestal      the shipped Look until wennaAwake, then Talk: her lines in order and in turn, on with the story, saved; a
//                     carried Starseed is still placed; the night line once a night
//   her voice around it  the glow and her music at -6 dB while her box is open, the region's back at once; through a whole scene;
//                     nothing of it left by a skip, a new session or the title
//   the hum              within 12 m, every 9 s, with the sockets lighting up; never asleep, far away or in a talk
//   Ask the Tree, Lore   her frame, leaf and opening line; her music until the journal closes; "Wenna said" in number order
// `wenna-layout`: her frame at this viewport (CI runs it on a portrait phone with no art too): the HUD audit, 4.5:1 for the line and
// the name, the ornament on screen, no glint with motion comfort
import * as THREE from 'three';
import { Assets } from '../../assets.js';
import { KIND as SKY_KIND } from '../../sky.js';
import { SKY_HOME } from '../../sky-home.js';
import { store } from '../../core.js';
import { SAVE_KEY } from '../../data.js';
import { WENNA_STAGES, wennaSeen, wennaText } from '../../content/wenna.js';
import { HUM } from '../../wenna-mod.js';
import { addScenes, removeScenes } from '../../scenes.js';
import { audit, contrast, frameContrast } from '../../hud/hud.js';
import { forgetAsked } from '../../hud/journal.js';
import { t as text } from '../../text/index.js';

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
/** into realm `id`, its fades run out */
async function goRealm(t, id) {
  const { game, D } = t, r = await D.realm(id);
  for (let i = 0; i < 20000 && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(0); }
  return t.ok(r && r.id === id, `G.debug.realm('${id}')`, r);
}
/** main-pass draw calls of the current view (the shadow map not redrawn) */
function mainCalls(game) {
  const r = game.renderer;
  game.render(1, 0);
  const au = r.shadowMap.autoUpdate, ar = r.info.autoReset;   // the loop runs with autoReset off (main.js): put it back
  r.shadowMap.autoUpdate = false; r.info.autoReset = false; r.info.reset();
  r.render(game.scene, game.camera);
  r.info.autoReset = ar; r.shadowMap.autoUpdate = au;
  return r.info.render.calls;
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** the horizon as drawn, by card key ({ az, w, haze, windows }) */
const horizon = (t) => Object.fromEntries(t.D.sky.cards().map((c) => [c.key, c]));
/** the windows' light by isle: 1 or 0 when all of its windows agree on it */
const lights = (t) => { const H = horizon(t), o = {}; for (const c of SKY_HOME.cards) if (H[c.key]) { const w = H[c.key].windows; o[c.land] = w.every((v) => v === w[0]) ? w[0] : w; } return o; };
/** every card's painting has landed (?noassets: none has, and there is nothing to look at) */
async function painted(t) {
  await Assets.loadDeferred();
  t.frames(2);
  const n = t.D.sky.cards().length, want = SKY_HOME.cards.filter((c) => Assets.billboards[c.key]).length;
  t.eq(n, want, 'a card for every painting there is');
  if (n < SKY_HOME.cards.length) t.note('skipped', `${n} of ${SKY_HOME.cards.length} paintings`);
  return n === SKY_HOME.cards.length;
}
/** the horizon's quads alone (no cloud) drawn by a narrow camera at the eye that looks at (az, y) of a card R m out → the mean colour
 *  [r, g, b] of the middle of the picture, 0..255 */
function look(t, az, y, R) {
  const { game } = t, P = game.sky.sprites, r = game.renderer, g = P.mesh.geometry, rt = new THREE.WebGLRenderTarget(32, 32), px = new Uint8Array(4 * 4 * 4);
  const cam = new THREE.PerspectiveCamera(1, 1, 0.1, 1000), e = game.camera.position, sc = new THREE.Scene(), home = P.mesh.parent, at = P.cards[0].i, end = P.cards[P.cards.length - 1].win.at(-1);
  cam.position.copy(e); cam.lookAt(e.x + Math.sin(az) * R, y, e.z + Math.cos(az) * R); cam.updateMatrixWorld();
  sc.add(P.mesh); g.setDrawRange(at * 6, (end - at + 1) * 6);
  const was = r.getRenderTarget();
  try { r.setRenderTarget(rt); r.clear(); r.render(sc, cam); r.readRenderTargetPixels(rt, 14, 14, 4, 4, px); } finally { r.setRenderTarget(was); g.setDrawRange(0, Infinity); home.add(P.mesh); rt.dispose(); }
  return [0, 1, 2].map((k) => px.reduce((s, v, i) => s + (i % 4 === k ? v : 0), 0) / 16);
}

// ---- S-065
/** a bloomed island at noon, the clock held; awake: Wenna is */
async function bloomed(t, awake = true, hour = 12) {
  load(t, await fixture('act1-bloomed'));
  t.D.freezeTime(true); t.D.setTime(hour);
  if (awake) t.D.flags.set('wennaAwake', true);
}
/** Pip `dist` m south of the pedestal, looking at it → the prompt */
function atPedestal(t, dist = 2.1) {
  const P = t.game.world.pedestal;
  t.D.teleport(P.x, P.z + dist, Math.PI, -0.05); t.frames(3);
  return t.game.target ? t.game.target.label : null;
}
/** the open box as the player has it → { lines, name, frame (its frame-* class, or ''), leaf } | null */
function box(t) {
  const { ui } = t, e = ui.dlgEl;
  return ui.dlg ? { lines: ui.dlg.lines.slice(), name: e.querySelector('.name').textContent, frame: [...e.classList].find((c) => c.startsWith('frame-')) || '', leaf: !!e.querySelector('.portrait .wleaf') && !e.classList.contains('noportrait') } : null;
}
/** Use at the pedestal, read, and on to the end → the box, or null when none opened */
function talk(t) { atPedestal(t); t.press('interact'); t.frames(2); const b = box(t); t.dlgDone(); t.frames(2); return b; }
/** run fn with every sound noted: fn(sounds) */
async function hearing(t, fn) {
  const A = t.G.audio, sfx = A.sfx, heard = [];
  A.sfx = function (n, o) { heard.push(n); return sfx.call(this, n, o); };
  try { await fn(heard); } finally { A.sfx = sfx; }
}
const track = (t) => t.G.audio.track();
const lit = (t) => t.ui.wennaGlow.classList.contains('lit');

export default function register(suite) {
  suite('wenna', [
    ['the horizon: six isles at their bearings, each window\'s light on its painted spot, none of it without the painting (S-064)', async (t) => {
      const { game, D } = t, sky = game.sky, P = sky.sprites;
      load(t, await fixture('act1-fresh'));
      if (!await painted(t)) return;
      const H = horizon(t);
      t.eq(P.count(SKY_KIND.isle), 6, 'six cards');
      for (const c of SKY_HOME.cards) {
        t.ok(Math.abs(wrap(H[c.key].az - (Math.PI - c.deg * Math.PI / 180))) < 0.001, `${c.land} at ${c.deg}°`, H[c.key]);
        t.eq(H[c.key].w, c.w, c.land + ': width');
        t.ok(Math.abs(wrap(H[c.key].az - Math.PI)) > 0.32, c.land + ' clear of the line to the Great Tree');
      }
      const isle = P.list.find((q) => q.key === 'sky_isle');
      t.ok(isle && isle.az === 2.3 && isle.R === 900 && isle.y === 135 && isle.w === 92, 'the sky isle where it was', isle);
      // each window's light, in the picture: warm and bright at its spot when lit, the dark isle when not, nothing beside it (the
      // mist off the two far isles, so each is dark against the sky)
      D.freezeTime(true); D.setTime(23); D.flags.set('act2done', true); t.frames(1);
      const rows = [];
      for (const c of SKY_HOME.cards) for (const [u, v, size] of c.windows) {
        const y = (1 - v) * c.w * P.atlas.cells[c.key].aspect, at = (o) => c.az - ((u + o - 0.5) * c.w) / SKY_HOME.R, see = (o) => look(t, at(o), y, SKY_HOME.R);
        D.sky.win(c.key, 1); t.frames(1); const on = see(0), by = see(size);
        D.sky.win(c.key, 0); t.frames(1); const off = see(0), byOff = see(size);
        D.sky.win(c.key, null);
        rows.push([c.land, u, v, on.map(Math.round), off.map(Math.round)]);
        t.ok(on[0] > off[0] + 90 && on[1] > off[1] + 60 && on[0] >= on[2], `${c.land} (${u}, ${v}): a warm light there`, { on, off });
        t.ok(by.every((q, k) => Math.abs(q - byOff[k]) < 2), `${c.land} (${u}, ${v}): and none a window's width beside it`, { by, byOff });
        t.ok(off[2] < 140, `${c.land} (${u}, ${v}): dark, on the isle`, off);
      }
      D.flags.set('act2done', null);
      t.note('windows', rows);
      // a card whose painting is missing: neither it nor its windows; back with it, lit as before
      const keep = Assets.billboards.horizon_isle_c, n = P.list.length;
      try {
        delete Assets.billboards.horizon_isle_c; sky.refreshArt(); t.frames(1);
        t.ok(!horizon(t).horizon_isle_c && P.list.length === n - 4, 'Duskwick without its painting: no card and none of its three windows', [n, P.list.length]);
        t.ok(horizon(t).horizon_isle_d.windows.every((w) => w === 1), 'the others stay lit');
      } finally { Assets.billboards.horizon_isle_c = keep; sky.refreshArt(); }
      t.frames(1);
      t.ok(P.list.length === n && lights(t).duskwick === 1, 'its painting back: lit again at once', lights(t));
      D.freezeTime(false);
    }],
    ['the horizon\'s lights: on from dusk to dawn, dark from wennaAwake, back with each beacon; a scene\'s own light ends with the session and the realm (S-064)', async (t) => {
      const { game, D } = t, sky = game.sky, at = () => sky.sprites.mesh.geometry.attributes, F = D.flags;
      load(t, await fixture('act1-bloomed'));
      if (!await painted(t)) return;
      const NEAR = ['pinewhistle', 'archwater', 'duskwick', 'threemills'], all = (v, what) => { const L = lights(t); return t.ok(NEAR.every((k) => L[k] === v), what, L); };
      D.freezeTime(true);
      D.setTime(23); t.frames(1); all(1, '23:00 before Wenna wakes: the four near isles are lit');
      t.ok(lights(t).kettle === 0 && lights(t).saltglass === 0, 'the two in the mist are dark', lights(t));
      const v1 = at().a1.version, v3 = at().a3.version;
      t.frames(30);
      t.ok(at().a1.version === v1 && at().a3.version === v3, 'nothing is written while nothing changes');
      for (const h of [12, 8, 16]) { D.setTime(h); t.frames(1); all(0, h + ':00: no light by day'); }
      D.setTime(18.6); t.frames(1);
      const dusk = lights(t).archwater;
      t.ok(dusk > 0.05 && dusk < 0.95, 'coming on at dusk', dusk);
      D.setTime(4); t.frames(1); all(1, '04:00: still lit');
      try {
        F.set('wennaAwake', true); t.frames(1); all(0, 'after wennaAwake: dark');
        for (const land of NEAR) { F.set('beacon:' + land, 1); t.frames(1); const L = lights(t); t.ok(NEAR.every((k) => L[k] === (k === land ? 1 : 0)), land + '\'s beacon: its own windows only', L); F.set('beacon:' + land, null); }
        // a scene drives an isle's light over the save's rule
        D.sky.win('horizon_isle_d', 0.5); t.frames(1);
        t.near(lights(t).threemills, 0.5, 1e-3, 'a scene\'s half light');
        t.eq(lights(t).duskwick, 0, 'on that isle only');
        D.setTime(12); t.frames(1); t.eq(lights(t).threemills, 0, 'by day none, scene or not');
      } finally { F.set('wennaAwake', null); }
      D.setTime(23); t.frames(1);
      D.sky.win('horizon_isle_d', 0); t.frames(1); t.eq(lights(t).threemills, 0, 'put out by a scene');
      load(t, await fixture('act1-bloomed'));                       // the scene never got to its end: Save & Quit, Continue
      D.freezeTime(true); D.setTime(23); t.frames(1); all(1, 'a new session: the save\'s rule again');
      // another land's sky shows the isles, but home's lights are home's
      D.sky.win('horizon_isle_c', 0);
      if (await goRealm(t, 'sandbox')) { D.setTime(23); t.frames(1); t.ok(sky.night > 0.9, 'night there too', sky.night); all(0, 'in another realm: no lights'); }
      await goRealm(t, 'home');
      D.freezeTime(true); D.setTime(23); t.frames(1); all(1, 'home again: lit, and the scene\'s light is gone');
      D.freezeTime(false);
    }],
    ['the horizon\'s mist: Kettle Isle and Saltglass Flats until act2done, then each window with its stone (S-064)', async (t) => {
      const { D } = t, F = D.flags;
      load(t, await fixture('act1-bloomed'));
      if (!await painted(t)) return;
      const haze = () => Object.fromEntries(SKY_HOME.cards.map((c) => [c.land, horizon(t)[c.key].haze]));
      const is = (far, what) => { const h = haze(); t.ok(['pinewhistle', 'archwater', 'duskwick', 'threemills'].every((k) => h[k] === 0.5) && h.kettle === far && h.saltglass === far, what, h); };
      D.freezeTime(true); D.setTime(23); t.frames(1);
      is(0.95, 'the two far isles in the mist, the four near ones clear');
      try {
        F.set('wennaAwake', true); F.set('beacon:duskwick', 4); t.frames(1); is(0.95, 'still so after a beacon');
        F.set('act2done', true); t.frames(1); is(0.5, 'act2done: the mist is off both');
        t.ok(lights(t).kettle === 0 && lights(t).saltglass === 0, 'their windows dark', lights(t));
        F.set('stone:kettle', 1); t.frames(1); t.ok(lights(t).kettle === 1 && lights(t).saltglass === 0, 'Kettle\'s stone: its forge and spout glow', lights(t));
        F.set('stone:saltglass', 2); t.frames(1); t.ok(lights(t).kettle === 1 && lights(t).saltglass === 1, 'Saltglass\'s stone: the bell tower\'s window', lights(t));
        D.setTime(12); t.frames(1); t.ok(lights(t).kettle === 0 && lights(t).saltglass === 0, 'not by day', lights(t));
      } finally { for (const k of ['wennaAwake', 'beacon:duskwick', 'act2done', 'stone:kettle', 'stone:saltglass']) F.set(k, null); D.freezeTime(false); }
    }],
    ['the horizon costs no draw call: isles, windows, clouds, sun and moon are one (S-064)', async (t) => {
      const { game, D } = t, P = game.sky.sprites;
      load(t, await fixture('act1-fresh'));
      const full = await painted(t);
      D.freezeTime(true); D.setTime(23); t.frames(1);
      const on = mainCalls(game);
      for (const c of SKY_HOME.cards) D.sky.win(c.key, 0);
      t.frames(1); const off = mainCalls(game);
      P.mesh.visible = false; const none = mainCalls(game); P.mesh.visible = true;
      for (const c of SKY_HOME.cards) D.sky.win(c.key, null);
      t.note('calls', { on, off, none });
      t.ok(on === off && on - none === 1, 'the sky sprites are one draw, lights and all', { on, off, none });
      if (full) t.eq(P.count(SKY_KIND.window), SKY_HOME.cards.reduce((n, c) => n + c.windows.length, 0), 'a quad a window');
      t.ok(P.atlas.size[0] === 2048 && P.atlas.size[1] <= 1024, 'the atlas still packs into 2048 × 1024', P.atlas.size);
      // no two pictures of the atlas touch (mip levels would bleed)
      const C = Object.entries(P.atlas.cells).filter(([, c]) => c).map(([k, c]) => [k, c.u0 * 2048, c.u1 * 2048, c.v0 * P.atlas.size[1], c.v1 * P.atlas.size[1]]);
      const near = C.flatMap((a, i) => C.slice(i + 1).filter((b) => a[1] < b[2] + 7.5 && b[1] < a[2] + 7.5 && a[3] < b[4] + 7.5 && b[3] < a[4] + 7.5).map((b) => a[0] + ' / ' + b[0]));
      t.eq(near.length, 0, 'the atlas cells keep their 8 px apart: ' + near.join(', '));
      D.freezeTime(false);
    }],
    ['the pedestal: Look until Wenna wakes, then Talk · the Great Tree: her lines in order, in turn, on with the story, and kept in the save (S-065)', async (t) => {
      const { game, D } = t, F = D.flags;
      await bloomed(t, false);
      t.eq(atPedestal(t), 'Look · Starseed Pedestal', 'asleep');
      let b = talk(t);
      t.ok(b && b.name === 'Pedestal' && b.frame === '' && !b.leaf && /hum happily/.test(b.lines[0]), 'asleep: the shipped Look', b);
      t.ok(F.get('wennaLine') === undefined && track(t) === 'ending', 'and nothing of hers', [F.get('wennaLine'), track(t)]);
      F.set('wennaAwake', true);
      const say = (want, what) => {
        t.eq(atPedestal(t), 'Talk · the Great Tree', what + ': the prompt');
        b = talk(t);
        t.ok(b && JSON.stringify(b.lines) === JSON.stringify([text(wennaText(want))]), `${what}: ${want}`, b);
        t.ok(b && b.name === 'Wenna' && b.frame === 'frame-wenna' && b.leaf, what + ': her name, her frame, the leaf', b);
      };
      ['w1', 'w2', 'w3', 'w4', 'w1', 'w2'].forEach((l, i) => say(l, 'Talk ' + (i + 1)));
      const kept = store.get(SAVE_KEY);
      t.ok(kept.flags.wennaLine === 6 && WENNA_STAGES[0].lines.every((l) => kept.flags[wennaSeen(l)] === true), 'saved: the count and the four lines', kept.flags);
      // a box that never got to its end (a session that ends) counts for nothing
      atPedestal(t); t.press('interact'); t.frames(2); t.ok(!!box(t), 'open'); t.ui.closeDialogue(); t.frames(2);
      t.eq(F.get('wennaLine'), 6, 'cut short: not counted');
      F.set('lanternGot', true); say('w5', 'with the Lantern');
      F.set('ch8', true); say('w9', 'after chapter 8');
      t.ok(!F.get(wennaSeen('w6')), 'the lines passed over are not heard');
      // a Starseed in Pip's pocket is still for the socket
      game.S.seeds.woods = 1;
      t.eq(atPedestal(t), 'Place · Starseed Pedestal', 'carrying a Starseed');
      t.press('interact'); t.frames(2);
      t.ok(game.cutscene && game.cutscene.type === 'place' && !t.ui.dlg, 'Use places it', game.cutscene && game.cutscene.type);
      await bloomed(t, false);
      D.freezeTime(false);
    }],
    ['her night line: the first Talk of each game night, before the stage line (S-065)', async (t) => {
      const { D } = t, night = text('home.wenna.night'), at = (h) => { D.setTime(h); const b = talk(t); return b && b.lines; };
      await bloomed(t);
      D.day(4);
      const S1 = WENNA_STAGES[0].lines.map((l) => text(wennaText(l))), is = (got, want, what) => t.eq(JSON.stringify(got), JSON.stringify(want), what);
      is(at(20.9), [S1[0]], '20:54: the line alone');
      is(at(21.1), [night, S1[1]], '21:06: she wakes, then the line');
      is(at(23), [S1[2]], '23:00: awake already');
      is(at(3), [S1[3]], '03:00: the same night');
      D.day(5); is(at(5.5), [S1[0]], '05:30, past the day roll: still the same night');
      is(at(12), [S1[1]], 'noon');
      is(at(22), [night, S1[2]], 'the next night: again');
      const kept = store.get(SAVE_KEY);
      load(t, kept); D.freezeTime(true);
      is(at(22), [night, S1[3]], 'a new session does not remember the night');
      D.freezeTime(false);
    }],
    ['while she speaks: soft gold round the screen and her music at -6 dB; the region\'s back the moment the box closes, whatever closes it (S-065)', async (t) => {
      const { game, ui, D, G } = t, A = G.audio;
      await bloomed(t);
      t.eq(A.check('wenna').length, 0, 'the track is sound');
      atPedestal(t); t.frames(60);
      t.ok(track(t) === 'ending' && !lit(t), 'before: the bloomed village\'s own', track(t));
      t.press('interact'); t.frames(2);
      t.ok(track(t) === 'wenna' && lit(t), 'her box: her music and the glow', [track(t), lit(t)]);
      t.near(20 * Math.log10(A.info().duck), -6, 0.1, 'at -6 dB');
      game.updateMusic(true); t.frames(60);
      t.eq(track(t), 'wenna', 'a region check meanwhile does not take it');
      // the look: up to her face over the seeds, and down again; a player who looks elsewhere keeps his own
      const up = t.view.pitch; t.ok(up > 0.45, 'the look goes up to her face', up);
      t.dlgDone(); t.frames(2);
      t.ok(track(t) === 'ending' && !lit(t) && A.info().duck === 1, 'closed: the region\'s music at once (its crossfade is 1 s), no glow, no duck', [track(t), lit(t), A.info().duck]);
      t.frames(40); t.ok(Math.abs(t.view.pitch) < 0.2 && game.target && game.target.kind === 'pedestal', 'the look is back on the pedestal, ready for another Talk', [t.view.pitch, game.target && game.target.label]);
      t.press('interact'); t.frames(60); D.lookDelta(700, 0); t.frames(2); const own = t.view.yaw; t.dlgDone(); t.frames(60);
      t.near(t.view.yaw, own, 1e-3, 'looked away in the middle: the look stays his');
      ui.say(['A plain box.'], { name: 'Sign' }); t.frames(3);
      t.ok(track(t) === 'ending' && !lit(t) && Math.abs(A.info().duck - 0.45) < 1e-6, 'any other box: as it was', [track(t), A.info().duck]);
      t.dlgDone(); t.frames(2);
      // a scene she speaks in: her music from her first box to the end of the scene, the glow with her boxes only
      D.flags.set('wennaAwake', null);
      const her = (n) => ({ say: 'wenna', frame: 'wenna', t: 'home.wenna.w' + n }), gap = { wait: 0.5 };
      addScenes([{ id: 'test.wenna', realm: 'home', title: 'T', start: 'call', when: null, cast: {}, skippable: true, replay: true, steps: [gap, her(1), gap, { say: 'card', t: 'ui.test.dialogue' }, gap, her(2), gap], after: [] }]);
      const play = (stop) => {
        const seen = [];
        D.scene.play('test.wenna');
        for (let i = 0; i < 1200 && (i < 60 || game.cutscene); i++) {
          t.frames(1);
          const q = [track(t), lit(t) ? 'glow' : '', ui.dlg ? box(t).name : ''].join('/');
          if (game.cutscene && q !== seen.at(-1)) seen.push(q);
          if (stop && stop(seen)) break;
          if (ui.dlg && ui.dlg.t > 0.3) t.press('interact');
          if (seen.length > 2 && game.cutscene) game.cutscene.named = true;   // (S-066's `label` event)
        }
        return seen;
      };
      try {
        const seen = play();
        t.eq(JSON.stringify(seen), JSON.stringify(['ending//', 'wenna/glow/The Great Tree', 'wenna//', 'wenna/glow/Wenna', 'wenna//']), 'the scene: her track throughout, her name plate once named');
        t.frames(2); t.eq(track(t), 'ending', 'over: the region\'s');
        play((q) => q.length > 1); t.ok(lit(t) && D.scene.skip(), 'skipped with her box open');
        t.frames(3); t.ok(track(t) === 'ending' && !lit(t) && !game.cutscene, 'nothing of hers left', [track(t), lit(t)]);
      } finally { removeScenes('test.wenna'); }
      // a session that ends, or the title, with her box open
      D.flags.set('wennaAwake', true);
      atPedestal(t); t.press('interact'); t.frames(2); t.eq(track(t), 'wenna', 'speaking');
      ui.closeDialogue(); await bloomed(t); t.frames(2);
      t.ok(track(t) === 'ending' && !lit(t), 'a new session', [track(t), lit(t)]);
      atPedestal(t); t.press('interact'); t.frames(2);
      ui.closeDialogue(); game.saveAndQuit(); for (let i = 0; i < 200 && game.state === 'play'; i++) t.frames(1);
      t.ok(game.state === 'title' && track(t) === 'title' && !lit(t) && !game.wennaTalks, 'the title', [game.state, track(t), lit(t)]);
      await bloomed(t, false);
      D.freezeTime(false);
    }],
    ['her hum: two low notes every 9 s within 12 m, the pedestal\'s sockets lighting up with it; not asleep, far off, or in a talk (S-065)', async (t) => {
      const { game, D } = t, sock = game.modules.find((m) => m && m.name === 'wp9-world').sockets;
      await bloomed(t, false);
      await hearing(t, async (heard) => {
        const hums = () => heard.filter((n) => n === 'wennaHum').length, still = (f) => { for (let i = 0; i < f; i++) t.frames(1); };
        atPedestal(t); still(600); t.eq(hums(), 0, 'asleep: no hum');
        t.ok(sock.size.every((v) => v === 0) && game.humGlow === 0, 'three Starseeds in their sockets, no light behind them', sock.size);
        D.flags.set('wennaAwake', true);
        atPedestal(t, HUM.r + 1); still(600); t.eq(hums(), 0, '13 m away: none');
        atPedestal(t, HUM.r - 0.5); t.eq(hums(), 1, '11.5 m: at once');
        // its light: up and back within 0.6 s, seeds and sockets
        const k = [], size = [];
        for (let i = 0; i < 40; i++) { t.frames(1); k.push(game.seedMat.userData.glowK.value.x); size.push(sock.size[1]); }
        const top = k.indexOf(Math.max(...k));
        t.near(Math.max(...k), 1 + HUM.glow, 0.01, 'the seeds glow 0.3 brighter at its height');
        t.ok(Math.max(...size) > 1.2 && top > 8 && top < 22, 'the sockets light up to their rims', { top, size: Math.max(...size) });
        t.ok(k.at(-1) === 1 && size.at(-1) === 0, 'and are as before after 0.6 s', [k.at(-1), size.at(-1)]);
        still(HUM.every * 60 - 60); t.eq(hums(), 1, 'not again within 9 s'); still(40); t.eq(hums(), 2, 'then again');
        atPedestal(t, HUM.r + 3); atPedestal(t, 5); still(60); t.eq(hums(), 2, 'walking out and in does not bring it sooner');
        // an empty socket's own star glows brighter
        const S = game.S.seeds, was = S.woods; S.woods = 0; game.pedSeeds[0].visible = false;
        const g = sock.mat.userData.glowK.value, hi = [], m = hums();
        for (let i = 0; i < 700 && hums() === m; i++) t.frames(1);
        for (let i = 0; i < 40; i++) { t.frames(1); hi.push(g.x - (0.55 + 0.2 * Math.sin((game.time / 1.2) * Math.PI * 2))); }
        t.near(Math.max(...hi), HUM.glow, 0.03, 'an empty one 0.3 brighter');
        S.woods = was; game.pedSeeds[0].visible = true;
        // not while anyone speaks
        still(600); const n = hums();
        atPedestal(t); t.press('interact'); t.frames(2); t.ok(!!t.ui.dlg, 'talking'); still(700); t.eq(hums(), n, 'none in a talk');
        t.dlgDone(); t.frames(3); t.eq(hums(), n + 1, 'then she hums on');
      });
      D.freezeTime(false);
    }],
    ['Ask the Tree in her voice, and the Lore tab\'s "Wenna said" (S-065)', async (t) => {
      const { game, ui, D } = t, F = D.flags, card = () => ui.journalEl.querySelector('.jdbody .jask');
      const ask = () => {
        D.press('journal', 0); t.frames(2);
        ui.journal.select(ui.journal.rows.findIndex((r) => r.quest.id === 'errand-clover')); t.frames(1);
        ui.journalEl.querySelector('.jdbody [data-a="ask"]').click(); t.frames(2);
        const c = card();
        return c && { name: c.querySelector('.jasn').textContent, pre: c.querySelector('.jpre').textContent, hint: c.querySelector('.jnudge').textContent.trim(), hers: c.classList.contains('frame-wenna'), leaf: !!c.querySelector('.wleaf') };
      };
      forgetAsked();
      try {
        await bloomed(t, false);
        game.S.errands = { ...game.S.errands, clover: 1 }; game.syncErrands();
        let a = ask();
        t.ok(a && a.name === 'Elder Shellby' && a.pre === text('ui.ask.shellby.pre') && !a.hers && !a.leaf && track(t) === 'ending', 'asleep: Shellby, as before', [a, track(t)]);
        const hint = a && a.hint;
        ui.closeMenu(true); t.frames(1); forgetAsked();
        F.set('wennaAwake', true);
        a = ask();
        t.ok(a && a.name === 'Wenna' && a.pre === text('home.hint.wenna.open') && a.hers && a.leaf && a.hint === hint, 'awake: her words, her frame, her leaf, the same hint', a);
        t.ok(track(t) === 'wenna' && !lit(t) && Math.abs(t.G.audio.info().duck - 0.5) < 1e-6, 'and her music, soft', [track(t), lit(t), t.G.audio.info().duck]);
        ui.closeMenu(true); t.frames(2);
        t.ok(track(t) === 'ending' && t.G.audio.info().duck === 1, 'the journal closed: the region\'s', [track(t), t.G.audio.info().duck]);
        // Lore: nothing before a line is heard, then the list in number order
        const lore = () => { ui.openJournal('lore', 'play'); t.frames(2); const J = ui.journal, rows = J.rows.map((r, i) => ({ ...r, i })).filter((r) => r.sec === 'wenna'); return rows; };
        t.eq(lore().length, 0, 'no line heard: no list'); ui.closeMenu(true); t.frames(1);
        for (const l of ['w10', 'w2', 'w1']) F.set(wennaSeen(l), true);
        const rows = lore(), secs = [...ui.journalEl.querySelectorAll('.jlist .jsec')].map((e) => e.textContent);
        t.eq(JSON.stringify(rows.map((r) => r.title)), JSON.stringify(['w1', 'w2', 'w10'].map((l) => text(wennaText(l)))), 'each line heard, in number order');
        t.ok(secs.indexOf('Wenna said') >= 0 && secs.indexOf('Wenna said') === secs.indexOf('Keepsakes') - 1, 'under The Myth, over the keepsakes', secs);
        ui.journal.select(rows[2].i); t.frames(1);
        const d = ui.journalEl.querySelector('.jdbody .frame-wenna');
        t.ok(d && d.textContent === text(wennaText('w10')), 'the whole line in her frame', d && d.textContent);
      } finally { if (ui.menu) ui.closeMenu(true); forgetAsked(); D.freezeTime(false); t.frames(1); }
    }],
  ], { desc: 'M09, Wenna wakes: S-064 the isles on the horizon, their night windows and the mist; S-065 her voice at the pedestal, in Ask the Tree and the Lore tab', prepare: { view: 'fp', pose: 'spawn', god: true, freeze: true } });

  suite('wenna-layout', [
    ['Wenna\'s frame: the HUD audit is clean, her line and her name read at 4.5:1 or better, the ornament is on screen, motion comfort stops the glint (S-065)', async (t) => {
      const { ui, D } = t, rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number), shown = async () => { t.frames(3); await t.nextFrame(); t.settle(); };
      const longest = WENNA_STAGES.flatMap((s) => s.lines).sort((a, b) => text(wennaText(b)).length - text(wennaText(a)).length)[0];
      const check = (what) => {
        const a = audit(), e = ui.dlgEl, r = e.getBoundingClientRect(), n = getComputedStyle(e.querySelector('.name')), f = frameContrast().find(([q]) => q === 'dialogue.frame-wenna');
        t.eq(a.count, 0, what + ': hud.audit()'); if (a.count) t.note(what, a.list);
        t.ok(f && f[1] >= 4.5, what + ': her line reads', f);
        t.ok(contrast(rgb(n.color).slice(0, 3), rgb(n.backgroundColor).slice(0, 3)) >= 4.5, what + ': her name reads', [n.color, n.backgroundColor]);
        t.ok(r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, what + ': the box is on screen', r.toJSON());
        const x = ui.dlgText.getBoundingClientRect(); t.ok(x.bottom <= r.bottom + 1, what + ': the whole line fits', [x.bottom, r.bottom]);
        const o = getComputedStyle(e, '::after'); t.ok(r.right - parseFloat(o.right) - 3 <= innerWidth + 1, what + ': the ornament is on screen', [r.right, o.right, innerWidth]);
      };
      const calm = t.settings.get('reduceMotion');
      try {
        await bloomed(t);
        atPedestal(t); t.press('interact'); await shown(); check('at the pedestal'); t.dlgDone();
        ui.say([text(wennaText(longest))], { frame: 'wenna', name: text('home.wenna.tree') }); t.frames(400); await shown(); check('her longest line');
        t.settings.set('reduceMotion', false); await shown();
        t.eq(getComputedStyle(ui.dlgEl, '::before').animationName, 'wglint', 'a glint along the border');
        t.settings.set('reduceMotion', true); await shown();
        t.eq(getComputedStyle(ui.dlgEl, '::before').animationName, 'none', 'none with motion comfort');
        t.settings.set('reduceMotion', false); t.dlgDone(); await shown();
        t.eq(getComputedStyle(ui.dlgEl, '::before').animationName, 'none', 'nor while the box is closed');
        // her answer in the journal (motion comfort: the card does not flutter in), and her lines in the Lore tab
        t.settings.set('reduceMotion', true);
        t.game.S.errands = { ...t.game.S.errands, clover: 1 }; t.game.syncErrands(); forgetAsked();
        D.press('journal', 0); t.frames(2);
        ui.journal.select(ui.journal.rows.findIndex((r) => r.quest.id === 'errand-clover'));
        ui.journalEl.querySelector('.jdbody [data-a="ask"]').click(); await shown();
        let a = audit(), f = a.frames.find(([q]) => q.endsWith('.frame-wenna'));
        t.ok(a.count === 0 && f && f[1] >= 4.5, 'Ask the Tree: the audit is clean and her card reads', a.list.concat(a.frames));
        const B = ui.journalEl.querySelector('.jdbody'); t.ok(B.scrollWidth <= B.clientWidth, 'and the page does not scroll sideways', [B.scrollWidth, B.clientWidth]);
        ui.closeMenu(true); t.frames(1);
        D.flags.set(wennaSeen(longest), true); ui.openJournal('lore', 'play'); ui.journal.select(ui.journal.rows.findIndex((r) => r.sec === 'wenna')); await shown();
        a = audit(); f = a.frames.find(([q]) => q.endsWith('.frame-wenna'));
        t.ok(a.count === 0 && f && f[1] >= 4.5, 'Wenna said: the same', a.list.concat(a.frames));
      } finally { t.settings.set('reduceMotion', calm); if (ui.menu) ui.closeMenu(true); t.dlgDone(); forgetAsked(); D.freezeTime(false); t.frames(1); }
    }],
  ], { desc: 'Wenna\'s dialogue frame at this viewport (S-065; run on a phone and with ?noassets)', prepare: { view: 'fp', pose: 'spawn', god: true, freeze: true } });
}
