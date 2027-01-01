// Procedural character models (rigged as nested pivot groups) matching the 2D sprite designs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GB, toonMat, sharedOutline, outlineGeometry } from './toon.js';
import { starShape, heartShape, CHEST, chestParts, paintedPart, paintedSteps, addPaintedPart } from './props.js';
import { TAU, clamp, inSteps } from './util.js';
import { ENEMY, SEEDS } from './data.js';
import { NPC_LOOKS } from './content/looks.js';
import { mothParts } from './moth.js';
import { MISO, catParts } from './cat.js';

const INK = 0x2a1a12;

// ---------------------------------------------------------------- helpers
function face(b, o) {
  const { y, z, dx, r = 0.035, sy = 1.35, blush = true, bdx = dx * 1.65, by = y - r * 1.6, bz = z - 0.01, br = r * 1.05, angry = false, browY = y + r * 2.0, smile = true, mouthY = y - r * 2.2, mouthR = r * 0.65, blushCol = 0xff9f9f, eyeCol = INK, s = 1 } = o;
  for (const sd of [-1, 1]) {
    b.sphere(r, eyeCol, { x: sd * dx, y, z, sy, sz: 0.6, ws: 12, hs: 10, outline: false });
    b.sphere(r * 0.38, 0xffffff, { x: sd * dx + r * 0.32, y: y + r * 0.45, z: z + r * 0.45, glow: 1, ws: 8, hs: 6, outline: false });
    b.sphere(r * 0.18, 0xffffff, { x: sd * dx - r * 0.3, y: y - r * 0.45, z: z + r * 0.5, glow: 1, ws: 6, hs: 4, outline: false });
    if (blush) b.sphere(br, blushCol, { x: sd * bdx, y: by, z: bz, sz: 0.3, sy: 0.6, ws: 10, hs: 6, outline: false });
    if (angry) b.box(r * 2.4, r * 0.55, r * 0.5, INK, { x: sd * dx * 1.05, y: browY, z: z + r * 0.2, rz: sd * 0.45, outline: false });
  }
  if (smile) b.torus(mouthR, mouthR * 0.28, INK, { y: mouthY, z: z + 0.005, arc: Math.PI, rz: Math.PI, ts: 10, rs: 4, outline: false, s });
}

/** a shallow round facing +z (an eye, a cheek, a face disc: S-089): r wide, `deep` m thick, its flat back at (x, y, z) */
const dome = (b, r, color, o = {}) => b.sphere(r, color, { ...o, rx: Math.PI / 2, sx: o.sx ?? 1, sz: o.sy ?? 1, sy: (o.deep ?? r * 0.5) / r, ws: o.ws ?? 8, hs: o.hs ?? 2, t1: Math.PI / 2, outline: false });

export function buildRig(spec) {
  const parts = spec.map((p) => ({ name: p.name, parent: p.parent || null, pivot: p.pivot || [0, 0, 0], built: p.made || p.b.build(), noShadow: p.noShadow, transparent: p.transparent, own: p.own }));
  const byName = {};
  parts.forEach((p) => (byName[p.name] = p));
  return { parts, byName };
}

/** a creature's rig out of its painted kit: the meshes <kit>_<node>, each in creature space; null unless all are there */
function paintedRig(kit, spec) {
  const made = spec.map((p) => paintedPart(kit + '_' + p.name));
  return made.every(Boolean) ? buildRig(spec.map((p, i) => ({ ...p, made: made[i] }))) : null;
}

/** S-087b: buildRig(spec), a generator that lets go between its parts */
function* rigSteps(spec) {
  for (const p of spec) { yield; p.made = p.made || (yield* p.b.buildSteps()); }
  return buildRig(spec);
}

/** Create meshes for a rig def. Returns { root, nodes, mat, matT, mats }. A part with `own` gets a material to itself (S-089:
 *  a belly whose glow is driven alone; the same program) */
export function instRig(def, o = {}) {
  const mat = toonMat({ glow: true, rim: o.rim ?? 1 });
  let matT = null;
  const ol = sharedOutline(o.outline || 'char');
  const root = new THREE.Group();
  const nodes = { root }, own = [];
  for (const p of def.parts) {
    const parent = p.parent ? nodes[p.parent] : root;
    const pp = p.parent ? def.byName[p.parent].pivot : [0, 0, 0];
    const g = new THREE.Group();
    // Draw attachments after a translucent shell so its depth hides their embedded ends.
    if (p.built.afterBody) g.renderOrder = 1;
    g.position.set(p.pivot[0] - pp[0], p.pivot[1] - pp[1], p.pivot[2] - pp[2]);
    g.userData.rest = g.position.clone();
    if (p.built.geo) {
      let m;
      if (p.transparent) {
        matT = matT || toonMat({ glow: true, transparent: true, opacity: p.transparent === true ? 0.82 : p.transparent, rim: 1.4 });   // true, or the opacity itself
        m = new THREE.Mesh(p.built.geo, matT);
      } else if (p.own) { own.push(toonMat({ glow: true, rim: o.rim ?? 1 })); m = new THREE.Mesh(p.built.geo, own[own.length - 1]); }
      else m = new THREE.Mesh(p.built.geo, mat);
      m.position.set(-p.pivot[0], -p.pivot[1], -p.pivot[2]);
      m.castShadow = !p.noShadow;
      g.add(m);
      if (p.built.ol) {
        const om = new THREE.Mesh(p.built.ol, ol);
        om.position.copy(m.position);
        om.raycast = () => {};
        g.add(om);
      }
    }
    parent.add(g);
    nodes[p.name] = g;
  }
  return { root, nodes, mat, matT, mats: [mat, ...(matT ? [matT] : []), ...own] };
}

/** a rig def in one piece, for whoever is far off (S-088): two draw calls instead of two a part. droop (rad): how far the wings armL and armR hang from their rest, 0 with open eyes (without the part
 *  `lids`) → { geo, ol }, made once */
export function stillBuilt(def, droop = 0) {
  const made = def.still || (def.still = {});
  if (made[droop]) return made[droop];
  const turned = (k) => def.parts.filter((p) => p.built[k] && (droop || p.name !== 'lids')).map((p) => {
    const g = p.built[k].clone(), a = p.name === 'armL' ? -droop : p.name === 'armR' ? droop : 0;
    if (a) { const [x, y, z] = p.pivot; g.translate(-x, -y, -z).rotateZ(a).translate(x, y, z); }
    return g;
  });
  return (made[droop] = { geo: mergeGeometries(turned('geo'), false), ol: mergeGeometries(turned('ol'), false) });
}

const defCache = {};
function cached(key, fn) { return defCache[key] || (defCache[key] = fn()); }

// ---------------------------------------------------------------- Pip
/** Pip's swords (world and first-person): a steel blade, its flat faces a shade darker than the bevelled edges.
 *  Starter: plain steel, an iron guard and pommel, a brown leather grip. Shiny: bright glowing steel, gold, a gem. */
export function swordCol(shiny) {
  const flat = shiny ? 0xc9d8ec : 0x9ca8b6, edge = shiny ? 0xffffff : 0xe6ecf3;
  return {
    blade: (x, y, z, nx, ny, nz) => (Math.abs(nz) > 0.95 ? flat : edge),   // the flats face ±Z, the bevels sideways
    guard: shiny ? 0xf5c040 : 0x6c7581, grip: shiny ? 0x4a6aa8 : 0x6e4428, wrap: shiny ? 0x3a5590 : 0x4e2e1a,
    pommel: shiny ? 0xff5a7a : 0x7d8792, glow: shiny ? 0.15 : 0,
  };
}

/** grip centre at y 0.01, the guard at 0.09, the point at 0.59 (a short, broad chibi blade), the pommel's end at −0.071 */
export function swordBuilt(shiny) {
  const sword = paintedPart(shiny ? 'shinyTP' : 'steelTP');
  if (sword) return sword;
  return cached('sword' + (shiny ? 1 : 0), () => {
    const b = new GB(), C = swordCol(shiny);
    b.blade(0.5, 0.095, 0.03, 0, { y0: 0.09, olFrom: 0.115, tipLen: 0.15, colorFn: C.blade, glow: C.glow });
    b.rbox(0.18, 0.05, 0.058, C.guard, { y: 0.09, radius: 0.024, glow: shiny ? 0.15 : 0 });
    b.cyl(0.024, 0.024, 0.105, C.grip, { y: 0.022, seg: 8 });
    // a small pommel tucked under the fist: swinging, the sword lies in line with his short arm and a long hilt reached
    // back under his capelet
    b.sphere(0.026, C.pommel, { y: -0.045, ws: 10, hs: 8, glow: shiny ? 0.4 : 0 });
    return b.build();
  });
}

export function pipDef() {
  return cached('pip', () => {
    const G1 = 0x7aa63a, G2 = 0x8fbf45, SKIN = 0xffdcbf, CREAM = 0xf3e3c3, BROWN = 0x7a4a2e;
    const legL = new GB(), legR = new GB(), body = new GB(), head = new GB(), armL = new GB(), armR = new GB();
    for (const [b, x] of [[legL, 0.085], [legR, -0.085]]) {
      b.capsule(0.06, 0.07, BROWN, { x, y: 0.09 });
      b.sphere(0.065, 0x5a3420, { x, y: 0.04, z: 0.025, sy: 0.6, sz: 1.3, ws: 10, hs: 6 });
      b.cyl(0.055, 0.06, 0.06, CREAM, { x, y: 0.19, seg: 10 });
    }
    // torso: tunic + belt + capelet
    body.lathe([[0, 0.16], [0.17, 0.16], [0.16, 0.24], [0.13, 0.4], [0.115, 0.5], [0, 0.52]], CREAM, { seg: 16 });
    body.torus(0.145, 0.025, 0x7a4a2a, { y: 0.29, rx: Math.PI / 2, ts: 18, rs: 5, outline: false });
    body.rbox(0.06, 0.05, 0.02, 0xe8b84a, { y: 0.29, z: 0.15, radius: 0.01, outline: false, glow: 0.15 });
    body.add(new THREE.ConeGeometry(0.24, 0.24, 16, 1, true), G1, { y: 0.42, z: -0.01, side: 0 });
    body.cone(0.24, 0.02, G1, { y: 0.305, seg: 16, outline: false });
    body.sphere(0.04, 0x9ad04e, { y: 0.47, z: 0.13, sx: 1.4, sy: 0.6, rz: 0.4, ws: 8, hs: 5, outline: false });
    // head
    const hy = 0.68;
    head.sphere(0.2, SKIN, { y: hy - 0.02, z: 0.06, ws: 20, hs: 14 });
    head.sphere(0.24, G1, { y: hy + 0.03, z: -0.03, ws: 20, hs: 14 });
    head.torus(0.18, 0.035, G2, { y: hy - 0.01, z: 0.165, ts: 22, rs: 6, sx: 1.05 });
    for (const sd of [-1, 1]) {
      head.cone(0.08, 0.18, G1, { x: sd * 0.14, y: hy + 0.25, z: -0.02, rz: -sd * 0.38, seg: 10 });
      head.cone(0.05, 0.12, 0xf0a060, { x: sd * 0.135, y: hy + 0.235, z: 0.012, rz: -sd * 0.38, seg: 8, sz: 0.5, outline: false });
    }
    // bangs
    for (const [x, rz] of [[-0.09, 0.5], [0, 0], [0.09, -0.5], [-0.15, 0.9], [0.15, -0.9]]) head.sphere(0.07, 0x8b5a2b, { x, y: hy + 0.105 - Math.abs(x) * 0.5, z: 0.16 - Math.abs(x) * 0.25, sx: 0.9, sy: 0.6, sz: 0.55, rz, ws: 10, hs: 6, outline: false });
    // sprout
    head.cyl(0.012, 0.016, 0.1, 0x5a9a3a, { y: hy + 0.29, seg: 6, outline: false });
    head.sphere(0.06, 0x8fd14f, { x: 0.045, y: hy + 0.34, sx: 1.25, sy: 0.4, rz: 0.5, ws: 10, hs: 6 });
    head.sphere(0.06, 0x8fd14f, { x: -0.045, y: hy + 0.34, sx: 1.25, sy: 0.4, rz: -0.5, ws: 10, hs: 6 });
    face(head, { y: hy - 0.02, z: 0.235, dx: 0.075, r: 0.034, by: hy - 0.08, bdx: 0.12, bz: 0.215, mouthY: hy - 0.1, mouthR: 0.02 });
    // arms
    for (const [b, sd] of [[armL, 1], [armR, -1]]) {
      b.capsule(0.048, 0.1, CREAM, { x: sd * 0.2, y: 0.36, rz: sd * 0.35 });
      b.sphere(0.052, SKIN, { x: sd * 0.235, y: 0.28, ws: 10, hs: 8 });
    }
    return buildRig([
      { name: 'body', pivot: [0, 0.2, 0], b: body },
      { name: 'legL', pivot: [0.085, 0.19, 0], b: legL },
      { name: 'legR', pivot: [-0.085, 0.19, 0], b: legR },
      { name: 'head', parent: 'body', pivot: [0, 0.5, 0], b: head },
      { name: 'armL', parent: 'body', pivot: [0.16, 0.44, 0], b: armL },
      { name: 'armR', parent: 'body', pivot: [-0.16, 0.44, 0], b: armR },
    ]);
  });
}

