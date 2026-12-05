// Boss defs (S-043, ENGINE F18): one def per boss plus one module that holds its moves and states, run by the move runner
// (runner.js). The schema is docs/roadmap/bible/creatures.md#boss-def; the fields later steps add (handover, plushie,
// rematch, dream, bestiary) are optional. Ported so far: Grumble Shroom. Captain Pinch and Frostbun still run their
// state machines in bosses.js from data.js BOSSES until S-044.
// - kind: 'bout' (the move runner; the other kinds come with their bosses)
// - model, height, r: manifest key, procedural body height (the GLB's own height when it is loaded) and body radius (m)
// - hp, enrageAt: first-fight HP and the HP fraction it enrages at (a rematch uses data.js REMATCH)
// - cool: a TUNE.actors.cool key, or [lo, hi] s between a recover and the next tell
// - phases: [{ below, table }]: the table runs while hp / maxHp ≤ below (the smallest such `below` wins); a row is
//   [move, weight] or [move, weight, predicate] (a name in the module's `predicates`: weight 0 while it says no)
// - moves: name → { telegraph, wind, act, recover, open, dmg, threats, tool? }: wind = the drawn tell (s), open = gold time
//   (s), threats = how many live at once, tool = an opening that needs a tool. These numbers are documentation and what
//   tests/creatures.test.js checks the grammar on (creatures.md#boss-grammar); the module reads the shipped TUNE.actors
//   numbers itself, and they are equal
import grumble from './grumble.js';

/** id → def */
export const BOSS_DEFS = {};
/** id → its module (the runner's moves, states, predicates) */
export const BOSS_MODS = {};

/** add a boss: its def and its module → the def. Throws on a def the runner could not run */
export function registerBoss(def, mod) {
  const bad = (why) => { throw new Error(`registerBoss ${def && def.id}: ${why}`); };
  if (!def || !def.id) bad('needs an id');
  if (!mod || !mod.moves || !mod.states) bad('needs a module with moves and states');
  if (!def.moves || !Object.keys(def.moves).length) bad('needs moves');
  if (!Array.isArray(def.phases) || !def.phases.length) bad('needs phases');
  for (const n of Object.keys(def.moves)) if (!mod.moves[n] || typeof mod.moves[n].start !== 'function') bad(`move ${n} has no start in its module`);
  for (const p of def.phases) for (const [n, w, pred] of p.table) {
    if (!def.moves[n]) bad(`phase table names an unknown move ${n}`);
    if (!(w >= 0)) bad(`move ${n} has a bad weight`);
    if (pred && !(mod.predicates && typeof mod.predicates[pred] === 'function')) bad(`predicate ${pred} is not in its module`);
  }
  BOSS_DEFS[def.id] = def;
  BOSS_MODS[def.id] = mod;
  return def;
}

registerBoss({
  id: 'woods', realm: 'home', name: 'Grumble Shroom', title: 'Grumpy Guardian of the Whispering Woods',
  kind: 'bout', model: 'boss_shroom', height: 3.4 /* procedural; GLB height when loaded */, r: 1.35,
  hp: 48, enrageAt: 0.5, cool: 'woods' /* TA.cool.woods */,
  arena: { anchor: 'woods', r: 14, shape: 'round', seal: 'vines' },
  phases: [{ below: 1.0, table: [['stomp', 45], ['spores', 35], ['summon', 20, 'minionsBelow']] }],
  moves: {
    stomp: { telegraph: 'ring', wind: 0.55, act: 0.5, recover: 0.8, open: 0.8, dmg: 1, threats: 2 },
    spores: { telegraph: 'fan', wind: 0.55, act: 0, recover: 0.7, open: 0, dmg: 1, threats: 1 },
    summon: { telegraph: null, wind: 0.9, act: 0, recover: 0.6, open: 0, dmg: 0, threats: 0 },
  },
}, grumble);
