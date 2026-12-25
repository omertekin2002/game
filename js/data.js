// Tunables + content tables: regions, enemies, bosses, NPC dialogue, shop, signs.
import { THORNS, thornCut } from './gates.js';
import { BOSS_DEFS, hpMax } from './boss/rules.js';
import { KEEPSAKES, keepsakeRealm, landKeepsake } from './content/keepsakes.js';
import { DUSKWICK_DARK, DUSKWICK_ENEMIES, DUSKWICK_SPAWNS } from './realms/duskwick/enemies.js';

export const CFG = {
  seed: 7151,
  playerSpeed: 4.4,            // base run (RULINGS); the movement numbers live in TUNE.move (WP3)
  playerAccel: 38,
  playerDecel: 30,
  playerR: 0.32,
  swingTime: 0.3,
  reachWood: 1.6,
  reachShiny: 2.0,
  dashTime: 0.2,
  dashSpeed: 13,
  dashCooldown: 0.55,
  hurtIframes: 1.0,
  startHp: 6,
  maxHp: 32,                   // the clamp (save v9, js/save.js), not what the game hands out
  potionMax: 3,
  pickupMagnet: 2.5,
  pickupLife: 12,
  dayLength: 480,
  startTimeOfDay: 0.4,
  autosave: 30,
  maxEnemies: 8,
  spawnMinDist: 14,
  despawnDist: 44,
  bushRespawn: 180,
  grassRespawn: 120,
  potRespawn: 240,
};

// The storage key stays fixed so existing saves keep loading. The save's schema version is its `v` field
// (SAVE_VERSION in js/save.js), not the "v2" in this name: bump SAVE_VERSION and add a migration instead.
export const SAVE_KEY = 'starseed-isle-save-v2';
// The untouched save string from before its last migration (js/game.js continueGame writes it; nothing reads it yet)
export const SAVE_BAK_KEY = 'starseed-isle-save-v2-bak';

export const REGION = { VILLAGE: 0, WOODS: 1, PEAKS: 2, SHORES: 3, MEADOW: 4 };
export const REGIONS = [
  { id: 'village', name: 'Sprout Village', sub: 'Home of the Great Tree', music: 'village', ambient: 'fluff', enemies: [], max: 0 },
  { id: 'woods', name: 'Whispering Woods', sub: 'Mind the mushrooms', music: 'woods', ambient: 'leaves', enemies: [['mushroom', 4], ['bat', 3], ['slime', 3]], max: 7 },
  { id: 'peaks', name: 'Frostcap Peaks', sub: 'Bring a scarf!', music: 'peaks', ambient: 'snow', enemies: [['snowpuff', 1]], max: 6 },
  { id: 'shores', name: 'Sunny Shores', sub: 'Sand, sea and snippy crabs', music: 'shores', ambient: 'sea', enemies: [['crab', 1]], max: 6 },
  { id: 'meadow', name: 'Bloom Meadow', sub: 'Flowers, ponds and secrets', music: 'meadow', ambient: 'butterflies', enemies: [['bee', 3], ['slime', 4]], max: 6 },
];

// name: the HUD's display name (C5); emerge: how a visible spawn appears (C16, 'spawn' → this); archetype: its behaviour
// (js/ai/, S-040) and params: overrides of that module's defaults (empty: the defaults are the shipped numbers); model:
// the manifest / enemyDef model key; gems: the drop (a gem with this chance, worth one of the values); poof: the poof
// colour; realm: its asset bundle tag; lore, tip, card: its Bestiary page (S-046, js/bestiary.js): Hoot's note and
// Clover's crayon (text ids, js/text/en/best.js) and its card (a ui manifest key); from: the story flag that brings its
// Bestiary page (before it only a creature Pip has seen is listed); voice: sounds of its own over its archetype's ({ wind:
// the wind-up, shy: a flinch }); body: its own { hurtY, glint, aura } over its archetype's (S-089). `archetype` is a code
// word and never shown. Bible: docs/roadmap/bible/creatures.md#archetypes
export const GEMS = { chance: 0.45, values: [1, 1, 3, 3, 5] };   // the six home species' shared drop (KEEP)
export const TIER1 = { chance: 0.45, values: [1, 3] };   // gem tier 1 (creatures.md#poof), the Interlude's and Act II's species
// S-042: archetypes a map places (atlas or dungeon anchors, mimic slots) and spawn tables never roll (js/spawn.js; the
// content lint fails a spawn table that names one). Bible: creatures.md#archetype-table
export const PLACED_ARCHETYPES = new Set(['turret', 'mimic']);
export const ENEMY = {
  slime: { hp: 2, r: 0.42, flying: false, name: 'Jelly Slime', emerge: 'ground', archetype: 'hopper', params: {}, model: 'slime', gems: GEMS, poof: 0xc8f0a0, realm: 'home', lore: 'best.slime.hoot', tip: 'best.slime.clover', card: 'card_slime' },
  mushroom: { hp: 3, r: 0.42, flying: false, name: 'Grumpy Shroomlet', emerge: 'ground', archetype: 'shooter', params: {}, model: 'mushroom', gems: GEMS, poof: 0xffd0c8, realm: 'home', lore: 'best.mushroom.hoot', tip: 'best.mushroom.clover', card: 'card_mushroom' },
  bat: { hp: 1, r: 0.38, flying: true, name: 'Dozy Bat', emerge: 'sky', archetype: 'swooper', params: {}, model: 'bat', gems: GEMS, poof: 0xd8c0f0, realm: 'home', lore: 'best.bat.hoot', tip: 'best.bat.clover', card: 'card_bat' },
  bee: { hp: 2, r: 0.36, flying: true, name: 'Buzzy Bee', emerge: 'bush', archetype: 'diver', params: {}, model: 'bee', gems: GEMS, poof: 0xfff0a0, realm: 'home', lore: 'best.bee.hoot', tip: 'best.bee.clover', card: 'card_bee' },
  crab: { hp: 3, r: 0.48, flying: false, name: 'Snippy Crab', emerge: 'ground', archetype: 'charger', params: {}, model: 'crab', gems: GEMS, poof: 0xffc8a0, realm: 'home', lore: 'best.crab.hoot', tip: 'best.crab.clover', card: 'card_crab' },
  snowpuff: { hp: 2, r: 0.45, flying: true, name: 'Snowpuff', emerge: 'sky', archetype: 'lobber', params: {}, model: 'snowpuff', gems: GEMS, poof: 0xffffff, realm: 'home', lore: 'best.snowpuff.hoot', tip: 'best.snowpuff.clover', card: 'card_snowpuff' },
  // S-058: the shy little light of dark places (creatures.md#enemy-dimling): only lamplight makes it solid
  dimling: { hp: 2, r: 0.40, flying: true, name: 'Dimling', emerge: 'fade', archetype: 'ghost', params: { drift: 1.2, bumpWind: 0.65, bump: 3, bumpT: 0.3, shyBack: 1.0, tier: 1, alt: [0.4, 1.2] }, model: 'dimling', gems: TIER1, poof: 0xffd98a, realm: 'home', lore: 'best.dimling.hoot', tip: 'best.dimling.clover', card: 'card_dimling', from: 'wennaAwake', voice: { wind: 'dimChime', shy: 'dimSqueak' } },
};
/** S-058: what a realm's dark places roll (realm id → a region table's { enemies, max }; creatures.md#spawn-tables): home's
 *  grottos, caves and hollows, from S-073 and S-077. Nothing on the home island itself reads it; a dungeon's waves name
 *  their species on the map. S-089: a land with dark cells (W.dark) rolls its row inside them (js/spawn.js) */
