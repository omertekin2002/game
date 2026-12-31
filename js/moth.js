// The moth rig family (S-088; docs/roadmap/bible/cast.md "Rig families", #granny-wick, #flick, #the-wicklings): the moon moths of Duskwick, and later the Lamplighters. A bell of
// layered fluff on two paws, a thick ruff, a big round head with two feathers for feelers, and wings for arms. js/models.js builds a rig from mothParts(look); js/npcs.js moves it.
//  `look`: a js/content/looks.js record. wings: 'cloak' (hung round her like one) or 'spread' (out to either side); girth (1) how plump; tails: long trailing wing tails; drowsy: lids half
//   down (the node `lids`, which whoever wakes them hides), the droop and the sway are js/npcs.js's; eye (1) how big the eyes are; mouth 'smile' | 'laugh' | 'yawn'; feel: a feeler's length.
//   acc: 'shawl', 'specs', 'brows', 'pole' (the lamplighter's, 1.4 m, its lamp the node `lamp`), 'candle' (its flame the node `flame`), 'cap' (capSize over 1.1: too large, down over one eye),
//   'toypole' (its paper lantern the node `lamp`), 'apron', 'can', 'punt', 'hush' (a paw cupped to her mouth).
//   pal: wing, fluff, and where they are worn spot, ring, tail, ruff, tip (of the feelers), shawl, trim, specs, pole, lamp, candle, cap, badge, apron, stain, can.
//  Built about a metre to the crown of the head (or the cap: the feelers go higher) and scaled to look.h, at most 1,600 triangles in the fallback. Nodes: body > head > lids; armL, armR (the wings), extra (what
//  she holds) > lamp, flame.
import * as THREE from 'three';
import { addPaintedPart } from './props.js';
import { GB } from './toon.js';
import { TAU, clamp, inSteps, lerp } from './util.js';

const INK = 0x2a1a12, D = Math.PI / 180;
const c1 = new THREE.Color(), c2 = new THREE.Color();
const mix = (a, b, k) => c1.set(a).lerp(c2.set(b), clamp(k, 0, 1)).getHex();

/** the bell of the body: [radius, height] from the foot up, two flounces of fluff */
const BELL = [[0.12, 0.045], [0.238, 0.062], [0.264, 0.12], [0.226, 0.255], [0.25, 0.245], [0.214, 0.36], [0.15, 0.5]];
/** the bell's radius at height y, without the flounces */
const bellR = (y) => (y < 0.12 ? lerp(0.232, 0.264, clamp((y - 0.05) / 0.07, 0, 1)) : y < 0.36 ? lerp(0.264, 0.226, (y - 0.12) / 0.24) : lerp(0.226, 0.15, (y - 0.36) / 0.14));
/** the head: its middle and half axes */
const HY = 0.7, HX = 0.272, HH = 0.226, HZ = 0.24;

/** corners and triangles → a smooth-shaded geometry */
function mesh(pos, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** a sheet at(u, v) → [x, y, z] of nu × nv, seen from the side its u × v faces (flip: from the other) */
function sheet(nu, nv, at, flip = false) {
  const pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = j * (nu + 1) + i, q = p + 1, r = p + nu + 1, s = r + 1; idx.push(...(flip ? [p, r, q, q, r, s] : [p, q, r, q, s, r])); }
  return mesh(pos, idx);
}
/** a round of n corners, its middle `deep` m proud */
const button = (r, n, deep = 0, a0 = 0, arc = TAU) => { const g = new THREE.CircleGeometry(r, n, a0, arc); g.attributes.position.setZ(0, deep); if (deep) g.computeVertexNormals(); return g; };
/** a line of `w` m drawn on something: pts [[x, y, z]] */
const stroke = (pts, w) => { const n = pts.length - 1; return sheet(n, 1, (u, v) => { const [x, y, z] = pts[Math.round(u * n)]; return [x, y + (v - 0.5) * w, z]; }); };

/** a wing: a soft cushion, thick in the middle and thin at its rim, laid out as a fan round its root. place(p, q, h): where the point p m out and q m up from the root lies, h m proud of the
 *  wing's middle; from, to: the fan's edges (degrees from straight out, up positive), R(t) its outline; paint(t, v) its colour; both: it is seen from both sides (else its inside is plain);
 *  spots: [bearing, distance, radius, [colours, outermost first]] */
function wing(b, sd, { place, from, to, R, nu, nv, T, paint, both = false, spots = [] }) {
  const V0 = 0.1, at = (t, v, side) => { const a = lerp(from, to, t) * D, r = R(t) * v; return place(Math.cos(a) * r, Math.sin(a) * r, side * T * Math.sqrt(Math.max(0, Math.sin(Math.PI * t)) * Math.max(0, 1 - v ** 3))); };
  const V = (j) => lerp(V0, 1, j / nv), id = (i, j) => j * (nu + 1) + i;
  for (const side of [1, -1]) {
    const pos = [], tone = [], idx = [], tri = (p, q, r) => idx.push(...(side * sd > 0 ? [p, q, r] : [p, r, q]));
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...at(i / nu, V(j), side)); tone.push(paint(i / nu, V(j))); }
    if (side > 0 || both) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { tri(id(i, j), id(i + 1, j), id(i, j + 1)); tri(id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)); }
    else {   // from rim to rim
      for (let j = 0; j < nv; j++) { tri(id(0, j), id(nu, j), id(0, j + 1)); tri(id(nu, j), id(nu, j + 1), id(0, j + 1)); }
      for (let i = 1; i < nu; i++) tri(id(0, nv), id(i + 1, nv), id(i, nv));
    }
    let n = 0;
    b.add(mesh(pos, idx), 0, { colorFn: () => tone[idx[n++]] });   // (GB.add asks corner by corner)
  }
  for (const [a, r, rad, tones] of spots) for (const side of both ? [1, -1] : [1]) tones.forEach((c, k) => {
    const g = new THREE.CircleGeometry(rad * [1, 0.68, 0.27][k], [10, 8, 4][k]), p = g.attributes.position, up = [0, 0, 0.22][k] * rad;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...place(Math.cos(a * D) * r + p.getX(i) - up, Math.sin(a * D) * r + p.getY(i) + up, side * (T * 0.92 + 0.003 + 0.003 * k)));
    if (side * sd < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; }
    g.computeVertexNormals();
    b.add(g, c, { outline: false });
  });
}

