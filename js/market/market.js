// Two visiting merchants. Like Nori, the finches have one set of models
// per game. Their perches belong to a particular island and can change.
import { sfx } from '../core.js';
import { angDiff } from '../util.js';
import { makeFinch, sunpear } from './finches.js';
import { takePear } from './produce.js';
import { GARLAND, worn, styles, canWear, flowerSlot } from './flowers.js';
import { createFitting } from './fitting.js';

export default {
  name: 'market',
  attach(game) {
    this.game = game;
    game.market = this;
    const pl = game.player;
    this.crown = flowerSlot(pl.glb ? pl.body : pl.rig.head, pl.swordMat, pl.glb);
    this.birds = { produce: makeFinch(false), flowers: makeFinch(true) };
    game.ui.fitting = createFitting(game, id => this.wear(id));
    this.onWorld(game.world);
  },
  onSession() { this.crown(worn(this.game.S)); },
  onTitle() { this.crown(0); },
  onWorld(W) {
    const g = this.game;
    for (const b of Object.values(this.birds)) b.root.removeFromParent();
    this.stalls = W.village?.stalls || [];
    for (const s of this.stalls) {
      const { root } = this.birds[s.kind];
      root.position.set(s.x, s.y + 0.959, s.z);
      root.rotation.y = s.rot;
      root.userData.cull = { dist: 41, fade: 6 };
      g.scene.add(root);
    }
    g._sceneDirty = true;
  },
  beforeCamera(alpha, dt) {
    const g = this.game, p = g.player.pos;
    if (g.clock.hold || g.ui.menu || g.ui.shop) return;
    for (const s of this.stalls) {
      const bird = this.birds[s.kind];
      if (!bird.root.visible) continue;
      const dx = p.x - s.x, dz = p.z - s.z;
      const angle = angDiff(s.rot, Math.atan2(dx, dz));
      bird.animate(g.time, dt, g.ui.reduced, angle, Math.hypot(dx, dz));
    }
  },
  /** S-087: whole or in parts, by where the camera is this frame */
  afterCamera() {
    const c = this.game.camera.position;
    for (const s of this.stalls) this.birds[s.kind].seen((c.x - s.x) ** 2 + (c.z - s.z) ** 2);
  },
  use(stall) {
    const g = this.game;
    if (!g.playing || !this.stalls.includes(stall) || !g.player.grounded || g.fight || g.toolHeld) return;
    this.birds[stall.kind].greet();
    sfx('hello', { rate: stall.kind === 'flowers' ? 1.31 : 1.09 });
    if (stall.kind === 'flowers') {
      g.clearPresses();
      g.ui.fitting.open();
      return;
    }
    const result = takePear(g.S);
    if (result === 'snack') {
      g.save(true);
      sfx('sparkle');
      this.pear ||= sunpear();
      g.itemGet(this.pear, null, ['A sunpear from Fig! You got a heart back.']);
    } else {
      const full = 'All your hearts are full! I’ll keep a sunpear here for you.';
      const tomorrow = 'One sunpear a day, Pip. Meet me back here at dawn!';
      g.ui.say([result === 'full' ? full : tomorrow], { name: 'Fig' });
    }
  },
  wear(id) {
    const g = this.game;
    if (!canWear(g.S, id) || id === worn(g.S)) return;
    if (id) g.S.flags[GARLAND] = id;
    else delete g.S.flags[GARLAND];
    this.crown(id);
    g.save(true);
    g._sceneDirty = true;
    const p = g.player.pos;
    sfx(id ? 'sparkle' : 'leaves');
    if (!g.ui.reduced) g.fx.sparkle(p.x, p.y + 1.13, p.z, styles[id].light, 11, 0.65);
    g.ui.toast(id ? 'Wearing ' + styles[id].name : 'Flower crown put away');
  },
};
