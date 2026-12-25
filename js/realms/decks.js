// Stilt decks (S-083): towns, jetties and stairs built of planks, as data. A deck is a bridge record of World (W.bridges:
// bridgeAt, ground, walkable, the walk grid and the third-person arm all know it) with `deck` set, which changes two things: its
// rails stand only where a step off the edge leads nowhere, and its mesh is one of a few merged ones (js/realms/decks-view.js),
// not one draw a bridge. Pure: no Three.js, no RNG. A recipe calls addDeck for each, then layRails once every deck and the
// ground below them are final, and routes World.railShapes to deckRails (js/realms/recipes/lagoon.js does); when what stands on
// the rail line is placed too, standStilts makes the stilts solid.
// The planks are ground to feet that are on them (World.onBridge). Whoever is below them has the ground's own depth and slope there and
// needs room for his head, so Pip wades under a boardwalk where it crosses shallow water, and nowhere else.
// High decks (S-084b: the Tower's outer stair, its balcony) lie over each other or over ground one walks on. Only feet at their own height know
// them (World.bridgeAt with a height, groundFor); whoever asks without one, and the walk grid, has the ground beneath. That ground
// must be walkable itself; where a high deck leaves less than HIGH_ROOM over it (js/world-collide.js) nobody stands under it.
import { clamp, distToSeg, len2 } from '../util.js';
import { DECK_UNDER } from '../world-const.js';

/** the rope rail: how far in from the deck's edge it runs, half its thickness, its box below and above the deck top, the sampling
 *  step along an edge (m), the shortest run worth a rail, and how large a step counts as walking on. hop: how high it is to Pip's body along a high
 *  flight and on the landing at its foot: the planks fall away under a hop on the way down, so a rope of 0.92 m would not hold him there */
export const RAIL = { in: 0.08, half: 0.11, below: 0.6, above: 0.92, hop: 2, step: 0.25, min: 0.6, level: 0.35 };

/** a deck from (ax, az) to (bx, bz), w wide, its top at y0 … y1 → the bridge record.
 *  o: { id, group (the merged mesh it is drawn in), plank ('along' | 'across', which way the boards run), open: the sides that never get
 *  a rail ('a' | 'b' the ends, 'l' | 'r' left and right looking from a to b), shut: no way on to the ground from its sides (a stair),
 *  high: it lies over other decks or over ground one walks on (see above), steps: it is drawn with treads, rope: how far in from its edge the rail
 *  runs when that is not RAIL.in (< 0: outside the planks), legs: false when something else carries it } */
export function addDeck(W, ax, az, bx, bz, w, y0, y1 = y0, o = {}) {
  const b = W.addBridge(ax, az, bx, bz, y0, y1, w, o.id);
  b.arch = 0;
  b.deck = { group: o.group || 'town', plank: o.plank || 'across', open: o.open || '', shut: !!o.shut, steps: !!o.steps, rope: o.rope ?? RAIL.in, legs: o.legs !== false, rails: [] };
  (W.decks || (W.decks = [])).push(b);
  if (o.high) { b.high = true; (W.highDecks || (W.highDecks = [])).push(b); }
  return b;
}
/** deck b's top at a point (clamped along it) */
export const deckTop = (b, x, z) => b.h0 + (b.h1 - b.h0) * clamp(((x - b.ax) * b.dx + (z - b.az) * b.dz) / b.len, 0, 1);
/** is (x, z) on deck b, `pad` m inside its edge? */
export function onDeck(b, x, z, pad = 0) {
  const dx = x - b.ax, dz = z - b.az, t = dx * b.dx + dz * b.dz;
  return t >= pad && t <= b.len - pad && Math.abs(dx * -b.dz + dz * b.dx) <= b.w / 2 - pad;
}
/** the four sides of deck b as { k, ax, az, bx, bz, nx, nz (outward) } */
export function deckSides(b) {
  const h = b.w / 2, lx = b.dz, lz = -b.dx;   // left of a → b (z runs south)
  const P = (s, d) => [b.ax + b.dx * d + lx * h * s, b.az + b.dz * d + lz * h * s];
  const side = (k, p, q, nx, nz) => ({ k, ax: p[0], az: p[1], bx: q[0], bz: q[1], nx, nz });
  return [
    side('a', P(-1, 0), P(1, 0), -b.dx, -b.dz), side('l', P(1, 0), P(1, b.len), lx, lz),
    side('b', P(1, b.len), P(-1, b.len), b.dx, b.dz), side('r', P(-1, b.len), P(-1, 0), -lx, -lz),
  ];
}

/** lay every deck's rails: b.deck.rails = [{ ax, az, bx, bz, y0, y1 }] (the rope's line and the deck top at its ends). An edge is
 *  open where another deck goes on at the same height, where the ground beside it is level with the planks (a landfall; never on a
 *  `shut` deck) and on the sides it declares open; everywhere else it is railed */