export const DARK_SPAWNS = { home: { enemies: [['dimling', 1]], max: 3 }, duskwick: DUSKWICK_DARK };
/** S-089: what a land's regions roll, by its REALMS entry's `enemies` key: region id → { enemies, max }
 *  (js/realms/world-realm.js lays them over the recipe's region rows) */
export const REALM_SPAWNS = { duskwick: DUSKWICK_SPAWNS };
// the lands' own species (js/realms/<land>/enemies.js): the shape above, `gems` a gem tier
const TIERS = { 1: TIER1 };
for (const own of [DUSKWICK_ENEMIES]) for (const [id, d] of Object.entries(own)) ENEMY[id] = { ...d, gems: TIERS[d.gems] };

export const SEED_ORDER = ['woods', 'peaks', 'shores'];
export const SEEDS = {
  woods: { key: 'seed_forest', name: 'Woods Starseed', color: 0x9be86a, glow: 0xc8ff8a, css: '#8be07a' },
  peaks: { key: 'seed_frost', name: 'Frost Starseed', color: 0x8fd8ff, glow: 0xc8f0ff, css: '#9fdcff' },
  shores: { key: 'seed_sea', name: 'Sea Starseed', color: 0xff9f9a, glow: 0xffd0c8, css: '#ff9f8f' },
};

export const BOSSES = {
  woods: { name: 'Grumble Shroom', title: 'Grumpy Guardian of the Whispering Woods', key: 'boss_shroom', hp: 48 },
  shores: { name: 'Captain Pinch', title: 'Snippy Skipper of the Sunny Shores', key: 'boss_crab', hp: 48 },
  peaks: { name: 'Frostbun', title: 'Chilly Champion of Frostcap Peaks', key: 'boss_frost', hp: 50 },
};

// The Catchers' handover (S-005, S-006; story.md #I.2): a guardian with an entry here sits down after its first win
// instead of bursting, says these lines and hands its Starseed over; `t` is the text id. All three Catchers have one, so
// no guardian's first win drops a Starseed pick-up any more. Since S-034 the scenes handover-<id>
// (js/content/scenes/home.js) say them from js/text/en/home.js; the texts here stay as the word-for-word reference
export const HANDOVER = {
  woods: [
    { t: 'home.handover.woods.1', text: 'Hmph. Fine. FINE. Take it.' },
    { t: 'home.handover.woods.2', text: 'The little ones were scared of the dark, you know. Since she went droopy, the woods stopped glowing. That seed lit them right up.' },
    { t: 'home.handover.woods.3', text: 'Bring it home. Tell her Grumble kept it warm.' },
  ],
  shores: [
    { t: 'home.handover.shores.1', text: 'Belay that! ...Aye, aye. Ye\'ve a kind hand, I\'ll give ye that.' },
    { t: 'home.handover.shores.2', text: 'My lamp went dark the night she wilted, and Nell Pelliwick\'s boat is still out past the reef. A skipper doesn\'t let a lamp go out with a boat at sea.' },
    { t: 'home.handover.shores.3', text: 'Take it to the Tree. She\'ll want a light to come home by.' },
  ],
  peaks: [
    { t: 'home.handover.peaks.1', text: 'Brrr-rrr... no. Mine.' },
    { t: 'home.handover.peaks.2', text: 'It was shivering when it landed. Seeds catch cold. Everyone knows that. I hugged it all night.' },
    { t: 'home.handover.peaks.3', text: 'You will keep it warm? Promise? ...Hop to it, then.' },
  ],
};
// What a sitting Catcher says to Talk until the bloom (interact.js talkCatcher, through t(), S-034): `placed` once its
// seed is in the pedestal, else the `before` lines in turn (a runtime counter, not saved)
export const CATCHER_TALK = {
  woods: {
    placed: [{ t: 'home.catcher.woods.placed', text: 'Look. They glow on their own again. I am still grumpy. On principle.' }],
    before: [
      { t: 'home.catcher.woods.before.1', text: 'Still here. Don\'t make a thing of it.' },
      { t: 'home.catcher.woods.before.2', text: 'The little ones keep asking where the glow went. I told them a kind hand has it. Hmph.' },
    ],
  },
  shores: {
    placed: [{ t: 'home.catcher.shores.placed', text: 'The lamp\'s burnin\' by day an\' all now. Won\'t stop till Nell\'s home, an\' neither will I.' }],
    before: [
      { t: 'home.catcher.shores.before.1', text: 'I\'m restin\' me claws, is all. Ye go on.' },
      { t: 'home.catcher.shores.before.2', text: 'Keep an eye on the sea for me, would ye? Look for a little lantern.' },
    ],
  },
  peaks: {
    placed: [{ t: 'home.catcher.peaks.placed', text: 'Can feel the spring from up here. Warrrm. Good seed.' }],
    before: [
      { t: 'home.catcher.peaks.before.1', text: 'Mmm. Sleepy now.' },
      { t: 'home.catcher.peaks.before.2', text: 'You are keeping it warm? Good. Good little bun.' },
    ],
  },
};

// Guardian rematches after the bloom (opt-in: a napping guardian is woken with Use, never by walking in). Harder, still
// fair: hpK × its first-fight HP (rounded: 48 → 60, Frostbun 50 → 63), enraged from `enrage` of its HP (first fights:
// half), the same moves and wind-ups. The first rematch win per guardian gives `gems` once (S.rematches[id], save v5);
// no Starseed drops. js/fight.js runs it, js/bosses.js reads the numbers
export const REMATCH = { hpK: 1.25, enrage: 0.75, gems: 40 };

export const SHOP = [
  { id: 'potion', name: 'Potion', price: 25, icon: 'potion', desc: 'Heals every heart. Carry up to 3.' },
  { id: 'heart', name: 'Heart Container', price: 120, icon: 'heart_container', desc: '+1 max heart. Only one in stock!' },
  { id: 'sword', name: 'Shiny Sword', price: 150, icon: 'sword_shiny', desc: 'Double damage, longer reach, extra sparkly.' },
];

