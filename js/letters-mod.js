// Module letters (S-075a; docs/roadmap/bible/lore.md#bottles, #lamp-logs): the Bottle Chain's bottles and the Lamp Logs' niches
// out in the world. A world lists them in W.bottles and W.logs, filled by its finds post-pass (placeIsleBottle, placeIsleLogs,
// js/realms/isle-finds.js; S-086b's Duskwick is the first):
//   { kind: 'bottle' | 'log', n, key, x, y, z, rot }   n, key: its row in js/content/letters.js; y: the ground under the
//   bottle, or the niche's foot on its wall; rot: the way the neck points, or the way the niche opens. letterRecord makes one.
//   gate?: the W.gates record it waits behind (a star door): until that is open it is neither offered nor heard (game.letterShut)
//   pinned?: a log that is no niche but a page pinned to a stone (S-093b, js/props.js pinnedPageModel; the stone is the realm's), y then the foot of the niche it would be
//  - Drawn here: a corked bottle (js/props.js chainBottleModel), afloat where the ground is under water: it bobs and tips at
//    the surface; and the niche with its rolled page (logNicheModel). A found bottle is gone; a read niche stays, empty, its
//    spiral dark.
//  - Heard and seen, once per approach each: a glassy clink within 15 m with a brighter glint, a log's three notes within 8 m
//    as its spiral glows up and throws a few sparks. A bottle also glints every 2.5 s. The papers of the letter card are asked
//    for on the same approach (js/hud/letter.js warm).
//  - Use (js/targeting.js, js/interact.js) → game.openLetter(record): found (S.collect) and saved at once, then its card
//    (js/hud/letter.js), then the toast with how many of how many. The keepsake bottle on the Sunny Shores is not one of
//    these: it keeps its shipped lines (findSecret) and is Bottle 12 of the chain.
//  - G.debug.collect.place(kind, n, x, z, rot?) → its record: a test bottle or log in the world shown, with test text when its
//    letter is not in the game yet. G.debug.collect.clear() takes them, and that text, away again.
import * as THREE from 'three';
import { sfx } from './core.js';
import { clamp } from './util.js';
import { EV } from './events.js';
import { foundLetter, hasLetter, letterCount, letterIds, letterRow } from './content/letters.js';
import { mark } from './content/collect.js';
import { chainBottleModel, logNicheModel, pinnedPageModel } from './props.js';
import { LOG_NICHE } from './props-kit.js';
import { toonMat, sharedOutline, meshWithOutline } from './toon.js';
import { ITEM_MODELS } from './tool-run.js';
import { logPageBuilt } from './models.js';
import { addText, dropText, has as hasText, t as text } from './text/index.js';

/** per kind: how near its cue plays (m) and how loud at that distance (it must carry that far; cueVol). bob: how far a bottle
 *  rises (m), over how long (s); glint: every so often (s), seen from `far` (m); spiral: a waiting log's glow, and at its
 *  brightest */
export const LETTERS = {
  bottle: { list: 'bottles', cue: 'bottleClink', r: 15, vol: 4 },
  log: { list: 'logs', cue: 'logChime', r: 8, vol: 2 },
  bob: 0.08, bobT: 3.4, glint: 2.5, far: 40, spiral: [0.6, 2.2], spiralT: 1.4,
};
/** an approach is over once Pip is this much farther than the cue's reach (m) */
const REARM = 3;
/** the sea's level (js/realms/world-realm.js terrain) */
const SEA = 0;

/** how loud the cue of `kind` plays from d m away: a Continue or a portal can put Pip right beside a letter, and there it is as
 *  soft as it was written (js/audio.js place() quiets a sound with the distance beyond 2.5 m; this makes up for that) */
export const cueVol = (kind, d) => LETTERS[kind].vol * clamp(d / LETTERS[kind].r, 1 / LETTERS[kind].vol, 1);
/** a W.bottles / W.logs record for letter n of `kind` at (x, y, z), or null for no such letter */
export function letterRecord(kind, n, x, y, z, rot = 0) {
  const r = letterRow(kind, n);
  return r ? { kind, n, key: r.key, x, y, z, rot } : null;
}

