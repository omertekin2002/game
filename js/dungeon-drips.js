// The drips of a dungeon (S-062; docs/roadmap/bible/dungeons.md#d1, `dress.drips`): near the middle of every room, out of Pip's way, a
// drop forms under the roof every 2 to 4 s, falls, and leaves a small gold ring on the floor. Only a look: the sound is the ambience's.
// The art is the strip `fx_drip` (a realm's bundle), or the same eight frames drawn as white dots: five of a drop that sinks
// down the frame and grows longer, three of the ring. A frame is a card (DRIP.drop, DRIP.ring m high) whose bottom edge lies on the
// floor at the end; while the drop falls the card is placed so that the painted drop is where the real one would be (dripAt).
// js/dungeon-mod.js makes, updates and frees it. Its cards are instanced meshes under a kit card's material settings, so
// they draw with the program of the torch flames.
import * as THREE from 'three';
import { Assets } from './assets.js';
import { toonMat } from './toon.js';
import { DOOR, FLOOR, TILE, WALL } from './realms/dungeon-compile.js';

export const DRIP = { frames: 8, fps: 12, every: [2, 4], drop: 0.42, ring: 0.62, g: 9,
  /** how high the drop's middle is in each of its frames (0 the frame's bottom, 1 its top): measured in the strip */
  up: [0.844, 0.68, 0.516, 0.359, 0.242] };

/** how long a drop is about, falling h m and its ring (s) */
export const dripFor = (h) => Math.sqrt((2 * h) / DRIP.g) + (DRIP.frames - DRIP.up.length) / DRIP.fps;
/** t s after a drop let go h m over the floor → { frame, y } (y: the card's bottom edge over the floor, m), or null when it is over */
export function dripAt(t, h) {
  const T = Math.sqrt((2 * h) / DRIP.g);
  if (t < 0) return null;
  if (t < T) {
    const frame = Math.min(DRIP.up.length - 1, Math.floor((t / T) * DRIP.up.length));
    return { frame, y: Math.max(0, h - (DRIP.g * t * t) / 2 - DRIP.up[frame] * DRIP.drop) };
  }
  // the splash's three frames in three frames' time, the last ring the shortest
  const k = (t - T) * DRIP.fps, frame = DRIP.up.length + (k < 1.2 ? 0 : k < 2.4 ? 1 : k < 3 ? 2 : 3);
  return frame < DRIP.frames ? { frame, y: 0 } : null;
}

/** where each room of dungeon World W drips: over the plain floor nearest its middle, no prop, door or pit under it, nor beside anything
 *  Pip stands before (a chest, a crystal, a block), nor in the way straight on from a door, as far as the room has such a tile
 *  → [{ room, x, z, y, h }] (y: the floor there; h: the fall, from under the drawn roof) */
export function dripSpots(W) {
  const c = W.dungeon, T = c.tiles, E = Object.values(c.ents), taken = new Set(E.map((e) => e.t)), out = [];
  const col = (t) => t % T.w, row = (t) => Math.floor(t / T.w), things = E.filter((e) => !'teM@'.includes(e.glyph) && T.cls[e.t] !== DOOR);
  for (const R of c.rooms) {
    const doors = E.filter((e) => T.cls[e.t] === DOOR && [e.t - T.w, e.t + T.w, e.t - 1, e.t + 1].some((u) => c.rooms[T.room[u]] === R));
    let best = -1, bd = Infinity;
    for (const t of R.cells) {
      if (T.cls[t] !== FLOOR || taken.has(t) || [t - T.w, t + T.w, t - 1, t + 1].some((u) => T.cls[u] === WALL)) continue;
      const near = things.some((e) => Math.abs(col(e.t) - col(t)) <= 1 && Math.abs(row(e.t) - row(t)) <= 1), ways = doors.filter((e) => col(e.t) === col(t) || row(e.t) === row(t)).length;
      const x = col(t) * TILE + 1 - W.half, z = row(t) * TILE + 1 - W.half, d = (x - R.centre.x) ** 2 + (z - R.centre.z) ** 2 + (near ? 1e6 : 0) + ways * 1e4 - 1e-3 * Math.min(...doors.map((e) => Math.hypot(col(e.t) - col(t), row(e.t) - row(t))), 20);   // (of two as near, the one farther from the doors)
      if (d < bd - 1e-9) { bd = d; best = t; }
    }
    if (best >= 0) out.push({ room: R.id, x: (best % T.w) * TILE + 1 - W.half, z: Math.floor(best / T.w) * TILE + 1 - W.half, y: T.y[best], h: 4.6 });
  }
  return out;
}

