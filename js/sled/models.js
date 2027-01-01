// The sled run's models (S-158a): the tea tray, the flag gates, the start and finish posts, the strip and the
// Sledding Times board. Optional painted kit with code fallbacks, in metres. ART BRIEFs: docs/roadmap/bible/side-content.md #art (prop_tea_tray, prop_sled_flag, prop_sled_board).
import * as THREE from 'three';
import { addPaintedPart, paintedPart } from '../props.js';
import { GB, toonMat, sharedOutline } from '../toon.js';
import { placeAt, clock, SLED } from './ride.js';
import { t } from '../text/index.js';

const FROST = 0x9fdcff, SNOW = 0xf7f7f0, BLUE = 0x3d6fb5, WOOD = 0x8a6a4a;
const FONT = "'Fredoka', 'Nunito', ui-rounded, system-ui, sans-serif";

/** the tea tray, 0.8 m across. Fallback disc (≤ 32 tris) */
export function trayGeo() {
  const part = paintedPart('tray');
  if (part) return part.geo;
  const b = new GB();
  b.add(new THREE.CircleGeometry(0.33, 10), FROST, { y: 0.02, rx: -Math.PI / 2, outline: false });
  b.lathe([[0.33, 0.02], [0.4, 0.09]], SNOW, { seg: 10, outline: false });
  return b.build().geo;
}
/** the tray as Pip holds it up, tipped toward whoever looks */
export function trayBuilt() {
  const part = paintedPart('tray_item');
  if (part) return part;
  const b = new GB();
  b.cyl(0.21, 0.17, 0.05, SNOW, { rx: 1.15, seg: 14 });
  b.cyl(0.165, 0.165, 0.054, FROST, { rx: 1.15, y: 0.004, z: 0.003, seg: 14, outline: false });
  return b.build();
}
/** the Sled Plaque: a wooden plaque with a little sled on it */
export function plaqueBuilt() {
  const part = paintedPart('sled_plaque');
  if (part) return part;
  const b = new GB();
  b.rbox(0.46, 0.34, 0.05, WOOD, { radius: 0.04 });
  b.rbox(0.38, 0.26, 0.05, 0xc9a274, { z: 0.022, radius: 0.03, outline: false });
  b.box(0.24, 0.035, 0.03, BLUE, { y: 0.02, z: 0.055, outline: false });                                    // the seat
  for (const x of [-0.07, 0.07]) b.box(0.02, 0.05, 0.02, SNOW, { x, y: -0.02, z: 0.055, outline: false });
  b.box(0.25, 0.018, 0.03, SNOW, { y: -0.05, z: 0.055, outline: false });                                   // the runner, curling up in front
  b.box(0.06, 0.018, 0.03, SNOW, { x: 0.145, y: -0.028, z: 0.055, rz: 0.9, outline: false });
  return b.build();
}
/** one flag of a gate (fallback ≤ 16 tris): a pole and a blue pennant flying out along +X, seen from both sides */
export function flagGeo() {
  const part = paintedPart('sled_flag');
  if (part) return part.geo;
  const b = new GB(), s = new THREE.BufferGeometry();
  b.cyl(0.035, 0.045, 1.85, SNOW, { y: 0.9, seg: 6, open: true, outline: false });
  s.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.75, 0, 0, 1.33, 0, 0.62, 1.54, 0, 0, 1.75, 0, 0.62, 1.54, 0, 0, 1.33, 0], 3));
  s.computeVertexNormals();
  b.add(s, BLUE, { outline: false });
  return b.build().geo;
}
/** a post of the run at `p` (its rot the way down there; it faces back up), in world space round `o`: 'start', a sign with
 *  arrows down and a rack of trays, or 'finish', a pole with a little chequered flag */