// Miso's keepsakes: one plushie per guardian (BOSSES key `boss`), a gem sink once the shop is bought out. In stock once
// the Heart Container and the Shiny Sword are both sold and its guardian is beaten; one of each. A bought one is a flag in
// the save (S.plushies[key] = true, save v4) and sits on Miso's counter (scenery.setPlushie). Same order as BOSSES.
// S-045: `key` is the S.plushies key (a Catcher's is its boss id); every other boss def's `plushie` follows these rows
// (plushieRows)
export const PLUSHIES = [
  { id: 'plush_woods', key: 'woods', boss: 'woods', name: 'Grumble Shroom plushie', price: 80, icon: 'boss_shroom', desc: 'Squishy, and only a little grumpy. Stitched by Miso.', got: 'A Grumble Shroom plushie! He is grumbling softly. Mrrow~' },
  { id: 'plush_shores', key: 'shores', boss: 'shores', name: 'Captain Pinch plushie', price: 80, icon: 'boss_crab', desc: 'Felt claws and a tiny hat. Only pinches hugs.', got: 'A Captain Pinch plushie! Snip snip, purr purr~' },
  { id: 'plush_peaks', key: 'peaks', boss: 'peaks', name: 'Frostbun plushie', price: 80, icon: 'boss_frost', desc: 'Cool to the touch, warm to the heart.', got: 'A Frostbun plushie! Brr-illiant. Mrrow~' },
];
/** a boss def plushie's price when its row names none (systems.md#economy) */
export const PLUSH_PRICE = 100;

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const beaten = (S, id) => isObj(S && S.bosses) && S.bosses[id] === true;
const plushGot = (S, id) => isObj(S && S.plushies) && S.plushies[id] === true;
const flagOn = (S, k) => isObj(S && S.flags) && (S.flags[k] === true || (typeof S.flags[k] === 'number' && S.flags[k] !== 0));
const isCatcher = (key) => typeof key === 'string' && Object.hasOwn(BOSSES, key);
const defOf = (key) => (typeof key === 'string' && Object.hasOwn(BOSS_DEFS, key) ? BOSS_DEFS[key] : null);
/** may the tracker speak of boss `key` to save S (S-061b)? A def with `from`, a story flag, waits for that flag, or until he is calmed: what
 *  a hidden dungeon holds is no missing row of a finished island. Without S: every one */
const told = (S, key) => { const d = defOf(key); return !S || !d || !d.from || flagOn(S, d.from) || beaten(S, key); };

// A plushie row's `when` other than its boss beaten is a js/cond.js condition. cond.js imports this module, so it hands
// its test in at import (setCondTest), as js/quests.js hands cond.js its quest steps
let condTest = null;
/** cond.js: the condition test a plushie row's `when` runs through */
export function setCondTest(fn) { condTest = fn; }

/** Miso's plushie rows: the shipped PLUSHIES (LOCKED, 80 gems), then every other registered boss def's `plushie` (price
 *  PLUSH_PRICE unless it names one; key, boss and when default to the boss key and its beaten flag), in def order. With a
 *  save S, only of the bosses it may know of (`told`): the tracker's total */
export function plushieRows(S = null) {
  const out = PLUSHIES.slice();
  for (const key in BOSS_DEFS) {
    const def = BOSS_DEFS[key], p = def.plushie;
    if (!p || isCatcher(key) || !told(S, key)) continue;
    const k = p.key || key;
    out.push({ id: p.id || 'plush:' + k, key: k, boss: key, name: p.name || def.name + ' plushie', price: p.price ?? PLUSH_PRICE,
      icon: p.icon || def.model, desc: p.desc, got: p.got, ...(p.when != null ? { when: p.when } : {}) });
  }
  return out;
}
/** is plushie row `p` on sale on save S (besides the shop being bought out): its `when`, else its boss beaten */
const plushOn = (S, p) => (p.when == null ? beaten(S, p.boss || p.key) : !!condTest && condTest(S, p.when));

/** Miso's stock rules, pure so `bun test` covers them: ui.js renders and navigates shop.items(S) and buys through
 *  shop.check, interact.js (buy) applies a purchase */
export const shop = {
  /** the plushies unlock once the Heart Container and the Shiny Sword are both sold */
  boughtOut: (S) => !!S && S.shopHeart === true && S.swordLevel >= 2,
  /** the rows to show, in order: the three base items, then each plushie row on sale (plushieRows: a beaten guardian's,
   *  then every other def's whose `when` holds) once the shop is bought out */
  items: (S) => (shop.boughtOut(S) ? SHOP.concat(plushieRows().filter((p) => plushOn(S, p))) : SHOP.slice()),
  /** 'ok' (can be bought) | 'sold' (one of a kind, already bought) | 'full' (potion pockets full) */
  state(item, S) {
    if (item.id === 'potion') return S.potions >= CFG.potionMax ? 'full' : 'ok';
    if (item.id === 'heart') return S.shopHeart ? 'sold' : 'ok';
    if (item.id === 'sword') return S.swordLevel >= 2 ? 'sold' : 'ok';
    if (item.key) return plushGot(S, item.key) ? 'sold' : 'ok';
    return 'ok';
  },
  /** why a buy is refused ('sold' | 'full' | 'poor', a missing gem count is poor) or 'ok' */
  check(item, S) {
    const st = shop.state(item, S);
    if (st !== 'ok') return st;
    return (S.coins || 0) < item.price ? 'poor' : 'ok';
  },
  /** plushies bought (the tracker's row): only plushie row keys, only true flags */
  plushies: (S) => plushieRows().filter((p) => plushGot(S, p.key)).length,
  /** the three guardian plushies bought (Miso's "all three" line, the `plushies` condition count) */
  guardianPlushies: (S) => PLUSHIES.filter((p) => plushGot(S, p.key)).length,
  /** the plushies of anyone but the three guardians, bought: Miso's counter has no place for those */
  newPlushies: (S) => shop.plushies(S) - shop.guardianPlushies(S),
  /** plushies on sale right now (shown and not bought yet), and of those the ones of anyone but the three guardians */
  inStock: (S) => shop.items(S).filter((it) => it.key && !plushGot(S, it.key)).length,
  newInStock: (S) => shop.items(S).filter((it) => it.key && !PLUSHIES.includes(it) && !plushGot(S, it.key)).length,
};

/** boss `key`'s rematch numbers { hpK, enrage, gems, verb? }: its def's, else a Catcher's REMATCH (bun tests run the
 *  rules without the boss modules), else null (no rematch) */
const rematchOf = (key) => { const d = defOf(key); return d ? d.rematch || null : isCatcher(key) ? REMATCH : null; };
/** a def's rematch HP: round(hpK × hpMax(def)) (hpK REMATCH's without def.rematch). js/boss/defs.js startHp reads it */
export const rematchHp = (def) => Math.round((def.rematch ? def.rematch.hpK : REMATCH.hpK) * hpMax(def));
/** every boss key with a rematch: the Catchers (BOSSES order), then the other registered defs with `rematch` (with a save S:
 *  those it may know of) */
const rematchKeys = (S = null) => Object.keys(BOSSES).concat(Object.keys(BOSS_DEFS).filter((k) => !isCatcher(k) && BOSS_DEFS[k].rematch && told(S, k)));

/** rematch rules, pure so `bun test` covers them (fight.js applies them). A Catcher naps for a rematch after the ending;
 *  any other boss with `rematch` once Pip has left its realm after its handover (flag nap:<key>, napOnLeave) */
