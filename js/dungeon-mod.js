// Module dungeon (S-050, ENGINE F22; docs/roadmap/bible/dungeons.md#rules): what a dungeon realm (W.dungeon, built by
// js/realms/recipes/dungeon.js) needs at runtime. Started here; S-051 replaces the look, S-052 / S-053 add the puzzle
// entities and the waves.
// - The look until the kit (S-051): the floor is the terrain mesh with one flat colour per height band (its splat
//   material swapped for a vertex-colour toon one), the walls one InstancedMesh of 2 × 3.2 × 2 m boxes in the palette's
//   stone, and every solid entity tile (chest, switch, lever) a smaller box in its accent, so nothing solid is unseen.
// - Dark rooms (R6, R10): game.roomDark blends 0 → 1 over 0.6 s while Pip stands in a `dark: true` room's tiles (and
//   back on leaving); wp8-atmo turns it into the dark fog (2-14 m) and the ambient (0.22).
// - R4 pits: every 0.5 s while Pip is grounded on a tile that is not a pit or deep water, that tile is remembered.
//   Pip may walk off the edge (W.hazard lets the player's walker in: js/phys.js standOK). Below its floor − 1.5 m over
//   `_` or `~`, or standing on a pit's sloped rim: a 0.4 s fade, Pip back on the remembered tile with no damage,
//   fall_whoops (pit) or splash_paddle (water); the first fall in each dungeon (this page session) says "Whoops! Pip
//   climbed back out." (ui.dungeon.whoops).
// - R1 name card: the first entry only (no room of the dungeon visited yet): the dungeon's name, then data.sub. The rooms
//   themselves are regions with card: false, so walking between them shows no banner.
// - G.debug.dungeon: info(), fall() (drop Pip into the nearest pit tile), roomDark(v) (force the darkness at once; null: the rule's blend).
// R3 (dizzy at the entrance) is js/combat.js wakeSpot's.
import * as THREE from 'three';
import { sfx } from './core.js';
import { EV } from './events.js';
import { toonMat } from './toon.js';
import { t as text } from './text/index.js';
import { CELL_PIT, CELL_DEEP, WALL, SOLID, TILE, WALL_H, STEP } from './realms/dungeon-compile.js';
import { INTERIOR } from './realms/recipes/dungeon.js';

