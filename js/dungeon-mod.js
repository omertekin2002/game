// Module dungeon (S-050, ENGINE F22; docs/roadmap/bible/dungeons.md#rules): what a dungeon realm (W.dungeon, built by
// js/realms/recipes/dungeon.js) needs at runtime. S-051 gave it the look, S-052 / S-053 add the puzzle entities and
// the waves.
// - The look (S-051): the interior kit (js/props-interior.js): the floor is the terrain mesh under the kit's floor
//   material (the dungeon's `floor` texture set, else its `wall` set, else wall_stone, shaded by the height bands), and
//   the walls, arches, door leaves, entity props, torches and dressing are the kit's instanced meshes. warmRoots() hands
//   the kit to the realm swap's warm-up (js/realms/manager.js), so its programs compile on entry, not at first sight.
// - Dark rooms (R6, R10): game.roomDark blends 0 → 1 over 0.6 s while Pip stands in a `dark: true` room's tiles (and
//   back on leaving); wp8-atmo turns it into the dark fog (2-14 m) and the ambient (0.22).
// - R4 pits: every 0.5 s while Pip is grounded on a tile that is not a pit or deep water, that tile is remembered.
//   Pip may walk off the edge (W.hazard lets the player's walker in: js/phys.js standOK). Below its floor − 1.5 m over
//   `_` or `~`, or standing on a pit's sloped rim: a 0.4 s fade, Pip back on the remembered tile with no damage,
//   fall_whoops (pit) or splash_paddle (water); the first fall in each dungeon (this page session) says "Whoops! Pip
//   climbed back out." (ui.dungeon.whoops).
// - R1 name card: the first entry only (no room of the dungeon visited yet): the dungeon's name, then data.sub. The rooms
//   themselves are regions with card: false, so walking between them shows no banner.
// - S-052 (dungeons.md#entities; the rules in js/dungeon-puzzle.js): doors `D` on their condition (the leaf rolls up
//   into its arch in 0.6 s, door_open; a closed door is a body collider, `ddoor`), locked doors `L` ([E] Unlock · Door
//   with a small key; else Look: "It needs a small key.") and the boss door `B` ([E] Unlock · Big door with the Root Key,
//   kept; 1.2 s), small keys `k` (walk within 0.9 m: keys + 1 and the item-get beat), the chests (`c & % K $ H`: the
//   shipped openChest beat, saved as S.chests['<dungeon>:<ent>'], R12), plates `p` / `P` (down: sunk 0.08 m and lit;
//   EV.PUZZLE on every change; never saved) and the rooms visited (S.dungeons[id].rooms). Everything is read from the
//   save and the live state each step, so a Continue (or a loadSave) shows the saved doors, keys and chests at once.
// - S-052b waves (R5; the rules in js/dungeon-puzzle.js): Pip stepping into a room with `spawns` starts its waves, once
//   per dungeon visit (a visit ends when Pip leaves the realm: onWorld starts a new one): wave 1's enemies emerge at
//   their points, at most 4 alive (the rest come as others poof), each kept to its room (Enemy.homeRoom: canGo refuses
//   any other tile, spawn.js never despawns it); the next wave follows the last poof, and the last wave's last poof
//   clears the room (pz.cleared, so `clear` doors and keys see it; a `clear` door opens for good). While a wave is live
//   the room's `clear` doors not yet opened and any `seal: true` door beside it are sealed: a body collider and a wall
//   of glowing vines (the shipped boss-arena look, js/fight.js) rising over the doorway; a door's own leaf keeps its
//   state. Enemies that vanish without a poof (Pip got dizzy: combat.js clears every enemy) leave the room unstarted,
//   so walking back in starts it again. The item-get portraits are atlas cells (icons_items:key_small, …; js/ui.js say).
// - G.debug.dungeon: info(), fall() (drop Pip into the nearest pit tile), roomDark(v) (force the darkness at once; null:
//   the rule's blend); S-052: state(), press(entId, on) (force a plate; null: the rule), open(entId) (for good),
//   give('key' | 'bigKey'), warp(roomId); S-052b: waves() (the live waves, the rooms cleared, the doors sealed).
// R3 (dizzy at the entrance) is js/combat.js wakeSpot's.
import * as THREE from 'three';
import { sfx } from './core.js';
import { EV } from './events.js';
import { t as text } from './text/index.js';
import { CELL_PIT, CELL_DEEP, TILE, STEP, FLOOR, WALL } from './realms/dungeon-compile.js';
import { INTERIOR } from './realms/recipes/dungeon.js';
import { InteriorKit, layoutDungeon } from './props-interior.js';
import { dstate, mark, isOpen, forGood, query, doorWants, keyShown, plateDown, snapshot, KEY_REACH, DOOR_NEAR, wavePlan, doorSealed, canSeal, WAVE_ALIVE } from './dungeon-puzzle.js';
import { dungeonItemBuilt } from './models.js';
import { Enemy } from './entities.js';
import { ENEMY } from './data.js';
import { GB, toonMat, sharedOutline, meshWithOutline } from './toon.js';
import * as items from './items.js';

