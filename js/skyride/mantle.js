// Nori's mantle. A continuous set of elliptical cross-sections from one
// wingtip to the other. Each half turns through a stroke from shoulder to
// tip. The trailing edge lags behind the leading edge on the recovery.
import * as THREE from 'three';
import { TAU, mulberry32, lerp, smoothstep } from '../util.js';

// Distance from the spine, nose, trailing edge, thickness radius, camber.
const SECTIONS = [
  [0,     1.25,  -1.72, 0.48,  0],
  [0.24,  1.224, -1.49, 0.457, 0.005],
  [0.5,   1.147, -1.12, 0.393, 0.016],
  [0.77,  1.054, -0.89, 0.287, 0.036],
  [1,     1.003, -0.79, 0.199, 0.061],
  [1.38,  0.945, -0.72, 0.128, 0.086],
  [1.71,  0.86,  -0.69, 0.094, 0.1],
  [2.05,  0.71,  -0.68, 0.074, 0.12],
  [2.36,  0.5,   -0.7,  0.058, 0.14],
  [2.61,  0.242, -0.75, 0.048, 0.16],
  [2.85, -0.112, -0.82, 0.035, 0.19],
  [3.04, -0.54,  -0.89, 0.02,  0.245],
  [3.13, -0.884, -0.94, 0.009, 0.275],
  [3.132,-0.936, -0.94, 0.001, 0.275],
];
const SPAN = SECTIONS[SECTIONS.length - 1][0], RINGS = 32, SIDES = 32;
const row = SIDES + 2, pointCount = (RINGS * 2 + 1) * row;
const angle = j => TAU * (j > SIDES / 2 ? j - 1 : j) / SIDES;
const attribute = (arr, itemSize) => new THREE.BufferAttribute(arr, itemSize);
const cubic = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

function profile(x) {
  const table = SECTIONS;
  let i = 0;
  while (i < table.length - 2 && x > table[i + 1][0]) i++;
  const a = table[i - 1] || table[i + 1], b = table[i], c = table[i + 1], d = table[i + 2] || c;
  const t = (x - b[0]) / (c[0] - b[0]);
  return [1, 2, 3, 4].map(j => cubic(a[j], b[j], c[j], d[j], t));
}

