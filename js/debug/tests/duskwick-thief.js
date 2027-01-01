// S-090: the in-page tests of the Lamp Thief: the knock, the glimpse on the Tower's stair (js/content/scenes/duskwick.js ch8-thief), the
// figure (js/starkin.js) and his page in the Field Notes. thiefTests(arrive) → the test list: `arrive(t)` enters the land and resolves to
// { from: [x, z, y] (on the way up, more than 2 m before the top of the flight; y its floor, for the decks lie over each other), starts: [[x, z], ...]
// (places on the top's floor within 2 m of it where the scene may find him, under the ledge too), door (the Tower door's W.interact record),
// flat: his way up is no stair, at: [x, z, yaw] where he stands before the door, open: [x, z, yaw] (open ground, 3 m clear ahead), away: [x, z] (elsewhere in the land), off() }.
// The `story` suite runs them in the sandbox round a stand-in (littleTower); the land's own suite can run the same list at the real Tower.
import { hasPart } from '../../props.js';
import * as THREE from 'three';
import { SAVE_KEY } from '../../data.js';
import { store } from '../../core.js';
import { FLICKER, SPARKS, STATES, TINKLE } from '../../starkin.js';
import { addScenes, getScene, removeScenes } from '../../scenes.js';
import { TOWER_DOOR } from '../../realms/duskwick/tower.js';
import { t as text } from '../../text/index.js';
import { angDiff, yawOf } from '../../util.js';

const ID = 'ch8-thief', PLAYED = 'scene:' + ID, KEYS = ['towerKnocked', 'thiefSeen', PLAYED];
const on = (game) => !!game.cutscene && game.cutscene.id === ID;
const ear = (t, fn) => { const A = t.G.audio, had = A.sfx, out = []; A.sfx = function (n, o) { out.push([n, o]); return had.call(this, n, o); }; try { fn(); } finally { A.sfx = had; } return out; };
/** the part of a save the scene decides */
const core = (s) => JSON.stringify([s.flags, s.items, s.quests, s.coins, s.bestiary, s.seeds]);
const lights = (scene) => { let n = 0; scene.traverse((o) => { if (o.isPointLight || o.isSpotLight) n++; }); return n; };
/** what of the play HUD, or of what was on the screen before a scene, can be seen now (js/ui.js sceneUp, js/touch.js) */
export const over = (ui) => [['hearts', ui.hearts], ['counters', ui.counters], ['compass', ui.compassEl], ['map', ui.mini], ['hint', ui.coachEl], ['keys', ui.keyHintsEl], ['tool', ui.toolEl], ['banner', ui.banner], ['crosshair', ui.crossEl], ['prompt', ui.promptEl], ...ui.feed.lines.map((l) => ['feed: ' + l.e.textContent, l.e]),
  ['touch: stick', ui.root.querySelector('#touch .stick')], ...[...ui.root.querySelectorAll('#touch .tb')].map((b) => ['touch: ' + b.dataset.a, b])]
  .filter(([, e]) => { for (let q = e; q && q !== document.body; q = q.parentElement) { const c = getComputedStyle(q); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity === 0) return false; } return true; }).map(([k]) => k);