export const rematch = {
  /** a boss naps for a rematch: a Catcher after the ending, once it is beaten (it always is by then); any other def with
   *  a rematch once it is beaten and napping (flag nap:<key>) */
  available: (S, id) => {
    if (!S) return false;
    if (isCatcher(id)) return S.ending === true && beaten(S, id);
    return !!rematchOf(id) && beaten(S, id) && flagOn(S, 'nap:' + id);
  },
  /** a calmed boss that is no Catcher naps once Pip has left its realm, with a rematch or without (S-061a) */
  naps: (S, id) => !!defOf(id) && !isCatcher(id) && beaten(S, id) && flagOn(S, 'nap:' + id),
  /** a rematch boss's HP: round(hpK × hpMax) (a Catcher: REMATCH.hpK × its first-fight HP, rounded), null without one */
  hp: (id) => { const d = defOf(id) || (isCatcher(id) ? { id, hp: BOSSES[id].hp, rematch: REMATCH } : null); return d && d.rematch ? rematchHp(d) : null; },
  /** has Pip won this boss's rematch (its one-time reward taken) */
  won: (S, id) => isObj(S && S.rematches) && S.rematches[id] === true,
  /** every boss with a rematch, the Catchers first (with a save S: those it may know of) */
  keys: (S = null) => rematchKeys(S),
  /** rematches won (the tracker's row): every boss with a rematch, only true flags */
  count: (S) => rematchKeys().filter((id) => rematch.won(S, id)).length,
  /** how many bosses have a rematch (the tracker's total for save S: the three Catchers until it may know of more) */
  total: (S = null) => rematchKeys(S).length,
  /** the three guardians' rematches won (Elder Shellby's "every guardian" line, the `rematches` condition count) */
  guardians: (S) => Object.keys(BOSSES).filter((id) => rematch.won(S, id)).length,
  /** a rematch win: the first one per boss sets S.rematches[id] and adds its rematch gems to S.coins → the gems given
   *  (0 on a repeat win or a boss without a rematch, which changes nothing). Mutates S */
  win(S, id) {
    const r = rematchOf(id);
    if (!r || rematch.won(S, id)) return 0;
    S.rematches = { ...(isObj(S.rematches) ? S.rematches : {}), [id]: true };
    S.coins = (S.coins || 0) + r.gems;
    return r.gems;
  },
  /** a beaten boss sits in its arena (talks, never fights): a Catcher after its handover until the bloom; any other def
   *  with a handover until it naps */
  sits: (S, id) => {
    if (isCatcher(id)) return !!S && !S.ending && !!HANDOVER[id];
    const d = defOf(id);
    return !!d && !!d.handover && !flagOn(S, 'nap:' + id);
  },
  /** Pip left realm `prev` (EV.REALM, the quests module): every non-Catcher def of that realm with a rematch or a handover whose
   *  handover is done (flag handover:<key>; beaten, for a def without a handover) starts napping (sets nap:<key>) →
   *  the keys set. Mutates S */
  napOnLeave(S, prev) {
    const out = [];
    if (!isObj(S) || typeof prev !== 'string') return out;
    for (const key in BOSS_DEFS) {
      const d = BOSS_DEFS[key];
      if (isCatcher(key) || d.realm !== prev || !(d.rematch || d.handover) || !beaten(S, key) || flagOn(S, 'nap:' + key)) continue;
      if (d.handover && !flagOn(S, 'handover:' + key)) continue;
      if (!isObj(S.flags)) S.flags = {};
      S.flags['nap:' + key] = true;
      out.push(key);
    }
    return out;
  },
};

// Landmark keepsakes: one small hidden thing tucked round the back of each region landmark (W.landmarks id `landmark`;
// the Great Tree has none). World.placeSecrets puts each just outside its landmark's collider ring, on the side away
// from the region's path (the lighthouse's: toward the sea); the cairn's needle summit is too steep to walk up to, so
// its stone sits as close below it as Pip can stand. Use reads its lines like a sign and gives `gems` once;
// found ones are flags in the save (S.secrets[id] = true, save v6). Nothing on the compass or the map points at them;
// Digby hints at them once the first Starseed is home.
//  verb / label: the crosshair prompt ('Look · Something glowing': the name stays a surprise until it is read); keep: stays in the
//  world once found, in its opened look (the bottle), instead of disappearing
export const SECRETS = [
  {
    id: 'acorn', landmark: 'woods', name: 'Glowing acorn', label: 'Something glowing', verb: 'Look', gems: 25,
    lines: ['A little acorn, glowing softly, tucked in a hollow of the giant mushroom\'s roots.', 'Long ago, the Great Tree dropped acorns like this one all over the isle. This one never quite fell asleep.'],
  },
  {
    id: 'stone', landmark: 'peaks', name: 'Humming crystal stone', label: 'Something humming', verb: 'Look', gems: 25,
    lines: ['A loose crystal stone that rolled down from the cairn, humming a slow, sleepy tune. It sounds a lot like the Starseeds do.', 'Scratched on its back, very small: "We carried the first Starseed up here to see the stars. It liked them."'],
  },
  {
    id: 'bottle', landmark: 'shores', name: 'Message in a bottle', label: 'A bottle', verb: 'Open', gems: 25, keep: true,
    lines: ['A message in a bottle, wedged against the lighthouse wall on the sea side! The paper inside is salty and curled.', '"To whoever finds this: the Great Tree sneezes about once every hundred years. Keep a hanky handy. P.S. The crabs are friendlier than they look."'],
  },
  {
    id: 'pouch', landmark: 'meadow', name: 'Tiny seed pouch', label: 'A tiny pouch', verb: 'Look', gems: 25,
    lines: ['A tiny seed pouch, tucked against the windmill\'s stone footing. The stitching says "For Spring".', 'The seeds inside are the same gold as the Great Tree\'s blossoms. Someone has been planting little bits of the Tree all over the meadow.'],
  },
];
/** the Catchers' kind reasons, seen beside their arenas before the fight (S-004, world.js placeReasons; story.md #I.2):
 *  the `[E] Look` text on each Catcher's main prop. `kind` is the W.reasons item that answers Look (the middle
 *  night-light, the door tally, the snow cradle); `t` is the text id. Reading sets no flag and gives nothing */
export const REASONS = [
  { id: 'grumble', boss: 'woods', kind: 'nightlight', name: 'Night-lights', t: 'home.reason.grumble', text: 'Three tiny night-lights, none of them lit. Somebody small must sleep near here.' },
  { id: 'pinch', boss: 'shores', kind: 'tally', name: 'Chalk marks', t: 'home.reason.pinch', text: 'Chalk marks on the door, one for every night. Somebody is counting.' },
  { id: 'frost', boss: 'peaks', kind: 'cradle', name: 'Snow cradle', t: 'home.reason.frost', text: 'A little nest of snow, smoothed round like a cradle. It\'s still warm in the middle.' },
];
/** the REASONS entry a W.reasons item answers Look with (only the middle night-light of Grumble's three), or null */
export const reasonFor = (it) => (it && (it.kind !== 'nightlight' || it.id === 'home:reason-grumble-2') ? REASONS.find((r) => r.kind === it.kind) || null : null);
/** keepsake rules, home's landmark ones and every other land's (S-082b, js/content/keepsakes.js), pure so `bun test` covers them
 *  (interact.js applies a find) */
