import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { packKits } from '../../pack-kit.mjs';

const rig = (name, ...parts) => ['body', 'head', 'armL', 'armR', ...parts].map(x => name + '_' + x);
const frog = 'assets/models/kit_npc_frog.glb';
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions([EXTMeshoptCompression])
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const original = existsSync(frog) && await io.read(frog);
await packKits(process.argv[2], {
  kit_npc_frog: rig('ribbit'),
  kit_npc_nell: rig('nell', 'pouch', 'extra', 'tip'),
  kit_npc_duck: rig('duck'),
  kit_npc_puddle: rig('puddle', 'pad'),
}, {
  nell_body: .00085, nell_extra: .0006, nell_tip: .0005, nell_head: .0006,
  duck_body: .0007, duck_head: .00055,
  puddle_body: .002, puddle_head: .002, puddle_pad: .004,
});

// Ribbit keeps the shipped GPU bake on every unmoved part. The CPU bake is
// a fallback if the artist rebuilds all four files from an empty directory.
if (original) {
  const rebuilt = await io.read(frog);
  for (const node of rebuilt.getRoot().listNodes()) {
    if (node.getName() === 'ribbit_head') continue;
    const source = original.getRoot().listNodes().find(n => n.getName() === node.getName());
    const a = source.getMesh().listPrimitives()[0], b = node.getMesh().listPrimitives()[0];
    const pos = a.getAttribute('POSITION').getArray(), next = b.getAttribute('POSITION').getArray();
    if (pos.length !== next.length || pos.some((v, i) => v !== next[i])) {
      throw new Error('Unexpected change to ' + node.getName());
    }
    b.getAttribute('COLOR_0').setArray(a.getAttribute('COLOR_0').getArray().slice());
  }
  rebuilt.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const bytes = await io.writeBinary(rebuilt);
  if (bytes.length > 700000) throw new Error('Ribbit exceeds the file budget');
  await writeFile(frog, bytes);
  console.log('Ribbit with original suit and sleeves', bytes.length, 'bytes');
}
