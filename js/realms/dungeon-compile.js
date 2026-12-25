// The dungeon tile-map compiler and lock-and-key solver (S-049, ENGINE F21; docs/roadmap/bible/dungeons.md#format,
// #legend, #reach, #solver, #entities). Pure: no Three.js, DOM or storage, so `bun test` runs it
// (tests/dungeon-compile.test.js, tests/dungeon-maps.test.js). S-050 builds a realm from compile()'s output and S-053
// pushes blocks at runtime by the same rule functions the solver uses (pushTo over canPush, doorOpen).
//  compile(data) → { id, size, cells, rooms, walls, ceilings, ents, spawns, exits, warps, lamps, waves, warnings, tiles,
//    needsOnEntry, solution } (the S-049 shape) or throws an Error whose message lists every fault, one per line.
//    Tiles are 2 m: tile (col, row) of a level at `at` = [ax, az] (tiles) is tile index (row + az + 4) · tiles.w + (col
//    + ax + 4) in the realm's tile grid (4 tiles = the 8 m margin), centred at world (2·col + 1 + 8 + 2·ax − size/2,
//    likewise z). `tiles` holds the grid the solver reads: glyph code `g`, class `cls` (VOID WALL FLOOR GAP SOLID
//    DOOR), height in digits `dig` (0.3 m; `w` is −1), height `y` (m), `room` (index into rooms, −1 off-room), `lv`.
//    cells (1 m): H is the floor height (a wall cell: its top; void −4), walk 1 on floor and doors, tile = tile index.
//  solve(compiled, opts) → { ok, errors, warnings, states, blocks }: a breadth-first search over states (Pip's reachable
//    tiles, keys taken, locks opened, chests opened, switches, lanterns lit, waves cleared, block tiles; keys held,
//    the Root Key and tools derive from them). Pip's position is the tile where his last action happened, or any area
//    he can drop into and not climb back from; two states with the same reachable tiles and the same flags are one.
//    Every state is also tried as the start of a new visit (a Continue, or home and back; fresh()): Pip at the entry, the waves
//    about again, all else as the save keeps it. Nothing may be lost there either; and a visit is no way out of a dead end.
//    Safe moves (take, open, kindle, clear, unlock a boss door, hit a switch nothing listens to) only add options, so
//    each state takes every one Pip can walk back from. Error order: rule 1, rule 4, rule 2, rule 3 (the first state
//    found that loses a target), rule 5 (a missing key explains a missing chest). blocks: each push-block's id → every
//    tile it stands on in some reachable state (sorted). opts: { cap (200000), flags (names
//    set; default every flag held, with a warning), ghosts (species ids; default the ENEMY rows whose archetype is
//    'ghost'), exact (no short cuts: slide), idle (S-060b; slower: also a player who takes only what his next step needs, and so may leave
//    a chest behind him that what he does next shuts off: tests/dungeon-maps.test.js proves every dungeon with it) }.
//  Choices the bible leaves open: a gap hop may land at most 1 digit higher; a `plate:` key appears when Pip can step
//    on its `p` (a block on it also counts) and stays; a `plate:` door counts blocks only; `boss` is a wave the sword
//    always clears in the room holding `M`; a `clear` (`boss`) door opens once a wave (boss) room beside it is
//    cleared; a room is lit when it is not dark or any of its lanterns is lit; levers, switches, chests and pillars are
//    solid props used from a neighbouring tile at most 1 digit higher or lower (a switch: any of the 8 within sword
//    reach); Pip pushes a block from its own height. A block keeps still for whoever stands in its room while the wave of that room is
//    about (heldFrom); from a doorway, before he has set foot in there, it moves.
//  S-054, data `kind: 'interior'` (docs/roadmap/bible/atlas-home.md#interiors): three home letters replace the base
//    meaning of theirs. `w` a wall tile with a window (an entity, `<room>:w<n>`, for the kit's window card); `u` a door to
//    an overworld deck spawn once its entity has `to: { realm, spawn }` (an exit like X), a plain wall until then; `O` a
//    solid one-tile prop. An interior has no enemies: `spawns`, `e` or `M` is a fault. S-056a: a `^` with `to: { realm,
//    spawn }` is a stair out of the house into another realm (an exit used from beside its tile; it needs no `pair`).
//  S-057, the extension letters the engine knows (EXT; a dungeon still declares them in its `legend`): `g` a glowbud door.
//    Its entity has `lit: [lantern ids]` and / or `lanternOnly: true`. It opens once all its lanterns are lit (budWhen;
//    never by them when `lanternOnly`), or for good when Pip kindles it with the Lantern from a neighbouring tile
//    (`kindle`, a safe move, as for an `l`). A torch `t` in a dark room lights it for a ghost wave like a lit lantern.
//  S-059, for every dungeon: `data.size` keeps the realm's grid (m) while the map grows; an `X` may have its own way out
//    (`to`, `name`, `verb`, `portal`, `needs`, `done`: js/realms/recipes/dungeon.js); a sign `?` is solid, and its `say` is
//    what it reads; a wave's `at` may be a list of the room's own tiles, with `alt` (m over the floor, for a flyer) and
//    `roost` (it sleeps there); a room's `echo` is [s, dB]; a `$` naming a tool item gives the solver its ability.
//  S-060: a hidden bridge is an entity with no letter of its own: `'<room>:bridge': { kind: 'bridge', when, tiles }` (any name after
//    the room; tiles: its `=` tiles as [col, row] in the order they rise, default all of the room's). They are a pit until `when`
//    has held once, then planks for good, a live plate in it or not. The solver raises one as soon as it can (it never costs
//    anything: a hop over a tile it fills is still a hop). A `P` with `kind: 'pitplate'` is a boss's: neither Pip nor a block holds it.
//  S-060b, for every dungeon (docs/roadmap/bible/dungeons.md#depth-common):
//    - stair warps: Pip uses a `^` and stands at its `pair`. One with a lid (`when`, or `lanternOnly`: Lantern light opens it, for good),
//      a hatch over a stair well, and one that climbs out of the room (`up: true`) are SOLID (kind 'hatch'): used from beside, and he
//      comes out onto the first free tile of e.lands. A plain `^` is floor he stands on. For the solver a stair is a step like any
//      other, there and back. A `^` whose `pair` is in a room of a level still to come (`levelsToCome`) is a sealed hatch: it leads
//      nowhere yet.
//    - the flip: one switch per dungeon with `flip: '<flag>'`, hit once. The data's `flip` says what changes with it: { shut: the
//      lanterns that go out and the doors, hatches and switches that close, once; then: { ent: fields } an entity's own fields from
//      then on (e.after, read through now()); cues }. The solver's state has a bit for it, and the condition `flip` asks for it.
//      A state reached early counts too: solve() also flips at the end of the shortest way there the `solution` holds.
//    - `when` on a `B`: a second bar beside the Root Key. `dry: true` on an `l`: no oil, nobody kindles it. `lampsOnly: true` on a `g`:
//      its lanterns open it, Kindle does not.
//    - `stays: true` on a `b`: it never enters a doorway. A room with one such block and a lever is searched by itself (slide below):
//      where the block stands in nobody's way, and holds no plate, its place changes nothing, so three rooms add up, not multiply.
//    - a door that opens for good (a `D` on `clear`, whatever else it asks) has a flag: on a new visit it stands open.
//    - machine(c) is the solver's rules one move at a time; replay(c, steps) runs a list of solution steps through them.
//  S-062: `dress`, what only the eye meets: { walls: { <room>: texture set } (its walls' faces wear another set), curtains:
//    { <room>: [[col, row], …] } (roots hanging from its ceiling over those tiles of the room), drips: true (a drip a room) }.
//    S-067: roots: [{ piece, ent }], a root Wenna's light runs along (js/props-dungeon.js ROOTS), placed at that entity.
//  S-073: with `live: true` a bridge follows its condition like a door, up while it holds and down again after (`plate`, `plates`,
//    `switch` only; for the solver, as for a door, only a block holds its plate). compile() also passes on the data's `kind`.
//  S-077, for every dungeon: things of a dungeon's own letters, by what its `legend` calls them (THINGS): 'npc' somebody's place (`who`, `lift`:
//    m over the floor he sits), 'item' a thing to pick up (`item`), 'curio' one with a line (`name`, `say`). `off`: m from their tile's middle. All three stand on floor Pip
//    can walk, their bodies are the recipe's; the solver holds every one to be reached, and never lost. A bridge over `~` is in the water
//    (`water` on its entity as compiled): its tiles are deep water, not a pit, while it is down. A room may have `bright`: the condition (lit, flag, flip,
//    always) that ends its dark, and `back`: the tile [col, row] where Pip comes out who fell in it, looking `facing` (R4's own tile without
//    it). A `g` with `near: true` opens as the lit Lantern comes near. `dress.props`: [{ piece, room, at: [col, row], off, rot, y }], merged.
//  S-093, for every dungeon: `low: { <room>: [[col, row], …] }`, wall tiles `#` standing in that room that are only LOW_H high (c.low, their tile
//    indices; their boxes in c.walls are marked `low`): Pip never crosses them, a camera sees over them. A lantern `l` or torch `t` with no wall beside it
//    (a low one holds none) stands on a post of its own (c.posts, tile indices): Pip walks round it, a block is not pushed there.
//    `rough: { <room>: [[col, row], …] }`: floor with roots across it, which Pip walks over and no block is pushed on to (c.rough, the posts' tiles too): it
//    keeps the stones of a room of two from shutting its lever in.
//  S-093b, a second lock (dungeons.md R15):
//    - `reliquary: { when, say }` on a prize `+` `*`: a cage over it. It opens, for good, once `when` has held; until then nobody takes the prize.
//    - a wave's `when` (one for the room, on any of its rows): it begins once that holds with Pip in the room, not as he walks in, and until then it holds no
//      block still (waveWhen). `lamp: true`: its ghosts are solid in lamplight only, though the room is not dark.
//    - a live bridge may also wait for lanterns, and with `stays: 'across'` it is up for good once Pip has been over it: e.beyond, the tiles he only gets to by it.
//    - `first: { 'r1:l': [[1, 9], [9, 9]] }`: these tiles of that letter have the numbers 1, 2 … whatever the reading order says, the room's others go on from there. A map
//      that players know keeps its ids, and so what their saves have of it, when a letter is put in before the old ones.
//    - a sign `?` with `log: n` is that Lamp Log, with `trace: '<id>'` one of Mote's lamps (js/realms/recipes/dungeon.js things()).
import { ENEMY } from '../data.js';
import { abilityOf } from '../abilities.js';

export const TILE = 2, MARGIN = 8, WALL_H = 3.2, LOW_H = 1, STEP = 0.3, PIT_DEPTH = 4, CEIL = 5, CAP = 200000, LAMP_Y = 2;
export const VOID = 0, WALL = 1, FLOOR = 2, GAP = 3, SOLID = 4, DOOR = 5;
const BASE = '# .123456789_~w=@XODLBkK$c&%H+*pPbstlreM^I?!', TERRAIN = '.123456789_~w=', DOORS = 'XODLB';
const CHESTS = 'c&%K$H', PICKUPS = '+*', SOLIDS = 'Isr!?' + CHESTS + PICKUPS;
const KIND = { '@': 'entry', X: 'exit', O: 'arch', D: 'door', L: 'locked', B: 'bossdoor', k: 'key', K: 'rootkey',
  $: 'treasure', c: 'gems', '&': 'map', '%': 'chime', H: 'heart', '+': 'petal', '*': 'gembag', p: 'plate', P: 'holdplate',
  b: 'block', s: 'switch', t: 'torch', l: 'lantern', r: 'lever', e: 'spawn', M: 'boss', '^': 'warp', I: 'pillar',
  '?': 'sign', '!': 'beacon' };
/** cells.kind: a pit (respawn), deep water (plane −0.3 m over −4, respawn), shallow water (wade, plane −0.1 m) or a
 *  plank bridge deck at 0 over −4 */
