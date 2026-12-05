// Realm engine in-page suite (registered by js/debug/tests.js; only loaded with ?debug=1). S-022 adds the gates.
//   realm  the terrain, water and Scenery dispose and build again from the same World with nothing left behind: after
//          three G.debug.world.rebuild() calls renderer.info.memory's geometries and textures are within ±2 of the warm
//          baseline and the scene has as many children, the new build is the one the game, G and the atmosphere read
//          (S-019); then WP9's "reason props" test passes on the rebuilt Scenery. S-020: every rebuild also runs
//          game.setWorld, so the core's world-bound state and each module's onWorld rebuild with it: after three
//          rebuild({ modules: true }) calls nothing leaks, no module logs an error, the lamp pools, landmarks, villagers,
//          vine walls, seeds and halos are as many as at the first build and the modules read the new build; then a set of
//          WP8 and WP9 tests pass on the rebuilt world. S-021, the realm swap (js/realms/manager.js): home ↔ sandbox three
//          times with no leaks, no module errors, Pip on walkable ground and home's prints unchanged; the return to the
//          resident home is fast; no swap during a fight; dizzy in the sandbox wakes at the centre stone; a save in the
//          sandbox Continues there. S-026: a forced portal (home:well → the sandbox) and the sandbox's walk-in way home,
//          with its 1.0 s hold-off. Every swap's realms.last is logged in the result data
//          S-022, the gates every realm in REALMS passes (generated from REALMS: a new realm gets them with no new test
//          code): enter, leave, re-enter x3 with no leaks (not home); every spawn, every portal's back spawn and (when its
//          realm is in REALMS) its paired spawn on the other side walkable and reached; no module error after 60 frames there; fog applied (far ≤ 300, ≤ 120 for the dungeon kinds); the
//          budgets at its views in both cameras (G.debug.perf.views: main ≤ 200 calls, total ≤ 300, ≤ 1.3 M tris; every
//          row in the result data, so the CI log keeps the numbers)
//          S-027: the fog gate also checks the mid-distance tint the sky applies (sky.fogTint, atmoSkyB's tint row) is the
//          realm palette's fog tint for the region under the camera, as atmo.js fogTarget computes it. "sandbox looks like
//          itself": lilac fog (its applied fog colour ΔE > 10 from home's village fog), sky and water, the "Sandbox" region card,
//          the region music name `sandbox`, and slot 0's missing sandbox_lilac falling back to home's grass
//          S-028: "realm music": the village theme at home (its layer = Starseeds placed), the sandbox's own registered
//          track there, the village again back home with the same layer; a Continue into the sandbox plays its track
//          too; "every track validates" (G.audio.check over every track); "bad tracks are refused" (addTrack → false).
//          Headless Chromium may never start the audio context: the checks read the requested track (G.audio.track())
//          S-029: "realm assets": entering the sandbox loads its bundle's texture (sandbox_lilac_hd, slot 0 of its
//          terrain); going home keeps it (home is its parent); a third realm entering (a stub registered by the test)
//          frees it; with the art hidden (?noassets=all, or the key) the sandbox still renders on home's grass
import { store } from '../../core.js';
import { Assets } from '../../assets.js';
import { ATMO } from '../../sky.js';
import { fogOf } from '../../realms/palettes.js';
import { SAVE_KEY, SEED_ORDER, progress } from '../../data.js';
import { yawOf } from '../../util.js';
import { REALMS, generateRealm } from '../../realms/index.js';
import { registerRealmAudio } from '../../realms/manager.js';

const TOL = 2;   // renderer.info.memory geometries / textures, ± against the baseline
// the gates every realm passes (S-022, charter.md#budgets): per view, both cameras
const BUDGET = { mainCalls: 200, totalCalls: 300, totalTris: 1.3e6 };
const NEAR_KINDS = ['crown', 'dungeon', 'hollow', 'interior'];   // 120 m far plane (systems.md#realm-kinds); the rest 300

/** two drawn frames (renderer.info.memory counts a geometry once a frame has uploaded it) */
function warm(t) { t.frames(1, { draw: true }); t.frames(1, { draw: true }); }
const modOf = (game, name) => game.modules.find((m) => m && m.name === name);
/** what the world-bound modules built: counts that must not change across rebuilds of the same World */
function built(game) {
  const w9 = modOf(game, 'wp9-world'), w8 = modOf(game, 'wp8-atmo'), w7 = modOf(game, 'wp7-perf');
  let wp9Meshes = 0;
  w9.root.traverse((o) => { if (o.isMesh || o.isPoints) wp9Meshes++; });
  return {
    pools: w9.pools ? w9.pools.count : 0, landmarks: Object.keys(w9.landmarkObjs || {}).length, wp9Meshes, spans: w9.spans.length, anim: w9.anim.length,
    crownLanterns: w9.crown ? w9.crown.lanterns : 0, lanternHalos: w9.lanternHalos ? w9.lanternHalos.points.geometry.attributes.position.count : 0,
    npcs: game.npcs.length, vines: Object.keys(game.vines).length, pedSeeds: game.pedSeeds.length, treeSeeds: game.treeSeeds.length,
    halos: game.halos.points.geometry.attributes.position.count, cutCells: game.cutHash.size,
    gulls: w8.gulls ? w8.gulls.count : 0, shafts: w8.shafts ? w8.shafts.userData.spots.length : 0, caps: w8.capList.length,
    grass: !!w7.grass,
  };
}
/** module errors as { 'module.hook': count } */
const errsOf = (game) => Object.fromEntries(game.modErrs);
const memOf = (game) => ({ geometries: game.renderer.info.memory.geometries, textures: game.renderer.info.memory.textures, children: game.scene.children.length });

/** tests/lib/world-print.js (outside the site: the URL is built, so the Pages build's import scan leaves it alone) */
const printLib = () => import(new URL('../../../tests/lib/world-print.js', import.meta.url).href);
/** frames (and real time for the loading card's paint) until no realm swap or fade is running → frames run */
async function settleSwap(t, max = 20000) {
  const { game } = t;
  let n = 0;
  for (let i = 0; i < max && (game.realms.busy || game.trans); i++) {
    if (game.trans && game.trans.phase !== 'hold') { t.frames(1); n++; } else await new Promise((r) => setTimeout(r, 0));
  }
  return n;
}

/** Pip in realm `id` (from wherever prepare left him: home) → the realm's World */
async function enter(t, id) {
  const { game, D } = t;
  if (game.realms.id !== id) {
    const r = await D.realm(id);
    if (!t.ok(r && r.ok !== false && game.realms.id === id, `entered ${id}`, r)) return null;
  }
  warm(t);
  return game.world;
}
/** the World of realm `id`: the active one, the resident parent, else generated (pure data) once per call site */
function worldOf(game, id, cache) {
  if (game.world && game.realms.id === id) return game.world;
  if (game.realms.resident && (game.realms.resident.realm || 'home') === id) return game.realms.resident;
  if (!cache.has(id)) cache.set(id, generateRealm(id, id === 'home' ? { seed: game.homeSeed } : {}));
  return cache.get(id);
}
const at = (s) => `(${(+s.x).toFixed(2)}, ${(+s.z).toFixed(2)})`;

