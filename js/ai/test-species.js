// The debug test species (S-041, S-042): one per S-041 / S-042 archetype, for the in-page `species` suite in the sandbox
// realm. Imported
// only by js/debug/debug.js under ?debug=1 (and that suite), so a player's ENEMY table never holds a test_* id, and the
// content lint fails any content table that names one. Real species arrive with their lands. Each is a 0.8 m blob in its
// archetype's tint (js/models.js enemyDef, from `tint`); the swarm's members are that blob, small, and the mimic wears the
// shipped chest ('mimic_chest'). Bible: docs/roadmap/bible/creatures.md#archetype-table
import { ENEMY } from '../data.js';

/** gem tier 1 (creatures.md#poof: 1 or 3 gems), in ENEMY's drop shape */
const TIER1 = { chance: 0.45, values: [1, 3] };
/** archetype → its blob's tint */
export const TINTS = { burrower: 0xa07850, shield: 0x7f8fa8, splitter: 0x8cc63f, kiter: 0xc98bd8, swarm: 0xe0b040, turret: 0x8a8f78, mimic: 0x9a6034, ghost: 0xd8e4ff };
const PARAMS = { burrower: { anyGround: true }, splitter: { childType: 'slime' } };
const MODEL = { mimic: 'mimic_chest' };

/** id → ENEMY entry */
export const TEST_SPECIES = {};
for (const [a, tint] of Object.entries(TINTS)) {
  const id = 'test_' + a;
  TEST_SPECIES[id] = {
    name: 'Test ' + a[0].toUpperCase() + a.slice(1), hp: 4, r: 0.45, flying: false, emerge: 'ground', archetype: a,
    params: { ...(PARAMS[a] || {}) }, model: MODEL[a] || id, gems: TIER1, poof: 0xcccccc, realm: 'debug', tint,
  };
}
/** put them into ENEMY (once; entries already there are kept) → their ids */
export function installTestSpecies() {
  for (const [id, d] of Object.entries(TEST_SPECIES)) if (!ENEMY[id]) ENEMY[id] = d;
  return Object.keys(TEST_SPECIES);
}
installTestSpecies();