// ---------------------------------------------------------------- enemies
export function enemyDef(type) {
  return cached('enemy_' + type, () => {
    switch (type) {
      case 'slime': {
        const body = new GB(), face_ = new GB();
        const painted = addPaintedPart(body, 'slime_body');
        if (!painted) {
          const sl = new THREE.Color(0x8cc63a), sl2 = new THREE.Color(0xc8ec7a), t = new THREE.Color();
          body.sphere(0.38, 0, { y: 0.3, sy: 0.82, sx: 1.08, sz: 1.0, ws: 22, hs: 14, colorFn: (x, y, z, nx, ny) => t.copy(sl).lerp(sl2, Math.max(0, ny) * 0.8).getHex() });
          body.sphere(0.15, 0xe8ffd0, { x: -0.16, y: 0.48, z: 0.14, sx: 1.3, sy: 0.55, sz: 0.6, rz: 0.5, outline: false, glow: 0.4 });
        }
        if (!addPaintedPart(face_, 'slime_face')) {
          face_.cyl(0.012, 0.012, 0.08, 0x5a7a2a, { y: 0.63, seg: 5, outline: false });
          face_.sphere(0.1, 0x6fb03a, { x: 0.06, y: 0.68, sx: 1.3, sy: 0.25, rz: -0.35, ws: 10, hs: 5 });
          face(face_, { y: 0.34, z: 0.33, dx: 0.1, r: 0.045, bz: 0.32, by: 0.27, bdx: 0.18, mouthY: 0.24, mouthR: 0.03 });
        }
        return buildRig([{ name: 'body', pivot: [0, 0, 0], b: body, transparent: !painted }, { name: 'face', parent: 'body', pivot: [0, 0, 0], b: face_ }]);
      }
      case 'mushroom': {
        const body = new GB(), cap = new GB(), legL = new GB(), legR = new GB();
        if (!addPaintedPart(body, 'mushroom_body')) {
          body.lathe([[0, 0.1], [0.24, 0.1], [0.27, 0.25], [0.24, 0.45], [0.18, 0.55], [0, 0.56]], 0xf6dcb8, { seg: 16 });
          face(body, { y: 0.34, z: 0.25, dx: 0.085, r: 0.038, angry: true, smile: false, by: 0.27, bdx: 0.16, bz: 0.23 });
          body.torus(0.03, 0.01, INK, { y: 0.23, z: 0.26, arc: Math.PI, ts: 8, rs: 4, outline: false });
        }
        if (!addPaintedPart(cap, 'mushroom_cap')) {
          cap.sphere(0.38, 0xe2574c, { y: 0.52, sy: 0.72, t1: Math.PI * 0.58, ws: 18, hs: 10 });
          cap.lathe([[0.36, 0], [0.25, 0.06], [0, 0.08]], 0xf0d0a8, { y: 0.49, seg: 16 });
          for (const [a, th, r] of [[0, 0.5, 0.11], [1.6, 0.7, 0.09], [3.1, 0.6, 0.1], [4.5, 0.75, 0.09], [0.8, 1.1, 0.07], [2.4, 1.15, 0.07], [5.4, 0.25, 0.08]]) {
            cap.sphere(r * 0.85, 0xffe9d0, { x: Math.sin(a) * Math.sin(th) * 0.38, y: 0.52 + Math.cos(th) * 0.38 * 0.72, z: Math.cos(a) * Math.sin(th) * 0.38, sy: 0.35, rx: Math.cos(a) * th, rz: -Math.sin(a) * th, ws: 8, hs: 5, outline: false });
          }
        }
        for (const [b, x] of [[legL, 0.11], [legR, -0.11]]) {
          if (!addPaintedPart(b, x > 0 ? 'mushroom_legL' : 'mushroom_legR')) b.sphere(0.09, 0x8a5a3a, { x, y: 0.06, z: 0.03, sy: 0.7, sz: 1.2, ws: 10, hs: 8 });
        }
        return buildRig([
          { name: 'body', pivot: [0, 0.1, 0], b: body }, { name: 'cap', parent: 'body', pivot: [0, 0.5, 0], b: cap },
          { name: 'legL', pivot: [0.11, 0.1, 0], b: legL }, { name: 'legR', pivot: [-0.11, 0.1, 0], b: legR },
        ]);
      }
      case 'bat': {
        const body = new GB(), wl = new GB(), wr = new GB();
        if (!addPaintedPart(body, 'bat_body')) {
          body.sphere(0.24, 0x7a5a8c, { y: 0, ws: 16, hs: 12 });
          body.sphere(0.16, 0x9a7aac, { y: -0.04, z: 0.12, sy: 0.9, sz: 0.5, outline: false });
          for (const sd of [-1, 1]) {
            body.cone(0.11, 0.26, 0x7a5a8c, { x: sd * 0.14, y: 0.24, rz: -sd * 0.35, seg: 8 });
            body.cone(0.065, 0.17, 0xf0a0b0, { x: sd * 0.135, y: 0.22, z: 0.035, rz: -sd * 0.35, seg: 8, sz: 0.4, outline: false });
            body.cone(0.02, 0.05, 0xffffff, { x: sd * 0.035, y: -0.09, z: 0.2, rx: Math.PI, seg: 4, outline: false });
          }
          face(body, { y: 0.03, z: 0.21, dx: 0.075, r: 0.035, by: -0.03, bdx: 0.13, bz: 0.19, smile: false });
        }
        for (const [b, sd] of [[wl, 1], [wr, -1]]) {
          if (addPaintedPart(b, sd === 1 ? 'bat_wingL' : 'bat_wingR')) continue;
          const wing = new THREE.Shape();
          wing.moveTo(0, 0.06); wing.lineTo(sd * 0.5, 0.16); wing.lineTo(sd * 0.6, -0.05); wing.quadraticCurveTo(sd * 0.48, 0.0, sd * 0.42, -0.12); wing.quadraticCurveTo(sd * 0.32, -0.04, sd * 0.24, -0.13); wing.quadraticCurveTo(sd * 0.14, -0.05, 0, -0.08); wing.closePath();
          b.shape(wing, 0.015, 0x8d6aa0, { x: sd * 0.16, bevel: 0.006 });
          b.cyl(0.015, 0.015, 0.5, 0x5a3a6c, { x: sd * 0.42, y: 0.11, rz: Math.PI / 2 - sd * 0.2, seg: 4, outline: false });
        }
        return buildRig([{ name: 'body', pivot: [0, 0, 0], b: body }, { name: 'wingL', parent: 'body', pivot: [0.16, 0.02, 0], b: wl }, { name: 'wingR', parent: 'body', pivot: [-0.16, 0.02, 0], b: wr }]);
      }
      case 'bee': {
        const body = new GB(), wl = new GB(), wr = new GB();
        if (!addPaintedPart(body, 'bee_body')) {
          body.sphere(0.25, 0, { ws: 20, hs: 14, colorFn: (x, y, z) => (z < -0.04 && Math.floor((z + 0.4) * 11) % 2 === 0 ? 0x3a2a20 : 0xffc93c) });
          body.cone(0.05, 0.12, 0x3a2a20, { z: -0.28, rx: -Math.PI / 2, seg: 6 });
          for (const sd of [-1, 1]) {
            body.cyl(0.01, 0.01, 0.2, 0x3a2a20, { x: sd * 0.08, y: 0.27, z: 0.08, rz: -sd * 0.3, seg: 4, outline: false });
            body.sphere(0.035, 0xffb020, { x: sd * 0.11, y: 0.37, z: 0.08, ws: 8, hs: 6 });
          }
          face(body, { y: 0.03, z: 0.23, dx: 0.08, r: 0.034, by: -0.03, bdx: 0.14, bz: 0.21, mouthR: 0.022, mouthY: -0.05 });
        }
        for (const [b, sd] of [[wl, 1], [wr, -1]]) {
          if (!addPaintedPart(b, sd > 0 ? 'bee_wingL' : 'bee_wingR')) b.sphere(0.16, 0xf0f6ff, { x: sd * 0.14, y: 0.08, sx: 1.0, sy: 0.12, sz: 0.62, rz: sd * 0.5, glow: 0.35, ws: 12, hs: 6 });
        }
        return buildRig([{ name: 'body', pivot: [0, 0, 0], b: body }, { name: 'wingL', parent: 'body', pivot: [0.06, 0.2, -0.04], b: wl }, { name: 'wingR', parent: 'body', pivot: [-0.06, 0.2, -0.04], b: wr }]);
      }
      case 'crab': {
        const body = new GB(), cl = new GB(), cr = new GB(), legs = new GB();
        if (!addPaintedPart(body, 'crab_body')) {
          body.sphere(0.36, 0xf07a3a, { y: 0.3, sy: 0.55, sz: 0.8, ws: 18, hs: 12 });
          body.sphere(0.28, 0xffc890, { y: 0.24, z: 0.08, sy: 0.4, sz: 0.65, outline: false });
          for (const sd of [-1, 1]) {
            body.cyl(0.025, 0.03, 0.2, 0xf07a3a, { x: sd * 0.12, y: 0.52, z: 0.1, seg: 6 });
            body.sphere(0.075, 0xffffff, { x: sd * 0.12, y: 0.63, z: 0.11, ws: 10, hs: 8 });
            body.sphere(0.04, INK, { x: sd * 0.12, y: 0.635, z: 0.17, ws: 8, hs: 6, outline: false });
            body.sphere(0.015, 0xffffff, { x: sd * 0.12 + 0.012, y: 0.65, z: 0.205, glow: 1, ws: 6, hs: 4, outline: false });
            body.sphere(0.045, 0xff9f9f, { x: sd * 0.2, y: 0.32, z: 0.25, sz: 0.3, sy: 0.6, ws: 8, hs: 5, outline: false });
          }
          body.torus(0.04, 0.012, INK, { y: 0.3, z: 0.29, arc: Math.PI, rz: Math.PI, ts: 8, rs: 4, outline: false });
        }
        if (!addPaintedPart(legs, 'crab_legs')) for (const sd of [-1, 1]) {
          for (let k = 0; k < 3; k++) legs.cyl(0.025, 0.02, 0.32, 0xe06a2a, { x: sd * (0.33 + k * 0.02), y: 0.14, z: -0.15 + k * 0.13, rz: sd * 0.9, seg: 5 });
        }
        for (const [b, sd] of [[cl, 1], [cr, -1]]) {
          if (addPaintedPart(b, sd === 1 ? 'crab_clawL' : 'crab_clawR')) continue;
          b.cyl(0.04, 0.05, 0.22, 0xf07a3a, { x: sd * 0.4, y: 0.4, z: 0.12, rz: sd * 0.6, seg: 6 });
          b.sphere(0.13, 0xf07a3a, { x: sd * 0.5, y: 0.55, z: 0.15, sy: 0.85, ws: 12, hs: 10 });
          b.cone(0.06, 0.17, 0xf58a4a, { x: sd * 0.53, y: 0.7, z: 0.2, rx: 0.3, seg: 6 });
          b.cone(0.05, 0.14, 0xf58a4a, { x: sd * 0.44, y: 0.69, z: 0.2, rx: 0.3, rz: sd * 0.3, seg: 6 });
        }
        return buildRig([{ name: 'body', pivot: [0, 0, 0], b: body }, { name: 'legs', parent: 'body', pivot: [0, 0.15, 0], b: legs }, { name: 'clawL', parent: 'body', pivot: [0.35, 0.38, 0.1], b: cl }, { name: 'clawR', parent: 'body', pivot: [-0.35, 0.38, 0.1], b: cr }]);
      }
      case 'snowpuff': {
        const body = new GB(), top = new GB();
        if (!addPaintedPart(body, 'snowpuff_body')) {
          const puffs = [[0, 0.35, 0, 0.32], [0.22, 0.3, 0.05, 0.22], [-0.22, 0.3, 0.05, 0.22], [0.15, 0.5, -0.05, 0.2], [-0.15, 0.52, -0.05, 0.2], [0, 0.18, 0.05, 0.22], [0.25, 0.42, -0.12, 0.18], [-0.25, 0.42, -0.12, 0.18], [0, 0.55, 0.08, 0.2]];
          const wc = new THREE.Color(0xdbe8f8), wc2 = new THREE.Color(0xffffff), t = new THREE.Color();
          for (const [x, y, z, r] of puffs) body.sphere(r, 0, { x, y, z, ws: 14, hs: 10, colorFn: (a, b2, c, nx, ny) => t.copy(wc).lerp(wc2, ny * 0.5 + 0.5).getHex() });
          face(body, { y: 0.36, z: 0.3, dx: 0.09, r: 0.036, angry: true, blushCol: 0x9cc8f0, by: 0.3, bdx: 0.16, bz: 0.29, mouthY: 0.27, mouthR: 0.025 });
          for (const [x, y, r] of [[0.05, 0.02, 0.05], [-0.06, -0.06, 0.035], [0.02, -0.12, 0.025]]) body.sphere(r, 0xffffff, { x, y, z: 0.05, ws: 8, hs: 6 });
        }
        if (!addPaintedPart(top, 'snowpuff_top')) {
          top.add(new THREE.OctahedronGeometry(0.1, 0), 0xa8e0ff, { y: 0.78, sy: 1.7, flat: true, glow: 0.35 });
          top.add(new THREE.OctahedronGeometry(0.06, 0), 0xc8f0ff, { x: 0.08, y: 0.72, rz: -0.6, sy: 1.6, flat: true, glow: 0.35 });
          top.add(new THREE.OctahedronGeometry(0.06, 0), 0xc8f0ff, { x: -0.08, y: 0.72, rz: 0.6, sy: 1.6, flat: true, glow: 0.35 });
        }
        return buildRig([{ name: 'body', pivot: [0, 0, 0], b: body }, { name: 'top', parent: 'body', pivot: [0, 0.7, 0], b: top }]);
      }
      // S-058, creatures.md#enemy-dimling: an upside-down teardrop with a round pale face and an unlit wick, 0.6 m tall,
      // its tail's tip at the origin (js/ai/ghost.js floats it, sways the tail and lights the wick)
      case 'dimling': {
        const body = new GB(), tail = new GB(), wick = new GB();
        const R = 0.26, SY = 0.88, CY = 0.32, J = 0.72;   // the body's radius, squash and centre; the tail joins it J rad under its waist
        const shell = paintedPart('dimling_body'), tipPart = paintedPart('dimling_tail'), wickPart = paintedPart('dimling_wick');
        // Only the wick wears the opaque material. Its neighbours share the translucent one.
        if (shell && tipPart && wickPart) return buildRig([
          { name: 'body', pivot: [0, CY, 0], made: shell, transparent: 0.85, noShadow: true },
          { name: 'tail', parent: 'body', pivot: [0, 0.015, -0.13], made: { ...tipPart, afterBody: true }, transparent: 0.85, noShadow: true },
          { name: 'wick', parent: 'body', pivot: [0, CY + R * SY, 0], made: { ...wickPart, afterBody: true }, noShadow: true },
        ]);
        // its lilac-grey (#b9b3d6) is painted bluer, darker toward the tail: the only light it is seen in is warm lamplight
        const top = new THREE.Color(0xaaa2e0), tip = new THREE.Color(0x8478c4), t = new THREE.Color();
        const shade = (x, y) => t.copy(tip).lerp(top, clamp((y - 0.04) / 0.36, 0, 1)).getHex();
        body.sphere(R, 0, { y: CY, sy: SY, ws: 17, hs: 8, t1: Math.PI / 2 + J + 0.12, colorFn: shade, glow: 0.28 });
        // the face: a cap of a slightly larger sphere, looking along +z; two dot eyes with a glint each
        body.sphere(R + 0.008, 0xece8ff, { y: CY, rx: Math.PI / 2, sz: SY, ws: 16, hs: 2, t1: 0.74, glow: 0.35, outline: false });
        for (const sd of [-1, 1]) {
          body.sphere(0.03, 0x2a2440, { x: sd * 0.075, y: CY + 0.02, z: 0.252, sy: 1.35, sz: 0.5, ws: 6, hs: 4, outline: false });
          body.add(new THREE.CircleGeometry(0.01, 5), 0xffffff, { x: sd * 0.075 + 0.009, y: CY + 0.037, z: 0.2665, glow: 1, outline: false });
        }
        // the tail: from the body's underside to a soft tip, down and back
        const jy = CY - R * SY * Math.sin(J), jr = R * Math.cos(J), pts = [[0, 0], [0.2, 0.19], [0.5, 0.51], [0.82, 0.845], [1.1, 1.06]];
        const g = new THREE.LatheGeometry(pts.map(([y, r]) => new THREE.Vector2(r * jr, y * jy)), 10), P = g.attributes.position;
        for (let i = 0; i < P.count; i++) { const k = 1 - Math.min(1, P.getY(i) / jy); P.setZ(i, P.getZ(i) - 0.13 * k * k); }
        tail.add(g, 0, { colorFn: shade, glow: 0.28 });
        const wy = CY + R * SY;
        wick.tube([[0, wy - 0.01, 0], [-0.004, wy + 0.035, 0], [0.018, wy + 0.062, 0.004]], 0.014, 0x8a86b0, { tseg: 3, rs: 4, outline: false });
        return buildRig([
          { name: 'body', pivot: [0, CY, 0], b: body, transparent: 0.85, noShadow: true },
          { name: 'tail', parent: 'body', pivot: [0, jy, 0], b: tail, transparent: 0.85, noShadow: true },
          { name: 'wick', parent: 'body', pivot: [0, CY + R * SY, 0], b: wick, noShadow: true },
        ]);
      }
      // S-089, creatures.md#enemy-sizzle-beetle: a dome shell with a gold rim and seam, a small round head with big eyes, six
      // stubby legs in two sets of three, a belly that glows by itself (js/ai/charger.js poses it, by its nodes); 0.55 m tall, 0.9 m long
      case 'enemy_sizzle_beetle': {
        const painted = paintedRig('beetle', [
          { name: 'body', pivot: [0, 0, 0] }, { name: 'belly', parent: 'body', pivot: [0, 0.205, 0], own: true, noShadow: true }, { name: 'head', parent: 'body', pivot: [0, 0.23, 0.25] },
          { name: 'legsA', parent: 'body', pivot: [0, 0.16, 0], noShadow: true }, { name: 'legsB', parent: 'body', pivot: [0, 0.16, 0], noShadow: true },
        ]);
        if (painted) return painted;
        const shell = new GB(), belly = new GB(), head = new GB(), A = new GB(), B = new GB();
        const V = 0x2b2238, GOLD = 0xf2b45a, LEG = 0x4a3a50, R = 0.36, Y = 0.205, SZ = 1, H = 0.95;
        // the shell: black-violet, a sheen of dusk toward the top so its round reads against black sand
        const lo = new THREE.Color(V), hi = new THREE.Color(0x65528a), t = new THREE.Color();
        shell.sphere(R, 0, { y: Y, sy: H, sz: SZ, ws: 18, hs: 6, t1: Math.PI / 2, colorFn: (x, y, z, nx, ny) => t.copy(lo).lerp(hi, 0.12 + 0.6 * clamp(ny, 0, 1) ** 3).getHex() });
        shell.torus(R + 0.008, 0.032, GOLD, { y: Y + 0.012, rx: Math.PI / 2, sy: SZ, ts: 20, rs: 4, glow: 0.12 });
        const seam = [];
        for (let i = 0; i <= 5; i++) { const a = 0.32 + (i / 5) * 2.35; seam.push([0, Y + Math.sin(a) * (R * H + 0.002), Math.cos(a) * R * SZ * 1.004]); }
        shell.tube(seam, 0.011, GOLD, { tseg: 7, rs: 3, outline: false, glow: 0.12 });
        // the belly: a warm round lamp under it, seen as a glowing band below the rim and whole when it is on its back
        belly.lathe([[0, Y - 0.17], [0.19, Y - 0.16], [0.313, Y - 0.115], [0.351, Y - 0.055], [0.346, Y]], 0xec5c20, { sz: SZ, seg: 12, glow: 0.55, outline: false });
        // the head
        const hy = 0.245, hz = 0.33, C = 0x5d4a68;
        head.sphere(0.158, C, { y: hy, z: hz, sy: 0.94, ws: 12, hs: 7 });
        for (const sd of [-1, 1]) {
          dome(head, 0.055, 0xfff3d8, { x: sd * 0.071, y: hy + 0.02, z: hz + 0.108, sy: 1.12, deep: 0.05, ws: 9, glow: 0.25 });
          dome(head, 0.036, 0x1d1626, { x: sd * 0.066, y: hy + 0.016, z: hz + 0.135, sy: 1.16, deep: 0.034 });
          head.add(new THREE.CircleGeometry(0.013, 6), 0xffffff, { x: sd * 0.066 + 0.011, y: hy + 0.034, z: hz + 0.1675, glow: 1, outline: false });
          dome(head, 0.032, 0xff9f8a, { x: sd * 0.112, y: hy - 0.042, z: hz + 0.098, ry: sd * 0.7, sy: 0.65, deep: 0.02, ws: 6, hs: 1 });
          head.tube([[sd * 0.05, hy + 0.13, hz + 0.03], [sd * 0.09, hy + 0.205, hz + 0.06], [sd * 0.14, hy + 0.23, hz + 0.105]], 0.013, LEG, { tseg: 3, rs: 3, outline: false });
          head.sphere(0.028, GOLD, { x: sd * 0.143, y: hy + 0.232, z: hz + 0.108, ws: 5, hs: 3, glow: 0.2 });
        }
        head.torus(0.026, 0.007, 0x1d1626, { y: hy - 0.05, z: hz + 0.148, rx: 0.3, arc: Math.PI, rz: Math.PI, ts: 5, rs: 3, outline: false });
        // the legs: front and back of one side go with the middle of the other
        for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) {
          const b = (sd > 0) === (k !== 1) ? A : B, z = 0.21 - k * 0.21;
          b.add(new THREE.CapsuleGeometry(0.046, 0.1, 2, 5), LEG, { x: sd * 0.315, y: 0.092, z, rz: sd * 0.55, rx: k === 0 ? -0.3 : k === 2 ? 0.3 : 0 });
        }
        return buildRig([
          { name: 'body', pivot: [0, 0, 0], b: shell }, { name: 'belly', parent: 'body', pivot: [0, Y, 0], b: belly, own: true, noShadow: true },
          { name: 'head', parent: 'body', pivot: [0, 0.23, 0.25], b: head },
          { name: 'legsA', parent: 'body', pivot: [0, 0.16, 0], b: A, noShadow: true }, { name: 'legsB', parent: 'body', pivot: [0, 0.16, 0], b: B, noShadow: true },
        ]);
      }
      // S-089, creatures.md#enemy-coco-clonk: a ball of a monkey, cream-faced, round-eared, under half a coconut with a teal
      // leaf tuft; 0.7 m (js/ai/lobber.js poses its arms and puts the coconut in them)
      case 'enemy_coco_clonk': {
        const painted = paintedRig('coco', [
          { name: 'body', pivot: [0, 0, 0] }, { name: 'hat', parent: 'body', pivot: [0, 0.441, 0] },
          { name: 'armL', parent: 'body', pivot: [0.187, 0.319, 0.02] }, { name: 'armR', parent: 'body', pivot: [-0.187, 0.319, 0.02] },
          { name: 'tail', parent: 'body', pivot: [0, 0.109, -0.173], noShadow: true },
        ]);
        if (painted) return painted;
        const body = new GB(), hat = new GB(), aL = new GB(), aR = new GB(), tail = new GB();
        const FUR = 0xb07a4a, FACE = 0xf3d7b0, EYE = 0x2a2440, SHELL = 0x6b4a2e, LEAF = 0x3fa79a;
        const dark = new THREE.Color(0x9a6638), light = new THREE.Color(0xc48c58), t = new THREE.Color();
        const fur = (x, y, z, nx, ny) => t.copy(dark).lerp(light, clamp(ny * 0.5 + 0.55, 0, 1)).getHex();
        body.sphere(0.225, 0, { y: 0.225, sy: 0.94, ws: 12, hs: 7, colorFn: fur });                          // the round belly
        body.sphere(0.215, 0, { y: 0.43, sx: 1.08, sy: 0.92, ws: 12, hs: 7, colorFn: fur });                  // the head sits right on it
        dome(body, 0.13, 0xd9a878, { y: 0.2, z: 0.12, deep: 0.115 });                                 // a paler tummy
        // the face: two cream rounds and a muzzle, big dark eyes (a little light of its own, to be seen by at night)
        for (const sd of [-1, 1]) {
          dome(body, 0.112, FACE, { x: sd * 0.06, y: 0.428, z: 0.132, deep: 0.09, ws: 9, glow: 0.28 });
          dome(body, 0.037, EYE, { x: sd * 0.076, y: 0.437, z: 0.202, sy: 1.25, deep: 0.024 });
          body.add(new THREE.CircleGeometry(0.0135, 6), 0xffffff, { x: sd * 0.076 + 0.011, y: 0.456, z: 0.2255, glow: 1, outline: false });
          dome(body, 0.033, 0xff9f8a, { x: sd * 0.13, y: 0.39, z: 0.18, ry: sd * 0.5, sy: 0.65, deep: 0.02, ws: 6, hs: 1 });
          body.sphere(0.074, FUR, { x: sd * 0.24, y: 0.425, z: 0.01, sz: 0.55, ws: 7, hs: 4 });                 // round ears
          dome(body, 0.046, FACE, { x: sd * 0.246, y: 0.425, z: 0.044, deep: 0.014, ws: 7, hs: 1 });
          body.sphere(0.075, 0x9a6638, { x: sd * 0.105, y: 0.045, z: 0.055, sy: 0.62, sz: 1.3, ws: 6, hs: 4 });      // feet
        }
        dome(body, 0.09, FACE, { y: 0.376, z: 0.16, sx: 1.08, sy: 0.7, deep: 0.066, ws: 9, glow: 0.28 });
        body.torus(0.024, 0.007, 0x5a3420, { y: 0.38, z: 0.227, arc: Math.PI, rz: Math.PI, ts: 5, rs: 3, outline: false });
        // the hat: half a coconut, its white rim, a tuft of three leaves
        hat.sphere(0.226, 0, { y: 0.485, sx: 1.06, sy: 0.8, ws: 12, hs: 4, t1: Math.PI / 2, colorFn: (x, y, z) => (Math.sin(Math.atan2(x, z) * 7) > 0.4 ? 0x82603e : SHELL) });
        hat.torus(0.226, 0.02, 0xf6ead6, { y: 0.485, rx: Math.PI / 2, sx: 1.06, ts: 12, rs: 3, outline: false, glow: 0.2 });
        for (const [a, l] of [[0, 1], [2.2, 0.85], [-2.2, 0.85]]) hat.sphere(0.07, LEAF, { x: Math.sin(a) * 0.055, y: 0.7, z: Math.cos(a) * 0.045, sx: 0.4, sy: l, sz: 0.24, rz: -Math.sin(a) * 0.75, rx: Math.cos(a) * 0.25, ws: 5, hs: 4, glow: 0.08 });
        for (const [b, sd] of [[aL, 1], [aR, -1]]) {
          b.add(new THREE.CapsuleGeometry(0.046, 0.17, 2, 5), 0, { x: sd * 0.225, y: 0.255, colorFn: fur });
          b.sphere(0.056, FACE, { x: sd * 0.225, y: 0.13, ws: 6, hs: 4 });
        }
        tail.tube([[0, 0.12, -0.19], [0.02, 0.1, -0.31], [0.05, 0.2, -0.38], [0.03, 0.3, -0.34], [0.0, 0.29, -0.28]], 0.024, FUR, { tseg: 6, rs: 4 });
        // drawn 0.77 m tall to the tip of its leaves: K makes it 0.7 m, as its GLB will be
        const K = 0.91, sm = (b) => new GB().merge(b, { s: K });
        return buildRig([
          { name: 'body', pivot: [0, 0, 0], b: sm(body) }, { name: 'hat', parent: 'body', pivot: [0, 0.485 * K, 0], b: sm(hat) },
          { name: 'armL', parent: 'body', pivot: [0.205 * K, 0.35 * K, 0.02], b: sm(aL) }, { name: 'armR', parent: 'body', pivot: [-0.205 * K, 0.35 * K, 0.02], b: sm(aR) },
          { name: 'tail', parent: 'body', pivot: [0, 0.12 * K, -0.19 * K], b: sm(tail), noShadow: true },
        ]);
      }
    }
    // S-042 the mimic's disguise (js/ai/mimic.js): the shipped chest (props.js chestParts, the coin chest) with its lid on
    // a hinge node and two tiny eye glints peeking from under the lid (the mimic shows them only inside light)
    if (type === 'mimic_chest') return mimicChestRig();
    // the debug test species (S-041, js/ai/test-species.js; ?debug only): a blob in their archetype's tint
    const d = ENEMY[type];
    if (d && d.realm === 'debug' && Number.isInteger(d.tint)) return blobRig(d.tint);
    return null;
  });
}
/** the mimic's chest rig: body, lid (hinged at its back-top edge, like scatter.buildChests) and eyes */
export function mimicChestRig() {
  const p = chestParts(false), hinge = CHEST.hinge;
  // the lid is authored round its hinge: moved into model space so the rig's pivot puts it back
  for (const g of [p.lid.geo, p.lid.ol]) if (g) { g.translate(hinge[0], hinge[1], hinge[2]); g.computeBoundingSphere(); g.computeBoundingBox(); }
  const eyes = new GB();
  for (const sd of [-1, 1]) eyes.sphere(0.035, 0xfff3a0, { x: sd * 0.2, y: 0.53, z: 0.365, sy: 0.7, glow: 1, ws: 8, hs: 6, outline: false });
  const built = (b) => ({ build: () => b });
  return buildRig([
    { name: 'body', pivot: [0, 0, 0], b: built(p.body) },
    { name: 'lid', parent: 'body', pivot: hinge, b: built(p.lid) },
    { name: 'eyes', parent: 'body', pivot: [0, 0.53, 0.36], b: eyes, noShadow: true },
  ]);
}
/** a 0.8 m rounded blob of one colour with two dot eyes (the debug test species) */
export function blobRig(color) {
  const body = new GB(), face_ = new GB();
  body.sphere(0.4, color, { y: 0.38, sy: 0.95, ws: 20, hs: 14 });
  face(face_, { y: 0.5, z: 0.365, dx: 0.12, r: 0.05, blush: false, smile: false });
  return buildRig([{ name: 'body', pivot: [0, 0, 0], b: body }, { name: 'face', parent: 'body', pivot: [0, 0, 0], b: face_ }]);
}