/** S-027 (noted in the result data): the fog colour fogged geometry shows at mid distance (fog factor 0.5) toward the
 *  horizon, as installFog's fog_fragment mixes it: atmoSky at y = 0 (the horizon a hair toward the top, then the haze band by hazeK; no sun glow)
 *  mixed toward the region tint by tintK × 0.5 → [r, g, b] displayed 0..1 */
function midFog() {
  const a = ATMO.A.elements, b = ATMO.B.elements, mix = (x, y, k) => x + (y - x) * k;
  const s = 0.02 / 0.52, up = s * s * (3 - 2 * s);   // smoothstep(-0.02, 0.5, 0)
  return [0, 1, 2].map((i) => mix(mix(mix(a[4 + i], a[i], up), a[8 + i], a[7]), b[i], a[11] * 0.5));
}
/** displayed sRGB 0..1 → CIE L*a*b* (D65) */
function lab(c) {
  const lin = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const X = (0.4124 * lin[0] + 0.3576 * lin[1] + 0.1805 * lin[2]) / 0.95047, Y = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  const Z = (0.0193 * lin[0] + 0.1192 * lin[1] + 0.9505 * lin[2]) / 1.08883;
  const f = (v) => (v > 216 / 24389 ? Math.cbrt(v) : (24389 / 27 * v + 16) / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
/** CIE76 ΔE between two displayed colours */
const deltaE = (p, q) => Math.hypot(...lab(p).map((v, i) => v - lab(q)[i]));
const hex = (c) => '#' + c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');

/** S-022: one gate set per realm in REALMS (home is the baseline; debug realms included), generated when the suite
 *  registers, so a realm added to REALMS with its views gets its gates with no new test code */
function gates(id) {
  const R = REALMS[id], out = [];
  if (id !== 'home') {
    out.push([`${id}: enter, leave, re-enter with no leaks`, async (t) => {
      const { game } = t, from = R.parent || 'home';
      if (from !== game.realms.id && !(await enter(t, from))) return;
      // one round trip first: shared textures the realm draws (Assets art its parent had not drawn yet this session) upload
      // on its first visit and stay resident by design. Measured from a cold parent, a shard whose earlier tests never drew
      // them read them as a leak (realm:2/2 once S-027's test moved the order: 74 vs 64, the unchanged base too). A leak
      // per swap still shows across the three measured rounds
      if (!(await enter(t, id)) || !(await enter(t, from))) return;
      warm(t);
      const W0 = game.world, base = memOf(game), e0 = errsOf(game), runs = [];
      for (let i = 1; i <= 3; i++) {
        const W = await enter(t, id);
        if (!W) return;
        const p = game.player.pos;
        t.ok(W.realm === id && t.G.world === W, `swap ${i}: G.world is ${id}`);
        t.ok(W.walkable(p.x, p.z), `swap ${i}: Pip on walkable ground in ${id} ${at(p)}`);
        t.eq(JSON.stringify(errsOf(game)), JSON.stringify(e0), `swap ${i}: no module error in ${id}`);
        const to = game.realms.last;
        if (!(await enter(t, from))) return;
        t.ok(game.realms.id === from && (!R.parent || game.world === W0), `swap ${i}: back in ${from}${R.parent ? ', the same World (the resident parent)' : ''}`);
        t.ok(game.world.walkable(game.player.pos.x, game.player.pos.z), `swap ${i}: Pip on walkable ground in ${from}`);
        t.eq(JSON.stringify(errsOf(game)), JSON.stringify(e0), `swap ${i}: no module error back in ${from}`);
        runs.push({ to, back: game.realms.last, mem: memOf(game) });
      }
      const mem = runs[2].mem;
      t.note('base', base);
      t.note('runs', runs);
      t.ok(Math.abs(mem.geometries - base.geometries) <= TOL, `after the third return: geometries ${mem.geometries} vs ${base.geometries} ± ${TOL}`);
      t.ok(Math.abs(mem.textures - base.textures) <= TOL, `after the third return: textures ${mem.textures} vs ${base.textures} ± ${TOL}`);
      t.eq(mem.children, base.children, 'after the third return: scene children');
      t.ok(!game.realms.resident, 'nothing resident once back');
    }]);
  }
  out.push([`${id}: spawns and portal exits are walkable`, async (t) => {
    const { game } = t;
    const W = await enter(t, id);
    if (!W) return;
    const cache = new Map(), spots = [];
    const check = (Wx, s, what) => {
      spots.push({ what, x: s && s.x, z: s && s.z });
      if (!t.ok(!!s && Number.isFinite(s.x) && Number.isFinite(s.z), `${what} exists`, s)) return;
      t.ok(Wx.walkable(s.x, s.z), `${what} ${at(s)} is walkable`);
      t.ok(Wx.isReached(Wx.reach, s.x, s.z, false), `${what} ${at(s)} is reached`);
    };
    const spawns = Object.entries(W.spawns || {});
    t.ok(spawns.length > 0 && Object.hasOwn(W.spawns, R.arrive), `${id} has spawns, its arrive (${R.arrive}) among them`, Object.keys(W.spawns || {}));
    for (const [sid, s] of spawns) check(W, s, `spawn ${sid}`);
    t.ok(Array.isArray(W.portals), 'W.portals is a list');
    // S-026: every portal's back spawn in this realm (the spot the other side returns to), and its paired spawn on the
    // other side (systems.md#portals: to = { realm, spawn }; its arrive by default) when that realm is in REALMS; a
    // portal into a planned realm is hidden until the realm lands, and gets this check then
    const planned = [];
    for (const p of W.portals || []) {
      if (t.ok(typeof p.back === 'string', `portal ${p.id} has a back spawn`, p.back)) check(W, W.spawns && W.spawns[p.back], `portal ${p.id}'s back spawn ${p.back}`);
      const to = p.to || {}, Rt = Object.hasOwn(REALMS, to.realm) ? REALMS[to.realm] : null;
      if (!Rt) { planned.push(`${p.id} → ${to.realm}`); continue; }
      const Wt = worldOf(game, Rt.id, cache), sid = to.spawn || Rt.arrive;
      check(Wt, Wt.spawns && Wt.spawns[sid], `portal ${p.id} → ${Rt.id}'s spawn ${sid}`);
    }
    t.note('spots', spots);
    t.note('portals', (W.portals || []).length);
    t.note('planned', planned);
  }]);
  out.push([`${id}: no module errors`, async (t) => {
    const { game } = t;
    const e0 = errsOf(game);   // from before entering: earlier suites provoke a module error on purpose (tests.js)
    const W = await enter(t, id);
    if (!W) return;
    for (let i = 0; i < 60; i++) t.frames(1, { draw: i % 10 === 9 });
    const now = errsOf(game), added = Object.fromEntries(Object.entries(now).filter(([k, n]) => n !== e0[k]));
    t.note('before', e0);
    t.note('added', added);
    t.ok(game.world === W && game.realms.id === id, `still in ${id} after 60 frames`);
    t.eq(JSON.stringify(added), '{}', `no module error in ${id} after 60 frames (game.modErrs, against the entries from before entering)`);
  }]);
  out.push([`${id}: fog applied`, async (t) => {
    const { game } = t;
    if (!(await enter(t, id))) return;
    t.frames(2, { draw: true });
    const f = game.scene.fog, max = NEAR_KINDS.includes(R.kind) ? 120 : 300;
    t.note('fog', f && { near: f.near, far: f.far, color: f.color && f.color.getHexString(), kind: R.kind, max });
    if (!t.ok(!!f, 'scene.fog exists')) return;
    t.ok(Number.isFinite(f.far) && f.far > 0 && f.far <= max, `fog.far ${f.far} ≤ ${max} (${R.kind})`);
    // S-027: the palette's fog tint for the region under the camera (fogTarget: the tint, toward the sun colour by dusk / 2)
    t.D.atmo.snapFog();
    t.frames(2, { draw: true });
    const W = game.world, sky = game.sky, cp = game.camera.position, Rg = (W.regions || [])[W.regionAt(cp.x, cp.z)];
    const F = fogOf(W.palette, Rg ? Rg.id : 'village'), dusk = (1 - sky.sunK) * (1 - sky.night);
    const want = sky.fogTint.clone().setHex(F[2] || 0xffffff).lerp(sky.sun.color, dusk * 0.5), got = sky.fogTint;
    const d = Math.max(Math.abs(got.r - want.r), Math.abs(got.g - want.g), Math.abs(got.b - want.b));
    t.note('tint', { region: Rg && Rg.id, palette: W.palette && W.palette.id, want: want.getHexString(), got: got.getHexString(), dusk });
    t.ok(W.palette && Rg, `${id} has a palette and a region table (W.palette, W.regions)`);
    t.ok(d < 1e-3, `the fog tint at mid distance is ${id}'s palette tint for ${Rg && Rg.id} (#${want.getHexString()} vs #${got.getHexString()})`);
  }]);
  out.push([`${id}: budgets at its ${R.views.length} views`, async (t) => {
    const { D } = t;
    t.ok(R.views.length >= 4, `${id} has its 4 views`, R.views.length);
    const rows = await D.perf.views(id);
    t.note('rows', rows);
    t.eq(rows.length, R.views.length * 2, 'a row per view per camera');
    for (const r of rows) {
      const where = `${id} view ${r.view} ${r.cam}`;
      t.ok(r.totalCalls > 0 && r.mainCalls > 0 && r.mainCalls <= r.totalCalls && r.totalTris > 0, `${where}: a whole frame counted (main ${r.mainCalls} of ${r.totalCalls} calls)`, r);
      t.ok(r.mainCalls <= BUDGET.mainCalls, `${where}: main calls ${r.mainCalls} ≤ ${BUDGET.mainCalls}`, r);
      t.ok(r.totalCalls <= BUDGET.totalCalls, `${where}: total calls ${r.totalCalls} ≤ ${BUDGET.totalCalls}`, r);
      t.ok(r.totalTris <= BUDGET.totalTris, `${where}: total tris ${r.totalTris} ≤ ${BUDGET.totalTris}`, r);
    }
  }]);
  return out;
}

export default function register(suite, testFn) {
  suite('realm', [
    ['terrain, water and scenery rebuild with no leaks', (t) => {
      const { game, D, W } = t;
      warm(t);
      const base = memOf(game);
      const old = { scenery: game.scenery, terrain: game.terrain, water: game.water, layers: game.scenery.layers.length, chunks: game.terrain.group.children.length, reasons: game.scenery.reasons.size };
      t.ok(typeof D.world === 'function' && D.world() === W && typeof D.world.rebuild === 'function', 'G.debug.world() still returns the World, with rebuild() on it');
      const runs = [];
      for (let i = 0; i < 3; i++) {
        const r = D.world.rebuild();
        warm(t);
        runs.push({ ...r, after: memOf(game) });
      }
      t.note('base', base);
      t.note('runs', runs);
      runs.forEach((r, i) => {
        t.ok(Number.isFinite(r.geometries) && Number.isFinite(r.textures) && Number.isFinite(r.ms), `rebuild ${i + 1} → { geometries, textures, ms }`, r);
        t.ok(Math.abs(r.after.geometries - base.geometries) <= TOL, `rebuild ${i + 1}: geometries ${r.after.geometries} vs ${base.geometries} ± ${TOL}`);
        t.ok(Math.abs(r.after.textures - base.textures) <= TOL, `rebuild ${i + 1}: textures ${r.after.textures} vs ${base.textures} ± ${TOL}`);
        t.eq(r.after.children, base.children, `rebuild ${i + 1}: scene children`);
      });
      // the old build is gone and freed, the new one is what everything reads
      const sc = game.scenery, atmo = game.modules.find((m) => m && m.name === 'wp8-atmo');
      t.ok(sc !== old.scenery && t.G.scenery === sc && old.scenery.disposed && !old.scenery.root.parent && old.scenery.layers.length === 0, 'a new Scenery in game.scenery and G.scenery, the old one disposed and out of the scene');
      t.ok(game.terrain !== old.terrain && !old.terrain.group.parent && game.terrain.group.parent === game.scene, 'a new terrain group in the scene, the old one out of it');
      t.ok(game.water !== old.water && !old.water.mesh.parent && game.scene.getObjectByName('water') === game.water.mesh, 'a new water mesh, found by name');
      t.ok(game.waterMat === game.water.material && (!atmo || atmo.water === game.waterMat), 'game.waterMat and the atmosphere write the new water material');
      t.eq(game.terrain.group.children.length, old.chunks, 'as many terrain chunks');
      t.eq(sc.layers.length, old.layers, 'as many instanced layers');
      t.eq(sc.reasons.size, old.reasons, 'as many reason groups');
      t.ok(W.props.every((p) => !p._inst || sc.layers.includes(p._inst.L)), 'every prop\'s p._inst points into the new layers');
    }],
    ['world-bound modules rebuild x3: no leaks, no module errors, the same builds, the modules read the new one', (t) => {
      const { game, D, W } = t;
      warm(t);
      const base = memOf(game), b0 = built(game), e0 = errsOf(game);
      const w9 = modOf(game, 'wp9-world'), w8 = modOf(game, 'wp8-atmo'), w7 = modOf(game, 'wp7-perf');
      const old = { root: w9.root, crown: w9.crown, halos: game.halos, lanternHalos: w9.lanternHalos, npc: game.npcs[0], vine: Object.values(game.vines)[0], seed: game.pedSeeds[0], gulls: w8.gulls, shafts: w8.shafts };
      t.ok(b0.pools > 0 && b0.landmarks > 0 && b0.npcs > 0 && b0.vines > 0 && b0.pedSeeds === 3 && b0.halos > 0, 'home builds lamp pools, landmarks, villagers, vine walls, seeds and halos', b0);
      const runs = [];
      for (let i = 0; i < 3; i++) {
        D.world.rebuild({ modules: true });
        warm(t);
        runs.push({ mem: memOf(game), built: built(game) });
      }
      t.note('base', { mem: base, built: b0 });
      t.note('runs', runs);
      runs.forEach((r, i) => {
        t.ok(Math.abs(r.mem.geometries - base.geometries) <= TOL, `rebuild ${i + 1}: geometries ${r.mem.geometries} vs ${base.geometries} ± ${TOL}`);
        t.ok(Math.abs(r.mem.textures - base.textures) <= TOL, `rebuild ${i + 1}: textures ${r.mem.textures} vs ${base.textures} ± ${TOL}`);
        t.eq(r.mem.children, base.children, `rebuild ${i + 1}: scene children`);
        t.eq(JSON.stringify(r.built), JSON.stringify(b0), `rebuild ${i + 1}: the same builds (lamp pools, landmarks, villagers, …)`);
      });
      t.eq(JSON.stringify(errsOf(game)), JSON.stringify(e0), 'no module error logged by the rebuilds (game.modErrs)');
      t.eq(Object.keys(w9.stats).filter((k) => /Error$/.test(k)).join(', '), '', 'no WP9 builder failed (stats.*Error)');
      // the old builds are out of the scene, the new ones are what the game and the modules read
      const inScene = (o) => { while (o) { if (o === game.scene) return true; o = o.parent; } return false; };
      t.ok(w9.root !== old.root && !old.root.parent && inScene(w9.root), 'a new WP9 root in the scene, the old one out of it');
      t.ok(w9.crown && w9.crown !== old.crown && w9.crown.a.parent === game.scenery.greatTree.group && !old.crown.a.parent, 'the crown hangs on the rebuilt Great Tree, the old crown is gone');
      t.ok(w9.lanternHalos !== old.lanternHalos && !old.lanternHalos.points.parent && w9.lanternHalos.uScale === game.halos.uScale, 'new crown lantern halos sharing the new lamp halos\' pixel scale');
      t.ok(game.halos !== old.halos && !old.halos.points.parent && inScene(game.halos.points) && game.halos.uScale.value === old.halos.uScale.value, 'new lamp halos at the same pixel scale');
      t.ok(game.npcs[0] === old.npc && inScene(game.npcs[0].root), 'the same World keeps its villagers (a talk or an errand may hold one)');
      t.ok(Object.values(game.vines)[0] !== old.vine && !old.vine.g.parent && !old.seed.parent && inScene(game.pedSeeds[0]), 'new vine walls and seeds, the old ones out of the scene');
      t.ok(w8.gulls !== old.gulls && !old.gulls.parent && inScene(w8.gulls) && game.atmoShafts === w8.shafts && (!old.shafts || !old.shafts.parent), 'new gulls and light shafts in the scene (lateInit had run), game.atmoShafts the new ones');
      t.ok(w8.water === game.waterMat && w7.grass.W === W && t.G.world === W && game.world === W, 'the atmosphere writes the new water; the grass grows from the World');
      t.ok(w9.heal.cairn && Number.isFinite(w9.heal.cairn.x), 'the Cairn crystal point is set again');
      const sc = game.scenery;
      t.ok(sc.fx === game.fx, 'the rebuilt Scenery has the petals\' fx (act1 onWorld)');
      t.ok(W.props.filter((p) => p.cut).every((p) => !p._inst || p._inst.L.hidden[p._inst.k] === 1), 'props cut now stay hidden in the rebuilt Scenery');
    }],
    ['WP8 and WP9 tests pass on the rebuilt world', async (t) => {
      t.D.world.rebuild({ modules: true });
      warm(t);
      for (const [s, name] of [['wp9', 'Great Tree: crown'], ['wp9', 'altar: 1.05 m'], ['wp9', 'C10 / C11'], ['wp9', 'landmarks: fog cap compiled'], ['wp9', 'signs: painted boards'], ['wp8', 'fog caps by position'], ['wp8', 'woods light shafts']]) {
        const fn = testFn(s, name);
        if (!t.ok(!!fn, `found ${s}'s "${name}" test`)) continue;
        t.note('run', s + ': ' + name);
        await fn(t);
      }
    }],
    ['the WP9 reason props test passes on the rebuilt scenery', async (t) => {
      t.D.world.rebuild();
      warm(t);
      const fn = testFn('wp9', 'reason props');
      if (!t.ok(!!fn, 'found WP9\'s reason props test')) return;
      await fn(t);
    }],
    ['home ↔ sandbox x3: no leaks, no module errors, Pip on walkable ground, home\'s prints unchanged', async (t) => {
      const { game, D } = t;
      const { placementPrint } = await printLib();
      warm(t);
      const home = game.world, print0 = JSON.stringify(placementPrint(home)), base = memOf(game), e0 = errsOf(game), b0 = built(game);
      const runs = [];
      for (let i = 1; i <= 3; i++) {
        const to = await D.realm('sandbox');
        warm(t);
        const W = game.world, p = game.player.pos;
        t.ok(to && to.id === 'sandbox' && Number.isFinite(to.ms), `swap ${i}: G.debug.realm('sandbox') → realms.last`, to);
        t.ok(W.realm === 'sandbox' && t.G.world === W && game.realms.resident === home, `swap ${i}: G.world is the sandbox, home is resident`);
        t.ok(W.walkable(p.x, p.z), `swap ${i}: Pip on walkable ground in the sandbox (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
        t.ok(Math.hypot(p.x - W.spawns.centre.x, p.z - W.spawns.centre.z) < 0.01, `swap ${i}: Pip at the centre stone (arrive)`);
        t.ok(!game.scene.children.includes(game.realms.residentParts.scenery.root) && !game.scene.children.includes(game.realms.residentParts.terrain.group), `swap ${i}: home's view is out of the scene, kept`);
        t.eq(JSON.stringify(errsOf(game)), JSON.stringify(e0), `swap ${i}: no module error in the sandbox`);
        const back = await D.realm('home');
        warm(t);
        t.ok(game.world === home && t.G.world === home && !game.realms.resident, `swap ${i}: home again, the same World (no regeneration), nothing resident`);
        t.ok(home.walkable(game.player.pos.x, game.player.pos.z), `swap ${i}: Pip on walkable ground at home`);
        t.eq(JSON.stringify(placementPrint(game.world)), print0, `swap ${i}: home's placementPrint as before the first swap`);
        t.eq(JSON.stringify(errsOf(game)), JSON.stringify(e0), `swap ${i}: no module error back home`);
        runs.push({ to, back, mem: memOf(game) });
      }
      const mem = runs[2].mem;
      t.note('base', base);
      t.note('ms', runs.map((r) => ({ to: r.to, back: r.back })));
      t.note('mem', runs.map((r) => r.mem));
      t.ok(Math.abs(mem.geometries - base.geometries) <= TOL, `after the third return: geometries ${mem.geometries} vs ${base.geometries} ± ${TOL}`);
      t.ok(Math.abs(mem.textures - base.textures) <= TOL, `after the third return: textures ${mem.textures} vs ${base.textures} ± ${TOL}`);
      t.eq(mem.children, base.children, 'after the third return: scene children');
      t.eq(JSON.stringify(built(game)), JSON.stringify(b0), 'home\'s builds are back (lamp pools, landmarks, villagers, vines, seeds, halos)');
      t.eq(Object.keys(modOf(game, 'wp9-world').stats).filter((k) => /Error$/.test(k)).join(', '), '', 'no WP9 builder failed');
      t.ok(Object.keys(game.bosses).length > 0 || Object.values(game.S.bosses).every(Boolean), 'home\'s guardians are back in their arenas (spawnWorldActors)');
    }],
    ['return to the resident parent is fast', async (t) => {
      const { game, D } = t;
      warm(t);
      const to = await D.realm('sandbox');
      warm(t);
      const back = await D.realm('home');
      t.note('to', to);
      t.note('back', back);
      t.ok(to && to.genMs > 0, 'the sandbox is generated', to);
      t.ok(back && back.genMs === 0 && game.world.realm === 'home', 'home comes back with no generation', back);
      t.ok(back.ms < 300, `the return to the resident home took ${back.ms} ms (< 300 in software WebGL; the target is 100 on a real GPU)`);
    }],
    ['no swap during a fight', async (t) => {
      const { game, D } = t;
      t.ok(D.toBoss('woods') === 'woods', 'toBoss(woods)');
      t.frames(2);
      const a = game.world.arenas.woods;
      D.move(0, 1);
      for (let i = 0; i < 15 * 60 && !game.fight; i++) { const p = game.player.pos; D.look(yawOf(a.x - p.x, a.z - p.z), 0); t.frames(1); }
      D.move(0, 0);
      t.ok(!!game.fight, 'walked into the Grumble fight');
      const r = await game.realms.enter('sandbox');
      t.note('refused', r);
      t.ok(r && r.ok === false && /fight|intro/.test(r.why), 'enter() resolves { ok: false } during the fight', r);
      t.ok(game.world.realm === 'home' && !game.realms.busy && !game.trans, 'nothing started: still home, no fade');
      const r2 = await D.realm('sandbox');
      t.ok(r2 && r2.ok === false, 'G.debug.realm too', r2);
      game.endFight(true);
    }],
    ['no swap during a chest\'s lid beat', async (t) => {
      const { game, D } = t;
      const c = game.world.chests.find((q) => q.kind === 'coins' && !game.S.chests[q.id]);
      if (!t.ok(!!c, 'an unopened gem chest at home')) return;
      game.openChest(c);
      const r = await game.realms.enter('sandbox');
      t.note('refused', r);
      t.ok(r && r.ok === false && r.why === 'beat', 'enter() resolves { ok: false, why: beat } while the reward is pending', r);
      t.ok(game.world.realm === 'home' && !game.trans, 'nothing started');
      for (let i = 0; i < 60 && (game._later || []).length; i++) t.frames(1);
      t.ok(!!game.S.chests[c.id], 'the chest\'s reward landed at home');
      t.frames(1);
      game.clearHeldItem();
      if (game.ui.dlg) t.dlgDone();
      const r2 = await D.realm('sandbox');
      t.ok(r2 && r2.id === 'sandbox', 'once the beat is over the swap runs', r2);
      await D.realm('home');
    }],
    ['dizzy in the sandbox wakes at the centre stone', async (t) => {
      const { game, D } = t;
      await D.realm('sandbox', 'north');
      const W = game.world, n = W.spawns.north, c = W.spawns.centre;
      t.ok(Math.hypot(game.player.pos.x - n.x, game.player.pos.z - n.z) < 0.01, 'arrived at the north stone');
      const toasts = [], toast = game.ui.toast;
      game.ui.toast = function (m, ...r) { toasts.push(String(m)); return toast.call(this, m, ...r); };
      try {
        game.playerDown();
        for (let i = 0; i < 8 * 60 && (game.player.state === 'dizzy' || game.trans); i++) t.frames(1);
      } finally { game.ui.toast = toast; }
      const p = game.player.pos;
      t.note('toasts', toasts);
      t.ok(game.player.state !== 'dizzy' && game.world === W, 'Pip woke up in the sandbox');
      t.ok(Math.hypot(p.x - c.x, p.z - c.z) < 0.01, `woke at the centre stone (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
      t.ok(toasts.includes('Pip woke up by the centre stone.'), '"Pip woke up by the centre stone."', toasts);
      t.ok(!toasts.some((m) => /Great Tree/.test(m)), 'not home\'s line');
      t.eq(game.realms.lastSpawn, 'centre', 'the save\'s spawn is the centre stone now');
      await D.realm('home');
    }],
    ['save in the sandbox, Continue in the sandbox', async (t) => {
      const { game, D } = t;
      await D.realm('sandbox', 'north');
      D.teleport(3.5, -20.25, 0.4, 0);
      t.frames(2);
      const at = { x: game.player.pos.x, z: game.player.pos.z };
      game.save(true);
      const saved = store.get(SAVE_KEY);
      t.ok(saved && saved.realm && saved.realm.id === 'sandbox' && saved.realm.spawn === 'north', 'the save is in the sandbox, from the north stone', saved && saved.realm);
      t.ok(Math.abs(saved.px - at.x) < 1e-6 && Math.abs(saved.pz - at.z) < 1e-6, 'the save holds Pip\'s spot in the sandbox');
      t.eq(saved.seed, game.homeSeed, 'the save keeps home\'s seed');
      D.loadSave(saved);
      window.dispatchEvent(new Event('beforeunload'));
      const mid = store.get(SAVE_KEY);
      t.ok(mid && mid.realm && mid.realm.id === 'sandbox' && Math.abs(mid.px - at.x) < 1e-6 && Math.abs(mid.pz - at.z) < 1e-6, 'beforeunload during Continue loading card keeps the saved sandbox spot', mid);
      const n = await settleSwap(t);
      t.note('frames', n);
      t.note('last', game.realms.last);
      const p = game.player.pos;
      t.ok(t.G.world.realm === 'sandbox' && game.realms.last.prev === 'home', 'Continue lands in the sandbox (G.world.realm)');
      t.ok(Math.hypot(p.x - at.x, p.z - at.z) < 0.5, `Pip within 0.5 m of where he saved (${p.x.toFixed(2)}, ${p.z.toFixed(2)} vs ${at.x.toFixed(2)}, ${at.z.toFixed(2)})`);
      t.ok(!game.realms.busy && !game.player.frozen && game.state === 'play', 'the session runs (no swap busy, Pip not frozen)');
      const A = t.G.audio;
      if (A && !A.stub) {
        t.frames(20);   // the region check (every 0.25 s) starts the region's track
        t.eq(A.track(), 'sandbox', 'a Continue into the sandbox plays its own track (S-028)');
      }
      await D.realm('home');
      t.eq(game.world.realm, 'home', 'and back home');
    }],
    ['a forced portal enters the sandbox and comes back (S-026)', async (t) => {
      const { game, D } = t;
      const W = game.world, well = W.portals.find((p) => p.id === 'home:well'), seen = [];
      if (!t.ok(!!well && W.realm === 'home', 'home has the home:well portal record')) return;
      // unforced: no home portal is offered, and the well and the doors are as shipped
      t.eq(D.portals.list().filter((p) => p.state !== 'hidden').map((p) => p.id).join(', '), '', 'no home portal is offered in normal play');
      D.standAt('well'); t.frames(3);
      t.eq(game.target && game.target.label, 'Peek · Well', 'unforced, the well\'s prompt is the shipped one');
      D.standAt('door'); t.frames(3);
      t.eq(game.target && game.target.label, 'Knock · Door', 'a door still Knocks');
      const off = game.events.on('portalSeen', (p) => seen.push(p));
      const realmEv = [];
      const offR = game.events.on('realm', (p) => realmEv.push(p));
      game.realms.seen.delete('home:well');
      try {
        const row = D.portals.force('home:well', { realm: 'sandbox', spawn: 'north' });
        t.ok(row && row.state === 'open' && row.forced && row.to.realm === 'sandbox', 'G.debug.portals.force(home:well → sandbox · north) opens it', row);
        D.standAt('well'); t.frames(3);
        t.eq(game.target && game.target.label, 'Enter · Puddle\'s Grotto', 'forced, the well\'s prompt is the portal\'s');
        t.ok(game.target && game.target.kind === 'portal' && game.target.o === well, 'the target is the portal record');
        t.frames(20);   // first sight is checked 4 times a second
        t.ok(seen.some((p) => p.id === 'home:well' && p.bundle === 'puddles_grotto'), 'EV.PORTAL_SEEN { id: home:well, bundle } once it is open and in view', seen.slice());
        t.press('interact');
        t.frames(1);
        await settleSwap(t);
        const S = game.world, n = S.spawns.north, p = game.player.pos;
        t.ok(S.realm === 'sandbox' && t.G.world === S && game.realms.lastPortal === well, 'Use took Pip into the sandbox (G.world.realm), through home:well');
        t.ok(Math.hypot(p.x - n.x, p.z - n.z) < 0.01, `Pip at the north stone (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
        const last = realmEv[realmEv.length - 1];
        t.ok(last && last.id === 'sandbox' && last.how === 'portal' && last.spawn === 'north', 'EV.REALM { id: sandbox, spawn: north, how: portal }', last);
        // the walk-in portal home: standing on it right after arriving does nothing for 1.0 s (no bounce), then takes him
        const home = S.portals.find((q) => q.id === 'sandbox:home');
        if (!t.ok(!!home && home.how === 'walk', 'the sandbox has its walk-in sandbox:home portal')) return;
        D.teleport(home.x, home.z, Math.PI, 0);
        t.frames(30);
        t.ok(game.world === S && !game.realms.busy, 'on the portal 0.5 s after arriving: still in the sandbox (the 1.0 s hold-off)');
        D.teleport(home.x, home.z + 3, Math.PI, 0);
        t.frames(40);
        D.move(0, 1);
        for (let i = 0; i < 120 && !game.realms.busy; i++) t.frames(1);
        D.move(0, 0);
        t.ok(game.realms.busy || game.world !== S, 'walking onto it starts the swap');
        await settleSwap(t);
        const tree = game.world.spawns.tree, q = game.player.pos, back = realmEv[realmEv.length - 1];
        t.ok(game.world.realm === 'home' && game.realms.lastPortal === home, 'back home, through sandbox:home');
        t.ok(Math.hypot(q.x - tree.x, q.z - tree.z) < 6.01 && game.world.walkable(q.x, q.z), `at the Tree, on walkable ground (${q.x.toFixed(2)}, ${q.z.toFixed(2)})`);
        t.ok(back && back.id === 'home' && back.prev === 'sandbox' && back.spawn === 'tree' && back.how === 'portal', 'EV.REALM { id: home, prev: sandbox, spawn: tree, how: portal }', back);
        t.frames(90);
        t.ok(game.world.realm === 'home' && !game.realms.busy, 'and stays home (no bounce)');
      } finally {
        off(); offR();
        D.portals.unforce('home:well');
        D.move(0, 0);
        if (game.realms.id !== 'home') await D.realm('home');
      }
      D.standAt('well'); t.frames(3);
      t.eq(game.target && game.target.label, 'Peek · Well', 'unforced again, the well Peeks');
    }],
    ['post-bloom swap, low-quality features, frozen tod and boss material disposal', async (t) => {
      const { game, D } = t, S = game.S;
      const wasEnding = S.ending, wasBosses = { ...S.bosses }, wasQ = game.settings.get('quality');
      const wasTod = S.tod, wasDay = S.flags['clock.day'], wasFrozen = game.todFrozen, wasRealmTod = game.realmTod;
      try {
        S.ending = true;
        for (const id of SEED_ORDER) S.bosses[id] = true;
        game.resetEntities();
        game.spawnWorldActors();
        const bossMats = Object.values(game.bosses).flatMap((b) => b.mats || []);
        let disposed = 0;
        for (const m of bossMats) m.addEventListener('dispose', () => disposed++);
        game.settings.set('quality', 'low');
        const r = await D.realm('sandbox', 'constructor');
        t.ok(r && r.ok !== false && game.realms.id === 'sandbox', 'post-bloom swap enters sandbox with inherited spawn fallback', r);
        t.eq(game.realms.lastSpawn, 'centre', 'inherited spawn name falls back to arrive');
        t.ok(Number.isFinite(game.player.pos.x) && game.world.walkable(game.player.pos.x, game.player.pos.z), 'Pip placed on walkable ground');
        t.ok(bossMats.length > 0 && disposed === bossMats.length, `leaving home disposed all ${bossMats.length} boss materials`, { disposed, total: bossMats.length });
        t.frames(3);   // spawnRematches() must not throw on a realm without arenas
        t.eq(game.terrain.material.userData.uniforms.uDetail.value.z, 0, 'Low quality holds terrain detail off after realm swap');
        D.world.rebuild();
        t.eq(game.terrain.material.userData.uniforms.uDetail.value.z, 0, 'Low quality holds terrain detail off after rebuild');
        game.todFrozen = false;
        game.realmTod = 0.5;
        S.tod = 4.99 / 24;
        t.frames(60);
        t.eq(S.tod, 4.99 / 24, 'frozen realmTod holds S.tod');
        t.eq(S.flags['clock.day'], wasDay, 'frozen realmTod does not roll clock.day');
        game.realmTod = null;
        t.frames(60);
        t.ok(S.tod > 4.99 / 24, 'clearing realmTod resumes S.tod');
        await D.realm('home');
        t.eq(game.terrain.material.userData.uniforms.uDetail.value.z, 0, 'Low quality holds terrain detail off on returning home');
        t.eq(Object.keys(game.bosses).length, SEED_ORDER.length, 'post-bloom rematch guardians restored back home');
      } finally {
        game.realmTod = wasRealmTod; game.todFrozen = wasFrozen; S.tod = wasTod;
        if (wasDay === undefined) delete S.flags['clock.day']; else S.flags['clock.day'] = wasDay;
        S.ending = wasEnding;
        for (const id of SEED_ORDER) S.bosses[id] = wasBosses[id];
        game.settings.set('quality', wasQ);
        if (game.realms.id !== 'home') await D.realm('home');
        game.resetEntities();
        game.spawnWorldActors();
      }
    }],
    ['sandbox looks like itself (S-027)', async (t) => {
      const { game, D } = t;
      try {
        if (game.realms.id !== 'home') await D.realm('home');
        D.teleport(game.world.spawns.tree.x, game.world.spawns.tree.z + 10, Math.PI, 0);
        D.atmo.snapFog();
        t.frames(4, { draw: true });
        const hw = game.world, hr = hw.regions[hw.regionAt(game.camera.position.x, game.camera.position.z)];
        // the region fog colour atmo.js sets from the palette (sky.fogTint, as sRGB 0..1); the tone-mapped tint the shader
        // mixes in (sky.out.tint) and the blended mid-distance colour are noted: ACES pulls both pale tints toward white
        const tintOf = () => { const c = game.sky.fogTint.clone().convertLinearToSRGB(); return [c.r, c.g, c.b]; };
        const shown = () => [game.sky.out.tint.r, game.sky.out.tint.g, game.sky.out.tint.b];
        const home = tintOf(), homeShown = shown(), homeMid = midFog(), homeTop = [game.sky.out.top.r, game.sky.out.top.g, game.sky.out.top.b];
        t.eq(hr && hr.id, 'village', 'home measured in the village');
        const S = await enter(t, 'sandbox');
        if (!S) return;
        D.atmo.snapFog();
        for (let i = 0; i < 6; i++) t.frames(1, { draw: i === 5 });   // the region check runs every 0.25 s
        const sb = tintOf(), sbShown = shown(), sbMid = midFog(), sbTop = [game.sky.out.top.r, game.sky.out.top.g, game.sky.out.top.b], dE = deltaE(home, sb);
        t.note('fog', { home: hex(home), sandbox: hex(sb), dE: +dE.toFixed(1), shown: { home: hex(homeShown), sandbox: hex(sbShown), dE: +deltaE(homeShown, sbShown).toFixed(1) }, mid: { home: hex(homeMid), sandbox: hex(sbMid), dE: +deltaE(homeMid, sbMid).toFixed(1) } });
        t.note('top', { home: hex(homeTop), sandbox: hex(sbTop) });
        t.ok(dE > 10, `the sandbox's fog colour differs from home's village fog by ΔE ${dE.toFixed(1)} > 10 (${hex(sb)} vs ${hex(home)})`);
        t.ok(deltaE(homeTop, sbTop) > 10, `the sky differs too (top ${hex(sbTop)} vs ${hex(homeTop)})`);
        const sea = game.water && game.water.material.uniforms;
        t.eq(sea && sea.uDeep.value.getHex(), game.sky.waterDeep.getHex(), 'the far sea and the water plane share the deep colour');
        t.eq(sea && '#' + sea.uDeep.value.getHexString(), '#5a4a9a', 'lilac water (W.palette.water.deep)');
        t.eq(sea && '#' + sea.uShallow.value.getHexString(), '#9a8ad8', 'lilac shallows');
        const banner = game.ui.banner || (game.ui.notices && game.ui.notices.banner);
        t.eq(banner && banner.querySelector('.t').textContent, 'Sandbox', 'the region card reads "Sandbox"');
        const R = game.regions[game.curRegion];
        t.eq(R && R.id, 'sandbox', 'Pip is in the sandbox region (game.curRegion in W.regions)');
        t.eq(R && R.music, 'sandbox', 'the region music name is sandbox');
        t.ok(game.S.visited['sandbox:sandbox'] === true, 'the visit is recorded as sandbox:sandbox (not home\'s index)', game.S.visited);
        const u = game.terrain.material.userData.uniforms;
        t.eq(game.terrain.material.userData.layerKeys.grass, 'sandbox_lilac', 'slot 0 is the palette\'s sandbox_lilac');
        const lilac = Assets.textures.sandbox_lilac_hd || Assets.textures.sandbox_lilac;
        t.ok(lilac ? u.tGrass.value === lilac : u.tGrass.value === Assets.tex('grass'), lilac ? 'slot 0 shows sandbox_lilac (its bundle, S-029)' : 'missing sandbox_lilac falls back to home\'s grass');
      } finally {
        if (game.realms.id !== 'home') await D.realm('home');
      }
    }],
    ['realm assets: the sandbox\'s bundle loads on entry, stays back home, goes when a third realm enters (S-029)', async (t) => {
      const { game, D } = t, M = window.ASSET_MANIFEST.textures, KEY = 'sandbox_lilac_hd', STUB = 'zz_s029_stub';
      const wasQ = game.settings.get('quality'), hidden = !M[KEY], orig = M[KEY];   // ?noassets=all (or the key) took it out of the manifest
      const lilac = () => Assets.textures[KEY];
      const slot0 = () => game.terrain.material.userData.uniforms.tGrass.value;
      try {
        if (game.realms.id !== 'home') await D.realm('home');
        Assets.unloadRealm('sandbox');   // a clean start: an earlier test may have left it loaded (home is its parent)
        game.settings.set('quality', 'high');   // the HD policy allows the _hd tile (software WebGL: maxTextureSize ≥ 2048)
        t.ok(!lilac() && !Assets.realms.has('sandbox'), 'at home the sandbox\'s texture is not loaded');
        if (!(await enter(t, 'sandbox'))) return;
        t.ok(Assets.realms.has('sandbox'), 'entering the sandbox loads its realm assets (Assets.realms)');
        if (hidden) {
          t.ok(!lilac(), `${KEY} hidden (?noassets): nothing loaded`, Assets.noassets);
          t.ok(slot0() === Assets.tex('grass'), 'the sandbox renders slot 0 on home\'s grass (its fallback)');
          t.eq(game.world.realm, 'sandbox', 'the sandbox is the active world (enter() drew two frames of it)');
          return;
        }
        t.note('hdOk', Assets.hdOk);
        t.ok(!!lilac() && !lilac().userData.fallback, `${KEY} is loaded`);
        t.ok(slot0() === lilac(), `the sandbox terrain's slot 0 shows ${KEY}`);
        await D.realm('home');
        t.eq(game.realms.id, 'home', 'back home');
        t.ok(!!lilac() && Assets.realms.has('sandbox'), `back home ${KEY} stays loaded (home is the sandbox's parent)`);
        REALMS[STUB] = { ...REALMS.sandbox, id: STUB, name: 'S-029 stub', parent: 'home', tracks: {}, views: [] };
        const r = await D.realm(STUB);
        t.ok(r && r.ok !== false && game.realms.id === STUB, 'a third realm (a stub, parent home) entered', r);
        t.ok(!lilac() && !Assets.realms.has('sandbox'), `the third realm freed ${KEY}`);
        t.ok(slot0() === Assets.tex('grass'), 'the stub (the sandbox\'s palette) shows home\'s grass in slot 0 without the tile');
        await D.realm('home');
        if (!(await enter(t, 'sandbox'))) return;
        t.ok(!!lilac() && slot0() === lilac(), `entering the sandbox again loads ${KEY} again`);
        // a file that failed (offline before the bundle was cached: here an undecodable data: URL, so no request fails)
        // is tried again on the next entry, even while the realm's assets were kept
        await D.realm('home');
        Assets.unloadRealm('sandbox');
        M[KEY] = { ...orig, src: 'data:image/webp;base64,AAAA' };
        if (!(await enter(t, 'sandbox'))) return;
        t.ok(!lilac() && Assets.failed.has('textures.' + KEY) && slot0() === Assets.tex('grass'), `an undecodable ${KEY}: absent, slot 0 on home's grass`);
        await D.realm('home');
        t.ok(Assets.realms.has('sandbox'), 'back home the sandbox\'s assets are still kept');
        M[KEY] = orig;
        if (!(await enter(t, 'sandbox'))) return;
        t.ok(!!lilac() && !Assets.failed.has('textures.' + KEY) && slot0() === lilac(), `entering again retries ${KEY}: loaded and shown`);
      } finally {
        if (orig) M[KEY] = orig;
        if (game.realms.id !== 'home') await D.realm('home');
        delete REALMS[STUB];
        game.settings.set('quality', wasQ);
      }
    }],
    ['realm music: the village theme at home, the sandbox\'s own track there, the village again back home (S-028)', async (t) => {
      const { game, D } = t, A = t.G.audio;
      if (!A || A.stub) { t.note('audio', 'stubbed (?noaudio=1): skipped'); return; }
      try {
        if (game.realms.id !== 'home') await D.realm('home');
        const tree = game.world.spawns.tree;
        D.teleport(tree.x, tree.z + 10, Math.PI, 0);
        game.curRegion = game.pendRegion = -1;   // the region check runs again (an earlier test may have left another track)
        t.frames(60);   // the region settles (0.75 s debounce) and the music follows
        const R0 = game.regions[game.curRegion], placed = progress.placed(game.S);
        t.eq(R0 && R0.id, 'village', 'Pip is in the village');
        t.eq(A.track(), 'village', 'home: G.audio.track() is village');
        t.eq(t.G.debug.audio.layer(), placed, `home: the music layer is the Starseeds placed (${placed})`);
        const r = await D.realm('sandbox');
        if (!t.ok(r && r.ok !== false && game.realms.id === 'sandbox', 'entered the sandbox', r)) return;
        t.frames(20);
        t.ok(A.tracks.includes('sandbox') && A.check('sandbox').length === 0, 'REALMS.sandbox.tracks registered the sandbox track (and it validates)', A.check('sandbox'));
        t.eq(A.track(), 'sandbox', 'the sandbox: G.audio.track() is sandbox');
        await D.realm('home');
        t.frames(20);
        t.eq(A.track(), 'village', 'back home: village again');
        t.eq(t.G.debug.audio.layer(), placed, 'back home: the same layer');
      } finally {
        if (game.realms.id !== 'home') await D.realm('home');
      }
    }],
    ['every track validates (S-028)', (t) => {
      const A = t.G.audio;
      if (!A || A.stub) { t.note('audio', 'stubbed (?noaudio=1): skipped'); return; }
      registerRealmAudio(REALMS.sandbox);   // a no-op once the sandbox was entered this page
      const names = A.tracks, bad = {};
      for (const n of names) { const p = A.check(n); if (p.length) bad[n] = p; }
      t.note('tracks', names);
      t.ok(['title', 'village', 'meadow', 'woods', 'peaks', 'shores', 'boss', 'ending', 'sandbox'].every((n) => names.includes(n)), 'the 8 shipped tracks and the sandbox\'s', names);
      t.eq(JSON.stringify(bad), '{}', 'no track has a problem (G.audio.check)');
    }],
    ['bad tracks are refused (S-028)', (t) => {
      const A = t.G.audio;
      if (!A || A.stub) { t.note('audio', 'stubbed (?noaudio=1): skipped'); return; }
      const before = A.tracks.slice();
      t.eq(A.addTrack('bad', { from: 'nope' }), false, 'addTrack(bad, { from: nope }) → false');
      t.eq(A.addTrack('bad', { bpm: 90, bpb: 4, sp: 8, chords: 'C', melody: ['C5:4 D5:2 E5:1'], lead: 'pluck' }), false, 'a 7-step bar in an sp 8 track → false');
      t.eq(JSON.stringify(A.tracks), JSON.stringify(before), 'nothing was stored');
      t.ok(A.check('bad').length > 0, 'check(bad) reports it unknown');
    }],
    ...Object.keys(REALMS).flatMap(gates),
  ], { desc: 'realm engine (S-019, S-020, S-021): terrain, water, scenery and the world-bound modules dispose and rebuild with no leaks; the realm swap; S-022: every realm\'s gates (leaks, spawns, module errors, fog, budgets at its views)', prepare: { view: 'fp', pose: 'spawn', god: true, freeze: true, time: 12 } });
}
