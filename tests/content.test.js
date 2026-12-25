// The content lint (S-025; docs/roadmap/bible/systems.md#test-harness "Content lint"). Run with `bun test`.
// The skeleton every later content step extends: each step that adds a content table adds its conditions and effects
// to CONTENT below, its ids to js/content/registry.js and its flags to js/content/flags.js.
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { BOSSES, CATCHER_TALK, CFG, DARK_SPAWNS, DOOR_LINES, ENEMY, PLACED_ARCHETYPES, ERRANDS, HANDOVER, HOOT_STAR, INSTALMENTS, MEMORY_LINES, MISO_THORN, NPCS, PLUSHIES, REASONS, REGIONS, SECRETS, SEED_ORDER, SHOP, SIGNS } from '../js/data.js';
import { GATES, THORNS, gateFlag } from '../js/gates.js';
import { DAY_FLAG } from '../js/sky-home.js';
import { freshState, loadSave } from '../js/save.js';
import { ABILITY_IDS, BOSS_KEYS, ITEM_IDS, PROMPT_VERBS, QUEST_IDS } from '../js/content/registry.js';
import { FLAGS, matchFlag } from '../js/content/flags.js';
import { parse, parseEffect } from '../js/cond.js';
import { KEY_TOKENS, TEXT_ID, TEXT_PREFIXES, TEXT_VARS } from '../js/text/tokens.js';
import { allText, has, t as text } from '../js/text/index.js';
import { FRAMES, PRI, VARS, introLines, seenKey } from '../js/dialogue.js';
import { handoverScene } from '../js/boss/rules.js';
import { ANCHOR_RE, FADES, MAX_RUN, NO_REPLAY, SHOT_PRESETS, START_RE, STEP_KINDS, allScenes, isSceneEvent, stepEffects, stepKind } from '../js/scenes.js';
import { EV } from '../js/events.js';
import { KINDS as QUEST_KINDS, N_RANGE, QUESTS } from '../js/quests.js';
import { VARS as DIALOGUE_VARS, VAR_TOKENS } from '../js/dialogue.js';
import { HOME_PORTALS, JETTY_PORTAL, ROOT_DOOR } from '../js/content/portals.js';
import { STATS } from '../js/realms/stats.js';
import { REALMS, generateRealm } from '../js/realms/index.js';
import NOOK from '../js/realms/interiors/nook.js';
import { activityEffects } from '../js/content/activities.js';
import { FRIENDS, friend } from '../js/content/friends.js';
import { MOTE_NOTES, moteNote, noteEffects } from '../js/content/mote-notes.js';
import { TOWER_DOOR } from '../js/realms/duskwick/tower.js';
import { WENNA_STAGES, wennaSeen } from '../js/content/wenna.js';

// ---------------------------------------------------------------- the lint
// The realms the lint knows, and their regions: home's are REGIONS, an interior's its rooms (the Nook: S-066, mq-ch7's first step).
const REALM_REGIONS = { home: REGIONS.map((r) => r.id), nook: NOOK.rooms.map((r) => r.id), duskwick: STATS.duskwick.regions.map((r) => r.split(':')[1]) };
// the three guardians keep their v6 keys; a realm's boss joins BOSS_KEYS only once js/boss/defs.js is loaded (with a page's globals),
// so its key is read from its def's file
const DEF_KEYS = new Set(readdirSync(new URL('../js/boss/', import.meta.url)).flatMap((f) => [...readFileSync(new URL('../js/boss/' + f, import.meta.url), 'utf8').matchAll(/^ {2}id: '([a-z_]+:[a-z_]+)', realm:/gm)].map((m) => m[1])));
const BOSS_IDS = (k) => SEED_ORDER.includes(k) || BOSS_KEYS.has(k) || DEF_KEYS.has(k);
/** a debug-only flag (kind debug, or a family marked debug: test:*): never in a content table */
const debugFlag = (entry) => !!entry && (entry.kind === 'debug' || entry.debug === true);

/** the atoms of a condition (string, array, { any }, null) */
function atoms(cond) {
  if (cond == null) return [];
  if (Array.isArray(cond)) return cond.flatMap(atoms);
  if (cond && typeof cond === 'object') {   // only { any: [...] }, as test() accepts; anything else fails to parse
    return Array.isArray(cond.any) && Object.keys(cond).length === 1 ? cond.any.flatMap(atoms) : [JSON.stringify(cond)];
  }
  return [cond];
}
const tryParse = (fn, s) => { try { return [fn(s), null]; } catch (e) { return [null, e.message]; } };

/** the problems with one condition → [] when it parses and names only known ids */
function lintCond(cond) {
  const out = [];
  for (const a of atoms(cond)) {
    const [p, err] = tryParse(parse, a);
    if (err) { out.push(err); continue; }
    const miss = (what, id) => out.push(`${a}: unknown ${what} ${id}`);
    if (p.kind === 'flag' && !matchFlag(p.key)) miss('flag', p.key);
    if (p.kind === 'flag' && debugFlag(matchFlag(p.key))) out.push(`${a}: debug flag ${p.key} in content`);
    if ((p.kind === 'errand' || p.kind === 'errandItems') && !ERRANDS.some((e) => e.id === p.id)) miss('errand', p.id);
    if (p.kind === 'rematch' && !BOSS_IDS(p.id)) miss('guardian', p.id);
    if (p.kind === 'carriedSeed' && !SEED_ORDER.includes(p.id)) miss('seed', p.id);
    if (p.kind === 'item' && !ITEM_IDS.has(p.id)) miss('item', p.id);
    if (p.kind === 'quest' && !QUEST_IDS.has(p.id)) miss('quest', p.id);
    if (p.kind === 'ability' && !ABILITY_IDS.has(p.id)) miss('ability', p.id);
    if (p.kind === 'boss' && !BOSS_IDS(p.key)) miss('boss', p.key);
    if ((p.kind === 'realm' || p.kind === 'in') && !REALM_REGIONS[p.realm]) miss('realm', p.realm);
    if (p.kind === 'in' && p.region && REALM_REGIONS[p.realm] && !REALM_REGIONS[p.realm].includes(p.region)) miss('region', p.region);
  }
  return out;
}

/** the problems with one effect on a row (`where`: { src, kind: 'container' | 'tool' | 'collectible' | 'travel', shop })
 *  → [] when it parses, names known ids and is allowed on that row (the systems.md "Allowed on" column) */
function lintEffect(effect, where = {}) {
  const [p, err] = tryParse(parseEffect, effect);
  if (err) return [err];
  const out = [], bad = (why) => out.push(`${effect}: ${why}`);
  const flag = p.key !== undefined && (p.kind === 'set' || p.kind === 'inc' || p.kind === 'toggle') ? matchFlag(p.key) : null;
  const item = p.id !== undefined ? ITEM_IDS.get(p.id) : null;
  if (debugFlag(flag)) bad('debug flag ' + p.key + ' in content');
  switch (p.kind) {
    case 'set': if (!flag) bad('unknown flag ' + p.key); else if (p.n === 0 && !flag.rewritable) bad('would clear an earned flag'); break;
    case 'inc': if (!flag || flag.kind !== 'counter') bad('inc: is for counter flags only'); break;
    case 'toggle': if (!flag || flag.kind !== 'toggle') bad('toggle: is for toggle flags only'); break;
    case 'give': if (!item) bad('unknown item ' + p.id); else if (item.kind === 'view') bad('a view item mirrors a save field and is never given'); break;
    case 'take': if (!item || !['consumable', 'delivery'].includes(item.kind)) bad('take: is for consumable and delivery items only'); break;
    case 'gems': if (p.n < 0 && !where.shop) bad('gems are taken only by a shop'); break;
    case 'heart': if (where.kind !== 'container') bad('heart is for containers only'); break;
    case 'ability': if (!ABILITY_IDS.has(p.id)) bad('unknown ability ' + p.id); else if (where.kind !== 'tool') bad('abilities come from tools only'); break;
    case 'quest': if (!QUEST_IDS.has(p.id)) bad('unknown quest ' + p.id); else if (QUEST_IDS.get(p.id).adapter) bad('quest ' + p.id + ' is a read-only adapter'); break;
    case 'collect': if (where.kind !== 'collectible') bad('collect: is for the collectible\'s own pickup'); break;
    case 'travel': if (where.kind !== 'travel') bad('travel: is for travel anchors'); break;
    case 'journal': if (!friend(p.id) && !moteNote(p.id)) bad('unknown page ' + p.id); break;   // S-090, S-090b
  }
  return out;
}

/** every `set:` of a story flag must have exactly one source: [[effect, src]] → the problems */
function lintStorySources(rows) {
  const by = new Map(), out = [];
  for (const [effect, src] of rows) {
    const [p] = tryParse(parseEffect, effect);
    if (!p || p.kind !== 'set' || (matchFlag(p.key) || {}).kind !== 'story') continue;
    if (!by.has(p.key)) by.set(p.key, new Set());
    by.get(p.key).add(src);
  }
  for (const [k, srcs] of by) if (srcs.size > 1) out.push(`story flag ${k} is set from ${[...srcs].join(', ')}`);
  return out;
}

