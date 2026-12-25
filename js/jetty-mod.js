// Module jetty (S-068b; docs/roadmap/bible/atlas-home.md#placeJetty): Nell's Jetty as it is drawn, and her boat. W.jetty (js/world.js placeJetty) says where every part is and when;
// js/world-post.js makes the decks and the posts solid by the same conditions, js/portals.js offers `Sail · the Dandelion` on the mooring post.
//  'old'    from I.6 on (wennaAwake): three pilings of the jetty before, the mooring post with Nell's note, the Dandelion tied to them
//  'built'  from Mayor Ribbit's speech on (jettyOpen): the ramp, the deck with its ropes, the T-head with its bollards, a crate of nets and the mooring post, the Dandelion at its east side
//  game.jetty.show('' | 'old' | 'built' | null): a scene's word on which it is in the picture, '' for neither (js/cutscenes.js jetty.none, jetty.old, jetty.build), null: the save's
//  .spots: what Use finds here besides Sail (js/targeting.js): the note, read(o) reads it · .quiet(x, z): no critter comes up here while the speech waits for Pip (js/spawn.js)
//  The jetty is one draw call and its ink, whatever it is made of (layout: from the T-head all of the Shores and the village behind are in view): the boat is three.
//  The boat bobs and rolls (BOB) and has no body but by the old posts, where Pip could wade into her. A GLB in the slot model_dandelion replaces the code model, one in
//  home_jetty the built jetty, to the eye alone (S-079: in metres, its origin the root at sea level, the deck to +z).
//  G.debug.jetty() → { shown, hand, decks (on W.bridges now), boat: [x, y, z], draws }
import * as THREE from 'three';
import { sfx } from './core.js';
import { test } from './cond.js';
import { Assets, makeModel } from './assets.js';
import { JETTY } from './content/jetty.js';
import { atStep } from './content/quests/home.js';
import { POST, PLANK, deckInk, kitBollard, kitJettyPlank, kitJettyPost, lampHook, netCrate, pinnedNote, ropes } from './props-kit.js';
import { dandelionCloth, dandelionModel } from './props.js';
import { GB, toonMat, sharedOutline, meshWithOutline } from './toon.js';
import { t as text } from './text/index.js';

/** the boat: m up and down in s, how far she rolls (rad) and pitches in the same time · INK: her ink line and the jetty's are drawn this near (m) · QUIET: m round the root */
export const BOB = { up: 0.12, s: 2.4, roll: (3 * Math.PI) / 180, pitch: 0.012 };
const INK = 48, QUIET = 34, SPEECH = [atStep('mq-ch7', 'jetty'), '!flag:jettyOpen'];
/** the *Dandelion*'s shapes, made once a page; the jetty's (layout), once a root */
let boatShapes = null, last = null;

/** her painted sail */
export const clothMat = (map) => toonMat({ vc: false, map, color: map ? 0xffffff : 0xf6d36b, side: THREE.DoubleSide, rim: 0.4 });
/** the *Dandelion* herself in `wood` → her group, afloat at y 0 (here, and at the other lands' bollards: js/sail-mod.js, S-081). What is hers alone goes through `keep`, her ink line into `inks` */
export function dandelion(wood, keep, inks) {
  const g = new THREE.Group(), glb = Assets.has('models', 'model_dandelion') ? makeModel('model_dandelion', { outline: 'prop' }) : null;
  g.name = 'the Dandelion';
  if (glb) { g.add(glb.group); for (const m of glb.materials) keep(m); return g; }
  const S = boatShapes || (boatShapes = dandelionModel()), pic = dandelionCloth(), map = pic ? keep(new THREE.CanvasTexture(pic)) : null;
  if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
  const cloth = new THREE.Mesh(S.cloth, keep(clothMat(map))), body = meshWithOutline(S.body, wood, sharedOutline('prop'), { receive: true });
  cloth.castShadow = true; inks.push(body.children[1]);
  g.add(body, cloth);
  return g;
}
/** her bob and roll at t s */
export function bob(b, t) {
  const w = (t / BOB.s) * Math.PI * 2;
  b.position.y = BOB.up * Math.sin(w);
  b.rotation.set(BOB.pitch * Math.sin(w + 0.9), 0, BOB.roll * Math.sin(w * 0.5 + 0.6));
}

