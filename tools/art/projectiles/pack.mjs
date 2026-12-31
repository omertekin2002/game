import { readFile } from 'node:fs/promises';
import { Document, NodeIO } from '@gltf-transform/core';
import { packKits } from '../../pack-kit.mjs';

const [input, raw] = process.argv.slice(2);
const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene();
doc.getRoot().setDefaultScene(scene);
const parts = JSON.parse(await readFile(input, 'utf8'));
for (const [name, { vertices, faces }] of Object.entries(parts)) {
  const primitive = doc.createPrimitive();
  for (const [key, type, offset, count] of [
    ['POSITION', 'VEC3', 0, 3], ['NORMAL', 'VEC3', 3, 3], ['COLOR_0', 'VEC3', 6, 3],
    ['_GLOW', 'SCALAR', 9, 1], ['_INK', 'SCALAR', 10, 1],
  ]) {
    const data = vertices.flatMap(v => v.slice(offset, offset + count));
    primitive.setAttribute(key, doc.createAccessor().setType(type).setBuffer(buffer).setArray(new Float32Array(data)));
  }
  primitive.setIndices(doc.createAccessor().setType('SCALAR').setBuffer(buffer).setArray(new Uint16Array(faces.flat())));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)));
}
await new NodeIO().write(raw, doc);
await packKits(raw, { kit_projectiles: Object.keys(parts) });