/** content lint rule 7f, the dialogue entries (S-032b) → problems, each `<id>: 7f <what>`: line ids exist, conditions
 *  parse with known atoms and ids, `set` effects pass lintEffect (registered flags, none debug), priority is inside
 *  PRI's range, vars name VARS providers, the frame is a FRAMES name, and a `once` entry's seen:<id> is a save FLAG_KEY
 *  the registry knows (≤ 48 characters) */
function lintDialogue(entries) {
  const out = [], ids = new Set(), lo = Math.min(...Object.values(PRI)), hi = Math.max(...Object.values(PRI));
  for (const e of entries) {
    const id = e && typeof e.id === 'string' ? e.id : JSON.stringify(e && e.id), bad = (what) => out.push(`${id}: 7f ${what}`);
    if (!e || typeof e.id !== 'string' || !e.id) { bad('no id'); continue; }
    if (ids.has(e.id)) bad('duplicate id');
    ids.add(e.id);
    if (typeof e.npc !== 'string' || !e.npc) bad('no npc');
    for (const x of lintCond(e.when ?? null)) bad('when ' + x);
    const sets = e.idle ? (Array.isArray(e.lines) ? e.lines : []) : [e.lines];
    if (!sets.length || !sets.every((L) => Array.isArray(L) && L.length)) bad(e.idle ? 'idle lines are a list of non-empty sets' : 'lines are a non-empty list');
    for (const L of sets) {
      if (!Array.isArray(L)) continue;
      for (const l of L) {
        const tid = typeof l === 'string' ? l : l && typeof l === 'object' ? l.t : undefined;
        if (typeof tid !== 'string') { bad('a line is a text id or { t, when }'); continue; }
        if (!has(tid)) bad('unknown text id ' + tid);
        if (l && typeof l === 'object') for (const x of lintCond(l.when ?? null)) bad(`line ${tid} when ${x}`);
      }
    }
    for (const x of [].concat(e.set ?? []).flatMap((f) => lintEffect(f))) bad('set ' + x);
    if (typeof e.priority !== 'number' || !(e.priority >= lo && e.priority <= hi)) bad(`priority ${e.priority} outside ${lo}-${hi}`);
    for (const v of e.vars ?? []) if (!Object.hasOwn(VARS, v)) bad('unknown var ' + v);
    if (e.frame !== undefined && !FRAMES.includes(e.frame)) bad('unknown frame ' + e.frame);
    if (e.prepend && e.append) bad('both prepend and append');
    if (e.once && !matchFlag(seenKey(e))) bad(`once: ${seenKey(e)} is not a registered save flag (≤ 48 characters)`);
  }
  return out;
}

// ---------------------------------------------------------------- the content on this branch
// Every condition and effect string the content tables carry outside dialogue, scenes and quests (those have their own
// lints): the activity tiers (S-158a), Wenna's stages and what a Talk with her sets (S-065), the friends' pages and the Tower's door (S-090). The lint itself is tested on
// planted rows below.
const CONTENT = {   // conditions: [cond, src]; effects: [effect, src, where]
  conditions: [...WENNA_STAGES.map((s) => [s.when, 'wenna ' + s.id]), ...FRIENDS.map((f) => [f.when, 'friend ' + f.id]), ...MOTE_NOTES.map((n) => [n.when ?? null, n.id])],
  effects: [...activityEffects(), ['inc:wennaLine', 'wenna'], ...WENNA_STAGES.flatMap((s) => s.lines.map((l) => ['set:' + wennaSeen(l), 'wenna ' + l])), ...TOWER_DOOR.set.map((e) => [e, 'the Tower door', {}]), ...MOTE_NOTES.flatMap((n) => noteEffects(n).map((e) => [e, n.id]))],
};

// The dialogue tables: js/content/dialogue/<realm>.js, each `export default [entries]` (systems.md#dialogue). home.js
// ships from S-033a (Shellby, Ribbit, Miso); 7f is also tested on planted entries below.
const DIALOGUE_DIR = new URL('../js/content/dialogue/', import.meta.url);
// S-033b: every home villager (NPCS) speaks from the home table: `talk: 'home'` and at least one `port` entry
function lintTalkers(npcs, entries) {
  const out = [];
  for (const n of npcs) {
    if (n.talk !== 'home') out.push(`${n.id}: talk is ${JSON.stringify(n.talk)}, not 'home'`);
    if (!entries.some((e) => e.npc === n.id && e.port === true)) out.push(`${n.id}: no port entry`);
  }
  return out;
}
// The charter rule "every villager has one memory line per shipped act" (story.md#memory-lines; S-033b checks act 1):
// one MEMORY-band prepend entry per villager and act that sets mem:<npc>:<act>, with Act I's two guards (before Wenna
// wakes, after a guardian is beaten) and the flag it sets keeping it to once
function lintMemoryLines(npcs, entries, acts) {
  const out = [], band = [PRI.MEMORY, Math.min(...Object.values(PRI).filter((p) => p > PRI.MEMORY))];
  for (const act of acts) for (const n of npcs) {
    const key = `mem:${n.id}:${act}`, mine = entries.filter((e) => e.npc === n.id && [].concat(e.set ?? []).includes('set:' + key));
    if (mine.length !== 1) { out.push(`${n.id}: ${mine.length} act ${act} memory lines, not 1`); continue; }
    const e = mine[0], when = [].concat(e.when ?? []);
    if (!e.prepend || e.append) out.push(`${e.id}: a memory line is a prepend entry`);
    if (!(e.priority >= band[0] && e.priority < band[1])) out.push(`${e.id}: priority ${e.priority} outside the MEMORY band`);
    if (!when.includes('!flag:' + key)) out.push(`${e.id}: when lacks !flag:${key}`);
    if (act === 1 && !when.includes('!flag:wennaAwake')) out.push(`${e.id}: when lacks !flag:wennaAwake (Act I)`);
    if (!Array.isArray(e.lines) || !e.lines.length) out.push(`${e.id}: no lines`);
  }
  return out;
}
const dialogueTables = async () => (existsSync(DIALOGUE_DIR) ? Promise.all(readdirSync(DIALOGUE_DIR).filter((f) => f.endsWith('.js')).sort()
  .map(async (f) => ({ file: 'js/content/dialogue/' + f, entries: (await import(new URL(f, DIALOGUE_DIR).href)).default }))) : []);

// The scene scripts (S-034): js/content/scenes/<realm>.js, each `export default [scenes]` (story.md#scene-format),
// registered by js/scenes.js at import.
const SCENE_DIR = new URL('../js/content/scenes/', import.meta.url);
const sceneTables = async () => Promise.all(readdirSync(SCENE_DIR).filter((f) => f.endsWith('.js')).sort()
  .map(async (f) => ({ file: 'js/content/scenes/' + f, scenes: (await import(new URL(f, SCENE_DIR).href)).default })));
/** the scene lint (systems.md#scenes, story.md#scene-format) → problems, each `<id>: <what>`: ids unique, a known start
 *  (an event: start names an EV), `when` and `after` pass the condition and effect lint, an auto scene's `when` has calm,
 *  replay: true unless the id is on NO_REPLAY, `shoo` only where the scene begins with a fade out, a title, every step one of the seven kinds with its fields known (shot
 *  presets, anchors or cast ids, text ids that exist, frames, fades, flag effects, emit names in SCENE_EVENT_NAMES) and
 *  at most MAX_RUN say steps in a row by one speaker (story rule 8) */
