// The portals module (S-026; docs/roadmap/bible/systems.md#portals): the walk-in check each fixed step and first sight
// each frame (both in js/realms/manager.js), and G.debug.portals. The rules themselves are js/portals.js.
import { G } from './core.js';
import { portalState, portalDest, forcePortal, unforcePortal, isForced, showHiddenPortals, fillDoorPortals } from './portals.js';

export default {
  name: 'portals',
  attach(game) {
    this.game = game;
    fillDoorPortals(game.world);
    const row = (p) => ({ id: p.id, how: p.how, x: p.x, z: p.z, to: portalDest(p), needs: isForced(p.id) ? null : p.needs, back: p.back,
      state: game.S ? portalState(p, game.S, game.talkCtx()) : null, forced: isForced(p.id) });
    /** G.debug.portals (page session only, never saved): list() → the active realm's portals with their state; force(id,
     *  to?) lifts a portal's needs (and the hidden-realm rule) and, with to = { realm, spawn }, sends it there; unforce(id?)
     *  undoes it (no id: all); showHidden(on) offers portals into hidden realms (?debug=1 loads only) */
    game.registerDebug('portals', {
      list: () => (game.world.portals || []).map(row),
      force: (id, to = null) => { forcePortal(id, to); const p = (game.world.portals || []).find((q) => q.id === id); return p ? row(p) : { id, forced: true, to }; },
      unforce: (id = null) => { unforcePortal(id); return true; },
      showHidden: (on = true) => showHiddenPortals(G.debugAllowed && on !== false),
    });
  },
  /** S-054: the house doors' portals are the active world's */
  onWorld(W) { fillDoorPortals(W); },
  afterStep(dt) { if (this.game.realms) this.game.realms.stepPortals(dt); },
  afterCamera(alpha, dt) { if (this.game.realms) this.game.realms.seePortals(dt); },
};