export const secrets = {
  /** the SECRETS or KEEPSAKES entry with this id, or null (the latter's texts are text ids: js/text/index.js txt) */
  get: (id) => SECRETS.find((s) => s.id === id) || landKeepsake(id),
  /** has Pip found this keepsake */
  got: (S, id) => isObj(S && S.secrets) && S.secrets[id] === true,
  /** home's keepsakes found (the tracker's row): only SECRETS ids, only true flags */
  count: (S) => SECRETS.filter((s) => secrets.got(S, s.id)).length,
  /** the count a find says, "Secret found n/N" → { n, total }: of every land's that a player can look for now, `open(realm)`
   *  (a land nobody may enter yet is not in it), and any he has found all the same */
  tally(S, open = () => false) {
    const all = [...SECRETS, ...KEEPSAKES].filter((s) => { const r = keepsakeRealm(s.id); return r === 'home' || open(r) || secrets.got(S, s.id); });
    return { n: all.filter((s) => secrets.got(S, s.id)).length, total: all.length };
  },
  /** Pip finds a keepsake: the first time sets S.secrets[id] and adds its gems to S.coins → the gems given (0 on a
   *  repeat or an unknown id, which change nothing). Mutates S */
  find(S, id) {
    const s = secrets.get(id);
    if (!s || secrets.got(S, id)) return 0;
    S.secrets = { ...(isObj(S.secrets) ? S.secrets : {}), [id]: true };
    S.coins = (S.coins || 0) + s.gems;
    return s.gems;
  },
};

// ---------------- dialogue ----------------
const found = (S) => SEED_ORDER.filter((k) => S.seeds[k] > 0).length;
const placed = (S) => SEED_ORDER.filter((k) => S.seeds[k] === 2).length;
export const progress = { found, placed, carried: (S) => found(S) - placed(S) };

// ---------------------------------------------------------------- Shellby's instalments (story.md #shellby-instalments)
// The myth, told in pieces keyed to how many Starseeds are home, never to which (every order works). One box, prepended
// once to Shellby's lines on a Talk and marked heard in S.flags[key]. `when(S)` is the condition before the bloom; after
// it, every unheard one is told in key order, one per Talk, with `bloomText` where one exists. Since S-033a the game
// tells them through the prepend entries home.shellby.inst* (js/content/dialogue/home.js); this table and
// shellbyInstalment stay as the reference tests/dialogue-port.test.js replays.
// The dialogue box has no italic markup, so "Still here," ships without the bible's *asterisks*.
export const INSTALMENTS = [
  {
    key: 'inst:1', t: 'home.npc.shellby.inst.1', when: (S) => placed(S) === 1,
    text: 'Do you know why she sneezes, dear? The old songs say she came down from the sky, long ago. Every hundred years she misses it, and she sneezes her light up toward the stars, like a letter. Still here, it says.',
  },
  {
    key: 'inst:2', t: 'home.npc.shellby.inst.2', when: (S) => placed(S) === 2,
    text: 'The guardians aren\'t thieves, little sprout. They\'re catchers. They catch what flies so the sky doesn\'t keep it, and they hold it one night for a kind hand. I think they just got... attached.',
  },
  {
    key: 'inst:3', t: 'home.npc.shellby.inst.3', when: (S) => placed(S) < 3 && found(S) === 3,
    text: 'Last time she sneezed, someone very small carried her seeds home. Smaller than you, even. ...Well. Go on, then.',
    bloomT: 'home.npc.shellby.inst.3b',
    bloomText: 'Last time she sneezed, someone very small carried her seeds home. Smaller than you, even. ...Well. Never mind me.',
  },
];
/** the instalment Shellby tells on this Talk → { key, t, text } or null. Pure. Before the bloom: the first, in key
 *  order, whose condition holds and which is not heard yet; after the bloom (S.ending): the first not heard yet, with
 *  its post-bloom wording */
export function shellbyInstalment(S) {
  const heard = (k) => isObj(S && S.flags) && !!S.flags[k];
  for (const e of INSTALMENTS) {
    if (heard(e.key)) continue;
    if (S.ending) return e.bloomText ? { key: e.key, t: e.bloomT, text: e.bloomText } : { key: e.key, t: e.t, text: e.text };
    if (e.when(S)) return { key: e.key, t: e.t, text: e.text };
  }
  return null;
}

// ---------------------------------------------------------------- Hoot notices the moving light (S-011b)
// Once, at night (the dusk-to-dawn window of nightAmount: 19.8 h to 4.6 h) once a Starseed is home, a Talk with Hoot starts
// with this box and marks it seen in S.flags[key]. Nothing explains the light (story.md #act-I-sky): II.M names Mote
// later. Since S-033b the game tells it through the prepend entry hoot.star (js/content/dialogue/home.js); HOOT_STAR and
// hootStar stay as the reference tests/dialogue-port.test.js replays.
/** Miso's thornvine hint (S-013): her last line while Pip has the Shiny Sword and a thornvine ring is still uncut */
export const MISO_THORN = { t: 'home.npc.miso.thorn', text: 'That Shiny Sword cuts thornvine, you know. Those purple brambles out in the wilds are hiding something~' };
export const HOOT_STAR = { key: 'seen:hoot.star', t: 'home.npc.hoot.star.1', text: 'Hoo. A star that moves. Stars do not move. I have written to myself about it.' };
/** Hoot's star box for a Talk at `hour` → HOOT_STAR or null. Pure */
export function hootStar(S, hour) {
  if (!S || (isObj(S.flags) && S.flags[HOOT_STAR.key])) return null;
  if (!(hour >= 19.8 || hour < 4.6)) return null;
  return placed(S) >= 1 ? HOOT_STAR : null;
}

