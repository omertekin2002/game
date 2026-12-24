// The progression solver (S-048; docs/roadmap/bible/systems.md#abilities, whole game S-108). Pure: no Three.js, DOM or
// storage, so `bun test` runs it (tests/progress-graph.test.js).
//  A graph: { nodes, edges, items, lands, start? }
//    nodes: realm zones ('home', 'isleA', 'isleA_up' ...); start (default nodes[0]) is where Pip begins.
//    edges: [{ from, to, needs }]: one way each (portals, sailing, gates between zones); `needs` is a cond condition.
//    items: [{ id, at, needs, effects, main?, land?, tool?, find?, v6? }]: finds, tools and quest steps at a node.
//      effects are cond effect strings (js/cond.js apply); v6 is a patch of the v6 save fields an adapter step derives
//      and no effect string writes (introDone, seeds, swordLevel, ending, chests: an object field merges one level).
//      main: a critical-path step; find: a find that must be reachable; tool: the ability it gives (informational);
//      land: its land (default: the land whose id the node is or starts with).
//    lands: { id: { act, tool } }: per land its act and its own tool (an ability id).
//  solve(graph) from a fresh save (no flags, no abilities): repeat until nothing changes: open every edge out of a
//    reached node whose needs hold, take every item at a reached node whose needs hold (in list order), applying its
//    effects with cond.apply (and its v6 patch) on the scratch save. → { ok, order, unreached, errors, opensByAbility }
//    errors (exact messages):
//      rule 1: `main quest <id> never completes; stuck at <needs>`: a main item never taken;
//      rule 2 (pacing rule 6): `<land>: critical path <id> needs sibling tool <ability> (from <otherLand>)`: a land's main
//        item that is no longer taken once another land's tool is withheld;
//      rule 3: `<id> unreachable; needs <needs>`: a find never taken.
//      <needs> is what blocks it: the parts of its needs that fail, or the needs of the closed edges into its node.
//    opensByAbility[ability][land] = the finds that are no longer taken once that ability is withheld (pacing rule 5:
//      reported, not failed, until S-108).
//  graphFromContent(W): the shipped game's graph: the home node, home's chests (W = generateWorld(7151)) and thornvine
//    pouches as finds, the mq-act1 steps as main items, the guardians and the Shiny Sword, and the thornvine gates.
import { CFG, SEED_ORDER } from './data.js';
import { apply, test } from './cond.js';
import { freshState } from './save.js';
import { ABILITIES, DERIVED, has } from './abilities.js';
import { GATES, gateKey } from './gates.js';
import QUESTS_HOME from './content/quests/home.js';

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** withhold ability id in save S (a derived one by lowering its field) */
const BLOCK = {
  sword2: (S) => { if (S.swordLevel >= 2) S.swordLevel = 1; },
  sword3: (S) => { if (S.swordLevel >= 3) S.swordLevel = 2; },
  boat: (S) => { if (isObj(S.flags)) delete S.flags.ch14; },
};
function withhold(S, id) {
  if (!id) return;
  if (BLOCK[id]) BLOCK[id](S);
  else if (isObj(S.abilities)) delete S.abilities[id];
}

/** a condition as text */
function fmt(c) {
  if (c == null || (Array.isArray(c) && !c.length)) return 'nothing';
  if (Array.isArray(c)) return c.map(fmt).join(', ');
  if (isObj(c) && Array.isArray(c.any)) return 'any of (' + c.any.map(fmt).join(' | ') + ')';
  return String(c);
}
/** the parts of condition c that fail in S (an array: its failing elements; else c itself) */
function failing(S, c) {
  if (Array.isArray(c)) return c.filter((x) => !test(S, x));
  return test(S, c) ? [] : [c];
}

