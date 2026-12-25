#!/usr/bin/env node
// Turn a painted GLB into a kit mesh, the kind the prop slots read (kit_bench … gate_star_door, duskwick_*, prop_duskwick_*; js/props.js paintedPart): ONE mesh named after its slot, in metres in the
// piece's own frame, its texture baked into vertex colours, with _GLOW (what lights up at night) and _INK (what gets the ink line). A textured GLB put straight into such a slot is not read at all.
//
// Usage: node tools/kit_mesh.mjs IN.glb OUT.glb <slot> --box "x0,x1 y0,y1 z0,z1" [--yaw DEG] [--tris N] [--glow '#hex:strength'] [--stretch]
//   --box     the box given in the slot's brief (docs/roadmap/briefs/): the model is scaled by its height, set on the box's floor and centred in it
//   --stretch fits all three sides of the box (for a piece whose parts must meet what the game draws)
//   --yaw     rotate round +Y first, so that its front looks along +Z
//   --tris    simplify to at most N triangles
//   --glow    corners of about this colour glow by this much (0-1); more than one: --glow '#f2b45a:0.6,#ffd27a:1'
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { flatten, join, simplify, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const hexLinear = (h) => [1, 3, 5].map((i) => linear(parseInt(h.slice(i, i + 2), 16) / 255));
const mulPoint = (m, [x, y, z], w = 1) => [0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r] * w);

/** what `sample(u, v)` of a texture gives, in linear light (wrapping, nearest texel) */
async function sampler(tex) {
  if (!tex) return null;
  const { data, info } = await sharp(Buffer.from(tex.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const at = (k, n) => Math.min(n - 1, Math.floor((k - Math.floor(k)) * n));
  return (u, v) => { const i = (at(v, info.height) * info.width + at(u, info.width)) * 4; return [data[i], data[i + 1], data[i + 2]].map((q) => linear(q / 255)); };
}

/** doc: a gltf-transform Document → { doc, tris, box, miss }: miss, how much wider (x, z; m) the model is than its box */
export async function kitMesh(doc, slot, { box, yaw = 0, tris = 0, glow = [], stretch = false } = {}) {
  if (!/^\w+$/.test(slot || '')) throw new Error('which slot?');
  if (!box || box.length !== 3 || box.some((b) => b.length !== 2 || !(b[1] > b[0]))) throw new Error('--box "x0,x1 y0,y1 z0,z1" is in the brief, under Size');
  await MeshoptSimplifier.ready;
  doc.setLogger(new Logger(Logger.Verbosity.ERROR));
  await doc.transform(flatten(), join(), weld());
  const count = () => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices() || p.getAttribute('POSITION')).getCount() / 3, 0);
  if (tris && count() > tris) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: tris / count(), error: 1 }));
  const c = Math.cos((yaw * Math.PI) / 180), s = Math.sin((yaw * Math.PI) / 180), turn = ([x, y, z]) => [x * c + z * s, y, z * c - x * s];
  const pos = [], nor = [], col = [];
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getMesh()) continue;
    const M = node.getWorldMatrix(), [a, b, d, , e, f, g, , h, i, j] = M;
    const N = [f * j - g * i, g * h - e * j, e * i - f * h, 0, d * i - b * j, a * j - d * h, b * h - a * i, 0, b * g - d * f, d * e - a * g, a * f - b * e, 0, 0, 0, 0, 0];   // (cofactors: normals under an uneven scale)
    for (const p of node.getMesh().listPrimitives()) {
      const P = p.getAttribute('POSITION'), Nr = p.getAttribute('NORMAL'), C = p.getAttribute('COLOR_0'), I = p.getIndices(), mat = p.getMaterial();
      const T = await sampler(mat && mat.getBaseColorTexture()), info = mat && mat.getBaseColorTextureInfo(), U = T && p.getAttribute('TEXCOORD_' + (info ? info.getTexCoord() : 0)), F = mat ? mat.getBaseColorFactor() : [1, 1, 1, 1];
      const n = I ? I.getCount() : P.getCount(), id = (k) => (I ? I.getScalar(k) : k), el = (A, k) => A.getElement(k, []);
      for (let t = 0; t + 2 < n; t += 3) {
        const v = [id(t), id(t + 1), id(t + 2)], q = v.map((k) => turn(mulPoint(M, el(P, k)))), e1 = q[1].map((x, k) => x - q[0][k]), e2 = q[2].map((x, k) => x - q[0][k]);
        const face = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        const uv = U && v.map((k) => el(U, k));
        for (let k = 0; k < 3; k++) {
          let m = Nr ? turn(mulPoint(N, el(Nr, v[k]), 0)) : face;
          const l = Math.hypot(...m) || 1;
          pos.push(...q[k]); nor.push(...m.map((x) => x / l));
          // a corner's colour: the mean of three places inside its third of the triangle, so that a colour next door does not bleed over the edge
          let rgb = C ? el(C, v[k]).slice(0, 3) : [1, 1, 1];
          if (uv) {
            const sum = [0, 0, 0];
            for (const w of [[0.8, 0.1, 0.1], [0.6, 0.3, 0.1], [0.6, 0.1, 0.3]]) T(...[0, 1].map((x) => uv[k][x] * w[0] + uv[(k + 1) % 3][x] * w[1] + uv[(k + 2) % 3][x] * w[2])).forEach((x, i2) => { sum[i2] += x / 3; });
            rgb = rgb.map((x, i2) => x * sum[i2]);
          }
          col.push(...rgb.map((x, i2) => Math.min(1, x * F[i2])));
        }
      }
    }
  }
  if (!pos.length) throw new Error('no triangles in it');
  const lo = [0, 1, 2].map((a) => { let m = Infinity; for (let i = a; i < pos.length; i += 3) m = Math.min(m, pos[i]); return m; }), hi = [0, 1, 2].map((a) => { let m = -Infinity; for (let i = a; i < pos.length; i += 3) m = Math.max(m, pos[i]); return m; });
  const size = hi.map((v, a) => v - lo[a] || 1), want = box.map(([a, b]) => b - a), k = want[1] / size[1], K = stretch ? want.map((w, a) => w / size[a]) : [k, k, k];
  for (let i = 0; i < pos.length; i += 3) for (let a = 0; a < 3; a++) pos[i + a] = a === 1 ? box[1][0] + (pos[i + 1] - lo[1]) * K[1] : (box[a][0] + box[a][1]) / 2 + (pos[i + a] - (lo[a] + hi[a]) / 2) * K[a];
  if (stretch) for (let i = 0; i < nor.length; i += 3) { const m = [0, 1, 2].map((a) => nor[i + a] / K[a]), l = Math.hypot(...m) || 1; for (let a = 0; a < 3; a++) nor[i + a] = m[a] / l; }
  const n = pos.length / 3, glows = glow.map(([h, g]) => [hexLinear(h), g]), lit = new Float32Array(n);
  for (let i = 0; i < n; i++) for (const [q, g] of glows) if (Math.hypot(...q.map((x, a) => x - col[i * 3 + a])) < 0.12) lit[i] = g;
  const out = new Document().setLogger(new Logger(Logger.Verbosity.ERROR)), buf = out.createBuffer(), acc = (type, arr) => out.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  const prim = out.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(nor))).setAttribute('COLOR_0', acc('VEC3', new Float32Array(col)))
    .setAttribute('_GLOW', acc('SCALAR', lit)).setAttribute('_INK', acc('SCALAR', new Float32Array(n).fill(1))).setIndices(acc('SCALAR', new Uint32Array(n).map((_, i) => i))).setMaterial(out.createMaterial(slot));
  const scene = out.createScene(); scene.addChild(out.createNode(slot).setMesh(out.createMesh(slot).addPrimitive(prim))); out.getRoot().setDefaultScene(scene);
  await out.transform(weld());
  return { doc: out, tris: n / 3, box: size.map((v, a) => v * K[a]), miss: [0, 2].map((a) => size[a] * K[a] - want[a]) };
}

