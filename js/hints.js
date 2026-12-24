// Ask the Tree (S-038b; docs/roadmap/bible/systems.md#hints). Pure: no Three.js, DOM or storage, so `bun test` covers it.
// Opt-in, two strengths, no penalty: the journal's Quests detail asks once for the nudge and again for the plain answer.
// Asking reads the save and never writes it; nothing is counted.
//  askHint(S, ctx) → { voice, pre, text, id, level, target, source }. ctx = { questId, level, realm, room, complete,
//    reachable }: level 1 is the nudge, 2 the answer; realm (default 'home') and reachable(realm) are objective()'s
//    "in reach" rule; complete is true when every Completion row of the land is full (the caller passes
//    js/completion.js completion(W, S).done: completion needs the world, this module does not).
//    pre / text are the voice's opening line and the hint, through t() (key tokens kept for fmtKeys); id is the text id
//    of `text`; target is the quest step's raw target (js/quests.js targetPos turns it into a point) or null; source is
//    'source' (a registered hint source), 'quest' or 'nothing'.
//  Sources, in order: (1) registered hint sources, registerHintSource(fn) with fn(S, ctx) → [nudgeId, answerId] or null
//    (a dungeon's room hints, S-059: the first that answers wins); (2) the selected quest's current step hint (ctx.questId;
//    without one, or when that quest is not active, the first active main step in reach); (3) the "nothing" line:
//    ui.ask.done.<realm> once ctx.complete, else ui.ask.nothing.<realm> (home's when the realm has none). Never a
//    specific collectible (systems.md#hints).
//  askCtx(S, W, questId, level) → the ctx the game asks with: the realm Pip is in (S.realm.id, else home) and complete from
//    completion(W, S).done (false without a world; W: home's, or game.homeFinds, for the rows are the island's).
//  Voice: 'shellby' while !flag:wennaAwake, 'wenna' after (S-065). HINT_VOICES[voice] = { name, portrait, frame, pre } (pre is a
//    text id; portrait null: her gold leaf). A voice may word a "nothing" line its own way: <the line's id>.<voice>.
//  marginNote(S, tab) → Hoot's note in the margin of a journal tab, hoot.margin.<tab>.<act>: this act's, else the newest one before it; '' for a tab without any.
import { act, test } from './cond.js';
import { completion } from './completion.js';
import { active, quest, stepOf, stepVars, targetRealm } from './quests.js';
import { has, t } from './text/index.js';

/** the voices Ask the Tree speaks in */
export const HINT_VOICES = {
  shellby: { name: 'Elder Shellby', portrait: 'npc_turtle', frame: 'default', pre: 'ui.ask.shellby.pre' },
  wenna: { name: t('home.wenna.name'), portrait: null, frame: 'wenna', pre: 'home.hint.wenna.open' },
};

const SOURCES = [];
/** register a hint source fn(S, ctx) → [nudgeId, answerId] or null → a function that unregisters it */
export function registerHintSource(fn) {
  if (typeof fn !== 'function') throw new TypeError('hints: a hint source is a function');
  SOURCES.push(fn);
  return () => { const i = SOURCES.indexOf(fn); if (i >= 0) SOURCES.splice(i, 1); };
}

/** Hoot's margin note on a journal tab: the act's, or in an act that brought none the last one he wrote (S-068b: chapter 7 ends act 1) */
export function marginNote(S, tab) {
  for (let n = act(S || {}); n > 0; n--) if (has(`hoot.margin.${tab}.${n}`)) return t(`hoot.margin.${tab}.${n}`);
  return '';
}

/** the voice for save S: shellby until Wenna wakes */
export const hintVoice = (S) => (test(S || {}, '!flag:wennaAwake') ? 'shellby' : 'wenna');

const pair = (h) => (Array.isArray(h) && h.length === 2 && h.every((x) => typeof x === 'string') ? h : null);

/** the [nudge, answer] ids of step st for save S (the first matching hintIf branch, else st.hint), or null */
function stepHint(S, st) {
  for (const [when, h] of (st && st.hintIf) || []) if (pair(h) && test(S, when)) return h;
  return st ? pair(st.hint) : null;
}

/** quest q's current step when it is active and the step has a hint → { q, st, hint } or null */
function current(S, q) {
  const i = q ? stepOf(S, q.id) : undefined, st = Number.isInteger(i) ? q.steps[i] : null, hint = stepHint(S, st);
  return hint ? { q, st, hint } : null;
}

/** the first active main quest whose current step is in reach of realm (js/quests.js objective's rule) → { q, st } or null */
export function mainInReach(S, realm = 'home', ctx = {}) {
  for (const q of active(S)) {
    if (q.kind !== 'main') continue;
    const c = current(S, q);
    if (!c) continue;
    const r = targetRealm(q, c.st);
    if (r === realm || (typeof ctx.reachable === 'function' && !!ctx.reachable(r))) return c;
  }
  return null;
}

/** the ctx the game asks with for save S in world W (see the header) */
export function askCtx(S, W, questId, level) {
  const realm = (S && S.realm && typeof S.realm.id === 'string' && S.realm.id) || 'home';
  return { questId, level, realm, complete: !!(W && completion(W, S).done) };
}

/** Ask the Tree (see the header) */
export function askHint(S, ctx = {}) {
  S = S || {};
  const level = ctx.level === 2 ? 2 : 1, realm = typeof ctx.realm === 'string' && ctx.realm ? ctx.realm : 'home';
  const voice = hintVoice(S), V = HINT_VOICES[voice] || HINT_VOICES.shellby;
  const out = (id, source, target = null, vars) => ({ voice, pre: t(V.pre), text: t(id, vars), id, level, target, source });
  const c = { ...ctx, level, realm };
  for (const fn of SOURCES) {
    const h = pair(fn(S, c));
    if (h) return out(h[level - 1], 'source');
  }
  const hit = current(S, quest(c.questId)) || mainInReach(S, realm, c);
  if (hit) return out(hit.hint[level - 1], 'quest', hit.st.target || null, stepVars(S, hit.st));
  const kind = c.complete ? 'done' : 'nothing', id = has(`ui.ask.${kind}.${realm}`) ? `ui.ask.${kind}.${realm}` : `ui.ask.${kind}.home`;
  return out(has(`${id}.${voice}`) ? `${id}.${voice}` : id, 'nothing');
}
