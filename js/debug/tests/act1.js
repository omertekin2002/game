// Act I in-page suite (registered by js/debug/tests.js; only loaded with ?debug=1): the Catchers' handover (S-005, S-006),
// Shellby's myth instalments (S-008), the Great Tree's seed boughs (S-009) and the village theme's layers (S-010).
//   act1   Grumble Shroom's first win: it sits down, says its three lines, holds its Starseed out and the shipped item-get
//          gives it; its scene is handover-woods, with CUTSCENE and SCENE_END events and the scene flag (S-034); Talk until
//          the bloom (Grumble's before lines and his placed line); Continue keeps him sitting; a save written mid-scene, or a
//          v6 save migrated with its seed uncollected, replays the handover on Talk; getting dizzy during the sit still
//          respawns Pip; the bloom shows the three as watchers at their plaza marks and then sends them to nap for the
//          rematch (S-006); the boughs blossom one per placed seed (S-009), at once on Continue and within 10 s of a Place
//          beat, each cluster shows from the plaza, and the boughs, the healed parts and the thornvine rings add at most 4
//          main-pass draw calls per view (one budget sweep); the village theme's layer level reads 0, 1, 2, 2, 3 across the
//          five fixtures and 3 after the third Place beat (S-010); the healed states per fixture (at once on Continue), a
//          placement healing within 10 s with its one sound, the lighthouse back to shipped at nellHome, and the Cairn's
//          night pulse and hum (S-011); Mote's light on the sky isle is on night 0, hidden on night 1 and by day, in the one
//          sky-sprite draw (S-011b), and the running clock adds a day at 05:00; each villager's memory line and Shellby's
//          instalment are said once (S-008, S-012); the thornvine rings: the starter sword bounces with its line and the
//          ring's rustle plays within 8 m; the Shiny Sword cuts one in three hits (a hit count resets after 4 s), the gem
//          pouch inside opens once for 15 gems, and Continue keeps both (S-013)
// The saves come from tests/fixtures/saves/ (act1-fresh, act1-1seed, act1-2seed, act1-3carried, act1-bloomed), loaded
// with G.debug.loadSave.
import { Vector4 } from 'three';
import { SAVE_KEY, HANDOVER, CATCHER_TALK, SEEDS, BOSSES, SEED_ORDER, INSTALMENTS, NPCS, HOOT_STAR, MEMORY_LINES } from '../../data.js';
import { WATCH, watchPose } from '../../cutscenes.js';
import { store } from '../../core.js';
import { SAVE_VERSION } from '../../save.js';
import { combat as TC } from '../../tune.js';
import { yawOf } from '../../util.js';
import { objective } from '../../hud/nav.js';
import { BOUGHS, BOUGH, HEAL_SC } from '../../scatter.js';
import { HEAL as WP9_HEAL } from '../../world-mod.js';
import { HEAL as ACT1_HEAL, HEAL_SOUND, healFor } from '../../act1-mod.js';
import { perfLocations } from '../debug.js';
import { KIND as SKY_KIND } from '../../sky.js';
import { shapeDist } from '../../world-collide.js';
import { GATES, gateFlag } from '../../gates.js';

const FIX = {};
/** a save fixture by name (fetched once from the served repo) → a fresh copy */
async function fixture(name) {
  if (!FIX[name]) {
    const r = await fetch(new URL('../../../tests/fixtures/saves/' + name + '.json', import.meta.url));
    FIX[name] = await r.json();
  }
  return structuredClone(FIX[name]);
}
/** Continue `obj` (G.debug.loadSave) and run the session fade-in and its greeting out */
function load(t, obj) {
  const { D, game } = t;
  D.loadSave(obj);
  for (let i = 0; i < 200 && (game.trans || game.ui.dlg); i++) { if (game.ui.dlg) t.dlgDone(); t.frames(3); }
  t.resetPlayer();
  t.frames(2);
}
/** run frames until cond() (at most max) → frames run, or -1 */
function until(t, cond, max) {
  for (let i = 0; i < max; i++) { if (cond()) return i; t.frames(1); }
  return cond() ? max : -1;
}
/** the cutscene c is Catcher id's handover scene (S-034: the scene handover-<id>, js/content/scenes/home.js) */
const handing = (c, id = null) => !!c && c.type === 'scene' && (id ? c.id === 'handover-' + id : /^handover-/.test(c.id));
/** from act1-fresh: walk into Catcher `id`'s arena (Grumble's by default), beat it (killBoss) and run up to the handover
 *  cutscene → { b, frames } */
async function toHandover(t, id = 'woods') {
  const { D, game } = t, name = BOSSES[id].name;
  load(t, await fixture('act1-fresh'));
  t.ok(D.toBoss(id) === id, 'toBoss(' + id + ')');
  t.frames(2);
  const a = game.world.arenas[id];
  D.move(0, 1);
  const walk = until(t, () => { const p = game.player.pos; D.look(yawOf(a.x - p.x, a.z - p.z), 0); return !!game.fight; }, 15 * 60);
  D.move(0, 0);
  t.ok(walk >= 0 && game.fight && game.fight.id === id, 'walking in started the ' + id + ' fight', { walk });
  until(t, () => game.fight && game.fight.phase === 'fight', 10 * 60);
  const b = game.fight.boss;
  D.clearEvents();
  t.ok(D.killBoss(), 'killBoss');
  t.frames(1);
  t.ok(b.sitting && b.dying && !b.dead, name + ' sits down (no burst)', { sitting: b.sitting, dead: b.dead });
  const n = until(t, () => handing(game.cutscene, id), 3 * 60);
  t.ok(n >= 55 && n <= 75, 'the sit takes 1.0 s, then the handover starts', { n });
  return { b, frames: n };
}
/** read the open dialogue box (only this one: the item-get opens right after the handover's last line) with Use
 *  presses → its lines */
function readLines(t) {
  const ui = t.game.ui, d = ui.dlg, lines = d ? d.lines.slice() : [];
  for (let i = 0; i < 80 && d && ui.dlg === d; i++) { t.D.press('interact', 0); t.frames(3); }
  return lines;
}
/** record the sound names played (G.audio.sfx) while fn runs */
async function sounds(t, fn) {
  const A = t.G.audio, log = [];
  if (!A || typeof A.sfx !== 'function') { await fn(log); return log; }
  const orig = A.sfx;
  A.sfx = function (n, o) { log.push(n); return orig.call(this, n, o); };
  try { await fn(log); } finally { A.sfx = orig; }
  return log;
}

/** S-013: stand `dist` m from thornvine ring `id`'s centre on open ground, facing it, enemies cleared → the ring */
function atRing(t, id, dist = 3) {
  const { game, D } = t, W = game.world, ring = W.thorns.find((r) => r.id === id);
  t.clearEnemies(); t.resetPlayer();
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, x = ring.x + Math.sin(a) * dist, z = ring.z + Math.cos(a) * dist;
    if (!W.walkable(x, z) || W.colliders.some((c) => c.active !== false && c.post !== id && shapeDist(c, x, z) < 0.8)) continue;
    D.teleport(x, z, yawOf(ring.x - x, ring.z - z), 0);
    t.frames(2);
    return ring;
  }
  t.ok(false, 'no open ground round ' + id);
  return ring;
}
/** one swing (a press, then frames until it is over and the combo has lapsed) */
function swingOnce(t) {
  const pl = t.game.player;
  t.press('attack'); t.frames(2);
  until(t, () => pl.state !== 'attack', 60);
  t.frames(30);
}
/** the main-pass draw calls of the current view with the thornvine groups drawn and hidden (restored to shown) */
function thornCalls(game) {
  const gs = [...game.scenery.thorns.values()].map((T) => T.group), withT = mainCalls(game);
  for (const g of gs) g.visible = false;
  const without = mainCalls(game);
  for (const g of gs) g.visible = true;
  return { with: withT, without, d: withT - without };
}
const feedLines = (game) => game.ui.feed.lines.filter((l) => !l.out).map((l) => l.e.textContent);

/** a Catcher's first win from act1-fresh, watched through (story.md #I.2): the sit, its three lines with its name and
 *  portrait, the Starseed held out, the shipped item-get, the flags and the save; it stays sat */