export default {
  name: 'letters',
  attach(game) {
    this.game = game;
    this.items = []; this.t = 0; this.planted = []; this.plantedText = [];
    this.root = new THREE.Group();
    this.root.name = 'letters';
    ITEM_MODELS['log:1'] = ITEM_MODELS['log:2'] = logPageBuilt;   // the two pages Granny Wick hands over (S-091)
    this.root.userData.cull = { dist: Infinity };
    this.mat = toonMat({ glow: true, glowBase: 0.15, rim: 0.6 });   // everything but the spirals, which glow each on its own
    game.scene.add(this.root);
    game.openLetter = (o) => this.open(o);
    game.letterShut = (o) => { const g = o.gate ? (game.world.gates || []).find((q) => q.id === o.gate) : null; return !!g && !game.gateIsOpen(g); };
    game.registerDebug('collect', { place: (kind, n, x, z, rot = 0) => this.place(kind, n, x, z, rot), clear: () => this.clear() });
    this.onWorld(game.world);
  },
  onWorld(W) {
    for (const it of this.items) this.drop(it);
    this.items = [];
    for (const kind of ['bottle', 'log']) for (const o of (W && W[LETTERS[kind].list]) || []) this.add(o);
  },
  /** what a realm swap warms up before it shows (js/realms/manager.js) */
  warmRoots() { return this.items.length ? [this.root] : []; },
  onSession() { for (const it of this.items) { it.near = false; it.pulse = 0; } },

  add(o) {
    const g = new THREE.Group(), ol = sharedOutline('prop');
    const it = { o, g, near: false, glint: LETTERS.glint * Math.random(), pulse: 0, page: null, glow: null, spiral: null, afloat: o.kind === 'bottle' && o.y < SEA };
    const put = (built, m = this.mat) => { const q = meshWithOutline(built, m, ol, { cast: false }); g.add(q); return q; };
    if (o.kind === 'bottle') {
      const m = chainBottleModel(it.afloat);
      put(m.main); put(m.lid);
      g.scale.setScalar(1.4);
    } else {
      const m = o.pinned ? pinnedPageModel() : logNicheModel(), glow = toonMat({ glow: true, glowBase: LETTERS.spiral[0], rim: 0.6 });
      put(m.niche); it.page = put(m.page); put(m.spiral, glow);
      if (m.open) { it.open = put(m.open); it.open.visible = false; }   // (read, it lies open on the sill)
      it.glow = glow; it.spiral = glow.userData.glowK.value;
    }
    g.name = o.kind + ' ' + o.key;
    g.position.set(o.x, it.afloat ? SEA : o.kind === 'bottle' ? o.y - 0.02 : o.y, o.z);
    g.rotation.y = o.rot || 0;
    g.userData.cull = { dist: 70 };
    for (const c of g.children) c.userData.cull = { dist: Infinity };
    this.root.add(g);
    this.items.push(it);
    return it;
  },
  drop(it) { this.root.remove(it.g); if (it.glow) it.glow.dispose(); },

  /** the cues and the glints, in the world's time */
  afterStep(dt) {
    const g = this.game, S = g.S;
    if (!S || !this.items.length) return;
    this.t += dt;
    const p = g.player.pos;
    for (const it of this.items) {
      if (it.pulse > 0) it.pulse = Math.max(0, it.pulse - dt / LETTERS.spiralT);
      const o = it.o, C = LETTERS[o.kind], y = it.g.position.y, d = Math.hypot(o.x - p.x, o.z - p.z, y - p.y);   // (with the height: one lies under a tower's ledge)
      if (d > C.r + REARM) it.near = false;
      if (!g.playing || foundLetter(S, letterRow(o.kind, o.n)) || g.letterShut(o)) continue;
      if (!it.near && d <= C.r) {
        it.near = true; it.pulse = 1;
        if (o.kind === 'bottle') this.glint(it, 4); else this.shine(it);
        sfx(C.cue, { x: o.x, y: y + 0.1, z: o.z, vol: cueVol(o.kind, d) });
        g.ui.letter.warm();
      }
      if (o.kind === 'bottle' && d < LETTERS.far && (it.glint -= dt) <= 0) { it.glint = LETTERS.glint; this.glint(it, 1); }
    }
  },
  /** a flash of light on the glass (one, with Motion comfort) */
  glint(it, n) {
    const g = this.game, p = it.g.position;
    g.fx.glow(p.x, p.y + 0.16, p.z, 0xfff6d8, 0.5, 0.35);
    g.fx.sparkle(p.x, p.y + 0.18, p.z, 0xffffff, g.calmFx() ? 1 : n, 0.1);
  },
  /** a log's three notes, seen: a soft light over its spiral as long as they last, and three sparks (one, with Motion comfort) */
  shine(it) {
    const g = this.game, o = it.o, [, y, z] = LOG_NICHE.spiral, r = z + 0.06, x = o.x + Math.sin(o.rot || 0) * r, zz = o.z + Math.cos(o.rot || 0) * r;
    g.fx.glow(x, o.y + y, zz, 0x6e4c20, 0.62, LETTERS.spiralT);
    g.fx.sparkle(x, o.y + y + 0.1, zz, 0xe8c070, g.calmFx() ? 1 : 3, 0.12);
  },
  /** what is found is gone; the rest bobs and glows */
  afterCamera() {
    const g = this.game, S = g.S, L = LETTERS;
    if (!S) return;
    for (const it of this.items) {
      const got = foundLetter(S, letterRow(it.o.kind, it.o.n));
      if (it.o.kind === 'log') {
        it.page.visible = !got;
        if (it.open) it.open.visible = got;
        it.spiral.x = got ? 0 : L.spiral[0] + (L.spiral[1] - L.spiral[0]) * Math.sin(Math.PI * it.pulse);
        continue;
      }
      it.g.visible = !got;
      if (got || !it.afloat) continue;
      const a = (this.t / L.bobT) * Math.PI * 2 + it.o.x, k = g.calmFx() ? 0.5 : 1;
      it.g.position.y = SEA + (L.bob / 2) * k * Math.sin(a);
      it.g.rotation.set(0.1 * k * Math.sin(a * 0.7), it.o.rot || 0, 0.14 * k * Math.cos(a));
    }
  },

  /** Pip opens a bottle or unrolls a page: found and saved at once, so leaving with the card up loses nothing. The card is up
   *  before the quests hear of it (COLLECT), so an item a quest gives waits until it is closed (js/tool-run.js itemBeats) */
  open(o) {
    const g = this.game, S = g.S, r = o && letterRow(o.kind, o.n);
    if (!S || !r || !mark(S, r.kind, r.key)) return false;
    const at = { x: o.x, y: o.y + 0.3, z: o.z };
    if (r.kind === 'bottle') sfx('pop', at);   // the cork; the page rustles as the card opens
    const { n, total } = letterCount(S, r.kind);
    const toast = () => { sfx('sparkle'); g.ui.toast(text('ui.letter.toast.' + r.kind, { n, total, name: text('ui.lore.log', { n: r.n }) })); };
    if (!g.ui.openLetter(r.kind, r.n, { onClose: toast })) toast();
    g.events.emit(EV.COLLECT, { kind: r.kind, key: r.key });
    g.save(true);
    return true;
  },

  place(kind, n, x, z, rot) {
    const g = this.game, W = g.world, o = letterRecord(kind, n, x, W.hAt(x, z), z, rot);
    if (!o) return null;
    const r = letterRow(kind, n);
    if (!hasLetter(r)) {
      const T = letterIds(r), what = kind === 'log' ? r.title : 'Bottle ' + n + ' · a test letter', add = {};
      if (!hasText(T.head)) add[T.head] = what;
      T.body.forEach((id, i) => { if (!hasText(id)) add[id] = i ? 'And one more line.' : 'To whoever finds this: it is only a test. The real letter is still at sea, *somewhere*. Keep a hanky handy.'; });
      if (!hasText(T.sign)) add[T.sign] = '— ' + (kind === 'log' ? 'Keeper ' + r.keeper : r.writer);
      addText(add);
      this.plantedText.push(...Object.keys(add));
    }
    const list = LETTERS[kind].list;
    (W[list] || (W[list] = [])).push(o);
    this.planted.push([W, list, o]);
    this.add(o);
    return o;
  },
  clear() {
    for (const [W, list, o] of this.planted) W[list].splice(W[list].indexOf(o), 1);
    dropText(this.plantedText);
    this.planted = []; this.plantedText = [];
    this.onWorld(this.game.world);
  },
};
