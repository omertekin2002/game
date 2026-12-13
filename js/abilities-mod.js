// Movement abilities (module abilities; S-048, docs/roadmap/bible/systems.md#abilities). An ability changes how Pip moves
// only through the data hooks of js/player.js (player.mods: gravityK, airCap, fallCap, extraHop, climb), never by editing
// player.js logic per tool. Each fixed step, before the player step runs, intent(it, canAct) resets player.mods to
// MOD_DEFAULTS and calls the intent(game, it) of every registered ability that save S has (js/abilities.js has), in
// registry order.
//   MOVE_ABILITIES: id → { intent(game, it) }; registerMove(id, def) adds one (the Glider in S-102, Cloudstep S-268, the
//   Ivy Gloves S-248).
//   debug_float (debug only, never in content): while Hop is held and Pip falls, gravityK 0.25 and fallCap 2 m/s. It
//   crosses the debug realm sandbox_gates' gap (tests: the `tools` suite).
//   G.debug.ability(id, on = true) → whether save S now has it: sets or clears S.abilities[id] (a test's switch; a derived
//   ability cannot be set this way). G.debug.ability() → the abilities S has, sorted.
import { MOD_DEFAULTS } from './player.js';
import { ABILITIES, DERIVED, has } from './abilities.js';

/** id → { intent(game, it) } */
export const MOVE_ABILITIES = {
  debug_float: {
    intent(game, it) {
      const pl = game.player;
      if (it.jumpHeld && !pl.grounded && pl.vy < 0) { pl.mods.gravityK = 0.25; pl.mods.fallCap = 2; }
    },
  },
};

/** register a movement ability's hook → the def. A bad def throws */
export function registerMove(id, def) {
  if (typeof id !== 'string' || !def || typeof def.intent !== 'function') throw new Error('abilities: bad movement ability ' + id);
  return (MOVE_ABILITIES[id] = def);
}

/** player.mods back to the neutral defaults, in place (no object per step) */
export function resetMods(mods) {
  for (const k in MOD_DEFAULTS) mods[k] = MOD_DEFAULTS[k];
  return mods;
}

export default {
  name: 'abilities',
  attach(game) {
    this.game = game;
    if (!game.registerDebug) return;
    game.registerDebug('ability', (id, on = true) => {
      const S = game.S;
      if (!S) return null;
      if (id === undefined) {
        const ids = new Set([...Object.keys(ABILITIES), ...Object.keys(DERIVED), ...Object.keys(MOVE_ABILITIES), ...Object.keys(S.abilities || {})]);
        return [...ids].filter((k) => has(S, k)).sort();
      }
      if (typeof id !== 'string' || Object.hasOwn(DERIVED, id)) return has(S, id);
      const A = S.abilities = S.abilities && typeof S.abilities === 'object' ? S.abilities : {};
      if (on) A[id] = true; else delete A[id];
      return has(S, id);
    });
  },
  /** each fixed step, before the player step: the hooks from defaults, then each owned movement ability's intent */
  intent(it) {
    const g = this.game, pl = g && g.player;
    if (!pl || !pl.mods) return;
    resetMods(pl.mods);
    const S = g.S;
    if (!S) return;
    for (const id in MOVE_ABILITIES) if (has(S, id)) MOVE_ABILITIES[id].intent(g, it);
  },
};
