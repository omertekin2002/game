import { writeFile } from 'node:fs/promises';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { copyToDocument, dedup, reorder } from '@gltf-transform/functions';

// Name, local pivot and orientation must survive packing. The engine
// instantiates the individual parts in metres, ignoring gallery transforms.
export async function packKits(input, kits, errors = {}) {
  await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const source = await io.read(input);
  const nodes = new Map(source.getRoot().listNodes().map(n => [n.getName(), n]));

  function packPart(node) {
    const name = node.getName();
    const parts = node.getMesh().listPrimitives();
    const [p] = parts;
    if (parts.length !== 1 || !p.getIndices() || !p.getAttribute('_INK') || !p.getAttribute('_GLOW')) {
      throw new Error('Unexpected kit mesh: ' + name);
    }
    const color = p.getAttribute('COLOR_0'), normal = p.getAttribute('NORMAL');
    // Retain the paint and normals at bevels. Only simplify parts with an explicit error limit.
    if (errors[name]) {
      const attrs = new Float32Array(color.getCount() * 6);
      for (let i = 0; i < color.getCount(); i++) {
        attrs.set(color.getElement(i, []).slice(0, 3), 6 * i);
        attrs.set(normal.getElement(i, []), 6 * i + 3);
      }
      const indices = p.getIndices();
      const [result] = MeshoptSimplifier.simplifyWithAttributes(
        new Uint32Array(indices.getArray()), p.getAttribute('POSITION').getArray(), 3,
        attrs, 6, [.018, .018, .018, .006, .006, .006], null,
        Math.floor(indices.getCount() * .9 / 3) * 3, errors[name], ['ErrorAbsolute']);
      indices.setArray(result);
    }
    // Snap to a 0.061 mm grid for meshopt. Keep positions in metres (no node scale).
    for (const [key, grid] of [['POSITION', 16384], ['NORMAL', 1024]]) {
      const a = p.getAttribute(key).getArray();
      for (let i = 0; i < a.length; i++) a[i] = Math.round(a[i] * grid) / grid;
    }
    // The island's shared toon shader takes RGB, without Blender's opaque alpha.
    const rgb = new Uint8Array(3 * color.getCount());
    for (let i = 0; i < color.getCount(); i++) {
      const v = color.getElement(i, []);
      for (let j = 0; j < 3; j++) rgb[i * 3 + j] = Math.round(v[j] * 255);
    }
    color.setType('VEC3').setArray(rgb).setNormalized(true);
    return p.getIndices().getCount() / 3;
  }

  for (const [key, names] of Object.entries(kits)) {
    const doc = new Document(), scene = doc.createScene();
    doc.getRoot().setDefaultScene(scene);
    const group = names.map(name => {
      if (!nodes.has(name)) throw new Error('Missing kit mesh: ' + name);
      return nodes.get(name);
    });
    const copies = copyToDocument(doc, source, group);
    let tris = 0;
    for (const src of group) {
      const node = copies.get(src);
      scene.addChild(node);
      tris += packPart(node);
    }
    await doc.transform(reorder({ encoder: MeshoptEncoder }), dedup());
    doc.createExtension(EXTMeshoptCompression).setRequired(true)
      .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
    const bytes = await io.writeBinary(doc);
    console.log(key, tris, 'triangles,', bytes.length, 'bytes');
    if (tris > 12000 || bytes.length > 700000) throw new Error(key + ' exceeds the model budget');
    await writeFile('assets/models/' + key + '.glb', bytes);
  }
}
