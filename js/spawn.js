// Enemy spawning, despawn and cuttable regrowth for the eye-level camera (Game mixin; arch WP4). Nothing may pop into
// existence where the player is looking:
// - the view cone is the look yaw ± (horizontal FOV/2 + coneAdd), measured from the render camera (TP: behind Pip);
// - a spawn never lands inside the cone closer than spawnClear (24 m): a candidate bearing inside the cone is pushed out
//   to spawnClear..spawnFar, and every spawn calls enemy.emerge(kind) (C16: 'ground' | 'sky' | 'water' | 'bush'), so
//   WP5 grows it in wherever the player happens to look;
// - bearings are weighted 2:1 toward the forward cone (±spawnFwdDeg of the movement direction, else of the look), so
//   encounters come into view ahead instead of from behind;
// - a critter whose archetype says params.bushy (slime, mushroom, bee) and whose spot is next to a bush pops out of it;
// - S-089, away from home: a land's regions roll their own tables (W.regions; data.js REALM_SPAWNS) and nothing comes within
//   townGap m of a town (region `town`); a species that perches (params.perch) comes only at the foot of its prop, in that
//   region; a dark zone (W.dark, js/dark.js) rolls the realm's DARK_SPAWNS row, only inside its cells, and nothing else does;
// - despawn only out of the cone (+despawnCone) beyond CFG.despawnDist, or anywhere beyond despawnFar;
// - grass / bushes / pots regrow only out of the cone beyond regrowNear, or anywhere beyond regrowFar.
import { G } from './core.js';
import { CFG, DARK_SPAWNS, ENEMY, PLACED_ARCHETYPES, REGION } from './data.js';
import { Enemy } from './entities.js';
import { paramsOf } from './ai/index.js';
import { nearTown } from './ai/burrower.js';
import { darkAt, darkCells } from './dark.js';
import { rand, TAU, len2, angDiff, yawOf } from './util.js';
import { combat as TC } from './tune.js';
import { hudFields } from './combat.js';

const D2R = Math.PI / 180;
const _near = [];
/** drop the world-bound scratch (collider refs) so a freed World is never kept alive (game.rebuildWorldState) */
export function clearSpawnScratch() { _near.length = 0; }

/** where the view cone is measured from: the render camera while it is out of Pip's head (TP), else Pip */
export function coneOrigin(game) {
  const v = game.view, c = game.camera;
  return v && v.bodyOut && c ? c.position : game.player.pos;
}
/** is (x, z) inside the view cone (look yaw ± horizontal FOV/2 + addDeg), seen from the camera (TP) or Pip (FP)? */
export function inViewCone(game, x, z, addDeg = TC.coneAdd) {
  const v = game.view, p = coneOrigin(game);
  return Math.abs(angDiff(v.yaw, yawOf(x - p.x, z - p.z))) < (v.fovH / 2 + addDeg) * D2R;
}
/** the emerge style for a spawn (C16): out of the bush, a land's own species as its entry says (S-089), else its
 *  archetype's params.spawnEmerge ('sky' for the flyers that drop in, 'fade' for the ones that fade in), out of the water
 *  next to water for params.waterEmerge, else out of the ground */
function emergeKind(W, type, x, z, bush) {
  if (bush) return 'bush';
  if (ENEMY[type].realm !== 'home') return ENEMY[type].emerge;
  const P = paramsOf(type);
  if (P.spawnEmerge) return P.spawnEmerge;
  if (P.waterEmerge) {
    for (let a = 0; a < 6; a++) if (W.hAt(x + Math.sin(a) * 2, z + Math.cos(a) * 2) < 0.05) return 'water';
  }
  return 'ground';
}

export const SpawnMixin = {
  updateSpawning(dt) {
    const pl = this.player;
    this.spawnT -= dt;
    // (nothing spawns while Pip rides the tea tray, S-158a)
    if (this.spawnT <= 0 && this.playing && !this.fight && !this.sled?.run) { this.spawnT = 1.3; trySpawnEnemy(this); }
    for (const e of this.enemies) {
      if (e.minion || e.homeRoom != null) continue;   // S-052b: a dungeon wave's enemy stays until it poofs
      const d = len2(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z);
      if (d > TC.despawnFar || (d > CFG.despawnDist && !inViewCone(this, e.pos.x, e.pos.z, TC.despawnCone))) { e.remove(); e.removed = true; }
    }
    // in place (no new array per step)
    const en = this.enemies;
    let j = 0;
    for (let i = 0; i < en.length; i++) if (!en[i].removed) en[j++] = en[i];
    en.length = j;
  },
  updateRegrowth(dt) {
    const pl = this.player;
    const R = this.regrow;
    let j = 0;
    for (let i = 0; i < R.length; i++) {   // in place: no new array (or closure) per step
      const r = R[i];
      r.t -= dt;
      if (r.t > 0) { R[j++] = r; continue; }
      const o = r.o, d = len2(o.x - pl.pos.x, o.z - pl.pos.z);
      if (d < TC.regrowFar && (d < TC.regrowNear || inViewCone(this, o.x, o.z, TC.despawnCone))) { r.t = 5; R[j++] = r; continue; }
      o.cut = false;
      this.scenery.show(o);
      if (o.collider) o.collider.active = true;
    }
    R.length = j;
  },
};