export function postBuilt(kind, p, o) {
  const b = new GB(), g = new GB();
  const part = paintedPart(kind === 'start' ? 'sled_start' : 'sled_finish');
  if (part) {
    const m = new THREE.Matrix4().makeRotationY(p.rot + Math.PI).setPosition(p.x - o.x, p.y - o.y, p.z - o.z);
    part.geo.applyMatrix4(m);
    part.ol?.applyMatrix4(m);
    return part;
  }
  if (kind === 'start') {
    g.cyl(0.07, 0.09, 1.5, WOOD, { y: 0.72, seg: 7 });
    g.rbox(0.86, 0.36, 0.07, SNOW, { y: 1.32, z: 0.07, radius: 0.03 });
    for (const x of [-0.24, 0, 0.24]) {
      g.box(0.07, 0.13, 0.02, BLUE, { y: 1.38, x, z: 0.115, outline: false });
      g.cone(0.1, 0.13, BLUE, { y: 1.26, x, z: 0.115, rz: Math.PI, sz: 0.1, seg: 4, outline: false });
    }
    g.box(0.9, 0.06, 0.32, WOOD, { y: 0.3, x: 0.55 });
    for (const [x, c] of [[0.32, FROST], [0.62, SNOW]]) g.cyl(0.4, 0.4, 0.05, c, { x, y: 0.7, rz: Math.PI / 2 - 0.22, seg: 12 });
  } else {
    g.cyl(0.07, 0.09, 2.1, WOOD, { y: 1.02, seg: 7 });
    g.sphere(0.12, FROST, { y: 2.13, ws: 8, hs: 6 });
    for (let i = 0; i < 6; i++) g.box(0.2, 0.2, 0.03, i % 2 ? BLUE : SNOW, { x: 0.18 + (i % 3) * 0.2, y: i > 2 ? 1.62 : 1.82, outline: false });
  }
  return b.merge(g, { x: p.x - o.x, y: p.y - o.y, z: p.z - o.z, ry: p.rot + Math.PI }).build();
}
/** the ground as it can be drawn: a cell's two triangles may stand above its smooth surface, whichever way it is split */
export function crest(W, x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = W.hAt(i, j), b = W.hAt(i + 1, j), c = W.hAt(i, j + 1), d = W.hAt(i + 1, j + 1);
  const p = u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  const q = u > v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v;
  return Math.max(p, q);
}
/** the strip from s0 to s1 (m down the run): a ribbon of packed snow over the ground, soft at its edges, with two runner
 *  tracks, and a frosty line across the start and the finish. `sides` (the course's): how far it reaches to the left and
 *  right at each metre; the tracks keep inside it. In world space round `o` */
