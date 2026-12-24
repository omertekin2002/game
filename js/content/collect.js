// The collectibles in the save (S-071; docs/roadmap/bible/systems.md#collectibles, #save-v9). Pure: no Three.js, DOM or
// storage. S.collect has one map per kind (acorn, bottle, log, petal, vista, fish, hollow, dash, dream): key → true, or a
// number for fish (how many caught) and dash (the best time in tenths of a second). js/save.js COLLECT says which keys and
// values each map takes: normalize drops anything else on the next load, so mark() refuses it here.
// Hearts (S-072; systems.md#hearts): six heart petals make a heart. HEARTS and PETALS are every heart and petal the game
// will hold; a step that places one takes its id or key from here.
import { CFG } from '../data.js';
import { COLLECT, isCollect } from '../save.js';

const obj = (x) => (x !== null && typeof x === 'object' && !Array.isArray(x) ? x : {});
const mapOf = (S, kind) => { const c = obj(S.collect); return Object.hasOwn(c, kind) ? obj(c[kind]) : {}; };

/** has Pip found `key` of `kind`? */
export const has = (S, kind, key) => Object.hasOwn(mapOf(S, kind), key);
/** how many of `kind` he has found (fish: species, not catches) */
export function count(S, kind) {
  let n = 0;
  for (const k in mapOf(S, kind)) n++;   // (no list: the HUD asks each frame)
  return n;
}

/** mark `key` of `kind` as found → true when that changed the save; false when it was marked already, or the save would not
 *  keep it (an unknown kind, a malformed key or value). A number only gets better: fish keeps the higher count, dash the
 *  faster time, so true also means "a new best" */
export function mark(S, kind, key, v = true) {
  if (!isCollect(kind, key, v)) return false;
  if (has(S, kind, key)) {
    if (!COLLECT[kind].max) return false;
    const old = S.collect[kind][key];
    if (kind === 'dash' ? v >= old : v <= old) return false;
  }
  S.collect = obj(S.collect);
  S.collect[kind] = obj(S.collect[kind]);
  S.collect[kind][key] = v;
  return true;
}

// ---------------------------------------------------------------- hearts
/** petals to a heart, and the hearts of a finished game (owner decision 3; js/ui.js HEART_COLS holds the row). 16 hearts
 *  would be 4 petals and rows of 8: CFG.maxHp, the clamp, has the room, so no save changes */
export const PETALS_PER_HEART = 6, HEART_GOAL = 14;

/** the 24 petals' keys: sixteen Hollows, six activities, the Snowglobe and the Hundred Lamps */
export const PETALS = [
  'hollow_home_1:p1', 'hollow_home_2:p1', 'hollow_duskwick_1:p1', 'hollow_pinewhistle_1:p1', 'hollow_pinewhistle_2:p1',
  'hollow_archwater_1:p1', 'hollow_archwater_2:p1', 'hollow_threemills_1:p1', 'hollow_threemills_3:p1',
  'hollow_rootdeep_2:p1', 'hollow_rootdeep_3:p1', 'hollow_glassway_2:p1', 'hollow_kettle_1:p1',
  'hollow_saltglass_1:p1', 'hollow_saltglass_3:p1', 'hollow_driftholm_1:p1',
  'act-dash', 'act-fishing', 'act-spore-rally', 'act-juggling', 'act-sling-gallery', 'act-steam-hop',
  'snowglobe:p1', 'hundred_lamps:p1',
];
/** the bag of gems in a Hollow that has no petal (js/hollow-mod.js) */
export const HOLLOW_GEMS = 60;
/** where every heart comes from → how many. chest: a heart chest (its W.chests id; a dungeon's one: the realm); shop: whose
 *  row, and its land when that is not home; step: who builds one that is not in the game yet */
export const HEARTS = [
  { id: 'start', hearts: CFG.startHp / 2 },
  { id: 'hc_meadow', chest: true, hearts: 1 }, { id: 'hc_shores', chest: true, hearts: 1 },
  { id: 'hc_peaks', chest: true, hearts: 1 }, { id: 'hc_woods', chest: true, hearts: 1 },
  { id: 'heart', shop: 'miso', hearts: 1 },
  { id: 'lamplighters_tower', chest: true, hearts: 1, step: 'S-163' },
  { id: 'kinako_heart', shop: 'kinako', land: 'duskwick', hearts: 1, step: 'S-092' },
  { id: 'petals', hearts: PETALS.length / PETALS_PER_HEART },
];

/** a whole heart more: +2 HP, up to the clamp, and every heart full → the new maxHp */
export function addHeart(S) {
  S.maxHp = Math.min(CFG.maxHp, (S.maxHp || CFG.startHp) + 2);
  return (S.hp = S.maxHp);
}
/** the petals held toward the next heart, 0-5 (the HUD's petal ring) */
export const petalsHeld = (S) => count(S, 'petal') % PETALS_PER_HEART;
/** give petal `key` → { key, n: petals toward the next heart (6: this one made it), heart: did it }, or null when Pip had it
 *  already or the save would not keep the key */
export function givePetal(S, key) {
  if (!mark(S, 'petal', key)) return null;
  const heart = petalsHeld(S) === 0;
  if (heart) addHeart(S);
  return { key, n: heart ? PETALS_PER_HEART : petalsHeld(S), heart };
}
