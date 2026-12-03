// The world's GPU view (S-019): the terrain, water and Scenery built from one World, and torn down and built again from
// it (rebuildWorldView: G.debug.world.rebuild(), later the realm swap). Generation stays in js/realms/.
import { G } from './core.js';
import { buildTerrain, buildWater } from './terrain.js';
import { Scenery } from './scatter.js';

/** terrain, water and Scenery of W, added to `scene` → { terrain, water, scenery } (each with its dispose()) */
export function buildWorldView(W, scene) {
  const terrain = buildTerrain(W, scene);
  const water = buildWater(W, scene);
  const scenery = new Scenery(W, scene);
  scenery.build();
  return { terrain, water, scenery };
}

const modOf = (game, name) => (game.modules || []).find((m) => m && m.name === name) || null;

/** dispose the game's terrain, water and Scenery and build them again from the same game.world (no regeneration):
 *  game.terrain, game.water, game.waterMat, game.scenery and G.scenery point at the new build, the atmosphere's water
 *  material too, and the WP7 warm-up draws it once (programs, uploads), as at boot. World state the Scenery shows (cut
 *  props, open chests, found secrets, lit lanterns, bloomed boughs, withered rings) comes back in its built defaults:
 *  re-applying it is S-020's onWorld. → { geometries, textures } of renderer.info.memory after the warm-up, and ms */
export function rebuildWorldView(game) {
  const t0 = performance.now(), old = game.scenery;
  // not world state: what modules hang on the Scenery at attach (act1: the petals' fx), the Motion comfort setting
  // (interact.js: calm) and the WP7 A/B base (G.debug.perf.cull(false))
  const keep = old ? { fx: old.fx, calm: old.calm } : {}, base = !!(old && old.cullOff);
  if (game.terrain && game.terrain.dispose) game.terrain.dispose();
  if (game.water && game.water.dispose) game.water.dispose();
  if (old && old.dispose) old.dispose();
  const v = buildWorldView(game.world, game.scene);
  Object.assign(v.scenery, keep);
  if (base) v.scenery.setBase(true);
  game.terrain = v.terrain;
  game.water = v.water;
  game.waterMat = v.water.material;
  game.scenery = G.scenery = v.scenery;
  // S-020: rebuild via onWorld. Until then the modules that copied a reference at attach are pointed at the new build
  const atmo = modOf(game, 'wp8-atmo');
  if (atmo) atmo.water = game.waterMat;   // the wading ripples and the sky reflection write its uniforms
  const perf = modOf(game, 'wp7-perf');
  if (perf) {
    perf._objScan = 0;                    // the object culler re-scans scenery.root at the next frame
    // the boot warm-up again (synchronous without its `between` hook): the new build's programs and uploads now, not at
    // first sight, and every object counted in renderer.info.memory as after the boot
    if (perf.warmup) perf.warmup(game.renderer, game.scene, game.camera).catch((e) => { if (G.debugOn) console.warn('[Starseed] rebuild warm-up', e); });
  }
  const mem = game.renderer.info.memory;
  return { geometries: mem.geometries, textures: mem.textures, ms: +(performance.now() - t0).toFixed(1) };
}
