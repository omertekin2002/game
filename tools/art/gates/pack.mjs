// Transfer raw indexed surfaces into the island's normal meshopt packing pipeline.
import { Document, NodeIO } from '@gltf-transform/core';
import { packKits } from '../../pack-kit.mjs';
import { readFile } from 'node:fs/promises';
if (process.argv[2] === '--thin') {   // build.py's Thin: a mesh file a line, thinned to its target; the points stay where they are
  const { createInterface } = await import('node:readline'), { readFileSync, writeFileSync } = await import('node:fs'), { MeshoptSimplifier: S } = await import('meshoptimizer');
  await S.ready;
  for await (const line of createInterface({ input: process.stdin })) {
    const { f, n, t, target, err, w, lock } = JSON.parse(line), b = readFileSync(f), a = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
    const [out] = S.simplifyWithAttributes(new Uint32Array(a, n * 36, t * 3), new Float32Array(a, 0, n * 3), 3, new Float32Array(a, n * 12, n * 6), 6, w, null, target * 3, err, lock ? ['ErrorAbsolute', 'LockBorder'] : ['ErrorAbsolute']);
    writeFileSync(f + '.out', out);
    console.log('ok');
  }
  process.exit();
}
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
await packKits(dir + '/mesh.glb', { kit_gates: Object.keys(parts) });
