// The chapter harness's pure parts (S-030; docs/roadmap/bible/systems.md#test-harness), shared by tests/chapter.mjs (the
// headless runner) and tests/chapters.test.js (the chain check, bun): where the specs live, reading and checking a spec,
// ORDER.json and GROUPS.json, the chain of the story's chapters, and comparing a spec's `expect` with the end state. No browser, no game code.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** tests/fixtures/ (a spec's `start` is relative to it) and tests/fixtures/chapters/ (the specs, ORDER, GROUPS) */
export const FIXTURES = fileURLToPath(new URL('../fixtures/', import.meta.url));
export const CHAPTERS = fileURLToPath(new URL('../fixtures/chapters/', import.meta.url));

/** the CI matrix's chapter groups, in story order (act1 ch1-ch7, act2a ch8 and the first two isles, act2b the third isle,
 *  II.M and ch12, act3 ch13-ch18, finale ch19-ch21, post ch22 and the post-game) */
export const GROUPS = ['act1', 'act2a', 'act2b', 'act3', 'finale', 'post'];
/** the chapter that is tests/playthrough.mjs (home Act I, run as it is) */
export const PLAYTHROUGH = 'ch0';
/** the step verbs the runner knows; NOT_YET ones fail with their message until a later step adds them */
export const VERBS = ['talk', 'use', 'warpTo', 'realm', 'killBoss', 'flag', 'wait', 'scene.skip', 'card', 'see', 'assert'];
export const NOT_YET = {
  give: 'verb give is not supported yet: tests/chapter.mjs adds it with the first chapter spec that needs it (out of scope for S-030)',
  tool: 'verb tool is not supported yet: tests/chapter.mjs adds it with the first chapter spec that needs it (out of scope for S-030)',
  sail: 'verb sail is not supported yet: tests/chapter.mjs adds it with the first chapter spec that needs it (out of scope for S-030)',
};
/** the `expect` keys and the save fields the chain compares (`lanterns` is derived, so it is not chained) */
export const EXPECT_KEYS = ['flags', 'items', 'quests', 'seeds', 'collect', 'realm', 'lanterns'];
export const CHAIN_FIELDS = ['flags', 'items', 'quests', 'seeds', 'collect', 'realm'];
/** the save fields that may differ from one play of a chapter to the next (where Pip stands and looks, the clocks): the runner holds a play to every other one */
export const PLAY_FIELDS = ['px', 'pz', 'facing', 'pitch', 'playTime', 'tod'];

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const ID = /^[a-z0-9][a-z0-9_-]*$/;

/** the problems with chapter spec `spec` (from tests/fixtures/chapters/<id>.json) → [] when it is well formed. A spec has `steps` and `expect`, or `runs`: several plays
 *  ({ id, steps, expect }) from the one start save, each on its own (S-069). `new: true`: the chapter is a New Game, and its start save is what New Game makes.
 *  `story: false`: no part of the chain (the sandbox, the order runs). `startWith`: what its start save has instead of the end save it was copied from */
export function specProblems(spec, id = spec && spec.id) {
  const out = [];
  if (!isObj(spec)) return [`${id}: the spec is not an object`];
  if (spec.id !== id) out.push(`${id}: spec.id is ${JSON.stringify(spec.id)}, not the file's name`);
  if (typeof spec.start !== 'string' || !spec.start.endsWith('.json')) out.push(`${id}: start must name a save fixture (saves/<name>.json)`);
  else if (!existsSync(FIXTURES + spec.start)) out.push(`${id}: start fixture tests/fixtures/${spec.start} does not exist`);
  if (typeof spec.realm !== 'string' || !spec.realm) out.push(`${id}: realm must be a realm id`);
  if (spec.spawn != null && typeof spec.spawn !== 'string') out.push(`${id}: spawn must be a spawn id`);
  if (spec.startWith != null && !isObj(spec.startWith)) out.push(`${id}: startWith must be an object`);
  if (!('runs' in spec)) return out.concat(playProblems(spec, id));
  if ('steps' in spec || 'expect' in spec) out.push(`${id}: runs have their own steps and expect`);
  if (!Array.isArray(spec.runs) || !spec.runs.length) return out.concat(`${id}: runs must be a list of plays`);
  const ids = spec.runs.map((r) => r && r.id);
  ids.forEach((r, i) => { if (!ID.test(String(r)) || ids.indexOf(r) !== i) out.push(`${id}: runs[${i}] needs an id of its own`); });
  return out.concat(spec.runs.flatMap((r, i) => (isObj(r) ? playProblems(r, `${id}/${r.id ?? i}`) : [])));
}
/** the problems with one play's steps and expect */
function playProblems(spec, id) {
  const out = [];
  if (!Array.isArray(spec.steps)) out.push(`${id}: steps must be an array`);
  else spec.steps.forEach((s, i) => {
    const at = `${id}: steps[${i}]`;
    if (!isObj(s) || typeof s.do !== 'string') return out.push(`${at} has no "do"`);
    if (!VERBS.includes(s.do) && !Object.hasOwn(NOT_YET, s.do)) return out.push(`${at}: unknown verb ${s.do}`);
    const need = { talk: ['npc'], use: ['id'], warpTo: ['anchor'], realm: ['id'], killBoss: ['key'], flag: ['key'], card: ['es'], assert: ['cond'] }[s.do] || [];
    for (const k of need) if (s[k] == null || s[k] === '') out.push(`${at} (${s.do}) needs ${k}`);
    if (s.do === 'wait' && !(Number.isFinite(s.s) && s.s >= 0)) out.push(`${at} (wait) needs s ≥ 0`);
    if (s.do === 'flag' && !('value' in s)) out.push(`${at} (flag) needs value`);
    if (s.do === 'talk' && s.boxes != null && !(Number.isInteger(s.boxes) && s.boxes > 0)) out.push(`${at} (talk): boxes must be a whole number > 0`);
    if (s.do === 'see' && !['boughs', 'layer', 'windows'].some((k) => k in s)) out.push(`${at} (see) needs boughs, layer or windows`);
    if (s.do === 'see' && 'windows' in s && !(isObj(s.windows) && Number.isFinite(s.hour))) out.push(`${at} (see): windows needs an object and an hour`);
  });
  if (!isObj(spec.expect)) out.push(`${id}: expect must be an object`);
  else for (const k of Object.keys(spec.expect)) if (!EXPECT_KEYS.includes(k)) out.push(`${id}: unknown expect key ${k}`);
  return out;
}

