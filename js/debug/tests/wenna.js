// The `wenna` in-page suite: the Interlude's second half, from the horizon to Nell's Jetty (registered by js/debug/tests.js; only
// loaded with ?debug=1). Later steps of M09 add theirs.
//   S-064, the isles on the horizon (js/sky-home.js SKY_HOME, js/sky.js SkySprites):
//   at their bearings    six painted cards where the table says, every window's light on its painted spot (read back from the
//                     picture), a card without its painting is not drawn, nor are its windows
//   the lights           on from dusk to dawn, dark for good from wennaAwake, each back with its beacon; a scene's own light, which
//                     a new session and another realm end; nothing is written while nothing changes
//   the mist             Kettle Isle and Saltglass Flats until act2done, and their stones' windows
//   one draw             all of it in the sky-sprite call there was
import * as THREE from 'three';
import { Assets } from '../../assets.js';
import { KIND as SKY_KIND } from '../../sky.js';
import { SKY_HOME } from '../../sky-home.js';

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
  ], { desc: 'M09, Wenna wakes: S-064 the isles on the horizon, their night windows and the mist', prepare: { view: 'fp', pose: 'spawn', god: true, freeze: true } });
}