function lintScenes(scenes) {
  const out = [], ids = new Set();
  for (const s of scenes) {
    const id = s && typeof s.id === 'string' ? s.id : JSON.stringify(s && s.id), bad = (what) => out.push(`${id}: ${what}`);
    if (!s || typeof s.id !== 'string' || !s.id) { bad('no id'); continue; }
    if (ids.has(s.id)) bad('duplicate id');
    ids.add(s.id);
    const cast = s.cast || {}, anchorOk = (a) => typeof a === 'string' && (ANCHOR_RE.test(a) || Object.hasOwn(cast, a));
    if (typeof s.start !== 'string' || !START_RE.test(s.start)) bad('bad start ' + s.start);
    else if (s.start.startsWith('event:') && !EV[s.start.slice(6)]) bad('unknown event in start ' + s.start);
    // S-067: enter: is a place of the scene's own realm: an anchor, a room of its map, or the realm itself. What a chest gives, its scene gives whole
    else if (s.start.startsWith('enter:') && !/^enter:(w|room):/.test(s.start) && s.start !== 'enter:' + s.realm) bad('enter: names another realm than its own');
    if (s.chest !== undefined && !(s.start === 'event:CHEST_OPEN' && s.whole === true && s.chest.startsWith(s.realm + ':'))) bad('a chest\'s scene starts on CHEST_OPEN, is whole, and is in the chest\'s realm');
    for (const x of lintCond(s.when ?? null)) bad('when ' + x);
    for (const x of lintCond(s.seen ?? null)) bad('seen ' + x);
    if (s.start === 'auto' && !atoms(s.when).includes('calm')) bad('an auto scene\'s when lacks calm');
    if (s.replay !== true && !NO_REPLAY.includes(s.id)) bad('replay is not true and the id is not on NO_REPLAY');
    if (typeof s.title !== 'string' || !s.title) bad('no title');
    for (const x of [].concat(s.after ?? []).flatMap((e) => lintEffect(e))) bad('after ' + x);
    for (const [k, a] of Object.entries(cast)) if (!ANCHOR_RE.test(a)) bad(`cast ${k}: bad anchor ${a}`);
    if (s.endFace !== undefined && !anchorOk(s.endFace)) bad('bad endFace ' + s.endFace);
    if (!Array.isArray(s.steps) || !s.steps.length) { bad('no steps'); continue; }
    if (s.shoo !== undefined && (s.shoo !== true || s.steps[0].fade !== 'out')) bad('shoo is true, for a scene that begins with a fade out (the critters go in the dark)');
    let run = 0, who = null;
    s.steps.forEach((st, i) => {
      const k = stepKind(st), at = 'step ' + i;
      if (!k) { bad(at + ': not one of the seven step kinds'); run = 0; who = null; return; }
      // a say step's `wait` is its timeout ('confirm' or seconds), not a second step kind
      if (STEP_KINDS.filter((x) => st[x] !== undefined && !(k === 'say' && x === 'wait')).length > 1) bad(at + ': more than one step kind');
      if (k === 'say') {
        if (!has(st.t)) bad(`${at}: unknown text id ${st.t}`);
        if (st.say !== 'card' && !anchorOk(st.say)) bad(`${at}: unknown speaker ${st.say}`);
        if (st.frame !== undefined && !FRAMES.includes(st.frame)) bad(`${at}: unknown frame ${st.frame}`);
        if (st.wait !== undefined && st.wait !== 'confirm' && !(typeof st.wait === 'number' && st.wait >= 0)) bad(`${at}: a line waits for 'confirm' or seconds`);
        run = st.say === who ? run + 1 : 1;
        who = st.say;
        if (run > MAX_RUN) bad(`${at}: more than ${MAX_RUN} say steps in a row by ${st.say}`);
      } else { run = 0; who = null; }
      if (k === 'shot' && !SHOT_PRESETS.includes(st.shot)) bad(`${at}: unknown shot preset ${st.shot}`);
      if (k === 'emit' && !isSceneEvent(st.emit)) bad(`${at}: unknown event ${st.emit}`);
      if (st.emit === 'toast') for (const [when, t] of [[null, st.t], ...(st.tIf || [])]) { if (!has(t)) bad(`${at}: unknown text id ${t}`); for (const x of lintCond(when)) bad(`${at}: tIf ${x}`); }
      if (k === 'fade' && !FADES.includes(st.fade)) bad(`${at}: unknown fade ${st.fade}`);
      if (k === 'wait' && !(typeof st.wait === 'number' && st.wait >= 0)) bad(`${at}: wait is not seconds`);
      if (k === 'pose' && !anchorOk(st.pose)) bad(`${at}: unknown actor ${st.pose}`);
      if (k === 'flag') {
        const fx = stepEffects(st, { flags: {} });
        if (!fx.length) bad(`${at}: a flag step sets nothing`);
        for (const x of fx.flatMap((e) => lintEffect(e))) bad(`${at}: ${x}`);
      }
      for (const f of ['at', 'from', 'to', 'face', 'move']) if (st[f] !== undefined && !anchorOk(st[f])) bad(`${at}: bad anchor ${f}: ${st[f]}`);
    });
  }
  return out;
}

/** every effect from dialogue tables and scene scripts (both `flag` steps and `after`: a scene is one source, S-068b's sets its flag as the
 *  jetty appears and once more at its end), tagged with its source */
function storyEffects(entries, scenes) {
  return [
    ...entries.flatMap((e) => [].concat(e.set ?? []).map((f) => [f, 'dialogue ' + e.id])),
    ...scenes.flatMap((s) => [
      ...(s.steps || []).flatMap((st) => (stepKind(st) === 'flag' ? stepEffects(st, { flags: {} }).map((e) => [e, 'scene ' + s.id]) : [])),
      ...[].concat(s.after ?? []).map((e) => [e, 'scene ' + s.id]),
    ]),
  ];
}

// The quests (S-036): js/content/quests/<realm>.js, registered by js/quests.js at import.
const QUEST_DIR = new URL('../js/content/quests/', import.meta.url);
const questTables = async () => Promise.all(readdirSync(QUEST_DIR).filter((f) => f.endsWith('.js')).sort()
  .map(async (f) => ({ file: 'js/content/quests/' + f, quests: (await import(new URL(f, QUEST_DIR).href)).default })));
/** the line limits (charter.md#toasts): the objective line and the compass label, after vars are filled with '99' (15 since S-066:
 *  chapter 7's label is its title, "Under the Roots") */
const QUEST_LIMITS = { obj: 32, short: 15 };
const ADAPTER_RE = /^(act1|errand:([a-z0-9_-]+))$/;
/** the quest lint (systems.md#quests "Lint") → problems, each `<id>: <what>`: ids unique, n unique and in its kind's range,
 *  a known kind, a title id that exists; every step has an id (unique in the quest), a text and a two-part hint whose ids
 *  exist, and a `done`; obj ≤ 32 and short ≤ 15 characters with every {var} filled as '99'; `on` an EV key; vars VARS
 *  providers; start, done and doneWhen pass the condition lint; reward and set pass the effect lint (no take: of a tool or key
 *  item); a textIf entry (S-066) is [a condition, { text, obj, short }] under the same rules; an adapter is 'act1' or 'errand:<a shipped errand>', and its conditions read no quest: atom (stepOf would recurse).
 *  S-038b (systems.md#hints): a nudge names a place or a person, never a button sequence: no KEY_TOKENS token in hint[0]
 *  (the answer may carry one) */
/** S-091b: an entry of a step's `before` is linted like a step whose `done` is its `until`; it has an id of its own among the step's, and says how many minutes it takes (tools/hours.mjs) */
function lintQuests(quests) {
  const out = [], ids = new Set(), ns = new Map();
  const fill = (id) => text(id, Object.fromEntries(TEXT_VARS.map((v) => [v, '99'])));
  for (const q of quests) {
    const id = q && typeof q.id === 'string' ? q.id : JSON.stringify(q && q.id), bad = (what) => out.push(`${id}: ${what}`);
    if (!q || typeof q.id !== 'string' || !/^[a-z0-9_-]+$/.test(q.id)) { bad('bad id'); continue; }
    if (ids.has(q.id)) bad('duplicate id');
    ids.add(q.id);
    if (!QUEST_KINDS.includes(q.kind)) bad('unknown kind ' + q.kind);
    const range = N_RANGE[q.kind];
    if (!Number.isInteger(q.n) || (range && (q.n < range[0] || q.n > range[1]))) bad(`n ${q.n} outside ${q.kind} ${range ? range.join('-') : ''}`);
    else if (ns.has(q.n)) bad(`n ${q.n} also used by ${ns.get(q.n)}`);
    else ns.set(q.n, q.id);
    if (!has(q.title || `qt.${q.id}.title`)) bad('unknown title id ' + (q.title || `qt.${q.id}.title`));
    const adapter = q.adapter ?? null, am = adapter === null ? null : ADAPTER_RE.exec(String(adapter));
    if (adapter !== null && !am) bad('unknown adapter ' + adapter);
    if (am && am[2] && !ERRANDS.some((e) => e.id === am[2])) bad('adapter names an unknown errand ' + am[2]);
    const conds = [['start', q.start ?? null]];
    for (const x of lintCond(q.start ?? null)) bad('start ' + x);
    for (const x of lintCond(q.doneWhen ?? null)) bad('doneWhen ' + x);
    for (const x of [...[].concat(q.reward ?? []), ...[].concat(q.set ?? [])].flatMap((e) => lintEffect(e))) bad('effect ' + x);
    if (!Array.isArray(q.steps) || !q.steps.length) { bad('no steps'); continue; }
    const sids = new Set();
    const lintStep = (st, i, own = '') => {
      const at = own + 'step ' + (st && st.id ? st.id : i);
      if (!st || typeof st.id !== 'string' || !st.id) bad(`step ${i}: no id`);
      else if (sids.has(st.id)) bad(at + ': duplicate step id');
      else sids.add(st.id);
      if (!st) return;
      if (typeof st.text !== 'string' || !has(st.text)) bad(`${at}: unknown text id ${st.text}`);
      if (st.done === undefined) bad(at + ': no done');
      conds.push([at + ' done', st.done ?? null]);
      for (const x of lintCond(st.done ?? null)) bad(`${at}: done ${x}`);
      const checkHint = (h, where) => {
        if (!Array.isArray(h) || h.length !== 2) { bad(where + ': the hint is [nudge, answer]'); return; }
        for (const x of h) if (!has(x)) bad(`${where}: unknown hint id ${x}`);
        if (has(h[0])) for (const m of text(h[0]).matchAll(/\{([A-Za-z]+)\}/g)) if (KEY_TOKENS.includes(m[1])) bad(`${where}: the nudge ${h[0]} names a key {${m[1]}}`);
      };
      checkHint(st.hint, at);
      for (const b of st.hintIf ?? []) {
        if (!Array.isArray(b) || b.length !== 2) { bad(at + ': hintIf entry is [cond, [nudge, answer]]'); continue; }
        conds.push([at + ' hintIf', b[0] ?? null]);
        for (const x of lintCond(b[0] ?? null)) bad(`${at}: hintIf ${x}`);
        checkHint(b[1], at + ' hintIf');
      }
      const words = [[st, '']];
      for (const b of st.textIf ?? []) {
        if (!Array.isArray(b) || b.length !== 2 || !b[1] || typeof b[1].text !== 'string') { bad(at + ': textIf entry is [cond, { text, obj, short }]'); continue; }
        conds.push([at + ' textIf', b[0] ?? null]);
        for (const x of lintCond(b[0] ?? null)) bad(`${at}: textIf ${x}`);
        if (!has(b[1].text)) bad(`${at}: textIf: unknown text id ${b[1].text}`);
        if (st.obj && !b[1].obj) bad(at + ': textIf has no obj, and the step\'s own would say something else');
        words.push([b[1], 'textIf ']);
      }
      for (const [w, of] of words) for (const k of ['obj', 'short']) {
        if (w[k] === undefined) continue;
        if (!has(w[k])) { bad(`${at}: unknown ${of}${k} id ${w[k]}`); continue; }
        const len = fill(w[k]).length;
        if (len > QUEST_LIMITS[k]) bad(`${at}: ${of}${k} is ${len} characters, over ${QUEST_LIMITS[k]}`);
      }
      if (st.on !== undefined && !Object.hasOwn(EV, st.on)) bad(`${at}: on names no EV key ${st.on}`);
      for (const v of st.vars ?? []) if (!Object.hasOwn(DIALOGUE_VARS, v) || !VAR_TOKENS[v]) bad(`${at}: unknown var ${v}`);
      if (own) return;
      for (const [k, b] of (st.before ?? []).entries()) {
        if (b && (!(b.minutes > 0) || b.done !== undefined || b.on !== undefined || b.before !== undefined)) bad(`${at}: before ${b.id}: it has minutes, and no done, on or before of its own`);
        lintStep(b && { ...b, id: b.id && `${st.id}/${b.id}`, done: b.until }, k, 'before ');
      }
    };
    q.steps.forEach((st, i) => lintStep(st, i));
    if (adapter !== null) for (const [where, c] of conds) if (atoms(c).some((a) => /^!?quest:/.test(a))) bad(`${where}: an adapter reads no quest: atom`);
  }
  return out;
}

