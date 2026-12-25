// Module sail (S-081; docs/roadmap/bible/systems.md#travel, art-audio.md#loading-cards): sailing from land to land on the Dandelion, and her berth in
// every land but home (Nell's Jetty is js/jetty-mod.js's).
//  Sail on a land's bollard or mooring post opens the sea chart (js/ui.js openChart); an open land asked for and answered Yes is go(id): the realm swap
//  with how 'sail' under the sailing card (js/realms/manager.js), to the land's `arrive` spawn, at home to the end of the jetty (js/chart.js portOf).
//  The world waited under the chart, so what refuses a swap may be just about to end (Pip in the middle of a hop): the crossing is asked for again for
//  WAIT s, then dropped with a word.
//  W.berth: { id, x, z, rot (0: her bow points south, +z), y, solid, tie: { x, y, z } (the bollard her line goes to), bollard? (true: it is drawn here, for a
//    land whose decks do not have it) }, a recipe's word (addBerth, js/realms/berth.js, with the portal `<land>:jetty` and Nell's spot).
//  A caption for the card in place of its own: go(id, { tip: '<text id>' }) (S-155's Ribbit aboard).
//  G.debug.chart: open(id) (that land open on the chart whatever its rule says, this page only) · ahead() (S-087b, js/land-ahead.js: how far the warm-up for the next voyage is) · shut(id) · list() → [{ id, state, sail }] · sail(id) →
//    go()'s promise · state() → { want, crossing, boat, nell }
import * as THREE from 'three';
import { sfx } from './core.js';
import { chartView, forceOpen, portOf, sailable } from './chart.js';
import { LandAhead } from './land-ahead.js';
import { bob, clothMat, dandelion } from './jetty-mod.js';
import { DANDELION } from './props.js';
import { REALMS } from './realms/index.js';
import { ITEM_MODELS } from './tool-run.js';
import { chartBuilt } from './models.js';
import { kitBollard, ropes } from './props-kit.js';
import { GB, meshWithOutline, sharedOutline, toonMat } from './toon.js';
import { t as text } from './text/index.js';

/** how long a crossing that cannot start yet is asked for (s); her ink line is drawn this near (m) */
export const WAIT = 1.5, INK = 48;
/** what ends by itself in a moment */
const SOON = ['airborne', 'fade', 'beat', 'busy'];

/** the point of her gunwale nearest to (x, z), for a boat at `B`, in the world */
function cleat(B, x, z) {
  const c = Math.cos(B.rot), s = Math.sin(B.rot), D = DANDELION, out = [];
  for (const [lx, lz, y] of [[-0.93, 0.1, 0.72], [0.93, 0.1, 0.72], [-0.55, -2.1, 0.8], [0.55, -2.1, 0.8], [-0.5, 2.1, 0.95], [0.5, 2.1, 0.95]]) out.push([B.x + (lx * D.beam) / 2 * c + lz * s, y, B.z - (lx * D.beam) / 2 * s + lz * c]);
  return out.sort((a, b) => Math.hypot(a[0] - x, a[2] - z) - Math.hypot(b[0] - x, b[2] - z))[0];
}

