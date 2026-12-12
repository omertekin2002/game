// Luma's skin. Each section runs from the ridge of the back to the
// ventral seam. The two flanks share a painting. A travelling wave rotates
// successive bones, conserving the length of the tail through a kick.
import * as THREE from 'three';
import { lerp, mulberry32, smoothstep, TAU } from '../util.js';
import { sharedOutline, meshWithOutline, toonMat } from '../toon.js';

const { sin, cos, PI } = Math;
// z, half breadth, half depth, centre line, in metres. Local +Z is the nose.
const hull = [
  [7.4, 0.001, 0.001, -0.91], [7.28, 1.18, 1.01, -0.52], [6.88, 2.09, 1.79, -0.28],
  [6.19, 2.84, 2.46, -0.09], [5.08, 3.43, 2.96, 0], [3.36, 3.84, 3.28, 0.04],
  [1.1, 3.96, 3.37, 0.04], [-1.27, 3.65, 3.17, 0], [-3.46, 2.98, 2.7, -0.04],
  [-5.32, 2.18, 2.04, -0.16], [-6.98, 1.43, 1.46, -0.25], [-8.36, 0.9, 1.04, -0.17],
  [-9.66, 0.62, 0.7, 0.14], [-10.82, 0.57, 0.45, 0.56], [-11.39, 0.67, 0.28, 0.81],
  [-11.86, 0.01, 0.01, 0.95],
];
const LAST = hull.length - 1;
const ROWS = LAST * 7, SIDES = 60, STRIDE = SIDES + 1;
const cubic = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

function section(k) {
  const i = Math.min(LAST - 1, Math.floor(k)), t = k - i;
  return hull[i].map((b, j) => cubic((hull[i - 1] || hull[i])[j], b, hull[i + 1][j], (hull[i + 2] || hull[i + 1])[j], t));
}

// The mouth is a continuation of the wavy colour boundary on the belly.
export const smile = k => 0.619 - 0.058 * smoothstep(0.51, 2.26, k)
  - 0.018 * smoothstep(1.6, 3.22, k) + (0.031 + 0.021 * sin(k * 2.5)) * smoothstep(3.5, 5.61, k);
export function skinPoint(k, v, d, pad = 0) {
  const [z, w, h, y] = section(k), a = PI * v;
  return [d * (w + pad) * sin(a), y + (h + pad) * cos(a), z];
}

