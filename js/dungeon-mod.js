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
//   climbed back out." (ui.dungeon.whoops). After a hop cut short by letting go of the button, which a gap wants held, it says
//   that instead, each time (ui.dungeon.whoops.hop).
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
// - S-053 (dungeons.md#entities; the rules in js/dungeon-puzzle.js, shared with the solver):
//   - switches `s`: game.switches is the list combat.js resolveSword tests; any EV.HIT { kind: 'switch', target } (the
//     sword now, a beam or an ember later) flips it (state[ent], 0.5 s cooldown): the blue crystal or the gold one,
//     switch_on / switch_off. The first "on" of one with `lights` lights its lanterns for good (lit[ent]), each with a gold
//     vein running along the floor to it for 0.6 s.
//   - push-blocks `b`: Pip leaning on a face (within 30° of straight) for 0.35 s slides it one tile in 0.3 s when
//     pushTarget allows it. The save gets its new tile at once (blocks[ent]); its collider, its look and the plate under it
//     follow the slide. A saved tile this step did not write itself (a Continue, a loadSave, a wipe) is placed at once. On a plate it
//     rests: whoever held on past it would have it off the far side before he saw what it did, so he lets go before he pushes it on.
//   - levers `r`: [E] Use · Lever: the arm swings (0.3 s) while every block that belongs to its room and left its start
//     shrinks away (0.3 s) and grows back on its start tile (0.3 s; it waits while Pip stands there); their saved tiles go.
// - S-057 (dungeons.md#entities; the Lantern itself is js/tools/lantern.js, which game.kindle belongs to):
//   - wall-lanterns `l`: a `kindle` interactable (Kindle · Lantern within 2 m; without the Lantern it only looks); lit
//     for good (lit[ent]) by it or by a switch's `lights`: the lit paper shows, the lantern joins W.lamps (the light
//     pool) and is a light source of r LAMP_R. The torches are light sources too, from the start.
//   - glowbud doors `g`: shut until the lanterns of their `lit:` list are lit, or Kindle · Glowbud door within 3 m; open for
//     good (open[ent]): the petals fold out in 0.8 s (kit.poseBud). A shut one hums once per approach in first person.
//   - game.darkRoom: Pip is in a dark room (the Lantern raises itself). game.roomLit(x, z): in a room that is not dark, where
//     a ghost can be hit without the Lantern, as the solver has it (js/ai/ghost.js litAt).
// - S-059:
//   - signs `?` with a `say` (a text id): Read · Sign.
//   - a room's `echo` [s, dB]: while Pip is in it every sound comes back once (G.audio.echo); off in any other room, at the
//     title and in the next world.
//   - a wave's `alt` and `roost` (spawnWave), and Pip leaning on a block its room's wave holds still: said once a visit.
//   - Ask the Tree (js/hints.js) asks js/dungeon-hints.js first: the data's `hints`.
// - S-060:
//   - hidden bridges (kind 'bridge'): a pit until their condition has held once, then root planks that rise tile after tile in
//     BRIDGE_T s (bridge_rise) and carry Pip once all are up; open for good (open[ent]). W.setBridge switches the pit and the deck
//     everywhere the game asks. Each lantern a bridge waits for sends a gold vein along the floor to it as it is lit.
//   - a small key that comes out (its wave gone, its plate down) sparkles and chimes, from where it stands.
//   - pit-plates (`P`, kind 'pitplate'): neither Pip nor a block holds one; whoever may (a boss) calls game.dungeonPress(ent, on).
// - S-060b (dungeons.md#depth-common; the rules in js/dungeon-puzzle.js and the solver's machine):
//   - stairs `^` (stairs()): Use from beside one (or on a plain one): a 0.35 s fade, and Pip stands beside its pair, looking into the room. A
//     hatch is shut until its condition holds or, `lanternOnly`, the raised Lantern is HATCH_LIGHT m from it (Kindle on it does as well);
//     then the lid tips up, for good (open[ent]). Shut, it answers Use with its `say`; `sealed`, with "Sealed tight".
//   - the flip (flip()): a hit on the switch that has it: state.flip and the marks of all it shuts gone in one save, then FLIP_T s of
//     rumble, a nudge of the camera and its prop (`wick_rim`) turning, and its `say`. What it changed in a room keeps its old look until
//     Pip walks into one of the rooms its `cues` name (held()): there the lanterns go out, the bud shuts, the oil arrives before his
//     eyes, with oil_run and the cue's line, once (state['flip:<room>']); the rules hold from the hit on.
//   - a dry lantern and a bud that waits for its lanterns answer Use with a line (`wont`). A boss door's `when` is a second bar beside
//     the Root Key: a clunk at the door and "A bar lifts" (or its own `lifts`) as it comes to hold (or "drops back"), its `say` to whoever has the key too
//     soon. The flip's prop is turned by a hit or by Use (its `name`).
//   - S-075b: a house's stair (js/realms/recipes/interior.js STAIRS) is one of these: Use · Climb, his steps on the treads, onto the tile it opens to,
//     looking the way that end faces, or along its `look` (a solid piece at his back leaves the third-person camera no room). It has no lid:
//     while its `when` does not hold it offers nothing.
// - S-062: the data's `dress` (js/props-interior.js) and its drips (js/dungeon-drips.js). S-067: the light a scene lets run along its roots (js/dungeon-roots.js).
// - S-073, Hollows (`kind: 'hollow'`; their prize and their name are js/hollow-mod.js's):
//   - a `live` bridge follows its condition both ways: down again (creak) as its plate comes up, and then a pit at once. Its plate
//     sends the vein. Its deck is never the last safe tile of R4.
//   - in a Hollow the veins stay while what sent them holds, and one more runs over the bridge, with the buds at its ends, as far as that has
//     risen: whoever turns round, or looks from the way in, sees whether it is up (R7).
//   - a Hollow has no name card and no rooms in the save. A solved one (S.collect.hollow) starts no wave and rests as its solution
//     leaves it: js/dungeon-puzzle.js dstate, restOf; settle (game.settleHollow) is the moment the prize is taken.
// - S-093b, a Hollow's second stage (dungeons.md R15; the rules in js/dungeon-puzzle.js):
//   - the reliquary over its prize: four roots that close over the pedestal, and fold back like a flower in CAGE_T s (chime_up) once its condition has held; for good
//     (state.stage), until the prize is taken and all of it goes. Shut, it answers Use with its `say`, and game.prizeShut() keeps the prize from Pip (js/hollow-mod.js,
//     js/collect-mod.js). What it waits for sends it a vein, as it does to a bridge.
//   - a wave with a `when` begins once that holds; its blocks are free until then. `lamp`: its ghosts are solid in lamplight only, in a room that is not dark too.
//   - a live bridge that `stays: 'across'` is up for good from the moment Pip is beyond it.
// - S-077, for every dungeon (the data's fields: js/realms/dungeon-compile.js):
//   - deep water `~` is drawn (js/dungeon-water.js), and lets go of Pip sooner than a pit (WATER_BELOW). A room's `back` is where he comes out.
//   - a room's `bright`: once its condition holds the room is dark no more, for good, for Pip, his Lantern and the ghosts alike (dark(i)).
//   - a `g` with `near`: the lit Lantern within HATCH_LIGHT m opens it, as it does a hatch. `name`: its prompt's own name.
//   - an 'item' lies there until Pip picks it up (Pick up · its name): his for good (open[ent]), held up, in the save at once.
//   - `litFlag` in the data: that flag counts the wall-lanterns Pip has lit (a quest's "n of 4"), written before the lantern's EV.PUZZLE.
//   - a bridge's `piece` (stones that come up all at once) and `rise` (s).
// - G.debug.dungeon: info(), fall() (drop Pip into the nearest pit tile), roomDark(v) (force the darkness at once; null:
//   the rule's blend); S-052: state(), press(entId, on) (force a plate; null: the rule), open(entId) (a door or a hidden bridge, for good),
//   give('key' | 'bigKey'), warp(roomId); S-052b: waves() (the live waves, the rooms cleared, the doors sealed); S-058:
//   species(id) (every wave enemy spawns as this species; null: the map's); S-053:
//   push(entId, dir) (the real push, 'N' 'E' 'S' 'W' → did it move), hit(entId) (a hit on a switch → on, or null while it
//   cools down); S-057: kindle(entId) (Use on a lantern, a glowbud door or a hatch, from anywhere → did it light or open); S-060b:
//   stair(entId) (Use on a stair, from anywhere → does it take him), solve(id, { from, to, steps, step }) (js/debug/dungeon-solve.js: plays the
//   solution, or `steps`, by the game's own rules and compares it with the solver's after each).
// - S-061a: the doors of a boss's hall (W.arenas, js/boss/arena.js) are sealed by the same vines while its fight runs (bossSeal):
//   the way in, and any other that stands open. js/fight.js raises and drops them (vines[id].target), as it does home's rings.
// R3 (dizzy at the entrance) is js/combat.js wakeSpot's.
import * as THREE from 'three';
import { echo, sfx } from './core.js';
import { EV } from './events.js';
import { t as text } from './text/index.js';
import { CELL_PIT, CELL_DEEP, TILE, STEP, FLOOR, WALL, DOOR, pushFrom, condIds, doorOpen, now } from './realms/dungeon-compile.js';
import { INTERIOR, wallMount, propRot } from './realms/recipes/dungeon.js';
import { STAIRS } from './realms/recipes/interior.js';
import { standable } from './realms/place.js';
import { drawRooms } from './terrain.js';
import { InteriorKit, KIT, layoutDungeon } from './props-interior.js';
import { Drips } from './dungeon-drips.js';
import { Pond } from './dungeon-water.js';
import { RootLights } from './dungeon-roots.js';
import './props-interior-home.js';   // S-054: the house furniture, for the home interiors
import './props-grotto.js';   // S-077: Puddle's Grotto's
import { addPaintedPart, hasPart } from './props.js';
import { CAGE, LID_TIP } from './props-dungeon.js';   // S-060: the dungeons' own pieces
import { TOD_EDGES } from './cond.js';
import { portalState } from './portals.js';
import { dstate, mark, isOpen, forGood, query, doorWants, bridgeUp, staysOpen, keyShown, plateDown, snapshot, KEY_REACH, DOOR_NEAR, wavePlan, doorSealed, canSeal, clearMet, WAVE_ALIVE,
  flipped, flipNow, hatchWants, barred, toggle, blockEnts, blockTiles, cellOf, saveBlock, dropBlocks, pushTarget, doorTakesBlock, leanDir, holdsOn, onPlate, wayOut, BLOCK_HALF, PUSH_T, solvedHollow, setRest, restOf, cageOpen, openCage, waveBegins } from './dungeon-puzzle.js';
import { dungeonItemBuilt } from './models.js';
import { Enemy, Pickup } from './entities.js';
import { ENEMY } from './data.js';
import { GB, toonMat, sharedOutline, meshWithOutline } from './toon.js';
import * as items from './items.js';
import { GATES } from './gates.js';
import { registerHintSource } from './hints.js';
import { has as hasAbility } from './abilities.js';
import { dungeonHint } from './dungeon-hints.js';

