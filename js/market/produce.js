import { dayIndex } from '../sky-home.js';

export const LAST_FRUIT = 'market.sunpear';

// Fig saves the pear if Pip is already full. The village clock turns
// over at dawn. Quitting and revisiting today keeps the same basket.
export function takePear(S) {
  const today = dayIndex(S);
  if (S.flags[LAST_FRUIT] === today) return 'tomorrow';
  if (S.hp >= S.maxHp) return 'full';
  S.hp = Math.min(S.hp + 2, S.maxHp);
  S.flags[LAST_FRUIT] = today;
  return 'snack';
}
