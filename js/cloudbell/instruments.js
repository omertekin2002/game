// Three flower clocks, each pitched to a different note. Bell, clapper
// and petals swing about separate pivots. The brass frame faces the bridge.
import * as THREE from 'three';
import { GB } from '../toon.js';
import { TAU, lerp, smoothstep } from '../util.js';
import { BELLS, DOCK, HARP, HOME, flag } from './gardens.js';
import { C, bead, around, gem, hoop, line, petal, rosette, star, trim } from './art.js';

const { sin, cos, PI } = Math;
function calyx(b, color) {
  b.lathe([[0, 0], [1.12, 0], [1.11, 0.14], [0.86, 0.35], [0.62, 0.73], [0, 0.73]], C.chalk, { seg: 16 });
  b.cyl(0.77, 0.95, 0.25, C.jade, { ...trim, y: 0.36 });
  b.torus(1.05, 0.076, C.gold, { ...hoop, y: 0.16 });
  rosette(b, 0.87, 16, 0.37, color);
  b.torus(0.77, 0.074, C.honey, { ...hoop, y: 0.51 });
  const leaf = petal(1.06, 0.34, C.jade);
  for (let i = 0; i < 9; i++) {
    const a = (i + 0.5) / 9 * TAU;
    b.merge(leaf, { ...around(a, 0.42, 0.49), rx: 0.34 });
  }
  // Two spring stems hold the hanging bell, with a fan of leaves at
  // each shoulder. The pendants are large enough to see from the harp.
  for (const d of [-1, 1]) {
    const stem = [[d * 0.57, 0.5, -0.23], [d * 1.01, 1.46, -0.14], [d * 1.08, 2.5, -0.13], [d * 0.62, 3, -0.08], [0, 3.06, 0]];
    b.tube(stem, 0.109, C.jade, { rs: 8, tseg: 18 });
    b.tube(stem.map(([x, y, z]) => [x + d * 0.029, y, z + 0.094]), 0.034, C.gold, line);
    for (let j = 0; j < 3; j++) {
      b.sphere(1, [color, C.gold, C.chalk][j], {
        x: d * (1.23 - 0.02 * j), y: 2.84 - 0.17 * j, z: -0.077, rz: d * (0.94 - 0.44 * j),
        sx: 0.54 - 0.054 * j, sy: 0.131, sz: 0.13, ws: 10, hs: 6, glow: 0.28 });
    }
    b.sphere(0.208, C.brass, { ...bead, x: d * 1.058, y: 2.49 });
    b.sphere(0.157, color, { ...bead, x: d * 1.058, y: 2.49, z: 0.105, glow: 0.53 });
    b.tube([[d * 1.09, 2.48, -0.13], [d * 1.48, 2.24, -0.13], [d * 1.5, 1.9, -0.15]], 0.033, C.brass, line);
    gem(b, 0.109, color, { x: d * 1.5, y: 1.85, z: -0.15, sy: 2.45, glow: 0.55 });
  }
  b.sphere(0.36, color, { y: 3.12, sz: 0.48, glow: 0.49 });
  b.torus(0.34, 0.077, C.gold, { y: 3.12, ts: 20, rs: 6 });
  star(b, 0.24, C.honey, { y: 3.12, z: 0.2 });
  b.cyl(0.055, 0.036, 0.5, C.brass, { ...trim, y: 3.61, seg: 6 });
  gem(b, 0.165, C.honey, { y: 3.92, sy: 2.14, glow: 0.62 });
}

function shell(color) {
  const b = new GB();
  // A rolled lip and dark inner cup. The arch holds the handle at y=0.
  b.torus(0.126, 0.043, C.brass, { y: -0.069, ts: 14, rs: 5 });
  b.lathe([[0, -0.31], [0.29, -0.41], [0.4, -0.88], [0.51, -1.23], [0.67, -1.26]], C.cocoa, { seg: 24, outline: false });
  b.lathe([[0.68, -1.26], [0.6, -1.14], [0.48, -0.94], [0.43, -0.51], [0.38, -0.37], [0.24, -0.23], [0, -0.18]],
    color, { seg: 24, glow: 0.37 });
  for (const [r, y, k] of [[0.664, -1.252, 0.082], [0.534, -1.038, 0.041], [0.405, -0.428, 0.052], [0.183, -0.204, 0.061]]) {
    b.torus(r, k, C.gold, { ...hoop, y, glow: 0.41 });
  }
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    star(b, 0.165, C.white, { ...around(a, 0.458, -0.727), rx: 0.102, glow: 0.69 });
    b.sphere(0.06, C.honey, { ...bead, ...around(a + PI / 6, 0.453, -0.73), glow: 0.68 });
  }
  return b;
}

