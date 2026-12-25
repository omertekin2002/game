// Module bazaar (S-092; docs/roadmap/bible/cast.md#kinako, atlas-isles.md#brief-duskwick-small): Kinako's Floating Bazaar at a land's pier. W.bazaar (js/realms/berth.js addBazaar) says where she lies,
// js/content/bazaar.js DOCKS when; js/props-bazaar.js has the boat, js/content/folk.js puts Kinako before her by the same condition, js/shops.js is what he sells.
//  - The boat bobs like the Dandelion, only more slowly. She is five draw calls with her ink (hull and stall, the painted board, the bell, the flags), or a GLB in the slot prop_duskwick_bazaar_boat in
//    place of the hull (its board and flags stay the game's own). Nobody meets her hull from the planks: her solid is the third-person camera's.
//  - Every BELL.every s the bell clangs, twice, and is heard within BELL.r m; it swings, and the flags on the mast snap in the wind with it (the twin for who has the sound off). Not in a Talk, a menu or a
//    scene: she waits.
//  game.bazaar: { boat, docked, ring() }. G.debug.bazaar() → { docked, rings, wait, swing, boat: [x, y, z], draws }.
import * as THREE from 'three';
import { sfx } from './core.js';
import { test } from './cond.js';
import { Assets, makeModel } from './assets.js';
import { BELL, DOCKS } from './content/bazaar.js';
import { BOAT, CLEAT, bazaarBoat, flagGeo, flagList, signPaint, waveFlags } from './props-bazaar.js';
import { ropes } from './props-kit.js';
import { settings } from './settings.js';
import { GB, meshWithOutline, sharedOutline, toonMat } from './toon.js';
import { TAU } from './util.js';

/** how deep a GLB of her lies in the water (m): its slot sets it on its keel */
const DRAUGHT = 0.6;
/** the boat's bob (m) in s, her roll and pitch (rad) */
const BOB = { up: 0.07, s: 3.4, roll: 0.022, pitch: 0.008 };
/** her ink line is drawn this near (m), her flags are moved this near */
const INK = 60, FLAGS = 230;
/** the boat's shapes, made once a page */
let shapes = null;
const clears = (o) => { o.userData.cull = { dist: Infinity }; o.userData.warm = true; };
const boardMat = () => toonMat({ vc: false, color: 0xffffff, rim: 0.3 }), flagMat = () => toonMat({ side: THREE.DoubleSide, rim: 0.4 });

