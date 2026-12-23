// The `duskwick` in-page suite: the first land beyond home (registered by js/debug/tests.js; only loaded with ?debug=1). S-083, the
// ground (js/realms/recipes/lagoon.js): Pip walks it with the stick, in the real physics.
//   the jetty        he lands on the planks facing the town: Wickhaven's card, its fog, no module error; the ground's own colours
//                     (home's textures tinted while S-085's are missing); the pools, decks and gate drawn
//   every region     on foot along P1, P2 and P3 to their ends: each region's card shows by its entry point
//   Wickhaven        every house deck, the Long House and the bazaar pier over the planks; the rope rails hold a walk, a roll and a hop
//   out of the way   the terraces only by their ramps, the Tube and the Cupboard, the wading rim, the Vault Stair behind its gate
//   its paintings    S-085: the ground's eight tiles, at both qualities; the grass and flowers; the steam, moths and glow
//   its sound        S-085: the theme without its marimba while the Tower is dark, a bed for the town and one for the shores, home's again back home
//   its cards        S-085: the loading card, the painted map lying on the land under the markers (each with its stand-in under ?noassets)
//   what grows there S-084a: the palms, coral, stones and tufts drawn in the land's colours (the painted tufts, or their stand-ins), nothing
//                     compiled at first sight; what stops Pip, what he hops on to, what the sword cuts; into every hot pool by its way in
//   there and back   leaving Duskwick and coming again leaves nothing behind
// The realm's budgets, leaks from home and fog are the `realm` suite's, as every realm's.
import { Assets } from '../../assets.js';
import { EV } from '../../events.js';
import { fogOf } from '../../realms/palettes.js';
import { REALMS } from '../../realms/index.js';
import { LAGOON, TOWN, sightlines } from '../../realms/recipes/lagoon.js';
import { RIM } from '../../realms/props/duskwick.js';
import { propModel } from '../../props.js';
import { DRAWN_KEYS } from '../../realms/air-cards.js';
import { layersState } from '../../terrain.js';
import { iconReady } from '../../hud/icons.js';
import { landMapKey } from '../../hud/nav.js';
import { progress } from '../../data.js';

const ID = 'duskwick', D2R = Math.PI / 180;
const errsOf = (game) => JSON.stringify(Object.fromEntries(game.modErrs));
const banner = (game) => { const b = game.ui.notices && game.ui.notices.banner; return b ? [b.querySelector('.t').textContent, b.querySelector('.s').textContent] : null; };
const ray = (deg, rho) => [Math.sin(deg * D2R) * rho, -Math.cos(deg * D2R) * rho];

