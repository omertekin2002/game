// A land's dark zones (S-083's cells W.dark: Duskwick's Sizzle Sands Tube and Coral Cupboard; S-089): where only the dark
// table spawns (DARK_SPAWNS, js/spawn.js) and what spawned there stays. Pure; one place knows how W.dark is laid out: a
// value per 1 m cell (size × size, cell i covering [i − half, i − half + 1)) or per height vertex (n × n), 1 = dark. A world
// without it has none. Dungeons have dark rooms instead (js/dungeon-mod.js).

/** is (x, z) in a dark zone of W? */
export function darkAt(W, x, z) {
  const D = W && W.dark;
  if (!D || !D.length) return false;
  const w = D.length === W.size * W.size ? W.size : W.n, r = w === W.size ? Math.floor : Math.round, i = r(x + W.half), j = r(z + W.half);
  return i >= 0 && j >= 0 && i < w && j < w && !!D[j * w + i];
}
const cellsOf = new WeakMap();
/** the centres of W's dark cells, [{ x, z }] (listed once per W.dark) */
export function darkCells(W) {
  const D = W && W.dark;
  if (!D || !D.length) return [];
  let L = cellsOf.get(D);
  if (!L) {
    const cell = D.length === W.size * W.size, w = cell ? W.size : W.n, o = cell ? 0.5 : 0;
    L = [];
    for (let k = 0; k < D.length; k++) if (D[k]) L.push({ x: (k % w) - W.half + o, z: Math.floor(k / w) - W.half + o });
    cellsOf.set(D, L);
  }
  return L;
}
