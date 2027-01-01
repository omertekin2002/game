// A GLB in the model slots of M10's things in the world (S-079; the briefs: docs/roadmap/briefs/batch-03.md): part of the `collect` suite (these alone:
// INPAGE_OPTS='{"only":"GLB"}'). A slot is filled as assets.js would have it loaded, with a few boxes for a model, and emptied again.
//   the easel and the Board   the model is the wood; the card and the cork on it stay the game's pictures, with the sketches; its ink goes at a distance as ours does
//   the jetty                 the model stands in for the built one, comes and goes with the story, its ink too
//   Puddle                    a line fit for 12 cm round him, and the pad that the story puts under him
import { Assets } from '../../assets.js';
import { sharedOutline } from '../../toon.js';

const REALM = 's079_slots', mod = (game, name) => game.modules.find((m) => m && m.name === name);
/** `fn()` with the slots { key: [height, { node: [[w, h, d, x, y, z], …] }] } filled */
export async function filled(t, slots, fn) {
  const { THREE } = t, M = window.ASSET_MANIFEST.models;
  for (const [key, [height, nodes]] of Object.entries(slots)) {
    const scene = new THREE.Group();
    for (const [name, boxes] of Object.entries(nodes)) {
      const n = new THREE.Group(); n.name = name; scene.add(n);
      for (const [w, h, d, x, y, z] of boxes) n.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(x, y, z), new THREE.MeshStandardMaterial({ color: 0x9b7b56 })));
    }
    M[key] = { src: `assets/models/${key}.glb`, height, realm: REALM };
    Assets.gltf[key] = { scene }; Assets.modelInfo[key] = { height };
  }
  try { return await fn(); } finally { Assets.unloadRealm(REALM); for (const key of Object.keys(slots)) delete M[key]; }
}
const inks = (root, kind) => { const out = []; root.traverse((o) => { if (o.material === sharedOutline(kind)) out.push(o); }); return out; };

export const slotTests = [
  ['a GLB for Hoot\'s easel and his Board: the wood is the model\'s, the card and the cork stay the game\'s pictures (S-079)', async (t) => {
    const { game, D } = t, V = mod(game, 'vistas'), W = game.world, S = game.S, had = S.collect.vista;
    S.collect.vista = { 'home:v1': true };
    try {
      await filled(t, { kit_vista: [1, { easel: [[0.6, 1.2, 0.1, 0, 0.6, 0]] }], hoots_board: [1, { board: [[2.2, 2.3, 0.1, 0, 1.15, -0.05]] }] }, async () => {
        V.onWorld(W); t.frames(2);
        const v = V.view, find = (n) => v.root.children.find((g) => g.name === n);
        for (const [name, o, top] of [['vista home:v1', W.vistas[0], 1.2], ['Hoot\'s Board', W.hootsBoard, 2.3]]) {
          const g = find(name), box = new t.THREE.Box3().setFromObject(g), pics = [];
          g.traverse((q) => { if (q.isMesh && q.material.map === v.map) pics.push(q); });
          t.near(box.max.y - o.y, top, 0.05, name + ': the model, as tall as it is in metres');
          t.eq(pics.length, 1, name + ': one picture on it'); t.eq(pics[0] && pics[0].geometry.attributes.position.count, 6, name + ': and nothing but the picture is ours');
          const far = [], near = [];
          D.teleport(o.x + Math.sin(o.rot) * 2, o.z + Math.cos(o.rot) * 2, o.rot + Math.PI, 0); t.frames(3); near.push(...inks(g, 'prop').map((q) => q.visible));
          D.teleport(o.x + Math.sin(o.rot) * 14, o.z + Math.cos(o.rot) * 14, o.rot + Math.PI, 0); t.frames(3); far.push(...inks(g, 'prop').map((q) => q.visible));
          t.eq(near.join() + ' ' + far.join(), 'true false', name + ': inked near by, not far off');
        }
        t.eq(v.shown.join(), 'home:v1', 'and what is sketched shows');
        const freed = []; for (const o of v.own) o.addEventListener('dispose', () => freed.push(o)); V.onWorld(W); t.eq(freed.length, v.own.length, 'all it made is freed with it');
      });
    } finally { S.collect.vista = had; V.onWorld(W); t.frames(2); }
    t.eq(V.view.things.map((q) => q.g.children.length).join(), V.view.things.map(() => 2).join(), 'the code models are back');
  }],
  ['a GLB for Nell\'s Jetty stands in for the built one and comes and goes with the story; the old posts and the boat are as they were (S-079)', async (t) => {
    const { game, D } = t, J = mod(game, 'jetty'), W = game.world, at = W.jetty;
    try {
      await filled(t, { home_jetty: [1, { deck: [[2.4, 0.2, 22, 0, 1.2, 11]] }] }, async () => {
        J.onWorld(W); D.teleport(at.x, at.z - 6, 0, 0);
        const see = (is) => { J.show(is); t.frames(2); return [J.group.visible, J.new.visible, J.old.visible].join(); };
        t.eq(see(''), 'false,false,false', 'nothing'); t.eq(see('old'), 'true,false,true', 'the old posts'); t.eq(see('built'), 'true,true,false', 'built');
        J.group.updateMatrixWorld(true);
        const box = new t.THREE.Box3().setFromObject(J.new), line = inks(J.new, 'prop');
        t.eq([box.min.x - at.x, box.max.y, box.min.z - at.z, box.max.z - at.z].map((v) => +v.toFixed(2)).join(), '-1.2,1.3,0,22', 'the model, in metres from the root at the sea\'s height');
        t.eq(line.map((q) => q.visible).join(), 'true', 'inked'); D.teleport(at.x, at.z - 62, 0, 0); t.frames(3); t.eq(line.map((q) => q.visible).join(), 'false', 'not from far away');
      });
    } finally { J.show(null); J.onWorld(W); t.frames(2); }
    t.ok(J.new.children.length === 2 && J.new.children[1].material === sharedOutline('prop'), 'the code model is back');
  }],
  ['a GLB for Puddle: a line as fine as he is small, and his pad under him once he has it back (S-079)', async (t) => {
    const { game } = t, { NPC } = await import('../../npcs.js'), { padOf } = await import('../../grotto-mod.js');
    await filled(t, { npc_puddle: [0.12, { frog: [[0.5, 0.95, 0.5, 0, 0.5, 0]], pad: [[3, 0.05, 3, 0, 0.02, 0]] }] }, async () => {
      const n = new NPC({ id: 'puddle', key: 'npc_puddle', name: '', wander: 0 }, { x: game.player.pos.x, z: game.player.pos.z, rot: 0 });
      try {
        t.ok(!!n.glbGroup && n.height === 0.12, 'the model is him, 12 cm tall', n.height);
        t.eq(`${inks(n.root, 'tiny').length} ${inks(n.root, 'char').length}`, '2 0', 'inked with the tiny line, not everybody\'s');
        t.eq(padOf(n) && padOf(n).name, 'pad', 'his pad is found by its name');
      } finally { n.dispose(); }
    });
    t.eq(Object.keys(window.ASSET_MANIFEST.models).filter((k) => /^(kit_vista|hoots_board|home_jetty|npc_puddle)$/.test(k)).length, 0, 'the slots are empty again');
  }],
];
