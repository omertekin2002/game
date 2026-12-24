// The `wenna` in-page suite: the Interlude's second half, from the horizon to Nell's Jetty (registered by js/debug/tests.js; only
// loaded with ?debug=1). Later steps of M09 add theirs.
//   S-064, the isles on the horizon (js/sky-home.js SKY_HOME, js/sky.js SkySprites):
//   at their bearings    six painted cards where the table says, every window's light on its painted spot (read back from the
//                     picture), a card without its painting is not drawn, nor are its windows
//   the lights           on from dusk to dawn, dark from wennaAwake until each isle's beacon; a scene's own light, which
//                     a new session and another realm end; nothing is written while nothing changes
//   the mist             Kettle Isle and Saltglass Flats until act2done, and their stones' windows
//   one draw             all of it in the sky-sprite call there was
//   S-065, Wenna's voice (js/content/wenna.js, js/wenna-mod.js, js/interact.js talkWenna):
//   at the pedestal      the shipped Look until wennaAwake, then Talk: her lines in order and in turn, on with the story, saved; a
//                     carried Starseed is still placed; the night line once a night
//   her voice around it  the glow and her music at -6 dB while her box is open, the region's back at once; through a whole scene;
//                     nothing of it left by a skip, a new session or the title
//   the look             up to her face from the front of the pedestal in both cameras, and back; not from beside or behind, with motion comfort
//                     or its setting off; a twitch of the mouse goes with it, a real turn ends it
//   the hum              within 12 m, every 9 s, with the sockets lighting up; never asleep, far away or in a talk
//   Ask the Tree, Lore   her frame, leaf and opening line; her music until the journal closes; her corner's painting, also far from the pedestal;
//                     "Wenna said" in number order
//   S-066, I.6 "Wenna Wakes" (js/story-home.js, js/content/scenes/home.js, js/cutscenes.js, js/scene-fx.js):
//   when it starts       the first dusk after the bloom, in the village; at once on Continue at dusk or at night, on entering the village from
//                     elsewhere; not by day, not on the evening of the bloom itself, when the objective and the hint say tomorrow; an enemy kept
//                     out at the village's edge does not hold it up
//   watched              every beat: the lights out in order, each streak from its isle to the sky isle, seen, as the boat is; the name plate, the door in
//                     a hollow clear of the Tree's roots, the cut back to Pip, no shader compiled on the way; and the world after it
//   on a touch screen    a finger held anywhere skips it, on the box and off it, and the screen says so; a tap, a drag or a thumb already down does not
//   skipped, cut off     at any moment: the save of the watched scene; quitting (or the page closing) in the middle saves nothing of it, and it
//                     starts again; nothing of it is left in the picture, the root door shut
//   watched again        from the Lore tab, by day: at the same evening hour, changing nothing; only at home. Motion comfort: cuts, no turns
//   chapter 7            the compass to the root door, and its first step done in the Nook
//   S-068a, Nell Pelliwick (js/content/folk.js, js/models.js birdDef, js/content/dialogue/home.js):
//   at her door          from nellHome on, facing the plaza, walked up to, her bill clear of Pip's eye and hood; the reel's clicks and the tip of her rod; gone with an
//                     older session, the same after the Nook
//   Talk                 her lines by the Lantern and the chapter's step, her portrait, the compass to her; a save that had finished chapter 7
//   the village          the six on the Lantern, then what they still point at (rematches, plushies, thornvine, hearts, keepsakes), and the parade's own words after it
//   S-067, chapter 7 beneath the Tree, from its banner to the lift: js/debug/tests/wenna-roots.js
//   S-068b, Nell's Jetty, Mayor Ribbit's speech and the sea chart: js/debug/tests/wenna-jetty.js
// `wenna-layout`: her frame at this viewport (CI runs it on a portrait phone with no art too): the HUD audit, 4.5:1 for the line and
// the name, the ornament on screen, her two paintings in their places (with no art: the gradient, no corner), no glint with motion comfort. I.6's wide shot
// keeps Pip and Shellby above the box whatever the screen (CI runs it on a phone held sideways too). A scene's "Hold to skip" and its ring lie clear of the tool slot
import * as THREE from 'three';
import { Assets } from '../../assets.js';
import { KIND as SKY_KIND } from '../../sky.js';
import { SKY_HOME } from '../../sky-home.js';
import { ROOT_DOOR_SIZE } from '../../props.js';
import { store } from '../../core.js';
import { MOUSE_K } from '../../view/view.js';
import { TUNE } from '../../tune.js';
import { DOOR_LINES, SAVE_KEY, SECRETS } from '../../data.js';
import { WENNA_STAGES, wennaSeen, wennaText } from '../../content/wenna.js';
import { HUM } from '../../wenna-mod.js';
import { addScenes, getScene, removeScenes } from '../../scenes.js';
import { quest as getQuest } from '../../quests.js';
import { audit, contrast, frameContrast } from '../../hud/hud.js';
import { forgetAsked } from '../../hud/journal.js';
import { t as text } from '../../text/index.js';
import { spawnAt } from '../debug.js';
import { jettyLayout, jettyTests } from './wenna-jetty.js';
import { rootsTests } from './wenna-roots.js';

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
  const { game, D } = t;
  if (id === 'nook') D.flags.set('scene:ch7-nook', true);   // (Wenna's word on his first visit is js/debug/tests/wenna-roots.js's)
  const r = await D.realm(id);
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
const len2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** fn(v) for every vertex of what is drawn under `root`, in the world (v is reused) */
function eachVertex(root, fn) {
  const v = new THREE.Vector3();
  root.updateWorldMatrix(true, true);
  root.traverseVisible((o) => { const p = o.isMesh && o.geometry.attributes.position; if (p) for (let i = 0; i < p.count; i++) fn(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); });
}
/** the view depth of the nearest vertex of `root` in the drawn picture (m) */
function nearest(t, root) {
  const c = t.game.camera, q = new THREE.Vector3(); let d = 9;
  c.updateMatrixWorld();
  eachVertex(root, (v) => { const z = -q.copy(v).applyMatrix4(c.matrixWorldInverse).z; if (z > 0 && z < d && Math.abs(q.applyMatrix4(c.projectionMatrix).x) < 1 && Math.abs(q.y) < 1) d = z; });
  return d;
}
/** the room (m) between the end of Nell's bill and Pip's hood in front of it, both as drawn; under 0 it is in his face */
function billGap(pl, n) {
  const a = Math.atan2(pl.root.position.x - n.root.position.x, pl.root.position.z - n.root.position.z), s = Math.sin(a), c = Math.cos(a), P = n.root.position;
  const on = (v) => [(v.x - P.x) * s + (v.z - P.z) * c, (v.x - P.x) * c - (v.z - P.z) * s, v.y];   // [toward Pip, across, up]
  let tip = [0], hood = 9;
  eachVertex(n.nodes.head || n.root, (v) => { const q = on(v); if (q[0] > tip[0]) tip = q; });
  eachVertex(pl.root, (v) => { const q = on(v); if (Math.hypot(q[1] - tip[1], q[2] - tip[2]) < 0.08) hood = Math.min(hood, q[0]); });
  return hood - tip[0];
}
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
/** the horizon's quads alone (no cloud) drawn by a narrow camera at the eye, or at `high` m, that looks at (az, y) of a card R m out → the
 *  mean colour [r, g, b] of the middle of the picture, 0..255 */
