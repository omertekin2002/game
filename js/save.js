// Save schema: version, fresh state, migration and load-time validation.
// Pure module (no Three.js, DOM or localStorage) so `bun test` can import it. js/game.js does the storage.
import { CFG, SEED_ORDER } from './data.js';

// Bump when the save layout changes, and add a MIGRATIONS step from the previous version.
export const SAVE_VERSION = 9;

// A story flag key (S.flags): letters (camelCase milestones like `wennaAwake`), digits and `:_.-`, 1-48 characters
export const FLAG_KEY = /^[A-Za-z0-9:_.-]{1,48}$/;

// A content id (v8, docs/roadmap/bible/systems.md#save-v8): items, quests, abilities, dungeons, realms, keepsakes, boss
// and plushie keys. Lower case, digits, `_` and `-` (quest ids are `mq-act1`, `ss-07`), then any `:`-separated parts
// (`.` also allowed there); at most ID_MAX characters. normalize checks only this shape, never a content registry (js/content/registry.js serves the
// content lint), so an unknown, renamed or lazily loaded id never deletes progress.
export const ID_RE = /^[a-z0-9_-]+(:[a-z0-9_.-]+)*$/;
export const ID_MAX = 64;
export const isId = (k) => typeof k === 'string' && k.length <= ID_MAX && ID_RE.test(k);
// A travel key (v8 `travel`): `bench:<realm>:<id>`, `gate:<realm>`, `chart:<realm>`. js/content/registry.js re-exports it
export const TRAVEL_KEY = /^(bench|gate|chart):[a-z_]{1,16}(:[a-z0-9_]{1,16})?$/;
// A visited key (v8): home's region index "0".."4", or "<realm>:<regionId>" for any other realm
const isVisitedKey = (k) => /^[0-4]$/.test(k) || (isId(k) && k.includes(':'));
// The collect maps (v9, docs/roadmap/bible/systems.md#save-v9): kind → the keys its map keeps, and `max` when the value is a
// whole number 1..max (else it is just `true`). Here and not in js/content/collect.js (the helpers) because this module
// imports no content. A hollow key is the Hollow's realm id; a petal is `<realm>:p<n>` or an activity's `act-<name>`
export const COLLECT = {
  acorn: { key: /^[a-z_]+:a\d{1,3}$/ },                     // Sleeping Acorns woken
  bottle: { key: /^[a-z_]+:([1-9]|1[0-2])$/ },              // the Bottle Chain, by its number in the chain
  log: { key: /^[a-z_]+:([1-9]|[12]\d|30)$/ },              // Lamp Logs, by their number
  petal: { key: /^([a-z0-9_]+:p\d{1,2}|act-[a-z-]+)$/ },    // heart petals
  vista: { key: /^[a-z_]+:v\d{1,2}$/ },                     // Vistas sketched
  fish: { key: /^fish:[a-z_-]+$/, max: 999 },               // species → how many caught
  hollow: { key: /^hollow_[a-z]+_\d$/ },                    // Hollows cleared
  dash: { key: /^dash:[a-z_]+$/, max: 36000 },              // Clover's Dash courses → the best time in tenths of a second
  dream: { key: /^dream_[a-z]+$/ },                         // Dreams cleared
};
/** may the save's collect[kind] hold `key` with value `v`? (a key is at most ID_MAX characters, like every id) */
export function isCollect(kind, key, v = true) {
  if (!Object.hasOwn(COLLECT, kind) || typeof key !== 'string' || key.length > ID_MAX) return false;
  const c = COLLECT[kind];
  return c.key.test(key) && (c.max ? isInt(v, 1, c.max) : v === true);
}
// The realm a save without a usable one is in: home, at its saved spot (or the Tree)
export const HOME_REALM = 'home';

