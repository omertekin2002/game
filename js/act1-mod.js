// Act I deepened (module act1). S-009: one bough of the Great Tree blossoms for each Starseed placed at home, so the
// land shows the progress from anywhere in the village before the full bloom (atlas-home #great-tree). Scenery builds
// the boughs (scatter.js buildBoughs); this module decides when they blossom:
//   onSession: every bough from S.seeds at once (a seed placed = 2); the Meadow (west) bough stays in leaf (S-291)
//   attach:    on EV.CUTSCENE_END { type: 'place' }, each bough whose seed is now placed and not yet shown blossoms
//   G.debug.tree.boughs() → { north, east, south, west } (blossomed or not)
// S-010: the Place beat also refreshes the music, so the village theme takes its new layer (game.js updateMusic).
// S-011: each guardian's region heals for good when its Starseed is placed (atlas-home #healed-states, story.md
// #healed-regions), the same way: onSession sets every healed state at once; the Place beat starts the change of each
// newly placed seed and plays its sound once (non-positional: heard at the pedestal), with no camera. Scenery draws the
// fairy rings and the warm spring (scatter.js buildRings / buildSpring), wp9-world the glow-moss, the lighthouse lamp's
// day glow and day beam and the Cairn crystal's pulse (world-mod.js healSet). Nothing heals before its seed:
//   Woods  (S.seeds.woods === 2): the ring glow eases 0.15 → 1.6 over 3 s, the glow-moss shows on Grumble's Crown
//   Shores (S.seeds.shores === 2, !S.flags.nellHome): the lamp glows by day and the beam sweeps by day; once nellHome
//          is set (I.6, S-066) exactly the shipped night-only lamp returns
//   Peaks  (S.seeds.peaks === 2): the warm spring grows in; at night (nightAmount > 0.5) the Cairn crystal pulses
//          0.7-1.0 at 0.25 Hz and hums (sfx cairnHum at the crystal, every 4 s while Pip is within 40 m)
//   G.debug.heal() → { woods: { ringGlow, moss }, shores: { dayLamp }, peaks: { spring } }
// S-013: the thornvine rings (W.thorns, gates.js; combat.js cuts them, interact.js opens their pouches). EV.SESSION sets
// every ring from the save at once (a cut one hidden and not blocking, an opened pouch shown open); afterStep plays the
// first-person cue, a dry rustle at the nearest uncut ring within GATES.thornvine.cue.r m, every cue.every s.
//   G.debug.thorns() → { id: { cut, hits, blocks, ringShown, scaleY, opened, x, z } }
// S-020: all of it is home's (the boughs, the healed regions, the thornvine rings): in a world of another realm
// (W.realm !== 'home') the module does nothing. onWorld hands the new Scenery the petals' fx and, with a session
// running, shows the boughs, the healed states and the cut rings again on the rebuilt view.
import { EV } from './events.js';
import { sfx } from './core.js';
import { nightAmount } from './sky.js';
import { BOUGHS, HEAL_SC } from './scatter.js';
import { GATES, thornCut } from './gates.js';

/** S-011 timings: the lamp's day state eases over `lamp` s, the crystal pulse fades in / out over `pulseFade` s at
 *  night; pulse `hz`; the hum every `hum` s within `humR` m of the crystal while nightAmount > `night` */
export const HEAL = { lamp: 1.5, pulseFade: 2, hz: 0.25, hum: 4.0, humR: 40, night: 0.5 };
/** the sound each region plays once when it heals (audio.js) */
export const HEAL_SOUND = { woods: 'glowUp', shores: 'lampOn', peaks: 'springBubble' };

/** the boughs that should be blossomed for save S: { name: bool } */
export function boughsFor(S) {
  const seeds = (S && S.seeds) || {}, out = {};
  for (const b of BOUGHS) out[b.name] = !!(b.seed && seeds[b.seed] === 2);
  return out;
}
/** the regions healed for save S (a seed placed = 2): { woods, shores, peaks }, and dayLamp (shores and not nellHome) */
export function healFor(S) {
  const seeds = (S && S.seeds) || {}, flags = (S && S.flags) || {};
  const out = { woods: seeds.woods === 2, shores: seeds.shores === 2, peaks: seeds.peaks === 2 };
  out.dayLamp = out.shores && !flags.nellHome;
  return out;
}

