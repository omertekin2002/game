// Abilities (S-048; docs/roadmap/bible/systems.md#abilities). Pure: no Three.js, DOM or storage, so `bun test` covers it.
// An ability is what a gate's `needs` names (`ability:<id>`, js/cond.js) and what a movement hook reads
// (js/abilities-mod.js). Two kinds:
//  ABILITIES: id → { from: itemId }, one per tool. Getting the tool item (js/items.js give) sets S.abilities[id] = true;
//    `has` reads that. Ids follow systems' tool table (item id = ability id unless noted: glider → glide, tide_bell → tide,
//    mitts → dig, gloves → climb).
//  DERIVED: id → (S) → bool, computed from v6 fields and flags, never stored: sword2 (S.swordLevel ≥ 2), sword3 (≥ 3),
//    boat (flag ch14, the Dandelion is Pip's).
// The content lint's ABILITY_IDS (js/content/registry.js) holds both. A debug ability (js/abilities-mod.js debug_float)
// is neither: it is only ever set by G.debug.ability and reads S.abilities like a tool's.
import { ABILITY_IDS } from './content/registry.js';

export const ABILITIES = {
  lantern: { from: 'lantern' },
  glide: { from: 'glider' },
  tide: { from: 'tide_bell' },
  hook: { from: 'hook' },
  sunglass: { from: 'sunglass' },
  dig: { from: 'mitts' },
  starsong: { from: 'starsong' },
  sling: { from: 'sling' },
  climb: { from: 'gloves' },
  cloudstep: { from: 'cloudstep' },
};

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const flagOn = (S, k) => { const v = isObj(S.flags) ? S.flags[k] : undefined; return v === true || (typeof v === 'number' && v !== 0); };

/** derived abilities: id → (S) → bool (never stored) */
export const DERIVED = {
  sword2: (S) => (S.swordLevel || 1) >= 2,
  sword3: (S) => (S.swordLevel || 1) >= 3,
  boat: (S) => flagOn(S, 'ch14'),
};

for (const id of [...Object.keys(ABILITIES), ...Object.keys(DERIVED)]) ABILITY_IDS.add(id);

/** does save S have ability id? Derived ones compute; the others read S.abilities[id] === true */
export function has(S, id) {
  if (!S || typeof id !== 'string') return false;
  if (Object.hasOwn(DERIVED, id)) return DERIVED[id](S);
  return isObj(S.abilities) && S.abilities[id] === true;
}

/** the ability a tool item gives (ABILITIES[id].from === itemId), or null */
export function abilityOf(itemId) {
  for (const id in ABILITIES) if (ABILITIES[id].from === itemId) return id;
  return null;
}

/** the item that gives ability id, or null (derived and debug abilities have none) */
export const itemOf = (id) => (Object.hasOwn(ABILITIES, id) ? ABILITIES[id].from : null);