export function freshState(seed) {
  return {
    v: SAVE_VERSION, seed, hp: CFG.startHp, maxHp: CFG.startHp, coins: 0, potions: 0, swordLevel: 1,
    seeds: { woods: 0, peaks: 0, shores: 0 }, chests: {}, bosses: {}, shopHeart: false, ending: false,
    tod: CFG.startTimeOfDay, visited: {}, introDone: false, controlsSeen: false, playTime: 0, px: null, pz: null, facing: Math.PI,
    errands: {}, shells: {},   // v3: errand id → 1 started / 2 done (data.js ERRANDS); errand item flags: id → true (a rainbow shell picked up, a parade lantern lit)
    plushies: {},              // v4: Miso's guardian plushies bought: guardian id (BOSSES key) → true (data.js PLUSHIES)
    rematches: {},             // v5: guardian rematches won after the bloom: guardian id (BOSSES key) → true (data.js REMATCH)
    secrets: {},               // v6: landmark keepsakes found: keepsake id (data.js SECRETS) → true
    flags: {},                 // v7: story flags, seen lines, gates and choices: key → true | finite number (docs/roadmap/bible/systems.md#flags)
    ...v8Fields(),             // v8: the realm Pip is in and the content containers (docs/roadmap/bible/systems.md#save-v8)
    ...v9Fields(),             // v9: the collectibles found, one map per kind (docs/roadmap/bible/systems.md#save-v9)
  };
}

// The fields v8 adds, empty: Pip in home (px/pz/facing belong to realm.id), and nothing in any container yet
export function v8Fields() {
  return { realm: { id: HOME_REALM, spawn: null }, items: {}, quests: {}, abilities: {}, travel: {}, bestiary: {}, dungeons: {} };
}

// The field v9 adds: an empty map for each of the nine collectible kinds
export function v9Fields() {
  return { collect: Object.fromEntries(Object.keys(COLLECT).map((kind) => [kind, {}])) };
}

// MIGRATIONS[n] turns a version-n save into a version-(n + 1) save. Steps run in order up to SAVE_VERSION.
// Versions 1 and 2 never had a step: 2 was the first version ever written, so a v1 save has no path and is rejected.
export const MIGRATIONS = {
  // v2 → v3: villager errands (Clover's rainbow shells). Every v2 field is kept as it is; nothing has started yet
  2: (s) => ({ ...s, errands: {}, shells: {} }),
  // v3 → v4: Miso's guardian plushies. Every v3 field (errands and their item flags included) is kept; none bought yet
  3: (s) => ({ ...s, plushies: {} }),
  // v4 → v5: guardian rematches after the bloom. Every v4 field (plushies included) is kept; none won yet
  4: (s) => ({ ...s, rematches: {} }),
  // v5 → v6: the landmark keepsakes. Every v5 field (rematches included) is kept; none found yet
  5: (s) => ({ ...s, secrets: {} }),
  // v6 → v7: the generic story flags map. Every v6 field is kept; the flags a v6 save already earned are derived (v7Flags)
  6: (s) => ({ ...s, flags: v7Flags(s) }),
  // v7 → v8: the realm position and the generic content containers. Every v7 field (flags included) is kept; Pip is in home
  7: (s) => ({ ...s, ...v8Fields() }),
  // v8 → v9: the collect maps. Every v8 field is kept; what a v8 save already found (the shipped bottle) normalize carries over.
  // The same bump widens the maxHp clamp 20 → 32 (CFG.maxHp): an older build refuses a v9 save instead of cutting its hearts
  8: (s) => ({ ...s, ...v9Fields() }),
};

// The flags a v6 save has already earned: `bloom` mirrors the shipped `ending`, and each guardian beaten gets its calm
// order and its handover (the scene did not exist yet). The real order is unknown, so SEED_ORDER order stands in.
export function v7Flags(s) {
  const out = {};
  if (s.ending === true) out.bloom = true;
  let n = 0;
  const bosses = isObj(s.bosses) ? s.bosses : {};
  for (const id of SEED_ORDER) {
    if (bosses[id] !== true) continue;
    out['calm:' + id] = ++n;
    out['handover:' + id] = true;
  }
  return out;
}

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const clampNum = (x, lo, hi, dflt) => { const n = num(x); return n === null ? dflt : Math.min(hi, Math.max(lo, n)); };
const wrap01 = (x) => { let t = x % 1; if (t < 0) t += 1; return t >= 1 || t === 0 ? 0 : t; }; // keeps in-range values exact
const flags = (x) => { const o = {}; if (isObj(x)) for (const k of Object.keys(x)) if (x[k]) o[k] = true; return o; };
const isInt = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
// A map whose keys pass `key` and whose values `val` maps to a kept value (undefined drops the entry). A JSON
// `__proto__` key is an own property that ID_RE accepts; assigning it would set the result's prototype, so it is skipped
function idMap(x, val, key = isId) {
  const o = {};
  if (isObj(x)) for (const [k, v] of Object.entries(x)) { if (k === '__proto__' || !key(k)) continue; const w = val(v); if (w !== undefined) o[k] = w; }
  return o;
}
const onlyTrue = (v) => (v === true ? true : undefined);
const truthy = (v) => (v ? true : undefined);