/** the land of node `at`: a land id equal to it, else the longest land id it starts with, else the node itself */
export function landOf(graph, at) {
  const lands = Object.keys(graph.lands || {});
  if (lands.includes(at)) return at;
  let best = null;
  for (const l of lands) if (at.startsWith(l) && (!best || l.length > best.length)) best = l;
  return best || at;
}

/** one run: from a fresh save, take everything reachable; `block` = an ability withheld the whole run → { S, taken (Set
 *  of item indices), order, reached (Set of nodes) } */
function run(graph, block = null) {
  const S = freshState(CFG.seed), nodes = graph.nodes || [], edges = graph.edges || [], items = graph.items || [];
  const reached = new Set([graph.start || nodes[0]]), taken = new Set(), order = [];
  withhold(S, block);
  for (let changed = true; changed;) {
    changed = false;
    for (const e of edges) {
      if (reached.has(e.from) && !reached.has(e.to) && test(S, e.needs)) { reached.add(e.to); changed = true; }
    }
    items.forEach((it, i) => {
      if (taken.has(i) || !reached.has(it.at) || !test(S, it.needs)) return;
      taken.add(i); order.push(it.id); changed = true;
      apply(S, it.effects || []);
      if (isObj(it.v6)) for (const [k, v] of Object.entries(it.v6)) S[k] = isObj(v) && isObj(S[k]) ? { ...S[k], ...v } : v;
      withhold(S, block);
    });
  }
  return { S, taken, order, reached };
}

/** what blocks item `it` in run R: the failing parts of its needs, or the needs of the closed edges into its node */
function stuckAt(graph, R, it) {
  if (R.reached.has(it.at)) return fmt(failing(R.S, it.needs));
  const into = (graph.edges || []).filter((e) => e.to === it.at && !R.reached.has(e.to));
  const open = into.filter((e) => R.reached.has(e.from));
  const ways = (open.length ? open : into).map((e) => fmt(failing(R.S, e.needs)));
  return ways.length ? ways.join(' | ') : 'no way to ' + it.at;
}

/** solve the graph → { ok, order, unreached, errors, opensByAbility } */
export function solve(graph) {
  const items = graph.items || [], R = run(graph), errors = [];
  const unreached = items.filter((_, i) => !R.taken.has(i)).map((it) => it.id);
  const landItem = (it) => it.land || landOf(graph, it.at);
  // rule 1: every main item is taken
  items.forEach((it, i) => { if (it.main && !R.taken.has(i)) errors.push(`main quest ${it.id} never completes; stuck at ${stuckAt(graph, R, it)}`); });
  // rule 2: a land's critical path never needs a sibling land's tool. An earlier act's tool is not a sibling's: an
  // Act III place may use any Act II tool (systems#abilities, pacing rule 6)
  const lands = graph.lands || {};
  const earlier = (other, land) => Number.isFinite(lands[other]?.act) && Number.isFinite(lands[land]?.act) && lands[other].act < lands[land].act;
  for (const [other, L2] of Object.entries(lands)) {
    if (!L2 || !L2.tool) continue;
    const B = run(graph, L2.tool);
    items.forEach((it, i) => {
      const land = landItem(it);
      if (it.main && land !== other && !earlier(other, land) && R.taken.has(i) && !B.taken.has(i)) errors.push(`${land}: critical path ${it.id} needs sibling tool ${L2.tool} (from ${other})`);
    });
  }
  // rule 3: every find is reachable
  items.forEach((it, i) => { if (it.find && !R.taken.has(i)) errors.push(`${it.id} unreachable; needs ${stuckAt(graph, R, it)}`); });
  // rule 4 (reported): per ability the finds it opens, per land
  const opensByAbility = {};
  const owned = [...Object.keys(ABILITIES), ...Object.keys(DERIVED), ...Object.keys(R.S.abilities || {})].filter((id, k, a) => a.indexOf(id) === k && has(R.S, id));
  for (const ab of owned) {
    const B = run(graph, ab), by = {};
    items.forEach((it, i) => { if (it.find && R.taken.has(i) && !B.taken.has(i)) { const l = landItem(it); by[l] = (by[l] || 0) + 1; } });
    if (Object.keys(by).length) opensByAbility[ab] = by;
  }
  return { ok: errors.length === 0, order: R.order, unreached, errors, opensByAbility };
}

