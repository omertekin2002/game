// Data-driven dialogue (S-032b; docs/roadmap/bible/systems.md#dialogue). Pure: no Three.js, DOM or storage, so
// `bun test` covers it. Entries are registered with addDialogue; an NPC whose def has `talk` (a realm short) speaks
// from them (interact.js talkTo), every other NPC keeps its shipped lines(S) until S-033 ports it. The shipped tables
// (js/content/dialogue/<realm>.js) are registered at import: home's since S-033a (Shellby, Ribbit, Miso), Duskwick's since S-088.
//  Entry: { id, npc, when, lines, vars, frame, set, once, prepend, append, priority, port, idle }
//    when: a js/cond.js condition (null holds) · lines: text ids, one box each; a line may be { t, when } with its own
//    condition · idle: true makes lines a list of sets ([[...], [...]]): the set shown is the game day mod their count
//    · vars: VARS names whose values fill the entry's {tokens} · frame: the dialogue frame (FRAMES) · set: effects
//    after the last box · once: shown once, then `seen:<id>` blocks it · prepend / append: shown before / after the
//    main entry's lines (count beats, memory lines) · priority: inside a PRI band · port: ported word for word (S-033)
//    · prompt: { verb, name (a text id) } (S-077): what Use says it does while this is the entry he would speak (`Give · Lily pad`; js/targeting.js)
//    · errand: false (S-068b): a Talk with this main entry leaves its speaker's errand (js/data.js ERRANDS) as it is
//  pick(npcId, S, ctx) → { main, pre, post, lines, vars, parts } or null (no main entry holds). ctx = { realm, region,
//    hour, only } (only: 'port' considers port entries alone).
//  talkLines(npcId, S, ctx) → the picked lines as strings (t(id, vars)), or null. afterTalk(picked, S) → events: runs
//    each picked entry's `set` and, for a `once` entry, set:seen:<id>.
//  introLines(def) → an NPC's opening pages (def.intro, text ids) as strings.
import { CFG, ERRANDS, SEED_ORDER, errands } from './data.js';
import { apply, flagValue, seedsPlaced, test } from './cond.js';
import { t } from './text/index.js';
import home from './content/dialogue/home.js';
import duskwick from './content/dialogue/duskwick.js';

/** the priority bands (systems.md#dialogue): an entry's priority sits inside one, 10-100 */
export const PRI = { SCENE: 100, MAIN: 80, COUNT: 60, SIDE: 40, MEMORY: 30, PLACE: 20, IDLE: 10 };

/** the dialogue frames (systems.md#dialogue "Dialogue frames"); any but default adds the class frame-<name> */
export const FRAMES = ['default', 'wenna', 'mote', 'memory', 'letter', 'sign'];

const errandFound = (id) => (S) => { const e = errands.get(id); return e ? errands.found(S, e) : 0; };
const errandTotal = (id) => () => { const e = ERRANDS.find((x) => x.id === id); return e ? e.count : 0; };

/** named variable providers (S) → value, each pure over the shipped helpers in js/data.js. An entry's `vars: [name]`
 *  fills the text variable VAR_TOKENS[name] */
export const VARS = {
  seedsLeft: (S) => SEED_ORDER.length - seedsPlaced(S),
  seedsPlaced: (S) => seedsPlaced(S),
  paradeLit: errandFound('ribbit'),
  paradeTotal: errandTotal('ribbit'),
  shellsFound: errandFound('clover'),
  shellsTotal: errandTotal('clover'),
  grottoLamps: (S) => flagValue(S || {}, 'ss07.lamps'),   // S-077: the lanterns lit in Puddle's Grotto
  stiltLamps: (S) => flagValue(S || {}, 'cc.lamps'),   // S-091b: Wickhaven's stilt lamps burning again
};
/** the {token} each VARS provider fills (a js/text/tokens.js TEXT_VARS name) */
export const VAR_TOKENS = { seedsLeft: 'left', seedsPlaced: 'n', paradeLit: 'lit', paradeTotal: 'total', shellsFound: 'n', shellsTotal: 'total', grottoLamps: 'n', stiltLamps: 'n' };

const TABLE = [];

/** register dialogue entries (an array), after the ones already there (table order breaks priority ties) → count */
export function addDialogue(entries) {
  if (!Array.isArray(entries)) throw new TypeError('dialogue: addDialogue takes an array of entries');
  for (const e of entries) {
    if (!e || typeof e.id !== 'string' || typeof e.npc !== 'string') throw new TypeError('dialogue: an entry needs an id and an npc');
    if (TABLE.some((x) => x.id === e.id)) throw new Error(`dialogue: duplicate entry id ${e.id}`);
  }
  TABLE.push(...entries);
  return entries.length;
}
addDialogue(home);
addDialogue(duskwick);