// ---------------------------------------------------------------- NPCs
// Mesh origins are joints, in metres relative to their parents. Keep the
// painted face on the head and omit inlays and embroidery from the ink hull.
const kitHulls = new WeakMap();
function kitHull(geo) {
  if (!kitHulls.has(geo)) {
    const { position, _ink } = geo.attributes, indices = geo.index.array;
    const ink = [];
    for (let i = 0; i < indices.length; i += 3) {
      if (_ink.getX(indices[i])) ink.push(indices[i], indices[i + 1], indices[i + 2]);
    }
    const hull = new THREE.BufferGeometry().setAttribute('position', position).setIndex(ink);
    kitHulls.set(geo, outlineGeometry([hull]));
  }
  return kitHulls.get(geo);
}

export function villagerRig(def, scene) {
  const names = ['body', 'head', 'armL', 'armR'];
  const parents = { body: 'root', pouch: 'head', extra: 'body', tip: 'extra', pad: 'root' };
  const look = NPC_LOOKS[def.id];
  if (look?.acc.includes('rod')) names.push('pouch', 'extra', 'tip');
  if (look?.acc.includes('lilyPad')) names.push('pad');
  const parts = names.map(name => scene?.getObjectByName(def.id + '_' + name));
  const map = parts[1]?.material?.map;
  if (!map || !parts[1].geometry?.attributes.uv || parts.some(p => !p?.geometry?.index ||
      !p.geometry.attributes.color || !p.geometry.attributes._ink || !p.geometry.attributes._glow)) {
    const own = npcDef(def.id), rig = instRig(own, own.scale < 0.5 ? { outline: 'tiny' } : {});   // (a line as thick as everybody's would drown a frog of 12 cm: S-077)
    if (own.scale) rig.root.scale.setScalar(own.scale);
    return rig;
  }
  const root = new THREE.Group(), nodes = { root };
  // Like frogDef, weld the tiny hull at authoring size and shrink the whole rig.
  root.scale.setScalar(look?.scale ?? 1);
  const line = sharedOutline(look?.h < 0.5 ? 'tiny' : 'char');
  const cloth = toonMat({ glow: true }), face = toonMat({ map, glow: true });
  for (const [i, src] of parts.entries()) {
    const lily = names[i] === 'pad' && cached('pad_lily', () => paintedPart('puddle_pad_lily')), geo = lily ? lily.geo : src.geometry;   // (his pad, the grotto's own flower on it: kit_grotto)
    if (!lily) geo.setAttribute('glow', geo.attributes._glow);
    const joint = new THREE.Mesh(geo, names[i] === 'head' ? face : cloth);
    joint.position.copy(src.position);
    joint.castShadow = true;
    const outline = new THREE.Mesh(lily ? lily.ol : kitHull(geo), line);
    outline.raycast = () => {};
    joint.add(outline);
    joint.name = names[i];
    nodes[parents[names[i]] || 'body'].add(joint);
    nodes[names[i]] = joint;
  }
  // The new face maps reserve a white swatch for vertex-coloured parts in the distant mesh.
  const stillPaint = look?.rig === 'bird' || look?.rig === 'frog' ? { cloth, face } : null;
  return { root, nodes, mats: [cloth, face], painted: true, stillPaint };
}

// ---------------------------------------------------------------- the rig families (S-068a on; cast.md "Rig families")
/** the bird rig family: a pear of a body on two webbed feet, a round head, wings for arms. `look`: a js/content/looks.js record. It is built
 *  about 1.3 m tall and scaled to look.h. Nodes: body > head > pouch (a pelican's, which bobs as she talks), armL, armR, extra (the rod on her
 *  back) > tip (its top, which twitches as the reel clicks: js/npcs.js) */
export function birdDef(look) {
  const hex = (c) => new THREE.Color(c).getHex(), P = Object.fromEntries(Object.entries(look.pal).map(([k, c]) => [k, hex(c)])), wears = (x) => look.acc.includes(x);
  const c1 = new THREE.Color(), c2 = new THREE.Color(), mix = (a, b, k) => c1.set(a).lerp(c2.set(b), clamp(k, 0, 1)).getHex();
  const body = new GB(), head = new GB(), pouch = new GB(), armL = new GB(), armR = new GB(), extra = new GB(), tip = new GB();
  const SHADE = mix(P.body, 0xa99ac0, 0.42), DOWN = mix(P.body, 0xffffff, 0.35), LINE = 0x7a4630;
  const Y0 = 0.075, H = 0.58 * (look.tall ?? 1), YT = Y0 + H, HR = 0.225, HY = YT + (look.neck ?? 0) + HR * 0.78;   // the body's foot and shoulders, the head
  // ---- the body: a pear, widest low down; at(t) its radius from the foot (0) to the shoulders (1)
  const PEAR = [[0, 0.1], [0.05, 0.21], [0.17, 0.285], [0.34, 0.302], [0.55, 0.272], [0.75, 0.22], [0.92, 0.168], [1, 0.135]];
  const at = (t) => { let i = 1; while (i < PEAR.length - 1 && t > PEAR[i][0]) i++; const [a, b] = [PEAR[i - 1], PEAR[i]], k = clamp((t - a[0]) / (b[0] - a[0]), 0, 1); return a[1] + (b[1] - a[1]) * k; };
  const wool = wears('jumper'), HEM = 0.2, rows = wool ? PEAR.slice(0, 4) : PEAR;
  body.lathe(rows.map(([t, r]) => [r, Y0 + t * H]), 0, { seg: wool ? 12 : 14, colorFn: (x, y, z, nx, ny) => mix(SHADE, DOWN, (y - Y0) / (H * 0.5) + ny * 0.3) });
  body.cone(0.1, 0.22, 0, { y: Y0 + H * 0.22, z: -0.32, rx: -1.15, sz: 0.5, seg: 6, colorFn: (x, y, z) => mix(DOWN, SHADE, (-z - 0.3) / 0.12) });   // the tail
  /** a flat geometry laid on the body at bearing a (0 the front) and height t, `off` m proud of it */
  const lay = (g, a, t, off, color, o = {}) => {
    const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, y0 = Y0 + t * H, r0 = at(t);
    for (let i = 0; i < p.count; i++) { const y = y0 + p.getY(i), w = a + p.getX(i) / r0, r = at((y - Y0) / H) + off + p.getZ(i); p.setXYZ(i, Math.sin(w) * r, y, Math.cos(w) * r); }
    q.computeVertexNormals();
    return body.add(q, color, o);
  };
  if (wool) {
    // thick ribs, light and dark by turns, over a rolled hem
    const N = 16, dark = mix(P.jumper, 0x1f4a66, 0.42), light = mix(P.jumper, 0xd8ffe8, 0.08);
    const row = [[HEM - 0.005, -0.006], [HEM + 0.01, 0.034], [HEM + 0.075, 0.034], [HEM + 0.115, 0.014], [0.55, 0.02], [0.8, 0.022], [1, 0.02]];
    const g = new THREE.LatheGeometry(row.map(([t, d]) => new THREE.Vector2(at(t) + d, Y0 + t * H)), N), p = g.attributes.position;
    const rib = (x, z) => Math.cos(Math.atan2(x, z) * N / 2);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 1 + 0.022 * rib(x, z); p.setX(i, x * k); p.setZ(i, z * k); }
    g.computeVertexNormals();
    body.add(g, 0, { colorFn: (x, y, z) => { const hem = (y - Y0) / H < HEM + 0.08; return mix(mix(dark, light, 0.5 + 0.5 * rib(x, z)), hem ? 0x1f4a66 : light, hem ? 0.2 : (y - Y0) / H * 0.25 - 0.05); } });
  }
  if (wears('patch')) {
    // a dandelion sewn on over her heart
    const A = 0.46, T = 0.63, OFF = wool ? 0.034 : 0.012, star = (n, r, k) => { const g = new THREE.CircleGeometry(r, n), p = g.attributes.position; for (let i = 1; i < p.count; i += 2) { p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); } return g; };
    lay(new THREE.PlaneGeometry(0.014, 0.1).translate(0, -0.075, 0), A, T, OFF - 0.004, 0x6f9a3a, { outline: false });
    for (const sd of [-1, 1]) lay(new THREE.CircleGeometry(0.03, 6).scale(1.25, 0.55, 1).rotateZ(sd * 0.55).translate(sd * 0.036, -0.094, 0), A, T, OFF - 0.002, 0x86b04a, { outline: false });
    lay(star(18, 0.062, 0.8), A, T, OFF, P.patch, { outline: false, glow: 0.12 });
    lay(star(10, 0.034, 0.75), A, T, OFF + 0.004, mix(P.patch, 0xf08a20, 0.5), { outline: false, glow: 0.12 });
  }
  if (wears('scarf')) {
    // two thick loops and one end hanging down in front, with its fringe
    const lo = mix(P.scarf, 0x5a1a30, 0.4), hi = mix(P.scarf, 0xffb090, 0.32), N = 12, R = wool ? 0.135 : 0.1;
    const g = new THREE.LatheGeometry([[0.03, -0.065], [0.088, -0.028], [0.068, 0.022], [0.09, 0.062], [0.05, 0.105], [0, 0.11]].map(([r, y]) => new THREE.Vector2(R + r, YT + y)), N);
    body.add(g, 0, { colorFn: (x, y, z) => mix(lo, hi, 0.45 + 0.42 * Math.cos(Math.atan2(x, z) * N / 2 + (y > YT + 0.03 ? Math.PI : 0)) + (y - YT) * 1.6) });
    const S = [-0.36, 0.98, wool ? 0.044 : 0.022], end = new THREE.BoxGeometry(0.094, 0.24, 0.04, 1, 4, 1).translate(0, -0.14, 0);
    lay(end, ...S, 0, { colorFn: (x, y) => mix(lo, hi, Math.round((YT - y) / 0.06) % 2 ? 0.85 : 0.3) });
    for (const k of [-1, 0, 1]) lay(new THREE.BoxGeometry(0.024, 0.05, 0.028).translate(k * 0.034, -0.282, 0), ...S, lo);
  }
  // ---- the feet: three webbed toes each, on short legs
  for (const sd of [-1, 1]) {
    const rim = [[0.03, -0.045], [0.07, 0.02], [0.098, 0.105], [0.052, 0.108], [0, 0.148], [-0.052, 0.108], [-0.098, 0.105], [-0.07, 0.02], [-0.03, -0.045]], n = rim.length, pos = [0, 0.062, -0.008], idx = [];
    for (const [x, z] of rim) pos.push(x, 0, z, x * 0.94, 0.02, z * 0.95);
    for (let i = 0; i < n; i++) { const a = 1 + i * 2, b = 1 + ((i + 1) % n) * 2; idx.push(0, b + 1, a + 1, a, a + 1, b + 1, a, b + 1, b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    body.add(g, 0, { x: sd * 0.112, z: 0.03, ry: sd * 0.2, colorFn: (x, y) => mix(mix(P.feet, 0xa04a18, 0.35), P.feet, y / 0.02) });
    body.cyl(0.027, 0.03, 0.09, P.feet, { x: sd * 0.112, y: 0.08, z: 0.015, seg: 5, open: true });
  }
  // ---- the wings: soft plates, their tips dipped in the wing colour
  for (const [b, sd] of [[armL, 1], [armR, -1]]) {
    const g = new THREE.SphereGeometry(0.17, 8, 6), p = g.attributes.position, tipC = P.wingtip ?? SHADE;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.17, z = p.getZ(i) / 0.17, low = clamp(0.35 - y, 0, 1.3); p.setY(i, 0.17 * (y * 1.12 - low * 0.1 * (0.5 + 0.5 * Math.cos(z * 7)))); }
    g.computeVertexNormals();
    b.add(g, 0, { x: sd * (at(0.62) + 0.035), y: YT - 0.225, z: -0.02, sx: 0.36, sz: 0.78, sy: Math.min(1, H / 0.6 + 0.12), rz: sd * 0.3, rx: 0.12, colorFn: (x, y, z) => (y < YT - 0.27 + 0.03 * Math.cos(z * 38) ? mix(tipC, 0x5d6478, (YT - 0.32 - y) * 3) : DOWN) });
  }
  // ---- the head
  if ((look.neck ?? 0) > 0.1) body.cyl(0.105, 0.125, look.neck + 0.1, 0, { y: YT + look.neck / 2, seg: 10, open: true, colorFn: (x, y) => mix(SHADE, DOWN, (y - YT) / look.neck) });
  head.sphere(HR, 0, { y: HY, sy: 1.02, ws: 14, hs: 8, colorFn: (x, y, z, nx, ny) => mix(SHADE, DOWN, 0.75 + ny * 0.6) });
  const on = (a, y, off = 0) => { const h = Math.sqrt(Math.max(0, HR * HR - y * y)) + off; return { x: Math.sin(a) * h, y: HY + y, z: Math.cos(a) * h }; };   // a place on the head
  const long = look.beak === 'pouch', EA = long ? 0.56 : 0.42, EY = long ? 0.048 : 0.035, er = long ? 0.045 : 0.038;
  for (const sd of [-1, 1]) {
    // a big dark eye with two glints; the pelican's has a calm lid resting on it, and one lash
    const e = new GB(), low = long ? 0.012 : 0;
    dome(e, er, INK, { sy: 1.25, deep: 0.026, ws: 9 });
    e.add(new THREE.CircleGeometry(er * 0.3, 6), 0xffffff, { x: er * 0.28, y: er * 0.38 - low, z: 0.0255, glow: 1, outline: false });
    e.add(new THREE.CircleGeometry(er * 0.15, 5), 0xffffff, { x: -er * 0.32, y: -er * 0.42, z: 0.025, glow: 1, outline: false });
    if (long) {
      e.sphere(er * 1.14, mix(P.body, 0xc9a6b6, 0.5), { sy: 1.24, sz: 0.8, rz: -sd * 0.26, ws: 8, hs: 2, t1: Math.PI * 0.34, outline: false });
      e.tube([[-0.95, 0.66], [-0.45, 0.72], [0.15, 0.62], [0.72, 0.36], [1.2, 0.02], [1.5, 0.12]].map(([u, v]) => [sd * u * er, v * er, 0.031 - 0.022 * Math.max(0, Math.abs(u) - 0.45)]), 0.0046, INK, { tseg: 6, rs: 3, outline: false });
    }
    const p = on(sd * EA, EY, -0.012);
    head.merge(e, { ...p, ry: sd * EA * 0.82, rx: -0.12 });
    const q = on(sd * (EA + 0.26), EY - 0.085, 0.002);
    head.add(new THREE.CircleGeometry(0.036, 8), 0xff9f9f, { ...q, ry: sd * (EA + 0.26), rx: 0.2, sy: 0.7, outline: false });
  }
  // ---- the beak
  const root = HR * 0.86, bill = (pts, y, o) => head.lathe(pts, 0, { y, z: root, rx: Math.PI / 2 + (o.tilt ?? 0), sz: o.flat, seg: o.seg ?? 9, colorFn: o.colorFn });
  if (long) {
    const L = 0.45, y = HY - 0.036, T = 0.08, deep = mix(P.bill, 0xd8663a, 0.4), z0 = root;
    bill([[0.072, -0.07], [0.09, 0.03], [0.077, 0.17], [0.07, 0.35], [0.05, L - 0.02], [0, L]], y, { flat: 0.5, tilt: T, seg: 10, colorFn: (x, yy, z) => mix(mix(deep, P.bill, 0.7 + (yy - y) * 9), deep, (z - z0 - 0.36) * 4) });
    head.sphere(0.03, deep, { y: y - Math.sin(T) * L - 0.01, z: z0 + L - 0.016, sx: 0.85, sy: 1.1, sz: 0.9, ws: 5, hs: 3, outline: false });   // the little hook at its end
    // the smile: the line where the bill meets the pouch, turning up at the cheek
    for (const sd of [-1, 1]) head.tube([[0.128, 0.034, -0.05], [0.106, 0.002, -0.008], [0.086, -0.012, 0.12], [0.078, -0.026, 0.3], [0.05, -0.036, 0.42]].map(([x, dy, z]) => [sd * x, y - 0.006 + dy, z0 + z]), 0.006, LINE, { tseg: 5, rs: 3, outline: false });
    // the pouch: a soft bag under the bill
    const g = new THREE.SphereGeometry(1, 10, 5, 0, TAU, Math.PI * 0.47, Math.PI * 0.53), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i), v = p.getY(i); p.setXYZ(i, p.getX(i) * (0.084 - 0.012 * z), v * (0.145 - 0.066 * z) - 0.004, z0 + 0.175 + z * 0.235 - v * 0.02); }
    g.computeVertexNormals();
    pouch.add(g, 0, { y: y - 0.012, colorFn: (x, yy) => mix(mix(P.pouch ?? P.bill, 0xe08a5a, 0.35), P.pouch ?? P.bill, (yy - (y - 0.13)) / 0.09) });
  } else if (look.beak === 'flat') {
    const y = HY - 0.045, lo = mix(P.bill, 0xd87a20, 0.35);
    bill([[0, 0], [0.062, 0], [0.06, 0.05], [0.078, 0.11], [0.06, 0.15], [0, 0.165]], y, { flat: 0.34, tilt: 0.05, colorFn: (x, yy) => mix(lo, P.bill, (yy - y) * 30 + 0.6) });
    bill([[0, 0], [0.055, 0], [0.064, 0.1], [0, 0.135]], y - 0.026, { flat: 0.22, tilt: 0.16, seg: 7, colorFn: () => lo });
  } else if (look.beak === 'parrot') {
    head.sphere(0.07, P.bill, { y: HY - 0.03, z: root + 0.02, sx: 0.8, sy: 1.05, ws: 9, hs: 6 });
    head.cone(0.045, 0.11, mix(P.bill, 0x402010, 0.25), { y: HY - 0.095, z: root + 0.055, rx: Math.PI - 0.35, seg: 7 });
  } else {   // 'cone', or 'chisel': longer, its end cut straight
    const c = look.beak === 'chisel', L = c ? 0.22 : 0.13;
    bill(c ? [[0, 0], [0.045, 0], [0.03, 0.12], [0.017, L], [0, L]] : [[0, 0], [0.052, 0], [0.032, 0.07], [0, L]], HY - 0.035, { flat: 0.85, tilt: 0.06, seg: 7, colorFn: (x, yy) => mix(mix(P.bill, 0x503010, 0.3), P.bill, (yy - HY + 0.07) * 14) });
  }
  if (wears('rainhat')) {
    // oilcloth: a round crown and a brim that turns up over her eyes and slopes far down behind
    const dark = mix(P.hat, 0x8a4a18, 0.42), light = mix(P.hat, 0xfff0a0, 0.3), y = HY + 0.112, N = 16;
    head.lathe([[0.206, -0.02], [0.204, 0.045], [0.184, 0.115], [0.115, 0.17], [0, 0.188]], 0, { y, z: -0.012, rx: -0.1, seg: 12, colorFn: (x, yy) => (yy < y + 0.04 ? dark : mix(P.hat, light, (yy - y - 0.06) * 6)) });
    const edge = (a) => { const b = 0.5 - 0.5 * Math.cos(a); return [0.315 + 0.175 * b * b, 0.03 - 0.03 * Math.sin(a) ** 2 - 0.19 * b ** 1.6]; };   // [how far out, how high] at bearing a
    for (const [under, nv] of [[false, 2], [true, 1]]) {
      const pos = [], idx = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= N; i++) { const a = (i / N) * TAU, v = j / nv, [r, h] = edge(a), q = 0.185 + (r - 0.185) * v; pos.push(Math.sin(a) * q, h * v ** 1.2 - (under ? 0.022 * (1 - v) : 0), Math.cos(a) * q); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(...(under ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1])); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      head.add(g, 0, { y: y + 0.004, z: -0.012, rx: -0.06, colorFn: (x, yy, z) => (under ? mix(dark, P.hat, 0.25) : mix(P.hat, light, Math.hypot(x, z) * 3 - 0.55)) });
    }
  }
  if (wears('rod')) {
    // slung across her back, the reel at her hip, over the left shoulder; `tip` is its last third
    const a = new THREE.Vector3(-0.21, 0.27, -0.29), b = new THREE.Vector3(0.6, 1.16, -0.2), d = b.clone().sub(a), L = d.length(), rz = -Math.atan2(d.x, d.y), rx = Math.asin(d.z / L), p = new THREE.Vector3(), K = 0.62;
    const along = (g, k, len, r0, r1, c, o) => { p.copy(a).addScaledVector(d, k); g.cyl(r1, r0, len * L, c, { x: p.x, y: p.y, z: p.z, rx, rz, seg: 5, ...o }); };
    along(extra, K / 2, K, 0.021, 0.016, P.rod); along(tip, (1 + K) / 2, 1 - K, 0.016, 0.0095, mix(P.rod, 0xe8b070, 0.35));
    along(extra, 0.1, 0.17, 0.028, 0.028, mix(P.rod, 0x3a2010, 0.5), { seg: 6 });
    for (const k of [0.36, K]) along(extra, k, 0.03, 0.026, 0.026, 0xf0e4c8, { seg: 6, open: true, outline: false });
    p.copy(a).addScaledVector(d, 0.24);
    extra.cyl(0.05, 0.05, 0.034, 0x9aa4ae, { x: p.x + 0.035, y: p.y - 0.035, z: p.z - 0.01, rx: Math.PI / 2, seg: 9 });
    extra.sphere(0.017, 0x5a4030, { x: p.x + 0.068, y: p.y - 0.035, z: p.z - 0.04, ws: 5, hs: 3 });
    tip.torus(0.021, 0.005, 0xc8ccd0, { x: b.x + 0.012, y: b.y - 0.02, z: b.z, ts: 6, rs: 3, outline: false });
  }
  // to its height, feet on the ground
  const all = [['body', null, [0, 0, 0], body], ['head', 'body', [0, YT + (look.neck ?? 0) * 0.6, 0], head], ['pouch', 'head', [0, HY - 0.04, root + 0.05], pouch], ['armL', 'body', [at(0.8) + 0.02, YT - 0.09, 0], armL], ['armR', 'body', [-at(0.8) - 0.02, YT - 0.09, 0], armR],
    ['extra', 'body', [0, YT * 0.6, -0.28], extra], ['tip', 'extra', [-0.21 + 0.81 * 0.62, 0.27 + 0.89 * 0.62, -0.29 + 0.09 * 0.62], tip]].filter((q) => !q[3].empty);
  let top = 0;
  for (const q of all) for (const g of q[3].parts) { g.computeBoundingBox(); top = Math.max(top, g.boundingBox.max.y); }
  const s = look.h / top;
  for (const q of all) for (const g of q[3].parts) g.scale(s, s, s);
  return buildRig(all.map(([name, parent, pivot, b]) => ({ name, parent, pivot: pivot.map((v) => v * s), b })));
}
/** the frog rig family (S-077): the Mayor's own kind without his coat and top hat, sitting: a round body on folded hind legs, a wide head with the eyes on top of it, two
 *  arms, one to wave with. `look`: a js/content/looks.js record. acc: 'acornCap'; 'lilyPad', the node `pad` under him (0.4 m across at look.h 0.12; shown or not by who
 *  owns the story). Built about a metre tall; the rig's `scale` takes it to look.h (its shapes are too fine to weld at 12 cm) */
