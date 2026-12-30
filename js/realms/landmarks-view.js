// What a land's landmarks need that is no prop (S-084b): each mesh is one of a kind, or moves, shines or lets the light through. js/scatter.js
// (Scenery.buildLandmarks) owns what it gets from here. Each part is there only if its World lists it:
//   W.lampStrings   the paper moth lanterns (one instanced mesh, their sway and light in the shader), the glow round each by night, and their cords and poles
//   W.fan           { x, y, z, rot }: the six painted cards on the Old Fan's frame, or the drawn lattice while the painting is missing
//   W.towerGlass    { x, y, z }: the panes of the Tower's lamp room and window: smoky and dark until S-165 (scenery.towerGlass)
//   W.rockRoofs     [{ ax, az, bx, bz, half, room?, lap, top, rise, under, seed }]: the lids of rock over the Tube and the Coral Cupboard (lid below)
//   W.vaultDoor     { x, y, z, rot }: the round door of a hundred lamps
//   W.moorings      [{ x, z, y }]: the striped poles a boat ties up between
// The lanterns follow game.landDim by themselves (the mesh's userData.uLit: 0 the dim land … 1 every one lit): when the beacon is kindled the strings light down
// from the mast's top over LIGHT_DOWN s.
import * as THREE from 'three';
import { paintedPart } from '../props.js';
import { Assets } from '../assets.js';
import { GB, toonMat, U } from '../toon.js';
import { G } from '../core.js';
import { hash2 } from '../util.js';
import { landCard } from './air-cards.js';
import { onCord, poleTip } from './lamp-strings.js';
import { FAN_CARDS, mothLantern, vaultDoor } from './props/duskwick-landmarks.js';
import { TOWER, towerR } from './props/duskwick-tower.js';

/** the seconds the strings take to light down once the beacon burns */
export const LIGHT_DOWN = 4;
/** a lantern's sway (rad, ±) and the glow round it (m across at scale 1) */
export const SWAY = 0.105, GLOW = 2.5;
const WOODC = { pole: 0x8d6f4e, dark: 0x5e4a34, cord: 0x8a6a52, brass: 0x6e5530 };

