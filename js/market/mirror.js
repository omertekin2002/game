// Tansy's miniature garden stage. A separate, very small scene drawn by
// the existing renderer while the wardrobe holds the adventure still.
import * as THREE from 'three';
import { makeModel } from '../assets.js';
import { instRig, pipDef } from '../models.js';
import { GB, toonMat, meshWithOutline, sharedOutline } from '../toon.js';
import { mulberry32, TAU } from '../util.js';
import { addPaintedPart, starShape } from '../props.js';
import { satchel } from '../satchel.js';
import { boundFlowers, flipFaces, rosette, styles, flowerSlot } from './flowers.js';

const { sin, cos, PI } = Math;
const gold = 0xfeb43b, lemon = 0xffe694, ivory = 0xffedcc, rose = 0xea5258;
const green = 0x267965, teal = 0x168885;
const fine = { rs: 5, tseg: 42, outline: false };
const bead = { ws: 7, hs: 5, outline: false };

function backdrop() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { centre: { value: new THREE.Vector2() }, size: { value: new THREE.Vector2() } },
    vertexShader: `
      varying vec2 v;
      void main() {
        v = uv;
        gl_Position = vec4(position.xy, .999, 1.);
      }`,
    fragmentShader: `
      uniform vec2 centre, size;
      varying vec2 v;
      void main(){
        vec2 p = (v - centre) * size;
        float r = length(p);
        float glow = 1. - smoothstep(.27, 1.58, r);
        vec3 sky = mix(vec3(.064,.405,.413), vec3(.372,.807,.681), v.y*.65 + glow*.35);
        sky = mix(sky,vec3(.905,.980,.708),glow*.72);
        float a = atan(p.y,p.x);
        sky += .036 * smoothstep(-.07,.07,sin(26.*a + .07)) * glow;
        // Small woven diamonds on the darker part of the cloth.
        vec2 weave = abs(fract(mat2(1.,-1.,1.,1.) * p * 6.2) - .5);
        sky += (.035 + .04 * smoothstep(.45,.95,r)) * (1. - smoothstep(.045,.073,max(weave.x,weave.y)));
        sky *= 1. - .128 * smoothstep(.24,.75,length(v-.5));
        gl_FragColor=vec4(sky,1.);
      }`,
    depthWrite: false, depthTest: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  m.frustumCulled = false;
  m.renderOrder = -100;
  return m;
}

function stand() {
  const b = new GB();
  // A low lacquered hat box with a velvet cushion and a stitched rim.
  for (const [top, bottom, h, y, c] of [
    [0.513, 0.536, 0.047, -0.189, gold], [0.512, 0.513, 0.14, -0.105, 0xcf3c55],
    [0.546, 0.54, 0.047, -0.048, rose], [0.51, 0.53, 0.03, -0.015, ivory],
  ]) b.cyl(top, bottom, h, c, { y, seg: 56 });
  for (const y of [-0.068, -0.161]) b.torus(0.518, 0.009, gold, { y, rx: PI / 2, ts: 56, rs: 5, outline: false });
  b.torus(0.46, 0.014, 0xfcbd6f, { rx: PI / 2, ts: 56, rs: 5, outline: false });
  for (let i = 0; i < 40; i++) {
    const a = i * TAU / 40;
    b.box(0.032, 0.032, 0.012, i % 2 ? lemon : ivory, {
      x: sin(a) * 0.515, y: -0.116, z: cos(a) * 0.515, rz: PI / 4, ry: a, order: 'YXZ', outline: false });
    if (i % 2) b.sphere(0.014, ivory, { ...bead, x: sin(a) * 0.489, y: 0.004, z: cos(a) * 0.489 });
  }
  // Nested soft contact tones under Pip's boots.
  for (let j = 0; j < 3; j++) {
    b.cyl(0.31 - j * 0.055, 0.31 - j * 0.055, 0.001, [0xf4dbb9, 0xe9c29c, 0xc48e71][j],
      { y: 0.001 + j * 0.001, z: -0.009, sz: 0.62, seg: 36, outline: false });
  }
  return b.build();
}

