// Module mote-traces (S-090b; docs/roadmap/bible/story.md#motes-traces, charter.md#tone-mote): what the Lamp Thief leaves by each isle's dark beacon: a spiral
// scorched into the ground, where he sat, and a scrap lamp on its outermost turn, a jam jar with a note in it. Clues, not a menace: nothing burns, nothing moves.
//  A world lists them in W.storyMarks (each isle's chain step adds one row to its placeIsleStories): { id: '<realm>:mote-trace', x, z }, made whole by
//    js/realms/dress.js dressTrace (rot, lamp, the grass kept off). `scorch: false`: the lamp alone, where the record is. Other story marks are not this module's.
//  - Which note a lamp holds: js/content/mote-notes.js noteFor, by the beacons lit and what was read. With none left the jar is empty.
//  - Use (js/targeting.js reads .spots, js/interact.js calls): `Read · A note` → read(spot): it counts as read, and is saved, as the paper opens, so leaving
//    with the box up loses nothing; closed, the feed says the Field Notes have it (js/hud/journal-lore.js). `Look · A jam jar` on an empty one, `Look · A toasted spiral`.
//  - While a lamp holds a note not read yet the glass glints every GLINT.every s for whoever is within GLINT.r m, as a bottle's does.
//  - Drawn: the lamp in one draw and the scorch in one, no shadow and no ink (a hull behind glass is a black jar). A GLB in prop_scrap_lamp takes the lamp's place;
//    its node `note` is the paper.
//  - game.moteTraces.place(record) puts one into the world shown (one that comes with the story, not with the land), remove(id) takes it out.
//    G.debug.mote.traces() → [{ id, x, z, note, read }], .trace(x, z, o) places a test trace, .untrace(id = all it placed).
import * as THREE from 'three';
import { sfx } from './core.js';
import { Assets, makeModel } from './assets.js';
import { apply } from './cond.js';
import { noteEffects, noteFor, noteRead } from './content/mote-notes.js';
import { scorchCanvas, scrapLampModel } from './props.js';
import { dressTrace, isTrace } from './realms/dress.js';
import { t as text } from './text/index.js';
import { sharedOutline, toonMat } from './toon.js';
import { TRACE } from './world-const.js';

export const GLINT = { every: 2.5, r: 12 };
/** how far off each is drawn (m); the scorch lies `lift` m over the ground, which it follows in `grid` steps; asked every `ask` s what each lamp holds */
const FAR = { lamp: 45, scorch: 80 }, SCORCH = { lift: 0.015, grid: 10 }, ASK = 0.25;

