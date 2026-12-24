// The dungeon puzzle rules (S-052, ENGINE F23 part 1; docs/roadmap/bible/dungeons.md#entities, #state): what a door, a
// small key and a plate do, from the save (S.dungeons[id], R12 of docs/roadmap/steps/M05-M08.md) and the live state.
// Pure: no Three.js, DOM or storage, so `bun test` runs it (tests/dungeon-puzzle.test.js). js/dungeon-mod.js calls these
// every step and draws the result; the conditions themselves are S-049's doorOpen (js/realms/dungeon-compile.js).
//  - A door `D` opens on its condition. `plate` / `plates` / `switch` doors (and `always`, a decor door that opens on
//    approach) follow their trigger live; any other condition (`clear`, `lit`, `boss`, `flag`) opens it for good
//    (S.dungeons[id].open[ent] = true). A locked door `L` and the boss door `B` are open only once unlocked (open[ent]).
//  - A small key `k` shows while its condition holds (default `always`) and until it is taken (open[ent] = true: taken
//    for good, so a Continue never offers it twice).
//  - A plate `p` is down while Pip (a circle of r 0.32 m) or a block overlaps its tile centre ± 0.8 m; a hold plate `P`
//    only under a block. Plates are never saved.
//  - Waves (S-052b; dungeons.md R5): a room's `spawns` run wave by wave (wavePlan), at most WAVE_ALIVE alive at once.
//    While a room's wave is live, its `clear` doors not yet opened for good, and any door beside it whose entity says
//    `seal: true`, are sealed (doorSealed). The rooms cleared this visit feed the `clear` condition; a `clear` door that
//    opened stays open (for good), so a later visit's wave never seals it again.
//  - Crystal switches `s` (S-053): state[ent] true (on) or false, flipped by each hit (toggle).
//  - Push-blocks `b` (S-053): blocks[ent] = [col, row], the block's tile on the dungeon's whole grid (every level's `at`
//    included); no entry: its start tile. blockTiles reads them back, pushTarget is the solver's push rule on them, and a
//    block does not move while the wave of its room is about, or its boss (blockHeld). Pushed from the doorway, before that wave
//    has seen Pip, it does: a block left in front of the way in is never a wall for good.
//  - Wall-lanterns `l` and glowbud doors `g` (S-057): a lantern is lit for good (lit[ent]) by a switch's `lights` or by
//    Kindle; a glowbud door opens for good (open[ent]) once the lanterns of its `lit:` list are lit (budWhen: never by
//    them when `lanternOnly`), or by Kindle (js/dungeon-mod.js). A torch in a `lit:` condition counts as lit, as in the solver.
//  - Hidden bridges (S-060): open[ent] once their condition has held (bridgeUp), whatever it asks: they stay. A pit-plate (`P`, kind
//    'pitplate') answers to its boss only.
//  - The flip (S-060b): state.flip === true for good once its switch is hit (flipNow: what it shuts loses its marks in the same
//    breath). After it an entity is its e.after (now()), so every rule here reads the one that holds. A hatch `^` is open for good once
//    Lantern light or its condition has opened it (open[ent]: hatchWants). The boss door may have a condition beside its key (barred).
//  - Hollows (S-073): a solved one (S.collect.hollow[id]) keeps nothing in S.dungeons. dstate answers with the state it rests in
//    instead (setRest, restOf), so everything below reads and marks that, and none of it is ever saved.
//  - A Hollow's second stage (S-093b; dungeons.md R15): its prize is in a reliquary, a cage that opens for good once its condition has held: state.stage = 2 until
//    the prize is taken (cageOpen, openCage). A wave with a `when` begins, and holds the blocks still, only once that holds (waveBegins). A live bridge that
//    `stays: 'across'` is marked open as Pip is over it. stoneRaises: what the save alone says of a live bridge, for the hints.
//  - The map card in a dungeon (S-052b; dungeons.md R8): mapModel(c, half, D, chests) → what to draw, from the save.
import { doorOpen, budWhen, now, pushTo, pushFrom, heldFrom, waveWhen, LIVE, TILE, MARGIN, WALL, DOOR, FLOOR } from './realms/dungeon-compile.js';
import { has as collected } from './content/collect.js';

