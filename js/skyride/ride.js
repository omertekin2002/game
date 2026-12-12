// The village bell is a normal Use target. Only the render rig leaves the
// plaza. The grounded player remains the source of truth for every save.
import * as THREE from 'three';
import { sfx } from '../core.js';
import { TAU, angDiff, clamp, lerp, smoothstep } from '../util.js';
import { createNori } from './nori.js';
import { createBell, createGates } from './bells.js';
import { BEST, COUNT, LAUNCH, RADIUS, advance, installBell, makeCourse, newFlight } from './course.js';
import { createRideHud } from './hud.js';
import { createWake } from './wake.js';
import { createAirship } from './airship.js';
import { createTicket } from './ticket.js';
import { PASS, SONG } from '../cloudbell/gardens.js';

const notes = [0, 4, 7, 9, 7, 4, 2, 4, 7, 12, 9, 7, 4, 2, 4, 7, 9, 12];
const chime = (i) => sfx('skyBell', { rate: 2 ** (notes[i] / 12) });
const at = {}, ahead = {}, behind = {}, horizon = {};
const eye = new THREE.Vector3(), look = new THREE.Vector3(), seat = new THREE.Vector3();

// Ease from a three-quarter portrait to a chase view on the open side of
// the plaza. Follow the course more closely than the rider, so steering has
// visible travel on screen. The horizon stays level, even on a hard bank.
function camera(game, course, f, p, calm, arrival) {
  const aspect = game.camera.aspect;
  const narrow = clamp((1.32 - aspect) / 0.86, 0, 1);
  const intro = 1 - smoothstep(0.65, 3.72, f.time);
  const dock = 1 - smoothstep(0, 15, f.distance);
  const cruise = smoothstep(0, 32, f.distance) * (1 - arrival);
  const d = f.distance;
  course.sample(d + 12, 0, 0, ahead);
  course.sample(d - 5, 0, 0, behind);
  const heading = Math.atan2(ahead.x - behind.x, ahead.z - behind.z);
  const yaw = p.yaw + angDiff(p.yaw, heading) * 0.79 - (calm ? 0.92 * dock : 2.86 * intro);
  // Look across a long enough section to avoid lurching at every crest.
  course.sample(d + 24, 0, 0, horizon);
  const pitch = Math.atan2(horizon.y - behind.y, Math.max(19, Math.hypot(horizon.x - behind.x, horizon.z - behind.z)));
  const fov = 46 + 8 * cruise + 27 * narrow + f.boost * game.view.feel.comfort.speed * 4;
  const portrait = Math.max(intro, arrival);
  const back = Math.max(9.45 - portrait * 3.65, 4.28 / (Math.tan(fov * Math.PI / 360) * aspect));
  const height = lerp(4.45, calm ? 3.2 : 1.1, portrait) - Math.sin(pitch) * back * 0.84 * (1 - dock);
  const offset = (0.25 - narrow * 0.16) * smoothstep(8, 35, Math.min(d, course.length - d));
  const cx = p.x + Math.cos(p.yaw) * f.side * offset, cz = p.z - Math.sin(p.yaw) * f.side * offset;
  const cy = p.y - f.up * 0.72 * offset;
  eye.set(cx - Math.sin(yaw) * back, cy + height, cz - Math.cos(yaw) * back);
  look.set(cx, cy + lerp(0.47, 1.48 + narrow * 0.84, 1 - portrait), cz);
  return fov;
}

// Throw sparks from the circumference. Even a dead-centre catch leaves
// Pip and the next gate readable through the open middle.
function scatter(game, gate) {
  const N = game.ui.reduced ? 6 : 29, c = Math.cos(gate.yaw), s = Math.sin(gate.yaw);
  for (let i = 0; i < N; i++) {
    const a = TAU * i / N, r = RADIUS * (0.85 + 0.18 * Math.cos(a * 5));
    const x = r * Math.cos(a), y = r * Math.sin(a);
    game.fx.sparkle(gate.x + x * c, gate.y + y, gate.z - x * s, i % 3 ? 0xffef91 : 0x88ffe1, 1, 0.23);
  }
}

// Interpolate just the continuous channels. Ring hits, score and the
// end-of-course decision are always owned by the fixed step.
const channels = ['time', 'distance', 'side', 'up', 'vx', 'vy', 'boost', 'phase', 'docked'];
function copyMotion(a, b) { for (const key of channels) a[key] = b[key]; }