export const CELL_NONE = 0, CELL_PIT = 1, CELL_DEEP = 2, CELL_WADE = 3, CELL_BRIDGE = 4;
const CELL = { _: CELL_PIT, '~': CELL_DEEP, w: CELL_WADE, '=': CELL_BRIDGE };
const DIRS = ['N', 'E', 'S', 'W'], DXZ = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
/** extension letters with a rule of their own (S-057): a dungeon's `legend` declares the ones it uses */
const EXT = { g: { kind: 'glowbud', door: true } };
/** S-077: what a dungeon's own letter may stand for beside those: a thing on floor that Pip can walk (see the header) */
const THINGS = ['npc', 'item', 'curio'];
/** the conditions a room's `bright` may ask */
const BRIGHT = ['lit', 'flag', 'flip', 'always'];
const COND = { plate: 'pP', plates: 'pP', switch: 's', lit: 'lt', clear: null, boss: null, flag: null, flip: null, always: null };
/** the conditions that can stop holding: what a live bridge (S-073) may wait for */
export const LIVE = ['plate', 'plates', 'switch'];
/** S-093b: the condition compiled dungeon c's waves in `room` wait for, or null: they begin as Pip walks in */
export const waveWhen = (c, room) => c.waves?.[room]?.find((w) => w.when != null)?.when ?? null;
/** the interior letters (S-054): what `w`, `u` and `O` are when data.kind is 'interior' */
const HOME_KIND = { w: 'window', u: 'deck', O: 'solid' };
const at2 = (a) => (Array.isArray(a) ? a : [a?.x || 0, a?.z || 0]);
const LISTS = new Map();   // (a condition is asked thousands of times in a search: each list is cut up once)
const list = (s) => LISTS.get(s) || LISTS.set(s, s.replace(/^\[|\]$/g, '').split(',').map((x) => x.trim()).filter(Boolean)).get(s);
/** a condition's parts: [kind, arg] for each atom (an array is all of its atoms) */
const atoms = (w) => (w == null ? [] : Array.isArray(w) ? w.flatMap(atoms) : [[String(w).split(':')[0], String(w).slice(String(w).indexOf(':') + 1)]]);
/** the entity ids condition `when` names by atoms of `kind` ('lit', 'plate' …; a list's too) */
export const condIds = (when, kind) => atoms(when).filter(([k]) => k === kind).flatMap(([, a]) => list(a));
const fmtWhen = (w) => (Array.isArray(w) ? w.join(' + ') : String(w));

/** the lanterns that open glowbud door entity e by themselves, as a `lit:` condition, or null (`lanternOnly`, or none
 *  named: only the Lantern opens it). The solver, the game (js/dungeon-puzzle.js) and the checks below share it */
export const budWhen = (e) => (e.lanternOnly === true || !Array.isArray(e.lit) || !e.lit.length ? null : `lit:[${e.lit.join(',')}]`);

/** entity e as it is before (on false) or after the dungeon's flip: the data's `flip.then` changes some of its fields (S-060b) */
export const now = (e, on) => (on && e.after ? e.after : e);

/** is door/key/hatch condition `when` met? q answers plate(id), switch(id), lit(id), clear(), boss(), flag(name), flip() */
export function doorOpen(when, q) {
  if (when == null || when === 'always') return true;
  if (Array.isArray(when)) return when.every((w) => doorOpen(w, q));
  const s = String(when), i = s.indexOf(':'), kind = i < 0 ? s : s.slice(0, i), arg = s.slice(i + 1);
  if (kind === 'plate' || kind === 'switch') return !!q[kind](arg);
  if (kind === 'plates') return list(arg).every((x) => q.plate(x));
  if (kind === 'lit') return list(arg).every((x) => q.lit(x));
  if (kind === 'clear' || kind === 'boss') return !!q[kind]();
  if (kind === 'flag') return !!q.flag(arg);
  if (kind === 'flip') return !!(q.flip && q.flip());
  return false;
}

/** a single step of Pip from tile a to tile b (reach rules): 'walk' (up ≤ 1 digit), 'hop' (up 2), 'drop', 'gap' (two
 *  tiles in a line over one `_`/`~`, landing ≤ 1 digit higher), or null. Terrain only: blocks and doors are the caller's */
export function reachStep(c, a, b) {
  const T = c.tiles, W = T.w, d = b - a, stand = (t) => T.cls[t] === FLOOR || T.cls[t] === DOOR;
  if (T.lv[a] !== T.lv[b] || !stand(a) || !stand(b)) return null;
  const rise = T.dig[b] - T.dig[a];
  if (d === 1 || d === -1 || d === W || d === -W) return rise < 0 ? 'drop' : rise <= 1 ? 'walk' : rise === 2 ? 'hop' : null;
  if ((d === 2 || d === -2 || d === 2 * W || d === -2 * W) && T.cls[a + d / 2] === GAP && T.lv[a + d / 2] === T.lv[a]) return rise <= 1 ? 'gap' : null;
  return null;
}

/** where a block on tile t goes when pushed `dir` (N E S W): the next tile if it is floor of the same height (never
 *  `_ ~ w = ^`, a wall, pillar, chest, a lantern on its post or roots) and not blocked(tile) (other blocks, closed doors), else −1 */
export function canPush(c, t, dir, blocked = () => false) {
  const T = c.tiles, [dx, dz] = DXZ[dir], n = t + dx + dz * T.w, g = String.fromCharCode(T.g[n]);
  if (T.lv[n] !== T.lv[t] || (T.cls[n] !== FLOOR && T.cls[n] !== DOOR) || g === 'w' || g === '=' || g === '^' || (c.rough && c.rough.has(n))) return -1;
  return T.dig[n] === T.dig[t] && !blocked(n) ? n : -1;
}

/** the tile Pip stands on to push a block on tile t `dir` */
export const pushFrom = (c, t, dir) => t - DXZ[dir][0] - DXZ[dir][1] * c.tiles.w;
/** the push rule the solver and the game share (S-053): where block i of `bl` (every block's tile) goes when Pip pushes
 *  it `dir`, else −1. Pip pushes from the block's own height, and a tile is blocked by another block or by a door that
 *  doorPass(tile) says is shut (any door, for a block that `stays` in its room). (Where Pip can stand, and waves, are the caller's: the solver's reach, js/dungeon-puzzle.js
 *  blockHeld) */
export function pushTo(c, bl, i, dir, doorPass) {
  const T = c.tiles;
  if (T.dig[pushFrom(c, bl[i], dir)] !== T.dig[bl[i]]) return -1;
  return canPush(c, bl[i], dir, (t) => bl.indexOf(t) >= 0 || (T.cls[t] === DOOR && ((c.stays && c.stays[i]) || !doorPass(t))));
}

/** the rule the solver and the game share for a wave: is a block of room r held still for Pip on tile `from`? Only for whoever is in
 *  that room himself (r: an index into the rooms; the caller knows that its wave is still to be cleared). In the doorway he has not
 *  started it, so a block left before the door of a wave room on an earlier visit never shuts it */
export const heldFrom = (c, from, r) => c.tiles.room[from] === r;

/** does condition `when` open its door for good once it holds, a cleared wave being part of it? (js/dungeon-puzzle.js forGood) */
const clearsForGood = (when) => { const k = atoms(when).map(([x]) => x); return k.includes('clear') && !k.some((x) => LIVE.includes(x)); };

/** the tile where Pip stands to climb stair `^` e, and where he steps off it (S-075b): the one on its `facing` side when that is
 *  floor beside it, else its own */
export function stairFoot(c, e) {
  if (e.facing == null) return e.t;
  const T = c.tiles, t = e.t + Math.round(Math.sin(e.facing)) + Math.round(Math.cos(e.facing)) * T.w;
  return T.cls[t] === FLOOR && T.lv[t] === T.lv[e.t] && T.dig[t] === T.dig[e.t] ? t : e.t;
}

/** an entity that leads out of the map: `X`, an interior's `u` with somewhere to go, its `^` to another realm */
const isExit = (e) => e.glyph === 'X' || e.kind === 'deck' || e.kind === 'stair';

function fail(errs) { const e = new Error(errs.join('\n')); e.errors = errs; return e; }

