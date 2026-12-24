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
//   world is calm, skips to the same save state (G.debug.scene.skip, or {interact} held 0.8 s) and replays from the
//   journal changing nothing. The Catchers' handovers (S-005, story.md #I.2) are the first scripts
//   (js/content/scenes/home.js): a Catcher's first win ends with it sitting down (bosses.js), then its scene plays: the
//   wide shot, the hold, a two shot over Pip's shoulder, its lines with the Starseed held out, the pov hand-back, the
//   calm flag and the shipped seed item-get.
// - the bloom watchers (S-006, story.md #I.5): the ending spawns the three Catchers as scene actors at the plaza edge
//   (WATCH.marks, each moved to a clear walkable spot), 0.6 × their size, facing the Tree; each strikes a small pose at the
//   bloom and they go (meshes disposed) in finishEnding. The real bosses stay in their arenas.
import * as THREE from 'three';
import { sfx, music, musicLayer } from './core.js';
import { SEED_ORDER, SEEDS, BOSSES, NPCS, progress } from './data.js';
import { toonMat, sharedOutline, meshWithOutline } from './toon.js';
import { seedBuilt } from './models.js';
import { item as itemDef, give as giveItem } from './items.js';
import { bossBody } from './bosses.js';
import { BOSS_DEFS, handoverSceneId } from './boss/defs.js';
import { rand, pick, Ease, clamp, damp, lerp, len2, yawOf, angDiff, dampAngle, fwdXZ, rightXZ } from './util.js';
import { EV } from './events.js';
import { view as TV } from './tune.js';
import { STEP } from './clock.js';
import { apply, test } from './cond.js';
import { beatKey } from './tool-run.js';
import { t } from './text/index.js';
import { makeModel } from './assets.js';
import { shotIn, shotOut } from './view/shots.js';
import { skyStreak, starkinLook } from './starkin.js';
import { hoverSpot } from './scene-spot.js';
import { friend } from './content/friends.js';
import { MAX_RUN, NO_REPLAY, PERSIST_EVENTS, SceneRun, allScenes, blocks, canStart, firstLineAt, getScene, isSceneEvent, sceneSeen, stepKind, walkIns } from './scenes.js';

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
 *  scene waiting; {interact} held `skipHold` s skips */
export const SC = { two: 2.4, twoUp: 1.4, twoSide: 0.55, over: 2.4, overUp: 0.4, wide: 14, wideUp: 6, front: 7, frontUp: 2.2, crane: 15, fovH: 56, wideFovH: 62, walk: 1.6, calmR: 24, calmY: 8, skipHold: HO.skipHold, endOut: 0.4, endLook: 0.7 };
/** an `enter:w:` scene starts within r m of its anchor and dy m of its floor (S-090); the most a figure leans out to look down (rad) */
const ENTER = { r: 2, dy: 1.2 }, LEAN = 0.95;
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
  toast(game, step) { game.ui.toast(t(step.t)); },
  /** a scene actor: makeModel(model) at the anchor (an empty marker when the model is missing), gone at the scene's end. A Starkin (S-090,
   *  js/starkin.js: a look's id for a model) in `state`, looking at Pip. With `out` (m) he hovers beside the anchor, where Pip sees all of him and of
   *  the straight way up an actor.path will take him (js/scene-spot.js: decks hide who is on them), leaning over, his pool of light left on it */
  spawn(game, step, c) {
    const id = step.actor, at = game.sceneAnchor(c, step.at || 'pip', new THREE.Vector3());
    if (!id || !at) return;
    if (c.actors[id]) game.dropActor(c, id);
    const look = starkinLook(step.model);
    if (look) {
      const P = game.player.pos, W = game.world;
      if (!/^(w|xyz):/.test(step.at || '')) at.y = W.ground(at.x, at.z);
      let x = at.x, z = at.z, lean = 0, slant = null;
      if (step.out > 0) {
        const way = c.def.steps.map((s) => (s.emit === 'actor.path' && s.actor === id ? /^xyz:\+0,\+?(\d+(?:\.\d+)?),[+-]?0$/.exec(s.to) : null)).find(Boolean);
        ({ x, z, slant } = hoverSpot(W, game.view.simEye(_v), at, { out: step.out, up: way ? +way[1] : 0, h: look.h }));
        lean = clamp(Math.atan2(at.y - P.y, len2(P.x - x, P.z - z)), 0, LEAN);
      }
      const fig = game.addStarkin(step.model, { x, y: at.y, z, yaw: yawOf(P.x - x, P.z - z), state: step.state, lean, slant, pool: at });
      c.actors[id] = { fig, root: fig.root, mats: [], height: fig.h };
      return;
    }
    const m = step.model ? makeModel(step.model) : null, root = m ? m.group : new THREE.Group();
    root.position.set(at.x, game.world.ground(at.x, at.z), at.z);
    game.scene.add(root);
    c.actors[id] = { root, mats: m ? m.materials : [], height: m ? m.height : 1 };
  },
  despawn(game, step, c) { if (step.actor) game.dropActor(c, step.actor); },
  /** a scene actor along the straight line to an anchor, at `s` m/s, or in `dur` s and faster and faster (S-090). A Starkin only, until S-066 */
  'actor.path'(game, step, c) {
    const a = c.actors[step.actor], to = game.sceneAnchor(c, step.to, new THREE.Vector3());
    if (!a || !a.fig || !to) return;
    if (/^xyz:\+/.test(step.to)) to.add(a.fig.pos);
    a.fig.fly(to, step);
  },
  /** a light flies from an anchor to the sky isle (S-090's stand-in, js/starkin.js: S-066 paints it, js/scene-fx.js there) */
  'sky.streak'(game, step, c) { const from = game.sceneAnchor(c, step.from, _u); if (from) skyStreak(game, from); },
  /** Wenna's face (S-065): a no-op until then */
  face() {},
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
/** the handler of an emit name, or null */
export const sceneEvent = (name) => (isSceneEvent(name) ? SCENE_EVENTS[name] || (name.startsWith('sfx.') ? SCENE_EVENTS['sfx.*'] : null) : null) || null;