/** Pip in Duskwick at a spawn → its World, or null */
async function enter(t, spawn = 'jetty') {
  const r = await t.D.realm(ID, spawn);
  if (!t.ok(r && r.ok !== false && t.game.world.realm === ID, 'entered Duskwick', r)) return null;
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
      const names = game.scenery.root.children.map((c) => c.name).filter((n) => /^(decks|pools|vaultGate)/.test(n)).sort();
      t.eq(names.join(' '), 'decks-east decks-north decks-square decks-vault decks-west pools-hot pools-tide vaultGate', 'the town in five meshes, the pools, the gate');
      const A = t.G.audio;
      if (A && !A.stub) { t.ok(A.check(ID).length === 0, 'its track validates', A.check(ID)); t.eq(A.track(), ID, 'and plays'); }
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
        t.ok(c && c.card[0] === 'Tower Head' && c.card[1] === 'The last light' && far(c, 'towerhead') < 60, 'Tower Head\'s card, on the knoll\'s shoulder', cards.slice());
        t.ok(game.player.pos.y > 13.5, 'on the headland');
        t.eq(JSON.stringify(walk(t, [[124, -104]])), 'null', 'and over to where the Tower lets him out');
        cards.length = 0;
        put(t, 64, 88.1, 68, 88);
        game.curRegion = game.pendRegion = W.regionAt(64, 88);
        t.eq(JSON.stringify(walk(t, every(P.P3, 3))), 'null', 'P3 from the east boardwalk over the terraces to the Reef Shelf');
        c = cards.find((q) => q.id === 'coralsteps');
        t.ok(c && c.card[0] === 'Coral Steps' && c.card[1] === 'Mind the coral' && far(c, 'coralsteps') < 20, 'Coral Steps\' card by its entry point', cards.slice());
        t.ok(game.player.pos.y < 1.1, 'on the reef', game.player.pos.toArray());
        cards.length = 0;
        put(t, -8, 33, -8, 30);
        game.curRegion = game.pendRegion = 0;
        t.eq(JSON.stringify(walk(t, every(P.P2, 4))), 'null', 'P2 past the hot pools to the Chimneys');
        c = cards.find((q) => q.id === 'embersands');
        t.ok(c && c.card[0] === 'Ember Sands' && c.card[1] === 'Black sand, warm toes' && far(c, 'embersands') < 20, 'Ember Sands\' card by its entry point', cards.slice());
        t.ok(['wickhaven', 'towerhead', 'coralsteps', 'embersands'].every((id) => game.S.visited['duskwick:' + id]), 'all four are visited');
      } finally { off(); }
    }],

    ['Wickhaven: over the planks to every house, the Long House and the pier; the rope rails hold', async (t) => {
      const W = await enter(t), { game } = t;
      if (!W) return;
      const low = { y: 99 }, each = (p) => { if (p.y < low.y) { low.y = p.y; low.at = [p.x, p.z]; } };
      for (const [id, x, z, px, pz] of TOWN.houses) {
        put(t, px, pz, x, z);
        t.eq(JSON.stringify(walk(t, [[x, z], [px, pz]], { each })), 'null', `${id}: along its plank and back`);
      }
      put(t, -16, 90, -20, 96);
      t.eq(JSON.stringify(walk(t, [[-20.5, 96.6], [-28.5, 99.2], [-34, 99.5], [-34, 115]], { each })), 'null', 'to the Long House\'s door and down its deck');
      put(t, 0, 94, 6, 96);
      t.eq(JSON.stringify(walk(t, [[7, 96], [12.4, 96.4], [19.4, 110.6]], { each })), 'null', 'the bazaar pier');
      put(t, -8, 100, -8, 120);
      t.eq(JSON.stringify(walk(t, [[-8, 134], [-9, 139]], { each })), 'null', 'the jetty\'s head');
      t.ok(low.y > 1.59, 'never off the planks', low);
      // the rails: a walk, a roll and hops at the edge, on a boardwalk, the square's corner, a house deck and a plank
      for (const [x, z, dx, dz] of [[-8, 50, 1, 0.2], [-8, 120, -1, 0], [40, 89, 0.3, 1], [-20, 80, -1, -1], [-36, 78, 0.4, -1], [6, 57, 1, -1], [-55, 91.1, 0.2, 1]]) for (const how of ['walk', 'roll', 'hop']) {
        put(t, x, z);
        const p = push(t, dx, dz, 100, how);
        t.ok(Math.abs(p.y - 1.6) < 0.02 && W.bridgeAt(p.x, p.z) !== null, `a ${how} at the rail by (${x}, ${z}) stays on the planks`, p.toArray());
      }
      // nor is the bollard in the way of anyone walking round the jetty's head
      put(t, -9.6, 139.6, -5, 139);
      t.eq(JSON.stringify(walk(t, [[-7, 138.6], [-5.6, 137.6]])), 'null', 'round the bollard');
      t.ok(game.world === W, 'still there');
    }],

    ['out of the way: the terraces only by their ramps, the Tube, the Cupboard, the wading rim, and the Vault Stair behind its gate', async (t) => {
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
      // from the south-east beach he wades the lagoon's rim, and no further than his knees
      put(t, 14, 154, 10, 146);
      push(t, -22, -62, 260);
      t.ok(W.hAt(p.x, p.z) >= -0.41 && W.hAt(p.x, p.z) < -0.2, 'the rim is as deep as he wades', p.toArray());
      t.eq(JSON.stringify(walk(t, [[4, 145], [-8, 145.5], [-20, 145]])), 'null', 'and he wades across the mouth, round the jetty\'s end');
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
      t.ok(REALMS[ID].hidden === true, 'and nobody is offered any of it yet');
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
            for (let i = 0; i < 200 && layersState(u).size !== 512; i++) await t.wait(25);
            const B = layersState(u);
            t.eq(`${B.kind} ${B.size}`, 'data 512', 'low quality: the small tiles');
            t.ok(KEYS.every((k) => Assets.textures[k].userData.lo) && ones(u), 'all eight of them, untinted');
            game.settings.set('quality', 'high');
            for (let i = 0; i < 200 && !(layersState(u).size === 1024 && KEYS.every((k) => !Assets.textures[k].userData.lo)); i++) await t.wait(25);
            t.eq(layersState(u).size, 1024, 'and the full ones again');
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
        if (grass && grass.cards) t.eq(grass.sets.map((s) => (s.mesh.material.map === Assets.billboards[s.look.key] ? s.look.key : '?')).join(' '), 'grass_cards flower_cards', 'home grows its own again');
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
      look(12, -112, -47, -122.5, -50.5, 0.02); out.steamDay = seen('air-steam'); out.glowDay = seen('air-glow');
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
        t.ok(ui.minimap.mapImg === W.mapCanvas, 'the minimap keeps the map made from the ground');
      } finally { ui.closeMenu(true); }
    }],

    ['what grows there (S-084a): palms, coral, stones and tufts in the land\'s colours, seen on the screen in both cameras, and no shader compiled at first sight', async (t) => {
      const { game, D } = t, W = await enter(t);
      if (!W) return;
      const sc = game.scenery, gl = game.renderer.getContext(), M = window.ASSET_MANIFEST.billboards, layer = (type) => sc.layers.find((L) => L.type === type);
      t.eq(sc.layers.map((L) => L.type).sort().join(' '), W.scatterTypes.join(' '), 'a layer for each of its fifteen types');
      const skinned = (type) => layer(type).m0.geometry.attributes.color.array.length > 0 && propModel(type, 'duskwick').geo !== propModel(type).geo;
      t.ok(['tree_palm', 'rock', 'boulder', 'bush'].every(skinned), 'the shipped palms, rocks and bushes have a model of their own here');
      const own = !!M.duskwick_card_palmfrond;
      for (const type of ['grass', 'flowers']) {
        const m = layer(type).m0;
        t.ok(own ? m.material.map === Assets.billboards.duskwick_card_palmfrond && m.material.alphaTest > 0 : !m.material.map && !m.geometry.attributes.uv, `${type}: ${own ? 'the painted cards' : 'tufts of blades in their stead'}`);
      }
      // the pixels a type changes: the frame with it against the frame without it
      const shoot = () => { game.renderer.render(game.scene, game.camera); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
      const seen = (type) => {
        const L = layer(type), ms = [L.m0, L.ol0, L.m1, L.olP].filter(Boolean), was = ms.map((m) => m.visible), a = shoot();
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
        // (over its middle he lets go of the stick, or a hop carries him right across)
        for (let i = 0; i < 160 && !on; i++) { const far = Math.hypot(fx - p.x, fz - p.z) > 0.25; if (far) D.look(Math.atan2(fx - p.x, fz - p.z), 0); D.move(0, far ? 1 : 0); if (i % 50 === 4) t.press('jump'); t.frames(1); const st = game.player.grounded && W.standTop(p.x, p.z, p.y); if (st && st.c.prop === q && Math.abs(p.y - st.y) < 0.06) on = st.y; }
        D.move(0, 0); t.frames(4);
        t.ok(on !== null && on > W.hAt(q.x, q.z) + 0.12, `${name}: on top of it`, { on, at: p.toArray(), ground: W.hAt(q.x, q.z) });
      };
      const log = of('duskwick_driftwood').find((a) => alone(a, 2.6)), lx = Math.sin(log.rot), lz = Math.cos(log.rot);
      hopOn(log, log.x + lx * 1.5, log.z + lz * 1.5, log.x, log.z, 'a log');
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

    ['there and back: a second visit finds as much in memory as the first', async (t) => {
      const { game, D } = t, mem = () => ({ geometries: game.renderer.info.memory.geometries, textures: game.renderer.info.memory.textures, children: game.scene.children.length });
      if (!(await enter(t))) return;
      t.frames(20); t.frames(2, { draw: true });
      const a = mem(), e0 = errsOf(game), first = game.realms.last;
      await D.realm('home');
      t.eq(game.realms.id, 'home', 'home again');
      t.ok(!game.realms.resident, 'Duskwick is not kept (it has no resident parent)');
      if (!(await enter(t))) return;
      t.frames(20); t.frames(2, { draw: true });
      const b = mem();
      t.note('mem', { a, b }); t.note('swaps', { first, second: game.realms.last });
      t.ok(Math.abs(a.geometries - b.geometries) <= 2, `geometries ${b.geometries} vs ${a.geometries}`);
      t.ok(Math.abs(a.textures - b.textures) <= 2, `textures ${b.textures} vs ${a.textures}`);
      t.eq(b.children, a.children, 'as many scene children');
      t.eq(errsOf(game), e0, 'no module error');
    }],
  ], { desc: 'Duskwick (S-083): the jetty, every region on foot with its card, the stilt town and its rails, the ramps, the caves, the Vault Stair, no leaks; its paintings, its sound and its cards (S-085); what grows there (S-084a)', prepare: { view: 'fp', god: true, freeze: true, time: 12 } });
}