async function handover(t, id) {
  const { D, game, ui } = t, S = () => game.S, name = BOSSES[id].name;
  let b;
  const sit = await sounds(t, async () => { ({ b } = await toHandover(t, id)); });
  t.note('sfx', sit);
  t.ok(sit.includes('bossSit') && !sit.includes('bossPop') && !sit.includes('bossDie'), 'the sit sounds bossSit; no bossPop / bossDie', sit);
  t.ok(b.root.parent === game.scene && game.bosses[id] === b && b.state === 'sat', name + ' stays on the island, sat (the root not removed)', { state: b.state });
  t.ok(t.events('bossDefeated').some((p) => p.id === id), 'BOSS_DEFEATED for ' + id);
  t.ok(!game.pickups.some((p) => p.kind === 'seed'), 'no Starseed pickup');
  t.ok(game.player.state === 'frozen' && t.events('cutsceneStart').some((p) => p.type === 'scene' && p.id === 'handover-' + id), 'Pip frozen, CUTSCENE_START handover');
  t.ok(typeof game.skipScene === 'function', 'the handover can be skipped (game.skipScene)');
  const cur = D.scene.current();
  t.ok(cur && cur.id === 'handover-' + id && cur.replay === false, 'G.debug.scene.current(): the handover, not a replay', cur);
  // wait 1.0 s, then lines 1 and 2 with the Catcher's name and portrait
  const hold = until(t, () => !!ui.dlg, 90);
  t.ok(hold >= 50 && hold <= 62, 'the first lines after the 1.0 s hold', { hold, step: game.cutscene && game.cutscene.step, t: game.cutscene && game.cutscene.t });
  const say = HANDOVER[id].map((l) => l.text), shown = [];
  t.eq(ui.dlg.name, name, 'speaker name'); t.eq(ui.dlg.portrait, BOSSES[id].key, 'speaker portrait');
  shown.push(...readLines(t));
  t.eq(JSON.stringify(shown), JSON.stringify(say.slice(0, 2)), 'lines 1 and 2');
  // the seed rises out of the Catcher and is held out in front of it at 1.4 m
  const c = game.cutscene;
  t.ok(handing(c, id) && c.seed, 'the Starseed rises out of ' + name);
  t.ok(until(t, () => !!ui.dlg, 60) >= 30, 'held out over 0.6 s, then line 3');
  const sp = c.seed.position, f = { x: Math.sin(b.facing), z: Math.cos(b.facing) };
  t.near(sp.y - b.arena.h, 1.4, 0.05, 'held at 1.4 m');
  t.near((sp.x - b.pos.x) * f.x + (sp.z - b.pos.z) * f.z, b.r + 0.6, 0.1, 'held out 0.6 m in front');
  shown.push(...readLines(t));
  t.eq(shown[2], say[2], 'line 3');
  // the shipped item-get
  t.ok(!game.cutscene && ui.dlg && game.player.state === 'item', 'the item-get follows');
  const item = readLines(t);
  t.eq(item[0], 'You got the ' + SEEDS[id].name + '!', 'the shipped item-get text');
  t.ok(/^Bring it to the pedestal by the Great Tree\. 2 more to find!$/.test(item[1]), 'the shipped second line', item);
  t.ok(t.events('itemGet').length === 1 && t.events('collect').some((p) => p.kind === 'seed'), 'ITEM_GET and COLLECT seed once');
  t.ok(game.player.state === 'normal' && t.events('cutsceneEnd').some((p) => p.type === 'scene' && p.id === 'handover-' + id), 'control back, CUTSCENE_END handover');
  const end = t.events('sceneEnd').find((p) => p.id === 'handover-' + id);
  t.ok(end && !end.skipped && !end.replay, 'SCENE_END { skipped: false, replay: false }', end);
  t.ok(![...shown, ...item].some((l) => /defeat/i.test(l)), 'no "defeat" in what is shown');
  t.eq(S().seeds[id], 1, 'S.seeds.' + id); t.eq(S().flags['calm:' + id], 1, 'calm:' + id + ' (the first one calmed)'); t.eq(S().flags['handover:' + id], true, 'handover:' + id);
  t.ok(game.bosses[id] === b && b.state === 'sat', 'still sat');
  t.ok(!game.pickups.some((p) => p.kind === 'seed'), 'still no seed pickup');
  const saved = store.get(SAVE_KEY);
  t.ok(saved.seeds[id] === 1 && saved.flags['handover:' + id] === true && saved.flags['calm:' + id] === 1, 'saved', saved.flags);
  const sceneKey = 'scene:handover-' + id;
  t.eq(saved.flags[sceneKey], true, sceneKey + ' saved');
  // the fight winds down and the vines drop
  t.ok(until(t, () => !game.fight, 5 * 60) >= 0 && game.vines[id].target === 0, 'the fight ends, the vines drop');
  // budgets per view: the arena after the win (recorded, FP)
  const r = game.renderer;
  game.render(1, 0); const ar = r.info.autoReset; r.info.autoReset = false; r.info.reset(); r.render(game.scene, game.camera); r.info.autoReset = ar;
  t.note('arenaAfterWin', { calls: r.info.render.calls, tris: r.info.render.triangles });
}

// ---------------------------------------------------------------- S-009 seed boughs
const BOUGH_NAMES = BOUGHS.map((b) => b.name);
/** the bough cards of `name` in world space (centres) and the instance scales of its leaf and blossom cards */
function boughCards(game, name) {
  const Bo = game.scenery.boughs, M = new t3.Matrix4();
  const out = [];
  Bo.group.updateWorldMatrix(true, true);
  for (const c of Bo.cards) {
    if (c.b.name !== name) continue;
    // the scale is the first column's length (Matrix4.decompose reads a zero-scale matrix as scale 1)
    const sc = (m) => { m.getMatrixAt(c.slot, M); const e = M.elements; return Math.hypot(e[0], e[1], e[2]); };
    const sb = sc(Bo.bloom), sl = sc(Bo.leaf);
    out.push({ p: Bo.group.localToWorld(c.p.clone()), bloom: sb / c.s, leaf: sl / c.s });
  }
  return out;
}
let t3 = null;
let G_ = null;
/** fraction of `name`'s card centres in clear sight of the camera: a ray to each one hits nothing of the Tree group (the
 *  GLB or procedural tree, wp9's crown lobes and moss; wp9's alpha leaf curtains and the boughs themselves left out) */
function sight(game, name) {
  const T = game.scenery.greatTree, Bo = game.scenery.boughs, cam = game.camera, rc = new t3.Raycaster(), d = new t3.Vector3();
  const wp9 = G_.debug.wp9 && G_.debug.wp9.objects(), curtains = wp9 && wp9.crown && wp9.crown.cards;
  const occ = [];
  T.group.updateWorldMatrix(true, true);
  T.group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    let vis = true;
    for (let q = o; q && q !== T.group.parent; q = q.parent) if (!q.visible || q === Bo.group) { vis = false; break; }
    if (vis && o !== curtains) occ.push(o);
  });
  const cards = boughCards(game, name);
  let seen = 0;
  for (const c of cards) {
    d.copy(c.p).sub(cam.position);
    const L = d.length();
    rc.set(cam.position, d.normalize()); rc.far = L - 0.35;
    if (!rc.intersectObjects(occ, false).length) seen++;
  }
  return seen / cards.length;
}
/** main-pass draw calls of the current view (the shadow map not redrawn). The grass window is filled first: its tiles are made a
 *  few a frame, by the clock, and flowers that came up between two counts were one call more in the second */
// (one pixel of the canvas is drawn: a call counts the same, and in software WebGL dozens of whole frames queued up minutes that a later test then waited for. The perf
// module looks for new objects every 2 s of real time only, and a new one has no place in the world before its first draw (game.render only
// prepares it): asked for here, and drawn once first, or an ink line past its fade (cullInk) is in one count and not in the next)
function mainCalls(game) {
  const r = game.renderer, au = r.shadowMap.autoUpdate, ar = r.info.autoReset, sc = r.getScissor(new Vector4()), st = r.getScissorTest();   // the loop runs with autoReset off (main.js): put it back
  try {
    r.setScissor(0, 0, 1, 1); r.setScissorTest(true);
    const w7 = game.modules.find((m) => m && m.name === 'wp7-perf');
    if (w7) w7.scanObjects();
    game.render(1, 0); r.render(game.scene, game.camera); game.render(1, 0);
    if (w7 && w7.grassOn && w7.grass && w7.grass.on) w7.grass.update(game.camera, 0, true);
    r.shadowMap.autoUpdate = false; r.info.autoReset = false; r.info.reset();
    r.render(game.scene, game.camera);
    return r.info.render.calls;
  } finally { r.info.autoReset = ar; r.shadowMap.autoUpdate = au; r.setScissor(sc); r.setScissorTest(st); }
}

// ---------------------------------------------------------------- S-011 healed states
const wp9Mod = (game) => game.modules.find((m) => m && m.name === 'wp9-world');
/** the healed-state uniforms as drawn: the rings' glow terms, the lighthouse heal add, the beam's day term, the crystal
 *  multiplier, and what is shown */
