// The coverage proof (S-086b, docs/roadmap/bible/atlas-isles.md#coverage-rule): is there something for Pip in every 40 × 40 m of an overworld? Pure: no Three.js, no DOM.
//  coverage(W, o) lays a grid of 40 m from the realm's north-west corner. A cell with ≥ 160 reachable 1 m cells is a land cell, and passes by the first of
//   find   a point of interest lies in it (poiAnchors)
//   view   it holds a high point: its highest reachable ground is ≥ 2 m above that of each of its eight neighbours; or a bench or a vista within 60 m of its
//          middle looks on it: a straight line over the ground from 1.5 m up there to 1.0 m over some reachable cell of it
//   path   a path runs through it, and along the path, and the planks that carry it on, a point of interest is within 80 m
//  What the fill pass put there (js/realms/isle-finds.js placeIsleFill: `fill: true`) counts for nothing but `filled`: the cells it had to help.
//  o.reach: the reach grid of another state of the land (a low tide); W.reach without it.
//  placeIsleFill asks this very function where to put what, and tests/realm-coverage.test.js holds every land to it.
import { len2 } from '../util.js';

/** the cell (m), how much of it must be reachable (m²), how much higher a high point is (m), how far a bench shows one something (m) and from what height to what
 *  height, how far along a path a point of interest may be (m) and how near the path it must lie to be on the way (m) */
export const COVERAGE = { cell: 40, land: 160, high: 2, view: 60, eye: 1.5, target: 1, path: 80, band: 1.5, beside: 6 };
/** the most of its land cells the fill pass may have to help, and one point of interest for so much land (m²; CANON §5.1) */
export const FILL_MAX = 0.12, POI_EVERY = 1250;

/** what there is to walk to on land W: [{ kind, id, x, z, fill? }], each thing once: a curio that is the sign of a site, or what a gate says, is that site or gate */
export function poiAnchors(W) {
  const out = [], add = (kind, id, q, o = null) => out.push({ kind, id, x: q.x, z: q.z, ...o }), gates = W.gates || [];
  for (const l of W.landmarks || []) add('landmark', l.id, l);
  for (const [kind, list] of [['chest', W.chests], ['keepsake', W.secrets], ['acorn', W.acorns], ['vista', W.vistas], ['bottle', W.bottles], ['log', W.logs], ['bench', W.waystones], ['rootgate', W.rootGates], ['story', W.storyMarks]]) for (const q of list || []) add(kind, q.id || q.key, q);
  for (const p of W.portals || []) if (p.how !== 'sail') add(p.piece ? 'hollow' : 'door', p.id, p);
  if (W.spawns && W.spawns.jetty) add('jetty', 'jetty', W.spawns.jetty);
  for (const id in W.sites || {}) if (W.sites[id].named) add('site', id, W.sites[id]);
  for (const c of W.curios || []) if (!c.site && !c.gate && !(W.rootGates || []).some((r) => c.id.startsWith(r.id + ':'))) add('curio', c.id, c, c.fill ? { fill: true } : null);
  // a gate that stands somewhere of its own: not the earth over a chest, the leap to one, a dark mouth (a site), nor the door before a log
  for (const g of gates) if (['tide_stone', 'hookbloom'].includes(g.type)) add('gate', g.id, g);
  for (const id in W.npcSpots || {}) add('person', id, W.npcSpots[id]);
  return out;
}

/** does the straight line from (x, z) at height y to (tx, tz) at height ty stay over the ground? */
function sees(W, x, y, z, tx, ty, tz) {
  const l = len2(tx - x, tz - z), n = Math.ceil(l);
  for (let i = 1; i < n; i++) { const k = i / n; if (W.hAt(x + (tx - x) * k, z + (tz - z) * k) > y + (ty - y) * k) return false; }
  return true;
}
/** m along the paths and the planks from every cell of theirs to the nearest point of interest beside them (Infinity: over COVERAGE.path) */
function alongPaths(W, reach, pois) {
  const { size, half } = W, C = COVERAGE, D = new Float32Array(size * size).fill(Infinity), on = new Uint8Array(size * size), rings = Array.from({ length: C.path * 2 + 2 }, () => []);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const x = i - half + 0.5, z = j - half + 0.5; if (reach[j * size + i] === 1 && (W.pathDAt(x, z) < C.band || W.bridgeAt(x, z) !== null)) on[j * size + i] = 1; }
  const put = (k, d) => { if (on[k] && d < D[k] && d <= C.path) { D[k] = d; rings[Math.round(d * 2)].push(k); } };   // (buckets of half a metre)
  for (const p of pois) for (let j = -C.beside; j <= C.beside; j++) for (let i = -C.beside; i <= C.beside; i++) {
    const a = Math.floor(p.x + half) + i, b = Math.floor(p.z + half) + j;
    if (a >= 0 && b >= 0 && a < size && b < size && len2(a - half + 0.5 - p.x, b - half + 0.5 - p.z) <= C.beside) put(b * size + a, 0);
  }
  for (let r = 0; r < rings.length; r++) for (const k of rings[r]) {
    if (Math.round(D[k] * 2) !== r) continue;
    const i = k % size, j = (k - i) / size;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && i + a >= 0 && j + b >= 0 && i + a < size && j + b < size) put(k + b * size + a, D[k] + (a && b ? Math.SQRT2 : 1));
  }
  return D;
}

