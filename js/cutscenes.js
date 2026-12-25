// Pedestal + tree seeds, seed placement cutscene, ending (Game mixin). Staging by WP1, FP first (art §11, feel §12):
// - place: FP in the eye: the view eases onto the altar (locked), FOV −6, each seed leaves Pip's hand and arcs into its
//   socket; TP: a shot from beside the altar (W.shots.place when the world provides one); hand back facing the pedestal.
// - ending: FP looks up the trunk (+35°, a wider FOV) from the eye, the tree blooms, then the camera leaves the eye and
//   cranes up and around to look at the crown (to W.shots.endingCrane when given), the ending card; on close the eyelids
//   blink and you are back at the altar facing the tree. (W.shots.ending, WP9's ground-level look-up, is not used: the
//   look-up stays in the eye in FP and beside Pip in TP.)
// Every position comes from the world's anchors (C6: W.pedestal { x, z, y, top, sockets? }, W.greatTree { x, z, y,
// height }, W.shots.{ place, endingCrane }) with today's fields as the fallback, never from literals; a cutscene reads them once.
// The moving parts (a seed's flight, the crane) advance in the sim but are posed per render frame (renderCutscene, called
// by the wp1-feel module before the camera): the seed from its interpolated flight time, the crane from render time.
// - scene scripts (S-034, systems.md#scenes; SceneMixin below): js/scenes.js runs a script's steps (pure), this runtime
//   drives the camera presets, the dialogue, the actors and the events. A scene waits in a queue (at most 2) until the
//   world is calm, skips to the same save state (G.debug.scene.skip, or {interact} or a finger held 0.8 s) and replays from the
//   journal changing nothing. The Catchers' handovers (S-005, story.md #I.2) are the first scripts
//   (js/content/scenes/home.js): a Catcher's first win ends with it sitting down (bosses.js), then its scene plays: the
//   wide shot, the hold, a two shot over Pip's shoulder, its lines with the Starseed held out, the pov hand-back, the
//   calm flag and the shipped seed item-get.
// - the bloom watchers (S-006, story.md #I.5): the ending spawns the three Catchers as scene actors at the plaza edge
//   (WATCH.marks, each moved to a clear walkable spot), 0.6 × their size, facing the Tree; each strikes a small pose at the
//   bloom and they go (meshes disposed) in finishEnding. The real bosses stay in their arenas.
// - S-066, for I.6 Wenna Wakes and the scenes after it: a free camera (sceneFly: up over the Great Tree, turning from one far isle to the next),
//   the sky's events (js/scene-fx.js draws the lights), the root door's. A scene that starts by itself (js/scenes.js whole) is all or nothing: nothing
//   is saved while it runs, so one the player quits in the middle of starts again at the next Continue, and nothing it does outlives it but what its
//   end saves: watched, skipped or cut off, the save comes to be the same.
// - S-068b, for the speech on the beach: a scene may start where Pip steps (enter:w:<anchor>, sceneEntered); `warp` puts a villager of the cast somewhere too, and `despawn` sends him
//   back; `spawn` makes a body of a look record (js/content/looks.js: the ducks) or of a guardian, who is not in his arena meanwhile. jetty.none / jetty.old / jetty.build show Nell's
//   Jetty as it was and as it is (js/jetty-mod.js). `shoo`: a scene the critters about do not keep waiting; they are sent home in its first dark (sceneShoo).
// - S-067, for chapter 7 under the roots: a scene may start as Pip comes into a realm or a room (enter:<realm>, enter:room:<id>) or as a chest's lid is up (`chest`:
//   chestScene, startNow; js/interact.js openChest), and names places by the tile of the realm's map (tile:<col>,<row>[,<m over the floor>]).
import * as THREE from 'three';
import { G, sfx, music, musicLayer } from './core.js';
import { SEED_ORDER, SEEDS, BOSSES, progress } from './data.js';
import { personOf } from './content/folk.js';
import { NPC_LOOKS } from './content/looks.js';
import { NPC } from './npcs.js';
import { toonMat, sharedOutline, meshWithOutline } from './toon.js';
import { seedBuilt } from './models.js';
import { item as itemDef, give as giveItem } from './items.js';
import { bossBody } from './bosses.js';
import { BOSS_DEFS, handoverSceneId } from './boss/defs.js';
import { rand, pick, Ease, TAU, clamp, damp, lerp, len2, yawOf, angDiff, dampAngle, fwdXZ, rightXZ, smoothstep } from './util.js';
import { EV } from './events.js';
import { view as TV } from './tune.js';
import { STEP } from './clock.js';
import { SceneFx, CARDS, STREAK, skyDir } from './scene-fx.js';
import { SKY_HOME } from './sky-home.js';
import { walkableNear } from './realms/place.js';
import { MARGIN, TILE } from './realms/dungeon-compile.js';
import { apply, test } from './cond.js';
import { beatKey } from './tool-run.js';
import { wennaName } from './content/wenna.js';
import { t } from './text/index.js';
import { makeModel } from './assets.js';
import { shotIn, shotOut } from './view/shots.js';
import { starkinLook } from './starkin.js';
import { hoverSpot } from './scene-spot.js';
import { friend } from './content/friends.js';
import { moteNote } from './content/mote-notes.js';
import { MAX_RUN, NO_REPLAY, SceneRun, allScenes, blocks, canStart, firstLineAt, getScene, isSceneEvent, keptOnSkip, filmed, sceneHour, sceneSeen, staged, stepKind, walkIns, whole } from './scenes.js';

const D2R = Math.PI / 180;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();

/** world anchors for the cinematics (C6), with today's fields as fallbacks */
export function anchors(game) {
  const W = game.world, gt = (game.scenery && game.scenery.greatTree) || {};
  const P = W.pedestal || { x: 0, z: 0 }, Tr = W.greatTree || { x: 0, z: 0 };
  const pedY = Number.isFinite(P.y) ? P.y : W.plaza ? W.plaza.h : W.ground(P.x, P.z);
  const treeY = Number.isFinite(Tr.y) ? Tr.y : W.ground(Tr.x, Tr.z);
  const height = Tr.height ?? gt.height ?? 9;
  return {
    ped: { x: P.x, z: P.z, y: pedY, top: P.top ?? 1.1, sockets: Array.isArray(P.sockets) ? P.sockets : null },
    tree: { x: Tr.x, z: Tr.z, y: treeY, height },
    shots: W.shots || {},
  };
}
/** socket i (0…2) of the pedestal: the world's when it has them, else a row across the altar top; the seed sits
 *  place.seat lower (set into the socket, not standing on the slab) */
function socket(A, i, out) {
  const s = A.ped.sockets && A.ped.sockets[i];
  if (s && Number.isFinite(s.x)) return out.set(s.x, (s.y ?? A.ped.y + A.ped.top) + TV.place.seat, s.z);
  return out.set(A.ped.x + (i - 1) * 0.58, A.ped.y + A.ped.top + TV.place.seat, A.ped.z + 0.05);
}
/** the handover's Starseed (S-005): held out `seedOut` m in front of the Catcher at `seedH` m over its floor, risen over
 *  `seedT` s (the scene's holdOut pose); Use held `skipHold` s skips a scene */
const HO = { seedOut: 0.6, seedH: 1.4, seedT: 0.6, skipHold: 0.8 };
/** the bloom watchers (S-006, story.md #I.5): each Catcher's mark (x, z) at the plaza edge, moved to the nearest walkable
 *  spot at least `clear` m from every collider (a `step` m grid out to `reach` m), at `scale` × its in-game height */
export const WATCH = { marks: { woods: [-9, -2], peaks: [11, 4], shores: [-8, 18] }, clear: 3, step: 0.5, reach: 4, scale: 0.6 };
const D_TILT = 15 * Math.PI / 180;
/** a watcher's pose s seconds after the bloom → { dy (m), tilt (rad, forward) }: Grumble two small bobs (+0.08 m, 0.3 s
 *  each: "one small clap"), Frostbun one 0.4 m hop (0.5 s), Pinch tips forward 15° for 0.6 s ("doffs his hat") */
export function watchPose(id, s, out = { dy: 0, tilt: 0 }) {
  out.dy = 0; out.tilt = 0;
  if (!(s >= 0)) return out;
  if (id === 'woods' && s < 0.6) out.dy = 0.08 * Math.sin(Math.PI * ((s % 0.3) / 0.3));
  else if (id === 'peaks' && s < 0.5) { const u = s / 0.5; out.dy = 0.4 * 4 * u * (1 - u); }
  else if (id === 'shores' && s < 0.6) out.tilt = D_TILT * Ease.inOutSine(clamp(Math.min(s, 0.6 - s) / 0.15, 0, 1));
  return out;
}
const _pose = { dy: 0, tilt: 0 }, _near = [];
const shotPose = (s) => (s && Array.isArray(s.pos) && Array.isArray(s.look) ? { pos: new THREE.Vector3(...s.pos), look: new THREE.Vector3(...s.look) } : null);

