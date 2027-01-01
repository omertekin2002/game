import { Document, NodeIO } from '@gltf-transform/core';
import { readFile, stat } from 'node:fs/promises';
import { packKits } from '../../pack-kit.mjs';

const [input, raw] = process.argv.slice(2);
const source = JSON.parse(await readFile(input, 'utf8'));
const doc = new Document(), scene = doc.createScene(), buffer = doc.createBuffer();
doc.getRoot().setDefaultScene(scene);
for (const [name, {vertices, faces}] of Object.entries(source)) {
  const p = doc.createPrimitive();
  p.setIndices(doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(new Uint16Array(faces.flat())));
  let offset = 0;
  for (const [key, n] of [['POSITION', 3], ['NORMAL', 3], ['COLOR_0', 3], ['_GLOW', 1], ['_INK', 1]]) {
    const a = new Float32Array(vertices.flatMap(v => v.slice(offset, offset + n)));
    p.setAttribute(key, doc.createAccessor().setBuffer(buffer).setType(n === 3 ? 'VEC3' : 'SCALAR').setArray(a));
    offset += n;
  }
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
}
await new NodeIO().write(raw, doc);
await packKits(raw, { '../realms/duskwick/kit_coral_shore': Object.keys(source) });
if ((await stat('assets/realms/duskwick/kit_coral_shore.glb')).size >= 250000) throw Error('Shore kit over budget');