/** compile dungeon data (bible #format) → the realm layout */
export function compile(data) {
  const id = data.id, errs = [], warnings = [], legend = data.legend || {}, home = data.kind === 'interior';
  const terrain = home ? TERRAIN.replace('w', '') : TERRAIN, kindOf = (g) => (home && HOME_KIND[g]) || KIND[g] || (g in legend && (EXT[g]?.kind || (THINGS.includes(legend[g]) && legend[g])));
  const ents0 = Object.fromEntries(Object.entries(data.entities || {}).map(([k, v]) => [k, typeof v === 'string' ? { when: v } : v]));
  for (const [name, L] of Object.entries(data.levels || {})) {
    if (!Array.isArray(L?.map) || !L.map.every((s) => typeof s === 'string')) errs.push(`${id}: level ${name} has no map rows`);
    else if (at2(L.at).some((v) => !Number.isInteger(v) || v < 0)) errs.push(`${id}: level ${name} at must be whole tiles ≥ 0`);
  }
  for (const R of data.rooms || []) if (!Array.isArray(R.box) || R.box.length !== 4) errs.push(`${id}: room ${R.id} needs a box [col,row,w,h]`);
  if (data.solution && !(Array.isArray(data.solution) && data.solution.every((s) => Array.isArray(s) && typeof s[0] === 'string'))) errs.push(`${id}: solution must be a list of [action, entityId, dir?] steps`);
  if (errs.length) throw fail(errs);
  const levels = Object.entries(data.levels || {}).map(([name, L], i) => {
    const [ax, az] = at2(L.at), w = Math.max(0, ...L.map.map((s) => s.length));
    return { name, i, ax, az, base: L.base || 0, w, h: L.map.length, rows: L.map.map((s) => s.padEnd(w)) };
  });
  let ext = 0;
  for (const L of levels) ext = Math.max(ext, (L.ax + L.w) * TILE, (L.az + L.h) * TILE);
  const raw = Math.ceil((ext + 2 * MARGIN) / 2) * 2;
  if (raw > 192) throw fail([`${id}: grid ${raw} m over 192`]);
  if (data.size != null && !(Number.isInteger(data.size) && data.size % 2 === 0 && data.size >= raw && data.size <= 192)) throw fail([`${id}: size ${data.size} must be an even number of metres from ${raw} (the map) to 192`]);
  const size = Math.max(48, data.size ?? raw), TW = size / TILE, N = TW * TW, half = size / 2;
  const T = { w: TW, g: new Uint8Array(N).fill(32), cls: new Uint8Array(N), dig: new Int8Array(N), y: new Float32Array(N),
    room: new Int16Array(N).fill(-1), lv: new Int16Array(N).fill(-1), col: new Int16Array(N), row: new Int16Array(N) };
  const wx = (t) => (t % TW) * TILE + 1 - half, wz = (t) => Math.floor(t / TW) * TILE + 1 - half;
  const glyph = (t) => String.fromCharCode(T.g[t]), at = (t) => `(${T.col[t]},${T.row[t]})`;
  for (const L of levels) L.rows.forEach((s, r) => [...s].forEach((g, col) => {
    const t = (r + L.az + 4) * TW + col + L.ax + 4;
    if (g === ' ') return;
    if (T.lv[t] >= 0) errs.push(`${id}: levels ${levels[T.lv[t]].name} and ${L.name} overlap at (${col},${r})`);
    if (!BASE.includes(g) && !(g in legend) && !(home && g in HOME_KIND)) errs.push(`${id}: unknown glyph '${g}' at (${col},${r}) in ${L.name}`);
    T.g[t] = g.charCodeAt(0); T.lv[t] = L.i; T.col[t] = col; T.row[t] = r;
    T.cls[t] = g === '#' || (home && g === 'w') ? WALL : home && g === 'O' ? SOLID : home && g === 'u' ? DOOR : '_~'.includes(g) ? GAP : DOORS.includes(g) || legend[g]?.door || (g in legend && EXT[g]?.door) ? DOOR : SOLIDS.includes(g) ? SOLID : FLOOR;
  }));
  const nb4 = (t) => [t - TW, t + 1, t + TW, t - 1], nb8 = (t) => [t - TW - 1, t - TW, t - TW + 1, t - 1, t + 1, t + TW - 1, t + TW, t + TW + 1];
  const isFloor = (t) => T.lv[t] >= 0 && (glyph(t) === '.' || (glyph(t) >= '1' && glyph(t) <= '9'));
  // heights: terrain glyphs, then entity tiles (rule 8: the most common floor digit of the 8 neighbours, ties upward),
  // then doors (rule 9: the floors they join)
  for (let t = 0; t < N; t++) if (T.lv[t] >= 0 && terrain.includes(glyph(t))) { const g = glyph(t); T.dig[t] = g === 'w' ? -1 : g >= '1' && g <= '9' ? +g : 0; }
  for (let t = 0; t < N; t++) {
    if (T.lv[t] < 0 || terrain.includes(glyph(t)) || T.cls[t] === WALL || T.cls[t] === DOOR) continue;
    const n = new Array(10).fill(0);
    for (const u of nb8(t)) if (T.lv[u] === T.lv[t] && isFloor(u)) n[T.dig[u]]++;
    let best = 0;
    for (let d = 1; d < 10; d++) if (n[d] && n[d] >= n[best]) best = d;
    T.dig[t] = best;
  }
  for (let t = 0; t < N; t++) {
    if (T.cls[t] !== DOOR) continue;
    const hs = nb4(t).filter((u) => T.lv[u] === T.lv[t] && (T.cls[u] === FLOOR || T.cls[u] === SOLID)).map((u) => T.dig[u]);
    if (new Set(hs).size > 1) warnings.push(`${id}: door ${at(t)} joins floors at different heights`);
    T.dig[t] = hs.length ? Math.max(...hs) : 0;
  }
  for (let t = 0; t < N; t++) if (T.lv[t] >= 0) T.y[t] = levels[T.lv[t]].base + (T.cls[t] === GAP ? -PIT_DEPTH : T.dig[t] * STEP);
  // rooms (rule 6): 4-connected regions of floor, gap and solid tiles, matched to the data's boxes
  const regions = [], regOf = new Int32Array(N).fill(-1), inRoom = (t) => T.cls[t] === FLOOR || T.cls[t] === GAP || T.cls[t] === SOLID;
  for (let t = 0; t < N; t++) {
    if (!inRoom(t) || regOf[t] >= 0) continue;
    const reg = { lv: T.lv[t], tiles: [], room: null }, stack = [t];
    regOf[t] = regions.length;
    while (stack.length) {
      const a = stack.pop(); reg.tiles.push(a);
      for (const b of nb4(a)) if (inRoom(b) && regOf[b] < 0 && T.lv[b] === reg.lv) { regOf[b] = regions.length; stack.push(b); }
    }
    reg.tiles.sort((a, b) => a - b);
    regions.push(reg);
  }
  const rooms = (data.rooms || []).map((R, ri) => {
    const L = levels.find((l) => l.name === R.level), [bc, br, bw, bh] = R.box;
    if (!L) { errs.push(`${id}: room ${R.id} is on unknown level ${R.level}`); return null; }
    const n = new Map();
    for (let r = br + 1; r < br + bh - 1; r++) for (let col = bc + 1; col < bc + bw - 1; col++) {
      const g = regOf[(r + L.az + 4) * TW + col + L.ax + 4];
      if (g >= 0 && regions[g].lv === L.i) n.set(g, (n.get(g) || 0) + 1);
    }
    const gi = [...n.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0], reg = regions[gi];
    let found = [];
    if (reg) {
      const cs = reg.tiles.map((t) => T.col[t]), rs = reg.tiles.map((t) => T.row[t]);
      const c0 = Math.min(...cs), r0 = Math.min(...rs);
      found = [c0 - 1, r0 - 1, Math.max(...cs) - c0 + 3, Math.max(...rs) - r0 + 3];
      if (reg.room != null) errs.push(`${id}: rooms ${data.rooms[reg.room].id} and ${R.id} claim the same tiles`);
      else { reg.room = ri; for (const t of reg.tiles) T.room[t] = ri; }
    }
    if (found.join() !== R.box.join()) errs.push(`${id}: room ${R.id} box [${R.box.join(',')}] does not match its tiles (found [${found.join(',')}])`);
    const x = (bc + L.ax) * TILE + MARGIN - half + bw, z = (br + L.az) * TILE + MARGIN - half + bh;
    return { id: R.id, name: R.name || R.id, level: R.level, box: R.box, cells: reg ? reg.tiles : [], dark: !!R.dark, ceil: R.ceil ?? CEIL, ...(R.echo ? { echo: R.echo } : {}), ...(R.bright != null ? { bright: R.bright } : {}),
      ...(R.back ? { back: { x: wx((R.back[1] + L.az + 4) * TW + R.back[0] + L.ax + 4), z: wz((R.back[1] + L.az + 4) * TW + R.back[0] + L.ax + 4), facing: R.facing ?? 0, t: (R.back[1] + L.az + 4) * TW + R.back[0] + L.ax + 4 } } : {}),
      centre: { x, z }, _y: L.base + (R.ceil ?? CEIL), _hx: bw, _hz: bh };
  });
  for (const reg of regions) if (reg.room == null) errs.push(`${id}: tiles at ${at(reg.tiles[0])} belong to no room`);
  if (errs.length) throw fail(errs);
  // entities (rule 5): <room>:<glyph><n> in reading order per room; a door belongs to the room above, else left
  // (S-093b: but for the tiles `first` names)
  const ents = {}, count = {}, first = Object.entries(data.first || {}).flatMap(([k, L]) => { count[k] = L.length; return L.map(([col, row], i) => ({ k, col, row, n: i + 1, met: false })); });
  for (const L of levels) for (let r = 0; r < L.h; r++) for (let col = 0; col < L.w; col++) {
    const t = (r + L.az + 4) * TW + col + L.ax + 4, g = glyph(t);
    if (T.lv[t] !== L.i || '# '.includes(g) || terrain.includes(g)) continue;
    let ri = T.room[t];
    if (T.cls[t] === DOOR || T.cls[t] === WALL) {   // (WALL: an interior's window, by the room it looks into)
      const [up, right, down, left] = nb4(t).map((u) => (T.lv[u] === L.i ? T.room[u] : -1));
      ri = up >= 0 && down >= 0 ? up : left >= 0 && right >= 0 ? left : [up, left, down, right].find((x) => x >= 0) ?? -1;
      if (ri < 0) { errs.push(`${id}: ${T.cls[t] === WALL ? 'window' : 'door'} ${at(t)} joins no room`); continue; }
    }
    const room = rooms[ri].id, k = room + ':' + g, own = first.find((q) => q.k === k && q.col === col && q.row === r);
    if (own) own.met = true;
    const eid = `${k}${own ? own.n : (count[k] = (count[k] || 0) + 1)}`;
    ents[eid] = { id: eid, glyph: g, kind: kindOf(g) || legend[g]?.kind || legend[g], col, row: r, x: wx(t), z: wz(t), y: T.y[t], room, level: L.name,
      t, ...(data.chests || {})[eid], ...ents0[eid] };
    if (ents[eid].off) { ents[eid].x += ents[eid].off[0]; ents[eid].z += ents[eid].off[1]; }   // (S-077: a thing beside its tile's middle, m)
    if (!kindOf(g)) warnings.push(`${id}: ${eid} glyph '${g}' has no solver rule; treated as ${T.cls[t] === DOOR ? 'a closed door' : 'floor'}`);
  }
  for (const q of first) if (!q.met) errs.push(`${id}: first ${q.k} (${q.col},${q.row}) is no such tile`);
  // hidden bridges (S-060): `=` tiles that are a pit until the entity's condition has held
  const sunk = new Map();   // (its tiles → what they are while it is down)
  for (const [eid, v] of Object.entries(ents0)) {
    if (v.kind !== 'bridge' || ents[eid]) continue;
    const ri = rooms.findIndex((R) => R.id === eid.split(':')[0]), L = ri >= 0 && levels.find((l) => l.name === rooms[ri].level);
    if (!L || !eid.split(':')[1]) { errs.push(`${id}: bridge ${eid} names no room (its id is <room>:<name>)`); continue; }
    if (v.when == null || v.when === 'always') errs.push(`${id}: ${eid} is a hidden bridge: it needs the condition that raises it (when)`);
    const ts = Array.isArray(v.tiles) ? v.tiles.map((p) => (Array.isArray(p) ? (p[1] + L.az + 4) * TW + p[0] + L.ax + 4 : -1)) : rooms[ri].cells.filter((t) => glyph(t) === '=');
    if (v.live && (atoms(v.when).some(([k]) => !LIVE.includes(k) && k !== 'lit') || !atoms(v.when).some(([k]) => LIVE.includes(k)))) errs.push(`${id}: ${eid} is a live bridge: its when may only name plates and switches, and lanterns beside them`);
    if (v.stays != null && !(v.live && v.stays === 'across')) errs.push(`${id}: ${eid} stays ${v.stays}: only a live bridge may, 'across'`);
    if (!ts.length) errs.push(`${id}: ${eid} has no = tiles in ${rooms[ri].id}`);
    ts.forEach((t, i) => { if (T.room[t] !== ri || glyph(t) !== '=' || sunk.has(t)) errs.push(`${id}: ${eid} tile (${Array.isArray(v.tiles) ? v.tiles[i] : at(t)}) is not a free = of ${rooms[ri].id}`); sunk.set(t, CELL_PIT); });
    if (ts.some((t) => T.room[t] !== ri)) continue;
    for (const t of ts) { T.cls[t] = GAP; T.y[t] = L.base - PIT_DEPTH; }
    const m = ts.length || 1, water = ts.some((t) => nb4(t).some((u) => T.lv[u] === L.i && glyph(u) === '~'));   // (S-077)
    if (water) for (const t of ts) sunk.set(t, CELL_DEEP);
    if (ts.length) ents[eid] = { glyph: '=', ...v, ...(water ? { water } : {}), id: eid, col: T.col[ts[0]], row: T.row[ts[0]], x: ts.reduce((s, t) => s + wx(t), 0) / m, z: ts.reduce((s, t) => s + wz(t), 0) / m, y: L.base, room: rooms[ri].id, level: L.name, t: ts[0], tiles: ts };
  }
  for (const k of [...Object.keys(ents0), ...Object.keys(data.chests || {})]) if (!ents[k]) errs.push(`${id}: ${k} is named in the data but is not on the map`);
  for (const R of data.rooms || []) if (R.echo && !(Array.isArray(R.echo) && R.echo.length === 2 && R.echo[0] > 0 && R.echo[0] <= 1 && R.echo[1] <= 0)) errs.push(`${id}: room ${R.id} echo must be [seconds up to 1, dB up to 0]`);
  for (const R of rooms) {   // S-077
    for (const [kind, arg] of atoms(R.bright)) {
      if (!BRIGHT.includes(kind)) errs.push(`${id}: room ${R.id} bright ${fmtWhen(R.bright)} may only ask ${BRIGHT.join(', ')}`);
      else if (kind === 'lit') for (const x of list(arg)) if (!ents[x] || !COND.lit.includes(ents[x].glyph)) errs.push(`${id}: room ${R.id} bright names unknown lantern ${x}`);
    }
    if (R.back && T.cls[R.back.t] !== FLOOR) errs.push(`${id}: room ${R.id} back is not on floor`);
  }
  const checkWhen = (what, when) => {
    for (const [kind, arg] of atoms(when)) {
      if (!(kind in COND)) errs.push(`${id}: ${what} condition ${fmtWhen(when)} has unknown kind ${kind}`);
      else if (COND[kind]) for (const x of list(arg)) if (!ents[x] || !COND[kind].includes(ents[x].glyph)) errs.push(`${id}: ${what} condition ${fmtWhen(when)} names unknown ${x}`);
    }
  };
  for (const [eid, e] of Object.entries(ents)) {
    if (e.kind === 'item' && typeof e.item !== 'string') errs.push(`${id}: ${eid} names no item`);
    if (e.kind === 'npc' && typeof e.who !== 'string') errs.push(`${id}: ${eid} names nobody (who)`);
    if (e.kind === 'curio' && !(e.name && e.say)) errs.push(`${id}: ${eid} needs a name and what it says`);
    if (e.near && e.kind !== 'glowbud') errs.push(`${id}: ${eid} is no glowbud: nothing opens it by light alone`);
    if (e.glyph === 'D' && e.when == null) warnings.push(`${id}: ${eid} has no condition; it is always open`);
    checkWhen(eid, e.when);
    if (e.reliquary) {   // S-093b
      if (!PICKUPS.includes(e.glyph)) errs.push(`${id}: ${eid} is no prize: it has no reliquary`);
      if (e.reliquary.when == null) errs.push(`${id}: ${eid} has a reliquary that nothing opens (when)`);
      checkWhen(`${eid} reliquary`, e.reliquary.when);
    }
    if (e.log != null && !(e.glyph === '?' && Number.isInteger(e.log) && e.log > 0)) errs.push(`${id}: ${eid} log ${e.log} is no Lamp Log on a ?`);
    if (e.trace != null && !(e.glyph === '?' && typeof e.trace === 'string')) errs.push(`${id}: ${eid} trace is no lamp on a ?`);
    if (e.kind === 'glowbud') {
      if (e.lit != null && !Array.isArray(e.lit)) errs.push(`${id}: ${eid} lit must be a list of lantern ids`);
      else for (const x of e.lit || []) if (!ents[x] || !COND.lit.includes(ents[x].glyph)) errs.push(`${id}: ${eid} lit names unknown lantern ${x}`);
      if (e.when != null) errs.push(`${id}: ${eid} is a glowbud door: it opens by lit and lanternOnly, not when`);
    }
    if (e.kind === 'pitplate' && e.glyph !== 'P') errs.push(`${id}: ${eid} is a pitplate but no P`);
    if (e.glyph === '^' && !(home && e.to)) {
      const far = String(e.pair ?? '').split(':')[0];
      if (!ents[e.pair] && far && Object.keys(data.levelsToCome || {}).length && !rooms.some((R) => R.id === far)) e.sealed = true;   // (its room is still to come)
      else if (!ents[e.pair]) errs.push(`${id}: ${eid} warp pair ${e.pair} is not on the map`);
      if (!home && (e.sealed || e.when != null || e.lanternOnly === true || e.up === true)) { e.kind = 'hatch'; T.cls[e.t] = SOLID; }
    }
    if (e.lampsOnly && budWhen(e) == null) errs.push(`${id}: ${eid} opens by its lanterns only (lampsOnly), but its lit list names none`);
    for (const x of e.lights || []) if (ents[x]?.glyph !== 'l') errs.push(`${id}: ${eid} lights unknown lantern ${x}`);
  }
  // a prop on the tile a hop comes down on: Pip meets its side in the air and slides into the pit, and it is what he hops over for
  for (const e of Object.values(ents)) if (T.cls[e.t] === SOLID) for (const d of [-TW, 1, TW, -1]) {
    const a = e.t - 2 * d;
    if (T.cls[e.t - d] === GAP && T.cls[a] === FLOOR && T.lv[a] === T.lv[e.t] && T.dig[e.t] - T.dig[a] <= 1) warnings.push(`${id}: ${e.id} stands where the hop over ${at(e.t - d)} comes down`);
  }
  // the flip (S-060b): the one switch that has it, what it shuts, and each entity's fields after it
  const flips = Object.values(ents).filter((e) => e.flip), F = data.flip || {}, flip = flips[0] ? { ent: flips[0].id, flag: String(flips[0].flip), shut: F.shut || [], then: F.then || {}, cues: F.cues || {} } : null;
  if (flips.length > 1) errs.push(`${id}: ${flips[1].id} is a second flip (one a dungeon)`);
  for (const e of flips) if (e.glyph !== 's') errs.push(`${id}: ${e.id} has a flip but is no switch s`);
  if (!flip && (data.flip || Object.values(ents).some((e) => atoms(e.when).some(([k]) => k === 'flip')))) errs.push(`${id}: no switch has a flip`);
  if (flip) {
    for (const x of flip.shut) if (!ents[x] || !(ents[x].kind === 'bridge' || 'lgDs^'.includes(ents[x].glyph))) errs.push(`${id}: the flip shuts ${x}, which is no lantern, door, hatch, switch or bridge`);
    for (const [x, o] of Object.entries(flip.then)) {
      if (!ents[x]) { errs.push(`${id}: the flip changes unknown ${x}`); continue; }
      const a = (ents[x].after = { ...ents[x], ...o }), names = [...(a.lit || []), ...(a.lights || []), ...atoms(a.when).filter(([k]) => COND[k]).flatMap(([, v]) => list(v))];
      for (const y of names) if (!ents[y]) errs.push(`${id}: after the flip ${x} names unknown ${y}`);
    }
    for (const r of Object.keys(flip.cues)) if (!rooms.some((R) => R.id === r)) errs.push(`${id}: the flip's cue names unknown room ${r}`);
    // (a door its lanterns opened stays open for good in the game: one that is to close with them must be named)
    for (const e of Object.values(ents)) if (e.glyph !== 'l' && !flip.shut.includes(e.id)) for (const x of [...(Array.isArray(e.lit) ? e.lit : []), ...condIds(e.when, 'lit')]) {
      if (flip.shut.includes(x)) { errs.push(`${id}: the flip puts out ${x}, which ${e.id} listens to: name it in shut too`); break; }
    }
  }
  if (home) {
    if (Object.keys(data.spawns || {}).length || Object.values(ents).some((e) => 'eM'.includes(e.glyph))) errs.push(`${id}: an interior has no enemies (spawns, e or M)`);
    // a `u` with nowhere to go yet is the wall it stands in
    for (const e of Object.values(ents)) {
      if (e.kind !== 'deck' || e.to) continue;
      T.cls[e.t] = WALL; T.dig[e.t] = 0; T.y[e.t] = levels[T.lv[e.t]].base;
      delete ents[e.id];
    }
    // a stair to another realm is a hole in the floor: used from the tiles beside it, never stood on
    for (const e of Object.values(ents)) if (e.glyph === '^' && e.to) { e.kind = 'stair'; T.cls[e.t] = SOLID; }
  }
  /** S-059: tile [col, row] (the room's level's own) of a wave with `at: [[col, row], …]` → its point: on the room's floor, or
   *  over its pit for a flyer */
  const wavePoint = (room, ri, w, p) => {
    const L = ri >= 0 && levels.find((l) => l.name === rooms[ri].level), t = L && Array.isArray(p) ? (p[1] + L.az + 4) * TW + p[0] + L.ax + 4 : -1;
    const ok = t >= 0 && T.room[t] === ri && (T.cls[t] === FLOOR || (T.cls[t] === GAP && !!ENEMY[w.species]?.flying));
    if (!ok) { errs.push(`${id}: spawns ${room} wave ${w.wave ?? 1} (${w.species}) cannot start at (${p})`); return null; }
    return { x: wx(t), z: wz(t) };
  };
  const waves = {};
  for (const [room, list0] of Object.entries(data.spawns || {})) {
    if (!rooms.some((R) => R.id === room)) errs.push(`${id}: spawns name unknown room ${room}`);
    const ri = rooms.findIndex((R) => R.id === room), whens = new Set(list0.filter((w) => w.when != null).map((w) => fmtWhen(w.when)));
    if (whens.size > 1) errs.push(`${id}: spawns ${room} wait for more than one thing (one when a room)`);
    for (const w of list0) checkWhen(`spawns ${room}`, w.when);
    waves[room] = list0.map((w) => ({ ...w, points: Array.isArray(w.at) ? w.at.map((p) => wavePoint(room, ri, w, p)).filter(Boolean)
      : Object.values(ents).filter((e) => e.room === room && e.glyph === (w.at || 'e')).map((e) => ({ x: e.x, z: e.z })) }));
  }
  const D0 = data.dress || {}, dress = { walls: { ...D0.walls }, curtains: [], drips: D0.drips === true, ...(D0.roots ? { roots: [] } : {}), ...(D0.props ? { props: [] } : {}) };
  for (const room of Object.keys(dress.walls)) if (!rooms.some((R) => R.id === room)) errs.push(`${id}: dress names unknown room ${room}`);
  for (const [room, spots] of Object.entries(D0.curtains || {})) {
    const ri = rooms.findIndex((R) => R.id === room), L = ri >= 0 && levels.find((l) => l.name === rooms[ri].level);
    if (!L) { errs.push(`${id}: dress names unknown room ${room}`); continue; }
    for (const [col, r] of spots) {
      const t = (r + L.az + 4) * TW + col + L.ax + 4;
      if (T.room[t] !== ri) errs.push(`${id}: dress curtain ${room} (${col},${r}) is not over that room's floor`);
      else dress.curtains.push({ room, x: wx(t), z: wz(t), y: L.base + Math.min(CEIL, rooms[ri].ceil) });   // (a higher ceiling is out of sight)
    }
  }
  for (const q of D0.roots || []) {
    const e = ents[q.ent];
    if (!e) errs.push(`${id}: dress root ${q.piece} names unknown entity ${q.ent}`);
    else dress.roots.push({ piece: q.piece, room: e.room, x: e.x, y: e.y, z: e.z });
  }
  for (const q of D0.props || []) {   // S-077
    const ri = rooms.findIndex((R) => R.id === q.room), L = ri >= 0 && levels.find((l) => l.name === rooms[ri].level), t = L ? (q.at[1] + L.az + 4) * TW + q.at[0] + L.ax + 4 : -1;
    if (t < 0 || T.room[t] !== ri) { errs.push(`${id}: dress ${q.piece} (${q.at}) is not in room ${q.room}`); continue; }
    dress.props.push({ piece: q.piece, room: q.room, x: wx(t) + (q.off?.[0] || 0), z: wz(t) + (q.off?.[1] || 0), y: L.base + (T.cls[t] === GAP ? 0 : T.dig[t] * STEP) + (q.y || 0), rot: ((q.rot || 0) * Math.PI) / 180 });
  }
  // S-093: the low walls, and the lights that no wall holds
  const low = new Set();
  for (const [room, spots] of Object.entries(data.low || {})) {
    const ri = rooms.findIndex((R) => R.id === room), L = ri >= 0 && levels.find((l) => l.name === rooms[ri].level);
    if (!L) { errs.push(`${id}: low walls name unknown room ${room}`); continue; }
    for (const [col, r] of spots) {
      const t = (r + L.az + 4) * TW + col + L.ax + 4;
      if (T.lv[t] !== L.i || glyph(t) !== '#') errs.push(`${id}: low wall ${room} (${col},${r}) is no wall`);
      else low.add(t);
    }
    // (nothing but the room itself on every side: over a low wall one sees into no other room, and not out of the map)
    for (const [col, r] of spots) { const t = (r + L.az + 4) * TW + col + L.ax + 4; if (low.has(t) && nb4(t).some((u) => T.room[u] !== ri && !low.has(u))) errs.push(`${id}: low wall ${room} (${col},${r}) does not stand free in that room`); }
  }
  const posts = new Set(Object.values(ents).filter((e) => 'lt'.includes(e.glyph) && kindOf(e.glyph) && !nb4(e.t).some((u) => T.lv[u] >= 0 && T.cls[u] === WALL && !low.has(u))).map((e) => e.t));
  const rough = new Set(posts);
  for (const [room, spots] of Object.entries(data.rough || {})) {
    const ri = rooms.findIndex((R) => R.id === room), L = ri >= 0 && levels.find((l) => l.name === rooms[ri].level);
    if (!L) { errs.push(`${id}: rough floor names unknown room ${room}`); continue; }
    for (const [col, r] of spots) {
      const t = (r + L.az + 4) * TW + col + L.ax + 4;
      if (T.room[t] !== ri || (!isFloor(t) && glyph(t) !== '@')) errs.push(`${id}: rough ${room} (${col},${r}) is not plain floor of that room`);
      else rough.add(t);
    }
  }
  const entry = Object.values(ents).find((e) => e.glyph === '@');
  if (!entry) errs.push(`${id}: no entry '@'`);
  if (errs.length) throw fail(errs);
  // walls: greedy rectangles of '#' per level; a box's top is 3.2 m over the highest floor tile beside it (S-093: a low one's LOW_H; its cells
  // still say 3.2 over its foot, which is how every reader finds that)
  const walls = [], used = new Uint8Array(N), isWall = (t, L, lo) => T.lv[t] === L.i && T.cls[t] === WALL && !used[t] && low.has(t) === lo;
  const beside = (t) => Math.max(0, ...nb8(t).filter((u) => T.lv[u] === T.lv[t] && T.cls[u] !== WALL && T.cls[u] !== GAP && T.cls[u] !== VOID).map((u) => T.dig[u] * STEP));
  for (const L of levels) for (let r = 0; r < L.h; r++) for (let col = 0; col < L.w; col++) {
    const t = (r + L.az + 4) * TW + col + L.ax + 4;
    const lo = low.has(t);
    if (!isWall(t, L, lo)) continue;
    let w = 1, h = 1;
    while (col + w < L.w && isWall(t + w, L, lo)) w++;
    for (;;) { const s = t + h * TW; let ok = r + h < L.h; for (let i = 0; ok && i < w; i++) ok = isWall(s + i, L, lo); if (!ok) break; h++; }
    let top = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { used[t + j * TW + i] = 1; top = Math.max(top, beside(t + j * TW + i)); }
    walls.push({ x: wx(t) - 1 + w, z: wz(t) - 1 + h, hx: w, hz: h, h: L.base + (lo ? LOW_H : WALL_H) + top, _top: L.base + WALL_H + top, _t: t, _w: w, _h: h, ...(lo ? { low: true } : {}) });
  }
  if (walls.length > 300) warnings.push(`${id}: ${walls.length} wall boxes (over 300)`);
  // the 1 m cells
  const cells = { n: size, H: new Float32Array(size * size).fill(-4), walk: new Uint8Array(size * size), tile: new Int16Array(size * size).fill(-1),
    kind: new Uint8Array(size * size) };
  const paint = (t, H) => {
    const i0 = (t % TW) * 2, j0 = Math.floor(t / TW) * 2, kind = T.cls[t] === WALL ? 0 : sunk.get(t) || CELL[glyph(t)] || 0;
    for (let j = j0; j < j0 + 2; j++) for (let i = i0; i < i0 + 2; i++) { const k = j * size + i; cells.H[k] = H; cells.tile[k] = t; cells.kind[k] = kind; cells.walk[k] = T.cls[t] === FLOOR || T.cls[t] === DOOR ? 1 : 0; }
  };
  for (let t = 0; t < N; t++) if (T.lv[t] >= 0) paint(t, T.y[t]);
  for (const W of walls) for (let j = 0; j < W._h; j++) for (let i = 0; i < W._w; i++) paint(W._t + j * TW + i, W._top);
  // where Pip stands to take a `^` and as he comes out of it: on it (or on the floor it faces: stairFoot), or beside a hatch, the side it opens to first
  for (const e of Object.values(ents)) {
    if (e.glyph !== '^' || e.kind === 'stair') continue;
    const R = rooms.find((r) => r.id === e.room), f = e.facing ?? Math.round(Math.atan2(R.centre.x - e.x, R.centre.z - e.z) / (Math.PI / 2)) * (Math.PI / 2);
    const way = (u) => (((u % TW) - (e.t % TW)) * Math.sin(f)) + ((Math.floor(u / TW) - Math.floor(e.t / TW)) * Math.cos(f));
    e.lands = e.kind === 'hatch' ? nb4(e.t).filter((u) => T.lv[u] === T.lv[e.t] && T.cls[u] === FLOOR && Math.abs(T.dig[u] - T.dig[e.t]) <= 1).sort((a, b) => way(b) - way(a)) : [stairFoot({ tiles: T }, e)];
  }
  // S-093b: what lies beyond a bridge that stays once he is over: all he can walk to from its far end but by it
  for (const e of Object.values(ents)) if (e.stays === 'across') {
    const last = e.tiles.at(-1), before = e.tiles.at(-2), own = new Set(e.tiles), ways = nb4(last).filter((u) => !own.has(u) && T.lv[u] === T.lv[last] && T.cls[u] === FLOOR);
    const far = ways.find((u) => before != null && u - last === last - before) ?? ways[0], seen = new Set(far == null ? [] : [far]);
    for (const t of seen) for (const u of nb4(t)) if (T.lv[u] === T.lv[t] && (T.cls[u] === FLOOR || T.cls[u] === DOOR) && !own.has(u)) seen.add(u);
    if (!seen.size || seen.has(entry.t)) throw fail([`${id}: ${e.id} stays across, but there is no far side that only it leads to`]);
    e.beyond = seen;
  }
  const E = Object.values(ents), X0 = E.find((x) => x.glyph === 'X' && x.room === entry.room);
  // where Pip is put down: on `@`, or data.entryIn m further on, the way he looks (room for a camera behind him)
  const enter = entry.facing ?? (X0 ? Math.atan2(entry.x - X0.x, entry.z - X0.z) : 0), k = data.entryIn || 0;
  return {
    id, kind: data.kind || 'dungeon', size, cells, tiles: T, warnings, needsOnEntry: data.needsOnEntry || [], solution: data.solution || null,
    rooms: rooms.map(({ _y, _hx, _hz, ...R }) => R),
    walls: walls.map(({ _top, _t, _w, _h, ...w }) => w),
    ceilings: rooms.map((R) => ({ room: R.id, x: R.centre.x, z: R.centre.z, hx: R._hx, hz: R._hz, y: R._y })),
    ents,
    spawns: { entry: { x: k ? +(entry.x + Math.sin(enter) * k).toFixed(3) : entry.x, z: k ? +(entry.z + Math.cos(enter) * k).toFixed(3) : entry.z, facing: enter } },
    exits: E.filter(isExit).map((e) => ({ id: e.id, x: e.x, z: e.z, to: e.to || { realm: data.parent, door: data.door } })),
    warps: E.filter((e) => e.glyph === '^' && e.kind !== 'stair' && !e.sealed).map((e) => ({ id: e.id, pair: e.pair })),
    lamps: E.filter((e) => e.glyph === 't' || e.glyph === 'l').map((e) => ({ x: e.x, y: e.y + LAMP_Y, z: e.z, id: e.id })),
    waves, flip, dress, ...(low.size ? { low } : {}), ...(posts.size ? { posts } : {}), ...(rough.size ? { rough } : {}),
    stays: E.filter((e) => e.glyph === 'b').map((e) => e.stays === true),
  };
}

