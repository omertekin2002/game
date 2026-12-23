// Random little dungeons for the solver's own tests (tests/dungeon-compile.test.js): two rooms side by side with a block, a lever, a plate
// or two, a crystal, lanterns, a key, a chest, pits, raised floors and waves strewn about, a door or an arch between them and a way out.
// Most of them cannot be finished; what counts is that solve() and its full search say so alike. mapOf(seed) is always the same map,
// and may be one compile() refuses (a room cut in two).
export function mapOf(seed, { stays = true } = {}) {
  let r = (seed * 2654435761) >>> 0;
  const rnd = (n) => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return Math.floor((r / 4294967296) * n); }, chance = (p) => rnd(1000) < p * 1000;
  const w1 = 5 + rnd(3), w2 = 5 + rnd(3), h = 5 + rnd(3), W = w1 + w2 - 1;
  const g = Array.from({ length: h }, (_, j) => Array.from({ length: W }, (_, i) => (j === 0 || j === h - 1 || i === 0 || i === W - 1 || i === w1 - 1 ? '#' : '.')));
  const free = (room) => { const [a, b] = room ? [w1 - 1, W - 1] : [0, w1 - 1]; for (let k = 0; k < 40; k++) { const i = a + 1 + rnd(b - a - 1), j = 1 + rnd(h - 2); if (g[j][i] === '.') return [i, j]; } return null; };
  const put = (ch, room) => { const p = free(room); if (p) g[p[1]][p[0]] = ch; };
  const heights = chance(0.3), pits = chance(0.4);
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < W - 1; i++) {
    if (g[j][i] !== '.') continue;
    if (chance(0.16)) g[j][i] = '#'; else if (heights && chance(0.2)) g[j][i] = '12'[rnd(2)]; else if (pits && chance(0.15)) g[j][i] = '_';
  }
  put('@', 0);
  const dj = 1 + rnd(h - 2), door = 'ODDDDL'[rnd(6)];
  g[dj][w1 - 1] = door;
  if (chance(0.4)) { const j = 1 + rnd(h - 2); if (g[j][w1 - 1] === '#') g[j][w1 - 1] = 'O'; }
  const room = rnd(2), xi = room ? w1 + rnd(w2 - 2) : 1 + rnd(w1 - 2);
  g[chance(0.5) ? 0 : h - 1][xi] = 'X';
  const n = 1 + rnd(2);
  for (let k = 0; k < n; k++) { const rm = n === 2 ? k : rnd(2); put('b', rm); if (chance(0.85)) put('r', rm); if (chance(0.6)) put('P', rm); }
  if (chance(0.5)) put('s', rnd(2));
  if (chance(0.7)) put('c', rnd(2));
  if (chance(0.4)) put('p', rnd(2));
  if (door === 'L' || chance(0.2)) put('k', rnd(2));
  if (chance(0.3)) { put('l', rnd(2)); put('l', rnd(2)); }
  // their ids, as compile() numbers them
  const ids = {}, count = {};
  g.forEach((row) => row.forEach((ch, i) => { if (/[a-zA-Z]/.test(ch)) { const rm = i <= w1 - 1 ? 'r1' : 'r2', k = rm + ch; count[k] = (count[k] || 0) + 1; (ids[ch] || (ids[ch] = [])).push(`${rm}:${ch}${count[k]}`); } }));
  const spawns = {}, entities = {};
  if (chance(0.6)) for (const rm of ['r1', 'r2']) if (chance(0.6)) { const p = free(rm === 'r1' ? 0 : 1); if (p) spawns[rm] = [{ wave: 1, species: 'slime', n: 1, at: [p] }]; }
  const when = [...[...(ids.P || []), ...(ids.p || [])].map((x) => 'plate:' + x), ...(ids.s || []).map((x) => 'switch:' + x), ...(ids.l ? ['lit:[' + ids.l.join(',') + ']'] : []), ...(Object.keys(spawns).length ? ['clear', 'clear'] : [])];
  if (door === 'D') { if (!when.length) g[dj][w1 - 1] = 'O'; else { const a = when[rnd(when.length)], b = when[rnd(when.length)]; entities['r1:D1'] = { when: chance(0.25) && a !== b ? [a, b] : a }; } }
  if (stays) for (const x of ids.b || []) entities[x] = { stays: true };
  for (const x of ids.k || []) if (when.length && chance(0.4)) { const w = when[rnd(when.length)]; if (w !== 'clear' || spawns[x.slice(0, 2)]) entities[x] = { when: w }; }
  if (ids.s && ids.l && chance(0.5)) entities[ids.s[0]] = { lights: ids.l };
  return { id: 'z' + seed, name: 'z', kind: 'dungeon', tile: 2, legend: {}, parent: 'home', door: 'x', levels: { L1: { at: [0, 0], base: 0, map: g.map((x) => x.join('')) } },
    rooms: [{ id: 'r1', level: 'L1', box: [0, 0, w1, h] }, { id: 'r2', level: 'L1', box: [w1 - 1, 0, w2, h] }], entities, spawns, needsOnEntry: chance(0.4) ? ['lantern'] : [] };
}
