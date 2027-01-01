// The `duskwick` in-page suite: the first land beyond home (registered by js/debug/tests.js; only loaded with ?debug=1). S-083, the
// ground (js/realms/recipes/lagoon.js): Pip walks it with the stick, in the real physics.
//   the jetty        he lands on the planks facing the town: Wickhaven's card, its fog, no module error; the ground's own colours
//                     (home's textures tinted while S-085's are missing); the pools, decks and gate drawn
//   every region     on foot along P1, P2 and P3 to their ends: each region's card shows by its entry point, and no other on the way; bare rock underfoot
//                     sounds like stone, a hot pool splashes
//   Wickhaven        every house deck, the Long House and the bazaar pier over the planks; the rope rails hold a walk, a roll and a hop, and nobody steps off
//                     the open ends of the jetty and the pier
//   under the walks  he wades the lagoon's rim in under all three boardwalks and out again, in both cameras, the camera under the planks with him; no way in under the town
//   out of the way   from the reef the cliffs of the terraces only by the ramps cut through them, the Tube and the Cupboard, the Vault Stair behind its gate
//   in shared files  its colours in the near grass, on the map, in the far sea at dusk and on single props, home's again back home; a view's own eye height
//   its paintings    S-085: the ground's eight tiles, at both qualities; the grass and flowers; the steam, moths and glow
//   its sound        S-085: the theme without its marimba while the Tower is dark, a bed for the town and one for the shores, home's again back home
//   its cards        S-085: the loading card, the painted map lying on the land under the markers (each with its stand-in under ?noassets); while the
//                     card's painting is on its way home's backdrop, and a map that did not come once is asked for again
//   what grows there S-084a: the palms, coral, stones and tufts drawn in the land's colours (the painted tufts, or their stand-ins), nothing
//                     compiled at first sight; what stops Pip, what he hops on to, what the sword cuts; along a log from end to end; into every
//                     hot pool by its way in; a painted model in one of the land's slots drawn in place of the code's
//   the Tower        S-084b: its door's knock and line, the outer stair with the stick to the window ledge and down again in both cameras, its ropes, no camera
//                     under the boards, nothing offered through a floor
//   the lanterns     S-084b: one in three burning by night, all of them once the beacon does, none by day
//   the landmarks    S-084b: the mast ahead and the Tower to its right from the jetty, in both cameras; the roofs of rock over the Tube and the Cupboard
//   there and back   leaving Duskwick and coming again leaves nothing behind
//   down in a hurry  S-084b: a hop turned to the side at a run or a sprint down the stair stays inside its ropes
//   Save & Quit      S-084b: up on the stair and on the ledge, and under a boardwalk (S-083): Continue finds him on the floor he was on
//   its creatures    S-089: the tests of js/debug/tests/duskwick-species.js on Ember Sands' own ground, and the live spawner from six places of the land
//   out of reach     S-084b with S-089: up on the Tower's stair and its ledge no creature on the ground notices him, and planks stop a coconut
//   the Lamp Thief   S-090: the tests of js/debug/tests/duskwick-thief.js at the real Tower: the knock, and the glimpse from the top of the fourth flight
//   its finds        S-086a, S-086b: the tests of js/debug/tests/duskwick-finds.js: on foot to every one, the dark ones, those for later tools, the prizes; its letters, easels, acorns and curios
//   its people       S-088: the tests of js/debug/tests/duskwick-people.js: the moths of Wickhaven at their places and talked to, Granny Wick's hour at the Tower, their sounds, who is drowsy, the doors
//   the Lamp Round   S-091b: the tests of js/debug/tests/duskwick-lamps.js: the eight stilt lamps by real Uses, who wakes, Flick ahead of him, the scene at the end, the evenings after
//   the Bazaar       S-092: the tests of js/debug/tests/duskwick-bazaar.js: Kinako and his boat at the pier, the bell over the lagoon, his counter by real presses, the Bright Wick's 9 m
//   its Hollows      S-093: the tests of js/debug/tests/duskwick-hollows.js: both end to end through their doors, the lamps over these, what stands loose in them, their light
//   Mote's traces    S-090b: the tests of js/debug/tests/duskwick-traces.js: a scrap lamp put on Candle Knoll, its notes in their order and in the Lore tab, how it is drawn
//   solid as drawn   S-084b: from every side of the Chimneys and of the lid over the Cupboard he stops before the rock that is drawn
// The realm's budgets, leaks from home and fog are the `realm` suite's, as every realm's.
import { Assets } from '../../assets.js';
import { store } from '../../core.js';
import { EV } from '../../events.js';
import { combat as TC } from '../../tune.js';
import { fogOf } from '../../realms/palettes.js';
import { REALMS, generateRealm } from '../../realms/index.js';
import { LAGOON, ONCE, ONE_OF, TOWN, sightlines } from '../../realms/recipes/lagoon.js';
import { DUSK, RIM, SOLID } from '../../realms/props/duskwick.js';
import { installPropModels } from '../../props.js';
import { DRAWN_KEYS } from '../../realms/air-cards.js';
import { layersState } from '../../terrain.js';
import { iconImg, iconReady } from '../../hud/icons.js';
import { landMapKey } from '../../hud/nav.js';
import { mapColours } from '../../layer-tint.js';
import { SAVE_KEY, progress } from '../../data.js';
import { duskwickSpecies, spawnRules } from './duskwick-species.js';
import { thiefTests } from './duskwick-thief.js';
import { findsTests } from './duskwick-finds.js';
import { peopleTests } from './duskwick-people.js';
import { chapterTests } from './duskwick-ch8.js';
import { lampTests } from './duskwick-lamps.js';
import { bazaarTests } from './duskwick-bazaar.js';
import { duskHollowTests } from './duskwick-hollows.js';
import { traceTests } from './duskwick-traces.js';
import { stubHurt } from './wp5.js';
import { t as text } from '../../text/index.js';

const ID = 'duskwick', D2R = Math.PI / 180;
const errsOf = (game) => JSON.stringify(Object.fromEntries(game.modErrs));
const banner = (game) => { const b = game.ui.notices && game.ui.notices.banner; return b ? [b.querySelector('.t').textContent, b.querySelector('.s').textContent] : null; };
const ray = (deg, rho) => [Math.sin(deg * D2R) * rho, -Math.cos(deg * D2R) * rho];

/** Pip in Duskwick at a spawn → its World, or null. No creature comes by itself (S-089): only the tests about them have any */
async function enter(t, spawn = 'jetty') {
  const r = await t.D.realm(ID, spawn);
  if (!t.ok(r && r.ok !== false && t.game.world.realm === ID, 'entered Duskwick', r)) return null;
  t.clearEnemies(); t.game.spawnT = 1e9;
  t.frames(2, { draw: true });
  return t.game.world;
}
/** Pip put down at (x, z) looking toward (tx, tz) */
function put(t, x, z, tx = x, tz = z - 1) { t.D.teleport(x, z, Math.atan2(tx - x, tz - z), 0); t.frames(2); }
/** walk Pip with the stick over the points of `line` ([[x, z]] or [{ x, z }]), a frame limit of 1 s for each 2.5 m → null, or where he
 *  got stuck. each(i): after every frame */
function walk(t, line, o = {}) {
  const { game, D } = t, p = game.player.pos;
  let bad = null;
  for (const q of line) {
    const [x, z] = Array.isArray(q) ? q : [q.x, q.z], d0 = Math.hypot(x - p.x, z - p.z), max = 40 + (d0 / 2.5) * 60;
    let n = 0;
    for (; n < max; n++) {
      const dx = x - p.x, dz = z - p.z;
      if (Math.hypot(dx, dz) < (o.near ?? 0.8)) break;
      D.look(Math.atan2(dx, dz), 0); D.move(0, 1); t.frames(1);
      if (o.each) o.each(p);
    }
    if (n >= max) { bad = { to: [x, z], at: [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)] }; break; }
  }
  D.move(0, 0); t.frames(4);
  return bad;
}
/** hold the stick along (dx, dz) for n frames, as a walk, a roll or hops → Pip's feet */
function push(t, dx, dz, n, how = 'walk') {
  const { game, D } = t;
  D.look(Math.atan2(dx, dz), 0); D.move(0, 1);
  for (let i = 0; i < n; i++) { if (how === 'roll' && i % 40 === 5) t.press('dash'); if (how === 'hop' && i % 45 === 5) t.press('jump'); t.frames(1); }
  D.move(0, 0); t.frames(20);
  return game.player.pos;
}
/** Pip up on a high deck: at (x, z) with his feet at y */
function putUp(t, x, z, y, yaw = 0, pitch = 0) { const pl = t.game.player; t.D.teleport(x, z, yaw, pitch); pl.pos.y = y; pl.prev.copy(pl.pos); pl.resync(); t.game.view.snap(); t.frames(3); }
/** frames until the swap (and its fades) are over */
async function settle(t, max = 20000) {
  const { game } = t;
  for (let i = 0; i < max && (game.realms.busy || game.trans); i++) { if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await new Promise((r) => setTimeout(r, 0)); }
}
/** the regions whose cards showed, in order */
const order = (cards) => cards.map((c) => c.id).filter((id, i, a) => id !== a[i - 1]).join(' ');
const every = (L, n) => L.filter((_, i) => i % n === n - 1 || i === L.length - 1);

