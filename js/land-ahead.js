// The first voyage to a land finds its shaders ready (S-087b; docs/roadmap/bible/systems.md#realm-swap, docs/ARCHITECTURE.md §9a.9 "Before he sails"). What only a land's
// first view in a page costs, its programs and the models made once a session, is done while Pip walks up the jetty, a slice a frame; the swap then finds it there.
//  - frame(), each frame: from the jetty's foot on (NEAR m from what he sails by), the first land that is open on the chart and that he can sail to from here, once a page each. A land in
//    the fog is never asked for: not its bundle, not its World.
//  - Its bundle is loaded (js/assets.js loadRealm; the service worker is asked to keep it), and the world worker makes its World and sends what it is made of (js/realms/
//    sample.js). From that the land's own builders make one of everything: landSteps() below, and each module's `standIns(L)` (js/modules.js). js/perf/perf.js warmAhead
//    runs them: at most a slice a frame, a program at a time.
//  - Nothing of it is in the scene or in the save. He walks away (FAR), a menu to the title, another realm: it stops where it is, its bundle is given back, and the next time
//    it goes on from there. What the driver takes too long over for a moving picture (`veiled`) waits until the chart is open. He sails before it is done: it goes on behind the card,
//    whose first 2 s wait for it (CROSSING.ready), and the rest is the swap's, as it all was before.
//  G.debug.chart.ahead() → { id, state: 'files' | 'warm' | 'ready' (but for what waits for the chart or the card) | 'done' | 'off' (no worker, or it failed), at, steps, veiled (the last so many wait), programs, frames, ms, worst, warmed: [land ids] }; id null where there is nothing to do
import * as THREE from 'three';
import { Assets } from './assets.js';
import { chartView, sailable } from './chart.js';
import { FOLK } from './content/folk.js';
import { G } from './core.js';
import { Halos } from './fx.js';
import { npcSteps } from './models.js';
import { requestBundle } from './pwa.js';
import { PROP_KIND, installLandModels, lamplighterChestParts, propSteps } from './props.js';
import { REALMS } from './realms/index.js';
import { paletteOf } from './realms/palettes.js';
import { bundlesOf } from './realms/manager.js';
import { Scenery } from './scatter.js';
import { glowMat } from './starkin.js';
import { groundStandIns } from './terrain.js';
import { weldIndexed } from './toon.js';
import { askWorker } from './world-ask.js';

/** how near to the bollard (m) it begins, and how far off it stops */
export const NEAR = 32, FAR = 44;
/** ms of work a frame after which no further piece is begun: at the jetty (the longest piece takes 5 to 8 in a cold page), and behind the sailing card */
const SLICE = 2, VEILED = 12;
const LISTS = ['types', 'waystones', 'beacons', 'storyMarks', 'ruins', 'curios', 'rootGates', 'portals', 'gates', 'rocks', 'acorns', 'chests', 'secrets', 'air', 'rockRoofs'];
const KIT = ['waystones', 'beacons', 'storyMarks', 'ruins', 'curios', 'rootGates', 'portals', 'gates'], FINDS = ['gates', 'rocks', 'acorns', 'curios'];

/** everything land `L` (its sample) is drawn with that is made once a session, as the steps of a warmAhead: the light programs and the models, and last what is `veiled`:
 *  the programs whose link takes the driver 20 to 70 ms, too much beside a moving picture (the air's, the landmarks', what bends as he walks through it, the ground and the
 *  sea). They wait for a picture that stands still (LandAhead.veiled) */
