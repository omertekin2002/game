// Realm engine in-page suite (registered by js/debug/tests.js; only loaded with ?debug=1). S-022 adds the gates.
//   realm  the terrain, water and Scenery dispose and build again from the same World with nothing left behind: after
//          three G.debug.world.rebuild() calls renderer.info.memory's geometries and textures are within ±2 of the warm
//          baseline and the scene has as many children, the new build is the one the game, G and the atmosphere read
//          (S-019); then WP9's "reason props" test passes on the rebuilt Scenery. S-020: every rebuild also runs
//          game.setWorld, so the core's world-bound state and each module's onWorld rebuild with it: after three
//          rebuild({ modules: true }) calls nothing leaks, no module logs an error, the lamp pools, landmarks, villagers,
//          vine walls, seeds and halos are as many as at the first build and the modules read the new build; then a set of
//          WP8 and WP9 tests pass on the rebuilt world
const TOL = 2;   // renderer.info.memory geometries / textures, ± against the baseline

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
  ], { desc: 'realm engine (S-019, S-020): terrain, water, scenery and the world-bound modules dispose and rebuild with no leaks', prepare: { view: 'fp', pose: 'spawn', god: true, freeze: true, time: 12 } });
}
