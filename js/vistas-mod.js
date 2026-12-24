// Module vistas (S-076; docs/roadmap/bible/atlas-home.md#vistas, side-content.md#act-vistas): Hoot's vista posts in every land and his
// Board in Sprout Village's plaza. game.vistas. The data is js/content/vistas.js, the rules js/vistas.js, the models and the one
// texture they share js/vista-models.js, what is on the screen js/hud/sketches.js.
//  A world lists its posts in W.vistas, { id, x, y, z, rot (where the card faces), look: { yaw, pitch }, to: [x, y, z] (what is looked at),
//    solid }, and home its Board in W.hootsBoard (js/world.js placeVistas; a land's finds pass fills W.vistas the same way).
//    Nothing else is needed for a new view but its row in VISTAS, its texts and its painting.
//  sketch(o): Use on a view (js/targeting.js offers it by the post, while the look is on the view). The sketch, its gems and any
//    page it opens are saved at once; then the pencil goes over the paper for DRAW s in the lower right, the feed says what it
//    was and paid, the post's card and the Board show it, and it stays up for STAY s. A sketch made before shows again and
//    pays nothing. Anything that takes the screen or Pip away (a menu, a line, a scene, dizziness, a door) ends the card early, with its words said.
//  Until Pip has sketched his first view, the coach line says what an easel is for once he has stood by one for a moment, on the
//    side its card faces; at its back it says to go round first (home:v1's is what a player off the bridge meets). Once a session each.
//  read(o): the Board's card.
//  G.debug.vistas: go(id) stands Pip at that post with the look on its view; state().
import * as THREE from 'three';
import { sfx } from './core.js';
import { EV } from './events.js';
import { Assets, makeModel } from './assets.js';
import { toonMat, sharedOutline, meshWithOutline } from './toon.js';
import { t } from './text/index.js';
import { count } from './content/collect.js';
import { BOARD, VISTAS } from './content/vistas.js';
import { REALMS } from './realms/index.js';
import { STATS } from './realms/stats.js';
import { sketch, sketched, tally, vista } from './vistas.js';
import { cardFace, corkFace, drawCard, drawCork, drawGround, FONT, hootsBoard, kitVista, sheetLayout } from './vista-models.js';
import { DRAW, STAY, sketchImage } from './hud/sketches.js';

const INK = 9, FAR = { post: 45, board: 55 }, FADE = 8;   // m: how near one has its ink line; how far it is drawn, over how many it fades
const WARM = 16, BY = 3, LOOK = 0.5, WAIT = 1.5;         // m: a painting is fetched as Pip comes this near its post, and he is by it; s: between two looks, by it before the hint
const CORK = 'prop_home_hoots_board';