// ---------------------------------------------------------------- the shipped game's graph (home, Act I)
/** mq-act1's adapter steps (js/content/quests/home.js, adapter 'act1'): each step's `done` → the v6 patch that makes it
 *  hold. A step this table does not know throws, so a content change cannot slip past the solver */
const ACT1_DONE = {
  introDone: { introDone: true },
  'seeds>=3': { seeds: Object.fromEntries(SEED_ORDER.map((k) => [k, 2])) },
  ending: { ending: true },
  'flag:wennaAwake': {},   // the scene I.6 sets it (S-066)
};
/** what else a step needs besides the step before it: placing the Starseeds needs all three carried (each guardian's) */
const ACT1_NEEDS = { 'seeds>=3': SEED_ORDER.map((k) => 'carried:' + k) };

/** the shipped game's graph from the home world W (generateWorld(7151): the tests pass the shared cache's) */
export function graphFromContent(W) {
  if (!W || !Array.isArray(W.chests)) throw new Error('graphFromContent: pass the home world (generateWorld(7151))');
  const items = [];
  // the Act I main quest, step by step
  const q = QUESTS_HOME.find((x) => x.id === 'mq-act1');
  let prev = null;
  for (const st of q.steps) {
    const v6 = ACT1_DONE[st.done];
    if (!v6) throw new Error(`graphFromContent: no model for mq-act1 step ${st.id} (done ${st.done})`);
    const needs = [...(prev ? [prev] : []), ...(ACT1_NEEDS[st.done] || [])];
    items.push({ id: `${q.id}:${st.id}`, at: 'home', needs: needs.length ? needs : null, effects: st.done.startsWith('flag:') ? ['set:' + st.done.slice(5)] : [], v6, main: true, land: 'home' });
    prev = st.done;
    // after the talk: the three guardians (each hands over its Starseed, carried) and Miso's Shiny Sword (150 gems,
    // earned in play: the graph does not count gems)
    if (st.done === 'introDone') {
      for (const k of SEED_ORDER) items.push({ id: 'boss:' + k, at: 'home', needs: 'introDone', effects: [], v6: { seeds: { [k]: 1 }, bosses: { [k]: true } } });
      items.push({ id: 'shop:sword', at: 'home', needs: 'introDone', effects: [], v6: { swordLevel: 2 }, tool: 'sword2' });
    }
  }
  // home's chests: finds, open from the start
  for (const c of W.chests) {
    const effects = c.kind === 'heart' ? ['heart'] : c.amount > 0 ? ['gems:+' + c.amount] : [];
    items.push({ id: 'chest:' + c.id, at: 'home', needs: null, effects, v6: { chests: { [c.id]: true } }, find: true, land: 'home' });
  }
  // the thornvine gates (W.gates, S-013 / S-048) and the gem pouch inside each ring: a find behind the gate's need
  for (const g of W.gates || []) {
    const T = GATES[g.type];
    if (!T) continue;
    const flag = gateKey(g, W.realm || 'home');
    items.push({ id: flag, at: 'home', needs: T.needs, effects: ['set:' + flag] });
    if (g.type === 'thornvine') {
      const ring = (W.thorns || []).find((r) => r.id === g.id), gems = ring && ring.cache ? ring.cache.gems : 0;
      items.push({ id: 'pouch:' + g.id, at: 'home', needs: 'flag:' + flag, effects: gems > 0 ? ['gems:+' + gems] : [], v6: { chests: { [g.id]: true } }, find: true, land: 'home' });
    }
  }
  return { nodes: ['home'], edges: [], items, lands: { home: { act: 1, tool: null } }, start: 'home' };
}