/** a feeler: a soft feather that rises from (x, y, z) and bows out and forward, `l` m long, `w` m to either side of its quill */
function feeler(b, sd, x, y, z, l, w, base, tip) {
  const n = 4, spine = (t) => [x + sd * l * (0.12 * t + 0.62 * t * t), y + l * (1.04 * t - 0.42 * t * t), z + l * (0.3 * t * t - 0.04 * t)];
  const across = (t) => { const a = spine(t - 0.01), c = spine(t + 0.01), dx = c[0] - a[0], dy = c[1] - a[1], d = Math.hypot(dx, dy); return [dy / d, -dx / d]; };
  const width = (t) => w * (0.22 + 0.78 * Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.86)) ** 0.7);
  for (const face of [1, -1]) {
    const pos = [], idx = [], put = (t, e, h) => { const s = spine(t), [ax, ay] = across(t); pos.push(s[0] + ax * e, s[1] + ay * e, s[2] + h * face); return pos.length / 3 - 1; };
    for (const e of [1, -1]) for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, last = i === n - 1, tri = (p, q, r) => idx.push(...(e * face > 0 ? [p, q, r] : [p, r, q]));
      const a = put(t0, 0, 0.018), c = put(t1, 0, last ? 0 : 0.018), lo = put(t0, e * width(t0) * (i ? 0.62 : 0.5), 0), hi = put(t0 + (last ? 0.5 : 0.94) / n, e * width(t0 + 0.6 / n) * (last ? 0.82 : 1.08), 0);
      tri(a, lo, hi); tri(a, hi, c);
      if (!last) tri(c, hi, put(t1, e * width(t1) * 0.62, 0));
    }
    b.add(mesh(pos, idx), 0, { colorFn: (px, py) => mix(base, tip, (py - y) / l * 1.9 - 0.3) });
  }
}

