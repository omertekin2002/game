import { workshop } from './art.js';
import { chart } from './chart.js';
import { cloudscape } from './clouds.js';
import { terraces } from './terraces.js';
import { observatory } from './observatory.js';
import { instruments } from './instruments.js';
import { BELLS, flag, rung, SONG } from './gardens.js';
import { sfx } from '../core.js';
import { DURATION, recitalHud, skyWhale, track } from './concert.js';

// Harp, whale call, then a short reprise, all on the game clock.
const score = [[0.21, 0], [0.48, 4], [0.74, 7], [1.09, 12], [1.54, 16], [1.74, 12],
  [2.33, 'call'], [3.95, 7], [4.21, 9], [4.55, 12], [5.23, 4], [5.49, 7], [6.06, 'call'],
  [7.42, 0], [7.59, 4], [7.77, 7], [7.95, 12], [8.23, 19]];

export default {
  name: 'cloudbell',
  attach(g) { this.game = g; g.cloudbell = this; this.hud = recitalHud(g); },
  onTitle() { this.reset(); },
  reset() {
    if (!this.concert) return;
    const g = this.game;
    if (this.concert.shot) g.view.clearShot(this.concert.shot);
    this.concert = null;
    this.hud.show(false);
    g.view.snap();
  },
  onWorld(W) {
    this.reset();
    this.garden = null;
    this.game.ui.root.classList.toggle('in-gardens', W.realm === 'cloudbell');
    if (W.realm !== 'cloudbell') return;
    const g = this.game, art = workshop(g.scenery);
    // The grid supplies collision and the minimap. The islands have
    // floating undersides, and an open sky below instead of the ocean.
    g.terrain.group.visible = g.water.mesh.visible = false;
    W.mapCanvas = chart(W);
    terraces(art, W);
    const clouds = cloudscape(art), music = observatory(art);
    this.garden = { art, clouds, music, bells: instruments(art, g.skyride), time: 0 };
    this.beforeCamera(0, 0);
  },
  use(o) {
    const g = this.game, S = g.S;
    if (!this.garden || !g.playing) return;
    if (o.kind === 'gardenbell') {
      const b = o.bell, key = flag(b), fresh = !S.flags[key];
      S.flags[key] = true;
      sfx('skyBell', { rate: 2 ** (b.note / 12) });
      this.garden.bells.ring(b, fresh);
      g.fx.sparkle(b.x, b.y + 1.72, b.z, b.color, g.ui.reduced ? 4 : 18, 1.09);
      if (fresh) {
        g.ui.markersDirty = true;
        const n = rung(S);
        g.ui.showBanner(b.name, n === BELLS.length ? 'The star harp is ready!' : n + ' of 3 bells singing');
        g.save(true);
      }
    } else if (rung(S) < BELLS.length) {
      sfx('bell');
      g.ui.showBanner('A song for Luma', 'Ring all three flower bells to call the sky whale.');
    } else {
      if (!g.player.grounded) return;
      const first = !S.flags[SONG];
      S.flags[SONG] = true;
      g.ui.markersDirty = true;
      g.clearPresses();
      g.target = null;
      g.save(true);
      g.skyride.nori.starlight(true);
      sfx('skyLift');
      g.fadeOutIn(0.47, () => {
        this.concert = { time: 0, note: 0, shot: 0, first };
        this.hud.show(true);
      });
    }
  },
  step(dt) {
    const c = this.concert, g = this.game;
    if (g.leaving || g.trans?.phase === 'out') return;
    c.time += dt;
    while (c.note < score.length && c.time >= score[c.note][0]) {
      const note = score[c.note++][1];
      if (note === 'call') sfx('whaleSong', { rate: c.time < 4 ? 1 : 0.75 });
      else sfx('starHarp', { rate: 2 ** (note / 12) });
    }
    if (c.time >= DURATION) this.finish();
  },
  finish() {
    const g = this.game, c = this.concert;
    if (!c || g.trans || g.leaving) return;
    g.fadeOutIn(0.44, () => this.reset(), () => {
      if (c.first) g.ui.showBanner('Luma’s gift', 'A mantle for Nori and a crown at Tansy’s stall!');
    });
  },
  beforeCamera(alpha, dt) {
    if (!this.garden) return;
    const g = this.game, a = this.garden;
    if (g.clock.hold || g.ui.menu || g.ui.shop) dt = 0;
    a.time += dt * (g.ui.reduced ? 0.36 : 1);
    a.clouds(a.time);
    a.music(a.time, g.S, g.player.pos, dt);
    a.bells.update(a.time, g.S, dt, g.ui.reduced);
    if (g.S?.flags[SONG]) {
      if (!a.whale) {
        a.whale = skyWhale(a.art);
        g._sceneDirty = true;
      }
      a.whale.update(dt, g.ui.reduced, this.concert);
      if (this.concert) {
        track(g, a.whale.root, this.concert);
        this.hud.update(this.concert.time);
      }
    }
  },
};
