// The jetty kit (S-068b; docs/roadmap/bible/atlas-isles.md#kit-jetty): the pieces of a plank jetty on round pilings, code-built in metres. js/jetty-mod.js puts
// Nell's Jetty together from them. Each function returns its GB (js/toon.js): `.build()` makes a mesh's geometry and ink of it, `.merge` puts it into a bigger one. ART BRIEF `home_jetty` in atlas-home.md#placeJetty. (S-082a's bench, beacon and jetty lamp join this file.)
//  Origins: a plank piece and a post stand with the deck's top at y 0 (a post goes on down to the sea bed), a bollard and the crate on it. The deck runs along z.
import { BufferAttribute, BufferGeometry, CircleGeometry } from 'three';
import { GB } from './toon.js';

/** the kit's colours: sun-bleached planks and what shows between them, pilings (dark where they are wet), rope, iron, the crate, its nets and floats */
export const JETTY_KIT = { plank: 0xc8a878, gap: 0x5e4a34, post: 0x8a6a48, wet: 0x5f4a35, rope: 0xe8dcc0, iron: 0x4a4a52, crate: 0xa87a48, net: 0x7f9f94, float: 0xe07a4a, paper: 0xfff6e2 };
const K = JETTY_KIT;
/** a plank piece: length (four planks of 0.45 m), width; a post: radius, how far it stands over the deck and goes down under it, how high its rope hangs */
export const PLANK = { len: 1.8, w: 2.4, h: 0.09 }, POST = { r: 0.15, up: 1.0, down: 5.0, rope: 0.74 };

/** four planks over a dark board, which shows in the gaps: that is all the seams they have (60 triangles). No ink: a line round every plank runs together into one black slab from
 *  8 m on, looking along the deck. The deck's own is deckInk */
export function kitJettyPlank() {
  const b = new GB(), n = 4, step = PLANK.len / n, tone = [K.plank, 0xd2b486, 0xbd9c6c, 0xccac7e];
  b.box(PLANK.w - 0.16, 0.05, PLANK.len, K.gap, { y: -0.115, outline: false });
  for (let i = 0; i < n; i++) b.box(PLANK.w + (i % 2 ? 0.04 : -0.03), PLANK.h, step - 0.05, tone[i], { y: -PLANK.h / 2, z: (i + 0.5) * step - PLANK.len / 2, outline: false });
  return b;
}
/** a deck's ink: a hull round its outer edge alone, for a GB's `ol`. rows: [{ z, y (the planks' top), w }] from its north end to its south end; two at one z are a step in its width.
 *  A row every few metres: the line's width is worked out at each corner (js/toon.js outlineMat) */
export function deckInk(rows) {
  const pos = [], idx = [], quad = (a, b, c, d) => idx.push(a, b, c, a, c, d), last = (rows.length - 1) * 4;
  for (const { z, y, w } of rows) { const x = (w / PLANK.w) * (PLANK.w / 2 + 0.02); pos.push(-x, y, z, x, y, z, x, y - PLANK.h, z, -x, y - PLANK.h, z); }   // (as wide as the widest planks)
  for (let a = 0; a < last; a += 4) for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; quad(a + k, a + 4 + k, a + 4 + j, a + j); }
  quad(0, 1, 2, 3); quad(last, last + 3, last + 2, last + 1);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx);
  return g;
}
/** a round piling with a turn of rope round its head (≤ 40 triangles); `short`: one that stands on the sand */
export function kitJettyPost(short = false) {
  const b = new GB(), P = POST, down = short ? 0.4 : P.down, h = P.up + down;
  b.cyl(P.r * 0.92, P.r, h, 0, { y: P.up - h / 2, seg: 7, open: true, colorFn: (x, y) => (y < -1.1 ? K.wet : K.post) });
  b.add(new CircleGeometry(P.r * 0.92, 7), 0x9c7b56, { y: P.up, rx: -Math.PI / 2 });
  b.cyl(P.r + 0.035, P.r + 0.035, 0.11, K.rope, { y: P.rope, seg: 7, open: true, outline: false });
  return b;
}
/** an iron bollard, 0.5 m, with a coil of rope round it (≤ 80 triangles) */
export function kitBollard() {
  const b = new GB();
  b.lathe([[0.17, 0], [0.12, 0.12], [0.12, 0.34], [0.21, 0.42], [0, 0.5]], K.iron, { seg: 7 });
  b.cyl(0.19, 0.23, 0.12, K.rope, { y: 0.07, seg: 7, open: true, outline: false });
  return b;
}
/** a crate with a heap of net and two floats in it, 0.62 m high (≤ 130 triangles) */
export function netCrate() {
  const b = new GB();
  b.box(0.8, 0.4, 0.62, K.crate, { y: 0.2 });
  for (const y of [0.1, 0.32]) b.box(0.84, 0.07, 0.66, 0x8f6538, { y, outline: false });
  b.sphere(0.36, K.net, { y: 0.4, sy: 0.55, sz: 0.76, ws: 7, hs: 3, t1: Math.PI / 2 });
  b.ico(0.1, K.float, { x: 0.2, y: 0.55, z: 0.08, detail: 0, outline: false });
  b.ico(0.085, K.paper, { x: -0.16, y: 0.58, z: -0.05, detail: 0, outline: false });
  return b;
}
/** ropes hung from point to point ([a, b, sag]), each 24 triangles: no ink */
export function ropes(list) {
  const b = new GB(), n = 4;
  for (const [p, q, sag] of list) {
    const pts = Array.from({ length: n + 1 }, (_, i) => { const k = i / n; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k - sag * 4 * k * (1 - k), p[2] + (q[2] - p[2]) * k]; });
    b.tube(pts, 0.026, K.rope, { tseg: n, rs: 3, outline: false });
  }
  return b;
}
/** the note Nell left: a leaf of paper pinned to a post, three lines on it, facing -z (north, where one comes from); its top y m up */
export function pinnedNote(y) {
  const b = new GB();
  b.box(0.3, 0.36, 0.015, K.paper, { y: y - 0.18, z: -POST.r - 0.015, rz: 0.06, glow: 0.3 });   // (the post's own shade is on this side of it)
  for (let i = 0; i < 3; i++) b.box(0.2 - i * 0.04, 0.018, 0.006, K.gap, { x: 0.012 * i, y: y - 0.1 - i * 0.075, z: -POST.r - 0.026, rz: 0.06, outline: false });
  b.ico(0.024, K.float, { y: y - 0.03, z: -POST.r - 0.03, detail: 0, outline: false });
  return b;
}
/** the lantern hook on the mooring post, out over the water toward (dx, dz) */
export function lampHook(dx, dz) {
  const b = new GB(), P = POST, at = (o, y) => [dx * o, y, dz * o];
  b.tube([at(0, P.up - 0.05), at(0.06, P.up + 0.24), at(0.24, P.up + 0.34), at(0.38, P.up + 0.24), at(0.36, P.up + 0.13)], 0.022, K.iron, { tseg: 7, rs: 4 });
  return b;
}/** how many triangles a geometry draws */
export const triangles = (geo) => (geo ? (geo.index ? geo.index.count : geo.attributes.position.count) / 3 : 0);