function arbor() {
  const b = new GB(), rng = mulberry32(10101);
  const path = (r, z, wave = 0) => Array.from({ length: 81 }, (_, i) => {
    const a = i / 80 * TAU, d = r + wave * sin(a * 16);
    return [d * sin(a), 0.38 + d * cos(a), z];
  });
  b.tube(path(0.64, -0.395), 0.032, green, { ...fine, tseg: 100, rs: 9 });
  b.tube(path(0.649, -0.359, 0.015), 0.0075, gold, { ...fine, tseg: 144 });
  b.tube(path(0.701, -0.42), 0.0068, lemon, { ...fine, tseg: 96 });
  for (let j = 0; j < 54; j++) {
    const a = j * TAU / 54;
    if (Math.abs(sin(a)) < 0.484 && cos(a) < 0) continue;
    const x = sin(a) * 0.64, y = 0.38 + cos(a) * 0.64;
    const spread = Math.abs(sin(a)) * 0.04 + (1 - cos(a)) * 0.04;
    const flip = j % 2 ? 1 : -1;
    const offset = spread * (0.33 + rng() * 0.46) * flip;
    const u = x + sin(a) * offset, v = y + cos(a) * offset;
    b.ico(1, [0x45892f, 0x85c345, 0x64baa0, green][j % 4], {
      x: u, y: v, z: -0.39, sx: 0.055 + spread * 0.42, sy: 0.028 + spread * 0.18, sz: 0.023,
      rx: 0.54, rz: -a + 0.715 * flip, order: 'ZXY', detail: 1, outline: false });
    if (j % 3 === 0 && Math.abs(sin(a)) > 0.53) {
      // Seat the new cushions on the arch leaves, including the outer row.
      b.sphere(.033, green, { ...bead, x: u, y: v, z: -.359 });
      rosette(b, styles[1 + j / 3 % 3], 0.046 + 0.041 * rng(), u, v, -0.329, -x * 0.42, 0.39 * rng(), a);
    } else if (j % 2 === 1) b.sphere(0.016, j % 3 ? lemon : rose, { ...bead, x, y, z: -0.333, glow: 0.28 });
  }
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const a = (0.45 + 0.23 * i) * dir;
      const x = sin(a) * 0.7, y = 0.38 + cos(a) * 0.7, l = 0.095 + rng() * 0.12;
      b.cyl(0.003, 0.003, l, gold, { x, y: y - l / 2, z: -0.414, seg: 5, outline: false });
      b.shape(starShape(0.029 + 0.009 * (i % 2), 0.018), 0.008, lemon, {
        x, y: y - l, z: -0.414, rz: a * 1.85, bevel: 0, glow: 0.62, outline: false });
    }
    // Clusters of leaves and flowers around the base continue the wreath.
    const puff = addPaintedPart(b, 'arbor_clump', new THREE.Matrix4().makeScale(dir, 1, 1));
    if (puff) {
      if (dir < 0) {
        // Mirroring reverses winding on both the painted skin and its hull.
        flipFaces(b.parts.at(-1));
        flipFaces(b.ol.at(-1));
      }
      rosette(b, styles[3], .093, dir * .606, -.092, .268, dir * .1, .31, dir * .28);
      rosette(b, styles[1], .068, dir * .771, -.083, .173, dir * .18, .42, -.2);
      rosette(b, styles[2], .053, dir * .539, -.012, .229, -dir * .35, .44, .05);
    }
    for (let j = 0; j < 14; j++) {
      const a = rng() * 1.9, r = 0.46 + rng() * 0.34, v = rng();
      const x = dir * r, z = -0.36 + v * 0.58, y = -0.105 + 0.18 * rng();
      if (puff) {
        if (j % 2) rng(); // Preserve the next side’s seeded lengths.
        continue;
      }
      b.ico(1, j % 2 ? green : teal, { x, z, y: y - 0.108, sx: 0.13, sy: 0.14, sz: 0.115, detail: 1, outline: false });
      b.ico(1, j % 2 ? 0x9bc539 : 0x61b449, { x, z, y, sx: 0.071, sy: 0.172, sz: 0.051, rz: dir * (a - 1.32), detail: 1, outline: false });
      if (j % 2) rosette(b, styles[j % 3 + 1], 0.082 + rng() * 0.069, x, y + 0.028, z + 0.084, -dir * 0.47, 0.285, a);
    }
  }
  return boundFlowers(b);
}

function glints() {
  const b = new GB(), rng = mulberry32(144);
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * TAU, r = 0.795 + rng() * 0.65;
    const x = r * sin(a), y = 0.38 + r * cos(a), z = -0.2 + rng() * 0.4;
    b.add(new THREE.OctahedronGeometry(0.016 + rng() * 0.019), i % 2 ? lemon : 0xffffe8,
      { x, y, z, sy: 1.55, glow: 0.74, outline: false });
  }
  return b.build();
}

export function fittingMirror() {
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  camera.position.set(0, 1.57, 5.4);
  camera.lookAt(0, 0.452, 0);
  const sky = backdrop(), cloth = sky.material.uniforms;
  const mat = toonMat({ glow: true, nearFade: false, rim: 0.68 }), ol = sharedOutline('char');
  const pair = g => meshWithOutline(g, mat, ol, { cast: false });
  const glb = makeModel('hero', { cast: false }), rig = !glb && instRig(pipDef());
  const pip = glb ? glb.group : rig.root;
  satchel(glb ? pip : rig.nodes.body, !!glb, mat, ol);
  const dress = flowerSlot(glb ? pip : rig.nodes.head, mat, !!glb);
  const sun = new THREE.DirectionalLight(0xfff2d2, 2.24);
  sun.position.set(3, 6, 4);
  const stars = pair(glints());
  scene.add(sky, new THREE.HemisphereLight(0xfffbef, 0xe6bfbe, 1.76), sun, pair(arbor()), pair(stand()), stars, pip);
  let t = 0;
  return {
    dress,
    render(r, rect, yaw, dt, calm) {
      const w = innerWidth, h = innerHeight;
      const scale = Math.min(rect.height / 1.65, rect.width / 1.83);
      const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
      camera.left = -x / scale; camera.right = (w - x) / scale;
      camera.top = y / scale; camera.bottom = (y - h) / scale;
      camera.updateProjectionMatrix();
      cloth.centre.value.set(x / w, 1 - y / h);
      cloth.size.value.set(w / scale, h / scale);
      if (!calm) t += dt;
      pip.rotation.y = yaw + sin(t * 1.12) * 0.072;
      pip.scale.y = 1 + 0.011 * sin(t * 2.7);
      stars.position.y = 0.054 * sin(t * 1.5);
      stars.rotation.z = 0.062 * sin(t * 0.96);
      r.render(scene, camera);
    },
  };
}
