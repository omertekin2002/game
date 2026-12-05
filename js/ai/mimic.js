// mimic (S-042): sits as a closed chest (the shipped chest model, enemyDef 'mimic_chest', with two tiny eye glints that
// show only inside a light source). Disguised it is not targetable (no lock-on, crosshair or name), never notices Pip
// from afar (no '!') and never moves. Within `notice` m it shudders with a '?' over it for `spring` s, then wakes: it
// hops toward Pip and bites (a stripe `bite` m long drawn for `biteWind` s, then a short lunge that hurts only inside
// it: the shield's rule). After `bites` bites it is tired for `tired` s (a gold opening). A poof always drops `gems`
// gems and leaves the empty chest behind as a harmless prop. Placed only, in slots a map names, never in place of a real
// chest, a counted collectible or a key (js/data.js PLACED_ARCHETYPES). The Chime Bell (systems.md chime_bell, not
// built yet) ignores it: `findable: false` is what a finder reads. Bible: creatures.md#archetype-table
import { G, sfx } from '../core.js';
import { dampAngle, rand, angDiff } from '../util.js';
import { lungeShape, inLunge } from './shield.js';

const LUNGE_T = 0.25;   // the bite's lunge (s)
const HOP_T = 0.42;     // one approach hop (s)
const HOP_H = 0.35;     // its height (m)

/** a light source on it (game.litAt): its eyes glint */
const lit = (e) => !!(G.game && typeof G.game.litAt === 'function' && G.game.litAt(e.pos.x, e.pos.z));
function dropStripe(e) { if (e.stripe && G.fx) G.fx.ground.remove(e.stripe); e.stripe = null; }

/** the empty chest it leaves behind: the chest rig without eyes, lid ajar, in the world's scenery (it goes with the
 *  world), no collider and nothing to open */
function leaveChest(e) {
  const r = e.makeRig('mimic_chest');
  if (r.nodes.eyes) r.nodes.eyes.visible = false;
  if (r.nodes.lid) r.nodes.lid.rotation.x = -0.5;
  r.root.position.set(e.pos.x, G.world.ground(e.pos.x, e.pos.z), e.pos.z);
  r.root.rotation.y = e.facing;
  const parent = (G.scenery && G.scenery.root) || G.scene;
  parent.add(r.root);
  e.leftover = r.root;
  return r.root;
}

