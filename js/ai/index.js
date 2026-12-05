// Enemy archetypes (S-040, ENGINE F17): one module per behaviour, so a species is an ENEMY entry (js/data.js) plus a
// model. Enemy (entities.js) runs the shared rules (notice, tokens, announce, wind-up telegraph, contact, knockback,
// emerge, flash) and asks its module for everything species-specific: `update` / `render` for the behaviour, `attack`
// and `glint` for the telegraph, `params` (the module's `defaults` with the entry's `params` over them, key by key) for
// the numbers and `hooks` for the rest. A module never reads a species id. Bible: docs/roadmap/bible/creatures.md#archetypes
//
// A module is { id, defaults, ranges, attack: { wind, states, kind }, glint: [x, y, z], hurtY: [y0, y1], aura: [w, h, y],
//   init(e), update(e, dt, ctx), render(e, alpha, time, k), hooks }
// - ranges: param → [lo, hi], the "allowed" column of creatures.md#archetype-table: a species may set that param only
//   inside it (tests/creatures.test.js)
// - ctx: { game, pl, d, toP, active, ready, token(), mx, mz }; update writes the frame's walk velocity into ctx.mx / mz
//   and calls ctx.token() (the shipped token request: token → announce or wind-up) to start an attack
// - k: { n, wind, breathe, sx, sy }; render poses the rig nodes `n` and adds to the body scale k.sx / k.sy
// - hurtY: the hurt volume over the body origin; aura: the wind-up halo's width, height and centre height (m)
import { ENEMY } from '../data.js';
import hopper from './hopper.js';
import shooter from './shooter.js';
import swooper from './swooper.js';
import diver from './diver.js';
import charger from './charger.js';
import lobber from './lobber.js';
import burrower from './burrower.js';
import shield from './shield.js';
import splitter from './splitter.js';
import kiter from './kiter.js';

/** what an archetype does when its module leaves a hook out: the plain shipped rule */
export const NEUTRAL = {
  /** the wind-up's length (s) */
  windup: (e) => e.p.windup,
  /** an attack state counts as an attack (tokens, contact, the wind-up pose) */
  armed: () => true,
  /** tryAttack took a token */
  onAttackStart: () => {},
  /** seconds between the end of the wind-up and the first moment the attack can hurt */
  lead: () => 0,
  /** a wind-up began */
  onWind: () => {},
  /** move() hit something */
  onBlocked: () => {},
  /** contact with Pip in state s hurts him */
  hurtsOnContact: () => false,
  /** a swing from bearing a (rad, world) is guarded (a clink, no damage) */
  guarding: () => false,
  /** the flinch after a hit lands (brk: the hit was a C chop, which breaks guards) */
  onHit: () => {},
  /** the spawn's emerge effect: true = drawn here, false = the generic one for its kind */
  emergeFx: () => false,
  /** the body scale through the emerge (t 0 → 1), or null for the generic curve of its kind */
  emergeScale: () => null,
  /** lock-on, the crosshair, swing magnetism and the sword may pick it (false: underground, never hit) */
  targetable: () => true,
  /** it poofed (game.killEnemy, after EV.KILL and its removal) */
  onPoof: () => {},
};

/** id → module */
export const AI = {};

/** add an archetype (its hooks completed from NEUTRAL) → the stored module */
export function registerArchetype(mod) {
  if (!mod || typeof mod.id !== 'string' || !mod.id) throw new Error('registerArchetype: a module needs an id');
  if (typeof mod.update !== 'function' || typeof mod.render !== 'function') throw new Error('registerArchetype: ' + mod.id + ' needs update and render');
  const m = {
    defaults: {}, ranges: {}, glint: [0, 0.78, 0.1], hurtY: [0, 0.74], aura: [1.75, 1.3, 0.48], init: () => {},
    ...mod,
    hooks: { ...NEUTRAL, ...(mod.hooks || {}) },
  };
  AI[m.id] = m;
  return m;
}

for (const m of [hopper, shooter, swooper, diver, charger, lobber, burrower, shield, splitter, kiter]) registerArchetype(m);

/** an enemy type's module (null for a type ENEMY lacks or an unregistered archetype) */
export const archetypeOf = (type) => (ENEMY[type] && AI[ENEMY[type].archetype]) || null;
/** an enemy type's params: its module's defaults with the entry's params over them ({} for an unknown type) */
export function paramsOf(type) {
  const m = archetypeOf(type);
  return m ? { ...m.defaults, ...(ENEMY[type].params || {}) } : {};
}