export function frogDef(look) {
  const hex = (c) => new THREE.Color(c).getHex(), P = Object.fromEntries(Object.entries(look.pal).map(([k, c]) => [k, hex(c)])), wears = (x) => look.acc.includes(x);
  const c1 = new THREE.Color(), c2 = new THREE.Color(), mix = (a, b, k) => c1.set(a).lerp(c2.set(b), clamp(k, 0, 1)).getHex();
  const body = new GB(), head = new GB(), armL = new GB(), armR = new GB(), pad = new GB(), LO = mix(P.skin, 0x3f7a4a, 0.4), HI = mix(P.skin, 0xf4ffb0, 0.3);
  const shade = (y0, y1) => (x, y, z, nx, ny) => mix(LO, HI, (y - y0) / (y1 - y0) * 0.7 + ny * 0.25);
  body.sphere(0.23, 0, { y: 0.26, sy: 1.08, ws: 10, hs: 6, colorFn: shade(0, 0.5) });
  body.sphere(0.175, P.belly, { y: 0.24, z: 0.085, sy: 1.12, ws: 8, hs: 5, outline: false });
  for (const sd of [-1, 1]) {
    body.sphere(0.13, 0, { x: sd * 0.23, y: 0.14, z: -0.02, sy: 0.95, sz: 1.35, rx: -0.35, ws: 7, hs: 5, colorFn: shade(0, 0.3) });   // a folded leg
    for (const a of [-0.5, 0, 0.5]) body.sphere(0.036, HI, { x: sd * 0.27 + Math.sin(a + sd * 0.5) * 0.12, y: 0.025, z: 0.13 + Math.cos(a + sd * 0.5) * 0.1, sy: 0.55, sz: 1.7, ry: a + sd * 0.5, ws: 5, hs: 3 });
  }
  // ---- the head: wide, a big smile, the eyes standing up out of it
  head.sphere(0.31, 0, { y: 0.66, sx: 1.1, sy: 0.78, ws: 12, hs: 7, colorFn: shade(0.42, 0.9) });
  head.sphere(0.24, P.belly, { y: 0.585, z: 0.115, sx: 1.05, sy: 0.52, sz: 0.78, ws: 9, hs: 4, outline: false });
  for (const sd of [-1, 1]) {
    head.sphere(0.125, 0, { x: sd * 0.19, y: 0.86, z: 0.09, ws: 7, hs: 5, colorFn: shade(0.7, 1) });
    head.sphere(0.092, 0xffffff, { x: sd * 0.195, y: 0.872, z: 0.145, ws: 7, hs: 4, outline: false });
    head.sphere(0.062, 0x4a2a18, { x: sd * 0.19, y: 0.872, z: 0.196, sy: 1.18, ws: 6, hs: 4, outline: false });
    head.sphere(0.024, 0xffffff, { x: sd * 0.19 + 0.022, y: 0.905, z: 0.248, glow: 1, ws: 5, hs: 3, outline: false });
    head.sphere(0.062, 0xff9f8f, { x: sd * 0.25, y: 0.635, z: 0.195, sz: 0.35, sy: 0.72, ry: sd * 0.75, ws: 6, hs: 4, outline: false });
  }
  head.sphere(0.085, 0xa8413a, { y: 0.615, z: 0.262, sy: 0.62, sz: 0.4, t0: Math.PI / 2, t1: Math.PI / 2, ws: 8, hs: 3, outline: false });   // the smile, open
  head.torus(0.12, 0.011, INK, { y: 0.66, z: 0.268, arc: Math.PI, rz: Math.PI, sy: 0.62, ts: 8, rs: 3, outline: false });
  if (wears('acornCap')) {
    // tipped back between his eyes: scales by its colour, a stem on top
    const cap = { y: 0.9, z: -0.05, rx: -0.16 };
    head.lathe([[0.001, 0.215], [0.13, 0.2], [0.24, 0.13], [0.295, 0.03], [0.285, -0.02], [0.2, -0.01]], 0, { ...cap, seg: 11, colorFn: (x, y, z) => mix(P.cap, 0xc98a4a, 0.28 + 0.3 * Math.sin(Math.atan2(x, z) * 8 + Math.round(y * 26) * Math.PI)) });
    head.cyl(0.024, 0.034, 0.12, mix(P.cap, 0x3a2412, 0.25), { x: 0.015, y: 1.14, z: -0.09, rz: -0.35, seg: 6 });
  }
  for (const [b, sd] of [[armL, 1], [armR, -1]]) {
    b.cyl(0.038, 0.05, 0.22, 0, { x: sd * 0.235, y: 0.25, z: 0.1, seg: 7, rz: sd * 0.32, rx: -0.25, colorFn: shade(0.1, 0.4) });
    for (const a of [-0.6, 0, 0.6]) b.sphere(0.03, HI, { x: sd * 0.275 + a * 0.055, y: 0.105, z: 0.15 + 0.02 * Math.cos(a), sy: 1.25, ws: 5, hs: 4 });
  }
  if (wears('lilyPad')) {
    const r = 2, s = new THREE.Shape();
    s.moveTo(0.3, 0); s.lineTo(Math.cos(0.22) * r, Math.sin(0.22) * r); s.absarc(0, 0, r, 0.22, TAU - 0.22, false);   // (the notch: an arc alone would begin the shape at its rim)
    s.closePath();
    pad.shape(s, 0.05, 0, { rx: -Math.PI / 2, rz: -Math.PI / 2 + 0.6, y: -0.06, bevel: 0.02, curve: 12, colorFn: (x, y, z) => mix(P.pad, 0x9ad070, Math.hypot(x, z) / r * 0.5) });
    for (let i = 0; i < 7; i++) { const a = 1.15 + i * 0.83; pad.box(0.03, 0.012, r * 0.8, mix(P.pad, 0xd8f0a0, 0.5), { x: Math.sin(a) * r * 0.5, y: 0.005, z: Math.cos(a) * r * 0.5, ry: a, outline: false }); }
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; pad.sphere(0.17, i % 2 ? P.flower : mix(P.flower, 0xffffff, 0.4), { x: -1.2 + Math.sin(a) * 0.17, y: 0.14, z: 0.7 + Math.cos(a) * 0.17, sx: 0.6, sy: 0.62, ry: a, rx: -0.5, order: 'YXZ', ws: 5, hs: 3 }); }
    pad.sphere(0.1, 0xffc04c, { x: -1.2, y: 0.2, z: 0.7, sy: 0.7, ws: 6, hs: 4, outline: false });
  }
  const all = [['body', null, [0, 0, 0], body], ['head', 'body', [0, 0.48, 0], head], ['armL', 'body', [0.2, 0.36, 0.06], armL], ['armR', 'body', [-0.2, 0.36, 0.06], armR], ['pad', null, [0, 0, 0], pad]].filter((q) => !q[3].empty);
  let top = 0;
  for (const g of head.parts) { g.computeBoundingBox(); top = Math.max(top, g.boundingBox.max.y); }
  return { ...buildRig(all.map(([name, parent, pivot, b]) => ({ name, parent, pivot, b }))), scale: look.h / top };
}
/** rig family → (look) → a rig def; npcDef builds every id in NPC_LOOKS with one of these */
const LOOK_PARTS = { moth: mothParts, cat: catParts };
const LOOK_RIGS = { bird: birdDef, frog: frogDef, moth: (look) => buildRig(mothParts(look)), cat: (look) => buildRig(catParts(look)) };

/** S-087b: npcDef(id), a generator that lets go between the parts of a moth or a cat; the def is in the cache when it is done */
export function* npcSteps(id) {
  const look = Object.hasOwn(NPC_LOOKS, id) ? NPC_LOOKS[id] : null, parts = look && LOOK_PARTS[look.rig];
  if (parts && !defCache['npc_' + id]) {
    const def = yield* rigSteps(yield* parts.steps(look));
    cached('npc_' + id, () => def);
  }
  npcDef(id);
}

