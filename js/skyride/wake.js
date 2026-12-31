// What Nori leaves in the air, in one draw: a soft ribbon off each wing tip
// with a thinner one beside it, and the ring burst, a hoop of light with
// sparkles on it. The ribbons follow a short history of the actual wing tips
// in world space. A hard bank leaves its curve hanging in the air.
import * as THREE from 'three';
import { TAU, clamp, lerp, smoothstep } from '../util.js';
import { U } from '../toon.js';
import { RADIUS } from './course.js';

const N = 34, LIFE = 0.27, SEG = 72;
const BIG = 8, SMALL = 16, SPARKS = BIG + SMALL;
// how far down the wake each strand runs, how wide it swells (m, from one
// clear edge to the other: about 0.35 of the first is seen) and how far it leans in towards Nori by its end
const STRANDS = [[1, 0.44, 0], [0.62, 0.18, 0.4]];
const HOOP = 4 * STRANDS.length * N, STAR = HOOP + 2 * (SEG + 1), VERTS = STAR + 4 * SPARKS;
const HOLD = 0.35, DRIFT = 0.62;

export function createWake() {
  const geo = new THREE.BufferGeometry(), index = [];
  const attr = n => new THREE.BufferAttribute(new Float32Array(VERTS * n), n).setUsage(THREE.DynamicDrawUsage);
  const strip = (from, n) => { for (let i = 0; i < n; i++) { const k = from + 2 * i; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } };
  // look: across, along, what it is (0 ribbon, 1 hoop, 2 honey sparkle, 3 aqua sparkle), opacity
  const pos = attr(3), look = attr(4);
  geo.setAttribute('position', pos);
  geo.setAttribute('look', look);
  for (let s = 0; s < 2 * STRANDS.length; s++) strip(s * 2 * N, N - 1);
  const ribbons = index.length;
  strip(HOOP, SEG);
  for (let i = 0; i < SPARKS; i++) { const k = STAR + 4 * i; index.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  geo.setIndex(index);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uNight: U.uNight },
    vertexShader: `
      attribute vec4 look;
      varying vec4 vLook;
      void main() {
        vLook = look;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float uNight;
      varying vec4 vLook;
      void main() {
        const vec3 cream = vec3(1., .984, .902);
        vec3 c; float a, cover = 1.;
        if (vLook.z < .5) {
          float e = 1. - vLook.x * vLook.x;
          // aqua enough at the edges to be seen over pale sand, cream in the middle
          c = mix(vec3(.373, .812, .816), cream, smoothstep(.5, .95, e));
          a = smoothstep(0., .5, 1. - abs(vLook.x)) * mix(.5, .66, e) * (1. - .25 * uNight);
        } else if (vLook.z < 1.5) {
          float e = 1. - abs(vLook.x);
          c = mix(vec3(1., .831, .376), cream, smoothstep(.68, .92, e));
          a = smoothstep(0., .5, e); cover = .96;
        } else {
          vec2 q = abs(vLook.xy);
          float d = sqrt(q.x) + sqrt(q.y), body = 1. - smoothstep(.86, 1., d);
          float halo = max(0., 1. - length(q) * 1.5);
          c = mix(vLook.z < 2.5 ? vec3(1., .788, .247) : vec3(.498, .941, .863), cream, 1. - smoothstep(.45, .8, d));
          a = max(body, halo * halo * .45); cover = .85;
        }
        a *= vLook.w;
        gl_FragColor = vec4(c * a, a * cover);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'Wing trails'; mesh.frustumCulled = false; mesh.renderOrder = 4;
  mesh.visible = false;
  const vec = n => Array.from({ length: n }, () => new THREE.Vector3());
  const tracks = [vec(N), vec(N)], body = vec(N), time = new Float64Array(N), path = vec(N), was = vec(N);
  const width = new THREE.Vector3(), sight = new THREE.Vector3(), mid = new THREE.Vector3(), next = new THREE.Vector3();
  const right = new THREE.Vector3(), up = new THREE.Vector3(), ahead = new THREE.Vector3();
  const sx = new Float64Array(N), sy = new Float64Array(N), deep = new Float64Array(N), turn = new Float64Array(N), room = new Float64Array(N);
  let count = 0;

  function trails(now, amount, nori, eye) {
    if (amount < 0.025) { count = 0; return false; }
    if (now < time[0] || now - time[0] > LIFE) count = 0;
    // Sample by elapsed flight time. Pausing and high-refresh screens must
    // not shorten the trail. Always keep the first point glued to the tip.
    if (!count || now - time[0] >= LIFE / (N - 2)) {
      if (count < N) count++;
      for (let i = count - 1; i > 0; i--) {
        time[i] = time[i - 1]; body[i].copy(body[i - 1]);
        tracks[0][i].copy(tracks[0][i - 1]);
        tracks[1][i].copy(tracks[1][i - 1]);
      }
    }
    time[0] = now; body[0].copy(nori.root.position);
    while (count > 2 && now - time[count - 2] > LIFE) count--;
    for (let j = 0; j < 2; j++) nori.tip(j, tracks[j][0]);
    if (count < 2) return false;
    const span = Math.min(LIFE, now - time[count - 1]);
    if (span <= 0) return false;
    mid.addVectors(tracks[0][0], tracks[1][0]).multiplyScalar(0.5);
    ahead.subVectors(mid, eye).normalize();
    right.crossVectors(ahead, THREE.Object3D.DEFAULT_UP).normalize();
    up.crossVectors(right, ahead);
    for (let j = 0; j < 2; j++) {
      // even steps of age down the track, then the corners rounded off. Half of a wing's own beat is left out: the
      // way back is mostly Nori's flight
      const track = tracks[j], tip = track[0];
      for (let i = 0, k = 0; i < N; i++) {
        const t = now - span * i / (N - 1);
        while (k < count - 2 && time[k + 1] > t) k++;
        const f = clamp((time[k] - t) / Math.max(1e-6, time[k] - time[k + 1]), 0, 1);
        width.lerpVectors(body[k], body[k + 1], f).sub(body[0]).add(tip);
        path[i].lerpVectors(track[k], track[k + 1], f).lerp(width, 0.5);
      }
      for (let n = 0; n < 6; n++) {
        for (let i = 0; i < N; i++) was[i].copy(path[i]);
        for (let i = 1; i < N - 1; i++) path[i].addVectors(was[i - 1], was[i + 1]).multiplyScalar(0.25).addScaledVector(was[i], 0.5);
      }
      // The ribbon lies square to the way it runs on the screen. That way can double back when a wing turns over, so
      // its angle from the straight line tip to end is followed from the end forward and never goes far enough for the
      // two edges to change places.
      for (let i = 0; i < N; i++) {
        sight.subVectors(path[i], eye);
        deep[i] = Math.max(0.5, sight.dot(ahead)); sx[i] = sight.dot(right) / deep[i]; sy[i] = sight.dot(up) / deep[i];
      }
      const cx = sx[N - 1] - sx[0], cy = sy[N - 1] - sy[0], line = Math.atan2(cy, cx);
      let last = 0;
      for (let i = N - 1; i >= 0; i--) {
        const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), dx = sx[b] - sx[a], dy = sy[b] - sy[a];
        let at = Math.atan2(cx * dy - cy * dx, cx * dx + cy * dy);
        at += TAU * Math.round((last - at) / TAU);
        // how wide it may be before the inside of the bend folds
        room[i] = 0.7 * Math.hypot(dx, dy) / Math.max(1e-4, 2 * Math.abs(at - last)) * deep[i];
        turn[i] = last = at;
      }
      const lean = Math.sin(line) * sight.subVectors(mid, tip).normalize().dot(right) - Math.cos(line) * sight.dot(up);
      STRANDS.forEach(([reach, wide, aside], s) => {
        for (let i = 0; i < N; i++) {
          const f = i / (N - 1), at = f * reach * (N - 1), i0 = Math.min(N - 2, Math.floor(at)), g = at - i0;
          const pt = was[0].lerpVectors(path[i0], path[i0 + 1], g), bend = lerp(turn[i0], turn[i0 + 1], g);
          const way = line + clamp(bend, -1.2, 1.2);
          width.copy(right).multiplyScalar(Math.sin(way)).addScaledVector(up, -Math.cos(way));
          // a thread at the tip, full a third of the way back, a point at the end
          const swell = (0.07 + 0.93 * smoothstep(0, 0.36, f)) * (1 - f) * (1 + 0.5 * f) * 1.32;
          pt.addScaledVector(width, lean * aside * (0.12 + 0.88 * smoothstep(0, 1, f)));
          // in a steep turn a trail can cross the middle, where Pip sits: it is clear there
          const off = smoothstep(0.1, 0.24, Math.hypot(lerp(sx[i0], sx[i0 + 1], g), lerp(sy[i0], sy[i0 + 1], g)));
          const r = Math.min(wide * 0.5 * swell, room[i0]);
          const a = amount * off * (0.42 + 0.58 * smoothstep(0, 0.2, f)) * (1 - smoothstep(0.3, 1, f)) * (1 - 0.85 * smoothstep(1, 1.9, Math.abs(bend))) * (s ? 0.8 : 1);
          const k = 2 * (N * (2 * j + s) + i);
          pos.setXYZ(k, pt.x + width.x * r, pt.y + width.y * r, pt.z + width.z * r);
          pos.setXYZ(k + 1, pt.x - width.x * r, pt.y - width.y * r, pt.z - width.z * r);
          look.setXYZW(k, -1, f, 0, a); look.setXYZW(k + 1, 1, f, 0, a);
        }
      });
    }
    return true;
  }

  // The burst goes on with Nori, so all of it is seen before the camera has
  // passed the gate. Its middle stays open for Pip and the next ring.
  const hit = { at: -9, offset: new THREE.Vector3(), next: null };
  function burst(now, gate, nori, after) {
    hit.at = now; hit.next = after || null;
    hit.offset.set(gate.x, gate.y, gate.z).sub(nori);
  }
  function hoop(now, nori, yaw, eye, calm) {
    const t = Math.max(0, now - hit.at);
    if (t >= DRIFT || (calm && t >= HOLD)) return false;
    const k = Math.min(1, t / HOLD), out = 1 - (1 - k) * (1 - k), r = RADIUS * (calm ? 1.08 : 1 + 0.25 * out);
    mid.copy(nori).add(hit.offset);
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    const a = 0.9 * (1 - k * k);
    for (let i = 0; i <= SEG; i++) {
      const b = TAU * i / SEG, x = Math.cos(b), y = Math.sin(b);
      for (let e = 0; e < 2; e++) {
        const q = r + (e ? 0.17 : -0.17), v = HOOP + 2 * i + e;
        pos.setXYZ(v, mid.x + right.x * x * q, mid.y + y * q, mid.z + right.z * x * q);
        look.setXYZW(v, e ? 1 : -1, 0, 1, a);
      }
    }
    ahead.subVectors(mid, eye).normalize();
    sight.set(0, 1, 0);
    width.crossVectors(ahead, sight).normalize();
    up.crossVectors(width, ahead);
    const d = t / DRIFT, far = hit.next ? next.set(hit.next.x, hit.next.y, hit.next.z).sub(eye).length() : 0;
    if (far) next.divideScalar(far);
    for (let i = 0; i < SPARKS; i++) {
      // every third one is large; the two between sit a little in and out of the hoop
      const big = i % 3 === 0, own = (i * 0.618) % 1, b = TAU * (i + (big ? 0 : (own - 0.5) * 0.5)) / SPARKS + Math.PI / 2;
      const q = RADIUS * (1 + 0.25 * out) + (big ? 0 : (own - 0.5) * 0.7) + (0.5 + own) * d * (big ? 0.7 : 1.3);
      const x = mid.x + right.x * Math.cos(b) * q, y = mid.y + Math.sin(b) * q + d * d * -0.25, z = mid.z + right.z * Math.cos(b) * q;
      const size = calm ? 0 : (big ? 0.46 : 0.2 + 0.1 * own) * smoothstep(0, 0.12, d + 0.06) * (1 - smoothstep(0.35, 1, d) * 0.75);
      const turn = (own - 0.5) * 0.5 + d * (own < 0.5 ? -0.9 : 0.9), c = Math.cos(turn) * size, s = Math.sin(turn) * size;
      // none of them on the ring he looks for next
      const clear = far ? smoothstep(1.1, 1.6, sight.set(x, y, z).sub(eye).normalize().distanceTo(next) * far / RADIUS) : 1;
      const fade = (1 - smoothstep(0.5, 1, d)) * clear;
      for (let e = 0; e < 4; e++) {
        const u = e === 1 || e === 2 ? 1 : -1, v = e > 1 ? 1 : -1, p = u * c - v * s, h = u * s + v * c;
        pos.setXYZ(STAR + 4 * i + e, x + width.x * p + up.x * h, y + width.y * p + up.y * h, z + width.z * p + up.z * h);
        look.setXYZW(STAR + 4 * i + e, u, v, i % 2 ? 3 : 2, fade);
      }
    }
    return true;
  }

  function update(now, amount, nori, eye, yaw, calm) {
    if (now < hit.at - 0.1) hit.at = -9;   // (a new flight)
    const wings = trails(now, amount, nori, eye), ring = hoop(now, nori.root.position, yaw, eye, calm);
    mesh.visible = wings || ring;
    if (!mesh.visible) return;
    geo.setDrawRange(wings ? 0 : ribbons, (wings ? ribbons : 0) + (ring ? index.length - ribbons : 0));
    pos.needsUpdate = look.needsUpdate = true;
  }
  return { mesh, update, burst };
}