/** may a critter come at (x, z)? walkable, dry, reached ground */
function landOK(W, x, z) {
  if (!W.walkable(x, z) || W.hAt(x, z) < 0.3) return false;
  const ci = Math.floor(x + W.half), cj = Math.floor(z + W.half);
  return !W.reach || !!W.reach[cj * W.size + ci];
}
/** the foot of the prop of this kind nearest (x, z), within perchSnap m, on Pip's side of its trunk → { x, z } or null */
function perchSpot(W, kind, x, z, r, p) {
  let best = null, bd = TC.perchSnap;
  for (const c of W.nearColliders(x, z, TC.perchSnap, _near)) {
    const d = c.kind === kind ? len2(c.x - x, c.z - z) : Infinity;
    if (d < bd) { bd = d; best = c; }
  }
  if (!best) return null;
  const dx = p.x - best.x, dz = p.z - best.z, l = len2(dx, dz) || 1, off = best.r + r + 0.15;
  return { x: best.x + (dx / l) * off, z: best.z + (dz / l) * off };
}
/** S-089: one attempt at a dark zone near Pip: a random dark cell from darkNear to spawnFar m away, by the view cone's rule →
 *  the new Enemy or null */
function trySpawnDark(game) {
  const W = game.world, T = DARK_SPAWNS[W.realm], p = game.player.pos;
  if (!T || !W.dark) return null;
  let live = 0, alive = 0;
  for (const e of game.enemies) if (e.alive) { alive++; if (e.inDark) live++; }
  if (live >= T.max || alive >= CFG.maxEnemies) return null;
  const o = coneOrigin(game);
  let at = null, n = 0;
  for (const c of darkCells(W)) {
    const d = len2(c.x - p.x, c.z - p.z);
    if (d < TC.darkNear || d > TC.spawnFar || !landOK(W, c.x, c.z)) continue;
    if (inViewCone(game, c.x, c.z) && len2(c.x - o.x, c.z - o.z) < TC.spawnClear) continue;
    if (Math.random() * ++n < 1) at = c;
  }
  return at && put(game, roll(T.enemies), at.x, at.z, false, true);
}
/** one of a table's [id, weight] pairs, by weight */
function roll(tbl) {
  let r = Math.random() * tbl.reduce((s, t) => s + t[1], 0);
  for (const [t, w] of tbl) { r -= w; if (r <= 0) return t; }
  return tbl[0][0];
}
/** the new Enemy at (x, z), emerging */
function put(game, type, x, z, bush, dark = false) {
  const e = new Enemy(type, x, z);
  e.inDark = dark;
  hudFields(e);
  game.addEnemy(e);
  e.emerge(emergeKind(game.world, type, x, z, bush));
  return e;
}