// ---------------------------------------------------------------- portals (S-026, systems.md#portals)
// The realm ids systems.md#realm-registry fixes (its registry table and the group table under it), pasted as data, plus
// `lighthouse` (reconciliation R28, steps/M09-M12.md: the lighthouse interior is missing from that table and gets the
// bare id). A portal may lead to one before its realm is in REALMS: it stays hidden until then
const PLANNED_REALMS = new Set([
  'home', 'duskwick', 'pinewhistle', 'archwater', 'threemills', 'rootdeep', 'glassway', 'kettle', 'saltglass', 'driftholm',
  'starmeadow', 'crown', 'remembered', 'moonmere', 'night', 'margins',
  'under_roots', 'whistlehollow', 'undertow_grotto', 'granary_vaults', 'lamplighters_tower', 'rootdeep_heart', 'sunken_bell',
  'kettles_belly', 'buried_academy', 'spiral_stair', 'ladder',
  'snowglobe', 'undercap', 'merry_mabel', 'hundred_lamps',
  ...[['home', 2], ['duskwick', 2], ['pinewhistle', 3], ['archwater', 3], ['threemills', 3], ['rootdeep', 3], ['glassway', 2], ['kettle', 2], ['saltglass', 3], ['driftholm', 1]]
    .flatMap(([land, n]) => Array.from({ length: n }, (_, i) => `hollow_${land}_${i + 1}`)),
  ...['grumble', 'pinch', 'frostbun', 'rollo', 'mossmantle', 'gloop', 'honksworth', 'wickwork', 'lumbra', 'fumarole'].map((b) => 'dream_' + b),
  'nook', 'cottage_dormy', 'cottage_nell', 'cottage_hazel', 'cottage_mochi', 'cottage_thistledown', 'puddles_grotto', 'miso_back',
  'hoot_study', 'storm_cave', 'bell_hollow',
  'wick_library', 'raft_cabins', 'burrowbottom_homes', 'scoria_forge', 'academy_library',
  'lighthouse', 'cloudbell',
]);
// the side stories side-content.md plans (ss-01..ss-53): a portal may wait on one before its quest is registered.
// home:miso_back waits on quest:ss-03, which S-134 registers in QUEST_IDS; once every planned id is registered this
// allowance is no longer used
const PLANNED_QUESTS = new Set(Array.from({ length: 53 }, (_, i) => 'ss-' + String(i + 1).padStart(2, '0')));
const PORTAL_HOW = ['use', 'walk', 'climb', 'sail', 'touch'];
/** the problems with one portal record or HOME_PORTALS row → [] when its needs and locked.needs parse with known ids (a
 *  planned side-story quest allowed), its realm is in REALMS or planned, and its how is known. One that sails (S-068b) names no
 *  realm: it opens the chart */
function lintPortal(p) {
  const out = [];
  for (const [what, c] of [['needs', p.needs], ['locked.needs', p.locked ? p.locked.needs : null]]) {
    for (const e of lintCond(c)) {
      const m = /: unknown quest (\S+)$/.exec(e);
      if (!m || !PLANNED_QUESTS.has(m[1])) out.push(`${p.id} ${what}: ${e}`);
    }
  }
  if (p.locked && typeof p.locked.say !== 'string') out.push(`${p.id}: locked without a say line`);
  if (p.how === 'sail') { if (p.to) out.push(`${p.id}: it sails, and names a realm`); return out; }
  const realm = p.to && p.to.realm;
  if (!Object.hasOwn(REALMS, realm) && !PLANNED_REALMS.has(realm)) out.push(`${p.id}: unknown realm ${realm}`);
  if (!p.to || typeof p.to.spawn !== 'string') out.push(`${p.id}: no destination spawn`);
  if (p.how && !PORTAL_HOW.includes(p.how)) out.push(`${p.id}: unknown how ${p.how}`);
  return out;
}
/** every portal the game has: home's table and each other realm's generated records */
/** S-041: the spawn tables' enemy ids → problems: a debug test species (test_*) in a content table, or an id ENEMY lacks.
 *  ENEMY entries with realm 'debug' (js/ai/test-species.js, installed only under ?debug=1) are not content: the lint
 *  skips them, so naming one is an unknown id too. S-042: a species of a placed archetype (a turret, a mimic: maps place
 *  them, js/data.js PLACED_ARCHETYPES) is never rolled, so a spawn table may not name one */
function lintEnemyTables(tables, enemy = ENEMY) {
  const out = [];
  for (const { src, enemies } of tables) for (const [id] of enemies || []) {
    if (/^test_/.test(id)) out.push(`${src}: debug test species ${id} in content`);
    else if (!Object.hasOwn(enemy, id) || enemy[id].realm === 'debug') out.push(`${src}: unknown enemy ${id}`);
    else if (PLACED_ARCHETYPES.has(enemy[id].archetype)) out.push(`${src}: ${id} is placed (${enemy[id].archetype}), never rolled`);
  }
  return out;
}
/** every region spawn table: home's REGIONS and each realm's own */
const enemyTables = () => [
  ...Object.entries(DARK_SPAWNS).map(([id, d]) => ({ src: id + ':dark', enemies: d.enemies })),   // S-058
  ...REGIONS.map((r) => ({ src: 'home:' + r.id, enemies: r.enemies })),
  ...Object.keys(REALMS).filter((id) => id !== 'home').flatMap((id) => generateRealm(id).regions.map((r) => ({ src: id + ':' + r.id, enemies: r.enemies }))),
];

const allPortals = () => [...HOME_PORTALS, ROOT_DOOR, JETTY_PORTAL, ...Object.keys(REALMS).filter((id) => id !== 'home').flatMap((id) => generateRealm(id).portals)];

// The gentle-words lint (charter.md#gentle-words, its "lint fails on" column; S-058): whole words, any case
const HARSH = ['kill', 'killed', 'die', 'died', 'dies', 'dead', 'death', 'slay', 'slain', 'murder', 'game over', 'knocked out', 'defeated', 'crushed', 'dying', 'wounded', 'wound',
  'injured', 'blood', 'bleed', 'poison', 'poisoned', 'perished', 'passed away', 'grave', 'funeral', 'corpse', 'skeleton', 'devour', 'devoured', 'drain', 'drained', 'evil', 'curse',
  'cursed', 'corrupt', 'corrupted', 'corruption', 'possessed', 'haunted', 'ghost', 'ghosts', 'spirit of', 'doom', 'demon', 'burn', 'burned', 'burnt', 'scorched', 'stab', 'stabbed',
  'slash', 'failed', 'you lose'];
const HARSH_RE = new RegExp(`\\b(${HARSH.join('|')})\\b`, 'i');
/** [[text, src]] → `<src>: <word>` for each text that uses one of them */
const lintGentle = (rows) => rows.flatMap(([s, src]) => { const m = HARSH_RE.exec(String(s)); return m ? [`${src}: ${m[1].toLowerCase()}`] : []; });
/** what a player reads that is not in a text table: the names of creatures, bosses, realms, regions and rooms */
const nameRows = () => [
  ...Object.entries(ENEMY).filter(([, e]) => e.realm !== 'debug').map(([id, e]) => [e.name, 'ENEMY.' + id]),
  ...Object.entries(BOSSES).flatMap(([id, d]) => [[d.name, 'boss ' + id], [d.title || '', 'boss ' + id]]),
  ...REGIONS.flatMap((r) => [[r.name, 'home:' + r.id], [r.sub, 'home:' + r.id]]),
  ...Object.keys(REALMS).filter((id) => id !== 'home').flatMap((id) => [[REALMS[id].name || '', id], ...generateRealm(id).regions.map((r) => [r.name + ' / ' + (r.sub || ''), id + ':' + r.id])]),
];

