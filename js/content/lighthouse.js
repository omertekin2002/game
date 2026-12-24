// Pinch's Lighthouse as content (S-075b; docs/roadmap/bible/atlas-home.md#lighthouse): the bottle shelf's slots and when the
// great lamp burns. Pure: js/realms/interiors/lighthouse.js puts a Use record on each slot, js/props-interior-lighthouse.js cuts
// a niche for it, js/lighthouse-mod.js stands the found bottles in them and lights the lamp.

/** the bottle shelf, in metres from its foot against the wall: w its width, h its height, d its depth, a niche's width and
 *  height, the niches' pitch, and the floor of the upper and the lower row */
export const BOTTLE_SHELF = { w: 2.4, h: 1.72, d: 0.3, niche: { w: 0.33, h: 0.43 }, pitch: 0.385, rows: [1.11, 0.57] };
/** its twelve slots, one a bottle of the chain: Bottle n in row n <= 6 ? 0 : 1 (the upper one first), column (n - 1) % 6 from
 *  the left → x, y the middle of the niche's floor */
export const BOTTLE_SLOTS = Array.from({ length: 12 }, (_, i) => ({ n: i + 1, x: +(((i % 6) - 2.5) * BOTTLE_SHELF.pitch).toFixed(4), y: BOTTLE_SHELF.rows[i < 6 ? 0 : 1] }));

/** how brightly the great lamp burns, 0-1: as the lamp seen from outside (js/world-mod.js makeBeam), with the night, and by day
 *  as well while it waits for Nell. night: js/sky.js nightAmount; dayLamp: js/act1-mod.js healFor */
export function lampLevel(night, dayLamp) {
  if (dayLamp) return 1;
  const k = Math.max(0, Math.min(1, (night - 0.25) / 0.5));
  return k * k * (3 - 2 * k);
}
