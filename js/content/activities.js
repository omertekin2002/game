// The activities' tiers (docs/roadmap/bible/side-content.md#activities). Pure data: each tier pays once, the first time its
// threshold is met; its effects are js/cond.js effect strings (the content lint checks them, S-078's ledger, js/content/economy.js, sums them).
// The quest rows (kind 'activity') are js/content/quests/*.js; the runtimes are each activity's own module.
//  SLED (S-158a, js/sled/sled.js): under k × Frostbun's time (the run's par). `best` holds the best time in ms, `told` how
//  many tiers have had their beats (a tier is saved at the finish line; a player who quits before its beats gets them later).
//  Vista Sketches (S-076): js/content/vistas.js, what a sketch pays and the pages at 10, 20 and 30.
import { vistaEffects } from './vistas.js';

export const SLED_GEMS = 80;
export const SLED_TIERS = [
  { id: 't1', flag: 'act.sled.t1', k: 1.4, effects: ['gems:+' + SLED_GEMS, 'set:act.sled.t1'] },
  { id: 't2', flag: 'act.sled.t2', k: 1.15, effects: ['set:act.sled.t2'] },
  { id: 't3', flag: 'act.sled.t3', k: 1, effects: ['give:nook_gift_sled_plaque', 'set:act.sled.t3'] },
];
export const SLED_BEST = 'act.sled.best', SLED_TOLD = 'act.sled.told', SLED_TRAY = 'give:tea_tray';

/** the tiers a finished run of `ms` earns on save S against `par` ms: the ones it beats and has not been paid for */
export const tiersFor = (S, ms, par) => SLED_TIERS.filter((t) => ms < par * t.k && !(S.flags && S.flags[t.flag]));

/** every tier's effects with the row they sit on, each paid once (js/content/economy.js counts their gems) */
export const tierEffects = () => SLED_TIERS.flatMap((t) => t.effects.map((e) => [e, 'activity sled ' + t.id]));
/** every activity effect with the row it sits on, for the content lint */
export const activityEffects = () => [...vistaEffects(), ...tierEffects(), [SLED_TRAY, 'activity sled']];