const SAFE = { take: 1, open: 1, kindle: 1, clear: 1 };
const PAST = { take: 'taken', unlock: 'unlocked', open: 'opened', hit: 'hit', kindle: 'kindled', pull: 'pulled', warp: 'taken', clear: 'cleared' };

/** the solver's rules on compiled dungeon c, a move at a time (S-060b: solve(), replay() and the checks of the game against them
 *  share it) → { c, start() → { f, bl, pos }, region, moves, raise, view, … }. f: the flags (keys taken, locks opened, chests
 *  opened, switches on, lanterns lit, waves cleared, buds and hatches opened by hand, bridges up, the flip), bl: each block's tile */
export function machine(c, opts = {}) {
  const E = Object.values(c.ents), bridges = E.filter((e) => e.kind === 'bridge'), deckAt = new Map(bridges.flatMap((e, i) => e.tiles.map((t) => [t, i])));
  // a hidden bridge's tiles are floor here, passable once it is up (region's pass), and still a gap to hop over
  if (deckAt.size) { const cls = c.tiles.cls.slice(); for (const t of deckAt.keys()) cls[t] = FLOOR; c = { ...c, tiles: { ...c.tiles, cls } }; }
  const T = c.tiles, W = T.w, N = T.g.length, id = c.id, warnings = [];
  const by = (gs) => E.filter((e) => gs.includes(e.glyph)), at = (e) => `(${e.col},${e.row})`;
  const keys = by('k'), locks = by('LB'), chests = by(CHESTS + PICKUPS), sws = by('s'), lans = by('l'), blocks = by('b');
  const exits = E.filter(isExit), bdoors = by('B'), levers = by('r'), warps = by('^').filter((e) => e.kind !== 'stair');
  const stay = E.filter((e) => e.glyph === 'D' && [e.when ?? [], e.after?.when ?? []].some(clearsForGood));   // (doors a cleared wave opens for good)
  const buds = E.filter((e) => e.kind === 'glowbud'), lids = warps.filter((e) => e.kind === 'hatch' && !e.sealed), ways = warps.filter((e) => !e.sealed);
  const roomIx = Object.fromEntries(c.rooms.map((R, i) => [R.id, i]));
  const waveRooms = c.rooms.filter((R) => c.waves[R.id]?.length || E.some((e) => e.glyph === 'M' && e.room === R.id)).map((R) => R.id);
  const oL = keys.length, oC = oL + locks.length, oS = oC + chests.length, ol = oS + sws.length, oW = ol + lans.length, oG = oW + waveRooms.length, oB = oG + buds.length, oH = oB + bridges.length, oD = oH + lids.length, oF = oD + stay.length, oR = oF + 1, oA = oR + chests.length, NF = oA + waveRooms.length;   // (oR: a prize's reliquary open, oA: a wave that waits for something has begun)
  const ix = (arr) => Object.fromEntries(arr.map((e, i) => [e.id, i])), sI = ix(sws), lI = ix(lans), lockI = ix(locks), budI = ix(buds), lidI = ix(lids), brI = ix(bridges), stayI = ix(stay);
  const cur = (e, f) => now(e, f[oF] === 1);   // (an entity's fields change with the flip)
  const isGhost = (sp) => (opts.ghosts ? opts.ghosts.includes(sp) : ENEMY[sp]?.archetype === 'ghost');
  const ghostRoom = Object.fromEntries(waveRooms.map((r) => [r, (c.waves[r] || []).some((w) => isGhost(w.species))])), lampOnly = Object.fromEntries(waveRooms.map((r) => [r, (c.waves[r] || []).some((w) => w.lamp)]));
  const waits = Object.fromEntries(waveRooms.map((r) => [r, waveWhen(c, r)])), begun = (f, r) => waits[r] == null || f[oA + waveRooms.indexOf(r)] === 1;
  let flagWarned = false;
  const flag = (name) => {
    if (opts.flags) return opts.flags.includes(name);
    if (!flagWarned) { warnings.push(`${id}: flags are assumed set (flag:${name})`); flagWarned = true; }
    return true;
  };
  const nb4 = (t) => [t - W, t + 1, t + W, t - 1];
  const sideRooms = (t) => [...new Set(nb4(t).filter((u) => T.lv[u] === T.lv[t]).map((u) => T.room[u]).filter((r) => r >= 0).map((r) => c.rooms[r].id))];
  // a clear (boss) door opens once a wave (boss) room beside it is cleared: the far one is cleared from inside
  const cleared = (f, rooms, M) => { const rs = rooms.filter((r) => waveRooms.includes(r) && (!M || E.some((e) => e.glyph === 'M' && e.room === r))); return !rs.length || rs.some((r) => f[oW + waveRooms.indexOf(r)]); };
  const blockAt = (bl, t) => bl.indexOf(t);
  const q = (f, bl, rooms, R) => ({
    plate: (x) => { const p = c.ents[x]; return p.kind !== 'pitplate' && (blockAt(bl, p.t) >= 0 || (!!R && p.glyph === 'p' && R[p.t] === 1)); },
    switch: (x) => f[oS + sI[x]] === 1, lit: (x) => c.ents[x].glyph === 't' || f[ol + lI[x]] === 1,
    clear: () => cleared(f, rooms, false), boss: () => cleared(f, rooms, true), flag, flip: () => f[oF] === 1,
  });
  /** glowbud door e is open: kindled, or all the lanterns it listens to are lit */
  const budOpen = (e, f, bl) => { const w = budWhen(cur(e, f)); return f[oG + budI[e.id]] === 1 || (w != null && doorOpen(w, q(f, bl, sides.get(e.t)))); };
  const doorPass = (e, f, bl) => (e.kind === 'glowbud' ? budOpen(e, f, bl) : e.glyph === 'X' || e.glyph === 'O' || e.kind === 'deck' ? true : e.glyph === 'D' ? f[oD + stayI[e.id]] === 1 || doorOpen(cur(e, f).when, q(f, bl, sides.get(e.t))) : f[oL + lockI[e.id]] === 1);
  const entAt = new Map(E.flatMap((e) => (e.tiles || [e.t]).map((t) => [t, e]))), heard = new Set(E.flatMap((e) => condIds([e.when ?? [], e.after?.when ?? [], waveWhen(c, e.room) ?? []], 'switch')));
  // (a switch only reliquaries listen to: they open once and for good, so nobody loses by its being on, and a second hit is no move worth following)
  const cageOnly = new Set(E.flatMap((e) => condIds(e.reliquary?.when ?? [], 'switch')).filter((x) => !heard.has(x)));
  const sides = new Map(E.filter((e) => T.cls[e.t] === DOOR).map((e) => [e.t, sideRooms(e.t)]));
  // Pip's static steps (reach rules) per standable tile, forward and backward; a search then checks only doors and blocks
  const fwd = [], bwd = [], deck = new Int16Array(N).fill(-1);   // (deck: the bridge of a hidden bridge's tile)
  for (let a = 0; a < N; a++) if (T.cls[a] === FLOOR || T.cls[a] === DOOR) { fwd[a] = []; bwd[a] = []; }
  for (const [t, i] of deckAt) deck[t] = i;
  fwd.forEach((out, a) => {
    for (const d of [-W, 1, W, -1]) {
      const b = T.cls[a + d] === GAP ? a + 2 * d : a + d;
      if (fwd[b] && reachStep(c, a, b)) { out.push(b); bwd[b].push(a); }
      const o = a + 2 * d;   // (over a bridge's tile: reachStep's own rule for a gap)
      if (deck[a + d] >= 0 && T.lv[a + d] === T.lv[a] && fwd[o] && T.lv[o] === T.lv[a] && T.dig[o] - T.dig[a] <= 1) { out.push(o); bwd[o].push(a); }
    }
  });
  /** hidden bridge i is up: raised for good, or, a live one, while its condition holds */
  const deckUp = (i, f, bl) => (f[oB + i] === 1 || (!!bridges[i].live && doorOpen(cur(bridges[i], f).when, q(f, bl, [bridges[i].room]))));
  /** stair e can be taken now: nothing shuts it, its lid is open, or its condition holds */
  const wayOpen = (e, f, bl) => (cur(e, f).lanternOnly ? f[oH + lidI[e.id]] === 1 : doorOpen(cur(e, f).when, q(f, bl, [e.room])));
  /** the tiles stair e is taken from: its lands. And where Pip then stands: the first of its pair's that
   *  no block is on (`taken` holds them), −1: none */
  const landing = (e) => { for (const t of c.ents[e.pair].lands) if (!taken[t]) return t; return -1; };
  const usedAt = new Map(), landsAt = new Map(), foot = new Uint8Array(N), put = (m, t, e) => { foot[t] = 1; if (m.has(t)) m.get(t).push(e); else m.set(t, [e]); };
  for (const e of ways) { for (const t of e.lands) put(usedAt, t, e); for (const t of c.ents[e.pair].lands) put(landsAt, t, e); }   // (foot: any of these)
  /** the tiles Pip reaches from pos (dir fwd), or that reach pos inside R (dir bwd): only pos itself when nobody can walk onto it, a
   *  doorway that shut while he stood in it (he may leave it either way, and not come back) */
  const stack = new Int32Array(N), taken = new Uint8Array(N);   // (scratch: the search's stack, the tiles blocks stand on)
  const region = (pos, f, bl, adj = fwd, within = null) => {
    const R = new Uint8Array(N), doors = new Map();
    const door = (t) => { let o = doors.get(t); if (o === undefined) doors.set(t, (o = doorPass(entAt.get(t), f, bl))); return o; };
    for (let i = 0; i < bl.length; i++) taken[bl[i]] = 1;
    const open = (t) => (T.cls[t] === FLOOR ? deck[t] < 0 || deckUp(deck[t], f, bl) : door(t));
    R[pos] = 1; stack[0] = pos;
    for (let n = adj === bwd && (taken[pos] || !open(pos)) ? 0 : 1; n > 0;) {
      const at0 = stack[--n], out = adj[at0];
      if (foot[at0]) for (const e of (adj === fwd ? usedAt : landsAt).get(at0) || []) {   // a stair: on to where it comes out, or (backward) from where it is taken
        if (!wayOpen(e, f, bl)) continue;
        const b = landing(e);
        for (const u of adj === fwd ? [b] : b === at0 ? e.lands : []) if (u >= 0 && !R[u] && !taken[u] && (!within || within[u])) { R[u] = 1; stack[n++] = u; }
      }
      for (let i = 0; i < out.length; i++) {
        const b = out[i];
        if (R[b] || taken[b] || (within && !within[b]) || !open(b)) continue;
        R[b] = 1; stack[n++] = b;
      }
    }
    for (let i = 0; i < bl.length; i++) taken[bl[i]] = 0;
    return R;
  };
  // states: flags f (keys taken, locks opened, chests opened, switches on, lanterns lit, waves cleared), block tiles bl,
  // and Pip's reachable tiles (a bit string over the standable tiles)
  const sIdx = new Int32Array(N).fill(-1), sT = [];
  for (let t = 0; t < N; t++) if (T.cls[t] === FLOOR || T.cls[t] === DOOR) { sIdx[t] = sT.length; sT.push(t); }
  const sigOf = (R) => { const w = new Uint16Array(Math.ceil(sT.length / 16)); sT.forEach((t, k) => { if (R[t]) w[k >> 4] |= 1 << (k & 15); }); return String.fromCharCode(...w); };
  const unsig = (s) => { const R = new Uint8Array(N); sT.forEach((t, k) => { if ((s.charCodeAt(k >> 4) >> (k & 15)) & 1) R[t] = 1; }); return R; };
  const tools = (f) => new Set([...c.needsOnEntry, ...chests.filter((e, i) => e.glyph === '$' && f[oC + i]).map((e) => e.tool ?? abilityOf(e.item)).filter(Boolean)]);
  const held = (f) => keys.reduce((n, _, i) => n + f[i], 0) - locks.reduce((n, e, i) => n + (e.glyph === 'L' ? f[oL + i] : 0), 0);
  const rootKey = (f) => chests.some((e, i) => e.glyph === 'K' && f[oC + i]);
  const roomLit = (r, f) => (!c.rooms[roomIx[r]].dark && !lampOnly[r]) || E.some((e) => e.glyph === 't' && e.room === r) || lans.some((e, i) => e.room === r && f[ol + i]);
  /** does the wave of `room` hold its blocks still for Pip on tile `from`? One that waits for something: from anywhere, but only once it has begun */
  const waveHolds = (f, room, from) => waveRooms.includes(room) && !f[oW + waveRooms.indexOf(room)] && (waits[room] == null ? heldFrom(c, from, roomIx[room]) : begun(f, room));
  /** every legal move from (f, bl) with reachable tiles R → [{ act, ent, dir?, to?, f, bl, pos, set, safe? }]; a safe
   *  move only sets flags and never costs anything (take, open, kindle, clear, unlock a boss door) */
  const moves = (f, bl, R, safeOnly = false) => {
    // a prop is used from a reached neighbour no more than one digit above or below it
    const out = [], inR = (t) => R[t] === 1, near = (a, t) => inR(a) && T.lv[a] === T.lv[t] && Math.abs(T.dig[a] - T.dig[t]) <= 1;
    const adj = (t) => nb4(t).filter((a) => near(a, t)), tk = tools(f);
    const mk = (act, e, pos, set = [], bl2 = bl, extra = {}) => { const f2 = f.slice(); for (const k of set) f2[k] = 1; out.push({ act, ent: e.id ?? e, pos, f: f2, bl: bl2, set, ...extra }); };
    keys.forEach((e, i) => { if (!f[i] && inR(e.t) && doorOpen(cur(e, f).when, q(f, bl, [e.room], R))) mk('take', e, e.t, [i]); });
    locks.forEach((e, i) => { if (!f[oL + i] && (e.glyph === 'L' ? held(f) >= 1 : rootKey(f) && doorOpen(cur(e, f).when, q(f, bl, sides.get(e.t))))) for (const a of adj(e.t)) mk('unlock', e, a, [oL + i], bl, { safe: e.glyph === 'B' }); });
    chests.forEach((e, i) => { if (!f[oC + i] && (!e.reliquary || f[oR + i])) for (const a of adj(e.t)) mk(PICKUPS.includes(e.glyph) ? 'take' : 'open', e, a, [oC + i]); });
    lans.forEach((e, i) => { if (!f[ol + i] && tk.has('lantern') && !cur(e, f).dry) for (const a of inR(e.t) ? [e.t] : adj(e.t)) mk('kindle', e, a, [ol + i]); });
    buds.forEach((e, i) => { if (tk.has('lantern') && !cur(e, f).lampsOnly && !budOpen(e, f, bl)) for (const a of adj(e.t)) mk('kindle', e, a, [oG + i]); });
    lids.forEach((e, i) => { if (tk.has('lantern') && cur(e, f).lanternOnly && !f[oH + i]) for (const a of adj(e.t)) mk('kindle', e, a, [oH + i]); });
    waveRooms.forEach((r, w) => {
      const a = c.rooms[roomIx[r]].cells.find(inR);
      if (!f[oW + w] && begun(f, r) && a !== undefined && (!ghostRoom[r] || tk.has('lantern') || roomLit(r, f))) mk('clear', r, a, [oW + w]);
    });
    // a switch no condition listens to, or only a reliquary's, lights its lanterns or stays on: one safe hit. Others toggle
    sws.forEach((e, i) => {
      const lights = (cur(e, f).lights || []).map((x) => ol + lI[x]), flip = !!e.flip, quiet = !flip && !heard.has(e.id);
      if (cageOnly.has(e.id)) lights.push(oS + i);
      if (quiet ? lights.every((k) => f[k]) : safeOnly || (flip && f[oF])) return;
      for (const a of [...nb4(e.t), e.t - W - 1, e.t - W + 1, e.t + W - 1, e.t + W + 1].filter((a) => near(a, e.t))) {
        const f2 = f.slice();
        if (flip) { f2[oF] = 1; for (const x of c.flip.shut) for (const [o, I] of [[ol, lI], [oG, budI], [oH, lidI], [oS, sI], [oB, brI], [oD, stayI]]) if (I[x] !== undefined) f2[o + I[x]] = 0; }
        else if (!quiet) f2[oS + i] ^= 1;
        for (const k of lights) f2[k] = 1;
        out.push({ act: 'hit', ent: e.id, pos: a, f: f2, bl, set: lights, safe: quiet });
      }
    });
    if (safeOnly) return out;
    levers.forEach((e) => {
      const home = blocks.map((b, i) => (b.room === e.room ? b.t : bl[i]));
      if (home.some((t, i) => t !== bl[i])) for (const a of adj(e.t)) mk('pull', e, a, [], Int32Array.from(home));
    });
    blocks.forEach((e, i) => {
      const room = T.room[bl[i]] >= 0 ? c.rooms[T.room[bl[i]]].id : e.room;
      for (const dir of DIRS) {
        const a = pushFrom(c, bl[i], dir);
        if (!inR(a) || waveHolds(f, room, a)) continue;
        const n = pushTo(c, bl, i, dir, (t) => doorPass(entAt.get(t), f, bl));
        if (n < 0) continue;
        const bl2 = bl.slice(); bl2[i] = n;
        mk('push', e, a, [], bl2, { dir, to: n });
      }
    });
    ways.forEach((e) => {
      if (cur(e, f).lanternOnly ? !f[oH + lidI[e.id]] : !doorOpen(cur(e, f).when, q(f, bl, [e.room], R))) return;
      const to = c.ents[e.pair].lands.find((t) => bl.indexOf(t) < 0);
      if (to !== undefined && e.lands.some(inR)) mk('warp', e, to);
    });
    return out;
  };
  /** may he make move m (one of moves(), from its tile, which he stands on) with flags f too: is the door open, the key held, the wave gone? */
  const can = (m, f, bl) => {
    if (m.act === 'push') {
      const i = blocks.findIndex((e) => e.id === m.ent), room = T.room[bl[i]] >= 0 ? c.rooms[T.room[bl[i]]].id : blocks[i].room;
      return !waveHolds(f, room, m.pos) && pushTo(c, bl, i, m.dir, (t) => doorPass(entAt.get(t), f, bl)) === m.to;
    }
    if (m.act !== 'unlock') return true;
    const e = c.ents[m.ent];
    return e.glyph === 'L' ? held(f) >= 1 : rootKey(f) && doorOpen(cur(e, f).when, q(f, bl, sides.get(e.t)));
  };
  /** the hidden bridges whose condition holds rise, and the doors a cleared wave opens stand open, for good → the new flags, or null when
   *  none does; S-093b: and the reliquaries, a wave that waited, a live bridge he has been over. R: Pip's tiles: his weight counts on any one `p` he can step
   *  on, never on two at once; pos: his own */
  const steps = bridges.map((e) => [e.when, e.after?.when ?? []].flatMap((w) => [...condIds(w, 'plate'), ...condIds(w, 'plates')]).filter((x) => c.ents[x].glyph === 'p').map((x) => c.ents[x].t));
  const caged = chests.map((e, i) => i).filter((i) => chests[i].reliquary), late = waveRooms.filter((r) => waits[r] != null);
  const raise = (f, bl, R, pos) => {
    const holds = (e, on) => doorOpen(cur(e, f).when, q(f, bl, [e.room], on));
    const up = bridges.map((e, i) => i).filter((i) => !f[oB + i] && !bridges[i].live && (holds(bridges[i]) || steps[i].some((t) => R[t] && holds(bridges[i], { [t]: 1 })))).map((i) => oB + i);
    stay.forEach((e, i) => { if (!f[oD + i] && clearsForGood(cur(e, f).when) && doorOpen(cur(e, f).when, q(f, bl, sides.get(e.t)))) up.push(oD + i); });
    bridges.forEach((e, i) => { if (e.beyond && !f[oB + i] && e.beyond.has(pos)) up.push(oB + i); });
    for (const i of caged) if (!f[oR + i] && doorOpen(chests[i].reliquary.when, q(f, bl, [chests[i].room], R))) up.push(oR + i);
    for (const r of late) if (!begun(f, r) && doorOpen(waits[r], q(f, bl, [r], R)) && c.rooms[roomIx[r]].cells.some((t) => R[t])) up.push(oA + waveRooms.indexOf(r));
    if (!up.length) return null;
    f = f.slice();
    for (const k of up) f[k] = 1;
    return f;
  };
  /** the flags as a new visit finds them: the waves about again (a boss's hall stays cleared: the save knows he is calm) */
  const fresh = (f) => { const f2 = f.slice(); waveRooms.forEach((r, i) => { if (!E.some((e) => e.glyph === 'M' && e.room === r)) f2[oW + i] = f2[oA + i] = 0; }); return f2; };
  /** apply every safe move Pip can make and walk back from, until none is left → { f, R } */
  const closure = (f, bl, pos) => {
    for (;;) {
      const R = region(pos, f, bl), home = region(pos, f, bl, bwd, R), up = raise(f, bl, home, pos);
      if (up) { f = up; continue; }
      const ms = moves(f, bl, R, true).filter((m) => (SAFE[m.act] || m.safe) && home[m.pos]);
      if (!ms.length) return { f, R };
      f = f.slice();
      for (const m of ms) for (const k of m.set) f[k] = 1;
    }
  };
  const entry = E.find((e) => e.glyph === '@').t, start = () => ({ f: new Uint8Array(NF), bl: Int32Array.from(blocks.map((e) => e.t)), pos: entry });
  /** the flags in state (f0, bl, pos) once all that rises, opens or begins by itself there has */
  const risen = (f0, bl, pos) => { for (let f = f0; ;) { const up = raise(f, bl, region(pos, f, bl), pos); if (!up) return f; f = up; } };
  /** solution step [act, ent, dir] from state s → { f, bl, pos, act, ent } (its `from`: s with the bridges its condition raised), or
   *  null when it is not legal. ['visit']: Save & Quit and Continue, or home and back (never in a `solution`) */
  const step = (s, [act, ent, dir]) => {
    const { bl, pos } = s, f = risen(s.f, bl, pos), R = region(pos, f, bl), e = c.ents[ent];
    let m = null;
    if (act === 'visit') m = { act, ent, f: fresh(f), bl, pos: entry, set: [] };
    else if (act === 'goto') { const a = e && (R[e.t] ? e.t : nb4(e.t).find((u) => R[u])); if (a !== undefined && e) m = { act, ent, f, bl, pos: a, set: [] }; }
    else {
      // of the matching moves, the first made from a tile Pip can walk back from
      const want = act === 'clear' ? (e ? e.room : ent) : ent, ms = moves(f, bl, R).filter((x) => x.act === act && x.ent === want && (!dir || x.dir === dir));
      m = ms.find((x) => region(x.pos, x.f, x.bl)[pos]) || ms[0];
    }
    return m && { ...m, from: { f, bl, pos } };
  };
  /** state (f, bl) in the game's terms: what is open, lit, up, taken, where the blocks are ([col, row] of the whole grid) */
  const view = (f, bl) => {
    const is = (arr, fn) => Object.fromEntries(arr.map((e, i) => [e.id, !!fn(e, i)])), edge = MARGIN / TILE;
    return { doors: { ...is(E.filter((e) => T.cls[e.t] === DOOR && 'DLB'.includes(e.glyph)), (e) => doorPass(e, f, bl)), ...is(buds, (e) => budOpen(e, f, bl)) },
      hatches: is(lids, (e) => wayOpen(e, f, bl)), lit: is(lans, (e, i) => f[ol + i]), bridges: is(bridges, (e, i) => deckUp(i, f, bl)), chests: is(chests, (e, i) => f[oC + i]),
      open: is(chests.filter((e) => e.reliquary), (e) => f[oR + chests.indexOf(e)]), on: is(sws.filter((e) => !e.flip && (heard.has(e.id) || cageOnly.has(e.id))), (e) => f[oS + sI[e.id]]),
      across: bridges.filter((e, i) => e.beyond && f[oB + i]).map((e) => e.id), taken: is(keys, (e, i) => f[i]), cleared: waveRooms.filter((r, i) => f[oW + i]), keys: held(f), flip: f[oF] === 1,
      blocks: Object.fromEntries(blocks.map((e, i) => [e.id, [(bl[i] % W) - edge, Math.floor(bl[i] / W) - edge]])) };
  };
  return { c, E, T, W, N, warnings, by, at, keys, locks, chests, blocks, levers, exits, bdoors, bridges, buds, ways, waveRooms, oL, oC, NF, lockI, nb4, entAt, doorPass, budOpen, wayOpen, usedAt, fwd, bwd,
    region, held, moves, can, raise, risen, closure, fresh, waveCleared: (f, room) => !waveRooms.includes(room) || f[oW + waveRooms.indexOf(room)] === 1, sigOf, unsig, sT, entry, start, step, view, taken };
}

