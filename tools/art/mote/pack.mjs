import { readFile } from 'node:fs/promises';
import { Document, NodeIO } from '@gltf-transform/core';
import { packKits } from '../../pack-kit.mjs';

const dir = process.argv[2];
const data = JSON.parse(await readFile(dir + '/parts.json', 'utf8'));
const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene();
doc.getRoot().setDefaultScene(scene);
for (const [name, { verts, indices }] of Object.entries(data)) {
  const p = doc.createPrimitive();
  for (const [key, start, n] of [['POSITION', 0, 3], ['NORMAL', 3, 3], ['COLOR_0', 6, 3], ['_INK', 9, 1], ['_GLOW', 10, 1]]) {
    const array = new Float32Array(verts.flatMap((v) => v.slice(start, start + n)));
    p.setAttribute(key, doc.createAccessor().setBuffer(buffer).setType(n === 3 ? 'VEC3' : 'SCALAR').setArray(array));
  }
  p.setIndices(doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(new Uint16Array(indices)));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
}
const input = dir + '/source.glb';
await new NodeIO().write(input, doc);
await packKits(input, { kit_mote: Object.keys(data) });
