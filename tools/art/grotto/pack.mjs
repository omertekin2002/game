import { readFile } from 'node:fs/promises';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { packKits } from '../../pack-kit.mjs';

const KEYS = [['POSITION', 0, 3], ['NORMAL', 3, 3], ['COLOR_0', 6, 3], ['_GLOW', 9, 1], ['_INK', 10, 1]];
const src = process.argv[2], doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene();
const meshes = JSON.parse(await readFile(src, 'utf8'));

// Puddle's own pad (tools/art/home-folk) with this lily on it: his leaf as it is, his old flower's petals left out
meshes.puddle_pad_lily = await ownPad(meshes.lily_flower, { at: [-1.02, 0.05, 0.255], r: 0.52, thin: 0.07 });

for (const [name, { vertices, indices }] of Object.entries(meshes)) {
  const attr = (type, data) => doc.createAccessor().setType(type).setArray(data).setBuffer(buf);
  const p = doc.createPrimitive().setIndices(attr('SCALAR', new Uint16Array(indices)));
  for (const [key, offset, size] of KEYS) p.setAttribute(key, attr(size === 1 ? 'SCALAR' : 'VEC3', new Float32Array(vertices.flatMap((v) => v.slice(offset, offset + size)))));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
}
await new NodeIO().write(src + '.glb', doc);
await packKits(src + '.glb', { kit_grotto: Object.keys(meshes) });

async function ownPad(flower, { at, r, thin }) {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const root = (await io.read('assets/models/kit_npc_puddle.glb')).getRoot(), p = root.listNodes().find((n) => n.getName() === 'puddle_pad').getMesh().listPrimitives()[0];
  const get = KEYS.map(([key, , size]) => (i) => p.getAttribute(key).getElement(i, []).slice(0, size)), I = p.getIndices().getArray();
  // its pieces: triangles that share a corner. The leaf and its veins lie flat; every petal and the flower's middle stand up
  const id = new Map(), up = [], at3 = [], find = (i) => (up[i] === i ? i : (up[i] = find(up[i])));
  for (let i = 0; i < p.getAttribute('POSITION').getCount(); i++) {
    const k = get[0](i).map((v) => v.toFixed(4)).join();
    if (!id.has(k)) { id.set(k, up.length); up.push(up.length); }
    at3.push(id.get(k));
  }
  for (let t = 0; t < I.length; t += 3) for (const k of [1, 2]) up[find(at3[I[t]])] = find(at3[I[t + k]]);
  const top = {};
  for (const i of I) { const g = find(at3[i]); top[g] = Math.max(top[g] ?? -9, get[0](i)[1]); }
  const vertices = [], indices = [], seen = new Map();
  for (const i of I) {
    if (top[find(at3[i])] > 0.05) continue;
    if (!seen.has(i)) { seen.set(i, vertices.length); vertices.push(get.flatMap((f) => f(i))); }
    indices.push(seen.get(i));
  }
  if (indices.length < 900 || indices.length > I.length - 900) throw new Error("Puddle's pad has changed: look at its flower again");
  const base = vertices.length;
  // (what carries the ink is drawn in by `thin` of the radius: held up, so small a flower wants a finer line)
  for (const v of flower.vertices) { const k = v[10] ? r * (1 - thin) : r; vertices.push([v[0] * k + at[0], v[1] * r + at[1] - (v[10] ? 0.08 * r : v[1] < -0.05 ? 0.2 * r : 0), v[2] * k + at[2], ...v.slice(3)]); }
  for (const i of flower.indices) indices.push(base + i);
  return { vertices, indices };
}
