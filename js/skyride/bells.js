// The village chime and its cousins over the island share a fluted shell,
// little brass wings and a star at the end of the clapper.
import * as THREE from 'three';
import { GB, toonMat, sharedOutline, meshWithOutline, weldIndexed } from '../toon.js';
import { addPaintedPart, starShape } from '../props.js';
import { TAU, smoothstep, clamp } from '../util.js';
import { RADIUS } from './course.js';

const gold = 0xffbc38, honey = 0xc57132, light = 0xffed91, bronze = 0x7a3e32;
const navy = 0x1a4267, sea = 0x138aa5, mint = 0x4cdebf, red = 0xd94445;
const small = { ws: 8, hs: 5, outline: false };
const ring = { rx: Math.PI / 2, ts: 16, rs: 5, outline: false };

function mesh(b, mat) {
  const { geo, ol } = b.build();
  return meshWithOutline({ geo: weldIndexed(geo), ol }, mat, sharedOutline('prop'), { cast: false });
}

function wing(b, side, x, y, size) {
  const w = new GB();
  for (let i = 0; i < 3; i++) {
    const h = 0.34 - i * 0.215, a = 0.65 - i * 0.23;
    w.sphere(1, i === 0 ? light : i === 1 ? gold : 0xff8d34, {
      x: side * (0.19 - 0.025 * i), y: h, sx: 0.42 - 0.062 * i, sy: 0.104, sz: 0.074, rz: side * a, glow: 0.37, ws: 10, hs: 6 });
  }
  w.sphere(0.167, gold, { ...small, y: 0.065, glow: 0.35 });
  w.sphere(0.108, sea, { ...small, y: 0.075, z: 0.097 });
  b.merge(w, { x, y, s: size });
}

function bell(b, blue) {
  b.torus(0.105, 0.035, bronze, { y: 0.426, ts: 12, rs: 5 });
  b.lathe([[0.35, -0.219], [0.294, -0.176], [0.262, -0.047], [0.237, 0.18], [0.18, 0.29], [0.09, 0.352], [0, 0.352]],
    0, { seg: 18, glow: blue ? 0.19 : 0.64, colorFn: (x, y) => blue ? y < -0.116 ? navy : y < 0.181 ? sea : mint : y < -0.115 ? honey : y < 0.181 ? gold : light });
  b.cyl(0.328, 0.356, 0.042, bronze, { y: -0.216, seg: 18 });
  b.torus(0.341, 0.036, gold, { ...ring, y: -0.211, glow: 0.36 });
  b.torus(0.268, 0.017, light, { ...ring, y: -0.076, glow: 0.43 });
  b.torus(0.209, 0.021, gold, { ...ring, y: 0.231, glow: 0.43 });
  b.sphere(0.095, red, { ...small, y: 0.34, sy: 0.61 });
  b.cyl(0.024, 0.025, 0.18, bronze, { y: -0.31, seg: 6, outline: false });
  b.sphere(0.109, gold, { y: -0.414, ws: 8, hs: 6, glow: 0.45 });
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU;
    b.shape(starShape(0.104, 0.055), 0.019, blue ? light : 0xfff4c6, {
      x: 0.257 * Math.sin(a), y: 0.066, z: 0.257 * Math.cos(a), ry: a, bevel: 0.008, outline: false, glow: 0.62 });
  }
  for (const side of [-1, 1]) wing(b, side, side * 0.25, 0.036, 0.75);
}

export function createBell() {
  const group = new THREE.Group();
  group.name = 'Sky bell'; group.userData.cull = { dist: 65, fade: 8 };
  const mast = new GB(), shell = new GB();
  const mat = toonMat({ glow: true, nightGlow: true, glowBase: 0.44, nightGlowAmt: 1.15 });
  if (addPaintedPart(mast, 'skybell_frame') && addPaintedPart(shell, 'skybell_bell')) {
    const hook = mesh(shell, mat);
    hook.position.y = 1.899;
    group.add(mesh(mast, mat), hook);
    return { group, hook };
  }
  // A little timber mooring embedded in the east root of the Great Tree.
  mast.cyl(0.58, 0.65, 0.27, 0xaf8460, { y: 0.1, seg: 10 });
  mast.cyl(0.478, 0.53, 0.128, navy, { y: 0.29, seg: 10 });
  mast.torus(0.482, 0.038, gold, { y: 0.34, ...ring });
  mast.cyl(0.42, 0.475, 0.116, 0x4fa599, { y: 0.396, seg: 10 });
  mast.cyl(0.37, 0.36, 0.047, 0x915439, { y: 0.478, seg: 12 });
  for (const d of [-1, 1]) {
    const x = 0.528 * d;
    mast.cyl(0.064, 0.087, 1.54, bronze, { x, y: 1, seg: 8 });
    for (const h of [0.38, 0.57, 1.61]) {
      mast.cyl(0.106, 0.11, 0.118, honey, { x, y: h, seg: 8, outline: false });
      mast.torus(0.111, 0.019, gold, { x, y: h + 0.035, ...ring });
    }
    mast.tube([[x, 1.72, 0], [x * 0.969, 1.929, 0], [x * 0.764, 2.105, 0], [0, 2.269, 0]], 0.082, bronze, { rs: 7 });
    for (let j = 0; j < 3; j++) mast.sphere(0.154, [0x449947, mint, 0x70b23a][j], { x: x * (1.04 + j * 0.24), y: 0.496 + j * 0.062, z: 0.067,
      sy: 0.43, sz: 0.51, sx: 1.45, rz: d * (1.4 - j * 0.42), ws: 8, hs: 5, outline: false });
    mast.sphere(0.108, gold, { x, y: 1.64, z: 0.087, ...small, glow: 0.34 });
    // Silk streamers either side of the arch.
    mast.tube([[x * 0.8, 2.08, 0], [x * 1.27, 1.92, -0.07], [x * 1.416, 1.527, -0.23], [x * 1.72, 1.36, -0.46]], 0.055, red, { rs: 4, outline: false });
    mast.sphere(0.077, gold, { x: x * 1.7, y: 1.36, z: -0.46, ...small });
  }
  mast.torus(0.174, 0.048, gold, { y: 2.251, z: 0, ts: 15, rs: 5, glow: 0.49 });
  mast.shape(starShape(0.142, 0.07), 0.072, light, { y: 2.251, z: 0.049, glow: 0.55 });
  mast.cyl(0.024, 0.024, 0.288, bronze, { y: 1.956, seg: 5 });
  bell(shell, true);
  const chime = mesh(shell, mat), hook = new THREE.Group();
  hook.position.y = 1.899; chime.position.y = -0.586; chime.scale.setScalar(1.1);
  hook.add(chime); group.add(mesh(mast, mat), hook);
  return { group, hook };
}