// ------------------------------------------------------------------ the lanterns
/** paper lit from inside: the toon paper by day, and by night the lantern's own light if it burns (aLamp: its phase, burns while the land is dim, when it comes on) */
function lanternMat(uLit, split) {
  const m = toonMat({ glow: true, glowBase: 0.12, nightGlow: true, nightGlowAmt: 1.0, side: THREE.DoubleSide, rim: 0.5 }), prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (sh, r) {
    prev.call(this, sh, r);
    sh.uniforms.uLit = uLit;
    if (split) {
      sh.vertexShader = 'attribute float aCord, farGlow; attribute vec3 farPosition, farNormal, farColor;\n' + sh.vertexShader
        .replace('void main() {', 'void main() {\n bool smallLamp = aCord > 0.5 || distance(cameraPosition.xz, instanceMatrix[3].xz) > 12.0 * length(instanceMatrix[0].xyz);')
        .replace('#include <color_vertex>', '#include <color_vertex>\n if (smallLamp) vColor.rgb = farColor;')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n if (smallLamp) objectNormal = farNormal;')
        .replace('#include <begin_vertex>', 'vec3 transformed = smallLamp ? farPosition : position;');
    }
    sh.vertexShader = 'attribute vec3 aLamp; uniform float uLit;\n' + sh.vertexShader
      .replace('vGlow = uGlowOn > 0.5 ? glow : 0.0;', /* glsl */`vGlow = ${split ? '(smallLamp ? farGlow : glow)' : 'glow'} * max(aLamp.y, smoothstep(aLamp.z, aLamp.z + 0.12, uLit * 1.12));
        { float t = uTime * 1.5 + aLamp.x * 6.2832, a = ${SWAY.toFixed(3)} * (0.75 * sin(t) + 0.25 * sin(t * 2.3 + 1.0)), b = ${SWAY.toFixed(3)} * 0.7 * sin(t * 0.83 + 2.0);
          transformed.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * transformed.xy;
          transformed.zy = mat2(cos(b), sin(b), -sin(b), cos(b)) * transformed.zy; }`);
  };
  m.customProgramCacheKey = function () { return key.call(this) + (split ? '|paper' : '|lantern'); };
  return m;
}
/** the light round each lantern by night: soft discs that face the eye, added to what is behind them */
function haloMat(uLit) {
  return new THREE.ShaderMaterial({
    name: 'lampHalo', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uLit, uNight: U.uNight, uTime: U.uTime },
    vertexShader: /* glsl */`
      attribute vec4 iAt; attribute vec3 aLamp; uniform float uLit, uNight, uTime; varying vec2 vQ; varying float vA;
      void main() {
        float on = max(aLamp.y, smoothstep(aLamp.z, aLamp.z + 0.12, uLit * 1.12));
        vA = on * smoothstep(0.15, 0.7, uNight) * (0.9 + 0.1 * sin(uTime * 2.1 + aLamp.x * 40.0));
        vQ = position.xy * 2.0;
        vec4 mv = viewMatrix * vec4(iAt.xyz - vec3(0.0, 0.2 * iAt.w, 0.0), 1.0);
        float s = ${GLOW.toFixed(2)} * iAt.w * (1.0 + 0.6 * smoothstep(30.0, 160.0, -mv.z));   // (a far light looks larger than its lamp)
        mv.xy += position.xy * s; mv.z += 0.25;
        vA *= smoothstep(0.6, 2.4, -mv.z) * (1.0 - smoothstep(200.0, 290.0, -mv.z));
        gl_Position = vA > 0.004 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying float vA;
      void main() {
        float d = dot(vQ, vQ); if (d > 1.0) discard;
        float a = vA * (0.26 * exp(-d * 4.5) + 0.34 * exp(-d * 30.0)) * (1.0 - d);
        gl_FragColor = vec4(1.0, 0.5, 0.15, a);
        #include <colorspace_fragment>
      }`,
  });
}
function lanterns(L) {
  const n = L.lamps.length, uLit = { value: 0 }, attr = new Float32Array(n * 3), ball = new THREE.Sphere();
  const near = paintedPart('moth_lantern')?.geo, far = paintedPart('moth_lantern_far')?.geo;
  const split = !!(near && far), geo = split ? near : mothLantern();
  // Two non-indexed shapes in the same draw. The short stream ends with
  // zero-area triangles at the pivot when a nearby lamp needs the long one.
  if (split) {
    for (const k of ['position', 'normal', 'color', 'glow']) {
      const a = far.attributes[k], data = new a.array.constructor(geo.attributes.position.count * a.itemSize);
      data.set(a.array);
      geo.setAttribute('far' + k[0].toUpperCase() + k.slice(1), new THREE.BufferAttribute(data, a.itemSize, a.normalized));
    }
    geo.setAttribute('aCord', new THREE.InstancedBufferAttribute(Float32Array.from(L.lamps, (l) => l.cord ? 1 : 0), 1));
  }
  const mat = lanternMat(uLit, split), mesh = new THREE.InstancedMesh(geo, mat, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  const box = new THREE.Box3();
  L.lamps.forEach((l, i) => {
    mesh.setMatrixAt(i, M.compose(p.set(l.x, l.y, l.z), q.setFromAxisAngle(up, l.yaw), s.setScalar(l.s)));
    attr.set([l.seed, l.dim ? 1 : 0, l.order], i * 3);
    box.expandByPoint(p);
  });
  geo.setAttribute('aLamp', new THREE.InstancedBufferAttribute(attr, 3));
  box.getBoundingSphere(ball); ball.radius += 2;
  mesh.boundingSphere = ball;
  mesh.name = 'lanterns'; mesh.castShadow = false; mesh.receiveShadow = true; mesh.raycast = () => {};
  mesh.userData.uLit = uLit;
  // it follows the land: set at first sight, eased from then on
  let was = -1;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    if (split) {
      const eye = camera.position;
      const detail = L.lamps.some((l) => !l.cord && (eye.x - l.x) ** 2 + (eye.z - l.z) ** 2 <= 145 * l.s * l.s);
      geo.setDrawRange(0, (detail ? near : far).attributes.position.count);
    }
    const to = G.game && G.game.landDim ? 0 : 1, now = U.uTime.value;
    uLit.value = was < 0 || now < was ? to : uLit.value + Math.sign(to - uLit.value) * Math.min(Math.abs(to - uLit.value), (now - was) / LIGHT_DOWN);
    was = now;
  };
  // the glow round each, and a wider, fainter one before each lamplit window (W.lampStrings.windows: they burn every night)
  const lights = [...L.lamps, ...(L.windows || []).map((w, i) => ({ ...w, dim: true, order: 0, seed: hash2(i, 3, 87) }))], m = lights.length, at = new Float32Array(m * 4), how = new Float32Array(m * 3);
  lights.forEach((l, i) => { at.set([l.x, l.y, l.z, l.s], i * 4); how.set([l.seed, l.dim ? 1 : 0, l.order], i * 3); });
  const hg = new THREE.InstancedBufferGeometry();
  hg.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); hg.setIndex([0, 1, 2, 0, 2, 3]);
  hg.setAttribute('iAt', new THREE.InstancedBufferAttribute(at, 4)); hg.setAttribute('aLamp', new THREE.InstancedBufferAttribute(how, 3)); hg.instanceCount = m;
  hg.boundingSphere = ball;
  const hm = haloMat(uLit), halo = new THREE.Mesh(hg, hm);
  halo.name = 'lantern-glow'; halo.renderOrder = 4; halo.raycast = () => {};
  return [{ mesh, own: [geo, mat, mesh] }, { mesh: halo, own: [hg, hm] }];
}
/** the cords, the poles with their arms, and the mooring poles, one mesh */
function cords(W, L) {
  const b = new GB();
  for (const c of L ? L.cords : []) {
    const n = Math.max(4, Math.round(Math.hypot(c.b[0] - c.a[0], c.b[2] - c.a[2]) / 1.6)), P = Array.from({ length: n + 1 }, (_, i) => new THREE.Vector3(...onCord(c, i / n)));
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), n, 0.022, 3, false), WOODC.cord, { outline: false });
  }
  for (const p of L ? L.poles : []) {
    const [tx, ty, tz] = poleTip(p), at = (k, y) => [p.x + (tx - p.x) * k, y, p.z + (tz - p.z) * k];
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.35], [0.02, p.h * 0.5], [0, p.h * 0.72], [0.09, p.h * 0.9], [0.3, p.h + 0.02], [0.58, p.h + 0.08], [0.84, p.h + 0.03], [1, ty - p.y]].map(([k, y]) => new THREE.Vector3(...at(k, p.y + y)))), 14, 0.042, 5, false), WOODC.pole, {});
    b.cyl(0.1, 0.1, 0.14, 0xe0cfa8, { x: p.x, y: p.y + 0.86, z: p.z, seg: 6, open: true, outline: false });   // lashed to the rail
  }
  for (const m of W.moorings || []) for (let i = 0; i < 7; i++) b.cyl(0.13, 0.13, 0.62, i % 2 ? 0xe8c46a : 0xb55d4c, { x: m.x, y: m.y + i * 0.62, z: m.z, seg: 8, open: i < 6 });
  return b.empty ? null : b.build();
}