function look(t, az, y, R, high = null) {
  const { game } = t, P = game.sky.sprites, r = game.renderer, g = P.mesh.geometry, rt = new THREE.WebGLRenderTarget(32, 32), px = new Uint8Array(4 * 4 * 4);
  const cam = new THREE.PerspectiveCamera(1, 1, 0.1, 1000), e = game.camera.position, sc = new THREE.Scene(), home = P.mesh.parent, at = P.cards[0].i, end = P.cards[P.cards.length - 1].win.at(-1);
  const camY = P.u.uCamY, y0 = camY.value;   // (the shader places every quad by the drawn camera's height)
  cam.position.copy(e); if (high !== null) cam.position.y = camY.value = high;
  cam.lookAt(e.x + Math.sin(az) * R, y, e.z + Math.cos(az) * R); cam.updateMatrixWorld();
  sc.add(P.mesh); g.setDrawRange(at * 6, (end - at + 1) * 6);
  const was = r.getRenderTarget();
  try { r.setRenderTarget(rt); r.clear(); r.render(sc, cam); r.readRenderTargetPixels(rt, 14, 14, 4, 4, px); } finally { camY.value = y0; r.setRenderTarget(was); g.setDrawRange(0, Infinity); home.add(P.mesh); rt.dispose(); }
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
/** as in a session that has not met Wenna yet: neither of her paintings fetched (one still on its way lands first, or it would pass for a new one) */
async function forgetArt(t) {
  const { ui } = t, V = [['ui_wenna_glow', '--wglow'], ['ui_frame_wenna_corner', '--wcorner']];
  for (let i = 0; ui.wennaArtOn && i < 400 && V.some(([k, v]) => Assets.url('ui', k) && !ui.root.style.getPropertyValue(v)); i++) await t.wait(25);
  ui.wennaArtOn = false; for (const [, v] of V) ui.root.style.removeProperty(v);
}
/** element e (its `pseudo`) shows painting `key` once it has landed; with no art, what stands in for it: a gradient, or nothing */
async function painting(t, e, pseudo, key, what) {
  const url = Assets.url('ui', key), bg = () => getComputedStyle(e, pseudo).backgroundImage;
  for (let i = 0; url && i < 400 && !bg().includes(key); i++) await t.wait(25);
  return t.ok(url ? bg().includes(key + '.webp') : key === 'ui_wenna_glow' ? bg().startsWith('radial-gradient') : bg() === 'none', what + (url ? ': its painting' : ': no art'), bg());
}
const track = (t) => t.G.audio.track();
const lit = (t) => t.ui.wennaGlow.classList.contains('lit');


// ---- S-066
const I6 = 'i6-wenna-wakes', I6_SEEN = 'scene:' + I6, NEAR = ['threemills', 'pinewhistle', 'archwater', 'duskwick'];
const playing = (t) => !!t.game.cutscene && t.game.cutscene.id === I6;
/** a bloomed save at `hour`, Pip at (x, z), Continued: its fade run out, nothing else touched → the frames until I.6 started, or -1 within `max` */
async function evening(t, hour, { x = 0, z = 13, flags = {}, max = 60, patch = {} } = {}) {
  const S = await fixture('act1-bloomed');
  t.D.freezeTime(false); t.D.freezeAI(false);
  t.D.loadSave({ ...S, tod: hour / 24, px: x, pz: z, facing: Math.PI, flags: { ...S.flags, ...flags }, ...patch });
  t.game.spawnT = 1e9;   // (nobody wanders by; the enemy test brings its own)
  for (let i = 0; i < 400 && t.game.trans; i++) t.frames(1);
  return started(t, max);
}
function started(t, max = 60) { for (let i = 0; i <= max; i++) { if (playing(t)) return i; t.frames(1); } return -1; }
/** run the scene on, reading its lines (the last one for 1.2 s: the door opens under it), until stop() (or its end): each frame seen(c) → was it stopped there? */
function run(t, stop = () => false, seen = null) {
  for (let i = 0; i < 9000 && playing(t); i++) {
    if (seen) seen(t.game.cutscene);
    if (stop(t.game.cutscene)) return true;
    if (t.ui.dlg && t.ui.dlg.t > (t.game.cutscene.run.peek() ? 0.2 : 1.2)) t.press('interact');
    t.frames(1);
  }
  return false;
}
/** what a scene decides of a save: not the clocks that run on after it */
const kept = (S) => { const { playTime, tod, ...o } = structuredClone(S), F = { ...o.flags }; return JSON.stringify({ ...o, flags: Object.fromEntries(Object.entries(F).sort()), px: +o.px.toFixed(2), pz: +o.pz.toFixed(2), facing: +o.facing.toFixed(2), pitch: 0 }); };
/** nothing of the scene is left in the picture → what is */
function leftovers(t) {
  const { game } = t, d = t.D.wp9.objects().rootDoor, out = [];
  const say = (bad, what) => { if (bad) out.push(what); };
  say(game.sceneTod !== null, 'its hour'); say(game.sceneFx.lights.length || game.sceneFx.cards.length, 'its lights'); say(Object.keys(game.sky.winT).length, 'its windows');
  game.scene.traverse((o) => say(o.visible && (o.name === 'scene light' || o.name === 'boat_far') , o.name)); say(d.show !== null || d.open !== 0 || d.light !== 0, 'its hands on the door');
  say(d.k !== 0, 'the door ajar'); say(d.carved !== null, 'the Tree\'s roots cut'); say(document.querySelector('#skip-ring.show'), 'the skip ring');
  say(t.ui.root.classList.contains('in-scene'), 'the hidden HUD'); say(t.ui.fadeEl.classList.contains('lit') && !game.trans, 'a fade');
  return out;
}
/** what of the Great Tree 13 looks into the root door's arched opening meet, from 0.7 m before it to the back of its hollow → [[mesh, x, y, z in the door's space]] */
function rootsInHollow(t) {
  const { w, h, sill, deep } = ROOT_DOOR_SIZE, g = t.D.wp9.objects().rootDoor.g, tree = [], ray = new THREE.Raycaster(), a = new THREE.Vector3(), b = new THREE.Vector3();
  t.game.scenery.greatTree.group.traverseVisible((m) => { if (m.isMesh && !m.isInstancedMesh) tree.push(m); });
  const out = [];
  for (const x of [-0.46, -0.23, 0, 0.23, 0.46]) for (const y of [0.12, 0.5, 0.92]) {
    if (Math.hypot(x * w, Math.max(0, y * h - (h - w / 2))) > w / 2 - 0.04) continue;   // (over the arch: the frame)
    g.localToWorld(a.set(x * w, sill + y * h, 0.7)); g.localToWorld(b.set(x * w, sill + y * h, -deep + 0.1));
    ray.set(a, b.clone().sub(a).normalize()); ray.far = a.distanceTo(b);
    const hit = ray.intersectObjects(tree, false)[0];
    if (hit) out.push([hit.object.name || hit.object.parent.name || hit.object.type, ...g.worldToLocal(hit.point.clone()).toArray().map((v) => +v.toFixed(2))]);
  }
  return out;
}
/** a finger on the screen: `type` ('down', 'move', 'up') at (x, y), on whatever is there */
const finger = (t, type, x, y, id = 71) => (document.elementFromPoint(x, y) || t.input.canvas).dispatchEvent(new PointerEvent('pointer' + type, { pointerType: 'touch', pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true }));
/** run fn as on a touch screen, and leave the page as it was */
async function onTouch(t, fn) {
  const { input } = t, was = input.touchVisible, dev = input.lastDevice;
  input.showTouch(); input.setDevice('touch'); t.frames(1);
  try { await fn(); } finally {
    input.dropFingers();
    if (!was) { input.touchVisible = false; input.touchRoot.classList.add('hidden'); }
    input.setDevice(dev); t.frames(1);
  }
}
/** where a point of the world is in the picture → [x, y] in px from its top left, or null behind the camera */
function onScreen(t, x, y, z) {
  const cam = t.game.camera, v = new THREE.Vector3(x, y, z);
  cam.updateMatrixWorld();
  if (v.clone().applyMatrix4(cam.matrixWorldInverse).z > 0) return null;
  v.project(cam);
  return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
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
      // mist off the two far isles, so each is dark against the sky). And from 32 m up, where I.6 films them: most hang below the horizon there
      D.freezeTime(true); D.setTime(23); D.flags.set('act2done', true); t.frames(1);
      const rows = [];
      for (const c of SKY_HOME.cards) for (const [u, v, size] of c.windows) {
        const y = (1 - v) * c.w * P.atlas.cells[c.key].aspect, at = (o) => c.az - ((u + o - 0.5) * c.w) / SKY_HOME.R, see = (o, high) => look(t, at(o), y, SKY_HOME.R, high);
        D.sky.win(c.key, 1); t.frames(1); const on = see(0), by = see(size), onUp = see(0, 32);
        D.sky.win(c.key, 0); t.frames(1); const off = see(0), byOff = see(size), offUp = see(0, 32);
        D.sky.win(c.key, null);
        rows.push([c.land, u, v, on.map(Math.round), off.map(Math.round), onUp.map(Math.round), offUp.map(Math.round)]);
        const warm = (a, b) => a[0] > b[0] + 90 && a[1] > b[1] + 60 && a[0] >= a[2];
        t.ok(warm(on, off), `${c.land} (${u}, ${v}): a warm light there`, { on, off });
        t.ok(warm(onUp, offUp), `${c.land} (${u}, ${v}): and as warm from 32 m up`, { y, onUp, offUp });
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
    ['the look goes up to her face where she can be seen, in both cameras, and always comes back: not from behind the pedestal, not with motion comfort or the setting off; a twitch of the mouse does not hold it up there (S-065)', async (t) => {
      const { game, D, view, settings } = t, P = game.world.pedestal, D2R = Math.PI / 180, face = game.sceneAnchor(null, 'w:greatTree.face', new THREE.Vector3());
      const PROMPT = 'Talk · the Great Tree', label = () => (game.target ? game.target.label : null), turnOf = (a, b) => Math.hypot(wrap(a[0] - b[0]), a[1] - b[1]) / D2R, now = () => [view.yaw, view.pitch];
      const keep = { mode: view.mode, reduceMotion: settings.get('reduceMotion'), dialogueLookAt: settings.get('dialogueLookAt') };
      /** Pip 2.1 m from the pedestal, deg round it from her front, looking at it (the camera turned `by` further) → the prompt is there */
      const stand = (deg, by = 0) => { const a = deg * D2R, x = Math.sin(a) * 2.1, z = Math.cos(a) * 2.1; D.teleport(P.x + x, P.z + z, Math.atan2(-x, -z) + by * D2R, -0.05); if (by) t.pl.turnTo(Math.atan2(-x, -z)); t.frames(3); return label() === PROMPT; };
      /** the box opened and n frames of it → degrees the look went in all, and how far it is from where it was */
      const open = (n = 42) => { const from = now(); let went = 0, was = from; t.press('interact'); for (let i = 0; i < n; i++) { t.frames(1); went += turnOf(now(), was); was = now(); } return { went: Math.round(went), up: view.pitch }; };
      const close = (n = 30) => { t.dlgDone(); t.frames(n); return label() === PROMPT; };
      const seen = () => { const q = view.worldToScreen(face, {}); return q.onScreen && Math.abs(q.ndcX) < 0.6 && q.ndcY > -0.3 && q.ndcY < 0.8 ? true : [q.ndcX, q.ndcY, q.behind]; };
      try {
        await bloomed(t);
        settings.set('reduceMotion', false); settings.set('dialogueLookAt', true);
        const rows = [];
        for (const mode of ['fp', 'tp']) {
          D.setView(mode, { instant: true });
          for (const deg of [0, 55, -55, 75, -90, 135, 180]) {
            const front = Math.abs(deg) < 60, what = `${mode}, ${deg}° round from her front`;
            if (!t.ok(stand(deg), what + ': the prompt', label())) continue;
            const r = open(); rows.push([mode, deg, r.went, +r.up.toFixed(2)]);
            if (front) { t.ok(r.up > 0.45, what + ': up to her face', r); t.eq(JSON.stringify(seen()), 'true', what + ': which is in the picture'); t.ok(r.went < 75, what + ': no long turn', r); }
            else t.ok(r.up < 0.2 && r.went < 15, what + ': the look stays on the pedestal', r);
            t.ok(close(), what + ': ready for another Talk', [label(), now()]);
          }
        }
        t.note('sides', rows);
        // third person takes a thing before Pip's nose, wherever the camera looks: no half turn for that either, nor, with Pip behind
        // the pedestal and the camera on the tree already, a look up at her bark
        for (const [deg, by] of [[0, 150], [180, 180]]) {
          const what = `tp, ${deg}° round, the camera ${by}° off Pip's own look`;
          if (t.ok(stand(deg, by), what + ': the prompt', label())) { const r = open(); t.ok(r.went < 15, what + ': it stays', r); close(); }
        }
        D.setView('fp', { instant: true });
        for (const [key, v] of [['reduceMotion', true], ['dialogueLookAt', false]]) {
          settings.set(key, v);
          stand(0); const r = open(); t.ok(r.up < 0.2 && r.went < 15, `${key} ${v}: the look stays down`, r); t.ok(close(), 'and she can be asked again');
          settings.set(key, !v);
        }
        // a hand on the mouse: at any moment of the Talk, a few counts or a lazy 12°, and the look still comes back
        for (const n of [3, 95]) for (const at of ['going up', 'as she speaks', 'coming down']) {
          stand(0); open(at === 'going up' ? 12 : 42);
          if (at === 'coming down') { t.dlgDone(); t.frames(6); }
          const y = view.yaw; D.lookDelta(n, 0); t.frames(1);
          if (at !== 'coming down') { t.near(wrap(y - view.yaw), n * MOUSE_K * settings.get('sens'), 0.003, `${n} counts ${at}: the look goes with the hand`); t.frames(42); t.ok(view.pitch > 0.45, `${n} counts ${at}: still up at her`, view.pitch); }
          t.ok(close(), `${n} counts ${at}: back on the pedestal`, [label(), now()]);
        }
        // one that has really turned away keeps his look, at any moment too; and a flick to walk off as it comes down does not leave him staring up
        stand(0); open(12); D.lookDelta(-700, 0); t.frames(2); let own = now(); t.frames(30); t.dlgDone(); t.frames(30);
        t.ok(turnOf(now(), own) < 0.1, 'turned away on the way up: the look stays his', [own, now()]);
        stand(0); open(); t.dlgDone(); t.frames(6); own = view.yaw; D.lookDelta(700, 0); t.frames(30);
        t.ok(Math.abs(wrap(view.yaw - own)) > 1 && Math.abs(view.pitch) < 0.2, 'turned away as it comes down: his turn, and the look level', [own, now()]);
      } finally { t.dlgDone(); for (const k of ['reduceMotion', 'dialogueLookAt']) settings.set(k, keep[k]); D.setView(keep.mode, { instant: true }); D.freezeTime(false); t.frames(1); }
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
        // her chapter's row wears her leaf, as her card does (S-066)
        D.quest.set('mq-ch7', 0); ui.openJournal('quests', 'play'); t.frames(1);
        const row = ui.journalEl.querySelectorAll('.jlist .jrow')[ui.journal.rows.findIndex((r) => r.quest.id === 'mq-ch7')]; t.ok(row && row.querySelector('.jpor .wleaf') && !row.querySelector('.jpor.nop'), 'Under the Roots: her gold leaf', row && row.innerHTML);
        ui.closeMenu(true); t.frames(1);
        // asked far from the pedestal, where nothing has fetched her paintings yet: her card has its golden leaves all the same
        forgetAsked(); D.teleport(0, 30, 0, 0); t.frames(3); await forgetArt(t);
        t.ok(ask() && !D.wenna().box, 'asked from the meadow'); await painting(t, card(), '::after', 'ui_frame_wenna_corner', 'the card\'s corner');
        ui.closeMenu(true); t.frames(2);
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
    ['I.6 starts at the first dusk after the bloom: on Continue at 18:30 in the village, not by day, on entering it at night, not on the evening of the bloom (S-066)', async (t) => {
      const { game, D } = t, F = D.flags;
      let n = await evening(t, 18.5);
      t.ok(n >= 0 && n <= 60 && F.get('bloomDusk') === true, 'Continued at 18:30 in the village: within a second', n);
      n = await evening(t, 12, { max: 240 });
      t.ok(n < 0 && F.get('bloomDusk') === undefined, 'at noon: not', [n, F.get('bloomDusk')]);
      t.eq(t.ui.objText.textContent.split('\u00a0')[0], text('qt.mq-act1.dusk.obj'), 'the objective line says when');
      t.ok(t.ui.obj && t.ui.obj.short === 'Great Tree' && Math.hypot(t.ui.obj.x - game.world.pedestal.x, t.ui.obj.z - game.world.pedestal.z) < 0.01, 'the compass, to the pedestal', t.ui.obj);
      D.setTime(17.38); n = started(t, 120);
      t.ok(n > 5 && F.get('bloomDusk') === true, 'the running clock comes to 17:24: it starts', n);
      // out on the Shores at 22:00
      n = await evening(t, 22, { x: 0, z: 100, max: 150 });
      t.ok(n < 0 && F.get('bloomDusk') === true, 'Continued at 22:00 on the Shores: the dusk has come, the scene waits', [n, F.get('bloomDusk'), D.info().region]);
      D.teleport(0, 34, Math.PI, 0); t.ok(started(t, 90) < 0, 'outside the village: still');
      D.teleport(0, 28.5, Math.PI, 0); n = started(t, 60);
      t.ok(n >= 0, 'the moment he enters the village', n);
      // the bloom itself at dusk: that evening is its own
      n = await evening(t, 18.5, { patch: { ending: false } });
      game.S.ending = true; t.ok(started(t, 200) < 0 && F.get('bloomDusk') === undefined, 'a bloom at 18:30: not the same evening', F.get('bloomDusk'));
      const goal = () => { t.frames(40); return t.ui.objText.textContent.split('\u00a0')[0]; };
      const notes = () => { t.ui.openJournal('quests', 'play'); t.frames(1); t.ui.journal.select(t.ui.journal.rows.findIndex((r) => r.quest.id === 'mq-act1')); const B = t.ui.journalEl.querySelector('.jdbody'); B.querySelector('[data-a="ask"]').click(); B.querySelector('[data-a="ask"]').click(); const l = [...B.querySelectorAll('.jstep, .jat')].map((e) => e.textContent); t.ui.closeMenu(true); t.frames(1); forgetAsked(); return l.join(' | '); };
      forgetAsked();
      t.eq(goal(), text('qt.mq-act1.dusk.wait.obj'), 'beside the Tree that evening: the goal is tomorrow\'s'); t.eq(notes(), ['qt.mq-act1.dusk.wait', 'ht.mq-act1.dusk.wait.n', 'ht.mq-act1.dusk.wait.a'].map((k) => text(k)).join(' | '), 'and the journal and Ask the Tree say so');
      D.setTime(23); t.ok(started(t, 60) < 0, 'nor that night'); t.eq(goal(), text('qt.mq-act1.dusk.wait.obj'), 'still tomorrow'); D.setTime(12); t.eq(goal(), text('qt.mq-act1.dusk.obj'), 'the next day: at dusk'); D.setTime(17.39);
      t.ok(started(t, 120) >= 0, 'the next dusk', F.get('bloomDusk'));
      game.dropScenes(); game.cutscene = null;
    }],
    ['I.6 and an enemy at the village\'s edge: one that chased Pip in and gives up there does not hold it up; one beside him in the open does (S-066)', async (t) => {
      const { game, D } = t;
      await evening(t, 12, { max: 5 });
      D.god(true); D.teleport(0, 29, 0, 0); game.spawnT = 1e9;
      const e = spawnAt(game, 'slime', 0, 39, { face: true });
      let near = 1e9;
      for (let i = 0; i < 240; i++) { t.frames(1); near = Math.min(near, e.dist()); }
      t.ok(e.alive && e.noticed && e.dist() < 24, 'a slime after him, kept out', [e.dist(), e.pos.toArray()]);
      t.ok(Math.hypot(e.pos.x, e.pos.z) >= 35.9, 'at the edge of the village');
      D.setTime(18.5);
      const n = started(t, 180);
      t.ok(n >= 0 && e.alive && e.dist() < 40, 'it starts within 3 s with the slime still there', n);
      // the rule is the town's: out in the open the same slime keeps every scene waiting
      game.dropScenes(); game.cutscene = null; t.resetPlayer(); D.setTime(12); D.teleport(0, 44, 0, 0); t.clearEnemies(); D.freezeAI(true);
      spawnAt(game, 'slime', 0, 54); t.frames(2); t.eq(game.sceneCtx().calm, false, 'outside: not calm');
      D.teleport(0, 28, 0, 0); spawnAt(game, 'slime', 0, 20); t.frames(2); t.eq(game.sceneCtx().calm, false, 'nor with one inside the village');
      t.clearEnemies(); D.freezeAI(false);
    }],
    ['I.6 watched: the windows go out one isle after the other, each light to the sky isle, Nell\'s boat, the names, the door; and the world it leaves (S-066)', async (t) => {
      const { game, ui, D, G } = t, F = D.flags, sky = game.sky, ped = game.world.rootDoor, door = () => D.wp9.objects().rootDoor;
      await Assets.loadDeferred();
      const log = [], names = [], boat = [], outs = {}, onAt = {}, lands = Object.fromEntries(SKY_HOME.cards.map((c) => [c.key, c.land]));
      const card = (land) => SKY_HOME.cards.find((q) => q.land === land).key.slice(8), same = (p, q) => !!p && !!q && Math.abs(wrap(p.az - q.az)) < 1e-6 && Math.abs(p.y - q.y) < 1e-6 && p.R === q.R;
      const inside = (p) => !!p && p[0] >= 0 && p[0] <= innerWidth && p[1] >= 0 && p[1] <= innerHeight, drawn = new Map(), hollow = [], programs = [], steps = getScene(I6).steps, boatAt = steps.findIndex((s) => s.model === 'boat_far');
      let streaks = 0, bright = null, landed = null, glint = null, opened = 0, lamp = 0, frame = 0, hours = new Set(), saved = null, hud = 1, sails = 0, end = null, roots = null;
      await hearing(t, async (heard) => {
        t.ok(await evening(t, 18.5) >= 0, 'it starts');
        roots = JSON.stringify(rootsInHollow(t)); if (sky.sprites.cards.length === 6) t.ok(roots !== '[]', 'the Tree\'s roots reach into the hollow of its door');   // (the painted one's do)
        const before = JSON.stringify(store.get(SAVE_KEY));
        run(t, () => false, (c) => {
          frame++;
          const W = horizon(t), L = game.sceneFx.lights;
          for (const [k, land] of Object.entries(lands)) if (W[k] && NEAR.includes(land)) {
            const w = W[k].windows[0];
            if (w > 0.99 && c.sky) onAt[land] = frame;
            if (w < 0.01 && onAt[land] && !outs[land]) outs[land] = [onAt[land], frame];
          }
          if (L.filter((o) => o.kind === 'streak').length && L.at(-1) !== log.at(-1) && L.at(-1).kind === 'streak') { log.push(L.at(-1)); streaks++; }
          if (L.at(-1) && L.at(-1).bright) bright = L.at(-1);
          if (bright && !landed && bright.t > 1.65) {
            game.sceneFx.pose(game.camera, 0);
            const p = bright.quads[0].geometry.attributes.position, at = [0, 1, 2].map((k) => (p.array[6 + k] + p.array[9 + k]) / 2), q = sky.cardAt('skyIsle'), C = game.camera.position;
            const h = Math.atan2(at[0] - C.x, at[2] - C.z), v = Math.atan2(at[1] - C.y, Math.hypot(at[0] - C.x, at[2] - C.z));
            landed = [wrap(h - q.az), v - Math.atan2(q.y - C.y, q.R)];
          }
          // each light as it is drawn: how bright it gets, and where in the picture it sets out
          for (const o of L) {
            const m = o.quads[0], p = m.geometry.attributes.position, d = drawn.get(o) || drawn.set(o, { alpha: 0, from: null }).get(o), mid = (k) => (p.array[6 + k] + p.array[9 + k]) / 2;
            if (m.visible && m.parent === game.scene && m.material.map) d.alpha = Math.max(d.alpha, m.material.opacity);
            if (!d.from && m.material.opacity > 0) d.from = onScreen(t, mid(0), mid(1), mid(2));
            if (o.kind === 'glint') glint = o;
          }
          const B = c.actors.dandelionFar && c.actors.dandelionFar.root;
          if (B) {
            const m = B.children[0];
            boat.push(B.position.toArray());
            if (B.visible && B.parent === game.scene && m.visible && m.material.opacity === 1 && m.material.map && inside(onScreen(t, B.position.x, B.position.y + 1, B.position.z))) sails++;
          }
          if (c.run.i === boatAt && !programs.length || B && programs.length < 3) { mainCalls(game); programs.push(game.renderer.info.programs.length); }   // (drawn: before she appears, and her first two frames)
          if (!hollow.length && door().k > 0.9) hollow.push(!!door().carved, rootsInHollow(t));
          end = game.camera.position.clone();
          if (ui.dlg) { const b = box(t), l = ui.dlg.lines[ui.dlg.i]; if (names.at(-1)?.[1] !== l) names.push([b.name, l, b.frame]); }
          opened = Math.max(opened, door().g.visible ? door().k : 0); lamp = Math.max(lamp, door().lit);
          if (c.run.i >= 6) hours.add(+game.shownHour.toFixed(2));
          if (c.run.i === 41 && !saved) { t.settle(); hud = +getComputedStyle(ui.compassEl.parentNode).opacity; game.save(true); window.dispatchEvent(new Event('beforeunload')); saved = JSON.stringify(store.get(SAVE_KEY)); }
        });
        t.eq(saved, before, 'nothing is saved in the middle of it, not even as the page closes');
        const n = (k) => heard.filter((q) => q === k).length;
        t.eq(JSON.stringify(['leafRustle', 'lightOut', 'mote', 'boatBell', 'rootCreak'].map(n)), JSON.stringify([1, 4, 1, 1, 1]), 'its sounds');
      });
      // the lights: Threemills, Pinewhistle, Archwater, Duskwick, each dark before the next one fades
      t.note('outs', outs);
      if (sky.sprites.cards.length === 6) for (let i = 0; i < 4; i++) t.ok(outs[NEAR[i]] && (!i || outs[NEAR[i]][0] > outs[NEAR[i - 1]][1]), NEAR[i] + ' goes out after ' + (i ? NEAR[i - 1] : 'nothing'), outs);
      t.eq(streaks, 4, 'a light flies from each'); log.forEach((o, i) => t.ok(same(o.from, sky.cardAt(card(NEAR[i]), true)) && same(o.to, sky.cardAt('skyIsle')), `light ${i + 1}: from ${NEAR[i]} to the sky isle`, [o.from, o.to]));
      t.ok(log.every((o) => drawn.get(o).alpha > 0.9 && inside(drawn.get(o).from)), 'each is seen, and sets out in the picture', log.map((o) => drawn.get(o))); t.eq(JSON.stringify(log.map((o) => o.bright)), '[false,false,false,true]', 'the last one bright');
      t.ok(landed && Math.abs(landed[0]) < 0.01 && Math.abs(landed[1]) < 0.01, 'and ends on the sky isle', landed); t.ok(glint && same(glint.from, sky.cardAt('skyIsle')) && drawn.get(glint).alpha > 0.9, 'with a glint there', glint && [glint.from, drawn.get(glint)]);
      t.note('boat', { sails, frames: boat.length, programs });
      t.ok(sails > boat.length * 0.8, 'the Dandelion is in the picture', [sails, boat.length]); t.ok(programs.length === 3 && programs[1] === programs[0] && programs[2] === programs[0], 'and nothing is compiled for her', programs);
      t.near(Math.hypot(boat.at(-1)[0] - 60, boat.at(-1)[2] - 200), (7 * boat.length) / 60, 0.5, 'the Dandelion sails in at 7 m/s'); t.ok(boat.length > 300 && boat.at(-1)[0] < 40 && boat.at(-1)[2] < 180 && Math.max(...boat.map((p) => Math.abs(p[1]))) <= 0.301, 'toward the lighthouse for 5 s, bobbing', [boat.length, boat.at(-1)]);
      t.eq(JSON.stringify(names.map((q) => q[0])), JSON.stringify(['The Great Tree', 'The Great Tree', 'The Great Tree', 'Elder Shellby', 'Wenna', 'Elder Shellby', 'Wenna', 'Wenna']), 'the name plates: hers once Shellby has said it');
      t.eq(JSON.stringify(names.map((q) => q[1])), JSON.stringify(getScene(I6).steps.filter((s) => s.say).map((s) => text(s.t))), 'the eight lines');
      t.ok(opened > 0.99 && lamp > 0.99, 'the root door swings open, lit', [opened, lamp]); t.eq(JSON.stringify(hollow), '[true,[]]', 'on a hollow with no root of the Tree in it');
      t.ok(hours.size === 1 && hours.has(19.5), 'in the evening, whatever the clock said', [...hours]); t.eq(hud, 0, 'without the HUD');
      // after it
      const S = game.S;
      t.ok(S.flags.nellHome === true && S.flags.wennaAwake === true && S.flags[I6_SEEN] === true, 'nellHome, wennaAwake, the scene seen', S.flags);
      t.ok(D.quest.list().find((q) => q.id === 'mq-act1').done && S.quests['mq-ch7'] === 0, 'Act I done, chapter 7 at its first step', S.quests);
      t.ok(t.events('quest').some((q) => q.id === 'mq-ch7' && q.step === 0), 'and it said so');
      t.near(S.tod * 24, 19.5, 0.02, 'the evening has come');
      t.eq(kept(store.get(SAVE_KEY)), kept(game.saveData()), 'saved');
      // back to Pip: a cut under closed lids, never a flight through the Tree
      const lids = t.view.feel.cine.lids, eye = () => t.view.simEye(new THREE.Vector3()), back = [];
      for (let i = 0; i < 40; i++) { back.push([+game.camera.position.distanceTo(end).toFixed(2), +game.camera.position.distanceTo(eye()).toFixed(2), +lids.k.toFixed(2)]); t.frames(1); }
      t.ok(back.every(([a, b]) => a < 0.6 || b < 0.6), 'the camera is at the door or with Pip, nowhere between', back); t.ok(back.find(([, b]) => b < 0.6)[2] > 0.9, 'and goes over with the lids shut', back);
      t.ok(ui.obj && ui.obj.short === 'Under the Roots' && Math.hypot(ui.obj.x - ped.x, ui.obj.z - ped.z) < 0.01, 'the compass: Under the Roots, at the door', ui.obj);
      t.ok(Math.abs(wrap(t.view.yaw - Math.atan2(ped.x - t.pl.pos.x, ped.z - t.pl.pos.z))) < 0.02 && t.pl.state === 'normal' && t.view.shotW === 0, 'Pip faces the root door, free to go', [t.view.yaw, t.pl.state, t.view.shotW]);
      t.frames(60); t.eq(leftovers(t).join(), '', 'nothing of it left'); t.eq(game.sky.lampHeld.filter(Boolean).length, 0, 'nor the door\'s light');
      t.ok(door().g.visible && door().k === 0, 'the door is there, shut'); t.eq(JSON.stringify(rootsInHollow(t)), roots, 'and the Tree has its roots back');
      D.freezeTime(true); D.setTime(23); t.frames(2);
      if (sky.sprites.cards.length === 6) t.ok(NEAR.every((k) => lights(t)[k] === 0), '23:00: the near isles are dark', lights(t));
      D.setTime(12); t.frames(120); t.eq(D.heal().shores.dayLamp, false, 'the lighthouse sleeps by day');
      // the second cottage's note; the others say what they said
      const doors = game.world.interact.filter((q) => q.kind === 'door' && Number.isInteger(q.n));
      for (const d of doors) t.eq(game.doorLines(d)[0], d.n === 1 ? text('home.door.nell.back') : DOOR_LINES[d.n], 'door ' + d.n);
      F.set('nellHome', null); t.eq(game.doorLines(doors.find((q) => q.n === 1))[0], DOOR_LINES[1], 'before she was home');
      D.freezeTime(false);
    }],
    ['I.6 skipped or cut off at any moment comes to the save of the watched one; quitting in the middle saves nothing of it and it starts again (S-066)', async (t) => {
      const { game, D, ui } = t, F = D.flags;
      await Assets.loadDeferred();
      const step = (n) => (c) => c.run.i >= n, flagAt = getScene(I6).steps.findIndex((s) => s.flag) + 1;
      await evening(t, 18.5); run(t); t.frames(2);
      const watched = kept(game.saveData()), hour = game.S.tod * 24;
      const points = [['at once', step(0)], ['her first line', (c) => !!ui.dlg], ['rising over the Tree', step(12)], ['a light in the air', (c) => game.sceneFx.lights.length > 0], ['the boat', (c) => !!c.actors.dandelionFar && c.block && c.block.t < 2], ['just after nellHome', step(flagAt + 1)], ['Shellby walking', (c) => c.walks.some((w) => !w.done && w.actor.kind === 'npc')], ['the door open', (c) => c.run.i === c.run.steps.length && t.D.wp9.objects().rootDoor.k === 1]];
      for (const [what, at] of points) {
        t.ok(await evening(t, 18.5) >= 0 && run(t, at), what + ': reached');
        const disk = JSON.stringify(store.get(SAVE_KEY));
        window.dispatchEvent(new Event('beforeunload')); game.save(true);
        t.eq(JSON.stringify(store.get(SAVE_KEY)), disk, what + ': the page closes here: nothing of it is saved');
        // held for 0.8 s, as a player skips
        if (what === 'her first line') { t.hold('interact'); for (let i = 0; i < 80 && playing(t); i++) t.frames(1); t.release('interact'); } else D.scene.skip();
        t.ok(!playing(t) && !ui.dlg, what + ': skipped'); t.frames(1);
        t.eq(kept(game.saveData()), watched, what + ': the save of the watched scene'); t.near(game.S.tod * 24, hour, 0.05, what + ': the same evening');
        t.frames(70); t.eq(leftovers(t).join(), '', what + ': nothing left'); t.ok(t.view.shotW === 0 && t.pl.state === 'normal', what + ': back in his own eyes', [t.view.shotW, t.pl.state]);
        // cut off there instead
        if (!['her first line', 'just after nellHome', 'the door open'].includes(what)) continue;
        await evening(t, 18.5, { x: 6, z: 14 }); run(t, at);
        game.saveAndQuit(); for (let i = 0; i < 200 && game.state === 'play'; i++) t.frames(1);
        const left = store.get(SAVE_KEY);
        t.ok(!left.flags.nellHome && !left.flags.wennaAwake && !left.flags[I6_SEEN] && !left.quests['mq-ch7'] && Math.hypot(left.px - 6, left.pz - 14) < 0.6 && Math.abs(left.tod * 24 - 18.5) < 0.2, what + ': quit: as if it had not begun, where he stood', [left.flags, left.px, left.pz, left.tod * 24]);
        t.eq(leftovers(t).join(), '', what + ': quit: nothing left in the picture');
        game.continueGame(); for (let i = 0; i < 400 && game.trans; i++) t.frames(1);
        t.ok(started(t, 60) >= 0, what + ': Continue: it starts again');
        D.scene.skip(); t.frames(1);
        t.eq(kept(game.saveData()), watched, what + ': and comes to the same save');
      }
      t.ok(F.get('bloomDusk') === true, 'bloomDusk'); t.ok(started(t, 200) < 0, 'it does not play twice');
    }],
    ['I.6 on a touch screen: a finger held still anywhere skips it, on the box, in the flight, where the stick was; a tap, a drag or a thumb already down does not; and it says how (S-066)', async (t) => {
      const { game, ui, input, D } = t, ring = () => document.querySelector('#skip-ring.show'), W = innerWidth, H = innerHeight, box = () => { const r = ui.dlgEl.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      await Assets.loadDeferred();
      await onTouch(t, async () => {
        const line = (c) => !!ui.dlg && c.run.i < 13, flight = (c) => c.run.i === 17;   // (turning from Threemills to Pinewhistle)
        for (const [what, at, where] of [['on her line', line, box], ['on the picture over it', line, () => [W / 2, H * 0.3]], ['in the flight', flight, () => [W / 2, H / 2]], ['in the flight, where the stick is in play', flight, () => [W * 0.15, H * 0.85]]]) {
          t.ok(await evening(t, 18.5) >= 0 && run(t, at), what + ': reached'); t.settle();
          t.eq(input.touchRoot.style.display, 'none', 'no buttons');
          const [x, y] = where();
          finger(t, 'down', x, y); t.frames(40);
          if (at === line) t.ok(!document.elementFromPoint(x, y).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })), what + ': a long press opens no menu');
          t.ok(playing(t) && ring() && parseFloat(ring().style.getPropertyValue('--k')) > 0.7, what + ': the ring fills', ring() && ring().style.cssText);
          t.frames(12); t.ok(!playing(t) && game.S.flags.wennaAwake === true && !ring(), what + ': held 0.8 s, skipped', game.S.flags);
          finger(t, 'up', x, y); t.frames(2);
          t.ok(input.touchRoot.style.display === '' && !input.fingerHeld(), what + ': and play goes on');
        }
        // what does not: taps, a drag, two short holds, the thumb he came with
        await evening(t, 12, { max: 5 }); finger(t, 'down', W * 0.15, H * 0.85, 72); D.setTime(18.5); t.ok(started(t, 90) >= 0, 'it starts under a thumb on the stick'); t.frames(90); t.ok(playing(t), 'which does not skip it');
        const tip = ring() && ring().textContent; finger(t, 'up', W * 0.15, H * 0.85, 72);
        t.eq(tip, text('ui.scene.skip.touch'), 'the screen says how to'); run(t, line);
        for (let i = 0; i < 3; i++) { finger(t, 'down', W / 2, H * 0.3); t.frames(30); finger(t, 'up', W / 2, H * 0.3); t.frames(2); } t.ok(playing(t), 'three short holds: not');
        finger(t, 'down', W / 2, H * 0.3); for (let i = 0; i < 80; i++) { finger(t, 'move', W / 2 + i, H * 0.3); t.frames(1); } finger(t, 'up', W / 2 + 80, H * 0.3); t.ok(playing(t), 'a drag: not');
        t.ok(run(t, flight), 'the flight'); t.frames(200); t.ok(playing(t) && !ring(), 'the words are gone after a while'); finger(t, 'down', W / 2, H / 2); t.frames(6); finger(t, 'up', W / 2, H / 2); t.frames(10); t.eq(ring() && ring().textContent, text('ui.scene.skip.touch'), 'a tap with nothing to read brings them back');
        D.scene.skip(); t.frames(1); t.ok(!ring(), 'and they go with the scene');
      });
      // with keys nothing of it shows until {interact} is held
      await evening(t, 18.5); t.frames(30); t.ok(playing(t) && !ring(), 'no words with a keyboard'); t.hold('interact'); t.frames(20); t.eq(ring() && ring().textContent, text('ui.scene.skip'), 'held: the ring'); t.release('interact'); D.scene.skip(); t.frames(1);
    }],
    ['I.6 watched again from the Lore tab at noon: in the same evening, as it was, and nothing changes; not away from home; with motion comfort it cuts instead of turning (S-066)', async (t) => {
      const { game, ui, D } = t, sh = game.npcs.find((n) => n.id === 'shellby');
      await Assets.loadDeferred();
      await evening(t, 18.5); D.scene.skip(); t.frames(80);
      D.freezeTime(true); D.setTime(12); D.teleport(9, 40, 1.1, -0.1); t.clearEnemies(); game.spawnT = 1e9; t.frames(200);
      const open = () => { ui.openJournal('lore', 'play'); t.frames(2); ui.journal.select(ui.journal.rows.findIndex((r) => r.sec === 'scenes' && r.id === I6)); t.frames(1); return ui.journalEl.querySelector('.jdbody [data-a="replay"]'); };
      let b = open();
      t.ok(b && !b.disabled && ui.journalEl.querySelector('.jdbody .jdt').textContent === 'Wenna Wakes', 'listed: Wenna Wakes, Watch again');
      game.save(true);   // (what a save writes of where he stands)
      const S0 = JSON.stringify({ ...game.S, playTime: 0 }), at = [t.pl.pos.x, t.pl.pos.z, t.view.yaw, t.view.pitch].map((v) => +v.toFixed(4)), names = new Set(), hours = new Set(), jetty = new Set(), yaws = [];
      t.settings.set('reduceMotion', true);
      b.click(); t.frames(1);
      t.ok(playing(t) && game.cutscene.run.replay, 'it plays');
      let first = null, pulse = 0;
      run(t, () => false, (c) => { pulse = Math.max(pulse, game.modules.find((m) => m.name === 'act1').pulse); if (ui.dlg) names.add(box(t).name); if (ui.dlg && !first && ui.dlg.t > 0.1) first = game.camera.position.toArray(); if (c.run.i >= 6) { hours.add(+game.shownHour.toFixed(2)); jetty.add(D.jetty().shown); } if (c.run.i >= 13 && c.run.i <= 34 && c.move) { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(game.camera.quaternion), y = +Math.atan2(f.x, f.z).toFixed(2); if (yaws.at(-1) !== y) yaws.push(y); } });
      t.eq([...names].join(), 'The Great Tree,Elder Shellby,Wenna', 'named as the first time');
      t.ok(first && Math.hypot(first[0], first[2] - 12.9) < 1, 'staged as the first time: behind Pip, under her face', first);
      t.ok(hours.size === 1 && hours.has(19.5), 'in the evening', [...hours]); t.eq(pulse, 1, 'and the Cairn crystal pulses as it does in the evening');
      t.eq([...jetty].join('|'), '', 'nothing at the old jetty: her boat is only coming home'); t.eq(D.jetty().shown + D.jetty().hand, 'oldnull', 'where it lies again after it');
      t.ok(yaws.length >= 4 && yaws.length <= 7, 'the camera cut from isle to isle and never turned', yaws);
      t.eq(ui.menu, 'journal', 'the journal is back');
      const now = () => JSON.stringify([t.pl.pos.x, t.pl.pos.z, t.view.yaw, t.view.pitch].map((v) => +v.toFixed(4))), home = () => Math.hypot(sh.pos.x - sh.home.x, sh.pos.z - sh.home.z) < 1.3 && !sh.homing;
      t.eq(now(), JSON.stringify(at), 'Pip and his look are where they were'); t.ok(home(), 'Shellby at his spot', sh.pos.toArray()); t.eq(JSON.stringify({ ...game.S, playTime: 0 }), S0, 'the save is untouched');
      ui.closeMenu(true); t.frames(2); t.eq(leftovers(t).join(), '', 'nothing left'); t.ok(t.view.shotW === 0, 'no shot left');
      t.settings.set('reduceMotion', false);
      // cut short, once the jetty stands, and from another realm
      D.flags.set('jettyOpen', true); t.frames(2); jetty.clear(); b = open(); b.click(); run(t, (c) => c.run.i >= 46, (c) => { if (c.run.i >= 6) jetty.add(D.jetty().shown); }); D.scene.skip(); t.frames(1);
      t.eq([...jetty].join('|'), '', 'nor the whole of it'); t.eq(D.jetty().shown + D.jetty().hand, 'builtnull', 'which stands again after it');
      t.eq(now(), JSON.stringify(at), 'skipped: the same'); t.ok(home(), 'and Shellby', sh.pos.toArray());
      ui.closeMenu(true); t.frames(1);
      if (await goRealm(t, 'nook')) { b = open(); t.ok(b && b.disabled && !D.scene.replay(I6) && !game.cutscene, 'in the Nook: not here', [b && b.disabled]); ui.closeMenu(true); t.frames(1); }
      await goRealm(t, 'home'); D.freezeTime(false);
    }],
    ['chapter 7 begins: round the Tree to the root door, and its first step is done in the Nook (S-066)', async (t) => {
      const { game, D } = t, W = game.world, out = { x: W.rootDoor.x, z: W.rootDoor.z - 1.5 };   // (on its apron: from nook_door, 2.7 m out, there is no prompt)
      await evening(t, 18.5); D.scene.skip(); t.frames(40); D.freezeTime(true);
      D.teleport(out.x, out.z, 0, 0.1); D.aimAt(W.rootDoor.x, W.rootDoor.y + 1.1, W.rootDoor.z); t.frames(3);
      t.eq(game.target && game.target.label, 'Enter · Pip\'s Nook', 'the prompt at the door');
      t.press('interact'); t.frames(1);
      for (let i = 0; i < 20000 && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await t.wait(0); }
      t.eq(game.realms.id, 'nook', 'inside'); t.eq(game.S.quests['mq-ch7'], 1, 'mq-ch7: on to the step after it');
      t.frames(10); t.ok(game.cutscene && game.cutscene.id === 'ch7-nook', 'and Wenna has a word there (S-067)'); D.scene.skip(); t.frames(5);
      await goRealm(t, 'home'); t.frames(40);
      t.eq(game.S.quests['mq-ch7'], 1, 'and it stays there'); D.freezeTime(false);
    }],
    ['Nell is home: at the second cottage\'s door from I.6 on, facing the plaza, and never before; nobody\'s reel clicks but hers (S-068a)', async (t) => {
      const { game, D, view } = t, F = D.flags, W = game.world, spot = W.spots.find((s) => s.id === 'home:spot-nell-door'), nell = () => game.npcs.find((n) => n.id === 'nell');
      await bloomed(t); t.frames(40);
      t.ok(!nell() && game.npcs.length === 6, 'the bloomed island: six villagers', game.npcs.map((n) => n.id));
      D.teleport(spot.x - 6, spot.z + 6, Math.PI * 0.75, 0); t.frames(3);
      const calls = mainCalls(game);
      F.set('nellHome', true); t.frames(20);
      const n = nell();
      t.ok(n && Math.hypot(n.pos.x - spot.x, n.pos.z - spot.z) < 0.01 && Math.abs(wrap(n.facing - Math.atan2(-n.pos.x, -n.pos.z))) < 0.01, 'home: at her spot, facing the plaza', n && [n.pos.toArray(), n.facing]);
      t.near(n.height, 1.35, 0.03, '1.35 m tall, hat and all'); t.ok(n.root.parent === game.scene && !n.glbGroup, 'built in code');
      t.note('main-pass calls without and with her', [calls, mainCalls(game)]);
      t.ok(mainCalls(game) - calls <= 14, 'seven parts and their ink', [calls, mainCalls(game)]);
      // the way to her: on foot from the plaza, the prompt, both cameras
      D.teleport(0, -11.5, 0, 0); t.clearEnemies();
      const path = Math.hypot(spot.x, spot.z + 11.5); let got = false;
      t.move(0, 1);
      for (let i = 0; i < 600 && !got; i++) { const a = Math.atan2(n.pos.x - t.pl.pos.x, n.pos.z - t.pl.pos.z); view.setLook(a, -0.05); t.frames(1); got = Math.hypot(n.pos.x - t.pl.pos.x, n.pos.z - t.pl.pos.z) < 1.8; }
      t.move(0, 0);
      t.ok(got, 'Pip walks up to her from the Tree', [path, t.pl.pos.toArray()]);
      for (const mode of ['fp', 'tp']) { D.setView(mode, { instant: true }); t.ok(!!D.standAt('nell'), mode + ': standAt'); t.frames(4); t.eq(game.target && game.target.label, 'Talk · Nell Pelliwick', mode + ': the prompt'); }
      // walked straight into her, Pip stops clear of her bill as it is drawn: in first person all of her is past the near fade, in third its end is out of his hood; in the Talk too
      for (const mode of ['fp', 'tp']) {
        D.setView(mode, { instant: true }); D.teleport(n.pos.x + Math.sin(n.facing) * 2, n.pos.z + Math.cos(n.facing) * 2, n.facing + Math.PI, 0); t.frames(20);
        t.move(0, 1); t.frames(70); t.move(0, 0); t.frames(20);
        for (const when of ['walked up to', 'in the Talk']) {
          if (when === 'in the Talk') { t.press('interact'); t.frames(2); t.ok(!!t.ui.dlg, mode + ': talking'); }
          let gap = 9; for (let i = 0; i < 40; i++) { t.frames(1); gap = Math.min(gap, mode === 'fp' ? nearest(t, n.root) - TUNE.perf.nearFade[1] : billGap(t.pl, n)); }
          t.ok(gap > 0.05, `${mode}, ${when}: her bill is clear of ${mode === 'fp' ? 'his eye' : 'his hood'}`, { gap, dist: len2(t.pl.pos, n.pos) });
        }
        t.dlgDone(); t.frames(3);
        t.near(len2(n.pos, spot), 0, 0.05, mode + ': and she stays put');
      }
      D.setView('fp', { instant: true });
      // the reel: four clicks every 12 s within 10 m, the tip of her rod jumping 8 degrees with each
      await hearing(t, async (heard) => {
        const reels = () => heard.filter((k) => k === 'reel').length, away = (d) => { D.teleport(n.pos.x + Math.sin(n.facing) * d, n.pos.z + Math.cos(n.facing) * d, n.facing + Math.PI, 0); };
        away(11); t.frames(1); n.cueWait = 0; t.frames(120); t.eq(reels(), 0, '11 m off: nothing');
        away(9); t.frames(1); t.eq(reels(), 1, '9 m: at once');
        const deg = []; for (let i = 0; i < 40; i++) { t.frames(1); deg.push(-n.nodes.tip.rotation.z * 180 / Math.PI); }
        const jumps = deg.filter((v, i) => v > (deg[i - 1] ?? 9) + 1).length;
        t.ok(Math.max(...deg) > 5.5 && Math.max(...deg) <= 8.01 && jumps === 3 && Math.abs(deg.at(-1)) < 0.05, 'the tip jumps with every click, then hangs still', { deg: deg.map((v) => +v.toFixed(1)), jumps });
        t.frames(12 * 60 - 60); t.eq(reels(), 1, 'not again within 12 s'); t.frames(40); t.eq(reels(), 2, 'then again');
        n.cueWait = 0.05; D.standAt('nell'); t.frames(1); t.press('interact'); t.frames(2); t.ok(!!t.ui.dlg, 'talking'); const m = reels(); t.frames(200); t.eq(reels(), m, 'not while she speaks'); t.dlgDone();
      });
      // away and back, another session, the title
      const kept = n;
      if (await goRealm(t, 'nook')) t.eq(game.npcs.length, 0, 'nobody in the Nook');
      await goRealm(t, 'home'); t.frames(20); t.ok(nell() === kept && kept.root.parent === game.scene, 'back home: the same Nell');
      await bloomed(t); t.frames(20); t.ok(!nell() && !kept.root.parent, 'a session from before I.6: gone');
      load(t, { ...await fixture('act1-bloomed'), flags: { ...(await fixture('act1-bloomed')).flags, wennaAwake: true, nellHome: true, bloomDusk: true } }); t.ok(!!nell(), 'one from after it: there from its first frame');
      D.freezeTime(false);
    }],
    ['Talk with Nell: her lines with and without the Lantern, her painted face, met:nell; one Talk does chapter 7\'s step, and the compass knows her (S-068a)', async (t) => {
      const { game, D, ui } = t, F = D.flags, L = (k) => text('home.npc.nell.' + k), step = getQuest('mq-ch7').steps.findIndex((s) => s.id === 'nell');
      const at = (mode) => { D.setView(mode, { instant: true }); D.standAt('nell'); t.frames(3); t.press('interact'); t.frames(4); return ui.dlg ? { name: ui.dlgEl.querySelector('.name').textContent, lines: ui.dlg.lines.slice(), face: getComputedStyle(ui.dlgEl.querySelector('.portrait')).display !== 'none' && !ui.dlgEl.classList.contains('noportrait') ? ui.dlgEl.querySelector('.portrait .pface') ? 'painted' : ui.dlgEl.querySelector('.portrait .pdisc') ? 'disc' : 'other' : 'hidden' } : null; };
      await bloomed(t); F.set('nellHome', true); t.frames(20);
      let b = at('fp');
      t.ok(b && b.name === 'Nell Pelliwick' && b.lines.join() === [L('home.1'), L('home.2')].join(), 'no lamp yet', b); t.eq(b.face, 'hidden', 'first person: her own face, no portrait');
      t.ok(F.get('met:nell') === undefined, 'met once the Talk is over'); t.dlgDone(); t.frames(2); t.eq(F.get('met:nell'), true, 'met:nell');
      b = at('tp'); t.eq(b.face, Assets.url('ui', 'portrait_nell') ? 'painted' : 'disc', 'third person: her portrait'); t.dlgDone(); t.frames(2);
      // the chapter's step
      D.quest.set('mq-ch7', step); t.frames(30);
      const n = game.npcs.find((q) => q.id === 'nell');
      t.eq(ui.objText.textContent.split('\u00a0')[0], text('qt.mq-ch7.nell.obj'), 'the objective line'); t.ok(ui.obj && ui.obj.short === 'Nell' && Math.hypot(ui.obj.x - n.pos.x, ui.obj.z - n.pos.z) < 0.01, 'the compass, to her', ui.obj);
      at('fp'); t.dlgDone(); t.frames(2); t.eq(game.S.quests['mq-ch7'], step, 'without the Lantern: it waits');
      D.give('lantern'); t.frames(2);
      b = at('fp'); t.eq(b && b.lines.join(), [L('lantern.1'), L('lantern.2')].join(), 'with it: "Now that\'s a lamp."');
      t.dlgDone(); t.frames(2);
      t.ok(F.get('seen:home.nell.lantern') === true && game.S.quests['mq-ch7'] !== step, 'one Talk does the step', game.S.quests);
      t.eq(store.get(SAVE_KEY).flags['seen:home.nell.lantern'], true, 'saved');
      b = at('fp'); t.eq(b && b.lines.join(), L('lantern.2'), 'then: the jetty'); t.dlgDone();
      // a save that had finished the chapter when it was shorter
      const S = structuredClone(store.get(SAVE_KEY)); S.quests['mq-ch7'] = 'done'; delete S.flags['seen:home.nell.lantern']; Object.assign(S.flags, { lanternGot: true, rolloCalm: true, 'scene:ch7-wenna-bottom': true }); S.visited = { ...S.visited, 'nook:n1': true };
      load(t, S); t.frames(20); t.eq(game.S.quests['mq-ch7'], step, 'Continue: chapter 7 goes on at Nell'); t.eq(ui.obj && ui.obj.short, 'Nell', 'and the compass says so');
      D.setView('fp', { instant: true }); D.freezeTime(false);
    }],
    ['the village on the Lantern: each of the six has a line about it from lanternGot until chapter 8 is done, and what they still point at after it; the parade still starts with its own words (S-068a)', async (t) => {
      const { game, D, ui } = t, F = D.flags;
      // (each at his own spot: Shellby wanders up to the Tree's roots, where nobody can stand before him. And a press within 120 ms of a dialogue's end is
      // dropped, js/interact.js: a quick machine is there sooner)
      const say = async (id) => { const n = game.npcs.find((q) => q.id === id); if (!n.follow) n.resetHome(); D.standAt(id); t.frames(3); await t.wait(130); t.press('interact'); t.frames(2); const l = ui.dlg && ui.dlg.lines.slice(); t.dlgDone(); t.frames(2); if (ui.shop) ui.closeShop(); t.frames(3); return l; };
      await bloomed(t); for (const k of [1, 2, 3]) F.set('inst:' + k, true);
      const line = (id) => text(`home.npc.${id}.ch7`), six = ['shellby', 'ribbit', 'miso', 'clover', 'hoot', 'digby'];
      F.set('lanternGot', true);
      for (const id of six) { const l = await say(id); t.ok(l && l[0] === line(id), id + ': the Lantern first', l); }
      t.eq(game.S.errands.ribbit, 1, 'and the parade has begun'); t.ok(text('home.errand.ribbit.hint') === (await say('ribbit')).at(-1), 'with its directions said');
      game.S.errands.ribbit = 2; game.npcs.find((n) => n.id === 'ribbit').resetHome();   // (done, and home again)
      const left = { shellby: ['rematch.nap'], miso: ['plush.first', 'thorn'], digby: ['hearts', 'keep'] };
      for (const id of ['shellby', 'ribbit', 'miso', 'hoot', 'digby']) t.eq((await say(id)).join('|'), [line(id), ...(left[id] || []).map((k) => text(`home.npc.${id}.${k}`))].join('|'), id + ': again, and what is still to be found');
      game.S.chests = { ...game.S.chests, hc_meadow: true, hc_shores: true, hc_peaks: true, hc_woods: true }; for (const q of SECRETS) game.S.secrets[q.id] = true;
      t.eq((await say('digby')).join('|'), line('digby'), 'digby, with nothing left to find: that alone');
      F.set('ch8', true);
      for (const id of six) { const l = await say(id); t.ok(l && !l.includes(line(id)), id + ': not after chapter 8', l); }
      D.freezeTime(false);
    }],
    ...rootsTests({ fixture, load, goRealm }),
    ...jettyTests({ fixture, load, goRealm, mainCalls, hearing }),
  ], { desc: 'M09, Wenna wakes: S-064 the isles on the horizon, their night windows and the mist; S-065 her voice at the pedestal, in Ask the Tree and the Lore tab; S-066 the scene I.6; S-067 chapter 7 under the roots; S-068a Nell at her door; S-068b her jetty, the speech, the chart', prepare: { view: 'fp', pose: 'spawn', god: true, freeze: true } });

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
        await forgetArt(t); atPedestal(t); t.press('interact'); await shown(); check('at the pedestal');
        await painting(t, ui.dlgEl, '::after', 'ui_frame_wenna_corner', 'the golden leaves on the corner'); await painting(t, ui.wennaGlow, null, 'ui_wenna_glow', 'the glow round the screen');
        t.dlgDone();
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
    ['I.6\'s wide shot at this viewport: Pip and Shellby stand clear of the box, feet and all, under Wenna\'s face, whoever speaks (S-066)', async (t) => {
      const { game, ui } = t, W = game.world, wide = getScene(I6).steps.findIndex((s) => s.shot === 'wide') + 1, sh = game.npcs.find((n) => n.id === 'shellby');
      const feet = (o) => onScreen(t, o.pos.x, W.ground(o.pos.x, o.pos.z), o.pos.z), lines = [];
      t.ok(await evening(t, 18.5) >= 0 && run(t, (c) => c.run.i > wide && !!ui.dlg), 'reached');
      for (let i = 0; i < 600 && game.cutscene.walks.some((w) => !w.done); i++) t.frames(1);   // (Shellby is there)
      for (let i = 0; i < 3; i++) {
        t.settle(); t.frames(1);
        const B = ui.dlgEl.getBoundingClientRect(), n = ui.dlgEl.querySelector('.name').getBoundingClientRect(), face = onScreen(t, W.greatTree.x, W.greatTree.y + 7.5, W.greatTree.z), F = [t.pl, sh].map(feet), over = (p) => !!p && p[0] > 0 && p[0] < innerWidth && p[1] < (p[0] > n.left && p[0] < n.right ? Math.min(B.top, n.top) : B.top);
        lines.push({ box: Math.round(B.top), plate: Math.round(n.top), pip: F[0].map(Math.round), shellby: F[1].map(Math.round), face: face.map(Math.round) });
        t.ok(F.every(over), 'line ' + (i + 1) + ': their feet over the box', lines.at(-1)); t.ok(face[1] > 0 && face[0] > 0 && face[0] < innerWidth, 'her face in the picture', lines.at(-1));
        if (i < 2) { const l = ui.dlg.lines[ui.dlg.i]; for (let k = 0; k < 600 && (!ui.dlg || ui.dlg.lines[ui.dlg.i] === l); k++) { if (ui.dlg) t.press('interact'); t.frames(4); } }
      }
      t.note('lines', lines); t.D.scene.skip(); t.frames(60);
    }],
    ['how to skip a scene, and the ring that fills, lie clear of the tool slot, with the HUD (a handover) and without (I.6); the slot is back after them (S-066, S-057)', async (t) => {
      const { game, ui, input, D } = t, ring = () => document.querySelector('#skip-ring.show'), slot = () => +getComputedStyle(ui.toolEl).opacity;
      const over = () => { const a = ring(), b = ui.toolEl.getBoundingClientRect(), r = a && a.getBoundingClientRect(); return !!a && slot() > 0 && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top; };
      await bloomed(t); D.give('lantern'); D.equip('lantern'); t.dlgDone(); t.frames(2); t.settle();
      try {
        await onTouch(t, async () => {
          for (const id of ['handover-woods', I6]) {
            t.ok(!ui.toolEl.classList.contains('hidden') && slot() > 0.9, id + ': the Lantern is in its slot before it', [ui.toolEl.className, slot()]);
            t.ok(D.scene.replay(id) && game.cutscene, id + ': it plays');
            const seen = { tip: 0, held: 0, over: 0 }, look = (k) => { t.frames(1); if (ring()) seen[k]++; if (over()) seen.over++; };
            for (let i = 0; i < 60 && !ui.dlg; i++) look('tip');   // (no box yet: that hides the slot by itself)
            const tip = ring() && ring().textContent; finger(t, 'down', innerWidth / 2, innerHeight * 0.4);
            for (let i = 0; i < 40; i++) look('held');
            t.ok(seen.tip >= 20 && seen.held === 40 && tip === text('ui.scene.skip.touch'), id + ': the words, then the ring, are there', [seen, tip]);
            t.eq(seen.over, 0, id + ': never over the slot');
            t.frames(20); finger(t, 'up', innerWidth / 2, innerHeight * 0.4); t.ok(!game.cutscene && !ring(), id + ': held: skipped');
            for (let i = 0; i < 200 && game.trans; i++) t.frames(1);
            if (ui.menu) ui.closeMenu(true); t.frames(3); t.settle();
          }
          t.ok(slot() > 0.9, 'the slot is back', slot());
        });
      } finally { if (game.cutscene) D.scene.skip(); delete game.S.items.lantern; delete game.S.flags.equip; D.freezeTime(false); t.frames(1); }
    }],
    ...jettyLayout({ fixture, load }),
  ], { desc: 'Wenna\'s dialogue frame and the sea chart at this viewport (S-065, S-068b; run on a phone and with ?noassets)', prepare: { view: 'fp', pose: 'spawn', god: true, freeze: true } });
}