export default {
  name: 'skyride',
  attach(game) {
    this.game = game;
    game.skyride = this;
    this.hud = createRideHud(game);
    game.ui.rideMenu = createTicket(game.ui, trip => {
      if (trip === 'circuit') return this.launch();
      if (!game.realms.refuse()) sfx('skyLift');
      game.realms.enter('cloudbell', 'quay', 'skyride').then(r => {
        if (!r.ok) game.ui.toast('Nori is waiting. Try ringing again.');
      });
    });
    this.previous = {}; this.frame = {};
    this.flight = null; this.shot = 0;
    this.onWorld(game.world);
  },

  // Keep one copy of the models for the session, detached in other realms.
  // Route samples are particular to a world and never travel with the models.
  onWorld(W) {
    this.reset();
    this.course = this.bell = null;
    if (this.mooring) {
      this.mooring.group.removeFromParent();
      this.nori.root.removeFromParent();
      this.airship.root.removeFromParent();
      this.gates?.group.removeFromParent();
    }
    if (W.realm !== 'home' || !W.greatTree) return;
    this.mooring ||= createBell();
    this.nori ||= createNori();
    this.airship ||= createAirship();
    this.nori.root.userData.cull = { dist: 64, fade: 10 };
    const b = this.bell = installBell(W);
    this.mooring.group.position.set(b.x, b.y, b.z);
    this.mooring.group.rotation.y = -0.44;
    this.game.scene.add(this.mooring.group, this.nori.root, this.airship.root);
    this.game._sceneDirty = true;
    this.idle(0);
  },
  onSession() { this.reset(); },
  onTitle() { this.reset(); },
  onModal() { this.hud.resetKeys(); },

  reset() {
    const g = this.game, pl = g.player;
    if (g.ui.menu === 'skyride') g.ui.closeMenu(true);
    if (this.flight) {
      this.flight = null;
      if (this.shot) g.view.clearShot(this.shot);
      this.shot = 0;
      this.gates.group.visible = false;
      this.hud.display(false);
      pl.swordPivot.visible = true;
      pl.root.rotation.set(0, pl.facing, 0, 'XYZ');
      g.view.snap();
    }
    if (this.nori) {
      this.nori.reward.visible = g.S?.flags?.[BEST] === COUNT;
      this.nori.reward.scale.setScalar(1);
      this.nori.starlight(!!g.S?.flags?.[SONG]);
    }
    this.ringTime = 0;
  },
  idle(t) {
    const n = this.nori, b = this.bell;
    const calm = this.game.ui.reduced;
    n.root.position.set(b.x + 1.17, b.y + 3.24 + Math.sin(t * 1.83) * (calm ? 0.055 : 0.14), b.z + 0.67);
    n.root.rotation.set(0.19 + Math.cos(t * 1.83) * 0.045, -0.77 + Math.sin(t * 0.58) * 0.12, 0.041 * Math.sin(t), 'YXZ');
    n.root.updateWorldMatrix(false, false);
    n.animate(t, t * 2.84, 0, calm ? 0 : 0.38);
  },

  board() {
    const g = this.game;
    if (!this.bell || !g.playing || g.fight || !g.player.grounded || g.player.frozen || g.toolHeld) return;
    if (g.S.flags[PASS] || g.S.flags[BEST]) g.ui.rideMenu.open(g.S);
    else this.launch();
  },
  launch() {
    const g = this.game;
    if (!this.bell || !g.playing || g.fight || !g.player.grounded || g.player.frozen || g.toolHeld) return;
    g.clearPresses();
    g.releaseLock();
    g.player.prev.copy(g.player.pos);
    g.target = null;
    g.save(true);
    this.ringTime = 1;
    chime(0);
    this.course ||= makeCourse(g.world);
    if (!this.gates) {
      this.gates = createGates();
      this.wake = createWake();
      this.gates.group.add(this.wake.mesh);
    }
    if (!this.gates.group.parent) {
      g.scene.add(this.gates.group);
      g._sceneDirty = true;
    }
    g.fadeOutIn(0.32, () => {
      const f = this.flight = newFlight();
      f.phase = 0; f.docked = 0;
      copyMotion(this.previous, f);
      g.player.swordPivot.visible = false;
      this.hud.display(true);
    });
  },
  land() {
    const g = this.game, f = this.flight;
    if (!f || g.trans || g.leaving) return;
    g.fadeOutIn(0.33, () => {
      this.reset();
      this.idle(g.time);
    }, () => {
      if (f.next !== COUNT) return;
      const title = f.perfect ? 'Nori’s crown!' : f.record ? 'New best!' : 'Bellwind circuit';
      g.ui.showBanner(f.unlocked ? 'Cloudbell Gardens open!' : title, f.unlocked ?
        f.score + '/' + COUNT + ' chimes · Ring the bell again to visit' : f.score + ' of ' + COUNT + ' chimes');
    });
  },
  step(dt) {
    const g = this.game, f = this.flight;
    if (g.leaving || g.trans?.phase === 'out') return;
    copyMotion(this.previous, f);
    if (f.done) {
      f.docked += dt;
      f.phase += dt * 2.84;
      if (f.perfect && f.docked >= 1.05 && this.previous.docked < 1.05) {
        const p = this.nori.root.position;
        g.fx.sparkle(p.x, p.y + 0.99, p.z, 0xffe669, g.ui.reduced ? 5 : 25, 1.47);
        sfx('fanfare');
      }
      if (f.docked >= 2.94) this.land();
      return;
    }
    const event = advance(f, this.course, dt, g.input.axis(), g.input.held('jump'));
    f.phase += dt * (3.18 + f.boost * 2.2);
    if (this.previous.time < LAUNCH && f.time >= LAUNCH) sfx('skyLift');
    if (event?.hit) {
      chime(event.gate.i);
      scatter(g, event.gate);
    }
    // Once the last ring has been judged, the final glide is optional.
    // Landing or quitting during it must preserve the score and unlocks.
    if (event && f.next === COUNT) {
      f.unlocked = !g.S.flags[PASS] && !g.S.flags[BEST];
      g.S.flags[PASS] = true;
      f.record = f.score > (g.S.flags[BEST] || 0);
      f.perfect = f.record && f.score === COUNT;
      if (f.record) g.S.flags[BEST] = f.score;
      this.nori.reward.visible = g.S.flags[BEST] === COUNT;
      g.save(true);
      sfx('sparkle');
      this.hud.say(f.perfect ? 'A crown for Nori!' : f.unlocked ? 'Cloudbell Gardens open!' : 'Welcome home!', Infinity);
    }
  },
  beforeCamera(alpha, dt) {
    if (!this.bell) return;
    const g = this.game, f = this.flight, n = this.nori, root = n.root;
    if (!g.clock.hold) this.airship.update(g.time, g.ui.reduced);
    if (this.mooring.group.visible) {
      this.ringTime = Math.max(0, this.ringTime - dt);
      this.mooring.hook.rotation.z = 0.08 * Math.sin(g.time * 2.1) + this.ringTime * Math.sin(this.ringTime * 23) * 0.51;
    }
    if (!f) {
      if (root.visible && !g.clock.hold) this.idle(g.time);
      return;
    }
    const frame = this.frame;
    for (const key of channels) frame[key] = lerp(this.previous[key], f[key], alpha);
    frame.next = f.next;
    const calm = g.ui.reduced;
    const p = this.course.sample(frame.distance, frame.side, frame.up, at);
    const depart = smoothstep(0.24, 1.92, frame.time);
    const remaining = this.course.length - frame.distance;
    const arrival = smoothstep(-0.97, 1.26, frame.docked - remaining / 6.3);
    const cruise = smoothstep(8, 39, Math.min(frame.distance, remaining));
    const turn = frame.vx / 8.8 * cruise;
    const roll = (p.bank + turn * 0.44 - 0.21 * Math.sin(Math.PI * arrival)) * (calm ? 0.47 : 1);
    const pitch = (p.pitch * 0.78 + frame.vy * 0.029 * cruise) * depart * smoothstep(0, 9, remaining);
    root.position.set(p.x, p.y + Math.sin(frame.phase - 1.2) * (calm ? 0.024 : 0.086), p.z);
    root.rotation.set(-pitch, p.yaw - turn * 0.18 + 0.16 * (1 - depart) + Math.PI * arrival, roll, 'YXZ');
    // The distance culler runs before Three's scene traversal, also on
    // frames that skip the GPU passes. Feed it the new pose immediately.
    root.updateWorldMatrix(false, false);
    n.animate(frame.time + frame.docked, frame.phase, turn, calm ? 0.08 : 0.43 + frame.boost * 0.51);
    if (f.perfect && !calm) {
      const k = smoothstep(0.78, 1.33, frame.docked);
      n.reward.scale.setScalar(k + 0.17 * Math.sin(k * Math.PI));
    }
    const pl = g.player;
    seat.set(0, 0.593, -0.214).applyQuaternion(root.quaternion);
    pl.root.position.copy(root.position).add(seat);
    pl.root.quaternion.copy(root.quaternion);
    pl.inner.rotation.set(0.16 + frame.boost * 0.21, -turn * 0.23, roll * 0.21);
    pl.arm.rotation.x = -1.08;
    if (pl.rig) {
      pl.rig.armL.rotation.x = -1.08;
      pl.rig.legL.rotation.x = pl.rig.legR.rotation.x = -0.79;
    }
    const fov = camera(g, this.course, frame, p, calm, arrival);
    if (!this.shot) this.shot = g.view.setShot({ pos: eye, look, fov, cut: true, priority: 3 });
    else g.view.shots.move(this.shot, eye, look, null, fov);
    this.gates.update(frame, this.course, g.view.px);
    this.wake.update(frame.time, frame.boost * g.view.feel.comfort.speed * cruise, n, eye);
  },
  afterCamera() {
    if (this.flight) this.hud.update(this.flight);
    else this.hud.pointTo(this.bell);
  },
};
