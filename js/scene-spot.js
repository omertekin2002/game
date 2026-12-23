// Where a scene's figure high over Pip can be seen from the place he stands in (S-090: the Lamp Thief over the Tower's stair, js/cutscenes.js
// `spawn` with `out`). Pure: no Three.js, no DOM (tests/starkin.test.js).
//  deckHit(b, a, p, pad) → does the straight line from a to p go through deck b (a W.bridges record, `pad` m wider)? Decks may lie over each other,
//    so each is asked by itself, at its own height: W.bridgeAt knows only the first one at a place.
//  inSight(W, eye, p, pad) → is the line from the eye to p clear of every deck and collider?
//  hoverSpot(W, eye, at, { out, up, h }) → { x, z, slant: { x, z }, clear }: where a figure h m tall hovers at the height of `at`, the middle of the
//    ledge it belongs to, so that the eye sees all of it, and all of its flight `up` m high.
//    First `out` m from `at` toward Pip, or just past the edge of the decks there when that is farther. If that is hidden, or its way up is,
//    the best place round the ledge that is not. `clear` is false when there is none (then it is the first place).
//    slant: how far it drifts for each metre it rises, straight away from the eye: seen from there it goes straight up all the same. It is 0
//    unless a deck is over Pip's head. What rises plumb comes over his head in the end, and would go behind that deck.

/** a deck as it is drawn, with its beams, is SLAB m thick; a line passes its edge by EDGE m at least; half the figure's width */
const SLAB = 0.35, EDGE = 0.12, HALF = 0.3;
/** the search: `past` m over a deck's edge and `off` m from right over Pip at least; round the ledge every `turn` rad, outward every `step` m up to
 *  `far` m; the slants tried. The best place is the one near the ledge: its distance in m, + `bend` for each rad away from Pip's side, + `over` for each
 *  metre nearer than `near` to right over him (the look would be too steep), + `lean` × the slant */
export const SPOT = { past: 0.45, off: 0.5, turn: Math.PI / 15, step: 0.25, far: 3.5, slants: [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4], bend: 0.3, near: 1.6, over: 0.8, lean: 5 };
/** the heights of its flight it is looked at (m) */
const RISE = [60, 26, 12, 5, 2, 0.8, 40, 18, 8, 3, 1.3];

/** iv cut to where m·k + c lies in [a, b] (empty: its start is past its end) */
function cut(iv, m, c, a, b) {
  if (Math.abs(m) < 1e-12) { if (c < a || c > b) iv[0] = 2; return; }
  const p = (a - c) / m, q = (b - c) / m;
  iv[0] = Math.max(iv[0], Math.min(p, q)); iv[1] = Math.min(iv[1], Math.max(p, q));
}
const _iv = [0, 1];
export function deckHit(b, a, p, pad = 0) {
  const dx = p.x - a.x, dy = p.y - a.y, dz = p.z - a.z, x = a.x - b.ax, z = a.z - b.az, iv = _iv;
  const along = dx * b.dx + dz * b.dz, from = x * b.dx + z * b.dz, rise = (b.h1 - b.h0) / b.len;
  iv[0] = 0; iv[1] = 1;
  cut(iv, along, from, -pad, b.len + pad);
  cut(iv, dz * b.dx - dx * b.dz, z * b.dx - x * b.dz, -b.w / 2 - pad, b.w / 2 + pad);
  cut(iv, dy - rise * along, a.y - b.h0 - rise * from, -SLAB, b.arch || 0);
  return iv[0] <= iv[1];
}
const PROBE = { terrain: false, water: false, decks: false };
const free = (W, a, p, r) => !W.probeSegment || W.probeSegment(a.x, a.y, a.z, p.x, p.y, p.z, r, PROBE) >= 1;
export const inSight = (W, eye, p, pad = EDGE) => !W.bridges.some((b) => deckHit(b, eye, p, pad)) && free(W, eye, p, 0.05);

