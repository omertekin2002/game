// The terrain's two procedural detail maps as plain RGBA bytes (Three-free, DOM-free): js/terrain.js wraps them in
// DataTextures, and js/world-worker.js computes them off the main thread at boot and hands them over with home's World
// (main.js seeds them through terrain.js seedNoiseGrain). Same bytes wherever they are computed.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** the shared value-noise map (4 channels × 3 octaves, tileable) → Uint8Array(size² × 4) */
export function noisePixels(size = 128) {
  const data = new Uint8Array(size * size * 4);
  const hash = (x, y, c) => {
    let h = (x * 374761393 + y * 668265263 + c * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  // the lattice hashes of each channel × octave, once ((period + 1)² wrapped points; a table lookup returns the very
  // double the per-texel hash() call did, so the bytes are the same: ≈ 4× faster at boot)
  const T = [];
  for (let c = 0; c < 4; c++) for (let o = 0; o < 3; o++) {
    const period = 4 << o, K = period + 1, t = new Float64Array(K * K), w = (v) => ((v % period) + period) % period;
    for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) t[j * K + i] = hash(w(i), w(j), c * 7 + o);
    T[c * 3 + o] = t;
  }
  const vnoise = (x, y, period, t) => {
    const xi = Math.floor(x), yi = Math.floor(y), tx = x - xi, ty = y - yi;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const K = period + 1, r0 = yi * K + xi, r1 = r0 + K;
    const a = t[r0], b = t[r0 + 1], d = t[r1], e = t[r1 + 1];
    return (a + (b - a) * sx) + ((d + (e - d) * sx) - (a + (b - a) * sx)) * sy;
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    for (let c = 0; c < 4; c++) {
      let v = 0, amp = 0.55, tot = 0;
      for (let o = 0; o < 3; o++) {
        const period = 4 << o;
        v += amp * vnoise((x / size) * period, (y / size) * period, period, T[c * 3 + o]);
        tot += amp; amp *= 0.5;
      }
      data[(y * size + x) * 4 + c] = clamp((v / tot) * 255, 0, 255);
    }
  }
  return data;
}

/** r3 near-ground grain (RULINGS r3: the ground within ≈ 1.5 m of the eye read as a soft smear — the art is 8–15 mm a
 *  texel against ≈ 1.2 mm a pixel there). Generated at boot, tileable, linear values around 0.5 (no asset, so it also
 *  works with ?noassets): R fine grain (per-texel hash over a soft value noise), G pebbles (a jittered 16 × 16 grid, half
 *  the cells hold a lit rounded pebble with a contact shadow), B sparkle (≈ 1.5 % single bright texels), A mottle (a
 *  32 px value noise: masks the pebbles into patches and phases the sparkle) */
export function grainPixels(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const hash = (x, y, c) => { let h = (x * 374761393 + y * 668265263 + c * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const wrap = (v, n) => ((v % n) + n) % n;
  // each value noise's lattice hashes, once (the wrapped points a texel row can reach; the same doubles hash() gave per
  // texel, so the bytes are the same: boot ≈ 3× faster)
  const lattice = (cell, c) => {
    const n = size / cell, K = Math.floor((size - 1) / cell) + 2, t = new Float64Array(K * K);
    for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) t[j * K + i] = hash(wrap(i, n), wrap(j, n), c);
    return { t, K, cell };
  };
  const N4 = lattice(4, 2), N32 = lattice(32, 8), N8 = lattice(8, 9);
  const vnoise = (x, y, L) => {
    const fx = x / L.cell, fy = y / L.cell, xi = Math.floor(fx), yi = Math.floor(fy), tx = fx - xi, ty = fy - yi;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), r0 = yi * L.K + xi, r1 = r0 + L.K, t = L.t;
    const a = t[r0], b = t[r0 + 1], d = t[r1], e = t[r1 + 1];
    return a + (b - a) * sx + (d - a) * sy + (a - b - d + e) * sx * sy;
  };
  const CELL = 16, NC = size / CELL, peb = [];
  for (let j = 0; j < NC; j++) for (let i = 0; i < NC; i++) {
    if (hash(i, j, 11) > 0.55) { peb.push(null); continue; }
    const r = 3.2 + hash(i, j, 12) * 3.4, e = 0.7 + hash(i, j, 13) * 0.3, a = hash(i, j, 14) * Math.PI;
    peb.push({ x: (i + 0.25 + hash(i, j, 15) * 0.5) * CELL, y: (j + 0.25 + hash(i, j, 16) * 0.5) * CELL, r, re: r * e, ca: Math.cos(a), sa: Math.sin(a), k: 0.75 + hash(i, j, 17) * 0.5 });
  }
  const L = [-0.45, -0.55, 0.7];   // light for the pebbles' baked shading (top-left), normalised below
  const ll = Math.hypot(...L); L[0] /= ll; L[1] /= ll; L[2] /= ll;
  const near = new Array(9);       // the 3 × 3 pebble cells around this texel's (wrapped), refreshed per cell
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const o = (y * size + x) * 4;
    // R: grain
    const g = 0.5 + (hash(x, y, 1) - 0.5) * 0.62 + (vnoise(x, y, N4) - 0.5) * 0.38;
    // G: pebbles (the nearest of the 3 × 3 cells around, wrapped)
    let pv = 0.5;
    const ci = Math.floor(x / CELL), cj = Math.floor(y / CELL);
    if (x === 0 || x % CELL === 0) for (let dj = -1, q = 0; dj <= 1; dj++) for (let di = -1; di <= 1; di++) near[q++] = peb[wrap(cj + dj, NC) * NC + wrap(ci + di, NC)];
    for (let q = 0; q < 9; q++) {
      const P = near[q];
      if (!P) continue;
      const dx = wrap(x - P.x + size / 2, size) - size / 2, dy = wrap(y - P.y + size / 2, size) - size / 2;   // tileable
      const u = (dx * P.ca + dy * P.sa) / P.r, v = (-dx * P.sa + dy * P.ca) / P.re;
      if (u * u + v * v > 1.97) continue;   // past the 1.4 contact-shadow ring (√1.97 > 1.4 with room for rounding)
      const nd = Math.hypot(u, v);
      if (nd < 1) {
        const hgt = Math.sqrt(1 - nd * nd), nx = u * 0.8, ny = v * 0.8, nl = Math.hypot(nx, ny, hgt);
        const lam = Math.max(0, (nx * L[0] + ny * L[1] + hgt * L[2]) / nl);
        pv = 0.5 + (lam - 0.62) * 0.55 * P.k + 0.06;
      } else if (nd < 1.4 && pv === 0.5) pv = 0.5 - 0.16 * (1 - (nd - 1) / 0.4);
    }
    // B: sparkle; A: mottle
    const sp = hash(x, y, 7) > 0.985 ? 1 : 0;
    const m = vnoise(x, y, N32) * 0.7 + vnoise(x, y, N8) * 0.3;
    data[o] = clamp(g * 255, 0, 255); data[o + 1] = clamp(pv * 255, 0, 255); data[o + 2] = sp * 255; data[o + 3] = clamp(m * 255, 0, 255);
  }
  return data;
}
