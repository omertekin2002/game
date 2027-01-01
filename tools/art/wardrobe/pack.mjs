// Convert indexed procedural meshes to the same intermediate GLB as the Blender kits.
import { Document, NodeIO } from '@gltf-transform/core';
import { packKits } from '../../pack-kit.mjs';
import { readFile } from 'node:fs/promises';

const parts = JSON.parse(await readFile(process.argv[2], 'utf8'));
const doc = new Document(), scene = doc.createScene(), buffer = doc.createBuffer();
doc.getRoot().setDefaultScene(scene);
const attr = (type, values) => doc.createAccessor().setType(type).setArray(values).setBuffer(buffer);
for (const [name, { vertices, indices }] of Object.entries(parts)) {
  const p = doc.createPrimitive().setIndices(attr('SCALAR', Uint16Array.from(indices)));
  let offset = 0;
  for (const [key, size] of [['POSITION', 3], ['NORMAL', 3], ['COLOR_0', 3], ['_GLOW', 1], ['_INK', 1]]) {
    const data = vertices.flatMap(v => v.slice(offset, offset + size));
    p.setAttribute(key, attr(size === 3 ? 'VEC3' : 'SCALAR', Float32Array.from(data)));
    offset += size;
  }
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
}
await new NodeIO().write(process.argv[3], doc);
await packKits(process.argv[3], { kit_wardrobe: Object.keys(parts) });
