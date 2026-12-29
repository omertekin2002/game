import { readFile } from 'node:fs/promises';
import { Document, NodeIO } from '@gltf-transform/core';
import { packKits } from '../../pack-kit.mjs';

const file = process.argv[2], values = JSON.parse(await readFile(file, 'utf8'));
const doc = new Document(), buffer = doc.createBuffer(), prim = doc.createPrimitive();
const accessor = (type, array) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(array);
for (const key of ['POSITION', 'NORMAL', 'COLOR_0', '_GLOW', '_INK']) {
  prim.setAttribute(key, accessor(key.startsWith('_') ? 'SCALAR' : 'VEC3', new Float32Array(values[key])));
}
prim.setIndices(accessor('SCALAR', new Uint16Array(values.indices)));
doc.createScene().addChild(doc.createNode('hibiscus').setMesh(doc.createMesh('hibiscus').addPrimitive(prim)));
await new NodeIO().write(file + '.glb', doc);
await packKits(file + '.glb', { '../realms/duskwick/kit_foliage': ['hibiscus'] });
