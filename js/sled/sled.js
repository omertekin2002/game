// Sledding with Frostbun (S-158a; docs/roadmap/bible/side-content.md#act-sledding): the run on the Peaks, the ride and the
// Sledding Times board. Open once the bloom has played (S.ending); until then none of it is drawn, solid or usable.
//  W.courses (world.js placeCourses) has the run ('sled') and the board ('sledboard'); js/sled/ride.js is the ride itself.
//  use(spot): the start post, the finish post (back to the top) and the board, offered by targeting.js from this.spots.
//  A ride is this.run = { phase: 'count' | 'ride' | 'out', t, r (ride.js), … }. Pip's state is 'sled': each step beforeStep
//    moves the ride on and hands Pip its velocity (player.ride), Pip collides as always, and afterStep reads where that left
//    him. He cannot be bumped (the ride is one long roll) and nothing spawns (spawn.js). The clock is the game's own, so a
//    menu holds it. Anything that takes Pip away (a fall asleep, a scene, a new world, the title) ends the ride and pays
//    nothing; the save never knows a ride is on.
//  Tiers (js/content/activities.js) pay once each and are saved at the finish line; their beats (tell) follow the glide, or,
//    if the player quit before them, come at the next calm moment (S.flags[SLED_TOLD]: how many tiers have had theirs).
//  G.debug.sled: start(), stop(), state(), course().
import * as THREE from 'three';
import { sfx } from '../core.js';
import { BOSSES } from '../data.js';
import { EV } from '../events.js';
import { Assets } from '../assets.js';
import { apply } from '../cond.js';
import { toonMat, sharedOutline, meshWithOutline } from '../toon.js';
import { angDiff, clamp, damp, smoothstep } from '../util.js';
import { t } from '../text/index.js';
import { has } from '../items.js';
import { SLED_BEST, SLED_GEMS, SLED_TIERS, SLED_TOLD, SLED_TRAY, tiersFor } from '../content/activities.js';
import { SLED, makeRun, placeAt, locate, newRide, advance, timeOf, clock } from './ride.js';
import { ITEM_MODELS } from '../tool-run.js';
import { trayGeo, trayBuilt, plaqueBuilt, flagGeo, postBuilt, stripGeo, crest, stripMat, boardModel } from './models.js';
import { createSledHud } from './hud.js';
import { SHAPE } from '../fx.js';
import perf from '../perf/perf.js';

const TICK = 0.7;                 // s between the three chimes
const NEAR = 40, FADE = 12, INK = 8;   // m: how near a half of the run is drawn, over how many it fades in, and how near its post has an ink line
const CALM = 1;                   // s of quiet before the beats of a tier the player quit on
const COAST = 1.1;                // s of gliding past the finish
const LOW = 0.3, DIP = -0.11;     // m the first-person view lowers; rad it looks down past the slope
const CLOSE = 0.3;                // × : how near the eye the first-person tray is held
ITEM_MODELS.tea_tray = trayBuilt;
ITEM_MODELS.nook_gift_sled_plaque = plaqueBuilt;
const at = {}, ahead = {}, loc = {};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const _ball = new THREE.Sphere();
/** does frustum f see any of these points, give or take r m? */
function sees(f, list, r) {
  _ball.radius = r;
  for (const p of list) { _ball.center.copy(p); if (f.intersectsSphere(_ball)) return true; }
  return false;
}
/** 0 .. 1: how much of something d m away is drawn */
const near = (d) => 1 - smoothstep(NEAR - FADE, NEAR, d);

/** a course of a World → { run, strip, post }: what build() makes of it that never changes */
const shapes = new WeakMap();