export function landSteps(game, L) {
  const P = paletteOf(REALMS[L.realm].palette), skin = P.props || null, out = [], late = [];
  const none = { ...Object.fromEntries(LISTS.map((k) => [k, []])), props: [], deco: [], bridges: [], lampStrings: null, fan: null, towerGlass: null, vaultDoor: null, moorings: [], palette: P, realm: L.realm, size: L.size, half: L.half, hAt: () => 0, ground: () => 0 };
  // one of the Scenery's own builders on a World that holds only `more`: what it makes goes with the step, its cached models stay
  const view = (more, build) => (put, own) => { const s = own(new Scenery({ ...none, ...more }, new THREE.Group())); build(s); put(s.root); };
  for (const a of L.air) late.push(view({ air: [a] }, (s) => s.buildAir()));
  for (const k of ['lampStrings', 'fan', 'towerGlass', 'vaultDoor']) if (L[k]) late.push(view({ [k]: L[k] }, (s) => s.buildLandmarks()));
  for (const r of L.rockRoofs) late.push(view({ rockRoofs: [{ ...r, bx: r.ax + 1, bz: r.az, room: 0 }] }, (s) => s.buildLandmarks()));   // (a step of it: only the program is wanted)
  for (const m of game.modules) if (m && typeof m.standIns === 'function') out.push(...m.standIns(L));
  out.push((put, own) => { const h = new Halos(new THREE.Group(), game.fx.atlas, [{ x: 0, y: 0, z: 0, size: 1, color: 0xffffff }]); own(h); put(h.points); });
  out.push((put, own) => put(new THREE.Mesh(own(new THREE.PlaneGeometry(1, 1)), own(glowMat()))));
  // (as many of each as there are: whether a prop has a far shape, and so which program draws it, goes by their number)
  for (const { type, s, n } of L.types) {
    const all = view({}, (q) => q.buildInstanced(Array.from({ length: n }, (_, i) => ({ type, s, x: (i % 16) / 10, y: 0, z: 0 }))));   // (spread out: scatter.js picks the look of a bush or a stone by its place)
    if (PROP_KIND[type] === 'grass') { out.push(() => propSteps(type, skin)); late.push(all); } else out.push(function* (put, own) { yield* propSteps(type, skin); yield; all(put, own); });
  }
  if (L.rootGates.length) for (const t of ['kit_rootgate', 'kit_rootgate_plug']) out.push(() => propSteps(t, skin));   // (two models for one row: each in its turn)
  for (const k of KIT) for (const row of L[k]) out.push(view({ [k]: [row] }, (s) => s.buildKit()));
  for (const k of FINDS) for (const row of L[k]) out.push(view({ [k]: [row] }, (s) => s.buildFinds()));
  if (L.chests.some((c) => c.look === 'lamplighter')) out.push(function* () { const P = yield* lamplighterChestParts.steps(); for (const b of [P.body, P.lid]) { yield; weldIndexed(b.geo); } });
  for (const c of L.chests) out.push(view({ chests: [c] }, (s) => s.buildChests()));
  for (const c of L.secrets) out.push(view({ secrets: [c] }, (s) => s.buildSecrets()));
  for (const d of FOLK) if (d.realm === L.realm) out.push(() => npcSteps(d.id));
  late.push((put, own) => { const g = groundStandIns(P); g.own.forEach(own); put(...g.objs); });
  return [...out, ...late.map((f) => Object.assign(f, { veiled: true }))];
}

