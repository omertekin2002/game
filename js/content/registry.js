// Content id registries (S-024; docs/roadmap/bible/systems.md#save-v8, #ids). Pure: no Three.js, DOM or storage.
// They are the id sets the content lint (S-025) validates against: the step that adds content registers its ids here,
// and a step that adds content and forgets to register it fails the lint.
// js/save.js never imports this module: save normalisation is shape-only, so it must not depend on which content
// modules happen to be loaded (bun tests import save.js alone, and per-realm modules load lazily), and a renamed id
// must never delete a player's progress.
// (nor does this one import js/save.js: data.js > gates.js > abilities.js lead here and save.js reads data.js, and an import
// cycle hangs local dev's world worker, js/world-worker.js: TRAVEL_KEY is js/save.js's)

export const ITEM_IDS = new Map();      // id → { stack, kind } (js/items.js addItems fills it from ITEMS, S-035a)
export const QUEST_IDS = new Map();     // id → { steps } (S-036 fills it from js/quests.js)
export const ABILITY_IDS = new Set();   // (S-048)
export const DUNGEON_IDS = new Map();   // id → { cols, rows } (S-050)
export const SECRET_IDS = new Set();    // namespaced keepsake ids of new realms ('<realm>:k<n>')
export const BOSS_KEYS = new Set();     // '<arena realm>:<boss>' (S-043 on)
/** the prompt pill's verbs (docs/roadmap/bible/charter.md #verbs-shipped, #verbs-new; at most 30): a new one goes into the
 *  charter's table, here and into the prompt that says it together (S-057, tests/content.test.js) */
export const PROMPT_VERBS = new Set(['Talk', 'Shop', 'Read', 'Knock', 'Open', 'Peek', 'Pick up', 'Wake', 'Look', 'Place', 'Use',
  'Enter', 'Sail', 'Sit', 'Ring', 'Dig', 'Hook', 'Climb', 'Touch', 'Kindle', 'Give', 'Dream', 'Fish', 'Sketch', 'Unlock']);
export const PLUSH_IDS = new Set();     // 'plush:mote' ... and boss keys
