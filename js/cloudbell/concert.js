// A tracking shot on Luma's daily circuit. Pitch, roll and tail motion
// belong to the animal. The camera travels on a separate, level arc.
import * as THREE from 'three';
import { GB } from '../toon.js';
import { clamp, lerp, smoothstep, TAU } from '../util.js';
import { C, gem } from './art.js';
import { makeWhale } from './whale.js';
import { fmtKeys, deviceKind } from '../hud/keys.js';

const { sin, cos, PI } = Math;
export const DURATION = 9.6;
const eye = new THREE.Vector3(), look = new THREE.Vector3();

// Circular ripples of little stars shed behind the flukes.
function stardust(art, root) {
  const b = new GB();
  gem(b, 0.148, C.honey, { sy: 2.01, glow: 1 });
  gem(b, 0.096, C.white, { sy: 2.46, rz: PI * 0.5, glow: 1 });
  const N = 100, sparks = art.own(new THREE.InstancedMesh(art.own(b.build().geo), art.mat, N));
  const pt = new THREE.Object3D();
  sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparks.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, -8), 21);
  root.add(sparks);
  return (t, calm) => {
    sparks.visible = !calm;
    if (calm) return;
    for (let i = 0; i < N; i++) {
      const u = (t * 0.174 + i * 0.379) % 1, a = i * 2.411 + u * 1.4;
      const r = 3.65 + (0.46 + 0.26 * sin(76 * i)) * (6 + 5 * u);
      pt.position.set(cos(a) * r + 4.6 * u * u, sin(a) * r * 0.92 + u * 2.5, 6.68 - u * 30);
      pt.rotation.set(0, i * 0.7 + t, 0.21 * sin(i + t));
      pt.scale.setScalar((0.7 + 0.48 * sin(t * 3.24 + i)) * sin(PI * u) * (i % 4 === 0 ? 1 : 0.49));
      pt.updateMatrix(); sparks.setMatrixAt(i, pt.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
  };
}

export function skyWhale(art) {
  const whale = makeWhale(art), root = whale.root, trail = stardust(art, root);
  let elapsed = 0;
  function update(dt, calm, concert) {
    elapsed = concert ? concert.time : elapsed + dt;
    const t = elapsed * (calm ? 0.55 : 1), a = t * 0.132 - 0.59;
    const x = 39 * sin(a), z = -39 * cos(a), y = 29 + 2.45 * sin(a * 3.0 + 1.38) + 0.81 * sin(t * 1.19);
    const yaw = PI / 2 - a;
    root.position.set(x, y, z);
    root.rotation.set(-0.105 * cos(a * 3 + 1.38) + 0.074 * sin(t * 1.3), yaw, 0.097 * cos(t * 0.8), 'YXZ');
    whale.animate(t); trail(t, calm);
  }
  return { root, update };
}

export function track(g, root, concert) {
  const t = concert.time, calm = g.ui.reduced;
  const narrow = clamp((1.41 - g.camera.aspect) / 0.95, 0, 1);
  const wide = smoothstep(0, DURATION - 0.36, t);
  const face = calm ? 0.73 : smoothstep(0.2, DURATION - 0.78, t);
  const angle = calm ? 1.03 : lerp(0.186, 1.44, wide);
  const fov = 45 + narrow * 31;
  const width = lerp(9.32, 15.58, face);
  const distance = Math.max(lerp(18.2, 25.8, face) + 1.6 * sin(PI * face), width / (Math.tan(fov * PI / 360) * g.camera.aspect));
  const yaw = root.rotation.y, z = lerp(3.14, -3.28, face);
  look.set(root.position.x + z * sin(yaw), root.position.y + 1.65 + 0.3 * face, root.position.z + z * cos(yaw));
  eye.set(look.x + distance * sin(angle + yaw), look.y + lerp(-1.3, 4.5, face), look.z + distance * cos(angle + yaw));
  if (!concert.shot) concert.shot = g.view.setShot({ pos: eye, look, fov, cut: true, priority: 3 });
  else g.view.shots.move(concert.shot, eye, look, null, fov);
}

export function recitalHud(g) {
  const card = document.createElement('div');
  card.id = 'whale-credit'; card.hidden = true;
  card.innerHTML = '<div><b>Luma</b><span>Keeper of the cloud sea</span></div><small></small>';
  const skip = card.querySelector('small');
  g.ui.hud.appendChild(card);
  let dev = '';
  return {
    show(on) {
      g.ui.root.classList.toggle('in-concert', on);
      card.hidden = !on;
      dev = '';
    },
    update(time) {
      card.hidden = !!g.ui.menu;
      card.classList.toggle('lefty', !!g.input.touchOn && !!g.settings.get('touchLeftHanded'));
      card.classList.toggle('credit', time > 0.48 && time < 4.62);
      const next = deviceKind(g.input.lastDevice);
      if (dev !== next) {
        dev = next;
        skip.hidden = dev === 'touch';
        skip.innerHTML = fmtKeys('{interact} Skip', { html: true });
      }
    },
  };
}
