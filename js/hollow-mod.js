// Module hollow (S-073; docs/roadmap/bible/dungeons.md#hollows, atlas-home.md#hollows): the Hollows, one-room puzzle caves
// (`kind: 'hollow'` realms, js/realms/hollows/*.js, built and run as dungeons are), and their doors in the Woods' fairy rings.
//  Outside (W.hollowDoors, js/world.js placeHollowDoors): a bark panel with the Spiral carved in it, in the side of a ring's stump
//  (js/props.js hollowDoorBuilt). Drawn, and solid, once Pip has the Lantern.
//   - With the lit Lantern (game.lantern.on) within DOOR.glow m its Spiral glows up (cairnHum, once per approach); within DOOR.open m
//     the panel sinks into the stump in DOOR.t s and stays down: the flag gate:<door id>, saved as it comes to rest. From then on its
//     portal is there (js/content/portals.js HOLLOW_DOORS). Shut, it answers Use with a line that asks for a light.
//   - Behind the panel is the Spiral again, on the back of the doorway: dull, and gold once the Hollow is solved (so does the map
//     card, js/hud/nav.js).
//   - It answers from its front only (`front` on both records, js/targeting.js). The third-person camera goes through it, and it dithers away
//     while it stands between the camera and Pip: he comes out 1.5 m before it with the camera behind it.
//  Inside, the prize on its root pedestal (PEDESTAL m high):
//   - `+` a heart petal, key `<realm>:p<n>`: S-072's, a record in W.pickups (js/collect-mod.js draws and gives it). While that step
//     is not in the build (no game.givePetal) a stand-in here does, without the heart that six of them make;
//   - `*` a bag of GEMS gems.
//   Over it lies a soft light of its own (SHINE), which the dark of the room dims only in part: from the way in it is what there is to
//   go for. Either way Pip walks up to it. Taking it solves the Hollow: S.collect.hollow[<realm>], and what S.dungeons has of it goes
//   (js/dungeon-mod.js settle), before the save.
//  Coming in, a toast has the Hollow's name; there is no name card.
//  G.debug.hollow: state() → the doors of the world shown and the prize; solve() → the prize taken, wherever Pip is in the Hollow.
import * as THREE from 'three';
import { sfx } from './core.js';
import { EV } from './events.js';
import { apply } from './cond.js';
import { REALMS } from './realms/index.js';
import { count, has, mark } from './content/collect.js';
import { gateFlag } from './gates.js';
import { has as hasItem } from './items.js';
import { solvedHollow } from './dungeon-puzzle.js';
import { HOLLOW_DOOR, gemBagModel, hollowDoorBuilt } from './props.js';
import { heartBuilt } from './models.js';
import { drawSpiral } from './spiral.js';
import { Assets, makeModel } from './assets.js';
import { toonMat, sharedOutline, meshWithOutline } from './toon.js';
import { t as text } from './text/index.js';
import { perf as TP } from './tune.js';
import { damp, len2 } from './util.js';

/** glow, open: how near the lit Lantern comes (m), again: and how far Pip goes before it hums anew; t: the panel's way (s); lit: its
 *  Spiral's glow, dull and lit; back: the one behind it, dull and gold; far: drawn within (m) */
export const DOOR = { glow: 6, open: 3, again: 9, t: 0.8, lit: [0.12, 3], back: [0.1, 3], far: 70 };
/** a shining Spiral's tint: deeper than it looks, the tone mapping pales it to the lamplight's own gold (#ffcf7a) */
const GOLD = new THREE.Color(0xffc65c), WHITE = new THREE.Color(0xffffff);
/** the pedestal's top (m), a gem bag's gems, how near Pip comes to take the prize (its tile is solid: 1 m is the nearest), and from
 *  where it is heard and glints (m), every so often (s) */
export const PEDESTAL = 0.8, GEMS = 60, REACH = 1.3, CUE = 8, GLINT = 2.4;
/** the light round the prize: its size (m), how much the fog may take of it, its breathing (a part of it, over s), its colours */
export const SHINE = { size: 1.9, fog: '0.400', breath: 0.15, t: 3.2, petal: 0xff8fb4, gembag: 0x8fe0f0 };
/** a door in the way of the camera: from how near it counts (m), how wide the line from Pip to the camera is (its radius, m), how fast the
 *  door goes and comes back (1/s) */
const HIDE = { near: 6, r: 0.25, rate: 9 };
const _v = new THREE.Vector3(), _probe = { terrain: false, water: false, decks: false, top: 'body', ignore: null };

