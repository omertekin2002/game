// Supply the original, posed character to Blender for fitting and lighting.
// Blender's glTF importer needs plain attributes and a PNG instead of WebP.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { Group } from 'three';
import { satchel } from '../../js/satchel.js';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read('assets/models/hero.glb');
for (const ext of doc.getRoot().listExtensionsUsed()) ext.dispose();
for (const tex of doc.getRoot().listTextures()) {
  tex.setImage(await sharp(tex.getImage()).png().toBuffer()).setMimeType('image/png');
}
// Include the real bag and the three collected pins for the rear studio view.
// Only the newly authored parts will be selected for the runtime export.
const rig = new Group();
const update = satchel(rig, true, null, null);
update({ seeds: { woods: 1, shores: 1, peaks: 1 } });
const bag = rig.children.at(-1);
bag.updateMatrix();
const geo = bag.userData.mesh.geometry.clone().applyMatrix4(bag.matrix);
const prim = doc.createPrimitive();
for (const name of ['position', 'normal', 'color']) {
  const attr = doc.createAccessor().setType('VEC3').setArray(geo.attributes[name].array)
    .setBuffer(doc.getRoot().listBuffers()[0]);
  prim.setAttribute(name === 'color' ? 'COLOR_0' : name.toUpperCase(), attr);
}
doc.getRoot().listScenes()[0].addChild(doc.createNode('satchel').setMesh(doc.createMesh().addPrimitive(prim)));
await io.write(process.argv[2], doc);
