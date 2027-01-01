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
import { addPaintedPart, paintedPart } from '../props.js';
import { Assets } from '../assets.js';
import { GB, toonMat, U } from '../toon.js';
import { G } from '../core.js';
import { hash2 } from '../util.js';
import { landCard } from './air-cards.js';
import { railRopeY } from './decks-view.js';
import { onCord, poleTip } from './lamp-strings.js';
import { limb } from './props/duskwick.js';
import { FAN_CARDS, mothLantern, vaultDoor } from './props/duskwick-landmarks.js';
import { TOWER, towerR } from './props/duskwick-tower.js';

/** the seconds the strings take to light down once the beacon burns */
export const LIGHT_DOWN = 4;
/** a lantern's sway (rad, ±) and the glow round it (m across at scale 1) */
export const SWAY = 0.105, GLOW = 2.5;
const WOODC = { pole: 0x8d6f4e, dark: 0x5e4a34, cord: 0x8a6a52, brass: 0x6e5530, rope: 0xbfa97d, ropeHi: 0xd0bc92, crease: 0x66523a };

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
// ------------------------------------------------------------------ the poles
/** how far along its bent line each ring of a pole lies (sevenths), and its radius there: stout on the deck, round at its tip. Every ring of the arm turns by about 25 degrees */
const BENT = [[0, 0.054], [2.6, 0.043], [3.6, 0.041], [4, 0.04], [4.35, 0.039], [5.2, 0.037], [5.85, 0.035], [6.15, 0.033], [6.86, 0.029], [7, 0]];
const WEATHER = Array.from({ length: 8 }, (_, i) => new THREE.Color(WOODC.pole).multiplyScalar(0.91 + 0.02 * i).getHex());
function pole(b, p) {
  const [tx, ty, tz] = poleTip(p), at = (k, y) => [p.x + (tx - p.x) * k, y, p.z + (tz - p.z) * k];
  const line = new THREE.CatmullRomCurve3([[0, -0.35], [0.02, p.h * 0.5], [0, p.h * 0.72], [0.09, p.h * 0.9], [0.3, p.h + 0.02], [0.58, p.h + 0.08], [0.84, p.h + 0.03], [1, ty - p.y]].map(([k, y]) => new THREE.Vector3(...at(k, p.y + y))));
  const seed = hash2(p.x, p.z, 88) * 6;
  b.add(limb(BENT.map(([t]) => line.getPoint(t / 7).toArray()), BENT.map(([, r]) => r), 8, { ref: [Math.cos(p.yaw), 0, -Math.sin(p.yaw)], open: true }), 0, {
    colorFn: (x, y, z, nx, ny, nz) => WEATHER[Math.round(3.5 + 3.5 * Math.sin(Math.atan2(nx, nz) * 3 + seed))],   // (a darker and a paler side to it)
  });
}
/** the ropes that tie the poles to the rails, one part of builder b. list: [pole, how high the rail's rope runs there, how much it rises for each metre to the pole's right].
 *  TURNS snug turns, the middle two parting to let the rail's rope through, a collar round that rope on either side, one turn aslant over them all, a knot and its loose end on the deck's side */