let spiralFb = null;
/** the Spiral for a card: the painted kit_spiral (S-082b), else gold in a dark groove of bark */
function spiralTex() {
  if (Assets.billboards.kit_spiral) return Assets.billboards.kit_spiral;
  if (spiralFb || typeof document === 'undefined') return spiralFb;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  drawSpiral(c.getContext('2d'), 128, 128, 114, [[25, '#4a2c16'], [12, '#c9a24a']]);
  spiralFb = new THREE.CanvasTexture(c);
  spiralFb.colorSpace = THREE.SRGBColorSpace; spiralFb.anisotropy = 4;
  return spiralFb;
}

/** a soft round light that faces the camera (one for the session: every Hollow's prize wears it) */
function shineMesh() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.35, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  m.defines = { FOG_CAP: SHINE.fog };   // (js/sky.js's fog)
  const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
  q.name = 'hollow prize light'; q.visible = false; q.renderOrder = 5;
  q.userData.warm = true; q.userData.cull = { dist: Infinity };
  q.raycast = () => {};
  return q;
}

/** the prize waiting on its pedestal, an entity in game.pickups (as S-072's petal): a gem bag, or the stand-in petal */
class Prize {
  constructor(game, rec) {
    this.game = game; this.rec = rec; this.kind = rec.kind;
    this.alive = true; this.cued = false; this.glintT = 0;
    this.root = meshWithOutline(rec.kind === 'gembag' ? gemBagModel() : heartBuilt(), toonMat({ glow: true, rim: 1.5 }), sharedOutline('char'), { cast: true });
    this.pos = this.root.position.set(rec.x, rec.y, rec.z);
    game.scene.add(this.root);
  }
  update(dt) {
    const g = this.game, pl = g.player, o = this.rec, d = len2(pl.pos.x - o.x, pl.pos.z - o.z);
    if (d > CUE + 1) this.cued = false;
    else if (d <= CUE && g.playing) {
      if (!this.cued) { this.cued = true; this.glintT = 0; sfx('sparkle', { x: o.x, y: o.y, z: o.z }); }
      if ((this.glintT -= dt) <= 0) { this.glintT = GLINT; g.fx.sparkle(o.x, o.y + 0.4, o.z, this.kind === 'gembag' ? 0xbff6ff : 0xffb3d0, g.calmFx() ? 1 : 3, 0.3); }
    }
    if (d < o.r && Math.abs(pl.pos.y - o.y) < 1.5 && pl.grounded && pl.state === 'normal' && g.playing && !g.leaving) { this.remove(); o.take(); }
  }
  render(alpha, time) {
    if (this.kind === 'gembag') return;
    this.pos.y = this.rec.y + 0.45 + Math.sin(time * 2) * 0.08;
    this.root.rotation.y = time * (Math.PI / 3);
  }
  blob() { return null; }   // (it stands on the pedestal)
  remove() { if (this.alive) { this.alive = false; this.root.removeFromParent(); this.root.userData.mesh.material.dispose(); } }
}

