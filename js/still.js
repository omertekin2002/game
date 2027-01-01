// S-087: somebody far from the camera in one piece. A villager or a finch is up to seven parts, each with an ink line of its own: fourteen draw calls for a figure of forty pixels.
// Past TUNE.actors.still he is his `still`: the parts as they stand at rest, one shape a material and one ink line, which turns, sways and hops as he does (his arms and his look wait until he is near).
// The shapes are made once a session; the materials are his own, so what tints or lights him does it here too.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { actors as TA } from './tune.js';

const shapes = new Map();   // key → per material, in the order the rig has them, its shape
const sameKind = (a, b) => !!a.index === !!b.index && Object.keys(a.attributes).sort().join() === Object.keys(b.attributes).sort().join();

/** the still of the rig `root` as it stands now, hidden, beside it in its parent; `key`: whose shape it is (the same rig for the same key). null where it would save nothing (a model of one mesh)
 *  or cannot be made (skins, parts that differ in what their vertices carry) */
export function stillOf(root, key, paint) {
  const by = new Map(), space = new THREE.Matrix4(), to = new THREE.Matrix4();
  let n = 0, fits = true;
  root.parent.updateWorldMatrix(true, true);
  space.copy(root.parent.matrixWorld).invert();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const l = by.get(o.material) || [];
    if (o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material) || (l[0] && !sameKind(l[0].geometry, o.geometry))) fits = false;
    l.push(o); by.set(o.material, l); n++;
  });
  if (!fits || n <= by.size) return null;
  // Keep painted newcomers at the same two distant draws as their code rigs.
  // Only the combined copy samples the white corner of the face map for the cloth.
  if (paint) {
    by.get(paint.face).push(...by.get(paint.cloth));
    by.delete(paint.cloth);
    key += ':paint';
  }
  if (!shapes.has(key)) shapes.set(key, [...by.values()].map((l) => mergeGeometries(l.map((o) => {
    const g = o.geometry.clone().applyMatrix4(to.multiplyMatrices(space, o.matrixWorld));
    if (paint && o.material === paint.cloth) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(2 * g.attributes.position.count).fill(0.055), 2));
    return g;
  }), false)));
  const still = new THREE.Group();
  [...by].forEach(([mat, l], i) => {
    const m = new THREE.Mesh(shapes.get(key)[i], mat);
    m.castShadow = l.some((o) => o.castShadow); m.receiveShadow = l.some((o) => o.receiveShadow); m.renderOrder = l[0].renderOrder; m.raycast = () => {};
    still.add(m);
  });
  still.name = 'still'; still.visible = false; still.userData.warm = true;   // (the warm-up draws it all the same: its shapes are with the GPU before he first goes far)
  root.parent.add(still);
  return still;
}

/** show `still` or its rig, for a camera whose distance squared is d2: the still past TUNE.actors.still[1] m, the rig again within [0]; `up` false: the rig (he is in a scene or a talk). → is it the still? */
export function stillFor(still, rig, d2, up = true) {
  const on = up && d2 > TA.still[still.visible ? 0 : 1] ** 2;
  still.visible = on; rig.visible = !on;
  return on;
}
