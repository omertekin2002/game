// Lamplighter benches, fast travel and the map card's tabs in the page (S-080), and the kit's lights (S-082a; registered by
// js/debug/tests.js; only loaded with ?debug=1). It plays in the sandbox, on its West Bench (b1) and East Bench (b2), and by its beacon, but for
// home's five benches; the rules alone are tests/travel.test.js and tests/chart.test.js, the models tests/props-kit.test.js.
//   travel  Use on b1 sits Pip down (hearts, key, wake flag, toast, save; the potions stay), in both cameras, and Esc gets him up
//           on his feet; the card lists the benches and takes him to another; a save on the seat Continues in front of it; dizzy
//           wakes him at the last bench, at home by the Great Tree; the map card: b1 chosen by click, by pad and by keyboard, and
//           Travel; refused with its line while an enemy is near; the tabs by Q / E, LB / RB, click and tap; the sketch, the
//           chart, and what is drawn on them (pixels: the painting, the fog, the ring, the benches); every key of the card's hints is
//           a key cap, none twice; nothing left behind by a session's end. S-082a: each of home's benches; what a
//           bench is to walk round and look at; its Spiral filling when it is found, from the middle out (pixels); the beacon dark, kindled
//           and lit, its one light, its glow at the ground (pixels); what is about while he travels.
//           S-082b: a curio looked at and read, and one on each ruin; a keepsake of another land; the root-gate opened, sealed (its earth
//           is solid) and walked under, by creatures too; the Hollow door's prompt (its front only) and lamp, a log niche, the star door
//           by day, through the dusk and by night.
//           S-081: sailing to another land and back (js/debug/tests/travel-sail.js).
//           S-087b: what is made ready at the jetty for the first voyage (js/debug/tests/travel-ahead.js), first of all: its page has to be a fresh one.
//   travel-layout  hud.audit() with the seated card, a bench chosen on the map and the chart open, at this viewport (heavy: CI
//           runs it at 1920x1080 and 390x844), and that every control is on the screen and big enough for a thumb on a phone; the shops'
//           counters (S-092; at 320x568 and 667x375 too)
import { store } from '../../core.js';
import { SAVE_KEY } from '../../data.js';
import { EV } from '../../events.js';
import { audit } from '../../hud/hud.js';
import { counterLayout } from './duskwick-bazaar.js';
import { sheetReady } from '../../hud/icons.js';
import { REALMS } from '../../realms/index.js';
import { benchFront } from '../../travel.js';
import { landProgress, setLandProgress } from '../../chart.js';
import { GRACE } from '../../hud/bench-card.js';
import { BENCH, ROOT_DOOR } from '../../props-kit.js';
import { propModel } from '../../props.js';
import { dressKit } from '../../realms/place.js';
import { POST_LISTS, attachPost } from '../../world-post.js';
import { SIT, TRAVEL_T } from '../../travel-mod.js';
import { INLAY, KINDLE, LIGHT } from '../../kit-mod.js';
import { angDiff } from '../../util.js';
import { aheadTests } from './travel-ahead.js';
import { sailTests } from './travel-sail.js';

const dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const visible = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
/** into the sandbox, nothing found there, an old chart nobody has */
async function sandbox(t) {
  const S = t.game.S;
  S.travel = {}; S.potions = 1;
  for (const k of ['wake:sandbox', 'jettyOpen', 'ch7', 'ch8', 'mainEnding']) delete S.flags[k];
  delete S.items.chart;
  await t.D.realm('sandbox', 'centre');
  t.frames(2);
  const W = t.game.world;
  return { W, S, b1: W.waystones[0], b2: W.waystones[1], T: t.game.travel };
}
/** run until fn() holds (at most n frames) → the frames it took, or -1 */
function till(t, fn, n = 240) { for (let i = 0; i <= n; i++) { if (fn()) return i; t.frames(1); } return -1; }
/** stand in front of bench b, look at it and sit with a real Use → the prompt that was shown */
function sitDown(t, b) {
  const { game, D } = t, f = benchFront(game.world, b);
  D.teleport(f.x + Math.sin(b.facing) * 0.5, f.z + Math.cos(b.facing) * 0.5, b.facing + Math.PI, -0.1);
  t.frames(20);
  const label = game.target && game.target.kind === 'bench' && game.target.o.bench === b ? game.target.label : null;
  t.press('interact');
  till(t, () => game.ui.menu === 'bench', 60);
  return label;
}
/** the seated card's buttons answer from now on */
const rested = (t) => t.frames(Math.ceil(GRACE * 60) + 1);
/** where every part of him is on the seat, in the bench's own frame (f: m in front of its middle, y: over its foot) → { deep: how far (m)
 *  his body goes into the stone, fist: his fist's and his sword arm's vertices in it, base: his lowest point behind the edge, boots: his
 *  lowest in front of it } */
function onStone(t, b) {
  const { pl } = t, s = Math.sin(b.facing), c = Math.cos(b.facing), v = pl.pos.clone(), out = { deep: 0, fist: 0, base: 9, boots: 9 };
  pl.root.updateMatrixWorld(true);
  const each = (root, fn) => root.traverse((o) => {
    for (let q = o; q; q = q.parent) if (!q.visible) return;
    const p = o.isMesh && o.geometry.attributes.position;
    for (let i = 0; p && i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      const y = v.y - b.y, f = (v.x - b.x) * s + (v.z - b.z) * c;
      fn(y, f, Math.min(BENCH.seat - y, BENCH.d / 2 - f, y - BENCH.seat + 0.13));
    }
  });
  each(pl.inner, (y, f, d) => { out.deep = Math.max(out.deep, d); if (f < BENCH.d / 2) out.base = Math.min(out.base, y); else out.boots = Math.min(out.boots, y); });
  each(pl.arm, (y, f, d) => { if (d > 0) out.fist++; });
  return out;
}
/** draw a frame → (x, y, z) → the brightness (0-255) of the few pixels round that point of the world */
function drawn(t) {
  const cam = t.game.camera, el = t.game.renderer.domElement, c = document.createElement('canvas'), v = t.pl.pos.clone();
  t.frames(1, { draw: true });
  c.width = el.width; c.height = el.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(el, 0, 0);
  const lum = (px, py, w, h) => { const d = x.getImageData(Math.round(px - w / 2), Math.round(py - h / 2), w, h).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; return n / (d.length / 4); };
  return { lum, px: (a, b, q) => { v.set(a, b, q).project(cam); return [((v.x + 1) / 2) * el.width, ((1 - v.y) / 2) * el.height]; } };
}
/** the client point of bench b's marker on the open map */
const markerAt = (ui, b) => { const c = ui.mapCard, r = c.cv.getBoundingClientRect(), k = r.width / c.cw; return [r.left + r.width / 2 + b.x * c.sc * k, r.top + r.height / 2 + b.z * c.sc * k]; };
/** what the game said meanwhile */
function heard(game, fn) {
  const out = [], toast = game.ui.toast;
  game.ui.toast = function (m, ...r) { out.push(String(m)); return toast.call(this, m, ...r); };
  try { fn(); } finally { game.ui.toast = toast; }
  return out;
}
const both = (S) => { S.travel['bench:sandbox:b1'] = S.travel['bench:sandbox:b2'] = true; };
function openMap(t) { t.press('map'); t.frames(2); return t.ui.mapCard; }
/** a click on the map where bench b is drawn */
function clickBench(ui, b) {
  const [clientX, clientY] = markerAt(ui, b);
  ui.mapCard.cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX, clientY }));
}
const bar = (ui) => ui.mapEl.querySelector('.mbar'), travelBtn = (ui) => ui.mapEl.querySelector('[data-travel]');
const tabs = (ui) => [...ui.mapEl.querySelectorAll('.mtab')].map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')).join(' · ');
const said = (ui) => ui.mapEl.querySelector('.ccap').textContent;
function key(t, code) { for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true })); t.frames(2); }
/** Pip travelled: on his feet in front of b, facing its way, the look too, on ground he can walk on */
function arrived(t, b, msg) {
  const { game, pl } = t, W = game.world, f = benchFront(W, b);
  const n = till(t, () => !game.trans && !game.travel.going, 180);
  t.ok(n >= 0, msg + ': the fade ended');
  t.ok(dist(pl.pos, f) < 0.05 && W.walkable(pl.pos.x, pl.pos.z), msg + ': in front of ' + b.name, [pl.pos.x, pl.pos.z, f]);
  t.ok(Math.abs(angDiff(pl.facing, b.facing)) < 0.02 && Math.abs(angDiff(t.view.yaw, b.facing)) < 0.02, msg + ': facing its way', [pl.facing, t.view.yaw, b.facing]);
  t.ok(pl.state === 'normal' && !game.ui.menu && game.playing, msg + ': free to go', [pl.state, game.ui.menu]);
  return n;
}