/** remove the entries with these ids (in-page tests) → how many were removed */
export function removeDialogue(...ids) {
  let n = 0;
  for (let i = TABLE.length - 1; i >= 0; i--) if (ids.includes(TABLE[i].id)) { TABLE.splice(i, 1); n++; }
  return n;
}
/** an NPC's entries, in table order */
export const entriesFor = (npc) => TABLE.filter((e) => e.npc === npc);
/** every registered entry (a copy), for the lint and the debug hook */
export const allDialogue = () => TABLE.slice();

/** the flag a `once` entry sets after it is shown */
export const seenKey = (e) => 'seen:' + e.id;
const seen = (S, e) => !!(S && S.flags && S.flags[seenKey(e)]);
/** the game day the idle rotation reads: one per CFG.dayLength seconds of play */
export const dayIndex = (S) => Math.max(0, Math.floor((+(S && S.playTime) || 0) / CFG.dayLength));

/** the highest-priority entry of `list` that holds (ties: the first in table order), or null */
function best(list) {
  let b = null;
  for (const e of list) if (!b || (e.priority || 0) > (b.priority || 0)) b = e;
  return b;
}

/** an entry's line ids that hold, in order (an idle entry: today's set) */
function entryLines(e, S, ctx) {
  const L = Array.isArray(e.lines) ? e.lines : [];
  const set = e.idle ? L[dayIndex(S) % Math.max(1, L.length)] || [] : L;
  const out = [];
  for (const l of set) {
    if (typeof l === 'string') out.push(l);
    else if (l && typeof l.t === 'string' && test(S, l.when ?? null, ctx)) out.push(l.t);
  }
  return out;
}
/** the values of an entry's vars, by their {token} */
function entryVars(e, S) {
  const v = {};
  for (const name of e.vars || []) if (VARS[name]) v[VAR_TOKENS[name]] = VARS[name](S);
  return v;
}

/** what npcId says now in save S → { main, pre, post, lines, vars, parts }, or null when no main entry holds.
 *  main: the highest-priority entry that is neither prepend nor append; pre / post: the highest-priority prepend /
 *  append entry with at least one line that holds (at most one each). A `once` entry already seen is skipped. lines:
 *  the text ids (pre, main, post) whose own `when` holds; parts: [{ id, vars, entry }] per line (entry: its entry's id);
 *  vars: every picked entry's vars (later entries win a clash) */
export function pick(npcId, S, ctx = {}) {
  const c = ctx || {};
  const live = entriesFor(npcId).filter((e) => (c.only !== 'port' || e.port === true) && !(e.once && seen(S, e)) && test(S, e.when ?? null, c));
  const main = best(live.filter((e) => !e.prepend && !e.append));
  if (!main) return null;
  // a prepend / append entry whose lines all fail their own when says nothing, so it is not picked (and not used up)
  const says = (e) => entryLines(e, S, c).length > 0;
  const pre = best(live.filter((e) => e.prepend && !e.append && says(e))), post = best(live.filter((e) => e.append && !e.prepend && says(e)));
  const parts = [], vars = {};
  for (const e of [pre, main, post]) {
    if (!e) continue;
    const v = entryVars(e, S);
    Object.assign(vars, v);
    for (const id of entryLines(e, S, c)) parts.push({ id, vars: v, entry: e.id });
  }
  return { main, pre, post, lines: parts.map((p) => p.id), vars, parts };
}

/** a pick resolved through t(id, vars) → the strings to show */
export const textOf = (picked) => (picked ? picked.parts.map((p) => t(p.id, p.vars)) : null);

/** pick(npcId, S, ctx) resolved to strings, or null */
export const talkLines = (npcId, S, ctx = {}) => textOf(pick(npcId, S, ctx));

/** after the last box of a picked Talk: each picked entry that showed a line runs its `set` effects, and a `once` one
 *  sets seen:<id> → the events cond.apply returns. An entry none of whose lines were shown changes nothing. Mutates S */
export function afterTalk(picked, S) {
  const out = [];
  if (!picked) return out;
  const shown = new Set((picked.parts || []).map((p) => p.entry));
  for (const e of [picked.pre, picked.main, picked.post]) {
    if (!e || !shown.has(e.id)) continue;
    out.push(...apply(S, e.set || []));
    if (e.once) out.push(...apply(S, 'set:' + seenKey(e)));
  }
  return out;
}

/** an NPC def's opening pages (def.intro: text ids, interact.js sessionIntro) → the strings to show */
export const introLines = (def) => (def && Array.isArray(def.intro) ? def.intro.map((id) => t(id)) : []);