export const PLATE_HALF = 0.8, PIP_R = 0.32, KEY_REACH = 0.9, PLATE_DY = 0.5, DOOR_NEAR = 4;
/** the condition kinds that open a door for good (the rest follow their trigger live) */
export const FOR_GOOD = ['clear', 'lit', 'boss', 'flag', 'flip'];
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const kinds = (w) => (w == null ? [] : Array.isArray(w) ? w.flatMap(kinds) : [String(w).split(':')[0]]);

/** is Hollow id solved (its prize taken)? */
export const solvedHollow = (S, id) => !!S && collected(S, 'hollow', id);
const REST = new Map();
/** the state D solved Hollow id rests in from now on (js/dungeon-mod.js: as Pip comes in, and as he takes the prize) */
export const setRest = (id, D) => { REST.set(id, D); };
/** S.dungeons[id] (a new empty entry when `make`, else null when there is none); of a solved Hollow, what it rests in */
export function dstate(S, id, make = false) {
  if (!S) return null;
  if (REST.has(id) && solvedHollow(S, id)) return REST.get(id);
  const all = isObj(S.dungeons) ? S.dungeons : make ? (S.dungeons = {}) : null;
  if (!all) return null;
  if (isObj(all[id])) return all[id];
  return make ? (all[id] = {}) : null;
}
/** set a for-good mark (`open`, `lit`, `rooms`) on dungeon id's state → true when it is new */
export function mark(S, id, field, key) {
  const D = dstate(S, id, true), m = isObj(D[field]) ? D[field] : (D[field] = {});
  if (m[key] === true) return false;
  m[key] = true;
  return true;
}
/** is entity id opened (or taken) for good? */
export const isOpen = (D, id) => !!(D && isObj(D.open) && D.open[id] === true);

/** S-060b: has the flip of the dungeon whose save entry is D been hit? */
export const flipped = (D) => !!(D && isObj(D.state) && D.state.flip === true);
/** hit the flip of compiled dungeon c (S.dungeons[id]): its mark for good, the marks of all it shuts gone → true, or false (none, or hit
 *  before) */
export function flipNow(S, id, c) {
  const D = c.flip && dstate(S, id, true);
  if (!D || flipped(D)) return false;
  (isObj(D.state) ? D.state : (D.state = {})).flip = true;
  for (const x of c.flip.shut) { for (const f of ['open', 'lit']) if (isObj(D[f])) delete D[f][x]; if (c.ents[x].glyph === 's') delete D.state[x]; }
  return true;
}
/** is hatch or stair `^` e open: nothing shuts it, or it was opened for good, or its condition holds (near nothing: a lid that wants
 *  Lantern light stays shut until js/dungeon-mod.js marks it) */
export function hatchWants(e0, D, q) {
  const e = now(e0, flipped(D));
  return !e.sealed && (isOpen(D, e.id) || (e.lanternOnly !== true && doorOpen(e.when, q)));
}
/** is a second bar still across boss door e (its `when`, beside the Root Key)? */
export const barred = (e, D, q) => !doorOpen(now(e, flipped(D)).when, q);

/** does a met condition `when` open its door for good? (no live atom, and at least one for-good one) */
export function forGood(when) {
  const k = kinds(when);
  return k.length > 0 && !k.some((x) => LIVE.includes(x)) && k.some((x) => FOR_GOOD.includes(x));
}

/** does door entity e stay open once its condition has held (a glowbud door always does)? */
export const staysOpen = (e) => e.kind === 'glowbud' || (e.glyph === 'D' && forGood(e.when));

/** the doorOpen query for an entity: live.plate(id) (a plate down now), switches from D.state (S-053), lanterns from
 *  D.lit, live.clear(ent) (the waves beside it cleared), boss = the dungeon done, flags from S.flags */