describe('the content lint on today\'s content', () => {
  test('gentle words: no text and no name uses a word of the charter\'s "lint fails on" column', () => {
    const rows = [...Object.entries(allText()).map(([id, s]) => [s, id]), ...nameRows()];
    expect(rows.length).toBeGreaterThan(300);
    expect(lintGentle(rows)).toEqual([]);
    expect(rows.filter(([s]) => /dimling/i.test(s)).length).toBeGreaterThanOrEqual(2);
    expect(rows.filter(([s]) => /dimling/i.test(s) && /spirit|spook/i.test(s))).toEqual([]);
  });
  test('S-026: every portal\'s needs and locked.needs parse with known ids, and every to.realm is in REALMS or planned', () => {
    const P = allPortals();
    expect(P.length).toBeGreaterThanOrEqual(10);
    expect(P.flatMap(lintPortal)).toEqual([]);
    expect(new Set(P.map((p) => p.id)).size).toBe(P.length);   // no portal id twice
    for (const id of Object.keys(REALMS)) expect({ id, planned: PLANNED_REALMS.has(id) || !!REALMS[id].debug }).toEqual({ id, planned: true });
  });
  test('S-041: no spawn table names a debug test species (test_*) or an unknown enemy; ENEMY ships no debug entry', () => {
    const T = enemyTables();
    expect(T.length).toBeGreaterThanOrEqual(REGIONS.length + 1);
    expect(lintEnemyTables(T)).toEqual([]);
    expect(Object.keys(ENEMY).filter((id) => /^test_/.test(id) || ENEMY[id].realm === 'debug')).toEqual([]);
  });
  test('every condition parses and names known flags, items, quests, abilities, bosses and realms', () => {
    expect(CONTENT.conditions.flatMap(([c, src]) => lintCond(c).map((e) => `${src}: ${e}`))).toEqual([]);
  });
  test('every effect parses, names known ids, is allowed on its row, and a story flag is set from one place only', async () => {
    expect(CONTENT.effects.flatMap(([e, src, where]) => lintEffect(e, where).map((x) => `${src}: ${x}`))).toEqual([]);
    const entries = (await dialogueTables()).flatMap((x) => x.entries);
    const scenes = (await sceneTables()).flatMap((x) => x.scenes);
    expect(lintStorySources([...CONTENT.effects, ...storyEffects(entries, scenes)])).toEqual([]);
  });
  test('7f: every dialogue table entry passes the dialogue rule', async () => {
    const tables = await dialogueTables();
    expect(tables.map((x) => x.file)).toContain('js/content/dialogue/home.js');
    for (const { file, entries } of tables) expect({ file, array: Array.isArray(entries) }).toEqual({ file, array: true });
    expect(lintDialogue(tables.flatMap((x) => x.entries))).toEqual([]);
  });
  test('S-033b: every home NPC in NPCS has talk: \'home\' and at least one port entry', async () => {
    const entries = (await dialogueTables()).flatMap((x) => x.entries);
    expect(NPCS.length).toBe(6);
    expect(lintTalkers(NPCS, entries)).toEqual([]);
  });
  test('S-034: every scene script passes the scene lint, and every table in js/content/scenes is registered', async () => {
    const tables = await sceneTables();
    expect(tables.map((x) => x.file)).toContain('js/content/scenes/home.js');
    // and the handovers that registerBoss builds from a def's three lines (js/boss/defs.js; Sir Rollo's), loaded here so
    // the answer is the same whichever test files ran before
    const before = ['window', 'location'].map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);   // js/core.js reads both
    if (!globalThis.location) globalThis.location = { search: '' };
    if (!globalThis.window) globalThis.window = {};
    const { BOSS_DEFS } = await import('../js/boss/defs.js'), { handoverScene } = await import('../js/boss/rules.js');
    for (const [n, d] of before) { if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n]; }
    const built = Object.values(BOSS_DEFS).filter((d) => d.handover && d.handover.lines && !d.handover.scene).map(handoverScene);
    expect(built.map((s) => s.id)).toContain('handover-rollo');
    const scenes = [...tables.flatMap((x) => x.scenes), ...built];
    expect(lintScenes(scenes)).toEqual([]);
    expect(scenes.map((s) => s.id).sort()).toEqual(allScenes().map((s) => s.id).sort());
  });
  test('S-034: the handovers and the Catchers\' Talk say their js/data.js text word for word through t()', () => {
    for (const id of SEED_ORDER) {
      for (const l of [...HANDOVER[id], ...CATCHER_TALK[id].placed, ...CATCHER_TALK[id].before]) expect({ id: l.t, text: text(l.t) }).toEqual({ id: l.t, text: l.text });
      const say = allScenes().find((s) => s.id === 'handover-' + id).steps.filter((s) => s.say).map((s) => s.t);
      expect(say).toEqual(HANDOVER[id].map((l) => l.t));
    }
  });
  test('S-036: every quest passes the quest lint, and every table in js/content/quests is registered', async () => {
    const tables = await questTables();
    expect(tables.map((x) => x.file)).toEqual(['js/content/quests/duskwick.js', 'js/content/quests/home.js']);
    const quests = tables.flatMap((x) => x.quests);
    expect(lintQuests(quests)).toEqual([]);
    expect(quests.map((q) => q.id).sort()).toEqual(Object.keys(QUESTS).sort());
    for (const q of quests) expect(QUEST_IDS.get(q.id)).toEqual({ steps: q.steps.length, adapter: !!q.adapter });
  });
  test('charter: every villager has one memory line per shipped act (act 1)', async () => {
    const entries = (await dialogueTables()).flatMap((x) => x.entries);
    expect(Object.keys(MEMORY_LINES)).toEqual(['1']);   // the shipped acts: Act I (S-012); S-170, S-260, S-291 add the rest
    expect(lintMemoryLines(NPCS, entries, [1])).toEqual([]);
  });
});

