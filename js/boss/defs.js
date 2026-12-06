// Boss defs (S-043, ENGINE F18): one def per boss plus one module that holds its moves and states, run by the move runner
// (runner.js). The schema is docs/roadmap/bible/creatures.md#boss-def; the fields later steps add (handover, plushie,
// rematch, dream, bestiary) are optional. The three Catchers are ported (Grumble S-043, Captain Pinch and Frostbun S-044).
// - id: the S.bosses key (systems.md#ids: `<arena realm>:<boss>`; the Catchers keep 'woods', 'shores', 'peaks')
// - realm, arena.anchor: a boss spawns where its anchor is in W.arenas while that realm is loaded (fight.js arenaFor)
// - reward: { seed } for the Catchers (their Starseed: drop and handover key off SEEDS[seed])
// - kind: 'bout' (the move runner; the other kinds come with their bosses)
// - model, height, r: manifest key, procedural body height (the GLB's own height when it is loaded) and body radius (m)
// - hp, enrageAt: first-fight HP (a number, null for a puzzle-boss, or { base, perCalmed, group }: see hp() below) and the
//   HP fraction it enrages at (a rematch uses data.js REMATCH)
// - cool: a TUNE.actors.cool key, or [lo, hi] s between a recover and the next tell
// - phases: [{ below, table }]: the table runs while hp / maxHp ≤ below (the smallest such `below` wins); a row is
//   [move, weight] or [move, weight, predicate] (a name in the module's `predicates`: weight 0 while it says no)
// - moves: name → { telegraph, wind, act, recover, open, dmg, threats, tool? }: wind = the drawn tell (s), open = gold time
//   (s), threats = how many live at once, tool = an opening that needs a tool. These numbers are documentation and what
//   tests/creatures.test.js checks the grammar on (creatures.md#boss-grammar); the module reads the shipped TUNE.actors
//   numbers itself, and they are equal
import { REMATCH } from '../data.js';
import grumble from './grumble.js';
import pinch from './pinch.js';
import frostbun from './frostbun.js';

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

/** HP-by-count groups (creatures.md#hp-formula): S.bosses keys (systems.md#ids, R1 in steps/M13-M14.md). The Wardens'
 *  defs arrive with their lands (S-105, S-126, S-147); Old Gloop has no HP and still counts */
export const GROUPS = { act2Wardens: ['whistlehollow:mossmantle', 'undertow_grotto:gloop', 'granary_vaults:honksworth'] };

/** a boss's first-fight HP for save S: def.hp as a number (or null: a puzzle-boss), else base + perCalmed × the bosses of
 *  def.hp.group other than this one already calmed (S.bosses[key]) */
export function hp(def, S) {
  const h = def.hp;
  if (h == null || typeof h === 'number') return h ?? null;
  const n = (GROUPS[h.group] || []).filter((k) => k !== def.id && S && S.bosses && S.bosses[k]).length;
  return h.base + h.perCalmed * n;
}
/** the HP with the whole group calmed (the number itself for a plain def): a rematch's base */
export function hpMax(def) {
  const h = def.hp;
  if (h == null || typeof h === 'number') return h ?? null;
  return h.base + h.perCalmed * (GROUPS[h.group] || []).filter((k) => k !== def.id).length;
}

/** the HP a Boss starts with: a rematch has round(hpK × hpMax(def)) (def.rematch.hpK, from S-045; until then data.js
 *  REMATCH.hpK), a first fight hp(def, S) */
export function startHp(def, S, rematch = false) {
  return rematch ? Math.round((def.rematch?.hpK ?? REMATCH.hpK) * hpMax(def)) : hp(def, S);
}

// registration order is SEED_ORDER's (woods, peaks, shores): the order the guardians spawn into game.bosses
registerBoss({
  id: 'woods', realm: 'home', name: 'Grumble Shroom', title: 'Grumpy Guardian of the Whispering Woods',
  kind: 'bout', model: 'boss_shroom', height: 3.4 /* procedural; GLB height when loaded */, r: 1.35,
  hp: 48, enrageAt: 0.5, cool: 'woods' /* TA.cool.woods */,
  arena: { anchor: 'woods', r: 14, shape: 'round', seal: 'vines' }, reward: { seed: 'woods' },
  phases: [{ below: 1.0, table: [['stomp', 45], ['spores', 35], ['summon', 20, 'minionsBelow']] }],
  moves: {
    stomp: { telegraph: 'ring', wind: 0.55, act: 0.5, recover: 0.8, open: 0.8, dmg: 1, threats: 2 },
    spores: { telegraph: 'fan', wind: 0.55, act: 0, recover: 0.7, open: 0, dmg: 1, threats: 1 },
    summon: { telegraph: null, wind: 0.9, act: 0, recover: 0.6, open: 0, dmg: 0, threats: 0 },
  },
}, grumble);

registerBoss({
  id: 'peaks', realm: 'home', name: 'Frostbun', title: 'Chilly Champion of Frostcap Peaks',
  kind: 'bout', model: 'boss_frost', height: 4.2 /* procedural; GLB height when loaded */, r: 1.35,
  hp: 50, enrageAt: 0.5, cool: 'peaks' /* TA.cool.peaks */,
  arena: { anchor: 'peaks', r: 14, shape: 'round', seal: 'vines' }, reward: { seed: 'peaks' },
  phases: [{ below: 1.0, table: [['leap', 42], ['throw', 33], ['slide', 25]] }],
  moves: {
    // the disc, pillar and whistle show from the crouch (0.45 s) through the air (1.15 s) to the landing
    leap: { telegraph: 'disc', wind: 1.6, act: 0, recover: 0.9, open: 0.9, dmg: 1, threats: 1 },
    throw: { telegraph: 'fan', wind: 0.6, act: 0, recover: 0.6, open: 0, dmg: 1, threats: 1 },
    slide: { telegraph: 'stripe', wind: 0.6, act: 1.4, recover: 0.7, open: 0.8, dmg: 1, threats: 1 },
  },
}, frostbun);

registerBoss({
  id: 'shores', realm: 'home', name: 'Captain Pinch', title: 'Snippy Skipper of the Sunny Shores',
  kind: 'bout', model: 'boss_crab', height: 2.4 /* procedural; GLB height when loaded */, r: 1.55,
  hp: 48, enrageAt: 0.5, cool: 'shores' /* TA.cool.shores */,
  arena: { anchor: 'shores', r: 14, shape: 'round', seal: 'vines' }, reward: { seed: 'shores' },
  // snap: 40 with Pip within 4.5 m, else 15 (two rows: the same total and the same single draw)
  phases: [{ below: 1.0, table: [['charge', 42], ['bubbles', 33], ['snap', 40, 'snapNear'], ['snap', 15, 'snapFar']] }],
  moves: {
    // the stripe locks TA.stripeLock 0.4 s before the charge; a wall bonk stuns him 1.2 s
    charge: { telegraph: 'stripe', wind: 0.8, act: 2.2, recover: 0.6, open: 1.2, dmg: 1, threats: 1 },
    bubbles: { telegraph: 'fan', wind: 0.6, act: 1.2, recover: 0.5, open: 0, dmg: 1, threats: 1 },
    // the aim locks TA.snapLock 0.5 s before the snap
    snap: { telegraph: 'stripe', wind: 0.75, act: 0.28, recover: 0.6, open: 0, dmg: 1, threats: 1 },
  },
}, pinch);