if (import.meta.main ?? process.argv[1]?.endsWith('kit_mesh.mjs')) {
  const args = process.argv.slice(2), files = [], o = {};
  for (let i = 0; i < args.length; i++) if (args[i] === '--stretch') o.stretch = true; else if (args[i].startsWith('--')) o[args[i].slice(2)] = args[++i]; else files.push(args[i]);
  const [inp, out, slot] = files;
  if (!slot) { console.error('Usage: node tools/kit_mesh.mjs IN.glb OUT.glb <slot> --box "x0,x1 y0,y1 z0,z1" [--yaw DEG] [--tris N] [--glow \'#hex:strength\'] [--stretch]'); process.exit(1); }
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
  const box = (o.box || '').replace(/−/g, '-').trim().split(/\s+/).map((q) => q.split(',').map(Number)), glow = (o.glow || '').split(',').filter(Boolean).map((q) => { const [h, g] = q.split(':'); return [h, +(g ?? 1)]; });
  const r = await kitMesh(await io.read(inp), slot, { box, glow, yaw: +(o.yaw || 0), tris: +(o.tris || 0), stretch: o.stretch });
  await io.write(out, r.doc);
  console.log(`${slot}: ${r.tris} triangles, ${r.box.map((v) => v.toFixed(2)).join(' × ')} m (${r.miss.map((v, i) => `${'xz'[i]} ${v > -0.005 ? '+' : ''}${(v + 0).toFixed(2).replace('-0.00', '0.00')}`).join(', ')} m against its box) → ${out}`);
}