export default {
  name: 'sail',
  attach(game) {
    this.game = game;
    game.sail = this;
    this.want = null; this.t = 0;
    this.ahead = new LandAhead(game);   // S-087b
    this.wood = toonMat({ glow: true });
    ITEM_MODELS.chart = chartBuilt;   // S-091
    const chart = () => chartView(game.S, REALMS, game.world.realm || 'home').nodes;
    if (game.registerDebug) game.registerDebug('chart', {
      open: (id) => (Object.hasOwn(REALMS, id) ? forceOpen(id) : null),
      shut: (id = null) => forceOpen(id, false),
      list: () => chart().map((n) => ({ id: n.id, state: n.state, sail: sailable(n, game.world.realm || 'home') })),
      sail: (id) => this.go(id),
      ahead: () => this.ahead.state(),
      state: () => ({ want: this.want && this.want.id, crossing: game.realms.crossing, boat: this.boat ? this.boat.position.toArray() : null, nell: (game.npcs.find((n) => n.id === 'nell') || { pos: null }).pos }),
    });
    this.onWorld(game.world);
  },

  // ---------------------------------------------------------------- the crossing
  /** sail to land `id`: at once, or as soon as Pip is on his feet → Promise of what enter() gives, once he is there; { ok: false, why } when it is refused or given
   *  up, or ('dropped') when another is asked for, the session ends or he is in another land before it began */
  go(id, o = {}) {
    const g = this.game;
    if (g.ui.menu === 'chart') g.ui.closeMenu(true);
    g.clearPresses(); g.releaseLock();
    this.drop();
    return new Promise((done) => { this.want = { id, o, t: WAIT, done }; this.cast(); });
  },
  drop() { const w = this.want; this.want = null; if (w) w.done({ ok: false, why: 'dropped' }); },
  cast() {
    const g = this.game, { id, o, done } = this.want, why = g.realms.refuse();
    if (why && SOON.includes(why) && this.want.t > 0) return;
    this.want = null;
    if (why) { sfx('error'); g.ui.toast(text(/fight|boss/.test(why) ? 'ui.travel.no.chased' : 'ui.travel.no.busy')); done({ ok: false, why }); return; }
    sfx('whoosh');
    done(g.realms.enter(id, portOf(g.S, id, REALMS), 'sail', o));
  },
  afterStep(dt) {
    if (!this.want) return;
    this.want.t -= dt;
    this.cast();
  },
  onSession() { this.drop(); this.ahead.stop(); },
  onTitle() { this.drop(); this.ahead.stop(); },

  // ---------------------------------------------------------------- her berth
  onWorld(W, prev = null) {
    this.drop(); this.ahead.stop(W !== prev);
    if (this.group) { this.group.removeFromParent(); for (const o of this.own) o.dispose(); }
    this.group = this.boat = null;
    const B = (this.at = W.berth || null);
    if (!B) return;
    this.own = []; this.inks = []; this.near = null;
    const g = (this.group = new THREE.Group()), keep = (o) => { this.own.push(o); return o; };
    const one = (b) => { const m = meshWithOutline(b.build(), this.wood, sharedOutline('prop'), { receive: true }); for (const c of m.children) keep(c.geometry); if (m.children[1]) this.inks.push(m.children[1]); return m; };
    g.name = 'the Dandelion\'s berth';
    this.boat = new THREE.Group();                       // (turned as she lies; what is in it rolls)
    this.boat.position.set(B.x, 0, B.z); this.boat.rotation.y = B.rot;
    this.boat.add((this.hull = dandelion(this.wood, keep, this.inks)));
    const T = B.tie, still = new GB();
    if (B.bollard) still.merge(kitBollard(), { x: T.x, y: T.y - 0.1, z: T.z });
    still.merge(ropes([[[T.x, T.y, T.z], cleat(B, T.x, T.z), 0.12]]));
    g.add(this.boat, one(still));
    g.traverse((o) => { o.userData.cull = { dist: Infinity }; o.userData.warm = true; if (o !== this.hull) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
    this.game.scene.add(g);
    this.game._sceneDirty = true;
  },
  warmRoots() { return this.group ? [this.group] : []; },
  /** S-087b: what she is drawn with that home's jetty lets go of as he leaves: her sail */
  standIns(L) { return L.berth ? [(put, own) => put(new THREE.Mesh(own(new THREE.PlaneGeometry(1, 1)), own(clothMat(own(new THREE.DataTexture(new Uint8Array(4), 1, 1))))))] : []; },
  beforeCamera(alpha, dt) {
    this.ahead.frame(dt);
    if (!this.group) return;
    if (!this.game.clock.hold) this.t += dt;
    bob(this.hull, this.t);
    const c = this.game.camera.position, near = (c.x - this.at.x) ** 2 + (c.z - this.at.z) ** 2 < INK * INK;
    if (near !== this.near) { this.near = near; for (const m of this.inks) m.visible = near; }
  },
};