export function query(D, S, live, ent = null) {
  const st = D && isObj(D.state) ? D.state : {}, lit = D && isObj(D.lit) ? D.lit : {}, F = S && isObj(S.flags) ? S.flags : {};
  return {
    plate: (id) => !!(live && live.plate && live.plate(id)),
    switch: (id) => st[id] === true,
    lit: (id) => lit[id] === true || /:t\d+$/.test(id),   // a torch always burns
    clear: () => !!(live && live.clear ? live.clear(ent) : false),
    boss: () => !!(D && D.done === true),
    flag: (name) => !!F[name],
    flip: () => st.flip === true,
  };
}

/** should door entity e be open now? near: Pip within DOOR_NEAR m (an `always` door opens on approach) */
export function doorWants(e0, D, q, near = false) {
  const e = now(e0, flipped(D));
  if (isOpen(D, e.id)) return true;
  if (e.glyph === 'L' || e.glyph === 'B') return false;
  if (e.kind === 'glowbud') { const w = budWhen(e); return w != null && doorOpen(w, q); }
  if (e.when == null || e.when === 'always') return !!near;
  return doorOpen(e.when, q);
}

/** is hidden bridge e up (S-060)? For good, once its condition has held: a plate in it need not stay down (S-073: unless it is
 *  `live`, which js/dungeon-mod.js never marks open) */
export const bridgeUp = (e, D, q) => isOpen(D, e.id) || doorOpen(now(e, flipped(D)).when, q);

/** S-093b: is the reliquary over the prize of the Hollow whose save entry is D open? */
export const cageOpen = (D) => !!(D && isObj(D.state) && D.state.stage === 2);
/** … opened, for good → was it shut? */
export function openCage(S, id) {
  const D = dstate(S, id, true);
  if (cageOpen(D)) return false;
  (isObj(D.state) ? D.state : (D.state = {})).stage = 2;
  return true;
}
/** S-093b: may the waves of `room` begin now that Pip is in it? q: query() for that room */
export const waveBegins = (c, room, q) => { const w = waveWhen(c, room); return w == null || doorOpen(w, q); };
/** S-093b: does live bridge e stand by what save entry D has: a stone on each of its plates, its lanterns lit, its crystals on? (Pip's own weight the save does
 *  not know) */
export function stoneRaises(c, e, D) {
  if (isOpen(D, e.id)) return true;
  const bl = blockTiles(c, D);
  return doorOpen(e.when, query(D, null, { plate: (id) => bl.includes(c.ents[id].t) }));
}

/** is small key entity e out (its condition holds and it is not taken)? */
export function keyShown(e, D, q) {
  return !isOpen(D, e.id) && doorOpen(now(e, flipped(D)).when ?? 'always', q);
}

/** does a circle (cx, cz, r) overlap the square (x, z) ± h? */
export function circleBox(cx, cz, r, x, z, h) {
  const dx = Math.max(Math.abs(cx - x) - h, 0), dz = Math.max(Math.abs(cz - z) - h, 0);
  return dx * dx + dz * dz < r * r;
}
/** is plate entity e down? pip: { x, y, z } or null (a hold plate `P` ignores Pip); blocks: [{ x, z }] (S-053). A pit-plate
 *  (S-060) is only ever pressed by its boss (js/dungeon-mod.js press) */
export function plateDown(e, pip, blocks = []) {
  if (e.kind === 'pitplate') return false;
  for (const b of blocks) if (Math.abs(b.x - e.x) < PLATE_HALF && Math.abs(b.z - e.z) < PLATE_HALF) return true;
  if (e.glyph !== 'p' || !pip) return false;
  return Math.abs((pip.y ?? e.y) - e.y) < PLATE_DY && circleBox(pip.x, pip.z, PIP_R, e.x, e.z, PLATE_HALF);
}

/** a dungeon's puzzle state for G.debug.dungeon.state(): the save's entry (a copy), the dungeon's opened chests
 *  (S.chests['<id>:<ent>']), and the live doors and plates */
export function snapshot(S, id, live = {}) {
  const D = dstate(S, id), pre = id + ':';
  const chests = {};
  for (const k of Object.keys((S && S.chests) || {})) if (k.startsWith(pre) && S.chests[k]) chests[k.slice(pre.length)] = true;
  return { id, save: D ? structuredClone(D) : {}, chests, doors: { ...(live.doors || {}) }, plates: { ...(live.plates || {}) }, keys: { ...(live.keys || {}) } };
}