const SAFE_EVERY = 0.5, FALL_BELOW = 1.5, WATER_BELOW = 0.65, FADE = 0.4;   // (S-077: up to his chest in the water)
/** a hop let go of sooner than this (s) is a tap: from before the edge it does not carry a tile (a full one does) */
const TAP_T = 0.2;
/** S-052: door leaves (piece, height m, seconds to open), plates, chests */
const LEAF = { D: ['door_leaf', 2.5, 0.6], L: ['door_locked', 2.5, 0.6], B: ['door_boss', 3.0, 1.2], g: [null, 2.6, 0.8] };   // (g: kit.poseBud)
/** S-057: the body of a shut bud (half its depth, m); Kindle's reach to a lantern and to a glowbud door, less the
 *  targeting's own rangeAdd (0.6: 2 m and 3 m); a lit lantern's and a torch's light on a ghost */
const BUD_HALF = 0.8, KINDLE_R = { l: 1.4, g: 2.4 }, LAMP_R = 4;
const PLATE_SINK = 0.08, PLATE_LIT = 0xffe7a0, CHEST_DONE = 0x8c8378;
/** the chest glyphs → the openChest kind ('gems' and 'heart' take the shipped rewards) */
const CHEST = { c: 'gems', '&': 'map', '%': 'chime', K: 'rootkey', $: 'treasure', H: 'heart' };
/** S-052b: the item-get portraits (icons_items row 4; js/hud/icons.js CELL_GLYPH their glyphs under ?noassets) */
export const PORTRAIT = { key: 'icons_items:key_small', map: 'icons_items:map_dungeon', chime: 'icons_items:compass', rootkey: 'icons_items:key_boss' };
/** the vines' rise rate (the fight's: js/fight.js updateFight) */
const VINE_RATE = 4;
/** S-053: a switch's cooldown, a block's slide, its fade out (and in again), a lever's swing (there, then back), a vein (s) */
const SWITCH_CD = 0.5, SLIDE_T = 0.3, BLOCK_FADE = 0.3, LEVER_T = 0.3, VEIN_T = 0.6, LEVER_SWING = -0.9;
/** S-060: a hidden bridge's rise (s) */
const BRIDGE_T = 1.0;
/** S-093b: a reliquary's opening (s) */
const CAGE_T = 1.0;
/** S-060b: a stair's fade and a lid's opening (s), how near the raised Lantern opens a hatch that wants its light (m), the flip's rumble (s) and
 *  how far its wheel turns (rad), the colour of a lantern without oil, how long the line about a changed room stays (s) */
const STAIR_FADE = 0.35, LID_T = 0.6, HATCH_LIGHT = 3, FLIP_T = 1.5, FLIP_TURN = Math.PI * 3, DRY = 0x59606e, CUE_LIFE = 5;
/** how far toward the room's middle, off the middle of its landing tile, a stair sets him down (m, each way) */
const CLEAR_OF = 0.5;
/** S-073: how much of a Hollow's veins its dark may take (js/sky.js FOG_CAP) */
const VEIN_FOG = '0.250';
/** S-077: a thing to pick up glints every so often (s) for whoever is within (m) */
const GLINT_T = 0.8, GLINT_R = 10;
const BLOCK_H = 1.9, STONE_DUST = 0xcfc6b8;
/** S-075b: the treads heard on a house's stair, and the time between them (s) */
const TREADS = 4, TREAD_T = 0.16;
/** S-073: a light over a hidden bridge, from its planks (layoutDungeon's bridge_root, in the order they rise) and the root ends on its banks
 *  (bridge_stub): the buds at the near bank's ends, a line down the middle of the deck, the buds of the far bank, in that order in one
 *  geometry, so a growing draw range lights them one after the other. (Its edges are out of sight behind the root ends from the way in) */
function bridgeLight(planks, stubs) {
  const b = new GB(), N = 4, o = { glow: 0.45, outline: false }, line = [];
  planks.forEach((p, i) => {
    const s = Math.sin(p.rot || 0), c = Math.cos(p.rot || 0), a = planks[i - 1] || p, z = planks[i + 1] || p, dir = (z.x - a.x) * s + (z.z - a.z) * c < 0 ? -1 : 1;
    const at = (k) => { const l = dir * (2 * k / N - 1) * (TILE / 2); return [p.x + l * s, p.y + 0.06, p.z + l * c]; };
    for (let k = 0; k < N; k++) line.push([at(k), at(k + 1)]);
  });
  const far = (q) => Math.hypot(q.x - line[0][0][0], q.z - line[0][0][2]), [near, ...rest] = [...stubs].sort((p, q) => far(p) - far(q));
  const buds = (q) => {
    const s = Math.sin(q.rot), c = Math.cos(q.rot);
    for (const x of [-0.6, 0.6]) {
      const at = [q.x + x * c + 0.28 * s, q.y + 0.32, q.z - x * s + 0.28 * c];
      if (!addPaintedPart(b, 'int_bridge_bud', new THREE.Matrix4().makeRotationY(q.rot + x).setPosition(...at))) b.ico(0.11, KIT.lit, { x: at[0], y: at[1], z: at[2], ...o });
    }
  };
  if (near) buds(near);
  if (hasPart('int_bridge_bud')) for (let i = 0; i < planks.length; i++) {   // over the grown bridge: one thread of light that wanders from rung to rung, the same at both ends of a tile
    const [q] = line[N * i], z = line[N * i + N - 1][1], dx = z[0] - q[0], dz = z[2] - q[2], pts = [];
    for (let k = 0; k <= 10; k++) { const u = k / 10, w = 0.045 * Math.sin(u * Math.PI * 2); pts.push([q[0] + dx * u + dz * w, planks[i].y + 0.035, q[2] + dz * u - dx * w]); }
    b.tube(pts, 0.045, KIT.lit, { tseg: 14, rs: 6, ...o });
  } else for (const pts of line) b.tube(pts, 0.05, KIT.lit, { tseg: 1, rs: 5, ...o });
  rest.forEach(buds);
  return b.build().geo;
}
/** the id of the room block b stands in now */
const roomOfBlock = (W, b) => { const r = W.dungeon.tiles.room[b.t]; return r >= 0 ? W.dungeon.rooms[r].id : b.e.room; };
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
  if (P.floor != null && y >= -1) return out.setHex(P.floor);   // S-054: a home's boards, no bands
  bandColour(P, y, out);
  return y < -1 ? out : out.lerp(_w.setRGB(1, 1, 1), 0.55);
}

/** the triangles of index `idx` that do not lie wholly over one of the 2 m tiles centred at `holes` ({ x, z }), or null when
 *  none does (S-056a: a stair well under a house's floor). pos: the chunk's world positions */
export function cutFloor(idx, pos, holes) {
  const over = (v, h) => Math.abs(pos.getX(v) - h.x) < TILE / 2 + 0.01 && Math.abs(pos.getZ(v) - h.z) < TILE / 2 + 0.01, out = [];
  for (let i = 0; i + 2 < idx.count; i += 3) {
    const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
    if (!holes.some((h) => over(a, h) && over(b, h) && over(c, h))) out.push(a, b, c);
  }
  return out.length < idx.count ? new THREE.BufferAttribute(new Uint16Array(out), 1) : null;
}