export default function register(suite) {
  suite('travel', [
    ...aheadTests,   // S-087b (its first test wants a page that has never been to Duskwick)
    ['Use on a bench: Pip sits, hearts full, potions kept, the bench marked with its toast once, the wake spot and the save; Esc gets him up on his feet', async (t) => {
      const { game, ui, pl } = t, { S, b1, T } = await sandbox(t), W = game.world;
      S.hp = 1;
      let label;
      const first = heard(game, () => { label = sitDown(t, b1); });
      t.eq(label, 'Sit · Bench', 'the prompt');
      t.eq(ui.menu, 'bench', 'the seated card');
      t.ok(pl.state === 'sit' && dist(pl.pos, b1) < SIT.edge + 0.02 && Math.abs(angDiff(pl.facing, b1.facing)) < 0.01, 'Pip is on the seat, looking its way', [pl.state, pl.pos.x, pl.pos.z]);
      t.near(t.view.yaw, b1.facing, 0.01, 'and so does the first-person look');
      t.near(t.view.eye.y - pl.pos.y, 0.88 - SIT.eye, 0.03, 'the eye 0.3 m lower');
      t.eq([S.hp, S.potions].join(), [S.maxHp, 1].join(), 'full hearts, the potion still in his satchel');
      t.ok(S.travel['bench:sandbox:b1'] === true && S.flags['wake:sandbox'] === 1, 'marked, and his wake spot', [S.travel, S.flags['wake:sandbox']]);
      t.eq(first.filter((m) => /Bench found/.test(m)).join(), '✿ Bench found: West Bench', 'its toast');
      const ev = t.events(EV.BENCH);
      t.ok(ev.length === 1 && ev[0].first && ev[0].id === 'b1' && ev[0].realm === 'sandbox', 'EV.BENCH, the first time', ev);
      const saved = store.get(SAVE_KEY), f = benchFront(W, b1);
      t.ok(saved.travel['bench:sandbox:b1'] && saved.hp === S.maxHp && saved.flags['wake:sandbox'] === 1 && dist({ x: saved.px, z: saved.pz }, f) < 0.01, 'saved, standing in front of it', [saved.px, saved.pz]);
      const tod = S.tod, eye = t.view.eye.y;
      t.frames(60);
      t.eq(S.tod, tod, 'the world waits while the card is open');
      key(t, 'Escape');
      t.eq(ui.menu, null, 'Esc closes the card (and opens no pause)');
      t.ok(till(t, () => pl.state === 'normal', 60) > 0 && dist(pl.pos, f) < 0.05 && W.walkable(pl.pos.x, pl.pos.z), 'and Pip is up in front of the bench', [pl.pos.x, pl.pos.z]);
      t.frames(40);
      t.ok(t.view.eye.y > eye + SIT.eye - 0.05 && !T.seat && pl.swordPivot.visible, 'the eye back up, nothing left of the sit', [t.view.eye.y, eye]);
      const p0 = pl.pos.clone();
      t.move(0, 1); t.frames(30); t.move(0, 0);
      t.ok(dist(pl.pos, p0) > 1, 'he walks off');
      const again = heard(game, () => sitDown(t, b1));
      t.ok(ui.menu === 'bench' && !again.some((m) => /Bench found/.test(m)) && !t.events(EV.BENCH).at(-1).first, 'a second Sit marks nothing', again);
    }],
    ['third person: Pip is seen sitting, from in front; getting up brings the camera round behind him', async (t) => {
      const { game, D, pl, view } = t, { b1 } = await sandbox(t);
      D.setView('tp', { instant: true }); t.frames(5);
      sitDown(t, b1);
      t.frames(2);
      const c = game.camera.position, ahead = (c.x - b1.x) * Math.sin(b1.facing) + (c.z - b1.z) * Math.cos(b1.facing);
      t.ok(ahead > 0.8, 'the camera looks back at him', ahead);
      t.ok(!pl.swordPivot.visible, 'the sword put away');
      const on = onStone(t, b1);
      t.ok(on.deep < 0.045 && Math.abs(on.base - BENCH.seat) < 0.06, 'he sits on the stone, not in it', on);
      t.eq(on.fist, 0, 'his sword arm clear of it');
      t.ok(on.boots < BENCH.seat, 'his boots over its edge', on);
      if (pl.rig) t.ok(pl.rig.legL.rotation.x < -1.2, 'his legs in front of him', pl.rig.legL.rotation.x);
      t.press('pause');
      let near = 9; for (let i = 0; i < 60; i++) { t.frames(1); near = Math.min(near, view.armLen); }
      t.ok(near > 1.8, 'on its way round the camera never runs into the bench', near);
      t.ok(pl.state === 'normal' && Math.abs(angDiff(view.yaw, b1.facing)) < 0.1 && pl.swordPivot.visible, 'up, the camera behind him', [pl.state, view.yaw]);
      const over = () => { const q = game.camera.position; return [+((q.x - b1.x) * Math.sin(b1.facing) + (q.z - b1.z) * Math.cos(b1.facing)).toFixed(2), +(q.y - pl.pos.y).toFixed(2), +view.armLen.toFixed(2)]; };
      t.ok(over()[1] > 1.5 && over()[2] > 2, 'and over the bench, not in it', over());
      t.game.travel.go(t.game.travel.menu()[0]); till(t, () => !game.trans && !t.game.travel.going, 180); t.frames(5);
      t.ok(over()[1] > 1.5 && over()[2] > 2, 'the same after a trip', over());
      // from the seat itself
      both(t.game.S); sitDown(t, b1); t.frames(5);
      t.ok(!pl.swordPivot.visible && t.game.travel.go(t.game.travel.menu()[1]), '(off to b2 from the seat)');
      till(t, () => !game.trans && !t.game.travel.going, 180); t.frames(5);
      t.ok(pl.swordPivot.visible && Math.abs(pl.inner.position.y + 0.45) < 0.02, 'a trip from the seat: his sword is back in his hand, his feet on the ground', [pl.swordPivot.visible, pl.inner.position.y]);
      t.ok(over()[2] > 2, 'and he is on screen', view.armLen);
      // the Lantern on his belt goes up with him
      const S = t.game.S, hangs = () => D.lantern().held;
      D.give('lantern'); S.flags.equip = 1; D.setTime(12); t.frames(40);
      const y0 = hangs()[1];
      sitDown(t, b1); t.frames(2);
      t.near(hangs()[1] - y0, SIT.pose[pl.glb ? 'painted' : 'built'].hip * -1 + BENCH.seat, 0.05, 'the Lantern hangs from his belt on the seat too');
      t.game.ui.closeMenu(true); t.frames(90);
      t.near(hangs()[1], y0, 0.01, 'and where it was once he is up');
      delete S.items.lantern; delete S.flags.equip; delete S.abilities.lantern; t.frames(2);
      D.setView('fp', { instant: true });
    }],
    ['the view key under the fades and as he gets up: each camera gets its own look at him, never the bench\'s back', async (t) => {
      const { game, D, view, pl } = t, { S, b1, b2, T } = await sandbox(t), was = t.settings.get('view');
      both(S);
      const off = (yaw) => Math.abs(angDiff(view.yaw, yaw)), seat = (b, tp) => b.facing + (tp ? Math.PI - SIT.tpYaw : 0);
      const at = (b) => { const f = benchFront(game.world, b); D.teleport(f.x + Math.sin(b.facing) * 0.5, f.z + Math.cos(b.facing) * 0.5, b.facing + Math.PI, -0.1); t.frames(20); };
      try {
        for (const from of ['fp', 'tp']) for (const wait of [4, 18]) {   // (in the first half of the fade, and in the second)
          D.setView(from, { instant: true }); at(b1);
          t.press('interact'); t.frames(wait); t.press('view'); t.frames(1);
          const to = from === 'fp' ? 'tp' : 'fp', name = `${from} → ${to}, ${wait} frames in`;
          t.ok(till(t, () => game.ui.menu === 'bench', 60) >= 0 && view.mode === to, name + ': seated, the other camera', view.mode);
          t.frames(30);
          t.ok(off(seat(b1, to === 'tp')) < 0.02, name + ': its own look', [view.yaw, b1.facing]);
          if (to === 'tp') t.ok(view.armLen > 1.8, name + ': he is on screen', view.armLen);
          // the same again as he gets up
          game.ui.closeMenu(true); t.frames(8); t.press('view'); t.frames(1);
          till(t, () => pl.state === 'normal', 60); t.frames(60);
          t.ok(view.mode === from && off(b1.facing) < 0.05, name + ', back while he gets up: his way', [view.mode, view.yaw, b1.facing]);
          if (from === 'tp') t.ok(view.armLen > 2, name + ', back while he gets up: he is on screen', view.armLen);
        }
        // under the second half of a trip's leaves
        D.setView('fp', { instant: true }); T.go(T.menu().find((r) => r.id === 'b2')); t.frames(45); t.press('view'); till(t, () => !game.trans && !T.going, 180); t.frames(20);
        t.ok(view.mode === 'tp' && off(b2.facing) < 0.02 && view.armLen > 2, 'a trip: he is on screen', [view.mode, view.yaw, view.armLen]);
      } finally { t.settings.set('view', was); D.setView('fp', { instant: true }); t.frames(2); }
    }],
    ['the seated card gives him time: it opens on Get up, and tapping Use to sit down never sends him anywhere', async (t) => {
      const { game, ui, pl } = t, { S, b1, T } = await sandbox(t), card = ui.benchCard;
      both(S);
      for (const every of [3, 9]) {   // (E about 20 and 7 times a second)
        const f = benchFront(game.world, b1);
        t.D.teleport(f.x + Math.sin(b1.facing) * 0.5, f.z + Math.cos(b1.facing) * 0.5, b1.facing + Math.PI, -0.1); t.frames(20);
        let sat = 0, early = false, open = 0;
        for (let i = 0; i < 180; i++) {
          if (i % every === 0) t.press('interact');
          t.frames(1);
          open = ui.menu === 'bench' ? open + 1 : 0;
          if (open === 1) sat++;
          if (sat && !open && pl.state === 'sit' && card.t < GRACE) early = true;
          if (T.going) break;
        }
        t.ok(sat > 0 && !T.going && dist(pl.pos, b1) < 3, `every ${every} frames: he sat, and is still here`, [sat, T.going && T.going.id, pl.pos.x]);
        t.ok(!early, `every ${every} frames: the card is there for ${GRACE} s at least`);
        if (ui.menu === 'bench') ui.closeMenu(true); t.frames(60);
        if (ui.menu === 'bench') ui.closeMenu(true); till(t, () => pl.state === 'normal' && !T.seat && !game.trans, 120); await t.wait(130);
      }
      sitDown(t, b1);
      const mark = () => card.list.btns[card.list.sel].textContent;
      t.eq(mark(), 'Get up', 'chosen as it opens');
      card.el.querySelectorAll('.brow')[1].click(); t.frames(1);
      t.ok(!T.going && ui.menu === 'bench', 'nor does a click at once go anywhere');
      rested(t); card.el.querySelectorAll('.brow')[1].click(); t.frames(1);
      t.eq(T.going && T.going.id, 'b2', 'one after a moment does');
      arrived(t, game.world.waystones[1], 'then');
    }],
    ['the seated card: this bench and the others; a row travels in a second of leaves, no realm swap, saved', async (t) => {
      const { game, ui } = t, { S, W, b1, b2, T } = await sandbox(t), card = ui.benchCard, jetty = W.spawns.jetty;
      delete W.spawns.jetty;   // (as in a land without one: every other lists it, S-081)
      sitDown(t, b1);
      const rows = () => [...card.el.querySelectorAll('.brow')].map((b) => b.querySelector('span:not(.ico):not(.ifb)').textContent + (b.disabled ? '!' : ''));
      t.eq(rows().join(), 'Sandbox · West Bench!', 'alone: only where he is');
      t.ok(/Find another bench/.test(card.no.textContent), 'and what to do about it', card.no.textContent);
      rested(t); card.input({ ...t.input, menuNav: () => 0, menuPressed: (a) => a === 'interact', cancel: () => false, held: () => false }, 1 / 60); t.frames(1);
      t.ok(!ui.menu, 'the chosen button gets up'); t.frames(40); W.spawns.jetty = jetty;
      sitDown(t, b2);
      t.eq(rows().join(), 'Sandbox · West Bench,Sandbox · East Bench!,The jetty', 'both, in order, and the jetty');
      const swaps = t.events(EV.REALM).length, hp = (S.hp = 3);
      let leafy = 0, frames = 0;
      rested(t); key(t, 'ArrowDown'); t.press('interact'); t.frames(1);   // (down from the last button: the first row)
      t.ok(T.going && T.going.id === 'b1' && !ui.menu, 'E on the row goes', T.going);
      const pl = t.pl;
      t.eq(pl.state, 'sit', 'still seated as the leaves come in');
      while ((game.trans || T.going) && frames < 120) { if (ui.fadeEl.classList.contains('leafy') && ui.fadeEl.children.length > 10) leafy++; t.frames(1); frames++; }
      t.ok(leafy > 50 && Math.abs(frames / 60 - TRAVEL_T) < 0.08, 'one second of leaves', [leafy, frames]);
      arrived(t, b1, 'from the card');
      t.ok(!ui.fadeEl.classList.contains('leafy') && !ui.fadeEl.children.length, 'the leaves are gone (the next fade is the plain one)');
      t.ok(game.world === W && t.events(EV.REALM).length === swaps && game.S.hp === hp, 'no realm swap, no hearts');
      t.ok(dist({ x: store.get(SAVE_KEY).px, z: store.get(SAVE_KEY).pz }, benchFront(W, b1)) < 0.05, 'saved where he stands');
      t.eq(T.seat, null, 'and he sits nowhere');
    }],
    ['a save on the seat Continues on his feet in front of the bench; Save & Quit and a new session leave nothing of a sit or a trip', async (t) => {
      const { game, D, ui, pl } = t, { b1, b2, T } = await sandbox(t);
      sitDown(t, b1);
      window.dispatchEvent(new Event('beforeunload'));
      const saved = store.get(SAVE_KEY), settle = () => till(t, () => !game.realms.busy && !game.trans && game.state === 'play', 1) >= 0;
      D.loadSave(saved);
      for (let i = 0; i < 900 && !settle(); i++) { await t.wait(2); t.frames(1); }
      t.eq(game.realms.id, 'sandbox', 'in the sandbox');
      t.ok(dist(pl.pos, benchFront(game.world, b1)) < 0.1 && pl.state === 'normal' && Math.abs(angDiff(t.view.yaw, b1.facing)) < 0.05, 'standing in front of the bench', [pl.pos.x, pl.pos.z, pl.state]);
      t.ok(!T.seat && !ui.menu && t.view.eye.y - pl.pos.y > 0.8, 'not sitting', [T.seat && T.seat.b.id, ui.menu, t.view.eye.y - pl.pos.y, T.low]);
      // cut off mid-trip: the title, then the session again
      both(game.S);
      t.ok(T.go(T.menu().find((r) => r.id === 'b2')), 'off to b2'); t.frames(5);
      game.saveAndQuit(); for (let i = 0; i < 200 && game.state === 'play'; i++) t.frames(1);
      t.ok(game.state === 'title' && !T.going && !T.seat && !ui.fadeEl.classList.contains('leafy'), 'the title: no trip, no leaves', [game.state, T.going]);
      game.continueGame();
      for (let i = 0; i < 900 && !settle(); i++) { await t.wait(2); t.frames(1); }
      t.frames(10);
      t.ok(pl.state === 'normal' && game.playing && dist(pl.pos, b2) > 5, 'Continue: where he was, free to go', [pl.state, pl.pos.x]);
    }],
    ['dizzy: he wakes at the last bench he sat on, full hearts; at home by the Great Tree', async (t) => {
      const { game, D, pl } = t, { S, b1, b2 } = await sandbox(t);
      const down = () => heard(game, () => { S.hp = 0; game.playerDown(); till(t, () => pl.state !== 'dizzy' && !game.trans, 480); });
      for (const b of [b1, b2]) { sitDown(t, b); t.press('pause'); t.frames(50); }
      D.teleport(0, -20, 0, 0); t.frames(2);
      const line = down();
      t.ok(dist(pl.pos, benchFront(game.world, b2)) < 0.05 && S.hp === S.maxHp, 'by the East Bench, full hearts', [pl.pos.x, pl.pos.z, S.hp]);
      t.ok(line.includes('Pip woke up by the bench.'), 'its line', line);
      // in third person the stone is at his back: he is on screen all the same, from the first
      D.setView('tp', { instant: true });
      for (const n of [1, 2]) {
        S.flags['wake:sandbox'] = n; D.teleport(3 - n * 4, -14, n, 0.2); t.frames(5);
        down(); const arms = []; for (let i = 0; i < 90; i++) { t.frames(1); arms.push(t.view.armLen); }
        t.ok(Math.min(...arms) > 2 && t.view.bodyFade === 1, `third person, bench ${n}: the camera over the bench, Pip in the picture`, [Math.min(...arms), arms.at(-1), t.view.pitch]);
      }
      D.setView('fp', { instant: true });
      await D.realm('home');
      S.flags['wake:home'] = 1;   // (nothing sets it)
      D.teleport(4, -50, 0, 0); t.frames(2);
      const home = down();
      delete S.flags['wake:home'];
      t.ok(dist(pl.pos, game.world.spawn) < 0.05 && home.includes('Pip woke up by the Great Tree.'), 'home: by the Tree, as ever', [pl.pos.x, pl.pos.z, home]);
    }],
    ['the map card: a found bench is on This land; a click, the pad or the keyboard chooses it and travels', async (t) => {
      const { game, ui, D, input } = t, { S, b1, b2, T } = await sandbox(t);
      S.travel['bench:sandbox:b1'] = true;
      D.teleport(6, 12, 0, 0); t.frames(2);
      const c = openMap(t);
      t.eq(ui.mapEl.querySelector('h2').textContent, 'Sandbox', 'the land\'s own name');
      t.eq(c.ctx.benches.map((b) => b.id + ' ' + b.name).join(), 'b1 Sandbox · West Bench', 'the found one only');
      t.ok(/Bench/.test(ui.mapEl.querySelector('.legend').textContent) && !visible(bar(ui)), 'the legend names it; nothing chosen yet');
      clickBench(ui, b2); t.frames(1);
      t.ok(!c.sel && game.world.waypoint, 'a bench not found is not there: the click drops the marker');
      delete game.world.waypoint;
      clickBench(ui, b1); t.frames(1);
      t.ok(c.sel && c.sel.id === 'b1' && !game.world.waypoint && visible(bar(ui)) && /West Bench/.test(bar(ui).textContent) && !travelBtn(ui).disabled, 'b1 chosen: its name and Travel', bar(ui).textContent);
      travelBtn(ui).click(); t.frames(1);
      arrived(t, b1, 'by click');
      // the pad: A puts the cursor on Pip, the stick carries it, A chooses, A again goes
      both(S); T.game.ui.markersDirty = true;
      const drive = (dev, ok, aim) => {
        input.setDevice(dev);
        openMap(t);
        ok(); t.ok(c.cursor && dist(c.cursor, t.pl.pos) < 0.01, dev + ': the cursor starts on Pip');
        for (let i = 0; i < 400 && c.benchAt(c.cursor.x, c.cursor.z)?.id !== aim.id; i++) { const dx = aim.x - c.cursor.x, dz = aim.z - c.cursor.z, l = Math.hypot(dx, dz) || 1; D.move(dx / l, -dz / l); t.frames(1); }
        D.move(0, 0); t.frames(1);
        ok(); t.eq(c.sel && c.sel.id, aim.id, dev + ': the first press chooses');
        ok(); t.ok(T.going, dev + ': the second goes');
        arrived(t, aim, dev);
      };
      const was = input.lastDevice;
      drive('pad', () => { D.press('jump', 0); t.frames(1); }, b2);
      drive('keyboard', () => { t.press('interact'); t.frames(1); }, b1);
      openMap(t); clickBench(ui, b2); c.nudge(1, 0, 0.5); t.frames(1);
      t.ok(!c.sel && !visible(bar(ui)), 'the cursor leaving a bench lets go of it');
      ui.closeMenu(true); input.setDevice(was); t.frames(1);
    }],
    ['Travel is refused, with its line: an enemy near, mid-hop, indoors; and allowed again', async (t) => {
      const { game, ui, D, pl } = t, { S, b1, T } = await sandbox(t);
      both(S);
      D.freezeAI(true);
      const line = () => { openMap(t); clickBench(ui, b1); t.frames(1); const o = [travelBtn(ui).disabled, bar(ui).querySelector('small').textContent].join(); const go = T.go(T.menu()[0]); ui.closeMenu(true); t.frames(2); return go ? 'WENT' : o; };
      D.teleport(0, 12, 0, 0); t.frames(2);
      D.spawn('slime', 10, 0); t.frames(2);
      t.eq(line(), 'true,Not while something\'s chasing you.', 'an enemy 10 m away');
      t.ok(dist(pl.pos, { x: 0, z: 12 }) < 0.5, 'Pip stays');
      t.clearEnemies(); D.spawn('slime', 16, 0); D.last.noticed = true; t.frames(2);
      t.eq(line(), 'true,Not while something\'s chasing you.', 'one 16 m away that is after him');
      D.last.noticed = false; openMap(t); clickBench(ui, b1); t.frames(1);
      t.eq([travelBtn(ui).disabled, bar(ui).querySelector('small').textContent].join(), 'false,', 'the same one, minding its own business');
      ui.closeMenu(true); t.frames(2);
      t.clearEnemies(); t.frames(1);
      await t.wait(130);   // (a press this soon after a card is the card's)
      t.press('jump'); t.frames(6);
      t.ok(!pl.grounded, 'in the air');
      t.eq(line(), 'true,Not in the middle of a hop.', 'mid-hop');
      till(t, () => pl.grounded, 90); t.frames(2);
      sitDown(t, b1);
      D.spawn('slime', 5, 0); ui.closeMenu(true); t.frames(40); sitDown(t, b1);
      const row = ui.benchCard.el.querySelectorAll('.brow')[1];
      t.ok(row.disabled && /chasing/.test(ui.benchCard.no.textContent), 'the seated card says so too', ui.benchCard.no.textContent);
      ui.closeMenu(true); t.clearEnemies(); t.frames(40);
      openMap(t); clickBench(ui, b1); t.frames(1);
      t.ok(!travelBtn(ui).disabled && bar(ui).querySelector('small').textContent === '', 'free again: Travel');
      ui.closeMenu(true); t.frames(1);
      await D.realm('sandbox_cottage'); t.frames(2);
      t.eq(D.travel.state().block, 'indoors', 'not from indoors');
      openMap(t); t.ok(!visible(bar(ui)) && !ui.mapCard.ctx.benches.length, 'a house has none on its map');
      ui.closeMenu(true); t.frames(1);
    }],
    ['the tabs: no World before the jetty; then Q / E, LB / RB, click and tap; Field Notes comes back to the tab it left', async (t) => {
      const { ui, D, input } = t, { S } = await sandbox(t), was = input.lastDevice;
      try {
        openMap(t);
        t.eq(tabs(ui), 'Map* · Field Notes', 'nobody has a chart yet: the card as shipped');
        key(t, 'KeyQ'); t.eq(ui.mapTab, 'land', 'Q finds none');
        ui.closeMenu(true); t.frames(1);
        S.flags.jettyOpen = true;
        openMap(t);
        t.eq(tabs(ui), 'World · This land* · Field Notes', 'the strip');
        const frame = (c) => visible(ui.mapEl.querySelector(c));
        t.ok(frame('.mframe') && !frame('.cframe'), 'the land');
        key(t, 'KeyQ'); t.ok(ui.mapTab === 'world' && frame('.cframe') && !frame('.mframe') && !frame('.legend'), 'Q: the chart alone', tabs(ui));
        key(t, 'KeyE'); t.ok(ui.mapTab === 'land' && frame('.mframe') && !t.game.world.waypoint, 'E: back, no marker dropped', tabs(ui));
        t.ok(ui.mapCard.cw > 100 && ui.mapCard.cv.width > 100, 'the map still has its size', ui.mapCard.cw);
        input.setDevice('pad');
        D.press('potion', 0); t.frames(2); t.eq(ui.mapTab, 'world', 'LB: the chart');
        D.press('potion', 0); t.frames(2); t.eq(ui.mapTab, 'world', 'and stays there');
        D.press('view', 0); t.frames(2); t.eq(ui.mapTab, 'land', 'RB: the land');
        D.press('view', 0); t.frames(2); t.eq(ui.menu, 'journal', 'RB again: Field Notes');
        D.press('dash', 0); t.frames(2); t.eq(ui.menu + ' ' + ui.mapTab, 'map land', 'B: back on it');
        input.setDevice('touch');
        ui.mapEl.querySelector('[data-mt="world"]').click(); t.frames(1); t.eq(tabs(ui), 'World* · This land · Field Notes', 'a tap');
        ui.mapEl.querySelector('[data-mt="journal"]').click(); t.frames(1); t.eq(ui.menu, 'journal', 'a tap on Field Notes');
        ui.closeMenu(); t.frames(1); t.eq(ui.menu + ' ' + ui.mapTab, 'map world', 'and back on the chart');
        ui.closeMenu(true); t.frames(1);
        openMap(t); t.eq(ui.mapTab, 'land', 'the map always opens on the land');
      } finally { input.setDevice(was); if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],
    ['the World tab: a sketch without the chart, the chart with it; hidden lands are fog and say why; arrows and clicks choose', async (t) => {
      const { ui } = t, { S } = await sandbox(t), F = S.flags, C = ui.chart;
      F.jettyOpen = true;   // (before chapter 7 is done: the fog has not lifted from Duskwick yet, S-091)
      openMap(t); key(t, 'KeyQ');
      const st = () => C.view.nodes.map((n) => n.id + ':' + n.state).join();
      t.eq([C.view.mode, st()].join(' '), 'sketch home:home,duskwick:fog', 'home and a fogged Duskwick');
      t.eq([ui.mapEl.querySelector('h2').textContent, said(ui)].join(' | '), 'The Wide Blue | Nell knows the way to Duskwick.', 'its caption');
      t.eq([C.ctx.here, C.sel, C.ground].join(), 'home,home,drawn', 'the sandbox belongs to home: Pip is there, on drawn parchment');
      const px = (n) => [...C.x.getImageData(Math.round(n.x * C.s * C.d), Math.round((n.y * C.s + C.s * 5) * C.d), 1, 1).data];
      const paper = [...C.x.getImageData(Math.round(C.cw * 0.3 * C.d), Math.round(C.ch * 0.3 * C.d), 1, 1).data];
      t.ok(C.view.nodes.every((n) => Math.abs(px(n)[0] - paper[0]) + Math.abs(px(n)[2] - paper[2]) > 25), 'both are drawn', [paper, C.view.nodes.map(px)]);
      key(t, 'ArrowDown');
      t.ok(C.sel === 'duskwick' && said(ui) === 'Duskwick · Nell won\'t risk the fog yet.', 'down: Duskwick, and why not', said(ui));
      key(t, 'ArrowDown'); t.eq(C.sel, 'duskwick', 'nothing further down');
      const world = t.game.world;
      key(t, 'Enter'); t.frames(5);
      t.ok(ui.menu === 'map' && t.game.world === world && !t.game.trans, 'nobody sails into the fog');
      ui.closeMenu(true); t.frames(1);
      for (const k of ['ch7', 'ch8', 'ch13', 'ch14']) F[k] = true;
      S.items.chart = 1;
      openMap(t); key(t, 'KeyQ');
      t.eq(C.view.mode + ' ' + C.view.nodes.length, 'chart 8', 'the chart with every listed land');
      t.ok(C.view.nodes.every((n) => n.state === (n.id === 'home' ? 'home' : REALMS[n.id] && !REALMS[n.id].hidden ? 'open' : 'fog')), 'every hidden one fog', st());
      if (t.G.assets.url('ui', 'ui_chart_world')) { for (let i = 0; i < 200 && C.ground !== 'art'; i++) await t.wait(25); t.eq(C.ground, 'art', 'painted'); } else t.eq(C.ground, 'drawn', 'the painting is not in this build: drawn');
      const go = C.node('threemills'), r = C.cv.getBoundingClientRect(), k = r.width / C.cw;
      C.cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: r.left + go.x * C.s * k + 6, clientY: r.top + go.y * C.s * k - 6 }));
      t.eq(C.sel + ' ' + said(ui), 'threemills Threemills · Nell won\'t risk the fog yet.', 'a click beside its middle');
      key(t, 'ArrowRight'); t.ok(C.sel !== 'threemills', 'and the arrows go on from there', C.sel);
      ui.closeMenu(true); t.frames(1);
      t.eq(C.ctx, null, 'a closed chart keeps no save');
      for (const f of ['ch8', 'ch13', 'ch14', 'ch7', 'jettyOpen']) delete F[f];
      delete S.items.chart;
    }],
    ['what the maps draw, read from their pixels: the painting, the fog over a land and off it, the banks over isles nobody has named, Driftholm in the clear, the ring of what is found, the benches', async (t) => {
      const { ui, D, game } = t, { S, b1 } = await sandbox(t), C = ui.chart, F = S.flags, had = { ...S.chests };
      const put = (state) => { for (const k of ['ch7', 'ch8', 'ch13', 'ch14', 'stone:bell', 'stone:kettle', 'stone:saltglass']) delete F[k]; Object.assign(F, state); };
      const show = (realms = REALMS) => C.open({ S, realms, here: 'home' });
      const box = (x, y, r = 3) => { const q = Math.round(r * C.d); return [...C.x.getImageData(Math.round(x * C.d) - q, Math.round(y * C.d) - q, 2 * q, 2 * q).data]; };   // (x, y: px of the chart)
      const mean = (d) => [0, 1, 2].map((c) => { let s = 0; for (let i = c; i < d.length; i += 4) s += d[i]; return Math.round(s / (d.length / 4)); });
      const diff = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
      const foggy = (c) => Math.min(...c) > 150 && Math.max(...c) - Math.min(...c) < 48;
      F.jettyOpen = true; S.items.chart = 1; put({ ch7: true, ch8: true });
      try {
        openMap(t); key(t, 'KeyQ');
        const painted = !!t.G.assets.url('ui', 'ui_chart_world');
        if (painted) for (let i = 0; i < 200 && C.ground !== 'art'; i++) await t.wait(25);
        await Promise.all(['icons_lands', 'icons_hud'].map((k) => sheetReady(k)));
        show();
        const node = (n) => { const q = C.node(n); return [q.x * C.s, q.y * C.s]; }, r = Math.max(9, 24 * C.s);
        const sea = mean(box(1040 * C.s, 330 * C.s));
        if (painted) t.ok(sea[2] > sea[0] + 30, 'the sea of the painting', sea); else t.ok(sea[0] > sea[2], 'parchment', sea);
        // fog lies on a land, and is gone once it opens
        const fogged = box(...node('threemills'), 5);
        t.ok(foggy(mean(fogged)), 'Threemills is under fog', mean(fogged));
        show({ ...REALMS, threemills: { id: 'threemills', kind: 'overworld', hidden: false } });
        t.eq(C.node('threemills').state, 'open', '(open)');
        t.ok(!foggy(mean(box(...node('threemills'), 5))) && diff(fogged, box(...node('threemills'), 5)) > 15, 'open, it is in the clear', mean(box(...node('threemills'), 5)));
        show();
        if (painted) {
          // isles nobody has spoken of yet: a bank over all of each, no name, nothing to pick
          t.eq(C.view.veiled.map((v) => v.id).join(), 'glassway,kettle,saltglass', 'three isles nobody has named');
          for (const { id, isle: [x, y, w, h] } of C.view.veiled) for (const [u, v] of [[0.5, 0.5], [0.25, 0.4], [0.75, 0.4], [0.3, 0.7], [0.7, 0.7]]) {
            const c = mean(box((x + u * w) * C.s, (y + v * h) * C.s)); t.ok(foggy(c), `${id}: hidden at ${u}, ${v}`, c);
          }
          const sel = C.sel, rc = C.cv.getBoundingClientRect(), hit = (x, y) => C.click({ clientX: rc.left + (x * C.s * rc.width) / C.cw, clientY: rc.top + (y * C.s * rc.height) / C.ch });
          hit(1350, 360); hit(1180, 120); t.eq(C.sel, sel, 'a click there picks nothing');
          t.ok(!C.labels.some((q) => ['kettle', 'glassway', 'saltglass', 'driftholm'].includes(q.id)), 'no names', C.labels.map((q) => q.id));
          // Driftholm: painted from the start, never fogged, with no name until the way up is there
          const isle = box(1165 * C.s, 135 * C.s, 4); t.ok(!foggy(mean(isle)), 'Driftholm floats in the clear', mean(isle));
          put({ ch7: true, ch8: true, ch13: true, ch14: true, 'stone:bell': 1, 'stone:kettle': 2, 'stone:saltglass': 3 }); show();
          t.ok(!C.node('driftholm') && diff(isle, box(1165 * C.s, 135 * C.s, 4)) < 1, 'with three Stair Stones too');
          t.eq(C.view.veiled.length, 0, 'and every isle has its name'); t.ok(foggy(mean(box(...node('kettle'), 5))), 'Kettle Isle under fog');
          put({ ch7: true, ch8: true });
        }
        // the ring round home: what is found, clockwise from the top; its source is the completion the pause menu shows
        const was = landProgress(S, 'home'), ringAt = (a) => { const [cx, cy] = node('home'); return mean(box(cx + Math.cos(a) * (r + 2.5), cy + Math.sin(a) * (r + 2.5), 1)); }, green = (c) => c[1] > c[0] + 12 && c[1] > c[2] + 60;
        C.sel = 'duskwick';
        const real = setLandProgress(() => 0.5); show();
        t.ok(green(ringAt(0.5)) && !green(ringAt(Math.PI - 0.5)), 'half found: half a ring', [ringAt(0.5), ringAt(Math.PI - 0.5)]);
        setLandProgress(() => 0); show(); t.ok(!green(ringAt(0.5)), 'nothing found: none', ringAt(0.5));
        setLandProgress(real);
        t.ok(was !== null, 'home has its share while its World is near', was);
        // a bench found on a land shows beside it; a root-gate on its other side
        const [hx, hy] = node('home'), q = Math.max(9, r * 0.85), right = () => box(hx + r + q + 4, hy - r * 0.8, 5), left = () => box(hx - r - q - 4, hy - r * 0.8, 5);
        const R0 = right(), L0 = left();
        S.travel['bench:home:b2'] = true; show(); t.ok(diff(R0, right()) > 20 && diff(L0, left()) < 1, 'its bench', [diff(R0, right()), diff(L0, left())]);
        S.travel['gate:home'] = true; show(); t.ok(diff(L0, left()) > 20, 'its root-gate', diff(L0, left()));
        ui.closeMenu(true); t.frames(1);
        // This land: the marker of a bench found there
        const M = ui.mapCard, spot = () => { const k = M.d, n = Math.round(8 * k); return [...M.x.getImageData(Math.round((M.cw / 2 + b1.x * M.sc) * k) - n, Math.round((M.cw / 2 + b1.z * M.sc) * k) - n, 2 * n, 2 * n).data]; };
        openMap(t); const bare = spot(); ui.closeMenu(true); t.frames(1);
        S.travel['bench:sandbox:b1'] = true; openMap(t); t.ok(diff(bare, spot()) > 20, 'the West Bench on the map once it is found', diff(bare, spot()));
        ui.closeMenu(true); t.frames(1);
        // at home: the ring's share is what the Field Notes' Completion tab says of the island (S-074), and grows with what is found
        await D.realm('home'); t.frames(2);
        const shown = () => { ui.openJournal('completion'); t.frames(2); const m = /(\d+)%/.exec(ui.journalEl.querySelector('.jcgroup[data-g="home"] .jcn').textContent); ui.closeMenu(true); t.frames(1); return m && +m[1]; }, whole = () => Math.floor(landProgress(S, 'home') * 100), p0 = landProgress(S, 'home');
        t.eq(whole(), shown(), 'the share is the Completion tab\'s own percentage');
        for (const c of game.world.chests) S.chests[c.id] = true;
        t.ok(landProgress(S, 'home') > p0 && whole() === shown(), 'and grows with it', [p0, landProgress(S, 'home')]);
      } finally {
        S.chests = had; put({}); delete F.jettyOpen; delete S.items.chart; S.travel = {}; if (ui.menu) ui.closeMenu(true); t.frames(1);
      }
    }],
    ['the map card\'s hints: every key is a key cap, and none is there twice', async (t) => {
      const { ui, input } = t, { S } = await sandbox(t), was = input.lastDevice;
      S.flags.jettyOpen = true;
      try {
        for (const dev of ['keyboard', 'pad', 'touch']) {
          input.setDevice(dev); openMap(t);
          for (const tab of ['land', 'world']) {
            ui.setMapTab(tab); t.frames(1);
            const el = ui.mapEl.querySelector('.mhint'), caps = [...el.querySelectorAll('kbd')].map((k) => k.textContent), plain = el.cloneNode(true); plain.querySelectorAll('kbd').forEach((k) => k.remove());
            t.eq(new Set(caps).size, caps.length, `${dev}, ${tab}: no key twice (${caps.join(' ')})`);
            t.ok(!/\b[A-Z]\b|\{/.test(plain.textContent), `${dev}, ${tab}: no key as a bare letter`, el.textContent);
            t.eq(caps.length, dev === 'touch' ? 0 : dev === 'pad' ? (tab === 'land' ? 5 : 3) : 2, `${dev}, ${tab}: its keys`);
          }
          ui.closeMenu(true); t.frames(1);
        }
      } finally { delete S.flags.jettyOpen; input.setDevice(was); if (ui.menu) ui.closeMenu(true); t.frames(1); }
    }],
    ['getting up works from every way the card can close, and an interrupted sit leaves nothing; no module error', async (t) => {
      const { game, ui, D, pl } = t, { b1, T } = await sandbox(t), n0 = [...game.modErrs.values()].reduce((a, b) => a + b, 0);
      const up = (how) => { t.ok(till(t, () => pl.state === 'normal' && !T.seat, 60) >= 0 && dist(pl.pos, benchFront(game.world, b1)) < 0.05, how + ': up', [pl.state, pl.pos.x]); };
      sitDown(t, b1); t.press('map'); t.frames(1); t.eq(ui.menu, null, 'the map key closes it'); up('map key');
      sitDown(t, b1); rested(t); ui.benchCard.el.querySelector('.bup').click(); t.frames(1); up('Get up');
      sitDown(t, b1); { const o = ui.benchCard.el; o.shownAt = 0; for (const type of ['pointerdown', 'click']) o.dispatchEvent(new MouseEvent(type, { bubbles: true })); } t.frames(1); up('a click beside the card');
      sitDown(t, b1); ui.benchCard.card.dispatchEvent(new MouseEvent('click', { bubbles: true })); t.frames(1); t.eq(ui.menu, 'bench', 'a click on the card is not one');
      await D.realm('home'); // refused: a card is open
      t.eq(game.realms.id, 'sandbox', 'no realm swap from under the card');
      game.realms.homeNow(); t.frames(2);
      t.ok(pl.state === 'normal' && !T.seat && !T.low, 'home at once: he is on his feet', [pl.state, T.seat]);
      if (ui.menu) ui.closeMenu(true); t.frames(2);
      await D.realm('sandbox', 'centre'); t.frames(2);
      t.eq(game.world.interact.filter((o) => o.kind === 'bench').length, 2, 'still two benches');
      // a last heart lost under the fade to the seat: he is dizzy, not seated
      const b = game.world.waystones[1];
      T.sit(b); t.frames(3); game.S.hp = 0; game.playerDown(); t.frames(30);
      t.ok(!T.seat && ui.menu !== 'bench', 'dizzy on the way down: no seat, no card', [T.seat, ui.menu]);
      till(t, () => pl.state === 'normal' && !game.trans, 400);
      t.eq([...game.modErrs.values()].reduce((a, q) => a + q, 0), n0, 'no module error');
    }],
    ['home: each of the five benches heals, saves and is marked once, faces its view and lets him up; the card and the map have the Great Tree; from bench to bench', async (t) => {
      const { game, ui, pl, D } = t, S = game.S, W = game.world, T = game.travel, calm = () => { t.clearEnemies(); game.spawnT = 60; };   // (critters live out there)
      S.travel = {}; delete S.flags['wake:home'];
      t.eq(W.waystones.map((b) => b.name).join(), 'Shellby\'s Bench,Woods Bench,Peaks Bench,Shores Bench,Meadow Bench', 'the five');
      for (const [i, b] of W.waystones.entries()) {
        calm(); S.hp = 1;
        let label;
        const said1 = heard(game, () => { label = sitDown(t, b); });
        t.eq(label, 'Sit · Bench', b.id + ': the prompt');
        t.eq([ui.menu, pl.state, S.hp, S.travel['bench:home:' + b.id]].join(), ['bench', 'sit', S.maxHp, true].join(), b.id + ': seated, healed, marked');
        t.eq(said1.filter((m) => /Bench found/.test(m)).join(), '✿ Bench found: ' + b.name, b.id + ': its toast');
        t.ok(!!store.get(SAVE_KEY).travel['bench:home:' + b.id], b.id + ': saved');
        const rows = [...ui.benchCard.el.querySelectorAll('.brow')].map((q) => q.querySelector('span:not(.ico):not(.ifb)').textContent);
        t.ok(rows.length === i + 2 && rows[i].endsWith(' · ' + b.name) && rows.at(-1) === 'The Great Tree', b.id + ': the card lists what he has found, then the Tree', rows);
        t.near(t.view.yaw, b.facing, 0.01, b.id + ': looking its way');
        ui.closeMenu(true);
        t.ok(till(t, () => pl.state === 'normal', 60) > 0 && dist(pl.pos, benchFront(W, b)) < 0.05 && dist(pl.pos, W.spawns['bench_' + b.id.slice(1)]) < 0.05, b.id + ': up in front of it', [pl.pos.x, pl.pos.z]);
        t.frames(30);
        const p0 = pl.pos.clone(); t.move(0, 1); t.frames(25); t.move(0, 0); t.frames(5);
        t.ok(dist(pl.pos, p0) > 0.8, b.id + ': and off he walks', dist(pl.pos, p0));
      }
      t.eq(S.flags['wake:home'], undefined, 'home still wakes him by the Tree');
      calm(); const again = heard(game, () => sitDown(t, W.waystones[0])); t.ok(!again.some((m) => /Bench found/.test(m)), 'found once only', again);
      const swaps = t.events(EV.REALM).length;
      rested(t); ui.benchCard.el.querySelectorAll('.brow')[4].click(); t.frames(1);
      arrived(t, W.waystones[4], 'b1 to b5');
      calm(); openMap(t); t.eq(ui.mapCard.ctx.benches.length, 5, 'all five on the map'); clickBench(ui, W.waystones[2]); t.frames(1);
      t.ok(!travelBtn(ui).disabled, 'Travel is offered', bar(ui).textContent);
      travelBtn(ui).click(); t.frames(1);
      arrived(t, W.waystones[2], 'b5 to b3, from the map');
      calm(); sitDown(t, W.waystones[2]); rested(t); [...ui.benchCard.el.querySelectorAll('.brow')].at(-1).click(); till(t, () => !game.trans && !T.going, 180);
      t.ok(dist(pl.pos, W.spawns.tree) < 0.3 && t.events(EV.REALM).length === swaps, 'and to the Great Tree, all without a realm swap', [pl.pos.x, pl.pos.z]);
      D.teleport(W.spawn.x, W.spawn.z, Math.PI, 0);
    }],
    ['home, creatures about: out on the island there is nearly always one 15-24 m off, and he travels all the same; not with one after him', async (t) => {
      const { game, ui, D } = t, S = game.S, W = game.world, T = game.travel;
      for (const b of W.waystones) S.travel['bench:home:' + b.id] = true;
      const rows = () => [...ui.benchCard.el.querySelectorAll('.brow:not(.here)')], about = () => game.enemies.filter((e) => e.alive && !e.removed && dist(e.pos, t.pl.pos) < 24);
      for (const [i, b] of W.waystones.entries()) {
        if (!i) continue;   // (the village has none)
        t.clearEnemies(); D.teleport(benchFront(W, b).x, benchFront(W, b).z, b.facing, 0); t.frames(2);
        for (const [d, a] of [[17, 40], [19, -70], [22, 150]]) D.spawn('slime', d, a);
        game.spawnT = 0;    // (and the game's own come too)
        sitDown(t, b);
        t.ok(ui.menu === 'bench' && about().length >= 3 && !about().some((e) => e.noticed), b.id + ': (seated, creatures about, none of them roused)', about().map((e) => [e.type, dist(e.pos, t.pl.pos), e.noticed]));
        t.ok(rows().length === 5 && rows().every((r) => !r.disabled) && ui.benchCard.no.textContent === '', b.id + ': every row is open', ui.benchCard.no.textContent);
        if (i === 1) { rested(t); rows()[0].click(); t.frames(1); t.ok(T.going, b.id + ': and he goes'); arrived(t, W.waystones[0], 'past them'); continue; }
        ui.closeMenu(true); till(t, () => t.pl.state === 'normal', 60); await t.wait(130);
      }
      // one that has seen him comes after him, and then it is refused
      const b = W.waystones[1];
      t.clearEnemies(); game.spawnT = 60; D.teleport(benchFront(W, b).x, benchFront(W, b).z, b.facing, 0); t.frames(2);
      D.spawn('slime', 12, 40); till(t, () => D.last.noticed, 30); t.ok(D.last.noticed, '(it saw him)');
      T.sit(b); till(t, () => ui.menu === 'bench', 60);
      t.ok(rows().length === 5 && rows().every((r) => r.disabled) && /chasing/.test(ui.benchCard.no.textContent), 'chased: no row, and why', [ui.menu, ui.benchCard.no.textContent]);
      ui.closeMenu(true); t.clearEnemies(); t.frames(40);
    }],
    ['home, third person: on each of the five benches he sits on the stone, whatever the ground before it', async (t) => {
      const { game, ui, D } = t, W = game.world;
      D.setView('tp', { instant: true });
      try {
        for (const b of W.waystones) {
          t.clearEnemies(); game.spawnT = 60; sitDown(t, b); t.frames(2);
          const on = onStone(t, b);
          t.ok(ui.menu === 'bench' && on.base > BENCH.seat - 0.06 && on.base < BENCH.seat + 0.06 && on.deep < 0.045 && on.fist === 0, b.id + ': on it, not in it', on);
          ui.closeMenu(true); t.frames(60);
        }
      } finally { D.setView('fp', { instant: true }); }
    }],
    ['a tuft under a bench is neither drawn nor there to cut; the one beside it is both', async (t) => {
      const { game } = t, { W, b1 } = await sandbox(t), y = W.ground(b1.x, b1.z), tuft = (d, u) => ({ type: 'tallgrass', x: b1.x + Math.sin(b1.facing) * d + Math.cos(b1.facing) * u, y, z: b1.z + Math.cos(b1.facing) * d - Math.sin(b1.facing) * u, s: 1, rot: 0 });
      const under = tuft(0.1, 0.6), beside = tuft(1.6, 0.6);
      W.deco.push(under, beside);
      try {
        t.G.debug.world.rebuild(); t.frames(2);
        const cut = game.nearCuttables(b1.x, b1.z, 6);
        t.eq([!!under._inst, cut.includes(under)].join(), 'false,false', 'under the bench');
        t.eq([!!beside._inst, cut.includes(beside)].join(), 'true,true', 'beside it');
      } finally { W.deco.splice(W.deco.indexOf(under), 2); t.G.debug.world.rebuild(); t.frames(2); }
      const all = []; for (const a of game.cutHash.values()) all.push(...a);
      t.eq(all.filter((o) => o.cutKind === 'grass' && !o._inst).length, 0, 'nothing in the cut list that is not drawn');
    }],
    ['a bench is solid stone: Pip stops at it and slides along it, from every side, and his eye stays out of it', async (t) => {
      const { game, D, pl } = t, { W, b1 } = await sandbox(t), c = W.colliders.filter((q) => q.kind === 'bench');
      t.eq(c.length, 2, 'one collider each');
      const box = c.find((q) => q.post === 'b1');
      const along = [Math.cos(b1.facing), -Math.sin(b1.facing)], front = [Math.sin(b1.facing), Math.cos(b1.facing)];
      for (const [name, f, u, slant] of [['the front', 1.3, 0, 0], ['the back', -1.3, 0, 0], ['an end', 0, 1.9, 0], ['the front, at a slant', 1.3, 0.3, 0.7], ['the back, at a slant', -1.3, 0.3, 0.7]]) {
        const x = b1.x + front[0] * f + along[0] * u, z = b1.z + front[1] * f + along[1] * u, yaw = Math.atan2(b1.x + along[0] * (f ? u : 0) - x, b1.z + along[1] * (f ? u : 0) - z) + slant;
        D.teleport(x, z, yaw, 0); t.frames(3);
        const p0 = pl.pos.clone();
        t.move(0, 1); let near = 9; for (let i = 0; i < 50; i++) { t.frames(1); near = Math.min(near, W.colliderDist(box, pl.pos.x, pl.pos.z)); } t.move(0, 0); t.frames(2);
        t.ok(near > 0.25, name + ': he never gets into it', near);
        const slid = Math.abs((pl.pos.x - p0.x) * along[0] + (pl.pos.z - p0.z) * along[1]);
        if (slant) t.ok(slid > 1, name + ': he slides along it and on', slid);
        t.ok(W.colliderDist(box, t.view.eye.x, t.view.eye.z) > 0.05, name + ': nor does his eye');
      }
      t.ok(W.reach && !W.unreachable.length, 'nothing cut off');
      t.eq(game.scenery.layers.filter((L) => L.type === 'kit_bench').map((L) => [L.n, !!L.olP]).join(), '2,true', 'both in one layer, with its proxy');
    }],
    ['the first Sit fills the Spiral with light once the player sees it; after that it is simply lit; the chime is its own', async (t) => {
      const { game, D, ui } = t, { S, b1, b2 } = await sandbox(t), K = D.kit, fill = (id) => K.state().benches.find((b) => b.id === id).fill, sfx = [], A = t.G.audio, was = A && A.sfx;
      if (was) A.sfx = function (n, ...r) { sfx.push(n); return was.call(this, n, ...r); };
      try {
        t.eq([fill('b1'), fill('b2')].join(), '0,0', 'dull before');
        // third person: the camera looks back at him, so it fills behind the open card, while the world waits
        D.setView('tp', { instant: true }); t.frames(3);
        sitDown(t, b1);
        const ks = []; for (let i = 0; i < 70; i++) { t.frames(1); ks.push(fill('b1')); }
        const from = ks.findIndex((k) => k > 0), to = ks.findIndex((k) => k >= 1);
        t.ok(to > 0 && ks.every((k, i) => !i || k >= ks[i - 1]) && to - from <= INLAY.fill * 60 + 2, 'it fills once, in ' + INLAY.fill + ' s', [from, to]);
        t.eq(ui.menu, 'bench', 'behind the card');
        if (was) t.ok(sfx.includes('benchMark') && !sfx.includes('sparkle'), 'its own chime', sfx);
        ui.closeMenu(true); t.frames(50);
        // first person: his back is to it; it waits for him to turn round
        D.setView('fp', { instant: true });
        sitDown(t, b2); t.frames(80);
        t.eq(fill('b2'), 0, 'unseen, it waits');
        ui.closeMenu(true); t.frames(60);
        t.eq(fill('b2'), 0, 'also when he is up');
        t.view.setLook(b2.facing + Math.PI, 0); t.frames(20);
        const k = fill('b2'); t.ok(k > 0 && k < 1, 'he turns round: it fills', k);
        t.frames(60); t.eq(fill('b2'), 1, 'and is lit');
        sfx.length = 0; sitDown(t, b1); t.frames(5);
        t.ok(fill('b1') === 1 && !sfx.includes('benchMark'), 'a second Sit changes nothing', sfx);
        ui.closeMenu(true); t.frames(50);
        // left before he looked: lit when he comes back
        delete S.travel['bench:sandbox:b2']; t.frames(2); t.eq(fill('b2'), 0, '(dull again without its mark)');
        sitDown(t, b2); ui.closeMenu(true); t.frames(50);
        await D.realm('home'); t.frames(2); await D.realm('sandbox', 'centre'); t.frames(2);
        t.eq([fill('b1'), fill('b2')].join(), '1,1', 'a realm away and back: both lit');
      } finally { if (was) A.sfx = was; }
    }],
    ['the light in the Spiral runs from its middle outward (pixels); under the card it waits; far off it shrinks in its place', async (t) => {
      const { game, D, ui } = t, { S, b1 } = await sandbox(t), K = game.kit, q = K.benches[0], tod = S.tod, s = Math.sin(b1.facing), c = Math.cos(b1.facing), eye = [b1.x + s * BENCH.back, b1.y + BENCH.eye, b1.z + c * BENCH.back];
      const f = benchFront(game.world, b1), glow = K.glows.material;
      try {
        D.setTime(12); D.teleport(f.x + s * 0.3, f.z + c * 0.3, b1.facing + Math.PI, 0); D.lookAt(...eye); t.frames(5);
        S.travel['bench:sandbox:b1'] = true; glow.visible = false;
        /** the mean brightness of the card's inner and of its outer turns, `k` of the way through the fill */
        const at = (k) => {
          q.t = INLAY.wait + INLAY.fill * k - (k ? 1 / 60 : 1);
          const d = drawn(t), z = BENCH.thick / 2 + 0.01;
          return [[0.15, 0.4], [0.65, 0.9]].map(([a, b]) => { let n = 0, m = 0; for (let r = a; r <= b + 1e-9; r += 0.05) for (let i = 0; i < 32; i++) { const u = Math.cos(i * 0.196) * r * BENCH.card, v = Math.sin(i * 0.196) * r * BENCH.card; n += d.lum(...d.px(eye[0] + c * u + s * z, eye[1] + v, eye[2] - s * u + c * z), 2, 2); m++; } return n / m; });
        };
        const dull = at(0), half = at(0.5), full = at(0.999), gain = (a) => a.map((v, i) => +(v - dull[i]).toFixed(1)), H = gain(half), F = gain(full);
        t.ok(H[0] > 8 && H[1] < H[0] * 0.25, 'half-way: the inner turns shine, the outer ones do not yet', [H, F]);
        t.ok(F[1] > 8 && F[0] > 8, 'at the end both do', F);
      } finally { glow.visible = true; S.tod = tod; }
      // the card over it: it waits
      delete S.travel['bench:sandbox:b1']; t.frames(2);
      D.setView('tp', { instant: true });
      const card = ui.benchCard.card, css = card.style.cssText, fill = () => D.kit.state().benches[0].fill;
      try {
        card.style.cssText = 'position: fixed; inset: 0; width: auto; max-width: none; margin: 0;';
        sitDown(t, b1); t.frames(80); t.ok(ui.menu === 'bench' && K.behindCard(...eye), '(the card lies over the bench)'); t.eq(fill(), 0, 'not while the card hides it');
        card.style.cssText = css; t.frames(20); const k = fill(); t.ok(k > 0 && k < 1, 'once it can be seen', k); t.frames(50); t.eq(fill(), 1, 'all of it');
      } finally { card.style.cssText = css; ui.closeMenu(true); t.frames(60); D.setView('fp', { instant: true }); }
      // 30-36 m off it goes, round its own middle: it never slides down through the seat
      const m = new t.THREE.Matrix4(), v = new t.THREE.Vector3();
      for (const d of [29, 31, 32, 33, 34, 35]) {
        D.teleport(b1.x + s * d, b1.z + c * d, b1.facing + Math.PI, 0); D.lookAt(...eye); t.frames(3);
        const n = K.inlay.count; if (n) K.inlay.getMatrixAt(0, m);
        t.ok(n === 1 && v.set(0, BENCH.eye, BENCH.back).applyMatrix4(m).distanceTo(new t.THREE.Vector3(...eye)) < 0.01, d + ' m off: in the hole', [n, v.toArray(), eye]);
      }
      t.ok(m.getMaxScaleOnAxis() < 0.2, 'and all but gone at 35 m', m.getMaxScaleOnAxis());
    }],
    ['the beacon: dark; kindled, its panes light one by one and the glow blooms; put out; one pooled light at most, only by night and within 40 m; nothing compiles', async (t) => {
      const { game, D } = t, { W } = await sandbox(t), K = D.kit, sky = game.sky, r = W.beacons[0], st = () => K.state().beacons[0], held = () => sky.lampHeld.filter((q) => q !== null).length;
      const tod = game.S.tod;
      D.setTime(12); D.teleport(r.x + 4, r.z + 5, Math.atan2(-4, -5), 0); t.frames(10, { draw: true });
      t.eq([st().on, st().lit, st().glow, held()].join(), 'false,0,0,0', 'dark by day');
      t.eq(K.state().drawn.slice(1).join(), '1,0', 'its glass is drawn, no glow');
      const programs = () => game.renderer.info.programs.length, n0 = programs();
      t.eq(K.beacon(true), true, 'lit');
      const lit = []; let bloom = -1;
      for (let i = 1; i <= 130; i++) { t.frames(1); const s = st(); lit.push(s.lit); if (bloom < 0 && s.glow > 0) bloom = i; }
      t.ok(lit.every((v, i) => !i || v >= lit[i - 1]) && Math.abs(lit[29] - 8 * 0.5 / KINDLE.panes) < 0.3 && lit[Math.round(KINDLE.panes * 60) + 1] === 8, 'pane after pane over 1.2 s', [lit[29], lit[73]]);
      t.ok(Math.abs(bloom / 60 - KINDLE.panes) < 0.1 && st().glow === 1, 'then the glow blooms', bloom);
      t.eq(held(), 0, 'by day it takes no light from the lamps');
      D.setTime(23); t.frames(10, { draw: true });
      t.eq(held(), 1, 'by night one of the four');
      const L = sky.lampLights.find((q, i) => sky.lampHeld[i] === 'kit');
      t.ok(L && L.intensity > 1 && Math.hypot(L.position.x - r.x, L.position.z - r.z) < 0.01, 'and it stands in the beacon', L && [L.intensity, L.position.x]);
      t.eq(sky.lampLights.length, 4, 'the pool is still four');
      const g = []; for (let i = 0; i < 180; i++) { t.frames(1); g.push(L.intensity); }
      t.ok(Math.max(...g) / Math.min(...g) > 1.1 && Math.max(...g) / Math.min(...g) < 1.25, 'it breathes', [Math.min(...g), Math.max(...g)]);
      D.teleport(r.x + 33, r.z + 26, 0, 0); t.frames(3);
      t.eq([held(), sky.lightHeld].join(), '0,false', LIGHT.near + ' m away: given back');
      D.teleport(r.x + 4, r.z + 5, 0, 0); t.frames(3); t.eq(held(), 1, 'near again');
      K.beacon(false); t.frames(10); const h = st(); t.ok(!h.on && h.lit > 0 && h.lit < 8, 'going out');
      K.beacon(true); t.frames(1); t.ok(st().lit >= h.lit - 0.5, 'lit again half-way: from there', [h.lit, st().lit]);
      t.frames(130);
      K.beacon(false, false); t.frames(2); t.eq([st().lit, held()].join(), '0,0', 'out at once, the light with it');
      // under a menu it waits with the world, and goes on after it
      K.beacon(true); t.frames(20); t.press('pause'); t.frames(1);
      const p = [st().lit, st().glow].join(); t.eq(game.ui.menu, 'pause', '(the pause menu)'); t.frames(90); t.eq([st().lit, st().glow].join(), p, 'the kindling waits while the game is paused');
      game.ui.closeMenu(true); t.frames(30); t.ok(st().lit > +p.split(',')[0] && st().lit < 8, 'and goes on from there', [p, st().lit]);
      t.frames(100); await t.wait(130);
      t.eq(programs(), n0, 'and no shader was compiled for any of it');
      // its glow ends on the ground without an edge: just over the grass at its foot there is next to nothing of it
      K.beacon(true, false); D.teleport(r.x, r.z + 5.5, Math.PI, 0); D.lookAt(r.x, r.y + 0.4, r.z); t.frames(10);
      const cam = game.camera.position, k = 0.6 / Math.hypot(cam.x - r.x, cam.z - r.z), glows = game.kit.glows.material;   // (the sprite stands 0.6 m nearer than its beacon)
      const col = () => { const d = drawn(t), o = []; for (const y of [0.03, 0.06, 0.5, 0.7]) { let n = 0; for (const u of [-1.4, -1.2, -1, -0.8, 0.8, 1, 1.2, 1.4]) n += d.lum(...d.px(r.x + u, r.y + y, r.z + (cam.z - r.z) * k), 6, 1); o.push(n / 8); } return o; };
      const lit1 = col(); glows.visible = false; const bare = col(); glows.visible = true;
      const D1 = lit1.map((q, i) => +(q - bare[i]).toFixed(1));
      t.ok(D1[2] > 6 && D1[3] > 6 && Math.max(D1[0], D1[1]) < 0.1 * Math.min(D1[2], D1[3]), 'its glow is gone where the ground begins', D1);
      K.beacon(false, false); t.frames(2);
      // a realm swap with the light held gives it back
      K.beacon(true, false); t.frames(3); t.eq(held(), 1, '(held)');
      await D.realm('home'); t.frames(2);
      t.eq(sky.lampHeld.includes('kit'), false, 'home: no light kept');
      t.eq(K.state().beacons.map((b) => b.id).join(), 'home:jetty-lamp', 'home has only the jetty\'s lamp');
      game.S.tod = tod;
    }],
    ['a jetty lamp: dark by day, lit from dusk; one that needs a flag is neither there nor solid without it', async (t) => {
      const { game, D } = t, { W, S } = await sandbox(t), y = W.ground(-2, -12), keep = W.beacons, tod = S.tod;
      try {
        W.beacons = [...keep, { id: 'lamp', kind: 'lamp', x: -2, z: -12, y, s: 1, rot: 0, lit: 'night', needs: 'flag:jettyOpen', solid: { r: 0.14, h: 3.2 } }];
        const c = W.addDynamicCollider({ kind: 'beacon', x: -2, z: -12, r: 0.14, post: 'lamp', y0: y, y1: y + 3.2 });
        t.G.debug.world.rebuild(); D.teleport(-4, -2, Math.atan2(-1.5, -10), 0.05); D.setTime(12); t.frames(3);
        const st = () => D.kit.state(), drawn = () => { const p = game.scenery.kit.get('lamp'); return !p._inst.L.hidden[p._inst.k]; };
        t.eq([c.active, drawn(), st().drawn[1]].join(), 'false,false,1', 'not without its flag: only the beacon\'s glass');
        S.flags.jettyOpen = true; t.frames(3);
        t.eq([c.active, drawn(), st().drawn[1], st().beacons[1].lit].join(), 'true,true,2,0', 'there with it, dark at noon');
        D.setTime(22); t.frames(3); t.eq(st().beacons[1].lit, 8, 'lit at night');
        t.eq(game.sky.lampHeld.filter((q) => q === 'kit').length, 1, 'by one light');
      } finally {
        delete S.flags.jettyOpen; W.beacons = keep; W.colliders.filter((q) => q.post === 'lamp').forEach((q) => { q.active = false; });
        t.G.debug.world.rebuild(); S.tod = tod; t.frames(2);
      }
    }],
    // ---------------------------------------------------------------- S-082b
    ['S-082b: a curio: Look and Read with its label and its one or two lines, again and again; nothing given, nothing saved; solid to walk round', async (t) => {
      const { game, D, ui, pl } = t, { W, S } = await sandbox(t), c = W.curios[0], front = (o, d) => { D.teleport(o.x + Math.sin(o.rot) * d, o.z + Math.cos(o.rot) * d, o.rot + Math.PI, -0.1); t.frames(12); };
      const before = JSON.stringify({ secrets: S.secrets, flags: S.flags, coins: S.coins, chests: S.chests, items: S.items, collect: S.collect });
      for (const view of ['fp', 'tp']) {
        D.setView(view, { instant: true });
        front(c, 1.5); D.lookAt(c.x, c.y + 0.8, c.z); t.frames(4);
        t.ok(game.target && game.target.o === c, view + ': the target', game.target && game.target.kind);
        t.eq(game.target.label, 'Look · An empty lamp-stand', view + ': the prompt');
        t.press('interact'); t.frames(3);
        const said1 = [ui.dlg && ui.dlg.lines && ui.dlg.lines.length, document.querySelector('#dialog')?.textContent || ''];
        t.ok(!!ui.dlg && said1[0] === 2, view + ': two lines', said1);
        t.dlgDone(); await t.wait(130);
      }
      D.setView('fp', { instant: true });
      // Read, with one line, on something that stands there already (no prop of its own)
      const o = { id: 'r', kind: 'curio', prop: null, verb: 'Read', label: 'A chalk drawing', lines: ['Mind the gaps.'], x: 0, z: -12, y: W.ground(0, -12), rot: 0 };
      W.curios.push(o);
      front(o, 1.2); D.lookAt(o.x, o.y + 0.35, o.z); t.frames(4);
      t.eq(game.target && game.target.label, 'Read · A chalk drawing', 'Read, plain text as it is');
      t.press('interact'); t.frames(3); t.ok(ui.dlg && ui.dlg.lines.length === 1, 'one line'); t.dlgDone();
      W.curios.pop();
      // one that brings a ruin of the kit: drawn at its height, its Spiral with it
      W.curios.push({ id: 'p', kind: 'curio', prop: 'kit_ruin_pillar', h: 1.2, verb: 'Look', label: 'A pillar', lines: ['Snapped.'], x: 0, z: -12, y: W.ground(0, -12), rot: 0 });
      t.G.debug.world.rebuild({ modules: true }); D.teleport(0, -9, Math.PI, 0); t.frames(3);
      t.ok(Math.abs(game.scenery.kit.get('p').stretch - 1.2 / 2.2) < 1e-9 && D.kit.state().pieces.some((q) => q.id === 'p') && D.kit.state().cards >= 1, 'a pillar to look at, 1.2 m, with its Spiral', D.kit.state().cards);
      W.curios.pop(); t.G.debug.world.rebuild({ modules: true }); t.frames(2);
      t.eq(JSON.stringify({ secrets: S.secrets, flags: S.flags, coins: S.coins, chests: S.chests, items: S.items, collect: S.collect }), before, 'nothing given, nothing in the save');
      const col = W.colliders.find((q) => q.post === c.id), p0 = [];
      front(c, 1.6); D.teleport(pl.pos.x + 0.25 * Math.cos(c.rot), pl.pos.z - 0.25 * Math.sin(c.rot), c.rot + Math.PI, 0); t.move(0, 1);
      for (let i = 0; i < 60; i++) { t.frames(1); p0.push(W.colliderDist(col, pl.pos.x, pl.pos.z)); } t.move(0, 0);
      t.ok(Math.min(...p0) > 0.25 && p0.at(-1) > 1, 'he slides round it and on', [Math.min(...p0), p0.at(-1)]);
    }],
    ['S-082b: a curio on each ruin of the kit answers whoever looks at its stone, in both cameras; the ruined arch at its post, not at the air beside it', async (t) => {
      const { game, D } = t, { W } = await sandbox(t), at = { x: 0, z: -12 }, y = W.ground(at.x, at.z), post = -0.82, label = () => (game.target ? game.target.label : null);
      for (const prop of ['kit_ruin_pillar', 'kit_ruin_arch', 'kit_ruin_lampstump', 'kit_ruin_ring']) {
        const o = { id: 'x', prop, verb: 'Look', label: 'A ruin', lines: ['Old.'], ...at, rot: 0 }, n = W.colliders.length;
        W.curios.push(o); dressKit(W);
        attachPost(Object.assign(Object.create(W), { _postAttached: false, ...Object.fromEntries(POST_LISTS.map((k) => [k, k === 'curios' ? [o] : []])) }));   // (its own solids alone: the rest stand already)
        t.G.debug.world.rebuild({ modules: true });
        try {
          const arch = prop === 'kit_ruin_arch', mid = arch ? post : 0, up = prop === 'kit_ruin_ring' ? 0.05 : 0.9;
          // [Pip off the stone's middle (m), how far before it]
          for (const cam of ['fp', 'tp']) for (const [dx, dz] of [[0, 1.6], [0, 1.1], ...(arch ? [[-post, 1.6]] : [])]) {
            D.setView(cam, { instant: true });
            D.teleport(at.x + mid + dx, at.z + dz, Math.atan2(-dx, -dz), 0); t.frames(8);
            D.aimAt(at.x + mid, y + up, at.z); t.frames(8);
            t.eq(label(), 'Look · A ruin', `${prop}, ${cam}, from ${dx} / ${dz} m, looking at the stone`);
          }
          if (arch) {
            D.setView('fp', { instant: true }); D.teleport(at.x + 0.3, at.z + 1.6, Math.PI, 0.1); t.frames(8);
            t.eq(label(), null, 'the sky beside the post is nothing to look at');
          }
        } finally { W.curios.pop(); for (const c of W.colliders.slice(n)) c.active = false; }
      }
      t.G.debug.world.rebuild({ modules: true }); t.frames(2);
    }],
    ['S-082b: a keepsake of another land: its shimmer once an approach, the twinkle within 6 m, its lines, 25 gems once, "Secret found", gone for good', async (t) => {
      const { game, D, ui, view } = t, { W, S } = await sandbox(t), k = W.secrets[0], sfx = [], fl = [], A = t.G.audio, was = A && A.sfx, floater = ui.selfFloater, sparkle = game.fx.sparkle;
      delete S.secrets[k.id]; game.applyWorldState(true);
      const found0 = Object.values(S.secrets).filter(Boolean).length;
      if (was) A.sfx = function (n, ...r) { sfx.push(n); return was.call(this, n, ...r); };
      ui.selfFloater = function (m, ...r) { fl.push(m); return floater.call(this, m, ...r); };
      let motes = 0;
      game.fx.sparkle = function (x, y, z, ...r) { if (Math.hypot(x - k.x, z - k.z) < 0.5) motes++; return sparkle.call(this, x, y, z, ...r); };
      const at = (d) => { D.teleport(k.x + Math.sin(k.rot + 1.2) * d, k.z + Math.cos(k.rot + 1.2) * d, k.rot + 1.2 + Math.PI, -0.2); motes = 0; for (let i = 0; i < 8; i++) { game._secretT = 0; t.frames(6, { draw: true }); } return motes; };
      const heard1 = () => sfx.filter((n) => n === 'keepShimmer').length;
      try {
        t.eq([at(7), heard1()].join(), '0,0', '7 m away: nothing');
        t.ok(at(4.5) > 0, 'within 6 m it twinkles', motes);
        if (was) t.eq(heard1(), 1, 'and has shimmered, once');
        at(6.8); at(4.5); if (was) t.eq(heard1(), 1, 'a step back and forth is no new approach');
        at(9); at(4.5); if (was) t.eq(heard1(), 2, 'away and back is');
        const shown = () => game.scenery.secrets.get(k.id).shown;
        t.ok(shown(), 'it lies there');
        D.teleport(k.x + Math.sin(k.rot) * 1.1, k.z + Math.cos(k.rot) * 1.1, k.rot + Math.PI, -0.5); D.lookAt(k.x, k.y + 0.25, k.z); t.frames(6);
        t.eq(game.target && game.target.label, 'Look · Something tucked away', 'the prompt keeps the surprise');
        const gems = S.coins; S.hp = S.maxHp;
        t.press('interact'); t.frames(3);
        t.ok(ui.dlg && ui.dlg.lines.length === 2 && !ui.dlg.lines.some((l) => /^ui\./.test(typeof l === 'string' ? l : l.text || '')), 'its two lines, as text', ui.dlg && ui.dlg.lines);
        t.eq([S.coins - gems, S.secrets[k.id]].join(), '25,true', '25 gems, found');
        t.ok(!!store.get(SAVE_KEY).secrets[k.id], 'and saved at once');
        t.eq(fl.filter((m) => /Secret/.test(m)).join(), `Secret found ${found0 + 1}/5`, 'its toast: home\'s four and this one');
        t.dlgDone(); await t.wait(130); t.frames(20);
        t.ok(!shown() && !(game.target && game.target.o === k), 'gone, and offered no more');
        t.eq(game.findSecret(k), false, 'and never paid again'); t.eq(S.coins - gems, 25, '(25 once)'); if (ui.dlg) t.dlgDone();
        t.eq([at(4.5), heard1()].join(), '0,2', 'no twinkle, no shimmer after that');
        await D.realm('home'); t.frames(2); await D.realm('sandbox', 'centre'); t.frames(4);
        t.ok(!game.scenery.secrets.get(k.id).shown, 'a realm away and back: still gone');
        // home's four are as they shipped: they twinkle, and make no sound
        await D.realm('home'); t.frames(2);
        const h = game.world.secrets.find((q) => !S.secrets[q.id]); sfx.length = 0;
        D.standAt('secret', game.world.secrets.indexOf(h)); for (let i = 0; i < 6; i++) { game._secretT = 0; t.frames(4, { draw: true }); }
        t.eq(heard1(), 0, 'home\'s keepsakes have no shimmer');
      } finally { if (was) A.sfx = was; ui.selfFloater = floater; game.fx.sparkle = sparkle; delete S.secrets[k.id]; view.snap(); }
    }],
    ['S-082b: the root-gate: sealed under its earth; setOpen clears it, fills the Spiral, lights the door and the root; sealed again; a new world starts as its record says; Pip and both cameras go under the arch', async (t) => {
      const { game, D, pl, view } = t, { W } = await sandbox(t), K = D.kit, G = W.rootGates[0], st = () => K.state().pieces.find((q) => q.id === G.id), lit = () => K.state().lit[1];
      const plug = () => { const p = game.scenery.kit.get(G.id + ':cover'); return !p._inst.L.hidden[p._inst.k]; };
      const out = [Math.sin(G.rot), Math.cos(G.rot)];
      D.setTime(12); D.teleport(G.x + out[0] * 9.5, G.z + out[1] * 9.5, G.rot + Math.PI, 0); t.frames(10, { draw: true });
      t.eq([st().on, st().k, plug(), lit(), st().spiral, st().glow].join(), 'false,0,true,0,0,1.4,', 'sealed: the earth is there, nothing glows, its Spiral is drawn and dull');
      // he walks at the door, straight and from the side: the earth stops him before he stands in it
      const heap = [], P = game.scenery.kit.get(G.id + ':cover'), v = pl.pos.clone(), hp = propModel('kit_rootgate_plug').geo.attributes.position;
      for (let i = 0; i < hp.count; i++) { v.fromBufferAttribute(hp, i); if (v.y > 0.05) heap.push([P.x + v.x * out[1] + v.z * out[0], P.z - v.x * out[0] + v.z * out[1]]); }
      const deep = () => { let d = 9; for (const [x, z] of heap) d = Math.min(d, Math.hypot(x - pl.pos.x, z - pl.pos.z)); return d; };
      const atDoor = (off) => { D.teleport(G.x + out[0] * 9 + out[1] * off, G.z + out[1] * 9 - out[0] * off, G.rot + Math.PI, 0); t.frames(3); t.move(0, 1); t.frames(90); t.move(0, 0); t.frames(5); return (pl.pos.x - G.x) * out[0] + (pl.pos.z - G.z) * out[1]; };
      for (const cam of ['fp', 'tp']) for (const off of [0, 0.4, -0.4]) { D.setView(cam, { instant: true }); const z = atDoor(off), d = deep(); t.ok(z < 8 && d > 0.15, `${cam}: he stops at the earth, not in it (${off} m off its middle)`, [z, d]); }
      // a line about the sealed door (a curio with no prop of its own, at the door) can be read from there
      W.curios.push({ id: 'seal', kind: 'curio', prop: null, verb: 'Look', label: 'Root-gate', lines: ['Sealed.'], x: G.x + out[0] * ROOT_DOOR.face, z: G.z + out[1] * ROOT_DOOR.face, y: G.y, aim: ROOT_DOOR.y, rot: 0 });
      for (const cam of ['fp', 'tp']) { D.setView(cam, { instant: true }); atDoor(0); t.frames(6); t.eq(game.target && game.target.label, 'Look · Root-gate', cam + ': its line, over the earth'); }
      W.curios.pop();
      D.setView('fp', { instant: true }); D.teleport(G.x + out[0] * 9.5, G.z + out[1] * 9.5, G.rot + Math.PI, 0); t.frames(10, { draw: true });
      const n0 = game.renderer.info.programs.length;
      t.eq(K.open(true), true, 'opened');
      const ks = []; for (let i = 0; i < 60; i++) { t.frames(1); ks.push(st().k); }
      t.ok(!plug() && lit() === 1 && ks.every((k, i) => !i || k >= ks[i - 1]) && ks[0] < 0.1 && ks.findIndex((k) => k === 1) < 52, 'the earth is gone, the light comes up in 0.8 s', [ks[0], ks.findIndex((k) => k === 1)]);
      t.frames(2, { draw: true });
      t.eq(game.renderer.info.programs.length, n0, 'and no shader was compiled for it');
      t.eq(st().spiral.join(), '1,1.4', 'its Spiral is full of light'); t.ok(st().glow > 0.05, 'with a glow at the door', st().glow);
      const door = atDoor(0); t.ok(door < ROOT_DOOR.face + 0.6, 'with the earth gone he gets to the door', door);
      D.teleport(G.x + out[0] * 9.5, G.z + out[1] * 9.5, G.rot + Math.PI, 0); t.frames(4);
      game.kit.rootGate(G.id).setOpen(false); t.frames(2);
      t.eq([st().k, plug(), lit(), st().spiral].join(), '0,true,0,0,1.4', 'setOpen(false): sealed at once');
      const shut = atDoor(0); t.ok(shut > 6.7, 'and solid again', shut);
      K.open(true, false); t.frames(2); t.eq(plug(), false, '(open)');
      t.G.debug.world.rebuild({ modules: true }); t.frames(3);
      t.eq([st().on, plug()].join(), 'false,true', 'a rebuilt world: as its record says');
      G.open = true; t.G.debug.world.rebuild({ modules: true }); t.frames(3); t.eq([st().on, st().k, plug()].join(), 'true,1,false', 'and open at once with `open` in the record');
      delete G.open; t.G.debug.world.rebuild({ modules: true }); t.frames(3);
      // under the arch, across it, from both sides, in both cameras; and against its feet
      const side = [Math.cos(G.rot), -Math.sin(G.rot)], solids = W.colliders.filter((q) => q.post === G.id);
      for (const cam of ['fp', 'tp']) for (const s of [1, -1]) {
        D.setView(cam, { instant: true });
        D.teleport(G.x + side[0] * 3 * s, G.z + side[1] * 3 * s, Math.atan2(-side[0] * s, -side[1] * s), 0); t.frames(4);
        let low = 9, arm = 9; t.move(0, 1);
        for (let i = 0; i < 90; i++) { t.frames(1); const x = (pl.pos.x - G.x) * side[0] + (pl.pos.z - G.z) * side[1]; if (Math.abs(x) < 0.7) { low = Math.min(low, solids[2].y0 - view.eye.y); arm = Math.min(arm, view.armLen || 9); } }
        t.move(0, 0);
        const x = ((pl.pos.x - G.x) * side[0] + (pl.pos.z - G.z) * side[1]) * -s;
        t.ok(x > 2, `${cam}: he walks under it and out`, x);
        if (cam === 'fp') t.ok(low > 0.05, 'fp: the eye stays under the root', low); else t.ok(arm > 1.8, 'tp: the camera keeps its distance', arm);
      }
      D.setView('fp', { instant: true });
      for (const [q, name] of [[solids[0], 'the knot'], [solids[1], 'the far end']]) {
        D.teleport(q.x + side[0] * 3 + out[0] * 0.5, q.z + side[1] * 3 + out[1] * 0.5, Math.atan2(-side[0], -side[1]), 0); t.frames(3);
        const p0 = pl.pos.clone(); let near = 9; t.move(0, 1); for (let i = 0; i < 90; i++) { t.frames(1); near = Math.min(near, W.colliderDist(q, pl.pos.x, pl.pos.z)); } t.move(0, 0);
        t.ok(near > 0.25 && Math.abs((pl.pos.x - p0.x) * out[0] + (pl.pos.z - p0.z) * out[1]) > 0.8, name + ': solid, and he slides round it', [near, pl.pos.x - p0.x, pl.pos.z - p0.z]);
      }
    }],
    ['S-082b: the root-gate is no shelter: creatures come under the arch after him, and hurt him there', async (t) => {
      const { game, D, pl } = t, { W, S } = await sandbox(t), G = W.rootGates[0], side = [Math.cos(G.rot), -Math.sin(G.rot)], out = [Math.sin(G.rot), Math.cos(G.rot)];
      const across = (p) => (p.x - G.x) * side[0] + (p.z - G.z) * side[1], put = (d) => { pl.pos.x = G.x + side[0] * d; pl.pos.z = G.z + side[1] * d; game.spawnT = 99; };
      D.setView('fp', { instant: true });
      for (const type of ['slime', 'crab', 'dimling', 'mushroom']) {
        t.clearEnemies(); D.god(true); D.teleport(G.x + side[0] * 2.6, G.z + side[1] * 2.6, Math.atan2(-side[0], -side[1]), 0); t.frames(2);
        const e = D.actors.spawn(type, G.x - side[0] * 2.6 + out[0] * 0.4, G.z - side[1] * 2.6 + out[1] * 0.4, { face: true });
        // (the Shroomlet keeps its distance and shoots: it is only walked through)
        let far = -9; for (let i = 0; i < 600 && far < 0.6; i++) { put(2.6); if (type === 'mushroom') e.move(side[0] * 0.03, side[1] * 0.03); t.frames(1); far = Math.max(far, across(e.pos)); }
        t.ok(far >= 0.6, type + ' comes through under the arch', far);
      }
      for (const type of ['slime', 'crab', 'dimling']) {
        t.clearEnemies(); D.god(false); t.resetPlayer(); S.hp = S.maxHp; put(0); t.frames(2);
        D.actors.spawn(type, G.x - side[0] * 3, G.z - side[1] * 3, { face: true });
        let hurt = false; for (let i = 0; i < 1200 && !hurt; i++) { put(0); t.frames(1); hurt = S.hp < S.maxHp; }
        t.ok(hurt, type + ' reaches him under it', game.enemies.map((e) => [e.state, across(e.pos)]));
      }
      t.clearEnemies(); S.hp = S.maxHp;
    }],
    ['S-082b: the Hollow door: Enter · Spiral door from either side of its middle, never from its blank back; its lamp burns once that Hollow is cleared; a log niche read and waiting; the star door sleeps by day and shines at night', async (t) => {
      const { game, D, ui } = t, { W, S } = await sandbox(t), K = D.kit, P = W.portals.find((p) => p.piece), kept = S.collect, tod = S.tod, st = (id) => K.state().pieces.find((q) => q.id === id), lit = () => K.state().lit;
      const front = (o, yaw, d, side = 0) => { D.teleport(o.x + Math.sin(yaw) * d + Math.cos(yaw) * side, o.z + Math.cos(yaw) * d - Math.sin(yaw) * side, yaw + Math.PI, 0); t.frames(12); };
      try {
        D.setTime(12);
        for (const side of [-0.6, 0, 0.6]) { front(P, P.facing, 1.5, side); D.lookAt(P.x, P.y + 1.1, P.z); t.frames(4); t.eq(game.target && game.target.label, 'Enter · Spiral door', 'the prompt, ' + side + ' m off its middle'); }
        for (const cam of ['fp', 'tp']) for (const [yaw, side] of [[P.facing + Math.PI, 0], [P.facing + Math.PI, 0.7], [P.facing, 0]]) {   // from behind, twice, and with his back to its face
          D.setView(cam, { instant: true }); front(P, yaw, 1.2, side);
          if (yaw !== P.facing) { D.aimAt(P.x, P.y + 1.1, P.z); t.frames(4); t.ok(!(game.target && game.target.o === P), cam + ': no prompt at its back', game.target && game.target.label); }
          else { D.aimAt(P.x, P.y + 1.1, P.z); t.frames(4); t.eq(game.target && game.target.label, 'Enter · Spiral door', cam + ': and at its front as ever'); }
        }
        D.setView('fp', { instant: true });
        front(P, P.facing, 5);
        t.eq([st(P.id).k, lit()[0], st(P.id).spiral].join(), '0,0,0,0', 'its lamp is dark, its Spiral plain gold');
        S.collect = { ...(kept || {}), hollow: { [P.to.realm]: true } }; t.frames(3);
        t.ok(st(P.id).k > 0 && st(P.id).k < 1, 'cleared while he looks on: it comes up'); t.frames(50, { draw: true });
        t.eq([st(P.id).k, lit()[0]].join(), '1,1', 'and burns');
        t.G.debug.world.rebuild({ modules: true }); t.frames(2); t.eq(st(P.id).k, 1, 'lit at once in a new world');
        S.collect = { hollow: { other: true } }; t.frames(60); t.eq(st(P.id).k, 0, 'another Hollow\'s is not this one\'s');
        // the niche
        const n = W.ruins.find((r) => r.kind === 'kit_log_niche'), page = () => { const p = game.scenery.kit.get(n.id + ':cover'); return !p._inst.L.hidden[p._inst.k]; };
        front(n, n.rot, 1.6); t.eq([st(n.id).on, page(), st(n.id).spiral].join(), 'false,true,1,0.6', 'a log waits: its page is there, its Spiral faintly lit'); t.ok(st(n.id).glow > 0.05, 'with a small glow round it', st(n.id).glow);
        K.read(true); t.frames(30); t.eq([st(n.id).on, page(), st(n.id).spiral, st(n.id).glow].join(), 'true,false,0,0,', 'read: the page is gone, the Spiral dull, no glow');
        game.kit.niche(n.id).setRead(false); t.frames(2); t.eq(page(), true, 'and back');
        // the star door
        const g = W.gates.find((q) => q.type === 'star_door'), feed = [], push = ui.feed.push;
        ui.feed.push = function (m, ...r) { feed.push(String(m)); return push.call(this, m, ...r); };
        try {
          front(g, g.rot, 6); front(g, g.rot, 1.4);
          t.eq([st(g.id).k, lit()[2], feed.filter((m) => /asleep/.test(m)).join()].join(), '0,0,The stars on it are asleep.', 'by day: dull, and its line');
          front(g, g.rot, 8); feed.length = 0; D.setTime(23); front(g, g.rot, 1.4);
          t.eq([st(g.id).k, lit()[2], feed.filter((m) => /asleep/.test(m)).length].join(), '1,1,0', 'at night they shine, and nobody says they sleep');
          // through the dusk and the dawn: the line and the light never together
          const seen = [];
          for (const h of [17.6, 18.2, 18.35, 18.5, 18.55, 18.7, 19.5, 5.0, 5.6, 6.0, 6.3, 7]) {
            D.setTime(h); front(g, g.rot, 8); feed.length = 0; front(g, g.rot, 1.4);
            const k = st(g.id).k, said = feed.some((m) => /asleep/.test(m)); seen.push([h, k, said]);
            t.eq(said, k === 0, `${h} h: asleep only while no star shines`);
          }
          t.note('dusk', seen);
        } finally { ui.feed.push = push; }
        const box = W.colliders.find((q) => q.post === g.id); t.move(0, 1); t.frames(40); t.move(0, 0);
        t.ok(W.colliderDist(box, t.pl.pos.x, t.pl.pos.z) > 0.25, 'and it is shut', W.colliderDist(box, t.pl.pos.x, t.pl.pos.z));
        // through the Hollow door
        D.setTime(12); front(P, P.facing, 1.4); D.lookAt(P.x, P.y + 1.1, P.z); t.frames(4);
        t.press('interact');
        for (let i = 0; i < 900 && !(game.realms.id === P.to.realm && !game.realms.busy && !game.trans); i++) { await t.wait(4); t.frames(1); }
        t.eq(game.realms.id, P.to.realm, 'Use goes in');
      } finally { if (kept === undefined) delete S.collect; else S.collect = kept; S.tod = tod; }
    }],
    ...sailTests,   // S-081
  ], { desc: 'Lamplighter benches, fast travel and the map card\'s tabs (S-080); home\'s benches and the kit\'s lights (S-082a); curios, keepsakes, the root-gate and the doors (S-082b)', prepare: { view: 'fp', pose: 'spawn', freeze: false } });

  suite('travel-layout', [
    ['hud.audit() clean and every control on the screen: the seated card, a bench chosen on This land, the sketch and the chart', async (t) => {
      const { ui, input } = t, { S, b1, b2 } = await sandbox(t), phone = innerWidth <= 600 || innerHeight <= 500, out = [], was = input.lastDevice;
      if (phone) { input.setDevice('touch'); input.showTouch && input.showTouch(); }
      both(S);
      Object.assign(S.flags, { jettyOpen: true, ch7: true, ch8: true, ch13: true, ch14: true });
      const look = async (name, controls) => {
        await t.nextFrame(); t.settle();
        const a = audit(); out.push([name, a.count, a.list]);
        for (const e of controls) {
          if (e.classList.contains('brow')) e.scrollIntoView({ block: 'nearest' });   // (the seated card's list scrolls)
          const r = e.getBoundingClientRect();
          t.ok(r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.width > 0, `${name}: ${e.textContent.trim() || e.className} on the screen`, [r.left, r.top, r.right, r.bottom, innerWidth, innerHeight]);
          if (ui.menu === 'map') {   // (the title too is clear of the ✕, whatever its length)
            const h = ui.mapEl.querySelector('h2'), g = document.createRange(); g.selectNodeContents(h);
            const q = g.getBoundingClientRect(), c = ui.mapEl.querySelector('[data-close]').getBoundingClientRect();
            t.ok(q.right <= c.left || q.top >= c.bottom, `${name}: the title clear of the ✕`, [q.right, c.left]);
          }
          const x = ui.mapEl.querySelector('[data-close]').getBoundingClientRect();
          if (e.classList.contains('mtab')) t.ok(r.right <= x.left || r.top >= x.bottom - 1, `${name}: ${e.textContent.trim()} clear of the ✕`, [r.right, r.top, x.left, x.bottom]);
          if (phone && e.tagName === 'BUTTON') t.ok(r.height >= 39, `${name}: ${e.textContent.trim()} big enough for a thumb`, r.height);
        }
      };
      try {
        sitDown(t, b1);
        await look('seated', ui.benchCard.el.querySelectorAll('button'));
        const pip = ui.benchCard.card.getBoundingClientRect();
        t.ok(pip.width < innerWidth * 0.5 || pip.height < innerHeight * 0.6, 'the card leaves the view clear', [pip.width, pip.height]);
        ui.closeMenu(true); t.frames(40);
        openMap(t);
        /** the benches of list that a tap would not reach, for the bar over them */
        const inCard = () => { const r = bar(ui).getBoundingClientRect(), c = ui.mapEl.querySelector('.card').getBoundingClientRect(); return r.top >= c.top && r.bottom <= c.bottom && r.left >= c.left && r.right <= c.right; };
        const hidden = (list) => list.filter((q) => { const [x, y] = markerAt(ui, q); return [[0, 0], [0, -13], [0, 13], [-13, 0], [13, 0]].some(([a, b]) => document.elementFromPoint(x + a, y + b) !== ui.mapCard.cv); }).map((q) => q.id).join();
        for (const b of [b1, b2]) { clickBench(ui, b); t.frames(1); await look('map ' + b.id, [travelBtn(ui), ...ui.mapEl.querySelectorAll('.mtab, [data-close]')]); }
        t.eq(hidden([b1, b2]), '', 'its bar is over neither bench');
        ui.setMapTab('world'); t.frames(1);
        await look('sketch', ui.mapEl.querySelectorAll('.cchart, .ccap, .mtab, [data-close]'));
        t.near(ui.chart.cw / ui.chart.ch, 1.6, 0.01, 'the chart keeps its shape');
        ui.closeMenu(true); t.frames(1);
        S.items.chart = 1;
        openMap(t); ui.setMapTab('world'); t.frames(1);
        await look('chart', ui.mapEl.querySelectorAll('.cchart, .ccap, .mtab, [data-close]'));
        // home, every bench found: the longest card there is
        ui.closeMenu(true); t.frames(1);
        await t.D.realm('home'); t.clearEnemies();
        const W = t.game.world;
        for (const b of W.waystones) S.travel['bench:home:' + b.id] = true;
        sitDown(t, W.waystones[0]);
        t.eq(ui.benchCard.el.querySelectorAll('.brow').length, 6, 'home: five benches and the Tree');
        await look('seated at home', ui.benchCard.el.querySelectorAll('button'));
        const C = ui.benchCard.card.getBoundingClientRect(), up = ui.benchCard.el.querySelector('.bup').getBoundingClientRect();
        t.ok(C.width < innerWidth * 0.5 || C.height < innerHeight * 0.45, 'and it leaves the view', [C.width, C.height]);
        t.ok(up.bottom <= C.bottom + 1, 'its last button in it', [up.bottom, C.bottom]);
        ui.closeMenu(true); t.frames(40); t.clearEnemies();
        openMap(t);
        for (const b of W.waystones) { clickBench(ui, b); t.frames(1); t.eq(ui.mapCard.sel && ui.mapCard.sel.id, b.id, 'the map: ' + b.name + ' can be chosen'); await look('home map ' + b.id, [travelBtn(ui)]); t.eq(hidden(W.waystones), '', b.id + ' chosen: the bar lies on no bench'); t.ok(inCard(), b.id + ' chosen: all of the bar shows'); }
        ui.closeMenu(true); t.frames(1);
        t.D.spawn('slime', 8, 180); t.D.last.noticed = true;   // (with its line the bar is at its tallest)
        openMap(t);
        for (const b of W.waystones) { clickBench(ui, b); t.frames(1); t.ok(/chasing/.test(bar(ui).textContent), b.id + ': refused'); await look('home map refused ' + b.id, [travelBtn(ui), bar(ui).querySelector('small')]); t.eq(hidden(W.waystones), '', b.id + ' refused: nor then'); t.ok(inCard(), b.id + ' refused: all of the bar shows'); }
        ui.closeMenu(true); t.clearEnemies(); t.frames(1);
        // third person, on every bench: he and the Spiral behind him can be seen beside the card, or over it
        t.D.setView('tp', { instant: true });
        for (const b of W.waystones) {
          t.clearEnemies(); t.game.spawnT = 60; sitDown(t, b); t.frames(3); await t.nextFrame();
          const V = new t.THREE.Vector3(), s = Math.sin(b.facing), c = Math.cos(b.facing), out1 = (y, u, d) => { const p = [b.x + c * u + s * d, b.y + y, b.z - s * u + c * d]; V.set(...p).project(t.game.camera); return t.game.kit.behindCard(...p) || Math.abs(V.x) > 1 || Math.abs(V.y) > 1; };
          const gone = Object.entries({ Spiral: [BENCH.eye, 0, BENCH.back], 'its left end': [BENCH.seat, -0.9, 0], 'its right end': [BENCH.seat, 0.9, 0], head: [1.35, 0, 0.35], boots: [0.25, 0, 0.35] }).filter(([, p]) => out1(...p)).map(([k]) => k);
          t.eq([ui.menu, gone.join()].join(' '), 'bench ', b.id + ', third person: he and his bench are in the picture');
          ui.closeMenu(true); t.frames(60);
        }
        t.D.setView('fp', { instant: true });
        await sandbox(t); Object.assign(S.flags, { jettyOpen: true, ch7: true, ch8: true, ch13: true, ch14: true }); S.items.chart = 1;
        openMap(t); ui.setMapTab('world'); t.frames(1); await t.nextFrame();
        const L = ui.chart.labels;
        t.ok(L.length >= 7 && L.every((a, i) => L.every((q, j) => j <= i || Math.abs(a.x - q.x) >= a.w + q.w || Math.abs(a.y - q.y) >= a.h + q.h)), 'its names stand apart', L.map((q) => q.id));
      } finally { input.setDevice(was); t.D.setView('fp', { instant: true }); delete S.items.chart; for (const f of ['ch8', 'ch13', 'ch14', 'ch7', 'jettyOpen']) delete S.flags[f]; if (ui.menu) ui.closeMenu(true); t.frames(1); }
      const bad = out.filter((x) => x[1]);
      t.eq(JSON.stringify(bad), '[]', 'forbidden overlaps (' + innerWidth + '×' + innerHeight + ')');
    }],
    ...counterLayout,   // S-092
  ], { desc: 'the benches\' card, the map with a bench chosen and the chart at this viewport (S-080)', prepare: { view: 'fp', pose: 'spawn' }, heavy: true });
}