// One dungeon's state (v8, R12 of docs/roadmap/steps/M05-M08.md; dungeons.md#state): only the known fields with the
// right shape are kept, so a sparse entry stays sparse (a dungeon never entered stores nothing). Shape only: no content
// registry is read, so a dungeon this build does not know keeps its state (blocks cells are bounded to 0..255; the
// dungeon checks its own grid on load, js/dungeon-mod.js). Entity ids are the compiler's (`r1:L1`, `r3:&1`): an id of
// letters, digits and the entity glyphs. Opened dungeon chests live in S.chests['<dungeon>:<ent>'], not here
export const ENT_RE = /^[A-Za-z0-9_.-]+(:[A-Za-z0-9_.&%$+*^?!-]+)*$/;
const isEnt = (k) => typeof k === 'string' && k.length <= ID_MAX && ENT_RE.test(k);
const stateVal = (v) => (typeof v === 'boolean' || num(v) !== null || (typeof v === 'string' && v.length <= ID_MAX) ? v : undefined);
function dungeon(x) {
  if (!isObj(x)) return undefined;
  const o = {};
  if (isInt(x.keys, 0, 9)) o.keys = x.keys;
  for (const k of ['bigKey', 'map', 'compass', 'done']) if (typeof x[k] === 'boolean') o[k] = x[k];
  for (const k of ['open', 'lit', 'rooms']) if (isObj(x[k])) o[k] = idMap(x[k], onlyTrue, isEnt);
  if (isObj(x.blocks)) o.blocks = idMap(x.blocks, (c) => (Array.isArray(c) && c.length === 2 && isInt(c[0], 0, 255) && isInt(c[1], 0, 255) ? [c[0], c[1]] : undefined), isEnt);
  if (isObj(x.state)) o.state = idMap(x.state, stateVal, isEnt);
  return o;
}

// Bring a raw save up to SAVE_VERSION. Returns a new object, or null for anything unusable:
// not an object, no integer `v`, `v` newer than SAVE_VERSION, a missing step, or no `seed`.
export function migrate(raw, steps = MIGRATIONS) {
  if (!isObj(raw) || !Number.isInteger(raw.v) || raw.v < 1 || raw.v > SAVE_VERSION || raw.seed == null) return null;
  let s;
  try {
    s = structuredClone(raw);
    for (let v = s.v; v < SAVE_VERSION; v++) {
      const step = steps[v];
      if (typeof step !== 'function') return null;
      s = step(s);
      if (!isObj(s)) return null;
      s.v = v + 1;
    }
  } catch (e) {
    return null;
  }
  return s.seed == null ? null : s;
}