const TURNS = 4, STRAND = 0.0205, ROUND = [0, 42, 74, 106, 138, 180, 222, 254, 286, 318].map((a) => (a * Math.PI) / 180), LASH = (TURNS * (10 * 6 - 4) + 10 * 4 + 2 * 3 * 4 + 28 + 10) * 3;
const ROPE = [WOODC.crease, WOODC.rope, WOODC.ropeHi].map((h) => new THREE.Color(h).toArray());
function lashings(b, list) {
  const pos = new Float32Array(list.length * LASH * 3), nor = new Float32Array(pos.length), col = new Float32Array(pos.length);
  let at = 0;
  for (const [p, y, lean] of list) at = lashing(p, y, lean, pos, nor, col, at);
  const g = new THREE.BufferGeometry();
  for (const [k, v] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.BufferAttribute(v, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(pos.length / 3), 1));
  b.parts.push(g);   // (no ink, like the ropes of the rail and the wraps on its posts)
}
function lashing(p, y, lean, pos, nor, col, o) {
  const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), seed = hash2(p.z, p.x, 89) * 6, S = STRAND, in0 = 0.047;
  // a corner: a round the pole (0 on the deck's side), r out, h up; its normal as (out, up, along the round); its colour
  const put = (q) => {
    const a = q[0], r = q[1], h = q[2], out = q[3], up = q[4], along = q[6] || 0, u = Math.sin(a), v = Math.cos(a), x = u * cs + v * sn, z = v * cs - u * sn, l = Math.sqrt(out * out + up * up + along * along), c = ROPE[q[5]];
    pos[o] = p.x + x * r; pos[o + 1] = y + h + lean * u * r; pos[o + 2] = p.z + z * r;
    nor[o] = (x * out + z * along) / l; nor[o + 1] = up / l; nor[o + 2] = (z * out - x * along) / l;
    col[o] = c[0]; col[o + 1] = c[1]; col[o + 2] = c[2]; o += 3;
  };
  const quad = (a, b, c, d) => { put(a); put(b); put(c); put(a); put(c); put(d); };
  // a strand all round: row(a) → its section from below to above, [r, h, out, up, tone]. On the sea's side, seen by few, its back comes together in one edge
  const ring = (row) => {
    const rows = ROUND.map((a, i) => { const R = row(a).map((q) => [a, ...q]); if (R.length > 3 && i > 3 && i < 7) { const m = R[1].map((v, k) => (v + R[2][k]) / 2); m[5] = 2; R[1] = R[2] = m; } return R; });
    rows.forEach((A, i) => { const D = rows[(i + 1) % rows.length]; for (let k = 0; k < A.length - 1; k++) if (A[k] !== A[k + 1] || D[k] !== D[k + 1]) quad(A[k], D[k], D[k + 1], A[k + 1]); });
  };
  for (let j = 0; j < TURNS; j++) ring((a) => {
    const m = j - (TURNS - 1) / 2, by = Math.sin(a) ** 4, h = m * S * 1.94 + by * (0.027 - 0.004 * Math.abs(m)) * Math.sign(m) + 0.004 * Math.sin(a + seed + j * 2.3);
    const out = in0 + S * (1.5 + 0.2 * Math.sin(seed * 3 + j * 2.1)) + 0.06 * S * Math.sin(2 * a + j) - 0.006 * by;
    return [[in0, h - S, 0.5, -1, 0], [out, h - 0.5 * S, 1, -0.45, 1], [out, h + 0.5 * S, 1, 0.5, 2], [in0, h + S, 0.5, 1, 0]];
  });
  const way = hash2(p.x, p.z, 90) < 0.5 ? -1 : 1, over = in0 + 1.5 * S, aslant = (a) => way * 0.064 * Math.sin(a);
  ring((a) => [[over - 0.3 * S, aslant(a) - 1.05 * S, 0.4, -1, 0], [over + 1.05 * S - 0.006 * Math.sin(a) ** 4, aslant(a), 1, 0.05, 2], [over - 0.3 * S, aslant(a) + 1.05 * S, 0.4, 1, 0]]);
  // the collars: a strand over the rail's rope where it goes into the turns, from above it round the deck's side to below
  for (const s of [-1, 1]) {
    const at = (i) => { const q = 1.9 - i * 1.27, c = Math.sin(q), d = Math.cos(q); return [[0.066, 0.02, -0.7, 0], [0.082, 0.043, 0.15, 2], [0.096, 0.021, 0.8, 0]].map(([r, w, out, t]) => [s * (Math.PI / 2 - (d * w) / r), r, c * w, out, c, t, -s * d]); };
    for (let i = 0; i < 3; i++) { const A = at(i), D = at(i + 1); for (let k = 0; k < 2; k++) { const q = [A[k], D[k], D[k + 1], A[k + 1]]; quad(...(s > 0 ? q : q.reverse())); } }
  }
  // the knot: two flat lumps side by side with a crease between them, on the slanting turn; and its end, curved and thin at the tip
  const ka = way * 0.5, kh = aslant(ka), kr = over + 0.75 * S, side = (q) => ka + (q * S) / kr;
  for (const s of [-1, 1]) {
    const c = s * 0.62, rim = (i) => { const q = ((i + 0.5) * Math.PI) / 3, u = Math.cos(q), v = Math.sin(q); return [side(c + u * 1.05), kr - 0.5 * S, kh + (v * 1.1 - s * way * 0.3) * S, 0.3, v, 0, u]; }, top = (i) => { const [, , , , v, , u] = rim(i); return [side(c + u * 0.62), kr + 0.7 * S, kh + (v * 0.66 - s * way * 0.3) * S, 1, v * 0.6, 2, u * 0.6]; };
    for (let i = 0; i < 5; i++) { const k = i + (s > 0 ? 3 : 0); quad(rim(k), rim(k + 1), top(k + 1), top(k)); }   // (open where the other one lies against it)
    for (let i = 1; i < 5; i++) { put(top(0)); put(top(i)); put(top(i + 1)); }
  }
  const end = [[0.5, -0.9, 0.3, 0.6], [1.15, -2.5, 0.75, 0.52], [1.05, -4.1, 0.5, 0.42], [0.45, -5.5, 0.15, 0]];   // [along, up, out, half its breadth], in strands
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
    const [u, h, w, r] = end[k], [u2, h2, w2, r2] = end[k + 1], mid = (q, v, e) => [side(q * way), kr + (e + 0.3) * S, kh + v * S, 1, 0.1, 2], edge = (q, v, e, b) => [side(q * way + s * b), kr + (e - 0.45) * S, kh + v * S, 0.5, 0, 0, s];
    const T = [edge(u, h, w, r), edge(u2, h2, w2, r2), mid(u2, h2, w2), mid(u, h, w)];
    if (r2) { if (s > 0) quad(T[3], T[2], T[1], T[0]); else quad(...T); } else for (const q of s > 0 ? [T[3], T[2], T[0]] : [T[0], T[2], T[3]]) put(q);
  }
  return o;
}
/** the cords, the poles with their arms, and the mooring poles, one mesh */
function cords(W, L) {
  const b = new GB();
  for (const c of L ? L.cords : []) {
    const n = Math.max(4, Math.round(Math.hypot(c.b[0] - c.a[0], c.b[2] - c.a[2]) / 1.6)), P = Array.from({ length: n + 1 }, (_, i) => new THREE.Vector3(...onCord(c, i / n)));
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), n, 0.022, 3, false), WOODC.cord, { outline: false });
  }
  const tied = [];
  for (const p of L ? L.poles : []) {
    pole(b, p);
    const rope = (d) => railRopeY(W, p.x + Math.cos(p.yaw) * d, p.z - Math.sin(p.yaw) * d) ?? p.y + 0.8;
    tied.push([p, rope(0), (rope(0.08) - rope(-0.08)) / 0.16]);
  }
  if (tied.length) lashings(b, tied);
  (W.moorings || []).forEach((m, k) => {
    if (addPaintedPart(b, 'mooring_pole', new THREE.Matrix4().makeRotationY(0.6 + k * 2.4).setPosition(m.x, m.y, m.z))) return;   // (each leans its own way)
    for (let i = 0; i < 7; i++) b.cyl(0.13, 0.13, 0.62, i % 2 ? 0xe8c46a : 0xb55d4c, { x: m.x, y: m.y + i * 0.62, z: m.z, seg: 8, open: i < 6 });
  });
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
 *  end if it has one. A brow: a round nose at the mouth, THICK m through and sagging a little to its ends, a shallow arch under it, and a soft hump `rise` m over `top` that
 *  sinks into the hill all round, its edges down in the rock on either side (BROW: how wide it is there, where it begins and how low it lands, left and right of the way in).
 *  Open from the floor to `under`. In the land's own cliff painting, one piece from the back over the nose and in under the arch, at the terrain's scale (CLIFF: m a tile) */
