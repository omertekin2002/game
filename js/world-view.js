// The world's GPU view (S-019): the terrain, water and Scenery built from one World, and torn down and built again from
// it (rebuildWorldView: G.debug.world.rebuild(), later the realm swap), handed to the game and its modules through
// game.setWorld (S-020). Generation stays in js/realms/.
import { G } from './core.js';
import { buildTerrain, buildWater } from './terrain.js';
import { Scenery } from './scatter.js';
import { villagePlan } from './village-layout.js';

/** terrain, water and Scenery of W, added to `scene` → { terrain, water, scenery } (each with its dispose()) */
export function buildWorldView(W, scene) {
  villagePlan(W);   // ground shadows, clear garden paths and fitted furniture
  const terrain = buildTerrain(W, scene);
  const water = buildWater(W, scene);
  const scenery = new Scenery(W, scene);
  scenery.build();
  return { terrain, water, scenery };
}

const modOf = (game, name) => (game.modules || []).find((m) => m && m.name === name) || null;

/** dispose the game's terrain, water and Scenery, build them again from the same game.world (no regeneration) and make
 *  them the game's through game.setWorld (S-020): the core's world-bound state (game.js rebuildWorldState) and, with
 *  o.modules (the default), every module's onWorld rebuild from it, and the world state the view shows (open chests,
 *  cut props, found keepsakes, lit lanterns, bloomed boughs, withered rings, healed regions) comes back from the save.
 *  o.modules false skips the modules' onWorld (A/B: is a leak the core's or a module's?). Then the WP7 warm-up draws the
 *  new build once (programs, uploads), as at boot. → { geometries, textures } of renderer.info.memory after the
 *  warm-up, and ms */
export function rebuildWorldView(game, o = {}) {
  const t0 = performance.now(), old = game.scenery;
  const base = !!(old && old.cullOff);   // the WP7 A/B base (G.debug.perf.cull(false)): not world state
  if (game.terrain && game.terrain.dispose) game.terrain.dispose();
  if (game.water && game.water.dispose) game.water.dispose();
  if (old && old.dispose) old.dispose();
  const v = buildWorldView(game.world, game.scene);
  if (base) v.scenery.setBase(true);
  game.setWorld(game.world, v, { modules: o.modules !== false });
  const perf = modOf(game, 'wp7-perf');
  // the boot warm-up again (synchronous without its `between` hook): the new build's programs and uploads now, not at
  // first sight, and every object counted in renderer.info.memory as after the boot
  if (perf && perf.warmup) perf.warmup(game.renderer, game.scene, game.camera).catch((e) => { if (G.debugOn) console.warn('[Starseed] rebuild warm-up', e); });
  const mem = game.renderer.info.memory;
  return { geometries: mem.geometries, textures: mem.textures, ms: +(performance.now() - t0).toFixed(1) };
}
