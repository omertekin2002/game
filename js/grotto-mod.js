// Module grotto (S-077; docs/roadmap/bible/side-content.md#ss-07, cast.md#puddle): what Puddle's side story changes on the screen. What the save says is
// js/content/grotto.js; the cave itself, its lanterns, curtain, stones and pad are the dungeon module's (js/dungeon-mod.js).
//  At home, in the well (js/world-mod.js buildFrog: this.frog of module wp9-world), from the Lantern on:
//   - a tiny plip every CUE.every s while Pip is within CUE.r m, and with it a ring on the water; the frog looks round;
//   - by night the lily pad is empty until he has his own again (frogAway);
//   - the bucket rope from the first Peek on (flag ss07.peeked), and the way down with it (js/content/portals.js home:well);
//   - once the story is done the water glows gold by night.
//   peeked(p): the frog's answer to a Peek (js/interact.js peekWell): he waves p.waves times, then points down.
//  In the grotto: Puddle's pad under him and the shaft of light from the well over his stool, once he has it back. It opens over SHAFT.t s and is there on every visit.
//  G.debug.grotto() → { home: { rope, gold, away, rings } | null, cave: { pad, shaft: 0-1 } | null }
import * as THREE from 'three';
import { sfx } from './core.js';
import { nightAmount } from './sky.js';
import { test } from './cond.js';
import { WELL_ID, PEEKED, DONE, frogAway } from './content/grotto.js';
import { WELL, wellRopeModel } from './props.js';
import { ITEM_MODELS } from './tool-run.js';
import { lilyPadBuilt } from './models.js';
import { toonMat, sharedOutline, meshWithOutline } from './toon.js';
import { len2, smoothstep } from './util.js';