function healGpu(game) {
  const sc = game.scenery, w = wp9Mod(game), R = sc.rings;
  return {
    ring: R ? [+R.mat.userData.glowK.value.x.toFixed(4), +R.mat.userData.glowK.value.y.toFixed(4)] : null,
    lampAdd: +w.mats.lmShores.userData.heal.add.value.toFixed(4), beamDay: +w.beamDay.value.toFixed(4),
    crystalMul: +w.mats.lmPeaks.userData.heal.mul.value.toFixed(4),
    // the owners' state (group.visible also reads false while WP7's distance culler hides a far group)
    moss: !!(w.moss && w.moss.shown), spring: !!(sc.spring && sc.spring.on),
  };
}
/** the main-pass draw calls of the current view with the S-011 parts drawn and with them hidden */
function healCalls(game) {
  const sc = game.scenery, w = wp9Mod(game);
  // [name, object, the owner's visibility]: restored to the owner's state (reading `visible` back would bake WP7's
  // distance culling into it)
  const parts = [['rings', sc.rings && sc.rings.mesh, true], ['moss', w.moss && w.moss.group, !!(w.moss && w.moss.shown)], ['spring', sc.spring && sc.spring.group, !!(sc.spring && sc.spring.on)]].filter((q) => q[1]);
  const withH = mainCalls(game), by = {};
  for (const [n, o, own] of parts) { o.visible = false; by[n] = withH - mainCalls(game); o.visible = own; }
  for (const q of parts) q[1].visible = false;
  const without = mainCalls(game);
  for (const [, o, own] of parts) o.visible = own;
  return { with: withH, without, d: withH - without, by };
}

// ---------------------------------------------------------------- S-011b Mote's light

