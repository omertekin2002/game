// Two tapered ribbons, in a single draw. Keep a short history of the actual
// wing tips in world space. A hard bank leaves its curve hanging in the air.
import * as THREE from 'three';
import { clamp, smoothstep } from '../util.js';

const N = 34, LIFE = 0.31;

export function createWake() {
  const geo = new THREE.BufferGeometry(), index = [];
  const attr = n => new THREE.BufferAttribute(new Float32Array(4 * N * n), n).setUsage(THREE.DynamicDrawUsage);
  const pos = attr(3), uv = attr(2);
  geo.setAttribute('position', pos);
  geo.setAttribute('uv', uv);
  for (let i = 0; i < N - 1; i++) for (const j of [0, 2]) {
    const k = 4 * i + j;
    index.push(k, k + 1, k + 4, k + 1, k + 5, k + 4);
  }
  geo.setIndex(index);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
    uniforms: { strength: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float strength;
      void main() {
        float edge = abs(vUv.x);
        float line = 1. - smoothstep(0.07, 0.33, edge);
        vec3 hue = mix(vec3(0.12, 0.94, 0.93), vec3(1., 1., 0.86), line);
        float fade = (1. - edge) * (1. - vUv.y);
        gl_FragColor = vec4(hue, strength * fade * (0.49 + 0.5 * line));
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'Wing trails'; mesh.frustumCulled = false; mesh.renderOrder = 4;
  mesh.visible = false;
  const tracks = [[], []], time = new Float64Array(N);
  for (const track of tracks) for (let i = 0; i < N; i++) track.push(new THREE.Vector3());
  const width = new THREE.Vector3(), sight = new THREE.Vector3();
  let count = 0;
  function update(now, amount, nori, eye) {
    mesh.visible = false;
    if (amount < 0.025) { count = 0; return; }
    if (now < time[0] || now - time[0] > LIFE) count = 0;
    // Sample by elapsed flight time. Pausing and high-refresh screens must
    // not shorten the trail. Always keep the first point glued to the tip.
    if (count < 2 || now - time[1] >= LIFE / (N - 2)) {
      count = Math.min(N, count + 1);
      for (let i = count - 1; i > 0; i--) {
        time[i] = time[i - 1];
        for (const track of tracks) track[i].copy(track[i - 1]);
      }
    }
    time[0] = now;
    while (count > 2 && now - time[count - 2] > LIFE) count--;
    for (let j = 0; j < 2; j++) {
      const track = tracks[j];
      nori.tip(j, track[0]);
      for (let i = 0; i < count; i++) {
        const pt = track[i], age = clamp((now - time[i]) / LIFE, 0, 1);
        const radius = (0.041 + 0.12 * smoothstep(0, 0.23, age)) * (1 - age * age);
        sight.subVectors(eye, pt);
        width.subVectors(track[Math.max(0, i - 1)], track[Math.min(count - 1, i + 1)]);
        width.cross(sight).setLength(radius);
        const k = 4 * i + 2 * j;
        pos.setXYZ(k, pt.x + width.x, pt.y + width.y, pt.z + width.z);
        pos.setXYZ(k + 1, pt.x - width.x, pt.y - width.y, pt.z - width.z);
        uv.setXY(k, -1, age); uv.setXY(k + 1, 1, age);
      }
    }
    pos.needsUpdate = uv.needsUpdate = true;
    geo.setDrawRange(0, (count - 1) * 12);
    mat.uniforms.strength.value = amount;
    mesh.visible = count > 1;
  }
  return { mesh, update };
}