/** W.jetty `J` put together from the kit, round its root, the sea at y 0 → { old, new }: a GB's build each, one draw call and its ink */
function layout(J) {
  const key = J.x + ' ' + J.z;
  if (last && last.key === key) return last;
  const old = new GB(), now = new GB(), top = JETTY.top, local = (o) => [o.x - J.x, o.z - J.z], of = (kind) => J.items.filter((o) => o.kind === kind), piles = of('pile'), mooring = of('mooring')[0], note = of('note')[0];
  // the planks: the run and the T-head in pieces of about 1.8 m, the ramp in its own, tipped
  const plank = kitJettyPlank(), shut = { '-1': kitJettyPlank(-1), 1: kitJettyPlank(1) }, post = kitJettyPost(), bollard = kitBollard(), edge = [];
  for (const it of J.items) if (it.deck) {
    const { ax, az, bz, w, h0, h1 } = it.deck, len = bz - az, n = Math.max(1, Math.round(len / PLANK.len)), k = len / n, pitch = Math.atan2(h1 - h0, len);
    const open = (i) => (it.id !== 'home:jetty-head' ? 0 : i === 0 ? -1 : i === n - 1 ? 1 : 0);   // (the wide T-head's two ends: the ramp's foot is in the sand)
    for (let i = 0; i < n; i++) now.merge(shut[open(i)] || plank, { x: ax - J.x, y: h0 + ((h1 - h0) * (i + 0.5)) / n, z: az - J.z + (i + 0.5) * k, rx: -pitch, sz: k / PLANK.len / Math.cos(pitch), sx: w / PLANK.w });
    for (let i = edge.length && edge.at(-1).w === w ? 1 : 0; i <= n; i++) edge.push({ z: az - J.z + i * k, y: h0 + ((h1 - h0) * i) / n, w });
  }
  now.ol.push(deckInk(edge));   // one line round all of it, ramp to T-head
  // the pilings, the old ones in both, and the mooring post with its lantern hook
  [...piles, mooring].forEach((o, i) => { const [x, z] = local(o); for (const b of o.old ? [old, now] : [now]) b.merge(post, { x, y: top, z, ry: i * 1.7 }); });
  { const [x, z] = local(mooring); now.merge(lampHook(1, 0), { x, y: top, z }); }
  of('bollard').forEach((o, i) => { const [x, z] = local(o); now.merge(bollard, { x, y: top, z, ry: i * 2.1 }); });
  { const o = of('crate')[0], [x, z] = local(o); now.merge(netCrate(), { x, y: top, z, ry: o.rot }); }
  // the ropes: post to post down both sides and round the west of the T-head, and the boat's own line
  const rope = (o) => { const [x, z] = local(o); return [x, top + POST.rope, z]; }, side = (s) => piles.filter((o) => Math.sign(o.x - J.x) === s).sort((a, b) => a.z - b.z), lines = [];
  for (const s of [-1, 1]) side(s).forEach((o, i, L) => { if (i) lines.push([rope(L[i - 1]), rope(o), 0.16]); });
  const cleat = (o) => { const [x, z] = local(o); return [x - 0.93, 0.72, z + 0.1]; }, [bx, bz] = local(of('bollard')[0]), [px, pz] = local(piles.filter((o) => o.old)[1]);
  now.merge(ropes([...lines, [[bx, top + 0.1, bz], cleat(J.boat[1]), 0.1]]));
  old.merge(ropes([[[px, 1.0, pz], cleat(J.boat[0]), 0.12]]));
  // the old mooring post, and what is pinned to it
  { const [x, z] = local(note), at = { x, y: note.y, z }; old.merge(kitJettyPost(true), at).merge(pinnedNote(POST.rope + 0.14), at); }
  return (last = { key, old: old.build(), new: now.build() });
}

