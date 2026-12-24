// The condition and effect language every content table uses for "when" and "then" (S-025;
// docs/roadmap/bible/systems.md#conditions). Pure: no Three.js, DOM or storage, so `bun test` covers it.
//  test(S, cond, ctx) → does the condition hold. A condition is an atom string, an array (all hold), { any: [...] }
//    (one holds), or null / [] (holds). ctx = { realm, region, hour, calm } for the runtime atoms in:, tod:, hour and
//    calm (S-034: the scene runtime's "nothing is going on" test, js/cutscenes.js sceneCtx); tbc (S-068b, until S-091): every
//    land across the sea is still behind fog (js/chart.js tbc, js/interact.js talkCtx).
//    A flag reads true as 1 and an unset one as 0, or as its registry `absent` value (an unset tide is high).
//  apply(S, effects, ctx) → events[]: runs the effect strings in order on S and returns what the runtime turns into the
//    shipped beats ({ ev: 'itemGet', id, n }, { ev: 'ITEM_BEAT', id }, { ev: 'gems', n }, { ev: 'scene', id } ...).
//    give: / take: go through js/items.js (S-035a: the stack cap, the view and kind rules, the first tool equipped).
//    Nothing earned is taken back: no effect clears or lowers a flag (only a `rewritable` one may change), takes anything
//    but a consumable or delivery item, or removes gems but `gems:-n`.
//    Which rows may carry which effect ("allowed on", systems.md) is the content lint's job, not apply's.
//  parse(atom) / parseEffect(effect) → the parsed form the lint checks ids on. An unknown atom or effect throws.
//    One leading `!` negates any atom (S-032b): parse sets `neg` and test inverts it. `!!x` is an unknown atom.
//  setQuestStep(fn): the `quest:` atoms read a quest's step through fn(S, id) (S-036: js/quests.js stepOf, so an adapter
//    quest's derived step counts; quests.js imports this module, so it hands the hook in rather than being imported).
import { REGIONS, SEED_ORDER, errands, progress, rematch, secrets, setCondTest, shop } from './data.js';
import { COLLECT, TRAVEL_KEY, isCollect } from './save.js';
import { addHeart, count as collected, givePetal, mark } from './content/collect.js';
import { matchFlag } from './content/flags.js';
import { count as itemCount, give as giveItem, take as takeItem, takeable } from './items.js';
import { has as hasAbility } from './abilities.js';

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const obj = (x) => (isObj(x) ? x : {});
const unknown = (what, s) => { throw new Error(`cond: unknown ${what} ${s}`); };

// ---------------------------------------------------------------- derived counts (story.md#flags), never stored
/** a flag's number: true counts 1, absent (or anything else) 0 */
export const flagNum = (v) => (v === true ? 1 : typeof v === 'number' && Number.isFinite(v) ? v : 0);
/** a flag's number in save S; an unset flag reads its registry `absent` value (the tides), else 0 */
export function flagValue(S, k) {
  const F = obj(S.flags);
  if (Object.hasOwn(F, k)) return flagNum(F[k]);
  const entry = matchFlag(k);
  if (!entry || entry.absent === undefined) return 0;
  return flagNum(typeof entry.absent === 'function' ? entry.absent(S) : entry.absent);
}
const flagOn = (S, k) => flagValue(S, k) !== 0;
const countPrefix = (S, p) => Object.entries(obj(S.flags)).filter(([k, v]) => k.startsWith(p) && flagNum(v) !== 0).length;
export const seedsPlaced = (S) => SEED_ORDER.filter((k) => obj(S.seeds)[k] === 2).length;
export const seedsHome = (S) => SEED_ORDER.filter((k) => obj(S.seeds)[k] >= 1).length;
export const beacons = (S) => countPrefix(S, 'beacon:');
export const stones = (S) => countPrefix(S, 'stone:');
export const lanterns = (S) => beacons(S) + stones(S) + (flagOn(S, 'mainEnding') ? 1 : 0);
/** the act (systems.md#conditions): 1 until ch7, 2 until act2done, 3 until act3done, 4 until mainEnding, 5 after */
export function act(S) {
  return flagOn(S, 'mainEnding') ? 5 : flagOn(S, 'act3done') ? 4 : flagOn(S, 'act2done') ? 3 : flagOn(S, 'ch7') ? 2 : 1;
}
/** the act memory lines key on (story.md#flags): the Interlude counts inside act 2 from lanternGot, inside act 1 before */
export function storyAct(S) {
  return flagOn(S, 'mainEnding') ? 5 : flagOn(S, 'act3done') ? 4 : flagOn(S, 'act2done') ? 3 : flagOn(S, 'lanternGot') ? 2 : 1;
}

