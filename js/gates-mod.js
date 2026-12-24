// Gate objects at runtime (module gates; S-048, docs/roadmap/bible/systems.md#gates). js/gates.js holds the 17 types as
// data; this module runs the gate records a world carries in W.gates ({ id, type, x, z, rot, flag? }: finds passes and
// dungeon maps fill it; home's four thornvine rings come from world.js placeThorns with their shipped flags).
//   game.openGate(g): sets the save flag (gates.js gateKey: g.flag || gate:<realm>:<id>), runs GATE_OPEN[g.type](game, g)
//     and saves → true, or false when it was open already. GATE_OPEN is filled per type by the step that ships the tool
//     (registerGateOpen); thornvine's is S-013's wither (combat.js cutThorn), and combat's third Shiny Sword hit opens
//     the ring through here.
//   game.gateIsOpen(g), game.gateById(id) (the current world's record).
//   Interaction: a gate whose type has a Use verb is an interactable (targeting.js interactables, kind 'gate') once its
//     need holds: Use opens it. A gate with a tool verb is the context tool target (S-035b game.toolTarget) once its need
//     holds: the pill reads [{tool}] Verb · Name and the tool press opens it (tool-run.js useTool). Context first: the
//     nearest such gate within 3 m and 35° of Pip's facing (TP) or under the crosshair (FP). Without the need, a gate
//     whose type has a `no` line says it in the feed once per approach (within SAY_R m of its edge; again only after
//     Pip has been SAY_R + 2 m away). A sword gate (by 'sword') never does: its blade bounce says it (combat.js).
//   First-person cues: each closed gate whose type has a cue plays its sound once per approach while the view is first
//     person and Pip is within cue.r m (again after leaving cue.r + 1 m); a `night` cue only at night; a cue with
//     `every` repeats from its own runtime instead (thornvine: act1-mod.js rustle).
//   G.debug.gates() → [{ id, type, x, z, flag, open, need }] of the current world.
import { sfx } from './core.js';
import { test } from './cond.js';
import { itemOf } from './abilities.js';
import { GATES, STARLIGHT, gateKey, needsAbility } from './gates.js';
import { nightAmount } from './sky.js';
import { t, has as hasText } from './text/index.js';
import { angDiff, yawOf, dir3, clamp } from './util.js';

/** type → (game, g) → void: what opening a gate of that type does in the world (the flag is openGate's) */
export const GATE_OPEN = {
  thornvine(game, g) {
    const T = game.thornState ? game.thornState().find((q) => q.ring.id === g.id) : null;
    if (T && !T.cut) game.cutThorn(T);
  },
};
/** register what opening a gate of `type` does → fn */
export function registerGateOpen(type, fn) {
  if (typeof type !== 'string' || typeof fn !== 'function') throw new Error('gates: bad open handler for ' + type);
  return (GATE_OPEN[type] = fn);
}

/** context first (systems.md#items-tools): reach and cone of the TP facing test; FP crosshair tolerance (deg) */
export const CONTEXT = { reach: 3, coneTP: 35, fpMin: 8, fpMax: 25, fpAdd: 6 };
/** the `no` line: said within SAY_R m of the gate's edge, once until Pip is SAY_R + 2 m away */
export const SAY_R = 2;

const D2R = Math.PI / 180;
const _d = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
/** a text id's text, or the string itself (a test type's plain name) */
const txt = (s) => (s && hasText(s) ? t(s) : s || '');
/** the gate's half width (its prompt / say distance is to its edge) */
const halfW = (T) => (T && T.size ? T.size[0] / 2 : 0);