/** a square 2r across laid on the ground round record o, in o's own frame (o.y at 0). Where the ground is not o's own (the edge of a deck he sat on) it stays level */
function onGround(W, o) {
  const n = SCORCH.grid, geo = new THREE.PlaneGeometry(TRACE.r * 2, TRACE.r * 2, n, n).rotateX(-Math.PI / 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const h = W.ground(o.x + p.getX(i), o.z + p.getZ(i)) - o.y; p.setY(i, (Math.abs(h) < 0.6 ? h : 0) + SCORCH.lift); }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export default {
  name: 'mote-traces',
  attach(game) {
    this.game = game; game.moteTraces = this;
    this.items = []; this.spots = []; this.t = 0; this.burnt = null;
    this.root = new THREE.Group(); this.root.name = 'moteTraces'; this.root.userData.cull = { dist: Infinity };
    this.mat = toonMat({ transparent: true, glow: true, glowBase: 0, rim: 0.6 });   // (glowBase: his light is gone from it)
    game.scene.add(this.root);
    if (game.registerDebug) game.registerDebug('mote', {
      traces: () => this.items.map(({ o }) => { const n = noteFor(game.S, o.id); return { id: o.id, x: o.x, z: o.z, note: n && n.id, read: !!n && noteRead(game.S, n) }; }),
      trace: (x, z, o = {}) => this.place({ id: (game.world.realm || 'home') + ':mote-trace', ...o, x, z }),
      untrace: (id = null) => this.remove(id),
    });
    this.onWorld(game.world);
  },
  onWorld(W) {
    for (const it of this.items) this.drop(it);
    this.items = [];
    for (const o of (W && W.storyMarks) || []) if (isTrace(o)) this.add(o);
    this.sync();
  },
  warmRoots() { return this.items.length ? [this.root] : []; },
  onSession() { this.sync(); },
  onTitle() { this.sync(); },

  /** a trace that comes with the story: into the world shown, and its list → the record */
  place(o) {
    const W = this.game.world;
    this.remove(o.id);
    o.placed = true;
    (W.storyMarks || (W.storyMarks = [])).push(dressTrace(W, o));
    this.add(o); this.sync();
    return o;
  },
  /** what place() put into the world shown, away again: trace `id`, or all of them */
  remove(id = null) {
    const W = this.game.world, L = (W && W.storyMarks) || [], stay = L.filter((o) => !(o.placed && (id === null || o.id === id)));
    if (stay.length === L.length) return;
    W.storyMarks = stay;
    this.onWorld(W);
  },
  add(o) {
    if (!o.lamp) dressTrace(this.game.world, o);
    const it = { o, note: null, glint: GLINT.every * 0.5 }, L = o.lamp;
    const glb = Assets.has('models', 'prop_scrap_lamp') ? makeModel('prop_scrap_lamp', { cast: false, outline: 'prop' }) : null;
    it.lamp = glb ? glb.group : new THREE.Mesh(scrapLampModel(false).geo, this.mat);
    if (glb) glb.group.traverse((m) => { if (m.material === sharedOutline('prop')) m.visible = false; });   // (no ink on a model's glass either)
    it.paper = glb ? glb.group.getObjectByName('note') || null : null;
    if (!glb) { it.lamp.castShadow = false; it.lamp.receiveShadow = true; it.lamp.renderOrder = 3; }
    it.lamp.name = 'scrap lamp ' + o.id;
    it.lamp.position.set(L.x, L.y, L.z); it.lamp.rotation.y = o.rot;
    it.lamp.userData.cull = { dist: FAR.lamp, fade: 6 };
    this.root.add(it.lamp);
    if (o.scorch !== false) {
      const m = (it.scorch = new THREE.Mesh(onGround(this.game.world, o), this.soot()));
      m.name = 'scorch ' + o.id; m.position.set(o.x, o.y, o.z);
      m.castShadow = false; m.receiveShadow = true; m.renderOrder = 1;
      m.userData.cull = { dist: FAR.scorch, fade: 6 };
      this.root.add(m);
    }
    this.items.push(it);
    this.spots.push({ kind: 'scraplamp', it, ...L });
    if (it.scorch) this.spots.push({ kind: 'scorch', it, x: o.x - (L.x - o.x) * 0.4, y: o.y, z: o.z - (L.z - o.z) * 0.4 });   // (aimed at the half of it the lamp is not on)
    return it;
  },
  drop(it) {
    this.root.remove(it.lamp);
    if (it.scorch) { this.root.remove(it.scorch); it.scorch.geometry.dispose(); }
    this.spots = this.spots.filter((s) => s.it !== it);
  },
  /** the scorch's material, lit like the ground it lies on (made once, at the first trace) */
  soot() {
    if (this.burnt) return this.burnt;
    const map = new THREE.CanvasTexture(scorchCanvas());
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const m = toonMat({ vc: false, map, transparent: true, depthWrite: false, rim: 0 });
    m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -3;
    return (this.burnt = m);
  },
  /** what each lamp holds for this save now: the paper is there, or it is not */
  sync() {
    const S = this.game.S;
    this.t = 0;
    for (const it of this.items) {
      it.note = S ? noteFor(S, it.o.id) : null;
      const has = !!it.note;
      if (has === it.full) continue;
      it.full = has;
      if (it.paper) it.paper.visible = has; else if (it.lamp.isMesh) it.lamp.geometry = scrapLampModel(has).geo;
      this.game._sceneDirty = true;
    }
  },
  afterStep(dt) {
    const g = this.game;
    if (!g.S || !this.items.length) return;
    if ((this.t += dt) >= ASK) this.sync();
    const p = g.player.pos;
    for (const it of this.items) {
      const L = it.o.lamp;
      if (!g.playing || !it.note || Math.hypot(L.x - p.x, L.y - p.y, L.z - p.z) > GLINT.r || noteRead(g.S, it.note)) { it.glint = GLINT.every * 0.5; continue; }
      if ((it.glint -= dt) > 0) continue;
      it.glint = GLINT.every;
      g.fx.glow(L.x, L.y + 0.18, L.z, 0x9fb4bc, 0.13, 0.3);   // (small and cool, on the lip: a glint, not a light in it)
      if (!g.calmFx()) g.fx.sparkle(L.x, L.y + 0.18, L.z, 0xffffff, 1, 0.1);
    }
  },
  /** Use on a scrap lamp → the note read, or null (an empty jar) */
  read(spot) {
    const g = this.game, S = g.S, n = noteFor(S, spot.it.o.id);
    if (!n) { sfx('talk'); g.ui.say([text('mote.lamp.empty')], {}); return null; }
    const news = noteRead(S, n) ? [] : apply(S, noteEffects(n));
    if (news.length) g.save(true);
    sfx('ambPage');
    g.ui.say([text(n.text)], { frame: 'letter', onDone: () => { this.sync(); g.sceneBeats(null, news); } });
    return n;
  },
};