/** waits until all of `keys` are seen: they fade in by the page's own clock, slowly where the processor is the GPU → what is seen then */
export async function faded(t, keys, ms = 8000) { for (let i = 0; i < ms / 100 && !keys.every((k) => over(t.ui).includes(k)); i++) await t.wait(100); return over(t.ui); }
/** which of Pip's hands are in the picture, seen from his own eyes: the right one by the blade's tip, the left one (the Lantern in it) while it is drawn at all */
export const hands = (D) => { const v = D.vm(); return v.visible ? [v.tip[1] > -1 && 'right', v.left && 'left'].filter(Boolean).join('+') : ''; };
/** the save before the scene, Pip off the disc */
const fresh = (t, knocked) => { const at = t.game.world.sites.towerF4; t.resetPlayer(); t.D.teleport(at.x - 6, at.z, 0, 0); const F = t.game.S.flags; for (const k of KEYS) delete F[k]; if (knocked) F.towerKnocked = true; };
/** Pip put at (x, z) on the floor at height y, whatever deck lies over it */
function stand(t, x, z, y, yaw = 0, pitch = 0) {
  const pl = t.game.player;
  t.D.teleport(x, z, yaw, pitch); pl.pos.y = y; pl.prev.copy(pl.pos); pl._sim.copy(pl.pos); t.game.view.snap();
}
/** Pip walks from `from` on to the top of the flight → frames until the scene runs, or -1 */
function climb(t, P, max = 240) {
  const { game, D } = t, at = game.world.sites.towerF4;
  stand(t, ...P.from, yawOf(at.x - P.from[0], at.z - P.from[1])); t.frames(2);
  D.move(0, 1);
  let n = 0;
  for (; n < max && !on(game) && Math.hypot(game.player.pos.x - at.x, game.player.pos.z - at.z) > 0.3; n++) t.frames(1);
  D.move(0, 0);
  for (let i = 0; i < 40 && !on(game); i++) t.frames(1);
  return on(game) ? n : -1;
}
/** everything drawn that could stand before him or behind him, js/world.js's decks, ropes and posts, the Tower, trees, the ground: no sky, no light, not himself */
function solids(game) {
  const out = [], own = new Set(game.starkin.flatMap((m) => [m.root, m.glow, m.pool]));
  game.scene.updateMatrixWorld(true);
  const walk = (o) => {
    if (!o.visible || own.has(o)) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (o.isMesh && m && m.depthWrite !== false && m.visible !== false) out.push(o);
    o.children.forEach(walk);
  };
  walk(game.scene);
  return out;
}
const ray = new THREE.Raycaster(), _d = new THREE.Vector3();
/** what is hit first on the way from c to p, up to `short` m before it, or with `past` from there on to that many metres behind it: its name and how far off, or null */
function hit(list, c, p, { short = 0.3, past = 0 } = {}) {
  const l = _d.subVectors(p, c).length();
  ray.set(c, _d.divideScalar(l)); ray.near = past ? l + 0.6 : 0.05; ray.far = past ? l + past : l - short;
  const q = ray.intersectObjects(list, false)[0];
  return q ? `${q.object.name || (q.object.parent && q.object.parent.name) || q.object.type} at ${q.distance.toFixed(1)} of ${l.toFixed(1)} m` : null;
}
/** the picture of him, as drawn: what is before his wisp, his middle, his hood or his sides; what is behind him that is not the sky; and how much of its height he fills */
function picture(game, m, list) {
  const cam = game.camera, c = m.chest(new THREE.Vector3()), h = m.look.h, sx = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
  const pts = [[0, 0], [0, -0.42], [0, 0.42], [0.28, -0.1], [-0.28, -0.1]].map(([x, y]) => c.clone().addScaledVector(sx, x * h).setY(c.y + y * h));
  const top = pts[2].clone().project(cam), low = pts[1].clone().project(cam);
  return { before: pts.map((p) => hit(list, cam.position, p)).find(Boolean) || null, behind: hit(list, cam.position, c, { past: 400 }), tall: (top.y - low.y) / 2 / 0.84 };
}
/** what hides p from the eye at c: the id of the deck on the straight line between them (each at its own height: they lie over each other), or null */
function behind(W, c, p) {
  for (const b of W.bridges) for (let k = 0.01; k < 1; k += 0.004) {
    const x = c.x + (p.x - c.x) * k - b.ax, y = c.y + (p.y - c.y) * k, z = c.z + (p.z - c.z) * k - b.az, q = (x * b.dx + z * b.dz) / b.len;
    if (q < 0 || q > 1 || Math.abs(z * b.dx - x * b.dz) > b.w / 2) continue;
    const h = b.h0 + (b.h1 - b.h0) * q;
    if (y < h && y > h - 0.3) return b.id || 'a deck';
  }
  return null;
}
/** is he on the screen with nothing before him: his middle and his hood */
function inView(game, m) {
  const cam = game.camera, c = m.chest(new THREE.Vector3()), h = c.clone().setY(c.y + 0.35), q = c.clone().project(cam);
  if (!(Math.abs(q.x) < 0.8 && Math.abs(q.y) < 0.8 && q.z < 1)) return 'off the screen';
  return behind(game.world, cam.position, c) || behind(game.world, cam.position, h);
}
/** run the scene out, step(n) after each frame, the frames of `draw` really drawn → frames */
function play(t, step = () => {}, draw = []) { let n = 0; for (; n < 1500 && t.game.cutscene; n++) { t.frames(1, { draw: draw.includes(n) }); step(n); } return n; }

