// Act I deepened (module act1). S-009: one bough of the Great Tree blossoms for each Starseed placed at home, so the
// land shows the progress from anywhere in the village before the full bloom (atlas-home #great-tree). Scenery builds
// the boughs (scatter.js buildBoughs); this module decides when they blossom:
//   onSession: every bough from S.seeds at once (a seed placed = 2); the Meadow (west) bough stays in leaf (S-291)
//   attach:    on EV.CUTSCENE_END { type: 'place' }, each bough whose seed is now placed and not yet shown blossoms
//   G.debug.tree.boughs() → { north, east, south, west } (blossomed or not)
// S-010: the Place beat also refreshes the music, so the village theme takes its new layer (game.js updateMusic).
import { EV } from './events.js';
import { BOUGHS } from './scatter.js';

/** the boughs that should be blossomed for save S: { name: bool } */
export function boughsFor(S) {
  const seeds = (S && S.seeds) || {}, out = {};
  for (const b of BOUGHS) out[b.name] = !!(b.seed && seeds[b.seed] === 2);
  return out;
}

export default {
  name: 'act1',
  attach(game) {
    this.game = game;
    const sc = game.scenery;
    if (sc) sc.fx = game.fx;   // the petals of a bough blossoming
    game.events.on(EV.CUTSCENE_END, (p) => {
      if (!p || p.type !== 'place') return;
      this.sync(false);
      if (game.updateMusic) game.updateMusic(true);   // S-010: the village theme's new layer joins at the next bar
    });
    if (game.registerDebug) {
      game.registerDebug('tree', {
        /** { north, east, south, west }: blossomed or not */
        boughs: () => (sc && sc.boughState ? sc.boughState() : boughsFor(null)),
      });
    }
  },
  onSession() { this.sync(true); },
  /** blossom every bough whose seed is placed and not yet shown (instant: also return the others to leaf at once) */
  sync(instant) {
    const g = this.game, sc = g && g.scenery;
    if (!sc || !sc.setBough || !g.S) return;
    const want = boughsFor(g.S), now = sc.boughState();
    for (const name in want) {
      if (instant) sc.setBough(name, want[name], true);
      else if (want[name] && !now[name]) sc.setBough(name, true, false);
    }
  },
};