// Fill missing fields from freshState and coerce or clamp the known ones, so the game can always start.
// Valid values pass through unchanged; unknown extra fields are kept.
export function normalize(s, seed) {
  const f = freshState(seed);
  if (!isObj(s)) return f;
  const out = { ...f, ...s, v: SAVE_VERSION };
  out.seed = num(s.seed) ?? seed;
  out.maxHp = Math.floor(clampNum(s.maxHp, CFG.startHp, CFG.maxHp, f.maxHp));
  out.hp = Math.floor(clampNum(s.hp, 1, out.maxHp, out.maxHp));
  out.coins = Math.floor(clampNum(s.coins, 0, Number.MAX_SAFE_INTEGER, 0)) + Math.floor(clampNum(s.owed, 0, 9999, 0));   // owed: a chest's gems still on the floor
  delete out.owed;                                                                                                       // (js/game.js saveData), paid here
  out.potions = Math.floor(clampNum(s.potions, 0, CFG.potionMax, 0));
  out.swordLevel = num(s.swordLevel) !== null && s.swordLevel >= 2 ? 2 : 1;
  out.seeds = { ...f.seeds };
  if (isObj(s.seeds)) for (const id of SEED_ORDER) out.seeds[id] = Math.round(clampNum(s.seeds[id], 0, 2, 0));
  out.chests = flags(s.chests);
  out.shells = flags(s.shells);
  // v8: the guardian and keepsake maps keep the bare v6 ids (all of them ID_RE ids) and any other ID_RE key, so new
  // realms' bosses (`<arena realm>:<boss>`), plushies (`plush:mote`) and keepsakes (`<realm>:k<n>`) survive
  out.bosses = idMap(s.bosses, truthy);         // as flags
  out.plushies = idMap(s.plushies, onlyTrue);   // true only
  out.rematches = idMap(s.rematches, truthy);   // as flags
  out.secrets = idMap(s.secrets, onlyTrue);     // true only
  out.visited = idMap(s.visited, truthy, isVisitedKey);   // home's "0".."4" and "<realm>:<regionId>", as flags
  // v8 containers: shape-only (docs/roadmap/bible/systems.md#save-v8)
  out.items = idMap(s.items, (v) => (Number.isInteger(v) && v >= 1 ? Math.min(v, 999) : undefined));   // count 1-999
  out.quests = idMap(s.quests, (v) => (v === 'done' || isInt(v, 0, 63) ? v : undefined));            // step 0-63 or 'done'
  out.abilities = idMap(s.abilities, onlyTrue);
  out.travel = idMap(s.travel, onlyTrue, (k) => TRAVEL_KEY.test(k));
  out.bestiary = idMap(s.bestiary, (v) => (Number.isInteger(v) && v >= 0 ? Math.min(v, 9999) : undefined));   // times poofed / calmed
  out.dungeons = idMap(s.dungeons, dungeon);
  // v9: each kind keeps only its own keys and values; a kind this build does not know is dropped
  const found = isObj(s.collect) ? s.collect : {};
  out.collect = {};
  for (const kind of Object.keys(COLLECT)) {
    out.collect[kind] = {};
    if (isObj(found[kind])) for (const [k, v] of Object.entries(found[kind])) if (isCollect(kind, k, v)) out.collect[kind][k] = v;
  }
  // the shipped keepsake bottle is number 12 of the chain, whenever it was opened
  if (out.secrets.bottle === true) out.collect.bottle['home:12'] = true;
  out.flags = {};
  if (isObj(s.flags)) {   // valid keys only, each true or a finite number (0 included); anything else is dropped
    for (const [k, v] of Object.entries(s.flags)) if (FLAG_KEY.test(k) && (v === true || (typeof v === 'number' && Number.isFinite(v)))) out.flags[k] = v;
  }
  out.errands = {};
  if (isObj(s.errands)) for (const k of Object.keys(s.errands)) { const n = Math.round(clampNum(s.errands[k], 0, 2, 0)); if (n > 0) out.errands[k] = n; }
  for (const k of ['shopHeart', 'ending', 'introDone', 'controlsSeen']) out[k] = !!s[k];
  out.tod = wrap01(num(s.tod) ?? f.tod);
  out.playTime = clampNum(s.playTime, 0, Number.MAX_VALUE, 0);
  const px = num(s.px), pz = num(s.pz);
  out.px = px !== null && pz !== null ? px : null;
  out.pz = px !== null && pz !== null ? pz : null;
  out.facing = s.facing === null ? null : num(s.facing) ?? f.facing;
  // v8: px/pz/facing belong to realm.id. A well-formed id is kept even when this build has no such realm (Continue
  // starts at the Tree in home for that session; js/game.js). A malformed or missing realm → home, and the position,
  // which belongs to no known realm, is dropped so Pip lands at the Tree.
  const r = s.realm;
  if (isObj(r) && isId(r.id)) {
    out.realm = { id: r.id, spawn: typeof r.spawn === 'string' && r.spawn.length >= 1 && r.spawn.length <= 24 ? r.spawn : null };
  } else {
    out.realm = { id: HOME_REALM, spawn: null };
    out.px = out.pz = null;
  }
  return out;
}

// migrate then normalize; null when the save can't be used (treat as "no save").
export function loadSave(raw, seed, steps = MIGRATIONS) {
  const s = migrate(raw, steps);
  return s ? normalize(s, seed) : null;
}