export const SceneMixin = {
  /** the scene runtime's start-up (Game constructor): the queue, the `event:<EV>` starts, a respawn drops the queue */
  setupScenes() {
    this.sceneQueue = [];
    this.autoSceneT = 0;
    this.view.addPoseMod((M, v, alpha, dt) => this.lookZoom(M, v, dt));
    const names = new Set();
    for (const s of allScenes()) { const m = /^event:(.+)$/.exec(s.start || ''); if (m) names.add(m[1]); }
    for (const n of names) if (EV[n]) this.events.on(EV[n], (p) => this.sceneTrigger('event:' + n, p));
    // a scene queued before Pip went dizzy belongs to where he was (a Catcher's sit): it never plays after the respawn
    this.events.on(EV.RESPAWN, () => { this.sceneQueue = []; });
  },
  /** the runtime atoms for a scene's `when` (cond.js ctx), with calm: no fight (a won one winding down is over), no boss
   *  intro, no modal, Pip on the ground and in control (not getting up from a bench), no enemy alive within SC.calmR m, no realm swap (a fade) */
  //  `ignoreMenu`: that menu counts as closed (replayCalm: the journal asks for the world behind it)
  sceneCtx({ ignoreMenu = null } = {}) {
    const pl = this.player, ui = this.ui, f = this.fight, S = this.S;
    const near = this.enemies.some((e) => e.alive && !e.removed && len2(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z) < SC.calmR && Math.abs(e.pos.y - pl.pos.y) < SC.calmY);
    const calm = !(f && f.phase !== 'won') && !ui.dlg && !ui.shop && !(ui.menu && ui.menu !== ignoreMenu) && pl.grounded !== false &&
      pl.state !== 'dizzy' && pl.state !== 'item' && pl.state !== 'frozen' && pl.state !== 'sled' && !pl.glide && !near && !this.trans && !this.cutscene;
    const W = this.world, realm = (W && W.realm) || 'home';
    const ri = W && typeof W.regionAt === 'function' ? W.regionAt(pl.pos.x, pl.pos.z) : this.curRegion;
    const R = W && W.regions && W.regions[ri];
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
      if (def.start !== start || def.id === hid) continue;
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
  /** is this where scene `def` can be watched again? Where it happened: whoever and whatever it shows is only there */
  sceneHere(def) { return (def.realm || 'home') === ((this.world && this.world.realm) || 'home'); },
  /** is Pip where an `enter:w:<anchor>` scene starts: within its `r` m, on its floor (a stair may pass over it)? */
  sceneEntered(def) {
    if (def.realm !== ((this.world && this.world.realm) || 'home')) return false;
    const at = this.sceneAnchor(null, def.start.slice(6), _v), p = this.player.pos;
    return !!at && len2(p.x - at.x, p.z - at.z) <= (def.r || ENTER.r) && Math.abs(p.y - at.y) < ENTER.dy;
  },
  /** could a replay start now, with the journal closed? (the runtime's replay gate is ctx.calm alone, and the open
   *  journal is a menu: it counts as closed here) */
  replayCalm() { return this.state === 'play' && !!this.S && this.sceneCtx({ ignoreMenu: 'journal' }).calm; },
  /** each fixed step with no cutscene running: start the first queued scene that can start (a queued scene whose `when`
   *  stopped holding is dropped); every 0.5 s, queue the `auto` scenes not seen yet whose `when` holds */
  pumpScenes(dt) {
    if (this.state !== 'play' || this.cutscene || !this.S) return;
    const S = this.S, Q = this.sceneQueue || (this.sceneQueue = []);
    for (const def of walkIns()) if (!test(S, 'flag:scene:' + def.id) && this.sceneEntered(def) && canStart(def, S, this.sceneCtx())) { this.startScene(def); return; }
    if ((this.autoSceneT -= dt) <= 0) {
      this.autoSceneT = 0.5;
      const ctx = this.sceneCtx();
      if (ctx.calm) for (const def of allScenes()) if (def.start === 'auto' && !test(S, 'flag:scene:' + def.id) && canStart(def, S, ctx)) this.playScene(def.id);
      if (this.cutscene) return;
    }
    if (!Q.length) return;
    const ctx = this.sceneCtx(), ui = this.ui;
    for (let i = 0; i < Q.length; i++) {
      const q = Q[i], def = getScene(q.id);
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
    const c = (this.cutscene = {
      type: 'scene', id: def.id, def, run, t: 0, shot: 0, move: null, mode: view.mode, looked: false,
      pip: { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z, facing: pl.facing, yaw: view.yaw, pitch: view.pitch },
      block: null, holdT: 0, actors: {}, posed: new Set(), walks: [], seed: null, seedT: 0, b: null, fade: null, fadeA: 0, faded: false,
      ended: false,
    });
    pl.state = 'frozen'; pl.vel.set(0, 0); pl.autoMove = null; pl.endSwing();
    if (c.run.replay) this.replaySpot(c);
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
    // {interact} held for SC.skipHold s skips the scene (a press still reads the lines); a ring fills while it is held
    if (c.def.skippable) {
      c.holdT = this.input.held('interact') ? c.holdT + dt : 0;
      this.skipRing(c.holdT / SC.skipHold);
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
      const p = w.actor.pos, dx = w.to.x - p.x, dz = w.to.z - p.z, d = Math.hypot(dx, dz), s = SC.walk * dt;
      if (w.actor.prev) w.actor.prev.copy(p);
      w.actor.face(yawOf(dx, dz));
      if (d <= s) { p.x = w.to.x; p.z = w.to.z; w.done = true; } else { p.x += (dx / d) * s; p.z += (dz / d) * s; }
    }
    const m = c.move;
    if (m && c.shot) {
      m.t += dt;
      const k = Ease.inOutSine(clamp(m.t / Math.max(0.05, m.dur), 0, 1));
      if (m.kind === 'crane') _w.lerpVectors(m.a, m.b, k);
      else { const a = m.a0 + (m.a1 - m.a0) * k; _w.set(m.at.x + Math.sin(a) * m.r, m.y, m.at.z + Math.cos(a) * m.r); }
      this.view.shots.move(c.shot, _w, m.at);
      if (m.t >= m.dur) c.move = null;
    }
    const f = c.fade;
    if (f) {
      f.t += dt;
      c.fadeA = lerp(f.from, f.to, clamp(f.t / Math.max(0.01, f.dur), 0, 1));
      this.ui.setFade(c.fadeA);
      if (f.t >= f.dur) { c.fade = null; if (f.to === 0) this.ui.fadeEl.style.background = ''; }
    }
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
  /** a speaker id (a cast id, an anchor, or 'card') → { name, portrait } */
  sceneSpeaker(c, who) {
    const ref = c.def.cast && Object.hasOwn(c.def.cast, who) ? c.def.cast[who] : who;
    const m = /^(boss|npc):(.+)$/.exec(ref || '');
    if (m && m[1] === 'boss' && BOSSES[m[2]]) return { name: BOSSES[m[2]].name, portrait: BOSSES[m[2]].key };
    if (m && m[1] === 'boss' && Object.hasOwn(BOSS_DEFS, m[2])) return { name: BOSS_DEFS[m[2]].name, portrait: BOSS_DEFS[m[2]].portrait || BOSS_DEFS[m[2]].model };
    const n = m && m[1] === 'npc' ? NPCS.find((x) => x.id === m[2]) : null;
    return n ? { name: n.name, portrait: n.key } : {};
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
    if (kind === 'xyz') { const v = id.split(',').map(Number); return v.length === 3 && v.every(Number.isFinite) ? out.set(v[0], v[1], v[2]) : null; }
    if (kind === 'w') {
      const A = anchors(this);
      if (id === 'pedestal') return out.set(A.ped.x, A.ped.y + A.ped.top, A.ped.z);
      if (id === 'greatTree') return out.set(A.tree.x, A.tree.y, A.tree.z);
      if (id === 'greatTree.face') return out.set(A.tree.x, A.tree.y + 7.5, A.tree.z);
      if (id === 'greatTree.crown') return out.set(A.tree.x, A.tree.y + 15, A.tree.z);
      const o = id.startsWith('site:') ? (W.sites || {})[id.slice(5)] : id.split('.').reduce((v, k) => (v && typeof v === 'object' ? v[k] : undefined), W);
      if (o && Number.isFinite(o.x) && Number.isFinite(o.z)) return out.set(o.x, Number.isFinite(o.y) ? o.y : W.ground(o.x, o.z), o.z);
    }
    return null;   // sky:<card> arrives with the sky events (S-064)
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
    return a ? { kind: 'actor', o: a, pos: a.root.position, prev: null, face: (y) => { a.root.rotation.y = y; } } : null;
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
    if (step.face) { const f = this.sceneAnchor(c, step.face, _w); if (f) actor.face(yawOf(f.x - actor.pos.x, f.z - actor.pos.z)); }
    if (step.move) {
      const to = this.sceneAnchor(c, step.move, new THREE.Vector3());
      if (to) { const walk = { actor, to, done: false }; c.walks.push(walk); return { kind: 'move', walk }; }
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
    if (c.run.replay && (l > 10 || this.sceneApart(c, at))) {
      const a = this.sceneActor(c, step.at), who = a ? null : this.sceneActor(c, Object.keys(c.def.cast || {})[0]);
      if (a && a.o && Number.isFinite(a.o.facing)) { const f = fwdXZ(a.o.facing); ux = f.x; uz = f.z; }
      else if (who) { const dx = who.pos.x - at.x, dz = who.pos.z - at.z, d = Math.hypot(dx, dz); if (d > 0.5) { ux = dx / d; uz = dz / d; } }
      const sx = at.x + ux * 5, sz = at.z + uz * 5;
      P = _v.set(sx, this.world.ground(sx, sz), sz);
    }
    let pos, look = at, from = null;
    if (preset === 'two') {
      pos = new THREE.Vector3(P.x + ux * SC.two - uz * SC.twoSide, P.y + SC.twoUp, P.z + uz * SC.two + ux * SC.twoSide);
      from = new THREE.Vector3(P.x, P.y + SC.twoUp, P.z);
    } else if (preset === 'over') {
      pos = new THREE.Vector3(at.x - ux * SC.over + uz * SC.twoSide, at.y + SC.overUp, at.z - uz * SC.over - ux * SC.twoSide);
      look = new THREE.Vector3(P.x, P.y + 0.9, P.z);
      from = at.clone();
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
      const b = new THREE.Vector3(at.x + (a.x - at.x) * 0.25, at.y + SC.crane, at.z + (a.z - at.z) * 0.25);
      pos = a.clone();
      c.move = { kind: 'crane', t: 0, dur, a, b, at };
    } else if (preset === 'orbit') {
      const r = Math.max(1, Math.hypot(cam.x - at.x, cam.z - at.z)), a0 = Math.atan2(cam.x - at.x, cam.z - at.z);
      pos = cam.clone();
      c.move = { kind: 'orbit', t: 0, dur, at, r, a0, a1: a0 + (Number.isFinite(step.deg) ? step.deg : 90) * D2R, y: cam.y };
    } else return 0;
    if (from && cine && cine.safe) cine.safe(from, pos.clone(), pos);   // never through a tree, a rock or the vine wall
    const fovH = Number.isFinite(step.fov) ? step.fov : preset === 'wide' ? SC.wideFovH : SC.fovH;
    c.shot = view.setShot({ pos, look, fov: cine ? cine.shotFov(fovH) : 50, speed: shotIn(dur), priority: 2 });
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
    if (to === 0) this.ui.fadeEl.style.background = '';
    return null;
  },
  /** a scene actor goes: out of the scene, its own materials disposed */
  dropActor(c, id) {
    const a = c.actors[id];
    if (!a) return;
    if (a.fig) a.fig.remove(); else this.scene.remove(a.root);
    for (const m of a.mats || []) m.dispose();
    delete c.actors[id];
  },
  /** the scene's own parts go: the held-out seed, its actors, a fade it left, the skip ring */
  clearSceneParts(c) {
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
    }
    this.clearSceneParts(c);
    const face = replay ? null : this.sceneEndFace(c);
    this.sceneClearShot(c, SC.endOut);
    if (view.mode !== c.mode) view.setMode(c.mode);
    if (replay) {
      pl.pos.set(c.pip.x, c.pip.y, c.pip.z); pl.prev.copy(pl.pos); pl._sim.copy(pl.pos);
      pl.facing = pl.prevFacing = c.pip.facing;
      view.setLook(c.pip.yaw, c.pip.pitch);
      if (c.put) view.snap();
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
  /** the events a scene's effects returned → their item-get beats (tool-run.js itemBeats), each item (or petal) at most once
   *  per scene: a skip that applies the unrun steps, or a give: and an emit: item of the same item, never shows it twice */
  sceneBeats(c, evs) {
    const seen = c ? (c.beats || (c.beats = new Set())) : new Set();
    for (const e of evs || []) if (e && e.ev === 'journal' && friend(e.id)) this.ui.toast('✿ ' + t('ui.quest.new', { title: t(friend(e.id).name) }));   // S-090: a page of the Field Notes
    const list = (evs || []).filter((e) => { const k = beatKey(e); return k && !seen.has(k); });
    for (const e of list) seen.add(beatKey(e));
    return list.length ? this.itemBeats(list) : 0;
  },
  /** skip (Use held, G.debug.scene.skip): close the open line, apply every unrun flag step and `after` in order, give the
   *  item-gets still pending, then the same end as a watched scene: the save state matches → skipped */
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
    const rest = c.run.rest();
    c.run.skipRest(this.S);   // mark run done; apply unrun save-changing steps in script order; endScene applies `after`
    if (!c.run.replay) {
      for (const s of rest) {
        const k = stepKind(s);
        if (k === 'say') closeBeats();
        else if (k === 'flag') this.sceneBeats(c, apply(this.S, c.run.effects(s, this.S)));
        else if (k === 'emit' && PERSIST_EVENTS.includes(s.emit)) {
          if (s.emit === 'item' && /^seed:/.test(s.id || '')) closeBeats();
          this.sceneEmit(c, s);
        }
      }
    }
    this.endScene(c, { skipped: true });
    return true;
  },
  /** drop the running scene and the queue at once (a session reset, a test's clean start): its parts go, no effects */
  dropScenes() {
    const c = this.cutscene;
    if (c && c.type === 'scene') { this.clearSceneParts(c); c.ended = true; }
    this.sceneQueue = [];
  },
  /** the skip ring: k (0-1) of the hold; hidden at 0 */
  skipRing(k) {
    let el = this.skipEl;
    if (!el) {
      if (!(k > 0) || typeof document === 'undefined') return;
      el = this.skipEl = document.createElement('div');
      el.id = 'skip-ring';
      el.innerHTML = '<i></i><span>Skip</span>';
      document.body.appendChild(el);
    }
    el.classList.toggle('show', k > 0.02);
    el.style.setProperty('--k', clamp(k, 0, 1).toFixed(3));
  },
};