export function npcDef(id) {
  return cached('npc_' + id, () => {
    const look = Object.hasOwn(NPC_LOOKS, id) ? NPC_LOOKS[id] : id === 'miso' ? MISO : null;
    if (look && LOOK_RIGS[look.rig]) return LOOK_RIGS[look.rig](look);
    const body = new GB(), head = new GB(), armL = new GB(), armR = new GB(), extra = new GB();
    let headPivot = [0, 0.55, 0];
    switch (id) {
      case 'ribbit': { // frog mayor
        const GR = 0x8cbf4a;
        body.lathe([[0, 0.05], [0.26, 0.05], [0.28, 0.2], [0.22, 0.45], [0, 0.5]], 0x8a2f2a, { seg: 16 });
        body.sphere(0.17, 0xf4e8b0, { y: 0.3, z: 0.13, sy: 1.1, sz: 0.5, outline: false });
        for (const sd of [-1, 1]) {
          body.cone(0.06, 0.12, 0xd83a3a, { x: sd * 0.06, y: 0.47, z: 0.18, rz: sd * Math.PI / 2, seg: 8 });
          body.sphere(0.08, GR, { x: sd * 0.12, y: 0.05, z: 0.1, sy: 0.4, sz: 1.5, ws: 10, hs: 6 });
          body.box(0.03, 0.08, 0.02, 0xf5c040, { x: sd * 0.2, y: 0.32, z: 0.2, outline: false });
        }
        body.sphere(0.035, 0xd83a3a, { y: 0.47, z: 0.2, ws: 8, hs: 6 });
        body.cyl(0.05, 0.05, 0.015, 0xf5c040, { y: 0.36, z: 0.2, rx: Math.PI / 2, seg: 12, glow: 0.2, outline: false });
        head.sphere(0.28, GR, { y: 0.72, sy: 0.75, ws: 20, hs: 14 });
        head.sphere(0.22, 0xf4e8b0, { y: 0.66, z: 0.1, sy: 0.55, sz: 0.7, outline: false });
        for (const sd of [-1, 1]) {
          head.sphere(0.11, GR, { x: sd * 0.14, y: 0.9, z: 0.08, ws: 14, hs: 10 });
          head.sphere(0.075, 0xffffff, { x: sd * 0.14, y: 0.91, z: 0.15, ws: 12, hs: 10, outline: false });
          head.sphere(0.045, INK, { x: sd * 0.14, y: 0.91, z: 0.205, sy: 1.2, ws: 10, hs: 8, outline: false });
          head.sphere(0.016, 0xffffff, { x: sd * 0.14 + 0.012, y: 0.93, z: 0.245, glow: 1, ws: 6, hs: 4, outline: false });
          head.sphere(0.05, 0xff9f9f, { x: sd * 0.2, y: 0.7, z: 0.2, sz: 0.3, sy: 0.6, ws: 8, hs: 5, outline: false });
        }
        head.torus(0.12, 0.012, INK, { y: 0.71, z: 0.22, arc: Math.PI, rz: Math.PI, ts: 14, rs: 4, outline: false });
        // monocle
        head.torus(0.085, 0.014, 0xf5c040, { x: 0.14, y: 0.91, z: 0.215, ts: 16, rs: 5, glow: 0.2 });
        head.cyl(0.004, 0.004, 0.3, 0xf5c040, { x: 0.22, y: 0.76, z: 0.2, rz: 0.2, seg: 3, outline: false });
        // top hat
        head.cyl(0.2, 0.2, 0.025, 0x4a3028, { y: 1.0, seg: 18 });
        head.cyl(0.12, 0.13, 0.22, 0x4a3028, { y: 1.12, seg: 16 });
        head.cyl(0.132, 0.132, 0.045, 0xd83a3a, { y: 1.05, seg: 16, outline: false });
        headPivot = [0, 0.5, 0];
        for (const [b, sd] of [[armL, 1], [armR, -1]]) { b.capsule(0.05, 0.12, 0x8a2f2a, { x: sd * 0.26, y: 0.32, rz: sd * 0.4 }); b.sphere(0.055, GR, { x: sd * 0.3, y: 0.22, ws: 10, hs: 8 }); }
        break;
      }
      case 'clover': { // bunny
        const CR = 0xfff1dc;
        body.lathe([[0, 0.05], [0.2, 0.05], [0.21, 0.2], [0.16, 0.42], [0, 0.45]], 0xf6e6c4, { seg: 16 });
        body.torus(0.12, 0.05, 0xf59aa8, { y: 0.44, rx: Math.PI / 2, ts: 16, rs: 6 });
        body.rbox(0.07, 0.18, 0.03, 0xf59aa8, { x: 0.08, y: 0.33, z: 0.15, rz: 0.2, radius: 0.012 });
        body.rbox(0.13, 0.1, 0.06, 0xa86a3a, { x: -0.16, y: 0.2, z: 0.1, radius: 0.02 });
        for (const sd of [-1, 1]) body.sphere(0.07, CR, { x: sd * 0.08, y: 0.05, z: 0.06, sy: 0.6, sz: 1.3, ws: 10, hs: 6 });
        head.sphere(0.24, CR, { y: 0.66, sy: 0.92, ws: 20, hs: 14 });
        for (const sd of [-1, 1]) {
          head.capsule(0.065, 0.3, CR, { x: sd * 0.1, y: 1.03, rz: -sd * 0.18 });
          head.capsule(0.035, 0.22, 0xf8b8c0, { x: sd * 0.105, y: 1.03, z: 0.04, rz: -sd * 0.18, sz: 0.5, outline: false });
        }
        face(head, { y: 0.66, z: 0.225, dx: 0.085, r: 0.038, by: 0.6, bdx: 0.14, bz: 0.205, mouthY: 0.57, mouthR: 0.022 });
        head.sphere(0.022, 0xff8a9a, { y: 0.62, z: 0.24, ws: 8, hs: 6, outline: false });
        // flower crown
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI - Math.PI / 2;
          const c = [0xff8fa8, 0xffffff, 0xffd85a][i % 3];
          head.sphere(0.045, c, { x: Math.sin(a) * 0.2, y: 0.84 + Math.cos(a) * 0.02, z: Math.cos(a) * 0.1, ws: 8, hs: 6, outline: false, glow: 0.1 });
          head.sphere(0.03, 0x7cc048, { x: Math.sin(a + 0.15) * 0.21, y: 0.83, z: Math.cos(a + 0.15) * 0.1 - 0.02, sx: 1.4, sy: 0.5, ws: 6, hs: 4, outline: false });
        }
        for (const [b, sd] of [[armL, 1], [armR, -1]]) { b.capsule(0.045, 0.1, CR, { x: sd * 0.2, y: 0.3, rz: sd * 0.4 }); }
        headPivot = [0, 0.46, 0];
        break;
      }
      case 'shellby': { // turtle elder
        const SK = 0xa8b860;
        body.lathe([[0, 0.05], [0.24, 0.05], [0.26, 0.2], [0.2, 0.45], [0, 0.5]], 0xf0e2c0, { seg: 16 });
        body.sphere(0.36, 0, { y: 0.4, z: -0.2, sz: 0.7, ws: 18, hs: 12, colorFn: (x, y, z, nx, ny) => (ny > 0.35 && (Math.sin(x * 30) + Math.cos(y * 25)) > -0.3 ? 0x7aa63a : 0x8a6a3a) });
        body.torus(0.3, 0.04, 0x6a4a28, { y: 0.4, z: -0.12, ts: 20, rs: 6, sy: 1.15 });
        for (const [x, y, r] of [[0.1, 0.73, 0.06], [-0.18, 0.66, 0.05]]) { body.cyl(0.015, 0.02, 0.06, 0xfff0d8, { x, y, z: -0.25, seg: 5, outline: false }); body.sphere(r, 0xf0c890, { x, y: y + 0.04, z: -0.25, sy: 0.55, ws: 8, hs: 5 }); }
        body.sphere(0.07, 0x7cc048, { y: 0.42, z: 0.18, sx: 1.4, sy: 0.5, ws: 8, hs: 5 });
        for (const sd of [-1, 1]) body.sphere(0.08, SK, { x: sd * 0.12, y: 0.05, z: 0.08, sy: 0.6, sz: 1.3, ws: 10, hs: 6 });
        head.sphere(0.21, SK, { y: 0.66, ws: 18, hs: 14 });
        head.cone(0.14, 0.28, 0xfaf6ec, { y: 0.47, z: 0.13, rx: Math.PI, seg: 10 });
        head.sphere(0.13, 0xfaf6ec, { y: 0.56, z: 0.14, sx: 1.3, sy: 0.55, ws: 12, hs: 8 });
        for (const sd of [-1, 1]) {
          head.torus(0.035, 0.011, INK, { x: sd * 0.075, y: 0.68, z: 0.2, arc: Math.PI, ts: 8, rs: 4, outline: false });
          head.sphere(0.04, 0xff9f9f, { x: sd * 0.12, y: 0.63, z: 0.18, sz: 0.3, sy: 0.6, ws: 8, hs: 5, outline: false });
          head.sphere(0.05, 0xfaf6ec, { x: sd * 0.08, y: 0.76, z: 0.17, sx: 1.4, sy: 0.5, rz: sd * 0.3, ws: 8, hs: 5 });
        }
        headPivot = [0, 0.52, 0];
        extra.cyl(0.025, 0.03, 1.05, 0x8a5a30, { x: -0.3, y: 0.52, z: 0.15, seg: 6 });
        extra.torus(0.08, 0.025, 0x8a5a30, { x: -0.36, y: 1.06, z: 0.15, arc: Math.PI * 1.4, ts: 10, rs: 5 });
        extra.sphere(0.05, 0x7cc048, { x: -0.26, y: 0.95, z: 0.15, sx: 1.5, sy: 0.4, rz: 0.4, ws: 8, hs: 5 });
        for (const [b, sd] of [[armL, 1], [armR, -1]]) { b.capsule(0.05, 0.1, 0xf0e2c0, { x: sd * 0.24, y: 0.3, rz: sd * 0.3 }); b.sphere(0.05, SK, { x: sd * 0.28, y: 0.21, ws: 10, hs: 8 }); }
        break;
      }
      case 'hoot': { // owl professor
        const BR = 0x8a5a3a;
        body.sphere(0.3, BR, { y: 0.35, sy: 1.05, ws: 18, hs: 14 });
        body.sphere(0.2, 0xf0d8b0, { y: 0.33, z: 0.16, sy: 1.2, sz: 0.55, outline: false });
        body.add(new THREE.ConeGeometry(0.34, 0.5, 16, 1, true), 0x6a3a5a, { y: 0.38, z: -0.03 });
        for (const sd of [-1, 1]) body.sphere(0.07, 0xf5a040, { x: sd * 0.1, y: 0.04, z: 0.1, sy: 0.5, sz: 1.3, ws: 10, hs: 6 });
        head.sphere(0.26, BR, { y: 0.78, sx: 1.08, sy: 0.9, ws: 20, hs: 14 });
        head.sphere(0.2, 0xf0d8b0, { y: 0.76, z: 0.1, sx: 1.2, sy: 0.75, sz: 0.7, outline: false });
        for (const sd of [-1, 1]) {
          head.sphere(0.075, 0xffffff, { x: sd * 0.1, y: 0.79, z: 0.21, sz: 0.5, ws: 12, hs: 10, outline: false });
          head.sphere(0.045, INK, { x: sd * 0.1, y: 0.79, z: 0.24, sy: 1.1, ws: 10, hs: 8, outline: false });
          head.sphere(0.015, 0xffffff, { x: sd * 0.1 + 0.012, y: 0.81, z: 0.265, glow: 1, ws: 6, hs: 4, outline: false });
          head.torus(0.085, 0.012, 0xf5c040, { x: sd * 0.1, y: 0.79, z: 0.25, ts: 16, rs: 4, glow: 0.15 });
          head.cone(0.07, 0.14, BR, { x: sd * 0.18, y: 1.0, rz: -sd * 0.5, seg: 6 });
        }
        head.cone(0.035, 0.07, 0xf5a040, { y: 0.71, z: 0.26, rx: Math.PI / 2 + 0.6, seg: 6 });
        // grad cap
        head.cyl(0.16, 0.17, 0.08, 0x3a2a2a, { y: 1.0, seg: 14 });
        head.box(0.4, 0.03, 0.4, 0x3a2a2a, { y: 1.06, ry: Math.PI / 4 });
        head.cyl(0.006, 0.006, 0.14, 0xf5c040, { x: 0.18, y: 0.99, z: 0.04, seg: 3, outline: false });
        head.sphere(0.025, 0xf5c040, { x: 0.18, y: 0.92, z: 0.04, ws: 6, hs: 4, glow: 0.2, outline: false });
        headPivot = [0, 0.62, 0];
        armL.sphere(0.12, BR, { x: 0.27, y: 0.38, sx: 0.5, sy: 1.3, rz: 0.2, ws: 10, hs: 8 });
        armR.sphere(0.12, BR, { x: -0.27, y: 0.38, sx: 0.5, sy: 1.3, rz: -0.2, ws: 10, hs: 8 });
        armR.rbox(0.2, 0.26, 0.07, 0x5a7a3a, { x: -0.2, y: 0.35, z: 0.18, radius: 0.02, ry: 0.3 });
        armR.sphere(0.04, 0x9ad04e, { x: -0.17, y: 0.36, z: 0.225, sx: 1.3, sy: 0.6, ws: 8, hs: 5, outline: false, ry: 0.3 });
        break;
      }
      case 'digby': { // mole miner
        const BR = 0x7a5240;
        body.lathe([[0, 0.05], [0.25, 0.05], [0.26, 0.2], [0.21, 0.42], [0, 0.46]], 0x4a6a9a, { seg: 16 });
        body.sphere(0.18, 0xf0e2c0, { y: 0.4, z: 0.08, sy: 0.6, sz: 0.8, outline: false });
        for (const sd of [-1, 1]) {
          body.box(0.04, 0.2, 0.02, 0x3a5a8a, { x: sd * 0.1, y: 0.38, z: 0.2, outline: false });
          body.sphere(0.03, 0xf5c040, { x: sd * 0.1, y: 0.42, z: 0.215, ws: 6, hs: 4, outline: false });
          body.sphere(0.085, 0x5a3a2a, { x: sd * 0.12, y: 0.05, z: 0.08, sy: 0.6, sz: 1.3, ws: 10, hs: 6 });
        }
        body.torus(0.235, 0.02, 0x8a5a30, { y: 0.24, rx: Math.PI / 2, ts: 18, rs: 4, outline: false });
        head.sphere(0.24, BR, { y: 0.66, ws: 20, hs: 14 });
        head.sphere(0.13, 0xc8a080, { y: 0.6, z: 0.14, sy: 0.65, sz: 0.7, outline: false });
        head.sphere(0.055, 0xf0a0a0, { y: 0.63, z: 0.26, ws: 10, hs: 8 });
        face(head, { y: 0.69, z: 0.215, dx: 0.085, r: 0.026, by: 0.6, bdx: 0.15, bz: 0.2, mouthY: 0.57, mouthR: 0.025 });
        // helmet + lamp
        head.sphere(0.26, 0xf5c030, { y: 0.7, t1: Math.PI * 0.5, ws: 20, hs: 8 });
        head.cyl(0.29, 0.3, 0.035, 0xe0a820, { y: 0.71, seg: 20 });
        head.cyl(0.07, 0.07, 0.07, 0xa08020, { y: 0.88, z: 0.2, rx: Math.PI / 2 - 0.4, seg: 12 });
        head.cyl(0.055, 0.055, 0.02, 0xfff4b0, { y: 0.9, z: 0.235, rx: Math.PI / 2 - 0.4, seg: 12, glow: 1.0, outline: false });
        headPivot = [0, 0.48, 0];
        armL.capsule(0.05, 0.1, BR, { x: 0.25, y: 0.32, rz: 0.4 });
        armR.capsule(0.05, 0.1, BR, { x: -0.25, y: 0.32, rz: -0.4 });
        extra.cyl(0.022, 0.022, 0.8, 0x9a6438, { x: -0.36, y: 0.5, z: 0.12, seg: 6 });
        extra.box(0.16, 0.2, 0.03, 0xa0a0a8, { x: -0.36, y: 0.1, z: 0.12 });
        extra.cone(0.08, 0.08, 0xa0a0a8, { x: -0.36, y: -0.03, z: 0.12, rx: Math.PI, seg: 4, sz: 0.2, ry: Math.PI / 4 });
        break;
      }
    }
    const spec = [
      { name: 'body', pivot: [0, 0, 0], b: body },
      { name: 'head', parent: 'body', pivot: headPivot, b: head },
      { name: 'armL', parent: 'body', pivot: [0.2, 0.42, 0], b: armL },
      { name: 'armR', parent: 'body', pivot: [-0.2, 0.42, 0], b: armR },
    ];
    if (!extra.empty) spec.push({ name: 'extra', parent: 'body', pivot: [0, 0, 0], b: extra });
    return buildRig(spec);
  });
}