describe('the lint catches a planted typo (one brief case per lint function)', () => {
  // each case: [lint, what it says about one planted row, what it must say]
  test('the world: enemy tables, portals, talkers, memory lines, scenes, handovers and quests', () => {
    const npcs = [{ id: 'a', talk: 'home' }, { id: 'b' }];
    const mem = (npc, p) => ({ id: `t.${npc}.mem1`, npc, prepend: true, port: true, priority: 30, when: ['!flag:wennaAwake', `!flag:mem:${npc}:1`], set: [`set:mem:${npc}:1`], lines: ['x'], ...p });
    const say = { say: 'hoot', t: 'home.npc.hoot.star.1' };
    const scene = { id: 't.five', realm: 'home', title: 'Five', start: 'call', when: null, cast: { hoot: 'npc:hoot' }, replay: true, steps: [say, say, say, say, say] };
    const step = (p) => ({ id: 'a', text: 'qt.mq-act1.talk', obj: 'qt.mq-act1.talk.obj', done: 'introDone', hint: ['ht.mq-act1.talk.n', 'ht.mq-act1.talk.a'], ...p });
    const quest = { id: 'mq-test', n: 50, kind: 'quest', title: 'qt.nope', start: 'flag:nope:x', steps: [step(), step({ id: 'b', on: 'TALK_END', textIf: [['flag:nope:y', { text: 'qt.no', obj: 'ht.mq-act1.dusk.a' }], ['ending', { text: 'qt.mq-act1.dusk' }]] })], reward: ['take:lantern'] };
    const dummy = { id: 'test:dummy', realm: 'sandbox', name: 'Test Dummy', handover: { lines: ['home.handover.woods.1', 'home.handover.woods.2', 'home.handover.woods.3'], reward: { item: 'lantern' }, title: 'A Dummy Sits' } };
    const cases = [
      ['lintEnemyTables', () => lintEnemyTables([{ src: 'x:r', enemies: [['test_kiter', 2], ['slimy', 1], ['nut_turret', 1]] }], { ...ENEMY, nut_turret: { realm: 'x', archetype: 'turret' } }),
        ['x:r: debug test species test_kiter in content', 'x:r: unknown enemy slimy', 'x:r: nut_turret is placed (turret), never rolled']],
      ['lintPortal', () => lintPortal({ id: 'x:p', how: 'jump', needs: 'flag:lanternGott', locked: null, to: { realm: 'puddle_grotto', spawn: 'entry' } }),
        ['x:p needs: flag:lanternGott: unknown flag lanternGott', 'x:p: unknown realm puddle_grotto', 'x:p: unknown how jump']],
      ['lintTalkers', () => lintTalkers(npcs, [mem('a')]), ["b: talk is undefined, not 'home'", 'b: no port entry']],
      ['lintMemoryLines', () => lintMemoryLines(npcs.slice(0, 1), [mem('a', { priority: 40, prepend: false, when: null })], [1]), [
        't.a.mem1: a memory line is a prepend entry', 't.a.mem1: priority 40 outside the MEMORY band', 't.a.mem1: when lacks !flag:mem:a:1', 't.a.mem1: when lacks !flag:wennaAwake (Act I)']],
      ['lintScenes', () => lintScenes([scene, { ...scene, id: 't.shoo', shoo: true, steps: [say] },
        { ...scene, id: 't.enter', start: 'enter:nook', steps: [{ emit: 'toast', t: 'ui.nope', tIf: [['flag:nope:t', 'ui.nope2']] }] }, { ...scene, id: 't.chest', start: 'event:CHEST_OPEN', chest: 'home:c1', steps: [say] }]), ['t.five: step 4: more than 4 say steps in a row by hoot', 't.shoo: shoo is true, for a scene that begins with a fade out (the critters go in the dark)',
        't.enter: enter: names another realm than its own', 't.enter: step 0: unknown text id ui.nope', 't.enter: step 0: unknown text id ui.nope2', 't.enter: step 0: tIf flag:nope:t: unknown flag nope:t',
        't.chest: a chest\'s scene starts on CHEST_OPEN, is whole, and is in the chest\'s realm']],
      ['handoverScene', () => lintScenes([handoverScene(dummy)]), ['handover-dummy: when boss:test:dummy: unknown boss test:dummy']],
      ['lintQuests (before)', () => lintQuests([{ id: 'mq-set', n: 51, kind: 'main', title: 'qt.mq-act1.title', start: null, steps: [step({ id: 's', before: [{ id: 'b', until: 'flag:nope:z', text: 'qt.no', obj: 'ht.mq-act1.dusk.a', hint: ['qt.mq-act1.dusk'], done: null }] })] }])
        .map((x) => x.replace(/ is \d+ characters.*/, ' is long')), ['mq-set: step s: before b: it has minutes, and no done, on or before of its own', 'mq-set: before step s/b: unknown text id qt.no', 'mq-set: before step s/b: done flag:nope:z: unknown flag nope:z', 'mq-set: before step s/b: the hint is [nudge, answer]', 'mq-set: before step s/b: obj is long']],
      ['lintQuests', () => lintQuests([quest]), ['mq-test: unknown kind quest', 'mq-test: unknown title id qt.nope', 'mq-test: start flag:nope:x: unknown flag nope:x', 'mq-test: effect take:lantern: take: is for consumable and delivery items only',
        'mq-test: step b: textIf flag:nope:y: unknown flag nope:y', 'mq-test: step b: textIf: unknown text id qt.no', 'mq-test: step b: textIf has no obj, and the step\'s own would say something else', 'mq-test: step b: textIf obj is 77 characters, over 32']],
    ];
    for (const [name, run, want] of cases) expect([name, run()]).toEqual([name, want]);
  });
  test('gentle words: whole words only, any case', () => {
    expect(lintGentle([['A Ghost!', 'a'], ['Ghostly soldiers diet and burnish', 'b'], ['You LOSE', 'c'], ['It poofed', 'd']])).toEqual(['a: ghost', 'c: you lose']);
  });
  test('the rules: conditions, effects, dialogue entries and story flags', () => {
    const ok = { id: 'home.hoot.ok', npc: 'hoot', when: ['boss:woods', '!flag:moteNamed'], lines: ['ui.test.dialogue'], vars: ['seedsLeft'], frame: 'default', set: ['set:met:hoot'], once: true, prepend: true, priority: PRI.COUNT, port: false };
    const cases = [
      ['lintCond', () => lintCond(['flag:wenaAwake', 'rematch:grumble', 'flag:test:dlg', 'errand:clovr=1']), [
        'flag:wenaAwake: unknown flag wenaAwake', 'rematch:grumble: unknown guardian grumble', 'flag:test:dlg: debug flag test:dlg in content', 'errand:clovr=1: unknown errand clovr']],
      ['lintEffect', () => ['set:wenaAwake', 'gems:-80', 'heart', 'give:potion', 'take:lantern'].flatMap((e) => lintEffect(e)), [
        'set:wenaAwake: unknown flag wenaAwake', 'gems:-80: gems are taken only by a shop', 'heart: heart is for containers only',
        'give:potion: a view item mirrors a save field and is never given', 'take:lantern: take: is for consumable and delivery items only']],
      // S-071: a collectible's kind and key are held to the save's own maps (js/save.js COLLECT)
      ['lintCond', () => lintCond(['collect:acorn>=50', 'collect:acrn>=50']), ['cond: unknown atom collect:acrn>=50']],
      ['lintEffect', () => ['collect:log:duskwick:1', 'collect:log:duskwick:31', 'collect:acrn:home:a1', 'collect:hollow:archwater:1'].flatMap((e) => lintEffect(e, { kind: 'collectible' })), [
        'cond: unknown effect collect:log:duskwick:31', 'cond: unknown effect collect:acrn:home:a1', 'cond: unknown effect collect:hollow:archwater:1']],
      ['lintEffect', () => lintEffect('collect:log:duskwick:1'), ["collect:log:duskwick:1: collect: is for the collectible's own pickup"]],
      ['lintDialogue', () => lintDialogue([{ ...ok, id: 'a.pri', priority: 120 }]), ['a.pri: 7f priority 120 outside 10-100']],
      ['lintStorySources', () => lintStorySources([['set:wennaAwake', 'scene i6'], ['set:wennaAwake', 'quest ch7']]), ['story flag wennaAwake is set from scene i6, quest ch7']],
    ];
    for (const [name, run, want] of cases) expect([name, run()]).toEqual([name, want]);
  });
});

// ---------------------------------------------------------------- the flag registry against the code and the saves
test('the registry: every entry is well formed, no key is registered twice, and matchFlag finds the shipped flags', () => {
  const KINDS = ['story', 'family', 'seen', 'counter', 'toggle', 'choice', 'debug'];
  for (const f of FLAGS) {
    expect({ f, ok: (typeof f.key === 'string') !== (typeof f.pattern === 'string') && KINDS.includes(f.kind) && !!f.setBy && !!f.doc }).toEqual({ f, ok: true });
  }
  const keys = FLAGS.filter((f) => f.key).map((f) => f.key), patterns = FLAGS.filter((f) => f.pattern).map((f) => f.pattern);
  expect(keys.length).toBe(new Set(keys).size);           // no story (or other) key twice
  expect(patterns.length).toBe(new Set(patterns).size);
  for (const k of ['bloom', 'calm:woods', 'handover:shores', 'inst:3', 'mem:hoot:1', 'gate:home:thorn-meadow', 'nellHome', 'debug:x', 'seen:hoot.star', 'clock.day',
    'mem:12', 'letter:1', 'letter.3', 'beacon:duskwick', 'stone:saltglass', 'met:granny_wick', 'scene:I.6', 'tide:archwater', 'mapMarker.z']) {
    expect({ k, entry: !!matchFlag(k) }).toEqual({ k, entry: true });
  }
  for (const k of ['ins:1', 'inst:4', 'mem:13', 'memory:12', 'gate:thorn', 'wenaAwake', 'beacon:nowhere', '', 'seen:', 'calm:', 'seen:' + 'a'.repeat(44), 'met:a b']) expect({ k, entry: matchFlag(k) }).toEqual({ k, entry: null });
  expect(matchFlag('seen:' + 'a'.repeat(43)).kind).toBe('seen');   // 48 characters: the save's FLAG_KEY limit
  expect(matchFlag('beacon:archwater').kind).toBe('story');
  expect(matchFlag('calm:peaks').kind).toBe('choice');
});

// Every flag key the code names. The grep is the spec's regex over js/**, minus js/toon.js (its `flags.*` are shader
// define options, not save flags), method calls (`G.debug.flags.set(...)`) and module paths (`./content/flags.js`);
// comments are skipped. Keys built
// from a prefix (`F['calm:' + id]`) must use a prefix listed here, and the keyed tables are checked by their keys.
const ALLOWED_DYNAMIC = ['calm:', 'handover:', 'mem:', 'gate:', 'inst:', 'nap:'];   // nap:<key>: data.js rematch.napOnLeave (S-045)
const jsFiles = (dir) => readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true })
  .flatMap((d) => (d.isDirectory() ? jsFiles(`${dir}/${d.name}`) : d.name.endsWith('.js') ? [`${dir}/${d.name}`] : []));
const source = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