export const CUE = { every: 20, r: 12, ringT: 1.6 };
/** the shaft of light: how wide and how high it is (m), how strong, how long it takes to open (s) */
export const SHAFT = { w: 1.5, h: 4.9, a: 0.8, t: 2.5, color: 0xfff4d6 };
/** a small texture of light: f(u, v) 0-1, v down from the top */
function lightTex(f, n = 64) {
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.fill(Math.round(255 * f((x + 0.5) / n, 1 - (y + 0.5) / n)), (y * n + x) * 4, (y * n + x) * 4 + 4);
  const t = new THREE.DataTexture(d, n, n);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
/** the gold on the well's water at night: its colour (the bible's #ffe9a8 is what it shows as over the blue), how much of it (less, and the blue makes it
 *  green), and the soft light over it: its size (m), how strong */
const GOLD = { color: 0xffb54e, a: 0.88, halo: 0xffc46e, size: 2.4, k: 0.2 };
const own = (o, dist = 40) => { o.traverse((q) => { q.userData.cull = { dist }; q.userData.warm = true; q.raycast = () => {}; }); return o; };

/** his lily pad, under him: the rig's node, or the one called `pad` of a GLB in his slot (S-079) */
export const padOf = (who) => (who && (who.nodes.pad || who.root.getObjectByName('pad'))) || null;

export default {
  name: 'grotto',
  attach(game) {
    this.game = game; game.grotto = this;
    this.home = this.cave = null; this.wait = 4;
    ITEM_MODELS.lily_pad = lilyPadBuilt;
    if (game.registerDebug) game.registerDebug('grotto', () => this.state());
    this.onWorld(game.world);
  },
  onSession() { this.wait = 4; if (this.cave) this.cave.k = this.is(DONE) ? 1 : 0; },
  is(k) { const S = this.game.S; return !!S && test(S, 'flag:' + k); },
  onWorld(W) {
    this.drop();
    const well = W && !W.dungeon && (W.realm || 'home') === 'home' ? (W.props || []).find((p) => p.type === 'well') : null;
    if (well) this.buildWell(W, well);
    if (W && W.realm === WELL_ID) this.buildCave(W);
  },
  drop() {
    for (const v of [this.home, this.cave]) if (v) { v.root.removeFromParent(); for (const q of v.free) q.dispose(); }
    this.home = this.cave = null;
  },
  warmRoots() { return this.cave ? [this.cave.root] : []; },

  // ------------------------------------------------------------------ the well
  buildWell(W, well) {
    const root = new THREE.Group(), wood = toonMat({}), y = well.y + WELL.water;
    root.name = 'well (Puddle)'; root.position.set(well.x, 0, well.z); root.rotation.y = well.rot;
    const rope = meshWithOutline(wellRopeModel(), wood, sharedOutline('prop'), { cast: false });
    rope.position.y = well.y;
    const discG = new THREE.CircleGeometry(WELL.inner - 0.02, 24).rotateX(-Math.PI / 2), discM = new THREE.MeshBasicMaterial({ color: GOLD.color, transparent: true, opacity: 0, depthWrite: false, fog: false });
    const gold = new THREE.Mesh(discG, discM), ringG = new THREE.RingGeometry(0.9, 1, 32).rotateX(-Math.PI / 2), ringM = new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0, depthWrite: false, fog: false });
    const ring = new THREE.Mesh(ringG, ringM);
    gold.position.y = y + 0.012; ring.position.y = y + 0.016; gold.renderOrder = 1; ring.renderOrder = 2;
    gold.visible = ring.visible = rope.visible = false;
    const haloT = lightTex((u, v) => Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 2) ** 2), haloM = new THREE.SpriteMaterial({ map: haloT, color: GOLD.halo, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const halo = new THREE.Sprite(haloM);
    halo.position.y = y + 0.35; halo.scale.setScalar(GOLD.size); halo.visible = false; halo.renderOrder = 3;
    root.add(rope, gold, ring, halo);
    this.game.scene.add(own(root));
    const ropeG = []; rope.traverse((o) => { if (o.geometry) ropeG.push(o.geometry); });
    this.home = { root, rope, gold, ring, halo, x: well.x, y, z: well.z, t: 9, free: [...ropeG, wood, discG, discM, ringG, ringM, haloT, haloM] };
  },
  frog() { const m = (this.game.modules || []).find((q) => q && q.name === 'wp9-world'); return (m && m.frog) || null; },
  peeked(p) {
    const f = this.frog();
    if (this.home) { this.home.t = 0; }
    if (f) { f.waveT = p.waves > 1 ? f.TWICE : p.waves ? 2.2 : 0; f.pointT = p.points ? 5 : 0; }
  },
  stepWell(dt) {
    const g = this.game, v = this.home, p = g.player.pos, S = g.S, play = g.state === 'play' && !!S, got = play && this.is('lanternGot'), done = play && this.is(DONE), f = this.frog();
    if (f) f.away = play && frogAway(S, g.talkCtx());
    v.rope.visible = play && this.is(PEEKED);
    const k = done ? nightAmount(((S.tod * 24) % 24 + 24) % 24) : 0;
    v.gold.visible = v.halo.visible = k > 0.02; v.gold.material.opacity = GOLD.a * k; v.halo.material.opacity = GOLD.k * k * (1 + 0.1 * Math.sin(g.time * 1.1));
    v.t += dt;
    this.wait -= dt;
    if (got && this.wait <= 0 && g.playing && len2(p.x - v.x, p.z - v.z) < CUE.r) {
      this.wait = CUE.every; v.t = 0;
      sfx('plip', { x: v.x, y: v.y, z: v.z });
    }
    const r = v.t / CUE.ringT;
    v.ring.visible = r < 1;
    if (r < 1) { v.ring.scale.setScalar(0.1 + (WELL.inner - 0.12) * (1 - (1 - r) ** 2)); v.ring.material.opacity = 0.55 * (1 - r); }
  },

  // ------------------------------------------------------------------ the grotto
  buildCave(W) {
    const at = (W.spots || []).find((s) => s.id === WELL_ID + ':puddle');
    if (!at) return;
    // a card that turns to the camera about its own axis: soft at its sides, out of the dark up there, thinner toward the floor; and its pool on the floor.
    // (fog off: an additive thing mixed with it gives off the fog's own colour)
    const free = [], glow = (map) => { const m = new THREE.MeshBasicMaterial({ map, color: SHAFT.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); free.push(m, map); return m; };
    const beam = glow(lightTex((u, v) => Math.max(0, 1 - Math.abs(u - 0.5) * 2 / (0.62 + 0.38 * v)) ** 1.5 * smoothstep(0, 0.35, v) * (1 - 0.72 * v))), spot = glow(lightTex((u, v) => Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 2) ** 1.4));
    const card = new THREE.PlaneGeometry(SHAFT.w, SHAFT.h).translate(0, SHAFT.h / 2, 0), disc = new THREE.PlaneGeometry(SHAFT.w * 1.35, SHAFT.w * 1.35).rotateX(-Math.PI / 2);
    free.push(card, disc);
    const cone = new THREE.Mesh(card, beam), pool = new THREE.Mesh(disc, spot), root = new THREE.Group();
    root.name = 'Puddle\'s light';
    const y = W.ground(at.x, at.z);
    pool.position.y = 0.03;
    root.position.set(at.x, y, at.z);
    root.add(cone, pool); cone.renderOrder = 4; pool.renderOrder = 3; root.visible = false;
    this.game.scene.add(own(root, Infinity));
    this.cave = { root, cone, mats: [beam, spot], x: at.x, y, z: at.z, k: this.is(DONE) ? 1 : 0, mote: 0, free };
  },
  stepCave(dt) {
    const g = this.game, v = this.cave, done = this.is(DONE), who = g.npcs.find((n) => n.id === 'puddle');
    const pad = padOf(who);
    if (pad) { pad.visible = done; who.root.children[0].position.y = done ? 0.012 : 0; }   // (the pad lies on the stool, he on the pad)
    v.k = done ? Math.min(1, v.k + dt / SHAFT.t) : 0;
    v.root.visible = v.k > 0;
    for (const m of v.mats) m.opacity = SHAFT.a * v.k * (3 - 2 * v.k) * v.k * (1 + 0.08 * Math.sin(g.time * 0.9));
    if (!done || !g.playing || (v.mote -= dt) > 0) return;
    v.mote = g.calmFx() ? 1.6 : 0.6;
    const a = Math.random() * Math.PI * 2, r = Math.random() * 0.4;
    g.fx.sparkle(v.x + Math.sin(a) * r, v.y + 0.8 + Math.random() * 2, v.z + Math.cos(a) * r, 0xfff4d6, 1, 0.12);
  },
  afterCamera() {
    const v = this.cave, c = v && this.game.camera.position;
    if (v && v.root.visible) { v.cone.rotation.y = Math.atan2(c.x - v.x, c.z - v.z); v.cone.updateMatrixWorld(); }
  },
  afterStep(dt) { if (this.home) this.stepWell(dt); if (this.cave) this.stepCave(dt); },

  state() {
    const h = this.home, c = this.cave, f = this.frog(), pad = c && padOf(this.game.npcs.find((n) => n.id === 'puddle'));
    return {
      home: h ? { rope: h.rope.visible, gold: h.gold.visible ? +h.gold.material.opacity.toFixed(3) : 0, away: !!(f && f.away), ring: h.ring.visible } : null,
      cave: c ? { pad: !!(pad && pad.visible), shaft: +c.k.toFixed(3) } : null,
    };
  },
};