/** the steps of a solution (or any list like it) through compiled dungeon c, one after the other → { trace: [{ act, ent, dir, pos (the
 *  tile he acts from, or ends on), room (its id), f, bl, from }], bad: the index of the first that is not legal, or −1, M: the machine } */
export function replay(c, steps, opts = {}) {
  const M = opts.machine || machine(c, opts), trace = [], room = (t) => c.rooms[c.tiles.room[t]]?.id ?? null;
  let s = M.start();
  for (const [n, st] of steps.entries()) {
    const m = M.step(s, st);
    if (!m) return { trace, bad: n, M };
    trace.push({ ...m, act: st[0], ent: st[1], ...(st[2] ? { dir: st[2] } : {}), room: room(st[0] === 'warp' ? s.pos : m.pos) });
    s = m;
  }
  return { trace, bad: -1, M };
}

/** the state in which Pip hits the flip with nothing done that the way there does not need (S-060b), or null: the solution up to it,
 *  each step left out, the last first, that the rest does without */
function earlyFlip(M, c) {
  const S = c.flip && c.solution, n = S ? S.findIndex(([a, e]) => a === 'hit' && e === c.flip.ent) : -1;
  if (n < 0) return null;
  let steps = S.slice(0, n + 1);
  if (replay(c, steps, { machine: M }).bad >= 0) return null;
  for (let i = n - 1; i >= 0; i--) { const less = steps.filter((_, k) => k !== i); if (replay(c, less, { machine: M }).bad < 0) steps = less; }
  return replay(c, steps, { machine: M }).trace.at(-1);
}

