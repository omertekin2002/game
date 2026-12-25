// Quests (S-036; docs/roadmap/bible/systems.md#quests). Pure: no Three.js, DOM or storage, so `bun test` covers it.
// One model for main quests, side stories, activities and errands: steps with a text, a target, a `done` condition and a
// two-part hint, advanced by events, never failed.
//  A quest: { id, n, kind: 'main'|'side'|'activity'|'errand', realm, title, owner, start, doneWhen, steps: [
//      { id, text, obj, short, textIf, vars, target, done, on, hint: [nudgeId, answerId], hintIf } ], reward, set, journal, adapter }
//    text / obj (the objective line, ≤ 32 characters) / short (the compass label, ≤ 15) / title / hint are text ids
//    (js/text/en/quests.js); textIf (S-066): [[cond, { text, obj }], ...], what the first that holds puts in their place (stepText; hintIf, the same for
//    the hint: js/hints.js); vars names js/dialogue.js VARS providers that fill their {tokens}. target: null, { npc },
//    { spawn }, { anchor } (S-066: a named record of the world, W[anchor]), { course } (S-158a: its start in W.courses), { ent } (S-067: a thing on a
//    dungeon's map, by its id), { site } (S-091: a named spot of the land, W.sites), [x, z] or { realm } alone (S-067: somewhere in it, no point), with an optional realm. While that is another realm than Pip's the
//    line points at the way there (stepPos). on: an EV key name ('TALK_END' ...), or omitted (any).
//    doneWhen (S-066): what the finished quest leaves true, for a quest whose later steps ship later: reopen below
//    before (S-091b): [{ id, until, text, obj, short, vars, target, hint, minutes }, ...] on a step: what is to be done before it can be, a land's set piece. While the step is current, the
//    first of them whose condition `until` does not hold yet stands in the step's place wherever it is shown (stepNow: the objective line, the compass, the journal, Ask the Tree). The step's
//    own `done` alone ends it, so no saved step number ever moves for one. minutes: how long it takes (tools/hours.mjs).
//  adapter: null for a data quest (its step lives in S.quests[id]: an integer step, 'done', or absent = not started), or
//    'act1' / 'errand:<id>' for a read-only quest derived from v6 fields: not started while `start` fails, else the
//    number of leading steps whose `done` holds, 'done' when all do. Adapters never write S.quests.
//  addQuests(list) registers quests (and fills js/content/registry.js QUEST_IDS); QUESTS by id; byN(n); quest(id).
//  stepOf(S, id) → the step (integer), 'done' or undefined. js/cond.js's quest: atoms read it (setQuestStep below).
//  start(S, id, ctx) → true when a data quest starts (its start holds and it was not started).
//  advance(S, ev, ctx) → [{ type: 'QUEST', id, step, done, effects }]: every started, not-done data quest moves on while
//    its step's `on` matches ev.type (or is omitted) and its `done` holds; past the last step it applies `reward`, then
//    `set` (effects: what cond.apply returned), and is 'done'. Never backwards, no fail state.
//  reopen(S, ctx) → the ids of the quests that go on: 'done' in the save while their doneWhen fails and a step's `done` fails (a later version of
//    the game added it): back to the first such step. advance does it first, and quests-mod on every session.
//  active(S) → the started, not-done quests: main by n, then side, activities, errands.
//  objective(S, realm, ctx) → { legacy: true, id, step } (Act I up to the bloom: the HUD keeps its own rules), a step view
//    { quest, id, n, step, def, vars, target }, or null. Order: the active main quest whose step's target is in `realm`
//    (or ctx.reachable(realm), or ctx.way(realm) with a point, says it can be reached); then the quest whose n is the `track` flag; then null.
//  hudObjective(S, realm, ctx) → what js/hud/nav.js shows: 'legacy', null, or { id: 'quest-<id>', text, short, x, z,
//    quest } (x / z absent when the step has no target Pip can be pointed at; ctx.W / ctx.npcs resolve a target).
//    (way: true: the point is only the way to its realm, S-067.)
//  stepPos(q, st, realm, ctx) → { x, z } | null: where step st of quest q sends Pip from where he is: its target in this realm, else the way to its realm
//    (ctx.way(realm) → { x, z } | null: js/realms/route.js wayTo).
//  questMarker(obj) → the compass / minimap marker of such an objective with x / z, or null.
//  journalQuests(S) → the journal's Quests tab (S-037a): { main, side, activities, done }, each a list of { quest, step }
//    (errands sit in side; done holds every finished quest), ordered like active(). doneSteps(q, step, k) → the last k
//    step defs behind `step`. tracked(S) / setTracked(S, n): the `track` flag (0 = none).
import { apply, flagValue, setQuestStep, test } from './cond.js';
import { QUEST_IDS } from './content/registry.js';
import { VARS, VAR_TOKENS } from './dialogue.js';
import { t } from './text/index.js';
import home from './content/quests/home.js';
import duskwick from './content/quests/duskwick.js';