// ------------------------------------------------------------------ S-053: switches and push-blocks
/** flip switch `key` in dungeon id's state → its new value (true: on) */
export function toggle(S, id, key) {
  const D = dstate(S, id, true), m = isObj(D.state) ? D.state : (D.state = {});
  return (m[key] = m[key] !== true);
}
/** dungeon c's push-blocks, in the solver's order (the order of `bl` below) */
export const blockEnts = (c) => Object.values(c.ents).filter((e) => e.glyph === 'b');
const EDGE = MARGIN / TILE;   // the grid's empty margin, in tiles
/** tile t as the [col, row] the save keeps, and back (−1: off the grid) */
export const cellOf = (c, t) => [(t % c.tiles.w) - EDGE, Math.floor(t / c.tiles.w) - EDGE];
export function tileOf(c, cell) {
  const w = c.tiles.w, col = cell[0] + EDGE, row = cell[1] + EDGE;
  return col >= 0 && row >= 0 && col < w && row < w ? row * w + col : -1;
}
/** can block e rest on tile t: floor or a doorway of its own level and height (its own room's floor when it `stays`), no water or planks
 *  (canPush's own terms) */
function blockFits(c, e, t) {
  const T = c.tiles, g = t >= 0 ? String.fromCharCode(T.g[t]) : '';
  return t >= 0 && T.lv[t] === T.lv[e.t] && (e.stays ? T.cls[t] === FLOOR && T.room[t] === T.room[e.t] : T.cls[t] === FLOOR || T.cls[t] === DOOR) && T.dig[t] === T.dig[e.t] && g !== 'w' && g !== '=' && g !== '^';
}
/** every block's tile (blockEnts order) from the save entry D. If any saved tile is not one a block can rest on (another
 *  map's save), or two share one, they all start over: the start tiles are always a state the solver proved */
export function blockTiles(c, D, list = blockEnts(c)) {
  const saved = D && isObj(D.blocks) ? D.blocks : {};
  const bl = list.map((e) => (Array.isArray(saved[e.id]) ? tileOf(c, saved[e.id]) : e.t));
  return bl.every((t, i) => blockFits(c, list[i], t) && bl.indexOf(t) === i) ? bl : list.map((e) => e.t);
}
/** save block key's tile t → the entry written */
export function saveBlock(S, id, c, key, t) {
  const D = dstate(S, id, true), m = isObj(D.blocks) ? D.blocks : (D.blocks = {});
  return (m[key] = cellOf(c, t));
}
/** forget the saved tiles of blocks `keys` (the lever: back to their start) */
export function dropBlocks(S, id, keys) {
  const D = dstate(S, id);
  if (!D || !isObj(D.blocks)) return;
  for (const k of keys) delete D.blocks[k];
  if (!Object.keys(D.blocks).length) delete D.blocks;
}
/** is block e, now on tile t, held still for Pip, who pushes it from tile `from` (R5; the solver's rule: heldFrom)? While the wave of
 *  its room is live, or for whoever stands in that room before it is cleared this visit; the same of a boss's hall until the
 *  dungeon is done. In a doorway it counts as in its own room. o: { cleared, live: the room ids (a Set, a Map), done } */
export function blockHeld(c, e, t, from, { cleared, live = null, done = false }) {
  const i = c.tiles.room[t], r = i >= 0 ? i : c.rooms.findIndex((R) => R.id === e.room), room = c.rooms[r].id, inside = heldFrom(c, from, r);
  if (c.waves && c.waves[room] && c.waves[room].length && !cleared.has(room) && ((inside && waveWhen(c, room) == null) || !!(live && live.has(room)))) return true;   // (S-093b: one that waits holds nothing till it has begun)
  return !done && inside && Object.values(c.ents).some((x) => x.glyph === 'M' && x.room === room);
}
/** how compiled Hollow c rests once it is solved (S-073): its bridges up, its lanterns lit and its reliquary open, its blocks and switches where its
 *  solution leaves them */
