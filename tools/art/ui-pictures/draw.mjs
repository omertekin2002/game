// The drawn pictures as PNG files: node draw.mjs OUT [name ...]   (svg/*.svg through sharp, 4 x oversampled)
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
const here = fileURLToPath(new URL('.', import.meta.url)), [out, ...names] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(here + 'svg').filter((f) => f.endsWith('.svg') && (!names.length || names.includes(f.slice(0, -4))))) {
  const [, , w, h] = fs.readFileSync(here + 'svg/' + f, 'utf8').match(/viewBox="([\d. ]+)"/)[1].split(' ').map(Number);
  await sharp(here + 'svg/' + f, { density: 72 * 8 }).resize(Math.round(w * 4), Math.round(h * 4), { fit: 'fill' }).png().toFile(`${out}/${f.slice(0, -4)}.png`);
}
