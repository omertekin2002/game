// The deep water of a dungeon (S-077; docs/roadmap/bible/dungeons.md#legend): what lies over its `~` tiles, and under a hidden bridge's that is in the
// water, POND.level m under each one's own floor. One mesh for all of it: a soft painted drift of light that moves over the palette's `water` colour, and rings
// where something drops in (ring) or stirs by itself now and then. Only a look: what falls in is js/dungeon-mod.js's.
import * as THREE from 'three';
import { toonMat } from './toon.js';
import { CELL_DEEP, CELL_BRIDGE, TILE } from './realms/dungeon-compile.js';
import { hexOf } from './realms/palettes.js';

/** how far under the floor it lies (m), its drift (repeats a second, each way), its light in the dark, the rings (how many at once, how long one is about, s) */
export const POND = { level: 0.3, drift: [0.012, 0.007], glow: 0.16, rings: 5, ringT: 1.4, stir: [2.5, 6] };
const BLUE = '#3fa79a';

/** two layers of soft light lines on white: the tile repeats */
function ripples() {
  const n = 256, cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const x = cv.getContext('2d');
  x.fillStyle = '#c4ccd0'; x.fillRect(0, 0, n, n);
  x.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const s = Math.sin(i * 91.7) * 4375.3, u = (s - Math.floor(s)) * n, q = Math.sin(i * 47.1) * 9151.7, v = (q - Math.floor(q)) * n, l = 26 + (i % 5) * 13;
    x.strokeStyle = i % 3 ? 'rgba(255,255,255,0.6)' : 'rgba(90,125,150,0.4)'; x.lineWidth = 3 + (i % 4);
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { x.beginPath(); x.ellipse(u + dx, v + dy, l, l * 0.32, 0.15 * (i % 3), Math.PI * 0.1, Math.PI * (0.65 + (i % 3) * 0.12)); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

/** the water's surface over `tiles` ({ x, z, y: their floor's height }): a square 2 m wide on each, at that tile's own height */
export function pondGeometry(tiles) {
  const pos = [], uv = [], idx = [], glow = [];
  for (const q of tiles) {
    const i = pos.length / 3, y = q.y - POND.level;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(q.x + a, y, q.z + b); uv.push((q.x + a) / 5, (q.z + b) / 5); glow.push(1); }
    idx.push(i, i + 2, i + 1, i, i + 3, i + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}
/** the height of the water at (x, z): of the tile there, else of the nearest */
export function pondLevel(tiles, x, z) {
  let best = tiles[0], d = Infinity;
  for (const q of tiles) { const e = Math.max(Math.abs(q.x - x), Math.abs(q.z - z)); if (e < d) { d = e; best = q; } }
  return best.y - POND.level;
}

export class Pond {
  /** the water of dungeon World W, or null when it has none */
  static of(W) {
    const C = W.dungeon.cells, T = W.dungeon.tiles, wet = new Set();
    for (let k = 0; k < C.kind.length; k++) if (C.kind[k] === CELL_DEEP) wet.add(C.tile[k]);
    for (const e of Object.values(W.dungeon.ents)) if (e.kind === 'bridge' && e.water) for (const t of e.tiles) wet.add(t);
    return wet.size ? new Pond(W, [...wet].map((t) => ({ x: (t % T.w) * TILE + 1 - W.half, z: Math.floor(t / T.w) * TILE + 1 - W.half, y: W.rimY((t % T.w) * TILE + 1 - W.half, Math.floor(t / T.w) * TILE + 1 - W.half) }))) : null;
  }
  constructor(W, tiles) {
    this.tiles = tiles; this.t = 0; this.next = 1;
    const geo = pondGeometry(tiles);
    const data = (W.data && W.data.palette) || {};
    this.map = ripples();
    this.mat = toonMat({ map: this.map, color: hexOf(data.water || BLUE), vc: false, glow: true, glowBase: POND.glow, rim: 0, nearFade: false });
    this.root = new THREE.Group();
    this.root.name = 'dungeon water';
    const m = new THREE.Mesh(geo, this.mat);
    m.receiveShadow = true;
    const ring = new THREE.RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2);
    this.rings = Array.from({ length: POND.rings }, () => {
      const r = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0, depthWrite: false, fog: false }));
      r.visible = false; r.userData.t = 9; r.userData.size = 1;
      return r;
    });
    this.root.add(m, ...this.rings);
    this.root.traverse((o) => { o.userData.cull = { dist: Infinity }; o.userData.warm = true; o.raycast = () => {}; });
    this.geos = [geo, ring];
  }
  /** a ring opens at (x, z), `size` m at its widest */
  ring(x, z, size = 0.7) {
    const r = this.rings.reduce((a, b) => (b.userData.t > a.userData.t ? b : a));
    r.position.set(x, pondLevel(this.tiles, x, z) + 0.012, z); r.userData.t = 0; r.userData.size = size;
  }
  /** each step; a stir now and then, near Pip or not */
  update(dt, g) {
    this.t += dt;
    this.map.offset.set(this.t * POND.drift[0], this.t * POND.drift[1] + Math.sin(this.t * 0.35) * 0.012);
    if ((this.next -= dt) <= 0) {
      this.next = POND.stir[0] + Math.random() * (POND.stir[1] - POND.stir[0]);
      const q = this.tiles[Math.floor(Math.random() * this.tiles.length)];
      if (!(g && g.world && g.world.cellKind(q.x, q.z) === CELL_BRIDGE)) this.ring(q.x + Math.random() - 0.5, q.z + Math.random() - 0.5, 0.5);
    }
    for (const r of this.rings) {
      const k = (r.userData.t += dt) / POND.ringT;
      r.visible = k < 1;
      if (!r.visible) continue;
      r.scale.setScalar(r.userData.size * (0.15 + 0.85 * (1 - (1 - k) ** 2)));
      r.material.opacity = 0.5 * (1 - k);
    }
  }
  dispose() {
    this.root.removeFromParent();
    for (const g of this.geos) g.dispose();
    for (const r of this.rings) r.material.dispose();
    this.map.dispose(); this.mat.dispose();
  }
}
