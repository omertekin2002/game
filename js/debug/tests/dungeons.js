// The `dungeons` in-page suite (S-050; registered by js/debug/tests.js, only loaded with ?debug=1): the dungeon recipe
// (js/realms/recipes/dungeon.js), the room camera, the interior light profile and the dungeon rules, in the hidden debug
// realm sandbox_dungeon (js/realms/dungeons/sandbox_dungeon.js).
//   enter and leave   Pip arrives at the entry spawn, generation (compile + World) under 150 ms; its X takes him back
//                     to the sandbox
//   room camera       TP at every room's centre and 1 m from each of its walls, yaw 0-330° in 30° steps at pitch -12° and
//                     +30°: the camera stays in the room's box (± 0.2 m), at least 0.15 m under its ceiling and out of
//                     the wall boxes
//   far and fog       camera.far 120, the fog 6-60 m in the dungeon's dark tint; in the dark room 2-14 m
//   dizzy             G.debug.down() in r3 wakes Pip at the entrance with full hearts and "Pip woke up at the entrance."
//   pits              walking off the pit's edge, then a warp onto tile (9, 9): Pip is back on the last safe tile, no
//                     hearts lost, the hint once
//   dark room         r3's entrance with the lamps off (G.debug.perf.lights(false)): mean luminance ≥ 0.10 (the frame
//                     drawn into a 64 × 36 canvas)
//   kit budget        S-051: the interior kit (js/props-interior.js) in place (every wall tile, the arches and leaves, the
//                     entity props, the six wall torches, the dressing), and at the realm's 4 views in both cameras
//                     (G.debug.perf.views) ≤ 120 calls and ≤ 150 k triangles in all
//   no hitch          S-051: out to the sandbox (the kit's materials freed) and in again: the swap's warm-up compiles
//                     the kit (dungeon-mod warmRoots), so touring the 4 views in both cameras, lit and dark, compiles no
//                     new shader program (renderer.info.programs)
//   key and locked door      S-052: r1:L1 is shut (a body collider) and says "It needs a small key."; walking onto r1:k1
//                     gives the key with its beat; Unlock · Door uses it, the door opens for good and the key is gone
//   Root Key and boss door   S-052: r3:B1 says its line without the Root Key; the map, Chime Stone and Root Key chests
//                     give their items with their beats (S.chests['sandbox_dungeon:<ent>']); Unlock · Big door keeps
//                     the key; the gem chest pays 40 gems
//   plate door follows the plate   S-052: forcing r2:P1 opens r2:D1 live, releasing it shuts it; Pip on r1:p1 emits
//                     EV.PUZZLE on, stepping off emits it off; the plate sinks
//   Continue keeps puzzle state    S-052: the keys, opened doors, chests and visited rooms survive a Continue
//                     (G.debug.loadSave of the live save object), and the doors show it at once
//   wave once per visit   S-052b: walking into r4 starts its wave (one slime, kept to r4), r3:B1 (seal: true) is sealed
//                     (collider in, vines up); the poof clears r4 and the vines fall; back into r4 spawns nothing; out
//                     to the sandbox and in again, the wave spawns once more and the opened door stays open for good
//   map and Chime Stone on the map card   S-052b: the card titled with the dungeon's name and its four legend words;
//                     the visited room only, every room with the map (doors coloured), stars, a gold dot and the boss
//                     spiral with the Chime Stone
//   item-get portraits   S-052b: the small key, map, Chime Stone and Root Key beats show their icons_items cells (with
//                     ?noassets=all: each cell's glyph)
//   switch toggles and door follows   S-053: a real swing turns r1:s1 on (EV.HIT 'switch', the gold crystal), r1:D1 opens;
//                     no second flip within 0.5 s; the next swing turns it off and the door shuts; a switch with `lights`
//                     lights its lantern for good, with its vein on the floor for 0.6 s
//   push onto hold plate   S-053: Pip walking south into r2:b1 slides it a tile after 0.35 s, twice: r2:P1 down, r2:D1 open
//   Continue keeps the block   S-053: after a loadSave the block stands on r2:P1 and r2:D1 is open, at once
//   lever resets      S-053: Use · Lever: the block fades out, comes back on its start tile, r2:D1 shuts; it waits while Pip
//                     stands there
//   block on the entrance   S-053: Pip gets dizzy with a block on the `@` tile: he wakes there, walks out, then it is solid
//   blocked push does nothing   S-053: against a wall, into a shut door and at 45°, the block stays
//   full solution     S-053: the map's own `solution`, played with real swings and walking, reaches and clears r4
//   Home interiors (S-054), in the test cottage behind the sandbox's house front:
//   sandbox door      Use · Enter at the house front enters sandbox_cottage, its door leads back to the front's apron: the
//                     resident sandbox, no generation, under 100 ms (the swap's own work: realms.last.ms; the time from Use to
//                     EV.REALM, with the fades, is noted)
//   no enemies        its region row has no species and max 0: 200 forced spawn rolls with that row in home's woods (where
//                     home's own row spawns), a species in its table or not, spawn nothing
//   the clock runs    S.tod advances inside; the nook track and bed play
//   home door         a temporary DOOR_PORTALS[0] to the cottage, needs flag:test:door: without the flag door 0 Knocks as
//                     shipped, for ever; with it the first Use says the shipped line, the second enters; the way out puts
//                     Pip 1.5 m outside door 0, facing away from it, in the same home World (kept, not generated)
//   window card       day until 19:48, night until 04:36
//   cottage cameras   TP and FP, every 30° at spots all over the room: the camera stays in the room, under the ceiling, out
//                     of the walls and the tall furniture; Pip walks into no piece
//   round the furniture   walked diagonally at the armchair's and the chairs' corners, Pip slides past, never held still
//   map card          titled with the house's name, no dungeon legend
//   door sound        Use on the way out in mid-air (the swap is refused) is silent; on the ground it sounds once
//   save inside       Continue puts Pip back on his own spot in the cottage, against the armchair's corner too; the door then
//                     leads to the sandbox
//   Pip's Nook (S-056a), behind the Great Tree's root door:
//     before Wenna wakes   on act1-bloomed: no door drawn, no prompt, nothing in Pip's way, the planting whole
//     home and back        with wennaAwake: the prompt, the door solid, Use → `entry`, its way out → nook_door in < 100 ms
//     the room             the name card once, the bed's line, the lid on the stair while Under the Roots cannot be entered (and
//                          off when it can: up again at `stair`), the Keepsake Hollow's door on lanternGot (shut, it says what it waits for), Continue in the room
//     cameras and walking  both cameras stay in the two rooms, no sconce hangs in front of the third-person one; Pip walks into no piece, nor into the stair's well
//   The Keepsake Hollow (S-056b): home's shelf with two keepsakes and two dotted rings, its count; all four: the plaque lights as
//     he steps in and reads its fifth line; every other plaque blank and silent; the painted windows by day and night
//   Under the Roots (S-059): js/debug/tests/under-roots.js; its painted art and dressings (S-062): js/debug/tests/under-roots-art.js
import * as THREE from 'three';
import { shapeDist } from '../../world-collide.js';
import { t as text } from '../../text/index.js';
import { TILE, MARGIN } from '../../realms/dungeon-compile.js';
import { Assets } from '../../assets.js';
import { sheetReady } from '../../hud/icons.js';
import { CELL_GLYPH } from '../../realms/fallbacks.js';
import { REALMS } from '../../realms/index.js';
import { EV } from '../../events.js';
import SANDBOX from '../../realms/dungeons/sandbox_dungeon.js';
import { DOOR_LINES, SAVE_KEY } from '../../data.js';
import { MAP_ROOM, MAP_WALL } from '../../dungeon-puzzle.js';
import { DOOR_PORTALS, fillDoorPortals, portalState } from '../../portals.js';
import { trySpawnEnemy } from '../../spawn.js';
import { store } from '../../core.js';
import { awake } from './awake.js';
import underRoots from './under-roots.js';
import underRootsArt from './under-roots-art.js';

const ID = 'sandbox_dungeon', HOUSE = 'sandbox_cottage', D2R = Math.PI / 180;
const _m = new THREE.Matrix4();
const feedLines = (game) => game.ui.feed.lines.filter((l) => !l.out).map((l) => l.e.textContent);
const until = (t, cond, max) => { for (let i = 0; i < max; i++) { if (cond()) return i; t.frames(1); } return cond() ? max : -1; };
/** the centre of map tile (col, row) (L1 at [0, 0], inside the compiler's margin) in world metres */
const tileXZ = (W, col, row) => [col * TILE + 1 + MARGIN - W.half, row * TILE + 1 + MARGIN - W.half];

/** frames until the swap (and its fades) are over; under the manual clock a held fade waits on real time */
async function settleSwap(t, max = 20000) {
  const { game } = t;
  for (let i = 0; i < max && (game.realms.busy || game.trans); i++) {
    if (game.trans && game.trans.phase !== 'hold') t.frames(1); else await new Promise((r) => setTimeout(r, 0));
  }
}
/** Pip in the test dungeon (at `spawn`, its arrival by default) → its World, or null */
async function enter(t, spawn = null) {
  const { game, D } = t;
  if (game.realms.id !== ID || spawn) {
    const r = await D.realm(ID, spawn);
    if (!t.ok(r && r.ok !== false && game.realms.id === ID, `entered ${ID}`, r)) return null;
  }
  t.frames(2);
  return game.world;
}
/** Pip in the test cottage (S-054) → its World, or null */
async function enterHouse(t) {
  const { game, D } = t;
  if (game.realms.id !== HOUSE) {
    const r = await D.realm(HOUSE);
    if (!t.ok(r && r.ok !== false && game.realms.id === HOUSE, `entered ${HOUSE}`, r)) return null;
  }
  t.frames(2);
  return game.world;
}
/** the fixture save act1-bloomed (Act I done, Wenna asleep) Continued, Pip at home */
async function loadBloomed(t) {
  const { game, D } = t;
  if (game.realms.id !== 'home') await D.realm('home');
  D.loadSave(await (await fetch(new URL('../../../tests/fixtures/saves/act1-bloomed.json', import.meta.url))).json());
  await settleSwap(t);
  t.frames(3);
  if (game.ui.dlg) t.dlgDone();
  D.setTime(12); D.freezeTime(true); D.freezeAI(true); D.god(true); D.setView('fp', { instant: true });
  t.frames(2);
}
/** Use on what Pip looks at, and the swap it starts, to its end */
async function useDoor(t) {
  t.press('interact');
  t.frames(1);
  await settleSwap(t);
  t.frames(2);
}
/** the dungeon module (js/dungeon-mod.js) */
const mod = (game) => game.modules.find((m) => m && m.name === 'dungeon');
/** the test dungeon's puzzle state wiped from the save (S.dungeons and its S.chests), as on a first visit */
function fresh(game) {
  const S = game.S;
  if (S.dungeons) delete S.dungeons[ID];
  for (const k of Object.keys(S.chests)) if (k.startsWith(ID + ':')) delete S.chests[k];
}
/** the lines of the dialogue box open now (null: none) */
/** deep equality of plain data (JSON, object keys in any order) */
const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const dlgLines = (game) => (game.ui.dlg ? game.ui.dlg.lines.map(String) : null);
/** the prompt a target record would show ('Unlock · Door') */
const label = (game, o, kind) => game.labelTarget({ o, kind, verb: '', name: '', label: '', key: '' }).label;

/** Pip in the Keepsake Hollow with the keepsakes `found` (S-056b): fn({ W, v: the shelves' view, at, stand(land): before that
 *  shelf }), then the save as it was */
async function inHollow(t, found, fn) {
  const { game, D } = t;
  await D.realm('nook');
  const S0 = game.S.secrets;
  try {
    game.S.secrets = Object.fromEntries(found.map((id) => [id, true]));
    awake(D); D.flags.set('lanternGot', true); D.flags.set('scene:ch7-keepsakes', true);   // (they stand there once he is back from the bottom: S-067, js/debug/tests/wenna-roots.js)
    D.setTime(12); D.setView('fp', { instant: true }); t.frames(60);
    const W = game.world, stand = (land) => {
      const f = game.world.furniture.find((q) => q.land === land), s = Math.sin(f.rot), c = Math.cos(f.rot);
      D.teleport(f.x + s * 1.9, f.z + c * 1.9, Math.atan2(-s, -c), 0); t.frames(20);
    };
    await fn({ W, v: game.modules.find((m) => m.name === 'shelves').view, at: (c, r) => tileXZ(W, c, r), stand });
  } finally { game.S.secrets = S0; awake(D, null); D.flags.set('lanternGot', null); D.flags.set('scene:ch7-keepsakes', null); if (game.ui.dlg) t.dlgDone(); }
}
/** the scale entity `id`'s piece is drawn at (its instance matrix) */
function drawn(game, id, piece) {
  const s = mod(game).view.kit.slots[id].find((q) => q.piece === piece);
  s.mesh.getMatrixAt(s.i, _m);
  const e = _m.elements;
  return { s: Math.hypot(e[0], e[1], e[2]), x: e[12], z: e[14] };
}
/** one real swing at switch `id` from the tile south of it, then the swing's end (a press within 120 ms of a dialogue
 *  closing never swings: js/interact.js) */
async function swingAt(t, W, id) {
  await t.wait(130);
  const e = W.dungeon.ents[id];
  t.D.teleport(e.x, e.z + 1.25, Math.PI, 0);
  t.frames(2);
  t.press('attack');
  t.frames(30);
}
const DIR = { N: [0, -1, Math.PI], E: [1, 0, Math.PI / 2], S: [0, 1, 0], W: [-1, 0, -Math.PI / 2] };
/** Pip walks into block `id` toward `dir` from the tile behind it until it starts to slide (at most max frames), then
 *  waits for the slide's end → the frames it took, or -1 (it never moved) */
function walkPush(t, id, dir, max = 120) {
  const { game, D } = t, b = mod(game).pz.blocks.find((q) => q.e.id === id), [dx, dz, yaw] = DIR[dir];
  D.teleport(b.x - dx * 1.6, b.z - dz * 1.6, yaw, 0);
  t.frames(1);
  D.move(0, 1);
  const n = until(t, () => b.mode === 'slide', max);
  D.move(0, 0);
  if (n >= 0) until(t, () => !b.mode, 40);
  t.frames(2);
  return n;
}
/** a walkable point near (x, z): (x, z) itself, else the nearest of a ring search out to 2 m */
function walkableNear(W, x, z) {
  if (W.walkable(x, z)) return [x, z];
  for (let r = 0.5; r <= 2; r += 0.5) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (W.walkable(px, pz)) return [px, pz];
    }
  }
  return null;
}