// The time-of-day bands, edged where js/sky.js nightAmount(h) turns (07:12 day, 17:24 dusk, 19:48 night, 04:36 dawn)
export const TOD_EDGES = { dawn: 4.6, day: 7.2, dusk: 17.4, night: 19.8 };
export const TOD_BANDS = Object.keys(TOD_EDGES);
/** the band of game hour h (0-24) */
export function todBand(h) {
  const E = TOD_EDGES;
  if (h >= E.day && h < E.dusk) return 'day';
  if (h >= E.dusk && h < E.night) return 'dusk';
  if (h >= E.dawn && h < E.day) return 'dawn';
  return 'night';
}

const COUNTS = {
  seeds: seedsPlaced, seedsHome, beacons, stones, lanterns, act,
  secrets: (S) => Object.values(obj(S.secrets)).filter((v) => v === true).length,
  secretsHome: (S) => secrets.count(S),   // S-082b: home's four alone, for whoever speaks of this isle
  sword: (S) => S.swordLevel || 1,
  gems: (S) => S.coins || 0,
  // S-032b: the shipped helpers (js/data.js), read the same way the tracker and the shop read them
  carried: (S) => (isObj(S.seeds) ? progress.carried(S) : 0),   // Starseeds carried, not yet placed (S.seeds[x] === 1)
  // the three guardians' (S-045: the tracker counts every boss def; these keep home's "every guardian" / "all three")
  rematches: (S) => rematch.guardians(S),
  plushies: (S) => shop.guardianPlushies(S),
  plushStock: (S) => shop.inStock(S),
  plushiesNew: (S) => shop.newPlushies(S),       // … and the plushies of anyone but those three (S-061b): bought, on sale
  plushStockNew: (S) => shop.newInStock(S),
};

// ---------------------------------------------------------------- parsing
const KEY = '([A-Za-z0-9:_.-]+)';                    // a FLAG_KEY
const ID = '([a-z0-9_-]+(?::[a-z0-9_.-]+)*)';        // an ID_RE id
const BARE = '([a-z0-9_-]+)';                        // a bare global id (quests, abilities, NPCs)
const NUM = '(-?\\d+(?:\\.\\d+)?)';
const INT = '(\\d+)';
const KIND = `(${Object.keys(COLLECT).join('|')})`;    // a collectible kind (save v9): any other is an unknown atom or effect
// [regex, (match) → parsed], tried in order
const ATOMS = [
  [new RegExp(`^flag:${KEY}$`), (m) => ({ kind: 'flag', key: m[1], neg: false })],
  [new RegExp(`^flag:${KEY}(>=|<=|=)${NUM}$`), (m) => ({ kind: 'flag', key: m[1], op: m[2], n: +m[3] })],
  [new RegExp(`^item:${ID}$`), (m) => ({ kind: 'item', id: m[1], neg: false, n: 1 })],
  [new RegExp(`^item:${ID}>=${INT}$`), (m) => ({ kind: 'item', id: m[1], n: +m[2] })],
  [new RegExp(`^ability:${BARE}$`), (m) => ({ kind: 'ability', id: m[1] })],
  [new RegExp(`^quest:${BARE}>=${INT}$`), (m) => ({ kind: 'quest', id: m[1], op: '>=', n: +m[2] })],
  [new RegExp(`^quest:${BARE}=done$`), (m) => ({ kind: 'quest', id: m[1], op: 'done' })],
  [new RegExp(`^quest:${BARE}\\.active$`), (m) => ({ kind: 'quest', id: m[1], op: 'active' })],
  [new RegExp(`^(${Object.keys(COUNTS).join('|')})>=${INT}$`), (m) => ({ kind: 'count', name: m[1], n: +m[2] })],
  [new RegExp(`^boss:${ID}$`), (m) => ({ kind: 'boss', key: m[1] })],
  [new RegExp(`^collect:${KIND}>=${INT}$`), (m) => ({ kind: 'collect', collect: m[1], n: +m[2] })],
  [/^realm:([a-z_]+)\.visited$/, (m) => ({ kind: 'realm', realm: m[1] })],
  [/^in:([a-z_]+)(?:\.([a-z0-9_-]+))?$/, (m) => ({ kind: 'in', realm: m[1], region: m[2] || null })],
  [new RegExp(`^met:${BARE}$`), (m) => ({ kind: 'flag', key: 'met:' + m[1], neg: false })],
  [/^tod:([a-z]+(?:\|[a-z]+)*)$/, (m) => ({ kind: 'tod', bands: m[1].split('|') })],
  [new RegExp(`^hour(>=|<)${NUM}$`), (m) => ({ kind: 'hour', op: m[1], n: +m[2] })],
  [/^ending$/, () => ({ kind: 'ending' })],
  [/^(mainEnding|trueEnding)$/, (m) => ({ kind: 'flag', key: m[1], neg: false })],
  // S-032b: the v6 fields and the shipped errand, rematch and shop helpers
  [/^introDone$/, () => ({ kind: 'introDone' })],
  [new RegExp(`^chest:${BARE}$`), (m) => ({ kind: 'chest', id: m[1] })],
  [new RegExp(`^rematch:${ID}$`), (m) => ({ kind: 'rematch', id: m[1] })],
  [new RegExp(`^errand:${BARE}=([012])$`), (m) => ({ kind: 'errand', id: m[1], n: +m[2] })],
  [new RegExp(`^errandItems:${BARE}>=${INT}$`), (m) => ({ kind: 'errandItems', id: m[1], n: +m[2] })],
  [/^shopOut$/, () => ({ kind: 'shopOut' })],
  // S-035a: that one Starseed is carried (S.seeds[id] === 1); the seed's id (woods, peaks, shores)
  [/^carried:([a-z]+)$/, (m) => ({ kind: 'carriedSeed', id: m[1] })],
  // S-034: the world is calm enough for a scene (no fight, boss intro, modal or realm swap, Pip grounded and in control,
  // no enemy alive within 24 m); the runtime fills ctx.calm
  [/^calm$/, () => ({ kind: 'calm' })],
  [/^tbc$/, () => ({ kind: 'tbc' })],   // S-068b: "To be continued": ctx.tbc, filled by the runtime as calm is. S-091 drops it
];

