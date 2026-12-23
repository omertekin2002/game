// The `duskwick` in-page suite: the first land beyond home (registered by js/debug/tests.js; only loaded with ?debug=1). S-083, the
// ground (js/realms/recipes/lagoon.js): Pip walks it with the stick, in the real physics.
//   the jetty        he lands on the planks facing the town: Wickhaven's card, its fog, no module error; the ground's own colours
//                     (home's textures tinted while S-085's are missing); the pools, decks and gate drawn
//   every region     on foot along P1, P2 and P3 to their ends: each region's card shows by its entry point
//   Wickhaven        every house deck, the Long House and the bazaar pier over the planks; the rope rails hold a walk, a roll and a hop
//   out of the way   the terraces only by their ramps, the Tube and the Cupboard, the wading rim, the Vault Stair behind its gate
//   there and back   leaving Duskwick and coming again leaves nothing behind
// The realm's budgets, leaks from home and fog are the `realm` suite's, as every realm's.
import { Assets } from '../../assets.js';
import { EV } from '../../events.js';
import { fogOf } from '../../realms/palettes.js';
import { REALMS } from '../../realms/index.js';
import { LAGOON, TOWN } from '../../realms/recipes/lagoon.js';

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
      const own = !!(Assets.textures.duskwick_palmgrass_hd || Assets.textures.duskwick_palmgrass);
      t.ok(!!u.uTint && u.uTint.value.length === 8, 'and tints home\'s while they are missing');
      if (!own) t.ok(u.uTint.value.some((c) => Math.abs(c.x - 1) + Math.abs(c.y - 1) + Math.abs(c.z - 1) > 0.2), 'by their colours', u.uTint.value.map((c) => c.toArray().map((v) => +v.toFixed(2))));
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
  ], { desc: 'Duskwick (S-083): the jetty, every region on foot with its card, the stilt town and its rails, the ramps, the caves, the Vault Stair, no leaks', prepare: { view: 'fp', god: true, freeze: true, time: 12 } });
}
