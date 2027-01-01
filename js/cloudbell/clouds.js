// The horizon below the quay. A two-tone sea of vapour down low, several
// banks of round cumulus with parallax, and suspended rocks past the garden.
import * as THREE from 'three';
import { addPaintedPart } from '../props.js';
import { ATMO, ATMO_GLSL } from '../sky.js';
import { GB } from '../toon.js';
import { getNoiseTex } from '../terrain.js';
import { mulberry32, TAU } from '../util.js';
import { C, bead, gem, hoop, star } from './art.js';

const { cos, sin } = Math;
function sea(art, time) {
  const mat = art.own(new THREE.ShaderMaterial({
    uniforms: { atmoSkyA: { value: ATMO.A }, atmoSkyB: { value: ATMO.B }, tNoise: { value: getNoiseTex() }, uTime: time },
    vertexShader: `
      varying vec3 vP;
      void main() {
        vP = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
      }`,
    fragmentShader: `
      ${ATMO_GLSL}
      uniform float uTime;
      uniform sampler2D tNoise;
      varying vec3 vP;
      void main() {
        vec2 q = vP.xz - vec2(.47, .09) * uTime;
        vec2 wind = texture2D(tNoise, q * .0046).gr;
        float n = texture2D(tNoise, q * .012 + wind * .21).b;
        float d = distance(cameraPosition.xz, vP.xz);
        vec3 mist = mix(vec3(.63,.59,.85), vec3(.98,.73,.77), smoothstep(.19,.57,n));
        mist = mix(mist, vec3(1.,.91,.79), smoothstep(.51,.82,n));
        vec3 sky = atmoSky(normalize(vP - cameraPosition));
        gl_FragColor = vec4(mix(mist, sky, smoothstep(22.,151.,d)), 1.);
      }`,
  }));
  const floor = new THREE.Mesh(art.own(new THREE.PlaneGeometry(880, 880)), mat);
  floor.rotation.x = -Math.PI / 2; floor.position.y = -11;
  art.root.add(floor);
}