/** opts.idle: the idle player in state (f, bl, pos): he takes on his way to a move only what it needs → (m) → move m (one of machine().moves, or a
 *  walk to m.pos: a drop) with those flags alone, or null when he cannot make it. A player who leaves a chest shut must not lose it
 *  by what he does next */
function idler(M, f0, bl, pos) {
  const { region, raise, moves, can, bwd } = M, runs = new Map();
  /** what he has after each round of taking all there is but `skip`: [{ f, R, took }], n rounds on → that round, or null */
  const round = (skip, n) => {
    const key = [...skip].sort((a, b) => a - b).join(), L = runs.get(key) || runs.set(key, [{ f: f0, R: region(pos, f0, bl), took: [] }]).get(key);
    while (L.length <= n) {
      let { f, R, took } = L.at(-1);
      if (!R) return null;
      const H = region(pos, f, bl, bwd, R), up = raise(f, bl, H, pos);
      if (up) { L.push({ f: up, R: region(pos, up, bl), took }); continue; }
      const set = [...new Set(moves(f, bl, R, true).filter((x) => (SAFE[x.act] || x.safe) && H[x.pos]).flatMap((x) => x.set))].filter((k) => !f[k] && !skip.has(k));
      if (!set.length) { L.push({}); return null; }
      f = f.slice();
      for (const k of set) f[k] = 1;
      L.push({ f, R: region(pos, f, bl), took: [...took, ...set] });
    }
    return L[n].R ? L[n] : null;
  };
  return (m) => {
    const go = (skip) => { for (let n = 0; ; n++) { const r = round(skip, n); if (!r) return null; if (r.R[m.pos] && can(m, r.f, bl)) return r; } };
    const skip = new Set();
    let best = go(skip);
    if (!best) return null;
    const drop = (ks) => {   // (without these? all of them at once, else each half by itself)
      if (!(ks = ks.filter((k) => best.took.includes(k))).length) return;
      for (const k of ks) skip.add(k);
      const less = go(skip);
      if (less) { best = less; return; }
      for (const k of ks) skip.delete(k);
      if (ks.length > 1) { const h = ks.length >> 1; drop(ks.slice(h)); drop(ks.slice(0, h)); }
    };
    drop(best.took);
    return m.act === 'drop' ? { ...m, f: best.f, bl } : moves(best.f, bl, best.R).find((x) => x.act === m.act && x.ent === m.ent && x.dir === m.dir && x.pos === m.pos);
  };
}

