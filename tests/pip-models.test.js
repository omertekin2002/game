// Check the exported kit through the game's decoder, rig and draw ranges.
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { Group } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { installPropModels, paintedPart, shopModel } from '../js/props.js';
import { swordBuilt } from '../js/models.js';
import { satchel } from '../js/satchel.js';
import { buildArm, potionGB, vmSwordBuilt } from '../js/vm/rig.js';
import { vm } from '../js/tune.js';

let model;
beforeAll(async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const bytes = await Bun.file(new URL('../assets/models/kit_pip.glb', import.meta.url)).arrayBuffer();
  model = await loader.parseAsync(bytes, '');
  installPropModels({ kit_pip: model });
});
afterAll(() => installPropModels({}));

const count = name => model.scene.getObjectByName(name).geometry.index.count;
test('the kit contains just the fitted parts, with no duplicate hero or textures', () => {
  const names = ['tailoring', 'sleeve', 'fist', 'paw', 'potion', 'shinyTP', 'steelTP', 'shinyFP', 'steelFP'];
  expect(model.scene.children.map(o => o.name).sort()).toEqual(names.sort());
  expect(names.reduce((n, name) => n + count(name), 0) / 3).toBeLessThanOrEqual(16000);
  for (const [part, budget] of Object.entries({ fist: 1400, paw: 700, potion: 900, sleeve: 900, steelFP: 1200, shinyFP: 1200 })) {
    expect(count(part) / 3).toBeLessThanOrEqual(budget);
  }
  expect(model.parser.json.images).toBeUndefined();
  const body = new Group();
  satchel(body, true, null, null);
  expect(body.children.length).toBe(2);
  expect(body.children[0].children.length).toBe(1); // no extra ink over the embroidery
  expect(body.children[0].userData.mesh.geometry.attributes.position.count).toBe(count('tailoring'));
  const fallback = new Group();
  satchel(fallback, false, null, null);
  expect(fallback.children.length).toBe(1);
});

test('both sword tiers retain the grip axis, slash reach, inlay glow and selective ink', () => {
  for (const shiny of [false, true]) {
    const tier = shiny ? 'shiny' : 'steel';
    for (const [fp, built] of [[true, vmSwordBuilt(shiny)], [false, swordBuilt(shiny)]]) {
      const { position: p, glow } = built.geo.attributes;
      expect(p.count).toBe(count(tier + (fp ? 'FP' : 'TP')));
      expect(built.ol.index.count).toBeGreaterThan(0);
      expect(built.ol.index.count).toBeLessThan(p.count);
      expect(glow.array.some(v => v > 0.2)).toBe(true);
      const { min, max } = built.geo.boundingBox;
      if (fp) expect((max.y - vm.grip) * vm.swordS).toBeCloseTo(vm.bladeLen, 4);
      else expect(max.y).toBeCloseTo(0.59, 4);
      expect(min.y).toBeCloseTo(fp ? -0.03 : -0.071, 4);
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) === max.y) expect(Math.hypot(p.getX(i), p.getZ(i))).toBeLessThan(0.001);
      }
    }
  }
});

test('the bracers stay on the forearm bone and both hands fit the viewmodel budget', () => {
  const parent = new Group(), r = buildArm(1, null, null, parent), l = buildArm(-1, null, null, parent, potionGB(vm));
  const { skinIndex, color } = r.mesh.geometry.attributes;
  let forearm = 0;
  for (let i = 0; i < skinIndex.count; i++) if (!skinIndex.getX(i)) forearm++;
  expect(forearm).toBe(count('sleeve'));
  // The held hull stops below the neck. Presenting a bottle still outlines its lip.
  const lip = vm.potionAt[1] + 0.06 * vm.potionS;
  const held = l.ol.geometry, shown = potionGB(vm).build().ol;
  const height = (ol, n) => Math.max(...Array.from(ol.index.array.subarray(0, n), i => ol.attributes.position.getY(i)));
  expect(height(held, l.ranges.paw.ol[0])).toBeLessThan(lip);
  expect(height(shown, shown.index.count)).toBeGreaterThan(lip);
  expect(l.ranges.prop.mesh).toEqual([0, count('potion') + count('paw') + forearm]);
  for (const arm of [r, l]) {
    const start = arm === r ? 0 : count('potion');
    expect(arm.ranges.paw.mesh).toEqual([start, count('paw') + forearm]);
    expect(arm.ranges.fist.mesh).toEqual([start + count('paw'), forearm + count('fist')]);
  }
  for (const kind of ['paw', 'fist']) {
    const start = r.ranges[kind].mesh[0] + (kind === 'fist' ? forearm : 0);
    const right = r.mesh.geometry.attributes.position, left = l.mesh.geometry.attributes.position;
    let error = 0;
    for (let i = 0; i < count(kind); i++) {
      const a = start + i, b = a + count('potion') + [1, -1, 0][i % 3];
      error = Math.max(error, Math.abs(right.getX(a) + left.getX(b)), Math.abs(right.getY(a) - left.getY(b)), Math.abs(right.getZ(a) - left.getZ(b)));
    }
    expect(error).toBe(0);
  }
  expect(color.array.every(c => c >= 0 && c <= 1)).toBe(true);
  const sword = vmSwordBuilt(true);
  const tris = (sword.geo.attributes.position.count + sword.ol.index.count) / 3;
  expect(l.ranges.prop.tris + r.ranges.fist.tris + tris).toBeLessThanOrEqual(12000);
  expect(l.ranges.paw.tris + r.ranges.paw.tris + tris).toBeLessThanOrEqual(12000);
});

test('the counter displays the new Shiny Sword and the game still works without the kit', () => {
  const displayed = shopModel().geo.attributes.position.count;
  try {
    installPropModels({});
    expect(paintedPart('sleeve')).toBeNull();
    expect(shopModel().geo.attributes.position.count).toBeLessThan(displayed);
    expect(swordBuilt(true).geo.attributes.position.count).not.toBe(count('shinyTP'));
    expect(vmSwordBuilt(false).geo.attributes.position.count).not.toBe(count('steelFP'));
    const body = new Group();
    satchel(body, true, null, null);
    expect(body.children.length).toBe(1);
  } finally {
    installPropModels({ kit_pip: model });
  }
});
