// The boss defs' pure half (S-045): the def table, HP by count and the handover script builder. Pure: no Three.js, DOM or
// storage, and no imports, so js/data.js (shop and rematch rules) and `bun test` read the defs without loading a boss
// module. js/boss/defs.js re-exports all of it and registers each boss (registerBoss: its def here, its module there).
// The def fields the rules read (docs/roadmap/bible/creatures.md#boss-def; S-045):
// - handover: { scene?, lines?: [3 text ids], title?, speaker?, reward: { seed?, flag?, open?, item? }, sit: 'dizzy' }: a
//   first win sits down instead of bursting (bosses.js startDying). `scene` names the script that plays (the Catchers'
//   handover-<id>, js/content/scenes/home.js); with `lines` and no scene, handoverScene(def) builds handover-<short>
// - after: { anchor, talk: [text ids], wake }: what Talk says while it sits (interact.js talkCatcher; S-067: a line may be { t, when }, and `wake` lists
//   what it says as it is woken, before the rematch begins, each once: flag seen:<text id>), and where it naps for
//   its rematch once Pip has left its realm (fight.js napSpot; its arena centre without an anchor)
// - plushie: { key?, id?, name, price?, desc, got, icon?, when? }: Miso's row (data.js plushieRows): key (the S.plushies
//   key) defaults to the boss key, price to 100, icon (a sprite or a `ui` picture; a ♡ without either) to the def's model, when (a
//   js/cond.js condition) to the boss beaten
// - rematch: { hpK, enrage, gems, verb? }: round(hpK × hpMax) HP, enraged from `enrage`, `gems` once (data.js rematch),
//   woken with Use (verb, default 'Wake')

/** boss key → def, in registration order (the Catchers: SEED_ORDER's woods, peaks, shores) */
export const BOSS_DEFS = {};

/** HP-by-count groups (creatures.md#hp-formula): S.bosses keys (systems.md#ids, R1 in steps/M13-M14.md). The Wardens'
 *  defs arrive with their lands (S-105, S-126, S-147); Old Gloop has no HP and still counts */
export const GROUPS = { act2Wardens: ['whistlehollow:mossmantle', 'undertow_grotto:gloop', 'granary_vaults:honksworth'] };

/** a boss's first-fight HP for save S: def.hp as a number (or null: a puzzle-boss), else base + perCalmed × the bosses of
 *  def.hp.group other than this one already calmed (S.bosses[key]) */
export function hp(def, S) {
  const h = def.hp;
  if (h == null || typeof h === 'number') return h ?? null;
  const n = (GROUPS[h.group] || []).filter((k) => k !== def.id && S && S.bosses && S.bosses[k]).length;
  return h.base + h.perCalmed * n;
}
/** the HP with the whole group calmed (the number itself for a plain def): a rematch's base */
export function hpMax(def) {
  const h = def.hp;
  if (h == null || typeof h === 'number') return h ?? null;
  return h.base + h.perCalmed * (GROUPS[h.group] || []).filter((k) => k !== def.id).length;
}

/** the part of a boss key after its last ':' (`sandbox:test_boss` → `test_boss`; a Catcher's key is its own) */
export const shortKey = (key) => String(key).slice(String(key).lastIndexOf(':') + 1);
/** the id of the scene a def's handover plays: handover.scene, else handover-<short> */
export const handoverSceneId = (def) => (def.handover && def.handover.scene) || 'handover-' + shortKey(def.id);

/** the handover script of a def with handover.lines (story.md#scene-format; js/scenes.js): the wide shot at the boss,
 *  its dizzy sit with stars and the bossSit sound, a 1.0 s wait, the two shot from Pip, two lines, holdOut, the third
 *  line, the pov shot, the flag handover:<key>, then the reward: an item-get (`item`, or a Starseed's `seed`), a dungeon
 *  entity opened (`open`) or a flag. What is opened is looked at as it opens (S-061a), and Pip ends facing it: the reward itself is
 *  given in one step, so a quit in the middle of the look loses nothing. It starts on BOSS_DEFEATED while the boss is beaten and its
 *  handover unplayed.
 *  The cast speaker is handover.speaker, else the key's short part */
export function handoverScene(def) {
  const H = def.handover || {}, key = def.id, at = 'boss:' + key, sp = H.speaker || shortKey(key), R = H.reward || {};
  if (!Array.isArray(H.lines) || H.lines.length !== 3) throw new Error(`handoverScene ${key}: handover.lines needs three text ids`);
  const reward = [], opened = R.open ? 'w:dungeon.ents.' + R.open : null;
  if (R.seed) reward.push({ emit: 'item', id: 'seed:' + R.seed });
  if (R.item) reward.push({ emit: 'item', id: R.item });
  if (R.open) reward.push({ emit: 'open', id: R.open });
  if (R.flag) reward.push({ flag: R.flag });
  return {
    id: handoverSceneId(def), realm: def.realm, title: H.title || def.name,
    start: 'event:BOSS_DEFEATED', when: ['boss:' + key, '!flag:handover:' + key],
    cast: { [sp]: at }, skippable: true, replay: true, seen: 'flag:handover:' + key /* (Pip gone while the camera looks at the door) */, ...(opened ? { endFace: opened } : {}),
    steps: [
      { shot: 'wide', at, dur: 0.6, go: true },
      { pose: sp, anim: 'sitDizzy' },
      { emit: 'fx.dizzyStars', at },
      { emit: 'sfx.bossSit' },
      { wait: 1.0 },
      { shot: 'two', at, from: 'pip', dur: 0.5, go: true },
      { say: sp, t: H.lines[0] },
      { say: sp, t: H.lines[1] },
      { pose: sp, anim: 'holdOut' },
      { say: sp, t: H.lines[2] },
      opened ? { shot: 'front', at: opened, dur: 0.6 } : { shot: 'pov', dur: 0.4, go: true },
      { flag: 'handover:' + key },
      ...reward,
      ...(opened ? [{ wait: 1.4 }, { shot: 'pov', dur: 0.4, go: true }] : []),
    ],
  };
}