const SAFE_EVERY = 0.5, FALL_BELOW = 1.5, FADE = 0.4;
const _m = new THREE.Matrix4(), _c = new THREE.Color(), _b = new THREE.Color(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();

/** the floor colour of height band `dig` (digits 0-9; a pit band below): the palette's trim lifted toward its stone a
 *  step per digit, the dark tint under the floor */
export function bandColour(P, y, out = new THREE.Color()) {
  const C = P.colours || {};
  if (y < -1) return out.setHex(C.dark ?? 0x1a1612);
  const dig = Math.max(0, Math.min(9, Math.round(y / STEP)));
  return out.setHex(C.trim ?? 0x4f4840).lerp(_b.setHex(C.stone ?? 0x7d7468), 0.5 + dig * 0.05);   // (_b: `out` may be _c)
}

export default {
  name: 'dungeon',
  game: null,
  attach(game) {
    this.game = game;
    game.roomDark = 0;
    this.force = null;          // G.debug.dungeon.roomDark(v): a forced darkness, null = the rule
    this.whooped = new Set();   // dungeons where the first-fall hint was shown (this page session)
    this.view = null;
    this.falls = 0;
    game.events.on(EV.REALM, (e) => {
      if (!this.cardFor || !e || e.id !== this.cardFor.id) return;
      const c = this.cardFor; this.cardFor = null;
      game.ui.showBanner(c.name, c.sub);
    });
    game.registerDebug('dungeon', {
      info: () => this.info(),
      fall: () => this.debugFall(),
      roomDark: (v = null) => { this.force = v == null ? null : Math.max(0, Math.min(1, +v)); return this.force; },
    });
    this.onWorld(game.world);
  },
  onTitle() { this.game.roomDark = 0; this.fading = false; },

  /** a new world: the old dungeon view out and freed; a dungeon's built */
  onWorld(W) {
    const g = this.game;
    this.dispose();
    g.roomDark = 0;
    this.W = W && W.dungeon ? W : null;
    this.room = -1; this.safe = null; this.safeT = 0; this.fading = false; this.cardFor = null;
    if (!this.W) return;
    this.view = this.build(W);
    // R1: the name card on the first entry only (no room of this dungeon visited yet), once the swap has faded in
    const S = g.S, pre = W.realm + ':';
    if (S && !Object.keys(S.visited || {}).some((k) => String(k).startsWith(pre))) {
      this.cardFor = { id: W.realm, name: W.dungeon.name || (W.R && W.R.name) || W.realm, sub: W.data.sub || '' };
    }
    const sp = W.spawns.entry;
    this.remember(sp.x, sp.z);
  },

  /** the dungeon's view (S-050 placeholders): the floor colours on the terrain chunks, the wall / solid boxes */
  build(W) {
    const g = this.game, P = W.palette, C = W.dungeon, T = C.tiles, half = W.half;
    // the floor: the terrain chunks keep their geometry, coloured by height band, under a vertex-colour toon material
    const floorMat = toonMat({ vc: true, nearFade: false });
    floorMat.name = 'dungeonFloor';
    const chunks = [];
    if (g.terrain && g.terrain.group) for (const m of g.terrain.group.children) {
      const pos = m.geometry.attributes.position, col = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { bandColour(P, pos.getY(i), _c); col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
      m.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
      chunks.push([m, m.material]);
      m.material = floorMat;
    }
    // the boxes: one per wall tile (2 × 3.2 × 2 m on the floor beside it), one per solid entity tile (1.4 × 0.8 × 1.4 m)
    const boxes = [];
    for (let t = 0; t < T.cls.length; t++) {
      if (T.lv[t] < 0) continue;
      const x = (t % T.w) * TILE + 1 - half, z = Math.floor(t / T.w) * TILE + 1 - half;
      if (T.cls[t] === WALL) { const k = W.cellAt(x, z), top = C.cells.H[k]; boxes.push([x, top - WALL_H, z, TILE, WALL_H, TILE, P.colours.stone]); }
      else if (T.cls[t] === SOLID) boxes.push([x, T.y[t], z, 1.4, 0.8, 1.4, P.colours.accent]);
    }
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const mat = toonMat({ vc: false });
    mat.name = 'dungeonWalls';
    const walls = new THREE.InstancedMesh(geo, mat, boxes.length);
    boxes.forEach(([x, y, z, sx, sy, sz, hex], i) => {
      _m.compose(_v.set(x, y, z), _q.identity(), _s.set(sx, sy, sz));
      walls.setMatrixAt(i, _m);
      walls.setColorAt(i, _c.setHex(hex));
    });
    walls.instanceMatrix.needsUpdate = true;
    if (walls.instanceColor) walls.instanceColor.needsUpdate = true;
    walls.computeBoundingSphere();
    walls.name = 'dungeonWalls';
    walls.castShadow = false; walls.receiveShadow = true;
    walls.matrixAutoUpdate = false;
    walls.userData.cull = { dist: Infinity };   // world-space instances at the origin: never culled by the origin's distance
    g.scene.add(walls);
    return { floorMat, chunks, walls, boxes: boxes.length };
  },
  dispose() {
    const v = this.view;
    if (!v) return;
    // the chunks get their own material back (a terrain the swap already disposed keeps no reference to ours)
    for (const [m, mat] of v.chunks) if (m.material === v.floorMat) m.material = mat;
    v.floorMat.dispose();
    if (v.walls.parent) v.walls.parent.remove(v.walls);
    v.walls.geometry.dispose(); v.walls.material.dispose(); v.walls.dispose();
    this.view = null;
  },

  /** remember tile (x, z)'s centre as the last safe spot (R4) */
  remember(x, z) {
    const W = this.W, t = W.tileAt(x, z), T = W.dungeon.tiles;
    if (t < 0) return;
    const cx = (t % T.w) * TILE + 1 - W.half, cz = Math.floor(t / T.w) * TILE + 1 - W.half;
    this.safe = W.walkable(cx, cz) ? { x: cx, z: cz, y: T.y[t] } : { x, z, y: T.y[t] };
  },

  afterStep(dt) {
    const g = this.game, W = this.W;
    if (!W || g.world !== W || !g.S) return;
    const pl = g.player, p = pl.pos;
    // dark rooms: the room under Pip (a door or a wall keeps the last one), the blend toward its darkness over 0.6 s
    const r = W.roomAt(p.x, p.z);
    if (r >= 0) this.room = r;
    const want = this.room >= 0 && W.dungeon.rooms[this.room].dark ? 1 : 0;
    const step = dt / INTERIOR.blend;
    if (this.force != null) g.roomDark = this.force;   // G.debug.dungeon.roomDark(v): at once
    else g.roomDark = want > g.roomDark ? Math.min(want, g.roomDark + step) : Math.max(want, g.roomDark - step);
    if (this.fading || !g.playing || pl.state === 'dizzy') return;   // a dizzy respawn wins over the pit rule
    // R4: the last safe tile, every 0.5 s while grounded on a tile that is not a pit or deep water
    const kind = W.cellKind(p.x, p.z), pit = kind === CELL_PIT || kind === CELL_DEEP;
    if (pl.grounded && !pit && W.walkable(p.x, p.z)) {
      this.safeT += dt;
      if (this.safeT >= SAFE_EVERY) { this.safeT = 0; this.remember(p.x, p.z); }
    }
    // (or standing in it: the rim of a pit block slopes down its first metre, and Pip may land there)
    if (pit && this.safe && (p.y < this.safe.y - FALL_BELOW || (pl.grounded && p.y < this.safe.y - STEP))) this.fall(kind);
  },

  /** R4: fade out, Pip back on the last safe tile (no damage), the sound, the first-fall hint */
  fall(kind) {
    const g = this.game, W = this.W, s = this.safe, id = W.realm;
    this.fading = true;
    this.falls++;
    g.player.vel.set(0, 0);
    sfx(kind === CELL_DEEP ? 'splash_paddle' : 'fall_whoops');
    g.fadeOutIn(FADE, () => {
      if (g.player.state === 'dizzy') return;   // dizzy during the fade: combat.js's respawn takes Pip to the entrance
      g.player.place(s.x, s.z, g.player.facing);
      g.view.snap();
      g.clock.resetPhase();
    }, () => {
      this.fading = false;
      if (g.player.state === 'dizzy') return;
      if (!this.whooped.has(id)) { this.whooped.add(id); g.ui.toast(text('ui.dungeon.whoops')); }
    });
  },

  /** G.debug.dungeon.fall(): Pip onto the nearest pit tile's centre (he drops in) → the tile [col, row] or null */
  debugFall() {
    const g = this.game, W = this.W;
    if (!W) return null;
    const T = W.dungeon.tiles, p = g.player.pos;
    let best = -1, bd = Infinity;
    for (let t = 0; t < T.g.length; t++) {
      if (T.g[t] !== 95 && T.g[t] !== 126) continue;   // '_' or '~'
      const x = (t % T.w) * TILE + 1 - W.half, z = Math.floor(t / T.w) * TILE + 1 - W.half, d = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d < bd) { bd = d; best = t; }
    }
    if (best < 0) return null;
    const x = (best % T.w) * TILE + 1 - W.half, z = Math.floor(best / T.w) * TILE + 1 - W.half;
    g.player.pos.set(x, W.ground(x, z), z);
    g.player.prev.copy(g.player.pos);
    g.player.grounded = false;
    return [T.col[best], T.row[best]];
  },

  info() {
    const W = this.W, g = this.game;
    if (!W) return null;
    const R = W.dungeon.rooms[this.room];
    return {
      id: W.realm, room: R ? R.id : null, dark: +g.roomDark.toFixed(3), safe: this.safe && { ...this.safe }, falls: this.falls,
      fading: this.fading, boxes: this.view ? this.view.boxes : 0, genMs: +W.genMs.toFixed(1), far: g.camera.far,
    };
  },
};