export function layRails(W) {
  const D = W.bridges.filter((b) => b.deck);
  for (const b of D) {
    b.deck.rails = [];
    const near = D.filter((q) => q !== b && distBoxes(q, b) < 1);
    const goesOn = (x, z, y) => near.some((q) => onDeck(q, x, z) && Math.abs(deckTop(q, x, z) - y) < RAIL.level);
    const inn = b.deck.rope, least = b.high ? 0.3 : RAIL.min, flight = (q) => q.high && q.h0 !== q.h1;
    b.deck.tall = !!b.high && (flight(b) || near.some((q) => flight(q) && Math.abs(Math.min(q.h0, q.h1) - b.h0) < 0.05));
    for (const S of deckSides(b)) {
      if (b.deck.open.includes(S.k)) continue;
      const L = len2(S.bx - S.ax, S.bz - S.az), n = Math.max(1, Math.round(L / RAIL.step)), ux = (S.bx - S.ax) / L, uz = (S.bz - S.az) / L;
      const closed = (i) => {
        const d = (L * (i + 0.5)) / n, x = S.ax + ux * d, z = S.az + uz * d, y = deckTop(b, x, z);
        if (goesOn(x + S.nx * 0.3, z + S.nz * 0.3, y) || goesOn(x - S.nx * RAIL.in, z - S.nz * RAIL.in, y)) return false;
        return b.deck.shut || Math.abs(W.hAt(x + S.nx * 0.4, z + S.nz * 0.4) - y) >= RAIL.level;
      };
      for (let i = 0; i < n;) {
        if (!closed(i)) { i++; continue; }
        let j = i + 1;
        while (j < n && closed(j)) j++;
        const at = (k) => {
          const d = (L * k) / n, x = S.ax + ux * d - S.nx * inn, z = S.az + uz * d - S.nz * inn;
          return [x, z, deckTop(b, x, z)];
        };
        const p = at(i), q = at(j);
        if ((L * (j - i)) / n >= least) b.deck.rails.push({ ax: p[0], az: p[1], bx: q[0], bz: q[1], y0: p[2], y1: q[2] });
        i = j;
      }
    }
  }
}
/** a lower bound of the gap between two decks (m) */
function distBoxes(a, b) {
  const mx = (b.ax + b.bx) / 2, mz = (b.az + b.bz) / 2;
  return distToSeg(mx, mz, a.ax, a.az, a.bx, a.bz) - a.w / 2 - Math.hypot(b.len, b.w) / 2;
}

/** where the decks' stilts stand: along each side, every 4 m or so, down to the ground; none where one of a neighbour's or one of the kit's
 *  pilings (props `kit_jetty_post`, on the rail line: S-084a) does, nor under a deck something else carries → [{ x, z, top, foot, deck }] */
export function deckStilts(W) {
  const out = [], stood = W.props.filter((p) => p.type === 'kit_jetty_post').map((p) => [p.x, p.z]);
  for (const D of W.bridges) if (D.deck && D.deck.legs) for (const S of deckSides(D)) {
    const L = len2(S.bx - S.ax, S.bz - S.az), ux = (S.bx - S.ax) / L, uz = (S.bz - S.az) / L, n = Math.max(1, Math.round(L / 4));
    for (let i = 0; i <= n; i++) {
      const d = 0.2 + ((L - 0.4) * i) / n, x = S.ax + ux * d - S.nx * 0.2, z = S.az + uz * d - S.nz * 0.2, top = deckTop(D, x, z) - 0.12, foot = W.hAt(x, z);
      if (top - foot < 0.5 || stood.some((p) => len2(p[0] - x, p[1] - z) < 1.1)) continue;
      stood.push([x, z]);
      out.push({ x, z, top, foot, deck: D });
    }
  }
  return out;
}
/** the stilts and pilings as colliders for whoever wades below the planks (`below`: nobody up on them meets one, the camera neither) */
export function standStilts(W) {
  const add = (x, z, r, y0, y1) => W.colliders.push({ kind: 'stilt', below: true, shape: 'circle', x, z, r, y0, y1, camTop: -1e9, rEye: r, stand: false, hx: 0, hz: 0, rot: 0, fixed: true });
  for (const s of deckStilts(W)) add(s.x, s.z, 0.14, s.foot - 0.6, s.top);
  for (const p of W.props) if (p.type === 'kit_jetty_post') add(p.x, p.z, 0.16, W.hAt(p.x, p.z) - 0.6, p.y - 0.12);
}

/** deck b's rails as collider boxes (World.railShapes' form: heights given, `fixed`), and its deck box for the one-way rule. `wade`: a head below this
 *  height passes under it (js/phys.js). The camera has every rope at the height it is drawn at, his body the flights' ones higher (RAIL.hop) */
export function deckRails(b) {
  const out = [], up = b.deck.tall ? RAIL.hop : RAIL.above;
  for (const r of b.deck.rails) {
    const L = len2(r.bx - r.ax, r.bz - r.az), n = Math.max(1, Math.ceil(r.y0 === r.y1 ? L / 12 : L / 2)), rot = Math.atan2(r.bx - r.ax, r.bz - r.az);
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, tm = (t0 + t1) / 2, a = r.y0 + (r.y1 - r.y0) * t0, c = r.y0 + (r.y1 - r.y0) * t1, hz = (L * (t1 - t0)) / 2 + 0.03, R = Math.hypot(RAIL.half, hz);
      out.push({ x: r.ax + (r.bx - r.ax) * tm, z: r.az + (r.bz - r.az) * tm, r: R, kind: 'rail', wp3: true, shape: 'obb', hx: RAIL.half, hz, rot,
        bridge: b, fixed: true, y0: Math.min(a, c) - RAIL.below, y1: Math.max(a, c) + up, camTop: Math.max(a, c) + RAIL.above, rEye: R, stand: false, ...(b.high ? { level: true } : { wade: Math.min(a, c) - DECK_UNDER }) });
    }
  }
  b.deckBox = { x: (b.ax + b.bx) / 2, z: (b.az + b.bz) / 2, shape: 'obb', hx: b.w / 2, hz: b.len / 2, rot: Math.atan2(b.dx, b.dz), r: Math.hypot(b.w / 2, b.len / 2) };
  return out;
}
