// Turn the procedural vertex streams into indexed GLB, then use the game's meshopt packer.
import { Document, NodeIO } from '@gltf-transform/core';
import { readFile } from 'node:fs/promises';
import { packKits } from '../../pack-kit.mjs';

const file = process.argv[2], meshes = JSON.parse(await readFile(file));
const doc = new Document(), scene = doc.createScene(), buf = doc.createBuffer();
doc.getRoot().setDefaultScene(scene);
for (const [name, data] of Object.entries(meshes)) {
  const prim = doc.createPrimitive();
  for (const [key, values] of Object.entries(data)) {
    const index = key === 'indices', a = doc.createAccessor().setBuffer(buf)
      .setType(index || key.startsWith('_') ? 'SCALAR' : 'VEC3')
      .setArray(index ? new Uint16Array(values) : new Float32Array(values));
    if (index) prim.setIndices(a);
    else prim.setAttribute(key, a);
  }
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
}
await new NodeIO().write(file + '.glb', doc);
await packKits(file + '.glb', { kit_glowbud: Object.keys(meshes) });