function gateModel() {
  const b = new GB(), chime = new GB();
  bell(chime, false);
  b.merge(chime, { s: 1.53 });
  // Double filigree with a pearly inner rim. The open centre leaves a clear
  // view through to the next ring, even when the camera reaches the gate.
  b.torus(RADIUS, 0.119, gold, { ts: 64, rs: 6, glow: 0.88 });
  b.torus(RADIUS + 0.21, 0.04, light, { ts: 64, rs: 4, glow: 0.77, outline: false });
  b.torus(RADIUS - 0.128, 0.03, 0xfffcc8, { ts: 64, rs: 4, glow: 0.9, outline: false });
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU, x = Math.cos(a) * RADIUS, y = Math.sin(a) * RADIUS;
    if (i % 3 === 0) {
      b.sphere(0.353, navy, { x, y, sx: 0.87, rz: a, ws: 8, hs: 5 });
      b.shape(starShape(0.356, 0.183), 0.094, gold, { x, y, z: -0.27, bevel: 0.023, glow: 0.57, outline: false });
    } else b.add(new THREE.OctahedronGeometry(0.195), light, { x, y, sx: 1.45, rz: a, glow: 0.9, outline: false });
  }
  for (const d of [-1, 1]) wing(b, d, d * (RADIUS + 0.29), 0.1, 1.69);
  return mesh(b, toonMat({ glow: true, glowBase: 0.91, nightGlow: true, nightGlowAmt: 0.5, rim: 0.4 }));
}

// A few points of light trace the approaching bend. One dynamic buffer, with
// colour from each point's distance down the course. No per-point objects.
function trail() {
  const N = 58, geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const size = new THREE.BufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pos); geo.setAttribute('weight', size);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uScale: { value: 480 } },
    vertexShader: `
      attribute float weight;
      uniform float uScale;
      varying float vW;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * p;
        gl_PointSize = clamp(uScale * 0.65 / max(1., -p.z), 4., 50.) * weight;
        vW = weight;
      }`,
    fragmentShader: `
      varying float vW;
      void main() {
        vec2 q = abs(gl_PointCoord - 0.5) * 2.;
        float halo = smoothstep(0., 1., 1. - length(q));
        float star = 1. - smoothstep(0.58, 0.86, sqrt(q.x) + sqrt(q.y));
        gl_FragColor = vec4(mix(vec3(1., 0.69, 0.08), vec3(1., 1., 0.85), star), (halo * 0.69 + star) * vW);
      }`,
  });
  const points = new THREE.Points(geo, mat); points.frustumCulled = false; points.renderOrder = 3;
  const p = {};
  function update(f, course, scale) {
    mat.uniforms.uScale.value = scale;
    let k = Math.max(0, f.next - 1);
    for (let i = 0; i < N; i++) {
      const s = (Math.floor(f.distance / 1.9) + i + 1) * 1.9;
      while (course.gates[k] && course.gates[k].dist < s) k++;
      const a = course.gates[k - 1], b = course.gates[k];
      const t = smoothstep(a?.dist ?? 0, b?.dist ?? course.length, s);
      const x = (a?.side || 0) * (1 - t) + (b?.side || 0) * t;
      const y = (a?.up || 0) * (1 - t) + (b?.up || 0) * t;
      course.sample(s, x, y, p);
      pos.setXYZ(i, p.x, p.y, p.z);
      const k0 = smoothstep(1.25, 6, s - f.distance) * (1 - smoothstep(65, 108, s - f.distance)) * smoothstep(16, 38, course.length - s);
      size.setX(i, k0 * (0.86 + 0.24 * Math.sin(s * 2 - f.time * 4.1)));
    }
    size.needsUpdate = pos.needsUpdate = true;
  }
  return { points, update };
}

export function createGates() {
  const group = new THREE.Group(), model = gateModel(), guide = trail();
  group.name = 'Bellwind'; group.userData.cull = { dist: Infinity };
  const rings = [model, model.clone(), model.clone()];
  group.add(...rings, guide.points);
  group.visible = false;
  function update(f, course, scale) {
    group.visible = true;
    guide.update(f, course, scale);
    for (let i = 0; i < rings.length; i++) {
      const gate = course.gates[f.next + i], ring = rings[i];
      ring.visible = !!gate;
      if (!gate) continue;
      ring.position.set(gate.x, gate.y, gate.z);
      ring.rotation.set(-gate.pitch, gate.yaw, 0, 'YXZ');
      const dist = gate.dist - f.distance;
      ring.scale.setScalar(clamp((141 - dist) * 0.028, 0, 1));
    }
  }
  return { group, update };
}