export const CutsceneMixin = {
  /** render-time bob of the pedestal seeds and the bloomed tree's seeds */
  animateSeeds(t) {
    if (this.seedMat) this.seedMat.userData.glowK.value.x = 1 + (this.humGlow || 0);   // S-065: they brighten as Wenna hums (js/wenna-mod.js)
    this.pedSeeds.forEach((g, i) => { g.rotation.set(-0.5, Math.sin(t * 1.2 + i) * 0.6, 0, 'YXZ'); g.position.y = g.userData.y0 + 0.05 + Math.sin(t * 2 + i) * 0.08; });
    this.treeSeeds.forEach((g, i) => { g.rotation.set(-0.3, Math.sin(t + i) * 0.5, 0, 'YXZ'); });
  },
  treeSeedsWanted() { const t = this.scenery.greatTree; return !(t && t.glb && t.glb.b); },
  /** the seeds set in the altar's sockets (W.pedestal) and hanging in the bloomed tree (W.greatTree and its built tree):
   *  none of either in a world without them */
  buildPedestalSeeds() {
    const W = this.world, A = anchors(this), gt = this.scenery && this.scenery.greatTree;
    const mat = (this.seedMat = toonMat({ glow: true, rim: 1.5 }));
    this.pedSeeds = !W.pedestal ? [] : SEED_ORDER.map((id, i) => {
      const g = meshWithOutline(seedBuilt(SEEDS[id].color), mat, sharedOutline('char'));
      socket(A, i, g.position);
      g.userData.y0 = g.position.y;
      g.scale.setScalar(TV.place.seedScale);   // jewels set in the altar (1.1 hid the tree's face from the eye)
      g.visible = false;
      this.scene.add(g);
      return g;
    });
    // seeds hanging in the bloomed tree
    this.treeSeeds = !(W.greatTree && gt && gt.branchEnds) ? [] : SEED_ORDER.map((id, i) => {
      const g = meshWithOutline(seedBuilt(SEEDS[id].color), mat, sharedOutline('char'));
      const e = gt.branchEnds[i * 2] || [0, gt.height * 0.7, 0];
      const th = gt.height;
      g.position.set(W.greatTree.x + e[0] * 0.8, W.greatTree.y + e[1] - th * 0.086, W.greatTree.z + e[2] * 0.8);
      g.scale.setScalar(th > 11 ? 2.2 : 1.6);
      g.visible = false;
      this.scene.add(g);
      return g;
    });
  },
  /** S-020: both seed sets out of the scene and their material freed (the seed geometries are models.js caches) */
  disposePedestalSeeds() {
    for (const g of [...(this.pedSeeds || []), ...(this.treeSeeds || [])]) if (g.parent) g.parent.remove(g);
    if (this.seedMat) this.seedMat.dispose();
    this.pedSeeds = []; this.treeSeeds = []; this.seedMat = null;
  },
  /** where the seeds leave from: FP the hand in front of the eye; TP Pip's paws */
  seedLaunch(out) {
    const pl = this.player, f = fwdXZ(pl.facing);
    if (this.view.mode === 'fp' && this.view.shotW < 0.5) {
      // just in front of the hand, low in the view (never so close that it fills the screen)
      const e = this.view.simEye(out), r = rightXZ(this.view.yaw), F = fwdXZ(this.view.yaw);
      return out.set(e.x + F.x * 0.95 + r.x * 0.18, e.y - 0.42, e.z + F.z * 0.95 + r.z * 0.18);
    }
    return out.set(pl.pos.x + f.x * 0.3, pl.pos.y + 0.9, pl.pos.z + f.z * 0.3);
  },
  /** pedestal: place the carried seeds (ids). Pip freezes; FP stays in the eye, TP cuts to a shot by the altar */
  startPlace(carried) {
    const A = anchors(this), P = A.ped, pl = this.player, K = TV.place;
    const c = (this.cutscene = { type: 'place', t: 0, queue: carried.slice(), cur: null, shot: 0, mode: this.view.mode, A });
    pl.state = 'frozen';
    this.events.emit(EV.CUTSCENE_START, { type: 'place' });
    // FP: the look rests a little above the slab, so the sockets sit low in the frame and the tree's face stays clear
    if (c.mode === 'fp') this.view.faceTo(P.x, P.y + P.top + K.fpLook, P.z, { dur: K.dur, lock: true, hold: 99 });
    else {
      const given = shotPose(A.shots.place), cine = this.view.feel && this.view.feel.cine;
      let pos, look, fov = cine ? cine.shotFov(K.fovH) : 50;
      if (given) ({ pos, look } = given);
      else {
        // beside the altar on Pip's side, off his left so he stands whole in the lower-left third: toward Pip · back,
        // aside · side, up; looking at the slab
        let ux = pl.pos.x - P.x, uz = pl.pos.z - P.z;
        const l = Math.hypot(ux, uz) || 1;
        ux /= l; uz /= l;
        pos = new THREE.Vector3(P.x + ux * K.tpBack + uz * K.tpSide, P.y + K.tpUp, P.z + uz * K.tpBack - ux * K.tpSide);
        look = new THREE.Vector3(P.x, P.y + P.top * K.tpLook, P.z);
      }
      // fitted either way (r2: WP9's W.shots.place too): Pip whole in frame with the slab, also on a portrait phone (the
      // narrow horizontal FOV) or with Pip further out
      if (cine) {
        const Q = pl.pos, o = cine.fitShot(look, pos, [Q.x, Q.y + 1.0, Q.z, Q.x, Q.y + 0.05, Q.z, P.x, P.y + P.top, P.z], fov, 0.72, 0.85, pos.distanceTo(look) + 2.5, look, { pos: new THREE.Vector3(), fov, k: 1 });
        pos = o.pos; fov = o.fov;
      }
      c.shot = this.view.setShot({ pos, look, speed: 1 / (0.6 * 0.6), fov, priority: 3 });
    }
  },
  /** where a flying seed is t s into its flight (sim and render share it) */
  seedAt(cu, t, out) {
    const K = TV.place, k = clamp(t / K.seedT, 0, 1), to = this.pedSeeds[cu.i].position, d = cu.from.distanceTo(to);
    out.lerpVectors(cu.from, to, Ease.inOutSine(k));
    out.y += Math.sin(k * Math.PI) * (K.arc + 0.12 * d);
    return out;
  },
  /** render side (wp1-feel's beforeCamera): the flying seed at its flight time interpolated to this frame; the ending crane
   *  by render time (dt 0 while the world is paused) */
  renderCutscene(alpha, dt) {
    const c = this.cutscene;
    // the bloom watchers live only while the ending runs (a debug reset that drops the scene drops them too)
    if (this.watchers && (!c || c.type !== 'ending')) this.clearWatchers();
    if (!c) return;
    if (c.type === 'scene' && c.track) this.trackActor(c);
    if (c.type === 'ending' && this.watchers) this.poseWatchers(c, alpha);
    if (c.type === 'place' && c.cur) {
      const cu = c.cur, K = TV.place, t = clamp(cu.t - (1 - clamp(alpha, 0, 1)) * STEP, 0, K.seedT);
      this.seedAt(cu, t, cu.mesh.position);
      cu.mesh.rotation.y = t * 8;
      cu.mesh.scale.setScalar(K.seedScale + (cu.s0 - K.seedScale) * Math.exp(-3 * t));
    } else if (c.type === 'ending' && c.shot) this.moveCrane(dt);
    else if (c.type === 'scene' && c.seed) {
      const t = clamp(c.seedT - (1 - clamp(alpha, 0, 1)) * STEP, 0, HO.seedT);
      this.handoverSeedAt(c, t, c.seed.position);
      c.seed.rotation.y = this.time * 1.2;
    }
    if (c.type === 'scene') { const back = (1 - clamp(alpha, 0, 1)) * STEP; this.poseSceneMove(c, back); this.sceneFx.pose(this.camera, back); }
  },
  updateCutscene(dt) {
    const c = this.cutscene;
    c.t += dt;
    if (c.type === 'place') {
      const A = c.A || anchors(this), P = A.ped, K = TV.place;
      if (!c.cur && c.t > K.gap) {
        const id = c.queue.shift();
        if (!id) {
          // done: hand control back facing the pedestal (TP blends out of its shot; FP already looks at it)
          const face = { x: P.x, y: P.y + P.top * 0.85, z: P.z };
          if (c.shot) this.view.clearShot(c.shot, { face, speed: 1 / (0.8 * 0.6) });
          else this.view.setLook(this.view.yaw, this.view.pitch);       // drop the locked look assist where it is
          this.cutscene = null;
          this.player.state = 'normal';
          this.events.emit(EV.CUTSCENE_END, { type: 'place' });
          const placed = progress.placed(this.S);
          this.save(true);
          if (placed >= 3) this.startEnding();
          else this.ui.say(['The Great Tree rustles happily and perks up a little!', (3 - placed) + ' more Starseed' + (3 - placed === 1 ? '' : 's') + ' to go.'], {});
          return;
        }
        const i = SEED_ORDER.indexOf(id);
        const mesh = meshWithOutline(seedBuilt(SEEDS[id].color), toonMat({ glow: true }), sharedOutline('char'));
        const from = this.seedLaunch(new THREE.Vector3());
        mesh.position.copy(from);
        const s0 = this.view.mode === 'fp' ? K.seedScale * 0.5 : 1;
        mesh.scale.setScalar(s0);
        this.scene.add(mesh);
        c.cur = { id, i, mesh, from, t: 0, s0 };
        sfx('seed');
      }
      if (c.cur) {
        // the flight runs on sim time; renderCutscene poses the mesh every render frame
        const cu = c.cur;
        cu.t += dt;
        const k = Math.min(1, cu.t / K.seedT), to = this.pedSeeds[cu.i].position;
        if (Math.random() < 0.6) { const q = this.seedAt(cu, cu.t, _v); this.fx.sparkle(q.x, q.y, q.z, SEEDS[cu.id].glow, 1, 0.2); }
        if (k >= 1) {
          this.scene.remove(cu.mesh);
          this.S.seeds[cu.id] = 2;
          this.pedSeeds[cu.i].visible = true;
          this.fx.burst(to.x, to.y, to.z, SEEDS[cu.id].glow, 22, 4);
          sfx('place');
          this.view.shake(K.shake, { x: to.x, z: to.z });
          this.ui.updateHud(this.S);
          c.cur = null;
          c.t = 0;
        }
      }
    } else if (c.type === 'ending') this.updateEnding(dt);
    else if (c.type === 'scene') this.updateScene(dt);
  },
  // ------------------------------------------------------------------ the Catchers' handover (S-005, a scene since S-034)
  /** play boss `b`'s handover scene (a Catcher's handover-<id>, js/content/scenes/home.js; any other def's
   *  handover.scene or the built handover-<short>, js/boss/rules.js) once it has sat down (fight.js onBossDefeated); `resume`: a Talk on a save with a beaten Catcher and no seed (mid-scene, or migrated from v2–v6)
   *  plays it from the two shot and its first line, whatever its `when` says → started (or queued) */
  startHandover(b, { resume = false } = {}) {
    const def = getScene(handoverSceneId(b.def || BOSS_DEFS[b.id] || { id: b.id }));
    if (!def || this.cutscene || this.player.state === 'dizzy') return false;
    return resume ? this.playScene(def.id, { force: true, at: firstLineAt(def) }) : this.playScene(def.id);
  },
  /** where the held-out seed is t s into its rise: from the Catcher's centre to seedOut m in front of it at seedH m */
  handoverSeedAt(c, t, out) {
    const b = c.b, k = Ease.outCubic(clamp(t / HO.seedT, 0, 1)), f = fwdXZ(b.facing), h = b.arena.h;
    const x0 = b.pos.x, y0 = h + b.height * 0.5, z0 = b.pos.z, x1 = b.pos.x + f.x * (b.r + HO.seedOut), z1 = b.pos.z + f.z * (b.r + HO.seedOut);
    return out.set(lerp(x0, x1, k), lerp(y0, h + HO.seedH, k), lerp(z0, z1, k));
  },
  // ------------------------------------------------------------------ the bloom watchers (S-006)
  /** the three Catchers as scene actors watching the bloom (story.md #I.5): their bodies (bossBody: the shipped GLB, else
   *  the procedural rig) at WATCH.scale, on the ground at their marks, facing the Tree → this.watchers */
  spawnWatchers(Tr) {
    this.clearWatchers();
    const W = this.world, out = [];
    for (const id of SEED_ORDER) {
      const m = WATCH.marks[id];
      if (!m) continue;
      const [x, z] = this.watchMark(m[0], m[1]), y = W.ground(x, z), yaw = yawOf(Tr.x - x, Tr.z - z);
      const body = bossBody(id, 'char'), root = new THREE.Group();
      root.rotation.order = 'YXZ';
      root.add(body.group);
      root.scale.setScalar(WATCH.scale);
      root.position.set(x, y, z);
      root.rotation.y = yaw;
      this.scene.add(root);
      out.push({ id, root, mats: body.mats, x, y, z, yaw, height: body.height * WATCH.scale });
    }
    this.watchers = out;
    return out;
  },
  /** the nearest walkable spot to (x0, z0), on a WATCH.step m grid out to WATCH.reach m, at least WATCH.clear m from every
   *  collider; none such: the walkable spot with the most room (else the mark itself) → [x, z] */
  watchMark(x0, z0) {
    const W = this.world, K = WATCH, n = Math.round(K.reach / K.step);
    let best = null, bd = Infinity, roomy = null, rd = -Infinity;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const dx = i * K.step, dz = j * K.step, d = Math.hypot(dx, dz);
      if (d > K.reach + 1e-9 || d >= bd) continue;
      const x = x0 + dx, z = z0 + dz;
      if (!W.walkable(x, z)) continue;
      const room = this.colliderRoom(x, z, K.clear);
      if (room >= K.clear) { best = [x, z]; bd = d; }
      else if (room > rd) { roomy = [x, z]; rd = room; }
    }
    return best || roomy || [x0, z0];
  },
  /** the distance from (x, z) to the nearest active collider's footprint, capped at r */
  colliderRoom(x, z, r) {
    const W = this.world;
    let m = r;
    for (const c of W.nearColliders(x, z, r, _near)) m = Math.min(m, W.colliderDist(c, x, z));
    return m;
  },
  /** render side: each watcher's bloom pose (watchPose) by the interpolated time since the bloom */
  poseWatchers(c, alpha) {
    const s = c.bloomT >= 0 ? c.t - (1 - clamp(alpha, 0, 1)) * STEP - c.bloomT : -1;
    for (const w of this.watchers) {
      watchPose(w.id, s, _pose);
      w.root.position.y = w.y + _pose.dy;
      w.root.rotation.x = _pose.tilt;
    }
  },
  /** take the watchers out of the scene and dispose their own materials (the geometry is the shared boss template's) */
  clearWatchers() {
    const ws = this.watchers;
    this.watchers = null;
    if (!ws) return;
    for (const w of ws) {
      this.scene.remove(w.root);
      for (const m of w.mats || []) m.dispose();
    }
  },
  startEnding() {
    const A = anchors(this), Tr = A.tree, E = TV.ending, view = this.view;
    const c = (this.cutscene = { type: 'ending', t: 0, stage: 0, shot: 0, lookShot: 0, crane: 0, bloomT: -1, A });
    this.player.state = 'frozen';
    this.spawnWatchers(Tr);
    this.events.emit(EV.CUTSCENE_START, { type: 'ending' });
    // 0 – lookT: from the eye, the view eases up the trunk to +35°
    const e = view.simEye(_v), d = Math.max(1.5, Math.hypot(Tr.x - e.x, Tr.z - e.z));
    view.faceTo(Tr.x, e.y + Math.tan(E.look * D2R) * d, Tr.z, { dur: E.lookT, lock: true, hold: 99 });
    // TP: the raw TP pose looking up sits on the grass behind Pip's hood; a short shot beside and above him looks up the
    // trunk instead (the crane then starts from it)
    const cine = view.feel && view.feel.cine;
    if (view.mode === 'tp' && cine) {
      const P = this.player.pos;
      let ux = Tr.x - P.x, uz = Tr.z - P.z;
      const l = Math.hypot(ux, uz) || 1;
      ux /= l; uz /= l;
      const from = new THREE.Vector3(P.x, P.y + 1.0, P.z), pos = new THREE.Vector3();
      cine.safe(from, _w.set(P.x - ux * E.tpBack - uz * E.tpSide, P.y + E.tpUp, P.z - uz * E.tpBack + ux * E.tpSide), pos);
      const dd = Math.max(1.5, Math.hypot(Tr.x - pos.x, Tr.z - pos.z));
      c.lookShot = view.setShot({ pos, look: new THREE.Vector3(Tr.x, pos.y + Math.tan(E.look * D2R) * dd, Tr.z), fov: cine.shotFov(E.tpFovH), speed: 1 / (0.6 * E.lookT), priority: 3 });
    }
    this.ui.showHud(false);
  },
  /** render side: the crane (a shot that started exactly at the camera) rises up and around the tree by render time */
  moveCrane(dt) {
    const c = this.cutscene, Tr = c.A.tree, E = TV.ending;
    c.crane = Math.min(1, c.crane + dt / E.craneT);
    const k = Ease.inOutSine(c.crane), p = _u;
    if (c.polar) {
      const q = c.polar, r = lerp(q.r0, q.r1, Ease.inOutCubic(c.crane)), a = q.a0 + (q.a1 - q.a0) * k, y = lerp(q.y0, q.y1, k);
      p.set(Tr.x + Math.sin(a) * r, y, Tr.z + Math.cos(a) * r);
    } else p.lerpVectors(c.from, c.to, k);
    // never through the ground or a roof: the crane only ever rises over what is under it
    p.y = Math.max(p.y, this.world.hAt(p.x, p.z) + 0.6);
    const look = _w.lerpVectors(c.look0, c.look1, Ease.inOutSine(clamp(c.crane * 1.25, 0, 1)));
    this.view.shots.move(c.shot, p, look, null, lerp(c.fov0, c.fov1, k));
  },
  updateEnding(dt) {
    const c = this.cutscene, A = c.A || (c.A = anchors(this)), Tr = A.tree, E = TV.ending, th = this.scenery.greatTree.height || Tr.height;
    if (c.stage === 0 && c.t > E.bloom) {
      c.stage = 1;
      c.bloomT = c.t;   // the watchers' poses start here (poseWatchers)
      this.scenery.setBloom(true);
      this.treeSeeds.forEach((g) => (g.visible = this.treeSeedsWanted()));
      sfx('bloom');
      music('ending');
      this.whiteFlash = 0.9;
      this.view.shake(0.53);
      for (let i = 0; i < 6; i++) this.fx.burst(Tr.x + rand(-th * 0.35, th * 0.35), Tr.y + rand(th * 0.55, th * 0.92), Tr.z + rand(-th * 0.35, th * 0.35), pick([0xffc2d9, 0xfff4a0, 0xffffff]), 20, 6);
      // petals fall through the eye too
      const e = this.view.simEye(_v), f = fwdXZ(this.view.yaw);
      this.fx.petals(e.x + f.x * 3, e.y + 3, e.z + f.z * 3, 3, 2.5);
    }
    if (c.stage >= 1) {
      this.fx.petals(Tr.x, Tr.y + th * 0.6, Tr.z, 3, th * 0.6);
      if (Math.random() < 0.5) this.fx.sparkle(Tr.x + rand(-th * 0.4, th * 0.4), Tr.y + rand(th * 0.45, th), Tr.z + rand(-th * 0.4, th * 0.4), pick([0xfff4a0, 0xffc2d9]), 1, 0.2);
    }
    // crane: the camera leaves the eye (a shot that starts exactly at the camera) and rises around the tree
    if (c.stage >= 1 && c.t > E.crane && !c.shot) {
      const cam = this.camera, view = this.view;
      c.from = cam.position.clone();
      c.look0 = _w.set(0, 0, -6).applyQuaternion(cam.quaternion).add(cam.position).clone();
      // the crane's end: W.shots.endingCrane (C6; W.shots.ending is the opening look-up from the ground, not where the
      // crane goes), else up and E.orbit° around to craneH·H at craneR·H. Either way it travels around the tree in polar
      // form (radius, bearing and height eased apart), so it rises over the plaza instead of cutting through the trunk
      const given = shotPose(A.shots.endingCrane);
      const r0 = Math.max(1, Math.hypot(c.from.x - Tr.x, c.from.z - Tr.z)), a0 = Math.atan2(c.from.x - Tr.x, c.from.z - Tr.z);
      const a1 = given ? a0 + angDiff(a0, Math.atan2(given.pos.x - Tr.x, given.pos.z - Tr.z)) : a0 + E.orbit * D2R;
      const r1 = given ? Math.max(1, Math.hypot(given.pos.x - Tr.x, given.pos.z - Tr.z)) : th * E.craneR, y1 = given ? given.pos.y : Tr.y + th * E.craneH;
      c.to = new THREE.Vector3(Tr.x + Math.sin(a1) * r1, y1, Tr.z + Math.cos(a1) * r1);
      c.look1 = given ? given.look : new THREE.Vector3(Tr.x, Tr.y + th * 0.62, Tr.z);
      c.polar = { r0, a0, y0: c.from.y, r1, a1, y1 };
      c.fov0 = cam.fov; c.fov1 = view.feel && view.feel.cine ? view.feel.cine.shotFov(E.craneFovH) : 50;
      c.shot = view.setShot({ pos: c.from, quat: cam.quaternion, fov: cam.fov, snapIn: true, priority: 3, speed: 2 });
      sfx('whoosh', { vol: 0.6 });                     // C8 name (silent until WP5 adds it)
      c.crane = 0;
    }
    // (the crane itself moves render-side: renderCutscene → moveCrane)
    if (c.stage === 1 && c.t > E.card) { c.stage = 2; this.ui.openEnding(); }
  },
  finishEnding() {
    const c = this.cutscene, A = anchors(this), Tr = A.tree, view = this.view, E = TV.ending;
    this.cutscene = null;
    this.player.state = 'normal';
    this.ui.showHud(true);
    this.S.ending = true;
    this.S.flags.bloom = true;   // story I.5: the bloom (S.flags, save v7)
    this.clearWatchers();        // the bloom watchers (S-006) go with the scene
    // the sitting Catchers (S-005) go: the shipped rematch nap takes over unchanged
    for (const id in this.bosses) { const b = this.bosses[id]; if (b.sat) { b.remove(); delete this.bosses[id]; } }
    this.spawnRematches(true);   // the guardians nap in their arenas again, for a friendly rematch (fight.js)
    this.events.emit(EV.CUTSCENE_END, { type: 'ending' });
    this.save(false);
    // the eyelids blink, and under them the camera is back in the eye at the altar, facing the tree a little upward
    const back = () => {
      if (c && (c.shot || c.lookShot)) view.shots.reset();
      const e = view.simEye(_v), yaw = yawOf(Tr.x - e.x, Tr.z - e.z);
      view.setLook(yaw, (view.mode === 'tp' ? E.pitchBack * 0.5 : E.pitchBack) * D2R);
      view.snap();
    };
    const cine = view.feel && view.feel.cine;
    if (cine) cine.lids.play([[1, 0.2, Ease.inOutSine]], () => { back(); cine.lids.blink(); });
    else { view.clearShot(c ? c.shot : undefined, { face: { x: Tr.x, y: this.player.pos.y + 3, z: Tr.z } }); }
  },
};

