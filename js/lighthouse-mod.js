// Module lighthouse (S-075b; docs/roadmap/bible/atlas-home.md#lighthouse): what changes inside Pinch's Lighthouse. The rooms are
// js/realms/interiors/lighthouse.js, their pieces js/props-interior-lighthouse.js. In a house with a bottle shelf (furniture
// lh_shelf) or a great lamp (an `O` with piece lh_lamp), drawn with the dungeon module's kit (its meshes, freed with it):
// - the shelf: the chain's bottle (js/props.js chainBottleModel, corked, upright), tinted with its letter's paper, in the slot of
//   every bottle found (S.collect.bottle); nothing in the others. Read on one opens its letter card again (W.interact
//   'shelfbottle' records, off while there is nothing to read). The save is looked at four times a second and at a session start.
// - the great lamp's glass: as bright as the lamp is seen from outside (js/content/lighthouse.js lampLevel): at night, and by day
//   until Nell is home. Lit, it turns, and its W.lamps record gives light; out, it does neither.
// G.debug.lighthouse.state() → { lamp: 0-1, turn (rad), slots: [n of the bottles shown], read: [n that can be read] }.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonMat } from './toon.js';
import { nightAmount } from './sky.js';
import { healFor } from './act1-mod.js';
import { chainBottleModel } from './props.js';
import { GLASS, lampGlass } from './props-interior-lighthouse.js';
import { BOTTLE_SHELF, BOTTLE_SLOTS, lampLevel } from './content/lighthouse.js';
import { foundLetter, hasLetter, letterRow } from './content/letters.js';

const LOOK_EVERY = 0.25;
/** a bottle not found: under the floor (a hull is as thick at any size, and would leave a dot in its niche) */
const HIDE = { s: 0.001, dy: -30 };
/** the bottle's size on the shelf; the glass's glow and its tint, out and lit; its turn (rad/s) */
const BOTTLE = 0.8, GLOW = [0.1, 0.45], GLASS_TINT = [new THREE.Color(0x9c8f76), new THREE.Color(0xffffff)], TURN = 0.2;
const _m = new THREE.Matrix4(), _c = new THREE.Color();

/** the chain's bottle stood on its foot: { geo, ol } */
function upright() {
  const m = chainBottleModel(true), stand = (g) => g.clone().rotateZ(Math.PI / 2).translate(0.07, 0.18, 0).scale(BOTTLE, BOTTLE, BOTTLE);   // (it lies along x, cork first, its middle 0.07 m up)
  return { geo: mergeGeometries([stand(m.main.geo), stand(m.lid.geo)], false), ol: m.main.ol ? stand(m.main.ol) : null };
}

export default {
  name: 'lighthouse',
  attach(game) {
    this.game = game; this.view = null;
    game.registerDebug('lighthouse', { state: () => this.state() });
    this.onWorld(game.world);
  },
  onSession() { if (this.view) this.refresh(); },
  onWorld(W) {
    if (this.view) { for (const m of this.view.mats) m.dispose(); this.view = null; }   // (the meshes and geometries went with the kit)
    const dungeon = (this.game.modules || []).find((m) => m && m.name === 'dungeon'), kit = dungeon && dungeon.view && dungeon.view.kit;
    const shelf = ((W && W.furniture) || []).find((f) => f.piece === 'lh_shelf'), lamp = W && W.furniture && Object.values(W.dungeon.ents).find((e) => e.piece === 'lh_lamp');
    if (!kit || (!shelf && !lamp)) return;
    const v = (this.view = { W, kit, mats: [], slots: [], glass: null, k: -1, turn: 0, t: 0 });
    if (shelf) this.stock(v, shelf);
    if (lamp) this.light(v, lamp);
    this.refresh();
  },
  /** a bottle in every slot, hidden until it is found */
  stock(v, f) {
    const { geo, ol } = upright(), mat = toonMat({ glow: true, glowBase: 0.2, rim: 0.6 }), s = Math.sin(f.rot), c = Math.cos(f.rot), z = BOTTLE_SHELF.d / 2 + 0.03;
    v.mats.push(mat);
    const im = v.kit.mesh('lh_bottles', geo, mat, BOTTLE_SLOTS.map((q) => ({ piece: 'lh_bottle', x: f.x + q.x * c + z * s, y: f.y + q.y, z: f.z - q.x * s + z * c, rot: f.rot, id: 'bottle:' + q.n })), ol);
    v.slots = BOTTLE_SLOTS.map((q, i) => {
      const row = letterRow('bottle', q.n);
      im.setColorAt(i, _c.set(row.paper));
      return { n: q.n, row, shown: null, use: v.W.interact.find((o) => o.kind === 'shelfbottle' && o.n === q.n) };
    });
    im.instanceColor.needsUpdate = true;
  },
  light(v, e) {
    const { geo, ol } = lampGlass(), mat = toonMat({ glow: true, glowBase: GLOW[0], rim: 0.6 });
    v.mats.push(mat);
    const im = v.kit.mesh('lh_glass', geo, mat, [{ piece: 'lh_glass', x: e.x, y: e.y + GLASS.y, z: e.z, rot: 0, id: 'glass' }], ol), rec = v.W.lamps.find((l) => l.id === e.id);
    v.glass = { im, x: e.x, y: e.y + GLASS.y, z: e.z, glow: mat.userData.glowK.value, rec, power: e.lamp.power ?? 1 };
  },

  /** the shelf as the save has it now, and the lamp by the clock */
  refresh() {
    const v = this.view, S = this.game.S;
    v.t = 0;
    for (const q of v.slots) {
      const on = !!S && foundLetter(S, q.row);
      if (q.use) q.use.off = !on || !hasLetter(q.row);
      if (q.shown === on) continue;
      q.shown = on;
      if (on) this.game.ui.letter.warm();   // (the papers, before one is read)
      v.kit.pose('bottle:' + q.n, ['lh_bottle'], on ? { s: 1 } : HIDE);
    }
    this.burn(v, S);
  },
  burn(v, S) {
    const k = S ? lampLevel(nightAmount((S.tod * 24) % 24), healFor(S).dayLamp) : 0, q = v.glass;
    if (!q || k === v.k) return;
    v.k = k;
    q.glow.x = GLOW[0] + (GLOW[1] - GLOW[0]) * k;
    q.im.setColorAt(0, _c.copy(GLASS_TINT[0]).lerp(GLASS_TINT[1], k));
    q.im.instanceColor.needsUpdate = true;
    if (q.rec) q.rec.power = q.power * k;
  },
  afterStep(dt) {
    const v = this.view, g = this.game;
    if (!v || g.world !== v.W || !g.S) return;
    v.t += dt;
    if (v.t >= LOOK_EVERY) this.refresh();
    this.burn(v, g.S);
    if (!v.glass || !(v.k > 0)) return;
    v.turn = (v.turn + TURN * v.k * dt) % (Math.PI * 2);
    v.glass.im.setMatrixAt(0, _m.makeRotationY(v.turn).setPosition(v.glass.x, v.glass.y, v.glass.z));
    v.glass.im.instanceMatrix.needsUpdate = true;
  },
  state() {
    const v = this.view;
    return v ? { lamp: Math.max(0, v.k), turn: v.turn, slots: v.slots.filter((q) => q.shown).map((q) => q.n), read: v.slots.filter((q) => q.use && !q.use.off).map((q) => q.n) } : null;
  },
};