/** a condition atom → its parsed form { atom, kind, ..., neg }; throws `cond: unknown atom <atom>`. One leading `!`
 *  negates any atom (neg: true); a second `!` is unknown */
export function parse(atom) {
  if (typeof atom === 'string') {
    const neg = atom.startsWith('!'), body = neg ? atom.slice(1) : atom;
    if (!body.startsWith('!')) {
      for (const [re, f] of ATOMS) {
        const m = body.match(re);
        if (!m) continue;
        const p = { atom, ...f(m) };
        if (p.kind === 'tod' && !p.bands.every((b) => TOD_BANDS.includes(b))) break;
        if (neg) p.neg = true;
        return p;
      }
    }
  }
  return unknown('atom', atom);
}

const EFFECTS = [
  [new RegExp(`^set:${KEY}(?:=${NUM})?$`), (m) => ({ kind: 'set', key: m[1], n: m[2] === undefined ? null : +m[2] })],
  [new RegExp(`^inc:${KEY}$`), (m) => ({ kind: 'inc', key: m[1] })],
  [new RegExp(`^toggle:${KEY}$`), (m) => ({ kind: 'toggle', key: m[1] })],
  [new RegExp(`^(give|take):${ID}(?:\\*${INT})?$`), (m) => ({ kind: m[1], id: m[2], n: m[3] === undefined ? 1 : +m[3] })],
  [new RegExp(`^gems:([+-])${INT}$`), (m) => ({ kind: 'gems', n: (m[1] === '-' ? -1 : 1) * m[2] })],
  [/^heart$/, () => ({ kind: 'heart' })],
  [new RegExp(`^ability:${BARE}$`), (m) => ({ kind: 'ability', id: m[1] })],
  [new RegExp(`^quest:${BARE}\\.(start|next|done)$`), (m) => ({ kind: 'quest', id: m[1], step: m[2] })],
  // (a key its map would not keep is unknown; so is any fish: or dash: one, whose number only the activity knows)
  [new RegExp(`^collect:${KIND}:${ID}$`), (m) => (isCollect(m[1], m[2]) ? { kind: 'collect', collect: m[1], key: m[2] } : null)],
  [/^travel:(.+)$/, (m) => (TRAVEL_KEY.test(m[1]) ? { kind: 'travel', key: m[1] } : null)],
  [/^scene:([A-Za-z0-9_.-]+)$/, (m) => ({ kind: 'scene', id: m[1] })],
  [/^toast:([A-Za-z0-9_.:-]+)$/, (m) => ({ kind: 'toast', id: m[1] })],
  [/^journal:([a-z0-9_-]+)$/, (m) => ({ kind: 'journal', id: m[1] })],   // S-090: a page of the Field Notes is new (it shows by its own `when`: js/content/friends.js), or a note signed M (js/content/mote-notes.js)
];