function blossom(art, root, color) {
  const b = petal(1.26, 0.43, color);
  b.tube([[0, 0.03, 0.12], [0, 0.121, 0.56], [0, 0.234, 0.93], [0, 0.35, 1.19]], 0.018, C.honey, line);
  b.sphere(0.054, C.honey, { ...bead, y: 0.35, z: 1.19, glow: 0.51 });
  const petals = art.own(new THREE.InstancedMesh(art.own(b.build().geo), art.mat, 9));
  petals.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.89, 0), 2);
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(petals);
  const hinge = new THREE.Object3D();
  let old;
  return k => {
    if (k === old) return;
    old = k;
    for (let i = 0; i < petals.count; i++) {
      const a = (i + 0.5) * TAU / petals.count;
      hinge.position.set(0.27 * sin(a), 0.56, 0.27 * cos(a));
      hinge.rotation.set(lerp(-0.62, 0.24, k) + 0.074 * cos(i * 2), a, 0.22 * (1 - k), 'YXZ');
      hinge.updateMatrix();
      petals.setMatrixAt(i, hinge.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  };
}

// The bell sends a tiny planet arcing back into its seat in the orrery.
function comet(art, bell) {
  const b = new GB();
  b.sphere(0.36, bell.color, { ...bead, glow: 0.91, ws: 14, hs: 9 });
  b.torus(0.52, 0.047, C.honey, { ...hoop, rx: 1.1, glow: 0.73 });
  const ball = art.paint(b, false);
  art.root.add(ball);
  const shine = new GB();
  gem(shine, 0.126, C.honey, { glow: 1 });
  const tail = art.own(new THREE.InstancedMesh(art.own(shine.build().geo), art.mat, 22));
  tail.frustumCulled = false;
  art.root.add(tail);
  const q = new THREE.Object3D();
  function point(o, u) {
    const t = smoothstep(0, 1, u);
    o.position.set(bell.x * (1 - t), lerp(bell.y + 2, HARP.y + 12.21, t) + 8.7 * sin(u * PI), bell.z * (1 - t));
  }
  return (t, calm) => {
    ball.visible = tail.visible = !calm && t >= 0 && t <= 2.47;
    if (!ball.visible) return;
    point(ball, Math.min(1, t * 0.5));
    ball.rotation.y = 3 * t;
    ball.scale.setScalar(smoothstep(0, 0.22, t) * (1 - smoothstep(1.82, 2.06, t)));
    for (let i = 0; i < tail.count; i++) {
      const u = (t - i * 0.021) * 0.5;
      point(q, u);
      const a = 4.2 * t + 0.73 * i;
      q.position.x += 0.2 * cos(a); q.position.z += 0.2 * sin(a);
      q.rotation.set(0, a, a * 0.45);
      q.scale.setScalar((1 - i / tail.count) * smoothstep(0, 0.12, u) * (1 - smoothstep(0.88, 1, u)));
      q.updateMatrix(); tail.setMatrixAt(i, q.matrix);
    }
    tail.instanceMatrix.needsUpdate = true;
  };
}

function flower(art, bell) {
  const root = new THREE.Group(), base = new GB(), pendulum = new GB();
  root.position.set(bell.x, bell.y, bell.z);
  root.rotation.y = Math.atan2(-bell.x, -bell.z);
  root.name = bell.name;
  calyx(base, bell.color);
  pendulum.cyl(0.035, 0.043, 0.88, C.brass, { ...trim, y: -0.42, seg: 6 });
  pendulum.sphere(0.172, C.honey, { y: -0.87, glow: 0.61 });
  const hook = art.paint(shell(bell.color)), clapper = art.paint(pendulum, false);
  hook.position.y = 2.88; clapper.position.y = -0.61;
  hook.add(clapper);
  root.add(art.paint(base), hook);
  art.root.add(root);
  const open = blossom(art, root, bell.color), arc = comet(art, bell);
  let elapsed = Infinity, lit = false;
  return {
    ring(fresh) { elapsed = 0; lit = fresh; },
    update(t, S, dt, calm) {
      elapsed += dt;
      const k = calm ? 0 : Math.exp(-2.74 * elapsed);
      const phase = elapsed === Infinity ? 0 : elapsed * 15;
      hook.rotation.z = (calm ? 0 : 0.055 * sin(t * 2 + bell.note)) + 0.51 * k * sin(phase);
      clapper.rotation.z = -k * 0.69 * sin(phase - 0.47);
      const on = S.flags[flag(bell)];
      open(!on ? 0 : calm || !lit ? 1 : smoothstep(0, 0.87, elapsed));
      arc(elapsed, calm || !lit);
    },
  };
}

export function instruments(art, ride) {
  const flowers = new Map(BELLS.map(b => [b.id, flower(art, b)]));
  // Nori and the original village bell are the return trip. Ride owns
  // these two models and reattaches them at the Great Tree on departure.
  const n = ride.nori, m = ride.mooring;
  m.group.position.set(HOME.x, DOCK.y, HOME.z); m.group.rotation.y = PI;
  ride.game.scene.add(n.root, m.group);
  return {
    ring(bell, fresh) { flowers.get(bell.id).ring(fresh); },
    update(t, S, dt, calm) {
      for (const f of flowers.values()) f.update(t, S, dt, calm);
      m.hook.rotation.z = calm ? 0 : sin(2.2 * t) * 0.092;
      n.root.position.set(HOME.x, DOCK.y + 3.32 + sin(1.86 * t) * 0.12, HOME.z + 1.29);
      n.root.rotation.set(0.184, PI + sin(t * 0.73) * 0.21, cos(t) * 0.06, 'YXZ');
      n.root.updateWorldMatrix(false, false);
      if (n.root.visible) n.animate(t, t * 2.84, 0, calm ? 0 : 0.39);
    },
  };
}
