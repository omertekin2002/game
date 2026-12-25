// Module acorns (S-086b; docs/roadmap/bible/systems.md#collectibles, ART BRIEF #brief-collect col_acorn_sleeping): the Sleeping Acorns of a land.
// A world lists them in W.acorns, filled by its finds pass (js/realms/isle-finds.js): { id: '<land>:a<n>' (its key in S.collect.acorn), x, y, z, rot, bed? }.
//  - Drawn here: the acorn itself, eyes shut, breathing (ACORN.breath of its height every ACORN.breathT s). What it lies in stands with the land's finds (js/scatter.js buildFinds).
//  - Heard and seen: while Pip is within ACORN.r m, a soft snore every ACORN.every s, and with each one a golden "z" of cloud (card_fx_zpuff) that swells out of it and
//    drifts up. With Motion comfort the z does not sway.
//  - No prompt: only the Sunglass wakes one (S-161a: S.collect.acorn[id]). One that is awake is not here any more.
//  - G.debug.acorns(): [{ id, awake, near, snores, z }] (z: is its puff in the air).
import * as THREE from 'three';
import { sfx } from './core.js';
import { Assets } from './assets.js';
import { has } from './content/collect.js';
import { acornModel } from './props-finds.js';
import { toonMat, sharedOutline, meshWithOutline } from './toon.js';
import { clamp, lerp, smoothstep } from './util.js';

/** r: the snore's reach (m), every: seconds from one to the next, first: from Pip's coming to the first; z: how long a puff lives (s), from and to what height (m) and size (m); far:
 *  how far off an acorn is drawn (m) */
export const ACORN = { r: 10, every: 4, first: 0.6, breath: 0.04, breathT: 3, z: { life: 3.2, y: [0.3, 1.0], size: [0.1, 0.3] }, far: 45 };
const GOLD = 0xffe3a0, LOUD = 6;

/** how loud a snore is played d m away: about as soft at the edge of its reach as close by (js/audio.js place() lets a sound fall off beyond 2.5 m), and over the land's own murmur:
 *  as written it lies 28 dB under Duskwick's surf, where nobody would hear it (measured with G.audio.render); played so, 12 dB */
export const snoreVol = (d) => LOUD * clamp(d / 2.5, 1, 4) * lerp(1, 0.6, clamp(d / ACORN.r, 0, 1));

let drawn = null;
/** the painted z, else a drawn one: soft cream with a lilac edge */
const zTex = () => Assets.tex('card_fx_zpuff', { make() {
  if (drawn) return drawn;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const x = cv.getContext('2d');
  x.lineCap = x.lineJoin = 'round';
  for (const [w, c] of [[34, 'rgba(201,182,236,0.9)'], [25, '#fff4dc']]) { x.lineWidth = w; x.strokeStyle = c; x.beginPath(); x.moveTo(34, 32); x.lineTo(92, 32); x.lineTo(36, 96); x.lineTo(96, 96); x.stroke(); }
  drawn = new THREE.CanvasTexture(cv); drawn.colorSpace = THREE.SRGBColorSpace;
  return drawn;
} });

const puffMat = () => new THREE.MeshBasicMaterial({ map: zTex(), color: GOLD, transparent: true, depthWrite: false, fog: true, toneMapped: false });

