// ghost (S-042): drifts toward Pip at `drift` m/s; within `reach` (3 m) it swells and brightens for `bumpWind` s with a
// rising glass chime (module.cue: the chime starts with the wind-up while the swell eases in, so the sound comes before
// the shape, creatures.md#telegraphs), then bumps `bump` m in `bumpT` s. Unlit it is drawn at `alphaUnlit` opacity
// without its ink outline and hooks.hittable is false: swings pass through with a soft whiff and no hit-stop
// (combat.js swordEnemy); lock-on still keeps it, so the player sees what to light. Lit (game.litAt, js/lights-mod.js)
// it is opaque and hittable. The first time light touches it, it flinches back `shyBack` m in `shyT` s with a squeak
// (once per ghost). It keeps to where a walker could go plus the air over pits and deep water, and collides with props
// and walls (params.solid, entities.js), so it never passes through walls. Unlit ghosts still telegraph and still bump.
// S-058: a rig with a `wick` node (the Dimling) lights it gold as it poofs and floats up a little while its body fades:
// it was only looking for a light. "Ghost" is a code word: what the player reads calls them shy lights (charter.md N2).
// Bible: creatures.md#archetype-table
import { Vector3 } from 'three';
import { G, sfx } from '../core.js';
import { clamp, dampAngle, rand, TAU, Ease } from '../util.js';

const WICK = 0xffd98a, WICK_GLOW = 1.2, HALO = 0xa0762e;   // the lit wick and the warm light round it (additive)
const POOF_T = 0.9, POOF_UP = 0.35;       // the poof's last sight of it (s) and how far it floats up (m)

/** the middle of the rig's wick in the world → out */
function wickTip(e, out) {
  const n = e.wickNode;
  n.updateWorldMatrix(true, false);
  return out.setFromMatrixPosition(n.matrixWorld);
}
/** the rig's wick (its node, or in a GLB the object of that name) → its materials, those nothing else of the rig wears */
function wickMats(e) {
  let node = e.nodes.wick || null;
  if (!node) e.root.traverse((o) => { if (!node && o.name === 'wick') node = o; });
  e.wickNode = node;
  if (!node) return [];
  const own = new Set(), others = new Set();
  node.traverse((o) => { if (o.isMesh && e.mats.includes(o.material)) own.add(o.material); });
  e.root.traverse((o) => { if (!o.isMesh) return; let p = o; while (p && p !== node) p = p.parent; if (!p) others.add(o.material); });
  return [...own].filter((m) => !others.has(m) && m.emissive);
}

/** inside a light source (game.litAt; none registered: unlit), or in a dungeon room that is not dark (S-057, game.roomLit,
 *  js/dungeon-mod.js: the solver lets Pip clear a ghost wave there without the Lantern) */
export const litAt = (x, z) => { const g = G.game; return !!g && ((typeof g.litAt === 'function' && g.litAt(x, z)) || (typeof g.roomLit === 'function' && g.roomLit(x, z))); };

/** is ghost e in light (S-093b: one of a wave with `lamp` in lamplight only, however bright its room is) */
const litOn = (e) => (e.lampOnly ? !!(G.game && typeof G.game.litAt === 'function' && G.game.litAt(e.pos.x, e.pos.z)) : litAt(e.pos.x, e.pos.z));