/** S-060b: the tiles of its room where block e, alone in it and never out of it (`stays`), makes no difference to anybody: no plate or key
 *  under it, and without it or with it Pip gets from every tile and door of the room to the same others and to every thing he uses
 *  there. → { ok: a Uint8Array over the tiles (1: such a tile; its start, a state of its own, never is), home: is its start one but
 *  for that? }, or null when the room has no lever, or more blocks */
function looseTiles(M, e) {
  const { c, E, T, N, nb4, fwd, bwd } = M, W = T.w, ri = c.rooms.findIndex((R) => R.id === e.room);
  if (!c.stays.every(Boolean) || E.filter((x) => x.glyph === 'b' && x.room === e.room).length !== 1 || !E.some((x) => x.glyph === 'r' && x.room === e.room)) return null;
  const decks = new Set(M.bridges.flatMap((x) => x.tiles)), inside = c.rooms[ri].cells.filter((t) => fwd[t]);
  const doors = [...new Set(inside.flatMap((t) => [...fwd[t], ...bwd[t]].filter((u) => T.cls[u] === DOOR)))];   // (one over a gap too)
  // (used from no more than one digit above or below: machine().moves near)
  const uses = E.filter((x) => x.room === e.room || nb4(x.t).some((u) => T.room[u] === ri)).map((x) => [x.t, ...nb4(x.t), ...(x.glyph === 's' ? [x.t - W - 1, x.t - W + 1, x.t + W - 1, x.t + W + 1] : [])].filter((u) => T.lv[u] === T.lv[x.t] && Math.abs(T.dig[u] - T.dig[x.t]) <= 1));
  const out = new Uint8Array(N);
  for (const t of inside) out[t] = T.cls[t] === FLOOR && !E.some((x) => x.t === t && 'pPk^'.includes(x.glyph)) ? 1 : 0;
  // (with every hidden bridge of the room down, then up)
  for (const up of decks.size && inside.some((t) => decks.has(t)) ? [false, true] : [true]) {
    const S = new Uint8Array(N), part = new Int32Array(N).fill(-1), parts = [];
    for (const t of [...inside, ...doors]) if (up || !decks.has(t)) S[t] = 1;
    // (never through a doorway to another part of the room, nor from one to the next: its door may be shut)
    const flood = (a, adj, p) => {
      const seen = new Set([a]), q = [a];
      while (q.length) { const x = q.pop(); for (const b of adj[x]) if (S[b] && b !== p && !seen.has(b) && !(T.cls[x] === DOOR && T.cls[b] === DOOR)) { seen.add(b); if (T.cls[b] !== DOOR) q.push(b); } }
      return seen;
    };
    const strong = (a, p) => { const back = flood(a, bwd, p); return [...flood(a, fwd, p)].filter((t) => back.has(t)); };
    for (let t = 0; t < N; t++) if (S[t] && part[t] < 0) { const g = strong(t, -1); for (const u of g) part[u] = parts.length; parts.push(g); }
    const oneWay = (p) => [...new Set(parts.flat().filter((a) => a !== p).flatMap((a) => fwd[a].filter((b) => S[b] && b !== p && part[b] !== part[a]).map((b) => part[a] + '>' + part[b])))].sort().join();
    const all = oneWay(-1);
    for (const p of inside) {
      if (!out[p] || !S[p]) continue;
      const g = parts[part[p]], a = g.find((t) => t !== p);
      if (a !== undefined && strong(a, p).length !== g.length - 1) out[p] = 0;
      else if (oneWay(p) !== all) out[p] = 0;
      else if (uses.some((ts) => ts.includes(p) && !ts.some((t) => t !== p && S[t] && part[t] === part[p]))) out[p] = 0;
    }
  }
  const home = out[e.t] === 1;
  out[e.t] = 0;
  return { ok: out, home };
}

