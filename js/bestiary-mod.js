// The Bestiary recording module (S-046; docs/roadmap/bible/creatures.md#bestiary): writes S.bestiary (js/bestiary.js)
// from the live game. Only keys entries() knows are written (js/bestiary.js bestKey: no debug test species).
//   EV.KILL { type } → bump(type): a minion or a splitter's child counts as its own type, and a swarm emits one KILL per
//     group (js/ai/swarm.js), so a group counts once.
//   EV.BOSS_DEFEATED { id } → bump(id): first wins and rematch wins both count as calmed. (A save in a beaten boss's last second has
//     counted it by then: game.js saveData, `fight.counted`.)
//   Seen → markSeen: EV.LOCK with a target (an enemy's type, a boss's def id), EV.BOSS_INTRO { id }, and every 0.5 s the
//     nearest live enemy within 6 m of Pip.
//   G.debug.bestiary() → a copy of S.bestiary.
import { EV } from './events.js';
import { bestKey, bump, markSeen } from './bestiary.js';

/** how often the 6 m approach check runs (s) and its reach (m) */
export const SEEN_EVERY = 0.5, SEEN_R = 6;

/** the nearest live enemy of list within r of (x, z), or null */
export function nearestLive(list, x, z, r = SEEN_R) {
  let best = null, bd = r * r;
  for (const e of list || []) {
    if (!e || e.removed || e.alive === false || !(e.hp > 0) || !e.pos) continue;
    const d = (e.pos.x - x) ** 2 + (e.pos.z - z) ** 2;
    if (d <= bd) { bd = d; best = e; }
  }
  return best;
}

export default {
  name: 'bestiary',
  attach(game) {
    this.game = game; this.t = 0;
    const S = () => game.S || null;
    const see = (o) => { const k = bestKey(o); if (k && S()) markSeen(S(), k); };
    const add = (o) => { const k = bestKey(o); if (k && S()) bump(S(), k); };
    game.events.on(EV.KILL, (p) => { if (p) add(p.type); });
    game.events.on(EV.BOSS_DEFEATED, (p) => {
      const f = p && game.fight && game.fight.boss && game.fight.boss.id === p.id ? game.fight : null;
      if (!p || (f && f.counted)) return;
      if (f) f.counted = true;
      add(p.id);
    });
    game.events.on(EV.LOCK, (p) => { if (p && p.target) see(p.target); });
    game.events.on(EV.BOSS_INTRO, (p) => { if (p) see(p.id); });
    if (game.registerDebug) game.registerDebug('bestiary', () => ({ ...((S() && S().bestiary) || {}) }));
  },
  onSession() { this.t = 0; },
  afterStep(dt) {
    const g = this.game;
    this.t += dt;
    if (this.t < SEEN_EVERY) return;
    this.t = 0;
    if (!g || !g.S || !g.player) return;
    const e = nearestLive(g.enemies, g.player.pos.x, g.player.pos.z);
    const k = e && bestKey(e.type);
    if (k) markSeen(g.S, k);
  },
};