export default function register(suite) {
  suite('dungeons', [
    ['enter and leave: Pip at the entry spawn, generation under 150 ms, the X takes him back to the sandbox', async (t) => {
      const { game } = t;
      const W = await enter(t);
      if (!W) return;
      const last = game.realms.last, sp = W.spawns.entry, p = game.player.pos;
      t.note('last', last);
      t.ok(!!W.dungeon && W.palette && W.palette.interior === true, 'a dungeon World (W.dungeon) with an interior palette');
      t.ok(Math.hypot(p.x - sp.x, p.z - sp.z) < 0.6, `Pip at the entry spawn (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) vs (${sp.x}, ${sp.z})`);
      t.ok(W.walkable(p.x, p.z), 'on walkable ground');
      t.ok(last && last.genMs < 150, `generation ${last && last.genMs} ms < 150 (compile ${W.compileMs.toFixed(1)} ms)`, last);
      const X = W.portals.find((q) => q.id === ID + ':exit');
      if (!t.ok(!!X && X.how === 'use' && X.verb === 'Enter' && X.to.realm === 'sandbox', 'the X is a Use portal to the sandbox', X)) return;
      game.usePortal(X);
      t.frames(1);
      await settleSwap(t);
      t.frames(2);
      t.eq(game.realms.id, 'sandbox', 'X took Pip to the sandbox');
      t.ok(game.world.walkable(game.player.pos.x, game.player.pos.z), 'Pip stands on walkable ground there');
    }],

    ['room camera: at each room\'s centre and 1 m from each wall, every 30° of yaw at pitch -12° and +30°, the TP camera stays in the room and under its ceiling', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      D.setView('tp');
      t.frames(2);
      const TV_BOOM = game.view.tp.boom;
      t.eq(game.view.tp.boom, 1.9, 'the interior boom (TUNE.view.interior.boom)');
      t.ok(game.view.tp.boomMin === 1.4 && game.view.tp.boomMax === 2.8, 'the interior zoom range 1.4-2.8 m', { min: game.view.tp.boomMin, max: game.view.tp.boomMax });
      const walls = W.colliders.filter((c) => c.kind === 'dwall'), cam = game.camera.position, rows = [];
      for (const q of W.dungeon.ceilings) {
        const ix = q.hx - TILE, iz = q.hz - TILE;   // the box's inner edge: its ring of wall tiles inside
        const spots = [[q.x, q.z, 'centre'], [q.x - ix + 1, q.z, 'west'], [q.x + ix - 1, q.z, 'east'], [q.x, q.z - iz + 1, 'north'], [q.x, q.z + iz - 1, 'south']];
        let worst = { box: -Infinity, ceil: Infinity, wall: Infinity }, n = 0;
        for (const [sx, sz, where] of spots) {
          const at = walkableNear(W, sx, sz);
          if (!t.ok(!!at, `${q.room} ${where}: walkable ground near (${sx}, ${sz})`)) continue;
          for (const pitch of [-12, 30]) {
            for (let deg = 0; deg < 360; deg += 30) {
              D.teleport(at[0], at[1], deg * D2R, pitch * D2R);
              t.frames(6);
              n++;
              const out = Math.max(Math.abs(cam.x - q.x) - q.hx, Math.abs(cam.z - q.z) - q.hz);
              const under = q.y - cam.y;
              let inWall = Infinity;
              for (const c of walls) if (cam.y < c.y1) inWall = Math.min(inWall, shapeDist(c, cam.x, cam.z));
              const s = { where, yaw: deg, pitch, cam: [+cam.x.toFixed(2), +cam.y.toFixed(2), +cam.z.toFixed(2)] };
              if (out > worst.box) worst = { ...worst, box: out, boxAt: s };
              if (under < worst.ceil) worst = { ...worst, ceil: under, ceilAt: s };
              if (inWall < worst.wall) worst = { ...worst, wall: inWall, wallAt: s };
            }
          }
        }
        rows.push({ room: q.room, n, ...worst });
        t.ok(worst.box <= 0.2, `${q.room}: the camera stays in the room's box (worst ${worst.box.toFixed(2)} m out ≤ 0.2, ${n} looks)`, worst.boxAt);
        t.ok(worst.ceil >= 0.15, `${q.room}: the camera stays ≥ 0.15 m under the ${q.y} m ceiling (worst ${worst.ceil.toFixed(2)} m)`, worst.ceilAt);
        t.ok(worst.wall >= -0.05, `${q.room}: the camera never goes into a wall box (closest ${worst.wall.toFixed(2)} m)`, worst.wallAt);
      }
      t.note('rooms', rows);
      // just inside the X, zoomed all the way out, facing into the hall: the camera stays inside (the exit's camera stop)
      const r1 = W.dungeon.ceilings.find((q) => q.room === 'r1'), X = W.portals.find((q) => q.id === ID + ':exit'), tp = game.view.tp;
      tp.boom = tp.boomMax;
      const atX = [];
      for (const pitch of [-12, 30]) {
        D.teleport(X.x, X.z + 1.05, 0, pitch * D2R);
        t.frames(20);
        atX.push({ pitch, cam: [+cam.x.toFixed(2), +cam.y.toFixed(2), +cam.z.toFixed(2)], out: +(Math.abs(cam.z - r1.z) - r1.hz).toFixed(3) });
      }
      tp.boom = TV_BOOM;
      t.note('exit', atX);
      t.ok(atX.every((a) => a.out <= 0.2), `at the exit, zoomed out to ${tp.boomMax} m: the camera stays in the hall (worst ${Math.max(...atX.map((a) => a.out))} m out)`, atX);
      // beside a solid placeholder (r1's switch), looking up: the camera rides over the box, never inside it
      const solids = W.colliders.filter((c) => c.kind === 'dsolid'), sw = W.dungeon.ents['r1:s1'];
      let worstSolid = Infinity;
      for (let deg = 0; deg < 360; deg += 30) {
        D.teleport(sw.x, sw.z + 1.3, deg * D2R, 30 * D2R);
        t.frames(6);
        for (const c of solids) if (cam.y < c.y1) worstSolid = Math.min(worstSolid, shapeDist(c, cam.x, cam.z));
      }
      t.ok(solids.length > 0 && worstSolid >= -0.05, `beside the switch: the camera never goes into a solid box (closest ${worstSolid.toFixed(2)} m)`);
      D.setView('fp');
      t.frames(2);
      t.ok(game.view.tp.boom === 1.9 && game.view.mode === 'fp', 'FP keeps its own rig (the interior boom waits for TP)');
    }],

    ['far plane 120, the fog 6-60 m in the dark tint; 2-14 m in a dark room', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      D.dungeon.roomDark(0);
      D.atmo.snapFog();
      t.frames(2, { draw: true });
      const f = game.scene.fog, P = W.palette, tint = P.fog.all[2];
      t.note('fog', f && { near: f.near, far: f.far, color: f.color && f.color.getHexString(), far3: game.camera.far });
      t.eq(game.camera.far, 120, 'camera.far = W.palette.far (120)');
      t.ok(!!f && Math.abs(f.near - 6) < 0.01 && Math.abs(f.far - 60) < 0.01, `fog ${f && f.near}-${f && f.far} m = 6-60`);
      t.ok(game.sky.dome && game.sky.dome.visible === false, 'the sky dome is hidden');
      t.ok(game.scene.background && game.scene.background.getHex() === tint, `the clear colour is the dark tint #${tint.toString(16)}`, game.scene.background && game.scene.background.getHexString());
      t.ok(game.sky.sun.castShadow === false && game.sky.sun.intensity === 0, 'the sun is off, no shadow box', { cast: game.sky.sun.castShadow, i: game.sky.sun.intensity });
      D.dungeon.roomDark(1);
      D.atmo.snapFog();
      t.frames(2, { draw: true });
      t.ok(Math.abs(f.near - 2) < 0.01 && Math.abs(f.far - 14) < 0.01, `a dark room: fog ${f.near}-${f.far} m = 2-14`);
      t.ok(Math.abs(game.sky.ambientK - 0.22) < 0.01, `a dark room: ambient ${game.sky.ambientK} = 0.22`);
      D.dungeon.roomDark(null);
    }],

    ['dizzy in r3 wakes Pip at the entrance with full hearts and "Pip woke up at the entrance."', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      const [x, z] = tileXZ(W, 10, 7);
      D.teleport(x, z, 0, 0);
      t.frames(2);
      t.eq(W.dungeon.rooms[W.roomAt(game.player.pos.x, game.player.pos.z)].id, 'r3', 'Pip stands in r3');
      game.S.hp = 1;
      D.down();
      const n = until(t, () => game.player.state !== 'dizzy' && !game.trans, 600);
      t.frames(2);
      const sp = W.spawns.entry, p = game.player.pos;
      t.ok(n >= 0, `awake again after ${n} frames`);
      t.ok(Math.hypot(p.x - sp.x, p.z - sp.z) < 0.6, `woke at the entry spawn (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
      t.eq(game.S.hp, game.S.maxHp, 'full hearts');
      t.ok(feedLines(game).includes(text('ui.dizzy.entrance')), 'the toast reads "Pip woke up at the entrance."', feedLines(game));
    }],

    ['pits: walking off the edge, then a warp onto tile (9, 9): Pip is back on the last safe tile with no hearts lost; the hint shows once', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      const [sx, sz] = tileXZ(W, 10, 7), [px, pz] = tileXZ(W, 9, 9), pl = game.player;   // (10, 8) is open floor ((9, 8) holds a chest)
      // the hint is once per dungeon per page session: start from a fresh session state, count the toasts themselves
      // (not the feed, which a repeated run shares), and put both back afterwards
      const mod = game.modules.find((m) => m && m.name === 'dungeon'), whooped0 = mod.whooped, toast0 = game.ui.toast;
      const hint = text('ui.dungeon.whoops');
      let shown = 0;
      mod.whooped = new Set();
      game.ui.toast = function (msg) { if (msg === hint) shown++; return toast0.call(this, msg); };
      const hints = () => shown, h0 = 0;
      const falls0 = D.dungeon.info().falls, hp = game.S.hp;
      const rounds = [];
      try {
        for (let k = 0; k < 2; k++) {
          D.teleport(sx, sz, 0, 0);   // two tiles north of the pit, facing it (south)
          t.frames(40);   // grounded on a floor tile for > 0.5 s: the safe tile
          const safe = D.dungeon.info().safe;   // (walking on, the last floor tile before the edge becomes the safe one)
          let minZ = null;
          if (k === 0) {
            // round 1: walk south, off the pit's edge (the player's walker may step into a hazard cell)
            D.move(0, 1);
            for (let i = 0; i < 300 && D.dungeon.info().falls === falls0; i++) { t.frames(1); if (W.hazard(pl.pos.x, pl.pos.z)) minZ = Math.max(minZ ?? -Infinity, pl.pos.z); }
            D.move(0, 0);
          } else {
            // round 2: the issue's warp onto (9, 9): over the pit at floor height, falling
            pl.pos.set(px, safe.y, pz); pl.prev.copy(pl.pos); pl.grounded = false; pl.vy = 0;
          }
          const n = until(t, () => D.dungeon.info().falls > falls0 + k && !game.trans && !D.dungeon.info().fading, 300);
          t.frames(2);
          rounds.push({ n, safe: D.dungeon.info().safe, inPit: minZ, at: [+pl.pos.x.toFixed(2), +pl.pos.y.toFixed(2), +pl.pos.z.toFixed(2)], hp: game.S.hp, hints: hints() });
        }
      } finally {
        game.ui.toast = toast0;
        for (const id of whooped0) mod.whooped.add(id);
      }
      t.ok(rounds[0].inPit !== null, 'walking south took Pip over the pit\'s edge (no wall at a hazard)', rounds[0]);
      t.note('rounds', rounds);
      const r0 = rounds[0];
      t.ok(r0.n >= 0, `fell and came back (${r0.n} frames)`);
      t.ok(Math.hypot(r0.at[0] - r0.safe.x, r0.at[2] - r0.safe.z) < 0.3, `back on the safe tile (${r0.safe.x}, ${r0.safe.z})`, r0);
      t.ok(W.walkable(r0.at[0], r0.at[2]), 'the safe tile is walkable ground');
      t.eq(game.S.hp, hp, 'no hearts lost');
      t.eq(r0.hints - h0, 1, 'the first fall says "Whoops! Pip climbed back out."');
      t.eq(rounds[1].hints - h0, 1, 'the second fall says nothing more');
      t.eq(D.dungeon.info().falls - falls0, 2, 'two falls counted');
    }],

    ['dark room: r3\'s entrance with the lamps off still reads (mean luminance ≥ 0.10)', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      const [x, z] = tileXZ(W, 10, 7);
      D.teleport(x, z, 0, 0);
      D.perf.lights(false);
      try {
        t.frames(45);   // the 0.6 s blend into the dark
        D.atmo.snapFog();
        t.frames(1, { draw: true });
        const c = document.createElement('canvas');
        c.width = 64; c.height = 36;
        const cx = c.getContext('2d', { willReadFrequently: true });
        cx.drawImage(game.renderer.domElement, 0, 0, 64, 36);
        const px = cx.getImageData(0, 0, 64, 36).data;
        let s = 0;
        for (let i = 0; i < px.length; i += 4) s += (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
        const mean = s / (px.length / 4);
        t.note('dark', { mean: +mean.toFixed(4), roomDark: game.roomDark, ambientK: game.sky.ambientK, fog: [game.scene.fog.near, game.scene.fog.far] });
        t.ok(game.roomDark === 1, 'fully blended into the dark room');
        t.ok(mean >= 0.1, `mean luminance ${mean.toFixed(3)} ≥ 0.10`);
      } finally {
        D.perf.lights(null);
      }
    }],

    ['kit budget: 4 views ≤ 120 calls and ≤ 150 k triangles, both cameras, with the kit in place', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      const info = D.dungeon.info().kit, T = W.dungeon.tiles;
      t.note('kit', info);
      let wallTiles = 0;
      for (let i = 0; i < T.cls.length; i++) if (T.lv[i] >= 0 && T.cls[i] === 1) wallTiles++;
      if (!t.ok(!!info, 'the kit is built')) return;
      const P = info.pieces;
      t.eq((P.wall || 0) + (P.wall_corner || 0), wallTiles, `a wall or corner post on each of the ${wallTiles} wall tiles`);
      t.eq(P.arch, 5, 'an arch on each door tile (X, two D, L, B)');
      t.ok(P.door_leaf === 2 && P.door_locked === 1 && P.door_boss === 1, 'the door leaves: two plain, one locked, the boss door', P);
      t.eq(P.torch, 6, 'six wall torches');
      for (const k of ['switch', 'pedestal_root', 'key_small', 'plate', 'plate:hold', 'block', 'lever', 'switch:on', 'lever_arm', 'chest_small', 'chest_small:map', 'chest_small:chime', 'chest_big']) t.ok(P[k] === 1, `one ${k}`, P[k]);
      t.ok((P.rubble || 0) + (P.cracked_floor || 0) > 0, 'some dressing (rubble, cracked floor)', P);
      t.ok(!game.scene.getObjectByName('dungeonWalls'), 'the S-050 placeholder boxes are gone');
      const noArt = Assets.noassets.length > 0;
      if (!noArt) t.ok(info.flame && info.decal, 'the painted flame strip and plate decal are in use', info);
      const rows = await D.perf.views(ID);
      t.note('views', rows);
      t.eq(rows.length, 8, 'a row per view per camera');
      for (const r of rows) {
        t.ok(r.totalCalls <= 120, `view ${r.view} ${r.cam}: ${r.totalCalls} calls ≤ 120`, r);
        t.ok(r.totalTris <= 150000, `view ${r.view} ${r.cam}: ${r.totalTris} triangles ≤ 150 k`, r);
      }
    }],

    ['no hitch: back out and in again, then the 4 views in both cameras, lit and dark, compile no new shader program', async (t) => {
      const { game, D } = t;
      let W = await enter(t);
      if (!W) return;
      const r0 = await D.realm('sandbox', 'centre');
      if (!t.ok(r0 && r0.ok !== false && game.realms.id === 'sandbox', 'out to the sandbox', r0)) return;
      t.frames(2, { draw: true });
      // the snapshot is taken straight after the swap (its warm-up compiled the kit), before any normal draw: a program
      // the warm-up missed would compile on the first frame and show up as added
      W = await enter(t);
      if (!W) return;
      const progs = () => game.renderer.info.programs.map((p) => p.name + '#' + p.id);
      const before = new Set(progs());
      const kitMats = (D.dungeon.info().kit && D.dungeon.info().kit.meshes) || 0;
      for (const cam of ['fp', 'tp']) {
        D.setView(cam);
        for (const v of REALMS[ID].views) {
          for (const dark of [0, 1]) {
            D.dungeon.roomDark(dark);
            D.teleport(v.x, v.z, v.yaw, v.pitch || 0);
            t.frames(4, { draw: true });
            for (let a = 0; a < 4; a++) { D.teleport(v.x, v.z, v.yaw + (a * Math.PI) / 2, v.pitch || 0); t.frames(2, { draw: true }); }
          }
        }
      }
      D.dungeon.roomDark(null);
      D.setView('fp');
      t.ok(REALMS[ID].views.length === 4, 'toured the realm\'s 4 views');
      const added = progs().filter((p) => !before.has(p));
      t.note('programs', { before: before.size, after: game.renderer.info.programs.length, added, kitMeshes: kitMats });
      t.eq(added.length, 0, `no new program after entry (${before.size} compiled on entry)`, added);
    }],

    ['key and locked door: r1:k1 is picked up with its beat, unlocks r1:L1 and is used', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      fresh(game);
      D.dungeon.warp('r1');
      t.frames(3);
      const P = mod(game).pz, L = P.doors.find((d) => d.e.id === 'r1:L1'), key = W.dungeon.ents['r1:k1'], rec = L.use;
      t.ok(!L.open && L.col.active && rec && !rec.off, 'r1:L1 starts shut: its collider is a wall, its Use record offered');
      t.eq(label(game, rec, 'lock'), 'Look · Locked door', 'no key: the prompt is Look · Locked door');
      game.interact({ o: rec, kind: 'lock', px: rec.x, py: rec.y + 1.3, pz: rec.z });
      t.ok(same(dlgLines(game), [text('ui.dungeon.needkey')]), 'Look says "It needs a small key."', dlgLines(game));
      t.dlgDone(); t.frames(2);
      t.ok(!L.open, 'still shut');
      t.eq(D.dungeon.state().keys['r1:k1'], true, 'the key is out (when: always)');
      D.teleport(key.x, key.z + 0.5, Math.PI, 0);
      t.frames(3);
      t.eq(game.S.dungeons[ID].keys, 1, 'walking onto it: keys 1');
      t.ok(same(dlgLines(game), [text('ui.dungeon.get.key.1'), text('ui.dungeon.get.key.2')]), 'the item-get beat: "You got a small key!"', dlgLines(game));
      t.ok(game.player.state === 'item', 'Pip holds it up');
      t.dlgDone(); t.frames(2);
      t.eq(D.dungeon.state().keys['r1:k1'], false, 'the key is gone from its pedestal');
      t.eq(game.S.dungeons[ID].open['r1:k1'], true, 'taken for good (open[r1:k1])');
      t.eq(label(game, rec, 'lock'), 'Unlock · Door', 'with the key: Unlock · Door');
      t.ok(game.dungeonUse(rec) === true, 'Unlock opens it');
      t.eq(game.S.dungeons[ID].keys, 0, 'the key is used');
      t.eq(game.S.dungeons[ID].open['r1:L1'], true, 'open for good (open[r1:L1])');
      t.frames(2);
      t.ok(L.open && !L.col.active && rec.off, 'the collider is out and the door no longer offered');
      const nL = until(t, () => L.k === 1, 90);
      t.ok(nL >= 30, `the leaf rolled up over 0.6 s (${nL} frames, k ${L.k})`);
      t.ok(game.dungeonUse(rec) === false && game.S.dungeons[ID].keys === 0, 'an open door takes no key');
    }],

    ['Root Key and boss door: the map, Chime Stone and Root Key chests give their items; r3:B1 opens with the Root Key', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      fresh(game);
      t.ok(!!D.dungeon.warp('r3'), 'warped into r3');
      t.frames(3);
      const P = mod(game).pz, B = P.doors.find((d) => d.e.id === 'r3:B1');
      t.eq(label(game, B.use, 'bigdoor'), 'Look · Big door', 'no Root Key: Look · Big door');
      game.interact({ o: B.use, kind: 'bigdoor', px: B.use.x, py: B.use.y + 1.5, pz: B.use.z });
      t.ok(same(dlgLines(game), [text('ui.dungeon.needbig')]), 'Look says "A big spiral lock. It needs the Root Key."', dlgLines(game));
      t.dlgDone(); t.frames(2);
      const rows = [];
      for (const [eid, field, k] of [['r3:&1', 'map', 'map'], ['r3:%1', 'compass', 'chime'], ['r3:K1', 'bigKey', 'rootkey']]) {
        const ch = P.chests.find((c) => c.ent.id === eid);
        const tgt = game.world.interact.find((it) => it.chest === ch);
        t.ok(!!tgt && label(game, tgt, 'chest') === 'Open · Chest', `${eid}: Open · Chest`);
        game.openChest(ch);
        t.frames(30);
        const lines = dlgLines(game);
        rows.push({ eid, lines });
        t.eq(game.S.chests[ID + ':' + eid], true, `${eid}: saved as S.chests['${ID}:${eid}']`);
        t.eq(game.S.dungeons[ID][field], true, `${eid}: S.dungeons.${ID}.${field}`);
        t.ok(same(lines, [text(`ui.dungeon.get.${k}.1`), text(`ui.dungeon.get.${k}.2`)]), `${eid}: its item-get beat`, lines);
        t.dlgDone(); t.frames(2);
        t.ok(!game.interactables([]).some((c) => c.o === tgt), `${eid}: an open chest is not offered again`);
      }
      t.note('chests', rows);
      t.eq(label(game, B.use, 'bigdoor'), 'Unlock · Big door', 'with the Root Key: Unlock · Big door');
      t.ok(game.dungeonUse(B.use) === true, 'Unlock opens it');
      t.eq(game.S.dungeons[ID].bigKey, true, 'the Root Key is kept');
      const nB = until(t, () => B.k === 1, 150);
      t.ok(B.open && !B.col.active && nB >= 60, `r3:B1 open, its collider out, the leaf up over 1.2 s (${nB} frames, k ${B.k})`);
      // the gem chest in r2: 40 gems
      const gc = P.chests.find((c) => c.ent.id === 'r2:c1');
      const before = game.pickups.length;
      game.openChest(gc);
      t.frames(30);
      const gems = game.pickups.slice(before).filter((p) => p.kind === 'gem').reduce((a, p) => a + p.value, 0);
      t.eq(gems, 40, 'r2:c1 spills 40 gems');
      t.eq(game.S.chests[ID + ':r2:c1'], true, 'saved as S.chests[sandbox_dungeon:r2:c1]');
    }],

    ['plate door follows the plate: r2:P1 opens r2:D1 while held; Pip on r1:p1 emits EV.PUZZLE on and off', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      fresh(game);
      D.dungeon.warp('r1');
      t.frames(3);
      const P = mod(game).pz, d = P.doors.find((x) => x.e.id === 'r2:D1');
      t.ok(!d.open && d.col.active, 'r2:D1 starts shut');
      t.eq(D.dungeon.press('r2:P1', true), true, 'forced r2:P1 down');
      t.frames(2);
      t.ok(d.open && !d.col.active, 'r2:D1 opens while the plate is down');
      const nd = until(t, () => d.k === 1, 90);
      t.ok(nd >= 0, `its leaf up (${nd} frames, k ${d.k})`);
      D.dungeon.press('r2:P1', false);
      t.frames(2);
      t.ok(!d.open && d.col.active, 'released: r2:D1 shuts again');
      t.ok(!(game.S.dungeons && game.S.dungeons[ID] && game.S.dungeons[ID].open && game.S.dungeons[ID].open['r2:D1']), 'a plate door is never opened for good');
      D.dungeon.press('r2:P1', null);
      const seen = [], off = game.events.on(EV.PUZZLE, (e) => { if (e.id === 'r1:p1') seen.push(e.on); });
      const p1 = W.dungeon.ents['r1:p1'], slot = mod(game).view.kit.slots['r1:p1'].find((s) => s.piece === 'plate');
      const y0 = slot.p.y;
      try {
        D.teleport(p1.x + 0.3, p1.z, 0, 0);
        t.frames(3);
        t.eq(D.dungeon.state().plates['r1:p1'], true, 'Pip on r1:p1: it is down');
        slot.mesh.getMatrixAt(slot.i, _m);
        t.ok(Math.abs(_m.elements[13] - (y0 - 0.08)) < 1e-4, `it sank 0.08 m (${(_m.elements[13] - y0).toFixed(3)})`);
        D.teleport(p1.x + 2.4, p1.z, 0, 0);
        t.frames(3);
        t.eq(D.dungeon.state().plates['r1:p1'], false, 'stepped off: up again');
      } finally { off(); }
      t.ok(same(seen, [true, false]), 'EV.PUZZLE r1:p1 on, then off', seen);
    }],

    ['Continue keeps puzzle state: keys, opened doors, chests and visited rooms (G.debug.loadSave of the live save)', async (t) => {
      const { game, D } = t;
      let W = await enter(t);
      if (!W) return;
      fresh(game);
      D.dungeon.warp('r1');
      t.frames(3);
      const key = W.dungeon.ents['r1:k1'];
      D.teleport(key.x, key.z + 0.5, Math.PI, 0);
      t.frames(3);
      t.dlgDone(); t.frames(2);
      game.dungeonUse(mod(game).pz.doors.find((d) => d.e.id === 'r1:L1').use);
      D.dungeon.give('key');
      D.dungeon.warp('r3');
      t.frames(3);
      game.openChest(mod(game).pz.chests.find((c) => c.ent.id === 'r3:&1'));
      t.frames(30);
      t.dlgDone(); t.frames(2);
      const want = structuredClone(game.S.dungeons[ID]);
      t.note('saved', want);
      t.ok(want.keys === 1 && want.open['r1:L1'] && want.open['r1:k1'] && want.map && want.rooms.r1 && want.rooms.r3, 'the state to keep', want);
      D.loadSave(structuredClone(game.S));
      t.frames(2);
      await settleSwap(t);
      t.frames(3);
      t.eq(game.realms.id, ID, 'Continue went back into the dungeon');
      W = game.world;
      t.ok(same(game.S.dungeons[ID], want), 'S.dungeons.sandbox_dungeon is kept whole', game.S.dungeons[ID]);
      t.eq(game.S.chests[ID + ':r3:&1'], true, "the map chest stays open (S.chests['sandbox_dungeon:r3:&1'])");
      const P = mod(game).pz, L = P.doors.find((d) => d.e.id === 'r1:L1');
      t.ok(L.open && !L.col.active && L.k === 1 && L.use.off, 'r1:L1 shows open at once (no slide, no collider)');
      t.eq(D.dungeon.state().keys['r1:k1'], false, 'the taken key is not offered again');
      const ch = P.chests.find((c) => c.ent.id === 'r3:&1');
      t.ok(!game.world.interact.some((it) => it.chest === ch && !game.S.chests[ch.id]), 'the opened chest is not offered');
    }],

    ['wave once per visit: r4\'s wave seals r3:B1 while it lives, its poof opens it; it spawns again only after leaving the dungeon', async (t) => {
      const { game, D } = t;
      let W = await enter(t);
      if (!W) return;
      fresh(game);
      t.clearEnemies();
      D.dungeon.warp('r3');
      t.frames(3);
      D.dungeon.give('bigKey');
      const B0 = mod(game).pz.doors.find((d) => d.e.id === 'r3:B1');
      t.ok(game.dungeonUse(B0.use) === true, 'r3:B1 unlocked with the Root Key');
      t.frames(80);
      t.ok(B0.open && !B0.col.active && !B0.sealed, 'r3:B1 open, no wave yet: not sealed');
      t.ok(same(D.dungeon.waves().live, {}), 'no wave live before Pip walks into r4', D.dungeon.waves());
      t.eq(game.enemies.length, 0, 'no enemy yet');
      D.dungeon.warp('r4');
      t.frames(3);
      const info = D.dungeon.waves();
      t.note('live', info);
      t.ok(info.live.r4 && info.live.r4.alive === 1 && info.live.r4.queued === 0, 'walking into r4 starts its wave: one alive', info);
      const e = game.enemies.find((x) => x.alive && x.homeRoom != null);
      const ent = W.dungeon.ents['r4:e1'], r4 = W.dungeon.rooms.findIndex((r) => r.id === 'r4');
      t.ok(!!e && e.type === 'slime' && Math.hypot(e.pos.x - ent.x, e.pos.z - ent.z) < 0.01, 'a slime emerged at r4:e1', e && [e.type, e.pos.x, e.pos.z]);
      t.eq(e && e.homeRoom, r4, 'kept to r4 (its homeRoom)');
      const B = mod(game).pz.doors.find((d) => d.e.id === 'r3:B1');
      t.ok(e && e.canGo(ent.x, ent.z) && !e.canGo(B.e.x, B.e.z) && !e.canGo(W.dungeon.ents['r3:K1'].x, W.dungeon.ents['r3:K1'].z), 'canGo: its room yes, the doorway and r3 no');
      t.ok(B.sealed && B.col.active && info.sealed.includes('r3:B1'), 'r3:B1 sealed: its collider is in');
      const vine = mod(game).view.vines.get('r3:B1');
      until(t, () => vine.k > 0.95, 120);
      t.ok(vine.g.visible && vine.k > 0.95, `the vines rose over the doorway (k ${vine.k.toFixed(2)})`);
      t.ok(B.use.off, 'a sealed door offers no Use');
      t.ok(B.open && B.k > 0.97, 'its leaf stays open behind the vines', { open: B.open, k: B.k, want: B.e.id });
      // the poof
      e.hp = 0; e.alive = false;
      t.frames(2);
      const after = D.dungeon.waves();
      t.ok(after.cleared.includes('r4') && !after.live.r4 && !after.sealed.length, 'the last poof clears r4: nothing sealed', after);
      t.ok(!B.col.active && !B.sealed, 'r3:B1 passable again');
      until(t, () => vine.k < 0.02, 120);
      t.ok(!vine.g.visible, 'the vines fell');
      t.eq(game.S.dungeons[ID].open['r3:B1'], true, 'r3:B1 stays open for good');
      D.dungeon.warp('r3'); t.frames(3);
      D.dungeon.warp('r4'); t.frames(5);
      t.ok(!D.dungeon.waves().live.r4 && !game.enemies.some((x) => x.alive), 'back into r4 this visit: no new wave');
      // a new visit: out to the sandbox and in again
      const r = await D.realm('sandbox', 'centre');
      t.ok(r && r.ok !== false && game.realms.id === 'sandbox', 'out to the sandbox');
      t.frames(2);
      W = await enter(t);
      if (!W) return;
      t.ok(same(D.dungeon.waves().cleared, []), 'a new visit: no room cleared yet', D.dungeon.waves());
      D.dungeon.warp('r4');
      t.frames(3);
      const again = D.dungeon.waves();
      t.ok(again.live.r4 && again.live.r4.alive === 1 && game.enemies.filter((x) => x.alive).length === 1, 'the r4 wave spawned again (once)', again);
      const B2 = mod(game).pz.doors.find((d) => d.e.id === 'r3:B1');
      t.ok(B2.open && B2.sealed && B2.col.active, 'r3:B1 is open for good, sealed again behind Pip');
      for (const x of game.enemies) { x.hp = 0; x.alive = false; }
      t.frames(2);
      t.ok(D.dungeon.waves().cleared.includes('r4') && !B2.col.active, 'its poof opens it again');
    }],

    ['map and Chime Stone on the map card: visited rooms, every room with the map, stars with the Chime Stone', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      fresh(game);
      t.clearEnemies();
      D.dungeon.warp('r1');
      t.frames(3);
      const ui = game.ui, S = game.S, open = () => { ui.openMap(game.player.pos, game.view.yaw, S); t.frames(1); return ui.mapCard.dmodel; };
      try {
        let M = open();
        t.eq(ui.mapEl.querySelector('.mhead h2').textContent, 'Sandbox Dungeon', 'the card is titled with the dungeon\'s name');
        const leg = [...ui.mapEl.querySelectorAll('.legend span')].map((x) => x.textContent.replace('★', '').trim());
        t.ok(same(leg, ['ui.map.dungeon.room', 'ui.map.dungeon.locked', 'ui.map.dungeon.boss', 'ui.map.dungeon.treasure'].map((k) => text(k))), 'the legend: Room / Locked / Boss / Treasure', leg);
        t.ok(!!M, 'a dungeon model was drawn');
        t.ok(same(M.rooms.map((r) => r.id), ['r1']), 'no map: the visited room only', M.rooms.map((r) => r.id));
        t.ok(M.doors.length === 3 && M.doors.every((d) => d.colour === '#8a6a4a'), 'its doors plain', M.doors);
        t.ok(same([M.stars.length, M.gold.length, M.spiral], [0, 0, null]), 'no Chime Stone: no marks');
        // a pixel in the middle of r2 (not visited): the bare parchment, not a room
        const px = (wx, wz) => {
          const c = ui.mapCard, x = c.x, s = c.sc, d = c.d;
          const q = x.getImageData(Math.round((wx * s + c.cw / 2) * d), Math.round((wz * s + c.cw / 2) * d), 1, 1).data;
          return [q[0], q[1], q[2]];
        };
        const r2 = W.dungeon.rooms.find((r) => r.id === 'r2'), c2 = [r2.centre.x - 3, r2.centre.z];
        const bare = px(...c2);
        t.ok(bare[2] < 195, 'r2 unvisited: not drawn', bare);
        ui.closeMenu(true); t.frames(1);
        S.dungeons[ID].map = true;
        M = open();
        t.ok(same(M.rooms.map((r) => r.id), ['r1', 'r2', 'r3', 'r4']), 'with the map: every room', M.rooms.map((r) => r.id));
        const col = Object.fromEntries(M.doors.map((d) => [d.id, d.colour]));
        t.ok(col['r1:L1'] === '#c9a24a' && col['r3:B1'] === '#c2563f' && col['r1:D1'] === '#8a6a4a', 'doors coloured: locked gold, boss red, plain brown', col);
        const cream = px(...c2);
        t.ok(cream[0] > 220 && cream[1] > 200 && cream[2] > bare[2] + 25, 'r2 now drawn as a cream room, lighter than the parchment', [cream, bare]);
        t.ok(same([M.stars.length, M.spiral], [0, null]), 'the map alone: no stars');
        ui.closeMenu(true); t.frames(1);
        S.dungeons[ID].compass = true;
        S.chests[ID + ':r3:&1'] = true;
        M = open();
        t.ok(same(M.stars.map((x) => x.id).sort(), ['r2:c1', 'r3:%1']), 'with the Chime Stone: the unopened chests as stars (the opened map chest is not)', M.stars);
        t.ok(same(M.gold.map((x) => x.id), ['r3:K1']), 'the Root Key chest a gold dot', M.gold);
        const r4 = W.dungeon.rooms.find((r) => r.id === 'r4');
        t.ok(M.spiral && M.spiral.x === r4.centre.x && M.spiral.z === r4.centre.z, 'the boss room (r4, with M) as a spiral', M.spiral);
        const st = W.dungeon.ents['r2:c1'], sp = px(st.x, st.z);
        t.ok(sp[0] > 200 && sp[1] > 160 && sp[2] < 140, 'a star drawn on r2:c1', sp);
        t.note('model', { rooms: M.rooms.length, walls: M.walls.length, doors: M.doors.length });
      } finally { ui.closeMenu(true); t.frames(1); }
    }],

    ['item-get portraits: the small key, map, Chime Stone and Root Key beats show their icons_items cells (glyphs with ?noassets)', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      fresh(game);
      t.clearEnemies();
      const art = !!Assets.url('ui', 'icons_items');
      t.note('art', { art, noassets: Assets.noassets });
      if (art) t.eq(await sheetReady('icons_items'), 'ok', 'the icons_items sheet loaded');
      const got = [], off = game.events.on(EV.ITEM_GET, (p) => got.push(p.portrait));
      const shots = [];
      const look = (key) => {
        const P = game.ui.dlgEl.querySelector('.portrait'), cell = P.querySelector('.pcell'), ic = P.querySelector('.icell'), fb = P.querySelector('.ifb');
        const r = { key, cell: !!cell, shown: !game.ui.dlgEl.classList.contains('noportrait'), bg: ic ? ic.style.backgroundImage : '', glyph: fb ? fb.textContent : '',
          glyphShown: !!(fb && getComputedStyle(fb).display !== 'none') };
        shots.push(r);
        return r;
      };
      try {
        D.dungeon.warp('r1');
        t.frames(3);
        const key = W.dungeon.ents['r1:k1'];
        D.teleport(key.x, key.z + 0.5, Math.PI, 0);
        t.frames(3);
        look('icons_items:key_small');
        t.dlgDone(); t.frames(2);
        D.dungeon.warp('r3');
        t.frames(3);
        const P = mod(game).pz;
        for (const [eid, k] of [['r3:&1', 'icons_items:map_dungeon'], ['r3:%1', 'icons_items:compass'], ['r3:K1', 'icons_items:key_boss']]) {
          game.openChest(P.chests.find((c) => c.ent.id === eid));
          t.frames(30);
          look(k);
          t.dlgDone(); t.frames(2);
        }
        t.ok(same(got, ['icons_items:key_small', 'icons_items:map_dungeon', 'icons_items:compass', 'icons_items:key_boss']), 'the four beats name their icons_items cells', got);
        for (const r of shots) {
          t.ok(r.cell && r.shown, `${r.key}: the portrait box shows`, r);
          if (art) t.ok(/icons_items\.webp/.test(r.bg) && !r.glyphShown, `${r.key}: its atlas cell`, r);
          else t.ok(r.glyphShown && r.glyph === CELL_GLYPH[r.key], `${r.key}: its glyph ${CELL_GLYPH[r.key]}`, r);
        }
        t.note('portraits', shots);
      } finally { off(); }
    }],

    ['switch toggles and door follows: a swing turns r1:s1 on and r1:D1 opens, no second flip within 0.5 s, the next swing shuts it', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      fresh(game);
      t.clearEnemies();
      t.frames(2);
      const P = mod(game).pz, d = P.doors.find((x) => x.e.id === 'r1:D1'), st = () => ((game.S.dungeons[ID] || {}).state || {})['r1:s1'];
      const hits = [], puz = [];
      const offs = [game.events.on(EV.HIT, (p) => hits.push([p.kind, p.target && p.target.e && p.target.e.id])), game.events.on(EV.PUZZLE, (p) => { if (p.id === 'r1:s1') puz.push(p.on); })];
      const ent = W.dungeon.ents['r1:s1'];
      try {
        t.ok(!d.open && d.col.active && drawn(game, 'r1:s1', 'switch').s > 0.99 && drawn(game, 'r1:s1', 'switch:on').s < 0.01, 'off: the blue crystal, r1:D1 shut');
        await swingAt(t, W, 'r1:s1');
        t.ok(same(hits, [['switch', 'r1:s1']]), 'the swing hit it once (EV.HIT kind switch)', hits);
        t.eq(st(), true, "saved on: state['r1:s1']");
        t.ok(drawn(game, 'r1:s1', 'switch').s < 0.01 && drawn(game, 'r1:s1', 'switch:on').s > 0.99, 'the gold crystal');
        t.ok(d.open && !d.col.active, 'r1:D1 opened');
        t.frames(40);
        t.eq(D.dungeon.hit('r1:s1'), false, 'a hit after the cooldown turns it off');
        t.eq(D.dungeon.hit('r1:s1'), null, 'a second hit at once does nothing');
        t.frames(20);
        t.eq(D.dungeon.hit('r1:s1'), null, 'nor one a third of a second later');
        t.eq(st(), false, 'still off');
        t.ok(!d.open && d.col.active, 'r1:D1 shut again');
        t.frames(20);
        await swingAt(t, W, 'r1:s1');
        t.eq(st(), true, 'another swing turns it on');
        t.ok(same(puz, [true, false, true]), 'EV.PUZZLE on, off, on', puz);
        // a switch with `lights` (none in this map: a torch stands in for the lantern)
        ent.lights = ['r1:t1'];
        fresh(game);
        mod(game).onWorld(W);
        t.frames(3);
        const v = mod(game).view.veins[0];
        t.ok(!!v && !v.mesh.visible, 'its vein is built, hidden');
        D.dungeon.hit('r1:s1');
        t.frames(20);
        t.ok(v.mesh.visible && v.mesh.geometry.drawRange.count > 0, 'the vein runs along the floor');
        t.eq(game.S.dungeons[ID].lit && game.S.dungeons[ID].lit['r1:t1'], true, "lit for good: lit['r1:t1']");
        t.frames(30);
        t.ok(!v.mesh.visible, 'gone after 0.6 s');
        D.dungeon.hit('r1:s1'); t.frames(40); D.dungeon.hit('r1:s1'); t.frames(2);
        t.ok(!v.mesh.visible, 'on again later: no second vein');
      } finally {
        for (const off of offs) off();
        delete ent.lights;
        fresh(game);
        mod(game).onWorld(W);
        t.frames(2);
      }
    }],

    ['push onto hold plate: walking south into r2:b1 slides it a tile after 0.35 s; twice, and r2:P1 holds r2:D1 open', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      fresh(game);
      t.clearEnemies();
      D.dungeon.warp('r2');
      t.frames(3);
      const P = mod(game).pz, b = P.blocks[0], d = P.doors.find((x) => x.e.id === 'r2:D1'), e = b.e;
      t.ok(!d.open && !D.dungeon.state().plates['r2:P1'], 'r2:P1 up, r2:D1 shut');
      // Pip against its north face already: the push comes after 0.35 s of walking into it
      D.teleport(b.x, b.z - 1.28, 0, 0);
      t.frames(1);
      D.move(0, 1);
      const n = until(t, () => b.mode === 'slide', 60);
      D.move(0, 0);
      t.ok(n >= 20 && n <= 28, `it gives way after about 0.35 s (${n} frames)`);
      t.ok(same(game.S.dungeons[ID].blocks, { 'r2:b1': [e.col, e.row + 1] }), 'saved on its new tile', game.S.dungeons[ID].blocks);
      const m = until(t, () => !b.mode, 40);
      t.ok(m >= 14 && m <= 22, `one tile in about 0.3 s (${m} frames)`);
      t.ok(Math.abs(b.z - (e.z + 2)) < 1e-6 && b.x === e.x, 'exactly one tile south');
      t.frames(1);
      const at = drawn(game, 'r2:b1', 'block');
      t.ok(Math.abs(at.x - b.x) < 1e-4 && Math.abs(at.z - b.z) < 1e-4 && b.col.z === b.z, 'its model and collider moved with it', at);
      t.ok(!d.open, 'not on the plate yet');
      t.ok(walkPush(t, 'r2:b1', 'S') >= 0, 'a second push');
      t.eq(D.dungeon.state().plates['r2:P1'], true, 'r2:P1 is down under the block');
      t.ok(d.open && !d.col.active, 'r2:D1 is open');
      t.ok(game.player.pos.z < b.z - 1.2, 'Pip stands behind it');
    }],

    ['Continue keeps the block: it stands on r2:P1 and r2:D1 is open at once', async (t) => {
      const { game, D } = t;
      if (!(await enter(t))) return;
      fresh(game);
      t.clearEnemies();
      D.dungeon.warp('r2');
      t.frames(3);
      t.ok(walkPush(t, 'r2:b1', 'S') >= 0 && walkPush(t, 'r2:b1', 'S') >= 0, 'pushed onto the plate');
      const want = structuredClone(game.S.dungeons[ID]);
      D.loadSave(structuredClone(game.S));
      t.frames(2);
      await settleSwap(t);
      t.frames(2);
      const P = mod(game).pz, b = P.blocks[0], plate = game.world.dungeon.ents['r2:P1'], d = P.doors.find((x) => x.e.id === 'r2:D1');
      t.ok(same(game.S.dungeons[ID].blocks, want.blocks), 'blocks kept', game.S.dungeons[ID].blocks);
      t.ok(b.x === plate.x && b.z === plate.z && b.col.x === plate.x && b.col.z === plate.z && b.col.active && !b.mode, 'the block stands on the plate, solid');
      t.ok(d.open && d.k === 1 && !d.col.active, 'r2:D1 open at once', { open: d.open, k: d.k, active: d.col.active, sealed: d.sealed });
      const ks = [];
      for (let i = 0; i < 6; i++) { t.frames(1); ks.push(d.k); }
      t.ok(ks.every((k) => k === 1), 'and its leaf holds still', ks);
      fresh(game);
      t.frames(2);
      t.ok(b.x === b.e.x && b.z === b.e.z && !d.open, 'a wiped save: back on its start tile');
    }],

    ['lever resets: Use · Lever sends the block home, r2:D1 shuts; the block waits while Pip stands on its tile', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      fresh(game);
      t.clearEnemies();
      D.dungeon.warp('r2');
      t.frames(3);
      const P = mod(game).pz, b = P.blocks[0], d = P.doors.find((x) => x.e.id === 'r2:D1'), rec = W.interact.find((x) => x.kind === 'lever');
      t.ok(D.dungeon.push('r2:b1', 'S') === true, 'pushed'); t.frames(30);
      t.ok(D.dungeon.push('r2:b1', 'S') === true, 'and again'); t.frames(30);
      t.ok(d.open, 'r2:D1 open');
      D.teleport(rec.x, rec.z + 1.3, Math.PI, -0.1);
      t.frames(3);
      t.eq(game.target && game.target.label, 'Use · Lever', 'the prompt');
      t.press('interact');
      t.frames(9);
      t.ok(b.mode === 'out' && b.s < 1 && b.s > 0 && P.levers[0].posed > 0.2, 'the arm swings and the block shrinks away', { s: b.s, arm: P.levers[0].posed });
      t.ok(!game.S.dungeons[ID].blocks, 'its saved tile is forgotten', game.S.dungeons[ID]);
      const n = until(t, () => !b.mode, 60);
      t.ok(n > 15 && n < 45, `back in about 0.6 s in all (${n + 9} frames)`);
      t.ok(b.x === b.e.x && b.z === b.e.z && b.s === 1 && b.col.active, 'on its start tile, solid');
      t.frames(2);
      t.ok(!d.open && d.col.active, 'r2:D1 shut');
      t.eq(P.levers[0].posed, 0, 'the arm is back');
      // Pip on the start tile: nothing lands on him
      D.dungeon.push('r2:b1', 'S'); t.frames(30);
      D.teleport(b.e.x, b.e.z, 0, 0);
      t.frames(2);
      game.dungeonUse(rec);
      t.frames(60);
      const p = game.player.pos;
      t.ok(b.mode === 'in' && b.s === 0 && !b.col.active, 'Pip stands there: the block waits');
      t.ok(Math.hypot(p.x - b.e.x, p.z - b.e.z) < 0.1, 'and does not shove him');
      D.teleport(b.e.x, b.e.z - 2, 0, 0);
      t.frames(30);
      t.ok(!b.mode && b.s === 1 && b.col.active, 'he steps off: it comes back');
    }],

    ['block on the entrance: Pip wakes from dizzy on its tile, is not shoved, walks out, and then it is solid', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      fresh(game);
      t.clearEnemies();
      const at = W.dungeon.ents['r1:@1'], sp = W.spawns.entry, b = mod(game).pz.blocks[0], p = game.player.pos;
      D.dungeon.warp('r2');
      t.frames(3);
      game.S.dungeons[ID].blocks = { 'r2:b1': [at.col, at.row] };
      t.frames(3);
      t.ok(b.x === at.x && b.z === at.z && b.col.active, 'the block stands on the entrance tile, solid');
      D.down();
      until(t, () => game.player.state !== 'dizzy' && !game.trans, 600);
      t.frames(30);
      t.ok(Math.hypot(p.x - sp.x, p.z - sp.z) < 0.1 && !b.col.active, 'Pip woke at the entrance, not shoved', [p.x, p.z]);
      D.teleport(p.x, p.z, 0, 0);
      t.frames(1);
      D.move(0, 1);
      t.frames(50);
      D.move(0, 0);
      t.frames(2);
      t.ok(p.z > b.z + 1.27 && b.col.active, 'he walked out south; it is solid again', p.z - b.z);
      fresh(game);
      t.frames(2);
    }],

    ['blocked push does nothing: at a wall, into a shut door and at 45° the block stays', async (t) => {
      const { game, D } = t;
      const W = await enter(t);
      if (!W) return;
      fresh(game);
      t.clearEnemies();
      D.dungeon.warp('r2');
      t.frames(3);
      const b = mod(game).pz.blocks[0], cell = () => D.dungeon.state().blocks['r2:b1'];
      D.teleport(b.x + 0.2, b.z - 1.28, Math.PI / 4, 0);
      t.frames(1);
      D.move(0, 1);
      t.frames(30);
      D.move(0, 0);
      t.ok(same(cell(), [3, 8]), 'walking into it at 45°: no push', cell());
      t.ok(walkPush(t, 'r2:b1', 'W') >= 0 && walkPush(t, 'r2:b1', 'W') >= 0, 'pushed west twice, to the wall');
      t.ok(same(cell(), [1, 8]), 'against the west wall', cell());
      t.eq(walkPush(t, 'r2:b1', 'W', 90), -1, 'walking into it for 1.5 s: it stays');
      t.ok(same(cell(), [1, 8]) && same(game.S.dungeons[ID].blocks['r2:b1'], [1, 8]) && b.x === W.dungeon.ents['r2:b1'].x - 4, 'not a step into the wall', cell());
      t.eq(D.dungeon.push('r2:b1', 'W'), false, 'push(W) says false');
      fresh(game);
      t.frames(2);
      t.ok(walkPush(t, 'r2:b1', 'N') >= 0, 'north, to the door r1:D1');
      t.eq(walkPush(t, 'r2:b1', 'N', 60), -1, 'the shut door stops it');
      D.dungeon.hit('r1:s1');
      t.frames(3);
      t.ok(walkPush(t, 'r2:b1', 'N') >= 0 && same(cell(), [3, 6]), 'with the switch on it slides into the doorway', cell());
      fresh(game);
      t.frames(2);
    }],

    ['full solution: the map\'s own solution, played with real swings and walking, reaches r4 and clears it', async (t) => {
      const { game, D } = t;
      // a new visit, so r4's wave is still to come
      await D.realm('sandbox', 'centre');
      t.frames(2);
      const W = await enter(t);
      if (!W) return;
      fresh(game);
      t.clearEnemies();
      t.frames(2);
      const E = W.dungeon.ents, P = mod(game).pz, room = () => D.dungeon.info().room, log = [];
      const beat = () => { t.frames(30); t.dlgDone(); t.frames(3); };
      const near = (e) => { const p = walkableNear(W, e.x, e.z + 1.3) || walkableNear(W, e.x, e.z - 1.3); D.teleport(p[0], p[1], Math.atan2(e.x - p[0], e.z - p[1]), 0); t.frames(3); };
      for (const [act, id, dir] of SANDBOX.solution) {
        const e = E[id];
        let ok = true;
        if (act === 'take') { D.teleport(e.x, e.z + 0.5, Math.PI, 0); beat(); ok = game.S.dungeons[ID].open[id] === true; }
        else if (act === 'unlock') { ok = game.dungeonUse(P.doors.find((d) => d.e.id === id).use) === true; t.frames(80); ok = ok && P.doors.find((d) => d.e.id === id).open; }
        else if (act === 'open') { near(e); game.openChest(P.chests.find((c) => c.ent.id === id)); beat(); ok = game.S.chests[ID + ':' + id] === true; }
        else if (act === 'hit') { await swingAt(t, W, id); ok = D.dungeon.state().switches[id] === true && P.doors.find((d) => d.e.id === 'r1:D1').open; }
        else if (act === 'goto') {
          // through the open door on foot: from r1 south over r1:D1 into r2
          const door = E['r1:D1'];
          t.frames(45);
          D.teleport(door.x, door.z - 1.8, 0, 0);
          t.frames(2);
          D.move(0, 1);
          until(t, () => game.player.pos.z > door.z + 1.2, 120);
          D.move(0, 0);
          t.frames(2);
          ok = room() === 'r2';
        } else if (act === 'push') ok = walkPush(t, id, dir) >= 0;
        else if (act === 'clear') {
          const door = E['r3:B1'];
          D.teleport(door.x, door.z - 1.8, 0, 0);
          t.frames(2);
          D.move(0, 1);
          until(t, () => room() === id, 150);
          D.move(0, 0);
          t.frames(3);
          const live = !!D.dungeon.waves().live[id];
          for (const x of game.enemies) { x.hp = 0; x.alive = false; }
          t.frames(3);
          ok = live && room() === id && D.dungeon.waves().cleared.includes(id);
        }
        log.push([act, id, dir, ok]);
        if (!t.ok(ok, `${act} ${id}${dir ? ' ' + dir : ''}`, D.dungeon.state())) break;
      }
      t.note('steps', log);
      t.eq(log.length, SANDBOX.solution.length, 'every step of the solution');
      t.eq(room(), 'r4', 'Pip is in r4');
      t.ok(P.doors.find((d) => d.e.id === 'r2:D1').open, 'r2:D1 is still held open');
    }],

    // ---------------------------------------------------------------- S-054: home interiors
    ['sandbox door enters the cottage and back in under 100 ms, into the same resident sandbox', async (t) => {
      const { game, D } = t, events = [];
      if (game.realms.id !== 'sandbox') await D.realm('sandbox', 'centre');
      const S = game.world, door = S.portals.find((p) => p.id === 'sandbox:cottage'), out = S.spawns.cottage;
      if (!t.ok(!!door && S.props.some((p) => p.type === 'house_front'), 'the sandbox has the house front and its door')) return;
      const off = game.events.on(EV.REALM, (e) => events.push({ ...e, at: performance.now() }));
      const banners = [], banner = game.ui.showBanner;
      game.ui.showBanner = function (...a) { banners.push(a.slice(0, 2)); return banner.apply(this, a); };
      for (const k of Object.keys(game.S.visited)) if (k.startsWith(HOUSE + ':')) delete game.S.visited[k];
      try {
        D.teleport(out.x, out.z, Math.PI / 2, 0);
        t.frames(3);
        t.eq(game.target && game.target.label, 'Enter · A Test Cottage', 'the prompt at the door');
        await useDoor(t);
        const W = game.world, sp = W.spawns.entry, p = game.player.pos;
        if (!t.eq(game.realms.id, HOUSE, 'Use took Pip inside')) return;
        t.frames(90);   // the room under him counts as visited (after 0.75 s)
        t.ok(Math.hypot(p.x - sp.x, p.z - sp.z) < 0.6, `at the entry (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
        const inn = events[events.length - 1];
        t.ok(inn && inn.id === HOUSE && inn.prev === 'sandbox' && inn.how === 'door', 'EV.REALM how: door', inn);
        t.ok(game.realms.resident === S, 'the sandbox waits outside (resident)');
        const X = W.portals.find((q) => q.id === HOUSE + ':exit');
        D.teleport(X.x, X.z - 1.6, 0, 0);
        t.frames(3);
        t.eq(game.target && game.target.label, 'Enter · Sandbox', 'the prompt at the way out');
        const t0 = performance.now();
        await useDoor(t);
        const e = events[events.length - 1], ms = e.at - t0, last = game.realms.last, q = game.player.pos;
        t.note('back', { ms: +ms.toFixed(1), last });
        t.ok(game.world === S && e.id === 'sandbox', 'back in the same sandbox World');
        t.eq(last.genMs, 0, 'nothing generated');
        // (ms holds the two fades' 42 simulated frames and the loading card's painted one too, so a slow runner's is only noted)
        t.ok(last.ms < 100, `the swap back took ${last.ms} ms < 100 (${ms.toFixed(0)} ms from Use to EV.REALM, fades included)`);
        t.ok(Math.hypot(q.x - out.x, q.z - out.z) < 0.05 && Math.abs(Math.hypot(q.x - door.x, q.z - door.z) - 1.5) < 0.05, `on the door's apron, 1.5 m out (${q.x.toFixed(2)}, ${q.z.toFixed(2)})`);
        const cards = () => banners.filter((b) => b[0] === 'A Test Cottage');
        t.eq(JSON.stringify(cards()), JSON.stringify([['A Test Cottage', 'Please wipe your paws']]), 'the name card, once');
        t.frames(3);
        D.teleport(out.x, out.z, Math.PI / 2, 0);
        t.frames(3);
        await useDoor(t);
        t.frames(90);
        t.eq(game.realms.id, HOUSE, 'in again');
        t.eq(cards().length, 1, 'no name card the second time');
      } finally { off(); game.ui.showBanner = banner; }
    }],

    ['no enemies in interiors: 200 forced spawn rolls with the cottage\'s region row spawn nothing where home\'s own row does', async (t) => {
      const { game, D } = t, H = await enterHouse(t);
      if (!H) return;
      const row = H.regions[0];
      t.ok(H.regions.every((r) => r.max === 0 && !r.enemies.length) && !Object.keys(H.dungeon.waves).length, 'every room: max 0, no table, no wave', H.regions);
      t.frames(180);
      t.eq(game.enemies.length, 0, 'none after 3 s of play');
      // the rolls themselves, in home's woods: a house is smaller than the 16 m round Pip where none ever lands, so rolling
      // inside it would show nothing
      await D.realm('home');
      D.pose('woods'); t.frames(2);
      const W = game.world, reg = W.regionAt(game.player.pos.x, game.player.pos.z), own = W.regions[reg];
      const roll = (R) => { W.regions[reg] = R; let n = 0; for (let i = 0; i < 200; i++) { t.clearEnemies(); if (trySpawnEnemy(game)) n++; } return n; };
      try {
        const n = { home: roll(own), house: roll(row), table: roll({ ...row, enemies: [['slime', 1]] }), max: roll({ ...row, enemies: [['slime', 1]], max: 1 }) };
        t.note('rolls that spawned', n);
        t.ok(n.home > 20, `home's row spawns there (${n.home} of 200)`);
        t.eq(n.house, 0, 'the cottage\'s row');
        t.eq(n.table, 0, 'its max 0 with a species in its table');
        t.ok(n.max > 20, `the same with a max of 1 does spawn (${n.max})`);
      } finally { W.regions[reg] = own; t.clearEnemies(); }
    }],

    ['the clock runs inside; the nook theme and room bed play', async (t) => {
      const { game } = t, W = await enterHouse(t), A = t.G.audio;
      if (!W) return;
      const t0 = game.S.tod;
      t.frames(120);
      t.ok(game.realmTod === null && game.S.tod > t0, `S.tod ${t0.toFixed(5)} → ${game.S.tod.toFixed(5)}`);
      if (A && !A.stub) {
        t.eq(A.track(), 'nook', 'the interior track');
        t.eq(W.regions[0].ambient, 'nook', 'the interior bed');
        t.eq(A.info().bed, 'nook', 'and it plays');   // (S-059: the region's own id was asked for, and no bed has that name)
        t.ok(A.beds.includes('nook') && A.check('nook').length === 0, 'both are in js/audio.js');
      }
      // under a roof at night: no fireflies, and none of the bloomed village's petals
      const ending = game.S.ending;
      try {
        game.S.ending = true;
        t.D.setTime(23);
        const n = game.fx.add.count('fly') + game.fx.norm.count('amb');
        t.eq(n, 0, 'the sandbox\'s motes stayed behind');
        t.frames(300);
        t.eq(game.fx.add.count('fly') + game.fx.norm.count('amb'), 0, 'no outdoor motes inside');
      } finally { game.S.ending = ending; }
    }],

    ['a home door keeps its first line, then leads into the cottage and back to its apron', async (t) => {
      const { game, D } = t, S = game.S;
      if (game.realms.id !== 'home') await D.realm('home');
      const W = game.world, door = W.interact.find((i) => i.kind === 'door' && i.n === 0), out = W.spawns.cottage_1, flag = 'seen:door:0';
      const had = { seen: S.flags[flag], test: S.flags['test:door'] };
      delete S.flags[flag]; delete S.flags['test:door'];
      const knock = (what) => {
        D.teleport(out.x, out.z, Math.atan2(door.x - out.x, door.z - out.z), 0);
        t.frames(3);
        t.eq(game.target && game.target.label, 'Knock · Door', `${what}: the prompt`);
        t.press('interact'); t.frames(2);
        t.eq((dlgLines(game) || [])[0], DOOR_LINES[0], `${what}: door 0's shipped line`);
        t.dlgDone(); t.frames(3);
      };
      try {
        const own = DOOR_PORTALS[0];
        t.ok(own && own.id === 'home:cottage1' && Object.keys(DOOR_PORTALS).length === 5, 'DOOR_PORTALS holds home\'s five house doors', Object.keys(DOOR_PORTALS));
        knock('as shipped'); knock('as shipped, again');
        t.eq(S.flags[flag], undefined, 'no flag without an offered portal');
        DOOR_PORTALS[0] = { ...own, id: 'test:door', name: 'A Test Cottage', to: { realm: HOUSE, spawn: 'entry' }, needs: 'flag:test:door', debug: true };
        knock('the portal\'s need unmet');
        t.eq(S.flags[flag], undefined, 'still no flag');
        S.flags['test:door'] = true;
        knock('the first Use once it is met');
        t.eq(S.flags[flag], true, 'the line was heard (seen:door:0)');
        t.eq(game.target && game.target.label, 'Enter · A Test Cottage', 'then the prompt is the portal\'s');
        await useDoor(t);
        if (!t.eq(game.realms.id, HOUSE, 'the second Use enters')) return;
        t.ok(game.realms.resident === W, 'home waits outside (resident)');
        const X = game.world.portals.find((q) => q.id === HOUSE + ':exit');
        D.teleport(X.x, X.z - 1.6, 0, 0);
        t.frames(3);
        t.eq(game.target && game.target.label, 'Enter · Starseed Isle', 'the way out leads home');
        await useDoor(t);
        const p = game.player.pos, last = game.realms.last, away = Math.atan2(p.x - door.x, p.z - door.z);
        t.note('back', last);
        t.ok(game.world === W && last.genMs === 0, 'the same home World, nothing generated');
        t.near(Math.hypot(p.x - door.x, p.z - door.z), 1.5, 0.05, 'metres out from door 0');
        t.ok(Math.abs(Math.atan2(Math.sin(away - game.view.yaw), Math.cos(away - game.view.yaw))) < 0.1, `facing away from it (yaw ${game.view.yaw.toFixed(2)}, away ${away.toFixed(2)})`);
        t.ok(W.walkable(p.x, p.z), 'on walkable ground');
      } finally {
        for (const [k, v] of [[flag, had.seen], ['test:door', had.test]]) if (v === undefined) delete S.flags[k]; else S.flags[k] = v;
        if (game.realms.id !== 'home') await D.realm('home');
        fillDoorPortals(game.world);
      }
      t.eq(DOOR_PORTALS[0].id, 'home:cottage1', 'door 0\'s own record again');
    }],

    ['the window cards turn from day to night at 19:48, and back at 04:36', async (t) => {
      const { D, game } = t, W = await enterHouse(t);
      if (!W) return;
      const kit = mod(game).view.kit, half = (h) => { D.setTime(h); t.frames(1); return kit.windowTex.offset.x; };
      D.freezeTime(true);
      const cards = kit.slots['r1:w1'].concat(kit.slots['r1:w2']).filter((s) => s.mesh.material === kit.mats.window);
      t.eq(cards.length, 2, 'a card on each `w` tile');
      const got = [12, 19.79, 19.81, 0, 4.59, 4.61].map((h) => [h, half(h)]);
      t.note('halves', got);
      t.eq(JSON.stringify(got.map((g) => g[1])), JSON.stringify([0, 0, 0.5, 0.5, 0.5, 0]), 'day, day, night, night, night, day');
    }],

    ['cottage cameras: both stay in the room, under the ceiling and out of the walls and tall furniture; Pip walks into no piece', async (t) => {
      const { game, D } = t, W = await enterHouse(t);
      if (!W) return;
      const cam = game.camera.position, q = W.dungeon.ceilings[0], walls = W.colliders.filter((c) => c.kind === 'dwall' || c.kind === 'dexit'), furn = W.colliders.filter((c) => c.kind === 'dprop');
      const spots = [];
      for (let x = q.x - q.hx + 2.5; x < q.x + q.hx - 2; x += 1) for (let z = q.z - q.hz + 2.5; z < q.z + q.hz - 2; z += 1) if (W.walkable(x, z) && W.clearAt(x, z)) spots.push([x, z]);
      t.ok(spots.length > 15 && furn.length === 7, 'spots over the floor, seven solid pieces', { spots: spots.length, furn: furn.length });
      for (const mode of ['tp', 'fp']) {
        D.setView(mode);
        let ceil = Infinity, wall = Infinity, piece = Infinity, at = null;
        for (const [x, z] of spots) for (const pitch of [-20, 25]) for (let deg = 0; deg < 360; deg += 30) {
          D.teleport(x, z, deg * D2R, pitch * D2R);
          t.frames(4);
          ceil = Math.min(ceil, q.y - cam.y);
          for (const c of walls) wall = Math.min(wall, shapeDist(c, cam.x, cam.z));
          for (const c of furn) if (cam.y < c.y1 - 0.05) { const d = shapeDist(c, cam.x, cam.z); if (d < piece) { piece = d; at = { mode, x, z, deg, pitch, id: c.id, y: +cam.y.toFixed(2) }; } }
        }
        t.note(mode, { ceil: +ceil.toFixed(2), wall: +wall.toFixed(2), piece: +piece.toFixed(2), at });
        t.ok(ceil >= 0.1, `${mode}: ≥ 0.1 m under the ceiling (${ceil.toFixed(2)})`);
        t.ok(wall >= 0, `${mode}: out of the walls (${wall.toFixed(2)})`);
        t.ok(piece >= 0, `${mode}: out of the furniture (${piece.toFixed(2)})`, at);
      }
      // walking: from the middle of the room toward every piece, and into the shut way out
      const pl = game.player;
      let worst = Infinity;
      for (const c of furn.concat(W.colliders.filter((k) => k.kind === 'dexit'))) {
        D.teleport(-9, -9, Math.atan2(c.x + 9, c.z + 9), 0);
        D.move(0, 1); t.frames(70); D.move(0, 0);
        for (const k of furn) worst = Math.min(worst, shapeDist(k, pl.pos.x, pl.pos.z));
        if (c.kind === 'dexit') t.ok(pl.pos.z < c.z - c.hz, `the way out is shut: Pip stops at it (z ${pl.pos.z.toFixed(2)})`);
      }
      t.ok(worst > 0.15, `Pip's middle stays ${worst.toFixed(2)} m out of every piece`);
    }],

    ['Pip slides round the furniture: walked at the armchair\'s and the chairs\' corners he keeps moving, on into the room', async (t) => {
      const { game, D } = t, W = await enterHouse(t);
      if (!W) return;
      const p = game.player.pos, rows = [];
      // [what, from x, z, yaw, frames of holding forward, the metres that must take him]: each meets a piece on a corner's
      // diagonal, where a walk gate that kept a margin round the furniture held him still
      for (const [what, x, z, yaw, n, far] of [['armchair, from the bed', -12, -12, 1.37, 180, 6], ['armchair, from the shelf', -11, -10, 1.77, 180, 6],
        ['chair, from the hearth', -8.74, -12.14, 1.085, 40, 1.6], ['chair, from the rug', -8.74, -9.86, 2.056, 40, 1.6],
        ['far chair, from the window', -4.56, -12.14, -1.085, 40, 1.6], ['far chair, from the south', -4.56, -9.86, -2.056, 40, 1.6]]) {
        D.teleport(x, z, yaw, 0); t.frames(2);
        D.move(0, 1);
        let still = 0, run = 0, near = Infinity, px = p.x, pz = p.z;
        for (let i = 0; i < n; i++) {
          t.frames(1);
          run = i > 12 && Math.hypot(p.x - px, p.z - pz) < 0.003 ? run + 1 : 0;
          still = Math.max(still, run); px = p.x; pz = p.z;
          for (const c of W.solids) near = Math.min(near, shapeDist(c, px, pz));
        }
        D.move(0, 0); t.frames(5);
        const d = Math.hypot(px - x, pz - z);
        rows.push([what, +d.toFixed(2), still, +near.toFixed(3)]);
        t.ok(d > far && still < 4, `${what}: ${d.toFixed(2)} m on, ${still} frames still`, [px, pz]);
        t.near(near, game.player.r, 0.02, `${what}: along the piece, not through it`);
      }
      t.note('walks', rows);
    }],

    ['the cottage\'s map card: its name, and no dungeon legend', async (t) => {
      const { game } = t, W = await enterHouse(t), ui = game.ui;
      if (!W) return;
      ui.openMap(game.player.pos, game.view.yaw, game.S); t.frames(1);
      t.eq(ui.mapEl.querySelector('.mhead h2').textContent, 'A Test Cottage', 'the title');
      t.eq(ui.mapEl.querySelector('.legend').textContent, '', 'no Room / Locked / Boss / Treasure');
      ui.closeMenu(true); t.frames(2);
    }],

    ['the cottage\'s door is silent when Use is refused in mid-air, and sounds once when it opens', async (t) => {
      const { game, D } = t, W = await enterHouse(t), A = t.G.audio;
      if (!W) return;
      const X = W.portals.find((q) => q.id === HOUSE + ':exit'), heard = [], play = A.sfx;
      A.sfx = function (n, ...r) { heard.push(n); return play.call(this, n, ...r); };
      const doors = () => heard.filter((n) => n === 'door').length;
      try {
        D.teleport(X.x, X.z - 1.6, 0, 0); t.frames(3);
        t.press('jump'); t.frames(6);
        t.ok(!game.player.grounded && game.target && game.target.label === 'Enter · Sandbox', 'in mid-air, the prompt still up', game.target && game.target.label);
        for (let i = 0; i < 3; i++) { t.press('interact'); t.frames(2); }
        t.ok(!game.player.grounded && !game.realms.busy, 'still in the air, no swap');
        t.eq(doors(), 0, 'door sounds in the air');
        t.frames(60);
        await useDoor(t);
        t.eq(game.realms.id, 'sandbox', 'on the ground it opens');
        t.eq(doors(), 1, 'and sounds once');
      } finally { A.sfx = play; }
    }],

    ['a save in the cottage Continues there, on Pip\'s own spot; its door then leads to the sandbox', async (t) => {
      const { game, D } = t, W = await enterHouse(t);
      if (!W) return;
      D.teleport(-10.2, -8.4, 1.1, 0);
      t.frames(3);
      const at = game.player.pos.clone();
      game.save(true);
      const saved = store.get(SAVE_KEY);
      t.ok(saved && saved.realm && saved.realm.id === HOUSE && Math.abs(saved.px - at.x) < 1e-6 && Math.abs(saved.pz - at.z) < 1e-6, 'the save holds the cottage and Pip\'s spot', saved && saved.realm);
      D.loadSave(saved);
      await settleSwap(t);
      t.frames(3);
      const p = game.player.pos;
      t.ok(game.realms.id === HOUSE && game.world !== W && Math.hypot(p.x - at.x, p.z - at.z) < 0.3, `Continue: in the cottage at (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
      // against the armchair's corner (as near as he can stand), and inside the bed (an old save's spot: never put down there)
      const again = async (x, z) => { D.loadSave({ ...structuredClone(store.get(SAVE_KEY)), px: x, pz: z }); await settleSwap(t); t.frames(3); return game.player.pos; };
      const c = W.solids.find((q) => W.furniture.find((f) => f.id === q.id).piece === 'home_armchair'), k = (game.player.r + 0.001) * Math.SQRT1_2;
      const lx = -c.hx - k, lz = -c.hz - k, cx = c.x + lx * Math.cos(c.rot) + lz * Math.sin(c.rot), cz = c.z - lx * Math.sin(c.rot) + lz * Math.cos(c.rot);
      const a = await again(cx, cz);
      t.ok(game.realms.id === HOUSE && Math.hypot(a.x - cx, a.z - cz) < 0.05, `against the armchair's corner: there again (${a.x.toFixed(2)}, ${a.z.toFixed(2)})`, [cx, cz]);
      const bed = W.solids[0], e = game.world.spawns.entry, b = await again(bed.x, bed.z);
      t.ok(Math.hypot(b.x - e.x, b.z - e.z) < 0.6, `a spot inside the bed: the entry instead (${b.x.toFixed(2)}, ${b.z.toFixed(2)})`);
      const X = game.world.portals.find((q) => q.id === HOUSE + ':exit');
      D.teleport(X.x, X.z - 1.6, 0, 0);
      t.frames(3);
      await useDoor(t);
      const o = game.world.spawns.cottage, r = game.player.pos;
      t.ok(game.realms.id === 'sandbox' && Math.hypot(r.x - o.x, r.z - o.z) < 0.05, 'the way out leads to the house front');
    }],

    // ---------------------------------------------------------------- S-056a: the root door and Pip's Nook
    ['the door is invisible before Wenna wakes: on act1-bloomed no prop, no prompt and nothing solid at the anchor', async (t) => {
      const { game, D } = t;
      await loadBloomed(t);
      const W = game.world, door = W.rootDoor, d = D.wp9.objects().rootDoor, out = { x: door.x, z: door.z - 1.5 };   // on its apron
      t.ok(game.S.ending === true && !game.S.flags.wennaAwake, 'a bloomed save, Wenna asleep');
      D.teleport(out.x, out.z, 0, 0);
      t.frames(3, { draw: true });
      t.eq(d.g.visible, false, 'the door is not drawn');
      t.eq(d.col.active, false, 'nor solid');
      t.eq(d.weeds.geo.index, d.weeds.all, 'the planting under the roots is whole');
      t.ok(!game.target && !game.interactables([]).some((c) => c.o === door.portal), 'no prompt', game.target && game.target.label);
      D.move(0, 1); t.frames(60); D.move(0, 0); t.frames(2);
      const open = game.player.pos.z;
      t.ok(open > door.z - 0.6, `Pip walks up between the roots as ever (z ${open.toFixed(2)})`);
      t.press('interact'); t.frames(5);
      t.ok(game.realms.id === 'home' && !game.realms.busy, 'Use does nothing there');
    }],

    ['the root door leads home and back', async (t) => {
      const { game, D } = t, events = [];
      await loadBloomed(t);
      const W = game.world, home = W.spawns.nook_door, out = { x: W.rootDoor.x, z: W.rootDoor.z - 1.5 }, d = D.wp9.objects().rootDoor;   // (out: on its apron)
      const off = game.events.on(EV.REALM, (e) => events.push(e));
      const banners = [], banner = game.ui.showBanner;
      game.ui.showBanner = function (...a) { banners.push(a.slice(0, 2)); return banner.apply(this, a); };
      try {
        awake(D);
        D.teleport(out.x, out.z, 0, 0);
        t.frames(3, { draw: true });
        t.ok(d.g.visible && d.col.active, 'the door is drawn, and solid');
        t.ok(d.weeds.geo.index === d.weeds.cut && d.weeds.cut.count <= d.weeds.all.count && d.weeds.cut.count > d.weeds.all.count * 0.8, 'any leaves where it stands are gone, the rest stay (kit_village_planting has none there)', [d.weeds.cut.count, d.weeds.all.count]);
        t.eq(game.target && game.target.label, 'Enter · Pip\'s Nook', 'the prompt on its apron');
        D.move(0, 1); t.frames(60); D.move(0, 0); t.frames(2);
        const z = game.player.pos.z;
        t.ok(shapeDist(d.col, game.player.pos.x, z) > 0.25 && z < W.rootDoor.z - 0.6, `Pip stops at its steps (z ${z.toFixed(2)})`);
        t.eq(game.target && game.target.label, 'Enter · Pip\'s Nook', 'the prompt there too');
        // round its corners he slides on, both ways, and is never held
        for (const s of [-1, 1]) {
          D.teleport(out.x + s * 0.7, out.z, 0, 0); t.frames(1);
          D.move(s * 0.7, 0.7); t.frames(70); D.move(0, 0); t.frames(1);
          t.ok(Math.hypot(game.player.pos.x - out.x - s * 0.7, game.player.pos.z - out.z) > 0.8, `along the door and off its ${s < 0 ? 'one' : 'other'} corner`, [game.player.pos.x, game.player.pos.z]);
        }
        D.teleport(out.x, out.z, 0, 0); t.frames(3);
        await useDoor(t);
        const N = game.world, p = game.player.pos, e = N.spawns.entry;
        if (!t.eq(game.realms.id, 'nook', 'Use took Pip into his Nook')) return;
        t.ok(Math.hypot(p.x - e.x, p.z - e.z) < 0.05 && Math.abs(Math.abs(game.view.yaw) - Math.PI) < 0.1, `at the entry, looking in (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
        t.ok(events.at(-1).how === 'door' && game.realms.resident === W, 'by the door; home waits outside (resident)');
        t.frames(90);
        const X = N.portals.find((q) => q.id === 'nook:exit');
        D.teleport(X.x, X.z - 1.6, 0, 0); t.frames(3);
        t.eq(game.target && game.target.label, 'Enter · Starseed Isle', 'the prompt at the way out');
        await useDoor(t);
        const last = game.realms.last, q = game.player.pos;
        t.note('back', last);
        t.ok(game.world === W && last.genMs === 0, 'the same home, nothing generated');
        const back = [last.ms];   // (the swap's own work; the quickest of up to four, below: another process may hold any one of them up)
        t.ok(Math.hypot(q.x - home.x, q.z - home.z) < 0.05, `at nook_door (${q.x.toFixed(2)}, ${q.z.toFixed(2)})`);
        t.frames(3, { draw: true });
        const again = D.wp9.objects().rootDoor;
        t.ok(again.g.visible && again.col === d.col && W.colliders.filter((c) => c.kind === 'rootdoor').length === 1, 'the door still there, one body');
        const cards = () => banners.filter((b) => b[0] === 'Pip\'s Nook');
        t.eq(JSON.stringify(cards()), JSON.stringify([['Pip\'s Nook', 'Home sweet roots']]), 'the name card, once');
        D.teleport(out.x, out.z, 0, 0); t.frames(3);
        game.ui.notices.showBanner('Sprout Village', ''); t.ok(game.ui.banner.classList.contains('show'), 'the village\'s name is up');
        await useDoor(t);
        t.ok(!game.ui.banner.classList.contains('show'), 'and stays behind as he goes in', game.ui.banner.textContent);
        t.frames(60);
        t.ok(game.realms.id === 'nook' && cards().length === 1, 'in again: no second card');
        while (Math.min(...back) >= 100 && back.length < 4) { await D.realm('home'); back.push(game.realms.last.ms); await D.realm('nook'); }
        t.ok(Math.min(...back) < 100, `back in ${Math.min(...back)} ms < 100`, back);
        // the I.6 scene's hands on it: shown whatever the save says, and swung open
        await D.realm('home');
        awake(D, null); t.frames(2);
        const r = D.wp9.objects().rootDoor;
        t.eq(r.g.visible, false, 'Wenna asleep again: gone');
        D.wp9.rootDoor({ show: true, open: 1 }); t.frames(60);
        t.ok(r.g.visible && r.k === 1 && r.leaf.rotation.y > 1.5, 'the scene shows it and opens it');
        D.wp9.rootDoor({ show: null, open: 0 }); t.frames(2);
        t.eq(r.g.visible, false, 'and lets go');
      } finally { off(); game.ui.showBanner = banner; D.wp9.rootDoor({ show: null, open: 0 }); awake(D, null); }
    }],

    ['Pip\'s Nook: the bed\'s line, the lid on the stair until its realm can be entered, the Hollow\'s door on lanternGot, Continue in the room', async (t) => {
      const { game, D } = t;
      await loadBloomed(t);
      awake(D);
      try {
        await D.realm('nook'); t.frames(3);
        const W = game.world, m = mod(game), at = (col, row) => tileXZ(W, col, row), p = game.player.pos;
        // the minimap: rooms and walls in the map card's colours on its dark ground, never the sea's
        const mini = game.ui.minimap.mapImg, dot = (c, r) => { const [x, z] = at(c, r), d = mini.getContext('2d').getImageData(Math.floor(x + W.half), Math.floor(z + W.half), 1, 1).data; return '#' + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('') + (d[3] ? '' : ' clear'); };
        t.eq([dot(4, 6), dot(11, 3), dot(8, 3), dot(0, 3), dot(12, 8)].join(), [MAP_ROOM, MAP_ROOM, MAP_ROOM, MAP_WALL, '#000000 clear'].join(), 'the minimap: both rooms, the doorway, a wall, nothing outside');
        const sea = () => getComputedStyle(game.ui.mini).backgroundColor, inside = sea();
        const bed = W.solids[0];
        D.teleport(bed.x, bed.z + bed.hz + 0.4, Math.PI, -0.4); t.frames(3);
        t.eq(game.target && game.target.label, 'Use · Bed', 'the prompt at its foot');
        D.teleport(bed.x + bed.hx + 0.4, bed.z, -Math.PI / 2, -0.4); t.frames(3);
        t.eq(game.target && game.target.label, 'Use · Bed', 'the prompt at the bed\'s side');
        t.press('interact'); t.frames(2);
        t.eq((dlgLines(game) || [])[0], 'Not sleepy. Too much to do.', 'its line');
        t.dlgDone(); t.frames(3);
        // the stair
        const [sx, sz] = at(2, 6), stair = W.portals.find((q) => q.id === 'nook:stair'), lid = () => m.view.lid.get('n1:^1'), size = () => drawn(game, 'n1:^1', 'nook_lid').s;
        const look = () => { D.teleport(sx, sz, -Math.PI / 2, -0.4); t.frames(3); };
        look();
        const built = !!REALMS.under_roots;
        t.eq(portalState(stair, game.S, game.talkCtx()), built ? 'open' : 'hidden', 'the stair\'s portal');
        t.ok(lid() === !built && (size() > 0.9) === !built, 'the lid lies on it while it leads nowhere', size());
        t.eq(game.target ? game.target.label : null, built ? 'Enter · Under the Roots' : null, 'and no prompt then');
        D.portals.force('nook:stair', { realm: 'sandbox_cottage', spawn: 'entry' });
        look();
        t.ok(lid() === false && size() < 0.01, 'its way open: the lid is off', size());
        t.eq(game.target && game.target.label, 'Enter · Under the Roots', 'the prompt beside the well');
        D.move(0, 1); t.frames(60); D.move(0, 0); t.frames(2);
        t.ok(p.x > at(1, 6)[0] + 0.99 && Math.abs(p.y) < 0.05, `he stands at its edge, not over it (x ${p.x.toFixed(2)})`);
        t.press('jump'); t.frames(4); D.move(0, 1); t.frames(50); D.move(0, 0); t.frames(30);
        t.ok(p.x > at(1, 6)[0] + 0.99 && Math.abs(p.y) < 0.05, `nor does a hop take him in (x ${p.x.toFixed(2)})`);
        D.portals.unforce('nook:stair'); t.frames(2);
        t.eq(lid(), !built, 'the lid as before');
        // its floor is whole but for the well
        const floor = m.view.chunks.reduce((n, c) => n + c[0].geometry.index.count / 3, 0), whole = m.view.chunks.reduce((n, c) => n + (c[3] || c[0].geometry.index).count / 3, 0);
        t.eq(whole - floor, 8, 'triangles cut out of the floor');
        // up from Under the Roots
        await D.realm('home');
        t.ok(inside === 'rgb(74, 58, 44)' && sea() !== inside, 'dark round the rooms; the sea again outside', [inside, sea()]);
        await D.realm('nook', 'stair'); t.frames(3);
        t.ok(Math.hypot(p.x - sx, p.z - sz) < 0.05 && Math.abs(game.view.yaw - Math.PI / 2) < 0.1, `the stair\'s arrival: beside it, looking into the room (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
        // the Keepsake Hollow
        const N = game.world, D1 = () => mod(game).pz.doors.find((q) => q.e.id === 'n1:D1'), [dx, dz] = at(7, 3);
        const walk = () => { D.teleport(dx, dz, Math.PI / 2, 0); D.move(0, 1); t.frames(80); D.move(0, 0); t.frames(2); return p.x; };
        t.eq(D1().open, false, 'the Hollow is shut');
        const shut = walk();
        t.ok(shut < at(8, 3)[0], `Pip stops at its door (x ${shut.toFixed(2)})`);
        for (const mode of ['tp', 'fp']) {
          D.setView(mode, { instant: true });
          for (const x of mode === 'fp' ? [dx, shut] : [shut]) {   // (third person: from up close, as any door)
            D.teleport(x, dz, Math.PI / 2, 0); t.frames(20);
            t.eq(game.target && game.target.label, 'Look · Door', `${mode}: the shut door's prompt (x ${x.toFixed(2)})`);
          }
        }
        t.press('interact'); t.frames(2);
        t.eq((dlgLines(game) || []).join('|'), text('home.nook.hollow'), 'he says what it waits for, in one box');
        t.dlgDone(); t.frames(3);
        D.flags.set('lanternGot', true); t.frames(60);
        t.eq(D1().open, true, 'open once he has the Lantern');
        D.teleport(dx, dz, Math.PI / 2, 0); t.frames(5);
        t.ok(!game.target && !dlgLines(game), 'and nothing left to press there', game.target && game.target.label);
        const through = walk();
        t.ok(through > at(9, 3)[0] - 0.5 && N.roomAt(p.x, p.z) === 1, `and he walks in (x ${through.toFixed(2)})`);
        // Continue: on his own spot, in the room
        const here = p.clone();
        game.save(true);
        D.loadSave(store.get(SAVE_KEY)); await settleSwap(t); t.frames(3);
        t.ok(game.realms.id === 'nook' && Math.hypot(game.player.pos.x - here.x, game.player.pos.z - here.z) < 0.3, 'Continue: in the Nook, where he was');
        const X = game.world.portals.find((q) => q.id === 'nook:exit');
        D.teleport(X.x, X.z - 1.6, 0, 0); t.frames(3);
        await useDoor(t);
        const o = game.world.spawns.nook_door;
        t.ok(game.realms.id === 'home' && Math.hypot(game.player.pos.x - o.x, game.player.pos.z - o.z) < 0.05, 'and its door leads to the Tree');
      } finally { D.portals.unforce(); awake(D, null); D.flags.set('lanternGot', null); }
    }],

    ['Nook cameras: both stay in the rooms, under the ceiling and out of the walls and tall furniture; Pip walks into no piece', async (t) => {
      const { game, D } = t;
      await D.realm('nook'); t.frames(3);
      const W = game.world, cam = game.camera.position, walls = W.colliders.filter((c) => c.kind === 'dwall' || c.kind === 'dexit'), furn = W.solids, at = (c, r) => tileXZ(W, c, r);
      const spots = [];
      for (let x = -13.5; x < 0; x += 1.5) for (let z = -13.5; z < -2; z += 1.5) if (W.walkable(x, z) && W.clearAt(x, z)) spots.push([x, z]);
      const n1 = spots.length;
      for (let x = 2.7; x < 12; x += 1.7) for (let z = -13.3; z < -4; z += 1.7) if (W.walkable(x, z) && W.clearAt(x, z)) spots.push([x, z]);   // the Keepsake Hollow
      t.ok(n1 > 40 && spots.length > n1 + 25 && furn.length === 15, 'spots over both floors; four solid pieces and eleven shelves', { n1, spots: spots.length, furn: furn.length });
      for (const mode of ['tp', 'fp']) {
        D.setView(mode);
        let ceil = Infinity, wall = Infinity, piece = Infinity, at = null;
        for (const [x, z] of spots) for (const pitch of [-25, 20]) for (let deg = 0; deg < 360; deg += 45) {
          D.teleport(x, z, deg * D2R, pitch * D2R);
          t.frames(4);
          ceil = Math.min(ceil, 3 - cam.y);
          for (const c of walls) wall = Math.min(wall, shapeDist(c, cam.x, cam.z));
          for (const c of furn) if (cam.y < c.y1 - 0.05) { const d = shapeDist(c, cam.x, cam.z); if (d < piece) { piece = d; at = { mode, x, z, deg, pitch, id: c.id }; } }
        }
        t.note(mode, { ceil: +ceil.toFixed(2), wall: +wall.toFixed(2), piece: +piece.toFixed(2), at });
        t.ok(ceil >= 0.1 && wall >= 0 && piece >= 0, `${mode}: ${ceil.toFixed(2)} m under the ceiling, ${wall.toFixed(2)} m out of the walls, ${piece.toFixed(2)} m out of the furniture`, at);
      }
      // the sconces stand 0.4 m out of the walls: along the walls beside each, none hangs near the middle of a third-person
      // view with the camera right behind it (their boxes stop the boom; with those off the same poses do find it there)
      D.setView('tp', { instant: true });
      const hung = W.colliders.filter((c) => c.kind === 'dhang'), v = new THREE.Vector3();
      const inView = () => {
        const bad = [];
        let n = 0;
        for (const c of hung) for (const out of [0.4, 0.8, 1.2]) for (const along of [0.3, 0.7, 1.1, 1.5]) for (const s of [-1, 1]) for (const turn of [0, 0.25]) for (const pitch of [-0.3, -0.1]) {
          const f = W.furniture.find((q) => q.id === c.id), dx = Math.sin(f.rot), dz = Math.cos(f.rot), x = f.x + dx * out - dz * along * s, z = f.z + dz * out + dx * along * s;
          if (!W.walkable(x, z) || !W.clearAt(x, z)) continue;
          D.teleport(x, z, Math.atan2(-dz * s, dx * s) + turn, pitch); t.frames(4); n++;
          v.set(f.x + dx * 0.27, f.y + 1.75, f.z + dz * 0.27);
          const d = v.distanceTo(cam);
          game.camera.updateMatrixWorld(); v.project(game.camera);
          if (d < 0.75 && v.z < 1 && Math.abs(v.x) < 0.6 && Math.abs(v.y) < 0.8) bad.push([c.id, +x.toFixed(1), +z.toFixed(1), +d.toFixed(2)]);
        }
        return { n, bad };
      };
      const on = inView();
      for (const c of hung) c.active = false;
      const off = inView();
      for (const c of hung) c.active = true;
      t.note('sconces', { poses: on.n, near: on.bad, without: off.bad.length });
      t.ok(hung.length === 4 && on.n > 100 && off.bad.length > 0, `${on.n} poses beside four sconces; ${off.bad.length} of them would have one in the way`);
      t.eq(on.bad.length, 0, 'and none has');
      // walked at each piece from its room's middle, a little to either side of it: never into it, and sliding on past its corner
      D.setView('fp');
      const p = game.player.pos;
      for (const c of furn) {
        const [mx, mz] = c.x > 0 ? at(11, 3) : [-7, -8], a0 = Math.atan2(c.x - mx, c.z - mz);
        for (const da of [-0.12, 0.12]) {
          D.teleport(mx, mz, a0 + da, 0); t.frames(1);
          D.move(0, 1);
          let near = Infinity;
          for (let i = 0; i < 110; i++) { t.frames(1); for (const k of furn) near = Math.min(near, shapeDist(k, p.x, p.z)); }
          D.move(0, 0); t.frames(2);
          t.ok(near > game.player.r - 0.03, `${W.furniture.find((f) => f.id === c.id).piece}: Pip's body stays out of it (${near.toFixed(2)})`);
        }
      }
    }],

    ['home shelf shows found keepsakes: two of four stand in their niches, the plaque counts them; no other land is named', async (t) => {
      const { game, D } = t;
      await inHollow(t, ['acorn', 'bottle'], async ({ W, v, at, stand }) => {
        const ids = v.shelves[0].niches.map((n) => n.id);
        stand('home');
        t.eq(JSON.stringify(ids), JSON.stringify(['acorn', 'stone', 'bottle', 'pouch']), 'home\'s four niches, left to right');
        const model = (id) => drawn(game, id, 'keepsake').s, ring = (id) => drawn(game, 'ring:' + id, 'nook_ring').s;
        t.eq(JSON.stringify(ids.map((id) => [model(id) > 0.1, ring(id) > 0.5])), JSON.stringify([[true, false], [false, true], [true, false], [false, true]]), 'two models, two dotted rings');
        for (const id of ['acorn', 'bottle']) {   // fitted to 0.3 m, inside its niche
          const s = v.kit.slots[id][0], b = new THREE.Box3().copy(s.mesh.geometry.boundingBox);
          s.mesh.getMatrixAt(s.i, _m); b.applyMatrix4(_m);
          const size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), n = drawn(game, 'ring:' + id, 'nook_ring');
          t.ok(Math.abs(Math.max(size.x, size.y, size.z) - 0.3) < 0.02 && Math.abs(c.x - n.x) < 0.03 && b.min.z > n.z && b.max.z < n.z + 0.33, `${id}: 0.3 m, in its niche`, { size: size.toArray(), z: [b.min.z, b.max.z], ring: n });
        }
        const other = v.shelves.slice(1);
        t.ok(other.every((q) => q.niches.every((n) => drawn(game, n.ring, 'nook_ring').s > 0.9)), 'the other ten shelves: forty dotted rings');
        t.eq(game.target && game.target.label, 'Look · Plaque', 'the prompt');
        t.press('interact'); t.frames(5);
        t.eq((dlgLines(game) || [])[0], 'Starseed Isle · 2 of 4', 'the count');
        t.dlgDone(); t.frames(3);
        // the plaques: home's is lettered, the others are bare brass and offer nothing
        const ink = v.shelves.map((q, i) => { const [w, h] = [v.cv.width, v.cv.height / v.shelves.length], d = v.cv.getContext('2d').getImageData(80, h * i, w - 160, h).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] < 120) n++; return n; });
        t.ok(ink[0] > 500 && ink.slice(1).every((n) => n === 0), 'one plaque lettered, ten blank', ink);
        for (const q of other) {
          stand(q.data.land);
          t.ok(!game.target || game.target.o.land === 'home', q.data.land + ': nothing to press', game.target && game.target.label);
          t.press('interact'); t.frames(2);
          if (!t.eq(dlgLines(game), null, q.data.land + ': nothing said')) t.dlgDone();
        }
        // one found while he looks on (the save is read four times a second)
        stand('home');
        game.S.secrets.stone = true; t.frames(20);
        t.ok(model('stone') > 0.1 && ring('stone') < 0.01, 'the stone takes its place');
        t.eq(v.shelves[0].k, 0, 'three found: not lit');
        for (const mode of ['fp', 'tp']) {   // the whole room, from its south-west corner
          D.setView(mode, { instant: true });
          const [x, z] = at(9, 5); D.teleport(x, z, 2.4, 0); t.frames(10, { draw: true });
          const r = game.renderer.info.render;
          t.note(mode, [r.calls, r.triangles]);
          t.ok(r.calls <= 120, `${mode}: the Hollow in ${r.calls} draw calls ≤ 120 (${r.triangles} triangles)`);
        }
      });
    }],

    ['plaque lights at four: as Pip steps in, over 0.6 s; it reads the fifth line in the letter frame, and again after a Continue', async (t) => {
      const { game, D } = t;
      await inHollow(t, ['acorn', 'stone', 'bottle', 'pouch'], async ({ at, stand }) => {
        const mod4 = () => game.modules.find((m) => m.name === 'shelves').view, k = () => mod4().shelves[0].k, glow = () => mod4().geo.attributes.glow.getX(0);
        const from = () => { const [x, z] = at(6, 3); D.teleport(x, z, Math.PI / 2, 0); t.frames(60); };
        await D.realm('home'); await D.realm('nook'); from();
        t.ok(k() === 0 && glow() === 0, 'brass while he is in his own room');
        const [x, z] = at(9, 3); D.teleport(x, z, Math.PI, 0);
        t.frames(18);
        t.ok(k() > 0.35 && k() < 0.65, `half lit after 0.3 s (${k().toFixed(2)})`);
        t.frames(30);
        t.ok(k() === 1 && glow() > 0.2, 'lit', glow());
        t.ok(mod4().shelves.slice(1).every((q) => q.k === 0), 'and no other');
        stand('home');
        t.eq(game.target && game.target.label, 'Read · Plaque', 'the prompt');
        t.press('interact'); t.frames(5);
        t.eq((dlgLines(game) || []).join('|'), text('home.nook.plaque.home'), 'Starseed Isle\'s fifth line, one box');
        t.ok(game.ui.dlgEl.classList.contains('frame-letter'), 'in the letter frame');
        t.dlgDone(); t.frames(3);
        from();
        t.eq(k(), 1, 'still lit when he goes back to his room');
        stand('home'); game.save(true);
        D.loadSave(store.get(SAVE_KEY)); await settleSwap(t); t.frames(60);
        t.ok(game.realms.id === 'nook' && k() === 1 && game.target && game.target.label === 'Read · Plaque', 'Continue before it: lit, and read again', [game.realms.id, k(), game.target && game.target.label]);
      });
    }],

    ['the Nook\'s windows: the painted Woods path by day and by night (the drawn sky under ?noassets)', async (t) => {
      const { game, D } = t;
      await D.realm('nook'); t.frames(3);
      const kit = mod(game).view.kit, has = !!Assets.entry('billboards', 'nook_window') && !!Assets.entry('billboards', 'nook_window_night');   // (S-087: they come with the Nook's bundle, before its room is built)
      D.setTime(12); t.frames(3);
      const map = () => kit.mats.window.map;
      t.eq(map().image.width, has ? 1024 : 384, has ? 'both paintings on the card' : 'the drawn card');
      t.eq(!!map().userData.painted, has, 'painted');
      const px = (x) => [...map().image.getContext('2d').getImageData(Math.round(map().image.width * x), Math.round(map().image.height * 0.25), 1, 1).data];
      const day = px(0.32), night = px(0.82);   // the open sky, right of the middle
      t.ok(day[0] + day[1] + day[2] > night[0] + night[1] + night[2] + 150, 'a bright half and a dark half', { day, night });
      t.eq(map().offset.x, 0, 'day at noon');
      D.setTime(22); t.frames(3);
      t.eq(map().offset.x, 0.5, 'night at 22:00');
      D.setTime(12); t.frames(3);
      if (has) {   // one that lands after the room was built (its file failed the first time) takes the drawn card's place
        for (const k of ['nook_window', 'nook_window_night']) delete Assets.billboards[k];
        const off = Assets.onTex((k, tex, sec) => { if (sec === 'billboards') Assets.billboards[k] = tex; });   // (the loader keeps a file it has had: it announces it again, the slot is ours to fill)
        const load = Assets.loadRealm;
        Assets.loadRealm = async () => ({ loaded: [], failed: ['nook_window', 'nook_window_night'] });
        try { await D.realm('home'); await D.realm('nook'); } finally { Assets.loadRealm = load; }
        D.setTime(22); t.frames(3);
        const late = mod(game).view.kit.mats.window;
        t.eq(late.map.image.width, 384, 'not here yet: the drawn card');
        await Assets.loadDeferred(['nook_window', 'nook_window_night']); off(); t.frames(3);
        t.ok(late.map.image.width === 1024 && late.map.offset.x === 0.5, 'landed: painted, and still night', [late.map.image.width, late.map.offset.x]);
        D.setTime(12); t.frames(3);
        t.eq(late.map.offset.x, 0, 'and day again');
      }
    }],
    ...underRoots,   // S-059
    ...underRootsArt,   // S-062
  ], { desc: 'S-050 dungeon realms: enter and leave sandbox_dungeon, the room camera, the interior far plane and fog, dizzy at the entrance, pits, the dark room\'s floor; S-051: the kit\'s budget and its warm-up; S-052: keys, locked and boss doors, the chests, plates and Continue; S-052b: waves, the map card, the item-get portraits; S-053: switches, push-blocks, the lever, the whole map solved; S-054: the test cottage, its doors, clock, windows and cameras; S-056a: the root door and Pip\'s Nook; S-059: Under the Roots', prepare: { view: 'fp', pose: 'spawn', god: true, freeze: true, time: 12 } });
}