/** chapter `id`'s spec, checked (throws with every problem) */
export function loadSpec(id) {
  if (!ID.test(String(id))) throw new Error(`bad chapter id ${JSON.stringify(id)}`);
  const path = `${CHAPTERS}${id}.json`;
  if (!existsSync(path)) throw new Error(`no chapter spec tests/fixtures/chapters/${id}.json`);
  const spec = readJson(path), bad = specProblems(spec, id);
  if (bad.length) throw new Error(`chapter spec ${id} is malformed:\n  ${bad.join('\n  ')}`);
  return spec;
}
/** the start save of a spec (a fresh object) */
export const loadStart = (spec) => readJson(FIXTURES + spec.start);

/** the plays of a spec: itself, or each of its `runs` with the spec's start and place, named <id>-<run> */
export const playsOf = ({ runs, ...spec }) => (runs ? runs.map((r) => ({ ...spec, ...r, id: `${spec.id}-${r.id}` })) : [spec]);
/** the committed end save of chapter `id`, and where it lies */
export const endPath = (id) => `${CHAPTERS}${id}-end.json`;
export const loadEnd = (id) => (existsSync(endPath(id)) ? readJson(endPath(id)) : null);

/** ORDER.json: every chapter in play order */
export const readOrder = () => readJson(CHAPTERS + 'ORDER.json');
/** GROUPS.json: CI group → its chapter ids */
export const readGroups = () => readJson(CHAPTERS + 'GROUPS.json');
/** the chapters CI group `g` runs, in ORDER.json sequence (throws for an unknown group or an id ORDER lacks) */
export function groupChapters(g, groups = readGroups(), order = readOrder()) {
  if (!GROUPS.includes(g) || !Object.hasOwn(groups, g)) throw new Error(`unknown chapter group ${g} (groups: ${GROUPS.join(', ')})`);
  const ids = groups[g] || [], missing = ids.filter((id) => !order.includes(id));
  if (missing.length) throw new Error(`group ${g} lists chapters ORDER.json lacks: ${missing.join(', ')}`);
  return order.filter((id) => ids.includes(id));
}

/** shard `k/n` of a group's chapters: every n-th, from the k-th on (none given: all of them) */
export function shardOf(ids, shard = '1/1') {
  const [, k, n] = (/^(\d+)\/(\d+)$/.exec(shard) || []).map(Number);
  if (!(k >= 1 && k <= n)) throw new Error(`bad shard ${shard} (want k/n with 1 ≤ k ≤ n)`);
  return ids.filter((_, i) => i % n === k - 1);
}

/** the story's chapters in play order: each begins where the one before it ended (`story: false`: no part of it) */
export const storyOrder = (order = readOrder()) => order.filter((id) => loadSpec(id).story !== false);

const show = (v) => (v === undefined ? 'undefined' : JSON.stringify(v));
/** deep equality on JSON data (key order ignored) */
export function same(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (!isObj(a) || !isObj(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => Object.hasOwn(b, k) && same(a[k], b[k]));
}

/** a spec's `expect` against the end state `got` ({ flags, items, quests, seeds, collect, realm, lanterns }: for items
 *  and quests, the count / step of each id `expect` names) → one readable line per mismatch ([] when it all holds).
 *  flags / items / quests / seeds / collect: each key named must equal; realm: each field named; lanterns: the number */
export function compareExpect(expect, got) {
  const out = [];
  for (const k of Object.keys(expect || {})) {
    const want = expect[k];
    if (!EXPECT_KEYS.includes(k)) { out.push(`expect.${k}: unknown key`); continue; }
    if (k === 'lanterns') { if (!same(want, got.lanterns)) out.push(`expect.lanterns: want ${show(want)}, got ${show(got.lanterns)}`); continue; }
    if (!isObj(want)) { out.push(`expect.${k}: must be an object, is ${show(want)}`); continue; }
    const live = isObj(got[k]) ? got[k] : {};
    if (!isObj(got[k])) out.push(`expect.${k}: the save has no ${k} (${show(got[k])})`);
    for (const [key, v] of Object.entries(want)) {
      if (!same(v, live[key])) out.push(`expect.${k}[${JSON.stringify(key)}]: want ${show(v)}, got ${show(live[key])}`);
    }
  }
  return out;
}

/** the chain check between chapter a's end save and chapter b's start save → one line per field that differs */
export function chainDiff(end, start) {
  return CHAIN_FIELDS.filter((f) => !same(end[f], start[f])).map((f) => `${f}: end ${show(end[f])} ≠ start ${show(start[f])}`);
}

/** what the game made (`played`) against the whole committed save, every field either of them has but `except` → one line per field that differs */
export function saveDiff(played, committed, except = []) {
  const fields = [...new Set([...Object.keys(committed), ...Object.keys(played)])].filter((f) => !except.includes(f));
  return fields.filter((f) => !same(played[f], committed[f])).map((f) => `${f}: played ${show(played[f])} ≠ committed ${show(committed[f])}`);
}