export default {
  name: 'gates',
  attach(game) {
    this.game = game;
    this.state = new WeakMap();   // gate record → { said, cued } (per approach)
    this.mine = null;             // the toolTarget this module set last
    const realmOf = () => (game.world && game.world.realm) || 'home';
    game.gateById = (id) => ((game.world && game.world.gates) || []).find((g) => g.id === id) || null;
    game.gateIsOpen = (g) => !!(g && game.S && game.S.flags && game.S.flags[gateKey(g, realmOf())]);
    game.openGate = (g) => {
      const S = game.S;
      if (!S || !g || !GATES[g.type]) return false;
      const key = gateKey(g, realmOf());
      S.flags = S.flags || {};
      if (S.flags[key]) return false;
      S.flags[key] = true;
      const f = GATE_OPEN[g.type];
      if (f) f(game, g);
      if (game.save) game.save(true);
      return true;
    };
    game.gateNeedMet = (g) => { const T = g && GATES[g.type]; return !!T && !!game.S && test(game.S, T.needs, { realm: realmOf() }); };
    if (!game.registerDebug) return;
    game.registerDebug('gates', () => ((game.world && game.world.gates) || []).map((g) => ({
      id: g.id, type: g.type, x: g.x, z: g.z, flag: gateKey(g, realmOf()), open: game.gateIsOpen(g), need: game.gateNeedMet(g),
    })));
  },
  onSession() { this.state = new WeakMap(); this.clearTarget(); },
  onTitle() { this.clearTarget(); },
  onWorld() { this.state = new WeakMap(); this.clearTarget(); },
  /** drop the tool target this module set (a test's or another module's stays) */
  clearTarget() {
    const g = this.game;
    if (g && this.mine && g.toolTarget === this.mine) g.toolTarget = null;
    this.mine = null;
  },
  /** each frame: the context tool target, the `no` lines and the first-person cues */
  afterCamera(alpha, dt) {
    const g = this.game, W = g && g.world, S = g && g.S, list = W && W.gates;
    if (!g || !S || g.state !== 'play' || !list || !list.length) { this.setTarget(null); return; }
    const pl = g.player, p = pl.pos, fp = !g.view.bodyOut, play = g.playing && !g.cutscene && !g.ui.dlg && !g.ui.menu;
    const dark = nightAmount((S.tod || 0) * 24), night = dark > 0.5;
    let best = null, bestScore = Infinity;
    for (const gate of list) {
      const T = GATES[gate.type];
      if (!T || g.gateIsOpen(gate)) continue;
      const st = this.state.get(gate) || (this.state.set(gate, { said: false, cued: false }), this.state.get(gate));
      const dx = gate.x - p.x, dz = gate.z - p.z, d = Math.sqrt(dx * dx + dz * dz), edge = d - halfW(T);
      const met = g.gateNeedMet(gate);
      // the `no` line, once per approach
      if (edge > SAY_R + 2) st.said = false;
      else if (play && !met && T.no && T.by !== 'sword' && !(T.noBy === 'day' && dark > STARLIGHT[0]) && !st.said && edge <= SAY_R) { st.said = true; g.ui.feed.push(txt(T.no), { kind: 'note', key: 'gate:' + gate.id }); }
      // the first-person cue, once per approach
      const c = T.cue;
      if (c && !c.every && !gate.stand) {   // (`stand`: something else stands there until the gate's step, js/realms/isle-finds.js)
        if (d > c.r + 1) st.cued = false;
        else if (play && fp && !st.cued && d <= c.r && (!c.night || night)) { st.cued = true; sfx(c.sfx, { x: gate.x, y: p.y, z: gate.z }); }
      }
      // context first: a tool-verb gate whose need holds
      if (!play || !T.toolVerb || !met || edge > CONTEXT.reach) continue;
      const score = fp ? this.fpAngle(gate, T, d) : Math.abs(angDiff(pl.facing, yawOf(dx, dz))) <= CONTEXT.coneTP * D2R ? d : Infinity;
      if (score < bestScore) { bestScore = score; best = gate; }
    }
    this.setTarget(best);
  },
  /** FP: the angle (rad) between the look and gate's centre when within the crosshair tolerance, else Infinity */
  fpAngle(gate, T, d) {
    const g = this.game, v = g.view, e = v.simEye ? v.simEye() : g.player.pos, y = g.world.ground(gate.x, gate.z) + Math.min((T.size ? T.size[1] : 1) / 2, 1.2);
    dir3(v.yaw, v.pitch, _d);
    const ox = gate.x - e.x, oy = y - e.y, oz = gate.z - e.z, l = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1e-3;
    const ang = Math.acos(clamp((ox * _d.x + oy * _d.y + oz * _d.z) / l, -1, 1));
    const tol = clamp(Math.atan(Math.max(halfW(T), 0.4) / Math.max(d, 0.1)) / D2R + CONTEXT.fpAdd, CONTEXT.fpMin, CONTEXT.fpMax) * D2R;
    return ang <= tol ? ang : Infinity;
  },
  /** write game.toolTarget for gate (or clear it), never over a target this module did not set */
  setTarget(gate) {
    const g = this.game;
    if (!g) return;
    if (g.toolTarget && g.toolTarget !== this.mine) { this.mine = null; return; }   // someone else's (a test's) target
    if (!gate) { if (this.mine) g.toolTarget = null; this.mine = null; return; }
    if (this.mine && this.mine.gate === gate) return;
    const T = GATES[gate.type], y = g.world.ground(gate.x, gate.z);
    this.mine = g.toolTarget = {
      verb: T.toolVerb, name: txt(T.name), needs: itemOf(needsAbility(T.needs)), gate,
      x: gate.x, y, z: gate.z, h: T.size ? T.size[1] : 1, label: T.toolVerb + ' · ' + txt(T.name), key: '{tool}',
    };
  },
};