export function stripGeo(run, s0, s1, ground, o, sides = null) {
  const n = 11, ds = new Array(n).fill(0);
  const across = (s) => {
    const u = Math.min(run.len, Math.max(0, s)), i = Math.min(run.len - 1, Math.floor(u));
    for (const k of [0, 1]) {
      const w = sides ? sides[i][k] + (sides[i + 1][k] - sides[i][k]) * (u - i) : SLED.half, tr = Math.min(1, w / 1.1), rim = Math.max(w - 0.2, 0.68 * tr + 0.05);
      [0.5 * tr, 0.68 * tr, (0.68 * tr + rim) / 2, rim, w + 0.35].forEach((d, j) => { ds[k ? 6 + j : 4 - j] = k ? d : -d; });
    }
  };
  const pos = [], col = [], idx = [], pt = {}, c = new THREE.Color(), snow = new THREE.Color(0xfbfdff), frost = new THREE.Color(FROST);
  const from = s0 > 0 ? s0 : -1, to = s1 < run.len ? s1 : run.len + 1, rows = Math.ceil((to - from) * 2) + 1;
  for (let i = 0; i < rows; i++) {
    const s = from + ((to - from) * i) / (rows - 1), end = s < -0.4 || s > run.len + 0.4, line = !end && (s < 0.9 || s > run.len - 0.9);
    across(s);
    for (let k = 0; k < n; k++) {
      placeAt(run, Math.max(0, s), ds[k], pt);
      if (s < 0) { pt.x += Math.sin(pt.yaw) * s; pt.z += Math.cos(pt.yaw) * s; }
      pos.push(pt.x - o.x, ground(pt.x, pt.z) + 0.07 - o.y, pt.z - o.z);
      const track = k === 3 || k === 4 || k === 6 || k === 7;
      c.copy(snow).lerp(frost, line ? 1 : track ? 0.72 : k === 1 || k === n - 2 ? 0.9 : 0.12);
      col.push(c.r, c.g, c.b, end || !k || k === n - 1 ? 0 : line ? 0.95 : 0.88);
      if (i && k) { const a = (i - 1) * n + k - 1; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
export function stripMat() {
  return new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
}

// ---------------------------------------------------------------- the Sledding Times board
const BW = 1.2, BH = 0.92, BY = 0.42;
/** the board (fallback ≤ 12 tris): a slate with the chalk canvas on its face, a wooden back and two flat legs */
export function boardModel(url = null) {
  const g = new THREE.Group(), w = new GB();
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = Math.round((512 * BH) / BW);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  // Keep the original two draws. The slate shares the wood's draw, leaving one for the ink hull.
  if (addPaintedPart(w, 'sled_board')) {
    const body = w.parts[0];
    body.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(body.attributes.position.count * 2).fill(-1), 2));
    const plane = new THREE.PlaneGeometry(BW, BH).toNonIndexed(), uv = plane.attributes.uv;
    w.add(plane, 0xffffff, { y: BY + BH / 2, outline: false });
    plane.setAttribute('uv', uv);
    const mat = toonMat({ map, rim: 0 }), compile = mat.onBeforeCompile, key = mat.customProgramCacheKey;
    mat.customProgramCacheKey = () => key() + '|sled';
    mat.onBeforeCompile = (sh) => {
      compile(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
        vec4 wood = diffuseColor;
        #include <map_fragment>
        if (vMapUv.x < 0.0) diffuseColor = wood;`);
    };
    g.add(new THREE.Mesh(w.body(), mat), new THREE.Mesh(w.ol[0], sharedOutline('prop')));
  } else {
    const quad = (wd, h, x, y, z, color, back) => { const q = new THREE.PlaneGeometry(wd, h); if (back) q.rotateY(Math.PI); w.add(q, color, { x, y, z, outline: false }); };
    quad(BW, BH, 0, BY + BH / 2, -0.03, WOOD, true);
    for (const s of [-1, 1]) for (const back of [false, true]) quad(0.12, BY + 0.1, s * 0.44, BY / 2, back ? -0.03 : -0.01, WOOD, back);
    g.add(new THREE.Mesh(w.build().geo, toonMat({ glow: true })));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), toonMat({ vc: false, map, rim: 0 }));
    face.position.set(0, BY + BH / 2, 0.0);
    g.add(face);
  }
  let img = null, last = [0, null];
  /** chalk the times up: his par, and Pip's best once it has earned its place (else null) */
  const draw = (par, best) => {
    const x = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    if (img) x.drawImage(img, 0, 0, W, H); else frame(x, W, H);
    x.textBaseline = 'middle'; x.fillStyle = '#f7f7f0';
    x.textAlign = 'center'; x.font = `600 52px ${FONT}`; x.fillText(t('ui.sled.board'), W / 2, 76);
    x.fillRect(70, 112, W - 140, 3);
    const row = (y, who, ms, color) => {
      x.fillStyle = color; x.font = `600 46px ${FONT}`;
      x.textAlign = 'left'; x.fillText(who, 58, y, 220);
      x.textAlign = 'right'; x.font = `600 58px ${FONT}`; x.fillText(ms == null ? '-:--.-' : clock(ms), W - 54, y, 220);
    };
    row(172, 'Frostbun', par, '#9fdcff');
    row(256, 'Pip', best, best == null ? '#a9a4ad' : '#ffe9a8');
    map.needsUpdate = true;
  };
  const again = () => draw(...last);
  if (url) {   // the painted slate, when there is one
    const im = new Image(); im.onload = () => { img = im; again(); }; im.src = url;
  }
  try { if (document.fonts && document.fonts.load) document.fonts.load(`600 52px ${FONT}`).then(again, () => {}); } catch (e) { /* the system font stays */ }
  return { group: g, canvas, draw: (par, best) => { last = [par, best]; again(); } };
}
/** the slate itself (no painted decal): a wooden frame, a dusty black board, a chalk bunny in the corner */
function frame(x, W, H) {
  x.fillStyle = '#8a6a4a'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#a5835e'; x.fillRect(6, 6, W - 12, 10); x.fillRect(6, 6, 10, H - 12);
  x.fillStyle = '#3b3540'; x.fillRect(24, 24, W - 48, H - 48);
  x.globalAlpha = 0.06; x.fillStyle = '#ffffff';
  for (let i = 0; i < 14; i++) x.fillRect(30 + ((i * 97) % (W - 120)), 34 + ((i * 53) % (H - 90)), 90, 7);
  x.globalAlpha = 1; x.strokeStyle = '#f7f7f0'; x.lineWidth = 4; x.lineCap = 'round';
  const cx = W / 2, cy = H - 58, o = (a, b, rx, ry, r = 0) => { x.beginPath(); x.ellipse(cx + a, cy + b, rx, ry, r, 0, Math.PI * 2); x.stroke(); };
  o(0, 0, 24, 18); o(-12, -28, 6, 17, -0.2); o(12, -28, 6, 17, 0.2);   // the bunny
  x.fillStyle = '#f7f7f0';
  for (const s of [-1, 1]) { x.beginPath(); x.arc(cx + s * 9, cy - 3, 2.6, 0, Math.PI * 2); x.fill(); }
  x.beginPath(); x.arc(cx, cy + 5, 4, 0.2, Math.PI - 0.2); x.stroke();
}