const CLIFF = [10.1, 13], THICK = 0.62;
const ease = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const along = (rows, s) => { let i = 1; while (i < rows.length - 1 && s > rows[i][0]) i++; const [a, b] = [rows[i - 1], rows[i]], k = Math.min(1, Math.max(0, (s - a[0]) / (b[0] - a[0]))); return [1, 2].map((q) => a[q] + (b[q] - a[q]) * k); };
/** by its foot on either side: rows of [m in from the mouth, how wide, how high its edge lies]; nose: where that side of it begins */
const BROW = {
  lane: [{ nose: 0.1, edge: [[0, 3.95, 4.75], [1.5, 4.25, 5.1], [3, 4.3, 5.2]] }, { nose: 0.1, edge: [[0, 3.95, 4.75], [1.5, 4.25, 5.1], [3, 4.3, 5.2]] }],
  nook: [{ nose: 0.5, edge: [[0.4, 3.35, 1.95], [1, 3.5, 2.5], [1.8, 3.55, 2.8], [3, 3.6, 2.8]] }, { nose: 1.5, edge: [[0.9, 3.25, 1.85], [1.5, 3.4, 2.0], [2.2, 3.55, 2.2], [3, 3.75, 2.6], [4, 3.75, 2.8]] }],
};
function lid(R, out) {
  const L = Math.hypot(R.bx - R.ax, R.bz - R.az), ux = (R.bx - R.ax) / L, uz = (R.bz - R.az) / L, room = R.room || 0, side = BROW[room ? 'lane' : 'nook'];
  const back = L + (room ? room + 2.3 : 2.4), nT = room ? 16 : 18, S = [0, 0.07, 0.2, 0.4, 0.75, 1.3, 2, 2.9];
  while (S.at(-1) < back - 1.7) S.push(S.at(-1) + (room ? Math.min(1.7, (back - S.at(-1)) / Math.ceil((back - S.at(-1)) / 1.7)) : 1.0));
  S[S.length - 1] = back;
  const lump = (s, t) => 0.5 * Math.sin(s * 0.9 + R.seed) * Math.cos(t * 0.8 + R.seed * 2) + 0.5 * Math.sin(s * 0.37 + t * 1.1 + R.seed);
  // one point of it: k -1 … 1 from its left edge to its right one, s m in → where across, the roof over it and the arch under it
  const at = (k, i) => {
    const e = side[k < 0 ? 0 : 1], a = Math.abs(k), nose = -0.28 + (e.nose + 0.28) * ease(0.25, 0.9, a) + 0.1 * Math.sin(k * 5 + R.seed), s = nose + (back - nose) * (S[i] / back), [w0, y0] = along(e.edge, s);
    const w = room ? Math.max(w0, Math.sqrt(Math.max(0, (room + 2.3) ** 2 - (s - L) ** 2))) : s > 3.4 ? w0 * Math.sqrt(Math.max(0.02, 1 - ((s - 3.4) / (back - 3.3)) ** 2)) : w0, t = k * w;
    const low = room ? y0 : y0 + (R.top - 0.25 - y0) * ease(2, 5, s), flat = room ? Math.max(0, w - 4.3) : 0, r = Math.abs(t) / w, arch = R.under + 0.3 * (1 - Math.min(1, t * t / (R.half + 0.3 + flat) ** 2));
    const under = arch + (low - 0.25 - arch) * Math.max(ease(0.62, 1, r) ** 1.5, ease(back - 2.7, back - (room ? 0 : 1.2), s)), end = room ? 1 - ease(room - 1.5, room + 2.3, Math.max(0, s - L)) : 1 - ease(1.8, back, s);
    const peak = R.top + R.rise + 0.16 * lump(s, t), full = (1 - Math.min(1, r) ** 2.6) ** 0.8, hill = low + (peak - low) * (0.6 + 0.4 * ease(-0.4, 2, s)) * end * full + (room ? 0 : ease(3, 4.6, s) * (0.17 * Math.sin(1.9 * t + 0.7) + 0.1 * Math.sin(4.3 * t + 2)));   // (it goes into the soil in an uneven line)
    const face = under + THICK * (1 - (room ? 0.65 : 0.35) * ease(0.7, 1, r)) * ease(back, back - 2, s), roof = Math.max(hill, face) + 0.12 * Math.max(0, 1 - Math.abs(hill - face) / 0.4) ** 2;   // (never thinner than its nose)
    const lip = Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, S[i] / 0.4)) ** 2)), mid = under + THICK * 0.45;   // (round at the nose)
    return { s, t, x: R.ax + ux * s + uz * t, z: R.az + uz * s - ux * t, y: mid + (roof - mid) * lip, u: mid + (under - mid) * lip };
  };
  const P = [], N = S.length - 1, row = 2 * N + 1;   // each row across is one strip: from under the back out to the nose and home over the roof
  for (let j = 0; j <= nT; j++) {
    const k = Math.sin(((j / nT) * 2 - 1) * Math.PI / 2) * 0.35 + ((j / nT) * 2 - 1) * 0.65, line = [];
    for (let i = -N; i <= N; i++) { const p = at(k, Math.abs(i)); line.push({ x: p.x, y: i < 0 ? p.u : p.y, z: p.z, t: p.t, s: p.s, in: i < 0 }); }
    let v = line[N].y;
    line[N].v = v;
    for (const d of [1, -1]) for (let i = N + d, l = v; i >= 0 && i < row; i += d) { const p = line[i], q = line[i - d]; l += d * Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z); p.v = l; }
    P.push(...line);
  }
  // soft light over it, dark under it, and dark where it goes into the wall
  const n = P.map(() => new THREE.Vector3()), a = new THREE.Vector3(), b = new THREE.Vector3(), tris = [];
  for (let j = 0; j < nT; j++) for (let i = 0; i < row - 1; i++) { const c = j * row + i, d = c + row; tris.push([c, d + 1, d], [c, c + 1, d + 1]); }
  for (const [i, j, k] of tris) { a.set(P[j].x - P[i].x, P[j].y - P[i].y, P[j].z - P[i].z); b.set(P[k].x - P[i].x, P[k].y - P[i].y, P[k].z - P[i].z); a.cross(b); for (const q of [i, j, k]) n[q].add(a); }
  for (const v of n) v.normalize();
  const face = Math.abs(ux) > Math.abs(uz);
  for (const T of tris) for (const q of T) {
    const p = P[q], m = n[q], lit = p.in ? 0.3 + 0.32 * ease(1.6, -0.2, p.s) + (room ? 0.17 : 0.08) * ease(1.8, 3.6, p.s) : 0.7 + 0.2 * ease(0.2, 0.9, m.y);
    out.pos.push(p.x, p.y, p.z); out.nor.push(m.x, m.y, m.z); out.uv.push(((room ? CLIFF[0] / 2 : face ? R.az : R.ax) + (face ? -ux : uz) * p.t) / CLIFF[0], (p.v + (room || p.in ? 0 : ease(1, 3, p.s) * (p.s + R.top + 0.4 - p.v + 0.75 * p.t + 0.2 * Math.sin(p.t * 1.3 + p.s)))) / CLIFF[1]);   // (the room is wider than a tile: its edges lie over the side walls; behind the Cupboard's hump it is laid from above and aslant, as on the hill)
    out.col.push(lit * 0.96, lit * 0.926, lit * 1.08);
  }
}
/** what grows beside the mouth of the Coral Cupboard, at the foot of its side walls where nobody walks: [{ geo, ol }, x, y, z, turn, size], once its model is here */
function dressing(W) {
  const part = paintedPart('coral_dressing'), R = W.rockRoofs.find((r) => !r.room);
  if (!part || !R) return [];
  const L = Math.hypot(R.bx - R.ax, R.bz - R.az), ux = (R.bx - R.ax) / L, uz = (R.bz - R.az) / L;
  return [[0.4, -2.85, 0.5, 0.95], [1.3, 2.95, 2.4, 0.56]].map(([s, t, turn, size]) => { const x = R.ax + ux * s + uz * t, z = R.az + uz * s - ux * t; return [part, x, W.hAt(x, z) - 0.02, z, turn, size]; });
}
/** a lump of the wall under one of them, half sunk in it, in the same painting: r m round */
function knob(out, x, y, z, r) {
  const N = 9, rows = [[1, -0.7], [1.06, -0.1], [0.92, 0.3], [0.5, 0.52]], at = (i, j) => { const a = (i / N) * Math.PI * 2, [w, h] = rows[j] || [0, 0.56], q = r * w * (1 + 0.1 * Math.sin(a * 3 + x)); return [x + Math.sin(a) * q, y + h * r, z + Math.cos(a) * q, Math.sin(a) * w, 0.25 + 0.5 * j - (j === 0 ? 0.3 : 0), Math.cos(a) * w]; };
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < N; i++) {
    const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    for (const p of rows[j + 1] ? [a, b, c, a, c, d] : [a, b, c]) {
      const l = Math.hypot(p[3], p[4], p[5]), lit = 0.34 + 0.14 * (p[4] / l);
      out.pos.push(p[0], p[1], p[2]); out.nor.push(p[3] / l, p[4] / l, p[5] / l); out.uv.push((p[0] - p[2]) * 0.7 / CLIFF[0], p[1] / CLIFF[1]); out.col.push(lit * 0.96, lit * 0.926, lit * 1.08);
    }
  }
}
/** `dress` (dressing) is drawn with the lids in their one draw: its triangles all look at one plain spot of the painting (PLAIN: where, and its colour there), their own
 *  colours made up for that, and its ink is a second skin turned inside out */