const SAFE_EVERY = 0.5, FALL_BELOW = 1.5, FADE = 0.4;
/** S-052: door leaves (piece, height m, seconds to open), plates, chests */
const LEAF = { D: ['door_leaf', 2.5, 0.6], L: ['door_locked', 2.5, 0.6], B: ['door_boss', 3.0, 1.2] };
const PLATE_SINK = 0.08, PLATE_LIT = 0xffe7a0, CHEST_DONE = 0x8c8378;
/** the chest glyphs → the openChest kind ('gems' and 'heart' take the shipped rewards) */
const CHEST = { c: 'gems', '&': 'map', '%': 'chime', K: 'rootkey', $: 'treasure', H: 'heart' };
/** S-052b: the item-get portraits (icons_items row 4; js/hud/icons.js CELL_GLYPH their glyphs under ?noassets) */
export const PORTRAIT = { key: 'icons_items:key_small', map: 'icons_items:map_dungeon', chime: 'icons_items:compass', rootkey: 'icons_items:key_boss' };
/** the vines' rise rate (the fight's: js/fight.js updateFight) */
const VINE_RATE = 4;
/** realm:species already warmed this page (warmWaves) */
const WARMED = new Set();
const _c = new THREE.Color(), _b = new THREE.Color(), _w = new THREE.Color(), _v = new THREE.Vector3();

/** the floor colour of height band `dig` (digits 0-9; a pit band below): the palette's trim lifted toward its stone a
 *  step per digit, the dark tint under the floor */
export function bandColour(P, y, out = new THREE.Color()) {
  const C = P.colours || {};
  if (y < -1) return out.setHex(C.dark ?? 0x1a1612);
  const dig = Math.max(0, Math.min(9, Math.round(y / STEP)));
  return out.setHex(C.trim ?? 0x4f4840).lerp(_b.setHex(C.stone ?? 0x7d7468), 0.5 + dig * 0.05);   // (_b: `out` may be _c)
}

/** the floor's vertex colour at height y: its height band (bandColour) lifted toward white, so the floor texture
 *  carries the look and the bands only shade it (a pit stays dark) */