// ---------------------------------------------------------------- boss fallbacks (~3 m)
// Sir Rollo (S-061a; docs/roadmap/bible/creatures.md#boss-rollo; the painted sheet is docs/art/prompts.md's boss_rollo_sheet): a long
// round loaf of seven slate-blue plates with cream edges over a beige body, a sleepy face under the first plate, short feelers and a
// big curled red plume. 2.4 m long, his dome 1.3 m high (the plume stands over it), +z his front.
/** half his length, his widest half-width, his dome's height, the height it is round from, the ball he curls into (m) */
const RL = 1.2, RW = 0.98, RH = 0.9, RY = 0.4;
export const ROLLO_BALL = 0.8;
/** how full his dome is at z (0-1): a loaf, blunt behind; before, it falls away, so that his blue back shows over the first edge */
const loaf = (z) => { const e = z > 0 ? 2 : 2.5; return Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z) / (RL + 0.05), e)), 1 / e); };
/** a point of his dome: z along him, a round it (rad from the top), out: how far the plate stands off it (1 = on it) */
const domeAt = (z, a, out) => [Math.sin(a) * RW * loaf(z) * out, RY + Math.cos(a) * RH * loaf(z) * out, z];
/** a surface over the grid at(i, j) → [x, y, z] (nu × nv quads), smooth */
function sheet(nu, nv, at) {
  const g = new THREE.BufferGeometry(), pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** a fat curved limb through pts, its radius r[i] at the i-th of them */
function limb(b, pts, r, color, o = {}) {
  const path = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), tseg = o.tseg || pts.length * 2, rs = o.rs || 6;
  const g = new THREE.TubeGeometry(path, tseg, 1, rs, false), P = g.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i <= tseg; i++) {
    path.getPointAt(i / tseg, c);
    const u = (i / tseg) * (r.length - 1), k = Math.min(r.length - 2, Math.floor(u)), q = r[k] + (r[k + 1] - r[k]) * (u - k);
    for (let j = 0; j <= rs; j++) { const v = i * (rs + 1) + j; P.setXYZ(v, c.x + (P.getX(v) - c.x) * q, c.y + (P.getY(v) - c.y) * q, c.z + (P.getZ(v) - c.z) * q); }
  }
  g.computeVertexNormals();
  return b.add(g, color, o);
}
function rolloRig() {
  const SLATE = new THREE.Color(0x4f76b0), DEEP = new THREE.Color(0x3f5c90), PALE = new THREE.Color(0x7299d0), CREAM = 0xf6e8c8, SKIN = 0xe2d3ba, SHADE = 0xc4b294, RED = new THREE.Color(0xc2503a), ROSE = new THREE.Color(0xe87a5c);
  const t = new THREE.Color(), slate = (x, y, z, nx, ny) => t.copy(DEEP).lerp(ny > 0 ? PALE : SLATE, ny > 0 ? 0.25 + ny * 0.7 : 0.6 + ny * 0.6).getHex();
  const red = (x, y, z, nx, ny) => t.copy(RED).lerp(ROSE, Math.max(0, ny * 0.6 + 0.35)).getHex();
  const body = new GB(), bands = new GB(), head = new GB(), eyes = new GB(), shut = new GB(), dizzy = new GB(), plume = new GB(), ball = new GB(), roots = new GB();
  const feelers = [new GB(), new GB()], legs = [new GB(), new GB(), new GB()];
  const FY = 0.6, B = ROLLO_BALL;
  const spec = [
    { name: 'loaf', pivot: [0, 0, 0], b: body }, { name: 'bands', parent: 'loaf', pivot: [0, RY, 0], b: bands },
    { name: 'head', parent: 'loaf', pivot: [0, FY, 0.35], b: head }, { name: 'eyes', parent: 'head', pivot: [0, FY, 1.1], b: eyes, noShadow: true },
    { name: 'shut', parent: 'head', pivot: [0, FY, 1.1], b: shut, noShadow: true }, { name: 'dizzy', parent: 'head', pivot: [0, FY, 1.1], b: dizzy, noShadow: true },
    { name: 'feelerL', parent: 'loaf', pivot: [0.2, 1.12, 0.7], b: feelers[0] }, { name: 'feelerR', parent: 'loaf', pivot: [-0.2, 1.12, 0.7], b: feelers[1] },
    { name: 'plume', parent: 'loaf', pivot: [0, 1.24, 0.26], b: plume },
    { name: 'legs0', parent: 'loaf', pivot: [0, 0.2, 0], b: legs[0] }, { name: 'legs1', parent: 'loaf', pivot: [0, 0.2, 0], b: legs[1] }, { name: 'legs2', parent: 'loaf', pivot: [0, 0.2, 0], b: legs[2] },
    { name: 'ball', pivot: [0, B, 0], b: ball }, { name: 'roots', pivot: [0, 0, 0], b: roots },
  ];
  const kit = spec.map(p => paintedPart('rollo_' + p.name));
  if (kit.every(Boolean)) return buildRig(spec.map((p, i) => ({ ...p, made: kit[i] })));
  // the plates, front to back: each stands off the dome at its back edge, over the front of the next; its lower corners are round
  const TH = 1.8, ends = [[0.98, 0.34], [0.44, 0.04], [0.14, -0.26], [-0.16, -0.54], [-0.44, -0.79], [-0.7, -1.01], [-0.93, -1.235]];
  const ease = (a, lo) => { const k = clamp((Math.abs(a) - lo) / (1 - lo), 0, 1); return k * k; };
  ends.forEach(([z0, z1], n) => {
    const w = z0 - z1, back = (s) => z1 + ease(s, 0.55) * w * 0.55, front = (s) => (n ? z0 : z0 - ease(s, 0.1) * 0.5), off = n === 6 ? 0.02 : 0.075;
    const at = (s, v) => domeAt(front(s) + (back(s) - front(s)) * v, s * TH * (n ? 1 : 0.96), 1.0 + (n ? off * v : 0.075 + 0.02 * (1 - v)));
    bands.add(sheet(10, n ? 2 : 3, (i, j) => at(1 - i * 2, j)), 0, { colorFn: slate });
    // its cream edge: along the bottom, round the corner, over the back and down again; the first plate's goes all the way round and
    // frames his face
    const edge = [];
    for (let i = 0; i <= 8; i++) edge.push(at(-1 + i / 4, 1));
    if (n) { edge.unshift(at(-1, 0.1)); edge.push(at(1, 0.1)); } else for (let i = 8; i >= 0; i--) edge.push(at(-1 + i / 4, 0));
    const path = new THREE.CatmullRomCurve3(edge.map((p) => new THREE.Vector3(...p)), !n, 'centripetal');
    if (n < 6) bands.add(new THREE.TubeGeometry(path, n ? 14 : 22, n ? 0.038 : 0.055, n ? 3 : 4, !n), CREAM, { glow: 0.12 });
  });
  body.sphere(1, SHADE, { y: 0.44, sx: 0.84, sy: 0.32, sz: 0.8, z: -0.2, ws: 9, hs: 4 });
  // the shade under the first plate: a wall across him just before the second, so that nobody sees in behind his face
  const fan = new THREE.BufferGeometry(), ring = [];
  for (let i = 0; i < 12; i++) { const a = domeAt(0.47, -TH + (i / 12) * 2 * TH, 1), c = domeAt(0.47, -TH + ((i + 1) / 12) * 2 * TH, 1); ring.push(0, RY, 0.47, ...c, ...a); }
  fan.setAttribute('position', new THREE.Float32BufferAttribute(ring, 3));
  fan.computeVertexNormals();
  body.add(fan, 0x7d7690, { outline: false });
  // the face
  const FZ = 0.66, on = (x, y, k = 1) => { const u = x / 0.6, v = (y - FY) / 0.44; return FZ + 0.52 * Math.sqrt(Math.max(0, 1 - u * u - v * v)) * k; };
  head.sphere(1, SKIN, { y: FY, z: FZ, sx: 0.6, sy: 0.44, sz: 0.52, ws: 14, hs: 8, glow: 0.1 });
  for (const s of [-1, 1]) {
    const x = s * 0.21, y = FY + 0.08, z = on(x, y), turn = { ry: s * 0.36, rx: -0.12 };
    head.sphere(0.1, 0xf3b2a0, { x: s * 0.37, y: FY - 0.09, z: on(s * 0.37, FY - 0.09) - 0.01, sz: 0.25, sy: 0.7, ry: s * 0.7, ws: 7, hs: 3, outline: false });
    head.sphere(0.034, CREAM, { x: s * 0.23, y: FY + 0.235, z: on(s * 0.23, FY + 0.235) + 0.014, sx: 2.5, rz: -s * 0.22, ry: s * 0.4, ws: 6, hs: 4, glow: 0.12 });
    // awake: a white with a dark eye, half under a heavy lid
    eyes.sphere(0.088, 0xfffaf0, { x, y, z: z - 0.012, sx: 1.2, sy: 0.9, sz: 0.35, ...turn, ws: 8, hs: 4, outline: false, glow: 0.15 });
    eyes.sphere(0.064, 0x2a2440, { x: x - s * 0.012, y: y - 0.012, z: z + 0.012, sy: 1.1, sz: 0.4, ...turn, ws: 7, hs: 4, outline: false });
    eyes.sphere(0.017, 0xffffff, { x: x + 0.016, y: y + 0.004, z: z + 0.04, ws: 5, hs: 3, glow: 1, outline: false });
    eyes.sphere(0.112, SKIN, { x, y: y + 0.018, z: z - 0.014, sx: 1.12, sy: 0.9, sz: 0.5, t1: Math.PI / 2, ...turn, ws: 8, hs: 3, outline: false, glow: 0.1 });
    eyes.box(0.21, 0.022, 0.03, INK, { x, y: y + 0.018, z: z + 0.036, rz: -s * 0.06, ...turn, outline: false });
    // asleep: a soft curve
    shut.torus(0.075, 0.014, INK, { x, y: y + 0.02, z: z + 0.012, arc: Math.PI, rz: Math.PI, ry: s * 0.36, ts: 6, rs: 3, outline: false });
    // dizzy: a spiral
    const sp = [];
    for (let i = 0; i <= 10; i++) { const a = i * 1.15, r = 0.012 + i * 0.0088; sp.push([Math.cos(a) * r * s, Math.sin(a) * r, 0]); }
    dizzy.sphere(0.112, 0xfffaf0, { x, y, z: z - 0.012, sz: 0.3, ...turn, ws: 8, hs: 4, outline: false, glow: 0.15 });
    dizzy.tube(sp, 0.013, 0x2a2440, { x, y, z: z + 0.03, ...turn, tseg: 11, rs: 3, outline: false });
    // short feelers with round ends
    const f = feelers[s > 0 ? 0 : 1];
    limb(f, [[s * 0.2, 1.14, 0.7], [s * 0.23, 1.36, 0.74], [s * 0.31, 1.45, 0.79], [s * 0.41, 1.42, 0.84]], [0.045, 0.045, 0.05, 0.07], SKIN, { tseg: 4, rs: 5, glow: 0.1 });
    f.sphere(0.082, SKIN, { x: s * 0.42, y: 1.415, z: 0.845, ws: 7, hs: 4, glow: 0.1 });
  }
  head.torus(0.085, 0.015, INK, { y: FY - 0.1, z: on(0, FY - 0.1) + 0.008, arc: Math.PI, rz: Math.PI, sy: 0.7, ts: 8, rs: 3, outline: false });
  // the plume: one big feather curling over, a round one before it and one behind it under the curl; it curls to his left and back, so
  // that it shows from the front and from the side
  const feather = (T, pts, r, tseg) => limb(plume, pts.map(([y, d]) => [d * Math.sin(T), 1.22 + y, 0.24 - d * Math.cos(T)]), r, 0, { colorFn: red, tseg, rs: 6, glow: 0.06 });
  feather(0.95, [[0, 0], [0.32, -0.1], [0.64, 0.02], [0.78, 0.3], [0.62, 0.6], [0.36, 0.62], [0.32, 0.44], [0.46, 0.4]], [0.09, 0.2, 0.26, 0.25, 0.2, 0.14, 0.1, 0.05], 12);
  feather(0.3, [[0, -0.02], [0.22, -0.2], [0.44, -0.22], [0.54, -0.1]], [0.08, 0.15, 0.16, 0.06], 5);
  feather(1.7, [[0.04, 0.02], [0.2, 0.17], [0.27, 0.32], [0.18, 0.4]], [0.08, 0.12, 0.11, 0.04], 5);
  // seven pairs of round feet, in three sets that step in turn; the first pair are his paws
  for (let k = 0; k < 7; k++) for (const s of [-1, 1]) {
    const p = k === 0;
    legs[k % 3].sphere(p ? 0.19 : 0.155, p ? SKIN : SHADE, { x: s * (p ? 0.3 : 0.6 - Math.max(0, k - 4) * 0.09), y: p ? 0.15 : 0.13, z: p ? 0.92 : 0.86 - k * 0.27, sy: 0.85, sz: 1.15, ws: 7, hs: 4 });
  }
  // the ball: plates like the wedges of an orange, their edges raised, poles at his sides; the plume's tip and, at the front, a slot
  // he peeks out of
  const W = 7;
  ball.sphere(B - 0.02, 0, { y: B, rz: Math.PI / 2, ws: 16, hs: 8, colorFn: slate });
  for (let i = 0; i < W; i++) {
    const a = (i / W) * TAU + 0.45, pts = [];
    for (let j = 0; j <= 6; j++) { const h = (j / 6 - 0.5) * 2.7, c = Math.cos(h) * B; pts.push([Math.sin(h) * B, B + Math.cos(a) * c, Math.sin(a) * c]); }
    ball.tube(pts, 0.045, CREAM, { tseg: 6, rs: 3, glow: 0.12 });
  }
  for (const s of [-1, 1]) ball.sphere(0.17, CREAM, { x: s * (B - 0.02), y: B, sy: 0.4, rz: Math.PI / 2, ws: 9, hs: 3, glow: 0.12 });
  limb(ball, [[0.02, B + 0.74, -0.18], [0.03, B + 0.98, -0.22], [0.05, B + 1.02, -0.42], [0.05, B + 0.88, -0.48]], [0.08, 0.12, 0.1, 0.05], 0, { colorFn: red, tseg: 5, rs: 6, glow: 0.06 });
  ball.sphere(0.24, 0x2c3654, { y: B + 0.04, z: B - 0.17, sx: 1.35, sy: 0.5, sz: 0.85, ws: 9, hs: 4, outline: false });
  for (const s of [-1, 1]) {
    ball.sphere(0.062, 0xfff6e0, { x: s * 0.13, y: B + 0.035, z: B + 0.012, sz: 0.4, ws: 9, hs: 4, glow: 0.7, outline: false });
    ball.sphere(0.034, 0x2a2440, { x: s * 0.13, y: B + 0.03, z: B + 0.036, sz: 0.4, ws: 8, hs: 4, outline: false });
  }
  // the roots that close round him in a pit-plate
  for (let i = 0; i < 4; i++) {
    const pts = [];
    for (let j = 0; j <= 4; j++) { const a = (i / 4) * TAU + j * 0.5, r = 1.04 - Math.sin((j / 4) * Math.PI) * 0.12; pts.push([Math.sin(a) * r, 0.02 + Math.sin((j / 4) * Math.PI) * 0.4 + (i % 2) * 0.06, Math.cos(a) * r]); }
    limb(roots, pts, [0.05, 0.1, 0.12, 0.1, 0.03], i % 2 ? 0x8a5a3c : 0x6f4630, { tseg: 5, rs: 4 });
  }
  return buildRig(spec);
}

/** the procedural body of boss `id` (its key's short part: 'rollo' of 'under_roots:rollo') */
export function bossDef(id) {
  return cached('boss_' + id, () => {
    if (id === 'rollo') return rolloRig();
    const body = new GB(), head = new GB(), armL = new GB(), armR = new GB(), legL = new GB(), legR = new GB();
    if (id === 'woods') {
      // Grumble Shroom: purple/gold mushroom king
      body.lathe([[0, 0.2], [0.95, 0.2], [1.05, 0.6], [0.95, 1.3], [0.7, 1.75], [0, 1.8]], 0xf5d0b0, { seg: 20 });
      for (const [x, y, z, r] of [[0.7, 0.5, 0.5, 0.25], [-0.8, 0.8, 0.4, 0.22], [0.5, 1.2, -0.7, 0.2]]) body.sphere(r, 0x8ab040, { x, y, z, sy: 0.5, ws: 10, hs: 6 });
      // face
      face(body, { y: 1.3, z: 0.86, dx: 0.28, r: 0.1, angry: true, smile: false, by: 1.08, bdx: 0.5, bz: 0.78, browY: 1.5 });
      // moustache + beard
      for (const sd of [-1, 1]) body.sphere(0.28, 0xfff6ea, { x: sd * 0.25, y: 1.02, z: 0.85, sx: 1.4, sy: 0.55, sz: 0.6, rz: sd * 0.35, ws: 14, hs: 8 });
      body.cone(0.45, 0.75, 0xfff6ea, { y: 0.62, z: 0.78, rx: Math.PI + 0.25, seg: 12, sz: 0.6 });
      for (const [b, x] of [[legL, 0.45], [legR, -0.45]]) b.sphere(0.32, 0x8a5a3a, { x, y: 0.18, z: 0.15, sy: 0.6, sz: 1.3, ws: 12, hs: 8 });
      for (const [b, sd] of [[armL, 1], [armR, -1]]) { b.capsule(0.18, 0.4, 0xf5d0b0, { x: sd * 1.05, y: 0.95, rz: sd * 0.5 }); b.sphere(0.2, 0xf5d0b0, { x: sd * 1.25, y: 0.62, ws: 12, hs: 10 }); }
      // cap (head node)
      const capC = new THREE.Color(0x8a4a8a), capC2 = new THREE.Color(0xb06ab0), t = new THREE.Color();
      head.sphere(1.65, 0, { y: 1.75, sy: 0.68, t1: Math.PI * 0.58, ws: 26, hs: 14, colorFn: (x, y, z, nx, ny) => t.copy(capC).lerp(capC2, ny * 0.6).getHex() });
      head.lathe([[1.6, 0], [1.1, 0.2], [0, 0.25]], 0xf0d0b0, { y: 1.68, seg: 24 });
      for (const [a, th, r] of [[0, 0.55, 0.4], [1.7, 0.75, 0.35], [3.3, 0.6, 0.38], [4.7, 0.8, 0.33], [0.9, 1.15, 0.25], [2.5, 1.2, 0.25], [4.0, 1.15, 0.24], [5.6, 1.15, 0.24]]) {
        head.sphere(r, 0xf5c040, { x: Math.sin(a) * Math.sin(th) * 1.65, y: 1.75 + Math.cos(th) * 1.65 * 0.68, z: Math.cos(a) * Math.sin(th) * 1.65, sy: 0.3, rx: Math.cos(a) * th, rz: -Math.sin(a) * th, ws: 10, hs: 6, outline: false });
      }
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; head.sphere(0.2, 0x8ab040, { x: Math.sin(a) * 1.55, y: 1.65, z: Math.cos(a) * 1.55, sy: 0.6, ws: 8, hs: 6 }); }
      // crown
      head.cyl(0.5, 0.55, 0.3, 0xf5c040, { y: 2.95, seg: 14, glow: 0.15 });
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; head.cone(0.13, 0.32, 0xf5c040, { x: Math.sin(a) * 0.47, y: 3.25, z: Math.cos(a) * 0.47, seg: 6, glow: 0.15 }); head.sphere(0.06, 0xff4a5a, { x: Math.sin(a) * 0.47, y: 3.43, z: Math.cos(a) * 0.47, glow: 0.4, ws: 6, hs: 4, outline: false }); }
      head.sphere(0.11, 0xff4a5a, { y: 2.95, z: 0.53, glow: 0.5, ws: 8, hs: 6, outline: false });
      // baby shroom on cap
      head.cyl(0.06, 0.08, 0.2, 0xfff0d8, { x: 0.9, y: 2.75, z: 0.2, seg: 6 });
      head.sphere(0.18, 0xe2574c, { x: 0.9, y: 2.85, z: 0.2, t1: Math.PI * 0.55, sy: 0.7, ws: 10, hs: 6 });
      return buildRig([
        { name: 'body', pivot: [0, 0.2, 0], b: body }, { name: 'head', parent: 'body', pivot: [0, 1.7, 0], b: head },
        { name: 'armL', parent: 'body', pivot: [0.9, 1.25, 0], b: armL }, { name: 'armR', parent: 'body', pivot: [-0.9, 1.25, 0], b: armR },
        { name: 'legL', pivot: [0.45, 0.3, 0], b: legL }, { name: 'legR', pivot: [-0.45, 0.3, 0], b: legR },
      ]);
    }
    if (id === 'shores') {
      // Captain Pinch: giant red crab with pirate hat
      const RED = 0xe05a40;
      body.sphere(1.3, RED, { y: 1.0, sy: 0.6, sz: 0.85, ws: 24, hs: 16 });
      body.sphere(1.0, 0xffd0a0, { y: 0.85, z: 0.25, sy: 0.45, sz: 0.7, outline: false });
      body.shape(starShape(0.22, 0.1), 0.05, 0xf5c040, { x: -0.5, y: 0.95, z: 1.02, rx: -0.2, glow: 0.2, outline: false });
      for (const [x, y, z] of [[0.6, 1.4, 0.7], [0.75, 1.25, 0.8], [0.5, 1.25, 0.9]]) body.sphere(0.12, 0xe8dcc8, { x, y, z, sy: 0.6, ws: 8, hs: 6 });
      for (const sd of [-1, 1]) {
        body.cyl(0.07, 0.09, 0.55, RED, { x: sd * 0.4, y: 1.55, z: 0.45, seg: 8 });
        body.sphere(0.22, 0xffffff, { x: sd * 0.4, y: 1.88, z: 0.5, ws: 14, hs: 10 });
        body.sphere(0.12, INK, { x: sd * 0.4, y: 1.86, z: 0.68, ws: 10, hs: 8, outline: false });
        body.sphere(0.04, 0xffffff, { x: sd * 0.4 + 0.04, y: 1.9, z: 0.79, glow: 1, ws: 6, hs: 4, outline: false });
        body.box(0.32, 0.07, 0.07, INK, { x: sd * 0.38, y: 2.08, z: 0.6, rz: sd * 0.5, outline: false });
        body.sphere(0.13, 0xff9f9f, { x: sd * 0.75, y: 1.05, z: 0.95, sz: 0.3, sy: 0.6, ws: 8, hs: 5, outline: false });
      }
      body.torus(0.18, 0.035, INK, { y: 0.98, z: 1.05, arc: Math.PI, ts: 10, rs: 4, outline: false });
      // pirate hat
      body.cyl(0.5, 0.6, 0.35, 0x3a2a3a, { y: 1.7, z: -0.2, seg: 16, sx: 1.4 });
      body.box(1.5, 0.2, 0.5, 0x3a2a3a, { y: 1.62, z: -0.05, rx: -0.2 });
      body.box(1.55, 0.06, 0.08, 0xf5c040, { y: 1.68, z: 0.2, rx: -0.2, glow: 0.15 });
      body.torus(0.12, 0.03, 0xf5c040, { y: 1.88, z: 0.08, ts: 12, rs: 4, glow: 0.15, outline: false });
      body.sphere(0.25, 0xffffff, { x: 0.45, y: 2.1, z: -0.3, sx: 0.4, sy: 1.6, rz: -0.5, ws: 8, hs: 6 });
      for (let k = 0; k < 4; k++) for (const [b, sd] of [[legL, 1], [legR, -1]]) {
        b.cyl(0.09, 0.07, 1.0, 0xd04a30, { x: sd * (1.2 + k * 0.05), y: 0.45, z: -0.55 + k * 0.38, rz: sd * 0.85, seg: 6 });
      }
      for (const [b, sd] of [[armL, 1], [armR, -1]]) {
        b.cyl(0.14, 0.16, 0.7, RED, { x: sd * 1.35, y: 1.25, z: 0.5, rz: sd * 0.9, seg: 8 });
        b.sphere(0.5, RED, { x: sd * 1.75, y: 1.75, z: 0.65, sy: 0.85, ws: 16, hs: 12 });
        b.cone(0.24, 0.6, 0xf07050, { x: sd * 1.85, y: 2.3, z: 0.8, rx: 0.25, seg: 8 });
        b.cone(0.2, 0.5, 0xf07050, { x: sd * 1.55, y: 2.25, z: 0.85, rx: 0.3, rz: sd * 0.35, seg: 8 });
      }
      return buildRig([
        { name: 'body', pivot: [0, 0.3, 0], b: body }, { name: 'head', parent: 'body', pivot: [0, 1.6, 0], b: head },
        { name: 'armL', parent: 'body', pivot: [1.1, 1.1, 0.4], b: armL }, { name: 'armR', parent: 'body', pivot: [-1.1, 1.1, 0.4], b: armR },
        { name: 'legL', parent: 'body', pivot: [1.0, 0.6, 0], b: legL }, { name: 'legR', parent: 'body', pivot: [-1.0, 0.6, 0], b: legR },
      ]);
    }
    // Frostbun: giant fluffy yeti bunny
    const W1 = new THREE.Color(0xe6eef8), W2 = new THREE.Color(0xffffff), t = new THREE.Color();
    const fluff = (x, y, z, nx, ny) => t.copy(W1).lerp(W2, ny * 0.5 + 0.5).getHex();
    body.sphere(1.25, 0, { y: 1.25, sy: 1.05, ws: 22, hs: 16, colorFn: fluff });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; body.sphere(0.45, 0, { x: Math.sin(a) * 1.1, y: 0.85 + (i % 3) * 0.35, z: Math.cos(a) * 1.0, ws: 12, hs: 9, colorFn: fluff }); }
    body.sphere(0.9, 0xf8f4f0, { y: 1.1, z: 0.5, sy: 1.0, sz: 0.6, outline: false });
    for (const sd of [-1, 1]) {
      body.add(new THREE.OctahedronGeometry(0.28, 0), 0xa8dcff, { x: sd * 1.15, y: 1.9, z: -0.1, sy: 1.8, rz: -sd * 0.6, flat: true, glow: 0.3 });
      body.add(new THREE.OctahedronGeometry(0.18, 0), 0xc8ecff, { x: sd * 1.3, y: 1.6, z: 0.2, sy: 1.6, rz: -sd * 0.9, flat: true, glow: 0.3 });
    }
    head.sphere(0.85, 0, { y: 2.55, ws: 22, hs: 16, colorFn: fluff });
    face(head, { y: 2.6, z: 0.8, dx: 0.28, r: 0.09, angry: true, smile: false, blushCol: 0x9cc8f0, by: 2.38, bdx: 0.48, bz: 0.74, browY: 2.8 });
    head.torus(0.1, 0.025, INK, { y: 2.3, z: 0.84, arc: Math.PI, ts: 10, rs: 4, outline: false });
    head.sphere(0.07, 0xffb0c0, { y: 2.45, z: 0.86, ws: 8, hs: 6, outline: false });
    for (const sd of [-1, 1]) {
      head.capsule(0.22, 1.1, 0xffffff, { x: sd * 0.42, y: 3.65, rz: -sd * 0.22 });
      head.capsule(0.12, 0.8, 0xffc0cc, { x: sd * 0.43, y: 3.6, z: 0.12, rz: -sd * 0.22, sz: 0.4, outline: false });
      head.cone(0.24, 0.35, 0xa8dcff, { x: sd * 0.57, y: 4.25, rz: -sd * 0.22, seg: 8, glow: 0.3 });
      for (let k = 0; k < 3; k++) head.cone(0.06, 0.2, 0xc8ecff, { x: sd * (0.5 + k * 0.08), y: 4.05 - k * 0.06, z: 0.15, rx: Math.PI, seg: 5, glow: 0.3, outline: false });
    }
    for (const [b, sd] of [[legL, 1], [legR, -1]]) {
      b.sphere(0.45, 0xffffff, { x: sd * 0.6, y: 0.3, z: 0.25, sy: 0.65, sz: 1.3, ws: 14, hs: 10 });
      b.sphere(0.2, 0x7a9cd8, { x: sd * 0.6, y: 0.28, z: 0.78, sz: 0.4, ws: 10, hs: 8, outline: false });
      for (let k = 0; k < 3; k++) b.sphere(0.08, 0x7a9cd8, { x: sd * 0.6 + (k - 1) * 0.15, y: 0.48, z: 0.76, sz: 0.4, ws: 6, hs: 4, outline: false });
    }
    for (const [b, sd] of [[armL, 1], [armR, -1]]) {
      b.capsule(0.32, 0.6, 0xffffff, { x: sd * 1.35, y: 1.3, rz: sd * 0.35 });
      b.sphere(0.36, 0xf4f8ff, { x: sd * 1.5, y: 0.8, z: 0.1, ws: 12, hs: 10 });
      b.sphere(0.16, 0x7a9cd8, { x: sd * 1.5, y: 0.75, z: 0.43, sz: 0.4, ws: 8, hs: 6, outline: false });
    }
    return buildRig([
      { name: 'body', pivot: [0, 0.4, 0], b: body }, { name: 'head', parent: 'body', pivot: [0, 2.0, 0], b: head },
      { name: 'armL', parent: 'body', pivot: [1.2, 1.7, 0], b: armL }, { name: 'armR', parent: 'body', pivot: [-1.2, 1.7, 0], b: armR },
      { name: 'legL', pivot: [0.6, 0.4, 0], b: legL }, { name: 'legR', pivot: [-0.6, 0.4, 0], b: legR },
    ]);
  });
}