export default {
  name: 'bazaar',
  attach(game) {
    this.game = game;
    game.bazaar = this;
    this.docked = false; this.t = 0; this.wait = BELL.first; this.rang = Infinity; this.rings = 0; this.ask = 0;
    this.wood = toonMat({ glow: true, glowBase: 0.4, nightGlow: true });
    if (game.registerDebug) game.registerDebug('bazaar', () => { let draws = 0; if (this.group && this.docked) this.group.traverseVisible((o) => { if (o.isMesh) draws++; });
      return { docked: this.docked, rings: this.rings, wait: this.wait, swing: this.bell ? this.bell.rotation.x : 0, boat: this.boat ? this.boat.position.toArray() : null, draws }; });
    this.onWorld(game.world);
  },

  onWorld(W) {
    if (this.group) { this.group.removeFromParent(); for (const o of this.own) o.dispose(); }
    this.group = this.boat = this.bell = this.cloth = null;
    this.at = W.bazaar || null; this.docked = false;
    if (!this.at) return;
    this.own = []; this.inks = []; this.near = null;
    const A = this.at, S = shapes || (shapes = bazaarBoat()), g = (this.group = new THREE.Group()), keep = (o) => { this.own.push(o); return o; };
    const one = (b) => { const m = meshWithOutline(b, this.wood, sharedOutline('prop'), { receive: true }); if (m.children[1]) this.inks.push(m.children[1]); return m; };
    g.name = 'Kinako\'s Floating Bazaar'; g.visible = false;
    const lie = new THREE.Group(); lie.position.set(A.x, 0, A.z); lie.rotation.y = A.rot;
    this.boat = new THREE.Group(); lie.add(this.boat);   // (turned as she lies; what is in it rolls)
    const glb = Assets.has('models', 'prop_duskwick_bazaar_boat') ? makeModel('prop_duskwick_bazaar_boat', { outline: 'prop', receive: true }) : null;
    if (glb) { for (const m of glb.materials) keep(m); glb.group.traverse((o) => { if (o.material === sharedOutline('prop')) this.inks.push(o); }); glb.group.position.y = -DRAUGHT; this.boat.add(glb.group); } else this.boat.add(one(S.body));
    this.board = keep(boardMat());
    this.boat.add(new THREE.Mesh(S.sign, this.board)); this.paint();
    this.bell = one(S.bell); this.bell.position.set(...BOAT.bell); this.boat.add(this.bell);
    this.list = flagList();
    this.cloth = new THREE.Mesh(keep(flagGeo(this.list)), keep(flagMat())); this.cloth.castShadow = true; this.boat.add(this.cloth);
    // her line to the bollard
    const c = Math.cos(A.rot), s = Math.sin(A.rot), [lx, ly, lz] = CLEAT, T = A.tie, line = one(new GB().merge(ropes([[[T.x, T.y, T.z], [A.x + lx * c + lz * s, ly, A.z - lx * s + lz * c], 0.1]])).build());
    for (const m of line.children) keep(m.geometry);
    g.add(lie, line);
    g.traverse((o) => { clears(o); if (o !== this.boat && o !== this.bell) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
    this.game.scene.add(g);
    this.solid = (W.colliders || []).filter((q) => q.post === A.id);
    this.wait = BELL.first; this.rang = Infinity;
    this.sync(true);
  },
  warmRoots() { return this.group ? [this.group] : []; },
  standIns(L) {
    return L.bazaar ? [function* () { if (!shapes) { const S = yield* bazaarBoat.steps(); shapes = shapes || S; } }, (put, own) => {
      const sign = own(boardMat()), S = shapes || (shapes = bazaarBoat());
      sign.map = own(new THREE.DataTexture(new Uint8Array(4), 1, 1));   // (any picture will do; and it comes after the material, as paint()'s does: toonMat's own programs go by what it was made with)
      put(new THREE.Mesh(S.sign, sign), new THREE.Mesh(own(flagGeo(flagList())), own(flagMat())));
    }] : [];
  },
  /** his board, once his letters' own font is there (another one stands in until then) */
  paint() {
    const put = () => { const c = signPaint(); if (!c) return; if (this.board.map) this.board.map.dispose(); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 4; const fresh = !this.board.map; this.board.map = m; if (fresh) this.board.needsUpdate = true; this.own.push(m); };
    const F = typeof document !== 'undefined' && document.fonts, font = '700 78px Fredoka', B = this.board;
    put();
    if (F && !F.check(font)) F.load(font).then(() => { if (this.board === B && this.group) put(); }, () => {});
  },
  /** is he in, by the save? */
  sync(force = false) {
    const g = this.game, is = !!this.at && !!g.S && g.state === 'play' && test(g.S, DOCKS[g.world.realm]);
    if (!force && is === this.docked) return;
    this.docked = is;
    for (const c of this.solid || []) c.active = is;
    if (this.group) { this.group.visible = is; g._sceneDirty = true; }
  },
  onSession() { this.wait = BELL.first; this.rang = Infinity; this.sync(true); },
  onTitle() { this.sync(true); },

  /** the bell, twice, and the wind in the flags */
  ring() {
    const A = this.at, p = this.game.player.pos;
    this.rang = 0; this.rings++;
    if ((A.x - p.x) ** 2 + (A.z - p.z) ** 2 < BELL.r * BELL.r) sfx('bazaarBell', { x: A.x, y: 2.4, z: A.z, ref: BELL.ref, max: BELL.max });
  },
  afterStep(dt) {
    if (!this.at) return;
    if ((this.ask -= dt) <= 0) { this.ask = 0.25; this.sync(); }
    if (!this.docked) return;
    this.rang += dt;
    this.wait = Math.max(0, this.wait - dt);
    if (this.wait > 0 || !this.game.playing || this.game.cutscene) return;
    this.wait = BELL.every; this.ring();
  },
  beforeCamera(alpha, dt) {
    if (!this.docked || !this.group) return;
    if (!this.game.clock.hold) this.t += dt;
    const w = this.t / BOB.s * TAU, calm = settings.get('reduceMotion'), b = this.boat, A = this.at, c = this.game.camera.position, d = (c.x - A.x) ** 2 + (c.z - A.z) ** 2;
    b.position.y = BOB.up * Math.sin(w);
    b.rotation.set(BOB.roll * Math.sin(w * 0.5 + 0.6), 0, BOB.pitch * Math.sin(w + 0.9));
    const r = this.rang, ringing = r < 3;
    this.bell.rotation.x = 0.05 * Math.sin(w * 0.9) + (ringing ? (calm ? 0.25 : 0.62) * Math.sin(r * TAU * 2) * Math.exp(-r * 1.5) : 0);
    if (d < FLAGS * FLAGS) waveFlags(this.cloth.geometry, this.list, this.t, r < BELL.snap ? Math.sin(Math.PI * Math.min(1, r / BELL.snap + 0.12)) : 0, calm);
    const near = d < INK * INK;
    if (near !== this.near) { this.near = near; for (const m of this.inks) m.visible = near; }
  },
};