export default {
  name: 'jetty',
  attach(game) {
    this.game = game;
    game.jetty = this;
    this.hand = null; this.shown = ''; this.spots = []; this.t = 0;
    this.wood = toonMat({ glow: true });
    if (game.registerDebug) game.registerDebug('jetty', () => { let draws = 0; if (this.group && this.group.visible) this.group.traverseVisible((o) => { if (o.isMesh) draws++; });
      return { shown: this.shown, hand: this.hand, decks: game.world.bridges.filter((b) => /^home:jetty/.test(b.id)).length, boat: this.boat ? this.boat.position.toArray() : null, draws }; });
    this.onWorld(game.world);
  },

  // ---------------------------------------------------------------- the world
  onWorld(W) {
    this.drop();
    this.at = W.jetty || null;
    if (this.at) this.build(W);
    this.sync(true);
  },
  drop() {
    if (!this.group) return;
    this.group.removeFromParent();
    for (const o of this.own) o.dispose();
    this.group = this.boat = null;
  },
  build(W) {
    const J = this.at, S = layout(J), g = (this.group = new THREE.Group());
    this.own = []; this.inks = []; this.near = null;   // (beforeCamera decides on the ink of this build)
    g.name = 'nells jetty'; g.position.set(J.x, 0, J.z); g.visible = false;
    const keep = (o) => { this.own.push(o); return o; };
    const one = (b) => { const m = meshWithOutline(b, this.wood, sharedOutline('prop'), { receive: true }); this.inks.push(m.children[1]); return m; };
    const pier = Assets.has('models', 'home_jetty') ? makeModel('home_jetty', { outline: 'prop', receive: true }) : null;
    if (pier) { for (const m of pier.materials) keep(m); pier.group.traverse((o) => { if (o.material === sharedOutline('prop')) this.inks.push(o); }); }
    g.add((this.old = one(S.old)), (this.new = pier ? pier.group : one(S.new)));
    const note = J.items.find((o) => o.kind === 'note');
    this.note = { id: note.id, x: note.x, y: note.y, z: note.z, h: 0.72 };
    g.add((this.boat = dandelion(this.wood, keep, this.inks)));
    // (drawn or not by `sync`, compiled with the rest at the warm-up; still but for the boat: every other matrix made once)
    g.traverse((o) => { o.userData.cull = { dist: Infinity }; o.userData.warm = true; if (o !== this.boat && o !== g) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
    this.game.scene.add(g);
  },
  /** which of it is in the picture: the scene's word, else the save's */
  state() {
    if (this.hand !== null) return this.hand;
    const g = this.game, F = g.state === 'play' && g.S ? g.S.flags : null;
    return !F ? '' : F.jettyOpen ? 'built' : F.wennaAwake ? 'old' : '';
  },
  sync(force = false) {
    const is = this.at ? this.state() : '';
    if (!force && is === this.shown) return;
    this.shown = is;
    this.spots = this.at && is === 'old' && this.hand === null ? [this.note] : [];
    if (!this.group) return;
    this.group.visible = !!is;
    this.new.visible = is === 'built'; this.old.visible = is === 'old';
    const b = this.at.boat[is === 'built' ? 1 : 0];
    this.boat.position.set(b.x - this.at.x, 0, b.z - this.at.z);
    this.game._sceneDirty = true;
  },
  show(is) { this.hand = is; this.sync(true); },
  /** does a scene show the beach as it was without the new jetty, and so without its lamp `id` (js/kit-mod.js asks)? */
  without(id) { return this.hand !== null && this.hand !== 'built' && id === 'home:jetty-lamp'; },

  onSession() { this.hand = null; this.sync(true); },
  onTitle() { this.hand = null; this.sync(true); },
  beforeCamera(alpha, dt) {
    this.sync();
    if (!this.shown) return;
    if (!this.game.clock.hold) this.t += dt;
    bob(this.boat, this.t);
    const c = this.game.camera.position, near = (c.x - this.at.x) ** 2 + (c.z - this.at.z - JETTY.run / 2) ** 2 < INK * INK;
    if (near !== this.near) { this.near = near; for (const m of this.inks) m.visible = near; }
  },

  // ---------------------------------------------------------------- the note, and the quiet round the speech
  read(o) {
    const g = this.game;
    if (!this.spots.includes(o)) return;
    g.faceSubject(o.x, o.y + o.h, o.z);
    sfx('talk');
    g.ui.say([text(g.S.flags.lanternGot ? 'home.jetty.post.2' : 'home.jetty.post.1')], {});
  },
  quiet(x, z) { const J = this.at; return !!J && (x - J.x) ** 2 + (z - J.z) ** 2 < QUIET * QUIET && test(this.game.S, SPEECH); },
};