// ---------------------------------------------------------------- villager memory lines (story.md #memory-lines, S-012)
// Tone rule A10: once per act each villager names one specific thing this player did. Per act and villager, an ordered
// list of save facts; the first that holds is spoken once, as a box before the villager's lines on a Talk (an instalment
// or the star box wins: the memory line waits for the next Talk), and marked in S.flags['mem:<npc>:<act>']. The last row
// always holds. Only Act I ships here (S-170, S-260, S-291 add the others). Since S-033b the game says them through the
// MEMORY-band prepend entries home.<npc>.mem1 (js/content/dialogue/home.js); MEMORY_LINES and memoryLine stay as the
// reference tests/dialogue-port.test.js replays.
const memRows = (npc, rows) => rows.map(([when, text], i) => ({ when, t: `home.npc.${npc}.mem.1.${i + 1}`, text }));
const always = () => true;
const beat = (S, id) => !!(isObj(S && S.bosses) && S.bosses[id]);
const firstCalm = (S, id) => isObj(S && S.flags) && S.flags['calm:' + id] === 1;
export const MEMORY_LINES = {
  1: {
    shellby: memRows('shellby', [
      [(S) => firstCalm(S, 'peaks'), 'You went to Frostbun first? Brave. I\'d have started with the one that doesn\'t sit on you.'],
      [(S) => firstCalm(S, 'woods'), 'Grumble first! Good thinking. Get the grumpiest one out of the way, that\'s what I always say.'],
      [(S) => firstCalm(S, 'shores'), 'Pinch first? He\'ll be proud. He likes being first. Don\'t tell the others.'],
      [always, 'You\'re getting brown from all that sun, little sprout. It suits you.'],
    ]),
    ribbit: memRows('ribbit', [
      [(S) => errands.state(S, 'clover') === 2, 'Clover tells me you found all five rainbow shells. I\'m having a certificate made. On a leaf.'],
      [(S) => secrets.count(S) >= 2, 'Hoot says you\'ve been poking round the backs of things. Very civic. Very nosy. I approve.'],
      [always, 'You calmed a guardian before lunch! I\'ve never calmed anything before lunch. Not even myself.'],
    ]),
    miso: memRows('miso', [
      [(S) => shop.plushies(S) >= 1, 'How\'s your plushie? Have you named it? You should name it. Not something silly~'],
      [(S) => S.swordLevel === 2, 'That Shiny Sword suits you. Swish swish~ Still no refunds, though.'],
      [always, 'You\'re my best customer. You\'re also my only customer under a metre tall~'],
    ]),
    clover: memRows('clover', [
      [(S) => errands.state(S, 'clover') === 2, 'My shells glow every sunset now. Every single one. Because of you!'],
      [(S) => beat(S, 'shores'), 'You beat Captain Pinch! Was his hat too small? Tell me his hat was too small.'],
      [always, 'You\'re an explorer now. Real explorers write things down. I\'ll lend you a pencil.'],
    ]),
    hoot: memRows('hoot', [
      [(S) => beat(S, 'woods'), 'My paper on your gentle defeat of Grumble Shroom has been very well received. By me.'],
      [(S) => secrets.count(S) >= 2, 'You\'ve found some of the old keepsakes! Each one\'s a footnote to history. I adore a footnote.'],
      [always, 'I\'ve started a notebook just about you. It\'s mostly question marks. Good ones.'],
    ]),
    digby: memRows('digby', [
      [(S) => secrets.count(S) >= 1, 'Found one of the round-the-back things, did you? Told you. Tall things keep secrets.'],
      [(S) => beat(S, 'peaks'), 'Frostbun sat on my roof again. Said you hop well. High praise, from a bun.'],
      [always, 'You walk like somebody with somewhere to be. I can hear it. Good for you.'],
    ]),
  },
};
/** the memory line `npcId` says on this Talk → { key: 'mem:<npc>:1', t, text } (the first Act I row that holds) or null:
 *  Act I is over (S.flags.wennaAwake), no guardian beaten yet, already said, or no list for this villager. Pure */
export function memoryLine(npcId, S) {
  if (!S) return null;
  const flags = isObj(S.flags) ? S.flags : {};
  if (flags.wennaAwake || !SEED_ORDER.some((id) => beat(S, id))) return null;
  const rows = Object.hasOwn(MEMORY_LINES[1], npcId) ? MEMORY_LINES[1][npcId] : null, key = 'mem:' + npcId + ':1';
  if (!rows || flags[key]) return null;
  const row = rows.find((r) => r.when(S));
  return row ? { key, t: row.t, text: row.text } : null;
}

// ---------------------------------------------------------------- villager errands
// One small favour per villager, unlocked by progress. State lives in the save (js/save.js, v3): S.errands[id] is
// 0 (not started), 1 (started) or 2 (done); each item is a flag in S.shells (the save's errand item flags) under its
// world id ('shell1'…, 'lantern1'…): true once picked up / lit. Every errand item's world spots are a W list (`list`)
// from a world post-pass (World.placeShells, World.placeLanterns) naming the same places as `hint`.
//  how: 'use' — Pip picks the item up with Use (a crosshair target, the item disappears);
//       'walk' — Pip lights it by walking past (within TUNE.actors.paradeLight m) while the villager follows close
//       behind (`follow`: the villager hops after Pip while the errand is under way, js/npcs.js). `keep`: the item stays
//       in the world, shown in its done look, once found (lanterns stay lit for good).
//  startToast / allToast: the feed note when it starts / when the last item is found; itemLabel: the floater per item
export const ERRANDS = [
  {
    id: 'clover', npc: 'clover', region: 'shores', item: 'shell', list: 'shells', how: 'use', name: 'Rainbow shells', count: 5,
    unlock: (S) => !!(S.bosses && S.bosses.shores), reward: { gems: 50 },
    hint: 'One by the striped lighthouse, one on each little islet, one outside Captain Pinch\'s cove and one beside the beach path.',
    startToast: 'Find 5 rainbow shells on the Sunny Shores', allToast: 'That\'s all 5! Bring them to Clover',
    itemLabel: 'Rainbow shell', itemColor: '#ffd0f0',
  },
  {
    id: 'ribbit', npc: 'ribbit', region: 'village', item: 'lantern', list: 'lanterns', how: 'walk', keep: true, follow: true,
    name: 'Bloom parade', count: 4, unlock: (S) => !!S.ending, reward: { gems: 50 },
    hint: 'One beside the walk up to the Great Tree\'s pedestal, one by the plaza signpost, one in front of Miso\'s shop and one at the village edge on the Meadow path.',
    startToast: 'Lead Mayor Ribbit past the 4 parade lanterns', allToast: 'All 4 lanterns lit! Mayor Ribbit hops home',
    itemLabel: 'Parade lantern', itemColor: '#ffe2a8',
  },
];
const flagged = (S, k) => isObj(S && S.shells) && S.shells[k] === true;
export const errands = {
  /** the ERRANDS entry with this id (or for this NPC), or null */
  get: (id) => ERRANDS.find((e) => e.id === id) || null,
  forNpc: (npcId) => ERRANDS.find((e) => e.npc === npcId) || null,
  /** the ERRANDS entry whose world items are of this kind ('shell', 'lantern'), or null */
  forItem: (kind) => ERRANDS.find((e) => e.item === kind) || null,
  /** 0 not started, 1 started, 2 done */
  state: (S, id) => { const v = isObj(S && S.errands) ? S.errands[id] : 0; return v === 1 || v === 2 ? v : 0; },
  /** the errand's item ids, matching its W list (W.shells, W.lanterns): e.item + '1' … e.item + count */
  items: (e) => Array.from({ length: e.count }, (_, i) => e.item + (i + 1)),
  /** items found (picked up / lit) so far */
  found: (S, e) => errands.items(e).filter((k) => flagged(S, k)).length,
  /** is this world item still to find: the errand started, not finished, and the item not picked up / lit yet */
  itemOut: (S, e, itemId) => errands.state(S, e.id) === 1 && errands.items(e).includes(itemId) && !flagged(S, itemId),
  /** is this world item shown: while it is out, and for a `keep` errand also once found (from the start on, for good) */
  itemShown: (S, e, itemId) => errands.itemOut(S, e, itemId) || (!!e.keep && errands.state(S, e.id) > 0 && errands.items(e).includes(itemId)),
  /** is this world item found (picked up / lit) */
  itemFound: (S, e, itemId) => errands.items(e).includes(itemId) && flagged(S, itemId),
  /** Pip finds an item (picks it up / lights it): marks it and returns the new count, or null when it is not out (no change) */
  pick(S, e, itemId) {
    if (!errands.itemOut(S, e, itemId)) return null;
    S.shells = { ...(isObj(S.shells) ? S.shells : {}), [itemId]: true };
    return errands.found(S, e);
  },
  /** after a talk with the errand's villager: 'start' (unlocked, not started → started), 'done' (every item found →
   *  done, reward added to S.coins once) or null (no change). Mutates S */
  talk(S, e) {
    const st = errands.state(S, e.id);
    const set = (v) => { S.errands = { ...(isObj(S.errands) ? S.errands : {}), [e.id]: v }; };
    if (st === 0 && e.unlock(S)) { set(1); return 'start'; }
    if (st === 1 && errands.found(S, e) >= e.count) {
      set(2);
      S.coins = (S.coins || 0) + ((e.reward && e.reward.gems) || 0);
      return 'done';
    }
    return null;
  },
  /** should the errand's villager follow Pip now: a `follow` errand under way with an item still to find */
  following: (S, e) => !!e.follow && errands.state(S, e.id) === 1 && errands.found(S, e) < e.count,
  /** errands finished (the tracker's row) */
  done: (S) => ERRANDS.filter((e) => errands.state(S, e.id) === 2).length,
};