// The two halves of the skin atlas have the same coordinate system. (0,0)
// is the nose, (1,1) is the far rear corner of the right wing in UV space.
// Surface coordinates make the freckles and gold filigree follow the muscle.
function skin(starlight = false) {
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.canvas.width = ctx.canvas.height = 1024;
  const rnd = mulberry32(2104);
  ctx.scale(512, 512);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.translate(1, 0);
  function spot(x, y, rx, ry, c, angle = 0) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, angle, 0, TAU); ctx.fill();
  }
  function twinkle(x, y, r, c) {
    ctx.save(); ctx.translate(x, y); ctx.scale(r, r * 1.72);
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -1);
    ctx.bezierCurveTo(0.08, -0.23, 0.25, -0.11, 1, 0);
    ctx.bezierCurveTo(0.23, 0.11, 0.12, 0.17, 0, 1);
    ctx.bezierCurveTo(-0.08, 0.21, -0.15, 0.12, -1, 0);
    ctx.bezierCurveTo(-0.29, -0.08, -0.09, -0.27, 0, -1); ctx.fill(); ctx.restore();
  }
  function stroke(x, y, pts, w, c) {
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y);
    for (const p of pts) ctx.bezierCurveTo(...p);
    ctx.stroke();
  }
  const milk = '#fff4cf', sun = starlight ? '#ffe088' : '#ffcf61', light = starlight ? '#ffd0fe' : '#96f6de';
  for (const dir of [1, -1]) {
    ctx.save(); ctx.scale(dir, 1);
    for (let side = 0; side < 2; side++) {
      ctx.save(); ctx.translate(0, side);
      ctx.beginPath(); ctx.rect(-0.002, 0, 1.01, 1); ctx.clip();
      const grad = ctx.createLinearGradient(0.09, 0.5, 0.94, 0.32);
      const top = starlight ? ['#261254', '#483796', '#7143c9', '#ee7bb3', '#ffb06a'] : ['#235398', '#263d80', '#206aa5', '#229fae', '#5adaba'];
      const base = starlight ? ['#fff1cd', '#fff2d0', '#e1b7fe', '#895dce', '#462c8d'] : ['#fff0bb', '#fffad8', '#9de7d8', '#31b9ba', '#2582a6'];
      (side ? base : top).forEach((c, i) => grad.addColorStop(i / 4, c));
      ctx.fillStyle = grad; ctx.fillRect(-0.01, 0, 1.02, 1);
      const band = (dy, w, c) => stroke(-0.01, 0.875 + dy, [[0.24, 0.875 + dy, 0.44, 0.97 + dy, 0.65, 0.78 + dy], [0.82, 0.632 + dy, 0.85, 0.52 + dy, 1.04, 0.505 + dy]], w, c);
      band(0.27, 0.56, starlight ? '#3c2273' : side ? '#4076a5' : '#294583');
      band(0.02, 0.044, sun);
      band(-0.031, 0.018, light);
      // The lunate leading edge, a blue lip against a pearl belly.
      stroke(-0.01, 0.002, [[0.2, 0.002, 0.18, 0.21, 0.42, 0.187], [0.73, 0.155, 0.85, 0.31, 1.04, 0.46]], 0.125, '#2d719b');
      stroke(-0.01, 0.058, [[0.135, 0.058, 0.26, 0.031, 0.41, 0.053], [0.86, 0.077, 0.85, 0.12, 1.04, 0.23]], 0.205, starlight ? '#9a82f5' : '#44c4c6');
      ctx.fillStyle = sun; ctx.fillRect(-0.01, 0, 1.04, 0.037);
      if (!side) {
        stroke(0.267, 0.38, [[0.35, 0.29, 0.435, 0.67, 0.55, 0.49], [0.64, 0.35, 0.7, 0.49, 0.765, 0.42]], 0.006, '#8ae4e0');
        for (const [x, y, r] of [[0.312, 0.38, 0.026], [0.426, 0.505, 0.043], [0.531, 0.5, 0.093], [0.68, 0.43, 0.047], [0.78, 0.42, 0.026]]) {
          twinkle(x, y, r * 1.28, '#215791'); twinkle(x, y, r, sun); twinkle(x, y, r * 0.58, milk);
        }
        if (starlight) {
          for (let i = 0; i < 24; i++) {
            const x = 0.126 + 0.73 * rnd(), y = i % 2 ? 0.27 : 0.7;
            twinkle(x, y + 0.06 * (rnd() - 0.5), 0.006 + 0.015 * rnd(), milk);
          }
        }
        for (let j = 0; j < 55; j++) {
          const x = 0.17 + rnd() * 0.66, y = 0.25 + rnd() * 0.47;
          if (Math.abs(y - 0.45) < 0.15 && Math.abs(x - 0.53) < 0.18) continue;
          const r = 0.002 + rnd() ** 3 * 0.012;
          spot(x, y, r, r * 1.6, j % 3 ? light : milk);
        }
        for (let i = 0; i < 8; i++) spot(0.085 + i * 0.07, 0.82 - (i > 5 ? (i - 5) * 0.02 : 0),
          0.016 - 0.0008 * i, 0.045, light, -0.66);
      } else {
        for (let j = 0; j < 3; j++) {
          const y = 0.35 + j * 0.115;
          stroke(0.265, y, [[0.34, y + 0.09, 0.358, y + 0.045, 0.4, y - 0.055]], 0.013, '#65b6bd');
        }
        twinkle(0.57, 0.49, 0.098, milk);
        twinkle(0.57, 0.49, 0.053, sun);
        for (let j = 0; j < 7; j++) spot(0.41 + j * 0.054, 0.692 - j * 0.019, 0.012, 0.021, milk);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(ctx.canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 4;
  return tex;
}

export function mantleGeometry() {
  const geo = new THREE.BufferGeometry();
  const base = new Float32Array(pointCount * 3), uv = new Float32Array(pointCount * 2);
  const glow = new Float32Array(pointCount), indices = [];
  for (let i = 0; i <= RINGS * 2; i++) {
    const x = SPAN * Math.sin(Math.PI / 2 * (i / RINGS - 1));
    const [nose, rear, thickness, h] = profile(Math.abs(x));
    for (let j = 0; j < row; j++) {
      const theta = angle(j), v = (1 - Math.cos(theta)) * 0.5, k = i * row + j;
      const camber = h + Math.min(nose - rear, 1) * (Math.sin(v * Math.PI) * 0.052 - 0.16 * v ** 3);
      base.set([x, camber + Math.sin(theta) * thickness, lerp(nose, rear, v)], k * 3);
      uv.set([0.5 + x / (2 * SPAN), (j <= SIDES / 2 ? Math.min(v, 0.999) : v + 1) * 0.5], k * 2);
      glow[k] = 0.09 + 0.29 * smoothstep(0.61, 2.62, Math.abs(x));
      if (i < RINGS * 2 && j !== SIDES / 2 && j < row - 1) indices.push(k, k + row, k + 1, k + 1, k + row, k + row + 1);
    }
  }
  geo.setIndex(indices);
  geo.setAttribute('uv', attribute(uv, 2));
  geo.setAttribute('glow', attribute(glow, 1));
  geo.setAttribute('position', attribute(base.slice(), 3).setUsage(THREE.DynamicDrawUsage));
  geo.computeVertexNormals();
  geo.attributes.normal.setUsage(THREE.DynamicDrawUsage);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3.9);
  return { geo, base };
}

// Integrate a beam along the span to preserve its length during a flap.
// The leading edge rolls ahead of the trailing edge. Twist the entire
// cross-section about that beam, so the upper and lower tips meet even
// through a reversal at the top of the stroke.
export function strokeWing({ geo, base }, phase, strength, turn) {
  const p = geo.attributes.position.array;
  for (const d of [-1, 1]) {
    let x = 0, y = 0, last = 0;
    for (let i = 1; i <= RINGS; i++) {
      const first = (RINGS + d * i) * row * 3, span = Math.abs(base[first]);
      const w = smoothstep(0.49, 2.88, span), px = span - last;
      const wave = phase - span * 0.78 - 0.39;
      const a = w * (0.08 + strength * Math.sin(wave) - d * turn * 0.18);
      const cs = Math.cos(a), sn = Math.sin(a);
      x += cs * px; y += sn * px; last = span;
      const twist = 0.6 * strength * Math.cos(wave) * w, ct = Math.cos(twist), st = Math.sin(twist);
      const mid = (base[first + 2] + base[first + 3 * SIDES / 2 + 2]) * 0.5;
      for (let k = first; k < first + 3 * row; k += 3) {
        const dz = base[k + 2] - mid, dy = base[k + 1] - base[first + 1];
        const height = ct * dy + st * dz;
        p[k] = d * (x - sn * height);
        p[k + 1] = y + base[first + 1] + cs * height;
        p[k + 2] = mid + ct * dz - st * dy;
      }
    }
  }
  geo.attributes.position.needsUpdate = true;
  geo.computeVertexNormals();
  const n = geo.attributes.normal.array;
  for (let i = 0; i <= RINGS * 2; i++) {
    const start = i * row * 3;
    for (let k = start; k < start + 3; k++) {
      const end = k + (row - 1) * 3, mid = k + SIDES / 2 * 3;
      n[k] = n[end] = (n[k] + n[end]) * 0.5;
      n[mid] = n[mid + 3] = (n[mid] + n[mid + 3]) * 0.5;
    }
  }
}

export const mantleSkin = skin;
