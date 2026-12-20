#!/usr/bin/env node
// Offline KTX2 encoder for the terrain textures (a dev tool: never shipped, tools/ is not in the site).
// Usage: node tools/encode-ktx2.mjs [--from <git rev>] [--lambda <uastc rdo λ, 0 = off>] [--out <dir>] [--only k1,k2]
//                                   [--manifest]   (write each entry's .ktx2 paths and avg into assets/manifest.js)
//
// Each texture is UASTC LDR 4×4 (near-lossless: block error ≈ 42–46 dB PSNR), Zstandard-supercompressed, sRGB transfer,
// a full mip chain (box filter in linear light from the previous level: what WebGL's generateMipmap made of the old
// .jpg / .webp at runtime) and flipped vertically (-y_flip: row 0 of the data is the image's bottom row, so a
// CompressedTexture (flipY false) samples the same way the old <img> texture (flipY true) did).
// Sources: the .jpg / .webp the manifest named before the KTX2 switch, read from git at --from (the files are gone from
// assets/; git keeps them), decoded with sharp. sandbox_lilac_hd (a 256² procedural tile) is upscaled to 1024² with a
// wrapped linear filter (the GPU's magnification of the old tile), so the sandbox's slot 0 matches home's array slices.
// Each entry also gets avg: its linear RGB mean (js/perf/grass.js lin(): the grass cards' ground tint reads it, a
// compressed texture has no <img> for a <canvas> to read).
// Needs `basisu` (Basis Universal ≥ 2.0 CLI: `brew install basis_universal`) and the sharp dev dependency.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : def; };
const FROM = arg('from', '3c137fb');          // the last commit with the source .jpg / .webp files
const LAMBDA = Number(arg('lambda', '0.5'));  // UASTC RDO λ (0 = off); 0.5 keeps ≈ 40+ dB and saves ≈ 20 % of the bytes
const OUT = arg('out', ROOT);
const ONLY = arg('only', '') ? arg('only', '').split(',') : null;
const WRITE_MANIFEST = process.argv.includes('--manifest');

const T = 'assets/textures/';
/** key → { src: [source in git, .ktx2 out], lo?: [...], size?: upscale to this side } */
export const JOBS = {
  ...Object.fromEntries(['grass', 'forest', 'meadow', 'sand', 'snow', 'dirt', 'rock', 'cliff', 'cobble'].map((k) => [k + '_hd', {
    src: [`${T}${k}_hd.jpg`, `${T}${k}_hd.ktx2`],
    lo: [`${T}${k}_hd_lo.jpg`, `${T}${k}_hd_lo.ktx2`],
  }])),
  sandbox_lilac_hd: { src: ['assets/realms/sandbox/sandbox_lilac_hd.webp', 'assets/realms/sandbox/sandbox_lilac_hd.ktx2'], size: 1024 },
};

const lin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
/** the source file's bytes: the working tree's copy, else git's at FROM */
function sourceBytes(path) {
  try { return readFileSync(join(ROOT, path)); } catch { /* gone from assets/: read it from git */ }
  return execFileSync('git', ['show', `${FROM}:${path}`], { cwd: ROOT, maxBuffer: 64 << 20 });
}
/** RGB pixels { data, width, height } of a source, upscaled (wrapped: tiled 3 × 3, resized, the centre cut out) to size */
async function pixels(buf, size) {
  let img = sharp(buf).removeAlpha();
  if (size) {
    const m = await img.metadata(), w = m.width, h = m.height;
    const tile = await img.raw().toBuffer();
    const big = await sharp({ create: { width: w * 3, height: h * 3, channels: 3, background: '#000' } })
      .composite([0, 1, 2].flatMap((j) => [0, 1, 2].map((i) => ({ input: tile, raw: { width: w, height: h, channels: 3 }, left: i * w, top: j * h }))))
      .removeAlpha().raw().toBuffer();   // (composite adds an alpha channel)
    img = sharp(big, { raw: { width: w * 3, height: h * 3, channels: 3 } })
      .resize(size * 3, size * 3, { kernel: 'linear' }).extract({ left: size, top: size, width: size, height: size });
  }
  const { data, info } = await img.toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.channels !== 3) throw new Error(`expected RGB pixels, got ${info.channels} channels`);
  return { data, width: info.width, height: info.height };
}
const meanLinear = ({ data }) => {
  const a = [0, 0, 0];
  for (let i = 0; i < data.length; i += 3) { a[0] += lin(data[i]); a[1] += lin(data[i + 1]); a[2] += lin(data[i + 2]); }
  const n = data.length / 3;
  return a.map((v) => +(v / n).toFixed(5));
};
/** PSNR (dB) of the KTX2's level 0 (unpacked by basisu as ASTC 4×4: UASTC's exact decode, un-flipped) against the
 *  source pixels */
