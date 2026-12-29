// The near trees carry two small, seamless prints. Both are monochrome, so
// the same strokes follow the palette, light and hue of each stand of trees.
import * as THREE from 'three';
import { mulberry32 } from './util.js';

let texture;
function print() {
  if (texture) return texture;
  const n = 512, ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  ctx.canvas.width = ctx.canvas.height = n;
  const random = mulberry32(79347), data = new Uint8Array(n * n * 2);
  const grey = (v) => 'rgb(' + v + ',' + v + ',' + v + ')';
  const clear = () => { ctx.fillStyle = grey(128); ctx.fillRect(0, 0, n, n); };
  function copy(channel) {
    const img = ctx.getImageData(0, 0, n, n).data;
    for (let i = 0; i < n * n; i++) data[2 * i + channel] = img[4 * i];
  }
  function dab(x, y, w, h, a, value) {
    const span = w + h;
    ctx.fillStyle = grey(value);
    for (let i = x - n; i < n + span; i += n) for (let j = y - n; j < n + span; j += n) {
      if (i < -span || j < -span) continue;
      ctx.save(); ctx.translate(i, j); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(0, -h);
      ctx.bezierCurveTo(w, -0.4 * h, w, h * 0.35, 0, h);
      ctx.bezierCurveTo(-w, 0.5 * h, -0.67 * w, -0.45 * h, 0, -h);
      ctx.fill(); ctx.restore();
    }
  }
  clear();
  // Clumps of brush marks in shadow, with a lighter lip on a few leaves.
  for (let i = 0; i < 106; i++) {
    const x = random() * n, y = random() * n, shade = random() < 0.59 ? -1 : 1;
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4, w = 5 + random() * 12, h = w * 1.65;
      const px = x + 21 * Math.sin(a), py = y + 21 * Math.cos(a), rot = a + random() * 0.5;
      const v = Math.round(128 + shade * (10 + random() * 36));
      dab(px, py, w, h, rot, v);
      if (j === 0 || j === 3) dab(px - 2, py - 3, w * 0.56, h * 0.81, rot + 0.1, Math.min(255, v + 55));
    }
  }
  copy(0); clear();
  // Bark streaks and dark knots, lighter on the edge facing the sun.
  for (let i = 0; i < 105; i++) {
    const x = random() * n, y = random() * n, w = 1 + random() * 8, h = 17 + random() * 69;
    const a = (random() - 0.5) * 0.18;
    dab(x - 3, y, w, h, a, 166);
    dab(x, y, w, h, a, i % 3 ? 93 : 68);
  }
  for (let i = 0; i < 5; i++) {
    const x = random() * n, y = random() * n;
    for (const [k, value] of [[1, 96], [0.8, 158], [0.55, 106], [0.35, 121], [0.26, 53]]) dab(x, y, 18 * k, 43 * k, 0.08, value);
  }
  copy(1);
  texture = new THREE.DataTexture(data, n, n, THREE.RGFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true; texture.needsUpdate = true;
  return texture;
}

/** Blend three projections in model space. Only near foliage uses
 * the sampler. The pre-sway coordinates keep each leaf attached in the wind. */
export function patchLeafPrint(sh, kind) {
  const orchard = kind === 'orchard';
  sh.uniforms.tLeafPrint = { value: print() };
  const varyings = 'varying vec3 vBarkP; varying vec3 vBarkN;\n';
  const mask = orchard ? 'varying float vLeafMask;\n' : '';
  sh.vertexShader = mask + (orchard ? 'attribute float leafMask;\n' : '') + varyings + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    ${orchard ? 'vLeafMask = leafMask;' : ''}
    vBarkP = position * ${kind === 'bush' ? '0.81' : '0.48'};
    vBarkN = normal;`);
  sh.fragmentShader = mask + varyings + 'uniform sampler2D tLeafPrint;\n' +
    sh.fragmentShader.replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      vec3 wLeaf = vBarkN * vBarkN; wLeaf *= wLeaf;
      wLeaf /= dot(wLeaf, vec3(1.0)) + 0.0001;
      vec2 mark = texture2D(tLeafPrint, vBarkP.zy).rg * wLeaf.x
        + texture2D(tLeafPrint, vBarkP.xz).rg * wLeaf.y
        + texture2D(tLeafPrint, vBarkP.xy).rg * wLeaf.z - 0.502;
      float leaf = ${orchard ? 'max(vLeafMask, 0.0)' : 'step(diffuseColor.r * 0.83, diffuseColor.g)'};
      float pattern = mix(mark.y * 0.85, mark.x * 1.48, leaf);
      ${orchard ? 'if (vLeafMask > 0.0 && diffuseColor.r > diffuseColor.g) pattern *= 0.30;' : ''}
      diffuseColor.rgb *= 1.0 + ${orchard ? 'abs(vLeafMask) *' : ''} pattern * (1.0 - smoothstep(18.0, 38.0, vViewDepth));
    `);
}