export default {
  name: 'vistas',
  attach(game) {
    this.game = game;
    game.vistas = this;
    this.card = null;   // the sketch on the screen: { v, r (what it did), t, told }
    this.view = null; this.lookT = this.byT = 0; this.hinted = this.sent = false;   // told what an easel is for; sent round to its card
    this.stale = false; this.paintedAt = 0;   // something landed since the sheet was painted (ms)
    for (const e of [EV.DOWN, EV.CUTSCENE_START]) game.events.on(e, () => this.finish());
    Assets.onTex((k) => { if (k === CORK) this.stale = true; });
    if (game.registerDebug) {
      game.registerDebug('vistas', {
        go: (id, back = 1.1, side = 0.55) => {
          const o = (game.world.vistas || []).find((q) => q.id === id);
          if (!o) return false;
          const s = Math.sin(o.look.yaw), c = Math.cos(o.look.yaw);
          game.player.warp(o.x - s * back - c * side, o.z - c * back + s * side, o.y);
          game.player.turnTo(o.look.yaw); game.view.setLook(o.look.yaw, o.look.pitch); game.view.snap();
          return true;
        },
        state: () => ({ card: this.card && { id: this.card.v.id, t: this.card.t, told: this.card.told }, shown: this.view ? this.view.shown.slice() : [], posts: (game.world.vistas || []).map((o) => o.id) }),
      });
    }
    this.onWorld(game.world);
  },
  onSession() { this.drop(); this.paint(); this.byT = 0; this.hinted = this.sent = false; },
  onTitle() { this.drop(); this.paint(); },
  onModal(modal) { if (modal) this.finish(); },

  // ---------------------------------------------------------------- the world
  onWorld(W) {
    this.finish();
    this.dispose();
    const posts = (W.vistas || []).filter((o) => vista(o.id)), board = W.hootsBoard || null;
    if (!posts.length && !board) return;
    const L = sheetLayout(posts.length, !!board), cv = document.createElement('canvas');
    cv.width = L.w; cv.height = L.h;
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = Assets.maxAniso || 4;
    const mat = toonMat({ map, glow: true, rim: 0.4 }), root = new THREE.Group(), things = [], own = [map, mat], ol = sharedOutline('prop');
    root.name = 'vistas';
    // (a GLB in the slot `key` is the wood; the picture on it stays ours)
    const stand = (name, o, key, model, face, far) => {
      const glb = Assets.has('models', key) ? makeModel(key, { outline: 'prop' }) : null, inks = [];
      let g;
      if (glb) {
        const pic = new THREE.Mesh(face(), mat);
        g = new THREE.Group(); g.add(glb.group, pic); own.push(pic.geometry, ...glb.materials);
        glb.group.traverse((q) => { q.userData.cull = { dist: Infinity }; if (q.material === ol) inks.push(q); });
      } else { const m = model(); g = meshWithOutline(m, mat, ol); inks.push(g.children[1]); own.push(m.geo, m.ol); }
      g.name = name; g.position.set(o.x, o.y, o.z); g.rotation.y = o.rot;
      g.userData.cull = { dist: far, fade: FADE }; g.userData.warm = true;
      g.children.forEach((q) => { q.userData.cull = { dist: Infinity }; });
      g.updateMatrixWorld(true);
      root.add(g);
      things.push({ g, inks });
    };
    posts.forEach((o, i) => stand('vista ' + o.id, o, 'kit_vista', () => kitVista(L, i), () => cardFace(L, i), FAR.post));
    if (board) stand('Hoot\'s Board', board, 'hoots_board', () => hootsBoard(L), () => corkFace(L), FAR.board);
    this.view = { W, L, cv, x: cv.getContext('2d'), map, root, own, things, posts, board, shown: [] };
    this.paint();
    this.game.scene.add(root);
    this.game._sceneDirty = true;
    try { if (document.fonts && document.fonts.load) document.fonts.load(`600 40px ${FONT}`).then(() => { this.stale = true; }, () => {}); } catch (e) { /* the system font stays */ }
  },
  dispose() {
    const v = this.view;
    if (!v) return;
    this.view = null;
    v.root.removeFromParent();
    for (const o of v.own) if (o) o.dispose();   // (a GLB's geometry is the asset cache's)
  },
  /** the sheet as the save has it: a card for each post, the Board's cork. A sketch still being drawn is not on either yet; a
   *  painting that has not landed shows as its drawn page, until it has (`stale`: afterCamera paints again, a few at a time) */
  paint() {
    const v = this.view, S = this.game.S;
    if (!v) return;
    this.stale = false; this.paintedAt = performance.now();
    const busy = this.card && !this.card.told && this.card.r.first ? this.card.v.id : null;
    const pic = (row) => {
      if (!row || !S || !sketched(S, row.id) || row.id === busy) return null;
      let img = null, now = true;
      sketchImage(row, (im) => { img = im; if (!now && im) this.stale = true; });
      now = false;
      return { img, name: t(row.text) };
    };
    drawGround(v.x, v.L);
    v.shown = [];
    v.posts.forEach((o, i) => { const p = pic(vista(o.id)); if (p) v.shown.push(o.id); drawCard(v.x, v.L, i, p); });
    if (v.board) {
      const c = Assets.textures[CORK];
      drawCork(v.x, v.L, Array.from({ length: BOARD.slots }, (_, i) => pic(VISTAS[i])), c && c.image);
    }
    v.map.needsUpdate = true;
  },
  afterCamera() {
    const v = this.view;
    if (!v) return;
    if (this.stale && performance.now() - this.paintedAt > 200) this.paint();
    const c = this.game.camera.position;
    for (const q of v.things) { const near = Math.hypot(q.g.position.x - c.x, q.g.position.z - c.z) < INK; for (const m of q.inks) m.visible = near; }
  },

  // ---------------------------------------------------------------- Use
  sketch(o) {
    const g = this.game, S = g.S, v = vista(o.id);
    if (!S || !v || this.card) return;
    const r = sketch(S, v.id);
    if (!r) return;
    this.card = { v, r, t: 0, told: false };
    sfx('sketch');
    g.ui.sketchCard.show(v);
    g.events.emit(EV.SKETCH, { id: v.id, first: r.first, n: r.n });
    if (!r.first) return;
    g.events.emit(EV.COLLECT, { kind: 'vista', key: v.id });
    g.save(true);
  },
  read(o) {
    const g = this.game;
    g.faceSubject(o.x, o.y + 1.2, o.z);
    g.events.emit(EV.INTERACT, { kind: 'hootsboard', target: o });
    g.ui.openBoard();
  },
  /** what a new sketch was, what it paid and the page it opened, once the pencil is down */
  tell() {
    const c = this.card, g = this.game, S = g.S;
    if (!c || c.told) return;
    c.told = true;
    if (!c.r.first || !S) return;
    const say = (text) => g.ui.feed.push(text, { kind: 'note', key: 't:' + text, life: 5 }), all = tally(S, STATS, REALMS);
    say(t('ui.vista.sketched', { name: t(c.v.text), n: all.found, total: all.total, gems: c.r.gems }));
    for (let i = 0; i < c.r.pages.length; i++) say(t('ui.vista.page'));
    sfx('coin');
    this.paint();
  },
  /** the card off the screen, its words said */
  finish() { if (this.card) { this.tell(); this.drop(); } },
  drop() { if (this.card) { this.card = null; this.game.ui.sketchCard.hide(); } },
  afterStep(dt) {
    const g = this.game, S = g.S, c = this.card;
    if (c) {
      c.t += dt;
      if (c.t >= DRAW) this.tell();
      if (c.t >= DRAW + STAY) this.drop();
    }
    if ((this.lookT -= dt) > 0 || !S || !this.view) return;
    this.lookT = LOOK;
    const p = g.player.pos;
    let by = null;
    for (const o of this.view.posts) {
      const d = Math.hypot(o.x - p.x, o.z - p.z, o.y - p.y);   // (one may stand on a tower's ledge, over his head)
      if (d < WARM) sketchImage(vista(o.id));
      if (d < BY) by = o;
    }
    this.byT = by && g.playing && !g.fight ? this.byT + LOOK : 0;
    if (!by || this.hinted || count(S, 'vista')) return;
    const front = (p.x - by.x) * Math.sin(by.rot) + (p.z - by.z) * Math.cos(by.rot) > 0;
    if (front) g.ui.coach.drop('vista.back');   // (he has gone round)
    if (this.byT <= WAIT) return;
    if (front) this.hinted = g.ui.hint('vista', t('ui.vista.hint'));
    else if (!this.sent) this.sent = g.ui.hint('vista.back', t('ui.vista.hint.back'));
  },
};