// WP9: lines rewritten for an eye-level game (art §14): no screen directions, compass words, landmarks you can see
// over the trees, and boss tips that match the new moves. {tokens} name controls (C7: WP6 swaps in the glyph of the
// current device at display time; a copy without WP6 shows the raw token).
export const NPCS = [
  {
    id: 'shellby', name: 'Elder Shellby', key: 'npc_turtle', wander: 0.6, talk: 'home',
    // the opening (interact.js sessionIntro, dialogue.js introLines): three pages and a fourth box (story.md #I.1,
    // S-008), as text ids in js/text/en/home.js, then the coach marks. What the cut pages said lives on in his Talk
    // (the compass, the signpost, Miso's potions), on the compass and the controls card.
    // S-033a/b: every villager speaks from js/content/dialogue/home.js (`talk: 'home'`); each lines(S) below stays as
    // the word-for-word reference tests/dialogue-port.test.js replays, and the fallback when no entry holds
    intro: [1, 2, 3, 4].map((n) => 'home.npc.shellby.intro.' + n),
    lines(S) {
      // after the bloom: a pointer to the guardian rematches (REMATCH), and a thank-you once all three are won
      if (S.ending) return ['Look at her bloom... Thank you, Pip. You are the bravest little sprout on the whole isle.', 'Take your time and explore. The isle is yours to enjoy now.',
        rematch.guardians(S) >= Object.keys(BOSSES).length ? 'You won a friendly rematch with every guardian! They say it was the most fun they have had in a hundred years.' : 'The guardians are napping in their arenas again. Wake one if you fancy a friendly rematch!'];
      if (progress.carried(S) > 0) return ['Ooh, I can feel a Starseed humming in your pocket! Set it in a socket on the pedestal, dear. Just walk up and press {interact}.'];
      if (placed(S) > 0) return [(3 - placed(S)) + ' more to go! The Great Tree already looks a little perkier.', 'Remember: Woods to the north, Peaks to the east, Shores to the south. Just follow the letters on your compass, dear.'];
      return [
        'The Woods are north, the Peaks are east past the river, and the Shores are south. The signpost at the edge of the plaza points the way, then follow the dirt paths and the little arrow posts.',
        'Lost? Turn around until you see the Great Tree over the treetops, and walk toward it. It always brings you home, and your compass up top knows the way too.',
        'If you get bonked, Miso sells potions. And if you ever get dizzy out there, you will wake up right here by the Tree. No harm done.',
      ];
    },
  },
  {
    id: 'ribbit', name: 'Mayor Ribbit', key: 'npc_frog', wander: 2.2, talk: 'home',
    lines(S) {
      const n = found(S);
      // after the bloom: the parade (ERRANDS 'ribbit'). These lines show the state before the talk; interact.js
      // advances it (errands.talk) and sets him following when the talk ends
      if (S.ending) {
        const e = errands.get('ribbit'), st = errands.state(S, 'ribbit'), lit = errands.found(S, e), left = e.count - lit;
        if (st === 2) return [
          'The parade lanterns will glow over Sprout Village for good. Mayor\'s orders!',
          'RIBBIT! Still works. I have been croaking all day. The ducks are jealous.',
        ];
        if (st === 1 && left <= 0) return [
          'All four lanterns glowing! Best parade this isle has ever seen.',
          'And listen: RIBBIT! ...Did you hear that? My victory croak finally works!',
          'Here, gems from the town treasury. Thank you, Pip!',
        ];
        if (st === 1) return [lit === 0 ? 'Lead on, Pip! I am right behind you. Walk past a lantern and it lights up.' : lit + ' of ' + e.count + ' lanterns lit! ' + (left === 1 ? 'Just one more!' : 'Lead on, Pip!'), e.hint];
        return [
          'A blooming Great Tree! This calls for a parade. You lead, I will hop behind.',
          'I hung four paper lanterns around the village. Walk past each one with me close behind, and it lights up!',
          e.hint,
        ];
      }
      if (n === 0) return [
        'Ribbit! Welcome, welcome! Mayor Ribbit, at your service. Best lily pad in town, ask anyone.',
        'Every corner of our isle has something tall to aim for. North, a giant purple mushroom pokes over the Whispering Woods.',
        'East, over the river bridge, a frosty crystal twinkles on top of Frostcap Peaks. South, a striped lighthouse watches the Sunny Shores.',
        'And west, a windmill turns over Bloom Meadow. No guardian there, just flowers and secrets. Lots of secrets. Croak.',
      ];
      if (n === 1) return ['One Starseed back already? I hereby declare a holiday! ...Right after the other two.'];
      if (n === 2) return ['Two down! I have been practising my victory croak. RIBBIT! ...It needs work.'];
      return ['All three! Quick, put them on the pedestal! I want to see the Tree bloom before my nap.'];
    },
  },
  {
    id: 'miso', name: 'Miso', key: 'npc_cat', wander: 0, shop: true, talk: 'home',
    // after the bloom or before, her first line; once the shop is bought out, a line about her guardian plushies
    // (PLUSHIES): in stock, some bought, all three bought. Without plushie news her lines are unchanged. Last, with the
    // Shiny Sword while a thornvine ring is still uncut (S-013), her thornvine hint (MISO_THORN)
    lines(S) {
      const out = [S.ending ? 'Mrrow~ The whole isle smells like blossoms now. Business is blooming too!' : 'Mrrow~ Welcome to Miso\'s! Everything on the counter is shiny and nothing is refundable.'];
      const got = shop.guardianPlushies(S), stock = shop.inStock(S);
      if (got >= PLUSHIES.length) out.push('All three guardian plushies, sitting in a row on my counter! Grumpy, snippy, chilly... and so soft. Best customer on the isle, mrrow~');
      else if (stock > 0 && got === 0) out.push('Psst... I stitched little plushies of the guardians you calmed down. Soft as a sunny nap, and only 80 gems each~');
      else if (stock > 0) out.push('Your plushies are keeping my counter company. I have another one ready if you want it~');
      else if (got > 0) out.push('I keep your plushies right here on the counter, so the whole village can wave at them. Calm another guardian and I will stitch one more~');
      if (S.swordLevel >= 2 && THORNS.some((t) => !thornCut(S, t.id))) out.push(MISO_THORN.text);
      return out;
    },
  },
  {
    id: 'clover', name: 'Clover', key: 'npc_bunny', wander: 1.4, talk: 'home',
    // after Captain Pinch: the rainbow-shell errand (ERRANDS 'clover'). These lines show the state before the talk;
    // interact.js advances it (errands.talk) when the talk ends
    lines(S) {
      if (S.bosses.shores) {
        const e = errands.get('clover'), st = errands.state(S, 'clover'), n = errands.found(S, e), left = e.count - n;
        if (st === 2) {
          const out = ['My rainbow shells are lined up on my windowsill. They glow pink when the sun goes down!', 'Shell hunting is more fun with a friend. Thanks again, Pip!'];
          if (S.ending) out.push('And now the Great Tree is blooming too. Best. Summer. Ever!');
          if (rematch.won(S, 'shores')) out.push('You beat Captain Pinch AGAIN? He says it was a friendly match. He is already practising for the next one!');
          return out;
        }
        if (st === 1 && left <= 0) return ['All five rainbow shells! They are even prettier up close.', 'I found these gems by my sandcastle. They are yours, Pip. Thank you!'];
        if (st === 1) return [n === 0 ? 'No rainbow shells yet? Look for a little sparkle on the sand!' : n + ' of ' + e.count + ' rainbow shells! ' + (left === 1 ? 'Just one more!' : 'Keep looking, Pip!'), e.hint];
        return [
          'You beat Captain Pinch?! I knew it! I bet he is only grumpy because his hat is too small.',
          'The beach is so peaceful now. Want to collect shells with me?',
          'After the last big storm, five rainbow shells washed up on the Shores. Could you find them for me?',
          e.hint + ' They sparkle!',
        ];
      }
      return [
        'Going to the Sunny Shores? Follow this path south to the sea. Captain Pinch\'s cove is at its very end, just past the striped lighthouse on the beach, and he charges in a straight line like a runaway cart!',
        'When a glowing stripe runs across the sand in front of him, that is where he will charge. Sidestep out of it, or {dash} sideways, and he bonks the arena wall. Dizzy crab, free hits!',
        'Little crabs raise their claws before they charge. Step aside, then bonk them while they catch their breath. A big third swing knocks their claws right open!',
      ];
    },
  },
  {
    id: 'hoot', name: 'Professor Hoot', key: 'npc_owl', wander: 0.9, talk: 'home',
    lines(S) {
      if (rematch.won(S, 'woods')) return ['Remarkable! Simply remarkable! I shall write a paper: "On the Gentle Defeat of Grumble Shroom", by Pip.', 'And now a sequel: "Grumble Shroom, Once More, With Feeling". He asked me to mention he was only warming up. Hoo!'];
      if (S.bosses.woods) return ['Remarkable! Simply remarkable! I shall write a paper: "On the Gentle Defeat of Grumble Shroom", by Pip.'];
      return [
        'Hoo-hoo! Professor Hoot, scholar of the Whispering Woods. Grumble Shroom lurks at the north end, under that giant purple mushroom.',
        'When he stomps, a glowing ring rolls outward along the ground. Do not run from it. HOP right over it with {jump}, or roll straight through with {dash}! Hoo!',
        'Mushrooms puff slow, wobbly spores. Swing with {attack} when one floats up to your nose and POP! Hoo-hoo.',
      ];
    },
  },
  {
    id: 'digby', name: 'Digby', key: 'npc_mole', wander: 1.2, talk: 'home',
    lines(S) {
      const hc = ['hc_meadow', 'hc_shores', 'hc_peaks', 'hc_woods'].filter((k) => S.chests[k]).length;
      const out = ['Oh! Did not see you there. Did not see much of anything, honestly. Digby\'s the name, digging\'s the game.'];
      if (rematch.won(S, 'peaks')) out.push('Frostbun hopped by my tunnels to say you won your rematch fair and square. Then he sat on my roof for a while. Comfy, I suppose.');
      if (!S.bosses.peaks) out.push('Frostbun loves to hop. When a pillar of light shoots up around you and something whistles overhead, LOOK UP! Then roll out of the glowing circle with {dash}, quick!');
      if (hc < 4) out.push('Psst... my tunnels rumble near four heart-shaped treasures: a ring of tall sunflowers here in the Meadow, the little islet off the western beach, a nook behind the Peaks boulders, and a hidden glade in the Woods.');
      else out.push('You found all four heart treasures? My tunnels feel so empty now. In a good way!');
      // the landmark keepsakes (SECRETS): a hint once the first Starseed is home, a thank-you once all four are found
      if (secrets.count(S) >= SECRETS.length) out.push('You found what every tall thing on this isle was keeping? Thank you, Pip. Some of those have been waiting a long, long time for somebody.');
      else if (placed(S) > 0) out.push('Every tall thing on this isle keeps something tucked round its back. Digby\'s dug near all of them.');
      out.push('Little treasure chests like to hide where the paths cannot see them. Behind houses, behind boulders... I would look there. If I could see.');
      out.push('Bushes hide gems sometimes. And sometimes they just hide more bushes.');
      return out;
    },
  },
];