// ------------------------------------------------------------------ scene scripts (S-034)
/** the runtime's staging: the shot presets (two: `two` m behind Pip, `twoUp` m up, `twoSide` m to his right; over:
 *  `over` m behind the speaker, `overUp` m over its anchor; wide: `wide` m back toward Pip, `wideUp` m up; front: `front` m
 *  before the target toward Pip, `frontUp` m up; crane: `crane`
 *  m over the target) and their horizontal FOVs; actors walk at `walk` m/s; an enemy alive within `calmR` m, and `calmY` m up or down (S-090: not the one at the foot of a tower), keeps a
 *  scene waiting; {interact}, or on a touch screen a finger anywhere (its buttons are hidden), held `skipHold` s skips. That screen says so for
 *  the first `tip` s and `tipAgain` s after a touch that has nothing to read on with */
export const SC = { two: 2.4, twoUp: 1.4, twoSide: 0.55, over: 2.4, overUp: 0.4, wide: 14, wideUp: 6, front: 7, frontUp: 2.2, crane: 15, fovH: 56, wideFovH: 62, walk: 1.6, calmR: 24, calmY: 8, skipHold: HO.skipHold, tip: 5, tipAgain: 2.5, endOut: 0.4, endLook: 0.7 };
/** an `enter:w:` scene starts within r m of its anchor and dy m of its floor (S-090); the most a figure leans out to look down (rad) */
const ENTER = { r: 2, dy: 1.2 }, LEAN = 0.95;
/** the free camera (S-066): `lookout` is where a crane at the sky rises to, over the Great Tree's crown, by way of `over` (clear of its leaves). The
 *  horizontal field of view: `sky` on a far isle (narrow, so its windows are lights and not dots), `land` on a place of the island, `from` for a wide shot
 *  from a place of its own; at most `tall` on a portrait screen; a long turn opens it by up to `turn` on the way. A turn waits `lead` s, so the light
 *  it turns from goes out in the picture; with motion comfort it is a cut after `cut` s. `push`: how far a wide shot from its own place eases in (m). A
 *  camera farther than `far` m from Pip comes back to him behind a blink. A window goes out over `out` s. A sky:<card> anchor is `anchor` m off.
 *  `eye`: the field of view from a scene's `eye` (S-067: his own, there), and at most on a portrait screen. A wide shot that says `follow` goes with its actor: he is `under` degrees
 *  under the middle of the picture, and past `top` degrees up it goes out at the picture's top */
export const FLY = { lookout: [0, 32, 0], over: [0, 34, 17], sky: 27, land: 36, from: 40, eye: [80, 44], tall: 25, turn: 26, lead: 0.55, cut: 0.95, push: 1.5, far: 8, out: 0.8, anchor: 200, under: 5, top: 68 };
/** a wide shot of somebody much taller than Pip (Wenna): from behind him, `up` m over his feet and `side` m to his right, or halfway to the villager of the
 *  cast who stands (or is walking) within `near` m of him, back until `top` m over the target and his feet both fit over the dialogue box (the picture's
 *  lowest `box`; more where the box of the lines to come is taller, on a phone held sideways, and `foot` over that), `gap` clear of the top, and the two of
 *  them `margin` m clear of the sides */
const TALL = { over: 4, up: 1.7, side: 1.6, near: 6, top: 2.2, box: 0.27, foot: 0.015, gap: 0.05, margin: 0.9, d: [4, 20] };
/** the isles a sky.windows event names: a land, or near4 (js/sky-home.js) */
const NEAR4 = ['threemills', 'pinewhistle', 'archwater', 'duskwick'];
const isles = (name) => (name === 'near4' ? NEAR4 : [name]).map((l) => SKY_HOME.cards.find((c) => c.land === l)).filter(Boolean);
/** a sky:<card> anchor's card id, or null */
const skyRef = (ref) => (typeof ref === 'string' && ref.startsWith('sky:') ? ref.slice(4) : null);
const _qe = new THREE.Euler(0, 0, 0, 'YXZ'), _qt = new THREE.Quaternion();
const SCENES_MOD = { name: 'scenes' };   // the modError key for a scene's bad step or event

/** what a scene's `emit` steps can do: name → (game, step, c). Any `sfx.<id>` plays that sound (the 'sfx.*' row). The
 *  names are js/scenes.js SCENE_EVENT_NAMES (the content lint checks every emit against them) */
