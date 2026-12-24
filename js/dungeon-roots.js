// Wenna's light along the roots of a dungeon (S-067; docs/roadmap/bible/story.md#ch7): the spark that comes down into the Lantern's bud and the
// gold that runs out along the root with the spiral. The roots themselves are pieces of the dressing (js/props-dungeon.js ROOTS, placed by the data's
// `dress.roots`); this draws the light on them: a short glowing tube over each, hidden until a scene lets it run (js/cutscenes.js fx.sparkDown,
// fx.rootGlow), its draw range a window that travels from the root's one end to the other. The veins' material, so no program of its own.
//   run(piece, s)  the light runs along that root in s seconds (null: every light out at once) → is there such a root here?
//   step(dt)       each fixed step
import * as THREE from 'three';
import { G } from './core.js';
import { GB } from './toon.js';
import { KIT } from './props-interior.js';
import { ROOTS } from './props-dungeon.js';
import { Ease } from './util.js';

const SEG = 48, RS = 5, GOLD = 0xffd98a;
const _p = new THREE.Vector3(), _c = new THREE.Vector3();

export class RootLights {
  /** roots: W.dungeon.dress.roots; mat: the veins' */
  constructor(scene, roots, mat) {
    this.scene = scene;
    this.list = roots.map((q) => {
      const R = ROOTS[q.piece], pts = R.pts.map(([x, y, z]) => new THREE.Vector3(q.x + x + R.over[0], q.y + y + R.over[1], q.z + z + R.over[2]));
      const mesh = new THREE.Mesh(new GB().tube(pts.map((p) => p.toArray()), R.light, KIT.crystalOn, { tseg: SEG, rs: RS, glow: 0.6, outline: false }).build().geo, mat);
      mesh.name = 'rootLight'; mesh.visible = false;
      mesh.userData.warm = true;                 // (drawn once by the swap's warm-up, as the veins are)
      mesh.userData.cull = { dist: Infinity };   // (built in world coordinates)
      scene.add(mesh);
      const g = mesh.geometry;
      return { piece: q.piece, R, mesh, path: new THREE.CatmullRomCurve3(pts), n: g.index ? g.index.count : g.attributes.position.count, t: 0, dur: 0, u: 0, next: 0, glow: null };
    });
  }
  get meshes() { return this.list.map((o) => o.mesh); }
  run(piece, s = 1.2) {
    let n = 0;
    for (const o of this.list) {
      if (piece === null) { o.dur = 0; o.mesh.visible = false; this.douse(o); } else if (o.piece === piece) { this.douse(o); o.t = o.u = o.next = 0; o.dur = s; n++; }
    }
    return n > 0;
  }
  step(dt) {
    for (const o of this.list) {
      if (!(o.dur > 0)) continue;
      const k = Math.min(1, (o.t += dt) / o.dur), head = Ease.inOutSine(k) * (1 + o.R.tail), tail = Math.max(0, head - o.R.tail), per = o.n / SEG;
      const a = Math.floor(tail * SEG), b = Math.min(SEG, Math.ceil(head * SEG));
      o.mesh.geometry.setDrawRange(a * per, Math.max(0, b - a) * per);
      o.mesh.visible = k < 1 && b > a;
      this.spark(o, Math.min(1, head), dt);
      if (k >= 1) { o.dur = 0; o.mesh.visible = false; }
    }
  }
  /** what runs ahead of it, u of the way along: one soft glow, moved (js/fx.js glow: one a frame would pile up to white), and sparkles where it has been; it ends
   *  with a small burst where the root does (`lands`), else it is gone into the dark */
  spark(o, u, dt) {
    const fx = G.fx, was = o.u;
    if (!fx || was >= 1) return;
    o.path.getPoint(u, _p); o.u = u;
    // (this side of the root, which would cut it in half: its sprite hangs upright and the root is thick)
    const cam = G.game && G.game.camera; if (cam && u < 1) _p.addScaledVector(_c.subVectors(cam.position, _p).normalize(), o.R.r[0] + o.R.head / 2);
    if (!o.glow) o.glow = fx.glow(_p.x, _p.y, _p.z, GOLD, o.R.head, o.dur * 2);
    else { o.glow.x = _p.x; o.glow.y = _p.y; o.glow.z = _p.z; }
    if ((o.next -= dt) <= 0) { o.next = 0.06; fx.sparkle(_p.x, _p.y, _p.z, GOLD, 1, 0.08); }
    if (u < 1) return;
    this.douse(o);
    if (o.R.lands) { fx.glow(_p.x, _p.y + 0.05, _p.z, GOLD, 1.3, 0.7); fx.sparkle(_p.x, _p.y + 0.1, _p.z, GOLD, 8, 0.35); }
  }
  douse(o) { if (o.glow) o.glow.life = 0; o.glow = null; }
  dispose() {
    for (const o of this.list) { this.douse(o); if (o.mesh.parent) o.mesh.parent.remove(o.mesh); o.mesh.geometry.dispose(); }
    this.list = [];
  }
}
