// tools/kit_mesh.mjs (S-094): a painted GLB made into the kind of mesh the prop slots read (js/props.js paintedPart). Run with `bun test`.
import { afterAll, expect, test } from 'bun:test';
import { Document, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { installLandModels, installPropModels, propModel } from '../js/props.js';
import { kitMesh } from '../tools/kit_mesh.mjs';

afterAll(() => installPropModels({}));

/** a box as a generator might leave it: 20 units wide, off its middle, under a node that is turned and scaled, its left half painted red and its right half amber */
async function painted() {
  const png = await sharp(Buffer.from([255, 0, 0, 242, 180, 90]), { raw: { width: 2, height: 1, channels: 3 } }).png().toBuffer();
  const doc = new Document(), buf = doc.createBuffer(), g = new THREE.BoxGeometry(20, 10, 10, 2, 1, 1).translate(5, 3, 0);
  // (each face in one colour: by the half its middle lies in)
  const q = g.toNonIndexed(), Q = q.attributes.position, U = new Float32Array(Q.count * 2);
  for (let t = 0; t < Q.count; t += 3) { const mid = (Q.getX(t) + Q.getX(t + 1) + Q.getX(t + 2)) / 3; for (let k = 0; k < 3; k++) U.set([mid < 5 ? 0.25 : 0.75, 0.5], (t + k) * 2); }
  const acc = (type, a) => doc.createAccessor().setType(type).setArray(new Float32Array(a)).setBuffer(buf);
  const mat = doc.createMaterial().setBaseColorTexture(doc.createTexture().setImage(new Uint8Array(png)).setMimeType('image/png'));
  const mesh = doc.createMesh('Object_1').addPrimitive(doc.createPrimitive().setAttribute('POSITION', acc('VEC3', Q.array)).setAttribute('NORMAL', acc('VEC3', q.attributes.normal.array)).setAttribute('TEXCOORD_0', acc('VEC2', U)).setMaterial(mat));
  doc.createScene().addChild(doc.createNode('Object_1').setMesh(mesh).setTranslation([1, 2, 3]).setRotation([0, Math.SQRT1_2, 0, Math.SQRT1_2]).setScale([0.1, 0.1, 0.1]));
  return doc;
}
const load = async (doc) => new GLTFLoader().parseAsync((await new NodeIO().writeBinary(doc)).slice().buffer, '');

test('a textured GLB becomes the slot\'s own mesh: in its box, painted, inked and glowing where it was asked to, and the game takes it', async () => {
  const box = [[-2, 2], [0.5, 2.5], [-1, 1]], r = await kitMesh(await painted(), 'kit_ruin_pillar', { box, yaw: -90, glow: [['#f2b45a', 0.6]] });
  expect(r.miss.map((v) => +v.toFixed(3) + 0)).toEqual([0, 0]);
  const gltf = await load(r.doc), code = propModel('kit_ruin_pillar').geo;
  installPropModels({ kit_ruin_pillar: gltf });
  const { geo, ol } = propModel('kit_ruin_pillar'), p = geo.attributes.position, c = geo.attributes.color, glow = geo.attributes.glow;
  expect(geo).not.toBe(code);
  expect(ol).not.toBeNull();
  geo.computeBoundingBox();
  expect([...geo.boundingBox.min.toArray(), ...geo.boundingBox.max.toArray()].map((v) => +v.toFixed(3) + 0)).toEqual([-2, 0.5, -1, 2, 2.5, 1]);
  const red = new THREE.Color(0xff0000), amber = new THREE.Color(0xf2b45a), seen = { red: 0, amber: 0 };
  for (let t = 0; t < p.count; t += 3) {
    const is = (p.getX(t) + p.getX(t + 1) + p.getX(t + 2)) / 3 < 0 ? 'red' : 'amber', want = is === 'red' ? red : amber;
    for (let k = t; k < t + 3; k++) { expect([c.getX(k), c.getY(k), c.getZ(k)].every((v, i) => Math.abs(v - want.toArray()[i]) < 0.01)).toBe(true); expect(glow.getX(k)).toBeCloseTo(is === 'red' ? 0 : 0.6, 5); }
    seen[is]++;
    // its faces look outward still
    const A = new THREE.Vector3().fromBufferAttribute(p, t), n = new THREE.Vector3().fromBufferAttribute(p, t + 1).sub(A).cross(new THREE.Vector3().fromBufferAttribute(p, t + 2).sub(A)), N = new THREE.Vector3().fromBufferAttribute(geo.attributes.normal, t);
    expect(n.normalize().dot(N)).toBeCloseTo(1, 3);
  }
  expect(seen).toEqual({ red: 10, amber: 10 });
});

test('a land\'s own slot takes one too; a model of other proportions keeps them, or is fitted; and a GLB as it comes is not read', async () => {
  const box = [[-1, 1], [0, 2], [-1, 1]];
  const r = await kitMesh(await painted(), 'duskwick_coconut_pile', { box, yaw: -90 });
  expect(r.miss.map((v) => +v.toFixed(3))).toEqual([2, 0]);   // (it is twice as wide as high)
  expect((await kitMesh(await painted(), 'duskwick_coconut_pile', { box, yaw: -90, stretch: true })).miss.map((v) => +v.toFixed(3) + 0)).toEqual([0, 0]);
  const raw = await load(await painted()), code = propModel('duskwick_coconut_pile').geo;
  raw.scene.traverse((o) => { if (o.isMesh) o.name = 'duskwick_coconut_pile'; });
  installLandModels({ duskwick_coconut_pile: raw }, 'duskwick');
  expect(propModel('duskwick_coconut_pile').geo.attributes.position.count).toBe(code.attributes.position.count);
  installPropModels({});   // (a slot stays as first installed for the session)
  installLandModels({ duskwick_coconut_pile: await load(r.doc) }, 'duskwick');
  expect(propModel('duskwick_coconut_pile').geo.attributes.position.count).toBe(60);
  await expect(kitMesh(await painted(), 'kit_bench', {})).rejects.toThrow('--box');
});