export const SCENE_EVENTS = {
  /** the item-get: 'seed:<id>' is S-005's Starseed item-get (interact.js giveSeed); a js/items.js id gives one of it
   *  and plays its beat (tool-run.js itemGetFor, S-035b; once per scene, whatever gave it) */
  item(game, step, c) {
    const id = step.id || '', m = /^seed:([a-z]+)$/.exec(id);
    if (m && SEEDS[m[1]]) { game.giveSeed(m[1]); return; }
    if (m || !itemDef(id)) throw new Error('scenes: no item-get for ' + id);
    giveItem(game.S, id);
    game.sceneBeats(c, [{ ev: 'ITEM_BEAT', id }]);
  },
  /** five dizzy stars circling over the anchor (story.md #I.2) */
  'fx.dizzyStars'(game, step, c) {
    const p = game.sceneAnchor(c, step.at || 'pip', _u);
    if (!p) return;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; game.fx.sparkle(p.x + Math.sin(a) * 0.45, p.y + 0.6, p.z + Math.cos(a) * 0.45, 0xfff4a0, 1, 0.02); }
  },
  'sfx.*'(game, step) { sfx(step.emit.slice(4)); },
  music(game, step) {
    if (Number.isFinite(step.layer)) musicLayer(step.layer);
    if (step.track) music(step.track);
  },
  /** `tIf` (S-067): [[condition, text id], …], what the first that holds says instead */
  toast(game, step) { const alt = (step.tIf || []).find(([when]) => test(game.S, when)); game.ui.toast(t(alt ? alt[1] : step.t)); },
  /** a scene actor: makeModel(model) at the anchor (an empty marker when the model is missing), gone at the scene's end. A Starkin (S-090,
   *  js/starkin.js: a look's id for a model) in `state`, looking at Pip. With `out` (m) he hovers beside the anchor, where Pip sees all of him and of
   *  the straight way up an actor.path will take him (js/scene-spot.js: decks hide who is on them), leaning over, his pool of light left on it. `out` may be an
   *  anchor: the very place where he hovers, upright. `face`: what he looks at instead of Pip */
  spawn(game, step, c) {
    const id = step.actor, at = game.sceneAnchor(c, step.at || 'pip', new THREE.Vector3());
    if (!id || !at) return;
    if (c.actors[id]) game.dropActor(c, id);
    const look = starkinLook(step.model);
    if (look) {
      const P = game.player.pos, W = game.world, own = typeof step.out === 'string' ? game.sceneAnchor(c, step.out, _w) : null, f = step.face ? game.sceneAnchor(c, step.face, _u) : P;
      if (!/^(w|xyz):/.test(step.at || '')) at.y = W.ground(at.x, at.z);
      let x = own ? own.x : at.x, z = own ? own.z : at.z, lean = 0, slant = null;
      if (step.out > 0) {
        const way = c.def.steps.map((s) => (s.emit === 'actor.path' && s.actor === id ? /^xyz:\+0,\+?(\d+(?:\.\d+)?),[+-]?0$/.exec(s.to) : null)).find(Boolean);
        ({ x, z, slant } = hoverSpot(W, game.view.simEye(_v), at, { out: step.out, up: way ? +way[1] : 0, h: look.h }));
        lean = clamp(Math.atan2(at.y - P.y, len2(P.x - x, P.z - z)), 0, LEAN);
      }
      const fig = game.addStarkin(step.model, { x, y: at.y, z, yaw: yawOf(f.x - x, f.z - z), state: step.state, lean, slant, pool: at });
      c.actors[id] = { fig, root: fig.root, mats: [], height: fig.h };
      return;
    }
    const f = step.face ? game.sceneAnchor(c, step.face, _u) : null, yaw = f ? yawOf(f.x - at.x, f.z - at.z) : 0;
    if (Object.hasOwn(NPC_LOOKS, step.model)) {   // S-068b: one of the folk, living as the villagers do (js/npcs.js), for the scene
      const n = new NPC({ id: step.model, key: 'npc_' + step.model, name: '', wander: 0 }, { x: at.x, z: at.z, rot: yaw });
      n.pose('idle');
      game.npcs.push(n);
      c.actors[id] = { npc: n, root: n.root, height: n.height };
      return;
    }
    const beast = Object.keys(BOSS_DEFS).find((k) => BOSS_DEFS[k].model === step.model);
    if (beast) {   // S-068b: a guardian, for once up on something (the anchor's own height)
      const b = bossBody(beast, 'char'), g = new THREE.Group();
      g.add(b.group); g.scale.setScalar(step.scale || 1); g.position.copy(at); g.rotation.y = yaw;
      game.scene.add(g);
      const twin = game.bosses[beast] || null;   // he himself, napping in his arena in the same view: there is one of him
      if (twin) twin.root.visible = false;
      c.actors[id] = { root: g, mats: b.mats, height: b.height * (step.scale || 1), twin };
      return;
    }
    const card = CARDS[step.model] ? game.sceneFx.card(step.model) : null;   // a painted one (S-066), on the water where there is no ground
    const m = !card && step.model ? makeModel(step.model) : null, root = card ? card.root : m ? m.group : new THREE.Group();
    root.position.set(at.x, card ? Math.max(0, game.world.ground(at.x, at.z)) : game.world.ground(at.x, at.z), at.z);
    game.scene.add(root);
    c.actors[id] = { root, mats: m ? m.materials : [], height: card ? card.height : m ? m.height : 1, card, y0: root.position.y, t: 0 };
  },
  /** a scene actor goes; a villager the scene put somewhere (warp) goes back */
  despawn(game, step, c) {
    if (step.actor && c.actors[step.actor]) { game.dropActor(c, step.actor); return; }
    const a = step.actor ? game.sceneActor(c, step.actor) : null;
    if (a && a.kind === 'npc') game.sceneGoesBack(c, a.o);
  },
  /** Nell's Jetty in the picture (S-068b, js/jetty-mod.js show): nothing of it, as on the evening she came home; as it was before the speech (a replay of either scene needs its own); and built */
  'jetty.none'(game, step, c) { c.jetty = true; if (game.jetty) game.jetty.show(''); },
  'jetty.old'(game, step, c) { c.jetty = true; if (game.jetty) game.jetty.show('old'); },
  'jetty.build'(game, step, c) { c.jetty = true; game.syncPost(); if (game.jetty) game.jetty.show('built'); },
  /** Wenna's face: awake is how the bloomed Tree looks (steps/M09-M12.md R18); any other state waits for its decals (ch12) */
  face(game, step) { if (step.state !== 'awake' && !SAID.has(step.state)) { SAID.add(step.state); if (G.debugOn) console.warn('[Starseed] no face yet for ' + step.who + ': ' + step.state); } },
  /** a quest step (S-036, quests-mod.js): routes through the validated setter (never clears) */
  quest(game, step) { const q = game.quests; if (step.step !== null && q && typeof q.set === 'function') q.set(step.id, step.step); },
  /** a dungeon entity opened for good (a boss handover's `open` reward, S-045): S.dungeons[<dungeon>].open[<id>] = true,
   *  the dungeon being step.dungeon or the loaded realm (the dungeon runtime, S-050, reads it) */
  open(game, step) {
    const S = game.S, id = step.id, d = step.dungeon || (game.world && game.world.realm) || 'home';
    if (!S || typeof id !== 'string' || !id) throw new Error('scenes: open needs an entity id');
    const D = (S.dungeons = S.dungeons || {}), x = (D[d] = D[d] || {});
    x.open = { ...(x.open || {}), [id]: true };
  },
};
// ---- S-066 (story.md#scene-format "Events"; steps/M09-M12.md S-066)
Object.assign(SCENE_EVENTS, {
  /** Pip to an anchor (the nearest spot he can stand on), facing another, as a cut; or a villager of the cast (S-068b), who stands there still until a pose or `despawn` */
  warp(game, step, c) {
    const pl = game.player, at = game.sceneAnchor(c, step.at, _v), f = game.sceneAnchor(c, step.face || step.at, _w), who = step.who === 'pip' ? null : game.sceneActor(c, step.who);
    if (!at || (step.who !== 'pip' && (!who || who.kind !== 'npc'))) throw new Error('scenes: warp needs pip or a villager, and an anchor');
    if (who) {
      const n = who.o;
      c.moved.set(n, { ...(c.moved.get(n) || { x: n.pos.x, z: n.pos.z, facing: n.facing }), cut: true });
      n.pos.set(at.x, game.world.ground(at.x, at.z), at.z); n.prev.copy(n.pos);
      if (f && len2(f.x - at.x, f.z - at.z) > 0.01) who.face(yawOf(f.x - at.x, f.z - at.z));
      n.pose('idle'); c.posed.add(n);
      return;
    }
    const p = walkableNear(game.world, at.x, at.z) || at, state = pl.state;
    pl.place(p.x, p.z, f && len2(f.x - p.x, f.z - p.z) > 0.01 ? yawOf(f.x - p.x, f.z - p.z) : pl.facing);
    pl.state = state;
    game.view.setLook(pl.facing, 0);
    if (!c.shot) game.view.snap();
    game.clock.resetPhase();
  },
  /** the speaker's name plate reads her name from here on (S-065: sceneSpeaker) */
  label(game, step, c) { if (step.who === 'wenna') c.named = true; },
  /** the isles' windows alight, whatever the save says of them (js/sky.js setWin) */
  'sky.windowsOn'(game, step, c) { for (const k of isles(step.isle)) { delete c.wins[k.key]; game.sky.setWin(k.key, 1); c.sky = true; } },
  /** an isle's windows go out over FLY.out s and stay out for the scene */
  'sky.windowsOut'(game, step, c) { for (const k of isles(step.isle)) { c.wins[k.key] = { t: 0, from: game.sky.winT[k.key] ?? 1 }; c.sky = true; } },
  /** a light flies from an isle's first window, or from a scene actor (S-090), to the sky isle */
  'sky.streak'(game, step, c) {
    const at = /^actor:/.test(step.from) ? game.sceneAnchor(c, step.from, _v) : null, e = game.camera.position, dx = at ? at.x - e.x : 0, dz = at ? at.z - e.z : 0;
    const from = at ? { az: Math.atan2(dx, dz), R: Math.hypot(dx, dz), y: at.y } : game.sky.cardAt(skyRef(step.from), true), to = game.sky.cardAt(skyRef(step.to));
    if (from && to) game.sceneFx.streak(from, to, !!step.bright, at ? STREAK.near : 1);
  },
  'fx.skyGlint'(game, step) { const at = game.sky.cardAt(skyRef(step.at)); if (at) game.sceneFx.glint(at); },
  /** a scene actor along the straight line to an anchor at s m/s; a Starkin flies it, in `dur` s and faster and faster if the step says so (S-090) */
  'actor.path'(game, step, c) {
    const actor = game.sceneActor(c, 'actor:' + step.actor), to = game.sceneAnchor(c, step.to, new THREE.Vector3());
    if (actor && to && actor.o.fig) { if (/^xyz:\+/.test(step.to)) to.add(actor.pos); actor.o.fig.fly(to, step); return; }
    if (actor && to) c.walks.push({ actor, to, s: step.s, done: false });
  },
  /** the root door swings open (js/world-mod.js rootDoorSet; the shot at it has shown it), and its light */
  'fx.rootDoorOpen'(game, step, c) { c.door = true; game.rootDoorSet({ show: true, open: 1 }); },
  light(game, step, c) { if (step.id !== 'rootDoor') throw new Error('scenes: no light ' + step.id); c.door = true; game.rootDoorSet({ light: step.on ? 1 : 0 }); },
  // ---- S-067 (story.md #ch7)
  /** Wenna's spark comes down the root behind the Lantern's chest, and her gold runs out along the one with the spiral (js/dungeon-roots.js) */
  'fx.sparkDown'(game, step, c) { c.roots = true; if (game.rootLight) game.rootLight('spark_root', 1.2); },
  'fx.rootGlow'(game, step, c) { c.roots = true; if (game.rootLight) game.rootLight('spiral_root', 2.5); },
  /** the keepsakes in the Hollow (js/shelves-mod.js show): not there yet (`on: false`), then each into its niche */
  'shelves.show'(game, step, c) { c.shelves = true; if (game.keepsakes) game.keepsakes(step.on !== false); },
  // ---- S-091b, the Lamp Round (js/lamps-mod.js): every stilt lamp burns up once, one after the other; every moth of the town opens her wings, the nearest to `at` first; the Long House's
  // round door is shut for the picture (`on: false`) and swings open
  'lamps.pulse'(game, step, c) { c.lamps = true; if (game.stiltLamps) game.stiltLamps.pulse(); },
  'moths.open'(game, step, c) { const at = game.sceneAnchor(c, step.at || 'pip', _v); if (game.stiltLamps && at) game.stiltLamps.spread(at); },
  'longhouse.open'(game, step, c) { c.lamps = true; if (game.stiltLamps) game.stiltLamps.door(step.on !== false); },
});
const SAID = new Set();
/** the handler of an emit name, or null */
export const sceneEvent = (name) => (isSceneEvent(name) ? SCENE_EVENTS[name] || (name.startsWith('sfx.') ? SCENE_EVENTS['sfx.*'] : null) : null) || null;

