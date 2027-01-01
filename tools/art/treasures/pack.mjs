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
    const array = new Float32Array(verts.flatMap(v => v.slice(start, start + n)));
    p.setAttribute(key, doc.createAccessor().setBuffer(buffer).setType(n === 3 ? 'VEC3' : 'SCALAR').setArray(array));
  }
  p.setIndices(doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(new Uint16Array(indices)));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
}
const input = dir + '/source.glb';
await new NodeIO().write(input, doc);
await packKits(input, { kit_treasures: Object.keys(data) });
const glb = await readFile('assets/models/kit_treasures.glb');
const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));

// Meshopt puts all indices into one stream. The three seeds also share their geometry.
const owners = new Map();
for (const { name, primitives: [p] } of json.meshes) {
  for (const i of [p.indices, ...Object.values(p.attributes)]) {
    const view = json.accessors[i].bufferView;
    if (!owners.has(view)) owners.set(view, []);
    owners.get(view).push(name);
  }
}
const sizes = new Map();
for (const [view, names] of owners) {
  const key = names.length === json.meshes.length ? 'shared indices' : names.join(' / ');
  const size = json.bufferViews[view].extensions.EXT_meshopt_compression.byteLength;
  sizes.set(key, (sizes.get(key) || 0) + size);
}
let overhead = glb.length;
for (const [key, bytes] of sizes) {
  console.log(key, bytes, 'compressed bytes');
  overhead -= bytes;
}
console.log('GLB headers, JSON and alignment', overhead, 'bytes');
if (glb.length >= 250000) throw new Error('Treasures exceed the kit budget');