export default {
  id: 'ghost',
  cue: 'ghostChime',
  // drift: its approach (m/s); alphaUnlit: its opacity outside light; bumpWind: the swell, the wind-up (s); bump (m) in
  // bumpT (s): the bump; shyBack (m) in shyT (s): the first-light flinch; reach: it swells within this (m); rest: after a
  // bump (s); tier: pattern tier (creatures.md#tiers; only 1 is built)
  // alt: the heights over the ground its body stays between (m; 0.8 m apart, as hurtY), bobbing `bob`
  // m at `bobHz`; solid: it keeps to rooms and collides (entities.js); spawnEmerge: a rolled spawn fades in
  defaults: { drift: 1.2, alphaUnlit: 0.25, bumpWind: 0.65, bump: 3, bumpT: 0.3, shyBack: 1.0, shyT: 0.4, reach: 3, rest: 0.6, tier: 1, alt: [0.3, 1.1], bob: 0.15, bobHz: 0.6, solid: true, spawnEmerge: 'fade' },
  ranges: { bumpWind: [0.60, 0.80] },
  attack: { wind: 'swell', states: ['swell', 'bump'], kind: 'lunge' },
  // over its altitude, the low end of params.alt (init): the hurt volume fills the band and does not bob
  glint: [0, 0.42, 0.35],
  hurtY: [0, 0.8],
  // a small halo: its see-through body does not hide the halo's middle the way an opaque body does
  aura: [1.1, 1.1, 0.4],
  init(e) {
    e.lit = false; e.shied = false; e.shies = 0;
    e.alt = e.altCur = e.p.alt[0];
    // see-through: every body material blends (opacity set per frame, up to its own in light); the ink hulls show only in
    // light. It still writes depth, so no part of it shows through another
    e.solidA = e.mats.map((m) => m.opacity);
    for (const m of e.mats) { m.transparent = true; m.needsUpdate = true; }
    e.wick = wickMats(e);
    e.hulls = [];
    // drawn after the wind-up halo (renderOrder 1), so the halo glows behind it, not over it
    e.root.traverse((o) => { if (o.isMesh) { o.renderOrder = 2; if (!e.mats.includes(o.material)) e.hulls.push(o); } });
  },
  update(e, dt, ctx) {
    const { d, toP, active, ready } = ctx, P = e.p;
    let mx = 0, mz = 0;
    // light: the first touch makes it flinch back (once); an attack in progress is called off
    const lit = litOn(e);
    if (lit && !e.lit && !e.shied) {
      e.shied = true; e.shies++;
      e.state = 'shy'; e.st = P.shyT; e.shyA = toP + Math.PI;
      sfx((e.def.voice && e.def.voice.shy) || 'squeak', { x: e.pos.x, y: e.pos.y + 0.6, z: e.pos.z });
    }
    e.lit = lit;
    if (e.state === 'idle') {
      if (active) {
        e.facing = dampAngle(e.facing, toP, 4, dt);
        if (d > 1.2) { mx = Math.sin(toP) * P.drift; mz = Math.cos(toP) * P.drift; }
        if (ready && e.cool <= 0 && e.inReach(d)) ctx.token();
      } else {
        if (e.st <= 0) { e.wa = rand(0, TAU); e.st = rand(1.5, 3); }
        mx = Math.sin(e.wa ?? 0) * P.drift * 0.4; mz = Math.cos(e.wa ?? 0) * P.drift * 0.4;
        e.facing = dampAngle(e.facing, e.wa ?? e.facing, 2, dt);
      }
    } else if (e.state === 'swell') {
      e.facing = dampAngle(e.facing, toP, 8, dt);
      if (e.st <= 0) { e.state = 'bump'; e.st = P.bumpT; e.bumpA = toP; }
    } else if (e.state === 'bump') {
      const sp = P.bump / P.bumpT;
      mx = Math.sin(e.bumpA) * sp; mz = Math.cos(e.bumpA) * sp;
      if (e.st <= 0) { e.state = 'rest'; e.st = P.rest; }
    } else if (e.state === 'rest') {
      if (e.st <= 0) { e.state = 'idle'; e.st = 0; e.cool = rand(1.2, 1.8); }
    } else if (e.state === 'shy') {
      const sp = P.shyBack / P.shyT;
      mx = Math.sin(e.shyA) * sp; mz = Math.cos(e.shyA) * sp;
      if (e.st <= 0) { e.state = 'idle'; e.st = 0; e.cool = Math.max(e.cool, 0.8); }
    }
    ctx.mx = mx; ctx.mz = mz;
  },
  render(e, alpha, time, k) {
    // it floats, bobbing; the swell eases in (slow first, after the chime has started) to ×1.3 and brightens
    e.root.position.y += e.p.bob * (0.5 + 0.5 * Math.sin(time * e.p.bobHz * TAU + e.ph));
    const sw = e.state === 'swell' ? Ease.inCubic(k.wind) : 0;
    k.sx += 0.3 * sw + k.breathe; k.sy += 0.3 * sw - k.breathe;
    if (e.state === 'shy') { k.sx -= 0.15; k.sy += 0.1; }
    if (k.n.tail) { k.n.tail.rotation.x = Math.sin(time * 2.6 + e.ph) * 0.1; k.n.tail.rotation.z = Math.sin(time * 1.9 + e.ph * 2) * 0.12; }
    const lit = litOn(e), a = lit ? 1 : Math.min(1, e.p.alphaUnlit + 0.35 * sw);
    // emerge 'fade' (S-058): from nothing to that opacity where it floats, the ink last
    const f = e.emerging && e.emergeKind === 'fade' ? clamp(e.emergeT / e.emergeDur, 0, 1) : 1;
    e.mats.forEach((m, i) => { m.opacity = Math.min(a, e.solidA[i]) * f; });
    for (const h of e.hulls) h.visible = lit && f === 1;
  },
  hooks: {
    windup: (e) => e.p.bumpWind,
    // only inside light: unlit, a swing passes through it (combat.js plays the whiff)
    hittable: (e) => litOn(e),
    hurtsOnContact: (e, s) => s === 'bump',
    // the bump ends at a wall
    onBlocked: (e) => { if (e.state === 'bump') { e.state = 'rest'; e.st = e.p.rest; } },
    // a landed hit calls off the swell
    onHit: (e) => { if (e.state === 'swell' || e.state === 'bump') { e.state = 'rest'; e.st = 0.4; } },
    emergeScale: (e, kind, t) => (kind === 'sky' || kind === 'water' ? null : kind === 'fade' ? 1 : Ease.outCubic(t)),
    emergeFx: (e, kind, x, y, z, fx) => { for (let i = 0; i < 4; i++) fx.sparkle(x, y + 0.5, z, 0xe8f0ff, 1, 0.3); return true; },
    // the poof: a rig with a wick stays POOF_T s (fx.linger): the wick turns gold, the body fades and the lit wick floats off
    onPoof: (e) => {
      if (!e.wick.length || !G.fx) return;
      const r = e.root, y0 = r.position.y, s0 = r.scale.x;
      for (const h of e.hulls) h.visible = false;
      // (its own colour nearly out: under a lamp the two together would burn out to white)
      for (const m of e.wick) { m.color.setScalar(0.15); m.emissive.setHex(WICK); m.emissiveIntensity = WICK_GLOW; }
      for (const m of e.mats) m.depthWrite = false;   // fading, it hides nothing behind it
      // a small warm light goes with it: one glow moved each frame (spawned per frame it would shine brighter the higher the
      // frame rate). It lives long enough that only its alpha here fades it
      const at = new Vector3(), glow = G.fx.glow(r.position.x, r.position.y, r.position.z, HALO, 0.6, POOF_T * 2);
      G.fx.linger(r, POOF_T, (t) => {
        r.position.y = y0 + POOF_UP * Ease.outCubic(t);
        r.scale.setScalar(s0 + (1 - s0) * Math.min(1, t * 5));
        for (const [i, m] of e.mats.entries()) {
          m.opacity = e.wick.includes(m) ? clamp((1 - t) * 4, 0, 1) : e.solidA[i] * clamp(1 - t * 1.8, 0, 1);
          m.userData.flash.value = 0;
        }
        if (!glow) return;
        wickTip(e, at);
        glow.x = at.x; glow.y = at.y; glow.z = at.z; glow.a = 0.8 * clamp((1 - t) * 4, 0, 1);
      }, () => { if (glow) glow.life = 0; for (const m of e.mats) m.dispose(); });
    },
  },
};
