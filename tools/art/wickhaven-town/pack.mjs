import { dirname } from 'node:path';
import { readFile, mkdir, copyFile } from 'node:fs/promises';
import { Document, NodeIO } from '@gltf-transform/core';
import { packKits } from '../../pack-kit.mjs';

const path = process.argv[2], pieces = JSON.parse(await readFile(path, 'utf8'));
const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene();
const attr = (type, values) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(values);
for (const [name, data] of Object.entries(pieces)) {
  const p = doc.createPrimitive();
  for (const k of ['POSITION', 'NORMAL', 'COLOR_0', '_GLOW', '_INK'])
    p.setAttribute(k, attr(k[0] === '_' ? 'SCALAR' : 'VEC3', new Float32Array(data[k])));
  p.setIndices(attr('SCALAR', new Uint16Array(data.indices)));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
}
await new NodeIO().write(path + '.glb', doc);
const output = process.cwd() + '/assets/realms/duskwick/kit_wickhaven.glb';
process.chdir(dirname(path));
await mkdir('assets/models', {recursive: true});
await packKits(path + '.glb', {kit_wickhaven: Object.keys(pieces)});
await copyFile('assets/models/kit_wickhaven.glb', output);
