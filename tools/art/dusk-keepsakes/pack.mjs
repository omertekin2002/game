// Transfer raw indexed surfaces into the island's normal meshopt packing pipeline.
import { Document, NodeIO } from '@gltf-transform/core';
import { packKits } from '../../pack-kit.mjs';
import { readFile } from 'node:fs/promises';
const dir = process.argv[2], parts = JSON.parse(await readFile(dir + '/mesh.json'));
const doc = new Document(), scene = doc.createScene(), buf = doc.createBuffer();
doc.getRoot().setDefaultScene(scene);
const attr = (v, type = 'VEC3', Storage = Float32Array) =>
  doc.createAccessor().setType(type).setBuffer(buf).setArray(new Storage(v.flat()));
for (const [name, m] of Object.entries(parts)) {
  const p = doc.createPrimitive().setAttribute('POSITION', attr(m.p)).setAttribute('NORMAL', attr(m.n))
    .setAttribute('COLOR_0', attr(m.c)).setAttribute('_GLOW', attr(m.g, 'SCALAR'))
    .setAttribute('_INK', attr(m.i, 'SCALAR')).setIndices(attr(m.t, 'SCALAR', Uint16Array));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
}
await new NodeIO().write(dir + '/mesh.glb', doc);
await packKits(dir + '/mesh.glb', { kit_dusk_keepsakes: Object.keys(parts) });