test('every literal flag key the code reads or writes is registered; dynamic keys use an allowed prefix', () => {
  const found = [], prefixes = [];
  for (const f of jsFiles('js').filter((f) => f !== 'js/toon.js')) {
    const src = source(f);
    for (const m of src.matchAll(/(?<!\/)(?:flags\[['"]([^'"]+)['"]\]|flags\.([A-Za-z_]\w*)\b(?!\s*\())/g)) found.push([f, m[1] || m[2]]);
    for (const m of src.matchAll(/\b(?:flags|F)\[['"]([^'"]+)['"]\s*\+/g)) prefixes.push([f, m[1]]);
  }
  expect(found.length).toBeGreaterThan(10);
  expect(found.filter(([, k]) => !matchFlag(k))).toEqual([]);
  expect(prefixes.map(([, p]) => p)).toContain('calm:');
  expect(prefixes.filter(([, p]) => !ALLOWED_DYNAMIC.includes(p))).toEqual([]);
  for (const p of ALLOWED_DYNAMIC) expect({ p, entry: !!matchFlag(p + (p === 'gate:' ? 'home:x' : p === 'mem:' ? 'x:1' : p === 'inst:' ? '1' : 'x')) }).toEqual({ p, entry: true });
});

test('every keyed table\'s flag key is registered (INSTALMENTS, HOOT_STAR, the gates, memory lines, the day counter)', () => {
  const keys = [...INSTALMENTS.map((e) => e.key), HOOT_STAR.key, ...THORNS.map((t) => gateFlag(t.id)), DAY_FLAG,
    ...Object.entries(MEMORY_LINES).flatMap(([n, byNpc]) => Object.keys(byNpc).map((npc) => `mem:${npc}:${n}`)),
    ...SEED_ORDER.flatMap((id) => ['calm:' + id, 'handover:' + id])];
  expect(keys.filter((k) => !matchFlag(k))).toEqual([]);
});

test('every flag in tests/fixtures/saves/*.json is registered, as saved and after loading', () => {
  const dir = new URL('./fixtures/saves/', import.meta.url), files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  expect(files.length).toBeGreaterThan(0);
  for (const f of files) {
    const raw = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
    for (const k of [...Object.keys(raw.flags || {}), ...Object.keys(loadSave(raw, CFG.seed).flags)]) expect({ f, k, entry: !!matchFlag(k) }).toEqual({ f, k, entry: true });
  }
});

// ---------------------------------------------------------------- text

// The saves NPCS lines(S) is read in: every branch of the shipped M01-M02 dialogue
function talkStates() {
  const base = freshState(CFG.seed), out = [];
  const st = (p) => out.push({ ...base, ...p, flags: { ...(p.flags || {}) } });
  const seeds = (w, p, s) => ({ woods: w, peaks: p, shores: s });
  const all = { woods: true, peaks: true, shores: true };
  st({});
  for (const [w, p, s] of [[1, 0, 0], [2, 0, 0], [2, 1, 0], [2, 2, 0], [2, 2, 1], [1, 1, 1]]) st({ seeds: seeds(w, p, s), bosses: { woods: w > 0, peaks: p > 0, shores: s > 0 } });
  for (const st2 of [0, 1, 2]) for (const n of [0, 2, 5]) st({ bosses: { shores: true }, errands: { clover: st2 }, shells: Object.fromEntries([1, 2, 3, 4, 5].slice(0, n).map((i) => ['shell' + i, true])) });
  for (const st2 of [0, 1, 2]) for (const n of [0, 1, 3, 4]) st({ ending: true, seeds: seeds(2, 2, 2), bosses: all, errands: { ribbit: st2, clover: 2 }, shells: Object.fromEntries([1, 2, 3, 4].slice(0, n).map((i) => ['lantern' + i, true])) });
  st({ ending: true, seeds: seeds(2, 2, 2), bosses: all, rematches: all, errands: { clover: 2 } });
  st({ swordLevel: 2, shopHeart: true, bosses: { woods: true } });
  st({ swordLevel: 2, shopHeart: true, bosses: all, plushies: { woods: true } });
  st({ swordLevel: 2, shopHeart: true, bosses: all, plushies: all });
  st({ swordLevel: 2, shopHeart: true, bosses: { woods: true }, plushies: { woods: true } });
  st({ chests: { hc_meadow: true, hc_shores: true, hc_peaks: true, hc_woods: true }, secrets: Object.fromEntries(SECRETS.map((s) => [s.id, true])), seeds: seeds(2, 0, 0) });
  return out;
}

/** every shipped M01-M02 line → [text, speaker id or null, where] */
function allLines() {
  const out = [], add = (who, where, texts) => { for (const t of texts) out.push([t, who, where]); };
  for (const n of NPCS) {
    if (n.intro) add(n.id, `NPCS.${n.id}.intro`, introLines(n));
    add(n.id, `NPCS.${n.id}.lines`, new Set(talkStates().flatMap((S) => n.lines(S))));
  }
  for (const id of SEED_ORDER) add(id, `HANDOVER/CATCHER_TALK.${id}`, [...HANDOVER[id], ...CATCHER_TALK[id].placed, ...CATCHER_TALK[id].before].map((l) => l.text));
  add('shellby', 'INSTALMENTS', INSTALMENTS.flatMap((e) => [e.text, e.bloomText].filter(Boolean)));
  add('hoot', 'HOOT_STAR', [HOOT_STAR.text]);
  add('miso', 'MISO_THORN', [MISO_THORN.text]);
  for (const [n, byNpc] of Object.entries(MEMORY_LINES)) for (const [npc, rows] of Object.entries(byNpc)) add(npc, `MEMORY_LINES.${n}.${npc}`, rows.map((r) => r.text));
  add(null, 'REASONS', REASONS.map((r) => r.text));
  add(null, 'SECRETS', SECRETS.flatMap((s) => s.lines));
  add(null, 'DOOR_LINES', DOOR_LINES);
  add(null, 'SIGNS', Object.values(SIGNS).flat());
  add(null, 'ERRANDS', ERRANDS.flatMap((e) => [e.hint, e.startToast, e.allToast]));
  add(null, 'SHOP', [...SHOP, ...PLUSHIES].map((s) => s.desc));
  add('miso', 'PLUSHIES.got', PLUSHIES.map((p) => p.got));
  add(null, 'GATES', Object.values(GATES).filter((g) => g.say).map((g) => g.say));
  return out;
}

test('every NPCS line and every M01-M02 table line: ≤ 220 characters, known {tokens} only, "~" only in Miso\'s lines', () => {
  const lines = allLines();
  expect(lines.length).toBeGreaterThan(100);
  const bad = [];
  for (const [t, who, where] of lines) {
    if (typeof t !== 'string' || !t.length) { bad.push([where, 'empty', t]); continue; }
    if (t.length > 220) bad.push([where, 'length ' + t.length, t]);
    for (const m of t.matchAll(/\{([a-zA-Z]*)\}/g)) if (!KEY_TOKENS.includes(m[1])) bad.push([where, 'token ' + m[0], t]);
    if (/[{}]/.test(t.replace(/\{[a-zA-Z]+\}/g, ''))) bad.push([where, 'stray brace', t]);
    if (t.includes('~') && who !== 'miso') bad.push([where, '"~" is Miso\'s', t]);
  }
  expect(bad).toEqual([]);
  expect(lines.some(([t, who]) => who === 'miso' && t.includes('~'))).toBe(true);
});

// ---------------------------------------------------------------- text tables (S-032a, rules 7a-7e)
// Every table in js/text/en/*.js: `// text ids: <prefix>.*, ...` on its first line, then `export default { id: 'text' }`.
const TOKEN_CHARS = 8;   // a {token} or {var} counts as 8 characters (charter decision 7: the longest glyph label)
const BUILD_IMPORT = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["']/;   // what tools/build-pages.mjs reads as an import

/** 7b: a spoken line fits the dialogue box; a letter is one scrollable page (lore.md#rules 3, S-075a) */
const lengthLimit = (id) => (/^lore\.bottle\.\d+\.body$/.test(id) ? 450 : /^lore\.log\.\d+\.body$/.test(id) ? 560 : 220);
/** the prefixes a table's header comment lists → [] when it has none */
const headerPrefixes = (src) => ((src.match(/^\/\/ text ids: (.*)$/m) || [])[1] || '').split(',').map((s) => s.trim().replace(/\.\*$/, '')).filter(Boolean);

/** lint text tables [{ file, table, src }] → problems, each `<file>: <id>: 7<rule> <what>` */
function lintText(tables) {
  const out = [], seen = new Map();
  for (const { file, table, src } of tables) {
    const bad = (id, rule) => out.push(`${file}: ${id}: ${rule}`);
    const listed = headerPrefixes(src);
    if (!listed.length) bad('(header)', '7a no "// text ids: <prefix>.*" header');
    // 7a: an object literal keeps the last of two equal keys, so a duplicate inside one table shows only in its source
    const keys = [...src.matchAll(/^\s*(['"])([^'"\n]+)\1\s*:/gm)].map((m) => m[2]);
    for (const id of new Set(keys.filter((k, i) => keys.indexOf(k) !== i))) bad(id, '7a duplicate id in this table');
    for (const [id, text] of Object.entries(table)) {
      const prefix = id.split('.')[0];
      if (!TEXT_ID.test(id)) bad(id, '7a id does not match TEXT_ID');
      else if (!TEXT_PREFIXES.includes(prefix)) bad(id, '7a unknown prefix ' + prefix);
      else if (listed.length && !listed.includes(prefix)) bad(id, '7a prefix ' + prefix + ' is not in the table\'s header');
      if (seen.has(id)) bad(id, '7a duplicate id, also in ' + seen.get(id));
      else seen.set(id, file);
      if (typeof text !== 'string' || !text.length) { bad(id, '7b empty or not a string'); continue; }
      const len = text.replace(/\{[A-Za-z]+\}/g, 'x'.repeat(TOKEN_CHARS)).length;
      if (len > lengthLimit(id)) bad(id, `7b length ${len} (each {token} counts ${TOKEN_CHARS})`);
      for (const m of text.matchAll(/\{([A-Za-z]+)\}/g)) if (!KEY_TOKENS.includes(m[1]) && !TEXT_VARS.includes(m[1])) bad(id, '7c unknown ' + m[0]);
      if (/[{}]/.test(text.replace(/\{[A-Za-z]+\}/g, ''))) bad(id, '7c stray brace');
      if (BUILD_IMPORT.test(text)) bad(id, '7d reads as an import to tools/build-pages.mjs');
      if (text.includes('…')) bad(id, '7d "…" (write three dots)');
      if (text.includes('~') && !id.includes('.miso.')) bad(id, '7e "~" is Miso\'s');
      if (text.includes('!!') && !id.includes('.kinako.')) bad(id, '7e "!!" is Kinako\'s');
      // S-068a: a promise that ends "...eventually.", and mackerels for hours, are Nell's (her notes at the jetty too)
      if (/\.{3} ?eventually\b|\bmackerels?\b/i.test(text) && !/\.nell\.|^home\.jetty\.post\./.test(id)) bad(id, '7e "...eventually." and mackerels are Nell\'s');
      // S-088: the candle's "Hm. Hm.", "Can I light it?" and the yawn belong to Granny Wick, Flick and the Wicklings
      for (const [re, who, whose] of [[/\bHm\. Hm\./, /\.wick\./, 'Granny Wick\'s'], [/\bcan I light it\b/i, /\.flick\./, 'Flick\'s'], [/\bm+mh\b/i, /\.(taper|mallow|dimmity|wickling)\./, 'the Wicklings\'']]) if (re.test(text) && !who.test(id)) bad(id, `7e ${re.source.replace(/\\b|\\/g, '')} is ${whose}`);
      // S-077: "(tiny voice)" opens every line of Puddle's and nobody else's; a ribbit is Mayor Ribbit's, and Puddle's once
      if (text.includes('(tiny voice)') !== /\.puddle\./.test(id) || (/\.puddle\./.test(id) && !text.startsWith('(tiny voice) '))) bad(id, '7e "(tiny voice)" is how Puddle\'s lines begin');
      if (/\bRIBBIT\b|\bRibbit!|\bribbit\b|\bCroak\./.test(text) && !/\.(ribbit|puddle)\.|^home\.scene\./.test(id)) bad(id, '7e a croak is Mayor Ribbit\'s, and once his nephew\'s');
      if (/\.pip\./.test(id)) bad(id, '7e Pip never speaks');
    }
  }
  return out;
}

const TEXT_DIR = new URL('../js/text/en/', import.meta.url);
const textTables = async () => Promise.all(readdirSync(TEXT_DIR).filter((f) => f.endsWith('.js')).sort().map(async (f) => {
  const url = new URL(f, TEXT_DIR);
  return { file: 'js/text/en/' + f, table: (await import(url.href)).default, src: readFileSync(url, 'utf8') };
}));

describe('the content lint on the text tables (rules 7a-7e)', () => {
  test('7a-7e: every table in js/text/en passes', async () => {
    const tables = await textTables();
    expect(tables.map((t) => t.file)).toEqual(['best', 'cc', 'home', 'items', 'lore', 'mote', 'quests', 'side-home', 'ui', 'under_roots'].map((s) => `js/text/en/${s}.js`));
    expect(lintText(tables)).toEqual([]);
    // S-077: Puddle croaks in one line of the whole game
    expect(tables.flatMap((t) => Object.entries(t.table)).filter(([id, s]) => /\.puddle\./.test(id) && /ribbit\b/i.test(s.replaceAll('Uncle Ribbit', ''))).map(([id]) => id)).toEqual(['side.ss07.puddle.3']);
  });
  test('the core tables are loaded with js/text/index.js, and no source in js/text reads as a stray import to the Pages build', async () => {
    const all = allText();
    for (const { table } of await textTables()) for (const [id, text] of Object.entries(table)) expect({ id, text: all[id] }).toEqual({ id, text });
    for (const f of jsFiles('js/text')) {
      const src = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
      const specs = [...src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["']([^"']+)["']/g)].map((m) => m[1]);
      expect({ f, bad: specs.filter((s) => !/^\.\.?\//.test(s)) }).toEqual({ f, bad: [] });
    }
  });
});

describe('the text lint catches a bad table (tests/fixtures/text/bad.js)', () => {
  test('every rule fires on its row and only there; a duplicate across tables and a missing header; the 7b-7d edges', async () => {
    const file = 'tests/fixtures/text/bad.js', url = new URL('./fixtures/text/bad.js', import.meta.url);
    expect(lintText([{ file, table: (await import(url.href)).default, src: readFileSync(url, 'utf8') }])).toEqual([
      `${file}: home.ok.line: 7a duplicate id in this table`,
      `${file}: Home.7a.case: 7a id does not match TEXT_ID`,
      `${file}: zz.7a.prefix: 7a unknown prefix zz`,
      `${file}: lore.7a.header: 7a prefix lore is not in the table's header`,
      `${file}: home.7b.long: 7b length 236 (each {token} counts 8)`,
      `${file}: home.7b.tokens: 7b length 225 (each {token} counts 8)`,
      `${file}: home.7c.token: 7c unknown {intreact}`,
      `${file}: home.7c.brace: 7c stray brace`,
      `${file}: home.7d.from: 7d reads as an import to tools/build-pages.mjs`,
      `${file}: home.7d.import: 7d reads as an import to tools/build-pages.mjs`,
      `${file}: home.7d.ellipsis: 7d "…" (write three dots)`,
      `${file}: home.7e.tilde: 7e "~" is Miso's`,
      `${file}: home.7e.bang: 7e "!!" is Kinako's`,
      `${file}: home.7e.reef: 7e "...eventually." and mackerels are Nell's`,
      `${file}: home.7e.tiny: 7e "(tiny voice)" is how Puddle's lines begin`,
      `${file}: home.7e.croak: 7e a croak is Mayor Ribbit's, and once his nephew's`,
      `${file}: home.7e.candle: 7e Hm. Hm. is Granny Wick's`,
      `${file}: home.7e.light: 7e can I light it is Flick's`,
      `${file}: home.7e.yawn: 7e m+mh is the Wicklings'`,
      `${file}: home.npc.puddle.loud: 7e "(tiny voice)" is how Puddle's lines begin`,
      `${file}: home.npc.pip.hello: 7e Pip never speaks`,
    ]);
    const a = { file: 'a.js', table: { 'ui.x.one': 'One.' }, src: "// text ids: ui.*\nexport default { 'ui.x.one': 'One.' };" };
    const b = { file: 'b.js', table: { 'ui.x.one': 'One again.' }, src: "export default { 'ui.x.one': 'One again.' };" };
    expect(lintText([a, b])).toEqual(['b.js: (header): 7a no "// text ids: <prefix>.*" header', 'b.js: ui.x.one: 7a duplicate id, also in a.js']);
    const ok = (id, text) => ({ file: 'ok.js', table: { [id]: text }, src: '// text ids: ui.*' });
    expect(lintText([ok('ui.x.edge', 'x'.repeat(220))])).toEqual([]);
    expect(lintText([ok('ui.x.edge', 'x'.repeat(221))])).toEqual(['ok.js: ui.x.edge: 7b length 221 (each {token} counts 8)']);
    const lore = (id, n) => lintText([{ file: 'ok.js', table: { [id]: 'x'.repeat(n) }, src: '// text ids: lore.*' }]).length;
    expect([lore('lore.bottle.3.body', 450), lore('lore.bottle.3.body', 451), lore('lore.log.30.body', 560), lore('lore.log.30.body', 561), lore('lore.log.30.sign', 221), lore('lore.myth.1', 221)]).toEqual([0, 1, 0, 1, 1, 1]);
    expect(lintText([ok('ui.x.vars', TEXT_VARS.map((v) => `{${v}}`).join(' ') + ' {tabNext}')])).toEqual([]);
    expect(lintText([ok('ui.x.from', 'A gift from Wenna, from the "old" days... imported goods.')])).toEqual([]);
    expect(lintText([ok('ui.x.from', 'From "here" on.')])).toEqual([]);   // \bfrom is case-sensitive, as the build's regex is
  });
});

describe('the prompt verbs (S-057; charter.md #verbs-shipped, #verbs-new)', () => {
  test('PROMPT_VERBS is the charter\'s two tables, at most 30; every gate, home portal, keepsake and targeting verb is one of them', () => {
    const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), md = read('docs/roadmap/bible/charter.md');
    const rows = md.slice(md.indexOf('id="verbs-shipped"'), md.indexOf('id="verbs-rules"')).split('\n').filter((l) => /^\| [A-Z]/.test(l) && !l.startsWith('| Verb '));
    expect([...PROMPT_VERBS].sort()).toEqual(rows.map((l) => l.split('|')[1].trim()).sort());
    expect(PROMPT_VERBS.size).toBeLessThanOrEqual(30);
    const VERB = /const VERB = \{([^}]*)\}/.exec(read('js/targeting.js'))[1];   // (the module needs a window)
    const used = [...Object.values(GATES).flatMap((g) => [g.verb, g.toolVerb]), ...HOME_PORTALS.map((p) => p.verb), ...SECRETS.map((s) => s.verb), ...[...VERB.matchAll(/: '([^']+)'/g)].map((m) => m[1])].filter(Boolean);
    expect(used).toContain('Kindle');
    expect(used.filter((v) => !PROMPT_VERBS.has(v))).toEqual([]);
  });
});
