// What a stilt town's decks look like (S-083; the data: js/realms/decks.js): weathered boards, stilts down to the bed, rope rails on
// posts, a bollard, still pools above the sea and a lattice gate. Every deck of a group is one mesh with one outline, so a whole
// town is a handful of draws. js/scatter.js (Scenery.buildDecks) owns the geometry it gets from here. The jetty kit's round
// pilings (js/props-kit.js kitJettyPost, S-068b) stand on the jetty and the pier; the boards, the thin posts and the rope are drawn here.
import * as THREE from 'three';
import { GB } from '../toon.js';
import { paintedPart } from '../props.js';
import { hash2, len2, TAU } from '../util.js';
import { deckSides, deckStilts, deckTop } from './decks.js';

const C = { board: [0x9b7b56, 0xa58660, 0x8e7150, 0xab8d69, 0x957650], gap: 0x4f3e2c, beam: 0x7a5f43, stilt: 0x6b543c, post: 0x7a6450, rope: 0xc9b48a, iron: 0x4a4a52, brass: 0xb98a3c };
const PITCH = 0.46, BOARD = 0.415, THICK = 0.09;   // m: board to board, a board's width and depth
const UP = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

/** a round bar from p to q ([x, y, z]) */
function bar(b, p, q, r, color, o = {}) {
  _a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  const L = _a.length();
  _e.setFromQuaternion(_q.setFromUnitVectors(UP, _a.divideScalar(L)));
  b.cyl(r, r, L, color, { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, z: (p[2] + q[2]) / 2, rx: _e.x, ry: _e.y, rz: _e.z, seg: 5, open: true, ...o });
}
/** a deck's boards over a dark bed (the gaps), long ones cut into staggered lengths */
function boards(b, D, seed) {
  const ang = Math.atan2(D.dx, D.dz), pitch = Math.atan2(D.h1 - D.h0, D.len), along = D.deck.plank === 'along', slope = Math.hypot(D.len, D.h1 - D.h0) / D.len;
  const put = (u, v, w, l, color, y, t) => {   // u: along a → b, v: across; w, l: the board across and along
    const x = D.ax + D.dx * u + D.dz * v, z = D.az + D.dz * u - D.dx * v;
    b.box(w, t, l * slope, color, { x, y: D.h0 + ((D.h1 - D.h0) * u) / D.len + y, z, ry: ang, rx: -pitch, order: 'YXZ', outline: false });
  };
  if (D.deck.steps) {   // S-084b: treads, each level, half of them over the slope Pip's feet follow and half under it
    const n = Math.round(D.len / 0.35), run = D.len / n;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * run, y = D.h0 + ((D.h1 - D.h0) * u) / D.len - 0.045, col = C.board[(hash2(i, seed, 8) * C.board.length) | 0];
      b.box(D.w + 0.06, 0.07, run + 0.05, col, { x: D.ax + D.dx * u, y, z: D.az + D.dz * u, ry: ang, outline: false });
    }
    return;
  }
  put(D.len / 2, 0, D.w - 0.04, D.len - 0.02, C.gap, -0.12, 0.05);
  const span = along ? D.len : D.w, rows = Math.max(1, Math.round((along ? D.w : D.len) / PITCH)), step = (along ? D.w : D.len) / rows, wide = step * (BOARD / PITCH);
  for (let i = 0; i < rows; i++) {
    const at = (i + 0.5) * step, cuts = [0];
    if (span > 5.5) for (let c = 2 + hash2(i, seed, 5) * 2.6; c < span - 1.2; c += 3.1 + hash2(i, Math.round(c * 9) + seed, 6) * 1.6) cuts.push(c);
    cuts.push(span);
    for (let q = 0; q < cuts.length - 1; q++) {
      const m = (cuts[q] + cuts[q + 1]) / 2, l = cuts[q + 1] - cuts[q] - (q ? 0.03 : 0), col = C.board[(hash2(i * 7 + q, seed, 8) * C.board.length) | 0], dy = -THICK / 2 - 0.012 * hash2(i, q + seed, 9);
      if (along) put(m, at - D.w / 2, wide, l, col, dy, THICK); else put(at, m - D.w / 2, l, wide, col, dy, THICK);
    }
  }
}
/** the beams under a deck's edges and its stilts down to the ground */
function frame(b, D, stilts) {
  for (const S of deckSides(D)) {
    const L = len2(S.bx - S.ax, S.bz - S.az), ux = (S.bx - S.ax) / L, uz = (S.bz - S.az) / L, yA = deckTop(D, S.ax, S.az), yB = deckTop(D, S.bx, S.bz);
    const inX = -S.nx * 0.07, inZ = -S.nz * 0.07;
    b.box(0.12, 0.2, Math.hypot(L, yB - yA) - 0.02, C.beam, { x: (S.ax + S.bx) / 2 + inX, y: (yA + yB) / 2 - 0.2, z: (S.az + S.bz) / 2 + inZ, ry: Math.atan2(ux, uz), rx: -Math.atan2(yB - yA, L), order: 'YXZ' });
  }
  for (const s of stilts) if (s.deck === D) b.cyl(0.12, 0.15, s.top - s.foot + 0.6, C.stilt, { x: s.x, y: (s.top + s.foot - 0.6) / 2, z: s.z, seg: 7 });
}
/** a rail's two ropes: how high over the deck each is tied to the posts, and how far it sags between them */
const ROPES = [[0.86, 0.1], [0.46, 0.08]];
/** posts and two sagging ropes along each of a deck's rails */
function rails(b, D, posts) {
  for (const r of D.deck.rails) {
    const L = len2(r.bx - r.ax, r.bz - r.az), n = Math.max(1, Math.round(L / 2)), at = (t) => [r.ax + (r.bx - r.ax) * t, r.y0 + (r.y1 - r.y0) * t, r.az + (r.bz - r.az) * t];
    for (let i = 0; i <= n; i++) {
      const p = at(i / n);
      if (posts.some((q) => len2(q[0] - p[0], q[1] - p[2]) < 0.3 && Math.abs(q[2] - p[1]) < 0.4)) continue;
      posts.push([p[0], p[2], p[1]]);
      b.cyl(0.06, 0.075, 1.12, C.post, { x: p[0], y: p[1] + 0.42, z: p[2], seg: 6 });
    }
    for (let i = 0; i < n; i++) for (const [y, sag] of ROPES) {
      let a = at(i / n); a[1] += y;
      for (let k = 1; k <= 3; k++) { const q = at((i + k / 3) / n); q[1] += y - (k < 3 ? sag : 0); bar(b, a, q, 0.026, C.rope, { outline: false }); a = q; }
    }
  }
}

