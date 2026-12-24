// What grows and lies on a land, by a table (S-084a; the lands' tables: docs/roadmap/bible/atlas-isles.md, steps M11 on): so many of each kind
// for every 100 m² of a region's free ground. Pure: no Three.js; every draw comes from the stream the recipe
// hands in, so a land's scatter is frozen with its print. js/realms/recipes/lagoon.js is the example.
//   kinds   id → { type (the prop type), deco (W.deco: no body), s: [least, most scale], r (its body's radius at scale 1), gap (m clear to the next body), ok(q) → may it stand
//           at q = { x, z, h, slope, i (the 1 m cell's index), s (its scale; none while a cell's middle is asked) }, clump (m: it comes in patches about this wide), more(q, R) → the rest of
//           addProp's options or addDeco's }. Laid in this order: the big ones first
//   table   region id → { kind id: how many per 100 m² of the region's free ground }: a kind that keeps to a part of it (a log to the beach) is as
//           many, and the denser there
//   free(q)   is the cell free ground (dry, off the paths, decks, reserved discs, sightlines …)? It may add to q what ok() asks for
//             (free and ok are asked twice: of a cell's middle, then of the very spot drawn in it)
import { distToSeg, smoothstep, TAU } from '../util.js';

/** a mask over W's 1 m cells of where nothing may be laid → { at(i): is cell i kept bare?, disc(x, z, r), strip(ax, az, bx, bz, r): bare within r m of a
 *  straight line } */
export function bareMask(W) {
  const { size, half } = W, M = new Uint8Array(size * size);
  const strip = (ax, az, bx, bz, r) => {
    const c = (v) => Math.max(0, Math.min(size - 1, Math.floor(v + half)));
    for (let j = c(Math.min(az, bz) - r); j <= c(Math.max(az, bz) + r); j++) for (let i = c(Math.min(ax, bx) - r); i <= c(Math.max(ax, bx) + r); i++) {
      const k = j * size + i;
      if (!M[k] && distToSeg(i - half + 0.5, j - half + 0.5, ax, az, bx, bz) < r) M[k] = 1;
    }
  };
  return { at: (i) => M[i] === 1, strip, disc: (x, z, r) => strip(x, z, x, z, r) };
}

/** lay `table` on W from the stream R → { region: m² of free ground }. Only ground Pip reaches gets anything, and what he reached before he
 *  still reaches after (clearPockets) */
export function scatterTable(W, R, { kinds, table, free }) {
  const { size, half, noise } = W, reach = W.bfs(W.buildWalk()).slice(), byRegion = {}, solids = [];
  for (let j = 0, i = 0; j < size; j++) for (let k = 0; k < size; k++, i++) {
    if (!reach[i]) continue;
    const x = k - half + 0.5, z = j - half + 0.5, id = W.regions[W.regionAt(x, z)].id;
    if (!table[id]) continue;
    const q = { x, z, h: W.hAt(x, z), slope: W.slopeAt(x, z), i };
    if (free(q)) (byRegion[id] = byRegion[id] || []).push(q);
  }
  let salt = 0;
  for (const kind in kinds) {
    const K = kinds[kind], ox = 17.3 * ++salt, wide = K.clump || 0;
    for (const id in table) {
      const dens = table[id][kind];
      if (!dens) continue;
      const all = byRegion[id] || [], cells = all.filter(K.ok), n = cells.length ? Math.round((dens * all.length) / 100) : 0;
      for (let left = n, tries = n * 60; left > 0 && tries > 0; tries--) {
        const c = cells[Math.floor(R.next() * cells.length)], x = c.x + R.range(-0.5, 0.5), z = c.z + R.range(-0.5, 0.5), s = R.range(K.s[0], K.s[1]);
        const q = { x, z, h: W.hAt(x, z), slope: W.slopeAt(x, z), i: c.i, s };
        if (!free(q) || !K.ok(q)) continue;
        if (wide && R.next() > 0.12 + 0.88 * smoothstep(-0.05, 0.45, noise.noise2(x / wide + ox, z / wide - ox))) continue;
        if (K.deco) {
          if (W.solidNear(x, z, 0.15)) continue;
          W.addDeco(K.type, x, z, { s, rot: R.range(0, TAU), ...(K.more ? K.more(q, R) : null) });
        } else {
          const rad = K.r * s, near = W.solidNear(x, z, rad + K.gap);
          if (near) continue;
          solids.push(W.addProp(K.type, x, z, { s, rot: R.range(0, TAU), ...(K.more ? K.more(q, R) : null) }));
        }
        left--;
      }
    }
  }
  clearPockets(W, reach, solids);
  return Object.fromEntries(Object.entries(byRegion).map(([id, a]) => [id, a.length]));
}

/** nothing the scatter put down may shut Pip out of a spot he could stand on before: a solid beside such a pocket goes again */
function clearPockets(W, before, solids) {
  const { size, half } = W;
  for (let round = 0; round < 6; round++) {
    const walk = W.buildWalk(), reach = W.bfs(walk);
    let shut = false;
    for (let i = 0; i < walk.length; i++) {
      if (!walk[i] || reach[i] || !before[i]) continue;
      const x = (i % size) - half + 0.5, z = ((i / size) | 0) - half + 0.5;
      let best = null, bd = 4;
      for (const p of solids) if (!p.removed) { const d = Math.hypot(p.x - x, p.z - z) - p.r; if (d < bd) { bd = d; best = p; } }
      if (best) { best.removed = true; shut = true; }
    }
    if (!shut) return;
  }
}

/** is (x, z) within `pad` m of one of the straight lines `lines` ({ x, z, tx, tz })? */
export const onLine = (lines, x, z, pad) => lines.some((l) => distToSeg(x, z, l.x, l.z, l.tx, l.tz) < pad);
