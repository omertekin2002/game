// Module finds (S-086a): what changes on a land's finds (js/realms/isle-finds.js). A chest's `gate` is the W.gates record that keeps it.
//  - Soft earth, and what stands where the thornglass will: until that gate is open (its save flag, js/gates.js gateKey) the earth or the heap stands and is solid, the
//    line it says is offered, and the chest under earth is neither seen nor solid; from then on it is the other way round. Read off the save each step, so a Continue
//    and a new session show it at once. The step that ships the tool plays the digging or the cut over it.
//  - game.keptBy(chest): the gate that keeps the chest from whoever stands before it, or null. js/targeting.js offers none under earth or in rock; one in a dark
//    zone is `Look · Something in the dark` until he has the Lantern (js/interact.js). The others are kept by where they stand.
//  - And the picture agrees: a chest in a dark zone is drawn hardly lighter than the rock until he has the Lantern, in its own colours in the Lantern's light, and dim
//    between (he has it, but it is not up or not near). Over a chest on the lagoon's bed the water is clear (js/terrain.js uClear), so the walks show it.
//  - A mound of soft earth twinkles now and then as he comes near, and so does the water over a chest on the bed of the lagoon (less with Motion comfort).
//  - What the prize chests hold, held up (ITEM_MODELS), and G.debug.prizes() → every row of CHEST_PRIZES with `opened` and `owned`.
import { CHEST_PRIZES } from './content/prizes.js';
import { has } from './items.js';
import { prizeBuilt } from './props-finds.js';
import { addPaintedPart } from './props.js';
import { PALETTES } from './realms/palettes.js';
import { ITEM_MODELS } from './tool-run.js';
import { rand } from './util.js';

/** the gates that are gone for good once opened, with what stood there */
const LASTING = ['soft_earth', 'thornglass'];
/** a mound's twinkle: one every s seconds, within r m */
const TWINKLE = { s: 1.5, r: 22 };
/** how lit a chest in a dark zone is drawn once he has the Lantern and its light is elsewhere, and how fast that changes (s) */
const DIM = 0.4, LIT_T = 0.3;
/** the clear water over a chest on the bed: how deep its middle lies under the surface is its own, this its radius (m) */
const CLEAR_R = 2;
const INK = '#5b4a7a';
const hex = (s) => parseInt(s.slice(1), 16);
for (const p of CHEST_PRIZES) {
  const land = p.chest.split(':')[0], col = p.kind === 'trim' ? p.hex : ((PALETTES[land] && PALETTES[land].swatch) || [INK])[0];
  if (p.kind !== 'furnishing') ITEM_MODELS[p.item] = () => prizeBuilt(p.kind, hex(col), addPaintedPart);   // (a furnishing is a gift box until it stands in the Nook: S-302a)
}

export default {
  name: 'finds',
  attach(game) {
    this.game = game;
    this.list = []; this.wet = []; this.dark = []; this.t = 0;
    game.keptBy = (c) => {
      const g = c && c.gate && game.world ? (game.world.gates || []).find((q) => q.id === c.gate) : null;
      if (!g) return null;
      if (LASTING.includes(g.type)) return game.gateIsOpen(g) ? null : g;
      return g.type === 'dark_mouth' && !game.gateNeedMet(g) ? g : null;
    };
    if (game.registerDebug) game.registerDebug('prizes', () => CHEST_PRIZES.map((p) => ({ ...p, opened: !!(game.S && game.S.chests[p.chest]), owned: has(game.S, p.item) })));
    this.onWorld(game.world);
  },
  /** what follows each lasting gate of world W: the colliders, the drawn groups, the lines */
  onWorld(W) {
    this.list = []; this.wet = []; this.dark = [];
    if (!W || !W.chests) return;
    const behind = (type) => W.chests.filter((c) => (W.gates || []).some((g) => g.id === c.gate && g.type === type));
    this.wet = behind('tide_stone');
    this.dark = behind('dark_mouth').map((chest) => ({ chest, k: -1 }));
    const post = (id) => W.colliders.filter((c) => c.post === id);
    for (const g of W.gates || []) if (LASTING.includes(g.type) && g.chest) {
      const c = W.chests.find((q) => q.id === g.chest), rocks = (W.rocks || []).filter((r) => r.gate === g.id);
      this.list.push({ g, chest: c, open: null, over: [...post(g.id), ...rocks.flatMap((r) => post(r.id))], box: c.under ? post(c.id) : [], drawn: [g.id, ...rocks.map((r) => r.id)], lines: (W.curios || []).filter((q) => q.gate === g.id) });
    }
    this.sync(); this.clear(); this.light(0);
  },
  onSession() { for (const q of this.list) q.open = null; for (const q of this.dark) q.k = -1; this.sync(); this.light(0); },
  /** the chests in the dark: dt s nearer to how lit they are to be (k -1: at once) */
  light(dt) {
    const g = this.game, sc = g.scenery;
    if (!g.S || !sc || sc.W !== g.world) return;
    for (const q of this.dark) {
      const c = q.chest, want = g.keptBy(c) ? 0 : g.litAt && g.litAt(c.x, c.z) ? 1 : DIM;
      if (q.k === want) continue;
      const step = dt / LIT_T;
      q.k = q.k < 0 ? want : q.k + Math.max(-step, Math.min(step, want - q.k));
      sc.setChestLit(c.id, q.k);
      g._sceneDirty = true;
    }
  },
  /** the clear water lies over the nearest of the chests on the bed */
  clear() {
    const g = this.game, u = g.water && g.water.material && g.water.material.uniforms.uClear, p = g.player && g.player.pos;
    if (!u) return;
    const far = (c) => (p ? Math.hypot(c.x - p.x, c.z - p.z) : 0), c = this.wet.length ? this.wet.reduce((a, b) => (far(b) < far(a) ? b : a)) : null;
    if (c) u.value.set(c.x, c.z, -(c.y + 0.45), CLEAR_R); else u.value.set(0, 0, 0, 0);
  },
  sync() {
    const game = this.game;
    for (const q of this.list) {
      const open = game.gateIsOpen(q.g);
      if (q.open === open) continue;
      q.open = open;
      for (const c of q.over) c.active = !open;
      for (const c of q.box) c.active = open;
      for (const o of q.lines) o.off = open;
      const sc = game.scenery;
      if (!sc || sc.W !== game.world) continue;
      for (const id of q.drawn) sc.setFind(id, !open);
      if (q.chest.under) sc.setChestShown(q.chest.id, open);
      game._sceneDirty = true;
    }
  },
  afterStep(dt) {
    const g = this.game;
    if (!g.S || !(this.list.length || this.wet.length || this.dark.length)) return;
    this.sync(); this.light(dt);
    if (this.wet.length > 1) this.clear();
    this.t += dt;
    if (this.t < TWINKLE.s) return;
    this.t = 0;
    const p = g.player.pos;
    const glint = (x, y, z) => { if (Math.hypot(x - p.x, z - p.z) <= TWINKLE.r) for (let k = g.calmFx() ? 1 : 3; k > 0; k--) g.fx.sparkle(x + rand(-0.4, 0.4), y + rand(0, 0.3), z + rand(-0.4, 0.4), 0xffe9a8, 1, 0.3); };
    for (const q of this.list) if (!q.open && q.g.type === 'soft_earth') glint(q.g.x, q.g.y + 0.45, q.g.z);
    for (const c of this.wet) if (!g.S.chests[c.id]) glint(c.x, Math.max(c.y + 0.9, 0.08), c.z);
  },
};