// The kit shares the cream head, collar and mittens across all eight looks. Only the
// markings carry colour keys (solid RGB primaries and secondaries in build.py).
// A generator, as mothParts: it lets go after each piece.
function* mothKit(P, G, big, cloak, cap, wears, { body, head, feel, armL, armR, extra, lamp, flame }) {
  if (!addPaintedPart(head, 'moth_head')) return false;
  yield;
  const wing = big ? 0xffd98a : P.wing, tip = P.tip ?? mix(wing, 0x6a4264, 0.12);
  const palette = new Map([
    [0xff0000, wing], [0x00ff00, mix(wing, 0x613454, big ? 0.28 : 0.39)],
    [0x0000ff, P.spot ?? mix(wing, 0x542850, 0.52)], [0x00ffff, 0xffedc7],
    [0xff00ff, tip], [0xffff00, mix(0xfff3e0, tip, 0.52)],
    [0x6a498c, P.cap], [0x492e60, P.cap && mix(P.cap, 0x28203f, 0.4)],
    [0x8d6ab0, P.cap && mix(P.cap, 0xd3ffea, 0.36)], [0xe9ad42, P.badge],
  ]);
  const paint = (builder, key, matrix, tint = false) => {
    addPaintedPart(builder, key, matrix);
    const g = builder.parts.at(-1);
    if (tint) {
      const a = g.attributes.color, c = new THREE.Color();
      for (let i = 0; i < a.count; ++i) {
        const target = palette.get(c.fromBufferAttribute(a, i).getHex());
        if (target != null) { c.set(target); a.setXYZ(i, c.r, c.g, c.b); }
      }
    }
    if (matrix && matrix.determinant() < 0) {
      // Reverse each triangle on a reflected cloak or plume.
      const v = new THREE.Vector3(), hull = builder.ol.at(-1).index.array;
      for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) {
        if (a.itemSize === 1) { const x = a.getX(i); a.setX(i, a.getX(i + 1)); a.setX(i + 1, x); }
        else { v.fromBufferAttribute(a, i); a.copyAt(i, a, i + 1); a.setXYZ(i + 1, v.x, v.y, v.z); }
      }
      for (let i = 0; i < hull.length; i += 3) [hull[i], hull[i + 1]] = [hull[i + 1], hull[i]];
    }
  };
  const scale = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z);
  paint(body, big ? 'flick_body' : 'moth_body', scale(G, 1, G)); yield;
  // Tuck the bottom of the collar up under the chin to clear the bow.
  // The bell under it stays in place. The petal vertices are the only
  // uninked ones, and the only ones this far out at shoulder height.
  if (cloak) {
    const p = body.parts[0].attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > 0.36 && y < 0.54 && Math.hypot(p.getX(i), p.getZ(i)) > 0.18) p.setY(i, 0.54 + (y - 0.54) * 0.71);
    }
  }
  for (const [b, sd] of [[armL, 1], [armR, -1]]) {
    if (cloak) paint(b, 'wick_cloak', scale(sd, 1, 1));
    else paint(b, sd > 0 ? 'moth_wingL' : 'moth_wingR', new THREE.Matrix4().makeTranslation(sd * 0.095 * (G - 1), 0, -0.113 * (G - 1)), true);
    yield;
  }
  // The capped plume grows from the side of the hatband. Offset the two
  // roots independently to follow the slope of Flick's oversized cap.
  for (const sd of [-1, 1]) {
    const m = scale(sd * (cloak ? 0.88 : 1), 1, 1);
    if (cap) {
      m.setPosition(big ? sd * 0.035 - 0.012 : 0, big ? -0.04 + sd * 0.135 : sd * 0.013, 0);
      if (big && sd < 0) {
        // Rake the quill up behind the twig, starting just under the left edge.
        m.elements[1] = 0.43;
        m.elements[13] -= 0.02;
        m.elements[14] = -0.095;
      }
    }
    paint(feel, cap ? 'flick_head' : 'moth_feelers', m, true);
  }
  yield;
  if (cap) {
    const k = big ? 1.22 : 1;
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(big ? 0.065 : -0.14, 0, big ? 0.465 : 0.06));
    m.scale(new THREE.Vector3(k, k, k)).setPosition(big ? -0.012 : 0, HY + (big ? 0.077 : 0.1), 0);
    paint(head, 'flick_cap', m, !big); yield;
  }
  // Repose each bent arm from its shoulder to its grip. The shoulder stays
  // inside the collar when the paw follows Dimmity's turning head.
  const mittens = [];
  function mitten(b, sd, x, y, z) {
    const origin = new THREE.Vector3(sd * 0.172, 0.411, 0.119);
    const reach = new THREE.Vector3(sd * 0.116, 0.258, 0.286).sub(origin);
    const start = new THREE.Vector3(sd * 0.173 * G, 0.403, 0.13 * G);
    const to = new THREE.Vector3(x, y, z).sub(start);
    const k = to.length() / reach.length();
    // Stretch along the reach only. The mitten should keep its width even on a long grip.
    const axis = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), reach.clone().normalize());
    const q = new THREE.Quaternion().setFromUnitVectors(reach.normalize(), to.normalize());
    const width = cloak ? 0.86 : wears('hush') && sd > 0 ? 0.78 : 0.96;
    const m = new THREE.Matrix4().compose(start, q.multiply(axis), new THREE.Vector3(width, k, width));
    m.multiply(new THREE.Matrix4().makeRotationFromQuaternion(axis.invert()));
    paint(b, sd > 0 ? 'moth_armL' : 'moth_armR', m.multiply(new THREE.Matrix4().makeTranslation(...origin.negate().toArray())));
    mittens.push(b.parts.at(-1));
  }
  if (cloak) {
    paint(body, 'wick_body'); yield;
    paint(head, 'wick_head'); yield;
    paint(extra, 'wick_pole'); yield;
    mitten(extra, -1, -0.302, 0.34, 0.333);
    mitten(extra, 1, 0.137, 0.274, 0.354);
    const x = -0.508, z = 0.342;
    lamp.lathe([[0, 1.014], [0.035, 1.029], [0.068, 1.062], [0.068, 1.075], [0.055, 1.08]], P.pole, { x, z, seg: 14 });
    lamp.lathe([[0.052, 1.069], [0.066, 1.106], [0.058, 1.181]], P.lamp, { x, z, seg: 16, glow: 0.85, outline: false });
    lamp.lathe([[0.048, 1.166], [0.09, 1.17], [0.086, 1.186], [0.051, 1.215], [0.026, 1.253], [0, 1.274]], P.pole, { x, z, seg: 16 });
    for (let j = 0; j < 4; j++) {
      const a = j * TAU / 4 + 0.58;
      lamp.cyl(0.006, 0.006, 0.115, 0x9a5f34, { x: x + Math.sin(a) * 0.065, y: 1.12, z: z + Math.cos(a) * 0.065, seg: 5, outline: false });
    }
    extra.cyl(0.055, 0.032, 0.026, P.pole, { x: 0.137, y: 0.335, z: 0.359, seg: 14 });
    extra.cyl(0.023, 0.026, 0.086, P.candle, { x: 0.137, y: 0.39, z: 0.359, seg: 12, glow: 0.25 });
    flame.sphere(0.018, 0xffd079, { x: 0.137, y: 0.458, z: 0.359, sy: 1.7, ws: 9, hs: 5, glow: 1, outline: false });
  } else if (big) {
    paint(extra, 'flick_pole');
    mitten(extra, -1, -0.24, 0.408, 0.305);
    const x = -0.588, z = 0.31;
    lamp.torus(0.044, 0.007, 0xd9a05d, { x, y: 0.84, z, rs: 4, ts: 14, outline: false });
    // Eight ribs in the paper itself. The loop is the top of the swinging node.
    const globe = new THREE.SphereGeometry(1, 24, 8), p = globe.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const r = 0.131 * (i % 25 % 3 ? 1 : 0.93);
      p.setXYZ(i, p.getX(i) * r, p.getY(i) * 0.121, p.getZ(i) * r);
    }
    globe.computeVertexNormals();
    lamp.add(globe, 0, { x, y: 0.674, z, glow: 0.52, colorFn: (a, y, b) => mix(0xe95345, 0xffb57b, 0.5 - 0.45 * Math.cos(8 * Math.atan2(b - z, a - x))) });
    for (const y of [0.558, 0.79]) lamp.cyl(0.052, 0.052, 0.022, 0xae6736, { x, y, z, seg: 10 });
  } else {
    mitten(body, -1, -0.101 * G, 0.247, 0.289 * G);
    if (wears('hush')) mitten(head, 1, 0.095, 0.558, 0.25);
    else if (wears('punt')) mitten(body, 1, 0.321, 0.317, 0.271);
    else mitten(body, 1, 0.101 * G, 0.247, 0.289 * G);
  }
  yield;
  // Fur catches soft overhead light. Blend its smooth normals towards
  // the sky in pose space so the three-step light ramp crosses the
  // underside, away from the cheeks. The ink still uses the real hull.
  const n = new THREE.Vector3();
  for (const g of [head.parts[0], body.parts[0], ...mittens]) {
    const a = g.attributes.normal;
    for (let i = 0; i < a.count; i++) {
      n.fromBufferAttribute(a, i);
      n.y += 1.68;
      n.normalize();
      a.setXYZ(i, n.x, n.y, n.z);
    }
  }
  return true;
}

