import { readFile, stat } from 'node:fs/promises';
import { Document, NodeIO } from '@gltf-transform/core';
import { packKits } from '../../pack-kit.mjs';

const [file, input] = process.argv.slice(2);
const parts = JSON.parse(await readFile(file, 'utf8'));
const doc = new Document();
const scene = doc.createScene();
doc.getRoot().setDefaultScene(scene);
const buf = doc.createBuffer();
for (const [name, data] of Object.entries(parts)) {
  const prim = doc.createPrimitive();
  for (const [attr, values] of Object.entries(data)) {
    const acc = doc.createAccessor().setBuffer(buf);
    if (attr === 'indices') prim.setIndices(acc.setType('SCALAR').setArray(new Uint16Array(values.flat())));
    else prim.setAttribute(attr, acc.setType(attr.startsWith('_') ? 'SCALAR' : 'VEC3').setArray(new Float32Array(values.flat())));
  }
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
}
await new NodeIO().write(input, doc);
const key = 'kit_starters_wild';
await packKits(input, { [key]: Object.keys(parts) });
if ((await stat('assets/models/' + key + '.glb')).size >= 250000) throw Error('Kit too large');