export default function register(suite) {
  suite('duskwick', [
    ['the jetty: Pip on the planks facing the town, Wickhaven\'s card and fog, its own ground, no module error', async (t) => {
      const { game, D } = t, e0 = errsOf(game), W = await enter(t);
      if (!W) return;
      const p = game.player.pos, s = W.spawns.jetty;
      t.note('last', game.realms.last);
      t.ok(Math.hypot(p.x - s.x, p.z - s.z) < 0.01 && Math.abs(p.y - 1.6) < 0.01 && game.player.grounded, 'on the jetty\'s planks at h 1.6', p.toArray());
      t.ok(Math.cos(game.view.yaw) < -0.999, 'looking north, up the jetty');
      for (let f = 0; f < 60; f++) t.frames(1, { draw: f % 20 === 19 });
      t.eq(JSON.stringify(banner(game)), JSON.stringify(['Wickhaven', 'Stilts, moths and lamplight']), 'the arrival card');
      t.ok(game.S.visited['duskwick:wickhaven'] === true, 'the visit is recorded');
      t.eq(errsOf(game), e0, 'no module error after 60 frames');
      D.atmo.snapFog(); t.frames(2, { draw: true });
      const F = fogOf(W.palette, 'wickhaven'), sky = game.sky, dusk = (1 - sky.sunK) * (1 - sky.night), want = sky.fogTint.clone().setHex(F[2]).lerp(sky.sun.color, dusk * 0.5), got = sky.fogTint;
      t.ok(Math.max(Math.abs(got.r - want.r), Math.abs(got.g - want.g), Math.abs(got.b - want.b)) < 1e-3, `the fog is Wickhaven's (#${got.getHexString()})`);
      t.near(game.scene.fog.far, F[1], 0.5, 'as far as its row says');
      const mat = game.terrain.material, u = mat.userData.uniforms, keys = mat.userData.layerKeys;
      t.eq(keys.grass + ' ' + keys.cliff, 'duskwick_palmgrass duskwick_cliff', 'the terrain asks for Duskwick\'s layers');
      t.ok(u.uCliffSnow.value.x > 1000, 'no snow on its cliffs');
      t.eq(u.uPlaza.value.w, 0, 'and none of home\'s cobbles: it has no plaza');
      const names = game.scenery.root.children.map((c) => c.name).filter((n) => /^(decks|pools|vaultGate)/.test(n)).sort();
      t.eq(names.join(' '), 'decks-east decks-north decks-square decks-tower decks-vault decks-west pools-hot pools-tide vaultGate', 'the town\'s planks and the two stairs in six meshes, the pools, the gate');
      const A = t.G.audio;
      if (A && !A.stub) { t.ok(A.check(ID).length === 0, 'its track validates', A.check(ID)); t.eq(A.track(), ID, 'and plays'); }
    }],

    ['the Dandelion at the jetty\'s head (S-081): Sail on the bollard opens the chart on Duskwick with home open, Nell waits beside it by day and night, the boat floats beside the planks; gone with the land', async (t) => {
      const { game, D, ui } = t, W = await enter(t);
      if (!W) return;
      const p = W.portals.find((q) => q.id === 'duskwick:jetty'), n = () => game.npcs.find((q) => q.id === 'nell'), at = W.spots.find((q) => q.id === 'duskwick:spot-nell'), B = W.berth;
      for (const mode of ['fp', 'tp']) {
        D.setView(mode, { instant: true }); D.teleport(p.x - 1.2, p.z - 0.4, 0, 0); t.frames(10); D.aimAt(p.x, p.y + p.aim, p.z); t.frames(4);
        t.eq(game.target && game.target.label, 'Sail · the Dandelion', mode + ': the prompt');
      }
      D.setView('fp', { instant: true }); D.aimAt(p.x, p.y + p.aim, p.z); t.frames(4); t.press('interact'); t.frames(2);
      const C = ui.sailChart; t.eq([ui.menu, C.ctx && C.ctx.here, C.view.nodes.map((q) => q.id + ' ' + q.state).join()].join(' | '), 'chart | duskwick | home home,duskwick open', 'the chart, and he is in Duskwick');
      t.eq(ui.sailEl.querySelector('.ccap').textContent, 'Duskwick · Pip is here', 'the line says where he is, not that Nell knows the way there');
      C.sel = 'home'; C.pick(); t.eq(ui.sailTo && ui.sailTo.id, 'home', 'home may be sailed to'); ui.closeMenu(true); t.frames(2);
      ui.openMap(game.player.pos, game.view.yaw, game.S); ui.setMapTab('world'); t.eq(ui.mapEl.querySelector('.ccap').textContent, 'Duskwick · Pip is here', 'and so does the map card\'s World tab'); ui.closeMenu(true); t.frames(2);
      for (const h of [12, 23]) { D.setTime(h); t.frames(40); t.ok(n() && Math.hypot(n().pos.x - at.x, n().pos.z - at.z) < 0.05 && Math.abs(n().pos.y - 1.6) < 0.01, `Nell on the planks at ${h}:00`, n() && n().pos.toArray()); }
      D.setTime(12); D.standAt('nell'); t.frames(10); t.press('interact'); t.frames(2); t.eq(ui.dlg && ui.dlg.lines.join(), text('home.npc.nell.away.1'), 'her line'); t.dlgDone();
      const boat = () => { let o = null; game.scene.traverse((q) => { if (q.name === 'the Dandelion' && !o) o = q; }); return o; }, V = p.x === -6 && boat().getWorldPosition(new t.THREE.Vector3());
      t.ok(Math.hypot(V.x - B.x, V.z - B.z) < 0.01 && Math.abs(V.y) < 0.13, 'the boat is afloat where the atlas has it', [V.x, V.y, V.z]);
      const y0 = boat().position.y; t.frames(40); t.ok(Math.abs(boat().position.y - y0) > 0.01, 'and bobs');
      await D.realm('home'); t.frames(2); t.ok(!boat() || Math.hypot(boat().getWorldPosition(V).x - B.x, V.z - B.z) > 1, 'and stays behind');
    }],
    ['every region on foot: up P1 to the Tower\'s door, P2 to the Chimneys, P3 down to the reef, each with its card', async (t) => {
      const { game } = t, W = await enter(t);
      if (!W) return;
      const cards = [], off = game.events.on(EV.REGION, (e) => cards.push({ id: e.id, x: +game.player.pos.x.toFixed(1), z: +game.player.pos.z.toFixed(1), card: banner(game) }));
      try {
        const P = W.paths, E = LAGOON.entries;
        const far = (c, id) => Math.hypot(c.x - E[id][0], c.z - E[id][1]);
        // from the jetty through the square and up the north boardwalk
        put(t, -8, 128);
        t.eq(JSON.stringify(walk(t, [[-8, 100], [-4, 90], [-8, 78], [-8, 31]])), 'null', 'the jetty, the square and the north boardwalk');
        t.eq(cards.length ? cards[cards.length - 1].id : 'wickhaven', 'wickhaven', 'all of it Wickhaven');
        cards.length = 0;
        t.eq(JSON.stringify(walk(t, every(P.P1, 4))), 'null', 'P1 to the Tower\'s door');
        let c = cards.find((q) => q.id === 'towerhead');
        t.ok(c && c.card[0] === 'Tower Head' && c.card[1] === 'The last light' && Math.hypot(c.x - 8, c.z - 15) < 8, 'Tower Head\'s card, at the foot of its knoll as he leaves the town', cards.slice());
        t.eq(order(cards), 'towerhead', 'and no other region\'s on the way: the middle of the isle is Tower Head\'s knoll');
        t.ok(game.player.pos.y > 13.5, 'on the headland');
        t.eq(JSON.stringify(walk(t, [[124, -104]])), 'null', 'and over to where the Tower lets him out');
        cards.length = 0;
        put(t, 64, 88.1, 68, 88);
        game.curRegion = game.pendRegion = W.regionAt(64, 88);
        t.eq(JSON.stringify(walk(t, every(P.P3, 3))), 'null', 'P3 from the east boardwalk over the terraces to the Reef Shelf');
        c = cards.find((q) => q.id === 'coralsteps');
        t.ok(c && c.card[0] === 'Coral Steps' && c.card[1] === 'Mind the coral' && far(c, 'coralsteps') < 20, 'Coral Steps\' card by its entry point', cards.slice());
        t.eq(order(cards), 'coralsteps', 'and no other');
        t.ok(game.player.pos.y < 1.1, 'on the reef', game.player.pos.toArray());
        cards.length = 0;
        put(t, -8, 33, -8, 30);
        game.curRegion = game.pendRegion = 0;
        t.eq(JSON.stringify(walk(t, every(P.P2, 4))), 'null', 'P2 past the hot pools to the Chimneys');
        c = cards.find((q) => q.id === 'embersands');
        t.ok(c && c.card[0] === 'Ember Sands' && c.card[1] === 'Black sand, warm toes' && far(c, 'embersands') < 20, 'Ember Sands\' card by its entry point', cards.slice());
        t.eq(order(cards), 'embersands', 'and no other');
        // what he hears underfoot: the Tube's floor, a hot pool
        const heard = new Set(), step = game.events.on(EV.STEP, (e) => heard.add(e.surface)), T = LAGOON.tube, pool = LAGOON.pools[0], rim = W.props.find((p) => p.type === 'duskwick_hot_pool_rim' && p.x === pool[0]);
        try {
          put(t, (T.x + T.bx) / 2, (T.z + T.bz) / 2, T.bx, T.bz); push(t, T.bx - T.x, T.bz - T.z, 90);
          t.eq([...heard].join(), 'stone', 'bare rock: every step in the Tube is on stone');
          heard.clear(); put(t, pool[0], pool[1], rim.x + Math.sin(rim.rot), rim.z + Math.cos(rim.rot)); push(t, Math.sin(rim.rot), Math.cos(rim.rot), 60);
          t.ok(heard.has('water') && !game.player.wading, 'and a hot pool splashes', [...heard]);
        } finally { step(); }
        t.ok(['wickhaven', 'towerhead', 'coralsteps', 'embersands'].every((id) => game.S.visited['duskwick:' + id]), 'all four are visited');
      } finally { off(); }
    }],

    ['Wickhaven: over the planks to every house, the Long House and the pier; the rope rails hold', async (t) => {
      const W = await enter(t), { game } = t;
      if (!W) return;
      const low = { y: 99 }, each = (p) => { if (p.y < low.y) { low.y = p.y; low.at = [p.x, p.z]; } };
      for (const [id, x, z, px, pz] of TOWN.houses) {
        // (to its doorstep, right round the house on its deck, and back: S-084b)
        put(t, px, pz, x, z);
        const l = Math.hypot(px - x, pz - z), ux = (px - x) / l, uz = (pz - z) / l, at = (u, v) => [x + ux * u - uz * v, z + uz * u + ux * v];
        t.eq(JSON.stringify(walk(t, [at(3.3, 0), ...(id[0] === 'E' ? [at(3.3, 3.3), at(-3.3, 3.3), at(-3.3, -3.3)] : [at(3.2, 0.9), at(3.3, 0)]), at(3.3, 0), [px, pz]], { each, near: 0.45 })), 'null', `${id}: along its plank, about the house and back`);
      }
      put(t, -16, 90, -20, 96);
      t.eq(JSON.stringify(walk(t, [[-20.5, 96.6], [-28.5, 99.2], [-33.2, 100.3], [-32.5, 98.5], [-34, 98.2], [-37, 98.3], [-39.9, 100.6], [-39.9, 115.9], [-28.1, 115.9], [-28.1, 100.6]], { each })), 'null', 'to the Long House\'s door beside Granny Wick (S-088), past her and round it on its deck');
      put(t, 0, 94, 6, 96);
      t.eq(JSON.stringify(walk(t, [[7, 96], [12.4, 96.4], [19.4, 110.6]], { each })), 'null', 'the bazaar pier');
      put(t, -8, 100, -8, 120);
      t.eq(JSON.stringify(walk(t, [[-8, 134], [-9, 139]], { each })), 'null', 'the jetty\'s head');
      t.ok(low.y > 1.59, 'never off the planks', low);
      // the rails: a walk, a roll and hops at the edge, on a boardwalk, the square's corner, a house deck and a plank
      for (const [x, z, dx, dz] of [[-8, 50, 1, 0.2], [-8, 120, -1, 0], [40, 89, 0.3, 1], [-20, 80, -1, -1], [-39.2, 78, -0.4, -1], [6, 57, 1, -1], [-55, 91.1, 0.2, 1],
        [-8, 139.4, 0, 1], [-9.6, 139.4, -0.5, 1], [-7.2, 139.4, 0.4, 1], [19.4, 110.4, 0.45, 0.9]]) for (const how of ['walk', 'roll', 'hop']) {   // (the last four: the ends with no rail)
        put(t, x, z);
        const p = push(t, dx, dz, 100, how);
        t.ok(Math.abs(p.y - 1.6) < 0.02 && W.bridgeAt(p.x, p.z) !== null, `a ${how} at the rail by (${x}, ${z}) stays on the planks`, p.toArray());
      }
      // nor is the bollard in the way of anyone walking round the jetty's head
      put(t, -9.6, 139.6, -5, 139);
      t.eq(JSON.stringify(walk(t, [[-7, 138.6], [-5.6, 137.6]])), 'null', 'round the bollard');
      t.ok(game.world === W, 'still there');
    }],

    ['under the boardwalks: he wades the lagoon\'s rim through all three, in both cameras, and nowhere in under the town', async (t) => {
      const W = await enter(t), { game, D } = t;
      if (!W) return;
      const p = game.player.pos, L = LAGOON.lagoon, on = (deg) => { const a = deg * D2R; return [L.x + Math.sin(a) * L.rx * 0.91, L.z - Math.cos(a) * L.rz * 0.91]; }, c = game.camera.position;
      // (compass bearings from the lagoon's middle: from the south-east beach round by the north to the south-west one)
      const line = []; for (let d = 150; d >= -150; d -= 3) line.push(on(d));
      for (const cam of ['fp', 'tp']) {
        D.setView(cam);
        put(t, ...line[0], ...line[1]);
        const seen = { walks: new Set(), high: -9, over: 0, wade: 0, n: 0 };
        const each = () => {
          const d = W.bridgeAt(p.x, p.z);
          seen.high = Math.max(seen.high, p.y); seen.n++;
          if (game.player.wading) seen.wade++;
          if (d === null) return;
          for (const id of ['north', 'west', 'east']) { const b = W.bridges.find((q) => q.id === id); if (Math.abs((p.x - b.ax) * -b.dz + (p.z - b.az) * b.dx) < b.w / 2) seen.walks.add(id); }
          if (W.bridgeAt(c.x, c.z) !== null && c.y > d - 0.1) seen.over++;   // the lens in or over the planks he is under
        };
        t.eq(JSON.stringify(walk(t, line.slice(1), { near: 0.6, each })), 'null', cam + ': all the way round');
        t.eq([...seen.walks].sort().join(' '), 'east north west', cam + ': under all three boardwalks');
        t.ok(seen.high < 0 && seen.wade > seen.n * 0.98, cam + ': in the water all the way, never up on the planks', { high: seen.high, wade: seen.wade, n: seen.n });
        t.eq(seen.over, 0, cam + ': the camera stays under the planks while he does');
        put(t, -8, 40); p.y = W.hAt(p.x, p.z); game.player.prev.copy(p); game.player.resync(); t.frames(2);
        // and when he looks down or round, which lifts a camera behind him
        let high = -9;
        for (let k = 0; k < 16; k++) { D.look((k / 8) * Math.PI, k < 8 ? -0.5 : -1); t.frames(40); if (W.bridgeAt(c.x, c.z) !== null) high = Math.max(high, c.y); }
        t.ok(p.y < 0 && high > 0 && high < 1.45, `${cam}: nor does it rise through them when he looks about (at most ${high.toFixed(2)} m)`, p.toArray());
        D.look(Math.PI, 0); t.frames(20);
        // a hop there: his head stops at the beams
        let top = -9; t.press('jump');
        for (let i = 0; i < 40; i++) { t.frames(1); top = Math.max(top, p.y); }
        t.ok(p.y < 0 && top > -0.1 && top <= 0.36, cam + ': a hop under the planks comes down where it began', { top, at: p.toArray() });
        t.ok(!game.player.stuck, cam + ': and he is not stuck');
      }
      D.setView('fp');
      // from before the jetty he gets no further than the berth, however he tries
      for (const [x, how] of [[-8, 'walk'], [-10.5, 'roll'], [-6, 'hop']]) { put(t, x, 145.4, x, 140); let under = 0; const at0 = p.z; push(t, 0, -1, 240, how); if (W.bridgeAt(p.x, p.z) !== null) under++; t.ok(!under && p.z > 142 && p.z < at0 && p.y < 0, `a ${how} north from (${x}, 145) is stopped by deep water`, p.toArray()); }
      put(t, 14, 154, 10, 146);
      push(t, -22, -62, 260);
      t.ok(W.hAt(p.x, p.z) >= -0.41 && W.hAt(p.x, p.z) < -0.2, 'the rim is as deep as he wades', p.toArray());
      t.eq(JSON.stringify(walk(t, [[4, 145.4], [-8, 145.6], [-20, 145.4]])), 'null', 'and he wades across the mouth, round the jetty\'s end');
      t.eq(errsOf(game), '{}', 'no module error');
    }],

    ['what Duskwick asks of shared files: its colours in the near grass, on the map, in the sea at dusk and on a tinted prop, home\'s again back home; a view\'s own eye height', async (t) => {
      const { game, D } = t, grass = game.modules.find((m) => m.name === 'wp7-perf').grass, tod = game.S.tod;
      try {
        const rows = await D.perf.views(ID, { cams: ['fp', 'tp'], frames: 1, settle: 3 }), W = game.world;
        if (!t.ok(W.realm === ID && rows.length === 8, 'its four views in both cameras', rows)) return;
        for (const r of rows) t.near(r.eye, r.view === 3 ? 33.5 : W.ground(REALMS[ID].views[r.view].x, REALMS[ID].views[r.view].z) + 0.88, 0.06, `view ${r.view} (${r.cam}): the eye where its row puts it`);
        if (grass && grass.homeTint) t.ok(['grass', 'forest', 'meadow'].every((k) => grass.tint[k].some((v, i) => Math.abs(v - grass.homeTint[k][i]) > 0.05)), 'the near grass is tinted to its ground', { here: grass.tint, home: grass.homeTint });
        t.near(game.sky.seaDusk, 0.55, 1e-9, 'its far sea keeps its teal at dusk');
        // the map made from the ground: a cell all of one layer has that layer's colour, shaded
        const C = mapColours(W.palette), x2 = W.mapCanvas.getContext('2d', { willReadFrequently: true }), px = (x, z) => [...x2.getImageData(x + W.half, z + W.half, 1, 1).data].slice(0, 3);
        for (const [slot, name] of [[0, 'palm grass'], [3, 'black sand']]) {
          let q = null;
          for (let z = -120; z < 60 && !q; z++) for (let x = -165; x < 100 && !q; x++) { const k = (z + W.half) * W.n + x + W.half; if (W.splatA[k * 4 + slot] > 0.995 && W.H[k] > 0.6 && W.slopeAt(x, z) < 0.1 && !W.props.some((p) => Math.hypot(p.x - x, p.z - z) < 3)) q = [x, z]; }
          if (!t.ok(!!q, `a spot all ${name}`)) continue;
          const got = px(...q);
          t.ok(got.every((v, i) => Math.abs(v - C[slot][i]) < 14), `${name} on the map at (${q}): its own colour`, { got, want: C[slot] });
        }
        // a tinted prop: an instance's colour is its type's variation times its tint
        const L = game.scenery.layers.find((q) => q.type === 'duskwick_coral_shrub'), tones = new Set();
        let off = 0;
        L.items.forEach((p, k) => { const [r, g, b] = p.tint, want = [r / g, b / g], got = [L.C[k * 3] / L.C[k * 3 + 1], L.C[k * 3 + 2] / L.C[k * 3 + 1]]; tones.add(p.tint); off = Math.max(off, ...got.map((v, i) => Math.abs(v / want[i] - 1))); });
        t.ok(tones.size === 3 && off < 0.08, 'each coral in its own of three tones', { tones: tones.size, off });
      } finally { put(t, -8, 128); await D.realm('home'); game.S.tod = tod; }   // (the last view left him in the air: no swap from there)
      t.frames(2, { draw: true });
      t.eq(game.sky.seaDusk, 0, 'home: the sea as it was');
      if (grass && grass.homeTint) t.ok(grass.tint === grass.homeTint, 'and the grass');
      t.eq(mapColours(game.world.palette), null, 'and the map\'s own colours');
    }],

    ['out of the way: from the reef the terraces\' cliffs only by the ramps cut through them, the Tube, the Cupboard, and the Vault Stair behind its gate', async (t) => {
      const W = await enter(t, 'tower'), { game } = t;
      if (!W) return;
      const p = game.player.pos;
      // a riser stops him, hops and all; the 85° ramps let him up
      for (const a of [100, 135]) {
        const r = W.shoreAt(a), [x, z] = ray(a, r - 9);
        put(t, x, z, 0, 0);
        push(t, -x, -z, 150, 'hop');
        t.ok(p.y < 1.6, `the lowest riser on bearing ${a} is no way up`, p.toArray());
      }
      const up = [8, 14, 18, 23, 29, 35, 41, 47, 54, 60].map((d) => ray(85, W.shoreAt(85) - d));
      put(t, ...up[0], 0, 0);
      t.eq(JSON.stringify(walk(t, up)), 'null', 'the 85° ramps');
      t.ok(p.y > 11.5, 'to the top terrace', p.toArray());
      // the Tube: in to the round room and out again
      const T = LAGOON.tube, L = Math.hypot(T.bx - T.x, T.bz - T.z), ux = (T.bx - T.x) / L, uz = (T.bz - T.z) / L;
      put(t, T.x - ux * 6, T.z - uz * 6, T.x, T.z);
      t.eq(JSON.stringify(walk(t, [[T.x, T.z], [T.bx, T.bz]])), 'null', 'into the Sizzle Sands Tube');
      t.ok(W.darkAt(p.x, p.z) && p.y < 1.4, 'its room is a dark place at ground height');
      for (const how of ['walk', 'hop']) { push(t, -uz, ux, 90, how); t.ok(p.y < 2.4 && W.darkAt(p.x, p.z), `no ${how} over its walls`, p.toArray()); }
      t.eq(JSON.stringify(walk(t, [[T.bx, T.bz], [T.x - ux * 5, T.z - uz * 5]])), 'null', 'and out');
      // the Coral Cupboard
      const C = W.sites.coralCupboard, [ox, oz] = ray(LAGOON.cupboard.at, 1);
      put(t, C.x + ox * 5, C.z + oz * 5, C.x, C.z);
      t.eq(JSON.stringify(walk(t, [[C.x - ox * 2, C.z - oz * 2]])), 'null', 'into the Coral Cupboard');
      t.ok(W.darkAt(p.x, p.z), 'dark in there');
      // the Vault Stair
      const V = LAGOON.vault, [x0, z0] = V.top, gate = W.gates.vaultGate, xe = x0 - 0.9, xw = xe - V.run;
      put(t, x0, z0 + 3, x0, z0);
      for (const how of ['walk', 'roll', 'hop']) { push(t, 0, -1, 110, how); t.ok(p.z > z0 - V.gate && p.y > 13.8, `the lattice gate stops a ${how}`, p.toArray()); }
      for (const dx of [-1, 1]) { put(t, x0 + dx * 2.2, z0 + 1); push(t, 0, -1, 120, 'hop'); t.ok(p.y > 13.5 && p.z > z0 - 2.4, 'nor is there a way beside it', p.toArray()); }
      gate.collider.active = false;
      try {
        const down = [[x0, z0 + 2], [x0, z0 - V.first]];
        for (let k = 0; k < V.flights; k++) { const z = z0 - V.first - V.row * k, end = k % 2 ? xe + 0.9 : xw - 0.9; down.push([end, z]); if (k < V.flights - 1) down.push([end, z - V.row]); }
        put(t, x0, z0 + 3, x0, z0);
        t.eq(JSON.stringify(walk(t, down.concat([[142, -141], [146, -134]]), { near: 0.35 })), 'null', 'open, its six flights lead down');
        t.near(p.y, 1.2, 0.1, 'to the ledge');
        t.eq(JSON.stringify(walk(t, [[142, -141]].concat(down.reverse()), { near: 0.35 })), 'null', 'and back up');
        t.near(p.y, 14, 0.2, 'to the headland');
      } finally { gate.collider.active = true; }
      t.ok(REALMS[ID].hidden === false && gate.collider.active !== false, 'the land is out (S-091), and this way down stays shut');
    }],

    ['its paintings (S-085): the ground\'s eight tiles at both qualities, the grass and the flowers, steam, moths and the glow; home\'s again back home', async (t) => {
      const { game } = t, was = game.settings.get('quality'), M = window.ASSET_MANIFEST, KEYS = ['palmgrass', 'jungle', 'blossom', 'goldsand', 'coral', 'redearth', 'basalt', 'cliff'].map((k) => `duskwick_${k}_hd`);
      const painted = !!M.textures[KEYS[0]], grass = game.modules.find((m) => m.name === 'wp7-perf').grass;
      const ones = (u) => u.uTint.value.every((c) => c.x === 1 && c.y === 1 && c.z === 1);
      try {
        game.settings.set('quality', 'high');
        const W = await enter(t);
        if (!W) return;
        const mat = game.terrain.material, u = mat.userData.uniforms, SLOTS = ['tGrass', 'tForest', 'tMeadow', 'tSand', 'tSnow', 'tDirt', 'tRock', 'tCliff'];
        t.eq(mat.customProgramCacheKey().slice(-1), 't', 'the ground\'s own program');
        if (painted) {
          t.eq(KEYS.filter((k) => !Assets.textures[k]).join(' '), '', 'all eight tiles are loaded');
          SLOTS.forEach((s, i) => t.ok(u[s].value === Assets.textures[KEYS[i]], `${s} shows ${KEYS[i]}`));
          t.ok(ones(u), 'nothing is tinted');
          t.eq([u.uRock.value.x, u.uRock.value.y, u.uCliffSnow.value.z, u.uCliffLum.value].join(' '), '0.9 0 0 2.4', 'the rock and the cliff as they were painted');
          const A = layersState(u), hd = Assets.hdOk ? 1024 : 512;
          t.eq(`${A.kind} ${A.size} ${A.depth}`, `data ${hd} 7`, 'in one array');
          // a quality change goes tile by tile: the same array until the last one is small, a slice at a time
          if (Assets.hdOk) {
            const L = mat.userData.layers, a0 = L.tex, px = (i) => [...L.tex.image.data.slice(i * L.tex.image.width ** 2 * 4, i * L.tex.image.width ** 2 * 4 + 4000)].join(), before = [0, 1, 2, 3, 4, 5, 6].map(px);
            t.game.renderer.initTexture(a0);
            const lo = await Promise.all([0, 3].map((i) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.src = M.textures[KEYS[i]].lo; })));
            const T3 = t.THREE, small = lo.map((im) => { const q = new T3.Texture(im); q.colorSpace = T3.SRGBColorSpace; return q; }), slots = L.slots.slice();
            L.update(slots.map((s, i) => (i === 0 ? small[0] : i === 3 ? small[1] : s)));
            t.ok(L.tex === a0 && [...a0.layerUpdates].join() === '0,3', 'two small tiles rewrite two slices of the same array', [...a0.layerUpdates]);
            const now = [0, 1, 2, 3, 4, 5, 6].map(px);
            t.eq(now.map((p, i) => (p === before[i] ? 1 : 0)).join(''), '0110111', 'and no other');
            L.update(slots);
            t.eq([0, 1, 2, 3, 4, 5, 6].map(px).every((p, i) => p === before[i]), true, 'and back as it was');
            small.forEach((q) => q.dispose());
            game.settings.set('quality', 'low');
            for (let i = 0; i < 200 && !(layersState(u).size === 512 && KEYS.every((k) => Assets.textures[k].userData.lo)); i++) await t.wait(25);   // (the cliff is no slice of the array: it comes by itself)
            const B = layersState(u);
            t.eq(`${B.kind} ${B.size}`, 'data 512', 'low quality: the small tiles');
            t.ok(KEYS.every((k) => Assets.textures[k].userData.lo) && ones(u), 'all eight of them, untinted');
            game.settings.set('quality', 'high');
            for (let i = 0; i < 200 && !(layersState(u).size === 1024 && KEYS.every((k) => !Assets.textures[k].userData.lo)); i++) await t.wait(25);
            t.eq(layersState(u).size, 1024, 'and the full ones again');
            for (let i = 0; i < 200 && Assets.textures.cobble_hd && Assets.textures.cobble_hd.userData.lo; i++) await t.wait(25);
            t.eq(u.uPlaza.value.w, 0, 'home\'s cobbles came anew too, and are not laid here');
          }
        } else {
          t.ok(u.tCliff.value === Assets.tex('cliff', 'rock') && !ones(u), 'no art: home\'s tiles, tinted to its colours', u.uTint.value.map((c) => c.toArray().map((v) => +v.toFixed(2))));
          t.eq(u.uCliffLum.value, 1, 'laid as home\'s are');
        }
        // the grass and the flowers of the Coco Grove
        put(t, -90, 40, -60, 40); t.frames(30, { draw: true });
        if (grass && grass.cards) {
          const own = !!M.billboards.duskwick_card_palmfrond, want = own ? 'duskwick_card_palmfrond duskwick_card_palmfrond' : 'grass_cards flower_cards';
          t.eq(grass.sets.map((s) => s.look.key).join(' '), want, 'its own grass and flowers');
          t.ok(grass.sets.every((s) => s.mesh.material.map === Assets.billboards[s.look.key]) && grass.sets[0].n > 200, 'and they grow here', grass.info());
          t.eq(grass.sets.map((s) => s.mesh.material.userData.uRim.value).join(' '), own ? '1.4 1.4' : '0.72 0.72', 'their ink outlines lightened at the cut edge, home\'s pale rims darkened');
          if (own) t.ok(grass.sets[1].rects.every((r) => r && r.aspect > 0.8 && r.aspect < 1.6), 'each card fits its plant', grass.sets[1].rects);
        } else t.ok(grass && grass.blades && grass.blades.mesh.count > 0, 'no cards at all: blades');
        // what hangs in the air
        const air = ['air-glow', 'air-moth', 'air-steam'], got = game.scenery.root.children.filter((c) => /^air-/.test(c.name));
        t.eq(got.map((c) => c.name).sort().join(' '), air.join(' '), 'steam, moths and the glow, a draw each');
        for (const m of got) {
          const key = W.palette.air[m.name.slice(4)], tex = m.material.uniforms.tCard.value;
          t.ok(DRAWN_KEYS.includes(key) && (M.billboards[key] ? tex === Assets.billboards[key] : tex.isCanvasTexture), `${m.name} shows ${key}${M.billboards[key] ? '' : ', drawn'}`);
        }
      } finally {
        game.settings.set('quality', was);
        if (game.realms.id !== 'home') await t.D.realm('home');
        t.frames(20, { draw: true });
        if (grass && grass.cards) t.eq(grass.sets.map((s) => (s.mesh.material.map === Assets.billboards[s.look.key] ? s.look.key + ' ' + s.mesh.material.userData.uRim.value : '?')).join(' '), 'grass_cards 0.72 flower_cards 0.72', 'home grows its own again');
        t.eq(KEYS.filter((k) => Assets.textures[k]).join(' '), '', 'and none of Duskwick\'s art stays loaded');
      }
    }],

    ['its cards on screen (S-085): steam over a hot pool by day, moths and light on the lagoon only by night', async (t) => {
      const { game, D } = t, W = await enter(t);
      if (!W) return;
      // the pixels a mesh changes: the frame with it against the frame without it
      const gl = game.renderer.getContext(), snap = () => { t.frames(1, { draw: true }); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
      const seen = (name) => {
        const m = game.scenery.root.children.find((c) => c.name === name), all = game.scenery.root.children.map((c) => [c, c.visible]);
        const render = () => { game.renderer.render(game.scene, game.camera); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
        const a = render(); m.visible = false; const b = render(); for (const [c, v] of all) c.visible = v;
        let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++;
        return n;
      };
      const look = (h, x, z, tx, tz, p) => { D.setTime(h); D.teleport(x, z, Math.atan2(tx - x, tz - z), p); t.frames(40); snap(); };
      const out = {};
      look(12, -115, -47, -125.5, -50.75, 0.02); out.steamDay = seen('air-steam'); out.glowDay = seen('air-glow');
      look(12, -15, 92, -15, 82, 0.15); out.mothDay = seen('air-moth');
      look(23, -15, 92, -15, 82, 0.15); out.mothNight = seen('air-moth');
      // (a ring comes and goes over 20 s: the brightest of four looks)
      out.glowNight = 0;
      for (let i = 0; i < 4; i++) { look(23, -9, 108 + i * 8, -16, 108 + i * 8, -0.4); out.glowNight = Math.max(out.glowNight, seen('air-glow')); }
      t.note('pixels', out);
      t.ok(out.steamDay > 300, 'steam over the hot pool by day', out);
      t.ok(out.mothDay === 0 && out.mothNight > 20, 'moths over the square by night, none by day', out);
      t.ok(out.glowDay === 0 && out.glowNight > 100, 'light on the lagoon by night, none by day', out);
    }],

    ['its sound (S-085): the theme at layer 0 while the Tower is dark, the town\'s bed and the shores\', all of it when the beacon burns; home\'s own back home', async (t) => {
      const { game, D } = t, A = t.G.audio, S = game.S, FLAG = 'beacon:duskwick', had = S.flags[FLAG], placed = S.ending ? 3 : progress.placed(S);
      if (!A || A.stub) { t.ok(true, 'audio stubbed (?noaudio=1)'); return; }
      const state = () => `${A.track()} ${A.layer()} ${A.info().bed} ${A.info().dim ? 'dim' : 'lit'}`;
      try {
        delete S.flags[FLAG];
        const W = await enter(t);
        if (!W) return;
        t.frames(20);
        t.eq(state(), 'duskwick 0 duskwick_town dim', 'the jetty: the theme without its marimba, the town\'s bed, dim');
        t.ok(A.check(ID).length === 0 && W.regions.every((r) => A.beds.includes(W.palette.ambience[r.id])), 'the track validates, every region\'s bed is there', A.check(ID));
        for (const [id, x, z] of [['towerhead', 112, -112], ['coralsteps', 126, 30], ['embersands', -118, -30], ['wickhaven', -8, 88]]) {
          put(t, x, z); t.frames(80);
          t.eq(`${game.regions[game.curRegion].id}: ${state()}`, `${id}: duskwick 0 ${id === 'wickhaven' ? 'duskwick_town' : 'duskwick_shore'} dim`, 'its bed');
        }
        // the beacon is kindled while he stands here: no border crossed, no reload
        S.flags[FLAG] = 4;
        t.frames(130);
        t.eq(state(), 'duskwick 1 duskwick_town lit', 'the beacon burns: the marimba joins and the moths wake, within 2 s');
        await D.realm('home');
        D.teleport(game.world.spawns.tree.x, game.world.spawns.tree.z + 10, Math.PI, 0);
        t.frames(60);
        t.eq(state(), `${S.ending ? 'ending' : 'village'} ${placed} village lit`, 'home: its own theme, layer and bed');
        if (!(await enter(t))) return;
        t.frames(20);
        t.eq(state(), 'duskwick 1 duskwick_town lit', 'and lit from the first bar on a later visit');
        delete S.flags[FLAG];
        // heard: 8 bars from the start, dim and lit
        const sec = 20, a = await A.render(null, null, { track: ID, sec, sr: 22050 }), b = await A.render(null, null, { track: ID, sec, sr: 22050, layer: 1 });
        t.note('8 bars', { dim: a, lit: b });
        if (a && b) {
          t.ok(a.rmsL > 0.004 && a.peak < 0.99 && b.peak < 0.99, 'eight bars sound and do not clip', { a, b });
          t.ok(b.rmsL > a.rmsL * 1.03, 'and are fuller with the marimba', { dim: a.rmsL, lit: b.rmsL });
        }
        t.eq(`${A.layer()} ${A.track()}`, '1 duskwick', 'the render left the music as it was');
      } finally {
        if (had === undefined) delete S.flags[FLAG]; else S.flags[FLAG] = had;
        if (game.realms.id !== 'home') await D.realm('home');
      }
    }],

    ['its cards (S-085): the loading card, and the painted map lying on the land under Pip\'s own arrow', async (t) => {
      const { game } = t, ui = game.ui, M = window.ASSET_MANIFEST.ui, W = await enter(t);
      if (!W) return;
      ui.showRealmCard('Duskwick', ID);
      const bg = document.querySelector('#realmcard .lbg').style.backgroundImage, own = M.load_duskwick, back = M.loading_bg;
      t.ok(own ? /load_duskwick(_lo)?\.webp/.test(bg) : back ? /loading_bg/.test(bg) : bg === '', 'the loading card', bg);
      ui.hideRealmCard();
      if (own && back) {
        const C = ui.realmCardEl, u = ui.cardUrl(ID), files = [own.src, own.lo];
        const now = () => { const b = C.querySelector('.lback'); return `${C.classList.contains('art') ? 'its own' : 'late'} ${/loading_bg/.test(b.style.backgroundImage) && getComputedStyle(b).opacity === '1' ? 'over home\'s' : ''}`; };
        const show = () => { ui.showRealmCard('Duskwick', ID); return now(); };
        try {
          await ui.cardArt(ID);
          t.eq(show(), 'its own ', 'its painting is here: shown at once');
          ui.cards.delete(u); ui.cardIn.delete(u);
          t.eq(show(), 'late over home\'s', 'on its way (a first visit): home\'s backdrop, no blank page');
          await ui.cardArt(ID);
          t.eq(now(), 'its own over home\'s', 'and over it the painting, once it is whole');
          own.src = own.lo = 'data:image/webp;base64,AAAA';
          show();
          t.eq(`${await ui.cardArt(ID)} ${now()}`, 'null late over home\'s', 'a file that does not come: home\'s backdrop stays');
        } finally { [own.src, own.lo] = files; ui.hideRealmCard(); }
      }
      const key = landMapKey(W);
      t.eq(key, 'map_duskwick', 'the map\'s key');
      await iconReady(key);
      put(t, 30, 89, 40, 89);
      try {
        ui.openMap(game.player.pos, game.view.yaw, game.S); t.frames(1);
        const c = ui.mapCard, at = (x, z) => [...c.x.getImageData(Math.round((c.cw / 2 + x * c.sc) * c.d), Math.round((c.cw / 2 + z * c.sc) * c.d), 1, 1).data].slice(0, 3);
        t.eq(!!c.art, !!M.map_duskwick, 'the painting is under the markers when there is one');
        const water = at(20, 125), sea = at(-190, -190), land = at(-40, -80);
        t.note('map', { water, sea, land });
        t.ok(water[2] > water[0] + 15, 'the lagoon is water on it', water);
        t.ok(land[1] > land[2] + 20, 'and the knoll\'s side is green', land);
        if (M.map_duskwick) t.ok(sea[0] > 225 && sea[2] < 190, 'in a sea of parchment', sea); else t.ok(sea[2] > sea[0], 'in a blue sea', sea);
        const x0 = c.x.getImageData(Math.round((c.cw / 2 + 30 * c.sc) * c.d), Math.round((c.cw / 2 + 89 * c.sc) * c.d), 1, 1).data;
        t.ok(x0[0] > 235 && x0[1] > 225, 'Pip\'s arrow stands on the east boardwalk', [...x0]);
        const mast = [...c.x.getImageData(Math.round((c.cw / 2 - 8 * c.sc + 6) * c.d), Math.round((c.cw / 2 + 86 * c.sc) * c.d), 1, 1).data];
        t.ok(mast[0] > 240 && mast[1] > 228 && mast[2] > 190, 'the Wick Mast, which the painting does not show, has its badge on the square', mast);
        t.ok(ui.minimap.mapImg === W.mapCanvas, 'the minimap keeps the map made from the ground');
        if (M.map_duskwick) {   // its file failed (offline, before the bundle was cached)
          const fail = () => { iconImg(key).dispatchEvent(new Event('error')); return iconImg(key); };
          ui.closeMenu(true);
          t.eq(fail(), null, 'a painted map that did not come');
          ui.setMap(W.mapCanvas, W);
          t.ok(!!(await iconReady(key)), 'is asked for again on the next visit');
          fail();
          ui.openMap(game.player.pos, game.view.yaw, game.S);
          t.ok(!!(await iconReady(key)), 'and as the card is opened');
          await t.wait(30);
          t.ok(!!c.art, 'which then shows it');
        }
      } finally { ui.closeMenu(true); }
    }],

    ['what grows there (S-084a): palms, coral, stones and tufts in the land\'s colours, seen on the screen in both cameras, and no shader compiled at first sight', async (t) => {
      const { game, D } = t, W = await enter(t);
      if (!W) return;
      const sc = game.scenery, gl = game.renderer.getContext(), M = window.ASSET_MANIFEST.billboards, layer = (type) => sc.layers.find((L) => L.type === type);
      const twice = sc.layers.map((L) => L.type).sort().filter((q, i, l) => q === l[i - 1]);
      t.eq(twice.join(' '), 'boulder bush rock shell shell', 'the bushes and the stones grow in two shapes, the shells in three, nothing else has a second layer');
      t.eq([...new Set(sc.layers.map((L) => L.type))].sort().join(' '), W.scatterTypes.filter((q) => q !== 'duskwick_moth_lantern').concat(ONCE, ONE_OF).sort().join(' '), 'a layer for each of its instanced types (the lanterns are a mesh of their own) and each landmark and piece of the kit that stands but once');
      // the shipped palms, rocks and bushes, in the colours of what is drawn, near and (the palm's proxy) far off
      const mean = (g, keep = () => true) => { const c = g.attributes.color, a = [0, 0, 0]; let n = 0; for (let i = 0; i < c.count; i++) { const v = [c.getX(i), c.getY(i), c.getZ(i)]; if (keep(v)) { v.forEach((q, k) => { a[k] += q; }); n++; } } return n ? a.map((q) => q / n) : [9, 9, 9]; };
      const like = (a, hex, tol) => new t.THREE.Color(hex).toArray().every((v, k) => Math.abs(v - a[k]) < tol), bark = (v) => v[0] > v[1] * 1.2, seenIn = {};
      for (const [far, m] of [['near', layer('tree_palm').m0], ['far', layer('tree_palm').m1]]) {
        const w = mean(m.geometry, bark), l = mean(m.geometry, (v) => !bark(v)); seenIn[far] = [w, l].map((a) => a.map((v) => +v.toFixed(3)));
        t.ok(like(w, DUSK.trunk, 0.09) && like(l, DUSK.leaf, 0.15), `the palm ${far}: brown trunk, teal leaves`, seenIn[far]);
      }
      for (const L of sc.layers.filter((q) => q.type === 'rock' || q.type === 'boulder')) { const a = mean(L.m0.geometry); t.ok(like(a, DUSK.violet, 0.08) || like(a, DUSK.basalt, 0.08), `the ${L.look} is basalt, painted or code-built`, a); }
      const petals = (g) => { const c = g.attributes.color; let n = 0; for (let i = 0; i < c.count; i++) if (c.getX(i) > 0.9 && c.getY(i) < 0.62 && c.getZ(i) > 0.15) n++; return n; };
      t.ok(petals(layer('bush').m0.geometry) > 40, 'coral blossoms on the bush', petals(layer('bush').m0.geometry));
      t.note('the palm\'s colours', seenIn);
      const own = !!M.duskwick_card_palmfrond;
      for (const type of ['grass', 'flowers']) {
        const m = layer(type).m0;
        t.ok(own ? m.material.map === Assets.billboards.duskwick_card_palmfrond && m.material.alphaTest > 0 : !m.material.map && !m.geometry.attributes.uv, `${type}: ${own ? 'the painted cards' : 'tufts of blades in their stead'}`);
      }
      // the pixels a type changes: the frame with it against the frame without it
      const shoot = () => { game.renderer.render(game.scene, game.camera); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
      const seen = (type) => {
        const ms = sc.layers.filter((L) => L.type === type).flatMap((L) => [L.m0, L.ol0, L.m1, L.olP]).filter(Boolean), was = ms.map((m) => m.visible), a = shoot();
        ms.forEach((m) => { m.visible = false; });
        const b = shoot(); ms.forEach((m, i) => { m.visible = was[i]; });
        let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++;
        return +((100 * n) / (a.length / 4)).toFixed(2);
      };
      const at = (type, f = () => true) => W.props.find((p) => p.type === type && !p.removed && f(p)), rim = at('duskwick_hot_pool_rim'), hook = at('duskwick_lamp_hook_post'), stash = at('duskwick_coconut_pile'), pot = at('pot', (p) => p.z < 80);
      const back = (p, d, a) => [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d];
      const clear = (p, d) => { for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, [x, z] = back(p, d, a); if (W.walkable(x, z) && !W.nearColliders(x, z, 0.8, []).length && Math.abs(W.hAt(x, z) - p.y) < 1 && !W.nearColliders((x + p.x) / 2, (z + p.z) / 2, 0.4, []).some((c) => c.prop !== p)) return [x, z]; } return back(p, d, 0); };
      const spots = { tree_palm: [[-76, 30], [-92, 42]], duskwick_hot_pool_rim: [back(rim, RIM.r * rim.s + 4, rim.rot), [rim.x, rim.z]], duskwick_lamp_hook_post: [back(hook, 4, hook.rot + Math.PI), [hook.x, hook.z]], duskwick_coconut_pile: [clear(stash, 2.5), [stash.x, stash.z]], pot: [[pot.x + 2, pot.z + 2], [pot.x, pot.z]], kit_jetty_post: [[-8, 126], [-8, 120]] };
      for (const type of ['duskwick_coral_shrub', 'duskwick_coral_small', 'duskwick_driftwood', 'rock', 'bush', 'grass', 'flowers', 'shell']) {
        const deco = ['grass', 'flowers', 'shell'].includes(type), list = deco ? W.deco : W.props;
        const p = list.find((q) => q.type === type && !q.removed && W.hAt(q.x, q.z) < 4 && W.slopeAt(q.x, q.z) < 0.25 && !W.nearColliders(q.x, q.z, 1.2, []).some((c) => c.prop !== q));
        spots[type] = [clear(p, deco ? 1.6 : 3), [p.x, p.z]];
      }
      D.setTime(11); t.frames(30, { draw: true });
      const progs = () => game.renderer.info.programs.map((p) => p.cacheKey), first = new Set(progs()), px = {};
      for (const cam of ['fp', 'tp']) {
        D.setView(cam);
        for (const type in spots) {
          const [[x, z], [tx, tz]] = spots[type];
          D.teleport(x, z, Math.atan2(tx - x, tz - z), cam === 'fp' ? -0.32 : -0.2); t.frames(40); t.frames(1, { draw: true });
          (px[type] = px[type] || {})[cam] = seen(type);
        }
      }
      D.setView('fp');
      t.note('% of the frame', px);
      const MIN = { grass: 0.02, flowers: 0.02, shell: 0.01 };
      for (const type in px) t.ok(Math.max(px[type].fp, px[type].tp) > (MIN[type] ?? 0.2), `${type} is seen`, px[type]);
      const more = progs().filter((k) => !first.has(k));
      t.eq(more.length, 0, 'nothing was compiled on the way');
      // the sightlines, looked along: from each entry point the ray to the landmark's top meets no trunk or crown
      for (const l of sightlines()) t.eq(W.props.filter((p) => p.type === 'tree_palm' && !p.removed && Math.abs((p.x - l.x) * (l.tz - l.z) - (p.z - l.z) * (l.tx - l.x)) / Math.hypot(l.tx - l.x, l.tz - l.z) < 3 && (p.x - l.x) * (l.tx - l.x) + (p.z - l.z) * (l.tz - l.z) > 0 && Math.hypot(p.x - l.x, p.z - l.z) < Math.hypot(l.tx - l.x, l.tz - l.z)).length, 0, l.id);
    }],

    ['in his way (S-084a): palms, coral and stones stop him and let him slide by, a log and the pools\' stones he hops on to, the sword cuts a bush and a pot, and every hot pool has a way in', async (t) => {
      const { game, D } = t, W = await enter(t);
      if (!W) return;
      const p = game.player.pos, up = W.props.filter((q) => !q.removed), of = (type) => up.filter((q) => q.type === type);
      const alone = (q, r) => W.slopeAt(q.x, q.z) < 0.3 && !W.nearColliders(q.x, q.z, r, []).some((c) => c.prop !== q) && [0, 1, 2, 3, 4, 5, 6, 7].every((k) => { const a = (k / 8) * Math.PI * 2, x = q.x + Math.sin(a) * r, z = q.z + Math.cos(a) * r; return W.walkable(x, z) && Math.abs(W.hAt(x, z) - W.hAt(q.x, q.z)) < 1.2; });
      const body = game.player.r ?? 0.3;
      for (const type of ['tree_palm', 'duskwick_coral_shrub', 'duskwick_coral_small', 'duskwick_coconut_pile', 'duskwick_lamp_hook_post', 'rock']) {
        // (a Lamp Hook has the drop on one side and the next hook 2 m on: he comes along the edge)
        const hook = type === 'duskwick_lamp_hook_post', q = hook ? of(type)[3] : of(type).find((a) => alone(a, type === 'duskwick_coconut_pile' ? 1.8 : 3)), from = hook ? 1.1 : 2.2;
        if (!t.ok(!!q, `a ${type} on open ground`)) continue;
        const cs = W.colliders.filter((c) => c.prop === q), a = q.rot + (hook ? Math.PI / 2 : 0), dx = -Math.sin(a), dz = -Math.cos(a), gap = () => Math.min(...cs.map((c) => W.colliderDist(c, p.x, p.z)));
        // straight at it: he stops at its edge, never inside
        put(t, q.x - dx * from, q.z - dz * from, q.x, q.z);
        let least = 9;
        D.look(Math.atan2(dx, dz), 0); D.move(0, 1);
        for (let i = 0; i < 70; i++) { t.frames(1); least = Math.min(least, gap()); }
        D.move(0, 0); t.frames(10);
        t.ok(least > body - 0.06 && least < body + 0.2, `${type}: he comes up against it (${least.toFixed(2)} m)`, p.toArray());
        // a little off its middle: he slides by
        const off = 0.55 * Math.min(1, cs[0].r), sx = q.x - dx * from + dz * off, sz = q.z - dz * from - dx * off;
        put(t, sx, sz, sx + dx, sz + dz);
        push(t, dx, dz, hook ? 60 : 130);
        t.ok((p.x - sx) * dx + (p.z - sz) * dz > from + 0.6, `${type}: and slides round it`, { from: [sx, sz], to: p.toArray() });
      }
      // hopped on to: a log, a stone of a pool's rim
      const hopOn = (q, x, z, fx, fz, name) => {
        put(t, x, z, fx, fz);
        D.look(Math.atan2(fx - x, fz - z), 0);
        let on = null;
        // (a held hop: a tap is too low for the higher stones; he eases off the stick as he nears its middle, or a hop carries him right across)
        for (let i = 0; i < 160 && !on; i++) { const far = Math.hypot(fx - p.x, fz - p.z); if (far > 0.05) D.look(Math.atan2(fx - p.x, fz - p.z), 0); D.move(0, far > 0.05 ? Math.min(1, 0.7 * far) : 0); if (i % 50 === 4) t.hold('jump'); if (i % 50 === 12) t.release('jump'); t.frames(1); const st = game.player.grounded && W.standTop(p.x, p.z, p.y); if (st && st.c.prop === q && Math.abs(p.y - st.y) < 0.06) on = st.y; }
        t.release('jump'); D.move(0, 0); t.frames(4);
        t.ok(on !== null && on > W.hAt(q.x, q.z) + 0.12, `${name}: on top of it`, { on, at: p.toArray(), ground: W.hAt(q.x, q.z) });
      };
      const log = of('duskwick_driftwood').find((a) => alone(a, 2.6)), lx = Math.sin(log.rot), lz = Math.cos(log.rot);
      // near its one end, along it to the other and off that; then at its middle, and off its side: the wood holds him up all the way, the air beside it does not
      const C = W.colliders.find((c) => c.prop === log), ax = Math.cos(log.rot), az = -Math.sin(log.rot), end = SOLID.duskwick_driftwood.hx * log.s, u = () => (p.x - log.x) * ax + (p.z - log.z) * az, on = () => game.player.standOn === C;
      hopOn(log, log.x + ax * 0.8 * end + lx * 1.5, log.z + az * 0.8 * end + lz * 1.5, log.x + ax * 0.8 * end, log.z + az * 0.8 * end, 'a log, near its end');
      const go = (x, z, k) => { D.look(Math.atan2(x - p.x, z - p.z), 0); D.move(0, k); t.frames(1); };
      let n = 0;
      for (; n < 240 && on() && u() > -0.95 * end; n++) go(log.x - ax * (end + 1), log.z - az * (end + 1), 0.6);
      t.ok(on() && u() <= -0.95 * end, 'and along it to the other end', { frames: n, along: u() / end, at: p.toArray() });
      for (n = 0; n < 90 && on(); n++) go(log.x - ax * (end + 2), log.z - az * (end + 2), 0.6);
      t.frames(30);
      t.ok(u() < -end && !on() && game.player.grounded && Math.abs(p.y - W.hAt(p.x, p.z)) < 0.02, 'off its end he is back on the ground', { along: u() / end, at: p.toArray() });
      D.move(0, 0);
      hopOn(log, log.x + lx * 1.5, log.z + lz * 1.5, log.x, log.z, 'a log');
      let beside = -9;
      for (n = 0; n < 90 && on(); n++) { beside = Math.max(beside, W.colliderDist(C, p.x, p.z)); go(p.x + lx, p.z + lz, 0.4); }
      D.move(0, 0); t.frames(30);
      t.ok(!on() && beside < 0.2 && Math.abs(p.y - W.hAt(p.x, p.z)) < 0.02, `nothing holds him up beside it (${beside.toFixed(2)} m from the wood)`, p.toArray());
      // the hot pools: in by the way in, a soak, out again; and on to the stones from outside
      for (const q of of('duskwick_hot_pool_rim')) {
        const d = RIM.r * q.s, ox = Math.sin(q.rot), oz = Math.cos(q.rot);
        put(t, q.x + ox * (d + 2.6), q.z + oz * (d + 2.6), q.x, q.z);
        t.eq(JSON.stringify(walk(t, [[q.x, q.z], [q.x + ox * (d + 2.4), q.z + oz * (d + 2.4)]])), 'null', `into the pool at (${q.x}, ${q.z}) and out`);
      }
      const rim = of('duskwick_hot_pool_rim')[0], stone = W.colliders.filter((c) => c.prop === rim)[5], sa = Math.atan2(stone.x - rim.x, stone.z - rim.z);
      hopOn(rim, stone.x + Math.sin(sa) * 1.7, stone.z + Math.cos(sa) * 1.7, stone.x, stone.z, 'a stone of the rim');
      // a bush and a pot are cut, and let him through
      for (const [type, r, d] of [['bush', 2.4, 1.35], ['pot', 0, 1.05]]) {
        const q = type === 'pot' ? of('pot').find((a) => a.z < 80) : of(type).find((a) => alone(a, r));
        const dirs = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => (k / 8) * Math.PI * 2), a = dirs.find((b) => { const x = q.x + Math.sin(b) * d, z = q.z + Math.cos(b) * d; return W.walkable(x, z) && !W.nearColliders(x, z, 0.35, []).some((c) => c.prop !== q && W.colliderDist(c, x, z) < 0.35); });
        put(t, q.x + Math.sin(a) * d, q.z + Math.cos(a) * d, q.x, q.z);
        D.look(Math.atan2(q.x - p.x, q.z - p.z), -0.35);
        const L = q._inst.L, k = q._inst.k;
        t.ok(!q.cut && !L.hidden[k], `${type}: there it stands`);
        for (let i = 0; i < 90 && !q.cut; i++) { if (i % 30 === 0) t.press('attack'); t.frames(1); }
        t.frames(40);   // (the swing runs out)
        t.ok(q.cut && L.hidden[k] === 1 && W.colliders.filter((c) => c.prop === q).every((c) => c.active === false), `${type}: cut, gone from the picture and out of the way`);
      }
      // and the paths stay clear of all of it: P2b through the Coco Grove, P5 along the north coast
      put(t, -84.6, 90, -96, 66);
      t.eq(JSON.stringify(walk(t, every(W.paths.P2b, 3))), 'null', 'through the Coco Grove');
      put(t, W.paths.P5[2].x, W.paths.P5[2].z, W.paths.P5[8].x, W.paths.P5[8].z);
      t.eq(JSON.stringify(walk(t, every(W.paths.P5, 5))), 'null', 'the whole Old Shore Walk');
      t.eq(errsOf(game), '{}', 'no module error');
    }],

    ['the Tower (S-084b): Knock at its locked door, its line and no way in; up the outer stair to the window ledge and down, in both cameras', async (t) => {
      const { game, D } = t, W = await enter(t, 'tower'), S = game.S, had = { ...S.flags };
      if (!W) return;
      const pl = game.player, p = pl.pos, door = W.interact.find((i) => i.kind === 'door'), prompt = () => { const q = game.findTarget(); return q ? q.label : null; };
      const deck = (id) => W.bridges.find((b) => b.id === id), up = (...a) => putUp(t, ...a), reach = TC.reachY;
      try {
        delete S.flags.towerKnocked; S.flags.towerOpen = true;   // (what offers the way in, once there is a realm behind it)
        S.flags['scene:ch8-thief'] = true;   // (the glimpse on the way up has its own tests, below)
        for (const cam of ['fp', 'tp']) {
          D.setView(cam);
          D.teleport(door.x - 0.95, door.z + 0.95, Math.PI * 0.75, 0); t.frames(30);
          t.eq(prompt(), 'Knock · Tower Door', cam + ': the prompt');
        }
        t.press('interact'); t.frames(5);
        t.ok(!!game.ui.dlg && /Something in there is ticking/.test(game.ui.dlg.lines.join(' ')), 'its line', game.ui.dlg && game.ui.dlg.lines);
        t.ok(!S.flags.towerKnocked, 'a knock counts once its line is read');
        for (let i = 0; i < 12 && game.ui.dlg; i++) { t.press('interact'); t.frames(12); }
        t.ok(!game.ui.dlg && S.flags.towerKnocked === true && game.realms.id === ID && !game.trans, 'read; and no way in is offered');
        t.eq(prompt(), 'Knock · Tower Door', 'he may knock again');
        await t.wait(130);
        // on foot, from before the door to the window ledge and down again
        const L = -119.7, N = -128.3, A = 120, B = 118.6, way = [[A, L], [A, N], [B, N], [B, L], [A, L], [A, N], [B, N], [B, L], [A, L], [A, N], [B, N], [B, -119.9], [120.6, -119.9], [121.6, -119.6]];
        const rig = game.view.tp, boom = rig.boom;
        for (const cam of ['fp', 'tp', 'tp, zoomed out']) {
          D.setView(cam.slice(0, 2)); rig.boom = cam === 'tp, zoomed out' ? rig.boomMax : boom;   // (a long arm behind him as he goes down: the flight rises over it)
          put(t, 118.6, -115.5, A, L);
          const seen = { top: 0, under: 0, wall: 0, arm: 9, f4: false }, c = game.camera.position;
          const each = () => {
            seen.top = Math.max(seen.top, p.y);
            if (Math.hypot(p.x - W.sites.towerF4.x, p.z - W.sites.towerF4.z) < 1 && Math.abs(p.y - 26) < 0.3) seen.f4 = true;
            const d = W.bridgeAt(c.x, c.z, c.y + 0.6);   // the boards under the lens (or just over it: then it is beneath them)
            if (d !== null && d > c.y - 0.02 && d < c.y + 0.6 && d - p.y < 2.2) seen.under++;
            if (Math.hypot(c.x - 126, c.z + 124) < 3) seen.wall++;
            if (cam !== 'fp') seen.arm = Math.min(seen.arm, Math.hypot(c.x - p.x, c.z - p.z));
          };
          t.eq(JSON.stringify(walk(t, way, { near: 0.35, each })), 'null', cam + ': up the six flights and over the walkway to the ledge');
          t.near(p.y, 32, 0.02, cam + ': 18 m over the door');
          t.ok(seen.f4, cam + ': by the top of the fourth flight at h 26');
          t.ok(pl.grounded && !pl.stuck && pl.surfaceHere() === 'wood', cam + ': he stands on its planks');
          // the door is right under him. He turns to it and looks down at it: without the limit on the height it would be offered through the planks
          const down = Math.atan2(door.x - p.x, door.z - p.z);
          D.look(down, 0); D.move(0, 1); t.frames(4); D.move(0, 0); t.frames(12);
          D.look(Math.atan2(door.x - p.x, door.z - p.z), -1.45); t.frames(10);
          TC.reachY = 99; t.eq(prompt(), 'Knock · Tower Door', cam + ': he faces the door under the ledge');
          TC.reachY = reach; t.frames(20); t.eq(prompt(), null, cam + ': and it is not offered');
          t.eq(JSON.stringify(walk(t, way.slice(0, -1).reverse().concat([[118.6, -115.5]]), { near: 0.35, each })), 'null', cam + ': and down');
          t.near(p.y, 14, 0.1, cam + ': to the ground');
          t.eq(seen.under + seen.wall, 0, cam + ': the camera is never under the boards nor in the wall');
          t.note(cam, seen);
        }
        rig.boom = boom; D.setView('fp');
        // the ropes hold, high over the ground
        for (const [x, z, y, dx, dz, name] of [[119.3, -128.4, 23, 0.3, -1, 'a landing'], [118.6, -124, 24.5, -1, 0.1, 'a flight'], [121.6, -119.6, 32, -0.7, 0.7, 'the ledge'], [119, -119.9, 32, 0.1, 1, 'the walkway'], [122.7, -120.7, 32, 1, 0.9, 'the sill']]) for (const how of ['walk', 'roll', 'hop']) {
          up(x, z, y);
          let low = 99;
          D.look(Math.atan2(dx, dz), 0); D.move(0, 1);
          for (let i = 0; i < 80; i++) { if (how === 'roll' && i % 40 === 5) t.press('dash'); if (how === 'hop' && i % 45 === 5) t.press('jump'); t.frames(1); low = Math.min(low, p.y); }
          D.move(0, 0); t.frames(15);
          t.ok(low > y - 3.2 && pl.grounded && W.bridgeAt(p.x, p.z, p.y) !== null && p.y > 19, `a ${how} at the rope of ${name} stays up there`, p.toArray());
        }
        // stuck recovery puts him back at the height he was at
        up(119.3, -119.7, 26); t.frames(60);
        t.near(pl.lastSafe.y, 26, 0.01, 'his last safe spot is up on the landing');
        pl.unstick(); t.near(p.y, 26, 0.01, 'and he is put back there, not on the ground under it');
        // under the stair: he walks where there is room, and is stopped where there is none
        put(t, 118.6, -131, 118.6, -124);
        push(t, 0, 1, 70); t.ok(p.z > -127 && p.y < 14.2, 'under the second flight', p.toArray());
        put(t, 120, -130.5, 120, -120);
        push(t, 0, 1, 140); t.ok(p.y < 14.2 && p.z < -123.2, 'and under the first only as far as his head fits', p.toArray());
        t.ok(deck('towerF1').high === true, 'they are high decks');
        t.eq(errsOf(game), '{}', 'no module error');
      } finally { TC.reachY = reach; for (const k in S.flags) if (!(k in had)) delete S.flags[k]; Object.assign(S.flags, had); D.setView('fp'); }
    }],

    ['the lanterns (S-084b): one in three burns by night while the Tower is dark, all of them light down once its beacon burns, none by day', async (t) => {
      const { game, D } = t, S = game.S, FLAG = 'beacon:duskwick', had = S.flags[FLAG];
      try {
        delete S.flags[FLAG];
        const W = await enter(t);
        if (!W) return;
        const of = (name) => game.scenery.root.children.find((c) => c.name === name), mesh = of('lanterns'), glow = of('lantern-glow'), lamp = mesh.geometry.attributes.aLamp, n = W.lampStrings.lamps.length, uLit = mesh.userData.uLit;
        t.eq(mesh.count, n, 'one instance a lantern');
        const burning = () => { let k = 0; for (let i = 0; i < n; i++) { const e = lamp.getZ(i), x = Math.min(1, Math.max(0, (uLit.value * 1.12 - e) / 0.12)); if (Math.max(lamp.getY(i), x * x * (3 - 2 * x)) > 0.5) k++; } return k; };
        const render = () => { const gl = game.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); game.renderer.render(game.scene, game.camera); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
        const light = () => { const v = [mesh.visible, glow.visible], a = render(); glow.visible = false; const b = render(); [mesh.visible, glow.visible] = v; let q = 0; for (let i = 0; i < a.length; i += 4) q += Math.max(0, a[i] - b[i]); return Math.round(q / 255); };
        const look = (h) => { D.setTime(h); D.teleport(-8, 104, Math.PI, 0.24); t.frames(30); t.frames(2, { draw: true }); return light(); };
        const day = look(12), dim = look(23), k = burning();
        t.near(uLit.value, 0, 1e-6, 'dim while the beacon is dark');
        t.ok(k / n > 0.26 && k / n < 0.4, `${k} of ${n} burn: one in three`);
        t.ok(!lamp.getY(n - 1) && W.lampStrings.lamps[n - 1].s === 3, 'the great one at the mast\'s top is dark');
        S.flags[FLAG] = 4;
        t.frames(1, { draw: true }); t.frames(60); t.frames(1, { draw: true });
        const some = burning();
        t.ok(uLit.value > 0.1 && uLit.value < 0.6 && some > k && some < n, 'the beacon is kindled: a second later they are lighting down', { lit: uLit.value, some });
        t.frames(260); t.frames(2, { draw: true });
        t.eq(burning(), n, 'and within five every one of them burns');
        const all = light();
        t.note('light', { day, dim, all });
        t.ok(day === 0 && dim > 40 && all > dim * 1.8, 'seen so: none by day, a few by night, all of them', { day, dim, all });
        delete S.flags[FLAG]; t.frames(1, { draw: true }); t.frames(300); t.frames(1, { draw: true });
        t.eq(burning(), k, 'and dim again in a save where it does not');
        S.flags[FLAG] = 4;
        await D.realm('home');
        if (!(await enter(t))) return;
        t.frames(2, { draw: true });
        t.near(game.scenery.root.children.find((c) => c.name === 'lanterns').userData.uLit.value, 1, 1e-6, 'on a later visit they burn from the first moment');
      } finally { if (had === undefined) delete S.flags[FLAG]; else S.flags[FLAG] = had; if (game.realms.id !== 'home') await D.realm('home'); }
    }],

    ['the landmarks (S-084b): from the jetty the Wick Mast straight ahead and the Tower to its right, in both cameras; rock over the Tube and the Cupboard, with the camera under it', async (t) => {
      const { game, D, THREE } = t, W = await enter(t);
      if (!W) return;
      const sc = game.scenery, cam = game.camera, p = game.player.pos, v = new THREE.Vector3(), layer = (type) => sc.layers.find((L) => L.type === type);
      const render = () => { const gl = game.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); game.renderer.render(game.scene, cam); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
      const seen = (type) => { const ms = sc.layers.filter((L) => L.type === type).flatMap((L) => [L.m0, L.ol0, L.m1, L.olP]).filter(Boolean), was = ms.map((m) => m.visible), a = render(); ms.forEach((m) => { m.visible = false; }); const b = render(); ms.forEach((m, i) => { m.visible = was[i]; }); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++; return n; };
      D.setTime(11);
      for (const mode of ['fp', 'tp']) {
        D.setView(mode); D.teleport(-8, 128, Math.PI, 0); t.frames(60); t.frames(2, { draw: true });
        const at = (x, y, z) => { v.set(x, y, z).project(cam); return [+v.x.toFixed(3), +v.y.toFixed(3)]; };
        const mast = at(-8, 17.4, 86), tower = at(126, 41, -124), px = { mast: seen('duskwick_wick_mast'), tower: seen('duskwick_tower') };
        t.note(mode, { mast, tower, px, camera: cam.position.toArray().map((q) => +q.toFixed(2)) });
        t.ok(Math.abs(mast[0]) < 0.3 && mast[1] < 0.98, mode + ': the mast is straight ahead, top and all', mast);
        t.ok(tower[0] > mast[0] + 0.15 && tower[0] < 0.98 && Math.abs(tower[1]) < 0.9, mode + ': the Tower\'s top is to its right', tower);
        t.ok(px.mast > 250 && px.tower > 60, mode + ': and both are seen, nothing before them', px);
        // the ground does not come between: a ray from the eye to each top
        for (const [x, y, z] of [[-8, 17.4, 86], [126, 41, -124]]) { let hid = null; const c = cam.position; for (let k = 0.004; k < 0.985; k += 0.002) { const q = [c.x + (x - c.x) * k, c.y + (y - c.y) * k, c.z + (z - c.z) * k]; if (W.hAt(q[0], q[2]) > q[1]) { hid = q; break; } } t.eq(hid, null, mode + ': no hill hides it'); }
      }
      t.ok(!!W.landmarks.find((l) => l.region === 'towerhead') && D.atmo.caps().length === 4, 'the fog never swallows them: four caps', D.atmo.caps());
      // under the rock: third person in the Tube's room and in the Cupboard, all the way round
      const roofed = (x, z) => W.colliders.filter((c) => c.kind === 'roof').some((c) => W.colliderDist(c, x, z) < 0);
      D.setView('tp');
      for (const [name, x, z] of [['the Tube', LAGOON.tube.bx, LAGOON.tube.bz], ['the Tube\'s lane', -72, -47.5], ['the Cupboard', W.sites.coralCupboard.x - 0.9, W.sites.coralCupboard.z - 0.6]]) {
        let over = 0, high = 0;
        for (let k = 0; k < 8; k++) { D.teleport(x, z, (k / 8) * Math.PI * 2, k % 2 ? -0.5 : 0.1); t.frames(30); const c = cam.position; high = Math.max(high, c.y - p.y); if (roofed(c.x, c.z) && c.y > p.y + (name === 'the Cupboard' ? 2.4 : 3.6)) over++; }
        t.eq(over, 0, `${name}: the camera stays under the roof (at most ${high.toFixed(1)} m over his feet)`);
      }
      D.setView('fp');
      // on the terrace over the Cupboard the rock is as solid as it looks
      const C = W.sites.coralCupboard, [ox, oz] = ray(LAGOON.cupboard.at, 1);
      put(t, C.x - ox * 8, C.z - oz * 8, C.x, C.z);
      t.near(p.y, 3, 0.1, 'on the first terrace');
      push(t, ox, oz, 150, 'hop');
      const roof = W.colliders.filter((c) => c.kind === 'roof').map((c) => W.colliderDist(c, p.x, p.z));
      t.ok(p.y > 2.5 && Math.min(...roof) > 0.2 && Math.min(...roof) < 1.2, 'he comes right up to it, and stops', [p.toArray(), Math.min(...roof)]);
      t.eq(errsOf(game), '{}', 'no module error');
    }],

    ['there and back: a second visit finds as much in memory as the first', async (t) => {
      const { game, D } = t, mem = () => ({ geometries: game.renderer.info.memory.geometries, textures: game.renderer.info.memory.textures, children: game.scene.children.length });
      if (!(await enter(t))) return;
      t.frames(20); t.frames(2, { draw: true });
      const a = mem(), e0 = errsOf(game), first = game.realms.last;
      await D.realm('home');
      t.eq(game.realms.id, 'home', 'home again');
      t.ok(!game.realms.resident, 'Duskwick is not kept (it has no resident parent)');
      t.frames(20); t.frames(2, { draw: true });
      // the material programs home has not, told by their source (a program made again gets a new number), at one hour (day and night each compile their own)
      const r3 = game.renderer, gl = r3.getContext(), src = (p) => gl.getAttachedShaders(p.program).map((s) => gl.getShaderSource(s)).join('|'), home = new Set(r3.info.programs.map(src));
      const own = () => { const out = new Map(); game.scene.traverse((o) => { for (const m of [].concat(o.material || [])) { const p = r3.properties.get(m).currentProgram; if (p && !home.has(src(p)) && !out.has(p)) out.set(p, o.name || o.userData.scatter || o.type); } }); return [...out.values()]; };
      if (!(await enter(t))) return;
      t.frames(20); t.frames(2, { draw: true });
      const b = mem();
      const fresh = own();
      t.ok(fresh.length >= 4 && fresh.length <= 12, `${fresh.length} material programs home has not (at most 12 a land: S-084b)`, fresh);
      t.note('programs', fresh);
      t.note('mem', { a, b }); 
      // the way there, in a page that knows its shaders: 1.5 s of work on the development laptop (charter.md#budgets); where the processor is the GPU, all but the warm-up, which is seconds of drawing there. A slower or a busy machine gets as much more as home's World, whose making never changes,
      // takes longer there than the laptop's 0.5 s. One of up to four has to do it: other work comes and goes
      const soft = /swiftshader|llvmpipe|software/i.test(gl.getParameter((gl.getExtension('WEBGL_debug_renderer_info') || {}).UNMASKED_RENDERER_WEBGL || gl.RENDERER)), swaps = [];
      const yard = () => { const t0 = performance.now(); generateRealm('home', { seed: 7151 }); return performance.now() - t0; };
      const judge = () => { const { ms, genMs, warmMs } = game.realms.last, home = yard(), most = 1500 * Math.max(1, home / 500); swaps.push({ ms, genMs, warmMs, home: +home.toFixed(0), most: +most.toFixed(0) }); return ms - (soft ? warmMs : 0) <= most; };
      let good = judge();
      while (!good && swaps.length < 4) { await D.realm('home'); if (!(await enter(t))) return; good = judge(); }
      t.note('swaps', { soft, first, swaps });
      t.ok(good, 'from home to Duskwick within its time', swaps);
      t.ok(Math.abs(a.geometries - b.geometries) <= 2, `geometries ${b.geometries} vs ${a.geometries}`);
      t.ok(Math.abs(a.textures - b.textures) <= 2, `textures ${b.textures} vs ${a.textures}`);
      t.eq(b.children, a.children, 'as many scene children');
      t.eq(errsOf(game), e0, 'no module error');
    }],

    ['a painted model in one of the land\'s slots (S-084a) is what the scene draws, from the next visit on', async (t) => {
      const { game } = t, slot = 'duskwick_coconut_pile', had = Assets.gltf[slot], g = new t.THREE.BoxGeometry(0.6, 0.6, 0.6), n = g.attributes.position.count;
      for (const [k, size] of [['color', 3], ['_glow', 1], ['_ink', 1]]) g.setAttribute(k, new t.THREE.BufferAttribute(new Float32Array(n * size).fill(1), size));
      const mesh = new t.THREE.Mesh(g), scene = new t.THREE.Group(), tris = () => game.scenery.layers.find((L) => L.type === slot).m0.geometry.index.count / 3;
      mesh.name = slot; scene.add(mesh);
      try {
        Assets.gltf[slot] = { scene };   // (as if its file were in the land's bundle)
        if (await enter(t)) t.eq(tris(), 12, 'the stand-in\'s twelve triangles');
      } finally {
        if (had) Assets.gltf[slot] = had; else delete Assets.gltf[slot];
        installPropModels(Assets.gltf);
        g.dispose();
      }
    }],

    ['down the Tower\'s stair in a hurry (S-084b): a hop turned to either side stays inside the ropes', async (t) => {
      const { game, D } = t, W = await enter(t, 'tower');
      if (!W) return;
      const pl = game.player, p = pl.pos, over = {};
      let n = 0;
      // [flight, x, z of its top, the way down (z), h of the top]
      for (const [id, x, z, s, y] of [['towerF2', 118.6, -121, -1, 20], ['towerF3', 120, -127, 1, 23], ['towerF6', 118.6, -121, -1, 32]]) for (const [mode, turns] of [['run', [-60, -45, -30, 30, 45, 60]], ['sprint', [-45, 45]]]) for (const deg of turns) for (const at of [8, 20, 34]) {
        const yaw = s > 0 ? 0 : Math.PI;
        putUp(t, x, z, y - 0.2, yaw); t.frames(6);
        let low = 99, high = 0;
        D.look(yaw, 0); D.move(0, 1); if (mode === 'sprint') D.hold('dash');
        for (let i = 0; i < 100; i++) { if (i === at) { D.look(yaw + deg * D2R, 0); D.press('jump', 250); } t.frames(1); low = Math.min(low, p.y); const d = W.bridgeAt(p.x, p.z, p.y); if (d !== null) high = Math.max(high, p.y - d); }
        D.release('dash'); D.move(0, 0); t.frames(20);
        n++;
        if (high < 0.5) over[`${id} ${mode} ${deg} ${at}`] = 'no hop';
        if (low < y - 3.2 || !pl.grounded || W.bridgeAt(p.x, p.z, p.y) === null) over[`${id} ${mode} ${deg} ${at}`] = [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1), +low.toFixed(1)];
      }
      t.eq(JSON.stringify(over), '{}', `${n} hops on the way down three flights: none over the ropes`);
      t.eq(errsOf(game), '{}', 'no module error');
    }],

    ['Save & Quit on the Tower\'s stair, on the ledge and under a boardwalk (S-084b): Continue finds him on that floor', async (t) => {
      const { game, D } = t;
      if (!(await enter(t, 'tower'))) return;
      const p = game.player.pos, at = () => [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)].join(' ');
      const again = async (o = {}) => { D.loadSave({ ...structuredClone(store.get(SAVE_KEY)), ...o }); await settle(t); for (let i = 0; i < 40 && game.ui.dlg; i++) { t.dlgDone(); t.frames(3); } t.frames(3); };
      // by the pause menu's own way, on the first flight, where the ground below is no place to stand
      putUp(t, 120, -122, 14.7, 1);
      const was = at();
      game.saveAndQuit(); for (let i = 0; i < 200 && game.state !== 'title'; i++) t.frames(1);
      t.eq(store.get(SAVE_KEY).py, 14.64, 'the save holds the height of his feet');
      game.continueGame(); await settle(t); t.frames(3);
      t.eq(`${game.realms.id} ${at()}`, `${ID} ${was}`, 'the first flight: he is where he was');
      putUp(t, 121.6, -119.6, 32); game.save(true); await again();
      t.eq(at(), '121.6 32 -119.6', 'the window ledge');
      t.ok(game.player.grounded && !game.player.stuck && Math.abs(game.player.lastSafe.y - 32) < 0.01, 'and he stands there');
      const old = structuredClone(store.get(SAVE_KEY)); delete old.py;
      D.loadSave(old); await settle(t); t.frames(3);
      t.near(p.y, 14, 0.1, 'a save without the height (an older one) puts him on the ground, as it did');
      // under the north boardwalk, wading
      putUp(t, -8, 39, -0.25); const under = at(), low = p.y;
      if (t.ok(low < 0.4, 'under the north boardwalk', under)) { game.save(true); await again(); t.near(p.y, low, 0.05, 'and there again, not up on the planks'); }
      await D.realm('home'); game.save(true);
      t.ok(!('py' in store.get(SAVE_KEY)), 'a save at home has no such field');
    }],

    ['as solid as they are drawn (S-084b): from every side of the Chimneys and round the lid over the Cupboard he stops before the rock', async (t) => {
      const { game, D, THREE } = t, W = await enter(t);
      if (!W) return;
      const p = game.player.pos, both = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), ray = new THREE.Raycaster(), v = (x, y, z) => new THREE.Vector3(x, y, z);
      const to = (cx, cz, R, k, n, frames) => { const a = (k / n) * Math.PI * 2, x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R; if (!W.walkable(x, z) || W.hAt(x, z) < 0.3 || W.nearColliders(x, z, 0.4, []).some((c) => W.colliderDist(c, x, z) < 0.35)) return false; put(t, x, z, cx, cz); push(t, cx - x, cz - z, frames); return true; };
      const geo = game.scenery.layers.find((L) => L.type === 'duskwick_chimney').m0.geometry;
      for (const q of W.props.filter((c) => c.type === 'duskwick_chimney')) {
        const m = new THREE.Mesh(geo, both); m.position.set(q.x, q.y, q.z); m.rotation.y = q.rot; m.scale.set(q.s, q.s * q.stretch, q.s); m.updateMatrixWorld(true);
        const inside = []; let n = 0;
        for (let k = 0; k < 16; k++) {
          if (!to(q.x, q.z, 12.5, k, 16, 150)) continue;
          const d = Math.hypot(p.x - q.x, p.z - q.z), dir = v((q.x - p.x) / d, 0, (q.z - p.z) / d);
          if (d > 10.5) continue;   // (a stone or the next stack was in the way)
          n++;
          for (const h of [0.4, 0.7, 0.95]) { ray.set(v(p.x - dir.x * 4, p.y + h, p.z - dir.z * 4), dir); ray.far = 4; if (ray.intersectObject(m).length) { inside.push([k, +p.x.toFixed(1), +p.z.toFixed(1)]); break; } }
        }
        t.ok(n >= 5 && !inside.length, `the Chimney at (${q.x}, ${q.z}): from ${n} sides he comes up to it and stays outside`, inside);
      }
      const roof = new THREE.Mesh(game.scenery.root.children.find((c) => c.name === 'rock-roofs').geometry, both), C = W.sites.coralCupboard, [ox, oz] = [Math.sin(LAGOON.cupboard.at * D2R), -Math.cos(LAGOON.cupboard.at * D2R)], bad = [];
      roof.updateMatrixWorld(true);
      let n = 0;
      for (const [s, u] of [[2, 0], [3.5, 1.2], [1.2, 2.6]]) for (let k = 0; k < 16; k++) {   // (metres into the rock from the anchor and to its right side)
        const cx = C.x - ox * s - oz * u, cz = C.z - oz * s + ox * u;
        if (!to(cx, cz, 8, k, 16, 130)) continue;
        n++;
        ray.set(v(p.x, p.y + 12, p.z), v(0, -1, 0)); ray.far = 20;
        const H = ray.intersectObject(roof).map((h) => h.point.y - p.y);
        if (H.length && Math.max(...H) > 0.35 && Math.min(...H) < 0.95) bad.push([s, k, +p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1), +Math.max(...H).toFixed(2)]);
      }
      t.ok(n > 20 && !bad.length, `the lid over the Cupboard: from ${n} sides it is before him or under his feet, never through him`, bad);
      both.dispose();
      t.eq(errsOf(game), '{}', 'no module error');
    }],

    // S-089's own tests, on Ember Sands: open and level for 18 m ahead
    ...duskwickSpecies(async (t) => {
      if (!(await enter(t))) return null;
      const at = [-72, 20, 45 * D2R];
      t.resetPlayer(); t.D.teleport(...at, 0); t.frames(2);
      return at;
    }),
    ['its creatures (S-089): from six places of the land each region rolls its own two, the monkeys at its palms; nothing in or by Wickhaven, Dimlings only in the Tube and the Cupboard', async (t) => {
      const { game } = t, W = await enter(t);
      if (!W) return;
      const H = stubHurt(game);
      let r;
      try {
        r = await spawnRules(t, { secs: 30, spots: [[-96, 48, 135 * D2R], [-100, -30, 0], [120, 30, 0], [90, -90, 0], [-8, 88, 0], [-62, -38, 0]] });
      } finally { H.restore(); t.clearEnemies(); }
      t.note('spawned', r.seen);
      t.eq(r.bad.join('; '), '', 'every rule holds, at the spawn and for the second after it');
      for (const id of ['embersands', 'coralsteps', 'towerhead']) t.ok(Object.keys(r.seen).some((k) => k.startsWith(id + ':')), id + ' has creatures', r.seen);
      for (const e of ['sizzle_beetle', 'coco_clonk', 'dimling']) t.ok(Object.keys(r.seen).some((k) => k.endsWith(':' + e)), e + ' came', r.seen);
      t.eq(errsOf(game), '{}', 'no module error');
    }],

    ['the Tower\'s stair is out of the creatures\' reach (S-084b, S-089): a monkey and a beetle at its foot let him be on a landing, a flight and the ledge, and forget him on his way up; the planks stop a coconut', async (t) => {
      const { game, D } = t, W = await enter(t, 'tower');
      if (!W) return;
      const pl = game.player, p = pl.pos, S = game.S, had = S.flags['scene:ch8-thief'], H = stubHurt(game), tells = [], off = game.events.on(EV.TELEGRAPH, (q) => tells.push(q.source));
      S.flags['scene:ch8-thief'] = true;   // (its glimpse has its own tests)
      const foot = (type, x, z) => { t.clearEnemies(); const e = D.actors.spawn(type, x, z, { face: true }); e.noticed = true; e.noticeT = 0; e.cool = 0; tells.length = H.calls.length = 0; return e; };
      const TWO = [['coco_clonk', 111, -132], ['sizzle_beetle', 114, -131]];
      try {
        D.freezeAI(false);
        // on the ground each of them goes for him from there (else the rest proves nothing)
        for (const [type, x, z] of TWO) { put(t, x - 5, z, x, z); const e = foot(type, x, z); for (let i = 0; i < 600 && !tells.length; i++) t.frames(1); t.ok(tells[0] === e, `on the ground the ${type} winds up at him`, { state: e.state, d: e.dist() }); }
        for (const [x, z, y, name] of [[118.6, -128.3, 17, 'the first landing'], [118.6, -128.3, 23, 'the third landing'], [118.6, -121, 25.8, 'the fourth flight'], [121.6, -119.6, 32, 'the ledge']]) for (const [type, ex, ez] of TWO) {
          t.clearEnemies(); putUp(t, x, z, y);
          const e = foot(type, ex, ez), at = p.y;
          if (type === 'coco_clonk') { e.tryAttack(); tells.length = 0; }   // (about to throw as he got there)
          t.frames(2); t.ok(!e.noticed, `${name}: the ${type} forgets him`);
          let saw = 0;
          for (let i = 0; i < 600; i++) { if (i % 60 === 5) t.press('jump'); t.frames(1); if (e.noticed) saw++; }   // (a hop up there is no way back into its sight)
          t.eq([tells.length, H.calls.length, saw, game.projectiles.length].join(' '), '0 0 0 0', `${name}: no wind-up, no hit, not seen again, nothing thrown by the ${type}`);
          t.near(p.y, at, 1.3, name + ': he is still up there');
        }
        // on foot up the first flight with a monkey after him: by the landing it has let him go
        put(t, 118.6, -115.5, 120, -119.7);
        const e = foot('coco_clonk', 112, -112), mid = [];
        t.eq(JSON.stringify(walk(t, [[120, -119.7], [120, -128.3], [118.6, -128.3]], { near: 0.35, each: () => { if (p.y - e.pos.y < 1.5) mid.push(e.noticed); } })), 'null', 'up the first flight');
        t.ok(mid.length > 20 && mid.every(Boolean), 'at the foot of the stair it still has him in sight', mid.length);
        t.ok(!e.noticed, 'on the landing it has not');
        t.frames(240); tells.length = H.calls.length = 0; t.frames(400);   // (what flew when he got there has come down)
        t.eq(tells.length + H.calls.length, 0, 'and throws no more');
        // a slope is no deck: from the headland down to one far below it, all is as it was
        put(t, 100, -104); e.pos.y = W.ground(100, -104) - 6; t.ok(!e.aloft(pl), 'on the ground, however much higher, he is in its reach');
        // a coconut at an empty landing, from under it and from over it
        t.clearEnemies(); put(t, 100, -104);
        for (const [y0, vy, lo, hi, how] of [[20.5, 9, 22.4, 23, 'from below'], [25, 0, 22.9, 23.4, 'from above']]) {
          game.spawnProjectile('coconut', 118.6, y0, -128.3, 0, 0, { vy, grav: 9 });
          const q = game.projectiles[game.projectiles.length - 1];
          let n = 0; for (; n < 120 && q.alive; n++) t.frames(1);
          t.ok(!q.alive && q.pos.y > lo && q.pos.y < hi, `${how} it cracks on the planks at h 23`, { y: q.pos.y, n });
        }
        t.eq(errsOf(game), '{}', 'no module error');
      } finally { off(); H.restore(); t.clearEnemies(); D.freezeAI(true); if (had === undefined) delete S.flags['scene:ch8-thief']; else S.flags['scene:ch8-thief'] = had; }
    }],

    // S-090's, at the Tower itself: up the fourth flight to its top, right under the window ledge
    ...thiefTests(async (t) => {
      const W = await enter(t);
      if (!W) return null;
      return {
        from: [118.6, -126.5, 23.43], starts: [[118.6, -120.4], [118.6, -119.6], [119.6, -119.6], [118.3, -119.3], [120.2, -119.7], [119.3, -119.2]],
        door: W.interact.find((o) => o.kind === 'door'), at: [120, -118, 135 * D2R], open: [96, -104, 0], away: [84, -80], off() {},
      };
    }),
    ...findsTests({ enter, put, putUp, walk, settle }),
    ...peopleTests({ enter, put, settle }),
    ...chapterTests({ enter, put }),
    ...lampTests({ enter, put }),
    ...bazaarTests({ enter, put }),
    ...duskHollowTests({ enter, put, settle }),
    ...traceTests({ enter, settle }),
  ], { desc: 'Duskwick (S-083): the jetty, every region on foot with its card, the stilt town and its rails, the way under its boardwalks, the ramps, the caves, the Vault Stair, its colours in shared files, no leaks; its paintings, its sound and its cards (S-085); what grows there (S-084a); the Tower and its stair, the lanterns, the landmarks (S-084b); its finds (S-086a); its two Hollows (S-093)', prepare: { view: 'fp', god: true, freeze: true, time: 12 } });
}
