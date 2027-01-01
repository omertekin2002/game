import { readFile } from 'node:fs/promises';
import { Document, NodeIO } from '@gltf-transform/core';
import { packKits } from '../../pack-kit.mjs';

const src = process.argv[2], doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene();
const meshes = JSON.parse(await readFile(src, 'utf8'));
for (const [name, { vertices, indices }] of Object.entries(meshes)) {
  const attr = (type, data) => doc.createAccessor().setType(type).setArray(data).setBuffer(buf);
  const p = doc.createPrimitive().setIndices(attr('SCALAR', new Uint16Array(indices)));
  for (const [key, offset, size] of [['POSITION',0,3], ['NORMAL',3,3], ['COLOR_0',6,3], ['_GLOW',9,1], ['_INK',10,1]]) {
    p.setAttribute(key, attr(size === 1 ? 'SCALAR' : 'VEC3', new Float32Array(vertices.flatMap(v => v.slice(offset,offset+size)))));
  }
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
}
await new NodeIO().write(src + '.glb', doc);
await packKits(src + '.glb', { kit_lighthouse_room: Object.keys(meshes) });