export const DOOR_LINES = [
  'The door is locked. Someone inside is snoring very softly. Through the window you can see a cozy fire.',
  'A note on the door: "Gone fishing. Back... eventually."',
  'Mmm, it smells like cinnamon buns in there. The door is locked, sadly.',
  'Knock knock! ...Nobody answers. A cat yawns at you through the window.',
  'A tiny sign: "Please wipe your paws." The door is locked.',
];

// Region signs: [board title, line]. The first line of the four region entries is painted on the signpost arms
// (world-mod.js); reading the signpost gives every line. Arena and village signs show their first line on the board.
export const SIGNS = {
  woods: ['Whispering Woods', 'North along this path. Grumble Shroom\'s Hollow is at the very end, under the giant purple mushroom.'],
  peaks: ['Frostcap Peaks', 'East over the river bridge, toward the crystal twinkling on the summit. Bring a scarf!'],
  shores: ['Sunny Shores', 'South to the sea and the striped lighthouse. Mind the crabs. They mind you too.'],
  meadow: ['Bloom Meadow', 'West through the flowers to the windmill. Ponds, sunflowers, and a mole who knows things.'],
  arena_woods: ['Grumble Shroom\'s Hollow', 'NO VISITORS. This means you. (And you.)'],
  arena_peaks: ['Frostbun\'s Summit', 'Beware of bun.'],
  arena_shores: ['Captain Pinch\'s Cove', 'Trespassers will be pinched!'],
  village: ['Sprout Village', 'Home of the Great Tree. Population: cozy.'],
};
