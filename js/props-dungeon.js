// The dungeons' own pieces (docs/roadmap/bible/dungeons.md#entities), added to the interior kit as js/props-interior-home.js adds a
// house's. Code-built, each with a commented `models` slot (int_<name>) in assets/manifest.js:
//   bridge_root, bridge_stub   a hidden bridge: a 2 m tile of root planks along its +z (the tiles of a run join up), and the two
//                 root ends that wait on each bank from the start, +z over the pit: something grows here
import * as THREE from 'three';
import { addPieces, parts, mix, KIT } from './props-interior.js';

const R = { bark: 0x5a3d2b, light: 0x8a5a3c, vein: 0xf29a2e };   // (vein: glowing it shows as #ffcf7a)
const plain = { outline: false };

/** a root through `pts`, from radius r0 to r1 */
function limb(b, pts, r0, r1, color, o = {}) {
  const path = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), tseg = o.tseg || 6, rs = o.rs || 5;
  const g = new THREE.TubeGeometry(path, tseg, 1, rs, false), pos = g.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i <= tseg; i++) {
    path.getPointAt(i / tseg, c);
    const r = r0 + (r1 - r0) * (i / tseg);
    for (let k = 0; k <= rs; k++) {
      const v = i * (rs + 1) + k;
      pos.setXYZ(v, c.x + (pos.getX(v) - c.x) * r, c.y + (pos.getY(v) - c.y) * r, c.z + (pos.getZ(v) - c.z) * r);
    }
  }
  b.add(g, color, o);
}

function bridgeRoot() {
  const o = parts(), b = o.prop;
  for (let i = 0; i < 4; i++) b.box(1.56 - (i % 2) * 0.1, 0.1, 0.44, i % 2 ? R.light : mix(R.light, R.bark, 0.45), { y: -0.03, z: -0.75 + i * 0.5, ry: (i % 2 ? 1 : -1) * 0.03 });
  for (const s of [-1, 1]) {
    limb(b, [[s * 0.82, 0.02, -1], [s * 0.88, 0.05, -0.35], [s * 0.78, 0.04, 0.35], [s * 0.82, 0.02, 1]], 0.12, 0.12, R.bark, { tseg: 5 });
    limb(b, [[s * 0.82, 0.13, -1], [s * 0.88, 0.16, -0.35], [s * 0.78, 0.15, 0.35], [s * 0.82, 0.13, 1]], 0.035, 0.035, R.vein, { tseg: 5, rs: 3, glow: 0.3, ...plain });   // the light that raised it
  }
  return o;
}
function bridgeStub() {
  const o = parts(), b = o.prop;
  for (const s of [-1, 1]) {
    limb(b, [[s * 0.95, -0.08, -0.7], [s * 0.86, 0.08, -0.25], [s * 0.82, 0.06, 0.12], [s * 0.74, 0.26, 0.42], [s * 0.6, 0.3, 0.3]], 0.13, 0.05, R.bark, { tseg: 6 });
    b.ico(0.09, KIT.lit, { x: s * 0.6, y: 0.32, z: 0.28, glow: 0.4, ...plain });   // a bud at its curled end
  }
  return o;
}

export const DUNGEON_PIECES = {
  bridge_root: { size: [2, 0.3, 2], tris: 220, occ: false, build: bridgeRoot },
  bridge_stub: { size: [2.2, 0.6, 1.2], tris: 170, occ: false, build: bridgeStub },
};
addPieces(DUNGEON_PIECES);
