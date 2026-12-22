// The collectibles in the save (S-071; docs/roadmap/bible/systems.md#collectibles, #save-v9). Pure: no Three.js, DOM or
// storage. S.collect has one map per kind (acorn, bottle, log, petal, vista, fish, hollow, dash, dream): key → true, or a
// number for fish (how many caught) and dash (the best time in tenths of a second). js/save.js COLLECT says which keys and
// values each map takes: normalize drops anything else on the next load, so mark() refuses it here.
import { COLLECT, isCollect } from '../save.js';

const obj = (x) => (x !== null && typeof x === 'object' && !Array.isArray(x) ? x : {});
const mapOf = (S, kind) => { const c = obj(S.collect); return Object.hasOwn(c, kind) ? obj(c[kind]) : {}; };

/** has Pip found `key` of `kind`? */
export const has = (S, kind, key) => Object.hasOwn(mapOf(S, kind), key);
/** how many of `kind` he has found (fish: species, not catches) */
export const count = (S, kind) => Object.keys(mapOf(S, kind)).length;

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
