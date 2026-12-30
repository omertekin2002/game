import { dirname } from 'node:path';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { Document, NodeIO } from '@gltf-transform/core';
import { packKits } from '../../pack-kit.mjs';

const src = process.argv[2], doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene();
const meshes = JSON.parse(await readFile(src, 'utf8'));
for (const [name, { vertices, indices }] of Object.entries(meshes)) {
  const attr = (type, data) => doc.createAccessor().setType(type).setArray(data).setBuffer(buf);
  const p = doc.createPrimitive().setIndices(attr('SCALAR', new Uint16Array(indices)));
  for (const [key, offset, size] of [['POSITION',0,3], ['NORMAL',3,3], ['COLOR_0',6,3], ['_GLOW',9,1], ['_INK',10,1]]) {
    p.setAttribute(key, attr(size === 1 ? 'SCALAR' : 'VEC3', new Float32Array(vertices.flatMap(v => v.slice(offset,offset+size)))));
  }
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
}
await new NodeIO().write(src + '.glb', doc);
// The general packer accepts 12k triangles per kit. Pack the pieces individually
// for per-mesh sizes, then put the unchanged packed primitives in one library.
import { EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { copyToDocument, dedup, unpartition } from '@gltf-transform/functions';
const result = new Document(), group = result.createScene();
result.getRoot().setDefaultScene(group);
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression])
  .registerDependencies({'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder});
const dest = process.cwd() + '/assets/models/kit_lighthouse.glb';
process.chdir(dirname(src));
await mkdir('assets/models', {recursive:true});
await packKits(src+'.glb',Object.fromEntries(Object.keys(meshes).map(n=>[n,[n]])));
for (const name of Object.keys(meshes)) {
  const d = await io.read('assets/models/'+name+'.glb'), node = d.getRoot().listNodes()[0];
  group.addChild(copyToDocument(result,d,[node]).get(node));
}
await result.transform(dedup(), unpartition());
result.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({method: EXTMeshoptCompression.EncoderMethod.QUANTIZE});
const bytes = await io.writeBinary(result);
console.log('kit_lighthouse', bytes.length, 'bytes');
if (bytes.length>400000) throw new Error('oversize');
await writeFile(dest, bytes);
