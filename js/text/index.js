// Text tables: every player-facing string by id, read through t(id, vars) (S-032a; docs/roadmap/bible/systems.md#dialogue).
// Pure: no Three.js, DOM or storage, so `bun test` covers it.
//  addText(table) merges { id: 'text' } into the one map; an id already there with different text throws.
//  t(id, vars) → the text, each {name} that vars has as its own key filled in (numbers become String(n)); key tokens
//    ({interact} ...) stay for fmtKeys. A missing id returns the id itself, never throws, and under ?debug=1 warns once.
//  has(id), txt(s) (an id's text, or plain text as it is), allText() (a copy of the map, for the lint), dropText(ids) (a test's own texts, taken out again), loadText(short) → loads js/text/en/<short>.js (a realm's table,
//    loaded with the realm) and adds it.
// The core tables below load with the game. Pages build rule: tools/build-pages.mjs checks every import it finds by
// regex, so no string or comment in js/text/** may put a quote mark right after the words from or import (the content
// lint checks every text for it).
import { KEY_TOKENS } from './tokens.js';
import home from './en/home.js';
import ui from './en/ui.js';
import quests from './en/quests.js';
import items from './en/items.js';
import lore from './en/lore.js';
import best from './en/best.js';
import cc from './en/cc.js';
import mote from './en/mote.js';
import { PRIZE_TEXT } from '../content/prizes.js';
import underRoots from './en/under_roots.js';
import sideHome from './en/side-home.js';

const TEXT = new Map();
const KEYS = new Set(KEY_TOKENS);
const warned = new Set();

/** merge a table { id: 'text' } into the map → the number of ids it holds. A duplicate id with different text throws. */
export function addText(table) {
  if (!table || typeof table !== 'object' || Array.isArray(table)) throw new TypeError('text: a table is an object of id → text');
  const rows = Object.entries(table);
  for (const [id, text] of rows) {
    if (typeof text !== 'string') throw new TypeError(`text: ${id} is not a string`);
    if (TEXT.has(id) && TEXT.get(id) !== text) throw new Error(`text: duplicate id ${id} with different text`);
  }
  for (const [id, text] of rows) TEXT.set(id, text);
  return rows.length;
}

/** take text ids out of the map again (what a test planted) */
export function dropText(ids) { for (const id of ids) TEXT.delete(id); }

function missing(id) {
  const G = globalThis.G;
  if (!G || !G.debugAllowed || warned.has(id)) return;
  warned.add(id);
  console.warn('[Starseed] missing text id', id);
}

/** the text of id with vars filled in; a missing id → the id itself (warned once per id under ?debug=1) */
export function t(id, vars) {
  const text = TEXT.get(id);
  if (text === undefined) { missing(id); return String(id); }
  if (!vars || typeof vars !== 'object') return text;
  return text.replace(/\{([A-Za-z]+)\}/g, (m, k) => (!KEYS.has(k) && Object.hasOwn(vars, k) && vars[k] != null ? String(vars[k]) : m));
}

export const has = (id) => TEXT.has(id);
/** a table's text: the text of the id s, or s itself when it is no id (home's shipped tables hold plain text) */
export const txt = (s, vars) => (TEXT.has(s) ? t(s, vars) : String(s ?? ''));
/** every id → text (a copy) */
export const allText = () => Object.fromEntries(TEXT);

/** load js/text/en/<short>.js and add it → Promise of the number of ids it holds */
export async function loadText(short) {
  if (typeof short !== 'string' || !/^[a-z][a-z0-9]*$/.test(short)) throw new Error(`text: bad table name ${short}`);
  const mod = await import('./en/' + short + '.js');
  return addText(mod.default);
}

for (const table of [home, ui, quests, items, lore, best, cc, mote, underRoots, sideHome, PRIZE_TEXT]) addText(table);
