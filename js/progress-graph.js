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
//  graphFromLand(W): an isle's graph (S-086a): its chests, keepsakes, benches and root-gate as finds at the land's node. What a find needs is its gate's tool
//    (a chest's `gate`, a W.gates record; js/gates.js `needs`); one with no gate that Pip cannot walk to is unreachable. W must be as it is played: generateRealm(id),
//    then attachPost. walkFaults(graph): where the ground and the gates disagree.
import { CFG, SEED_ORDER } from './data.js';
import { apply, test } from './cond.js';
import { freshState } from './save.js';
import { ABILITIES, DERIVED, has } from './abilities.js';
import { GATES, gateKey } from './gates.js';
import { prizeIn } from './content/prizes.js';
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

// ---------------------------------------------------------------- an isle's graph (S-086a)
/** the gates one walks through once one has the tool: what is behind them is on ground Pip can tread already */
const WALK_IN = ['dark_mouth', 'soft_earth', 'asleep'];
/** how near one must stand to use a find (m, from its middle: js/tune.js secretRange, a chest's r, each + rangeAdd) */
const USE = 2.2;

/** can Pip climb to where he stands level with (x, y, z), up on a high deck (a tower's stair: W.highDecks, which no walk grid holds)? From the ground he gets to round it, half a metre at a time */
function climbs(W, reach, { x, y, z }) {
  const S = 0.5, R = 30, seen = new Set(), q = [], key = (i, j, h) => `${i},${j},${Math.round(h * 2)}`;
  const go = (i, j, h) => { const k = key(i, j, h); if (!seen.has(k)) { seen.add(k); q.push([i, j, h]); } };
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (W.isReached(reach, x + i * S, z + j * S, false)) go(i, j, W.hAt(x + i * S, z + j * S));
  for (let n = 0; n < q.length; n++) {
    const [i, j, h] = q[n];
    if (Math.abs(h - y) < 0.3 && Math.hypot(i, j) * S < USE) return true;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const u = x + (i + a) * S, v = z + (j + b) * S, g = W.groundFor(u, v, h, false);
      if (Math.max(Math.abs(i + a), Math.abs(j + b)) <= R && Math.abs(g - h) < 0.6 && W.walkable(u, v, g)) go(i + a, j + b, g);
    }
  }
  return false;
}

/** the graph of land W as it is played (its solids attached). Each find has `walk`: can Pip walk up to it with no tool at all; and `needs`: null, or its gate's tool.
 *  A gate that opens for good is an item of its own (its save flag), as home's are. o.act: the land's act */
export function graphFromLand(W, o = {}) {
  const land = W.realm, items = [], reach = W.bfs(W.buildWalk()), gates = W.gates || [];
  /** can Pip stand where its prompt shows: a cell he gets to, its middle within USE m of (x, z) */
  const near = (x, z) => { for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const a = Math.floor(x) + i + 0.5, b = Math.floor(z) + j + 0.5; if (Math.hypot(a - x, b - z) <= USE && W.isReached(reach, a, b, false)) return true; } return false; };
  const byId = new Map(gates.map((g) => [g.id, g]));
  const find = (id, x, z, more, y = null) => {
    const walk = y !== null && y > W.ground(x, z) + 2 ? climbs(W, reach, { x, y, z }) : near(x, z), needs = more.needs ?? (walk ? null : 'flag:nowhere');
    items.push({ id, at: land, effects: [], find: true, land, walk, ...more, needs });
  };
  for (const c of W.chests) {
    const g = c.gate ? byId.get(c.gate) : null, prize = prizeIn(c.id);
    if (c.gate && !g) throw new Error(`graphFromLand: ${c.id} names no gate of ${land}: ${c.gate}`);
    find('chest:' + c.id, c.x, c.z, { needs: g ? GATES[g.type].needs : null, effects: prize ? ['give:' + prize.item] : ['gems:+' + c.amount], v6: { chests: { [c.id]: true } }, ...(g ? { gate: g.type } : null) });
  }
  for (const k of W.secrets || []) find('keepsake:' + k.id, k.x, k.z, { v6: { secrets: { [k.id]: true } } });
  for (const b of W.waystones || []) find(`bench:${land}:${b.id}`, b.x, b.z, { v6: { travel: { [`bench:${land}:${b.id}`]: true } } });
  for (const r of W.rootGates || []) find('rootgate:' + r.id, r.x + Math.sin(r.rot) * 7, r.z + Math.cos(r.rot) * 7, {});   // (its door's front)
  // S-086b. An acorn is walked up to by anybody and woken by the Sunglass alone (S-161a); a log may wait behind a star door
  for (const a of W.acorns || []) find('acorn:' + a.id, a.x, a.z, { needs: 'ability:sunglass', gate: 'asleep' });
  for (const v of W.vistas || []) find('vista:' + v.id, v.x, v.z, { effects: ['collect:vista:' + v.id] }, v.y);
  for (const b of W.bottles || []) find('bottle:' + b.key, b.x, b.z, { effects: ['collect:bottle:' + b.key] });
  for (const l of W.logs || []) {
    const g = l.gate ? byId.get(l.gate) : null;
    if (l.gate && !g) throw new Error(`graphFromLand: log ${l.key} names no gate of ${land}: ${l.gate}`);
    find('log:' + l.key, l.x, l.z, { needs: g ? GATES[g.type].needs : null, effects: ['collect:log:' + l.key], ...(g ? { gate: g.type } : null) });
  }
  for (const g of gates) if (GATES[g.type] && !g.chest) items.push({ id: `gate:${land}:${g.id}`, at: land, needs: GATES[g.type].needs, effects: ['set:' + gateKey(g, land)], land });
  return { nodes: [land], edges: [], items, lands: { [land]: { act: o.act ?? 2, tool: null } }, start: land };
}
/** what of graphFromLand's walks disagrees with its gates → [text]: a find that needs a tool and can be walked up to all the same (but where one walks in: WALK_IN), or needs none
 *  and cannot */
export const walkFaults = (graph) => graph.items.filter((it) => it.find && (it.walk === false ? !it.gate || WALK_IN.includes(it.gate) : it.gate && !WALK_IN.includes(it.gate)))
  .map((it) => `${it.id}: ${it.walk ? 'is reached without ' + it.needs : 'cannot be walked to'}`);
