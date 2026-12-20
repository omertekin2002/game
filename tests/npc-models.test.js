import { expect, test } from 'bun:test';
import { Box3, Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { NPCS } from '../js/data.js';
import { villagerRig } from '../js/models.js';

// Bun has no browser image decoder. Inspect the embedded PNG and leave GPU
// upload to the browser. Keep the real GLTFLoader and meshopt decoder.
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(parser => ({
  name: 'test_face_texture',
  async loadTexture(index) {
    const image = parser.json.images[parser.json.textures[index].source];
    expect(image.mimeType).toBe('image/png');
    const data = new DataView(await parser.getDependency('bufferView', image.bufferView));
    expect(data.getUint32(0)).toBe(0x89504e47);
    expect([data.getUint32(16), data.getUint32(20)]).toEqual([768, 768]);
    return new Texture();
  },
}));

for (const id of ['digby', 'ribbit', 'clover', 'hoot']) {
  test(id + ' keeps its painted head, shoulder pivots and procedural fallback', async () => {
    const def = NPCS.find(n => n.id === id), key = 'kit_' + def.key;
    const bytes = await Bun.file(new URL('../assets/models/' + key + '.glb', import.meta.url)).arrayBuffer();
    const model = await loader.parseAsync(bytes, '');
    expect(model.parser.json.images).toHaveLength(1);
    expect(model.scene.children).toHaveLength(4);
    const { root, nodes, mats, painted } = villagerRig(def, model.scene);
    expect(painted).toBe(true);
    expect(nodes.head.material.map).toBeInstanceOf(Texture);
    expect(nodes.head.position.y).toBeGreaterThan(.45);
    expect(nodes.armR.position.x).toBeCloseTo(-nodes.armL.position.x);
    expect(nodes.armL.position.x).toBeGreaterThan(.15);
    expect(nodes.armL.position.y).toBeGreaterThan(.35);
    const bounds = new Box3().setFromObject(root, true);
    expect(bounds.min.y).toBeCloseTo(0, 3);
    expect(bounds.max.y).toBeGreaterThan(.98);
    expect(bounds.max.y).toBeLessThan(1.25);
    let triangles = 0;
    for (const joint of [nodes.body, nodes.head, nodes.armL, nodes.armR]) {
      if (joint !== nodes.body) expect(joint.parent).toBe(nodes.body);
      const geo = joint.geometry;
      triangles += geo.index.count / 3;
      expect(geo.attributes.glow.count).toBe(geo.attributes.position.count);
      expect(joint.children[0].geometry.index.count).toBeGreaterThan(0);
    }
    expect(triangles).toBeLessThanOrEqual(12000);
    expect(nodes.head.children[0].geometry.index.count).toBeLessThan(nodes.head.geometry.index.count);
    for (const m of mats) m.dispose();
    const fallback = villagerRig(def);
    expect(fallback.painted).toBeFalsy();
    expect(fallback.nodes.head.parent).toBe(fallback.nodes.body);
    for (const m of fallback.mats) m.dispose();
  });
}
