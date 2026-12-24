// The game as built with everything in it done (S-078): what tests/economy.test.js asks which stock rules can hold (js/content/economy.js
// canHold). A finished save (finished-save.js, which tests/smoke.mjs also runs in the page) and all that the story tables give and set.
import { BOSS_DEFS } from '../../js/boss/rules.js';
import { apply } from '../../js/cond.js';
import { activityEffects } from '../../js/content/activities.js';
import { allDialogue } from '../../js/dialogue.js';
import { give } from '../../js/items.js';
import { QUESTS } from '../../js/quests.js';
import { allScenes, stepEffects, stepKind } from '../../js/scenes.js';
import { REALMS } from '../../js/realms/index.js';
import { DUNGEON_DATA } from '../../js/realms/recipes/dungeon.js';
import { finishSave } from './finished-save.js';

/** every effect the story tables carry, each with the row it sits on: dialogue, scenes, quests, activity tiers */
export const storyEffects = () => [
  ...allDialogue().flatMap((e) => [].concat(e.set ?? []).map((x) => [x, 'dialogue ' + e.id])),
  ...allScenes().flatMap((s) => [...s.steps.filter((st) => stepKind(st) === 'flag').flatMap((st) => stepEffects(st, { flags: {} })), ...[].concat(s.after ?? [])].map((x) => [x, 'scene ' + s.id])),
  ...Object.values(QUESTS).flatMap((q) => [...q.reward, ...q.set].map((x) => [x, 'quest ' + q.id])),
  ...activityEffects(),
];

/** finish fresh save S in place: finishSave's, the ending, the Shiny Sword, every boss calmed (load js/boss/defs.js first), what every
 *  effect gives and sets, and every dungeon's tools → S */
export function builtSave(S) {
  apply(S, storyEffects().map(([x]) => x));
  for (const [id, D] of Object.entries(DUNGEON_DATA)) if (!REALMS[id].debug) for (const c of Object.values(D.chests || {})) if (c.item) give(S, c.item);
  for (const id in BOSS_DEFS) S.bosses[id] = true;
  Object.assign(S, { ending: true, introDone: true, swordLevel: 2 });
  return finishSave(S);
}
