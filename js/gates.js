// Gate objects (docs/roadmap/bible/systems.md #gates, S-013): pure data. One row per gate type: the tool it needs, how
// it opens, the line Pip hears without the tool and its first-person cue. A finds pass places the gates (world.js
// placeThorns for the home thornvine); combat.js and act1-mod.js run them. Opening one for good sets the save flag
// gateFlag(id) (`gate:<realm>:<id>`), so `home:thorn-woods` → `gate:home:thorn-woods`. Later tools add rows.
//   thornvine: `needs` sword2 (S.swordLevel ≥ 2); `hits` sword hits open it (runtime count, back to 0 after `reset` s
//   without a hit); it withers over `wither` s; the starter sword bounces with `say` (in the feed at most once per
//   `sayEvery` s); `cue`: the rustle `sfx` within `r` m of an uncut ring, every `every` s
export const GATES = {
  thornvine: { needs: 'sword2', hits: 3, reset: 4, wither: 0.8, say: 'Too tough for this sword.', sayEvery: 3, cue: { sfx: 'thornRustle', r: 8, every: 5 } },
};

/** the save flag that marks gate `id` open for good */
export const gateFlag = (id) => 'gate:' + id;

/** the four thornvine rings on the home island (atlas-home #placeThorns), in pass order (ids are save-stable): the region
 *  each must stand in (data.js REGIONS id), its anchor on seed 7151 and the gems in its pouch */
export const THORNS = [
  { id: 'home:thorn-woods', region: 'woods', anchor: [-22, -60], gems: 15 },
  { id: 'home:thorn-peaks', region: 'peaks', anchor: [85, 30], gems: 15 },
  { id: 'home:thorn-shores', region: 'shores', anchor: [30, 95], gems: 15 },
  { id: 'home:thorn-meadow', region: 'meadow', anchor: [-80, 40], gems: 15 },
];
/** the ring's solid (outer radius and height, m) and the clear disc the pass keeps round its centre */
export const THORN_RING = { r: 1.9, h: 1.1, disc: 2.4 };

/** is the thornvine ring `id` cut in save S? */
export const thornCut = (S, id) => !!(S && S.flags && S.flags[gateFlag(id)]);
/** can the sword in save S cut gate `type`? */
export const gateOpens = (S, type) => {
  const g = GATES[type];
  return !!g && g.needs === 'sword2' && !!S && S.swordLevel >= 2;
};
