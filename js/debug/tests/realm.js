// Realm engine in-page suite (registered by js/debug/tests.js; only loaded with ?debug=1). S-022 adds the gates.
//   realm  the terrain, water and Scenery dispose and build again from the same World with nothing left behind: after
//          three G.debug.world.rebuild() calls renderer.info.memory's geometries and textures are within ±2 of the warm
//          baseline and the scene has as many children, the new build is the one the game, G and the atmosphere read
//          (S-019); then WP9's "reason props" test passes on the rebuilt Scenery
const TOL = 2;   // renderer.info.memory geometries / textures, ± against the baseline

/** two drawn frames (renderer.info.memory counts a geometry once a frame has uploaded it) */
function warm(t) { t.frames(1, { draw: true }); t.frames(1, { draw: true }); }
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
    ['the WP9 reason props test passes on the rebuilt scenery', async (t) => {
      t.D.world.rebuild();
      warm(t);
      const fn = testFn('wp9', 'reason props');
      if (!t.ok(!!fn, 'found WP9\'s reason props test')) return;
      await fn(t);
    }],
  ], { desc: 'realm engine (S-019): terrain, water and scenery dispose and rebuild with no leaks', prepare: { view: 'fp', pose: 'spawn', god: true, freeze: true, time: 12 } });
}