/** the upper rope of the rail that runs by (x, z), as rails() hangs it → its height there; null where no rail is */
export function railRopeY(W, x, z) {
  for (const D of W.bridges) for (const r of D.deck ? D.deck.rails : []) {
    const L = len2(r.bx - r.ax, r.bz - r.az), ux = (r.bx - r.ax) / L, uz = (r.bz - r.az) / L, t = (x - r.ax) * ux + (z - r.az) * uz;
    if (t < 0 || t > L || Math.abs((x - r.ax) * uz - (z - r.az) * ux) > 0.2) continue;
    const q = (t / L) * Math.max(1, Math.round(L / 2)) % 1, [y, sag] = ROPES[0];   // (from post to post by thirds: down, level, up)
    return r.y0 + ((r.y1 - r.y0) * t) / L + y - sag * Math.min(1, 3 * q, 3 * (1 - q));
  }
  return null;
}

/** the merged meshes of W's decks: [{ group, built: { geo, ol } }] */
export function deckMeshes(W) {
  const groups = new Map(), stilts = deckStilts(W), posts = [];
  // S-084a: where one of the kit's pilings stands (a prop, on the rail line) it is the post and the stilt
  for (const p of W.props) if (p.type === 'kit_jetty_post') posts.push([p.x, p.z, p.y]);
  W.bridges.forEach((D, i) => {
    if (!D.deck) return;
    const g = D.deck.group;
    if (!groups.has(g)) groups.set(g, new GB());
    const b = groups.get(g);
    boards(b, D, i * 31 + 7); frame(b, D, stilts); rails(b, D, posts);
  });
  for (const c of W.colliders) if (c.kind === 'bollard') {
    const b = groups.values().next().value, y = c.y0;
    b.cyl(0.13, 0.17, 0.46, C.iron, { x: c.x, y: y + 0.23, z: c.z, seg: 10 });
    b.cyl(0.21, 0.16, 0.1, C.iron, { x: c.x, y: y + 0.47, z: c.z, seg: 10 });
    for (const h of [0.14, 0.21]) b.torus(0.17, 0.035, C.rope, { x: c.x, y: y + h, z: c.z, rx: Math.PI / 2, rs: 5, ts: 12, outline: false });
  }
  return [...groups].map(([group, b]) => ({ group, built: b.build() }));
}

/** a lattice gate ({ x, y, z, rot, w }) across a landing: two posts, a bar and crossed brass slats */
export function latticeGate(g) {
  const b = new GB(), hw = g.w / 2;
  for (const s of [-1, 1]) { b.cyl(0.09, 0.11, 2.2, C.stilt, { z: s * hw, y: 1.1, seg: 8 }); b.sphere(0.13, C.brass, { z: s * hw, y: 2.26, ws: 8, hs: 6 }); }
  for (const y of [0.22, 1.86]) b.box(0.09, 0.1, g.w, C.beam, { y });
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) {
    const z0 = (i / 3) * hw, z1 = z0 + s * hw * 0.62, k = Math.min(1, Math.max(0, (hw * 0.96 - Math.abs(z0)) / Math.max(1e-6, Math.abs(z1) - Math.abs(z0) || 1e-6)));
    const t = Math.abs(z1) > hw * 0.96 ? k : 1;
    if (t > 0.12) bar(b, [0.02 * s, 0.24, z0], [0.02 * s, 0.24 + 1.6 * t, z0 + (z1 - z0) * t], 0.028, C.brass, { outline: false });
  }
  return b.build();
}

