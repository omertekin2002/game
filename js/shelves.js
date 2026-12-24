// The Keepsake Hollow's rules (S-056b; docs/roadmap/bible/atlas-home.md#pips-nook): what each of the eleven shelves
// (js/content/nook.js KEEPSAKE_SHELVES) shows for a save, and what its plaque says. Pure: no Three.js, DOM or storage, so
// `bun test` covers it (tests/nook.test.js). js/shelves-mod.js draws it; js/targeting.js and js/interact.js ask plaqueOf.
//  - A found keepsake (S.secrets[id]) stands in its niche.
//  - No land's name before Pip has been there: until then its plaque is blank and offers nothing.
//  - All four found: the plaque is lit and reads the land's fifth line.
//    (S-067: while what he has found is not home yet, the plaque has the land's name alone: a count of the niches would tell him he has found nothing)
//  - S-067: until Pip is back from the bottom of Under the Roots (scene ch7-keepsakes, at the end of chapter 7's dungeon) nothing stands on any shelf: `home` below.
import { test } from './cond.js';
import { secrets } from './data.js';
import { REALMS } from './realms/index.js';
import { has, t } from './text/index.js';
import { KEEPSAKE_SHELVES } from './content/nook.js';

/** have the keepsakes found so far come home to their shelves? */
export const keepsakesHome = (S) => test(S || {}, 'flag:scene:ch7-keepsakes');
/** shelf (a KEEPSAKE_SHELVES row) on save S → { found: [bool × 4], n, visited, lit, name } (name: '' until visited) */
export function shelfState(S, shelf, home = keepsakesHome(S)) {
  const found = shelf.ids.map((id) => home && secrets.got(S, id)), n = found.filter(Boolean).length, R = Object.hasOwn(REALMS, shelf.land) ? REALMS[shelf.land] : null;
  const visited = !!R && (shelf.land === 'home' || (!!S && test(S, `realm:${shelf.land}.visited`)));
  return { found, n, visited, lit: visited && n === found.length, name: visited ? R.name : '' };
}
/** what `land`'s plaque says on save S → { verb, line, frame }: its fifth line in the letter frame once it is lit, else how
 *  many are home; null for a blank one */
export function plaqueOf(S, land) {
  const shelf = KEEPSAKE_SHELVES.find((s) => s.land === land), st = shelf && shelfState(S, shelf);
  if (!st || !st.visited) return null;
  if (st.lit && has(shelf.line)) return { verb: 'Read', line: t(shelf.line), frame: 'letter' };
  const away = !st.n && shelfState(S, shelf, true).n > 0;
  return { verb: 'Look', line: away ? st.name : t('ui.nook.plaque.count', { name: st.name, n: st.n }), frame: 'default' };
}