export function floorTint(P, y, out = new THREE.Color()) {
  bandColour(P, y, out);
  return y < -1 ? out : out.lerp(_w.setRGB(1, 1, 1), 0.55);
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
    this.warmActors = [];   // S-052b: the warm-up's wave stand-ins (warmWaves), dropped on the next step
    game.events.on(EV.REALM, (e) => {
      if (!this.cardFor || !e || e.id !== this.cardFor.id) return;
      const c = this.cardFor; this.cardFor = null;
      game.ui.showBanner(c.name, c.sub);
    });
    game.registerDebug('dungeon', {
      info: () => this.info(),
      fall: () => this.debugFall(),
      roomDark: (v = null) => { this.force = v == null ? null : Math.max(0, Math.min(1, +v)); return this.force; },
      state: () => this.state(),
      press: (id, on = true) => this.press(id, on),
      open: (id) => this.debugOpen(id),
      give: (what) => this.debugGive(what),
      warp: (room) => this.warp(room),
      waves: () => this.waveInfo(),
    });
    game.dungeonUse = (o) => this.use(o);   // interact.js: Use on a locked or boss door
    this.onWorld(game.world);
  },
  onTitle() { this.game.roomDark = 0; this.fading = false; },
  /** a session start (a new game, a Continue): the doors and keys show the save at once, no slide */
  onSession() { if (this.pz) this.pz.snap = true; },

  /** a new world: the old dungeon view out and freed; a dungeon's built */
  onWorld(W) {
    const g = this.game;
    this.dispose();
    g.roomDark = 0;
    this.W = W && W.dungeon ? W : null;
    this.room = -1; this.safe = null; this.safeT = 0; this.fading = false; this.cardFor = null;
    this.pz = null;
    if (!this.W) return;
    this.view = this.build(W);
    this.pz = this.buildPuzzle(W);
    this.view.vines = this.buildVines(W);
    // R1: the name card on the first entry only (no room of this dungeon visited yet), once the swap has faded in
    const S = g.S, pre = W.realm + ':';
    if (S && !Object.keys(S.visited || {}).some((k) => String(k).startsWith(pre))) {
      this.cardFor = { id: W.realm, name: W.dungeon.name || (W.R && W.R.name) || W.realm, sub: W.data.sub || '' };
    }
    const sp = W.spawns.entry;
    this.remember(sp.x, sp.z);
  },

  /** the dungeon's view (S-051, js/props-interior.js): the floor is the terrain chunks under the kit's floor material
   *  (the dungeon's floor texture, world-space UVs at one repeat per 2 m, times the height-band colours), and the kit
   *  (walls, arches and doors, the entity props, torches, the dressing) is one group of instanced meshes */
  build(W) {
    const g = this.game, P = W.palette, data = W.data || {};
    // the texture sets: the data's palette.wall / palette.floor (manifest keys, 'wall_moss_hd'), else top-level fields
    const pal = data.palette && typeof data.palette === 'object' ? data.palette : {};
    const kit = new InteriorKit(P, { wall: pal.wall ?? data.wall, floor: pal.floor ?? data.floor });
    const floorMat = kit.mats.floor, chunks = [];
    if (g.terrain && g.terrain.group) for (const m of g.terrain.group.children) {
      const geo = m.geometry, pos = geo.attributes.position, col = new Float32Array(pos.count * 3), uv = new Float32Array(pos.count * 2);
      m.updateMatrixWorld();
      for (let i = 0; i < pos.count; i++) {
        _v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        floorTint(P, _v.y, _c);
        col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
        uv[i * 2] = _v.x / TILE; uv[i * 2 + 1] = _v.z / TILE;
      }
      chunks.push([m, m.material, geo.attributes.uv || null]);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      m.material = floorMat;
    }
    const layout = layoutDungeon(W);
    g.scene.add(kit.build(layout));
    return { kit, floorMat, chunks, layout };
  },
  /** the kit's group: the realm swap's warm-up compiles and uploads it with the new view (no first-sight hitch) */
  warmRoots() {
    if (!this.view) return [];
    return [this.view.kit.root, ...[...this.view.vines.values()].map((x) => x.g), ...this.warmWaves()];
  },
  /** S-052b: one stand-in of each wave species this dungeon spawns, at its entry, for the swap's warm-up to draw under
   *  the dungeon's lights (the boot's warm actors were lit as home is); the next step removes them with their materials
   *  kept (wp7-perf keepPrograms, as main.js does for its own), so the first wave compiles nothing. Once per realm and
   *  species a page */
  warmWaves() {
    const W = this.W;
    if (!W || !W.dungeon.waves) return [];
    const sp = W.spawns.entry, out = [];
    for (const list of Object.values(W.dungeon.waves)) for (const w of list) {
      const k = W.realm + ':' + w.species;
      if (WARMED.has(k) || !ENEMY[w.species]) continue;
      WARMED.add(k);
      try { const e = new Enemy(w.species, sp.x, sp.z); this.warmActors.push(e); out.push(e.root); } catch (err) { /* it compiles at first sight */ }
    }
    return out;
  },
  /** the warm-up's stand-ins out, their programs kept */
  dropWarm() {
    const g = this.game, A = this.warmActors;
    if (!A.length) return;
    this.warmActors = [];
    const perf = (g.modules || []).find((m) => m && m.name === 'wp7-perf');
    const drop = () => { for (const e of A) e.remove(); };
    if (perf && perf.keepPrograms) perf.keepPrograms(drop); else drop();
  },
  dispose() {
    const v = this.view;
    if (!v) return;
    for (const x of (v.vines || new Map()).values()) {
      if (x.g.parent) x.g.parent.remove(x.g);
      x.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    if (v.vineMat) v.vineMat.dispose();
    // the chunks get their own material and uvs back (a terrain the swap already disposed keeps no reference to ours)
    for (const [m, mat, uv] of v.chunks) {
      if (m.material !== v.floorMat) continue;
      m.material = mat;
      if (uv) m.geometry.setAttribute('uv', uv); else m.geometry.deleteAttribute('uv');
    }
    v.kit.dispose();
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
    if (this.warmActors.length) this.dropWarm();
    if (this.view) this.view.kit.update(dt);
    if (!W || g.world !== W || !g.S) return;
    const pl = g.player, p = pl.pos;
    // dark rooms: the room under Pip (a door or a wall keeps the last one), the blend toward its darkness over 0.6 s
    const r = W.roomAt(p.x, p.z);
    if (r >= 0) this.room = r;
    const want = this.room >= 0 && W.dungeon.rooms[this.room].dark ? 1 : 0;
    const step = dt / INTERIOR.blend;
    if (this.force != null) g.roomDark = this.force;   // G.debug.dungeon.roomDark(v): at once
    else g.roomDark = want > g.roomDark ? Math.min(want, g.roomDark + step) : Math.max(want, g.roomDark - step);
    this.puzzle(dt);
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

  // ------------------------------------------------------------------ S-052: the puzzle entities
  /** the puzzle records of dungeon World W: each door (its body collider and, for `L` / `B`, its Use record), small
   *  key, plate and chest (a W.interact chest for the shipped openChest). They live on the World (W._puzzle), so a World
   *  entered again (a cached one) adds no second collider or record. → this visit's state (forced plates, the rooms
   *  whose waves are cleared: S-052b) */
  buildPuzzle(W) {
    const c = W.dungeon, T = c.tiles, id = W.realm;
    if (!W._puzzle) {
      const doors = [], keys = [], plates = [], chests = [];
      for (const e of Object.values(c.ents)) {
        if (LEAF[e.glyph]) {
          // the leaf spans the passage: across x when the walls run east and west of the door tile, else across z
          const alongZ = T.cls[e.t - 1] === WALL || T.cls[e.t + 1] === WALL, h = LEAF[e.glyph][1];
          const hx = alongZ ? TILE / 2 : 0.3, hz = alongZ ? 0.3 : TILE / 2, r = Math.hypot(hx, hz);
          const col = W.addDynamicCollider({ kind: 'ddoor', id: e.id, shape: 'obb', x: e.x, z: e.z, hx, hz, rot: 0, r, y0: e.y - 0.1, y1: e.y + h + 0.3,
            camTop: e.y + h + 0.3, rEye: r, fixed: true });
          const use = e.glyph === 'D' ? null : W.addInteract(e.glyph === 'L' ? 'lock' : 'bigdoor', e.x, e.z, { y: e.y, r: 1.6, h: h + 0.2, ent: e, dng: true, off: false });
          const beside = [...new Set([e.room, ...[e.t - T.w, e.t + 1, e.t + T.w, e.t - 1].map((u) => T.room[u]).filter((r) => r >= 0).map((r) => c.rooms[r].id)])];
          doors.push({ e, col, use, beside, alongZ, seals: canSeal(e, c, beside), k: 0, open: false, sealed: false, posed: -1 });
        } else if (e.glyph === 'k') keys.push({ e, beside: [e.room], shown: null });
        else if (e.glyph === 'p' || e.glyph === 'P') plates.push({ e, down: false, posed: null });
        else if (CHEST[e.glyph]) {
          const room = c.rooms.find((r) => r.id === e.room);
          // faced like the kit's model (js/props-interior.js layoutDungeon): toward its room's centre, a quarter turn
          const rot = room ? Math.round(Math.atan2(room.centre.x - e.x, room.centre.z - e.z) / (Math.PI / 2)) * (Math.PI / 2) : 0;
          let kind = CHEST[e.glyph];
          if (kind === 'treasure' && !items.item(e.item)) kind = 'gems';   // a `$` naming no known item: its gems
          const ch = { id: id + ':' + e.id, x: e.x, z: e.z, y: e.y, rot, kind, amount: e.gems ?? 40, ent: e, dng: true, posed: null };
          ch.setOpen = () => this.poseChest(ch, true);
          if (kind !== 'gems' && kind !== 'heart') ch.reward = () => this.reward(ch);
          W.addInteract('chest', e.x, e.z, { y: e.y, chest: ch, r: 1.7, h: 1.2, dng: true });
          chests.push(ch);
        }
      }
      W._puzzle = { doors, keys, plates, chests, plateBy: new Map(plates.map((q) => [q.e.id, q])) };
    }
    const P = W._puzzle;
    for (const d of P.doors) { d.k = 0; d.open = false; d.sealed = false; d.posed = -1; }
    for (const q of P.plates) { q.down = false; q.posed = null; }
    for (const k of P.keys) k.shown = null;
    for (const ch of P.chests) ch.posed = null;
    // S-052b: this visit's waves (room id → { plan, wave, queue, alive }) and the rooms they cleared
    return { ...P, forced: new Map(), cleared: new Set(), waves: new Map(), snap: true };
  },
  /** S-052b: a wall of glowing vines over each door that can be sealed (dungeon-puzzle canSeal), hidden until it is:
   *  the boss arenas' look (js/fight.js buildVineWalls: wavy tubes, leaves, glowing pink buds, two posts), straight
   *  across the passage (TILE m) on the door tile, 2.9 m tall → Map(entId → { g, k, door }) */
  buildVines(W) {
    const out = new Map(), P = this.pz, v = this.view;
    if (!P || !v || !P.doors.some((d) => d.seals)) return out;
    const mat = (v.vineMat = toonMat({ glow: true, nightGlow: false, glowBase: 1, occ: true }));
    for (const d of P.doors) {
      if (!d.seals) continue;
      const b = new GB(), half = TILE / 2;
      for (let k = 0; k < 7; k++) {
        const pts = [];
        for (let s = 0; s <= 8; s++) {
          const t = s / 8;
          pts.push([-half + t * TILE, 0.2 + k * 0.4 + Math.sin(t * Math.PI * 4 + k * 1.3) * 0.22, Math.sin(t * Math.PI * 3 + k) * 0.12]);
        }
        b.tube(pts, 0.11, k % 2 ? 0x5aa83a : 0x6fc04a, { tseg: 20, rs: 6, glow: 0.25 });
      }
      for (let k = 0; k < 10; k++) {
        const t = (k + 0.5) / 10, x = -half + t * TILE, y = 0.3 + (k % 7) * 0.4;
        b.sphere(0.15, 0x9ad04e, { x, y, z: 0.06, sx: 1.6, sy: 0.4, rz: k, ws: 8, hs: 5, glow: 0.3 });
        if (k % 3 === 0) b.sphere(0.11, 0xffd0f0, { x, y: y + 0.2, z: 0.16, ws: 8, hs: 6, glow: 0.9, outline: false });
      }
      for (const side of [-1, 1]) b.cyl(0.18, 0.24, 2.9, 0x4a8a2a, { x: side * (half - 0.1), y: 1.45, z: 0, glow: 0.15 });
      const g = meshWithOutline(b.build(), mat, sharedOutline('propOcc'));
      // the leaf's axis (buildPuzzle): alongZ spans x; otherwise the passage runs along x and the vines span z
      g.position.set(d.e.x, d.e.y, d.e.z);
      g.rotation.y = d.alongZ ? 0 : Math.PI / 2;
      g.visible = false;
      g.userData.warm = true;   // the swap's warm-up (warmRoots) draws it once although hidden: no compile at first seal
      g.scale.set(1, 0.01, 1);
      this.game.scene.add(g);
      out.set(d.e.id, { g, k: 0, door: d });
    }
    return out;
  },
  /** the live half of the doorOpen query: plates down now; `clear`: every wave room beside the entity cleared (S-052b) */
  live() {
    const P = this.pz, waves = this.W.dungeon.waves || {};
    return {
      plate: (pid) => { const q = P.plateBy.get(pid); return !!(q && q.down); },
      clear: (r) => (r ? r.beside : []).every((room) => !(waves[room] && waves[room].length) || P.cleared.has(room)),
    };
  },
  emit(id, on) { this.game.events.emit(EV.PUZZLE, { dungeon: this.W.realm, id, on }); },
  /** each step: the rooms visited, the plates, the doors (state, collider, leaf), the keys (shown, picked up), the
   *  chests' look, all from the save and the live state */
  puzzle(dt) {
    const g = this.game, P = this.pz, W = this.W, S = g.S;
    if (!P || !S) return;
    const id = W.realm, pl = g.player, p = pl.pos, kit = this.view && this.view.kit, snap = P.snap;
    P.snap = false;
    if (this.room >= 0) {   // the room under Pip is visited (read from the save each step: a loadSave or a wipe marks it again)
      const rid = W.dungeon.rooms[this.room].id, D0 = dstate(S, id);
      if (!(D0 && D0.rooms && D0.rooms[rid] === true)) mark(S, id, 'rooms', rid);
    }
    // Pip's body holds a plate whenever he is in the world (a dialogue or an item-get on it keeps it down)
    const live = this.live(), pip = g.state === 'play' && pl.state !== 'dizzy' ? p : null;
    for (const q of P.plates) {
      const f = P.forced.get(q.e.id), down = f != null ? f : plateDown(q.e, pip);
      if (down !== q.down) { q.down = down; this.emit(q.e.id, down); }
      if (kit && q.posed !== down) { q.posed = down; kit.pose(q.e.id, ['plate'], { dy: down ? -PLATE_SINK : 0, color: down ? PLATE_LIT : 0xffffff }); }
    }
    this.waves();
    let D = dstate(S, id);
    const liveWaves = P.waves, vines = this.view ? this.view.vines : null;
    for (const d of P.doors) {
      const e = d.e, sealed = d.seals && doorSealed(e, D, d.beside, liveWaves);
      // the leaf follows the door's own state (a `clear` door is shut anyway; the way in may stand open behind its vines)
      const want = doorWants(e, D, query(D, S, live, d), Math.hypot(p.x - e.x, p.z - e.z) < DOOR_NEAR);
      if (want && !sealed && e.glyph === 'D' && forGood(e.when) && mark(S, id, 'open', e.id)) D = dstate(S, id);   // opened for good
      if (want !== d.open) {
        d.open = want;
        if (!snap) { if (want && !sealed) sfx('door_open'); this.emit(e.id, want); }
      }
      if (sealed !== d.sealed) {
        d.sealed = sealed;
        if (!sealed && want && !snap) sfx('door_open');   // the vines fall from an open door: it is passable again
      }
      d.col.active = !want || sealed;
      if (d.use) d.use.off = want || sealed;
      const vn = vines && vines.get(e.id);
      if (vn) {
        const to = sealed ? 1 : 0;
        vn.k = snap ? to : vn.k + (to - vn.k) * Math.min(1, dt * VINE_RATE);
        if (Math.abs(vn.k - to) < 0.005) vn.k = to;
        vn.g.visible = vn.k > 0.02;
        vn.g.scale.set(1, Math.max(0.01, vn.k), 1);
      }
      const [piece, h, secs] = LEAF[e.glyph], to = want ? 1 : 0;
      d.k = snap ? to : to > d.k ? Math.min(1, d.k + dt / secs) : Math.max(0, d.k - dt / secs);
      // the leaf rolls up into its arch: its top stays put while it shortens toward it
      if (kit && d.posed !== d.k) { d.posed = d.k; kit.pose(e.id, [piece], { dy: h * d.k, sy: Math.max(0.001, 1 - d.k) }); }
    }
    for (const kr of P.keys) {
      const e = kr.e, shown = keyShown(e, D, query(D, S, live, kr));
      if (kit && shown !== kr.shown) kit.pose(e.id, ['key_small'], { s: shown ? 1 : 0.001 });
      kr.shown = shown;
      if (shown && g.playing && pl.state === 'normal' && !g.ui.dlg && Math.hypot(p.x - e.x, p.z - e.z) < KEY_REACH && Math.abs(p.y - e.y) < 1.5) this.takeKey(kr);
    }
    for (const ch of P.chests) this.poseChest(ch, !!S.chests[ch.id] || !!ch._opening);
  },
  /** S-052b, each step (R5): Pip standing in a room with waves not started this visit starts them; each live room's
   *  enemies are counted (a poof: gone with alive false), topped up to WAVE_ALIVE from its queue, and once the last
   *  one has poofed the next wave comes, or the room is cleared. Enemies gone without a poof (a dizzy wake-up clears
   *  them all) drop the room's waves: it starts again when Pip walks back in */
  waves() {
    const g = this.game, P = this.pz, W = this.W, c = W.dungeon, pl = g.player, p = pl.pos;
    const here = W.roomAt(p.x, p.z), R = here >= 0 ? c.rooms[here] : null;
    if (R && !P.cleared.has(R.id) && !P.waves.has(R.id) && c.waves && c.waves[R.id] && c.waves[R.id].length && g.playing && pl.state !== 'dizzy') {
      const plan = wavePlan(c.waves[R.id]);
      if (plan.length) P.waves.set(R.id, { room: here, plan, wave: 0, queue: plan[0].slice(), alive: [], poofs: 0 });
      else P.cleared.add(R.id);
    }
    for (const [rid, w] of P.waves) {
      if (w.alive.some((e) => e.removed && e.alive)) {   // vanished without a poof: the room starts again on re-entry
        for (const e of w.alive) if (!e.removed) { e.remove(); e.removed = true; }
        P.waves.delete(rid);
        continue;
      }
      const n0 = w.alive.length;
      w.alive = w.alive.filter((e) => e.alive && !e.removed);
      w.poofs += n0 - w.alive.length;
      while (w.alive.length < WAVE_ALIVE && w.queue.length) this.spawnWave(w, w.queue.shift());
      if (w.alive.length || w.queue.length) continue;
      if (++w.wave < w.plan.length) { w.queue = w.plan[w.wave].slice(); continue; }
      P.waves.delete(rid);
      P.cleared.add(rid);
      this.emit(rid, true);
    }
  },
  /** one wave enemy (s: { species, x, z }) emerges, kept to its room */
  spawnWave(w, s) {
    const g = this.game;
    if (!ENEMY[s.species]) return;
    const e = new Enemy(s.species, s.x, s.z);
    e.homeRoom = w.room;
    e.emerge();
    g.addEnemy(e);
    w.alive.push(e);
  },
  /** G.debug.dungeon.waves() → { live: { room: { wave, alive, queued, poofs } }, cleared: [room], sealed: [entId] } */
  waveInfo() {
    const P = this.pz;
    if (!P) return null;
    const live = {};
    for (const [rid, w] of P.waves) live[rid] = { wave: w.wave + 1, waves: w.plan.length, alive: w.alive.filter((e) => e.alive && !e.removed).length, queued: w.queue.length, poofs: w.poofs };
    return { live, cleared: [...P.cleared], sealed: P.doors.filter((d) => d.sealed).map((d) => d.e.id) };
  },
  /** a chest's look: an opened (or opening) chest is dimmed */
  poseChest(ch, open) {
    const kit = this.view && this.view.kit;
    if (!kit || ch.posed === open) return;
    ch.posed = open;
    kit.pose(ch.ent.id, ['chest_small', 'chest_big'], { color: open ? CHEST_DONE : 0xffffff });
  },
  /** Pip walks onto a small key: keys + 1 (at most 9), taken for good, the item-get beat */
  takeKey(kr) {
    const g = this.game, S = g.S, id = this.W.realm, e = kr.e;
    mark(S, id, 'open', e.id);
    const D = dstate(S, id, true);
    D.keys = Math.min(9, (Number.isInteger(D.keys) ? D.keys : 0) + 1);
    kr.shown = false;
    if (this.view) this.view.kit.pose(e.id, ['key_small'], { s: 0.001 });
    this.emit(e.id, true);
    sfx('fanfare');
    g.itemGet(dungeonItemBuilt('key'), PORTRAIT.key, [text('ui.dungeon.get.key.1'), text('ui.dungeon.get.key.2')]);
    g.save(true);
  },
  /** a story chest's reward (openChest, after the lid's beat; S.chests is already set): the map, the Chime Stone, the
   *  Root Key or a `$` chest's item, each with its item-get beat */
  reward(ch) {
    const g = this.game, S = g.S, D = dstate(S, this.W.realm, true), e = ch.ent;
    this.emit(e.id, true);
    sfx('fanfare');
    if (ch.kind === 'treasure') { items.give(S, e.item); g.itemGetFor(e.item); return; }
    const [field, model] = { map: ['map', 'map'], chime: ['compass', 'chime'], rootkey: ['bigKey', 'rootkey'] }[ch.kind];
    D[field] = true;
    g.itemGet(dungeonItemBuilt(model), PORTRAIT[ch.kind], [text(`ui.dungeon.get.${ch.kind}.1`), text(`ui.dungeon.get.${ch.kind}.2`)]);
  },
  /** Use on a locked door (a small key: one is used) or the boss door (the Root Key: kept); without one, its Look line */
  use(o) {
    const g = this.game, S = g.S, W = this.W;
    if (!W || !S || !o || !o.ent) return false;
    const e = o.ent, id = W.realm, D = dstate(S, id), big = e.glyph === 'B';
    if (isOpen(D, e.id)) return false;
    if (!(big ? D && D.bigKey === true : D && D.keys > 0)) {
      sfx('talk');
      g.ui.say([text(big ? 'ui.dungeon.needbig' : 'ui.dungeon.needkey')], {});
      return false;
    }
    if (!big) D.keys -= 1;
    mark(S, id, 'open', e.id);
    sfx('chest');
    g.save(true);
    return true;
  },
  /** G.debug.dungeon.state() */
  state() {
    const P = this.pz;
    if (!P) return null;
    const doors = {}, plates = {}, keys = {};
    for (const d of P.doors) doors[d.e.id] = d.open;
    for (const q of P.plates) plates[q.e.id] = q.down;
    for (const k of P.keys) keys[k.e.id] = !!k.shown;
    return snapshot(this.game.S, this.W.realm, { doors, plates, keys });
  },
  /** G.debug.dungeon.press(entId, on): force a plate down (true) or up (false); null gives it back to the rule */
  press(eid, on = true) {
    const P = this.pz;
    if (!P || !P.plateBy.has(eid)) return null;
    if (on == null) P.forced.delete(eid); else P.forced.set(eid, !!on);
    return on == null ? null : !!on;
  },
  /** G.debug.dungeon.open(entId): a door opened for good → true, or false (no such door) */
  debugOpen(eid) {
    const P = this.pz;
    if (!P || !P.doors.some((d) => d.e.id === eid)) return false;
    mark(this.game.S, this.W.realm, 'open', eid);
    return true;
  },
  /** G.debug.dungeon.give('key' | 'bigKey') → the dungeon's state, or null */
  debugGive(what) {
    if (!this.W || !this.game.S || (what !== 'key' && what !== 'bigKey')) return null;
    const D = dstate(this.game.S, this.W.realm, true);
    if (what === 'key') D.keys = Math.min(9, (Number.isInteger(D.keys) ? D.keys : 0) + 1);
    else D.bigKey = true;
    return structuredClone(D);
  },
  /** G.debug.dungeon.warp(roomId): Pip onto the plain floor tile nearest the room's centre → [col, row], or null */
  warp(rid) {
    const g = this.game, W = this.W;
    const R = W && W.dungeon.rooms.find((r) => r.id === rid);
    if (!R) return null;
    const T = W.dungeon.tiles, taken = new Set(Object.values(W.dungeon.ents).map((e) => e.t));
    let best = -1, bd = Infinity;
    for (const t of R.cells) {
      if (T.cls[t] !== FLOOR || taken.has(t)) continue;
      const x = (t % T.w) * TILE + 1 - W.half, z = Math.floor(t / T.w) * TILE + 1 - W.half, d = (x - R.centre.x) ** 2 + (z - R.centre.z) ** 2;
      if (W.walkable(x, z) && d < bd) { bd = d; best = t; }
    }
    if (best < 0) return null;
    const x = (best % T.w) * TILE + 1 - W.half, z = Math.floor(best / T.w) * TILE + 1 - W.half;
    g.player.place(x, z, g.player.facing);
    g.view.snap();
    this.remember(x, z);
    return [T.col[best], T.row[best]];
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
      fading: this.fading, kit: this.view ? this.view.kit.info() : null, genMs: +W.genMs.toFixed(1), far: g.camera.far,
    };
  },
};