/** → { landCells, passFind, passView, passPath, filled, failing, area (m²), pois, cells: [{ i, j, x, z (its middle), n, by: 'find' | 'view' | 'path' | null, filled }] }: land cells only */
export function coverage(W, o = {}) {
  const C = COVERAGE, { size, half } = W, reach = o.reach || W.reach, N = Math.ceil(size / C.cell), all = poiAnchors(W), pois = all.filter((p) => !p.fill), cells = [], top = new Float32Array(N * N).fill(-Infinity), count = new Uint16Array(N * N);
  const at = (x, z) => Math.floor((z + half) / C.cell) * N + Math.floor((x + half) / C.cell);
  let area = 0;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    if (reach[j * size + i] !== 1) continue;
    const c = Math.floor(j / C.cell) * N + Math.floor(i / C.cell), h = W.ground(i - half + 0.5, j - half + 0.5);
    area++; count[c]++;
    if (h > top[c]) top[c] = h;
  }
  const found = new Set(pois.map((p) => at(p.x, p.z))), helped = new Set(all.filter((p) => p.fill).map((p) => at(p.x, p.z)));
  let along = null;   // (asked for the first cell with nothing else)
  const seats = [...(W.waystones || []), ...(W.vistas || [])].map((b) => ({ x: b.x, y: (b.y ?? W.ground(b.x, b.z)) + C.eye, z: b.z }));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = j * N + i;
    if (count[c] < C.land) continue;
    const x0 = i * C.cell - half, z0 = j * C.cell - half, x = x0 + C.cell / 2, z = z0 + C.cell / 2, some = (fn) => { for (let b = 0; b < C.cell; b++) for (let a = 0; a < C.cell; a++) { const p = j * C.cell + b, q = i * C.cell + a; if (p < size && q < size && reach[p * size + q] === 1 && fn(x0 + a + 0.5, z0 + b + 0.5, p * size + q)) return true; } return false; };
    let by = found.has(c) ? 'find' : null;
    if (!by) {
      let high = true;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && i + a >= 0 && j + b >= 0 && i + a < N && j + b < N && top[c] < top[c + b * N + a] + C.high) high = false;
      if (high || seats.some((s) => len2(s.x - x, s.z - z) <= C.view && some((u, v) => sees(W, s.x, s.y, s.z, u, W.ground(u, v) + C.target, v)))) by = 'view';
    }
    if (!by && (along ||= alongPaths(W, reach, pois)) && some((u, v, k) => along[k] <= C.path && W.pathDAt(u, v) < C.band)) by = 'path';
    cells.push({ i, j, x, z, n: count[c], by, filled: !by && helped.has(c) });
  }
  const n = (by) => cells.filter((c) => c.by === by).length;
  return { landCells: cells.length, passFind: n('find'), passView: n('view'), passPath: n('path'), filled: cells.filter((c) => c.filled).length, failing: cells.filter((c) => !c.by && !c.filled).length, area, pois, cells };
}
/** the grid as text, north up: F find, V view, P path, + filled, # failing, · no land */
export function coverageMap(W, r) {
  const N = Math.ceil(W.size / COVERAGE.cell), G = Array.from({ length: N }, () => Array(N).fill('·'));
  for (const c of r.cells) G[c.j][c.i] = c.by ? c.by[0].toUpperCase() : c.filled ? '+' : '#';
  return G.map((q) => q.join(' ')).join('\n');
}
/** one line for the log */
export const coverageLine = (id, r) => `[coverage] ${id}: landCells ${r.landCells}, passFind ${r.passFind}, passView ${r.passView}, passPath ${r.passPath}, filled ${r.filled}, failing ${r.failing}; ${r.pois.length} points of interest on ${r.area} m² (${Math.ceil(r.area / POI_EVERY)} wanted)`;
