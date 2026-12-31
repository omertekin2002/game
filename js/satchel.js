// Pip's field bag. The rolled chart rides beneath his hood. Three little
// enamel pins remember the Starseeds he has found, even after planting.
import * as THREE from 'three';
import { GB, meshWithOutline } from './toon.js';
import { SEED_ORDER } from './data.js';
import { starShape, paintedPart } from './props.js';

const PI = Math.PI;
const hide = 0x8b4332, flap = 0xcb6635, seam = 0xffc275, ink = 0x592e34;
const brass = 0xfdb541, paper = 0xffedbd, blue = 0x1e777d;
const enamelColors = [0x6fce5c, 0x6cc0f5, 0xff7f6d];
const pin = { ws: 8, hs: 5, outline: false };

let built;
function sew() {
  const b = new GB();
  b.rbox(0.236, 0.164, 0.128, hide, { radius: 0.038 });
  b.rbox(0.216, 0.128, 0.058, blue, { y: -0.013, z: -0.052, radius: 0.023, outline: false });
  // Give the lower edge of the flap and its piping a common curve.
  const hem = x => .021 * (x / .11) ** 2;
  b.rbox(.238, .089, .067, flap, { y: .034, z: -.063, radius: .023 });
  const leather = b.parts.at(-1).attributes.position;
  for (let i = 0; i < leather.count; i++) {
    const y = leather.getY(i);
    leather.setY(i, y + hem(leather.getX(i)) * Math.max(0, (.06 - y) / .07));
  }
  const edge = Array.from({ length: 17 }, (_, i) => {
    const x = (i - 8) * .014;
    return [x, hem(x) + .001, -.095 + .009 * (x / .112) ** 10];
  });
  b.tube(edge, .003, seam, { rs: 5, tseg: 16, outline: false });
  for (let j = -5; j <= 5; j++) {
    const x = j * .012;
    b.box(.008, .0025, .002, paper, { x, y: .008 + hem(x), z: -.097, rz: Math.atan(3.48 * x), outline: false });
  }
  // A flat oval section keeps each shoulder loop soft where it bends
  // over the cape. The last station is hidden under the hood.
  for (const d of [-1, 1]) {
    const x = d * .081;
    const path = new THREE.CatmullRomCurve3([
      [.091, .044, .004], [.104, .078, .024], [.112, .099, .056],
      [.116, .12, .075], [.109, .144, .088], [.096, .177, .115],
    ].map(([u, v, w]) => new THREE.Vector3(u * d, v, w)));
    const strap = new THREE.TubeGeometry(path, 8, .009, 8);
    const p = strap.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const centre = path.getPointAt(Math.floor(i / 9) / 8);
      p.setX(i, centre.x + (p.getX(i) - centre.x) * 2.32);
    }
    strap.computeVertexNormals();
    b.add(strap, hide, { outline: false });
    // Rounded tabs and buckle rims, with the two flat faces capped.
    const tab = (w, h, depth, y, z, r, color) => {
      const shape = new THREE.Shape();
      for (let j = 0; j < 4; j++) {
        const cx = (j === 0 || j === 3 ? 1 : -1) * (w / 2 - r);
        const cy = (j < 2 ? 1 : -1) * (h / 2 - r);
        for (let k = 0; k <= 2; k++) {
          const a = (j + k / 2) * PI / 2;
          shape[j || k ? 'lineTo' : 'moveTo'](cx + r * Math.cos(a), cy + r * Math.sin(a));
        }
      }
      const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
      b.add(g, color, { x, y, z, outline: false });
    };
    tab(.023, .13, .022, -.001, -.1, .008, ink);
    tab(.035, .025, .014, -.014, -.107, .006, brass);
    tab(.02, .012, .004, -.014, -.108, .003, hide);
    b.sphere(.0047, brass, { x, y: -.05, z: -.1, ...pin, hs: 3 });
  }
  b.shape(starShape(.025, .013), .009, brass, { y: .038, z: -.1, glow: .19, bevel: .0016, outline: false });
  b.sphere(.006, paper, { y: .038, z: -.105, ...pin, hs: 4, glow: .1 });
  const roll = { y: .084, z: -.046, rz: PI / 2, seg: 24 };
  b.cyl(.032, .032, .262, paper, roll);
  b.box(.15, .0025, .0016, blue, { y: .092, z: -.077, outline: false });
  for (const d of [-1, 1]) {
    b.cyl(.036, .036, .022, hide, { ...roll, x: d * .084, seg: 18, outline: false });
    b.cyl(.033, .033, .008, brass, { ...roll, x: d * .115, seg: 18, open: true, outline: false });
    const curl = Array.from({ length: 27 }, (_, i) => {
      const a = i * .36, r = .005 + .00084 * i;
      return [d * .131, roll.y + r * Math.cos(a), roll.z + r * Math.sin(a)];
    });
    b.tube(curl, .0018, 0xa45639, { rs: 3, tseg: 22, outline: false });
  }
  const pins = [];
  for (let i = 0; i < 3; i++) {
    const p = { x: (1 - i) * .043, y: -.039, hs: 2, rx: -PI / 2, t1: PI / 2, outline: false };
    const dome = (r, z, depth, color) => {
      b.sphere(r, color, { ...p, z, sy: depth, sz: 1.1, ws: r < .005 ? 7 : 16 });
      return b.parts.at(-1);
    };
    dome(.0205, -.08, .53, brass);
    const enamel = dome(.015, -.087, .47, blue);
    const glint = dome(.0031, -.092, .6, blue);
    glint.translate(.005, .006, 0);
    pins.push(enamel, glint);
  }
  let i = 0;
  const ranges = [];
  for (const g of b.parts) {
    const n = g.attributes.position.count;
    if (pins.includes(g)) ranges.push([i, i + n]);
    i += n;
  }
  const { geo, ol } = b.build();
  let prev = 0;
  const c = new THREE.Color();
  function update(S) {
    if (!S) return;
    const mask = (S.seeds.woods ? 1 : 0) | (S.seeds.peaks ? 2 : 0) | (S.seeds.shores ? 4 : 0);
    if (mask === prev) return;
    prev = mask;
    const { color, glow } = geo.attributes;
    for (let j = 0; j < 3; j++) {
      const on = S.seeds[SEED_ORDER[j]] > 0;
      for (let part = 0; part < 2; part++) {
        const [start, end] = ranges[2 * j + part];
        c.set(on ? (part ? 0xffffff : enamelColors[j]) : blue);
        // Shade the enamel towards the bezel to keep the hues in full sun.
        for (let k = start; k < end; k++) {
          const shade = on && !part ? .66 + .34 * Math.max(0, -geo.attributes.normal.getZ(k)) ** 4 : 1;
          color.setXYZ(k, c.r * shade, c.g * shade, c.b * shade);
          glow.setX(k, on ? .25 : 0);
        }
      }
    }
    color.needsUpdate = glow.needsUpdate = true;
  }
  return { geo, ol, update };
}

// Same bag in the mirror, on foot and aboard Nori. The cloth follows the
// torso, the same ink, fade and scene layer as the rest of Pip.
export function satchel(parent, glb, mat, inkMat) {
  built ||= sew();
  // The tailoring is fitted to hero.glb. Share its transform and dither
  // in both the game and Tansy's fitting mirror.
  const suit = glb && paintedPart('tailoring');
  if (suit) {
    const trim = meshWithOutline(suit, mat, null, { cast: false });
    trim.name = 'Pip’s embroidery';
    parent.add(trim);
  }
  const bag = meshWithOutline(built, mat, inkMat, { cast: false });
  bag.name = 'Pip’s field bag';
  bag.position.set(0, glb ? 0.251 : 0.086, glb ? -0.177 : -0.224);
  bag.rotation.x = 0.084;
  parent.add(bag);
  return built.update;
}