// Luminous dots in a deep sky, a pair of enamel bands and a field of
// embroidered stars. The wavy seam follows the turn of the muzzle.
function painting() {
  const cv = document.createElement('canvas');
  cv.width = 2048; cv.height = 1024;
  const g = cv.getContext('2d'), rnd = mulberry32(4131);
  g.scale(cv.width / LAST, cv.height);
  const gradient = g.createLinearGradient(0, 0, 0, 1);
  for (const [v, col] of [[0, '#152759'], [0.19, '#2e408d'], [0.33, '#2351a3'], [0.43, '#157fb2'], [0.56, '#39c5c3'], [0.65, '#acffdf']]) {
    gradient.addColorStop(v, col);
  }
  g.fillStyle = gradient; g.fillRect(0, 0, LAST, 1);
  function dot(u, v, w, h, col) {
    g.beginPath(); g.ellipse(u, v, w, h, 0, 0, TAU); g.fillStyle = col; g.fill();
  }
  function sparkle(u, v, w, h, col) {
    g.save(); g.translate(u, v); g.scale(w, h);
    g.beginPath(); g.moveTo(0, -1);
    for (let i = 0; i < 4; i++) {
      g.bezierCurveTo(0.09, -0.23, 0.22, -0.11, 1, 0); g.rotate(PI / 2);
    }
    g.fillStyle = col; g.fill(); g.restore();
  }
  function below(edge, color) {
    g.beginPath(); g.moveTo(0, 1);
    for (let i = 0; i <= 336; i++) {
      const k = LAST * i / 336;
      g.lineTo(k, edge(k));
    }
    g.lineTo(LAST, 1); g.closePath();
    g.fillStyle = color; g.fill();
  }
  const scallops = k => 0.366 + 0.083 * sin(k * 1.07 - 3.9) + 0.037 * sin(k * 2.6);
  below(scallops, '#6efff336');
  below(k => scallops(k) + 0.009, '#294c970e');
  for (let i = 0; i < 690; i++) {
    const u = 0.17 + rnd() * 14.6, v = rnd() * 0.527, w = 0.007 + rnd() ** 5 * 0.049;
    const h = w * (0.12 + 0.15 * smoothstep(8.3, 13.3, u));
    if (v > smile(u) - 0.064 || (u < 3.44 && v > 0.262)) continue;
    dot(u, v, w, h, ['#80e6ee', '#fff7bd', '#73addc', '#badfed'][i % 4]);
  }
  const constellation = [[1.9, 0.165, 0.12], [3.46, 0.274, 0.19], [4.76, 0.224, 0.125], [5.46, 0.321, 0.22],
    [6.85, 0.215, 0.14], [8.31, 0.361, 0.31], [9.41, 0.271, 0.12], [10.31, 0.363, 0.2], [11.4, 0.216, 0.112],
    [12.51, 0.337, 0.094]];
  g.save(); g.scale(1, 0.125); g.beginPath();
  for (const [u, v] of constellation) g.lineTo(u, v * 8);
  g.strokeStyle = '#a1f3f2'; g.lineWidth = 0.019; g.setLineDash([0.058, 0.037]); g.stroke(); g.restore();
  for (const [u, v, w] of constellation) {
    const k = 0.28 + smoothstep(7.6, 13, u) * 0.4;
    sparkle(u, v, w * 1.37, w * k * 1.29, '#273680');
    sparkle(u, v, w, w * k, '#ffd369');
    sparkle(u, v, w * 0.61, w * k * 0.61, '#fffbd3');
  }
  // Short brush marks painted up the forehead and over the cheeks.
  for (let i = 0; i < 7; i++) {
    dot(1.01 + i * 0.41, 0.1 + i * 0.018, 0.122, 0.018 - 0.0013 * i, '#77e6e0');
    const x = 3.61 + i * 0.178;
    sparkle(x, 0.412 + 0.012 * cos(i), 0.076, 0.014, '#fff9c8');
  }
  // The folds of the UV map converge on the end of the nose. Use a
  // single continuous field of colour across the rounded snout.
  const nose = g.createLinearGradient(0, 0, 2.53, 0);
  nose.addColorStop(0, '#62dfcd'); nose.addColorStop(0.4, '#35caccf2');
  nose.addColorStop(1, '#35cacc00'); g.fillStyle = nose; g.fillRect(0, 0, 2.53, 1);
  // The last two inlays pass beneath the mouth and continue to the flukes.
  const curl = k => smoothstep(3.32, 4.63, k) * (0.041 + 0.021 * sin(k * 2.27));
  below(k => smile(k) - curl(k), '#19688b');
  below(k => smile(k) - curl(k) * 0.78, '#ffdb78');
  below(k => smile(k) - curl(k) * 0.55, '#2ba7ad');
  below(k => smile(k) - 0.006, '#21597c');
  const pearl = g.createLinearGradient(0, 0.44, 0, 1);
  pearl.addColorStop(0, '#72dfd6'); pearl.addColorStop(0.23, '#fff5ce'); pearl.addColorStop(0.76, '#ffddc3'); pearl.addColorStop(1, '#ffe9ce');
  below(smile, pearl);
  for (let i = 1; i <= 7; i++) {
    const edge = k => lerp(smile(k), 1, i / 7.5) + 0.026 * sin(k * 0.63) * sin(i / 7.5 * PI);
    const width = k => 0.009 * smoothstep(0.72, 1.94, k) * (1 - smoothstep(7, 10.36, k));
    g.beginPath();
    for (let j = 0; j <= 110; j++) g.lineTo(j * 0.1, edge(j * 0.1));
    for (let j = 110; j >= 0; j--) g.lineTo(j * 0.1, edge(j * 0.1) + width(j * 0.1));
    g.fillStyle = '#ba81886e'; g.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

export function whaleBody(art, root, flukes) {
  const geo = art.own(new THREE.BufferGeometry());
  const n = (ROWS + 1) * STRIDE;
  const p = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const uv = [], ix = [], light = [], spine = [];
  for (let i = 0; i <= ROWS; i++) {
    const k = LAST * i / ROWS, [z, w, h, y] = section(k);
    const row = { z, y, arc: smoothstep(6.64, 13.55, k), lag: Math.max(0, k - 6.64) * 0.53 };
    if (i) row.length = Math.hypot(z - spine[i - 1].z, y - spine[i - 1].y);
    spine.push(row);
    for (let j = 0; j <= SIDES; j++) {
      const a = TAU * j / SIDES, v = Math.min(j, SIDES - j) * 2 / SIDES, b = i * STRIDE + j;
      const pleats = v > 0.64 ? 0.036 * cos(38 * PI * v) * smoothstep(1, 4, k) * (1 - smoothstep(7, 10, k)) : 0;
      uv.push(k / LAST, v);
      light.push(0.138 + 0.147 * smoothstep(0.37, 0.7, v));
      p.setXYZ(b, (w + pleats) * sin(a), y + (h + pleats) * cos(a), z);
      if (j < SIDES && i < ROWS) ix.push(b, b + 1, b + STRIDE, b + 1, b + STRIDE + 1, b + STRIDE);
    }
  }
  geo.setIndex(ix);
  geo.setAttribute('position', p);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('glow', new THREE.Float32BufferAttribute(light, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -2.1), 12.4);
  const mat = art.own(toonMat({ map: art.own(painting()), grad: 'soft', vc: false, glow: true, glowBase: 0.84, rim: 0.49 }));
  const body = meshWithOutline({ geo, ol: geo }, mat, sharedOutline('char'), { cast: false });
  root.add(body);
  const rest = p.array.slice();
  function swim(t) {
    let y = 0, z = 0;
    for (let i = 0; i < spine.length; i++) {
      const r = spine[i];
      if (r.arc === 0) { y = r.y; z = r.z; continue; }
      const bend = r.arc * (0.22 + 0.61 * sin(t - r.lag));
      const pitch = bend + Math.atan2(r.y - spine[i - 1].y, spine[i - 1].z - r.z);
      y += r.length * sin(pitch); z -= r.length * cos(pitch);
      const c = cos(bend), s = sin(bend);
      for (let j = 0; j <= SIDES; j++) {
        const k = i * STRIDE + j, dy = rest[k * 3 + 1] - r.y;
        p.setY(k, y + dy * c); p.setZ(k, z + dy * s);
      }
      if (i === ROWS - 10) {
        flukes.position.set(0, y, z);
        flukes.rotation.x = 0.26 + bend * 0.54 + sin(t - r.lag - 0.5) * 0.37;
      }
    }
    p.needsUpdate = true; geo.computeVertexNormals();
    // The shared UV edge at the top must not catch a seam of light.
    const normals = geo.attributes.normal, a = normals.array;
    for (let i = 0; i <= ROWS; i++) for (let n = 0; n < 3; n++) {
      const j = i * STRIDE * 3 + n, k = j + SIDES * 3;
      a[j] = a[k] = (a[j] + a[k]) / 2;
    }
  }
  swim(0);
  return swim;
}
