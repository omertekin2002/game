// Lamplighter benches, fast travel and the map card's tabs in the page (S-080; registered by js/debug/tests.js; only loaded with
// ?debug=1). Everything plays in the sandbox, on its West Bench (b1) and East Bench (b2); the rules alone are
// tests/travel.test.js and tests/chart.test.js.
//   travel  Use on b1 sits Pip down (hearts, key, wake flag, toast, save; the potions stay), in both cameras, and Esc gets him up
//           on his feet; the card lists the benches and takes him to another; a save on the seat Continues in front of it; dizzy
//           wakes him at the last bench, at home by the Great Tree; the map card: b1 chosen by click, by pad and by keyboard, and
//           Travel; refused with its line while an enemy is near; the tabs by Q / E, LB / RB, click and tap; the sketch, the
//           chart, its fog; nothing left behind by a session's end; no key turns up twice.
//   travel-layout  hud.audit() with the seated card, a bench chosen on the map and the chart open, at this viewport (heavy: CI
//           runs it at 1920x1080 and 390x844), and that every control is on the screen and big enough for a thumb on a phone.
import { store } from '../../core.js';
import { SAVE_KEY } from '../../data.js';
import { EV } from '../../events.js';
import { audit } from '../../hud/hud.js';
import { REALMS } from '../../realms/index.js';
import { benchFront } from '../../travel.js';
import { SIT, TRAVEL_T } from '../../travel-mod.js';
import { angDiff } from '../../util.js';

const dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const visible = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
/** into the sandbox, nothing found there, an old chart nobody has */
async function sandbox(t) {
  const S = t.game.S;
  S.travel = {}; S.potions = 1;
  for (const k of ['wake:sandbox', 'jettyOpen', 'ch7', 'ch8', 'mainEnding']) delete S.flags[k];
  delete S.items.chart;
  await t.D.realm('sandbox');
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
  const c = ui.mapCard, r = c.cv.getBoundingClientRect(), k = r.width / c.cw;
  c.cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2 + b.x * c.sc * k, clientY: r.top + r.height / 2 + b.z * c.sc * k }));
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
      t.ok(!pl.swordPivot.visible && pl.inner.position.y > -0.45 + SIT.lift - 0.03, 'up on the seat, the sword put away', pl.inner.position.y);
      if (pl.rig) t.ok(pl.rig.legL.rotation.x < -1.2, 'his legs in front of him', pl.rig.legL.rotation.x);
      t.press('pause');
      let near = 9; for (let i = 0; i < 60; i++) { t.frames(1); near = Math.min(near, view.armLen); }
      t.ok(near > 1.8, 'on its way round the camera never runs into the bench', near);
      t.ok(pl.state === 'normal' && Math.abs(angDiff(view.yaw, b1.facing)) < 0.1 && pl.swordPivot.visible, 'up, the camera behind him', [pl.state, view.yaw]);
      const over = () => { const q = game.camera.position; return [+((q.x - b1.x) * Math.sin(b1.facing) + (q.z - b1.z) * Math.cos(b1.facing)).toFixed(2), +(q.y - pl.pos.y).toFixed(2), +view.armLen.toFixed(2)]; };
      t.ok(over()[1] > 1.5 && over()[2] > 2, 'and over the bench, not in it', over());
      t.game.travel.go(t.game.travel.menu()[0]); till(t, () => !game.trans && !t.game.travel.going, 180); t.frames(5);
      t.ok(over()[1] > 1.5 && over()[2] > 2, 'the same after a trip', over());
      D.setView('fp', { instant: true });
    }],
    ['the seated card: this bench and the others; a row travels in a second of leaves, no realm swap, saved', async (t) => {
      const { game, ui } = t, { S, W, b1, b2, T } = await sandbox(t), card = ui.benchCard;
      sitDown(t, b1);
      const rows = () => [...card.el.querySelectorAll('.brow')].map((b) => b.querySelector('span:not(.ico):not(.ifb)').textContent + (b.disabled ? '!' : ''));
      t.eq(rows().join(), 'Sandbox · West Bench!', 'alone: only where he is');
      t.ok(/Find another bench/.test(card.no.textContent), 'and what to do about it', card.no.textContent);
      card.input({ ...t.input, menuNav: () => 0, menuPressed: (a) => a === 'interact', cancel: () => false, held: () => false }, 1 / 60); t.frames(1);
      t.ok(!ui.menu, 'the chosen button gets up'); t.frames(40);
      sitDown(t, b2);
      t.eq(rows().join(), 'Sandbox · West Bench,Sandbox · East Bench!', 'both, in order');
      const swaps = t.events(EV.REALM).length, hp = (S.hp = 3);
      let leafy = 0, frames = 0;
      t.press('interact'); t.frames(1);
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
      F.jettyOpen = F.ch7 = true;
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
      for (const k of ['ch8', 'ch13', 'ch14']) F[k] = true;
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
    ['getting up works from every way the card can close, and an interrupted sit leaves nothing; no module error', async (t) => {
      const { game, ui, D, pl } = t, { b1, T } = await sandbox(t), n0 = [...game.modErrs.values()].reduce((a, b) => a + b, 0);
      const up = (how) => { t.ok(till(t, () => pl.state === 'normal' && !T.seat, 60) >= 0 && dist(pl.pos, benchFront(game.world, b1)) < 0.05, how + ': up', [pl.state, pl.pos.x]); };
      sitDown(t, b1); t.press('map'); t.frames(1); t.eq(ui.menu, null, 'the map key closes it'); up('map key');
      sitDown(t, b1); ui.benchCard.el.querySelector('.bup').click(); t.frames(1); up('Get up');
      sitDown(t, b1); { const o = ui.benchCard.el; o.shownAt = 0; for (const type of ['pointerdown', 'click']) o.dispatchEvent(new MouseEvent(type, { bubbles: true })); } t.frames(1); up('a click beside the card');
      sitDown(t, b1); ui.benchCard.card.dispatchEvent(new MouseEvent('click', { bubbles: true })); t.frames(1); t.eq(ui.menu, 'bench', 'a click on the card is not one');
      await D.realm('home'); // refused: a card is open
      t.eq(game.realms.id, 'sandbox', 'no realm swap from under the card');
      game.realms.homeNow(); t.frames(2);
      t.ok(pl.state === 'normal' && !T.seat && !T.low, 'home at once: he is on his feet', [pl.state, T.seat]);
      if (ui.menu) ui.closeMenu(true); t.frames(2);
      await D.realm('sandbox'); t.frames(2);
      t.eq(game.world.interact.filter((o) => o.kind === 'bench').length, 2, 'still two benches');
      // a last heart lost under the fade to the seat: he is dizzy, not seated
      const b = game.world.waystones[1];
      T.sit(b); t.frames(3); game.S.hp = 0; game.playerDown(); t.frames(30);
      t.ok(!T.seat && ui.menu !== 'bench', 'dizzy on the way down: no seat, no card', [T.seat, ui.menu]);
      till(t, () => pl.state === 'normal' && !game.trans, 400);
      t.eq([...game.modErrs.values()].reduce((a, q) => a + q, 0), n0, 'no module error');
    }],
  ], { desc: 'Lamplighter benches, fast travel and the map card\'s tabs (S-080)', prepare: { view: 'fp', pose: 'spawn', freeze: false } });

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
        for (const b of [b1, b2]) { clickBench(ui, b); t.frames(1); await look('map ' + b.id, [travelBtn(ui), ...ui.mapEl.querySelectorAll('.mtab, [data-close]')]); }
        const br = bar(ui).getBoundingClientRect(), c = ui.mapCard, r = c.cv.getBoundingClientRect();
        t.ok(br.top > r.top + r.height / 2 + b2.z * c.sc + 14 || br.bottom < r.top + r.height / 2 + b2.z * c.sc - 14, 'its bar is not over the bench');
        ui.setMapTab('world'); t.frames(1);
        await look('sketch', ui.mapEl.querySelectorAll('.cchart, .ccap, .mtab, [data-close]'));
        t.near(ui.chart.cw / ui.chart.ch, 1.6, 0.01, 'the chart keeps its shape');
        ui.closeMenu(true); t.frames(1);
        S.items.chart = 1;
        openMap(t); ui.setMapTab('world'); t.frames(1);
        await look('chart', ui.mapEl.querySelectorAll('.cchart, .ccap, .mtab, [data-close]'));
        const L = ui.chart.labels;
        t.ok(L.length >= 7 && L.every((a, i) => L.every((q, j) => j <= i || Math.abs(a.x - q.x) >= a.w + q.w || Math.abs(a.y - q.y) >= a.h + q.h)), 'its names stand apart', L.map((q) => q.id));
      } finally { input.setDevice(was); delete S.items.chart; for (const f of ['ch8', 'ch13', 'ch14', 'ch7', 'jettyOpen']) delete S.flags[f]; if (ui.menu) ui.closeMenu(true); t.frames(1); }
      const bad = out.filter((x) => x[1]);
      t.eq(JSON.stringify(bad), '[]', 'forbidden overlaps (' + innerWidth + '×' + innerHeight + ')');
    }],
  ], { desc: 'the benches\' card, the map with a bench chosen and the chart at this viewport (S-080)', prepare: { view: 'fp', pose: 'spawn' }, heavy: true });
}
