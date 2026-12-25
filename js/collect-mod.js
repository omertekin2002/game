// Module collect (S-072; docs/roadmap/bible/systems.md#collectibles): the finds that lie in the world for Pip to walk over.
// A world lists them in W.pickups, one record each: { kind: 'petal', key, x, z, y?, r?, off? }
//   key: its key in the save (js/content/collect.js PETALS): once the save has it, nothing is drawn or offered
//   y: what it floats over (default the ground there); r: how near Pip must come (default PETAL.r; on a dungeon's pedestal,
//      a solid tile, he gets no nearer than 1 m)
//   shut: () → true while something still keeps it from him, though it is there to be seen (a Hollow's reliquary, S-093b)
//   off: true while it is not there yet. Records may be added, moved, switched and taken out at any time.
// Each one that waits is an entity in game.pickups beside the gems and hearts (update, render, blob, remove), so it holds
// under a line of dialogue and goes with a realm swap or a session as they do.
//   The petal: a pink heart (js/models.js petalBuilt) 0.6 m up, turning and bobbing. Within PETAL.cue m, once per approach,
//   a bright chime (petalChime) and a pink glint, its visual twin; the glint comes again every few seconds while Pip is near.
//   Walked, rolled or swung into on his feet, with play free: game.givePetal (js/tool-run.js).
//   G.debug.collect.petal(key): give one as a pickup does.
import * as THREE from 'three';
import { sfx } from './core.js';
import { toonMat, sharedOutline, meshWithOutline } from './toon.js';
import { petalBuilt } from './models.js';
import { has } from './content/collect.js';
import { len2 } from './util.js';

/** up: the petal over its ground (m), bob: ± m, spin: rad/s; r: walked into within, reachY: and this far above or below;
 *  cue: the chime's radius (m), glint: seconds between glints */
export const PETAL = { up: 0.6, bob: 0.1, spin: Math.PI / 3, r: 0.8, reachY: 1.5, cue: 8, glint: 2.4, color: 0xffb3d0 };

/** Pip's states he can take one in: a roll or a swing ends in the item-get */
const FREE = ['normal', 'dash', 'attack'];

let mat = null;
/** the heart petal of W.pickups record `rec` */
class Petal {
  constructor(game, rec) {
    this.game = game; this.rec = rec; this.kind = 'petal';
    this.pos = new THREE.Vector3();
    this.alive = true; this.cued = false; this.glintT = 0;
    mat = mat || toonMat({ glow: true, rim: 1.5 });   // (the gems' program: its first sight compiles nothing)
    this.root = meshWithOutline(petalBuilt(), mat, sharedOutline('char'), { cast: true });
    this.place(0);
    game.scene.add(this.root);
  }
  /** where the record has it now, bobbed at `time` */
  place(time) {
    const o = this.rec, y = o.y ?? this.game.world.ground(o.x, o.z);
    this.floor = y;
    this.pos.set(o.x, y + PETAL.up + Math.sin(time * 2 + o.x) * PETAL.bob, o.z);
    this.root.position.copy(this.pos);
    this.root.rotation.y = time * PETAL.spin;
  }
  update(dt) {
    const g = this.game, pl = g.player, p = this.pos, d = len2(pl.pos.x - p.x, pl.pos.z - p.z);
    if (d > PETAL.cue + 1) this.cued = false;
    else if (d <= PETAL.cue && g.playing) {
      if (!this.cued) { this.cued = true; this.glintT = 0; sfx('petalChime', { x: p.x, y: p.y, z: p.z }); }
      if ((this.glintT -= dt) <= 0) { this.glintT = PETAL.glint; this.glint(); }
    }
    // (on his feet: an item-get in mid-air over a pit would drop him into it)
    if (d < (this.rec.r ?? PETAL.r) && Math.abs(pl.pos.y - this.floor) < PETAL.reachY && pl.grounded && FREE.includes(pl.state) && g.playing && !g.leaving && !(this.rec.shut && this.rec.shut())) {
      pl.endSwing();   // (its trail and the buffered next swing)
      this.remove();
      g.givePetal(this.rec.key);
    }
  }
  /** a star a little toward the eye, or the petal itself would hide half of it */
  glint() {
    const c = this.game.camera.position, p = this.pos, k = 0.3 / Math.max(0.3, c.distanceTo(p));
    this.game.fx.glint(p.x + (c.x - p.x) * k, p.y + (c.y - p.y) * k, p.z + (c.z - p.z) * k, PETAL.color);
  }
  render(alpha, time) { this.place(time); }
  blob(out) { out.x = this.pos.x; out.y = this.floor; out.z = this.pos.z; out.r = 0.16; return out; }
  remove() { if (this.alive) { this.alive = false; this.root.removeFromParent(); } }
}

const waits = (S, o) => o.kind === 'petal' && !o.off && !has(S, 'petal', o.key);

export default {
  name: 'collect',
  attach(game) {
    this.game = game;
    this.live = new Map();   // record → its entity
    if (game.registerDebug) game.registerDebug('collect', { petal: (key) => game.givePetal(key) });
  },
  onSession() { this.sync(); },
  onWorld() { this.clear(); },
  afterStep() { this.sync(); },
  clear() { for (const p of this.live.values()) p.remove(); this.live.clear(); },
  /** an entity for each record that waits, none for the others */
  sync() {
    const g = this.game, S = g.S, live = this.live, L = g.world.pickups;
    if (!S || (!L.length && !live.size)) return;
    for (const [o, p] of live) if (!p.alive || !L.includes(o) || !waits(S, o)) { p.remove(); live.delete(o); }
    for (const o of L) if (!live.has(o) && waits(S, o)) { const p = new Petal(g, o); live.set(o, p); g.pickups.push(p); }
  },
};