// ------------------------------------------------------------------ the Old Fan's cards
/** the six cards as one mesh in the fan's own frame: squares on their lower middle, one behind another, a little bowed */
export function fanGeo() {
  const pos = [], uv = [], nor = [], idx = [], N = 4;
  FAN_CARDS.forEach(([x, y, size, turn, z]) => {
    const o = pos.length / 3, c = Math.cos(turn), s = Math.sin(turn);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const u = i / N, v = j / N, px = (u - 0.5) * size, py = (v - 0.02) * size, bow = 0.045 * size * (Math.cos((u - 0.5) * Math.PI) * v - 0.4 * v);
      pos.push(x + px * c - py * s, y + px * s + py * c, z + bow); uv.push(u, v); nor.push((u - 0.5) * -0.35, 0.25, 0.9);
      if (i < N && j < N) { const a = o + j * (N + 1) + i; idx.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx); g.computeBoundingSphere();
  return g;
}
function fanCards(F) {
  const { tex, own } = landCard('duskwick_fan_card'), geo = fanGeo(), mat = toonMat({ vc: false, map: tex, color: 0xfac4b8, alphaTest: 0.4, side: THREE.DoubleSide, occ: true, rim: 0.4 }), mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'fan-cards'; mesh.position.set(F.x, F.y, F.z); mesh.rotation.y = F.rot; mesh.castShadow = true; mesh.receiveShadow = true;
  return { mesh, own: own ? [geo, mat, tex] : [geo, mat] };
}

// ------------------------------------------------------------------ the Tower's glass
/** the panes of the lamp room and the window: dark, a little of the sky in them. S-165 lights them: material.userData.glowK (day, night) */
function towerGlass(T) {
  const b = new GB(), D = TOWER, yaw = Math.PI - (D.dir * Math.PI) / 180, z = towerR(D.window.y) + 0.1;
  b.cyl(2.86, 2.86, D.glass[1] - D.glass[0], 0, { y: (D.glass[0] + D.glass[1]) / 2, seg: 8, ry: Math.PI / 8, open: true, glow: 1, colorFn: (x, y) => (y > 22.4 ? 0x9a93b0 : 0x6b6478) });
  b.add(new THREE.CircleGeometry(D.window.r, 18), 0, { x: Math.sin(yaw) * z, y: D.window.y, z: Math.cos(yaw) * z, ry: yaw, glow: 1, colorFn: (x, y) => (y > D.window.y ? 0x8b84a2 : 0x5d5670) });
  const { geo } = b.build(), mat = toonMat({ transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, glow: true, glowBase: 0, nightGlow: true, nightGlowAmt: 0, rim: 1 }), mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'tower-glass'; mesh.position.set(T.x, T.y, T.z); mesh.renderOrder = 3; mesh.raycast = () => {};
  return { mesh, own: [geo, mat] };
}

// ------------------------------------------------------------------ rock roofs
/** a lid of rock over a way cut into the ground (a row of W.rockRoofs): over a lane `half` m to either side of the line a → b, and a round room of radius `room` at its
 *  end if it has one. It laps `lap` m on to the rock on either side, which stands `top` high, is `rise` m higher in its middle and leaves the way open from the floor to
 *  `under`. In the land's own cliff painting, laid as the terrain lays it (CLIFF: m a tile), so a cave is one rock with its hill */
const CLIFF = [10.1, 13];
function lid(R, out) {
  const L = Math.hypot(R.bx - R.ax, R.bz - R.az), ux = (R.bx - R.ax) / L, uz = (R.bz - R.az) / L, room = R.room || 0, wide = Math.max(R.half, room) + R.lap, S = 1.25;
  const nS = Math.ceil((L + room + R.lap) / S), nT = 2 * Math.ceil(wide / S), h = (i, j, k) => hash2(i + 40, j + 40, R.seed + k) - 0.5;
  const inside = (s, t) => Math.min(s <= L ? Math.abs(t) - R.half : Math.hypot(s - L, t) - R.half, room ? Math.hypot(s - L, t) - room : Infinity);   // m outside the way itself (< 0: over it)
  const P = [];
  for (let j = 0; j <= nT; j++) for (let i = 0; i <= nS; i++) {
    const s = i * S + (i ? 0.5 * h(i, j, 1) : 0.5 * h(0, j, 1) - 0.1), t = (j - nT / 2) * S + 0.5 * h(i, j, 2), d = inside(s, t), k = Math.min(1, Math.max(0, (R.lap - d) / (R.lap + R.half))), x = R.ax + ux * s + uz * t, z = R.az + uz * s - ux * t;
    const e = k * k * (3 - 2 * k);
    P.push({ d, x, z, s, t, y: R.top - 0.45 + (R.rise + 0.45) * e + (i ? 0.7 : 0.35) * h(i, j, 3) * (0.35 + k) + (i === 0 ? 0.25 : 0), u: R.under + 0.35 * k + 0.3 * h(i, j, 4) });
  }
  const at = (i, j) => P[j * (nS + 1) + i], on = (i, j) => i >= 0 && j >= 0 && i < nS && j < nT && Math.min(at(i, j).d, at(i + 1, j).d, at(i, j + 1).d, at(i + 1, j + 1).d) < R.lap - (i ? 0.5 : 1.3);
  const v = new THREE.Vector3(), w = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
  const tri = (a, b, d, lit) => {
    n.crossVectors(v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), w.set(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize();
    const flat = Math.abs(n.y) > 0.72, side = Math.abs(n.x) > Math.abs(n.z);
    for (const p of [a, b, d]) {
      out.pos.push(...p); out.nor.push(n.x, n.y, n.z); out.uv.push((flat ? p[0] : side ? p[2] : p[0]) / CLIFF[0], (flat ? p[2] : p[1]) / CLIFF[1]);
      c.setRGB(lit, lit, lit); out.col.push(c.r, c.g, c.b);
    }
  };
  const T = (p) => [p.x, p.y, p.z], U = (p) => [p.x, p.u, p.z], quad = (a, b, d, e, lit) => { tri(a, b, d, lit); tri(a, d, e, lit); };
  for (let j = 0; j < nT; j++) for (let i = 0; i < nS; i++) {
    if (!on(i, j)) continue;
    const a = at(i, j), b = at(i + 1, j), d = at(i + 1, j + 1), e = at(i, j + 1);   // (+s then +t: seen from above that is clockwise or not by the axes' own sense)
    quad(T(a), T(b), T(d), T(e), 1); quad(U(a), U(e), U(d), U(b), 0.45);
    for (const [di, dj, p, q] of [[-1, 0, e, a], [1, 0, b, d], [0, -1, a, b], [0, 1, d, e]]) if (!on(i + di, j + dj)) quad(U(p), U(q), T(q), T(p), 0.9);
  }
}
export function rockRoofs(list) {
  const out = { pos: [], nor: [], uv: [], col: [] };
  for (const R of list) lid(R, out);
  const g = new THREE.BufferGeometry(), n = out.pos.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3)); g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.computeBoundingSphere();
  return g;
}
/** the lids' mesh: the cliff's painting, or plain basalt while that is missing */
function roofMesh(W) {
  const key = W.palette && W.palette.cliff, tex = key ? Assets.textures[key + '_hd'] || Assets.textures[key] || null : null, geo = rockRoofs(W.rockRoofs), mat = toonMat({ map: tex, color: tex ? 0xffffff : 0x55495c, occ: true, rim: 0.3 }), g = new THREE.Mesh(geo, mat);
  g.name = 'rock-roofs'; g.castShadow = g.receiveShadow = true;
  return { mesh: g, own: [geo, mat] };
}

/** everything of W's landmarks that is no prop → [{ mesh, own }] and [{ built, kind, name, at?, cull? }] (merged geometry with its outline, drawn with that
 *  scenery kind's own material) */
export function landmarkParts(W) {
  const meshes = [], built = [], L = W.lampStrings;
  if (L && L.lamps.length) meshes.push(...lanterns(L));
  const c = cords(W, L);
  if (c) built.push({ built: c, kind: 'solid', name: 'lamp-cords' });
  if (W.fan) meshes.push(fanCards(W.fan));
  if (W.towerGlass) meshes.push(towerGlass(W.towerGlass));
  if ((W.rockRoofs || []).length) meshes.push(roofMesh(W));
  if (W.vaultDoor) built.push({ built: vaultDoor(), kind: 'big', name: 'vault-door', at: W.vaultDoor, cull: 220 });
  return { meshes, built };
}