export const KINDS = ['main', 'side', 'activity', 'errand'];
/** systems.md#quests "Numbers n": the range of each kind */
export const N_RANGE = { main: [1, 99], side: [101, 153], activity: [201, 212], errand: [301, 302] };
/** the flag that holds the tracked quest's n (0 = none) */
export const TRACK_FLAG = 'track';
const ID_RE = /^[a-z0-9_-]+$/;   // cond.js BARE: what a quest: atom can name

export const QUESTS = {};
const BY_N = new Map();
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** register quests → the number added. A bad entry, a duplicate id or a duplicate n throws */
export function addQuests(list) {
  for (const q of list) {
    if (!isObj(q) || typeof q.id !== 'string' || !ID_RE.test(q.id)) throw new Error('quests: bad entry ' + JSON.stringify(q && q.id));
    if (!KINDS.includes(q.kind)) throw new Error(`quests: ${q.id} has an unknown kind ${q.kind}`);
    if (!Number.isInteger(q.n) || q.n < 1) throw new Error(`quests: ${q.id} has no number n`);
    if (Object.hasOwn(QUESTS, q.id)) throw new Error('quests: duplicate id ' + q.id);
    if (BY_N.has(q.n)) throw new Error(`quests: ${q.id} reuses n ${q.n} of ${BY_N.get(q.n).id}`);
    if (!Array.isArray(q.steps) || !q.steps.length || !q.steps.every((s) => isObj(s) && typeof s.id === 'string')) throw new Error(`quests: ${q.id} needs steps with ids`);
    const steps = Object.freeze(q.steps.map((s) => Object.freeze({ target: null, ...s })));
    const e = Object.freeze({ realm: 'home', title: `qt.${q.id}.title`, owner: null, start: null, doneWhen: null, reward: [], set: [], journal: null, adapter: null, ...q, steps });
    QUESTS[q.id] = e;
    BY_N.set(q.n, e);
    QUEST_IDS.set(q.id, { steps: steps.length, adapter: !!e.adapter });
  }
  return list.length;
}

/** unregister quest ids (the unit tests' planted quests) */
export function removeQuests(ids) {
  for (const id of ids) {
    const q = QUESTS[id];
    if (!q) continue;
    delete QUESTS[id]; BY_N.delete(q.n); QUEST_IDS.delete(id);
  }
}

/** the quest with this id, or null */
export const quest = (id) => (typeof id === 'string' && Object.hasOwn(QUESTS, id) ? QUESTS[id] : null);
/** the quest with number n, or null */
export const byN = (n) => BY_N.get(n) || null;

// ---------------------------------------------------------------- state
const deriving = new Set();   // an adapter whose conditions named itself would recurse; the lint forbids quest: atoms there
/** an adapter quest's step from the v6 fields its conditions read */
function derive(S, q) {
  if (deriving.has(q.id)) return undefined;
  deriving.add(q.id);
  try {
    if (!test(S, q.start)) return undefined;
    let i = 0;
    while (i < q.steps.length && test(S, q.steps[i].done)) i++;
    return i >= q.steps.length ? 'done' : i;
  } finally { deriving.delete(q.id); }
}

/** quest id's step in save S: an integer step, 'done', or undefined (not started) */
export function stepOf(S, id) {
  const q = quest(id);
  if (q && q.adapter) return derive(S || {}, q);
  const v = S && isObj(S.quests) ? S.quests[id] : undefined;
  return v === 'done' || (Number.isInteger(v) && v >= 0) ? v : undefined;
}
setQuestStep(stepOf);

/** start data quest id → true when it starts now (its `start` holds, it is not started); an adapter never starts here */
export function start(S, id, ctx = {}) {
  const q = quest(id);
  if (!q || q.adapter || stepOf(S, id) !== undefined || !test(S, q.start, ctx)) return false;
  S.quests = isObj(S.quests) ? S.quests : {};
  S.quests[id] = 0;
  return true;
}