/** → the parts of a rig for buildRig (js/models.js): [{ name, parent, pivot, b, own? }] */
export const mothParts = inSteps(function* (look) {   // (S-087b: in a few pieces, js/models.js npcSteps)
  const P = Object.fromEntries(Object.entries(look.pal).map(([k, c]) => [k, new THREE.Color(c).getHex()])), wears = (x) => look.acc.includes(x), G = look.girth ?? 1;
  const body = new GB(), head = new GB(), feel = new GB(), lids = new GB(), armL = new GB(), armR = new GB(), extra = new GB(), lamp = new GB(), flame = new GB();
  const SHADE = mix(P.fluff, 0xc07f78, 0.5), SOFT = mix(P.fluff, 0xffcf8c, 0.36), WARM = mix(P.fluff, 0xf0a060, 0.5), RUFF = P.ruff ?? SOFT;
  if (P.specs != null) P.specs = mix(P.specs, 0xb87818, 0.42);   // (rims this thin: as gold as the card says only against the light face)
  const cloak = look.wings === 'cloak', cap = wears('cap'), big = cap && look.capSize > 1.1, NECK = 0.5, F = 0.262 * G;
  const painted = yield* mothKit(P, G, big, cloak, cap, wears, { body, head, feel, armL, armR, extra, lamp, flame });
  // ---- the bell of fluff, scalloped at each flounce, and two paws under it
  if (!painted) {
    const N = 12, g = new THREE.LatheGeometry((cloak ? BELL.slice(0, -1) : BELL).map(([r, y]) => new THREE.Vector2(r * G, y)), N), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), hem = y < 0.13 || (y > 0.24 && y < 0.25), w = Math.cos(Math.atan2(x, z) * N / 2 + (y > 0.2 ? Math.PI : 0)); if (hem) p.setXYZ(i, x * (1 + 0.035 * w), y - 0.014 * w, z * (1 + 0.035 * w)); }
    g.computeVertexNormals();
    body.add(g, 0, { colorFn: (x, y) => mix(SHADE, SOFT, y < 0.2 ? (y - 0.02) / 0.12 : Math.abs(y - 0.247) < 0.02 ? 0.45 : (y - 0.2) / 0.16) });
    for (const sd of [-1, 1]) body.sphere(0.07, 0, { x: sd * 0.105 * G, y: 0.004, z: 0.1, sx: 1.08, sy: 1.0, sz: 1.35, ry: sd * 0.2, ws: 6, hs: 2, t1: Math.PI / 2, colorFn: (x, y) => mix(SHADE, WARM, 0.35 + y / 0.06) });
  }
  // ---- the ruff: a thick collar of lobes
  if (!painted) {
    const N = 12, g = new THREE.LatheGeometry([[0.13, -0.085], [0.226, -0.098], [0.262, -0.035], [0.2, 0.066]].map(([r, y]) => new THREE.Vector2(r, y)), N), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), w = Math.cos(Math.atan2(x, z) * N / 2), k = y < 0 && y > -0.09 ? 1 + 0.045 * w : y < -0.09 ? 1 + 0.03 * w : 1; p.setXYZ(i, x * k, y - (y < -0.05 ? 0.016 * w : 0), z * k); }
    g.computeVertexNormals();
    body.add(g, 0, { y: NECK, colorFn: (x, y) => mix(mix(RUFF, 0xb08fb8, 0.42), RUFF, (y - NECK + 0.11) / 0.12) });
  }
  /** something flat on the front of the bell, at(u, v) → [bearing, height], `off` m proud of it */
  const lay = (nu, nv, at, off, color, o = {}) => body.add(sheet(nu, nv, (u, v) => { const [a, y] = at(u, v), r = bellR(y) * G + off; return [Math.sin(a) * r, y, Math.cos(a) * r]; }, o.flip), color, { outline: false, ...o });
  if (painted && wears('apron')) {
    const fabric = mix(P.apron, 0x715694, 0.22);
    const apron = (a, y, off) => {
      const r = (0.264 - 0.88 * (y - 0.166) ** 2) * G + off;
      return [Math.sin(a) * r, y, Math.cos(a) * r];
    };
    body.add(sheet(14, 5, (u, v) => {
      const w = 0.69 + 0.37 * Math.sin(Math.PI * (0.28 + v * 0.72));
      return apron((u * 2 - 1) * w, 0.09 + 0.296 * v + 0.027 * (2 * u - 1) ** 4, 0.009);
    }), fabric, { outline: false });
    if (P.stain) for (const [a, y, r] of [[-0.63, 0.163, 0.032], [0.56, 0.148, 0.024], [0.68, 0.12, 0.013]]) {
      body.add(sheet(10, 1, (u, v) => apron(a + Math.cos(u * TAU) * r * 3.4 * v, y + Math.sin(u * TAU) * r * v, 0.012), true), P.stain, { outline: false });
    }
  } else if (wears('apron')) {
    const lo = mix(P.apron, 0x120c1c, 0.25), hi = mix(P.apron, 0x8a7ab0, 0.32);
    lay(6, 2, (u, v) => { const w = v > 0.95 ? 0.66 : 0.98 - 0.12 * v; return [lerp(-w, w, u), lerp(0.1, 0.31, v) - 0.014 * Math.sin(Math.PI * u) * (1 - v)]; }, 0.02, 0, { colorFn: (x, y) => mix(lo, hi, (y - 0.1) / 0.24) });
    lay(3, 1, (u, v) => [lerp(-0.44, 0.44, u), lerp(0.3, 0.42, v)], 0.018, 0, { colorFn: (x, y) => mix(hi, P.apron, (y - 0.3) / 0.16) });
    if (P.stain) for (const [a, y, r] of [[-0.56, 0.17, 0.034], [0.5, 0.21, 0.026], [0.62, 0.14, 0.02]]) lay(7, 1, (u, v) => [a + Math.cos(u * TAU) * r * 4 * v, y + Math.sin(u * TAU) * r * v], 0.026, P.stain, { flip: true });
  }
  yield;
  // ---- the wings
  const dark = cloak ? mix(P.wing, 0x3f9a84, 0.55) : mix(P.wing, 0x54406c, 0.42), pale = mix(P.wing, 0xfff6e0, 0.42), root = mix(P.wing, P.fluff, 0.6);
  const paint = (t, v) => (v > 0.99 ? dark : v < 0.2 ? root : mix(P.wing, pale, 0.6 * Math.sin(Math.PI * t) * (1 - Math.abs(v - 0.55) * 1.6)));
  const eye = P.spot != null ? [P.ring ?? pale, P.spot, mix(P.spot, 0xffffff, 0.6)] : [pale, mix(P.wing, 0x54406c, 0.18)];
  if (!painted) for (const [b, sd] of [[armL, 1], [armR, -1]]) {
    if (cloak) {
      // hung from the shoulders round the bell: a fore wing at the side, the hind one behind it, down to the floor
      const over = (r0, r1, mid, wrap) => (p, q, h) => { const k = clamp(-q / 0.46, 0, 1), a = sd * (mid + p / wrap), r = (lerp(r0, r1, k ** 0.85) + h) * G; return [Math.sin(a) * r, 0.5 + q, Math.cos(a) * r]; };
      wing(b, sd, { place: over(0.19, 0.29, 2.3, 0.25), from: -52, to: -126, R: (t) => 0.445 * (0.88 + 0.12 * Math.sin(Math.PI * t)), nu: 4, nv: 2, T: 0.02, paint: (t, v) => mix(paint(t, v), 0x4a9a8c, 0.24) });
      wing(b, sd, { place: over(0.2, 0.318, 1.3, 0.262), from: -40, to: -136, R: (t) => 0.425 * (0.86 + 0.16 * Math.sin(Math.PI * t) ** 0.8), nu: 5, nv: 3, T: 0.03, paint, spots: [[-85, 0.275, 0.07, eye]] });
      if (look.tails) {
        // a long ribbon from the hind wing's tip, over the floor and round in a curl
        const line = new THREE.CatmullRomCurve3([[0.12, 0.15, -0.26], [0.14, 0.05, -0.37], [0.18, 0.02, -0.5], [0.27, 0.028, -0.59], [0.36, 0.05, -0.55]].map(([x, y, z]) => new THREE.Vector3(sd * x * G, y, z * G))), a = new THREE.Vector3(), d = new THREE.Vector3();
        for (const side of [1, -1]) b.add(sheet(2, 4, (u, v) => { line.getPoint(v, a); line.getTangent(v, d); const w = 0.07 * Math.sin(Math.PI * (0.25 + 0.75 * v)) ** 0.7 + 0.003, l = Math.hypot(d.x, d.z) || 1, e = (u - 0.5) * 2 * w; return [a.x + (d.z / l) * e, a.y + (u === 0.5 ? side * 0.013 : 0) + 0.004, a.z - (d.x / l) * e]; }, side > 0), 0, { colorFn: (x, y, z) => mix(P.tail, mix(P.tail, 0x54406c, 0.3), (-z / G - 0.4) * 5) });
      }
    } else {
      // out to the side and a little back, cupped toward the front
      const flat = (yaw, cup) => { const c = Math.cos(yaw), s = Math.sin(yaw); return (p, q, h) => { const f = h + cup * (p * p + q * q); return [sd * (0.1 * G + p * c + f * s), 0.42 + q, -0.12 * G - p * s + f * c]; }; }, w = look.span ?? 1;
      wing(b, sd, { place: flat(0.5, 0.25), from: 6, to: -84, R: (t) => 0.38 * w * (0.8 + 0.2 * Math.sin(Math.PI * t)), nu: 4, nv: 2, T: 0.024, both: true, paint: (t, v) => mix(paint(t, v), dark, 0.14), spots: [[-38, 0.25 * w, 0.05 * w, eye.slice(0, 2)]] });
      wing(b, sd, { place: flat(0.42, 0.35), from: 68, to: -14, R: (t) => 0.51 * w * (0.74 + 0.26 * Math.sin(Math.PI * t) ** 0.8), nu: 6, nv: 3, T: 0.028, both: true, paint, spots: [[28, 0.345 * w, 0.078 * w, eye]] });
    }
  }
  if (!painted && wears('shawl')) {
    // over the shoulders and the wings' roots, a knot in front, gold leaves along its hem and a fringe
    const A = 0.16, bell = (a, v, off = 0) => { const r = (lerp(0.17, 0.33, v ** 0.8) + off) * G; return [Math.sin(a) * r, lerp(0.535, 0.335 - 0.035 * Math.max(0, Math.cos(a)) ** 3, v), Math.cos(a) * r]; }, deep = mix(P.shawl, 0x2a1836, 0.4), lit = mix(P.shawl, 0xc68ac0, 0.3);
    body.add(sheet(14, 2, (u, v) => bell(lerp(A, TAU - A, u), v), true), 0, { colorFn: (x, y, z, nx, ny) => mix(deep, lit, (y - 0.33) / 0.2 + ny * 0.25) });
    for (let k = 0; k < 7; k++) { const a = 0.62 + k * 0.84; for (const e of [-1, 1]) body.add(sheet(1, 1, (u, v) => bell(a + e * (0.02 + u * 0.15), 0.8 + (v - 0.5) * (u ? 0.05 : 0.2) - u * 0.12, 0.012), e > 0), P.trim, { outline: false }); }
    for (let k = 0; k < 12; k++) { const [x, y, z] = bell(0.36 + k * 0.506, 1.0); body.add(mesh([-0.024, 0.012, 0, 0.024, 0.012, 0, 0, -0.056, 0], [0, 2, 1]), deep, { x, y, z, ry: Math.atan2(x, z), outline: false }); }
    for (const sd of [-1, 1]) { body.sphere(0.038, lit, { x: sd * 0.036, y: 0.385, z: 0.3 * G, sx: 1.25, sy: 0.85, rz: sd * 0.5, ws: 5, hs: 3 }); body.cone(0.036, 0.13, P.shawl, { x: sd * 0.036, y: 0.312, z: 0.295 * G, rz: sd * 0.28, rx: 0.1, sz: 0.5, seg: 4 }); }
  }
  yield;
  // ---- the head: wide and round, its cheeks low
  if (!painted) { const g = new THREE.SphereGeometry(1, 12, 7, 0, TAU, 0, Math.PI * 0.84), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + 0.07 * Math.max(0, -y) * (1 + y); p.setXYZ(i, p.getX(i) * HX * k, y * HH, p.getZ(i) * HZ * k); } g.computeVertexNormals(); head.add(g, 0, { y: HY, colorFn: (x, y, z, nx, ny) => mix(WARM, SOFT, 0.62 + ny * 0.7) }); }
  /** the place on the face at bearing a (0 the front) and y m from the middle */
  const on = (a, y, off = 0) => { const h = Math.sqrt(Math.max(0, 1 - (y / HH) ** 2)); return { x: Math.sin(a) * (HX * h + off), y: HY + y, z: Math.cos(a) * (HZ * h + off) }; };
  const er = 0.05 * (look.eye ?? 1), EA = 0.45, EY = 0.002, plain = { outline: false }, LID = mix(P.fluff, P.wing, 0.3);
  for (const sd of [-1, 1]) {
    const e = new GB(), l = new GB(), at = { ...on(sd * EA, EY, 0.004), ry: sd * EA * 0.8, rx: -0.02 }, rests = wears('specs');
    e.add(button(er, 10, 0.014), INK, { sy: 1.24, ...plain });
    e.add(button(er * 0.7, 7), P.eye ?? 0x8a5a78, { y: -er * 0.4, z: 0.0125, sy: 0.9, ...plain });
    e.add(button(er * 0.46, 6), INK, { y: -er * 0.18, z: 0.0135, sy: 1.15, ...plain });
    e.add(button(er * 0.34, 5), 0xffffff, { x: er * 0.28, y: er * (look.drowsy ? -0.24 : rests ? 0.02 : 0.42), z: 0.0145, glow: 1, ...plain });
    e.add(button(er * 0.16, 4), 0xffffff, { x: -er * 0.32, y: -er * 0.58, z: 0.0145, glow: 1, ...plain });
    // the lid: half way down on the drowsy, resting on the old one's
    if (look.drowsy || rests) {
      const lid = look.drowsy ? l : e, low = look.drowsy ? 0.02 : 0.3, sag = look.drowsy ? 0.42 : -0.34, w = 1.16;   // (its edge's height at the corners and how far it sags in the middle, in eye radii)
      const edge = (u) => (low - sag * (1 - u * u)) * er, rise = (u) => Math.sqrt(Math.max(0, 1 - u * u)) * 1.26 * er;
      lid.add(sheet(4, 2, (s, v) => { const u = s * 2 - 1, y0 = edge(u); return [u * w * er, lerp(y0, Math.max(y0, rise(u)), v), 0.021 * (1 - 0.8 * u * u) * (1 - 0.75 * v * v)]; }), LID, plain);
      lid.add(stroke([-1.12, -0.5, 0, 0.5, 1.12].map((u) => [u * w * er, edge(u) - 0.004, 0.0225 * (1 - 0.72 * u * u)]), look.drowsy ? 0.0145 : 0.012), INK, plain);
      at.rz = -sd * (look.drowsy ? 0.16 : 0.08);
    }
    head.merge(e, at);
    if (!l.empty) lids.merge(l, at);
    head.add(button(0.042, 7), 0xff9a94, { ...on(sd * 0.78, -0.074, 0.005), ry: sd * 0.76, rx: 0.3, sy: 0.72, ...plain });
    if (wears('brows')) head.sphere(0.054, 0xffffff, { ...on(sd * 0.4, 0.104, 0.004), sx: 1.15, sy: 0.4, sz: 0.4, ry: sd * 0.4, rz: -sd * 0.3, ws: 5, hs: 3, ...plain });
    if (!painted && rests) {
      const s = new GB();
      s.torus(er * 1.62, 0.009, P.specs, { rs: 3, ts: 11, ...plain });
      s.add(stroke([[1.6, 0], [2.25, -0.045], [2.8, -0.13]].map(([u, z]) => [sd * er * u, 0.01, z]).sort((a, b) => a[0] - b[0]), 0.013), P.specs, plain);
      head.merge(s, { ...on(sd * EA, EY - 0.004, 0.036), ry: sd * EA * 0.62 });
    }
  }
  if (!painted && wears('specs')) { const a = on(0, 0.012, 0.028); head.add(stroke([[-0.036, a.y, a.z - 0.004], [0, a.y + 0.014, a.z + 0.008], [0.036, a.y, a.z - 0.004]], 0.015), P.specs, plain); }
  const down = 0.36, laugh = look.mouth === 'laugh';
  head.add(button(0.026, 6, 0.012), mix(WARM, 0xff7f78, 0.55), { ...on(0, -0.05, 0.004), sy: 0.72, ...plain });
  if (laugh) { head.add(button(0.056, 7, 0, Math.PI, Math.PI), 0x7a2f3c, { ...on(0, -0.076, 0.006), rx: down, sy: 1.15, ...plain }); head.add(button(0.028, 6), 0xff8f8f, { ...on(0, -0.114, 0.0085), rx: 0.5, sy: 0.75, ...plain }); }
  else if (look.mouth === 'yawn') head.add(button(0.023, 8), 0x7a3a44, { ...on(0, -0.102, 0.006), rx: down, sy: 1.2, ...plain });
  else { const w = wears('specs') ? 0.046 : 0.032; head.add(stroke([-1, -0.5, 0, 0.5, 1].map((u) => [u * w, u * u * w * 0.55, -0.1 * w * u * u]), 0.0115), 0x6a3428, { ...on(0, -0.104, 0.005), rx: down, ...plain }); }
  // ---- the feelers, and a tuft between them
  const base = mix(P.fluff, 0xeeb870, 0.55), tip = P.tip ?? mix(P.wing, 0x54406c, 0.12);
  if (!painted) for (const sd of [-1, 1]) feeler(feel, sd, sd * 0.08 + (big ? 0.02 : 0), HY + (big ? 0.3 : cap ? 0.25 : 0.185), cap ? -0.03 : 0.04, look.feel ?? 0.32, 0.078, base, tip);
  if (!painted && !cap) head.sphere(0.062, SOFT, { y: HY + HH - 0.02, z: 0.05, sx: 1.5, sy: 0.75, ws: 5, hs: 3 });
  if (!painted && cap) {
    // a lamplighter's cap: a soft crown gathered into a band, a stiff peak, a brass badge
    const c = new GB(), k = look.capSize ?? 1, lo = mix(P.cap, 0x1a1024, 0.3), hi = mix(P.cap, big ? 0xb08ac8 : 0xd8ffe8, 0.34);
    { const g = new THREE.SphereGeometry(0.285 * k, 12, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (0.5 + 0.05 * Math.cos(Math.atan2(p.getX(i), p.getZ(i)) * 6))); g.computeVertexNormals(); c.add(g, 0, { y: 0.105 * k, z: -0.03, rx: -0.12, colorFn: (x, y, z, nx, ny) => mix(lo, hi, 0.35 + ny * 0.5) }); }
    c.cyl(0.262 * k, 0.268 * k, 0.07, lo, { y: 0.025, seg: 12, open: true, sz: 0.96, ...plain });
    c.sphere(0.2 * k, 0, { y: 0.004, z: 0.185 * k, sy: 0.16, sz: 0.95, rx: 0.2, ws: 10, hs: 4, colorFn: (x, y, z, nx, ny) => mix(lo, hi, 0.15 + ny * 0.45) });
    c.cyl(0.05 * k, 0.05 * k, 0.026, P.badge, { y: 0.082 * k, z: 0.262 * k, rx: Math.PI / 2 - 0.12, seg: 8, glow: 0.12 });
    c.add(button(0.024 * k, 5), 0xffe2a0, { y: 0.084 * k, z: 0.262 * k + 0.0145, rx: -0.12, glow: 0.5, ...plain });
    head.merge(c, { y: HY + (big ? 0.075 : 0.1), rz: big ? 0.3 : 0.06, rx: big ? 0.02 : -0.14, x: big ? -0.012 : 0 });
  }
  yield;
  // ---- the paws, and what they hold
  const paw = (b, x, y, z, r = 0.052) => {
    b.sphere(r, 0, { x, y, z, sy: 0.94, ws: 6, hs: 4, colorFn: (a, h) => mix(SHADE, SOFT, (h - y) / r * 0.5 + 0.6) });
    const a = new THREE.Vector3(Math.sign(x) * 0.17 * G, 0.41, 0.12 * G), d = new THREE.Vector3(x, y, z).sub(a), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()));
    b.cyl(r * 1.15, r * 0.82, l, 0, { x: (a.x + x) / 2, y: (a.y + y) / 2, z: (a.z + z) / 2, rx: e.x, ry: e.y, rz: e.z, seg: 6, open: true, colorFn: (px, py) => mix(SHADE, P.fluff, (py - y + 0.05) / 0.12) });
  };
  const S = look.h / (HY + (cap ? 0.36 : HH + 0.015));   // (about her scale: what is given in metres is divided by it)
  if (!painted && wears('pole')) {
    // a shepherd's crook of brass with a glass lamp on its hook, held upright; her other paw has the candle
    const x = -0.215, z = F + 0.075, L = 1.4 / S, hi = mix(P.pole, 0xffe2a0, 0.3), lo = mix(P.pole, 0x5a3412, 0.4), hx = x - 0.185, hy = L - 0.13;
    extra.cyl(0.016, 0.019, L - 0.12, P.pole, { x, y: (L - 0.12) / 2, z, seg: 6, open: true });
    extra.sphere(0.034, lo, { x, y: 0.034, z, ws: 6, hs: 3 });
    for (const y of [0.2, 0.52, 0.8]) extra.cyl(0.03, 0.03, 0.03, hi, { x, y: y * L, z, seg: 6, open: true });
    extra.tube([[x, L - 0.14, z], [x - 0.006, L - 0.05, z], [x - 0.06, L - 0.005, z], [x - 0.13, L - 0.012, z], [hx, L - 0.07, z], [hx, hy, z]], 0.0165, P.pole, { tseg: 7, rs: 4 });
    paw(extra, x + 0.005, 0.34, z - 0.012);
    const up = (rows, seg, color, o) => lamp.lathe(rows, color, { x: hx, y: hy - 0.23, z, seg, ...o });
    up([[0, 0], [0.034, 0.016], [0.062, 0.05]], 6, lo); up([[0.05, 0.05], [0.066, 0.1], [0.06, 0.158]], 7, mix(P.lamp, 0xff9a28, 0.3), { glow: 0.95 }); up([[0.092, 0.15], [0.05, 0.19], [0, 0.236]], 7, P.pole);
    for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + 0.4; lamp.add(new THREE.PlaneGeometry(0.012, 0.11), lo, { x: hx + Math.sin(a) * 0.07, y: hy - 0.126, z: z + Math.cos(a) * 0.07, ry: a, ...plain }); }
    if (wears('candle')) {
      const cx = 0.085, cz = F + 0.075;
      paw(extra, cx, 0.285, cz - 0.02, 0.05);
      extra.cyl(0.054, 0.03, 0.022, P.pole, { x: cx, y: 0.34, z: cz + 0.006, seg: 7 });
      extra.cyl(0.022, 0.025, 0.085, P.candle, { x: cx, y: 0.39, z: cz + 0.006, seg: 6, glow: 0.25 });
      flame.sphere(0.019, mix(P.lamp, 0xfff4d0, 0.5), { x: cx, y: 0.46, z: cz + 0.006, sy: 1.7, ws: 5, hs: 4, glow: 1, ...plain });
    }
  } else if (!painted && wears('toypole')) {
    // two sticks tied together and a paper lantern bigger than her paws
    const a = [-0.02, 0.13, F + 0.07], t = [-0.36, 0.88], dx = t[0] - a[0], dy = t[1] - a[1], hx = t[0] - 0.13, hy = t[1] - 0.015, z = a[2], wood = mix(P.pole, 0x3a2010, 0.3);
    extra.cyl(0.019, 0.023, Math.hypot(dx, dy), P.pole, { x: (a[0] + t[0]) / 2, y: (a[1] + t[1]) / 2, z, rz: Math.atan2(-dx, dy), seg: 5 });
    extra.cyl(0.017, 0.017, 0.23, mix(P.pole, 0xe0a860, 0.2), { x: t[0] - 0.055, y: t[1] - 0.02, z, rz: Math.PI / 2 - 0.12, seg: 5 });
    extra.sphere(0.032, 0xf0dcb0, { x: t[0] + 0.005, y: t[1] - 0.02, z, ws: 5, hs: 3, ...plain });
    paw(extra, -0.165, 0.42, F + 0.06, 0.055); paw(extra, 0.03, 0.245, F + 0.055);
    const y0 = hy - 0.25;
    lamp.lathe([[0.056, 0.022], [0.108, 0.062], [0.128, 0.115], [0.108, 0.168], [0.056, 0.205]], 0, { x: hx, y: y0, z, seg: 9, glow: 0.8, colorFn: (px, py) => mix(mix(P.lamp, 0xff4a30, 0.25), 0xffc070, 1 - Math.abs(py - y0 - 0.115) / 0.075) });
    for (const y of [0.012, 0.212]) lamp.cyl(0.058, 0.058, 0.024, wood, { x: hx, y: y0 + y, z, seg: 7 });
  } else if (!painted || (!cloak && !big)) {
    // paws folded on the bell, one of them busy
    const hush = wears('hush'), can = wears('can'), punt = wears('punt');
    if (!painted) paw(body, -0.08 * G, 0.272, F + 0.015);
    if (!painted && hush) { const h = on(0.42, -0.128, 0.052); head.sphere(0.062, 0, { ...h, sx: 0.62, sy: 1.1, rz: 0.35, ws: 7, hs: 4, colorFn: (x, y) => mix(SHADE, SOFT, (y - h.y) / 0.1 + 0.6) }); head.cyl(0.044, 0.06, 0.17, 0, { x: h.x + 0.05, y: h.y - 0.09, z: h.z - 0.06, rz: 0.45, rx: 0.5, seg: 6, open: true, colorFn: (x, y) => mix(SHADE, P.fluff, (y - h.y + 0.2) / 0.16) }); }
    else if (!painted) paw(body, punt ? 0.215 : 0.08 * G, punt ? 0.35 : 0.265, F + (punt ? 0.03 : 0.018));
    if (painted && can) {
      const z = F + 0.087, lo = mix(P.can, 0x5a3412, 0.4);
      body.lathe([[0, -0.062], [0.054, -0.058], [0.069, -0.034], [0.07, -0.002], [0.046, 0.03], [0.022, 0.037], [0.02, 0.054], [0, 0.055]], P.can, { y: 0.245, z, seg: 14 });
      body.tube([[0.054, 0.226, z], [0.098, 0.242, z], [0.142, 0.308, z]], 0.014, lo, { tseg: 6, rs: 7 });
      body.torus(0.042, 0.01, lo, { x: -0.08, y: 0.245, z, rs: 5, ts: 14, ...plain });
    } else if (can) {
      const x = -0.005, y = 0.25, z = F + 0.095, lo = mix(P.can, 0x5a3412, 0.4);
      body.lathe([[0.066, -0.065], [0.07, -0.02], [0.05, 0.022], [0.02, 0.045], [0, 0.066]], P.can, { x, y, z, seg: 8 });
      body.tube([[x + 0.055, y - 0.03, z], [x + 0.11, y + 0.01, z + 0.01], [x + 0.13, y + 0.075, z + 0.02]], 0.012, lo, { tseg: 4, rs: 4 });
      body.torus(0.036, 0.009, lo, { x: x - 0.07, y: y - 0.005, z, rs: 3, ts: 7, ...plain });
    }
    if (painted && punt) body.cyl(0.018, 0.022, 1.24, P.pole, { x: 0.364, y: 0.62, z: 0.277, rz: -0.14, seg: 12 });
    else if (punt) body.cyl(0.018, 0.022, 1.24, P.pole, { x: 0.232, y: 0.62, z: F + 0.075, rz: -0.03, seg: 6 });
  }
  // ---- to her height, feet on the ground
  const flap = cloak ? [0.14 * G, 0.5, 0] : [0.09 * G, 0.42, -0.12 * G], box = (b) => { const o = new THREE.Box3(); for (const g of b.parts) { g.computeBoundingBox(); o.union(g.boundingBox); } return o; };
  const hang = (b, k) => { if (b.empty) return [0, 0, 0]; const o = box(b); return [(o.min.x + o.max.x) / 2, k ? o.max.y : o.min.y, (o.min.z + o.max.z) / 2]; };
  const s = look.h / box(head).max.y;
  head.parts.push(...feel.parts); head.ol.push(...feel.ol);
  const all = [['body', null, [0, 0, 0], body], ['head', 'body', [0, NECK + 0.03, 0], head], ['lids', 'head', [0, HY, 0], lids], ['armL', 'body', flap, armL], ['armR', 'body', [-flap[0], flap[1], flap[2]], armR],
    ['extra', 'body', [0, 0.3, F], extra], ['lamp', 'extra', hang(lamp, 1), lamp], ['flame', 'extra', hang(flame, 0), flame]].filter((q) => !q[3].empty);
  for (const q of all) for (const g of new Set([...q[3].parts, ...q[3].ol])) g.scale(s, s, s);
  return all.map(([name, parent, pivot, b]) => ({ name, parent, pivot: pivot.map((v) => v * s), b, own: name === 'lamp' }));
});