export default {
  name: 'sled',
  attach(game) {
    this.game = game;
    game.sled = this;
    this.run = null; this.spots = []; this.open = false;
    this.low = 0; this.lookT = 0; this.puffT = 0; this.hissT = 0; this.calmT = 0;
    this.hud = createSledHud(game);
    this.tray = new THREE.Mesh(trayGeo(), toonMat({ glow: true, side: THREE.DoubleSide, nearFade: false }));
    this.tray.name = 'tea tray'; this.tray.visible = false; this.tray.castShadow = true;
    this.tray.userData.cull = { dist: Infinity };
    this.tray.userData.warm = true;   // hidden until the first ride: compiled with the rest at the warm-up (perf.js)
    game.scene.add(this.tray);
    game.view.addPoseMod((M) => { M.eye.y -= LOW * this.low; if (this.run) M.fov += 5 * this.rush * this.game.view.feel.comfort.speed; });
    game.view.addLookMod((L, view) => this.look(L, view));
    this.rush = 0;
    if (game.registerDebug) {
      game.registerDebug('sled', {
        start: () => { this.begin(); return !!this.run || !!game.trans; },
        stop: () => this.stop(),
        course: () => this.course,
        state: () => { const R = this.run; return R ? { phase: R.phase, ...R.r, hits: R.r.hits.slice(), ms: timeOf(R.r) } : null; },
      });
    }
    this.onWorld(game.world);
  },

  // ---------------------------------------------------------------- the world
  onWorld(W) {
    this.stop();
    if (this.group) {
      this.group.removeFromParent();
      this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material !== sharedOutline('prop')) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } } if (o.isInstancedMesh) o.dispose(); });
    }
    const list = W.courses || [];
    this.group = this.shape = this.board = null;
    this.halves = [];
    this.course = list.find((c) => c.kind === 'sled') || null;
    this.boardAt = list.find((c) => c.kind === 'sledboard') || null;
    this.solids = (W.colliders || []).filter((c) => c.kind === 'sledpost');
    this.cells = new Set(this.course ? this.course.cells : []);
    this.tufts = (W.deco || []).filter((d) => this.cells.has(Math.floor(d.z + W.half) * W.size + Math.floor(d.x + W.half)));
    if (this.course) this.build(W);
    this.sync(true);
  },
  /** the run in two halves, each a strip, its four gates' flags (instanced) and the post at its end, in world space round
   *  its own middle: a view draws only what it faces, and none of it from further than NEAR m (show) */
  build(W) {
    const c = this.course, g = (this.group = new THREE.Group()), ground = (x, z) => crest(W, x, z);
    // (S-087: a course's shapes are made once: the way home from an interior builds the run again. dispose() above only frees their GPU copies)
    let made = shapes.get(c);
    if (!made) shapes.set(c, (made = { run: makeRun(c.line.map(([x, z]) => ({ x, z })), c.len, (x, z) => W.hAt(x, z)), strip: [], post: [] }));
    this.shape = made.run;
    this.droop = new Float32Array(c.gates.length);
    const n = c.gates.length / 2, cut = (c.gates[n - 1].s + c.gates[n].s) / 2;
    this.halves = [[0, cut], [cut, c.len]].map(([a, b], h) => {
      const m = c.line[Math.round((a + b) / 2)], o = { x: m[0], y: W.hAt(m[0], m[1]), z: m[1] }, hub = new THREE.Group();
      hub.name = 'sled run ' + (h + 1); hub.position.set(o.x, o.y, o.z);
      hub.userData.cull = { dist: Infinity }; hub.userData.warm = true;
      const add = (q) => { q.castShadow = false; q.userData.cull = { dist: Infinity }; q.userData.warm = true; hub.add(q); return q; };
      const strip = add(new THREE.Mesh(made.strip[h] || (made.strip[h] = stripGeo(this.shape, a, b, ground, o, c.sides)), stripMat()));
      strip.renderOrder = 1; strip.receiveShadow = true;
      const p = h ? c.finish : c, post = meshWithOutline(made.post[h] || (made.post[h] = postBuilt(h ? 'finish' : 'start', p, p)), toonMat({ glow: true }), sharedOutline('prop'), { cast: false });
      post.position.set(p.x - o.x, p.y - o.y, p.z - o.z);
      post.children.forEach((q) => { q.userData.cull = { dist: Infinity }; });
      add(post);
      const poles = add(new THREE.InstancedMesh(flagGeo(), toonMat({ glow: true }), n * 2));
      const gates = c.gates.slice(h * n, h * n + n).flatMap((q, i) => [0, 1].map((s) => {
        const p = placeAt(this.shape, q.s, s ? SLED.gate : -SLED.gate, {});   // the pole left (0) and right (1) of the way down
        return { i: h * n + i, x: p.x - o.x, y: W.hAt(p.x, p.z) - o.y, z: p.z - o.z, yaw: p.yaw + (s ? Math.PI : 0) };
      }));
      g.add(hub);
      const pts = c.line.filter((_, i) => i >= a - 3 && i <= b + 3 && i % 6 === 0).map(([x, z]) => new THREE.Vector3(x, W.hAt(x, z), z));
      return { hub, strip, poles, gates, k: 1, post, ink: post.children[1], at: p, pts, marks: gates.map((q) => new THREE.Vector3(q.x + o.x, q.y + o.y + 0.9, q.z + o.z)) };
    });
    this.hang();
    for (const h of this.halves) h.poles.computeBoundingSphere();
    if (this.boardAt) {
      const b = this.boardAt;
      this.board = boardModel(Assets.url('billboards', 'prop_sled_board'));
      this.board.group.name = 'sled board';
      this.board.group.position.set(b.x, b.y - 0.03, b.z);
      this.board.group.rotation.y = b.rot;
      this.board.group.userData.cull = { dist: 45, fade: 6 };
      g.add(this.board.group);
    }
    g.userData.warm = true;
    this.game.scene.add(g);
    this.game._sceneDirty = true;
  },
  /** stand every flag at its gate: upright, or drooping outward once its gate was missed (droop 0..1) */
  hang(list = this.halves) {
    for (const h of list) {
      _s.setScalar(Math.max(h.k, 0.001));   // (they grow in as the strip fades in)
      h.gates.forEach((q, k) => h.poles.setMatrixAt(k, _m.compose(_p.set(q.x, q.y - 0.05, q.z), _q.setFromEuler(_e.set(0, q.yaw, -this.droop[q.i] * 0.95)), _s)));
      h.poles.instanceMatrix.needsUpdate = true;
    }
  },
  /** what this frame draws of the open run: each half fades in with its nearest point (the flags and the post grow, as every
   *  prop does at its cull distance), and of it only what the camera faces */
  show() {
    const g = this.game, e = g.camera.position;
    for (const h of this.halves) {
      let d = Infinity;
      for (const p of h.pts) d = Math.min(d, Math.hypot(p.x - e.x, p.z - e.z));
      const k = near(d), far = Math.hypot(h.at.x - e.x, h.at.z - e.z);
      if ((h.hub.visible = k > 0.01)) {
        if (Math.abs(k - h.k) > 0.004 || (k === 1 && h.k !== 1)) { h.k = k; h.strip.material.opacity = k; this.hang([h]); }
        h.strip.visible = sees(g.frustum, h.pts, 5);
        h.poles.visible = sees(g.frustum, h.marks, 1.8);
        h.post.visible = near(far) > 0.01;
        h.post.scale.setScalar(Math.max(near(far), 0.001));
        h.ink.visible = far < INK;
      }
    }
  },
  /** draw, make solid and offer what the save has opened (S.ending); chalk the board up again */
  sync(force) {
    const g = this.game, open = !!(this.course && g.S && g.S.ending && g.state === 'play');
    if (force || open !== this.open) {
      const grown = open !== this.open;
      this.open = open;
      if (this.group) this.group.visible = open;
      for (const c of this.solids) c.active = open;
      this.clearStrip(open);
      if (grown && perf.grass) perf.grass.setWorld(g.world);   // the near grass is asked again where it may grow
      g._sceneDirty = true;
    }
    this.chalk();
    const c = this.course, b = this.boardAt, spot = (id, o, verb, h, R) => ({ id, kind: 'sled', verb, name: t('ui.sled.' + id), x: o.x, y: o.y, z: o.z, h, R });
    this.spots = !open ? [] : [spot('run', c, 'Use', 1.2, 0.5), spot('again', c.finish, 'Use', 1.3, 0.5), ...(b ? [spot('board', b, 'Read', 0.95, 0.7)] : [])];
  },
  /** tufts and flowers do not grow through the packed snow: the ones under the strip count as cut while it is open (also one
   *  Pip had cut himself, which then does not grow back) */
  clearStrip(on) {
    const g = this.game;
    for (const d of this.tufts) {
      if (on || d.sledCut) { d.cut = d.sledCut = on; if (on) g.scenery.hide(d); else g.scenery.show(d); }
    }
    if (on && g.regrow) g.regrow = g.regrow.filter((r) => !r.o.sledCut);
  },
  /** Pip's best on the board, once it has earned its place there */
  best() { const F = (this.game.S && this.game.S.flags) || {}; return { ms: F[SLED_BEST] || null, up: !!F['act.sled.t2'] }; },
  chalk() { if (this.board && this.open) { const b = this.best(); this.board.draw(this.course.par, b.up ? b.ms : null); } },
  /** is (x, z) on the open strip? (it sounds and prints like snow: game.surfaceAt) */
  onStrip(x, z) { const W = this.game.world; return this.open && this.cells.has(Math.floor(z + W.half) * W.size + Math.floor(x + W.half)); },

  onSession() { this.lifted = false;   // (has Pip used the finish post's lift this session? until then a ride's end names it)
    this.stop(); this.sync(true); },
  onTitle() { this.stop(); this.sync(true); },

  // ---------------------------------------------------------------- Use
  use(o) {
    const g = this.game;
    if (!this.ready() || !this.spots.includes(o)) return;
    if (o.id === 'board') return this.read();
    if (o.id === 'again') return this.backUp();
    if (has(g.S, 'tea_tray')) return this.begin();
    // the first time: he mumbles in his sleep, and the tray is Pip's to keep
    g.faceSubject(o.x, o.y + 1, o.z);
    sfx('talk');
    g.ui.say([t('home.frostbun.sled.1')], { name: BOSSES.peaks.name, portrait: BOSSES.peaks.key, onDone: () => {
      if (!g.S || has(g.S, 'tea_tray')) return;
      apply(g.S, SLED_TRAY);
      g.save(true);
      g.itemGetFor('tea_tray', () => this.begin(false));   // (he has just said it)
    } });
  },
  ready() { const g = this.game; return this.open && !this.run && g.playing && !g.fight && !g.player.frozen && g.player.grounded && g.player.state === 'normal'; },
  /** critters move on under a fade: has Pip kept his last heart through it? (else he wakes by the Tree, as ever) */
  awake() { const g = this.game; return g.player.state !== 'dizzy' && g.S.hp > 0; },
  read() {
    const b = this.best(), g = this.game;
    g.faceSubject(this.boardAt.x, this.boardAt.y + 0.95, this.boardAt.z);
    sfx('talk');
    g.ui.say([t('ui.sled.board.his', { n: clock(this.course.par) }) + ' ' + (b.up ? t('ui.sled.board.pip', { n: clock(b.ms) }) : t('ui.sled.board.none')), t('ui.sled.board.where')], { name: t('ui.sled.board') });
  },
  /** a lift back to the start post */
  backUp() {
    const g = this.game, c = this.course;
    if (!this.ready()) return;
    this.lifted = true;
    g.clearPresses(); g.releaseLock();
    g.fadeOutIn(0.3, () => {
      if (!this.awake()) return;
      placeAt(this.shape, 0, 0, at);
      const yaw = Math.atan2(c.x - at.x, c.z - at.z), l = Math.hypot(c.x - at.x, c.z - at.z), k = Math.max(0, l - 1.6) / (l || 1);   // within reach of the post
      g.player.warp(at.x + (c.x - at.x) * k, at.z + (c.z - at.z) * k); g.player.turnTo(yaw);
      g.view.setLook(yaw, 0); g.view.snap();
    });
  },

  // ---------------------------------------------------------------- the ride
  /** words: his line shows as a caption under the 3-2-1 */
  begin(words = true) {
    const g = this.game;
    if (!this.ready()) return;
    g.clearPresses(); g.releaseLock();
    g.target = null;
    g.fadeOutIn(0.25, () => {
      const pl = g.player;
      if (!this.awake()) return;
      placeAt(this.shape, 0, 0, at);
      pl.warp(at.x, at.z);
      pl.turnTo(at.yaw);
      pl.state = 'sled';
      pl.ride.x = pl.ride.z = 0; pl.ride.yaw = at.yaw;
      g.view.setLook(at.yaw, DIP);
      g.view.snap();
      this.run = { phase: 'count', t: 0, n: 0, r: newRide(), x: pl.pos.x, z: pl.pos.z, slide: 0, held: 0, far: 0, bonkT: 0, speed: 0 };
      this.lookT = 0; this.low = 1; this.rush = 0;
      this.droop.fill(0); this.hang();
      this.hud.display(true, this.course.gates.length);
      if (words) this.hud.aside(t('home.frostbun.sled.1'), 3 * TICK + 1.2);
    });
  },
  /** end the ride where it is, paying nothing (also when there is none) */
  stop() {
    if (!this.run) return;
    const pl = this.game.player;
    this.run = null;
    this.hud.display(false);
    this.tray.visible = false;
    pl.swordPivot.visible = true;
    pl.ride.x = pl.ride.z = 0;
    if (pl.state === 'sled') { pl.state = 'normal'; pl.vel.set(0, 0); pl.dashBuffer = pl.attackBuffer = pl.jumpBuffer = 0; }   // (a last push is no roll)
    this.sync(false);
  },
  /** {interact}: Pip hops off (not in the 3-2-1: a press too many through the first ride's boxes would end it there) */
  hopOff() { if (this.run && this.run.phase === 'ride') { sfx('jump'); this.stop(); } },

  beforeStep(dt) {
    const R = this.run, g = this.game, pl = g.player;
    if (!R) return;
    if (pl.state !== 'sled') return this.stop();       // something else has Pip now
    if (g.view.lockTarget) g.releaseLock();
    pl.ride.x = pl.ride.z = 0;
    if (!g.playing) return;                            // a fade, a box: the ride waits
    R.t += dt;
    if (R.phase === 'count') {
      while (R.n < 3 && R.t >= R.n * TICK) { sfx('skyBell', { rate: 0.75 }); this.hud.say(String(3 - R.n), TICK + 0.1); R.n++; }
      if (R.t < 3 * TICK) return;
      R.phase = 'ride';
      sfx('skyBell', { rate: 1.5 }); sfx('whoosh');
      this.hud.say(t('ui.sled.go'), 0.8);
    }
    const r = R.r, a = g.input.axis();
    if (R.phase === 'ride') {
      // left and right count in full even with forward held; looking back up the hill, left is still the screen's left
      const steer = a.l > 0 && !(R.slide > 0) ? (a.x / Math.max(Math.abs(a.x), Math.abs(a.y))) * a.l * (Math.cos(angDiff(pl.ride.yaw, g.view.lookYaw)) < -0.2 ? -1 : 1) : 0;
      if (g.presses.dash) { sfx('dash'); this.puff(5); }
      const ev = advance(r, this.shape, this.course.gates, dt, steer, g.presses.dash);
      R.speed = r.speed;
      if (ev === 'gate' || ev === 'miss') this.gate(r.next - 1, ev === 'gate');
      else if (ev === 'finish') { R.phase = 'out'; R.t = 0; this.crossed(R); }
    } else {
      R.speed *= Math.exp(-2.4 * dt);
      r.s = Math.min(r.s + R.speed * dt, this.course.line.length - 1.01);
      r.d = damp(r.d, 0, 2, dt);
      if (R.t >= COAST) return this.finish(R);
    }
    if (R.slide > 0) {   // held up by a tree or a bank: the snow slides Pip back to the middle, whatever he leans
      R.slide = Math.abs(r.d) < 0.4 ? 0 : R.slide - dt;
      r.d -= clamp(r.d, -SLED.steer * dt, SLED.steer * dt);
    }
    placeAt(this.shape, r.s, r.d, at);
    R.x = at.x; R.z = at.z;
    pl.ride.yaw = at.yaw;
    pl.ride.x = (at.x - pl.pos.x) / dt; pl.ride.z = (at.z - pl.pos.z) / dt;
    const sp = Math.hypot(pl.ride.x, pl.ride.z), top = SLED.max * 1.6;
    if (sp > top) { pl.ride.x *= top / sp; pl.ride.z *= top / sp; }
  },
  afterStep(dt) {
    const R = this.run, g = this.game, pl = g.player;
    if (!R) {
      if (!!(this.course && g.S && g.S.ending) !== this.open) this.sync(false);
      this.calmT = this.open && this.tiers() > (g.S.flags[SLED_TOLD] || 0) && this.ready() ? this.calmT + dt : 0;
      if (this.calmT > CALM) { this.calmT = 0; this.tell(); }
      return;
    }
    if (R.phase === 'count' || !g.playing) return;
    const off = Math.hypot(pl.pos.x - R.x, pl.pos.z - R.z), r = R.r;
    R.bonkT -= dt;
    // held: how long since the ride last got half a metre further. A moment of that and the snow slides Pip back to the
    // middle (beforeStep); two seconds of it and he is set down there
    if (r.s > R.far + 0.5) { R.far = r.s; R.held = 0; } else R.held += dt;
    if (R.held > 0.3 && R.slide <= 0) R.slide = 1;
    if (R.held > 2) { R.held = R.slide = 0; placeAt(this.shape, r.s, 0, at); pl.warp(at.x, at.z); r.d = 0; return; }
    if (off < 0.02) return;
    // something was in the way: the ride goes on from where Pip really is, slower
    const s0 = r.s;
    locate(this.shape, pl.pos.x, pl.pos.z, s0, 6, loc);
    if (!(Math.abs(loc.d) < 9)) return this.stop();   // carried right off the run
    r.s = Math.min(loc.s, s0); r.d = loc.d;
    r.v = Math.max(SLED.min, r.v - 30 * dt);
    if (R.bonkT <= 0) { sfx('bonk'); this.puff(8); if (!g.calmFx()) g.view.shake(0.15); }
    R.bonkT = 0.5;
  },
  gate(i, hit) {
    const q = this.course.gates[i];
    if (hit) { sfx('skyBell', { rate: 1 + i * 0.06 }); if (!this.game.calmFx()) this.game.fx.sparkle(q.x, q.y + 1.1, q.z, 0x9fdcff, 6, 0.8); return; }
    // missed: the bell only plinks, and its flags droop
    sfx('skyBell', { rate: 0.5 });
    this.droop[i] = 0.01;
    this.hud.say(t('ui.sled.late'), 1.1, true);
  },
  /** the finish line: the time, the best and the tiers are saved before any of their beats */
  crossed(R) {
    const g = this.game, S = g.S, ms = timeOf(R.r), par = this.course.par, F = (S.flags = S.flags || {}), old = F[SLED_BEST] || Infinity;
    if (ms < old) F[SLED_BEST] = ms;
    R.won = tiersFor(S, ms, par);
    for (const w of R.won) apply(S, w.effects);
    R.record = ms < old && old < Infinity;
    g.save(true);
    sfx(R.won.length || R.record ? 'fanfare' : 'sparkle');
    this.puff(12);
    this.hud.say(R.record ? t('ui.sled.record') : t('ui.sled.down'), COAST + 1);
    if (g.quests) g.quests.step({ type: 'SLED' });
  },
  /** Pip is off the tray: his time, then what the run earned */
  finish(R) {
    const g = this.game, r = R.r, ms = timeOf(r);
    this.stop();
    const lost = r.missed ? t(r.missed === 1 ? 'ui.sled.missed1' : 'ui.sled.missed', { n: r.missed, total: r.missed * (SLED.late / 1000) }) + ' ' : '';
    g.ui.showBanner(clock(ms), lost + this.goal());
    if (!this.lifted) g.ui.toast('✿ ' + t('ui.sled.back'));
    this.tell();
    g.ui.updateHud(g.S);
  },
  /** what there is still to beat: the next tier's time, or Frostbun's own */
  goal() {
    const n = this.tiers(), k = n < 2 ? n : 2;
    return t('ui.sled.goal' + (k + 1), { n: clock(this.course.par * SLED_TIERS[k].k) });
  },
  /** how many tiers the save has (they come in order: a time under one is under those before it) */
  tiers() { const F = this.game.S.flags || {}; let n = 0; while (n < SLED_TIERS.length && F[SLED_TIERS[n].flag]) n++; return n; },
  /** the beats of the tiers that have not had theirs, one thing after another */
  tell() {
    const g = this.game, F = g.S.flags, n = this.tiers(), told = F[SLED_TOLD] || 0;
    if (n <= told) return;
    if (told < 1) g.events.emit(EV.COLLECT, { kind: 'gem', value: SLED_GEMS });
    if (told < 2 && n > 1) g.ui.toast('✿ ' + t('ui.sled.chalked'));
    F[SLED_TOLD] = Math.min(n, 2);
    g.save(true);
    if (n < 3) return;
    const word = () => { F[SLED_TOLD] = 3; g.save(true); sfx('talk'); g.ui.say([t('home.frostbun.sled.2')], { name: BOSSES.peaks.name, portrait: BOSSES.peaks.key }); };
    if (!g.itemGetFor('nook_gift_sled_plaque', word)) word();
  },

  // ---------------------------------------------------------------- what it looks like
  /** the view eases round to face down the run while the player leaves the look alone */
  look(L, view) {
    if (!this.run || this.run.phase === 'count') return;
    const dt = L.dt;
    this.lookT = L.mouse > 1 || L.touch > 0 || L.pad > 0.05 ? 0.45 : Math.max(0, this.lookT - dt);
    if (this.lookT > 0) return;
    const r = this.run.r, s = clamp(r.s + 3 + r.speed * 0.35, 0, this.course.line.length - 1.01);
    placeAt(this.shape, s, 0, ahead);
    L.dyaw += angDiff(view.yaw, ahead.yaw) * (1 - Math.exp(-3.6 * dt));
    const slope = this.shape.slope[Math.min(this.shape.slope.length - 1, Math.round(s))];
    L.dpitch += (clamp(-Math.atan(slope) * 0.7 + DIP, -0.45, 0.1) - view.pitch) * (1 - Math.exp(-2.5 * dt));
  },
  /** a little snow thrown up behind the tray (less with Motion comfort) */
  puff(n) {
    const g = this.game, p = g.player.pos;
    if (g.calmFx()) n = Math.min(2, n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 0.5 + Math.random();
      g.fx.norm.spawn({ x: p.x - Math.sin(g.player.ride.yaw) * 0.6 + Math.sin(a) * 0.3, y: p.y + 0.08, z: p.z - Math.cos(g.player.ride.yaw) * 0.6 + Math.cos(a) * 0.3, vx: Math.sin(a) * s, vy: 0.6 + Math.random() * 1.1, vz: Math.cos(a) * s,
        grav: 5, drag: 2, life: 0.35 + Math.random() * 0.25, size: 0.09, size1: 0.22, color: 0xf4faff, alpha: 0.75, shape: SHAPE.SOFT });
    }
  },
  beforeCamera(alpha, dt) {
    const g = this.game, R = this.run, hold = g.clock.hold;
    this.low = damp(this.low, R ? 1 : 0, 7, dt);
    if (this.low < 0.001) this.low = 0;
    if (this.open && !hold) {   // a drooping flag, then all up again for the next ride
      let moved = false;
      for (let i = 0; i < this.droop.length; i++) if (this.droop[i] > 0 && this.droop[i] < 1) { this.droop[i] = Math.min(1, this.droop[i] + dt * 3); moved = true; }
      if (moved) this.hang();
    }
    if (!R) return;
    const pl = g.player, r = R.r, on = R.phase !== 'count';
    this.rush = damp(this.rush, r.boost > 0 ? 1 : 0, 9, dt);
    // Pip sits on the tray, leaning into the bend
    const lean = on ? clamp((pl.vel.y * Math.sin(pl.ride.yaw) - pl.vel.x * Math.cos(pl.ride.yaw)) * 0.045, -0.3, 0.3) : 0;
    this.lean = damp(this.lean || 0, lean, 8, dt);
    pl.inner.rotation.set(0.1 + this.rush * 0.22, 0, this.lean);
    pl.inner.position.y = -0.45 + 0.03;
    pl.arm.rotation.set(-0.9, 0, 0);
    pl.swordPivot.visible = false;
    if (pl.rig) { pl.rig.legL.rotation.x = pl.rig.legR.rotation.x = -1.25; pl.rig.armL.rotation.x = -0.9; }
    if (hold || !on) return;
    this.puffT -= dt * R.speed; this.hissT -= dt;
    if (this.puffT <= 0 && R.speed > 2) { this.puffT = g.calmFx() ? 6 : 1; this.puff(r.boost > 0 ? 4 : 2); }
    if (this.hissT <= 0 && R.speed > 2) { this.hissT = 0.42; sfx('slide', { vol: 0.25 + R.speed * 0.03, rate: 0.8 + R.speed * 0.03 }); }
  },
  afterCamera() {
    const R = this.run, g = this.game, T = this.tray;
    if (this.open) this.show();
    if (!R) return;
    const v = g.view, pl = g.player, p = pl.root.position, yaw = pl.ride.yaw, W = g.world;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), e = 0.45;
    const pitch = Math.atan2(W.hAt(p.x - fx * e, p.z - fz * e) - W.hAt(p.x + fx * e, p.z + fz * e), 2 * e);
    T.visible = v.shotW < 0.5;
    T.castShadow = v.bodyOut;
    if (v.bodyOut) {
      T.scale.setScalar(1.1);
      T.position.set(p.x, p.y + 0.03, p.z);
      T.rotation.set(pitch, yaw, this.lean || 0, 'YXZ');
    } else {
      // first person: its rim along the foot of the screen, held where the eye sees it whatever the slope and the look.
      // Drawn at CLOSE × its size and its distance it looks the same, and no hump of the hill comes between
      const c = g.camera, half = Math.tan((c.fov * Math.PI) / 360);
      T.scale.set(clamp(half * c.aspect * 1.85, 1.3, 2.3), 1.2, 1.3).multiplyScalar(CLOSE);
      T.position.set(0, -0.72 * half - 0.26, -0.62).multiplyScalar(CLOSE).applyQuaternion(c.quaternion).add(c.position);
      T.quaternion.copy(c.quaternion).multiply(_q.setFromEuler(_e.set(0.32 + this.rush * 0.06, 0, (this.lean || 0) * 0.8)));
    }
    this.hud.update(R.r);
  },
};