/** the finished quests a later version gave more steps (see the header) go on at the first step not done → their ids */
export function reopen(S, ctx = {}) {
  const out = [];
  for (const q of Object.values(QUESTS)) {
    if (q.adapter || q.doneWhen === null || stepOf(S, q.id) !== 'done' || test(S, q.doneWhen, ctx)) continue;
    const i = q.steps.findIndex((s) => !test(S, s.done, ctx));
    if (i >= 0) { S.quests[q.id] = i; out.push(q.id); }
  }
  return out;
}

/** an event { type: EV key name, ...payload } moves every started data quest on → [{ type: 'QUEST', id, step, done, effects }] */
export function advance(S, ev, ctx = {}) {
  const out = [], type = ev && ev.type;
  reopen(S, ctx);
  for (const q of Object.values(QUESTS)) {
    if (q.adapter) continue;
    let i = stepOf(S, q.id);
    if (!Number.isInteger(i)) continue;
    const from = i;
    let done = false, effects = [];
    while (i < q.steps.length) {
      const st = q.steps[i];
      if (st.on && st.on !== type) break;
      if (!test(S, st.done, ctx)) break;
      i++;
      if (i >= q.steps.length) {
        effects = [...apply(S, q.reward, ctx), ...apply(S, q.set, ctx)];
        done = true;
      }
    }
    if (i === from) continue;
    S.quests = isObj(S.quests) ? S.quests : {};
    S.quests[q.id] = done ? 'done' : i;
    out.push({ type: 'QUEST', id: q.id, step: done ? 'done' : i, done, effects });
  }
  return out;
}

/** the started, not-done quests: main first by n, then side, activities and errands */
export function active(S) {
  return Object.values(QUESTS).filter((q) => Number.isInteger(stepOf(S, q.id)))
    .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.n - b.n);
}

/** the values of a step's vars as { token: value } */
export function stepVars(S, st) {
  const v = {};
  for (const name of (st && st.vars) || []) if (VARS[name]) v[VAR_TOKENS[name]] = VARS[name](S);
  return v;
}

/** the text id of step st's `key` ('text', 'obj' or 'short') for save S as it is now (the first textIf that holds and names one, else the step's own) */
export function stepText(S, st, key) {
  for (const [when, x] of st.textIf || []) if (x[key] && test(S, when)) return x[key];
  return st[key];
}

/** what step st asks of save S now (S-091b): the first entry of its `before` that is still to be done, with the step's own target if it names none, else the step itself */
export function stepNow(S, st, ctx = {}) {
  const b = st && Array.isArray(st.before) ? st.before.find((q) => !test(S, q.until, ctx)) : null;
  return b ? { target: st.target, ...b } : st;
}

// ---------------------------------------------------------------- the objective line
/** the realm quest q's step st has its target in (the quest's realm when the target names none) */
export const targetRealm = (q, st) => (isObj(st.target) && typeof st.target.realm === 'string' ? st.target.realm : q.realm);

function view(S, q, i, ctx) {
  const def = stepNow(S, q.steps[i], ctx);
  if (q.adapter === 'act1' && !def.target) return { legacy: true, id: q.id, step: i };
  return { quest: q, id: q.id, n: q.n, step: i, def, vars: stepVars(S, def), target: def.target || null };
}

/** what the objective line follows (see the header): { legacy }, a step view, or null */
export function objective(S, realm = 'home', ctx = {}) {
  const here = (q, st) => { const r = targetRealm(q, st); return r === realm || (typeof ctx.reachable === 'function' && !!ctx.reachable(r)) || (typeof ctx.way === 'function' && !!ctx.way(r)); };
  for (const q of active(S)) {
    if (q.kind !== 'main') break;
    const i = stepOf(S, q.id), st = stepNow(S, q.steps[i], ctx);
    if (st && here(q, st)) return view(S, q, i, ctx);
  }
  const n = flagValue(S, TRACK_FLAG), q = n ? byN(n) : null, i = q ? stepOf(S, q.id) : undefined;
  if (q && Number.isInteger(i) && q.steps[i]) return view(S, q, i, ctx);
  return null;
}

/** a step target → { x, z } Pip can be pointed at, or null: an npc at its current spot (ctx.npcs [{ id, pos }]), a spawn
 *  (ctx.W.spawns[id]), an anchor (ctx.W[id]: pedestal, rootDoor), a course's start (ctx.W.courses), a dungeon's thing (ctx.W.dungeon.ents[id]), a named spot (ctx.W.sites[id], with its y: up a stair he is not there yet as he stands under it), a literal [x, z]; a realm alone is no point */
