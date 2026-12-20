// Exercise the same decoder and named meshes as the game. The offline kit
// should never fall back silently because of a renamed Blender object.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { installPropModels, propModel, chestParts, CHEST, WELL, ALTAR } from '../js/props.js';
import { COLLIDER_H } from '../js/world-collide.js';
import { mimicChestRig } from '../js/models.js';

const models = {};
beforeAll(async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for (const key of ['kit_village', 'kit_chests', 'prop_home_well']) {
    const bytes = await Bun.file(new URL('../assets/models/' + key + '.glb', import.meta.url)).arrayBuffer();
    models[key] = await loader.parseAsync(bytes, '');
  }
  installPropModels(models);
});
afterAll(() => installPropModels({}));

test('each model file stays within the triangle budget', () => {
  for (const { scene } of Object.values(models)) {
    let count = 0;
    scene.traverse(o => { if (o.isMesh) count += o.geometry.index.count / 3; });
    expect(count).toBeLessThanOrEqual(12000);
  }
});

function checkPart(name, built) {
  const mesh = Object.values(models).map(m => m.scene.getObjectByName(name)).find(Boolean);
  expect(mesh.isMesh).toBe(true);
  expect(built.geo.attributes.position.count).toBe(mesh.geometry.index.count);
  expect(built.geo.attributes.color.itemSize).toBe(3);
  expect(built.geo.attributes.glow.count).toBe(built.geo.attributes.position.count);
  expect(built.ol.index.count).toBeGreaterThan(0);
  expect(built.ol.index.count).toBeLessThan(built.geo.attributes.position.count);
  return built.geo;
}

test('the well leaves the frog at the surface and the lantern glass surrounds its halo', () => {
  const water = checkPart('well', propModel('well')).attributes;
  const lamp = checkPart('lamp', propModel('lamp')).attributes;
  const lit = ({ position: p, glow }) => {
    const coords = [];
    for (let i = 0; i < p.count; i++) if (glow.getX(i) > 0) coords.push([p.getX(i), p.getY(i), p.getZ(i)]);
    return coords;
  };
  const pool = lit(water);
  expect(pool.length).toBeGreaterThan(0);
  expect(Math.max(...pool.map(p => p[1]))).toBeCloseTo(WELL.water + .007, 3);
  const glass = lit(lamp);
  for (const [i, v] of [0.52, 2.04, 0].entries()) {
    const axis = glass.map(p => p[i]);
    expect(Math.abs((Math.min(...axis) + Math.max(...axis)) / 2 - v)).toBeLessThan(.01);
  }
});

test('the altar has three sockets at the gameplay anchors and the pot fits its breakable slot', () => {
  const p = checkPart('pedestal', propModel('pedestal')).attributes.position;
  for (const x of [-ALTAR.dx, 0, ALTAR.dx]) {
    // The top tip of each dark star is 20.9 cm up the sloping face.
    const c = Math.cos(ALTAR.tilt), s = Math.sin(ALTAR.tilt);
    const y = ALTAR.top + .209 * s + .033 * c, z = ALTAR.z - .209 * c + .033 * s;
    let dist = Infinity;
    for (let i = 0; i < p.count; i++) dist = Math.min(dist, Math.hypot(p.getX(i) - x, p.getY(i) - y, p.getZ(i) - z));
    expect(dist).toBeLessThan(.008);
  }
  const pot = checkPart('pot', propModel('pot'));
  expect(pot.boundingBox.max.y).toBeCloseTo(.58, 2);
  expect(pot.attributes.position.count / 3).toBeLessThanOrEqual(450);
});

test('both lids sit on the rim and building a mimic leaves the shared kit unchanged', () => {
  for (const heart of [false, true]) {
    const name = heart ? 'heart' : 'coin';
    const { body, lid } = chestParts(heart);
    checkPart(name, body);
    const box = checkPart(name + 'Lid', lid).boundingBox;
    expect(Math.abs(box.min.y)).toBeLessThan(.01);
    expect(box.min.z).toBeLessThan(0);
    expect(box.max.z).toBeGreaterThan(.70);
    expect(box.max.y).toBeCloseTo(.29, 2);
  }
  const before = chestParts(false).lid.geo.boundingBox.clone();
  const mimic = mimicChestRig().byName.lid;
  expect(mimic.built.geo.boundingBox.min.y).toBeCloseTo(before.min.y + .56, 4);
  expect(chestParts(false).lid.geo.boundingBox.equals(before)).toBe(true);
});

test('closed chest colliders match both the painted and fallback lids within a millimetre', () => {
  try {
    for (const assets of [models, {}]) {
      installPropModels(assets);
      for (const heart of [false, true]) {
        const scale = heart ? CHEST.heartScale : 1;
        const top = CHEST.hinge[1] + chestParts(heart).lid.geo.boundingBox.max.y;
        expect(Math.abs(top - COLLIDER_H.chest.h) * scale).toBeLessThan(0.001);
      }
    }
  } finally {
    installPropModels(models);
  }
});

test('a missing part falls back to a matching body and lid together', () => {
  const { scene } = models.kit_chests;
  const lid = scene.getObjectByName('coinLid');
  lid.name = 'missing';
  try {
    installPropModels(models);
    const { body } = chestParts(false);
    expect(body.geo.attributes.position.count).not.toBe(scene.getObjectByName('coin').geometry.index.count);
  } finally {
    lid.name = 'coinLid';
    installPropModels(models);
  }
});