export function restOf(c) {
  const D = { open: {}, lit: {}, blocks: {}, state: {} }, at = new Map(), E = Object.values(c.ents);
  for (const e of E) { if (e.kind === 'bridge') D.open[e.id] = true; if (e.glyph === 'l') D.lit[e.id] = true; if (e.reliquary) D.state.stage = 2; }
  for (const [act, id, dir] of c.solution || []) {
    if (act === 'hit') D.state[id] = !D.state[id];
    else if (act === 'pull') { for (const b of blockEnts(c)) if (b.room === c.ents[id].room) at.delete(b.id); }
    else if (act === 'push') { const t = at.get(id) ?? c.ents[id].t; at.set(id, 2 * t - pushFrom(c, t, dir)); }   // (as far the other way as he stands)
  }
  for (const [id, t] of at) D.blocks[id] = cellOf(c, t);
  return D;
}
/** where block i of bl goes when Pip, standing behind it, pushes it `dir`, or −1 (held, or the shared rule refuses).
 *  o: { pass(tile): may a block enter that door now?, cleared, live, done } */
export function pushTarget(c, list, bl, i, dir, o) {
  return blockHeld(c, list[i], bl[i], pushFrom(c, bl[i], dir), o) ? -1 : pushTo(c, bl, i, dir, o.pass);
}
/** may a block enter door entity e's tile (the solver's rule: only a block holds a plate for it, never Pip's weight)?
 *  on(plateId): is a block on that plate? */
export function doorTakesBlock(e0, D, S, live, on) {
  const e = now(e0, flipped(D));
  if (e.glyph === 'X' || e.glyph === 'O' || isOpen(D, e.id)) return true;
  if (e.kind === 'glowbud') return doorWants(e, D, query(D, S, live, e));
  return e.glyph === 'D' && doorOpen(e.when, { ...query(D, S, live, e), plate: on });
}
/** half a block (m), how close Pip's body counts as touching it, how long he leans on it and how straight (cos 30°) */
export const BLOCK_HALF = 0.95, TOUCH = 0.05, PUSH_T = 0.35, PUSH_COS = Math.cos(Math.PI / 6);
/** the way Pip at (px, pz) with body radius r, wishing to go (mx, mz), leans on a block centred at (x, z): 'N' 'E' 'S'
 *  'W', or null (not touching a face, or more than 30° off its normal) */
export function leanDir(px, pz, r, mx, mz, x, z) {
  const dx = x - px, dz = z - pz, ax = Math.abs(dx), az = Math.abs(dz), l = Math.sqrt(mx * mx + mz * mz);
  if (l < 1e-6 || Math.max(ax, az) > BLOCK_HALF + r + TOUCH || Math.min(ax, az) >= BLOCK_HALF) return null;
  if (ax > az) return (mx / l) * Math.sign(dx) >= PUSH_COS ? (dx > 0 ? 'E' : 'W') : null;
  return (mz / l) * Math.sign(dz) >= PUSH_COS ? (dz > 0 ? 'S' : 'N') : null;
}
const WAY = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
/** does Pip, wishing to go (mx, mz), still hold on `dir`, the way he pushed (within 30° of it)? */
export const holdsOn = (dir, mx, mz) => { const l = Math.hypot(mx, mz); return l > 0.3 && (mx * WAY[dir][0] + mz * WAY[dir][1]) / l >= PUSH_COS; };
/** does tile t have a plate a block holds down? */
export const onPlate = (c, t) => Object.values(c.ents).some((e) => e.t === t && (e.glyph === 'P' || e.glyph === 'p') && e.kind !== 'pitplate');

// ------------------------------------------------------------------ S-052b: waves
/** at most this many of a room's wave enemies alive at once (R5, the shipped rule) */
export const WAVE_ALIVE = 4;
/** how far apart the enemies of a wave that share a spawn point stand (m) */
export const WAVE_SPREAD = 0.8;

