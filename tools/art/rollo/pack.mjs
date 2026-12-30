import { dirname, resolve } from 'node:path';
import { copyToDocument, unpartition, dedup } from '@gltf-transform/functions';
import { EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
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
await new NodeIO().write(input, doc);
// packKits limits each batch to 12k. Pack the armour, other rig parts and
// the night-light in the work directory and assemble their meshes in one kit.
const output = resolve('assets/models/kit_rollo.glb');
process.chdir(dirname(source));
await mkdir('assets/models', { recursive: true });
const names = Object.keys(data);
const plates = ['rollo_bands', 'rollo_ball'];
const groups = { plates, other: names.filter(s => s.startsWith('rollo_') && !plates.includes(s)), dimling: names.filter(s => s.startsWith('dimling_')) };
await packKits(input, groups);
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression])
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const kit = new Document(), gallery = kit.createScene();
kit.getRoot().setDefaultScene(gallery);
for (const key of Object.keys(groups)) {
  const part = await io.read('assets/models/' + key + '.glb');
  const nodes = part.getRoot().listNodes();
  const copies = copyToDocument(kit, part, nodes);
  for (const n of nodes) gallery.addChild(copies.get(n));
}
await kit.transform(unpartition(), dedup());
kit.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const packed = await io.writeBinary(kit);
console.log('kit_rollo', packed.length, 'bytes');
if (packed.length >= 450000) throw Error('over byte budget');
await writeFile(output, packed);
