import { readFile, stat } from 'node:fs/promises';
import { Document, NodeIO } from '@gltf-transform/core';
import { packKits } from '../../pack-kit.mjs';

const source = process.argv[2], input = source + '.glb';
const doc = new Document(), scene = doc.createScene(), buf = doc.createBuffer();
doc.getRoot().setDefaultScene(scene);
const data = JSON.parse(await readFile(source, 'utf8'));
for (const [name, [vertices, triangles]] of Object.entries(data)) {
  const p = doc.createPrimitive();
  for (const [key, offset, size] of [['POSITION', 0, 3], ['NORMAL', 3, 3], ['COLOR_0', 6, 3], ['_GLOW', 9, 1], ['_INK', 10, 1]]) {
    const floats = new Float32Array(vertices.flatMap(v => v.slice(offset, offset + size)));
    p.setAttribute(key, doc.createAccessor().setType(size === 3 ? 'VEC3' : 'SCALAR').setArray(floats).setBuffer(buf));
  }
  p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(triangles)).setBuffer(buf));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
}
for (const [kind, limit] of Object.entries({ slime: 3000, bee: 4000, mushroom: 3600 })) {
  const count = Object.entries(data).reduce((n, [name, [, t]]) => n + (name.startsWith(kind) ? t.length / 3 : 0), 0);
  console.log(kind, count, '/', limit);
  if (count > limit) throw Error(kind + ' over triangle budget');
}
await new NodeIO().write(input, doc);
await packKits(input, { kit_starters_meadow: Object.keys(data) });
if ((await stat('assets/models/kit_starters_meadow.glb')).size >= 250000) throw Error('over byte budget');
