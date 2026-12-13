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
import { shapeDist } from '../../world-collide.js';
import { t as text } from '../../text/index.js';
import { TILE, MARGIN } from '../../realms/dungeon-compile.js';
import { Assets } from '../../assets.js';
import { REALMS } from '../../realms/index.js';

const ID = 'sandbox_dungeon', D2R = Math.PI / 180;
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
      for (const k of ['switch', 'pedestal_root', 'key_small', 'plate', 'plate:hold', 'block', 'lever', 'chest_small', 'chest_small:map', 'chest_small:chime', 'chest_big']) t.ok(P[k] === 1, `one ${k}`, P[k]);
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
      const r0 = await D.realm('sandbox');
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
  ], { desc: 'S-050 dungeon realms: enter and leave sandbox_dungeon, the room camera, the interior far plane and fog, dizzy at the entrance, pits, the dark room\'s floor; S-051: the kit\'s budget and its warm-up', prepare: { view: 'fp', pose: 'spawn', god: true, freeze: true, time: 12 } });
}