export default {
  id: 'mimic',
  placed: true,
  findable: false,
  // notice: it springs when Pip comes this close (m); spring: the shudder with its '?' (s); bite: the bite's stripe (m);
  // biteWind: the bite's wind-up (s); bites: bites before it tires; tired: the gold opening (s); gems: its sure drop;
  // hopSpeed: its approach (m/s); tier: pattern tier (creatures.md#tiers; only 1 is built)
  defaults: { notice: 2.5, spring: 0.8, bite: 2.2, biteWind: 0.60, bites: 3, tired: 1.5, gems: 5, hopSpeed: 2.6, tier: 1 },
  ranges: {},
  attack: { wind: 'biteWind', states: ['biteWind', 'bite'], kind: 'lunge' },
  glint: [0, 0.55, 0.4],
  hurtY: [0, 0.85],
  aura: [1.7, 1.2, 0.42],
  init(e) { e.state = 'disguised'; e.st = 0; e.bitesDone = 0; e.stripe = null; e.hopT = 0; e.leftover = null; },
  update(e, dt, ctx) {
    const { pl, d, toP, active, ready } = ctx, P = e.p;
    let mx = 0, mz = 0;
    if (e.state === 'disguised') {
      // a chest: nothing moves until Pip is within `notice`, then the shudder and its '?'
      if (d < P.notice && pl.state !== 'dizzy') {
        e.state = 'spring'; e.st = P.spring; e.springT = G.game.clock ? G.game.clock.simTime : 0;
        if (G.fx) e.ask = G.fx.ground.alert(e, e.ai.hurtY[1], { glyph: 'ask', dur: P.spring });
        sfx('creak', { x: e.pos.x, y: e.pos.y + 0.4, z: e.pos.z });
      }
    } else if (e.state === 'spring') {
      e.facing = dampAngle(e.facing, toP, 3, dt);
      if (e.st <= 0) { e.state = 'idle'; e.st = 0; e.noticed = true; e.noticeT = 0; e.forgetT = 0; e.cool = 0; }
    } else if (e.state === 'idle') {
      if (active) {
        e.facing = dampAngle(e.facing, toP, 8, dt);
        if (ready && e.cool <= 0 && d <= P.bite && Math.abs(angDiff(e.facing, toP)) < 0.35) ctx.token();
        else if (d > P.bite * 0.75 && e.st <= 0) { e.state = 'hop'; e.st = HOP_T; e.hopT = 0; e.hopA = toP; }
      }
    } else if (e.state === 'hop') {
      e.hopT += dt;
      e.hop = Math.sin(Math.min(1, e.hopT / HOP_T) * Math.PI) * HOP_H;
      mx = Math.sin(e.hopA) * P.hopSpeed; mz = Math.cos(e.hopA) * P.hopSpeed;
      e.facing = dampAngle(e.facing, e.hopA, 10, dt);
      if (e.st <= 0) { e.state = 'idle'; e.st = 0.15; e.hop = 0; e.squash = 0.6; }
    } else if (e.state === 'biteWind') {
      if (e.stripe) e.stripe.flash = e.st <= 0.3 ? 1 : 0;
      if (e.st <= 0) { e.state = 'bite'; e.st = LUNGE_T; e.bitHit = false; sfx('snap', { x: e.pos.x, y: e.pos.y + 0.4, z: e.pos.z }); }
    } else if (e.state === 'bite') {
      const S = lungeShape(e, P.bite);
      mx = Math.sin(e.biteA) * (S.lunge / LUNGE_T); mz = Math.cos(e.biteA) * (S.lunge / LUNGE_T);
      if (!e.bitHit && inLunge(e, pl, e.biteX, e.biteZ, e.biteA, P.bite, S)) { e.bitHit = true; G.game.playerHurt(1, e.pos.x, e.pos.z); }
      if (e.st <= 0) {
        dropStripe(e);
        e.bitesDone++;
        if (e.bitesDone >= P.bites) { e.state = 'tired'; e.st = P.tired; e.opening = true; e.bitesDone = 0; }
        else { e.state = 'idle'; e.st = 0.3; e.cool = rand(0.5, 0.8); }
      }
    } else if (e.state === 'tired') {
      if (e.st <= 0) { e.state = 'idle'; e.st = 0; e.opening = false; e.cool = rand(0.8, 1.2); }
    }
    ctx.mx = mx; ctx.mz = mz;
  },
  render(e, alpha, time, k) {
    const n = k.n, s = e.state;
    // the lid: shut while disguised, rattling in the shudder, ajar while awake, wide through the bite's wind-up, snapping
    // shut on the bite, hanging open while tired
    let lid = -0.18 - Math.abs(Math.sin(time * 5)) * 0.06;
    if (s === 'disguised') lid = 0;
    else if (s === 'spring') lid = -Math.abs(Math.sin(time * 30)) * 0.12;
    else if (s === 'biteWind') lid = -0.25 - 0.75 * k.wind;
    else if (s === 'bite') lid = -0.9 * Math.max(0, e.st / LUNGE_T);
    else if (s === 'tired') lid = -0.55 + Math.sin(time * 3) * 0.05;
    if (n.lid) n.lid.rotation.x = lid;
    // eyes: hidden while disguised unless a light source is on it (the Lantern's hint), shown once it is awake
    if (n.eyes) n.eyes.visible = s !== 'disguised' || lit(e);
    e.root.rotation.z = s === 'spring' ? Math.sin(time * 42) * 0.06 : s === 'tired' ? Math.sin(time * 10) * 0.1 : 0;
    if (s !== 'disguised') { k.sy += k.breathe; k.sx -= k.breathe; }
    if (s === 'biteWind') { k.sy += 0.1 * k.wind; }
  },
  hooks: {
    windup: (e) => e.p.biteWind,
    // disguised: a chest (no lock-on, no crosshair, never hit), never noticing Pip from afar and never moving
    targetable: (e) => e.state !== 'disguised',
    noticeRange: (e) => (e.state === 'disguised' || e.state === 'spring' ? 0 : null),
    anchored: (e) => e.state === 'disguised' || e.state === 'spring',
    // the stripe goes down along its facing as the wind-up starts and does not follow Pip
    onWind: (e) => {
      const S = lungeShape(e, e.p.bite);
      e.biteA = e.facing; e.biteX = e.pos.x; e.biteZ = e.pos.z;
      dropStripe(e);
      if (G.fx) { e.stripe = G.fx.ground.stripe(e.pos.x, G.world.ground(e.pos.x, e.pos.z), e.pos.z, e.biteA, e.p.bite, S.half * 2, { end: true }); e.stripe.owner = e; }
    },
    onBlocked: (e) => { if (e.state === 'bite') e.st = Math.min(e.st, 0.05); },
    // a landed hit calls off the bite's wind-up
    onHit: (e) => { if (e.state === 'biteWind') { dropStripe(e); e.state = 'idle'; e.st = 0.3; e.cool = rand(0.6, 0.9); } },
    gems: (e) => ({ chance: 1, values: [e.p.gems] }),
    onPoof: (e) => { dropStripe(e); leaveChest(e); },
    onRemove: (e) => dropStripe(e),
  },
};