export function thiefTests(arrive) {
  const run = (fn) => async (t) => {
    const had = structuredClone(t.game.S.flags), P = await arrive(t);
    if (!P) return;
    try { await fn(t, P); } finally {
      t.D.release(); t.D.move(0, 0); t.game.dropScenes(); t.game.cutscene = null; t.D.mote.clear(); if (t.ui.menu) t.ui.closeMenu(true); if (t.ui.dlg) t.ui.closeDialogue();
      t.game.settings.set('reduceMotion', false); t.game.S.flags = had; t.resetPlayer(); P.off(); t.D.setView('fp', { instant: true }); t.frames(1);
    }
  };
  return [
  ['the Lamp Thief: Knock on the Tower door, climb, and he is there: by the ledge in both views, straight up and gone; once', run(async (t, P) => {
    const { game, D, ui } = t, W = game.world, S = game.S, pl = game.player, ledge = W.sites.towerLedge, rows = {};
    fresh(t);
    t.eq(climb(t, P), -1, 'nobody is there before the knock');
    // the door
    t.resetPlayer(); D.teleport(...P.at, 0); t.frames(3);
    t.eq(game.target && game.target.label, 'Knock · Tower Door', 'the prompt');
    await t.wait(130); t.press('interact'); t.frames(2);
    t.eq(ui.dlg && ui.dlg.lines.join('|'), 'Locked. From the inside. Something in there is ticking.', 'its line');
    t.ok(!S.flags.towerKnocked, 'the knock counts once its line is read'); D.clearEvents();
    t.dlgDone();
    t.ok(S.flags.towerKnocked === true && t.events('talkEnd').length === 1 && (store.get(SAVE_KEY).flags || {}).towerKnocked === true, 'towerKnocked, told to the quests and saved');
    for (const mode of ['fp', 'tp']) {
      fresh(t, true); D.setView(mode, { instant: true }); t.frames(30); D.clearEvents();
      const L0 = lights(game.scene);
      // somebody wild on the same floor keeps it waiting; one far below, at the foot of the Tower, does not
      D.freezeAI(true); D.actors.spawn('slime', ledge.x + 4, ledge.z + 6); const wild = game.enemies[0]; wild.pos.y = W.sites.towerF4.y; wild.prev.copy(wild.pos); t.frames(40);
      if (mode === 'fp') t.eq(climb(t, P), -1, 'not with a slime 10 m off');
      wild.pos.y -= 12; wild.prev.copy(wild.pos);
      let began = false;
      const first3 = ear(t, () => { began = climb(t, P) >= 0; });
      t.ok(began, mode + ': stepping on to the top of the flight starts it');
      t.eq(first3.filter(([n]) => n === 'mote').length, 1, mode + ': one glass trill');
      const R = (rows[mode] = { top: 0, seen: 0, frames: 0, fov: 99, back: 0, lit: 1, sparks: 0 }), P0 = game.renderer.info.programs.length;
      R.made = 0;                                            // shader programs made while it plays (they go with him: count them now)
      let last = -1, first = null, up = true, gone = -1, card = null, b0 = 0; R.lean = 0;
      const sounds = ear(t, () => play(t, (n) => {
        const m = game.starkin[0], cam = game.camera;
        R.made = Math.max(R.made, game.renderer.info.programs.length - P0);
        t.ok(lights(game.scene) === L0 && !game.sky.lightHeld, mode + ': no light is added');
        t.ok(game.starkin.length <= 1 && !game.enemies.includes(m) && !game.npcs.includes(m), mode + ': he is in no list a sword or a lock reads');
        if (ui.dlg && !card) card = ui.dlg.lines.join('|');
        if (!m) { if (gone < 0) gone = n; return; }
        const bearing = yawOf(m.pos.x - pl.pos.x, m.pos.z - pl.pos.z);
        if (!first) { first = m.pos.clone(); b0 = bearing; }
        if (m.pos.y < last - 1e-6 || Math.abs(angDiff(b0, bearing)) > 1e-4) up = false;
        last = m.pos.y;
        if (m.pos.y - ledge.y > 1) R.lean = Math.max(R.lean, Math.hypot(m.pos.x - first.x, m.pos.z - first.z) / (m.pos.y - ledge.y));
        R.top = Math.max(R.top, m.pos.y - ledge.y); R.lit = Math.min(R.lit, m.lit); R.back = Math.max(R.back, -m.model.position.z);
        R.sparks = Math.max(R.sparks, game.fx.add.count('starkin')); R.fov = Math.min(R.fov, cam.fov);
        // from the first frame until he is a dot: his face and his middle on the screen, nothing in between
        if (m.pos.y - ledge.y < 25) { R.frames++; if (!inView(game, m)) R.seen++; }
      }, mode === 'fp' ? [2, 70, 145, 240] : []));
      t.ok(up, mode + ': up and only up: he drifts to neither side');
      t.ok(R.lean < 1e-6, mode + ': and plumb', R);
      t.ok(R.top > 55, mode + ': 60 m, over any roof', R);
      t.ok(R.frames > 60 && R.seen === R.frames, mode + ': in sight all the while, clear of the ledge', R);
      t.ok(R.lit <= FLICKER.lo + 0.05 && R.sparks > 5 && R.sparks <= SPARKS, mode + ': he flickers and trails sparks', R);
      t.ok(R.fov < 45, mode + ': seen from near', R);
      t.ok(gone > 0 && !game.starkin.length, mode + ': gone before the card, and nothing of him left');
      t.eq(card, text('cc.scene.thief.1'), mode + ': the card');
      t.clearEnemies(); D.freezeAI(false);
      t.ok(sounds.filter(([n]) => n === 'moteTinkle').length >= 3, mode + ': his music box', sounds.length);
      t.ok(S.flags.thiefSeen === true && S.flags[PLAYED] === true, mode + ': thiefSeen');
      t.ok(ui.feedEl.textContent.includes('New in the Field Notes: The Lamp Thief'), mode + ': the feed tells of his page', ui.feedEl.textContent);
      t.eq(game.view.mode, mode, mode + ': the view he had');
      t.eq(R.made, 0, mode + ': nothing compiles while it plays');
      t.frames(90);
      t.ok(Math.abs(game.view.pitch) < 0.65 && Math.abs(game.camera.fov - game.view.baseFov()) < 0.5 && pl.state === 'normal', mode + ': the eyes come down again and the control comes back', { pitch: game.view.pitch, fov: game.camera.fov });
      t.eq(climb(t, P), -1, mode + ': once only');
    }
    t.note('the glimpse', rows);
  })],
  ['the Lamp Thief: from wherever the scene finds Pip, climbing in, on the top, under the ledge, and in Watch again: nothing is ever before him, and behind him the sky, by day and by night', run(async (t, P) => {
    const { game, D, ui } = t, W = game.world, S = game.S, pl = game.player, at = W.sites.towerF4, view = W.sites.towerView, rows = {}, seen = () => Object.assign(S.flags, { towerKnocked: true, thiefSeen: true, [PLAYED]: true });
    D.freezeAI(true); t.clearEnemies();
    const watch = (name, mode) => {
      const R = (rows[name] = { still: 0, up: 0, tall: 9, top: -9 }), before = {}, behind = {}, add = (o, k) => { if (k) o[k] = (o[k] || 0) + 1; };
      let list = null, off = 0;
      play(t, (n) => {
        const m = game.starkin[0];
        if (!m) return;
        if (!list && (list = solids(game)) && !P.flat) {   // (and from his own eye there would be: the stand-in for the Tower is not drawn)
          const eye = new THREE.Vector3(at.x, at.y + 0.88, at.z), far = [0.7, 2, 4, 8, 16, 40].map((y) => hit(list, eye, m.pos.clone().setY(m.pos.y + y)));
          t.ok(far.some(Boolean), name + ': the stair is before him from where Pip stands', far);
        }
        if (m.flight) R.up++; else R.still++;
        off = Math.max(off, Math.hypot(game.camera.position.x - view.x, game.camera.position.z - view.z));
        const q = m.chest(new THREE.Vector3()).project(game.camera);
        R.top = Math.max(R.top, q.y);
        if (q.y > 0.75 && m.flight) return;                  // (out at the top of it, 25 m up and more)
        R.high = m.pos.y - W.sites.towerLedge.y;
        add(before, inView(game, m));                        // every frame: on the screen, and no deck in the way
        if (n % 5) return;
        const p = picture(game, m, list);                    // every fifth: nothing at all that is drawn
        add(before, p.before); add(behind, p.behind); if (!m.flight) R.tall = Math.min(R.tall, p.tall);
      });
      R.pip = [pl.pos.x - at.x, pl.pos.y - at.y, pl.pos.z - at.z].map((v) => +v.toFixed(2));
      t.ok(R.still > 120 && R.up > 100, name + ': he is there, and flies', R);
      t.eq(Object.keys(before).join(' | '), '', name + ': nothing is ever before him');
      t.eq(Object.keys(behind).join(' | '), '', name + ': and behind him there is only the sky');
      t.ok(R.tall > 0.14, name + ': near enough to see who that is: he fills a seventh of the picture', R);
      t.ok(R.top > 0.75 && R.high > 25, name + ': up to the top of the picture', R);
      t.ok(off < 1.6, name + ': the one place he is seen from', off);
      if (mode) t.eq(game.view.mode, mode, name + ': the view he had');
      return R;
    };
    const hour = game.S.tod * 24;
    try {
      // on foot, the two ways in: up the fourth flight (it starts in the middle of it, under the fifth), and down on to its top from above
      for (const mode of ['fp', 'tp']) for (const h of [12, 22]) {
        fresh(t, true); D.setTime(h); D.setView(mode, { instant: true });
        if (!t.ok(climb(t, P) >= 0, `${mode} at ${h}: he climbs in`)) continue;
        t.ok(pl.pos.y < at.y - 0.3 || P.flat, `${mode} at ${h}: it finds him still on the flight`, pl.pos.y - at.y);
        watch(`${mode} at ${h}, climbing in`, mode);
      }
      D.setView('fp', { instant: true }); D.setTime(12);
      for (const [x, z] of [[at.x, at.z], ...P.starts]) {
        const name = `at ${(x - at.x).toFixed(1)}, ${(z - at.z).toFixed(1)}`;
        fresh(t); stand(t, x, z, at.y); t.frames(10); S.flags.towerKnocked = true; t.frames(3);     // he was there already when nothing kept it waiting any more
        if (t.ok(on(game), name + ': it starts')) watch(name);
      }
      // Watch again: from elsewhere in the land, and from a step past the trigger, under the ledge: the same picture
      for (const [name, x, z, y] of [['Watch again', P.away[0], P.away[1], W.ground(...P.away)], ['Watch again under the ledge', ...P.starts[0], at.y]]) {
        fresh(t); stand(t, x, z, y, 1, 0.2); t.frames(5); seen();
        const p0 = pl.pos.clone();
        if (t.ok(game.replayScene(ID) && on(game), name + ': it plays')) watch(name);
        t.near(pl.pos.distanceTo(p0), 0, 1e-6, name + ': he is back where he stood'); if (ui.menu) ui.closeMenu(true);
      }
    } finally { D.setTime(hour); }
    D.freezeAI(false);
    t.note('from everywhere', rows);
  })],
  ['the Lamp Thief: the view key does nothing while a scene runs: he stays in sight, and the view and its setting agree after it', run(async (t, P) => {
    const { game, D } = t, set = () => game.settings.get('view'), had = set();
    D.freezeAI(true); t.clearEnemies();
    try {
      for (const mode of ['fp', 'tp']) {
        fresh(t, true); D.setView(mode, { instant: true }); game.settings.set('view', mode);
        t.ok(climb(t, P) >= 0, mode + ': it starts'); t.frames(75);
        const eye = game.camera.position.clone();
        t.press('view'); t.frames(8);
        const m = game.starkin[0];
        t.ok(m && !m.flight && !inView(game, m), mode + ': V in the picture: he is still in it', m && inView(game, m));
        t.ok(eye.distanceTo(game.camera.position) < 0.3 && game.view.mode === mode, mode + ': from the same place'); t.eq(set(), mode, mode + ': the setting is untouched');
        play(t); t.frames(5);
        t.eq([game.view.mode, set()].join(), [mode, mode].join(), mode + ': the view he had, and its setting');
        t.press('view'); t.frames(2); t.ok(game.view.mode !== mode && set() === game.view.mode, mode + ': then the key works again');
      }
    } finally { game.settings.set('view', had); D.freezeAI(false); }
  })],
  ['the Lamp Thief: with motion comfort the picture stands still until he flies; its first frame is a clean one, no hand, no hint, no banner in it; after it Pip looks where he looked; a streak crosses the sky', run(async (t, P) => {
    const { game, D, ui } = t, look = (calm) => {
      game.settings.set('reduceMotion', calm); fresh(t, true); D.setView('fp', { instant: true }); t.frames(60);
      ui.toast('something from before'); ui.showBanner('A banner', 'over it');
      t.ok(climb(t, P) >= 0, 'it starts');
      const R = { pitch: game.view.pitch, yaw: game.view.yaw, at: null, moved: 0, hand: 0, hud: new Set(), streak: 0, up: 0, to: null };
      const sfx = game.sceneFx, streak = sfx.streak;   // (S-066's, from where he is)
      sfx.streak = function (from, to, bright, near) { R.streak++; R.near = near; R.up = from.y - W.sites.towerLedge.y; R.to = to.az; return streak.call(this, from, to, bright, near); };
      const W = game.world, frame = () => {
        const m = game.starkin[0], c = game.camera.position;
        if (!game.cutscene) return;
        if (D.vm().visible) R.hand++;
        for (const k of over(ui)) R.hud.add(k);
        if (m && !m.flight) { R.at = R.at || c.clone(); R.moved = Math.max(R.moved, R.at.distanceTo(c)); }
      };
      t.frames(1); frame();
      try { play(t, frame); } finally { delete sfx.streak; }
      t.frames(60); R.after = [game.view.pitch - R.pitch, angDiff(R.yaw, game.view.yaw)];
      return R;
    };
    D.freezeAI(true); t.clearEnemies();
    const R = look(false), C = look(true);
    game.settings.set('reduceMotion', false); D.freezeAI(false);
    t.ok(R.moved > 1 && R.moved < 1.6, 'the picture eases in on him', R.moved);
    t.ok(C.moved < 0.02, 'not with motion comfort', C.moved);
    for (const q of [R, C]) {
      t.eq([q.hand, [...q.hud].join()].join(), '0,', 'neither the hand nor any of the HUD in it, from its first frame to its last');
      t.ok(Math.abs(q.after[0]) < 0.02 && Math.abs(q.after[1]) < 0.02, 'after it he looks where he looked', q.after);
    }
    t.ok(R.streak === 1 && C.streak === 1 && R.up > 50 && Number.isFinite(R.to) && R.near > 1, 'one streak across the sky, from high over the ledge to the sky isle, big where it leaves', [R.streak, C.streak, R.up, R.to, R.near]);
    ui.notices.hideBanner(); ui.feed.clear();
  })],
  ['the Lamp Thief: skipped at any time it leaves the save of the watched one; cut off in the middle it never happened, and begins again', run(async (t, P) => {
    const { game, D, ui } = t, S = () => game.S;
    fresh(t, true); t.ok(climb(t, P) >= 0, 'it starts'); play(t); t.frames(5);
    const want = core(S());
    for (const at of [1, 100, 190, 300]) {
      fresh(t, true); D.setView(at === 100 ? 'tp' : 'fp', { instant: true });
      t.ok(climb(t, P) >= 0, at + ': it starts'); t.frames(at); t.ok(on(game), at + ': still on');
      D.hold('interact'); t.frames(60); D.release('interact'); t.frames(5);
      t.ok(!game.cutscene && !game.starkin.length && !ui.dlg, at + ': skipped, he is gone');
      t.eq(core(S()), want, at + ': the save of the watched one');
      t.eq(core(store.get(SAVE_KEY)), want, at + ': stored');
      t.frames(80); t.ok(Math.abs(game.camera.fov - game.view.baseFov()) < 0.5 && Math.abs(game.view.pitch) < 0.65, at + ': the look comes down', [game.camera.fov, game.view.pitch]);
    }
    fresh(t, true); game.save(true);
    t.ok(climb(t, P) >= 0, 'again'); t.frames(150); t.eq(game.starkin.length, 1, 'he is there');
    const cut = structuredClone(store.get(SAVE_KEY)), up = cut.py != null; t.ok(up || game.world.realm !== 'duskwick', 'saved on the top of the flight', cut.py);   // (the sandbox's stand-in for the Tower goes with its world)
    D.loadSave(cut);
    for (let i = 0; i < 20000 && (game.realms.busy || game.trans || ui.dlg); i++) { if (ui.dlg) t.dlgDone(); else if (!game.trans || game.trans.phase !== 'hold') t.frames(1); else await t.wait(0); }
    // (all or nothing, js/scenes.js `whole`: the save is the moment it began, so he Continues on the top of the flight, and it begins again)
    t.ok(!S().flags.thiefSeen && !S().flags[PLAYED] && S().flags.towerKnocked, 'Continue in the middle of it: not seen yet', S().flags);
    if (!up) { t.ok(!game.cutscene && !game.starkin.length, '… and nothing of him is left'); return; }
    D.freezeAI(true); t.clearEnemies(); let n = 0; while (n < 120 && !on(game)) { t.frames(1); n++; }
    t.ok(on(game) && game.cutscene.run.i < 5 && game.starkin.length <= 1, 'it begins again, from its beginning, with one of him', [n, game.cutscene && game.cutscene.run.i, game.starkin.length]);
    play(t); t.frames(5); t.ok(!game.starkin.length && core(S()) === want, 'and comes to the same end'); D.freezeAI(false);
  })],
  ['the Lamp Thief: Watch again plays it at the Tower from anywhere in the land, changing nothing, and Pip is back where he stood; in another land the book says where', run(async (t, P) => {
    const { game, D, ui } = t, S = game.S, pl = game.player, W = game.world;
    fresh(t, true); Object.assign(S.flags, { thiefSeen: true, [PLAYED]: true });
    t.resetPlayer(); D.teleport(P.away[0], P.away[1], 1, 0.2); t.frames(5); game.autosaveT = 0;
    const lore = () => { D.press('journal', 0); t.frames(2); const J = ui.journal; J.setTab('lore'); t.frames(1); const i = J.rows.findIndex((r) => r.id === ID); if (i >= 0) J.select(i); return { J, row: J.rows[i], b: J.detEl.querySelector('[data-a="replay"]'), busy: (J.detEl.querySelector('.jbusy') || {}).textContent }; };
    let L = lore();
    t.eq(L.row && L.row.title, 'A Light on the Tower', 'its row in the Lore tab');
    t.ok(L.b && !L.b.disabled, 'Watch again');
    game.save(true);
    const spot = [pl.pos.x, pl.pos.y, pl.pos.z, game.view.yaw, game.view.pitch], still = () => JSON.stringify({ ...S, tod: 0, playTime: 0 }), before = still(), kept = () => JSON.stringify({ ...store.get(SAVE_KEY), tod: 0, playTime: 0 }), stored = kept();
    L.b.click(); t.frames(2);
    t.ok(on(game) && game.cutscene.run.replay, 'it plays');
    // the page is hidden, or closed, in the middle of it: what is stored is Pip where he stood
    t.frames(100); t.ok(on(game) && Math.hypot(pl.pos.x - spot[0], pl.pos.z - spot[2]) > 2, 'he is on the stair for it');
    const put = () => { const q = store.get(SAVE_KEY); return JSON.stringify([q.px, q.pz, q.facing, q.pitch, q.realm]); }, stood = put();
    window.dispatchEvent(new Event('beforeunload')); t.eq(put(), stood, 'closed in the middle: his spot and his look are the old ones');
    game.save(true); t.eq(put(), stood, 'any other save too');
    const f = W.sites.towerView; let near = 9, seen = 0;
    play(t, () => { near = Math.min(near, Math.hypot(game.camera.position.x - f.x, game.camera.position.z - f.z)); if (game.starkin.length) seen++; });
    t.ok(near < 0.1 && seen > 100, 'seen from the place it is always seen from', { near, seen });
    [pl.pos.x, pl.pos.y, pl.pos.z, game.view.yaw, game.view.pitch].forEach((v, i) => t.near(v, spot[i], 1e-6, 'Pip as he stood ' + i));
    t.ok(ui.menu === 'journal' && ui.journal.tab === 'lore', 'the book is open again'); ui.closeMenu(true); t.frames(2);
    t.near(game.camera.position.x, pl.pos.x, 0.3, 'and the camera is with him');
    t.eq(still(), before, 'the save is unchanged'); t.eq(kept(), stored, 'the stored one too');
    // another land
    const d = getScene(ID); removeScenes(ID); addScenes([{ ...d, realm: 'archwater' }]);
    try {
      L = lore();
      t.ok(L.b.disabled && L.busy === text('ui.lore.away', { name: 'archwater' }), 'elsewhere: not here, and where', L.busy);
      t.ok(!game.playScene(ID, { replay: true }) && !game.cutscene, 'nothing plays');
    } finally { ui.closeMenu(true); removeScenes(ID); addScenes([d]); }
  })],
  ['the Lamp Thief: no swing touches him, no lock finds him, nothing stops at him (charter A5)', run(async (t, P) => {
    const { game, D } = t, pl = game.player, sword = () => { t.resetPlayer(); D.teleport(...P.open, -0.1); D.clearEvents(); for (let k = 0; k < 3; k++) { t.press('attack'); t.frames(22); } return t.events('hit').length; };
    D.freezeAI(true); t.clearEnemies();
    const [x, z, yaw] = P.open, sx = Math.sin(yaw), sz = Math.cos(yaw);
    for (const view of ['fp', 'tp']) {
      D.setView(view, { instant: true }); D.teleport(x, z, yaw, 0);   // (a creature far from Pip is let go)
      D.actors.spawn('slime', x + sx * 1.1, z + sz * 1.1, { face: true }); t.frames(40);
      t.ok(sword() > 0, view + ': the three swings do reach that far (a slime stands there)'); t.clearEnemies(); game.pickups.forEach((p) => p.remove()); game.pickups = [];
      for (const state of Object.keys(STATES)) {
        const m = game.addStarkin('mote', { x: x + sx * 1.1, y: game.world.ground(x + sx * 1.1, z + sz * 1.1), z: z + sz * 1.1, yaw: yaw + Math.PI, state });
        t.ok(m && m.hittable === false && m.lockable === false, state + ': not hittable, not lockable');
        const at = m.pos.clone(), sounds = ear(t, () => t.eq(sword(), 0, `${view} ${state}: no hit`));
        t.ok(!t.events('clink').length && !t.events('kill').length && !sounds.some(([n]) => n === 'hit' || n === 'clink'), `${view} ${state}: not a sound of one`, sounds.map(([n]) => n));
        t.ok(m.pos.equals(at) && m.state === state && m.lit === 1, `${view} ${state}: it does not even startle him`);
        t.ok(!game.lockCandidates({ cone: 180, range: 50 }).length && !game.pickLock(), `${view} ${state}: no lock`);
        t.resetPlayer(); D.teleport(x, z, yaw, 0); t.frames(3);
        t.ok(!game.target, `${view} ${state}: no prompt`, game.target && game.target.label);
        D.move(0, 1); t.frames(45); D.move(0, 0);
        t.ok((pl.pos.x - x) * sx + (pl.pos.z - z) * sz > 1.8, `${view} ${state}: Pip walks through`, [pl.pos.x - x, pl.pos.z - z]);
        m.remove();
      }
    }
    D.freezeAI(false);
  })],
  ['the Lamp Thief: his light: the three forms, the flicker 9 times a second, tears, no lamp of his own, his music box higher the nearer; nothing left behind', run(async (t, P) => {
    const { game, D } = t, [x, z, yaw] = P.open, G0 = game.scene.children.length, L0 = lights(game.scene), y = game.world.ground(x, z);
    t.resetPlayer(); D.teleport(x, z, yaw, -0.1); t.frames(2);
    const put = (state, d = 2) => game.addStarkin('mote', { x: x + Math.sin(yaw) * d, y, z: z + Math.cos(yaw) * d, yaw: yaw + Math.PI, state });
    for (const [state, K] of Object.entries(STATES)) {
      const m = put(state), shown = ['glints', 'hood', 'skull', 'eyes', 'brows', 'mouth', 'cowl', 'brooch', 'pendant'].filter((k) => m.nodes[k].visible);
      t.eq(shown.sort().join(), [...K.show].sort().join(), state + ': what shows');
      let tris = 0; m.root.traverseVisible((o) => { if (o.isMesh && o.material !== m.nodes.cloak.children[1].material && !o.material.isShaderMaterial) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; t.ok(!o.castShadow, state + ': no shadow'); });
      const most = hasPart('mote_hood') ? 8000 : 1500;   // (his painted kit, tools/art/mote; the code's own shapes)
      t.ok(tris > 800 && tris <= most, `${state}: at most ${most} triangles`, tris);
      t.frames(120);
      t.eq(lights(game.scene), L0, state + ': no light of the scene');
      let lo = 9, hi = -9; for (let i = 0; i < 120; i++) { t.frames(1); const h = m.root.position.y - y; lo = Math.min(lo, h); hi = Math.max(hi, h); }
      t.ok(Math.abs(hi - lo - 0.3) < 0.02 && Math.abs((hi + lo) / 2 - 0.2) < 0.02, state + ': he hovers 0.2 m up and bobs 0.3 m in 2 s', [lo, hi]);
      m.remove(); m.remove();
    }
    const flick = () => { const m = put('open'), k = []; m.flicker(); for (let i = 0; i < 60; i++) { t.frames(1); k.push(m.lit); } m.remove(); return { lo: Math.min(...k), hi: Math.max(...k.slice(0, 47)), dips: k.filter((v, i) => i > 0 && i < 59 && v < k[i - 1] && v <= k[i + 1]).length, end: k[59] }; };
    let F = flick();
    t.ok(F.lo >= 0.6 && F.lo < 0.65 && F.hi <= 1 && F.dips >= 6 && F.dips <= 8 && F.end === 1, 'upset: 0.6 to 1, 9 times a second for 0.8 s', F);
    game.settings.set('reduceMotion', true); F = flick(); game.settings.set('reduceMotion', false);
    t.ok(F.dips === 1 && F.lo >= 0.6 && F.end === 1, 'with motion comfort: one slow dip', F);
    const c = put('open'); c.cry(2); let most = 0; for (let i = 0; i < 150; i++) { t.frames(1); most = Math.max(most, game.fx.add.count('starkin')); }
    t.ok(most >= 5 && most <= SPARKS, 'he cries sparks, ' + SPARKS + ' at most', most);
    c.remove(); t.frames(60);
    // the music box
    const ks = {};
    for (const d of [2, 10, 18, 24]) { const m = game.addStarkin('mote', { x, y: y + d, z, state: 'cloaked' }); const s = ear(t, () => t.frames(121)).filter(([n]) => n === 'moteTinkle'); ks[d] = [s.length, s[0] && +s[0][1].k.toFixed(2)]; m.remove(); }
    t.ok(ks[24][0] === 0 && [2, 10, 18].every((d) => ks[d][0] >= 3 && ks[d][0] <= 4) && ks[2][1] > ks[10][1] && ks[10][1] > ks[18][1], `every ${TINKLE.every} s within ${TINKLE.r} m, higher the nearer`, ks);
    t.eq(game.scene.children.length, G0, 'nothing of theirs is left in the scene');
    t.ok(game.addStarkin('shellby', {}) === null, 'nobody else is a Starkin');
  })],
  ['the Field Notes: the Lamp Thief under Friends once he was seen: his face, his card, Hoot\'s note, no count, and none in the counter', run(async (t) => {
    const { game, D, ui } = t, best = () => { D.press('journal', 0); t.frames(2); ui.journal.setTab('bestiary'); t.frames(1); const J = ui.journal; return { J, secs: [...J.listEl.querySelectorAll('.jsec')].map((e) => e.textContent), n: J.listEl.querySelector('.jbcount').textContent, i: J.rows.findIndex((r) => r.key === 'thief') }; };
    fresh(t); let B = best(); const n0 = B.n;
    t.ok(!B.secs.includes('Friends') && B.i < 0, 'no Friends before', B.secs); ui.closeMenu(true); t.frames(1);
    game.S.flags.thiefSeen = true; B = best();
    t.eq(B.secs.at(-1), 'Friends', 'the last heading'); t.eq(B.n, n0, 'the counter is of creatures and guardians');
    B.J.select(B.i); t.frames(1);
    const el = B.J.detEl, row = B.J.listEl.querySelector('[data-key="thief"]');
    t.eq(row.querySelector('.jtt').textContent, 'The Lamp Thief', 'his row'); t.eq(el.querySelector('.jdt').textContent, 'The Lamp Thief', 'his page');
    t.eq(el.querySelector('.jhoot').textContent, 'The Lamp Thief. A little cloaked light, seen once, going up. I have started a page. It is mostly a drawing of up.', 'Hoot\'s note');
    t.ok(!el.querySelector('.jbcounts') && !el.querySelector('.jclover'), 'no counts, no crayon');
    t.eq(el.querySelector('.jblands').textContent, 'Duskwick', 'where');
    t.ok(!/mote/i.test(ui.journal.card.textContent), 'nobody knows his name yet');
    const art = !t.G.assets.noassets.length, im = [row.querySelector('img'), el.querySelector('.jbimg')];
    if (art) { for (let i = 0; i < 60 && im.some((q) => !q.naturalWidth); i++) await t.wait(50); t.ok(im[0].naturalWidth === 512 && im[1].naturalWidth === 384, 'the paintings', im.map((q) => q.src)); }
    t.ok(!!el.querySelector('.jbfb svg'), 'and the drawing behind it');
    ui.closeMenu(true);
  })],
  ];
}