export default {
  name: 'dungeon',
  game: null,
  attach(game) {
    this.game = game;
    game.roomDark = 0;
    game.darkRoom = false;
    game.roomLit = (x, z) => { const W = this.W; if (!W || game.world !== W) return false; const i = W.roomAt(x, z); return i >= 0 && !this.dark(i); };
    this.recast = null;         // G.debug.dungeon.species(id): every wave enemy spawns as this species, null = the map's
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
      species: (id = null) => (this.recast = id && ENEMY[id] ? id : null),
      push: (id, dir) => this.debugPush(id, dir),
      hit: (id) => { const w = this.pz && this.pz.switches.find((x) => x.e.id === id); return w ? this.hitSwitch(w) : null; },
      kindle: (id) => { const o = this.pz && (this.pz.kindles.find((x) => x.ent.id === id) || this.pz.ways.find((w) => w.e.id === id && w.kindle)?.kindle); return o && !o.off && game.kindle ? game.kindle(o) : null; },
      stair: (id) => { const w = this.pz && this.pz.ways.find((x) => x.e.id === id); return w ? this.climb(w) : null; },
      solve: async (id, o = {}) => (await import('./debug/dungeon-solve.js')).playSolution(game, this, id, o),
    });
    game.events.on(EV.HIT, (p) => { if (p && p.kind === 'switch') this.hitSwitch(p.target); });
    registerHintSource((S, ctx) => dungeonHint(S, { room: this.room >= 0 && this.W ? this.W.dungeon.rooms[this.room].id : null, ...ctx }));
    game.rootLight = (piece, s) => !!(this.view && this.view.roots) && this.view.roots.run(piece, s);   // S-067: Wenna's light along a root (js/cutscenes.js)
    game.dungeonUse = (o) => this.use(o);   // interact.js: Use on a locked or boss door
    game.dungeonPress = (id, on = true) => this.press(id, on);   // S-060: a boss holds a pit-plate down (true), or lets it up (null)
    game.prizeShut = () => !!this.pz && game.world === this.W && this.pz.cages.some((q) => q.k < 1);   // S-093b
    game.settleHollow = () => this.settle();   // S-073: js/hollow-mod.js, as the prize is taken
    this.onWorld(game.world);
  },
  onTitle() { this.treads = 0; this.echo(null); this.game.roomDark = 0; this.game.darkRoom = false; this.fading = false; },
  /** a session start (a new game, a Continue): the doors and keys show the save at once, no slide */
  onSession() { if (this.pz) this.pz.snap = true; },

  /** a new world: the old dungeon view out and freed; a dungeon's built */
  onWorld(W) {
    const g = this.game;
    this.dispose();
    this.echo(null);
    g.roomDark = 0; g.darkRoom = false;
    this.W = W && W.dungeon ? W : null;
    this.room = this.outOf = -1; this.safe = null; this.safeT = 0; this.fading = false; this.treads = 0; this.cardFor = null;
    this.pz = null;
    g.switches = null;
    if (!this.W) return;
    this.view = this.build(W);
    this.pz = this.buildPuzzle(W);
    g.switches = this.pz.switches;
    this.view.vines = this.buildVines(W);
    this.view.veins = this.buildVeins(W);
    const roots = (W.dungeon.dress && W.dungeon.dress.roots) || [];   // S-067
    if (roots.length) this.view.roots = new RootLights(g.scene, roots, this.view.veinMat || (this.view.veinMat = toonMat({ glow: true, nightGlow: false, glowBase: 1 })));
    // R1: the name card on the first entry only (no room of this dungeon visited yet), once the swap has faded in
    const S = g.S, pre = W.realm + ':', c0 = W.dungeon;
    if (S && c0.kind !== 'hollow' && !Object.keys(S.visited || {}).some((k) => String(k).startsWith(pre))) {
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
    const kit = new InteriorKit(P, { wall: pal.wall ?? data.wall, floor: pal.floor ?? data.floor, card: data.shell && data.shell.card, wash: pal.wash });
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
      const idx = geo.index, cut = W.holes && W.holes.length ? cutFloor(idx, pos, W.holes) : null;   // (the index list is every chunk's: a hole gets its own)
      if (cut) geo.setIndex(cut);
      chunks.push([m, m.material, geo.attributes.uv || null, cut ? idx : null]);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      m.material = floorMat;
    }
    const layout = layoutDungeon(W);
    g.scene.add(kit.build(layout));
    const drips = W.dungeon.dress.drips ? new Drips(W) : null;   // S-062
    if (drips) g.scene.add(drips.root);
    const pond = Pond.of(W);   // S-077
    if (pond) g.scene.add(pond.root);
    return { kit, floorMat, chunks, layout, lid: new Map(), drips, pond };
  },
  /** S-077: is room `i` dark now? One with a `bright` only until that has held */
  dark(i) {
    const R = this.W.dungeon.rooms[i], S = this.game.S;
    return !!R.dark && !(R.bright != null && S && this.pz && doorOpen(R.bright, query(dstate(S, this.W.realm), S, null)));
  },
  /** S-059: the echo of the room Pip is in ([s, dB]), or null */
  echo(e) {
    if ((this.echoing || null) === (e || null)) return;
    this.echoing = e || null;
    echo(this.echoing);
  },
  /** the kit's group: the realm swap's warm-up compiles and uploads it with the new view (no first-sight hitch) */
  warmRoots() {
    if (!this.view) return [];
    return [this.view.kit.root, ...(this.view.drips ? [this.view.drips.root] : []), ...(this.view.pond ? [this.view.pond.root] : []), ...[...this.view.vines.values()].map((x) => x.g), ...this.view.veins.map((v) => v.mesh), ...(this.view.roots ? this.view.roots.meshes : []), ...this.warmWaves()];
  },
  /** S-052b: one stand-in of each wave species this dungeon spawns, and a gem (hearts share its material), at its entry,
   *  for the swap's warm-up to draw under the dungeon's lights (the boot's warm actors were lit as home is); the next step
   *  removes them with their materials kept (wp7-perf keepPrograms, as main.js does for its own), so the first wave and the
   *  first drop compile nothing. Once per realm and species a page */
  warmWaves() {
    const W = this.W;
    if (!W) return [];
    const sp = W.spawns.entry, out = [];
    const warm = (id, make) => {
      const k = W.realm + ':' + id;
      if (WARMED.has(k)) return;
      WARMED.add(k);
      try { const e = make(); this.warmActors.push(e); out.push(e.root); } catch (err) { /* it compiles at first sight */ }
    };
    for (const list of Object.values(W.dungeon.waves || {})) for (const w of list) {
      const id = this.recast || w.species;
      if (ENEMY[id]) warm(id, () => new Enemy(id, sp.x, sp.z));
    }
    warm('gem', () => new Pickup('gem', sp.x, sp.z));
    for (const b of Object.values(this.game.bosses)) if (b.mod.warm) warm(b.id, () => b.mod.warm(b));   // S-061a: what first appears in its fight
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
    // (S-060: a World is kept while Pip is away, and the next view of it draws the pit under each hidden bridge)
    if (this.W && this.W._puzzle) for (const b of this.W._puzzle.bridges) this.W.setBridge(b.e, false);
    if (!v) return;
    for (const x of (v.vines || new Map()).values()) {
      if (x.g.parent) x.g.parent.remove(x.g);
      x.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    if (v.vineMat) v.vineMat.dispose();
    for (const n of v.veins || []) { if (n.mesh.parent) n.mesh.parent.remove(n.mesh); n.mesh.geometry.dispose(); }
    if (v.roots) v.roots.dispose();
    if (v.veinMat) v.veinMat.dispose();
    // the chunks get their own material and uvs back (a terrain the swap already disposed keeps no reference to ours)
    for (const [m, mat, uv, idx] of v.chunks) {
      if (m.material !== v.floorMat) continue;
      m.material = mat;
      if (idx && m.geometry.index) m.geometry.setIndex(idx);
      if (uv) m.geometry.setAttribute('uv', uv); else m.geometry.deleteAttribute('uv');
    }
    v.kit.dispose();
    if (v.drips) v.drips.dispose();
    if (v.pond) v.pond.dispose();
    this.view = null;
  },

  /** remember tile (x, z)'s centre as the last safe spot (R4) */
  remember(x, z) {
    const W = this.W, t = W.tileAt(x, z), T = W.dungeon.tiles;
    if (t < 0) return;
    const cx = (t % T.w) * TILE + 1 - W.half, cz = Math.floor(t / T.w) * TILE + 1 - W.half;
    this.safe = standable(W, cx, cz) ? { x: cx, z: cz, y: T.y[t] } : { x, z, y: T.y[t] };
  },

  /** S-053, before Pip moves: a block he was put down inside of since the last step (he woke at the entrance with a block
   *  on its tile) is not solid until he has walked out (blocks()), instead of shoving him aside */
  beforeStep() {
    const P = this.pz;
    if (!P || this.game.world !== this.W) return;
    const p = this.game.player.pos;
    for (const b of P.blocks) {
      if (b.solid && !b.mode && Math.abs(p.x - b.x) < BLOCK_HALF && Math.abs(p.z - b.z) < BLOCK_HALF) b.solid = b.col.active = false;
    }
  },
  afterCamera() {
    if (this.view) this.view.kit.cullLamps(this.game.frustum, this.game.camera.position, this.W.dungeon.walls);
  },
  afterStep(dt) {
    const g = this.game, W = this.W;
    if (this.warmActors.length) this.dropWarm();
    if (this.view) {
      const at = W && this.room >= 0 ? W.dungeon.rooms[this.room].id : null;
      this.view.kit.update(dt, at);
      if (this.view.drips) this.view.drips.update(dt, at, g.camera.position);
      if (this.view.roots) this.view.roots.step(dt);
      if (this.view.pond) this.view.pond.update(dt, g);
      const h = ((g.realmTod ?? (g.S ? g.S.tod : 0.5)) * 24) % 24;
      this.view.kit.setNight(h >= TOD_EDGES.night || h < TOD_EDGES.dawn);   // S-054: a home's windows, by the clock
    }
    this.lids();
    if (!W || g.world !== W || !g.S) return;
    const pl = g.player, p = pl.pos;
    // dark rooms: the room under Pip (a door or a wall keeps the last one), the blend toward its darkness over 0.6 s
    const r = W.roomAt(p.x, p.z);
    if (r >= 0) this.room = r;
    if (this.room !== this.outOf) {   // S-060: the compass knows the way out of the room he is in (js/hud/nav.js)
      this.outOf = this.room;
      const e = this.room >= 0 && ['dungeon', 'cave', 'hollow'].includes(W.data.kind) ? wayOut(W.dungeon, this.room) : null;
      W.wayOut = e && { x: e.x, z: e.z };
    }
    g.darkRoom = this.room >= 0 && this.dark(this.room);
    // (a scene watched again from another room: the darkness of the room on the picture)
    const stage = g.cutscene && g.cutscene.stage ? W.roomAt(g.cutscene.stage.x, g.cutscene.stage.z) : -1, want = (stage >= 0 ? this.dark(stage) : g.darkRoom) ? 1 : 0;
    this.echo((this.room >= 0 && g.state === 'play' && W.dungeon.rooms[this.room].echo) || null);
    const step = dt / INTERIOR.blend;
    if (this.force != null) g.roomDark = this.force;   // G.debug.dungeon.roomDark(v): at once
    else g.roomDark = want > g.roomDark ? Math.min(want, g.roomDark + step) : Math.max(want, g.roomDark - step);
    this.puzzle(dt);
    if (this.treads > 0 && (this.treadT -= dt) <= 0) { this.treads--; this.treadT = TREAD_T; sfx('step_wood', { vol: 0.8 }); }
    if (this.fading || !g.playing || pl.state === 'dizzy') return;   // a dizzy respawn wins over the pit rule
    // R4: the last safe tile, every 0.5 s while grounded on a tile that is not a pit or deep water
    const kind = W.cellKind(p.x, p.z), pit = kind === CELL_PIT || kind === CELL_DEEP;
    if (pl.grounded && !pit && W.walkable(p.x, p.z) && !this.onLive(p)) {
      this.safeT += dt;
      if (this.safeT >= SAFE_EVERY) { this.safeT = 0; this.remember(p.x, p.z); }
    }
    // (or standing in it: the rim of a pit block slopes down its first metre, and Pip may land there)
    if (pit && this.safe && (p.y < this.safe.y - (kind === CELL_DEEP ? WATER_BELOW : FALL_BELOW) || (pl.grounded && p.y < this.safe.y - STEP))) this.fall(kind);
  },

  /** S-056a: a house's stair to another realm wears its lid while its portal is not offered (its realm not built, or its
   *  need unmet): no open stair Pip cannot take */
  lids() {
    const g = this.game, W = this.W;
    if (!this.view || !W || !W.holes || !g.S) return;
    let ctx = null;
    for (const p of W.portals) {
      if (!p.ent) continue;
      const on = portalState(p, g.S, ctx || (ctx = g.talkCtx())) === 'hidden';
      if (this.view.lid.get(p.ent) === on) continue;
      this.view.lid.set(p.ent, on);
      this.view.kit.pose(p.ent, ['nook_lid'], { s: on ? 1 : 0.001 });
    }
  },

  // ------------------------------------------------------------------ S-052: the puzzle entities
  /** the puzzle records of dungeon World W: each door (its body collider and, for `L` / `B`, its Use record), small
   *  key, plate and chest (a W.interact chest for the shipped openChest). They live on the World (W._puzzle), so a World
   *  entered again (a cached one) adds no second collider or record. → this visit's state (forced plates, the rooms
   *  whose waves are cleared: S-052b) */
  buildPuzzle(W) {
    const c = W.dungeon, T = c.tiles, id = W.realm;
    if (!W._puzzle) {
      const doors = [], keys = [], plates = [], chests = [], switches = [], levers = [], lanterns = [], kindles = [], bridges = [], ways = [], things = [], cages = [];
      for (const e of Object.values(c.ents)) {
        if (LEAF[e.glyph]) {
          // the leaf spans the passage: across x when the walls run east and west of the door tile, else across z
          const alongZ = T.cls[e.t - 1] === WALL || T.cls[e.t + 1] === WALL, h = LEAF[e.glyph][1];
          const deep = e.glyph === 'g' ? BUD_HALF : 0.3, hx = alongZ ? TILE / 2 : deep, hz = alongZ ? deep : TILE / 2, r = Math.hypot(hx, hz);
          const col = W.addDynamicCollider({ kind: 'ddoor', id: e.id, shape: 'obb', x: e.x, z: e.z, hx, hz, rot: 0, r, y0: e.y - 0.1, y1: e.y + h + 0.3,
            camTop: e.y + h + 0.3, rEye: r, fixed: true });
          // (a `D` has a Use record only while shut and with a line of its own to say: `say`, a text id)
          const how = { L: 'lock', B: 'bigdoor', D: e.say ? 'shutdoor' : null }[e.glyph];
          const use = e.glyph === 'g' ? this.kindleSpot(W, kindles, e, e.x, e.z, [0.6, 2.2, 0.95], e.name || GATES.glowbud_door.name, GATES.glowbud_door.no)
            : how && W.addInteract(how, e.x, e.z, { y: e.y, r: 1.6, h: h + 0.2, ent: e, dng: true, off: false, say: e.say });
          const beside = [...new Set([e.room, ...[e.t - T.w, e.t + 1, e.t + T.w, e.t - 1].map((u) => T.room[u]).filter((r) => r >= 0).map((r) => c.rooms[r].id)])];
          doors.push({ e, col, use, beside, alongZ, seals: canSeal(e, c, beside), hall: Object.values(W.arenas || {}).find((a) => beside.includes(a.room)) || null, k: 0, open: false, sealed: false, posed: -1 });
        } else if (e.glyph === 'l') {
          // the glass hangs 0.5 m out from the wall, 1.97 m up; a level look finds it too
          const m = wallMount(c, e), use = this.kindleSpot(W, kindles, e, m.x + m.dx * 0.5, m.z + m.dz * 0.5, [0.8, 2.0, 0.5], 'ui.kindle.name', 'ui.kindle.no');
          lanterns.push({ e, use, lit: null, src: null, glass: { x: use.x, y: e.y + 1.97, z: use.z }, lamp: { id: e.id, x: m.x, y: e.y, z: m.z, rot: Math.atan2(-m.dz, m.dx), lamp: e.y + 2 } });
          use.fx = lanterns.at(-1).glass;
        } else if (e.glyph === '^' && e.kind !== 'stair') {
          const w = { e, beside: [e.room], open: null, k: 0, posed: -1, to: e.sealed ? null : c.ents[e.pair] };
          // low in the floor, or as tall as its steps: a level look finds it too (S-075b: a house's by its piece)
          w.house = STAIRS[e.piece] || null;
          w.use = W.addInteract('stair', e.x, e.z, { y: e.y, ...(w.house ? { r: 1.9, h: 1.4, tall: w.house.tall } : { r: 1.7, h: e.up ? 2 : 1, tall: [0.1, 1.6, 0.9] }), ent: e, dng: true, way: w, off: false, verb: 'Look', name: '' });
          if (!e.sealed && [e, e.after].some((x) => x && x.lanternOnly)) w.kindle = { ent: e, no: e.say || 'dg.hatch.shut', fx: { x: e.x, y: e.y + 0.5, z: e.z }, light: () => this.kindled(e) };
          ways.push(w);
        } else if (e.reliquary) {   // S-093b
          const q = { e, beside: [e.room], open: null, k: 0, posed: -1 };
          q.use = W.addInteract('look', e.x, e.z, { y: e.y, r: 1.5, h: 2, tall: [0.6, 1.7, 0.5], off: false, name: 'dg.hollow.cage.name', say: e.reliquary.say || 'dg.hollow.cage' });
          cages.push(q);
        } else if (e.kind === 'bridge') bridges.push({ e, beside: [e.room], up: false, k: 0, posed: -1 });
        else if (e.kind === 'item') {   // S-077
          const q = { e, taken: null };
          q.use = W.addInteract('item', e.x, e.z, { y: e.y, r: 1.4, h: 0.6, tall: [0, 1, 0.45], ent: e, dng: true, pick: q, off: false, name: items.item(e.item).name });
          things.push(q);
        } else if (e.glyph === 'k') keys.push({ e, beside: [e.room], shown: null });
        else if (e.glyph === 'p' || e.glyph === 'P') plates.push({ e, down: false, posed: null });
        else if (e.glyph === 's') {
          // solid: its camera-only box (the recipe's dsolid), which the sword's line of sight ignores
          const solid = W.colliders.find((q) => q.kind === 'dsolid' && q.x === e.x && q.z === e.z) || null;
          const w = { e, x: e.x, y: e.y, z: e.z, solid, lastSwing: -1, cd: 0, posed: null, use: null };
          if (e.flip) w.use = W.addInteract('stair', e.x, e.z, { y: e.y, r: 1.6, h: 1.3, tall: [0.2, 1.3, 0.6], ent: e, dng: true, turn: w, off: false, verb: 'Use', name: text(e.name || 'dg.flip.name') });
          switches.push(w);
        } else if (e.glyph === 'r') {
          const r = { e, t: 0, posed: 0 };
          W.addInteract('lever', e.x, e.z, { y: e.y, r: 1.6, h: 1.3, ent: e, dng: true, lever: r });
          levers.push(r);
        } else if (e.glyph === '?' && e.say) {
          // its board hangs 1.85 m up: a level look finds it, from its front
          W.addInteract('sign', e.x, e.z, { y: e.y, r: 1.8, h: 2.3, tall: [1.1, 2.1, 0.45], rot: propRot(c, e), lines: [text(e.say)], dng: true });
        } else if (CHEST[e.glyph]) {
          const rot = propRot(c, e);   // (faced like the kit's model: js/props-interior.js layoutDungeon)
          let kind = CHEST[e.glyph];
          if (kind === 'treasure' && !items.item(e.item)) kind = 'gems';   // a `$` naming no known item: its gems
          const ch = { id: id + ':' + e.id, x: e.x, z: e.z, y: e.y, rot, kind, amount: e.gems ?? 40, ent: e, dng: true, posed: null };
          ch.setOpen = () => this.poseChest(ch, true);
          if (kind !== 'gems' && kind !== 'heart') ch.reward = () => this.reward(ch);
          W.addInteract('chest', e.x, e.z, { y: e.y, chest: ch, r: 1.7, h: 1.2, dng: true });
          chests.push(ch);
        }
      }
      // S-053: the blocks in the solver's order. t: the block's tile (its new one from the start of a push); x, z: where it
      // is now; mode: 'slide' | 'out' | 'in' | null; k: the slide 0-1; s: its size 0-1 (the lever's fade); solid: its
      // collider is in (not while Pip stands where it appears); saved: the save's entry it was last placed from
      const blockList = blockEnts(c), r = Math.hypot(BLOCK_HALF, BLOCK_HALF);
      const blocks = blockList.map((e, i) => ({ e, i, t: e.t, x: e.x, z: e.z, fx: e.x, fz: e.z, mode: null, k: 1, s: 1, solid: true, saved: undefined, px: e.x, pz: e.z, ps: 1,
        col: W.addDynamicCollider({ kind: 'dblock', id: e.id, shape: 'obb', x: e.x, z: e.z, hx: BLOCK_HALF, hz: BLOCK_HALF, rot: 0, r, y0: e.y - 0.1, y1: e.y + BLOCK_H,
          camTop: e.y + BLOCK_H, rEye: r, fixed: true }) }));
      const doorEnts = new Map(Object.values(c.ents).filter((e) => T.cls[e.t] === DOOR).map((e) => [e.t, e]));
      W._puzzle = { doors, keys, plates, chests, switches, levers, lanterns, kindles, bridges, ways, things, cages, blocks, blockList, doorEnts, plateBy: new Map(plates.map((q) => [q.e.id, q])) };
    }
    const P = W._puzzle;
    for (const d of P.doors) { d.k = 0; d.open = false; d.sealed = false; d.posed = -1; d.hummed = false; d.bar = null; }
    for (const l of P.lanterns) l.lit = l.src = l.dry = null;
    for (const w of P.ways) { w.open = null; w.k = 0; w.posed = -1; w.use.name = ''; }
    for (const q of P.plates) { q.down = false; q.posed = null; }
    for (const b of P.bridges) { b.up = false; b.k = 0; b.posed = -1; }
    for (const k of P.keys) k.shown = null;
    for (const q of P.cages) { q.open = null; q.k = 0; q.posed = -1; }
    for (const q of P.things) q.taken = null;
    for (const ch of P.chests) ch.posed = null;
    for (const w of P.switches) { w.cd = 0; w.posed = null; w.lastSwing = -1; }
    for (const r of P.levers) { r.t = 0; r.posed = 0; }
    for (const b of P.blocks) { b.px = b.e.x; b.pz = b.e.z; b.ps = 1; }   // (a new kit: drawn at their start tiles)
    if (c.kind === 'hollow') setRest(id, restOf(c));   // S-073: how it is from now on if it is solved
    // S-052b: this visit's waves (room id → { plan, wave, queue, alive }) and the rooms they cleared
    return { ...P, forced: new Map(), cleared: new Set(), waves: new Map(), lean: { b: null, dir: null, t: 0, told: false, rest: null }, snap: true, flipT: 0 };
  },
  /** S-057: a thing Pip kindles with the Lantern (js/tools/lantern.js game.kindle): the interactable of lantern or glowbud
   *  door entity e, aimed at anywhere from `tall[0]` to `tall[1]` m up over (x, z), tall[2] m round. name / no: text ids */
  kindleSpot(W, list, e, x, z, tall, name, no) {
    const o = W.addInteract('kindle', x, z, { y: e.y, r: KINDLE_R[e.glyph], h: 2.7, tall, ent: e, dng: true, off: false, name, no, fx: { x, y: e.y + 1.2, z } });
    o.light = () => this.kindled(e);
    list.push(o);
    return o;
  },
  /** S-057: Kindle on lantern or glowbud door e: lit (open) for good, saved at once → true when it was not */
  kindled(e) {
    const g = this.game, x = now(e, flipped(dstate(g.S, this.W && this.W.realm)));
    if (!this.pz || !g.S || x.dry || x.lampsOnly || !mark(g.S, this.W.realm, e.glyph === 'l' ? 'lit' : 'open', e.id)) return false;
    this.countLit();
    if (e.glyph === 'l') this.emit(e.id, true);   // (a door's change is puzzle()'s to tell)
    g.save(true);
    return true;
  },
  /** S-077: the data's `litFlag`: how many of the dungeon's wall-lanterns the save has lit (never fewer than it said) */
  countLit() {
    const S = this.game.S, k = this.W.data.litFlag, D = k && dstate(S, this.W.realm);
    if (!D) return;
    const n = this.pz.lanterns.filter((l) => D.lit && D.lit[l.e.id] === true).length;
    if (n > ((S.flags && S.flags[k]) || 0)) (S.flags = S.flags || {})[k] = n;
  },
  /** S-077: Use on a thing that lies there: his for good, in the save, and held up → is it his now? */
  pick(q) {
    const g = this.game, S = g.S, e = q.e;
    if (!mark(S, this.W.realm, 'open', e.id)) return false;
    items.give(S, e.item);
    this.emit(e.id, true);
    sfx('fanfare');
    g.itemGetFor(e.item);   // (its EV.ITEM_GET moves the quest on)
    g.save(true);
    return true;
  },
  /** S-060, each step: every hidden bridge as the save and its condition have it. snap: there at once (a Continue), no rise.
   *  S-073: a live one is never marked open, and sinks as it rose once its condition no longer holds */
  bridges(dt, D, live, snap) {
    const g = this.game, P = this.pz, W = this.W, S = g.S, kit = this.view && this.view.kit;
    const here = W.tileAt(g.player.pos.x, g.player.pos.z);
    for (const b of P.bridges) {
      if (b.e.beyond && b.k === 1 && b.e.beyond.has(here) && mark(S, W.realm, 'open', b.e.id)) { D = dstate(S, W.realm); if (!snap) g.save(true); }   // S-093b
      const e = b.e, up = bridgeUp(e, D, query(D, S, live, b)), fresh = e.live ? up !== b.up : up && mark(S, W.realm, 'open', e.id);
      if (fresh && !snap) {
        D = dstate(S, W.realm);
        sfx(up ? 'bridge_rise' : 'creak', { x: e.x, y: e.y, z: e.z });
        this.emit(e.id, up);
        if (!e.live) g.save(true);
      }
      b.up = up;
      b.k = snap ? (up ? 1 : 0) : up ? Math.min(1, b.k + dt / (e.rise || BRIDGE_T)) : e.live ? Math.max(0, b.k - dt / (e.rise || BRIDGE_T)) : 0;
      if (b.posed === b.k) continue;
      b.posed = b.k;
      W.setBridge(e, b.k === 1);
      if (kit) kit.poseBridge(e.id, b.k);
    }
  },
  /** S-093b, each step: the reliquary over the prize as the save and its condition have it */
  cages(dt, D, live, snap) {
    const g = this.game, S = g.S, kit = this.view && this.view.kit;
    for (const q of this.pz.cages) {
      const e = q.e, fresh = !cageOpen(D) && doorOpen(e.reliquary.when, query(D, S, live, q)) && openCage(S, this.W.realm), open = fresh || cageOpen(D);
      if (fresh && !snap) {
        sfx('chime_up', { x: e.x, y: e.y + 1.2, z: e.z });
        g.fx.sparkle(e.x, e.y + 1.5, e.z, 0xffe9a8, g.calmFx() ? 3 : 14, 0.5);
        this.emit(e.id, true);
        g.save(true);
      }
      q.open = open;
      q.use.off = open;
      q.k = !open ? 0 : snap ? 1 : Math.min(1, q.k + dt / CAGE_T);
      if (!kit || q.posed === q.k) continue;
      q.posed = q.k;
      const k = q.k * q.k * (3 - 2 * q.k);
      kit.pose(e.id, ['reliquary'], { rx: CAGE.tip * k, s: 1 + (CAGE.open - 1) * k, dy: hasPart('int_reliquary') ? CAGE.sink * k : 0 });
    }
  },
  /** S-073: is p on the deck of a live bridge? */
  onLive(p) {
    const P = this.pz, t = this.W.tileAt(p.x, p.z);
    return !!P && P.bridges.some((b) => b.e.live && b.e.tiles.includes(t));
  },
  /** S-073: the Hollow Pip is in is solved: what the save has of it goes, and it rests as it stands (its bridges for good) → the state */
  settle() {
    const S = this.game.S, W = this.W, id = W.realm, D = structuredClone(dstate(S, id) || {});
    D.open = { ...D.open, ...Object.fromEntries(this.pz.bridges.map((b) => [b.e.id, true])) };
    if (this.pz.cages.length) D.state = { ...D.state, stage: 2 };
    if (S.dungeons) delete S.dungeons[id];
    setRest(id, D);
    return D;
  },
  /** S-057, each step: every lantern as the save has it: its look, its place in W.lamps and its light source */
  lanterns(D, snap = false) {
    const g = this.game, P = this.pz, W = this.W, lit = D && D.lit;
    if (!P.torched) { P.torched = true; for (const l of W.lamps) if (W.dungeon.ents[l.id]) this.glowAt(l.id, l.x, l.z); }
    for (const l of P.lanterns) {
      // S-060b: dry, or as it was before the flip while nobody has seen what that did
      const held = this.held(D, l.e, [l.e.room]), dry = !!now(l.e, flipped(D) && !held).dry, on = held && W.dungeon.flip.shut.includes(l.e.id) ? l.lit ?? true : !!lit && lit[l.e.id] === true;
      if (l.dry !== dry) {
        if (l.dry && !snap && g.fx) g.fx.sparkle(l.glass.x, l.glass.y, l.glass.z, 0xffcf7a, 14, 0.35);   // its oil has come
        l.dry = dry; l.use.wont = dry ? 'dg.dry' : null;
        if (l.lit !== null) this.poseLamp(l, on);
      }
      if (l.lit === on) continue;
      if (on && l.lit === false && !snap && this.view) for (const v of this.view.veins) if (v.sw === l) v.t = VEIN_T;   // S-060: toward the bridge that waits for it
      if (!on && l.lit && !snap && g.fx) g.fx.dust(l.glass.x, l.glass.y, l.glass.z, 5, 0x8f8a86);   // out, with a wisp of smoke
      l.lit = l.use.off = on;
      this.poseLamp(l, on);
      const i = W.lamps.indexOf(l.lamp);
      if (on && i < 0) W.lamps.push(l.lamp); else if (!on && i >= 0) W.lamps.splice(i, 1);
      if (on) this.glowAt(l.e.id, l.glass.x, l.glass.z); else if (g.removeLightSource) g.removeLightSource('lamp:' + l.e.id);
    }
  },
  /** lantern l's glass unlit or lit (S-060b: dull while it has no oil) */
  poseLamp(l, on) {
    const kit = this.view && this.view.kit;
    if (!kit) return;
    kit.pose(l.e.id, ['lantern_wall'], { s: on ? 0.001 : 1, color: l.dry ? DRY : 0xffffff });      // (the base name poses both, then the lit one its own way)
    kit.pose(l.e.id, ['lantern_wall:on'], { s: on ? 1 : 0.001, color: 0xffffff });
  },
  /** S-060b: does what the flip did to entity e (beside rooms `beside`) still wait to be seen? In none of its rooms that have a cue has Pip
   *  been since */
  held(D, e, beside) {
    const F = this.W.dungeon.flip;
    if (!F || !flipped(D) || !(F.shut.includes(e.id) || F.then[e.id])) return false;
    const rs = beside.filter((r) => F.cues[r]);
    return rs.length > 0 && !rs.some((r) => D.state['flip:' + r] === true);
  },
  /** S-060b: a hit on the flip w: its mark and what it shuts at once, in one save; the rest is show (flipShow) */
  flip(w) {
    const g = this.game, S = g.S, id = this.W.realm, at = { x: w.x, y: w.y + 0.7, z: w.z };
    if (!flipNow(S, id, this.W.dungeon)) { sfx('tink', at); return null; }   // (it will not turn again)
    this.pz.flipT = FLIP_T;
    this.emit(w.e.id, true);
    sfx('rumble', { ...at, dur: FLIP_T });
    sfx('oil_run', at);
    g.view.shake(0.5);
    g.save(true);
    return true;
  },
  /** S-060b, each step: the flip's rumble and its wheel, then its line; and, as Pip first walks into a room it changed, what it did there */
  flipShow(dt, D) {
    const g = this.game, P = this.pz, F = this.W.dungeon.flip, kit = this.view && this.view.kit;
    if (!F || !flipped(D)) return;
    if (P.flipT > 0) {
      const was = P.flipT, k = 1 - Math.max(0, was - dt) / FLIP_T;
      P.flipT = Math.max(0, was - dt);
      g.view.shake(0.03 * (1 - k * k));   // (against its decay: a long small tremor)
      if (kit) kit.pose(F.ent, ['wick_rim'], { rz: -FLIP_TURN * k * k * (3 - 2 * k) });
      if (P.flipT === 0) P.flipSay = true;
    }
    if (P.flipSay && g.player.state === 'dizzy') P.flipSay = false;
    if (P.flipSay && g.playing) { P.flipSay = false; const say = this.W.dungeon.ents[F.ent].say; if (say) { sfx('talk'); g.ui.say([text(say)], {}); } }
    const R = this.room >= 0 ? this.W.dungeon.rooms[this.room].id : null;
    if (!F.cues[R] || !g.playing || D.state['flip:' + R] === true) return;
    D.state['flip:' + R] = true;
    const c = this.W.dungeon, here = [...F.shut, ...Object.keys(F.then)].map((x) => c.ents[x]).filter((e) => e.room === R && e.glyph === 'l');
    for (const e of here.length ? here.slice(0, 1) : [g.player.pos]) sfx('oil_run', { x: e.x, y: e.y + 1.5, z: e.z });
    g.ui.toast(text(F.cues[R]), CUE_LIFE);
    g.save(true);
  },
  /** S-060b, each step: every stair: open or shut, its lid, its prompt; the raised Lantern near a hatch that wants its light opens it */
  stairs(dt, D, live, snap) {   // (D: the save's own entry, or null in a dungeon never touched: puzzle() has marked its first room by now)
    const g = this.game, P = this.pz, W = this.W, S = g.S, id = W.realm, p = g.player.pos, kit = this.view && this.view.kit;
    for (const w of P.ways) {
      const e = now(w.e, flipped(D));
      if (w.kindle && e.lanternOnly && !isOpen(D, e.id) && g.playing && g.lantern && g.lantern.on && Math.hypot(p.x - e.x, p.z - e.z) < HATCH_LIGHT && Math.abs(p.y - e.y) < 2) this.kindled(w.e);
      const open = hatchWants(w.e, D, query(D, S, live, w));
      if (w.house) { w.open = open; w.use.off = !open; w.use.verb = 'Climb'; w.use.name = text('ui.map.dungeon.stairs'); continue; }   // (S-075b: no lid)
      if (open && e.when != null && forGood(e.when)) mark(S, id, 'open', e.id);
      if (open !== w.open) {
        if (w.open !== null && !snap) {
          if (open) { sfx('door_open', { x: e.x, y: e.y + 0.5, z: e.z }); g.fx.dust(e.x, e.y + 0.1, e.z, 8, STONE_DUST); g.save(true); }
          this.emit(e.id, open);
        }
        w.open = open;
      }
      const verb = open ? 'Enter' : w.kindle && e.lanternOnly && hasAbility(S, 'lantern') ? 'Kindle' : 'Look';
      if (w.use.verb !== verb || !w.use.name) { w.use.verb = verb; w.use.name = open ? W.dungeon.rooms.find((r) => r.id === w.to.room).name : text('dg.hatch.name'); }
      const to = open ? 1 : 0;
      w.k = snap ? to : to > w.k ? Math.min(1, w.k + dt / LID_T) : Math.max(to, w.k - dt / LID_T);
      if (kit && w.posed !== w.k) { w.posed = w.k; kit.pose(e.id, ['sealed_hatch'], { rx: LID_TIP * w.k * w.k * (3 - 2 * w.k) }); }
    }
  },
  /** S-060b: Use on stair w: through it, or what keeps it shut → is he on his way? */
  climb(w) {
    const g = this.game, W = this.W, S = g.S, e = now(w.e, flipped(dstate(S, W.realm)));
    if (!w.open) {
      if (w.kindle && e.lanternOnly && hasAbility(S, 'lantern')) return g.kindle(w.kindle) && false;
      sfx('talk'); g.ui.say([text(e.sealed ? 'dg.hatch.sealed' : e.say || 'dg.hatch.shut')], {});
      return false;
    }
    // out onto the first tile beside the other end that no block stands on: the solver's (dungeon-compile.js landing)
    const taken = this.pz.blocks.map((b) => b.t), t = w.to.lands.find((u) => !taken.includes(u));
    if (this.fading || g.trans || !g.player.grounded || g.player.state === 'dizzy' || t === undefined) return false;
    const [x, z] = this.tileXZ(t), at = W.dungeon.rooms.find((r) => r.id === w.to.room).centre;
    const f = w.to.look ?? (w.house && w.to.facing != null ? w.to.facing : Math.atan2(at.x - x, at.z - z));   // (looking into the room, not along the wall his stair stands by)
    const off = (d) => (w.to.kind === 'hatch' ? Math.max(-CLEAR_OF, Math.min(CLEAR_OF, d)) : 0), px = x + off(at.x - x), pz = z + off(at.z - z);   // (clear of the steps and the wall: room for a camera behind him)
    this.fading = true;
    g.player.vel.set(0, 0);
    if (w.house) { this.treads = TREADS; this.treadT = 0; } else { sfx('step_wood'); sfx('creak', { x: e.x, y: e.y, z: e.z }); }
    g.fadeOutIn(STAIR_FADE, () => {
      if (g.player.state === 'dizzy' || g.world !== W) return;   // (hurt on the way: combat.js's respawn takes him to the entrance)
      g.player.place(px, pz, f);
      g.view.setLook(f, g.defaultPitch());
      g.view.snap();
      g.clock.resetPhase();
      this.remember(x, z);
      this.room = W.roomAt(x, z);
      g.darkRoom = this.room >= 0 && this.dark(this.room);
      if (this.force == null) g.roomDark = g.darkRoom ? 1 : 0;   // (under the black: no blend to watch)
      if (!w.house) sfx('step_wood');
    }, () => { this.fading = false; });
    return true;
  },
  glowAt(id, x, z) { if (this.game.addLightSource) this.game.addLightSource({ id: 'lamp:' + id, x, z, r: LAMP_R }); },
  /** S-052b: a wall of glowing vines over each door that can be sealed (dungeon-puzzle canSeal), hidden until it is:
   *  the boss arenas' look (js/fight.js buildVineWalls: wavy tubes, leaves, glowing pink buds, two posts), straight
   *  across the passage (TILE m) on the door tile, 2.9 m tall → Map(entId → { g, k, door }) */
  buildVines(W) {
    const out = new Map(), P = this.pz, v = this.view;
    if (!P || !v || !P.doors.some((d) => d.seals || d.hall)) return out;
    const mat = (v.vineMat = toonMat({ glow: true, nightGlow: false, glowBase: 1, occ: true }));
    for (const d of P.doors) {
      if (!d.seals && !d.hall) continue;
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
  /** S-053: a gold vein along the floor from each switch to each lantern it lights (`lights`), S-060: and from each lantern a hidden
   *  bridge waits for to that bridge's nearer end; hidden until it does: a thin glowing tube whose triangles run from the one to
   *  the other, so a growing draw range draws it → [{ sw, id, mesh, n, t }] */
  buildVeins(W) {
    const out = [], P = this.pz, c = W.dungeon, v = this.view, runs = [];
    for (const w of P.ways) for (const l of P.lanterns) {   // S-060b: and from each a hatch waits for, to its edge
      if (!condIds([w.e.when ?? [], w.e.after?.when ?? []], 'lit').includes(l.e.id)) continue;
      const m = wallMount(c, l.e), d = Math.hypot(m.x - w.e.x, m.z - w.e.z);
      runs.push([l, w.e.id, m, { x: w.e.x + ((m.x - w.e.x) / d) * 1.1, z: w.e.z + ((m.z - w.e.z) / d) * 1.1 }]);
    }
    for (const sw of P.switches) for (const id of sw.e.lights || []) if (c.ents[id]) runs.push([sw, id, sw, wallMount(c, c.ents[id])]);
    for (const b of P.bridges) {
      const ends = v.layout.filter((p) => p.piece === 'bridge_stub' && p.id === b.e.id), waits = condIds(b.e.when, 'lit');
      for (const l of P.lanterns) {
        if (!ends.length || !waits.includes(l.e.id)) continue;
        const from = wallMount(c, l.e), far = (p) => Math.hypot(p.x - from.x, p.z - from.z);
        runs.push([l, b.e.id, from, ends.reduce((a, p) => (far(p) < far(a) ? p : a))]);
      }
      // S-073: and from a live bridge's plates
      if (b.e.live) for (const q of P.plates) {
        if (!ends.length || ![...condIds(b.e.when, 'plate'), ...condIds(b.e.when, 'plates')].includes(q.e.id)) continue;
        const far = (p) => Math.hypot(p.x - q.e.x, p.z - q.e.z);
        runs.push([q, b.e.id, q.e, ends.reduce((a, p) => (far(p) < far(a) ? p : a))]);
      }
    }
    // S-093b: and to the foot of a reliquary from the lanterns, the plate, the crystal it waits for
    for (const q of P.cages) for (const [kind, L] of [['lit', P.lanterns], ['plate', P.plates], ['plates', P.plates], ['switch', P.switches]]) for (const w of L) {
      if (!condIds(q.e.reliquary.when, kind).includes(w.e.id)) continue;
      const m = kind === 'lit' ? wallMount(c, w.e) : w.e, d = Math.hypot(m.x - q.e.x, m.z - q.e.z);
      runs.push([w, q.e.id, m, { x: q.e.x + ((m.x - q.e.x) / d) * 0.45, z: q.e.z + ((m.z - q.e.z) / d) * 0.45 }]);
    }
    // S-073: in a Hollow a vein stays while its lantern is lit (its plate is down), and each bridge has one more, over its deck, as far as
    // it has risen (`b`): whoever turns round, or stands at the way in, sees whether it is up. The dark hardly dims either
    const stays = c.kind === 'hollow', mat = v.veinMat || (v.veinMat = toonMat({ glow: true, nightGlow: false, glowBase: 1 }));
    if (stays) mat.defines = { ...mat.defines, FOG_CAP: VEIN_FOG };
    const vein = (sw, id, geo, more) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = 'dungeonVein';
      mesh.visible = false;
      mesh.userData.warm = true;               // drawn once by the swap's warm-up although hidden (as the vines)
      mesh.userData.cull = { dist: Infinity };   // built in world coordinates
      this.game.scene.add(mesh);
      out.push({ sw, id, mesh, n: geo.index ? geo.index.count : geo.attributes.position.count, t: 0, stays, ...more });
    };
    const parts = (piece, b) => v.layout.filter((p) => p.piece === piece && p.id === b.e.id);
    if (stays) for (const b of P.bridges) vein(null, b.e.id, bridgeLight(parts('bridge_root', b), parts('bridge_stub', b)), { b });
    for (const [sw, id, from, m] of runs) {
      const dx = m.x - from.x, dz = m.z - from.z, n = Math.max(2, Math.ceil(Math.hypot(dx, dz) / 0.5)), pts = [];
      for (let i = 0; i <= n; i++) { const x = from.x + (dx * i) / n, z = from.z + (dz * i) / n; pts.push([x, (W.hazard(x, z) ? W.rimY(x, z) : W.hAt(x, z)) + 0.03, z]); }   // (over a trench it leaps from rim to rim)
      vein(sw, id, new GB().tube(pts, 0.045, stays ? KIT.lit : KIT.crystalOn, { tseg: n * 2, rs: 5, glow: 0.45, outline: false }).build().geo);
    }
    return out;
  },
  /** the live half of the doorOpen query: plates down now; `clear`: a wave room beside the entity cleared (S-052b) */
  live() {
    const P = this.pz, c = this.W.dungeon, D = dstate(this.game.S, this.W.realm);
    return {
      plate: (pid) => { const q = P.plateBy.get(pid); return !!(q && q.down); },
      clear: (r) => clearMet(c, r && r.beside, P.cleared, !!D && D.done === true),
    };
  },
  /** S-061a: is door d of a boss's hall held shut by vines? While they are up in js/fight.js: the way in, and any other door that
   *  stands open (`want`), until he is beaten: the one he opens then is the way on */
  bossSeal(d, want) {
    const f = d.hall && this.game.fight, v = f && f.arena === d.hall && this.game.vines[f.id];
    return !!v && v.target > 0 && ((want && f.phase !== 'won') || d.hall.door.id === d.e.id);
  },
  emit(id, on) { this.game.events.emit(EV.PUZZLE, { dungeon: this.W.realm, id, on }); },
  /** each step: the rooms visited, the plates, the doors (state, collider, leaf), the keys (shown, picked up), the
   *  chests' look, all from the save and the live state */
  puzzle(dt) {
    const g = this.game, P = this.pz, W = this.W, S = g.S;
    if (!P || !S) return;
    const id = W.realm, pl = g.player, p = pl.pos, kit = this.view && this.view.kit, snap = P.snap;
    P.snap = false;
    if (this.room >= 0 && W.dungeon.kind !== 'hollow') {   // the room under Pip is visited (read from the save each step: a loadSave or a wipe marks it again)
      const rid = W.dungeon.rooms[this.room].id, D0 = dstate(S, id);
      if (!(D0 && D0.rooms && D0.rooms[rid] === true)) mark(S, id, 'rooms', rid);
    }
    this.minimap(dstate(S, id));
    this.flipShow(dt, dstate(S, id));
    this.blocks(dt, snap);
    this.switches(dt);
    // Pip's body holds a plate whenever he is in the world (a dialogue or an item-get on it keeps it down)
    const live = this.live(), pip = g.state === 'play' && pl.state !== 'dizzy' ? p : null;
    for (const q of P.plates) {
      const f = P.forced.get(q.e.id), down = f != null ? f : plateDown(q.e, pip, P.blocks);
      if (down !== q.down) {
        q.down = down; this.emit(q.e.id, down);
        if (down && !snap && this.view) for (const v of this.view.veins) if (v.sw === q) v.t = VEIN_T;   // S-073: toward its live bridge
      }
      if (kit && q.posed !== down) { q.posed = down; kit.pose(q.e.id, ['plate', 'pitplate'], { dy: down && q.e.kind !== 'pitplate' ? -PLATE_SINK : 0, color: down ? PLATE_LIT : 0xffffff }); }
    }
    this.waves();
    let D = dstate(S, id);
    if (snap) this.countLit();
    this.lanterns(D, snap);
    if (P.bridges.length) { this.bridges(dt, D, live, snap); D = dstate(S, id); }
    if (P.cages.length) { this.cages(dt, D, live, snap); D = dstate(S, id); }
    if (P.ways.length) { this.stairs(dt, D, live, snap); D = dstate(S, id); }
    const liveWaves = P.waves, vines = this.view ? this.view.vines : null;
    for (const d of P.doors) {
      const e = d.e;
      if (e.near && !d.open && g.playing && g.lantern && g.lantern.on && Math.hypot(p.x - e.x, p.z - e.z) < HATCH_LIGHT && this.kindled(e)) D = dstate(S, id);   // S-077
      // the leaf follows the door's own state (a `clear` door is shut anyway; the way in may stand open behind its vines)
      const want = doorWants(e, D, query(D, S, live, d), Math.hypot(p.x - e.x, p.z - e.z) < DOOR_NEAR);
      const sealed = (d.seals && doorSealed(e, D, d.beside, liveWaves)) || this.bossSeal(d, want);
      if (want && !sealed && staysOpen(e) && mark(S, id, 'open', e.id)) D = dstate(S, id);   // opened for good
      if (want !== d.open) {
        d.open = want;
        if (!snap) { if (want && !sealed) sfx('door_open'); if (want && e.opened) g.ui.toast(text(e.opened)); this.emit(e.id, want); }
      }
      if (sealed !== d.sealed) {
        d.sealed = sealed;
        if (!sealed && want && !snap) sfx('door_open');   // the vines fall from an open door: it is passable again
      }
      d.col.active = !want || sealed;
      if (d.use) d.use.off = want || sealed;
      const cur = now(e, flipped(D));
      if (e.kind === 'glowbud') d.use.wont = cur.lampsOnly ? 'ui.gate.glowbud_door.lamps' : null;
      if (e.glyph === 'B' && cur.when != null) {   // S-060b: its second bar
        const bar = barred(e, D, query(D, S, live, d));
        if (d.bar !== null && bar !== d.bar && !snap && !want) { sfx('latch_clunk', { x: e.x, y: e.y + 1.2, z: e.z }); g.ui.toast(text(bar ? 'dg.latch.back' : e.lifts || 'dg.latch')); }
        d.bar = d.use.barred = bar;
      }
      const vn = vines && vines.get(e.id);
      if (vn) {
        const to = sealed ? 1 : 0;
        vn.k = snap ? to : vn.k + (to - vn.k) * Math.min(1, dt * VINE_RATE);
        if (Math.abs(vn.k - to) < 0.005) vn.k = to;
        vn.g.visible = vn.k > 0.02;
        vn.g.scale.set(1, Math.max(0.01, vn.k), 1);
      }
      const [piece, h, secs] = LEAF[e.glyph], shown = want || this.held(D, e, d.beside), to = shown ? 1 : 0;   // (held: the flip shut it, unseen)
      if (!shown && d.k === 1 && !snap && flipped(D) && W.dungeon.flip.shut.includes(e.id)) sfx('creak', { x: e.x, y: e.y + 1, z: e.z });
      d.k = snap ? to : to > d.k ? Math.min(1, d.k + dt / secs) : Math.max(to, d.k - dt / secs);   // (to: an open leaf stays put)
      // the leaf rolls up into its arch: its top stays put while it shortens toward it
      if (kit && d.posed !== d.k) { d.posed = d.k; if (piece) kit.pose(e.id, [piece], { dy: h * d.k, sy: Math.max(0.001, 1 - d.k) }); else kit.poseBud(e.id, d.k); }
      if (!piece) this.hum(d, Math.hypot(p.x - e.x, p.z - e.z), want);
    }
    for (const kr of P.keys) {
      const e = kr.e, shown = keyShown(e, D, query(D, S, live, kr));
      if (kit && shown !== kr.shown) kit.pose(e.id, ['key_small'], { s: shown ? 1 : 0.001 });
      if (shown && kr.shown === false && !snap) { sfx('sparkle', { x: e.x, y: e.y + 1, z: e.z }); if (g.fx) g.fx.sparkle(e.x, e.y + 1.1, e.z, 0xffd36b, 10, 0.5); }   // S-060 (R7): it is there now, seen and heard
      kr.shown = shown;
      if (shown && g.playing && pl.state === 'normal' && !g.ui.dlg && Math.hypot(p.x - e.x, p.z - e.z) < KEY_REACH && Math.abs(p.y - e.y) < 1.5) this.takeKey(kr);
    }
    for (const ch of P.chests) this.poseChest(ch, !!S.chests[ch.id] || !!ch._opening, dt, snap);
    for (const q of P.things) {   // S-077
      const taken = isOpen(D, q.e.id);
      if (q.taken === taken) continue;
      q.taken = q.use.off = taken;
      if (kit && q.e.piece) kit.pose(q.e.id, [q.e.piece], { s: taken ? 0.001 : 1 });
    }
    if (P.things.length && g.playing && (P.glintT = (P.glintT || 0) - dt) <= 0) {   // (it glints: he sees that there is something)
      P.glintT = GLINT_T;
      for (const { e, taken } of P.things) if (!taken && Math.hypot(p.x - e.x, p.z - e.z) < GLINT_R) g.fx.sparkle(e.x + (Math.random() - 0.5) * 0.3, e.y + 0.15 + Math.random() * 0.2, e.z + (Math.random() - 0.5) * 0.3, 0xfff4c8, g.calmFx() ? 1 : 2, 0.25);
    }
  },
  /** S-059: a dungeon's minimap shows what its map card does: drawn again when a room is entered or the map found */
  minimap(D) {
    const W = this.W, cv = W.mapCanvas;
    if (!cv || (W.R && W.R.kind === 'interior')) return;
    const key = Object.keys((D && D.rooms) || {}).join() + '|' + !!(D && D.map);
    if (W._mapKey === key) return;
    W._mapKey = key;
    drawRooms(cv, W, D);
  },
  /** S-057: the first-person cue of a shut glowbud door (gates.js): once per approach, dist m away */
  hum(d, dist, open) {
    const c = GATES.glowbud_door.cue, g = this.game;
    if (open || dist > c.r + 1) d.hummed = open;
    else if (!d.hummed && dist <= c.r && g.playing && !g.view.bodyOut) { d.hummed = true; sfx(c.sfx, { x: d.e.x, y: d.e.y + 1.2, z: d.e.z }); }
  },
  // ------------------------------------------------------------------ S-053: switches, push-blocks, levers
  /** a hit on switch w (EV.HIT kind 'switch'): on ↔ off, at most once per SWITCH_CD → on, or null (cooling down) */
  hitSwitch(w) {
    const g = this.game, P = this.pz, S = g.S;
    if (!P || !S || !P.switches.includes(w) || w.cd > 0) return null;
    const id = this.W.realm, e = now(w.e, flipped(dstate(S, id)));
    w.cd = SWITCH_CD;
    if (e.flip) return this.flip(w);
    const on = toggle(S, id, w.e.id);
    this.emit(w.e.id, on);
    sfx(on ? 'switch_on' : 'switch_off', { x: w.x, y: w.y + 1, z: w.z });
    // S-060b: a crystal the flip took its lanterns' oil from says so while one of them is out
    if (e !== w.e && e.say && (w.e.lights || []).some((l) => !(dstate(S, id).lit || {})[l])) g.ui.toast(text(e.say), CUE_LIFE);
    if (on) for (const l of e.lights || []) {
      if (!mark(S, id, 'lit', l)) continue;
      this.emit(l, true);
      const v = this.view && this.view.veins.find((q) => q.sw === w && q.id === l);
      if (v) v.t = VEIN_T;
    }
    g.save(true);
    return on;
  },
  /** each step: the switches' cooldown and crystal (from the save), the veins, the levers' arms */
  switches(dt) {
    const P = this.pz, kit = this.view && this.view.kit, D = dstate(this.game.S, this.W.realm), st = D && D.state;
    for (const w of P.switches) {
      if (w.cd > 0) w.cd = Math.max(0, w.cd - dt);
      if (w.use) w.use.off = flipped(D);   // (it turns once)
      const on = !!st && st[w.e.id] === true;
      if (!kit || w.posed === on) continue;
      w.posed = on;
      kit.pose(w.e.id, ['switch'], { s: on ? 0.001 : 1 });      // (the base name poses both crystals, then the gold one its own way)
      kit.pose(w.e.id, ['switch:on'], { s: on ? 1 : 0.001 });
    }
    if (this.view) for (const v of this.view.veins) {
      v.mesh.visible = v.b ? v.b.k > 0 : v.t > 0 || (v.stays && (v.sw.lit === true || v.sw.down === true || v.sw.posed === true));   // (posed: a crystal that is on)
      if (!v.mesh.visible) continue;
      // it runs out to the lantern in the first half and stays for the rest (a bridge's: as far as that has risen)
      v.mesh.geometry.setDrawRange(0, Math.ceil((v.n / 3) * (v.b ? v.b.k : Math.min(1, (1 - v.t / VEIN_T) * 2))) * 3);
      v.t = Math.max(0, v.t - dt);
    }
    for (const r of P.levers) {
      if (r.t > 0) r.t = Math.max(0, r.t - dt);
      const k = r.t > LEVER_T ? (2 * LEVER_T - r.t) / LEVER_T : r.t / LEVER_T;
      if (kit && r.posed !== k) { r.posed = k; kit.pose(r.e.id, ['lever_arm'], { rx: LEVER_SWING * k }); }
    }
  },
  /** is Pip's body clear of the block standing at (b.x, b.z)? */
  pipClear(b) {
    const pl = this.game.player, m = BLOCK_HALF + pl.r;
    return Math.abs(pl.pos.x - b.x) >= m || Math.abs(pl.pos.z - b.z) >= m;
  },
  /** put block b's body at (x, z) */
  moveBlock(b, x, z) { b.x = x; b.z = z; this.W.moveDynamicCollider(b.col, x, z); },
  tileXZ(t) { const W = this.W, w = W.dungeon.tiles.w; return [(t % w) * TILE + 1 - W.half, Math.floor(t / w) * TILE + 1 - W.half]; },
  /** each step: the blocks where the save has them (snap, or an entry this module did not write: at once), Pip leaning on
   *  one, the slides and the lever's fades, their colliders and looks */
  blocks(dt, snap) {
    const P = this.pz, W = this.W, kit = this.view && this.view.kit;
    if (!P.blocks.length) return;
    const D = dstate(this.game.S, W.realm), saved = (D && D.blocks) || null;
    let stale = snap;
    for (const b of P.blocks) if ((saved ? saved[b.e.id] : undefined) !== b.saved) stale = true;
    if (stale) {
      const bl = blockTiles(W.dungeon, D, P.blockList);
      for (const b of P.blocks) {
        b.saved = saved ? saved[b.e.id] : undefined;
        b.t = bl[b.i]; b.mode = null; b.s = 1;
        const [x, z] = this.tileXZ(b.t);
        this.moveBlock(b, x, z);
        b.solid = this.pipClear(b);
      }
    }
    this.leanOn(dt);
    for (const b of P.blocks) {
      if (b.mode === 'slide') {
        b.k = Math.min(1, b.k + dt / SLIDE_T);
        const [x, z] = this.tileXZ(b.t);
        this.moveBlock(b, b.fx + (x - b.fx) * b.k, b.fz + (z - b.fz) * b.k);
        if (b.k === 1) b.mode = null;
      } else if (b.mode === 'out') {
        b.s = Math.max(0, b.s - dt / BLOCK_FADE);
        if (b.s === 0) { const [x, z] = this.tileXZ(b.t); this.moveBlock(b, x, z); b.mode = 'in'; b.solid = false; }
      } else {
        if (!b.solid) b.solid = this.pipClear(b);
        if (b.mode === 'in' && b.solid) { b.s = Math.min(1, b.s + dt / BLOCK_FADE); if (b.s === 1) b.mode = null; }
      }
      b.col.active = b.solid;
      if (kit && (b.px !== b.x || b.pz !== b.z || b.ps !== b.s)) {
        b.px = b.x; b.pz = b.z; b.ps = b.s;
        kit.pose(b.e.id, ['block'], { dx: b.x - b.e.x, dz: b.z - b.e.z, s: Math.max(0.001, b.s) });
      }
    }
  },
  /** Pip walking into a block's face: after PUSH_T of it, a push (a refused one is tried again after as long) */
  leanOn(dt) {
    const g = this.game, P = this.pz, L = P.lean, pl = g.player, p = pl.pos, it = g.intent;
    let b = null, dir = null;
    if (L.rest && !holdsOn(L.rest, it.mx, it.mz)) L.rest = null;   // (he let go, or turned: the next lean is a push of its own)
    if (!L.rest && g.playing && !this.fading && pl.state === 'normal' && pl.grounded && it.ml > 0.3) {
      for (const q of P.blocks) {
        if (q.mode || !q.solid || Math.abs(p.y - q.e.y) > STEP) continue;
        dir = leanDir(p.x, p.z, pl.r, it.mx, it.mz, q.x, q.z);
        // (he stands on the tile behind it: the solver's own stance)
        if (dir && this.W.tileAt(p.x, p.z) === pushFrom(this.W.dungeon, q.t, dir)) { b = q; break; }
      }
    }
    if (!b) { L.b = null; L.t = 0; return; }
    if (L.b !== b || L.dir !== dir) { L.b = b; L.dir = dir; L.t = 0; }
    L.t += dt;
    if (L.t < PUSH_T - 1e-6) return;
    L.t = 0;
    if (this.push(b, dir)) L.rest = onPlate(this.W.dungeon, b.t) ? dir : null;
    else if (!L.told && P.waves.size && P.waves.has(roomOfBlock(this.W, b))) { L.told = true; g.ui.toast(text('ui.dungeon.blockbusy')); }
  },
  /** push block b one tile `dir` if the shared rule lets it → did it move */
  push(b, dir) {
    const g = this.game, P = this.pz, W = this.W, c = W.dungeon, S = g.S, id = W.realm;
    if (b.mode) return false;
    const D = dstate(S, id), live = this.live(), onPlate = (pid) => P.blocks.some((q) => q.t === c.ents[pid].t);
    // a door takes a block while it stands open in play and would for the solver too (blocks alone hold its plates)
    const pass = (t) => {
      const e = P.doorEnts.get(t), d = P.doors.find((q) => q.e === e);
      if (d && (!d.open || d.sealed)) return false;
      return !!e && doorTakesBlock(e, D, S, { ...live, clear: () => live.clear(d) }, onPlate);
    };
    const t = pushTarget(c, P.blockList, P.blocks.map((q) => q.t), b.i, dir, { pass, cleared: P.cleared, live: P.waves, done: !!D && D.done === true });
    if (t < 0) return false;
    b.t = t; b.fx = b.x; b.fz = b.z; b.k = 0; b.mode = 'slide';
    b.saved = saveBlock(S, id, c, b.e.id, t);
    sfx('block_slide', { x: b.x, y: b.e.y + 0.3, z: b.z });
    g.fx.dust(b.x, b.e.y, b.z, 6, STONE_DUST);
    this.emit(b.e.id, true);
    g.save(true);
    return true;
  },
  /** Use on a lever: its arm swings, and every block of its room (the room it started in, as the solver has it) that has
   *  left its start tile fades out, moves there and fades in; their saved tiles are forgotten */
  pull(r) {
    const g = this.game, P = this.pz, room = r.e.room;
    if (r.t > 0) return false;
    r.t = 2 * LEVER_T;
    sfx('creak', { x: r.e.x, y: r.e.y + 0.6, z: r.e.z });
    this.emit(r.e.id, true);
    const own = P.blocks.filter((b) => b.e.room === room);
    dropBlocks(g.S, this.W.realm, own.map((b) => b.e.id));
    for (const b of own) {
      b.saved = undefined;
      if (b.t === b.e.t) continue;
      b.t = b.e.t; b.mode = 'out';
      g.fx.dust(b.x, b.e.y, b.z, 6, STONE_DUST);
      this.emit(b.e.id, false);
    }
    g.save(true);
    return true;
  },
  /** G.debug.dungeon.push(entId, dir) → did it move, or null (no such block or direction) */
  debugPush(eid, dir) {
    const b = this.pz && this.pz.blocks.find((q) => q.e.id === eid);
    return b && 'NESW'.includes(dir) && dir.length === 1 ? this.push(b, dir) : null;
  },
  /** S-052b, each step (R5): Pip standing in a room with waves not started this visit starts them; each live room's
   *  enemies are counted (a poof: gone with alive false), topped up to WAVE_ALIVE from its queue, and once the last
   *  one has poofed the next wave comes, or the room is cleared. Enemies gone without a poof (a dizzy wake-up clears
   *  them all) drop the room's waves: it starts again when Pip walks back in */
  waves() {
    const g = this.game, P = this.pz, W = this.W, c = W.dungeon, pl = g.player, p = pl.pos;
    const here = W.roomAt(p.x, p.z), R = here >= 0 ? c.rooms[here] : null;
    if (solvedHollow(g.S, W.realm)) for (const r of c.rooms) P.cleared.add(r.id);   // S-073
    if (R && !P.cleared.has(R.id) && !P.waves.has(R.id) && c.waves && c.waves[R.id] && c.waves[R.id].length && g.playing && pl.state !== 'dizzy'
      && waveBegins(c, R.id, query(dstate(g.S, W.realm), g.S, this.live(), { beside: [R.id] }))) {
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
  /** one wave enemy (s: { species, x, z, alt, roost }: wavePlan's) emerges, kept to its room; alt (S-059, a flyer's): m over the
   *  floor where it starts; roost: it sleeps there until Pip comes near (js/ai/swooper.js) */
  spawnWave(w, s) {
    const g = this.game;
    const sp = this.recast || s.species;
    if (!ENEMY[sp]) return;
    const e = new Enemy(sp, s.x, s.z);
    e.homeRoom = w.room;
    if (s.alt != null && e.def.flying) { e.alt = e.altCur = s.alt; if (s.roost) { e.roost = s.alt; e.hang = 1; } }
    if (s.lamp) e.lampOnly = true;   // (S-093b: js/ai/ghost.js litOn)
    if (!s.roost) e.emerge();   // (a sleeper has been there all along: no drop from above, no leaves)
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
  /** Tip a hinged lid through the reward beat. The one-piece fallback still dims. */
  poseChest(ch, open, dt = 0, snap = false) {
    const kit = this.view && this.view.kit;
    if (!kit) return;
    const to = open ? 1 : 0;
    if (ch.posed === to) return;
    const k = snap || !ch._opening ? to : Math.min(1, (ch.posed || 0) + dt / 0.42);
    const rx = -5 * Math.PI / 12 * k * k * (3 - 2 * k);
    if (kit.pose(ch.ent.id, ['chest_small_lid', 'chest_big_lid'], { rx, dx: 0 })) {
      ch.posed = k;
      const dy = -0.45 * Math.sin(rx) - 0.08 * k ** 4;
      if (kit.pose(ch.ent.id, ['spark_root'], { dy, dx: 0 })) {
        const light = this.view.roots?.list.find((o) => o.piece === 'spark_root');
        if (light) {
          for (const p of light.path.points) p.y += dy - light.mesh.position.y;
          light.mesh.position.y = dy;
        }
      }
      return;
    }
    ch.posed = to;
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
  /** Use on a lever (S-053), a stair or the flip's prop (S-060b), on a locked door (a small key: one is used) or the boss door (the Root Key: kept); without one, its Look line */
  use(o) {
    const g = this.game, S = g.S, W = this.W;
    if (!W || !S || !o || !o.ent) return false;
    if (o.lever) return this.pull(o.lever);
    if (o.way) return this.climb(o.way);
    if (o.turn) return this.hitSwitch(o.turn) === true;
    if (o.pick) return this.pick(o.pick);
    const e = o.ent, id = W.realm, D = dstate(S, id), big = e.glyph === 'B';
    if (isOpen(D, e.id)) return false;
    if (!(big ? D && D.bigKey === true : D && D.keys > 0)) {
      sfx('talk');
      g.ui.say([text(big ? 'ui.dungeon.needbig' : 'ui.dungeon.needkey')], {});
      return false;
    }
    if (big && o.barred) {   // S-060b
      sfx('error');
      g.ui.say([text(e.say || 'dg.barred')], {});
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
    const doors = {}, plates = {}, keys = {}, blocks = {}, switches = {}, lanterns = {}, bridges = {}, hatches = {}, bars = {}, cages = {};
    for (const d of P.doors) doors[d.e.id] = d.open;
    for (const q of P.plates) plates[q.e.id] = q.down;
    for (const k of P.keys) keys[k.e.id] = !!k.shown;
    for (const b of P.blocks) blocks[b.e.id] = cellOf(this.W.dungeon, b.t);
    for (const w of P.switches) switches[w.e.id] = !!w.posed;
    for (const l of P.lanterns) lanterns[l.e.id] = !!l.lit;
    for (const b of P.bridges) bridges[b.e.id] = b.k;
    for (const w of P.ways) if (w.e.kind === 'hatch' && !w.e.up) hatches[w.e.id] = !!w.open;
    for (const q of P.cages) cages[q.e.id] = q.k;
    for (const d of P.doors) if (d.bar != null) bars[d.e.id] = d.bar;
    return { ...snapshot(this.game.S, this.W.realm, { doors, plates, keys }), blocks, switches, lanterns, bridges, hatches, bars, cages, flip: flipped(dstate(this.game.S, this.W.realm)) };
  },
  /** a plate pressed from outside the rule (a boss in a pit-plate, S-061a; G.debug.dungeon.press(entId, on)): down (true) or up
   *  (false); null gives it back to the rule */
  press(eid, on = true) {
    const P = this.pz;
    if (!P || !P.plateBy.has(eid)) return null;
    if (on == null) P.forced.delete(eid); else P.forced.set(eid, !!on);
    return on == null ? null : !!on;
  },
  /** G.debug.dungeon.open(entId): a door or a hatch opened (a hidden bridge raised, a prize's reliquary opened) for good → true, or false (no such one) */
  debugOpen(eid) {
    const P = this.pz;
    if (P && P.cages.some((q) => q.e.id === eid)) return openCage(this.game.S, this.W.realm) || true;
    if (!P || ![...P.doors, ...P.bridges, ...P.ways].some((d) => d.e.id === eid)) return false;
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
    const T = W.dungeon.tiles, taken = new Set([...Object.values(W.dungeon.ents).map((e) => e.t), ...this.pz.blocks.map((b) => b.t)]);
    let best = -1, bd = Infinity;
    for (const t of R.cells) {
      if (T.cls[t] !== FLOOR || taken.has(t)) continue;
      const x = (t % T.w) * TILE + 1 - W.half, z = Math.floor(t / T.w) * TILE + 1 - W.half, d = (x - R.centre.x) ** 2 + (z - R.centre.z) ** 2;
      if (standable(W, x, z) && d < bd) { bd = d; best = t; }
    }
    if (best < 0) return null;
    const x = (best % T.w) * TILE + 1 - W.half, z = Math.floor(best / T.w) * TILE + 1 - W.half;
    g.player.place(x, z, g.player.facing);
    g.view.snap();
    this.remember(x, z);
    return [T.col[best], T.row[best]];
  },

  /** R4: fade out, Pip back on the last safe tile (no damage), the sound, the first-fall line (or what a tapped hop lacked) */
  fall(kind) {
    const g = this.game, W = this.W, p = g.player.pos, back = W.dungeon.rooms[W.roomAt(p.x, p.z)]?.back, s = back || this.safe, id = W.realm, tapped = g.player.jumping && g.player.cutDone && g.player.cutT < TAP_T;
    this.fading = true;
    this.falls++;
    g.player.vel.set(0, 0);
    sfx(kind === CELL_DEEP ? 'splash_paddle' : 'fall_whoops');
    if (kind === CELL_DEEP && this.view && this.view.pond) this.view.pond.ring(p.x, p.z, 1.4);
    g.fadeOutIn(FADE, () => {
      if (g.player.state === 'dizzy') return;   // dizzy during the fade: combat.js's respawn takes Pip to the entrance
      g.player.place(s.x, s.z, back ? back.facing : g.player.facing);
      if (back) { g.view.setLook(back.facing, g.defaultPitch()); this.remember(s.x, s.z); }   // S-077
      g.view.snap();
      g.clock.resetPhase();
    }, () => {
      this.fading = false;
      if (g.player.state === 'dizzy') return;
      if (tapped || !this.whooped.has(id)) g.ui.toast(text(tapped ? 'ui.dungeon.whoops.hop' : 'ui.dungeon.whoops'));
      this.whooped.add(id);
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
      fading: this.fading, kit: this.view ? this.view.kit.info() : null, drips: this.view && this.view.drips ? this.view.drips.info() : null, genMs: +W.genMs.toFixed(1), far: g.camera.far,
    };
  },
};