export class LandAhead {
  constructor(game) { this.game = game; this.job = null; this.left = {}; this.samples = {}; this.t = 0; }
  /** the land to get ready for: null away from a jetty and in any other state than play */
  want() {
    const g = this.game, W = g.world, here = W.realm || 'home', p = g.S && g.state === 'play' && !g.fight && (W.portals || []).find((q) => q.how === 'sail');
    if (!p || Math.hypot(p.x - g.player.pos.x, p.z - g.player.pos.z) > (this.job ? FAR : NEAR)) return null;
    const open = chartView(g.S, REALMS, here).nodes.filter((n) => n.id !== 'home' && sailable(n, here)).map((n) => n.id);
    if (g.sail.want) return this.samples[g.sail.want.id] && this.left[g.sail.want.id] !== 0 ? g.sail.want.id : this.job && this.job.id;   // (he has said where)
    const now = this.job && open.includes(this.job.id) ? this.job.id : null, next = open.find((id) => this.left[id] !== 0 && !(this.job && id === now && this.ready())) || null;
    return now && (!next || !(this.left[now] === 0 || this.ready())) ? now : next;
  }
  /** the picture stands still, or cannot be seen: behind the chart, the fade or the card */
  veiled() { return !!this.game.realms.busy || this.game.ui.menu === 'chart'; }
  /** all is done that is done beside a moving picture */
  ready() { const w = this.job && this.job.warm; return !!w && w.busy && !!this.job.steps[w.at].veiled; }
  /** each frame, before the camera (js/sail-mod.js) */
  frame(dt) {
    const J = this.job;
    if (!this.game.realms.busy && (this.t -= dt) <= 0) {   // (a swap ends it by itself: onWorld)
      this.t = 0.25;
      const id = this.want();
      if (id !== (J && J.id)) { this.stop(); if (id) this.start(id); return; }
    }
    const still = this.veiled();
    if (J && J.warm && J.warm.busy && (still || !this.ready())) {
      const t0 = performance.now();
      do J.warm.frame(still ? VEILED : SLICE); while (still && J.warm.busy && !J.warm.waits && performance.now() - t0 < VEILED);   // (behind the card as many steps as go into the time)
      if (!J.warm.busy) this.left[J.id] = 0;
    }
  }
  /** land `id` made ready as far as it goes until `until` (performance.now()): the crossing waits for it while its card has to stay up anyway (RealmManager.run). At once when nothing is under way for it */
  async finish(id, until) {
    const J = this.job;
    while (J && J === this.job && J.id === id && !J.off && !(J.warm && !J.warm.busy) && performance.now() < until) await new Promise((r) => setTimeout(r, 8));
  }
  start(id) {
    const g = this.game, J = (this.job = { id, files: bundlesOf(id).filter((q) => !Assets.realms.has(q)), ask: this.samples[id] ? null : askWorker({ realm: id, sample: true }), warm: null, steps: [], over: false });
    J.files.forEach((q) => requestBundle(q));
    Promise.all([J.ask ? J.ask.done : { sample: this.samples[id] }, ...bundlesOf(id).map((q) => Assets.loadRealm(q))]).then(([d]) => {
      if (J.over) return;
      if (!d || !d.sample) { J.off = true; this.left[id] = 0; return; }   // (no worker: the land is made as it always was)
      installLandModels(Assets.gltf, id);
      this.samples[id] = d.sample;
      const perf = g.modules.find((m) => m && m.name === 'wp7-perf'), steps = (J.steps = landSteps(g, d.sample));
      J.warm = perf.warmAhead(g.renderer, g.scene, g.camera, steps, { from: this.left[id] ? steps.length - this.left[id] : 0, programs: !g.softGl });
    }).catch((e) => { if (G.debugOn) console.warn('[Starseed] land ahead', id, e); J.off = true; this.left[id] = 0; });
  }
  /** let go of it, wherever it is; `sails`: a swap is under way, which keeps what files it needs (RealmManager.keepAssets) */
  stop(sails = false) {
    const J = this.job;
    if (!J) return;
    this.job = null; J.over = true; this.t = 0;
    if (J.ask) J.ask.stop();
    if (J.warm) { J.warm.stop(); this.left[J.id] = J.steps.length - J.warm.at; }
    if (!sails) for (const q of J.files) Assets.unloadRealm(q);
  }
  state() {
    const J = this.job, warmed = Object.keys(this.left).filter((k) => this.left[k] === 0), w = J && J.warm;
    return J ? { id: J.id, state: J.off ? 'off' : !w ? 'files' : this.ready() ? 'ready' : w.busy ? 'warm' : 'done', at: w ? w.at : 0, steps: J.steps.length, veiled: J.steps.filter((f) => f.veiled).length, programs: w ? w.programs : 0, frames: w ? w.frames : 0, ms: w ? +w.ms.toFixed(1) : 0, worst: w ? +w.worst.toFixed(1) : 0, worstAt: w ? w.worstAt : null, error: w && w.error ? String(w.error.stack) : null, warmed } : { id: null, state: null, warmed };
  }
}