const PLAIN = { uv: [0.6582, 0.5], tone: [0.0887, 0.0675, 0.0857] };
export function rockRoofs(list, dress = []) {
  const out = { pos: [], nor: [], uv: [], col: [] }, v = new THREE.Vector3(), m = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (const R of list) lid(R, out);
  for (const [, x, y, z, , size] of dress) knob(out, x, y - 0.2 * size, z, 0.42 * size);
  for (const [{ geo, ol }, x, y, z, turn, size] of dress) for (const [g, ink] of [[geo, 0], [ol, 0.02]]) {
    if (!g) continue;
    const A = g.attributes, I = g.index, count = I ? I.count : A.position.count;
    for (let k = 0; k < count; k++) {
      const c = k - (k % 3) + (ink ? 2 - (k % 3) : k % 3), i = I ? I.getX(c) : c;
      m.fromBufferAttribute(A.normal, i).applyAxisAngle(up, turn); v.fromBufferAttribute(A.position, i).applyAxisAngle(up, turn).multiplyScalar(size).addScaledVector(m, ink);
      out.pos.push(x + v.x, y + v.y, z + v.z); out.nor.push(m.x, m.y, m.z); out.uv.push(...PLAIN.uv);
      const q = ink ? [0.042, 0.023, 0.014] : [A.color.getX(i), A.color.getY(i), A.color.getZ(i)];
      out.col.push(...q.map((c, k) => c / PLAIN.tone[k]));
    }
  }
  const g = new THREE.BufferGeometry(), n = out.pos.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3)); g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.computeBoundingSphere();
  return g;
}
/** the lids' mesh: the cliff's painting, or plain basalt while that is missing */
function roofMesh(W) {
  const key = W.palette && W.palette.cliff, tex = key ? Assets.textures[key + '_hd'] || Assets.textures[key] || null : null;
  const geo = rockRoofs(W.rockRoofs, tex ? dressing(W) : []), mat = toonMat({ map: tex, color: tex ? 0xffffff : 0x55495c, occ: true, rim: 0.3 }), g = new THREE.Mesh(geo, mat);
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