export function hoverSpot(W, eye, at, { out = 0, up = 0, h = 1 } = {}) {
  const K = SPOT, ux = eye.x - at.x, uz = eye.z - at.z, far = Math.hypot(ux, uz), a0 = far > 1e-6 ? Math.atan2(ux, uz) : 0;
  // (the decks over his eyes that are near enough to matter)
  const V = { bridges: W.bridges.filter((b) => Math.max(b.h0, b.h1) > eye.y && Math.hypot((b.ax + b.bx) / 2 - at.x, (b.az + b.bz) / 2 - at.z) < b.len / 2 + b.w + far + 8), probeSegment: W.probeSegment ? (...a) => W.probeSegment(...a) : null };
  const level = V.bridges.filter((b) => Math.max(b.h0, b.h1) > at.y - 0.6 && Math.min(b.h0, b.h1) < at.y + 0.6);
  const on = (x, z) => level.some((b) => deckHit(b, { x, y: at.y + 0.6, z }, { x, y: at.y - 0.6, z }));
  const edge = (a) => { let e = 0; while (e < 12 && on(at.x + Math.sin(a) * e, at.z + Math.cos(a) * e)) e += 0.1; return Math.max(out, e && e + K.past); };
  const place = (a, r) => ({ x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r });
  const P = { x: 0, y: 0, z: 0 }, T = { x: 0, y: 0, z: 0 };
  const seen = (x, y, z) => { P.x = x; P.y = y; P.z = z; return inSight(V, eye, P); };
  /** the least slant with which it is seen there and on its way up, or -1 */
  const slantAt = (c, most) => {
    const d = Math.hypot(c.x - eye.x, c.z - eye.z), nx = d > 1e-6 ? (c.x - eye.x) / d : 0, nz = d > 1e-6 ? (c.z - eye.z) / d : 0;
    c.nx = nx; c.nz = nz;
    // as it hovers: its wisp, its middle, the top of its hood, its sides
    for (const [y, w] of [[0.7, 0], [0.1, 0], [1.4, 0], [0.7, HALF], [0.7, -HALF]]) if (!seen(c.x + nz * w, at.y + y * h, c.z - nx * w)) return -1;
    if (!up) return on(c.x, c.z) ? -1 : 0;
    for (const s of K.slants) {
      if (s > most) return -1;
      if (!RISE.every((q) => q > up || seen(c.x + nx * s * q, at.y + q + 0.7 * h, c.z + nz * s * q))) continue;
      // and nothing is in its way
      P.x = c.x; P.y = at.y - 0.3; P.z = c.z; T.x = c.x + nx * s * up; T.y = at.y + up; T.z = c.z + nz * s * up;
      if (!V.bridges.some((b) => deckHit(b, P, T, HALF)) && free(V, P, T, HALF)) return s;
    }
    return -1;
  };
  const first = place(a0, Math.min(edge(a0), Math.max(far - K.off, 0)));
  if (slantAt(first, 0) === 0) return { ...first, slant: { x: 0, z: 0 }, clear: true };
  const list = [];
  for (let i = 0, n = Math.round((2 * Math.PI) / K.turn); i < n; i++) {
    const turn = i * K.turn, a = a0 + turn;
    for (let r = edge(a); r <= K.far; r += K.step) {
      const c = place(a, r), d = Math.hypot(c.x - eye.x, c.z - eye.z);
      if (d >= K.off) { c.cost = r + K.bend * Math.min(turn, 2 * Math.PI - turn) + K.over * Math.max(0, K.near - d); list.push(c); }
    }
  }
  list.sort((p, q) => p.cost - q.cost);
  let best = null, least = Infinity;
  for (const c of list) {
    if (c.cost >= least) break;
    const s = slantAt(c, (least - c.cost) / K.lean);
    if (s >= 0 && c.cost + s * K.lean < least) { least = c.cost + s * K.lean; best = { x: c.x, z: c.z, slant: { x: c.nx * s, z: c.nz * s }, clear: true }; }
  }
  return best || { ...first, slant: { x: 0, z: 0 }, clear: false };
}
