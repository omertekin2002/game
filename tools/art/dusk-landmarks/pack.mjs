// node pack.mjs simplify IN.json OUT.json   thin closed surfaces to a triangle count (meshoptimizer), for build.py
// node pack.mjs kit IN.json OUT.glb         write the meshes and pack them with the repository's kit packer
import { dirname } from 'node:path';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const [mode, input, output] = process.argv.slice(2), src = JSON.parse(await readFile(input, 'utf8'));
if (mode === 'simplify') {
  const { MeshoptSimplifier } = await import('meshoptimizer');
  await MeshoptSimplifier.ready;
  const out = src.map(({ points, faces, target, error }) => {
    const p = new Float32Array(points.flat()), [index, e] = MeshoptSimplifier.simplify(new Uint32Array(faces.flat()), p, 3, target * 3, error, ['ErrorAbsolute']);
    return { faces: [...index], error: e };
  });
  await writeFile(output, JSON.stringify(out));
} else {
  const { Document, NodeIO } = await import('@gltf-transform/core'), { packKits } = await import('../../pack-kit.mjs');
  const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene(), root = process.cwd();
  const attr = (type, values) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(values);
  for (const [name, m] of Object.entries(src)) {
    const p = doc.createPrimitive();
    for (const k of ['POSITION', 'NORMAL', 'COLOR_0', '_GLOW', '_INK']) p.setAttribute(k, attr(k[0] === '_' ? 'SCALAR' : 'VEC3', new Float32Array(m[k])));
    p.setIndices(attr('SCALAR', new Uint16Array(m.indices)));
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
  }
  await new NodeIO().write(input + '.glb', doc);
  process.chdir(dirname(input));
  await mkdir('assets/models', { recursive: true });
  await packKits(input + '.glb', { kit_landmarks: Object.keys(src) });
  process.chdir(root);
  await copyFile(dirname(input) + '/assets/models/kit_landmarks.glb', output);
}
