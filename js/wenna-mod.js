// Module wenna (S-065; docs/roadmap/bible/story.md#wenna-lines, cast.md#wenna): what goes with Wenna's voice. Her lines are
// js/content/wenna.js, the Talk is js/interact.js talkWenna, her frame is styles.css .frame-wenna.
// - her box (a dialogue box in the `wenna` frame, whoever opened it): the screen's edges glow soft gold (#wenna-glow) and the
//   music crosses to her track (game.wennaTalks, js/game.js updateMusic; at -6 dB, js/audio-bus.js), and back as it closes. A
//   scene she has spoken in keeps her track to its end, so it does not start over with each of her boxes
// - Ask the Tree in her voice (js/hud/journal.js → game.wennaAsked): her track until the journal closes
// - the hum: awake, with Pip within HUM.r m of the pedestal and free to play, two low notes every HUM.every s. Its visual twin
//   (charter.md: a sound cue always has one): the pedestal's three sockets, seeds or empty, brighten by HUM.glow for HUM.dur s
//   (game.humGlow: the seeds in js/cutscenes.js animateSeeds, the empty sockets in js/world-mod.js buildSockets)
//   G.debug.wenna() → { talks, box, asked, wait (s to the next hum), glow, last (her last line), night }
import { G, sfx } from './core.js';
import { HOME_REALM } from './save.js';

export const HUM = { r: 12, every: 9, glow: 0.3, dur: 0.6 };

export default {
  name: 'wenna',
  attach(game) {
    this.game = game;
    this.forget();
    game.wennaAsked = () => { this.asked = true; try { G.audio.duck(0.5); } catch (e) { /* audio never breaks the game */ } };
    if (game.registerDebug) game.registerDebug('wenna', () => ({ talks: game.wennaTalks, box: this.box, asked: this.asked, wait: this.wait, glow: game.humGlow, last: game.wennaLast, night: game.wennaNight }));
  },
  /** nothing of the last session stays: not her last line, the night she was woken, a hum, nor her glow and her music */
  forget() {
    const g = this.game;
    this.box = this.asked = false; this.scene = null; this.wait = 0; this.left = 0;
    g.wennaTalks = false; g.humGlow = 0; g.wennaLast = null; g.wennaNight = null;
    if (g.ui && g.ui.wennaGlow) g.ui.wennaGlow.classList.remove('lit');
  },
  onSession() { const was = this.game.wennaTalks; this.forget(); if (was) this.game.updateMusic(true); },
  onTitle() { this.forget(); },
  onModal(m, prev) {
    if (prev === 'journal') this.asked = false;
    const g = this.game;
    if (m === 'journal' && g.S && g.S.flags.wennaAwake) g.ui.loadWennaArt();   // Ask the Tree's card wears her corner, wherever Pip is
  },
  afterStep(dt) {
    const g = this.game, W = g.world, P = W && W.pedestal, p = g.player.pos;
    this.wait = Math.max(0, this.wait - dt);
    if (!P || !g.S.flags.wennaAwake || !g.playing || (W.realm && W.realm !== HOME_REALM) || (p.x - P.x) ** 2 + (p.z - P.z) ** 2 > HUM.r * HUM.r) return;
    g.ui.loadWennaArt();
    if (this.wait > 0) return;
    this.wait = HUM.every; this.left = HUM.dur;
    sfx('wennaHum', { x: P.x, y: P.y + P.top, z: P.z });
  },
  afterCamera(alpha, dt) {
    const g = this.game, d = g.ui.dlg, box = !!d && d.frame === 'wenna';
    if (this.left > 0) { this.left = Math.max(0, this.left - dt); g.humGlow = this.left && HUM.glow * Math.sin(Math.PI * (1 - this.left / HUM.dur)); }   // (every drawn frame: a ride on Nori runs no steps)
    if (box) this.scene = g.cutscene;
    const on = box || this.asked || (!!this.scene && this.scene === g.cutscene);
    if (box !== this.box) {
      this.box = box;
      if (box) g.ui.loadWennaArt();
      g.ui.wennaGlow.classList.toggle('lit', box);
    }
    if (on !== g.wennaTalks) { g.wennaTalks = on; g.updateMusic(true); }
  },
};