export default {
  name: 'hollow',
  attach(game) {
    this.game = game;
    this.W = null; this.doors = []; this.prize = null; this.live = null;
    this.views = [];   // the doors' looks, made once and used again by the next world that has any
    const hub = (this.root = new THREE.Group());
    hub.name = 'hollow doors'; hub.userData.cull = { dist: Infinity };
    game.scene.add(hub);
    this.shine = shineMesh();
    game.scene.add(this.shine);
    game.events.on(EV.REALM, (e) => { const R = e && REALMS[e.id]; if (R && R.kind === 'hollow') game.ui.toast(text('ui.hollow.toast', { name: R.name })); });
    game.events.on(EV.COLLECT, (e) => { if (e && e.kind === 'petal' && this.prize && e.key === this.prize.key) this.solve(); });   // (S-072 emits it before its save)
    game.registerDebug('hollow', { state: () => this.state(), solve: () => (this.prize && !solvedHollow(game.S, this.W.realm) ? (this.prize.take(), true) : false) });
    this.onWorld(game.world);
  },
  onWorld(W) {
    this.W = W;
    this.dropPrize();
    const E = W && W.dungeon && W.dungeon.kind === 'hollow' ? Object.values(W.dungeon.ents).find((e) => e.kind === 'petal' || e.kind === 'gembag') : null;
    this.prize = E ? this.prizeOf(W, E) : null;
    this.shine.visible = false;
    const list = (W && W.hollowDoors) || [];
    while (this.views.length < list.length) this.views.push(this.view());
    this.doors = list.map((o, i) => this.door(W, o, this.views[i]));
    for (const v of this.views.slice(list.length)) v.g.visible = false;
  },
  /** (hidden till Pip has the Lantern, so home's own warm-up draws it once: userData.warm) */
  warmRoots() { return this.doors.length ? [this.root] : this.prize ? [this.shine] : []; },
  onSession() { this.dropPrize(); for (const d of this.doors) { d.sliding = false; d.hummed = false; d.glow = 0; } },
  onTitle() { this.onSession(); for (const d of this.doors) d.shown = d.v.g.visible = d.o._col.active = false; },

  // ------------------------------------------------------------------ the doors
  /** one door's look: { g, panel, front, back, hide }: front, back (glow, how much of GOLD) → its Spirals as they shine; hide(k) dithers all of
   *  it away (0 there … 1 gone; its shadow stays), by the near-camera fade of its own materials; what has another's (the ink, a GLB's
   *  parts) goes at once */
  view() {
    const m = hollowDoorBuilt(), H = HOLLOW_DOOR, ol = sharedOutline('prop'), g = new THREE.Group(), panel = new THREE.Group();
    const own = () => ({ nearFade: [...TP.nearFade] }), bark = toonMat({ glow: true, glowBase: 1, occ: true, ...own() });
    g.name = 'hollow door';
    g.add(panel);
    const glb = Assets.has('models', 'kit_spiral_door_stump') ? makeModel('kit_spiral_door_stump', { outline: 'prop', occ: true }) : null, leaf = glb && glb.group.getObjectByName('panel');
    if (glb) { g.add(glb.group); if (leaf) panel.attach(leaf); }   // (a GLB in its slot: its `panel` sinks, the Spirals stay ours)
    else { g.add(meshWithOutline(m.frame, bark, ol)); panel.add(meshWithOutline(m.panel, bark, ol, { cast: false })); }
    const card = ([y, z, half], parent) => {
      const geo = new THREE.PlaneGeometry(half * 2, half * 2), mat = toonMat({ map: spiralTex(), vc: false, glow: true, glowBase: 0, rim: 0, ...own() });
      geo.setAttribute('glow', new THREE.Float32BufferAttribute([1, 1, 1, 1], 1));
      mat.alphaTest = 0.4;
      Assets.onTex((k, tex) => { if (k === 'kit_spiral' && tex) mat.map = tex; });
      const q = new THREE.Mesh(geo, mat);
      q.position.set(0, y, z);
      parent.add(q);
      return (x, k) => { mat.userData.glowK.value.x = x; mat.color.lerpColors(WHITE, GOLD, k); };
    };
    const front = card(H.spiral, panel), back = card(H.back, g);
    const bands = new Set(), others = [];
    g.traverse((o) => {
      o.userData.warm = true; o.userData.cull = { dist: DOOR.far };
      if (!o.isMesh) return;
      const band = o.material.userData && o.material.userData.nearFade;
      if (band) bands.add(band.value); else others.push(o);
    });
    // (a band far wider than the door is deep: every part of it is as far gone)
    const FAR = 1e4, hide = (k) => {
      for (const b of bands) if (k > 0) b.set(-FAR * (1 - k), FAR * k); else b.set(...TP.nearFade);
      for (const o of others) o.visible = k === 0;
    };
    g.visible = false;
    this.root.add(g);
    return { g, panel, front, back, hide };
  },
  /** W.hollowDoors record o worn by view v. Its body and its Use record live on the World, once */
  door(W, o, v) {
    v.g.position.set(o.x, o.y, o.z);
    v.g.rotation.y = o.rot;
    if (!o._col) {
      const s = Math.sin(o.rot), c = Math.cos(o.rot), hz = 0.47, mid = 0.08 - hz, H = HOLLOW_DOOR, r = Math.hypot(H.half, hz);
      // (camTop on the ground: the third-person camera goes through it, and it stands aside, inWay. As a wall it pushed the camera sideways until
      // Pip, who comes out with it right behind him, was half off a phone's screen)
      o._col = W.addDynamicCollider({ kind: 'hollowdoor', id: o.id, shape: 'obb', x: o.x + s * mid, z: o.z + c * mid, hx: H.half, hz, rot: o.rot, r, y0: o.y - 0.3, y1: o.y + H.top, camTop: o.y, rEye: r, fixed: true });
      o._use = W.addInteract('look', o.x, o.z, { y: o.y, r: 1.4, h: 1.5, name: 'home.hollow.name', say: 'home.hollow.shut', off: true });
      o._use.front = o.portal.front = o.rot;
    }
    return { o, v, hid: -1, flag: gateFlag(o.id), realm: o.portal.to.realm, k: 0, sliding: false, glow: 0, hummed: false, posed: -1 };
  },
  afterStep(dt) {
    const g = this.game, S = g.S;
    if (!S || g.world !== this.W) return;
    if (this.prize) this.offer();
    if (!this.doors.length) return;
    const has = g.state === 'play' && hasItem(S, 'lantern'), lit = has && !!g.lantern && g.lantern.on, p = g.player.pos;
    for (const d of this.doors) {
      const o = d.o, dist = len2(p.x - o.x, p.z - o.z), near = lit && dist <= DOOR.glow;
      let open = S.flags && S.flags[d.flag] === true;
      if (d.shown !== has) { d.shown = d.v.g.visible = has; g._sceneDirty = true; }
      o._col.active = has;   // (every step: a rehash of the colliders switches them all on)
      if (dist > DOOR.again) d.hummed = false;
      if (near && !d.hummed && !open && g.playing) { d.hummed = true; sfx('cairnHum', { x: o.x, y: o.y + 0.6, z: o.z }); }
      if (!open && !d.sliding && lit && dist <= DOOR.open && g.playing) { d.sliding = true; sfx('door_open', { x: o.x, y: o.y + 0.6, z: o.z }); g.fx.dust(o.x + Math.sin(o.rot) * 0.3, o.y, o.z + Math.cos(o.rot) * 0.3, 6, 0x8a5a3c); }
      if (d.sliding) {
        d.k = Math.min(1, d.k + dt / DOOR.t);
        if (d.k === 1) {
          d.sliding = false; open = true;
          (S.flags = S.flags || {})[d.flag] = true;
          for (let i = 0; i < (g.calmFx() ? 3 : 10); i++) g.fx.sparkle(o.x + (Math.random() - 0.5) * 0.8, o.y + 0.2 + Math.random() * 0.8, o.z + (Math.random() - 0.5) * 0.8, 0xffd98a, 1, 0.3);
          g.save(true);
        }
      } else d.k = open ? 1 : 0;
      o._use.off = !has || open || d.sliding;
      // while it glows, a soft light round it that breathes
      if (near && !open && (d.haloT = (d.haloT || 0) - dt) <= 0) { d.haloT = 0.6; const q = g.fx.glow(o.x + Math.sin(o.rot) * 0.12, o.y + HOLLOW_DOOR.spiral[0], o.z + Math.cos(o.rot) * 0.12, 0xffcf7a, 1.5, 1.4); if (q) { q.fadeIn = 0.5; q.a = 0.16; } }
      d.near = near;
    }
  },
  afterCamera(alpha, dt) {
    const g = this.game, o = this.prize, q = this.shine;
    q.visible = !!(o && g.S && g.world === this.W && g.state === 'play' && !solvedHollow(g.S, this.W.realm));
    if (q.visible) {
      const e = g.camera.position, up = o.kind === 'petal' ? 0.5 : 0.25, dx = e.x - o.x, dy = e.y - o.y - up, dz = e.z - o.z, k = Math.min(0.35, 0.3 * len2(dx, dz)) / Math.max(0.01, Math.hypot(dx, dy, dz));
      q.position.set(o.x + dx * k, o.y + up + dy * k, o.z + dz * k);   // (a little toward the eye: it lights the prize, too, where the fog has all but put it out)
      q.quaternion.copy(g.camera.quaternion);
      q.scale.setScalar(SHINE.size * (1 + (g.calmFx() ? 0 : SHINE.breath * 0.5) * Math.sin((g.time / SHINE.t) * Math.PI * 2)));
      q.material.color.setHex(SHINE[o.kind]);
      q.updateMatrixWorld();
    }
    for (const d of this.doors) {
      if (!d.shown) continue;
      d.glow = damp(d.glow, d.near || d.sliding ? 1 : 0, 6, dt);
      const gold = solvedHollow(g.S, d.realm) ? 1 : 0;
      d.v.front(DOOR.lit[0] + (DOOR.lit[1] - DOOR.lit[0]) * d.glow, d.glow);
      if (d.gold !== gold) { d.gold = gold; d.v.back(DOOR.back[gold], gold); }
      const hid = this.inWay(d) ? 1 : 0;
      if (d.hid !== hid) { d.hid = d.hid < 0 || Math.abs(hid - d.hid) < 0.02 ? hid : damp(d.hid, hid, HIDE.rate, dt); d.v.hide(d.hid); }
      if (d.posed === d.k) continue;
      d.posed = d.k;
      const k = d.k * d.k * (3 - 2 * d.k);
      d.v.panel.position.y = -HOLLOW_DOOR.sink * k;
      d.v.panel.visible = d.k < 1;
    }
  },

  /** does door d stand between the third-person camera and Pip? */
  inWay(d) {
    const g = this.game, c = g.camera.position, p = g.player.pos;
    if (!g.view.bodyOut || len2(c.x - d.o.x, c.z - d.o.z) > HIDE.near) return false;
    _probe.ignore = (q) => q !== d.o._col;
    return this.W.probeSegment(p.x, p.y + 0.6, p.z, c.x, c.y, c.z, HIDE.r, _probe) < 1;
  },

  // ------------------------------------------------------------------ the prize
  prizeOf(W, e) {
    const key = `${W.realm}:p${e.id.split(/\D+/).pop()}`, o = { kind: e.kind, ent: e.id, key, x: e.x, y: e.y + PEDESTAL, z: e.z, r: REACH };
    o.take = () => (o.kind === 'petal' ? this.givePetal(o) : this.giveGems(o));
    if (o.kind === 'petal' && this.game.givePetal) {
      const L = W.pickups || (W.pickups = []);
      if (!L.some((q) => q.key === key)) L.push({ kind: 'petal', key, x: o.x, y: o.y - 0.1, z: o.z, r: REACH });
      o.theirs = true;
    }
    return o;
  },
  dropPrize() { if (this.live) this.live.remove(); this.live = null; },
  /** each step: the prize stands there until the Hollow is solved. (A petal that came another way, G.debug's say, solves it too) */
  offer() {
    const g = this.game, S = g.S, o = this.prize;
    if (solvedHollow(S, this.W.realm)) { this.dropPrize(); return; }
    if (o.kind === 'petal' && has(S, 'petal', o.key)) { this.solve(); g.save(true); return; }
    if (o.theirs || (this.live && this.live.alive)) return;
    this.live = new Prize(g, o);
    g.pickups.push(this.live);
  },
  /** S.collect.hollow has it; the save lets go of the puzzle, which rests as it is → was it new? */
  solve() {
    const S = this.game.S, id = this.W.realm;
    if (!S || solvedHollow(S, id)) return false;
    this.game.settleHollow();   // (first: from then on js/dungeon-puzzle.js dstate answers with what it rests in)
    return mark(S, 'hollow', id);
  },
  givePetal(o) {
    const g = this.game, S = g.S;
    if (g.givePetal) return g.givePetal(o.key);
    // ---- until S-072 is joined: its box and its count, but no ring and no heart
    if (!mark(S, 'petal', o.key)) return null;
    const n = ((count(S, 'petal') - 1) % 6) + 1;
    sfx('fanfare');
    g.itemGet(heartBuilt(), 'heart', [text('ui.hollow.petal')], () => g.ui.feed.push(text('ui.hollow.petal.count', { n }), { kind: 'gain' }));
    g.events.emit(EV.COLLECT, { kind: 'petal', key: o.key });
    g.save(true);
    return { key: o.key, n };
  },
  giveGems(o) {
    const g = this.game, S = g.S;
    if (!this.solve()) return null;
    apply(S, ['gems:+' + GEMS]);
    sfx('chest');
    g.fx.burst(o.x, o.y + 0.4, o.z, 0xbff6ff, 14, 3);
    if (g.view.bodyOut) g.ui.floater(_v.set(o.x, o.y + 0.7, o.z), '+' + GEMS + ' gems!', '#bff6ff', 22); else g.ui.selfFloater('+' + GEMS + ' gems!', '#bff6ff', 22);
    g.events.emit(EV.COLLECT, { kind: 'gem', value: GEMS });   // the feed's "+60 gems" line and the gem sound
    g.ui.updateHud(S);
    g.save(true);
    return { gems: GEMS };
  },
  state() {
    const S = this.game.S, W = this.W, o = this.prize;
    return {
      doors: this.doors.map((d) => ({ id: d.o.id, shown: !!d.shown, open: !!(S && S.flags && S.flags[d.flag]), k: +d.k.toFixed(3), glow: +d.glow.toFixed(3), back: d.gold ? 'gold' : 'dull', solved: solvedHollow(S, d.realm) })),
      prize: o ? { kind: o.kind, key: o.key, x: o.x, y: o.y, z: o.z, waits: !!(S && !solvedHollow(S, W.realm)) } : null,
    };
  },
};
