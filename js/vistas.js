// The rules of Hoot's vistas (S-076; the data is js/content/vistas.js): sketching one, the pages it opens, what the Board shows.
// Pure: no Three.js, DOM or storage, so `bun test` covers it (tests/vistas.test.js).
import { openIds } from './completion.js';
import { apply } from './cond.js';
import { count, has, mark } from './content/collect.js';
import { SKETCH, SKETCH_PAGES, SKETCH_PAY, VISTAS } from './content/vistas.js';
import { angDiff } from './util.js';

const BY_ID = new Map(VISTAS.map((v) => [v.id, v]));
/** the VISTAS row of `id`, or null */
export const vista = (id) => BY_ID.get(id) || null;
export const sketched = (S, id) => has(S, 'vista', id);
/** the rows save S has sketched, in id order */
export const sketches = (S) => VISTAS.filter((v) => sketched(S, v.id));
/** the pages open on save S, first to last */
export const pages = (S) => SKETCH_PAGES.filter((p) => !!(S.flags && S.flags[p.flag]));
/** Hoot's newest note in the margin of his sketchbook → a text id, or null before the tenth sketch */
export const marginNote = (S) => { const p = pages(S); return p.length ? p[p.length - 1].note : null; };

/** the views whose posts stand where save S can go, in STATS order (js/realms/stats.js) → ids */
export const openViews = (S, STATS, REALMS) => openIds(S, STATS, REALMS, 'vistas');
/** ... and how many of them are sketched → { found, total }, as the Completion page counts them */
export function tally(S, STATS, REALMS) {
  const all = openViews(S, STATS, REALMS);
  return { found: all.filter((id) => sketched(S, id)).length, total: all.length };
}

/** is a look at `yaw`, `pitch` (radians) from (x, z) a look at the view of post `o` (a W.vistas record)? */
export function inView(o, x, z, yaw, pitch) {
  const D = Math.PI / 180;
  return Math.hypot(o.x - x, o.z - z) <= SKETCH.near && Math.abs(angDiff(yaw, o.look.yaw)) <= SKETCH.yaw * D && Math.abs(pitch - o.look.pitch) <= SKETCH.pitch * D;
}

/** sketch the view `id` on save S → { first, n: views sketched now, gems: paid now, pages: the SKETCH_PAGES rows it opened }, or null
 *  for a key the save would not keep. Only the first time marks, pays and opens anything */
export function sketch(S, id) {
  const first = mark(S, 'vista', id), n = count(S, 'vista');
  if (!first) return sketched(S, id) ? { first, n, gems: 0, pages: [] } : null;
  const had = S.coins || 0;
  apply(S, SKETCH_PAY);
  const open = SKETCH_PAGES.filter((p) => n >= p.at && apply(S, 'set:' + p.flag).length > 0);
  return { first, n, gems: S.coins - had, pages: open };
}