/** an effect string → its parsed form { effect, kind, ... }; throws `cond: unknown effect <effect>` */
export function parseEffect(effect) {
  if (typeof effect === 'string') {
    for (const [re, f] of EFFECTS) {
      const m = effect.match(re);
      const p = m && f(m);
      if (p) return { effect, ...p };
    }
  }
  return unknown('effect', effect);
}

// ---------------------------------------------------------------- test
const cmp = (a, op, b) => (op === '>=' ? a >= b : op === '<=' ? a <= b : op === '<' ? a < b : a === b);

function realmVisited(S, id) {
  if (obj(S.realm).id === id || obj(S.travel)['chart:' + id] === true) return true;
  const mine = id === 'home' ? (k) => /^[0-4]$/.test(k) : (k) => k.startsWith(id + ':');
  return Object.entries(obj(S.visited)).some(([k, v]) => mine(k) && v);
}

/** a parsed atom holds; a negated one (`!`) holds when its atom does not */
const holds = (S, p, ctx) => holdsAtom(S, p, ctx) !== !!p.neg;

function holdsAtom(S, p, ctx) {
  switch (p.kind) {
    case 'flag': {
      const v = flagValue(S, p.key);
      return p.op ? cmp(v, p.op, p.n) : v !== 0;
    }
    case 'item': return itemCount(S, p.id) >= p.n;   // js/items.js count: capped at the stack; a view item reads its field
    case 'ability': return hasAbility(S, p.id);   // js/abilities.js (S-048): sword2 / sword3 / boat compute, the rest read S.abilities
    case 'quest': {
      const q = questStep(S, p.id);
      if (p.op === 'done') return q === 'done';
      if (p.op === 'active') return Number.isInteger(q);
      return q === 'done' || (Number.isInteger(q) && q >= p.n);
    }
    case 'count': return COUNTS[p.name](S) >= p.n;
    case 'boss': return !!obj(S.bosses)[p.key];
    case 'collect': return collected(S, p.collect) >= p.n;
    case 'realm': return realmVisited(S, p.realm);
    case 'in': {
      const realm = ctx.realm || obj(S.realm).id || 'home';
      if (realm !== p.realm) return false;
      if (!p.region) return true;
      const r = typeof ctx.region === 'number' && realm === 'home' ? REGIONS[ctx.region] && REGIONS[ctx.region].id : ctx.region;
      return r === p.region;
    }
    case 'tod': return p.bands.includes(todBand(hourOf(S, ctx)));
    case 'hour': return cmp(hourOf(S, ctx), p.op, p.n);
    case 'ending': return S.ending === true;
    case 'introDone': return S.introDone === true;
    case 'chest': return !!obj(S.chests)[p.id];
    case 'rematch': return rematch.won(S, p.id);
    case 'errand': return errands.state(S, p.id) === p.n;
    case 'errandItems': { const e = errands.get(p.id); return !!e && errands.found(S, e) >= p.n; }
    case 'shopOut': return shop.boughtOut(S);
    case 'carriedSeed': return obj(S.seeds)[p.id] === 1;
    case 'calm': return ctx.calm === true;
    case 'tbc': return ctx.tbc === true;
  }
  return unknown('atom', p.atom);
}
/** the step the `quest:` atoms read: S.quests[id] until js/quests.js sets its stepOf (S-036) */
const savedStep = (S, id) => obj(S.quests)[id];
let questStep = savedStep;
/** fn(S, id) → an integer step, 'done' or undefined (not started); null restores the plain S.quests read */
export function setQuestStep(fn) { questStep = typeof fn === 'function' ? fn : savedStep; }
const hourOf = (S, ctx) => (typeof ctx.hour === 'number' ? ctx.hour : (S.tod || 0) * 24);

