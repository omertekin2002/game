// Transfer raw indexed surfaces into the island's normal meshopt packing pipeline.
import { Document, NodeIO } from '@gltf-transform/core';
import { packKits } from '../../pack-kit.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { copyToDocument, dedup } from '@gltf-transform/functions';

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
// The shared packer checks a 12k limit per group. Pack each tree and the horizon
// independently in scratch space, then share their accessors in one kit.
const root = process.cwd(), out = new Document(), combined = out.createScene();
out.getRoot().setDefaultScene(combined);
await mkdir(dir + '/assets/models', { recursive: true });
process.chdir(dir);
const groups = { horizon: [] };
for (const name of Object.keys(parts)) {
  if (name.startsWith('wisteria_')) groups[name] = [name];
  else groups.horizon.push(name);
}
await packKits(dir + '/mesh.glb', groups);
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression]).registerDependencies({
  'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder,
});
for (const key of Object.keys(groups)) {
  const kit = await io.read('assets/models/' + key + '.glb');
  const nodes = kit.getRoot().listNodes(), map = copyToDocument(out, kit, nodes);
  for (const n of nodes) combined.addChild(map.get(n));
}
const [one, ...rest] = out.getRoot().listBuffers();
for (const a of out.getRoot().listAccessors()) a.setBuffer(one);
for (const b of rest) b.dispose();
await out.transform(dedup());
out.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const bytes = await io.writeBinary(out);
if (bytes.length > 450000) throw Error('Cloudbell kit over budget');
console.log('Cloudbell', bytes.length, 'bytes');
await writeFile(root + '/assets/models/kit_cloudbell_isles.glb', bytes);
