// Gate objects (docs/roadmap/bible/systems.md #gates; S-013 thornvine, S-048 the registry): pure data. One row per gate
// type, so every gate has one look, one need and one "not yet" line. A finds pass (or a dungeon map) places gate records
// in W.gates ({ id, type, x, z, rot, flag? }); js/gates-mod.js runs them; the solver (js/progress-graph.js) reads `needs`.
// Opening one for good sets the save flag `g.flag || 'gate:<realm>:<id>'` (gateFlag); the home thornvine rings keep
// their shipped flags (gateFlag('home:thorn-woods') → `gate:home:thorn-woods`). Each row:
//   type, needs (a cond condition: `ability:<id>`, js/abilities.js), size [w, h] m (null: any), verb (the Use prompt
//   verb, or null), toolVerb (the {tool} prompt verb, or null), name / no (text ids ui.gate.<type>.name / .no: the line
//   Pip hears without the need, or null; noBy: 'day': by day only, while no star shines on it, STARLIGHT), cue { sfx, r } (the
//   first-person sound within r m, or null; `night`: only at night; `every`: repeats every n s from its own runtime instead
//   of once per approach), by (how it opens: 'sword' | 'use' | 'tool' | 'walk' | 'glide' | 'sling' | 'song' | 'beam' |
//   'hop'; a sword gate's `no` is its blade bouncing, js/combat.js, never an approach line).
// thornvine's S-013 runtime fields: `hits` sword hits open it (runtime count, back to 0 after `reset` s without a hit);
// it withers over `wither` s; the starter sword bounces with `say` (in the feed at most once per `sayEvery` s); the cue
// rustles within cue.r m of an uncut ring every cue.every s (js/act1-mod.js).
import { has as hasAbility } from './abilities.js';

/** a star door's moon and stars: they begin to shine at this much night (0-1, js/sky.js nightAmount) and are bright from that on */
export const STARLIGHT = Object.freeze([0.2, 0.6]);

const row = (type, needs, size, o = {}) => Object.freeze({
  type, needs, size, verb: null, toolVerb: null, by: 'tool', name: `ui.gate.${type}.name`, no: `ui.gate.${type}.no`, cue: null, ...o,
});

export const GATES = {
  thornvine: row('thornvine', 'ability:sword2', [3, 2.2], {
    by: 'sword', cue: { sfx: 'thornRustle', r: 8, every: 5 },
    hits: 3, reset: 4, wither: 0.8, say: 'Too tough for this sword.', sayEvery: 3,
  }),
  thornglass: row('thornglass', 'ability:sword3', [3, 2.4], { by: 'sword', cue: { sfx: 'ambGlassChime', r: 8 } }),
  glowbud_door: row('glowbud_door', 'ability:lantern', [2, 2.6], { verb: 'Kindle', by: 'use', cue: { sfx: 'cairnHum', r: 6 } }),
  dark_mouth: row('dark_mouth', 'ability:lantern', [3, 3], { by: 'walk', cue: { sfx: 'ambCloud', r: 10 } }),
  updraft: row('updraft', 'ability:glide', [3, 12], { by: 'glide', cue: { sfx: 'whoosh', r: 15 } }),
  gap: row('gap', 'ability:glide', null, { by: 'glide', no: null }),
  tide_stone: row('tide_stone', 'ability:tide', [0.8, 1.6], { toolVerb: 'Ring', cue: { sfx: 'ambDrip', r: 8 } }),
  hookbloom: row('hookbloom', 'ability:hook', [1.2, 6], { toolVerb: 'Hook', no: null, cue: { sfx: 'ambChime', r: 14 } }),
  receiver: row('receiver', 'ability:sunglass', [0.9, 1.2], { by: 'beam', cue: { sfx: 'cairnHum', r: 8 } }),
  soft_earth: row('soft_earth', 'ability:dig', [1.6, 0.5], { toolVerb: 'Dig', cue: { sfx: 'step_dirt', r: 4 } }),
  root_gate: row('root_gate', 'ability:dig', [2.4, 2], { toolVerb: 'Dig', cue: { sfx: 'creak', r: 10 } }),
  star_door: row('star_door', 'ability:starsong', [2, 2.8], { by: 'song', noBy: 'day', cue: { sfx: 'ambTwinkle', r: 10, night: true } }),
  bell_target: row('bell_target', 'ability:sling', [0.6, 2], { by: 'sling', no: null, cue: { sfx: 'bell', r: 12 } }),
  cold_brazier: row('cold_brazier', 'ability:sling', [0.9, 0.9], { by: 'sling' }),
  ice_wall: row('ice_wall', 'ability:sling', [4, 3], { by: 'sling', cue: { sfx: 'creak', r: 10 } }),
  ivy: row('ivy', 'ability:climb', null, { by: 'walk', cue: { sfx: 'leaves', r: 6 } }),
  cloud_mote: row('cloud_mote', 'ability:cloudstep', [1.8, 1.8], { by: 'hop', no: null, cue: { sfx: 'ambChime', r: 2.5 } }),
};
/** the 17 shipped types, in systems' table order (registerGate adds test types after them) */
export const GATE_TYPES = Object.freeze(Object.keys(GATES));

/** register a gate type (a test's debug_gate; later steps add none: every shipped type is above) → the row. `name` /
 *  `no` may be plain text instead of a text id (default: the type, and no line). A bad or duplicate row throws */
export function registerGate(e) {
  if (!e || typeof e.type !== 'string' || !/^[a-z0-9_]+$/.test(e.type)) throw new Error('gates: bad row ' + JSON.stringify(e));
  if (Object.hasOwn(GATES, e.type)) throw new Error('gates: duplicate type ' + e.type);
  return (GATES[e.type] = row(e.type, e.needs ?? null, e.size ?? null, { by: e.toolVerb ? 'tool' : e.verb ? 'use' : 'walk', name: e.type, no: null, ...e }));
}
/** unregister a test type (a shipped type stays) */
export function unregisterGate(type) { if (!GATE_TYPES.includes(type)) delete GATES[type]; }

/** the save flag that marks gate `id` open for good */
export const gateFlag = (id) => 'gate:' + id;
/** the save flag of gate record g in realm `realm`: its own `flag`, else gate:<realm>:<id> */
export const gateKey = (g, realm) => g.flag || gateFlag(realm + ':' + g.id);
/** the ability a `needs` condition names (`ability:<id>`, a lone atom), or null */
export const needsAbility = (needs) => (typeof needs === 'string' && needs.startsWith('ability:') ? needs.slice(8) : null);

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
/** S-048: W.thorns as W.gates records of type thornvine, with their shipped flags (gate:home:thorn-<region>) */
export const thornGates = (thorns) => thorns.map((T) => ({ id: T.id, type: 'thornvine', x: T.x, z: T.z, rot: 0, flag: gateFlag(T.id) }));

/** is the thornvine ring `id` cut in save S? */
export const thornCut = (S, id) => !!(S && S.flags && S.flags[gateFlag(id)]);
/** can save S open gate `type` (its need is an ability S has)? */
export const gateOpens = (S, type) => {
  const g = Object.hasOwn(GATES, type) ? GATES[type] : null, ab = g && needsAbility(g.needs);
  return !!ab && hasAbility(S, ab);
};
