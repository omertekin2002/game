// Keep the same mesh and node names, in local metres, through meshopt.
import { Document, NodeIO } from '@gltf-transform/core';
import { packKits } from '../../pack-kit.mjs';
import { readFile } from 'node:fs/promises';

const meshes = JSON.parse(await readFile(process.argv[2]));
const doc = new Document(), scene = doc.createScene(), buffer = doc.createBuffer();
doc.getRoot().setDefaultScene(scene);
const acc = (a, type='VEC3', ArrayType=Float32Array) => doc.createAccessor()
  .setType(type).setArray(new ArrayType(a.flat())).setBuffer(buffer);
for (const [name, {points, normals, colours, glow, ink, triangles}] of Object.entries(meshes)) {
  const p = doc.createPrimitive().setAttribute('POSITION', acc(points))
    .setAttribute('NORMAL', acc(normals)).setAttribute('COLOR_0', acc(colours))
    .setAttribute('_GLOW', acc(glow, 'SCALAR')).setAttribute('_INK', acc(ink, 'SCALAR'))
    .setIndices(acc(triangles, 'SCALAR', Uint16Array));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
}
const file = process.argv[2]+'.glb';
await new NodeIO().write(file, doc);
await packKits(file, {kit_dungeon_shell: Object.keys(meshes)});
