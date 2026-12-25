// The names a text may carry in braces, and the shape of a text id (S-032a; docs/roadmap/bible/systems.md#dialogue,
// charter.md#tokens). Pure, no imports: js/text/index.js, the content lint and the tests all read these lists.

/** the key tokens js/hud/keys.js fmtKeys turns into the device's glyph (its header comment and ALIAS). t() leaves them
 *  in place. A new rebindable action appends its token here in the same PR (S-035b `tool`, S-037a `journal`). */
export const KEY_TOKENS = ['move', 'look', 'attack', 'jump', 'dash', 'sprint', 'interact', 'potion', 'view', 'shoulder',
  'lock', 'map', 'pause', 'zoom', 'roll', 'lockon', 'use', 'swing', 'hop', 'camera', 'ok', 'back', 'tabPrev', 'tabNext', 'tool', 'journal'];

/** the variables t(id, vars) fills (steps/M05-M08.md R15); every other {x} in a text must be a key token */
export const TEXT_VARS = ['n', 'total', 'left', 'lit', 'title', 'name', 'gems', 'boss'];

/** the realm shorts of systems.md#dialogue: a realm's lines are `<short>.<npc>.<topic>.<n>` in js/text/en/<short>.js */
export const REALM_SHORTS = ['home', 'cc', 'pw', 'aw', 'tm', 'rd', 'gw', 'ke', 'sg', 'dh', 'sm', 'cr', 'rm', 'mm', 'nt', 'mg'];

/** the first segment every text id starts with: a realm short, or qt (quest titles and steps), ht (hints), qj (journal
 *  entries), ui, dg (the dungeons' own lines: dg.<dungeon short>.*, S-060b), hoot (margin notes), lore, side, item, best (bestiary),
 *  mote (what Mote leaves behind, S-090b) */
export const TEXT_PREFIXES = [...REALM_SHORTS, 'qt', 'ht', 'qj', 'ui', 'dg', 'hoot', 'lore', 'side', 'item', 'best', 'mote'];

/** a text id: a lowercase first segment, then 1-6 dot-separated segments */
export const TEXT_ID = /^[a-z][a-z0-9]*(\.[A-Za-z0-9_-]+){1,6}$/;