export function targetPos(target, ctx = {}) {
  const ok = (p) => (p && Number.isFinite(p.x) && Number.isFinite(p.z) ? { x: p.x, z: p.z } : null);
  if (Array.isArray(target)) return target.length === 2 ? ok({ x: target[0], z: target[1] }) : null;
  if (!isObj(target)) return null;
  if (typeof target.npc === 'string') { const n = (ctx.npcs || []).find((m) => m && m.id === target.npc); return ok(n && n.pos); }
  if (typeof target.anchor === 'string') return ok(ctx.W && ctx.W[target.anchor]);
  if (typeof target.ent === 'string') return ok(ctx.W && ctx.W.dungeon && ctx.W.dungeon.ents[target.ent]);
  if (typeof target.site === 'string') { const s = ctx.W && isObj(ctx.W.sites) ? ctx.W.sites[target.site] : null, p = ok(s); return p && Number.isFinite(s.y) ? { ...p, y: s.y } : p; }
  if (typeof target.course === 'string') return ok(((ctx.W && ctx.W.courses) || []).find((c) => c.id === target.course));
  if (typeof target.spawn === 'string') { const W = ctx.W, s = W && isObj(W.spawns) ? W.spawns[target.spawn] : null; return ok(s); }
  return null;
}

/** where step st of quest q sends Pip from realm `realm` (see the header) */
export function stepPos(q, st, realm = 'home', ctx = {}) {
  const r = targetRealm(q, st);
  return r === realm ? targetPos(st.target, ctx) : typeof ctx.way === 'function' ? ctx.way(r) : null;
}

/** the objective line's quest answer for the HUD: 'legacy' (today's rules), null (today's rules too: nothing tracked), or
 *  { id: 'quest-<id>', text, short, x, z, quest } (no x / z when there is nothing to point at) */
export function hudObjective(S, realm = 'home', ctx = {}) {
  const o = objective(S, realm, ctx);
  if (!o) return null;
  if (o.legacy) return 'legacy';
  const st = o.def, out = { id: 'quest-' + o.id, quest: o.id, text: t(stepText(S, st, 'obj') || stepText(S, st, 'text'), o.vars), short: st.short ? t(st.short, o.vars) : '' };
  const p = stepPos(o.quest, st, realm, ctx);
  if (p) { out.x = p.x; out.z = p.z; if (p.y != null) out.y = p.y; if (targetRealm(o.quest, st) !== realm) out.way = true; }
  return out;
}

/** the way-finding marker of a quest objective with a target (js/hud/nav.js navMarkers adds it, so the compass and the
 *  minimap ring it as the objective), or null. way: the point is only the way to the step's realm (the compass gives it no distance) */
export function questMarker(obj) {
  if (!obj || typeof obj.id !== 'string' || !obj.id.startsWith('quest-') || !Number.isFinite(obj.x) || !Number.isFinite(obj.z)) return null;
  return { id: obj.id, kind: 'quest', icon: 'icon_waypoint', x: obj.x, z: obj.z, name: obj.short || obj.text || '', way: obj.way, ...(obj.y != null ? { y: obj.y } : {}) };
}

// ---------------------------------------------------------------- the journal (S-037a)
/** the Quests tab's sections, in order */
export const JOURNAL_SECTIONS = ['main', 'side', 'activities', 'done'];
const SECTION_OF = { main: 'main', side: 'side', errand: 'side', activity: 'activities' };

/** the started quests by journal section → { main, side, activities, done }, each [{ quest, step }] (step: an integer or
 *  'done'), main first by n, then side, activities and errands, as active() orders them */
export function journalQuests(S) {
  const out = { main: [], side: [], activities: [], done: [] };
  const all = Object.values(QUESTS).sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.n - b.n);
  for (const q of all) {
    const step = stepOf(S, q.id);
    if (step === undefined) continue;
    out[step === 'done' ? 'done' : SECTION_OF[q.kind]].push({ quest: q, step });
  }
  return out;
}

/** quest q's last k step defs behind `step` (an integer, or 'done' for all of them), oldest first */
export function doneSteps(q, step, k = 3) {
  if (!q) return [];
  const i = step === 'done' ? q.steps.length : Number.isInteger(step) ? Math.min(step, q.steps.length) : 0;
  return q.steps.slice(Math.max(0, i - k), i);
}

/** the tracked quest's n (the `track` flag; 0 = none) */
export const tracked = (S) => flagValue(S || {}, TRACK_FLAG);
/** track quest number n (0 clears it): the rewritable choice flag `track` */
export function setTracked(S, n) {
  S.flags = isObj(S.flags) ? S.flags : {};
  S.flags[TRACK_FLAG] = Number.isInteger(n) && n > 0 ? n : 0;
  return S.flags[TRACK_FLAG];
}

addQuests(home);
addQuests(duskwick);