async function psnr(ktx2, src, dir) {
  const ud = mkdtempSync(join(dir, 'u-'));
  execFileSync('basisu', ['-unpack', ktx2], { cwd: ud, stdio: 'ignore' });   // -unpack writes into the working directory
  const f = readdirSync(ud).find((n) => /_unpacked_rgba_ASTC_LDR_4X4_RGBA_level_0_face_0_layer_0000\.png$/.test(n));
  if (!f) { rmSync(ud, { recursive: true, force: true }); return null; }
  const { data } = await sharp(join(ud, f)).flip().removeAlpha().raw().toBuffer({ resolveWithObject: true });
  rmSync(ud, { recursive: true, force: true });
  let se = 0;
  for (let i = 0; i < data.length; i++) { const d = data[i] - src.data[i]; se += d * d; }
  const mse = se / data.length;
  return mse ? +(10 * Math.log10((255 * 255) / mse)).toFixed(2) : Infinity;
}

async function encode(path, out, size, dir) {
  const px = await pixels(sourceBytes(path), size);
  const png = join(dir, 'in.png');
  await sharp(px.data, { raw: { width: px.width, height: px.height, channels: 3 } }).png().toFile(png);
  const args = ['-uastc', '-uastc_level', '2', '-ktx2', '-ktx2_zstandard_level', '19', '-srgb', '-mipmap', '-mip_filter', 'box', '-mip_srgb',
    '-y_flip', '-file', png, '-output_file', join(OUT, out)];
  if (LAMBDA > 0) args.splice(3, 0, '-uastc_rdo_l', String(LAMBDA));
  execFileSync('basisu', args, { stdio: 'ignore' });
  const bytes = statSync(join(OUT, out)).size;
  return { bytes, avg: meanLinear(px), psnr: await psnr(join(OUT, out), px, dir), side: px.width };
}

const dir = mkdtempSync(join(tmpdir(), 'encode-ktx2-'));
const report = {};
try {
  for (const [key, job] of Object.entries(JOBS)) {
    if (ONLY && !ONLY.includes(key)) continue;
    const r = report[key] = { src: await encode(job.src[0], job.src[1], job.size, dir) };
    if (job.lo) r.lo = await encode(job.lo[0], job.lo[1], 0, dir);
    console.log(key.padEnd(18), `${r.src.side}² ${(r.src.bytes / 1000).toFixed(1)} KB ${r.src.psnr} dB`,
      r.lo ? `| lo ${r.lo.side}² ${(r.lo.bytes / 1000).toFixed(1)} KB ${r.lo.psnr} dB` : '', '| avg', r.src.avg.join(' '));
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
const total = Object.values(report).reduce((s, r) => s + r.src.bytes + (r.lo ? r.lo.bytes : 0), 0);
console.log(`encode-ktx2: ${Object.keys(report).length} keys, ${(total / 1e6).toFixed(2)} MB (λ ${LAMBDA})`);

if (WRITE_MANIFEST) {
  // rewrite each encoded entry's line in assets/manifest.js: the .ktx2 paths and avg (the rest of the line is kept)
  const file = join(ROOT, 'assets', 'manifest.js');
  let src = readFileSync(file, 'utf8');
  for (const [key, r] of Object.entries(report)) {
    const job = JOBS[key], re = new RegExp(`^(\\s*${key}: \\{ )src: '[^']*'(?:, lo: '[^']*')?(?:, avg: \\[[^\\]]*\\])?`, 'm');
    if (!re.test(src)) throw new Error('manifest entry not found: ' + key);
    src = src.replace(re, `$1src: '${job.src[1]}'${job.lo ? `, lo: '${job.lo[1]}'` : ''}, avg: [${r.src.avg.join(', ')}]`);
  }
  writeFileSync(file, src);
  console.log('encode-ktx2: assets/manifest.js updated');
}