const isWp9 = (m) => !!m && m.name === 'wp9-world';
/** module wp9-world (afterStep asks every step: no closure, no array made per call) */
const wp9Of = (game) => { const ms = game.modules; if (!ms) return null; for (let i = 0; i < ms.length; i++) if (isWp9(ms[i])) return ms[i]; return null; };
/** the game's world is home's (a World without a realm tag is home's too) */
const atHome = (game) => { const W = game && game.world; return !W || !W.realm || W.realm === 'home'; };

export default {
  name: 'act1',
  attach(game) {
    this.game = game;
    this.healed = { woods: false, shores: false, peaks: false };
    this.lamp = 0; this.pulse = 0; this.humT = 0; this.t = 0; this.rustleT = 0;
    const scOf = () => game.scenery;   // read at call time: setWorld swaps it (S-020)
    this.onWorld(game.world, null);
    // the thornvine rings from the save on EV.SESSION, before the modules' onSession: wp9-world's onSession checks the
    // saved position against the colliders, and Pip saved inside a cut ring must not be pushed out by its old collider
    game.events.on(EV.SESSION, () => this.thorns());
    game.events.on(EV.CUTSCENE_END, (p) => {
      if (!p || p.type !== 'place' || !atHome(game)) return;
      this.sync(false);
      this.heal(false);
      if (game.updateMusic) game.updateMusic(true);   // S-010: the village theme's new layer joins at the next bar
    });
    if (game.registerDebug) {
      game.registerDebug('tree', {
        /** { north, east, south, west }: blossomed or not */
        boughs: () => { const sc = scOf(); return sc && sc.boughState ? sc.boughState() : boughsFor(null); },
      });
      /** { woods: { ringGlow, moss }, shores: { dayLamp }, peaks: { spring } }: the healed states shown now (ringGlow the
       *  rings' current glow; dayLamp the lamp's day state, true while it is on or turning on) */
      /** { id: { cut, hits, blocks (its collider active), ringShown, scaleY, opened, x, z } } for every W.thorns ring */
      game.registerDebug('thorns', () => {
        const sc = scOf(), out = {}, st = sc && sc.thornState ? sc.thornState() : {};
        for (const T of game.thornState ? game.thornState() : []) {
          const v = st[T.ring.id] || {};
          out[T.ring.id] = { cut: T.cut, hits: T.hits, blocks: !!(T.col && T.col.active), ringShown: !!v.ringShown, scaleY: v.scaleY, opened: !!v.opened, x: T.ring.x, z: T.ring.z };
        }
        return out;
      });
      game.registerDebug('heal', () => {
        const w = wp9Of(game), S = game.S, sc = scOf();
        return {
          woods: { ringGlow: sc && sc.rings ? +sc.rings.glow.toFixed(4) : null, moss: !!(w && w.moss && w.moss.shown) },
          shores: { dayLamp: !!(this.healed.shores && healFor(S).dayLamp) },
          peaks: { spring: !!(sc && sc.spring && sc.spring.on) },
        };
      });
    }
  },
  onSession() { this.sync(true); this.heal(true); },
  /** S-020: the new Scenery gets the petals' fx (a bough blossoming); with a session running at home, the rebuilt view
   *  shows the boughs, the healed regions and the rings cut or opened, at once and silent (hit counts carry on) */
  onWorld() {
    const g = this.game, sc = g.scenery;
    if (sc) sc.fx = g.fx;   // the petals of a bough blossoming
    if (!g.S || g.state !== 'play' || !atHome(g)) return;
    this.sync(true);
    this.heal(true);
    for (const T of g.thornState ? g.thornState() : []) {
      if (T.cut && sc && sc.witherThorn) sc.witherThorn(T.ring.id, true);
      if (sc && sc.setPouch) sc.setPouch(T.ring.id, !!(g.S.chests && g.S.chests[T.ring.id]));
    }
  },
  /** S-013: every thornvine ring from the save, at once: cut (hidden, its collider inactive) or whole and blocking, and
   *  each pouch open once taken (S.chests[id]). Runtime hit counts start again */
  thorns() {
    const g = this.game, S = g && g.S, sc = g && g.scenery;
    if (!S || !g.thornState || !atHome(g)) return;
    this.rustleT = 0;
    for (const T of g.thornState()) {
      const id = T.ring.id;
      T.hits = 0; T.hitT = -Infinity; T.lastSwing = -1;
      if (thornCut(S, id)) g.cutThorn(T, true);
      else {
        T.cut = false;
        if (T.col) T.col.active = true;
        if (sc && sc.witherThorn) sc.witherThorn(id, true, false);
      }
      if (sc && sc.setPouch) sc.setPouch(id, !!(S.chests && S.chests[id]));
    }
  },
  /** blossom every bough whose seed is placed and not yet shown (instant: also return the others to leaf at once) */
  sync(instant) {
    const g = this.game, sc = g && g.scenery;
    if (!sc || !sc.setBough || !g.S || !atHome(g)) return;
    const want = boughsFor(g.S), now = sc.boughState();
    for (const name in want) {
      if (instant) sc.setBough(name, want[name], true);
      else if (want[name] && !now[name]) sc.setBough(name, true, false);
    }
  },
  /** S-011: set the healed states from S.seeds. instant (a session): every state at once, healed or not, silent; else
   *  (the Place beat): each region newly healed starts its change and plays its sound once */
  heal(instant) {
    const g = this.game, sc = g && g.scenery, w = wp9Of(g);
    if (!g || !g.S || !atHome(g)) return;
    const want = healFor(g.S);
    for (const id of ['woods', 'shores', 'peaks']) {
      if (!instant && (!want[id] || this.healed[id])) continue;
      this.healed[id] = want[id];
      if (id === 'woods') {
        if (sc && sc.setRingGlow) sc.setRingGlow(want.woods ? HEAL_SC.ringHealed : HEAL_SC.ring, instant);
        if (w && w.healSet) w.healSet('moss', want.woods);
      } else if (id === 'peaks') {
        if (sc && sc.setSpring) sc.setSpring(want.peaks, instant);
      }
      if (!instant) sfx(HEAL_SOUND[id]);
    }
    if (instant) {
      this.lamp = want.dayLamp ? 1 : 0; this.pulse = 0; this.humT = 0;
      if (w && w.healSet) { w.healSet('lamp', this.lamp); w.healSet('crystal', 0); }
    }
  },
  /** the states that move every step: the lamp's day state (toward dayLamp, so setting nellHome turns it back off), the
   *  Cairn crystal's night pulse and its hum */
  afterStep(dt) {
    this.rustle(dt);
    const g = this.game, S = g && g.S, w = wp9Of(g);
    if (!S || !w || !w.healSet || !(dt > 0) || !atHome(g)) return;
    this.t += dt;
    const lampTo = this.healed.shores && !(S.flags && S.flags.nellHome) ? 1 : 0;
    if (this.lamp !== lampTo) {
      this.lamp = lampTo > this.lamp ? Math.min(1, this.lamp + dt / HEAL.lamp) : Math.max(0, this.lamp - dt / HEAL.lamp);
      w.healSet('lamp', this.lamp);
    }
    const night = this.healed.peaks && nightAmount(((S.tod || 0) * 24) % 24) > HEAL.night;
    const pTo = night ? 1 : 0;
    if (this.pulse !== pTo) this.pulse = pTo > this.pulse ? Math.min(1, this.pulse + dt / HEAL.pulseFade) : Math.max(0, this.pulse - dt / HEAL.pulseFade);
    if (this.pulse > 0 || (w.heal && w.heal.crystal > 0)) w.healSet('crystal', this.pulse * (0.5 - 0.5 * Math.cos(this.t * HEAL.hz * Math.PI * 2)));
    const c = w.heal && w.heal.cairn, p = g.player && g.player.pos;
    if (night && c && p && (p.x - c.x) ** 2 + (p.z - c.z) ** 2 <= HEAL.humR * HEAL.humR) {
      this.humT -= dt;
      if (this.humT <= 0) { this.humT = HEAL.hum; sfx('cairnHum', { x: c.x, y: c.y, z: c.z }); }
    } else this.humT = 0;
  },
  /** S-013: the thornvine cue: a dry rustle at the nearest uncut ring within cue.r m, the first at once, then every
   *  cue.every s while one stays in range */
  rustle(dt) {
    const g = this.game, p = g && g.S && g.player && g.player.pos, cue = GATES.thornvine.cue;
    if (!p || !g.thornState || !(dt > 0) || !atHome(g)) return;
    let best = null, bd = cue.r * cue.r;   // squared distances: the nearest is the same ring
    const list = g.thornState();
    for (let i = 0; i < list.length; i++) {
      const T = list[i];
      if (T.cut) continue;
      const dx = T.ring.x - p.x, dz = T.ring.z - p.z, d = dx * dx + dz * dz;
      if (d <= bd) { bd = d; best = T.ring; }
    }
    if (!best) { this.rustleT = 0; return; }
    this.rustleT -= dt;
    if (this.rustleT <= 0) { this.rustleT = cue.every; sfx(cue.sfx, { x: best.x, y: best.y + 0.6, z: best.z }); }
  },
};
