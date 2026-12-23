// The move runner (S-043, ENGINE F18): runs a `bout` boss from its def (defs.js) and its module (one file per boss, e.g.
// grumble.js, pinch.js, frostbun.js). It owns the shared flow, generalised from the shipped Boss.pickAttack and aiShroom: the cool-down between
// a recover and the next tell, the pick from the current phase's weighted table (the debug forceAtk first) and the hand
// to the move's start; the module owns each state's body. Boss (bosses.js) still owns everything around it: wind-up tells,
// openings, the shrug, contact, `enraged` and `speedK`. Bible: docs/roadmap/bible/creatures.md#boss-framework
import { actors as TA } from '../tune.js';
import { rand } from '../util.js';

export class MoveRunner {
  constructor(boss, def, mod) {
    this.b = boss; this.def = def; this.mod = mod;
    /** [lo, hi] s between a recover and the next tell: def.cool names a TUNE.actors.cool entry, or is the pair itself */
    this.cool = Array.isArray(def.cool) ? def.cool : TA.cool[def.cool];
  }
  /** the phase for the boss's HP now: the one with the smallest `below` that is still ≥ hp / maxHp, in any listed order
   *  (none: the one with the largest `below`) */
  phase() {
    const f = this.b.hp / this.b.maxHp;
    let best = null, top = this.def.phases[0];
    for (const p of this.def.phases) {
      if (p.below >= f && (!best || p.below < best.below)) best = p;
      if (p.below > top.below) top = p;
    }
    return best || top;
  }
  /** a table row's weight now: 0 when its predicate (third element, a name in mod.predicates) says no */
  weight(row) { return row[2] && !this.mod.predicates[row[2]](this.b) ? 0 : row[1]; }
  /** the next move's name: a queued G.debug.actors.boss move first (when this phase's table has it), else a weighted
   *  draw with one Math.random() call, skipping zero-weight rows (null when no move is eligible) */
  pick() {
    const b = this.b, table = this.phase().table.map((r) => [r[0], this.weight(r)]);
    if (b.forceAtk) { const n = b.forceAtk; b.forceAtk = null; if (table.some((t) => t[0] === n)) return n; }
    const tot = table.reduce((s, t) => s + t[1], 0);
    if (!(tot > 0)) return null;
    let r = Math.random() * tot, last = null;
    for (const [n, w] of table) {
      if (!(w > 0)) continue;
      last = n;
      r -= w;
      if (r <= 0) return n;
    }
    return last;
  }
  /** the next cool-down (s): def.cool over the enraged pace, or def.coolP2 as it stands once enraged (S-061a) */
  coolDown() { const b = this.b, P2 = b.enraged && this.def.coolP2; return P2 ? rand(...P2) : rand(...this.cool) / b.speedK; }
  /** count the cool-down down; true once it has run out (the walk then calls attack) */
  ready(dt) { this.b.cool -= dt; return this.b.cool <= 0; }
  /** pick a move and start its wind-up → its name (null when no move is eligible; the boss keeps walking) */
  attack(ctx) {
    const name = this.pick();
    if (!name) return null;
    this.mod.moves[name].start(this.b, ctx);
    return name;
  }
  /** one step of the boss's current state (Boss.update, after the shrug checks). Pip's yaw and distance are read before
   *  the state body; b.onEdge (what the arena wall does to the boss this step, set by a rush state) starts out null */
  tick(dt) {
    const b = this.b, s = this.mod.states[b.state];
    // one ctx per runner, refilled each step (states and moves read it during the call only)
    const ctx = this._ctx || (this._ctx = { k: 0, toP: 0, d: 0 });
    ctx.k = b.speedK; ctx.toP = b.dirTo(); ctx.d = b.dist();
    b.onEdge = null;
    if (s) s(b, dt, ctx);
  }
  /** the module's every-step work before the shrug checks, whatever the state (Boss.update) */
  always(dt) { if (this.mod.always) this.mod.always(this.b, dt); }
}