// Pastel clouds are lit in the mesh colours. Keep their tops nearly
// paper-white even in the shadow of an island.
function bank(art, rnd, k) {
  const b = new GB();
  const shadow = new THREE.Color(0xaa8ac3), mid = new THREE.Color(0xffb7a5), top = new THREE.Color(0xfff3c9);
  const c = new THREE.Color();
  function tint(x, y, z, nx, ny, nz) {
    const light = ny * 0.79 - nx * 0.34 + nz * 0.16 + Math.min(0.28, Math.max(-0.4, y * 0.02));
    return light > 0.25 ? c.copy(mid).lerp(top, Math.min(1, (light - 0.25) * 1.66))
      : c.copy(shadow).lerp(mid, Math.max(0, (light + 0.57) * 1.16));
  }
  const puff = (x, y, z, w, h, d) => b.sphere(1, 0, { x, y, z, sx: w, sy: h, sz: d, ws: 12, hs: 8, outline: false, colorFn: tint });
  for (let i = 0; i < 15; i++) {
    const a = (i + rnd() * 0.65) * TAU / 15 + k * 2.49;
    const r = (k === 0 ? 29 : k === 1 ? 53 : 90) + 19 * (rnd() - 0.5);
    const x = sin(a) * r, z = cos(a) * r, y = -8 + k * 3 + rnd() * (k === 2 ? 21 : 5), s = 4 + 3.7 * rnd() + k * 1.7;
    const transform = new THREE.Matrix4().makeScale(s, s, s).setPosition(x, y, z);
    if (addPaintedPart(b, ['cloud_a', 'cloud_b', 'cloud_c'][(i + k + Math.floor(i / 4)) % 3], transform)) {
      // The old bank drew seven secondary puffs, with two samples apiece.
      for (let j = 0; j < 14; j++) rnd();
      continue;
    }
    puff(x, y, z, 1.92 * s, 0.52 * s, 1.24 * s);
    for (let j = -3; j <= 3; j++) {
      const f = (1 - Math.abs(j) * 0.16) * s, h = f * (0.62 + rnd() * 0.55);
      puff(x + j * s * 0.55, y + h * 0.34, z + (rnd() - 0.5) * s, f, h, f * 0.92);
    }
  }
  // Fade each bank into the same stretch of sky as the sea below it.
  // Baking the light into vertices preserves the sunset on the far banks.
  const mat = art.own(new THREE.ShaderMaterial({
    vertexColors: true,
    uniforms: { atmoSkyA: { value: ATMO.A }, atmoSkyB: { value: ATMO.B } },
    vertexShader: `
      ${ATMO_GLSL}
      varying vec3 vTint;
      void main() {
        vec3 dir = (modelMatrix * vec4(position, 1.)).xyz - cameraPosition;
        float k = 0.84 * smoothstep(30., 158., length(dir));
        vTint = mix(sqrt(color), atmoSky(normalize(dir)), k);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: 'varying vec3 vTint; void main() { gl_FragColor = vec4(vTint, 1.); }',
  }));
  const mesh = art.paint(b, false, mat);
  art.root.add(mesh);
  return mesh;
}

// A distant archipelago with a luminous trail of falling star fragments.
function skerries(art, rnd) {
  const b = new GB();
  for (let i = 0; i < 17; i++) {
    const a = TAU * i / 17 + 0.35, r = 62 + rnd() * 52, s = 2.3 + rnd() * 5.2;
    const x = sin(a) * r, y = 5 + rnd() * 39, z = cos(a) * r;
    const type = i === 14 ? 'fall' : i % 3 === 0 ? 'tower' : i % 2 ? 'ring' : 'trees';
    const transform = new THREE.Matrix4().makeRotationY(a).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z);
    if (addPaintedPart(b, 'skerry_' + type, transform)) {
      for (let j = 0; j < 5; j++) rnd();   // five old crown heights
      continue;
    }
    const rock = new GB();
    rock.lathe([[0, -1.71], [0.26, -0.93], [0.63, -0.54], [0.91, -0.22], [1.03, 0], [0.91, 0.09], [0, 0.12]], 0, {
      seg: 9, flat: true, outline: false, colorFn: (x, y, z, nx) => y > 0 ? 0x94ca76 : nx > 0.25 ? 0x825681 : 0x4e4478 });
    for (let j = -2; j <= 2; j++) {
      rock.ico(0.33, j % 2 ? 0xfc947d : 0xffb673, { x: j * 0.32, y: 0.132, z: sin(j * 2 + i) * 0.55, sy: 1.11 + rnd() * 0.78, detail: 0, outline: false });
    }
    if (i % 3 === 0) {
      rock.cyl(0.09, 0.18, 1.6, C.chalk, { y: 0.74, seg: 8, outline: false });
      rock.cone(0.23, 0.55, C.jade, { y: 1.72, seg: 8, outline: false });
      rock.sphere(0.071, C.honey, { ...bead, y: 2.07, glow: 0.81 });
      rock.torus(0.83, 0.04, C.gold, { ...hoop, y: 1.13, rx: 1.32 });
    } else if (i % 2) {
      rock.torus(0.64, 0.085, C.gold, { y: 0.82, ts: 16, rs: 5, outline: false });
      star(rock, 0.38, C.honey, { y: 0.82 });
    }
    for (let j = 0; j < 4; j++) gem(rock, 0.115 - j * 0.022, j % 2 ? C.mint : C.honey, { x: 0.27 * sin(i + j), y: -1.46 - j * 0.37 });
    b.merge(rock, { x, y, z, ry: a, s });
  }
  const m = art.paint(b, false);
  art.root.add(m);
  return m;
}

export function cloudscape(art) {
  const time = { value: 0 }, rnd = mulberry32(4481);
  sea(art, time);
  const rocks = skerries(art, rnd), banks = [0, 1, 2].map(i => bank(art, rnd, i));
  return t => {
    time.value = t;
    rocks.position.y = sin(t * 0.21) * 0.7;
    for (let i = 0; i < banks.length; i++) {
      const b = banks[i];
      b.position.set(5.6 * sin(t * 0.047 + i * 1.35), 0.62 * cos(t * 0.19 + i), 2.3 * sin(t * 0.081 + 0.7 * i));
    }
  };
}