/** the F-canvas strip: a white dot where each frame's drop is, then its ring */
function dripStrip() {
  const n = 64, cv = document.createElement('canvas');
  cv.width = n * DRIP.frames; cv.height = n;
  const x = cv.getContext('2d');
  x.fillStyle = x.strokeStyle = '#ffffff'; x.lineWidth = 2.5;
  for (let f = 0; f < DRIP.frames; f++) {
    x.beginPath();
    if (f < DRIP.up.length) { x.ellipse(f * n + n / 2, n * (1 - DRIP.up[f]), 4.5, 5.5 + f * 1.2, 0, 0, Math.PI * 2); x.fill(); continue; }
    const r = 8 + (f - DRIP.up.length) * 6;
    x.ellipse(f * n + n / 2, n * 0.86, r, r * 0.35, 0, 0, Math.PI * 2); x.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Color(0xffffff);

export class Drips {
  constructor(W) {
    const art = Assets.billboards.fx_drip;
    this.map = art ? art.clone() : dripStrip();
    if (art) this.map.needsUpdate = true;
    this.painted = !!art;
    this.mat = toonMat({ map: this.map, vc: false, glow: true, glowBase: 0.45, side: THREE.DoubleSide, rim: 0 });
    this.mat.alphaTest = 0.4;
    this.mat.userData.card = true;
    this.mat.name = 'int_drip';
    this.frames = Array.from({ length: DRIP.frames }, (_, f) => {
      const m = f < DRIP.up.length ? DRIP.drop : DRIP.ring, g = new THREE.PlaneGeometry(m, m).toNonIndexed(), uv = g.attributes.uv, n = g.attributes.position.count;
      g.translate(0, m / 2, 0);
      for (let i = 0; i < uv.count; i++) uv.setX(i, (f + uv.getX(i)) / DRIP.frames);
      g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
      return g;
    });
    this.root = new THREE.Group();
    this.root.name = 'drips';
    this.seed = 1;
    // one card a room, drawn only while its drop is about; the first ones start at different moments
    this.spots = dripSpots(W).map((s, i) => {
      const mesh = new THREE.InstancedMesh(this.frames[0], this.mat, 1);
      mesh.setColorAt(0, _c);
      mesh.setMatrixAt(0, _m.makeTranslation(s.x, s.y, s.z));
      mesh.name = 'int_drip';
      mesh.frustumCulled = false;         // (its place is in the instance matrix)
      mesh.visible = false;
      mesh.userData.warm = true;          // drawn once by the swap's warm-up although hidden
      mesh.userData.cull = { dist: Infinity };
      this.root.add(mesh);
      return { ...s, mesh, t: -0.6 - 0.7 * (i % 4), drops: 0 };
    });
  }
  /** the wait before the next drop, falling h m (s): `every` is from one drop to the next */
  wait(h) {
    this.seed = (this.seed * 16807) % 2147483647;
    return DRIP.every[0] + (DRIP.every[1] - DRIP.every[0]) * (this.seed / 2147483647) - dripFor(h);
  }
  /** each step: Pip's room drips (nothing closes a room above its walls: another room's drops would fall behind them), the card
   *  turned to the eye */
  update(dt, room, eye) {
    for (const s of this.spots) {
      s.t += dt;
      const near = s.room === room, a = near ? dripAt(s.t, s.h) : null;
      if (!a && s.t >= 0) { s.t = -this.wait(s.h); s.drops += near ? 1 : 0; }
      s.mesh.visible = !!a;
      if (!a) continue;
      s.mesh.geometry = this.frames[a.frame];
      _q.setFromAxisAngle(_up, Math.atan2(eye.x - s.x, eye.z - s.z));
      s.mesh.setMatrixAt(0, _m.compose(_p.set(s.x, s.y + 0.01 + a.y, s.z), _q, _s));
      s.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  info() { return { painted: this.painted, rooms: this.spots.map((s) => s.room), showing: this.spots.filter((s) => s.mesh.visible).length, drops: this.spots.reduce((n, s) => n + s.drops, 0) }; }
  dispose() {
    if (this.root.parent) this.root.parent.remove(this.root);
    for (const s of this.spots) s.mesh.dispose();
    for (const g of this.frames) g.dispose();
    this.mat.dispose();
    this.map.dispose();
  }
}
