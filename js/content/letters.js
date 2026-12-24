// The Bottle Chain and the Lamp Logs (S-075a; docs/roadmap/bible/lore.md#bottle-table, #log-table): twelve letters, one per
// century, and thirty pages of the Lamplighters' Book. Pure: no Three.js, DOM or storage, so `bun test` covers it.
//  - A row's `key` is its key in S.collect.bottle / S.collect.log (js/content/collect.js): '<land>:<n>', n the number in the
//    chain or the Book, never a count within the land.
//  - Texts (js/text/en/lore.js): lore.bottle.<n>.head / .body / .sign and lore.log.<n>.title / .body / .sign, word for word
//    the bible's. A letter's text arrives with the step that places it, so a letter whose text is here is one that can be
//    found: `total` counts those (CANON-NOW §7: only ids that exist count).
//  - A bottle's `hand` is the CSS class hand_<id> (styles.css: ink, size, slant) and `paper` the sheet's colour. Lamp Logs
//    are all in the Lamplighters' print.
// js/hud/letter.js shows one, js/letters-mod.js puts them in the world, js/hud/journal-lore.js lists them.
import { test } from '../cond.js';
import { has as hasText, t } from '../text/index.js';
import { has } from './collect.js';

const bottle = (n, writer, land, hand, paper, known = null) => ({ kind: 'bottle', n, writer, land, key: land + ':' + n, hand, paper, known });
const log = (n, title, keeper, land, body = null) => ({ kind: 'log', n, title, keeper, land, key: land + ':' + n, body });

/** the Bottle Chain, oldest first. `known`: who wrote it once `when` holds (the unsigned one) */
export const BOTTLES = [
  bottle(1, 'Oona', 'duskwick', 'oona', '#ece0c2'),
  bottle(2, 'Millet', 'threemills', 'millet', '#ede2c5'),
  bottle(3, 'Fen', 'archwater', 'fen', '#eee3c6'),
  bottle(4, 'Loam', 'glassway', 'loam', '#eee4c8'),
  bottle(5, 'Conker', 'pinewhistle', 'conker', '#efe5c9'),
  bottle(6, 'Tuppence', 'saltglass', 'tuppence', '#f0e6cb'),
  bottle(7, 'Sandy Pelliwick', 'glassway', 'sandy', '#f0e7cc'),
  bottle(8, 'Quill Thimble', 'glassway', 'quill', '#f1e8ce'),
  bottle(9, 'Mallow Thistledown', 'kettle', 'mallow', '#f2e9cf'),
  bottle(10, 'Croakley', 'glassway', 'croakley', '#f2eacf'),
  bottle(11, 'Yuzu', 'moonmere', 'yuzu', '#f3ebd1'),
  bottle(12, '?', 'home', 'shellby', '#f3e7c9', { when: 'flag:trueEnding', writer: 'Elder Shellby, aged about ten' }),
];

/** the Lamp Logs, in the Book's own order. `body`: the text ids of its paragraphs when they are not lore.log.<n>.body (the
 *  first page is the myth itself) */
export const LOGS = [
  log(1, 'The Song of the Sea-Caught Star', 'Taper', 'duskwick', [1, 2, 3, 4, 5, 6, 7, 8].map((k) => 'lore.myth.' + k)),
  log(2, 'What a Beacon Is', 'Taper', 'duskwick'),
  log(3, 'The First Starseed', 'Taper', 'home'),
  log(4, 'The Firstlight', 'Taper', 'duskwick'),
  log(5, 'Three Seeds', 'Sconce', 'pinewhistle'),
  log(6, 'The Catchers\' Rule', 'Sconce', 'archwater'),
  log(7, 'No Catcher in the West', 'Sconce', 'home'),
  log(8, 'A Kind Hand', 'Glim', 'threemills'),
  log(9, 'The Spiral', 'Glim', 'duskwick'),
  log(10, 'Wickhaven', 'Chandry', 'duskwick'),
  log(11, 'The Whistling Pine', 'Glim', 'pinewhistle'),
  log(12, 'The Moon Pool', 'Chandry', 'archwater'),
  log(13, 'The Granary Lamp', 'Chandry', 'threemills'),
  log(14, 'The Woods Light', 'Lanthorn', 'home'),
  log(15, 'The Shore Light', 'Lanthorn', 'home'),
  log(16, 'Wardens', 'Lanthorn', 'kettle'),
  log(17, 'Forgefall', 'Lanthorn', 'kettle'),
  log(18, 'The Kettle Breathes', 'Snuffwell', 'kettle'),
  log(19, 'Roots', 'Snuffwell', 'rootdeep'),
  log(20, 'The Roots Remember', 'Snuffwell', 'rootdeep'),
  log(21, 'The Root-Keeper', 'Snuffwell', 'rootdeep'),
  log(22, 'The First Letter', 'Glim', 'glassway'),
  log(23, 'The Slow Ring', 'Chandry', 'glassway'),
  log(24, 'The Sea Chapel', 'Lanthorn', 'glassway'),
  log(25, 'The Academy', 'Lanthorn', 'saltglass'),
  log(26, 'The Starstair', 'Sconce', 'saltglass'),
  log(27, 'A Step of Sky', 'Sconce', 'saltglass'),
  log(28, 'Given Light', 'Glim', 'saltglass'),
  log(29, 'The Answering Star', 'Tallow', 'saltglass'),
  log(30, 'The Last Page', 'Wick', 'saltglass'),
];

const ROWS = { bottle: BOTTLES, log: LOGS };
/** the rows of 'bottle' or 'log' ([] for another kind) */
export const letterRows = (kind) => (Object.hasOwn(ROWS, kind) ? ROWS[kind] : []);
/** letter n of `kind`, or null */
export const letterRow = (kind, n) => letterRows(kind)[n - 1] || null;
/** the text ids of a row's heading, its paragraphs and its signature */
export const letterIds = (r) => { const id = `lore.${r.kind}.${r.n}.`; return { head: id + (r.kind === 'log' ? 'title' : 'head'), body: r.body || [id + 'body'], sign: id + 'sign' }; };
/** is its text in the game (so it can be found and read)? */
export const hasLetter = (r) => { const T = letterIds(r); return hasText(T.head) && T.body.every(hasText); };
/** what the card shows of row r → { head, body: [paragraphs], sign ('': unsigned) }, or null without its text */
export function letterText(r) {
  if (!r || !hasLetter(r)) return null;
  const T = letterIds(r);
  return { head: t(T.head), body: T.body.map((id) => t(id)), sign: hasText(T.sign) ? t(T.sign) : '' };
}
/** the writer's name as save S knows it ('?' for the unsigned bottle until the true ending) */
export const writerOf = (S, r) => (r.known && test(S, r.known.when) ? r.known.writer : r.writer);
/** has Pip found it? */
export const foundLetter = (S, r) => has(S, r.kind, r.key);
/** how many of `kind` Pip has found, of how many there are to find → { n, total } */
export function letterCount(S, kind) {
  const rows = letterRows(kind), n = rows.filter((r) => foundLetter(S, r)).length;
  return { n, total: Math.max(n, rows.filter(hasLetter).length) };
}
