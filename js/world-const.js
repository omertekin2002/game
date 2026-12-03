// The home island recipe's grid dimensions: only the default size. A World reads its own grid from the instance
// (W.size, W.half, W.n; new World(seed, { size })), so code that works on a world reads those, never these.
export const SIZE = 360, HALF = 180, N = SIZE + 1;
export const CHUNK = 40;
export const NCH = Math.ceil(SIZE / CHUNK);