/** a room's compiled waves (c.waves[room]: [{ wave, species, n, at, points }]) → its waves in order, each the list of
 *  its spawns [{ species, x, z, alt?, roost?, lamp? }]: n per entry, over its points in turn (a point used again: a step around it) */
export function wavePlan(list) {
  const by = new Map();
  for (const w of list || []) {
    const k = Number.isFinite(w.wave) ? w.wave : 1, pts = w.points && w.points.length ? w.points : null;
    if (!pts || !w.species) continue;
    if (!by.has(k)) by.set(k, []);
    const out = by.get(k), n = Math.max(0, Math.floor(w.n ?? 1));
    for (let i = 0; i < n; i++) {
      const p = pts[i % pts.length], ring = Math.floor(i / pts.length), a = ring * 2.4;
      out.push({ species: w.species, ...(w.alt != null ? { alt: w.alt } : {}), ...(w.roost ? { roost: true } : {}), ...(w.lamp ? { lamp: true } : {}), x: p.x + (ring ? Math.sin(a) * WAVE_SPREAD : 0), z: p.z + (ring ? Math.cos(a) * WAVE_SPREAD : 0) });
    }
  }
  return [...by.keys()].sort((a, b) => a - b).map((k) => by.get(k)).filter((g) => g.length);
}

/** is door entity e sealed by a live wave? beside: the rooms it joins; live: the room ids whose wave is live. A `clear`
 *  door seals until it has opened for good; a `seal: true` door (the way in) seals whatever its own state */
export function doorSealed(e0, D, beside, live) {
  const e = now(e0, flipped(D));
  if (!live || !live.size || !(beside || []).some((r) => live.has(r))) return false;
  if (e.seal === true) return true;
  return kinds(e.when).includes('clear') && !isOpen(D, e.id);
}
/** the `clear` condition of an entity beside rooms `beside` (cleared: the room ids cleared this visit): one of the wave
 *  rooms beside it is cleared, or none of them has waves. One is enough, as in the solver: the door between two wave
 *  rooms opens from the side Pip has cleared (the far room's wave only starts once he is through it). The boss's room
 *  (its `M`) counts as a wave room, cleared once the dungeon is `done` */
export function clearMet(c, beside, cleared, done = false) {
  const wave = (r) => !!(c.waves && c.waves[r] && c.waves[r].length), boss = (r) => Object.values(c.ents).some((e) => e.glyph === 'M' && e.room === r);
  const rs = (beside || []).filter((r) => wave(r) || boss(r));
  return !rs.length || rs.some((r) => (wave(r) && cleared.has(r)) || (done && boss(r)));
}
/** can door entity e ever be sealed in dungeon c (a `clear` or `seal: true` door beside a room with waves)? */
export function canSeal(e, c, beside) {
  if (!(e.seal === true || kinds(e.when).includes('clear'))) return false;
  return (beside || []).some((r) => c.waves && c.waves[r] && c.waves[r].length);
}

/** the way out of room `ri` (an index) of compiled dungeon c, for the compass (charter.md#dark-places: in the dark it always shows one): an
 *  exit of the room itself, else the steps up out of a cellar, else the way he came in → that entity, or null */
export function wayOut(c, ri) {
  const id = c.rooms[ri]?.id, E = Object.values(c.ents), X = E.filter((e) => e.glyph === 'X'), entry = E.find((e) => e.glyph === '@');
  return X.find((e) => e.room === id) || E.find((e) => e.up === true && e.room === id) || X.find((e) => e.room === entry.room) || X[0] || null;
}

// ------------------------------------------------------------------ S-052b: the map card
/** door colours by glyph with the map (dungeons.md R8; the step's palette): locked, boss, glowbud, any other. A lock or a bud that is
 *  open for good has the plain one: what is left to open stands out */
export const MAP_DOOR = { L: '#c9a24a', B: '#c2563f', g: '#ffcf7a' }, MAP_DOOR_PLAIN = '#8a6a4a';
export const MAP_ROOM = '#f3e6c4', MAP_WALL = '#7a5236';
const CHESTS = 'c&%K$H';