export default function register(suite) {
  suite('act1', [
    ['Grumble handover: sits, three lines, seed held out, item-get', (t) => handover(t, 'woods')],
    ['talk until the bloom (Grumble, and his placed line)', async (t) => {
      const { game, D, ui } = t;
      const talkTo = (id) => {
        const b = game.bosses[id], a = b.arena, ang = yawOf(a.outside.x - b.pos.x, a.outside.z - b.pos.z), d = b.r + 1.0;
        D.teleport(b.pos.x + Math.sin(ang) * d, b.pos.z + Math.cos(ang) * d, ang + Math.PI, 0);
        D.lookAt(b.pos.x, a.h + TC.aimPts.guardian[0] * b.height, b.pos.z);
        t.frames(3);
        return game.target;
      };
      for (const id of ['woods']) {
        const name = BOSSES[id].name, s = await fixture('act1-fresh');
        s.bosses[id] = true; s.seeds[id] = 1; s.flags = { ['calm:' + id]: 1, ['handover:' + id]: true };
        load(t, s);
        const tg = talkTo(id);
        t.ok(tg && tg.o === game.bosses[id], 'the sat ' + name + ' is the Use target', tg && tg.label);
        t.eq(tg && tg.label, 'Talk · ' + name, 'the prompt');
        const before = CATCHER_TALK[id].before.map((l) => l.text), got = [];
        for (let i = 0; i < 3; i++) {
          t.press('interact'); t.frames(2);
          t.ok(ui.dlg && ui.dlg.name === name && ui.dlg.portrait === BOSSES[id].key && ui.dlg.lines.length === 1, 'one box with the name and portrait of ' + name);
          got.push(...readLines(t)); t.frames(10); talkTo(id);
        }
        t.eq(JSON.stringify(got), JSON.stringify([before[0], before[1], before[0]]), name + ': the before lines in turn');
        t.ok(!game.cutscene && game.S.seeds[id] === 1, 'a Talk changes nothing');
      }
      load(t, await fixture('act1-1seed'));
      t.ok(game.bosses.woods && game.bosses.woods.sat, 'act1-1seed: he sits');
      talkTo('woods');
      t.press('interact'); t.frames(2);
      t.eq(readLines(t)[0], CATCHER_TALK.woods.placed[0].text, 'his seed placed: the placed line');
    }],
    ['Continue keeps him sitting', async (t) => {
      const { game, D } = t;
      await toHandover(t);
      D.scene.skip(); t.dlgDone(); t.frames(5);
      t.ok(game.S.flags['handover:woods'] === true, 'handed over');
      game.save(true);
      const obj = store.get(SAVE_KEY);
      load(t, obj);
      const b = game.bosses.woods, a = game.world.arenas.woods;
      t.ok(b && b.sat && b.state === 'sat' && b.dying && !b.dead, 'Grumble is sat after Continue', b && { state: b.state });
      const d = Math.hypot(b.pos.x - a.x, b.pos.z - a.z), toOut = Math.hypot(b.pos.x - a.outside.x, b.pos.z - a.outside.z);
      t.near(d, 3, 0.01, '3 m from the arena centre');
      t.ok(toOut < Math.hypot(a.x - a.outside.x, a.z - a.outside.z), 'toward the entrance');
      t.ok(game.dynamicColliders(game.player).some((c) => c.x === b.pos.x && c.z === b.pos.z), 'his collider is kept');
      t.ok(!game.pickups.some((p) => p.kind === 'seed'), 'no seed pickup');
      // walking into the arena starts nothing; a sword hit does nothing
      const p0 = b.pos.clone();
      D.teleport(a.x, a.z, 0, 0); t.frames(30);
      t.ok(!game.fight && b.state === 'sat' && b.hit(5, a.x, a.z) === null && b.pos.distanceTo(p0) < 1e-9, 'no fight, no hit, he never moves');
    }],
    ['a save written mid-scene replays the handover on Talk, and so does a v6 save migrated with its seed uncollected', async (t) => {
      const { game, D, ui } = t;
      for (const v6 of [false, true]) {
        const s = await fixture('act1-fresh'), tag = v6 ? 'v6: ' : '';
        if (v6) { s.v = 6; delete s.flags; }   // beaten in v6, seed not picked up yet: v7Flags marks handover:woods while seeds.woods stays 0
        s.bosses.woods = true;                 // beaten, no seed, no handover flag
        load(t, s);
        if (v6) t.ok(game.S.v === SAVE_VERSION && game.S.flags['handover:woods'] === true && game.S.flags['calm:woods'] === 1 && !game.S.seeds.woods, 'migrated with handover:woods and no seed', game.S.flags);
        const b = game.bosses.woods;
        t.ok(b && b.sat && !game.pickups.some((p) => p.kind === 'seed'), tag + 'he sits; no seed pickup');
        if (!v6) {
          const o = objective(game.world, game.S, game.player.pos);
          t.ok(o && o.id === 'arena-woods' && o.text === 'Talk to Grumble Shroom', 'the objective: talk to him', o);
        }
        const a = b.arena, ang = yawOf(a.outside.x - b.pos.x, a.outside.z - b.pos.z), d = b.r + 1.0;
        D.teleport(b.pos.x + Math.sin(ang) * d, b.pos.z + Math.cos(ang) * d, ang + Math.PI, 0);
        D.lookAt(b.pos.x, a.h + TC.aimPts.guardian[0] * b.height, b.pos.z); t.frames(3);
        t.eq(game.target && game.target.label, 'Talk · Grumble Shroom', tag + 'the prompt');
        t.press('interact'); t.frames(2);
        t.ok(handing(game.cutscene, 'woods') && ui.dlg, tag + 'Talk replays the handover' + (v6 ? ' despite the migrated handover:woods' : ' from its lines'));
        if (v6) t.ok(D.scene.skip(), 'skip to the item-get');
        else {
          const say = HANDOVER.woods.map((l) => l.text), shown = [...readLines(t)];
          until(t, () => !!ui.dlg, 60); shown.push(...readLines(t));
          t.eq(JSON.stringify(shown), JSON.stringify(say), 'the three lines');
        }
        t.ok(ui.dlg && ui.dlg.lines[0] === 'You got the ' + SEEDS.woods.name + '!', tag + 'then the item-get');
        t.dlgDone();
        t.ok(game.S.seeds.woods === 1 && game.S.flags['handover:woods'] === true && game.S.flags['calm:woods'] === 1, tag + 'the seed and the flags', game.S.flags);
      }
    }],
    ['getting dizzy during the sit still respawns Pip and Talk recovers the seed', async (t) => {
      const { game, D, ui } = t;
      load(t, await fixture('act1-fresh'));
      try {
        D.god(false);
        t.ok(D.toBoss('woods') === 'woods', 'toBoss(woods)');
        t.frames(2);
        const a = game.world.arenas.woods;
        D.move(0, 1);
        until(t, () => { const p = game.player.pos; D.look(yawOf(a.x - p.x, a.z - p.z), 0); return !!game.fight; }, 15 * 60);
        D.move(0, 0);
        until(t, () => game.fight && game.fight.phase === 'fight', 10 * 60);
        const b = game.fight.boss;
        t.ok(D.killBoss(), 'killBoss');
        t.frames(10);   // mid-sit: a lingering hit downs Pip
        game.S.hp = 1;
        t.ok(game.playerHurt(2, a.x, a.z, 0, 'ring'), 'hit during sit');
        t.eq(game.player.state, 'dizzy', 'Pip is dizzy at 0 HP');
        t.ok(until(t, () => b.sat, 2 * 60) >= 0, 'Grumble finishes sitting');
        t.ok(!game.cutscene && game.player.state === 'dizzy', 'dizzy preserved, handover deferred');
        t.ok(until(t, () => game.player.state === 'normal' && !game.trans, 8 * 60) >= 0, 'Pip respawns');
        t.eq(game.S.hp, game.S.maxHp, 'full HP after respawn');
        t.ok(game.bosses.woods === b && b.sat && !game.S.seeds.woods, 'Grumble still sat with seed pending');
        const ang = yawOf(a.outside.x - b.pos.x, a.outside.z - b.pos.z), d = b.r + 1.0;
        D.teleport(b.pos.x + Math.sin(ang) * d, b.pos.z + Math.cos(ang) * d, ang + Math.PI, 0);
        D.lookAt(b.pos.x, a.h + TC.aimPts.guardian[0] * b.height, b.pos.z); t.frames(3);
        t.press('interact'); t.frames(2);
        t.ok(handing(game.cutscene, 'woods') && ui.dlg, 'Talk replays handover after respawn');
        t.ok(D.scene.skip(), 'skip to item-get');
        t.dlgDone();
        t.eq(game.S.seeds.woods, 1, 'seed recovered after respawn');
      } finally { D.god(true); }
    }],
    ['bloom: the three watch from their marks, then nap', async (t) => {
      const { game, D, ui } = t, W = game.world;
      load(t, await fixture('act1-3carried'));
      t.ok(SEED_ORDER.every((id) => game.bosses[id] && game.bosses[id].sat), 'before the bloom all three sit');
      const real = Object.fromEntries(SEED_ORDER.map((id) => [id, game.bosses[id]]));
      D.setView('tp', { instant: true });   // the budget is measured in TP at the card
      t.ok(D.cutscene('place') && game.cutscene && game.cutscene.type === 'place', 'placing the last seed');
      t.ok(until(t, () => game.cutscene && game.cutscene.type === 'ending', 20 * 60) >= 0, 'the ending starts');
      // the watchers: one per Catcher, at its mark (a clear walkable spot within WATCH.reach m), on the ground, facing the
      // Tree, at 0.6 × its size; the real ones stay sat in their arenas
      const ws = game.watchers || [], Tr = W.greatTree || { x: 0, z: 0 }, rows = {};
      t.eq(ws.map((w) => w.id).sort().join(), 'peaks,shores,woods', 'three watchers, one per Catcher');
      for (const w of ws) {
        const m = WATCH.marks[w.id], p = w.root.position, off = Math.hypot(p.x - m[0], p.z - m[1]), room = game.colliderRoom(p.x, p.z, WATCH.clear);
        const yaw = yawOf(Tr.x - p.x, Tr.z - p.z), dyaw = Math.abs(Math.atan2(Math.sin(w.root.rotation.y - yaw), Math.cos(w.root.rotation.y - yaw)));
        rows[w.id] = { x: +p.x.toFixed(2), z: +p.z.toFixed(2), off: +off.toFixed(2), room: +room.toFixed(2), h: +w.height.toFixed(2) };
        t.ok(w.root.parent === game.scene && off <= WATCH.reach + 1e-6, w.id + ': within ' + WATCH.reach + ' m of its mark', rows[w.id]);
        t.ok(W.walkable(p.x, p.z) && room >= WATCH.clear, w.id + ': walkable, ≥ 3 m from every collider', rows[w.id]);
        t.near(p.y, W.ground(p.x, p.z), 1e-6, w.id + ': on the ground');
        t.ok(dyaw < 1e-6, w.id + ': facing the Tree', { dyaw });
        t.near(w.root.scale.x, WATCH.scale, 1e-9, w.id + ': 0.6 × its size');
        t.near(w.height, real[w.id].height * WATCH.scale, 1e-6, w.id + ': 0.6 × the boss\'s in-game height');
        t.ok(real[w.id].sat && real[w.id].root.parent === game.scene && w.root !== real[w.id].root, w.id + ': the real one stays in its arena');
      }
      t.note('marks', rows);
      // the bloom poses (render side): Grumble's small bobs, Frostbun's hop, Pinch's hat doff
      t.ok(until(t, () => game.cutscene.stage >= 1, 10 * 60) >= 0, 'the bloom');
      const peak = { woods: 0, peaks: 0, shores: 0 };
      for (let i = 0; i < 60; i++) {
        t.frames(1);
        for (const w of game.watchers) peak[w.id] = Math.max(peak[w.id], w.id === 'shores' ? w.root.rotation.x : w.root.position.y - w.y);
      }
      t.note('poses', peak);
      t.ok(peak.woods > 0.05 && peak.woods <= 0.08 + 1e-6, 'Grumble: a small bob (≤ 0.08 m)', peak);
      t.ok(peak.peaks > 0.3 && peak.peaks <= 0.4 + 1e-6, 'Frostbun: a 0.4 m hop', peak);
      t.ok(peak.shores > 12 * Math.PI / 180 && peak.shores <= 15 * Math.PI / 180 + 1e-6, 'Pinch: tips forward 15°', peak);
      t.ok(game.watchers.every((w) => Math.abs(w.root.position.y - w.y) < 1e-6 && w.root.rotation.x === 0), 'all still again after the poses');
      t.near(watchPose('woods', 0.15).dy, 0.08, 1e-9, 'watchPose: Grumble at the top of a bob');
      t.near(watchPose('woods', 0.45).dy, 0.08, 1e-9, 'watchPose: his second bob');
      t.near(watchPose('peaks', 0.25).dy, 0.4, 1e-9, 'watchPose: Frostbun at the top of his hop');
      t.near(watchPose('shores', 0.3).tilt, 15 * Math.PI / 180, 1e-9, 'watchPose: Pinch at 15°');
      // the ending card: budgets per view (TP, main pass: shadow map not redrawn) with the three actors
      t.ok(until(t, () => ui.menu === 'ending', 30 * 60) >= 0, 'the ending card');
      t.ok(game.watchers && game.watchers.length === 3, 'the watchers stay through the card');
      const r = game.renderer, main = () => {
        game.render(1, 0);
        const au = r.shadowMap.autoUpdate, ar = r.info.autoReset;
        r.shadowMap.autoUpdate = false; r.info.autoReset = false; r.info.reset();
        r.render(game.scene, game.camera);
        r.info.autoReset = ar; r.shadowMap.autoUpdate = au;
        return { calls: r.info.render.calls, tris: r.info.render.triangles };
      };
      const withW = main();
      for (const w of game.watchers) w.root.visible = false;
      const without = main();
      for (const w of game.watchers) w.root.visible = true;
      t.note('endingCardTP', { with: withW, without, watchers: withW.calls - without.calls });
      t.ok(withW.calls <= 200, 'the ending view: ≤ 200 main-pass draw calls with the three actors (TP)', withW);
      const roots = game.watchers.map((w) => w.root);
      ui.endingT -= 1600;
      t.press('interact'); t.frames(3);
      t.ok(game.S.ending === true && ui.menu !== 'ending', 'the ending closed');
      t.ok(!game.watchers && roots.every((q) => !q.parent), 'the watchers are gone after the card');
      const b = game.bosses.woods;
      t.ok(b && b.rematch === true && b.state === 'sleep' && !b.sat, 'Grumble naps for the rematch', b && { rematch: b.rematch, state: b.state, sat: b.sat });
      t.eq(Object.keys(game.bosses).filter((id) => game.bosses[id].rematch && game.bosses[id].state === 'sleep').sort().join(), 'peaks,shores,woods', 'all three nap');
      t.ok(!Object.values(game.bosses).some((q) => q.sat), 'no Catcher sits after the bloom');
      D.setView('fp', { instant: true });
    }],
    ['boughs per fixture: none in act1-fresh, north, east and south in act1-bloomed; west never', async (t) => {
      const { game, G } = t;
      t3 = t.THREE;
      t.ok(G.debug.tree && typeof G.debug.tree.boughs === 'function', 'G.debug.tree.boughs()');
      const Bo = game.scenery.boughs;
      t.ok(Bo && Bo.leaf.isInstancedMesh && Bo.bloom.isInstancedMesh && Bo.leaf.count === 56 && Bo.bloom.count === 56, 'two instanced card meshes of 56 (14 per bough)', Bo && { leaf: Bo.leaf.count, bloom: Bo.bloom.count });
      t.ok(Bo.group.parent === game.scenery.greatTree.group, 'the boughs are children of the Tree group');
      t.ok(!Bo.leaf.castShadow && !Bo.bloom.castShadow, 'cards cast no shadow');
      t.note('tris', Bo.tris); t.note('H', Bo.H);
      t.note('radius', Object.fromEntries(Bo.list.map((b) => [b.name, +b.R.toFixed(2)])));
      const want = {
        'act1-fresh': [], 'act1-bloomed': ['north', 'east', 'south'],
      };
      for (const [fx, on] of Object.entries(want)) {
        load(t, await fixture(fx));
        const got = G.debug.tree.boughs();
        t.eq(JSON.stringify(got), JSON.stringify(Object.fromEntries(BOUGH_NAMES.map((n) => [n, on.includes(n)]))), fx + ': blossomed boughs');
        for (const n of BOUGH_NAMES) {
          const cs = boughCards(game, n), b = on.includes(n);
          t.ok(cs.every((c) => Math.abs(c.bloom - (b ? 1 : 0)) < 1e-4 && Math.abs(c.leaf - (b ? 0 : 1)) < 1e-4), fx + ': ' + n + (b ? ' in blossom' : ' in leaf') + ' at once (Continue)', cs.slice(0, 2));
        }
      }
    }],
    ['a placement blossoms within 10 s', async (t) => {
      const { game, G, D } = t;
      t3 = t.THREE;
      load(t, await fixture('act1-3carried'));
      t.eq(JSON.stringify(G.debug.tree.boughs()), JSON.stringify({ north: true, east: true, south: false, west: false }), 'act1-3carried: north and east');
      D.clearEvents();
      t.ok(D.cutscene('place'), 'the Place beat starts');
      const n = until(t, () => G.debug.tree.boughs().south, 10 * 60);
      t.ok(n >= 0 && n <= 10 * 60, 'the south bough blossoms within 10 s of the Place beat', { frames: n });
      t.ok(t.events('cutsceneEnd').some((p) => p.type === 'place'), 'on CUTSCENE_END place');
      const p0 = boughCards(game, 'south');
      t.ok(p0.every((c) => c.bloom < 0.2), 'it grows from nothing', p0.slice(0, 2));
      t.frames(Math.round(0.75 * 60));
      const mid = boughCards(game, 'south');
      t.ok(mid.every((c) => c.bloom > 0.3 && c.leaf < 0.8 && c.leaf > 0.2), 'half way: blossom growing, leaf shrinking', mid.slice(0, 2));
      t.frames(Math.round(0.8 * 60));
      const end = boughCards(game, 'south');
      t.ok(end.every((c) => Math.abs(c.bloom - 1) < 1e-4 && c.leaf < 1e-4), 'after 1.5 s: in full blossom', end.slice(0, 2));
      t.ok(G.debug.tree.boughs().west === false, 'west stays in leaf');
      t.ok(until(t, () => game.cutscene && game.cutscene.type === 'ending' && game.cutscene.stage >= 1, 20 * 60) >= 0, 'the bloom follows');
      t.eq(JSON.stringify(G.debug.tree.boughs()), JSON.stringify({ north: true, east: true, south: true, west: false }), 'the three stay blossomed through the bloom');
      t.ok(game.scenery.boughs.bloom.visible && game.scenery.boughs.group.visible, 'and drawn');
    }],
    ['each cluster shows from the plaza (FP at (0, 9); the north one from (0, −12))', async (t) => {
      const { game, D } = t, W = game.world, T = W.greatTree;
      t3 = t.THREE; G_ = t.G;
      load(t, await fixture('act1-bloomed'));
      const rows = {};
      for (const b of game.scenery.boughs.list) {
        const c = game.scenery.greatTree.group.localToWorld(b.c.clone()), [ex, ez] = b.eye;
        D.teleport(ex, ez, yawOf(c.x - ex, c.z - ez), 0);
        t.frames(2);
        D.lookAt(c.x, c.y, c.z); t.frames(2);
        game.render(1, 0);
        rows[b.name] = +sight(game, b.name).toFixed(2);
      }
      t.note('sight', rows);
      for (const b of BOUGHS) t.ok(rows[b.name] >= 0.5, b.name + ': at least half its cards in clear sight from (' + b.eye.join(', ') + ')', rows);
      t.ok(BOUGHS.filter((b) => b.name !== 'north').every((b) => b.eye[0] === 0 && b.eye[1] === 9), 'all but the north one from (0, 9)');
      t.ok(T && Math.abs(T.z + 1.5) < 1e-6, 'the Tree at z −1.5');
    }],
    ['budgets: the boughs, the healed parts and the thornvine rings each add at most 4 main-pass calls per view; the ones that draw stay within 200 (S-009, S-011, S-013)', async (t) => {
      const { game, D } = t, W = game.world, Bo = game.scenery.boughs;
      t3 = t.THREE;
      load(t, await fixture('act1-bloomed'));          // every bough (its blossom and leaf cards), the healed parts and the rings drawn
      const HEAL_AT = ['arena-woods', 'arena-peaks', 'hilltop'], THORN_AT = ['woods', 'shores', 'arena-woods', 'arena-shores'];
      // each family is measured where it always was: the boughs at the village and the arenas, the healed parts at the two
      // arenas and the hilltop, the rings at the Woods, the Shores and both arenas; the Woods ring close up and the Summit
      // (the Cairn and its spring) are measured as views of their own
      const measure = (view, fam) => {
        const row = { view };
        if (fam.boughs) { const withB = mainCalls(game); Bo.group.visible = false; row.boughs = withB - mainCalls(game); Bo.group.visible = true; }
        if (fam.thorns) row.thorns = thornCalls(game);
        if (fam.heal) row.heal = healCalls(game);
        return row;
      };
      const rows = [], wasSpawnT = game.spawnT;
      D.setTime(12); D.freezeTime(true); D.freezeAI(true);
      game.spawnT = Infinity;   // no enemy spawns while measuring (js/spawn.js: one try every 1.3 s, frozen AI or not)
      try {
        for (const L of perfLocations(W).filter((l) => l.name === 'village' || l.arena || HEAL_AT.includes(l.name) || THORN_AT.includes(l.name))) {
          const fam = { boughs: L.name === 'village' || !!L.arena, heal: HEAL_AT.includes(L.name), thorns: THORN_AT.includes(L.name) };
          D.teleport(L.x, L.z, L.yaw ?? Math.PI, 0); t.clearEnemies(); t.frames(10);   // the culler settles a few frames after a jump
          for (const [dir, yaw] of [['S', 0], ['E', Math.PI / 2], ['N', Math.PI], ['W', -Math.PI / 2]]) {
            D.look(yaw, 0); t.frames(3);
            rows.push(measure(L.name + '-' + dir, fam));
          }
        }
        const ring = W.thorns.find((r) => r.id === 'home:thorn-woods');
        atRing(t, ring.id, 6); D.freezeAI(true); t.frames(10);
        rows.push(measure('thorn-woods', { thorns: true }));
        const cairn = W.landmarks.find((l) => l.id === 'peaks'), sp = game.scenery.spring.data, a = Math.atan2(sp.x - cairn.x, sp.z - cairn.z), r = 6;
        D.teleport(cairn.x + Math.sin(a) * r, cairn.z + Math.cos(a) * r, a, 0); t.clearEnemies(); t.frames(10);
        D.look(a + Math.PI, 0); t.frames(3); rows.push(measure('summit-cairn', { heal: true }));
        D.lookAt(sp.x, sp.y + 0.5, sp.z); t.frames(3); rows.push(measure('summit-spring', { heal: true }));
      } finally { game.spawnT = wasSpawnT; D.freezeTime(false); D.freezeAI(false); if (game.fight) game.endFight(true); }
      t.note('views', rows);
      const over = (r) => (r.boughs || 0) > 4 || (!!r.thorns && r.thorns.d > 4) || (!!r.heal && r.heal.d > 4);
      t.ok(!rows.some(over), 'every view: at most +4 main-pass calls per family', rows.filter(over));
      t.ok(rows.every((r) => !r.thorns || r.thorns.with <= 200 || r.thorns.d === 0), 'the rings: every view ≤ 200 with them (or none drawn)', rows.filter((r) => r.thorns && r.thorns.with > 200));
      t.ok(rows.every((r) => !r.heal || r.heal.with <= 200 || r.heal.d === 0), 'the healed parts: every view ≤ 200 with them (or none drawn)', rows.filter((r) => r.heal && r.heal.with > 200));
      t.ok(rows.every((r) => !r.boughs || r.view.startsWith('village') || r.boughs === 0), 'the arenas (102-136 m out): the boughs culled (BOUGH.cull ' + BOUGH.cull + ' m to their bounds)', rows.filter((r) => r.boughs && !r.view.startsWith('village')));
      const ss = rows.find((r) => r.view === 'summit-spring'), ct = rows.find((r) => r.view === 'thorn-woods');
      t.ok(ss && ss.heal.by.spring === 2, 'the Summit view of the spring draws it in 2 calls (body + steam)', ss && ss.heal.by);
      t.ok(ct && ct.thorns.d >= 2 && ct.thorns.d <= 4, 'close up: ring and pouch drawn in 2-4 calls', ct && ct.thorns);
    }],
    ['village layers: the theme gains one instrument layer per Starseed placed (S-010)', async (t) => {
      const { G, D } = t, A = G.audio;
      t.ok(G.debug.audio && typeof G.debug.audio.layer === 'function', 'G.debug.audio.layer()');
      if (A && !A.stub && A._compile) {
        // the village compiles with its new parts (the runner fails on any console error), each event tagged with its part
        const V = A._tracks.village, c = A._compile(V), parts = {};
        for (const list of c.ev) for (const e of list) parts[e.p] = (parts[e.p] || 0) + 1;
        t.note('parts', parts);
        t.eq(JSON.stringify(V.layers), JSON.stringify({ comp: 1, arp2: 2, counter: 3, sparkle: 3 }), 'village layers');
        t.ok(['lead', 'sparkle', 'bass', 'comp', 'arp2', 'counter', 'perc'].every((p) => parts[p] > 0) && !parts.lead2 && !parts.pad, 'village parts: lead, sparkle, bass, comp, arp2, counter, perc', parts);
        t.ok(c.ev.every((list) => list.every((e) => typeof e.p === 'string')), 'every event carries its part');
        t.eq(V.counter.melody.length, V.melody.length, 'the counter melody has the melody\'s 16 bars');
        const steps = (bar) => bar.split(/\s+/).reduce((n, tok) => n + (+(tok.split(':')[1] || 1)), 0);
        t.ok(V.counter.melody.every((bar) => steps(bar) === V.sp), 'every counter bar fills its ' + V.sp + ' steps');
        const counter = [];
        for (const list of c.ev) for (const e of list) if (e.p === 'counter') counter.push(e.m);
        t.eq(counter[0], 67, 'the counter opens on G4');
        // tracks without layers keep exactly their shipped parts
        for (const name of ['woods', 'boss']) {
          const T = A._tracks[name];
          t.ok(T && !T.layers && !T.counter && !T.arp2, name + ': no layers, counter or arp2');
        }
      } else t.note('audio', 'stubbed: compile checks skipped');
      const want = { 'act1-fresh': 0, 'act1-1seed': 1, 'act1-2seed': 2, 'act1-3carried': 2, 'act1-bloomed': 3 }, got = {};
      for (const [fx, n] of Object.entries(want)) {
        if (A && A.layer) A.layer(9);             // a stale level, so the read below is what updateMusic set
        load(t, await fixture(fx));
        D.teleport(0, 9, Math.PI, 0);
        t.frames(60);                              // the region settles (0.75 s debounce) and the music follows
        got[fx] = G.debug.audio.layer();
        t.eq(got[fx], A && A.stub ? 0 : n, fx + ': layer level');
        if (A && !A.stub) t.eq(A.current, fx === 'act1-bloomed' ? 'ending' : 'village', fx + ': the village plays its theme');
      }
      // a Place beat raises the level without restarting the track
      if (A && !A.stub) {
        load(t, await fixture('act1-3carried'));
        D.clearEvents();
        t.ok(D.cutscene('place'), 'the Place beat starts');
        const n = until(t, () => t.events('cutsceneEnd').some((p) => p.type === 'place'), 20 * 60);
        t.ok(n >= 0, 'the Place beat ends', { frames: n });
        t.eq(G.debug.audio.layer(), 3, 'after the third seed: level 3');
      }
    }],
    ['healed states per fixture: nothing before its seed, each region at once on Continue (S-011)', async (t) => {
      const { game, G, D } = t;
      t.ok(typeof G.debug.heal === 'function', 'G.debug.heal()');
      const sc = game.scenery, rings = game.world.reasons.find((r) => r.id === 'home:reason-rings').rings.flat();
      t.ok(sc.rings && sc.rings.mesh.isInstancedMesh && sc.rings.n === rings.length && sc.rings.mesh.count === rings.length, 'the fairy rings: one InstancedMesh of their ' + rings.length + ' glowshrooms', sc.rings && sc.rings.n);
      const glowL = sc.layers.find((L) => L.type === 'glowshroom'), ringSet = new Set(rings.map((i) => game.world.deco[i]));
      t.ok(glowL && !glowL.items.some((p) => ringSet.has(p)), 'and out of the regular glowshroom layer');
      t.eq(glowL.n + rings.length, game.world.deco.filter((d) => d.type === 'glowshroom').length, 'every glowshroom drawn once');
      const wm = wp9Mod(game);
      t.ok(wm.moss.group.userData.warm && sc.spring.group.userData.warm, 'the hidden parts are compiled by the boot warm-up (userData.warm)');
      t.ok(wm.moss.tris <= (wm.moss.cards ? 600 : 3000), 'glow-moss ≤ 3000 tris (12 × 250), ≤ 600 on fallback', wm.moss.tris);
      const want = {
        'act1-fresh': { woods: { ringGlow: HEAL_SC.ring, moss: false }, shores: { dayLamp: false }, peaks: { spring: false } },
        'act1-1seed': { woods: { ringGlow: HEAL_SC.ringHealed, moss: true }, shores: { dayLamp: false }, peaks: { spring: false } },
        'act1-2seed': { woods: { ringGlow: HEAL_SC.ringHealed, moss: true }, shores: { dayLamp: false }, peaks: { spring: true } },
        'act1-3carried': { woods: { ringGlow: HEAL_SC.ringHealed, moss: true }, shores: { dayLamp: false }, peaks: { spring: true } },
        'act1-bloomed': { woods: { ringGlow: HEAL_SC.ringHealed, moss: true }, shores: { dayLamp: true }, peaks: { spring: true } },
      };
      for (const [fx, w] of Object.entries(want)) {
        load(t, await fixture(fx));
        t.eq(JSON.stringify(G.debug.heal()), JSON.stringify(w), fx + ': G.debug.heal()');
        const gpu = healGpu(game), day = w.shores.dayLamp;
        t.note(fx, gpu);
        t.eq(JSON.stringify(gpu.ring), JSON.stringify([w.woods.ringGlow, w.woods.ringGlow]), fx + ': the ring material\'s glow terms');
        t.ok(gpu.moss === w.woods.moss && gpu.spring === w.peaks.spring, fx + ': moss and spring drawn as healed', gpu);
        t.near(gpu.lampAdd, day ? WP9_HEAL.lampDay / WP9_HEAL.lampGlow - 0.3 : 0, 1e-4, fx + ': the lamp\'s day glow ' + (day ? 'on' : 'off (shipped)'));
        t.near(gpu.beamDay, day ? 1 : 0, 1e-4, fx + ': the day beam ' + (day ? 'on' : 'off (shipped)'));
        t.near(gpu.crystalMul, 1, 1e-4, fx + ': the crystal as shipped by day');
        if (w.peaks.spring) t.near(sc.spring.group.scale.x, 1, 1e-6, fx + ': the spring at full size at once');
      }
      // the lamp by day: glow × (glowBase + add) = 0.8; the beam sweeps by day at 35 % of its night opacity
      t.near(WP9_HEAL.lampGlow * (0.3 + healGpu(game).lampAdd), 0.8, 1e-3, 'the lamp glows 0.8 by day');
      const w = wp9Mod(game);
      D.setTime(12); t.frames(2);
      t.ok(w.beam.visible, 'by day the beam sweeps (healed)');
      // nellHome (I.6, S-066): exactly the shipped behaviour again
      G.debug.flags.set('nellHome', true);
      t.ok(G.debug.heal().shores.dayLamp === false, 'nellHome: dayLamp false at once');
      t.frames(Math.ceil(ACT1_HEAL.lamp * 60) + 5);
      const back = healGpu(game);
      t.ok(back.lampAdd === 0 && back.beamDay === 0, 'nellHome: the lamp and the beam back to shipped', back);
      t.ok(!w.beam.visible, 'nellHome: no beam by day');
      D.setTime(23); t.frames(2);
      t.ok(w.beam.visible, 'nellHome: the beam still sweeps at night');
      G.debug.flags.set('nellHome', null);
      t.ok(healFor({ seeds: { shores: 2 }, flags: { nellHome: true } }).dayLamp === false && healFor({ seeds: { shores: 2 }, flags: {} }).dayLamp === true, 'healFor: dayLamp is shores && !nellHome');
    }],
    ['a placement heals within 10 s, with its one sound and no camera (S-011)', async (t) => {
      const { game, G, D } = t;
      load(t, await fixture('act1-3carried'));
      t.ok(G.debug.heal().shores.dayLamp === false, 'act1-3carried: the lamp is dark by day');
      D.clearEvents();
      let n = -1;
      const log = await sounds(t, async () => {
        t.ok(D.cutscene('place'), 'the Place beat starts');
        n = until(t, () => G.debug.heal().shores.dayLamp, 10 * 60);
        t.frames(Math.ceil(ACT1_HEAL.lamp * 60) + 5);
      });
      t.note('sfx', log);
      t.ok(n >= 0 && n <= 10 * 60, 'dayLamp within 10 s of the Place beat', { frames: n });
      t.ok(t.events('cutsceneEnd').some((p) => p.type === 'place'), 'on CUTSCENE_END place');
      const gpu = healGpu(game);
      t.near(gpu.lampAdd, WP9_HEAL.lampDay / WP9_HEAL.lampGlow - 0.3, 1e-4, 'the lamp\'s day glow is on');
      t.near(gpu.beamDay, 1, 1e-4, 'and the day beam');
      t.eq(log.filter((x) => x === HEAL_SOUND.shores).length, 1, HEAL_SOUND.shores + ' once');
      t.ok(!log.includes(HEAL_SOUND.woods) && !log.includes(HEAL_SOUND.peaks), 'the regions healed before stay silent', log);
      t.ok(!t.events('cutsceneStart').some((p) => p.type !== 'place' && p.type !== 'ending'), 'no camera scene of its own', t.events('cutsceneStart'));
      // the Woods change eases: from a fresh save the first Place beat brightens the rings over 3 s
      const s = await fixture('act1-fresh');
      s.seeds.woods = 1;
      load(t, s);
      t.near(G.debug.heal().woods.ringGlow, HEAL_SC.ring, 1e-6, 'carrying the Woods seed: the rings still dark');
      t.ok(!G.debug.heal().woods.moss, 'and no moss');
      const log2 = await sounds(t, async () => {
        t.ok(D.cutscene('place'), 'the Woods Place beat');
        n = until(t, () => G.debug.heal().woods.moss, 10 * 60);
        t.frames(Math.round(1.5 * 60));
      });
      t.ok(n >= 0 && n <= 10 * 60, 'the moss shows within 10 s', { frames: n });
      const mid = G.debug.heal().woods.ringGlow;
      t.ok(mid > HEAL_SC.ring + 0.2 && mid < HEAL_SC.ringHealed - 0.2, 'half way: the rings brightening', mid);
      t.frames(Math.round(1.6 * 60));
      t.near(G.debug.heal().woods.ringGlow, HEAL_SC.ringHealed, 1e-4, 'after 3 s: the rings at 1.6');
      t.eq(log2.filter((x) => x === HEAL_SOUND.woods).length, 1, HEAL_SOUND.woods + ' once');
    }],
    ['the Cairn crystal pulses and hums at night only, within 40 m, once the Frost Starseed is home (S-011)', async (t) => {
      const { game, G, D } = t, w = wp9Mod(game), c = w.heal.cairn;
      t.ok(c && Number.isFinite(c.x) && Number.isFinite(c.y), 'the crystal point', c);
      const run = async (fx, hour, dist, secs) => {
        load(t, await fixture(fx));
        D.setTime(hour); D.freezeTime(true);
        const a = Math.PI * 0.3;
        D.teleport(c.x + Math.sin(a) * dist, c.z + Math.cos(a) * dist, a + Math.PI, 0); t.frames(2);
        let lo = Infinity, hi = -Infinity;
        const log = await sounds(t, async () => { for (let i = 0; i < secs * 60; i++) { t.frames(1); const m = w.mats.lmPeaks.userData.heal.mul.value; lo = Math.min(lo, m); hi = Math.max(hi, m); } });
        D.freezeTime(false);
        return { lo: +lo.toFixed(4), hi: +hi.toFixed(4), hums: log.filter((x) => x === 'cairnHum').length };
      };
      const top = WP9_HEAL.crystalTop / WP9_HEAL.crystalGlow;
      const night = await run('act1-2seed', 23, 30, 9);
      t.note('night', night);
      t.ok(night.lo < 1.01 && night.hi > top - 0.01 && night.hi <= top + 1e-3, 'at night the glow pulses 0.7-1.0 (× 1 … ' + top.toFixed(3) + ')', night);
      t.ok(night.hums >= 2 && night.hums <= 3, 'the hum every 4 s within 40 m', night);
      const far = await run('act1-2seed', 23, 48, 5);
      t.eq(far.hums, 0, 'no hum beyond 40 m');
      const day = await run('act1-2seed', 12, 30, 5);
      t.ok(day.hi <= 1 + 1e-6 && day.hums === 0, 'by day: as shipped, silent', day);
      const before = await run('act1-1seed', 23, 30, 5);
      t.ok(before.hi <= 1 + 1e-6 && before.hums === 0, 'before the Frost Starseed: as shipped at night, silent', before);
    }],
    ['the sky isle light: on night 0 it shows, on night 1 and by day it is hidden, in the one sky-sprite draw (S-011b)', async (t) => {
      const { game, D } = t, sky = game.sky, SP = sky.sprites;
      // like wp8's horizon isles: with no painted sky isle the light has nothing to sit on and is not added
      if (!SP.isle) { t.ok(SP.count(SKY_KIND.moteLight) === 0, 'no sky_isle art: no light quad'); t.note('skipped', 'no sky_isle art'); return; }
      const i = SP.list.findIndex((q) => q.kind === SKY_KIND.moteLight);
      t.ok(SP.count(SKY_KIND.moteLight) === 1 && SP.list[i - 1].key === 'sky_isle', 'one light quad, right after the sky isle in the sprite buffer', i);
      load(t, await fixture('act1-fresh'));
      const day0 = D.day();
      try {
        D.freezeTime(true); D.setTime(23); D.day(0); D.sky.moteLight(null);
        t.frames(150);                                                   // past the 2 s fade-in
        const M = sky.mote;
        t.ok(M.on && M.alpha === 1 && SP.u.uMote.value.z === 1, 'night 0 at 23:00: on, faded in', { ...M });
        // draw calls: the light is in the sky-sprite mesh (one draw), on or off
        const withL = mainCalls(game);
        SP.u.uMote.value.z = 0; const offL = mainCalls(game);
        SP.mesh.visible = false; const noSky = mainCalls(game); SP.mesh.visible = true;
        t.note('calls', { withL, offL, noSky });
        t.ok(withL === offL && withL - noSky === 1, 'no new draw call: SkySprites stays one draw', { withL, offL, noSky });
        // night 1: hidden (fades out over 2 s)
        D.day(1); t.frames(150);
        t.ok(!M.on && M.alpha === 0 && SP.u.uMote.value.z === 0, 'night 1: hidden', { ...M });
        // night 3 again shows; by day never
        D.day(3); t.frames(150);
        t.ok(M.on && M.alpha === 1, 'night 3: on', { ...M });
        D.setTime(12); t.frames(150);
        t.ok(!M.on && M.alpha === 0, 'day 3 at 12:00: hidden', { ...M });
        // the debug force, then back to the rule
        D.sky.moteLight(true); t.frames(150);
        t.ok(M.on && M.alpha === 1, 'G.debug.sky.moteLight(true) forces it by day');
        D.sky.moteLight(null); t.frames(150);
        t.ok(!M.on && M.alpha === 0, 'moteLight(null): the rule again');
      } finally { D.sky.moteLight(null); D.day(day0); D.freezeTime(false); }
    }],
    ['the running clock adds a day at 05:00 (S-011b)', async (t) => {
      const { D } = t;
      load(t, await fixture('act1-fresh'));
      const d0 = D.day();
      try {
        D.setTime(4.95); t.frames(2);
        t.eq(D.day(), d0, 'no day yet at 04:57');
        t.frames(60 * 3);                                                // 3 s ≈ 0.15 h: past 05:00
        t.eq(D.day(), d0 + 1, 'one day added at 05:00');
        t.frames(60 * 3);
        t.eq(D.day(), d0 + 1, 'only once');
        D.setTime(4.9); D.setTime(5.5); t.frames(1);
        t.eq(D.day(), d0 + 1, 'a setTime jump across 05:00 does not count');
      } finally { D.day(d0); }
    }],
    ['memory lines once: Shellby tells his instalment first, then his memory line; Hoot shows his star box first at night; villagers name one thing Pip did, once (S-008, S-012)', async (t) => {
      const { game, D, ui } = t;
      load(t, await fixture('act1-1seed'));
      t.ok(!Object.keys(game.S.flags).some((k) => k.startsWith('mem:')), 'act1-1seed: no memory line said yet', game.S.flags);
      const talk = (id) => {
        const npc = NPCS.find((n) => n.id === id);
        D.standAt(id); t.frames(3);
        t.eq(game.target && game.target.label, (npc.shop ? 'Shop · ' : 'Talk · ') + npc.name, 'the prompt');
        t.press('interact'); t.frames(2);
        t.ok(ui.dlg && ui.dlg.name === npc.name, npc.name + '\'s dialogue box');
        const lines = readLines(t);
        if (ui.shop) { ui.closeShop(); t.frames(2); }   // Miso: close her shop
        t.frames(10);
        return { lines, shipped: npc.lines(game.S) };
      };
      // Shellby: the instalment first, the memory line on the next Talk, then neither
      const grumble = MEMORY_LINES[1].shellby[1].text;
      t.ok(grumble.startsWith('Grumble first!'), 'calm:woods 1 picks the Grumble row');
      const a = talk('shellby');
      t.eq(a.lines[0], INSTALMENTS[0].text, 'first Talk: inst:1');
      t.ok(!a.lines.includes(grumble) && !game.S.flags['mem:shellby:1'], 'and no memory line with it');
      t.ok(game.S.flags['inst:1'] === true && store.get(SAVE_KEY).flags['inst:1'] === true, 'inst:1 set and saved');
      const b = talk('shellby');
      t.eq(JSON.stringify(b.lines), JSON.stringify([grumble, ...b.shipped]), 'second Talk: the memory line, then his shipped lines');
      t.ok(game.S.flags['mem:shellby:1'] === true, 'S.flags[mem:shellby:1] set', game.S.flags);
      t.ok(store.get(SAVE_KEY).flags['mem:shellby:1'] === true, 'saved');
      const c = talk('shellby');
      t.eq(JSON.stringify(c.lines), JSON.stringify(c.shipped), 'third Talk: neither');
      // two villagers, the first fact that holds for act1-1seed (Grumble calmed, nothing else), once each
      const want = { ribbit: 2, digby: 2 };
      try {
        D.freezeTime(true);
        D.setTime(12);   // by day: Hoot's star box stays out of it
        for (const [id, n] of Object.entries(want)) {
          const row = MEMORY_LINES[1][id][n].text, coins = game.S.coins;
          const x = talk(id);
          t.eq(JSON.stringify(x.lines), JSON.stringify([row, ...x.shipped]), id + ': the memory line, then the shipped lines');
          t.ok(game.S.flags['mem:' + id + ':1'] === true && store.get(SAVE_KEY).flags['mem:' + id + ':1'] === true, id + ': marked and saved');
          t.eq(game.S.coins, coins, id + ': no gems');
          const y = talk(id);
          t.eq(JSON.stringify(y.lines), JSON.stringify(y.shipped), id + ': once');
        }
        t.ok(!game.S.flags[HOOT_STAR.key], 'by day: Hoot\'s star box not seen');
        // Hoot at night: the star box wins, his memory line waits for the next Talk
        load(t, await fixture('act1-1seed'));
        D.freezeTime(true);
        D.setTime(22);
        const hootRow = MEMORY_LINES[1].hoot[0].text;
        const s1 = talk('hoot');
        t.eq(s1.lines[0], HOOT_STAR.text, 'Hoot at night: the star box first');
        t.ok(!s1.lines.includes(hootRow) && !game.S.flags['mem:hoot:1'], 'and no memory line with it');
        t.ok(game.S.flags[HOOT_STAR.key] === true, 'S.flags[seen:hoot.star] set');
        const s2 = talk('hoot');
        t.eq(JSON.stringify(s2.lines), JSON.stringify([hootRow, ...s2.shipped]), 'the next Talk: his memory line');
      } finally { D.freezeTime(false); }
      // before any guardian is calmed: nobody has a memory line
      load(t, await fixture('act1-fresh'));
      const f = talk('digby');
      t.eq(JSON.stringify(f.lines), JSON.stringify(f.shipped), 'act1-fresh: no memory line');
      t.ok(!game.S.flags['mem:digby:1'], 'nothing marked');
    }],
    ['starter sword bounces off thornvine with its line, and the ring rustles within 8 m (S-013)', async (t) => {
      const { game, G, D } = t, id = 'home:thorn-woods';
      load(t, await fixture('act1-fresh'));
      t.eq(game.S.swordLevel, 1, 'act1-fresh: the starter sword');
      D.freezeAI(true);
      let ring;
      try {
        const log = await sounds(t, async () => {
          ring = atRing(t, id);
          game.ui.feed.clear();
          for (let i = 0; i < 3; i++) swingOnce(t);
        });
        t.note('sfx', log);
        t.ok(feedLines(game).includes(GATES.thornvine.say), 'the feed reads "Too tough for this sword."', feedLines(game));
        t.eq(feedLines(game).filter((l) => l === GATES.thornvine.say).length, 1, 'once (at most every 3 s)');
        t.eq(log.filter((x) => x === 'clink').length, 3, 'a clink per swing');
        t.ok(!log.includes('thornWither'), 'no wither');
        t.ok(log.includes('thornRustle'), 'the rustle cue plays within 8 m');
        const st = G.debug.thorns()[id];
        t.ok(!game.S.flags[gateFlag(id)], 'no gate flag', game.S.flags);
        t.ok(st && !st.cut && st.hits === 0 && st.blocks && st.ringShown, 'the ring stands, whole and blocking', st);
        const p = game.player.pos;
        t.ok(Math.hypot(p.x - ring.x, p.z - ring.z) >= ring.solid.r, 'Pip is still outside it');
        // out of range: no cue
        const quiet = await sounds(t, async () => { D.teleport(ring.x + 12, ring.z, 0, 0); t.frames(6 * 60); });
        t.ok(!quiet.includes('thornRustle'), 'no rustle at 12 m', quiet);
      } finally { D.freezeAI(false); }
    }],
    ['Shiny Sword cuts thornvine in 3 hits, the pouch gives 15 gems once, Continue keeps both (S-013)', async (t) => {
      const { game, G, D, ui } = t, id = 'home:thorn-woods';
      load(t, await fixture('act1-2seed'));
      t.eq(game.S.swordLevel, 2, 'act1-2seed: the Shiny Sword');
      D.freezeAI(true);
      try {
        // two hits, then 4 s without one: the count starts again
        atRing(t, id);
        swingOnce(t); swingOnce(t);
        t.eq(G.debug.thorns()[id].hits, 2, 'two hits counted');
        t.frames(Math.ceil((GATES.thornvine.reset + 0.3) * 60));
        swingOnce(t);
        t.ok(G.debug.thorns()[id].hits === 1 && !G.debug.thorns()[id].cut, 'after 4 s without a hit the count starts again', G.debug.thorns()[id]);
        // three hits in a row cut it
        load(t, await fixture('act1-2seed'));
        D.freezeAI(true);
        const ring = atRing(t, id), coins = game.S.coins;
        const log = await sounds(t, async () => { for (let i = 0; i < 3; i++) swingOnce(t); });
        t.note('sfx', log);
        let st = G.debug.thorns()[id];
        t.ok(game.S.flags[gateFlag(id)] === true, 'flag gate:home:thorn-woods set', game.S.flags);
        t.ok(store.get(SAVE_KEY).flags[gateFlag(id)] === true, 'and saved');
        t.ok(st.cut && !st.blocks, 'the ring is cut and its collider inactive', st);
        t.eq(log.filter((x) => x === 'thornWither').length, 1, 'thornWither once');
        t.ok(log.filter((x) => x === 'hit').length >= 3 && !log.includes('clink'), 'a soft hit per swing, no clink', log);
        t.frames(Math.ceil(GATES.thornvine.wither * 60) + 5);
        st = G.debug.thorns()[id];
        t.ok(!st.ringShown, 'withered away after 0.8 s', st);
        // walk in to the pouch and Use it
        D.move(0, 1);
        const n = until(t, () => { const p = game.player.pos; D.look(yawOf(ring.x - p.x, ring.z - p.z), 0); return Math.hypot(p.x - ring.x, p.z - ring.z) < 1.0; }, 6 * 60);
        D.move(0, 0);
        t.ok(n >= 0, 'Pip walks in where the ring stood', { n });
        D.aimAt(ring.x, ring.y + 0.42, ring.z); t.frames(3);
        t.eq(game.target && game.target.label, 'Open · Gem pouch', 'the prompt');
        const got = await sounds(t, async () => { t.press('interact'); t.frames(10); });
        t.eq(game.S.coins, coins + 15, '+15 gems');
        t.ok(game.S.chests[id] === true && store.get(SAVE_KEY).chests[id] === true, 'S.chests[home:thorn-woods] set and saved');
        t.ok(got.includes('chest'), 'the chest sound', got);
        t.ok(G.debug.thorns()[id].opened, 'the pouch shows open');
        t.frames(3);
        t.ok(!(game.target && game.target.kind === 'pouch'), 'no longer offered');
        t.press('interact'); t.frames(5);
        t.eq(game.S.coins, coins + 15, 'once only');
        t.eq(game.world.chests.length, 14, 'no W.chests entry (the shipped 14)');
        // Continue
        const saved = store.get(SAVE_KEY);
        t.ok(Math.hypot(saved.px - ring.x, saved.pz - ring.z) < ring.solid.r, 'saved standing inside the cut ring', { px: saved.px, pz: saved.pz });
        load(t, saved);
        st = G.debug.thorns()[id];
        t.ok(st.cut && !st.blocks && !st.ringShown && st.opened, 'Continue: still cut, not blocking, the pouch open', st);
        const others = Object.entries(G.debug.thorns()).filter(([k]) => k !== id);
        t.ok(others.length === 3 && others.every(([, v]) => !v.cut && v.blocks && v.ringShown && !v.opened), 'the other three rings stand', others);
        // a fresh save: the ring stands again
        load(t, await fixture('act1-2seed'));
        st = G.debug.thorns()[id];
        t.ok(!st.cut && st.blocks && st.ringShown && !st.opened, 'a save without the flag: whole again', st);
        // Continue while the ring's collider still stands (as on a fresh page): Pip stays where he saved, not pushed out
        D.loadSave(saved);
        const off = Math.hypot(game.player.pos.x - saved.px, game.player.pos.z - saved.pz);
        for (let i = 0; i < 200 && (game.trans || game.ui.dlg); i++) { if (game.ui.dlg) t.dlgDone(); t.frames(3); }
        t.ok(off < 0.01, 'Continue from inside the cut ring keeps Pip where he saved', { off });
      } finally { D.freezeAI(false); }
    }],
  ], { desc: 'Act I: the Catchers\' handover, the bloom watchers, Shellby\'s instalments, the seed boughs, the village layers, the healed regions, the sky isle light, the villagers\' memory lines and the thornvine rings (S-005, S-006, S-008, S-009, S-010, S-011, S-011b, S-012, S-013)', prepare: { view: 'fp', pose: 'spawn', god: true } });
}