// ---------------------------------------------------------------- the Starkin (S-090)
/** a sheet laid on the surface at(u, v) → [x, y, z], u and v 0-1, u running anticlockwise seen from outside and v downward: nu × nv
 *  quads over the window `u`, `v`; `off` m proud of it, `flip` faces inward. The colour is one for each face, so an edge stays an edge */
function layOver(b, at, color, { u = [0, 1], v = [0, 1], nu = 12, nv = 3, off = 0, flip = false, colorFn = null, ...o } = {}) {
  const P = [], E = 1e-3, a = new THREE.Vector3(), d = new THREE.Vector3(), e = new THREE.Vector3(), n = new THREE.Vector3();
  const pos = [], nor = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const x = u[0] + ((u[1] - u[0]) * i) / nu, y = v[0] + ((v[1] - v[0]) * j) / nv, y0 = Math.min(y, v[1] - E), y1 = Math.min(Math.max(y0, v[0] + E), 1 - E);
    a.set(...at(x, y));
    d.set(...at(x + E, y1)).sub(e.set(...at(x - E, y1)));
    e.set(...at(x, y1 + E)).sub(n.set(...at(x, y1 - E)));
    n.crossVectors(e, d).normalize();
    a.addScaledVector(n, off);
    P.push(a.clone()); pos.push(a.x, a.y, a.z);
    if (flip) n.negate();
    nor.push(n.x, n.y, n.z);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const p = j * (nu + 1) + i, q = p + 1, r = p + nu + 1, s = r + 1;
    for (const [k, l, m] of [[p, r, q], [q, r, s]]) {
      if (P[k].distanceToSquared(P[l]) < 1e-9 || P[l].distanceToSquared(P[m]) < 1e-9 || P[m].distanceToSquared(P[k]) < 1e-9) continue;   // (a pole)
      idx.push(...(flip ? [k, m, l] : [k, l, m]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return b.add(g, color, { ...o, colorFn });
}

/** the starkin rig family (cast.md "Rig families", #mote): a small light with a round face, made of light and never lit: no feet (it
 *  trails into a wisp), no shadow. `look`: a js/content/looks.js record, `acc` what it wears: a patched cloak (its lining is drawn too),
 *  a hood with the face in its shade, three firefly jars at the hem, a cracked lens for a brooch or a star for a pendant. 1 m from the
 *  wisp's tip (y 0) to the top; scale it by h. Nodes: body > cloak, light (what shows under the cloak), wisp, jars, brooch, pendant, head >
 *  skull, face, eyes, brows, mouth, glints (the eyes in the hood's shade), hood, cowl (the hood laid back). js/starkin.js shows, lights and moves them */
export const starkinDef = inSteps(function* (look) {   // (S-087b: in pieces, js/starkin.js standIns)
  const key = 'starkin_' + JSON.stringify([look.pal, look.acc]);
  if (!defCache[key]) {
    const C = Object.fromEntries(Object.entries(look.pal).map(([k, c]) => [k, Array.isArray(c) ? c.map((x) => new THREE.Color(x).getHex()) : new THREE.Color(c).getHex()]));
    const wears = (x) => look.acc.includes(x), G = {}, part = (name) => (G[name] = new GB()), mix = new THREE.Color(), mix2 = new THREE.Color();
    // the painted pieces (tools/art/mote) are Mote's own, who wears the cloak: a plain little light keeps its shapes in its own colours
    const made = {}, painted = function* (name) { const p = wears('cloak') ? yield* paintedSteps('mote_' + name) : null; if (p) { made[name] = p; yield; } return !!p; };
    const blend = (a, b, k) => mix.set(a).lerp(mix2.set(b), clamp(k, 0, 1)).getHex();
    const HY = 0.765, NECK = 0.6;                          // the head's middle, and where it turns
    const EDGE = 0x3d2416, BRASS = 0xb9833f;
    // ---- the light: a wisp that swings twice as it thins out, what shows under the cloak, the head with its little curl
    const wispX = (v) => 0.075 * Math.sin(v * 4.6) * (0.25 + v), wispR = (v) => 0.115 * (1 - v) ** 0.8 * (1 + 0.3 * Math.sin(v * 5)) + 0.004;
    const wisp = (u, v) => [wispX(v) + Math.sin(u * TAU) * wispR(v), 0.32 * (1 - v), Math.cos(u * TAU) * wispR(v) - 0.05 * v * v];
    layOver(part('wisp'), wisp, 0, { nu: 7, nv: 7, glow: 1, colorFn: (x, y) => blend(C.core, C.glow, 0.25 + (y - 0.06) / 0.14) });
    part('light').add(new THREE.CapsuleGeometry(0.125, 0.16, 2, 8), C.core, { y: 0.44, glow: 1, outline: false });
    yield;
    if (!(yield* painted('skull'))) {
    const round = new THREE.SphereGeometry(0.192, 13, 9), RP = round.attributes.position, tip = new THREE.Vector3(-0.42, 0.88, -0.22).normalize(), q = new THREE.Vector3();
    for (let i = 0; i < RP.count; i++) {
      q.fromBufferAttribute(RP, i);
      const k = Math.max(0, q.clone().normalize().dot(tip)) ** 9;
      q.y *= 0.97; q.addScaledVector(tip, 0.075 * k);
      RP.setXYZ(i, q.x, q.y, q.z);
    }
    round.computeVertexNormals();
    part('skull').add(round, 0, { y: HY, glow: 1, colorFn: (x, y, z) => blend(C.core, C.glow, 0.95 - z * 4.2 + (0.72 - y) * 1.2) });
    }
    // the face: a soft disc with two dot eyes, brows up in the middle (worried) and a small mouth; in the hood's shade only its glints
    dome(part('face'), 0.142, C.face, { y: HY - 0.005, z: 0.148, deep: 0.05, ws: 12, glow: 1 });
    const eyes = part('eyes'), glints = part('glints'), on = (x, y) => 0.148 + 0.05 * Math.sqrt(Math.max(0, 1 - (x * x + y * y) / 0.142 ** 2));
    for (const sd of [-1, 1]) {
      dome(eyes, 0.022, C.ink, { x: sd * 0.06, y: HY + 0.012, z: on(0.06, 0.02) - 0.002, sy: 1.4, deep: 0.014, ws: 8 });
      eyes.add(new THREE.CircleGeometry(0.0065, 5), 0xffffff, { x: sd * 0.06 + 0.007, y: HY + 0.026, z: on(0.06, 0.02) + 0.0125, glow: 1, outline: false });
      eyes.add(new THREE.CircleGeometry(0.021, 7), 0xffb98a, { x: sd * 0.096, y: HY - 0.034, z: on(0.098, 0.034) + 0.007, ry: sd * 0.55, sy: 0.7, glow: 0.7, outline: false });
      dome(glints, 0.021, 0xffe08a, { x: sd * 0.058, y: HY + 0.004, z: 0.2, sy: 1.5, deep: 0.012, ws: 8, glow: 1 });
    }
    const mouth = part('mouth'), brows = part('brows');
    for (const sd of [-1, 1]) brows.box(0.036, 0.0075, 0.006, C.mouth, { x: sd * 0.064, y: HY + 0.064, z: on(0.064, 0.064) + 0.002, rz: -sd * 0.42, outline: false });
    mouth.torus(0.021, 0.0052, C.mouth, { y: HY - 0.052, z: on(0, 0.05) + 0.001, arc: Math.PI, ts: 6, rs: 3, outline: false });
    yield;
    if (wears('cloak') && !(yield* painted('cloak'))) {
      const cloak = part('cloak');
      // a bell of cloth, its hem in soft scallops, lifted in front where the jars hang
      const hem = (a, v) => (0.05 * Math.max(0, Math.cos(a)) ** 2 - 0.012 * Math.cos(a * 6)) * v ** 5;
      const at = (u, v) => { const a = u * TAU, r = 0.1 + 0.215 * (0.62 * v + 0.38 * v * v) + 0.03 * v ** 6; return [Math.sin(a) * r, 0.635 - 0.375 * v + hem(a, v), Math.cos(a) * r]; };
      const dark = blend(C.cloth, 0x1d1430, 0.45), light = blend(C.cloth, 0x7d6aa8, 0.4);
      layOver(cloak, at, 0, { nu: 18, nv: 4, glow: 0.3, colorFn: (x, y, z, nx, ny) => blend(dark, light, 0.25 + (y - 0.26) * 1.1 + ny * 0.3) });
      // the lining, warm with the light inside it toward the hem
      layOver(cloak, at, 0, { nu: 18, nv: 2, off: -0.008, flip: true, glow: 0.55, outline: false, colorFn: (x, y) => blend(0xb98a55, dark, (y - 0.26) / 0.2) });
      // what he has sewn on, each on its dark edge: sea-glass at his right hip, sailcloth in front, moth wing over the left shoulder
      const patch = (u0, u1, v0, v1, c, nu = 2) => {
        layOver(cloak, at, EDGE, { u: [u0 - 0.009, u1 + 0.009], v: [v0 - 0.028, v1 + 0.028], nu, nv: 1, off: 0.004, outline: false });
        layOver(cloak, at, c, { u: [u0, u1], v: [v0, v1], nu, nv: 1, off: 0.008, glow: 0.4, outline: false });
      };
      patch(-0.21, -0.1, 0.5, 0.82, C.patches[0]);
      patch(-0.035, 0.065, 0.6, 0.86, C.patches[1]);
      patch(0.11, 0.24, 0.26, 0.5, C.patches[3]);
      patch(0.13, 0.225, 0.56, 0.76, C.patches[2]);
      patch(0.42, 0.56, 0.42, 0.7, C.patches[1]);
      for (let k = 0; k < 14; k++) layOver(cloak, at, C.stitch, { u: [k / 14 + 0.012, k / 14 + 0.05], v: [0.91, 0.94], nu: 1, nv: 1, off: 0.007, glow: 0.5, outline: false });
      cloak.torus(0.115, 0.034, light, { y: NECK + 0.015, z: 0.005, rx: Math.PI / 2, sz: 1.15, rs: 4, ts: 10, glow: 0.3 });
    }
    yield;
    if (wears('hood') && !((yield* painted('hood')) & (yield* painted('cowl')))) {
      // most of a ball, open to the front, its brow over his eyes and its point sagging back
      const R = 0.242, OPEN = 1.06, back = new THREE.Vector3(0.22, 0.86, -0.46).normalize(), hood = part('hood'), h = new THREE.Vector3();
      const at = (u, v) => {
        const a = -u * TAU, p = OPEN + (Math.PI - OPEN) * v;   // (v runs from the opening to the back)
        h.set(Math.sin(p) * Math.sin(a) * 1.04, Math.sin(p) * Math.cos(a), Math.cos(p));
        const k = Math.max(0, h.dot(back)) ** 8;
        h.multiplyScalar(R).addScaledVector(back, 0.13 * k); h.x += 0.05 * k * k; h.z -= 0.05 * k * k;
        return [h.x, HY + h.y, h.z - 0.012 + h.y * 0.2 * (1 - v)];
      };
      const dark = blend(C.cloth, 0x1d1430, 0.45), light = blend(C.cloth, 0x7d6aa8, 0.4);
      layOver(hood, at, 0, { nu: 16, nv: 5, glow: 0.3, colorFn: (x, y, z, nx, ny) => blend(dark, light, 0.35 + ny * 0.45) });
      layOver(hood, at, 0x241a35, { nu: 14, nv: 2, off: -0.012, flip: true, outline: false });
      const rim = new THREE.CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => new THREE.Vector3(...at(i / 14, 0))), true);
      hood.add(new THREE.TubeGeometry(rim, 14, 0.021, 4, true), light, { glow: 0.3 });
      const patch = (u0, u1, v0, v1, c) => {
        layOver(hood, at, EDGE, { u: [u0 - 0.012, u1 + 0.012], v: [v0 - 0.03, v1 + 0.03], nu: 2, nv: 1, off: 0.005, outline: false });
        layOver(hood, at, c, { u: [u0, u1], v: [v0, v1], nu: 2, nv: 1, off: 0.009, glow: 0.4, outline: false });
      };
      patch(0.86, 0.99, 0.22, 0.46, C.patches[0]);
      patch(0.7, 0.82, 0.2, 0.44, C.patches[1]);
      for (let k = 0; k < 12; k++) layOver(hood, at, C.stitch, { u: [k / 12 + 0.012, k / 12 + 0.055], v: [0.1, 0.125], nu: 1, nv: 1, off: 0.007, glow: 0.5, outline: false });
      // laid back: a thick roll round his neck, higher behind
      part('cowl').torus(0.15, 0.052, light, { y: NECK + 0.045, z: -0.03, rx: Math.PI / 2 + 0.32, sz: 0.9, rs: 5, ts: 12, glow: 0.3 });
    }
    yield;
    if (wears('jars') && !(yield* painted('jars'))) {
      const jars = part('jars');
      for (const [a, y] of [[-0.62, 0.225], [0.1, 0.2], [0.78, 0.235]]) {
        const x = Math.sin(a) * 0.325, z = Math.cos(a) * 0.325;
        jars.cyl(0.034, 0.038, 0.062, C.jar, { x, y: y - 0.02, z, seg: 7, glow: 1 });
        jars.cyl(0.026, 0.03, 0.016, BRASS, { x, y: y + 0.019, z, seg: 6, glow: 0.2, outline: false });
        jars.box(0.006, 0.05, 0.006, BRASS, { x, y: y + 0.045, z, outline: false });
      }
    }
    if (wears('brooch') && !(yield* painted('brooch'))) {
      const b = part('brooch'), at = { y: NECK + 0.002, z: 0.158, rx: Math.PI / 2 - 0.12 };
      b.cyl(0.05, 0.05, 0.016, BRASS, { ...at, seg: 10, glow: 0.25 });
      b.cyl(0.037, 0.037, 0.022, C.lens, { ...at, seg: 10, glow: 0.6, outline: false });
      for (const [a, l] of [[0.4, 0.03], [1.5, 0.022], [2.9, 0.036], [4.1, 0.024], [5.2, 0.04]]) b.box(0.0045, l, 0.005, C.crack, { x: 0.006 + Math.sin(a) * l / 2, y: at.y + 0.007 + Math.cos(a) * l / 2, z: 0.1705, rz: -a, outline: false });
    }
    if (wears('pendant')) part('pendant').shape(starShape(0.052, 0.026), 0.016, C.jar, { y: NECK - 0.005, z: 0.165, glow: 0.9, bevel: 0.004 });
    const N = [0, NECK, 0], node = (name, parent, pivot) => (made[name] || G[name] ? [{ name, parent, pivot, b: G[name], made: made[name], noShadow: true }] : []);
    yield;
    const def = yield* rigSteps([
      { name: 'body', pivot: [0, 0.45, 0], b: new GB(), noShadow: true },
      ...node('cloak', 'body', [0, 0.635, 0]), ...node('light', 'body', [0, 0.45, 0]), ...node('wisp', 'body', [0, 0.32, 0]), ...node('jars', 'body', [0, 0.28, 0]),
      ...node('brooch', 'body', N), ...node('pendant', 'body', N), ...node('cowl', 'body', N),
      { name: 'head', parent: 'body', pivot: N, b: new GB(), noShadow: true },
      ...node('skull', 'head', [0, HY, 0]), ...node('face', 'head', [0, HY, 0]), ...node('eyes', 'head', [0, HY, 0]), ...node('mouth', 'head', [0, HY - 0.052, 0]), ...node('brows', 'head', [0, HY, 0]),
      ...node('glints', 'head', [0, HY, 0]), ...node('hood', 'head', N),
    ]);
    cached(key, () => def);
  }
  return defCache[key];
});

// ---------------------------------------------------------------- pickups & small things
export function gemBuilt() {
  return cached('gem', () => {
    const part = paintedPart('gem');
    if (part) return part;
    const b = new GB();
    b.add(new THREE.OctahedronGeometry(0.17, 0), 0x2ed6b0, { sy: 1.25, flat: true, glow: 0.35 });
    b.add(new THREE.OctahedronGeometry(0.09, 0), 0xb8fff0, { sy: 1.2, z: 0.07, y: 0.04, flat: true, glow: 0.7, outline: false });
    return b.build();
  });
}
export function heartBuilt() {
  return cached('heart', () => {
    const part = paintedPart('heart');
    if (part) return part;
    const b = new GB();
    b.shape(heartShape(0.42), 0.09, 0xff4a6a, { glow: 0.3 });
    b.sphere(0.05, 0xffffff, { x: -0.1, y: 0.08, z: 0.09, glow: 1, ws: 6, hs: 4, outline: false });
    return b.build();
  });
}
/** a heart petal (S-072, the ART BRIEF col_petal, bible/systems.md#brief-collect): a soft little heart 0.3 m across, puffed a
 *  few cm either way, pink, paling to its glowing rim. 40 triangles: a fan of 20 on each side */
export function petalBuilt() {
  return cached('petal', () => {
    const part = paintedPart('petal');
    if (part) return part;
    const b = new GB(), edge = heartShape(0.3).getPoints(5).slice(0, 20), c = [0, 0.005], puff = 0.035, pos = [], nor = [];
    for (const side of [1, -1]) edge.forEach((p, i) => {
      const q = edge[(i + 1) % edge.length], [u, v] = side > 0 ? [p, q] : [q, p];
      pos.push(c[0], c[1], side * puff, u.x, u.y, 0, v.x, v.y, 0);
      nor.push(0, 0, side);
      for (const e of [u, v]) { const n = new THREE.Vector3(e.x - c[0], e.y - c[1], 0).normalize().multiplyScalar(0.8); nor.push(n.x, n.y, side * 0.6); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    // round the brief's #ff9fc0: with its #fff0f5 at the edge the fan made most of the heart white; the glow and the rim light pale it
    b.add(g, 0, { colorFn: (x, y, z) => (z ? 0xff7aa8 : 0xffb4cd), glow: 0.4 });
    return b.build();
  });
}
export function seedBuilt(color) {
  return cached('seed' + color, () => {
    const id = Object.keys(SEEDS).find((k) => SEEDS[k].color === color);
    const part = id && paintedPart('seed_' + id);
    if (part) return part;
    const b = new GB();
    b.shape(starShape(0.32, 0.17), 0.12, color, { glow: 0.55 });
    b.shape(starShape(0.16, 0.085), 0.12, 0xffffff, { z: 0.06, glow: 0.8, outline: false });
    b.cyl(0.02, 0.025, 0.12, 0x5a9a3a, { y: 0.34, seg: 5, outline: false });
    b.sphere(0.08, 0x8fd14f, { x: 0.07, y: 0.42, sx: 1.4, sy: 0.4, rz: 0.5, ws: 8, hs: 5 });
    b.sphere(0.08, 0x8fd14f, { x: -0.07, y: 0.42, sx: 1.4, sy: 0.4, rz: -0.5, ws: 8, hs: 5 });
    return b.build();
  });
}
export function heartContainerBuilt() {
  return cached('heartc', () => {
    const part = paintedPart('heart_container');
    if (part) return part;
    const b = new GB();
    b.shape(heartShape(0.6), 0.14, 0xff5a7a, { glow: 0.4 });
    b.shape(heartShape(0.36), 0.14, 0xffd0dc, { z: 0.05, glow: 0.6, outline: false });
    return b.build();
  });
}
/** the item-get stand-in for an item with no model of its own yet (js/tool-run.js builtFor; S-035b): a cream gift box
 *  with a green ribbon */
/** Puddle's lily pad held up (S-077): the one under him, big enough to see, tipped toward whoever looks */
export function lilyPadBuilt() {
  return cached('lily_pad', () => {
    const { geo, ol } = paintedPart('puddle_pad_lily') || paintedPart('puddle_pad') || npcDef('puddle').byName.pad.built, up = (g) => g.clone().scale(0.13, 0.13, 0.13).rotateY(2.54).rotateX(1.05).translate(0, 0.18, 0), leaf = up(geo);   // (its notch up)
    leaf.attributes.glow.array.fill(0.12);
    return { geo: leaf, ol: ol && up(ol) };
  });
}
/** the Lamplighter's Chart as he holds it up (S-091): rolled, a blue ribbon with a gold bead round it */
export function chartBuilt() {
  return cached('chart', () => {
    const b = new GB(), rz = 0.95, on = (d) => ({ x: -Math.sin(rz) * d, y: 0.18 + Math.cos(rz) * d });
    b.cyl(0.1, 0.1, 0.62, 0xf1dfb8, { ...on(0), rz, seg: 12, glow: 0.12 });
    for (const k of [-1, 1]) {
      b.cyl(0.112, 0.112, 0.05, 0xe2c790, { ...on(k * 0.285), rz, seg: 12, glow: 0.12 });      // the edge of the sheet, rolled over
      b.cyl(0.05, 0.05, 0.012, 0xa9793f, { ...on(k * 0.312), rz, seg: 8, outline: false });    // looking into the roll
    }
    b.cyl(0.115, 0.115, 0.085, 0x7fa9d9, { ...on(0), rz, seg: 12, glow: 0.12 });
    for (const k of [-1, 1]) b.sphere(0.085, 0x8fb8e6, { x: k * 0.09, y: 0.2 + k * 0.05, z: 0.13, sx: 1.25, sy: 0.7, sz: 0.4, rz: k * 0.5, ws: 8, hs: 5, glow: 0.12 });
    for (const k of [-1, 1]) b.box(0.05, 0.17, 0.02, 0x7fa9d9, { x: k * 0.055, y: 0.06, z: 0.125, rz: k * 0.35, glow: 0.12 });
    b.sphere(0.042, 0xf5c040, { y: 0.19, z: 0.15, ws: 8, hs: 6, glow: 0.3 });
    return b.build();
  });
}
/** a page of the Lamplighters' Book (S-091): cream, ruled, brass at the corners of its bound edge */
export function logPageBuilt() {
  return cached('logpage', () => {
    const b = new GB();
    b.box(0.4, 0.52, 0.025, 0xf3e8cc, { y: 0.16, glow: 0.14 });
    b.box(0.05, 0.52, 0.035, 0x8a5a3c, { x: -0.185, y: 0.16, outline: false });
    for (const y of [-0.06, 0.38]) b.box(0.075, 0.07, 0.045, 0xd9a441, { x: -0.175, y, glow: 0.1, outline: false });
    for (let i = 0; i < 6; i++) b.box(i === 5 ? 0.14 : 0.25, 0.014, 0.03, 0xa98f6a, { x: i === 5 ? -0.03 : 0.025, y: 0.29 - i * 0.052, outline: false });
    b.box(0.17, 0.03, 0.03, 0x6b4430, { x: 0.02, y: 0.355, outline: false });
    return b.build();
  });
}
export function giftBoxBuilt() {
  return cached('giftbox', () => {
    const b = new GB();
    if (addPaintedPart(b, 'gift_box')) return b.build();
    b.box(0.42, 0.34, 0.42, 0xfff1d6, { glow: 0.3 });
    b.box(0.1, 0.35, 0.43, 0x7cc35a, { outline: false });
    b.box(0.43, 0.35, 0.1, 0x7cc35a, { outline: false });
    b.sphere(0.08, 0x8fd14f, { x: 0.07, y: 0.22, sx: 1.4, sy: 0.6, rz: 0.5, ws: 8, hs: 5 });
    b.sphere(0.08, 0x8fd14f, { x: -0.07, y: 0.22, sx: 1.4, sy: 0.6, rz: -0.5, ws: 8, hs: 5 });
    return b.build();
  });
}
/** the Glowbud Lantern (S-057, the ART BRIEF's code fallback; js/tools/lantern.js): a round glass bud in a two-leaf cap on a
 *  twig handle, its foot at the origin, 0.25 × s m tall. Only the bulb glows: by `glow` × the material's own glow */
export function lanternBuilt(s = 1, glow = 1) {
  return cached('lantern' + s + ':' + glow, () => {
    const b = new GB(), at = (x, y, z = 0) => ({ x: x * s, y: y * s, z: z * s });
    const kit = new GB(), scale = new THREE.Matrix4().makeScale(s, s, s);
    if (addPaintedPart(kit, 'lantern_twig', scale) && addPaintedPart(kit, 'lantern_bulb', scale)) {
      const g = kit.parts[1].attributes.glow;
      for (let i = 0; i < g.count; i++) g.setX(i, g.getX(i) * glow);
      return kit.build();
    }
    b.tube([[0, 0, 0], [0.008, 0.04, 0], [-0.004, 0.08, 0.003], [0, 0.115, 0]].map((p) => p.map((v) => v * s)), 0.0125 * s, 0x8a5a3c, { tseg: 4, rs: 5 });
    b.cyl(0.02 * s, 0.013 * s, 0.018 * s, 0x6b4430, { ...at(0, 0.006), seg: 6, outline: false });
    // the glass: a closed bud, a gold vein on every other rib
    const rib = (x, y, z) => (Math.cos(Math.atan2(x, z) * 5) > 0.7 ? 0xe8912e : y > 0.21 * s ? 0xf2a040 : 0xffc45a);
    b.lathe([[0.001, 0.1], [0.05, 0.118], [0.074, 0.155], [0.06, 0.2], [0.022, 0.236], [0.001, 0.25]].map((p) => p.map((v) => v * s)), 0, { seg: 10, colorFn: rib, glow: 0.36 * glow });
    // the two leaves that hold it
    for (const k of [-1, 1]) b.sphere(0.05 * s, 0x7aa63a, { ...at(k * 0.056, 0.122), sx: 0.32, sy: 1.0, sz: 0.95, rz: -k * 0.5, ws: 6, hs: 5 });
    return b.build();
  });
}
/** the dungeon item-gets (S-052, js/dungeon-mod.js; dungeons.md#entities): the small key (a brass key with a leaf bow),
 *  the Root Key (a brass key whose bow is a curl of root), the dungeon map (a folded paper map) and the Chime Stone (a
 *  round blue-grey pebble with a tiny brass bell) */
export function dungeonItemBuilt(kind) {
  return cached('dng_' + kind, () => {
    const b = new GB();
    if (addPaintedPart(b, 'item_' + kind, kind === 'key' ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, -0.22, -2.35, 'ZYX')).scale(new THREE.Vector3(1.45, 1.45, 1.45)) : undefined)) return b.build();   // (the small key lies along its stump: held, it is tipped bow up, its teeth clear of the hands)
    if (kind === 'key' || kind === 'rootkey') {
      const big = kind === 'rootkey', k = big ? 1.4 : 1;
      if (big) b.torus(0.13, 0.045, 0x8a5a36, { ts: 16, x: -0.22, glow: 0.2 });   // the root bow
      else b.sphere(0.1, 0xc9a24a, { x: -0.2, sx: 1.3, sz: 0.4, ws: 10, hs: 6, glow: 0.3 });   // the leaf bow
      b.box(0.36 * k, 0.05 * k, 0.05 * k, 0xc9a24a, { x: 0.06, glow: 0.3 });
      b.box(0.06 * k, 0.12 * k, 0.05 * k, 0xc9a24a, { x: 0.2 * k, y: -0.07 * k, glow: 0.3 });
      if (big) b.sphere(0.05, 0x7fb6c9, { x: -0.22, ws: 8, hs: 6, glow: 0.8, outline: false });
    } else if (kind === 'map') {
      b.box(0.44, 0.32, 0.03, 0xf4e6c6, { glow: 0.3 });
      b.box(0.012, 0.32, 0.035, 0xc98b4b, { outline: false });
      b.box(0.16, 0.012, 0.035, 0xc2563f, { x: 0.1, y: 0.05, outline: false });
    } else {
      b.sphere(0.2, 0x8fa4ad, { sy: 0.75, ws: 14, hs: 10, glow: 0.25 });
      b.cone(0.07, 0.1, 0xc9a24a, { y: 0.17, seg: 10, glow: 0.4 });
      b.sphere(0.05, 0xffe9a8, { y: 0.06, z: 0.17, ws: 8, hs: 6, glow: 0.9, outline: false });
    }
    return b.build();
  });
}
export function projectileBuilt(kind) {
  return cached('proj_' + kind, () => {
    const art = paintedPart('proj_' + kind) || (kind.startsWith('coconut') && paintedPart(kind));
    if (art) {
      // Inscribed radii in metres, allowing for the bubble's squash. Rollo's
      // harmless stone falls inside a separate damage decal.
      const drawRadius = { spore: 0.167, snowball: 0.178, bubble: 0.228 }[kind];
      // Expand the ink radially, to limit ink inside the grooves between lobes.
      if ((drawRadius || kind === 'coconut') && art.ol) {
        art.ol.scale(0.991, 0.991, 0.991);
        art.ol.setAttribute('normal', art.ol.attributes.position);
      }
      return { ...art, drawRadius };
    }
    const b = new GB();
    if (kind === 'spore') {
      b.sphere(0.18, 0xc07ad8, { glow: 0.5, ws: 12, hs: 8 });
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; b.sphere(0.06, 0xe8b8ff, { x: Math.sin(a) * 0.15, y: Math.cos(a) * 0.15, glow: 0.6, ws: 6, hs: 4, outline: false }); }
    } else if (kind === 'snowball') {
      b.sphere(0.2, 0xf4f8ff, { ws: 12, hs: 8, glow: 0.2 });
      b.sphere(0.08, 0xffffff, { x: 0.08, y: 0.1, z: 0.1, glow: 0.6, ws: 6, hs: 4, outline: false });
    } else if (kind === 'bubble') {
      b.sphere(0.24, 0x9ae0ff, { ws: 14, hs: 10, glow: 0.4 });
      b.sphere(0.07, 0xffffff, { x: -0.09, y: 0.1, z: 0.15, glow: 1, ws: 6, hs: 4, outline: false });
    } else if (kind === 'pebble') {   // S-061a: a round stone out of the roots
      b.sphere(0.3, 0x9c8468, { ws: 9, hs: 6, sy: 0.82, colorFn: (x, y, z, nx, ny) => (ny > 0.25 ? 0xb8a184 : 0x8a7258) });
    } else if (kind === 'coconut') {
      // S-089: brown husk with paler fibres and its three dark dots, bright enough to follow against black sand
      b.sphere(0.18, 0, { ws: 12, hs: 9, sy: 1.06, glow: 0.12, colorFn: (x, y, z) => (Math.sin(Math.atan2(x, z) * 8) > 0.5 ? 0xb98a58 : 0x8f6238) });
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; b.sphere(0.026, 0x3a2618, { x: Math.sin(a) * 0.05, y: Math.cos(a) * 0.05 + 0.03, z: 0.172, sz: 0.4, ws: 6, hs: 4, outline: false }); }
    } else if (kind === 'coconut_half') {
      // cut side up: the husk below, white flesh and the hollow in it (its rim's middle at the origin)
      b.sphere(0.17, 0x8f6238, { ws: 12, hs: 4, t0: Math.PI / 2, t1: Math.PI / 2, glow: 0.08 });
      b.add(new THREE.CircleGeometry(0.17, 12), 0xfff6e6, { rx: -Math.PI / 2, y: 0.002, glow: 0.25, outline: false });
      b.add(new THREE.CircleGeometry(0.105, 12), 0xe2cda8, { rx: -Math.PI / 2, y: 0.006, glow: 0.1, outline: false });
    } else {
      b.sphere(0.2, 0xffffff, { glow: 0.5 });
    }
    return b.build();
  });
}
