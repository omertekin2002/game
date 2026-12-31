// node pack.mjs PARTS.json OUT.glb: write build.py's meshes and pack them with the repository's kit packer
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { packKits } from '../../pack-kit.mjs';

const [input, output] = process.argv.slice(2).map((f) => resolve(f)), parts = JSON.parse(await readFile(input, 'utf8'));
const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene();
const attr = (type, values) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(values);
for (const [name, m] of Object.entries(parts)) {
  const p = doc.createPrimitive().setIndices(attr('SCALAR', new Uint16Array(m.indices.flat())));
  for (const k of ['POSITION', 'NORMAL', 'COLOR_0', '_GLOW', '_INK']) p.setAttribute(k, attr(k[0] === '_' ? 'SCALAR' : 'VEC3', new Float32Array(m[k].flat())));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
}
await new NodeIO().write(input + '.glb', doc);
process.chdir(dirname(input));   // (the packer writes under assets/models of where it runs)
await mkdir('assets/models', { recursive: true });
await packKits(input + '.glb', { kit_dusk_creatures: Object.keys(parts) });
await copyFile('assets/models/kit_dusk_creatures.glb', output);