/** does condition `cond` hold for save S (ctx = { realm, region, hour, calm, tbc } for in:, tod:, hour, calm and tbc)? Pure */
export function test(S, cond, ctx = {}) {
  if (cond === null || cond === undefined) return true;
  if (Array.isArray(cond)) return cond.every((c) => test(S, c, ctx));
  if (isObj(cond) && Array.isArray(cond.any) && Object.keys(cond).length === 1) return cond.any.some((c) => test(S, c, ctx));
  return holds(S || {}, parse(cond), ctx || {});
}

// ---------------------------------------------------------------- apply
const QUEST_MAX = 63;

/** run `effects` (an effect string or an array of them, in order) on save S → the events to emit. Mutates S */
export function apply(S, effects, ctx = {}) {
  const out = [];
  for (const e of effects == null ? [] : [].concat(effects)) {
    const p = parseEffect(e);
    const ev = (o) => out.push(o);
    const F = S.flags = obj(S.flags);
    switch (p.kind) {
      case 'set': {
        const entry = matchFlag(p.key), prev = F[p.key], had = flagNum(prev) !== 0;
        const value = p.n === null ? true : p.n;
        // never clears or lowers a flag: once set, only a rewritable one changes, and a counter only rises
        const write = !had || (p.n !== null && entry && (entry.rewritable || (entry.kind === 'counter' && p.n > flagNum(prev))));
        if (write && prev !== value) { F[p.key] = value; ev({ ev: 'flag', key: p.key, value }); }
        break;
      }
      case 'inc': F[p.key] = flagNum(F[p.key]) + 1; ev({ ev: 'flag', key: p.key, value: F[p.key] }); break;
      case 'toggle': {
        F[p.key] = flagValue(S, p.key) ? 0 : 1;
        ev({ ev: 'flag', key: p.key, value: F[p.key] });
        break;
      }
      case 'give': {
        const r = giveItem(S, p.id, p.n);
        ev({ ev: 'itemGet', id: p.id, n: r.added });
        if (r.ability) ev({ ev: 'ability', id: r.ability });   // a tool's ability, newly set (S-048)
        if (r.beat) ev({ ev: 'ITEM_BEAT', id: p.id });   // the item-get beat (S-035b: game.itemGetFor), not the bus's EV.ITEM_GET
        break;
      }
      case 'take':
        if (takeable(p.id)) ev({ ev: 'itemTake', id: p.id, n: takeItem(S, p.id, p.n) });   // a tool, key or view item: never
        break;
      case 'gems': {
        const had = S.coins || 0;
        S.coins = Math.max(0, had + p.n);
        ev({ ev: 'gems', n: S.coins - had });
        break;
      }
      case 'heart': ev({ ev: 'heart', maxHp: addHeart(S) }); break;
      case 'ability': {
        const A = S.abilities = obj(S.abilities);
        if (A[p.id] !== true) { A[p.id] = true; ev({ ev: 'ability', id: p.id }); }
        break;
      }
      case 'quest': {
        const Q = S.quests = obj(S.quests), q = Q[p.id];
        let next = q;
        if (p.step === 'start') next = q === undefined ? 0 : q;
        else if (p.step === 'next') next = q === 'done' ? q : Math.min(QUEST_MAX, (Number.isInteger(q) ? q : 0) + 1);
        else next = 'done';
        if (next !== q) { Q[p.id] = next; ev({ ev: 'quest', id: p.id, step: next }); }
        break;
      }
      case 'collect': {   // a second time says nothing
        const petal = p.collect === 'petal' ? givePetal(S, p.key) : null;   // S-072: every sixth is a heart (its beat: tool-run.js itemBeats)
        if (petal) { ev({ ev: 'collect', kind: 'petal', ...petal }); if (petal.heart) ev({ ev: 'heart', maxHp: S.maxHp }); }
        else if (mark(S, p.collect, p.key)) ev({ ev: 'collect', kind: p.collect, key: p.key });
        break;
      }
      case 'travel': {
        const T = S.travel = obj(S.travel);
        if (T[p.key] !== true) { T[p.key] = true; ev({ ev: 'travel', key: p.key }); }
        break;
      }
      case 'scene': ev({ ev: 'scene', id: p.id }); break;
      case 'toast': ev({ ev: 'toast', id: p.id }); break;
      case 'journal': ev({ ev: 'journal', id: p.id }); break;
    }
  }
  return out;
}

// a plushie row's `when` (js/data.js plushieRows, S-045) runs through test(); data.js cannot import this module back
setCondTest(test);
