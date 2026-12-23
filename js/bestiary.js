// The Bestiary (S-046, ENGINE F26; docs/roadmap/bible/creatures.md#bestiary): what Pip has met and how often he poofed or
// calmed it. Pure: no Three.js, DOM or storage, so `bun test` covers it. The tab is js/hud/journal-best.js; the
// recording module (events → the save) is js/bestiary-mod.js.
//  Save (steps/M05-M08.md R1): S.bestiary = { <key>: n }. The key present means seen; n is the times poofed (an enemy,
//    its ENEMY id) or calmed (a boss, its boss-def id: first wins and rematch wins), an integer 0-9999 (js/save.js
//    normalize clamps it there too).
//  entries(S): the enemies in ENEMY order, leaving out the debug test species (realm 'debug', js/ai/test-species.js), then
//    the bosses in BOSS_DEFS order that have a `bestiary` page (js/boss/defs.js), each
//    { key, kind: 'enemy' | 'boss', name, card, lands: [realm], hoot, clover }: card a ui manifest key, hoot and clover
//    text ids (js/text/en/best.js). S-058: a creature whose ENEMY entry (S-061a: a boss whose `bestiary`) names `from`, a story flag, has no page in save S
//    until that flag is set or Pip has seen it (a "???" nobody can fill yet would only puzzle); without S, all of them.
import { ENEMY } from './data.js';
import { BOSS_DEFS } from './boss/rules.js';

/** the highest count a key holds */
export const BEST_MAX = 9999;

/** does save S list the page of `key`, whose story flag is `from`? */
const told = (S, from, key) => !S || !from || !!(S.flags && S.flags[from]) || seen(S, key);

/** every Bestiary entry (that save S lists), creatures first, then guardians */
export function entries(S = null) {
  const out = [];
  for (const [key, d] of Object.entries(ENEMY)) {
    if (!d || d.realm === 'debug') continue;
    if (!told(S, d.from, key)) continue;
    out.push({ key, kind: 'enemy', name: d.name, card: d.card || 'card_' + key, lands: [d.realm], hoot: d.lore || null, clover: d.tip || null });
  }
  for (const [key, d] of Object.entries(BOSS_DEFS)) {
    const b = d && d.bestiary;
    if (!b || !told(S, b.from, key)) continue;
    out.push({ key, kind: 'boss', name: d.name, card: b.card, lands: [d.realm], hoot: b.lore || null, clover: b.tip || null });
  }
  return out;
}

/** the Bestiary key of an enemy or boss (an ENEMY id that is not a debug species, or a boss-def id with a page), else null */
export function bestKey(o) {
  if (!o) return null;
  const k = typeof o === 'string' ? o : null;
  if (k !== null) return (Object.hasOwn(ENEMY, k) && ENEMY[k].realm !== 'debug') || (Object.hasOwn(BOSS_DEFS, k) && BOSS_DEFS[k].bestiary) ? k : null;
  if (typeof o.type === 'string') return bestKey(o.type);
  if (typeof o.id === 'string' && Object.hasOwn(BOSS_DEFS, o.id)) return bestKey(o.id);
  return null;
}

const book = (S) => (S && S.bestiary && typeof S.bestiary === 'object' ? S.bestiary : null);

/** has Pip seen key (it is in the save) */
export const seen = (S, key) => { const B = book(S); return !!B && Object.hasOwn(B, key); };

/** times key was poofed / calmed (0 when unseen) */
export function count(S, key) {
  const B = book(S), n = B && Object.hasOwn(B, key) ? B[key] : 0;
  return Number.isInteger(n) && n > 0 ? Math.min(n, BEST_MAX) : 0;
}

/** mark key seen (0 when absent; a count already there stays) → true when it was new */
export function markSeen(S, key) {
  if (!S || typeof key !== 'string' || !key) return false;
  if (!book(S)) S.bestiary = {};
  if (Object.hasOwn(S.bestiary, key)) return false;
  S.bestiary[key] = 0;
  return true;
}

/** one more poof / calm of key (seen too), capped at BEST_MAX → the new count */
export function bump(S, key) {
  if (!S || typeof key !== 'string' || !key) return 0;
  if (!book(S)) S.bestiary = {};
  return (S.bestiary[key] = Math.min(BEST_MAX, count(S, key) + 1));
}

/** the header counter: { n: entries poofed or calmed at least once, total: entries } */
export function tally(S) {
  const E = entries(S);
  return { n: E.filter((e) => count(S, e.key) > 0).length, total: E.length };
}