export const SceneMixin = {
  /** the scene runtime's start-up (Game constructor): the queue, the `event:<EV>` starts, a respawn drops the queue */
  setupScenes() {
    this.sceneQueue = [];
    this.autoSceneT = 0;
    this.view.addPoseMod((M, v, alpha, dt) => this.lookZoom(M, v, dt));
    this.sceneTod = null;   // the time of day a scene is played at (js/scenes.js sceneHour), over the clock's (game.js shownHour)
    this.sceneFx = new SceneFx(this.scene);
    const names = new Set();
    for (const s of allScenes()) { const m = /^event:(.+)$/.exec(s.start || ''); if (m) names.add(m[1]); }
    for (const n of names) if (EV[n]) this.events.on(EV[n], (p) => this.sceneTrigger('event:' + n, p));
    // a scene queued before Pip went dizzy belongs to where he was (a Catcher's sit): it never plays after the respawn
    this.events.on(EV.RESPAWN, () => { this.sceneQueue = []; });
  },
  /** the runtime atoms for a scene's `when` (cond.js ctx), with calm: no fight (a won one winding down is over), no boss
   *  intro, no modal, Pip on the ground and in control (not getting up from a bench), no enemy alive within SC.calmR m, no realm swap (a fade) */
  //  `ignoreMenu`: that menu counts as closed (replayCalm: the journal asks for the world behind it) · `shoo`: for a scene that sends the critters home, only one that is attacking counts
  sceneCtx({ ignoreMenu = null, shoo = false } = {}) {
    const pl = this.player, ui = this.ui, f = this.fight, S = this.S;
    const W = this.world, realm = (W && W.realm) || 'home';
    const ri = W && typeof W.regionAt === 'function' ? W.regionAt(pl.pos.x, pl.pos.z) : this.curRegion;
    const R = W && W.regions && W.regions[ri];
    // (S-066) in a town, one that gave up at its edge and cannot come in (charter decision 4) keeps no scene waiting
    // nor does one of a dungeon's wave whose room he is not in (S-052b homeRoom: it never leaves it)
    const town = !!R && (R.town === true || (realm === 'home' && R.id === 'village')), kept = (e) => !e.attacking && (e.homeRoom != null ? !!W.roomAt && W.roomAt(pl.pos.x, pl.pos.z) !== e.homeRoom : town && e.canGo(e.pos.x, e.pos.z) && !e.canGo(pl.pos.x, pl.pos.z));
    const near = this.enemies.some((e) => e.alive && !e.removed && (!shoo || e.attacking) && len2(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z) < SC.calmR && Math.abs(e.pos.y - pl.pos.y) < SC.calmY && !kept(e));
    const calm = !(f && f.phase !== 'won') && !ui.dlg && !ui.shop && !(ui.menu && ui.menu !== ignoreMenu) && pl.grounded !== false &&
      pl.state !== 'dizzy' && pl.state !== 'item' && pl.state !== 'frozen' && pl.state !== 'sled' && !pl.glide && !near && !this.trans && !this.cutscene;
    const region = (R && R.id) ?? (realm === 'home' ? ri : null);
    return { calm, realm, region, hour: S ? (S.tod || 0) * 24 : 12 };
  },
  /** a start fired (event:<EV name>): queue every scene with that start whose `when` holds (for BOSS_DEFEATED: ignore
   *  rematches, queue the defeated boss's configured handover.scene even if start: 'call', and match the defeated boss
   *  so another boss's unfinished handover never plays in this arena) */
  sceneTrigger(start, payload) {
    if (this.state !== 'play' || !this.S) return;
    if (start === 'event:BOSS_DEFEATED' && payload && payload.rematch) return;
    const ctx = { ...this.sceneCtx(), calm: true };
    const bossDef = start === 'event:BOSS_DEFEATED' && payload && payload.id ? BOSS_DEFS[payload.id] : null;
    const hid = bossDef && bossDef.handover ? handoverSceneId(bossDef) : null;
    if (hid) {
      const hdef = getScene(hid);
      if (hdef && !test(this.S, 'flag:handover:' + payload.id, ctx) && !sceneSeen(hdef, this.S) && test(this.S, hdef.when ?? null, ctx)) this.playScene(hdef.id);
    }
    for (const def of allScenes()) {
      if (def.start !== start || def.id === hid || def.chest) continue;   // (a chest's: openChest starts it)
      if (start === 'event:BOSS_DEFEATED' && payload && payload.id) {
        const bosses = Object.values(def.cast || {}).filter((v) => v.startsWith('boss:'));
        if (bosses.length && !bosses.includes('boss:' + payload.id)) continue;
      }
      if (test(this.S, def.when ?? null, ctx)) this.playScene(def.id);
    }
  },
  /** play scene `id`: queued (at most 2 waiting) until it can start, at once when it can. `replay`: from the journal,
   *  changing nothing; `force` (with `at`, the step to start from): a Catcher's Talk resuming its handover, whatever
   *  its `when` says → true when started or queued */
  playScene(id, { replay = false, at = 0, force = false } = {}) {
    const def = getScene(id);
    if (!def) return false;
    if (replay && (def.replay === false || NO_REPLAY.includes(id) || !this.sceneHere(def))) return false;
    const c = this.cutscene;
    if (c && c.type === 'scene' && c.id === id && !c.ended) return true;
    const Q = this.sceneQueue || (this.sceneQueue = []), q = Q.find((x) => x.id === id);
    if (q) { if (force) Object.assign(q, { force: true, at, replay: !!replay }); }
    else if (Q.length >= 2) return false;
    else Q.push({ id, replay: !!replay, at, force: !!force });
    this.pumpScenes(0);
    return true;
  },
  replayScene(id) { return this.playScene(id, { replay: true }); },
  /** is Pip where an `enter:` scene starts? enter:w:<anchor>: within its `r` m, on its floor (a stair may pass over it) · enter:room:<id>: in that room
   *  of the dungeon · enter:<realm>: anywhere in it (S-067) */
  sceneEntered(def) {
    const W = this.world, p = this.player.pos, where = def.start.slice(6);
    if (def.realm !== ((W && W.realm) || 'home')) return false;
    if (where.startsWith('room:')) { const R = W.dungeon && W.dungeon.rooms[W.roomAt(p.x, p.z)]; return !!R && R.id === where.slice(5); }
    if (!where.startsWith('w:')) return true;
    const at = this.sceneAnchor(null, where, _v);
    return !!at && len2(p.x - at.x, p.z - at.z) <= (def.r || ENTER.r) && Math.abs(p.y - at.y) < ENTER.dy;
  },
  /** is this where scene `def` can be watched again? Only in its own realm: whoever and whatever it shows is only there (the journal's Lore tab asks) */
  sceneHere(def) { return (def.realm || 'home') === ((this.world && this.world.realm) || 'home'); },
  /** could a replay start now, with the journal closed? (the runtime's replay gate is ctx.calm alone, and the open
   *  journal is a menu: it counts as closed here) */
  replayCalm() { return this.state === 'play' && !!this.S && this.sceneCtx({ ignoreMenu: 'journal' }).calm; },
  /** the scene that gives what is in chest c (its `chest`, S-067), when it has not played and its `when` holds, else null */
  chestScene(c) {
    const S = this.S, ctx = { ...this.sceneCtx(), calm: true };
    return allScenes().find((d) => d.chest === c.id && !test(S, 'flag:scene:' + d.id) && test(S, d.when ?? null, ctx)) || null;
  },
  /** the scene that stands in for a Talk with `npc` (start talk:<npc>, S-091): not played yet, and its `when` holds; else null */
  talkScene(npc) {
    const S = this.S, ctx = { ...this.sceneCtx(), calm: true };
    return allScenes().find((d) => d.start === 'talk:' + npc && this.sceneHere(d) && !test(S, 'flag:scene:' + d.id) && test(S, d.when ?? null, ctx)) || null;
  },
  /** it starts, now, whatever is about (nothing hurts Pip in a scene) → did it? */
  startNow(def) {
    if (this.cutscene || this.ui.dlg || this.trans || this.player.state === 'dizzy') return false;
    this.startScene(def);
    return true;
  },
  /** each fixed step with no cutscene running: start the first queued scene that can start (a queued scene whose `when`
   *  stopped holding is dropped); every 0.5 s, queue the `auto` scenes not seen yet whose `when` holds */
  pumpScenes(dt) {
    if (this.state !== 'play' || this.cutscene || !this.S) return;
    const S = this.S, Q = this.sceneQueue || (this.sceneQueue = []);
    for (const def of walkIns()) if (!test(S, 'flag:scene:' + def.id) && this.sceneEntered(def) && canStart(def, S, this.sceneCtx({ shoo: def.shoo }))) { this.startScene(def); return; }
    if ((this.autoSceneT -= dt) <= 0) {
      this.autoSceneT = 0.5;
      const ctx = this.sceneCtx();
      if (ctx.calm) for (const def of allScenes()) if (def.start === 'auto' && !test(S, 'flag:scene:' + def.id) && canStart(def, S, ctx)) this.playScene(def.id);
      if (this.cutscene) return;
    }
    if (!Q.length) return;
    const calm = this.sceneCtx(), ui = this.ui;
    for (let i = 0; i < Q.length; i++) {
      const q = Q[i], def = getScene(q.id), ctx = def && def.shoo && !q.replay ? this.sceneCtx({ shoo: true }) : calm;
      if (!def || (!q.force && !q.replay && !test(S, def.when ?? null, { ...ctx, calm: true }))) { Q.splice(i--, 1); continue; }
      const ok = q.force ? !ui.dlg && !ui.shop && !ui.menu && !this.trans && this.player.state !== 'dizzy' : q.replay ? ctx.calm : canStart(def, S, ctx);
      if (!ok) continue;
      Q.splice(i, 1);
      this.startScene(def, q);
      return;
    }
  },
  /** start scene `def` (queue entry q): Pip freezes; the view mode, Pip's spot and look are kept for the end */
  startScene(def, q = {}) {
    const pl = this.player, view = this.view;
    const run = new SceneRun(def, { replay: q.replay, at: q.at });
    if (whole(def)) this.save(true);   // all that came before it: until its end nothing more is saved (game.js save)
    const c = (this.cutscene = {
      type: 'scene', id: def.id, def, run, t: 0, shot: 0, move: null, mode: view.mode, looked: false,
      pip: { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z, facing: pl.facing, yaw: view.yaw, pitch: view.pitch },
      block: null, holdT: 0, actors: {}, posed: new Set(), walks: [], seed: null, seedT: 0, b: null, fade: null, fadeA: 0, faded: false,
      ended: false, whole: whole(def), hour: sceneHour(def, (this.S.tod || 0) * 24), wins: {}, sky: false, door: false, jetty: false, eye: null, moved: new Map(), hid: [], named: false, tipT: SC.tip,
    });
    this.input.dropFingers();                 // (a thumb still on the stick as he walks into it does not skip it)
    pl.state = 'frozen'; pl.vel.set(0, 0); pl.autoMove = null; pl.endSwing();
    if (c.run.replay && !staged(def)) this.replaySpot(c);   // (a staged one puts him in his place itself)
    this.ui.sceneUp(true, filmed(def));   // its first frame is a clean picture already
    this.input.setTouchMode('play');      // ... the stick and the touch buttons too (`cinema` from here on, js/touch.js; the frame asks before its steps run)
    this.skipScene = def.skippable ? () => this.skipCurrentScene() : null;
    this.events.emit(EV.CUTSCENE_START, { type: 'scene', id: def.id });
    this.advanceScene(c, 0);
    return c;
  },
  /** a replay of a scene that starts where Pip steps (enter:w:): he is put there for it, wherever in the land he is (endScene puts him back, and a
   *  save in the meantime has him where he stood: game.saveData) */
  replaySpot(c) {
    const pl = this.player, at = /^enter:w:/.test(c.def.start) ? this.sceneAnchor(null, c.def.start.slice(6), _v) : null;
    if (!at) return;
    c.put = true;
    pl.pos.copy(at); pl.prev.copy(at); pl._sim.copy(at);
    this.view.snap();
  },
  /** one fixed step of the running scene (updateCutscene) */
  updateScene(dt) {
    const c = this.cutscene;   // (c.t is advanced by updateCutscene)
    if (c.ended) return;
    // a sat Catcher in the cast turns (slowly) to face Pip while it talks (its own update rests while it is sat); replay leaves it alone
    if (!c.run.replay) for (const ref of Object.values(c.def.cast || {})) {
      const b = /^boss:/.test(ref) ? this.bosses[ref.slice(5)] : null;
      if (b && b.sat) { b.prevFacing = b.facing; b.facing = dampAngle(b.facing, yawOf(this.player.pos.x - b.pos.x, this.player.pos.z - b.pos.z), 3, dt); }
    }
    // {interact} held for SC.skipHold s skips the scene (a press still reads the lines); a ring fills while it is held.
    // A finger held still anywhere does the same: the touch buttons are not there in a scene (touch.js). An item-get the scene has opened is read, not
    // held away: the hold counts from its end
    if (c.def.skippable) {
      const finger = this.input.fingerHeld(), touch = this.input.touchVisible && this.input.lastDevice === 'touch';
      c.holdT = (this.input.held('interact') || finger) && this.player.state !== 'item' ? c.holdT + dt : 0;
      c.tipT = finger && !this.ui.dlg ? Math.max(c.tipT, SC.tipAgain) : c.tipT - dt;
      this.skipRing(c.holdT / SC.skipHold, touch && c.tipT > 0);
      if (c.holdT >= SC.skipHold) { this.skipCurrentScene(); return; }
    }
    this.tickScene(c, dt);
    this.advanceScene(c, dt);
  },
  /** the moving parts: the held-out seed's rise, actors walking, a crane or orbit shot, a fade */
  tickScene(c, dt) {
    if (c.seed) {
      c.seedT += dt;
      if (Math.random() < 0.5) { const q = this.handoverSeedAt(c, c.seedT, _v); this.fx.sparkle(q.x, q.y, q.z, SEEDS[c.b.id].glow, 1, 0.2); }
    }
    for (const w of c.walks) {
      if (w.done) continue;
      const p = w.actor.pos, dx = w.to.x - p.x, dz = w.to.z - p.z, d = Math.hypot(dx, dz), s = (w.s || SC.walk) * dt, o = w.actor.o;
      if (w.actor.prev) w.actor.prev.copy(p);
      w.actor.face(yawOf(dx, dz));
      if (d <= s) {
        p.x = w.to.x; p.z = w.to.z; w.done = true;
        if (w.face) w.actor.face(yawOf(w.face.x - p.x, w.face.z - p.z));
        if (w.actor.kind === 'npc' && o.scenePose === 'walk') o.pose('idle');   // there: he stands
      } else { p.x += (dx / d) * s; p.z += (dz / d) * s; }
      if (w.actor.kind === 'npc') p.y = this.world.ground(p.x, p.z);
    }
    for (const a of Object.values(c.actors)) if (a.card) { a.t += dt; a.root.position.y = a.y0 + a.card.K.bob * Math.sin((a.t / a.card.K.period) * TAU); }
    for (const [key, w] of Object.entries(c.wins)) {
      this.sky.setWin(key, w.from * (1 - smoothstep(0, FLY.out, (w.t += dt))));
      if (w.t >= FLY.out) delete c.wins[key];
    }
    this.sceneFx.tick(dt);
    if (c.move) { c.move.t += dt; this.poseSceneMove(c); if (c.move.t >= c.move.dur && !c.move.follow) c.move = null; }
    const f = c.fade;
    if (f) {
      f.t += dt;
      c.fadeA = lerp(f.from, f.to, clamp(f.t / Math.max(0.01, f.dur), 0, 1));
      this.ui.setFade(c.fadeA);
      if (f.t >= f.dur && f.to === 1) this.sceneDark(c);
      if (f.t >= f.dur) { c.fade = null; if (f.to === 0) this.ui.fadeEl.style.background = ''; }
    }
  },
  /** the moving shot where it is `back` s before the last step: a crane, an orbit, or the free camera (sceneFly) */
  poseSceneMove(c, back = 0) {
    const m = c.move;
    if (!m || !c.shot) return;
    const t = Math.max(0, m.t - back), shots = this.view.shots;
    if (m.kind === 'fly') {
      const u = clamp((t - m.lead) / Math.max(0.05, m.dur - m.lead), 0, 1), k = m.cut ? +(t >= Math.min(FLY.cut, m.dur)) : Ease.inOutSine(u), q = 1 - k;
      if (m.over) _w.set(0, 0, 0).addScaledVector(m.p0, q * q).addScaledVector(m.over, 2 * q * k).addScaledVector(m.p1, k * k);
      else _w.lerpVectors(m.p0, m.p1, k);
      if (m.follow) this.aimAtActor(c, m, _w, back);
      shots.move(c.shot, _w, null, _qt.setFromEuler(_qe.set(lerp(m.r0, m.r1, k), m.y0 + m.dy * k + Math.PI, 0)), lerp(m.f0, m.f1, k) + m.wide * Math.sin(Math.PI * k));
      return;
    }
    const k = Ease.inOutSine(clamp(t / Math.max(0.05, m.dur), 0, 1));
    if (m.kind === 'crane') _w.lerpVectors(m.a, m.b, k);
    else { const a = m.a0 + (m.a1 - m.a0) * k; _w.set(m.at.x + Math.sin(a) * m.r, m.y, m.at.z + Math.cos(a) * m.r); }
    shots.move(c.shot, _w, m.at);
  },
  /** the free camera at `eye` turned to the actor its shot follows (FLY.under, FLY.top), where that is `back` s before the last step; once the actor is gone it stays as it was */
  aimAtActor(c, m, eye, back = 0) {
    const a = c.actors[m.follow], f = a && a.fig;
    if (!a) return;
    if (f) _u.lerpVectors(f.pos, f.prev, back / STEP); else _u.copy(a.root.position);   // (its own place: not as it bobs)
    const dx = _u.x - eye.x, dz = _u.z - eye.z;
    m.y0 = yawOf(dx, dz); m.dy = 0;
    m.r0 = m.r1 = Math.min(Math.atan2(_u.y + a.height * 0.7 - eye.y, Math.hypot(dx, dz)) + FLY.under * D2R, FLY.top * D2R);
  },
  /** the picture is black (a fade out has ended): what may change unseen does. The evening comes (js/scenes.js sceneHour), and what the root door's
   *  shot would stop the picture for is worked out here */
  sceneDark(c) {
    if (c.hour !== null) this.sceneTod = c.hour / 24;
    if (c.def.steps.some((s) => s.at === 'w:rootDoor')) this.rootDoorSet({ ready: true });
    if (c.def.shoo) this.sceneShoo(c);
  },
  /** the critters go home while it is dark, and what they threw with them; a replay, which changes nothing, only leaves them out of the picture (S-068b) */
  sceneShoo(c) {
    for (const e of this.enemies) {
      if (e.minion || e.homeRoom != null || e.removed) continue;
      if (!c.run.replay) { e.remove(); e.removed = true; } else if (e.root.visible) { e.root.visible = false; c.hid.push(e.root); }
    }
    if (!c.run.replay) for (const p of this.projectiles) if (p.alive) p.pop(false);
  },
  /** run steps until one blocks (go: true never does), or end the scene after its last */
  advanceScene(c, dt) {
    if (c.block && !this.sceneBlockDone(c, c.block, dt)) return;
    c.block = null;
    for (let n = 0; n < 256; n++) {
      if (this.cutscene !== c || c.ended) return;
      const step = c.run.next();
      if (!step) { this.endScene(c); return; }
      const block = this.sceneStep(c, step);
      if (block && (blocks(step) || (block.kind === 'say' && !block.opened))) { c.block = block; return; }
    }
  },
  /** has blocking step `b` finished? (a line waiting for a free dialogue box opens here) */
  sceneBlockDone(c, b, dt) {
    if (b.kind === 'wait') return (b.t -= dt) <= 0;
    if (b.kind === 'move') return b.walk.done;
    if (b.kind === 'say') {
      if (!b.opened) { if (this.ui.dlg) return false; this.openSceneSay(c, b); return b.go; }
      if (b.go) return true;
      if (b.t != null && (b.t -= dt) <= 0) { if (this.ui.dlg === b.dlg) this.ui.closeDialogue(); return true; }
      return b.done;
    }
    return true;
  },
  /** run one step → what it blocks on ({ kind: 'wait' | 'say' | 'move' }) or null */
  sceneStep(c, step) {
    const kind = stepKind(step);
    if (kind === 'shot') { const d = this.sceneShot(c, step); return d > 0 ? { kind: 'wait', t: d } : null; }
    if (kind === 'say') {
      // lines one speaker says in a row (same frame, each waiting for a confirm) share one box, a page each
      const steps = [step];
      while (typeof step.wait !== 'number' && !step.go && steps.length < MAX_RUN) {
        const nx = c.run.peek();
        if (!nx || stepKind(nx) !== 'say' || nx.say !== step.say || (nx.frame || 'default') !== (step.frame || 'default') || typeof nx.wait === 'number' || nx.go) break;
        steps.push(c.run.next());
      }
      const b = { kind: 'say', steps, opened: false, done: false, go: !!step.go, t: typeof step.wait === 'number' ? step.wait : null, dlg: null };
      if (!this.ui.dlg) this.openSceneSay(c, b);
      return b;
    }
    if (kind === 'wait') return { kind: 'wait', t: Math.max(0, +step.wait || 0) };
    if (kind === 'flag') { this.sceneBeats(c, apply(this.S, c.run.effects(step, this.S))); return null; }
    if (kind === 'emit') { this.sceneEmit(c, step); return null; }
    if (kind === 'fade') return this.sceneFade(c, step);
    if (kind === 'pose') return this.scenePose(c, step);
    this.modError(SCENES_MOD, 'step', new Error('scenes: ' + c.id + ' has a step of no known kind'));
    return null;
  },
  /** open a say block's box: its lines through t(), the speaker's name and portrait, its frame */
  openSceneSay(c, b) {
    const s0 = b.steps[0];
    this.ui.say(b.steps.map((s) => t(s.t)), { ...this.sceneSpeaker(c, s0.say), frame: s0.frame, onDone: () => { b.done = true; } });
    b.dlg = this.ui.dlg;
    b.opened = true;
  },
  /** a speaker id (a cast id, an anchor, or 'card') → { name, portrait }. Wenna's name plate (S-065) reads "The Great Tree"
   *  until she is awake or the scene has named her (c.named: I.6's `label` event, S-066; a scene with that event in it goes by it alone, so I.6
   *  replayed reads as it did) */
  sceneSpeaker(c, who) {
    if (who === 'wenna') return { name: wennaName(c.def.steps.some((s) => s.emit === 'label' && s.who === who) ? null : this.S, c.named) };
    const ref = c.def.cast && Object.hasOwn(c.def.cast, who) ? c.def.cast[who] : who;
    const m = /^(boss|npc):(.+)$/.exec(ref || '');
    if (m && m[1] === 'boss' && BOSSES[m[2]]) return { name: BOSSES[m[2]].name, portrait: BOSSES[m[2]].key };
    if (m && m[1] === 'boss' && Object.hasOwn(BOSS_DEFS, m[2])) return { name: BOSS_DEFS[m[2]].name, portrait: BOSS_DEFS[m[2]].portrait || BOSS_DEFS[m[2]].model };
    const n = m && m[1] === 'npc' ? personOf(m[2]) : null;
    return n ? { name: n.name, portrait: n.portrait || n.key } : {};
  },
  /** an emit step: SCENE_EVENTS[name](game, step, c). An unknown name is a modError (the content lint catches it first) */
  sceneEmit(c, step) {
    const fn = sceneEvent(step.emit);
    if (!fn) { this.modError(SCENES_MOD, 'emit', new Error('scenes: unknown event ' + step.emit + ' in ' + c.id)); return; }
    try { fn(this, step, c); } catch (e) { this.modError(SCENES_MOD, 'emit', e); }
  },
  /** where anchor `ref` (or cast id) is → out (a THREE.Vector3), or null */
  sceneAnchor(c, ref, out = new THREE.Vector3()) {
    if (c && c.def.cast && Object.hasOwn(c.def.cast, ref)) ref = c.def.cast[ref];
    const pl = this.player, W = this.world;
    if (ref === 'pip') return out.set(pl.pos.x, pl.pos.y + 0.9, pl.pos.z);
    if (ref === 'pip.head') return this.view.simEye(out);
    const i = typeof ref === 'string' ? ref.indexOf(':') : -1;
    if (i < 0) return null;
    const kind = ref.slice(0, i), id = ref.slice(i + 1);
    if (kind === 'boss') {
      const b = this.bosses[id], a = this.arenaOf(id);
      if (b) return out.set(b.pos.x, b.arena.h + b.height * 0.55, b.pos.z);
      return a ? out.set(a.x, a.h + 1.5, a.z) : null;
    }
    if (kind === 'npc') { const n = this.npcs.find((x) => x.id === id); return n ? out.set(n.pos.x, n.pos.y + n.height * 0.8, n.pos.z) : null; }
    if (kind === 'actor') { const a = c && c.actors[id]; return a && a.fig ? a.fig.chest(out) : a ? out.set(a.root.position.x, a.root.position.y + a.height * 0.6, a.root.position.z) : null; }
    // a tile of the dungeon's or the house's map (as its data counts them), `h` m over its floor (S-067)
    if (kind === 'tile') {
      const [col, row, h = 0] = id.split(',').map(Number), x = col * TILE + TILE / 2 + MARGIN - W.half, z = row * TILE + TILE / 2 + MARGIN - W.half;
      return W.dungeon ? out.set(x, W.hAt(x, z) + h, z) : null;
    }
    if (kind === 'xyz') { const v = id.split(',').map(Number); return v.length === 3 && v.every(Number.isFinite) ? out.set(v[0], v[1], v[2]) : null; }
    if (kind === 'w') {
      const A = anchors(this);
      if (id === 'pedestal') return out.set(A.ped.x, A.ped.y + A.ped.top, A.ped.z);
      if (id === 'greatTree') return out.set(A.tree.x, A.tree.y, A.tree.z);
      if (id === 'greatTree.face') return out.set(A.tree.x, A.tree.y + 7.5, A.tree.z);
      if (id === 'greatTree.crown') return out.set(A.tree.x, A.tree.y + 15, A.tree.z);
      // landmark:<its id, or its model's name: lighthouse, windmill>: two thirds up
      if (id.startsWith('landmark:')) { const n = id.slice(9), l = (W.landmarks || []).find((q) => q.id === n || (q.prop && q.prop.type === 'lm_' + n)); return l ? out.set(l.x, l.y + l.height * 0.66, l.z) : null; }
      const o = id.startsWith('site:') ? (W.sites || {})[id.slice(5)] : id.split('.').reduce((v, k) => (v && typeof v === 'object' ? v[k] : undefined), W);
      if (o && Number.isFinite(o.x) && Number.isFinite(o.z)) return out.set(o.x, Number.isFinite(o.y) ? o.y : W.ground(o.x, o.z), o.z);
    }
    // a painted card of the sky: FLY.anchor m from the camera toward its middle (as seen from where the scene's camera is going)
    if (kind === 'sky') { const p = this.sky.cardAt(id), e = c && c.eye ? c.eye : this.camera.position; return p ? skyDir(p, e, out).multiplyScalar(FLY.anchor).add(e) : null; }
    return null;
  },
  /** a pose step's actor (a cast id or an anchor) → { kind, o, pos, prev, face(yaw) } or null */
  sceneActor(c, who) {
    const ref = c.def.cast && Object.hasOwn(c.def.cast, who) ? c.def.cast[who] : who;
    const m = /^(boss|npc|actor):(.+)$/.exec(ref || '');
    if (!m) return null;
    if (m[1] === 'boss') { const b = this.bosses[m[2]]; return b ? { kind: 'boss', o: b, pos: b.pos, prev: b.prev, face: (y) => { b.prevFacing = b.facing = y; } } : null; }
    if (m[1] === 'npc') { const n = this.npcs.find((x) => x.id === m[2]); return n ? { kind: 'npc', o: n, pos: n.pos, prev: n.prev, face: (y) => { n.prevFacing = n.facing = y; } } : null; }
    const a = c.actors[m[2]];
    if (a && a.fig) return { kind: 'actor', o: a, pos: a.fig.pos, prev: a.fig.prev, face: (y) => { a.fig.yaw = y; } };
    if (a && a.npc) return { kind: 'npc', o: a.npc, pos: a.npc.pos, prev: a.npc.prev, face: (y) => { a.npc.prevFacing = a.npc.facing = y; } };
    return a ? { kind: 'actor', o: a, pos: a.root.position, prev: null, face: (y) => { if (!a.card) a.root.rotation.y = y; } } : null;   // (a painted card always turns to the camera)
  },
  /** a pose step: the actor's anim (an NPC's pose(anim), a Catcher's sit / holdOut), `face` turns it, `move` walks it
   *  straight to the anchor at SC.walk m/s (blocks until it arrives) */
  scenePose(c, step) {
    const actor = this.sceneActor(c, step.pose);
    if (!actor) return null;
    if (step.anim) {
      if (actor.kind === 'boss') this.bossPose(c, actor.o, step.anim);
      else if (actor.kind === 'npc' && typeof actor.o.pose === 'function') { actor.o.pose(step.anim); c.posed.add(actor.o); }
      else if (actor.o.fig) actor.o.fig.pose(step.anim);
    }
    const face = step.face ? this.sceneAnchor(c, step.face, new THREE.Vector3()) : null;
    if (face) actor.face(yawOf(face.x - actor.pos.x, face.z - actor.pos.z));
    if (step.move) {
      const to = this.sceneAnchor(c, step.move, new THREE.Vector3());
      if (actor.kind === 'npc' && !c.moved.has(actor.o)) c.moved.set(actor.o, { x: actor.pos.x, z: actor.pos.z, facing: actor.o.facing });   // (clearSceneParts)
      if (to) { const walk = { actor, to, face, done: false }; c.walks.push(walk); return { kind: 'move', walk }; }
    }
    return null;
  },
  /** a Catcher's poses (S-005): `sitDizzy` / `sit` is its own sit (bosses.js updateSitting, played before BOSS_DEFEATED:
   *  a sat Catcher stays sat); `holdOut` raises its Starseed out of it and holds it out to Pip (posed in renderCutscene).
   *  S-061a: any other boss keeps the pose's name in `anim`, for its module's own pose() */
  bossPose(c, b, anim) {
    b.anim = anim;
    if (anim !== 'holdOut' || !SEEDS[b.id]) return;
    if (c.seed) this.scene.remove(c.seed);
    const mesh = meshWithOutline(seedBuilt(SEEDS[b.id].color), toonMat({ glow: true }), sharedOutline('char'));
    c.b = b; c.seedT = 0;
    this.handoverSeedAt(c, 0, mesh.position);
    this.scene.add(mesh);
    c.seed = mesh;
  },
  /** a shot step → how long it blocks (s): its preset framed on `at` (and Pip), blended in over `dur` s */
  sceneShot(c, step) {
    const view = this.view, preset = step.shot, dur = Math.max(0, +step.dur || 0), cine = view.feel && view.feel.cine;
    c.move = null;
    if (preset === 'hold') return 0;
    c.stage = null;
    if (preset === 'pov') { this.sceneClearShot(c, dur); return dur; }
    if (step.at === 'w:rootDoor') { c.door = true; this.rootDoorSet({ show: true }); }   // there for the picture, whatever the save says
    if (skyRef(step.at) || (step.from && (preset === 'look' || preset === 'wide'))) return this.sceneFly(c, step, dur);
    if (preset === 'look' && c.run.replay && c.def.eye) {
      // watched again from another room, his eye is where he stood the first time (S-067: the scene's `eye`)
      const q = this.sceneAnchor(c, step.at || 'pip', _w);
      if (q && this.sceneApart(c, q)) { c.stage = { x: q.x, z: q.z }; c.apart = true; return this.sceneFly(c, { ...step, from: c.def.eye, fov: step.fov ?? FLY.eye[0], tall: step.tall ?? FLY.eye[1] }, dur, !c.shot); }
    }
    if (preset === 'look') {
      // from Pip's eye, the body hidden: first person (a TP view comes back at the end)
      if (c.shot) { view.clearShot(c.shot, { speed: shotOut(dur) }); c.shot = 0; }
      if (view.mode === 'tp') view.setMode('fp');
      c.looked = true;
      const a = this.sceneAnchor(c, step.at || 'pip', _w), moving = /^actor:/.test(step.at || '');
      c.fov = moving && step.fov > 0 ? step.fov : 0;
      if (moving && c.track === step.at && view.assist) return dur;   // he is being followed already
      if (a) view.faceTo(a.x, a.y, a.z, { dur: Math.max(0.05, dur), lock: true, hold: 99, max: moving ? Math.PI / 2 : undefined });
      c.track = a && moving ? step.at : null;
      return dur;
    }
    const at = this.sceneAnchor(c, step.at || 'pip', new THREE.Vector3());
    if (!at) return 0;
    const cam = this.camera.position;
    let P = this.player.pos;
    let ux = P.x - at.x, uz = P.z - at.z;
    const l = Math.hypot(ux, uz) || 1;
    ux /= l; uz /= l;                      // from the target toward Pip
    // replay from afar (e.g. the journal in the village, or in another room): stage the shot in front of the target without
    // moving Pip; a thing by itself (a door) is seen from the main speaker's side, as it was the first time
    if (c.run.replay) c.stage = { x: at.x, z: at.z };   // (js/dungeon-mod.js: the darkness is the room's on the picture)
    if (c.run.replay && !staged(c.def) && (l > 10 || this.sceneApart(c, at))) {   // (a staged scene has put him in his place, S-066)
      const a = this.sceneActor(c, step.at), who = a ? null : this.sceneActor(c, Object.keys(c.def.cast || {})[0]);
      if (a && a.o && Number.isFinite(a.o.facing)) { const f = fwdXZ(a.o.facing); ux = f.x; uz = f.z; }
      else if (who) { const dx = who.pos.x - at.x, dz = who.pos.z - at.z, d = Math.hypot(dx, dz); if (d > 0.5) { ux = dx / d; uz = dz / d; } }
      const sx = at.x + ux * 5, sz = at.z + uz * 5;
      P = _v.set(sx, this.world.ground(sx, sz), sz);
    }
    let pos, look = at, from = null, cutTo = false;
    if (preset === 'two') {
      pos = new THREE.Vector3(P.x + ux * SC.two - uz * SC.twoSide, P.y + SC.twoUp, P.z + uz * SC.two + ux * SC.twoSide);
      from = new THREE.Vector3(P.x, P.y + SC.twoUp, P.z);
    } else if (preset === 'over') {
      pos = new THREE.Vector3(at.x - ux * SC.over + uz * SC.twoSide, at.y + SC.overUp, at.z - uz * SC.over - ux * SC.twoSide);
      look = new THREE.Vector3(P.x, P.y + 0.9, P.z);
      from = at.clone();
    } else if (preset === 'wide' && at.y - P.y > TALL.over) {
      const fov = cine ? cine.shotFov(SC.wideFovH) : 50, tv = Math.tan((fov * D2R) / 2), K = TALL, rx = uz, rz = -ux;
      const by = Object.keys(c.def.cast || {}).map((id) => this.sceneActor(c, id)).filter((a) => a && a.kind === 'npc').map((a) => (c.walks.find((w) => !w.done && w.actor.o === a.o) || { to: a.pos }).to)
        .map((p) => (p.x - P.x) * rx + (p.z - P.z) * rz).find((s) => Math.abs(s) < K.near), side = by === undefined ? K.side : by / 2;
      const th = tv * this.camera.aspect, span = by === undefined ? 0 : Math.abs(by) / 2 + K.margin;
      const rest = c.run.rest(), end = rest.findIndex((s) => stepKind(s) === 'shot'), lines = (end < 0 ? rest : rest.slice(0, end)).filter((s) => s.say).map((s) => t(s.t));
      const box = Math.max(K.box, lines.length ? this.ui.dlgShare(lines) + K.foot : 0);
      let d = Math.max(K.d[0], span / th), r = 0;
      for (; d < K.d[1]; d += 0.5) {
        const top = Math.atan2(at.y + K.top - P.y - K.up, l + d), foot = Math.atan2(-K.up, d);
        r = top - Math.atan(tv * (1 - 2 * K.gap));                     // the pitch with its top at the top
        if (foot >= r - Math.atan(tv * (1 - 2 * box))) break;          // his feet over the box
      }
      pos = new THREE.Vector3(P.x + ux * d + rx * side, P.y + K.up, P.z + uz * d + rz * side);
      from = new THREE.Vector3(P.x, P.y + K.up, P.z);
      const q = Math.hypot(at.x - pos.x, at.z - pos.z);
      look = new THREE.Vector3(at.x, pos.y + Math.tan(r) * q, at.z);
    } else if (preset === 'wide') {
      pos = new THREE.Vector3(at.x + ux * SC.wide, P.y + SC.wideUp, at.z + uz * SC.wide);
      look = new THREE.Vector3((at.x + P.x) / 2, (at.y + P.y + 0.9) / 2, (at.z + P.z) / 2);   // both in frame
      from = at.clone();
    } else if (preset === 'front') {
      // a thing by itself (S-061a: the door a boss opens), however far off Pip stands
      const y = this.world.ground(at.x + ux * 1.5, at.z + uz * 1.5);
      pos = new THREE.Vector3(at.x + ux * SC.front, y + SC.frontUp, at.z + uz * SC.front);
      look = new THREE.Vector3(at.x, Math.max(at.y, y + 1.3), at.z);
      from = new THREE.Vector3(at.x + ux * 1.5, y + 1.6, at.z + uz * 1.5);
    } else if (preset === 'crane') {
      const a = step.from ? this.sceneAnchor(c, step.from, new THREE.Vector3()) : cam.clone();
      if (!a) return 0;
      // up over the target (a quarter of the way in from where it starts, so it never looks straight down)
      const own = step.to ? this.sceneAnchor(c, step.to, new THREE.Vector3()) : null;   // (S-091b: from a place of its own to another; a cut there, and with motion comfort it is there at once)
      const b = own || new THREE.Vector3(at.x + (a.x - at.x) * 0.25, at.y + SC.crane, at.z + (a.z - at.z) * 0.25);
      if (own) { c.eye = b; cutTo = true; if (this.settings.get('reduceMotion')) a.copy(b); }
      pos = a.clone();
      c.move = { kind: 'crane', t: 0, dur, a, b, at };
    } else if (preset === 'orbit') {
      const r = Math.max(1, Math.hypot(cam.x - at.x, cam.z - at.z)), a0 = Math.atan2(cam.x - at.x, cam.z - at.z);
      pos = cam.clone();
      c.move = { kind: 'orbit', t: 0, dur, at, r, a0, a1: a0 + (Number.isFinite(step.deg) ? step.deg : 90) * D2R, y: cam.y };
    } else return 0;
    if (from && cine && cine.safe) cine.safe(from, pos.clone(), pos);   // never through a tree, a rock or the vine wall
    const fovH = Number.isFinite(step.fov) ? step.fov : preset === 'wide' ? SC.wideFovH : SC.fovH;
    c.shot = view.setShot({ pos, look, fov: cine ? cine.shotFov(fovH) : 50, speed: shotIn(dur), snapIn: dur === 0 || cutTo, priority: 2 });   // (dur 0: a cut, with no frame between)
    return dur;
  },
  /** a shot of the free camera (S-066): at a card of the sky (`crane`: up to FLY.lookout; `orbit`: turning clockwise where it stands; `look`), or from
   *  a place of its own (`from`): a `look` turns there (`there`: it is there at once, and has turned), a `wide` cuts there and eases the last FLY.push m in, and with
   *  `follow: true` it goes with the actor it is at for as long as it is the picture (else he is in the middle of it, where he was as it began) */
  sceneFly(c, step, dur, there = false) {
    const view = this.view, cam = this.camera, preset = step.shot, wide = preset === 'wide' || there, from = step.from && preset !== 'crane' ? this.sceneAnchor(c, step.from, new THREE.Vector3()) : null;
    const p0 = cam.position.clone(), p1 = preset === 'crane' ? new THREE.Vector3(...FLY.lookout) : from || p0.clone();
    c.eye = p1;
    const at = this.sceneAnchor(c, step.at, new THREE.Vector3());
    if (!at) return 0;
    if (step.at === 'w:rootDoor') at.y += 1.1;                       // (the anchor is its foot)
    const d = _v.subVectors(at, p1), y1 = yawOf(d.x, d.z), r1 = Math.atan2(d.y, Math.hypot(d.x, d.z));
    const f = _u.set(0, 0, -1).applyQuaternion(cam.quaternion), y0 = wide ? y1 : yawOf(f.x, f.z), r0 = wide ? r1 : Math.asin(clamp(f.y, -1, 1));
    const cut = this.settings.get('reduceMotion');
    if (wide) p0.copy(p1).addScaledVector(d.normalize(), cut || there ? 0 : -FLY.push);
    const f1 = this.flyFov(Number.isFinite(step.fov) ? step.fov : wide ? FLY.from : skyRef(step.at) ? FLY.sky : FLY.land, step.tall), dy = preset === 'orbit' ? -((y0 - y1 + 2 * TAU) % TAU) : angDiff(y0, y1);
    c.shot = view.setShot({ pos: p0, quat: _qt.setFromEuler(_qe.set(r0, y0 + Math.PI, 0)), fov: wide ? f1 : cam.fov, snapIn: true, priority: 2, speed: 2 });
    c.move = { kind: 'fly', t: 0, dur, lead: preset === 'orbit' && dur > 2 ? FLY.lead : 0, cut, p0, p1, over: preset === 'crane' ? new THREE.Vector3(...FLY.over) : null, y0, dy, r0, r1, f0: wide ? f1 : cam.fov, f1, follow: step.follow && preset === 'wide' && /^actor:/.test(step.at) ? step.at.slice(6) : null,
      wide: preset === 'crane' ? 0 : FLY.turn * (f1 / FLY.sky) * smoothstep(0.4, 1.6, Math.abs(dy)) };
    this.poseSceneMove(c);
    return dur;
  },
  /** is Pip in another room of the dungeon than the one the scene is played in: its main speaker's, else that of the point `at`? */
  sceneApart(c, at) {
    const W = this.world, a = this.sceneActor(c, Object.keys(c.def.cast || {})[0]), q = a ? a.pos : at;
    return !!W.roomAt && W.roomAt(this.player.pos.x, this.player.pos.z) !== W.roomAt(q.x, q.z);
  },
  /** a `look` that follows an actor goes nearer, too: `fov` degrees across on that step (not with motion comfort), and slowly back once a step asks for
   *  none; at once at the scene's end (a pose modifier of the view: setupScenes) */
  lookZoom(M, view, dt) {
    const c = this.cutscene, h = c && c.type === 'scene' && !this.settings.get('reduceMotion') ? c.fov : 0;
    this.zoomK = damp(this.zoomK || 0, h ? 1 : 0, h ? 5 : c ? 1.4 : 7, dt);
    if (h) this.zoomV = 2 * Math.atan(Math.tan((h * D2R) / 2) / Math.max(1, Math.min(16 / 9, this.camera.aspect || 16 / 9))) / D2R;
    if (this.zoomK < 0.002) { this.zoomK = 0; return; }
    M.fov += Math.min(0, this.zoomV - view.baseFov()) * this.zoomK;
  },
  /** a `look` at a scene actor follows it (S-090), straight up if need be; once it is gone the eyes stay where it was last */
  trackActor(c) { const a = this.sceneAnchor(c, c.track, _w); if (a) this.view.retarget(a.x, a.y, a.z); },
  /** the vertical field of view (deg) `h` degrees wide on a wide screen; on a tall one `tall` wide at most (FLY.tall, or the shot's own) */
  flyFov(h, tall = FLY.tall) { const a = this.camera.aspect || 16 / 9, w = a < 1 ? Math.min(h, tall) : h; return (2 * Math.atan(Math.tan((w * D2R) / 2) / a)) / D2R; },
  /** the pov preset / the end: the shot blends out over `dur` s, handed back facing the main speaker */
  sceneClearShot(c, dur) {
    const view = this.view;
    c.move = c.stage = null;
    if (c.shot) view.clearShot(c.shot, { face: c.run.replay ? null : this.sceneEndFace(c), speed: shotOut(dur) });
    c.shot = 0;
  },
  /** what Pip faces at the end: the scene's endFace anchor, else its main speaker (the first cast entry) */
  sceneEndFace(c) {
    const ref = c.def.endFace || Object.keys(c.def.cast || {})[0];
    return ref ? this.sceneAnchor(c, ref, new THREE.Vector3()) : null;
  },
  /** a fade step: 'out' to black, 'white', or 'in' back to the world, over dur s (blocks for it) */
  sceneFade(c, step) {
    const dur = Math.max(0, +step.dur || 0), to = step.fade === 'in' ? 0 : 1;
    if (step.fade === 'white') this.ui.fadeEl.style.background = '#fff';
    c.faded = true;
    c.fade = { from: c.fadeA, to, t: 0, dur };
    if (dur > 0) return { kind: 'wait', t: dur };
    c.fade = null; c.fadeA = to;
    this.ui.setFade(to);
    if (to === 1) this.sceneDark(c);
    if (to === 0) this.ui.fadeEl.style.background = '';
    return null;
  },
  /** a scene actor goes: out of the scene, its own materials disposed */
  dropActor(c, id) {
    const a = c.actors[id];
    if (!a) return;
    if (a.npc) { const i = this.npcs.indexOf(a.npc); if (i >= 0) this.npcs.splice(i, 1); a.npc.dispose(); c.posed.delete(a.npc); }
    if (a.fig) a.fig.remove(); else this.scene.remove(a.root);
    for (const m of a.mats || []) m.dispose();
    if (a.card) a.card.free();
    if (a.twin) a.twin.root.visible = true;
    delete c.actors[id];
  },
  /** a villager the scene has moved is let go: he walks home from where it walked him, or is at his place at once if it put him there (`warp`; it may be another place by now: syncFolk).
   *  After a replay he stands where he stood */
  sceneGoesBack(c, n) {
    const p = c.moved.get(n);
    if (!p) return;
    c.moved.delete(n);
    if (c.posed.delete(n)) n.pose(null);
    if (!c.run.replay && !p.cut) { n.goHome(); return; }
    if (!c.run.replay) { n.resetHome(); this.syncFolk(true); return; }
    n.pos.set(p.x, this.world.ground(p.x, p.z), p.z); n.prev.copy(n.pos); n.facing = n.prevFacing = p.facing;
  },
  /** the scene's own parts go: the held-out seed, its actors, a fade it left, the skip ring; and (S-066) its lights in the sky, the hour it was played at,
   *  its hands on the isles' windows, on the root door and on the jetty. A villager it moved goes back (sceneGoesBack) */
  clearSceneParts(c) {
    this.sceneFx.clear();
    this.sceneTod = null;
    this.ui.sceneUp(false);
    if (c.sky) for (const k of isles('near4')) this.sky.setWin(k.key, null);
    if (c.door) this.rootDoorSet({ show: null, open: 0, light: 0, now: c.run.replay });   // (a replay puts Pip back where he stood, which may be before it)
    if (c.jetty && this.jetty) this.jetty.show(null);
    if (c.roots && this.rootLight) this.rootLight(null);
    if (c.shelves && this.keepsakes) this.keepsakes(null);
    if (c.lamps && this.stiltLamps) this.stiltLamps.door(null);
    for (const o of c.hid || []) o.visible = true;
    for (const n of [...(c.moved || new Map()).keys()]) this.sceneGoesBack(c, n);
    if (c.seed) { this.scene.remove(c.seed); c.seed = null; }
    for (const id of Object.keys(c.actors)) this.dropActor(c, id);
    if (c.posed) { for (const n of c.posed) n.pose(null); c.posed.clear(); }
    c.walks = []; c.move = null; c.fade = null;
    if (c.faded) { this.ui.setFade(0); this.ui.fadeEl.style.background = ''; c.faded = false; }
    this.skipRing(0);
  },
  /** the end (the last step ran, or a skip): `after` and scene:<id> (not in replay), the shot cleared, the view mode
   *  restored, Pip facing the main speaker (in replay: back where he stood, as he looked), control back, SCENE_END and
   *  CUTSCENE_END, then a save (not in replay) */
  endScene(c, { skipped = false } = {}) {
    if (c.ended) return;
    c.ended = true;
    const S = this.S, view = this.view, pl = this.player, replay = c.run.replay, id = c.id;
    let beats = null;
    if (!replay) {
      beats = apply(S, [].concat(c.def.after ?? []));
      apply(S, ['set:scene:' + id]);
      if (c.hour !== null) S.tod = c.hour / 24;   // the evening it was played in
    }
    const away = c.shot && c.eye && (c.apart || this.camera.position.distanceTo(_w.set(pl.pos.x, pl.pos.y + 1, pl.pos.z)) > FLY.far);
    this.clearSceneParts(c);
    const face = replay ? null : this.sceneEndFace(c);
    if (away) this.sceneCutBack(replay);
    else this.sceneClearShot(c, SC.endOut);
    if (view.mode !== c.mode) view.setMode(c.mode);
    if (replay) {
      pl.pos.set(c.pip.x, c.pip.y, c.pip.z); pl.prev.copy(pl.pos); pl._sim.copy(pl.pos);
      pl.facing = pl.prevFacing = c.pip.facing;
      view.setLook(c.pip.yaw, c.pip.pitch);
      if (c.put || away) view.snap();
    }
    else if (face && c.track) view.faceTo(face.x, face.y, face.z, { dur: SC.endLook, lock: true });   // from high overhead: eased down, not a jump
    else if (face) view.lookAtPoint(face.x, face.y, face.z, 0.5);   // also drops a locked look ('look', FP)
    else view.setLook(view.yaw, view.pitch);
    if (pl.state === 'frozen') pl.state = 'normal';   // an item-get the scene opened keeps Pip holding it up
    this.cutscene = null;
    this.skipScene = null;
    this.events.emit(EV.SCENE_END, { id, skipped, replay });
    this.events.emit(EV.CUTSCENE_END, { type: 'scene', id });
    if (!replay) this.save(true);
    if (beats) this.sceneBeats(c, beats);   // a give: in `after` shows its item-get once the scene is over
  },
  /** the camera back to Pip from far off (S-066): never through the Tree or the island, but behind a blink (at once in a replay, under the journal) */
  sceneCutBack(now) {
    const view = this.view, cine = view.feel && view.feel.cine, token = view.shots.cur && view.shots.cur.token;
    const back = () => { if (view.shots.cur && view.shots.cur.token === token) { view.shots.reset(); view.snap(); } };
    if (now || !cine) { back(); return; }
    cine.lids.play([[1, 0.2, Ease.inOutSine]], () => { back(); cine.lids.blink(); });
  },
  /** the events a scene's effects returned → their item-get beats (tool-run.js itemBeats), each item (or petal) at most once
   *  per scene: a skip that applies the unrun steps, or a give: and an emit: item of the same item, never shows it twice */
  sceneBeats(c, evs) {
    const seen = c ? (c.beats || (c.beats = new Set())) : new Set();
    for (const e of evs || []) { const page = e && e.ev === 'journal' ? friend(e.id) || moteNote(e.id) : null; if (page) this.ui.toast('✿ ' + t('ui.quest.new', { title: t(page.name) })); }   // S-090: a page of the Field Notes; S-090b: a note signed M
    for (const e of evs || []) if (e && e.ev === 'quest') this.events.emit(EV.QUEST, { id: e.id, step: e.step, done: e.step === 'done' });   // S-066: a chapter it starts
    const list = (evs || []).filter((e) => { const k = beatKey(e); return k && !seen.has(k); });
    for (const e of list) seen.add(beatKey(e));
    return list.length ? this.itemBeats(list) : 0;
  },
  /** skip (Use held, G.debug.scene.skip): close the open line, apply every unrun flag step and `after` in order, give the
   *  item-gets still pending, then the same end as a watched scene: the save state matches → skipped. The last item-get stays up until it is read
   *  (S-067: it may be all that tells him what he has and how to use it): one that `after` gives as well comes from there, once the scene is over */
  skipCurrentScene() {
    const c = this.cutscene;
    if (!c || c.type !== 'scene' || c.ended || !c.def.skippable) return false;
    // an open item-get beat (and any queued behind it) finishes cleanly via onDone; the scene's own lines just close
    const closeBeats = () => {
      for (let g = 0; g < 16 && this.player.state === 'item'; g++) {
        const d = this.ui.dlg, done = d ? d.onDone : null;
        this.ui.closeDialogue();
        if (done) done(); else { this.clearHeldItem(); this.player.state = 'normal'; }
      }
    };
    if (this.player.state === 'item') closeBeats();
    else this.ui.closeDialogue();
    const rest = c.run.rest(), item = (s) => s.emit === 'item', after = [].concat(c.def.after ?? []);
    c.run.skipRest(this.S);   // mark run done; apply unrun save-changing steps in script order; endScene applies `after`
    if (!c.run.replay) {
      rest.forEach((s, i) => {
        const k = stepKind(s);
        if (k === 'say') { if (rest.slice(i).some(item)) closeBeats(); }
        else if (k === 'flag') this.sceneBeats(c, apply(this.S, c.run.effects(s, this.S)));
        else if (keptOnSkip(s) && !(item(s) && after.includes('give:' + s.id))) {
          if (item(s) && /^seed:/.test(s.id || '')) closeBeats();
          this.sceneEmit(c, s);
        }
      });
    }
    this.endScene(c, { skipped: true });
    return true;
  },
  /** drop the running scene and the queue at once (a session reset, a test's clean start): its parts go, no effects */
  dropScenes() {
    const c = this.cutscene;
    if (c && c.type === 'scene') {
      if (c.block && c.block.kind === 'say' && (c.block.opened ? this.ui.dlg === c.block.dlg : this.ui.dlg)) this.ui.closeDialogue();   // (its open line, or the item-get its next line waits for)
      this.clearSceneParts(c);
      c.ended = true;
    }
    this.sceneQueue = [];
  },
  /** the skip ring: k (0-1) of the hold; hidden at 0, but for a `tip`: it says how to skip */
  skipRing(k, tip = false) {
    let el = this.skipEl;
    if (!el) {
      if (!(k > 0 || tip) || typeof document === 'undefined') return;
      el = this.skipEl = document.createElement('div');
      el.id = 'skip-ring';
      el.innerHTML = '<i></i><span></span>';
      document.body.appendChild(el);
    }
    if (el.tip !== tip) { el.tip = tip; el.lastChild.textContent = t(tip ? 'ui.scene.skip.touch' : 'ui.scene.skip'); }
    const on = k > 0.02 || tip;
    el.classList.toggle('show', on);
    this.ui.root.classList.toggle('skipping', on);   // (in portrait it lies where the tool slot is: styles.css)
    el.style.setProperty('--k', clamp(k, 0, 1).toFixed(3));
  },
};