/** what the dungeon map card draws (pure; world metres, the tile's centre): c the compiled dungeon (W.dungeon), half
 *  the World's half size, D its save entry (S.dungeons[id] or null), chests S.chests, id the dungeon's id.
 *  → { rooms: [{ id, cells: [[x, z]] }] (visited ones; every room with the map, and in a Hollow, which has none), walls: [[x, z]] (the wall tiles
 *  beside a room drawn), doors: [{ id, x, z, colour, bud? }] (beside a room drawn; coloured by kind with the map, else plain; bud: a
 *  shut glowbud's, drawn round),
 *  stars: [{ id, x, z }] (with the Chime Stone: the unopened chests but the Root Key's), gold: [{ id, x, z }] (with it:
 *  the unopened Root Key chest), spiral: { x, z } | null (with it: the boss room's centre: the room holding `M`, else
 *  the one behind the boss door), stairs: [{ id, x, z, to: { x, z } | null }] (S-060b: the `^` of the rooms drawn; to: the far
 *  end, when its room is drawn too), map, compass } */
export function mapModel(c, half, D, chests = {}, id = c && c.id) {
  const T = c.tiles, xz = (t) => [(t % T.w) * TILE + 1 - half, Math.floor(t / T.w) * TILE + 1 - half];
  const map = !!(D && D.map === true), compass = !!(D && D.compass === true);
  const seen = (R) => map || c.kind === 'hollow' || !!(D && isObj(D.rooms) && D.rooms[R.id] === true);
  const shown = new Set(), rooms = [];
  c.rooms.forEach((R, i) => { if (seen(R)) { shown.add(i); rooms.push({ id: R.id, cells: R.cells.map(xz) }); } });
  const walls = [], doors = [], wallSeen = new Set();
  const byTile = new Map(Object.values(c.ents).map((e) => [e.t, e]));
  for (const ri of shown) for (const t of c.rooms[ri].cells) {
    for (const u of [t - T.w - 1, t - T.w, t - T.w + 1, t - 1, t + 1, t + T.w - 1, t + T.w, t + T.w + 1]) {
      if (u < 0 || u >= T.g.length || wallSeen.has(u)) continue;
      if (T.cls[u] === WALL) { wallSeen.add(u); walls.push(xz(u)); }
      else if (T.cls[u] === DOOR) {
        wallSeen.add(u);
        const e = byTile.get(u), g = !map || !e || (e.glyph !== 'B' && isOpen(D, e.id)) ? '' : e.glyph;   // (B: that is where he is, open or not)
        doors.push({ id: e ? e.id : null, x: xz(u)[0], z: xz(u)[1], colour: MAP_DOOR[g] || MAP_DOOR_PLAIN, ...(g === 'g' ? { bud: true } : {}) });
      }
    }
  }
  const stars = [], gold = [];
  let spiral = null;
  if (compass) {
    for (const e of Object.values(c.ents)) {
      if (!CHESTS.includes(e.glyph) || (chests && chests[id + ':' + e.id])) continue;
      (e.glyph === 'K' ? gold : stars).push({ id: e.id, x: e.x, z: e.z });
    }
    const E = Object.values(c.ents), M = E.find((e) => e.glyph === 'M'), B = E.find((e) => e.glyph === 'B');
    let R = M ? c.rooms.find((r) => r.id === M.room) : null;
    if (!R && B) R = c.rooms.find((r) => r.id !== B.room && r.cells.some((t) => [B.t - T.w, B.t + 1, B.t + T.w, B.t - 1].includes(t))) || null;
    if (R) spiral = { x: R.centre.x, z: R.centre.z };
  }
  const drawn = (e) => shown.has(c.rooms.findIndex((r) => r.id === e.room));
  const stairs = Object.values(c.ents).filter((e) => e.glyph === '^' && c.ents[e.pair] && drawn(e)).map((e) => ({ id: e.id, x: e.x, z: e.z, to: drawn(c.ents[e.pair]) ? { x: c.ents[e.pair].x, z: c.ents[e.pair].z } : null }));
  return { rooms, walls, doors, stars, gold, spiral, stairs, map, compass };
}