/** one spawn attempt (every 1.3 s while playing, no fight) → the new Enemy or null */
export function trySpawnEnemy(game) {
  const pl = game.player, W = game.world, v = game.view, home = (W.realm || 'home') === 'home';
  const lurker = trySpawnDark(game);
  if (lurker) return lurker;
  const reg = W.regionAt(pl.pos.x, pl.pos.z), RS = W.regions || [];   // S-027: the world's own region table
  const R = RS[reg];
  if (!R || !R.enemies.length) return null;
  const night = G.sky ? G.sky.night : 0;
  const max = Math.min(CFG.maxEnemies, R.max);
  // a region's max counts its own spawns (a splitter's children, boss minions and a dark zone's own are outside it);
  // CFG.maxEnemies counts every live enemy
  let live = 0, alive = 0;
  for (const e of game.enemies) if (e.alive) { alive++; if (!e.minion && !e.child && !e.inDark) live++; }
  if (live >= max || alive >= CFG.maxEnemies) return null;
  // forward: where Pip is heading, else where the player looks; 2:1 per degree toward the ±spawnFwdDeg cone
  const sp = Math.sqrt(pl.vel.x * pl.vel.x + pl.vel.y * pl.vel.y), fwd = sp > 1 ? yawOf(pl.vel.x, pl.vel.y) : v.yaw;
  const fw = TC.spawnFwdDeg * D2R, wf = TC.spawnFwdW * 2 * fw, pF = wf / (wf + TAU - 2 * fw);
  const o = coneOrigin(game), back = len2(o.x - pl.pos.x, o.z - pl.pos.z);
  let held = null;   // a species that perches and found no perch: the next tries look for one, so its share stays its weight
  for (let tries = 0; tries < 12; tries++) {
    const a = Math.random() < pF ? fwd + rand(-fw, fw) : fwd + fw + rand(0, TAU - 2 * fw);
    let dist = rand(TC.spawnNear, TC.spawnRing);
    let x = pl.pos.x + Math.sin(a) * dist, z = pl.pos.z + Math.cos(a) * dist;
    if (inViewCone(game, x, z)) {                    // in view: far enough out that it emerges at the fog-soft distance
      dist = rand(TC.spawnClear, TC.spawnFar) + back;
      x = pl.pos.x + Math.sin(a) * dist; z = pl.pos.z + Math.cos(a) * dist;
    }
    const r2 = W.regionAt(x, z);
    if (home ? r2 === REGION.VILLAGE || len2(x, z) < 38 : !RS[r2] || !RS[r2].enemies.length || darkAt(W, x, z) || nearTown(W, x, z, TC.townGap)) continue;
    if (W.inArena(x, z, 6)) continue;
    if (game.jetty && game.jetty.quiet(x, z)) continue;   // S-068b: none on the beach while Mayor Ribbit waits there with his speech
    if (!landOK(W, x, z)) continue;
    // type by region table (+bats at night)
    // S-042: turrets and mimics are placed by maps, never rolled (a table that names one skips it; the content lint fails it)
    const tbl = (RS[r2] && RS[r2].enemies.length ? RS[r2].enemies : R.enemies).filter(([t]) => !(ENEMY[t] && PLACED_ARCHETYPES.has(ENEMY[t].archetype)));
    if (home && night > 0.5 && (r2 === REGION.WOODS || r2 === REGION.MEADOW)) tbl.push(['bat', r2 === REGION.WOODS ? 6 : 3]);
    if (!tbl.length) continue;
    const type = tbl.some(([t]) => t === held) ? held : roll(tbl), perch = paramsOf(type).perch;
    // its perch: the foot of one in the same region (none near: no such critter here)
    if (perch) {
      held = type;
      const at = perchSpot(W, perch, x, z, ENEMY[type].r, pl.pos);
      if (!at || W.regionAt(at.x, at.z) !== r2 || !landOK(W, at.x, at.z) || W.inArena(at.x, at.z, 6) || darkAt(W, at.x, at.z) || nearTown(W, at.x, at.z, TC.townGap)) continue;
      if (len2(at.x - pl.pos.x, at.z - pl.pos.z) < TC.perchNear || game.enemies.some((e) => e.alive && len2(e.pos.x - at.x, e.pos.z - at.z) < 1.5)) continue;
      x = at.x; z = at.z;
    }
    // a bush next to the spot: the critter pops out of it (on Pip's side of the bush)
    let bush = null;
    if (paramsOf(type).bushy) {
      let bd = TC.bushSnap;
      for (const c of W.nearColliders(x, z, TC.bushSnap, _near)) {
        if (c.kind !== 'bush' || !c.active || (c.prop && c.prop.cut)) continue;
        const d = len2(c.x - x, c.z - z);
        if (d < bd) { bd = d; bush = c; }
      }
      if (bush) {
        const dx = pl.pos.x - bush.x, dz = pl.pos.z - bush.z, l = len2(dx, dz) || 1, off = bush.r + 0.5;
        const bx = bush.x + (dx / l) * off, bz = bush.z + (dz / l) * off;
        if (W.walkable(bx, bz) && W.hAt(bx, bz) >= 0.3) { x = bx; z = bz; } else bush = null;
      }
    }
    // the rule itself, measured where the critter really lands
    if (inViewCone(game, x, z) && len2(x - o.x, z - o.z) < TC.spawnClear) continue;
    return put(game, type, x, z, !!bush);
  }
  return null;
}