/** prove a compiled dungeon (bible #solver) → { ok, errors, warnings, states, blocks } */
export function solve(c0, opts = {}) {
  const M = machine(c0, opts), { c, T, W, N, warnings, at, keys, locks, chests, blocks, levers, exits, bdoors, bridges, oL, oC, NF, lockI, nb4, entAt, region, held, moves, closure, fresh, waveCleared, sigOf, unsig, sT, bwd } = M;
  const id = c.id, cap = opts.cap ?? CAP;
  // the search
  const things = M.E.filter((e) => THINGS.includes(e.kind));   // (S-077: Pip gets to them on foot, from any state)
  const targets = [...exits, ...bdoors, ...chests, ...things], goal = [], succ = [], via = [], st = [], seen = new Map();
  const reached = new Uint8Array(N), lockSeen = locks.map(() => null), lockOk = locks.map(() => false);
  // (few: with how little done he can stand here, the first way found: { f, pos })
  const added = new Map();
  const add = (f0, bl, pos, mv, few = { f: f0, pos }) => {
    const k0 = f0.join('') + '|' + bl.join() + '|' + pos;
    if (!added.has(k0)) added.set(k0, enter(f0, bl, pos, mv, few));
    return added.get(k0);
  };
  const enter = (f0, bl, pos, mv, few) => {
    const { f, R } = closure(f0, bl, pos), sg = sigOf(R), key = f.join('') + '|' + bl.join(',') + '|' + sg;
    let i = seen.get(key);
    if (i === undefined) { i = st.length; seen.set(key, i); st.push({ f, bl, sg, few }); via.push(mv); }
    return i;
  };
  { const s = M.start(); add(s.f, s.bl, s.pos, null); }
  // the flip as early as can be (S-060b): the solution's own steps to it less every one it does not need, for the closure below has
  // Pip do all he can before it. What the flip shuts must open again for him who did none of that
  const early = earlyFlip(M, c);
  if (early) add(early.f, early.bl, early.pos, early);
  const groups = new Map();
  // S-060b: a push of a block that is alone in a room with a lever and never leaves it: straight on to the tiles where its place matters
  // (over those where it does not: looseTiles), and back to its start by the lever. roam: the tiles it was on in between. A block whose
  // very start is in the way (home false) has one more state: out of it, on the first loose tile it was pushed to (aside)
  const loose = blocks.map((e) => (opts.exact ? null : looseTiles(M, e))), roam = blocks.map(() => new Set()), aside = new Map();
  const slide = (m, f, bl) => {
    const i = blocks.findIndex((e) => e.id === m.ent), L = loose[i], ok = L && L.ok;
    if (!ok || !ok[m.to] || !waveCleared(f, blocks[i].room)) return [m];   // (the wave about: the next push must wait for it)
    const free = bl.slice(); free[i] = -1;
    const R = region(m.pos, f, free), lever = levers.find((r) => r.room === blocks[i].room);
    // (from every tile beside the lever he can pull it from: the block back at its start may part them)
    const by = nb4(lever.t).filter((t) => R[t] && t !== m.to && T.lv[t] === T.lv[lever.t] && Math.abs(T.dig[t] - T.dig[lever.t]) <= 1);
    if (!by.length) return [m];
    const home = bl.slice(), out = [], seen = new Set([m.to]), todo = [m.to];
    home[i] = blocks[i].t;
    for (const pos of by) out.push({ ...m, act: 'pull', ent: lever.id, pos, bl: home, dir: undefined, to: undefined });
    if (!L.home) {
      const k = i + '|' + f.join('') + '|' + free.join(), to = aside.get(k) ?? m.to, b2 = bl.slice();
      if (to === m.pos) out.push(m);   // (he stands where the other one was put)
      else { aside.set(k, to); b2[i] = to; out.push({ ...m, bl: b2 }); }
    }
    while (todo.length) {
      const p = todo.pop(), at0 = bl.slice();
      at0[i] = p; roam[i].add(p);
      for (const dir of DIRS) {
        const a = pushFrom(c, p, dir), n = R[a] ? pushTo(c, at0, i, dir, () => false) : -1;
        if (n < 0 || seen.has(n)) continue;
        seen.add(n);
        if (ok[n]) { todo.push(n); continue; }
        const b2 = bl.slice(); b2[i] = n;
        out.push({ ...m, pos: a, bl: b2, dir, to: n });
      }
    }
    return out;
  };
  const visits = new Set(), idlers = new Set();   // (the flags and blocks a new visit has begun with; the states the idle player has been in)
  for (let i = 0; i < st.length; i++) {
    if (st.length > cap) return { ok: false, errors: [`${id}: state space over ${cap}`], warnings, states: st.length, blocks: {} };
    const { f, bl, sg } = st[i], R = unsig(sg), touch = (e) => nb4(e.t).some((u) => R[u] && T.lv[u] === T.lv[e.t]);
    for (let t = 0; t < N; t++) if (R[t]) reached[t] = 1;
    goal.push(targets.map((e, k) => (k < exits.length ? (e.kind === 'stair' ? touch(e) : R[e.t] === 1) : k < exits.length + bdoors.length ? touch(e) || f[oL + lockI[e.id]] === 1 : k >= targets.length - things.length ? R[e.t] === 1 : f[oC + k - exits.length - bdoors.length] === 1)));
    locks.forEach((e, j) => {
      if (e.glyph !== 'L' || f[oL + j] || !touch(e)) return;
      const taken = keys.reduce((n, _, k) => n + f[k], 0), opened = taken - held(f);
      if (held(f) >= 1) lockOk[j] = true;
      if (!lockSeen[j] || taken > lockSeen[j].taken) lockSeen[j] = { taken, opened };
    });
    // a new visit from here: a state like any other, but no way on from this one (what is lost here is not saved by quitting)
    const few = st[i].few;
    for (const f1 of opts.idle ? [fresh(f), fresh(few.f)] : [fresh(f)]) { const k = f1.join('') + '|' + bl.join(); if (!visits.has(k)) { visits.add(k); add(f1, bl, M.entry, { act: 'visit', of: via[i] }); } }
    // a move made from a tile that Pip can walk to and back from a tile already tried leads to the same state (from any state)
    const next = new Set();
    if (groups.size > 4000) groups.clear();   // (two maps of the dungeon each)
    const ms = moves(f, bl, R);
    // the same moves by the idle player, who has left the rest undone: states of their own (the closure takes what he still can)
    const ik = few.f.join('') + '|' + bl.join() + '|' + few.pos, idle = !opts.idle || idlers.has(ik) ? null : idler(M, few.f, bl, few.pos);
    idlers.add(ik);
    const lazy = (m) => { const mm = idle && idle(m); if (mm) for (const x of mm.act === 'push' ? slide(mm, mm.f, bl) : [mm]) add(x.f, x.bl, x.pos, x); };
    for (const m of ms) if (!(SAFE[m.act] || m.safe) && m.act !== 'warp') lazy(m);
    for (const m of ms.flatMap((m) => (m.act === 'push' ? slide(m, f, bl) : [m]))) {
      const gk = m.f.join('') + '|' + m.bl.join(','), reps = groups.get(gk) || groups.set(gk, []).get(gk);
      const was = reps.find(([R1, H1]) => R1[m.pos] && H1[m.pos]);
      if (was) { next.add(was[2]); continue; }
      const R1 = region(m.pos, m.f, m.bl), to = add(m.f, m.bl, m.pos, m);
      reps.push([R1, region(m.pos, m.f, m.bl, bwd, R1), to]);
      next.add(to);
    }
    // drops: every area of R that Pip can walk into but not back out of is a state of its own (a soft-lock by falling)
    const areas = [];
    for (const t of sT) {
      if (!R[t] || areas.some(([R1, H1]) => R1[t] && H1[t])) continue;
      const R1 = region(t, f, bl);
      areas.push([R1, region(t, f, bl, bwd, R1)]);
      if (sigOf(R1) !== sg) { next.add(add(f, bl, t, { act: 'drop', to: t })); lazy({ act: 'drop', to: t, pos: t }); }
    }
    next.delete(i);
    succ.push([...next]);
  }
  // what keeps target e out of reach: the closed doors (or unmoved blocks) where the unreached tiles around e meet the
  // reached ones, else the first such tile
  const needs = (e) => {
    const seenT = new Uint8Array(N), queue = [e.t], doors = [], other = [];
    seenT[e.t] = 1;
    for (let k = 0; k < queue.length; k++) {
      const a = queue[k];
      if (a !== e.t && T.cls[a] !== GAP && nb4(a).some((u) => reached[u])) {
        const x = entAt.get(a);
        if (x && (T.cls[a] === DOOR || x.glyph === 'b' || x.kind === 'bridge')) { if (!doors.includes(x)) doors.push(x); } else other.push(a);
      }
      for (const b of nb4(a)) if (!seenT[b] && !reached[b] && T.lv[b] === T.lv[a] && T.cls[b] !== WALL && T.cls[b] !== VOID) { seenT[b] = 1; queue.push(b); }
    }
    for (const x of M.ways) if (c.ents[x.pair].lands.some((t) => seenT[t]) && x.kind === 'hatch' && !doors.includes(x)) doors.push(x);   // (or a stair's lid)
    doors.sort((a, b) => a.t - b.t);
    if (doors.length) return doors.map((x) => (x.glyph === 'b' ? `${x.id} moved` : x.kind === 'bridge' ? `${x.id} raised (${fmtWhen(x.when)})` : x.glyph === 'D' || (x.kind === 'hatch' && !x.lanternOnly) ? `${x.id} opened (${fmtWhen(x.when)})` : x.kind === 'hatch' ? `${x.id} opened (the lantern)` : x.kind === 'glowbud' ? `${x.id} opened (${[budWhen(x), 'the lantern'].filter(Boolean).join(' or ')})` : `${x.id} opened`)).join(' or ');
    return other.length ? `a way to (${T.col[other[0]]},${T.row[other[0]]})` : 'a way in';
  };
  const errors = [], hit = (k) => goal.some((g) => g[k]);
  const lost = (e) => `${id}: ${e.id} ${at(e)} unreachable; needs ${e.reliquary && nb4(e.t).some((u) => reached[u]) ? `its reliquary opened (${fmtWhen(e.reliquary.when)})` : needs(e)}`;
  // rule 1: every exit and boss door; rule 4: keys before each locked door; rule 2: every chest, petal and gem bag
  targets.forEach((e, k) => { if (k < exits.length + bdoors.length && !hit(k)) errors.push(lost(e)); });
  locks.forEach((e, j) => { if (lockSeen[j] && !lockOk[j]) { const n = lockSeen[j].opened + 1; errors.push(`${id}: ${e.id} ${at(e)} needs ${n} small key${n > 1 ? 's' : ''}, ${lockSeen[j].taken} reachable before it`); } });
  targets.forEach((e, k) => { if (k >= exits.length + bdoors.length && !hit(k)) errors.push(lost(e)); });
  // rule 3: from every reachable state each reachable target can still be reached; report the first state that fails
  const pred = st.map(() => []);
  succ.forEach((ss, i) => ss.forEach((j) => pred[j].push(i)));
  const alive = targets.map((_, k) => {
    if (!hit(k)) return null;
    const ok = new Uint8Array(st.length), queue = [];
    goal.forEach((g, i) => { if (g[k]) { ok[i] = 1; queue.push(i); } });
    for (let n = 0; n < queue.length; n++) for (const p of pred[queue[n]]) if (!ok[p]) { ok[p] = 1; queue.push(p); }
    return ok;
  });
  dead: for (let i = 0; i < st.length; i++) for (let k = 0; k < targets.length; k++) {
    if (!alive[k] || alive[k][i]) continue;
    let m = via[i];
    const e = targets[k], again = m && m.act === 'visit';
    while (m && m.act === 'visit') m = m.of;
    if (!m) { errors.push(`${id}: ${again ? 'on a new visit' : 'from the start'}, ${e.id} ${at(e)} can no longer be reached`); break dead; }
    const x = c.ents[m.ent];
    const where = m.to != null ? `(${T.col[m.to]},${T.row[m.to]})` : '';
    const what = m.act === 'drop' ? `a drop to ${where}` : m.act === 'push' ? `${m.ent} pushed ${m.dir} to ${where}` : `${m.ent} ${PAST[m.act]}`;
    const lever = m.act === 'push' && !levers.some((r) => r.room === x.room) ? ` (no reset lever in ${x.room})` : '';
    errors.push(`${id}: after ${what}${again ? ' and a new visit' : ''}, ${e.id} ${at(e)} can no longer be reached${lever}`);
    break dead;
  }
  // rule 5: the solution replays legally
  if (c.solution) {
    const { bad } = replay(c, c.solution, { machine: M });
    if (bad >= 0) errors.push(`${id}: solution step ${bad + 1} (${c.solution[bad][0]} ${c.solution[bad][1]}) is not legal here`);
  }
  const at4 = Object.fromEntries(blocks.map((e, i) => [e.id, [...new Set([...st.map((s) => s.bl[i]), ...roam[i]])].sort((a, b) => a - b)]));
  return { ok: errors.length === 0, errors, warnings, states: st.length, blocks: at4 };
}