/** the glimpse staged in another realm (before going there: the swap warms up whoever the realm's scenes bring) → off() */
export function stageThief(realm) {
  const d = getScene(ID);
  removeScenes(ID); addScenes([{ ...d, realm }]);
  return () => { removeScenes(ID); addScenes([d]); };
}
/** the sandbox made into the Tower's west side for a test (steps/M09-M12.md R40, S-084b's sizes): the top of the fourth flight on the ground; 6 m over it the
 *  window ledge, 3.1 m to the side, at the Tower's wall; the sixth flight coming down over the fourth, and the walkway from its top, right over Pip's head, to the
 *  ledge; the door → what thiefTests asks of `arrive` */
export function littleTower(t) {
  const W = t.game.world, x = 0, z = -14, y = W.hAt(x, z), up = y + 6, lx = x + 3, lz = z + 0.9, had = W.sites, q = 1.2 / Math.SQRT2;
  const px = lx - Math.SQRT2, pz = lz + Math.SQRT2;   // 0.8 m off its edge, away from the Tower
  W.sites = { towerF4: { x, z, y }, towerLedge: { x: lx, z: lz, y: up }, towerPerch: { x: px, z: pz, y: up }, towerView: { x: px + 0.7, z: pz + 7.5, y: up - 3.4 } };
  const decks = [
    W.addBridge(lx + q, lz - q, lx - q, lz + q, up, up, 3, 'ledge'), W.addBridge(x, z - 7, x, z, up - 3, up, 1.2, 'f6'), W.addBridge(x - 0.6, z, x + 2.2, z, up, up, 1.2, 'walkway'),
  ];
  for (const b of decks) b.arch = 0;
  const wall = W.addDynamicCollider({ kind: 'test_tower', x: x + 7.4, z: z - 3.5, r: 4.5, y0: y - 12, y1: y + 16 });
  const door = W.addInteract('door', -9, -4, { ...TOWER_DOOR, r: 1.6, h: 2.2 });
  return {
    from: [x, z - 5, W.hAt(x, z - 5)], starts: [[1.5, 0.8], [1.1, 0.4], [1.8, 0.7], [1.5, 0.3], [1.1, 1], [0.6, 1], [0, -1], [0, 1.5], [-1.5, 0]].map(([a, b]) => [x + a, z + b]),
    flat: true, door, at: [-9, -2.6, Math.PI], open: [0, 12, 0], away: [4, 16],   // (flat: its flight is the ground)
    off() { W.sites = had; if (had === undefined) delete W.sites; for (const b of decks) W.bridges.splice(W.bridges.indexOf(b), 1); wall.active = false; W.colliders.splice(W.colliders.indexOf(wall), 1); W.interact.splice(W.interact.indexOf(door), 1); },
  };
}
