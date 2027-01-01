import { expect, test } from 'bun:test';
import { Box3, Group, Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { personOf } from '../js/content/folk.js';
import { NPC_LOOKS } from '../js/content/looks.js';
import { sharedOutline } from '../js/toon.js';
import { stillOf } from '../js/still.js';
import { villagerRig } from '../js/models.js';

// Bun has no browser image decoder. Inspect the embedded PNG and leave GPU
// upload to the browser. Keep the real GLTFLoader and meshopt decoder.
const faceLoader = size => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(parser => ({
  name: 'test_face_texture',
  async loadTexture(index) {
    const image = parser.json.images[parser.json.textures[index].source];
    expect(image.mimeType).toBe('image/png');
    const data = new DataView(await parser.getDependency('bufferView', image.bufferView));
    expect(data.getUint32(0)).toBe(0x89504e47);
    expect([data.getUint32(16), data.getUint32(20)]).toEqual([size, size]);
    return new Texture();
  },
}));

const parents = { body: 'root', head: 'body', armL: 'body', armR: 'body' };
const joints = { nell: { pouch: 'head', extra: 'body', tip: 'extra' }, puddle: { pad: 'root' } };
for (const id of ['digby', 'ribbit', 'clover', 'hoot', 'nell', 'duck', 'puddle']) {
  test(id + ' keeps its painted head, shoulder pivots and procedural fallback', async () => {
    const def = personOf(id) || { id, key: 'npc_' + id }; // the ducks are cast by cutscenes.js
    const key = 'kit_' + def.key, look = NPC_LOOKS[id];
    const loader = faceLoader(id === 'duck' || id === 'puddle' ? 512 : 768);
    const tree = { ...parents, ...joints[id] };
    const bytes = await Bun.file(new URL('../assets/models/' + key + '.glb', import.meta.url)).arrayBuffer();
    expect(bytes.byteLength).toBeLessThanOrEqual(700000);
    const model = await loader.parseAsync(bytes, '');
    expect(model.parser.json.images).toHaveLength(1);
    expect(model.scene.children).toHaveLength(Object.keys(tree).length);
    const { root, nodes, mats, painted, stillPaint } = villagerRig(def, model.scene);
    expect(painted).toBe(true);
    expect(nodes.head.material.map).toBeInstanceOf(Texture);
    expect(nodes.head.position.y).toBeGreaterThan(id === 'duck' ? .24 : .45);
    expect(nodes.armR.position.x).toBeCloseTo(-nodes.armL.position.x);
    expect(nodes.armL.position.x).toBeGreaterThan(id === 'duck' ? .11 : .15);
    expect(nodes.armL.position.y).toBeGreaterThan(id === 'duck' ? .18 : .35);
    const bounds = new Box3().setFromObject(root, true);
    expect(new Box3().setFromObject(nodes.body, true).min.y).toBeCloseTo(0, 3);
    if (look) expect(bounds.max.y).toBeCloseTo(look.h, 2);
    else {
      expect(bounds.max.y).toBeGreaterThan(.98);
      expect(bounds.max.y).toBeLessThan(1.25);
    }
    if (id === 'puddle') {
      const leaf = new Box3().setFromObject(nodes.pad, true);
      expect(leaf.max.x - leaf.min.x).toBeCloseTo(.4, 2);
      expect(root.scale.x).toBeCloseTo(.1);
    }
    let triangles = 0;
    for (const [name, parent] of Object.entries(tree)) {
      const joint = nodes[name];
      expect(joint.parent).toBe(nodes[parent]);
      expect(joint.children[0].material).toBe(sharedOutline(id === 'puddle' ? 'tiny' : 'char'));
      expect(!!joint.geometry.attributes.uv).toBe(name === 'head');
      const geo = joint.geometry;
      triangles += geo.index.count / 3;
      expect(geo.attributes.glow.count).toBe(geo.attributes.position.count);
      expect(joint.children[0].geometry.index.count).toBeGreaterThan(0);
    }
    expect(triangles).toBeLessThanOrEqual(12000);
    expect(nodes.head.children[0].geometry.index.count).toBeLessThan(nodes.head.geometry.index.count);
    if (['nell', 'duck', 'puddle'].includes(id)) {
      const parent = new Group();
      parent.add(root);
      const still = stillOf(root, 'npc:' + id, stillPaint);
      expect(still.children).toHaveLength(2);
      const paintedMesh = still.children.find(m => m.material === nodes.head.material);
      expect(paintedMesh.geometry.index.count).toBe(3 * triangles);
      const uv = paintedMesh.geometry.attributes.uv;
      expect(uv.count).toBe(paintedMesh.geometry.attributes.position.count);
      expect(uv.getX(uv.count - 1)).toBeCloseTo(.055);
      expect(uv.getY(uv.count - 1)).toBeCloseTo(.055);
      expect(nodes.body.geometry.attributes.uv).toBeUndefined();
    }
    for (const m of mats) m.dispose();
    const fallback = villagerRig(def);
    expect(fallback.painted).toBeFalsy();
    for (const [name, parent] of Object.entries(tree)) {
      expect(fallback.nodes[name].parent).toBe(parent === 'root' ? fallback.root : fallback.nodes[parent]);
    }
    for (const m of fallback.mats) m.dispose();
  });
}