/** Water, cobbles, reflected light and weeds share the original tide draw. Warp each
 * unit rim and the water below it by the same polar function, following the reef. */
function tideGeo(W, list, rims) {
  const pos = [], col = [], normal = [], N = 56;
  const stops = [[0, 0x1f8f95], [0.49, 0x289699], [0.78, 0x3fa79a], [0.93, 0x72c4b3], [1, 0xf6d6c8]];
  const colors = stops.map(([, c]) => new THREE.Color(c));
  list.forEach((p, i) => {
    const phase = i * 2.4, c = Math.cos(phase), s = Math.sin(phase);
    const edge = (a) => 1 + 0.134 * Math.sin(2 * a + i) + 0.087 * Math.sin(3 * a + 1.8 * i) - 0.053 * Math.cos(4 * a + i);
    const point = (u, v, h) => {
      const x = p.x + p.r * (c * u + s * v), z = p.z + p.r * (c * v - s * u);
      return [x, W.hAt(x, z) + 0.03 + h, z];
    };
    let last;
    stops.forEach(([r], j) => {
      const row = Array.from({ length: N }, (_, k) => {
        const a = k * TAU / N, d = r * edge(a);
        return point(d * Math.sin(a) + 0.24 * (1 - r), d * Math.cos(a) - 0.15 * (1 - r), 0);
      });
      const vertex = (p, l) => { pos.push(...p); colors[l].toArray(col, col.length); normal.push(0, 1, 0); };
      if (j) for (let k = 0; k < N; k++) {
        const n = (k + 1) % N;
        vertex(last[k], j - 1); vertex(row[k], j); vertex(row[n], j);
        if (j > 1) { vertex(last[k], j - 1); vertex(row[n], j); vertex(last[n], j - 1); }
      }
      last = row;
    });
    const { position: P, color: C, normal: B } = rims[i % rims.length].geo.attributes;
    for (let k = 0; k < P.count; k++) {
      const x = P.getX(k), z = P.getZ(k), d = edge(Math.atan2(x, z));
      pos.push(...point(x * d, z * d, P.getY(k)));
      col.push(C.getX(k), C.getY(k), C.getZ(k));
      normal.push(c * B.getX(k) + s * B.getZ(k), B.getY(k), c * B.getZ(k) - s * B.getX(k));
    }
  });
  const g = new THREE.BufferGeometry();
  for (const [name, data] of [['position', pos], ['color', col], ['normal', normal]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(pos.length / 3), 1));
  g.computeBoundingSphere();
  return g;
}

/** the still pools (W.tidePools) as one flat mesh: teal in the middle, pale at the edge. A tide pool lies on the reef and follows it,
 *  a hot pool is level */
export function poolsGeo(W, kind) {
  const pos = [], col = [], c = new THREE.Color(), RINGS = [[0, '#2f938f'], [0.62, '#46b3a8'], [0.86, '#8fd6c4'], [1, '#f2ecd8']], N = 22;
  const list = (W.tidePools || []).filter((p) => p.kind === kind);
  if (kind === 'tide' && list.length) {
    const rims = ['pool_rim_a', 'pool_rim_b', 'pool_rim_c'].map(paintedPart);
    if (rims.every(Boolean)) return tideGeo(W, list, rims);
  }
  list.forEach((p, q) => {
    const at = (ring, k) => {
      const a = (k / N) * TAU, wob = kind === 'tide' ? 1 + 0.16 * Math.sin(a * 2 + q * 2.1) + 0.09 * Math.sin(a * 3 + q) : 1, r = p.r * RINGS[ring][0] * wob, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      return [x, kind === 'tide' ? W.hAt(x, z) + 0.03 : p.y, z, ring];
    };
    const tri = (...V) => { for (const v of V) { pos.push(v[0], v[1], v[2]); c.set(RINGS[v[3]][1]); col.push(c.r, c.g, c.b); } };
    for (let k = 0; k < N; k++) for (let r = 0; r < RINGS.length - 1; r++) {
      const a = at(r, k), b = at(r, k + 1), d = at(r + 1, k), e = at(r + 1, k + 1);
      tri(a, d, e); if (r) tri(a, e, b);
    }
  });
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry(), n = pos.length / 3, up = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) up[i * 3 + 1] = 1;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.computeBoundingSphere();
  return g;
}