export default {
  name: 'acorns',
  attach(game) {
    this.game = game;
    this.items = []; this.t = 0; this.quad = new THREE.PlaneGeometry(1, 1);
    this.root = new THREE.Group(); this.root.name = 'acorns'; this.root.userData.cull = { dist: Infinity };
    this.mat = toonMat({ glow: true, glowBase: 0.12, rim: 0.6 });   // (the letters' own program)
    game.scene.add(this.root);
    Assets.onTex((k) => { if (k === 'card_fx_zpuff') for (const it of this.items) it.puff.material.map = zTex(); });
    if (game.registerDebug) game.registerDebug('acorns', () => this.items.map((it) => ({ id: it.o.id, awake: it.awake, near: it.near, snores: it.snores, z: it.puff.visible })));
    this.onWorld(game.world);
  },
  onWorld(W) {
    for (const it of this.items) { this.root.remove(it.g, it.puff); it.puff.material.dispose(); }
    this.items = [];
    for (const o of (W && W.acorns) || []) {
      const g = meshWithOutline(acornModel(), this.mat, sharedOutline('prop'), { cast: true });
      g.name = 'acorn ' + o.id; g.position.set(o.x, o.y, o.z); g.rotation.y = o.rot || 0;
      g.userData.cull = { dist: ACORN.far, fade: 6 };
      for (const c of g.children) c.userData.cull = { dist: Infinity };
      const puff = new THREE.Mesh(this.quad, puffMat());
      puff.name = 'zpuff'; puff.visible = false; puff.renderOrder = 4; puff.raycast = () => {};
      puff.userData.cull = { dist: Infinity }; puff.userData.warm = true;
      this.root.add(g, puff);
      this.items.push({ o, g, puff, near: false, wait: 0, z: Infinity, side: 1, snores: 0, awake: false });
    }
    this.sync();
  },
  warmRoots() { return this.items.length ? [this.root] : []; },
  standIns(L) { return L.acorns.length ? [(put, own) => { put(new THREE.Mesh(this.quad, own(puffMat()))); acornModel(); }] : []; },
  onSession() { for (const it of this.items) { it.near = false; it.z = Infinity; it.snores = 0; } this.sync(); },
  onTitle() { this.onSession(); },
  sync() { const S = this.game.S; for (const it of this.items) it.awake = !!S && has(S, 'acorn', it.o.id); },

  /** the snores, in the world's time */
  afterStep(dt) {
    const g = this.game;
    if (!g.S || !this.items.length) return;
    this.t += dt;
    this.sync();
    const p = g.player.pos;
    for (const it of this.items) {
      it.z += dt;
      const o = it.o, d = Math.hypot(o.x - p.x, o.z - p.z, o.y - p.y);
      if (d > ACORN.r || it.awake) { it.near = false; continue; }
      if (!it.near) { it.near = true; it.wait = ACORN.first; }
      if (!g.playing || (it.wait -= dt) > 0) continue;
      it.wait = ACORN.every; it.z = 0; it.side = -it.side; it.snores++;
      sfx('snore', { x: o.x, y: o.y + 0.2, z: o.z, vol: snoreVol(d) });
    }
  },
  /** it breathes; its z swells, rises and thins away, turned to the eye */
  afterCamera() {
    const g = this.game, Z = ACORN.z, cam = g.camera, calm = g.calmFx();
    for (const it of this.items) {
      if (it.awake) { it.g.visible = false; it.puff.visible = false; continue; }
      const o = it.o, b = ACORN.breath * Math.sin((this.t / ACORN.breathT) * Math.PI * 2 + o.x);
      it.g.visible = true;
      it.g.scale.set(1 - b * 0.5, 1 + b, 1 - b * 0.5);
      const k = it.z / Z.life, on = k < 1;
      it.puff.visible = on;
      if (!on) continue;
      const a = Math.atan2(cam.position.x - o.x, cam.position.z - o.z), side = it.side * (0.06 + 0.16 * k + (calm ? 0 : 0.05 * Math.sin(k * 9)));
      it.puff.position.set(o.x + Math.cos(a) * side, o.y + lerp(Z.y[0], Z.y[1], 1 - (1 - k) * (1 - k)), o.z - Math.sin(a) * side);
      it.puff.quaternion.copy(cam.quaternion);
      it.puff.scale.setScalar(lerp(Z.size[0], Z.size[1], Math.sqrt(k)));
      it.puff.material.opacity = 0.95 * smoothstep(0, 0.15, k) * (1 - smoothstep(0.55, 1, k));
    }
  },
};
